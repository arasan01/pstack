(() => {
  'use strict';

  const { H } = window;
  const mount = document.getElementById('h-timing');
  const layerById = (id, scene = H.scene) => scene.layers.find(layer => layer.id === id);
  const selected = () => layerById(H.view.layer);
  const drawingColumn = layer => layer?.type === 'drawing';
  const canEdit = (layer, type) => layer?.type === type && !layer.locked && !H.view.playing;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const keyName = { x: 'Position X', y: 'Position Y', r: 'Rotation', s: 'Scale' };
  const collapsed = new Set();
  let anchor, drag, structureScene, mode, rangeNodes = [], sourceNodes = [], currentNodes = [], timeNodes = [];
  let timelineRows = [], sheetColumns = [], headers = [], tracks = new Map(), layerButtons = new Map();

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function button(text, action, title = text, className = '') {
    const control = node('button', className, text);
    control.type = 'button';
    control.title = title;
    if (text !== title) control.setAttribute('aria-label', title);
    if (action) control.addEventListener('click', action);
    return control;
  }

  function icon(name, paths) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    return svg;
  }

  const labels = {
    'extend-exposure': 'Extend Exposure', 'clear-exposure': 'Clear Exposure',
    'create-drawing': 'Create Empty Drawing', 'duplicate-drawing': 'Duplicate Drawing',
    'add-key': 'Add Keyframe', 'delete-key': 'Delete Keyframe',
    'add-drawing-layer': 'Add Drawing Layer', 'add-peg': 'Add Peg', 'add-transparency': 'Add Transparency',
  };

  function selectedRange() {
    const { frame, layer } = H.view;
    return anchor?.layer === layer ? [Math.min(frame, anchor.frame), Math.max(frame, anchor.frame)] : [frame, frame];
  }

  function pick(frame, layer = H.view.layer, extend = false) {
    const previous = H.view;
    if (extend && previous.layer === layer && anchor?.layer !== layer) anchor = { frame: previous.frame, layer };
    if (!extend) anchor = null;
    H.patch({ frame, layer });
  }

  function markExposure(layer, frame, id) {
    const marks = new Set(layer.exposureKeys);
    if (id === null) {
      marks.delete(frame);
      delete layer.exposures[frame];
    } else {
      marks.add(frame);
      layer.exposures[frame] = id;
    }
    layer.exposureKeys = [...marks].sort((a, b) => a - b);
  }

  function substitute(id) {
    const layer = selected(), { frame } = H.view;
    if (!canEdit(layer, 'drawing') || (id !== null && H.scene.drawings[id]?.layer !== layer.id)) return;
    H.change('Change Drawing Exposure', scene => markExposure(layerById(layer.id, scene), frame, id));
  }

  function extendExposure() {
    const layer = selected(), [first, last] = selectedRange();
    const source = H.at(layer?.id, first);
    const end = first === last ? last + 1 : last;
    if (!canEdit(layer, 'drawing') || !source || end > H.scene.length) return;
    H.change(labels['extend-exposure'], scene => {
      const target = layerById(layer.id, scene);
      for (let frame = first + 1; frame <= end; frame++) target.exposures[frame] = source.id;
      if (target.exposureKeys) target.exposureKeys = target.exposureKeys.filter(frame => frame <= first || frame > end);
    });
  }

  function clearExposure() {
    const layer = selected(), [first, last] = selectedRange();
    if (!canEdit(layer, 'drawing')) return;
    H.change(labels['clear-exposure'], scene => {
      const target = layerById(layer.id, scene);
      for (let frame = first; frame <= last; frame++) delete target.exposures[frame];
      if (target.exposureKeys) target.exposureKeys = target.exposureKeys.filter(frame => frame < first || frame > last);
    });
  }

  function makeDrawing(copy) {
    const layer = selected(), { frame } = H.view;
    if (!canEdit(layer, 'drawing')) return;
    const source = copy ? H.at(layer.id, frame) : null;
    if (copy && !source) return;
    const action = copy ? 'duplicate-drawing' : 'create-drawing';
    H.change(labels[action], scene => {
      const names = new Set(Object.values(scene.drawings).filter(drawing => drawing.layer === layer.id).map(drawing => drawing.name));
      let sequence = 1;
      while (names.has(`A${sequence}`) || Object.hasOwn(scene.drawings, `A${sequence}`)) sequence++;
      const id = `A${sequence}`;
      scene.drawings[id] = { ...(source ? structuredClone(source) : { strokes: [] }), id, name: id, layer: layer.id };
      markExposure(layerById(layer.id, scene), frame, id);
    });
  }

  function localKey(layer, frame) {
    return H.transform(layer.id, frame, [{ ...layer, parent: null }]);
  }

  function editKey(layerId, frame, field, value) {
    const layer = layerById(layerId);
    if (!canEdit(layer, 'peg')) return;
    const key = localKey(layer, frame);
    if (field) key[field] = value;
    H.change(field ? `Set ${layer.name} ${keyName[field]}` : labels['add-key'], scene => {
      layerById(layerId, scene).keys[frame] = key;
    });
  }

  function deleteKey() {
    const layer = selected(), { frame } = H.view;
    if (!canEdit(layer, 'peg')) return;
    H.change(labels['delete-key'], scene => { delete layerById(layer.id, scene).keys[frame]; });
  }

  function unique(base, used) {
    let candidate = base;
    for (let n = 2; used.has(candidate); n++) candidate = `${base}-${n}`;
    return candidate;
  }

  function addLayer(type) {
    const target = selected();
    if (H.view.playing || (type === 'peg' && !canEdit(target, 'drawing') && !canEdit(target, 'peg')) ||
        (type === 'effect' && !canEdit(target, 'drawing'))) return;
    const action = { drawing: 'add-drawing-layer', peg: 'add-peg', effect: 'add-transparency' }[type];
    const name = { drawing: 'Drawing', peg: `${target?.name}-P`, effect: 'Transparency' }[type];
    const id = H.change(labels[action], scene => {
      const id = unique(type === 'effect' ? 'transparency' : type, new Set(scene.layers.map(layer => layer.id)));
      const layer = { id, type, name: unique(name, new Set(scene.layers.map(layer => layer.name))), parent: null, visible: true, locked: false, exposures: {}, keys: {} };
      const index = scene.layers.findIndex(layer => layer.id === target?.id);
      const item = scene.layers[index];
      if (type === 'effect') {
        layer.parent = item.id;
        layer.effect = { type: 'transparency', opacity: 1 };
      } else if (type === 'peg') {
        layer.parent = item.parent;
        item.parent = id;
      }
      scene.layers.splice(index < 0 ? scene.layers.length : index + Number(type === 'effect'), 0, layer);
      return id;
    });
    if (type !== 'drawing') {
      for (let item = layerById(id); item; item = layerById(item.parent)) collapsed.delete(item.id);
      structureScene = null;
    }
    pick(H.view.frame, id);
  }

  function toggleLayer(id, key) {
    const layer = layerById(id);
    if (!layer || H.view.playing) return;
    const action = key === 'visible' ? (layer.visible ? 'Disable' : 'Enable') : (layer.locked ? 'Unlock' : 'Lock');
    H.change(`${action} ${layer.name}`, scene => { layerById(id, scene)[key] = !layer[key]; });
  }

  const commands = {
    'extend-exposure': extendExposure,
    'clear-exposure': clearExposure,
    'create-drawing': () => makeDrawing(false),
    'duplicate-drawing': () => makeDrawing(true),
    'add-key': () => { if (selected()) editKey(selected().id, H.view.frame); },
    'delete-key': deleteKey,
    'add-drawing-layer': () => addLayer('drawing'),
    'add-peg': () => addLayer('peg'),
    'add-transparency': () => addLayer('effect'),
  };
  for (const [name, run] of Object.entries(commands)) H.register(name, run);

  const bar = node('div', 'ht-toolbar');
  const tools = node('div', 'ht-tools');
  const inspector = node('div', 'ht-inspector');
  const scroll = node('div', 'ht-scroll');
  const menu = node('div', 'ht-menu');
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', 'Timing commands');
  menu.tabIndex = -1;
  menu.hidden = true;
  let menuTarget;
  bar.append(tools, inspector);
  mount.append(bar, scroll, menu);

  function commandButton(name, text = labels[name]) {
    const item = button(text, () => H.command(name), labels[name]);
    item.dataset.command = name;
    return item;
  }

  const addDrawing = commandButton('add-drawing-layer', '+ Drawing');
  const addPeg = commandButton('add-peg', '+ Peg');
  const addEffect = commandButton('add-transparency', '+ Effect');
  const extend = commandButton('extend-exposure', 'Extend');
  const clear = commandButton('clear-exposure', 'Clear');
  const create = commandButton('create-drawing', 'New Drawing');
  const duplicate = commandButton('duplicate-drawing', 'Duplicate');
  const addKey = commandButton('add-key', '+ Key');
  const removeKey = commandButton('delete-key', '− Key');
  const controls = node('div', 'ht-control-group');
  const exposureTools = node('div', 'ht-control-group');
  const keyTools = node('div', 'ht-control-group');
  controls.append(addDrawing, addPeg, addEffect);
  exposureTools.append(extend, clear, create, duplicate);
  keyTools.append(addKey, removeKey);
  tools.append(controls, exposureTools, keyTools);

  const targetLabel = node('strong', 'ht-target');
  const assignment = node('select', 'ht-assignment');
  assignment.setAttribute('aria-label', 'Drawing exposure');
  assignment.addEventListener('change', () => substitute(assignment.value || null));
  const assignLabel = node('label', 'ht-field', 'Exposure');
  assignLabel.append(assignment);
  const valueFields = node('div', 'ht-fields');
  const opacityFields = node('div', 'ht-fields');
  const fields = {};
  const fieldValues = new WeakMap();

  function numberField(parent, label, title, min, max, commit) {
    const wrapper = node('label', 'ht-field', label);
    const input = node('input');
    input.type = 'number';
    input.setAttribute('aria-label', title);
    input.step = 'any';
    if (min !== undefined) input.min = min;
    if (max !== undefined) input.max = max;
    function apply() {
      if (input.value && input.checkValidity()) commit(input.valueAsNumber, input.dataset.layer, Number(input.dataset.frame));
      input.value = fieldValues.get(input);
    }
    input.addEventListener('change', () => {
      if (!('studioHosted' in document.documentElement.dataset)) apply();
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        input.value = fieldValues.get(input);
      } else if (event.key === 'Enter') {
        if ('studioHosted' in document.documentElement.dataset) apply();
        else input.blur();
      }
    });
    wrapper.append(input);
    parent.append(wrapper);
    return input;
  }

  for (const [field, label, lower] of [['x', 'X'], ['y', 'Y'], ['r', 'R°'], ['s', 'Scale', 0.01]]) {
    fields[field] = numberField(valueFields, label, keyName[field], lower, undefined,
      (value, layer, frame) => editKey(layer, frame, field, value));
  }
  const opacity = numberField(opacityFields, 'Opacity %', 'Opacity percent', 0, 100, (value, id) => {
    if (!canEdit(layerById(id), 'effect')) return;
    H.change('Set Transparency Opacity', scene => { layerById(id, scene).effect.opacity = value / 100; });
  });
  inspector.append(targetLabel, assignLabel, valueFields, opacityFields);

  function availability() {
    const layer = selected(), { frame, playing } = H.view;
    const [first, last] = selectedRange();
    const drawing = canEdit(layer, 'drawing'), peg = canEdit(layer, 'peg');
    return {
      'extend-exposure': drawing && H.at(layer.id, first) && (first !== last || last < H.scene.length),
      'clear-exposure': drawing && Object.entries(layer.exposures).some(([n, id]) => n >= first && n <= last && id),
      'create-drawing': drawing,
      'duplicate-drawing': drawing && H.at(layer.id, frame),
      'add-key': peg && !layer.keys[frame], 'delete-key': peg && !!layer.keys[frame],
      'add-drawing-layer': !playing, 'add-peg': drawing || peg, 'add-transparency': drawing,
    };
  }

  let assignmentScene, assignmentLayer;
  function paintControls(force) {
    const layer = selected(), { frame, timing } = H.view;
    const sheet = timing === 'xsheet';
    const drawing = drawingColumn(layer), peg = !sheet && layer?.type === 'peg';
    const effect = !sheet && layer?.effect?.type === 'transparency';
    controls.hidden = sheet;
    exposureTools.hidden = !drawing;
    keyTools.hidden = !peg;
    assignLabel.hidden = !drawing;
    valueFields.hidden = !peg;
    opacityFields.hidden = !effect;
    const [first, last] = selectedRange();
    targetLabel.textContent = `${layer?.name ?? 'No layer'} · ${first === last ? `Fr ${frame}` : `Fr ${first}–${last}`}`;
    targetLabel.title = targetLabel.textContent;
    const enabled = availability();
    for (const item of tools.querySelectorAll('[data-command]')) item.disabled = !enabled[item.dataset.command];
    if (drawing) {
      if (assignmentScene !== H.scene || assignmentLayer !== layer.id) {
        assignment.replaceChildren(new Option('Blank', ''), ...Object.values(H.scene.drawings)
          .filter(item => item.layer === layer.id).map(item => new Option(item.name, item.id)));
        assignmentScene = H.scene;
        assignmentLayer = layer.id;
      }
      assignment.disabled = !canEdit(layer, 'drawing');
      assignment.value = H.at(layer.id, frame)?.id ?? '';
    }
    const setValue = (input, value, type) => {
      const sameCell = input.dataset.layer === layer.id && +input.dataset.frame === frame;
      input.dataset.layer = layer.id;
      input.dataset.frame = frame;
      input.disabled = !canEdit(layer, type);
      const display = +value.toFixed(3);
      const hosted = 'studioHosted' in document.documentElement.dataset;
      if (force || !sameCell || (hosted ? display !== fieldValues.get(input) : input !== document.activeElement)) input.value = display;
      fieldValues.set(input, display);
    };
    if (peg) {
      const values = localKey(layer, frame);
      for (const [field, input] of Object.entries(fields)) setValue(input, values[field], 'peg');
    }
    if (effect) setValue(opacity, layer.effect.opacity * 100, 'effect');
  }

  function layerTree() {
    const children = new Map();
    for (const layer of H.scene.layers) {
      if (!children.has(layer.parent)) children.set(layer.parent, []);
      children.get(layer.parent).push(layer);
    }
    const result = [];
    function descend(parent, depth) {
      for (const layer of children.get(parent) ?? []) {
        const hasChildren = children.has(layer.id);
        result.push({ layer, depth, hasChildren });
        if (hasChildren && !collapsed.has(layer.id)) descend(layer.id, depth + 1);
      }
    }
    descend(null, 0);
    return result;
  }

  function frameButton(frame, className) {
    const control = button(String(frame), null, `Frame ${frame}`, className);
    control.dataset.frame = frame;
    control.tabIndex = -1;
    return control;
  }

  function trackButton(layer, frame, sheet, marks) {
    const drawing = H.at(layer.id, frame);
    const start = drawing && (marks.has(frame) || (layer.exposures[frame - 1] ?? null) !== drawing.id);
    const end = drawing && (marks.has(frame + 1) || layer.exposures[frame + 1] !== drawing.id);
    const key = !!layer.keys[frame];
    const value = drawing ? `${drawing.name}${start ? '' : ', held'}` : key ? 'keyframe' : drawingColumn(layer) ? 'blank' : layer.type;
    const control = button(start ? drawing.name : '', null, `${layer.name}, frame ${frame}, ${value}`, 'ht-cell');
    control.dataset.frame = frame;
    control.dataset.layer = layer.id;
    control.tabIndex = -1;
    control.setAttribute('aria-pressed', 'false');
    if (drawing) {
      control.dataset.drawing = drawing.id;
      control.classList.toggle('is-start', !!start);
      control.classList.toggle('is-end', !!end);
      if (sheet && !start) control.classList.add('is-hold');
    }
    if (key) control.classList.add('is-key');
    return control;
  }

  function makeLayerName({ layer, depth, hasChildren }) {
    const group = node('div', 'ht-layer-line');
    const disclosure = hasChildren ? button(collapsed.has(layer.id) ? '▸' : '▾', () => {
      if (collapsed.has(layer.id)) collapsed.delete(layer.id);
      else collapsed.add(layer.id);
      anchor = null;
      structureScene = null;
      paint();
    }, `${collapsed.has(layer.id) ? 'Expand' : 'Collapse'} ${layer.name}`, 'ht-disclosure') : node('span', 'ht-disclosure-space');
    if (hasChildren) {
      disclosure.dataset.layerControl = `tree:${layer.id}`;
      disclosure.setAttribute('aria-expanded', String(!collapsed.has(layer.id)));
    }
    const choose = button(layer.name, () => pick(H.view.frame, layer.id), layer.name, 'ht-layer-name');
    choose.dataset.layerControl = `select:${layer.id}`;
    choose.dataset.layer = layer.id;
    const typeIcon = icon(layer.type, {
      drawing: 'M4 2h6l2 2v10H4zM10 2v3h2M6 8h4m-4 3h4', peg: 'm3 11 4-7 6 3-4 6zM7 4l2-2 3 2',
      effect: 'M2 13l4-9h4m-5 4h4m1 0 4 5m0-5-4 5', background: 'M2 3h12v10H2zm1 8 4-5 3 4 2-2 1 2',
      camera: 'M2 4h8v8H2zm8 3 4-3v8l-4-3', sound: 'M4 10V4l8-2v8M4 10c-5-1-5 4 0 2v-2zm8 0c-5-1-5 4 0 2v-2z',
    });
    choose.prepend(typeIcon);
    const visible = button('', () => toggleLayer(layer.id, 'visible'), `${layer.visible ? 'Hide' : 'Show'} ${layer.name}`, 'ht-layer-icon');
    visible.append(icon(layer.visible ? 'on' : 'off', { on: 'M1 8q7-10 14 0-7 10-14 0zm9 0a2 2 0 1 0-4 0 2 2 0 1 0 4 0', off: 'M1 8q7-10 14 0-7 10-14 0zM2 2l12 12' }));
    const lock = button('', () => toggleLayer(layer.id, 'locked'), `${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`, 'ht-layer-icon');
    lock.append(icon(layer.locked ? 'on' : 'off', { on: 'M4 7V5a4 4 0 0 1 8 0v2M3 7h10v7H3zm5 3v2', off: 'M5 7V5a3 3 0 0 1 6-1M3 7h10v7H3z' }));
    visible.setAttribute('aria-pressed', String(layer.visible));
    lock.setAttribute('aria-pressed', String(layer.locked));
    visible.dataset.layerControl = `visibility:${layer.id}`;
    lock.dataset.layerControl = `lock:${layer.id}`;
    group.style.setProperty('--depth', depth);
    group.classList.toggle('is-locked', layer.locked);
    group.append(disclosure, choose, visible, lock);
    layerButtons.set(layer.id, choose);
    return group;
  }

  function headerCell(row, kind, content) {
    const head = node('th', kind);
    if (typeof content === 'string') head.textContent = content;
    else if (content) head.append(content);
    row.append(head);
    return head;
  }

  function timeline(grid) {
    const ruler = grid.createTHead();
    ruler.className = 'hid-timeline-ruler hid-timeline-sticky-ruler';
    const head = ruler.insertRow();
    headerCell(head, 'hid-timeline-sticky-head ht-layer-heading', 'Layers');
    for (let frame = 1; frame <= H.scene.length; frame++) {
      const control = frameButton(frame, 'ht-frame');
      const cell = headerCell(head, 'ht-frame-head', control);
      const mark = node('span', 'ht-source');
      cell.append(mark);
      headers[frame] = { control, cell, mark };
    }
    const body = grid.createTBody();
    for (const item of layerTree()) {
      const { layer } = item;
      timelineRows.push(layer);
      const row = body.insertRow();
      row.dataset.track = layer.id;
      headerCell(row, 'hid-timeline-sticky-head ht-layer', makeLayerName(item)).scope = 'row';
      const cells = [], marks = new Set(layer.exposureKeys);
      for (let frame = 1; frame <= H.scene.length; frame++) {
        const control = trackButton(layer, frame, false, marks);
        row.insertCell().append(control);
        cells[frame] = control;
      }
      tracks.set(layer.id, cells);
    }
  }

  function xsheet(grid) {
    sheetColumns = H.scene.layers.filter(drawingColumn);
    const ruler = grid.createTHead();
    ruler.className = 'hid-timeline-ruler hid-timeline-sticky-ruler';
    const head = ruler.insertRow();
    headerCell(head, 'hid-timeline-sticky-head ht-sheet-corner', 'Fr');
    const marks = new Map();
    for (const layer of sheetColumns) {
      const choose = button(layer.name, () => pick(H.view.frame, layer.id), layer.name, 'ht-sheet-layer');
      choose.dataset.layerControl = `select:${layer.id}`;
      choose.dataset.layer = layer.id;
      headerCell(head, 'ht-sheet-head', choose).scope = 'col';
      layerButtons.set(layer.id, choose);
      tracks.set(layer.id, []);
      marks.set(layer.id, new Set(layer.exposureKeys));
    }
    const body = grid.createTBody();
    for (let frame = 1; frame <= H.scene.length; frame++) {
      const row = body.insertRow();
      const control = frameButton(frame, 'ht-frame');
      const cell = headerCell(row, 'hid-timeline-sticky-head ht-sheet-frame', control);
      cell.scope = 'row';
      headers[frame] = { control, cell, row };
      for (const layer of sheetColumns) {
        const track = trackButton(layer, frame, true, marks.get(layer.id));
        row.insertCell().append(track);
        tracks.get(layer.id)[frame] = track;
      }
    }
  }

  function focusTarget() {
    const active = document.activeElement;
    return mount.contains(active) ? {
      layer: active.dataset.layer, frame: +active.dataset.frame,
      control: active.dataset.layerControl, side: active.dataset.side,
    } : null;
  }

  function build() {
    const restore = focusTarget();
    const newMode = H.view.timing;
    const previousMode = mode;
    mode = newMode;
    mount.dataset.mode = mode;
    headers = [];
    tracks = new Map();
    layerButtons = new Map();
    timelineRows = [];
    sheetColumns = [];
    sourceNodes = [];
    currentNodes = [];
    rangeNodes = [];
    timeNodes = [];
    const grid = node('table', 'hid-timeline-sheet ht-grid');
    grid.setAttribute('aria-label', mode === 'timeline' ? 'Timeline tracks' : 'Xsheet drawing exposures');
    if (mode === 'timeline') timeline(grid);
    else xsheet(grid);
    scroll.replaceChildren(grid);
    if (mode !== previousMode) scroll.scrollTo(0, 0);
    structureScene = H.scene;
    if (restore?.control) {
      const control = Array.from(grid.querySelectorAll('[data-layer-control]')).find(item => item.dataset.layerControl === restore.control);
      control?.focus({ preventScroll: true });
    } else if (restore?.frame && !restore.side) {
      const control = tracks.get(restore.layer)?.[restore.frame] ?? headers[restore.frame]?.control;
      control?.focus({ preventScroll: true });
    }
    return restore?.side;
  }

  function activeTrack() {
    return tracks.get(H.view.layer) ?? (mode === 'xsheet' ? tracks.get(H.view.activeDrawing) : null);
  }

  function reveal(control) {
    if (!control) return;
    const axis = scroll.getBoundingClientRect(), bounds = control.getBoundingClientRect();
    const sticky = scroll.querySelector('tbody tr > th')?.offsetWidth ?? 0;
    if (bounds.left < axis.left + sticky) scroll.scrollLeft += bounds.left - axis.left - sticky;
    else if (bounds.right > axis.right - 2) scroll.scrollLeft += bounds.right - axis.right + 2;
    if (!control.closest('thead')) {
      const start = axis.top + (scroll.querySelector('thead')?.offsetHeight ?? 0);
      if (bounds.top < start) scroll.scrollTop += bounds.top - start;
      else if (bounds.bottom > axis.bottom - 2) scroll.scrollTop += bounds.bottom - axis.bottom + 2;
    }
  }

  function paintSelection() {
    for (const item of currentNodes) {
      item.classList.remove('is-current', 'is-current-layer');
      if (item.matches('button[aria-pressed]')) item.setAttribute('aria-pressed', 'false');
      if (item.matches('button[aria-current]')) item.removeAttribute('aria-current');
    }
    for (const item of rangeNodes) item.classList.remove('is-range');
    rangeNodes = [];
    for (const item of timeNodes) item.classList.remove('hid-timeline-cursor-cell');
    const { frame, layer } = H.view;
    const header = headers[frame], chosen = layerButtons.get(layer), track = activeTrack(), cell = track?.[frame];
    timeNodes = mode === 'timeline' ? timelineRows.map(item => tracks.get(item.id)[frame]) : [];
    if (mode === 'timeline' && header) timeNodes.push(header.cell);
    for (const item of timeNodes) item.classList.add('hid-timeline-cursor-cell');
    currentNodes = [header?.cell, header?.control, header?.row, chosen, cell].filter(Boolean);
    header?.control.setAttribute('aria-current', 'step');
    header?.cell.classList.add('is-current');
    header?.row?.classList.add('is-current');
    chosen?.classList.add('is-current-layer');
    if (cell && track === tracks.get(layer)) {
      cell.classList.add('is-current');
      cell.setAttribute('aria-pressed', 'true');
      const [first, last] = selectedRange();
      if (first !== last) for (let n = first; n <= last; n++) {
        track[n].classList.add('is-range');
        rangeNodes.push(track[n]);
      }
    }
    scroll.querySelector('.ht-cell[tabindex="0"]')?.setAttribute('tabindex', '-1');
    scroll.querySelector('.ht-frame[tabindex="0"]')?.setAttribute('tabindex', '-1');
    if (cell) cell.tabIndex = 0;
    if (header) header.control.tabIndex = 0;
  }

  function setExtent(side, amount) {
    H.patch({ onion: { [side]: clamp(amount, 1, 3) } });
  }

  const handles = Object.fromEntries(['before', 'after'].map(side => {
    const title = side === 'before' ? 'Previous onion skin extent' : 'Next onion skin extent';
    const control = button(side === 'before' ? '◀' : '▶', null, title, 'ht-extent');
    control.dataset.side = side;
    control.setAttribute('role', 'slider');
    control.setAttribute('aria-valuemin', '1');
    control.setAttribute('aria-valuemax', '3');
    control.addEventListener('keydown', event => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (step === undefined && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const direction = side === 'before' && (event.key === 'ArrowRight' || event.key === 'ArrowLeft') ? -1 : 1;
      setExtent(side, event.key === 'Home' ? 1 : event.key === 'End' ? 3 : H.view.onion[side] + step * direction);
    });
    return [side, control];
  }));

  function paintOnion(restore) {
    for (const mark of sourceNodes) { mark.textContent = ''; mark.removeAttribute('data-source'); mark.removeAttribute('title'); }
    sourceNodes = [];
    const { frame, stage, onion, playing } = H.view;
    if (mode === 'timeline') {
      for (const { frame: source, drawing, side } of H.sources()) {
        const mark = headers[source].mark;
        mark.dataset.source = side;
        mark.textContent = drawing.name;
        mark.title = `${side === 'previous' ? 'Previous' : 'Next'} onion skin: frame ${source}, ${drawing.name}`;
        sourceNodes.push(mark);
      }
    }
    const show = mode === 'timeline' && stage === 'camera' && onion.enabled && onion.mode === 'frames' && !playing;
    for (const [side, handle] of Object.entries(handles)) {
      const limit = onion[side];
      const endpoint = frame + limit * (side === 'before' ? -1 : 1);
      const parent = show ? headers[clamp(endpoint, 1, H.scene.length)]?.cell : null;
      if (parent && handle.parentNode !== parent) {
        const focused = document.activeElement === handle || restore === side;
        parent.append(handle);
        if (focused) handle.focus({ preventScroll: true });
      } else if (!parent) handle.remove();
      handle.setAttribute('aria-valuenow', limit);
      handle.setAttribute('aria-valuetext', `${limit} ${limit === 1 ? 'frame' : 'frames'}`);
    }
  }

  let lastFrame, lastLayer, lastMode;
  function paint(force = false) {
    const { timing, frame, layer } = H.view;
    const rebuilt = structureScene !== H.scene || timing !== mode;
    if (timing !== mode || (layer !== lastLayer && anchor?.layer !== layer) || H.view.playing) anchor = null;
    const restore = rebuilt ? build() : null;
    paintSelection();
    paintOnion(restore);
    paintControls(force);
    if (!drag?.last && (frame !== lastFrame || layer !== lastLayer || lastMode !== mode)) {
      reveal(activeTrack()?.[frame] ?? headers[frame]?.control);
    }
    lastFrame = frame;
    lastLayer = layer;
    lastMode = mode;
  }

  function closeMenu(restore) {
    if (menu.hidden) return;
    menu.hidden = true;
    if (restore) menuTarget?.focus({ preventScroll: true });
    menuTarget = null;
  }

  function openMenu(event, target) {
    event.preventDefault();
    menuTarget = target;
    const layer = selected();
    const names = layer?.type === 'peg' ? ['add-key', 'delete-key', 'add-peg'] : drawingColumn(layer)
      ? ['extend-exposure', 'clear-exposure', 'create-drawing', 'duplicate-drawing', ...(mode === 'timeline' ? ['add-peg', 'add-transparency'] : [])]
      : ['add-drawing-layer'];
    const enabled = availability();
    menu.replaceChildren(...names.map(name => {
      const item = button(labels[name], () => { closeMenu(true); H.command(name); });
      item.disabled = !enabled[name];
      return item;
    }));
    menu.hidden = false;
    const bounds = target.getBoundingClientRect();
    menu.style.left = `${clamp(event.clientX || bounds.left, 4, Math.max(4, innerWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${clamp(event.clientY || bounds.bottom, 4, Math.max(4, innerHeight - menu.offsetHeight - 4))}px`;
    (menu.querySelector('button:not(:disabled)') ?? menu).focus();
  }

  function trackContext(event, target) {
    const layer = target.dataset.layer || H.view.layer;
    const frame = Number(target.dataset.frame) || H.view.frame;
    const [first, last] = selectedRange();
    const range = layer === H.view.layer && frame >= first && frame <= last && first !== last;
    if (!range) pick(frame, layer);
    openMenu(event, target);
  }

  scroll.addEventListener('contextmenu', event => {
    const target = event.target.closest('.ht-cell, .ht-layer-name, .ht-sheet-layer');
    if (target) trackContext(event, target);
  });
  document.addEventListener('pointerdown', event => { if (!menu.contains(event.target)) closeMenu(false); });
  document.addEventListener('keydown', event => {
    if (!menu.hidden && event.key === 'Escape') { event.preventDefault(); closeMenu(true); }
  });
  scroll.addEventListener('scroll', () => closeMenu(false));

  function eventCell(event) {
    return event.target.closest('.ht-cell, .ht-frame');
  }
  function cellLayer(cell) {
    return cell.dataset.layer || H.view.layer;
  }

  scroll.addEventListener('click', event => {
    const target = eventCell(event);
    if (target && !event.defaultPrevented) pick(+target.dataset.frame, cellLayer(target), event.shiftKey);
  });

  scroll.addEventListener('keydown', event => {
    const target = eventCell(event);
    if (!target || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      trackContext(event, target);
      return;
    }
    const vertical = mode === 'xsheet';
    const time = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    const layerKeys = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    const ordered = vertical ? sheetColumns : timelineRows;
    let frame = +target.dataset.frame, layer = cellLayer(target);
    const timeKey = time.indexOf(event.key), layerKey = layerKeys.indexOf(event.key);
    if (event.key === 'Home') frame = 1;
    else if (event.key === 'End') frame = H.scene.length;
    else if (timeKey >= 0) frame = clamp(frame + (timeKey === 0 ? -1 : 1), 1, H.scene.length);
    else if (layerKey >= 0 && target.dataset.layer) {
      const index = ordered.findIndex(item => item.id === layer);
      layer = ordered[clamp(index + (layerKey === 0 ? -1 : 1), 0, ordered.length - 1)]?.id ?? layer;
    } else return;
    event.preventDefault();
    pick(frame, layer, event.shiftKey && layerKey === -1);
    const next = target.dataset.layer ? tracks.get(layer)?.[frame] : headers[frame]?.control;
    next?.focus({ preventScroll: true });
    reveal(next);
  });

  scroll.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.shiftKey || drag) return;
    const target = eventCell(event), handle = event.target.closest('.ht-extent');
    if (!handle && (!target || event.pointerType === 'touch')) return;
    if (handle) {
      event.preventDefault();
      const side = handle.dataset.side;
      drag = { id: event.pointerId, handle, side, x: event.clientX, amount: H.view.onion[side], size: handle.parentNode.offsetWidth };
      handle.focus({ preventScroll: true });
      scroll.setPointerCapture(event.pointerId);
    } else {
      // Capture only after movement so a normal click keeps its native target.
      drag = { id: event.pointerId, frame: +target.dataset.frame, layer: cellLayer(target) };
    }
  });

  scroll.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (drag.handle) {
      const direction = drag.side === 'before' ? -1 : 1;
      const amount = clamp(drag.amount + direction * Math.round((event.clientX - drag.x) / drag.size), 1, 3);
      if (amount !== H.view.onion[drag.side]) setExtent(drag.side, amount);
      return;
    }
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.ht-cell, .ht-frame');
    const frame = Number(target?.dataset.frame);
    if (!frame || !scroll.contains(target) || (target.dataset.layer && target.dataset.layer !== drag.layer) || frame === (drag.last ?? drag.frame)) return;
    if (!scroll.hasPointerCapture(event.pointerId)) scroll.setPointerCapture(event.pointerId);
    anchor = { frame: drag.frame, layer: drag.layer };
    drag.last = frame;
    H.patch({ frame, layer: drag.layer });
  });

  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const previous = drag;
    drag = null;
    if (scroll.hasPointerCapture(event.pointerId)) scroll.releasePointerCapture(event.pointerId);
    if (previous.last) {
      const cell = activeTrack()?.[H.view.frame];
      cell?.focus({ preventScroll: true });
      reveal(cell);
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) window.addEventListener(type, endDrag);

  H.subscribe(() => {
    if (!menu.hidden && (H.view.timing !== mode || H.view.layer !== lastLayer || H.view.frame !== lastFrame)) closeMenu(false);
    paint();
  });
  paint();
})();
