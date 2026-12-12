const vscode = require('vscode');
const fs = require('node:fs');
const path = require('node:path');
const patcher = require('./patcher.cjs');
const { restoreRenderer } = require('./terminal.cjs');
const { removeLegacyFiles } = require('./legacy.cjs');
const { READY_FILE, SIGNAL_FILE } = require('./runtime.cjs');

let heartbeat;

function activate(context) {
  if (process.platform !== 'darwin') return;
  const storage = context.globalStorageUri.fsPath;
  const configFile = path.join(storage, 'runtime.json');
  const signalFile = path.join(storage, SIGNAL_FILE);
  const runtimeSource = path.join(__dirname, 'runtime.cjs');
  const runtimeHash = patcher.hash(fs.readFileSync(runtimeSource, 'utf8'));
  let enabled = context.globalState.get('enabled', false);
  let restartNotice = false;
  const config = () => vscode.workspace.getConfiguration('glassitMac');
  const output = vscode.window.createOutputChannel('GlassIt Mac');
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 10);
  status.command = 'glassitMac.controls';
  const signal = () => {
    try { fs.writeFileSync(signalFile, '1', { mode: 0o600 }); }
    catch (error) { output.appendLine(`Runtime signal: ${error.message}`); }
  };
  const read = () => {
    let previous;
    try { previous = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch {}
    const configuredAlpha = config().get('alpha', 235);
    const alpha = previous?.configured?.alpha === configuredAlpha && Number.isFinite(previous.alpha)
      ? previous.alpha : configuredAlpha;
    return {
      enabled: previous?.enabled ?? enabled,
      repairNeeded: previous?.repairNeeded === true,
      alpha,
      configured: { alpha: configuredAlpha },
    };
  };
  const write = (changes = {}, current = read()) => {
    const state = { ...current, ...changes };
    patcher.atomicWrite(configFile, JSON.stringify({
      ...state,
      updatedAt: Date.now(),
    }));
    signal();
    enabled = state.enabled;
    if (state.repairNeeded) status.text = '$(color-mode) Glass · Repair';
    else if (!enabled) status.text = '$(color-mode) Glass · Off';
    else status.text = '$(color-mode) Glass';
    status.tooltip = 'Open GlassIt Mac controls';
    if (config().get('showStatus', true)) status.show(); else status.hide();
  };
  const safe = fn => async () => {
    try { await fn(); } catch (error) {
      output.appendLine(error.stack || String(error));
      vscode.window.showErrorMessage(`GlassIt Mac: ${error.message}`);
    }
  };
  const register = (name, fn) => context.subscriptions.push(vscode.commands.registerCommand('glassitMac.' + name, safe(fn)));
  const readReady = () => {
    try {
      const ready = JSON.parse(fs.readFileSync(path.join(storage, READY_FILE), 'utf8'));
      if (!Number.isSafeInteger(ready.pid) || ready.pid <= 1) return;
      process.kill(ready.pid, 0);
      return ready;
    } catch { return undefined; }
  };
  const needsRestart = () => readReady()?.hash !== runtimeHash;
  const hasLoader = () => {
    try {
      return fs.existsSync(path.join(storage, 'patch.json')) &&
        fs.readFileSync(path.join(vscode.env.appRoot, 'out/main.js'), 'utf8').includes(patcher.START);
    } catch { return false; }
  };
  const inviteRestart = (message, action, command) => {
    if (restartNotice) return;
    restartNotice = true;
    const notification = action
      ? vscode.window.showInformationMessage(message, action)
      : vscode.window.showInformationMessage(message);
    void notification
      .then(choice => choice ? vscode.commands.executeCommand('glassitMac.' + command) : undefined)
      .then(() => { restartNotice = false; }, error => {
        restartNotice = false;
        output.appendLine(`Restart: ${error.message}`);
      });
  };
  const openMenu = async (title, items) => {
    const selected = await vscode.window.showQuickPick(items, { title });
    if (selected) await vscode.commands.executeCommand('glassitMac.' + selected.command);
  };
  register('controls', async () => {
    const state = read();
    const items = [];
    if (state.repairNeeded) items.push({ label: 'Repair GlassIt Mac', command: 'repair' });
    else if (!state.enabled) items.push({
      label: hasLoader() && !needsRestart() ? 'Turn on GlassIt Mac' : 'Enable GlassIt Mac',
      command: 'enable',
    });
    if (state.enabled) {
      items.push(
        { label: 'Increase transparency', description: '⌘⌥Z', command: 'increase' },
        { label: 'Decrease transparency', description: '⌘⌥C', command: 'decrease' },
      );
      if (state.alpha < 255) items.push({ label: 'Reset window opacity', description: '⌘⌥X', command: 'reset' });
    }
    if (state.enabled || state.repairNeeded) items.push({ label: 'Turn off GlassIt Mac', command: 'disable' });
    else if (hasLoader()) items.push({ label: 'Remove GlassIt loader', command: 'restore' });
    await openMenu('GlassIt Mac', items);
  });
  const enablePatch = async () => {
    const conflicts = ['illixion.vscode-vibrancy-continued', 'optimistengineer.glassy', 'krakjn.diffuse'];
    const found = conflicts.find(id => vscode.extensions.getExtension(id));
    if (found) throw new Error(`Disable and uninstall ${found} before enabling GlassIt Mac.`);
    patcher.install(vscode.env.appRoot, storage, runtimeSource);
    enabled = true;
    await context.globalState.update('enabled', true);
    write({ enabled: true, repairNeeded: false });
  };
  const tellToReopen = () => inviteRestart('Save your work, press Cmd+Q, and reopen VS Code once to load GlassIt Mac.');
  register('enable', async () => {
    await enablePatch();
    if (needsRestart()) tellToReopen();
  });
  register('repair', async () => {
    await enablePatch();
    if (needsRestart()) tellToReopen();
  });
  const turnOff = async () => {
    enabled = false;
    write({ enabled: false, repairNeeded: false });
    await context.globalState.update('enabled', false);
  };
  register('disable', async () => {
    await turnOff();
    const resume = 'Turn back on';
    const choice = await vscode.window.showInformationMessage('GlassIt Mac is off.', resume);
    if (choice === resume) await vscode.commands.executeCommand('glassitMac.enable');
  });
  register('restore', async () => {
    await turnOff();
    const removed = patcher.remove(storage);
    vscode.window.showInformationMessage(
      removed ? 'GlassIt Mac is off. The VS Code loader was removed.' : 'GlassIt Mac is off.',
    );
  });
  const adjust = (value, relative = false) => {
    const current = read();
    if (!current.enabled) {
      vscode.window.showInformationMessage('Open the Glass menu to enable GlassIt Mac.');
      return;
    }
    const alpha = Math.max(80, Math.min(255, Math.round(relative ? current.alpha + value : value)));
    if (alpha !== current.alpha) write({ alpha }, current);
  };
  register('increase', () => adjust(-config().get('step', 2), true));
  register('decrease', () => adjust(config().get('step', 2), true));
  register('reset', () => adjust(255));
  context.subscriptions.push(status, output, vscode.workspace.onDidChangeConfiguration(event => {
    if (event.affectsConfiguration('glassitMac')) void safe(write)();
  }));
  // An app update removes the bootstrap. Do not silently patch a new version.
  if (read().enabled) {
    try {
      if (!fs.readFileSync(path.join(vscode.env.appRoot,'out/main.js'),'utf8').includes(patcher.START)) {
        enabled = false;
        context.globalState.update('enabled', false);
        write({ enabled: false, repairNeeded: true });
      } else {
        patcher.install(vscode.env.appRoot, storage, runtimeSource, { existingOnly: true });
        if (needsRestart()) tellToReopen();
      }
    } catch (error) {
      output.appendLine(error.stack || String(error));
      vscode.window.showWarningMessage(`GlassIt Mac could not refresh its runtime: ${error.message}`);
    }
  }
  if (read().repairNeeded) {
    inviteRestart('GlassIt Mac needs to restore transparency after its loader was removed.', 'Repair GlassIt Mac', 'repair');
  }
  safe(write)();
  try {
    const removed = removeLegacyFiles(storage);
    if (removed.length) output.appendLine(`Removed files from older versions: ${removed.join(', ')}`);
  } catch (error) { output.appendLine(`Could not remove old files: ${error.message}`); }
  void restoreRenderer(storage, vscode.workspace.getConfiguration('terminal.integrated'), vscode.ConfigurationTarget.Global)
    .catch(error => output.appendLine(`Could not restore the old terminal setting: ${error.message}`));
  heartbeat = setInterval(() => safe(write)(), 10000);
  context.subscriptions.push({ dispose() {
    clearInterval(heartbeat);
    // Other windows may still be active; the runtime lease expires after the last host stops.
  }});
}
function deactivate() { clearInterval(heartbeat); }
module.exports = { activate, deactivate };
