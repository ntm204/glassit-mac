const fs = require('node:fs');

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

  function readDesired() {
    let state;
    try { state = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch { /* fail opaque */ }
    return desiredOpacity(state);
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
    });
  });
}
module.exports = { desiredOpacity, start };
