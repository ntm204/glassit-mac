const vscode = require('vscode');
const fs = require('node:fs');
const path = require('node:path');
const patcher = require('./patcher.cjs');
let heartbeat;

function activate(context) {
  if (process.platform !== 'darwin') return;
  const storage = context.globalStorageUri.fsPath;
  const configFile = path.join(storage, 'runtime.json');
  let enabled = context.globalState.get('enabled', false);
  const config = () => vscode.workspace.getConfiguration('glassitMac');
  const output = vscode.window.createOutputChannel('GlassIt Mac');
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 10);
  status.command = 'glassitMac.status';
  const write = explicit => {
    // Share the switch between VS Code windows. A stale host cannot re-enable it.
    if (typeof explicit === 'boolean') enabled = explicit;
    else {
      try { enabled = JSON.parse(fs.readFileSync(configFile, 'utf8')).enabled === true; }
      catch { /* first activation uses persisted state */ }
    }
    patcher.atomicWrite(configFile, JSON.stringify({
      enabled,
      alpha: config().get('alpha', 235),
      wallpaperEnabled: config().get('wallpaperEnabled', false),
      wallpaperPath: config().get('wallpaperPath', ''),
      glassOpacity: config().get('glassOpacity', 0.72),
      updatedAt: Date.now(),
    }));
    status.text = enabled ? `$(color-mode) Glass ${config().get('alpha', 235)}/255` : '$(color-mode) Glass off';
    status.tooltip = 'GlassIt Mac — whole-window transparency';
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
    const installed = patcher.install(vscode.env.appRoot, storage, path.join(context.extensionPath, 'src/runtime.cjs'));
    enabled = true;
    await context.globalState.update('enabled', true);
    write(true);
    vscode.window.showInformationMessage(installed
      ? 'GlassIt Mac installed. Save your work, quit VS Code with Cmd+Q, then reopen it. Reload Window is not enough.'
      : 'GlassIt Mac enabled. If the app has not restarted since installation, quit with Cmd+Q and reopen.');
  });
  register('disable', async () => {
    enabled = false; write(false);
    await context.globalState.update('enabled', false);
    const removed = patcher.remove(storage);
    vscode.window.showInformationMessage(removed
      ? 'Opacity restored; app patch removed. Quit and reopen VS Code to unload the runtime.'
      : 'GlassIt Mac is off.');
  });
  const adjust = async alpha => {
    await config().update('alpha', Math.max(80, Math.min(255, Math.round(alpha))), vscode.ConfigurationTarget.Global);
    write();
    if (!enabled) vscode.window.showInformationMessage('Run GlassIt Mac: Enable first.');
  };
  register('increase', () => adjust(config().get('alpha',235) - config().get('step',5)));
  register('decrease', () => adjust(config().get('alpha',235) + config().get('step',5)));
  register('reset', () => adjust(255));
  register('setOpacity', async () => {
    const current = config().get('alpha',235);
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
    await config().update('wallpaperPath', selected[0].fsPath, vscode.ConfigurationTarget.Global);
    await config().update('wallpaperEnabled', true, vscode.ConfigurationTarget.Global);
    write();
    vscode.window.showInformationMessage(enabled
      ? 'Wallpaper Glass enabled.'
      : 'Wallpaper saved. Run GlassIt Mac: Enable, then restart VS Code to apply it.');
  });
  register('toggleWallpaper', async () => {
    const next = !config().get('wallpaperEnabled', false);
    if (next && !config().get('wallpaperPath', '')) {
      vscode.window.showInformationMessage('Choose an image first with GlassIt Mac: Choose Wallpaper.');
      return;
    }
    await config().update('wallpaperEnabled', next, vscode.ConfigurationTarget.Global);
    write();
    vscode.window.showInformationMessage(next ? 'Wallpaper Glass enabled.' : 'Wallpaper Glass disabled.');
  });
  register('setGlassOpacity', async () => {
    const current = Math.round(config().get('glassOpacity', 0.72) * 100);
    const input = await vscode.window.showInputBox({
      title: 'Set Wallpaper Glass surface opacity',
      prompt: 'Enter 10–95%. Lower values show more of the wallpaper.',
      value: String(current),
      validateInput: value => /^\d+$/.test(value) && Number(value) >= 10 && Number(value) <= 95
        ? undefined : 'Enter a whole number from 10 to 95.',
    });
    if (input !== undefined) {
      await config().update('glassOpacity', Number(input) / 100, vscode.ConfigurationTarget.Global);
      write();
    }
  });
  register('status', () => {
    output.appendLine(JSON.stringify({ enabled, alpha: config().get('alpha'), appRoot: vscode.env.appRoot,
      patchRecorded: fs.existsSync(path.join(storage,'patch.json')), storage }, null, 2));
    output.show();
  });
  context.subscriptions.push(status, output, vscode.workspace.onDidChangeConfiguration(event => {
    if (event.affectsConfiguration('glassitMac')) safe(write)();
  }));
  // An app update removes the bootstrap. Do not silently patch a new version.
  if (enabled) {
    try {
      if (!fs.readFileSync(path.join(vscode.env.appRoot,'out/main.js'),'utf8').includes(patcher.START)) {
        enabled = false;
        context.globalState.update('enabled', false);
        write(false);
        vscode.window.showInformationMessage('VS Code changed. Run GlassIt Mac: Enable to reapply the patch.');
      }
    } catch { enabled = false; }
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
