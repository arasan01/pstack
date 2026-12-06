(() => {
  const M = window.ShelfModel;
  const plinth = 185;
  const epsilon = 1e-6;
  const radians = Math.PI / 180;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const fixed = n => Math.round(n * 100) / 100;
  const initialCamera = () => ({yaw: 23, pitch: 23, x: 0, y: 0, zoom: 100});

  function turn(camera, deltaYaw, deltaPitch) {
    camera.yaw = clamp(camera.yaw + deltaYaw, -75, 75);
    camera.pitch = clamp(camera.pitch + deltaPitch, 8, 69);
  }

  function projector(fixture, camera) {
    const levels = M.frontShelves(fixture);
    const floors = new Map(levels.map(s => [s.id, plinth + s.baseline]));
    const highest = levels.at(-1);
    const height = floors.get(highest.id) + highest.height;
    const a = camera.yaw * radians, b = camera.pitch * radians;
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b);
    const right = [ca, -sa, 0], down = [sa * sb, ca * sb, -cb];
    const eye = [sa * cb, ca * cb, sb];
    const point = world => [dot(world, right), dot(world, down)];
    const [cx, cy] = point([fixture.width / 2, fixture.depth / 2, height / 2]);
    const width = (Math.hypot(fixture.width, fixture.depth) + 220) * 100 / camera.zoom;
    const tall = (height * cb + (fixture.width * Math.abs(sa) + fixture.depth * ca) * sb + 190) * 100 / camera.zoom;
    const viewBox = `${cx + camera.x - width / 2} ${cy + camera.y - tall / 2} ${width} ${tall}`;
    function pointOnShelf(u, v, shelfId) {
      if (Math.abs(sb) < epsilon) return null;
      const along = (v + floors.get(shelfId) * cb) / sb;
      return {x: u * ca + along * sa, y: -u * sa + along * ca};
    }
    return {fixture, floors, height, point, eye, viewBox, pointOnShelf};
  }

  function face(vertices, material, owner, label = null, photo = null) {
    const normal = cross(sub(vertices[1], vertices[0]), sub(vertices[2], vertices[0]));
    const length = Math.hypot(...normal);
    for (let i = 0; i < 3; i++) normal[i] /= length;
    return {vertices, normal, offset: dot(normal, vertices[0]), material, owner, label, photo, labelFace: label ? vertices : null};
  }

  const rectangle = (x, y, w, d, z) => [[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]];
  function box(faces, x, y, z, w, d, h, material, owner = null) {
    const bottom = rectangle(x, y, w, d, z), top = rectangle(x, y, w, d, z + h);
    faces.push(face([...bottom].reverse(), material, owner), face(top, material, owner));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      faces.push(face([bottom[i], bottom[j], top[j], top[i]], material, owner));
    }
  }

  const ring = Array.from({length: 8}, (_, i) => {
    const angle = Math.PI * (i + .5) / 4, extent = Math.cos(Math.PI / 8);
    return [Math.cos(angle) / extent, Math.sin(angle) / extent];
  });
  const carton = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
  const profiles = {
    box: [[0, 1], [.37, 1], [.69, 1], [1, 1]],
    can: [[0, .9], [.04, 1], [.36, 1], [.7, 1], [.94, 1], [1, .86]],
    bottle: [[0, .88], [.07, 1], [.31, 1], [.57, 1], [.7, 1], [.84, .48], [.92, .43], [1, .43]]
  };
  const band = {box: 2, can: 3, bottle: 3};

  function unit(faces, p, boxSize, shelfZ, a, x, y) {
    const shape = a.form === 'box' ? carton : ring;
    const profile = profiles[a.form];
    const w = boxSize.unitWidth, d = boxSize.unitDepth;
    const rings = profile.map(([fraction, radius]) => shape.map(([x0, y0]) => {
      const [i, j] = p.turned ? [-y0, x0] : [x0, y0];
      return [x + w / 2 + i * (w / 2 - 1.5) * radius, y + d / 2 + j * (d / 2 - 1.5) * radius, shelfZ + fraction * boxSize.h];
    }));
    const cap = a.form === 'bottle' ? '#3c4248' : a.form === 'can' ? '#a9afb1' : a.color;
    faces.push(face([...rings[0]].reverse(), a.color, p), face(rings.at(-1), cap, p));
    for (let k = 1; k < rings.length; k++) {
      const prev = rings[k - 1], next = rings[k];
      for (let i = 0; i < shape.length; i++) {
        const j = (i + 1) % shape.length;
        const capBand = k === rings.length - 1 && a.form !== 'box';
        const branded = k === band[a.form];
        const label = branded && i === 1 ? a.code : null;
        faces.push(face([prev[i], prev[j], next[j], next[i]], capBand ? cap : a.color, p, label, branded ? .66 : null));
      }
    }
  }

  function packages(faces, projection, placements, preview) {
    for (const p of placements) {
      const footprint = M.footprint(p), a = M.product(p.sku), z = projection.floors.get(p.shelfId);
      if (preview && p.facings * p.rows > 240) {
        box(faces, p.x, p.y, z, footprint.w, footprint.d, footprint.h, a.color, p);
        continue;
      }
      for (let row = 0; row < p.rows; row++) for (let column = 0; column < p.facings; column++) {
        unit(faces, p, footprint, z, a, p.x + column * footprint.unitWidth, p.y + row * footprint.unitDepth);
      }
    }
  }

  // BSP splits only faces crossing a partition. Traversal then gives correct occlusion at any angle, unlike sorting face centers.
  function side(vertices, plane) {
    let mask = 0;
    for (const vertex of vertices) {
      const d = dot(plane.normal, vertex) - plane.offset;
      if (d > epsilon) mask |= 1;
      if (d < -epsilon) mask |= 2;
      if (mask === 3) break;
    }
    return mask;
  }

  function split(surface, plane) {
    const positive = [], negative = [];
    const vertices = surface.vertices;
    let a = vertices.at(-1), da = dot(plane.normal, a) - plane.offset;
    for (const b of vertices) {
      const db = dot(plane.normal, b) - plane.offset;
      if ((da > epsilon && db < -epsilon) || (da < -epsilon && db > epsilon)) {
        const t = da / (da - db);
        const intersection = a.map((coordinate, i) => coordinate + t * (b[i] - coordinate));
        positive.push(intersection);
        negative.push(intersection);
      }
      if (db >= -epsilon) positive.push(b);
      if (db <= epsilon) negative.push(b);
      a = b;
      da = db;
    }
    return [{...surface, vertices: positive}, {...surface, vertices: negative}];
  }

  function partition(faces) {
    if (!faces.length) return null;
    let plane = faces[0], best = Infinity;
    const candidates = Math.min(12, faces.length);
    for (let i = 0; i < candidates; i++) {
      const candidate = faces[Math.floor(i * faces.length / candidates)];
      let fore = 0, aft = 0, cut = 0;
      for (const surface of faces) {
        const mask = side(surface.vertices, candidate);
        if (mask === 1) fore++;
        if (mask === 2) aft++;
        if (mask === 3) cut++;
      }
      const cost = Math.abs(fore - aft) + 10 * cut;
      if (cost < best) {
        plane = candidate;
        best = cost;
      }
      if (!cost) break;
    }
    const coplanar = [], positive = [], negative = [];
    for (const surface of faces) {
      const mask = side(surface.vertices, plane);
      if (mask === 0) coplanar.push(surface);
      if (mask === 1) positive.push(surface);
      if (mask === 2) negative.push(surface);
      if (mask === 3) {
        const [front, back] = split(surface, plane);
        positive.push(front);
        negative.push(back);
      }
    }
    return {normal: plane.normal, coplanar, positive: partition(positive), negative: partition(negative)};
  }

  function paintOrder(tree, eye, visit) {
    if (!tree) return;
    const front = dot(tree.normal, eye) > 0;
    paintOrder(front ? tree.negative : tree.positive, eye, visit);
    for (const surface of tree.coplanar) if (dot(surface.normal, eye) > epsilon) visit(surface);
    paintOrder(front ? tree.positive : tree.negative, eye, visit);
  }

  function shade(hex, normal, tone = 1) {
    const strength = clamp(.83 + .13 * normal[0] + .04 * normal[1] + .25 * normal[2], .57, 1.08) * tone;
    const rgb = Number.parseInt(hex.slice(1), 16);
    return `rgb(${[16, 8, 0].map(shift => Math.min(255, Math.round(((rgb >> shift) & 255) * strength))).join(' ')})`;
  }

  const pointList = points => points.map(p => `${fixed(p[0])},${fixed(p[1])}`).join(' ');
  function inside(points, x, y) {
    let pos = false, neg = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [a, b] = points[j], [c, d] = points[i];
      const turn = (c - a) * (y - b) - (d - b) * (x - a);
      pos ||= turn > epsilon;
      neg ||= turn < -epsilon;
      if (pos && neg) return false;
    }
    return true;
  }

  function projectFaces(tree, projection) {
    const faces = [];
    paintOrder(tree, projection.eye, surface => {
      const points = surface.vertices.map(projection.point);
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, area = 0;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [x, y] = points[i];
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
        area += points[j][0] * y - x * points[j][1];
      }
      if (Math.abs(area) > epsilon) faces.push({surface, points, left, right, top, bottom, area: Math.abs(area)});
    });
    return faces;
  }

  function focusFaces(faces) {
    const anchors = new Map();
    for (let i = faces.length - 1; i >= 0; i--) {
      const face = faces[i], owner = face.surface.owner;
      if (!owner || (anchors.get(owner.id)?.area ?? 0) >= face.area) continue;
      let x = 0, y = 0;
      for (const point of face.points) { x += point[0]; y += point[1]; }
      x /= face.points.length; y /= face.points.length;
      const seen = (u, v) => {
        for (let j = i + 1; j < faces.length; j++) {
          const near = faces[j];
          if (u < near.left || u > near.right || v < near.top || v > near.bottom || !inside(near.points, u, v)) continue;
          return false;
        }
        return true;
      };
      if (seen(x, y) || face.points.some(([u, v]) => seen(x * .15 + u * .85, y * .15 + v * .85))) anchors.set(owner.id, face);
    }
    return anchors;
  }

  function brand(surface, points, projection, esc) {
    if (!surface.label) return '';
    const [a, b, c] = surface.labelFace;
    const width = sub(a, b), up = sub(c, b);
    const center = b.map((n, i) => n + width[i] / 2 + up[i] * .5);
    const [x, y] = projection.point(center);
    const [u, v] = projection.point(width.map(n => n * .32));
    const [p, q] = projection.point(up.map(n => n * -.55));
    if (![-1, 1].every(s => [-1, 1].every(t => inside(points, x + s * u + t * p, y + s * v + t * q)))) return '';
    return `<text class="ed-orbit-brand" aria-hidden="true" x="0" y=".3" transform="matrix(${[u, v, p, q, x, y].map(fixed).join(' ')})">${esc(surface.label)}</text>`;
  }

  const fixtures = new WeakMap();
  function fixtureScene(projection, placements) {
    const {fixture: f, height, floors} = projection;
    let cached = fixtures.get(f);
    if (cached?.placements === placements) return cached;
    const faces = [];
    box(faces, 0, 0, 0, f.width, f.depth, plinth, '#a5a9ad', {shelf: floors.keys().next().value});
    box(faces, -16, -24, 0, f.width + 32, 24, height, '#d9dcdf');
    for (const [id, z] of floors) {
      if (z === plinth) continue;
      box(faces, 0, 0, z - 23, f.width, f.depth, 23, '#c8ccd0', {shelf: id});
    }
    packages(faces, projection, placements, false);
    cached = {placements, tree: partition(faces)};
    fixtures.set(f, cached);
    return cached;
  }

  function dimensionsMarkup(projection) {
    const {fixture: {width, depth}, height, point} = projection;
    const lines = [
      [[0, depth + 33, -32], [width, depth + 33, -32], width, 28],
      [[-33, 0, -32], [-33, depth, -32], depth, 28],
      [[-55, -24, 0], [-55, -24, height], height, -18]
    ];
    return `<g class="ed-orbit-dimensions" aria-hidden="true">${lines.map(([a, b, mm, yOffset]) => {
      const [x1, y1] = point(a), [x2, y2] = point(b);
      const length = Math.hypot(x2 - x1, y2 - y1), dx = (y2 - y1) * 11 / length, dy = (x1 - x2) * 11 / length;
      return `<path d="M${x1} ${y1}L${x2} ${y2}M${x1 - dx} ${y1 - dy}l${2 * dx} ${2 * dy}M${x2 - dx} ${y2 - dy}l${2 * dx} ${2 * dy}"/><text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + yOffset}">${mm} mm</text>`;
    }).join('')}</g>`;
  }

  function scene(projection, placements, {selected, highlight, shelfId, esc, images = true, dimensions = false}) {
    const cache = fixtureScene(projection, placements);
    const eye = projection.eye;
    if (!cache.eye || eye.some((v, i) => v !== cache.eye[i])) {
      cache.eye = eye;
      cache.faces = projectFaces(cache.tree, projection);
      cache.anchors = focusFaces(cache.faces);
    }
    const {faces, anchors} = cache;
    const markup = faces.map(item => {
      const {points, surface} = item, p = surface.owner;
      const fill = shade(surface.material, surface.normal, images ? surface.photo ?? 1 : 1);
      if (!p?.id) return `<polygon class="ed-orbit-fixture${p?.shelf === shelfId ? ' current-shelf' : ''}" style="--orbit-fill:${fill}" points="${pointList(points)}"/>`;
      const on = p.id === selected;
      const attrs = anchors.get(p.id) === item
        ? ` tabindex="0" role="button" aria-pressed="${on}" data-ed-focus="pick:${esc(p.id)}" aria-label="${esc(M.product(p.sku).name)}, Shelf ${esc(p.shelfId)}, ${M.decimal(p.x)} millimetres from left, ${M.decimal(p.y)} from back, ${p.facings} facings, ${p.rows} rows"`
        : ' aria-hidden="true"';
      return `<polygon class="ed-hit ed-orbit-package${on ? ' selected' : p.sku === highlight ? ' related' : ''}" data-ed-pick="${esc(p.id)}" data-ed-sku-geometry="${esc(p.sku)}" data-ed-orbit-shelf="${esc(p.shelfId)}"${attrs} style="--orbit-fill:${fill}" points="${pointList(points)}"/>${images ? brand(surface, points, projection, esc) : ''}`;
    }).join('');
    return markup + (dimensions ? dimensionsMarkup(projection) : '');
  }

  function draft(projection, placements, {invalid, outlineOnly = false}) {
    if (!placements.length) return '';
    const outlines = placements.map(p => {
      const {w, d} = M.footprint(p);
      const plane = rectangle(p.x, p.y, w, d, projection.floors.get(p.shelfId));
      return `<polygon class="ed-orbit-draft-footprint" points="${pointList(plane.map(projection.point))}"/>`;
    }).join('');
    let solids = '';
    if (!outlineOnly) {
      const faces = [];
      packages(faces, projection, placements, true);
      const markup = projectFaces(partition(faces), projection).map(({surface, points}) =>
        `<polygon style="--orbit-fill:${shade(surface.material, surface.normal, surface.photo ?? 1)}" points="${pointList(points)}"/>`).join('');
      solids = `<g class="ed-orbit-draft-solids">${markup}</g>`;
    }
    return `<g class="ed-orbit-draft${invalid ? ' invalid' : ''}" aria-hidden="true">${solids}${outlines}</g>`;
  }

  window.ShelfOrbit = {initialCamera, turn, projector, scene, draft};
})();
