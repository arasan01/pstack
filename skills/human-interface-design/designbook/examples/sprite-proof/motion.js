(() => {
  'use strict';

  const widths = [0.5, 1, 2, 3, 4, 6, 8];
  const speeds = [0.25, 0.5, 1, 1.5, 2, 3, 4];
  const directions = { forward: 'Forward', reverse: 'Reverse', pingpong: 'Ping-pong', pingpong_reverse: 'Ping-pong Reverse' };
  const icons = {
    first: '<path d="M3 3v10m10-10L5 8l8 5z"/>', previous: '<path d="m11 3-7 5 7 5z"/>',
    play: '<path d="m5 3 8 5-8 5z"/>', stop: '<path d="M4 4h8v8H4z"/>',
    next: '<path d="m5 3 7 5-7 5z"/>', last: '<path d="M13 3v10M3 3l8 5-8 5z"/>',
    onion: '<rect x="2" y="2" width="8" height="8"/><rect x="6" y="6" width="8" height="8"/>',
    gear: '<path d="M8 1v3m0 8v3M1 8h3m8 0h3M3 3l2 2m6 6 2 2M3 13l2-2m6-6 2-2"/><circle cx="8" cy="8" r="4"/>',
    eye: '<path d="M1 8c4-6 10-6 14 0-4 6-10 6-14 0z"/><circle cx="8" cy="8" r="2"/>',
    hide: '<path d="M2 13 14 3M2 8c3-5 9-5 12 0-2 3-5 4-8 3"/>',
    lock: '<rect x="4" y="7" width="8" height="7"/><path d="M6 7V4a2 2 0 0 1 4 0v3"/>',
    unlock: '<rect x="4" y="7" width="8" height="7"/><path d="M6 7V4a2 2 0 0 1 4 0"/>',
    plus: '<path d="M8 2v12M2 8h12"/>', center: '<circle cx="8" cy="8" r="4"/><path d="M8 1v4m0 6v4M1 8h4m6 0h4"/>',
    close: '<path d="m4 4 8 8m0-8-8 8"/>', folder: '<path d="M2 4h5l2 2h5v7H2z"/>',
    tiles: '<rect x="2" y="2" width="12" height="12"/><path d="M8 2v12M2 8h12"/>',
    tag: '<path d="M2 3h7l5 5-5 5H2z"/><circle cx="5" cy="8" r="1"/>'
  };
  const local = new WeakMap();
  const main = { preview: false, speed: 1, once: false, all: false, rewind: false };
  const proof = { preview: true, speed: 1, once: false, all: false };
  const defaults = { before: 1, after: 1, opacity: 68, step: 28, tint: false, loop: true, currentLayer: false };
  let active = true;
  let timeline, preview, dialogs, grid, canvas, viewport, transport, contextMenu;
  let selectionDrag, previewDrag, suppressClick = false, gridHtml = '', layerSerial = 0;

  const S = () => window.Sprite;
  const doc = () => S().doc();
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = name => `<svg viewBox="0 0 16 16" aria-hidden="true">${icons[name]}</svg>`;
  const iconButton = (name, glyph, attributes = '') => `<button type="button" aria-label="${escape(name)}" title="${escape(name)}" ${attributes}>${icon(glyph)}</button>`;

  function memory(d) {
    if (!local.has(d)) local.set(d, { closed: new Set(), range: null, focusTag: null, box: {} });
    return local.get(d);
  }

  function parents(d, layer) {
    const ancestors = [];
    while (layer?.parentId != null) {
      layer = d.layers.find(candidate => candidate.id === layer.parentId);
      if (!layer || ancestors.includes(layer)) break;
      ancestors.push(layer);
    }
    return ancestors;
  }


  function select(d, mode, layer, frame, extend = false) {
    stopPlayback();
    const m = memory(d);
    const previous = m.range;
    const anchor = extend && previous?.mode === mode ? previous.anchor : { layer: d.view.layer, frame: d.view.frame };
    const target = { layer, frame };
    m.range = { mode, anchor: extend ? anchor : target, target };
    d.view.frame = frame;
    d.view.layer = layer;
    if (mode !== 'tag') m.focusTag = null;
    S().changed();
  }

  function scope(d, kind) {
    const { frame, layer } = d.view;
    const range = memory(d).range;
    let f0 = frame, f1 = frame, l0 = layer, l1 = layer;
    if (range?.target.frame === frame && range.target.layer === layer) {
      const { mode, anchor } = range;
      if (mode === 'frame' || mode === 'cel') [f0, f1] = [Math.min(frame, anchor.frame), Math.max(frame, anchor.frame)];
      if (mode === 'layer' || mode === 'cel') [l0, l1] = [Math.min(layer, anchor.layer), Math.max(layer, anchor.layer)];
      if (kind === 'cel' && mode === 'frame') [l0, l1] = [0, d.layers.length - 1];
      if (kind === 'cel' && mode === 'layer') [f0, f1] = [0, d.frames.length - 1];
    }
    return { f0, f1: Math.min(f1, d.frames.length - 1), l0, l1: Math.min(l1, d.layers.length - 1) };
  }

  function edit(d, label, apply, clearRange = false) {
    if (doc()?.id !== d.id) return;
    stopPlayback();
    if (clearRange) memory(d).range = null;
    S().edit(label, apply);
  }

  function celTargets(d, filled = true) {
    const { l0, l1, f0, f1 } = scope(d, 'cel');
    const targets = [];
    for (let l = l0; l <= l1; l++) {
      const layer = d.layers[l];
      if (!S().layerEditable(d, l)) continue;
      for (let frame = f0; frame <= f1; frame++) {
        const cel = layer.cels[frame];
        if (cel || !filled) targets.push({ layer, frame, cel });
      }
    }
    return targets;
  }

  const celOpacity = (layer, frame) => layer.celOpacity?.[frame] ?? 255;
  function setCelOpacity(layer, frame, opacity) {
    if (!layer.celOpacity && opacity === 255) return;
    (layer.celOpacity ??= Array(layer.cels.length).fill(255))[frame] = opacity;
  }

  function insertFrame(d, blank) {
    edit(d, blank ? 'New Empty Frame' : 'New Frame', current => {
      const frame = current.view.frame, next = frame + 1;
      current.frames.splice(next, 0, { ...current.frames[frame] });
      for (const layer of current.layers) {
        const source = blank ? null : layer.cels[frame];
        layer.cels.splice(next, 0, source ? (layer.continuous ? source : source.slice()) : null);
        layer.celOpacity?.splice(next, 0, source ? celOpacity(layer, frame) : 255);
      }
      for (const tag of current.tags) {
        if (tag.from >= next) tag.from++;
        if (tag.to >= next || tag.to === frame) tag.to++;
      }
      current.view.frame = next;
      current.view.timelineOpen = true;
    }, true);
  }

  function removeFrame(d) {
    const { f0, f1 } = scope(d, 'frame');
    const count = f1 - f0 + 1;
    if (count >= d.frames.length) return;
    edit(d, 'Remove Frame', current => {
      current.frames.splice(f0, count);
      for (const layer of current.layers) {
        layer.cels.splice(f0, count);
        layer.celOpacity?.splice(f0, count);
      }
      current.tags = current.tags.filter(tag => {
        if (tag.to < f0) return true;
        if (tag.from > f1) { tag.from -= count; tag.to -= count; return true; }
        if (tag.from >= f0 && tag.to <= f1) return false;
        if (tag.from >= f0) tag.from = f0;
        tag.to = tag.to > f1 ? tag.to - count : f0 - 1;
        return true;
      });
      current.view.frame = Math.min(f0, current.frames.length - 1);
    }, true);
  }

  function moveFrames(d, delta) {
    const { f0, f1 } = scope(d, 'frame');
    if (f0 + delta < 0 || f1 + delta >= d.frames.length) return;
    const indexes = d.frames.map((_, index) => index);
    indexes.splice(f0 + delta, 0, ...indexes.splice(f0, f1 - f0 + 1));
    edit(d, 'Move Frames', current => {
      current.frames = indexes.map(from => current.frames[from]);
      for (const layer of current.layers) {
        layer.cels = indexes.map(from => layer.cels[from]);
        if (layer.celOpacity) layer.celOpacity = indexes.map(from => layer.celOpacity[from]);
      }
      for (const tag of current.tags) {
        const members = indexes.flatMap((old, next) => old >= tag.from && old <= tag.to ? [next] : []);
        tag.from = members[0];
        tag.to = members.at(-1);
      }
      current.view.frame += delta;
    }, true);
  }

  function duplicateCels(d, linked) {
    const { f0, f1 } = scope(d, 'cel');
    const offset = f1 - f0 + 1;
    const sources = celTargets(d, false);
    if (!sources.some(target => target.cel)) return;
    edit(d, linked ? 'Duplicate Linked Cel' : 'Duplicate Cel', current => {
      while (current.frames.length <= f1 + offset) {
        current.frames.push({ ...current.frames.at(-1) });
        for (const layer of current.layers) {
          layer.cels.push(null);
          layer.celOpacity?.push(255);
        }
      }
      for (const { layer, frame, cel } of sources) {
        layer.cels[frame + offset] = linked || !cel ? cel : cel.slice();
        setCelOpacity(layer, frame + offset, cel ? celOpacity(layer, frame) : 255);
      }
      current.view.frame += offset;
    }, true);
  }

  function moveCels(d, delta) {
    const { f0, f1 } = scope(d, 'cel');
    if (f0 + delta < 0 || f1 + delta >= d.frames.length) return;
    const sources = celTargets(d, false).map(target => ({ ...target, opacity: celOpacity(target.layer, target.frame) }));
    if (!sources.some(target => target.cel)) return;
    const range = memory(d).range;
    edit(d, 'Move Cels', current => {
      for (const { layer, frame } of sources) {
        layer.cels[frame] = null;
        setCelOpacity(layer, frame, 255);
      }
      for (const { layer, frame, cel, opacity } of sources) {
        layer.cels[frame + delta] = cel;
        setCelOpacity(layer, frame + delta, cel ? opacity : 255);
      }
      current.view.frame += delta;
      if (range?.mode === 'cel') {
        range.anchor.frame += delta;
        range.target.frame += delta;
      }
    }, range?.mode !== 'cel');
  }

  function changeCels(d, unlink) {
    const targets = celTargets(d).filter(({ layer, cel }) => !unlink || layer.cels.filter(item => item === cel).length > 1);
    if (!targets.length) return;
    edit(d, unlink ? 'Unlink Cel' : 'Clear Cel', () => {
      for (const { layer, frame, cel } of targets) {
        layer.cels[frame] = unlink ? cel.slice() : null;
        if (!unlink) setCelOpacity(layer, frame, 255);
      }
    });
  }

  function groupSpan(d, layer) {
    return d.layers.filter(item => item === layer || parents(d, item).includes(layer));
  }

  function newLayer(d, kind) {
    const group = kind === 'group', tilemap = kind === 'tilemap';
    const title = group ? 'New Layer Group' : tilemap ? 'New Tilemap Layer' : 'New Layer';
    const activeLayer = d.layers[d.view.layer];
    const { l0, l1 } = scope(d, 'layer');
    const top = d.layers[l0];
    const wrapping = group && l0 !== l1;
    const parentId = wrapping ? top.parentId : activeLayer.kind === 'group' ? activeLayer.id : activeLayer.parentId;
    const members = wrapping ? d.layers.slice(l0, l1 + 1).filter(item => item.parentId === parentId) : [];
    const prefix = group ? 'Group' : tilemap ? 'Tilemap' : 'Layer';
    let name = kind === 'image' ? `${prefix} ${d.layers.length + 1}` : prefix;
    for (let number = 2; d.layers.some(layer => layer.name === name); number++) name = `${prefix} ${number}`;
    let fieldsHtml = textField('name', 'Name', name);
    if (tilemap) {
      let tilesetName = 'Tileset 1';
      for (let number = 2; d.layers.some(layer => layer.tileset?.name === tilesetName); number++) tilesetName = `Tileset ${number}`;
      fieldsHtml += `<fieldset class="motion-tileset"><legend>New Tileset</legend>${textField('tilesetName', 'Tileset Name', tilesetName)}
        ${numberField('tileWidth', 'Tile Width (px)', 16, 1, 256)}${numberField('tileHeight', 'Tile Height (px)', 16, 1, 256)}</fieldset>`;
    }
    showForm(title, fieldsHtml, fields => {
      edit(d, title, current => {
        let id;
        do { id = `motion-layer-${++layerSerial}`; } while (d.layers.some(layer => layer.id === id));
        const index = wrapping ? l0 : current.view.layer + (activeLayer.kind === 'group' ? 1 : 0);
        const layer = { id, name: fields.name.trim(), kind, parentId,
          visible: true, locked: false, opacity: 255, cels: Array(current.frames.length).fill(null) };
        if (tilemap) layer.tileset = { name: fields.tilesetName.trim(), tileWidth: Number(fields.tileWidth), tileHeight: Number(fields.tileHeight), tiles: [null] };
        current.layers.splice(index, 0, layer);
        for (const child of members) child.parentId = id;
        memory(current).closed.delete(parentId);
        current.view.layer = index;
        current.view.timelineOpen = true;
      }, true);
    });
  }

  function removeLayer(d) {
    const layer = d.layers[d.view.layer];
    const remove = new Set(groupSpan(d, layer));
    if (!d.layers.some(item => item.kind !== 'group' && !remove.has(item))) return;
    edit(d, 'Remove Layer', current => {
      current.layers = current.layers.filter(item => !remove.has(item));
      current.view.layer = Math.min(current.view.layer, current.layers.length - 1);
    }, true);
  }

  function moveLayer(d, delta) {
    const layer = d.layers[d.view.layer];
    const siblings = d.layers.filter(item => item.parentId === layer.parentId);
    const neighbor = siblings[siblings.indexOf(layer) + delta];
    if (!neighbor) return;
    const moving = groupSpan(d, layer), adjacent = groupSpan(d, neighbor);
    edit(d, 'Move Layer', current => {
      const start = current.layers.indexOf(delta < 0 ? neighbor : layer);
      current.layers.splice(start, moving.length + adjacent.length, ...(delta < 0 ? [...moving, ...adjacent] : [...adjacent, ...moving]));
      current.view.layer = current.layers.indexOf(layer);
    }, true);
  }

  function toggleLayer(d, layer, key) {
    edit(d, key === 'visible' ? 'Toggle Layer Visibility' : 'Toggle Layer Lock', () => { layer[key] = !layer[key]; });
  }

  function toggleGroup(d, layer) {
    if (layer.kind !== 'group') return;
    const closed = memory(d).closed;
    if (closed.delete(layer.id)) { S().changed(); return; }
    closed.add(layer.id);
    if (parents(d, d.layers[d.view.layer]).includes(layer)) d.view.layer = d.layers.indexOf(layer);
    S().changed();
  }

  function showForm(title, inputs, apply) {
    const returnFocus = document.activeElement;
    const owner = doc()?.id;
    const dialog = dialogs.querySelector('dialog');
    if (dialog.open) return;
    stopPlayback();
    dialog.dataset.owner = owner;
    dialog.innerHTML = `<h2 id="motion-dialog-title">${escape(title)}</h2><form><div class="motion-fields">${inputs}</div><div class="sprite-dialog-actions"><button type="button" data-motion-cancel>Cancel</button><button type="submit">OK</button></div></form>`;
    dialog.querySelector('[data-motion-cancel]').onclick = () => dialog.close();
    const form = dialog.querySelector('form');
    form.onsubmit = event => {
      event.preventDefault();
      if (doc()?.id !== owner) { dialog.close(); return; }
      const fields = Object.fromEntries(new FormData(form));
      const last = form.elements.namedItem('to');
      if (last && Number(fields.from) > Number(fields.to)) {
        last.setCustomValidity('The last frame must be at or after the first frame.');
        last.reportValidity();
        return;
      }
      apply(fields);
      dialog.close();
    };
    form.oninput = () => form.elements.namedItem('to')?.setCustomValidity('');
    dialog.onclose = () => {
      if (doc()?.id !== owner) return;
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      else focusSelection();
    };
    dialog.showModal();
    form.querySelector('input, select')?.focus();
    if (form.elements.namedItem('name')) form.elements.namedItem('name').select();
  }

  const textField = (key, label, value) => `<label>${label}<input required pattern=".*\\S.*" maxlength="80" name="${key}" value="${escape(value)}"></label>`;
  const numberField = (key, label, value, min, max) => `<label>${label}<input type="number" name="${key}" value="${value}" min="${min}" max="${max}" required></label>`;
  const checkField = (key, label, value) => `<label class="motion-check"><input type="checkbox" name="${key}" ${value ? 'checked' : ''}>${label}</label>`;

  function frameProperties(d) {
    const { f0, f1 } = scope(d, 'frame');
    showForm('Frame Properties', `<p>Frame ${f0 + 1}${f1 !== f0 ? `–${f1 + 1}` : ''}</p>` + numberField('duration', 'Duration (ms)', d.frames[d.view.frame].duration, 1, 65535), fields => {
      edit(d, 'Frame Properties', current => {
        for (let f = f0; f <= f1; f++) current.frames[f].duration = Number(fields.duration);
      });
    });
  }

  function layerProperties(d) {
    const layer = d.layers[d.view.layer];
    showForm('Layer Properties', textField('name', 'Name', layer.name) + numberField('opacity', 'Opacity (0–255)', layer.opacity, 0, 255) +
      checkField('visible', 'Visible', layer.visible) + checkField('locked', 'Locked', layer.locked) +
      (layer.kind !== 'group' ? checkField('continuous', 'Continuous (link new cels)', layer.continuous) : ''), fields => {
      edit(d, 'Layer Properties', () => {
        Object.assign(layer, { name: fields.name.trim(), opacity: Number(fields.opacity), visible: !!fields.visible, locked: !!fields.locked });
        if (layer.kind !== 'group') layer.continuous = !!fields.continuous;
      });
    });
  }

  function celProperties(d) {
    const targets = celTargets(d);
    if (!targets.length) return;
    const { layer, frame } = targets.find(target => target.layer === d.layers[d.view.layer] && target.frame === d.view.frame) ?? targets[0];
    showForm('Cel Properties', `<p>${targets.length === 1 ? `${escape(layer.name)} · Frame ${frame + 1}` : `${targets.length} selected cels`}</p>` +
      numberField('opacity', 'Opacity (0–255)', celOpacity(layer, frame), 0, 255), fields => {
      edit(d, 'Cel Properties', () => {
        const seen = new Set();
        for (const { layer: item, cel } of targets) {
          if (seen.has(cel)) continue;
          seen.add(cel);
          item.cels.forEach((peer, index) => { if (peer === cel) setCelOpacity(item, index, Number(fields.opacity)); });
        }
      });
    });
  }

  function tagAt(d, frame = d.view.frame) {
    const focused = memory(d).focusTag;
    if (d.tags.includes(focused)) return focused;
    let closest;
    for (const tag of d.tags) if (frame >= tag.from && frame <= tag.to && (!closest || tag.to - tag.from < closest.to - closest.from)) closest = tag;
    return closest;
  }

  function tagProperties(d, original) {
    const { f0, f1 } = scope(d, 'frame');
    const tag = original ?? { name: 'Loop', from: f0, to: f1, direction: 'forward', color: '#688b79' };
    const title = original ? 'Tag Properties' : 'New Tag';
    showForm(title, textField('name', 'Name', tag.name) + numberField('from', 'From frame', tag.from + 1, 1, d.frames.length) +
      numberField('to', 'To frame', tag.to + 1, 1, d.frames.length) + `<label>Direction<select name="direction">${Object.entries(directions).map(([value, name]) =>
        `<option value="${value}" ${tag.direction === value ? 'selected' : ''}>${name}</option>`
      ).join('')}</select></label><label>Color<input type="color" name="color" value="${escape(tag.color)}"></label>`, fields => {
      edit(d, title, current => {
        Object.assign(tag, { name: fields.name.trim(), from: Number(fields.from) - 1, to: Number(fields.to) - 1, direction: fields.direction, color: fields.color });
        if (!original) current.tags.push(tag);
        memory(current).focusTag = tag;
        current.view.timelineOpen = true;
      });
    });
  }

  function selectTag(d, tag) {
    stopPlayback();
    memory(d).focusTag = tag;
    d.view.frame = tag.from;
    memory(d).range = { mode: 'frame', anchor: { layer: d.view.layer, frame: tag.to }, target: { layer: d.view.layer, frame: tag.from } };
    S().changed();
  }

  const onionSettings = d => d.view.onionSettings ?? defaults;

  function onionFrames(d) {
    if (!d.view.onion) return [];
    const settings = onionSettings(d), candidate = settings.loop ? tagAt(d) : null;
    const current = d.view.frame;
    const tag = candidate && candidate.from <= current && candidate.to >= current ? candidate : null;
    const from = tag?.from ?? 0, to = tag?.to ?? d.frames.length - 1;
    const span = to - from + 1;
    const result = [];
    const seen = new Set([current]);
    for (let distance = 1; distance <= Math.max(settings.before, settings.after); distance++) {
      const opacity = (settings.opacity - (distance - 1) * settings.step) / 255;
      if (opacity <= 0) break;
      for (const side of [-1, 1]) {
        if (distance > (side < 0 ? settings.before : settings.after)) continue;
        let frame = current + side * distance;
        if (tag) frame = from + ((frame - from) % span + span) % span;
        if (frame < from || frame > to || seen.has(frame)) continue;
        seen.add(frame);
        result.push({ frame, opacity, tint: settings.tint ? (side < 0 ? '#f25356' : '#457ee7') : null });
      }
    }
    return result.reverse();
  }

  function configureOnion(d) {
    const options = onionSettings(d);
    showForm('Onion Skin Settings', numberField('before', 'Previous frames', options.before, 0, 8) +
      numberField('after', 'Next frames', options.after, 0, 8) + numberField('opacity', 'Opacity (0–255)', options.opacity, 0, 255) +
      numberField('step', 'Opacity falloff', options.step, 0, 255) + checkField('tint', 'Tint previous red / next blue', options.tint) +
      checkField('loop', 'Loop within tag', options.loop) + checkField('currentLayer', 'Current layer only', options.currentLayer), fields => {
      d.view.onionSettings = { before: Number(fields.before), after: Number(fields.after), opacity: Number(fields.opacity), step: Number(fields.step),
        tint: !!fields.tint, loop: !!fields.loop, currentLayer: !!fields.currentLayer };
      S().changed();
    });
  }

  function setupPlayback(clock, d) {
    const tag = clock.all ? null : tagAt(d);
    clock.tag = tag ?? null;
    clock.from = tag?.from ?? 0;
    clock.to = tag?.to ?? d.frames.length - 1;
    clock.direction = tag?.direction ?? 'forward';
    clock.delta = clock.direction.endsWith('reverse') ? -1 : 1;
    clock.start = d.view.frame;
    clock.frame = d.view.frame >= clock.from && d.view.frame <= clock.to ? d.view.frame : clock.delta < 0 ? clock.to : clock.from;
    clock.bounced = false;
  }

  function playingFrame(clock, d) {
    return clock.id === d.id && clock.running ? clamp(clock.frame, 0, d.frames.length - 1) : d.view.frame;
  }

  function schedule(clock, d) {
    const delay = d.frames[clock.frame]?.duration / clock.speed || 100;
    clearTimeout(clock.timer);
    clock.timer = setTimeout(() => tick(clock), delay);
  }

  function tick(clock) {
    const d = doc();
    if (!clock.running || d?.id !== clock.id || !active) return;
    let next = clock.frame + clock.delta;
    if (next < clock.from || next > clock.to) {
      if (clock.direction.startsWith('pingpong') && clock.from !== clock.to) {
        if (clock.once && clock.bounced) { halt(clock, true); S().changed(); return; }
        clock.delta *= -1;
        clock.bounced = true;
        next = clock.frame + clock.delta;
      } else {
        if (clock.once) { halt(clock, true); S().changed(); return; }
        next = clock.delta > 0 ? clock.from : clock.to;
      }
    }
    clock.frame = next;
    if (clock.preview) renderPreview(d);
    else { d.view.frame = next; S().changed(); revealSelection(); }
    if (clock.running) schedule(clock, d);
  }

  function halt(clock, rewind = false) {
    if (!clock.running) return false;
    clearTimeout(clock.timer);
    clock.running = false;
    const d = doc();
    if (d?.id === clock.id && rewind && !clock.preview && (clock.rewind || clock.once)) d.view.frame = clamp(clock.start, 0, d.frames.length - 1);
    return true;
  }

  function stopPlayback({ preview: stopProof = false } = {}) {
    const changed = halt(main);
    const proofChanged = stopProof && halt(proof);
    if (changed || proofChanged) update();
  }

  function togglePlayback(clock) {
    const d = doc();
    if (!d || !active) return;
    if (clock.running) {
      halt(clock, true);
    } else {
      if (clock.preview) d.view.previewOpen = true;
      clock.id = d.id;
      clock.running = true;
      setupPlayback(clock, d);
      if (!clock.preview) d.view.frame = clock.frame;
      schedule(clock, d);
    }
    S().changed();
  }

  function setActive(value) {
    if (active === value) return;
    active = value;
    if (active) return;
    if (halt(main)) renderPlayButton(transport, main, 'Animation');
    const d = doc();
    if (halt(proof)) {
      renderPlayButton(preview, proof, 'Preview');
      if (d?.view.previewOpen) renderPreviewFrame(d);
    }
  }

  function goFrame(d, frame) {
    select(d, 'frame', d.view.layer, clamp(frame, 0, d.frames.length - 1));
    revealSelection();
  }

  const commands = {
    Timeline: () => { const d = doc(); d.view.timelineOpen = !d.view.timelineOpen; S().changed(); },
    Preview: () => { const d = doc(); d.view.previewOpen = !d.view.previewOpen; if (!d.view.previewOpen) halt(proof); S().changed(); },
    'Onion Skin': () => { const d = doc(); d.view.onion = !d.view.onion; S().changed(); },
    'Onion Skin Settings': () => configureOnion(doc()),
    'Play Animation': () => togglePlayback(main), 'Play Preview': () => togglePlayback(proof),
    'First Frame': () => goFrame(doc(), 0), 'Previous Frame': () => goFrame(doc(), doc().view.frame - 1),
    'Next Frame': () => goFrame(doc(), doc().view.frame + 1), 'Last Frame': () => goFrame(doc(), doc().frames.length - 1),
    'New Frame': () => insertFrame(doc(), false), 'New Empty Frame': () => insertFrame(doc(), true), 'Remove Frame': () => removeFrame(doc()),
    'Frame Properties': () => frameProperties(doc()), 'Move Frames Left': () => moveFrames(doc(), -1), 'Move Frames Right': () => moveFrames(doc(), 1),
    'New Layer': () => newLayer(doc(), 'image'), 'New Layer Group': () => newLayer(doc(), 'group'),
    'New Tilemap Layer': () => newLayer(doc(), 'tilemap'), 'Remove Layer': () => removeLayer(doc()),
    'Layer Properties': () => layerProperties(doc()), 'Move Layer Up': () => moveLayer(doc(), -1), 'Move Layer Down': () => moveLayer(doc(), 1),
    'Toggle Layer Visibility': () => { const d = doc(); toggleLayer(d, d.layers[d.view.layer], 'visible'); },
    'Toggle Layer Lock': () => { const d = doc(); toggleLayer(d, d.layers[d.view.layer], 'locked'); },
    'Toggle Layer Group': () => { const d = doc(); toggleGroup(d, d.layers[d.view.layer]); },
    'Cel Properties': () => celProperties(doc()), 'Clear Cel': () => changeCels(doc(), false),
    'Move Cels Left': () => moveCels(doc(), -1), 'Move Cels Right': () => moveCels(doc(), 1),
    'Duplicate Cel': () => duplicateCels(doc(), false), 'Duplicate Linked Cel': () => duplicateCels(doc(), true), 'Unlink Cel': () => changeCels(doc(), true),
    'New Tag': () => tagProperties(doc()), 'Tag Properties': () => { const d = doc(); tagProperties(d, tagAt(d)); },
    'Remove Tag': () => {
      const d = doc(), tag = tagAt(d);
      if (tag) edit(d, 'Remove Tag', current => {
        current.tags.splice(current.tags.indexOf(tag), 1);
        memory(current).focusTag = null;
      });
    },
    'Loop Tag': () => { const d = doc(); tagProperties(d, tagAt(d)); }
  };

  function available(name) {
    const d = doc();
    if (!d) return false;
    const layer = d.layers[d.view.layer];
    switch (name) {
      case 'Play Animation': case 'Play Preview': return active;
      case 'Remove Frame': { const { f0, f1 } = scope(d, 'frame'); return f1 - f0 + 1 < d.frames.length; }
      case 'Move Frames Left': return scope(d, 'frame').f0 > 0;
      case 'Move Frames Right': return scope(d, 'frame').f1 < d.frames.length - 1;
      case 'Remove Layer': return d.layers.some(item => item !== layer && item.kind !== 'group' && !parents(d, item).includes(layer));
      case 'Move Layer Up': case 'Move Layer Down': {
        const siblings = d.layers.filter(item => item.parentId === layer.parentId);
        return Boolean(siblings[siblings.indexOf(layer) + (name === 'Move Layer Up' ? -1 : 1)]);
      }
      case 'Toggle Layer Group': return layer.kind === 'group';
      case 'Clear Cel': case 'Cel Properties': case 'Duplicate Cel': case 'Duplicate Linked Cel': return celTargets(d).length > 0;
      case 'Move Cels Left': return scope(d, 'cel').f0 > 0 && celTargets(d).length > 0;
      case 'Move Cels Right': return scope(d, 'cel').f1 < d.frames.length - 1 && celTargets(d).length > 0;
      case 'Unlink Cel': return celTargets(d).some(({ layer: row, cel }) => row.cels.filter(item => item === cel).length > 1);
      case 'Tag Properties': case 'Remove Tag': return !!tagAt(d);
      default: return Boolean(commands[name]);
    }
  }

  function checked(name) {
    const d = doc();
    if (!d) return false;
    const view = d.view, layer = d.layers[view.layer];
    return Boolean(({ Timeline: view.timelineOpen, Preview: view.previewOpen, 'Onion Skin': view.onion,
      'Play Animation': main.running, 'Play Preview': proof.running,
      'Toggle Layer Visibility': layer.visible, 'Toggle Layer Lock': layer.locked,
      'Toggle Layer Group': layer.kind === 'group' && !memory(d).closed.has(layer.id) })[name]);
  }

  function run(name) {
    if (available(name)) commands[name]();
  }

  const transportNames = [['First Frame', 'first'], ['Previous Frame', 'previous'], ['Play Animation', 'play'], ['Next Frame', 'next'], ['Last Frame', 'last']];
  const menus = {
    frame: ['New Frame', 'New Empty Frame', 'Frame Properties', 'Move Frames Left', 'Move Frames Right', 'Remove Frame', 'New Tag'],
    layer: ['New Layer', 'New Layer Group', 'New Tilemap Layer', 'Layer Properties', 'Toggle Layer Visibility', 'Toggle Layer Lock', 'Toggle Layer Group', 'Move Layer Up', 'Move Layer Down', 'Remove Layer'],
    cel: ['Cel Properties', 'Duplicate Cel', 'Duplicate Linked Cel', 'Unlink Cel', 'Move Cels Left', 'Move Cels Right', 'Clear Cel'],
    tag: ['Tag Properties', 'Remove Tag', 'New Tag']
  };

  function syncButton(button, label, glyph, value) {
    button.setAttribute('aria-label', label);
    button.title = label;
    if (value != null) button.setAttribute('aria-pressed', String(value));
    if (button.dataset.glyph !== glyph) {
      button.innerHTML = icon(glyph);
      button.dataset.glyph = glyph;
    }
  }

  function renderPlayButton(root, clock, label) {
    const button = root.querySelector(`[data-motion-command="Play ${label}"]`);
    syncButton(button, `${clock.running ? 'Stop' : 'Play'} ${label}`, clock.running ? 'stop' : 'play', clock.running);
  }

  function cells(d, layer, l, selected) {
    const refs = new Map();
    for (const cel of layer.cels) if (cel) refs.set(cel, (refs.get(cel) ?? 0) + 1);
    return d.frames.map((_, f) => {
      const cel = layer.cels[f], linked = refs.get(cel) > 1;
      const type = layer.kind === 'group' ? '' : linked ? 'Linked cel' : cel ? 'Cel' : 'Empty cel';
      const current = d.view.layer === l && d.view.frame === f;
      const inRange = selected && f >= selected.f0 && f <= selected.f1 && l >= selected.l0 && l <= selected.l1;
      return `<button type="button" class="motion-cell${current ? ' current' : ''}${inRange ? ' hid-timeline-range-cell' : ''}${d.view.frame === f && !current ? ' hid-timeline-cursor-cell' : ''}" data-scope="cel" data-layer="${l}" data-frame="${f}" data-focus-key="motion-cell-${escape(layer.id)}-${f}" aria-label="${escape(`${layer.name}, frame ${f + 1}${type ? `, ${type}` : ''}`)}" aria-pressed="${current}" tabindex="${current ? 0 : -1}" title="${escape(type)}"><i class="${layer.kind === 'group' ? 'group' : linked ? 'linked' : cel ? 'filled' : 'empty'}"></i></button>`;
    }).join('');
  }

  function tagBands(d) {
    const lanes = [];
    const entries = d.tags.map((tag, index) => ({ tag, index })).sort((a, b) => a.tag.from - b.tag.from || b.tag.to - a.tag.to);
    for (const { tag, index } of entries) {
      let lane = lanes.findIndex(item => item.end < tag.from);
      if (lane < 0) { lane = lanes.length; lanes.push({ end: -1, markup: [] }); }
      const track = lanes[lane];
      track.end = tag.to;
      const color = /^#[\da-f]{6}$/i.test(tag.color) ? tag.color : '#688b79';
      track.markup.push(`<button type="button" data-scope="tag" data-tag="${index}" data-focus-key="motion-tag-${index}" class="motion-tag" style="grid-column:${tag.from + 2} / ${tag.to + 3};--tag-ink:${color}" aria-pressed="${memory(d).focusTag === tag}" title="${escape(`${tag.name} · Frames ${tag.from + 1}–${tag.to + 1}`)}">${escape(tag.name)}</button>`);
    }
    if (!lanes.length) {
      const holds = d.frames.map(({ duration }) => `<span>${duration}</span>`).join('');
      return `<div class="hid-timeline-row motion-holds" aria-hidden="true"><div class="hid-timeline-sticky-head motion-sticky">Hold · ms</div>${holds}</div>`;
    }
    return lanes.map(track => `<div class="hid-timeline-row motion-tag-lane"><div class="hid-timeline-sticky-head motion-sticky"></div>${track.markup.join('')}</div>`).join('');
  }

  function renderTimeline(d) {
    timeline.hidden = !d.view.timelineOpen;
    if (timeline.hidden) return;
    renderPlayButton(transport, main, 'Animation');
    transport.querySelector('[data-motion-command="Onion Skin"]').setAttribute('aria-pressed', d.view.onion);
    const m = memory(d), selected = scope(d, 'cel');
    for (const parent of parents(d, d.layers[d.view.layer])) m.closed.delete(parent.id);
    const header = d.frames.map(({ duration }, f) => `<button type="button" data-scope="frame" data-frame="${f}" data-focus-key="motion-frame-${f}" class="motion-frame${d.view.frame === f ? ' current' : ''}${f >= selected.f0 && f <= selected.f1 ? ' hid-timeline-range-cell' : ''}" aria-label="Frame ${f + 1}, ${duration} ms" aria-current="${d.view.frame === f}" title="Frame ${f + 1} · ${duration} ms">${f + 1}</button>`).join('');
    const layers = d.layers.map((layer, l) => {
      const ancestry = parents(d, layer);
      if (ancestry.some(parent => m.closed.has(parent.id))) return '';
      const name = escape(layer.name), id = escape(layer.id), group = layer.kind === 'group';
      const tilemap = layer.kind === 'tilemap';
      const detail = tilemap ? `${name} · Tilemap (${layer.tileset.tileWidth} × ${layer.tileset.tileHeight} px)` : name;
      const current = d.view.layer === l;
      const left = `${iconButton(`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`, layer.visible ? 'eye' : 'hide', `class="motion-layer-toggle" data-layer-toggle="visible" data-layer="${l}" data-focus-key="motion-visible-${id}" aria-pressed="${layer.visible}"`)}${iconButton(`${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`, layer.locked ? 'lock' : 'unlock', `class="motion-layer-toggle" data-layer-toggle="locked" data-layer="${l}" data-focus-key="motion-lock-${id}" aria-pressed="${layer.locked}"`)}<div class="motion-layer-caption" style="--nest:${ancestry.length}">${group ? `<button type="button" class="motion-disclosure" aria-label="${m.closed.has(layer.id) ? 'Expand' : 'Collapse'} ${name}" aria-expanded="${!m.closed.has(layer.id)}" data-layer-toggle="group" data-layer="${l}" data-focus-key="motion-group-${id}">${m.closed.has(layer.id) ? '▸' : '▾'}</button>` : ''}<button type="button" class="motion-layer-name" data-scope="layer" data-layer="${l}" data-focus-key="motion-layer-${id}" aria-pressed="${current}" aria-label="${detail}" title="${detail}">${group ? icon('folder') : tilemap ? icon('tiles') : ''}<span>${name}</span></button></div>`;
      return `<div class="hid-timeline-row motion-layer-row${current ? ' current' : ''}${group ? ' group' : ''}${layer.visible && !ancestry.some(parent => !parent.visible) ? '' : ' dim'}"><div class="hid-timeline-sticky-head motion-sticky motion-layer-head">${left}</div>${cells(d, layer, l, selected)}</div>`;
    }).join('');
    const html = `<div class="hid-timeline-sheet motion-sheet" style="--frames:${d.frames.length}">${tagBands(d)}<div class="hid-timeline-row hid-timeline-ruler hid-timeline-sticky-ruler motion-frame-row"><div class="hid-timeline-sticky-head motion-sticky motion-corner"><span>Layers</span><button type="button" data-motion-command="New Layer" title="New Layer (Shift+N)" aria-label="New Layer">${icon('plus')}</button></div>${header}</div>${layers}</div>`;
    if (html === gridHtml) return;
    const key = grid.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
    grid.innerHTML = gridHtml = html;
    if (key) {
      const same = Array.from(grid.querySelectorAll('[data-focus-key]')).find(button => button.dataset.focusKey === key);
      if (same) same.focus({ preventScroll: true });
      else focusSelection();
    }
  }

  function currentCell() { return grid.querySelector('.motion-cell.current'); }
  function focusSelection() { currentCell()?.focus({ preventScroll: true }); }
  function revealSelection() {
    const cell = currentCell();
    if (!cell) return;
    const area = grid.getBoundingClientRect(), box = cell.getBoundingClientRect();
    const pinned = grid.querySelector('.motion-corner').offsetWidth;
    if (box.right > area.right) grid.scrollLeft += box.right - area.right;
    if (box.left < area.left + pinned) grid.scrollLeft -= area.left + pinned - box.left;
    if (box.bottom > area.bottom) grid.scrollTop += box.bottom - area.bottom;
    if (box.top < area.top) grid.scrollTop -= area.top - box.top;
  }

  function renderPreview(d) {
    preview.hidden = !d.view.previewOpen;
    if (preview.hidden) return;
    placePreview(d);
    const follow = preview.querySelector('[data-preview-action="follow"]');
    syncButton(follow, 'Follow Editor Scroll', 'center', d.view.follow);
    renderPlayButton(preview, proof, 'Preview');
    updatePreviewCamera(d);
    const zoom = d.view.previewZoom;
    const zoomSelect = preview.querySelector('.motion-preview-zoom');
    zoomSelect.value = zoom;
    renderPreviewFrame(d);
  }

  function renderPreviewFrame(d) {
    const frame = playingFrame(proof, d);
    const display = preview.querySelector('.motion-preview-frame');
    display.textContent = `${frame + 1}/${d.frames.length}`;
    display.title = `Preview frame ${frame + 1} of ${d.frames.length}`;
    if (canvas.width !== d.width) canvas.width = d.width;
    if (canvas.height !== d.height) canvas.height = d.height;
    canvas.dataset.frame = String(frame + 1);
    canvas.getContext('2d').putImageData(new ImageData(S().composite(d, frame), d.width, d.height), 0, 0);
  }
  function placePreview(d) {
    const box = memory(d).box, host = preview.offsetParent;
    if (box.x != null && host) movePreview(d, box.x, box.y,
      Math.min(box.w ?? preview.offsetWidth, host.clientWidth), Math.min(box.h ?? preview.offsetHeight, host.clientHeight));
    for (const [key, value] of [['left', box.x], ['top', box.y], ['width', box.w], ['height', box.h]]) preview.style[key] = value == null ? '' : `${value}px`;
    preview.classList.toggle('placed', box.x != null);
    preview.querySelector('[data-preview-action="shrink"]').setAttribute('aria-pressed', !!box.compact);
  }

  function updatePreviewCamera(d) {
    const zoom = d.view.previewZoom;
    const [x, y] = previewPan(d);
    canvas.style.width = `${d.width * zoom}px`;
    canvas.style.height = `${d.height * zoom}px`;
    canvas.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
  }


  function previewPan(d) {
    const v = d.view;
    if (!v.follow) return [v.previewPanX, v.previewPanY];
    const ratio = v.previewZoom / window.SpriteEditor.zoom();
    return [v.panX * ratio, v.panY * ratio];
  }

  function update() {
    const d = doc();
    if (d?.id !== main.id) halt(main);
    if (d?.id !== proof.id || !d?.view.previewOpen) halt(proof);
    const dialog = dialogs.querySelector('dialog');
    if (dialog.open && dialog.dataset.owner !== d?.id) dialog.close();
    if (!d) { timeline.hidden = true; preview.hidden = true; closeMenu(); return; }
    if (proof.running) {
      const tag = proof.all ? null : tagAt(d);
      if ((tag ?? null) !== proof.tag || (tag?.from ?? 0) !== proof.from || (tag?.to ?? d.frames.length - 1) !== proof.to || (tag?.direction ?? 'forward') !== proof.direction) {
        setupPlayback(proof, d);
        schedule(proof, d);
      }
    }
    renderTimeline(d);
    renderPreview(d);
  }

  function closeMenu(restore = false) {
    if (!contextMenu?.matches(':popover-open')) return;
    const target = contextMenu.returnFocus;
    contextMenu.hidePopover();
    if (restore) (target?.isConnected ? target : currentCell())?.focus({ preventScroll: true });
  }

  function openMenu(anchor, x, y, entries, choose) {
    closeMenu();
    contextMenu.returnFocus = anchor;
    contextMenu.innerHTML = entries.map(({ label, disabled, checked: marked }, index) => `<button type="button" role="menuitem${marked == null ? '' : 'checkbox'}" ${marked == null ? '' : `aria-checked="${marked}"`} ${disabled ? 'disabled' : ''} data-index="${index}">${marked == null ? '' : (marked ? '✓ ' : '　')}${escape(label)}</button>`).join('');
    contextMenu.onclick = event => {
      const option = event.target.closest('[data-index]');
      if (!option) return;
      closeMenu(true);
      choose(Number(option.dataset.index));
    };
    contextMenu.showPopover();
    contextMenu.style.left = `${clamp(x, 3, innerWidth - contextMenu.offsetWidth - 3)}px`;
    contextMenu.style.top = `${clamp(y, 3, innerHeight - contextMenu.offsetHeight - 3)}px`;
    contextMenu.querySelector('button:enabled')?.focus();
  }

  function playbackMenu(clock, event) {
    const anchor = event.target.closest('button');
    const bounds = anchor.getBoundingClientRect();
    const extras = [{ label: 'Play Once', key: 'once' }, { label: 'Play All Frames', key: 'all' }];
    if (!clock.preview) extras.push({ label: 'Rewind on Stop', key: 'rewind' });
    openMenu(anchor, event.clientX || bounds.left, event.clientY || bounds.bottom, [...speeds.map(speed => ({ label: `${speed}×`, checked: clock.speed === speed })),
      ...extras.map(({ label, key }) => ({ label, checked: clock[key] }))], index => {
      if (index < speeds.length) clock.speed = speeds[index];
      else {
        const key = extras[index - speeds.length].key;
        clock[key] = !clock[key];
        if (key === 'all' && clock.running) setupPlayback(clock, doc());
      }
      if (clock.running) schedule(clock, doc());
      S().changed();
    });
  }

  function timelineTarget(d, target, extend, preserveRange = false) {
    const { scope: mode, layer, frame, tag } = target.dataset;
    if (mode === 'tag') { selectTag(d, d.tags[Number(tag)]); return; }
    const l = layer == null ? d.view.layer : Number(layer), f = frame == null ? d.view.frame : Number(frame);
    const selected = scope(d, 'cel');
    if (preserveRange && memory(d).range?.mode === mode && l >= selected.l0 && l <= selected.l1 && f >= selected.f0 && f <= selected.f1) return;
    select(d, mode, l, f, extend);
  }

  function timelineEvents() {
    timeline.addEventListener('keydown', contextByKeyboard);
    timeline.addEventListener('click', event => {
      if (suppressClick) return;
      const button = event.target.closest('button');
      const d = doc();
      if (!button || !d) return;
      const { motionCommand, layerToggle, layer } = button.dataset;
      if (motionCommand) { run(motionCommand); return; }
      if (layerToggle) {
        const item = d.layers[Number(layer)];
        if (layerToggle === 'group') toggleGroup(d, item);
        else toggleLayer(d, item, layerToggle);
        return;
      }
      if (button.dataset.scope) timelineTarget(d, button, event.shiftKey);
    });
    timeline.addEventListener('dblclick', event => {
      const target = event.target.closest('[data-scope]');
      if (target) run(({ frame: 'Frame Properties', layer: 'Layer Properties', cel: 'Cel Properties', tag: 'Tag Properties' })[target.dataset.scope]);
    });
    timeline.addEventListener('contextmenu', event => {
      const target = event.target.closest('button');
      if (!target) return;
      if (target.dataset.motionCommand === 'Play Animation') { event.preventDefault(); playbackMenu(main, event); return; }
      const options = menus[target.dataset.scope];
      if (!options) return;
      event.preventDefault();
      const key = target.dataset.focusKey;
      timelineTarget(doc(), target, false, true);
      const anchor = Array.from(grid.querySelectorAll('[data-focus-key]')).find(button => button.dataset.focusKey === key);
      const rect = anchor?.getBoundingClientRect();
      openMenu(anchor, event.clientX || rect?.left || 0, event.clientY || rect?.bottom || 0,
        options.map(label => ({ label, disabled: !available(label) })), index => run(options[index]));
    });
    grid.addEventListener('pointerdown', event => {
      const button = event.target.closest('[data-scope]');
      if (event.button !== 0 || event.pointerType === 'touch' || !button || button.dataset.scope === 'tag') return;
      selectionDrag = { id: event.pointerId, start: button, last: button.dataset.focusKey, x: event.clientX, y: event.clientY, dragging: false };
    });
    grid.addEventListener('pointermove', event => {
      const drag = selectionDrag;
      if (!drag || drag.id !== event.pointerId || event.buttons !== 1) return;
      if (!drag.dragging && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
      const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-scope]');
      if (hit?.dataset.scope !== drag.start.dataset.scope || hit.dataset.focusKey === drag.last) return;
      if (!drag.dragging) { drag.dragging = true; timelineTarget(doc(), drag.start, event.shiftKey); }
      drag.last = hit.dataset.focusKey;
      timelineTarget(doc(), hit, true);
    });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, event => {
      if (selectionDrag?.id !== event.pointerId) return;
      if (selectionDrag.dragging && type === 'pointerup') {
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 0);
        focusSelection();
      }
      selectionDrag = null;
    });
    grid.addEventListener('keydown', event => {
      const cell = event.target.closest('.motion-cell');
      const d = doc();
      if (!cell || !d) return;
      const delta = ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] })[event.key];
      if (!delta) return;
      event.preventDefault();
      event.stopPropagation();
      const visible = d.layers.flatMap((item, index) => parents(d, item).some(parent => memory(d).closed.has(parent.id)) ? [] : [index]);
      const row = clamp(visible.indexOf(Number(cell.dataset.layer)) + delta[0], 0, visible.length - 1);
      select(d, 'cel', visible[row], clamp(Number(cell.dataset.frame) + delta[1], 0, d.frames.length - 1), event.shiftKey);
      focusSelection();
      revealSelection();
    });
  }

  function contextByKeyboard(event) {
    if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return;
    const button = event.target.closest('button');
    if (!button) return;
    event.preventDefault();
    button.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  }

  function movePreview(d, x, y, width = preview.offsetWidth, height = preview.offsetHeight) {
    const host = preview.offsetParent;
    if (!host) return;
    const box = memory(d).box;
    box.x = clamp(x, 0, Math.max(0, host.clientWidth - width));
    box.y = clamp(y, 0, Math.max(0, host.clientHeight - height));
  }

  function previewEvents() {
    preview.addEventListener('keydown', contextByKeyboard);
    preview.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.motionCommand) { run(button.dataset.motionCommand); return; }
      const d = doc();
      switch (button.dataset.previewAction) {
        case 'follow': {
          if (d.view.follow) [d.view.previewPanX, d.view.previewPanY] = previewPan(d);
          d.view.follow = !d.view.follow;
          break;
        }
        case 'center': {
          const host = preview.offsetParent;
          movePreview(d, (host.clientWidth - preview.offsetWidth) / 2, (host.clientHeight - preview.offsetHeight) / 2);
          break;
        }
        case 'shrink': {
          const box = memory(d).box;
          if (box.compact) { [box.w, box.h] = box.previous; box.compact = false; }
          else { box.previous = [box.w, box.h]; box.w = 154; box.h = 106; box.compact = true; }
          if (box.x != null) movePreview(d, box.x, box.y, box.w, box.h);
          break;
        }
        case 'reset': d.view.previewZoom = 1; d.view.follow = false; d.view.previewPanX = d.view.previewPanY = 0; break;
      }
      S().changed();
    });
    preview.addEventListener('contextmenu', event => {
      if (!event.target.closest('[data-motion-command="Play Preview"]')) return;
      event.preventDefault();
      playbackMenu(proof, event);
    });
    preview.querySelector('select').onchange = event => { doc().view.previewZoom = Number(event.target.value); S().changed(); };
    viewport.addEventListener('wheel', event => {
      event.preventDefault();
      const d = doc();
      d.view.previewZoom = widths[clamp(widths.indexOf(d.view.previewZoom) + Math.sign(-event.deltaY), 0, widths.length - 1)];
      S().changed();
    }, { passive: false });
    preview.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('button,select')) return;
      const type = event.target.closest('.motion-resize') ? 'resize' : event.target.closest('.motion-preview-title') ? 'move' : viewport.contains(event.target) ? 'pan' : null;
      if (!type) return;
      const d = doc();
      const [x, y] = previewPan(d);
      const bounds = preview.getBoundingClientRect(), host = preview.offsetParent.getBoundingClientRect();
      previewDrag = { type, id: event.pointerId, doc: d.id, x: event.clientX, y: event.clientY,
        left: bounds.left - host.left, top: bounds.top - host.top, width: bounds.width, height: bounds.height, panX: x, panY: y };
      preview.setPointerCapture(event.pointerId);
    });
    preview.addEventListener('pointermove', event => {
      const drag = previewDrag, d = doc();
      if (!drag || drag.id !== event.pointerId || drag.doc !== d?.id) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (drag.type === 'move') movePreview(d, drag.left + dx, drag.top + dy);
      else if (drag.type === 'resize') {
        const box = memory(d).box;
        box.x = drag.left; box.y = drag.top;
        box.w = clamp(drag.width + dx, 150, Math.max(150, preview.offsetParent.clientWidth - box.x));
        box.h = clamp(drag.height + dy, 100, Math.max(100, preview.offsetParent.clientHeight - box.y));
        box.compact = false;
      } else {
        d.view.follow = false;
        d.view.previewPanX = drag.panX + dx;
        d.view.previewPanY = drag.panY + dy;
      }
      if (drag.type === 'pan') {
        preview.querySelector('[data-preview-action="follow"]').setAttribute('aria-pressed', false);
        updatePreviewCamera(d);
      } else placePreview(d);
    });
    preview.addEventListener('lostpointercapture', () => { previewDrag = null; });
    new ResizeObserver(() => {
      const d = doc();
      if (!d?.view.previewOpen) return;
      placePreview(d);
      updatePreviewCamera(d);
    }).observe(preview.parentElement);
  }

  function init() {
    if (timeline) return;
    timeline = document.getElementById('timeline');
    preview = document.getElementById('preview');
    dialogs = document.getElementById('motion-dialogs');
    timeline.innerHTML = `<div class="motion-transport"><div class="motion-toolbar-group">${iconButton('Timeline Settings', 'gear', 'data-motion-command="Onion Skin Settings"')}${iconButton('Onion Skin', 'onion', 'data-motion-command="Onion Skin" aria-pressed="false"')}</div><div class="motion-toolbar-group">${transportNames.map(([name, glyph]) => iconButton(name, glyph, `data-motion-command="${name}"`)).join('')}</div>${iconButton('New Tag', 'tag', 'data-motion-command="New Tag"')}</div><div class="motion-grid" aria-label="Layer and frame cels"></div>`;
    preview.innerHTML = `<header class="motion-preview-title"><span>Preview</span>${iconButton('Follow Editor Scroll', 'center', 'data-preview-action="follow"')}${iconButton('Play Preview', 'play', 'data-motion-command="Play Preview"')}${iconButton('Close Preview', 'close', 'data-motion-command="Preview"')}</header><div class="motion-preview-viewport"><canvas data-focus-key="motion-preview-canvas" role="img"></canvas></div><div class="motion-preview-footer"><select class="motion-preview-zoom" aria-label="Preview zoom" data-focus-key="motion-preview-zoom">${widths.map(zoom => `<option value="${zoom}">${zoom * 100}%</option>`).join('')}</select><output class="motion-preview-frame"></output><button type="button" data-preview-action="reset" title="Actual size and reset Preview scroll">1:1</button><button type="button" data-preview-action="center" title="Center Preview window" aria-label="Center Preview window">◎</button><button type="button" data-preview-action="shrink" title="Compact Preview window" aria-label="Compact Preview window" aria-pressed="false">↙</button><i class="motion-resize" aria-hidden="true"></i></div>`;
    dialogs.innerHTML = '<dialog class="sprite-dialog motion-dialog" aria-labelledby="motion-dialog-title"></dialog><div class="motion-menu" popover="auto" role="menu" aria-label="Timeline options"></div>';
    grid = timeline.querySelector('.motion-grid');
    transport = timeline.querySelector('.motion-transport');
    canvas = preview.querySelector('canvas');
    canvas.setAttribute('aria-label', 'Preview canvas');
    viewport = preview.querySelector('.motion-preview-viewport');
    contextMenu = dialogs.querySelector('.motion-menu');
    contextMenu.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); closeMenu(true); return; }
      const list = Array.from(contextMenu.querySelectorAll('button:enabled'));
      if (!list.length) return;
      const i = list.indexOf(document.activeElement);
      const next = ({ ArrowUp: (i - 1 + list.length) % list.length, ArrowDown: (i + 1) % list.length, Home: 0, End: list.length - 1 })[event.key];
      if (next != null) { event.preventDefault(); list[next].focus(); }
    });
    timelineEvents();
    previewEvents();
    S().subscribe(update);
    update();
  }

  window.SpriteMotion = { init, commands, available, checked, onionFrames, onionSettings, stopPlayback, setActive };
})();
