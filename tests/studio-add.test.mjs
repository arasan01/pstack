import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const skill = fileURLToPath(new URL('../skills/human-interface-design/', import.meta.url));
const script = 'scripts/studio-add.mjs';
const fileBay = 'studio/designbook/examples/file-bay/full-app';
const host = 'studio/library/workspace/host';

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'studio-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, 'draft #1');
  function add(name, source = skill, ...flags) {
    const { status, stdout, stderr } = spawnSync('node', [join(source, script), name, project, ...flags], { cwd: root, encoding: 'utf8' });
    assert.equal(status, 0, stderr);
    return stdout;
  }
  function reject(name, source = skill, ...flags) {
    const { status, stderr } = spawnSync('node', [join(source, script), name, project, ...flags], { cwd: root, encoding: 'utf8' });
    assert.equal(status, 1, stderr);
    return stderr;
  }
  function original(target) {
    assert.ok(readFileSync(join(project, target)).equals(readFileSync(join(skill, target.slice('studio/'.length)))), target);
  }
  return { root, project, add, reject, original };
}

test('desktop app and parts install the original work area, media and a shared shell without rewriting identical files', t => {
  const { project, add, original } = workspace(t);
  const entry = `${fileBay}/index.html`;
  const preview = `${host}/preview.html`;
  const output = add('file-bay-folder-navigation-and-view-continuity');
  for (const path of [entry, `${fileBay}/app.js`, `${fileBay}/assets/project.wav`, `${fileBay}/assets/delivery.wav`, preview, `${host}/window.js`]) original(path);
  for (const file of ['dusk.webp', 'appearance.css', 'appearance.js', 'app-appearance.js']) {
    original(`studio/designbook/examples/studio/${file}`);
  }
  const url = pathToFileURL(join(project, preview));
  url.hash = new URLSearchParams({ app: 'file-bay', entry, title: 'File Manager' });
  assert.ok(output.includes(url.href));
  assert.ok(output.includes(pathToFileURL(join(project, entry)).href));
  assert.match(add('file-bay'), /0 copied,/);
  assert.match(add('file-bay-transfer-conflict-and-undo'), /0 copied,/);
});

test('a handheld app and a standalone block open directly without an extra desktop shell', t => {
  const { project, add, original } = workspace(t);
  for (const [name, entry] of [['pick-face', 'studio/designbook/examples/pick-face/experience/index.html'], ['paper-proof', `${host}/index.html`]]) {
    const output = add(name);
    assert.ok(output.includes(pathToFileURL(join(project, entry)).href));
    original(entry);
    assert.ok(!existsSync(join(project, host, 'preview.html')));
  }
});

test('a shared component installs only its source files and leaves the project manifest intact', t => {
  const { project, add, original } = workspace(t);
  mkdirSync(project);
  writeFileSync(join(project, 'package.json'), '{}');
  const output = add('scrollable-tab-rail');
  assert.ok(!output.includes('file://'));
  const folder = 'studio/library/workspace';
  assert.deepEqual(readdirSync(join(project, folder)).sort(), ['tabs.css', 'tabs.js']);
  for (const file of ['tabs.css', 'tabs.js']) original(`${folder}/${file}`);
  assert.equal(readFileSync(join(project, 'package.json'), 'utf8'), '{}');
});

test('a late media conflict prevents even the first source being written', t => {
  const { project, reject } = workspace(t);
  const asset = join(project, fileBay, 'assets/project.wav');
  mkdirSync(dirname(asset), { recursive: true });
  writeFileSync(asset, 'local recording');
  assert.match(reject('file-bay'), /Conflict: .*project\.wav/);
  assert.equal(readFileSync(asset, 'utf8'), 'local recording');
  assert.deepEqual(readdirSync(join(project, fileBay)), ['assets']);
  assert.ok(!existsSync(join(project, 'studio/library')));
});

test('directory links and dangling file links cannot redirect a copy', t => {
  const { root, project, reject } = workspace(t);
  const folder = join(project, 'studio/library/workspace');
  const outside = join(root, 'outside');
  mkdirSync(outside);
  mkdirSync(dirname(folder), { recursive: true });
  symlinkSync(outside, folder, 'dir');
  assert.match(reject('scrollable-tab-rail'), /symlink/);
  assert.deepEqual(readdirSync(outside), []);
  unlinkSync(folder);
  mkdirSync(folder);
  symlinkSync(join(outside, 'missing'), join(folder, 'tabs.js'));
  assert.match(reject('scrollable-tab-rail'), /Conflict/);
  assert.deepEqual(readdirSync(folder), ['tabs.js']);
});

test('a nested dependency contributes its media exactly once, even if the root lists it too', t => {
  const { root, project, add } = workspace(t);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(join(skill, script), join(root, script));
  const path = 'library/clip.wav';
  const target = `studio/${path}`;
  const bytes = Buffer.from([0, 255, 128, 42]);
  mkdirSync(join(root, 'library'));
  writeFileSync(join(root, path), bytes);
  writeFileSync(join(root, 'library/second.wav'), bytes);
  const items = ['part', 'panel', 'app'].map((name, i, names) => ({
    name, type: 'registry:item', files: [], registryDependencies: i < 2 ? [`./${names[i + 1]}.json`] : [],
  }));
  writeFileSync(join(root, 'registry.json'), JSON.stringify({ items }));
  writeFileSync(join(root, 'studio-assets.json'), JSON.stringify({
    part: [{ path, target }],
    app: [{ path, target }, { path: 'library/second.wav', target: 'studio/library/second.wav' }],
  }));
  add('part', root);
  for (const file of [target, 'studio/library/second.wav']) assert.deepEqual(readFileSync(join(project, file)), bytes);
});

test('only exact local names, dependencies and safe targets reach the offline CLI', t => {
  const { root, project, reject } = workspace(t);
  assert.match(reject('../file-bay'), /Unknown Studio item/);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(join(skill, script), join(root, script));
  writeFileSync(join(root, 'studio-assets.json'), '{}');
  const part = { name: 'part', type: 'registry:item', files: [] };
  for (const [changes, message] of [
    [{ registryDependencies: ['https://example.invalid/a.json'] }, /local registry dependency/],
    [{ registryDependencies: ['./part.json'] }, /Circular/],
    [{ dependencies: ['other'] }, /must not install packages/],
    [{ files: [{ path: 'library/a.js', target: '../a.js', type: 'registry:file' }] }, /Invalid Studio path/],
  ]) {
    writeFileSync(join(root, 'registry.json'), JSON.stringify({ items: [{ ...part, ...changes }] }));
    assert.match(reject('part', root, '--shadcn'), message);
    assert.ok(!existsSync(project));
  }
});
