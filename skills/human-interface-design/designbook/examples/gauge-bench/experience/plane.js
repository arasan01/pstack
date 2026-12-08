globalThis.GaugePlane = (() => {
  'use strict';

  const tolerance = 64 * Number.EPSILON;
  const pairs = [[0, 1], [0, 2], [1, 2]];
  const isPoint = value => Array.isArray(value) && value.length === 3 &&
    Number.isFinite(value[0]) && Number.isFinite(value[1]) && Number.isFinite(value[2]);
  const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  function unit(vector, error) {
    if (!isPoint(vector)) throw new RangeError(error);
    const scale = Math.max(Math.abs(vector[0]), Math.abs(vector[1]), Math.abs(vector[2]));
    if (!scale) throw new RangeError(error);
    const x = vector[0] / scale, y = vector[1] / scale, z = vector[2] / scale;
    const length = Math.hypot(x, y, z);
    return [x / length, y / length, z / length];
  }

  function leastVarianceAxis(matrix) {
    const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const trace = matrix[0][0] + matrix[1][1] + matrix[2][2];
    // Jacobi rotations diagonalize the symmetric scatter matrix while accumulating its eigenvectors.
    for (let step = 0; step < 32; step++) {
      let [p, q] = pairs[0];
      for (const [i, j] of pairs) {
        if (Math.abs(matrix[i][j]) > Math.abs(matrix[p][q])) {
          p = i;
          q = j;
        }
      }
      const off = matrix[p][q];
      if (Math.abs(off) <= Number.EPSILON * trace) break;
      const theta = (matrix[q][q] - matrix[p][p]) / (2 * off);
      const t = (theta < 0 ? -1 : 1) / (Math.abs(theta) + Math.hypot(1, theta));
      const c = 1 / Math.hypot(1, t);
      const s = t * c;
      matrix[p][p] -= t * off;
      matrix[q][q] += t * off;
      matrix[p][q] = matrix[q][p] = 0;
      const r = 3 - p - q;
      const rp = matrix[r][p], rq = matrix[r][q];
      matrix[r][p] = matrix[p][r] = c * rp - s * rq;
      matrix[r][q] = matrix[q][r] = s * rp + c * rq;
      for (let i = 0; i < 3; i++) {
        const ap = axes[p][i], aq = axes[q][i];
        axes[p][i] = c * ap - s * aq;
        axes[q][i] = s * ap + c * aq;
      }
    }
    const threshold = tolerance * trace;
    const [least, next] = [0, 1, 2].sort((a, b) => matrix[a][a] - matrix[b][b]);
    if (matrix[next][next] <= threshold) throw new RangeError('Plane contacts are collinear');
    if (matrix[next][next] - matrix[least][least] <= threshold) {
      throw new RangeError('Plane contacts do not define a unique best-fit normal');
    }
    const normal = unit(axes[least], 'Plane contacts do not define a normal');
    return (normal[2] || normal[1] || normal[0]) < 0 ? normal.map(value => -value) : normal;
  }

  function fit(hits) {
    if (!Array.isArray(hits) || hits.length < 3) throw new RangeError('Use at least three plane contacts');
    const reference = hits[0];
    if (!isPoint(reference)) throw new RangeError('Plane contacts must be finite 3D points');
    let scale = 0;
    for (let i = 1; i < hits.length; i++) {
      const hit = hits[i];
      if (!isPoint(hit)) throw new RangeError('Plane contacts must be finite 3D points');
      scale = Math.max(scale, Math.abs(hit[0] - reference[0]), Math.abs(hit[1] - reference[1]), Math.abs(hit[2] - reference[2]));
    }
    if (!scale) throw new RangeError('Plane contacts are coincident');
    if (!Number.isFinite(scale)) throw new RangeError('Plane contacts exceed the coordinate range');

    const mean = [0, 0, 0];
    for (const hit of hits) {
      for (let i = 0; i < 3; i++) mean[i] += (hit[i] - reference[i]) / scale;
    }
    for (let i = 0; i < 3; i++) mean[i] /= hits.length;

    let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
    for (const [hx, hy, hz] of hits) {
      const x = (hx - reference[0]) / scale - mean[0];
      const y = (hy - reference[1]) / scale - mean[1];
      const z = (hz - reference[2]) / scale - mean[2];
      xx += x * x; xy += x * y; xz += x * z;
      yy += y * y; yz += y * z; zz += z * z;
    }
    const normal = leastVarianceAxis([[xx, xy, xz], [xy, yy, yz], [xz, yz, zz]]);
    const center = mean.map((value, i) => reference[i] + scale * value);
    let low = Infinity, high = -Infinity;
    for (const [x, y, z] of hits) {
      const distance = ((x - reference[0]) / scale - mean[0]) * normal[0] +
        ((y - reference[1]) / scale - mean[1]) * normal[1] +
        ((z - reference[2]) / scale - mean[2]) * normal[2];
      low = Math.min(low, distance);
      high = Math.max(high, distance);
    }
    const flatness = (high - low) * scale;
    if (!isPoint(center) || !Number.isFinite(flatness)) throw new RangeError('Plane fit exceeds the coordinate range');
    return { center, normal, flatness };
  }

  function frame(plane, line, originCircle) {
    const center = plane?.center;
    const circle = originCircle?.center;
    if (!isPoint(center) || !isPoint(circle)) throw new RangeError('Datum centers must be finite 3D points');
    const z = unit(plane.normal, 'Datum plane must provide a finite, nonzero normal');
    const direction = unit(line?.direction, 'Datum line must provide a finite, nonzero direction');
    const across = cross(z, direction);
    const length = Math.hypot(...across);
    if (length <= tolerance) throw new RangeError('Datum line has no direction in the datum plane');
    const y = across.map(value => value / length);
    const x = cross(y, z);
    const height = dot(subtract(circle, center), z);
    const origin = circle.map((value, i) => value - height * z[i]);
    if (!isPoint(origin)) throw new RangeError('Datum origin exceeds the coordinate range');
    return { origin, axes: [x, y, z] };
  }

  return { fit, frame };
})();
