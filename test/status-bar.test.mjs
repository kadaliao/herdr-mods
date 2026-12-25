// The status bar: real readings of this computer, a made-up Linux one, and what gets drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { world } from 'herdr';
import { find, text, walk } from './stubs/element.mjs';
import StatusBar from '../status-bar/mods/status-bar/main.js';
import { SAMPLE } from '../status-bar/mods/status-bar/sample.js';
import { parse, speed, short, level, batteryIcon, fitting, room, widthOf } from '../status-bar/mods/status-bar/lib.js';
import { setLanguage } from '../status-bar/mods/status-bar/text.js';

const sample = (root = '', device = 'auto') => { const r = spawnSync('sh', ['-c', SAMPLE, 'x', device, '1', root], { encoding: 'utf8' }); assert.equal(r.stderr, ''); return parse(r.stdout); };

test('a real reading of this computer', { skip: process.platform !== 'darwin' }, () => {
  const s = sample();
  assert.ok(s.cpu.busy >= 0 && s.cpu.busy <= 100, `cpu ${s.cpu.busy}`);
  assert.equal(s.mem.total, os.totalmem());
  assert.ok(s.mem.percent > 5 && s.mem.percent < 100, `mem ${s.mem.percent}`);
  assert.ok([1, 2, 4].includes(s.mem.pressure));
  assert.equal(s.cores, os.cpus().length);
  assert.equal(sample('', 'lo0').net.device, 'lo0');
  assert.equal(sample('', 'nope0').net, undefined);
});

test('a Linux reading', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'status-')), put = (p, s) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), s); };
  put('proc/stat', 'cpu  100 0 50 800 50 0 0 0 0 0\ncpu0 1 1 1 1\n');
  put('proc/loadavg', '0.42 0.30 0.20 1/300 999\n'); put('proc/cpuinfo', 'processor\t: 0\nprocessor\t: 1\n');
  put('proc/meminfo', 'MemTotal:       16000000 kB\nMemFree:  1 kB\nMemAvailable:    4000000 kB\n');
  put('proc/net/route', 'Iface\tDestination\tGateway\tFlags\tRefCnt\tUse\tMetric\tMask\neth0\t0002A8C0\t0\t1\t0\t0\t0\t00FFFFFF\nwlan0\t00000000\t0102A8C0\t0003\t0\t0\t0\t00000000\n');
  put('proc/net/dev', 'Inter-|   Receive\n face |bytes\n  eth0: 5 0 0 0 0 0 0 0 6 0\n wlan0:1234567890123 9 0 0 0 0 0 0 987654321 0\n');
  put('sys/class/power_supply/BAT0/capacity', '57\n'); put('sys/class/power_supply/BAT0/status', 'Not charging\n');
  // The counters move on while the script waits.
  const later = spawnSync('sh', ['-c', `(sleep 0.4; echo 'cpu  130 0 70 840 60 0 0 0 0 0' > "$3/proc/stat") >/dev/null 2>&1 & ${SAMPLE}`, 'x', 'auto', '1', root], { encoding: 'utf8' });
  const s = parse(later.stdout);
  assert.equal(s.cpu.busy, 50); assert.equal(s.load, 0.42); assert.equal(s.cores, 2);
  assert.equal(s.mem.percent, 75); assert.equal(s.mem.total, 16000000 * 1024);
  assert.deepEqual(s.net, { device: 'wlan0', down: 1234567890123, up: 987654321 });
  assert.deepEqual(s.battery, { percent: 57, state: 'plugged', left: null });
  fs.rmSync(root, { recursive: true });
});

test('battery states as pmset words them', () => {
  const awkward = { "'AC Power'\n -InternalBattery-0 (id=1)\t100%; charged; 0:00 remaining present: true": ['plugged', null], "x\n -InternalBattery-0 (id=1)\t80%; AC attached; not charging present: true": ['plugged', null], "x\n -InternalBattery-0 (id=1)\t41%; charging; 1:12 remaining present: true": ['charging', '1:12'], "x\n -InternalBattery-0 (id=1)\t95%; finishing charge; (no estimate) present: true": ['charging', null], "x\n -InternalBattery-0 (id=1)\t9%; discharging; (no estimate) present: true": ['discharging', null], "Now drawing from 'AC Power'": undefined };
  const line = SAMPLE.split('\n').find((l) => l.includes('pmset')).replace('pmset -g batt', 'printf "%s\\n" "$1"');
  for (const [said, want] of Object.entries(awkward)) {
    const b = parse(execFileSync('sh', ['-c', line, 'x', said], { encoding: 'utf8' })).battery;
    assert.deepEqual(b && [b.state, b.left], want, said);
  }
});

test('speeds, short numbers, warnings', () => {
  const at = (device, down, up) => ({ device, down, up });
  assert.deepEqual(speed(at('en0', 0, 100), at('en0', 3000, 300), 2), { device: 'en0', down: 1500, up: 100 });
  assert.equal(speed(null, at('en0', 1, 1), 2), null); assert.equal(speed(at('en0', 1, 1), at('utun3', 9, 9), 2), null); assert.equal(speed(at('en0', 9, 9), at('en0', 1, 1), 2), null);
  assert.deepEqual([0, 512, 999, 9949, 9950, 84999, 999499, 999500, 1.2e6, 3e13].map((n) => short(n)), ['0B', '512B', '999B', '9.9K', '10K', '85K', '999K', '1.0M', '1.2M', '30T']);
  assert.equal(short(32 * 1024 ** 3, 1024), '32G');
  assert.deepEqual([[60, 1], [99, 1], [60, 2], [60, 4]].map(([percent, pressure]) => level('mem', { mem: { percent, pressure } })), [null, null, 'warn', 'bad']);
  assert.equal(level('mem', { mem: { percent: 96, pressure: 0 } }), 'bad');
  assert.deepEqual([[15, 'discharging'], [5, 'discharging'], [5, 'charging']].map(([percent, state]) => level('battery', { battery: { percent, state } })), ['warn', 'bad', null]);
  assert.deepEqual([[90, 'discharging'], [10, 'discharging'], [10, 'charging'], [100, 'plugged']].map(([percent, state]) => batteryIcon({ percent, state })), ['battery-full', 'battery-low', 'battery-charging', 'plug']);
});

const bar = { id: 'status-bar', type: 'block', size: { px: 316 }, content: { mod: 'status-bar' } };
const tree = (sidebar, more = {}) => ({ type: 'row', children: [{ id: 'sidebar', type: 'column', size: { px: 268 }, ...sidebar }, { id: 'work', type: 'column', children: [{ id: 'tabs-row', type: 'row', size: { px: 46 }, children: [{ id: 'tabs', type: 'block' }, { id: 'b', type: 'block', size: { px: 100 } }, { ...bar, ...more }] }, { id: 'body', type: 'row', children: [{ size: { px: 500 } }] }] }] });

test('what fits', () => {
  const all = ['net', 'cpu', 'mem', 'battery'];
  assert.deepEqual(fitting(all, widthOf(all)), all);
  assert.deepEqual(fitting(all, widthOf(all) - 1), ['cpu', 'mem', 'battery']);
  assert.deepEqual(fitting(all, 60), ['cpu']); assert.deepEqual(fitting(all, 60, { battery: 'bad' }), ['battery']); assert.deepEqual(fitting(all, 10), []);
  assert.equal(room(tree({}), 1280).left, 1280 - 268 - 100 - 420);
  assert.equal(room(tree({ hidden: true }), 1280).left, 1280 - 100 - 420);
  assert.equal(room(tree({}, { size: { weight: 1 } }), 1280), null); assert.equal(room({ type: 'column', children: [bar] }, 1280), null); assert.equal(room(null, 1280), null);
});

const LOW = { cpu: { busy: 95.4, user: 80, system: 15 }, load: 2.5, cores: 10, mem: { used: 20 * 1024 ** 3, total: 32 * 1024 ** 3, percent: 62.5, pressure: 1 }, net: {}, speed: { device: 'en0', down: 1.2e6, up: 85000 }, battery: { percent: 40, state: 'discharging', left: '1:20' } };
const draw = (now, props = {}, width = 1280) => {
  const cx = { notify() { cx.drawn = (cx.drawn ?? 0) + 1; }, spawn() {}, sleep: async () => {} };
  world.props = props; world.layout = tree({}); world.runs.length = 0; globalThis.window = { viewport_size: () => ({ width, height: 800 }) };
  const v = new StatusBar(); v.init({}, cx); v.now = now; v.size = { width: 316, height: 46 };
  return { v, cx, ui: v.render(cx) };
};

test('the bar: numbers, tooltips, its own width, colors', () => {
  setLanguage('zh');
  const { ui } = draw(LOW);
  assert.equal(text(ui).replace(/\s+/g, ' ').trim().replace(/ /g, ''), '1.2M85K95%63%40%');
  assert.deepEqual(world.runs, []);
  const said = [...walk(ui)].map((n) => n.tip ?? '').join('\n');
  for (const words of ['下载 1.2M/s，上传 85K/s（en0）', '处理器占用 95%（用户 80%，系统 15%），负载 2.5，10 核', '内存已用 20G，共 32G', '电池 40%，还能用 1:20']) assert.ok(said.includes(words), words);
  assert.ok(find(ui, 'status-cpu'));
  // Without a battery the block gets narrower; in a small window the least urgent goes.
  draw({ ...LOW, battery: undefined }); assert.deepEqual(world.runs, [{ name: 'layout.resize', args: { id: 'status-bar', px: 24 + widthOf(['net', 'cpu', 'mem']) } }]);
  const small = draw(LOW, {}, 1010).ui; assert.ok(!find(small, 'status-net')); assert.ok(find(small, 'status-battery') || find(small, 'status-mem') || find(small, 'status-cpu'));
  const picked = draw(LOW, { show: ['mem', 'cpu', 'nonsense', 'mem'] }); assert.deepEqual(picked.v.segments().map((s) => s.name), ['mem', 'cpu']);
  assert.equal(text(draw(null).ui).trim(), ''); assert.deepEqual(world.runs, []);
});

test('it redraws only when something on screen changed', () => {
  const { v, cx } = draw(LOW); v.draw(cx); assert.equal(cx.drawn, 1);
  v.now = { ...LOW, cpu: { ...LOW.cpu, busy: 95.1 } }; v.draw(cx); assert.equal(cx.drawn, 1);
  v.now = { ...LOW, cpu: { ...LOW.cpu, busy: 94.4 } }; v.draw(cx); assert.equal(cx.drawn, 2);
});

test('the installer puts it in the tab row, once', () => {
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'status-app-')), root = fileURLToPath(new URL('..', import.meta.url)), file = path.join(app, 'layouts/mine.json');
  fs.mkdirSync(path.join(app, 'mods')); fs.mkdirSync(path.join(app, 'layouts'));
  const install = () => execFileSync('sh', [path.join(root, 'install.sh'), 'status-bar', '--layout', 'mine'], { env: { HERDR_APP_HOME: app, HOME: app, PATH: '/usr/bin:/bin' }, stdio: 'pipe' });
  const row = () => JSON.parse(fs.readFileSync(file)).children[0];
  fs.writeFileSync(file, JSON.stringify({ type: 'column', children: [{ id: 'tabs', type: 'block', size: { px: 46 }, content: { mod: 'sheet-tabs' } }, { id: 'main', type: 'block' }] }));
  install(); install();
  assert.deepEqual([row().id, row().size, row().children.map((c) => c.id), row().children[0].size], ['tabs-row', { px: 46 }, ['tabs', 'status-bar'], undefined]);
  assert.ok(fs.existsSync(path.join(app, 'mods/status-bar/main.js')));
  fs.writeFileSync(file, JSON.stringify({ type: 'column', children: [{ id: 'tabs-row', type: 'row', children: [{ id: 'tabs', type: 'block' }, { id: 'bots-button', type: 'block' }] }] }));
  install();
  assert.deepEqual(row().children.map((c) => c.id), ['tabs', 'bots-button', 'status-bar']);
  fs.rmSync(app, { recursive: true });
});
