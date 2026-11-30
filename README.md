# Dark Mode for DSM

A dark theme for the **DSM desktop** (DSM 7.2 and later). Windows and text turn dark; pictures, icons and the wallpaper keep their own colors. Each person can turn it off for their own account in the **Dark Mode** app.

> **Preview.** This is an early version. It is tested on DSM 7.4 only. DSM has no official dark mode and no theming API, so this works by changing how the page is drawn, and a DSM update can break parts of it. If something looks wrong, turn it off in the Dark Mode app and open an issue.

## Install

Download the `.spk` from [Releases](https://github.com/mattcarvercom/dsm-dark-mode-spk/releases), then Package Center > Manual Install. Reload the DSM page afterward.

## How it works

- DSM starts a hidden app from this package whenever the desktop loads. It adds one style sheet to the page, and that is all it does.
- The style sheet inverts the page, then turns pictures, icons, the wallpaper and the bars DSM already draws dark back to their real colors. No program runs on the NAS.
- Windows that are pages of their own (for example, other packages with their own screens) are inside the inverted page, so they follow along. Their pictures are turned back by a second, smaller style sheet.
- The setting is stored per person in DSM's own user settings.

## Limits

- The **login page** is not changed: it loads before any package code runs.
- There is a short flash of the light desktop while DSM loads, before the style sheet is added.
- Anything DSM draws with its own colors that this does not know about can look odd. Reports are welcome.

## Uninstall

Uninstalling removes the style sheet and the app. Nothing is left on the NAS.

## Build

```sh
# the recipe in recipe/ is built with SynoCommunity's spksrc toolchain (see .github/workflows/build.yml)
```

## Test

```sh
node --test test/package.test.js
```

## License

MIT, see [LICENSE](LICENSE).
