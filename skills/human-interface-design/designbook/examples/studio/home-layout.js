function studioHomeLayout({ apps, icon, open, showEdit }) {
  const storageKey = 'interface-studio/home-layout-v1';
  const home = document.querySelector('#mobile-home');
  const scroll = document.querySelector('#mobile-home-scroll');
  const grid = document.querySelector('#home-grid');
  const dock = document.querySelector('#home-dock');
  const editButton = document.querySelector('#edit-home');
  const actions = document.querySelector('#home-edit-actions');
  const hint = document.querySelector('#home-edit-hint');
  const status = document.querySelector('#home-announcement');
  const dockCapacity = 4;
  const dockDefaults = ['file-bay', 'monitor-mix', 'cell-book', 'beat-grid'];
  const dockSpot = emptySpot('dock', 'Add to Dock');
  const gridSpot = emptySpot('grid', 'Move to Home grid');
  const tiles = new Map();
  let saved = readLayout();
  let dirty = false;
  let draft = null;
  let picked = null;
  let lastApp = null;
  let pointer = null;
  let suppressedClick = null;
  let editHash = '';
  let exitingHistory = false;

  function readLayout() {
    try {
      const layout = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(layout?.grid) && Array.isArray(layout.dock)) {
        return reconcileLayout(layout);
      }
    } catch { /* File origins may not expose storage. */ }
    return reconcileLayout({ grid: [], dock: dockDefaults });
  }

  function reconcileLayout(layout) {
    const remaining = new Set(apps.keys());
    const dock = [];
    for (const id of layout.dock) {
      if (dock.length === dockCapacity) break;
      if (remaining.delete(id)) dock.push(id);
    }
    const grid = layout.grid.filter((id) => remaining.delete(id));
    for (const id of remaining) grid.push(id);

    return { grid, dock };
  }

  for (const [id, app] of apps) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'home-tile';
    tile.dataset.homeApp = id;
    tile.dataset.app = id;
    tile.title = app.name;
    const label = document.createElement('span');
    label.className = 'home-tile-label';
    label.textContent = app.name;
    tile.append(icon(id), label);
    tiles.set(id, tile);
  }

  function emptySpot(region, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'home-tile';
    button.dataset.emptyRegion = region;
    button.textContent = label;
    return button;
  }

  function renderSpots(layout) {
    if (draft && layout.dock.length) grid.append(gridSpot);
    else gridSpot.remove();
    if (draft && layout.grid.length && layout.dock.length < dockCapacity) dock.append(dockSpot);
    else dockSpot.remove();
    dock.hidden = layout.dock.length === 0 && !draft;
  }

  function renderLayout(layout) {
    grid.replaceChildren(...layout.grid.map((id) => tiles.get(id)));
    dock.replaceChildren(...layout.dock.map((id) => tiles.get(id)));
    renderSpots(layout);
  }
  renderLayout(saved);

  function focusTile(id) {
    const tile = tiles.get(id);
    if (!tile) return false;
    if (tile.parentElement === grid) {
      const { top, bottom } = tile.getBoundingClientRect();
      const viewport = scroll.getBoundingClientRect();
      if (top < viewport.top) scroll.scrollTop += top - viewport.top - 3;
      else if (bottom > viewport.bottom) scroll.scrollTop += bottom - viewport.bottom + 3;
    }
    tile.focus({ preventScroll: true });
    return true;
  }

  function setPicked(id) {
    if (picked) tiles.get(picked).setAttribute('aria-pressed', 'false');
    picked = id;
    if (id) tiles.get(id).setAttribute('aria-pressed', 'true');
  }

  function start(id = null) {
    if (draft || exitingHistory) return false;
    history.pushState({ mobileHomeEdit: true }, '', location.href);
    editHash = location.hash;
    draft = { grid: [...saved.grid], dock: [...saved.dock] };
    renderSpots(draft);
    dirty = false;
    lastApp = id;
    home.dataset.editing = '';
    actions.hidden = hint.hidden = false;
    editButton.hidden = true;
    for (const tile of tiles.values()) tile.setAttribute('aria-pressed', 'false');
    showEdit(true);
    if (!focusTile(id)) document.querySelector('#save-home').focus({ preventScroll: true });
    status.textContent = 'Editing Home. Changes are saved only with Done.';
    return true;
  }

  function end(commit, refocus = true, rewindHistory = true) {
    if (!draft) return null;
    const current = document.activeElement?.dataset.homeApp ?? lastApp;
    let message = commit ? 'Home layout saved.' : 'Home layout restored.';
    finishPointer(true);
    setPicked(null);
    if (commit) {
      saved = draft;
      try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
      catch { message = 'Home layout saved for this session only.'; }
    } else if (dirty) {
      renderLayout(saved);
    }
    draft = null;
    renderSpots(saved);
    delete home.dataset.editing;
    for (const tile of tiles.values()) tile.removeAttribute('aria-pressed');
    actions.hidden = hint.hidden = true;
    editButton.hidden = false;
    showEdit(false);
    status.textContent = message;
    if (refocus && !focusTile(current)) editButton.focus({ preventScroll: true });
    if (rewindHistory && history.state?.mobileHomeEdit) {
      exitingHistory = true;
      history.back();
    }
    return current;
  }

  function handleHistory() {
    if (exitingHistory) {
      exitingHistory = false;
      return location.hash === editHash;
    }
    if (draft) {
      const sameRoute = location.hash === editHash;
      end(false, sameRoute, false);
      return sameRoute;
    }
    if (!history.state?.mobileHomeEdit) return false;
    return location.hash === editHash;
  }

  function place(from, to) {
    setPicked(null);
    lastApp = from;
    const source = tiles.get(from);
    if (from !== to) {
      const destination = tiles.get(to);
      const first = source.getBoundingClientRect();
      const second = destination.getBoundingClientRect();
      const sourceList = source.parentElement === dock ? draft.dock : draft.grid;
      const targetList = destination.parentElement === dock ? draft.dock : draft.grid;
      const sourceIndex = sourceList.indexOf(from);
      const targetIndex = targetList.indexOf(to);
      sourceList[sourceIndex] = to;
      targetList[targetIndex] = from;
      dirty = true;
      renderLayout(draft);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const [tile, before] of [[source, first], [destination, second]]) {
          const after = tile.getBoundingClientRect();
          const dy = Math.max(-22, Math.min(22, before.y - after.y));
          const dx = Math.max(-22, Math.min(22, before.x - after.x));
          tile.firstElementChild.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }],
            { duration: 170, easing: 'cubic-bezier(.2,.8,.25,1)' });
        }
      }
      status.textContent = `${apps.get(from).name} moved to ${targetList === draft.dock ? 'the Dock' : 'the Home grid'}.`;
    } else status.textContent = 'App put back.';
    focusTile(from);
  }

  function placeAt(from, target) {
    if (target.dataset.homeApp) {
      place(from, target.dataset.homeApp);
      return;
    }
    const region = target.dataset.emptyRegion;
    const inDock = tiles.get(from).parentElement === dock;
    if ((region === 'dock') === inDock) {
      place(from, from);
      return;
    }
    const source = inDock ? draft.dock : draft.grid;
    source.splice(source.indexOf(from), 1);
    draft[region].push(from);
    setPicked(null);
    lastApp = from;
    dirty = true;
    renderLayout(draft);
    status.textContent = `${apps.get(from).name} moved to ${region === 'dock' ? 'the Dock' : 'the Home grid'}.`;
    focusTile(from);
  }

  editButton.addEventListener('click', () => start());
  document.querySelector('#save-home').addEventListener('click', () => end(true));
  document.querySelector('#cancel-home').addEventListener('click', () => end(false));

  function tileAt(target) {
    return target?.closest('.home-tile[data-home-app]');
  }

  function spotAt(target) {
    return target?.closest('[data-home-app], [data-empty-region]');
  }

  home.addEventListener('click', (event) => {
    const tile = spotAt(event.target);
    if (!tile) return;
    if (event.detail && suppressedClick !== null) {
      suppressedClick = null;
      return;
    }
    const id = tile.dataset.homeApp;
    if (!id) {
      if (picked) placeAt(picked, tile);
      else status.textContent = 'Pick an app first.';
      return;
    }
    if (!draft) {
      open(id, tile);
    } else if (picked) {
      placeAt(picked, tile);
    } else {
      lastApp = id;
      setPicked(id);
      status.textContent = `${apps.get(id).name} picked up. Choose a new spot.`;
    }
  });
  home.addEventListener('keydown', (event) => {
    const tile = tileAt(event.target);
    if (!tile || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const [x, y] = direction;
    const inDock = tile.parentElement === dock;
    const layout = draft ?? saved;
    const list = inDock ? layout.dock : layout.grid;
    const index = list.indexOf(tile.dataset.homeApp);
    const columns = inDock ? list.length : Number(getComputedStyle(grid).getPropertyValue('--home-columns'));
    const column = index % columns;
    const next = index + y * columns + x;
    let target;
    if (x) {
      if (column + x >= 0 && column + x < columns) target = list[next];
    } else if (next < 0 && inDock) {
      const gridColumns = Number(getComputedStyle(grid).getPropertyValue('--home-columns'));
      const lastRow = Math.floor((layout.grid.length - 1) / gridColumns) * gridColumns;
      target = layout.grid[Math.min(lastRow + column, layout.grid.length - 1)];
    } else if (next >= list.length && !inDock) {
      target = layout.dock[Math.min(column, layout.dock.length - 1)];
    } else target = list[next];
    focusTile(target);
  });

  home.addEventListener('contextmenu', (event) => {
    if (tileAt(event.target)) event.preventDefault();
  });
  home.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressedClick = null;
    const tile = tileAt(event.target);
    if (!tile || pointer) return;
    const { clientX: x, clientY: y, pointerId } = event;
    pointer = { tile, pointerId, x, y, startedEditing: Boolean(draft) };
    if (!draft) {
      pointer.timer = setTimeout(() => {
        if (start(tile.dataset.homeApp)) suppressedClick = pointerId;
      }, 475);
    } else tile.setPointerCapture(pointerId);
  });

  function aim(move) {
    const target = spotAt(document.elementFromPoint(move.clientX, move.clientY));
    if (target === move.target) return;
    move.target?.removeAttribute('data-drop-target');
    move.target = target;
    if (target && target !== move.tile) target.dataset.dropTarget = '';
  }

  function scrollDrag() {
    const move = pointer;
    const { top, bottom, left, right } = scroll.getBoundingClientRect();
    const y = move.clientY;
    if (move.clientX >= left && move.clientX <= right && y >= top && y <= bottom) {
      const edge = Math.min(48, (bottom - top) / 4);
      if (y < top + edge) scroll.scrollTop -= (top + edge - y) / 4;
      else if (y > bottom - edge) scroll.scrollTop += (y - bottom + edge) / 4;
      aim(move);
    }
    move.scrollFrame = requestAnimationFrame(scrollDrag);
  }

  function beginDrag(move) {
    setPicked(null);
    lastApp = move.tile.dataset.homeApp;
    move.tile.dataset.dragSource = '';
    move.ghost = move.tile.firstElementChild.cloneNode(true);
    move.ghost.classList.add('home-ghost');
    home.append(move.ghost);
    move.scrollFrame = requestAnimationFrame(scrollDrag);
    status.textContent = `${apps.get(lastApp).name} picked up.`;
  }

  function finishPointer(suppress = false) {
    const move = pointer;
    if (!move) return;
    if (suppress) suppressedClick = move.pointerId;
    pointer = null;
    clearTimeout(move.timer);
    cancelAnimationFrame(move.scrollFrame);
    if (move.tile.hasPointerCapture(move.pointerId)) move.tile.releasePointerCapture(move.pointerId);
    move.ghost?.remove();
    move.target?.removeAttribute('data-drop-target');
    delete move.tile.dataset.dragSource;
  }

  window.addEventListener('pointermove', (event) => {
    const move = pointer;
    if (move?.pointerId !== event.pointerId) return;
    const { clientX, clientY } = event;
    if (!move.ghost) {
      if (Math.hypot(clientX - move.x, clientY - move.y) < 7) return;
      clearTimeout(move.timer);
      suppressedClick = event.pointerId;
      if (!move.startedEditing) return;
      beginDrag(move);
    }
    move.clientX = clientX;
    move.clientY = clientY;
    move.ghost.style.translate = `${clientX}px ${clientY}px`;
    aim(move);
  });
  function release(event, cancel = false) {
    const move = pointer;
    if (move?.pointerId !== event.pointerId) return;
    const from = move.tile.dataset.homeApp;
    const dragging = Boolean(move.ghost);
    const target = !cancel && dragging && spotAt(document.elementFromPoint(event.clientX, event.clientY));
    if (cancel || dragging) suppressedClick = event.pointerId;
    finishPointer();
    if (target) placeAt(from, target);
    else if (dragging) {
      status.textContent = 'Move cancelled. App kept its spot.';
      focusTile(from);
    }
  }
  window.addEventListener('pointerup', (event) => release(event));
  window.addEventListener('pointercancel', (event) => release(event, true));
  home.addEventListener('lostpointercapture', (event) => release(event, true));

  return {
    tile: (id) => tiles.get(id),
    focusTile,
    editing: () => draft !== null,
    end,
    handleHistory,
    updateRunning() {
      for (const [id, app] of apps) {
        const tile = tiles.get(id);
        if (tile.toggleAttribute('data-running', Boolean(app.win))) {
          tile.setAttribute('aria-describedby', 'study-running-description');
        } else tile.removeAttribute('aria-describedby');
      }
    },
  };
}
