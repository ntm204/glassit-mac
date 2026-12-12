// Run by VS Code when GlassIt Mac is uninstalled ("vscode:uninstall" in package.json).
const { uninstall } = require('../src/uninstall.cjs');
for (const r of uninstall()) {
  console.log(`GlassIt Mac: ${r.storage}: app files ${r.restored ? 'restored' : 'already original'}` +
    `${r.terminal ? ', terminal setting returned' : ''}${r.error ? `, ${r.error}` : ''}`);
}
