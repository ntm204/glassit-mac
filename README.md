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

## What GlassIt Mac changes on your Mac

GlassIt uses Electron's native window opacity. To reach it, **Enable** appends a small loader to `Visual Studio Code.app/Contents/Resources/app/out/main.js`. This needs write access to the app.

- Before writing, GlassIt saves the original file and its checksum. **Remove GlassIt loader** restores those exact bytes.
- Changing a file inside the app bundle breaks the app's code signature. VS Code keeps working, but macOS reports the signature as invalid (`codesign --verify` fails). macOS may show a warning, and Keychain may ask for your password again for items VS Code stores, such as account sign-ins.
- A VS Code update replaces the file and removes the loader. GlassIt does not patch the new version on its own; it asks you to **Repair**.
- If VS Code will not start, quit it and run `node scripts/restore.cjs "$HOME/Library/Application Support/Code/User/globalStorage/tuanminhit.glassit-mac"` from the extension folder.

## Links

- [Marketplace](https://marketplace.visualstudio.com/items?itemName=tuanminhit.glassit-mac)
- [Source code](https://github.com/ntm204/glassit-mac)
- [Report an issue](https://github.com/ntm204/glassit-mac/issues)
- [Changelog](CHANGELOG.md)

The keyboard workflow was inspired by [GlassIt-VSC](https://github.com/hikarin522/GlassIt-VSC).
