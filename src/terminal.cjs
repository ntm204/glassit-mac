const fs = require('node:fs');
const path = require('node:path');

// One-time migration from builds that changed the profile's terminal renderer.
async function restoreRenderer(storage, config, target) {
  const file = path.join(storage, 'terminal-glass.json');
  let preference;
  try { preference = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }

  const previous = preference?.rendererBackup?.previous;
  const key = 'gpuAcceleration';
  if ((previous === null || previous === 'auto' || previous === 'on') &&
      config.inspect(key)?.globalValue === 'off') {
    await config.update(key, previous ?? undefined, target);
  }
  fs.rmSync(file, { force: true });
}

module.exports = { restoreRenderer };
