const GaugeCAD = (() => {
  const radians = Math.PI / 180;
  const turn = 2 * Math.PI;
  const bevel = 3;
  const labelHeight = 18;
  const labelDirections = [[0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]];
  const bolt = 45 / Math.sqrt(2);

  function fixture(id, { name, filename, outline, thickness, bores, clearance }) {
    const circles = bores.map(([x, y, radius], index) => ({ id: `CIR${index + 1}`, x, y, radius }));
    const holes = circles.map((feature, index) => {
      const [, , , depth, step, stepDepth] = bores[index];
      return { ...feature, depth, step, stepDepth };
    });
    for (const [x, y, radius, depth] of clearance) holes.push({ x, y, radius, depth });

    // A constant-width inset between the two convex, counterclockwise rings.
    const normals = outline.map(([x, y], i) => {
      const [nx, ny] = outline[(i + 1) % outline.length];
      const length = Math.hypot(nx - x, ny - y);
      return [(ny - y) / length, (x - nx) / length];
    });
    const rim = outline.map(([x, y], i) => {
      const [ax, ay] = normals[(i + normals.length - 1) % normals.length];
      const [bx, by] = normals[i];
      const inset = bevel / (1 + ax * bx + ay * by);
      return [x - (ax + bx) * inset, y - (ay + by) * inset];
    });
    const face = rim.map(([x, y]) => [x, y, 0]);
    const underside = outline.map(([x, y]) => [x, y, -thickness + bevel]);
    const sides = outline.map(([x, y], i) => {
      const j = (i + 1) % outline.length;
      const [nx, ny] = outline[j];
      const [rx, ry] = rim[i];
      const [sx, sy] = rim[j];
      return {
        normal: normals[i],
        wall: [[x, y, -bevel], [nx, ny, -bevel], [nx, ny, -thickness + bevel], [x, y, -thickness + bevel]],
        lower: [[x, y, -thickness + bevel], [nx, ny, -thickness + bevel], [sx, sy, -thickness], [rx, ry, -thickness]],
        upper: [face[i], face[j], [nx, ny, -bevel], [x, y, -bevel]],
      };
    });
    let surfaces, features;

    function contactSurfaces() {
      return surfaces ??= GaugeTactile.features(id).map(feature => {
        if (feature.type === 'plane') return { feature, boundary: convexHull(feature.sites) };

        const [x, y, z] = feature.anchor ?? feature.center;
        const half = feature.span / 2;
        const dx = feature.direction[0] * half, dy = feature.direction[1] * half;
        const ax = x - dx, ay = y - dy, bx = x + dx, by = y + dy;
        const top = -bevel, bottom = z - 5;
        return {
          feature,
          boundary: [[ax, ay, top], [bx, by, top], [bx, by, bottom], [ax, ay, bottom]],
          contact: [[ax, ay, z], [bx, by, z]],
        };
      });
    }

    function projectSurfaces(view) {
      const [vx, vy] = view.toward;
      const targets = [];
      for (const { feature, boundary, contact } of contactSurfaces()) {
        const [nx, ny, nz] = feature.normal;
        if ((nx * vx + ny * vy) * view.ce + nz * view.se <= 1e-8) continue;

        let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
        const points = boundary.map(point => {
          const projected = view.project(point);
          const [x, y] = projected;
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
          return projected;
        });
        targets.push({
          feature, points, contact: contact?.map(view.project),
          x: (left + right) / 2, y: (top + bottom) / 2,
          rx: (right - left) / 2, ry: (bottom - top) / 2,
        });
      }
      return targets;
    }

    function project(width, height, { azimuth = -24, elevation = 42, zoom = 1 } = {}) {
      const a = azimuth * radians;
      const e = elevation * radians;
      const ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
      let radiusX = 0, radiusY = 0;
      for (const [x, y] of outline) {
        radiusX = Math.max(radiusX, Math.abs(ca * x - sa * y));
        radiusY = Math.max(radiusY, Math.abs(sa * x + ca * y));
      }
      const scale = Math.max(.01, Math.min((width - 48) / (2 * radiusX),
        (height - 84) / (2 * radiusY * se + thickness * ce))) * zoom;
      const ox = width / 2;
      const oy = height / 2 - thickness * ce * scale / 2;
      const view = {
        scale, ce, se, toward: [sa, ca],
        project: ([x, y, z]) => [ox + (ca * x - sa * y) * scale, oy + ((sa * x + ca * y) * se - z * ce) * scale],
        plane: (x, y) => {
          if (Math.abs(se) < 1e-8) return null;
          const u = (x - ox) / scale, v = (y - oy) / (scale * se);
          return [ca * u + sa * v, -sa * u + ca * v];
        },
      };
      view.targets = projectSurfaces(view);
      return view;
    }

    function pick(view, x, y) {
      const label = view.labels?.find(box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom);
      if (label) return label.id;
      const point = view.plane(x, y);
      if (point) {
        const [wx, wy] = point;
        const aperture = circles.find(feature => (wx - feature.x) ** 2 + (wy - feature.y) ** 2 <= feature.radius ** 2);
        if (aperture) return aperture.id;
      }
      const target = view.targets.find(({ points }) => contains(points, [x, y]));
      return target?.feature.id ?? null;
    }

    function draw(ctx, width, height, view, { selected, hover, actual, programmed = [] } = {}) {
      const p = view.project;
      const [vx, vy] = view.toward;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      const polygon = points => {
        ctx.moveTo(...p(points[0]));
        for (let i = 1; i < points.length; i++) ctx.lineTo(...p(points[i]));
        ctx.closePath();
      };
      const stroke = (color, weight = 1) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = weight;
        ctx.stroke();
      };
      const fill = (points, material, edge, weight = 1) => {
        ctx.beginPath();
        polygon(points);
        ctx.fillStyle = material;
        ctx.fill();
        if (edge) stroke(edge, weight);
      };
      const segment = (x, y, endX, endY, color, weight) => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(endX, endY);
        stroke(color, weight);
      };
      const steel = (level) => `rgb(${level - 4}, ${level}, ${level + 2})`;
      const edge = '#333f42';
      ctx.save();
      ctx.shadowColor = '#05292f77';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 9;
      fill(underside, '#263a40');
      ctx.restore();
      for (const { normal: [nx, ny], wall, lower } of sides) {
        const toward = nx * vx + ny * vy;
        if (toward <= 0 || view.ce <= 1e-8) continue;
        const tone = 125 + Math.round((-nx - ny) * 21);
        if (toward * view.ce > view.se) fill(lower, steel(tone - 20), edge, .75);
        fill(wall, steel(tone), edge, .85);
      }
      for (const { normal: [nx, ny], upper } of sides) {
        if ((nx * vx + ny * vy) * view.ce + view.se <= 0) continue;
        fill(upper, steel(190 + Math.round((-nx - ny) * 20)), edge, .75);
      }

      const apertures = holes.map(hole => {
        const [x, y] = p([hole.x, hole.y, 0]);
        const rx = hole.radius * view.scale;
        return { hole, x, y, rx, ry: rx * view.se };
      });
      const ellipse = (x, y, rx, ry) => {
        ctx.moveTo(x + rx, y);
        ctx.ellipse(x, y, rx, ry, 0, 0, turn);
        ctx.closePath();
      };
      const surface = ctx.createLinearGradient(width * .27, height * .16, width * .68, height * .81);
      surface.addColorStop(0, '#e0e9ed');
      surface.addColorStop(.34, '#abb8c0');
      surface.addColorStop(.64, '#ced7dc');
      surface.addColorStop(1, '#929ea5');
      ctx.beginPath();
      polygon(face);
      for (const { x, y, rx, ry } of apertures) ellipse(x, y, rx, ry);
      ctx.fillStyle = surface;
      ctx.fill('evenodd');
      stroke('#29363a', 1.05);

      for (const { feature, points, contact } of view.targets) {
        const active = selected === feature.id, pointed = hover === feature.id;
        const tint = active ? '#fff450' : pointed ? '#ffef81' : contact ? '#b7d8d8' : '#44676c';
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
        ctx.closePath();
        ctx.fillStyle = active ? '#fff45055' : pointed ? '#ffef8155' : '#3d73794d';
        ctx.fill();
        if (pointed && !active) ctx.setLineDash([4, 2]);
        stroke(tint, active ? 2 : 1.25);
        ctx.setLineDash([]);
        if (contact) segment(...contact[0], ...contact[1], tint, 1);
      }

      for (const { hole, x, y, rx, ry } of apertures) {
        const offset = view.ce * view.scale;
        const wall = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
        wall.addColorStop(0, '#505e66');
        wall.addColorStop(.36, '#253038');
        wall.addColorStop(.72, '#849198');
        wall.addColorStop(1, '#586972');
        ctx.save();
        ctx.beginPath();
        ellipse(x, y, rx, ry);
        ctx.clip();
        ctx.fillStyle = wall;
        ctx.fill();

        const floorY = y + hole.depth * offset;
        ctx.beginPath();
        ellipse(x, floorY, rx, ry);
        ctx.fillStyle = hole.step ? '#8a9498' : '#323b3e';
        ctx.fill();
        stroke(edge, .8);
        if (hole.step) {
          const stepX = hole.step * view.scale;
          const stepY = stepX * view.se;
          ctx.save();
          ctx.beginPath();
          ellipse(x, floorY, stepX, stepY);
          ctx.clip();
          ctx.fillStyle = wall;
          ctx.fill();
          ctx.beginPath();
          ellipse(x, y + hole.stepDepth * offset, stepX, stepY);
          ctx.fillStyle = '#323b3e';
          ctx.fill();
          ctx.restore();
          ctx.beginPath();
          ellipse(x, floorY, stepX, stepY);
          stroke('#253134');
        }
        ctx.restore();

        ctx.beginPath();
        ellipse(x, y, rx, ry);
        if (hole.id && selected === hole.id) {
          stroke('#514512', 3.7);
          stroke('#fff450', 2.1);
        } else if (hole.id && hover === hole.id) {
          ctx.setLineDash([4, 2]);
          stroke('#ffef81', 2);
          ctx.setLineDash([]);
        } else {
          stroke(hole.id ? '#794841' : '#374346', 1.1);
        }
      }

      if (actual && (circles.some(feature => feature.id === actual.id) ||
        view.targets.some(({ feature }) => feature.id === actual.id))) {
        const [x, y] = p(actual.center);
        segment(x - 5, y, x + 5, y, '#e3fffa', 1.3);
        segment(x, y - 5, x, y + 5, '#e3fffa', 1.3);
        for (const hit of actual.hits) {
          const [hx, hy] = p(hit);
          ctx.beginPath();
          ctx.arc(hx, hy, 2.8, 0, turn);
          ctx.fillStyle = '#e9fff9';
          ctx.fill();
          stroke('#185b6b', 1.2);
        }
      }

      view.labels = drawLabels(ctx, width, height, apertures.concat(view.targets), { selected, hover, actual, programmed }, segment);
      drawAxes(ctx, height, view, segment);
      ctx.restore();
    }

    return {
      name, filename,
      get features() { return features ??= circles.concat(contactSurfaces().map(({ feature }) => feature)); },
      project, pick, draw,
    };
  }

  function cross([ax, ay], [bx, by], [cx, cy]) {
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  }

  function convexHull(sites) {
    const sorted = sites.slice().sort(([ax, ay], [bx, by]) => ax - bx || ay - by);
    const half = points => {
      const chain = [];
      for (const point of points) {
        while (chain.length >= 2 && cross(chain.at(-2), chain.at(-1), point) <= 0) chain.pop();
        chain.push(point);
      }
      chain.pop();
      return chain;
    };
    return half(sorted).concat(half(sorted.reverse()));
  }

  function contains(points, point) {
    let sign = 0;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const side = Math.sign(cross(points[j], points[i], point));
      if (!side) continue;
      if (sign && side !== sign) return false;
      sign = side;
    }
    return sign !== 0;
  }

  function polygonRim(points, x, y, dx, dy) {
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[j], [bx, by] = points[i];
      const sx = bx - ax, sy = by - ay;
      const determinant = dx * sy - dy * sx;
      if (!determinant) continue;
      const along = ((ax - x) * dy - (ay - y) * dx) / determinant;
      if (along < 0 || along > 1) continue;
      const distance = ((ax - x) * sy - (ay - y) * sx) / determinant;
      if (distance >= 0) return distance;
    }
    return 0;
  }

  function crossesBore(x, y, box, targets) {
    const dx = Math.max(box.left, Math.min(box.right, x)) - x;
    const dy = Math.max(box.top, Math.min(box.bottom, y)) - y;
    for (const bore of targets) {
      if (!bore.hole || (bore.x === x && bore.y === y)) continue;
      const u = dx / bore.rx, v = dy / Math.max(bore.ry, .01);
      const a = (bore.x - x) / bore.rx, b = (bore.y - y) / Math.max(bore.ry, .01);
      const t = Math.max(0, Math.min(1, (u * a + v * b) / (u * u + v * v)));
      if ((a - t * u) ** 2 + (b - t * v) ** 2 < 1) return true;
    }
    return false;
  }

  function drawLabels(ctx, width, height, targets, { selected, hover, actual, programmed }, segment) {
    ctx.font = '600 11px "Segoe UI", Tahoma, Arial, sans-serif';
    ctx.textBaseline = 'middle';
    const placed = [
      { left: 0, right: 69, top: height - 57, bottom: height },
      { left: width - 138, right: width, top: height - 31, bottom: height },
      { left: width - 64, right: width, top: 0, bottom: 64 },
      { left: 0, right: width - 64, top: 0, bottom: 30 }
    ];
    const overlaps = (a, b) => a.left < b.right + 3 && a.right > b.left - 3 && a.top < b.bottom + 3 && a.bottom > b.top - 3;
    const occupied = targets.map(({ x, y, rx, ry }) => ({ left: x - rx, right: x + rx, top: y - ry, bottom: y + ry }));
    const leaders = [];
    const priority = selected && targets.find(target => (target.hole ?? target.feature)?.id === selected);

    for (let i = priority ? -1 : 0; i < targets.length; i++) {
      if (i >= 0 && targets[i] === priority) continue;
      const { hole, feature, x, y, rx, ry, points } = i < 0 ? priority : targets[i];
      const { id } = hole ?? feature;
      if (!id || x + rx < 0 || x - rx > width || y + ry < 0 || y - ry > height) continue;
      const tag = programmed.includes(id) ? `${id}*` : id;
      const tagWidth = Math.ceil(ctx.measureText(`${id}*`).width) + 8;
      let box, fallback;
      const outward = y > height / 2 ? -1 : 1;
      for (const gap of [5, 13, 24, 38, 52, 68, 84, 100]) {
        for (const [dx, dy] of labelDirections) {
          const left = Math.round(x - tagWidth / 2 + dx * (rx + tagWidth / 2 + gap));
          const top = Math.round(y - labelHeight / 2 + dy * outward * (ry + labelHeight / 2 + gap));
          const candidate = { id, left, top, right: left + tagWidth, bottom: top + labelHeight };
          if (left < 2 || top < 2 || candidate.right > width - 2 || candidate.bottom > height - 2) continue;
          if (occupied.some(aperture => overlaps(candidate, aperture)) || placed.some(label => overlaps(candidate, label))) continue;
          const ax = Math.max(left, Math.min(candidate.right, x));
          const ay = Math.max(top, Math.min(candidate.bottom, y));
          const line = {
            left: Math.min(x, ax), right: Math.max(x, ax),
            top: Math.min(y, ay), bottom: Math.max(y, ay),
            start: [x, y], end: [ax, ay],
          };
          if (placed.some(label => overlaps(line, label)) || leaders.some(previous =>
            overlaps(previous, candidate) || (overlaps(previous, line) &&
              cross(previous.start, previous.end, line.start) * cross(previous.start, previous.end, line.end) <= 0 &&
              cross(line.start, line.end, previous.start) * cross(line.start, line.end, previous.end) <= 0))) continue;
          candidate.line = line;
          if (crossesBore(x, y, candidate, targets)) {
            fallback ??= candidate;
            continue;
          }
          box = candidate;
          break;
        }
        if (box) break;
      }
      box ??= fallback;
      if (!box) continue;
      placed.push(box);
      leaders.push(box.line);

      const { left, top, right, bottom } = box;
      const anchorX = Math.max(left, Math.min(right, x));
      const anchorY = Math.max(top, Math.min(bottom, y));
      const dx = anchorX - x, dy = anchorY - y;
      const rimFraction = points ? polygonRim(points, x, y, dx, dy) : 1 / Math.hypot(dx / rx, dy / Math.max(ry, .01));
      const active = id === selected || id === hover;
      segment(x + dx * rimFraction, y + dy * rimFraction, anchorX, anchorY, active ? '#fff3a0' : '#384a4e');
      ctx.beginPath();
      ctx.roundRect(left + .5, top + .5, tagWidth - 1, labelHeight - 1, 3);
      ctx.fillStyle = active ? '#fff5a9' : '#16333eea';
      ctx.fill();
      ctx.strokeStyle = active ? '#675614' : id === actual?.id ? '#95fbed' : '#e5f8ff91';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = active ? '#182226' : '#f6fcff';
      ctx.fillText(tag, left + 4, top + labelHeight / 2);
    }
    return placed.filter(box => box.id);
  }

  function drawAxes(ctx, height, view, segment) {
    const x = 31, y = height - 29;
    const [ox, oy] = view.project([0, 0, 0]);
    for (const [point, color, name] of [
      [[19, 0, 0], '#ff8c7e', 'X'],
      [[0, 19, 0], '#a6eca9', 'Y'],
      [[0, 0, 19], '#a3e9ff', 'Z'],
    ]) {
      const [px, py] = view.project(point);
      const dx = (px - ox) / view.scale, dy = (py - oy) / view.scale;
      if (Math.hypot(dx, dy) < 1) continue;
      segment(x, y, x + dx, y + dy, color, 1.4);
      ctx.fillStyle = color;
      ctx.fillText(name, x + dx + (dx < -2 ? -8 : 4), y + dy + (dy < -2 ? -3 : 5));
    }
    ctx.fillStyle = '#dce8e8';
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }

  return {
    fixtures: {
      flange: fixture('flange', {
        name: 'Flange Block', filename: 'Flange_Block.CAD', thickness: 27,
        outline: [[-79, -60], [70, -60], [91, -43], [91, 42], [69, 60], [-66, 60], [-91, 41], [-91, -42]],
        bores: [[0, 0, 23, 11, 16.5, 25], [0, 45, 6, 18], [bolt, bolt, 6, 18], [45, 0, 6, 18],
          [bolt, -bolt, 6, 18], [0, -45, 6, 18], [-bolt, -bolt, 6, 18], [-45, 0, 6, 18], [-bolt, bolt, 6, 18]],
        clearance: [[-69, -32, 9, 18], [69, 31, 9, 18], [-72, 33, 3.2, 15], [72, -34, 3.2, 15]],
      }),
      valve: fixture('valve', {
        name: 'Valve Body', filename: 'Valve_Body.CAD', thickness: 34,
        outline: [[-72, -49], [-54, -57], [-25, -56], [44, -41], [65, -34], [78, -22], [83, -10], [83, 10],
          [76, 25], [63, 35], [38, 45], [-26, 56], [-54, 57], [-72, 49], [-84, 31], [-89, 10], [-89, -10], [-84, -31]],
        bores: [[-39, 0, 18, 16, 11, 29], [39, 0, 13, 14, 8, 26], [-39, 36, 5, 13], [10, 27, 6, 21],
          [-39, -36, 5, 13], [10, -27, 6, 21]],
        clearance: [[-70, 0, 8, 22], [66, 0, 5, 22]],
      }),
    },
  };
})();
