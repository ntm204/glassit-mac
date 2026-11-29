# GlassIt Mac

Independent macOS reimplementation of the [GlassIt-VSC](https://github.com/hikarin522/GlassIt-VSC) keyboard workflow. Not an official upstream release. No upstream code or publisher identity is bundled. This adjusts **whole-window opacity, including text**. It does not implement background blur or Liquid Glass.

Public preview by **tuanminhit**. Extension ID: `tuanminhit.glassit-mac`.

![GlassIt Mac preview showing a translucent VS Code window](https://raw.githubusercontent.com/ntm204/glassit-mac/main/assets/preview.png)

## Try it

1. Install `glassit-mac-0.1.1.vsix` with VS Code's **Extensions: Install from VSIX**.
2. Run **GlassIt Mac: Enable** from the Command Palette.
3. Save your work, quit VS Code with **Cmd+Q**, and reopen. Reload Window alone cannot reload the main process.
4. **Cmd+Option+Z** increases transparency, **Cmd+Option+C** decreases it, **Cmd+Option+X** restores full opacity.

The default alpha is 235/255. The lower bound is 80 to prevent an invisible editor. Settings use `glassitMac.alpha`, `glassitMac.step` and `glassitMac.showStatus`. Existing Custom CSS settings are not modified. Status can also be inspected with **GlassIt Mac: Show Status** if your status bar is hidden. For direct control, run **GlassIt Mac: Set Opacity…** and enter 80–255, or choose **GlassIt Mac: Choose Opacity Preset**. Lower values mean more transparency.

## Implementation and limits

VS Code extensions do not have Electron BrowserWindow access. Enable appends a marked dynamic import to `out/main.js`; a small CommonJS runtime calls Electron's documented `BrowserWindow.setOpacity()` in the main process. The patch is only accepted for an ESM `./out/main.js` bootstrap. A syntax/layout check is not a guarantee of compatibility with every future VS Code release.

The extension runs locally (`extensionKind: ui`). Its settings apply to all VS Code workbench windows in the same app/profile setup, not just the focused window. Use a single profile for enabling/disabling the patch. Known competing window-transparency extensions are rejected. The runtime uses a local JSON file, no network, no shell commands, no remote debugging, and no Accessibility permission. Files are written atomically. A lightweight file check notices setting changes within about 50 ms; each opacity change eases smoothly over 150 ms. A one-second safety poll catches missed events and stale heartbeats. An inactive or missing extension heartbeat restores opacity within 35 seconds (plus one poll).

Enabling requires write access to the VS Code app. Permission failures are reported; this extension never escalates privileges. The app modification can cause an integrity/signature warning. It does not disable integrity checks or change stored VS Code checksums. After an editor update, run Enable again; no automatic patching of new builds.

## Remove / recover

Run **GlassIt Mac: Disable and Restore App**, quit and reopen VS Code, then uninstall. Removing the extension alone leaves a harmless bootstrap import and backup; opacity returns to 100% after its heartbeat expires. Disable first for a clean uninstall.

The exact original bootstrap is stored with SHA-256 verification in the extension's global storage. Restore refuses to overwrite another tool's changes or restore an old bootstrap over a new VS Code build.

If VS Code cannot launch, close it and run:

```sh
# Run from this project or the installed extension directory.
node scripts/restore.cjs "$HOME/Library/Application Support/Code/User/globalStorage/tuanminhit.glassit-mac"
```

For a non-default profile, supply that profile's storage path from **Show Status**.

## Upgrade from the local build

Uninstall `tuanminhit-local.glassit-mac` before installing this version so command IDs do not collide. Run **GlassIt Mac: Enable** after installing. The exact legacy patch is migrated to the new publisher's storage, including when the old extension storage has already been deleted. Unknown or modified patches are rejected. Quit and reopen VS Code afterward.

## Privacy

No telemetry, network requests, account, or API key. Runtime configuration and recovery copies stay on your Mac.

## Develop

No npm packages or network downloads required. Node 20+ and Python 3:

```sh
npm test
npm run package
```

Tests cover exact restoration, duplicate installation, foreign changes, editor upgrades, backup corruption, incompatible bootstraps, publisher migration and fail-opaque runtime logic. The initial build was tried successfully on the author's Mac with VS Code 1.147.0. Wider version, profile and Intel Mac compatibility remains unverified; this release is a public preview.

API reference: https://www.electronjs.org/docs/latest/api/browser-window#winsetopacityopacity-windows-macos
