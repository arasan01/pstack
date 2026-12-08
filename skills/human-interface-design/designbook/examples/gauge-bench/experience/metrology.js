globalThis.GaugeMetrology = (() => {
  'use strict';

  const probes = Object.freeze({
    T1A0B0: Object.freeze({ diameter: 3, name: '3 mm ruby stylus' }),
    T2A0B0: Object.freeze({ diameter: 5, name: '5 mm ruby stylus' })
  });

  // Prepared offline deviations in µm, not measurements from a CMM. The sample
  // grid starts at 15° and advances by 15°. Each bore has its own center and
  // size deviations at 2 mm depth, with a radial change per mm of depth.
  const samples = {
    flange: {
      radial: [1.8, 1.4, 0.7, 0.1, -0.8, -1.1, -1.2, -1.5, -1.2, -1.3, -0.2, 0.6,
        1.1, 1.4, 0.9, 0.3, -0.6, -1.1, -1.7, -0.9, -0.3, 0.9, 1.7, 2.1],
      bores: {
        CIR1: [4, -7, 3.0, 0.10],
        CIR2: [-5, 3, 1.5, -0.18],
        CIR3: [8, 2, -3.2, 0.21],
        CIR4: [6, -4, 9.0, -0.25],
        CIR5: [3, -8, 5.6, 0.31],
        CIR6: [-2, 9, -5.8, -0.12],
        CIR7: [8, 5, 3.8, -0.24],
        CIR8: [-7, 4, -2.1, 0.14],
        CIR9: [-4, -3, 7.3, -0.17]
      }
    },
    valve: {
      radial: [-1.1, -0.5, 0.2, 0.9, 1.5, 2.1, 1.8, 0.8, -0.5, -1.6, -2.2, -1.9,
        -0.7, 0.4, 1.2, 1.6, 1.1, 0.3, -0.7, -1.2, -1.3, -1.1, -0.8, -0.9],
      bores: {
        CIR1: [-10, 7, -6.5, 0.40],
        CIR2: [7, 12, 10.5, -0.56],
        CIR3: [-3, -6, 2.4, 0.25],
        CIR4: [5, 3, -3.9, -0.37],
        CIR5: [-9, -8, -7.1, 0.42],
        CIR6: [4, 10, 6.8, -0.08]
      }
    }
  };
  const micrometersPerMillimeter = 1000;

  function fitSamples(fixtureId, feature, config) {
    const { probe, count, depth, alignment } = config;
    const fixture = Object.hasOwn(samples, fixtureId) && samples[fixtureId];
    if (!fixture || !Object.hasOwn(fixture.bores, feature.id)) {
      throw new RangeError(`No offline samples for ${fixtureId}/${feature.id}`);
    }
    if (!Object.hasOwn(probes, probe)) throw new RangeError(`Unknown probe: ${probe}`);
    if (![3, 4, 6, 8].includes(count)) throw new RangeError('Use 3, 4, 6 or 8 contacts');
    if (!(depth > 0 && depth <= 8)) throw new RangeError('Use a depth greater than 0 and at most 8 mm');

    const [offsetX, offsetY, size, taper] = fixture.bores[feature.id];
    const z = -depth;
    const ballRadius = probes[probe].diameter / 2;
    const x = feature.x + offsetX / micrometersPerMillimeter;
    const y = feature.y + offsetY / micrometersPerMillimeter;
    const sectionRadius = feature.radius + (size + taper * (depth - 2)) / micrometersPerMillimeter;
    const step = fixture.radial.length / count;
    const hits = [];
    const tipCenters = [];
    for (let i = 0; i < fixture.radial.length; i += step) {
      const angle = (i + 1) * Math.PI / 12;
      const nx = Math.cos(angle);
      const ny = Math.sin(angle);
      const radius = sectionRadius + fixture.radial[i] / micrometersPerMillimeter;
      // On an internal bore, the ball center lies one ball radius inward.
      // Fit the compensated wall points, not the ball centers.
      const tipX = x + (radius - ballRadius) * nx;
      const tipY = y + (radius - ballRadius) * ny;
      tipCenters.push([tipX, tipY, z]);
      hits.push([tipX + ballRadius * nx, tipY + ballRadius * ny, z]);
    }
    const { cx, cy, radius } = fitCircle(hits);
    // Preserve CAD world coordinates for drawing. The caller owns any change
    // of reporting origin implied by the selected alignment.
    return { id: feature.id, fixture: fixtureId, center: [cx, cy, z], diameter: 2 * radius,
      hits, tipCenters, probe, depth, alignment };
  }

  function fitCircle(hits) {
    const n = hits.length;
    let originX = 0;
    let originY = 0;
    for (const [x, y] of hits) {
      originX += x / n;
      originY += y / n;
    }
    let cx = 0;
    let cy = 0;
    // Uniform angular spacing makes the centroid a reliable starting point.
    // At any center the least-squares radius is the mean distance. Eliminate
    // that variable and use Gauss–Newton on the centered radial residuals.
    for (let iteration = 0; iteration < 12; iteration++) {
      let r = 0, gx = 0, gy = 0;
      let xx = 0, xy = 0, yy = 0, rx = 0, ry = 0;
      for (const [x, y] of hits) {
        const dx = cx - (x - originX);
        const dy = cy - (y - originY);
        const distance = Math.hypot(dx, dy);
        const ux = dx / distance;
        const uy = dy / distance;
        r += distance;
        gx += ux;
        gy += uy;
        xx += ux * ux;
        xy += ux * uy;
        yy += uy * uy;
        rx += dx;
        ry += dy;
      }
      xx -= gx * gx / n;
      xy -= gx * gy / n;
      yy -= gy * gy / n;
      rx -= r * gx / n;
      ry -= r * gy / n;
      const det = xx * yy - xy * xy;
      if (!(det > Number.EPSILON * xx * yy)) throw new RangeError('Circle contacts do not span a plane');
      const dx = (xy * ry - yy * rx) / det;
      const dy = (xy * rx - xx * ry) / det;
      cx += dx;
      cy += dy;
      if (Math.hypot(dx, dy) < 1e-12) break;
    }
    let radius = 0;
    for (const [x, y] of hits) {
      radius += Math.hypot(cx - (x - originX), cy - (y - originY)) / n;
    }
    return { cx: originX + cx, cy: originY + cy, radius };
  }

  function evaluate(actual, nominal, minus, plus) {
    if (!Number.isFinite(actual)) return { delta: null, status: 'NOT RUN' };
    const delta = actual - nominal;
    const lower = nominal - Math.abs(minus);
    const upper = nominal + plus;
    const status = actual >= lower && actual <= upper ? 'PASS' : 'FAIL';
    return { delta, status };
  }
  return { probes, fitSamples, evaluate };
})();
