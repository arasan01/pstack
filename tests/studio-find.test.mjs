import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scripts = new URL('../skills/human-interface-design/scripts/', import.meta.url);
const find = fileURLToPath(new URL('studio-find.mjs', scripts));

function run(...args) {
  return spawnSync('node', [find, ...args], { cwd: import.meta.dirname, encoding: 'utf8' });
}

function search(...args) {
  const result = run('--json', ...args);
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(result.stdout);
}

test('media operations identify the editable part and the work area that contains it', () => {
  const [part] = search('Video', 'cue', 'waveform');
  expect(part.id).toBe('subtitle-fit-cue-editor-synchronized-with-media');
  expect(part.source.some(path => path.includes('/subtitle.js'))).toBe(true);
  const [area] = search('--kind=example', 'video cue waveform');
  expect(area.id).toBe('subtitle-fit');
  expect(area.entry).toBe(part.reference);
  expect(area.via).toBe(part.id);
  expect(area.operation).toContain('waveform');
});

test('focus movement on the keyboard finds a shared tab control, not just items named tabs', () => {
  const [tabs] = search('tabs', 'keyboard', 'focus');
  expect(tabs.id).toBe('scrollable-tab-rail');
  expect(tabs.source).toContain('library/workspace/tabs.js');
});

test('an exact navigation ID leads to a copy command for that part, not its owner', () => {
  const id = 'editor-workspace-navigation-and-tabs';
  const result = run(id);
  expect(result.status).toBe(0);
  expect(result.stdout.startsWith(`${id} [component]`)).toBe(true);
  expect(result.stdout).toContain('Reference: studio/designbook/examples/editor-workspace/index.html');
  expect(result.stdout).toContain('designbook/examples/editor-workspace/navigation.js');
  expect(result.stdout).toContain(`studio-add.mjs ${id} ./mockup`);
});

test('a broad query returns a short list restricted to the requested kind', () => {
  const matches = search('navigation', '--kind=component');
  expect(matches.length).toBeGreaterThan(1);
  expect(matches.length).toBeLessThanOrEqual(5);
  expect(matches.every(item => item.kind === 'component')).toBe(true);
});

test('unknown operations do not suggest unrelated installs, and invalid input gives usage', () => {
  expect(search('nonexistentoperation')).toEqual([]);
  expect(search('nonexistentoperation and nonexistentobject')).toEqual([]);
  expect(run('nonexistentoperation').stdout).toContain('No matching');
  for (const args of [[], ['  '], ['tabs', '--kind=unknown']]) {
    const result = run(...args);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Usage:');
    expect(result.stdout).toBe('');
  }
});
