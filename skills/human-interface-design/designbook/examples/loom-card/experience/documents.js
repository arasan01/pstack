(() => {
  'use strict';

  const Loom = globalThis.Loom ||= {};
  const FORMAT = 'loom-drawing';
  const VERSION = 1;
  const RECOVERY_KEY = 'loom-card.recovery.v1';
  const MAX_INSTANCES = 2400;
  const MAX_PROJECTED_VERTICES = 100000;
  const MAX_COORDINATE = 1000000;
  const MAX_FILE_BYTES = 8 * 1024 * 1024;

  const failure = (code, error) => ({ ok: false, code, error });
  const success = id => ({ ok: true, id });
  const collections = ['layers', 'entities', 'blocks', 'arrays', 'layouts'];
  const drawingName = value => typeof value === 'string' ? value.trim() : '';
  const coordinate = value => Number.isFinite(value) && Math.abs(value) <= MAX_COORDINATE;
  const positive = value => coordinate(value) && value > 0;
  const point = value => Array.isArray(value) && value.length === 2 && value.every(coordinate);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const identifier = value => typeof value === 'string' && /^[a-z0-9_-]+$/i.test(value);
  const flag = value => typeof value === 'boolean';

  function hasUnfinishedWork({ work }) {
    const { array, block, fields, shellCommandInput } = work.draft;
    return Boolean(work.pending || array || block || Object.keys(fields ?? {}).length ||
      shellCommandInput?.trim() || Object.values(work.paper ?? {}).some(state => state.dialog?.screen === 'setup'));
  }

  function withinDepth(value, remaining = 12) {
    return !value || typeof value !== 'object' || (remaining > 0 && Object.values(value).every(child => withinDepth(child, remaining - 1)));
  }

  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  }

  // Share unchanged branches and recognize a semantic no-op, even for a mutable draft.
  function share(previous, next) {
    if (previous === next || !next || typeof next !== 'object') return next;
    if (Object.isFrozen(next)) return next;
    if (!previous || typeof previous !== 'object' || Array.isArray(previous) !== Array.isArray(next)) return next;
    const keys = Object.keys(next);
    let unchanged = keys.length === Object.keys(previous).length;
    for (const key of keys) {
      const child = share(previous[key], next[key]);
      if (child !== next[key]) next[key] = child;
      unchanged &&= Object.hasOwn(previous, key) && previous[key] === child;
    }
    return unchanged ? previous : next;
  }

  function vertices(points, closed) {
    return flag(closed) && Array.isArray(points) && points.length >= (closed ? 3 : 2) && points.every(point);
  }

  function matchesRise({ points, riseConstraint }) {
    if (riseConstraint === undefined) return true;
    if (!record(riseConstraint)) return false;
    const { baseIndex, vertexIndex, value } = riseConstraint;
    if (!Number.isInteger(baseIndex) || !Number.isInteger(vertexIndex) || baseIndex === vertexIndex || !positive(value)) return false;
    const base = points[baseIndex];
    const vertex = points[vertexIndex];
    return Boolean(base && vertex) && Math.abs(vertex[1] - base[1] - value) <= 1e-5;
  }

  function contentIssue(content) {
    if (!record(content) || content.units !== 'mm') return 'Drawing geometry must use millimetres (mm).';
    const allIds = new Set();
    const ids = {};
    for (const key of collections) {
      if (!Array.isArray(content[key])) return `Drawing is missing its ${key} list.`;
      ids[key] = new Set();
      for (const item of content[key]) {
        if (!record(item) || !identifier(item.id) || allIds.has(item.id)) return `Each record in ${key} needs a unique drawing-wide ID.`;
        allIds.add(item.id);
        ids[key].add(item.id);
      }
    }
    if (!content.layers.length) return 'Drawing needs at least one layer.';
    if (!content.layouts.length) return 'Drawing needs at least one paper layout.';
    for (const layer of content.layers) {
      if (!drawingName(layer.name) || typeof layer.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(layer.color) || !flag(layer.visible) || !flag(layer.locked)) {
        return `Layer ${layer.id} needs a name, a six-digit colour, visibility and lock state.`;
      }
    }
    const blockSizes = new Map();
    for (const block of content.blocks) {
      if (!drawingName(block.name) || !vertices(block.points, block.closed)) return `Block ${block.id} needs a name and a valid path.`;
      if (!matchesRise(block)) return `Block ${block.name} has an inconsistent driving rise.`;
      blockSizes.set(block.id, block.points.length);
    }
    const validEntity = {
      segment: e => point(e.a) && point(e.b),
      polyline: e => vertices(e.points, e.closed),
      circle: e => point(e.center) && positive(e.radius),
      text: e => point(e.at) && drawingName(e.text) && positive(e.height),
      dimension: e => coordinate(e.offset) && (e.columnPitchOf === undefined
        ? point(e.a) && point(e.b) && (e.axis === undefined || e.axis === 'y')
        : identifier(e.columnPitchOf) && e.axis === undefined && e.refs === undefined) &&
        (e.refs === undefined || (Array.isArray(e.refs) && e.refs.length === 2 && e.refs.every(ref => ref === null ||
          (record(ref) && identifier(ref.entityId) && (['a', 'b'].includes(ref.point) ||
            (Number.isInteger(ref.vertexIndex) && ref.vertexIndex >= 0)))))),
      insert: e => point(e.origin) && ids.blocks.has(e.blockId),
    };
    let projectedVertices = 0;
    for (const entity of content.entities) {
      if (!ids.layers.has(entity.layerId)) return `Object ${entity.id} refers to an unknown layer.`;
      if (typeof entity.type !== 'string' || !Object.hasOwn(validEntity, entity.type) || !validEntity[entity.type](entity)) {
        return `Object ${entity.id} has invalid or unsupported geometry.`;
      }
      projectedVertices += entity.type === 'insert' ? blockSizes.get(entity.blockId) : entity.type === 'polyline' ? entity.points.length : 2;
    }
    let instances = 0;
    for (const array of content.arrays) {
      if (!ids.layers.has(array.layerId) || !ids.blocks.has(array.blockId)) return `Array ${array.id} refers to an unknown layer or block.`;
      if (!point(array.origin) || !Number.isSafeInteger(array.columns) || array.columns < 1 ||
          !Number.isSafeInteger(array.rows) || array.rows < 1 || !positive(array.pitchX) || !positive(array.pitchY) ||
          !coordinate(array.origin[0] + (array.columns - 1) * array.pitchX) || !coordinate(array.origin[1] + (array.rows - 1) * array.pitchY)) {
        return `Array ${array.id} needs positive whole counts and must fit within ±${MAX_COORDINATE} mm.`;
      }
      instances += array.columns * array.rows;
      projectedVertices += array.columns * array.rows * blockSizes.get(array.blockId);
      if (instances > MAX_INSTANCES) return `This study supports up to ${MAX_INSTANCES} array instances per drawing.`;
    }
    if (projectedVertices > MAX_PROJECTED_VERTICES) return `This drawing exceeds the study's ${MAX_PROJECTED_VERTICES}-vertex limit.`;
    for (const layout of content.layouts) {
      const { page, viewport } = layout;
      if (!drawingName(layout.name) || !record(page) || !drawingName(page.size) || !['portrait', 'landscape'].includes(page.orientation) ||
          !positive(page.width) || !positive(page.height)) return `Layout ${layout.id} needs a valid page size and orientation.`;
      if (!record(viewport) || !coordinate(viewport.x) || !coordinate(viewport.y) || viewport.x < 0 || viewport.y < 0 ||
          !positive(viewport.width) || !positive(viewport.height) || !point(viewport.center) || !positive(viewport.scale) ||
          viewport.x + viewport.width > page.width + 1e-8 || viewport.y + viewport.height > page.height + 1e-8) {
        return `Layout ${layout.id} needs a positive-scale viewport inside the page.`;
      }
    }
    return null;
  }

  const layer = (id, name, color) => ({ id, name, color, visible: true, locked: false });
  const segment = (id, layerId, a, b) => ({ id, layerId, type: 'segment', a, b });
  const polyline = (id, layerId, points, closed = true) => ({ id, layerId, type: 'polyline', points, closed });
  const circle = (id, layerId, center, radius) => ({ id, layerId, type: 'circle', center, radius });
  const text = (id, layerId, at, value, height) => ({ id, layerId, type: 'text', at, text: value, height });
  const dimension = (id, layerId, a, b, offset) => ({ id, layerId, type: 'dimension', a, b, offset });

  function blank() {
    return {
      units: 'mm', layers: [layer('layer-0', '0', '#dadfe8')], entities: [], blocks: [], arrays: [],
      layouts: [{
        id: 'layout-1', name: 'Layout1',
        page: { size: 'A4', orientation: 'landscape', width: 297, height: 210 },
        viewport: { x: 14, y: 16, width: 269, height: 186, center: [104, 61], scale: 1 },
      }],
    };
  }

  function meridian() {
    const content = blank();
    content.layers.push(layer('repeat', 'TEXTILE-REPEAT', '#87d9ef'), layer('guides', 'CONSTRUCTION', '#667f99'),
      layer('annotation', 'ANNOTATION', '#e2ca8c'), layer('source', 'BLOCK-SOURCE', '#c697e1'));
    content.blocks.push({ id: 'diamond-repeat', name: 'DIAMOND REPEAT', closed: true,
      points: [[-19, 0], [0, 12], [19, 0], [13, -5], [8, -5], [0, -12], [-8, -5], [-13, -5]] });
    content.arrays.push({ id: 'meridian-array', blockId: 'diamond-repeat', layerId: 'repeat', origin: [0, 0],
      columns: 5, rows: 4, pitchX: 52, pitchY: 46 });
    content.entities.push(
      polyline('specimen-guide', 'guides', [[-23, -16], [231, -16], [231, 156], [-23, 156]]),
      { id: 'registration-pitch', layerId: 'annotation', type: 'dimension', columnPitchOf: 'meridian-array', offset: 16 },
      { id: 'diamond-source', type: 'insert', blockId: 'diamond-repeat', layerId: 'source', origin: [203, -31] },
      text('source-caption', 'annotation', [132, -30], 'SOURCE BLOCK', 3.5),
      text('specimen-caption', 'annotation', [-22, -30], 'MERIDIAN / UNIT STUDY', 4),
    );
    // Fit the committed sheet to the specimens, independently of the model camera.
    content.layouts[0].viewport = { x: 14, y: 12, width: 269, height: 188, center: [104, 57], scale: 0.5 };
    content.layouts.push(
      { id: 'layout-detail', name: 'Motif Detail',
        page: { size: 'A4', orientation: 'portrait', width: 210, height: 297 },
        viewport: { x: 42, y: 90, width: 126, height: 116, center: [203, -31], scale: 2 } },
      { id: 'layout-register', name: 'Registration',
        page: { size: 'A3', orientation: 'landscape', width: 420, height: 297 },
        viewport: { x: 18, y: 20, width: 384, height: 247, center: [65, 94], scale: 1 } },
    );
    return content;
  }

  function selvedge() {
    const content = blank();
    content.layers.push(layer('selvedge-lines', 'SELVEDGE', '#98d5ee'), layer('selvedge-notes', 'ANNOTATION', '#e2ca8c'));
    content.entities.push(
      polyline('selvedge-outline', 'selvedge-lines', [[0, 0], [104, 0], [104, 44], [0, 44]]),
      segment('selvedge-top', 'selvedge-lines', [0, 24], [104, 24]),
      segment('selvedge-bottom', 'selvedge-lines', [0, 14], [104, 14]),
      circle('hole-left', 'selvedge-lines', [13, 34], 3), circle('hole-right', 'selvedge-lines', [91, 34], 3),
      dimension('selvedge-width', 'selvedge-notes', [0, 0], [104, 0], -9),
      text('selvedge-caption', 'selvedge-notes', [0, 54], 'SELVEDGE / EDGE SAMPLE', 4),
    );
    content.layouts[0].viewport.center = [52, 24];
    return content;
  }

  function handle(entity, ref, blocks) {
    if (entity?.type === 'segment' && ref.point) return entity[ref.point];
    if (entity?.type !== 'insert') return null;
    const vertex = blocks.get(entity.blockId)?.points[ref.vertexIndex];
    return vertex ? [vertex[0] + entity.origin[0], vertex[1] + entity.origin[1]] : null;
  }

  const projectionCache = new WeakMap();

  function arrayOrigin(array, column, row) {
    return [array.origin[0] + (column - 1) * array.pitchX, array.origin[1] + (row - 1) * array.pitchY];
  }

  function project(content) {
    const cached = projectionCache.get(content);
    if (cached) return cached;
    const layers = new Map(content.layers.map(item => [item.id, item]));
    const blocks = new Map(content.blocks.map(item => [item.id, item]));
    const entities = new Map(content.entities.map(item => [item.id, item]));
    const arrays = new Map(content.arrays.map(item => [item.id, item]));
    const scene = [];
    const appearance = ({ color, locked }) => ({ color, locked });
    function putBlock(source, visualLayer, origin, id, cell) {
      const block = blocks.get(source.blockId);
      scene.push({
        id, sourceId: source.id, instanceId: id, layerId: source.layerId, ...appearance(visualLayer),
        blockId: block.id, origin, ...cell, type: 'polyline', closed: block.closed,
        points: block.points.map(([x, y]) => [x + origin[0], y + origin[1]]),
      });
    }
    for (const entity of content.entities) {
      const visualLayer = layers.get(entity.layerId);
      if (!visualLayer.visible) continue;
      if (entity.type === 'insert') {
        putBlock(entity, visualLayer, entity.origin, entity.id);
      } else {
        const item = { ...entity, sourceId: entity.id, ...appearance(visualLayer) };
        if (entity.type === 'dimension' && entity.columnPitchOf) {
          const array = arrays.get(entity.columnPitchOf);
          if (!array || array.columns < 2) continue;
          item.a = arrayOrigin(array, 1, array.rows);
          item.b = arrayOrigin(array, 2, array.rows);
        }
        if (entity.type === 'dimension' && entity.refs) {
          for (const [index, endpoint] of ['a', 'b'].entries()) {
            const ref = entity.refs[index];
            if (ref) item[endpoint] = handle(entities.get(ref.entityId), ref, blocks) ?? entity[endpoint];
          }
        }
        if (entity.type === 'dimension' && entity.axis === 'y') {
          item.extensionOrigins = [item.a, item.b];
          item.a = [item.b[0], item.a[1]];
        }
        scene.push(item);
      }
    }
    for (const array of content.arrays) {
      const visualLayer = layers.get(array.layerId);
      if (!visualLayer.visible) continue;
      for (let row = 1; row <= array.rows; row++) {
        for (let column = 1; column <= array.columns; column++) {
          const origin = arrayOrigin(array, column, row);
          putBlock(array, visualLayer, origin, `${array.id}:${column}:${row}`, { arrayId: array.id, column, row });
        }
      }
    }
    if (Object.isFrozen(content)) projectionCache.set(content, freeze(scene));
    return scene;
  }

  function bounds(scene) {
    if (!scene.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    function include(x, y) {
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
    for (const item of scene) {
      switch (item.type) {
        case 'segment':
          include(...item.a); include(...item.b);
          break;
        case 'polyline':
          for (const p of item.points) include(...p);
          break;
        case 'circle': {
          const [x, y] = item.center;
          include(x - item.radius, y - item.radius); include(x + item.radius, y + item.radius);
          break;
        }
        case 'text':
          include(...item.at); include(item.at[0] + item.height * 0.65 * item.text.length, item.at[1] + item.height);
          break;
        case 'dimension': {
          include(...item.a); include(...item.b);
          const dx = item.b[0] - item.a[0], dy = item.b[1] - item.a[1];
          const length = Math.hypot(dx, dy);
          if (length) {
            const xOffset = -dy / length * item.offset, yOffset = dx / length * item.offset;
            include(item.a[0] + xOffset, item.a[1] + yOffset);
            include(item.b[0] + xOffset, item.b[1] + yOffset);
          }
          break;
        }
      }
    }
    return { minX, minY, maxX, maxY };
  }

  function initialWork(content) {
    const limits = bounds(project(content));
    const [x, y] = limits ? [(limits.minX + limits.maxX) / 2, (limits.minY + limits.maxY) / 2] : [0, 0];
    return freeze({
      workspace: 'model', layoutId: content.layouts[0].id,
      camera: { model: { x, y, zoom: 1 }, block: { x: 0, y: 0, zoom: 1 }, paper: { x: 0, y: 0, zoom: 1 } },
      selection: null, pending: null, commandHistory: [], draft: {}, currentLayerId: content.layers[0].id,
      focusKey: null, selectionStart: null, selectionEnd: null,
    });
  }

  function normalizeWork(content, work) {
    const layoutId = content.layouts.some(layout => layout.id === work.layoutId) ? work.layoutId : content.layouts[0].id;
    const pending = work.pending;
    if (pending?.command === 'INSERT' && pending.blockId && !content.blocks.some(block => block.id === pending.blockId)) {
      const { shellCommandInput, shellCommandCaret, ...draft } = work.draft;
      return { ...work, layoutId, pending: null, draft, selectionStart: null, selectionEnd: null,
        commandHistory: [...work.commandHistory, 'Insert canceled: its block definition is no longer in this drawing.'].slice(-150) };
    }
    return layoutId === work.layoutId ? work : { ...work, layoutId };
  }

  function portableName(name) {
    return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '') || 'Drawing';
  }

  function create() {
    const listeners = new Set();
    const archives = new Map();
    const checkpoints = new Map();
    const scheduled = new Set();
    const histories = new Map();
    const reserved = new Set();
    let serial = 0;
    let drawingCount = 0;
    let activeId = null;
    let drawings = Object.freeze(Object.create(null));
    let recent = [];
    let recovery = [];
    let preferences = freeze({ grid: true, snap: false, osnap: true, ortho: false });
    let state;
    let notifying = false;
    let storage;
    try { storage = globalThis.sessionStorage; } catch { /* file:// may disallow storage */ }

    function reserve(content) {
      for (const key of collections) for (const item of content[key]) reserved.add(item.id);
    }

    function nextId(prefix = 'object') {
      let id;
      do { id = `${prefix}-${++serial}`; } while (reserved.has(id));
      reserved.add(id);
      return id;
    }

    function publish() {
      state = Object.freeze({ activeId, drawings, recent, recovery, preferences, recoveryMode: storage ? 'browser-session' : 'window' });
      if (notifying) return;
      notifying = true;
      try {
        let dispatched;
        do {
          dispatched = state;
          for (const listener of listeners) listener(dispatched);
        } while (state !== dispatched);
      } finally {
        notifying = false;
      }
    }

    function setDrawing(drawing) {
      drawings = Object.freeze({ ...drawings, [drawing.id]: Object.freeze(drawing) });
    }

    function current(id) {
      return Object.hasOwn(drawings, id) ? drawings[id] : null;
    }

    function listRecovery() {
      const rows = Array.from(checkpoints.values(), ({ drawing: { id, name, revision } }) => ({ id, name, revision })).reverse();
      recovery = freeze(share(recovery, rows));
    }

    function persistRecovery() {
      listRecovery();
      if (!storage) return;
      try {
        if (checkpoints.size) {
          const data = Array.from(checkpoints.values(), ({ drawing, baseline }) => ({ drawing, baseline }));
          storage.setItem(RECOVERY_KEY, JSON.stringify(data));
        } else storage.removeItem(RECOVERY_KEY);
      } catch { storage = undefined; }
    }

    function loadRecovery() {
      if (!storage) return;
      let json;
      try { json = storage.getItem(RECOVERY_KEY); }
      catch { storage = undefined; return; }
      if (!json) return;
      let records;
      try { records = JSON.parse(json); } catch { return; }
      if (!Array.isArray(records)) return;
      for (const entry of records) {
        if (!record(entry) || !record(entry.drawing)) continue;
        const { id, name, dirty, revision, content } = entry.drawing;
        const { baseline } = entry;
        if (!identifier(id) || !drawingName(name) || !flag(dirty) || !Number.isSafeInteger(revision) || revision < 0 ||
            contentIssue(content) || (baseline !== null && contentIssue(baseline)) ||
            !withinDepth(entry.drawing.work) || !withinDepth(content) || !withinDepth(baseline)) continue;
        reserve(content);
        reserved.add(id);
        const defaults = initialWork(content);
        const data = entry.drawing.work;
        const work = record(data) && record(data.draft) ? { ...defaults, ...data } : defaults;
        const checkpoint = freeze({ id, name, content, work: normalizeWork(content, work), dirty, revision });
        checkpoints.set(id, { drawing: checkpoint, baseline: !dirty && baseline ? checkpoint.content : freeze(baseline) });
      }
    }

    function remember(id, entry) {
      archives.set(id, entry);
      recent = freeze([{ id, name: entry.name, kind: entry.kind, revision: entry.revision, content: entry.content }, ...recent.filter(item => item.id !== id)]);
    }

    function checkpoint(drawing) {
      checkpoints.delete(drawing.id);
      if (drawing.dirty || hasUnfinishedWork(drawing)) {
        const timeline = histories.get(drawing.id);
        checkpoints.set(drawing.id, { drawing, baseline: timeline.baseline, timeline });
      }
      persistRecovery();
    }

    function scheduleCheckpoint(id) {
      if (scheduled.has(id)) return;
      scheduled.add(id);
      queueMicrotask(() => {
        scheduled.delete(id);
        const drawing = current(id);
        if (!drawing) return;
        const previous = recovery;
        const mode = storage;
        checkpoint(drawing);
        if (previous !== recovery || mode !== storage) publish();
      });
    }

    function switchActive(id) {
      if (activeId !== null && activeId !== id) {
        const previous = current(activeId);
        if (previous.dirty || hasUnfinishedWork(previous) || checkpoints.has(activeId)) checkpoint(previous);
      }
      activeId = id;
    }

    function openDrawing(id, name, content, { dirty = false, revision = 0, baseline = content, work = initialWork(content) } = {}) {
      // Opening the saved drawing must not overwrite a closed, unsaved recovery revision.
      const recoveryEntry = checkpoints.get(id);
      if (recoveryEntry) {
        const copyId = nextId('drawing');
        checkpoints.delete(id);
        checkpoints.set(copyId, { ...recoveryEntry, drawing: freeze({ ...recoveryEntry.drawing, id: copyId }) });
        persistRecovery();
      }
      reserve(content);
      reserved.add(id);
      histories.set(id, { baseline, past: [], future: [] });
      const drawing = { id, name, content, work, dirty, revision };
      setDrawing(drawing);
      switchActive(id);
      if (dirty) checkpoint(drawing);
      publish();
      return success(id);
    }

    function switchTo(id) {
      if (id !== null && !current(id)) return failure('not-open', 'That drawing is no longer open. Open it from Recent.');
      if (id !== activeId) {
        switchActive(id);
        publish();
      }
      return success(id);
    }

    function openRecent(id) {
      const entry = archives.get(id);
      if (!entry) return failure('not-found', 'That drawing is not in Recent. Choose Open to locate the file.');
      if (entry !== archives.get(recent[0]?.id)) remember(id, entry);
      if (!current(id)) return openDrawing(id, entry.name, entry.content, { revision: entry.revision });
      switchActive(id);
      publish();
      return success(id);
    }

    function newDrawing(name) {
      const content = freeze(blank());
      return openDrawing(nextId('drawing'), drawingName(name) || `Drawing${++drawingCount}`, content, { baseline: null, dirty: true });
    }

    function updateWork(id, patch) {
      const drawing = current(id);
      if (!drawing) return false;
      const candidate = { ...drawing.work };
      let changed = false;
      for (const [key, value] of Object.entries(patch)) {
        if (value === drawing.work[key]) continue;
        const next = value === null || typeof value !== 'object' ? value : share(drawing.work[key], structuredClone(value));
        if (next === drawing.work[key]) continue;
        candidate[key] = next;
        changed = true;
      }
      if (!changed) return false;
      const next = { ...drawing, work: freeze(candidate) };
      setDrawing(next);
      if (hasUnfinishedWork(next) || (checkpoints.has(id) && hasUnfinishedWork(drawing))) scheduleCheckpoint(id);
      publish();
      return true;
    }

    function updatePreferences(patch) {
      const keys = Object.keys(patch);
      if (!keys.some(key => preferences[key] !== patch[key])) return false;
      preferences = freeze({ ...preferences, ...structuredClone(patch) });
      publish();
      return true;
    }

    function revise(drawing, content, timeline) {
      const work = normalizeWork(content, drawing.work);
      const next = { ...drawing, content, work: freeze(work), dirty: content !== timeline.baseline, revision: drawing.revision + 1 };
      setDrawing(next);
      checkpoint(next);
      publish();
    }

    function commit(id, label, changeContent) {
      const drawing = current(id);
      if (!drawing) return failure('not-open', 'That drawing is no longer open.');
      const draft = structuredClone(drawing.content);
      const replacement = changeContent(draft);
      const updated = record(replacement) && Object.hasOwn(replacement, 'units') ? replacement : draft;
      const issue = contentIssue(updated);
      if (issue) return failure('invalid-drawing', issue);
      const content = share(drawing.content, updated);
      if (content === drawing.content) return { ...success(id), changed: false };
      const timeline = histories.get(id);
      timeline.past.push({ label, content: drawing.content });
      timeline.future.length = 0;
      reserve(content);
      revise(drawing, freeze(content), timeline);
      return { ...success(id), changed: true };
    }

    function travel(id, backward) {
      const drawing = current(id);
      if (!drawing) return false;
      const timeline = histories.get(id);
      const from = backward ? timeline.past : timeline.future;
      const to = backward ? timeline.future : timeline.past;
      const revision = from.pop();
      if (!revision) return false;
      to.push({ label: revision.label, content: drawing.content });
      revise(drawing, revision.content, timeline);
      return true;
    }

    function history(id) {
      const timeline = histories.get(id);
      return { undo: timeline?.past.at(-1)?.label ?? null, redo: timeline?.future.at(-1)?.label ?? null };
    }

    function save(id, { name } = {}) {
      const drawing = current(id);
      if (!drawing) return failure('not-open', 'That drawing is no longer open.');
      const nextName = name === undefined ? drawing.name : drawingName(name).replace(/\.loom\.json$/i, '').trim();
      if (!nextName) return failure('invalid-name', 'Enter a drawing name before saving.');
      const text = `${JSON.stringify({ format: FORMAT, version: VERSION, units: 'mm', name: nextName, content: drawing.content }, null, 2)}\n`;
      const blob = new Blob([text], { type: 'application/json' });
      if (blob.size > MAX_FILE_BYTES) return failure('file-too-large', 'This drawing exceeds the 8 MB file limit. Reduce the geometry before saving.');
      histories.get(id).baseline = drawing.content;
      const saved = { ...drawing, name: nextName, dirty: false };
      setDrawing(saved);
      remember(id, { name: nextName, kind: 'saved', content: drawing.content, revision: drawing.revision });
      checkpoint(saved);
      publish();
      return { ...success(id), filename: `${portableName(nextName)}.loom.json`, text, blob };
    }

    async function openFile(file) {
      if (!file) return failure('cancelled', 'No file was selected.');
      if (!/\.loom\.json$/i.test(file.name)) return failure('unsupported-file', 'Choose a .loom.json drawing. Open DWG or DXF in native AutoCAD, then create a study drawing here.');
      if (file.size > MAX_FILE_BYTES) return failure('file-too-large', 'This drawing is over 8 MB. Choose a smaller .loom.json drawing.');
      let serialized;
      try { serialized = await file.text(); }
      catch { return failure('unreadable-file', 'The file could not be read. Check that it is available locally, then choose it again.'); }
      let fileData;
      try { fileData = JSON.parse(serialized); }
      catch { return failure('invalid-json', 'The file is not valid JSON. Choose an intact .loom.json saved by this study.'); }
      if (!record(fileData) || fileData.format !== FORMAT) return failure('unsupported-format', 'This is not a Loom drawing. Choose a .loom.json saved by this study.');
      if (fileData.version !== VERSION) return failure('unsupported-version', `This study opens version ${VERSION} drawings. The original file has not changed.`);
      const name = drawingName(fileData.name);
      if (!name || fileData.units !== 'mm') return failure('invalid-drawing', 'The drawing needs a name and millimetre (mm) units.');
      if (!withinDepth(fileData.content)) return failure('invalid-drawing', 'The drawing contains unsupported nested data. Choose an intact .loom.json drawing.');
      const issue = contentIssue(fileData.content);
      if (issue) return failure('invalid-drawing', issue);
      const id = nextId('drawing');
      const content = freeze(fileData.content);
      remember(id, { name, kind: 'saved', content, revision: 0 });
      return openDrawing(id, name, content);
    }

    function close(id, { discard = false, keepRecovery = false } = {}) {
      const drawing = current(id);
      if (!drawing) return failure('not-open', 'That drawing is already closed.');
      if (!discard && !keepRecovery) {
        if (drawing.dirty) return failure('unsaved', 'This drawing has unsaved edits.');
        if (hasUnfinishedWork(drawing)) return failure('pending', 'This drawing has an unfinished command or draft.');
      }
      if (keepRecovery) checkpoint(drawing);
      else if (checkpoints.delete(id)) persistRecovery();
      const remaining = { ...drawings };
      delete remaining[id];
      drawings = Object.freeze(remaining);
      histories.delete(id);
      if (activeId === id) activeId = recent.find(item => current(item.id))?.id ?? Object.keys(drawings).at(-1) ?? null;
      publish();
      return success(id);
    }

    function recover(id) {
      const entry = checkpoints.get(id);
      if (!entry) return failure('not-found', 'No recovery revision is available for that drawing.');
      const { drawing, baseline, timeline } = entry;
      if (current(id)) return switchTo(id);
      histories.set(id, timeline ?? { baseline, past: [], future: [] });
      setDrawing(drawing);
      switchActive(id);
      checkpoint(drawing);
      publish();
      return success(id);
    }

    for (const [id, name, fixture] of [ ['selvedge', 'Selvedge Notes', selvedge], ['meridian', 'Meridian Specimen', meridian] ]) {
      const content = freeze(fixture());
      reserve(content);
      reserved.add(id);
      remember(id, { name, content, kind: 'sample', revision: 0 });
    }
    loadRecovery();
    listRecovery();
    publish();

    return Object.freeze({
      snapshot: () => state,
      subscribe(callback) { listeners.add(callback); return () => listeners.delete(callback); },
      switchTo, updateWork, commit, undo: id => travel(id, true), redo: id => travel(id, false),
      updatePreferences, nextId, openRecent, newDrawing, save, openFile, close, recover, history,
    });
  }

  Loom.documents = Object.freeze({ create, project, bounds, hasUnfinishedWork, MAX_INSTANCES });
})();
