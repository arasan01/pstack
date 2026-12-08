import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const skill = resolve('skills/human-interface-design');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const media = /\.(?:apng|avif|gif|ico|jpe?g|png|webp|aac|flac|mp3|ogg|wav|m4v|mov|mp4|webm|otf|ttf|woff2?)$/i;

function relativeFile(path) {
  assert(typeof path === 'string' && !path.includes('\\') && !path.includes(':'), `Invalid path: ${path}`);
  assert(path.split('/').every((part) => part && part !== '..' && part !== '.'), `Expected a relative file: ${path}`);
  return path;
}

const { items: sourceItems } = json(join(skill, 'registry.json'));
const names = new Set(sourceItems.map(({ name }) => name));
assert.equal(names.size, sourceItems.length, 'Duplicate registry items');
const localItems = new Set([...names].map(name => `./${relativeFile(name)}.json`));
for (const { name, registryDependencies = [], dependencies = [], devDependencies = [] } of sourceItems) {
  for (const ref of registryDependencies) {
    assert(localItems.has(ref), `${name} must reference a local registry item: ${ref}`);
  }
  assert(!dependencies.length && !devDependencies.length, `${name} must not install packages`);
}

const work = mkdtempSync(join(tmpdir(), 'studio-registry-'));
const registry = join(work, 'registry');

try {
  execFileSync('shadcn', ['build', '--cwd', skill, '--output', registry], { stdio: 'inherit' });
  const { items } = json(join(registry, 'registry.json'));
  assert.deepEqual(items.map(({ name }) => name).sort(), [...names].sort());
  const textTargets = new Set();
  const definitions = new Map();
  for (const { name } of items) {
    const item = json(join(registry, `${relativeFile(name)}.json`));
    definitions.set(name, item);
    assert.equal(item.type, 'registry:item', name);
    assert(!Object.hasOwn(item.meta ?? {}, 'assets'), `Keep ${name}'s assets out of shadcn metadata`);
    for (const { path, target, type, content } of item.files) {
      relativeFile(path);
      relativeFile(target);
      assert.equal(type, 'registry:file', `${name}: ${path}`);
      assert(!media.test(path) && !media.test(target) && path !== 'studio-assets.json', `Media in shadcn: ${name}: ${path}`);
      const original = readFileSync(join(skill, path));
      assert(!/data:(?:image\/(?!svg\+xml)|audio\/|video\/|font\/)[\w.+-]+;base64,[\w+/=]{512}/i.test(content), `Embedded media in shadcn: ${name}: ${path}`);
      assert(!original.includes(0) && original.equals(Buffer.from(content, 'utf8')), `Not lossless UTF-8: ${name}: ${path}`);
      textTargets.add(target);
    }
  }
  const launcher = readFileSync(join(skill, 'designbook/examples/index.html'), 'utf8');
  const launcherItems = [...launcher.matchAll(/href="#app=([\w-]+)"\s+data-entry="([^"]+)"/g)];
  const examples = [...definitions.values()].filter(({ meta }) => meta?.kind === 'example');
  assert(launcherItems.length > 0, 'No apps found in the Studio launcher');
  assert.deepEqual(examples.map(({ name }) => name).sort(), launcherItems.map(([, name]) => name).sort());
  assert.deepEqual(definitions.get('interface-studio')?.registryDependencies?.sort(), examples.map(({ name }) => `./${name}.json`).sort());
  for (const [, name, entry] of launcherItems) {
    const item = definitions.get(name);
    assert.equal(item.meta.entry, `studio/designbook/examples/${entry}`, `Wrong Studio example entry: ${name}`);
    assert(item.files.some(file => file.target === item.meta.entry), `Entry is not installed: ${name}`);
    assert(item.meta.components?.length, `No component items: ${name}`);
    for (const [kind, ids] of [['component', item.meta.components], ['source-module', item.meta.sourceModules ?? []]]) {
      for (const id of ids) {
        const part = definitions.get(id);
        assert.equal(part?.meta?.kind, kind, `Missing ${kind}: ${id}`);
        assert.equal(part.meta.example, name, `Wrong owning example for ${id}`);
        assert.equal(part.meta.reference, item.meta.entry, `Broken reference for ${id}`);
        assert.deepEqual(part.registryDependencies, [`./${name}.json`], `Missing preview dependency for ${id}`);
        assert(part.meta.source.length, `No source listed for ${id}`);
        for (const location of part.meta.source) {
          const path = location.split(/[:#]/, 1)[0];
          assert([...part.files, ...item.files].some(file => file.path === path), `Missing source ${location} for ${id}`);
        }
      }
    }
  }
  for (const name of ['studio-window', 'studio-mobile-home', 'scrollable-tab-rail', 'navigation-rail']) {
    assert(definitions.has(name), `Missing shared Studio item: ${name}`);
  }

  const assets = json(join(skill, 'studio-assets.json'));
  const guide = readFileSync(join(skill, 'library/README.md'), 'utf8');
  const copy = guide.match(/<!-- The local registry check exercises this copy procedure\. -->\s*```sh\n([\s\S]*?)\n```/);
  assert(copy, 'Missing documented asset copy procedure');
  for (const name of ['editor-workspace-navigation-and-tabs', 'scrollable-tab-rail', 'navigation-rail']) {
    const project = mkdtempSync(join(work, 'part-'));
    execFileSync('shadcn', ['add', `${name}.json`, '--cwd', project, '--yes'], { cwd: registry, stdio: 'inherit' });
    const item = definitions.get(name);
    const original = definitions.get(item.meta.example);
    for (const { target, content } of [...item.files, ...(original?.files ?? [])]) {
      assert.equal(readFileSync(join(project, target), 'utf8'), content, `Incorrect ${name} source: ${target}`);
    }
  }
  const installed = new Set();
  for (const [name, files] of Object.entries(assets)) {
    assert(names.has(name), `Asset list has no registry item: ${name}`);
    assert(Array.isArray(files) && files.length, `Empty asset list for ${name}`);
    const project = mkdtempSync(join(work, 'install-'));
    const itemFile = join(registry, `${name}.json`);
    execFileSync('shadcn', ['add', itemFile, '--cwd', project, '--yes'], { cwd: registry, stdio: 'inherit' });
    for (const file of json(itemFile).files) {
      assert(existsSync(join(project, file.target)), `shadcn did not install ${name}: ${file.target}`);
    }
    const targets = new Set();
    for (const { path, target } of files) {
      relativeFile(path);
      assert.equal(target, `studio/${path}`, `${name} must preserve the original asset layout`);
      assert(!textTargets.has(target) && !existsSync(join(project, target)), `shadcn installed an asset: ${target}`);
      assert(!targets.has(target), `Duplicate asset: ${name}: ${target}`);
      targets.add(target);
    }
    execFileSync('sh', ['-eu', '-c', copy[1]], { stdio: 'inherit', env: { ...process.env, item: name, skill, project } });
    for (const { path, target } of files) {
      assert(readFileSync(join(project, target)).equals(readFileSync(join(skill, path))), `Asset differs: ${name}: ${target}`);
      installed.add(`${name}:${path}`);
    }
  }
  for (const [name, path] of [
    ['file-bay', 'designbook/examples/file-bay/full-app/assets/project.wav'],
    ['file-bay', 'designbook/examples/file-bay/full-app/assets/delivery.wav'],
    ['subtitle-fit', 'designbook/examples/studio/media/subtitle-fit-sequence.mp4'],
    ['interface-studio', 'designbook/examples/studio/fonts/dm-sans.woff'],
  ]) {
    assert(installed.has(`${name}:${path}`), `Missing example asset: ${name}: ${path}`);
  }
  console.log(`Checked ${names.size} shadcn items and ${installed.size} local asset placements.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
