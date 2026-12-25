import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../explorer/mods/explorer/lib.js';

test('paths', () => {
  assert.equal(L.join('/', 'a'), '/a'); assert.equal(L.join('/r', ''), '/r');
  assert.equal(L.dirname('a'), ''); assert.equal(L.dirname('/a'), '/'); assert.equal(L.dirname('a/b/c'), 'a/b');
  assert.equal(L.extension('.gitignore'), ''); assert.equal(L.extension('a.TAR.GZ'), 'gz');
  assert.equal(L.stemLength('photo.final.png'), 11); assert.equal(L.stemLength('.env'), 4);
});
test('kinds and icons', () => {
  assert.equal(L.previewKind('/a/x.PNG'), 'image'); assert.equal(L.previewKind('x.heic'), 'thumb'); assert.equal(L.previewKind('x.pdf'), 'thumb');
  assert.equal(L.previewKind('README.md'), 'markdown'); assert.equal(L.previewKind('x.zip'), 'info'); assert.equal(L.previewKind('Makefile'), 'text');
  assert.equal(L.fileIcon('package-lock.json')[0], 'lock'); assert.equal(L.fileIcon('package.json')[0], 'braces'); assert.equal(L.fileIcon('.gitignore')[0], 'cog');
});
test('order: folders, then numbers by value', () => {
  const e = (name, dir = false) => ({ name, dir });
  assert.deepEqual([e('file10'), e('file2'), e('Beta', true), e('a'), e('alpha', true)].sort(L.compareEntries).map((x) => x.name), ['alpha', 'Beta', 'a', 'file2', 'file10']);
});
test('status', () => {
  const s = L.parseStatus(' M src/a/b.js\0?? new/\0D  gone.txt\0UU both.txt\0', '/r', '/r');
  assert.equal(s.mark('/r/src/a/b.js'), 'M'); assert.equal(s.mark('/r/new/deep/x'), 'A'); assert.equal(s.mark('/r/newer'), null);
  assert.equal(s.mark('/r/both.txt'), 'U'); assert.ok(s.changed('/r/src') && s.changed('/r/src/a')); assert.ok(!s.changed('/r/other'));
});
test('search ranks names over folders and needs every word', () => {
  const files = ['src/panel/index.js', 'src/panel.js', 'docs/panel-notes.md', 'src/other.js'];
  assert.deepEqual(L.search(files, 'panel'), ['src/panel.js', 'docs/panel-notes.md', 'src/panel/index.js']);
  assert.deepEqual(L.search(files, 'panel md'), ['docs/panel-notes.md']); assert.deepEqual(L.search(files, 'zzz'), []);
});
test('sizes and fitting', () => {
  assert.equal(L.formatSize(1536), '1.5 KB'); assert.equal(L.formatSize(0), '0 B'); assert.equal(L.formatSize(NaN), '');
  assert.deepEqual(L.fit(100, 50, 400, 400), { width: 100, height: 50 }); assert.deepEqual(L.fit(1000, 500, 200, 400), { width: 200, height: 100 });
});
