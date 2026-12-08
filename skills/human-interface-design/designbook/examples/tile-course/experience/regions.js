'use strict';

const TileRegions = (() => {
  const floorId = 'Floor 1';
  const maxRegions = 16;
  const minPitch = 10, maxPitch = 150;
  const regions = project => project?.regions ?? [];
  const round = value => Math.round(value * 1000) / 1000;
  function coordinate(value, limit, turn) {
    const rounded = round(value);
    if (rounded === round(limit)) return limit;
    if (rounded === round(turn)) return turn;
    return rounded;
  }
  function bounds({ x, z, width, depth }, room) {
    return [
      coordinate(x, room.width, room.returnX), coordinate(z, room.depth, room.returnZ),
      coordinate(x + width, room.width, room.returnX), coordinate(z + depth, room.depth, room.returnZ)
    ];
  }
  const rectangle = ([l, t, r, b]) => [[l, t], [r, t], [r, b], [l, b]];
  const boxArea = ([l, t, r, b]) => (r - l) * (b - t);
  const contains = ([x, z], [l, t, r, b]) => x >= l && x <= r && z >= t && z <= b;
  const notch = room => [room.returnX, room.returnZ, room.width, room.depth];
  const get = (project, id) => regions(project).find(region => region.id === id);

  function at(point, project) {
    const layers = regions(project);
    if (!layers.length) return floorId;
    const room = Floor.room(project);
    for (let i = layers.length - 1; i >= 0; i--) {
      if (contains(point, bounds(layers[i], room))) return layers[i].id;
    }
    return floorId;
  }

  function ringArea(ring) {
    const [x, z] = ring[0];
    let twice = 0;
    for (let i = 2; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i];
      twice += (a[0] - x) * (b[1] - z) - (b[0] - x) * (a[1] - z);
    }
    return Math.abs(twice) / 2;
  }

  function areaOf(components) {
    let area = 0;
    for (const { polygon, holes } of components) {
      area += ringArea(polygon);
      if (holes) for (const ring of holes) area -= ringArea(ring);
    }
    return area;
  }

  function boundaryEdges(components, walls, [l, t, r, b]) {
    const edges = [];
    for (const { polygon, holes } of components) {
      for (const ring of holes ? [polygon, ...holes] : [polygon]) {
        for (let i = 0; i < ring.length; i++) {
          const edge = Floor.edge('', ring[i], ring[(i + 1) % ring.length]);
          const wall = walls.find(wall => edge.axis === wall.axis && edge.at === wall.at && edge.inward === wall.inward &&
            edge.start >= wall.start && edge.end <= wall.end);
          const side = edge.axis === 0 ? (edge.inward > 0 ? 'West' : 'East') : (edge.inward > 0 ? 'North' : 'South');
          const perimeter = edge.axis === 0 ? edge.at === l || edge.at === r : edge.at === t || edge.at === b;
          edge.name = wall?.name ?? (perimeter ? `${side} region edge` : `Region seam · ${side}`);
          edges.push(edge);
        }
      }
    }
    return edges;
  }

  function layerModel(id, origin, pitch, box, cover, walls) {
    const [left, top, right, bottom] = box;
    const exposed = Floor.clipOrtho(rectangle(box), cover);
    const area = areaOf(exposed) / 10000;
    const cuts = boundaryEdges(exposed, walls, box);
    if (!exposed.length) return { tiles: [], cuts, counts: { whole: 0, cut: 0, critical: 0 }, pitch, area, surfaceId: id };
    return Floor.grid(origin, pitch, right, bottom, cuts, (l, t, r, b) => {
      l = Math.max(l, left);
      t = Math.max(t, top);
      if (l >= r || t >= b) return [];
      return Floor.clipOrtho(rectangle([l, t, r, b]), cover);
    }, area, id);
  }

  function baseModel(project, room, boxes) {
    if (!boxes.length) return Floor.pattern(project.origin, project.pitch, project);
    return layerModel(floorId, project.origin, project.pitch, [0, 0, room.width, room.depth], [notch(room), ...boxes], room.walls);
  }

  function regionModel(region, room, box, cover) {
    return layerModel(region.id, region.origin, region.pitch, box, cover, room.walls);
  }

  function models(project) {
    const layers = regions(project), room = Floor.room(project);
    const boxes = layers.map(layer => bounds(layer, room));
    const result = new Map([[floorId, baseModel(project, room, boxes)]]);
    for (let i = 0; i < layers.length; i++) {
      result.set(layers[i].id, regionModel(layers[i], room, boxes[i], boxes.slice(i + 1)));
    }
    return result;
  }

  function model(project, id) {
    const layers = regions(project), room = Floor.room(project);
    if (id === floorId) return baseModel(project, room, layers.map(layer => bounds(layer, room)));
    const i = layers.findIndex(region => region.id === id);
    return i < 0 ? undefined : regionModel(layers[i], room, bounds(layers[i], room),
      layers.slice(i + 1).map(layer => bounds(layer, room)));
  }

  function sharedLength([l, t, r, b], peers) {
    const sides = [[], [], [], []];
    function add(index, lo, hi) {
      if (hi > lo) sides[index].push([lo, hi]);
    }
    for (const [pl, pt, pr, pb] of peers) {
      if (l === pr) add(0, Math.max(t, pt), Math.min(b, pb));
      if (r === pl) add(1, Math.max(t, pt), Math.min(b, pb));
      if (t === pb) add(2, Math.max(l, pl), Math.min(r, pr));
      if (b === pt) add(3, Math.max(l, pl), Math.min(r, pr));
    }
    let length = 0;
    for (const intervals of sides) {
      let end = -Infinity;
      for (const [lo, hi] of intervals.sort((a, b) => a[0] - b[0])) {
        if (hi > end) { length += hi - Math.max(lo, end); end = hi; }
      }
    }
    return length;
  }

  function relation(project, id) {
    const layers = regions(project), room = Floor.room(project);
    const boxes = layers.map(layer => bounds(layer, room));
    if (id === floorId) {
      const visible = Floor.clipOrtho(room.outline, boxes);
      return { overlapArea: 0, adjacentLength: 0, visibleArea: areaOf(visible) };
    }
    const i = layers.findIndex(region => region.id === id);
    if (i < 0) return undefined;
    const box = boxes[i];
    const authored = rectangle(box);
    const higher = boxes.slice(i + 1);
    const peers = boxes.filter((_, j) => i !== j);
    const visibleArea = areaOf(Floor.clipOrtho(authored, higher));
    const exclusiveArea = i > 0 ? areaOf(Floor.clipOrtho(authored, peers)) : visibleArea;
    return {
      overlapArea: Math.max(0, boxArea(box) - exclusiveArea),
      adjacentLength: sharedLength(box, peers),
      visibleArea
    };
  }

  function validate(project) {
    const layers = project.regions;
    if (layers === undefined) return null;
    if (!Array.isArray(layers) || layers.length > maxRegions) return `A floor can have up to ${maxRegions} tile regions.`;
    const room = Floor.room(project);
    const ids = new Set();
    for (const region of layers) {
      const { id, name, x, z, width, depth, origin, pitch, color } = region ?? {};
      if (typeof id !== 'string' || !/^region-[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id.slice(7))) || ids.has(id)) {
        return 'Tile regions must have unique region IDs.';
      }
      ids.add(id);
      if (typeof name !== 'string' || !name.trim() || name.length > 80 || /[\u0000-\u001f\u007f]/u.test(name)) {
        return 'The tile region name must contain 1–80 characters.';
      }
      if (![x, z, width, depth].every(Number.isFinite) || width <= 0 || depth <= 0) {
        return `${name} must have a positive width and depth and fit entirely inside Floor 1.`;
      }
      const box = bounds(region, room);
      const [l, t, r, b] = box;
      if (!(l >= 0 && t >= 0 && r > l && b > t && Floor.inside([r, b], project))) {
        return `${name} must have a positive width and depth at 0.001 cm precision and fit entirely inside Floor 1.`;
      }
      if (!Array.isArray(origin) || origin.length !== 2 || !Number.isFinite(origin[0]) || !Number.isFinite(origin[1]) ||
          !contains([coordinate(origin[0], room.width, room.returnX), coordinate(origin[1], room.depth, room.returnZ)], box)) {
        return `The starting point for ${name} must be inside its rectangle.`;
      }
      if (!Number.isFinite(pitch) || pitch < minPitch || pitch > maxPitch || typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
        return `${name} needs a tile size of ${minPitch}–${maxPitch} cm and a valid color.`;
      }
    }
    return null;
  }

  function create(project) {
    const layers = regions(project);
    if (layers.length >= maxRegions) return undefined;
    const room = Floor.room(project);
    const existing = layers.map(layer => bounds(layer, room));
    let sequence = 1;
    for (const { id } of layers) sequence = Math.max(sequence, Number(id.slice(7)) + 1);
    if (!Number.isSafeInteger(sequence)) {
      sequence = 1;
      while (get(project, `region-${sequence}`)) sequence++;
    }
    // Search both room arms for a default that leaves current work visible.
    let best, bestOverlap = Infinity;
    for (const [w, d] of [[room.width, room.returnZ], [room.returnX, room.depth]]) {
      const width = Math.min(120, w / 2), depth = Math.min(100, d / 2);
      for (const z of [(d - depth) / 2, 0, d - depth]) {
        for (const x of [(w - width) / 2, 0, w - width]) {
          const box = bounds({ x, z, width, depth }, room);
          const overlap = existing.length ? Math.max(0, boxArea(box) - areaOf(Floor.clipOrtho(rectangle(box), existing))) : 0;
          if (overlap >= bestOverlap) continue;
          bestOverlap = overlap;
          best = { x, z, width, depth };
        }
      }
    }
    const { x, z } = best;
    return { id: `region-${sequence}`, name: `Region ${sequence}`, ...best, origin: [x, z], pitch: project.pitch, color: '#a6aaa0' };
  }

  return { models, model, at, get, bounds, relation, validate, create };
})();
