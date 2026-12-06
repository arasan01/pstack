(() => {
  'use strict';

  const areas = window.ShelfAreas;
  const model = window.ShelfModel;
  const routes = {
    stores: { label: 'Store plans' },
    planograms: { label: 'Planograms' },
    equipment: { label: 'Equipment' },
    products: { label: 'Products' },
    editor: { label: 'Planogram editor', section: 'planograms' },
    send: { label: 'Sending planograms', section: 'planograms' },
    paper: { label: 'Planogram proof', section: 'planograms' },
    layout: { label: 'Layout' },
    control: { label: 'Control' },
    reports: { label: 'Reports' },
    tasks: { label: 'Tasks' },
    notifications: { label: 'Notifications' },
  };
  const chrome = document.getElementById('shelf-chrome');
  const main = document.getElementById('shelf-work');
  const area = document.getElementById('shelf-area');
  const menuToggle = document.getElementById('shelf-areas-toggle');
  const menu = document.getElementById('shelf-area-menu');
  const shortcuts = chrome.querySelectorAll('[data-shelf-route]');
  const compactLabel = document.getElementById('shelf-current-area');
  const documents = document.getElementById('shelf-documents');
  const docList = document.getElementById('shelf-doc-list');
  const status = document.getElementById('shelf-status');
  const tabs = new Map();
  let current;
  let statusTimer;
  let studioActive = false;
  let revealFrame;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  function captureFocus() {
    const active = document.activeElement;
    if (current?.name === 'editor' && area.contains(active) && active.matches('[data-ed-focus]')) {
      active.dispatchEvent(new Event('select', { bubbles: true }));
    }
  }

  function revealStudioField() {
    if (!studioActive || revealFrame !== undefined) return;
    revealFrame = requestAnimationFrame(() => {
      revealFrame = undefined;
      const field = document.activeElement;
      if (!studioActive || !document.hasFocus() || !field.matches('.ed-placement [data-ed-focus^="field:"]')) return;
      const { top, bottom } = field.getBoundingClientRect();
      if (top < 4 || bottom > document.documentElement.clientHeight - 4) {
        field.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      }
    });
  }

  function notify(message) {
    clearTimeout(statusTimer);
    status.textContent = message;
    if (message) statusTimer = setTimeout(() => { status.textContent = ''; }, 6500);
  }

  function setMenu(open, returnFocus = false) {
    menu.hidden = !open;
    menuToggle.setAttribute('aria-expanded', String(open));
    if (returnFocus) menuToggle.focus({ preventScroll: true });
  }

  function markCurrent(button, active) {
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }

  function updateNavigation(frame) {
    const { name, params } = frame;
    const { label, section = name } = routes[name];
    const fixture = name === 'editor' && model.fixtures.find(item => item.id === params.fixtureId);
    if (fixture && !tabs.has(fixture.id)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.shelfDocument = fixture.id;
      const entry = document.createElement('li');
      entry.append(button);
      docList.append(entry);
      tabs.set(fixture.id, button);
      documents.hidden = false;
    }
    for (const [id, button] of tabs) {
      const record = model.fixtures.find(item => item.id === id);
      button.textContent = record.name;
      markCurrent(button, fixture?.id === id);
    }
    for (const button of shortcuts) {
      const target = button.dataset.shelfRoute;
      markCurrent(button, target === name);
      button.classList.toggle('is-section', target === section && target !== name);
    }
    menuToggle.classList.toggle('is-section', name === 'layout');
    compactLabel.textContent = label;
    main.setAttribute('aria-label', fixture ? `${label}: ${fixture.name}` : label);
    document.title = `${fixture ? fixture.name : label} · Shelf Plan`;
  }

  function mount(name, params, { initial = false, refresh = false } = {}) {
    if (!Object.hasOwn(routes, name) || typeof areas?.[name] !== 'function') {
      throw new Error(`Shelf Plan area is not registered: ${name}`);
    }
    captureFocus();
    const focusWasInArea = area.contains(document.activeElement);
    current?.cleanup?.();
    const frame = { name, params };
    current = frame;
    area.replaceChildren();
    area.dataset.area = name;
    frame.cleanup = areas[name](area, {
      params,
      go,
      refresh: () => {
        if (current === frame) mount(name, params, { refresh: true });
      },
      notify,
      esc,
      captureFocus,
    });
    if (current !== frame) return;
    updateNavigation(frame);
    setMenu(false);
    // The editor restores its per-fixture field and selection after it mounts.
    if (!initial) queueMicrotask(() => {
      if (current !== frame) return;
      if (!refresh) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      const active = document.activeElement;
      if (area.contains(active)) {
        if (name === 'editor' && !refresh) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else if (!refresh || focusWasInArea) {
        main.focus({ preventScroll: true });
      }
    });
  }

  function go(name, params = {}) {
    mount(name, { ...params });
  }

  chrome.addEventListener('pointerdown', captureFocus, true);
  chrome.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button === menuToggle) setMenu(menu.hidden, true);
    else if (button.dataset.shelfDocument) go('editor', { fixtureId: button.dataset.shelfDocument });
    else if (button.dataset.shelfRoute) go(button.dataset.shelfRoute);
  });
  chrome.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape' && !menu.hidden) {
      event.preventDefault();
      setMenu(false, true);
    }
  });
  chrome.addEventListener('keyup', event => event.stopPropagation());
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !menu.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!menu.hidden && !menu.contains(event.target) && event.target !== menuToggle) setMenu(false);
  });

  mount('stores', {}, { initial: true });
  chrome.dataset.mounted = '';
  window.ShelfApp = Object.freeze({ go, captureFocus });
  window.StudioApp?.connect?.({
    id: 'shelf-plan',
    onState({ active, visible }) {
      if (!chrome.hasAttribute('data-studio-embedded')) {
        chrome.dataset.studioEmbedded = '';
        window.addEventListener('resize', revealStudioField);
        area.addEventListener('focusin', revealStudioField);
      }
      studioActive = active && visible;
      if (studioActive) {
        revealStudioField();
      } else {
        captureFocus();
        setMenu(false);
      }
    },
  });
})();
