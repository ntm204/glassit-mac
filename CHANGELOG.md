# Changelog

## 1.0.1

- Fixed a dark band above the chat input: the hidden chat progress header is no longer painted.
- The chat tip's previous/next bar is now floating frosted glass with a light edge instead of a dark patch.
- Fixed an old style sheet that could stay behind after a window load event, keeping a previous look until VS Code restarted.

## 1.0.0

GlassIt Mac is now real macOS glass: your desktop shows through VS Code, blurred, while text, icons and code stay fully opaque.

- **Real glass.** VS Code windows are created with macOS vibrancy, so the desktop and other windows show through. Glass stays on when VS Code is not the active app.
- **One tuned style, three layers.** The frame (title bar, activity bar, status bar) is almost clear. Side bars, chat, editor, panel and terminal are sheets of glass with a fine light rim. Menus, hovers, the command palette, dialogs and the Settings sheet are thick frosted glass. Inputs, buttons and the open tab are frosted controls with a light edge.
- **Everything is covered.** Built from a scan of every VS Code stylesheet: Settings, keyboard shortcuts, chat, Peek, notebooks, output, terminal, sticky headers, webviews (Markdown preview, extension pages, chat panels) and floating editor windows.
- **Your theme stays yours.** Only backgrounds change. Selections, diff and git colours, badges and the current line keep their meaning.
- **Terminal glass.** While glass is on, `terminal.integrated.gpuAcceleration` is set to `off` so the terminal can be clear. Your previous value comes back when you turn glass off or uninstall, unless you changed it yourself.
- **Live.** Styles update without restarting VS Code. Opening the terminal or toggling panels no longer drops the glass.
- **Clean uninstall.** Uninstalling restores VS Code's files byte for byte and returns the terminal setting.
- **Removed:** the opacity shortcuts (`⌘⌥Z`, `⌘⌥C`, `⌘⌥X`) and the `glassitMac.alpha` and `glassitMac.step` settings. Windows faded by 0.6 return to full opacity.
- Requires VS Code 1.141 or later.

## 0.6.3

- Simplified GlassIt Mac to focus on whole-window transparency. Removed wallpaper and glass styles.
- Use `⌘⌥Z` and `⌘⌥C` to adjust transparency, and `⌘⌥X` to restore full opacity.
- Pause and resume transparency from the Glass menu. Your chosen opacity is retained.
- If a VS Code update removes the loader, choose **Repair GlassIt Mac**, then quit and reopen VS Code once.
