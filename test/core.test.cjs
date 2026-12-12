const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { install, remove, START } = require('../src/patcher.cjs');
const { desiredOpacity } = require('../src/runtime.cjs');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'glassit-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const app = path.join(root,'app'), storage = path.join(root,'storage');
  fs.mkdirSync(path.join(app,'out'),{recursive:true});
  fs.writeFileSync(path.join(app,'package.json'),JSON.stringify({type:'module',main:'./out/main.js'}));
  const file=path.join(app,'out/main.js');
  fs.writeFileSync(file,'console.log("original app");\n');
  return { app,storage,file, source:path.resolve(__dirname,'../src/runtime.cjs') };
}
test('install is idempotent; disable restores exact original bytes', t => {
  const f=fixture(t), before=fs.readFileSync(f.file);
  assert.equal(install(f.app,f.storage,f.source),true);
  assert.equal(install(f.app,f.storage,f.source),false);
  assert.equal(fs.readFileSync(f.file,'utf8').split(START).length,2);
  assert.equal(remove(f.storage),true);
  assert.deepEqual(fs.readFileSync(f.file),before);
  assert.equal(remove(f.storage),false);
});
test('upgrading an installed runtime keeps the bootstrap and backup intact', t => {
  const f = fixture(t);
  const upgrade = path.join(f.app, 'new-runtime.cjs');
  fs.writeFileSync(upgrade, 'exports.start = () => {};');
  assert.equal(install(f.app, f.storage, upgrade, { existingOnly: true }), false);
  install(f.app, f.storage, f.source);
  const bootstrap = fs.readFileSync(f.file);
  const manifest = fs.readFileSync(path.join(f.storage, 'patch.json'));
  assert.equal(install(f.app, f.storage, upgrade, { existingOnly: true }), true);
  assert.equal(install(f.app, f.storage, upgrade, { existingOnly: true }), false);
  assert.deepEqual(fs.readFileSync(path.join(f.storage, 'runtime.cjs')), fs.readFileSync(upgrade));
  assert.deepEqual(fs.readFileSync(f.file), bootstrap);
  assert.deepEqual(fs.readFileSync(path.join(f.storage, 'patch.json')), manifest);
});
test('will not overwrite app changes made by another tool', t => {
  const f=fixture(t); install(f.app,f.storage,f.source);
  fs.appendFileSync(f.file,'// another change');
  const before=fs.readFileSync(f.file);
  assert.throws(()=>remove(f.storage),/changed after patching/);
  assert.deepEqual(fs.readFileSync(f.file),before);
});
test('disable after VS Code update never restores an older build', t => {
  const f=fixture(t); install(f.app,f.storage,f.source);
  fs.writeFileSync(f.file,'// new VS Code version');
  assert.equal(remove(f.storage),false);
  assert.equal(fs.readFileSync(f.file,'utf8'),'// new VS Code version');
});
test('repair after a VS Code update backs up and restores the new bootstrap', t => {
  const f = fixture(t);
  install(f.app, f.storage, f.source);
  const updated = 'console.log("updated app");\n';
  fs.writeFileSync(f.file, updated);
  assert.equal(install(f.app, f.storage, f.source), true);
  assert.equal(remove(f.storage), true);
  assert.equal(fs.readFileSync(f.file, 'utf8'), updated);
});

test('upgrade restores only the terminal setting that GlassIt owned', async t => {
  const f = fixture(t);
  const { restoreRenderer } = require('../src/terminal.cjs');
  fs.mkdirSync(f.storage);
  const file = path.join(f.storage, 'terminal-glass.json');
  const backup = previous => fs.writeFileSync(file, JSON.stringify({ rendererBackup: { previous } }));
  let globalValue = 'off';
  const config = {
    inspect: () => ({ globalValue }),
    update: async (_key, value) => { globalValue = value; },
  };
  backup('on');
  await restoreRenderer(f.storage, config, 1);
  assert.equal(globalValue, 'on');
  assert.equal(fs.existsSync(file), false);

  globalValue = 'off';
  backup(null);
  await restoreRenderer(f.storage, config, 1);
  assert.equal(globalValue, undefined);

  globalValue = 'auto';
  backup('on');
  await restoreRenderer(f.storage, config, 1);
  assert.equal(globalValue, 'auto');
});

test('corrupt backup is rejected', t => {
  const f=fixture(t); install(f.app,f.storage,f.source);
  const m=JSON.parse(fs.readFileSync(path.join(f.storage,'patch.json')));
  fs.writeFileSync(m.backup,'broken');
  assert.throws(()=>remove(f.storage),/checksum/);
});
test('unsupported bootstrap and known conflicting patches rejected', t => {
  const f=fixture(t);
  fs.writeFileSync(f.file,'// vscode-vibrancy patch');
  assert.throws(()=>install(f.app,f.storage,f.source),/Another transparency/);
  fs.writeFileSync(path.join(f.app,'package.json'),'{"type":"commonjs"}');
  assert.throws(()=>install(f.app,f.storage,f.source),/Unsupported/);
});
test('runtime fails opaque for stale, disabled, corrupt, or future config', () => {
  const now=100000;
  assert.equal(desiredOpacity({enabled:true,alpha:235,updatedAt:now},now),235/255);
  for (const state of [null,{}, {enabled:false,alpha:90,updatedAt:now},
    {enabled:true,alpha:90,updatedAt:0}, {enabled:true,alpha:'90',updatedAt:now},
    {enabled:true,alpha:90,updatedAt:now+10000}]) assert.equal(desiredOpacity(state,now),1);
  assert.equal(desiredOpacity({enabled:true,alpha:1,updatedAt:now},now),80/255);
  assert.equal(desiredOpacity({enabled:true,alpha:999,updatedAt:now},now),1);
});

test('public publisher adopts the exact old local patch and restores cleanly', t => {
  const f=fixture(t), before=fs.readFileSync(f.file);
  const old=path.join(f.storage,'tuanminhit-local.glassit-mac');
  const current=path.join(f.storage,'tuanminhit.glassit-mac');
  install(f.app,old,f.source);
  fs.rmSync(old,{recursive:true}); // users may already have removed old extension data
  assert.equal(install(f.app,current,f.source),true);
  assert.equal(fs.readFileSync(f.file,'utf8').includes('tuanminhit-local'),false);
  assert.equal(remove(current),true);
  assert.deepEqual(fs.readFileSync(f.file),before);
});

test('migration refuses an altered local bootstrap', t => {
  const f=fixture(t);
  install(f.app,path.join(f.storage,'tuanminhit-local.glassit-mac'),f.source);
  fs.appendFileSync(f.file,'// foreign change after patch');
  const before=fs.readFileSync(f.file);
  assert.throws(()=>install(f.app,path.join(f.storage,'tuanminhit.glassit-mac'),f.source),/another profile/);
  assert.deepEqual(fs.readFileSync(f.file),before);
});

test('runtime changes only workbench windows and resets when config disappears', async t => {
  if (process.platform !== 'darwin') return t.skip('macOS runtime');
  const { EventEmitter } = require('node:events');
  const { start, SIGNAL_FILE, READY_FILE } = require('../src/runtime.cjs');
  const { atomicWrite } = require('../src/patcher.cjs');
  const f=fixture(t), file=path.join(f.app,'state.json');
  fs.writeFileSync(file,JSON.stringify({enabled:true,alpha:200,updatedAt:Date.now()}));
  const app=new EventEmitter(); app.whenReady=()=>Promise.resolve();
  const makeWindow = url => ({opacity:1,isDestroyed:()=>false,webContents:{getURL:()=>url},
    getOpacity(){return this.opacity;},setOpacity(value){this.opacity=value;}});
  const editor=makeWindow('vscode-file://vscode-app/path/workbench/workbench.html');
  const devtools=makeWindow('devtools://devtools/bundled/inspector.html');
  t.after(()=>{app.emit('will-quit');delete globalThis[Symbol.for('tuanminhit.glassit-mac.runtime')];});
  start(file,{app,BrowserWindow:{getAllWindows:()=>[editor,devtools]}});
  await new Promise(resolve=>setTimeout(resolve,220));
  const readyFile = path.join(f.app, READY_FILE);
  const ready = JSON.parse(fs.readFileSync(readyFile, 'utf8'));
  assert.equal(ready.pid, process.pid);
  assert.equal(ready.hash, require('../src/patcher.cjs').hash(fs.readFileSync(f.source, 'utf8')));
  assert.ok(Math.abs(editor.opacity-200/255)<0.002);
  assert.equal(devtools.opacity,1);
  let updateTimer;
  const signalled = new Promise((resolve, reject) => {
    updateTimer = setTimeout(() => reject(new Error('No opacity update from file notification')), 600);
    editor.setOpacity = value => { editor.opacity = value; resolve(value); };
  });
  atomicWrite(file, JSON.stringify({enabled:true,alpha:198,updatedAt:Date.now()}));
  fs.writeFileSync(path.join(f.app, SIGNAL_FILE), '1');
  try { assert.equal(await signalled, 198 / 255); }
  finally { clearTimeout(updateTimer); }
  fs.unlinkSync(file);
  await new Promise(resolve=>setTimeout(resolve,1300));
  assert.ok(Math.abs(editor.opacity-1)<0.002);
  app.emit('will-quit');
  assert.equal(fs.existsSync(readyFile), false);
});

test('GlassIt keeps the chosen opacity through pause and repair without reloading the window', async t => {
  if (process.platform !== 'darwin') return t.skip('macOS extension');
  const { createRequire } = require('node:module');
  const { runInNewContext } = require('node:vm');
  const { hash } = require('../src/patcher.cjs');
  const { READY_FILE } = require('../src/runtime.cjs');
  const f = fixture(t);
  const commands = new Map();
  const invoked = [];
  const messages = [];
  let menu;
  let nextChoice;
  const vscode = {
    env: { appRoot: f.app },
    StatusBarAlignment: { Right: 2 },
    ConfigurationTarget: { Global: 1 },
    extensions: { getExtension() {} },
    workspace: {
      getConfiguration: () => ({ get: (_key, value) => value }),
      onDidChangeConfiguration() {},
    },
    window: {
      createOutputChannel: () => ({ appendLine() {} }),
      createStatusBarItem: () => ({ show() {}, hide() {} }),
      async showInformationMessage(...args) {
        messages.push(args);
        const choice = nextChoice;
        nextChoice = undefined;
        return choice;
      },
      showErrorMessage: message => assert.fail(message),
      async showQuickPick(items) { menu = items; },
    },
    commands: {
      registerCommand: (name, fn) => commands.set(name, fn),
      executeCommand: name => {
        invoked.push(name);
        return commands.get(name)?.();
      },
    },
  };
  const filename = path.resolve(__dirname, '../src/extension.cjs');
  const localRequire = createRequire(filename);
  const mod = { exports: {} };
  runInNewContext(fs.readFileSync(filename, 'utf8'), {
    __dirname: path.dirname(filename), module: mod, process,
    setInterval: () => 0, clearInterval() {},
    require(name) {
      if (name === 'vscode') return vscode;
      return localRequire(name);
    },
  }, { filename });
  const context = {
    globalStorageUri: { fsPath: f.storage },
    globalState: { get: () => false, async update() {} },
    subscriptions: [],
  };
  mod.exports.activate(context);
  await vscode.commands.executeCommand('glassitMac.controls');
  assert.equal(menu[0].label, 'Enable GlassIt Mac');
  await vscode.commands.executeCommand('glassitMac.enable');
  assert.match(messages.at(-1)[0], /press Cmd\+Q, and reopen VS Code/);
  await vscode.commands.executeCommand('glassitMac.controls');
  assert.equal(menu[0].command, 'increase');

  fs.writeFileSync(path.join(f.storage, READY_FILE), JSON.stringify({
    pid: process.pid, hash: hash(fs.readFileSync(f.source, 'utf8')),
  }));
  await vscode.commands.executeCommand('glassitMac.controls');
  const runtimeFile = path.join(f.storage, 'runtime.json');
  const bootstrap = fs.readFileSync(f.file);
  assert.ok(!menu.some(item => item.command === 'reload'));
  assert.equal(JSON.parse(fs.readFileSync(runtimeFile, 'utf8')).enabled, true);
  assert.deepEqual(fs.readFileSync(f.file), bootstrap);
  await vscode.commands.executeCommand('glassitMac.disable');
  assert.equal(JSON.parse(fs.readFileSync(runtimeFile, 'utf8')).enabled, false);
  assert.deepEqual(messages.at(-1).slice(1), ['Turn back on']);
  assert.deepEqual(fs.readFileSync(f.file), bootstrap);
  await vscode.commands.executeCommand('glassitMac.controls');
  assert.equal(menu[0].label, 'Turn on GlassIt Mac');
  assert.ok(menu.some(item => item.command === 'restore'));

  nextChoice = 'Turn back on';
  await vscode.commands.executeCommand('glassitMac.disable');
  assert.equal(JSON.parse(fs.readFileSync(runtimeFile, 'utf8')).enabled, true);
  assert.deepEqual(fs.readFileSync(f.file), bootstrap);

  // A new VS Code app replaces its main file and the previous process exits.
  await vscode.commands.executeCommand('glassitMac.increase');
  const updated = 'console.log("new VS Code");\n';
  fs.writeFileSync(f.file, updated);
  fs.unlinkSync(path.join(f.storage, READY_FILE));
  mod.exports.activate(context);
  assert.equal(messages.at(-1)[1], 'Repair GlassIt Mac');
  await vscode.commands.executeCommand('glassitMac.controls');
  assert.equal(menu[0].command, 'repair');
  assert.equal(fs.readFileSync(f.file, 'utf8'), updated);

  await vscode.commands.executeCommand('glassitMac.repair');
  assert.match(messages.at(-1)[0], /press Cmd\+Q, and reopen VS Code/);
  assert.ok(!invoked.includes('workbench.action.quit'));
  assert.ok(!invoked.includes('workbench.action.reloadWindow'));
  assert.equal(JSON.parse(fs.readFileSync(runtimeFile, 'utf8')).alpha, 233);
  assert.match(fs.readFileSync(f.file, 'utf8'), /new VS Code/);
});

test('removes files left by older versions and keeps everything else', t => {
  const { LEGACY_FILES, removeLegacyFiles } = require('../src/legacy.cjs');
  const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'glassit-legacy-'));
  t.after(() => fs.rmSync(storage, { recursive: true, force: true }));
  for (const name of LEGACY_FILES) fs.writeFileSync(path.join(storage, name), '{}');
  fs.writeFileSync(path.join(storage, 'runtime.json'), '{}');
  fs.mkdirSync(path.join(storage, 'surface-rules.json.d'));
  assert.deepEqual(removeLegacyFiles(storage).sort(), [...LEGACY_FILES].sort());
  assert.deepEqual(fs.readdirSync(storage).sort(), ['runtime.json', 'surface-rules.json.d']);
  assert.deepEqual(removeLegacyFiles(storage), []);
});
