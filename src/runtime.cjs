// GlassIt Mac runtime: runs inside VS Code's main (Electron) process, loaded by the hook in out/main.js.
// It gives workbench windows macOS glass and keeps their styles in step with the files the extension
// writes into its storage folder, so changes apply live without restarting VS Code.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// Files in the extension's storage folder.
const SIGNAL_FILE = 'runtime.signal';      // touched by the extension after every change
const READY_FILE = 'runtime.ready.json';   // { pid, hash } of the runtime that is running now
const LOOK_FILE = 'glass.json';            // { material }
const CSS_FILE = 'glass.css';              // workbench styles
const WEBVIEW_CSS_FILE = 'webview.css';    // styles adopted into every webview frame
const AUDIT_FILE = 'audit.js';             // read-only page scan, run on request
const DIAGNOSE_REQUEST = 'diagnose.request';
const DIAGNOSE_RESULT = 'diagnose.json';

const VIBRANCY = 'under-window';
const MATERIALS = new Set(['titlebar', 'selection', 'menu', 'popover', 'sidebar', 'header', 'sheet', 'window',
  'hud', 'fullscreen-ui', 'tooltip', 'content', 'under-window', 'under-page']);
const CLEAR = '#00000000';
const LEASE_MS = 35000;   // the extension renews its state every 10 s; without it, glass turns off

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return undefined; }
}
const readText = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };

// Glass shows only while an extension host keeps the state fresh: a stale, disabled, corrupt or
// future-dated state means plain VS Code.
function desiredGlass(state, now = Date.now()) {
  return state?.enabled === true && Number.isFinite(state.updatedAt) &&
    now - state.updatedAt <= LEASE_MS && state.updatedAt <= now + 5000;
}

// Runs inside a webview frame. Webviews are separate documents, so workbench styles cannot reach
// them; a constructed sheet is not governed by the webview's Content Security Policy. Idempotent:
// the sheet is created once and its text replaced only when it changed. Empty text removes the look.
const adoptSheet = css => `(() => { const css = ${JSON.stringify(css)};
  let sheet = window.__glassitSheet;
  if (!sheet) { if (!css) return; sheet = window.__glassitSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
  if (window.__glassitCSS !== css) { sheet.replaceSync(css); window.__glassitCSS = css; } })()`;

function start(configFile, electron = require('electron')) {
  if (process.platform !== 'darwin') return;
  const { app, BrowserWindow } = electron;
  const marker = Symbol.for('tuanminhit.glassit-mac.runtime');
  if (globalThis[marker]) return;
  globalThis[marker] = true;

  const dir = path.dirname(configFile);
  const file = name => path.join(dir, name);
  const glassed = new WeakMap();      // window -> record of what GlassIt changed on it
  const known = new Set();
  const auxiliary = new WeakSet();    // floating editor windows opened by a workbench window
  const watchedOpeners = new WeakSet();
  const webviewsDone = new WeakMap(); // window -> Map(frame key -> css applied)
  let closed = false;
  let pending;
  let watcher;

  const errors = [];
  const report = error => {
    console.warn('[GlassIt Mac]', error.message);
    errors.push(`${new Date().toISOString()} ${error.message}`);
    if (errors.length > 20) errors.shift();
  };
  const readyFile = file(READY_FILE);
  const runtimeHash = createHash('sha256').update(fs.readFileSync(__filename)).digest('hex');
  const readMaterial = () => {
    const material = readJSON(file(LOOK_FILE))?.material;
    return MATERIALS.has(material) ? material : VIBRANCY;
  };

  // Called by the hook in out/mainImpl.js just before VS Code creates a window. macOS only lets the
  // desktop show through a window created with vibrancy (Electron keeps any other window opaque),
  // and 'active' keeps the glass when VS Code is not the active app. The lease is not checked: at
  // launch the extension has not started yet, so the saved choice decides; the live loop follows.
  globalThis.__glassitWindowOptions = options => {
    try {
      if (!options || readJSON(configFile)?.enabled !== true) return options;
      return { ...options, vibrancy: readMaterial(), visualEffectState: 'active', backgroundColor: CLEAR };
    } catch (error) { report(error); return options; }
  };

  // Workbench windows, and the floating editor windows they open (about:blank, same DOM).
  function workbench(win) {
    if (win.isDestroyed()) return false;
    const url = win.webContents.getURL();
    if (url === 'about:blank' || url === '') return auxiliary.has(win);
    return /^(file|vscode-file):/.test(url) && /\/workbench\/workbench\.html(?:[?#]|$)/.test(url);
  }
  function watchOpener(win) {
    if (watchedOpeners.has(win)) return;
    watchedOpeners.add(win);
    const contents = win.webContents;
    contents.on('did-create-window', child => { auxiliary.add(child); schedule(); });
    // A new or navigated frame may be a webview that needs the sheet.
    contents.on('did-frame-navigate', (_e, _url, _code, _status, _main, processId, routingId) => {
      webviewsDone.get(win)?.delete(`${processId}:${routingId}`);
      schedule();
    });
    contents.on('frame-created', schedule);
  }

  async function insertCSS(win, record) {
    const css = record.css;
    if (!css) return;
    try {
      const key = await win.webContents.insertCSS(css, { cssOrigin: 'user' });
      if (win.isDestroyed()) return;
      record.keys.add(key);
      if (glassed.get(win) === record && record.css === css) {
        // Keep only the newest sheet: remove every earlier one, even if several swaps overlapped.
        for (const old of [...record.keys]) {
          if (old === key) continue;
          record.keys.delete(old);
          await win.webContents.removeInsertedCSS(old).catch(() => {});
        }
      } else {
        record.keys.delete(key);
        await win.webContents.removeInsertedCSS(key);
      }
    } catch (error) { report(error); }
  }

  function glassOn(win, css, material) {
    const existing = glassed.get(win);
    if (existing) {
      if (existing.material !== material) { existing.material = material; win.setVibrancy(material); }
      if (existing.css !== css) { existing.css = css; void insertCSS(win, existing); }
      return;
    }
    const record = { keys: new Set(), background: undefined, css, material };
    try { record.background = win.getBackgroundColor(); } catch {}
    // After a page load, insert the sheet again. Old keys are never forgotten here: the newest
    // insert removes them (a no-op if the reload already dropped them), so no sheet is orphaned
    // when the event fires without the page actually clearing its styles.
    record.reload = () => { void insertCSS(win, record); };
    glassed.set(win, record);
    known.add(win);
    // Versions up to 0.6 faded the whole window; glass keeps the window itself at full opacity.
    try { if (win.getOpacity() < 1) win.setOpacity(1); } catch {}
    // VS Code repaints the window background on layout changes (opening the terminal, toggling a
    // panel). While glass is on, keep the window clear and remember the colour VS Code asked for,
    // so turning glass off restores exactly that.
    record.ownSetter = Object.prototype.hasOwnProperty.call(win, 'setBackgroundColor');
    record.setBackgroundColor = win.setBackgroundColor;
    win.setBackgroundColor = function (color) {
      if (glassed.get(win) !== record) return record.setBackgroundColor.call(this, color);
      record.background = color;
    };
    win.setVibrancy(material);
    record.setBackgroundColor.call(win, CLEAR);
    win.webContents.on('did-finish-load', record.reload);
    void insertCSS(win, record);
  }

  function glassOff(win) {
    const record = glassed.get(win);
    if (!record) return;
    glassed.delete(win);
    known.delete(win);
    if (win.isDestroyed()) return;
    win.webContents.removeListener('did-finish-load', record.reload);
    for (const key of record.keys) win.webContents.removeInsertedCSS(key).catch(report);
    record.keys.clear();
    if (record.ownSetter) win.setBackgroundColor = record.setBackgroundColor;
    else delete win.setBackgroundColor;
    win.setVibrancy(null);
    if (record.background) win.setBackgroundColor(record.background);
  }

  function styleWebviews(win, css) {
    let frames = [];
    try { frames = win.webContents.mainFrame?.framesInSubtree || []; } catch { return; }
    let done = webviewsDone.get(win);
    if (!done) webviewsDone.set(win, done = new Map());
    for (const frame of frames) {
      try {
        if (!/^vscode-webview:/.test(frame.url)) continue;
        const key = `${frame.processId}:${frame.routingId}`;
        if (done.get(key) === css) continue;
        done.set(key, css);
        frame.executeJavaScript(adoptSheet(css)).catch(() => done.delete(key));
      } catch {}
    }
  }

  function apply() {
    if (closed) return;
    const glass = desiredGlass(readJSON(configFile));
    const css = glass ? readText(file(CSS_FILE)) : '';
    const webviewCSS = glass ? readText(file(WEBVIEW_CSS_FILE)) : '';
    const material = readMaterial();
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        if (!workbench(win)) continue;
        if (!auxiliary.has(win)) watchOpener(win);
        if (glass) glassOn(win, css, material); else glassOff(win);
        styleWebviews(win, webviewCSS);
      } catch (error) { report(error); }
    }
  }

  // Troubleshooting: when the extension leaves a request file, run the read-only page scan in each
  // window and write what it finds. Nothing in the page is changed.
  async function diagnose() {
    if (!fs.existsSync(file(DIAGNOSE_REQUEST))) return;
    try { fs.unlinkSync(file(DIAGNOSE_REQUEST)); } catch {}
    const probe = readText(file(AUDIT_FILE));
    const windows = [];
    for (const win of BrowserWindow.getAllWindows()) {
      if (!workbench(win)) continue;
      const record = glassed.get(win);
      let dom = null;
      if (probe) {
        try { dom = await win.webContents.executeJavaScript(probe, true); } catch (error) { dom = { error: error.message }; }
      }
      windows.push({ id: win.id, background: win.getBackgroundColor(), glass: !!record, material: record?.material ?? null,
        sheets: record?.keys.size ?? 0, wantedBackground: record?.background ?? null, dom });
    }
    try {
      fs.writeFileSync(file(DIAGNOSE_RESULT),
        JSON.stringify({ at: new Date().toISOString(), runtime: runtimeHash.slice(0, 12), errors, windows }, null, 2), { mode: 0o600 });
    } catch (error) { report(error); }
  }

  function schedule() {
    if (closed || pending) return;
    pending = setImmediate(() => {
      pending = undefined;
      apply();
      void diagnose();
    });
  }

  function watchSignal() {
    if (closed || watcher) return;
    const rearm = () => {
      watcher?.close();
      watcher = undefined;
    };
    try {
      // Watch a stable file so macOS uses kqueue. The JSON itself is replaced atomically.
      fs.closeSync(fs.openSync(file(SIGNAL_FILE), 'a', 0o600));
      watcher = fs.watch(file(SIGNAL_FILE), { persistent: false }, event => {
        if (event === 'rename') rearm();
        schedule();
      });
      watcher.on('error', error => { rearm(); report(error); });
    } catch { /* the periodic loop retries */ }
  }

  app.whenReady().then(() => {
    watchSignal();
    apply();
    try {
      fs.writeFileSync(readyFile, JSON.stringify({ pid: process.pid, hash: runtimeHash }), { mode: 0o600 });
    } catch (error) { report(error); }
    // Fallback loop: catches anything a missed notification would leave behind. Cheap when idle.
    const timer = setInterval(() => {
      watchSignal();
      apply();
    }, 1000);
    timer.unref();
    app.once('will-quit', () => {
      closed = true;
      watcher?.close();
      clearImmediate(pending);
      clearInterval(timer);
      try {
        const ready = readJSON(readyFile);
        if (ready?.pid === process.pid && ready.hash === runtimeHash) fs.unlinkSync(readyFile);
      } catch (error) { report(error); }
      for (const win of [...known]) {
        try { glassOff(win); } catch {}
      }
    });
  }).catch(report);
}
module.exports = { desiredGlass, start, AUDIT_FILE, CSS_FILE, WEBVIEW_CSS_FILE, LOOK_FILE, SIGNAL_FILE, READY_FILE };
