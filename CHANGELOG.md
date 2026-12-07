# Changelog

## 0.1.4-1

- Tooltips, toasts, the dim layers behind dialogs and the About window keep the dark look DSM draws for them. They were inverted with the page and came out light. Tooltips were checked on a live desktop; the others are taken from DSM's own style sheets.
- `tools/audit-dark-surfaces.py` lists every dark background in DSM's style sheets, to find more of these after a DSM update.

## 0.1.3-1

- The Container Manager Terminal keeps its own dark colors, frame included. 0.1.2 restored only the inner terminal, so the wrapper around it was still inverted (light).

## 0.1.2-1

- Container Manager's Terminal keeps its own black background. It was inverted with the rest of the page and came out white.

## 0.1.1-1

- Fixed a missing apostrophe in the French description.

## 0.1.0 (preview)

First release. Tested on DSM 7.4 only.

- Dark theme for the DSM desktop. The page is inverted, then pictures, icons, the wallpaper, the launcher, the taskbar and the widget panel are turned back so they keep their real colors. Chart backgrounds are dark, in the widget panel too (Resource Monitor's network graph included); window shadows are uniform.
- A **Dark Filter** app (in the main menu, for every user) with one three-way control, **Off / On / Follow browser**, that applies at once, for your own account only. On is the default; Follow browser goes dark or light with the browser's or system's own dark setting.
- **Keep original colors**, **Make dark** and **Custom CSS** boxes, per account, applied with the Apply button. Input is checked as you type: errors stop Apply, warnings only inform. `/* comments */` are allowed; `@import` and HTML are not.
- Pages that are not DSM's own (another package's page in a window) keep their own colors by default; **Make dark** darkens them.
- Quiet by design: nothing runs on the NAS, nothing is fetched from anywhere, and there is no telemetry.
