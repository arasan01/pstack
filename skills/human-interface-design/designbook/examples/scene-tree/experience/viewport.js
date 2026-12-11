(() => {
  'use strict';

  const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const COLORS = ['#ef5164', '#a0d729', '#52a9f4'];
  const VIEWS = {
    perspective: 'Perspective', front: 'Front Orthogonal', rear: 'Rear Orthogonal',
    top: 'Top Orthogonal', bottom: 'Bottom Orthogonal', right: 'Right Orthogonal', left: 'Left Orthogonal',
  };
  const ORTHOGONAL = {
    front: [0, 0], rear: [Math.PI, 0], top: [0, Math.PI / 2], bottom: [0, -Math.PI / 2],
    right: [Math.PI / 2, 0], left: [-Math.PI / 2, 0],
  };
  const PIXELS_PER_2D_UNIT = 32;
  const DIRECTIONS = [['right', 'left'], ['top', 'bottom'], ['front', 'rear']];
  const CORNERS = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
  const FACES = [
    [0, -1, [0, 4, 7, 3]], [0, 1, [1, 2, 6, 5]], [1, -1, [0, 1, 5, 4]],
    [1, 1, [3, 7, 6, 2]], [2, -1, [0, 3, 2, 1]], [2, 1, [4, 5, 6, 7]],
  ];
  const NEAR = 0.16;
  const RULER = 15;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const minus = (a, b) => a.map((v, i) => v - b[i]);
  const times = (a, n) => a.map((v) => v * n);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (v) => times(v, 1 / Math.hypot(...v));
  const combined = (basis, v) => add(add(times(basis[0], v[0]), times(basis[1], v[1])), times(basis[2], v[2]));
  const gridStep = (minimum) => {
    const magnitude = 10 ** Math.floor(Math.log10(minimum));
    return magnitude * ([1, 2, 5, 10].find((step) => step * magnitude >= minimum));
  };

  function project3D(camera, width, height) {
    const fixed = ORTHOGONAL[camera.view];
    const [yaw, pitch] = fixed || [camera.yaw, camera.pitch];
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const right = [ca, 0, -sa], up = [-sa * sb, cb, -ca * sb], forward = [-sa * cb, -sb, -ca * cb];
    const distance = 12 / camera.zoom;
    const focal = Math.min(height * 0.96, width * 0.92);
    const scale = focal / distance;
    const eye = add(camera.target, times(forward, -distance));
    const local = (world) => {
      const offset = minus(world, eye);
      return [dot(offset, right), dot(offset, up), dot(offset, forward)];
    };
    const screen = ([x, y, depth]) => {
      const px = fixed ? scale : focal / depth;
      return [width / 2 + x * px, height / 2 - y * px];
    };
    return {
      eye, right, up, forward, focal, scale, ortho: Boolean(fixed), pitch, local, screen,
      point(world) {
        const p = local(world);
        return fixed || p[2] >= NEAR ? screen(p) : null;
      },
      ray(x, y) {
        const dx = x - width / 2, dy = height / 2 - y;
        const lateral = add(times(right, dx), times(up, dy));
        return fixed ? { origin: add(eye, times(lateral, 1 / scale)), dir: forward }
          : { origin: eye, dir: unit(add(forward, times(lateral, 1 / focal))) };
      },
    };
  }

  function clipNear(points) {
    const result = [];
    let a = points[points.length - 1];
    for (const b of points) {
      if ((a[2] >= NEAR) !== (b[2] >= NEAR)) {
        const t = (NEAR - a[2]) / (b[2] - a[2]);
        result.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), NEAR]);
      }
      if (b[2] >= NEAR) result.push(b);
      a = b;
    }
    return result;
  }

  function nodeBasis(node) {
    if (node.basis) return node.basis;
    const [x, y, z] = node.rotation.map((value) => value * Math.PI / 180);
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    // Godot's default Euler order is YXZ: apply local Z, then X, then Y.
    return [
      times([cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz], node.scale[0]),
      times([-cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz], node.scale[1]),
      times([sy * cx, -sx, cy * cx], node.scale[2]),
    ];
  }

  function partsFor(nodes) {
    const parts = [];
    for (const node of nodes) {
      if (!node.boxes.length) continue;
      const basis = nodeBasis(node);
      const [a, b, c] = basis;
      const bx = cross(b, c);
      const determinant = dot(a, bx);
      if (Math.abs(determinant) < 1e-10) continue;
      const inverse = [times(bx, 1 / determinant), times(cross(c, a), 1 / determinant), times(cross(a, b), 1 / determinant)];
      for (const [offset, size] of node.boxes) {
        parts.push({ node, basis, inverse, center: add(node.position, combined(basis, offset)), half: times(size, 0.5) });
      }
    }
    return parts;
  }

  function hitBox({ origin, dir }, { center, inverse, half }) {
    const offset = minus(origin, center);
    let enter = -Infinity, exit = Infinity;
    for (let i = 0; i < 3; i++) {
      const at = dot(offset, inverse[i]), speed = dot(dir, inverse[i]);
      if (Math.abs(speed) < 1e-9) {
        if (Math.abs(at) > half[i]) return Infinity;
        continue;
      }
      const a = (-half[i] - at) / speed, b = (half[i] - at) / speed;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter > exit) return Infinity;
    }
    return exit < 0 ? Infinity : Math.max(enter, 0);
  }

  function shade(color, amount) {
    if (typeof color === 'string') {
      if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
      color = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
    }
    return `rgb(${color.map((v) => Math.min(255, Math.round(v * amount))).join(',')})`;
  }

  window.SceneViewport = function SceneViewport(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    const doc = canvas.ownerDocument;
    const make = (tag, label) => {
      const item = doc.createElement(tag);
      if (label) item.textContent = label;
      return item;
    };
    const overlay = make('div');
    overlay.className = 'scene-view-controls';
    const css = make('style');
    css.textContent = `
      .scene-view-controls { position:absolute; inset:0; pointer-events:none; font:12px system-ui,sans-serif; color:#e3e5e8; }
      .scene-view-controls [hidden] { display:none !important; }
      .scene-view-controls button, .scene-view-controls summary { pointer-events:auto; font:inherit; color:inherit; cursor:pointer; }
      .scene-view-controls button:focus-visible, .scene-view-controls summary:focus-visible, .scene-view-canvas:focus-visible { outline:2px solid #89baff; outline-offset:-2px; }
      .scene-view-controls details { position:absolute; left:9px; top:9px; z-index:1; }
      .scene-view-controls summary { background:#222730a6; border-radius:3px; padding:6px 9px; }
      .scene-view-menu { display:block; padding:4px; margin-top:3px; background:#26292e; border:1px solid #474a51; }
      .scene-view-menu button { display:block; width:100%; text-align:left; border:0; background:transparent; padding:5px 12px; }
      .scene-view-menu button:hover, .scene-view-menu button[aria-pressed=true] { background:#43546b; }
      .scene-view-axis { position:absolute; display:grid; place-items:center; border:none; padding:0; background:transparent; width:24px; height:24px; transform:translate(-50%,-50%); }
      .scene-view-axis span { border-radius:50%; display:grid; place-items:center; width:17px; height:17px; color:#20262a; background:var(--axis-color); font:600 10px system-ui,sans-serif; }
      .scene-view-axis[data-sign="-1"] span { width:12px; height:12px; background:color-mix(in srgb,var(--axis-color),#25292e 35%); }
      .scene-view-axis:hover span, .scene-view-axis[aria-pressed=true] span { box-shadow:0 0 0 1px #eff4f9; }
      .scene-view-zoom { position:absolute; top:20px; left:21px; display:flex; align-items:center; gap:2px; }
      .scene-view-zoom button { border:0; background:#292b2e91; border-radius:3px; min-width:24px; min-height:25px; font-variant-numeric:tabular-nums; }
      .scene-view-zoom button:hover { background:#303237; }
    `;
    const viewMenu = make('details');
    const viewSummary = make('summary');
    const menu = make('div');
    menu.className = 'scene-view-menu';
    const keys = {
      ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
      f: 'frame', F: 'frame', '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out', '−': 'zoom-out',
      Escape: 'cancel',
    };
    const commands = {
      left: event => navigate(-22, 0, event.shiftKey),
      right: event => navigate(22, 0, event.shiftKey),
      up: event => navigate(0, -18, event.shiftKey),
      down: event => navigate(0, 18, event.shiftKey),
      frame: () => frame(selectedNode?.position),
      'zoom-in': () => zoomBy(1.2),
      'zoom-out': () => zoomBy(1 / 1.2),
      'reset-zoom': () => adjustZoom(1),
      cancel: () => finish(null, true),
    };
    const views = Object.entries(VIEWS);
    for (const [view] of views) {
      commands[`axis-${view}`] = () => setView(view);
      commands[`menu-${view}`] = () => {
        viewMenu.open = false;
        viewSummary.focus({ preventScroll: true });
        setView(view);
      };
    }
    const controls = HID.spatial.createInspectionView(canvas, {
      commands, keys, stopKeyPropagation: true, onResize: draw,
      acceptsKey: event => event.key === 'Escape' || Boolean(scene && !gesture && !event.ctrlKey && !event.metaKey && !event.altKey),
    });
    const viewButtons = controls.mountControls(menu, views.map(([view, text]) => ({
      command: `menu-${view}`, text, data: { viewportView: view },
    })));
    viewMenu.append(viewSummary, menu);
    const orientation = make('div');
    const axes = DIRECTIONS.flatMap((views, axis) => views.map((view, index) => {
      const sign = index ? -1 : 1;
      return { axis, sign, view };
    }));
    const axisElements = controls.mountControls(orientation, axes.map(({ axis, sign, view }) => ({
      command: `axis-${view}`, text: '', label: VIEWS[view],
      data: { viewportAxis: `${sign > 0 ? '+' : '−'}${'XYZ'[axis]}`, sign },
    })), 'Camera orientation');
    const axisButtons = axes.map(({ axis, sign, view }) => {
      const item = axisElements.get(`axis-${view}`);
      item.className = 'scene-view-axis';
      item.style.setProperty('--axis-color', COLORS[axis]);
      item.title = VIEWS[view];
      item.append(make('span', sign > 0 ? 'XYZ'[axis] : ''));
      return { item, axis, sign, view };
    });
    const zoomControls = make('div');
    zoomControls.className = 'scene-view-zoom';
    const zoomButtons = controls.mountControls(zoomControls, [
      { command: 'zoom-out', text: '−', label: 'Zoom out' },
      { command: 'reset-zoom', text: '', label: 'Reset zoom' },
      { command: 'zoom-in', text: '+', label: 'Zoom in' },
    ]);
    const resetZoom = zoomButtons.get('reset-zoom');
    overlay.append(css, viewMenu, orientation, zoomControls);
    canvas.after(overlay);
    canvas.classList.add('scene-view-canvas');
    canvas.style.touchAction = 'none';
    canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown F + - Escape');
    canvas.title = 'Middle-drag or touch-drag to navigate; arrows move the camera, +/− zoom, F frames selection.';

    let scene, parts, width, height, projection, flatParts, gesture;
    let selectedNode;
    let handles = [];
    let markers = [];
    let hoveredAxis = -1;
    let version = 0;

    function line(a, b, ink, weight = 1) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = weight;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.stroke();
    }

    function polygon(points, fill, stroke, weight = 1) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = weight;
        ctx.stroke();
      }
    }

    function disc(p, radius, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(...p, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    function worldLine(start, end, ink, weight) {
      let a = projection.local(start), b = projection.local(end);
      if (!projection.ortho) {
        if (a[2] < NEAR && b[2] < NEAR) return;
        if (a[2] < NEAR) a = add(a, times(minus(b, a), (NEAR - a[2]) / (b[2] - a[2])));
        if (b[2] < NEAR) b = add(b, times(minus(a, b), (NEAR - b[2]) / (a[2] - b[2])));
      }
      line(projection.screen(a), projection.screen(b), ink, weight);
    }

    function drawGround() {
      let horizon = 0;
      if (projection.ortho) ctx.fillStyle = '#393a3c';
      else {
        horizon = 0.5 - Math.tan(projection.pitch) * projection.focal / height;
        const sky = ctx.createLinearGradient(0, 0, 0, height);
        sky.addColorStop(0, horizon < -0.16 ? '#465262' : '#647f9f');
        sky.addColorStop(clamp(horizon - 0.035, 0, 1), '#bac9d5');
        sky.addColorStop(clamp(horizon + 0.19, 0, 1), '#495461');
        sky.addColorStop(1, horizon > 1.04 ? '#adc1d2' : '#262c35');
        ctx.fillStyle = horizon > 1.16 ? '#97b2cb' : horizon < -0.19 ? '#313b46' : sky;
      }
      ctx.fillRect(0, 0, width, height);
      if (!scene.grid) return;
      const fade = (alpha) => {
        if (projection.ortho) return `#d3d2cd${alpha}`;
        const ink = ctx.createLinearGradient(0, 0, 0, height);
        ink.addColorStop(clamp(horizon + 0.025, 0, 1), '#d3d2cd00');
        ink.addColorStop(clamp(horizon + 0.37, 0.1, 1), `#d3d2cd${alpha}`);
        return ink;
      };
      const minor = fade('23'), major = fade('3a');
      const step = gridStep(18 / projection.scale);
      const { view, target } = scene.camera;
      const plane = view === 'front' || view === 'rear' ? [0, 1] : view === 'right' || view === 'left' ? [2, 1] : [0, 2];
      const count = Math.min(92, Math.ceil(Math.max(width, height) / (projection.scale * step)) * (projection.ortho ? 1 : 3));
      const world = (i, j) => {
        const p = [0, 0, 0];
        p[plane[0]] = i;
        p[plane[1]] = j;
        return p;
      };
      const mid = plane.map((axis) => Math.round(target[axis] / step));
      const low = mid.map((v) => (v - count) * step), high = mid.map((v) => (v + count) * step);
      for (let i = -count; i <= count; i++) {
        const a = mid[0] + i, b = mid[1] + i;
        if (a) worldLine(world(a * step, low[1]), world(a * step, high[1]), a % 5 ? minor : major);
        if (b) worldLine(world(low[0], b * step), world(high[0], b * step), b % 5 ? minor : major);
      }
      for (let axis = 0; axis < AXES.length; axis++) {
        if (projection.ortho && !plane.includes(axis)) continue;
        const reach = count * step + Math.abs(target[axis]);
        worldLine(times(AXES[axis], -reach), times(AXES[axis], reach), `${COLORS[axis]}a6`, 1.25);
      }
    }

    function castShadows() {
      if (projection.ortho || projection.eye[1] <= 0) return;
      ctx.beginPath();
      for (const { basis, half, center, inverse } of parts) {
        const shadow = CORNERS.map(signs => {
          const [x, y, z] = add(center, combined(basis, signs.map((sign, axis) => sign * half[axis])));
          const height = Math.max(y, 0);
          return projection.local([x + height * .53, 0, z - height * .48]);
        });
        for (const [axis, sign, indices] of FACES) {
          if (sign * dot(inverse[axis], [-.43, .81, .39]) <= 0) continue;
          const face = clipNear(indices.map(index => shadow[index]));
          if (face.length < 3) continue;
          ctx.moveTo(...projection.screen(face[0]));
          for (let i = 1; i < face.length; i++) ctx.lineTo(...projection.screen(face[i]));
          ctx.closePath();
        }
      }
      ctx.fillStyle = '#0c14286b';
      ctx.fill();
    }
    function drawSolids() {
      const surfaces = [];
      for (const { node, basis, inverse, center, half } of parts) {
        const vertices = CORNERS.map((signs) => projection.local(add(center, combined(basis, signs.map((sign, i) => sign * half[i])))));
        const eyeFromCenter = minus(projection.eye, center);
        for (const [axis, sign, indices] of FACES) {
          const normal = inverse[axis];
          const facing = projection.ortho ? -sign * dot(normal, projection.forward)
            : sign * dot(normal, eyeFromCenter) - half[axis];
          if (facing < 1e-8) continue;
          const corners = indices.map((i) => vertices[i]);
          const face = projection.ortho ? corners : clipNear(corners);
          if (face.length < 3) continue;
          const light = 0.79 + 0.46 * dot(times(unit(normal), sign), [-0.43, 0.81, 0.39]);
          const depth = face.reduce((sum, p) => sum + p[2], 0) / face.length;
          surfaces.push({ node, depth, light, points: face.map(projection.screen) });
        }
      }
      surfaces.sort((a, b) => b.depth - a.depth);
      for (const { node, light, points } of surfaces) {
        const active = node === selectedNode;
        polygon(points, shade(node.color, light), active ? '#f4ba4b' : '#1a1d2365', active ? 1.35 : 0.9);
      }
    }

    function drawMarkers() {
      markers = [];
      for (const node of scene.nodes) {
        if (node.role !== 'spawn') continue;
        const p = projection.point(node.position);
        if (!p) continue;
        const [x, y] = p;
        const color = node === selectedNode ? '#f4ba4b' : '#91b3e8';
        polygon([[x, y - 7], [x + 7, y], [x, y + 7], [x - 7, y]], '#252936b0', color, 1.4);
        line([x - 3, y], [x + 3, y], color);
        line([x, y - 3], [x, y + 3], color);
        markers.push({ node, p });
      }
    }

    const origin2D = () => [RULER + Math.min(120, (width - RULER) * 0.22), RULER + Math.min(75, (height - RULER) * 0.24)];

    function project2D(camera) {
      const scale = camera.zoom * PIXELS_PER_2D_UNIT;
      const [left, top] = origin2D();
      const x = left - camera.target[0] * scale, y = top - camera.target[1] * scale;
      return { x, y, scale, point: (p) => [x + p[0] * scale, y + p[1] * scale] };
    }

    function draw2D() {
      const { x, y, scale, point } = projection;
      const step = gridStep(8 / scale);
      ctx.fillStyle = '#4b4b4d';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(RULER, RULER, width - RULER, height - RULER);
      ctx.clip();
      if (scene.grid) {
        for (let col = Math.ceil((RULER - x) / (step * scale)); x + col * step * scale < width; col++) {
          const px = x + col * step * scale;
          line([px, RULER], [px, height], col % 5 ? '#ffffff0a' : '#ffffff1c');
        }
        for (let row = Math.ceil((RULER - y) / (step * scale)); y + row * step * scale < height; row++) {
          const py = y + row * step * scale;
          line([RULER, py], [width, py], row % 5 ? '#ffffff0a' : '#ffffff1c');
        }
      }
      line([RULER, y], [width, y], `${COLORS[0]}76`);
      line([x, RULER], [x, height], `${COLORS[1]}76`);
      ctx.font = '11px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      flatParts = [];
      for (const { node, basis, center, half } of parts) {
        const points = CORNERS.slice(0, 4).map(([sx, sy]) => point(add(center, combined(basis, [sx * half[0], sy * half[1], 0]))));
        polygon(points, shade(node.color, 1), node === selectedNode ? '#f4ba4b' : '#1a1d235e');
        if (node.text) {
          const [x, y] = point(center);
          ctx.fillStyle = '#161e26';
          ctx.textAlign = 'center';
          ctx.fillText(node.text, x, y, Math.hypot(...minus(points[1], points[0])) - 8);
        }
        flatParts.push({ node, points });
      }
      drawHandles(2);
      ctx.restore();
      ctx.fillStyle = '#292a2c';
      ctx.fillRect(0, 0, width, RULER);
      ctx.fillRect(0, 0, RULER, height);
      ctx.fillStyle = '#58595a';
      ctx.fillRect(0, 0, RULER - 2, RULER - 2);
      ctx.font = '9px system-ui, sans-serif';
      const ticks = (origin, limit, vertical) => {
        const spacing = step * scale;
        for (let i = Math.ceil((RULER - origin) / spacing); origin + i * spacing < limit; i++) {
          const p = Math.round(origin + i * spacing) + 0.5;
          const major = i % 5 === 0;
          const start = RULER - (major ? 8 : 4);
          line(vertical ? [start, p] : [p, start], vertical ? [RULER, p] : [p, RULER], major ? '#949597' : '#646567');
          if (!major) continue;
          const text = String(Number((i * step).toPrecision(6)));
          ctx.fillStyle = '#c5c7c9';
          if (vertical) {
            ctx.save();
            ctx.translate(8, p - 3);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText(text, 0, 0);
            ctx.restore();
          } else ctx.fillText(text, p + 3, 9);
        }
      };
      ticks(x, width, false);
      ticks(y, height, true);
    }

    function drawHandles(dimension) {
      handles = [];
      if (!selectedNode || (scene.mode !== 'move' && scene.mode !== 'select')) return;
      const pivot = selectedNode.position;
      const origin = projection.point(pivot);
      if (!origin) return;
      const axes = selectedNode.positionAxes || AXES;
      const targetSize = scene.mode === 'move' ? 74 : 63;
      const length = dimension === 2 || projection.ortho ? targetSize / projection.scale
        : targetSize * projection.local(pivot)[2] / projection.focal;
      for (let axis = dimension - 1; axis >= 0; axis--) {
        const basis = axes[axis];
        const magnitude = Math.hypot(...basis);
        if (magnitude < 1e-9) continue;
        const localLength = length / magnitude;
        const tip = projection.point(add(pivot, times(basis, localLength)));
        if (!tip) continue;
        const dx = tip[0] - origin[0], dy = tip[1] - origin[1];
        const span = Math.hypot(dx, dy);
        if (span < 18) continue;
        const direction = [dx / span, dy / span];
        const [ux, uy] = direction;
        const base = [tip[0] - ux * 12, tip[1] - uy * 12];
        const active = (gesture?.kind === 'translate' ? gesture.axis : hoveredAxis) === axis;
        const ink = active ? '#fff1da' : COLORS[axis];
        line(origin, base, '#21242ba6', 5);
        line(origin, base, ink, active ? 2.8 : 2);
        polygon([tip, [base[0] - uy * 5, base[1] + ux * 5], [base[0] + uy * 5, base[1] - ux * 5]], ink, '#25262b75');
        handles.push({ axis, basis, pivot, origin, direction, span, localLength });
      }
      disc(origin, 3, '#f3eadf');
    }

    function drawOrientation() {
      const center = [width - 40, 42];
      const order = axisButtons.map((entry) => {
        const { axis, sign } = entry;
        return { ...entry, depth: projection.forward[axis] * sign };
      }).sort((a, b) => b.depth - a.depth);
      for (let i = 0; i < order.length; i++) {
        const { item, axis, sign, view, depth } = order[i];
        const p = [center[0] + projection.right[axis] * sign * 26, center[1] - projection.up[axis] * sign * 26];
        if (Math.abs(depth) < 0.97) line(center, p, `${COLORS[axis]}${sign > 0 ? 'ee' : '88'}`, sign > 0 ? 2 : 1);
        item.style.left = `${p[0]}px`;
        item.style.top = `${p[1]}px`;
        item.style.zIndex = String(i);
        item.hidden = depth > 0.91;
        item.setAttribute('aria-pressed', String(scene.camera.view === view));
      }
    }

    function draw() {
      if (!scene) return;
      ({ width, height } = canvas.getBoundingClientRect());
      if (width < 32 || height < 32) return;
      const dpr = doc.defaultView.devicePixelRatio || 1;
      const pixelsWide = Math.round(width * dpr), pixelsHigh = Math.round(height * dpr);
      if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
      if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
      ctx.setTransform(pixelsWide / width, 0, 0, pixelsHigh / height, 0, 0);
      const is2D = scene.dimension === 2;
      projection = is2D ? project2D(scene.camera) : project3D(scene.camera, width, height);
      const label = is2D ? '2D scene viewport' : '3D scene viewport';
      if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
      viewMenu.hidden = orientation.hidden = is2D;
      zoomControls.hidden = !is2D;
      if (is2D) {
        resetZoom.textContent = `${Math.round(scene.camera.zoom * 100)}%`;
        resetZoom.setAttribute('aria-label', `Reset zoom (currently ${resetZoom.textContent})`);
        draw2D();
      } else {
        viewSummary.textContent = VIEWS[scene.camera.view];
        for (const [view] of views) viewButtons.get(`menu-${view}`).setAttribute('aria-pressed', String(scene.camera.view === view));
        drawGround();
        castShadows();
        drawSolids();
        drawMarkers();
        drawHandles(3);
        drawOrientation();
      }
    }

    function render(next) {
      scene = next;
      parts = partsFor(next.nodes);
      selectedNode = next.nodes.find((node) => node.id === next.selected);
      version++;
      draw();
    }

    function cameraChanged() {
      const before = version;
      hooks.camera?.();
      if (before === version) draw();
    }

    function setView(view) {
      if (!scene || gesture || scene.camera.view === view) return;
      scene.camera.view = view;
      cameraChanged();
    }

    function frame(position) {
      if (!scene || gesture || !position) return;
      const { camera, dimension } = scene;
      camera.target = position.slice();
      if (dimension === 2) {
        const [x, y] = origin2D();
        camera.target[0] += (x - width / 2) / projection.scale;
        camera.target[1] += (y - height / 2) / projection.scale;
      }
      cameraChanged();
    }

    function navigate(dx, dy, pan) {
      if (!(dx || dy)) return;
      const { camera, dimension } = scene;
      if (dimension === 2) {
        camera.target = [camera.target[0] - dx / projection.scale, camera.target[1] - dy / projection.scale, camera.target[2]];
      } else if (pan) {
        camera.target = add(camera.target, add(times(projection.right, -dx / projection.scale), times(projection.up, dy / projection.scale)));
      } else {
        const [yaw, pitch] = ORTHOGONAL[camera.view] || [camera.yaw, camera.pitch];
        camera.view = 'perspective';
        camera.yaw = (yaw - dx * 0.009) % (2 * Math.PI);
        camera.pitch = clamp(pitch + dy * 0.008, -1.49, 1.49);
      }
      cameraChanged();
    }

    function adjustZoom(value, anchor) {
      if (!scene || gesture) return;
      const { camera, dimension } = scene;
      const zoom = clamp(value, 0.2, 6);
      if (zoom === camera.zoom) return;
      if (dimension === 2 && anchor) {
        const factor = (1 / camera.zoom - 1 / zoom) / PIXELS_PER_2D_UNIT;
        const { x, y } = projection;
        camera.target = [camera.target[0] + (anchor[0] - x) * factor, camera.target[1] + (anchor[1] - y) * factor, camera.target[2]];
      }
      camera.zoom = zoom;
      cameraChanged();
    }

    const zoomBy = (factor, anchor) => { if (scene) adjustZoom(scene.camera.zoom * factor, anchor); };

    function pick(x, y) {
      if (scene.dimension === 2) {
        if (x < RULER || y < RULER) return null;
        for (let i = flatParts.length - 1; i >= 0; i--) {
          const { node, points } = flatParts[i];
          const sides = points.map(([ax, ay], index) => {
            const [bx, by] = points[(index + 1) % points.length];
            return (bx - ax) * (y - ay) - (by - ay) * (x - ax);
          });
          if ((sides.some((v) => v > 0) && sides.every((v) => v >= 0)) || (sides.some((v) => v < 0) && sides.every((v) => v <= 0))) return node.id;
        }
        return null;
      }
      for (const { node, p } of markers) {
        if (Math.hypot(x - p[0], y - p[1]) <= 9) return node.id;
      }
      const ray = projection.ray(x, y);
      if (!projection.ortho) ray.origin = add(ray.origin, times(ray.dir, NEAR / dot(ray.dir, projection.forward)));
      else {
        let front = 0;
        for (const { center, basis, half } of parts) {
          const radius = basis.reduce((sum, axis, i) => sum + Math.abs(dot(axis, ray.dir)) * half[i], 0);
          front = Math.min(front, dot(minus(center, ray.origin), ray.dir) - radius);
        }
        if (front < 0) ray.origin = add(ray.origin, times(ray.dir, front - NEAR));
      }
      let nearest = Infinity, hit = null;
      for (const part of parts) {
        const distance = hitBox(ray, part);
        if (distance < nearest) {
          nearest = distance;
          hit = part.node.id;
        }
      }
      return hit;
    }

    function handleAt(x, y, touch) {
      let nearest = touch ? 15 : 10;
      let hit;
      if (scene.dimension === 2 && (x < RULER || y < RULER)) return hit;
      for (const handle of handles) {
        const [dx, dy] = [x - handle.origin[0], y - handle.origin[1]];
        const [ux, uy] = handle.direction;
        const along = dx * ux + dy * uy;
        if (along < Math.min(handle.span * 0.42, touch ? 22 : 15)) continue;
        const distance = Math.hypot(dx - ux * Math.min(along, handle.span), dy - uy * Math.min(along, handle.span));
        if (distance < nearest) {
          hit = handle;
          nearest = distance;
        }
      }
      return hit;
    }

    function position(event) {
      const r = canvas.getBoundingClientRect();
      return [event.clientX - r.left, event.clientY - r.top];
    }

    function dragCoordinate(current, p) {
      const { cameraProjection, direction, pivot, basis, span, localLength, start } = current;
      const linear = ((p[0] - start[0]) * direction[0] + (p[1] - start[1]) * direction[1]) * localLength / span;
      if (!cameraProjection.ray || cameraProjection.ortho) return linear;
      const { origin, dir } = cameraProjection.ray(...p);
      const normalized = unit(basis), between = minus(origin, pivot);
      const alignment = dot(dir, normalized);
      const divisor = 1 - alignment ** 2;
      return divisor < 0.025 ? null : (dot(between, normalized) - alignment * dot(dir, between)) / divisor / Math.hypot(...basis);
    }

    function moveGesture(p) {
      const current = gesture;
      const [dx, dy] = minus(p, current.last);
      if (current.kind === 'tap' && Math.hypot(...minus(p, current.start)) > 5) {
        current.kind = current.touch || scene.mode === 'inspect' ? 'navigate' : 'ignore';
      }
      if (current.kind === 'navigate') {
        navigate(dx, dy, current.pan);
        canvas.style.cursor = 'grabbing';
      } else if (current.kind === 'translate') {
        const coordinate = dragCoordinate(current, p);
        if (coordinate !== null) {
          const delta = Math.round((coordinate - current.offset) * 1000) / 1000;
          if (delta !== current.delta) {
            current.delta = delta;
            current.previewed = true;
            hooks.preview(current.node, current.axis, delta);
          }
        }
      }
      current.last = p;
    }

    function finish(event, aborted) {
      if (!gesture || (event && gesture.id !== event.pointerId)) return false;
      if (!aborted) moveGesture(position(event));
      const current = gesture;
      gesture = null;
      hoveredAxis = -1;
      canvas.style.cursor = '';
      if (canvas.hasPointerCapture(current.id)) canvas.releasePointerCapture(current.id);
      if (current.kind === 'translate' && current.previewed) {
        if (aborted || !current.delta) hooks.cancel();
        else hooks.commit();
      } else if (current.kind === 'tap' && !aborted) {
        hooks.pick(pick(...current.last));
      }
      draw();
      return true;
    }

    canvas.addEventListener('pointerdown', (event) => {
      if (!projection || gesture || (event.button !== 0 && event.button !== 1)) return;
      const p = position(event);
      canvas.focus({ preventScroll: true });
      event.preventDefault();
      const navigation = event.button === 1 || event.altKey;
      const touch = event.pointerType === 'touch';
      const handle = !navigation && handleAt(...p, touch);
      gesture = { id: event.pointerId, start: p, last: p, touch, kind: navigation ? 'navigate' : 'tap', pan: event.shiftKey };
      if (handle) {
        const edit = { ...gesture, ...handle, kind: 'translate', node: selectedNode.id, cameraProjection: projection, delta: 0 };
        const offset = dragCoordinate(edit, p);
        if (offset !== null) gesture = { ...edit, offset };
      }
      canvas.setPointerCapture(event.pointerId);
      if (gesture.kind === 'translate') draw();
    });

    canvas.addEventListener('pointermove', (event) => {
      if (!projection) return;
      const p = position(event);
      if (gesture) {
        if (gesture.id === event.pointerId) moveGesture(p);
        return;
      }
      hooks.pointer?.({ x: p[0], y: p[1] });
      const nextAxis = handleAt(...p, event.pointerType === 'touch')?.axis ?? -1;
      canvas.style.cursor = nextAxis >= 0 ? 'move' : pick(...p) !== null ? 'pointer' : '';
      if (nextAxis === hoveredAxis) return;
      hoveredAxis = nextAxis;
      draw();
    });
    canvas.addEventListener('pointerleave', () => {
      if (gesture) return;
      canvas.style.cursor = '';
      if (hoveredAxis < 0) return;
      hoveredAxis = -1;
      draw();
    });
    canvas.addEventListener('pointerup', (event) => finish(event, false));
    canvas.addEventListener('pointercancel', (event) => finish(event, true));
    canvas.addEventListener('lostpointercapture', (event) => finish(event, true));
    canvas.addEventListener('wheel', (event) => {
      if (!projection || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const speed = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
      zoomBy(Math.exp(clamp(-event.deltaY * speed * 0.0015, -1, 1)), position(event));
    }, { passive: false });
    viewMenu.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !viewMenu.open) return;
      viewMenu.open = false;
      viewSummary.focus({ preventScroll: true });
      event.stopPropagation();
    });
    canvas.addEventListener('blur', () => finish(null, true));

    return { render, frame, cancel: () => finish(null, true) };
  };
})();
