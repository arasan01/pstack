const photoLayers = (() => {
  const limit = 16;
  let serial = 0;

  // Masks live in uncropped source pixels, independently of the Viewer scale or export width.
  function maskCanvas(width, height, crop, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.translate(width / 2, height / 2);
    ctx.scale(width / crop.width, height / crop.height);
    ctx.rotate(crop.turn * Math.PI / 2);
    ctx.translate(-crop.x - crop.cw / 2, -crop.y - crop.ch / 2);
    paint(ctx, crop.w, crop.h);
    return canvas;
  }

  function paintMask(ctx, width, height, layer) {
    ctx.fillStyle = ctx.strokeStyle = '#fff';
    if (layer.filled) ctx.fillRect(0, 0, width, height);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const { erase, radius, points } of layer.strokes) {
      ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
      ctx.beginPath();
      const [first] = points;
      if (points.length === 1) {
        ctx.arc(first.x * width, first.y * height, radius, 0, 2 * Math.PI);
        ctx.fill();
      } else {
        ctx.lineWidth = radius * 2;
        ctx.moveTo(first.x * width, first.y * height);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x * width, points[i].y * height);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function nonempty(layer) {
    return layer && (layer.filled || layer.strokes.some(stroke => !stroke.erase));
  }

  function makeMask(width, height, crop, layer) {
    return maskCanvas(width, height, crop, (ctx, w, h) => paintMask(ctx, w, h, layer));
  }

  function fullCrop(w, h) {
    return { x: 0, y: 0, cw: w, ch: h, w, h, width: w, height: h, turn: 0 };
  }

  function apply(imageData, crop, settings) {
    const { data, width, height } = imageData;
    for (const layer of settings.layers) {
      const opacity = layer.opacity / 100;
      if (!layer.enabled || opacity === 0 || layer.exposure === 0 || !nonempty(layer)) continue;
      const solid = layer.filled && !layer.strokes.length;
      const mask = solid ? null : makeMask(width, height, crop, layer).getContext('2d').getImageData(0, 0, width, height).data;
      const gain = 2 ** layer.exposure;
      const tones = new Float32Array(256);
      for (let i = 0; i < tones.length; i++) {
        const value = i / 255;
        const linear = (value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4) * gain;
        tones[i] = Math.min(255, 255 * (linear <= .0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - .055));
      }
      for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3] || (mask && !mask[i + 3])) continue;
        const amount = mask ? opacity * mask[i + 3] / 255 : opacity;
        for (let channel = i; channel < i + 3; channel++) {
          const value = data[channel];
          data[channel] = value + (tones[value] - value) * amount;
        }
      }
    }
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(text, label) {
    const node = element('button', '', text);
    node.type = 'button';
    if (label) {
      node.title = label;
      node.setAttribute('aria-label', label);
    }
    return node;
  }

  function range(text, className, min, max, unit) {
    const label = element('label', className, text);
    const input = element('input');
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.setAttribute('aria-label', unit === 'px' ? `${text} (source pixels)` : text);
    const output = element('output');
    label.append(input, output);
    return { label, input, display(value) {
      input.value = value;
      output.value = `${value}${unit === '%' ? '%' : ` ${unit}`}`;
      input.setAttribute('aria-valuetext', unit === 'px' ? `${value} source pixels` : `${value}%`);
    } };
  }

  function mount(bridge) {
    const root = bridge.mount;
    const picture = bridge.picture;
    const header = element('h2', '', 'Layers & Masks');
    header.id = 'layers-label';
    root.setAttribute('aria-labelledby', header.id);
    const tools = element('div', 'mask-tools');
    const brush = button('Draw Mask');
    const erase = button('Erase');
    const visibility = button('Show Mask');
    brush.setAttribute('aria-keyshortcuts', 'B');
    erase.setAttribute('aria-keyshortcuts', 'E');
    visibility.setAttribute('aria-keyshortcuts', 'M');
    brush.title = 'Draw Mask (B)';
    erase.title = 'Erase Mask (E)';
    visibility.title = 'Show Mask (M)';
    tools.append(brush, erase, visibility);
    const actions = element('div', 'mask-actions');
    const add = button('+', 'New Empty Adjustment Layer');
    const addMenu = element('details', 'mask-add-menu');
    const more = element('summary', '', '⌄');
    more.setAttribute('aria-label', 'New Layer options');
    more.title = 'New Layer options';
    const filled = button('New Filled Adjustment Layer');
    addMenu.append(more, filled);
    const remove = button('−', 'Remove Selected Layer');
    actions.append(element('span', '', 'Layers'), add, addMenu, remove);
    const list = element('div', 'mask-rows');
    const imageLayer = button('Image Layer');
    imageLayer.className = 'mask-layer';
    list.append(imageLayer);
    const opacity = range('Opacity', 'mask-opacity', 0, 100, '%');
    const radius = range('Radius', 'mask-controls', 1, 250, 'px');
    const hint = element('p', 'mask-hint');
    root.replaceChildren(header, tools, actions, list, opacity.label, radius.label, hint);
    const overlay = element('canvas', 'mask-overlay');
    const cursor = element('span', 'mask-brush-cursor');
    for (const node of [overlay, cursor]) {
      node.hidden = true;
      node.setAttribute('aria-hidden', 'true');
      picture.append(node);
    }
    const rows = new Map();
    let layoutBox, overlayCache, pointer, stroke, opacityLayer;

    function selectedLayer(settings = bridge.edit()) {
      return settings.layers.find(layer => layer.id === bridge.view().layerId) ?? null;
    }

    function patchLayer(layer, updates) {
      return { layers: bridge.edit().layers.map(current => current.id === layer.id ? { ...current, ...updates } : current) };
    }

    function changeLayer(layer, updates) {
      bridge.commit(patchLayer(layer, updates));
    }

    function selectLayer(id) {
      stop();
      bridge.view().layerId = id;
      bridge.redraw();
    }

    function createLayer(filled) {
      if (!bridge.editable()) return null;
      const { layers } = bridge.edit();
      if (layers.length === limit) return null;
      const number = ++serial;
      const layer = { id: number, name: `Adjustment Layer ${number}`, enabled: true, opacity: 100, exposure: 0, filled, strokes: [] };
      bridge.view().layerId = layer.id;
      bridge.commit({ layers: [...layers, layer] });
      return layer;
    }

    function createRow(layer) {
      const node = element('div', 'mask-row');
      const enabled = element('input');
      enabled.type = 'checkbox';
      enabled.setAttribute('aria-label', `Enable ${layer.name}`);
      const select = button('');
      select.className = 'mask-layer';
      const thumbnail = element('canvas', 'mask-thumbnail');
      thumbnail.width = 32;
      thumbnail.height = 27;
      thumbnail.setAttribute('aria-hidden', 'true');
      const name = element('span', '', layer.name);
      const value = element('span', 'mask-row-opacity');
      select.setAttribute('aria-label', layer.name);
      select.append(thumbnail, name, value);
      node.append(enabled, select);
      enabled.addEventListener('change', () => {
        const current = bridge.edit().layers.find(item => item.id === layer.id);
        if (current) changeLayer(current, { enabled: enabled.checked });
      });
      select.addEventListener('click', () => selectLayer(layer.id));
      return { node, enabled, select, thumbnail, value };
    }

    function updateThumbnail(row, layer, crop) {
      if (!crop || (row.filled === layer.filled && row.strokes === layer.strokes && row.width === crop.w && row.height === crop.h)) return;
      row.filled = layer.filled;
      row.strokes = layer.strokes;
      row.width = crop.w;
      row.height = crop.h;
      const thumbnail = row.thumbnail;
      const ctx = thumbnail.getContext('2d');
      ctx.clearRect(0, 0, thumbnail.width, thumbnail.height);
      if (!nonempty(layer)) return;
      const scale = Math.min(thumbnail.width / crop.w, thumbnail.height / crop.h);
      const width = Math.max(1, Math.round(crop.w * scale));
      const height = Math.max(1, Math.round(crop.h * scale));
      ctx.drawImage(makeMask(width, height, fullCrop(crop.w, crop.h), layer), (thumbnail.width - width) / 2, (thumbnail.height - height) / 2);
    }

    function update() {
      const layers = bridge.edit().layers;
      const active = selectedLayer();
      const view = bridge.view();
      const crop = bridge.geometry();
      const available = bridge.editable();
      for (const [id, row] of rows) if (!layers.some(layer => layer.id === id)) {
        row.node.remove();
        rows.delete(id);
      }
      let before = imageLayer;
      for (const layer of layers) {
        if (!rows.has(layer.id)) rows.set(layer.id, createRow(layer));
        const row = rows.get(layer.id);
        if (row.node.nextElementSibling !== before) list.insertBefore(row.node, before);
        before = row.node;
        row.enabled.disabled = row.select.disabled = !available;
        row.enabled.checked = layer.enabled;
        row.select.setAttribute('aria-pressed', String(active?.id === layer.id));
        row.value.textContent = `${layer.opacity}%`;
        updateThumbnail(row, layer, crop);
      }
      imageLayer.setAttribute('aria-pressed', String(!active));
      imageLayer.disabled = !available;
      add.disabled = filled.disabled = !available || layers.length === limit;
      addMenu.hidden = add.disabled;
      remove.disabled = opacity.input.disabled = !available || !active;
      brush.disabled = !available || (!active && layers.length === limit);
      erase.disabled = !available || !nonempty(active);
      visibility.disabled = !available || !nonempty(active);
      brush.setAttribute('aria-pressed', String(view.maskBrush === 'draw' && Boolean(active)));
      erase.setAttribute('aria-pressed', String(view.maskBrush === 'erase' && Boolean(active)));
      visibility.setAttribute('aria-pressed', String(Boolean(view.showMask && active)));
      opacity.display(active?.opacity ?? 100);
      radius.label.hidden = !brushing();
      if (crop) {
        radius.input.max = Math.max(1, Math.min(512, Math.round(Math.min(crop.w, crop.h) / 3)));
        radius.display(brushRadius());
      }
      hint.textContent = !available ? '' : layers.length === limit && !active ? 'Layer limit reached. Select an existing layer.' : brushing() ?
        'Drag to paint. Arrow keys aim; Enter stamps; Esc leaves the brush.' : active && !nonempty(active) ? 'Empty mask · Draw Mask to apply local exposure.' : '';
      hint.hidden = !hint.textContent;
      renderOverlay();
    }

    function brushRadius() {
      const crop = bridge.geometry();
      return Math.max(1, Math.min(Number(radius.input.max), bridge.view().maskRadius ?? Math.round(Math.min(crop.w, crop.h) * .055)));
    }

    function brushing() { return Boolean(bridge.view().maskBrush && selectedLayer()); }

    function activateBrush(mode) {
      if (!bridge.editable()) return false;
      if (brushing() && bridge.view().maskBrush === mode) {
        stop();
        update();
        bridge.redraw();
        return true;
      }
      const layer = selectedLayer() ?? (mode === 'draw' ? createLayer(false) : null);
      if (!layer || (mode === 'erase' && !nonempty(layer))) return false;
      bridge.activateTool();
      bridge.view().maskBrush = mode;
      picture.classList.add('mask-brushing');
      pointer = { x: picture.clientWidth / 2, y: picture.clientHeight / 2 };
      picture.tabIndex = 0;
      picture.focus({ preventScroll: true });
      update();
      bridge.redraw();
      return true;
    }

    function toggleMask() {
      if (!bridge.editable() || !nonempty(selectedLayer())) return false;
      const view = bridge.view();
      view.showMask = !view.showMask;
      update();
      return true;
    }

    function renderOverlay() {
      const crop = bridge.geometry();
      const layer = selectedLayer();
      const view = bridge.view();
      const box = layoutBox;
      const available = Boolean(crop && box && bridge.editable());
      const active = available && brushing();
      cursor.hidden = !active || !pointer;
      if (active) {
        picture.setAttribute('aria-label', `${view.maskBrush === 'erase' ? 'Erase' : 'Draw'} mask; arrow keys aim, Enter stamps, Escape leaves the brush. Shift and arrows pan.`);
        if (pointer) {
          const diameter = 2 * brushRadius() * box.width / crop.width;
          cursor.style.width = cursor.style.height = `${diameter}px`;
          cursor.style.left = `${pointer.x}px`;
          cursor.style.top = `${pointer.y}px`;
        }
      }
      const show = Boolean(available && nonempty(layer) && (view.showMask || stroke) && (!view.comparing || view.mode === 'split'));
      overlay.hidden = !show;
      if (!show) return;
      const scale = Math.min(1, 800 / Math.max(crop.width, crop.height));
      const width = Math.max(1, Math.round(crop.width * scale));
      const height = Math.max(1, Math.round(crop.height * scale));
      if (overlayCache?.layer !== layer || overlayCache?.crop !== crop) {
        overlayCache = { layer, crop };
        overlay.width = width;
        overlay.height = height;
        const ctx = overlay.getContext('2d');
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(makeMask(width, height, crop, layer), 0, 0);
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = 'rgba(255, 45, 54, .46)';
        ctx.fillRect(0, 0, width, height);
      }
      overlay.style.left = `${box.left}px`;
      overlay.style.top = `${box.top}px`;
      overlay.style.width = `${box.width}px`;
      overlay.style.height = `${box.height}px`;
      overlay.style.clipPath = view.comparing ? `inset(0 0 0 ${Math.max(0, picture.clientWidth * view.split - box.left)}px)` : 'none';
    }

    function pointerPosition(clientX, clientY) {
      const rect = picture.getBoundingClientRect();
      return { x: Math.max(0, Math.min(rect.width, clientX - rect.left)), y: Math.max(0, Math.min(rect.height, clientY - rect.top)) };
    }

    function brushPoint() {
      const rect = picture.getBoundingClientRect();
      return bridge.sourceAt(rect.left + pointer.x, rect.top + pointer.y);
    }

    function makeStroke(point) {
      return { erase: bridge.view().maskBrush === 'erase', radius: brushRadius(), points: [point] };
    }

    function strokePatch(layer, entry) {
      return patchLayer(layer, { strokes: [...layer.strokes, entry] });
    }

    function previewStroke() {
      stroke.frame = 0;
      const { layer, entry } = stroke;
      bridge.preview(strokePatch(layer, { ...entry, points: entry.points.slice() }));
    }

    function pointerDown(event) {
      if (!brushing() || !bridge.editable() || !event.isPrimary || event.button !== 0 || event.shiftKey || !picture.contains(event.target) || event.target.closest('#divider')) return false;
      pointer = pointerPosition(event.clientX, event.clientY);
      const point = brushPoint();
      if (!point) return false;
      picture.focus({ preventScroll: true });
      picture.setPointerCapture(event.pointerId);
      stroke = { id: event.pointerId, layer: selectedLayer(), entry: makeStroke(point), frame: 0 };
      previewStroke();
      return true;
    }

    function pointerMove(event) {
      if (!brushing() || (!stroke && !picture.contains(event.target))) return false;
      if (stroke && stroke.id !== event.pointerId) return false;
      pointer = pointerPosition(event.clientX, event.clientY);
      if (stroke) {
        const point = brushPoint();
        const crop = bridge.geometry();
        const { points, radius } = stroke.entry;
        const last = points.at(-1);
        if (point && Math.hypot((point.x - last.x) * crop.w, (point.y - last.y) * crop.h) >= radius * .12) {
          points.push(point);
          if (!stroke.frame) stroke.frame = requestAnimationFrame(previewStroke);
        }
      }
      renderOverlay();
      return Boolean(stroke);
    }

    function endStroke(commit) {
      if (!stroke) return;
      const { id, frame, layer, entry } = stroke;
      stroke = undefined;
      if (frame) cancelAnimationFrame(frame);
      if (picture.hasPointerCapture(id)) picture.releasePointerCapture(id);
      bridge.preview(null);
      if (commit) bridge.commit(strokePatch(layer, entry));
    }

    function pointerUp(event) {
      if (stroke?.id !== event.pointerId) return false;
      pointerMove(event);
      endStroke(true);
      return true;
    }

    function pointerCancel(event) {
      if (stroke?.id !== event.pointerId) return false;
      endStroke(false);
      renderOverlay();
      return true;
    }

    function stop() {
      endStroke(false);
      if (opacityLayer) {
        opacityLayer = undefined;
        bridge.preview(null);
      }
      bridge.view().maskBrush = null;
      pointer = undefined;
      picture.classList.remove('mask-brushing');
      cursor.hidden = true;
    }

    function keyDown(event) {
      if (!bridge.editable() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.target.closest('input, textarea, select, [contenteditable]')) return false;
      if (event.key.toLowerCase() === 'm') return toggleMask();
      if (event.repeat && /^[be]$/i.test(event.key)) return brushing();
      if (event.key.toLowerCase() === 'b') return activateBrush('draw');
      if (event.key.toLowerCase() === 'e') return activateBrush('erase');
      if (!brushing() || event.target !== picture) return false;
      if (event.key === 'Escape') {
        const target = bridge.view().maskBrush === 'erase' ? erase : brush;
        stop();
        update();
        bridge.redraw();
        target.focus({ preventScroll: true });
        return true;
      }
      if (stroke || event.shiftKey) return false;
      const delta = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[event.key];
      if (delta) {
        const rect = picture.getBoundingClientRect();
        pointer = pointerPosition(rect.left + pointer.x + delta[0], rect.top + pointer.y + delta[1]);
        renderOverlay();
        return true;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        if (event.repeat) return true;
        const point = brushPoint();
        if (point) bridge.commit(strokePatch(selectedLayer(), makeStroke(point)));
        return true;
      }
      return false;
    }

    add.addEventListener('click', () => createLayer(false));
    filled.addEventListener('click', () => {
      addMenu.open = false;
      createLayer(true);
      more.focus();
    });
    document.addEventListener('click', event => {
      if (addMenu.open && !addMenu.contains(event.target)) addMenu.open = false;
    });
    addMenu.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !addMenu.open) return;
      event.preventDefault();
      addMenu.open = false;
      more.focus();
    });
    remove.addEventListener('click', () => {
      const layer = selectedLayer();
      if (!layer) return;
      stop();
      bridge.view().layerId = null;
      bridge.commit({ layers: bridge.edit().layers.filter(item => item.id !== layer.id) });
      imageLayer.focus();
    });
    imageLayer.addEventListener('click', () => selectLayer(null));
    brush.addEventListener('click', () => activateBrush('draw'));
    erase.addEventListener('click', () => activateBrush('erase'));
    visibility.addEventListener('click', toggleMask);
    radius.input.addEventListener('input', () => {
      bridge.view().maskRadius = radius.input.valueAsNumber;
      radius.display(brushRadius());
      renderOverlay();
    });
    opacity.input.addEventListener('input', () => {
      opacityLayer ??= selectedLayer();
      if (opacityLayer) bridge.preview(patchLayer(opacityLayer, { opacity: opacity.input.valueAsNumber }));
    });
    opacity.input.addEventListener('change', () => {
      if (!opacityLayer) return;
      const layer = opacityLayer;
      const value = opacity.input.valueAsNumber;
      opacityLayer = undefined;
      bridge.preview(null);
      changeLayer(layer, { opacity: value });
    });
    picture.addEventListener('pointerleave', () => {
      if (!stroke && document.activeElement !== picture) cursor.hidden = true;
    });

    return {
      update, selectedLayer, patchLayer, brushing, pointerDown, pointerMove, pointerUp, pointerCancel, keyDown, stop,
      layout(box) { layoutBox = box; renderOverlay(); }
    };
  }

  return { mount, apply, maskCanvas };
})();
