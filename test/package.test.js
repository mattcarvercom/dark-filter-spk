'use strict';
// Checks that need no DSM: the files are well formed, the config names what the script defines, and the scripts behave
// against a small fake of the page.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const APP = path.join(__dirname, '..', 'recipe', 'spk', 'dark-filter', 'src', 'app');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');

test('style sheets have balanced braces', () => {
  for (const f of ['dark.css', 'dark-frame.css']) { const c = read(f); assert.equal(c.split('{').length, c.split('}').length, f); }
});

test('Container Manager Terminal (term.js) keeps its own dark background', () => {
  assert.match(read('dark.css'), /\.syno-sds-docker-term-outline\s*\{\s*filter:\s*invert\(1\) hue-rotate\(180deg\);?\s*\}/);
});

test('dark-by-design overlays are put back, with their pictures left alone', () => {
  const css = read('dark.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const sel of ['.x-tip', '.v-toast', '.v-window.v-about-window.dark-theme', '.sds-expose-mask', '.v-window-container-mask']) {
    const rules = css.split('}').filter((r) => r.includes('filter: invert(1) hue-rotate(180deg)') && r.split('{')[0].split(',').some((x) => x.trim() === sel));
    assert.ok(rules.length, sel + ' is restored');
  }
  assert.match(css, /\.x-tip img[^{]*\{\s*filter:\s*none/);
});

test('the app config names classes that the script defines, and the agent starts by itself', () => {
  const cfg = JSON.parse(read('config'))['dark-filter.js'], js = read('dark-filter.js');
  for (const id of Object.keys(cfg)) assert.ok(js.includes(`"${id}"`), id + ' is defined');
  assert.equal(cfg['SYNO.SDS.DarkFilter.Agent'].autoLaunch, true); assert.equal(cfg['SYNO.SDS.DarkFilter.Agent'].hidden, true);
});

function fakeDesktop(settings, browser) {
  const mk = () => { const nodes = new Map(); return { getElementById: (id) => nodes.get(id) || null, createElement: () => ({ parentNode: null }), head: { appendChild(n) { n.parentNode = this; nodes.set(n.id, n); }, removeChild(n) { nodes.delete(n.id); } }, body: {}, getElementsByTagName: () => [] }; };
  const doc = mk(), defs = {};
  const ctx = { document: doc, location: { origin: 'https://nas' }, window: null, Ext: { define: (n, c) => { defs[n] = c; }, Component: function () {} }, SYNO: { SDS: { UserSettings: { getProperty: (a, k) => settings[k], setProperty: (a, k, v) => { settings[k] = v; } } } } };
  if (browser) {   // a browser whose dark setting can be flipped: browser.dark = true/false, then browser.flip()
    const handlers = [], m = { get matches() { return browser.dark; }, addEventListener: (t, fn) => { if (t === 'change') handlers.push(fn); } };
    ctx.matchMedia = (q) => { assert.equal(q, '(prefers-color-scheme: dark)'); return m; }; browser.flip = () => handlers.forEach((fn) => fn({ matches: browser.dark }));
  }
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('dark-filter.js'), ctx);
  return { ctx, doc, defs };
}

test('dark by default, off when the person turned it off, and the switch adds and removes the style sheet', () => {
  let { ctx, doc } = fakeDesktop({}); ctx.DsmDarkFilter.start();
  assert.ok(doc.getElementById('dark-filter'), 'on by default'); assert.match(doc.getElementById('dark-filter').href, /dark\.css$/);
  ctx.DsmDarkFilter.apply(false); assert.equal(doc.getElementById('dark-filter'), null);
  ctx.DsmDarkFilter.saveMode('off'); assert.equal(ctx.DsmDarkFilter.settings().mode, 'off');
  ({ ctx, doc } = fakeDesktop({ mode: 'off' })); ctx.DsmDarkFilter.start(); assert.equal(doc.getElementById('dark-filter'), null, 'stays light when switched off');
  ({ ctx, doc } = fakeDesktop({ enabled: false })); assert.equal(ctx.DsmDarkFilter.settings().mode, 'off', '0.1.0 saved only an on/off switch: kept as Off');
  ({ ctx, doc } = fakeDesktop({ enabled: true })); assert.equal(ctx.DsmDarkFilter.settings().mode, 'on'); assert.equal(fakeDesktop({ mode: 'bogus' }).ctx.DsmDarkFilter.settings().mode, 'on', 'an unknown value is the default');
});

test('a missing DSM piece never throws', () => {
  const { ctx } = fakeDesktop({}); ctx.SYNO = {}; assert.doesNotThrow(() => ctx.DsmDarkFilter.settings()); assert.doesNotThrow(() => ctx.DsmDarkFilter.saveMode('on'));
});

test('keep-original-color rules: plain selectors become rules, anything that could break out is refused', () => {
  const { ctx } = fakeDesktop({}), dm = ctx.DsmDarkFilter;
  const ok = dm.parseKeep('.my-panel\n#some-id > .child\n\n a, b ');
  assert.equal(JSON.stringify(ok.selectors), JSON.stringify(['.my-panel', '#some-id > .child', 'a', 'b'])); assert.equal(ok.errors.length, 0);
  for (const bad of ['a{color:red}', 'a;b', '</style><script>', '@import "x"', 'x'.repeat(201)]) assert.equal(dm.parseKeep(bad).selectors.length, 0, bad), assert.ok(dm.parseKeep(bad).errors.length, bad);
  assert.equal(dm.parseKeep(Array.from({ length: 60 }, (_, i) => '.s' + i).join('\n')).selectors.length, 50, 'at most 50');
  const css = dm.rulesCss('.my-panel', 'body { outline: 0 }');
  assert.match(css, /\.my-panel \{filter: invert\(1\) hue-rotate\(180deg\)\}/); assert.match(css, /\.my-panel img, \.my-panel video, \.my-panel canvas \{filter: none\}/); assert.match(css, /body \{ outline: 0 \}$/);
});

test('custom rules are applied with the theme, saved per person, and removed when it is turned off', () => {
  const { ctx, doc } = fakeDesktop({ keep: '.x', css: 'a{b:c}' }); ctx.DsmDarkFilter.start();
  assert.match(doc.getElementById('dark-filter-custom').textContent, /\.x \{filter/); assert.match(doc.getElementById('dark-filter-custom').textContent, /a\{b:c\}/);
  ctx.DsmDarkFilter.saveRules('.y', ''); assert.match(doc.getElementById('dark-filter-custom').textContent, /\.y \{filter/); assert.doesNotMatch(doc.getElementById('dark-filter-custom').textContent, /a\{b:c\}/);
  ctx.DsmDarkFilter.apply(false); assert.equal(doc.getElementById('dark-filter-custom'), null);
});

test('the theme restores what DSM draws dark, and does not flip nested restores back', () => {
  const css = read('dark.css');
  for (const sel of ['#sds-wallpaper', '.syno-sds-appview', '.taskbar-left-wrapper', '.v-widget-window']) assert.ok(css.includes(sel), sel + ' is restored');
  assert.match(css, /\.syno-sds-appview \.sds-desktop-layout \{ filter: none; \}/);
  assert.match(css, /^body \{ filter: invert/m, 'on body, so the page background DSM paints on html stays as it is');
  assert.match(css, /box-shadow: 0 4px 16px 0 rgba\(255, 255, 255, \.6\) !important/, 'light shadows, dark after the inversion (no glow), winning over windows own shadows');
  assert.doesNotMatch(css, /^\.x-window, \.v-layout,/m, 'only real windows get a shadow, not inner layouts');
});

test('checks: errors for what cannot work or is unsafe, nothing for good input, and nothing is saved while there are errors', () => {
  const { ctx } = fakeDesktop({}), dm = ctx.DsmDarkFilter;
  assert.equal(dm.check('.a\n#b', 'x { color: red }').errors.length, 0);
  assert.ok(dm.check('', 'x { color: red').errors.length, 'unbalanced braces');
  assert.ok(dm.check('', '@import url(//evil/x.css);').errors.length, '@import would fetch from elsewhere');
  assert.ok(dm.check('', '</style><script>').errors.length, 'no HTML');
  assert.ok(dm.check('a{b}', '').errors.length, 'braces in a selector line');
  assert.equal(dm.saveRules('', 'x {'), false); assert.equal(dm.saveRules('.a', 'x { color: red }'), true);
});

test('the settings window uses no outside resources and Apply starts disabled', () => {
  const js = read('dark-filter.js');
  assert.doesNotMatch(js, /https?:\/\/|fonts\.googleapis|cdn\./i, 'nothing fetched from a CDN');
  assert.match(js, /id="dm-apply" disabled/);
});

test('only DSM\'s own pages are themed; a package page in a window keeps its own colors', () => {
  const { ctx } = fakeDesktop({}), f = (src) => ({ getAttribute: () => src });
  assert.equal(ctx.DsmDarkFilter.isDsmFrame(f('/webman/3rdparty/x/a.html')), true);
  assert.equal(ctx.DsmDarkFilter.isDsmFrame(f('https://help.synology.com/cgi/kb/?a=1')), true);
  assert.equal(ctx.DsmDarkFilter.isDsmFrame(f('/custom-shortcuts/#t=1')), false);
  assert.equal(ctx.DsmDarkFilter.isDsmFrame(f('about:blank')), false);
  assert.match(read('dark.css'), /iframe:not\(\[src\^="\/webman\/"\]\)/);
});

test('Ext interface images (class x-..., spacer gifs) are not treated as pictures to put back', () => {
  for (const f of ['dark.css', 'dark-frame.css']) assert.match(read(f), /img:not\(\[class\*="x-"\]\):not\(\[src\$="s\.gif"\]\)/, f);
});

test('the top-bar overlay shown with a maximized window is given the opposite color so it stays dark', () => {
  assert.match(read('dark.css'), /\.taskbar-wrapper\.gray-overlay \{ background-color: rgba\(255, 255, 255, \.7\); \}/);
});

test('comments are allowed in both boxes; an unclosed one is an error', () => {
  const { ctx } = fakeDesktop({}), dm = ctx.DsmDarkFilter;
  const k = dm.parseKeep('/* the panels */\n.a /* inline */\n/* two\nlines */\n.b');
  assert.equal(JSON.stringify(k.selectors), JSON.stringify(['.a', '.b'])); assert.equal(k.errors.length, 0);
  assert.equal(dm.check('/* only a comment */', '/* note */').errors.length, 0);
  assert.ok(dm.check('/* never closed\n.a', '').errors.length); assert.ok(dm.check('', 'a { b: c } /* open').errors.length);
});

test('keep box: a pasted rule skeleton works, declarations get a helpful message, commas inside :is() are kept', () => {
  const { ctx } = fakeDesktop({}), dm = ctx.DsmDarkFilter;
  const ok = dm.parseKeep('.outer > .inner { }\n.a:is(.b, .c), .d\n.e\\:f');
  assert.equal(JSON.stringify(ok.selectors), JSON.stringify(['.outer > .inner', '.a:is(.b, .c)', '.d', '.e\\:f'])); assert.equal(ok.errors.length, 0);
  const bad = dm.parseKeep('.a { color: red }');
  assert.match(bad.errors[0], /Line 1: this box takes selectors only\. Put declarations in Custom CSS\./);
});

test('"Make dark" selectors switch the put-back off, are checked like the others, and are stored per person', () => {
  const { ctx, doc } = fakeDesktop({ dark: 'iframe[src^="/my-app/"]' }), dm = ctx.DsmDarkFilter; dm.start();
  assert.match(doc.getElementById('dark-filter-custom').textContent, /iframe\[src\^="\/my-app\/"\] \{filter: none !important\}/);
  assert.match(dm.check('', '', 'a { b: c }').errors[0], /^Make dark, line 1: this box takes selectors only/);
  assert.equal(dm.check('', '', '.ok\n/* note */').errors.length, 0);
  assert.equal(dm.saveRules('', '', 'a{'), false); assert.equal(dm.saveRules('', '', '.mine'), true);
  assert.match(doc.getElementById('dark-filter-custom').textContent, /\.mine \{filter: none !important\}/);
  assert.equal(dm.settings().dark, '.mine');
});

test('three modes: Off, On (the default) and Follow browser, where the browser\'s dark setting decides, live', () => {
  let b = { dark: false }, { ctx, doc } = fakeDesktop({}, b), dm = ctx.DsmDarkFilter; dm.start();
  assert.equal(dm.settings().mode, 'on'); assert.ok(doc.getElementById('dark-filter'), 'On is the default and ignores the browser');
  assert.equal(dm.saveMode('auto'), true); assert.equal(doc.getElementById('dark-filter'), null, 'light browser: light desktop');
  b.dark = true; b.flip(); assert.match(doc.getElementById('dark-filter').href, /dark\.css$/, 'the browser went dark: the desktop follows at once');
  b.dark = false; b.flip(); assert.equal(doc.getElementById('dark-filter'), null); assert.equal(doc.getElementById('dark-filter-custom'), null);
  dm.saveMode('on'); b.dark = false; b.flip(); assert.ok(doc.getElementById('dark-filter'), 'On: browser changes no longer matter');
  dm.saveMode('off'); b.dark = true; b.flip(); assert.equal(doc.getElementById('dark-filter'), null, 'Off: stays light in a dark browser');
  assert.equal(dm.saveMode('sepia'), false); assert.equal(dm.settings().mode, 'off', 'an unknown mode is refused');
  ({ ctx, doc } = fakeDesktop({ mode: 'auto' }, { dark: true })); ctx.DsmDarkFilter.start(); assert.ok(doc.getElementById('dark-filter'), 'starts dark in a dark browser');
  ({ ctx, doc } = fakeDesktop({ mode: 'auto' }, { dark: false })); ctx.DsmDarkFilter.start(); assert.equal(doc.getElementById('dark-filter'), null, 'starts light in a light browser');
});

test('Follow browser without matchMedia gives the default (dark), and an open settings window is told about changes', () => {
  const { ctx } = fakeDesktop({ mode: 'auto' }), dm = ctx.DsmDarkFilter; dm.start(); assert.equal(dm.on, true);
  let n = 0; dm.changed.push(() => n++); dm.apply(false); dm.apply(true); assert.equal(n, 2);
  assert.match(read('dark-filter.js'), /seg\("auto", "Follow browser"\)/);
});

test('the settings window builds: one three-way control with Off, On and Follow browser, and no leftover pieces', () => {
  const { ctx, defs } = fakeDesktop({}); let cfg;
  ctx.Ext.apply = Object.assign; const self = { callParent: (a) => { cfg = a[0]; } };
  assert.doesNotThrow(() => defs['SYNO.SDS.DarkFilter.MainWindow'].constructor.call(self, { appInstance: {} }));
  const html = cfg.items[0].html;
  assert.equal((html.match(/name="dm-mode"/g) || []).length, 3);
  for (const v of ['off', 'on', 'auto']) assert.ok(html.includes(`value="${v}"`), v);
  assert.match(html, /Follow browser/); assert.match(html, /id="dm-apply" disabled/); assert.doesNotMatch(html, /dm-follow|dm-on"/);
});

test('widget cards: pictures are put back but charts (canvas) are darkened with their card', () => {
  const css = fs.readFileSync(path.join(APP, 'dark.css'), 'utf8');
  assert.match(css, /\.v-widget-window \.v-widget-item \{ filter: invert\(1\) hue-rotate\(180deg\); \}/);
  assert.match(css, /\.v-widget-window \.v-widget-item img \{ filter: invert\(1\) hue-rotate\(180deg\); \}/);
  assert.doesNotMatch(css, /\.v-widget-item canvas/, 'a canvas inside a widget card must not be inverted a second time (it came out white)');
});
