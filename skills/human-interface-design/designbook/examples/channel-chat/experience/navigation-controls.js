(() => {
  const api = window.ChannelChat;
  const app = document.getElementById('app');
  const sidebar = document.querySelector('.sidebar');
  const divider = document.getElementById('sidebar-divider');
  const rail = document.getElementById('servers');
  const locations = document.getElementById('locations');
  const compact = matchMedia('(max-width: 740px)');
  let preferredWidth;
  let tracking;

  function limits() {
    const min = 176;
    const available = app.clientWidth - rail.clientWidth;
    const conversation = Math.max(492, Math.min(610, available * .66));
    const max = Math.max(min, Math.min(360, Math.floor(available - conversation)));
    return { min, max };
  }

  function syncDivider() {
    if (compact.matches) return;
    const { min, max } = limits();
    if (preferredWidth !== undefined) app.style.setProperty('--navigation-side', `${Math.max(min, Math.min(max, preferredWidth))}px`);
    const width = Math.round(sidebar.getBoundingClientRect().width);
    divider.setAttribute('aria-valuemin', String(min));
    divider.setAttribute('aria-valuemax', String(max));
    divider.setAttribute('aria-valuenow', String(width));
    divider.setAttribute('aria-valuetext', `${width} pixels`);
  }

  function setWidth(value) {
    const { min, max } = limits();
    preferredWidth = Math.max(min, Math.min(max, Math.round(value)));
    syncDivider();
  }

  function settleDivider() {
    document.dispatchEvent(new Event('channelchat:navigation-resize'));
  }

  divider.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    tracking = { id: event.pointerId, x: event.clientX, width: sidebar.getBoundingClientRect().width };
    divider.setPointerCapture(event.pointerId);
    app.classList.add('sidebar-resizing');
  });
  divider.addEventListener('pointermove', event => {
    if (tracking?.id === event.pointerId) setWidth(tracking.width + event.clientX - tracking.x);
  });
  divider.addEventListener('lostpointercapture', () => {
    tracking = undefined;
    app.classList.remove('sidebar-resizing');
    settleDivider();
  });
  divider.addEventListener('keydown', event => {
    const { min, max } = limits();
    const width = sidebar.getBoundingClientRect().width;
    const step = event.shiftKey ? 32 : 12;
    const next = { ArrowLeft: width - step, ArrowRight: width + step, Home: min, End: max }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setWidth(next);
    settleDivider();
  });
  new ResizeObserver(syncDivider).observe(app);
  syncDivider();

  const navPins = new Set();
  const favorites = new Set();
  const menu = document.getElementById('conversation-menu');
  const pinAction = document.getElementById('conversation-pin');
  const favoriteAction = document.getElementById('conversation-favorite');
  let target;
  let latest;

  function openFavorites() {
    const room = api.room(latest) || [...favorites].map(api.room).find(Boolean);
    api.navigate(room ? { room: room.id, favorites: true } : { destination: 'favorites' });
  }

  function renderSidebar({ route, root }) {
    root.replaceChildren();
    for (const id of favorites) {
      const room = api.room(id);
      if (!room) continue;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'location favorite-row';
      row.dataset.room = id;
      row.innerHTML = room.type === 'dm' && room.person ? api.avatar(room.person) : api.icon(room.kind === 'group' ? 'people' : 'hash');
      const name = document.createElement('span');
      name.textContent = room.title;
      const source = document.createElement('small');
      source.textContent = room.server ? api.server(room.server).title : 'Direct Messages';
      name.append(source);
      row.append(name);
      if (route.room === id) {
        row.classList.add('selected');
        row.setAttribute('aria-current', 'page');
      }
      row.addEventListener('click', () => {
        latest = id;
        api.navigate({ room: id, favorites: true });
      });
      root.append(row);
    }
  }

  function showConversationMenu(event, keyboard = false) {
    const row = event.target.closest('button[data-room]');
    if (!row || event.defaultPrevented) return;
    const room = api.room(row.dataset.room);
    if (!room || room.type === 'thread') return;
    const fromFavorites = api.current().favorites;
    pinAction.hidden = Boolean(fromFavorites);
    favoriteAction.hidden = compact.matches || !api.people.jules.nitro || (!fromFavorites && favorites.has(room.id));
    if (pinAction.hidden && favoriteAction.hidden) return;
    target = { id: room.id, row, fromFavorites };
    pinAction.querySelector('span').textContent = `${navPins.has(room.id) ? 'Unpin' : 'Pin'} ${room.type === 'dm' ? 'DM' : 'Channel'}`;
    favoriteAction.querySelector('span').textContent = fromFavorites ? 'Remove from Favorites' : 'Add to Favorites';
    event.preventDefault();
    if (!menu.matches(':popover-open')) menu.showPopover();
    const rect = row.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(keyboard ? rect.right - menu.offsetWidth : event.clientX, innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(keyboard ? rect.bottom : event.clientY, innerHeight - menu.offsetHeight - 8))}px`;
    menu.querySelector('button:not([hidden])').focus();
  }

  locations.addEventListener('contextmenu', event => showConversationMenu(event, event.clientX === 0 && event.clientY === 0));
  locations.addEventListener('keydown', event => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) showConversationMenu(event, true);
  });
  function finishMenu(id, status) {
    menu.hidePopover();
    api.refreshNavigation();
    const row = [...locations.querySelectorAll('button[data-room]')].find(button => button.dataset.room === id);
    (row || locations.querySelector('button') || rail.querySelector('[data-extension="favorites"]'))?.focus();
    document.getElementById('status').textContent = status;
  }

  pinAction.addEventListener('click', () => {
    const { id } = target;
    const removed = navPins.delete(id);
    if (!removed) navPins.add(id);
    finishMenu(id, removed ? 'Conversation unpinned' : 'Conversation pinned');
  });
  favoriteAction.addEventListener('click', () => {
    const { id, fromFavorites } = target;
    if (fromFavorites) {
      favorites.delete(id);
      if (latest === id) latest = undefined;
    } else favorites.add(id);
    finishMenu(id, fromFavorites ? 'Removed from Favorites' : 'Added to Favorites');
  });
  menu.addEventListener('keydown', event => {
    const buttons = [...menu.querySelectorAll('button:not([hidden])')];
    if (event.key === 'Escape') {
      menu.hidePopover();
      target.row.focus();
    } else if (event.key === 'ArrowUp' || event.key === 'Home') {
      buttons[0].focus();
    } else if (event.key === 'ArrowDown' || event.key === 'End') {
      buttons.at(-1).focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  });

  api.navigationControls = { renderSidebar, isPinned: id => navPins.has(id) };
  if (!api.people.jules.nitro) return;
  api.register({
    id: 'favorites', title: 'Favorites', icon: 'star',
    actions: [{ area: 'rail', scope: 'top', label: 'Favorites', icon: 'star', open: openFavorites }],
    render(root) {
      root.innerHTML = `<section class="favorites-empty">${api.icon('star')}<h1>Favorites</h1><p>Right-click a channel or direct message and choose Add to Favorites to keep it here.</p></section>`;
    }
  });
})();
