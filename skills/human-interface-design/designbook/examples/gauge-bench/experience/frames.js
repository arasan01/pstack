globalThis.GaugeFrames = (() => {
  'use strict';

  const datum = 'A3';
  const sourceIds = Object.freeze({ plane: 'PLN1', line: 'LIN1', origin: 'CIR1' });
  const cadAxes = Object.freeze([
    Object.freeze([1, 0, 0]),
    Object.freeze([0, 1, 0]),
    Object.freeze([0, 0, 1])
  ]);
  const base = {
    A1: Object.freeze({ origin: Object.freeze([0, 0, 0]), axes: cadAxes }),
    A2: Object.freeze({ origin: Object.freeze([-15, 10, 0]), axes: cadAxes })
  };
  const descriptions = {
    A1: 'Reports coordinates from the CAD origin with the CAD axes.',
    A2: 'Reports coordinates from the fixture offset with the CAD axes.',
    [datum]: 'The PLANE normal sets Z, the LINE sets +X in the plane, and the projected CIRCLE center sets the origin.'
  };

  function describe(name) {
    return Object.hasOwn(descriptions, name) ? descriptions[name] : '';
  }

  function resolve(name, actualFor, sources = sourceIds) {
    if (Object.hasOwn(base, name)) return base[name];
    if (name !== datum || !actualFor) return null;

    const plane = actualFor(sources.plane);
    const line = actualFor(sources.line);
    const circle = actualFor(sources.origin);
    if (plane?.type !== 'plane' || line?.type !== 'line' || !circle || (circle.type ?? 'circle') !== 'circle') {
      return null;
    }
    try {
      return GaugePlane.frame(plane, line, circle);
    } catch (error) {
      if (error instanceof RangeError) return null;
      throw error;
    }
  }

  function project({ axes }, x, y, z) {
    return axes.map(([ux, uy, uz]) => ux * x + uy * y + uz * z);
  }

  function transform(frame, [x, y, z]) {
    const [ox, oy, oz] = frame.origin;
    return project(frame, x - ox, y - oy, z - oz);
  }

  function direction(frame, [x, y, z]) {
    return project(frame, x, y, z);
  }

  return { datum, sourceIds, resolve, transform, direction, describe };
})();
