const fs = require('node:fs');
const path = require('node:path');

// Files left by 0.6.2 and earlier (wallpaper glass and surface styles). Nothing reads them now.
const LEGACY_FILES = ['paint-audit.request.json', 'paint-audit.result.json', 'surface-picker.json', 'surface-rules.json'];

function removeLegacyFiles(storage) {
  const removed = [];
  for (const name of LEGACY_FILES) {
    const file = path.join(storage, name);
    try {
      if (fs.lstatSync(file).isFile()) { fs.unlinkSync(file); removed.push(name); }
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return removed;
}

module.exports = { LEGACY_FILES, removeLegacyFiles };
