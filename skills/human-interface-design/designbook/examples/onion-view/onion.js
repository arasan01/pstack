(() => {
  'use strict';

  const poseIds = ['A1', 'A2', 'A3', 'A4', 'A5'];
  const identity = { x: 0, y: 0, r: 0, s: 1 };
  const layerTypes = new Set(['drawing', 'peg', 'background', 'camera', 'sound', 'effect']);
  const drawingLayer = { id: 'tern', name: 'Tern', type: 'drawing', parent: 'tern-peg', visible: true, locked: false, exposures: {}, keys: {} };
  const blankLayer = (id, name, type) => ({ id, name, type, parent: null, visible: true, locked: false, exposures: {}, keys: {} });
  const fixtureDrawings = Object.fromEntries(poseIds.map(id => [id, { id, layer: 'tern', name: id, asset: `pose-${id.toLowerCase()}`, strokes: [] }]));
  const flightKeys = {
    1: { x: -159, y: 24, r: 1, s: 1 },
    4: { x: -98, y: 22, r: 7, s: 1 },
    5: { x: -57, y: 17, r: 8, s: 1 },
    6: { x: 0, y: 0, r: 0, s: 1 },
    7: { x: 55, y: -19, r: -10, s: 1 },
    8: { x: 102, y: -32, r: -17, s: 1 },
    12: { x: 159, y: -20, r: -27, s: 1 },
  };
  const flightExposures = Object.fromEntries(['A1', 'A1', 'A2', 'A2', 'A3', 'A3', 'A3', 'A4', 'A4', 'A5', 'A5', 'A5'].map((id, index) => [index + 1, id]));
  const defaultPalette = [
    { id: 'ink', name: 'Ink', value: '#2c3636' },
    { id: 'plumage', name: 'Plumage', value: '#e5dad0' },
    { id: 'wing', name: 'Wing', value: '#9eaba6' },
    { id: 'beak', name: 'Beak', value: '#ce7845' },
  ];
  const peg = { ...blankLayer('tern-peg', 'Flight-Peg', 'peg'), keys: flightKeys };
  const tern = { ...drawingLayer, exposures: flightExposures };
  const libraryFixture = [
    { id: 'flight-cycle', name: 'Tern Takeoff', layers: [peg, tern], drawings: fixtureDrawings, palette: defaultPalette, width: 740, height: 416 },
  ];
  const sceneBase = { fps: 24, length: 12, width: 740, height: 416, palette: defaultPalette, templates: libraryFixture };
  let scene = structuredClone({
    ...sceneBase, name: 'Tern_Takeoff',
    layers: [peg, tern, { ...blankLayer('ground', 'Ground', 'background'), locked: true }], drawings: fixtureDrawings,
  });
  let view = {
    frame: 6, layer: 'tern', activeDrawing: 'tern', stage: 'camera', timing: 'timeline', dock: 'onion',
    tool: 'select', workspace: 'Default',
    onion: { enabled: true, mode: 'frames', before: 1, after: 1, opacity: 1, prevColor: '#e6676f', nextColor: '#84c576' },
    draft: null, playing: false, libraryFolder: 'templates', librarySelection: 'flight-cycle', libraryQuery: '', libraryFrame: 1,
  };
  let savedScene = scene;
  let filename = '';
  const previous = [], next = [];
  const subscribers = new Set();
  const commands = new Map();
  const layerById = id => scene.layers.find(layer => layer.id === id);
  const getOwn = (object, key) => Object.hasOwn(object, key) ? object[key] : undefined;
  const frameInScene = frame => Math.max(1, Math.min(scene.length, Math.round(frame)));
  const dirty = () => scene !== savedScene;

  function emit() {
    for (const callback of subscribers) callback(H);
  }

  function reconcileView() {
    const layer = layerById(view.layer);
    const activeLayer = layerById(view.activeDrawing);
    const active = layer?.type === 'drawing' ? layer : activeLayer?.type === 'drawing' ? activeLayer : scene.layers.find(item => item.type === 'drawing');
    view = { ...view, frame: frameInScene(view.frame), layer: layer?.id ?? active?.id ?? scene.layers[0]?.id ?? null, activeDrawing: active?.id ?? null };
  }

  function change(label, mutate) {
    const updated = structuredClone(scene);
    const result = mutate(updated);
    if (JSON.stringify(updated) === JSON.stringify(scene)) return result;
    previous.push({ scene, label });
    next.length = 0;
    scene = updated;
    reconcileView();
    emit();
    return result;
  }

  function traverseHistory(from, to) {
    if (!from.length) return;
    const record = from.pop();
    to.push({ scene, label: record.label });
    scene = record.scene;
    view = { ...view, playing: false };
    reconcileView();
    emit();
    return record.label;
  }

  function at(layerId, frame) {
    const id = layerById(layerId)?.exposures[frame];
    return typeof id === 'string' ? getOwn(scene.drawings, id) ?? null : null;
  }

  function interpolate(keys, frame) {
    if (keys[frame]) return keys[frame];
    let start = -Infinity, end = Infinity;
    for (const point in keys) {
      const number = Number(point);
      if (number < frame && number > start) start = number;
      if (number > frame && number < end) end = number;
    }
    const a = keys[start], b = keys[end];
    if (!a || !b) return a ?? b ?? identity;
    const t = (frame - start) / (end - start);
    const mix = field => a[field] + (b[field] - a[field]) * t;
    return { x: mix('x'), y: mix('y'), r: mix('r'), s: mix('s') };
  }

  function transform(layerId, frame, layers = scene.layers) {
    const find = id => layers.find(layer => layer.id === id);
    let layer = find(layerId);
    if (!layer) return { ...identity };
    let { x, y, r, s } = interpolate(layer.keys, frame);
    const visited = new Set([layer.id]);
    while (layer.parent && !visited.has(layer.parent)) {
      layer = find(layer.parent);
      if (!layer) break;
      visited.add(layer.id);
      if (layer.type === 'peg' && !layer.visible) continue;
      const parent = interpolate(layer.keys, frame);
      const angle = parent.r * Math.PI / 180;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      [x, y] = [parent.x + parent.s * (x * cos - y * sin), parent.y + parent.s * (x * sin + y * cos)];
      r += parent.r;
      s *= parent.s;
    }
    return { x, y, r, s };
  }

  function sources() {
    const { activeDrawing, frame, onion, stage, playing } = view;
    const layer = layerById(activeDrawing);
    if (!onion.enabled || playing || !layer?.visible) return [];
    const byDrawing = stage === 'drawing' || onion.mode === 'drawings';
    const result = [];
    for (const [direction, side, limit] of [[-1, 'previous', onion.before], [1, 'next', onion.after]]) {
      const seen = byDrawing ? new Set([layer.exposures[frame]]) : null;
      for (let n = frame + direction, count = 0; n >= 1 && n <= scene.length && count < limit; n += direction) {
        const id = layer.exposures[n];
        if (seen?.has(id)) continue;
        seen?.add(id);
        if (!byDrawing) count += 1;
        const drawing = at(layer.id, n);
        if (!drawing) continue;
        result.push({ frame: n, drawing, side });
        if (byDrawing) count += 1;
      }
    }
    return result;
  }

  const H = window.H = {
    get scene() { return scene; },
    get view() { return view; },
    get dirty() { return dirty(); },
    get canUndo() { return previous.length > 0; },
    get canRedo() { return next.length > 0; },
    patch(partial) {
      view = { ...view, ...partial, onion: partial.onion ? { ...view.onion, ...partial.onion } : view.onion };
      reconcileView();
      emit();
    },
    change, at, transform, sources,
    subscribe(callback) {
      subscribers.add(callback);
      return () => subscribers.delete(callback);
    },
    register(name, callback) { commands.set(name, callback); },
    command(name, ...args) { return commands.get(name)?.(...args); },
  };

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const control = (text, callback, className) => {
    const button = element('button', className, text);
    button.type = 'button';
    button.addEventListener('click', callback);
    return button;
  };
  const report = message => {
    const status = document.getElementById('h-status');
    if (status) status.textContent = message;
  };

  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isText = value => typeof value === 'string' && value.trim().length > 0;
  const isInteger = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  const isColor = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
  const isId = value => isText(value) && !Object.hasOwn(Object.prototype, value);
  const validFrame = frame => /^[1-9]\d*$/.test(frame);
  const poseAsset = /^pose-a[1-5]$/;
  const format = { scene: 'harmony-preview-scene', template: 'harmony-preview-template' };
  const extension = kind => `.harmony-${kind}.json`;

  function validPalette(palette) {
    return Array.isArray(palette) && palette.every(entry => isRecord(entry) && isId(entry.id) && isText(entry.name) && isColor(entry.value))
      && new Set(palette.map(entry => entry.id)).size === palette.length;
  }

  function validDrawing(drawing) {
    return isRecord(drawing) && isId(drawing.id) && isText(drawing.name) && isId(drawing.layer)
      && (drawing.asset === undefined || typeof drawing.asset === 'string' && poseAsset.test(drawing.asset))
      && Array.isArray(drawing.strokes) && drawing.strokes.every(stroke => isRecord(stroke)
        && isId(stroke.color) && Number.isFinite(stroke.width) && stroke.width > 0 && isText(stroke.tool)
        && Array.isArray(stroke.points) && stroke.points.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)));
  }

  function validContent({ layers, drawings }, length = Infinity) {
    if (!Array.isArray(layers) || !isRecord(drawings)) return false;
    const indexed = new Map();
    for (const layer of layers) {
      if (!isRecord(layer) || !isId(layer.id) || indexed.has(layer.id) || !layerTypes.has(layer.type) || !isText(layer.name)
        || typeof layer.visible !== 'boolean' || typeof layer.locked !== 'boolean' || !isRecord(layer.keys) || !isRecord(layer.exposures)) return false;
      indexed.set(layer.id, layer);
      const valid = frame => validFrame(frame) && Number(frame) <= length;
      if (!Object.entries(layer.keys).every(([frame, key]) => valid(frame) && isRecord(key)
        && ['x', 'y', 'r', 's'].every(field => Number.isFinite(key[field])))) return false;
      if (!Object.entries(layer.exposures).every(([frame, id]) => valid(frame)
        && (id === null || isId(id) && drawings[id]?.layer === layer.id))) return false;
      if (layer.exposureKeys !== undefined && (!Array.isArray(layer.exposureKeys)
        || !layer.exposureKeys.every(frame => Number.isInteger(frame) && valid(frame)))) return false;
    }
    for (const layer of layers) {
      const visited = new Set([layer.id]);
      let parent = layer.parent;
      while (parent !== null) {
        if (!indexed.has(parent) || visited.has(parent)) return false;
        visited.add(parent);
        parent = indexed.get(parent).parent;
      }
    }
    return Object.entries(drawings).every(([id, drawing]) => id === drawing?.id && validDrawing(drawing) && indexed.has(drawing.layer));
  }

  function validTemplate(item) {
    return isRecord(item) && isId(item.id) && isText(item.name) && validPalette(item.palette)
      && (item.width === undefined || isInteger(item.width, 1, 8192)) && (item.height === undefined || isInteger(item.height, 1, 8192))
      && Array.isArray(item.layers) && item.layers.length > 0 && validContent(item, 9999);
  }

  function parseFile(text, kind) {
    const file = JSON.parse(text);
    if (file?.format !== format[kind] || file.version !== 1) throw new Error(`Choose a Harmony preview ${kind} file.`);
    const data = file[kind];
    const valid = kind === 'template' ? validTemplate(data) : isRecord(data) && isText(data.name)
      && isInteger(data.fps, 1, 120) && isInteger(data.length, 1, 9999) && isInteger(data.width, 1, 8192) && isInteger(data.height, 1, 8192)
      && validContent(data, data.length) && validPalette(data.palette) && Array.isArray(data.templates) && data.templates.every(validTemplate)
      && new Set(data.templates.map(item => item.id)).size === data.templates.length;
    if (!valid) throw new Error(`This ${kind} contains invalid layer, drawing, or timing data.`);
    return data;
  }

  function fileBase(name) {
    return name.replace(/[\\/:*?\"<>|\u0000-\u001f]/g, '_').trim().replace(/\.+$/, '') || 'Untitled';
  }

  function download(data, kind, name) {
    const blob = new Blob([JSON.stringify({ format: format[kind], version: 1, [kind]: data }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = element('a');
    link.href = url;
    link.download = fileBase(name) + extension(kind);
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attributes = {}) => {
    const node = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  };
  const slots = layer => [layer.exposures, layer.keys];
  const duration = template => template.layers.reduce((last, layer) => {
    for (const track of slots(layer)) for (const frame in track) last = Math.max(last, Number(frame));
    return last;
  }, 1);
  const uniqueId = (base, occupied) => {
    let id = base;
    for (let index = 2; occupied.has(id); index += 1) id = `${base}-${index}`;
    occupied.add(id);
    return id;
  };
  const displayName = (base, occupied) => {
    let name = base;
    for (let index = 2; occupied.has(name); index += 1) name = `${base} ${index}`;
    occupied.add(name);
    return name;
  };

  function placeTemplate(template) {
    const offset = H.view.frame - 1;
    const last = offset + duration(template);
    if (last > 9999) {
      report('Move the playhead earlier to place this template.');
      return;
    }
    const selection = H.change(`Place ${template.name}`, scene => {
      const layers = new Set(scene.layers.map(layer => layer.id));
      const names = new Set(scene.layers.map(layer => layer.name));
      const drawings = new Set(Object.keys(scene.drawings));
      const colors = new Set(scene.palette.map(color => color.id));
      const layerIds = new Map(template.layers.map(layer => [layer.id, uniqueId(layer.id, layers)]));
      const drawingIds = new Map(Object.keys(template.drawings).map(id => [id, uniqueId(id, drawings)]));
      const paletteIds = new Map();
      for (const color of template.palette) {
        const matching = scene.palette.find(entry => entry.id === color.id && entry.value === color.value);
        const id = matching ? matching.id : uniqueId(color.id, colors);
        if (!matching) scene.palette.push({ ...color, id });
        paletteIds.set(color.id, id);
      }
      for (const drawing of Object.values(template.drawings)) {
        const id = drawingIds.get(drawing.id);
        scene.drawings[id] = { ...structuredClone(drawing), id, layer: layerIds.get(drawing.layer) };
        for (const stroke of scene.drawings[id].strokes) stroke.color = paletteIds.get(stroke.color) ?? stroke.color;
      }
      const inserted = template.layers.map(layer => {
        const copy = structuredClone(layer);
        copy.id = layerIds.get(layer.id);
        copy.name = displayName(layer.name, names);
        copy.parent = layerIds.get(layer.parent) ?? null;
        copy.exposures = Object.fromEntries(Object.entries(copy.exposures).map(([frame, id]) => [Number(frame) + offset, drawingIds.get(id) ?? null]));
        copy.keys = Object.fromEntries(Object.entries(copy.keys).map(([frame, key]) => [Number(frame) + offset, key]));
        if (copy.exposureKeys) copy.exposureKeys = copy.exposureKeys.map(frame => frame + offset);
        return copy;
      });
      const index = scene.layers.findIndex(layer => layer.id === H.view.layer);
      scene.layers.splice(Math.max(0, index), 0, ...inserted);
      scene.length = Math.max(scene.length, last);
      return inserted.find(layer => layer.type === 'drawing')?.id ?? inserted[0].id;
    });
    H.patch({ layer: selection });
    report(`${template.name} placed at frame ${offset + 1}.`);
  }

  function captureTemplate(name) {
    const source = H.view.layer;
    return H.change('Create library template', scene => {
      const included = new Set([source]);
      let size;
      do {
        size = included.size;
        for (const layer of scene.layers) if (included.has(layer.parent)) included.add(layer.id);
      } while (size !== included.size);
      const id = uniqueId('template', new Set(scene.templates.map(item => item.id)));
      const layers = scene.layers.filter(layer => included.has(layer.id)).map(layer => ({
        ...structuredClone(layer), parent: included.has(layer.parent) ? layer.parent : null,
      }));
      const drawings = Object.fromEntries(Object.entries(scene.drawings).filter(([, drawing]) => included.has(drawing.layer)));
      scene.templates.push({
        id, name, layers, drawings: structuredClone(drawings), palette: structuredClone(scene.palette),
        width: scene.width, height: scene.height,
      });
      return id;
    });
  }

  function exposeDrawing(drawing) {
    const target = H.scene.layers.find(layer => layer.id === H.view.activeDrawing);
    if (!target || target.locked) return;
    const frame = H.view.frame;
    H.change('Expose library drawing', scene => {
      const layer = scene.layers.find(item => item.id === target.id);
      let id = drawing.id;
      if (drawing.layer !== layer.id) {
        id = uniqueId(drawing.id, new Set(Object.keys(scene.drawings)));
        const names = new Set(Object.values(scene.drawings).filter(item => item.layer === layer.id).map(item => item.name));
        scene.drawings[id] = { ...structuredClone(drawing), id, name: displayName(drawing.name, names), layer: layer.id };
      }
      layer.exposures[frame] = id;
    });
    H.patch({ layer: target.id });
    report(`${drawing.name} exposed on ${target.name} at frame ${frame}.`);
  }

  function drawThumbnail(preview, drawing, palette) {
    if (drawing.asset) {
      const use = svg('use', { href: `#${drawing.asset}` });
      use.classList.add('h-lib-pose');
      for (const color of palette) {
        if (['ink', 'plumage', 'wing', 'beak'].includes(color.id)) use.style.setProperty(`--${color.id}`, color.value);
      }
      preview.append(use);
    }
    const colors = new Map(palette.map(color => [color.id, color.value]));
    for (const { points, color, width } of drawing.strokes) {
      const ink = colors.get(color) ?? 'currentColor';
      if (points.length === 1) {
        preview.append(svg('circle', { cx: points[0][0], cy: points[0][1], r: width / 2, fill: ink }));
      } else if (points.length > 1) {
        preview.append(svg('polyline', { points: points.map(point => point.join(',')).join(' '), fill: 'none', stroke: ink, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      }
    }
  }

  function buildPreview(item, template, frame) {
    const width = item.width ?? H.scene.width, height = item.height ?? H.scene.height;
    const preview = svg('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
    if (!template) {
      drawThumbnail(preview, item, H.scene.palette);
      return preview;
    }
    for (let i = item.layers.length - 1; i >= 0; i -= 1) {
      const layer = item.layers[i];
      const id = layer.exposures[frame];
      const drawing = typeof id === 'string' ? getOwn(item.drawings, id) : null;
      if (!layer.visible || !drawing) continue;
      const { x, y, r, s } = transform(layer.id, frame, item.layers);
      const [cx, cy] = drawing.asset ? [376, 235] : [width / 2, height / 2];
      const group = svg('g', { transform: `translate(${x} ${y}) translate(${cx} ${cy}) rotate(${r}) scale(${s}) translate(${-cx} ${-cy})` });
      drawThumbnail(group, drawing, item.palette);
      preview.append(group);
    }
    return preview.childElementCount ? preview : null;
  }

  function mountLibrary(root) {
    const chrome = element('div', 'h-lib-tools');
    const find = element('input', 'h-lib-search');
    find.type = 'search';
    find.placeholder = 'Search Library';
    find.setAttribute('aria-label', 'Search Library');
    find.addEventListener('input', () => H.patch({ libraryQuery: find.value, libraryFrame: 1 }));
    const tools = element('details', 'h-lib-menu');
    const summary = element('summary', '', '☰');
    summary.setAttribute('aria-label', 'Library View Menu');
    const menu = element('div', 'h-lib-menu-items');
    const action = (name, callback) => control(name, () => {
      tools.open = false;
      summary.focus({ preventScroll: true });
      callback();
    });
    const create = action('Create Template from Selection…', () => {
      const layer = H.scene.layers.find(item => item.id === H.view.layer);
      openDialog('Create Template', [{ name: 'name', label: 'Name', value: layer.name }], 'Create', values => {
        H.patch({ libraryFolder: 'templates', librarySelection: captureTemplate(values.name), libraryQuery: '', libraryFrame: 1 });
        report(`${values.name} added to the Library.`);
      });
    });
    const upload = action('Import Template…', () => H.command('import-files'));
    const exportTemplate = action('Export Selected Template…', () => {
      const item = H.scene.templates.find(template => template.id === H.view.librarySelection);
      download(item, 'template', item.name);
      report(`Download requested: ${fileBase(item.name) + extension('template')}.`);
    });
    menu.append(create, upload, exportTemplate);
    tools.append(summary, menu);
    chrome.append(tools, find);

    const browser = element('div', 'h-lib-browser');
    const folders = element('div', 'h-lib-folders');
    folders.setAttribute('aria-label', 'Library folders');
    const options = new Map([['templates', 'Harmony Advanced Library'], ['drawings', 'Scene Drawings']]);
    const folderButtons = new Map();
    for (const [id, name] of options) {
      const button = control(name, () => H.patch({ libraryFolder: id, librarySelection: null, libraryFrame: 1 }), 'h-lib-folder');
      folderButtons.set(id, button);
      folders.append(button);
    }
    const list = element('div', 'h-lib-items');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', 'Library items');
    browser.append(folders, list);

    const details = element('div', 'h-lib-details');
    const preview = element('div', 'h-lib-preview');
    const caption = element('div', 'h-lib-caption');
    const title = element('strong', 'h-lib-title');
    const meta = element('div', 'h-lib-meta');
    caption.append(title, meta);
    const scrub = element('input', 'h-lib-scrub');
    scrub.type = 'range';
    scrub.min = '1';
    scrub.setAttribute('aria-label', 'Template preview frame');
    scrub.addEventListener('input', () => H.patch({ libraryFrame: Number(scrub.value) }));
    const footer = element('div', 'h-lib-footer');
    const place = control('Place at Frame', () => {
      if (!selected) return;
      if (H.view.libraryFolder === 'templates') placeTemplate(selected);
      else exposeDrawing(selected);
    });
    const target = element('span', 'h-lib-target');
    const playback = control('Play Preview', () => {
      if (previewTimer !== null) stopPreview();
      else {
        playback.textContent = 'Pause Preview';
        previewTimer = window.setInterval(() => {
          const frame = H.view.libraryFrame;
          const end = duration(selected);
          H.patch({ libraryFrame: frame < end ? frame + 1 : 1 });
        }, 1000 / H.scene.fps);
      }
    });
    const previewControls = element('div', 'h-lib-preview-controls');
    previewControls.append(playback, scrub);
    details.append(preview, caption, previewControls);
    footer.append(target, place);
    root.classList.add('h-library');
    root.append(chrome, browser, details, footer);

    let selected, lastScene, lastFolder, lastSelection, lastQuery, lastPreview, lastFrame, lastPreviewScene;
    let previewTimer = null;
    function stopPreview() {
      if (previewTimer === null) return;
      window.clearInterval(previewTimer);
      previewTimer = null;
      playback.textContent = 'Play Preview';
    }
    H.register('pause-library-preview', stopPreview);
    const rows = [];
    function render() {
      const { libraryFolder: folder, librarySelection: selection, libraryQuery: query, libraryFrame } = H.view;
      if (find.value !== query) find.value = query;
      const templates = folder === 'templates';
      const search = query.trim().toLocaleLowerCase();
      if (lastScene !== H.scene || lastFolder !== folder || lastQuery !== search) {
        const selectionFocus = list.contains(document.activeElement) ? document.activeElement.dataset.libraryId : null;
        lastScene = H.scene;
        lastFolder = folder;
        lastQuery = search;
        rows.length = 0;
        list.replaceChildren();
        const items = templates ? H.scene.templates : Object.values(H.scene.drawings);
        for (const item of items) {
          const scope = templates ? `${item.layers.length} ${item.layers.length === 1 ? 'layer' : 'layers'}` : H.scene.layers.find(layer => layer.id === item.layer)?.name ?? '';
          if (!`${item.name} ${scope}`.toLocaleLowerCase().includes(search)) continue;
          const row = control('', () => H.patch({ librarySelection: item.id, libraryFrame: 1 }), 'h-lib-item');
          row.dataset.libraryId = item.id;
          row.append(element('span', 'h-lib-glyph', templates ? '▤' : '▧'), element('span', 'h-lib-item-name', item.name), element('small', '', scope));
          row.firstChild.setAttribute('aria-hidden', 'true');
          rows.push({ item, row, scope });
          list.append(row);
          if (selectionFocus === item.id) row.focus({ preventScroll: true });
        }
        if (!rows.length) list.append(element('p', 'h-lib-empty', search ? 'No matching items' : 'No items in this folder'));
        lastSelection = undefined;
      }
      const current = rows.find(entry => entry.item.id === selection);
      selected = current?.item;
      if (lastSelection !== selection) {
        lastSelection = selection;
        for (const { item, row } of rows) row.setAttribute('aria-pressed', String(item === selected));
        for (const [id, button] of folderButtons) button.setAttribute('aria-pressed', String(id === folder));
      }
      const end = selected && templates ? duration(selected) : 1;
      const previewFrame = Math.min(libraryFrame, end);
      if (previewTimer !== null && (end < 2 || H.view.dock !== 'library' || selected !== lastPreview)) stopPreview();
      if (lastPreview !== selected || lastFrame !== previewFrame || lastPreviewScene !== H.scene) {
        lastPreview = selected;
        lastFrame = previewFrame;
        lastPreviewScene = H.scene;
        const artwork = selected ? buildPreview(selected, templates, previewFrame) : null;
        preview.replaceChildren(artwork ?? element('span', '', selected ? 'No drawing on this frame' : 'Select an item to preview'));
      }
      previewControls.hidden = end < 2;
      title.textContent = selected?.name ?? '';
      meta.textContent = selected ? (templates ? `${current.scope} · Frame ${previewFrame} of ${end}` : current.scope) : '';
      scrub.max = String(end);
      scrub.value = String(previewFrame);
      const layer = H.scene.layers.find(item => item.id === H.view.activeDrawing);
      target.textContent = templates ? `Frame ${H.view.frame}` : layer ? `${layer.name} · Frame ${H.view.frame}${layer.locked ? ' · Locked' : ''}` : 'Select a drawing layer';
      place.textContent = templates ? 'Place Template' : 'Expose Drawing';
      place.disabled = !selected || (!templates && (!layer || layer.locked));
      create.disabled = !H.view.layer;
      exportTemplate.disabled = !templates || !selected;
    }
    H.subscribe(render);
    render();
  }

  function mount() {
    const root = document.getElementById('h-library');
    if (root) mountLibrary(root);
  }

  function openDialog(title, fields, verb, submit, description = '') {
    const previousFocus = document.activeElement;
    const dialog = element('dialog', 'h-scene-dialog');
    dialog.setAttribute('aria-label', title);
    const form = element('form');
    form.method = 'dialog';
    form.append(element('h2', '', title));
    if (description) form.append(element('p', 'h-scene-message', description));
    const inputs = {};
    for (const field of fields) {
      const label = element('label', '', field.label);
      const input = element('input');
      input.name = field.name;
      input.required = true;
      input.type = field.min === undefined ? 'text' : 'number';
      if (field.min !== undefined) {
        input.min = String(field.min);
        input.max = String(field.max);
      } else input.maxLength = 120;
      input.value = field.value;
      inputs[field.name] = input;
      label.append(input);
      form.append(label);
    }
    const buttons = element('div', 'h-scene-actions');
    const cancel = control('Cancel', () => dialog.close());
    const apply = element('button', 'h-scene-primary', verb);
    buttons.append(cancel, apply);
    form.append(buttons);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const values = {};
      for (const [name, input] of Object.entries(inputs)) {
        if (input.type === 'text' && !input.value.trim()) {
          input.setCustomValidity('Enter a name.');
          input.reportValidity();
          input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
          return;
        }
        values[name] = input.type === 'number' ? input.valueAsNumber : input.value.trim();
      }
      dialog.close();
      submit(values);
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (!document.querySelector('.h-scene-dialog[open]')) previousFocus?.focus({ preventScroll: true });
    }, { once: true });
    dialog.append(form);
    document.body.append(dialog);
    dialog.showModal();
    (Object.values(inputs)[0] ?? cancel).focus();
  }

  const fields = values => [
    { name: 'name', label: 'Scene Name', value: values.name },
    { name: 'width', label: 'Width (px)', value: values.width, min: 1, max: 8192 },
    { name: 'height', label: 'Height (px)', value: values.height, min: 1, max: 8192 },
    { name: 'fps', label: 'Frame Rate (fps)', value: values.fps, min: 1, max: 120 },
    { name: 'length', label: 'Scene Length (frames)', value: values.length, min: 1, max: 9999 },
  ];

  function replaceScene(document, name = '') {
    scene = document;
    savedScene = name ? scene : null;
    filename = name;
    previous.length = 0;
    next.length = 0;
    H.patch({
      frame: 1, layer: null, activeDrawing: null, draft: null, playing: false,
      libraryFolder: 'templates', libraryQuery: '', librarySelection: document.templates[0]?.id ?? null, libraryFrame: 1,
    });
  }

  function discardIfNeeded(proceed) {
    if (!dirty() && !view.draft) {
      proceed();
      return;
    }
    openDialog('Discard Scene Changes?', [], 'Discard', proceed,
      `Changes in “${scene.name}” that have not been saved will be lost.`);
  }

  function saveScene(name) {
    const base = fileBase(name);
    download(scene, 'scene', base);
    savedScene = scene;
    filename = base;
    emit();
    report(`Download requested: ${base + extension('scene')}.`);
  }

  function chooseFiles(kind, useFile) {
    const picker = element('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.multiple = kind === 'template';
    picker.hidden = true;
    picker.addEventListener('cancel', () => picker.remove(), { once: true });
    picker.addEventListener('change', async () => {
      const files = [...picker.files];
      picker.remove();
      if (!files.length) return;
      let data;
      try {
        data = await Promise.all(files.map(async file => parseFile(await file.text(), kind)));
      } catch (error) {
        const message = error instanceof SyntaxError ? 'The file is not valid JSON.' : error.message;
        openDialog(kind === 'scene' ? 'Could Not Open Scene' : 'Could Not Import Template', [], 'OK', () => {}, message);
        return;
      }
      useFile(data, files);
    }, { once: true });
    document.body.append(picker);
    picker.click();
  }

  H.register('new-scene', () => openDialog('New Scene', fields({ ...sceneBase, name: 'Untitled' }), 'Create', values => {
    discardIfNeeded(() => {
      replaceScene(structuredClone({ ...sceneBase, ...values, layers: [blankLayer('drawing', 'Drawing', 'drawing')], drawings: {} }));
      report(`Created ${values.name}.`);
    });
  }));
  H.register('open-scene', () => chooseFiles('scene', ([opened], [file]) => {
    const name = file.name.endsWith(extension('scene')) ? file.name.slice(0, -extension('scene').length) : file.name.replace(/\.json$/i, '');
    discardIfNeeded(() => {
      replaceScene(opened, name || opened.name);
      report(`Opened ${opened.name}.`);
    });
  }));
  H.register('save-scene', () => saveScene(filename || scene.name));
  H.register('save-as', () => openDialog('Save Scene As', [{ name: 'name', label: 'File Name', value: filename || scene.name }], 'Download', ({ name }) => saveScene(name),
    'Download a portable scene file. This preview does not write to an existing file.'));
  H.register('scene-settings', () => openDialog('Scene Settings', fields(scene), 'Apply', values => {
    H.change('Scene Settings', nextScene => {
      if (values.length < nextScene.length) {
        for (const layer of nextScene.layers) {
          for (const track of slots(layer)) for (const frame in track) if (Number(frame) > values.length) delete track[frame];
          if (layer.exposureKeys) layer.exposureKeys = layer.exposureKeys.filter(frame => frame <= values.length);
        }
      }
      Object.assign(nextScene, values);
    });
    report('Scene settings applied.');
  }));
  H.register('import-files', () => chooseFiles('template', items => {
    const selected = H.change('Import library templates', nextScene => {
      const ids = new Set(nextScene.templates.map(template => template.id));
      let selection;
      for (const item of items) {
        const id = uniqueId(item.id, ids);
        nextScene.templates.push({ ...item, id });
        selection ??= id;
      }
      return selection;
    });
    H.patch({ dock: 'library', libraryFolder: 'templates', libraryQuery: '', librarySelection: selected, libraryFrame: 1 });
    report(items.length === 1 ? `${items[0].name} added to the Library.` : `${items.length} templates added to the Library.`);
  }));
  H.register('undo', () => {
    const label = traverseHistory(previous, next);
    if (label) report(`Undo ${label}`);
  });
  H.register('redo', () => {
    const label = traverseHistory(next, previous);
    if (label) report(`Redo ${label}`);
  });

  document.addEventListener('DOMContentLoaded', mount, { once: true });
})();
