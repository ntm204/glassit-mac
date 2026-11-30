# GlassIt Mac

GlassIt Mac adds fine-step window transparency and a local wallpaper glass effect to Visual Studio Code on macOS.

**Publisher:** [tuanminhit](https://marketplace.visualstudio.com/publishers/tuanminhit) · **Extension ID:** `tuanminhit.glassit-mac` · **Source:** [GitHub](https://github.com/ntm204/glassit-mac) · **License:** [MIT](LICENSE) · **Preview release**

![GlassIt Mac preview](https://raw.githubusercontent.com/ntm204/glassit-mac/main/assets/preview.png)

## Features

- Adjust native VS Code window opacity with fine keyboard steps, presets, or an exact value.
- Choose a local PNG, JPG, JPEG, or WebP image as an in-app wallpaper.
- Set the opacity of translucent workbench surfaces over the wallpaper.
- Enable or disable Wallpaper Glass independently of whole-window transparency.

## Use

Run **GlassIt Mac: Enable**, save your work, then quit VS Code with `⌘Q` and reopen it. A full restart is required to load the native runtime.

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

Window opacity ranges from 80 to 255; lower values reveal the desktop and also make text translucent. The default is 235, with a 2-point shortcut step. Wallpaper Glass is separate: it keeps the window opaque while showing your selected image behind translucent VS Code workbench surfaces. Its surface opacity ranges from 10% to 95% (default 72%). You can also change `glassitMac.alpha`, `glassitMac.step`, and `glassitMac.glassOpacity` in Settings.

## macOS notes

This package targets macOS. It uses Electron's native `BrowserWindow.setOpacity()` for whole-window transparency and local CSS injection for Wallpaper Glass. The wallpaper stays on your Mac; the extension makes no network requests and collects no telemetry. Windows uses a different native transparency path in the original GlassIt-VSC project and is not supported by this package.

Enabling adds a small loader to VS Code's Electron main process and requires write access to the VS Code application. No elevated privileges or Accessibility permissions are requested. VS Code may show an integrity warning. Updates can remove the loader; run Enable again after updating. **GlassIt Mac: Disable and Restore App** removes the patch and restores the checksum-verified original file. Remove other VS Code transparency patches before enabling this extension.

## Links

- [Marketplace listing](https://marketplace.visualstudio.com/items?itemName=tuanminhit.glassit-mac)
- [Source repository](https://github.com/ntm204/glassit-mac)
- [Report an issue](https://github.com/ntm204/glassit-mac/issues)
- [Changelog](CHANGELOG.md)

The keyboard workflow was inspired by [GlassIt-VSC](https://github.com/hikarin522/GlassIt-VSC). GlassIt Mac is an independent macOS implementation and is not affiliated with that project.
