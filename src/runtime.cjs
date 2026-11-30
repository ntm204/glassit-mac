const fs = require('node:fs');
const path = require('node:path');

const MAX_WALLPAPER_BYTES = 12 * 1024 * 1024;
const SIGNAL_FILE = 'runtime.signal';
const NO_STYLE = { css: '' };
const MIME = new Map([
  ['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.webp', 'image/webp'],
]);

function wallpaperType(file) {
  const mime = MIME.get(path.extname(file).toLowerCase());
  if (!mime) throw new Error('Choose a PNG, JPEG, or WebP image.');
  const stat = fs.statSync(file);
  if (!stat.isFile() || !stat.size || stat.size > MAX_WALLPAPER_BYTES) {
    throw new Error('Choose an image file up to 12 MB.');
  }
  return mime;
}

function wallpaperStyles(state) {
  const file = state?.wallpaperPath;
  if (!state?.wallpaperEnabled || typeof file !== 'string' || !file) return NO_STYLE;
  try {
    const mime = wallpaperType(file);
    const image = fs.readFileSync(file);
    if (!image.length || image.length > MAX_WALLPAPER_BYTES) return NO_STYLE;
    const opacity = Number.isFinite(state.glassOpacity) ? Math.max(0.1, Math.min(0.95, state.glassOpacity)) : 0.72;
    const blur = Number.isFinite(state.glassBlur) ? Math.max(0, Math.min(24, state.glassBlur)) : 12;
    const url = `data:${mime};base64,${image.toString('base64')}`;
    return { css: `
      body { isolation: isolate; }
      body::before {
        content: "";
        position: fixed;
        inset: -${blur * 2}px;
        pointer-events: none;
        z-index: -1;
        background: url("${url}") center / cover no-repeat;
        filter: blur(${blur}px);
      }
      .monaco-workbench {
        --glassit-tint: color-mix(in srgb, var(--vscode-editor-background, #181b24) ${opacity * 100}%, transparent);
        background: transparent !important;
      }
      .monaco-workbench .part {
        background-color: var(--glassit-tint) !important;
      }
      .monaco-workbench .part.editor > .content,
      .monaco-workbench .part.editor .editor-group-container,
      .monaco-workbench .part.editor .editor-group-watermark,
      .monaco-workbench .part.editor .monaco-editor,
      .monaco-workbench .part.editor .monaco-editor .margin,
      .monaco-workbench .part.editor .monaco-editor-background {
        background-color: transparent !important;
      }
      .monaco-workbench .part.titlebar,
      .monaco-workbench .part.statusbar {
        box-shadow: inset 0 1px color-mix(in srgb, var(--vscode-editor-foreground, #fff) 12%, transparent);
      }
    ` };
  } catch { return NO_STYLE; }
}

function active(state, now = Date.now()) {
  return state?.enabled === true && Number.isFinite(state.updatedAt) &&
    now - state.updatedAt <= 35000 && state.updatedAt <= now + 5000;
}

function desiredOpacity(state, now = Date.now()) {
  if (!active(state, now) || !Number.isFinite(state.alpha)) return 1;
  return Math.max(80, Math.min(255, Math.round(state.alpha))) / 255;
}

function start(configFile, electron = require('electron')) {
  if (process.platform !== 'darwin') return;
  const { app, BrowserWindow } = electron;
  const marker = Symbol.for('tuanminhit.glassit-mac.runtime');
  if (globalThis[marker]) return;
  globalThis[marker] = true;
  const windows = new Map();
  let closed = false;
  let pending;
  let watcher;
  let wallpaperKey;
  let wallpaper = NO_STYLE;

  const report = error => console.warn('[GlassIt Mac]', error.message);

  function workbench(win) {
    if (win.isDestroyed()) return false;
    const url = win.webContents.getURL();
    return /^(file|vscode-file):/.test(url) && /\/workbench\/workbench\.html(?:[?#]|$)/.test(url);
  }

  async function updateStyle(win, entry) {
    if (entry.busy || entry.applied === entry.wanted) return;
    entry.busy = true;
    const target = entry.wanted;
    const contents = win.webContents;
    try {
      const id = target.css ? await contents.insertCSS(target.css, { cssOrigin: 'user' }) : undefined;
      if (closed || windows.get(win) !== entry || contents.isDestroyed()) {
        if (id && !contents.isDestroyed()) await contents.removeInsertedCSS(id).catch(() => {});
        return;
      }
      const previous = entry.id;
      entry.id = id;
      entry.applied = target;
      if (previous) await contents.removeInsertedCSS(previous).catch(() => {});
    } catch (error) {
      if (!closed && !win.isDestroyed()) report(error);
    } finally {
      entry.busy = false;
      if (!closed && windows.get(win) === entry && entry.wanted !== target) void updateStyle(win, entry);
    }
  }

  function entryFor(win) {
    let entry = windows.get(win);
    if (entry) return entry;
    entry = { applied: NO_STYLE };
    windows.set(win, entry);
    win.webContents.on?.('did-finish-load', () => {
      if (closed) return;
      windows.set(win, { applied: NO_STYLE });
      schedule();
    });
    win.once?.('closed', () => windows.delete(win));
    return entry;
  }

  function apply() {
    if (closed) return;
    let state;
    try { state = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch {}
    const now = Date.now();
    const opacity = desiredOpacity(state, now);
    const key = active(state, now) && state.wallpaperEnabled
      ? JSON.stringify([state.wallpaperPath, state.glassOpacity, state.glassBlur, state.wallpaperRevision])
      : '';
    if (key !== wallpaperKey) {
      wallpaperKey = key;
      wallpaper = key ? wallpaperStyles(state) : NO_STYLE;
    }
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        if (!workbench(win)) continue;
        const entry = entryFor(win);
        if (entry.opacity !== opacity) {
          if (Math.abs(win.getOpacity() - opacity) > 0.001) win.setOpacity(opacity);
          entry.opacity = opacity;
        }
        entry.wanted = wallpaper;
        void updateStyle(win, entry);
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
    const timer = setInterval(() => {
      watchSignal();
      apply();
    }, 1000);
    timer.unref();
    app.once('before-quit', () => {
      closed = true;
      watcher?.close();
      clearImmediate(pending);
      clearInterval(timer);
      for (const [win, entry] of windows) {
        if (win.isDestroyed()) continue;
        try {
          win.setOpacity(1);
          if (entry.id) void win.webContents.removeInsertedCSS(entry.id).catch(() => {});
        } catch {}
      }
      windows.clear();
    });
  }).catch(report);
}
module.exports = { desiredOpacity, start, wallpaperType, SIGNAL_FILE };
