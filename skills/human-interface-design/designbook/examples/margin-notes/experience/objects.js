'use strict';

window.PagesObjects = (() => {
  const labels = {text: 'Text Box', shape: 'Shape', image: 'Image', table: 'Table', chart: 'Chart'};
  const sizes = {text: [175, 82], shape: [144, 106], image: [204, 145], table: [270, 114], chart: [240, 166]};
  const shapes = {rectangle: 'Rectangle', rounded: 'Rounded Rectangle', ellipse: 'Ellipse', triangle: 'Triangle'};
  const pointers = {nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0]};
  const sample = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180"><rect width="280" height="180" fill="#eae0c5"/><circle cx="211" cy="51" r="23" fill="#c77a58"/><path fill="#a2a69d" d="M0 111 69 48l51 48 41-32 70 65 49-17v68H0z"/><path fill="#535d53" d="m0 131 47-15 35 13 45-15 41 18 56-10 56 24v34H0z"/><path d="m119 179 76-48m-39 48 62-32" fill="none" stroke="#d6c9aa" stroke-width="3"/></svg>`);
  const node = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), {className: cls, textContent: text});
  const button = (title, action, id = '') => Object.assign(node('button', '', title), {type: 'button', onclick: action, id});
  const workspace = () => window.PagesWorkspace;
  const round = value => Math.round(value * 100) / 100;
  const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
  const toUnits = value => value * PagesLayout.units / 72;
  const toPoints = value => round(value * 72 / PagesLayout.units);
  const objectElement = id => document.getElementById(`object-${id}`);
  const inEditor = target => workspace().active()?.id === target.documentId;
  const targetOf = object => ({documentId: workspace().active().id, objectId: object.id});
  let popover, dataDialog, fileInput, drag;
  const tabs = new WeakMap();

  function defaults(kind, value) {
    switch (kind) {
      case 'text': return {text: 'Text', fontSize: 18, align: 'left', color: '#303039'};
      case 'shape': return {shape: value, fill: '#bd6e46', text: '', color: '#ffffff', fontSize: 16, align: 'center'};
      case 'image': return value;
      case 'table': return {cells: [['Observation', 'Time', 'Weather'], ['East window', '06:40', 'Rain'], ['South path', '08:10', 'Clear']], header: value};
      case 'chart': return {title: 'Observations', chart: value, rows: [['Morning', 4], ['Noon', 7], ['Evening', 3]], fill: '#a45a3b'};
    }
  }

  function update(target, mutate) {
    if (!inEditor(target)) return false;
    return workspace().transact(draft => {
      const index = draft.objects.findIndex(item => item.id === target.objectId);
      return index >= 0 && mutate(draft.objects[index], draft.objects, index);
    });
  }

  function change(target, patch) {
    return update(target, object => {
      if (Object.keys(patch).every(key => object[key] === patch[key])) return false;
      Object.assign(object, patch);
    });
  }

  function choose(id) {
    if (workspace().selection()?.objectId !== id) workspace().select({kind: 'object', objectId: id});
    objectElement(id)?.focus({preventScroll: true});
  }

  function fixedPage(page) {
    return {pageId: page.id, pageNumber: page.number, sectionId: page.sectionId, blockId: undefined, offset: undefined, anchorTop: undefined};
  }

  function insertTarget() {
    const app = workspace();
    if (!app.active()) return null;
    const selected = app.selection();
    const page = (selected?.kind === 'text' && app.views().pageAt(selected.blockId, selected.start)) || app.currentPage();
    return page && {documentId: app.active().id, pageId: page.id, pageNumber: page.number};
  }

  function insert(kind, value, target = insertTarget()) {
    if (!target || !inEditor(target)) return;
    workspace().flushText();
    const projection = workspace().views();
    const page = projection.page(target.pageId) ??
      (target.pageId.startsWith('flow-') ? projection.pages[Math.min(target.pageNumber, projection.pages.length) - 1] : undefined);
    if (!page) { status('The insertion page is no longer in the document.'); return; }
    const id = PagesDocuments.id();
    const [width, height] = sizes[kind];
    const wp = workspace().active().kind === 'word-processing';
    const {geometry} = page;
    const offset = page.objects.length % 5 * 19;
    const x = wp ? (geometry.width - geometry.margins.right) * PagesLayout.units - width - offset : geometry.margins.left * PagesLayout.units + offset;
    const y = (wp ? (page.fragments[0]?.top ?? (page.picture ? 284 : geometry.margins.top * PagesLayout.units + 22)) :
      geometry.margins.top * PagesLayout.units + 22) + offset;
    const frame = bounded({x, y, width, height, rotation: 0}, geometry);
    if (!workspace().transact(draft => {
      draft.objects.push({id, kind, ...fixedPage(page), ...frame, wrap: 'none', wrapSpacing: 12, ...defaults(kind, value)});
    })) return;
    choose(id);
    objectElement(id)?.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }

  function bounds(frame) {
    const angle = frame.rotation * Math.PI / 180;
    const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    const w = frame.width * c + frame.height * s, h = frame.height * c + frame.width * s;
    return {x: frame.x + (frame.width - w) / 2, y: frame.y + (frame.height - h) / 2, width: w, height: h};
  }

  function bounded(frame, geometry) {
    const paperW = geometry.width * PagesLayout.units, paperH = geometry.height * PagesLayout.units;
    frame.width = Math.max(24, frame.width);
    frame.height = Math.max(22, frame.height);
    const rotated = bounds(frame);
    const scale = Math.min(1, paperW / rotated.width, paperH / rotated.height);
    const width = frame.width * scale, height = frame.height * scale;
    const cx = clamp(frame.x + frame.width / 2, rotated.width * scale / 2, paperW - rotated.width * scale / 2);
    const cy = clamp(frame.y + frame.height / 2, rotated.height * scale / 2, paperH - rotated.height * scale / 2);
    return {x: round(cx - width / 2), y: round(cy - height / 2), width: round(width), height: round(height), rotation: round(frame.rotation)};
  }

  function anchorShift(object, page) {
    if (!object.blockId) return 0;
    const anchored = fragment => fragment.p.id === object.blockId;
    const fragment = page.fragments.find(fragment => anchored(fragment) && object.offset < fragment.end) ??
      page.fragments.findLast(anchored);
    const top = fragment?.top ?? object.anchorTop ?? 0;
    return top - (object.anchorTop ?? top);
  }

  function displayedFrame(object, page) {
    if (!object.blockId) return object;
    return bounded({...object, y: object.y + anchorShift(object, page)}, page.geometry);
  }

  function storeFrame(target, object, page, frame, patch) {
    if (object.blockId) frame.y = round(frame.y - anchorShift(object, page));
    return change(target, patch ? {...frame, ...patch} : frame);
  }

  function fitFrame(object, geometry) {
    let frame = bounded({...object}, geometry);
    const caption = object.kind === 'image' && object.caption;
    if (!caption && !['text', 'shape', 'table'].includes(object.kind)) return frame;
    const probe = node('div', 'object-size-probe');
    const width = frame.width;
    probe.style.width = `${width}px`;
    render(probe, {object, mode: 'proof'});
    document.body.append(probe);
    const needed = Math.ceil(probe.firstElementChild.getBoundingClientRect().height * 100) / 100 + (caption ? 24 : 0);
    probe.remove();
    if (needed > frame.height) frame = bounded({...frame, height: needed}, geometry);
    return frame.height >= needed && frame.width >= width - .01 ? frame : null;
  }

  function fitContent(object, page, placement = object) {
    const visible = displayedFrame(placement, page);
    const frame = fitFrame(visible === placement ? object : {...object, ...visible}, page.geometry);
    if (frame && placement.blockId) frame.y = round(frame.y - anchorShift(placement, page));
    return frame;
  }

  function resize(target, object, page, frame) {
    const fitted = fitFrame({...object, ...frame}, page.geometry);
    if (!fitted) {
      status('This content does not fit on the page at that width and angle.');
      return false;
    }
    storeFrame(target, object, page, fitted);
    return true;
  }

  function changeContent(target, patch) {
    if (!inEditor(target)) return;
    const {object, page} = workspace().views().object(target.objectId);
    const frame = fitContent({...object, ...patch}, page, object);
    if (!frame) return 'This content does not fit on the page. Widen the object or reduce the amount of text.';
    change(target, {...frame, ...patch});
  }

  function svg(tag, properties, text = '') {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(properties)) el.setAttribute(key, value);
    el.textContent = text;
    return el;
  }

  function chartGraphic(item) {
    const chart = svg('svg', {viewBox: '0 0 240 166', role: 'img', 'aria-label': `${item.title}: ${item.rows.map(([label, value]) => `${label} ${value}`).join(', ')}`});
    chart.append(svg('text', {x: 120, y: 19, class: 'object-chart-title', 'text-anchor': 'middle'}, item.title));
    const horizontal = item.chart === 'bar';
    const min = Math.min(0, ...item.rows.map(row => row[1]));
    const max = Math.max(0, ...item.rows.map(row => row[1]));
    const ratio = value => (value - min) / (max - min || 1);
    const span = 110 / item.rows.length;
    const base = horizontal ? 68 + ratio(0) * 150 : 137 - ratio(0) * 102;
    chart.append(svg('line', horizontal ? {x1: base, x2: base, y1: 26, y2: 146, stroke: '#929296'} :
      {x1: 28, x2: 228, y1: base, y2: base, stroke: '#929296'}));
    item.rows.forEach(([label, value], index) => {
      const short = label.length > 14 ? `${label.slice(0, 13)}…` : label;
      if (horizontal) {
        const y = 29 + index * span, end = 68 + ratio(value) * 150;
        chart.append(svg('text', {x: 64, y: y + span * .58, 'text-anchor': 'end'}, short),
          svg('rect', {x: Math.min(base, end), y, width: Math.abs(end - base), height: span * .66, fill: item.fill}),
          svg('text', {x: end + (value < 0 ? -3 : 3), y: y + span * .52, 'text-anchor': value < 0 ? 'end' : 'start'}, String(value)));
      } else {
        const cell = 192 / item.rows.length, x = 32 + (index + .5) * cell, end = 137 - ratio(value) * 102;
        chart.append(svg('rect', {x: x - cell * .27, y: Math.min(base, end), width: cell * .54, height: Math.abs(base - end), fill: item.fill}),
          svg('text', {x, y: end + (value < 0 ? 10 : -4), 'text-anchor': 'middle'}, String(value)),
          svg('text', {x, y: 158, 'text-anchor': 'middle'}, short));
      }
    });
    return chart;
  }

  function render(box, {object, page, mode}) {
    const frame = page && object.blockId ? displayedFrame(object, page) : object;
    if (frame !== object) Object.assign(box.style, {left: `${frame.x}px`, top: `${frame.y}px`, width: `${frame.width}px`, height: `${frame.height}px`});
    const content = node('div', `object-content object-${object.kind}`);
    const {kind} = object;
    if (kind === 'text' || kind === 'shape') {
      const text = node('div', 'object-copy', object.text);
      text.style.color = object.color;
      text.style.fontSize = `${object.fontSize}px`;
      text.style.textAlign = object.align;
      if (kind === 'shape') {
        const fill = node('div', `object-fill object-shape-${object.shape}`);
        fill.style.background = object.fill;
        content.append(fill);
      }
      content.append(text);
    } else if (kind === 'image') {
      const figure = node('figure');
      figure.style.setProperty('--object-image-fit', object.fit ?? 'contain');
      const image = Object.assign(node('img'), {src: object.src, alt: object.alt, draggable: false});
      figure.append(image);
      if (object.caption) figure.append(node('figcaption', '', object.caption));
      content.append(figure);
    } else if (kind === 'table') {
      const table = node('table');
      table.setAttribute('aria-label', 'Observation table');
      content.append(table);
      for (const [r, cells] of object.cells.entries()) {
        const row = table.insertRow();
        for (const [c, value] of cells.entries()) {
          const cell = node(!r && object.header ? 'th' : 'td', '', value);
          if (cell.tagName === 'TH') cell.scope = 'col';
          if (mode === 'edit') Object.assign(cell.dataset, {r, c});
          row.append(cell);
        }
      }
    } else if (kind === 'chart') content.append(chartGraphic(object));
    box.classList.add('pages-object');
    box.append(content);
    if (mode !== 'edit') return;
    box.id = `object-${object.id}`;
    box.tabIndex = 0;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', kind === 'image' && object.alt ? `Image: ${object.alt}` : labels[kind]);
    box.setAttribute('aria-description', 'Arrow keys move the object. Enter edits its content. Delete removes it.');
    for (const corner of Object.keys(pointers)) {
      const handle = node('span', 'object-handle');
      handle.dataset.handle = corner;
      handle.setAttribute('aria-hidden', 'true');
      box.append(handle);
    }
    box.onfocus = () => {
      if (workspace().selection()?.objectId !== object.id) workspace().select({kind: 'object', objectId: object.id});
    };
    box.onpointerdown = event => startDrag(event, box, object, page);
    box.ondblclick = event => {
      const cell = event.target.closest('[data-r]');
      editContent(object, cell && `object-data-${cell.dataset.r}-${cell.dataset.c}`);
    };
    box.onkeydown = event => {
      if (event.altKey || event.ctrlKey || event.metaKey || drag) return;
      const delta = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[event.key];
      if (delta) {
        const step = toUnits(event.shiftKey ? 10 : 1), [dx, dy] = delta;
        storeFrame(targetOf(object), object, page, bounded({...frame, x: frame.x + dx * step, y: frame.y + dy * step}, page.geometry));
      } else if (event.key === 'Enter') editContent(object);
      else if (event.key === 'Delete' || event.key === 'Backspace') {
        workspace().select(null);
        update(targetOf(object), (_, all, index) => { all.splice(index, 1); });
      } else if (event.key === 'Escape') {
        workspace().select(null);
        document.getElementById('canvas').focus({preventScroll: true});
      } else return;
      event.preventDefault();
    };
  }

  function startDrag(event, box, object, page) {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    event.preventDefault();
    const target = targetOf(object);
    const handle = pointers[event.target.dataset.handle];
    if (document.activeElement?.matches('.object-panel input')) document.activeElement.blur();
    if (!box.isConnected) {
      box = objectElement(object.id);
      ({object, page} = workspace().views().object(target.objectId));
    }
    const capture = box.contains(event.target) ? event.target : box;
    if (workspace().selection()?.objectId !== object.id) workspace().select({kind: 'object', objectId: object.id});
    const {width} = box.closest('.paper').getBoundingClientRect();
    const scale = width / (page.geometry.width * PagesLayout.units);
    const start = [event.clientX, event.clientY];
    const {x, y, width: w, height: h, rotation} = displayedFrame(object, page);
    const original = {x, y, width: w, height: h, rotation};
    const angle = rotation * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
    const events = new AbortController();
    const {signal} = events;
    let frame = original;
    function paint(next) {
      Object.assign(box.style, {left: `${next.x}px`, top: `${next.y}px`, width: `${next.width}px`, height: `${next.height}px`});
    }
    function finish(commit) {
      const changed = frame !== original;
      events.abort();
      drag = null;
      delete box.dataset.dragging;
      if (capture.hasPointerCapture(event.pointerId)) capture.releasePointerCapture(event.pointerId);
      if (changed) {
        paint(original);
        if (commit && box.isConnected) {
          if (handle) resize(target, object, page, frame);
          else storeFrame(target, object, page, frame);
        }
      }
      if (box.isConnected || commit && inEditor(target)) choose(object.id);
    }
    drag = {cancel: () => finish(false)};
    window.addEventListener('pointermove', move => {
      if (move.pointerId !== event.pointerId) return;
      const dx = (move.clientX - start[0]) / scale, dy = (move.clientY - start[1]) / scale;
      if (frame === original && Math.hypot(dx, dy) < 3 / scale) return;
      let next = {...original, x: x + dx, y: y + dy};
      if (handle) {
        const [hx, hy] = handle;
        const dw = Math.max(24 - w, hx * (dx * c + dy * s)), dh = Math.max(22 - h, hy * (dy * c - dx * s));
        next = {...original, width: w + dw, height: h + dh,
          x: x + (hx * dw * c - hy * dh * s - dw) / 2, y: y + (hx * dw * s + hy * dh * c - dh) / 2};
      }
      frame = bounded(next, page.geometry);
      box.dataset.dragging = '';
      paint(frame);
    }, {signal});
    window.addEventListener('pointerup', up => { if (up.pointerId === event.pointerId) finish(true); }, {signal});
    document.addEventListener('lostpointercapture', lost => { if (lost.pointerId === event.pointerId) finish(false); }, {signal, capture: true});
    window.addEventListener('pointercancel', cancel => { if (cancel.pointerId === event.pointerId) finish(false); }, {signal});
    capture.setPointerCapture(event.pointerId);
  }

  function field(id, label, value, apply, {type = 'text', min, max, unit} = {}) {
    const input = Object.assign(node('input'), {id: `object-${id}`, type, value});
    if (min !== undefined) input.min = min;
    if (max !== undefined) input.max = max;
    if (type === 'number') input.step = 'any';
    input.onchange = () => {
      if (!input.validity.valid || (type === 'number' && !input.value)) input.value = value;
      else if (input.value !== String(value)) apply(type === 'number' ? input.valueAsNumber : input.value);
    };
    input.onkeydown = event => {
      if (event.key === 'Escape') {
        input.value = value;
        event.preventDefault();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && input.value === String(value)) {
        event.preventDefault();
        if (event.shiftKey) workspace().redo();
        else workspace().undo();
      } else if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        input.onchange();
      }
    };
    const row = node('label', 'paper-field');
    row.append(node('span', '', label), input);
    if (unit) row.append(node('span', 'object-unit', unit));
    return row;
  }

  function choice(id, label, options, value, apply) {
    const row = node('label', 'paper-field');
    const input = Object.assign(node('select'), {id: `object-${id}`});
    for (const [key, name] of Object.entries(options)) input.add(new Option(name, key));
    input.value = value;
    input.onchange = () => apply(input.value);
    row.append(node('span', '', label), input);
    return row;
  }

  function group(panel, name, ...controls) {
    const set = node('fieldset', 'object-fields');
    set.append(node('legend', '', name), ...controls);
    panel.append(set);
  }

  function arrange(panel, item, target) {
    const {object, page} = item;
    const frame = displayedFrame(object, page);
    const changeTo = patch => change(target, patch);
    const wp = workspace().active().kind === 'word-processing';
    if (wp) {
      const anchor = page.fragments.findLast(fragment => fragment.top <= frame.y) ?? page.fragments[0];
      const placement = node('div', 'object-segments');
      const stay = button('Stay on Page', () => {
        if (object.blockId) changeTo({...fixedPage(page), ...frame});
      }, 'object-stay');
      const move = button('Move with Text', () => {
        if (!object.blockId) changeTo({pageId: undefined, pageNumber: undefined, sectionId: undefined, blockId: anchor.p.id, offset: anchor.start, anchorTop: anchor.top, wrap: 'none'});
      }, 'object-move');
      stay.setAttribute('aria-pressed', String(!object.blockId));
      move.setAttribute('aria-pressed', String(!!object.blockId));
      move.disabled = !anchor;
      placement.append(stay, move);
      const wrap = choice('wrap', 'Text Wrap', {none: 'None', around: 'Around', 'above-below': 'Above and Below'}, object.wrap, value => changeTo({wrap: value}));
      const spacing = field('spacing', 'Spacing', toPoints(object.wrapSpacing), value => changeTo({wrapSpacing: toUnits(value)}), {type: 'number', min: 0, max: 60, unit: 'pt'});
      if (object.blockId || page.continued || object.pageId !== page.id) {
        group(panel, 'Object Placement', placement, node('p', 'object-note', 'Wrap is available on fixed section-start and manual-break pages.'));
      } else group(panel, 'Object Placement', placement, wrap, ...(object.wrap === 'none' ? [] : [spacing]));
    } else group(panel, 'Object Placement', node('p', 'object-note', 'Stay on Page'));

    const layer = node('div', 'object-layer');
    const positions = ['Back', 'Backward', 'Forward', 'Front'];
    const at = page.objects.findIndex(item => item.id === object.id);
    positions.forEach((title, index) => {
      const desired = [0, at - 1, at + 1, page.objects.length - 1][index];
      const control = button(title, () => update(target, (current, all, from) => {
        const nextTo = all.findIndex(item => item.id === page.objects[desired].id);
        all.splice(from, 1);
        all.splice(nextTo, 0, current);
      }), `object-layer-${index}`);
      control.disabled = desired < 0 || desired >= page.objects.length || desired === at;
      layer.append(control);
    });
    group(panel, 'Layer Order', layer);
    const geometry = (key, label, size = false) => field(key, label, toPoints(frame[key]), value => {
      const next = {...frame, [key]: toUnits(value)};
      if (size) {
        if (!resize(target, object, page, next)) document.getElementById(`object-${key}`).value = toPoints(frame[key]);
      } else storeFrame(target, object, page, bounded(next, page.geometry));
    }, {type: 'number', min: size ? 1 : undefined, unit: 'pt'});
    group(panel, 'Size', geometry('width', 'Width', true), geometry('height', 'Height', true));
    group(panel, 'Position', geometry('x', 'X'), geometry('y', 'Y'));
    group(panel, 'Rotate', field('rotation', 'Angle', frame.rotation, value => {
      if (!resize(target, object, page, {...frame, rotation: value})) document.getElementById('object-rotation').value = frame.rotation;
    }, {type: 'number', min: -360, max: 360, unit: '°'}));
  }

  function inspect(container, item) {
    const {object, page} = item;
    const target = targetOf(object);
    const {kind} = object;
    const middle = {text: 'Text', shape: 'Text', image: 'Image', table: 'Table', chart: 'Chart'}[kind];
    const choices = ['Style', middle, 'Arrange'];
    const activeTab = choices.includes(tabs.get(container)) ? tabs.get(container) : 'Arrange';
    const nav = node('div', 'inspector-tabs object-tabs');
    const panel = node('div', 'object-panel');
    panel.id = 'object-panel';
    nav.setAttribute('role', 'group');
    nav.setAttribute('aria-label', `${labels[kind]} formatting`);
    for (const title of choices) {
      const option = button(title, () => {
        tabs.set(container, title);
        workspace().select({kind: 'object', objectId: object.id});
        document.getElementById(option.id)?.focus();
      }, `object-tab-${title.toLowerCase()}`);
      option.setAttribute('aria-pressed', String(title === activeTab));
      option.setAttribute('aria-controls', panel.id);
      nav.append(option);
    }
    container.append(nav, panel);
    const changeTo = patch => change(target, patch);
    const changeAndFit = (key, value) => {
      const error = changeContent(target, {[key]: value});
      if (error) {
        status(error);
        workspace().select({kind: 'object', objectId: object.id});
        document.getElementById(`object-${key === 'fontSize' ? 'font-size' : key}`)?.focus();
      }
    };
    const edit = () => editContent(object);
    if (activeTab === 'Arrange') arrange(panel, item, target);
    else if (activeTab === 'Style') {
      if (kind === 'shape') group(panel, 'Shape', choice('shape', 'Shape', shapes, object.shape, value => changeAndFit('shape', value)),
        field('fill', 'Fill', object.fill, value => changeTo({fill: value}), {type: 'color'}));
      else if (kind === 'chart') group(panel, 'Series', field('fill', 'Color', object.fill, value => changeTo({fill: value}), {type: 'color'}));
      else if (kind === 'table') group(panel, 'Table Style', choice('header', 'Header Row', {true: 'Show', false: 'Hide'}, String(object.header), value => changeAndFit('header', value === 'true')));
      else if (kind === 'image') group(panel, 'Image Fit', choice('fit', 'Content', {contain: 'Fit', cover: 'Fill'}, object.fit ?? 'contain', value => changeTo({fit: value})));
      else group(panel, 'Text Style', field('color', 'Color', object.color, value => changeTo({color: value}), {type: 'color'}));
    } else if (kind === 'text' || kind === 'shape') {
      group(panel, 'Text', button('Edit Text…', edit, 'object-edit'), field('font-size', 'Size', toPoints(object.fontSize), value => changeAndFit('fontSize', toUnits(value)), {type: 'number', min: 8, max: 144, unit: 'pt'}),
        choice('align', 'Alignment', {left: 'Left', center: 'Center', right: 'Right'}, object.align, value => changeTo({align: value})),
        field('color', 'Color', object.color, value => changeTo({color: value}), {type: 'color'}));
    } else if (kind === 'image') {
      group(panel, 'Image', field('alt', 'Description', object.alt, value => changeTo({alt: value})), field('caption', 'Caption', object.caption, value => changeAndFit('caption', value)),
        button('Replace Image…', () => pickImage(target), 'object-replace-image'));
    } else if (kind === 'chart') {
      group(panel, 'Chart', choice('chart', 'Type', {column: '2D Column', bar: '2D Bar'}, object.chart, value => changeTo({chart: value})),
        field('title', 'Title', object.title, value => changeTo({title: value})), button('Edit Chart Data…', edit, 'object-edit'));
    } else group(panel, 'Table', button('Edit Table Data…', edit, 'object-edit'));
    if (activeTab === 'Arrange' && !page.continued && page.wrapObjects?.includes(object)) {
      panel.append(node('p', 'object-note', 'Text wraps around the object’s outer bounds.'));
    }
  }

  function editContent(object, firstField) {
    const target = targetOf(object);
    const origin = document.activeElement?.id;
    const {kind} = object;
    if (kind === 'image') {
      editDialog('Image Details', target, origin, form => {
        const alt = draftField('Description', 'image-description', object.alt);
        const caption = draftField('Caption', 'image-caption', object.caption);
        form.append(alt.row, caption.row);
        return () => changeContent(target, {alt: alt.input.value, caption: caption.input.value});
      });
    } else if (kind === 'text' || kind === 'shape') {
      editDialog(kind === 'text' ? 'Edit Text Box' : 'Edit Shape Text', target, origin, form => {
        const text = Object.assign(node('textarea'), {id: 'object-content-text', value: object.text, rows: 5});
        const label = node('label', 'object-draft-field', 'Text');
        label.append(text);
        form.append(label);
        return () => changeContent(target, {text: text.value});
      });
    } else {
      editDialog(kind === 'chart' ? 'Edit Chart Data' : 'Edit Table Data', target, origin,
        form => buildGrid(form, kind, kind === 'chart' ? object.rows : object.cells, target), firstField);
    }
  }

  function draftField(title, id, value, type = 'text') {
    const row = Object.assign(node('label', 'object-draft-field', title), {htmlFor: `object-${id}`});
    const input = Object.assign(node('input'), {id: `object-${id}`, type, value});
    if (type === 'number') Object.assign(input, {step: 'any', required: true, min: -999999, max: 999999});
    row.append(input);
    return {row, input};
  }

  function buildGrid(form, kind, source, target) {
    const chart = kind === 'chart';
    const grid = node('div', 'object-data-grid');
    const cells = [];
    function addRow(values) {
      const r = cells.length;
      const row = node('div', 'object-data-row');
      row.style.setProperty('--object-cols', values.length);
      const fields = values.map((value, c) => {
        const title = chart ? `${c === 0 ? 'Category' : 'Value'} ${r + 1}` : `Row ${r + 1}, Column ${c + 1}`;
        const field = draftField(title, `data-${r}-${c}`, value, chart && c === 1 ? 'number' : 'text');
        row.append(field.row);
        return field.input;
      });
      grid.append(row);
      cells.push(fields);
      return fields[0];
    }
    for (const row of source) addRow(row);
    const actions = node('div', 'object-data-actions');
    const add = button('Add Row', () => {
      addRow(chart ? ['', '0'] : Array(source[0].length).fill('')).focus();
      updateActions();
    });
    const remove = button('Remove Last Row', () => {
      cells.pop();
      grid.lastElementChild.remove();
      if (cells.length === 1) cells[0][0].focus();
      updateActions();
    });
    function updateActions() {
      add.disabled = cells.length >= (chart ? 6 : 8);
      remove.disabled = cells.length <= 1;
    }
    updateActions();
    actions.append(add, remove);
    form.append(grid, actions);
    return () => {
      const values = cells.map(row => row.map(input => input.type === 'number' ? input.valueAsNumber : input.value));
      if (values.length === source.length && values.every((row, r) => row.every((value, c) => value === source[r][c]))) return;
      if (chart) change(target, {rows: values});
      else return changeContent(target, {cells: values});
    };
  }

  function editDialog(title, target, origin, build, firstField) {
    if (dataDialog?.open) return;
    const dialog = node('dialog', 'object-data-dialog');
    dataDialog = dialog;
    dialog.setAttribute('aria-labelledby', 'object-dialog-title');
    const heading = Object.assign(node('h2', '', title), {id: 'object-dialog-title'});
    const form = node('form');
    const apply = build(form);
    const error = node('p', 'object-edit-error');
    error.setAttribute('role', 'alert');
    form.append(error);
    const footer = node('footer', 'object-dialog-footer');
    footer.append(button('Cancel', () => dialog.close()), Object.assign(node('button', 'object-done', 'Done'), {type: 'submit'}));
    form.append(footer);
    form.onsubmit = event => {
      event.preventDefault();
      const message = apply();
      if (typeof message === 'string') error.textContent = message;
      else dialog.close();
    };
    dialog.append(heading, form);
    dialog.addEventListener('close', () => {
      dialog.remove();
      dataDialog = null;
      if (inEditor(target)) (document.getElementById(origin) ?? objectElement(target.objectId))?.focus({preventScroll: true});
    }, {once: true});
    document.body.append(dialog);
    dialog.showModal();
    (document.getElementById(firstField) ?? form.querySelector('input,textarea'))?.focus();
  }

  function status(text) { document.getElementById('status').textContent = text; }

  async function readImage(file) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
      throw new Error('Choose a PNG, JPEG, or WebP image up to 20 MB.');
    }
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.src = url;
    try {
      try { await image.decode(); } catch { throw new Error('This file could not be opened as an image.'); }
      let scale = Math.min(1, 800 / Math.max(image.naturalWidth, image.naturalHeight));
      const alt = file.name.replace(/\.[^.]+$/, '');
      if (scale === 1 && file.size <= 150000) {
        const src = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('This image file could not be read.'));
          reader.readAsDataURL(file);
        });
        return {src, alt, caption: ''};
      }
      const canvas = node('canvas');
      const ctx = canvas.getContext('2d');
      let src;
      do {
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        src = canvas.toDataURL('image/webp', .82);
        scale /= 2;
      } while (src.length > 220000);
      return {src, alt, caption: ''};
    } finally { URL.revokeObjectURL(url); }
  }

  function pickImage(target) {
    if (!target) return;
    if (!fileInput) {
      fileInput = Object.assign(node('input'), {type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true});
      fileInput.setAttribute('aria-label', 'Choose image file');
      document.body.append(fileInput);
    }
    fileInput.value = '';
    fileInput.onchange = async () => {
      const file = fileInput.files[0];
      if (!file) return;
      try {
        const image = await readImage(file);
        if (!inEditor(target)) return;
        if (target.objectId) change(target, {src: image.src});
        else insert('image', image, target);
      } catch (error) {
        if (inEditor(target)) status(error.name === 'Error' ? error.message : 'This file could not be opened as an image.');
      }
    };
    fileInput.click();
  }

  function dismissPopover(focus) {
    if (!popover) return;
    const {menu, owner} = popover;
    menu.remove();
    popover = null;
    owner.setAttribute('aria-expanded', 'false');
    owner.removeAttribute('aria-controls');
    if (focus) owner.focus({preventScroll: true});
  }

  function toolbarChoice(key, trigger) {
    const insertMenu = trigger.closest('#insert-menu');
    const owner = insertMenu ? document.getElementById('insert') : trigger;
    if (insertMenu) {
      insertMenu.hidden = true;
      owner.setAttribute('aria-expanded', 'false');
    }
    if (popover?.owner === owner) { dismissPopover(true); return; }
    dismissPopover(false);
    const target = insertTarget();
    if (!target) return;
    const commit = (kind, value) => { dismissPopover(true); insert(kind, value, target); };
    if (key === 'text') { insert('text', null, target); return; }
    const menu = node('div', 'object-popover');
    menu.id = 'object-insert-popover';
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', `Insert ${key}`);
    const options = {
      shape: Object.entries(shapes).map(([value, title]) => [title, () => commit('shape', value), `object-tile-shape object-shape-${value}`]),
      table: [['Headers', () => commit('table', true), 'object-tile-table with-header'], ['Basic', () => commit('table', false), 'object-tile-table']],
      chart: [['2D Column', () => commit('chart', 'column'), 'object-tile-chart'], ['2D Bar', () => commit('chart', 'bar'), 'object-tile-chart is-bar']],
      media: [['Insert Sample Illustration', () => commit('image', {src: sample, alt: 'Layered hills and an evening sun', caption: ''})],
        ['Choose Image File…', () => { dismissPopover(true); pickImage(target); }]]
    }[key];
    for (const [title, action, icon] of options) {
      const option = button(title, action);
      if (icon) { const miniature = node('span', icon); miniature.setAttribute('aria-hidden', 'true'); option.prepend(miniature); }
      menu.append(option);
    }
    menu.classList.toggle('object-options-grid', key !== 'media');
    menu.onkeydown = event => {
      const buttons = [...menu.children];
      const at = buttons.indexOf(event.target);
      const next = {ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1}[event.key];
      if (next == null) return;
      event.preventDefault();
      buttons[(next + buttons.length) % buttons.length].focus();
    };
    document.body.append(menu);
    const rect = owner.getBoundingClientRect();
    menu.style.left = `${clamp(rect.left, 6, document.documentElement.clientWidth - menu.offsetWidth - 6)}px`;
    menu.style.top = `${Math.max(6, rect.bottom + menu.offsetHeight <= innerHeight ? rect.bottom + 4 : rect.top - menu.offsetHeight - 4)}px`;
    popover = {menu, owner};
    owner.setAttribute('aria-expanded', 'true');
    owner.setAttribute('aria-controls', menu.id);
    menu.firstElementChild.focus();
  }

  function attachToolbar(container) {
    const keys = ['table', 'chart', 'text', 'shape', 'media'];
    for (const trigger of container.querySelectorAll('[data-pages-insert]')) {
      const key = trigger.dataset.pagesInsert;
      if (!keys.includes(key)) continue;
      if (key !== 'text' && !trigger.closest('#insert-menu')) trigger.setAttribute('aria-expanded', 'false');
      trigger.onclick = () => toolbarChoice(key, trigger);
    }
  }

  document.addEventListener('pointerdown', event => {
    if (popover && !popover.menu.contains(event.target) && !popover.owner.contains(event.target)) dismissPopover(false);
  });
  document.addEventListener('focusin', event => {
    if (popover && !popover.menu.contains(event.target) && !popover.owner.contains(event.target)) dismissPopover(false);
  });
  window.addEventListener('resize', () => dismissPopover(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (drag || popover)) {
      event.preventDefault();
      if (drag) drag.cancel();
      else dismissPopover(true);
    }
  }, true);

  // One edge envelope per page makes the same exclusion available to pagination,
  // editing, and output. Interior holes and text following an anchor are not measured here.
  function wrap(body, geometry, fixedObjects) {
    if (!fixedObjects?.some(object => object.wrap && object.wrap !== 'none')) return;
    const w = (geometry.width - geometry.margins.left - geometry.margins.right) * PagesLayout.units;
    const h = (geometry.height - geometry.margins.top - geometry.margins.bottom) * PagesLayout.units;
    const left = geometry.margins.left * PagesLayout.units, top = geometry.margins.top * PagesLayout.units;
    const zones = [];
    let towardRight = 0;
    for (const object of fixedObjects) {
      if (!object.wrap || object.wrap === 'none' || object.blockId) continue;
      const {x, y, width, height} = bounds(object);
      const space = object.wrapSpacing;
      const a = clamp(x - left - space, 0, w), b = clamp(x + width - left + space, 0, w);
      const from = clamp(y - top - space, 0, h), to = clamp(y + height - top + space, 0, h);
      if (b <= a || to <= from) continue;
      if (object.wrap === 'around') towardRight += (a + b - w) * (to - from);
      zones.push({a, b, from, to, wide: object.wrap === 'above-below'});
    }
    if (!zones.length) return;
    const right = towardRight >= 0;
    const stops = [...new Set(zones.flatMap(({from, to}) => [from, to]))].sort((a,b) => a - b);
    const xAt = depth => `${round(right ? w - depth : depth)}px`;
    const edge = xAt(0);
    const outline = [`${edge} ${round(stops[0])}px`];
    for (let i = 1; i < stops.length; i++) {
      const from = stops[i - 1], to = stops[i];
      const depth = zones.reduce((max, zone) => zone.from <= from && zone.to >= to ? Math.max(max, zone.wide ? w : right ? w - zone.a : zone.b) : max, 0);
      outline.push(`${xAt(depth)} ${round(from)}px`, `${xAt(depth)} ${round(to)}px`);
    }
    outline.push(`${edge} ${round(stops.at(-1))}px`);
    const spacer = node('div', 'object-wrap-float');
    spacer.setAttribute('aria-hidden', 'true');
    Object.assign(spacer.style, {float: right ? 'right' : 'left', width: `${w}px`, height: `${stops.at(-1)}px`, shapeOutside: `polygon(${outline.join(',')})`});
    body.classList.add('has-object-wrap');
    body.prepend(spacer);
  }

  return Object.freeze({attachToolbar, render, inspect, wrap, fitContent});
})();
