(() => {
  'use strict';

  const identity = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const vector = ({ a, b, c, d }, x, y) => [a * x + c * y, b * x + d * y];
  const position = ({ a, b, c, d, e, f }, { clientX: x, clientY: y }) =>
    [a * x + c * y + e, b * x + d * y + f];

  function coordinateViewport(surface) {
    function frame(space) {
      if (space === 'client') return identity;
      if (space !== 'element' && typeof surface.getScreenCTM === 'function') {
        return surface.getScreenCTM().inverse();
      }
      const { left, top } = surface.getBoundingClientRect();
      return { ...identity, e: -left, f: -top };
    }

    return {
      point(event, { space } = {}) { return position(frame(space), event); },
      begin(event, { min = 0, space } = {}) {
        const initial = frame(space);
        const { clientX: x, clientY: y, pointerId } = event;
        let lastX = x, lastY = y;
        return {
          clientStart: [x, y],
          matches(next) { return next.pointerId === pointerId; },
          point(next) { return position(initial, next); },
          delta(next) { return vector(initial, next.clientX - x, next.clientY - y); },
          crossed(next) { return Math.hypot(next.clientX - x, next.clientY - y) >= min; },
          step(next, { live = false } = {}) {
            const offset = vector(live ? frame(space) : initial, next.clientX - lastX, next.clientY - lastY);
            lastX = next.clientX;
            lastY = next.clientY;
            return offset;
          },
        };
      },
    };
  }

  const hid = globalThis.HID ??= {};
  const spatial = hid.spatial ??= {};
  spatial.coordinateViewport = coordinateViewport;
})();
