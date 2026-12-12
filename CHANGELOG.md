# Changelog

## 0.9.0

- Liquid Glass layout: the frame (title bar, activity bar, status bar) is almost clear, and the work planes (side bars, chat, editor, panel) are sheets of glass with a fine light rim instead of dark borders.
- Webviews are glass too: Markdown preview, extension pages and chat panels drop their solid page colour, through a stylesheet adopted into each webview (no workbench files edited).
- Floating editor windows get the same glass: the window hook now also covers the windows VS Code opens for them.
- Upgrading from 0.8 restores the earlier hook byte for byte before adding the new one.

## 0.8.3

- One even tint across the whole window, so the editor, tabs, side bars and chat no longer show darker seams.
- Sticky headers (Settings, trees, editor, chat) are thick neutral glass that fully hides content scrolling under them, never a dark band.
- Inline code in descriptions is light glass.
- When styles change, every earlier style sheet is removed, so old looks can no longer linger.

## 0.8.2

- No more dark blocks: sticky headers, the Settings header, modal sheets, menus and hovers are frosted with strong blur and a light tint instead of a dark theme colour.
- Text boxes and dropdowns are clear frosted glass, lit by the theme's text colour, with a fine light edge.

## 0.8.1

- Three clear layers of glass: surfaces, controls and floating layers.
- Inputs, dropdowns, the chat box and buttons are frosted glass with a fine light edge, like Liquid Glass.
- Tabs: the tab strip is glass; the open tab lifts with a soft light and a glass edge. The active activity bar item matches.
- Sticky headers (Settings, trees, editor, chat) use thick frosted glass so content scrolling under them stays apart.
- Settings and other modal sheets, and dialogs, are thick frosted glass; the window behind is softly blurred.
- The current line, badges and the line highlight keep their meaning at reduced strength.

## 0.8.0

- Real glass: windows are now created with macOS vibrancy, so your desktop and other windows show through. Before, a window only gained vibrancy after it opened, and macOS kept it opaque.
- Glass stays on when VS Code is not the active app.
- One tuned style: `under-window` glass with a 40% theme tint on window chrome and 50% on the editor and panel, chosen by comparing captures over a real desktop. Text stays crisp.
- GlassIt adds a one-line hook where VS Code creates its windows (`out/mainImpl.js`), backed up and restored exactly like the loader.

## 0.7.7

- How GlassIt answers VS Code repainting the window can be switched live, for troubleshooting.

## 0.7.6

- Glass covers the whole window, from a scan of every VS Code stylesheet: Settings, Keyboard Shortcuts, Chat, Peek, notebooks, output and terminal included.
- Each area gets one even tint; nested layers no longer stack into darker patches.
- Input boxes (search, chat, dropdowns) and floating layers (menus, hovers, suggestions) are frosted with a stronger tint.
- Selections, hovers, buttons, badges, diff and git colours are left unchanged.

## 0.7.5

- Diagnostics scan the whole window and list every part that still paints a solid background.

## 0.7.4

- The editor is glass too: Monaco's own background layers are now cleared.
- Use the clearer `hud` glass material so your desktop shows through in dark mode.
- Glass material and styles update live, without restarting VS Code.

## 0.7.3

- Fix glass disappearing in 0.7.2: a background check misread the clear colour and rebuilt the glass every second.
- Add a read-only diagnostic snapshot for troubleshooting.

## 0.7.2

- Glass no longer disappears when you open or close the terminal or a panel. VS Code repaints the window background on layout changes; GlassIt now keeps it clear and restores VS Code's colour when you turn glass off.
- Glass reaches every part that uses the theme's background colours, including the Chat view and nested lists.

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
