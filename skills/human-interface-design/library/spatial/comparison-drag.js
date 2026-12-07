(() => {
  'use strict';
  const hid = globalThis.HID ??= {};
  const spatial = hid.spatial ??= {};

  function mountDrag(surface, {
    start, move, end, cancel, capture = 'start', threshold = distance => distance >= 4,
  }) {
    let drag;

    function finish() {
      if (!drag) return;
      const previous = drag;
      drag = undefined;
      if (surface.hasPointerCapture(previous.id)) surface.releasePointerCapture(previous.id);
      return previous;
    }

    function interrupt() {
      const previous = finish();
      if (previous) cancel?.(previous.data, previous.moved);
    }

    surface.addEventListener('pointerdown', event => {
      if (drag) return;
      const data = start(event);
      if (data == null) return;
      const x = event.clientX, y = event.clientY;
      drag = {id: event.pointerId, data, x, y, lastX: x, lastY: y, moved: false};
      if (capture === 'start') surface.setPointerCapture(drag.id);
    });

    surface.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const x = event.clientX, y = event.clientY;
      const dx = x - drag.x, dy = y - drag.y;
      const crossed = !drag.moved && threshold(Math.hypot(dx, dy));
      if (crossed) {
        drag.moved = true;
        if (capture === 'move') surface.setPointerCapture(drag.id);
      }
      const stepX = x - drag.lastX, stepY = y - drag.lastY;
      if (drag.moved) {
        drag.lastX = x;
        drag.lastY = y;
      }
      move(event, drag.data, {dx, dy, stepX, stepY, moved: drag.moved, crossed});
    });

    surface.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      const previous = finish();
      end?.(event, previous.data, previous.moved);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) surface.addEventListener(type, event => {
      if (drag?.id === event.pointerId) interrupt();
    });
    if (capture === 'move') surface.addEventListener('pointerleave', event => {
      if (drag?.id === event.pointerId && !drag.moved) interrupt();
    });

    return {cancel: interrupt, get active() { return drag !== undefined; }};
  }

  spatial.mountDrag = mountDrag;
})();
