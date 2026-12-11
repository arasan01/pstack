'use strict';

window.Sprite = (() => {
  const palette = [
    '#201b29', '#34283a', '#4b343f', '#68505b', '#85717d', '#b7a8ad',
    '#643d36', '#873f3b', '#b25942', '#dc7949', '#f7a856', '#ffda8d',
    '#4b402f', '#6c5535', '#9c783e', '#c9a450', '#f4d66b', '#ffeec2',
    '#293e41', '#355d58', '#4b7f6b', '#5ea084', '#89c29d', '#b8dfc3',
    '#282d44', '#343d61', '#526183', '#728c9f', '#a6c0cc', '#dde7df',
    '#382a48', '#5e3d62', '#875379', '#b278a0', '#d59bb0', '#f3c6bd'
  ];
  const viewDefaults = {
    frame: 0, layer: 0, fg: '#201b29', bg: '#ffeec2', tool: 'Pencil',
    zoom: 0, panX: 0, panY: 0, x: 0, y: 0, selection: null,
    previewOpen: false, previewZoom: 1, previewPanX: 0, previewPanY: 0,
    follow: true, timelineOpen: true, onion: false
  };
  const uid = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  const dims = (width, height) => Number.isSafeInteger(width) && width > 0 &&
    Number.isSafeInteger(height) && height > 0 && width * height < 2 ** 30;
  const layer = (name, cels) => ({
    id: uid(), name, visible: true, locked: false, opacity: 255, kind: 'image', parentId: null, cels
  });

  function make(name, width, height, colors = palette) {
    if (!dims(width, height)) throw new RangeError('Invalid sprite dimensions.');
    return {
      id: uid(), name, width, height, colorMode: 'RGB', palette: [...colors],
      layers: [layer('Layer 1', [null])], frames: [{ duration: 100 }], tags: [],
      view: { ...viewDefaults, fg: colors[0] ?? viewDefaults.fg, bg: colors.at(-1) ?? viewDefaults.bg },
      dirty: false
    };
  }

  function lampCourier() {
    const sprite = make('Lamp Courier.aseprite', 32, 32);
    sprite.id = 'lamp-courier';
    sprite.frames = [145, 145, 175, 165, 175, 195].map(duration => ({ duration }));
    const motion = [0, 0, -1, -2, -1, 0];
    const painted = (name, paint) => layer(name, motion.map((y, f) => {
      const pixels = Array(32 * 32).fill(null);
      const box = (x, y, w, h, ink) => {
        for (let row = y; row < y + h; row++) pixels.fill(palette[ink], row * 32 + x, row * 32 + x + w);
      };
      paint(box, f, y);
      return pixels;
    }));
    sprite.layers = [
      painted('Signal', (b, f, y) => {
        b(22, 6 + y, 1, 1, f === 4 ? 17 : 5); b(21, 7 + y, 3, 2, 0); b(22, 7 + y, 1, 1, f === 1 ? 16 : 11);
        b(22, 8 + y, 1, 1, 10); b(22, 9 + y, 1, 2, 4);
      }),
      painted('Courier', (b, f, y) => {
        const p = (x, v, w, h, c) => b(x, v + y, w, h, c), stride = f < 3 ? 0 : 2;
        p(12,11,10,1,0); p(10,12,14,2,0); p(9,14,16,9,0); p(11,23,13,2,0);
        p(11,14,13,7,8); p(12,13,10,1,11); p(12,14,11,4,10); p(12,18,11,3,9); p(12,21,10,2,7);
        p(14,14,9,6,1); p(15,15,8,4,24); p(16,16,2,2,21); p(17,16,1,1,22); p(20,16,2,2,21); p(21,16,1,1,22);
        p(10,17,2,5,2); p(10,18,1,2,5); p(8,17,2,1,4); p(7,18,2,5,0); p(8,18,1,4,3); p(9,23,3,2,0); p(9,23,2,1,4);
        p(15,23,7,2,3); p(16,24,6,1,1); p(13+stride,25,3,3,0); p(14+stride,25,1,2,26); p(20-stride,25,3,3,0); p(21-stride,25,1,2,26);
        p(12+stride,27,4,1,1); p(20-stride,27,4,1,1); p(23,20,1,1,11); p(24,18,1,3,0);
      }),
      painted('Ground', (b, f) => {
        b(7,28,20,1,3); b(9,29,16,1,3); b(12,28,11,1,2); b(14,29,7,1,2);
        if (f === 3) b(5,27,1,1,5);
      })
    ];
    Object.assign(sprite.view, { frame: 1, x: 22, y: 7, fg: palette[17], bg: palette[0], previewOpen: true });
    return sprite;
  }

  const state = { docs: [], activeId: null, recent: [lampCourier()], recovery: [], storage: 'pending' };
  const listeners = new Set();
  const histories = new WeakMap();
  const doc = () => state.docs.find(item => item.id === state.activeId) ?? null;
  const view = () => doc()?.view ?? null;
  let transaction = null;

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function notify() {
    for (const fn of listeners) fn();
  }

  function changed() {
    if (!transaction) queueSave();
    notify();
  }

  function remember(item) {
    state.recent = [structuredClone(item), ...state.recent.filter(entry => entry.id !== item.id)].slice(0, 12);
  }

  function select(id) {
    if (id !== null && !state.docs.some(item => item.id === id)) return false;
    if (id === state.activeId) return true;
    rollBack();
    state.activeId = id;
    changed();
    return true;
  }

  function add(item) {
    const existing = state.docs.find(entry => entry.id === item.id);
    if (existing) {
      select(existing.id);
      return existing;
    }
    const pending = state.recovery.findIndex(entry => entry.id === item.id);
    if (pending !== -1) [item] = state.recovery.splice(pending, 1);
    rollBack();
    state.docs.push(item);
    state.activeId = item.id;
    if (!item.dirty) remember(item);
    changed();
    return item;
  }

  function close(id) {
    const index = state.docs.findIndex(item => item.id === id);
    if (index === -1) return false;
    const item = state.docs[index];
    if (transaction?.item === item) rollBack();
    const recent = state.recent.find(entry => entry.id === id);
    if (recent) recent.view = structuredClone(item.view);
    state.docs.splice(index, 1);
    if (state.activeId === id) state.activeId = (state.docs[index] ?? state.docs[index - 1])?.id ?? null;
    changed();
    return true;
  }

  function openRecent(id) {
    const existing = state.docs.find(item => item.id === id);
    if (existing) {
      select(id);
      return existing;
    }
    const recent = state.recent.find(item => item.id === id);
    if (!recent) return null;
    const item = structuredClone(recent);
    fitView(item);
    return add(item);
  }

  function recover(id) {
    const item = state.recovery.find(entry => entry.id === id);
    return item ? add(item) : null;
  }

  function discardRecovery(id) {
    const index = state.recovery.findIndex(entry => entry.id === id);
    if (index === -1) return false;
    state.recovery.splice(index, 1);
    changed();
    return true;
  }

  function fitView(item) {
    const v = item.view;
    const fit = (value, size) => Math.max(0, Math.min(Math.trunc(value), size - 1));
    v.frame = fit(v.frame, item.frames.length);
    v.layer = fit(v.layer, item.layers.length);
    v.x = fit(v.x, item.width);
    v.y = fit(v.y, item.height);
  }

  function content(item) {
    const { id, name, dirty, view, ...data } = item;
    return data;
  }

  function equal(a, b, forward = new WeakMap(), backward = new WeakMap()) {
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b;
    if (forward.has(a) || backward.has(b)) return forward.get(a) === b && backward.get(b) === a;
    forward.set(a, b);
    backward.set(b, a);
    if (Array.isArray(a)) {
      if (!Array.isArray(b) || a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!equal(a[i], b[i], forward, backward)) return false;
      return true;
    }
    if (Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key =>
      Object.hasOwn(b, key) && equal(a[key], b[key], forward, backward));
  }

  function history(item) {
    let entry = histories.get(item);
    if (!entry) {
      entry = { past: [], next: [], revision: 0, serial: 0, saved: item.dirty ? -1 : 0 };
      histories.set(item, entry);
    }
    return entry;
  }

  function markSaved(item = doc()) {
    if (!item || transaction?.item === item) return false;
    const entry = history(item);
    entry.saved = entry.revision;
    item.dirty = false;
    remember(item);
    changed();
    return true;
  }

  function celTarget(item) {
    const { frame, layer } = item.view;
    return { frame, layerId: item.layers[layer]?.id, layer };
  }

  function begin(label) {
    const item = doc();
    if (!item || transaction) return false;
    const entry = history(item);
    transaction = {
      item, label, before: structuredClone(content(item)), revision: entry.revision, target: celTarget(item)
    };
    return true;
  }

  function commit() {
    if (!transaction) return false;
    const { item, label, before, revision, target } = transaction;
    transaction = null;
    const edited = !equal(before, content(item));
    if (edited) {
      const entry = history(item);
      fitView(item);
      entry.past.push({ label, data: before, revision, target, oppositeTarget: celTarget(item) });
      entry.next.length = 0;
      entry.revision = ++entry.serial;
      item.dirty = true;
    }
    changed();
    return edited;
  }

  function restore(item, data, target) {
    for (const key of Object.keys(content(item))) if (!Object.hasOwn(data, key)) delete item[key];
    Object.assign(item, data);
    if (target) {
      const layer = item.layers.findIndex(row => row.id === target.layerId);
      item.view.layer = layer === -1 ? target.layer : layer;
      item.view.frame = target.frame;
    }
    fitView(item);
  }

  function rollBack() {
    if (!transaction) return false;
    const { item, before } = transaction;
    transaction = null;
    restore(item, before);
    return true;
  }

  function cancel() {
    if (!rollBack()) return false;
    changed();
    return true;
  }

  function edit(label, fn) {
    if (!begin(label)) return false;
    try {
      fn(transaction.item);
    } catch (error) {
      cancel();
      throw error;
    }
    return commit();
  }

  function moveHistory(from, to, action) {
    if (transaction) return cancel();
    const item = doc();
    const entry = item && histories.get(item);
    const step = entry?.[from].pop();
    if (!step) return false;
    entry[to].push({
      label: step.label, data: structuredClone(content(item)), revision: entry.revision,
      target: step.oppositeTarget, oppositeTarget: step.target
    });
    restore(item, step.data, step.target);
    entry.revision = step.revision;
    item.dirty = entry.revision !== entry.saved;
    changed();
    announce(`${action}: ${step.label}`);
    return true;
  }

  const undo = () => moveHistory('past', 'next', 'Undo');
  const redo = () => moveHistory('next', 'past', 'Redo');
  const canUndo = () => Boolean(histories.get(doc())?.past.length);
  const canRedo = () => Boolean(histories.get(doc())?.next.length);

  function layerEditable(item, layerIndex) {
    let row = item?.layers[layerIndex];
    if (!row || row.kind === 'group') return false;
    while (row) {
      if (!row.visible || row.locked) return false;
      if (row.parentId === null) return true;
      row = item.layers.find(parent => parent.id === row.parentId);
    }
    return false;
  }

  const tileColumns = (item, tileset) => Math.ceil(item.width / tileset.tileWidth);

  function composite(item, frame, { layerIndex } = {}) {
    const length = item.width * item.height * 4;
    const pixels = new Uint8ClampedArray(length);
    let included;
    if (layerIndex !== undefined) {
      let row = item.layers[layerIndex];
      if (!row || row.kind === 'group') return pixels;
      included = new Set();
      while (row && !included.has(row.id)) {
        included.add(row.id);
        if (row.parentId === null) break;
        row = item.layers.find(parent => parent.id === row.parentId);
      }
    }
    const children = new Map();
    let translucent = false;
    for (const layer of item.layers) {
      if ((included && !included.has(layer.id)) || !layer.visible || !layer.opacity) continue;
      if (!children.has(layer.parentId)) children.set(layer.parentId, []);
      children.get(layer.parentId).push(layer);
      const celAlpha = layer.celOpacity?.[frame] ?? 255;
      translucent ||= layer.opacity !== 255 || (celAlpha > 0 && celAlpha < 255);
    }
    if (!children.has(null)) return pixels;

    // Accumulate premultiplied color; round only when writing the final image.
    const color = translucent ? new Float32Array(length) : pixels;
    const inks = new Map();
    function blend(at, i, r, g, b, alpha) {
      const behind = 1 - alpha;
      at[i] = r + at[i] * behind;
      at[i + 1] = g + at[i + 1] * behind;
      at[i + 2] = b + at[i + 2] * behind;
      at[i + 3] = alpha + at[i + 3] * behind;
    }
    const writePixel = translucent ? blend : (at, i, r, g, b) => {
      at[i] = r;
      at[i + 1] = g;
      at[i + 2] = b;
      at[i + 3] = 255;
    };
    function drawInk(at, index, ink, alpha) {
      if (!ink) return;
      let rgb = inks.get(ink);
      if (rgb === undefined) {
        rgb = Number.parseInt(ink.slice(1), 16);
        inks.set(ink, rgb);
      }
      writePixel(at, index * 4, (rgb >> 16) * alpha, (rgb >> 8 & 255) * alpha, (rgb & 255) * alpha, alpha);
    }

    function drawTilemap(at, cel, tileset, alpha) {
      const { tileWidth, tileHeight, tiles } = tileset;
      const columns = tileColumns(item, tileset);
      for (let i = 0; i < cel.length; i++) {
        const tile = tiles[cel[i]];
        if (!tile) continue;
        const x = (i % columns) * tileWidth;
        const y = Math.floor(i / columns) * tileHeight;
        const width = Math.min(tileWidth, item.width - x);
        const height = Math.min(tileHeight, item.height - y);
        for (let dy = 0; dy < height; dy++) {
          const src = dy * tileWidth;
          const dst = (y + dy) * item.width + x;
          for (let dx = 0; dx < width; dx++) drawInk(at, dst + dx, tile[src + dx], alpha);
        }
      }
    }

    function draw(parentId, at) {
      const rows = children.get(parentId);
      if (!rows) return;
      for (let n = rows.length - 1; n >= 0; n--) {
        const row = rows[n], layerAlpha = row.opacity / 255;
        if (row.kind === 'group') {
          if (!children.has(row.id)) continue;
          if (layerAlpha === 1) {
            draw(row.id, at);
          } else {
            const group = new Float32Array(length);
            draw(row.id, group);
            for (let i = 0; i < length; i += 4) {
              if (group[i + 3]) blend(at, i, group[i] * layerAlpha, group[i + 1] * layerAlpha,
                group[i + 2] * layerAlpha, group[i + 3] * layerAlpha);
            }
          }
          continue;
        }
        const cel = row.cels[frame];
        const alpha = layerAlpha * ((row.celOpacity?.[frame] ?? 255) / 255);
        if (!cel || !alpha) continue;
        if (row.kind === 'tilemap') {
          drawTilemap(at, cel, row.tileset, alpha);
        } else {
          for (let j = 0; j < cel.length; j++) drawInk(at, j, cel[j], alpha);
        }
      }
    }
    draw(null, color);
    if (!translucent) return pixels;
    for (let i = 0; i < length; i += 4) {
      const alpha = color[i + 3];
      if (!alpha) continue;
      pixels[i] = color[i] / alpha;
      pixels[i + 1] = color[i + 1] / alpha;
      pixels[i + 2] = color[i + 2] / alpha;
      pixels[i + 3] = alpha * 255;
    }
    return pixels;
  }

  function announce(text) {
    const node = document.getElementById('announcement');
    if (node) node.textContent = text;
  }

  function pack(item) {
    return { ...item, layers: item.layers.map(row => {
      const firstFrame = new Map();
      const cels = row.cels.map((cel, frame) => {
        if (!cel) return null;
        if (firstFrame.has(cel)) return { link: firstFrame.get(cel) };
        firstFrame.set(cel, frame);
        return cel;
      });
      return { ...row, cels };
    }) };
  }

  const isColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  const isPixel = value => value === null || isColor(value);
  const isPixelArray = (pixels, length) =>
    Array.isArray(pixels) && pixels.length === length && pixels.every(isPixel);
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

  function unpack(data) {
    const invalid = () => { throw new TypeError('Invalid sprite document.'); };
    if (!isObject(data) || !dims(data.width, data.height) || data.colorMode !== 'RGB' ||
        typeof data.id !== 'string' || !data.id || typeof data.name !== 'string' ||
        !Array.isArray(data.palette) || !data.palette.every(isColor) ||
        !Array.isArray(data.frames) || !data.frames.length || !data.frames.every(frame =>
          isObject(frame) && Number.isFinite(frame.duration) && frame.duration > 0) ||
        !Array.isArray(data.tags) || !data.tags.every(tag => isObject(tag) &&
          typeof tag.name === 'string' && Number.isInteger(tag.from) && Number.isInteger(tag.to) &&
          tag.from >= 0 && tag.from <= tag.to && tag.to < data.frames.length && typeof tag.direction === 'string' && isColor(tag.color)) ||
        !Array.isArray(data.layers) || !data.layers.length || !isObject(data.view) || typeof data.dirty !== 'boolean') invalid();
    const item = structuredClone(data);
    const rows = new Map();
    for (const row of item.layers) {
      if (!isObject(row) || typeof row.id !== 'string' || !row.id || rows.has(row.id) || typeof row.name !== 'string' ||
          typeof row.visible !== 'boolean' || typeof row.locked !== 'boolean' || !Number.isInteger(row.opacity) ||
          row.opacity < 0 || row.opacity > 255 || !['image', 'group', 'tilemap'].includes(row.kind) ||
          !Array.isArray(row.cels) || row.cels.length !== item.frames.length) invalid();
      if (row.celOpacity !== undefined && (!Array.isArray(row.celOpacity) ||
          row.celOpacity.length !== row.cels.length || !row.celOpacity.every(value =>
            value === null || (Number.isInteger(value) && value >= 0 && value <= 255)))) invalid();
      rows.set(row.id, row);
      let validCel = cel => isPixelArray(cel, item.width * item.height);
      if (row.kind === 'tilemap') {
        const tileset = row.tileset;
        if (!isObject(tileset) || typeof tileset.name !== 'string' ||
            !dims(tileset.tileWidth, tileset.tileHeight) || !Array.isArray(tileset.tiles) ||
            tileset.tiles[0] !== null) invalid();
        const tileSize = tileset.tileWidth * tileset.tileHeight;
        for (let i = 1; i < tileset.tiles.length; i++) if (!isPixelArray(tileset.tiles[i], tileSize)) invalid();
        const cellCount = tileColumns(item, tileset) * Math.ceil(item.height / tileset.tileHeight);
        validCel = cel => Array.isArray(cel) && cel.length === cellCount &&
          cel.every(index => Number.isInteger(index) && index >= 0 && index < tileset.tiles.length);
      }
      for (let i = 0; i < row.cels.length; i++) {
        const cel = row.cels[i];
        if (cel === null) continue;
        if (isObject(cel)) {
          const at = cel.link;
          if (!Number.isInteger(at) || at < 0 || at >= i || !row.cels[at]) invalid();
          row.cels[i] = row.cels[at];
        } else if (!validCel(cel)) invalid();
      }
    }
    for (const row of rows.values()) {
      const seen = new Set([row.id]);
      for (let id = row.parentId; id !== null;) {
        const parent = rows.get(id);
        if (parent?.kind !== 'group' || seen.has(id)) invalid();
        seen.add(id);
        id = parent.parentId;
      }
    }
    for (const [key, fallback] of Object.entries(viewDefaults)) {
      if (fallback !== null && (typeof item.view[key] !== typeof fallback ||
          (typeof fallback === 'number' && !Number.isFinite(item.view[key])))) item.view[key] = fallback;
    }
    item.view.selection ??= null;
    fitView(item);
    return item;
  }

  const storageKey = 'pearl.sprite-proof.workspace.v1';
  let storage;
  let resumed = false;
  let saveTimer = null;

  function resume() {
    if (resumed) return state.storage === 'ready';
    resumed = true;
    let raw;
    try {
      storage = window.localStorage;
      raw = storage.getItem(storageKey);
    } catch {
      storage = undefined;
      state.storage = 'unavailable';
      openRecent(state.recent[0].id);
      return false;
    }
    if (raw !== null) {
      try {
        const saved = JSON.parse(raw);
        const docs = saved.docs.map(unpack);
        const recent = saved.recent.map(unpack);
        if (new Set(docs.map(item => item.id)).size !== docs.length) throw new TypeError('Duplicate documents.');
        state.docs = docs.filter(item => !item.dirty);
        state.recent = recent;
        state.activeId = state.docs.some(item => item.id === saved.activeId) ? saved.activeId : null;
        state.recovery = docs.filter(item => item.dirty);
      } catch {
        state.storage = 'error';
        notify();
        return false;
      }
    }
    state.storage = 'ready';
    if (raw === null) openRecent(state.recent[0].id);
    else notify();
    return true;
  }

  function queueSave() {
    if (storage && saveTimer === null) saveTimer = setTimeout(save, 300);
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!storage) return;
    const previous = state.storage;
    try {
      const docs = state.docs.map(item => pack(transaction?.item === item
        ? { ...transaction.before, id: item.id, name: item.name, view: item.view, dirty: item.dirty }
        : item));
      for (const item of state.recovery) docs.push(pack(item));
      storage.setItem(storageKey, JSON.stringify({ docs, activeId: state.activeId, recent: state.recent.map(pack) }));
      state.storage = 'ready';
    } catch {
      state.storage = 'error';
    }
    if (state.storage !== previous) notify();
  }

  window.addEventListener('pagehide', () => { if (saveTimer !== null) save(); });

  return {
    state, doc, view, subscribe, changed, select, add, close, make,
    begin, commit, cancel, edit, undo, redo, canUndo, canRedo,
    composite, layerEditable, announce, resume, openRecent, recover, discardRecovery, markSaved, pack, unpack
  };
})();
