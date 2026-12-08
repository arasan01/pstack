import { expect, test } from 'bun:test';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { captureWorkArea, compareWorkArea } from '../skills/human-interface-design/scripts/work-area-render.mjs';

const skill = fileURLToPath(new URL('../skills/human-interface-design/', import.meta.url));

function withCopy(run) {
  const project = mkdtempSync(join(tmpdir(), 'studio-work-area-'));
  const relative = 'designbook/examples/type-proof/experience';
  const entry = join(project, 'studio', relative, 'index.html');
  const style = join(dirname(entry), 'views.css');
  try {
    mkdirSync(dirname(entry), { recursive: true });
    copyFileSync(join(skill, relative, 'index.html'), entry);
    copyFileSync(join(skill, relative, 'views.css'), style);
    const check = () => Bun.spawnSync([process.execPath, join(skill, 'scripts/check-work-area.mjs'),
      'type-proof', project, 'views.css']);
    run({ entry, style, check });
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
}

test('a task can change the working document without replacing the inherited styles', () => {
  withCopy(({ entry, check }) => {
    const original = readFileSync(entry, 'utf8');
    writeFileSync(entry, original.replace('<title>Type Proof</title>', '<title>Exhibit label proofs</title>'));
    expect(check().exitCode).toBe(0);
  });
});

test('leaving an unused original stylesheet on disk does not count as adapting the view', () => {
  withCopy(({ entry, check }) => {
    const original = readFileSync(entry, 'utf8');
    writeFileSync(entry, original.replace('href="views.css"', 'href="views.css" disabled'));
    const result = check();
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain('no longer links');
  });
});

test('reusing the original CSS filename does not hide a rewritten stylesheet', () => {
  withCopy(({ style, check }) => {
    writeFileSync(style, '.tp-paper { background: hotpink; }');
    const result = check();
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain('differs from the installed original');
  });
});

function captureControls(keep, controls) {
  const nodes = controls.map(({ ancestors, left = 10, top = 10, width = 100, workTop = 0 }) => {
    const box = { left, right: left + width, top, bottom: top + 20, width, height: 20 };
    return {
      parentElement: { closest: selector => ancestors.includes(selector) ? { getBoundingClientRect: () => ({left: 0, top: workTop}) } : null },
      getClientRects: () => [box],
      getBoundingClientRect: () => box,
    };
  });
  return runInNewContext(`(${captureWorkArea})([keep])`, {
    keep,
    document: {
      fonts: { ready: Promise.resolve() },
      querySelector: selector => selector === '.control' ? nodes[0] : null,
      querySelectorAll: selector => selector === '.control' ? nodes : [],
    },
    getComputedStyle: () => ({ visibility: 'visible', getPropertyValue: () => '' }),
    innerWidth: 800,
    innerHeight: 600,
    devicePixelRatio: 1,
  });
}

const controlSize = { selector: '.control', properties: ['box-width', 'box-height'] };
const inWorkArea = { ...controlSize, within: '#work' };

test('capture keeps the control in its named work area, not a visible match elsewhere', async () => {
  const before = await captureControls(inWorkArea, [
    { ancestors: ['#elsewhere'], width: 50 },
    { ancestors: ['.toolbar', '#work'] },
  ]);
  const sameWorkArea = await captureControls(inWorkArea, [{ ancestors: ['#work'] }]);
  expect(compareWorkArea(before, sameWorkArea)).toEqual([]);
});

test('a moved control cannot be replaced by an offscreen lookalike in the kept work area', async () => {
  const before = await captureControls(inWorkArea, [{ ancestors: ['#work'] }]);
  const moved = { ancestors: ['#elsewhere'] };
  await expect(captureControls(inWorkArea, [moved])).rejects.toThrow('within #work');
  await expect(captureControls(inWorkArea, [
    { ancestors: ['#work'], left: -1000 },
    moved,
  ])).rejects.toThrow('within #work');
  const after = await captureControls({ ...inWorkArea, within: '#elsewhere' }, [moved]);
  expect(() => compareWorkArea(before, after)).toThrow('within');
});

test('unscoped capture still compares rendered box geometry', async () => {
  const before = await captureControls(controlSize, [{ ancestors: [] }]);
  const after = await captureControls(controlSize, [{ ancestors: [], width: 100.126 }]);
  expect(compareWorkArea(before, after)).toEqual([
    { selector: '.control', property: 'box-width', before: '100px', after: '100.13px' },
  ]);
});

test('moving a work control inside its pane is visible even when its size and role stay the same', async () => {
  const keep = { ...inWorkArea, properties: ['box-top', 'box-left', 'box-height'] };
  const before = await captureControls(keep, [{ ancestors: ['#work'], top: 130, workTop: 100 }]);
  const sameLayout = await captureControls(keep, [{ ancestors: ['#work'], top: 170, workTop: 140 }]);
  expect(compareWorkArea(before, sameLayout)).toEqual([]);
  const newGapAboveControl = await captureControls(keep, [{ ancestors: ['#work'], left: 26, top: 210, workTop: 140 }]);
  expect(compareWorkArea(before, newGapAboveControl)).toEqual([
    { selector: '.control', property: 'box-top', before: '30px', after: '70px' },
    { selector: '.control', property: 'box-left', before: '10px', after: '26px' },
  ]);
});
