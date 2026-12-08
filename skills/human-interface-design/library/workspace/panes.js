(() => {
  const HID = globalThis.HID ??= {};
  const workspace = HID.workspace ??= {};

  function bindPointerDrag(handle, { start, move, end, cancel, lost }) {
    let pointerId;
    let drag;

    handle.addEventListener('pointerdown', event => {
      if (pointerId !== undefined || event.button !== 0) return;
      const next = start(event);
      if (next === undefined) return;
      handle.setPointerCapture(event.pointerId);
      pointerId = event.pointerId;
      drag = next;
    });
    handle.addEventListener('pointermove', event => {
      if (event.pointerId === pointerId) move(event, drag);
    });
    if (end) handle.addEventListener('pointerup', event => {
      if (event.pointerId === pointerId) end(event, drag);
    });
    if (cancel) handle.addEventListener('pointercancel', event => {
      if (event.pointerId === pointerId) cancel(event, drag);
    });
    handle.addEventListener('lostpointercapture', event => {
      if (event.pointerId !== pointerId) return;
      const previous = drag;
      pointerId = drag = undefined;
      lost?.(event, previous);
    });
  }

  workspace.bindPointerDrag = bindPointerDrag;
})();
