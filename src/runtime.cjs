const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const SIGNAL_FILE = 'runtime.signal';
const READY_FILE = 'runtime.ready.json';
const VIBRANCY = 'under-window';
const CLEAR = '#00000000';

// Panels let the macOS glass show through, each keeping a light tint of its theme colour.
// Only backgrounds change: text, icons and borders keep their full colour.
const tint = (variable, percent) =>
  `background-color: color-mix(in srgb, var(${variable}) ${percent}%, transparent) !important;`;
const frosted = 'backdrop-filter: blur(28px) saturate(1.7); -webkit-backdrop-filter: blur(28px) saturate(1.7);';
const CSS = `
html, body, .monaco-workbench, .monaco-workbench .part, .monaco-workbench .monaco-grid-view,
.monaco-workbench .split-view-view, .monaco-workbench .pane-header, .monaco-workbench .composite.title,
.monaco-workbench .part.sidebar .monaco-list, .monaco-workbench .part.sidebar .monaco-list-rows,
.monaco-workbench .part.auxiliarybar .monaco-list, .monaco-workbench .part.auxiliarybar .monaco-list-rows,
.monaco-workbench .part.panel .monaco-list, .monaco-workbench .part.panel .monaco-list-rows,
.monaco-workbench .part.editor > .content, .monaco-workbench .editor-group-container,
.monaco-workbench .tabs-container, .monaco-workbench .tab, .monaco-workbench .breadcrumbs-control,
.monaco-workbench .monaco-editor, .monaco-workbench .monaco-editor-background, .monaco-workbench .monaco-editor .margin,
.monaco-workbench .part.panel .terminal-outer-container, .monaco-workbench .part.panel .xterm,
.monaco-workbench .part.panel .xterm-viewport {
  background-color: transparent !important;
}
.monaco-workbench .part.titlebar { ${tint('--vscode-titleBar-activeBackground', 40)} }
.monaco-workbench .part.titlebar.inactive { ${tint('--vscode-titleBar-inactiveBackground', 35)} }
.monaco-workbench .part.activitybar { ${tint('--vscode-activityBar-background', 35)} }
.monaco-workbench .part.sidebar { ${tint('--vscode-sideBar-background', 45)} }
.monaco-workbench .part.auxiliarybar { ${tint('--vscode-sideBar-background', 45)} }
.monaco-workbench .editor-group-container > .title { ${tint('--vscode-editorGroupHeader-tabsBackground', 40)} }
.monaco-workbench .tab.active { ${tint('--vscode-tab-activeBackground', 55)} }
.monaco-workbench .editor-group-container .editor-container { ${tint('--vscode-editor-background', 62)} }
.monaco-workbench .monaco-editor .sticky-widget { ${tint('--vscode-editor-background', 88)} }
.monaco-workbench .part.panel { ${tint('--vscode-panel-background', 58)} }
.monaco-workbench .part.statusbar { ${tint('--vscode-statusBar-background', 45)} }
.monaco-workbench .quick-input-widget, .monaco-workbench .monaco-menu-container .monaco-menu,
.monaco-workbench .context-view .monaco-menu, .monaco-workbench .monaco-hover,
.monaco-workbench .notifications-toasts .notification-toast, .monaco-workbench .notifications-center,
.monaco-workbench .suggest-widget, .monaco-workbench .monaco-editor .find-widget {
  ${tint('--vscode-editorWidget-background', 72)} ${frosted}
}
`;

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

  const report = error => console.warn('[GlassIt Mac]', error.message);
  const readyFile = path.join(path.dirname(configFile), READY_FILE);
  const runtimeHash = createHash('sha256').update(fs.readFileSync(__filename)).digest('hex');

  function workbench(win) {
    if (win.isDestroyed()) return false;
    const url = win.webContents.getURL();
    return /^(file|vscode-file):/.test(url) && /\/workbench\/workbench\.html(?:[?#]|$)/.test(url);
  }

  async function insertCSS(win, record) {
    try {
      const key = await win.webContents.insertCSS(CSS, { cssOrigin: 'user' });
      if (glassed.get(win) === record && !win.isDestroyed()) record.key = key;
      else if (!win.isDestroyed()) await win.webContents.removeInsertedCSS(key);
    } catch (error) { report(error); }
  }

  function glassOn(win) {
    if (glassed.has(win)) return;
    const record = { key: undefined, background: undefined };
    try { record.background = win.getBackgroundColor(); } catch {}
    record.reload = () => { void insertCSS(win, record); };
    glassed.set(win, record);
    known.add(win);
    // Builds up to 0.6.x faded the whole window; glass keeps the window itself opaque.
    try { if (win.getOpacity() < 1) win.setOpacity(1); } catch {}
    win.setVibrancy(VIBRANCY);
    win.setBackgroundColor(CLEAR);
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
    if (record.key) win.webContents.removeInsertedCSS(record.key).catch(report);
    win.setVibrancy(null);
    if (record.background) win.setBackgroundColor(record.background);
  }

  function apply() {
    if (closed) return;
    const glass = desiredGlass(readJSON(configFile));
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        if (!workbench(win)) continue;
        if (glass) glassOn(win); else glassOff(win);
      } catch (error) { report(error); }
    }
  }

  function schedule() {
    if (closed || pending) return;
    pending = setImmediate(() => {
      pending = undefined;
      apply();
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
module.exports = { desiredGlass, start, CSS, SIGNAL_FILE, READY_FILE };
