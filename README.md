<p align="center"><img src="icon.svg" width="96" alt="Dark Filter icon"></p>

# Dark Filter

> **Install from the package source:** [mattcarvercom.github.io/packages](https://mattcarvercom.github.io/packages/) has the setup steps and every package, with update notices in Package Center.

A dark theme for the **DSM 7 desktop**. Windows and text turn dark; pictures, icons, the wallpaper, the launcher and the taskbar keep their own colors. Each person turns it on or off for their own account in the **Dark Filter** app, and can add their own rules for the odd page that does not look right.

> **Preview.** Tested on DSM 7.4 only. DSM has no official dark mode and no theming API, so this works by changing how the page is drawn, and a DSM update can break parts of it. If something looks wrong, turn it off in the Dark Filter app and [open an issue](https://github.com/mattcarvercom/dark-filter-spk/issues).

- **Per account.** Everyone who signs in to DSM can switch it for themselves. Nothing is changed for other users.
- **Off, On or Follow browser.** One three-way control in the Dark Filter app, applied at once: no reload, and your open windows stay where they are. *On* is the default; *Follow browser* goes dark or light with your browser's or system's own dark setting.
- **Your own rules** (all per account, applied with the Apply button):
  - **Keep original colors**: CSS selectors whose elements keep their normal light colors.
  - **Make dark**: CSS selectors that get the theme even where it is normally left alone, such as another package's own page in a window.
  - **Custom CSS**: free CSS added after the theme.
- **Checked as you type.** A selector the browser cannot parse, unbalanced braces, `@import` or HTML are errors and Apply stays disabled; a property the browser does not know is only a warning. `/* comments */` are allowed.
- **Nothing runs on the NAS and nothing leaves it.** The package is a style sheet and a small script served from DSM itself. No service, no network requests, no telemetry, no fonts or icons from a CDN.
- **One file for every CPU**, DSM 7.2 and later.

## Not the same as Dark Mode for DSM

SynoCommunity also has a pull request for [Dark Mode for DSM](https://github.com/SoulInfernoDE/synology-dsm-dark-mode) (PR #7655, a separate project). That one builds a full theme on the NAS from the stylesheets DSM loads, and also covers the login page and themes charts through their own color options. This package takes the opposite approach, on purpose:

- **Nothing runs on the NAS.** No service, no generator, no web endpoint of its own, no network requests: a style sheet and a small script served from DSM itself. Less to audit, less to break.
- **Nothing to rebuild.** The filter applies to whatever DSM draws, so a new DSM page or package window is dark without anything being regenerated.
- **Your own rules**, per account: keep original colors, make dark, custom CSS.
- **Limits that come with it:** no login page, charts are inverted with everything else, and a short flash of the light desktop while DSM loads. If you want the most complete theme, that package is the better fit. Use one or the other: both change how the same pages are drawn.

## Install

### From Package Center (recommended)

Add the package source once and DSM offers new versions as updates:

1. In DSM open **Package Center > Settings > Package Sources** and choose **Add**.
2. Name it anything and enter `https://mattcarvercom.github.io/packages/index.json`. It must be the `index.json` address.
3. In the same Settings window, **Trust level** must allow publishers other than Synology.
4. Open **Community**, find **Dark Filter** and choose **Install**. DSM warns that the package is not from Synology; that is expected for every package that is not.

The source also carries the other DSM packages from this account. How it works: [mattcarvercom/packages](https://github.com/mattcarvercom/packages).

### Manual install

1. Download the `.spk` from [Releases](https://github.com/mattcarvercom/dark-filter-spk/releases) (the `SHA256SUMS` file is next to it).
2. Package Center > **Manual Install**, choose the file, and leave **Run after installation** ticked. The package must be running: a stopped package does not apply the theme.
3. Reload the DSM page. The theme is on by default; open **Dark Filter** from the main menu to change it.

## Use

Open **Dark Filter** from the DSM main menu.

| Setting | What it does |
| --- | --- |
| **Dark filter** (Off / On / Follow browser) | Off: always light. On (default): always dark. Follow browser: dark when the browser's dark setting (`prefers-color-scheme`) is on, light otherwise, changing at once. Applied at once, for your account. |
| **Keep original colors** | One CSS selector per line (commas also work). What they match keeps its normal, light colors. A pasted `.a > .b { }` is fine; declarations belong in Custom CSS. |
| **Make dark** | One CSS selector per line. What they match gets the theme even where it is normally skipped. Example: `iframe[src^="/my-app/"]`. |
| **Custom CSS** | Added after the theme, on the desktop itself. It does not reach inside windows that are pages of their own. |

**Apply** is enabled only when a box differs from what is saved and nothing in it is an error. Rules are stored in your own DSM user settings.

## How it works

- DSM starts a hidden app from this package whenever the desktop loads (`autoLaunch`). It adds one style sheet (`dark.css`) to the page and then does nothing else.
- The style sheet inverts the page (`filter: invert(1) hue-rotate(180deg)` on `body`), then turns pictures, the wallpaper, the launcher, the taskbar, the tray and the widget panel back, because DSM already draws those dark or they hold real colors. Chart canvases are inverted with everything else, inside the widget cards too (Resource Monitor's network graph), so graphs get dark backgrounds. DSM's drop shadows are black, so they are replaced with a light shadow that inverts to a dark one.
- Pages that are DSM's own (served from `/webman/`, plus Synology's help site) are themed, and a second small style sheet puts their pictures back. Other pages in a window, such as another package's own page, are left alone, because they were made with their own colors. **Make dark** switches that off for the ones you pick.
- Your rules are written into one extra `<style>` element in the page. They are applied only to your own desktop, are limited in size, and cannot load anything: `@import` and HTML are refused, and "Keep" and "Make dark" accept selectors only.
- Settings are kept in DSM's per-user settings (`SYNO.SDS.UserSettings`). Everything fails quietly if a DSM internal it relies on changes, leaving the light desktop.

## Limits

- The **login page** is not changed: it loads before any package code runs.
- There is a short flash of the light desktop while DSM loads, before the style sheet is added.
- DSM updates can change how things are drawn. Anything this does not know about can look odd; reports are welcome.
- Tested on DSM 7.4 only, in Chrome, with an administrator account. DSM 7.2 and 7.3, other browsers and non-administrator accounts should work but are untested.

## Uninstall

Package Center > Dark Filter > Uninstall. The style sheet and the app are removed, and nothing is left on the NAS. Your saved rules stay in your DSM user settings and do nothing without the package.

## Keeping the list of dark surfaces up to date

The page is inverted, so anything DSM draws dark on purpose (tooltips, toasts, a terminal) would come out light unless it is put back (the second block in `dark.css`). To find candidates, run the audit on the NAS; it only reads files:

```sh
ssh your-nas 'sudo python3 -' < tools/audit-dark-surfaces.py
```

It lists the dark backgrounds in DSM's own style sheets and in the apps' style sheets and scripts. Each hit needs a look at the live window before it is added, and only the outermost dark element of a part belongs in `dark.css`. Styles an app builds at run time (the Container Manager terminal does this) are invisible to a style sheet scan and are found by looking.

## Build

The package is a [SynoCommunity spksrc](https://github.com/SynoCommunity/spksrc) recipe (`recipe/spk/dark-filter`), so these SPKs are the ones SynoCommunity builds. CI does exactly this; by hand you need Docker:

```sh
git clone https://github.com/SynoCommunity/spksrc && cd spksrc
git checkout <SPKSRC_REF from .github/workflows/build.yml>
cp -r ../dark-filter-spk/recipe/spk/dark-filter spk/
docker run --rm -v "$PWD:/spksrc" -w /spksrc/spk/dark-filter ghcr.io/synocommunity/spksrc:latest make arch-noarch-7.2
# -> packages/dark-filter_noarch-dsm72_<version>.spk
```

## Test

```sh
node --test test/package.test.js
```

The tests check the style sheets, the app config, and the script's behavior against a small fake of the DSM page (default on, switch, rules, validation). They do not need DSM.

## License

MIT, see [LICENSE](LICENSE).
