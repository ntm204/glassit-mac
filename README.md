# GlassIt Mac

Real macOS glass for Visual Studio Code. Your desktop shows through, softly blurred, while text, icons and code stay fully opaque and sharp.

**Publisher:** [tuanminhit](https://marketplace.visualstudio.com/publishers/tuanminhit) · **Extension ID:** `tuanminhit.glassit-mac` · **License:** [MIT](LICENSE)

![GlassIt Mac preview](https://raw.githubusercontent.com/ntm204/glassit-mac/main/assets/preview.png)

## Requirements

- macOS. Tested on macOS 26 Tahoe on Apple silicon.
- Visual Studio Code 1.141 or later. Tested on 1.147.
- Write access to the VS Code app (the default for apps in `/Applications` on a personal Mac).

## Get started

1. Install GlassIt Mac from the Marketplace, or use **Extensions: Install from VSIX…** for a local package.
2. Click **Glass** in the status bar or run **GlassIt Mac: Open Controls**. Choose **Enable GlassIt Mac**.
3. Save your work, quit VS Code with `⌘Q`, and reopen it once.

## What turns to glass

| Part of VS Code | Look |
|---|---|
| Title bar, activity bar, status bar | The frame: almost clear glass |
| Side bars, chat, editor, panel, terminal | Work planes: sheets of glass with a fine light rim |
| Text boxes, dropdowns, buttons, the open tab | Frosted controls with a light glass edge |
| Command palette, menus, hovers, suggestions, dialogs, the Settings sheet | Thick frosted glass that hides what is behind |
| Sticky headers (Settings, file tree, editor, chat) | Thick glass, so scrolling text never shows through |
| Webviews (Markdown preview, extension pages, chat panels) | Clear, so the pane's glass shows through |
| Floating editor windows | The same glass as the main window |

Only backgrounds change. Text, icons, selections, diff and git colours keep your theme's exact colours. Glass stays on when VS Code is not the active app.

There is one style and nothing to tune; it was chosen by comparing captures over a real desktop. Use **Turn off GlassIt Mac** in the **Glass** menu to pause it and **Turn back on** to resume.

## Good to know

- **Glass blurs whatever is directly behind VS Code.** Over your wallpaper it takes the wallpaper's colours; over a dark window, such as a terminal or a video, it turns dark too. That is how macOS glass works everywhere.
- **Terminal.** While glass is on, GlassIt sets `terminal.integrated.gpuAcceleration` to `off`, so the terminal can be clear. It gives your previous value back when you turn glass off or uninstall, unless you changed it yourself in the meantime. Open a new terminal to see the change.
- **Other transparency extensions** (Vibrancy Continued, VS Glass, Glassy) change the same files. Remove them before enabling GlassIt Mac; GlassIt refuses to install over them.

## Updates, recovery and uninstall

- **Updating GlassIt Mac:** use **Update** in the Extensions view. If the release changes the part that runs inside VS Code, GlassIt asks you to quit and reopen VS Code once. Style changes apply without a restart.
- **Updating VS Code:** an app update replaces VS Code's files and removes GlassIt's loader. GlassIt never patches a new version silently; choose **Repair GlassIt Mac**, then quit and reopen VS Code.
- **Uninstalling:** VS Code runs GlassIt's clean-up when it removes the extension. It restores VS Code's files byte for byte and returns the terminal setting. You can also choose **Turn off GlassIt Mac**, then **Remove GlassIt loader**, at any time.
- **If VS Code will not start:** quit it and run `node scripts/restore.cjs` from the extension folder (`~/.vscode/extensions/tuanminhit.glassit-mac-*`). It finds every GlassIt install for your user and restores the original files.

## What GlassIt Mac changes on your Mac

GlassIt uses Electron's native macOS vibrancy and adds its styles to each VS Code window from VS Code's main process. It never edits VS Code's workbench files.

- **Enable** appends a small loader to `Visual Studio Code.app/Contents/Resources/app/out/main.js`, and a one-line hook where VS Code creates its windows in `out/mainImpl.js`, so windows open with macOS glass. VS Code does not verify these files, so no "[Unsupported]" warning appears.
- Before writing, GlassIt saves each original file with its checksum. Removing GlassIt restores those exact bytes. It refuses to change a file that differs from what it recorded.
- Changing files inside the app bundle breaks the app's code signature. VS Code keeps working, but `codesign --verify` reports the signature as invalid, macOS may show a warning, and Keychain may ask for your password again for items VS Code stores, such as account sign-ins.
- GlassIt sends nothing over the network and collects no data.

## Links

- [Marketplace](https://marketplace.visualstudio.com/items?itemName=tuanminhit.glassit-mac)
- [Source code](https://github.com/ntm204/glassit-mac)
- [Report an issue](https://github.com/ntm204/glassit-mac/issues)
- [Changelog](CHANGELOG.md)

GlassIt Mac began as a macOS take on [GlassIt-VSC](https://github.com/hikarin522/GlassIt-VSC). Ideas for creating windows with vibrancy, floating editor windows and webview glass were learned from [Vibrancy Continued](https://github.com/illixion/vscode-vibrancy-continued) and [VS Glass](https://github.com/MilosHampl/vs-glass); no code was copied.
