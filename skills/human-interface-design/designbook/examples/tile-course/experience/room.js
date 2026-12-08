'use strict';

const Floor = (() => {
  const height = 248, maxRoomSpan = 2000;
  const pitch = 60, minimum = 15, snapStep = 5;
  const floorId = 'Floor 1';
  const roomHeight = project => round(project?.wallHeight ?? height);
  const wallNames = ['North · door', 'East wall', 'Return · head', 'Return · jamb', 'South wall', 'West wall'];
  const legacyDoor = { id: 'door-1', kind: 'door', wall: wallNames[0], start: 90, width: 84, bottom: 0, height: 211 };
  const doorAngle = 36 * Math.PI / 180;
  const doorCos = Math.cos(doorAngle), doorSin = Math.sin(doorAngle);
  const defaultOpenings = [legacyDoor];
  function apertureSpecs(project) {
    if (project?.openings !== undefined) return project.openings;
    const width = project?.doorWidth ?? legacyDoor.width;
    return width === legacyDoor.width ? defaultOpenings : [{ ...legacyDoor, width }];
  }
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const round = n => Math.round(n * 1000) / 1000;
  const rectangle = (l, t, r, b) => [[l, t], [r, t], [r, b], [l, b]];
  const rect = (l, t, r, b) => l < r && t < b ? rectangle(l, t, r, b) : null;
  const point3 = ([x, z], y = 0) => [x, y, z];
  const wallFace = (a, b, top = height, bottom = 0) => [point3(a, bottom), point3(b, bottom), point3(b, top), point3(a, top)];
  const delta = (a, b) => a.map((n, i) => n - b[i]);
  const scalar = (v, n) => v.map(x => x * n);
  const add = (a, b, s = 1) => a.map((n, i) => n + b[i] * s);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = v => scalar(v, 1 / Math.hypot(...v));

  function edge(name, a, b, inward) {
    const axis = a[0] === b[0] ? 0 : 1, tangent = 1 - axis;
    const start = Math.min(a[tangent], b[tangent]), end = Math.max(a[tangent], b[tangent]);
    return { name, a, b, axis, tangent, inward: inward ?? (axis === 0 ? -Math.sign(b[1] - a[1]) : Math.sign(b[0] - a[0])), at: a[axis], start, end, length: round(end - start) };
  }
  function roomGeometry(width, depth, returnX, returnZ) {
    const outline = [[0, 0], [width, 0], [width, returnZ], [returnX, returnZ], [returnX, depth], [0, depth]];
    const walls = wallNames.map((name, i) => edge(name, outline[i], outline[(i + 1) % outline.length]));
    const area = (width * depth - (width - returnX) * (depth - returnZ)) / 10000;
    return { width, depth, returnX, returnZ, outline, walls, area };
  }

  const defaultRoom = roomGeometry(407, 314, 265, 196);
  const { width, depth, returnX, returnZ, outline, walls } = defaultRoom;
  let lastRoom = defaultRoom;
  function room(project) {
    if (!project?.room) return defaultRoom;
    const width = round(project.room.width), depth = round(project.room.depth);
    const returnX = round(project.room.returnX), returnZ = round(project.room.returnZ);
    if (width !== lastRoom.width || depth !== lastRoom.depth || returnX !== lastRoom.returnX || returnZ !== lastRoom.returnZ) {
      lastRoom = roomGeometry(width, depth, returnX, returnZ);
    }
    return lastRoom;
  }
  const wallByName = (name, project) => room(project).walls[wallNames.indexOf(name)];

  function inside([x, z], project) {
    const { width, depth, returnX, returnZ } = room(project);
    return x >= 0 && z >= 0 && x <= width && z <= depth && (x <= returnX || z <= returnZ);
  }

  function fitRect({ x, z, width, depth }, project) {
    // The far corner rules out crossing either outer wall or the L-shaped notch.
    return [x, z, width, depth].every(Number.isFinite) && x >= 0 && z >= 0 && width > 0 && depth > 0 &&
      inside([x + width, z + depth], project);
  }

  const apertureBounds = ({ start, bottom, end, top }) => [start, bottom, end, top];
  function apertureBox({ start, width, bottom, height }) {
    const end = round(start + width), top = round(bottom + height);
    return { start: round(start), bottom: round(bottom), end, top };
  }

  function doorPose(wall, start, width) {
    const [x, , z] = wallPoint(wall, [start, 0]);
    const hinge = [x, z], leafEnd = [x, z];
    const heading = Math.sign(wall.b[wall.tangent] - wall.a[wall.tangent]);
    leafEnd[wall.tangent] += heading * width * doorCos;
    leafEnd[wall.axis] += wall.inward * width * doorSin;
    return { hinge, leafEnd, heading };
  }

  function doorSwingFits(wall, start, width, room) {
    const { hinge, leafEnd: [x, z], heading } = doorPose(wall, start, width);
    const epsilon = 1e-9;
    // Along the wall the sector stays within its jambs; maximum inward
    // reach is at the open tip. Only the L's notch needs a sector test.
    if (x < -epsilon || z < -epsilon || x > room.width + epsilon || z > room.depth + epsilon) return false;
    const lo = [room.returnX, room.returnZ], hi = [room.width, room.depth];
    const u1 = (lo[wall.tangent] - hinge[wall.tangent]) * heading;
    const u2 = (hi[wall.tangent] - hinge[wall.tangent]) * heading;
    const v1 = (lo[wall.axis] - hinge[wall.axis]) * wall.inward;
    const v2 = (hi[wall.axis] - hinge[wall.axis]) * wall.inward;
    // In hinge coordinates the sector is a disk clipped by 0 ≤ v ≤ u tan(36°).
    // Find the notch point nearest the hinge that satisfies the angle bounds.
    const v = Math.max(0, Math.min(v1, v2));
    const u = Math.max(0, Math.min(u1, u2), v * doorCos / doorSin);
    const entersNotch = u < Math.max(u1, u2) - epsilon && v < Math.max(v1, v2) - epsilon &&
      Math.hypot(u, v) < width - epsilon;
    return !entersNotch;
  }

  function openings(project, wallName) {
    const result = [];
    const walls = room(project).walls;
    for (const spec of apertureSpecs(project)) {
      if (wallName !== undefined && spec.wall !== wallName) continue;
      const { kind } = spec, { start, bottom, end, top } = apertureBox(spec);
      const width = round(end - start), height = round(top - bottom);
      const open = { ...spec, start, bottom, width, height, end, top };
      if (kind === 'door') {
        const wall = walls[wallNames.indexOf(spec.wall)];
        const { hinge, leafEnd } = doorPose(wall, start, width);
        const clearance = Math.min(1, height / 5), head = Math.min(4, height / 5);
        Object.assign(open, { leafEnd, angle: doorAngle, face: wallFace(hinge, leafEnd, top - head, bottom + clearance) });
      }
      result.push(open);
    }
    return result;
  }

  const opening = project => openings(project).find(aperture => aperture.kind === 'door');
  const door = opening(), { leafEnd, face: doorFace } = door;

  function tileIntersection(l, t, r, b, { returnX, returnZ }) {
    if (t >= returnZ) return rect(l, t, Math.min(r, returnX), b);
    if (b <= returnZ || r <= returnX) return rect(l, t, r, b);
    if (l >= returnX) return rect(l, t, r, returnZ);
    return [[l, t], [r, t], [r, returnZ], [returnX, returnZ], [returnX, b], [l, b]];
  }

  function signedArea(points) {
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    return area / 2;
  }

  function inRing(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[j], [bx, by] = ring[i];
      if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
    }
    return inside;
  }

  // Subtract [left, bottom, right, top] rectangles. Each returned shape is one
  // edge-connected piece; enclosed holes are separate, oppositely wound rings.
  function clipOrtho(polygon, holes) {
    if (!polygon?.length) return [];
    if (polygon.some(([x, y]) => x !== round(x) || y !== round(y))) {
      polygon = polygon.map(([x, y]) => [round(x), round(y)]);
      if (signedArea(polygon) === 0) return [];
    }
    if (!holes.length) return [{ polygon }];
    const x = polygon.map(p => p[0]), y = polygon.map(p => p[1]);
    const left = Math.min(...x), right = Math.max(...x), bottom = Math.min(...y), top = Math.max(...y);
    const masks = [];
    for (const [l, b, r, t] of holes) {
      const minX = Math.max(left, round(l)), maxX = Math.min(right, round(r));
      const minY = Math.max(bottom, round(b)), maxY = Math.min(top, round(t));
      if (minX >= maxX || minY >= maxY) continue;
      x.push(minX, maxX);
      y.push(minY, maxY);
      masks.push([minX, minY, maxX, maxY]);
    }
    if (!masks.length) return [{ polygon }];
    const xs = [...new Set(x)].sort((a, b) => a - b), ys = [...new Set(y)].sort((a, b) => a - b);
    const stride = xs.length, cols = stride - 1, rows = ys.length - 1;
    const cells = new Uint8Array(cols * rows);
    const midX = xs.slice(1).map((v, i) => (xs[i] + v) / 2);
    const midY = ys.slice(1).map((v, i) => (ys[i] + v) / 2);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const u = midX[i], v = midY[j];
      cells[j * cols + i] = inRing(u, v, polygon) && !masks.some(([l, b, r, t]) => u > l && u < r && v > b && v < t);
    }

    const edges = new Map(), step = [1, stride, -1, -stride];
    function boundary(vertex, direction, i, j) {
      edges.set(vertex * 4 + direction, [midX[i], midY[j]]);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      if (!cells[k]) continue;
      const v = j * stride + i;
      if (j === 0 || !cells[k - cols]) boundary(v, 0, i, j);
      if (i === cols - 1 || !cells[k + 1]) boundary(v + 1, 1, i, j);
      if (j === rows - 1 || !cells[k + cols]) boundary(v + stride + 1, 2, i, j);
      if (i === 0 || !cells[k - 1]) boundary(v + stride, 3, i, j);
    }
    const outside = [], inside = [];
    for (const [start, sample] of edges) {
      const ring = [];
      let cursor = start, previous = -1;
      do {
        const direction = cursor % 4, vertex = (cursor - direction) / 4;
        if (direction !== previous) ring.push([xs[vertex % stride], ys[Math.floor(vertex / stride)]]);
        previous = direction;
        edges.delete(cursor);
        const next = (vertex + step[direction]) * 4;
        // Keep material on the right at a corner shared by diagonal cells.
        for (const turn of [1, 0, 3]) {
          cursor = next + (direction + turn) % 4;
          if (cursor === start || edges.has(cursor)) break;
        }
      } while (cursor !== start);
      if (previous === start % 4) ring.shift();
      const area = signedArea(ring);
      if (area > 0) outside.push({ polygon: ring, area });
      else inside.push({ ring, sample });
    }
    for (const { ring, sample: [x, y] } of inside) {
      let owner;
      for (const piece of outside) {
        if ((!owner || piece.area < owner.area) && inRing(x, y, piece.polygon)) owner = piece;
      }
      (owner.holes ??= []).push(ring);
    }
    return outside.map(({ area, ...shape }) => shape);
  }

  function recordCuts(edge, tile, rings, size) {
    const { axis, tangent, at, start, end, inward, pieces } = edge;
    for (let i = 0; i < tile.length; i++) {
      const a = tile[i], b = tile[(i + 1) % tile.length];
      if (a[axis] !== at || b[axis] !== at) continue;
      const lo = Math.max(start, Math.min(a[tangent], b[tangent]));
      const hi = Math.min(end, Math.max(a[tangent], b[tangent]));
      if (lo >= hi) continue;
      const breaks = [lo, hi];
      for (const ring of rings) {
        for (const point of ring) {
          const u = point[tangent];
          if (u > lo && u < hi) breaks.push(u);
        }
      }
      const sections = [...new Set(breaks)].sort((x, y) => x - y);
      for (let k = 1; k < sections.length; k++) {
        const section = (sections[k - 1] + sections[k]) / 2;
        let distance = Infinity;
        for (const ring of rings) {
          for (let j = 0; j < ring.length; j++) {
            const c = ring[j], d = ring[(j + 1) % ring.length];
            if (Math.min(c[tangent], d[tangent]) >= section || Math.max(c[tangent], d[tangent]) <= section) continue;
            const span = (c[axis] - at) * inward;
            if (span > 0) distance = Math.min(distance, span);
          }
        }
        if (distance >= size - 1e-6) continue;
        const w = round(distance);
        pieces.push({ lo: sections[k - 1], hi: sections[k], width: w });
        edge.width = edge.width === null ? w : Math.min(edge.width, w);
      }
    }
  }

  function grid([x, y], size, w, h, boundaries, intersect, area, surfaceId) {
    const tiles = [], cuts = boundaries.map(wall => ({ ...wall, pieces: [], width: null }));
    const counts = { whole: 0, cut: 0, critical: 0 };
    if (!(size > 0 && Number.isFinite(size))) return { tiles, cuts, counts, pitch: size, area, surfaceId };
    for (let row = Math.floor(-y / size); round(y + row * size) < h; row++) {
      const y0 = round(y + row * size), y1 = round(y + (row + 1) * size);
      if (y1 <= 0) continue;
      for (let col = Math.floor(-x / size); round(x + col * size) < w; col++) {
        const x0 = round(x + col * size), x1 = round(x + (col + 1) * size);
        if (x1 <= 0) continue;
        const pen = (Math.imul(col, 17) ^ Math.imul(row, 13)) & 7;
        for (const piece of intersect(Math.max(0, x0), Math.max(0, y0), Math.min(w, x1), Math.min(h, y1))) {
          const polygon = piece.polygon ?? piece, holes = piece.holes;
          const area = Math.abs(signedArea(polygon)) - (holes?.reduce((total, ring) => total + Math.abs(signedArea(ring)), 0) ?? 0);
          const rings = holes ? [polygon, ...holes] : [polygon];
          let severity = area < size * size - size * 0.002 ? 'cut' : 'whole';
          for (const boundary of cuts) {
            const first = boundary.pieces.length;
            for (const ring of rings) recordCuts(boundary, ring, rings, size);
            for (let i = first; i < boundary.pieces.length; i++) {
              if (boundary.pieces[i].width < minimum) severity = 'critical';
            }
          }
          const tile = { polygon, tone: pen, cut: severity };
          if (holes) tile.holes = holes;
          tiles.push(tile);
          counts[severity]++;
        }
      }
    }
    return { tiles, cuts, pitch: size, area, counts, surfaceId };
  }

  function pattern(origin, size = pitch, project) {
    const shape = room(project);
    return grid(origin, size, shape.width, shape.depth, shape.walls, (l, t, r, b) => {
      const polygon = tileIntersection(l, t, r, b, shape);
      return polygon ? [polygon] : [];
    }, shape.area, floorId);
  }

  function wallPattern(id, origin = [0, 0], size = pitch, project) {
    const { length } = wallByName(id, project), height = roomHeight(project);
    const apertures = openings(project, id), holes = apertures.map(apertureBounds);
    const boundary = [edge('Left', [0, height], [0, 0]), edge('Ceiling', [length, height], [0, height]), edge('Right', [length, 0], [length, height]), edge('Floor', [0, 0], [length, 0])];
    let area = length * height;
    const doors = apertures.filter(open => open.kind === 'door').length;
    for (const { kind, id, start, end, bottom, top, width, height } of apertures) {
      const title = kind === 'door' ? (doors === 1 ? 'Door' : `Door ${id}`) : `Window ${id}`;
      boundary.push(edge(`${title} · left jamb`, [start, bottom], [start, top]),
        edge(`${title} · right jamb`, [end, top], [end, bottom]),
        edge(`${title} · head`, [start, top], [end, top]));
      if (bottom > 0) boundary.push(edge(`${title} · sill`, [end, bottom], [start, bottom]));
      area -= width * height;
    }
    return grid(origin, size, length, height, boundary, (l, b, r, t) => {
      const pieces = clipOrtho(rectangle(l, b, r, t), holes);
      // Keep the established vertex order for tiles notched above a lone ground-level door.
      if (apertures.length === 1 && apertures[0].kind === 'door' && b < apertures[0].top &&
          t > apertures[0].top && r > apertures[0].start && l < apertures[0].end) {
        const ring = pieces[0].polygon;
        const first = ring.findIndex(([x, y]) => x === l && y === t);
        if (first > 0) pieces[0].polygon = ring.slice(first).concat(ring.slice(0, first));
      }
      return pieces;
    }, area / 10000, id);
  }

  function validPoint(id, p, project) {
    if (id === floorId) return inside(p, project);
    const [u, y] = p, wall = wallByName(id, project), h = roomHeight(project);
    if (!wall || !(u >= 0 && u <= wall.length && y >= 0 && y <= h)) return false;
    // A point belongs to the wall if at least one adjacent quadrant has
    // material. This also rejects a seam shared by two touching openings.
    function adjacent(value, low, high) {
      if (value < low || value > high) return 0;
      return Number(value > low) | (Number(value < high) << 1);
    }
    const horizontal = adjacent(u, 0, wall.length);
    let material = (y > 0 ? horizontal : 0) | (y < h ? horizontal << 2 : 0);
    for (const open of apertureSpecs(project)) {
      if (open.wall !== id) continue;
      const { start, end, bottom, top } = apertureBox(open);
      const along = adjacent(u, start, end), vertical = adjacent(y, bottom, top);
      if (vertical & 1) material &= ~along;
      if (vertical & 2) material &= ~(along << 2);
      if (!material) return false;
    }
    return material !== 0;
  }

  function validateRoom(project) {
    const shape = room(project), { width, depth, returnX, returnZ, walls } = shape, h = roomHeight(project);
    const source = project?.room ?? shape;
    if (project?.room === null || ![source.width, source.depth, source.returnX, source.returnZ].every(Number.isFinite) ||
        !(0 < returnX && returnX < width && 0 < returnZ && returnZ < depth) ||
        width > maxRoomSpan || depth > maxRoomSpan) {
      return 'Enter a positive room width and depth up to 2,000 cm and place the return strictly inside the room.';
    }
    if (!Number.isFinite(project?.wallHeight ?? h) || h < 220 || h > 300) return 'The shared wall height must be 220–300 cm.';
    const specs = apertureSpecs(project), ids = new Set();
    if (!Array.isArray(specs)) return 'The room openings must be a list.';
    const placed = [];
    for (const spec of specs) {
      if (!spec || typeof spec.id !== 'string' || !spec.id.trim() || ids.has(spec.id) ||
          (spec.kind !== 'door' && spec.kind !== 'window')) return 'Each opening needs a unique ID and must be a door or a window.';
      const { id, kind, wall } = spec, side = walls[wallNames.indexOf(wall)];
      const { start, end, bottom, top } = apertureBox(spec);
      if (!side || ![spec.start, spec.width, spec.bottom, spec.height].every(Number.isFinite) ||
          start < 0 || end <= start || end > side.length || bottom < 0 || top <= bottom || top > h) {
        return `Opening ${id} does not fit on its wall.`;
      }
      if (kind === 'door') {
        if (bottom !== 0) return `Door ${id} must start at floor level.`;
        if (!doorSwingFits(side, start, round(end - start), shape)) return `Door ${id} swings outside the room.`;
      }
      if (placed.some(other => other.wall === wall && start < other.end && end > other.start && bottom < other.top && top > other.bottom)) {
        return `Opening ${id} overlaps another opening on ${wall}.`;
      }
      ids.add(id);
      placed.push({ wall, start, end, bottom, top });
    }
    if (project?.origin !== undefined && (!Array.isArray(project.origin) || project.origin.length !== 2 ||
        !project.origin.every(Number.isFinite) || !inside(project.origin, project))) return 'The floor starting point is outside Floor 1.';
    for (const [name, point] of Object.entries(project?.wallOrigins ?? {})) {
      if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite) || !validPoint(name, point, project)) {
        return `The starting point is outside the tiled surface of ${name}.`;
      }
    }
    for (const { id, kind, height, ...footprint } of project?.objects ?? []) {
      if (!fitRect(footprint, project) || !Number.isFinite(height) || height <= 0 || height > h) return `Sanitary object ${id ?? kind} does not fit inside the room.`;
    }
    for (const [name, border] of Object.entries(project?.wallBorders ?? {})) {
      if (!wallNames.includes(name) || round(border.height) > h) return `The border on ${name} does not fit the wall height.`;
    }
    for (const name of Object.keys(project?.wallEdges ?? {})) {
      if (!(walls[wallNames.indexOf(name)]?.length >= 2.4)) return `The edge profile on ${name} does not fit the wall.`;
    }
    return null;
  }

  function snap(point, origin, size = pitch, project, surfaceId = floorId) {
    function snapAxis(n, base) {
      const joint = base + Math.round((n - base) / size) * size;
      return Math.abs(n - joint) < 1.7 ? joint : Math.round(n / snapStep) * snapStep;
    }
    const [x, y] = point;
    if (surfaceId !== floorId) {
      const wall = wallByName(surfaceId, project);
      const p = [clamp(snapAxis(x, origin[0]), 0, wall.length), clamp(snapAxis(y, origin[1]), 0, roomHeight(project))];
      return validPoint(surfaceId, p, project) ? p : point.map(round);
    }
    const { width, depth, returnX, outline, walls } = room(project);
    const candidates = outline.slice();
    for (const open of openings(project)) {
      if (open.kind !== 'door') continue;
      const wall = walls[wallNames.indexOf(open.wall)];
      for (const u of [open.start, open.end]) {
        const [x, , z] = wallPoint(wall, [u, 0]);
        candidates.push([x, z]);
      }
      candidates.push(open.leafEnd);
    }
    let distance = 3.5, anchor = null;
    for (const candidate of candidates) {
      const d = Math.hypot(x - candidate[0], y - candidate[1]);
      if (d < distance) { distance = d; anchor = candidate; }
    }
    if (anchor) return anchor.map(round);
    for (const { axis, tangent, at, start, end } of walls) {
      const b = clamp(point[tangent], start, end), d = Math.hypot(point[axis] - at, point[tangent] - b);
      if (d >= distance) continue;
      distance = d;
      const u = clamp(snapAxis(b, origin[tangent]), start, end);
      anchor = axis === 0 ? [at, u] : [u, at];
    }
    if (anchor) return anchor.map(round);
    const p = [clamp(snapAxis(x, origin[0]), 0, width), clamp(snapAxis(y, origin[1]), 0, depth)];
    return (inside(p, project) ? p : [returnX, p[1]]).map(round);
  }

  function camera({ yaw, tilt, projection, zoom = 1, target = [201, 47, 151], distance = 680 }, w, h) {
    const cosTilt = Math.cos(tilt);
    const eye = add(target, [Math.sin(yaw) * cosTilt, Math.sin(tilt), Math.cos(yaw) * cosTilt], distance);
    const forward = unit(delta(target, eye)), right = [Math.cos(yaw), 0, -Math.sin(yaw)], up = cross(right, forward);
    const focal = Math.min(w * 1.22, h * 1.45) * zoom;
    const ox = w / 2, oy = h * 0.51, parallel = projection === 'Parallel';
    function project(p) {
      const v = delta(p, eye), z = dot(v, forward), scale = focal / (parallel ? distance : z);
      return [ox + dot(v, right) * scale, oy - dot(v, up) * scale, z];
    }
    function ray(x, y) {
      const screen = add(scalar(right, (x - ox) / focal), up, (oy - y) / focal);
      return parallel ? [add(eye, screen, distance), forward] : [eye, add(forward, screen)];
    }
    function sees(wall) {
      const axis = wall.axis === 0 ? 0 : 2;
      return (parallel ? -forward[axis] : eye[axis] - wall.at) * wall.inward > 1e-8;
    }
    return { project, ray, sees, eye };
  }

  function wallSections(length, height, apertures) {
    const masks = apertures.filter(open => open.bottom < height);
    if (!masks.length) return [{ start: 0, end: length, bottom: 0, top: height }];
    const breaks = [...new Set([0, length, ...masks.flatMap(({ start, end }) => [start, end])])].sort((a, b) => a - b);
    masks.sort((a, b) => a.bottom - b.bottom);
    const sections = [];
    let previous = [];
    for (let i = 1; i < breaks.length; i++) {
      const start = breaks[i - 1], end = breaks[i], spans = [];
      let bottom = 0;
      for (const open of masks) {
        if (open.start >= end || open.end <= start) continue;
        if (open.bottom > bottom) spans.push([bottom, open.bottom]);
        bottom = Math.max(bottom, open.top);
      }
      if (bottom < height) spans.push([bottom, height]);
      previous = spans.map(([bottom, top]) => {
        const continuation = previous.find(run => run.bottom === bottom && run.top === top);
        if (continuation) {
          continuation.end = end;
          return continuation;
        }
        const run = { start, end, bottom, top };
        sections.push(run);
        return run;
      });
    }
    return sections;
  }

  function visibleWalls(camera, project) {
    const h = roomHeight(project), apertures = openings(project);
    return room(project).walls.filter(camera.sees).map(wall => ({
      wall,
      faces: wallSections(wall.length, h, apertures.filter(open => open.wall === wall.name)).map(({ start, end, bottom, top }) => [
        wallPoint(wall, [start, bottom]), wallPoint(wall, [end, bottom]),
        wallPoint(wall, [end, top]), wallPoint(wall, [start, top])
      ])
    }));
  }

  function wallPoint(wall, [u, y]) {
    if (u === wall.length) return point3(wall.b, y);
    const axis = wall.tangent === 0 ? 0 : 2;
    const point = point3(wall.a, y);
    point[axis] += Math.sign(wall.b[wall.tangent] - wall.a[wall.tangent]) * u;
    return point;
  }

  function objectFaces({ x, z, width: w, depth: d, height: h }) {
    const ring = rectangle(x, z, x + w, z + d);
    return [ring.map(p => point3(p, h)), ...ring.map((a, i) => wallFace(a, ring[(i + 1) % 4], h))];
  }

  function faceHit(face, from, direction, before) {
    const u = delta(face[1], face[0]), v = delta(face[3], face[0]), n = cross(u, v);
    const divisor = dot(n, direction);
    if (Math.abs(divisor) < 1e-8) return null;
    const t = dot(n, delta(face[0], from)) / divisor;
    if (t < 0 || t >= before) return null;
    const point = add(from, direction, t), relative = delta(point, face[0]);
    const su = dot(relative, u), sv = dot(relative, v);
    return su >= 0 && sv >= 0 && su <= dot(u, u) && sv <= dot(v, v) ? { point, t } : null;
  }

  function hit(camera, x, y, project, visible = visibleWalls(camera, project)) {
    const [from, vector] = camera.ray(x, y);
    let best = Infinity, result = null;
    if (vector[1] < 0) {
      const t = -from[1] / vector[1], world = add(from, vector, t), point = [world[0], world[2]];
      if (t >= 0 && inside(point, project)) { best = t; result = { surfaceId: floorId, point }; }
    }
    for (const { wall, faces } of visible) {
      for (const face of faces) {
        const match = faceHit(face, from, vector, best);
        if (!match) continue;
        best = match.t;
        const axis = wall.axis === 0 ? 2 : 0;
        result = { surfaceId: wall.name, point: [Math.abs(match.point[axis] - wall.a[wall.tangent]), match.point[1]] };
      }
    }
    for (const open of openings(project)) {
      if (open.face && visible.some(({ wall }) => wall.name === open.wall) && faceHit(open.face, from, vector, best)) return null;
    }
    for (const object of project?.objects ?? []) {
      if (objectFaces(object).some(face => faceHit(face, from, vector, best))) return null;
    }
    return result;
  }
  function pick(camera, x, y, project) {
    const result = hit(camera, x, y, project);
    return result?.surfaceId === floorId ? result.point : null;
  }

  function borderRuns(name, project) {
    const border = project?.wallBorders?.[name];
    if (!border) return [];
    const { length } = wallByName(name, project);
    const height = Math.min(roomHeight(project), round(border.height));
    return wallSections(length, height, openings(project, name))
      .map(run => ({ ...run, pieces: Math.ceil((run.end - run.start - 1e-9) / border.pitch) }));
  }

  return { width, depth, returnX, returnZ, height, roomHeight, pitch, minimum, snapStep, outline, walls, door, doorFace, leafEnd,
    room, inside, fitRect, validateRoom, validPoint, snap, clipOrtho, edge, grid, pattern, wallPattern, point3, wallFace, wallPoint,
    wallByName, opening, openings, borderRuns, objectFaces, camera, visibleWalls, hit, pick };
})();
