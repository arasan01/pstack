'use strict';

const Drawing = (() => {
  const { point3, wallFace, wallPoint } = Floor;
  const fixtureTone = { washbasin: '#e6e2d8', bath: '#eeece3', wc: '#eeeae2', radiator: '#c9c8c4' };
  const severity = { whole: [126, 186, 111], cut: [235, 205, 108], critical: [229, 109, 100] };
  const fmt = n => Number(n.toFixed(2)).toString();
  const points = polygon => polygon.map(p => p.join(',')).join(' ');
  const ringPath = ring => `M${ring.map(p => p.join(' ')).join('L')}Z`;
  const shapePath = ({ polygon, holes = [] }, projectPoint) =>
    [polygon, ...holes].map(ring => ringPath(projectPoint ? ring.map(projectPoint) : ring)).join('');
  const rect = (l, t, r, b) => [[l, t], [r, t], [r, b], [l, b]];
  const planPoint = (wall, u) => {
    const [x, , z] = wallPoint(wall, [u, 0]);
    return [x, z];
  };
  const wallCoordinate = (wall, p) => (p[wall.axis === 0 ? 2 : 0] - wall.a[wall.tangent]) * Math.sign(wall.b[wall.tangent] - wall.a[wall.tangent]);
  const svgLine = (a, b, css) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="${css}"/>`;
  const svgText = (x, y, label, css = 'dim-label') => `<text x="${x}" y="${y}" class="${css}">${label}</text>`;
  const svgPoly = (polygon, css, fill = '') => `<polygon points="${points(polygon)}" class="${css}"${fill ? ` fill="${fill}"` : ''}/>`;
  const edgePoint = ({ axis, at }, u, offset = 0) => axis === 0 ? [at + offset, u] : [u, at + offset];
  const defaultGrout = '#716e60', defaultStone = '#b7aa97';
  const defaultWall = ['#d1cdc5', '#dedad1'];
  const paletteCache = new Map(), wallCache = new WeakMap(), floorCache = new WeakMap();
  const polygonBounds = new WeakMap();
  const color = (str, fallback) => typeof str === 'string' && /^#[0-9a-f]{6}$/i.test(str) ? str : fallback;

  function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
  function lit(channels, light) { return `rgb(${channels.map(n => Math.max(0, Math.min(255, Math.round(n * light)))).join(',')})`; }

  function palette(base, light = 1) {
    const key = `${base}:${light}`;
    if (paletteCache.has(key)) return paletteCache.get(key);
    const channels = rgb(base);
    const result = Object.fromEntries(Object.entries({ stone: null, ...severity }).map(([name, overlay]) => [name,
      Array.from({ length: 8 }, (_, tone) => lit(channels.map((c, i) => (overlay ? c * 0.37 + overlay[i] * 0.63 : c) + (tone - 3) * 2.8), light))]));
    if (paletteCache.size >= 64) paletteCache.clear();
    paletteCache.set(key, result);
    return result;
  }

  const tileFill = (tile, colors, active) => colors[active ? tile.cut : 'stone'][tile.tone];
  const gridEnabled = layers => layers.grid !== false;
  const shown = (layers, key, fallback = true) => layers[key] ?? fallback;
  const cutOutline = layers => shown(layers, 'edges', shown(layers, 'cuts'));
  const floorId = 'Floor 1';

  function floorModels(base, { project, floorModels }) {
    if (floorModels) return floorModels;
    if (!project?.regions?.length || !base.cuts) return new Map([[floorId, base]]);
    if (!floorCache.has(project)) floorCache.set(project, TileRegions.models(project));
    return floorCache.get(project);
  }

  function floorTarget(state, models) {
    const id = state.surfaceId ?? floorId;
    return state.selected && models.has(id) ? id : null;
  }

  function floorColors(project, id, light) {
    const finish = id === floorId ? project?.floorColor : TileRegions.get(project, id)?.color;
    return palette(color(finish, defaultStone), light);
  }

  function tilesSvg(model, colors, paintCuts, layers, grout, projectPoint) {
    const grid = gridEnabled(layers);
    const style = `class="plan-tile${grid ? '' : ' no-grid'}" style="stroke:${grid ? grout : 'none'}"`;
    return model.tiles.map(tile => {
      const fill = tileFill(tile, colors, paintCuts);
      return tile.holes?.length
        ? `<path d="${shapePath(tile, projectPoint)}" fill-rule="evenodd" fill="${fill}" ${style}/>`
        : `<polygon points="${points(projectPoint ? tile.polygon.map(projectPoint) : tile.polygon)}" fill="${fill}" ${style}/>`;
    }).join('');
  }

  function regionGeometry(region, project, room) {
    const [x, z, right, bottom] = TileRegions.bounds(region, room);
    const overlaps = [], adjacent = [];
    for (const peer of project.regions) {
      if (peer.id === region.id) continue;
      const [px, pz, pr, pb] = TileRegions.bounds(peer, room);
      const l = Math.max(x, px), t = Math.max(z, pz);
      const r = Math.min(right, pr), b = Math.min(bottom, pb);
      if (r > l && b > t) overlaps.push(rect(l, t, r, b));
      else if (l === r && b > t) adjacent.push([[l, t], [l, b]]);
      else if (t === b && r > l) adjacent.push([[l, t], [r, t]]);
    }
    return { bounds: rect(x, z, right, bottom), overlaps, adjacent };
  }

  const overlapStroke = '#68345b', adjacencyStroke = '#195d62';

  function planRegion(region, project, room) {
    const { bounds, overlaps, adjacent } = regionGeometry(region, project, room);
    const { overlapArea, adjacentLength, visibleArea } = TileRegions.relation(project, region.id);
    const [a, , b] = bounds;
    const area = n => n > 0 && n < 100 ? `${fmt(n)} cm²` : `${fmt(n / 10000)} m²`;
    const measures = [`${fmt(b[0] - a[0])} × ${fmt(b[1] - a[1])} cm`, `${area(visibleArea)} exposed`];
    if (adjacentLength > 0) measures.push(`${fmt(adjacentLength)} cm shared edge`);
    if (overlapArea > 0) measures.push(`${area(overlapArea)} overlap`);
    let html = svgPoly(bounds, 'region-outline');
    for (const area of overlaps) html += `<polygon points="${points(area)}" fill="none" stroke="${overlapStroke}" stroke-width="1.5" stroke-dasharray="2 3"/>`;
    for (const [a, b] of adjacent) html += `<path d="M${a.join(' ')}L${b.join(' ')}" fill="none" stroke="${adjacencyStroke}" stroke-width="2.5"/>`;
    const baseline = room.depth + 43, center = room.width / 2;
    html += svgText(center, baseline, measures.slice(0, 2).join(' · '));
    if (measures.length > 2) html += svgText(center, baseline + 16, measures.slice(2).join(' · '));
    return html;
  }

  function hatch(svg) {
    const id = `critical-${svg.id || 'proof'}`;
    return { fill: `url(#${id})`, markup: `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#f1958b"/><path d="M0 0v7" stroke="#922924" stroke-width="1.6"/></pattern>` };
  }

  function diamond([x, y], candidate) {
    return svgPoly([[x, y - 6], [x + 6, y], [x, y + 6], [x - 6, y]], candidate ? 'origin-mark candidate' : 'origin-mark');
  }

  function critical(model, projectPoint, fill, showEdges, showLabels, outsideEdge = () => false) {
    let html = '';
    for (const edge of model.cuts) {
      if (edge.width === null || edge.width >= Floor.minimum) continue;
      const middle = (edge.start + edge.end) / 2;
      let center = middle, distance = Infinity;
      for (const part of edge.pieces) {
        if (showEdges && part.width < Floor.minimum) {
          const inset = part.width * edge.inward;
          const [a, b, c, d] = [edgePoint(edge, part.lo), edgePoint(edge, part.hi), edgePoint(edge, part.hi, inset), edgePoint(edge, part.lo, inset)];
          html += svgPoly([a, b, c, d].map(projectPoint), 'short-piece', fill);
        }
        if (part.width !== edge.width) continue;
        const u = (part.lo + part.hi) / 2;
        if (Math.abs(u - middle) >= distance) continue;
        center = u;
        distance = Math.abs(u - middle);
      }
      if (!showLabels) continue;
      const offset = edge.inward * (outsideEdge(edge) ? -1 : 1);
      html += svgLine(projectPoint(edgePoint(edge, center)), projectPoint(edgePoint(edge, middle, (edge.axis === 0 ? 12 : 9) * offset)), 'cut-leader');
      html += svgText(...projectPoint(edgePoint(edge, middle, (edge.axis === 0 ? 41 : 27) * offset)), `${fmt(edge.width)} cm`, 'cut-label');
    }
    return html;
  }

  function cutAnchor(edge) {
    const middle = (edge.start + edge.end) / 2;
    let u = middle, nearest = Infinity;
    for (const part of edge.pieces) {
      if (part.width !== edge.width) continue;
      const center = (part.lo + part.hi) / 2, distance = Math.abs(center - middle);
      if (distance < nearest) { nearest = distance; u = center; }
    }
    return u;
  }

  function seamCutLabels(seams, walls, project, room, outsideEdge) {
    const isShort = ({ width }) => width !== null && width < Floor.minimum;
    const occupied = walls.filter(isShort).map(edge => edgePoint(
      edge, (edge.start + edge.end) / 2, (edge.axis === 0 ? 41 : 27) * edge.inward * (outsideEdge(edge) ? -1 : 1)
    ));
    const vacant = ([x, z]) => occupied.every(([a, b]) => Math.abs(x - a) >= 62 || Math.abs(z - b) >= 17);
    const inside = ([x, z]) => Floor.fitRect({ x: x - 31, z: z - 13, width: 62, depth: 26 }, project);
    let html = '';
    for (const edge of seams) {
      if (!isShort(edge)) continue;
      const u = cutAnchor(edge), from = edgePoint(edge, u), normal = edge.axis === 0 ? 44 : 26;
      let label;
      for (const tangent of [0, -23, 23, -48, 48]) {
        for (const offset of [-normal, normal, -normal * 2, normal * 2]) {
          const candidate = edgePoint(edge, u + tangent, offset * edge.inward);
          if (inside(candidate) && vacant(candidate)) { label = candidate; break; }
        }
        if (label) break;
      }
      if (!label) {
        const x = Math.max(-35, Math.min(room.width + 33, from[0]));
        label = [x, -57];
        for (let a = -35; !vacant(label) && a <= room.width + 33; a += 62) label = [a, -57];
      }
      occupied.push(label);
      const dx = from[0] - label[0], dz = from[1] - label[1];
      const t = Math.min(1, 30 / Math.abs(dx), 9 / Math.abs(dz));
      const tip = [label[0] + dx * t, label[1] + dz * t];
      html += svgLine(from, tip, 'cut-leader');
      html += `<text x="${label[0]}" y="${label[1]}" class="cut-label" style="font-size:13px">${fmt(edge.width)} cm</text>`;
    }
    return html;
  }

  function regionCutLabels(model, region, room) {
    const [left, top, right, bottom] = TileRegions.bounds(region, room);
    const sides = [
      { at: top, label: top < 16 ? -57 : top - 19, sign: -1, items: [] },
      { at: right, label: right + 15, sign: 1, items: [] },
      { at: bottom, label: bottom + 19, sign: 1, items: [] },
      { at: left, label: left - 15, sign: -1, items: [] }
    ];
    for (const edge of model.cuts) {
      if (edge.width === null || edge.width >= Floor.minimum) continue;
      const side = edge.axis === 0 ? (edge.inward < 0 ? 1 : 3) : (edge.inward < 0 ? 2 : 0);
      sides[side].items.push({ edge, u: cutAnchor(edge) });
    }

    let html = '';
    for (const [side, { at, label, sign, items }] of sides.entries()) {
      if (!items.length) continue;
      const horizontal = side % 2 === 0, gap = horizontal ? 61 : 16;
      const lo = horizontal ? left : top, hi = horizontal ? right : bottom;
      items.sort((a, b) => a.u - b.u);
      const slots = [];
      for (const { u } of items) slots.push(Math.max(slots.length ? slots[slots.length - 1] + gap : -Infinity, u));
      const center = (slots[0] + slots[slots.length - 1]) / 2;
      const shift = Math.max(lo + (hi - lo) / 4, Math.min(hi - (hi - lo) / 4, center)) - center;
      const point = (measure, tangent) => horizontal ? [tangent, measure] : [measure, tangent];
      const align = horizontal ? 'middle' : sign < 0 ? 'end' : 'start';
      for (const [i, { edge, u }] of items.entries()) {
        const slot = slots[i] + shift;
        const leader = [edgePoint(edge, u), point(at + sign * 5, u), point(label - sign * (horizontal ? 9 : 4), slot)];
        const [x, y] = point(label, slot);
        html += `<polyline points="${points(leader)}" class="cut-leader" fill="none"/>`;
        html += `<text x="${x}" y="${y}" class="cut-label" style="text-anchor:${align};font-size:13px">${fmt(edge.width)} cm</text>`;
      }
    }
    return html;
  }

  function dimension(a, b, y, label) {
    return svgLine([a, y], [b, y], 'dimension') + svgLine([a + 4, y - 4], [a - 4, y + 4], 'dimension') + svgLine([b + 4, y - 4], [b - 4, y + 4], 'dimension') + svgText((a + b) / 2, y - 6, label);
  }

  function verticalDimension(x, a, b, label, labelX) {
    const y = (a + b) / 2;
    return svgLine([x, a], [x, b], 'dimension') + svgLine([x - 4, a + 4], [x + 4, a - 4], 'dimension') +
      svgLine([x - 4, b + 4], [x + 4, b - 4], 'dimension') +
      `<text x="${labelX}" y="${y}" class="dim-label" transform="rotate(-90 ${labelX} ${y})">${label}</text>`;
  }

  function planOpening(wall, open) {
    const a = planPoint(wall, open.start), b = planPoint(wall, open.end);
    const { axis, inward } = wall;
    const label = `${fmt(open.end - open.start)} cm`;
    const ordinate = wall.at - inward * 7;
    let html = '';
    if (open.kind === 'door') {
      html += svgLine(a, b, 'threshold') + svgLine(a, open.leafEnd, 'door-leaf');
      const radius = open.end - open.start;
      const cross = (b[0] - a[0]) * (open.leafEnd[1] - a[1]) - (b[1] - a[1]) * (open.leafEnd[0] - a[0]);
      html += `<path class="door-swing" d="M${b.join(' ')} A${radius} ${radius} 0 0 ${cross > 0 ? 1 : 0} ${open.leafEnd.join(' ')}"/>`;
    } else {
      const t = wall.tangent;
      html += `<path d="M${edgePoint(wall, a[t], -4 * inward).join(' ')}L${edgePoint(wall, b[t], -4 * inward).join(' ')}M${a.join(' ')}L${b.join(' ')}" fill="none" stroke="#46737a" stroke-width="1.5"/>`;
    }
    return html + (axis === 1
      ? dimension(Math.min(a[0], b[0]), Math.max(a[0], b[0]), ordinate + (inward < 0 ? 12 : 0), label)
      : verticalDimension(ordinate, Math.min(a[1], b[1]), Math.max(a[1], b[1]), label, ordinate - inward * 7));
  }

  function planWallPath(walls, openings, perimeter) {
    const chains = [];
    let chain = [walls[0].a], gaps = false;
    for (const wall of walls) {
      const spans = [...openings.get(wall.name)].sort((a, b) => a.start - b.start);
      let from = 0;
      for (const { start, end } of spans) {
        if (end <= from) continue;
        if (start > from) chain.push(planPoint(wall, start));
        if (chain.length > 1) chains.push(chain);
        chain = [planPoint(wall, end)];
        from = end;
        gaps = true;
      }
      if (from < wall.length) chain.push(wall.b);
    }
    if (!gaps) return perimeter;
    if (chains.length && chains[0][0] === walls[0].a && chain.length > 1) {
      chains[0] = chain.concat(chains[0].slice(1));
    } else if (chain.length > 1) chains.push(chain);
    return chains.map(run => `M${run.map(p => p.join(' ')).join('L')}`).join('');
  }

  function planObject({ x, z, width: w, depth: d, kind }) {
    const shell = `<rect x="${x}" y="${z}" width="${w}" height="${d}" rx="${kind === 'radiator' ? 1 : Math.min(w, d) * 0.14}" fill="${fixtureTone[kind] ?? '#ddd9d0'}" stroke="#777168" stroke-width="1.3"/>`;
    if (kind === 'radiator') {
      let slots = '';
      for (let i = 1; i < 7; i++) slots += `<line x1="${x + w * i / 7}" x2="${x + w * i / 7}" y1="${z + 2}" y2="${z + d - 2}" stroke="#89837a"/>`;
      return shell + slots;
    }
    const bowl = `<ellipse cx="${x + w / 2}" cy="${z + d * (kind === 'wc' ? 0.63 : 0.52)}" rx="${w * 0.34}" ry="${d * (kind === 'wc' ? 0.26 : 0.35)}" fill="#f7f5ef" stroke="#aaa097" stroke-width="1"/>`;
    const drain = `<circle cx="${x + w / 2}" cy="${z + d * (kind === 'bath' ? 0.26 : 0.53)}" r="${Math.min(w, d) * 0.045}" fill="#99938a"/>`;
    return shell + bowl + drain;
  }

  function plan(svg, model, state = {}) {
    const { project, layers = {}, draft, editing } = state;
    const room = Floor.room(project), { outline, walls, width, depth } = room;
    const models = floorModels(model, state), target = floorTarget(state, models);
    const region = target && target !== floorId ? TileRegions.get(project, target) : null;
    const origin = state.origin ?? region?.origin;
    const showCuts = shown(layers, 'cuts');
    const pattern = hatch(svg), outside = `outside-${svg.id || 'plan'}`;
    const grout = color(project?.grout, defaultGrout), perimeter = ringPath(outline);
    const padding = `M-100 -90H${width + 93}V${depth + 91}H-100Z`;
    const openings = new Map(walls.map(wall => [wall.name, Floor.openings(project, wall.name)]));
    svg.setAttribute('viewBox', `-80 -67 ${width + 153} ${depth + 131}`);
    let html = `<defs>${pattern.markup}<clipPath id="${outside}"><path d="${padding}${perimeter}" clip-rule="evenodd"/></clipPath></defs>`;
    for (const [id, tiling] of models) html += tilesSvg(tiling, floorColors(project, id), id === target && showCuts, layers, grout);
    let seamLabels = '';
    if (target) {
      const outsideEdge = ({ axis, at }) => target === floorId && (axis === 0 ? at === room.returnX : at === depth || at === room.returnZ);
      const tiling = models.get(target);
      if (target === floorId && showCuts && project?.regions?.length) {
        const physical = [], seams = [];
        for (const edge of tiling.cuts) (openings.has(edge.name) ? physical : seams).push(edge);
        html += critical({ cuts: physical }, p => p, pattern.fill, cutOutline(layers), true, outsideEdge);
        html += critical({ cuts: seams }, p => p, pattern.fill, cutOutline(layers), false);
        seamLabels = seamCutLabels(seams, physical, project, room, outsideEdge);
      } else {
        html += critical(tiling, p => p, pattern.fill, cutOutline(layers), !region && showCuts, outsideEdge);
      }
    }
    html += `<path class="plan-wall" clip-path="url(#${outside})" d="${planWallPath(walls, openings, perimeter)}"/>`;
    if (target === floorId && shown(layers, 'outline')) {
      if (!project?.regions?.length) html += svgPoly(outline, 'region-outline');
      else for (const edge of models.get(target).cuts) html += svgLine(edgePoint(edge, edge.start), edgePoint(edge, edge.end), 'region-outline');
    }
    for (const wall of walls) for (const open of openings.get(wall.name)) html += planOpening(wall, open);
    html += dimension(0, width, -35, `${fmt(width)} cm`) + verticalDimension(-26, 0, depth, `${fmt(depth)} cm`, -34);
    const { returnX, returnZ } = room, original = Floor.room();
    if (width !== original.width || depth !== original.depth || returnX !== original.returnX || returnZ !== original.returnZ) {
      html += dimension(returnX, width, returnZ + 46, `${fmt(width - returnX)} cm`);
      html += verticalDimension(returnX + 34, returnZ, depth, `${fmt(depth - returnZ)} cm`, returnX + 47);
    }
    if (shown(layers, 'objects')) for (const object of project?.objects ?? []) html += planObject(object);
    html += seamLabels;
    if (region && shown(layers, 'outline')) html += planRegion(region, project, room);
    if (region && showCuts) html += regionCutLabels(models.get(target), region, room);
    if (target && origin && (editing || shown(layers, 'points'))) html += diamond(origin, false);
    if (target && draft) html += diamond(draft, true);
    svg.innerHTML = html;
  }

  function wallTrim(wall, project, layers) {
    const { name, length } = wall;
    const band = project?.wallBorders?.[name], edge = project?.wallEdges?.[name];
    const shapes = [];
    if (band) {
      const h = Math.min(Floor.roomHeight(project), band.height);
      const fill = color(band.color, '#8e8276'), grout = color(project.grout, defaultGrout);
      for (const { start, end, pieces, bottom = 0, top = h } of Floor.borderRuns(name, project)) {
        if (gridEnabled(layers)) {
          for (let i = 0; i < pieces; i++) {
            const u = start + i * band.pitch;
            shapes.push({ polygon: rect(u, bottom, Math.min(u + band.pitch, end), top), fill, grout });
          }
        } else {
          shapes.push({ polygon: rect(start, bottom, end, top), fill });
        }
      }
    }
    if (edge) {
      const start = edge.side === 'start' ? 0 : length - 2.4;
      shapes.push({ polygon: rect(start, 0, start + 2.4, Floor.roomHeight(project)), fill: color(edge.color, '#777878') });
    }
    return shapes;
  }

  function wallSurface(wall, height, openings) {
    const bounds = rect(0, 0, wall.length, height);
    return openings.length
      ? Floor.clipOrtho(bounds, openings.map(({ start, end, bottom, height }) => [start, bottom, end, bottom + height]))
      : [{ polygon: bounds }];
  }

  function wall(svg, model, state = {}) {
    const { project, layers = {}, origin, draft, editing } = state;
    const id = model.surfaceId;
    const roomSide = Floor.wallByName(id, project), w = roomSide.length, h = Floor.roomHeight(project);
    const openings = Floor.openings(project, id);
    const selected = state.selected && state.surfaceId === id, showCuts = selected && shown(layers, 'cuts');
    const finish = project?.wallFinishes?.[id];
    const base = color(finish?.color, defaultWall[roomSide.axis]);
    const tiled = !project || Boolean(finish);
    const pattern = hatch(svg), grout = color(project?.grout, defaultGrout);
    const invert = ([x, y]) => [x, h - y];
    const shape = wallSurface(roomSide, h, openings).map(part => shapePath(part, invert)).join('');
    svg.setAttribute('viewBox', `-44 -52 ${w + 88} ${h + 116}`);
    const wallClip = `trim-${svg.id || 'wall'}`;
    let html = `<defs>${pattern.markup}<clipPath id="${wallClip}"><path d="${shape}" clip-rule="evenodd"/></clipPath></defs>`;
    html += `<path d="${shape}" fill="${base}" fill-rule="evenodd"/>`;
    if (tiled) {
      html += tilesSvg(model, palette(base), showCuts, layers, grout, invert);
    }
    const trim = wallTrim(roomSide, project, layers);
    if (trim.length) {
      html += `<g clip-path="url(#${wallClip})">${trim.map(({ polygon, fill, grout }) => `<polygon points="${points(polygon.map(invert))}" fill="${fill}"${grout ? ` stroke="${grout}" stroke-width="0.7"` : ''}/>`).join('')}</g>`;
    }
    if (selected && tiled) html += critical(model, invert, pattern.fill, cutOutline(layers), showCuts);
    html += `<path d="${shape}" fill="none" stroke="#57534b" stroke-width="1.4"/>`;
    if (selected && shown(layers, 'outline')) html += `<path d="${shape}" class="region-outline"/>`;
    for (const open of openings) {
      if (open.kind === 'door') {
        const [a, b, c] = open.face;
        html += `<rect x="${wallCoordinate(roomSide, a)}" y="${h - c[1]}" width="${wallCoordinate(roomSide, b) - wallCoordinate(roomSide, a)}" height="${c[1] - a[1]}" fill="#a78b6e" stroke="#776c5e"/>`;
        const width = fmt(open.end - open.start);
        const label = project?.openings ? `${width} × ${fmt(open.height)} cm` : `${width} cm`;
        html += dimension(open.start, open.end, h + 25, label);
      } else {
        const y = h - open.bottom - open.height / 2;
        html += svgText((open.start + open.end) / 2, y, `${fmt(open.end - open.start)} × ${fmt(open.height)} cm`);
      }
    }
    html += dimension(0, w, -14, `${fmt(w)} cm`);
    html += verticalDimension(w + 17, 0, h, `${fmt(h)} cm`, w + 28);
    html += svgText(w / 2, h + 49, id);
    if (selected && origin && (editing || shown(layers, 'points'))) html += diamond(invert(origin), false);
    if (selected && draft) html += diamond(invert(draft), true);
    svg.innerHTML = html;
  }

  function wallModel(wall, project, state) {
    const id = wall.name;
    const finish = project?.wallFinishes?.[id];
    if (!finish) return null;
    const origin = (state.surfaceId === id ? state.draft ?? state.origin : null) ?? project.wallOrigins?.[id] ?? [0, 0];
    const size = finish.pitch ?? Floor.pitch;
    if (!wallCache.has(project)) wallCache.set(project, new Map());
    const cache = wallCache.get(project);
    const prior = cache.get(id);
    if (prior?.size === size && prior.x === origin[0] && prior.y === origin[1]) return prior.model;
    const model = Floor.wallPattern(id, origin, size, project);
    cache.set(id, { size, x: origin[0], y: origin[1], model });
    return model;
  }

  function scene(canvas, camera, model, state) {
    const { size: { w, h, scale }, project, editing, selected, surfaceId, draft, layers = {} } = state;
    const room = Floor.room(project), { outline } = room;
    const models = floorModels(model, state), target = floorTarget(state, models);
    const region = target && target !== floorId ? TileRegions.get(project, target) : null;
    const origin = state.origin ?? region?.origin;
    const ctx = canvas.getContext('2d');
    const light = 0.51 + 0.65 * (project?.light ?? 0.75);
    const grout = color(project?.grout, defaultGrout);
    const showCuts = shown(layers, 'cuts'), grid = gridEnabled(layers);
    const visible = Floor.visibleWalls(camera, project);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = 'round';
    const backdrop = ctx.createRadialGradient(w * .52, h * .36, 0, w * .5, h * .45, Math.hypot(w, h) * .62);
    backdrop.addColorStop(0, '#fcfcfb');
    backdrop.addColorStop(1, '#c9cdd0');
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, w, h);

    function appendRing(ring, toWorld) {
      for (const [i, point] of ring.entries()) {
        const [x, y] = camera.project(toWorld ? toWorld(point) : point);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.closePath();
    }
    function shape(polygon, fill, stroke, weight = 1, toWorld, holes) {
      ctx.beginPath();
      appendRing(polygon, toWorld);
      if (holes) for (const hole of holes) appendRing(hole, toWorld);
      ctx.fillStyle = fill;
      ctx.fill(holes ? 'evenodd' : 'nonzero');
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
    }
    function line(a, b, stroke, weight) {
      const [x1, y1] = camera.project(a), [x2, y2] = camera.project(b);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = weight;
      ctx.stroke();
    }

    ctx.save();
    ctx.shadowBlur = 24 * scale;
    ctx.shadowOffsetY = 12 * scale;
    ctx.shadowColor = '#22273255';
    shape(outline, '#68645e', null, 0, p => point3(p, -8));
    ctx.restore();
    for (const [i, p] of outline.entries()) shape(wallFace(p, outline[(i + 1) % outline.length], 0, -8), '#8c877b', '#65625c', 0.65);
    shape(outline, grout, null, 0, point3);
    for (const [id, tiling] of models) {
      const colors = floorColors(project, id, light);
      for (const tile of tiling.tiles) shape(tile.polygon, tileFill(tile, colors, id === target && showCuts), grid ? grout : null, 0.75, point3, tile.holes);
    }
    ctx.save();
    ctx.beginPath();
    appendRing(outline, point3);
    ctx.clip();
    for (const { wall, faces } of visible) {
      const inset = p => {
        const q = p.slice();
        q[wall.axis === 0 ? 0 : 2] += 22 * wall.inward;
        return q;
      };
      for (const [a, b] of faces) {
        if (a[1] !== 0) continue;
        const farA = inset(a), farB = inset(b);
        const [x, y] = camera.project(a), [u, v] = camera.project(b);
        const [sx, sy] = camera.project(farA);
        const dx = u - x, dy = v - y;
        const along = ((sx - x) * dx + (sy - y) * dy) / (dx * dx + dy * dy);
        const shade = ctx.createLinearGradient(x, y, sx - along * dx, sy - along * dy);
        shade.addColorStop(0, '#261d1845');
        shade.addColorStop(.32, '#261d1819');
        shade.addColorStop(1, '#261d1800');
        shape([a, b, farB, farA], shade);
      }
    }
    ctx.restore();
    const outlineVisible = shown(layers, 'outline');
    if (target) {
      for (const edge of models.get(target).cuts) drawEdge(edge, point3, target === floorId && outlineVisible);
      if (region && outlineVisible) drawRegion(region);
    }

    function drawRegion(region) {
      const { bounds, overlaps, adjacent } = regionGeometry(region, project, room);
      const elevated = p => point3(p, 0.5);
      const strokeRing = (ring, color, dash) => {
        ctx.beginPath();
        appendRing(ring, elevated);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(dash);
        ctx.stroke();
      };
      strokeRing(bounds, '#c65b24', [6, 3]);
      for (const polygon of overlaps) strokeRing(polygon, overlapStroke, [2, 3]);
      ctx.setLineDash([]);
      for (const [a, b] of adjacent) line(elevated(a), elevated(b), adjacencyStroke, 2.5);
    }

    function drawEdge(edge, projectPoint, outlineVisible) {
      const at = (u, inset) => projectPoint(edgePoint(edge, u, inset * edge.inward), 0.5);
      if (outlineVisible) line(at(edge.start, 1), at(edge.end, 1), '#c65b24', 1.5);
      if (!cutOutline(layers)) return;
      for (const p of edge.pieces) {
        if (p.width >= Floor.minimum) continue;
        if (showCuts) {
          for (let u = p.lo; u < p.hi + p.width; u += 9) {
            const start = Math.max(0, u - p.hi), end = Math.min(p.width, u - p.lo);
            line(at(u - start, start), at(u - end, end), '#872a26b3', 1);
          }
        }
        const inset = Math.min(1.5, p.width / 2);
        line(at(p.lo, inset), at(p.hi, inset), '#bf2822', 2);
      }
    }

    const items = [];
    for (const { wall, faces } of visible) {
      const model = wallModel(wall, project, state), openings = Floor.openings(project, wall.name);
      const paint = prepareWall(wall, model, openings);
      for (const face of faces) items.push({ face, render: () => drawWall(wall, face, paint) });
      for (const open of openings) if (open.kind === 'door') items.push({ face: open.face, render: () => drawDoor(open.face) });
    }
    if (shown(layers, 'objects')) for (const object of project?.objects ?? []) {
      for (const [i, face] of Floor.objectFaces(object).entries()) items.push({ face, render: () => drawObject(object, face, i) });
    }
    const distance = ({ face }) => face.reduce((total, point) => total + camera.project(point)[2], 0) / face.length;
    for (const item of items) item.distance = distance(item);
    items.sort((a, b) => b.distance - a.distance);
    for (const item of items) item.render();

    function prepareWall(wall, model, openings) {
      const finish = color(project?.wallFinishes?.[wall.name]?.color, defaultWall[wall.axis]);
      const faceLight = light * (wall.axis ? 1.02 : 0.9), rgbBase = rgb(finish);
      const height = Floor.roomHeight(project), toWorld = p => wallPoint(wall, p);
      const [a, b, q, p] = wallFace(wall.a, wall.b, height);
      const gradient = ctx.createLinearGradient(0, Math.min(camera.project(p)[1], camera.project(q)[1]), 0, Math.max(camera.project(a)[1], camera.project(b)[1]));
      gradient.addColorStop(0, lit(rgbBase, faceLight * 1.1));
      gradient.addColorStop(.84, lit(rgbBase, faceLight * .97));
      gradient.addColorStop(1, lit(rgbBase, faceLight * .81));
      const wallSelected = selected && surfaceId === wall.name;
      const colors = model && palette(finish, faceLight);
      const trim = wallTrim(wall, project, layers);
      const windows = openings.filter(open => open.kind === 'window').map(({ start, bottom, end, top }) => rect(start, bottom, end, top));
      return {
        toWorld, gradient, colors, model, showWallCuts: wallSelected && showCuts, trim, faceLight, windows,
        cuts: wallSelected && model ? model.cuts : [], shell: wallSurface(wall, height, openings),
        height, cap: lit(rgbBase, faceLight * 1.14)
      };
    }

    function boundsOf(polygon) {
      if (polygonBounds.has(polygon)) return polygonBounds.get(polygon);
      let l = Infinity, b = Infinity, r = -Infinity, t = -Infinity;
      for (const [u, y] of polygon) {
        l = Math.min(l, u); r = Math.max(r, u);
        b = Math.min(b, y); t = Math.max(t, y);
      }
      const bounds = [l, b, r, t];
      polygonBounds.set(polygon, bounds);
      return bounds;
    }

    function drawWall(wall, face, paint) {
      const { toWorld, gradient, model, colors, showWallCuts, trim, faceLight, windows, cuts, shell, height, cap } = paint;
      const [a, , c] = face;
      const l = wallCoordinate(wall, a), b = a[1], r = wallCoordinate(wall, c), t = c[1];
      const intersects = ([a, y, z, h]) => a < r && z > l && y < t && h > b;
      shape(face, gradient);
      ctx.save();
      ctx.beginPath();
      appendRing(face);
      ctx.clip();
      if (model) for (const tile of model.tiles) if (intersects(boundsOf(tile.polygon))) {
        shape(tile.polygon, tileFill(tile, colors, showWallCuts), grid ? grout : null, 0.55, toWorld, tile.holes);
      }
      for (const part of trim) if (intersects(boundsOf(part.polygon))) {
        shape(part.polygon, lit(rgb(part.fill), faceLight), part.grout, 0.7, toWorld);
      }
      for (const edge of cuts) drawEdge(edge, toWorld, outlineVisible);
      ctx.beginPath();
      for (const { polygon, holes = [] } of shell) {
        appendRing(polygon, toWorld);
        for (const hole of holes) appendRing(hole, toWorld);
      }
      ctx.strokeStyle = '#8c867b';
      ctx.lineWidth = 1.45;
      ctx.stroke();
      if (windows.length) {
        ctx.beginPath();
        for (const frame of windows) appendRing(frame, toWorld);
        ctx.strokeStyle = '#58767b';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
      if (Math.abs(t - height) < 1e-6) line(toWorld([l, t]), toWorld([r, t]), cap, 1.4);
    }

    function drawDoor(face) {
      shape(face, lit([145, 117, 90], light), '#5c4c40');
      const [left, right, top] = face;
      const p = (u, v) => [
        left[0] + (right[0] - left[0]) * u, left[1] + (top[1] - left[1]) * v,
        left[2] + (right[2] - left[2]) * u
      ];
      const [x, y] = camera.project(left), [u, v] = camera.project(top);
      const timber = ctx.createLinearGradient(x, y, u, v);
      timber.addColorStop(0, lit([133, 102, 78], light));
      timber.addColorStop(.68, lit([200, 165, 125], light));
      timber.addColorStop(1, lit([176, 135, 98], light));
      for (const [base, head] of [[.09, .42], [.5, .93]]) {
        shape([p(.1, base), p(.9, base), p(.9, head), p(.1, head)], timber, '#684f3a');
        line(p(.1, base), p(.9, base), '#efcfaa', 1);
      }
      line(p(.935, .44), p(.935, .51), '#50443b', 4);
      line(p(.935, .49), p(.75, .49), '#382d25', 4);
      line(p(.935, .495), p(.75, .495), '#f1dfbb', 2);
    }

    function drawObject({ kind, x, z, width: w, depth: d, height }, face, index) {
      const base = rgb(fixtureTone[kind] ?? '#ddd9d0');
      shape(face, lit(base, light * (index === 0 ? 1.03 : index % 2 ? 0.93 : 0.83)), '#817a70', 0.72);
      if (index !== 0) return;
      if (kind === 'radiator') {
        for (let i = 1; i < 7; i++) line([x + w * i / 7, height + 0.2, z + 1], [x + w * i / 7, height + 0.2, z + d - 1], '#918c84', 0.8);
        return;
      }
      const center = kind === 'wc' ? 0.62 : 0.5;
      const ring = (rx, rz) => Array.from({ length: 20 }, (_, i) => {
        const a = i * Math.PI / 10;
        return [x + w * (0.5 + rx * Math.cos(a)), height + 0.2, z + d * (center + rz * Math.sin(a))];
      });
      shape(ring(0.38, kind === 'wc' ? 0.27 : 0.39), lit([200, 195, 183], light), '#a7a396', 0.55);
      shape(ring(0.30, kind === 'wc' ? 0.21 : 0.29), lit([222, 218, 206], light));
      const [px, py] = camera.project([x + w / 2, height + 0.3, z + d * center]);
      ctx.beginPath();
      ctx.arc(px, py, 1.8, 0, 2 * Math.PI);
      ctx.fillStyle = '#8c887e';
      ctx.fill();
    }

    if (selected && origin && (editing || shown(layers, 'points'))) marker(origin, false);
    if (selected && draft) marker(draft, true);
    function marker(p, candidate) {
      const id = surfaceId ?? floorId, wall = Floor.wallByName(id, project);
      if (wall && !visible.some(entry => entry.wall.name === id)) return;
      const world = wall ? wallPoint(wall, p) : point3(p);
      const [x, y] = camera.project(world);
      const hit = Floor.hit(camera, x, y, shown(layers, 'objects') ? project : { ...project, objects: [] }, visible);
      if (hit && (wall ? hit.surfaceId !== id : Floor.wallByName(hit.surfaceId, project))) return;
      if (!hit && p.every(n => n > 0) && !candidate) return;
      const r = candidate ? 7 : 5;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
      ctx.fillStyle = candidate ? '#a04487' : '#fff6fb';
      ctx.strokeStyle = candidate ? '#fff6fb' : '#5b345b';
      ctx.lineWidth = 1.8;
      ctx.fill();
      ctx.stroke();
    }
  }

  return { plan, wall, scene, fmt };
})();
