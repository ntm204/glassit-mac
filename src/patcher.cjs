const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const START = '\n/* GLASSIT_MAC_BEGIN_V1 */\n';
const END = '\n/* GLASSIT_MAC_END_V1 */\n';
const HOOK = '/*GLASSIT_MAC_HOOK_V2*/';
const OLD_HOOKS = ['/*GLASSIT_MAC_HOOK_V1*/'];
// VS Code creates each window with `this._win=new <electron>.BrowserWindow(<options>)` in out/mainImpl.js.
// macOS glass only shows through windows created with vibrancy, so GlassIt lets the runtime add it there.
const WINDOW_CALL = /this\._win=new (\w+)\.BrowserWindow\((\w+)\)/g;
// Floating editor windows are opened as about:blank children with options from this call.
const AUX_CALL = /overrideBrowserWindowOptions:(this\.auxiliaryWindowsMainService\?\.createWindow\(\w+\))/g;
const wrap = options => `${HOOK}(globalThis.__glassitWindowOptions?globalThis.__glassitWindowOptions(${options}):${options})`;
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const blockFor = storage => START + `import(${JSON.stringify(pathToFileURL(path.join(storage, 'runtime.cjs')).href)}).then(m => m.start(${JSON.stringify(path.join(storage, 'runtime.json'))})).catch(e => console.warn('[GlassIt Mac]', e.message));` + END;

function atomicWrite(file, value, mode = 0o600) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, value, { mode, flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
}

function target(appRoot) {
  const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  if (pkg.type !== 'module' || pkg.main !== './out/main.js') {
    throw new Error('Unsupported VS Code bootstrap. Expected an ESM out/main.js; no files changed.');
  }
  const file = path.join(appRoot, 'out', 'main.js');
  if (fs.lstatSync(file).isSymbolicLink()) throw new Error('Refusing to patch a symlink.');
  return file;
}

// Adds the window-options hook to out/mainImpl.js. Skipped (returns false) when the call site is not
// found exactly once, so an unknown VS Code build is never guessed at; glass styles still apply.
function hookWindows(appRoot, storage) {
  const file = path.join(appRoot, 'out', 'mainImpl.js');
  const manifestFile = path.join(storage, 'patch.json');
  if (!fs.existsSync(file) || !fs.existsSync(manifestFile)) return false;
  if (fs.lstatSync(file).isSymbolicLink()) return false;
  let original = fs.readFileSync(file, 'utf8');
  if (original.includes(HOOK)) return false;
  if (OLD_HOOKS.some(old => original.includes(old))) {
    // An earlier GlassIt hook: put the exact original back first, then hook again.
    if (!unhookWindows(JSON.parse(fs.readFileSync(manifestFile, 'utf8')))) return false;
    original = fs.readFileSync(file, 'utf8');
  }
  const matches = original.match(WINDOW_CALL) || [];
  if (matches.length !== 1) return false;
  let patched = original.replace(WINDOW_CALL, (_m, electron, options) => `this._win=new ${electron}.BrowserWindow(${wrap(options)})`);
  if ((patched.match(AUX_CALL) || []).length === 1) {
    patched = patched.replace(AUX_CALL, (_m, call) => `overrideBrowserWindowOptions:${wrap(call)}`);
  }
  fs.accessSync(file, fs.constants.W_OK);
  const backup = path.join(storage, 'mainImpl-' + hash(original) + '.backup');
  if (!fs.existsSync(backup)) atomicWrite(backup, original);
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  manifest.hook = { file, backup, originalHash: hash(original), patchedHash: hash(patched) };
  atomicWrite(manifestFile, JSON.stringify(manifest, null, 2));
  atomicWrite(file, patched, fs.statSync(file).mode & 0o777);
  return true;
}

function unhookWindows(manifest) {
  const h = manifest.hook;
  if (!h || !fs.existsSync(h.file)) return false;
  const current = fs.readFileSync(h.file, 'utf8');
  if (![HOOK, ...OLD_HOOKS].some(mark => current.includes(mark)) || hash(current) !== h.patchedHash) return false;   // updated or changed by others
  const backup = fs.readFileSync(h.backup, 'utf8');
  if (hash(backup) !== h.originalHash) throw new Error('Window hook backup checksum mismatch. No app files changed.');
  atomicWrite(h.file, backup, fs.statSync(h.file).mode & 0o777);
  return true;
}

function refreshRuntime(storage, runtimeSource) {
  const runtime = path.join(storage, 'runtime.cjs');
  const source = fs.readFileSync(runtimeSource, 'utf8');
  if (fs.existsSync(runtime) && fs.readFileSync(runtime, 'utf8') === source) return false;
  atomicWrite(runtime, source);
  return true;
}

function install(appRoot, storage, runtimeSource, { existingOnly = false } = {}) {
  const file = target(appRoot);
  let original = fs.readFileSync(file, 'utf8');
  const manifestFile = path.join(storage, 'patch.json');
  if (original.includes(START)) {
    const legacyBlock = blockFor(path.join(path.dirname(storage), 'tuanminhit-local.glassit-mac'));
    if (path.basename(storage) === 'tuanminhit.glassit-mac' && original.endsWith(legacyBlock) &&
        original.split(START).length === 2) {
      // Adopt only the exact bootstrap generated by our former local publisher.
      // Preserve all other app bytes and back up the unpatched bootstrap.
      original = original.slice(0, -legacyBlock.length);
    } else {
      if (!fs.existsSync(manifestFile)) throw new Error('A GlassIt patch from another profile exists. Disable it from that profile first.');
      const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
      if (manifest.file !== file || manifest.patchedHash !== hash(original)) {
        throw new Error('Existing patch differs from its recorded version. Disable it before reinstalling.');
      }
      const hooked = hookWindows(appRoot, storage);
      return refreshRuntime(storage, runtimeSource) || hooked;
    }
  }
  if (existingOnly) return false;
  if (original.includes('GLASSIT_MAC_') || /glassy|vscode-vibrancy|diffuse|vs-glass/i.test(original)) {
    throw new Error('Another transparency patch or incomplete GlassIt patch was found. Remove it first.');
  }
  // Check app permissions before creating any patch records.
  fs.accessSync(path.dirname(file), fs.constants.W_OK);
  fs.accessSync(file, fs.constants.W_OK);
  // Runs in the Electron main process, never in the extension host.
  const block = blockFor(storage);
  const patched = original + block;
  const backup = path.join(storage, 'main-' + hash(original) + '.backup');
  if (!fs.existsSync(backup)) atomicWrite(backup, original);
  refreshRuntime(storage, runtimeSource);
  atomicWrite(manifestFile, JSON.stringify({ file, backup, originalHash: hash(original), patchedHash: hash(patched), block }, null, 2));
  atomicWrite(file, patched, fs.statSync(file).mode & 0o777);
  hookWindows(appRoot, storage);
  return true;
}

function remove(storage) {
  const manifestFile = path.join(storage, 'patch.json');
  if (!fs.existsSync(manifestFile)) return false;
  const m = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  unhookWindows(m);
  const current = fs.readFileSync(m.file, 'utf8');
  if (!current.includes(START)) {
    // VS Code updated or the user already restored it: never restore an old build.
    fs.unlinkSync(manifestFile);
    return false;
  }
  if (hash(current) !== m.patchedHash) throw new Error('VS Code changed after patching. Refusing to overwrite other changes.');
  const backup = fs.readFileSync(m.backup, 'utf8');
  if (hash(backup) !== m.originalHash) throw new Error('Backup checksum mismatch. No app files changed.');
  atomicWrite(m.file, backup, fs.statSync(m.file).mode & 0o777);
  fs.unlinkSync(manifestFile);
  return true;
}

module.exports = { atomicWrite, install, remove, hash, START, HOOK };
