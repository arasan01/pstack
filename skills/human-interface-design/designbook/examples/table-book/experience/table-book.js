(() => {
  'use strict';

  const app = window.TableBook;
  const { state } = app;
  const compact = matchMedia('(max-width: 739.98px)');
  const rail = document.getElementById('service-rail');
  const main = document.getElementById('service-main');
  const message = document.getElementById('study-message');
  const recordPanel = document.getElementById('record-panel');
  const modalRoots = [document.getElementById('operations-panel'), recordPanel, main];
  const paneButtons = document.querySelectorAll('[data-pane-target]');
  const lanes = [app.floor, app.guests, app.ops];
  const tabbable = 'a[href], button, input, select, textarea, summary, [tabindex]';
  const visible = element => element.getClientRects().length > 0 && !element.closest('[inert]');
  const scrollPositions = new Map();
  const background = new Set();
  let scrollScope = app.serviceKey();

  function syncPane() {
    document.body.dataset.pane = state.pane;
    document.body.dataset.view = state.view;
    for (const button of paneButtons) {
      const pane = button.dataset.paneTarget;
      button.setAttribute('aria-pressed', String(pane === state.pane));
      if (pane === 'main') button.textContent = state.view === 'timeline' ? 'Timeline' : 'Floor Plan';
    }
  }
  function paneOf(element) {
    if (rail.contains(element)) return 'rail';
    if (main.contains(element)) return 'main';
  }
  function focusTargets(container) {
    return Array.from(container.querySelectorAll(tabbable)).filter(element =>
      element.tabIndex >= 0 && !element.matches(':disabled') && visible(element));
  }
  function activeModal() {
    for (const root of modalRoots) {
      for (const modal of root.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]:not([data-compact-modal], [data-booking-modal])')) {
        if (visible(modal)) return modal;
      }
      if (root === recordPanel) {
        const modal = recordPanel.querySelector(compact.matches ? '[data-booking-modal], [data-compact-modal]' : '[data-booking-modal]');
        if (modal && visible(modal)) return modal;
      }
    }
  }

  function syncModal() {
    for (const element of background) element.inert = false;
    background.clear();
    for (const panel of recordPanel.querySelectorAll(':is([data-compact-modal], [data-booking-modal])[aria-modal]')) panel.removeAttribute('aria-modal');
    const modal = activeModal();
    if (!modal || modal.localName === 'dialog') return modal;
    if (modal.matches('[data-compact-modal], [data-booking-modal]')) modal.setAttribute('aria-modal', 'true');
    for (let node = modal; node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling === node || sibling === message || sibling.inert) continue;
        sibling.inert = true;
        background.add(sibling);
      }
    }
    return modal;
  }
  function focusIntoModal(modal) {
    if (!modal || modal.localName === 'dialog' || modal.contains(document.activeElement)) return false;
    (focusTargets(modal)[0] ?? modal).focus();
    return true;
  }
  function focus(key) {
    if (!key) return null;
    const candidates = document.querySelectorAll(`[data-focus="${CSS.escape(key)}"]`);
    const modal = activeModal();
    for (const element of candidates) {
      if (modal && !modal.contains(element) && modal !== element) continue;
      const pane = paneOf(element);
      if (pane && compact.matches && pane !== state.pane) {
        state.pane = pane;
        syncPane();
      }
      if (!visible(element) || element.matches(':disabled')) continue;
      element.focus({ preventScroll: true });
      if (element === document.activeElement) return element;
    }
    return null;
  }
  function selectionOf(element) {
    return typeof element.selectionStart === 'number' ?
      [element.selectionStart, element.selectionEnd, element.selectionDirection] : null;
  }
  function keepScroll() {
    if (scrollScope !== app.serviceKey()) {
      scrollScope = app.serviceKey();
      scrollPositions.clear();
      return;
    }
    for (const element of document.querySelectorAll('[data-keep-scroll]')) {
      const key = element.dataset.keepScroll || element.id;
      if (key && visible(element)) scrollPositions.set(key, [element.scrollLeft, element.scrollTop]);
    }
  }
  function restoreScroll() {
    for (const element of document.querySelectorAll('[data-keep-scroll]')) {
      const position = scrollPositions.get(element.dataset.keepScroll || element.id);
      if (position && visible(element)) [element.scrollLeft, element.scrollTop] = position;
    }
  }
  function render(focusKey) {
    const prior = document.activeElement;
    const previousKey = prior?.dataset.focus;
    const priorPane = paneOf(prior);
    const caret = previousKey && selectionOf(prior);
    keepScroll();
    const previousModal = activeModal();
    for (const lane of lanes) lane.render();
    syncPane();
    const modal = syncModal();
    const samePane = !compact.matches || !priorPane || priorPane === state.pane;
    const target = focus(focusKey ?? (samePane ? previousKey : null));
    if (target && (!focusKey || focusKey === previousKey) && caret && typeof target.selectionStart === 'number') {
      target.setSelectionRange(...caret);
    }
    restoreScroll();
    if (!focusIntoModal(modal) && focusKey && target && (previousModal !== modal || prior !== target)) {
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  function announce(text) {
    message.textContent = text;
  }
  Object.assign(app, {
    render, focus, announce,
    openRecord: id => app.guests.openRecord(id),
    openBooking: options => app.guests.openBooking(options),
    openAssignment: id => app.floor.openAssignment(id),
  });

  function revealClippedFocus() {
    const target = document.activeElement;
    if (target === document.body || !visible(target)) return;
    const bounds = target.getBoundingClientRect();
    let top = 0;
    let bottom = document.documentElement.clientHeight;
    for (let parent = target.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflowY === 'visible') continue;
      const edge = parent.getBoundingClientRect().top + parent.clientTop;
      top = Math.max(top, edge);
      bottom = Math.min(bottom, edge + parent.clientHeight);
    }
    if (bounds.top < top || bounds.bottom > bottom) {
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  compact.addEventListener('change', () => {
    focusIntoModal(syncModal());
    requestAnimationFrame(revealClippedFocus);
  });

  document.addEventListener('click', () => announce(''), { capture: true });
  document.addEventListener('focusin', event => {
    const pane = paneOf(event.target);
    if (pane && pane !== state.pane) {
      state.pane = pane;
      syncPane();
    }
  });
  for (const button of paneButtons) {
    button.addEventListener('click', () => {
      keepScroll();
      state.pane = button.dataset.paneTarget;
      syncPane();
      restoreScroll();
      button.focus({ preventScroll: true });
    });
  }
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing) return;
    if (event.key === 'Escape') {
      for (const lane of [app.ops, app.guests, app.floor]) {
        if (lane.escape?.()) {
          event.preventDefault();
          break;
        }
      }
      return;
    }
    if (event.key !== 'Tab') return;
    const modal = activeModal();
    if (!modal || modal.localName === 'dialog') return;
    const targets = focusTargets(modal);
    if (targets.length === 0) return;
    const active = document.activeElement;
    if (!targets.includes(active) || active === (event.shiftKey ? targets[0] : targets.at(-1))) {
      event.preventDefault();
      (event.shiftKey ? targets.at(-1) : targets[0]).focus();
    }
  });

  render();

  const hostRequest = new URLSearchParams(location.search);
  if (window.parent !== window && hostRequest.get('studio') === '1' && hostRequest.get('instance')) {
    const script = document.createElement('script');
    script.src = '../../studio/app-bridge.js';
    script.addEventListener('load', () => {
      window.StudioApp.connect({
        id: 'table-book',
        onState({ active, visible }) {
          document.documentElement.toggleAttribute('data-window-inactive', !active);
          document.documentElement.toggleAttribute('data-window-hidden', !visible);
        },
      });
    }, { once: true });
    document.head.append(script);
  }
})();
