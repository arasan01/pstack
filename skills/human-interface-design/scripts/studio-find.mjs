import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const usage = 'Usage: node studio-find.mjs <search words...> [--json] [--kind=example|component|primitive|block|shell|source-module]';
const add = fileURLToPath(new URL('studio-add.mjs', import.meta.url));
const quote = value => /^[\w./-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`;
const words = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const kindOf = ({ meta }) => meta.kind ?? (meta.entry ? 'block' : 'primitive');

function rank({ name, title, description, meta }, terms) {
  const labels = words(`${title} ${name}`);
  const details = words(`${description} ${meta.host ?? ''}`);
  let matched = 0;
  let weight = 0;
  for (const term of terms) {
    const prefix = word => term.length >= 3 && word.startsWith(term);
    if (labels.includes(term)) weight += 4;
    else if (details.includes(term)) weight += 3;
    else if (labels.some(prefix)) weight += 2;
    else if (details.some(prefix)) weight++;
    else continue;
    matched++;
  }
  return { matched, weight };
}

function search(items, query, terms, kind) {
  const byName = new Map(items.map(item => [item.name, { item, ...rank(item, terms) }]));
  const results = [];
  for (const candidate of byName.values()) {
    const { item } = candidate;
    const { name, title, meta } = item;
    if (kind && kindOf(item) !== kind) continue;
    const exact = name === query;
    if (!kind && !exact && meta.kind === 'source-module') continue;
    let score = candidate;
    // A work area can expose an operation only in a component's description.
    for (const id of meta.components ?? []) {
      const part = byName.get(id);
      if (part.matched > score.matched || (score !== candidate && part.matched === score.matched && part.weight > score.weight)) {
        score = part;
      }
    }
    if (!score.matched) continue;
    const via = score !== candidate ? score.item : undefined;
    // Some module files are registered as components. Prefer working operations.
    const indirect = via || name.includes('-module-');
    const priority = exact ? 3 : title.toLowerCase() === query ? 2 : indirect ? 0 : 1;
    results.push({ item, via, priority, matched: score.matched, weight: score.weight });
  }
  results.sort((a, b) => b.matched - a.matched || b.priority - a.priority || b.weight - a.weight);
  return results.slice(0, 5).filter(result => result.matched === results[0].matched).map(({ item, via }) => {
    const { name, title, description, meta } = item;
    return {
      id: name, kind: kindOf(item), title, description, host: meta.host,
      entry: meta.entry, reference: meta.reference, source: meta.source,
      via: via?.name, operation: via?.description,
      command: `node ${quote(add)} ${quote(name)} ./mockup`,
    };
  });
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { json: { type: 'boolean' }, kind: { type: 'string' }, help: { type: 'boolean' } },
  });
  if (values.help) return console.log(usage);
  const query = positionals.join(' ').trim().toLowerCase();
  const terms = [...new Set(words(query))].filter(term => !['a', 'an', 'the', 'and', 'or', 'with', 'to', 'on', 'in'].includes(term));
  if (!terms.length) throw new Error(usage);
  const { items } = JSON.parse(readFileSync(new URL('../registry.json', import.meta.url), 'utf8'));
  if (values.kind !== undefined && !items.some(item => kindOf(item) === values.kind)) {
    throw new Error(`Unknown kind: ${values.kind}\n${usage}`);
  }
  const matches = search(items, query, terms, values.kind);
  if (values.json) return console.log(JSON.stringify(matches, null, 2));
  if (!matches.length) return console.log('No matching Studio items. Try another operation or omit --kind.');
  for (const match of matches) {
    console.log(`${match.id} [${match.kind}] ${match.title}${match.host ? ` (${match.host})` : ''}`);
    console.log(`  ${match.description}`);
    if (match.via) console.log(`  ${match.via}: ${match.operation}`);
    if (match.entry) console.log(`  Entry: ${match.entry}`);
    if (match.reference) console.log(`  Reference: ${match.reference}`);
    if (match.source) console.log(`  Skill source: ${match.source.join(', ')}`);
    console.log(`  ${match.command}\n`);
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
