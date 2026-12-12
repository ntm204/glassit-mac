# GlassIt Mac

Adjust the transparency of Visual Studio Code on macOS with three keyboard shortcuts. The effect applies to the entire window, including text and the integrated terminal.

**Publisher:** [tuanminhit](https://marketplace.visualstudio.com/publishers/tuanminhit) · **Extension ID:** `tuanminhit.glassit-mac` · **License:** [MIT](LICENSE)

![GlassIt Mac preview](https://raw.githubusercontent.com/ntm204/glassit-mac/main/assets/preview.png)

## Get started

1. Install GlassIt Mac from the Marketplace, or use **Extensions: Install from VSIX…** for a local package.
2. Click **Glass** in the status bar or run **GlassIt Mac: Open Controls**. Choose **Enable GlassIt Mac**.
3. Save your work, quit VS Code with `⌘Q`, and reopen it once.

## Controls

| Action | macOS shortcut |
|---|---|
| Make the window more transparent | `⌘ Option Z` |
| Make the window more opaque | `⌘ Option C` |
| Return to fully opaque | `⌘ Option X` |

You can also adjust transparency from the **Glass** menu. Changes apply immediately after setup. **Turn off GlassIt Mac** pauses the effect. Use **Turn back on** to resume at your saved level.

Opacity ranges from 80 to 255, where 255 is fully opaque. The starting value is 235 and each shortcut moves two points. Change `glassitMac.alpha` or `glassitMac.step` in VS Code Settings.

## Updates and recovery

- **Updating GlassIt Mac:** Use **Update** in the Extensions view and follow any **Restart Extensions** prompt. If the new release changes the runtime, GlassIt asks you to quit and reopen VS Code once.
- **Updating VS Code:** If the app update removes GlassIt's loader, choose **Repair GlassIt Mac**, then quit and reopen VS Code. Your saved opacity is kept.
- **Removing GlassIt Mac:** Turn it off, then choose **Remove GlassIt loader** to restore the verified original app file.

GlassIt uses Electron's native window opacity. Enabling it adds a small loader to the VS Code desktop app and requires write access to the installation. VS Code may show an integrity warning.

## Links

- [Marketplace](https://marketplace.visualstudio.com/items?itemName=tuanminhit.glassit-mac)
- [Source code](https://github.com/ntm204/glassit-mac)
- [Report an issue](https://github.com/ntm204/glassit-mac/issues)
- [Changelog](CHANGELOG.md)

The keyboard workflow was inspired by [GlassIt-VSC](https://github.com/hikarin522/GlassIt-VSC).
