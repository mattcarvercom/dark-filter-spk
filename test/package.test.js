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
