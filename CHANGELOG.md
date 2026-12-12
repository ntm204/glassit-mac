# Changelog

## 0.7.1

- Full glass: the whole window is one sheet of glass with a thin tint of your theme. Text stays fully opaque.
- The terminal is now glass too. While glass is on, GlassIt sets `terminal.integrated.gpuAcceleration` to `off` and gives your previous value back when you turn glass off.
- Style updates apply without restarting VS Code.

## 0.7.0

- New look: native macOS glass (vibrancy) behind VS Code. Panels are translucent; text, icons and code stay fully opaque.
- Menus, the command palette, hovers, suggestions and notifications are frosted.
- Removed the window opacity controls, their shortcuts and the `glassitMac.alpha` and `glassitMac.step` settings. Windows faded by earlier versions return to full opacity.

## 0.6.4

- Remove files left by the wallpaper and surface styles of earlier versions.
- README: explain what GlassIt changes in the VS Code app, including the code signature and Keychain prompts.

## 0.6.3

- Simplified GlassIt Mac to focus on whole-window transparency. Removed wallpaper and glass styles.
- Use `⌘⌥Z` and `⌘⌥C` to adjust transparency, and `⌘⌥X` to restore full opacity.
- Pause and resume transparency from the Glass menu. Your chosen opacity is retained.
- If a VS Code update removes the loader, choose **Repair GlassIt Mac**, then quit and reopen VS Code once.
