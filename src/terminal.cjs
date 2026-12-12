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

// While glass is on, the terminal draws with the DOM renderer so its background can be clear.
// GlassIt records the value it replaced and gives it back only if the setting is still its own.
const OWNED_FILE = 'terminal-renderer.json';
const KEY = 'gpuAcceleration';

async function takeRenderer(storage, config, target) {
  const file = path.join(storage, OWNED_FILE);
  const current = config.inspect(KEY)?.globalValue;
  if (fs.existsSync(file)) {
    if (current === 'off') return false;
    fs.rmSync(file, { force: true });          // the user changed it since; respect that and take it again
  }
  if (current === 'off') return false;         // already off by the user's own choice: not ours to restore
  fs.mkdirSync(storage, { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ previous: current ?? null }), { mode: 0o600 });
  await config.update(KEY, 'off', target);
  return true;
}

async function releaseRenderer(storage, config, target) {
  const file = path.join(storage, OWNED_FILE);
  let owned;
  try { owned = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
  fs.rmSync(file, { force: true });
  if (config.inspect(KEY)?.globalValue !== 'off') return false;
  await config.update(KEY, owned?.previous ?? undefined, target);
  return true;
}

module.exports.takeRenderer = takeRenderer;
module.exports.releaseRenderer = releaseRenderer;
