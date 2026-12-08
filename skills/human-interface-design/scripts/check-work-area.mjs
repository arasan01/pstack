import { readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';

const [itemName, project, ...args] = process.argv.slice(2);
const entryOption = args[0]?.startsWith('--entry=') ? args.shift().slice(8) : undefined;

function fail(message) {
  throw new Error(message);
}

function styles(markup, entry) {
  const links = new Set();
  new HTMLRewriter().on('link[href]', {
    element(link) {
      if (!link.getAttribute('rel')?.toLowerCase().split(/\s+/).includes('stylesheet') || link.hasAttribute('disabled') || link.hasAttribute('media') && link.getAttribute('media').trim() !== 'all') return;
      const url = new URL(link.getAttribute('href'), `https://local.invalid/${entry}`);
      if (url.origin === 'https://local.invalid') links.add(decodeURIComponent(url.pathname.slice(1)));
    },
  }).transform(markup);
  return links;
}

function check() {
  if (!itemName || !project || !args.length) {
    fail('Usage: bun check-work-area.mjs <registry-item> <project-directory> [--entry=<installed-html-path>] <stylesheet-relative-to-entry> [...]');
  }
  const original = path => readFileSync(new URL(`../${path}`, import.meta.url));
  const { items } = JSON.parse(original('registry.json'));
  const item = items.find(entry => entry.name === itemName);
  if (!item) fail(`Unknown registry item: ${itemName}`);
  const owner = item.meta?.example ? items.find(entry => entry.name === item.meta.example) : item;
  const files = new Map([...owner.files, ...item.files].map(({ target, path }) => [target, path]));
  const entry = entryOption ?? item.meta?.reference ?? item.meta?.entry;
  if (!entry?.endsWith('.html') || !files.has(entry)) fail('Choose an HTML entry installed by the working item, not an empty shell or a primitive.');

  const dir = posix.dirname(entry);
  const installed = dest => {
    try {
      return readFileSync(resolve(project, dest));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      fail(`Missing ${dest}. Install the working item in the target project and adapt the installed entry in place.`);
    }
  };
  const originalStyles = styles(original(files.get(entry)).toString(), entry);
  const kept = args.map(arg => {
    const dest = posix.normalize(posix.join(dir, arg));
    if (!dest.startsWith(`${dir}/`) || !dest.endsWith('.css') || !files.has(dest) || !originalStyles.has(dest)) {
      fail(`${arg} is not a stylesheet linked by the original work area. Use a work-area stylesheet, not a shell or utility stylesheet.`);
    }
    return dest;
  });
  const actualStyles = styles(installed(entry).toString(), entry);
  for (const dest of kept) {
    if (!actualStyles.has(dest)) fail(`The adapted entry no longer links ${dest}. Restore the original stylesheet link.`);
    if (!installed(dest).equals(original(files.get(dest)))) fail(`${dest} differs from the installed original. Restore it and keep any necessary task-specific rules separate.`);
  }
  console.log(`${entry} keeps the original styles: ${kept.join(', ')}`);
}

try {
  check();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
