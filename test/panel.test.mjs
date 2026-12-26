// The panel, menu and dialog against a real folder: real sh, git and (on macOS) Quick Look.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { world } from 'herdr';
import { find, text, walk } from './stubs/element.mjs';
import Explorer from '../explorer/mods/explorer/main.js';
import * as host from '../explorer/mods/explorer/host.js';
import { w } from '../explorer/mods/explorer/text.js';

const cx = { notify() {}, stop_propagation() {}, sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 5))), spawn: (fn) => { fn(cx); }, timer: { every() {}, after() {} }, focus_handle: () => ({ focus() {} }), write_to_clipboard: (t) => { world.clip = t; } };
const until = async (what, ok) => { for (let i = 0; i < 400; i++) { const v = await ok(); if (v) return v; await new Promise((r) => setTimeout(r, 25)); } assert.fail(`never happened: ${what}`); };
let tmp, repo;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

before(() => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'explorer-'))); repo = path.join(tmp, "it's a 仓库");
  world.appHome = path.join(tmp, 'app');
  const put = (p, data) => { fs.mkdirSync(path.dirname(path.join(repo, p)), { recursive: true }); fs.writeFileSync(path.join(repo, p), data); };
  put('src/a.js', 'let a = 1;\n'); put('src/deep/b.js', 'b\n'); put('README.md', '# Hello\n'); put('图 片.png', PNG); put('.gitignore', 'node_modules\n'); put('node_modules/x/i.js', '1'); put('-n', 'dash'); put('data.txt', 'a\0b');
  const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a]);
  git('init', '-q'); git('add', '.'); git('commit', '-qm', 'x');
  put('src/a.js', 'let a = 2;\n'); put('new/one.txt', '1');
  world.cwd = repo; world.props = { bare: true, lang: 'en' };
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const panel = async () => { const v = new Explorer(); v.init({}, cx); await until('git marks', () => v.part.place.git); return v; };
const row = (v, name) => find(v.render(cx), `x-${name}`);

test('the tree: folders first, ignored faded, changes marked, folders open and are remembered', async () => {
  const v = await panel();
  assert.deepEqual(v.part.visible().map((r) => r.name), ['new', 'node_modules', 'src', '-n', '.gitignore', 'data.txt', 'README.md', '图 片.png']);
  assert.ok(v.part.visible().find((r) => r.name === 'node_modules').faded);
  assert.match(text(row(v, 'new')), /A/);
  v.part.press('src', cx);
  await until('src opened', () => row(v, 'src/a.js'));
  assert.match(text(row(v, 'src/a.js')), /M/);
  v.part.place = null;
  await until('reopened as it was', () => row(v, 'src/a.js'));
});

test('a fixed language: the search box stays the one on screen, and a preview tab keeps the language', async () => {
  const later = [], own = { ...cx, spawn: (fn) => { fn(own); }, timer: { every() {}, after: (_ms, fn) => later.push(fn) } };
  const v = new Explorer(); v.init({}, own); const first = v.part.input; let released = 0; first.release = () => { released++; };
  await until('git marks', () => v.part.place.git);
  assert.equal(v.part.input, first); assert.equal(w('rename'), 'Rename…');
  const props = world.props;
  world.props = { part: 'file', path: path.join(repo, 'README.md') };
  const tab = new Explorer(); tab.init({}, cx); await new Promise((r) => setTimeout(r, 150)); tab.close();
  assert.equal(w('rename'), 'Rename…');
  world.props = { ...props, lang: 'zh' };
  const zh = new Explorer(); zh.init({}, own); assert.equal(zh.part.input.options?.placeholder ?? '搜索文件', '搜索文件'); assert.notEqual(w('rename'), 'Rename…');
  // Another language found later: the old box is let go only after a redraw.
  zh.part.placeholder = 'Search files'; const old = zh.part.input; old.release = () => { released++; }; zh.part.makeInput(own);
  assert.notEqual(zh.part.input, old); assert.equal(released, 0); later.forEach((fn) => fn()); assert.equal(released, 1);
  world.props = props; host.fixLanguage('en');
});

test('previews: code, Markdown, a picture, a binary, a file that went away', async () => {
  const v = await panel(), kinds = async (name) => { v.part.activate(name, cx); await until(name, () => v.part.preview.data); return v.part.preview.data; };
  assert.equal((await kinds('-n')).text, 'dash');
  assert.equal((await kinds('README.md')).kind, 'markdown');
  assert.ok([...walk(v.render(cx))].some((n) => n.kind === 'markdown'));
  const shot = await kinds('图 片.png');
  assert.equal(shot.kind, 'image'); assert.ok(fs.existsSync(path.join(world.appHome, shot.src)));
  if (process.platform === 'darwin') assert.deepEqual([shot.width, shot.height], [1, 1]);
  assert.equal((await kinds('data.txt')).kind, 'info');
  fs.writeFileSync(path.join(repo, 'brief.txt'), 'x'); v.part.look(cx); await until('listed', () => row(v, 'brief.txt'));
  fs.rmSync(path.join(repo, 'brief.txt'));
  assert.equal((await kinds('brief.txt')).gone, true);
});

test('documents and video become pictures', { skip: process.platform !== 'darwin' }, async () => {
  execFileSync('textutil', ['-convert', 'docx', path.join(repo, 'README.md'), '-output', path.join(repo, 'x.docx')]);
  execFileSync('sips', ['-s', 'format', 'heic', path.join(repo, '图 片.png'), '--out', path.join(repo, 'x.heic')], { stdio: 'ignore' });
  const [doc, heic] = await Promise.all(['x.docx', 'x.heic'].map((n) => host.preview(path.join(repo, n), null)));
  assert.equal(doc.kind, 'image'); assert.ok(doc.height > 100); assert.equal(heic.kind, 'image');
  fs.rmSync(path.join(repo, 'x.docx')); fs.rmSync(path.join(repo, 'x.heic'));
});

test('a sideways photo is measured the way it is drawn', { skip: process.platform !== 'darwin' }, async () => {
  const flat = path.join(tmp, 'flat.jpg'), photo = path.join(tmp, 'photo.jpg');
  execFileSync('sips', ['-s', 'format', 'jpeg', '-z', '50', '80', path.join(repo, '图 片.png'), '--out', flat], { stdio: 'ignore' });
  const jpeg = fs.readFileSync(flat), exif = Buffer.from('457869660000' + '4d4d002a00000008' + '0001' + '0112000300000001' + '00060000' + '00000000', 'hex');
  const length = Buffer.alloc(2); length.writeUInt16BE(exif.length + 2);
  fs.writeFileSync(photo, Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), length, exif, jpeg.subarray(2)]));
  const [a, b] = await Promise.all([flat, photo].map((p) => host.preview(p, null)));
  assert.deepEqual([a.width, a.height, b.width, b.height], [80, 50, 50, 80]);
});

test('search finds tracked and new files, not ignored ones', async () => {
  const v = await panel(), type = async (q) => { v.part.input.set_value(q); v.part.find(cx); await until(q, () => v.part.hits); const h = v.part.hits; return h.map((r) => r.path); };
  assert.deepEqual(await type('one'), ['new/one.txt']);
  v.part.hits = null; assert.equal((await type('i.js'))[0], '\0none');
  v.render(cx); v.part.key({ key: 'escape' }, cx); assert.equal(v.part.hits, null);
});

test('the menu acts on the row, and only offers what works there', async () => {
  const v = await panel(); world.overlays.length = 0;
  find(v.render(cx), 'explorer-rows').handlers.on_item_secondary_click('README.md', {}, cx);
  world.props = { ...world.overlays[0].props, overlay: 'o1' };
  const menu = new Explorer(); menu.init({}, cx);
  const drawn = text(menu.render(cx));
  for (const label of ['Copy path', 'Rename…', 'Move to Trash', 'Open terminal here']) assert.ok(drawn.includes(label), label);
  const at = menu.part.list.findIndex((i) => i?.[1] === 'Copy path');
  find(menu.render(cx), `mi-${at}`).handlers.on_click({}, cx);
  assert.equal(world.clip, path.join(repo, 'README.md')); assert.ok(world.closed.includes('o1'));
  world.props = { ...world.props, on: 'mm' };
  const far = new Explorer(); far.init({}, cx);
  assert.ok(!/Trash|Finder|default app/.test(text(far.render(cx))));
  world.props = { bare: true, lang: 'en' };
});

test('renaming keeps other files safe', async () => {
  const p = path.join(repo, 'src/a.js');
  assert.match(await host.rename(p, 'deep', null), /taken/); assert.match(await host.rename(p, 'x/y', null), /can't/);
  assert.equal(await host.rename(p, 'c.js', null), null); assert.ok(fs.existsSync(path.join(repo, 'src/c.js')));
  assert.equal(await host.rename(path.join(repo, 'src/c.js'), 'C.js', null), null); assert.ok(fs.readdirSync(path.join(repo, 'src')).includes('C.js'));
});

test('a change on disk shows up by itself', async () => {
  const v = await panel(); fs.writeFileSync(path.join(repo, 'later.txt'), 'x');
  v.part.place.looked = 0; world.watches.at(-1).fire([path.join(repo, 'later.txt')]);
  await until('later.txt', () => row(v, 'later.txt'));
});
