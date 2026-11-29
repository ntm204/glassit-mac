// Emergency recovery, works without starting VS Code. Pass its extension storage folder.
const fs = require('node:fs');
const path = require('node:path');
const { atomicWrite, remove } = require('../src/patcher.cjs');
const storage = process.argv[2];
if (!storage || !fs.existsSync(storage)) {
  console.error('Usage: node scripts/restore.cjs "/path/to/Code/User/globalStorage/tuanminhit.glassit-mac"');
  process.exit(1);
}
atomicWrite(path.join(storage,'runtime.json'),JSON.stringify({enabled:false,updatedAt:Date.now(),alpha:255}));
try { console.log(remove(storage) ? 'Original bootstrap restored. Restart VS Code.' : 'No patch remains.'); }
catch (error) { console.error(error.message); process.exitCode=1; }
