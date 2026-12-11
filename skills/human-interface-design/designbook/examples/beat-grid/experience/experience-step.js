(() => {
  'use strict';

  const PAGE = 16;
  const RATES = [[4, '1/4'], [2, '1/8'], [1, '1/16'], [0.5, '1/32'], [0.25, '1/64']];
  const LENGTHS = [8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64];
  const DIRECTIONS = [['forward', 'Forward'], ['reverse', 'Reverse'], ['pingpong', 'Ping-Pong'], ['random', 'Random']];
  const MODES = {
    on: { label: 'On/Off', initial: false },
    velocity: { label: 'Velocity', menu: 'Velocity / Value', initial: 100, min: 1, max: 127, scale: 1.25 },
    repeat: { label: 'Repeat', menu: 'Note Repeat', initial: 1, min: 1, max: 16, scale: 0.15, unit: '×' },
    gate: { label: 'Gate', initial: 100, min: 1, max: 100, scale: 1, unit: '%' },
    tie: { label: 'Tie', initial: false, glyph: '◆' },
    note: { label: 'Note', initial: 0, min: -12, max: 12, scale: 0.2, unit: ' st' },
    octave: { label: 'Octave', initial: 0, min: -2, max: 8, scale: 0.1 },
    loop: { label: 'Loop' },
    chance: { label: 'Chance', initial: 100, min: 0, max: 100, scale: 1, unit: '%' },
    offset: { label: 'Offset', initial: 0, min: -50, max: 50, scale: 1, unit: '%' },
    rate: { label: 'Step Rate', list: RATES, scale: 0.08 },
    skip: { label: 'Skip', initial: false, glyph: '›' },
  };
  const SUB_MODES = Object.keys(MODES).filter(mode => mode !== 'on');
  const DEFAULT_SUBROWS = ['velocity', 'gate'];
  const KIT_ICONS = {
    kick: '<circle cx="12" cy="11" r="8"/><path d="M5 18 3 22m16-4 2 4m-9-7v6m-2 0h4"/>',
    hat: '<path d="M2.5 11.5Q6 8 12 8t9.5 3.5Q19 15 12 15t-9.5-3.5Zm1 3Q6 17 12 17t8.5-2.5M12 5v4m0 8v4m-3 1h6"/>',
    snare: '<ellipse cx="12" cy="8" rx="9" ry="3"/><path d="M3 8v8c1.8 4 16.2 4 18 0V8M3 14l4 4 4-6 4 6 4-5 2 2"/>',
    tom: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c1.5 4 14.5 4 16 0V6M4 15c2 4 14 4 16 0M8 10v4m8-4v4"/>',
    clap: '<path d="M5 13 3 9c0-1 1-2 2-1l4 5-1-9c0-1 2-2 2 0l2 6 1-7c0-1 2-1 2 1v6l3-5c1-1 2 0 2 1l-2 8c-1 5-3 7-7 7-3 0-5-3-6-8Z"/>',
    perc: '<path d="M4 9 18 3l3 8-14 6Zm3 8 2 4 8-3-1-4M9 7l3 8m1-10 3 8"/>',
  };
  const SPEAKER = '<path d="M2 7h3l4-3v9l-4-3H2zM11 6c2 1 2 4 0 5m2-7c3 2 3 6 0 8"/>';
  const INSPECT = '<rect x="1.5" y="3" width="13" height="10" rx="1.5"/><path d="M5.5 3v10m3-7h4m-4 3h4"/>';
  const BROWSER = '<rect x="1.5" y="3" width="13" height="10" rx="1.5"/><path d="M10.5 3v10m-7-7h4m-4 3h4"/>';
  const RECORD = '<circle cx="8" cy="8" r="5"/><circle cx="8" cy="8" r="2" fill="currentColor"/>';
  const PLAY_KEYS = 'asdfjkl;';
  const stateByRegion = new Map();
  let root;
  let toolbarRoot;
  let active = null;
  let app;
  let localActive = true;
  let activation = 0;
  let drag = null;
  let suppressClick = false;
  let clipboard = [];
  let openMenu = '';
  const playCells = new Map();
  let playPage = null;
  let playStep = null;
  let previewButton = null;
  let eventReadout = null;
  let lastAudition = null;

  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const svg = (path, viewBox = '0 0 16 16') => `<svg aria-hidden="true" viewBox="${viewBox}">${path}</svg>`;
  const insideEditor = element => root.contains(element) || toolbarRoot.contains(element);
  const attrs = values => Object.entries(values).filter(([, value]) => value != null && value !== false).map(([key, value]) => ` ${key}${value === true ? '' : `="${escape(value)}"`}`).join('');
  const button = (name, label, data = {}) => `<button type="button"${attrs({ 'data-do': name, ...data })}>${label}</button>`;
  const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;
  const list = (values, selected) => values.map(([value, label]) => option(value, label, value === selected)).join('');
  const select = (name, label, choices, value, data = {}) => `<select${attrs({ 'aria-label': label, title: label, 'data-do': name, ...data })}>${list(choices, value)}</select>`;
  const labeled = (label, control) => `<label><span>${label}</span>${control}</label>`;
  const namedButton = (name, text, label, data = {}) => button(name, text, { 'aria-label': label, title: label, ...data });
  const iconButton = (name, icon, label, pressed, className = '') => namedButton(name, svg(icon), label, { 'aria-pressed': String(pressed), class: `bs-icon ${className}`, 'data-focus': name });
  const menu = (label, choices) => `<details class="bs-menu"${openMenu === label ? ' open' : ''}><summary data-focus="${label}">${label}</summary><div class="bs-menu-content">${choices.join('')}</div></details>`;
  const rateName = rate => RATES.find(([value]) => value === rate)?.[1] ?? String(rate);
  const focusKey = ({ row, step, lane }) => `cell:${row}:${step}:${lane}`;
  const same = (a, b) => a?.row === b?.row && a?.step === b?.step;
  const rowsOf = pattern => pattern.rows;
  const rowAt = (pattern, id) => rowsOf(pattern).find(row => row.id === id);
  const visiblePage = step => Math.floor(step / PAGE);
  const stepValue = (pattern, row, step, mode) => row.steps[step]?.[mode] ?? (mode === 'rate' ? row.rate ?? pattern.rate : MODES[mode].initial);
  const textValue = (mode, value) => mode === 'rate' ? rateName(value) : `${value}${MODES[mode].unit ?? ''}`;
  const limited = (mode, value) => clamp(Math.round(value), MODES[mode].min, MODES[mode].max);
  const initialStep = () => ({ on: false, velocity: MODES.velocity.initial, gate: MODES.gate.initial });
  function resetValue(cell, mode) {
    if (mode === 'rate') delete cell.rate;
    else cell[mode] = MODES[mode].initial;
  }
  const modeOptions = modes => modes.map(mode => [mode, MODES[mode].menu ?? MODES[mode].label]);
  const isValueMode = mode => MODES[mode]?.min != null || Boolean(MODES[mode]?.list);
  const selectionHas = (view, cell) => view.selection.some(other => same(other, cell));
  const rowData = (row, lane) => ({ 'data-row': row.id, 'data-lane': lane });

  function viewFor(id) {
    let view = stateByRegion.get(id);
    if (!view) {
      view = {
        id, page: 0, mode: 'on', alternate: 'velocity', openRows: new Set(), subrows: new Map(), selection: [], target: null,
        row: null, inspector: null, draft: null, focus: '', caret: null, scroll: [0, 0], values: 'always', catch: false, mono: false, size: null, recording: false,
      };
      stateByRegion.set(id, view);
    }
    return view;
  }

  function subrows(view, rowId) { return view.subrows.get(rowId) ?? DEFAULT_SUBROWS; }
  function visibleSubrows(view, rowId) { return view.openRows.has(rowId) ? subrows(view, rowId) : []; }
  function laneMode(view, rowId, lane) { return lane === 'main' ? view.mode : subrows(view, rowId)[Number(lane)]; }
  function findFocus(key) {
    if (!key) return null;
    const selector = `[data-focus="${CSS.escape(key)}"]`;
    return root.querySelector(selector) ?? toolbarRoot.querySelector(selector);
  }
  function rememberCaret(view, field) {
    view.caret = [field.selectionStart, field.selectionEnd, field.selectionDirection];
  }

  function rememberScroll(view) {
    const scroll = root.querySelector('.bs-scroll');
    if (scroll) view.scroll = [scroll.scrollLeft, scroll.scrollTop];
  }

  function focus(key, scroll = false) {
    if (!localActive) return false;
    const target = findFocus(key);
    if (!target) return false;
    target.focus({ preventScroll: true });
    if (scroll) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }

  function writePattern(label, change) {
    const id = active.id;
    app.edit(label, project => {
      const pattern = app.regionById(id, project)?.pattern;
      if (pattern) change(pattern);
    });
  }

  function applyValues(pattern, changes, mono) {
    for (const { row: rowId, step, mode, value, activate } of changes) {
      const row = rowAt(pattern, rowId);
      const cell = row?.steps[step];
      if (!cell || step >= pattern.length) continue;
      cell[mode] = value;
      if (activate) cell.on = true;
      if (mono && cell.on && (activate || mode === 'on')) for (const other of rowsOf(pattern)) {
        if (other !== row && other.steps[step]) other.steps[step].on = false;
      }
    }
  }

  function assign(changes, label) {
    const pattern = app.pattern();
    const meaningful = changes.filter(change => {
      const row = rowAt(pattern, change.row);
      return row?.steps[change.step] && (stepValue(pattern, row, change.step, change.mode) !== change.value || (change.activate && !row.steps[change.step].on));
    });
    if (!meaningful.length) { app.render(); return; }
    const { mono } = active;
    writePattern(label, model => applyValues(model, meaningful, mono));
  }

  function clearCells(cells, all) {
    if (!cells.length) return;
    const mode = active.mode;
    if (!all && mode === 'loop') {
      const ids = new Set(cells.map(cell => cell.row));
      writePattern('Reset Row Loop', model => { for (const row of rowsOf(model)) if (ids.has(row.id)) { delete row.loopStart; delete row.loopEnd; } });
      return;
    }
    writePattern(all ? 'Clear Steps' : `Clear ${MODES[mode].label}`, model => {
      for (const { row, step } of cells) {
        const target = rowAt(model, row);
        if (!target?.steps[step] || step >= model.length) continue;
        if (all) target.steps[step] = initialStep();
        else resetValue(target.steps[step], mode);
      }
    });
  }

  function toolbar(view, pattern) {
    const canUse = view.selection.length > 0;
    const action = (name, text, disabled = false) => button(name, escape(text), { disabled });
    const [undo] = app.history();
    const [redo] = app.redoHistory();
    const patternEdit = menu('Edit', [
      action('undo', undo ? `Undo ${undo}` : 'Undo', !undo),
      action('redo', redo ? `Redo ${redo}` : 'Redo', !redo), action('undo-history', 'Undo History'), '<hr>',
      action('cut', 'Cut Steps', !canUse), action('copy', 'Copy Steps', !canUse),
      action('paste', 'Paste Steps', !clipboard.length || !canUse), action('repeat-step', 'Repeat Step', !canUse), action('select-visible', 'Select Active Steps on Page'),
    ]);
    const functions = menu('Functions', [
      action('clear-selected', 'Clear Selected Steps', !canUse), action('clear-row', 'Clear Row', !view.row),
      action('clear-current-mode', 'Clear Current Edit Mode'), action('clear-pattern', 'Clear Pattern'), '<hr>',
      action('transpose-down', 'Transpose −1 Semitone'), action('transpose-up', 'Transpose +1 Semitone'),
      action('duplicate-row', 'Duplicate Row', !view.row), action('delete-row', 'Delete Row', !view.row || rowsOf(pattern).length < 2),
    ]);
    const viewMenu = menu('View', [action('show-values', 'Always Display Values'), action('edit-values', 'Only When Editing Values'), action('hide-values', 'Never Display Values'), '<hr>', action('expand-rows', 'Show All Subrows'), action('collapse-rows', 'Hide All Subrows')]);
    const preview = app.audio.preview;
    const sounds = preview?.kind === 'region' && preview.id === view.id;
    return `<div class="bs-toolbar" aria-label="Step Sequencer tools">${patternEdit}${functions}${viewMenu}
      ${iconButton('inspector', INSPECT, 'Step Sequencer Inspector', Boolean(view.inspector))}${iconButton('browser', BROWSER, 'Pattern Browser', Boolean(app.ui.patternBrowser))}
      ${namedButton('mono', '⧖', 'Mono Mode', { 'aria-pressed': String(view.mono), 'data-focus': 'mono' })}
      <span class="bs-mode" aria-label="Edit mode">
        ${button('on-mode', 'On/Off', { 'aria-pressed': String(view.mode === 'on'), 'data-focus': 'on-mode' })}
        ${button('other-mode', escape(MODES[view.alternate].menu ?? MODES[view.alternate].label), { 'aria-pressed': String(view.mode !== 'on'), 'data-focus': 'other-mode' })}
        ${select('mode', 'Step edit mode', [['', 'Edit mode…'], ...modeOptions(SUB_MODES)], view.mode === 'on' ? '' : view.alternate, { 'data-focus': 'mode' })}
      </span><span class="bs-spacer"></span>
      ${iconButton('record-pattern', RECORD, 'Live Pattern Recording', view.recording, 'bs-record')}
      ${iconButton('preview', SPEAKER, 'Preview Pattern', sounds, 'bs-preview')}
      ${namedButton('catch', '↦', 'Catch Playhead', { 'aria-pressed': String(view.catch), 'data-focus': 'catch' })}
      ${select('zoom', 'Row height', [['', '↕ Auto'], ['30', '↕ Small'], ['42', '↕ Medium'], ['55', '↕ Large']], view.size ?? '', { 'data-focus': 'zoom' })}
    </div>`;
  }

  function availableVoices() {
    const voices = new Map();
    for (const region of app.project.regions) for (const row of region.pattern?.rows ?? []) {
      if (!voices.has(row.voice)) voices.set(row.voice, row);
    }
    return voices;
  }

  function overview(view, pattern, name) {
    const pages = [];
    for (let offset = 0; offset < pattern.length; offset += PAGE) {
      const page = visiblePage(offset);
      const map = rowsOf(pattern).map(row => `<span style="--bs-color:${escape(row.color)}">${Array.from({ length: PAGE }, (_, index) => `<i${offset + index < pattern.length && row.steps[offset + index]?.on ? ' class="is-on"' : ''}></i>`).join('')}</span>`).join('');
      pages.push(namedButton('page', map, `Page ${page + 1}, steps ${offset + 1}–${Math.min(offset + PAGE, pattern.length)}`, { class: 'bs-page', 'data-page': page, 'aria-current': String(view.page === page), 'data-focus': `page:${page}` }));
    }
    const otherLengths = LENGTHS.includes(pattern.length) ? LENGTHS : [...LENGTHS, pattern.length].sort((a, b) => a - b);
    const usedRows = new Set(rowsOf(pattern).map(row => row.name));
    const additions = Array.from(availableVoices().values(), row => [row.voice, row.name + (usedRows.has(row.name) ? ' (new row)' : '')]);
    return `<div class="bs-overview"><div class="bs-overview-actions">
      ${select('add-row', 'Add Row', [['', '+'], ...additions], '', { 'data-focus': 'add-row' })}
      ${select('pattern-rate', 'Pattern step rate', RATES, pattern.rate, { 'data-focus': 'pattern-rate' })}
      ${select('pattern-direction', 'Pattern playback mode', DIRECTIONS.map(([value, label], index) => [value, `${['→', '←', '↔', '⇄'][index]} ${label}`]), pattern.direction, { 'data-focus': 'pattern-direction', class: 'bs-pattern-dir' })}
      ${rowTools(null, view.mode, true)}
    </div><strong title="${escape(name)}">${escape(name)}</strong><div class="bs-pages" aria-label="Pattern pages">${pages.join('')}</div>
    ${select('pattern-length', 'Pattern length', otherLengths.map(length => [length, `${length} Steps`]), pattern.length, { 'data-focus': 'pattern-length' })}</div>`;
  }

  function rowTools(row, mode, overview = false, lane = 'main') {
    const data = row ? rowData(row, lane) : {};
    const rowControls = row && lane === 'main' ? `<span class="bs-pair">
      ${namedButton('mute', 'M', `Mute ${row.name}`, { ...data, 'aria-pressed': String(row.mute), class: 'bs-mute', 'data-focus': `mute:${row.id}` })}
      ${namedButton('solo', 'S', `Solo ${row.name}`, { ...data, 'aria-pressed': String(row.solo), class: 'bs-solo', 'data-focus': `solo:${row.id}` })}</span>` : '';
    const tools = mode === 'loop' ? '' : `<span class="bs-pair${overview ? ' bs-overview-spare' : ''}">
        ${namedButton('rotate-left', '◂▯', 'Rotate left', { ...data, 'data-focus': `rotate-left:${row?.id ?? 'all'}:${lane}` })}
        ${namedButton('rotate-right', '▯▸', 'Rotate right', { ...data, 'data-focus': `rotate-right:${row?.id ?? 'all'}:${lane}` })}
      </span><span class="bs-pair${overview ? ' bs-overview-spare' : ''}">
        ${namedButton('decrease', '⌄', 'Decrement value', { ...data, 'data-focus': `decrease:${row?.id ?? 'all'}:${lane}` })}
        ${namedButton('increase', '⌃', 'Increment value', { ...data, 'data-focus': `increase:${row?.id ?? 'all'}:${lane}` })}
      </span><span class="bs-pair ${overview ? 'bs-overview-spare' : 'bs-wide-control'}">
        ${namedButton('randomize', '⚄', 'Randomize values', { ...data, 'data-focus': `randomize:${row?.id ?? 'all'}:${lane}` })}
        ${namedButton('reset-mode', '⊠', 'Clear values', { ...data, 'data-focus': `reset-mode:${row?.id ?? 'all'}:${lane}` })}
      </span>`;
    return `${rowControls}${!overview && row && lane === 'main' ? select('row-direction', `Playback mode for ${row.name}`, [['', '·'], ...DIRECTIONS], row.direction ?? '', { ...data, 'data-focus': `direction:${row.id}`, class: 'bs-wide-control' }) : ''}${tools}`;
  }

  function instrumentIcon(row) {
    if (row.note != null && !KIT_ICONS[row.voice]) return svg('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 14v5m4-9v9m4-5v5m4-9v9M6 5v5m8-5v5"/>', '0 0 24 24');
    const kind = row.voice === 'open' ? 'hat' : row.voice;
    return svg(KIT_ICONS[kind] ?? KIT_ICONS.perc, '0 0 24 24');
  }

  function lineHeader(view, row, lane, mode) {
    const head = `hid-timeline-sticky-head bs-head${view.row === row.id ? ' is-selected' : ''}`;
    const data = rowData(row, lane);
    if (lane === 'main') {
      const expand = view.openRows.has(row.id);
      return `<div class="${head}">${namedButton('disclose', '<span aria-hidden="true">›</span>', `${expand ? 'Hide' : 'Show'} ${row.name} subrows`, { ...data, 'aria-expanded': String(expand), class: 'bs-disclose', id: `${row.id}-disclose`, 'data-focus': `disclose:${row.id}` })}
        ${namedButton('cue', instrumentIcon(row), `Audition ${row.name}`, { ...data, class: 'bs-instrument', 'data-focus': `cue:${row.id}` })}
        <div class="bs-row-actions"><div class="bs-row-main">${button('select-row', escape(row.name), { ...data, class: 'bs-row-name', 'data-focus': `row:${row.id}`, title: `Select ${row.name}` })}<span class="bs-row-mode">${MODES[mode].label}</span></div>
        <div class="bs-row-tools">${rowTools(row, mode)}</div></div></div>`;
    }
    const existing = subrows(view, row.id);
    const modes = SUB_MODES.filter(item => item === mode || !existing.includes(item));
    return `<div class="${head} bs-sub-head"><div class="bs-sub-manage">
      ${namedButton('add-subrow', '+', `Add ${row.name} subrow`, { ...data, disabled: modes.length < 2, 'data-focus': `add:${row.id}:${lane}` })}
      ${namedButton('remove-subrow', '−', `Remove ${row.name} ${MODES[mode].label} subrow`, { ...data, 'data-focus': `remove:${row.id}:${lane}` })}
    </div><div class="bs-sub-edit">${select('sub-mode', `${row.name} subrow edit mode`, modeOptions(modes), mode, { ...data, 'data-focus': `sub-mode:${row.id}:${lane}` })}
    <div class="bs-sub-tools">${rowTools(row, mode, false, lane)}</div></div></div>`;
  }

  function lineCell(view, pattern, row, lane, mode, step, silent) {
    const cell = row.steps[step];
    const target = { row: row.id, step, lane, mode };
    const draft = (drag?.view === view ? drag : null)?.values.find(item => same(item, target) && item.mode === mode);
    const precise = view.draft?.mode === mode && same(view.draft, target) ? parseDraft(view.draft) : null;
    const value = draft?.value ?? precise ?? stepValue(pattern, row, step, mode);
    const valueCell = isValueMode(mode);
    const loopStart = row.loopStart ?? 0;
    const loopEnd = row.loopEnd ?? pattern.length - 1;
    const loop = mode === 'loop';
    const selected = selectionHas(view, target);
    const toggle = mode === 'on' || mode === 'skip' || mode === 'tie';
    const on = mode === 'on' ? value : cell?.on;
    const classes = ['bs-cell', `bs-${mode}`, step % 4 === 0 && 'bs-downbeat', valueCell && 'bs-value-cell', on && 'is-on',
      silent && 'is-muted', selected && 'is-selection', (draft || precise != null) && 'is-draft', value && MODES[mode].glyph && 'bs-toggle-on',
      loop && (step >= loopStart && step <= loopEnd ? 'bs-loop-in' : 'bs-loop-out'), loop && step === loopStart && 'bs-loop-start', loop && step === loopEnd && 'bs-loop-end'].filter(Boolean).join(' ');
    const valueText = valueCell ? textValue(mode, value) : MODES[mode].glyph && value ? MODES[mode].glyph : '';
    const label = `${row.name}, ${MODES[mode].label} step ${step + 1}${valueCell ? `, ${valueText}` : toggle ? (value ? ', on' : ', off') : ''}${!on && mode !== 'on' ? ', step off' : ''}`;
    const tab = focusKey(target) === view.gridFocus;
    return namedButton('cell', `<span class="bs-fill" aria-hidden="true"></span><span class="bs-value" aria-hidden="true">${escape(valueText)}</span>`, label, {
      ...rowData(row, lane), 'data-step': step, 'data-mode': mode, class: classes, 'data-focus': focusKey(target),
      'data-main': lane === 'main' ? '' : null, tabindex: tab ? 0 : -1,
      'aria-description': valueCell ? 'Drag vertically or use Up and Down to change the value. Enter opens precision editing.'
        : mode === 'on' && on ? `Velocity ${cell?.velocity ?? MODES.velocity.initial}` : null,
      'aria-pressed': toggle ? String(Boolean(value)) : null, id: lane === 'main' || mode !== view.mode ? `${row.id}-${mode}-${step + 1}` : null,
      style: valueCell ? valueStyle(mode, value) : mode === 'on' ? valueStyle('velocity', cell?.velocity ?? MODES.velocity.initial) : null,
    });
  }

  function valueStyle(mode, value) {
    const config = MODES[mode];
    const valueRatio = config.list ? (config.list.findIndex(([rate]) => rate === value) + 1) / config.list.length : value / config.max;
    const fill = config.min < 0 ? (value - config.min) / (config.max - config.min) : valueRatio;
    return `--bs-fill:${100 * clamp(fill, 0, 1)}%;--bs-repeats:${mode === 'repeat' ? value : 1}`;
  }

  function grid(view, pattern) {
    const start = view.page * PAGE;
    const end = Math.min(start + PAGE, pattern.length);
    const steps = Array.from({ length: end - start }, (_, index) => start + index);
    const ruler = `<div class="hid-timeline-row hid-timeline-ruler hid-timeline-sticky-ruler bs-ruler" aria-hidden="true"><span class="hid-timeline-sticky-head bs-ruler-label">${start + 1}–${end}</span>${steps.map(step => `<span data-position="${step}" class="${step % 4 === 0 ? 'bs-downbeat' : ''}">${step + 1}</span>`).join('')}</div>`;
    const soloed = rowsOf(pattern).some(row => row.solo);
    const lines = rowsOf(pattern).map(row => {
      const lanes = [['main', view.mode], ...visibleSubrows(view, row.id).map((mode, index) => [`${index}`, mode])];
      return lanes.map(([lane, mode]) => `<div class="hid-timeline-row bs-line${lane !== 'main' ? ' bs-subrow' : ''}" style="--bs-color:${escape(row.color)}" role="group" aria-label="${escape(`${row.name} ${MODES[mode].label}`)}">
        ${lineHeader(view, row, lane, mode)}${steps.map(step => lineCell(view, pattern, row, lane, mode, step, row.mute || (soloed && !row.solo))).join('')}
      </div>`).join('');
    }).join('');
    return `<div class="bs-scroll"><div class="bs-grid" data-values="${view.values}" style="--bs-columns:${steps.length}">${ruler}${lines}</div></div>`;
  }

  function inspector(view, pattern) {
    if (!view.inspector) return '';
    const row = rowAt(pattern, view.row);
    const tab = view.inspector;
    const tabs = ['Pattern', 'Row', 'Step'].map(name => button('inspect-tab', name, { 'data-tab': name.toLowerCase(), 'aria-pressed': String(name.toLowerCase() === tab), 'data-focus': `tab:${name.toLowerCase()}` }));
    let content = '';
    if (tab === 'pattern') {
      content = `<h3>${escape(app.region().name)}</h3>` +
        labeled('Step Rate', select('pattern-rate', 'Pattern step rate', RATES, pattern.rate, { 'data-focus': 'inspector:pattern-rate' })) +
        labeled('Playback Mode', select('pattern-direction', 'Pattern playback mode', DIRECTIONS, pattern.direction, { 'data-focus': 'inspector:pattern-direction' })) +
        labeled('Swing', select('pattern-swing', 'Pattern swing', [0, 5, 10, 15, 20, 25, 33, 40, 50, 60, 66, 75].map(value => [value, `${value}%`]), pattern.swing, { 'data-focus': 'pattern-swing' }));
    } else if (tab === 'row' && row) {
      const data = rowData(row, 'main');
      content = `<h3>${escape(row.name)}</h3>` + labeled('Name', `<input${attrs({ 'data-do': 'row-name', 'data-focus': `row-name:${row.id}`, ...data, value: row.name })}>`) +
        labeled('Assignment', select('row-voice', 'Row instrument assignment', Array.from(availableVoices().values(), item => [item.voice, item.name]), row.voice, { ...data, 'data-focus': `row-voice:${row.id}` })) +
        labeled('Step Rate', select('row-rate', 'Row step rate', [['', 'Pattern'], ...RATES], row.rate ?? '', { ...data, 'data-focus': `row-rate:${row.id}` })) +
        labeled('Playback Mode', select('row-direction', 'Row playback mode', [['', 'Pattern'], ...DIRECTIONS], row.direction ?? '', { ...data, 'data-focus': `inspector:row-direction:${row.id}` })) +
        labeled('Loop Start', loopSelect(pattern, row, 'loopStart')) + labeled('Loop End', loopSelect(pattern, row, 'loopEnd'));
    } else if (tab === 'step' && (view.draft || view.target)) {
      const target = view.draft ?? view.target;
      const targetRow = rowAt(pattern, target.row);
      const mode = isValueMode(target.mode) ? target.mode : 'velocity';
      const step = targetRow?.steps[target.step];
      if (step) {
        const data = { ...rowData(targetRow, target.lane), 'data-step': target.step, 'data-mode': mode };
        const numeric = MODES[mode].min != null;
        const committed = stepValue(pattern, targetRow, target.step, mode);
        const value = view.draft?.text ?? committed;
        content = `<h3>${escape(targetRow.name)} · Step ${target.step + 1}${view.selection.length > 1 && !view.draft ? ` of ${view.selection.length} selected` : ''}</h3>
          <form class="bs-precision" aria-label="Precision step edit">${labeled(MODES[mode].label, numeric
            ? `<input${attrs({ type: 'text', inputmode: 'numeric', 'data-do': 'precision', 'data-focus': 'precision', 'data-region': view.id, ...data, value, 'aria-invalid': view.draft?.invalid ? 'true' : null, 'aria-describedby': 'bs-precision-context' })}>`
            : select('precision-choice', 'Step rate value', RATES, Number(value), { ...data, 'data-focus': 'precision' }))}
          <p id="bs-precision-context">${step.on ? 'On' : 'Off'} · Velocity ${stepValue(pattern, targetRow, target.step, 'velocity')} · Gate ${stepValue(pattern, targetRow, target.step, 'gate')}%</p>
          ${view.draft?.invalid ? `<p class="bs-input-error" role="alert">Enter ${MODES[mode].min} to ${MODES[mode].max}.</p>` : ''}
          <div class="bs-draft-actions"><button type="submit" data-focus="apply">Apply</button>${button('cancel', 'Cancel', { 'data-focus': 'cancel' })}</div>
          <div class="bs-draft-actions">${namedButton('nudge-down', '−', `Lower ${MODES[mode].label}`, { ...data, 'data-focus': 'nudge-down' })}${namedButton('nudge-up', '+', `Raise ${MODES[mode].label}`, { ...data, 'data-focus': 'nudge-up' })}</div>
          <p class="bs-last-event"${attrs({ 'data-row': targetRow.id, 'data-step': target.step })} hidden></p></form>`;
      }
    }
    return `<aside class="bs-inspector" aria-label="Step Sequencer Inspector"><div class="bs-inspector-tabs">${tabs.join('')}</div>${content || `<p>${tab === 'row' ? 'Select a row.' : 'Select a step.'}</p>`}</aside>`;
  }

  function loopSelect(pattern, row, field) {
    const start = row.loopStart ?? 0;
    const end = row.loopEnd ?? pattern.length - 1;
    const values = Array.from({ length: pattern.length }, (_, index) => [index, index + 1]);
    return select('loop-edge', field === 'loopStart' ? 'Loop start' : 'Loop end', values.filter(([step]) => field === 'loopStart' ? step <= end : step >= start), field === 'loopStart' ? start : end, { ...rowData(row, 'main'), 'data-field': field, 'data-focus': field });
  }

  function init() {
    root = document.getElementById('step');
    toolbarRoot = document.getElementById('step-toolbar');
    root.inert = toolbarRoot.inert = !localActive;
    toolbarRoot.addEventListener('click', click);
    toolbarRoot.addEventListener('change', change);
    toolbarRoot.addEventListener('focusin', event => {
      if (!localActive) return;
      if (active && event.target.dataset.focus) active.focus = event.target.dataset.focus;
    });
    root.addEventListener('click', click);
    root.addEventListener('change', change);
    root.addEventListener('input', input);
    root.addEventListener('focusin', event => {
      if (!localActive || !active) return;
      const field = event.target;
      if (field.dataset.focus) active.focus = field.dataset.focus;
      if (field.matches('.bs-cell')) {
        active.gridFocus = event.target.dataset.focus;
        rove(event.target);
      }
    });
    root.addEventListener('focusout', event => {
      const field = event.target;
      if (field.dataset.do !== 'precision') return;
      const view = stateByRegion.get(field.dataset.region);
      if (view && localActive) rememberCaret(view, field);
    });
    root.addEventListener('scroll', event => {
      const scroll = event.target;
      if (localActive && active && scroll.matches('.bs-scroll')) active.scroll = [scroll.scrollLeft, scroll.scrollTop];
    }, true);
    root.addEventListener('submit', event => {
      event.preventDefault();
      if (localActive) finishPrecision(true);
    });
    root.addEventListener('dblclick', event => {
      if (!localActive) return;
      const cell = event.target.closest('.bs-cell');
      if (cell && isValueMode(cell.dataset.mode)) openPrecision(cellTarget(cell));
    });
    root.addEventListener('pointerdown', startDrag);
    root.addEventListener('pointermove', moveDrag);
    root.addEventListener('pointerup', event => { if (drag?.id === event.pointerId) endDrag(true); });
    root.addEventListener('pointercancel', event => { if (drag?.id === event.pointerId) discardPointerGesture(); });
    root.addEventListener('lostpointercapture', event => { if (drag?.id === event.pointerId) discardPointerGesture(); });
    toolbarRoot.addEventListener('toggle', event => {
      if (!event.target.matches('.bs-menu') || !event.target.isConnected) return;
      const name = event.target.querySelector('summary').textContent;
      if (event.target.open) {
        openMenu = name;
        for (const other of toolbarRoot.querySelectorAll('.bs-menu[open]')) if (other !== event.target) other.open = false;
      } else if (openMenu === name) openMenu = '';
    }, true);
    document.addEventListener('pointerdown', event => {
      if (!localActive) return;
      if (openMenu && !event.target.closest('.bs-menu')) closeMenus();
    });
    window.addEventListener('blur', discardPointerGesture);
  }

  function closeMenus() {
    openMenu = '';
    for (const menu of toolbarRoot.querySelectorAll('.bs-menu[open]')) menu.open = false;
  }

  function setLocalActive(nextApp, enabled) {
    if (localActive === enabled) return;
    if (!enabled && root && active && nextApp.ui.lower === 'step') {
      const focused = document.activeElement;
      const inEditor = insideEditor(focused);
      if (inEditor && focused.dataset.do === 'precision') rememberCaret(active, focused);
      if (root.getClientRects().length) rememberScroll(active);
    }
    localActive = enabled;
    activation++;
    if (!root) return;
    if (!enabled) {
      discardPointerGesture();
      closeMenus();
      if (active?.recording) {
        active.recording = false;
        toolbarRoot.querySelector('.bs-record')?.setAttribute('aria-pressed', 'false');
      }
    }
    root.inert = toolbarRoot.inert = !enabled;
    if (enabled && active?.id === nextApp.region()?.id) {
      const scroll = root.querySelector('.bs-scroll');
      if (scroll) [scroll.scrollLeft, scroll.scrollTop] = active.scroll;
    }
  }

  function render(nextApp) {
    if (!root) init();
    app = nextApp;
    if (!localActive) return;
    const focused = insideEditor(document.activeElement) ? document.activeElement : null;
    if (focused?.dataset.do === 'precision') rememberCaret(active, focused);
    if (active) rememberScroll(active);
    const region = app.region();
    const pattern = app.pattern();
    const view = pattern && region ? viewFor(region.id) : null;
    const sameRegion = active === view;
    if (!sameRegion) {
      openMenu = '';
      if (active) active.recording = false;
    }
    if (drag) {
      if (sameRegion && drag.pattern === pattern && app.ui.lower === 'step') return;
      endDrag(false, false);
    }
    active = view;
    playCells.clear();
    playPage = null;
    playStep = null;
    if (!view) {
      toolbarRoot.replaceChildren();
      root.innerHTML = '<div class="bs-empty">Select a pattern region to edit steps.</div>';
      return;
    }
    const maxPage = visiblePage(pattern.length - 1);
    view.page = clamp(view.page, 0, maxPage);
    const exists = target => target && rowAt(pattern, target.row) && target.step < pattern.length;
    view.selection = view.selection.filter(exists);
    if (!exists(view.target)) view.target = view.selection.at(-1) ?? null;
    if (!exists(view.draft)) view.draft = null;
    if (!rowAt(pattern, view.row)) view.row = view.target?.row ?? rowsOf(pattern)[0]?.id;
    const selected = view.target;
    const defaultCell = selected && visiblePage(selected.step) === view.page
      ? { ...selected, lane: visibleSubrows(view, selected.row)[Number(selected.lane)] ? selected.lane : 'main' }
      : { row: view.row, step: view.page * PAGE, lane: 'main' };
    view.gridFocus = focusKey(defaultCell);
    root.style.setProperty('--bs-line', view.size ? `${view.size}px` : '');
    toolbarRoot.innerHTML = toolbar(view, pattern);
    root.innerHTML = overview(view, pattern, pattern.name || region.name) + `<div class="bs-content">${inspector(view, pattern)}${grid(view, pattern)}</div>`;
    previewButton = toolbarRoot.querySelector('.bs-preview');
    eventReadout = root.querySelector('.bs-last-event');
    lastAudition = null;
    const nextScroll = root.querySelector('.bs-scroll');
    [nextScroll.scrollLeft, nextScroll.scrollTop] = view.scroll;
    const remembered = focused?.dataset.focus;
    if (sameRegion && remembered && focus(remembered) && focused.dataset.do === 'precision' && view.caret) {
      document.activeElement.setSelectionRange(...view.caret);
    }
    paintPlayback(app);
  }

  function position(app) {
    const preview = app.audio.preview;
    if (preview?.kind === 'region' && preview.id === active.id) return app.audio.previewPosition();
    if (!app.audio.song.playing) return null;
    const song = app.audio.songPosition();
    const region = app.region();
    if (song != null && song >= region.start && song < region.start + region.length) {
      const pattern = app.pattern();
      return ((song - region.start) / (pattern.rate || 1)) % pattern.length;
    }
    return null;
  }

  function paintPlayback(app, pos = position(app), rowPositions = app.audio.patternPlayhead(active.id)) {
    if (rowPositions || playCells.size) for (const { id } of rowsOf(app.pattern())) {
      const step = rowPositions?.[id];
      const previous = playCells.get(id);
      if (step === previous?.step) continue;
      previous?.node?.classList.remove('hid-timeline-cursor-cell');
      if (step == null) playCells.delete(id);
      else {
        const node = findFocus(focusKey({ row: id, step, lane: 'main' }));
        node?.classList.add('hid-timeline-cursor-cell');
        playCells.set(id, { step, node });
      }
    }
    const index = pos != null && pos >= 0 ? Math.floor(pos) : null;
    const page = index == null ? null : visiblePage(index);
    if (playStep?.dataset.position !== String(index) && (playStep || page === active.page)) {
      playStep?.classList.remove('is-playing');
      playStep = index == null ? null : root.querySelector(`.bs-ruler [data-position="${index}"]`);
      playStep?.classList.add('is-playing');
    }
    if (playPage?.dataset.page !== String(page)) {
      playPage?.classList.remove('is-playing');
      playPage = page == null ? null : root.querySelector(`.bs-page[data-page="${page}"]`);
      playPage?.classList.add('is-playing');
    }
    if (playPage) playPage.style.setProperty('--bs-progress', `${100 * (pos % PAGE) / PAGE}%`);
    const preview = app.audio.preview;
    const source = preview?.kind === 'region' && preview.id === active.id ? 'preview' : 'song';
    const pressed = String(source === 'preview');
    if (previewButton.getAttribute('aria-pressed') !== pressed) previewButton.setAttribute('aria-pressed', pressed);
    if (eventReadout) {
      const { row, step } = eventReadout.dataset;
      const event = app.audio.lastEvent?.(source, active.id, row, Number(step)) ?? null;
      if (event !== lastAudition) {
        lastAudition = event;
        eventReadout.hidden = !event;
        if (event) eventReadout.textContent = `Last ${source === 'preview' ? 'preview' : 'project'} hit: velocity ${event.velocity}, gate ${event.gate}%`;
      }
    }
  }

  function frame(nextApp) {
    if (!localActive || !active || nextApp.region()?.id !== active.id || root.hidden || !nextApp.pattern()) return;
    if (active.recording && !previewing(active)) {
      active.recording = false;
      render(nextApp);
      return;
    }
    const pos = position(nextApp);
    const rowPositions = nextApp.audio.patternPlayhead(active.id);
    const follow = rowPositions?.[active.row];
    if (active.catch && !active.draft && !drag && follow != null && visiblePage(follow) !== active.page) {
      active.page = visiblePage(follow);
      render(nextApp);
      return;
    }
    paintPlayback(nextApp, pos, rowPositions);
  }

  function pick(cell, extend = false) {
    const view = active;
    if (extend) {
      const index = view.selection.findIndex(other => same(other, cell));
      if (index >= 0) view.selection.splice(index, 1);
      else view.selection.push(cell);
    } else {
      view.selection = [cell];
    }
    view.target = selectionHas(view, cell) ? cell : view.selection.at(-1) ?? null;
    view.row = view.target?.row ?? cell.row;
    if (view.inspector && (!view.draft || same(view.draft, cell))) view.inspector = 'step';
  }

  function cellTarget(control) {
    const { row, step, lane, mode } = control.dataset;
    return { row, step: Number(step), lane, mode };
  }

  function rove(target) {
    for (const old of root.querySelectorAll('.bs-cell[tabindex="0"]')) if (old !== target) old.tabIndex = -1;
    target.tabIndex = 0;
  }

  function openPrecision(cell) {
    if (!active.draft || (same(active.draft, cell) && active.draft.mode === cell.mode)) pick(cell);
    active.inspector = 'step';
    app.render();
    if (focus('precision')) document.activeElement.select?.();
  }

  function parseDraft(draft) {
    if (draft.mode === 'rate') return RATES.some(([value]) => value === +draft.text) ? +draft.text : null;
    const config = MODES[draft.mode];
    const value = Number(draft.text);
    return /^\s*[+-]?\d+\s*$/.test(draft.text) && value >= config.min && value <= config.max ? value : null;
  }

  function refreshDraft(draft) {
    const pattern = app.pattern();
    const row = rowAt(pattern, draft.row);
    const parsed = parseDraft(draft);
    paintGestureValue(draft, parsed ?? stepValue(pattern, row, draft.step, draft.mode), parsed != null);
  }

  function input(event) {
    if (!localActive || event.target.dataset.do !== 'precision') return;
    const cell = cellTarget(event.target);
    active.draft = { ...cell, text: event.target.value };
    rememberCaret(active, event.target);
    event.target.removeAttribute('aria-invalid');
    root.querySelector('.bs-input-error')?.remove();
    refreshDraft(active.draft);
  }

  function finishPrecision(commit) {
    const view = active;
    const draft = view?.draft;
    if (!view) return;
    const target = draft ?? view.target;
    if (commit && draft) {
      const value = parseDraft(draft);
      if (value == null) {
        draft.invalid = true;
        app.render();
        focus('precision');
        return;
      }
      view.draft = null;
      const pattern = app.pattern();
      const previous = stepValue(pattern, rowAt(pattern, draft.row), draft.step, draft.mode);
      assign([{ ...draft, value, activate: value !== previous }], `Change ${MODES[draft.mode].label}`);
    } else {
      view.draft = null;
      app.render();
    }
    if (target && visiblePage(target.step) !== view.page) navigatePage(view, visiblePage(target.step));
    if (!target || !focus(focusKey(target), true)) {
      if (!focus(target ? focusKey({ ...target, lane: 'main' }) : 'inspector', true)) focus('inspector');
    }
  }

  function startDrag(event) {
    if (!localActive) return;
    suppressClick = false;
    const cell = event.target.closest('.bs-cell');
    if (!cell || event.button !== 0 || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey || drag || active.draft) return;
    const target = cellTarget(cell);
    if (!isValueMode(target.mode) && !['on', 'tie', 'loop'].includes(target.mode)) return;
    const pattern = app.pattern();
    const targets = isValueMode(target.mode) && selectionHas(active, target) ? active.selection : [target];
    drag = {
      id: event.pointerId, y: event.clientY, x: event.clientX, cell, target, view: active, pattern, values: [],
      original: targets.map(item => ({ ...item, mode: target.mode, value: stepValue(pattern, rowAt(pattern, item.row), item.step, target.mode) })),
      paintOn: target.mode === 'on' && !stepValue(pattern, rowAt(pattern, target.row), target.step, 'on'),
      loopEdge: target.mode === 'loop' ? nearestLoopEdge(pattern, rowAt(pattern, target.row), target.step) : null,
    };
    cell.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const { target, original, view, cell } = drag;
    const dy = drag.y - event.clientY;
    if (target.mode === 'on' || target.mode === 'loop') {
      const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest(`.bs-cell.bs-${target.mode}`);
      if (!hit || !root.contains(hit)) return;
      const next = cellTarget(hit);
      if (target.mode === 'loop') {
        if (next.row !== target.row || (next.step === target.step && !drag.values.length)) return;
        const row = rowAt(drag.pattern, target.row);
        const start = row.loopStart ?? 0;
        const end = row.loopEnd ?? drag.pattern.length - 1;
        const edge = drag.loopEdge;
        const value = edge === 'loopStart' ? Math.min(end, next.step) : Math.max(start, next.step);
        drag.values = [{ ...target, field: edge, value }];
        paintLoop(target.row, edge === 'loopStart' ? value : start, edge === 'loopEnd' ? value : end);
        return;
      }
      const prior = drag.lastPad ?? target;
      if (same(prior, next)) return;
      if (!drag.values.length) drag.values.push({ ...target, value: drag.paintOn });
      const [first, last] = prior.row === next.row
        ? [Math.min(prior.step, next.step), Math.max(prior.step, next.step)] : [next.step, next.step];
      for (let step = first; step <= last; step++) {
        const item = { ...next, step, value: drag.paintOn };
        if (!drag.values.some(other => same(other, item))) drag.values.push(item);
      }
      drag.lastPad = next;
    } else if (target.mode === 'tie') {
      const end = target.step + Math.round((event.clientX - drag.x) / cell.offsetWidth);
      if (end === target.step && !drag.values.length) return;
      const previous = drag.values;
      const low = Math.max(view.page * PAGE, Math.min(target.step, end));
      const high = Math.min((view.page + 1) * PAGE - 1, drag.pattern.length - 2, Math.max(target.step, end - 1));
      drag.values = Array.from({ length: end === target.step ? 0 : Math.max(0, high - low + 1) }, (_, index) => ({ ...target, step: low + index, value: end > target.step, activate: end > target.step }));
      for (const item of previous) if (!drag.values.some(next => same(next, item))) {
        paintGestureValue(item, stepValue(drag.pattern, rowAt(drag.pattern, item.row), item.step, 'tie'), false);
      }
    } else {
      if (Math.abs(dy) < 3 && !drag.values.length) return;
      const mode = MODES[target.mode];
      const delta = Math.round(dy * mode.scale);
      drag.values = original.map(item => {
        const value = shifted(target.mode, item.value, delta);
        return { ...item, value, activate: value !== item.value };
      });
    }
    for (const item of drag.values) {
      const before = original.find(value => same(value, item))?.value;
      paintGestureValue(item, item.value, before !== item.value);
    }
  }

  function paintGestureValue(item, value, dirty) {
    for (const lane of ['main', ...visibleSubrows(active, item.row).map((_, index) => String(index))]) {
      const button = findFocus(focusKey({ ...item, lane }));
      if (button?.dataset.mode === 'on' && item.mode === 'velocity') {
        button.style.cssText = valueStyle('velocity', value);
      }
      if (button?.dataset.mode !== item.mode) continue;
      button.classList.toggle('is-draft', dirty);
      if (item.mode === 'on') button.classList.toggle('is-on', value);
      else if (item.mode === 'tie') {
        button.classList.toggle('bs-toggle-on', value);
        button.lastElementChild.textContent = value ? MODES.tie.glyph : '';
      } else {
        button.style.cssText = valueStyle(item.mode, value);
        button.lastElementChild.textContent = textValue(item.mode, value);
      }
    }
  }

  function paintLoop(row, start, end) {
    for (const cell of root.querySelectorAll(`.bs-cell.bs-loop[data-row="${CSS.escape(row)}"]`)) {
      const step = Number(cell.dataset.step);
      const inside = step >= start && step <= end;
      cell.classList.toggle('bs-loop-in', inside);
      cell.classList.toggle('bs-loop-out', !inside);
      cell.classList.toggle('bs-loop-start', step === start);
      cell.classList.toggle('bs-loop-end', step === end);
    }
  }

  function discardPointerGesture() {
    if (!drag) return;
    const { target, pattern, values } = drag;
    endDrag(false, false);
    suppressClick = true;
    if (target.mode === 'loop') {
      const row = rowAt(pattern, target.row);
      paintLoop(row.id, row.loopStart ?? 0, row.loopEnd ?? pattern.length - 1);
    } else for (const item of values) {
      const row = rowAt(pattern, item.row);
      paintGestureValue(item, stepValue(pattern, row, item.step, item.mode), false);
    }
  }

  function endDrag(commit, redraw = true) {
    if (!drag) return;
    const gesture = drag;
    drag = null;
    const { cell, id, view, pattern, target, values } = gesture;
    if (cell.hasPointerCapture(id)) cell.releasePointerCapture(id);
    if (!redraw || active !== view || app.pattern() !== pattern) return;
    if (commit && !values.length) return;
    suppressClick = true;
    if (commit) {
      if (!selectionHas(view, target)) pick(target);
      if (target.mode === 'loop') {
        const [{ field, value }] = values;
        setField(rowAt(pattern, target.row), field, value, 'Change Row Loop', target.row);
      } else assign(values, target.mode === 'on' ? 'Paint Steps' : `Change ${MODES[target.mode].label}`);
    } else {
      app.render();
      if (values.length) app.status(`Cancelled ${MODES[target.mode].label} edit`);
    }
    focus(focusKey(target));
  }

  function shifted(mode, value, delta) {
    const choices = MODES[mode].list;
    if (choices) {
      const index = Math.max(0, choices.findIndex(([choice]) => choice === value));
      return choices[clamp(index + delta, 0, choices.length - 1)][0];
    }
    return limited(mode, value + delta);
  }

  function navigatePage(view, page) {
    view.page = page;
    view.catch = false;
    app.render();
  }

  function nearestLoopEdge(pattern, row, step) {
    const start = row.loopStart ?? 0;
    const end = row.loopEnd ?? pattern.length - 1;
    return Math.abs(step - start) <= Math.abs(step - end) ? 'loopStart' : 'loopEnd';
  }

  function toggleLoop(target) {
    const pattern = app.pattern();
    const row = rowAt(pattern, target.row);
    const field = nearestLoopEdge(pattern, row, target.step);
    if ((row[field] ?? (field === 'loopStart' ? 0 : pattern.length - 1)) !== target.step) {
      setField(row, field, target.step, 'Change Row Loop', target.row);
    } else app.render();
  }

  function handleCell(control, event) {
    if (suppressClick && event.detail > 0) { suppressClick = false; return; }
    control.focus({ preventScroll: true });
    const target = cellTarget(control);
    const pattern = app.pattern();
    if (event.altKey) { clearCells(selectionHas(active, target) ? active.selection : [target], true); return; }
    if (event.shiftKey || event.metaKey || event.ctrlKey) { pick(target, true); app.render(); return; }
    if (isValueMode(target.mode)) {
      if (active.selection.length > 1 && selectionHas(active, target)) {
        active.target = target;
        active.row = target.row;
      } else pick(target);
      refreshSelection();
      return;
    }
    pick(target);
    if (target.mode === 'loop') { toggleLoop(target); return; }
    if (target.mode === 'on' || target.mode === 'skip' || target.mode === 'tie') {
      const value = !stepValue(pattern, rowAt(pattern, target.row), target.step, target.mode);
      if (target.mode === 'tie' && target.step === pattern.length - 1) { app.render(); return; }
      assign([{ ...target, value, activate: value && target.mode === 'tie' }], target.mode === 'on' ? (value ? 'Turn Step On' : 'Turn Step Off') : `Change ${MODES[target.mode].label}`);
      return;
    }
    app.render();
  }

  function refreshSelection() {
    for (const cell of root.querySelectorAll('.bs-cell.is-selection')) cell.classList.remove('is-selection');
    for (const target of active.selection) {
      for (const lane of ['main', ...visibleSubrows(active, target.row).map((_, index) => String(index))]) {
        findFocus(focusKey({ ...target, lane }))?.classList.add('is-selection');
      }
    }
    for (const header of root.querySelectorAll('.bs-head')) {
      header.classList.toggle('is-selected', header.querySelector('[data-row]')?.dataset.row === active.row);
    }
    const pattern = app.pattern();
    toolbarRoot.innerHTML = toolbar(active, pattern);
    previewButton = toolbarRoot.querySelector('.bs-preview');
    const sidebar = root.querySelector('.bs-inspector');
    if (sidebar) sidebar.outerHTML = inspector(active, pattern);
    eventReadout = root.querySelector('.bs-last-event');
    lastAudition = null;
  }

  function rowOrPatternOperation(action, rowId, lane = 'main') {
    const view = active;
    const pattern = app.pattern();
    const mode = laneMode(view, rowId, lane);
    const rows = rowId ? [rowAt(pattern, rowId)] : rowsOf(pattern);
    if (!mode || mode === 'loop') return;
    const label = MODES[mode].label;
    if (action === 'rotate-left' || action === 'rotate-right') {
      writePattern(`Rotate ${rowId ? 'Row' : 'Pattern'} ${action.endsWith('left') ? 'Left' : 'Right'}`, model => {
        for (const { id } of rows) {
          const row = rowAt(model, id);
          const items = row.steps.slice(0, model.length);
          const offset = action.endsWith('left') ? 1 : items.length - 1;
          for (let index = 0; index < items.length; index++) {
            const source = items[(index + offset) % items.length];
            if (lane === 'main' && mode === 'on') row.steps[index] = source;
            else row.steps[index] = { ...items[index], [mode]: source[mode] };
          }
        }
      });
      return;
    }
    if (action === 'reset-mode') {
      writePattern(`Clear ${label}`, model => {
        for (const { id } of rows) for (const cell of rowAt(model, id).steps.slice(0, model.length)) {
          resetValue(cell, mode);
        }
      });
      return;
    }
    const delta = action === 'increase' ? 1 : -1;
    const modeInfo = MODES[mode];
    const random = action === 'randomize';
    const changes = [];
    for (const row of rows) for (let step = 0; step < pattern.length; step++) {
      if (mode !== 'on' && !row.steps[step]?.on) continue;
      if (mode === 'tie' && step === pattern.length - 1) continue;
      let value;
      if (!isValueMode(mode)) value = random ? Math.random() < 0.4 : delta > 0;
      else if (!random) value = shifted(mode, stepValue(pattern, row, step, mode), delta);
      else if (modeInfo.list) value = modeInfo.list[Math.floor(Math.random() * modeInfo.list.length)][0];
      else value = modeInfo.min + Math.floor(Math.random() * (modeInfo.max - modeInfo.min + 1));
      changes.push({ row: row.id, step, mode, value });
    }
    assign(changes, `${random ? 'Randomize' : delta > 0 ? 'Increase' : 'Decrease'} ${label}`);
  }

  function allCells(pattern, rowId) {
    return rowsOf(pattern).filter(row => !rowId || row.id === rowId).flatMap(row => Array.from({ length: pattern.length }, (_, step) => ({ row: row.id, step })));
  }

  function clipboardAction(action) {
    const view = active;
    const pattern = app.pattern();
    if (!view.target) return;
    if (action === 'copy' || action === 'cut') {
      const rowIndex = rowsOf(pattern).findIndex(row => row.id === view.target.row);
      clipboard = view.selection.map(({ row, step }) => ({ rowOffset: rowsOf(pattern).findIndex(item => item.id === row) - rowIndex, stepOffset: step - view.target.step, data: { ...rowAt(pattern, row).steps[step] } }));
      if (action === 'cut') clearCells(view.selection, true);
      else app.render();
      return;
    }
    if (action === 'repeat-step') {
      writePattern('Repeat Step', model => {
        const row = rowAt(model, view.target.row);
        const destination = view.target.step + 1;
        if (destination < model.length) row.steps[destination] = { ...row.steps[view.target.step] };
      });
      return;
    }
    if (!clipboard.length) return;
    const target = view.target;
    writePattern('Paste Steps', model => {
      const rowIndex = rowsOf(model).findIndex(row => row.id === target.row);
      for (const { rowOffset, stepOffset, data } of clipboard) {
        const row = rowsOf(model)[rowIndex + rowOffset];
        const step = target.step + stepOffset;
        if (row && step >= 0 && step < model.length) row.steps[step] = { ...data };
      }
    });
  }

  function setField(target, field, value, label, rowId) {
    if ((target[field] ?? '') === value) return;
    writePattern(label, pattern => {
      const item = rowId ? rowAt(pattern, rowId) : pattern;
      if (value === '') delete item[field];
      else item[field] = value;
    });
  }

  function addRow(source, duplicate) {
    writePattern(duplicate ? 'Duplicate Row' : 'Add Row', pattern => {
      let stamp = 2;
      let id = source.id;
      while (rowAt(pattern, id)) id = `${source.id}-${stamp++}`;
      const row = duplicate
        ? { ...source, id, name: `${source.name} Copy`, steps: source.steps.map(step => ({ ...step })) }
        : { id, name: source.name, note: source.note, voice: source.voice, color: source.color, mute: false, solo: false, steps: Array.from({ length: pattern.length }, initialStep) };
      pattern.rows.splice(duplicate ? pattern.rows.findIndex(item => item.id === source.id) + 1 : pattern.rows.length, 0, row);
      active.row = id;
    });
  }

  function previewing(view) {
    const preview = app.audio.preview;
    return preview?.kind === 'region' && preview.id === view.id;
  }

  async function togglePatternRecording(view) {
    if (view.recording) {
      view.recording = false;
      app.status('Live pattern recording stopped');
    } else {
      const requestActivation = activation;
      if (!previewing(view)) await app.audio.togglePreview('region', view.id);
      if (!localActive || requestActivation !== activation || view !== active || !previewing(view)) return;
      view.recording = true;
      app.status('Recording pattern · play row icons or A S D F J K L ;');
    }
    app.render();
  }

  function cueRow(row) {
    app.audio.cueVoice(row.voice, row.note);
    if (!active.recording || !previewing(active)) return;
    const step = app.audio.patternPlayhead(active.id)?.[row.id];
    if (step == null || row.steps[step].on) return;
    assign([{ row: row.id, step, mode: 'on', value: true }], `Record ${row.name} Step`);
  }

  function click(event) {
    if (!localActive) return;
    const control = event.target.closest('button[data-do]');
    if (!active || !control || !insideEditor(control)) return;
    const action = control.dataset.do;
    const view = active;
    const pattern = app.pattern();
    const rowId = control.dataset.row;
    const row = rowAt(pattern, rowId);
    const lane = control.dataset.lane;
    if (control.closest('.bs-menu-content')) {
      const summary = control.closest('.bs-menu').querySelector('summary');
      closeMenus();
      summary.focus();
    }
    switch (action) {
      case 'cell': handleCell(control, event); return;
      case 'inspector': view.inspector = view.inspector ? null : view.draft || view.target ? 'step' : 'pattern'; break;
      case 'inspect-tab': view.inspector = control.dataset.tab; break;
      case 'browser': app.togglePatternBrowser(); return;
      case 'preview':
        if (previewing(view) && view.recording) {
          view.recording = false;
          app.render();
        }
        app.audio.togglePreview('region', view.id);
        return;
      case 'record-pattern': togglePatternRecording(view); return;
      case 'catch': view.catch = !view.catch; break;
      case 'mono': view.mono = !view.mono; break;
      case 'on-mode': view.mode = 'on'; break;
      case 'other-mode': view.mode = view.alternate; break;
      case 'page': navigatePage(view, Number(control.dataset.page)); return;
      case 'disclose':
        if (view.openRows.has(rowId)) view.openRows.delete(rowId);
        else {
          if (!subrows(view, rowId).length) view.subrows.set(rowId, DEFAULT_SUBROWS);
          view.openRows.add(rowId);
        }
        break;
      case 'cue': cueRow(row); return;
      case 'select-row':
        view.row = rowId;
        view.target = null;
        view.selection = [];
        if (view.inspector) view.inspector = 'row';
        break;
      case 'mute': case 'solo': setField(row, action, !row[action], `${action === 'mute' ? 'Mute' : 'Solo'} Row`, rowId); return;
      case 'add-subrow': {
        const modes = [...subrows(view, rowId)];
        modes.splice(Number(lane) + 1, 0, SUB_MODES.find(mode => !modes.includes(mode)));
        view.subrows.set(rowId, modes);
        break;
      }
      case 'remove-subrow': {
        const modes = subrows(view, rowId).filter((_, index) => index !== Number(lane));
        view.subrows.set(rowId, modes);
        if (!modes.length) view.openRows.delete(rowId);
        app.render();
        focus(modes.length ? `sub-mode:${rowId}:${Math.min(Number(lane), modes.length - 1)}` : `disclose:${rowId}`);
        return;
      }
      case 'undo': app.undo(); return;
      case 'redo': app.redo(); return;
      case 'undo-history': app.showHistory(); return;
      case 'cut': case 'copy': case 'paste': case 'repeat-step': clipboardAction(action); return;
      case 'clear-selected': clearCells(view.selection, true); return;
      case 'clear-row': clearCells(allCells(pattern, view.row), true); return;
      case 'clear-current-mode': clearCells(allCells(pattern), false); return;
      case 'clear-pattern': clearCells(allCells(pattern), true); return;
      case 'duplicate-row': addRow(rowAt(pattern, view.row), true); return;
      case 'delete-row': writePattern('Delete Row', model => { model.rows = model.rows.filter(item => item.id !== view.row); }); return;
      case 'transpose-up': case 'transpose-down': {
        const delta = action.endsWith('up') ? 1 : -1;
        writePattern('Transpose Pattern', model => {
          for (const row of rowsOf(model)) row.note = clamp((row.note ?? 60) + delta, 0, 127);
        });
        return;
      }
      case 'select-visible':
        view.selection = allCells(pattern).filter(({ row, step }) => visiblePage(step) === view.page && rowAt(pattern, row).steps[step]?.on).map(cell => ({ ...cell, lane: 'main', mode: view.mode }));
        view.target = view.selection[0] ?? null;
        view.row = view.target?.row ?? view.row;
        break;
      case 'expand-rows': view.openRows = new Set(rowsOf(pattern).map(item => item.id)); break;
      case 'collapse-rows': view.openRows.clear(); break;
      case 'show-values': view.values = 'always'; break;
      case 'edit-values': view.values = 'editing'; break;
      case 'hide-values': view.values = 'none'; break;
      case 'cancel': finishPrecision(false); return;
      case 'nudge-up': case 'nudge-down': {
        const cell = cellTarget(control);
        const delta = action.endsWith('up') ? 1 : -1;
        const value = shifted(cell.mode, parseDraft(view.draft ?? { mode: cell.mode, text: '' }) ?? stepValue(pattern, row, cell.step, cell.mode), delta);
        if (view.draft) {
          view.draft = { ...cell, text: String(value) };
          app.render();
        } else assign([{ ...cell, value, activate: true }], `Change ${MODES[cell.mode].label}`);
        return;
      }
      default: rowOrPatternOperation(action, rowId, lane); return;
    }
    app.render();
  }

  function change(event) {
    const control = event.target;
    const { do: action, row: rowId, lane, field } = control.dataset;
    if (!localActive || !active || !action) return;
    const pattern = app.pattern();
    const view = active;
    const row = rowAt(pattern, rowId);
    const value = control.value;
    switch (action) {
      case 'mode':
        if (value) view.mode = view.alternate = value;
        break;
      case 'sub-mode': {
        const modes = [...subrows(view, rowId)];
        modes[Number(lane)] = value;
        view.subrows.set(rowId, modes);
        break;
      }
      case 'zoom': view.size = value; break;
      case 'pattern-rate': setField(pattern, 'rate', +value, 'Change Pattern Step Rate'); return;
      case 'pattern-direction': setField(pattern, 'direction', value, 'Change Pattern Playback Mode'); return;
      case 'pattern-swing': setField(pattern, 'swing', +value, 'Change Pattern Swing'); return;
      case 'pattern-length':
        if (+value === pattern.length) return;
        writePattern('Change Pattern Length', model => {
          model.length = +value;
          for (const item of rowsOf(model)) {
            if (item.loopEnd >= model.length) item.loopEnd = model.length - 1;
            if (item.loopStart >= model.length) item.loopStart = model.length - 1;
            while (item.steps.length < model.length) item.steps.push(initialStep());
          }
        });
        return;
      case 'row-name':
        if (value.trim()) setField(row, 'name', value.trim(), 'Rename Row', rowId);
        else app.render();
        return;
      case 'row-voice': {
        const source = availableVoices().get(value);
        if (source && row.voice !== value) writePattern('Assign Row Instrument', model => {
          const target = rowAt(model, rowId);
          target.voice = source.voice;
          target.color = source.color;
          if (source.note == null) delete target.note;
          else target.note = source.note;
        });
        return;
      }
      case 'row-direction': setField(row, 'direction', value, 'Change Row Playback Mode', rowId); return;
      case 'row-rate': setField(row, 'rate', value ? +value : '', 'Change Row Step Rate', rowId); return;
      case 'loop-edge': setField(row, field, +value, 'Change Row Loop', rowId); return;
      case 'add-row': {
        const source = availableVoices().get(value);
        if (source) addRow(source, false);
        return;
      }
      case 'precision-choice': view.draft = { ...cellTarget(control), text: value }; refreshDraft(view.draft); return;
      default: return;
    }
    app.render();
  }

  function restoreFocus(nextApp) {
    const view = active;
    if (!localActive || !view || nextApp.region()?.id !== view.id || root.hidden) return;
    if (view.draft && view.inspector !== 'step') {
      view.inspector = 'step';
      render(nextApp);
    }
    if (view.draft && focus('precision', true)) {
      if (view.caret && document.activeElement instanceof HTMLInputElement) document.activeElement.setSelectionRange(...view.caret);
      return;
    }
    if (focus(view.focus, true)) return;
    if (view.target && focus(focusKey(view.target), true)) return;
    focus(view.gridFocus, true);
  }

  function key(event, nextApp) {
    if (!localActive) return Boolean(root && insideEditor(event.target));
    if (!active || nextApp.region()?.id !== active.id) return false;
    const control = event.target;
    if (event.key === 'Escape' && drag) { endDrag(false); return true; }
    if (!insideEditor(control)) return false;
    if (event.key === 'Escape' && openMenu) { closeMenus(); return true; }
    if (event.key === 'Escape' && control.closest('.bs-precision')) { finishPrecision(false); return true; }
    if (control.matches('input, select, textarea, [contenteditable]')) return false;
    const command = event.metaKey || event.ctrlKey;
    if (active.recording && previewing(active) && !command && !event.altKey && !event.repeat && event.key.length === 1) {
      const index = PLAY_KEYS.indexOf(event.key.toLowerCase());
      const row = rowsOf(nextApp.pattern())[index];
      if (row) { cueRow(row); return true; }
    }
    if (command && ['c', 'x', 'v'].includes(event.key.toLowerCase()) && active.target) {
      clipboardAction({ c: 'copy', x: 'cut', v: 'paste' }[event.key.toLowerCase()]);
      return true;
    }
    if (!control.matches('.bs-cell')) return false;
    const cell = cellTarget(control);
    if (event.key === 'F2' || (event.key === 'Enter' && isValueMode(cell.mode))) { openPrecision(cell); return true; }
    if (event.key === 'Delete' || event.key === 'Backspace') { clearCells(selectionHas(active, cell) ? active.selection : [cell], true); return true; }
    const pattern = app.pattern();
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      const step = event.key === 'Home' ? 0 : event.key === 'End' ? pattern.length - 1 : clamp(cell.step + (event.key === 'ArrowLeft' ? -1 : 1), 0, pattern.length - 1);
      if (visiblePage(step) !== active.page) navigatePage(active, visiblePage(step));
      focus(focusKey({ ...cell, step }), true);
      return true;
    }
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return false;
    const delta = event.key === 'ArrowUp' ? 1 : -1;
    if (isValueMode(cell.mode) && !event.altKey) {
      if (!selectionHas(active, cell)) pick(cell);
      const changes = active.selection.map(item => {
        const previous = stepValue(pattern, rowAt(pattern, item.row), item.step, cell.mode);
        const value = shifted(cell.mode, previous, cell.mode === 'velocity' && event.shiftKey ? delta * 8 : delta);
        return { ...item, mode: cell.mode, value, activate: value !== previous };
      });
      assign(changes, `Change ${MODES[cell.mode].label}`);
    } else {
      const rows = rowsOf(pattern);
      const row = rows[clamp(rows.findIndex(item => item.id === cell.row) + delta, 0, rows.length - 1)];
      focus(focusKey({ ...cell, row: row.id, lane: 'main' }), true);
    }
    return true;
  }

  function invalidate(id) {
    const view = stateByRegion.get(id);
    if (!view) return;
    if (drag?.view === view) endDrag(false, false);
    stateByRegion.delete(id);
  }

  window.BeatStep = { render, frame, restoreFocus, key, invalidate, setLocalActive };
})();
