(() => {
  'use strict';

  const desktop = document.querySelector('#desktop');
  const surface = document.querySelector('#windows');
  const deskBar = document.querySelector('.desk-bar');
  const launcher = document.querySelector('#launcher');
  const directory = document.querySelector('#directory');
  const running = document.querySelector('#running');
  const shelfDivider = running.querySelector('.shelf-divider');
  const shelfMenu = document.querySelector('#shelf-menu');
  const shelfPin = document.querySelector('#shelf-pin');
  const search = document.querySelector('#search');
  const clearSearch = document.querySelector('#search-clear');
  const studyOptions = document.querySelector('#study-options');
  const searchSelection = document.querySelector('#search-selection');
  const count = document.querySelector('#result-count');
  const empty = document.querySelector('#empty');
  const routeError = document.querySelector('#route-error');
  const deck = directory.querySelector('.deck');
  const home = document.querySelector('#mobile-home');
  const homeScroll = document.querySelector('#mobile-home-scroll');
  const homeTitle = document.querySelector('#studio-home');
  const homeRouteStatus = document.querySelector('#home-route-status');
  const mobileNav = document.querySelector('#mobile-nav');
  const searchButton = document.querySelector('#show-search');
  const searchHome = document.querySelector('#search-home');
  const runningButton = document.querySelector('#show-running');
  const switcher = document.querySelector('#mobile-running');
  const previewStage = document.querySelector('#mobile-preview-stage');
  const doneRunning = switcher.querySelector('#resume');
  const switcherTitle = document.querySelector('#mobile-running-title');
  const resumeStudy = document.querySelector('#resume-study');
  const previewName = document.querySelector('#preview-name');
  const previewStatus = document.querySelector('#preview-status');
  const runningRail = document.querySelector('#mobile-running-rail');
  const previousStudy = document.querySelector('#running-prev');
  const nextStudy = document.querySelector('#running-next');
  const runningPosition = document.querySelector('#running-position');
  const runningSelection = document.querySelector('#running-selection');
  const closeStudy = document.querySelector('#close-study');
  const noRunning = document.querySelector('#no-running');
  const filters = [...directory.querySelectorAll('.tabs button')];
  const mobileCategory = document.querySelector('#mobile-category');
  const mobileFilter = document.querySelector('#mobile-filter');
  const mobileFilterLabel = document.querySelector('#mobile-filter-label');
  const mobileFilterValue = document.querySelector('#mobile-filter-value');
  const apps = new Map();
  const stack = [];
  const file = location.protocol === 'file:';
  const origin = file ? '*' : location.origin;
  const minWidth = 320 + 2;
  const minHeight = 360 + 44 + 2;
  const margin = 10;
  const mobileWidth = 2 * minWidth + 3 * margin;
  const coarse = matchMedia('(pointer: coarse)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pins = new Set(['beat-grid', 'orbit-tv', 'room-plan']);
  const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const icons = {
    move: 'M8 2v12M2 8h12M6 4l2-2 2 2m4 2 2 2-2 2m-4 2-2 2-2-2M4 10 2 8l2-2',
    resize: 'M3 13 13 3m-10 6v4h4m2-10h4v4',
    minimize: 'M3 11.5h10',
    maximize: 'M3.5 3.5h9v9h-9z',
    restore: 'M6 5V3h7v7h-2m-8-4h7v7H3z',
    close: 'm4 4 8 8m0-8-8 8',
  };
  const glyphs = {
    'image-light': 'M3 4h14v12H3z M4 14l4-4 3 3 2-2 3 3 M12 8h.01',
    'cut-room': 'M2 5h16M2 15h16M6 5v10m8-10v10M9 12l2-4 2 4z',
    'mix-booth': 'M4 4v12m6-12v12m6-12v12M2 8h4m2 5h4m2-6h4',
    'beat-grid': 'M2 8h3v5H2zm4.5 0h3v5h-3zm4.5 0h3v5h-3zm4.5 0h3v5h-3zM3.5 16h0m9 0h0m0-12v2',
    'sketch-plane': 'M2 15h10v3H2zM6 15V5h3v10m3 0 6-6m-3 0h3v3',
    'room-plan': 'M3 17V3h14v14h-4M3 10h6V3m4 14a4 4 0 0 0-4-4v4H3',
    'scene-tree': 'M3 3h5v4H3zM5 7v9h5m-5-5h5m0-2h7v4h-7zm0 5h7v4h-7z',
    'margin-notes': 'M4 2h9l3 3v13H4zM7 7h5m-5 3h3m-3 3h3m3 1 4-5 2 2-4 5-3 1z',
    'loom-card': 'M5 2v7m0 4v5M10 2v2m0 4v10m5-16v7m0 4v5M2 6h5m5 0h6M2 11h1m4 0h6m4 0h1M2 16h5m5 0h6',
    'type-proof': 'm3 15 5-10 5 10M5 11h6m4-6v10m-2-10h4m-4 10h4',
    'fold-proof': 'M3 3h9l5 5v9H3zM12 3v5h5M6 12h2m2 0h2m2 0h1',
    'sprite-proof': 'M6 4h8v2h2v8h-3v-2H7v2H4V6h2zM7 8h.01m6 0h.01M4 17H2v-3m16 0v3h-2',
    'onion-view': 'M7 3h10v10H7zM3 7v10h10v-4M7 13l4-4 4 4',
    'tile-course': 'M2 3h16v14H2zM2 8h16M2 12h16M7 3v5m6 0v4m-7 0v5m7-5v5',
    'cue-desk': 'M4 3h12v14H4zM6 7h3m2 0h3M6 10h8m-8 3h8M2 7l1 2-1 2',
    'monitor-mix': 'M10 3v14m-3-6h6M3 15v-3m2 3V9m10 6V7m2 8V5',
    'orbit-tv': 'M3 6h14v10H3zM7 3l3 3 3-3m-5 5 5 3-5 3z',
    'file-bay': 'M3 5h6l2 2h6v9H3zM5 12h10',
    'service-queue': 'M3 3h3v3H3zM3 9h3v3H3zm0 6h3v2H3zM9 4h8m-8 6h8m-8 6h5',
    'seat-plan': 'M4 3q6-3 12 0M3 7h3v3H3zm6 0h3v3H9zm6 0h3v3h-3zM3 13h3v3H3zm6 0h3v3H9zm6 0h3v3h-3z',
    'take-log': 'M3 8h14v9H3zm0 0 13-3-1-3L2 5zM7 11h6m-6 3h6',
    'pick-face': 'M2 6h16v11H2zM2 11h16M7 6v5m6-5v5m-3 0v6M5 3h10',
    'map-layers': 'm2 7 8-4 8 4-8 4zm0 4 8 4 8-4m-16 4 8 4 8-4',
    'condition-map': 'M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2zM7 3v12m6-10v12m-9-5 5-4 3 2 4-4',
    'table-book': 'M3 3h14v14H3zM3 7h14M6 10h3v4H6zm5 0h3v4h-3z',
    cashbook: 'M4 3h12v14H4zM7 3v14m3-10h3m-3 3h3m-3 3h3',
    'cohort-lens': 'M2 5h3m2 0h3m2 0h3m2 0h1M2 10h3m2 0h3m2 0h2M2 15h3m2 0h2',
    'cell-book': 'M2 3h16v14H2zM2 7h16m-12 0v10M2 12h4m8-5v2m0 6v2M8 9h8v6H8zM15 14h2v2h-2z',
    'receipt-library': 'M5 3h10v14l-2-1-3 1-3-1-2 1zM8 7h4m-4 3h4m-4 3h3',
    'connection-board': 'M2 7h4v6H2zm12 0h4v6h-4zm-8 3h8M8 4l4 12',
    'gauge-bench': 'M3 15a7 7 0 1 1 14 0zM10 13l4-4M5 11h1m4-4v1',
    'split-clock': 'M10 3a7 7 0 1 1-.01 0M10 6v4l3 2M10 1v2m5 1 2-2',
    'subtitle-fit': 'M3 4h14v12H3zM5 11h4m2 0h4M5 13h7',
    'shelf-plan': 'M2 17h16M3 6h14v11H3zM3 11h14m-12 0V8h3v3m3 6v-4h4v4',
  };
  const customMarks = {
    'project-workspace': `
      <rect x="7" y="11" width="50" height="42" rx="7" fill="#185496"/>
      <path fill="#a8d7ff" d="M13 17h38v6H13zm0 10h10v20H13z"/>
      <path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
        d="m34 31-5 5 5 5m9-10 5 5-5 5m-4-12-2 14"/>`,
    'editor-workspace': `
      <path fill="#174d50" d="M7 12a4 4 0 0 1 4-4h14l7 7h21a4 4 0 0 1 4 4v31a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4z"/>
      <path fill="#4bc5b6" d="M12 20h40v28H12z"/>
      <path fill="#146963" d="m30 20 22 5v23H22z"/>
      <path fill="none" stroke="#e8fff7" stroke-width="3" stroke-linecap="round"
        d="M17 15h7m8 15h14M29 36h13m-16 6h8"/>`,
    'channel-chat': `
      <path fill="#503581" d="M28 25h23a8 8 0 0 1 8 8v10a8 8 0 0 1-8 8v7l-10-7H28a8 8 0 0 1-8-8V33a8 8 0 0 1 8-8z"/>
      <path fill="#9b74d5" stroke="#503581" stroke-width="2" d="M14 8h23a8 8 0 0 1 8 8v13a8 8 0 0 1-8 8H24l-11 8v-8a8 8 0 0 1-7-8V16a8 8 0 0 1 8-8z"/>
      <path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"
        d="M16 19h19M16 26h12m14 16h9"/>`,
  };
  const mobileIcons = {
    home: 'M3 3h5v5H3zm9 0h5v5h-5zm-9 9h5v5H3zm9 0h5v5h-5z',
    running: 'M6 3h11v11M3 6h11v11H3z',
  };
  let active = null;
  let workFocusRequest = 0;
  let pendingWorkFocus = null;
  let view = 'home';
  let runningSession = null;
  let launcherOrigin = null;
  let launcherPointerOrigin = null;
  let shelfContext = null;
  let candidate = null;
  const searchMatches = [];
  let homeTop = 0;
  let searchTop = 0;
  let lastHomeApp = null;
  let mobile;
  let motion;
  let compact;
  let width;
  let height;
  let filter = filters[0];
  let gesture = null;
  let mode = null;

  for (const entry of deck.querySelectorAll('.entry[href^="#app="][data-entry]')) {
    const id = entry.hash.slice('#app='.length);
    const entryPath = entry.dataset.entry;
    const name = entry.querySelector('strong').textContent;
    const detail = entry.querySelector('small').textContent;
    const searchText = `${name} ${name.replaceAll(' ', '')} ${detail} ${entry.dataset.keywords}`.toLowerCase();
    entry.dataset.app = id;
    entry.prepend(glyph(glyphs[id], id));
    const app = { id, name, searchText, entry, entryPath, win: null, task: null };
    apps.set(id, app);
    entry.addEventListener('click', (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      resumeApp(app, entry);
    });
    bindShelfContext(entry, app);
  }
  for (const id of pins) {
    if (apps.has(id)) updateShelfTask(apps.get(id));
    else pins.delete(id);
  }
  const homeLayout = studioHomeLayout({
    apps,
    icon: (id) => glyph(glyphs[id], id),
    open: (id, tile) => resumeApp(apps.get(id), tile),
    showEdit(editing) {
      mobileNav.inert = editing;
    },
  });

  function filterApps() {
    const query = search.value.trim().toLowerCase();
    const searching = Boolean(query && !mobile);
    directory.toggleAttribute('data-query', searching);
    clearSearch.hidden = !searching;
    searchMatches.length = 0;
    const terms = query.split(/\s+/);
    let matches = 0;
    for (const app of apps.values()) {
      const { entry } = app;
      entry.hidden = !((filter === filters[0] || filter.textContent === entry.dataset.category) &&
        terms.every((term) => app.searchText.includes(term)));
      if (!entry.hidden) {
        matches++;
        if (searching) searchMatches.push(app);
      }
    }
    for (const button of filters) button.setAttribute('aria-pressed', String(button === filter));
    mobileCategory.selectedIndex = filters.indexOf(filter);
    mobileFilterValue.textContent = filter === filters[0] ? '' : filter.textContent;
    const label = `${matches} of ${apps.size} studies`;
    if (count.textContent !== label) count.textContent = label;
    empty.hidden = matches !== 0;
    selectCandidate(searchMatches.includes(candidate) ? candidate : searchMatches[0] ?? null);
  }

  function selectCandidate(app, announce = false) {
    candidate?.entry.removeAttribute('data-candidate');
    candidate = app;
    searchSelection.textContent = announce ? `${app.name}, ${searchMatches.indexOf(app) + 1} of ${searchMatches.length}` : '';
    studyOptions.hidden = !app;
    if (!app) return;
    app.entry.dataset.candidate = '';
    studyOptions.setAttribute('aria-label', `Shelf options for ${app.name}`);
    if (announce) app.entry.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function searchScroller() {
    return getComputedStyle(deck).overflowY === 'visible' ? directory : deck;
  }

  function applySearchFilter() {
    selectCandidate(null);
    filterApps();
    searchScroller().scrollTop = 0;
  }

  for (const button of filters) {
    mobileCategory.add(new Option(button.textContent));
    button.addEventListener('click', () => {
      filter = button;
      applySearchFilter();
    });
  }
  mobileCategory.addEventListener('change', () => {
    filter = filters[mobileCategory.selectedIndex];
    applySearchFilter();
  });
  search.addEventListener('input', applySearchFilter);
  function clearQuery() {
    search.value = '';
    applySearchFilter();
    search.focus();
  }
  document.querySelector('#clear').addEventListener('click', () => {
    filter = filters[0];
    clearQuery();
  });
  clearSearch.addEventListener('click', clearQuery);
  search.addEventListener('keydown', (event) => {
    if (mobile || event.isComposing || event.keyCode === 229 ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !candidate) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      resumeApp(candidate, candidate.entry);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const index = searchMatches.indexOf(candidate) + (event.key === 'ArrowDown' ? 1 : -1);
      const next = searchMatches[index];
      if (next) selectCandidate(next, true);
    }
  });

  function route(id, method) {
    if (!method) return;
    const url = new URL(location.href);
    url.hash = id ? `app=${id}` : '';
    if (url.href !== location.href) history[`${method}State`](null, '', url);
  }

  function applyRoute() {
    const hash = location.hash;
    const app = hash.startsWith('#app=') && apps.get(hash.slice(5));
    if (app) openApp(app);
    else showLauncher({ invalid: Boolean(hash) });
  }

  function showingRunning() {
    return runningSession !== null;
  }

  function browsing() {
    return view === 'home' || view === 'search';
  }

  function showLauncher({ method, entry, invalid = false } = {}) {
    active = null;
    lastHomeApp = null;
    routeError.hidden = !invalid;
    route(null, method);
    revealLauncher(entry);
  }

  function focusLauncher(entry) {

    if (!mobile) {
      if (entry && !entry.hidden) entry.focus();
      else search.focus({ preventScroll: true });
      return;
    }
    if (!homeLayout.focusTile(entry?.dataset.app ?? lastHomeApp?.id)) homeTitle.focus({ preventScroll: true });
  }

  function revealLauncher(entry, origin = document.activeElement) {
    const source = startMotion(active?.title);
    if (!mobile && !browsing()) launcherOrigin = origin;
    finishInteractions();
    if (active) lastHomeApp = active.app;
    if (entry) lastHomeApp = apps.get(entry.dataset.app);
    runningSession = null;
    view = 'home';
    render();
    focusLauncher(entry);
    playMotion(source, homeLayout.tile(lastHomeApp?.id));
  }

  function revealSearch() {
    cancelMotion();
    view = 'search';
    render();
    search.focus({ preventScroll: searchScroller() === deck });
  }

  function dismissSearch() {
    cancelMotion();
    view = 'home';
    render();
    searchButton.focus({ preventScroll: true });
  }

  function dismissDesktopLauncher() {
    const origin = launcherOrigin;
    launcherOrigin = null;
    view = active ? 'app' : 'desk';
    render();
    if (origin !== document.body && origin?.getClientRects().length && !origin.closest('[inert]')) {
      origin.focus({ preventScroll: true });
    } else {
      (active?.title || launcher).focus({ preventScroll: true });
    }
  }

  function revealRunning(event) {
    cancelMotion();
    finishInteractions();
    const order = stack.slice().reverse();
    runningSession = { order, cursor: active ?? order[0] ?? null, opener: event.currentTarget };
    render();
    focusRunning();
  }

  function focusRunning() {
    (runningSession.cursor ? resumeStudy : switcherTitle).focus({ preventScroll: true });
  }

  function dismissRunning() {
    const { opener } = runningSession;
    runningSession = null;
    render();
    if (opener.getClientRects().length) opener.focus({ preventScroll: true });
    else (view === 'app' ? active.title : mobile ? runningButton : launcher).focus({ preventScroll: true });
  }

  function selectApp(app, method) {
    const win = app.win || createWindow(app);
    if (win !== active) finishInteractions();
    win.minimized = false;
    stack.splice(stack.indexOf(win), 1);
    stack.push(win);
    route(app.id, method);
    active = win;
    lastHomeApp = app;
    routeError.hidden = true;
    return win;
  }

  function openApp(app, method, focus = true, sourceNode) {
    const source = startMotion(sourceNode);
    const win = selectApp(app, method);
    view = 'app';
    runningSession = null;
    launcherOrigin = null;
    render();
    if (!mobile) app.task.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (focus) win.title.focus({ preventScroll: true });
    playMotion(source, win.title);
    return win;
  }

  function resumeApp(app, sourceNode) {
    cancelWorkFocus();
    const win = openApp(app, 'push', false, sourceNode);
    clearWorkFocusNotice(win);
    const { frame, instance } = win;
    if (!win.canResumeWorkFocus) {
      if (win.ready) showWorkFocusFallback(win);
      else win.title.focus({ preventScroll: true });
      return;
    }
    const startedAt = performance.timeOrigin + performance.now();
    frame.focus({ preventScroll: true });
    if (document.activeElement !== frame) {
      showWorkFocusFallback(win);
      return;
    }
    const request = ++workFocusRequest;
    const pending = { win, frame, request };
    pendingWorkFocus = pending;
    const timeout = 750;
    win.body.setAttribute('aria-busy', 'true');
    win.workFocusShield.hidden = false;
    win.workFocusStatus.textContent = 'Returning to your work…';
    pending.timer = setTimeout(() => finishWorkFocus(pending, 'unconfirmed'), timeout);
    frame.contentWindow.postMessage({
      type: 'studio:resume-work-focus', id: app.id, instance, request, startedAt,
      deadline: Date.now() + timeout,
    }, origin);
  }

  function cancelWorkFocus() {
    if (!pendingWorkFocus) return;
    clearTimeout(pendingWorkFocus.timer);
    const { win } = pendingWorkFocus;
    win.body.removeAttribute('aria-busy');
    win.workFocusShield.hidden = true;
    win.workFocusStatus.textContent = '';
    pendingWorkFocus = null;
  }

  function finishWorkFocus(pending, outcome) {
    if (pendingWorkFocus !== pending) return;
    cancelWorkFocus();
    const { win, frame } = pending;
    if (outcome === 'restored' || win !== active || win.app.win !== win || win.frame !== frame ||
        view !== 'app' || showingRunning() || !document.hasFocus() || document.activeElement !== frame) return;
    win.workFocusStatus.textContent = outcome === 'unconfirmed'
      ? 'Could not confirm the edit location. Press Tab or click to continue.'
      : 'Could not restore the edit location. Press Tab or click to continue.';
    win.workFocusNoticeTimer = setTimeout(() => clearWorkFocusNotice(win), 5000);
  }

  function clearWorkFocusNotice(win) {
    if (win?.workFocusNoticeTimer === undefined) return;
    clearTimeout(win.workFocusNoticeTimer);
    win.workFocusNoticeTimer = undefined;
    win.workFocusStatus.textContent = '';
  }

  function showWorkFocusFallback(win) {
    win.title.focus({ preventScroll: true });
    if (document.activeElement === win.title) {
      win.workFocusStatus.textContent = 'Window title focused; Tab to enter the work area.';
    }
  }

  function removeWindow(win) {
    if (pendingWorkFocus?.win === win) cancelWorkFocus();
    clearWorkFocusNotice(win);
    publish(win, false, false);
    clearTimeout(win.timer);
    win.node.remove();
    stack.splice(stack.indexOf(win), 1);
    win.app.win = null;
    updateShelfTask(win.app);
  }

  function removeFromForeground(win, close) {
    finishInteractions();
    if (close) removeWindow(win);
    else win.minimized = true;
    const next = stack.findLast((item) => item !== win && !item.minimized);
    if (next) {
      openApp(next.app, 'replace', close);
    } else {
      showLauncher({ method: 'replace', entry: close ? win.app.entry : undefined });
    }
    if (!close) win.app.task.focus();
  }

  function browseRunning(delta) {
    const { cursor, order } = runningSession;
    if (!cursor) return;
    const next = order[order.indexOf(cursor) + delta];
    if (!next) return;
    runningSession.cursor = next;
    render();
    focusRunning();
  }

  function closeRunningStudy() {
    const { cursor, order } = runningSession;
    const index = order.indexOf(cursor);
    removeWindow(cursor);
    order.splice(index, 1);
    runningSession.cursor = order[Math.min(index, order.length - 1)] ?? null;
    if (cursor === active) {
      const next = stack.findLast((item) => !item.minimized);
      if (next) selectApp(next.app, 'replace');
      else {
        active = null;
        lastHomeApp = null;
        if (view === 'app') view = 'home';
        route(null, 'replace');
      }
    }
    render();
    focusRunning();
  }

  function button(label, className, handler) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = className;
    node.textContent = label;
    node.addEventListener('click', handler);
    return node;
  }

  function labelControl(node, label, icon) {
    node.title = label;
    node.setAttribute('aria-label', label);
    node.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${icons[icon]}"/></svg>`;
  }

  function glyph(path, appId) {
    const node = document.createElement('span');
    node.className = 'app-icon';
    node.setAttribute('aria-hidden', 'true');
    if (appId && !path) {
      node.innerHTML = `<svg class="object-mark" aria-hidden="true" viewBox="0 0 64 64">${customMarks[appId]}</svg>`;
    } else {
      node.innerHTML = `<svg viewBox="0 0 20 20"><path d="${path}"/></svg>`;
      if (appId) node.insertAdjacentHTML('beforeend', studioObjectMark(appId));
    }
    return node;
  }

  function mobileControl(label, icon, handler) {
    const control = button('', 'mobile-button mobile-only', handler);
    control.setAttribute('aria-label', label);
    control.title = label;
    control.append(glyph(mobileIcons[icon]));
    return control;
  }

  function updateShelfTask(app) {
    const pinned = pins.has(app.id);
    app.entry.toggleAttribute('data-pinned', pinned);
    if (!pinned && !app.win) {
      app.task?.remove();
      app.task = null;
    } else {
      if (!app.task) {
        const task = button(app.name, 'task', () => resumeApp(app, task));
        task.dataset.app = app.id;
        task.title = app.name;
        task.prepend(glyph(glyphs[app.id], app.id));
        bindShelfContext(task, app);
        app.task = task;
      }
      const task = app.task;
      if (!task.isConnected || task.hasAttribute('data-pinned') !== pinned) {
        task.toggleAttribute('data-pinned', pinned);
        if (pinned) running.insertBefore(task, shelfDivider);
        else running.append(task);
      }
      task.toggleAttribute('data-running', Boolean(app.win));
    }
    shelfDivider.hidden = !(shelfDivider.previousElementSibling && shelfDivider.nextElementSibling);
  }

  function bindShelfContext(trigger, app) {
    trigger.addEventListener('contextmenu', (event) => {
      if (mobile) return;
      event.preventDefault();
      openShelfMenu(app, trigger, event.button === 2 ? event : null);
    });
    trigger.addEventListener('keydown', (event) => {
      if (mobile || event.key !== 'F10' || !event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      openShelfMenu(app, trigger);
    });
  }

  function openShelfMenu(app, trigger, pointer) {
    dismissShelfMenu(false);
    shelfContext = { app, trigger };
    const verb = pins.has(app.id) ? 'Unpin' : 'Pin';
    shelfMenu.setAttribute('aria-label', `Shelf options for ${app.name}`);
    shelfPin.textContent = `${verb} ${app.name}`;
    if (trigger === studyOptions) trigger.setAttribute('aria-expanded', 'true');
    shelfMenu.hidden = false;
    const rect = trigger.getBoundingClientRect();
    const x = pointer?.clientX ?? rect.left;
    const y = pointer?.clientY ?? rect.bottom;
    shelfMenu.style.left = `${clamp(x, 4, window.innerWidth - shelfMenu.offsetWidth - 4)}px`;
    shelfMenu.style.top = `${clamp(y, 4, window.innerHeight - shelfMenu.offsetHeight - 4)}px`;
    shelfPin.focus({ preventScroll: true });
  }

  function dismissShelfMenu(restoreFocus) {
    if (!shelfContext) return;
    const { trigger } = shelfContext;
    shelfContext = null;
    if (trigger === studyOptions) trigger.setAttribute('aria-expanded', 'false');
    shelfMenu.hidden = true;
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function cancelMotion() {

    motion?.cancel();
    motion = null;
  }

  function startMotion(node) {
    cancelMotion();
    if (!mobile || reducedMotion.matches) return;
    const mark = node?.querySelector('.object-mark');
    const rect = mark?.getBoundingClientRect();
    if (rect?.width && rect.bottom > 0 && rect.top < window.innerHeight) return rect;
  }

  function playMotion(source, node) {
    if (!source || !node) return;
    const icon = node.querySelector('.object-mark');
    const end = icon.getBoundingClientRect();
    if (!end.width || end.bottom > window.innerHeight || end.top < 0) return;
    const x = clamp((source.x + source.width / 2 - end.x - end.width / 2) * .18, -13, 13);
    const y = clamp((source.y + source.height / 2 - end.y - end.height / 2) * .18, -13, 13);
    motion = icon.animate([
      { translate: `${x}px ${y}px`, opacity: .55 },
      { translate: '0 0', opacity: 1 },
    ], { duration: 145, easing: 'cubic-bezier(.2,.8,.25,1)' });
  }

  function parkWindow(win) {
    if (win.node.hasAttribute('data-parked')) return;
    win.parkWidth = win.frame.clientWidth;
    win.parkHeight = win.frame.clientHeight;
    win.node.style.setProperty('--park-width', `${win.parkWidth}px`);
    win.node.style.setProperty('--park-height', `${win.parkHeight}px`);
    win.node.dataset.parked = '';
  }

  function setPreviewGeometry(node, rect) {
    node.style.setProperty('--preview-x', `${rect.x}px`);
    node.style.setProperty('--preview-y', `${rect.y}px`);
    node.style.setProperty('--preview-scale', rect.scale);
  }

  function projectRunning() {
    const { cursor, order } = runningSession;
    const index = order.indexOf(cursor);
    noRunning.hidden = Boolean(cursor);
    resumeStudy.hidden = runningRail.hidden = !cursor;
    resumeStudy.toggleAttribute('data-browsable', order.length > 1);
    const result = new Map();
    if (!cursor) return result;
    const { app } = cursor;
    if (resumeStudy.dataset.app !== app.id) {
      resumeStudy.dataset.app = app.id;
      previewName.replaceChildren(glyph(glyphs[app.id], app.id), document.createTextNode(app.name));
      const resumeLabel = `Resume ${app.name}`;
      resumeStudy.setAttribute('aria-label', resumeLabel);
      resumeStudy.title = resumeLabel;
      closeStudy.setAttribute('aria-label', `Close ${app.name}`);
      closeStudy.title = `Close ${app.name}`;
    }
    previewStatus.hidden = cursor.ready;
    if (cursor.ready) resumeStudy.removeAttribute('aria-describedby');
    else {
      resumeStudy.setAttribute('aria-describedby', previewStatus.id);
      previewStatus.textContent = cursor.message.textContent;
    }
    const position = `${index + 1} / ${order.length}`;
    if (runningPosition.textContent !== position) runningPosition.textContent = position;
    const selection = `${app.name}, ${index + 1} of ${order.length}`;
    if (runningSelection.textContent !== selection) runningSelection.textContent = selection;
    previousStudy.disabled = index === 0;
    nextStudy.disabled = index === order.length - 1;
    const w = previewStage.clientWidth;
    const h = previewStage.clientHeight;
    const stageTop = previewStage.offsetTop;
    const labelSpace = Math.ceil(previewName.getBoundingClientRect().height) + 8;
    const available = Math.max(44, h - labelSpace - 6);
    const wide = w > h * 1.5;
    const scaleToFit = (win) => Math.min(1, w * (wide ? .68 : .815) / Math.max(1, win.parkWidth),
      available / Math.max(1, win.parkHeight));
    const scale = scaleToFit(cursor);
    const cardWidth = cursor.parkWidth * scale || w * .815;
    const cardHeight = cursor.parkHeight * scale || available;
    const x = (w - cardWidth) / 2;
    const y = labelSpace + (available - cardHeight) / 2;
    resumeStudy.style.left = `${x}px`;
    resumeStudy.style.top = `${y}px`;
    resumeStudy.style.width = `${cardWidth}px`;
    resumeStudy.style.height = `${cardHeight}px`;
    if (cursor.ready && cursor.parkWidth && cursor.parkHeight) {
      result.set(cursor, { x, y: stageTop + y, scale });
    }
    const exposed = Math.min(x - 10, 108);
    if (exposed < 12 || available < 128) return result;
    for (const side of [-1, 1]) {
      const neighbor = order[index + side];
      if (!neighbor?.ready || !neighbor.parkWidth || !neighbor.parkHeight) continue;
      const scale = scaleToFit(neighbor) * .92;
      const peek = Math.min(exposed, neighbor.parkWidth * scale * .4);
      if (peek < 8) continue;
      result.set(neighbor, {
        x: side < 0 ? peek - neighbor.parkWidth * scale : w - peek,
        y: stageTop + labelSpace + (available - neighbor.parkHeight * scale) / 2,
        scale,
      });
    }
    return result;
  }

  function createWindow(app) {
    const node = document.createElement('section');
    node.className = 'window';
    node.setAttribute('aria-labelledby', `title-${app.id}`);
    const bar = document.createElement('div');
    bar.className = 'titlebar';
    const title = document.createElement('h2');
    title.id = `title-${app.id}`;
    const titleText = document.createElement('span');
    titleText.className = 'title-text';
    titleText.textContent = app.name;
    title.append(glyph(glyphs[app.id], app.id), titleText);
    const controls = document.createElement('div');
    controls.className = 'window-controls';
    const body = document.createElement('div');
    body.className = 'window-body';
    const workFocusShield = document.createElement('div');
    workFocusShield.className = 'work-focus-shield';
    workFocusShield.setAttribute('aria-hidden', 'true');
    workFocusShield.hidden = true;
    workFocusShield.addEventListener('pointerdown', (event) => event.preventDefault());
    const workFocusStatus = document.createElement('p');
    workFocusStatus.className = 'work-focus-status';
    workFocusStatus.setAttribute('role', 'status');
    title.addEventListener('blur', () => {
      if (pendingWorkFocus?.win !== win) workFocusStatus.textContent = '';
    });
    const waiting = document.createElement('div');
    waiting.className = 'window-status';
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    const retry = button('Retry', 'retry', () => {
      title.focus({ preventScroll: true });
      mountFrame(win);
      render();
    });
    const recover = button('Open Launcher', 'recover', () => revealLauncher());
    const actions = document.createElement('div');
    actions.append(retry, recover);
    waiting.append(message, actions);
    const shield = document.createElement('div');
    shield.className = 'window-shield';
    shield.setAttribute('aria-hidden', 'true');
    shield.addEventListener('click', () => openApp(app, 'push'));

    const offset = (stack.length % 5) * 24;
    const win = {
      app, node, title, bar, controls, body, waiting, message, actions, shield, recover,
      workFocusShield, workFocusStatus,
      minimized: false, maximized: false,
      geometry: { x: 24 + offset, y: 18 + offset, w: 1100, h: 680 },
    };
    for (const [label, icon, handler] of [
      ['Move window', 'move', (event) => startMode(win, event.currentTarget, 'move')],
      ['Resize window', 'resize', (event) => startMode(win, event.currentTarget, 'resize')],
      ['Minimize window', 'minimize', () => removeFromForeground(win, false)],
      ['Maximize window', 'maximize', () => toggleMax(win)],
      ['Close window', 'close', () => removeFromForeground(win, true)],
    ]) {
      const control = button('', `window-control ${icon}`, handler);
      labelControl(control, label, icon);
      controls.append(control);
    }
    win.maxButton = controls.querySelector('.maximize');
    win.closeButton = controls.querySelector('.close');
    const home = mobileControl('Studio Home', 'home', () => revealLauncher());
    home.setAttribute('aria-controls', 'mobile-home');
    const homeLabel = document.createElement('span');
    homeLabel.className = 'home-label';
    homeLabel.textContent = 'Home';
    home.append(homeLabel);
    const showRunning = mobileControl('Running studies', 'running', revealRunning);
    showRunning.setAttribute('aria-controls', 'mobile-running');
    bar.append(home, title, showRunning, controls);
    bar.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button')) return;
      beginGesture(event, win, 'move');
    });
    bar.addEventListener('dblclick', (event) => {
      if (!event.target.closest('button') && !compact) toggleMax(win);
    });
    body.append(waiting, shield, workFocusShield);
    node.append(bar, body, workFocusStatus);
    for (const edge of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const handle = document.createElement('div');
      handle.className = `size-handle ${edge}`;
      handle.setAttribute('aria-hidden', 'true');
      handle.addEventListener('pointerdown', (event) => beginGesture(event, win, edge));
      node.append(handle);
    }
    app.win = win;
    stack.push(win);
    if (!app.task) updateShelfTask(app);
    mountFrame(win);
    surface.append(node);
    return win;
  }

  function mountFrame(win) {
    clearTimeout(win.timer);
    win.ready = false;
    win.sent = undefined;
    if (pendingWorkFocus?.win === win) cancelWorkFocus();
    clearWorkFocusNotice(win);
    win.workFocusStatus.textContent = '';
    win.canResumeWorkFocus = false;
    win.instance = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, '0')).join('');
    const frame = document.createElement('iframe');
    frame.title = `${win.app.name} work area`;
    frame.inert = true;
    frame.tabIndex = -1;
    const src = new URL(win.app.entryPath, location.href);
    src.searchParams.set('studio', '1');
    src.searchParams.set('instance', win.instance);
    frame.src = src.href;
    if (win.frame) win.frame.replaceWith(frame);
    else win.body.prepend(frame);
    win.frame = frame;
    win.message.textContent = `Opening ${win.app.name}…`;
    win.actions.hidden = true;
    win.timer = setTimeout(() => {
      win.message.textContent = `${win.app.name} did not start in a Studio window.`;
      win.actions.hidden = false;
      if (runningSession?.cursor === win) render();
    }, 2500);
  }

  function publish(win, foreground, visible) {
    const state = `${foreground}:${visible}`;
    if (!win.ready || win.sent === state) return;
    win.sent = state;
    win.frame.contentWindow.postMessage({
      type: 'studio:state', id: win.app.id, instance: win.instance, active: foreground, visible,
    }, origin);
  }


  window.addEventListener('message', ({ data, source, origin: sender }) => {
    if ((!file && sender !== origin) ||
        (data?.type !== 'studio:ready' && data?.type !== 'studio:work-focus-resumed')) return;
    const win = apps.get(data.id)?.win;
    if (!win || source !== win.frame.contentWindow || data.instance !== win.instance) return;
    if (data.type === 'studio:work-focus-resumed') {
      const pending = pendingWorkFocus;
      if (pending?.win === win && pending.frame === win.frame && data.request === pending.request &&
          typeof data.restored === 'boolean' &&
          (data.cancelled === undefined || data.cancelled === true && !data.restored)) {
        if (data.cancelled) cancelWorkFocus();
        else finishWorkFocus(pending, data.restored ? 'restored' : 'unavailable');
      }
      return;
    }
    if (win.ready) return;
    clearTimeout(win.timer);
    win.canResumeWorkFocus = data.resumeWorkFocus === true;
    if (!showingRunning() && win.waiting.contains(document.activeElement)) win.title.focus({ preventScroll: true });
    win.ready = true;
    render();
  });

  function render() {
    const list = showingRunning();
    const launcherVisible = browsing();
    const foreground = launcherVisible || list ? null : active;
    if (pendingWorkFocus && pendingWorkFocus.win !== foreground) cancelWorkFocus();
    desktop.toggleAttribute('data-running-preview', list);
    switcher.hidden = !list;
    deskBar.inert = list;
    if (list) for (const win of stack) parkWindow(win);
    const projections = list ? projectRunning() : null;
    for (let i = 0; i < stack.length; i++) {
      const win = stack[i];
      const front = win === foreground;
      if (!front) clearWorkFocusNotice(win);
      const projection = projections?.get(win);
      const visible = !list && view !== 'desk' && !win.minimized &&
        (!compact || front || (!mobile && !launcherVisible && win === active));
      if (!visible) parkWindow(win);
      win.node.toggleAttribute('data-parked', !visible);
      win.node.inert = !visible || list;
      win.node.style.zIndex = projection && win === runningSession.cursor ? stack.length + 1 : i + 1;
      win.node.toggleAttribute('data-preview', Boolean(projection));
      if (projection) setPreviewGeometry(win.node, projection);
      win.node.toggleAttribute('data-active', front);
      win.title.tabIndex = front ? 0 : -1;
      win.controls.inert = !front;
      win.frame.inert = !front || !win.ready;
      win.frame.tabIndex = front && win.ready ? 0 : -1;
      win.frame.classList.toggle('ready', win.ready);
      win.waiting.hidden = win.ready;
      win.waiting.inert = !front;
      const recoveryLabel = mobile ? 'Studio Home' : 'Open Launcher';
      if (win.recover.textContent !== recoveryLabel) win.recover.textContent = recoveryLabel;
      const closeLabel = mobile ? `Close ${win.app.name}` : 'Close window';
      if (win.closeButton.title !== closeLabel) {
        win.closeButton.title = closeLabel;
        win.closeButton.setAttribute('aria-label', closeLabel);
      }
      win.shield.hidden = front || list;
      if (!front) publish(win, false, visible || Boolean(projection));
      if (visible) drawGeometry(win);
    }
    for (const { entry, task, win } of apps.values()) {
      if (entry.toggleAttribute('data-running', win !== null)) {
        entry.setAttribute('aria-describedby', 'study-running-description');
      } else {
        entry.removeAttribute('aria-describedby');
      }
      if (!task) continue;
      task.setAttribute('aria-pressed', String(win !== null && win === foreground));
      task.toggleAttribute('data-running', win !== null);
      task.toggleAttribute('data-minimized', Boolean(win?.minimized));
    }
    if (foreground) publish(foreground, true, true);
    if (list) dismissShelfMenu(false);
    const homeVisible = mobile && view === 'home';
    const wasHomeVisible = mobile && !home.hidden;
    const wasSearchVisible = mobile && !directory.hidden && !mobileNav.hidden;
    if (wasHomeVisible) homeTop = homeScroll.scrollTop;
    if (wasSearchVisible) searchTop = searchScroller().scrollTop;
    if (homeVisible) {
      if (routeError.parentElement !== homeRouteStatus) homeRouteStatus.append(routeError);
      homeLayout.updateRunning();
    } else if (routeError.parentElement !== directory) directory.insertBefore(routeError, deck);
    home.hidden = !homeVisible;
    const directoryVisible = launcherVisible && !homeVisible;
    directory.hidden = !directoryVisible;
    mobileNav.hidden = !mobile || !launcherVisible;
    home.inert = list;
    directory.inert = list;
    mobileNav.inert = list || homeLayout.editing();
    searchButton.hidden = !homeVisible;
    searchHome.hidden = homeVisible;
    launcher.setAttribute('aria-expanded', String(launcherVisible));
    if (homeVisible && !wasHomeVisible) homeScroll.scrollTop = homeTop;
    if (mobile && directoryVisible && !wasSearchVisible) searchScroller().scrollTop = searchTop;
  }

  function toggleMax(win) {
    if (compact) return;
    finishInteractions();
    win.maximized = !win.maximized;
    labelControl(win.maxButton, win.maximized ? 'Restore window size' : 'Maximize window',
      win.maximized ? 'restore' : 'maximize');
    drawGeometry(win);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(value, max));
  }

  function fit({ x, y, w, h }) {
    w = clamp(w, minWidth, width - 2 * margin);
    h = clamp(h, minHeight, height - 2 * margin);
    return { x: clamp(x, margin, width - margin - w), y: clamp(y, margin, height - margin - h), w, h };
  }

  function drawGeometry(win) {
    const full = compact || win.maximized;
    win.node.toggleAttribute('data-full', full);
    if (full) return;
    const { x, y, w, h } = fit(win.geometry);
    win.node.style.left = `${x}px`;
    win.node.style.top = `${y}px`;
    win.node.style.width = `${w}px`;
    win.node.style.height = `${h}px`;
  }

  function adjusted(base, edge, dx, dy) {
    if (edge === 'move') return fit({ ...base, x: base.x + dx, y: base.y + dy });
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

  function beginGesture(event, win, edge) {
    if (compact || !event.isPrimary || event.button !== 0) return;
    if (win !== active || view !== 'app' || showingRunning()) openApp(win.app, 'push');
    else win.title.focus({ preventScroll: true });
    if (win.maximized) return;
    event.preventDefault();
    finishInteractions();
    const target = event.currentTarget;
    const pointer = event.pointerId;
    const { clientX, clientY } = event;
    const before = win.geometry;
    const base = fit(before);
    const controller = new AbortController();
    const options = { signal: controller.signal };
    function finish(cancel) {
      gesture = null;
      controller.abort();
      if (target.hasPointerCapture(pointer)) target.releasePointerCapture(pointer);
      if (cancel) win.geometry = before;
      drawGeometry(win);
    }
    gesture = finish;
    target.setPointerCapture(pointer);
    target.addEventListener('pointermove', (move) => {
      if (move.pointerId !== pointer) return;
      const dx = move.clientX - clientX;
      const dy = move.clientY - clientY;
      win.geometry = dx || dy ? adjusted(base, edge, dx, dy) : before;
      drawGeometry(win);
    }, options);
    target.addEventListener('pointerup', (up) => { if (up.pointerId === pointer) finish(false); }, options);
    for (const type of ['pointercancel', 'lostpointercapture']) {
      target.addEventListener(type, (end) => { if (end.pointerId === pointer) finish(true); }, options);
    }
  }

  function startMode(win, trigger, kind) {
    if (compact) return;
    if (mode?.trigger === trigger) {
      mode.finish(false, true);
      return;
    }
    finishInteractions();
    const before = win.geometry;
    const panel = document.createElement('div');
    panel.className = 'adjust-panel';
    panel.setAttribute('role', 'group');
    const label = `${kind === 'move' ? 'Move' : 'Resize'} window`;
    panel.setAttribute('aria-label', label);
    panel.tabIndex = -1;
    const caption = document.createElement('span');
    caption.textContent = label;
    const hint = document.createElement('small');
    hint.textContent = 'Arrow keys · Enter to apply · Esc to cancel';
    panel.append(caption, hint);
    function step(key, precise) {
      const [x, y] = moves[key];
      const pixels = precise ? 1 : 16;
      win.geometry = adjusted(fit(win.geometry), kind === 'move' ? 'move' : 'se', x * pixels, y * pixels);
      drawGeometry(win);
    }
    for (const [key, symbol, direction] of [
      ['ArrowLeft', '←', 'Left'], ['ArrowUp', '↑', 'Up'],
      ['ArrowDown', '↓', 'Down'], ['ArrowRight', '→', 'Right'],
    ]) {
      const arrow = button(symbol, 'adjust', () => step(key, false));
      arrow.setAttribute('aria-label', direction);
      panel.append(arrow);
    }
    panel.append(button('Cancel', 'adjust', () => finish(true, true)),
      button('Done', 'adjust', () => finish(false, true)));
    function finish(cancel, refocus) {
      mode = null;
      if (cancel) win.geometry = before;
      panel.remove();
      drawGeometry(win);
      if (refocus) trigger.focus({ preventScroll: true });

    }
    mode = { trigger, finish };
    panel.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key in moves) step(event.key, event.shiftKey);
      else if (event.key === 'Escape') finish(true, true);
      else if (event.key === 'Enter') {
        if (event.target !== panel) return;
        finish(false, true);
      } else return;
      event.preventDefault();
    });
    panel.addEventListener('focusout', (event) => {
      if (mode?.trigger === trigger && !panel.contains(event.relatedTarget)) finish(false, false);
    });
    win.bar.after(panel);
    panel.focus({ preventScroll: true });
  }

  function finishInteractions() {
    if (gesture) gesture(true);
    if (mode) mode.finish(true, false);
  }

  function measure() {
    cancelMotion();
    const nextWidth = desktop.clientWidth;
    const nextMobile = nextWidth < mobileWidth || (coarse.matches && Math.min(screen.width, screen.height) <= 500);
    const switchingShell = mobile !== undefined && mobile !== nextMobile;
    const focused = document.activeElement;
    const leavingEdit = switchingShell && homeLayout.editing();
    const homeFocus = leavingEdit ? homeLayout.end(false, false) : focused?.dataset.homeApp;
    if (leavingEdit && !nextMobile && active) view = 'app';
    const hostFocused = focused?.matches('body') || (focused !== null && !surface.contains(focused));
    const geometryFocused = mode || (active?.controls.contains(focused) &&
      focused.matches('.move, .resize, .maximize, .minimize'));
    if (switchingShell && mobile && !home.hidden) homeTop = homeScroll.scrollTop;
    if (switchingShell && mobile && !directory.hidden) searchTop = searchScroller().scrollTop;
    const categoryFocused = focused === mobileCategory || focused === mobileFilterLabel || filters.includes(focused);
    if (nextMobile && view === 'desk') view = 'home';
    if (switchingShell && nextMobile && !showingRunning() && view === 'home' &&
      (focused === search || categoryFocused)) view = 'search';
    mobile = nextMobile;
    document.documentElement.dataset.shell = mobile ? 'mobile' : 'desktop';
    const nextHeight = desktop.clientHeight;
    const resized = nextWidth !== width || nextHeight !== height;
    width = nextWidth;
    height = nextHeight;
    const small = mobile || height < minHeight + 2 * margin;
    const losingGeometryFocus = (resized && mode) || (small && !compact && geometryFocused);
    if (switchingShell || resized) finishInteractions();
    if (resized && runningSession?.swipe) {
      runningSession.swipe = null;
      runningSession.suppressResumeClick = true;
    }
    compact = small;
    desktop.toggleAttribute('data-compact', compact);
    if (switchingShell) {
      dismissShelfMenu(false);
      filterApps();
    }
    render();
    if (switchingShell && showingRunning()) {
      if (!switcher.contains(focused)) focusRunning();
      return;
    }
    if (switchingShell && browsing() && categoryFocused) {
      if (mobile) {
        mobileFilter.open = true;
        mobileCategory.focus({ preventScroll: true });
      } else filter.focus({ preventScroll: true });
    }
    else if (switchingShell && browsing() && (!focused?.getClientRects().length || focused.matches('body'))) {
      if (mobile && view === 'search') runningButton.focus({ preventScroll: true });
      else focusLauncher(apps.get(homeFocus)?.entry);
    }
    else if (active && (losingGeometryFocus || (switchingShell &&
      (hostFocused || focused?.closest('.mobile-only'))))) active.title.focus({ preventScroll: true });
  }

  function resizeVisualViewport() {
    cancelMotion();
    const viewport = window.visualViewport;
    const clipped = viewport.scale === 1 && viewport.height < window.innerHeight;
    document.documentElement.style.setProperty('--visible-height', clipped ? `${viewport.height}px` : '');
  }

  launcher.addEventListener('pointerdown', () => {
    if (!browsing()) launcherPointerOrigin = document.activeElement;
  });
  launcher.addEventListener('click', (event) => {
    if (browsing()) dismissDesktopLauncher();
    else revealLauncher(undefined, event.detail ? launcherPointerOrigin ?? launcher : launcher);
    launcherPointerOrigin = null;
  });
  searchButton.addEventListener('click', revealSearch);
  searchHome.addEventListener('click', dismissSearch);
  runningButton.addEventListener('click', revealRunning);
  doneRunning.addEventListener('click', dismissRunning);
  resumeStudy.addEventListener('click', (event) => {
    if (event.detail && runningSession.suppressResumeClick) {
      runningSession.suppressResumeClick = false;
      return;
    }
    resumeApp(runningSession.cursor.app, resumeStudy);
  });
  resumeStudy.addEventListener('pointerdown', (event) => {
    runningSession.suppressResumeClick = false;
    const { pointerId, pointerType, clientX, clientY, isPrimary } = event;
    if (pointerType !== 'touch' || !isPrimary || runningSession.order.length < 2 ||
      innerWidth < 260 || clientX < 24 || clientX > innerWidth - 24 ||
      (window.visualViewport?.scale ?? 1) !== 1) return;
    runningSession.swipe = { pointerId, clientX, clientY };
  });
  resumeStudy.addEventListener('pointerup', (event) => {
    const swipe = runningSession?.swipe;
    if (swipe?.pointerId !== event.pointerId) return;
    runningSession.swipe = null;
    const dx = event.clientX - swipe.clientX;
    const dy = event.clientY - swipe.clientY;
    if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    runningSession.suppressResumeClick = true;
    if (Math.abs(dx) >= 40) browseRunning(dx < 0 ? 1 : -1);
  });
  resumeStudy.addEventListener('pointercancel', (event) => {
    if (runningSession?.swipe?.pointerId === event.pointerId) runningSession.swipe = null;
  });
  resumeStudy.addEventListener('wheel', (event) => {
    if (runningSession.order.length < 2 || event.ctrlKey || event.altKey || event.metaKey ||
      (window.visualViewport?.scale ?? 1) !== 1) return;
    const { deltaMode, deltaX, deltaY, timeStamp } = event;
    if (Math.abs(deltaX) <= Math.abs(deltaY)) return;
    event.preventDefault();
    let wheel = runningSession.wheel;
    if (!wheel || timeStamp - wheel.last > 180) {
      wheel = runningSession.wheel = { distance: 0, stepped: false };
    }
    wheel.last = timeStamp;
    if (wheel.stepped) return;
    wheel.distance += deltaX * (deltaMode === 1 ? 16 : deltaMode === 2 ? previewStage.clientWidth : 1);
    if (Math.abs(wheel.distance) < 28) return;
    wheel.stepped = true;
    browseRunning(Math.sign(wheel.distance));
  }, { passive: false });
  previousStudy.addEventListener('click', () => browseRunning(-1));
  nextStudy.addEventListener('click', () => browseRunning(1));
  closeStudy.addEventListener('click', closeRunningStudy);
  switcher.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      browseRunning(event.key === 'ArrowLeft' ? -1 : 1);
      event.preventDefault();
    } else if (event.key === 'Tab') {
      const stops = switcher.querySelectorAll('button:not([disabled])');
      const available = [...stops].filter((node) => !node.closest('[hidden]'));
      const index = available.indexOf(document.activeElement);
      const offset = event.shiftKey ? -1 : 1;
      const next = index < 0 && event.shiftKey ? available.at(-1)
        : available[(index + offset + available.length) % available.length];
      next.focus();
      event.preventDefault();
    }
  });
  studyOptions.addEventListener('click', () => openShelfMenu(candidate, studyOptions));
  shelfPin.addEventListener('click', () => {
    const { app, trigger } = shelfContext;
    const adjacent = trigger.nextElementSibling === shelfDivider
      ? shelfDivider.nextElementSibling : trigger.nextElementSibling;
    const prior = trigger.previousElementSibling === shelfDivider
      ? shelfDivider.previousElementSibling : trigger.previousElementSibling;
    if (!pins.delete(app.id)) pins.add(app.id);
    updateShelfTask(app);
    dismissShelfMenu(false);
    (trigger.isConnected ? trigger : adjacent ?? prior ?? launcher).focus();
  });
  document.addEventListener('pointerdown', (event) => {
    if (pendingWorkFocus && event.target !== pendingWorkFocus.win.workFocusShield) cancelWorkFocus();
    clearWorkFocusNotice(active);
  }, true);
  document.addEventListener('keydown', () => {
    cancelWorkFocus();
    clearWorkFocusNotice(active);
  }, true);
  document.addEventListener('focusin', (event) => {
    if (pendingWorkFocus && event.target !== pendingWorkFocus.frame) cancelWorkFocus();
    if (event.target !== active?.frame) clearWorkFocusNotice(active);
  });
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' && !event.isPrimary && runningSession?.swipe) {
      runningSession.swipe = null;
      runningSession.suppressResumeClick = true;
    }
    if (shelfContext && !shelfMenu.contains(event.target)) dismissShelfMenu(false);
  });
  shelfMenu.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' && event.key !== 'Tab') return;
    dismissShelfMenu(true);
    event.preventDefault();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (homeLayout.editing()) homeLayout.end(false);
    else if (showingRunning()) dismissRunning();
    else if (mobile && view === 'search') dismissSearch();
    else if (mobile && view === 'home' && active) openApp(active.app);
    else if (!mobile && browsing()) dismissDesktopLauncher();
    else if (mobile && view === 'app') revealLauncher();
    else return;
    event.preventDefault();
  });
  window.addEventListener('popstate', () => {
    if (!homeLayout.handleHistory()) applyRoute();
  });
  window.addEventListener('resize', measure);
  screen.orientation?.addEventListener('change', measure);
  coarse.addEventListener('change', measure);
  reducedMotion.addEventListener('change', cancelMotion);
  window.visualViewport?.addEventListener('resize', resizeVisualViewport);
  if (window.visualViewport) resizeVisualViewport();
  filterApps();
  measure();
  if (!mobile || location.hash) applyRoute();
  new ResizeObserver(measure).observe(desktop);
})();
