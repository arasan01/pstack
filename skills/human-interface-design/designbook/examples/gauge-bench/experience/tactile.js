globalThis.GaugeTactile = (() => {
  'use strict';

  const upperBevel = 3;
  const nominalLineDepth = 4;
  const perimeterCount = 24;
  const diagnosticCount = 3;
  const stationCount = 15;
  const micrometersPerMillimeter = 1000;

  function planeFeature(x, y, rx, ry) {
    const sites = [[x - rx / 2, y, 0], [x, y, 0], [x + rx / 2, y, 0]];
    for (let i = 0; i < perimeterCount; i++) {
      const angle = i * 2 * Math.PI / perimeterCount;
      sites.push([x + rx * Math.cos(angle), y + ry * Math.sin(angle), 0]);
    }
    return { id: 'PLN1', type: 'plane', center: [x, y, 0], normal: [0, 0, 1], sites };
  }

  function lineFeature(x, y, dx, dy, span) {
    const length = Math.hypot(dx, dy);
    const direction = [dx / length, dy / length, 0];
    const center = [x, y, -nominalLineDepth];
    const sites = Array.from({ length: stationCount }, (_, i) => {
      const t = (i / (stationCount - 1) - .5) * span;
      return [x + t * direction[0], y + t * direction[1], center[2]];
    });
    const normal = [-direction[1], direction[0], 0];
    return { id: 'LIN1', type: 'line', center, anchor: center, direction, normal, span, sites };
  }

  // Prepared offline deviations in µm. Plane elevations follow each patch's
  // site order; the first three form a deliberate collinear diagnostic set.
  // Each side trace gives [outward displacement, height displacement]; its
  // depth slope models the wall section changing slightly with depth.
  const fixtures = {
    flange: {
      features: [planeFeature(62, -10, 10, 9), lineFeature(0, 60, 1, 0, 102)],
      planeOffsets: [6, 6, 6, 14, 15, 11, 4, 3, 8, 3, -4, -3, -7, -12, -9, -8, -11, -12, -3, 0, 4, 0, 9, 14, 11, 18, 16],
      lineOffsets: [[-18, -5], [-12, -3], [-10, 0], [-8, -4], [-2, 2], [4, 5], [6, 0], [8, 4], [5, 5], [12, 7], [15, 3], [17, 2], [22, 6], [23, 5], [29, 10]],
      sideSlope: 1.2
    },
    valve: {
      features: [planeFeature(0, 0, 17, 11), lineFeature(6, 50.5, 64, -11, 50)],
      planeOffsets: [-5, -5, -5, -12, -11, -13, -6, -6, 3, 5, 14, 18, 14, 19, 15, 15, 10, 12, 4, 2, -9, -5, -11, -15, -16, -10, -18],
      lineOffsets: [[22, 10], [14, 3], [11, 4], [7, 6], [8, 2], [0, 4], [2, 0], [-7, -3], [-3, -4], [-11, 1], [-13, -7], [-12, -3], [-18, -5], [-18, -9], [-27, -8]],
      sideSlope: -0.8
    }
  };

  function fixtureFor(id) {
    if (!Object.hasOwn(fixtures, id)) throw new RangeError(`No offline contacts for ${id}`);
    return fixtures[id];
  }

  function features(fixtureId) {
    return fixtureFor(fixtureId).features;
  }

  function fit(fixtureId, feature, command) {
    const fixture = fixtureFor(fixtureId);
    const { id, type, sites } = feature;
    const { probe, count, alignment, sites: picks } = command;
    if (!fixture.features.some(item => item.id === id && item.type === type)) {
      throw new RangeError(`No offline contacts for ${fixtureId}/${id}`);
    }
    if (!Object.hasOwn(GaugeMetrology.probes, probe)) throw new RangeError(`Unknown probe: ${probe}`);
    if (![3, 4, 6, 8].includes(count)) throw new RangeError('Use 3, 4, 6 or 8 contacts');
    if (picks !== undefined && (!Array.isArray(picks) || picks.length !== count)) {
      throw new RangeError(`Select exactly ${count} contact sites`);
    }

    const isPlane = type === 'plane';
    const depth = isPlane ? 0 : command.depth;
    if (!isPlane && !(depth > 0 && depth <= 8)) throw new RangeError('Use a depth greater than 0 and at most 8 mm');
    const radius = GaugeMetrology.probes[probe].diameter / 2;
    const [nx, ny, nz] = feature.normal;
    const inset = isPlane ? 0 : Math.max(0, upperBevel - depth);
    // The 45° bevel moves the contact inward and tilts the probe vector.
    const scale = inset > 0 ? Math.SQRT1_2 : 1;
    const tipX = radius * nx * scale;
    const tipY = radius * ny * scale;
    const tipZ = radius * (inset > 0 ? scale : nz);
    const sideBias = isPlane ? 0 : fixture.sideSlope * (depth - 2);
    const first = isPlane ? diagnosticCount : 0;
    const step = isPlane ? perimeterCount / count : (stationCount - 1) / (count - 1);
    const hits = [];
    const tipCenters = [];
    for (let i = 0; i < count; i++) {
      const index = picks === undefined ? first + Math.round(i * step) : picks[i];
      if (!Number.isInteger(index) || index < 0 || index >= sites.length) {
        throw new RangeError(`Contact site must be an index from 0 to ${sites.length - 1}`);
      }
      const [x, y, z] = sites[index];
      let contactX = x, contactY = y, contactZ = z;
      if (isPlane) {
        contactZ += fixture.planeOffsets[index] / micrometersPerMillimeter;
      } else {
        const [side, height] = fixture.lineOffsets[index];
        const offset = (side + sideBias) / micrometersPerMillimeter - inset;
        contactX += nx * offset;
        contactY += ny * offset;
        contactZ = -depth + height / micrometersPerMillimeter;
      }
      const tip = [contactX + tipX, contactY + tipY, contactZ + tipZ];
      tipCenters.push(tip);
      hits.push([tip[0] - tipX, tip[1] - tipY, tip[2] - tipZ]);
    }
    const fitted = isPlane ? GaugePlane.fit(hits) : fitLine(hits, feature.direction);
    return { id, type, fixture: fixtureId, ...fitted, hits, tipCenters, probe, alignment, depth };
  }

  function fitLine(hits, nominalDirection) {
    const [ox, oy, oz] = hits[0];
    let cx = 0, cy = 0, cz = 0;
    for (const [x, y, z] of hits) {
      cx += x - ox;
      cy += y - oy;
      cz += z - oz;
    }
    cx = ox + cx / hits.length;
    cy = oy + cy / hits.length;
    cz = oz + cz / hits.length;

    let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
    for (const [x, y, z] of hits) {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      xx += dx * dx;
      xy += dx * dy;
      xz += dx * dz;
      yy += dy * dy;
      yz += dy * dz;
      zz += dz * dz;
    }
    if (xx + yy + zz === 0) throw new RangeError('Line contacts have zero span; choose distinct sites');

    // The principal covariance eigenvector minimizes squared orthogonal
    // distance in 3D. The nominal side trace seeds power iteration on this
    // narrow sample band and fixes the direction independently of pick order.
    let [ux, uy, uz] = nominalDirection;
    for (let i = 0; i < 32; i++) {
      const x = xx * ux + xy * uy + xz * uz;
      const y = xy * ux + yy * uy + yz * uz;
      const z = xz * ux + yz * uy + zz * uz;
      const length = Math.hypot(x, y, z);
      const dx = x / length, dy = y / length, dz = z / length;
      const change = Math.hypot(dx - ux, dy - uy, dz - uz);
      ux = dx;
      uy = dy;
      uz = dz;
      if (change < 1e-12) break;
    }

    let near = Infinity, far = -Infinity, maxRadius = 0;
    for (const [x, y, z] of hits) {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const t = dx * ux + dy * uy + dz * uz;
      near = Math.min(near, t);
      far = Math.max(far, t);
      maxRadius = Math.max(maxRadius, Math.hypot(dx - t * ux, dy - t * uy, dz - t * uz));
    }
    // Straightness is the diameter of the zone around the least-squares axis.
    return { center: [cx, cy, cz], direction: [ux, uy, uz], straightness: 2 * maxRadius, span: far - near };
  }

  return { features, fit };
})();
