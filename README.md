# GlassIt Mac

Give Visual Studio Code the native macOS glass look. Panels turn translucent and let your desktop blur through, while text, icons and code stay fully opaque and sharp.

**Publisher:** [tuanminhit](https://marketplace.visualstudio.com/publishers/tuanminhit) · **Extension ID:** `tuanminhit.glassit-mac` · **License:** [MIT](LICENSE)

![GlassIt Mac preview](https://raw.githubusercontent.com/ntm204/glassit-mac/main/assets/preview.png)

## Get started

1. Install GlassIt Mac from the Marketplace, or use **Extensions: Install from VSIX…** for a local package.
2. Click **Glass** in the status bar or run **GlassIt Mac: Open Controls**. Choose **Enable GlassIt Mac**.
3. Save your work, quit VS Code with `⌘Q`, and reopen it once.

## What turns to glass

| Part of VS Code | Look |
|---|---|
| Title bar, activity bar, side bars, tabs, status bar | Glass with a thin tint of your theme colour |
| Editor and panel (terminal, problems, output) | Glass with a slightly stronger tint for long reading |
| Command palette, menus, hovers, suggestions, find, notifications | Frosted: they blur whatever is behind them inside the window |

While glass is on, the terminal draws without GPU acceleration (`terminal.integrated.gpuAcceleration` is set to `off`) so its background can be clear. GlassIt gives your previous value back when you turn glass off, unless you changed it yourself in the meantime.

Only backgrounds change. Text, icons, borders and selection colours keep the exact colours of your theme. The glass follows macOS Light and Dark appearance, and the tint follows your VS Code theme.

There is nothing to tune. Use **Turn off GlassIt Mac** in the **Glass** menu to pause the effect and **Turn back on** to resume it.

> Glass needs a light touch in themes that already use transparent colours. If a part looks too faint, tell us in an issue with the theme name.

## Updates and recovery

- **Updating GlassIt Mac:** Use **Update** in the Extensions view and follow any **Restart Extensions** prompt. If the new release changes the runtime, GlassIt asks you to quit and reopen VS Code once.
- **Updating VS Code:** If the app update removes GlassIt's loader, choose **Repair GlassIt Mac**, then quit and reopen VS Code.
- **Removing GlassIt Mac:** Turn it off, then choose **Remove GlassIt loader** to restore the verified original app file.

## What GlassIt Mac changes on your Mac

GlassIt uses Electron's native macOS vibrancy and adds its styles to each VS Code window. To reach the window, **Enable** appends a small loader to `Visual Studio Code.app/Contents/Resources/app/out/main.js`. This needs write access to the app.

- It also adds a one-line hook where VS Code creates its windows (`out/mainImpl.js`), so new windows open with macOS glass. VS Code does not verify this file, so no integrity warning appears for it.
- Before writing, GlassIt saves the original file and its checksum. **Remove GlassIt loader** restores those exact bytes in both files.
- Changing a file inside the app bundle breaks the app's code signature. VS Code keeps working, but macOS reports the signature as invalid (`codesign --verify` fails). macOS may show a warning, and Keychain may ask for your password again for items VS Code stores, such as account sign-ins.
- A VS Code update replaces the file and removes the loader. GlassIt does not patch the new version on its own; it asks you to **Repair**.
- If VS Code will not start, quit it and run `node scripts/restore.cjs "$HOME/Library/Application Support/Code/User/globalStorage/tuanminhit.glassit-mac"` from the extension folder.

## Links

- [Marketplace](https://marketplace.visualstudio.com/items?itemName=tuanminhit.glassit-mac)
- [Source code](https://github.com/ntm204/glassit-mac)
- [Report an issue](https://github.com/ntm204/glassit-mac/issues)
- [Changelog](CHANGELOG.md)

The keyboard workflow was inspired by [GlassIt-VSC](https://github.com/hikarin522/GlassIt-VSC).
