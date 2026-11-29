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
  const current = new WeakMap();
  const animations = new WeakMap();
  let knownMtime = -1;
  let desired = 1;
  let closed = false;

  function readDesired() {
    let state;
    try { state = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch { /* fail opaque */ }
    return desiredOpacity(state);
  }
  function animate(win, to) {
    if (win.isDestroyed()) return;
    const from = current.has(win) ? current.get(win) : win.getOpacity();
    if (Math.abs(from - to) < 0.001) return;
    const old = animations.get(win);
    if (old) clearInterval(old.timer);
    const started = Date.now();
    const duration = 150;
    const timer = setInterval(() => {
      if (closed || win.isDestroyed()) { clearInterval(timer); return; }
      const t = Math.min(1, (Date.now() - started) / duration);
      const eased = t * t * (3 - 2 * t);
      const value = from + (to - from) * eased;
      try { win.setOpacity(value); current.set(win, value); }
      catch (error) { console.warn('[GlassIt Mac]', error.message); clearInterval(timer); return; }
      if (t >= 1) { clearInterval(timer); current.set(win, to); animations.delete(win); }
    }, 16);
    timer.unref();
    animations.set(win, {timer, to});
  }
  function apply() {
    if (closed) return;
    desired = readDesired();
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        if (win.isDestroyed()) continue;
        const url = win.webContents.getURL();
        if (!url.includes('/workbench/') || !/^(file|vscode-file):/.test(url)) continue;
        const animation = animations.get(win);
        if (!animation || Math.abs(animation.to - desired) > 0.001) animate(win, desired);
        changed.add(win);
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
          const animation = animations.get(win);
          if (animation) clearInterval(animation.timer);
          if (!win.isDestroyed()) win.setOpacity(1);
        } catch {}
      }
    });
  });
}
module.exports = { desiredOpacity, start };
