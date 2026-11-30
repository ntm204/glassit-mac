# Changelog

## 0.2.1

- Apply opacity shortcuts through macOS file notifications and keep the last value locally.
- Save wallpaper selections without requiring writes to VS Code User Settings.
- Refresh the installed runtime when upgrading an already enabled extension.
- Add Clear, Frosted, and Soft wallpaper styles with tints that follow the editor theme.
- Restore Wallpaper Glass after a workbench reload and remove it when disabled.

## 0.2.0 — 2026-11-30

- Add local wallpaper selection and a toggleable translucent workbench glass effect.
- Add a command and setting for wallpaper glass surface opacity.
- Keep native whole-window transparency controls, with responsive fine-step shortcuts.
- Rewrite Marketplace information to describe the current feature set and setup clearly.

## 0.1.4 — 2026-11-30

- Apply one native opacity update per key press to avoid main-process frame-loop stalls on macOS.
- Reduce the default keyboard step to 2/255.

## 0.1.3 — 2026-11-29

- Use the public GitHub raw URL for the Marketplace preview image.

## 0.1.2 — 2026-11-29

- Watch runtime settings for immediate opacity updates instead of waiting for the one-second poll.
- Add direct opacity entry, quick presets, and a Marketplace preview screenshot.

## 0.1.1 — 2026-11-29

- Prepare the public preview under publisher `tuanminhit`, with extension ID `tuanminhit.glassit-mac`.
- Add the personal glitch-sphere logo, Marketplace metadata and packaged recovery script.
- Migrate the exact bootstrap left by the former `tuanminhit-local.glassit-mac` installation when Enable is run.
- Preserve other app modifications and refuse unknown patches.

## 0.1.0 — 2026-11-29

- Initial local macOS build: opacity shortcuts, fail-opaque heartbeat and checksum-verified restoration.
