'use strict';
// Checks that need no DSM: the files are well formed, the config names what the script defines, and the scripts behave
// against a small fake of the page.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const APP = path.join(__dirname, '..', 'recipe', 'spk', 'dsm-dark-mode', 'src', 'app');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');

test('style sheets have balanced braces', () => {
  for (const f of ['dark.css', 'dark-frame.css']) { const c = read(f); assert.equal(c.split('{').length, c.split('}').length, f); }
});

test('the app config names classes that the script defines, and the agent starts by itself', () => {
  const cfg = JSON.parse(read('config'))['dark-mode.js'], js = read('dark-mode.js');
  for (const id of Object.keys(cfg)) assert.ok(js.includes(`"${id}"`), id + ' is defined');
  assert.equal(cfg['SYNO.SDS.DarkMode.Agent'].autoLaunch, true); assert.equal(cfg['SYNO.SDS.DarkMode.Agent'].hidden, true);
});

function fakeDesktop(settings) {
  const mk = () => { const nodes = new Map(); return { getElementById: (id) => nodes.get(id) || null, createElement: () => ({ parentNode: null }), head: { appendChild(n) { n.parentNode = this; nodes.set(n.id, n); }, removeChild(n) { nodes.delete(n.id); } }, body: {}, getElementsByTagName: () => [] }; };
  const doc = mk(), defs = {};
  const ctx = { document: doc, location: { origin: 'https://nas' }, window: null, Ext: { define: (n, c) => { defs[n] = c; }, Component: function () {} }, SYNO: { SDS: { UserSettings: { getProperty: (a, k) => settings[k], setProperty: (a, k, v) => { settings[k] = v; } } } } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('dark-mode.js'), ctx);
  return { ctx, doc, defs };
}

test('dark by default, off when the person turned it off, and the switch adds and removes the style sheet', () => {
  let { ctx, doc } = fakeDesktop({}); ctx.DsmDarkMode.start();
  assert.ok(doc.getElementById('dsm-dark-mode'), 'on by default'); assert.match(doc.getElementById('dsm-dark-mode').href, /dark\.css$/);
  ctx.DsmDarkMode.apply(false); assert.equal(doc.getElementById('dsm-dark-mode'), null);
  ctx.DsmDarkMode.save(false); assert.equal(ctx.DsmDarkMode.enabled(), false);
  ({ ctx, doc } = fakeDesktop({ enabled: false })); ctx.DsmDarkMode.start(); assert.equal(doc.getElementById('dsm-dark-mode'), null, 'stays light when switched off');
});

test('a missing DSM piece never throws', () => {
  const { ctx } = fakeDesktop({}); ctx.SYNO = {}; assert.doesNotThrow(() => ctx.DsmDarkMode.enabled()); assert.doesNotThrow(() => ctx.DsmDarkMode.save(true));
});

test('keep-original-color rules: plain selectors become rules, anything that could break out is refused', () => {
  const { ctx } = fakeDesktop({}), dm = ctx.DsmDarkMode;
  const ok = dm.parseKeep('.my-panel\n#some-id > .child\n\n a, b ');
  assert.equal(JSON.stringify(ok.selectors), JSON.stringify(['.my-panel', '#some-id > .child', 'a', 'b'])); assert.equal(ok.errors.length, 0);
  for (const bad of ['a{color:red}', 'a;b', '</style><script>', '@import "x"', 'x'.repeat(201)]) assert.equal(dm.parseKeep(bad).selectors.length, 0, bad), assert.ok(dm.parseKeep(bad).errors.length, bad);
  assert.equal(dm.parseKeep(Array.from({ length: 60 }, (_, i) => '.s' + i).join('\n')).selectors.length, 50, 'at most 50');
  const css = dm.rulesCss('.my-panel', 'body { outline: 0 }');
  assert.match(css, /\.my-panel \{filter: invert\(1\) hue-rotate\(180deg\)\}/); assert.match(css, /\.my-panel img, \.my-panel video, \.my-panel canvas \{filter: none\}/); assert.match(css, /body \{ outline: 0 \}$/);
});

test('custom rules are applied with the theme, saved per person, and removed when it is turned off', () => {
  const { ctx, doc } = fakeDesktop({ keep: '.x', css: 'a{b:c}' }); ctx.DsmDarkMode.start();
  assert.match(doc.getElementById('dsm-dark-mode-custom').textContent, /\.x \{filter/); assert.match(doc.getElementById('dsm-dark-mode-custom').textContent, /a\{b:c\}/);
  ctx.DsmDarkMode.saveRules('.y', ''); assert.match(doc.getElementById('dsm-dark-mode-custom').textContent, /\.y \{filter/); assert.doesNotMatch(doc.getElementById('dsm-dark-mode-custom').textContent, /a\{b:c\}/);
  ctx.DsmDarkMode.apply(false); assert.equal(doc.getElementById('dsm-dark-mode-custom'), null);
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
  const { ctx } = fakeDesktop({}), dm = ctx.DsmDarkMode;
  assert.equal(dm.check('.a\n#b', 'x { color: red }').errors.length, 0);
  assert.ok(dm.check('', 'x { color: red').errors.length, 'unbalanced braces');
  assert.ok(dm.check('', '@import url(//evil/x.css);').errors.length, '@import would fetch from elsewhere');
  assert.ok(dm.check('', '</style><script>').errors.length, 'no HTML');
  assert.ok(dm.check('a{b}', '').errors.length, 'braces in a selector line');
  assert.equal(dm.saveRules('', 'x {'), false); assert.equal(dm.saveRules('.a', 'x { color: red }'), true);
});

test('the settings window uses no outside resources and Apply starts disabled', () => {
  const js = read('dark-mode.js');
  assert.doesNotMatch(js, /https?:\/\/|fonts\.googleapis|cdn\./i, 'nothing fetched from a CDN');
  assert.match(js, /id="dm-apply" disabled/);
});

test('only DSM\'s own pages are themed; a package page in a window keeps its own colors', () => {
  const { ctx } = fakeDesktop({}), f = (src) => ({ getAttribute: () => src });
  assert.equal(ctx.DsmDarkMode.isDsmFrame(f('/webman/3rdparty/x/a.html')), true);
  assert.equal(ctx.DsmDarkMode.isDsmFrame(f('https://help.synology.com/cgi/kb/?a=1')), true);
  assert.equal(ctx.DsmDarkMode.isDsmFrame(f('/custom-shortcuts/#t=1')), false);
  assert.equal(ctx.DsmDarkMode.isDsmFrame(f('about:blank')), false);
  assert.match(read('dark.css'), /iframe:not\(\[src\^="\/webman\/"\]\)/);
});

test('Ext interface images (class x-..., spacer gifs) are not treated as pictures to put back', () => {
  for (const f of ['dark.css', 'dark-frame.css']) assert.match(read(f), /img:not\(\[class\*="x-"\]\):not\(\[src\$="s\.gif"\]\)/, f);
});

test('the top-bar overlay shown with a maximized window is given the opposite color so it stays dark', () => {
  assert.match(read('dark.css'), /\.taskbar-wrapper\.gray-overlay \{ background-color: rgba\(255, 255, 255, \.7\); \}/);
});

test('comments are allowed in both boxes; an unclosed one is an error', () => {
  const { ctx } = fakeDesktop({}), dm = ctx.DsmDarkMode;
  const k = dm.parseKeep('/* the panels */\n.a /* inline */\n/* two\nlines */\n.b');
  assert.equal(JSON.stringify(k.selectors), JSON.stringify(['.a', '.b'])); assert.equal(k.errors.length, 0);
  assert.equal(dm.check('/* only a comment */', '/* note */').errors.length, 0);
  assert.ok(dm.check('/* never closed\n.a', '').errors.length); assert.ok(dm.check('', 'a { b: c } /* open').errors.length);
});

test('keep box: a pasted rule skeleton works, declarations get a helpful message, commas inside :is() are kept', () => {
  const { ctx } = fakeDesktop({}), dm = ctx.DsmDarkMode;
  const ok = dm.parseKeep('.outer > .inner { }\n.a:is(.b, .c), .d\n.e\\:f');
  assert.equal(JSON.stringify(ok.selectors), JSON.stringify(['.outer > .inner', '.a:is(.b, .c)', '.d', '.e\\:f'])); assert.equal(ok.errors.length, 0);
  const bad = dm.parseKeep('.a { color: red }');
  assert.match(bad.errors[0], /Line 1: this box takes selectors only\. Put declarations in Custom CSS\./);
});

test('"Make dark" selectors switch the put-back off, are checked like the others, and are stored per person', () => {
  const { ctx, doc } = fakeDesktop({ dark: 'iframe[src^="/my-app/"]' }), dm = ctx.DsmDarkMode; dm.start();
  assert.match(doc.getElementById('dsm-dark-mode-custom').textContent, /iframe\[src\^="\/my-app\/"\] \{filter: none !important\}/);
  assert.match(dm.check('', '', 'a { b: c }').errors[0], /^Make dark, line 1: this box takes selectors only/);
  assert.equal(dm.check('', '', '.ok\n/* note */').errors.length, 0);
  assert.equal(dm.saveRules('', '', 'a{'), false); assert.equal(dm.saveRules('', '', '.mine'), true);
  assert.match(doc.getElementById('dsm-dark-mode-custom').textContent, /\.mine \{filter: none !important\}/);
  assert.equal(dm.settings().dark, '.mine');
});
