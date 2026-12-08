'use strict';

window.SpriteEditor = (() => {
  const $ = id => document.getElementById(id);
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const zoomSteps = [.5, 1, 2, 3, 4, 5, 6, 8, 12, 16, 24, 32];
  const tileSize = 16;
  const paths = {
    marquee: 'M2 5V2h3m6 0h3v3m0 6v3h-3m-6 0H2v-3m5-9h2m5 5v2m-7 5h2M2 7v2',
    ellipse: 'M5 3C2 4 1 8 3 11m2 2c3 2 7 0 8-2m1-2c1-3-1-6-4-7M7 2h1',
    wand: 'm2 14 9-9 2 2-9 9m3-8 2 2M4 1v4M2 3h4m7-2v3m-1-2h3',
    pencil: 'M2 14 3 10 11 2l3 3-8 8-4 1zm8-11 3 3M3 10l3 3',
    erase: 'm2 10 7-8 5 5-6 7H5zm4-4 6 5m-4 3h6',
    sample: 'm2 12 6-6 2 2-6 6H2zm5-7 4 4m-2-4 2-3 3 3-3 2',
    fill: 'm2 7 5-5 6 6-5 5zm1 1h9M5 5V2m8 8 2 3q0 2-2 2t-2-2z',
    line: 'M2 14 14 2M1 14h2m10-12h2',
    rect: 'M2 3h12v10H2z', filledRect: 'M2 3h12v10H2z',
    circle: 'M14 8a6 5 0 1 1-12 0 6 5 0 1 1 12 0z', filledCircle: 'M14 8a6 5 0 1 1-12 0 6 5 0 1 1 12 0z',
    move: 'M8 1v14M1 8h14M6 3l2-2 2 2M6 13l2 2 2-2M3 6 1 8l2 2m10-4 2 2-2 2',
    hand: 'M4 8V4q1-2 2 0v3-5q1-2 2 0v5-4q1-2 2 0v4-2q1-2 2 0v5l-2 4H6L2 9q0-2 2-1z',
    zoom: 'M11 6a5 5 0 1 1-10 0 5 5 0 1 1 10 0zm-1 4 5 5M6 3v6M3 6h6',
    grid: 'M2 2h12v12H2zM2 8h12M8 2v12', preview: 'M1 3h14v10H1zM4 6h4v4H4z',
  };
  // Tool groups and shortcuts follow the v1.3.18.6 data/gui.xml tool definitions.
  const groups = [
    [['Rectangular Marquee', 'M', 'marquee', 'select'], ['Elliptical Marquee', 'Shift+M', 'ellipse', 'select'], ['Lasso', '', 'marquee', 'held'], ['Polygonal Lasso', '', 'marquee', 'held'], ['Magic Wand', 'W', 'wand', 'wand']],
    [['Pencil', 'B', 'pencil', 'draw'], ['Spray', '', 'pencil', 'held']],
    [['Eraser', 'E', 'erase', 'draw']],
    [['Eyedropper', 'I', 'sample', 'sample']],
    [['Paint Bucket', 'G', 'fill', 'fill'], ['Gradient', '', 'fill', 'held']],
    [['Line', 'L', 'line', 'shape'], ['Curve', '', 'line', 'held']],
    [['Rectangle', 'U', 'rect', 'shape'], ['Filled Rectangle', 'U', 'filledRect', 'shape'], ['Ellipse', 'Shift+U', 'circle', 'shape'], ['Filled Ellipse', 'Shift+U', 'filledCircle', 'shape']],
    [['Move', 'V', 'move', 'move']],
    [['Hand', 'H', 'hand', 'hand'], ['Zoom', 'Z', 'zoom', 'zoom']],
  ].map(group => group.map(([name, key, icon, kind]) => ({name, key, icon, kind})));
  const tools = new Map(groups.flat().map(tool => [tool.name, tool]));
  const shortTools = new Map();
  for (const {name, key} of tools.values()) {
    if (key) (shortTools.get(key) ?? shortTools.set(key, []).get(key)).push(name);
  }

  let editor, surface, canvas, bitmap, onionCanvas, onionBitmap, onionScratch, mask, cursor, coordinates, zoomReadout;
  let imagePixels, handles;
  let palette, fg, bg, fgInput, bgInput, paletteKey, toolControls, contextTool, contextOptions, scaleSelect, zoomOptions;
  let spectrum, hueInput, colorValue;
  let tileContext;
  let actualButton, gridButton, previewButton, scale = 1, clip = null, drag = null, keyboardAnchor = null, openFlyout = null;

  function button(name, label = name, action) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = name;
    el.title = label;
    el.setAttribute('aria-label', label);
    if (action) el.addEventListener('click', action);
    return el;
  }

  function pressed(node, on) {
    node.setAttribute('aria-pressed', String(Boolean(on)));
  }

  function icon(node, key) {
    node.innerHTML = `<svg aria-hidden="true" viewBox="0 0 16 16"><path d="${paths[key]}"${key.startsWith('filled') ? ' class="sp-solid-icon"' : ''}/></svg>`;
  }

  const inside = (doc, x, y) => x >= 0 && y >= 0 && x < doc.width && y < doc.height;
  const layer = doc => doc.layers[doc.view.layer];
  const currentCel = doc => layer(doc)?.cels[doc.view.frame] ?? null;
  const editable = doc => Sprite.layerEditable(doc, doc.view.layer);
  const tilemap = SpriteTilemap;
  const toolFor = (view, row = tilemap.active(Sprite.doc())) => tools.get(row ? view.tileTool : view.tool) ?? tools.get('Pencil');
  const rgb = (bytes, index) => `#${((bytes[index] << 16) | (bytes[index + 1] << 8) | bytes[index + 2]).toString(16).padStart(6, '0')}`;
  const blank = doc => new Array(doc.width * doc.height).fill(null);

  function updateView(fn) {
    const view = Sprite.view();
    if (!view) return;
    fn(view);
    Sprite.changed();
  }

  function hsv(hex, neutralHue = 0) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
    const h = !d ? neutralHue : 60 * (v === r ? (g - b) / d + (g < b ? 6 : 0) : v === g ? (b - r) / d + 2 : (r - g) / d + 4);
    return {h, s: v ? d / v : 0, v};
  }

  function hueColor(h, s, v) {
    const channel = n => {
      const k = (n + h / 60) % 6;
      return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0');
    };
    return `#${channel(5)}${channel(3)}${channel(1)}`;
  }

  function chooseColor(name, ink, hue) {
    updateView(view => {
      view[name] = ink.toLowerCase();
      if (name === 'fg') view.colorHue = hue ?? hsv(ink, view.colorHue).h;
    });
  }

  function renderSpectrum(view) {
    const {h, s, v} = hsv(view.fg);
    const hue = view.colorHue ?? h;
    spectrum.style.setProperty('--spectrum-hue', `${hue}deg`);
    spectrum.style.setProperty('--spectrum-s', `${s * 100}%`);
    spectrum.style.setProperty('--spectrum-v', `${(1 - v) * 100}%`);
    spectrum.setAttribute('aria-label', `Foreground saturation ${Math.round(s * 100)}%, value ${Math.round(v * 100)}%`);
    hueInput.value = Math.round(hue) % 360;
    colorValue.value = view.fg.toUpperCase();
    colorValue.style.setProperty('--swatch', view.fg);
  }

  function mountSpectrum() {
    const picker = document.createElement('div');
    picker.className = 'sp-spectrum-picker';
    picker.innerHTML = '<div id="sp-spectrum" tabindex="0" role="group" aria-describedby="sp-spectrum-keys"><i></i></div><span id="sp-spectrum-keys" class="sp-editor-sr">Left and right change saturation. Up and down change value. Hold Shift for larger steps.</span><input id="sp-hue" type="range" min="0" max="359" aria-label="Foreground hue"><div class="sp-color-value"><output id="sp-fg-value" aria-label="Foreground hex color"></output><span title="RGB paint is opaque; the Eraser creates transparent pixels. Layer and cel opacity are in the Timeline.">α 255</span></div>';
    spectrum = picker.querySelector('#sp-spectrum');
    hueInput = picker.querySelector('#sp-hue');
    colorValue = picker.querySelector('#sp-fg-value');
    const choose = (h, s, v) => chooseColor('fg', hueColor(h, s, v), h);
    const state = () => {
      const view = Sprite.view(), color = hsv(view.fg);
      color.h = view.colorHue ?? color.h;
      return color;
    };
    const pick = event => {
      const {left, top, width, height} = spectrum.getBoundingClientRect();
      choose(state().h, clamp((event.clientX - left) / width, 0, 1), clamp(1 - (event.clientY - top) / height, 0, 1));
    };
    spectrum.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      spectrum.setPointerCapture(event.pointerId);
      spectrum.focus();
      pick(event);
    });
    spectrum.addEventListener('pointermove', event => { if (spectrum.hasPointerCapture(event.pointerId)) pick(event); });
    spectrum.addEventListener('keydown', event => {
      const direction = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1]}[event.key];
      if (!direction) return;
      event.preventDefault();
      const {h, s, v} = state(), step = event.shiftKey ? .1 : .02;
      choose(h, clamp(s + step * direction[0], 0, 1), clamp(v + step * direction[1], 0, 1));
    });
    hueInput.addEventListener('input', () => {
      const {s, v} = state();
      choose(hueInput.valueAsNumber, s, v);
    });
    return picker;
  }

  function renderColors(doc) {
    const key = doc.palette.join(',');
    if (paletteKey !== key) {
      const active = document.activeElement?.dataset.focusKey;
      paletteKey = key;
      palette.replaceChildren(...doc.palette.map((ink, index) => {
        const name = ink.toLowerCase() === '#ffeec2' ? 'Pale gold (#FFEEC2)' : ink.toUpperCase();
        const swatch = button('', name, e => chooseColor(e.shiftKey ? 'bg' : 'fg', ink));
        swatch.dataset.focusKey = `palette-${index}`;
        swatch.style.setProperty('--swatch', ink);
        swatch.title = `${name} · right click or Shift+click for background`;
        swatch.addEventListener('contextmenu', e => { e.preventDefault(); chooseColor('bg', ink); });
        swatch.addEventListener('keydown', e => {
          if (e.shiftKey && ['Enter', ' '].includes(e.key)) { e.preventDefault(); chooseColor('bg', ink); }
        });
        return swatch;
      }));
      if (active?.startsWith('palette-')) [...palette.children].find(b => b.dataset.focusKey === active)?.focus();
    }
    [fg, bg].forEach((chip, i) => {
      const ink = i ? doc.view.bg : doc.view.fg;
      const label = i ? 'Background' : 'Foreground';
      chip.style.setProperty('--swatch', ink);
      chip.title = `${label}: ${ink.toUpperCase()}`;
      chip.setAttribute('aria-label', chip.title);
      (i ? bgInput : fgInput).value = ink;
    });
    [...palette.children].forEach((b, i) => {
      const ink = doc.palette[i].toLowerCase();
      pressed(b, ink === doc.view.fg);
      b.classList.toggle('sp-background-swatch', ink === doc.view.bg);
    });
    $('sp-add-color').disabled = doc.palette.includes(doc.view.fg) || doc.palette.length >= 256;
    renderSpectrum(doc.view);
  }

  function colorChip(name) {
    const chip = document.createElement('label');
    chip.className = 'sp-color-chip';
    chip.append(name === 'fg' ? 'FG' : 'BG');
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.id = `sp-${name}-color`;
    picker.setAttribute('aria-label', name === 'fg' ? 'Foreground color' : 'Background color');
    picker.addEventListener('input', () => chooseColor(name, picker.value));
    chip.append(picker);
    return [chip, picker];
  }

  function mountColors() {
    palette = document.createElement('div');
    palette.id = 'palette';
    palette.setAttribute('role', 'group');
    palette.setAttribute('aria-label', 'Palette');
    [fg, fgInput] = colorChip('fg');
    [bg, bgInput] = colorChip('bg');
    const pair = document.createElement('div');
    pair.className = 'sp-color-pair';
    const swap = button('⇄', 'Switch foreground/background (X)', swapColors);
    swap.id = 'sp-swap';
    pair.append(fg, swap, bg);
    const add = button('+', 'Add foreground color to palette', () => {
      const ink = Sprite.view()?.fg;
      const doc = Sprite.doc();
      if (doc && !doc.palette.includes(ink) && doc.palette.length < 256) Sprite.edit('Add palette color', d => { d.palette.push(ink); });
    });
    add.id = 'sp-add-color';
    $('colors').append(add, palette, mountSpectrum(), pair);
  }

  function swapColors() {
    updateView(view => {
      [view.fg, view.bg] = [view.bg, view.fg];
      view.colorHue = hsv(view.fg, view.colorHue).h;
    });
  }

  function stepColor(delta) {
    const {palette: colors, view} = Sprite.doc();
    if (!colors.length) return;
    const index = colors.indexOf(view.fg);
    chooseColor('fg', colors[(index + colors.length + delta) % colors.length]);
  }

  function setTool(name) {
    const row = tilemap.active(Sprite.doc());
    if (row && !tilemap.supports(name)) { Sprite.announce(`${name} is not available on tilemap layers.`); return; }
    if (drag) finish(true);
    keyboardAnchor = null;
    updateView(view => {
      const group = groups.find(items => items.some(tool => tool.name === name));
      (view.toolVariants ??= {})[group[0].name] = name;
      if (row) view.tileTool = name;
      else view.tool = name;
    });
  }

  function closeFlyout(returnFocus = false) {
    if (!openFlyout) return false;
    const {popup, more} = openFlyout;
    openFlyout = null;
    popup.hidden = true;
    more.setAttribute('aria-expanded', 'false');
    if (returnFocus) more.focus();
    return true;
  }

  function showFlyout(entry) {
    if (openFlyout === entry) { closeFlyout(true); return; }
    closeFlyout();
    openFlyout = entry;
    const {popup, more} = entry;
    more.setAttribute('aria-expanded', 'true');
    popup.hidden = false;
    const top = more.getBoundingClientRect().top;
    popup.style.setProperty('--flyout-rise', `${Math.min(0, window.innerHeight - top - popup.offsetHeight - 6)}px`);
    (popup.querySelector('button[aria-pressed="true"]:not(:disabled)') ?? popup.querySelector('button:not(:disabled)')).focus();
  }

  function mountTools() {
    const strip = $('tools');
    toolControls = groups.map((group, index) => {
      const holder = document.createElement('div');
      holder.className = 'sp-tool-group';
      const entry = {group, active: group[0]};
      const primary = button('', group[0].name, () => setTool(entry.active.name));
      primary.id = `sp-tool-${group[0].icon}`;
      primary.className = 'sp-tool';
      holder.append(primary);
      Object.assign(entry, {primary, options: []});
      if (group.length > 1) {
        const more = button('', `${group[0].name} tool choices`, () => showFlyout(entry));
        more.id = `sp-tool-choices-${index}`;
        more.className = 'sp-tool-more';
        more.setAttribute('aria-expanded', 'false');
        const popup = document.createElement('div');
        popup.className = 'sp-tool-flyout';
        popup.id = `sp-tool-flyout-${index}`;
        popup.hidden = true;
        popup.setAttribute('role', 'group');
        popup.setAttribute('aria-label', `${group[0].name} tool choices`);
        more.setAttribute('aria-controls', popup.id);
        entry.options = group.map(tool => {
          const choice = button('', tool.name, () => { setTool(tool.name); closeFlyout(); primary.focus(); });
          icon(choice, tool.icon);
          const label = document.createElement('span');
          label.textContent = tool.name;
          const hint = document.createElement('kbd');
          hint.textContent = tool.kind === 'held' ? 'Not available' : tool.key;
          choice.append(label, hint);
          choice.disabled = tool.kind === 'held';
          if (choice.disabled) choice.title = `${tool.name} — native tool not included in this study`;
          popup.append(choice);
          return choice;
        });
        popup.addEventListener('keydown', e => {
          if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
          const enabled = entry.options.filter(b => !b.disabled);
          const i = enabled.indexOf(document.activeElement);
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? enabled.length - 1 : (i + (e.key === 'ArrowUp' ? -1 : 1) + enabled.length) % enabled.length;
          e.preventDefault();
          e.stopPropagation();
          enabled[next].focus();
        });
        holder.append(more, popup);
        Object.assign(entry, {more, popup});
      }
      strip.append(holder);
      return entry;
    });
    const tail = document.createElement('div');
    tail.className = 'sp-tools-tail';
    gridButton = button('', 'Show Pixel Grid', () => commands['Pixel Grid']());
    icon(gridButton, 'grid');
    gridButton.id = 'sp-pixel-grid';
    actualButton = button('1:1', 'Actual editor size (1)', () => Sprite.view().zoom === 1 ? commands['Fit Screen']() : commands['Actual Size']());
    actualButton.id = 'sp-actual-size';
    previewButton = button('', 'Preview (F7)', () => SpriteMotion.commands.Preview());
    previewButton.id = 'sp-preview-toggle';
    icon(previewButton, 'preview');
    tail.append(gridButton, actualButton, previewButton);
    strip.append(tail);
    document.addEventListener('pointerdown', e => {
      if (openFlyout && !openFlyout.popup.contains(e.target) && !openFlyout.more.contains(e.target)) closeFlyout();
    });
  }

  function renderTools(doc) {
    const row = tilemap.active(doc), tool = toolFor(doc.view, row);
    for (const entry of toolControls) {
      const belongs = entry.group.includes(tool);
      const active = belongs ? tool : tools.get(doc.view.toolVariants?.[entry.group[0].name]) ?? entry.group[0];
      if (!entry.primary.firstChild || entry.active !== active) icon(entry.primary, active.icon);
      entry.active = active;
      entry.primary.setAttribute('aria-label', active.name);
      entry.primary.disabled = Boolean(row && !tilemap.supports(active.name));
      entry.primary.title = entry.primary.disabled ? `${active.name} — unavailable on tilemap layers` : `${active.name} (${active.key})`;
      if (entry.more) entry.more.disabled = Boolean(row && !entry.group.some(option => tilemap.supports(option.name)));
      pressed(entry.primary, belongs);
      entry.options.forEach((b, i) => {
        const option = entry.group[i];
        pressed(b, option === tool);
        b.disabled = option.kind === 'held' || Boolean(row && !tilemap.supports(option.name));
        b.title = option.kind === 'held' ? `${option.name} — native tool not included in this study` :
          b.disabled ? `${option.name} — unavailable on tilemap layers` : option.name;
      });
    }
    pressed(actualButton, doc.view.zoom === 1);
    pressed(gridButton, doc.view.pixelGrid);
    pressed(previewButton, doc.view.previewOpen);
  }

  function optionControl(label, key, options, get) {
    const wrap = document.createElement('label');
    wrap.append(label);
    const select = document.createElement('select');
    select.id = `sp-context-${key}`;
    select.setAttribute('aria-label', label);
    for (const [value, text] of options) select.add(new Option(text, value));
    select.addEventListener('change', () => updateView(view => { view[key] = get ? get(select.value) : select.value; }));
    wrap.append(select);
    contextOptions.append(wrap);
  }

  function toggleControl(label, key) {
    const wrap = document.createElement('label');
    wrap.className = 'sp-context-check';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = `sp-context-${key}`;
    input.addEventListener('change', () => updateView(view => { view[key] = input.checked; }));
    wrap.append(input, label);
    contextOptions.append(wrap);
  }

  function mountContext() {
    contextTool = document.createElement('output');
    contextTool.id = 'sp-context-tool';
    contextOptions = document.createElement('div');
    contextOptions.className = 'sp-context-options';
    contextOptions.dataset.kind = '';
    scaleSelect = document.createElement('select');
    scaleSelect.id = 'sp-editor-zoom';
    scaleSelect.setAttribute('aria-label', 'Editor zoom');
    zoomOptions = [new Option('Fit', '0'), ...zoomSteps.map(n => new Option(`${n * 100}%`, n))];
    scaleSelect.append(...zoomOptions);
    scaleSelect.addEventListener('change', () => setZoom(Number(scaleSelect.value)));
    const context = $('context');
    context.append(contextTool, contextOptions, scaleSelect);
  }

  const contextValues = {brushSize: 1, ink: 'simple', pixelPerfect: true, contiguous: true, tolerance: 0, sample: 'all', selectMode: 'replace'};
  const setting = (view, key) => view[key] ?? contextValues[key];

  function renderContext(view, row) {
    const tool = toolFor(view, row);
    const tileMode = row && tilemap.mode(view);
    const variant = `${tileMode || 'image'}:${tool.name}`;
    contextTool.textContent = tool.name;
    if (contextOptions.dataset.kind !== variant) {
      contextOptions.dataset.kind = variant;
      contextOptions.replaceChildren();
      if (row) {
        if (tileMode === 'pixels' && tool.kind === 'draw') {
          optionControl('Brush size', 'brushSize', Array.from({length: 16}, (_, i) => [i + 1, `${i + 1} px`]), Number);
        }
      } else if (tool.kind === 'draw' || tool.kind === 'shape') {
        if (!tool.icon.startsWith('filled')) optionControl('Brush size', 'brushSize', Array.from({length: 16}, (_, i) => [i + 1, `${i + 1} px`]), Number);
        if (tool.name !== 'Eraser') optionControl('Ink', 'ink', [['simple', 'Simple Ink'], ['shading', 'Shading'], ['lock', 'Lock Alpha']]);
        if (tool.name === 'Pencil') toggleControl('Pixel-perfect', 'pixelPerfect');
      } else if (['fill', 'wand'].includes(tool.kind)) {
        optionControl('Tolerance', 'tolerance', [0, 8, 16, 32, 64, 128, 255].map(n => [n, String(n)]), Number);
        toggleControl('Contiguous', 'contiguous');
      }
      if (!row && ['select', 'wand'].includes(tool.kind)) optionControl('Selection mode', 'selectMode', [['replace', 'Replace'], ['add', 'Add'], ['subtract', 'Subtract'], ['intersect', 'Intersect']]);
      if (!row && tool.kind === 'sample') optionControl('Source', 'sample', [['all', 'All layers'], ['layer', 'Current layer']]);
      if (tool.kind === 'move') {
        const selected = button('↔', 'Flip selection horizontally (Shift+H)', () => commands['Flip Horizontal']());
        selected.id = 'sp-flip-selection';
        contextOptions.append(selected);
      }
    }
    for (const control of contextOptions.querySelectorAll('select, input')) {
      const key = control.id.slice('sp-context-'.length);
      if (control.type === 'checkbox') control.checked = setting(view, key);
      else control.value = setting(view, key);
    }
    const flip = $('sp-flip-selection');
    if (flip) flip.disabled = !available('Flip Horizontal');
  }

  function makeCanvas() {
    const node = document.createElement('canvas');
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function mountEditor() {
    editor = $('editor');
    surface = document.createElement('div');
    surface.id = 'surface';
    surface.className = 'sp-raster';
    canvas = document.createElement('canvas');
    canvas.id = 'sprite';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Sprite canvas');
    canvas.setAttribute('aria-describedby', 'sp-canvas-keys');
    bitmap = canvas.getContext('2d');
    onionCanvas = makeCanvas();
    onionCanvas.className = 'sp-onion';
    onionBitmap = onionCanvas.getContext('2d');
    onionScratch = makeCanvas().getContext('2d');
    mask = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    mask.classList.add('sp-selection');
    mask.setAttribute('aria-hidden', 'true');
    mask.innerHTML = '<path/><path/><g class="sp-selection-handles"><rect data-corner="nw"/><rect data-corner="ne"/><rect data-corner="sw"/><rect data-corner="se"/></g>';
    handles = mask.querySelector('g');
    cursor = document.createElement('i');
    cursor.id = 'sp-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    surface.append(onionCanvas, canvas, mask, cursor);
    const keys = document.createElement('span');
    keys.className = 'sp-editor-sr';
    keys.id = 'sp-canvas-keys';
    keys.textContent = 'Arrow keys move the pixel cursor. Space uses the tool. For two-point tools, press Space at each point. Alt-click samples; middle-drag pans. In Move, arrows nudge the selection and Control or Command with arrows resizes it. Escape cancels held work.';
    editor.append(surface, keys);
    editor.addEventListener('pointerdown', pointerDown);
    editor.addEventListener('pointermove', pointerMove);
    editor.addEventListener('pointerup', e => { if (drag?.pointer === e.pointerId) { pointerMove(e); if (drag) finish(false); } });
    editor.addEventListener('pointercancel', e => { if (drag?.pointer === e.pointerId) finish(true); });
    editor.addEventListener('lostpointercapture', e => { if (drag?.pointer === e.pointerId) finish(true); });
    editor.addEventListener('contextmenu', e => e.preventDefault());
    editor.addEventListener('auxclick', e => e.preventDefault());
    editor.addEventListener('wheel', e => {
      if (!Sprite.doc() || e.ctrlKey || e.metaKey || drag || !e.deltaY) return;
      e.preventDefault();
      stepZoom(e.deltaY < 0 ? 1 : -1, e);
    }, {passive: false});
    window.addEventListener('blur', () => { if (drag) finish(true); closeFlyout(); });
    new ResizeObserver(() => {
      const doc = Sprite.doc();
      if (doc && editor.clientWidth && editor.clientHeight) layout(doc);
    }).observe(editor);
    coordinates = document.createElement('output');
    coordinates.id = 'coords';
    const canvasStatus = document.createElement('span');
    canvasStatus.id = 'sp-editor-meta';
    zoomReadout = document.createElement('output');
    zoomReadout.id = 'scale';
    $('status').append(coordinates, canvasStatus, zoomReadout);
  }

  function fitScale(doc) {
    return Math.max(1, Math.min(32, Math.floor(Math.min((editor.clientWidth - 24) / doc.width, (editor.clientHeight - 24) / doc.height))));
  }

  function layout(doc) {
    const {view, width, height} = doc;
    const fit = fitScale(doc);
    scale = view.zoom || fit;
    const left = Math.floor((editor.clientWidth - width * scale) / 2 + view.panX);
    const top = Math.floor((editor.clientHeight - height * scale) / 2 + view.panY);
    surface.style.cssText = `--sp-pixel:${scale}px;--sp-check:${scale * 4}px;left:${left}px;top:${top}px;width:${width * scale}px;height:${height * scale}px`;
    const row = tilemap.active(doc);
    surface.style.setProperty('--sp-grid-width', `${(row?.tileset.tileWidth ?? tileSize) * scale}px`);
    surface.style.setProperty('--sp-grid-height', `${(row?.tileset.tileHeight ?? tileSize) * scale}px`);
    surface.classList.toggle('sp-grid-on', row ? view.tileGrid !== false : Boolean(view.grid));
    surface.classList.toggle('sp-pixel-grid-on', Boolean(view.pixelGrid) && scale >= 4);
    editor.dataset.toolKind = drag?.kind ?? toolFor(view).kind;
    zoomOptions[0].text = `Fit (${fit * 100}%)`;
    scaleSelect.value = view.zoom;
    zoomReadout.value = `${scale * 100}%`;
    renderCursor(doc);
    renderHandles(doc);
  }

  function resizeBitmap(node, width, height) {
    if (node.width !== width || node.height !== height) { node.width = width; node.height = height; }
  }

  function renderImage(doc) {
    const {view, width, height} = doc;
    resizeBitmap(canvas, width, height);
    imagePixels = Sprite.composite(doc, view.frame);
    bitmap.putImageData(new ImageData(imagePixels, width, height), 0, 0);
    const ghosts = view.onion ? SpriteMotion.onionFrames(doc) : [];
    onionCanvas.hidden = ghosts.length === 0;
    if (ghosts.length) {
      resizeBitmap(onionCanvas, width, height);
      resizeBitmap(onionScratch.canvas, width, height);
      onionBitmap.clearRect(0, 0, width, height);
      const options = SpriteMotion.onionSettings(doc).currentLayer ? {layerIndex: view.layer} : undefined;
      for (const {frame, tint, opacity} of ghosts) {
        const data = Sprite.composite(doc, frame, options);
        if (tint) {
          const n = parseInt(tint.slice(1), 16);
          for (let i = 0; i < data.length; i += 4) {
            data[i] = ((n >> 16) + data[i]) >> 1;
            data[i + 1] = (((n >> 8) & 255) + data[i + 1]) >> 1;
            data[i + 2] = ((n & 255) + data[i + 2]) >> 1;
          }
        }
        onionScratch.putImageData(new ImageData(data, width, height), 0, 0);
        onionBitmap.globalAlpha = opacity;
        onionBitmap.drawImage(onionScratch.canvas, 0, 0);
      }
    }
  }

  function renderCursor(doc) {
    const {x, y, frame} = doc.view;
    const cx = clamp(x, 0, doc.width - 1), cy = clamp(y, 0, doc.height - 1);
    const row = tilemap.active(doc);
    const tileCursor = row && tilemap.mode(doc.view) === 'tiles';
    const tw = tileCursor ? row.tileset.tileWidth : 1, th = tileCursor ? row.tileset.tileHeight : 1;
    const px = Math.floor(cx / tw) * tw, py = Math.floor(cy / th) * th;
    cursor.style.left = `${px * scale}px`;
    cursor.style.top = `${py * scale}px`;
    cursor.style.width = `${Math.min(tw, doc.width - px) * scale}px`;
    cursor.style.height = `${Math.min(th, doc.height - py) * scale}px`;
    const color = compositedColor(cy * doc.width + cx);
    const tile = row && tilemap.indexAt(doc, row, {x: cx, y: cy});
    const cell = tileCursor ? `Cell ${px / tw}, ${py / th}` : `Pixel ${cx}, ${cy}`;
    coordinates.value = row ? `${cell} · Tile ${tile}` : `${cx}, ${cy}`;
    canvas.setAttribute('aria-label', `Sprite canvas · ${layer(doc)?.name ?? 'No layer'}, frame ${frame + 1}, ${row ? coordinates.value : cell}, ${color?.toUpperCase() ?? 'transparent'}`);
  }

  function compositedColor(index) {
    const offset = index * 4;
    return imagePixels?.[offset + 3] ? rgb(imagePixels, offset) : null;
  }

  function renderHandles(doc) {
    const selection = doc.view.selection;
    const show = selection && toolFor(doc.view).kind === 'move' && editable(doc) && !drag && scale >= 2;
    handles.style.display = show ? '' : 'none';
    if (!show) return;
    const radius = 3 / scale;
    for (const rect of handles.children) {
      const corner = rect.dataset.corner;
      const x = selection.x + (corner.includes('e') ? selection.width : 0);
      const y = selection.y + (corner.includes('s') ? selection.height : 0);
      rect.setAttribute('x', x - radius);
      rect.setAttribute('y', y - radius);
      rect.setAttribute('width', radius * 2);
      rect.setAttribute('height', radius * 2);
    }
  }

  function renderSelection(doc) {
    mask.setAttribute('viewBox', `0 0 ${doc.width} ${doc.height}`);
    const selection = tilemap.active(doc) ? null : doc.view.selection;
    let path = '';
    if (selection && !selection.mask) {
      path = `M${selection.x} ${selection.y}h${selection.width}v${selection.height}h${-selection.width}Z`;
    } else if (selection) {
      for (let j = selection.y; j < selection.y + selection.height; j++) {
        for (let i = selection.x; i < selection.x + selection.width; i++) {
          if (!selected(selection, i, j)) continue;
          if (!selected(selection, i, j - 1)) path += `M${i} ${j}h1`;
          if (!selected(selection, i + 1, j)) path += `M${i + 1} ${j}v1`;
          if (!selected(selection, i, j + 1)) path += `M${i} ${j + 1}h1`;
          if (!selected(selection, i - 1, j)) path += `M${i} ${j}v1`;
        }
      }
    }
    if (keyboardAnchor?.doc === doc.id) {
      const {x, y} = keyboardAnchor.point;
      path += `M${x} ${y}h1v1h-1Z`;
    }
    for (const p of mask.querySelectorAll('path')) p.setAttribute('d', path);
  }

  function render() {
    const doc = Sprite.doc();
    if (drag && (doc !== drag.doc || doc.view.frame !== drag.frame || doc.view.layer !== drag.layer)) {
      if (drag.transaction && doc === drag.doc) { finish(true); return; }
      finish(true, false);
    }
    if (!doc || keyboardAnchor?.doc !== doc.id || keyboardAnchor.frame !== doc.view.frame || keyboardAnchor.layer !== doc.view.layer) keyboardAnchor = null;
    if (!doc) { closeFlyout(); return; }
    renderColors(doc);
    renderTools(doc);
    const row = tilemap.active(doc);
    renderContext(doc.view, row);
    tilemap.render(doc, tileContext);
    renderImage(doc);
    renderSelection(doc);
    layout(doc);
    const s = row ? null : doc.view.selection;
    $('sp-editor-meta').textContent = `${doc.width} × ${doc.height} · Frame ${doc.view.frame + 1}${row ? ` · Tilemap: ${row.name}` : s ? ` · ${s.width} × ${s.height} selection` : ''}`;
  }

  function setZoom(next, anchor) {
    const doc = Sprite.doc();
    if (!doc) return;
    if (anchor) {
      const rect = surface.getBoundingClientRect(), ratio = (next || fitScale(doc)) / scale;
      doc.view.panX += (anchor.clientX - (rect.left + rect.width / 2)) * (1 - ratio);
      doc.view.panY += (anchor.clientY - (rect.top + rect.height / 2)) * (1 - ratio);
    }
    doc.view.zoom = next;
    Sprite.changed();
  }

  function stepZoom(direction, event) {
    const next = direction > 0 ? zoomSteps.find(n => n > scale) : zoomSteps.findLast(n => n < scale);
    if (next !== undefined) setZoom(next, event);
  }

  function pixelAtEvent(e, doc, bounded = false) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / scale), y = Math.floor((e.clientY - rect.top) / scale);
    return bounded ? {x: clamp(x, 0, doc.width - 1), y: clamp(y, 0, doc.height - 1)} : {x, y};
  }

  function setCursor(doc, {x, y}) {
    if (!inside(doc, x, y) || (doc.view.x === x && doc.view.y === y)) return;
    doc.view.x = x;
    doc.view.y = y;
    renderCursor(doc);
  }

  function geometryPoint(doc, point) {
    if (!doc.view.snap) return point;
    return {x: clamp(Math.round(point.x / tileSize) * tileSize, 0, doc.width - 1), y: clamp(Math.round(point.y / tileSize) * tileSize, 0, doc.height - 1)};
  }

  function selectionBox(x, y, width, height, mask = null) { return {x, y, width, height, mask}; }

  function selected(s, x, y) {
    if (!s) return false;
    const i = x - s.x, j = y - s.y;
    return i >= 0 && j >= 0 && i < s.width && j < s.height && (!s.mask || Boolean(s.mask[j * s.width + i]));
  }

  function rectBetween(a, b) {
    return selectionBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x) + 1, Math.abs(a.y - b.y) + 1);
  }

  function ellipseContains(x, y, w, h) {
    return ((2 * x + 1 - w) / w) ** 2 + ((2 * y + 1 - h) / h) ** 2 <= 1;
  }

  function selectionFrom(x, y, w, h, has) {
    const bits = [];
    let left = w, top = h, right = -1, bottom = -1, count = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const on = Boolean(has(x + i, y + j));
      bits.push(Number(on));
      if (on) { left = Math.min(left, i); top = Math.min(top, j); right = Math.max(right, i); bottom = Math.max(bottom, j); count++; }
    }
    if (!count) return null;
    const width = right - left + 1, height = bottom - top + 1;
    let tight = null;
    if (count < width * height) {
      tight = [];
      for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) tight.push(bits[j * w + i]);
    }
    return selectionBox(x + left, y + top, width, height, tight);
  }

  function combineSelection(doc, old, next, mode) {
    if (mode === 'replace' || (!old && mode === 'add')) return next;
    if (!old || !next) return mode === 'intersect' ? null : old;
    const x = Math.min(old.x, next.x), y = Math.min(old.y, next.y);
    const endX = Math.min(doc.width, Math.max(old.x + old.width, next.x + next.width));
    const endY = Math.min(doc.height, Math.max(old.y + old.height, next.y + next.height));
    return selectionFrom(x, y, endX - x, endY - y, (i, j) => {
      const a = selected(old, i, j), b = selected(next, i, j);
      return mode === 'add' ? a || b : mode === 'subtract' ? a && !b : a && b;
    });
  }

  function selectionMode(view, mods) {
    if (mods.shiftKey && (mods.ctrlKey || mods.metaKey)) return 'intersect';
    if (mods.shiftKey && mods.altKey) return 'subtract';
    if (mods.shiftKey) return 'add';
    return setting(view, 'selectMode');
  }

  function replaceSelection(doc, next) {
    if (doc.view.selection && !next) doc.view.previousSelection = doc.view.selection;
    doc.view.selection = next;
  }

  function brushLine(a, b, visit) {
    let {x, y} = a;
    const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y), sx = Math.sign(b.x - x), sy = Math.sign(b.y - y);
    let error = dx - dy;
    for (;;) {
      visit(x, y);
      if (x === b.x && y === b.y) break;
      const step = error * 2;
      if (step > -dy) { error -= dy; x += sx; }
      if (step < dx) { error += dx; y += sy; }
    }
  }

  function pigment(stroke, old) {
    if (stroke.tool.name === 'Eraser') return null;
    if (stroke.inkMode === 'lock') return old ? stroke.color : null;
    if (stroke.inkMode !== 'shading' || !old) return stroke.color;
    const colors = stroke.doc.palette;
    const index = colors.indexOf(old);
    return index < 0 ? old : colors[clamp(index + (stroke.background ? -1 : 1), 0, colors.length - 1)];
  }

  function assign(stroke, index, color) {
    const {doc, pixels, original} = stroke;
    if ((pixels?.[index] ?? null) === color) return;
    if (!stroke.pixels) stroke.pixels = layer(doc).cels[stroke.frame] = blank(doc);
    if (!original.has(index)) original.set(index, stroke.pixels[index]);
    stroke.pixels[index] = color;
  }

  function stamp(stroke, x, y, size) {
    const {doc, selection} = stroke;
    const half = Math.floor(size / 2);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const px = x - half + i, py = y - half + j;
      if (!inside(doc, px, py) || (selection && !selected(selection, px, py))) continue;
      const index = py * doc.width + px;
      const base = stroke.original.has(index) ? stroke.original.get(index) : stroke.pixels?.[index] ?? null;
      assign(stroke, index, pigment(stroke, base));
    }
  }

  function freehand(stroke, point) {
    const {size, perfect, original, doc} = stroke;
    brushLine(stroke.last ?? point, point, (x, y) => {
      const last = stroke.last;
      if (last?.x === x && last.y === y) return;
      stamp(stroke, x, y, size);
      const before = stroke.penultimate;
      if (perfect && before && last && Math.abs(before.x - x) === 1 && Math.abs(before.y - y) === 1 &&
          (before.x === last.x || before.y === last.y) && (x === last.x || y === last.y)) {
        const corner = last.y * doc.width + last.x;
        if (original.has(corner)) assign(stroke, corner, original.get(corner));
      } else stroke.penultimate = last;
      stroke.last = {x, y};
    });
  }

  function restoreTouched(stroke) {
    if (stroke.pixels) for (const [i, value] of stroke.original) stroke.pixels[i] = value;
    stroke.original.clear();
  }

  function paintShape(stroke, point) {
    restoreTouched(stroke);
    const start = geometryPoint(stroke.doc, stroke.start), end = geometryPoint(stroke.doc, point);
    if (stroke.tool.name === 'Line') {
      brushLine(start, end, (x, y) => stamp(stroke, x, y, stroke.size));
      return;
    }
    const {x, y, width, height} = rectBetween(start, end);
    const ellipse = stroke.tool.icon.toLowerCase().includes('circle');
    const solid = stroke.tool.icon.startsWith('filled');
    const has = (i, j) => i >= 0 && j >= 0 && i < width && j < height && (!ellipse || ellipseContains(i, j, width, height));
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      if (has(i, j) && (solid || !has(i - 1, j) || !has(i + 1, j) || !has(i, j - 1) || !has(i, j + 1))) stamp(stroke, x + i, y + j, solid ? 1 : stroke.size);
    }
  }

  function colorNear(a, b, tolerance) {
    if (a === b) return true;
    if (a === null || b === null || !tolerance) return false;
    const u = parseInt(a.slice(1), 16), v = parseInt(b.slice(1), 16);
    return Math.abs((u >> 16) - (v >> 16)) <= tolerance && Math.abs(((u >> 8) & 255) - ((v >> 8) & 255)) <= tolerance && Math.abs((u & 255) - (v & 255)) <= tolerance;
  }

  function matchingPixels(doc, point, pixels, limit) {
    const {width, height, view} = doc;
    const start = point.y * width + point.x;
    const color = pixels?.[start] ?? null;
    const hits = new Uint8Array(width * height);
    const tolerance = setting(view, 'tolerance');
    const matches = i => (!limit || selected(limit, i % width, Math.floor(i / width))) && colorNear(pixels?.[i] ?? null, color, tolerance);
    if (!setting(view, 'contiguous')) {
      for (let i = 0; i < hits.length; i++) if (matches(i)) hits[i] = 1;
      return hits;
    }
    if (!matches(start)) return hits;
    const stack = [start];
    hits[start] = 1;
    const push = i => { if (!hits[i] && matches(i)) { hits[i] = 1; stack.push(i); } };
    while (stack.length) {
      const i = stack.pop(), x = i % width;
      if (x > 0) push(i - 1);
      if (x + 1 < width) push(i + 1);
      if (i >= width) push(i - width);
      if (i + width < hits.length) push(i + width);
    }
    return hits;
  }

  function bucket(stroke) {
    const {doc, start, pixels, color, selection} = stroke;
    if ((pixels?.[start.y * doc.width + start.x] ?? null) === color && setting(doc.view, 'tolerance') === 0) return;
    const hits = matchingPixels(doc, start, pixels, selection);
    for (let i = 0; i < hits.length; i++) if (hits[i]) assign(stroke, i, color);
  }

  function sample(doc, point, event, composite = false) {
    const row = tilemap.active(doc);
    const destination = event.button === 2 || event.shiftKey ? 'bg' : 'fg';
    if (row) {
      const color = tilemap.sample(doc, row, point);
      if (color === undefined) return;
      if (color) chooseColor(destination, color);
      else Sprite.announce('Transparent tile pixel; color unchanged.');
      return;
    }
    const index = point.y * doc.width + point.x;
    const color = !composite && setting(doc.view, 'sample') === 'layer' ? currentCel(doc)?.[index] : compositedColor(index);
    if (color) chooseColor(destination, color);
    else Sprite.announce('Transparent pixel; color unchanged.');
  }

  function marquee(stroke, point) {
    const {doc, start, selection, mode, tool} = stroke;
    const rect = rectBetween(geometryPoint(doc, start), geometryPoint(doc, point));
    const {x, y, width, height} = rect;
    const next = tool.name === 'Elliptical Marquee' ? selectionFrom(x, y, width, height, (i, j) => ellipseContains(i - x, j - y, width, height)) : rect;
    doc.view.selection = combineSelection(doc, selection, next, mode);
  }

  function wand(stroke) {
    const {doc, start, selection, mode} = stroke;
    const hits = matchingPixels(doc, start, currentCel(doc));
    const next = selectionFrom(0, 0, doc.width, doc.height, (x, y) => hits[y * doc.width + x]);
    doc.view.selection = combineSelection(doc, selection, next, mode);
  }

  function movedSelection(doc, selection, dx, dy) {
    return selectionBox(clamp(selection.x + dx, 0, doc.width - selection.width), clamp(selection.y + dy, 0, doc.height - selection.height), selection.width, selection.height, selection.mask);
  }

  function capture(doc, selection, merged = false) {
    const source = merged ? Sprite.composite(doc, doc.view.frame) : currentCel(doc);
    const {x, y, width, height, mask: bits} = selection;
    const pixels = new Array(width * height).fill(null);
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      const k = j * width + i;
      if (bits && !bits[k]) continue;
      const index = (y + j) * doc.width + x + i;
      pixels[k] = merged ? (source[index * 4 + 3] ? rgb(source, index * 4) : null) : source?.[index] ?? null;
    }
    return {x, y, width, height, bits, pixels};
  }

  function eachMasked(clip, visit) {
    for (let j = 0; j < clip.height; j++) for (let i = 0; i < clip.width; i++) {
      const k = j * clip.width + i;
      if (!clip.bits || clip.bits[k]) visit(i, j, clip.pixels[k]);
    }
  }

  function moveContent(stroke, next) {
    restoreTouched(stroke);
    const {doc, selection, lifted, copy} = stroke;
    if (next.x === selection.x && next.y === selection.y && next.width === selection.width && next.height === selection.height) {
      doc.view.selection = stroke.originalSelection;
      return;
    }
    if (!copy) eachMasked(lifted, (x, y) => assign(stroke, (selection.y + y) * doc.width + selection.x + x, null));
    const resample = (x, y) => {
      const i = Math.floor((x - next.x + .5) * lifted.width / next.width);
      const j = Math.floor((y - next.y + .5) * lifted.height / next.height);
      return j * lifted.width + i;
    };
    for (let y = next.y; y < next.y + next.height; y++) for (let x = next.x; x < next.x + next.width; x++) {
      const color = lifted.pixels[resample(x, y)];
      if (color) assign(stroke, y * doc.width + x, color);
    }
    if (stroke.originalSelection) doc.view.selection = lifted.bits ?
      selectionFrom(next.x, next.y, next.width, next.height, (x, y) => lifted.bits[resample(x, y)]) : next;
  }

  function moveDraft(stroke, point, mods) {
    const {doc, start, selection} = stroke;
    let dx = point.x - start.x, dy = point.y - start.y;
    if (mods.shiftKey) { if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0; }
    if (doc.view.snap) {
      dx = Math.round((selection.x + dx) / tileSize) * tileSize - selection.x;
      dy = Math.round((selection.y + dy) / tileSize) * tileSize - selection.y;
    }
    moveContent(stroke, movedSelection(doc, selection, dx, dy));
  }

  function resizeDraft(stroke, dx, dy) {
    if (!dx && !dy) { moveContent(stroke, stroke.selection); return; }
    const {doc, selection: s, corner} = stroke;
    let {x, y} = s;
    let right = x + s.width, bottom = y + s.height;
    if (corner.includes('w')) x = clamp(x + dx, 0, right - 1);
    else right = clamp(right + dx, x + 1, doc.width);
    if (corner.includes('n')) y = clamp(y + dy, 0, bottom - 1);
    else bottom = clamp(bottom + dy, y + 1, doc.height);
    moveContent(stroke, selectionBox(x, y, right - x, bottom - y));
  }

  function targetDenied(doc) {
    Sprite.announce(`${layer(doc)?.name ?? 'Selection'} is not an editable visible image layer.`);
  }

  function editStroke(doc, tool, point, mods, kind = tool.kind) {
    const view = doc.view;
    const background = mods.button === 2;
    const row = tilemap.active(doc);
    if (row) {
      if (kind !== 'draw') return null;
      if (!editable(doc)) { targetDenied(doc); return null; }
      const label = tilemap.mode(view) === 'tiles' ? (tool.name === 'Eraser' ? 'Erase Tiles' : 'Place Tiles') : 'Paint Tile Pixels';
      if (!Sprite.begin(label)) return null;
      return {doc, kind: 'tile', frame: view.frame, layer: view.layer, transaction: true, tiles: tilemap.begin(doc, row, tool.name, background, setting(view, 'brushSize'))};
    }
    const stroke = {doc, tool, kind, start: point, frame: view.frame, layer: view.layer,
      background, color: background ? view.bg : view.fg, inkMode: setting(view, 'ink'),
      size: setting(view, 'brushSize'), selection: view.selection, originalSelection: view.selection,
      perfect: tool.name === 'Pencil' && setting(view, 'pixelPerfect') && setting(view, 'brushSize') === 1,
      mode: selectionMode(view, mods), pixels: currentCel(doc), original: new Map()};
    if (kind === 'move') {
      if (!stroke.selection) {
        stroke.selection = selectionFrom(0, 0, doc.width, doc.height, (x, y) => stroke.pixels?.[y * doc.width + x]);
        if (stroke.selection) stroke.selection = selectionBox(stroke.selection.x, stroke.selection.y, stroke.selection.width, stroke.selection.height);
      }
      if (!stroke.selection) return null;
      stroke.lifted = capture(doc, stroke.selection);
      stroke.copy = mods.ctrlKey || mods.metaKey;
    }
    if (['draw', 'shape', 'fill', 'move'].includes(kind)) {
      if (!editable(doc)) { targetDenied(doc); return null; }
      stroke.transaction = Sprite.begin(kind === 'move' ? 'Transform Pixels' : tool.name);
      if (!stroke.transaction) return null;
    }
    return stroke;
  }

  function advance(stroke, point, mods) {
    const x = stroke.kind === 'hand' ? mods.clientX : point.x;
    const y = stroke.kind === 'hand' ? mods.clientY : point.y;
    if (stroke.updateX === x && stroke.updateY === y && stroke.updateShift === mods.shiftKey) return;
    Object.assign(stroke, {updateX: x, updateY: y, updateShift: mods.shiftKey});
    switch (stroke.kind) {
      case 'tile':
        brushLine(stroke.last ?? point, point, (i, j) => tilemap.stamp(stroke.tiles, i, j));
        stroke.last = point;
        break;
      case 'draw': freehand(stroke, point); break;
      case 'shape': paintShape(stroke, point); break;
      case 'fill': if (!stroke.applied) { bucket(stroke); stroke.applied = true; } break;
      case 'select': marquee(stroke, point); break;
      case 'wand': if (!stroke.applied) { wand(stroke); stroke.applied = true; } break;
      case 'move':
        if (stroke.corner) resizeDraft(stroke, point.x - stroke.start.x, point.y - stroke.start.y);
        else moveDraft(stroke, point, mods);
        break;
      case 'hand': {
        const view = stroke.doc.view;
        view.panX = stroke.panX + mods.clientX - stroke.clientX;
        view.panY = stroke.panY + mods.clientY - stroke.clientY;
        break;
      }
    }
    Sprite.changed();
  }

  function pointerDown(e) {
    const doc = Sprite.doc();
    if (!doc || drag || e.button > 2) return;
    const tool = toolFor(doc.view);
    const corner = e.target.closest('[data-corner]')?.dataset.corner;
    const hand = e.button === 1 || tool.kind === 'hand';
    const point = pixelAtEvent(e, doc);
    if (!hand && !corner && !inside(doc, point.x, point.y)) return;
    e.preventDefault();
    canvas.focus({preventScroll: true});
    keyboardAnchor = null;
    setCursor(doc, point);
    const quickSample = e.altKey && !e.shiftKey && !hand && tool.kind !== 'move';
    if (quickSample || tool.kind === 'sample' && !hand) { sample(doc, point, e, quickSample); return; }
    if (tool.kind === 'zoom' && !hand) { stepZoom(e.button === 2 || e.shiftKey ? -1 : 1, e); return; }
    SpriteMotion.stopPlayback();
    const {view} = doc;
    if (hand) {
      drag = {doc, kind: 'hand', frame: view.frame, layer: view.layer, panX: view.panX, panY: view.panY,
        clientX: e.clientX, clientY: e.clientY};
    } else {
      const grab = tool.kind === 'select' && selectionMode(view, e) === 'replace' && selected(view.selection, point.x, point.y);
      drag = editStroke(doc, tool, point, e, grab ? 'move' : tool.kind);
      if (!drag) return;
      drag.corner = corner;
    }
    drag.pointer = e.pointerId;
    editor.setPointerCapture(e.pointerId);
    advance(drag, point, e);
  }

  function pointerMove(e) {
    const doc = Sprite.doc();
    if (!doc || (drag && (e.pointerId !== drag.pointer || doc !== drag.doc))) return;
    const point = pixelAtEvent(e, doc, Boolean(drag && !drag.corner));
    setCursor(doc, point);
    if (drag) advance(drag, point, e);
  }

  function finish(cancel, notify = true) {
    if (!drag) return false;
    const stroke = drag;
    drag = null;
    if (stroke.pointer !== undefined && editor.hasPointerCapture(stroke.pointer)) editor.releasePointerCapture(stroke.pointer);
    if (cancel && stroke.kind === 'hand') {
      stroke.doc.view.panX = stroke.panX;
      stroke.doc.view.panY = stroke.panY;
    }
    if (cancel && !['hand', 'tile'].includes(stroke.kind)) stroke.doc.view.selection = stroke.originalSelection;
    if (stroke.transaction) {
      if (!notify) return true;
      let committedPixels = !cancel && stroke.tiles ? tilemap.finish(stroke.tiles) : false;
      for (const [i, value] of stroke.original ?? []) {
        if (stroke.pixels[i] !== value) { committedPixels = true; break; }
      }
      if (cancel || !committedPixels) Sprite.cancel();
      else {
        Sprite.commit();
        Sprite.announce(`${layer(stroke.doc).name}, frame ${stroke.frame + 1} edited.`);
      }
    } else {
      if (!cancel && ['select', 'wand'].includes(stroke.kind) && !stroke.doc.view.selection) stroke.doc.view.previousSelection = stroke.originalSelection;
      if (notify) Sprite.changed();
    }
    if (cancel && notify) Sprite.announce('Operation canceled.');
    return true;
  }

  function activeMask(doc) {
    return (!tilemap.active(doc) && doc.view.selection) || selectionBox(0, 0, doc.width, doc.height);
  }

  function mutatePixels(label, doc, target, colorAt) {
    if (!editable(doc)) { targetDenied(doc); return; }
    const before = currentCel(doc);
    const {x, y, width, height} = target;
    SpriteMotion.stopPlayback();
    Sprite.edit(label, d => {
      let pixels = before;
      for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) {
        if (!selected(target, i, j)) continue;
        const index = j * d.width + i, old = pixels?.[index] ?? null;
        const next = colorAt(i, j, old);
        if (next === old) continue;
        if (!pixels) pixels = layer(d).cels[d.view.frame] = blank(d);
        pixels[index] = next;
      }
    });
  }

  function copy(merged = false) {
    const doc = Sprite.doc();
    clip = capture(doc, activeMask(doc), merged);
    Sprite.announce(`Copied ${clip.width} × ${clip.height} pixels to the sprite clipboard.`);
    Sprite.changed();
  }

  function paste() {
    const doc = Sprite.doc();
    if (!clip || !editable(doc)) return;
    const x = clamp(clip.x, 0, Math.max(0, doc.width - clip.width)), y = clamp(clip.y, 0, Math.max(0, doc.height - clip.height));
    const next = selectionFrom(x, y, Math.min(clip.width, doc.width), Math.min(clip.height, doc.height),
      (i, j) => !clip.bits || clip.bits[(j - y) * clip.width + i - x]);
    if (!next) return;
    mutatePixels('Paste', doc, next, (i, j, old) => clip.pixels[(j - y) * clip.width + i - x] ?? old);
    replaceSelection(doc, next);
    Sprite.changed();
  }

  function flip(horizontal) {
    const doc = Sprite.doc(), target = activeMask(doc), copy = capture(doc, target);
    const {x, y, width, height} = target;
    const source = (a, b) => [horizontal ? width - 1 - a : a, horizontal ? b : height - 1 - b];
    const reflected = selectionFrom(x, y, width, height, (i, j) => {
      const [a, b] = source(i - x, j - y);
      return selected(target, x + a, y + b);
    });
    if (!reflected) return;
    const affected = combineSelection(doc, target, reflected, 'add');
    mutatePixels(horizontal ? 'Flip Horizontal' : 'Flip Vertical', doc, affected, (i, j, old) => {
      const [a, b] = source(i - x, j - y);
      if (selected(reflected, i, j)) return copy.pixels[b * width + a];
      return selected(target, i, j) ? null : old;
    });
    if (doc.view.selection) replaceSelection(doc, reflected);
    Sprite.changed();
  }

  function remapSprite(label, width, height, map) {
    SpriteMotion.stopPlayback();
    Sprite.edit(label, doc => {
      const oldWidth = doc.width, oldHeight = doc.height;
      const remap = new Int32Array(width * height).fill(-1);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const [i, j] = map(x, y, oldWidth, oldHeight);
        if (inside(doc, i, j)) remap[y * width + x] = j * oldWidth + i;
      }
      const links = new Map();
      for (const l of doc.layers) {
        l.cels = l.cels.map(cel => {
          if (!cel) return null;
          if (!links.has(cel)) links.set(cel, Array.from(remap, i => i < 0 ? null : cel[i]));
          return links.get(cel);
        });
      }
      doc.width = width;
      doc.height = height;
      doc.view.x = clamp(doc.view.x, 0, width - 1);
      doc.view.y = clamp(doc.view.y, 0, height - 1);
      doc.view.selection = doc.view.previousSelection = null;
    });
  }

  function trim() {
    const doc = Sprite.doc();
    let left = doc.width, top = doc.height, right = -1, bottom = -1;
    const seen = new Set();
    for (const {cels} of doc.layers) for (const cel of cels) {
      if (!cel || seen.has(cel)) continue;
      seen.add(cel);
      for (let i = 0; i < cel.length; i++) if (cel[i]) {
        const x = i % doc.width, y = Math.floor(i / doc.width);
        left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
      }
    }
    if (right < left) { Sprite.announce('Nothing to trim: the sprite is empty.'); return; }
    if (left === 0 && top === 0 && right === doc.width - 1 && bottom === doc.height - 1) return;
    remapSprite('Trim Sprite', right - left + 1, bottom - top + 1, (x, y) => [x + left, y + top]);
  }

  function rotate(clockwise) {
    const doc = Sprite.doc();
    remapSprite(clockwise ? 'Rotate 90° CW' : 'Rotate 90° CCW', doc.height, doc.width,
      (x, y, w, h) => clockwise ? [y, h - 1 - x] : [w - 1 - y, x]);
  }

  function spriteDialog(name) {
    const doc = Sprite.doc(), origin = document.activeElement;
    const properties = name === 'Sprite Properties';
    const dialog = document.createElement('dialog');
    dialog.className = 'sp-editor-dialog';
    dialog.setAttribute('aria-labelledby', 'sp-editor-dialog-title');
    const form = document.createElement('form');
    const heading = document.createElement('h2');
    heading.id = 'sp-editor-dialog-title';
    heading.textContent = name;
    form.append(heading);
    function field(label, value, type) {
      const wrap = document.createElement('label');
      wrap.textContent = label;
      const input = document.createElement('input');
      input.id = `sp-dialog-${label.toLowerCase()}`;
      input.type = type;
      input.value = value;
      input.required = true;
      if (type === 'number') { input.min = 1; input.max = 512; input.step = 1; }
      else input.maxLength = 120;
      wrap.append(input);
      form.append(wrap);
      return input;
    }
    const title = properties ? field('Name', doc.name, 'text') : null;
    const width = properties ? null : field('Width', doc.width, 'number');
    const height = properties ? null : field('Height', doc.height, 'number');
    const info = document.createElement('p');
    info.textContent = properties ? `${doc.width} × ${doc.height} pixels · ${doc.colorMode} · ${doc.frames.length} frames` : name === 'Canvas Size' ? 'Keeps pixels at their current size, anchored top-left. Pixels outside the new canvas are cropped.' : 'Resamples every cel with nearest-neighbor interpolation.';
    form.append(info);
    const actions = document.createElement('div');
    actions.className = 'sp-editor-dialog-actions';
    const accept = button('OK');
    accept.type = 'submit';
    actions.append(button('Cancel', 'Cancel', () => dialog.close()), accept);
    form.append(actions);
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (Sprite.doc() !== doc) { dialog.close(); return; }
      if (properties) {
        const next = title.value.trim();
        if (!next) { title.setCustomValidity('Enter a sprite name.'); title.reportValidity(); return; }
        if (next !== doc.name) { doc.name = next; Sprite.changed(); }
      } else {
        const w = width.valueAsNumber, h = height.valueAsNumber;
        if (w !== doc.width || h !== doc.height) {
          remapSprite(name, w, h, name === 'Canvas Size' ? (x, y) => [x, y] :
            (x, y, ow, oh) => [Math.floor((x + .5) * ow / w), Math.floor((y + .5) * oh / h)]);
        }
      }
      dialog.close();
    });
    title?.addEventListener('input', () => title.setCustomValidity(''));
    dialog.addEventListener('close', () => { dialog.remove(); (origin?.isConnected && !origin.closest('[hidden]') ? origin : canvas).focus({preventScroll: true}); });
    dialog.append(form);
    $('editor-dialogs').append(dialog);
    dialog.showModal();
    (title ?? width).select();
  }

  function selectOp(fn) {
    const doc = Sprite.doc();
    replaceSelection(doc, fn(doc));
    Sprite.changed();
  }

  function pixelEdit(name, colorAt) {
    const doc = Sprite.doc(), target = activeMask(doc);
    mutatePixels(name, doc, target, (i, j, color) => colorAt(doc, target, i, j, color));
  }

  const commands = {
    ...tilemap.commands,
    Undo: () => { if (finish(true)) return; SpriteMotion.stopPlayback({preview: true}); Sprite.undo(); },
    Redo: () => { if (finish(true)) return; SpriteMotion.stopPlayback({preview: true}); Sprite.redo(); },
    Cut: () => { copy(); commands.Clear(); },
    Copy: () => copy(),
    'Copy Merged': () => copy(true),
    Paste: paste,
    Clear: () => pixelEdit('Clear Pixels', () => null),
    Fill: () => pixelEdit('Fill', d => d.view.fg),
    Stroke: () => pixelEdit('Stroke', (d, s, x, y, color) =>
      (!selected(s, x - 1, y) || !selected(s, x + 1, y) || !selected(s, x, y - 1) || !selected(s, x, y + 1)) ? d.view.fg : color),
    'Flip Horizontal': () => flip(true),
    'Flip Vertical': () => flip(false),
    Transform: () => {
      const doc = Sprite.doc();
      if (!doc.view.selection) commands['Select Content']();
      setTool('Move');
    },
    'Sprite Properties': () => spriteDialog('Sprite Properties'),
    'Sprite Size': () => spriteDialog('Sprite Size'),
    'Canvas Size': () => spriteDialog('Canvas Size'),
    Trim: trim,
    'Rotate 90° CW': () => rotate(true),
    'Rotate 90° CCW': () => rotate(false),
    'Select All': () => selectOp(d => selectionBox(0, 0, d.width, d.height)),
    'Select Content': () => selectOp(d => {
      const pixels = currentCel(d);
      return pixels && selectionFrom(0, 0, d.width, d.height, (x, y) => pixels[y * d.width + x]);
    }),
    Deselect: () => selectOp(() => null),
    Reselect: () => selectOp(d => d.view.previousSelection),
    'Invert Selection': () => selectOp(d => selectionFrom(0, 0, d.width, d.height, (x, y) => !selected(d.view.selection, x, y))),
    Grid: () => updateView(v => {
      if (tilemap.active(Sprite.doc())) v.tileGrid = v.tileGrid === false;
      else v.grid = !v.grid;
    }),
    'Pixel Grid': () => updateView(v => { v.pixelGrid = !v.pixelGrid; }),
    'Snap to Grid': () => updateView(v => { v.snap = !v.snap; }),
    'Zoom In': () => stepZoom(1),
    'Zoom Out': () => stepZoom(-1),
    'Actual Size': () => setZoom(1),
    'Fit Screen': () => updateView(v => { v.zoom = 0; v.panX = v.panY = 0; }),
    'Center Sprite': () => updateView(v => { v.panX = v.panY = 0; }),
  };

  const spriteResize = new Set(['Sprite Size', 'Canvas Size', 'Trim', 'Rotate 90° CW', 'Rotate 90° CCW']);
  const pixelOnly = new Set(['Cut', 'Copy', 'Paste', 'Clear', 'Fill', 'Stroke', 'Flip Horizontal', 'Flip Vertical', 'Transform',
    'Select All', 'Select Content', 'Reselect', 'Invert Selection', 'Snap to Grid']);

  function heldReason(name) {
    const doc = Sprite.doc();
    if (spriteResize.has(name) && doc?.layers.some(row => row.kind === 'tilemap')) return 'Not available while the sprite contains tilemap layers.';
    if (pixelOnly.has(name) && tilemap.active(doc)) return 'Not available on tilemap layers.';
    return '';
  }

  function available(name) {
    const doc = Sprite.doc();
    if (!doc) return false;
    if (drag && name !== 'Undo' && name !== 'Redo') return false;
    if (Object.hasOwn(tilemap.commands, name)) return Boolean(tilemap.active(doc));
    if (heldReason(name)) return false;
    switch (name) {
      case 'Undo': return Boolean(drag?.transaction || Sprite.canUndo());
      case 'Redo': return Sprite.canRedo();
      case 'Paste': return Boolean(clip && editable(doc));
      case 'Cut': case 'Clear': case 'Fill': case 'Stroke': case 'Flip Horizontal': case 'Flip Vertical': return editable(doc);
      case 'Transform': return Boolean(editable(doc) && (doc.view.selection || currentCel(doc)));
      case 'Deselect': return Boolean(doc.view.selection);
      case 'Reselect': return Boolean(doc.view.previousSelection);
      case 'Select Content': return Boolean(currentCel(doc));
      default: return true;
    }
  }

  function checked(name) {
    if (Object.hasOwn(tilemap.commands, name)) return Boolean(tilemap.active(Sprite.doc()) && tilemap.checked(name, Sprite.view()));
    if (name === 'Grid' && tilemap.active(Sprite.doc())) return Sprite.view().tileGrid !== false;
    const keys = {Grid: 'grid', 'Pixel Grid': 'pixelGrid', 'Snap to Grid': 'snap'};
    if (name in keys) return Boolean(Sprite.view()?.[keys[name]]);
    if (name === 'Actual Size') return Sprite.view()?.zoom === 1;
    if (name === 'Fit Screen') return Sprite.view()?.zoom === 0;
  }

  function nudge(doc, dx, dy, mods) {
    if (mods.altKey) { updateView(v => { v.selection = movedSelection(doc, v.selection, dx, dy); }); return; }
    if (!editable(doc)) { targetDenied(doc); return; }
    SpriteMotion.stopPlayback();
    const tool = toolFor(doc.view), point = {x: doc.view.x, y: doc.view.y};
    drag = editStroke(doc, tool, point, mods, 'move');
    if (!drag) return;
    moveContent(drag, movedSelection(doc, drag.selection, dx, dy));
    finish(false);
  }

  function useKeyboardTool(doc, event) {
    const view = doc.view, tool = toolFor(view), point = {x: clamp(view.x, 0, doc.width - 1), y: clamp(view.y, 0, doc.height - 1)};
    if (tool.kind === 'hand') return commands['Center Sprite']();
    if (tool.kind === 'sample') return sample(doc, point, event);
    if (tool.kind === 'zoom') return stepZoom(event.shiftKey ? -1 : 1);
    SpriteMotion.stopPlayback();
    const needsEndpoint = ['shape', 'select', 'move'].includes(tool.kind);
    if (needsEndpoint && !keyboardAnchor) {
      keyboardAnchor = {doc: doc.id, frame: view.frame, layer: view.layer, point};
      renderSelection(doc);
      Sprite.announce('Start set. Move the cursor, then press Space to apply or Escape to cancel.');
      return;
    }
    const start = keyboardAnchor?.point ?? point;
    keyboardAnchor = null;
    drag = editStroke(doc, tool, start, event);
    if (!drag) { renderSelection(doc); return; }
    advance(drag, point, event);
    finish(false);
  }

  function keydown(e) {
    const doc = Sprite.doc();
    if (!doc) return false;
    const onCanvas = e.target === canvas;
    const command = e.ctrlKey || e.metaKey;
    const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    let handled = false;
    const run = name => {
      if (available(name)) commands[name]();
      else { const reason = heldReason(name); if (reason) Sprite.announce(reason); }
      return true;
    };
    if (e.key === 'Escape' || (onCanvas && e.key === 'Enter' && keyboardAnchor)) {
      if (e.key === 'Escape' && closeFlyout(true)) handled = true;
      else if (e.key === 'Escape' && drag) handled = finish(true);
      else if (keyboardAnchor) {
        if (e.key === 'Enter') useKeyboardTool(doc, e);
        else { keyboardAnchor = null; renderSelection(doc); Sprite.announce('Operation canceled.'); }
        handled = true;
      } else if (onCanvas && doc.view.selection) handled = run('Deselect');
    }
    else if (drag && [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) handled = true;
    else if (onCanvas && key.startsWith('Arrow')) {
      const [dx, dy] = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[key];
      if (command && toolFor(doc.view).kind === 'move' && doc.view.selection && editable(doc)) {
        SpriteMotion.stopPlayback();
        drag = editStroke(doc, toolFor(doc.view), {x: doc.view.x, y: doc.view.y}, {}, 'move');
        if (drag) { drag.corner = 'se'; resizeDraft(drag, dx, dy); finish(false); }
        e.preventDefault();
        return true;
      }
      if (command) return false;
      const movingSelection = !keyboardAnchor && doc.view.selection && ['select', 'move'].includes(toolFor(doc.view).kind);
      if (e.altKey && !movingSelection) return false;
      if (toolFor(doc.view).kind === 'hand') updateView(v => { v.panX += dx * scale; v.panY += dy * scale; });
      else if (movingSelection) nudge(doc, dx * (e.shiftKey ? tileSize : 1), dy * (e.shiftKey ? tileSize : 1), e);
      else {
        const row = tilemap.active(doc);
        const byTile = row && tilemap.mode(doc.view) === 'tiles';
        const stepX = byTile ? row.tileset.tileWidth : 1, stepY = byTile ? row.tileset.tileHeight : 1;
        setCursor(doc, {x: clamp(doc.view.x + dx * stepX, 0, doc.width - 1), y: clamp(doc.view.y + dy * stepY, 0, doc.height - 1)});
        Sprite.changed();
      }
      handled = true;
    } else if (onCanvas && e.key === ' ' && !command) {
      if (!e.repeat) useKeyboardTool(doc, e);
      handled = true;
    } else if (command && !e.altKey) {
      const bindings = e.shiftKey ? {Z: 'Redo', D: 'Reselect', C: 'Copy Merged', '"': 'Pixel Grid'} :
        {Z: 'Undo', Y: 'Redo', A: 'Select All', D: 'Deselect', C: 'Copy', X: 'Cut', V: 'Paste', "'": 'Grid'};
      if (bindings[key] && (onCanvas || ['Z', 'Y', 'D', "'", '"'].includes(key))) handled = run(bindings[key]);
    } else if (!e.altKey) {
      const shortcut = `${e.shiftKey ? 'Shift+' : ''}${key}`;
      const candidates = shortTools.get(shortcut);
      if (candidates) { setTool(candidates[(candidates.indexOf(toolFor(doc.view).name) + 1) % candidates.length]); handled = true; }
      else if (key === 'F4') { fgInput.click(); handled = true; }
      else if (key === 'X' && !e.shiftKey) { swapColors(); handled = true; }
      else if (['[', ']', '9', '0'].includes(key) && !e.shiftKey) { stepColor(['[', '9'].includes(key) ? -1 : 1); handled = true; }
      else if (['-', '=', '+'].includes(key) && (!tilemap.active(doc) || tilemap.mode(doc.view) === 'pixels')) {
        updateView(v => { v.brushSize = clamp(setting(v, 'brushSize') + (key === '-' ? -1 : 1), 1, 16); });
        handled = true;
      }
      else if (/^[1-6]$/.test(key) && !e.shiftKey) { setZoom([1, 2, 4, 8, 16, 32][Number(key) - 1]); handled = true; }
      else if (key === '`' || key === '~') { setZoom(.5); handled = true; }
      else if (key === 'C' && !e.shiftKey) handled = run('Canvas Size');
      else if (shortcut === 'Shift+Z') handled = run('Center Sprite');
      else if (shortcut === 'Shift+S') handled = run('Snap to Grid');
      else if (shortcut === 'Shift+H') handled = run('Flip Horizontal');
      else if (shortcut === 'Shift+V') handled = run('Flip Vertical');
      else if (onCanvas && shortcut === 'Shift+Delete') handled = run('Cut');
      else if (onCanvas && !e.shiftKey && ['F', 'S', 'Delete', 'Backspace'].includes(key)) handled = run({F: 'Fill', S: 'Stroke', Delete: 'Clear', Backspace: 'Clear'}[key]);
    }
    if (handled) e.preventDefault();
    return handled;
  }

  function init() {
    mountColors();
    mountTools();
    mountContext();
    tileContext = tilemap.mount();
    mountEditor();
    Sprite.subscribe(render);
    render();
  }

  function setActive(active) {
    if (active) return;
    if (drag) finish(true);
    closeFlyout();
    if (keyboardAnchor) {
      keyboardAnchor = null;
      if (Sprite.doc()) renderSelection(Sprite.doc());
    }
  }

  const publicCommands = Object.fromEntries(Object.entries(commands).map(([name, perform]) => [name, () => {
    if (available(name)) return perform();
    const reason = heldReason(name);
    if (reason) Sprite.announce(reason);
  }]));

  return {init, commands: publicCommands, available, heldReason, checked, keydown, setActive, zoom: () => scale};
})();
