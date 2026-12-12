const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const SIGNAL_FILE = 'runtime.signal';
const READY_FILE = 'runtime.ready.json';
const VIBRANCY = 'under-window';   // used when glass.json names no material
const MATERIALS = new Set(['titlebar', 'selection', 'menu', 'popover', 'sidebar', 'header', 'sheet', 'window',
  'hud', 'fullscreen-ui', 'tooltip', 'content', 'under-window', 'under-page']);
const LOOK_FILE = 'glass.json';    // { material }: re-read on every change, like the CSS
const CLEAR = '#00000000';

const DIAGNOSE_REQUEST = 'diagnose.request';
const DIAGNOSE_RESULT = 'diagnose.json';
const AUDIT_FILE = 'audit.js';      // read-only page scan, written by the extension; replaces the built-in probe
const CSS_FILE = 'glass.css';
const WEBVIEW_CSS_FILE = 'webview.css';   // styles adopted into every webview frame (their own documents)   // written by the extension; re-read on every change, no restart needed

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return undefined; }
}

function active(state, now = Date.now()) {
  return state?.enabled === true && Number.isFinite(state.updatedAt) &&
    now - state.updatedAt <= 35000 && state.updatedAt <= now + 5000;
}

const desiredGlass = (state, now = Date.now()) => active(state, now);

function start(configFile, electron = require('electron')) {
  if (process.platform !== 'darwin') return;
  const { app, BrowserWindow } = electron;
  const marker = Symbol.for('tuanminhit.glassit-mac.runtime');
  if (globalThis[marker]) return;
  globalThis[marker] = true;
  const glassed = new WeakMap();
  const known = new Set();
  let closed = false;
  let pending;
  let watcher;

  const errors = [];
  const report = error => {
    console.warn('[GlassIt Mac]', error.message);
    errors.push(`${new Date().toISOString()} ${error.message}`);
    if (errors.length > 20) errors.shift();
  };
  const readyFile = path.join(path.dirname(configFile), READY_FILE);
  const runtimeHash = createHash('sha256').update(fs.readFileSync(__filename)).digest('hex');

  // Called by the hook in out/mainImpl.js just before VS Code creates a window. A window only
  // lets macOS glass through if it is created with vibrancy; 'active' keeps the glass when the
  // window is not focused. The lease is not checked here: at launch the extension has not
  // started yet, so the saved choice decides, and the live loop corrects it moments later.
  globalThis.__glassitWindowOptions = options => {
    try {
      if (!options || readJSON(configFile)?.enabled !== true) return options;
      return { ...options, vibrancy: readLook().material, visualEffectState: 'active', backgroundColor: CLEAR };
    } catch (error) { report(error); return options; }
  };

  // Workbench windows, plus floating editor windows: VS Code only lets them open as about:blank
  // children of a workbench, and their DOM mirrors the workbench, so the same glass applies.
  function workbench(win) {
    if (win.isDestroyed()) return false;
    const url = win.webContents.getURL();
    if (url === 'about:blank' || url === '') return auxiliary.has(win);
    return /^(file|vscode-file):/.test(url) && /\/workbench\/workbench\.html(?:[?#]|$)/.test(url);
  }
  // Floating editor windows: only windows a workbench window itself opens.
  const auxiliary = new WeakSet();
  const watchedOpeners = new WeakSet();
  function watchOpener(win) {
    if (watchedOpeners.has(win)) return;
    watchedOpeners.add(win);
    win.webContents.on?.('did-create-window', child => { auxiliary.add(child); schedule(); });
  }

  const cssFile = path.join(path.dirname(configFile), CSS_FILE);
  const readCSS = () => { try { return fs.readFileSync(cssFile, 'utf8'); } catch { return ''; } };
  const readWebviewCSS = () => { try { return fs.readFileSync(path.join(path.dirname(configFile), WEBVIEW_CSS_FILE), 'utf8'); } catch { return ''; } };

  // Webviews (Markdown preview, extension pages, chat panels) are separate documents that paint their
  // own background, so the workbench styles cannot reach them. Adopt one constructed sheet into each
  // webview frame; a webview's Content Security Policy does not govern constructed sheets. Idempotent:
  // the page keeps the sheet and only replaces its text when it changed. An empty text removes the look.
  const adopt = css => `(() => { const css = ${JSON.stringify(css)};
    let sheet = window.__glassitSheet;
    if (!sheet) { if (!css) return; sheet = window.__glassitSheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
    if (window.__glassitCSS !== css) { sheet.replaceSync(css); window.__glassitCSS = css; } })()`;
  function styleWebviews(win, css) {
    let frames = [];
    try { frames = win.webContents.mainFrame?.framesInSubtree || []; } catch { return; }
    for (const frame of frames) {
      try {
        if (!/^vscode-webview:/.test(frame.url)) continue;
        frame.executeJavaScript(adopt(css)).catch(() => {});
      } catch {}
    }
  }
  // glass.json: { material, keep } — keep is how GlassIt answers VS Code repainting the window:
  // 'ignore' drops the repaint, 'clear' repaints with the clear colour, 'none' lets it through.
  const KEEPS = new Set(['ignore', 'clear', 'none']);
  const readLook = () => {
    const look = readJSON(path.join(path.dirname(configFile), LOOK_FILE)) || {};
    return { material: MATERIALS.has(look.material) ? look.material : VIBRANCY,
      keep: KEEPS.has(look.keep) ? look.keep : 'ignore' };
  };

  async function insertCSS(win, record) {
    const css = record.css;
    if (!css) return;
    try {
      const key = await win.webContents.insertCSS(css, { cssOrigin: 'user' });
      if (win.isDestroyed()) return;
      record.keys.add(key);
      if (glassed.get(win) === record && record.css === css) {
        // Keep only the newest sheet: remove every earlier one, even if several swaps overlapped.
        record.key = key;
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

  function glassOn(win, css, look) {
    const { material, keep } = look;
    let existing = glassed.get(win);
    if (existing && existing.keep !== keep) { glassOff(win); existing = undefined; }
    if (existing) {
      if (existing.material !== material) { existing.material = material; win.setVibrancy(material); }
      // Styles changed: swap them in place, without touching the window.
      if (existing.css !== css) { existing.css = css; void insertCSS(win, existing); }
      return;
    }
    const record = { key: undefined, keys: new Set(), background: undefined, css, material, keep };
    try { record.background = win.getBackgroundColor(); } catch {}
    // A reload clears every inserted sheet, so forget the old keys before inserting again.
    record.reload = () => { record.keys.clear(); record.key = undefined; void insertCSS(win, record); };
    glassed.set(win, record);
    known.add(win);
    // Builds up to 0.6.x faded the whole window; glass keeps the window itself opaque.
    try { if (win.getOpacity() < 1) win.setOpacity(1); } catch {}
    // VS Code repaints the window background whenever its layout changes (opening the
    // terminal, toggling a panel). While glass is on, keep the window clear and remember
    // the colour VS Code asked for, so turning glass off restores exactly that.
    record.ownSetter = Object.prototype.hasOwnProperty.call(win, 'setBackgroundColor');
    record.setBackgroundColor = win.setBackgroundColor;
    if (keep !== 'none') win.setBackgroundColor = function (color) {
      if (glassed.get(win) !== record) return record.setBackgroundColor.call(this, color);
      record.background = color;
      if (keep === 'clear') record.setBackgroundColor.call(this, CLEAR);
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
    if (record.keep !== 'none') {
      if (record.ownSetter) win.setBackgroundColor = record.setBackgroundColor;
      else delete win.setBackgroundColor;
    }
    win.setVibrancy(null);
    if (record.background) win.setBackgroundColor(record.background);
  }

  function apply() {
    if (closed) return;
    const glass = desiredGlass(readJSON(configFile));
    const css = glass ? readCSS() : '';
    const look = glass ? readLook() : null;
    const webviewCSS = glass ? readWebviewCSS() : '';
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        if (!workbench(win)) continue;
        if (!auxiliary.has(win)) watchOpener(win);
        if (glass) glassOn(win, css, look); else glassOff(win);
        styleWebviews(win, webviewCSS);
      } catch (error) { report(error); }
    }
  }

  // Read-only snapshot of what the window really shows, written when the extension asks for it.
  const PROBE = `(() => {
    const pick = sel => { const el = document.querySelector(sel); if (!el) return null;
      const cs = getComputedStyle(el); return { background: cs.backgroundColor, backdrop: cs.backdropFilter }; };
    const sels = ['html','body','.monaco-workbench','.part.titlebar','.part.activitybar','.part.sidebar',
      '.part.sidebar .pane-body','.part.auxiliarybar','.part.editor','.editor-group-container .editor-container',
      '.monaco-editor-background','.part.panel','.xterm-viewport','.part.statusbar'];
    const out = {}; for (const s of sels) out[s] = pick(s);
    const child = document.querySelector('.monaco-workbench > *');
    out.sideBarVar = child && getComputedStyle(child).getPropertyValue('--vscode-sideBar-background');
    return out; })()`;
  async function diagnose() {
    const request = path.join(path.dirname(configFile), DIAGNOSE_REQUEST);
    if (!fs.existsSync(request)) return;
    try { fs.unlinkSync(request); } catch {}
    const windows = [];
    for (const win of BrowserWindow.getAllWindows()) {
      if (!workbench(win)) continue;
      const record = glassed.get(win);
      let dom = null;
      let probe = PROBE;
      try { probe = fs.readFileSync(path.join(path.dirname(configFile), AUDIT_FILE), 'utf8') || PROBE; } catch {}
      try { dom = await win.webContents.executeJavaScript(probe, true); } catch (error) { dom = { error: error.message }; }
      windows.push({ id: win.id, background: win.getBackgroundColor(), glass: !!record, material: record?.material ?? null, keep: record?.keep ?? null,
        cssLength: record?.css?.length ?? 0, cssKey: !!record?.key, wantedBackground: record?.background ?? null, dom });
    }
    try {
      fs.writeFileSync(path.join(path.dirname(configFile), DIAGNOSE_RESULT),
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
    const signal = path.join(path.dirname(configFile), SIGNAL_FILE);
    const rearm = () => {
      watcher?.close();
      watcher = undefined;
    };
    try {
      // Watch a stable file so macOS uses kqueue. The JSON itself is replaced atomically.
      fs.closeSync(fs.openSync(signal, 'a', 0o600));
      watcher = fs.watch(signal, { persistent: false }, event => {
        if (event === 'rename') rearm();
        schedule();
      });
      watcher.on('error', error => { rearm(); report(error); });
    } catch { /* periodic fallback also retries opening the watcher */ }
  }

  app.whenReady().then(() => {
    watchSignal();
    apply();
    try {
      fs.writeFileSync(readyFile, JSON.stringify({ pid: process.pid, hash: runtimeHash }), { mode: 0o600 });
    } catch (error) { report(error); }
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
