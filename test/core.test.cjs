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
  const { start, SIGNAL_FILE } = require('../src/runtime.cjs');
  const { atomicWrite } = require('../src/patcher.cjs');
  const f=fixture(t), file=path.join(f.app,'state.json');
  fs.writeFileSync(file,JSON.stringify({enabled:true,alpha:200,updatedAt:Date.now()}));
  const app=new EventEmitter(); app.whenReady=()=>Promise.resolve();
  const makeWindow = url => ({opacity:1,isDestroyed:()=>false,webContents:{getURL:()=>url},
    getOpacity(){return this.opacity;},setOpacity(value){this.opacity=value;}});
  const editor=makeWindow('vscode-file://vscode-app/path/workbench/workbench.html');
  const devtools=makeWindow('devtools://devtools/bundled/inspector.html');
  t.after(()=>{app.emit('before-quit');delete globalThis[Symbol.for('tuanminhit.glassit-mac.runtime')];});
  start(file,{app,BrowserWindow:{getAllWindows:()=>[editor,devtools]}});
  await new Promise(resolve=>setTimeout(resolve,220));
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
});
