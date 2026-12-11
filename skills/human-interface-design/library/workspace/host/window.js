(() => {
  'use strict';

  const workspace = (globalThis.HID ??= {}).workspace ??= {};
  const japanese = /^ja(?:-|$)/i.test(document.documentElement.lang);
  const japaneseLabels = {
    'Move window': 'ウィンドウを移動',
    'Resize window': 'ウィンドウのサイズを変更',
    'Minimize window': 'ウィンドウを最小化',
    'Maximize window': 'ウィンドウを最大化',
    'Restore window size': 'ウィンドウを元のサイズに戻す',
    'Close window': 'ウィンドウを閉じる',
    'Arrow keys · Enter to apply · Esc to cancel': '矢印キーで調整、Enterで確定、Escで取り消し',
    Left: '左', Up: '上', Down: '下', Right: '右',
    Cancel: 'キャンセル', Done: '確定',
  };
  const localize = (label) => japanese ? japaneseLabels[label] ?? label : label;
  const directions = {
    ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowRight: [1, 0],
  };
  const edges = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const windowControls = {
    move: ['Move window', 'M8 2v12M2 8h12M6 4l2-2 2 2m4 2 2 2-2 2m-4 2-2 2-2-2M4 10 2 8l2-2'],
    resize: ['Resize window', 'M3 13 13 3m-10 6v4h4m2-10h4v4'],
    minimize: ['Minimize window', 'M3 11.5h10'],
    maximize: ['Maximize window', 'M3.5 3.5h9v9h-9z'],
    restore: ['Restore window size', 'M6 5V3h7v7h-2m-8-4h7v7H3z'],
    close: ['Close window', 'm4 4 8 8m0-8-8 8'],
  };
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

  function labelWindowControl(node, label, kind) {
    label = localize(label);
    node.title = label;
    node.setAttribute('aria-label', label);
    node.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${windowControls[kind][1]}"/></svg>`;
  }
  workspace.labelWindowControl = labelWindowControl;

  workspace.createWindowFrame = ({ id, name, icon, leading, trailing, controls: handlers, onPointer, onDoubleClick }) => {
    const node = document.createElement('section');
    node.className = 'window hid-window';
    const bar = document.createElement('div');
    bar.className = 'titlebar hid-window-title';
    const title = document.createElement('h2');
    title.id = `title-${id}`;
    node.setAttribute('aria-labelledby', title.id);
    const titleText = document.createElement('span');
    titleText.className = 'title-text';
    titleText.textContent = name;
    if (icon) title.append(icon);
    title.append(titleText);

    const controls = document.createElement('div');
    controls.className = 'window-controls';
    for (const [kind, handler] of Object.entries(handlers)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `window-control ${kind}`;
      button.addEventListener('click', handler);
      labelWindowControl(button, windowControls[kind][0], kind);
      controls.append(button);
    }
    if (leading) bar.append(leading);
    bar.append(title);
    if (trailing) bar.append(trailing);
    bar.append(controls);
    bar.addEventListener('pointerdown', (event) => {
      if (!event.target.closest('button')) onPointer(event, 'move');
    });
    bar.addEventListener('dblclick', (event) => {
      if (!event.target.closest('button')) onDoubleClick(event);
    });

    const body = document.createElement('div');
    body.className = 'window-body hid-window-body';
    node.append(bar, body);
    workspace.mountWindowHandles(node, onPointer);
    return { node, bar, title, body, controls };
  };

  workspace.mountWindowFrame = (win, { id, name, entryPath, inert = false }) => {
    const frame = win.body.ownerDocument.createElement('iframe');
    frame.title = japanese ? `${name} の作業領域` : `${name} work area`;
    if (inert) {
      frame.inert = true;
      frame.tabIndex = -1;
    }
    const src = new URL(entryPath, location.href);
    const { appearance } = document.documentElement.dataset;
    if (appearance) src.searchParams.set('appearance', appearance);
    if (id) {
      win.instance = Array.from(crypto.getRandomValues(new Uint8Array(16)),
        (byte) => byte.toString(16).padStart(2, '0')).join('');
      src.searchParams.set('studio', '1');
      src.searchParams.set('instance', win.instance);
    } else {
      delete win.instance;
    }
    frame.src = src.href;
    if (win.frame) win.frame.replaceWith(frame);
    else win.body.prepend(frame);
    win.frame = frame;
    return frame;
  };

  workspace.listenForWindowFrame = (find, receive) => {
    const file = location.protocol === 'file:';
    const origin = location.origin;
    window.addEventListener('message', ({ data, source, origin: sender }) => {
      if ((!file && sender !== origin) || typeof data?.id !== 'string') return;
      const win = find(data.id);
      if (!win?.instance || source !== win.frame.contentWindow || data.instance !== win.instance) return;
      receive(win, data);
    });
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

    function applyAdjustment(before, base, edge, dx, dy, area) {
      const next = adjusted(base, edge, dx, dy, area);
      const horizontal = next.x !== base.x || next.w !== base.w;
      const vertical = next.y !== base.y || next.h !== base.h;
      if (!horizontal && !vertical) return before;
      return {
        x: horizontal ? next.x : before.x,
        y: vertical ? next.y : before.y,
        w: horizontal && edge !== 'move' ? next.w : before.w,
        h: vertical && edge !== 'move' ? next.h : before.h,
      };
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
        write(item, dx || dy ? applyAdjustment(before, base, edge, dx, dy, area) : before);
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
      const label = localize(windowControls[kind][0]);
      panel.setAttribute('aria-label', label);
      panel.tabIndex = -1;
      const caption = doc.createElement('span');
      caption.textContent = label;
      const hint = doc.createElement('small');
      hint.textContent = localize('Arrow keys · Enter to apply · Esc to cancel');
      panel.append(caption, hint);
      function step(key, precise) {
        const [x, y] = directions[key];
        const pixels = precise ? 1 : 16;
        const area = bounds();
        const current = read(item);
        write(item, applyAdjustment(current, fit(current, area), kind === 'move' ? 'move' : 'se', x * pixels, y * pixels, area));
      }
      function button(text, action) {
        const node = doc.createElement('button');
        node.type = 'button';
        node.className = 'hid-window-adjust';
        node.textContent = localize(text);
        node.addEventListener('click', action);
        return node;
      }
      for (const [key, symbol, direction] of [
        ['ArrowLeft', '←', 'Left'], ['ArrowUp', '↑', 'Up'],
        ['ArrowDown', '↓', 'Down'], ['ArrowRight', '→', 'Right'],
      ]) {
        const arrow = button(symbol, () => step(key, false));
        arrow.setAttribute('aria-label', localize(direction));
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
