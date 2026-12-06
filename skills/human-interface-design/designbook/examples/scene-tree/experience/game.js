(() => {
  'use strict';

  const TICK = 1 / 60;
  const DEFAULT_RADIUS = 0.30;
  const HEIGHT = 1.35;
  const CAMERA = [0, 0.8, 0.6];
  const UP = [0, 0.6, -0.8];
  const DEFAULT_SPAWN = [0, 0, 4];
  const DIRECTIONS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
  const KEY_DIRECTION = {
    w: 'up', a: 'left', s: 'down', d: 'right',
    arrowup: 'up', arrowleft: 'left', arrowdown: 'down', arrowright: 'right',
  };
  const FACES = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]];
  const EDGES = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const project = p => [p[0], -dot(p, UP), dot(p, CAMERA)];

  function boxTransform({ position, rotation, scale, basis }) {
    if (!basis) {
      const [a, b, c] = rotation.map(d => d * Math.PI / 180);
      const [sa, sb, sc] = [Math.sin(a), Math.sin(b), Math.sin(c)];
      const [ca, cb, cc] = [Math.cos(a), Math.cos(b), Math.cos(c)];
      // Godot's default Euler order is YXZ: apply the local Z, then X, then Y.
      basis = [
        [cb * cc + sb * sa * sc, ca * sc, -sb * cc + cb * sa * sc],
        [-cb * sc + sb * sa * cc, ca * cc, sb * sc + cb * sa * cc],
        [sb * ca, -sa, cb * ca],
      ].map((axis, i) => axis.map(value => value * scale[i]));
    }
    return (offset, size) => Array.from({ length: 8 }, (_, i) => {
      const x = offset[0] + size[0] * (i & 1 ? 0.5 : -0.5);
      const y = offset[1] + size[1] * (i & 2 ? 0.5 : -0.5);
      const z = offset[2] + size[2] * (i & 4 ? 0.5 : -0.5);
      return position.map((value, axis) => value + basis[0][axis] * x + basis[1][axis] * y + basis[2][axis] * z);
    });
  }

  function visibleFaces(vertices, owner, color) {
    const points = vertices.map(project);
    const center = points[0].map((value, i) => (value + points[7][i]) / 2);
    const result = [];
    for (const face of FACES) {
      const polygon = face.map(i => points[i]);
      const [a, b, c] = polygon;
      // Find outward winding from the center, including boxes with negative scale.
      const u = b.map((value, i) => value - a[i]);
      const v = c.map((value, i) => value - a[i]);
      const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (dot(normal, a.map((value, i) => value - center[i])) < 0) normal.forEach((value, i) => { normal[i] = -value; });
      if (normal[2] <= 1e-7) continue;
      const upward = (-normal[1] * UP[1] + normal[2] * CAMERA[1]) / Math.hypot(...normal);
      result.push({ polygon, depth: polygon.reduce((sum, p) => sum + p[2], 0) / 4, color, owner, shade: upward * 0.42 - 0.25 });
    }
    return result;
  }

  function hull(points) {
    const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const chains = [[], []];
    for (const chain of chains) {
      for (const p of sorted) {
        while (chain.length >= 2 && cross2(chain.at(-2), chain.at(-1), p) <= 1e-9) chain.pop();
        chain.push(p);
      }
      chain.pop();
      sorted.reverse();
    }
    return chains.flat();
  }

  function footprint(vertices, feet) {
    // Only box material between feet and head can block the character. A lintel
    // can be visible overhead without occupying the walkable opening below it.
    const floor = feet + 1e-5;
    const ceiling = feet + HEIGHT;
    const points = [];
    for (const [x, y, z] of vertices) if (y >= floor && y <= ceiling) points.push([x, z]);
    for (const [i, j] of EDGES) {
      const [x, y, z] = vertices[i];
      const [xx, yy, zz] = vertices[j];
      if (y === yy) continue;
      for (const plane of [floor, ceiling]) {
        const t = (plane - y) / (yy - y);
        if (t > 0 && t < 1) points.push([x + t * (xx - x), z + t * (zz - z)]);
      }
    }
    return hull(points);
  }

  function clearance(polygon, x, z) {
    let inside = true;
    let distanceSquared = Infinity;
    for (let i = 0; i < polygon.length; i += 1) {
      const [ax, az] = polygon[i];
      const [bx, bz] = polygon[(i + 1) % polygon.length];
      const dx = bx - ax;
      const dz = bz - az;
      const px = x - ax;
      const pz = z - az;
      inside &&= dx * pz - dz * px >= 0;
      const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz)));
      distanceSquared = Math.min(distanceSquared, (px - dx * t) ** 2 + (pz - dz * t) ** 2);
    }
    return (inside ? -1 : 1) * Math.sqrt(distanceSquared);
  }

  function makeWorld({ id, title, nodes, settings = {} }) {
    const spawn = nodes.find(node => node.role === 'spawn')?.position ?? DEFAULT_SPAWN;
    const nodesById = new Map(nodes.map(node => [node.id, node]));
    const colliders = [];
    const faces = [];
    const shapes = [];
    const gameplay = nodes.filter(node => node.role === 'goal' || node.role === 'beacon');
    const markers = gameplay.map(node => ({ id: node.id, name: node.name, role: node.role, position: [...node.position] }));
    const extents = [[spawn[0] - 2, spawn[1], spawn[2] + 1], [spawn[0] + 2, spawn[1], spawn[2] - 3]];
    extents.push(...markers.map(marker => marker.position));
    for (const node of nodes) {
      if (!node.boxes?.length || node.role === 'spawn') continue;
      const transform = boxTransform(node);
      let owner = node.id;
      for (let parent = nodesById.get(node.parent); parent; parent = nodesById.get(parent.parent)) {
        if (parent.role === 'beacon') { owner = parent.id; break; }
      }
      const color = Array.isArray(node.color) ? `rgb(${node.color.slice(0, 3).join(',')})` : node.color || '#788288';
      for (const [offset, size] of node.boxes) {
        const vertices = transform(offset, size);
        extents.push(...vertices);
        faces.push(...visibleFaces(vertices, owner, color));
        if (!node.collidable) continue;
        if (settings.visibleCollisionShapes) shapes.push({ owner, id: node.id, vertices });
        const polygon = footprint(vertices, spawn[1]);
        if (polygon.length >= 3) colliders.push({ owner, id: node.id, name: node.name, polygon });
      }
    }
    faces.sort((a, b) => a.depth - b.depth);
    const projected = extents.map(project);
    const minX = Math.min(...projected.map(p => p[0]));
    const maxX = Math.max(...projected.map(p => p[0]));
    const minY = Math.min(...projected.map(p => p[1]));
    const maxY = Math.max(...projected.map(p => p[1]));
    const speed = Number(settings.speed);
    const radius = Number(settings.playerRadius);
    return {
      id, title, spawn: [...spawn], faces, colliders, shapes, markers,
      totalBeacons: markers.filter(marker => marker.role === 'beacon').length,
      hasGoal: markers.some(marker => marker.role === 'goal'),
      speed: Number.isFinite(speed) && speed > 0 ? speed : 2.4,
      radius: Number.isFinite(radius) && radius > 0 ? radius : DEFAULT_RADIUS,
      debug: Boolean(settings.visibleCollisionShapes),
      bounds: { minX, maxX, minY, maxY },
    };
  }

  function makeHud({ id, title, nodes }) {
    const controls = new Map();
    const parentById = new Map();
    const initiallyHidden = new Set();
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const node of nodes) {
      parentById.set(node.id, node.parent);
      if ((node.localVisible ?? node.visible) === false) initiallyHidden.add(node.id);
      const box = node.boxes?.[0];
      if (!box || !['Panel', 'Label', 'ColorRect', 'Button'].includes(node.type)) continue;
      const [offset, [width, height]] = box;
      const corners = boxTransform(node)(offset, [width, height, 0]);
      const [x, y] = corners[4];
      const [rx, ry] = corners[5];
      const [bx, by] = corners[6];
      for (const [px, py] of [corners[4], corners[5], corners[6], corners[7]]) {
        left = Math.min(left, px);
        top = Math.min(top, py);
        right = Math.max(right, px);
        bottom = Math.max(bottom, py);
      }
      const element = document.createElement(node.type === 'Button' ? 'button' : 'div');
      if (node.type === 'Button') element.type = 'button';
      element.className = 'scene-game__control';
      element.dataset.runNode = node.id;
      element.dataset.type = node.type;
      if (node.type === 'Label' || node.type === 'Button') element.textContent = node.text ?? node.name;
      const color = Array.isArray(node.color) ? `rgb(${node.color.slice(0, 3).join(',')})` : node.color;
      element.style.setProperty('--control-color', color);
      if (node.type === 'ColorRect') {
        element.setAttribute('role', 'img');
        element.setAttribute('aria-label', node.name);
      }
      controls.set(node.id, {
        id: node.id, name: node.name, element, x, y, width, height, depth: (corners[4][2] + corners[7][2]) / 2,
        matrix: [(rx - x) / width, (ry - y) / width, (bx - x) / height, (by - y) / height],
        connections: (node.connections ?? []).map(({ signal, target, method }) => ({ signal, target, method })),
      });
    }
    return { id, title, dimension: '2d', controls, parentById, initiallyHidden, bounds: { left, top, right, bottom } };
  }

  window.SceneGame = (root, { report, stop: requestStop }) => {
    root.classList.add('scene-game');
    root.innerHTML = `
      <div class="scene-game__bar" hidden>
        <span class="scene-game__title"></span>
        <output class="scene-game__mode"></output>
        <div class="scene-game__transport" aria-label="Game playback" role="group">
          <button type="button" data-action="pause">Pause</button>
          <button type="button" data-action="step" title="Advance one physics tick while paused">Step</button>
          <button type="button" data-action="retry">Retry</button>
          <button type="button" data-action="stop">Stop</button>
        </div>
      </div>
      <div class="scene-game__empty">Run the project or current scene to open Game.</div>
      <div class="scene-game__stage" hidden>
        <canvas tabindex="0" aria-label="Game view. Move with WASD or the arrow keys."></canvas>
        <div class="scene-game__screen" hidden tabindex="-1" role="group" aria-label="2D Game"></div>
        <div class="scene-game__hud">
          <span class="scene-game__objective"></span>
          <span class="scene-game__counter"></span>
          <span class="scene-game__shapes" hidden>Collision Shapes</span>
        </div>
      </div>
      <div class="scene-game__foot" hidden>
        <div class="scene-game__readout">
          <output class="scene-game__feedback" aria-live="polite"></output>
          <span class="scene-game__keys">Move: WASD or arrow keys</span>
        </div>
        <div class="scene-game__pad" role="group" aria-label="Movement controls">
          <button type="button" data-dir="up" aria-label="Move forward">↑</button>
          <button type="button" data-dir="left" aria-label="Move left">←</button>
          <button type="button" data-dir="down" aria-label="Move back">↓</button>
          <button type="button" data-dir="right" aria-label="Move right">→</button>
        </div>
      </div>`;
    const part = suffix => root.querySelector(`.scene-game__${suffix}`);
    const bar = part('bar');
    const titleLabel = part('title');
    const modeLabel = part('mode');
    const stage = part('stage');
    const foot = part('foot');
    const objective = part('objective');
    const counter = part('counter');
    const feedback = part('feedback');
    const shapesLabel = part('shapes');
    const empty = part('empty');
    const canvas = stage.querySelector('canvas');
    const screen2d = part('screen');
    const ctx = canvas.getContext('2d');
    const pauseButton = bar.querySelector('[data-action="pause"]');
    const stepButton = bar.querySelector('[data-action="step"]');
    const directionButtons = [...foot.querySelectorAll('[data-dir]')];
    const pressedKeys = new Map();
    const pressedPointers = new Map();
    let world;
    let session;
    let request = 0;
    let frameTime;
    let accumulator = 0;

    function emit(kind, message, level = 'info', extra = {}) {
      report({ kind, message, level, sceneId: world.id, ...(session.position && { position: [...session.position] }), tick: session.tick, ...extra });
    }

    function status() {
      const { mode } = session;
      pauseButton.disabled = mode === 'complete';
      pauseButton.textContent = mode === 'paused' ? 'Resume' : 'Pause';
      stepButton.disabled = mode !== 'paused';
      if (modeLabel.dataset.mode !== mode) {
        modeLabel.dataset.mode = mode;
        modeLabel.value = { running: 'Playing', paused: 'Paused', complete: 'Complete' }[mode];
      }
      if (world.dimension === '2d') {
        for (const { element } of world.controls.values()) {
          if (element.tagName === 'BUTTON') element.disabled = mode !== 'running';
        }
        return;
      }
      const { collected, contacts, milestone, direction } = session;
      const count = `Beacons ${collected.size} / ${world.totalBeacons}`;
      if (counter.textContent !== count) counter.textContent = count;
      const note = mode === 'complete' ? milestone
        : mode === 'paused' ? direction ? 'Step will move in the selected direction.' : 'Resume or select a direction and step.'
        : contacts.size ? `Contact: ${[...contacts.values()].join(', ')}` : milestone;
      if (feedback.value !== note) feedback.value = note;
      const held = mode === 'paused' ? [direction] : [...pressedKeys.values(), ...pressedPointers.values()];
      for (const button of directionButtons) {
        const dir = button.dataset.dir;
        button.disabled = mode === 'complete';
        button.classList.toggle('is-held', held.includes(dir));
      }
    }

    function path(points, screen) {
      ctx.beginPath();
      points.forEach((p, i) => {
        const [x, y] = screen(p);
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      });
      ctx.closePath();
    }

    function paintFace(face, screen) {
      path(face.polygon, screen);
      ctx.fillStyle = face.color;
      ctx.fill();
      ctx.fillStyle = face.shade < 0 ? `rgba(12,19,24,${-face.shade})` : `rgba(245,250,247,${face.shade})`;
      ctx.fill();
      ctx.strokeStyle = '#19262b75';
      ctx.stroke();
    }

    function paintMarker(marker, screen, scale) {
      const [x, y] = screen(project(marker.position));
      const size = Math.max(7, Math.min(15, scale * 0.22));
      const beacon = marker.role === 'beacon';
      const color = beacon ? '#f8cb66' : '#9fe9c8';
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 1.5, size, 0, 0, Math.PI * 2);
      ctx.fillStyle = beacon ? '#6b502ca6' : '#326854c9';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.9);
      ctx.lineTo(size * 0.65, -size * 1.15);
      ctx.lineTo(0, -size * 0.4);
      ctx.lineTo(-size * 0.65, -size * 1.15);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (!beacon) {
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#151e21';
        ctx.lineWidth = 3;
        ctx.strokeText('EXIT', 0, size * 1.95);
        ctx.fillText('EXIT', 0, size * 1.95);
      }
      ctx.restore();
    }

    function draw() {
      if (world?.dimension === '2d') { drawHud(); return; }
      if (!session) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelsX = Math.round(width * ratio);
      const pixelsY = Math.round(height * ratio);
      if (canvas.width !== pixelsX) canvas.width = pixelsX;
      if (canvas.height !== pixelsY) canvas.height = pixelsY;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = '#252e32';
      ctx.fillRect(0, 0, width, height);
      const { minX, maxX, minY, maxY } = world.bounds;
      const scale = Math.min(width / (maxX - minX + 1.5), height / (maxY - minY + 1.7));
      const playerPoint = project(session.position);
      let cx = (minX + maxX) / 2;
      let cy = (minY + maxY) / 2;
      const frameX = width * 0.37 / scale;
      const frameY = height * 0.34 / scale;
      cx = Math.min(playerPoint[0] + frameX, Math.max(playerPoint[0] - frameX, cx));
      cy = Math.min(playerPoint[1] + frameY, Math.max(playerPoint[1] - frameY, cy));
      const screen = p => [width / 2 + (p[0] - cx) * scale, height / 2 + (p[1] - cy) * scale];
      const feet = session.position[1];
      const gridStep = Math.max(1, Math.ceil(24 / scale));
      const left = Math.floor((cx - width / (2 * scale)) / gridStep) * gridStep;
      const right = cx + width / (2 * scale);
      const back = Math.floor((cy - height / (2 * scale) + UP[1] * feet) / 0.8 / gridStep) * gridStep;
      const front = (cy + height / (2 * scale) + UP[1] * feet) / 0.8;
      ctx.beginPath();
      function gridLine(a, b) {
        ctx.moveTo(...screen(project(a)));
        ctx.lineTo(...screen(project(b)));
      }
      for (let x = left; x <= right; x += gridStep) gridLine([x, feet, back], [x, feet, front]);
      for (let z = back; z <= front; z += gridStep) gridLine([left, feet, z], [right, feet, z]);
      ctx.strokeStyle = '#73818124';
      ctx.lineWidth = 1;
      ctx.stroke();

      const radius = world.radius;
      const transform = boxTransform({ position: session.position, rotation: [0, session.facing, 0], scale: [radius / DEFAULT_RADIUS, 1, radius / DEFAULT_RADIUS] });
      const actors = [
        ...visibleFaces(transform([0, 0.47, 0], [0.48, 0.88, 0.44]), null, '#62acd1'),
        ...visibleFaces(transform([0, 1.07, 0], [0.39, 0.35, 0.39]), null, '#e7dbc6'),
        ...visibleFaces(transform([0, 1.06, -0.20], [0.31, 0.13, 0.025]), null, '#20495b'),
      ];
      for (const marker of world.markers) {
        if (!session.collected.has(marker.id)) actors.push({ marker, depth: project(marker.position)[2] + 0.025 });
      }
      actors.sort((a, b) => a.depth - b.depth);
      const [px, py] = screen(playerPoint);
      let i = 0;
      const playerDepth = playerPoint[2];
      let drewShadow = false;
      function paintActor(actor) {
        if (actor.marker) paintMarker(actor.marker, screen, scale);
        else paintFace(actor, screen);
      }
      function shadow() {
        ctx.beginPath();
        ctx.ellipse(px, py, radius * scale * 1.3, radius * scale * 0.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#11191caa';
        ctx.fill();
        drewShadow = true;
      }
      for (const face of world.faces) {
        while (i < actors.length && actors[i].depth <= face.depth) {
          if (!drewShadow && playerDepth <= actors[i].depth) shadow();
          paintActor(actors[i++]);
        }
        if (!drewShadow && playerDepth <= face.depth) shadow();
        if (!session.collected.has(face.owner)) paintFace(face, screen);
      }
      while (i < actors.length) {
        if (!drewShadow && playerDepth <= actors[i].depth) shadow();
        paintActor(actors[i++]);
      }
      if (!drewShadow) shadow();

      if (world.debug) {
        for (const { owner, id, vertices } of world.shapes) {
          if (session.collected.has(owner)) continue;
          ctx.strokeStyle = session.contacts.has(id) ? '#ffd088' : '#79e7edcb';
          const projected = vertices.map(v => screen(project(v)));
          ctx.beginPath();
          for (const [a, b] of EDGES) {
            ctx.moveTo(...projected[a]);
            ctx.lineTo(...projected[b]);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = '#79e7edcb';
        ctx.beginPath();
        ctx.ellipse(px, py, radius * scale, radius * scale * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function checkMarkers() {
      const [x, y, z] = session.position;
      for (const marker of world.markers) {
        if (marker.role !== 'beacon' || session.collected.has(marker.id)) continue;
        const [mx, my, mz] = marker.position;
        if (my < y - 0.3 || my > y + HEIGHT + 0.25 || (x - mx) ** 2 + (z - mz) ** 2 > (world.radius + 0.40) ** 2) continue;
        session.collected.add(marker.id);
        session.milestone = `Collected ${marker.name}.`;
        emit('collection', session.milestone, 'info', { nodeId: marker.id, nodeName: marker.name, collected: session.collected.size });
      }
      if (!world.hasGoal && world.totalBeacons && session.collected.size === world.totalBeacons) {
        session.mode = 'complete';
        session.milestone = 'Collected all beacons.';
        clearInput();
      }
      for (const marker of world.markers) {
        if (marker.role !== 'goal') continue;
        const [mx, my, mz] = marker.position;
        if (my < y - 0.3 || my > y + HEIGHT + 0.25 || (x - mx) ** 2 + (z - mz) ** 2 > (world.radius + 0.23) ** 2) continue;
        session.mode = 'complete';
        session.milestone = `Reached ${marker.name}.`;
        emit('goal', session.milestone, 'info', { nodeId: marker.id, nodeName: marker.name });
        clearInput();
        break;
      }
    }

    function move(dx, dz) {
      const [x, , z] = session.position;
      const contacts = new Map();
      const permitted = (nx, nz, px, pz) => {
        let free = true;
        for (const collider of world.colliders) {
          if (session.collected.has(collider.owner)) continue;
          const next = clearance(collider.polygon, nx, nz);
          if (next >= world.radius || next > clearance(collider.polygon, px, pz) + 1e-7) continue;
          contacts.set(collider.id, collider.name);
          free = false;
        }
        return free;
      };
      // Resolve each axis separately so diagonal input slides along a wall.
      const nx = dx && permitted(x + dx, z, x, z) ? x + dx : x;
      const nz = dz && permitted(nx, z + dz, nx, z) ? z + dz : z;
      session.position[0] = nx;
      session.position[2] = nz;
      for (const [nodeId, nodeName] of contacts) {
        if (!session.contacts.has(nodeId)) emit('collision', `Contact with ${nodeName}.`, 'warning', { nodeId, nodeName });
      }
      session.contacts = contacts;
    }

    function advance(direction) {
      session.tick += 1;
      let x = 0;
      let z = 0;
      if (direction) [x, z] = DIRECTIONS[direction];
      else {
        const dirs = new Set([...pressedKeys.values(), ...pressedPointers.values()]);
        for (const dir of dirs) {
          x += DIRECTIONS[dir][0];
          z += DIRECTIONS[dir][1];
        }
      }
      const length = Math.hypot(x, z);
      if (!length) return false;
      const distance = world.speed * TICK;
      const segments = Math.ceil(distance / (world.radius / 2));
      const step = distance / (length * segments);
      session.facing = Math.atan2(-x, -z) * 180 / Math.PI;
      for (let i = 0; i < segments && session.mode !== 'complete'; i += 1) {
        move(x * step, z * step);
        checkMarkers();
      }
      return true;
    }

    function cancelFrame() {
      if (request) cancelAnimationFrame(request);
      request = 0;
      frameTime = undefined;
      accumulator = 0;
    }

    function tick(now) {
      request = 0;
      if (session?.mode !== 'running') return;
      if (!viewIsOpen()) clearInput();
      if (!(pressedKeys.size || pressedPointers.size)) {
        frameTime = undefined;
        accumulator = 0;
        return;
      }
      accumulator += Math.min((now - frameTime) / 1000, 0.1);
      frameTime = now;
      let changed = false;
      while (accumulator + 1e-8 >= TICK && session.mode === 'running') {
        changed = advance() || changed;
        accumulator = Math.max(0, accumulator - TICK);
      }
      if (changed) { draw(); status(); }
      if (session.mode === 'running') queueFrame();
    }

    function queueFrame() {
      if (!request) request = requestAnimationFrame(tick);
    }

    function clearInput() {
      pressedKeys.clear();
      pressedPointers.clear();
      cancelFrame();
    }

    function loseInput() {
      clearInput();
      if (!session) return;
      status();
    }

    function drawHud() {
      if (!world.controls.size || !screen2d.clientWidth || !screen2d.clientHeight) return;
      const { left, top, right, bottom } = world.bounds;
      const extentX = right - left, extentY = bottom - top;
      const width = screen2d.clientWidth, height = screen2d.clientHeight;
      const scale = Math.min(width / (extentX + 0.45), height / (extentY + 0.45), 110);
      for (const { element, x, y, width: w, height: h, matrix } of world.controls.values()) {
        element.style.width = `${w * scale}px`;
        element.style.height = `${h * scale}px`;
        element.style.left = `${(width - extentX * scale) / 2 + (x - left) * scale}px`;
        element.style.top = `${(height - extentY * scale) / 2 + (y - top) * scale}px`;
        element.style.transform = `matrix(${matrix.join(',')},0,0)`;
        element.style.fontSize = `${Math.max(12, Math.min(22, scale * 0.26))}px`;
      }
    }

    function renderHudVisibility() {
      // Elements share a surface for world transforms; visibility still follows the scene tree.
      for (const { id, element } of world.controls.values()) {
        let ancestor = id;
        while (ancestor != null && !session.hiddenNodes.has(ancestor)) ancestor = world.parentById.get(ancestor);
        element.hidden = ancestor != null;
      }
    }

    screen2d.addEventListener('click', event => {
      const button = event.target.closest('button[data-run-node]');
      if (!button || !screen2d.contains(button) || session?.mode !== 'running') return;
      const source = world.controls.get(button.dataset.runNode);
      for (const { signal, target, method } of source.connections) {
        if (signal !== 'pressed' || (method !== 'hide' && method !== 'show')) continue;
        const control = world.controls.get(target);
        if (!control) continue;
        if (method === 'hide') session.hiddenNodes.add(target);
        else session.hiddenNodes.delete(target);
        renderHudVisibility();
        emit('signal', `${source.name}.pressed → ${control.name}.${method}()`, 'info', {
          nodeId: source.id, nodeName: source.name, signal, target, method,
        });
      }
    });

    const observer = new ResizeObserver(draw);
    function reset(kind) {
      clearInput();
      if (world.dimension === '2d') {
        session = { mode: 'running', tick: 0, hiddenNodes: new Set(world.initiallyHidden) };
        renderHudVisibility();
      } else {
        session = { mode: 'running', position: [...world.spawn], collected: new Set(), contacts: new Map(), tick: 0, facing: 0, direction: null, milestone: '' };
      }
      emit(kind, kind === 'start' ? `Running ${world.title}.` : `Restarted ${world.title}.`);
      if (world.dimension !== '2d') checkMarkers();
      status();
      draw();
    }

    function start(snapshot) {
      const is2d = snapshot.dimension === '2d';
      world = is2d ? makeHud(snapshot) : makeWorld(snapshot);
      screen2d.replaceChildren();
      if (is2d) {
        const controls = [...world.controls.values()].sort((a, b) => a.depth - b.depth);
        screen2d.append(...controls.map(control => control.element));
      }
      titleLabel.textContent = world.title;
      objective.textContent = world.hasGoal ? 'Reach the exit' : world.totalBeacons ? 'Collect the beacons' : 'Explore the scene';
      shapesLabel.hidden = !world.debug;
      empty.hidden = true;
      bar.hidden = stage.hidden = false;
      canvas.hidden = part('hud').hidden = foot.hidden = is2d;
      screen2d.hidden = !is2d;
      observer.observe(stage);
      window.addEventListener('blur', loseInput);
      reset('start');
      const started = session;
      queueMicrotask(() => {
        if (session !== started || stage.getClientRects().length === 0) return;
        const focus = is2d ? screen2d.querySelector('button:not([hidden]):not(:disabled)') ?? screen2d : canvas;
        focus.focus({ preventScroll: true });
      });
    }

    function pause() {
      if (session?.mode !== 'running') return;
      clearInput();
      session.mode = 'paused';
      session.direction = null;
      emit('pause', 'Game paused.');
      status();
    }

    function resume() {
      if (session?.mode !== 'paused') return;
      session.mode = 'running';
      session.direction = null;
      emit('resume', 'Game resumed.');
      status();
    }

    function step() {
      if (session?.mode !== 'paused') return;
      if (world.dimension === '2d') session.tick += 1;
      else advance(session.direction);
      emit('step', `Advanced one ${world.dimension === '2d' ? 'frame' : 'physics tick'} (${session.tick}).`);
      draw();
      status();
    }

    function stop() {
      if (!session) return;
      emit('stop', `Stopped ${world.title}.`);
      clearInput();
      session = world = undefined;
      observer.disconnect();
      window.removeEventListener('blur', loseInput);
      bar.hidden = stage.hidden = foot.hidden = true;
      screen2d.replaceChildren();
      empty.hidden = false;
    }

    function getState() {
      if (!session) return null;
      if (world.dimension === '2d') {
        return {
          id: world.id, dimension: '2d', mode: session.mode, paused: session.mode === 'paused',
          completed: false, tick: session.tick, hiddenNodes: [...session.hiddenNodes],
        };
      }
      const { mode, position, collected, contacts, tick, direction } = session;
      return {
        id: world.id, dimension: '3d', mode, paused: mode === 'paused', completed: mode === 'complete', position: [...position],
        collected: [...collected], totalBeacons: world.totalBeacons, contacts: [...contacts.keys()], tick, stepDirection: direction,
      };
    }

    function viewIsOpen() {
      return session && canvas.getClientRects().length > 0 && getComputedStyle(canvas).visibility === 'visible';
    }

    function beginMovement(inputs, key, direction) {
      if (!viewIsOpen() || session.mode === 'complete') return;
      if (session.mode === 'paused') session.direction = direction;
      else if (!inputs.has(key)) {
        inputs.set(key, direction);
        if (!request) {
          advance();
          draw();
          if (session.mode === 'running') {
            frameTime = performance.now();
            queueFrame();
          }
        }
      }
      status();
    }

    function endMovement(inputs, key) {
      if (!inputs.delete(key) || !session) return;
      if (!pressedKeys.size && !pressedPointers.size) cancelFrame();
      status();
    }

    root.addEventListener('keydown', event => {
      if (!viewIsOpen() || session.mode === 'complete' || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const key = event.key.toLowerCase();
      const direction = Object.hasOwn(KEY_DIRECTION, key) && KEY_DIRECTION[key];
      if (!direction) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) beginMovement(pressedKeys, event.code || key, direction);
    });
    root.addEventListener('keyup', event => endMovement(pressedKeys, event.code || event.key.toLowerCase()));
    root.addEventListener('focusout', event => {
      if (!root.contains(event.relatedTarget)) loseInput();
    });
    for (const button of directionButtons) {
      const direction = button.dataset.dir;
      button.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !viewIsOpen() || session.mode === 'complete') return;
        button.focus({ preventScroll: true });
        button.setPointerCapture(event.pointerId);
        beginMovement(pressedPointers, event.pointerId, direction);
      });
      const release = event => endMovement(pressedPointers, event.pointerId);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('click', event => {
        if (event.detail !== 0 || !viewIsOpen() || session.mode === 'complete') return;
        if (session.mode === 'paused') session.direction = direction;
        else {
          advance(direction);
          draw();
        }
        status();
      });
    }
    pauseButton.addEventListener('click', () => session?.mode === 'paused' ? resume() : pause());
    stepButton.addEventListener('click', step);
    bar.querySelector('[data-action="retry"]').addEventListener('click', () => {
      if (session) reset('retry');
    });
    bar.querySelector('[data-action="stop"]').addEventListener('click', () => {
      if (session) requestStop();
    });
    canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));

    return { start, pause, resume, stop, step, getState };
  };
})();
