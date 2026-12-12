const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { install, remove, START } = require('../src/patcher.cjs');
const { desiredGlass, CSS_FILE } = require('../src/runtime.cjs');
const { CSS } = require('../src/styles.cjs');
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
test('runtime turns glass off for stale, disabled, corrupt, or future config', () => {
  const now=100000;
  assert.equal(desiredGlass({enabled:true,updatedAt:now},now),true);
  for (const state of [null,{}, {enabled:false,updatedAt:now}, {enabled:'true',updatedAt:now},
    {enabled:true,updatedAt:0}, {enabled:true,updatedAt:now+10000}]) assert.equal(desiredGlass(state,now),false);
});
test('glass styles change backgrounds only, never text or whole-window opacity', () => {
  assert.doesNotMatch(CSS, /(^|[;{\s])(opacity|color)\s*:/m);
  assert.doesNotMatch(CSS, /filter:\s*(opacity|blur)[^;]*;[^}]*\.monaco-editor\s*\{/);
  // Every large surface turns to glass through its theme variable, however deeply it is nested.
  for (const key of ['titleBar-activeBackground','activityBar-background','sideBar-background',
    'auxiliaryBar-background','editor-background','panel-background','terminal-background','statusBar-background'])
    assert.match(CSS, new RegExp(`--vscode-${key}: (color-mix|transparent)`), key);
  // The saved copy never refers to itself (a self-reference would make the variable invalid).
  assert.doesNotMatch(CSS, /--vscode-([\w-]+):[^;]*var\(--vscode-\1\)/);
  for (const clear of ['.xterm-viewport', '.terminal-wrapper']) assert.ok(CSS.includes(clear), clear);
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

test('runtime glasses only workbench windows and restores them when config disappears', async t => {
  if (process.platform !== 'darwin') return t.skip('macOS runtime');
  const { EventEmitter } = require('node:events');
  const { start, SIGNAL_FILE, READY_FILE } = require('../src/runtime.cjs');
  const { atomicWrite } = require('../src/patcher.cjs');
  const f=fixture(t), file=path.join(f.app,'state.json');
  fs.writeFileSync(file,JSON.stringify({enabled:true,updatedAt:Date.now()}));
  fs.writeFileSync(path.join(f.app, CSS_FILE), 'body{background:transparent}');
  const app=new EventEmitter(); app.whenReady=()=>Promise.resolve();
  const makeWindow = url => {
    const contents = new EventEmitter();
    Object.assign(contents, { css: new Map(), next: 0, getURL: () => url,
      async insertCSS(css) { const key = 'k' + (++this.next); this.css.set(key, css); return key; },
      async removeInsertedCSS(key) { this.css.delete(key); } });
    return { opacity: 200 / 255, vibrancy: null, background: '#1E1E1E', isDestroyed: () => false, webContents: contents,
      getOpacity() { return this.opacity; }, setOpacity(v) { this.opacity = v; },
      setVibrancy(v) { this.vibrancy = v; }, getBackgroundColor() { return this.background; },
      setBackgroundColor(v) { this.background = v; } };
  };
  const editor=makeWindow('vscode-file://vscode-app/path/workbench/workbench.html');
  const devtools=makeWindow('devtools://devtools/bundled/inspector.html');
  const ran = { webview: [], other: [] };
  editor.webContents.mainFrame = { framesInSubtree: [
    { url: 'vscode-webview://abc/index.html', executeJavaScript: async code => { ran.webview.push(code); } },
    { url: 'https://example.com/', executeJavaScript: async code => { ran.other.push(code); } },
  ] };
  fs.writeFileSync(path.join(f.app, 'webview.css'), 'html{background:transparent}');
  t.after(()=>{app.emit('will-quit');delete globalThis[Symbol.for('tuanminhit.glassit-mac.runtime')];});
  start(file,{app,BrowserWindow:{getAllWindows:()=>[editor,devtools]}});
  await new Promise(resolve=>setTimeout(resolve,220));
  const readyFile = path.join(f.app, READY_FILE);
  const ready = JSON.parse(fs.readFileSync(readyFile, 'utf8'));
  assert.equal(ready.pid, process.pid);
  assert.equal(ready.hash, require('../src/patcher.cjs').hash(fs.readFileSync(f.source, 'utf8')));
  assert.equal(editor.vibrancy, 'under-window');
  assert.equal(editor.background, '#00000000');
  // Webviews get the clear sheet; other frames are never touched.
  assert.ok(ran.webview.some(code => code.includes('html{background:transparent}')));
  assert.equal(ran.other.length, 0);
  // The material is read from glass.json and swapped without a restart.
  fs.writeFileSync(path.join(f.app, 'glass.json'), JSON.stringify({ material: 'hud' }));
  fs.writeFileSync(path.join(f.app, SIGNAL_FILE), '1');
  await new Promise(resolve=>setTimeout(resolve,300));
  assert.equal(editor.vibrancy, 'hud');
  fs.writeFileSync(path.join(f.app, 'glass.json'), JSON.stringify({ material: 'not-a-material' }));
  fs.writeFileSync(path.join(f.app, SIGNAL_FILE), '1');
  await new Promise(resolve=>setTimeout(resolve,300));
  assert.equal(editor.vibrancy, 'under-window', 'unknown materials fall back to the default');
  fs.writeFileSync(path.join(f.app, 'glass.json'), JSON.stringify({}));
  fs.writeFileSync(path.join(f.app, SIGNAL_FILE), '1');
  await new Promise(resolve=>setTimeout(resolve,300));
  assert.equal(editor.vibrancy, 'under-window');
  // VS Code repaints the window background on layout changes (terminal, panels); glass survives it.
  editor.setBackgroundColor('#252526');
  assert.equal(editor.background, '#00000000');
  // Diagnostics: a request file produces a read-only snapshot of the window.
  editor.id = 7;
  editor.webContents.executeJavaScript = async () => ({ body: { background: 'rgba(0, 0, 0, 0)' } });
  fs.writeFileSync(path.join(f.app, 'audit.js'), '(() => ({}))()');
  fs.writeFileSync(path.join(f.app, 'diagnose.request'), '');
  fs.writeFileSync(path.join(f.app, SIGNAL_FILE), '1');
  await new Promise(resolve=>setTimeout(resolve,300));
  const report = JSON.parse(fs.readFileSync(path.join(f.app, 'diagnose.json'), 'utf8'));
  assert.equal(report.windows.length, 1);
  assert.equal(report.windows[0].glass, true);
  assert.equal(report.windows[0].dom.body.background, 'rgba(0, 0, 0, 0)');
  assert.equal(fs.existsSync(path.join(f.app, 'diagnose.request')), false);
  // A window reload drops inserted CSS; GlassIt adds it again.
  editor.webContents.css.clear();
  editor.webContents.emit('did-finish-load');
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.equal(editor.webContents.css.size, 1);
  // A load event that did not clear the page's styles must not leave an old sheet behind.
  editor.webContents.emit('did-finish-load');
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.equal(editor.webContents.css.size, 1, 'exactly one GlassIt sheet after any load event');
  // Turning off through the signal file restores the window right away.
  atomicWrite(file, JSON.stringify({enabled:false,updatedAt:Date.now()}));
  fs.writeFileSync(path.join(f.app, SIGNAL_FILE), '1');
  await new Promise(resolve=>setTimeout(resolve,300));
  assert.equal(editor.vibrancy, null);
  assert.equal(editor.background, '#252526', 'the colour VS Code last asked for comes back');
  assert.equal(editor.webContents.css.size, 0);
  editor.setBackgroundColor('#1E1E1E');
  assert.equal(editor.background, '#1E1E1E', 'VS Code controls the background again when glass is off');
  atomicWrite(file, JSON.stringify({enabled:true,updatedAt:Date.now()}));
  await new Promise(resolve=>setTimeout(resolve,1300));
  assert.equal(editor.vibrancy, 'under-window');
  fs.unlinkSync(file);
  await new Promise(resolve=>setTimeout(resolve,1300));
  assert.equal(editor.vibrancy, null);
  assert.equal(editor.background, '#1E1E1E');
  app.emit('will-quit');
  assert.equal(fs.existsSync(readyFile), false);
});

test('GlassIt keeps its state through pause and repair without reloading the window', async t => {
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
  let terminalSetting = 'auto';
  const vscode = {
    env: { appRoot: f.app },
    StatusBarAlignment: { Right: 2 },
    ConfigurationTarget: { Global: 1 },
    extensions: { getExtension() {} },
    workspace: {
      getConfiguration: () => ({ get: (_key, value) => value, inspect: () => ({ globalValue: terminalSetting }),
        update: async (_key, value) => { terminalSetting = value; } }),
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
  assert.equal(terminalSetting, 'off', 'terminal draws without GPU so glass shows through');
  assert.equal(fs.readFileSync(path.join(f.storage, CSS_FILE), 'utf8'), CSS);
  await vscode.commands.executeCommand('glassitMac.controls');
  assert.equal(menu[0].command, 'disable');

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
  assert.equal(JSON.parse(fs.readFileSync(runtimeFile, 'utf8')).enabled, true);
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

test('terminal renderer is borrowed while glass is on and returned exactly', async t => {
  const { takeRenderer, releaseRenderer } = require('../src/terminal.cjs');
  const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'glassit-term-'));
  t.after(() => fs.rmSync(storage, { recursive: true, force: true }));
  let globalValue;
  const config = { inspect: () => ({ globalValue }), update: async (_k, v) => { globalValue = v; } };
  // Unset before: set to off, then unset again.
  assert.equal(await takeRenderer(storage, config, 1), true);
  assert.equal(globalValue, 'off');
  assert.equal(await takeRenderer(storage, config, 1), false);
  assert.equal(await releaseRenderer(storage, config, 1), true);
  assert.equal(globalValue, undefined);
  // The user's own 'off' is never taken or changed.
  globalValue = 'off';
  assert.equal(await takeRenderer(storage, config, 1), false);
  assert.equal(await releaseRenderer(storage, config, 1), false);
  assert.equal(globalValue, 'off');
  // If the user changes it while glass is on, GlassIt leaves their choice alone.
  globalValue = 'on';
  await takeRenderer(storage, config, 1);
  globalValue = 'auto';
  assert.equal(await releaseRenderer(storage, config, 1), false);
  assert.equal(globalValue, 'auto');
});

test('window hook: added once, restored byte for byte, never guessed on unknown builds', t => {
  const { HOOK } = require('../src/patcher.cjs');
  const f = fixture(t);
  const impl = path.join(f.app, 'out', 'mainImpl.js');
  const source = 'a();ce("code/willCreateCodeBrowserWindow"),this._win=new kn.BrowserWindow(sn),b();\n';
  fs.writeFileSync(impl, source);
  install(f.app, f.storage, f.source);
  const hooked = fs.readFileSync(impl, 'utf8');
  assert.ok(hooked.includes(HOOK));
  assert.match(hooked, /new kn\.BrowserWindow\(\/\*GLASSIT_MAC_HOOK_V2\*\/\(globalThis\.__glassitWindowOptions\?globalThis\.__glassitWindowOptions\(sn\):sn\)\)/);
  // Without the runtime the expression is the original options object.
  const sn = { width: 1 }; const kn = { BrowserWindow: function (o) { this.o = o; } }; let win;
  (function () { eval(hooked.match(/this\._win=new[^,]+/)[0].replace('this._win', 'win')); })();
  assert.equal(win.o, sn);
  assert.equal(install(f.app, f.storage, f.source), false, 'second install changes nothing');
  assert.equal(hooked.split(HOOK).length, 2);
  assert.equal(remove(f.storage), true);
  assert.equal(fs.readFileSync(impl, 'utf8'), source);

  // A build with no call site, or with two, is left exactly as it is.
  for (const other of ['no window here;\n', 'this._win=new a.BrowserWindow(b);this._win=new a.BrowserWindow(c);\n']) {
    const g = fixture(t);
    const file = path.join(g.app, 'out', 'mainImpl.js');
    fs.writeFileSync(file, other);
    install(g.app, g.storage, g.source);
    assert.equal(fs.readFileSync(file, 'utf8'), other);
    remove(g.storage);
  }
});

test('runtime adds vibrancy to new windows only while glass is on', t => {
  if (process.platform !== 'darwin') return t.skip('macOS runtime');
  const { EventEmitter } = require('node:events');
  const { start } = require('../src/runtime.cjs');
  delete globalThis[Symbol.for('tuanminhit.glassit-mac.runtime')];
  const f = fixture(t), file = path.join(f.app, 'state.json');
  fs.writeFileSync(file, JSON.stringify({ enabled: true, updatedAt: 0 }));     // old lease: launch time
  fs.writeFileSync(path.join(f.app, 'glass.json'), JSON.stringify({ material: 'hud' }));
  const app = new EventEmitter(); app.whenReady = () => new Promise(() => {});
  start(file, { app, BrowserWindow: { getAllWindows: () => [] } });
  t.after(() => { delete globalThis.__glassitWindowOptions; delete globalThis[Symbol.for('tuanminhit.glassit-mac.runtime')]; });
  const opts = globalThis.__glassitWindowOptions({ width: 800, backgroundColor: '#121314' });
  assert.deepEqual(opts, { width: 800, backgroundColor: '#00000000', vibrancy: 'hud', visualEffectState: 'active' });
  fs.writeFileSync(file, JSON.stringify({ enabled: false, updatedAt: Date.now() }));
  const plain = { width: 800 };
  assert.equal(globalThis.__glassitWindowOptions(plain), plain);
});

test('window hook also covers floating editor windows and upgrades an older hook exactly', t => {
  const { HOOK } = require('../src/patcher.cjs');
  const f = fixture(t);
  const impl = path.join(f.app, 'out', 'mainImpl.js');
  const source = 'this._win=new kn.BrowserWindow(sn);x({action:"allow",overrideBrowserWindowOptions:this.auxiliaryWindowsMainService?.createWindow(s)});\n';
  // Simulate a 0.8 install: hook V1 on the main window only, recorded in the manifest.
  fs.writeFileSync(impl, source);
  install(f.app, f.storage, f.source);
  const v2 = fs.readFileSync(impl, 'utf8');
  assert.equal(v2.split(HOOK).length, 3, 'main and floating windows are both hooked');
  assert.match(v2, /overrideBrowserWindowOptions:\/\*GLASSIT_MAC_HOOK_V2\*\/\(globalThis\.__glassitWindowOptions\?globalThis\.__glassitWindowOptions\(this\.auxiliaryWindowsMainService\?\.createWindow\(s\)\)/);
  assert.equal(remove(f.storage), true);
  assert.equal(fs.readFileSync(impl, 'utf8'), source);
  // Upgrade path: a V1-hooked file is restored to the original, then hooked as V2.
  install(f.app, f.storage, f.source);
  const m = JSON.parse(fs.readFileSync(path.join(f.storage, 'patch.json'), 'utf8'));
  const v1 = source.replace('this._win=new kn.BrowserWindow(sn)', 'this._win=new kn.BrowserWindow(/*GLASSIT_MAC_HOOK_V1*/(globalThis.__glassitWindowOptions?globalThis.__glassitWindowOptions(sn):sn))');
  fs.writeFileSync(impl, v1);
  m.hook.patchedHash = require('../src/patcher.cjs').hash(v1);
  fs.writeFileSync(path.join(f.storage, 'patch.json'), JSON.stringify(m));
  install(f.app, f.storage, f.source, { existingOnly: true });
  assert.equal(fs.readFileSync(impl, 'utf8'), v2);
  assert.equal(remove(f.storage), true);
  assert.equal(fs.readFileSync(impl, 'utf8'), source);
});

test('uninstall finds every install, restores app files and returns only its own terminal setting', t => {
  const { locations, releaseRendererInFile, uninstall } = require('../src/uninstall.cjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'glassit-home-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const user = path.join(home, 'Library', 'Application Support', 'Code', 'User');
  const storage = path.join(user, 'globalStorage', 'tuanminhit.glassit-mac');
  const profile = path.join(user, 'profiles', 'p1', 'globalStorage', 'tuanminhit.glassit-mac');
  fs.mkdirSync(storage, { recursive: true }); fs.mkdirSync(profile, { recursive: true });
  assert.deepEqual(locations(home).map(l => l.storage).sort(), [storage, profile].sort());

  // Unset before GlassIt: the line goes away, comments and other lines stay.
  const settings = path.join(user, 'settings.json');
  const before = '{\n  // my settings\n  "editor.fontSize": 13,\n  "terminal.integrated.gpuAcceleration": "off",\n  "a": 1\n}\n';
  fs.writeFileSync(settings, before);
  fs.writeFileSync(path.join(storage, 'terminal-renderer.json'), JSON.stringify({ previous: null }));
  assert.equal(releaseRendererInFile(storage, settings), true);
  assert.equal(fs.readFileSync(settings, 'utf8'), '{\n  // my settings\n  "editor.fontSize": 13,\n  "a": 1\n}\n');
  // A previous value comes back; a value the user changed since is left alone.
  fs.writeFileSync(settings, before);
  fs.writeFileSync(path.join(storage, 'terminal-renderer.json'), JSON.stringify({ previous: 'on' }));
  releaseRendererInFile(storage, settings);
  assert.match(fs.readFileSync(settings, 'utf8'), /"terminal\.integrated\.gpuAcceleration": "on",/);
  fs.writeFileSync(path.join(storage, 'terminal-renderer.json'), JSON.stringify({ previous: null }));
  assert.equal(releaseRendererInFile(storage, settings), false, 'not "off" any more: the user chose');
  assert.equal(releaseRendererInFile(storage, settings), false, 'nothing owned: nothing touched');

  // Full uninstall restores patched app files byte for byte.
  const f = fixture(t);
  const original = fs.readFileSync(f.file);
  install(f.app, storage, f.source);
  assert.notDeepEqual(fs.readFileSync(f.file), original);
  const results = uninstall(home);
  assert.ok(results.find(r => r.storage === storage).restored);
  assert.deepEqual(fs.readFileSync(f.file), original);
});
