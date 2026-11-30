const vscode = require('vscode');
const fs = require('node:fs');
const path = require('node:path');
const patcher = require('./patcher.cjs');
const { wallpaperType, SIGNAL_FILE } = require('./runtime.cjs');
let heartbeat;

function activate(context) {
  if (process.platform !== 'darwin') return;
  const storage = context.globalStorageUri.fsPath;
  const configFile = path.join(storage, 'runtime.json');
  const signalFile = path.join(storage, SIGNAL_FILE);
  const runtimeSource = path.join(__dirname, 'runtime.cjs');
  let enabled = context.globalState.get('enabled', false);
  const config = () => vscode.workspace.getConfiguration('glassitMac');
  const output = vscode.window.createOutputChannel('GlassIt Mac');
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 10);
  status.command = 'glassitMac.status';
  const read = () => {
    let previous;
    try { previous = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch {}
    const configured = {
      alpha: config().get('alpha', 235),
      wallpaperEnabled: config().get('wallpaperEnabled', false),
      wallpaperPath: config().get('wallpaperPath', ''),
      glassOpacity: config().get('glassOpacity', 0.72),
      glassBlur: config().get('glassBlur', 12),
    };
    // Commands keep local overrides; changing a setting takes precedence for that field.
    const values = { ...configured };
    for (const [key, value] of Object.entries(configured)) {
      if (previous?.configured?.[key] === value && typeof previous[key] === typeof value) {
        values[key] = previous[key];
      }
    }
    return { enabled: previous?.enabled ?? enabled, ...values, configured, wallpaperRevision: previous?.wallpaperRevision };
  };
  const write = (changes = {}, current = read()) => {
    const state = { ...current, ...changes };
    patcher.atomicWrite(configFile, JSON.stringify({
      ...state,
      updatedAt: Date.now(),
    }));
    try { fs.writeFileSync(signalFile, '1', { mode: 0o600 }); }
    catch (error) { output.appendLine(`Runtime signal: ${error.message}`); }
    enabled = state.enabled;
    status.text = enabled ? `$(color-mode) Glass ${state.alpha}/255` : '$(color-mode) Glass off';
    status.tooltip = state.wallpaperEnabled ? 'GlassIt Mac · Wallpaper Glass on' : 'GlassIt Mac';
    if (config().get('showStatus', true)) status.show(); else status.hide();
  };
  const safe = fn => async () => {
    try { await fn(); } catch (error) {
      output.appendLine(error.stack || String(error));
      vscode.window.showErrorMessage(`GlassIt Mac: ${error.message}`);
    }
  };
  const register = (name, fn) => context.subscriptions.push(vscode.commands.registerCommand('glassitMac.' + name, safe(fn)));
  register('enable', async () => {
    const conflicts = ['illixion.vscode-vibrancy-continued', 'optimistengineer.glassy', 'krakjn.diffuse'];
    const found = conflicts.find(id => vscode.extensions.getExtension(id));
    if (found) throw new Error(`Disable and uninstall ${found} before enabling GlassIt Mac.`);
    const installed = patcher.install(vscode.env.appRoot, storage, runtimeSource);
    enabled = true;
    await context.globalState.update('enabled', true);
    write({ enabled: true });
    vscode.window.showInformationMessage(installed
      ? 'GlassIt Mac installed. Save your work, quit VS Code with Cmd+Q, then reopen it. Reload Window is not enough.'
      : 'GlassIt Mac enabled. If the app has not restarted since installation, quit with Cmd+Q and reopen.');
  });
  register('disable', async () => {
    enabled = false;
    write({ enabled: false });
    await context.globalState.update('enabled', false);
    const removed = patcher.remove(storage);
    vscode.window.showInformationMessage(removed
      ? 'Opacity restored; app patch removed. Quit and reopen VS Code to unload the runtime.'
      : 'GlassIt Mac is off.');
  });
  const adjust = (value, relative = false) => {
    const current = read();
    if (!current.enabled) {
      vscode.window.showInformationMessage('Run GlassIt Mac: Enable first.');
      return;
    }
    const alpha = Math.max(80, Math.min(255, Math.round(relative ? current.alpha + value : value)));
    if (alpha !== current.alpha) write({ alpha }, current);
  };
  register('increase', () => adjust(-config().get('step', 2), true));
  register('decrease', () => adjust(config().get('step', 2), true));
  register('reset', () => adjust(255));
  register('setOpacity', async () => {
    const current = read().alpha;
    const input = await vscode.window.showInputBox({
      title: 'Set GlassIt Mac window opacity',
      prompt: 'Enter 80–255. Lower values make the whole window, including text, more transparent.',
      value: String(current),
      validateInput: value => /^\d+$/.test(value) && Number(value) >= 80 && Number(value) <= 255
        ? undefined : 'Enter a whole number from 80 to 255.',
    });
    if (input !== undefined) await adjust(Number(input));
  });
  register('presets', async () => {
    const items = [
      { label: '95% — very subtle', alpha: 242 },
      { label: '90% — subtle', alpha: 230 },
      { label: '85% — balanced', alpha: 217 },
      { label: '80% — more visible', alpha: 204 },
      { label: '100% — opaque', alpha: 255 },
    ];
    const selected = await vscode.window.showQuickPick(items, { title: 'Choose window opacity' });
    if (selected) await adjust(selected.alpha);
  });
  register('chooseWallpaper', async () => {
    const selected = await vscode.window.showOpenDialog({
      canSelectFiles: true, canSelectFolders: false, canSelectMany: false,
      openLabel: 'Use as GlassIt wallpaper',
      filters: { Images: ['png', 'jpg', 'jpeg', 'webp'] },
    });
    if (!selected?.[0]) return;
    const wallpaperPath = selected[0].fsPath;
    wallpaperType(wallpaperPath);
    write({ wallpaperPath, wallpaperEnabled: true, wallpaperRevision: Date.now() });
    vscode.window.showInformationMessage(enabled
      ? 'Wallpaper Glass enabled.'
      : 'Wallpaper saved. Run GlassIt Mac: Enable, then restart VS Code to apply it.');
  });
  register('toggleWallpaper', async () => {
    const current = read();
    const next = !current.wallpaperEnabled;
    if (next && !current.wallpaperPath) {
      vscode.window.showInformationMessage('Choose an image first with GlassIt Mac: Choose Wallpaper.');
      return;
    }
    if (next) wallpaperType(current.wallpaperPath);
    write({ wallpaperEnabled: next }, current);
    vscode.window.showInformationMessage(next ? 'Wallpaper Glass enabled.' : 'Wallpaper Glass disabled.');
  });
  register('setGlassOpacity', async () => {
    const current = Math.round(read().glassOpacity * 100);
    const input = await vscode.window.showInputBox({
      title: 'Set Wallpaper Glass surface opacity',
      prompt: 'Enter 10–95%. Lower values show more of the wallpaper.',
      value: String(current),
      validateInput: value => /^\d+$/.test(value) && Number(value) >= 10 && Number(value) <= 95
        ? undefined : 'Enter a whole number from 10 to 95.',
    });
    if (input !== undefined) {
      write({ glassOpacity: Number(input) / 100 });
    }
  });
  register('glassStyle', async () => {
    const styles = [
      { label: 'Clear', description: 'No blur', blur: 0 },
      { label: 'Frosted', description: '12 px blur', blur: 12 },
      { label: 'Soft', description: '24 px blur', blur: 24 },
    ];
    const selected = await vscode.window.showQuickPick(styles, { title: 'Choose Wallpaper Glass style' });
    if (selected) write({ glassBlur: selected.blur });
  });
  register('status', () => {
    const state = read();
    output.appendLine(JSON.stringify({ version: context.extension.packageJSON.version, enabled: state.enabled,
      alpha: state.alpha, wallpaperEnabled: state.wallpaperEnabled, glassBlur: state.glassBlur, appRoot: vscode.env.appRoot,
      patchRecorded: fs.existsSync(path.join(storage,'patch.json')), storage }, null, 2));
    output.show();
  });
  context.subscriptions.push(status, output, vscode.workspace.onDidChangeConfiguration(event => {
    if (event.affectsConfiguration('glassitMac')) safe(write)();
  }));
  // An app update removes the bootstrap. Do not silently patch a new version.
  if (read().enabled) {
    try {
      if (!fs.readFileSync(path.join(vscode.env.appRoot,'out/main.js'),'utf8').includes(patcher.START)) {
        enabled = false;
        context.globalState.update('enabled', false);
        write({ enabled: false });
        vscode.window.showInformationMessage('VS Code changed. Run GlassIt Mac: Enable to reapply the patch.');
      } else if (patcher.install(vscode.env.appRoot, storage, runtimeSource, { existingOnly: true })) {
        vscode.window.showInformationMessage('GlassIt Mac runtime updated. Save your work, quit VS Code with Cmd+Q, then reopen it.');
      }
    } catch (error) {
      output.appendLine(error.stack || String(error));
      vscode.window.showWarningMessage(`GlassIt Mac could not refresh its runtime: ${error.message}`);
    }
  }
  safe(write)();
  heartbeat = setInterval(() => safe(write)(), 10000);
  context.subscriptions.push({ dispose() {
    clearInterval(heartbeat);
    // Other windows may still be active; the runtime lease expires after the last host stops.
  }});
}
function deactivate() { clearInterval(heartbeat); }
module.exports = { activate, deactivate };
