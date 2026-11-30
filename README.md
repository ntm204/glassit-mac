# GlassIt Mac

GlassIt Mac adds fine-step window transparency and a local wallpaper glass effect to Visual Studio Code on macOS.

**Publisher:** [tuanminhit](https://marketplace.visualstudio.com/publishers/tuanminhit) · **Extension ID:** `tuanminhit.glassit-mac` · **Source:** [GitHub](https://github.com/ntm204/glassit-mac) · **License:** [MIT](LICENSE) · **Preview release**

![GlassIt Mac preview](https://raw.githubusercontent.com/ntm204/glassit-mac/main/assets/preview.png)

## Features

- Adjust native VS Code window opacity with fine keyboard steps, presets, or an exact value.
- Choose a local PNG, JPG, JPEG, or WebP image up to 12 MB as an in-app wallpaper.
- Set the opacity of translucent workbench surfaces and choose a clear, frosted, or soft wallpaper finish.
- Enable or disable Wallpaper Glass independently of whole-window transparency.

## Use

Run **GlassIt Mac: Enable**, save your work, then quit VS Code with `⌘Q` and reopen it. A full restart is required to load the native runtime.
If GlassIt Mac was already enabled before updating, quit and reopen when prompted to load the updated runtime.

| Action | macOS shortcut | Command Palette |
|---|---|---|
| Increase transparency | `⌘ Option Z` | GlassIt Mac: Increase Transparency |
| Decrease transparency | `⌘ Option C` | GlassIt Mac: Decrease Transparency |
| Reset window opacity | `⌘ Option X` | GlassIt Mac: Reset to Opaque |
| Set exact window opacity | — | GlassIt Mac: Set Opacity… |
| Choose an opacity preset | — | GlassIt Mac: Choose Opacity Preset |
| Select a local wallpaper | — | GlassIt Mac: Choose Wallpaper |
| Toggle wallpaper glass | — | GlassIt Mac: Toggle Wallpaper Glass |
| Set glass surface opacity | — | GlassIt Mac: Set Glass Surface Opacity… |
| Choose a wallpaper finish | — | GlassIt Mac: Choose Glass Style |

Window opacity ranges from 80 to 255. Lower values reveal the desktop and make text translucent. The starting value is 235, with a 2-point shortcut step. Set window opacity to 255 to keep text fully opaque while using Wallpaper Glass. Surface opacity ranges from 10% to 95% (default 72%). The **Clear**, **Frosted**, and **Soft** finishes apply 0, 12, and 24 pixels of blur to the wallpaper.

Commands save their values locally. Editing the corresponding VS Code setting takes precedence for that value. Use `glassitMac.step` to change the shortcut step.

## macOS notes

This package targets macOS. It uses Electron's `BrowserWindow.setOpacity()` for whole-window transparency. Wallpaper Glass uses CSS to blur the image and tint surfaces using the active editor theme. The wallpaper and settings stay on your Mac. The extension makes no network requests and collects no telemetry.

Enabling adds a small loader to VS Code's Electron main process and requires write access to the VS Code application. No elevated privileges or Accessibility permissions are requested. VS Code may show an integrity warning. Updates can remove the loader; run Enable again after updating. **GlassIt Mac: Disable and Restore App** removes the patch and restores the checksum-verified original file. Remove other VS Code transparency patches before enabling this extension.

## Links

- [Marketplace listing](https://marketplace.visualstudio.com/items?itemName=tuanminhit.glassit-mac)
- [Source repository](https://github.com/ntm204/glassit-mac)
- [Report an issue](https://github.com/ntm204/glassit-mac/issues)
- [Changelog](CHANGELOG.md)

The keyboard workflow was inspired by [GlassIt-VSC](https://github.com/hikarin522/GlassIt-VSC). GlassIt Mac is an independent macOS implementation and is not affiliated with that project.
