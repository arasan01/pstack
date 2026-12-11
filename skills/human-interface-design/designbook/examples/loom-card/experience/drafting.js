(() => {
  'use strict';

  const Loom = globalThis.Loom ??= {};
  const svgNS = 'http://www.w3.org/2000/svg';
  const arrayFields = ['columns', 'pitchX', 'rows', 'pitchY'];
  const labels = { columns: 'Columns', pitchX: 'Column spacing', rows: 'Rows', pitchY: 'Row spacing' };
  const snapModes = ['Endpoint', 'Midpoint', 'Center'];
  const maxCoordinate = 1000000;
  const aliases = {
    L: 'LINE', PL: 'PLINE', REC: 'RECTANG', RECTANGLE: 'RECTANG', C: 'CIRCLE',
    M: 'MOVE', CO: 'COPY', RO: 'ROTATE', O: 'OFFSET', E: 'ERASE', DEL: 'ERASE',
    DIMLINEAR: 'DIM', DTEXT: 'TEXT', LA: 'LAYER', B: 'BLOCK', I: 'INSERT',
    ARRAY: 'ARRAYRECT', AR: 'ARRAYRECT', P: 'PAN', Z: 'ZOOM', OS: 'OSNAP', DS: 'DSETTINGS',
    'ZOOM EXTENTS': 'EXTENTS', 'RECTANGULAR ARRAY': 'ARRAYRECT', 'BLOCK EDITOR': 'BEDIT',
    'LAYER PROPERTIES': 'LAYER', 'DRAFTING SETTINGS': 'DSETTINGS', 'EDIT SOURCE': 'BEDIT',
    'OBJECT SNAP': 'OSNAP', 'GRID SNAP': 'SNAP', 'ORTHO MODE': 'ORTHO',
  };
  const geometryTypes = { segment: 'Line', polyline: 'Polyline', circle: 'Circle', dimension: 'Dimension', text: 'Text', insert: 'Block Reference' };
  const bounded = (n, min, max) => Math.min(max, Math.max(min, n));
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const subtract = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  function dimensionOffset(a, b, point) {
    const [dx, dy] = subtract(b, a);
    const [px, py] = subtract(point, a);
    return (py * dx - px * dy) / (Math.hypot(dx, dy) || 1);
  }
  const round = n => Number(n.toFixed(4));
  const pointLabel = point => point.map(round).join(', ');
  const mm = n => `${round(n)} mm`;
  const number = value => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(String(value).trim()) ? Number(value) : NaN;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const lookup = (collection, id) => collection.find(item => item.id === id);
  const strokeCache = new WeakMap();

  const highestVertex = points => points.reduce((top, p, i) => p[1] > points[top][1] ? i : top, 0);

  function risePair(block) {
    if (block.riseConstraint) return block.riseConstraint;
    const { points } = block;
    const vertexIndex = highestVertex(points);
    const baseIndex = vertexIndex === 0 ? points.reduce((low, p, i) => p[1] < points[low][1] ? i : low, 0) : 0;
    const value = points[vertexIndex][1] - points[baseIndex][1];
    return value > 0 && value <= maxCoordinate ? { baseIndex, vertexIndex, value } : null;
  }

  function solveBlock(block, riseConstraint, position = block.points[block.vertex]) {
    const { vertex, points, closed } = block;
    let updated = points;
    const replace = (index, point) => {
      if (distance(updated[index], point) === 0) return;
      if (updated === points) updated = points.slice();
      updated[index] = point;
    };
    replace(vertex, position);
    if (riseConstraint) {
      const { baseIndex, vertexIndex, value } = riseConstraint;
      const baseY = updated[baseIndex][1];
      const y = baseY + value;
      if (!(value > 0 && value <= maxCoordinate && y > baseY && y <= maxCoordinate)) {
        return { message: 'Rise must be positive and keep the driven Y within drawing limits (1,000,000 mm).' };
      }
      replace(vertexIndex, [updated[vertexIndex][0], y]);
    }
    for (const index of [vertex, riseConstraint?.vertexIndex]) {
      if (index == null || updated[index] === points[index]) continue;
      const before = updated[index - 1] ?? (closed ? updated.at(-1) : null);
      const after = updated[index + 1] ?? (closed ? updated[0] : null);
      if (before && distance(updated[index], before) === 0 || after && distance(updated[index], after) === 0) {
        return { message: 'This edit would make a zero-length edge. Choose a different coordinate or Rise.' };
      }
    }
    return { points: updated };
  }

  const vertexRef = (item, vertexIndex) => item.blockId && !item.arrayId ? { entityId: item.sourceId, vertexIndex } : null;
  const riseRelation = ({ baseIndex, vertexIndex }) => `V${baseIndex + 1} → V${vertexIndex + 1} · Y only`;
  const isDriven = block => block.riseConstraint?.vertexIndex === block.vertex;

  function svg(tag, attributes, text) {
    const element = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    if (text != null) element.textContent = text;
    return element;
  }

  function edges(points, closed) {
    const pairs = [];
    for (let index = 1; index < points.length; index++) pairs.push([points[index - 1], points[index]]);
    if (closed) pairs.push([points.at(-1), points[0]]);
    return pairs;
  }

  function strokeData(item) {
    if (!strokeCache.has(item)) strokeCache.set(item, computeStrokes(item));
    return strokeCache.get(item);
  }

  function computeStrokes(item) {
    switch (item.type) {
      case 'segment': return { edges: [[item.a, item.b]] };
      case 'polyline': return { edges: edges(item.points, item.closed) };
      case 'circle': return { circle: item };
      case 'dimension': {
        const { a, b, offset } = item;
        const length = distance(a, b) || 1;
        const delta = [-(b[1] - a[1]) / length * offset, (b[0] - a[0]) / length * offset];
        const c = add(a, delta);
        const d = add(b, delta);
        const unit = [(d[0] - c[0]) / length, (d[1] - c[1]) / length];
        const tick = [unit[0] - unit[1], unit[0] + unit[1]];
        const [start, end] = item.extensionOrigins ?? [a, b];
        return {
          edges: [[start, c], [end, d], [c, d], [subtract(c, tick), add(c, tick)], [subtract(d, tick), add(d, tick)]],
          text: { at: midpoint(c, d), text: mm(distance(a, b)), height: 4, anchor: 'middle' },
        };
      }
      case 'text': return { text: item };
      default: return {};
    }
  }

  function distanceToEdge(point, a, b) {
    const [x, y] = subtract(b, a);
    const t = bounded(((point[0] - a[0]) * x + (point[1] - a[1]) * y) / (x * x + y * y || 1), 0, 1);
    return distance(point, [a[0] + x * t, a[1] + y * t]);
  }

  function strokeDistance(point, data) {
    if (data.circle) return Math.abs(distance(point, data.circle.center) - data.circle.radius);
    let nearest = Infinity;
    for (const [a, b] of data.edges ?? []) nearest = Math.min(nearest, distanceToEdge(point, a, b));
    return nearest;
  }

  function identity(item) {
    return { id: item.id, sourceId: item.sourceId, arrayId: item.arrayId, instanceId: item.instanceId, column: item.column, row: item.row, blockId: item.blockId };
  }

  function moveEntity(entity, transform) {
    switch (entity.type) {
      case 'segment': entity.a = transform(entity.a); entity.b = transform(entity.b); break;
      case 'polyline': entity.points = entity.points.map(transform); break;
      case 'circle': entity.center = transform(entity.center); break;
      case 'insert': entity.origin = transform(entity.origin); break;
      case 'dimension': entity.a = transform(entity.a); entity.b = transform(entity.b); break;
      case 'text': entity.at = transform(entity.at); break;
    }
  }

  function button(label, name, args = '', options = {}) {
    const { icon, pressed, title = label, key = name.toLowerCase(), disabled, blockId } = options;
    const graphic = icon ? `<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3"><path d="${icon}"/></svg>` : '';
    return `<button type="button" data-draft-command="${escape(name)}" data-args="${escape(args)}"${blockId ? ` data-block-id="${escape(blockId)}"` : ''} data-focus-key="${escape(key)}" title="${escape(title)}"${pressed == null ? '' : ` aria-pressed="${pressed}"`}${disabled ? ' disabled' : ''}>${graphic}<span>${escape(label)}</span></button>`;
  }

  const icons = {
    LINE: 'M3 16 17 4M2 17h2m12-14h2', PLINE: 'M2 15 7 7l5 4 6-7', CIRCLE: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM9 10h2m-1-1v2',
    RECTANG: 'M3 4h14v12H3z', MOVE: 'M10 2v16M2 10h16M8 4l2-2 2 2M16 8l2 2-2 2M8 16l2 2 2-2M4 8l-2 2 2 2',
    COPY: 'M3 4h10v10H3zM7 15v2h10V7h-3', ROTATE: 'M16 7a6 6 0 1 0 1 5m-1-9v4h-4', OFFSET: 'M2 13h5l8-8M4 17h5l8-8',
    ERASE: 'M3 10l8-8 6 6-8 8H8zM7 6l6 6m-4 4h9', ARRAYRECT: 'M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z',
    LAYER: 'M2 7l8-4 8 4-8 4zm0 3 8 4 8-4m-16 3 8 4 8-4', DIM: 'M3 3v14M17 3v14M2 8h16M2 10l3-4m10 4 3-4M8 6h4',
    TEXT: 'M4 5V3h12v2m-6-2v14m-3 0h6', INSERT: 'M3 5h10v10H3zM13 10h5m-2-2 2 2-2 2', BEDIT: 'M3 4h12v12H3zM8 13l8-8 2 2-8 8H8z',
    PAN: 'M6 11V6a1 1 0 0 1 2 0v4-7a1 1 0 0 1 2 0v7-6a1 1 0 0 1 2 0v6-4a1 1 0 0 1 2 0v4l1-1a1 1 0 0 1 2 1l-2 5-2 3H8l-4-6a1 1 0 0 1 2-1z',
    EXTENTS: 'M1 6V1h5m8 0h5v5m0 8v5h-5m-8 0H1v-5M6 6h8v8H6z', ZOOM: 'M13 13l5 5M14 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM5 8h6M8 5v6',
  };
  const tool = (label, name, opts = {}) => button(label, name, opts.args, { icon: icons[name], ...opts });
  const group = (name, body) => `<div class="loom-ribbon-group"><div class="loom-ribbon-tools">${body}</div><div class="loom-ribbon-caption">${name}</div></div>`;
  const field = (name, key, mode = 'decimal') => `<label class="loom-draft-field"><span>${escape(name)}</span><input type="text" inputmode="${mode}" autocomplete="off" spellcheck="false" data-draft-field="${key}" data-focus-key="${key}"></label>`;
  const props = (label, value) => `<dt>${escape(label)}</dt><dd>${escape(value)}</dd>`;

  function mount(root, { store, command, focus }) {
    const ribbon = root.querySelector('[data-drafting-ribbon]');
    const properties = root.querySelector('[data-drafting-properties]');
    const status = root.querySelector('[data-drafting-status]');
    const viewport = root.querySelector('[data-drafting-viewport]');
    viewport.classList.add('loom-model-viewport');
    viewport.innerHTML = `<div class="loom-model-labels">[Top] [2D Wireframe]</div>
      <div class="loom-model-nav" aria-label="View navigation">
        <div class="loom-top-cube" aria-hidden="true">TOP</div>
        ${tool('Pan', 'PAN', { key: 'viewport-pan', title: 'Pan (P, middle drag, or arrows after activation)' })}
        ${tool('Zoom in', 'ZOOM', { args: '+', key: 'zoom-in' })}
        ${tool('Zoom out', 'ZOOM', { args: '-', key: 'zoom-out', icon: 'M13 13l5 5M14 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM5 8h6' })}
        ${tool('Zoom Extents', 'EXTENTS', { title: 'Zoom Extents (Z E)' })}
      </div><div class="loom-model-prompt" aria-live="polite" hidden></div><output class="loom-model-coordinates" aria-live="off">0, 0 mm</output>`;
    const canvas = svg('svg', {
      class: 'loom-model-canvas', tabindex: 0, 'data-focus-key': 'model-canvas', role: 'application',
      'aria-label': 'Drafting viewport. Arrows cycle visible strokes; Enter selects. Shift+arrows pan. Plus and minus zoom; Home fits.',
      width: '100%', height: '100%',
    });
    canvas.style.touchAction = 'none';
    viewport.prepend(canvas);
    const grid = svg('g', { 'pointer-events': 'none' });
    const geometry = svg('g', { 'pointer-events': 'visiblePainted' });
    const overlay = svg('g', { 'pointer-events': 'none' });
    canvas.append(grid, geometry, overlay);
    const nav = viewport.querySelector('.loom-model-nav');
    const promptView = viewport.querySelector('.loom-model-prompt');
    const coordinates = viewport.querySelector('.loom-model-coordinates');
    const htmlCache = new WeakMap();
    const listeners = new AbortController();
    let cachedContent, modelScene, blockDraft, blockScene, frame;
    let drag, hover, keyboardId, lastSceneDocument;

    function active() {
      const { drawings, activeId } = store.snapshot();
      return drawings[activeId];
    }

    function work(doc, patch) {
      store.updateWork(doc.id, patch);
    }

    function draft(doc, patch, rest = {}) {
      work(doc, { ...rest, draft: { ...doc.work.draft, ...patch } });
    }

    function log(doc, message, patch = {}) {
      work(doc, { ...patch, commandHistory: [...active().work.commandHistory.slice(-99), message] });
    }

    function pending(doc, info, message = info.prompt, patch = {}) {
      log(doc, message, { ...patch, pending: info });
    }

    function show(slot, markup) {
      if (htmlCache.get(slot) === markup) return;
      const previous = document.activeElement;
      const key = slot.contains(previous) && previous.dataset.focusKey;
      const start = key && previous.selectionStart;
      const end = key && previous.selectionEnd;
      const scroll = slot.scrollLeft;
      htmlCache.set(slot, markup);
      slot.innerHTML = markup;
      if (key) {
        const next = slot.querySelector(`[data-focus-key="${CSS.escape(key)}"]`);
        if (next) {
          next.focus({ preventScroll: true });
          if (start != null && typeof next.setSelectionRange === 'function') next.setSelectionRange(start, end);
        }
      }
      slot.scrollLeft = scroll;
    }

    function context(doc) {
      const edit = doc.work.workspace === 'block' ? doc.work.draft.block : null;
      if (edit) {
        if (edit.points !== blockDraft?.points || edit.id !== blockDraft.id) {
          blockDraft = edit;
          blockScene = [{ id: edit.id, sourceId: edit.id, type: 'polyline', points: edit.points, closed: edit.closed, color: '#79d2d4' }];
        }
        return blockScene;
      }
      if (doc.content !== cachedContent) {
        cachedContent = doc.content;
        modelScene = Loom.documents.project(doc.content);
      }
      return modelScene;
    }

    function selected(doc) {
      const selection = doc.work.selection;
      if (!selection || doc.work.workspace === 'block') return {};
      const array = lookup(doc.content.arrays, selection.arrayId);
      const entity = lookup(doc.content.entities, selection.sourceId);
      const item = context(doc).find(candidate => candidate.id === selection.id)
        ?? context(doc).find(candidate => array ? candidate.arrayId === array.id : candidate.sourceId === entity?.id);
      return item ? { selection, array, entity, item, layer: lookup(doc.content.layers, item.layerId) } : {};
    }

    function activeLayer(doc) {
      return lookup(doc.content.layers, doc.work.currentLayerId) ?? doc.content.layers[0];
    }

    function camera(doc) {
      return doc.work.camera[doc.work.workspace];
    }

    function setCamera(doc, next) {
      const pose = { ...next, x: bounded(next.x, -3000000, 3000000), y: bounded(next.y, -3000000, 3000000) };
      work(doc, { camera: { ...doc.work.camera, [doc.work.workspace]: pose } });
    }

    function view(pose) {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width || 1;
      const height = rect.height || 1;
      const scale = Math.min(width / 342, height / 250) * pose.zoom;
      return {
        width, height, scale, rect,
        screen: ([x, y]) => [width / 2 + (x - pose.x) * scale, height / 2 - (y - pose.y) * scale],
        world: ([x, y]) => [(x - width / 2) / scale + pose.x, (height / 2 - y) / scale + pose.y],
      };
    }

    function zoom(doc, factor, point) {
      const pose = camera(doc);
      const viewBox = view(pose);
      const at = point ?? [viewBox.width / 2, viewBox.height / 2];
      const anchor = viewBox.world(at);
      const next = { ...pose, zoom: bounded(pose.zoom * factor, 0.025, 100) };
      const offset = subtract(anchor, view(next).world(at));
      next.x += offset[0];
      next.y += offset[1];
      setCamera(doc, next);
    }

    function extents(doc) {
      const bounds = Loom.documents.bounds(context(doc));
      if (!bounds) { log(doc, 'Zoom Extents: no visible geometry. Turn on a layer or draw an object.'); return; }
      const { minX, minY, maxX, maxY } = bounds;
      const v = view({ x: 0, y: 0, zoom: 1 });
      setCamera(doc, {
        x: (minX + maxX) / 2, y: (minY + maxY) / 2,
        zoom: bounded(Math.min(v.width * 0.82 / Math.max(maxX - minX, 1), v.height * 0.79 / Math.max(maxY - minY, 1)) / v.scale, 0.025, 100),
      });
    }

    function screenLine(v, a, b) {
      const [x1, y1] = v.screen(a);
      const [x2, y2] = v.screen(b);
      return `M${x1},${y1}L${x2},${y2}`;
    }

    function drawGrid(v, settings) {
      const low = v.world([0, v.height]);
      const high = v.world([v.width, 0]);
      const step = 10 ** Math.ceil(Math.log10(8 / v.scale));
      const paths = ['', ''];
      if (settings.grid) {
        for (let i = Math.ceil(low[0] / step); i <= Math.floor(high[0] / step); i++) {
          paths[Number(i % 5 === 0)] += screenLine(v, [i * step, low[1]], [i * step, high[1]]);
        }
        for (let i = Math.ceil(low[1] / step); i <= Math.floor(high[1] / step); i++) {
          paths[Number(i % 5 === 0)] += screenLine(v, [low[0], i * step], [high[0], i * step]);
        }
      }
      const ux = 20;
      const uy = v.height - 30;
      grid.replaceChildren(
        svg('path', { d: paths[0], fill: 'none', stroke: '#28333f', 'stroke-width': 0.6 }),
        svg('path', { d: paths[1], fill: 'none', stroke: '#384455', 'stroke-width': 0.8 }),
        svg('path', { d: `M${ux},${uy - 31}V${uy}H${ux + 31}`, fill: 'none', stroke: '#cad3dc', 'stroke-width': 1 }),
        svg('text', { x: ux + 34, y: uy + 4, fill: '#cad3dc', 'font-size': 10 }, 'X'),
        svg('text', { x: ux - 3, y: uy - 34, fill: '#cad3dc', 'font-size': 10 }, 'Y'),
      );
    }

    function drawItem(v, item, data, selectedStroke, candidate) {
      const color = selectedStroke ? '#58bbff' : item.color;
      const stroke = candidate ? '#f4d68b' : color;
      const style = { fill: 'none', stroke, opacity: item.locked ? 0.55 : 1, 'stroke-width': selectedStroke || candidate ? 2 : 1.25, 'stroke-linejoin': 'round' };
      const attrs = { 'data-source-id': item.sourceId, 'data-stroke-id': item.id };
      if (item.arrayId) Object.assign(attrs, { 'data-array-id': item.arrayId, 'data-column': item.column, 'data-row': item.row, 'data-instance-id': item.instanceId });
      const group = svg('g', attrs);
      if (data.edges) group.append(svg('path', { ...style, d: data.edges.map(([a, b]) => screenLine(v, a, b)).join('') }));
      if (data.circle) {
        const [cx, cy] = v.screen(data.circle.center);
        group.append(svg('circle', { ...style, cx, cy, r: data.circle.radius * v.scale }));
      }
      if (data.text) {
        const [x, y] = v.screen(data.text.at);
        group.append(svg('text', { x, y: y - (item.type === 'dimension' ? 4 : 0), fill: stroke, 'font-size': Math.max(6, data.text.height * v.scale), 'text-anchor': data.text.anchor ?? 'start', 'font-family': 'monospace' }, data.text.text));
      }
      return group;
    }

    function thumbnail(content) {
      const scene = Loom.documents.project(content);
      const bounds = Loom.documents.bounds(scene);
      const preview = svg('svg', { viewBox: '0 0 320 216', 'aria-hidden': 'true' });
      if (!bounds) return preview;
      const { minX, minY, maxX, maxY } = bounds;
      const scale = Math.min(282 / Math.max(maxX - minX, 1), 180 / Math.max(maxY - minY, 1));
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const view = { scale, screen: ([x, y]) => [160 + (x - cx) * scale, 108 - (y - cy) * scale] };
      for (const item of scene) {
        const group = drawItem(view, item, strokeData(item));
        preview.append(...group.childNodes);
      }
      return preview;
    }

    function drawOverlay(doc, v) {
      overlay.replaceChildren();
      const edit = doc.work.workspace === 'block' && doc.work.draft.block;
      if (edit) {
        const points = drag?.grip?.preview ?? edit.points;
        if (points !== edit.points) overlay.append(svg('path', {
          d: edges(points, edit.closed).map(([a, b]) => screenLine(v, a, b)).join(''),
          stroke: '#ffd486', 'stroke-dasharray': '4 3', fill: 'none',
        }));
        const rise = edit.riseConstraint;
        if (rise) {
          const [baseX, baseY] = v.screen(points[rise.baseIndex]);
          const [tipX, tipY] = v.screen(points[rise.vertexIndex]);
          const x = Math.max(baseX, tipX) + 15;
          overlay.append(svg('path', {
            d: `M${baseX},${baseY}H${x}V${tipY}H${tipX}`,
            stroke: '#ffd486', 'stroke-dasharray': '3 3', fill: 'none',
          }), svg('text', { x: x + 5, y: (baseY + tipY) / 2 + 4, fill: '#ffd486', 'font-size': 11 }, `Rise ${rise.value} mm`));
        }
        points.forEach((position, index) => {
          const [x, y] = v.screen(position);
          overlay.append(svg('rect', {
            x: x - 4, y: y - 4, width: 8, height: 8, fill: edit.vertex === index ? '#ffd486' : '#379ce5',
            stroke: '#caddea', 'stroke-width': 1, 'data-vertex': index + 1,
          }));
        });
      }
      const p = doc.work.pending;
      if (hover) {
        const [x, y] = hover.local;
        overlay.append(svg('path', { d: `M${x-23},${y}h19m8,0h19M${x},${y-23}v19m0,8v19M${x-3},${y-3}h6v6h-6Z`, stroke: '#c8d8e5', 'stroke-width': 1, fill: 'none' }));
        if (hover.snap) {
          const [sx, sy] = v.screen(hover.snap.point);
          overlay.append(svg('rect', { x: sx - 5, y: sy - 5, width: 10, height: 10, fill: 'none', stroke: '#9dd864', 'stroke-width': 2 }),
            svg('text', { x: sx + 9, y: sy - 9, fill: '#bfe89a', 'font-size': 11 }, hover.snap.kind));
        }
        if (p?.points?.length && hover.point && ['LINE', 'PLINE', 'RECTANG', 'CIRCLE', 'DIM', 'MOVE', 'COPY'].includes(p.command)) {
          const fixed = p.points.at(-1);
          const tip = hover.point;
          const style = { fill: 'none', stroke: '#e7eaf0', 'stroke-dasharray': '4 3', 'stroke-width': 1 };
          if (p.command === 'CIRCLE') {
            const [cx, cy] = v.screen(fixed);
            overlay.append(svg('circle', { ...style, cx, cy, r: distance(fixed, tip) * v.scale }));
          } else if (p.command === 'RECTANG') {
            const corners = [fixed, [tip[0], fixed[1]], tip, [fixed[0], tip[1]]];
            overlay.append(svg('path', { ...style, d: edges(corners, true).map(([a, b]) => screenLine(v, a, b)).join('') }));
          } else if (p.command === 'DIM' && p.stage === 'place') {
            const a = p.points[0];
            const mark = { type: 'dimension', a, b: fixed, offset: dimensionOffset(a, fixed, tip) };
            const geometry = computeStrokes(mark);
            overlay.append(svg('path', { ...style, d: geometry.edges.map(([a, b]) => screenLine(v, a, b)).join('') }));
          } else {
            overlay.append(svg('path', { ...style, d: screenLine(v, fixed, tip) }));
          }
        }
      }
      if (p?.command === 'PLINE' && p.points.length > 1) {
        overlay.append(svg('path', { d: edges(p.points, false).map(([a, b]) => screenLine(v, a, b)).join(''), stroke: '#d3e1eb', fill: 'none' }));
      }
    }

    function drawCanvas(doc, pose = camera(doc)) {
      const v = view(pose);
      if (v.width <= 1 || v.height <= 1) return;
      const settings = store.snapshot().preferences;
      const scene = context(doc);
      const selection = doc.work.workspace === 'model' && doc.work.selection;
      const focusStroke = document.activeElement === canvas ? keyboardId : null;
      if (!frame || frame.scene !== scene || frame.selection !== selection || frame.focusStroke !== focusStroke ||
          frame.pose !== pose || frame.width !== v.width || frame.height !== v.height || frame.grid !== settings.grid) {
        canvas.setAttribute('viewBox', `0 0 ${v.width} ${v.height}`);
        canvas.dataset.camera = `${pose.x} ${pose.y} ${pose.zoom}`;
        drawGrid(v, settings);
        geometry.replaceChildren(...scene.map(item => drawItem(v, item, strokeData(item),
          selection && (selection.arrayId ? selection.arrayId === item.arrayId : selection.sourceId === item.sourceId),
          item.id === focusStroke)));
        frame = { scene, selection, focusStroke, pose, width: v.width, height: v.height, grid: settings.grid };
      }
      drawOverlay(doc, v);
    }

    function description(item) {
      if (item.arrayId) return `Array item · Column ${item.column}, Row ${item.row}`;
      if (item.blockId) return `Block reference · ${lookup(active().content.blocks, item.blockId)?.name ?? item.blockId}`;
      return `${geometryTypes[item.type]}${item.type === 'text' ? ` · ${item.text}` : ''}`;
    }

    function repeatRibbon(array) {
      const cells = (axis, count, pitch) => group(axis,
        field(axis, `array-${count}`, 'numeric') +
        field(axis === 'Columns' ? 'Between (columns, mm)' : 'Between (rows, mm)', `array-${pitch}`) +
        `<div class="loom-array-total">Total <strong>${mm((array[count] - 1) * array[pitch])}</strong></div>`);
      return cells('Columns', 'columns', 'pitchX') + cells('Rows', 'rows', 'pitchY') +
        group('Associative Array', `<output>${array.columns * array.rows} items · ${array.columns} × ${array.rows}</output>` +
          button('Apply', 'APPLYARRAY') + button('Close Array', 'CLOSEARRAY'));
    }

    function parametricRibbon(doc, { item, entity }) {
      const block = item?.blockId && lookup(doc.content.blocks, item.blockId);
      const pair = block && risePair(block);
      if (!pair) return group('Driving Constraints',
        `<span class="loom-rise-note">${block ? 'This block has no eligible vertical rise.' : 'Select a block reference or an array item to work on its definition.'}</span>`);
      const rise = block.riseConstraint;
      return group('Driving Constraints', `<span class="loom-rise-note">${escape(block.name)} · ${rise ? `${rise.value} mm` : 'Rise not set'}</span>` +
        button(rise ? 'Edit Rise' : 'Set Rise', 'RISE')) +
        group('Reference Dimension', entity?.type === 'insert'
          ? button('Place Rise Dimension', 'DIMRISE', '', { title: 'Measure this reference without driving it' })
          : '<span class="loom-rise-note">Select a standalone insert to place its measured rise.</span>');
    }

    function drawRibbon(doc, target) {
      const d = doc.work.draft;
      if (doc.work.workspace === 'block' && d.block) {
        const { points, vertex } = d.block;
        const rise = d.block.riseConstraint;
        const pair = risePair(d.block);
        const constraint = rise
          ? field('Rise (mm)', 'block-rise') + button('Preview Rise', 'PREVIEWRISE') + button('Remove Rise', 'REMOVERISE')
          : pair ? button('Add Rise', 'SETRISE') : '<span class="loom-rise-note">No eligible vertical rise.</span>';
        return group('Block Definition', `<span class="loom-block-name">${escape(d.block.name)}</span>
          <label>Vertex <select data-draft-select="vertex" data-focus-key="block-vertex">${points.map((_, i) => `<option value="${i + 1}"${i === vertex ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>`) +
          group('Vertex coordinates', field('X (mm)', 'block-x') + field(isDriven(d.block) ? 'Y (mm) · Locked by Rise' : 'Y (mm)', 'block-y') + button('Apply Vertex', 'APPLYVERTEX')) +
          group('Driving Parameter · Rise', constraint + (pair ? `<span class="loom-rise-note">${riseRelation(pair)}${rise ? ` · ${rise.value} mm in draft` : ''}</span>` : '') +
            (d.block.error ? `<output class="loom-rise-note" role="status">${escape(d.block.error.message)}</output>` : '')) +
          group('Close', button('Save Changes', 'BSAVE') + button('Close Block Editor', 'BCLOSE'));
      }
      const tab = d.ribbon ?? (target.array ? 'Array' : 'Home');
      const list = entries => entries.map(([label, name, title]) => tool(label, name, { title })).join('');
      switch (tab.toUpperCase()) {
        case 'ARRAY': return target.array ? repeatRibbon(target.array) : group('Array', button('Select associative array', 'ARRAYEDIT'));
        case 'PARAMETRIC': return parametricRibbon(doc, target);
        case 'INSERT':
          return group('Block', list([['Insert', 'INSERT', 'Insert a named block (I)'], ['Create Block', 'BLOCK', 'Define a block from a line or polyline (B)'], ['Block Editor', 'BEDIT', 'Edit a shared definition (BEDIT)']]));
        case 'ANNOTATE':
          return group('Dimensions', list([['Dimension', 'DIM', 'Dimension a selected line or two picked endpoints (DIM)']])) +
            group('Text', list([['Single Line Text', 'TEXT', 'Place single-line text (TEXT)']]));
        case 'VIEW':
          return group('Navigate', list([['Pan', 'PAN'], ['Zoom Extents', 'EXTENTS']])) +
            group('Palettes', button('Properties', 'PROPERTIES', '', { pressed: propertiesOpen(d) }));
        case 'MANAGE':
          return group('Standards & drawing settings', button('Drafting Settings', 'DSETTINGS') +
            unavailable('CAD Standards and Action Recorder', 'This local drawing has no DWS file or macro runtime.', 'AutoCAD for Windows: Manage > CAD Standards / Action Recorder.'));
        default:
          return group('Draw', list([['Line', 'LINE', 'Line (L)'], ['Polyline', 'PLINE', 'Polyline (PL)'], ['Circle', 'CIRCLE', 'Circle (C)'], ['Rectangle', 'RECTANG', 'Rectangle (REC)']])) +
            group('Modify', list([['Move', 'MOVE', 'Move (M)'], ['Copy', 'COPY', 'Copy (CO)'], ['Rotate', 'ROTATE', 'Rotate (RO)'], ['Offset', 'OFFSET', 'Offset a line (O)'], ['Erase', 'ERASE', 'Erase (E / Delete)'], ['Rectangular Array', 'ARRAYRECT', 'Create an associative rectangular array from a block reference']])) +
            group('Annotation', list([['Text', 'TEXT'], ['Dimension', 'DIM']])) +
            group('Layers', tool('Layer Properties', 'LAYER') + layerSelect(doc, 'current', activeLayer(doc)?.id)) +
            group('Block', tool('Insert', 'INSERT') + tool('Block Editor', 'BEDIT')) +
            group('Properties', button('Properties', 'PROPERTIES', '', { pressed: propertiesOpen(d) }));
      }
    }

    function unavailable(title, reason, route) {
      return `<details class="loom-native-boundary"><summary>${escape(title)}</summary><p>${escape(reason)} ${escape(route)}</p></details>`;
    }

    function layerSelect(doc, operation, id) {
      return `<label class="loom-draft-layer"><span>${operation === 'current' ? 'Current layer' : 'Object layer'}</span>
        <select data-draft-select="layer-${operation}" data-focus-key="layer-${operation}">
        ${doc.content.layers.map(layer => `<option value="${escape(layer.id)}"${layer.id === id ? ' selected' : ''}>${escape(layer.name)}</option>`).join('')}</select></label>`;
    }

    function blockChooser(doc, purpose) {
      const options = doc.content.blocks;
      if (!options.length) return `<p>No named blocks. Select a line or polyline and use Create Block.</p>${button('Back', 'CLOSEPANEL')}`;
      const title = purpose === 'BEDIT' ? 'Edit Block Definition' : 'Insert Block';
      return `<div class="loom-draft-palette"><h3>${title}</h3><ul class="loom-block-list">${options.map(block =>
        `<li>${button(block.name, purpose, '', { key: `${purpose.toLowerCase()}-${block.id}`, blockId: block.id })}</li>`).join('')}</ul>${button('Cancel', 'CLOSEPANEL')}</div>`;
    }

    function layerPalette(doc) {
      const layerButton = (label, value, key) => button(label, 'LAYER', value, { key });
      return `<div class="loom-draft-palette"><h3>Layer Properties Manager</h3>
        <table><thead><tr><th scope="col">Layer</th><th scope="col">On</th><th scope="col">Lock</th></tr></thead><tbody>
        ${doc.content.layers.map(layer => `<tr><th scope="row">
          <i aria-hidden="true" style="background:${escape(/^#[a-f\\d]{3,8}$/i.test(layer.color) ? layer.color : '#cad3dc')}"></i>${escape(layer.name)}${layer.id === activeLayer(doc)?.id ? ' ✓' : ''}
          </th><td>${layerButton(layer.visible ? 'On' : 'Off', `VISIBILITY ${layer.id}`, `visibility-${layer.id}`)}</td>
          <td>${layerButton(layer.locked ? 'Locked' : 'Unlocked', `LOCK ${layer.id}`, `lock-${layer.id}`)}</td></tr>`).join('')}
        </tbody></table>${field('New layer name', 'layer-name', 'text')}
        ${button('New Layer', 'MAKELAYER')} ${button('Close', 'CLOSEPANEL')}</div>`;
    }

    function settingsPalette(doc) {
      const prefs = store.snapshot().preferences;
      const modes = prefs.snapModes ?? snapModes;
      const statusButton = (label, name, value, params = '') => button(label, name, params, { pressed: value, key: `settings-${name.toLowerCase()}-${params}` });
      return `<div class="loom-draft-palette"><h3>Drafting Settings</h3><fieldset><legend>Snap and Grid</legend>
        ${statusButton('Grid display', 'GRID', prefs.grid)}
        ${statusButton('Grid snap', 'SNAP', prefs.snap)}
        ${field('Snap spacing (mm)', 'snap-spacing')}
        ${button('Set Spacing', 'APPLYSNAP')}
        ${statusButton('Ortho mode', 'ORTHO', prefs.ortho)}
        </fieldset><fieldset><legend>Object Snap</legend>${statusButton('Object Snap', 'OSNAP', prefs.osnap)}
        ${snapModes.map(mode => statusButton(mode, 'OSMODE', modes.includes(mode), mode)).join('')}
        </fieldset>${button('Close', 'CLOSEPANEL')}</div>`;
    }

    function propertyBody(doc, { item, selection, entity, array, layer }) {
      const panel = doc.work.draft.panel;
      switch (panel) {
        case 'BEDIT':
        case 'INSERT': return blockChooser(doc, panel);
        case 'BLOCK': return `<div class="loom-draft-palette"><h3>Block Definition</h3>${field('Name', 'block-name', 'text')}${button('Create Block', 'MAKEBLOCK')}${button('Cancel', 'CLOSEPANEL')}</div>`;
        case 'LAYER': return layerPalette(doc);
        case 'DSETTINGS': return settingsPalette(doc);
        case 'BCLOSE':
          return `<div class="loom-draft-palette"><h3>Unsaved Block Definition</h3><p>Save changes to ${escape(doc.work.draft.block.name)}?</p>${button('Save Changes', 'BSAVE')}${button('Discard Changes', 'DISCARD CHANGES')}${button('Continue Editing', 'CLOSEPANEL')}</div>`;
        case 'LIMITS': return `<div class="loom-draft-palette"><h3>Native AutoCAD workflows</h3>
          ${unavailable('External References and Sheet Set Manager', 'The local study reads self-contained .loom.json drawings, not DWG, DGN or a sheet set.', 'AutoCAD: Insert > Reference or View > Palettes > Sheet Set Manager.')}
          ${unavailable('3D modeling and other visual styles', 'This study stores 2D drafting geometry and has no solid modeler.', 'AutoCAD: switch workspace to 3D Modeling; choose a visual style from the viewport controls.')}
          ${button('Close', 'CLOSEPANEL')}</div>`;
      }
      if (doc.work.workspace === 'block') {
        const block = doc.work.draft.block;
        const point = block.points[block.vertex];
        const refs = doc.content.entities.filter(obj => obj.blockId === block.id).length
          + doc.content.arrays.filter(obj => obj.blockId === block.id).reduce((count, array) => count + array.columns * array.rows, 0);
        return `<div class="loom-draft-palette"><h3>Block Definition</h3><dl>
          ${props('Name', block.name)}${props('Model references', refs)}${props('Selected vertex', block.vertex + 1)}${props('Position in draft', pointLabel(point) + ' mm')}
          ${block.riseConstraint ? props('Driving parameter', `Rise · ${block.riseConstraint.value} mm`) + props('Locked coordinate', `Vertex ${block.riseConstraint.vertexIndex + 1} Y`) : ''}
          ${props('Model', 'Unchanged until Save Changes')}</dl></div>`;
      }
      if (doc.work.draft.properties === false) return '';
      if (!item) return `<div class="loom-draft-palette"><h3>Properties</h3><p>No selection</p><dl>${props('Units', 'Millimeters')}${props('Current layer', activeLayer(doc)?.name)}</dl>
        ${button('Select visible objects', 'CYCLE', 'next')}${button('Native workflows', 'LIMITS')}</div>`;
      let body = props('Layer', layer?.name) + props('Status', layer?.locked ? 'Locked' : 'Editable');
      if (array) {
        body += props('Selected item', `Column ${selection.column}, Row ${selection.row}`) +
          props('Definition', lookup(doc.content.blocks, array.blockId)?.name) +
          props('Columns × Rows', `${array.columns} × ${array.rows}`) + props('Items', array.columns * array.rows) +
          props('Column spacing', mm(array.pitchX)) + props('Column total', mm((array.columns - 1) * array.pitchX)) +
          props('Row spacing', mm(array.pitchY)) + props('Row total', mm((array.rows - 1) * array.pitchY));
        if (array.columns < 2) body += props('Pitch dimension', 'Two columns are needed to measure a spacing.');
      } else if (entity.type === 'segment') {
        body += props('Start', pointLabel(item.a)) + props('End', pointLabel(item.b)) + props('Length', mm(distance(item.a, item.b)));
      } else if (entity.type === 'circle') {
        body += props('Center', pointLabel(item.center)) + props('Radius', mm(item.radius));
      } else if (entity.type === 'insert') {
        body += props('Definition', lookup(doc.content.blocks, item.blockId)?.name) + props('Insertion point', pointLabel(item.origin));
      } else if (entity.type === 'polyline') {
        body += props('Vertices', item.points.length) + props('Closed', item.closed ? 'Yes' : 'No');
      } else if (entity.type === 'dimension') {
        body += props(entity.columnPitchOf ? 'Column pitch' : entity.axis === 'y' ? 'Vertical measurement' : 'Measured length', mm(distance(item.a, item.b))) +
          props('Associative', entity.columnPitchOf || entity.refs?.some(Boolean) ? 'Yes' : 'No') +
          props('Role', entity.columnPitchOf ? 'Measures the first two array columns · does not drive geometry' : 'Reference only · does not drive geometry');
      } else if (entity.type === 'text') {
        body += props('Text', item.text) + props('Height', mm(item.height));
      }
      return `<div class="loom-draft-palette"><h3>Properties</h3><h4>${array ? 'Rectangular Array' : geometryTypes[entity.type]}</h4><dl>${body}</dl>
        ${layer?.locked ? '' : layerSelect(doc, 'object', item.layerId)}
        ${array ? button('Edit Array', 'ARRAYEDIT', '', { disabled: layer?.locked }) : ''}${item.blockId ? button('Open Definition', 'BEDIT', '', { key: 'open-definition', blockId: item.blockId }) : ''}</div>`;
    }

    function syncFields(doc, target) {
      const data = doc.work.draft;
      const edit = data.block;
      for (const input of root.querySelectorAll('[data-draft-field]')) {
        const key = input.dataset.draftField;
        let value = data.fields?.[key] ?? (key === 'snap-spacing' ? store.snapshot().preferences.snapSpacing ?? 5 : '');
        let error = '';
        input.readOnly = Boolean(key.startsWith('array-') && target.layer?.locked);
        if (key.startsWith('array-') && target.array) {
          const field = key.slice(6);
          const arrayDraft = data.array?.id === target.array.id ? data.array : null;
          value = arrayDraft?.raw[field] ?? target.array[field];
          error = arrayDraft?.error?.field === field ? arrayDraft.error.message : '';
        }
        if (key.startsWith('block-') && key !== 'block-name' && edit) {
          const axis = key.slice(6);
          input.readOnly = axis === 'y' && isDriven(edit);
          value = axis === 'rise' ? edit.raw.rise ?? edit.riseConstraint.value
            : input.readOnly ? edit.points[edit.vertex][1] : edit.raw[axis] ?? edit.points[edit.vertex][axis === 'x' ? 0 : 1];
          error = edit.error?.field === key ? edit.error.message : '';
        }
        if (input.value !== String(value)) input.value = value;
        input.setCustomValidity(error);
        if (error) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      }
    }

    function render() {
      const doc = active();
      if (!doc || doc.work.workspace === 'paper') {
        lastSceneDocument = null;
        hover = drag = null;
        return;
      }
      const sceneKey = `${doc.id}:${doc.work.workspace}`;
      if (sceneKey !== lastSceneDocument) {
        lastSceneDocument = sceneKey;
        hover = drag = null;
        keyboardId = doc.work.selection?.id ?? null;
      }
      const target = selected(doc);
      const prefs = store.snapshot().preferences;
      show(ribbon, drawRibbon(doc, target));
      const body = propertyBody(doc, target);
      show(properties, body);
      show(status, `<span class="loom-draft-mode">${doc.work.workspace === 'block' ? 'BLOCK EDITOR' : 'MODEL'}</span>` +
        button('Grid', 'GRID', '', { pressed: prefs.grid, title: 'Grid display (F7)' }) +
        button('Snap', 'SNAP', '', { pressed: prefs.snap, title: 'Grid snap (F9)' }) +
        button('Ortho', 'ORTHO', '', { pressed: prefs.ortho, title: 'Ortho mode (F8)' }) +
        button('Object Snap', 'OSNAP', '', { pressed: prefs.osnap, title: 'Object Snap (F3)' }) +
        button('Drafting Settings', 'DSETTINGS', '', { key: 'status-dsettings' }));
      const message = doc.work.pending?.prompt ?? '';
      canvas.style.cursor = doc.work.draft.pan ? 'grab' : 'crosshair';
      if (promptView.textContent !== message) promptView.textContent = message;
      promptView.hidden = !message;
      nav.querySelector('[data-draft-command="PAN"]').setAttribute('aria-pressed', String(Boolean(doc.work.draft.pan)));
      syncFields(doc, target);
      drawCanvas(doc, drag?.next);
    }

    function pick(doc, point, tolerance, element) {
      let match = null;
      let nearest = tolerance;
      const hitId = element?.closest('[data-stroke-id]')?.dataset.strokeId;
      for (const item of context(doc)) {
        const delta = item.type === 'text' && item.id === hitId ? 0 : strokeDistance(point, strokeData(item));
        if (delta < nearest) {
          nearest = delta;
          match = item;
        }
      }
      return match;
    }

    function visibleOnScreen(v, item) {
      const inside = ([x, y]) => x >= 0 && x <= v.width && y >= 0 && y <= v.height;
      const data = strokeData(item);
      if (data.edges?.some(([a, b]) => {
        const start = v.screen(a);
        const end = v.screen(b);
        if (inside(start) || inside(end)) return true;
        const [dx, dy] = subtract(end, start);
        return (dx !== 0 && [0, v.width].some(x => {
          const t = (x - start[0]) / dx;
          return t >= 0 && t <= 1 && inside([x, start[1] + t * dy]);
        })) || (dy !== 0 && [0, v.height].some(y => {
          const t = (y - start[1]) / dy;
          return t >= 0 && t <= 1 && inside([start[0] + t * dx, y]);
        }));
      })) return true;
      if (data.circle) {
        const [x, y] = v.screen(data.circle.center), radius = data.circle.radius * v.scale;
        const near = distance([x, y], [bounded(x, 0, v.width), bounded(y, 0, v.height)]);
        const far = Math.hypot(Math.max(Math.abs(x), Math.abs(v.width - x)), Math.max(Math.abs(y), Math.abs(v.height - y)));
        return near <= radius && radius <= far;
      }
      return data.text ? inside(v.screen(data.text.at)) : false;
    }

    function choose(doc, item) {
      const old = doc.work.draft;
      if (old.array?.id && old.array.id !== item?.arrayId) {
        log(doc, 'Apply or cancel the active array draft before selecting a different object.');
        return;
      }
      keyboardId = item?.id ?? null;
      draft(doc, { ribbon: item?.arrayId ? 'Array' : old.ribbon === 'Array' ? 'Home' : old.ribbon },
        { selection: item ? identity(item) : null });
      if (item) log(doc, description(item));
    }

    function cycle(doc, direction, accept = false) {
      const current = camera(doc);
      const box = view(current);
      const candidates = context(doc).filter(item => visibleOnScreen(box, item));
      if (!candidates.length) { log(doc, 'No visible drawing geometry. Use Zoom Extents or turn on a layer.'); return; }
      const idx = candidates.findIndex(item => item.id === keyboardId);
      const next = candidates[(idx < 0 ? direction > 0 ? 0 : candidates.length - 1 : (idx + direction + candidates.length) % candidates.length)];
      keyboardId = next.id;
      if (accept) receivePick(doc, next);
      else {
        log(doc, `${description(next)} · Enter to select`);
        drawCanvas(doc);
      }
    }

    function snapped(doc, point, v) {
      const prefs = store.snapshot().preferences;
      const modes = prefs.snapModes ?? snapModes;
      const pending = doc.work.pending;
      const last = pending?.points?.at(-1);
      let found;
      let closest = 13 / v.scale;
      function candidate(target, kind, ref) {
        const width = distance(target, point);
        if (width < closest) { closest = width; found = { point: target, kind, ref }; }
      }
      if (prefs.osnap) for (const item of context(doc)) {
        if (item.type === 'circle' && modes.includes('Center')) candidate(item.center, 'Center');
        if (item.type === 'segment' || item.type === 'polyline') {
          if (modes.includes('Endpoint')) {
            if (item.type === 'segment') {
              candidate(item.a, 'Endpoint', { entityId: item.sourceId, point: 'a' });
              candidate(item.b, 'Endpoint', { entityId: item.sourceId, point: 'b' });
            } else item.points.forEach((p, index) => candidate(p, 'Endpoint', vertexRef(item, index)));
          }
          if (modes.includes('Midpoint')) for (const [a, b] of strokeData(item).edges) candidate(midpoint(a, b), 'Midpoint');
        }
      }
      if (found) return found;
      let position = point;
      if (prefs.snap) {
        const spacing = prefs.snapSpacing ?? 5;
        position = point.map(value => Math.round(value / spacing) * spacing);
      }
      if (last && prefs.ortho && ['LINE', 'PLINE', 'MOVE', 'COPY'].includes(pending.command)) {
        const [x, y] = subtract(position, last);
        position = Math.abs(x) >= Math.abs(y) ? [position[0], last[1]] : [last[0], position[1]];
      }
      return { point: position.map(round), kind: prefs.snap ? 'Grid' : null };
    }

    function pointFromText(raw, previous) {
      const match = /^\s*(@)?\s*([+-]?(?:\d+\.?\d*|\.\d+))\s*[,;]\s*([+-]?(?:\d+\.?\d*|\.\d+))\s*$/.exec(raw);
      if (!match || (match[1] && !previous)) return null;
      const point = [Number(match[2]), Number(match[3])];
      const absolute = match[1] ? add(point, previous) : point;
      return absolute.every(value => Math.abs(value) <= 1000000) ? absolute : null;
    }

    function checkLayer(doc, layer = activeLayer(doc)) {
      if (layer?.visible && !layer.locked) return true;
      log(doc, 'Use a visible, unlocked layer. Check the current layer in Layer Properties.');
      return false;
    }

    function created(doc, label, geometry) {
      if (!checkLayer(doc)) return;
      const id = store.nextId(geometry.type);
      if (!commit(doc, label, content => {
        content.entities.push({ id, layerId: activeLayer(doc).id, ...geometry });
      })) return;
      const next = active();
      const item = context(next).find(entity => entity.sourceId === id);
      choose(next, item);
      log(next, label, { pending: null });
    }

    function writeField(doc, key, value, input) {
      const anchor = input ? { focusKey: key, selectionStart: input.selectionStart, selectionEnd: input.selectionEnd } : {};
      if (key.startsWith('array-')) {
        const { array, layer } = selected(doc);
        if (!array || layer?.locked) return;
        const previous = doc.work.draft.array;
        const raw = { ...(previous?.id === array.id ? previous.raw : null), [key.slice(6)]: value };
        draft(doc, { array: { id: array.id, raw } }, { ...anchor, pending: { command: 'ARRAYEDIT', prompt: 'Array draft · Enter or Apply to commit. Esc cancels.' } });
      } else if (key === 'block-x' || key === 'block-y' || key === 'block-rise') {
        const block = doc.work.draft.block;
        draft(doc, { block: { ...block, raw: { ...block.raw, [key.slice(6)]: value }, error: null } }, anchor);
      } else {
        draft(doc, { fields: { ...doc.work.draft.fields, [key]: value } }, anchor);
      }
    }

    function arrayNumbers(info, raw) {
      const patch = {};
      for (const field of arrayFields) {
        if (!Object.hasOwn(raw, field)) continue;
        const value = number(raw[field]);
        const valid = field === 'columns' || field === 'rows'
          ? Number.isInteger(value) && value >= 1 && value <= Loom.documents.MAX_INSTANCES
          : value >= 0.01 && value <= 10000;
        if (!valid) {
          const message = `${labels[field]}: ${field === 'columns' || field === 'rows' ? `enter a whole number from 1 to ${Loom.documents.MAX_INSTANCES}.` : 'enter a distance from 0.01 to 10000 mm.'}`;
          return { error: { field, message } };
        }
        patch[field] = value;
      }
      if ((patch.columns ?? info.columns) * (patch.rows ?? info.rows) > Loom.documents.MAX_INSTANCES) {
        return { error: { field: 'columns', message: `Use at most ${Loom.documents.MAX_INSTANCES} items. Reduce columns or rows.` } };
      }
      return { patch };
    }

    function applyArray(doc) {
      const { array, layer } = selected(doc);
      if (!array || layer?.locked) { log(doc, 'Select an associative array on an unlocked layer.'); return; }
      const info = doc.work.draft.array;
      if (!info || info.id !== array.id) return;
      const { error, patch } = arrayNumbers(array, info.raw);
      if (error) {
        draft(doc, { array: { ...info, error } }, { pending: { command: 'ARRAYEDIT', prompt: error.message } });
        log(active(), error.message);
        focus(`array-${error.field}`);
        return;
      }
      if (Object.entries(patch).some(([key, value]) => array[key] !== value)) {
        if (!commit(doc, 'Edit rectangular array', content => { Object.assign(lookup(content.arrays, array.id), patch); })) return;
      }
      const next = active();
      const result = lookup(next.content.arrays, array.id);
      const { selection, item } = selected(next);
      draft(next, { array: null }, { pending: null, selection: item.id === selection.id ? selection : identity(item) });
      log(active(), `Array: ${result.columns} × ${result.rows} · ${result.columns * result.rows} items · ${mm((result.columns - 1) * result.pitchX)} column total.`);
    }

    function openBlock(doc, block) {
      const d = doc.work.draft;
      const vertex = block.riseConstraint?.vertexIndex ?? highestVertex(block.points);
      const bounds = Loom.documents.bounds([{ type: 'polyline', points: block.points, closed: block.closed }]);
      const pose = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2,
        zoom: bounded(135 / Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, 1), 0.025, 100) };
      draft(doc, {
        block: { ...block, vertex, raw: {}, returnRibbon: d.ribbon },
        ribbon: 'Block Editor', panel: null,
      }, {
        workspace: 'block', pending: null, camera: { ...doc.work.camera, block: pose },
      });
      log(active(), `Block Editor: ${block.name}. Changes are isolated until Save Changes.`);
      focus(block.riseConstraint ? 'block-rise' : 'block-y');
    }

    function blockError(doc, message, field) {
      const block = doc.work.draft.block;
      draft(doc, { block: { ...block, error: { field, message } } });
      log(active(), message);
      if (field) focus(field);
      return false;
    }

    function applyBlockInputs(doc) {
      const edit = doc.work.draft.block;
      if (!edit) { log(doc, 'Open a named definition in Block Editor first.'); return false; }
      const oldPoint = edit.points[edit.vertex];
      const position = ['x', 'y'].map((axis, i) => Object.hasOwn(edit.raw, axis) ? number(edit.raw[axis]) : oldPoint[i]);
      const invalid = position.findIndex(coordinate => !(Math.abs(coordinate) <= maxCoordinate));
      if (invalid !== -1) {
        const axis = invalid ? 'y' : 'x';
        return blockError(doc, `Vertex ${axis.toUpperCase()}: enter a coordinate between −1000000 and 1000000 mm.`, `block-${axis}`);
      }
      if (isDriven(edit) && position[1] !== oldPoint[1]) {
        return blockError(doc, `Vertex ${edit.vertex + 1} Y is locked by Rise. Change Rise or remove the constraint first.`, 'block-y');
      }
      const riseConstraint = Object.hasOwn(edit.raw, 'rise')
        ? { ...edit.riseConstraint, value: number(edit.raw.rise) } : edit.riseConstraint;
      const { points, message } = solveBlock(edit, riseConstraint, position);
      if (message) return blockError(doc, message, Object.hasOwn(edit.raw, 'rise') ? 'block-rise' : 'block-y');
      draft(doc, { block: { ...edit, ...(riseConstraint && { riseConstraint }), points, raw: {}, error: null } });
      return true;
    }

    function changeRise(doc, remove) {
      const edit = doc.work.draft.block;
      if (!edit) { log(doc, 'Open a named definition in Block Editor first.'); return; }
      if (remove !== Boolean(edit.riseConstraint)) {
        blockError(doc, remove ? 'This definition has no Rise constraint.' : 'Overconstraint: a Rise already drives this path. Edit or remove it instead.');
        return;
      }
      if (Object.hasOwn(edit.raw, 'x') || Object.hasOwn(edit.raw, 'y')) {
        blockError(doc, 'Apply the vertex coordinates or press Escape to clear them before changing the constraint.');
        return;
      }
      const next = { ...edit, raw: {}, error: null };
      if (remove) delete next.riseConstraint;
      else {
        const pair = risePair(edit);
        if (!pair) { blockError(doc, 'Rise needs two vertices with a positive separation within 1,000,000 mm.'); return; }
        const { points, message } = solveBlock(edit, pair);
        if (message) { blockError(doc, message); return; }
        Object.assign(next, { riseConstraint: pair, points, vertex: pair.vertexIndex });
      }
      draft(doc, { block: next });
      log(active(), remove ? 'Rise removed in the draft. Y is now editable.' : 'Rise added in the draft. Preview a new value, then Save Changes.');
      focus(remove ? 'block-y' : 'block-rise');
    }

    function blockChanged(doc) {
      const block = doc.work.draft.block;
      if (Object.keys(block.raw).length) return true;
      const original = lookup(doc.content.blocks, block.id);
      const before = original.riseConstraint;
      const after = block.riseConstraint;
      if (before?.value !== after?.value || before?.baseIndex !== after?.baseIndex || before?.vertexIndex !== after?.vertexIndex) return true;
      return original.points.some((point, i) => distance(point, block.points[i]) !== 0);
    }

    function closeBlock(doc, action) {
      const block = doc.work.draft.block;
      if (!block) return;
      if (action === 'ask' && blockChanged(doc)) {
        draft(doc, { panel: 'BCLOSE' });
        focus('discard changes');
        return;
      }
      if (action === 'save' && Object.keys(block.raw).length && !applyBlockInputs(doc)) return;
      const current = active();
      const resulting = current.work.draft.block;
      if (action === 'save' && blockChanged(current)) {
        if (!commit(current, `Edit block ${block.name}`, content => {
          const definition = lookup(content.blocks, block.id);
          definition.points = resulting.points;
          if (resulting.riseConstraint) definition.riseConstraint = resulting.riseConstraint;
          else delete definition.riseConstraint;
        })) return;
      }
      draft(active(), { block: null, ribbon: block.returnRibbon, panel: null }, { workspace: 'model', pending: null });
      log(active(), action === 'save' ? `Saved definition: ${block.name}. All references use the updated path.` : `Closed Block Editor: ${block.name}.`);
      focus('model-canvas');
    }

    function start(doc, name, prompt, options = {}, args = []) {
      pending(doc, { command: name, points: [], ...options, prompt });
      if (args.length) submit(active(), args);
    }

    function changePrompt(doc, p, prompt, changes = {}) {
      pending(doc, { ...p, ...changes, prompt });
    }

    function selectTarget(doc, name, item, args = []) {
      if (!item) return;
      const target = { id: item.arrayId ?? item.sourceId, array: Boolean(item.arrayId) };
      const layer = lookup(doc.content.layers, item.layerId);
      if (name === 'ARRAYEDIT') {
        if (!item.arrayId) { log(doc, 'Pick a stroke of an associative array.'); return; }
        choose(doc, item);
        const next = active();
        if (args.length) {
          start(next, name, 'Specify Columns, Rows, PitchX or PitchY.', {}, args);
        } else {
          log(next, 'Array selected. Edit counts or spacing in the Array ribbon.', { pending: null });
          focus('array-columns');
        }
        return;
      }
      if (name === 'DIM') {
        if (item.type !== 'segment') { log(doc, 'Pick a line or snap to two points.'); return; }
        choose(doc, item);
        start(active(), 'DIM', 'Specify dimension line location, or enter a signed offset in mm.', {
          stage: 'place',
          points: [item.a, item.b],
          refs: [{ entityId: item.sourceId, point: 'a' }, { entityId: item.sourceId, point: 'b' }],
        }, args);
        return;
      }
      if (!checkLayer(doc, layer)) return;
      const entity = lookup(doc.content.entities, item.sourceId);
      if (name === 'BLOCK' && (!entity || !['segment', 'polyline'].includes(entity.type))) {
        log(doc, 'Select a line or polyline to define a block.'); return;
      }
      if (name === 'ARRAYRECT' && entity?.type !== 'insert') {
        log(doc, 'Select a standalone block reference. Use INSERT first if needed.'); return;
      }
      if (name === 'OFFSET' && entity?.type !== 'segment') {
        log(doc, 'Select a line to offset.'); return;
      }
      if (name === 'ROTATE' && (item.arrayId || ['insert', 'text'].includes(entity?.type))) {
        log(doc, 'Rotation is implemented for 2D primitives and dimensions. To rotate an array, block reference or lettering, use native AutoCAD Home > Modify > Rotate.');
        return;
      }
      choose(doc, item);
      const next = active();
      if (name === 'BLOCK') {
        draft(next, { panel: 'BLOCK', fields: { ...next.work.draft.fields, 'block-name': '' } },
          { pending: { command: 'BLOCK', prompt: 'Enter a name for the block definition.', target } });
        focus('block-name');
        if (args.length) makeBlock(active(), args.join(' '));
        return;
      }
      if (name === 'ARRAYRECT') {
        start(next, name, 'Enter columns rows column-spacing row-spacing (e.g. 5 4 52 48).', { stage: 'values', target }, args);
        return;
      }
      if (name === 'ERASE') {
        if (!commit(next, 'Erase object', content => {
          if (target.array) content.arrays = content.arrays.filter(obj => obj.id !== target.id);
          else {
            if (entity.type === 'segment' || entity.type === 'insert') detachDimensions(content, entity);
            content.entities = content.entities.filter(obj => obj.id !== target.id);
          }
        })) return;
        log(active(), 'Erased object. Undo restores it.', { selection: null, pending: null,
          draft: { ...active().work.draft, ribbon: 'Home' } });
        return;
      }
      const prompt = name === 'OFFSET' ? 'Enter offset distance in mm, then indicate a side.'
        : name === 'ROTATE' ? 'Specify the rotation base point.' : 'Specify the base point.';
      start(next, name, prompt, { stage: name === 'OFFSET' ? 'distance' : 'base', target }, args);
    }

    function detachDimensions(content, source) {
      const block = source.type === 'insert' ? lookup(content.blocks, source.blockId) : null;
      for (const entity of content.entities) {
        if (entity.type !== 'dimension' || !entity.refs?.some(ref => ref?.entityId === source.id)) continue;
        entity.refs = entity.refs.map((ref, i) => {
          if (ref?.entityId !== source.id) return ref;
          entity[i ? 'b' : 'a'] = block ? add(source.origin, block.points[ref.vertexIndex]) : source[ref.point];
          return null;
        });
      }
    }

    function makeBlock(doc, name) {
      const entity = lookup(doc.content.entities, doc.work.pending?.target?.id);
      if (!entity) return;
      const trimmed = name.trim();
      if (!trimmed || trimmed.length > 100 || doc.content.blocks.some(block => block.name.toLowerCase() === trimmed.toLowerCase())) {
        log(doc, 'Enter a unique block name of 1–100 characters.'); return;
      }
      const id = store.nextId('block');
      const points = entity.type === 'segment' ? [entity.a, entity.b] : entity.points;
      const origin = points[0];
      if (!commit(doc, `Define block ${trimmed}`, content => {
        content.blocks.push({ id, name: trimmed, points: points.map(point => subtract(point, origin)), closed: entity.closed ?? false });
        if (entity.type === 'segment') detachDimensions(content, entity);
        const index = content.entities.findIndex(item => item.id === entity.id);
        content.entities[index] = { id: entity.id, layerId: entity.layerId, type: 'insert', blockId: id, origin };
      })) return;
      const next = active();
      choose(next, context(next).find(item => item.sourceId === entity.id));
      draft(active(), { panel: null, fields: withoutField(active(), 'block-name') }, { pending: null });
      log(active(), `Defined ${trimmed}; the selected geometry is now its block reference.`);
      focus('model-canvas');
    }

    function createArray(doc, args) {
      const entity = lookup(doc.content.entities, doc.work.pending?.target?.id);
      if (!entity) return;
      const spec = { columns: args[0], rows: args[1], pitchX: args[2], pitchY: args[3] };
      const { error, patch } = arrayNumbers({}, spec);
      if (error) { changePrompt(doc, doc.work.pending, error.message + ' Enter columns rows column-spacing row-spacing.'); return; }
      const id = store.nextId('array');
      if (!commit(doc, 'Create rectangular array', content => {
        content.arrays.push({ id, blockId: entity.blockId, origin: entity.origin, layerId: entity.layerId, ...patch });
        detachDimensions(content, entity);
        content.entities = content.entities.filter(item => item.id !== entity.id);
      })) return;
      const next = active();
      choose(next, context(next).find(item => item.arrayId === id));
      log(active(), 'Created associative rectangular array.', { pending: null });
    }

    function modify(doc, p, transform) {
      const target = p.target;
      if (!target) return;
      const copy = p.command === 'COPY' || p.command === 'OFFSET';
      const source = lookup(doc.content[target.array ? 'arrays' : 'entities'], target.id);
      if (!source) { log(doc, 'The selected object no longer exists. Select another object.'); return; }
      if (!checkLayer(doc, lookup(doc.content.layers, source.layerId))) return;
      const measured = source.type === 'dimension' ? context(doc).find(item => item.sourceId === source.id) : null;
      let id = source.id;
      if (!commit(doc, `${p.command[0]}${p.command.slice(1).toLowerCase()} object`, content => {
        const collection = content[target.array ? 'arrays' : 'entities'];
        const original = lookup(collection, target.id);
        const edited = copy ? { ...original, id: store.nextId(target.array ? 'array' : original.type) } : original;
        if (target.array) edited.origin = transform(edited.origin);
        else {
          if (measured) {
            const keepAxis = p.command !== 'ROTATE';
            [edited.a, edited.b] = (keepAxis && measured.extensionOrigins) || [measured.a, measured.b];
            delete edited.refs;
            delete edited.columnPitchOf;
            if (!keepAxis) delete edited.axis;
          }
          moveEntity(edited, transform);
        }
        id = edited.id;
        if (copy) collection.push(edited);
      })) return;
      const next = active();
      const scene = context(next);
      const selectedItem = target.array
        ? scene.find(item => item.arrayId === id && item.column === doc.work.selection?.column && item.row === doc.work.selection?.row)
        : scene.find(item => item.sourceId === id);
      choose(next, selectedItem);
      log(active(), `${p.command}: completed.`, { pending: null });
    }

    function placeRiseDimension(doc) {
      if (doc.work.workspace !== 'model') { log(doc, 'Return to Model and select a standalone block reference to measure.'); return; }
      if (doc.work.pending) { log(doc, 'Finish or cancel the current command before placing a rise dimension.'); return; }
      const { item, entity } = selected(doc);
      if (entity?.type !== 'insert') { log(doc, 'Select a standalone block reference to place a linked rise dimension.'); return; }
      const block = lookup(doc.content.blocks, entity.blockId);
      const pair = risePair(block);
      if (!pair) { log(doc, 'This definition has no eligible vertical rise to measure.'); return; }
      const { baseIndex, vertexIndex } = pair;
      const a = item.points[baseIndex];
      const b = item.points[vertexIndex];
      const offset = -Math.min(maxCoordinate, Math.max(a[0], b[0]) - b[0] + 14);
      created(doc, 'Place rise dimension', {
        type: 'dimension', a, b, offset, axis: 'y',
        refs: [vertexRef(item, baseIndex), vertexRef(item, vertexIndex)],
      });
    }

    function placeDimension(doc, p, offset) {
      if (!(Math.abs(offset) >= 0.001 && Math.abs(offset) <= 1000000)) {
        log(doc, 'Use a nonzero dimension offset in mm, or pick a point away from the measured line.');
        return;
      }
      created(doc, 'Place dimension', { type: 'dimension', a: p.points[0], b: p.points[1], offset: round(offset), refs: p.refs });
    }

    function receivePoint(doc, point, ref = null) {
      const p = doc.work.pending;
      if (!p) return;
      const first = p.points[0];
      const last = p.points.at(-1);
      switch (p.command) {
        case 'LINE':
        case 'PLINE':
        case 'RECTANG':
          if (!first) { changePrompt(doc, p, 'Specify next point.', { points: [point] }); return; }
          if (distance(last, point) === 0) { log(doc, 'Pick a point different from the last point.'); return; }
          if (p.command === 'LINE') created(doc, 'Draw line', { type: 'segment', a: first, b: point });
          else if (p.command === 'PLINE') changePrompt(doc, p, 'Specify next point or press Enter to finish [Close].', { points: [...p.points, point] });
          else if (first[0] === point[0] || first[1] === point[1]) log(doc, 'Specify a corner with both width and height.');
          else created(doc, 'Draw rectangle', { type: 'polyline', points: [first, [point[0], first[1]], point, [first[0], point[1]]], closed: true });
          return;
        case 'CIRCLE':
          if (!first) changePrompt(doc, p, 'Specify radius or pick a point on the circle.', { points: [point] });
          else radius(doc, first, distance(first, point));
          return;
        case 'DIM':
          if (p.stage === 'place') {
            placeDimension(doc, p, dimensionOffset(first, last, point));
          } else if (!first) changePrompt(doc, p, 'Specify second extension-line origin.', { stage: 'second', points: [point], refs: [ref] });
          else if (distance(first, point) > 0) changePrompt(doc, p, 'Specify dimension line location, or enter a signed offset in mm.', { stage: 'place', points: [first, point], refs: [p.refs[0], ref] });
          else log(doc, 'Specify a distinct second dimension point.');
          return;
        case 'TEXT':
          if (p.stage === 'point') {
            changePrompt(doc, p, 'Enter single-line text.', { stage: 'value', points: [point] });
            focus(null);
          }
          return;
        case 'INSERT':
          if (p.blockId) created(doc, 'Insert block', { type: 'insert', blockId: p.blockId, origin: point });
          return;
        case 'MOVE':
        case 'COPY':
          if (!first) changePrompt(doc, p, 'Specify second point.', { stage: 'second', points: [point] });
          else if (p.command === 'MOVE' && !distance(first, point)) log(doc, 'Specify a nonzero displacement.');
          else modify(doc, p, position => add(position, subtract(point, first)).map(round));
          return;
        case 'ROTATE':
          if (!first) { changePrompt(doc, p, 'Specify rotation angle in degrees.', { stage: 'angle', points: [point] }); focus(null); }
          return;
        case 'OFFSET':
          if (p.stage === 'side') {
            const obj = lookup(doc.content.entities, p.target.id);
            const [dx, dy] = subtract(obj.b, obj.a);
            const [px, py] = subtract(point, obj.a);
            const sign = Math.sign(dx * py - dy * px);
            if (!sign) { log(doc, 'Pick a point off the selected line to set its offset side.'); return; }
            const scale = sign * p.distance / Math.hypot(dx, dy);
            modify(doc, p, position => add(position, [-dy * scale, dx * scale]).map(round));
          }
          return;
      }
    }

    function radius(doc, center, value) {
      if (!(value >= 0.001 && value <= 1000000)) log(doc, 'Enter a positive radius from 0.001 to 1000000 mm.');
      else created(doc, 'Draw circle', { type: 'circle', center, radius: round(value) });
    }

    function receivePick(doc, item, at) {
      const p = doc.work.pending;
      if (p?.stage === 'select') {
        if (!item) log(doc, 'No object at that point. Pick a visible stroke or use the arrow keys.');
        else {
          selectTarget(doc, p.command, item);
        }
        return;
      }
      if (p?.command === 'DIM' && p.stage === 'first' && item?.type === 'segment' && (!at || !at.kind)) {
        selectTarget(doc, 'DIM', item);
        return;
      }
      if (at && p && p.command !== 'ARRAYEDIT') {
        receivePoint(doc, at.point, at.ref);
        return;
      }
      if (p?.command === 'ARRAYEDIT') {
        if (!doc.work.draft.array && item?.arrayId) choose(doc, item);
        else if (!doc.work.draft.array) log(doc, 'Pick a visible associative-array stroke.');
        else choose(doc, item);
        return;
      }
      if (p && item) {
        if (item.type === 'segment') receivePoint(doc, item.a, { entityId: item.sourceId, point: 'a' });
        else if (item.type === 'circle') receivePoint(doc, item.center);
        else if (item.points?.length) receivePoint(doc, item.points[0], vertexRef(item, 0));
        return;
      }
      choose(doc, item);
    }

    function submit(doc, args) {
      let p = doc.work.pending;
      if (!p) { if (doc.work.draft.array) applyArray(doc); return; }
      const text = args.join(' ');
      if (p.command === 'ARRAYEDIT') {
        if (!text) applyArray(doc);
        else {
          const name = { columns: 'columns', rows: 'rows', pitchx: 'pitchX', pitchy: 'pitchY', between: 'pitchX' }[args[0]?.toLowerCase()];
          if (!name || args.length !== 2) { log(doc, 'Enter Columns, Rows, PitchX or PitchY followed by a value.'); return; }
          if (!selected(doc).array) { log(doc, 'Pick an associative array first.'); return; }
          writeField(doc, `array-${name}`, args[1]);
          applyArray(active());
        }
        return;
      }
      if (p.stage === 'select') { log(doc, 'Select a visible geometry stroke first.'); return; }
      if (p.command === 'ARRAYRECT') { createArray(doc, args); return; }
      if (p.command === 'BLOCK') { makeBlock(doc, text); return; }
      if (p.command === 'TEXT' && p.stage === 'value') {
        if (!text.trim() || text.length > 500) log(doc, 'Enter text from 1 to 500 characters.');
        else created(doc, 'Place text', { type: 'text', at: p.points[0], text, height: 5 });
        return;
      }
      if (p.command === 'ROTATE' && p.stage === 'angle') {
        const degrees = number(text);
        if (!Number.isFinite(degrees)) { log(doc, 'Enter a rotation angle in degrees.'); return; }
        const angle = degrees * Math.PI / 180;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const base = p.points[0];
        modify(doc, p, point => {
          const [x, y] = subtract(point, base);
          return add(base, [x * cos - y * sin, x * sin + y * cos]).map(round);
        });
        return;
      }
      if (p.command === 'OFFSET' && p.stage === 'distance') {
        const value = number(text);
        if (!(value >= 0.001 && value <= 1000000)) log(doc, 'Enter a positive offset distance in mm.');
        else changePrompt(doc, p, 'Specify a point on the side to offset.', { stage: 'side', distance: value });
        return;
      }
      if (p.command === 'PLINE' && (!text || /^(c|close)$/i.test(text))) {
        const closed = Boolean(text);
        if (p.points.length < (closed ? 3 : 2)) { log(doc, 'A polyline needs two vertices, or three to close.'); return; }
        created(doc, 'Draw polyline', { type: 'polyline', points: p.points, closed });
        return;
      }
      const tokens = pointFromText(text, p.points.at(-1)) ? [text] : args;
      for (let index = 0; index < tokens.length || index === 0; index++) {
        doc = active();
        p = doc.work.pending;
        if (!p) break;
        const token = tokens[index] ?? '';
        const point = pointFromText(token, p.points.at(-1));
        if (point) receivePoint(doc, point);
        else if (p.command === 'CIRCLE' && p.points.length) radius(doc, p.points[0], number(token));
        else if (p.command === 'DIM' && p.stage === 'place') placeDimension(doc, p, number(token));
        else if (index > 0 && (p.command === 'TEXT' && p.stage === 'value' || p.command === 'ROTATE' && p.stage === 'angle')) {
          submit(doc, tokens.slice(index));
          break;
        } else { log(doc, 'Specify a point as x,y (or @dx,dy after the first point), or pick in the drawing.'); break; }
      }
    }

    function propertiesOpen(draft) {
      return draft.properties ?? root.clientWidth > 710;
    }

    function setLayer(doc, args) {
      const [action, value] = args;
      if (!action) { draft(doc, { panel: 'LAYER' }); focus('layer-name'); return; }
      const layer = lookup(doc.content.layers, value) ?? doc.content.layers.find(item => item.name.toLowerCase() === args.slice(1).join(' ').toLowerCase());
      if (!layer) { log(doc, 'Layer not found. Open Layer Properties to see available layers.'); return; }
      if (action.toUpperCase() === 'CURRENT') {
        if (checkLayer(doc, layer)) work(doc, { currentLayerId: layer.id });
        return;
      }
      const which = action.toUpperCase();
      const target = selected(doc);
      if (which === 'OBJECT') {
        if (!target.item || target.layer.locked || !checkLayer(doc, layer)) { log(doc, 'Select an unlocked object and a visible, unlocked layer.'); return; }
        commit(doc, 'Change object layer', content => {
          lookup(target.array ? content.arrays : content.entities, target.array?.id ?? target.entity.id).layerId = layer.id;
        });
      } else if (which === 'VISIBILITY' || which === 'LOCK') {
        const key = which === 'VISIBILITY' ? 'visible' : 'locked';
        commit(doc, `${which === 'LOCK' ? 'Set layer lock' : 'Set layer visibility'}: ${layer.name}`, content => {
          lookup(content.layers, layer.id)[key] = !layer[key];
        });
      } else log(doc, 'LAYER options: CURRENT, OBJECT, VISIBILITY, LOCK, or open the palette with LAYER.');
    }

    function commit(doc, label, update) {
      const result = store.commit(doc.id, label, update);
      if (result.ok) return true;
      const current = active();
      log(current, result.error, current.work.pending ? { pending: { ...current.work.pending, prompt: result.error } } : {});
      return false;
    }

    function withoutField(doc, key) {
      const fields = { ...doc.work.draft.fields };
      delete fields[key];
      return fields;
    }

    function closePanel(doc) {
      const key = { LAYER: 'layer-name', BLOCK: 'block-name', DSETTINGS: 'snap-spacing' }[doc.work.draft.panel];
      const activeButton = {
        BEDIT: 'bedit', INSERT: 'insert', LAYER: 'layer', DSETTINGS: 'status-dsettings',
        BLOCK: 'block', BCLOSE: 'bclose', LIMITS: 'limits',
      }[doc.work.draft.panel];
      draft(doc, { panel: null, fields: key ? withoutField(doc, key) : doc.work.draft.fields },
        doc.work.pending?.command === 'BLOCK' ? { pending: null } : {});
      focus(activeButton ?? 'model-canvas');
    }

    function cancel(doc) {
      const d = doc.work.draft;
      if (d.panel) { closePanel(doc); return; }
      if (d.pan || drag) {
        drag = null;
        draft(doc, { pan: false });
        return;
      }
      if (d.block) {
        if (Object.keys(d.block.raw).length) draft(doc, { block: { ...d.block, raw: {}, error: null } });
        else closeBlock(doc, 'ask');
        return;
      }
      if (d.array || doc.work.pending) {
        log(doc, 'Command canceled.', { draft: { ...d, array: null }, pending: null });
        return;
      }
      choose(doc, null);
    }

    function run(name, args = [], blockId) {
      const doc = active();
      if (!doc || doc.work.workspace === 'paper') return false;
      name = name.trim().replace(/^[_.]+/, '').toUpperCase();
      name = aliases[name] ?? name;
      const d = doc.work.draft;
      const prefs = store.snapshot().preferences;
      const arg = args[0]?.toUpperCase();
      const targetCommands = ['ARRAYEDIT', 'ARRAYRECT', 'BLOCK', 'MOVE', 'COPY', 'ERASE', 'ROTATE', 'OFFSET'];
      const editCommands = ['LINE', 'PLINE', 'RECTANG', 'CIRCLE', 'DIM', 'TEXT', 'INSERT', 'BEDIT', ...targetCommands];
      if (doc.work.workspace === 'block' && editCommands.includes(name)) {
        log(doc, 'Use the vertex controls in Block Editor. Save or discard the definition to resume model editing.');
        return true;
      }
      if (d.array && (editCommands.includes(name) || name === 'RISE' || name === 'DIMRISE') && name !== 'ARRAYEDIT') {
        log(doc, 'Apply or cancel the active array draft first.');
        return true;
      }
      switch (name) {
        case 'RIBBON':
          if (doc.work.workspace === 'block') log(doc, 'Save or close Block Editor to return to the model ribbon.');
          else draft(doc, { ribbon: args.join(' ') || 'Home' });
          return true;
        case 'INPUT': submit(doc, args); return true;
        case 'ESCAPE':
        case 'CANCEL': cancel(doc); return true;
        case 'CLOSEPANEL': closePanel(doc); return true;
        case 'PROPERTIES': draft(doc, { properties: !propertiesOpen(d) }); return true;
        case 'DSETTINGS': draft(doc, { panel: 'DSETTINGS' }); focus('snap-spacing'); return true;
        case 'LIMITS': draft(doc, { panel: 'LIMITS' }); return true;
        case 'GRID':
        case 'SNAP':
        case 'OSNAP':
        case 'ORTHO': {
          const mode = name.toLowerCase();
          if (arg && !['ON', 'OFF', '1', '0'].includes(arg)) { log(doc, `${name}: use ON or OFF.`); return true; }
          const enabled = arg ? arg === 'ON' || arg === '1' : !prefs[mode];
          store.updatePreferences({ [mode]: enabled });
          log(doc, `${name} ${enabled ? 'on' : 'off'}.`);
          return true;
        }
        case 'OSMODE': {
          const mode = snapModes.find(mode => mode.toUpperCase() === arg);
          if (!mode) { log(doc, 'Object snap modes: Endpoint, Midpoint, Center.'); return true; }
          const old = prefs.snapModes ?? snapModes;
          store.updatePreferences({ snapModes: old.includes(mode) ? old.filter(existing => existing !== mode) : [...old, mode] });
          return true;
        }
        case 'APPLYSNAP': {
          const spacing = number(d.fields?.['snap-spacing']);
          if (!(spacing >= 0.01 && spacing <= 10000)) { log(doc, 'Enter snap spacing between 0.01 and 10000 mm.'); return true; }
          store.updatePreferences({ snapSpacing: spacing });
          draft(active(), { fields: withoutField(active(), 'snap-spacing') });
          log(active(), `Grid snap spacing ${mm(spacing)}.`);
          return true;
        }
        case 'LAYER': setLayer(doc, args); return true;
        case 'MAKELAYER': {
          const layer = d.fields?.['layer-name']?.trim();
          if (!layer || layer.length > 100 || doc.content.layers.some(item => item.name.toLowerCase() === layer.toLowerCase())) {
            log(doc, 'Enter a unique layer name of 1–100 characters.'); return true;
          }
          const id = store.nextId('layer');
          if (commit(doc, `Create layer ${layer}`, content => { content.layers.push({ id, name: layer, color: '#cad3dc', visible: true, locked: false }); })) {
            draft(active(), { fields: withoutField(active(), 'layer-name') }, { currentLayerId: id });
          }
          return true;
        }
        case 'PAN': {
          if (args.length === 2 && args.every(token => Number.isFinite(number(token)))) {
            const old = camera(doc);
            setCamera(doc, { ...old, x: old.x + number(args[0]), y: old.y + number(args[1]) });
          } else if (args.length) log(doc, 'PAN: enter two world offsets in mm, or drag in the viewport.');
          else {
            draft(doc, { pan: !d.pan });
            log(doc, d.pan ? 'Pan exited.' : 'Pan: drag the viewport or use the arrow keys. Esc exits.');
            focus('model-canvas');
          }
          return true;
        }
        case 'ZOOM':
          if (arg === 'E' || arg === 'EXTENTS') extents(doc);
          else if (arg === '+') zoom(doc, 1.25);
          else if (arg === '-') zoom(doc, 0.8);
          else if (number(arg) > 0) zoom(doc, number(arg));
          else log(doc, 'ZOOM: choose Extents (Z E), scroll around the pointer, or enter a positive zoom factor.');
          return true;
        case 'EXTENTS': extents(doc); return true;
        case 'CYCLE':
          if (doc.work.workspace === 'model') cycle(doc, arg === 'PREVIOUS' ? -1 : 1, true);
          return true;
        case 'SELECT': {
          if (doc.work.workspace !== 'model') return true;
          const [column, row] = args.map(Number);
          const v = view(camera(doc));
          const item = args.length === 2
            ? context(doc).find(item => item.arrayId && item.column === column && item.row === row && visibleOnScreen(v, item))
            : context(doc).find(item => (item.id === args[0] || item.sourceId === args[0]) && visibleOnScreen(v, item));
          if (item) receivePick(doc, item);
          else log(doc, 'SELECT column row selects a visible array item. Or use the arrows on the drawing.');
          return true;
        }
        case 'LINE':
        case 'PLINE':
        case 'RECTANG':
        case 'CIRCLE':
        case 'TEXT':
        case 'DIM': {
          if (!checkLayer(doc)) return true;
          const item = selected(doc).item;
          if (name === 'DIM' && item?.type === 'segment' && (args.length === 0 || !pointFromText(args[0]))) {
            selectTarget(doc, 'DIM', item, args);
          } else {
            const prompt = { CIRCLE: 'Specify center point for circle.', TEXT: 'Specify text insertion point.',
              DIM: 'Select a line or specify first extension-line origin.', RECTANG: 'Specify first corner point.' }[name] ?? 'Specify first point.';
            start(doc, name, prompt, { stage: name === 'TEXT' ? 'point' : 'first' }, args);
          }
          return true;
        }
        case 'BEDIT':
        case 'INSERT': {
          if (!args.length && !blockId) {
            draft(doc, { panel: name });
            focus(`${name.toLowerCase()}-${doc.content.blocks[0]?.id}`);
            return true;
          }
          const spelled = args.join(' ').toLowerCase();
          const block = blockId ? lookup(doc.content.blocks, blockId) :
            doc.content.blocks.find(item => item.name.toLowerCase() === spelled) ??
            doc.content.blocks.find(item => item.id.toLowerCase() === spelled);
          if (!block) { log(doc, 'Named block not found. Use the block chooser to list definitions.'); return true; }
          if (name === 'BEDIT') openBlock(doc, block);
          else if (checkLayer(doc)) {
            draft(doc, { panel: null });
            start(active(), 'INSERT', 'Specify block insertion point.', { blockId: block.id, stage: 'point' });
            focus('model-canvas');
          }
          return true;
        }
        case 'APPLYARRAY': applyArray(doc); return true;
        case 'CLOSEARRAY':
          log(doc, 'Closed Array ribbon. Unapplied values discarded.', { draft: { ...d, ribbon: 'Home', array: null }, pending: null });
          focus('model-canvas');
          return true;
        case 'MAKEBLOCK': makeBlock(doc, d.fields?.['block-name'] ?? ''); return true;
        case 'SETRISE':
        case 'REMOVERISE':
        case 'RISE': {
          if (args.length && (args.length > 1 || arg !== 'RISE')) {
            const message = 'Unknown driving parameter. This study supports Rise.';
            if (d.block) blockError(doc, message);
            else log(doc, message);
            return true;
          }
          if (name !== 'RISE') {
            changeRise(doc, name === 'REMOVERISE');
            return true;
          }
          if (d.block) {
            if (!risePair(d.block)) blockError(doc, 'This definition has no eligible vertical rise.');
            else focus(d.block.riseConstraint ? 'block-rise' : 'setrise');
            return true;
          }
          const blockId = selected(doc).item?.blockId;
          const block = blockId && lookup(doc.content.blocks, blockId);
          if (!block) log(doc, 'Select a block reference or array item before editing Rise.');
          else if (!risePair(block)) log(doc, 'This definition has no eligible vertical rise.');
          else if (doc.work.pending) log(doc, 'Finish or cancel the current command before opening Rise.');
          else {
            openBlock(doc, block);
            if (!block.riseConstraint) focus('setrise');
          }
          return true;
        }
        case 'DIMRISE': placeRiseDimension(doc); return true;
        case 'PREVIEWRISE': {
          if (!d.block?.riseConstraint) { log(doc, 'Add a Rise constraint in Block Editor before previewing a value.'); return true; }
          if (args.length) writeField(doc, 'block-rise', args.join(' '));
          applyBlockInputs(active());
          return true;
        }
        case 'BVERTEX': {
          if (!d.block) { log(doc, 'Open a named definition in Block Editor first.'); return true; }
          const vertex = Number(args[0]) - 1;
          if (!Number.isInteger(vertex) || vertex < 0 || vertex >= d.block.points.length) {
            log(doc, 'Enter a valid vertex number, followed by x and y coordinates if needed.'); return true;
          }
          if (vertex !== d.block.vertex && Object.keys(d.block.raw).length) {
            log(doc, 'Apply or cancel the pending block input first.');
            render();
            return true;
          }
          draft(doc, { block: { ...d.block, vertex, error: null } });
          if (args.length === 3) {
            const next = active();
            const block = next.work.draft.block;
            draft(next, { block: { ...block, raw: { ...block.raw, x: args[1], y: args[2] } } });
            applyBlockInputs(active());
          }
          return true;
        }
        case 'APPLYVERTEX': applyBlockInputs(doc); return true;
        case 'BSAVE':
        case 'SAVE CHANGES': closeBlock(doc, 'save'); return true;
        case 'BCLOSE': closeBlock(doc, 'ask'); return true;
        case 'DISCARD CHANGES': closeBlock(doc, 'discard'); return true;
      }
      if (targetCommands.includes(name)) {
        const target = selected(doc);
        if (name === 'ARRAYEDIT' && target.array) {
          if (target.layer.locked) { log(doc, 'Unlock the array layer before editing its parameters.'); return true; }
          if (!d.array) {
            draft(doc, { ribbon: 'Array' }, { pending: { command: 'ARRAYEDIT', prompt: 'Specify Columns, Rows, PitchX or PitchY; Enter or Apply commits field edits.' } });
          }
          if (args.length) submit(active(), args);
          else focus('array-columns');
          return true;
        }
        if (target.item && (name !== 'ARRAYEDIT' || target.array)) selectTarget(doc, name, target.item, args);
        else start(doc, name, name === 'ARRAYEDIT' ? 'Select an associative array stroke.' : `${name}: select an object stroke.`, { stage: 'select' });
        return true;
      }
      return false;
    }

    function listen(el, type, handle, options = {}) {
      el.addEventListener(type, handle, { ...options, signal: listeners.signal });
    }

    for (const slot of [ribbon, properties, status, viewport]) {
      listen(slot, 'click', event => {
        const control = event.target.closest('[data-draft-command]');
        if (control) command(control.dataset.draftCommand, control.dataset.args ? control.dataset.args.split(' ') : [], control.dataset.blockId);
      });
      listen(slot, 'input', event => {
        const key = event.target.dataset.draftField;
        const doc = active();
        if (key && doc) writeField(doc, key, event.target.value, event.target);
      });
      listen(slot, 'change', event => {
        const key = event.target.dataset.draftSelect;
        if (!key) return;
        if (key === 'vertex') {
          command('BVERTEX', [event.target.value]);
          event.target.value = String(active().work.draft.block.vertex + 1);
        } else command('LAYER', [key.slice(6).toUpperCase(), event.target.value]);
      });
      listen(slot, 'keydown', event => {
        const key = event.target.dataset.draftField;
        if (!key || event.isComposing) return;
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.stopPropagation();
        event.preventDefault();
        if (event.key === 'Escape') { command('CANCEL'); return; }
        const apply = key.startsWith('array-') ? 'APPLYARRAY'
          : { 'block-name': 'MAKEBLOCK', 'block-x': 'APPLYVERTEX', 'block-y': 'APPLYVERTEX', 'block-rise': 'PREVIEWRISE', 'layer-name': 'MAKELAYER', 'snap-spacing': 'APPLYSNAP' }[key];
        if (apply) command(apply);
      });
    }

    function localPoint(event, v) {
      return [event.clientX - v.rect.left, event.clientY - v.rect.top];
    }

    listen(canvas, 'wheel', event => {
      const doc = active();
      if (!doc) return;
      event.preventDefault();
      const factor = Math.exp(-bounded(event.deltaY * (event.deltaMode === 1 ? 16 : 1), -180, 180) / 280);
      zoom(doc, factor, localPoint(event, view(camera(doc))));
    }, { passive: false });

    listen(canvas, 'pointerdown', event => {
      const doc = active();
      if (!doc || (event.button !== 1 && event.button !== 0)) return;
      const panning = event.button === 1 || doc.work.draft.pan || event.shiftKey;
      const pose = camera(doc);
      const v = view(pose);
      const local = localPoint(event, v);
      canvas.focus({ preventScroll: true });
      if (panning) {
        event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, pose, next: pose, scale: v.scale };
        hover = null;
        return;
      }
      const edit = doc.work.draft.block;
      if (edit) {
        const vertex = edit.points.findIndex(point => distance(local, v.screen(point)) <= (event.pointerType === 'touch' ? 15 : 9));
        if (vertex >= 0 && !Object.keys(edit.raw).length) {
          work(doc, { draft: { ...doc.work.draft, block: { ...edit, vertex, error: null } } });
          drag = { id: event.pointerId, grip: { origin: edit.points[vertex], anchor: v.world(local) } };
          hover = null;
          canvas.setPointerCapture(event.pointerId);
        } else if (vertex >= 0) log(doc, 'Apply or cancel the pending block input before dragging a grip.');
        return;
      }
      const point = v.world(local);
      const hit = pick(doc, point, (event.pointerType === 'touch' ? 8 : 5) / v.scale, event.target);
      const at = snapped(doc, point, v);
      receivePick(doc, hit, at);
    });

    listen(canvas, 'pointermove', event => {
      const doc = active();
      if (!doc) return;
      if (drag?.id === event.pointerId) {
        if (drag.grip) {
          const v = view(camera(doc));
          const delta = subtract(v.world(localPoint(event, v)), drag.grip.anchor);
          const { snap, snapSpacing = 5 } = store.snapshot().preferences;
          const block = doc.work.draft.block;
          const point = add(drag.grip.origin, delta).map(value => snap ? round(Math.round(value / snapSpacing) * snapSpacing) : round(value));
          if (isDriven(block)) point[1] = drag.grip.origin[1];
          drag.grip.point = point;
          drag.grip.preview = point.every(value => Math.abs(value) <= maxCoordinate) ? solveBlock(block, block.riseConstraint, point).points : null;
          coordinates.value = `${pointLabel(point)} mm`;
          drawOverlay(doc, v);
          return;
        }
        const { x, y, pose, scale } = drag;
        drag.next = { ...pose, x: pose.x - (event.clientX - x) / scale, y: pose.y + (event.clientY - y) / scale };
        drawCanvas(doc, drag.next);
        return;
      }
      const v = view(camera(doc));
      const local = localPoint(event, v);
      const at = snapped(doc, v.world(local), v);
      hover = { local, point: at.point, snap: doc.work.pending && at.kind ? at : null };
      coordinates.value = `${pointLabel(at.point)} mm`;
      drawOverlay(doc, v);
    });

    function endDrag(event, apply) {
      if (drag?.id !== event.pointerId) return;
      const { next, grip } = drag;
      drag = null;
      const doc = active();
      if (!doc) return;
      if (apply && grip?.point) {
        const block = doc.work.draft.block;
        draft(doc, { block: { ...block, raw: { x: grip.point[0], y: grip.point[1] } } });
        applyBlockInputs(active());
      } else if (apply && next) setCamera(doc, next);
      else drawCanvas(doc);
    }
    listen(canvas, 'pointerup', event => endDrag(event, true));
    listen(canvas, 'pointercancel', event => endDrag(event, false));
    listen(canvas, 'lostpointercapture', event => endDrag(event, false));
    listen(canvas, 'pointerleave', () => {
      hover = null;
      const doc = active();
      if (doc) drawOverlay(doc, view(drag?.next ?? camera(doc)));
    });
    listen(canvas, 'blur', () => {
      const doc = active();
      if (doc && doc.work.workspace !== 'paper') drawCanvas(doc);
    });
    listen(canvas, 'keydown', event => {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      const doc = active();
      if (!doc) return;
      const key = event.key;
      const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[key];
      if (arrow) {
        if (doc.work.draft.pan || event.shiftKey) {
          const pose = camera(doc);
          const step = 30 / view(pose).scale;
          setCamera(doc, { ...pose, x: pose.x + arrow[0] * step, y: pose.y + arrow[1] * step });
        } else if (doc.work.workspace === 'block') {
          const edit = doc.work.draft.block;
          command('BVERTEX', [String((edit.vertex + (arrow[0] + arrow[1]) + edit.points.length) % edit.points.length + 1)]);
        } else cycle(doc, arrow[0] + arrow[1]);
      } else if (key === '+' || key === '=') zoom(doc, 1.25);
      else if (key === '-') zoom(doc, 0.8);
      else if (key === 'Home') extents(doc);
      else if (key === 'Delete') command('ERASE');
      else if (key === 'Escape') command('CANCEL');
      else if (key === ' ' && doc.work.workspace === 'model') command('PAN');
      else if (key === 'Enter') {
        if (doc.work.workspace === 'block') focus(isDriven(doc.work.draft.block) ? 'block-x' : 'block-y');
        else if (doc.work.pending?.command === 'PLINE' && doc.work.pending.points.length > 1) submit(doc, []);
        else {
          const item = context(doc).find(item => item.id === keyboardId);
          if (item && visibleOnScreen(view(camera(doc)), item)) receivePick(doc, item);
          else cycle(doc, 1, true);
        }
      } else return;
      event.preventDefault();
      event.stopPropagation();
    });

    const observer = new ResizeObserver(() => {
      const doc = active();
      if (doc && doc.work.workspace !== 'paper') drawCanvas(doc);
    });
    observer.observe(viewport);
    return { render, run, thumbnail, dispose() { observer.disconnect(); listeners.abort(); } };
  }

  Loom.drafting = { mount };
})();
