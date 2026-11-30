# GlassIt Mac

Fine-step whole-window transparency controls for Visual Studio Code on macOS. Adjust how much your wallpaper shows through with keyboard shortcuts, presets, or an exact opacity value.

**Publisher:** [tuanminhit](https://marketplace.visualstudio.com/publishers/tuanminhit)  
**Extension:** `tuanminhit.glassit-mac`  
**Source code:** [github.com/ntm204/glassit-mac](https://github.com/ntm204/glassit-mac)  
**License:** [MIT](LICENSE) · **Status:** Preview

![GlassIt Mac preview showing a translucent VS Code window](https://raw.githubusercontent.com/ntm204/glassit-mac/main/assets/preview.png)

## What it does

GlassIt Mac changes the opacity of the entire VS Code window. The editor, code, sidebar, and text all become translucent together so your desktop can show through. It does not blur the desktop or add a wallpaper inside VS Code.

The opacity controls run locally and apply a small change in one native window update. Keyboard adjustments use a fine default step of 2/255 to avoid large jumps.

## Controls

| Action | macOS shortcut | Command Palette |
|---|---|---|
| Make the window more transparent | `⌘ Option Z` | GlassIt Mac: Increase Transparency |
| Make the window more opaque | `⌘ Option C` | GlassIt Mac: Decrease Transparency |
| Return to fully opaque | `⌘ Option X` | GlassIt Mac: Reset to Opaque |
| Enter an exact opacity value | — | GlassIt Mac: Set Opacity… |
| Choose a preset | — | GlassIt Mac: Choose Opacity Preset |

Run **GlassIt Mac: Enable** once, save your work, then quit and reopen VS Code with `⌘Q`. A window restart is needed because the extension adds a small loader to VS Code's Electron main process. Use **GlassIt Mac: Disable and Restore App** to remove that change and return VS Code to its original state.

Opacity values range from 80 to 255. **Lower values show more of the desktop; 255 is fully opaque.** The default is 235, with a 2-point keyboard step. Change `glassitMac.alpha` and `glassitMac.step` in VS Code Settings if you prefer different values.

## macOS and Windows behavior

This Marketplace extension is the macOS build. Windows has a native window transparency path in the original GlassIt-VSC project. macOS uses Electron's `BrowserWindow.setOpacity()` API instead. The two operating systems use different native window compositors, so their animation and response can feel different.

To avoid blocking the VS Code main process with a stream of per-frame native calls, the Mac build applies one native opacity update per key press. The default step is deliberately small. This favors responsive control over a long animated fade. If changes still pause noticeably on your Mac, please report your macOS and VS Code versions, whether you use multiple windows, and the opacity step setting.

This extension changes the whole window, including text. It does not offer per-panel opacity, background blur, or Windows support in this package.

## Safety and privacy

- The extension has no telemetry, network calls, or account requirement.
- It does not launch shell commands, request Accessibility permissions, or change VS Code checksum settings.
- Enabling requires write access to the VS Code application. The extension never requests elevated privileges.
- A checksum-verified backup is kept locally. Disable restores the original app file and refuses to overwrite changes made by another tool or a newer VS Code update.
- An app integrity warning may appear because enabling modifies the VS Code Electron bootstrap. VS Code updates can remove the change; run Enable again after updating.
- Use one VS Code profile to enable or disable the shared app change. Competing window transparency patches must be removed first.

## Troubleshooting

- **The effect does not start:** run Enable, then quit VS Code fully with `⌘Q` and reopen it.
- **Opacity feels too strong:** increase `glassitMac.alpha` or lower the `glassitMac.step` setting.
- **The app reports an existing patch:** remove other transparency extensions, then use Disable and Restore App from the profile that enabled the patch.
- **The window fails to start:** close VS Code and follow the recovery steps in [the source README](https://github.com/ntm204/glassit-mac#remove--recover).

## Source and contribution

- [Source repository](https://github.com/ntm204/glassit-mac)
- [Report a bug or request a feature](https://github.com/ntm204/glassit-mac/issues)
- [Changelog](CHANGELOG.md)

The original [GlassIt-VSC](https://github.com/hikarin522/GlassIt-VSC) inspired the keyboard workflow. GlassIt Mac is an independent macOS implementation; it is not affiliated with the original project.

## Ideas for future versions

Potential additions include an opacity slider in a small Quick Pick, per-window control, and a first-run setup check that explains the required restart and app-write permission before enabling. These need to preserve the simple keyboard workflow and the safe restore path.
