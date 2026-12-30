// Key hints: which keys are shown, where the buttons are, and when a hint comes and goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { world } from 'herdr';
import { find } from './stubs/element.mjs';
import KeyHints from '../key-hints/mods/key-hints/main.js';
import { binding, caps, changed, due, keysFor, MINUTE, reminded, snapshot, used } from '../key-hints/mods/key-hints/lib.js';
import { chip, HEIGHT, inside, known, MODS, place, shownLayout, spotFor, spots, stage } from '../key-hints/mods/key-hints/spots.js';
import { setLanguage } from '../key-hints/mods/key-hints/text.js';

const g = (keys, action, section = 'global') => ({ section, keys, action });
const KEYS = [
  g('cmd-t', 'tab.new'), g('cmd-w', 'tab.close'), g('cmd-n', 'space.new'), g('cmd-d', 'pane.split:right'), g('cmd-shift-d', 'pane.split:down'), g('cmd-shift-w', 'pane.close'), g('cmd-shift-enter', 'pane.zoom'),
  g('cmd-1', 'tab.select:1'), g('cmd-2', 'tab.select:2'), g('ctrl-2', 'space.select:2'), g('cmd-shift-[', 'tab.prev'), g('cmd-shift-]', 'tab.next'), g('ctrl-tab', 'tab.next'), g('ctrl-b down', 'space.next'), g('cmd-alt-]', 'space.next'),
  g('cmd-[', 'agent.prev'), g('cmd-]', 'agent.next'), ...['left', 'right', 'up', 'down'].map((d) => g(`cmd-alt-${d}`, `pane.go:${d}`)), g('cmd-b', 'layout.toggle:sidebar'), g('ctrl-b f', 'layout.toggle:panel'), g('cmd-,', 'app.settings'),
];
const keysOf = (did, list = KEYS) => keysFor(did, list, 'main', true)?.caps ?? null;

test('keys as people read them', () => {
  const mac = (k) => caps(k, true).join(' ');
  assert.deepEqual(['cmd-shift-]', 'cmd--', 'cmd-+', 'ctrl-b f', 'cmd-shift-enter', 'alt-cmd-left', 'f2', 'cmd-,', 'cmd-D', 'super-t'].map(mac), ['⇧⌘]', '⌘-', '⌘+', '⌃B F', '⇧⌘⏎', '⌥⌘←', 'F2', '⌘,', '⇧⌘D', '⌘T']);
  assert.deepEqual(caps('ctrl-shift-t', false), ['Ctrl+Shift+T']); assert.deepEqual(caps('secondary-t', false), ['Ctrl+T']);
});

test('which binding is shown', () => {
  assert.equal(binding(KEYS, 'tab.next'), 'ctrl-tab'); // fewer keys to hold
  assert.equal(binding(KEYS, 'space.next'), 'cmd-alt-]'); // one stroke before two
  assert.equal(binding(KEYS, 'tab.rename'), null);
  // A key given back to the terminal, or used by the shown layout, doesn't do it any more.
  assert.equal(binding([...KEYS, g('cmd-t', 'terminal', 'terminal')], 'tab.new'), null);
  assert.equal(binding([...KEYS, g('cmd-t', 'app.help', 'layout:main')], 'tab.new', 'main'), null);
  assert.equal(binding([...KEYS, g('cmd-t', 'app.help', 'layout:other')], 'tab.new', 'main'), 'cmd-t');
  assert.equal(binding([...KEYS, g('cmd-y', 'tab.new', 'layout:main'), g('cmd-t', 'x', 'layout:main')], 'tab.new', 'main'), 'cmd-y');
});

test('the keys for what was done', () => {
  assert.deepEqual(keysOf({ skill: 'tab.select', index: 2 }), [['⌘2']]);
  assert.deepEqual(keysFor({ skill: 'tab.select', index: 12 }, KEYS, 'main', true), { caps: [['⇧⌘['], ['⌃⇥']], say: 'tab.step' }); // no key of its own
  assert.equal(keysOf({ skill: 'space.select', index: 12 }), null); // only "next" is bound
  assert.deepEqual(keysOf({ skill: 'agent.step' }), [['⌘['], ['⌘]']]);
  assert.deepEqual(keysFor({ skill: 'pane.split' }, KEYS, 'main', true), { caps: [['⌘D'], ['⇧⌘D']], say: 'pane.split:right', also: 'pane.split:down' });
  assert.deepEqual(keysOf({ skill: 'pane.split', direction: 'down' }), [['⇧⌘D']]);
  assert.deepEqual(keysOf({ skill: 'pane.go' }), [['⌥⌘←↑↓→']]);
  assert.deepEqual(keysOf({ skill: 'pane.go' }, ['left', 'right', 'up', 'down'].map((d) => g(`ctrl-b ${d}`, `pane.go:${d}`)))?.length, 4);
  assert.deepEqual(keysOf({ skill: 'panel' }), [['⌃B', 'F']]); assert.equal(keysOf({ skill: 'space.close' }), null); assert.equal(keysOf({ skill: 'tab.new' }, []), null);
});

const at = (more = {}) => ({ space: 's1', spaces: ['s1', 's2'], tab: 'a', tabs: ['a', 'b'], panes: ['p1'], pane: 'p1', zoomed: false, agent: false, sidebar: 'open', panel: 'hidden', body: 'files', ...more });
test('what was done, from two looks', () => {
  const did = (b, a = at()) => { const d = changed(a, at(b)); return d && [d.skill, d.index].filter((x) => x !== undefined).join(' '); };
  assert.equal(did({}), null);
  assert.equal(did({ space: 's2', tab: 'x', tabs: ['x'], panes: ['p9'], pane: 'p9', panel: 'open' }), 'space.select 2');
  assert.equal(did({ space: 's3', spaces: ['s1', 's2', 's3'], tab: 'x', tabs: ['x'], panes: ['p9'], pane: 'p9' }), 'space.new');
  assert.equal(did({ spaces: ['s1', 's2', 's3'] }), null); // made in the background
  assert.equal(did({ space: 's2', spaces: ['s2'], tab: 'x', tabs: ['x'] }), 'space.close');
  assert.equal(did({ tab: 'c', tabs: ['a', 'b', 'c'], panes: ['p9'], pane: 'p9' }), 'tab.new'); assert.equal(did({ tabs: ['a', 'b', 'c'] }), null);
  assert.equal(did({ tab: 'b', tabs: ['b'], panes: ['p2'], pane: 'p2' }), 'tab.close'); assert.equal(did({ tabs: ['a'] }), null); // another than the shown one
  assert.equal(did({ tab: 'b', panes: ['p2'], pane: 'p2' }), 'tab.select 2');
  assert.equal(did({ panes: ['p1', 'p2'], pane: 'p2' }), 'pane.split'); assert.equal(did({ panes: ['p1'], pane: 'p1' }, at({ panes: ['p1', 'p2'], pane: 'p2' })), 'pane.close');
  assert.equal(did({ zoomed: true }), 'pane.zoom'); assert.equal(did({ panes: ['p1', 'p2'], pane: 'p1' }, at({ panes: ['p1', 'p2'], pane: 'p2' })), 'pane.go');
  assert.equal(did({ sidebar: 'rail' }), 'sidebar'); assert.equal(did({ panel: 'open' }), 'panel'); assert.equal(did({ panel: 'open', body: 'changes' }), null);
});

test('reminders get rarer and stop', () => {
  let m = {}, now = 1e12; const shown = [];
  for (let i = 0; i < 400; i++, now += MINUTE) if (due(m, 'tab.new', now, 5)) { shown.push(i); m = reminded(m, 'tab.new', now); }
  assert.deepEqual(shown, [0, 10, 30, 70, 150]);
  assert.equal(due({}, 'tab.new', now, 0), false);
  // Three uses from the keyboard and it is known. What can happen by itself proves nothing.
  let k = {}; for (let i = 0; i < 3; i++) k = used(k, 'tab.select'); assert.equal(due(k, 'tab.select', now, 5), false); assert.equal(used(k, 'tab.select'), null); assert.equal(used({}, 'tab.close'), null);
});

// The default layout, as far as it matters here. The expected places were checked against the real app, 1280 × 821.
const pane = { gap: 1, border: { width: 1 }, lone: true, header: { content: { mod: 'sheet-pane' }, height: 32 } };
const tree = ({ sidebar = {}, panel = { hidden: true }, more = {} } = {}) => ({ id: 'root', type: 'row', traffic_lights: [12, 16], children: [
  { id: 'sidebar', type: 'column', size: { px: 268 }, ...sidebar, children: [
    { id: 'sidebar-top', type: 'block', size: { px: 46 }, content: { mod: 'sheet-side', props: { part: 'top' } } },
    { id: 'lists', type: 'column', divider: { width: 1 }, children: [{ id: 'spaces', type: 'block', min: 90, content: { mod: 'sheet-side', props: { part: 'spaces' } } }, { id: 'agents', type: 'block', min: 90, content: { mod: 'sheet-side', props: { part: 'agents' } } }] },
    { id: 'sidebar-footer', type: 'block', size: { px: 32 }, content: { mod: 'sheet-side', props: { part: 'foot' } } }] },
  { id: 'work', type: 'column', children: [
    { id: 'tabs', type: 'block', size: { px: 46 }, content: { mod: 'sheet-tabs' } },
    { id: 'work-body', type: 'row', children: [
      { id: 'sheet-left-margin', type: 'row', size: { px: 8 }, hidden: !sidebar.hidden, children: [] },
      { id: 'sheet', type: 'row', divider: { width: 1 }, children: [{ id: 'main', type: 'block', content: { tab: 'active', pane } }, { id: 'panel', type: 'column', size: { px: 368 }, ...panel, children: [{ id: 'panel-body', type: 'stack', active: 'files', children: [{ id: 'files', type: 'block' }, { id: 'changes', type: 'block' }] }] }] },
      { id: 'sheet-right-margin', type: 'row', size: { px: 8 }, children: [] }] },
    { id: 'work-bottom', type: 'row', size: { px: 8 }, children: [] }] }], ...more });
const VIEW = { x: 0, y: 0, w: 1280, h: 821 };
const box = ({ x, y, w, h }) => [x, y, w, h];
const split = { type: 'row', id: 't', children: [{ id: 'p1', type: 'block', size: { weight: 0.5 } }, { id: 's', type: 'column', size: { weight: 0.5 }, children: [{ id: 'p2', type: 'block' }, { id: 'p3', type: 'block' }] }] };
const tabs = [{ id: 'a', icon: true, active: true }], text = { a: 20, files: 27, changes: 51 };
const all = (layout, more = {}) => Object.fromEntries(spots({ blocks: place(layout, VIEW), tabs, text, panels: ['files', 'changes'], now: at({ search: true }), ...more }).map((s) => [s.id, s]));

test('where the blocks are', () => {
  const blocks = place(tree(), VIEW), of = (id) => box(blocks.find((b) => b.node.id === id));
  assert.deepEqual(of('main'), [268, 46, 1004, 767]); assert.deepEqual(of('agents'), [0, 418, 268, 371]); assert.equal(blocks.some((b) => b.node.id === 'panel'), false);
  assert.deepEqual(box(place(tree({ panel: {} }), VIEW).find((b) => b.node.id === 'main')), [268, 46, 635, 767]);
  // A limit gives the rest to the others; padding and gaps count.
  const c = place({ type: 'row', gap: 10, padding: [5, 20], children: [{ id: 'x', max: 100 }, { id: 'y', size: { weight: 2 } }, { id: 'z' }] }, { x: 0, y: 0, w: 460, h: 50 });
  assert.deepEqual(['x', 'y', 'z'].map((id) => box(c.find((b) => b.node.id === id))), [[20, 5, 100, 40], [130, 5, 200, 40], [340, 5, 100, 40]]);
  // Chosen options change what is shown without touching the tree.
  const root = tree({ more: { options: { gaps: { set: { 8: { sheet: { padding: 4 }, main: { content: { pane: { gap: 8 } } } } } }, side: { set: { off: { sidebar: { hidden: true } } } } } } });
  const shown = shownLayout(root, { gaps: '8', side: false }), main = stage(place(shown, VIEW));
  assert.equal(main.node.content.pane.gap, 8); assert.equal(main.node.content.pane.lone, true); assert.equal(main.x, 4); assert.equal(root.children[0].hidden, undefined);
});

test('where the buttons are', () => {
  const s = all(tree());
  assert.deepEqual(Object.keys(s), ['sidebar', 'space-new', 'settings', 'tab-new', 'tab-close', 'panel-files', 'split-right-p1', 'split-down-p1', 'close-p1']);
  assert.deepEqual([s.sidebar, s['space-new'], s.settings, s['tab-new']].map(box), [[234, 15.5, 26, 26], [226, 77, 26, 26], [234, 792.5, 26, 26], [383, 14.5, 28, 28]]);
  assert.ok(inside(s['tab-close'], { x: 355, y: 28 })); assert.ok(inside(s['panel-files'], { x: 1147, y: 28 })); assert.ok(inside(s['split-right-p1'], { x: 1163, y: 63 })); assert.ok(inside(s['close-p1'], { x: 1247, y: 63 }));
  // Hidden sidebar: the tab row brings its own button and moves on.
  const h = all(tree({ sidebar: { hidden: true } }), { now: at({ sidebar: 'hidden' }), lights: 76 });
  assert.deepEqual(box(h.sidebar), [76, 14.5, 28, 28]); assert.deepEqual(box(h['tab-new']), [208, 14.5, 28, 28]); assert.equal(h.settings, undefined);
  // Folded to a rail the key would hide it, not unfold it.
  assert.equal(all(tree({ sidebar: { size: { px: 76 } } }), { now: at({ sidebar: 'rail' }) }).sidebar, undefined);
  // Split: a set of buttons per pane. Until the split is known, none.
  const three = at({ panes: ['p1', 'p2', 'p3'] }), p = all(tree(), { now: three, panes: split });
  for (const [id, x, y] of [['split-right-p1', 661, 63], ['zoom-p1', 717, 63], ['close-p2', 1247, 63], ['close-p3', 1247, 447]]) assert.ok(inside(p[id], { x, y }), id);
  assert.equal(all(tree(), { now: three })['close-p1'], undefined); assert.equal(all(tree(), { now: { ...three, panes: ['p1', 'p2', 'p4'] }, panes: split })['close-p1'], undefined);
  assert.deepEqual(Object.keys(all(tree(), { now: { ...three, zoomed: true, pane: 'p2' } })).slice(-4), ['split-right-p2', 'split-down-p2', 'zoom-p2', 'close-p2']);
  // Tabs that don't fit scroll: nobody knows where they are.
  assert.equal(all(tree(), { tabs: Array.from({ length: 9 }, (_v, i) => ({ id: `t${i}`, icon: true, active: !i })), text: { ...text, ...Object.fromEntries(Array.from({ length: 9 }, (_v, i) => [`t${i}`, 100])) } })['tab-new'], undefined);
  assert.deepEqual(Object.keys(all(tree(), { moved: MODS })), []); assert.deepEqual(Object.keys(all({ type: 'block', content: { mod: 'win98' } })), []);
});

test('the sizes still are what the shipped mods use', { skip: !fs.existsSync(path.join(os.homedir(), '.config/herdr-app/mods/sheet-tabs/main.js')) }, () => {
  for (const mod of MODS) assert.ok(known(mod, fs.readFileSync(path.join(os.homedir(), `.config/herdr-app/mods/${mod}/main.js`), 'utf8')), mod);
  assert.equal(known('sheet-tabs', null), false);
});

test('a hint stays in the window and off the pointer', () => {
  const s = all(tree(), { now: at({ panes: ['p1', 'p2', 'p3'] }), panes: split }), side = { x: 0, y: 0, w: 268, h: 821 }, strip = { x: 268, y: 47, w: 1004, h: 32 };
  const put = (o) => spotFor({ width: 110, sidebar: side, strip, view: VIEW, ...o });
  assert.deepEqual(put({ spot: s['close-p1'], p: { x: 744, y: 63 } }), { x: 535, y: 51 }); // left of the row of buttons
  assert.deepEqual(put({ spot: s['tab-new'], p: { x: 397, y: 28 }, width: 40 }), { x: 358, y: 33 }); // Herdr's tooltip opens on the other side
  assert.deepEqual(put({ done: true, p: { x: 60, y: 150 }, width: 40 }), { x: 214, y: 138 }); // on the row clicked
  for (let x = 0; x <= 1280; x += 20) for (let y = 0; y <= 820; y += 20) for (const spot of [null, s['close-p3']]) {
    const p = { x, y }, a = put({ done: true, p, spot });
    assert.ok(a.x >= 4 && a.x + 110 <= 1276 && a.y >= 4 && a.y + HEIGHT <= 797, `${x},${y}`);
    if (!spot) assert.ok(!inside({ ...a, w: 110, h: HEIGHT }, p), `under the pointer at ${x},${y}`);
  }
  assert.deepEqual(spotFor({ done: true, p: { x: 500, y: 300 }, width: 100, sidebar: null, strip: null, view: VIEW }), { x: 450, y: 316 }); // a layout without a tab block
});

// -- The whole thing, with a clock of its own

const program = { name: 'zsh', icon: 'x', shell: true }, claude = { name: 'Claude', icon: 'x', agent: true };
const live = (state) => {
  const n = at(state);
  world.spaces = n.spaces.map((id) => ({ id, active: id === n.space, machine: null, tabs: id === n.space ? n.tabs.map((t) => ({ id: t, active: t === n.tab, named: true, name: t })) : [] }));
  world.panes = n.panes.map((p) => ({ pane: p, tab: n.tab, terminal: p, focused: p === n.pane, zoomed: n.zoomed, program: n.agent ? claude : program }));
  world.terminals = n.panes.map((p) => ({ address: p, argv: n.agent ? ['/bin/zsh', '-lic', '"$@"', '/bin/zsh', 'claude'] : ['/bin/zsh', '-l'] }));
  world.layout = tree({ sidebar: { hidden: n.sidebar === 'hidden' }, panel: { hidden: n.panel === 'hidden' } });
};
const start = async (t, props = {}, state = {}) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  localStorage.setItem('memory', '{}');
  Object.assign(world, { props, keys: KEYS, options: {}, overlays: [], closed: [], notices: [], shared: { layout: 'main' }, appHome: '/app', files: Object.fromEntries(MODS.map((m) => [`/app/mods/${m}/main.js`, 'moved']) ) });
  live(state); globalThis.window = { viewport_size: () => ({ width: 1280, height: 821 }) };
  const cx = { notify() {}, spawn: (fn) => { fn(cx); }, sleep: async () => {}, timer: { after: (ms, fn) => { const id = setTimeout(() => fn(cx), ms); return { cancel: () => clearTimeout(id) }; } } };
  const v = new KeyHints(); v.init({}, cx); setLanguage('zh');
  await new Promise((r) => setImmediate(r));
  v.moved = []; v.text = { ...text, b: 20 };
  let ui; const render = () => { ui = find(v.render(cx), 'key-hints'); };
  render();
  const move = (x, y, pressed_button) => ui.handlers.on_window_mouse_move({ position: { x, y }, pressed_button }, cx);
  const down = (x, y) => ui.handlers.on_mouse_down_out({ button: 'left', position: { x, y } }, cx), up = () => ui.handlers.on_window_mouse_up({}, cx);
  const wait = (ms) => t.mock.timers.tick(ms), becomes = (s) => { live(s); render(); };
  return { v, move, down, up, wait, becomes, click: (x, y, s) => { move(x, y); down(x, y); wait(60); up(); wait(5); if (s) becomes(s); wait(200); },
    said: () => world.overlays.map((o) => o.props.chip.parts.map((p) => p.cap ?? p.word).join(' ')), open: () => world.overlays.length - world.closed.length };
};

test('a click brings a hint, once', async (t) => {
  const a = await start(t);
  a.click(330, 28, { tab: 'b' }); assert.deepEqual(a.said(), ['⌘2 切到这个标签页']); assert.equal(world.overlays[0].kind, 'window');
  a.wait(20000); a.click(300, 28, { tab: 'a' }); assert.equal(a.said().length, 1); // ten minutes have to pass
  a.wait(10 * MINUTE); a.click(330, 28, { tab: 'b' }); assert.equal(a.said().length, 2);
  a.click(330, 400, { tab: 'b', panes: ['p1', 'p2'], pane: 'p2' }); assert.equal(a.said().length, 2); // not two in a row
  assert.deepEqual(JSON.parse(localStorage.getItem('memory')), { 'tab.select': { shown: 2, at: a.v.memory['tab.select'].at } });
});

test('a space in the sidebar gets its key on the row; an agent the keys for agents', async (t) => {
  const a = await start(t);
  a.click(60, 150, { space: 's2', tab: 'x', tabs: ['x'], panes: ['p9'], pane: 'p9' }); assert.deepEqual(a.said(), ['⌃2']); assert.ok(world.overlays[0].at.x < 268);
  a.wait(9000); a.click(60, 500, { tab: 'b', agent: true }); assert.deepEqual(a.said()[1], '⌘[ ⌘] 切换 agent');
});

test('the press moves the focus, the release does the rest', async (t) => {
  const a = await start(t, {}, { panes: ['p1', 'p2'], pane: 'p1' });
  a.down(900, 400); a.becomes({ panes: ['p1', 'p2'], pane: 'p2' }); a.wait(80); a.up(); a.wait(200);
  assert.deepEqual(a.said(), ['⌥⌘←↑↓→ 在分屏间移动']); assert.deepEqual(a.v.memory['pane.go'].keys, undefined);
  // The button pressed says which way; the focus change on the way isn't what was meant.
  a.wait(9000); a.v.places = null; a.v.split = { of: 'p1,p2', root: { type: 'row', children: [{ id: 'p1', type: 'block' }, { id: 'p2', type: 'block' }] } };
  a.move(689, 63); a.down(689, 63); a.becomes({ panes: ['p1', 'p2'], pane: 'p1' }); a.wait(150); a.up(); a.becomes({ panes: ['p1', 'p3', 'p2'], pane: 'p3' }); a.wait(200);
  assert.deepEqual(a.said()[1], '⇧⌘D 向下分屏');
});

test('what the keyboard, a drag or something else did brings nothing', async (t) => {
  const a = await start(t);
  for (const tab of ['b', 'a', 'b']) { a.becomes({ tab }); a.wait(3000); }
  assert.equal(a.v.memory['tab.select'].keys, 3); a.click(300, 28, { tab: 'a' }); assert.deepEqual(a.said(), []); // known by now
  a.down(268, 300); a.move(200, 300, 'left'); a.becomes({ tab: 'a', sidebar: 'hidden' }); a.up(); a.wait(3000); assert.deepEqual(a.said(), []); assert.equal(a.v.memory.sidebar, undefined);
  a.click(500, 300); a.wait(900); a.becomes({ tab: 'a', sidebar: 'open' }); a.wait(200); assert.deepEqual(a.said(), []); assert.equal(a.v.memory.sidebar, undefined); // too late to tell
  a.move(500, 28); a.becomes({ tab: 'b' }); a.wait(200); assert.equal(a.v.memory['tab.select'].keys, 3);
});

test('an agent from the + menu is not what the key does', async (t) => {
  const a = await start(t);
  // What runs in a new terminal is known only after a moment; until then it looks like a shell.
  a.click(480, 120); a.up(); a.becomes({ tab: 'c', tabs: ['a', 'b', 'c'], panes: ['p9'], pane: 'p9' }); world.terminals = []; a.wait(300); assert.deepEqual(a.said(), []);
  world.terminals = [{ address: 'p9', argv: ['/bin/zsh', '-lic', '"$@"', '/bin/zsh', 'claude'] }]; a.wait(2000); assert.deepEqual(a.said(), []);
  a.click(480, 60); a.up(); a.becomes({ tab: 'd', tabs: ['a', 'b', 'c', 'd'], panes: ['p10'], pane: 'p10' }); world.terminals = []; a.wait(300); assert.deepEqual(a.said(), []);
  world.terminals = [{ address: 'p10', argv: ['/bin/zsh', '-l'] }]; a.wait(200); assert.deepEqual(a.said(), ['⌘T 新建标签页']);
  // Gone on in the meantime: too late for a hint. Never known: none either.
  a.wait(20 * MINUTE); a.click(480, 60); a.up(); a.becomes({ tab: 'e', tabs: ['a', 'e'], panes: ['p11'], pane: 'p11' }); world.terminals = []; a.wait(5000); assert.equal(a.said().length, 1);
});

test('resting on a button', async (t) => {
  const a = await start(t);
  a.move(247, 28); a.wait(300); assert.equal(a.open(), 0); a.move(248, 29); a.wait(200); assert.deepEqual(a.said(), ['⌘B']); // Herdr's tooltip has the words
  a.move(600, 400); assert.equal(a.open(), 0);
  a.move(1163, 63); a.wait(100); a.move(600, 400); a.wait(1000); assert.equal(a.said().length, 1); // passing by
  a.move(1163, 63); a.wait(500); assert.equal(a.said()[1], '⌘D 向右分屏');
  // Just read: no reminder after the click, and no second hint while the pointer stays.
  a.click(1163, 63, { panes: ['p1', 'p2'], pane: 'p2' }); a.wait(2000); assert.equal(a.said().length, 2); assert.equal(a.open(), 0);
});

test('settings, pause, a changed Herdr', async (t) => {
  const a = await start(t, { hover: false, times: 0 });
  a.move(247, 28); a.wait(1000); a.click(330, 28, { tab: 'b' }); assert.deepEqual(a.said(), []);
  world.props = {}; a.v.memory = { paused: true }; a.move(600, 400); a.move(247, 28); a.wait(1000); a.click(300, 28, { tab: 'a' }); assert.deepEqual(a.said(), []);
  // Unknown sources: no hints on buttons, still one after a click.
  a.v.memory = {}; a.v.moved = MODS; a.v.places = null; a.move(600, 400); a.move(247, 28); a.wait(1000); assert.deepEqual(a.said(), []);
  a.click(330, 28, { tab: 'b' }); assert.equal(a.said().length, 1);
});

test('the chip is as wide as its parts and closes itself', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const c = chip({ caps: [['⌃B', 'F']], words: ['面板'] }); assert.deepEqual(c.parts.map((p) => p.cap ?? p.word), ['⌃B', 'F', '面板']); assert.equal(c.width, c.parts.reduce((n, p) => n + p.w, 0) + 24);
  world.props = { chip: { ...c, life: 3000 }, overlay: 'o7' }; world.closed.length = 0;
  const cx = { notify() {}, timer: { after: (ms, fn) => setTimeout(() => fn(cx), ms) } }, v = new KeyHints(); v.init({}, cx);
  assert.ok(find(v.render(cx), 'key-hint')); t.mock.timers.tick(3000); assert.deepEqual(world.closed, []); t.mock.timers.tick(200); assert.deepEqual(world.closed, ['o7']);
});

test('the installer floats it, once', () => {
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'hints-app-')), root = fileURLToPath(new URL('..', import.meta.url)), file = path.join(app, 'layouts/mine.json');
  fs.mkdirSync(path.join(app, 'mods')); fs.mkdirSync(path.join(app, 'layouts')); fs.writeFileSync(file, JSON.stringify({ type: 'column', children: [], floating: [{ id: 'auto-name', content: { mod: 'auto-name' } }] }));
  const install = () => execFileSync('sh', [path.join(root, 'install.sh'), 'key-hints', '--layout', 'mine'], { env: { HERDR_APP_HOME: app, HOME: app, PATH: '/usr/bin:/bin' }, stdio: 'pipe' });
  install(); install();
  assert.deepEqual(JSON.parse(fs.readFileSync(file)).floating.map((f) => f.content.mod), ['auto-name', 'key-hints']); assert.ok(fs.existsSync(path.join(app, 'mods/key-hints/spots.js')));
  fs.rmSync(app, { recursive: true });
});
