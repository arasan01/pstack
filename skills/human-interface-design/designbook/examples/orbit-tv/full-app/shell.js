(() => {
  'use strict';

  const orbit = window.Orbit ??= {};
  const {host} = orbit;
  const screen = document.getElementById('screen');
  const home = document.getElementById('home');
  const overlays = document.getElementById('overlays');
  const stack = [];
  const controls = '[data-focus-key],button,input,select,textarea,a[href],[tabindex]';
  const directions = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'};
  const selectKeys = new Set(['Enter', ' ', 'Spacebar', 'Select', 'Accept']);
  const holdDelay = 500;
  let selected;
  let pointer;
  let discardClick;
  let wrap;

  const activeLayer = () => stack.at(-1);
  const surface = () => activeLayer()?.root ?? home;
  const keyOf = node => node?.closest?.('[data-focus-key]')?.dataset.focusKey;

  function visible(node) {
    if (!node?.isConnected || node.matches(':disabled,[aria-disabled="true"]') || node.closest('[inert],[hidden],[aria-hidden="true"]')) return false;
    const style = getComputedStyle(node);
    return node.getClientRects().length > 0 && style.visibility === 'visible' && style.display !== 'none';
  }

  function candidates(root = surface()) {
    return [...root.querySelectorAll(controls)].filter(visible);
  }

  function focus(target) {
    if (host.embedded && (!host.canPlay() || !document.hasFocus())) return false;
    const root = surface();
    const node = typeof target === 'string' ? candidates(root).find(item => keyOf(item) === target) : target;
    if (!node || !root.contains(node) || !visible(node)) return false;
    node.focus({preventScroll: true});
    return document.activeElement === node;
  }

  function refreshFocus(key) {
    if (focus(key)) return true;
    if (!activeLayer()) return orbit.home.restore(key);
    if (focus(candidates()[0])) return true;
    const root = surface();
    root.tabIndex = -1;
    return focus(root);
  }

  function restoreHostFocus() {
    if (!document.hasFocus()) return;
    const current = document.activeElement;
    const root = surface();
    if (root.contains(current) && visible(current)) return;
    refreshFocus(activeLayer()?.focusKey);
  }

  function expose() {
    const top = activeLayer();
    home.inert = Boolean(top);
    home.toggleAttribute('data-covered', Boolean(top));
    for (const layer of stack) {
      layer.root.inert = layer !== top;
      layer.root.hidden = layer !== top;
    }
  }

  function push({root, kind, originKey, initialKey, onClose, onMove, onHold, onHostSuspend}) {
    const previous = activeLayer();
    const focusKey = keyOf(document.activeElement);
    const key = originKey ?? focusKey;
    const origin = !previous && typeof key === 'string' ? orbit.home.origin(key) ?? key : key;
    const layer = {root, kind, originKey: origin ?? (!previous ? orbit.home.origin() : undefined),
      onClose, onMove, onHold, onHostSuspend, focusKey: initialKey};
    if (host.embedded) root.addEventListener('focusin', event => { layer.focusKey = keyOf(event.target); });
    root.classList.add('orbit-layer');
    stack.push(layer);
    overlays.append(root);
    expose();
    refreshFocus(initialKey);
    return layer;
  }

  function pop(reason) {
    const layer = stack.pop();
    layer.root.remove();
    expose();
    return layer.onClose?.(reason) ?? layer.originKey;
  }

  function back() {
    if (!activeLayer()) return orbit.home.back();
    const origin = pop('back');
    if (activeLayer()) return refreshFocus(typeof origin === 'object' && origin ? origin.key : origin);
    orbit.home.render();
    return orbit.home.restore(origin);
  }

  function goHome() {
    if (!activeLayer()) return orbit.home.reset();
    // Snapshot playback and app scenes before removing their surfaces.
    orbit.commands.suspendApps();
    let origin;
    while (activeLayer()) origin = pop('home');
    orbit.home.render();
    return orbit.home.restore(origin);
  }

  function distance(rect, crossStart, crossEnd, cross, axis, sign, start, end) {
    const center = (rect[start] + rect[end]) / 2;
    const forward = (center - axis) * sign;
    if (forward <= 1) return Infinity;
    const crossGap = Math.max(rect[crossStart] - cross, cross - rect[crossEnd], 0);
    const crossCenter = (rect[crossStart] + rect[crossEnd]) / 2;
    return forward + 4 * crossGap + .25 * Math.abs(crossCenter - cross);
  }

  function move(direction, event) {
    const layer = activeLayer();
    const info = {repeat: event.repeat, event};
    if (!layer) return orbit.home.move(direction, info);
    if (layer.onMove?.(direction, info)) return;
    const from = document.activeElement;
    const list = candidates();
    if (!list.includes(from)) return focus(list[0]);
    const horizontal = direction === 'left' || direction === 'right';
    const sign = direction === 'left' || direction === 'up' ? -1 : 1;
    const [start, end, crossStart, crossEnd] = horizontal ? ['left', 'right', 'top', 'bottom'] : ['top', 'bottom', 'left', 'right'];
    const rect = from.getBoundingClientRect();
    const axis = (rect[start] + rect[end]) / 2;
    const cross = (rect[crossStart] + rect[crossEnd]) / 2;
    let best;
    let score = Infinity;
    for (const node of list) {
      const next = distance(node.getBoundingClientRect(), crossStart, crossEnd, cross, axis, sign, start, end);
      if (next < score) [best, score] = [node, next];
    }
    if (!best && !event.repeat && !horizontal && layer.root.hasAttribute('data-wrap-vertical')) {
      wrap = {key: event.key, layer, from, time: event.timeStamp, to: direction === 'up' ? list.at(-1) : list[0]};
    }
    if (focus(best)) best.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }

  function hold(node) {
    if (!surface().contains(node) || !visible(node)) return false;
    const layer = activeLayer();
    return layer ? Boolean(layer.onHold?.(keyOf(node), node)) : orbit.home.hold(keyOf(node));
  }

  function actionable(node) {
    return surface().contains(node) && visible(node) && node.matches('button,a[href],[role="button"]');
  }

  function beginSelect(key) {
    const node = document.activeElement;
    if (!actionable(node)) return false;
    const press = {node, key, held: false};
    node.setAttribute('data-selecting', '');
    press.timer = setTimeout(() => { press.held = hold(node); }, holdDelay);
    selected = press;
    return true;
  }

  function cancelSelect() {
    if (!selected) return;
    clearTimeout(selected.timer);
    selected.node.removeAttribute('data-selecting');
    selected = undefined;
  }

  document.addEventListener('keydown', event => {
    if (!host.canPlay()) return;
    if (host.embedded && !surface().contains(document.activeElement)) restoreHostFocus();
    const {key, target, repeat} = event;
    wrap = undefined;
    const editing = target instanceof Element && target.matches('input:not([type="button"]):not([type="checkbox"]):not([type="radio"]),textarea,select,[contenteditable]');
    if (key === 'Escape' || key === 'BrowserBack' || key === 'GoBack' || (key === 'Backspace' && !editing)) {
      event.preventDefault();
      if (!repeat) { cancelSelect(); back(); }
    } else if (key === 'BrowserHome' || key === 'GoHome' || (key === 'Home' && !editing)) {
      event.preventDefault();
      if (!repeat) { cancelSelect(); goHome(); }
    } else if (key === 'F2') {
      event.preventDefault();
      if (!repeat) orbit.commands.remoteShortcut?.();
    } else if (directions[key] && !editing) {
      event.preventDefault();
      cancelSelect();
      move(directions[key], event);
    } else if (selectKeys.has(key) && !editing) {
      if (selected || (!repeat && beginSelect(key)) || (repeat && actionable(document.activeElement))) event.preventDefault();
    } else if ((key === 'ContextMenu' || (event.shiftKey && key === 'F10')) && !repeat) {
      if (hold(document.activeElement)) event.preventDefault();
    } else if (key === 'Tab' && activeLayer()) {
      event.preventDefault();
      const list = candidates();
      const current = list.indexOf(document.activeElement);
      const index = event.shiftKey ? (current <= 0 ? list.length - 1 : current - 1) : (current + 1) % list.length;
      if (focus(list[index])) list[index].scrollIntoView({block: 'nearest', inline: 'nearest'});
    }
  });

  document.addEventListener('keyup', event => {
    if (wrap?.key === event.key) {
      const {layer, from, time, to} = wrap;
      wrap = undefined;
      if (event.timeStamp - time < holdDelay && activeLayer() === layer && document.activeElement === from && focus(to)) {
        to.scrollIntoView({block: 'nearest', inline: 'nearest'});
      }
    }
    const press = selected;
    if (press?.key !== event.key) return;
    event.preventDefault();
    cancelSelect();
    if (!press.held && document.activeElement === press.node && actionable(press.node)) press.node.click();
  });

  function cancelPointer() {
    if (pointer) clearTimeout(pointer.timer);
    pointer = undefined;
  }

  screen.addEventListener('pointerdown', event => {
    discardClick = undefined;
    if (event.button !== 0 || !event.isPrimary) return;
    const node = event.target.closest('[data-focus-key]');
    if (!node?.hasAttribute('data-hold') || !actionable(node)) return;
    focus(node);
    const press = {id: event.pointerId, x: event.clientX, y: event.clientY};
    press.timer = setTimeout(() => {
      if (hold(node)) discardClick = node;
    }, holdDelay);
    pointer = press;
  });
  window.addEventListener('pointermove', event => {
    if (pointer?.id === event.pointerId && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 9) cancelPointer();
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, cancelPointer);
  screen.addEventListener('click', event => {
    if (!discardClick || !event.detail) return;
    discardClick = undefined;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  screen.addEventListener('contextmenu', event => {
    if (discardClick) { event.preventDefault(); return; }
    const node = event.target.closest('[data-focus-key]');
    if (node && focus(node) && hold(node)) event.preventDefault();
  });
  window.addEventListener('blur', () => { cancelPointer(); cancelSelect(); wrap = undefined; });

  function suspendHost() {
    cancelPointer();
    cancelSelect();
    wrap = undefined;
    orbit.commands.suspendMedia();
    for (const layer of stack) layer.onHostSuspend?.();
  }

  function fit() {
    screen.style.setProperty('--scale', Math.min(document.documentElement.clientWidth / 1280, document.documentElement.clientHeight / 720));
  }
  window.addEventListener('resize', fit);
  fit();

  orbit.shell = {activeLayer, back, focus, home: goHome, keyOf, list: candidates, push, refreshFocus,
    restoreHostFocus, suspendHost};
})();
