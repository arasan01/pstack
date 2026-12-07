(() => {
  'use strict';

  const workspace = (globalThis.HID ??= {}).workspace ??= {};
  const directions = {
    ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowRight: [1, 0],
  };
  const edges = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

  workspace.mountWindowHandles = (node, onPointerDown) => {
    for (const edge of edges) {
      const handle = node.ownerDocument.createElement('div');
      handle.className = 'hid-window-handle';
      handle.dataset.hidEdge = edge;
      handle.setAttribute('aria-hidden', 'true');
      handle.addEventListener('pointerdown', (event) => onPointerDown(event, edge));
      node.append(handle);
    }
  };

  workspace.createWindowAdjustments = ({ bounds, read, write }) => {
    let gesture = null;
    let mode = null;

    function fit({ x, y, w, h }, area = bounds()) {
      const { width, height, minWidth, minHeight, margin } = area;
      w = clamp(w, minWidth, width - 2 * margin);
      h = clamp(h, minHeight, height - 2 * margin);
      return { x: clamp(x, margin, width - margin - w), y: clamp(y, margin, height - margin - h), w, h };
    }

    function adjusted(base, edge, dx, dy, area) {
      if (edge === 'move') return fit({ ...base, x: base.x + dx, y: base.y + dy }, area);
      const { width, height, minWidth, minHeight, margin } = area;
      let { x, y, w, h } = base;
      if (edge.includes('w')) {
        x = clamp(x + dx, margin, base.x + w - minWidth);
        w += base.x - x;
      }
      if (edge.includes('n')) {
        y = clamp(y + dy, margin, base.y + h - minHeight);
        h += base.y - y;
      }
      if (edge.includes('e')) w = clamp(w + dx, minWidth, width - margin - x);
      if (edge.includes('s')) h = clamp(h + dy, minHeight, height - margin - y);
      return { x, y, w, h };
    }

    function cancel() {
      if (gesture) gesture(true);
      if (mode) mode.finish(true, false);
    }

    function pointer(item, event, edge) {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      cancel();
      const target = event.currentTarget;
      const pointerId = event.pointerId;
      const { clientX, clientY } = event;
      const before = read(item);
      const area = bounds();
      const base = fit(before, area);
      const controller = new AbortController();
      const options = { signal: controller.signal };
      function finish(restore) {
        gesture = null;
        controller.abort();
        if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
        write(item, restore ? before : read(item));
      }
      gesture = finish;
      target.setPointerCapture(pointerId);
      target.addEventListener('pointermove', (move) => {
        if (move.pointerId !== pointerId) return;
        const dx = move.clientX - clientX;
        const dy = move.clientY - clientY;
        write(item, dx || dy ? adjusted(base, edge, dx, dy, area) : before);
      }, options);
      target.addEventListener('pointerup', (up) => { if (up.pointerId === pointerId) finish(false); }, options);
      for (const type of ['pointercancel', 'lostpointercapture']) {
        target.addEventListener(type, (end) => { if (end.pointerId === pointerId) finish(true); }, options);
      }
    }

    function keyboard(item, { trigger, anchor, kind }) {
      if (mode?.trigger === trigger) {
        mode.finish(false, true);
        return;
      }
      cancel();
      const before = read(item);
      const doc = anchor.ownerDocument;
      const panel = doc.createElement('div');
      panel.className = 'hid-window-adjustment';
      panel.setAttribute('role', 'group');
      const label = kind === 'move' ? 'Move window' : 'Resize window';
      panel.setAttribute('aria-label', label);
      panel.tabIndex = -1;
      const caption = doc.createElement('span');
      caption.textContent = label;
      const hint = doc.createElement('small');
      hint.textContent = 'Arrow keys · Enter to apply · Esc to cancel';
      panel.append(caption, hint);
      function step(key, precise) {
        const [x, y] = directions[key];
        const pixels = precise ? 1 : 16;
        const area = bounds();
        write(item, adjusted(fit(read(item), area), kind === 'move' ? 'move' : 'se', x * pixels, y * pixels, area));
      }
      function button(text, action) {
        const node = doc.createElement('button');
        node.type = 'button';
        node.className = 'hid-window-adjust';
        node.textContent = text;
        node.addEventListener('click', action);
        return node;
      }
      for (const [key, symbol, direction] of [
        ['ArrowLeft', '←', 'Left'], ['ArrowUp', '↑', 'Up'],
        ['ArrowDown', '↓', 'Down'], ['ArrowRight', '→', 'Right'],
      ]) {
        const arrow = button(symbol, () => step(key, false));
        arrow.setAttribute('aria-label', direction);
        panel.append(arrow);
      }
      panel.append(button('Cancel', () => finish(true, true)), button('Done', () => finish(false, true)));
      function finish(restore, refocus) {
        mode = null;
        panel.remove();
        write(item, restore ? before : read(item));
        if (refocus) trigger.focus({ preventScroll: true });
      }
      mode = { trigger, finish };
      panel.addEventListener('keydown', (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (Object.hasOwn(directions, event.key)) step(event.key, event.shiftKey);
        else if (event.key === 'Escape') finish(true, true);
        else if (event.key === 'Enter' && event.target === panel) finish(false, true);
        else return;
        event.preventDefault();
      });
      panel.addEventListener('focusout', (event) => {
        if (mode?.trigger === trigger && !panel.contains(event.relatedTarget)) finish(false, false);
      });
      anchor.after(panel);
      panel.focus({ preventScroll: true });
    }

    return { fit, pointer, keyboard, cancel, get keyboardActive() { return mode !== null; } };
  };
})();
