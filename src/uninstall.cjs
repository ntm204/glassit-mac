// Clean-up when GlassIt Mac is uninstalled (run by VS Code through package.json "vscode:uninstall",
// without the extension host). Restores VS Code's app files and gives the terminal setting back.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { atomicWrite, remove } = require('./patcher.cjs');

const ID = 'tuanminhit.glassit-mac';
const PRODUCTS = ['Code', 'Code - Insiders', 'VSCodium'];
const KEY = 'terminal.integrated.gpuAcceleration';

// Every GlassIt storage folder (default profile and named profiles) with the settings file beside it.
function locations(home = os.homedir()) {
  const found = [];
  for (const product of PRODUCTS) {
    const user = path.join(home, 'Library', 'Application Support', product, 'User');
    const roots = [user];
    try {
      for (const p of fs.readdirSync(path.join(user, 'profiles'))) roots.push(path.join(user, 'profiles', p));
    } catch {}
    for (const root of roots) {
      const storage = path.join(root, 'globalStorage', ID);
      if (fs.existsSync(storage)) found.push({ storage, settings: path.join(root, 'settings.json') });
    }
  }
  return found;
}

// Gives back the terminal renderer only if GlassIt set it and it still reads "off". Edits the line
// as text so comments and formatting in settings.json stay as they are.
function releaseRendererInFile(storage, settingsFile) {
  const owned = path.join(storage, 'terminal-renderer.json');
  let previous;
  try { previous = JSON.parse(fs.readFileSync(owned, 'utf8')).previous; } catch { return false; }
  fs.rmSync(owned, { force: true });
  let text;
  try { text = fs.readFileSync(settingsFile, 'utf8'); } catch { return false; }
  const line = new RegExp(`^([ \\t]*"${KEY.replace(/\./g, '\\.')}"[ \\t]*:[ \\t]*)"off"([ \\t]*,?)[ \\t]*(\\r?\\n)?`, 'm');
  if (!line.test(text)) return false;
  const next = typeof previous === 'string'
    ? text.replace(line, (_m, head, comma, eol = '') => `${head}${JSON.stringify(previous)}${comma}${eol}`)
    : text.replace(line, '');
  fs.writeFileSync(settingsFile, next);   // follows a symlinked settings.json, as VS Code does
  return true;
}

function uninstall(home) {
  const results = [];
  for (const { storage, settings } of locations(home)) {
    const result = { storage, restored: false, terminal: false };
    try {
      atomicWrite(path.join(storage, 'runtime.json'), JSON.stringify({ enabled: false, updatedAt: Date.now() }));
      result.restored = remove(storage);
    } catch (error) { result.error = error.message; }
    try { result.terminal = releaseRendererInFile(storage, settings); } catch (error) { result.error ??= error.message; }
    results.push(result);
  }
  return results;
}

module.exports = { locations, releaseRendererInFile, uninstall };
