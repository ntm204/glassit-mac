const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const SIGNAL_FILE = 'runtime.signal';
const READY_FILE = 'runtime.ready.json';

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return undefined; }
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
  const appliedOpacity = new WeakMap();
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

  function apply() {
    if (closed) return;
    const opacity = desiredOpacity(readJSON(configFile));
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        if (!workbench(win) || appliedOpacity.get(win) === opacity) continue;
        if (Math.abs(win.getOpacity() - opacity) > 0.001) win.setOpacity(opacity);
        appliedOpacity.set(win, opacity);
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
      for (const win of BrowserWindow.getAllWindows()) {
        if (win.isDestroyed() || !appliedOpacity.has(win)) continue;
        try { win.setOpacity(1); } catch {}
      }
    });
  }).catch(report);
}
module.exports = { desiredOpacity, start, SIGNAL_FILE, READY_FILE };
