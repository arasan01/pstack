(() => {
  'use strict';

  const orbit = window.Orbit;
  const home = document.getElementById('home');
  const status = document.getElementById('status');
  const shelves = document.getElementById('shelves');
  const rows = new Map();
  const targets = new Map();
  const memory = new Map();
  const settingsKey = 'status:settings';
  const notificationsKey = 'status:notifications';
  const categoryItem = '@category';
  const manageItem = '@manage';
  const inputSelector = '@input-selector';
  // A film may occur in several rails; the focus key describes a placement, not a new film.
  const cardKey = (shelfId, itemId) => `home:${shelfId}:${itemId}`;
  const svg = {
    settings: '<path d="m10 2-.5 2.5L7.7 5.6 5.3 4.8 3 7l.8 2.5L2 11v3l2.5.8 1 1.8-.6 2.4 2.2 1.7 2.4-.9L11 22h3l.8-2.4 1.7-1 2.4.7 1.8-2.1-.8-2.6 1.9-1.6v-3l-2.4-.8-1-1.7.7-2.4L17.1 3l-2.5.8L13 2zm2 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" fill-rule="evenodd"/>',
    notifications: '<path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2Zm6-6v-5a6 6 0 0 0-5-5.9V3h-2v2.1A6 6 0 0 0 6 11v5l-2 2h16l-2-2Z"/>',
    tv: '<path d="M2 4h20v14h-7v2h3v2H6v-2h3v-2H2zm2 2v10h16V6z" fill-rule="evenodd"/>',
    mobile: '<path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 3v14h10V5z" fill-rule="evenodd"/>',
    apps: '<path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z"/>',
    play: '<path d="M7 3l15 9-15 9z"/>',
    photo: '<path d="M3 4h18v16H3zm2 2v12l5-5 3 3 3-5 3 7V6zm8 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" fill-rule="evenodd"/>',
    music: '<path d="M9 4l11-2v15a3 3 0 1 1-2-3V7l-7 2v10a3 3 0 1 1-2-3z"/>',
    inputs: '<path d="M12 3h10v18H12v-2h8V5h-8zm1 4 5 5-5 5-1.4-1.4 2.6-2.6H2v-2h12.2l-2.6-2.6z"/>',
    plus: '<path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z"/>',
  };
  const appMarks = {bracken: ['apps', '#304a3c'], folio: ['photo', '#704335'], local: ['play', '#46405a'], album: ['photo', '#875639'], music: ['music', '#346262']};
  const categoryMarks = {tv: 'tv', mobile: 'mobile', provider: 'play', 'watch-next': 'play', 'now-playing': 'music', inputs: 'inputs', custom: 'apps'};
  let selected;
  let moving;
  let lastCard;
  let preview;

  function element(tag, className, title) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (title) node.textContent = title;
    return node;
  }

  function mark(name) {
    const node = element('span', 'orbit-mark');
    node.setAttribute('aria-hidden', 'true');
    if (Object.hasOwn(svg, name)) node.innerHTML = `<svg viewBox="0 0 24 24">${svg[name]}</svg>`;
    else node.textContent = name;
    return node;
  }

  function button(className, label, detail, action, canHold = true) {
    const node = element('button', className);
    node.type = 'button';
    node.dataset.focusKey = detail.key;
    node.setAttribute('aria-label', label);
    node.disabled = Boolean(moving && moving.key !== detail.key);
    if (canHold) node.setAttribute('data-hold', '');
    node.addEventListener('click', () => {
      orbit.shell.focus(node);
      if (moving && moving.key === detail.key) finishReorder(true);
      else action(detail);
    });
    targets.set(detail.key, {node, detail});
    return node;
  }

  function seconds(value) { return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`; }

  function entries(category) {
    const {apps, films, inputs, providers, prefs} = orbit.model;
    const {id, itemIds, kind, sort} = category;
    let records;
    if (kind === 'watch-next') {
      if (prefs.channels[id]?.visible === false) return [];
      return orbit.model.watchNext().map(({filmId, position}) => ({id: filmId, ...films[filmId], kind: 'resume', position}));
    }
    if (kind === 'now-playing') {
      const current = orbit.commands.nowPlaying();
      return current ? [{...current, kind: 'now-playing'}] : [];
    }
    if (kind === 'provider') {
      const provider = providers[id];
      const setting = prefs.channels[id];
      if (!provider || setting?.visible === false) return [];
      return provider.filmIds.slice(0, setting?.limit ?? provider.filmIds.length).map(filmId => ({id: filmId, ...films[filmId], kind: 'program', providerId: id}));
    }
    if (kind === 'inputs') records = (itemIds ?? Object.keys(inputs)).filter(id => inputs[id]).map(id => ({
      id, ...inputs[id], title: prefs.inputLabels[id] ?? inputs[id].title, kind: 'input',
    }));
    else {
      const order = moving?.shelfId === id ? moving.order : itemIds;
      const hidden = prefs.hiddenCards?.[id];
      records = order.filter(appId => apps[appId] && !hidden?.includes(appId)).map(id => ({
        id, ...apps[id], title: prefs.appLabels[id] ?? apps[id].title, kind: 'app',
      }));
    }
    if (sort === 'name') records.sort((a, b) => a.title.localeCompare(b.title));
    if (kind === 'inputs') records.push({id: inputSelector, kind: 'input-selector', title: 'Select input'});
    if (kind === 'custom' && records.length === 0) records.push({id: manageItem, kind: 'manage', title: 'Manage apps'});
    return records;
  }

  function activate(detail) {
    const {kind, itemId, providerId} = detail;
    const command = orbit.commands;
    switch (kind) {
      case 'app': return command.openApp(itemId, detail);
      case 'program': return command.openProgram(itemId, providerId, detail);
      case 'resume': return command.resumeFilm(itemId, detail);
      case 'input': return command.openInput(itemId, detail);
      case 'input-selector': return command.openInputs(detail);
      case 'now-playing': return command.openNowPlaying(detail);
      case 'manage':
      case 'category': return command.openContext(detail);
    }
  }

  function makeCard(record, row, index) {
    const {id, title, art, kind, providerId, position, duration} = record;
    const {category} = row;
    const detail = {key: cardKey(category.id, id), shelfId: category.id, itemId: id, index, kind, providerId};
    const label = position ? `${title} · ${seconds(position)}` : title;
    const tile = button('orbit-card', position ? `Resume ${title} at ${seconds(position)}` : title, detail, activate, kind !== 'input-selector');
    tile.dataset.kind = kind;
    const face = element('span', 'orbit-face');
    if (art) {
      const image = element('img');
      image.src = art;
      image.alt = '';
      image.draggable = false;
      face.append(image);
      if (kind === 'program' || kind === 'resume' || kind === 'now-playing') {
        face.classList.add('orbit-film-face');
        face.append(element('span', 'orbit-art-title', title));
      }
    } else {
      const [symbol, tint] = appMarks[id] ?? [kind === 'input' || kind === 'input-selector' ? 'inputs' : kind === 'manage' ? 'plus' : 'apps', '#344a5a'];
      face.style.setProperty('--brand', tint);
      face.append(mark(symbol));
      if (category.kind !== 'mobile' || kind !== 'app') face.append(element('span', 'orbit-brand-name', title));
    }
    if (position && duration) {
      const progress = element('progress', 'orbit-progress');
      progress.setAttribute('aria-hidden', 'true');
      progress.max = duration;
      progress.value = position;
      face.append(progress);
    }
    tile.append(face);
    tile.append(element('span', 'orbit-card-label', label));
    return tile;
  }

  function makeRow(category, records, left) {
    const root = element('section', 'orbit-row');
    root.dataset.category = category.id;
    root.dataset.kind = category.kind;
    root.dataset.size = category.size;
    root.setAttribute('aria-label', category.title);
    root.toggleAttribute('data-grid', Boolean(category.grid));
    if (category.cardsPerRow) root.style.setProperty('--orbit-grid-columns', category.cardsPerRow);
    root.toggleAttribute('data-sliding', category.sliding === true);
    if (moving?.shelfId === category.id) root.dataset.reordering = '';
    let title;
    if (category.showTitle !== false) {
      const detail = {key: cardKey(category.id, categoryItem), shelfId: category.id, itemId: categoryItem, kind: 'category', index: 0};
      title = button('orbit-category', `${category.title} options`, detail, activate);
      if (category.icon !== false && category.icon !== 'none') {
        title.append(mark(typeof category.icon === 'string' && category.icon ? category.icon : categoryMarks[category.kind]));
      }
      title.append(element('span', '', category.title));
      root.append(title);
    }
    const rail = element('div', 'orbit-rail');
    const track = element('div', 'orbit-track');
    const row = {category, root, title, rail, cards: []};
    row.cards = records.map((record, index) => makeCard(record, row, index));
    track.append(...row.cards);
    rail.append(track);
    root.append(rail);
    rows.set(category.id, row);
    return {root, rail, left};
  }

  function renderStatus() {
    const clock = element('time', 'orbit-clock');
    clock.textContent = timeFormat.format(new Date());
    const tools = element('div', 'orbit-status-tools');
    if (orbit.model.prefs.appearance.showNotifications !== false) {
      const count = orbit.commands.notificationCount();
      const notifications = button('orbit-status-button', count ? `Notifications (${count})` : 'Notifications', {key: notificationsKey, kind: 'status'}, detail => orbit.commands.openNotifications(detail), false);
      notifications.append(count ? element('span', 'orbit-unread', String(count)) : mark('notifications'));
      tools.append(notifications);
    }
    const settings = button('orbit-status-button', 'Settings', {key: settingsKey, kind: 'status'}, detail => orbit.commands.openSettings(detail), false);
    settings.append(mark('settings'));
    tools.append(settings);
    status.replaceChildren(tools, clock);
  }

  function applyAppearance() {
    const {appearance} = orbit.model.prefs;
    home.dataset.wallpaper = appearance.wallpaper;
    home.dataset.glow = appearance.glow;
    home.style.setProperty('--orbit-space', `${appearance.spacing}px`);
    home.style.setProperty('--orbit-inactive', appearance.inactiveOpacity);
  }

  function render() {
    const lefts = new Map();
    for (const [id, row] of rows) if (row.rail.scrollLeft) lefts.set(id, row.rail.scrollLeft);
    rows.clear();
    targets.clear();
    applyAppearance();
    renderStatus();
    const next = [];
    for (const category of orbit.model.prefs.categories) {
      if (!category.visible) continue;
      const records = entries(category);
      if (records.length) next.push(makeRow(category, records, lefts.get(category.id) ?? 0));
    }
    const spacer = element('div', 'orbit-shelf-tail');
    spacer.setAttribute('aria-hidden', 'true');
    shelves.replaceChildren(...next.map(row => row.root), spacer);
    for (const row of next) if (row.left) row.rail.scrollLeft = row.left;
    home.toggleAttribute('data-reordering', Boolean(moving));
    restore(selected);
    paintPreview();
  }

  function defaultTarget() {
    return rows.get(orbit.model.prefs.defaultCategory)?.cards[0] ?? rows.values().next().value?.cards[0] ?? targets.get(settingsKey).node;
  }

  function origin(key = orbit.shell.keyOf(document.activeElement) ?? selected?.key) {
    return targets.get(key)?.detail ?? (key === selected?.key ? selected : undefined);
  }

  function restoreTarget(source) {
    const detail = typeof source === 'string' ? origin(source) : source;
    let node = targets.get(typeof source === 'string' ? source : detail?.key)?.node;
    if (!node && detail) {
      const cards = rows.get(detail.shelfId)?.cards;
      node = cards?.[detail.index] ?? cards?.[detail.index - 1] ?? cards?.at(-1);
      if (!node && ['program', 'resume'].includes(detail.kind)) {
        for (const row of rows.values()) {
          if (row.category.kind !== 'provider') continue;
          const match = targets.get(cardKey(row.category.id, detail.itemId));
          if (match) { node = match.node; break; }
        }
      }
    }
    return node ?? defaultTarget();
  }

  function restore(source = selected) {
    const node = restoreTarget(source);
    if (home.inert) { settle(node); return false; }
    return focus(node);
  }

  function settle(node) {
    const key = orbit.shell.keyOf(node);
    const target = targets.get(key);
    if (!target) return;
    const previous = selected;
    const {detail} = target;
    selected = detail;
    home.dataset.homeFocus = key;
    targets.get(previous?.key)?.node.removeAttribute('data-current');
    node.dataset.current = '';
    if (detail.shelfId && detail.kind !== 'category' && !home.inert) lastCard = detail;
    if (!detail.shelfId) {
      showShelf();
      if (shelves.scrollTop > 0 && !home.inert) shelves.scrollTop = 0;
      return;
    }
    const row = rows.get(detail.shelfId);
    showShelf(row);
    if (orbit.model.prefs.appearance.rememberFocus && detail.kind !== 'category') memory.set(detail.shelfId, detail.key);
    positionShelf(row, node);
  }

  function showShelf(row, isPreview = false) {
    const {hideAbove} = orbit.model.prefs.appearance;
    let above = Boolean(row);
    for (const other of rows.values()) {
      if (other === row) above = false;
      other.root.toggleAttribute('data-active', other === row && !isPreview);
      other.root.toggleAttribute('data-preview', other === row && isPreview);
      other.root.toggleAttribute('data-above', Boolean(hideAbove && above));
    }
  }

  function positionShelf(row, node) {
    const {fixedRow} = orbit.model.prefs.appearance;
    const isCard = node !== row.title;
    const pad = 75;
    if (isCard && !row.category.grid) {
      const start = node.offsetLeft;
      if (row.category.sliding === true) row.rail.scrollLeft = start - pad;
      else if (start < row.rail.scrollLeft + pad / 2) row.rail.scrollLeft = start - pad;
      else if (start + node.offsetWidth + 24 > row.rail.scrollLeft + row.rail.clientWidth) {
        row.rail.scrollLeft = start + node.offsetWidth + 42 - row.rail.clientWidth;
      }
    }
    const viewportTop = shelves.scrollTop;
    const viewportEnd = viewportTop + shelves.clientHeight;
    const point = isCard ? node.offsetTop : 0;
    const focusTop = row.root.offsetTop + (row.category.grid ? Math.max(0, point - 27) : 0);
    const focusEnd = row.root.offsetTop + (row.category.grid && isCard
      ? point + node.offsetHeight + (row.title?.offsetHeight ?? 0) + 38
      : row.root.offsetHeight);
    if (fixedRow) shelves.scrollTop = Math.max(0, focusTop - 182);
    else if (focusTop < viewportTop + 12) shelves.scrollTop = Math.max(0, focusTop - 32);
    else if (focusEnd > viewportEnd - 10) shelves.scrollTop = focusEnd - shelves.clientHeight + 10;
  }

  function restorePreviewScroll() {
    shelves.scrollTop = preview.top;
    for (const [id, row] of rows) row.rail.scrollLeft = preview.lefts.get(id) ?? 0;
  }

  function paintPreview() {
    if (!preview || !home.inert) return;
    preview.node?.removeAttribute('data-preview');
    restorePreviewScroll();
    const node = restoreTarget(lastCard);
    const row = rows.get(origin(node.dataset.focusKey)?.shelfId);
    showShelf(row, true);
    preview.node = row ? node : undefined;
    if (!row) return;
    node.dataset.preview = '';
    positionShelf(row, node);
  }

  // The Appearance drawer owns this lifetime; the sample never owns keyboard focus.
  function previewAppearance(active) {
    if (active) {
      preview ??= {top: shelves.scrollTop, lefts: new Map([...rows].map(([id, row]) => [id, row.rail.scrollLeft]))};
      home.dataset.previewAppearance = '';
      paintPreview();
    } else if (preview) {
      preview.node?.removeAttribute('data-preview');
      showShelf(rows.get(selected?.shelfId));
      restorePreviewScroll();
      delete home.dataset.previewAppearance;
      preview = undefined;
    }
  }

  function focus(node) {
    if (!node) return false;
    node.closest('.orbit-row')?.removeAttribute('data-above');
    if (document.activeElement === node) { settle(node); return true; }
    return orbit.shell.focus(node);
  }
  function reset() {
    if (moving) finishReorder(false);
    shelves.scrollTop = 0;
    const first = defaultTarget();
    rows.get(origin(first.dataset.focusKey)?.shelfId)?.rail.scrollTo({left: 0});
    return focus(first);
  }

  function nearest(nodes, x) {
    let result;
    let best = Infinity;
    for (const node of nodes) {
      const rect = node.getBoundingClientRect();
      const distance = Math.abs((rect.left + rect.right) / 2 - x);
      if (distance < best) [result, best] = [node, distance];
    }
    return result;
  }

  function move(direction, {repeat}) {
    if (moving) return moveItem(direction, repeat);
    const detail = origin();
    if (!detail) return reset();
    const from = targets.get(detail.key)?.node;
    if (!from) return reset();
    const row = rows.get(detail.shelfId);
    const horizontal = direction === 'left' || direction === 'right';
    const step = direction === 'left' || direction === 'up' ? -1 : 1;
    const rect = from.getBoundingClientRect();
    const x = (rect.left + rect.right) / 2;
    if (!row) {
      if (horizontal) return focus(targets.get(step < 0 ? notificationsKey : settingsKey)?.node);
      return direction === 'down' && reset();
    }
    const card = detail.kind !== 'category';
    const index = detail.index;
    if (horizontal) {
      if (!card) return step > 0 && focus(row.cards[0]);
      const adjacent = row.cards[index + step];
      if (adjacent && (!row.category.grid || adjacent.offsetTop === from.offsetTop)) return focus(adjacent);
      return step < 0 && focus(row.title);
    }
    if (card && row.category.grid) {
      let line;
      const internal = row.cards.filter(item => {
        const y = item.offsetTop * step;
        if (y <= from.offsetTop * step) return false;
        if (line === undefined) line = y;
        else if (y < line) line = y;
        return true;
      });
      if (internal.length) return focus(nearest(internal.filter(item => item.offsetTop * step === line), x));
    }
    const visible = [...rows.values()];
    const next = visible[visible.indexOf(row) + step];
    if (!next) return step < 0 && focus(nearest([...status.querySelectorAll('button')], x));
    const remembered = orbit.model.prefs.appearance.rememberFocus && targets.get(memory.get(next.category.id));
    if (remembered) return focus(remembered.node);
    const edge = (step > 0 ? next.cards[0] : next.cards.at(-1)).offsetTop;
    return focus(nearest(next.cards.filter(item => item.offsetTop === edge), x));
  }

  function back() {
    if (moving) return finishReorder(false);
    const detail = origin();
    const row = rows.get(detail?.shelfId);
    if (!row || detail.kind === 'category' || detail.index === 0) return reset();
    return focus(row.cards[0]);
  }

  function hold(key) {
    const target = targets.get(key);
    if (moving || !target?.node.hasAttribute('data-hold')) return false;
    const {detail} = target;
    orbit.commands.openContext(detail);
    return true;
  }

  function reorder(detail) {
    const row = rows.get(detail.shelfId);
    if (detail.kind !== 'app' || !row || row.cards.length < 2) return false;
    const {itemIds, sort} = row.category;
    if (sort === 'name') return false;
    while (orbit.shell.activeLayer()) orbit.shell.back();
    moving = {key: detail.key, shelfId: detail.shelfId, itemId: detail.itemId, order: itemIds.slice()};
    render();
    return restore(detail);
  }

  function moveItem(direction, repeat) {
    if (repeat) return true;
    const row = rows.get(moving.shelfId);
    const {node: from, detail} = targets.get(moving.key);
    const {order, itemId} = moving;
    const {index} = detail;
    const step = direction === 'left' || direction === 'up' ? -1 : 1;
    let next = row.cards[index + step];
    if (direction === 'up' || direction === 'down') {
      if (!row.category.grid) return true;
      const x = from.getBoundingClientRect().left;
      const groups = row.cards.filter(node => direction === 'up' ? node.offsetTop < from.offsetTop : node.offsetTop > from.offsetTop);
      if (!groups.length) return true;
      const line = (direction === 'up' ? groups.at(-1) : groups[0]).offsetTop;
      next = nearest(groups.filter(node => node.offsetTop === line), x + from.getBoundingClientRect().width / 2);
    } else if (row.category.grid && next?.offsetTop !== from.offsetTop) {
      return true;
    }
    if (!next) return true;
    const destination = origin(next.dataset.focusKey).index;
    const directionOfMove = Math.sign(destination - index);
    // Shift the visible placements; concealed apps keep their exact order slots.
    let slot = order.indexOf(itemId);
    for (let i = index + directionOfMove; directionOfMove * (destination - i) >= 0; i += directionOfMove) {
      const nextItem = origin(row.cards[i].dataset.focusKey).itemId;
      const nextSlot = order.indexOf(nextItem);
      order[slot] = nextItem;
      slot = nextSlot;
    }
    order[slot] = itemId;
    render();
    return true;
  }

  function finishReorder(commit) {
    const {key, shelfId, order} = moving;
    moving = undefined;
    if (commit) {
      const category = rows.get(shelfId).category;
      category.itemIds.splice(0, category.itemIds.length, ...order);
      orbit.model.save();
    }
    render();
    return restore(key);
  }

  const timeFormat = new Intl.DateTimeFormat('en-GB', {hour: '2-digit', minute: '2-digit'});
  setInterval(() => {
    const clock = status.querySelector('time');
    if (clock) clock.textContent = timeFormat.format(new Date());
  }, 15000);
  home.addEventListener('focusin', event => settle(event.target));
  orbit.home = {back, hold, move, origin, previewAppearance, render, reorder, reset, restore};
})();
