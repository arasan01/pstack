(() => {
  'use strict';

  const { H } = window;
  const NS = 'http://www.w3.org/2000/svg';
  const tools = {
    select: ['Select', 'i-arrow'], transform: ['Transform', 'i-transform'],
    brush: ['Brush', 'i-brush'], pencil: ['Pencil', 'i-pencil'],
    eraser: ['Eraser', 'i-eraser'], paint: ['Paint', 'paint'], hand: ['Hand', 'hand'],
  };
  const presets = { brush: [2, 5, 12], pencil: [1, 2, 4], eraser: [5, 16, 30] };
  const sizes = { brush: 5, pencil: 2, eraser: 16 };
  const cameras = { camera: { x: 0, y: 0, zoom: 1 }, drawing: { x: 0, y: 0, zoom: 1 } };
  const defaultPaint = { ink: '#2c3636', plumage: '#e5dad0', wing: '#9eaba6', beak: '#ce7845' };
  const fixtureFills = { 'main-ink': 'plumage', 'wing-ink': 'wing', 'beak-ink': 'beak', 'dark-ink': '#4e5c59', eye: '#222d2e' };
  const sourceNames = { previous: 'Previous', next: 'Next' };
  const svg = (tag, attrs = {}) => {
    const node = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
  };
  const html = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
  };
  const button = (name, action, icon) => {
    const node = html('button', icon ? '' : name, { type: 'button' });
    if (icon) {
      node.title = name;
      node.setAttribute('aria-label', name);
      const graphic = svg('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' });
      const icons = {
        paint: 'M3 10l6-6 6 6-6 6ZM6 3l5 5m4 5c2 2 2 4 0 4s-2-2 0-4Z',
        hand: 'M6 10V6a1 1 0 0 1 2 0v3-6a1 1 0 0 1 2 0v6-5a1 1 0 0 1 2 0v5-3a1 1 0 0 1 2 0v6c0 3-1 5-4 5H8l-4-6a1 1 0 0 1 2-1Z',
        light: 'M10 2v2m0 12v2M2 10h2m12 0h2M4 4l2 2m8 8 2 2M4 16l2-2m8-8 2-2M10 6a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z',
        reset: 'M4 7a7 7 0 1 1 0 6M3 3v5h5',
      };
      graphic.append(icons[icon] ? svg('path', { d: icons[icon] }) : svg('use', { href: `#${icon}` }));
      node.append(graphic);
    }
    node.addEventListener('click', action);
    return node;
  };
  const press = (node, value) => node.setAttribute('aria-pressed', String(value));
  const input = (name, type, attrs = {}) => html('input', '', { 'aria-label': name, type, ...attrs });
  const labelled = (name, control) => {
    const label = html('label', name);
    label.append(control);
    return label;
  };
  const select = (label, entries) => {
    const node = html('select', '', { 'aria-label': label });
    for (const [value, name] of entries) node.append(html('option', name, { value }));
    return node;
  };
  const group = (className, ...children) => {
    const node = html('div', '', { class: className });
    node.append(...children);
    return node;
  };
  const findLayer = id => H.scene.layers.find(layer => layer.id === id);
  const activeLayer = () => findLayer(H.view.activeDrawing);
  const currentDrawing = () => H.at(H.view.activeDrawing, H.view.frame);
  const artOf = stroke => stroke.art ?? 'line';
  const visible = layer => {
    if (!layer.visible) return false;
    for (let parent = findLayer(layer.parent); parent; parent = findLayer(parent.parent)) {
      if (parent.type !== 'peg' && !parent.visible) return false;
    }
    return true;
  };

  function followsTransform(layer, subject) {
    for (let item = layer; item; item = findLayer(item.parent)) if (item === subject) return true;
    return false;
  }

  const localKey = (layer, frame) => H.transform(layer.id, frame, [{ ...layer, parent: null }]);

  // Both the viewport and the exporter use this renderer; only the viewport supplies draft and guide options.
  function placement(layer, frame, drawing, poseLayers) {
    const { x, y, r, s } = H.transform(layer.id, frame, poseLayers);
    const [cx, cy] = drawing?.asset ? [376, 235] : [H.scene.width / 2, H.scene.height / 2];
    return `translate(${x} ${y}) rotate(${r} ${cx} ${cy}) translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`;
  }

  function drawGround(sheet, width, height) {
    const ground = svg('g', { transform: `scale(${width / 740} ${height / 416})` });
    ground.append(svg('ellipse', { cx: 383, cy: 351, rx: 110, ry: 14, fill: '#bbb4a5', opacity: '.26' }),
      svg('path', { d: 'M173 352q43-3 91-1m229 0 87 1m-360 21 32-1m244 0h32', fill: 'none', stroke: '#aca89d', opacity: '.47', 'stroke-width': 1.2 }));
    sheet.append(ground);
  }

  function strokePath(points, smooth) {
    if (!points.length) return '';
    let d = `M${points[0].join(' ')}`;
    for (let i = 1; i < points.length; i += 1) {
      if (!smooth || i === points.length - 1) d += `L${points[i].join(' ')}`;
      else d += `Q${points[i].join(' ')} ${(points[i][0] + points[i + 1][0]) / 2} ${(points[i][1] + points[i + 1][1]) / 2}`;
    }
    return d;
  }

  function drawStroke(stroke, colour, outline = false) {
    const { points, width, tool } = stroke;
    if (!points.length) return null;
    if (points.length === 1) return svg('circle', { cx: points[0][0], cy: points[0][1], r: width / 2, fill: colour });
    const fill = tool === 'paint' && !outline;
    return svg('path', { d: strokePath(points, tool === 'brush') + (tool === 'paint' ? 'Z' : ''),
      fill: fill ? colour : 'none', stroke: fill ? 'none' : colour, 'stroke-width': width,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  }

  function drawArtwork(drawing, strokes, { ghost, editable = false, selected } = {}) {
    const group = svg('g', { 'data-drawing': drawing.id });
    const colour = id => H.scene.palette.find(item => item.id === id)?.value ?? defaultPaint[id] ?? defaultPaint.ink;
    if (drawing.asset) {
      const substitutions = new Map();
      const partEdits = new Map();
      for (const entry of strokes) {
        if (entry.region && entry.tool === 'paint') substitutions.set(entry.region, entry.color);
        if (entry.region && entry.tool === 'asset') partEdits.set(entry.region, entry);
      }
      let index = 0;
      function drawParts(source, destination) {
        for (const part of source.children) {
          const tag = part.localName;
          if (tag === 'use') {
            const target = document.getElementById(part.getAttribute('href').slice(1));
            if (target) drawParts(target, destination);
          } else if (tag === 'g') {
            const nested = svg('g');
            if (part.hasAttribute('transform')) nested.setAttribute('transform', part.getAttribute('transform'));
            drawParts(part, nested);
            destination.append(nested);
          } else {
            const region = `part-${index++}`;
            const edit = partEdits.get(region);
            if (edit?.erased) continue;
            const shape = part.cloneNode(false);
            const kind = shape.getAttribute('class');
            shape.removeAttribute('class');
            const fill = fixtureFills[kind];
            shape.setAttribute('fill', ghost ? kind === 'eye' ? ghost : 'none'
              : substitutions.has(region) ? colour(substitutions.get(region))
                : !fill ? 'none' : fill.startsWith('#') ? fill : colour(fill));
            shape.setAttribute('stroke', kind === 'eye' ? 'none' : ghost ?? colour('ink'));
            shape.setAttribute('stroke-width', kind === 'detail-ink' ? 1.45 : 2.6);
            shape.setAttribute('stroke-linecap', 'round');
            shape.setAttribute('stroke-linejoin', 'round');
            if (edit?.points[0]) shape.setAttribute('transform', `translate(${edit.points[0].join(' ')})`);
            if (editable) {
              shape.dataset.region = region;
              if (fill) shape.dataset.fillable = '';
              if (selected?.region === region) shape.classList.add('h-art-selected');
            }
            destination.append(shape);
          }
        }
      }
      const asset = document.getElementById(drawing.asset);
      if (asset) drawParts(asset, group);
    }
    for (const art of ['colour', 'line']) {
      strokes.forEach((stroke, index) => {
        if (stroke.region || artOf(stroke) !== art) return;
        const node = drawStroke(stroke, ghost ?? colour(stroke.color), !!ghost);
        if (!node) return;
        if (editable) {
          node.dataset.stroke = index;
          if (selected?.index === index) node.classList.add('h-art-selected');
        }
        group.append(node);
      });
    }
    return group;
  }

  function compose(frame, { paper = true, drawingOnly = false, light = false, effects = true, edit = false, onTop = false,
    subject, poseLayers } = {}) {
    const { layers, width, height } = H.scene;
    const target = activeLayer();
    const result = svg('g');
    if (paper) result.append(svg('rect', { width, height, fill: '#eee9df' }));
    let top;
    for (let n = layers.length - 1; n >= 0; n -= 1) {
      const layer = layers[n];
      const active = layer === target;
      if ((drawingOnly ? !layer.visible : !visible(layer)) || (drawingOnly && !active && !light)) continue;
      if (layer.type === 'background') {
        if (layer.id !== 'ground') continue;
        const background = svg('g', { opacity: light ? .24 : 1 });
        drawGround(background, width, height);
        result.append(background);
        continue;
      }
      if (layer.type !== 'drawing') continue;
      const drawing = H.at(layer.id, frame);
      if (!drawing) continue;
      const draft = edit && active && H.view.draft?.id === drawing.id ? H.view.draft : null;
      const artwork = drawArtwork(drawing, draft?.strokes ?? drawing.strokes, {
        editable: edit && active && !layer.locked,
        selected: edit && selection?.id === drawing.id ? selection : null,
      });
      if (subject && followsTransform(layer, subject)) artwork.dataset.transformTarget = '';
      if (!drawingOnly || !active) artwork.setAttribute('transform', placement(layer, frame, drawing, poseLayers));
      const opacity = (light && !active ? .24 : 1) * (effects ? effectOpacity(layer, layers) : 1);
      if (opacity !== 1) artwork.setAttribute('opacity', opacity);
      if (onTop && active) top = artwork;
      else result.append(artwork);
    }
    if (top) result.append(top);
    return result;
  }

  function effectOpacity(layer, layers) {
    const opacity = effect => effect?.type === 'transparency' && Number.isFinite(effect.opacity)
      ? Math.max(0, Math.min(1, effect.opacity)) : 1;
    return layers.reduce((value, child) => child.parent === layer.id && child.type === 'effect' && child.visible
      ? value * opacity(child.effect) : value, opacity(layer.effect));
  }

  H.register('render-frame', ({ frame = H.view.frame, width = H.scene.width, height = H.scene.height, transparent = false } = {}) => {
    const output = svg('svg', { width, height, viewBox: `0 0 ${H.scene.width} ${H.scene.height}`,
      preserveAspectRatio: 'none', fill: 'none', stroke: 'none', overflow: 'hidden' });
    output.append(compose(frame, { paper: !transparent }));
    return output;
  });

  let selection = null;

  function mount() {
    const rail = document.getElementById('h-tools');
    const stage = document.getElementById('h-stage');
    const properties = document.getElementById('h-tool-properties');
    const dock = document.getElementById('h-art-dock');
    rail.classList.add('h-art-tools');
    stage.classList.add('h-art-stage');
    properties.classList.add('h-art-properties');
    dock.classList.add('h-art-dock');

    let artLayer = 'line';
    let colorId = 'ink';
    let createExposureKey = false;
    let preview = false;
    let mask = false;
    let safe = true;
    let grid = false;
    let onTop = false;
    const light = { camera: false, drawing: false };
    let gesture = null;
    let space = false;
    let lastStage = H.view.stage;
    let pickerScene, pickerLayer, pickerLocked;
    let paletteScene;
    const isDrawing = () => H.view.stage === 'drawing';
    const viewCamera = () => cameras[H.view.stage];
    const tool = () => tools[H.view.tool] ? H.view.tool : 'select';
    const color = () => H.scene.palette.find(item => item.id === colorId) ?? H.scene.palette[0];
    const editable = () => {
      const layer = activeLayer();
      return layer && !layer.locked && (isDrawing() ? layer.visible : visible(layer)) && !H.view.playing && (isDrawing() || !preview);
    };
    const onionSources = () => {
      const layer = activeLayer();
      return layer && (isDrawing() || (!preview && visible(layer))) ? H.sources() : [];
    };

    const toolbarButtons = new Map();
    function pickTool(name) {
      if (name === 'transform' && isDrawing()) H.patch({ stage: 'camera', tool: name });
      else {
        const draft = contextualDraft({ tool: name, size: sizes[name] });
        H.patch({ tool: name, ...(draft && name !== 'hand' && name !== 'transform' ? { draft } : {}) });
      }
    }
    for (const [name, [label, icon]] of Object.entries(tools)) {
      const entry = button(label, () => pickTool(name), icon);
      toolbarButtons.set(name, entry);
      rail.append(entry);
      H.register(['select', 'transform', 'hand'].includes(name) ? `${name}-tool` : name, () => pickTool(name));
    }
    const toggleOnion = () => H.patch({ onion: { enabled: !H.view.onion.enabled } });
    const setScope = mode => { if (!isDrawing()) H.patch({ onion: { mode } }); };
    H.register('toggle-onion', toggleOnion);
    H.register('onion-frames', () => setScope('frames'));
    H.register('onion-drawings', () => setScope('drawings'));
    const onionButton = button('Show Onion Skin', toggleOnion, 'i-onion');
    onionButton.id = 'toggle-onion';
    rail.append(onionButton);

    const toolbar = group('h-art-toolbar');
    toolbar.setAttribute('aria-label', 'Stage controls');
    const lightButton = button('Light Table', () => { light[H.view.stage] = !light[H.view.stage]; render(); }, 'light');
    const topButton = button('Current Drawing on Top', () => { onTop = !onTop; render(); }, 'i-pivot');
    const maskButton = button('Camera Mask', () => { mask = !mask; render(); }, 'i-mask');
    const safeButton = button('Safe Area', () => { safe = !safe; render(); }, 'i-frame');
    const gridButton = button('Proportion Grid', () => { grid = !grid; render(); }, 'i-grid');
    function resetView(name = H.view.stage) {
      Object.assign(cameras[name], { x: 0, y: 0, zoom: 1 });
      render();
    }
    H.register('reset-camera', () => resetView());
    H.register('camera-mask', () => maskButton.click());
    H.register('safe-area', () => safeButton.click());
    H.register('light-table', () => lightButton.click());
    const reset = button('Reset View', () => resetView(), 'reset');
    const zoom = select('Stage zoom', [[1, 'Fit to View'], [.5, '50%'], [.75, '75%'], [1.5, '150%'], [2, '200%'], [3, '300%'], [4, '400%']]);
    zoom.addEventListener('change', () => {
      const cam = viewCamera();
      cam.zoom = Number(zoom.value);
      if (cam.zoom === 1) cam.x = cam.y = 0;
      render();
    });
    const zoomCustom = html('option', '', { value: 'custom', disabled: '' });
    zoom.append(zoomCustom);
    const display = select('Camera display mode', [['interactive', 'OpenGL View'], ['render', 'Render View']]);
    display.addEventListener('change', () => { preview = display.value === 'render'; render(); });
    const cameraButtons = group('h-art-camera-controls', topButton, maskButton, safeButton, gridButton);
    toolbar.append(lightButton, cameraButtons, reset, zoom, display);

    const stageArt = svg('svg', { id: 'stage-art', tabindex: 0, role: 'group', 'aria-label': 'Camera artwork' });
    const canvas = group('h-art-canvas', stageArt);
    const layerReadout = html('span', '', { id: 'art-drawing-name' });
    const toolReadout = html('span');
    const frameReadout = html('span', '', { id: 'camera-frame' });
    const swatch = html('i', '', { class: 'h-art-swatch', 'aria-hidden': 'true' });
    const stageStatus = group('h-art-status', swatch, layerReadout, toolReadout, frameReadout);
    stage.append(toolbar, canvas, stageStatus);

    const mode = select('Onion Skin mode', [['frames', 'By Frames'], ['drawings', 'By Drawings']]);
    mode.id = 'mode';
    mode.addEventListener('change', () => setScope(mode.value));
    const previousColor = input('Previous onion skin colour', 'color');
    const nextColor = input('Next onion skin colour', 'color');
    previousColor.addEventListener('change', () => H.patch({ onion: { prevColor: previousColor.value } }));
    nextColor.addEventListener('change', () => H.patch({ onion: { nextColor: nextColor.value } }));
    const onionOpacity = input('Onion skin opacity', 'range', { min: .15, max: 1, step: .05 });
    onionOpacity.addEventListener('input', () => H.patch({ onion: { opacity: Number(onionOpacity.value) } }));
    const fieldValues = new WeakMap();
    function syncField(node, value, context = null, standalone = true) {
      const previous = fieldValues.get(node);
      if ('studioHosted' in document.documentElement.dataset ? previous?.context !== context || previous?.value !== value : standalone) {
        node.value = value;
      }
      fieldValues.set(node, { value, context });
    }
    function editableField(node, commit) {
      node.addEventListener('change', () => {
        if (!('studioHosted' in document.documentElement.dataset)) commit();
      });
      node.addEventListener('keydown', event => {
        if (!('studioHosted' in document.documentElement.dataset) || event.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
          node.value = fieldValues.get(node).value;
        } else if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          node.value = fieldValues.get(node).value;
        }
      });
    }
    const extentInputs = ['before', 'after'].map((key, index) => {
      const node = input(`${index ? 'Next' : 'Previous'} onion skin extent`, 'number', { min: 1, max: 3 });
      editableField(node, () => {
        const value = Math.max(1, Math.min(3, node.valueAsNumber || H.view.onion[key]));
        H.patch({ onion: { [key]: value } });
      });
      return node;
    });
    const extentRow = group('h-art-inline h-art-extents', labelled('Previous', extentInputs[0]), labelled('Next', extentInputs[1]));
    const previousSource = html('div', '', { id: 'previous-source' });
    const nextSource = html('div', '', { id: 'next-source' });
    const sourceList = group('h-art-onion-sources', previousSource, nextSource);
    const contactSheet = group('h-art-contact-sheet');
    contactSheet.setAttribute('aria-hidden', 'true');
    let sheetScene, sheetFrames;
    const onionPanel = group('h-art-panel', labelled('Opacity', onionOpacity),
      group('h-art-inline h-art-onion-mode', previousColor, mode, nextColor), extentRow, sourceList, contactSheet);
    sourceList.setAttribute('aria-live', 'polite');

    const palette = group('h-art-palette');
    const colorEdit = input('Edit selected colour', 'color');
    const colorName = input('Colour name', 'text', { maxlength: 40, autocomplete: 'off' });
    function updateColor(update) {
      const current = color();
      if (!current) return;
      H.change('Edit palette colour', scene => Object.assign(scene.palette.find(item => item.id === current.id), update));
    }
    editableField(colorName, () => {
      const name = colorName.value.trim();
      if (name) updateColor({ name });
      else colorName.value = color()?.name ?? '';
    });
    colorEdit.addEventListener('change', () => updateColor({ value: colorEdit.value }));
    const addColor = button('Add Colour', () => {
      const value = color()?.value ?? '#2c3636';
      H.change('Add palette colour', scene => {
        let n = scene.palette.length + 1;
        while (scene.palette.some(item => item.id === `colour-${n}`)) n += 1;
        colorId = `colour-${n}`;
        scene.palette.push({ id: colorId, name: `Colour ${n}`, value });
      });
      colorName.select();
    });
    const colourPanel = group('h-art-panel', html('strong', 'Scene Palette'), palette,
      group('h-art-inline h-art-colour-edit', colorName, colorEdit), addColor);

    const thumbnails = group('h-art-thumbnails');
    const exposureReadout = html('div', '', { class: 'h-art-hint' });
    const keyOption = input('Create Key Exposure', 'checkbox');
    keyOption.addEventListener('change', () => { createExposureKey = keyOption.checked; });
    const substitutionPanel = group('h-art-panel', exposureReadout, labelled('Create Key Exposure', keyOption), thumbnails);
    dock.append(colourPanel, onionPanel, substitutionPanel);

    function exposureEnd(layer, start) {
      const id = layer.exposures[start] ?? null;
      let end = start;
      if (!id) return end;
      const keys = new Set(layer.exposureKeys);
      while (end < H.scene.length && layer.exposures[end + 1] === id && !keys.has(end + 1)) end += 1;
      return end;
    }
    function substitute(id) {
      const layer = activeLayer();
      if (!layer || layer.locked) return;
      const start = H.view.frame;
      const end = exposureEnd(layer, start);
      H.change('Substitute drawing', scene => {
        const target = scene.layers.find(item => item.id === layer.id);
        for (let frame = start; frame <= end; frame += 1) target.exposures[frame] = id;
        if ((target.exposures[start - 1] ?? null) === id) {
          const keys = new Set(target.exposureKeys);
          if (id && createExposureKey) keys.add(start);
          else keys.delete(start);
          target.exposureKeys = [...keys].sort((a, b) => a - b);
        }
      });
    }

    const heading = html('strong', '', { class: 'h-art-tool-name' });
    const size = input('Tool size (px)', 'number', { min: 1, max: 72, step: 1 });
    const preset = select('Tool preset', [['0', 'Fine'], ['1', 'Standard'], ['2', 'Broad'], ['', 'Custom']]);
    editableField(size, () => {
      const value = Math.max(1, Math.min(72, size.valueAsNumber || sizes[tool()]));
      size.value = sizes[tool()] = value;
      rememberContext({ size: value });
    });
    preset.addEventListener('change', () => {
      if (preset.value !== '') sizes[tool()] = presets[tool()][Number(preset.value)];
      rememberContext({ size: sizes[tool()] });
    });
    const sizing = group('h-art-inline h-art-sizing', labelled('Preset', preset), labelled('Size (px)', size));
    function chooseArt(art) {
      artLayer = art;
      selection = null;
      rememberContext({ art });
    }
    const lineArt = button('Line Art', () => chooseArt('line'));
    const colourArt = button('Colour Art', () => chooseArt('colour'));
    const arts = group('h-art-inline h-art-layers', lineArt, colourArt);
    const transformInfo = html('dl', '', { class: 'h-art-transform' });
    const transformValues = ['X', 'Y', 'Angle', 'Scale'].map(label => {
      const value = html('dd');
      transformInfo.append(group('', html('dt', label), value));
      return value;
    });
    const toolHint = html('div', '', { class: 'h-art-hint h-art-tool-hint' });
    const useColor = button('Apply Colour', () => {
      if (!selection) return;
      const current = color();
      if (!current) return;
      editSelection(strokes => {
        if (selection.region) return paintRegion(strokes, selection.region, current.id);
        strokes[selection.index].color = current.id;
        return strokes;
      });
    });
    const remove = button('Delete Selection', removeSelection);
    const selectionActions = group('h-art-inline h-art-selection-actions', useColor, remove);
    const draftLabel = html('div', '', { class: 'h-art-draft-label', role: 'status' });
    const commit = button('Commit', () => finishDraft(true));
    const cancel = button('Cancel', () => finishDraft(false));
    const returnButton = button('Return to Draft', returnDraft);
    const draftRow = group('h-art-inline h-art-draft-controls', commit, cancel, returnButton);
    const draftPanel = group('h-art-draft', draftLabel, draftRow);
    properties.append(group('h-art-panel', heading, arts, sizing, transformInfo, toolHint, selectionActions, draftPanel));
    H.register('commit-drawing', () => finishDraft(true));
    H.register('cancel-drawing', () => finishDraft(false));

    function returnDraft() {
      const draft = H.view.draft;
      if (!draft) return;
      const layer = findLayer(draft.layer);
      if (!layer) return;
      const fallback = Object.keys(layer.exposures).find(frame => layer.exposures[frame] === draft.id);
      const frame = layer.exposures[draft.frame] === draft.id ? draft.frame : Number(fallback);
      if (!frame) return;
      artLayer = draft.art;
      colorId = draft.color ?? colorId;
      if (draft.tool in sizes) sizes[draft.tool] = draft.size;
      H.patch({ stage: draft.stage, frame, layer: layer.id, tool: draft.tool });
      stageArt.focus({ preventScroll: true });
    }

    function finishDraft(publish) {
      const draft = H.view.draft;
      if (!draft) return;
      if (publish) {
        if (!Object.hasOwn(H.scene.drawings, draft.id) || findLayer(draft.layer)?.locked) return;
        H.change('Commit drawing', scene => { scene.drawings[draft.id].strokes = draft.strokes; });
      }
      selection = null;
      H.patch({ draft: null });
      stageArt.focus({ preventScroll: true });
    }

    function contextualDraft(update) {
      const { draft, stage } = H.view;
      if (draft?.stage === stage && draft.id === currentDrawing()?.id) return { ...draft, ...update };
    }

    function rememberContext(update) {
      const draft = contextualDraft(update);
      if (draft) H.patch({ draft });
      else render();
    }

    function writeDraft(drawing, strokes) {
      const { draft, frame, stage } = H.view;
      selection = selection?.id === drawing.id ? selection : null;
      H.patch({ draft: { id: drawing.id, layer: drawing.layer, frame: draft?.frame ?? frame, stage,
        art: artLayer, tool: tool(), size: sizes[tool()], color: color()?.id, strokes } });
    }

    function workingStrokes(drawing) {
      return H.view.draft?.id === drawing.id ? H.view.draft.strokes : drawing.strokes;
    }

    function editableDrawing() {
      const drawing = currentDrawing();
      return editable() && drawing && (!H.view.draft || H.view.draft.id === drawing.id) ? drawing : null;
    }

    function editSelection(action) {
      const drawing = editableDrawing();
      if (!drawing || selection?.id !== drawing.id) return;
      writeDraft(drawing, action(structuredClone(workingStrokes(drawing))));
    }
    function removeSelection() {
      editSelection(strokes => {
        const { region, index } = selection;
        selection = null;
        if (region) return assetEdit(strokes, region, { erased: true });
        strokes.splice(index, 1);
        return strokes;
      });
    }
    function assetEdit(strokes, region, changes) {
      const entry = strokes.find(stroke => stroke.region === region && stroke.tool === 'asset');
      if (entry) Object.assign(entry, changes);
      else strokes.push({ tool: 'asset', region, color: 'ink', width: 1, points: [], ...changes });
      return strokes;
    }
    function paintRegion(strokes, region, ink) {
      const existing = strokes.find(stroke => stroke.region === region && stroke.tool === 'paint');
      if (existing) existing.color = ink;
      else strokes.push({ tool: 'paint', region, art: 'colour', color: ink, width: 1, points: [] });
      return strokes;
    }
    function moveSelection(strokes, dx, dy) {
      const { region, index, localDelta } = selection;
      if (region) {
        const previous = strokes.find(stroke => stroke.region === region && stroke.tool === 'asset')?.points[0] ?? [0, 0];
        const [a, b, c, d] = localDelta ?? [1, 0, 0, 1];
        const x = a * dx + c * dy, y = b * dx + d * dy;
        return assetEdit(strokes, region, { points: [[previous[0] + x, previous[1] + y]] });
      }
      strokes[index].points = strokes[index].points.map(([x, y]) => [x + dx, y + dy]);
      return strokes;
    }

    function paintAt(event, drawing, point, hit) {
      const ink = color();
      if (!ink) return;
      const strokes = structuredClone(workingStrokes(drawing));
      const index = hit?.dataset.stroke === undefined ? -1 : Number(hit.dataset.stroke);
      if (strokes[index]?.tool === 'paint') strokes[index].color = ink.id;
      else {
        const closed = contourAt(strokes, point, 9 / scenePixelScale());
        if (closed) strokes.push({ tool: 'paint', art: 'colour', color: ink.id, width: 1, points: closed });
        else {
          const region = document.elementsFromPoint(event.clientX, event.clientY)
            .find(node => node.hasAttribute('data-fillable'))?.dataset.region;
          if (!region) return;
          paintRegion(strokes, region, ink.id);
        }
      }
      artLayer = 'colour';
      writeDraft(drawing, strokes);
    }

    function contourAt(strokes, point, tolerance) {
      for (let i = strokes.length - 1; i >= 0; i -= 1) {
        const { region, points, width, tool } = strokes[i];
        if (region || tool === 'paint' || points.length < 3 || distance(points[0], points.at(-1)) > Math.max(tolerance, width)) continue;
        let inside = false;
        for (let a = 0, b = points.length - 1; a < points.length; b = a++) {
          const [x, y] = points[a], [previousX, previousY] = points[b];
          if ((y > point[1]) !== (previousY > point[1]) && point[0] < (previousX - x) * (point[1] - y) / (previousY - y) + x) inside = !inside;
        }
        if (inside) return points;
      }
      return null;
    }

    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    function eraseAt(strokes, point, radius) {
      let changed = false;
      const result = [];
      for (const stroke of strokes) {
        if (stroke.region || artOf(stroke) !== artLayer || !stroke.points.length) {
          result.push(stroke);
          continue;
        }
        const r = radius + stroke.width / 2;
        if (stroke.points.length === 1) {
          if (distance(stroke.points[0], point) < r) changed = true;
          else result.push(stroke);
          continue;
        }
        const chunks = [];
        let chunk = [];
        let cut = false;
        for (let i = 1; i < stroke.points.length; i += 1) {
          const a = stroke.points[i - 1], b = stroke.points[i];
          const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
          const [x, y] = [a[0] - point[0], a[1] - point[1]];
          const length2 = dx * dx + dy * dy;
          const along = x * dx + y * dy;
          const discriminant = along * along - length2 * (x * x + y * y - r * r);
          const from = Math.max(0, (-along - Math.sqrt(discriminant)) / length2);
          const to = Math.min(1, (-along + Math.sqrt(discriminant)) / length2);
          if (!(from < to)) {
            if (!chunk.length) chunk.push(a);
            chunk.push(b);
            continue;
          }
          cut = true;
          const at = t => [a[0] + dx * t, a[1] + dy * t];
          if (from > 0) {
            if (!chunk.length) chunk.push(a);
            chunk.push(at(from));
          }
          if (chunk.length) chunks.push(chunk);
          chunk = to < 1 ? [at(to), b] : [];
        }
        if (chunk.length) chunks.push(chunk);
        if (stroke.tool === 'paint' && !cut) {
          const [x, y] = point;
          cut = stroke.points.reduce((inside, [bx, by], index, points) => {
            const [ax, ay] = points[(index + points.length - 1) % points.length];
            return (by > y) !== (ay > y) && x < (ax - bx) * (y - by) / (ay - by) + bx ? !inside : inside;
          }, false);
        }
        changed ||= cut;
        if (!cut) result.push(stroke);
        else if (stroke.tool !== 'paint') for (const points of chunks) result.push({ ...stroke, points });
      }
      return changed ? result : strokes;
    }

    function scenePixelScale() { return stageArt.getScreenCTM()?.a || 1; }
    function screenPoint(event, inverse = stageArt.getScreenCTM()?.inverse()) {
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
      return [point.x, point.y];
    }
    function toArtSpace() {
      const target = isDrawing() ? stageArt : stageArt.querySelector('[data-art-active]');
      return target?.getScreenCTM()?.inverse();
    }
    const hitAt = event => event.target.closest?.('[data-stroke], [data-region]');

    function transformSubject() {
      const layer = findLayer(H.view.layer);
      if (!isDrawing() && !preview && !H.view.playing && layer && !layer.locked && visible(layer)
        && (layer.type === 'drawing' || layer.type === 'peg')) return layer;
    }

    function publishTransform(subject, frame, key) {
      H.change(`Move ${subject.name}`, scene => {
        scene.layers.find(layer => layer.id === subject.id).keys[frame] = key;
      });
    }

    function startTransform(event) {
      const subject = transformSubject();
      if (!subject || !event.target.closest?.('[data-transform-target]')) return null;
      const { scene, view: { frame } } = H;
      const key = localKey(subject, frame);
      // An identity child isolates the parent axes, including the model's disabled-Peg rules.
      const probe = { id: Symbol(), parent: subject.parent, keys: {} };
      const { r, s } = H.transform(probe.id, frame, [...scene.layers, probe]);
      const ctm = stageArt.getScreenCTM();
      if (!ctm || !s) return null;
      const inverse = ctm.rotate(r).scale(s).inverse();
      if (!Number.isFinite(inverse.a)) return null;
      const candidate = { ...subject, keys: { ...subject.keys, [frame]: key } };
      const poseLayers = scene.layers.map(layer => layer === subject ? candidate : layer);
      return { kind: 'transform', pointer: event.pointerId, subject, scene, inverse, start: screenPoint(event, inverse),
        key, originX: key.x, originY: key.y, poseLayers, moved: false };
    }

    stageArt.addEventListener('pointerdown', event => {
      if (gesture || (event.button !== 0 && event.button !== 1)) return;
      stageArt.focus({ preventScroll: true });
      const choice = tool();
      if (space || choice === 'hand' || event.button === 1) {
        const cam = viewCamera();
        gesture = { kind: 'pan', pointer: event.pointerId, start: [event.clientX, event.clientY], scale: scenePixelScale(), cam, x: cam.x, y: cam.y };
      } else if (choice === 'transform') {
        gesture = startTransform(event);
        if (!gesture) return;
      } else {
        const drawing = editableDrawing();
        if (!drawing) return;
        const inverse = toArtSpace();
        if (!inverse || !Number.isFinite(inverse.a)) return;
        const point = screenPoint(event, inverse);
        const hit = hitAt(event);
        const strokes = workingStrokes(drawing);
        if (choice === 'paint') {
          paintAt(event, drawing, point, hit);
          return;
        }
        if (choice === 'select') {
          const entry = hit?.dataset;
          const index = entry?.stroke === undefined ? null : Number(entry.stroke);
          const region = entry?.region;
          selection = (region || (index !== null && artOf(strokes[index]) === artLayer))
            ? { id: drawing.id, region, index, fillable: hit.hasAttribute('data-fillable') } : null;
          if (selection) {
            let localDelta;
            if (region) {
              const local = hit.getScreenCTM()?.inverse();
              const artToScreen = inverse?.inverse();
              if (local && artToScreen) {
                const m = local.multiply(artToScreen);
                localDelta = [m.a, m.b, m.c, m.d];
              }
            }
            if (selection && localDelta) selection.localDelta = localDelta;
            gesture = { kind: choice, pointer: event.pointerId, drawing, start: point, inverse, strokes, original: strokes };
          }
          if (!gesture) { render(); return; }
        } else if (choice === 'eraser') {
          const region = hit?.dataset.region;
          let edited = eraseAt(strokes, point, sizes.eraser / 2);
          if (region && artLayer === 'line') {
            const matrix = hit.getScreenCTM()?.inverse();
            const local = matrix && new DOMPoint(...screenPoint(event, matrix));
            if (local && (hit.isPointInStroke(local) || (hit.localName === 'circle' && hit.isPointInFill(local)))) {
              edited = assetEdit(structuredClone(edited), region, { erased: true });
            }
          }
          gesture = { kind: choice, pointer: event.pointerId, drawing, inverse, point, strokes: edited, original: strokes };
        } else {
          const ink = color();
          if (!ink) return;
          const stroke = { tool: choice, art: artLayer, color: ink.id, width: sizes[choice], points: [point] };
          gesture = { kind: choice, pointer: event.pointerId, drawing, inverse, strokes: [...strokes, stroke], stroke };
        }
      }
      gesture.stage = H.view.stage;
      gesture.frame = H.view.frame;
      stageArt.setPointerCapture(event.pointerId);
      event.preventDefault();
      if (gesture.kind === 'transform') stageArt.dataset.transforming = '';
      if (gesture.kind === 'select') render();
      else if (gesture.drawing) paintGesture();
    });

    function updateGesture(event) {
      const g = gesture;
      if (!g || g.pointer !== event.pointerId) return;
      if (g.kind === 'pan') {
        g.cam.x = g.x - (event.clientX - g.start[0]) / g.scale;
        g.cam.y = g.y - (event.clientY - g.start[1]) / g.scale;
        fitViewport();
        return;
      }
      const point = screenPoint(event, g.inverse);
      if (g.kind === 'transform') {
        const x = g.originX + (point[0] - g.start[0]), y = g.originY + (point[1] - g.start[1]);
        if (x === g.key.x && y === g.key.y) return;
        Object.assign(g.key, { x, y });
        g.moved = x !== g.originX || y !== g.originY;
        paintViewport();
        paintTransformValues(g.key);
        return;
      }
      if (g.kind === 'select') {
        const dx = point[0] - g.start[0], dy = point[1] - g.start[1];
        g.moved = Boolean(dx || dy);
        g.strokes = g.moved ? moveSelection(structuredClone(g.original), dx, dy) : g.original;
      } else if (g.kind === 'eraser') {
        const steps = Math.ceil(distance(g.point, point) / Math.max(1, sizes.eraser / 3));
        for (let step = 1; step <= steps; step += 1) {
          const t = step / steps;
          g.strokes = eraseAt(g.strokes, [g.point[0] + (point[0] - g.point[0]) * t, g.point[1] + (point[1] - g.point[1]) * t], sizes.eraser / 2);
        }
        g.point = point;
      } else if (distance(g.stroke.points.at(-1), point) >= .45) g.stroke.points.push(point);
      paintGesture();
    }
    stageArt.addEventListener('pointermove', updateGesture);
    stageArt.addEventListener('pointerup', event => {
      if (gesture?.pointer !== event.pointerId) return;
      updateGesture(event);
      const g = gesture;
      gesture = null;
      if (g.kind === 'transform') {
        delete stageArt.dataset.transforming;
        if (g.moved) publishTransform(g.subject, g.frame, g.key);
        else render();
        return;
      }
      if (g.stroke || g.moved || (g.kind === 'eraser' && g.strokes !== g.original)) {
        selection = g.kind === 'select' ? selection : null;
        writeDraft(g.drawing, g.strokes);
      } else if (g.drawing) paintViewport();
    });
    function abandonGesture(event) {
      if (!gesture || gesture.pointer !== event.pointerId) return;
      const transforming = gesture.kind === 'transform';
      if (gesture.kind === 'pan') Object.assign(gesture.cam, { x: gesture.x, y: gesture.y });
      gesture = null;
      if (transforming) {
        delete stageArt.dataset.transforming;
        if (stageArt.hasPointerCapture(event.pointerId)) stageArt.releasePointerCapture(event.pointerId);
        render();
        return;
      }
      fitViewport();
      paintViewport();
    }
    stageArt.addEventListener('pointercancel', abandonGesture);
    stageArt.addEventListener('lostpointercapture', abandonGesture);
    stageArt.addEventListener('blur', () => { space = false; });
    stageArt.addEventListener('wheel', event => {
      event.preventDefault();
      if (gesture?.kind === 'transform') return;
      const cam = viewCamera();
      const old = cam.zoom;
      const [x, y] = screenPoint(event);
      cam.zoom = Math.max(.35, Math.min(5, old * Math.exp(-event.deltaY * .0025)));
      const centerX = H.scene.width / 2 + cam.x, centerY = H.scene.height / 2 + cam.y;
      cam.x += (x - centerX) * (1 - old / cam.zoom);
      cam.y += (y - centerY) * (1 - old / cam.zoom);
      fitViewport();
      updateZoom();
    }, { passive: false });
    stageArt.addEventListener('keydown', event => {
      if (event.key === 'Escape' && gesture?.kind === 'transform') {
        event.preventDefault();
        event.stopPropagation();
        abandonGesture({ pointerId: gesture.pointer });
        return;
      }
      if (event.code === 'Space') { space = true; return; }
      if ((event.key === 'Backspace' || event.key === 'Delete') && tool() === 'select' && selection) {
        event.preventDefault();
        removeSelection();
      }
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction || gesture || event.altKey || event.ctrlKey || event.metaKey) return;
      const activeTool = tool();
      const subject = activeTool === 'transform' && transformSubject();
      if (!subject && activeTool !== 'hand' && !(activeTool === 'select' && selection)) return;
      event.preventDefault();
      event.stopPropagation();
      const speed = event.shiftKey ? 10 : 1;
      const [x, y] = direction.map(number => number * speed);
      if (subject) {
        const frame = H.view.frame;
        const key = localKey(subject, frame);
        publishTransform(subject, frame, { ...key, x: key.x + x, y: key.y + y });
      } else if (activeTool === 'hand') {
        viewCamera().x += x * 8;
        viewCamera().y += y * 8;
        fitViewport();
      } else editSelection(strokes => moveSelection(strokes, x, y));
    });
    stageArt.addEventListener('keyup', event => { if (event.code === 'Space') space = false; });

    function updateZoom() {
      const value = viewCamera().zoom;
      const exact = [...zoom.options].some(option => option.value === String(value));
      zoomCustom.textContent = `${Math.round(value * 100)}%`;
      zoom.value = exact ? String(value) : 'custom';
    }
    function fitViewport() {
      const { width, height } = H.scene;
      const { width: clientWidth, height: clientHeight } = stageArt.getBoundingClientRect();
      if (!clientWidth || !clientHeight) return;
      const cam = viewCamera();
      const scale = Math.min(clientWidth / (width * 1.065), clientHeight / (height * 1.11)) * cam.zoom;
      const w = clientWidth / scale, h = clientHeight / scale;
      stageArt.setAttribute('viewBox', `${(width - w) / 2 + cam.x} ${(height - h) / 2 + cam.y} ${w} ${h}`);
    }
    new ResizeObserver(fitViewport).observe(stageArt);

    function paintGesture() {
      const active = stageArt.querySelector('[data-art-active]');
      if (!active) return;
      const updated = drawArtwork(gesture.drawing, gesture.strokes, { editable: true, selected: selection });
      active.replaceChildren(...updated.childNodes);
    }

    function paintViewport() {
      const { width, height } = H.scene;
      const layer = activeLayer();
      const drawing = currentDrawing();
      const clean = !isDrawing() && (preview || H.view.playing);
      const drawingOnly = isDrawing();
      const lightOn = !clean && tool() !== 'transform' && light[H.view.stage];
      const interactive = tool() !== 'transform';
      const subject = !interactive && transformSubject();
      const poseLayers = gesture?.kind === 'transform' && gesture.moved ? gesture.poseLayers : undefined;
      const sceneArt = compose(H.view.frame, { drawingOnly, light: lightOn, effects: clean,
        edit: !clean, onTop: !clean && interactive && !drawingOnly && onTop, subject, poseLayers });
      const active = drawing && [...sceneArt.children].find(node => node.dataset.drawing === drawing.id);
      if (active) active.dataset.artActive = '';
      if (clean) {
        const nested = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, overflow: 'hidden' });
        nested.append(sceneArt);
        stageArt.replaceChildren(nested);
        return;
      }
      stageArt.replaceChildren(sceneArt);
      if (gesture?.drawing) paintGesture();
      for (const source of onionSources().reverse()) {
        const { onion } = H.view;
        const ghost = drawArtwork(source.drawing, source.drawing.strokes, { ghost: source.side === 'previous' ? onion.prevColor : onion.nextColor });
        ghost.setAttribute('class', `h-art-ghost ${source.side}`);
        ghost.setAttribute('opacity', onion.opacity * Math.max(.24, .78 - .16 * Math.max(0, Math.abs(source.frame - H.view.frame) - (drawingOnly || onion.mode === 'drawings' ? 2 : 1))));
        ghost.setAttribute('data-source-frame', source.frame);
        ghost.setAttribute('pointer-events', 'none');
        if (!drawingOnly) ghost.setAttribute('transform', placement(layer, source.frame, source.drawing, poseLayers));
        stageArt.append(ghost);
      }
      if (drawingOnly) return;
      const overlays = svg('g', { class: 'h-art-overlays', 'pointer-events': 'none' });
      if (mask) overlays.append(svg('path', { d: `M${-width * 40} ${-height * 40}h${width * 81}v${height * 81}h${-width * 81}Z M0 0H${width}V${height}H0Z`,
        fill: '#252525', 'fill-rule': 'evenodd' }));
      overlays.append(svg('rect', { width, height, fill: 'none', stroke: '#b0aaa0', 'vector-effect': 'non-scaling-stroke' }));
      if (safe) {
        const x = width * .042, y = height * .0745, w = width - 2 * x, h = height - 2 * y, leg = width * .022;
        overlays.append(svg('path', { d: `M${x} ${y + leg}V${y}h${leg} M${x + w - leg} ${y}h${leg}v${leg} M${x} ${y + h - leg}v${leg}h${leg} M${x + w - leg} ${y + h}h${leg}v${-leg}`,
          fill: 'none', stroke: '#9f998c', 'vector-effect': 'non-scaling-stroke' }));
      }
      if (grid) overlays.append(svg('path', { d: `M${width / 3} 0V${height}M${width * 2 / 3} 0V${height}M0 ${height / 3}H${width}M0 ${height * 2 / 3}H${width}`,
        fill: 'none', stroke: '#77756b', 'stroke-opacity': .65, 'vector-effect': 'non-scaling-stroke' }));
      stageArt.append(overlays);
      for (const art of sceneArt.querySelectorAll('[data-transform-target]')) {
        const { x, y, width: w, height: h } = art.getBBox();
        if (w || h) {
          const bounds = svg('g', { transform: art.getAttribute('transform'), 'pointer-events': 'none' });
          bounds.append(svg('rect', { x, y, width: w, height: h, fill: 'none', stroke: '#876b9f', 'vector-effect': 'non-scaling-stroke' }));
          for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) bounds.append(svg('rect', { x: cx - 2.5, y: cy - 2.5, width: 5, height: 5, fill: '#876b9f' }));
          stageArt.append(bounds);
        }
      }
    }

    function paintTransformValues({ x, y, r, s }) {
      [x, y, r, s * 100].forEach((value, index) => {
        transformValues[index].textContent = `${Number(value.toFixed(2))}${[' px', ' px', '°', '%'][index]}`;
      });
    }

    function render() {
      const { view, scene } = H;
      const { frame, stage: stageName, draft, onion } = view;
      const layer = activeLayer();
      const drawing = currentDrawing();
      if (gesture?.kind === 'transform' && (tool() !== 'transform' || stageName !== gesture.stage
        || frame !== gesture.frame || scene !== gesture.scene || transformSubject() !== gesture.subject)) {
        const { pointer } = gesture;
        gesture = null;
        delete stageArt.dataset.transforming;
        if (stageArt.hasPointerCapture(pointer)) stageArt.releasePointerCapture(pointer);
      }
      if (gesture && (gesture.stage !== stageName || (gesture.drawing
        && (gesture.frame !== frame || drawing !== gesture.drawing || !editable())))) {
        const pointer = gesture.pointer;
        gesture = null;
        if (stageArt.hasPointerCapture(pointer)) stageArt.releasePointerCapture(pointer);
      }
      if (stageName !== lastStage) {
        lastStage = stageName;
        if (draft?.stage === stageName && draft.id === drawing?.id) {
          artLayer = draft.art;
          colorId = draft.color ?? colorId;
          if (Object.hasOwn(sizes, draft.tool)) sizes[draft.tool] = draft.size;
          if (view.tool !== draft.tool) { H.patch({ tool: draft.tool }); return; }
        }
      }
      if (isDrawing() && view.tool === 'transform') { H.patch({ tool: 'select' }); return; }
      const activeTool = tool();
      const displayTool = tools[activeTool][0];
      if (selection && (selection.id !== drawing?.id || (selection.index !== null && selection.index >= workingStrokes(drawing).length))) selection = null;
      const picked = color();
      const locked = !!layer?.locked;
      const blocked = !!draft && draft.id !== drawing?.id;
      for (const [id, entry] of toolbarButtons) press(entry, id === activeTool);
      press(onionButton, onion.enabled);
      press(lightButton, light[stageName]);
      press(topButton, onTop);
      press(maskButton, mask);
      press(safeButton, safe);
      press(gridButton, grid);
      cameraButtons.hidden = display.hidden = isDrawing();
      display.value = preview ? 'render' : 'interactive';
      cameraButtons.querySelectorAll('button').forEach(control => { control.disabled = preview; });
      topButton.disabled = preview || activeTool === 'transform';
      lightButton.disabled = (!isDrawing() && preview) || activeTool === 'transform';
      stageArt.dataset.tool = activeTool;
      stageArt.setAttribute('aria-label', `${isDrawing() ? 'Drawing' : 'Camera'} artwork: ${drawing?.name ?? 'empty cell'}`);
      layerReadout.textContent = `${layer?.name ?? 'Drawing'} · ${drawing?.name ?? 'Empty Cell'}`;
      toolReadout.textContent = displayTool;
      frameReadout.textContent = `Fr ${frame}`;
      swatch.style.setProperty('--swatch', picked?.value ?? 'transparent');
      updateZoom();
      fitViewport();
      paintViewport();

      heading.textContent = displayTool;
      const hasSize = Object.hasOwn(presets, activeTool);
      sizing.hidden = !hasSize;
      arts.hidden = activeTool === 'transform' || activeTool === 'hand';
      press(lineArt, artLayer === 'line');
      press(colourArt, artLayer === 'colour');
      if (hasSize) {
        syncField(size, sizes[activeTool], activeTool, document.activeElement !== size);
        const found = presets[activeTool].indexOf(sizes[activeTool]);
        preset.value = found === -1 ? '' : String(found);
      }
      transformInfo.hidden = activeTool !== 'transform';
      if (!transformInfo.hidden) {
        const target = findLayer(view.layer);
        paintTransformValues(gesture?.kind === 'transform' ? gesture.key : target ? localKey(target, frame) : H.transform(null, frame));
      }
      toolHint.textContent = activeTool === 'transform' ? `${findLayer(view.layer)?.name ?? 'No layer'} · ${transformSubject() ? 'Drag artwork or focus Camera and use arrows (Shift: ×10)' : 'Select an editable drawing or peg in OpenGL View'}`
        : activeTool === 'hand' ? 'Drag to pan. Use the wheel to zoom.'
          : blocked ? 'Return to the draft, commit it, or cancel before editing another drawing.'
            : locked ? 'Drawing layer is locked.' : !drawing ? 'Expose a drawing to edit this cell.'
              : !editable() ? 'Switch to OpenGL View or show the drawing layer to edit.'
                : activeTool === 'paint' ? 'Fill a closed contour with the selected colour.' : '';
      toolHint.hidden = !toolHint.textContent;
      selectionActions.hidden = activeTool !== 'select' || selection?.id !== drawing?.id || !selection || !editable() || blocked;
      useColor.disabled = !!selection?.region && !selection?.fillable;
      draftPanel.hidden = !draft;
      const draftDrawing = draft && Object.hasOwn(scene.drawings, draft.id) ? scene.drawings[draft.id] : null;
      draftLabel.textContent = draft ? `Draft · ${draftDrawing?.name ?? draft.id}` : '';
      commit.disabled = !draftDrawing || !!findLayer(draft?.layer)?.locked;
      returnButton.hidden = !blocked && (!draft || stageName === draft.stage);
      returnButton.disabled = !draft || !Object.values(findLayer(draft.layer)?.exposures ?? {}).includes(draft.id);

      onionPanel.hidden = dock.dataset.view !== 'onion';
      colourPanel.hidden = dock.dataset.view !== 'colour';
      substitutionPanel.hidden = dock.dataset.view !== 'substitutions';
      if (!onionPanel.hidden) {
        mode.value = isDrawing() ? 'drawings' : onion.mode;
        mode.disabled = isDrawing();
        mode.title = isDrawing() ? 'Drawing view compares distinct drawings' : '';
        previousColor.value = onion.prevColor;
        nextColor.value = onion.nextColor;
        onionOpacity.value = onion.opacity;
        extentRow.hidden = isDrawing() || onion.mode !== 'frames';
        syncField(extentInputs[0], onion.before);
        syncField(extentInputs[1], onion.after);
        const sources = onionSources();
        const frames = `${stageName}:${layer?.id}:${frame}:${sources.map(source => source.frame).join(',')}`;
        if (scene !== sheetScene || frames !== sheetFrames) {
          sheetScene = scene;
          sheetFrames = frames;
          contactSheet.replaceChildren();
          contactSheet.hidden = !sources.length;
          for (const side of ['previous', 'next']) {
            const strip = group('h-art-strip');
            for (const source of sources) {
              if (source.side !== side) continue;
              const image = svg('svg', { viewBox: `0 0 ${scene.width} ${scene.height}` });
              const art = drawArtwork(source.drawing, source.drawing.strokes);
              if (!isDrawing()) art.setAttribute('transform', placement(layer, source.frame, source.drawing));
              image.append(art);
              strip.append(image);
            }
            contactSheet.append(strip);
          }
        }
        for (const [side, node, ink] of [['previous', previousSource, onion.prevColor], ['next', nextSource, onion.nextColor]]) {
          const list = sources.filter(source => source.side === side).map(source => `Fr ${source.frame} / ${source.drawing.name}`);
          node.style.setProperty('--swatch', ink);
          const value = list.join(', ') || (!onion.enabled ? 'Off' : !isDrawing() && preview ? 'Render View' : '—');
          const label = `${sourceNames[side]}: `;
          if (node.textContent !== label + value) node.replaceChildren(label, html('span', value));
        }
      }
      if (!colourPanel.hidden) {
        if (paletteScene !== scene) {
          paletteScene = scene;
          const focused = palette.contains(document.activeElement) ? document.activeElement.dataset.colour : null;
          palette.replaceChildren();
          for (const entry of scene.palette) {
            const swatchButton = button(entry.name, () => {
              colorId = entry.id;
              rememberContext({ color: entry.id });
            });
            swatchButton.dataset.colour = entry.id;
            swatchButton.prepend(html('i', '', { 'aria-hidden': 'true', class: 'h-art-swatch', style: `--swatch:${entry.value}` }));
            palette.append(swatchButton);
            if (focused === entry.id) swatchButton.focus({ preventScroll: true });
          }
        }
        for (const entry of palette.children) press(entry, entry.dataset.colour === picked?.id);
        syncField(colorName, picked?.name ?? '', picked?.id);
        colorEdit.value = picked?.value ?? '#000000';
        colorName.disabled = colorEdit.disabled = !picked;
      }
      if (!substitutionPanel.hidden) {
        if (pickerScene !== scene || pickerLayer !== layer?.id || pickerLocked !== locked) {
          const focused = thumbnails.contains(document.activeElement) ? document.activeElement.dataset.substitution : null;
          pickerScene = scene;
          pickerLayer = layer?.id;
          pickerLocked = locked;
          thumbnails.replaceChildren();
          for (const item of Object.values(scene.drawings)) {
            if (item.layer !== layer?.id) continue;
            const cell = button(item.name, () => substitute(item.id));
            cell.dataset.substitution = item.id;
            cell.disabled = locked;
            const image = svg('svg', { viewBox: `0 0 ${scene.width} ${scene.height}`, 'aria-hidden': 'true' });
            image.append(drawArtwork(item, item.strokes));
            cell.prepend(image);
            thumbnails.append(cell);
            if (focused === item.id) cell.focus({ preventScroll: true });
          }
        }
        for (const entry of thumbnails.children) press(entry, entry.dataset.substitution === drawing?.id);
        const end = layer && exposureEnd(layer, frame);
        exposureReadout.textContent = !layer ? 'Select a drawing layer' : `${layer.name} · ${end > frame ? `Frames ${frame}–${end}` : `Frame ${frame}`}${locked ? ' · Locked' : ''}${thumbnails.children.length ? '' : ' · No drawings'}`;
        keyOption.disabled = locked || !layer;
      }
    }

    H.subscribe(render);
    render();
  }

  document.addEventListener('DOMContentLoaded', mount, { once: true });
})();