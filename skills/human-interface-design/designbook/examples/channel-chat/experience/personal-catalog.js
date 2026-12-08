(() => {
  const chat = window.ChannelChat;
  const prefs = () => window.ChannelChatPreferences;
  const nitro = () => chat.people.jules.nitro === true;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const kinds = { decoration: 'Avatar Decoration', nameplate: 'Nameplate', effect: 'Profile Effect', frame: 'Profile Frame' };
  const collections = {
    night: { name: 'After Hours', description: 'A little moonlight for your profile.', accent: '#aab4ff' },
    field: { name: 'Field Notes', description: 'Take the scenic route.', accent: '#c1db87' }
  };
  const colors = { Purple: '#9871da', Blue: '#509cd4', Green: '#62a96a', Gold: '#d9a651', Pink: '#d576a9' };
  const catalog = [
    { id: 'moondial', name: 'Moondial', kind: 'decoration', series: 'night', color: 'Purple', theme: 'Fantasy', motif: 'moon', accent: '#b499ff', price: 599, member: 499, description: 'A crescent and a pair of stars arc around your avatar.' },
    { id: 'starlight', name: 'Starlight Post', kind: 'nameplate', series: 'night', color: 'Blue', theme: 'Sci-Fi', motif: 'moon', accent: '#96c9ff', price: 699, member: 549, description: 'A bright postage mark lands beside your name in Direct Messages and member lists.' },
    { id: 'blue-hour', name: 'Blue Hour', kind: 'effect', series: 'night', color: 'Blue', theme: 'Dark & Moody', motif: 'moon', accent: '#9fbbff', price: 899, member: 699, description: 'Starlight sweeps over your profile when it opens.' },
    { id: 'observatory', name: 'Observatory', kind: 'frame', series: 'night', color: 'Purple', theme: 'Sci-Fi', motif: 'moon', accent: '#b5a6ed', price: 699, member: 599, description: 'A violet meridian traces the edge of your profile.' },
    { id: 'lantern-loop', name: 'Lantern Loop', kind: 'decoration', series: 'field', color: 'Gold', theme: 'Cute & Cozy', motif: 'lantern', accent: '#ffce78', owned: true, description: 'A little brass lantern clips onto your avatar. Already in your collection.' },
    { id: 'trail-sign', name: 'Trail Sign', kind: 'nameplate', series: 'field', color: 'Green', theme: 'Nature', motif: 'fern', accent: '#9ccc88', owned: true, description: 'A fern impression sits to the right of your name. Already in your collection.' },
    { id: 'pollen-drift', name: 'Pollen Drift', kind: 'effect', series: 'field', color: 'Gold', theme: 'Nature', motif: 'fern', accent: '#e3bf71', price: 799, member: 649, description: 'A few drifting seeds cross the profile and disappear.' },
    { id: 'pressed-fern', name: 'Pressed Fern', kind: 'frame', series: 'field', color: 'Green', theme: 'Nature', motif: 'fern', accent: '#9acd8b', price: 699, member: 549, description: 'Pressed leaves curl around the corners of your profile.' },
    { id: 'pink-hour', name: 'Pink Hour', kind: 'decoration', series: 'night', color: 'Pink', theme: 'Fantasy', motif: 'moon', accent: '#f2a5d1', price: 599, member: 499, orbs: 3200, description: 'A warm crescent catches the last light of the evening.' },
    { id: 'camp-post', name: 'Camp Post', kind: 'nameplate', series: 'field', color: 'Gold', theme: 'Cute & Cozy', motif: 'lantern', accent: '#ffba68', price: 599, member: 499, orbs: 3200, description: 'A lantern and a warm pool of light mark your name.' },
    { id: 'firefly', name: 'Firefly Circuit', kind: 'effect', series: 'field', color: 'Green', theme: 'Nature', motif: 'lantern', accent: '#c6e58e', orbs: 4200, description: 'Pinpoints of light pass over your profile and fade.' }
  ];
  const inventory = new Map(catalog.map(item => [item.id, item]));
  const themes = [...new Set(catalog.map(item => item.theme))];
  const money = cents => `$${(cents / 100).toFixed(2)}`;
  const orbPrice = count => `${count.toLocaleString('en-US')} Tokens`;
  const cost = item => nitro() && item.member ? item.member : item.price;
  const favoritesKey = 'channel-chat-jules-shop-favorites-v1';
  const favorites = new Set();
  try { for (const id of JSON.parse(localStorage.getItem(favoritesKey)) || []) if (inventory.has(id)) favorites.add(id); } catch { /* The local session still keeps favorites. */ }

  const paths = {
    'catalog-shop': '<path d="M3 10 5 4h14l2 6M4 13v7h16v-7M9 20v-6h6v6M3 10c0 4 4 4 4.5 0 0 4 4.5 4 4.5 0 0 4 4.5 4 4.5 0 .5 4 4.5 4 4.5 0M8 4l-.5 6m8.5-6 .5 6"/>',
    'catalog-nitro': '<path d="M4 16 13 3l-1 7h8L9 22l2-8H4M3 7h4M1 11h4"/>',
    'catalog-heart': '<path d="M12 20 4 12a4.6 4.6 0 0 1 6.5-6.5L12 7l1.5-1.5A4.6 4.6 0 0 1 20 12Z"/>',
    'catalog-orb': '<path d="m12 2 8.7 5v10L12 22l-8.7-5V7L12 2Z"/><path d="m12 7 5 5-5 5-5-5z"/>',
    'catalog-filters': '<path d="M3 5h18M3 12h18M3 19h18M8 2v6m8 1v6m-7 1v6"/>'
  };
  const symbols = document.querySelector('#symbols defs');
  symbols.insertAdjacentHTML('beforeend', Object.entries(paths).map(([id, path]) => `<symbol id="i-${id}" viewBox="0 0 24 24">${path}</symbol>`).join(''));
  const icon = chat.icon;
  const button = (label, action, cls = '') => `<button type="button" class="pc-button ${cls}" data-pc="${action}">${label}</button>`;
  const iconButton = (label, glyph, action, attrs = '') => `<button type="button" class="icon-button" data-pc="${action}" aria-label="${label}" title="${label}" ${attrs}>${icon(glyph)}</button>`;

  const motifs = {
    moon: '<path d="M97 15A37 37 0 0 0 77 71 35 35 0 0 1 97 15Z" fill="currentColor"/><path d="m42 26 4 11 11 4-11 4-4 11-4-11-11-4 11-4Zm63 55 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="currentColor"/><circle cx="20" cy="72" r="2" fill="currentColor"/><circle cx="66" cy="101" r="3" fill="currentColor"/>',
    fern: '<path d="M22 93 99 24M48 72C27 75 20 63 17 49c15 4 25 11 31 23Zm1-1c0-19-7-34-16-42-4 15 4 28 16 42Zm16-15c-1-16-3-33 3-41 9 13 8 27-3 41Zm-2 3c14-1 27 0 37 5-11 8-24 5-37-5Zm19-16c8-13 15-23 25-24-3 15-9 22-25 24ZM42 78c18-5 30-3 40 3-12 9-24 7-40-3Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    lantern: '<path d="M77 45q-4-14 4-14t4 14m-16 3 12-6 12 6m-23 23-4-20h30l-4 20-11 7Zm0 2h22m-11-17c-4 6-4 10 0 12 4-2 4-6 0-12Z" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="m33 44 3 8 8 3-8 3-3 8-3-8-8-3 8-3Zm66 36 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="currentColor"/><circle cx="54" cy="28" r="2" fill="currentColor"/>'
  };
  function art(item, cls = '') {
    return `<svg class="pc-art ${cls}" style="--pc-ink:${item.accent}" viewBox="0 0 120 116" aria-hidden="true">${motifs[item.motif]}</svg>`;
  }
  const profile = () => prefs()?.profile() ?? chat.people.jules;
  const saved = kind => profile().cosmetics?.[kind];
  const personName = person => esc(person.displayName || person.name);

  function portrait(item, cls = '') {
    return `<span class="pc-portrait ${cls}">${chat.avatar('jules')}${item ? art(item, 'pc-decoration-art') : ''}</span>`;
  }

  function plate(item, name, decoration) {
    return `<div class="pc-nameplate"${item ? ` style="--pc-ink:${item.accent}"` : ''}>${portrait(decoration)}<strong>${name}</strong>${item ? art(item, 'pc-plate-art') : ''}</div>`;
  }

  function artwork(item) {
    const neutral = '<span class="pc-silhouette"><i></i></span>';
    return `<span class="pc-card-art pc-art-${item.kind}" style="--pc-ink:${item.accent}" aria-hidden="true">${{
      decoration: `${neutral}${art(item, 'pc-decoration-art')}`,
      nameplate: `<span class="pc-ghost-list"><i></i><i></i><i class="pc-ghost-highlight">${art(item)}</i><i></i><i></i></span>`,
      effect: `<span class="pc-profile-ghost"><i></i>${art(item)}</span>`,
      frame: `<span class="pc-profile-ghost pc-profile-ghost-frame"><i></i>${art(item)}</span>`
    }[item.kind]}</span>`;
  }

  function itemCost(item, orbs = false) {
    if (item.owned) return saved(item.kind) === item.id ? 'Applied' : 'Owned';
    if (orbs || !item.price) return `${icon('catalog-orb')} ${orbPrice(item.orbs)}`;
    return nitro() && item.member ? `${icon('catalog-nitro')}<span class="sr-only">Member price </span>${money(cost(item))}` : money(item.price);
  }

  function card(item, orbs = false) {
    return `<li class="pc-item" data-pc-item="${item.id}"><button type="button" class="pc-card" data-pc="preview" data-id="${item.id}" aria-label="Preview ${esc(item.name)}" aria-describedby="pc-price-${item.id} pc-kind-${item.id}">${artwork(item)}<span class="pc-item-meta"><strong>${esc(item.name)}</strong><span class="pc-item-price" id="pc-price-${item.id}">${itemCost(item, orbs)}</span><small id="pc-kind-${item.id}">${kinds[item.kind]}</small></span></button>${iconButton(`Favorite ${item.name}`, 'catalog-heart', 'favorite', `data-id="${item.id}" aria-pressed="${favorites.has(item.id)}"`)}</li>`;
  }

  function grid(items, orbs = false) {
    return `<ul class="pc-grid">${items.map(item => card(item, orbs)).join('')}</ul>`;
  }

  function featured() {
    const [first, second] = Object.entries(collections);
    const [id, collection] = first;
    return `<div class="pc-featured">
      <section class="pc-feature-collection">
        <div class="pc-feature-banner pc-night">
          ${art(catalog[0])}<div><span>Featured Collection</span><h2>${collection.name}</h2><p>${collection.description}</p></div>
          <button type="button" class="pc-button pc-bright" data-pc="collection" data-id="${id}">Shop the Collection</button>
        </div>
        ${grid(catalog.filter(item => item.series === id).slice(0, 3))}
      </section>
      <section class="pc-feature-collection">
        <div class="pc-feature-banner pc-field">${art(catalog[4])}<div><span>Collection</span><h2>${second[1].name}</h2><p>${second[1].description}</p></div>
        <button type="button" class="pc-button pc-bright" data-pc="collection" data-id="${second[0]}">Shop the Collection</button></div>
        ${grid(catalog.filter(item => item.series === second[0]).slice(0, 3))}
      </section>
    </div>`;
  }

  const tabs = { featured: 'Featured', browse: 'Browse', orbs: 'Token Shop', games: 'Game Shops', favorites: 'Favorites' };
  const sorts = { recent: 'Recently Added', relevance: 'Relevance', low: 'Price: Low to High', high: 'Price: High to Low', name: 'Name: A to Z' };
  const shop = (tab, params = {}) => chat.navigate({ destination: 'shop', params: { tab, ...params } });
  const openShop = kind => Object.hasOwn(kinds, kind) ? shop('browse', { kind }) : shop('featured');

  function shopFilters(state) {
    const pressed = (group, value) => state[group].includes(value);
    return `<aside class="pc-filters" id="pc-shop-filters" aria-label="Shop filters">
      <fieldset><legend>Show only</legend>${Object.entries(kinds).map(([value, name]) => `<label><input type="checkbox" data-pc-filter="kind" value="${value}"${pressed('kind', value) ? ' checked' : ''}>${name}s</label>`).join('')}
      <label><input type="checkbox" data-pc-filter="flags" value="owned"${pressed('flags', 'owned') ? ' checked' : ''}>Owned</label>
      <label><input type="checkbox" data-pc-filter="flags" value="orbs"${pressed('flags', 'orbs') ? ' checked' : ''}>Token Eligible</label></fieldset>
      <fieldset><legend>Color</legend><div class="pc-swatches">${Object.entries(colors).map(([value, color]) => `<button type="button" data-pc="filter" data-key="color" data-id="${value}" aria-label="${value}" title="${value}" aria-pressed="${pressed('color', value)}" style="--pc-swatch:${color}">${pressed('color', value) ? icon('check') : ''}</button>`).join('')}</div></fieldset>
      <fieldset><legend>Themes</legend><div class="pc-theme-filter">${themes.map(theme => `<button type="button" data-pc="filter" data-key="theme" data-id="${theme}" aria-pressed="${pressed('theme', theme)}">${theme}</button>`).join('')}</div></fieldset>
      ${button('Clear all filters', 'clear-filters')}
    </aside>`;
  }

  function matches(item, state) {
    const within = key => !state[key].length || state[key].includes(item[key]);
    if (!within('kind') || !within('color') || !within('theme')) return false;
    if (state.flags.includes('owned') && !item.owned || state.flags.includes('orbs') && !item.orbs) return false;
    if (state.series && item.series !== state.series) return false;
    const searchable = `${item.name} ${collections[item.series].name} ${kinds[item.kind]} ${item.color} ${item.theme}`.toLowerCase();
    return state.query.toLowerCase().trim().split(/\s+/).every(term => searchable.includes(term));
  }

  function visibleItems(state, view) {
    const items = catalog.filter(item => (view !== 'favorites' || favorites.has(item.id)) && (view !== 'orbs' || item.orbs) && (view !== 'browse' || matches(item, state)));
    if (state.sort === 'recent') items.reverse();
    if (state.sort === 'low' || state.sort === 'high') {
      const direction = state.sort === 'low' ? 1 : -1;
      items.sort((a, b) => {
        const left = a.owned ? 0 : cost(a);
        const right = b.owned ? 0 : cost(b);
        if (left == null) return right == null ? 0 : 1;
        if (right == null) return -1;
        return (left - right) * direction;
      });
    }
    if (state.sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name));
    if (state.sort === 'relevance' && state.query.trim()) {
      const query = state.query.trim().toLowerCase();
      items.sort((a, b) => Number(b.name.toLowerCase().includes(query)) - Number(a.name.toLowerCase().includes(query)));
    }
    return items;
  }

  function trialProfile(item) {
    const person = profile();
    const name = personName(person);
    const cosmetics = { ...person.cosmetics, [item.kind]: item.id };
    const decoration = inventory.get(cosmetics.decoration);
    const frame = inventory.get(cosmetics.frame);
    const effect = inventory.get(cosmetics.effect);
    const nameplate = inventory.get(cosmetics.nameplate);
    return `<div class="pc-preview-scenes">
      <section aria-labelledby="pc-profile-preview"><h3 id="pc-profile-preview">Profile Preview</h3><div class="pc-profile-sample${frame ? ' with-frame' : ''}"${frame ? ` style="--pc-frame:${frame.accent}"` : ''}>
        <div class="pc-profile-banner"></div>${portrait(decoration)}
        <div class="pc-profile-identity"><strong>${name}</strong><div>jules ${nitro() ? `<span aria-label="Membership Plus" title="Membership Plus">${icon('catalog-nitro')}</span>` : ''}</div>
        ${person.pronouns ? `<p>${esc(person.pronouns)}</p>` : ''}${person.about ? `<p>${esc(person.about)}</p>` : ''}${person.customStatus ? `<small>${esc(person.customStatus)}</small>` : ''}</div>
        ${effect ? art(effect, 'pc-effect-art') : ''}${frame ? art(frame, 'pc-frame-art') : ''}
      </div></section>
      <section aria-labelledby="pc-nameplate-preview"><h3 id="pc-nameplate-preview">Nameplate Preview · Direct Messages</h3>${plate(nameplate, name, decoration)}</section>
    </div>`;
  }

  function preview(dialog, item, onFavoriteChange) {
    let confirming = false;
    let stored = item.owned && saved(item.kind) === item.id;
    let favoriteChanged = false;
    const render = (focus = '') => {
      dialog.innerHTML = `<header class="pc-dialog-head"><span>${kinds[item.kind]}</span>${iconButton('Close preview', 'close', 'close', 'autofocus')}</header>
        <div class="pc-dialog-body"><div class="pc-detail">
          <div class="pc-detail-art">${artwork(item)}</div><div class="pc-detail-title"><h2 id="pc-item-title">${esc(item.name)}</h2>${iconButton(`Favorite ${item.name}`, 'catalog-heart', 'detail-favorite', `aria-pressed="${favorites.has(item.id)}"`)}</div>
          <span class="pc-dialog-kicker">${collections[item.series].name}</span><p>${item.description}</p>
          ${item.owned ? `<p><strong>${stored ? 'Applied to your profile' : 'In your collection'}</strong></p>` : `<dl class="pc-prices">${item.price ? `<div><dt>USD · sample price</dt><dd>${money(item.price)}</dd></div>` : ''}${item.member ? `<div><dt>${nitro() ? 'Your member price' : 'Member price'}</dt><dd>${money(item.member)}</dd></div>` : ''}${item.orbs ? `<div><dt>Tokens</dt><dd>${orbPrice(item.orbs)}</dd></div>` : ''}</dl><p>Purchases and redemptions aren’t available here.</p>`}
        </div><div class="pc-try-on">${trialProfile(item)}${item.kind === 'effect' ? button('Replay effect', 'replay') : ''}</div></div>
        <footer class="pc-dialog-footer"><p role="status">${confirming ? `Apply ${esc(item.name)} to your main profile?` : stored ? 'Your saved profile uses this item.' : 'Preview only. Your profile hasn’t changed.'}</p>
          ${button(confirming ? 'Cancel' : 'Done', confirming ? 'cancel' : 'close')}${item.owned && !stored ? button(confirming ? 'Save Changes' : 'Apply', confirming ? 'save' : 'apply', 'pc-primary') : ''}</footer>`;
      if (focus) dialog.querySelector(`[data-pc="${focus}"]`)?.focus();
    };
    dialog.onclick = event => {
      const control = event.target.closest('[data-pc]');
      if (!control) return;
      switch (control.dataset.pc) {
        case 'close': dialog.close(); break;
        case 'detail-favorite':
          toggleFavorite(item.id);
          favoriteChanged = true;
          control.setAttribute('aria-pressed', favorites.has(item.id));
          break;
        case 'replay': {
          const overlay = dialog.querySelector('.pc-effect-art');
          overlay.replaceWith(overlay.cloneNode(true));
          break;
        }
        case 'apply': confirming = true; render('save'); break;
        case 'cancel': confirming = false; render('apply'); break;
        case 'save':
          if (!confirming || !item.owned) break;
          prefs().applyCosmetic(item.kind, item.id);
          stored = saved(item.kind) === item.id;
          confirming = false;
          render('close');
          break;
      }
    };
    dialog.onclose = () => {
      dialog.onclick = null;
      if (favoriteChanged) onFavoriteChange(item.id);
      const page = dialog.parentElement;
      const trigger = page.querySelector(`[data-pc="preview"][data-id="${item.id}"]`) || page.querySelector('#pc-shop-heading');
      trigger.focus({ preventScroll: true });
    };
    render();
    dialog.showModal();
  }

  function toggleFavorite(id) {
    if (!favorites.delete(id)) favorites.add(id);
    try { localStorage.setItem(favoritesKey, JSON.stringify([...favorites])); } catch { /* Keep current-session favorites. */ }
  }

  function shopPage(root, route) {
    const params = route.params ?? {};
    const defaultView = Object.hasOwn(tabs, params.tab) ? params.tab : 'featured';
    const state = { view: defaultView, query: '', filters: true, sort: 'recent', kind: params.kind ? [params.kind] : [], flags: [], color: [], theme: [], series: params.series ?? '' };
    root.innerHTML = `<section class="pc-page" aria-labelledby="pc-shop-heading">
      <header class="bar pc-bar"><h1 id="pc-shop-heading" tabindex="-1">${icon('catalog-shop')}<span class="sr-only">Shop</span></h1><nav class="pc-shop-nav" aria-label="Shop sections">
        ${Object.entries(tabs).filter(([id]) => id !== 'favorites').map(([id, label]) => id === 'browse'
          ? `<span class="pc-browse-control"><button type="button" data-pc="tab" data-id="browse">Browse</button><button type="button" class="pc-browse-arrow" data-pc="browse-menu" aria-expanded="false" aria-controls="pc-browse-menu" aria-label="Browse categories">${icon('down')}</button></span>`
          : `<button type="button" data-pc="tab" data-id="${id}">${label}</button>`).join('')}
        <div id="pc-browse-menu" class="pc-popover" hidden>${button('All items', 'browse-all')}${Object.entries(kinds).map(([kind, label]) => `<button type="button" data-pc="browse-kind" data-id="${kind}">${label}s</button>`).join('')}</div>
      </nav><label class="pc-search">${icon('search')}<span class="sr-only">Search the Shop</span><input type="search" placeholder="Search the Shop" autocomplete="off"></label>
      ${iconButton('Favorites', 'catalog-heart', 'tab', 'data-id="favorites"')}
      ${iconButton('About Tokens', 'catalog-orb', 'orbs-info')}</header>
      <div class="pc-scroller"><div class="pc-store-body"></div></div>
      <dialog class="pc-dialog" aria-labelledby="pc-item-title"></dialog>
    </section>`;
    const page = root.firstElementChild;
    const scroller = page.querySelector('.pc-scroller');
    const body = page.querySelector('.pc-store-body');
    const search = page.querySelector('input[type=search]');
    const dialog = page.querySelector('.pc-dialog');
    const browseMenu = page.querySelector('#pc-browse-menu');
    const browseArrow = page.querySelector('[data-pc="browse-menu"]');

    function drawResults() {
      const items = visibleItems(state, state.view);
      const results = body.querySelector('.pc-results');
      const title = body.querySelector('.pc-results-count');
      title.textContent = `Results (${items.length})`;
      results.innerHTML = items.length ? grid(items) : '<p class="pc-empty">No items match. Try a different search or clear the filters.</p>';
    }

    function draw() {
      page.querySelectorAll('[data-pc="tab"]').forEach(node => {
        if (node.dataset.id === state.view) node.setAttribute('aria-current', 'page');
        else node.removeAttribute('aria-current');
      });
      if (state.view === 'featured') body.innerHTML = featured();
      if (state.view === 'browse') {
        body.innerHTML = `<div class="pc-browse"><header class="pc-results-bar"><h2 class="pc-results-count" aria-live="polite"></h2><label>Sort by <select aria-label="Sort by">${Object.entries(sorts).map(([key, label]) => `<option value="${key}"${state.sort === key ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
          <button class="pc-button" type="button" data-pc="filters" aria-expanded="${state.filters}"${state.filters ? ' aria-controls="pc-shop-filters"' : ''}>${state.filters ? 'Hide' : 'Show'} Filters ${icon('catalog-filters')}</button></header>
          ${state.series ? `<p class="pc-series">Collection: <strong>${collections[state.series].name}</strong>${button('Clear collection', 'clear-series')}</p>` : ''}
          <div class="pc-results-layout${state.filters ? ' has-filters' : ''}">${state.filters ? shopFilters(state) : ''}<div class="pc-results"></div></div></div>`;
        drawResults();
      }
      if (state.view === 'favorites') {
        const items = visibleItems(state, 'favorites');
        body.innerHTML = `<section class="pc-shelf"><h2>Favorites</h2>${items.length ? grid(items) : `<p class="pc-empty">No favorites yet. Use the heart on a Shop item to keep it here.</p>${button('Browse items', 'browse-all', 'pc-primary')}`}</section>`;
      }
      if (state.view === 'orbs') {
        const items = visibleItems(state, 'orbs');
        body.innerHTML = `<section class="pc-shelf"><div class="pc-orb-banner">${icon('catalog-orb')}<div><h2>Token Shop</h2><p>Preview profile items with sample token prices. No tokens can be spent here.</p></div></div><h3>Token Exclusives</h3>${grid(items.filter(item => !item.price), true)}<h3>Token Eligible</h3>${grid(items.filter(item => item.price), true)}</section>`;
      }
      if (state.view === 'games') body.innerHTML = `<section class="pc-shelf"><h2>Game Shops</h2><p class="pc-empty">No games are connected to this local account. In-game items and purchases aren’t available here.</p>${button('Browse profile items', 'browse-all', 'pc-primary')}</section>`;
    }

    function menu(open, focus = false) {
      browseMenu.hidden = !open;
      browseArrow.setAttribute('aria-expanded', open);
      if (focus) (open ? browseMenu.querySelector('button') : browseArrow).focus();
    }

    function filterButtons(key, value, control) {
      state[key] = state[key].includes(value) ? state[key].filter(entry => entry !== value) : [...state[key], value];
      control.setAttribute('aria-pressed', state[key].includes(value));
      if (key === 'color') control.innerHTML = state[key].includes(value) ? icon('check') : '';
      drawResults();
    }

    page.addEventListener('input', event => {
      if (event.target !== search) return;
      state.query = search.value;
      if (state.view !== 'browse') {
        state.view = 'browse';
        state.sort = 'relevance';
        draw();
        scroller.scrollTop = 0;
      } else drawResults();
    });
    page.addEventListener('change', event => {
      const control = event.target;
      if (control.matches('.pc-results-bar select')) {
        state.sort = control.value;
        drawResults();
      } else if (control.dataset.pcFilter) {
        const key = control.dataset.pcFilter;
        state[key] = control.checked ? [...state[key], control.value] : state[key].filter(value => value !== control.value);
        drawResults();
      }
    });
    page.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || browseMenu.hidden || dialog.open) return;
      event.preventDefault();
      event.stopPropagation();
      menu(false, true);
    });
    page.addEventListener('focusout', event => {
      if (event.target.closest('.pc-shop-nav') && !event.relatedTarget?.closest('.pc-shop-nav')) menu(false);
    });
    page.addEventListener('click', event => {
      if (event.target.closest('dialog')) return;
      const control = event.target.closest('[data-pc]');
      if (!event.target.closest('.pc-shop-nav')) menu(false);
      if (!control) return;
      const { pc, id, key } = control.dataset;
      switch (pc) {
        case 'tab':
          if (state.view !== id) {
            if (id === defaultView) {
              search.value = state.query = '';
              state.view = defaultView;
              draw();
              scroller.scrollTop = 0;
            } else shop(id);
          }
          menu(false);
          break;
        case 'browse-menu': menu(browseMenu.hidden, true); break;
        case 'browse-all':
          if (defaultView === 'browse' && !params.kind && !params.series) {
            state.view = 'browse';
            state.series = state.query = search.value = '';
            for (const key of ['kind', 'flags', 'color', 'theme']) state[key] = [];
            menu(false, true);
            draw();
          } else shop('browse');
          break;
        case 'browse-kind':
          if (params.kind === id && defaultView === 'browse') {
            state.kind = [id];
            menu(false, true);
            draw();
          } else openShop(id);
          break;
        case 'collection': shop('browse', { series: id }); break;
        case 'clear-series': state.series = ''; draw(); body.querySelector('select').focus(); break;
        case 'filters': state.filters = !state.filters; draw(); body.querySelector('[data-pc="filters"]').focus(); break;
        case 'filter': filterButtons(key, id, control); break;
        case 'clear-filters':
          for (const key of ['kind', 'flags', 'color', 'theme']) state[key] = [];
          draw();
          body.querySelector('[data-pc="clear-filters"]').focus();
          break;
        case 'favorite':
          toggleFavorite(id);
          if (state.view === 'favorites') {
            draw();
            (body.querySelector('[data-pc="favorite"], [data-pc="browse-all"]') || page.querySelector('#pc-shop-heading')).focus();
          } else control.setAttribute('aria-pressed', favorites.has(id));
          break;
        case 'preview':
          preview(dialog, inventory.get(id), changed => {
            if (state.view === 'favorites' && !favorites.has(changed)) draw();
            else body.querySelector(`[data-pc="favorite"][data-id="${changed}"]`)?.setAttribute('aria-pressed', favorites.has(changed));
          });
          break;
        case 'orbs-info': infoDialog(dialog, 'About Tokens', 'Tokens come from eligible Quests. This local catalog shows example token prices but can’t check a live balance or spend tokens.', control); break;
      }
    });
    draw();
    page.captureCatalog = () => ({ state: { ...state }, scroll: scroller.scrollTop });
    page.restoreCatalog = snapshot => {
      if (!snapshot) return;
      Object.assign(state, snapshot.state);
      search.value = state.query;
      draw();
      scroller.scrollTop = snapshot.scroll;
    };
  }

  function infoDialog(dialog, title, text, origin) {
    dialog.innerHTML = `<header class="pc-dialog-head"><h2 id="pc-item-title">${title}</h2>${iconButton('Close details', 'close', 'close', 'autofocus')}</header><div class="pc-info-body">${text}</div><footer class="pc-dialog-footer">${button('Done', 'close')}</footer>`;
    dialog.onclick = event => { if (event.target.closest('[data-pc="close"]')) dialog.close(); };
    dialog.onclose = () => { dialog.onclick = null; origin.focus({ preventScroll: true }); };
    dialog.showModal();
  }

  const perkCards = [
    { title: '2 Server Boosts', word: '2', art: 'boost', description: 'Support your favorite servers with two Boosts included in Plus.', action: 'Server Boost', section: 'boost' },
    { title: 'More ways to personalize', word: '✦', art: 'profile', description: 'Use animated avatars, profile themes, and per-server profiles.', action: 'Edit Profiles', section: 'profiles' },
    { title: 'Special Member Pricing', word: '%', art: 'pricing', description: 'See member prices on select avatar decorations, nameplates, and profile effects.', action: 'Go to Shop', section: 'shop' }
  ];

  function nitroPage(root) {
    const member = nitro();
    root.innerHTML = `<section class="pc-page pc-nitro" aria-labelledby="pc-nitro-heading"><div class="pc-scroller"><div class="pc-nitro-content">
      <section class="pc-nitro-hero"><div class="pc-nitro-stars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        <h1 id="pc-nitro-heading" tabindex="-1">${member ? 'Welcome to Your Membership Home' : 'Explore Membership'}</h1>
        ${button('View Plans', 'plans', 'pc-nitro-button')}
        <div class="pc-nitro-member"><div class="pc-member-mark">${icon('catalog-nitro')}</div><div><h2>${member ? 'Membership Plus' : 'No active membership'}</h2><p>${member ? 'Your membership is active for this local account.' : 'Compare what’s included in Membership Plus and Basic.'}</p></div>${button('Subscriptions', 'subscriptions', 'pc-bright')}</div>
      </section>
      <section class="pc-nitro-perks"><h2>${member ? 'Explore Your Member Perks' : 'Explore Member Perks'}</h2><div class="pc-perk-grid">
        ${perkCards.map(perk => `<article><h3>${perk.title}</h3><p>${perk.description}</p><div class="pc-perk-art pc-perk-${perk.art}" aria-hidden="true"><span>${perk.word}</span></div>${member || perk.section === 'shop' ? button(perk.action, perk.section) : ''}</article>`).join('')}
      </div><div class="pc-nitro-note"><h2>Member Rewards</h2><p>Partner offers vary by region and account. Codes, trial sharing, and redemptions aren’t connected in this local example.</p></div></section>
    </div></div><dialog class="pc-dialog pc-info-dialog" aria-labelledby="pc-item-title"></dialog></section>`;
    const page = root.firstElementChild;
    const scroller = page.querySelector('.pc-scroller');
    const dialog = page.querySelector('dialog');
    page.onclick = event => {
      if (event.target.closest('dialog')) return;
      const control = event.target.closest('[data-pc]');
      if (!control) return;
      const { pc } = control.dataset;
      if (pc === 'shop') openShop();
      else if (pc === 'plans') infoDialog(dialog, 'Compare membership plans', `<div class="pc-plan-grid"><article><h3>Basic</h3><ul><li>Custom emoji and stickers</li><li>Uploads up to 50 MB</li><li>Custom video backgrounds</li></ul></article><article><h3>Plus${member ? ' · Current plan' : ''}</h3><ul><li>Uploads up to 1 GB and HD streaming</li><li>2 Server Boosts</li><li>Profile customization and Shop perks</li></ul></article></div><p>No subscriptions can be started or changed here.</p>`, control);
      else prefs().open(pc);
    };
    page.captureCatalog = () => scroller.scrollTop;
    page.restoreCatalog = position => { scroller.scrollTop = position ?? 0; };
  }

  document.addEventListener('channelchat:preferences', () => {
    for (const card of document.querySelectorAll('.pc-page [data-pc-item]')) {
      const item = inventory.get(card.dataset.pcItem);
      if (item.owned) card.querySelector('.pc-item-price').textContent = itemCost(item);
    }
  });

  window.ChannelChatPersonalCatalog = {
    cosmetic: id => inventory.get(id),
    collection: () => catalog.filter(item => item.owned),
    openShop
  };

  for (const [id, title, render] of [['nitro', 'Membership', nitroPage], ['shop', 'Shop', shopPage]]) {
    const glyph = `catalog-${id}`;
    chat.register({
      id, title, icon: glyph, render, home: true,
      actions: [{ area: 'home', label: title, icon: glyph, open: () => id === 'shop' ? openShop() : chat.navigate({ destination: id }) }],
      capture: root => root.firstElementChild?.captureCatalog(),
      restore: (root, snapshot) => root.firstElementChild?.restoreCatalog(snapshot)
    });
  }
})();
