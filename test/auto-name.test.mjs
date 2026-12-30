// Auto name: what counts as a title, whose name is whose, what the model is asked, and the mod itself
// against a stand-in Herdr whose renames take effect.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { world } from 'herdr';
import AutoName, { settings } from '../auto-name/mods/auto-name/main.js';
import { answer, clean, command, cut, label, moved, owner, plan, prompt, tabWish, telling, verdict, width, words } from '../auto-name/mods/auto-name/lib.js';
import { setLanguage } from '../auto-name/mods/auto-name/text.js';

const CLAUDE = { key: 'claude', name: 'Claude Code', agent: true, shell: false }, AGY = { key: 'antigravity', name: 'Antigravity', agent: true, shell: false };
const FISH = { key: 'fish', name: 'fish', agent: false, shell: true }, NODE = { key: 'program', name: 'node', agent: false, shell: false };
const tab = (id, more = {}) => ({ id, index: 1, name: '1', named: false, ...more });
const space = (id, name, tabs, more = {}) => ({ id, name, named: false, folder: `/home/me/${name}`, machine: null, branch: null, tabs, ...more });
const pane = (tabId, terminal, program, title = '', cwd = '/home/me/app') => ({ pane: `p-${terminal}`, tab: tabId, terminal, program, title, cwd });
const OPTIONS = { spaces: true, tabs: true, max: 18, lines: 40, hold: 1800000, instructions: '' };

test('titles that say something', () => {
  const at = { cwd: '/home/me/app', terminal: 't1', program: CLAUDE };
  assert.equal(telling('✳ Fix login redirect', at), 'Fix login redirect');
  assert.equal(telling('⠂ 迁移插件为 mod', at), '迁移插件为 mod');
  assert.equal(telling('[web] login', at), '[web] login');
  for (const no of ['', '✳ Claude Code', 'claude', 't1', '~/w/app', '/home/me/app', 'C:\\x', 'me@host: ~', 'app', 'fish', 'New session', '12', 'agy --dangerously-sk ~/w/K/video', 'claude --resume', null]) assert.equal(telling(no, at), null, String(no));
  assert.equal(telling('Claude hooks cleanup', at), 'Claude hooks cleanup');
  assert.equal(telling('π - app', at), null); assert.equal(telling('π', at), null);
  assert.equal(telling('π - Fix login - app', at), 'Fix login'); assert.equal(telling('π - Fix login', at), 'Fix login');
  assert.equal(clean('[ ! ] Fix it\n now'), 'Fix it now');
});

test('commands as names never carry options, settings or addresses', () => {
  assert.equal(command(['npm run dev', '', '']), 'npm run dev');
  assert.equal(command(['/usr/bin/node', '/x/node_modules/.bin/vite', 'dev', '--port', '3000']), 'vite dev');
  assert.equal(command(['nvim', '/home/me/notes.md']), 'nvim notes.md');
  assert.equal(command(['python3.12', 'train.py', '--lr', '1']), 'train.py');
  assert.equal(command(['mysql', '-psecret', 'db']), 'mysql');
  assert.equal(command(['env', 'TOKEN=abc', 'deploy']), 'env deploy');
  assert.equal(command(['curl', 'https://me:secret@example.com/a?key=1']), 'curl example.com');
  assert.equal(command(['ssh', 'mini']), 'ssh mini');
  assert.equal(command(['-zsh']), 'zsh');
  assert.equal(command([]), null); assert.equal(command(undefined), null);
});

test('widths, cuts and cleaned names', () => {
  assert.equal(width('修复 login'), 10);
  assert.equal(cut('修复登录跳转', 7), '修复登…'); assert.equal(cut('short', 7), 'short');
  assert.equal(label(' "yushi-subs." ', 18), 'yushi-subs'); assert.equal(label('「视频制作」', 18), '视频制作');
  assert.equal(label('a name that is far too long', 18), null); assert.equal(label(null, 18), null); assert.equal(label('\u001b\u200b', 18), null);
  assert.equal(words('╭────╮\n│ Fix  it │\n\n── ──\nok'), 'Fix it\nok');
});

test('whose name it is', () => {
  const given = { name: 'shop-api', was: 'app', at: 1000 };
  assert.equal(owner({ named: false, name: 'app' }, undefined, 0), 'free');
  assert.equal(owner({ named: true, name: 'Claude Code' }, undefined, 0, 'Claude Code'), 'free');
  assert.equal(owner({ named: true, name: 'shop-api' }, given, 1e9), 'ours');
  assert.equal(owner({ named: true, name: 'app' }, given, 2000), 'ours', 'a rename still on its way');
  assert.equal(owner({ named: true, name: 'app' }, given, 60000), 'theirs');
  assert.equal(owner({ named: true, name: 'mine' }, given, 2000), 'theirs');
});

test('a tab gets a name only where Herdr shows none', () => {
  const wish = (panes, terminals = []) => tabWish({ id: 'a' }, panes, new Map(terminals.map((t) => [t.address, t])));
  assert.equal(wish([pane('a', 't1', FISH, '~/w/app')]).name, '');
  assert.equal(wish([pane('a', 't1', CLAUDE, '✳ Fix login')]).name, '', 'the live title shows by itself');
  assert.equal(wish([pane('a', 't1', CLAUDE, '✳ Fix @mention bug')]).name, 'Fix @mention bug', 'Herdr hides a title with an @');
  assert.equal(wish([pane('a', 't1', AGY, 'agy --dangerously-sk ~/w/K/video')], [{ address: 't1', report: { title: '读取会话并制作视频' } }]).name, '读取会话并制作视频');
  assert.deepEqual(wish([{ ...pane('a', 't1', AGY, 'agy'), status: 'idle' }], [{ address: 't1', turn: 3, report: {}, foreground: { pid: 7 } }]), { program: 'Antigravity', terminal: 't1', run: 7, working: false, ask: true, turn: 3 });
  assert.equal(wish([pane('a', 't1', NODE)], [{ address: 't1', foreground: { argv: ['node', 'server.js'] } }]).name, 'server.js');
  assert.equal(wish([pane('a', 't1', { ...NODE, name: 'npm run dev' })], [{ address: 't1', foreground: { argv: ['npm run dev'] } }]).name, '', 'Herdr says it already');
  assert.equal(wish([pane('a', 't1', FISH), pane('b', 't2', NODE)], [{ address: 't2', foreground: { argv: ['node', 'x.js'] } }]).name, '', 'another tab');
  assert.equal(wish([pane('a', 't1', NODE), pane('a', 't2', CLAUDE, '✳ Fix login')], [{ address: 't1', foreground: { argv: ['node', 'x.js'] } }]).name, '', 'the agent leads');
});

test('what the model is asked about', () => {
  const spaces = [space('s1', 'app', [tab('a')]), space('s2', 'docs', [tab('b')]), space('s3', 'mine', [tab('c')], { named: true }), space('mm/s4', 'app', [tab('mm/d')], { machine: 'mm' })];
  const panes = [pane('a', 't1', CLAUDE, '✳ Fix login'), pane('b', 't2', FISH), pane('c', 't3', CLAUDE, '✳ Write tests'), pane('mm/d', 'mm/t4', AGY, 'agy')];
  const at = (state, more = {}) => plan({ spaces, panes, terminals: [{ address: 'mm/t4', turn: 2 }], state: { given: {}, seen: {}, ...state }, now: 1e7, home: '/home/me', options: OPTIONS, ...more });
  const first = at({});
  assert.deepEqual(first.asks.map((a) => a.id), ['s1', 'mm/d'], 'not the quiet folder, not the name a person typed');
  assert.deepEqual(first.items[0].folders, ['~/app']);
  const seen = Object.fromEntries(first.asks.map((a) => [a.id, { fp: a.fp, at: 1 }]));
  assert.equal(at({ seen }).asks.length, 0, 'nothing changed since');
  assert.equal(at({ seen }, { force: true }).asks.length, 2);
  panes[0] = pane('a', 't1', CLAUDE, '✳ Add payments');
  assert.deepEqual(at({ seen }).asks.map((a) => a.id), ['s1']);
  spaces[0] = space('s1', 'app-login', [tab('a')], { named: true });
  const given = (ago) => ({ s1: { name: 'app-login', was: 'app', at: 1e7 - ago } }), looked = (ago) => ({ ...seen, s1: { ...seen.s1, at: 1e7 - ago } });
  assert.equal(at({ seen: looked(60000), given: given(60000) }).asks.length, 0, 'looked at a minute ago');
  const [anew] = at({ seen: looked(150000), given: given(150000) }).asks;
  assert.equal(anew.id, 's1'); assert.equal(anew.fresh, true, 'a new task: the name is not held');
  panes[0] = pane('a', 't1', CLAUDE, '✳ Fix login', '/home/me/app/api');
  assert.equal(at({ seen: looked(150000), given: given(150000) }).asks.length, 0, 'the same task in a subfolder: held');
  assert.equal(at({ seen, given: given(3600000) }).asks.length, 1);
  assert.equal(at({}, { options: { ...OPTIONS, spaces: false } }).asks.length, 1);
  assert.deepEqual(at({}, { options: { ...OPTIONS, lines: 0 } }).asks.filter((a) => a.kind === 'tab'), [], 'no screen, no question');
});

test('the model hears which task is new and who works', () => {
  const spaces = [space('s1', 'app', [tab('a'), tab('b')])], record = (tasks) => ({ s1: { fp: JSON.stringify([['~/app'], tasks]), at: 1 } });
  const panes = [{ ...pane('a', 't1', CLAUDE, '✳ Fix login'), status: 'idle' }, { ...pane('b', 't2', CLAUDE, '✳ Add payments'), status: 'working' }];
  const at = (tasks, instructions = '') => plan({ spaces, panes, terminals: [], state: { given: {}, seen: tasks ? record(tasks) : {} }, now: 1e7, home: '/home/me', options: { ...OPTIONS, instructions } });
  const about = (tasks) => at(tasks).items[0].doing.map((d) => [d.title, d.working, d.new]);
  assert.deepEqual(about(['Fix login']), [['Fix login', undefined, undefined], ['Add payments', true, true]]);
  assert.deepEqual(about(null).map((d) => d[2]), [undefined, undefined], 'a first look has nothing to compare with');
  assert.equal(at(['Fix login']).asks[0].fresh, true);
  const [server] = plan({ spaces: [space('s2', 'web', [tab('c')])], panes: [pane('c', 't3', NODE)], terminals: [{ address: 't3', foreground: { argv: ['node', 'server.js'] } }], state: { given: {}, seen: {} }, now: 1e7, home: '/home/me', options: OPTIONS }).items;
  assert.equal(server.doing[0].command, 'server.js'); assert.equal(server.doing[0].title, undefined, 'a program is no task');
  assert.equal(at(['Fix login', 'Add payments', 'Write docs']).asks[0].fresh, false, 'one that ended is no new task');
  // The agents are gone: the name keeps telling what was done there, also with rules for spaces without agents.
  for (const p of panes) Object.assign(p, { program: FISH, title: '~/app', status: null });
  assert.deepEqual(at(['Fix login'], 'In Chinese.').asks, []); assert.equal(at(null, 'In Chinese.').asks.length, 1);
});

test('a name a tab got for one agent says nothing about the next', () => {
  const spaces = [space('s1', 'app', [tab('a', { name: 'make video', named: true })])], panes = [pane('a', 't1', AGY, 'agy')];
  const at = (pid, seen, ago = 600000) => plan({ spaces, panes, terminals: [{ address: 't1', turn: 0, foreground: { pid } }], state: { given: { a: { name: 'make video', was: '1', at: 1e7 - ago } }, seen: seen ? { a: { fp: JSON.stringify(seen), at: 1e7 - ago } } : {} }, now: 1e7, home: '/home/me', options: OPTIONS });
  const same = at(7, ['t1', 0, 7]), next = at(8, ['t1', 0, 7]);
  assert.deepEqual(same.asks.map((a) => a.id), ['s1']); assert.equal(same.items[0].doing[0].title, 'make video');
  assert.deepEqual(next.asks.map((a) => [a.id, a.fresh]), [['a', true]]); assert.equal(next.items[0].doing[0].title, undefined);
  assert.deepEqual(at(8, ['t1', 0, 7], 60000).asks, [], 'not twice in two minutes');
  assert.equal(at(8, null).asks[0].fresh, true, 'named after a program before'); assert.equal(at(undefined, ['t1', 0, null]).items[0].doing[0].title, 'make video', 'a core that tells no pid');
});

test('another project is not a subfolder', () => {
  const from = (folders, git) => ({ fp: JSON.stringify([folders, ['Fix login']]), at: 1, git });
  assert.equal(moved(from(['~/w/salon'], true), ['~/w/herdr-mods'], true), true);
  assert.equal(moved(from(['~/w/shop'], true), ['~/w/shop-api'], true), true, 'a longer name is no subfolder');
  assert.equal(moved(from(['~/w/shop'], true), ['~/w/shop/api'], true), false); assert.equal(moved(from(['~/w/shop/api'], true), ['~/w/shop'], true), false);
  assert.equal(moved(from(['~/w/shop', '~/w/docs'], true), ['~/w/docs', '~/w/blog'], true), false, 'one folder stayed');
  assert.equal(moved(from(['~/w'], false), ['~/w/shop'], true), true, 'into a repository'); assert.equal(moved(from(['~/w'], false), ['~/w/notes'], false), false);
  assert.equal(moved(from(['~/w']), ['~/w/shop'], true), false, 'a record from before git was kept'); assert.equal(moved(from(['~/w/shop'], false), ['~/w/shop'], true), false, 'git init');
  assert.equal(moved(undefined, ['~/w/shop'], true), false); assert.equal(moved(from([], false), ['~/w/shop'], true), false); assert.equal(moved(from(['~/w/shop'], true), [], false), false);
});

test('own rules are for spaces without an agent too, not for names typed by hand', () => {
  const spaces = [space('s1', 'app', [tab('a')]), space('s2', 'mine', [tab('b')], { named: true })];
  const panes = [pane('a', 't1', FISH), pane('b', 't2', FISH)];
  const asked = (instructions, seen = {}) => plan({ spaces, panes, terminals: [], state: { given: {}, seen }, now: 1e7, home: '/home/me', options: { ...OPTIONS, instructions } }).asks;
  assert.deepEqual(asked(''), []); assert.deepEqual(asked('  '), []);
  const [ask, ...more] = asked('In Chinese.');
  assert.equal(ask.id, 's1'); assert.deepEqual(more, []);
  assert.deepEqual(asked('In Chinese.', { s1: { fp: ask.fp, at: 1 } }), [], 'once per folder');
});

test('the question and its answer', () => {
  const looked = plan({ spaces: [space('mm/s4', 'app', [tab('mm/d')], { machine: 'mm' })], panes: [pane('mm/d', 'mm/t4', AGY, 'agy')], terminals: [], state: { given: {}, seen: {} }, now: 1, home: '/home/me', options: OPTIONS });
  const text = prompt(looked, { max: 12, instructions: 'Use $& Chinese.' }, { 'mm/d': 'make a video' });
  assert.match(text, /At most 12 columns/); assert.match(text, /Use \$& Chinese\./);
  assert.deepEqual(JSON.parse(text.slice(text.indexOf('Data:\n') + 6)).spaces[0].tabs, [{ id: 'd', ask: true, program: 'Antigravity', screen: 'make a video' }]);
  assert.deepEqual(answer('Sure!\n```json\n{"names": {"d": "make video", "x": "no"}}\n```', looked.asks), { 'mm/d': 'make video' });
  assert.deepEqual(answer('{"names": {"d": null}}', looked.asks), {});
  assert.throws(() => answer('Not logged in', looked.asks), /Not logged in/); assert.throws(() => answer('', looked.asks), /empty/);
  const ask = { kind: 'space', id: 's1', name: 'app', whose: 'free', folder: '/home/me/app' }, taken = new Set(['docs']);
  assert.equal(verdict(ask, 'app-login', taken, 18), 'app-login');
  assert.equal(verdict(ask, 'app', taken, 18), null); assert.equal(verdict(ask, 'Docs', taken, 18), null); assert.equal(verdict(ask, undefined, taken, 18), null);
  assert.equal(verdict({ ...ask, name: 'app-login', whose: 'ours' }, 'app', taken, 18), '', "back to the folder's own name");
});

/** A Herdr whose renames take effect, and a model that is a shell script. */
function stage(reply) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-name-'));
  Object.assign(world, {
    appHome: dir, props: { command: ['sh', '-c', `cat > "${dir}/asked"; ${reply}`] }, runs: [], notices: [], shared: {},
    spaces: [space('s1', 'app', [tab('a')]), space('s2', 'mine', [tab('b')], { named: true })],
    panes: [pane('a', 't1', CLAUDE, '✳ Fix login'), pane('b', 't2', AGY, 'agy')],
    terminals: [{ address: 't1' }, { address: 't2', report: { title: 'Cut the video' } }],
  });
  world.onRun = (name, { id, name: to }) => {
    const all = world.spaces.flatMap((s) => [s, ...s.tabs]), item = all.find((x) => x.id === id);
    item.auto ??= item.name; item.name = to || item.auto; item.named = Boolean(to);
  };
  const mod = Object.create(AutoName.prototype); mod.since = {}; mod.asking = false; mod.failures = 0;
  setLanguage('en');
  return { mod, dir, asked: () => (fs.existsSync(path.join(dir, 'asked')) ? fs.readFileSync(path.join(dir, 'asked'), 'utf8') : null) };
}
const names = () => world.spaces.flatMap((s) => [s.name, ...s.tabs.map((t) => t.name)]);

test('now: names, tells, and takes them back', async () => {
  const { mod, dir, asked } = stage(`echo '{"names":{"s1":"app-login","s2":"stolen"}}'`);
  await mod.command('now');
  assert.deepEqual(names(), ['app-login', '1', 'mine', 'Cut the video']);
  assert.match(asked(), /Fix login/); assert.ok(!fs.existsSync(path.join(dir, 'data/auto-name/prompt.txt')), 'the prompt is removed');
  assert.equal(fs.statSync(path.join(dir, 'data/auto-name')).mode & 0o77, 0);
  assert.match(world.notices.at(-1).body, /app → app-login/); assert.match(world.notices.at(-1).body, /Antigravity → Cut the video/);
  await mod.command('undo');
  assert.deepEqual(names(), ['app', '1', 'mine', '1']); assert.equal(world.shared['auto-name'].paused, true);
});

test('by itself: waits for a name to settle, asks once, leaves typed names alone', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e9 });
  const { mod, asked } = stage(`echo '{"names":{"s1":"app-login"}}'`);
  let job = null; const cx = { spawn: (f) => { job = f(cx); } };
  const tick = async (ms) => { t.mock.timers.tick(ms); job = null; mod.tick(cx); await job; };
  await tick(0); await tick(5000); assert.equal(world.runs.length, 0);
  await tick(5000); assert.deepEqual(names(), ['app', '1', 'mine', 'Cut the video']); assert.equal(asked(), null);
  await tick(20000); assert.deepEqual(names(), ['app-login', '1', 'mine', 'Cut the video']);
  const runs = world.runs.length; for (let i = 0; i < 30; i++) await tick(60000); assert.equal(world.runs.length, runs, 'nothing new, nothing done');
  // The person renames both; new tasks don't touch them.
  world.spaces[0].name = 'Login!'; world.spaces[1].tabs[0].name = 'film';
  world.panes[0].title = '✳ Add payments'; world.terminals[1].report.title = 'Publish it';
  for (let i = 0; i < 30; i++) await tick(60000);
  assert.deepEqual(names(), ['Login!', '1', 'mine', 'film']); assert.equal(world.runs.length, runs);
});

test('another project or task: the name follows soon, a subfolder waits', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e9 });
  const { mod, dir } = stage('cat "$ANSWER"'); process.env.ANSWER = path.join(dir, 'answer');
  const says = (name) => fs.writeFileSync(process.env.ANSWER, JSON.stringify({ names: { s1: name } }));
  const go = (cwd, title) => { world.panes[0] = { ...pane('a', 't1', CLAUDE, title, cwd), branch: 'main' }; };
  let calls = 0, job = null; const cx = { spawn: (f) => { calls++; job = f(cx); } };
  const wait = async (seconds) => { for (let i = 0; i < seconds; i += 5) { t.mock.timers.tick(5000); job = null; mod.tick(cx); await job; } };
  says('salon-login'); go('/home/me/salon', '✳ Fix login'); await wait(120); assert.equal(names()[0], 'salon-login'); assert.equal(calls, 1);
  says('salon-api'); go('/home/me/salon/api', '✳ Fix login'); await wait(20 * 60); assert.equal(names()[0], 'salon-login'); assert.equal(calls, 1, 'the same work: held');
  says('salon-pay'); go('/home/me/salon/api', '✳ Add payments'); await wait(40); assert.equal(names()[0], 'salon-pay'); assert.equal(calls, 2, 'a new task in the same project');
  // A title that keeps changing costs one look every two and a half minutes, not one a minute.
  for (let i = 0; i < 10; i++) { go('/home/me/salon/api', `✳ Step ${'abcdefghij'[i]}`); await wait(60); }
  assert.ok(calls >= 5 && calls <= 7, `${calls} calls`); calls = 2;
  says('mods'); go('/home/me/herdr-mods', '✳ Rename'); await wait(20); assert.equal(calls, 2, 'not while it may be passing through');
  await wait(50); assert.equal(names()[0], 'mods'); assert.equal(calls, 3);
  await wait(20 * 60); assert.equal(calls, 3, 'once');
  // No name for the next project yet: its first real task gets its chance soon.
  says(null); go('/home/me/blog', '✳ Look around'); await wait(40); assert.equal(names()[0], 'mods'); assert.equal(calls, 4);
  says('blog-rss'); go('/home/me/blog', '✳ Add a feed'); await wait(60); assert.equal(calls, 4); await wait(2 * 60); assert.equal(names()[0], 'blog-rss');
  // A name the person typed stays, wherever the space goes.
  world.spaces[0].name = 'Mine'; says('other'); go('/home/me/other', '✳ Try'); await wait(60 * 60); assert.equal(names()[0], 'Mine'); assert.equal(calls, 5);
});

test('a new agent without a title: its tab gets its own name, or Herdr\'s when there is none', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e9 });
  const { mod, dir } = stage('cat "$ANSWER"'); process.env.ANSWER = path.join(dir, 'answer');
  const says = (name) => fs.writeFileSync(process.env.ANSWER, JSON.stringify({ names: { b: name } }));
  const start = (pid) => { world.terminals[1] = { address: 't2', turn: 0, foreground: { pid } }; };
  let job = null; const cx = { spawn: (f) => { job = f(cx); } };
  const wait = async (seconds) => { for (let i = 0; i < seconds; i += 5) { t.mock.timers.tick(5000); job = null; mod.tick(cx); await job; } };
  says('make video'); start(7); await wait(60); assert.equal(names()[3], 'make video');
  says('sort photos'); await wait(60 * 60); assert.equal(names()[3], 'make video', 'the same agent');
  start(8); await wait(60); assert.equal(names()[3], 'sort photos');
  says(null); start(9); await wait(180); assert.equal(names()[3], '1');
});

test('a program ends, its tab goes back to Herdr; pause and a hidden window stop things', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e9 });
  const { mod, asked } = stage('echo "{}"');
  let job = null; const cx = { spawn: (f) => { job = f(cx); } };
  const tick = async (ms) => { t.mock.timers.tick(ms); job = null; mod.tick(cx); await job; };
  world.visible = false;
  world.panes[1] = pane('b', 't2', NODE); world.terminals[1] = { address: 't2', foreground: { argv: ['node', 'server.js'] } };
  await tick(0); await tick(10000); assert.equal(names()[3], 'server.js');
  world.panes[1] = pane('b', 't2', FISH);
  await tick(0); await tick(10000); assert.equal(names()[3], '1');
  await tick(60000); assert.equal(asked(), null, 'hidden: no question');
  world.visible = true; await mod.command('pause'); await tick(60000); await tick(60000); assert.equal(asked(), null);
});

test('without a model only tabs get names, and an agent without a title keeps none from before', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e9 });
  const { mod, asked } = stage('echo "{}"'); world.props = { model: false };
  const cx = { spawn: () => assert.fail('asked') }, tick = (ms) => { t.mock.timers.tick(ms); mod.tick(cx); };
  world.panes[1] = pane('b', 't2', NODE); world.terminals[1] = { address: 't2', foreground: { argv: ['node', 'server.js'] } };
  tick(0); tick(10000); assert.deepEqual(names(), ['app', '1', 'mine', 'server.js']);
  world.panes[1] = pane('b', 't2', AGY, 'agy'); world.terminals[1] = { address: 't2' };
  tick(0); tick(10000); tick(100000); assert.equal(names()[3], '1'); assert.equal(asked(), null);
  await mod.command('now'); assert.match(world.notices.at(-1).body, /model is off/);
});

test('a model that fails is reported once and asked less often', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e9 });
  const { mod } = stage('echo "Not logged in" >&2; exit 1');
  let calls = 0, job = null; const cx = { spawn: (f) => { calls++; job = f(cx); } };
  for (let i = 0; i < 120; i++) { t.mock.timers.tick(60000); job = null; mod.tick(cx); await job; }
  assert.equal(world.notices.length, 1); assert.match(world.notices[0].body, /Not logged in/);
  assert.ok(calls >= 2 && calls <= 4, `${calls} calls in two hours`); assert.equal(names()[0], 'app');
  await mod.command('now'); assert.match(world.notices.at(-1).body, /Not logged in/);
});

test('settings', () => {
  assert.equal(settings({}).command.at(-1), 'haiku'); assert.equal(settings({ model: 'sonnet' }).command.at(-1), 'sonnet');
  assert.equal(settings({ model: false }).command, null); assert.deepEqual(settings({ model: false, command: ['x'] }).command, ['x']);
  assert.equal(settings({ minutes: 0 }).minutes, 60000); assert.equal(settings({ minutes: 'soon' }).minutes, 600000); assert.equal(settings({ lines: 0 }).lines, 0);
});
