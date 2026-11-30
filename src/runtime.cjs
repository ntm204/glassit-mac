const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MAX_WALLPAPER_BYTES = 12 * 1024 * 1024;

let wallpaperCache = { cacheKey: '', css: '', styleKey: '' };
function wallpaperStyles(state) {
  if (!state || state.wallpaperEnabled !== true || typeof state.wallpaperPath !== 'string') return { css: '', key: '' };
  const ext = path.extname(state.wallpaperPath).toLowerCase();
  const mime = ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' })[ext];
  if (!mime) return { css: '', key: '' };
  try {
    const stat = fs.statSync(state.wallpaperPath);
    if (!stat.size || stat.size > MAX_WALLPAPER_BYTES) return { css: '', key: '' };
    const opacity = Math.max(0.1, Math.min(0.95, Number(state.glassOpacity) || 0.72));
    const cacheKey = `${state.wallpaperPath}|${stat.mtimeMs}|${stat.size}|${opacity}`;
    if (wallpaperCache.cacheKey === cacheKey) return wallpaperCache;
    const image = fs.readFileSync(state.wallpaperPath);
    const url = `data:${mime};base64,${image.toString('base64')}`;
    const css = `
      :root { --glassit-wallpaper-opacity: ${opacity}; }
      body { background: center / cover fixed no-repeat url("${url}") !important; }
      .monaco-workbench { background: transparent !important; }
      .monaco-workbench > .part,
      .monaco-workbench .part.sidebar,
      .monaco-workbench .part.panel,
      .monaco-workbench .part.titlebar,
      .monaco-workbench .part.activitybar,
      .monaco-workbench .part.statusbar,
      .monaco-workbench .editor-group-container,
      .monaco-workbench .editor-group-watermark,
      .monaco-workbench .monaco-editor,
      .monaco-workbench .monaco-editor .margin,
      .monaco-workbench .monaco-editor-background {
        background-color: rgba(24, 27, 36, var(--glassit-wallpaper-opacity)) !important;
      }
      .monaco-workbench .part.editor > .content { background: transparent !important; }
    `;
    wallpaperCache = { cacheKey, css, key: crypto.createHash('sha1').update(css).digest('hex') };
    return wallpaperCache;
  } catch { return { css: '', key: '' }; }
}

function desiredOpacity(state, now = Date.now()) {
  if (!state || state.enabled !== true || !Number.isFinite(state.updatedAt) ||
      now - state.updatedAt > 35000 || state.updatedAt > now + 5000 ||
      !Number.isFinite(state.alpha)) return 1;
  return Math.max(80, Math.min(255, Math.round(state.alpha))) / 255;
}

function start(configFile, electron = require('electron')) {
  if (process.platform !== 'darwin') return;
  const { app, BrowserWindow } = electron;
  const marker = Symbol.for('tuanminhit.glassit-mac.runtime');
  if (globalThis[marker]) return;
  globalThis[marker] = true;
  const changed = new Set();
  let knownMtime = -1;
  let desired = 1;
  let closed = false;
  let currentState;
  const insertedStyles = new Map();
  const styleGenerations = new Map();

  function readDesired() {
    let state;
    try { state = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch { /* fail opaque */ }
    currentState = state;
    return desiredOpacity(state);
  }
  function updateWallpaper(win) {
    if (!win.webContents || win.webContents.isDestroyed()) return;
    const { css, key } = wallpaperStyles(currentState);
    const previous = insertedStyles.get(win);
    if (previous?.key === key) return;
    const generation = (styleGenerations.get(win) || 0) + 1;
    styleGenerations.set(win, generation);
    const removePrevious = previous
      ? win.webContents.removeInsertedCSS(previous.id).catch(() => {})
      : Promise.resolve();
    removePrevious.then(async () => {
      if (styleGenerations.get(win) !== generation) return;
      if (!key || win.isDestroyed() || win.webContents.isDestroyed()) {
        insertedStyles.delete(win);
        return;
      }
      try {
        const id = await win.webContents.insertCSS(css);
        if (styleGenerations.get(win) !== generation || closed) {
          await win.webContents.removeInsertedCSS(id).catch(() => {});
          return;
        }
        insertedStyles.set(win, { id, key });
      } catch (error) { console.warn('[GlassIt Mac] Wallpaper Glass:', error.message); }
    });
  }
  function setOpacity(win, value) {
    if (win.isDestroyed()) return;
    try {
      if (Math.abs(win.getOpacity() - value) > 0.001) win.setOpacity(value);
      changed.add(win);
    } catch (error) { console.warn('[GlassIt Mac]', error.message); }
  }
  function apply() {
    if (closed) return;
    desired = readDesired();
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        if (win.isDestroyed()) continue;
        const url = win.webContents.getURL();
        if (!url.includes('/workbench/') || !/^(file|vscode-file):/.test(url)) continue;
        setOpacity(win, desired);
        updateWallpaper(win);
      } catch (error) { console.warn('[GlassIt Mac]', error.message); }
    }
    for (const win of changed) if (win.isDestroyed()) changed.delete(win);
  }
  app.whenReady().then(() => {
    apply();
    // Atomic rename is detected quickly without fs.watch descriptor failures on macOS.
    const configDir = require('node:path').dirname(configFile);
    const watcher = fs.watchFile(configDir, {interval: 50, persistent: false}, () => {
      let mtime = -1;
      try { mtime = fs.statSync(configFile).mtimeMs; } catch {}
      if (mtime !== knownMtime) { knownMtime = mtime; apply(); }
    });
    const timer = setInterval(apply, 1000); // stale-heartbeat safety check
    timer.unref();
    app.on('before-quit', () => {
      closed = true;
      clearInterval(timer);
      fs.unwatchFile(configDir, watcher);
      for (const win of changed) {
        try {
          if (!win.isDestroyed()) win.setOpacity(1);
        } catch {}
      }
      for (const [win, style] of insertedStyles) {
        try { if (!win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.removeInsertedCSS(style.id); } catch {}
      }
    });
  });
}
module.exports = { desiredOpacity, start };
