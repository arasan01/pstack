'use strict';

window.SpriteTilemap = (() => {
  const active = doc => {
    const row = doc?.layers[doc.view.layer];
    return row?.kind === 'tilemap' ? row : null;
  };
  const mode = view => view.tileDraw === 'tiles' ? 'tiles' : 'pixels';
  const policy = view => view.tilePolicy ?? 'auto';
  const modes = ['Draw Pixels', 'Draw Tiles'];
  const policies = ['Manual', 'Auto', 'Stack'];
  const usable = new Set(['Pencil', 'Eraser', 'Eyedropper', 'Hand', 'Zoom']);
  const supports = name => usable.has(name);
  const dimensions = (doc, set) => [Math.ceil(doc.width / set.tileWidth), Math.ceil(doc.height / set.tileHeight)];
  const selected = (doc, row) => Math.min(doc.view.tileSelection?.[row.id] ?? (row.tileset.tiles.length > 1 ? 1 : 0), row.tileset.tiles.length - 1);
  const choose = (doc, row, index) => { (doc.view.tileSelection ??= {})[row.id] = index; };
  const frameMap = (doc, row) => row.cels[doc.view.frame];
  const tileRevisions = new WeakMap();
  const thumbnails = new WeakMap();

  function locate(columns, {tileWidth, tileHeight}, x, y) {
    return {
      cell: Math.floor(y / tileHeight) * columns + Math.floor(x / tileWidth),
      pixel: y % tileHeight * tileWidth + x % tileWidth,
    };
  }

  function indexAt(doc, row, {x, y}) {
    const [columns] = dimensions(doc, row.tileset);
    return frameMap(doc, row)?.[locate(columns, row.tileset, x, y).cell] ?? 0;
  }

  function sample(doc, row, point) {
    const set = row.tileset, [columns] = dimensions(doc, set);
    const {cell, pixel} = locate(columns, set, point.x, point.y);
    const index = frameMap(doc, row)?.[cell] ?? 0;
    if (mode(doc.view) === 'tiles') {
      choose(doc, row, index);
      Sprite.changed();
      Sprite.announce(index ? `Selected tile ${index}.` : 'Selected empty tile.');
      return;
    }
    return set.tiles[index]?.[pixel] ?? null;
  }

  function begin(doc, row, tool, background, size) {
    const set = row.tileset, [columns, rows] = dimensions(doc, set);
    const erase = tool === 'Eraser';
    return {
      doc, row, set, columns, rows, frame: doc.view.frame, map: frameMap(doc, row),
      mode: mode(doc.view), policy: policy(doc.view), index: erase ? 0 : selected(doc, row),
      color: erase ? null : background ? doc.view.bg : doc.view.fg, size,
      drafts: new Map(), changed: false,
    };
  }

  function setIndex(stroke, cell, index) {
    if ((stroke.map?.[cell] ?? 0) === index) return;
    if (!stroke.map) stroke.map = stroke.row.cels[stroke.frame] = new Array(stroke.columns * stroke.rows).fill(0);
    stroke.map[cell] = index;
    stroke.changed = true;
  }

  function pixel(stroke, x, y) {
    const {set, columns, policy, color, drafts} = stroke;
    const {cell, pixel: at} = locate(columns, set, x, y);
    const index = stroke.map?.[cell] ?? 0;
    const tile = set.tiles[index];
    if ((tile?.[at] ?? null) === color) return;
    const write = tile => {
      tile[at] = color;
      tileRevisions.set(tile, (tileRevisions.get(tile) ?? 0) + 1);
    };
    if (policy === 'manual') {
      if (!tile) { stroke.emptyManual = true; return; }
      write(tile);
      stroke.changed = true;
      return;
    }
    if (!drafts.has(cell)) {
      const draft = tile ? tile.slice() : new Array(set.tileWidth * set.tileHeight).fill(null);
      drafts.set(cell, {index, draft});
      setIndex(stroke, cell, set.tiles.length);
      set.tiles.push(draft);
      write(draft);
    } else {
      write(drafts.get(cell).draft);
    }
    stroke.changed = true;
  }

  function stamp(stroke, x, y) {
    if (stroke.mode === 'tiles') {
      setIndex(stroke, locate(stroke.columns, stroke.set, x, y).cell, stroke.index);
      return;
    }
    const half = Math.floor(stroke.size / 2);
    for (let j = Math.max(0, y - half); j < Math.min(stroke.doc.height, y - half + stroke.size); j++) {
      for (let i = Math.max(0, x - half); i < Math.min(stroke.doc.width, x - half + stroke.size); i++) pixel(stroke, i, j);
    }
  }

  const equivalent = (a, b) => a && b && a.every((pixel, i) => pixel === b[i]);
  const signature = tile => tile.join(',');

  function mapsFor(doc, tileset) {
    return new Set(doc.layers.filter(row => row.tileset === tileset).flatMap(row => row.cels).filter(Boolean));
  }

  function compact(set, maps, keepUnused) {
    const keep = new Uint8Array(set.tiles.length);
    keep[0] = 1;
    for (const map of maps) for (const index of map) keep[index] = 1;
    const renumber = new Int32Array(set.tiles.length);
    const tiles = [];
    for (let i = 0; i < set.tiles.length; i++) {
      if (!keep[i] && i >= keepUnused) continue;
      renumber[i] = tiles.length;
      tiles.push(set.tiles[i]);
    }
    set.tiles = tiles;
    for (const map of maps) for (let i = 0; i < map.length; i++) map[i] = renumber[map[i]];
    return renumber;
  }

  function finish(stroke) {
    if (!stroke.changed) {
      if (stroke.emptyManual) Sprite.announce('Manual edits existing tiles only. Use Auto to draw in an empty cell.');
      return false;
    }
    const {doc, row, set, map, drafts, policy} = stroke;
    if (!drafts.size) return true;
    const originalLength = set.tiles.length - drafts.size;
    const reuse = new Map();
    if (policy === 'auto') for (let i = 1; i < originalLength; i++) {
      const key = signature(set.tiles[i]);
      if (!reuse.has(key)) reuse.set(key, i);
    }
    const desired = selected(doc, row);
    for (const [cell, {index, draft}] of drafts) {
      if (equivalent(draft, set.tiles[index])) map[cell] = index;
      else if (!draft.some(Boolean)) map[cell] = 0;
      else if (policy === 'auto') {
        const key = signature(draft);
        if (reuse.has(key)) map[cell] = reuse.get(key);
        else reuse.set(key, map[cell]);
      }
    }
    const renumber = compact(set, mapsFor(doc, set), policy === 'auto' ? 0 : originalLength);
    if (doc.view.tileSelection?.[row.id] !== undefined) choose(doc, row, renumber[desired]);
    return true;
  }

  let pane, thumbs, title, modeSelect, policySelect;

  function mount() {
    pane = document.createElement('section');
    pane.id = 'sp-tileset';
    pane.hidden = true;
    pane.setAttribute('aria-labelledby', 'sp-tileset-title');
    pane.innerHTML = '<div id="sp-tileset-title"></div><div id="sp-tile-thumbs" role="group" aria-label="Tiles"></div>';
    [title, thumbs] = pane.children;
    document.getElementById('palette').after(pane);
    const ribbon = document.createElement('div');
    ribbon.id = 'sp-tile-context';
    ribbon.hidden = true;
    ribbon.innerHTML = '<label>Tilemap <select id="sp-tile-draw" aria-label="Tilemap drawing mode"><option value="pixels">Draw Pixels</option><option value="tiles">Draw Tiles</option></select></label><label>Tileset <select id="sp-tile-policy" aria-label="Tileset mode"><option value="manual">Manual</option><option value="auto">Auto</option><option value="stack">Stack</option></select></label>';
    document.getElementById('sp-editor-zoom').before(ribbon);
    modeSelect = ribbon.querySelector('#sp-tile-draw');
    policySelect = ribbon.querySelector('#sp-tile-policy');
    modeSelect.addEventListener('change', () => setMode(modeSelect.value));
    policySelect.addEventListener('change', () => setPolicy(policySelect.value));
    return ribbon;
  }

  function addThumbnail(index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.focusKey = `tile-${index}`;
    button.setAttribute('aria-label', index ? `Tile ${index}` : 'Empty tile (Tile 0)');
    button.title = index ? `Tile ${index}` : 'Tile 0 — empty';
    button.innerHTML = `<canvas aria-hidden="true"></canvas><span aria-hidden="true">${index}</span>`;
    button.addEventListener('click', () => {
      const doc = Sprite.doc(), row = active(doc);
      if (row && index < row.tileset.tiles.length) { choose(doc, row, index); Sprite.changed(); }
    });
    thumbs.append(button);
  }

  function drawThumbnail(button, tile, set) {
    const canvas = button.firstElementChild;
    const cached = thumbnails.get(button), revision = tile ? tileRevisions.get(tile) : undefined;
    if (cached?.tile === tile && cached.revision === revision && canvas.width === set.tileWidth && canvas.height === set.tileHeight) return;
    thumbnails.set(button, {tile, revision});
    const ctx = canvas.getContext('2d');
    if (canvas.width !== set.tileWidth || canvas.height !== set.tileHeight) { canvas.width = set.tileWidth; canvas.height = set.tileHeight; }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (tile) for (let i = 0; i < tile.length; i++) if (tile[i]) {
      ctx.fillStyle = tile[i];
      ctx.fillRect(i % set.tileWidth, Math.floor(i / set.tileWidth), 1, 1);
    }
  }

  function render(doc, context) {
    const row = active(doc);
    context.hidden = pane.hidden = !row;
    if (!row) return;
    const {tileset: set} = row;
    title.textContent = `${set.name} · ${set.tileWidth}×${set.tileHeight}`;
    title.title = `${row.name} · ${set.name} · ${set.tileWidth} × ${set.tileHeight} px per tile`;
    modeSelect.value = mode(doc.view);
    policySelect.value = policy(doc.view);
    policySelect.disabled = modeSelect.value === 'tiles';
    policySelect.title = policySelect.disabled ? 'Only applies when drawing pixels' : {
      manual: 'Edit the shared tile wherever it appears. Empty cells stay empty.',
      auto: 'Edit this cell, reuse matching tiles, and remove unused tiles.',
      stack: 'Edit this cell and append its new tile. Keep previous tiles.',
    }[policySelect.value];
    const focused = thumbs.contains(document.activeElement);
    while (thumbs.children.length < set.tiles.length) addThumbnail(thumbs.children.length);
    while (thumbs.children.length > set.tiles.length) thumbs.lastElementChild.remove();
    const current = selected(doc, row);
    set.tiles.forEach((tile, index) => {
      const button = thumbs.children[index];
      button.setAttribute('aria-pressed', String(index === current));
      drawThumbnail(button, tile, set);
    });
    if (focused && !thumbs.contains(document.activeElement)) thumbs.children[current].focus();
  }

  function setMode(value) {
    const doc = Sprite.doc();
    doc.view.tileDraw = value;
    Sprite.changed();
  }

  function setPolicy(value) {
    const doc = Sprite.doc();
    doc.view.tileDraw = 'pixels';
    doc.view.tilePolicy = value;
    Sprite.changed();
  }

  const commands = Object.fromEntries([
    ...modes.map((label, i) => [label, () => setMode(i ? 'tiles' : 'pixels')]),
    ...policies.map(label => [`${label} Tileset`, () => setPolicy(label.toLowerCase())]),
  ]);

  function checked(name, view) {
    if (name === modes[0]) return mode(view) === 'pixels';
    if (name === modes[1]) return mode(view) === 'tiles';
    return mode(view) === 'pixels' && name === `${policies.find(label => label.toLowerCase() === policy(view))} Tileset`;
  }

  return {active, mode, supports, begin, stamp, finish, mount, render, commands, checked, sample, indexAt};
})();
