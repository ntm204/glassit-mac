# Changelog

## 0.1.4 — 2026-11-30

- Rewrite Marketplace documentation with clear controls, platform differences, privacy, source links, and roadmap ideas.
- Apply one native opacity update per key press to avoid main-process frame-loop stalls on macOS.
- Reduce the default keyboard step to 2/255.


## 0.1.3 — 2026-11-29

- Use the public GitHub raw URL for the Marketplace preview image.


## 0.1.2 — 2026-11-29

- Watch runtime settings for immediate opacity updates instead of waiting for the one-second poll.
- Keep keyboard shortcuts and animate each opacity change smoothly over 150 ms.
- Add direct opacity entry and quick presets in the Command Palette.
- Add Marketplace preview screenshot.

## 0.1.1 — 2026-11-29

- Prepare the public preview under publisher `tuanminhit`, with extension ID `tuanminhit.glassit-mac`.
- Add the personal glitch-sphere logo, Marketplace metadata and packaged recovery script.
- Migrate the exact bootstrap left by the former `tuanminhit-local.glassit-mac` installation when Enable is run.
- Preserve other app modifications and refuse unknown patches.

## 0.1.0 — 2026-11-29

- Initial local macOS build: opacity shortcuts, fail-opaque heartbeat and checksum-verified restoration.
