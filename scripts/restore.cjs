// Emergency recovery, works without starting VS Code:
//   node scripts/restore.cjs                 restores every GlassIt install found for this user
//   node scripts/restore.cjs "<storage dir>" restores one storage folder
const fs = require('node:fs');
const path = require('node:path');
const { atomicWrite, remove } = require('../src/patcher.cjs');
const { locations } = require('../src/uninstall.cjs');
const given = process.argv[2];
if (given && !fs.existsSync(given)) {
  console.error(`No such folder: ${given}`);
  process.exit(1);
}
const folders = given ? [given] : locations().map(l => l.storage);
if (!folders.length) console.log('No GlassIt Mac install found.');
for (const storage of folders) {
  atomicWrite(path.join(storage, 'runtime.json'), JSON.stringify({ enabled: false, updatedAt: Date.now() }));
  try { console.log(`${storage}: ${remove(storage) ? 'original VS Code files restored. Restart VS Code.' : 'no patch remains.'}`); }
  catch (error) { console.error(`${storage}: ${error.message}`); process.exitCode = 1; }
}
