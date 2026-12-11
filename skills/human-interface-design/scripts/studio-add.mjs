import { execFileSync } from 'node:child_process';
import { constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Socket } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const skill = dirname(dirname(fileURLToPath(import.meta.url)));
const preview = 'studio/library/workspace/host/preview.html';
const cli = 'shadcn@4.24.1';
const stat = path => lstatSync(path, { throwIfNoEntry: false });

function checkDirectory(path, checked) {
  if (checked.has(path)) return;
  const parent = dirname(path);
  if (parent !== path) checkDirectory(parent, checked);
  const existing = stat(path);
  if (existing && !existing.isDirectory()) throw new Error(`Not a directory or is a symlink: ${path}`);
  checked.add(path);
}

function plan(name) {
  const json = file => JSON.parse(readFileSync(join(skill, file), 'utf8'));
  const registry = json('registry.json');
  const assets = json('studio-assets.json');
  const items = new Map();
  for (const item of registry.items) {
    if (typeof item.name !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.name) || items.has(item.name)) {
      throw new Error(`Invalid or duplicate registry name: ${item.name}`);
    }
    items.set(item.name, item);
  }
  const item = items.get(name);
  if (!item) throw new Error(`Unknown Studio item: ${name}. Find an exact ID with node scripts/studio-find.mjs <words>.`);
  const owner = item.meta?.example ? items.get(item.meta.example) : item;
  const desktop = owner?.meta?.kind === 'example' && owner.meta.host === 'desktop';
  const roots = desktop ? [name, 'studio-window'] : [name];
  const selected = new Map();
  const visiting = new Set();
  const files = new Map();
  const directories = new Set([skill]);

  function include({ path, target, type }, media) {
    if (typeof path !== 'string' || !/^(designbook|library)\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/.test(path) || target !== `studio/${path}`) {
      throw new Error(`Invalid Studio path: ${path} -> ${target}`);
    }
    if (!media && type !== 'registry:file') throw new Error(`Not a registry:file: ${path}`);
    const previous = files.get(target);
    if (previous) {
      if (previous.media !== media) throw new Error(`Asset also listed as source: ${path}`);
      return;
    }
    const source = join(skill, path);
    checkDirectory(dirname(source), directories);
    if (!stat(source)?.isFile()) throw new Error(`Missing file or symlink: ${source}`);
    files.set(target, { path, source, media });
  }

  function visit(id) {
    if (selected.has(id)) return;
    if (visiting.has(id)) throw new Error(`Circular Studio dependency: ${id}`);
    visiting.add(id);
    const part = items.get(id);
    if (!part || part.type !== 'registry:item') throw new Error(`Missing registry:item: ${id}`);
    const { registryDependencies = [], dependencies = [], devDependencies = [] } = part;
    if (![dependencies, devDependencies].every(list => Array.isArray(list) && !list.length)) {
      throw new Error(`${id} must not install packages`);
    }
    if (!Array.isArray(registryDependencies)) throw new Error(`Invalid registry dependencies for ${id}`);
    for (const ref of registryDependencies) {
      const match = typeof ref === 'string' && /^\.\/([a-z0-9-]+)\.json$/.exec(ref);
      if (!match) throw new Error(`${id} requires a local registry dependency: ${ref}`);
      visit(match[1]);
    }
    for (const file of part.files) include(file, false);
    for (const file of assets[id] ?? []) include(file, true);
    visiting.delete(id);
    selected.set(id, part);
  }

  for (const id of roots) visit(id);
  const entry = item.meta?.entry ?? item.meta?.reference;
  if (entry && (!entry.endsWith('.html') || !files.has(entry))) throw new Error(`Invalid entry: ${entry}`);
  if (desktop && (!files.has(preview) || !files.has(owner.meta.entry))) throw new Error(`Missing desktop preview for ${name}`);
  return { registry, selected, roots, files, entry, desktop, owner, item };
}

function preflight(project, files) {
  // macOS exposes the system temporary directories through these two aliases.
  const directories = new Set(process.platform === 'darwin' ? ['/tmp', '/var'] : []);
  const pending = [];
  for (const [target, file] of files) {
    const destination = join(project, target);
    checkDirectory(dirname(destination), directories);
    const existing = stat(destination);
    if (!existing) pending.push({ file, destination });
    else if (!existing.isFile() || !readFileSync(file.source).equals(readFileSync(destination))) {
      throw new Error(`Conflict: ${destination}. Choose another destination to keep your changes.`);
    }
  }
  return pending;
}

function copy(source, destination) {
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination, constants.COPYFILE_EXCL);
}

function stage(work, { registry, selected, roots, files }) {
  const built = join(work, 'registry');
  const installed = join(work, 'installed');
  mkdirSync(installed);
  const items = Array.from(selected.values(), ({ name, type, registryDependencies, files }) => ({
    name, type, registryDependencies, files: files.map(({ path, target, type }) => ({ path, target, type })),
  }));
  writeFileSync(join(work, 'registry.json'), JSON.stringify({ name: registry.name, homepage: registry.homepage, items }));
  for (const { source, path, media } of files.values()) if (!media) copy(source, join(work, path));

  const env = {
    PATH: process.env.PATH, HOME: work, TMPDIR: work, CI: '1',
    npm_config_cache: process.env.npm_config_cache || process.env.NPM_CONFIG_CACHE || join(homedir(), '.npm'),
    npm_config_update_notifier: 'false',
    NODE_OPTIONS: `--import=${import.meta.url}?offline`,
  };
  function run(cwd, ...args) {
    execFileSync('npm', ['exec', '--offline', '--yes', '--ignore-scripts', '--no-audit', `--package=${cli}`, '--', 'shadcn', ...args], {
      cwd, env, stdio: ['ignore', 'ignore', 'inherit'],
    });
  }
  try {
    run(work, 'build', '--output', built);
    run(built, 'add', ...roots.map(id => `./${id}.json`), '--cwd', installed, '--yes');
  } catch (error) {
    throw new Error(`${error.message}\nRequires cached ${cli}. Omit --shadcn to copy directly.`, { cause: error });
  }
  for (const [target, file] of files) {
    if (file.media) continue;
    const staged = join(installed, target);
    if (!readFileSync(file.source).equals(readFileSync(staged))) throw new Error(`${cli} changed ${target}`);
    file.source = staged;
  }
}

function add([name, destination, ...options]) {
  if (!name || !destination || destination.startsWith('--') || options.length > 1 || options.length && options[0] !== '--shadcn') {
    throw new Error('Usage: node studio-add.mjs <exact-item-name> <destination> [--shadcn]');
  }
  const project = resolve(destination);
  const installation = plan(name);
  const { files, entry, desktop, owner, item } = installation;
  const pending = preflight(project, files);
  const work = options.length && pending.length ? mkdtempSync(join(tmpdir(), 'studio-add-')) : null;
  try {
    if (work) stage(work, installation);
    for (const { file, destination } of pending) copy(file.source, destination);
  } finally {
    if (work) rmSync(work, { recursive: true, force: true });
  }
  console.log(`${name}: ${pending.length} copied, ${files.size - pending.length} unchanged in ${join(project, 'studio')}`);
  if (desktop) {
    const url = pathToFileURL(join(project, preview));
    url.hash = new URLSearchParams({ app: owner.name, entry: owner.meta.entry, title: owner.title });
    console.log(`Studio: ${url.href}`);
  }
  if (entry) console.log(`Standalone: ${pathToFileURL(join(project, entry)).href}`);
  if (!entry || item.meta?.reference) for (const { target } of item.files) console.log(join(project, target));
}

// npm's offline flag only covers npm itself. Also stop Node HTTP clients in the CLI before DNS lookup.
if (new URL(import.meta.url).search === '?offline') {
  Socket.prototype.connect = () => { throw new Error('Network access is disabled for Studio installs'); };
} else {
  try {
    add(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
