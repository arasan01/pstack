(() => {
  const {places, layers, categories} = window.GreywaterAtlas;
  const capabilities = {
    ny: {bookmarks:true, dark:true},
    noaa: {bookmarks:true, search:true, layers:true, intro:true, fullscreen:true, location:true},
    maryland: {search:true, legend:true}
  };
  const defaultBookmarks = ['sentinel','ferry','canal','survey-title'];
  const glyphs = {
    home:'<path d="M2 7.6 8 2l6 5.6M4 7v7h3v-4h2v4h3V7"/>',
    plus:'<path d="M3 8h10M8 3v10"/>', minus:'<path d="M3 8h10"/>',
    bookmarks:'<path d="M4 2h8v12l-4-3-4 3z"/>',
    chevrons:'<path d="m3.5 4 4 4-4 4m5-8 4 4-4 4"/>',
    search:'<circle cx="6.6" cy="6.6" r="4.2"/><path d="m9.6 9.6 4 4"/>',
    locate:'<circle cx="8" cy="8" r="4.2"/><circle cx="8" cy="8" r="1.2"/><path d="M8 1v2.5M8 12.5V15M1 8h2.5m9 0H15"/>',
    information:'<circle cx="8" cy="8" r="6"/><path d="M8 7.3v4m0-6.8v.2"/>',
    fullscreen:'<path d="M6 2H2v4m8-4h4v4m0 4v4h-4m-4 0H2v-4"/>',
    exit:'<path d="M2 6h4V2m8 4h-4V2m0 12v-4h4M6 14v-4H2"/>',
    layers:'<path d="M1.8 6 8 2.7 14.2 6 8 9.4zM2 9l6 3.2L14 9m-12 3 6 3.2 6-3.2"/>',
    legend:'<path d="M7 4h7M7 8h7m-7 4h7M2 3h2v2H2zm0 4h2v2H2zm0 4h2v2H2z"/>',
    eye:'<path d="M1.5 8c3.4-5.4 9.6-5.4 13 0-3.4 5.4-9.6 5.4-13 0z"/><circle cx="8" cy="8" r="1.7"/>',
    hide:'<path d="M1.5 8c3.4-5.4 9.6-5.4 13 0-3.4 5.4-9.6 5.4-13 0zM2.2 2.2l11.6 11.6"/>',
    more:'<circle cx="3" cy="8" r=".75"/><circle cx="8" cy="8" r=".75"/><circle cx="13" cy="8" r=".75"/>',
    close:'<path d="m4 4 8 8m0-8-8 8"/>',
    dock:'<rect x="2" y="3" width="12" height="10"/><path d="M10 3v10M3.8 5.4H8"/>',
    undock:'<rect x="2" y="3" width="12" height="10"/><path d="M4 5v5h6"/>',
    down:'<path d="m4 6 4 4 4-4"/>', up:'<path d="m4 10 4-4 4 4"/>'
  };
  const icon = name => `<svg class="reader-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const name = (node, value) => { node.setAttribute('aria-label',value); node.title = value; };
  const button = (label, glyph, action, className = 'reader-tool') => {
    const node = element('button',className);
    node.type = 'button';
    if (glyph) { name(node,label); node.innerHTML = icon(glyph); }
    else node.textContent = label;
    node.addEventListener('click',action);
    return node;
  };
  let serial = 0;

  function mountReaderControls({root, viewport, worldToScreen, commands}) {
    const publications = viewport.querySelector('.reader-publications');
    const chrome = element('div','reader-controls');
    const message = element('p','reader-live');
    message.setAttribute('role','status');
    viewport.append(chrome,message);
    const id = `reader-ui-${++serial}`;
    let profile, view, ui;
    let pendingSearch, popupOrigin, lastPopupMode, lastPlace, lastPanel;
    const report = text => { message.textContent = text; };
    const focus = node => node?.focus({preventScroll:true});
    const narrow = window.matchMedia('(max-width: 560px)');
    const isOpen = entry => entry && !entry.body.hidden;
    const returnFocus = node => focus(node?.getClientRects().length ? node : viewport.querySelector('.map-viewport'));

    function syncPopover(entry, open) {
      entry.body.hidden = !open;
      entry.toggle.setAttribute('aria-expanded',String(open));
      if (!open && entry.key === 'layers') closeReposition();
      if (entry.key === 'bookmarks') {
        name(entry.toggle,open ? 'Close bookmarks' : 'Open bookmarks');
        entry.toggle.innerHTML = icon(open ? 'chevrons' : 'bookmarks');
      }
      if (open) lastPanel = entry;
      else if (lastPanel === entry) lastPanel = null;
      positionPopup();
    }
    function togglePanel(entry) {
      const open = !isOpen(entry);
      if (open && entry.key === 'bookmarks' && isOpen(ui.search)) syncPopover(ui.search,false);
      if (open && entry.key === 'search' && isOpen(ui.bookmarks)) syncPopover(ui.bookmarks,false);
      syncPopover(entry,open);
      if (open && entry.key === 'search') focus(ui.query);
    }
    function panel(key, title, glyph, parent, startOpen = false) {
      const body = element('section',`reader-panel reader-panel-${key}`);
      body.id = `${id}-${key}`;
      body.setAttribute('aria-label',title);
      const entry = {key,body};
      entry.toggle = button(title,glyph,() => togglePanel(entry));
      entry.toggle.setAttribute('aria-controls',body.id);
      entry.toggle.dataset.panel = key;
      const label = element('h2','reader-panel-label',title);
      const close = button(`Close ${title.toLowerCase()} panel`,'close',() => {
        syncPopover(entry,false);
        focus(entry.toggle);
      });
      const header = element('div','reader-panel-heading');
      header.append(label,close);
      body.append(header);
      parent.append(entry.toggle);
      chrome.append(body);
      syncPopover(entry,startOpen);
      return entry;
    }

    function createBookmarks(parent) {
      const entry = panel('bookmarks','Bookmarks','bookmarks',parent);
      const list = element('ul','reader-bookmark-list');
      const atlas = viewport.querySelector('.map-viewport defs [id$="-historic"]');
      const ids = profile.bookmarks ?? (profile.id === 'ny' ? defaultBookmarks : defaultBookmarks.slice(0,3));
      for (const placeId of ids) {
        const place = places[placeId];
        if (!place) continue;
        const item = element('li');
        const bookmark = button(place.name,null,() => commands.jump(placeId),'reader-bookmark');
        if (atlas) {
          const thumb = document.createElementNS('http://www.w3.org/2000/svg','svg');
          const [x,y] = place.point;
          thumb.setAttribute('viewBox',`${x-88} ${y-88} 176 176`);
          thumb.setAttribute('aria-hidden','true');
          thumb.setAttribute('class','reader-bookmark-thumb');
          const art = document.createElementNS('http://www.w3.org/2000/svg','use');
          art.setAttribute('href',`#${atlas.id}`);
          thumb.append(art);
          bookmark.prepend(thumb);
        }
        item.append(bookmark); list.append(item);
      }
      entry.body.append(list);
      return entry;
    }

    function createSearch(parent) {
      const entry = panel('search','Search','search',parent);
      const form = element('form','reader-search-form');
      form.setAttribute('role','search');
      const query = element('input','reader-search-input');
      query.type = 'search';
      query.placeholder = 'Find address or place';
      query.autocomplete = 'off';
      query.setAttribute('aria-label','Find address or place');
      const clear = button('Clear search','close',() => {
        query.value = ''; updateCandidates(); focus(query);
      });
      const submit = element('button','reader-tool');
      submit.type = 'submit';
      name(submit,'Submit search');
      submit.innerHTML = icon('search');
      const results = element('ul','reader-search-results');
      results.setAttribute('aria-label','Search results');
      const error = element('p','reader-search-note');
      error.setAttribute('role','status');
      const locate = capabilities[profile.id].location ? button('Use current location',null,() => {
        error.textContent = 'Current location is unavailable in this offline map. Search by place name or use Bookmarks instead.';
      },'reader-locate') : null;
      if (locate) locate.prepend(document.createRange().createContextualFragment(icon('locate')));
      let matches = [];
      const index = Object.values(places).filter(place => place.polygon).map(place => [place,`${place.name} ${place.aliases.join(' ')} ${place.attributes.District}`.toLowerCase()]);
      function select(place) {
        pendingSearch = place.id;
        syncPopover(entry,false);
        commands.selectPlace(place.id);
        focus(ui.popup?.close);
        report(`Selected ${place.name}.`);
      }
      function updateCandidates() {
        const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        matches = terms.length ? index.filter(([,text]) => terms.every(term => text.includes(term))).map(([place]) => place) : [];
        results.replaceChildren();
        clear.hidden = !query.value;
        error.textContent = terms.length && !matches.length ? `No places matched “${query.value.trim()}”. Try a different name.` : '';
        for (const place of matches) {
          const item = element('li');
          const result = button(place.name,null,() => select(place),'reader-result');
          result.dataset.placeResult = place.id;
          result.append(element('small','',place.attributes.District));
          item.append(result); results.append(item);
        }
      }
      query.addEventListener('input',updateCandidates);
      form.addEventListener('submit',event => {
        event.preventDefault();
        if (matches.length === 1) select(matches[0]);
        else if (matches.length > 1) focus(results.querySelector('button'));
        else if (!query.value.trim()) focus(query);
      });
      entry.body.addEventListener('keydown',event => {
        if (!['ArrowDown','ArrowUp'].includes(event.key) || (event.target !== query && !results.contains(event.target))) return;
        const buttons = [...results.querySelectorAll('button')];
        if (!buttons.length) return;
        const position = buttons.indexOf(event.target);
        const next = event.key === 'ArrowDown' ? buttons[position+1] ?? buttons[0] : buttons[position-1] ?? query;
        event.preventDefault(); focus(next);
      });
      form.append(query,clear,submit);
      entry.body.append(form,results,error);
      if (locate) entry.body.append(locate);
      updateCandidates();
      ui.query = query;
      return entry;
    }

    function createLayers(parent) {
      const entry = panel('layers','Layers','layers',parent,true);
      const list = element('ul','reader-layer-list');
      const rows = new Map();
      for (const [layerId,layer] of Object.entries(layers)) {
        const row = element('li','reader-layer');
        const head = element('div','reader-layer-head');
        const details = element('div','reader-layer-details');
        details.id = `${id}-key-${layerId}`;
        details.hidden = true;
        const swatch = element('span','reader-swatch');
        swatch.style.setProperty('--swatch',layer.color);
        details.append(swatch,element('span','',layer.description));
        const expand = button(`Expand ${layer.name}`,'chevrons',() => {
          details.hidden = !details.hidden;
          expand.setAttribute('aria-expanded',String(!details.hidden));
          name(expand,`${details.hidden ? 'Expand' : 'Collapse'} ${layer.name}`);
          positionPopup();
        });
        expand.setAttribute('aria-controls',details.id);
        expand.setAttribute('aria-expanded','false');
        const visible = button(`Show ${layer.name}`,'eye',() => {
          const current = view.visibleLayers.includes(layerId);
          commands.setLayer(layerId,!current);
          report(`${layer.name} ${current ? 'hidden' : 'shown'}.`);
        });
        const options = element('div','reader-layer-reposition');
        options.id = `${id}-reposition-${layerId}`;
        options.hidden = true;
        const trigger = button(`Reposition ${layer.name}`,'more',() => {
          const open = options.hidden;
          closeReposition();
          options.hidden = !open;
          trigger.setAttribute('aria-expanded',String(open));
          if (open) {ui.reposition = {options,trigger}; focus(options.querySelector('button:not(:disabled)'));}
        });
        trigger.setAttribute('aria-controls',options.id);
        trigger.setAttribute('aria-expanded','false');
        const step = delta => {
          const next = view.layerOrder.indexOf(layerId)+delta;
          closeReposition();
          commands.reorderLayer(layerId,next);
          focus(trigger);
          report(`${layer.name} moved to position ${next+1}.`);
        };
        const up = button('Move up',null,() => step(-1),'reader-reposition-item');
        const down = button('Move down',null,() => step(1),'reader-reposition-item');
        options.append(up,down);
        head.append(expand,visible,element('span','reader-layer-name',layer.name),trigger);
        row.append(head,details,options);
        rows.set(layerId,{row,visible,up,down});
      }
      entry.body.append(list);
      ui.layerRows = rows; ui.layerList = list;
      return entry;
    }
    function closeReposition(restore = false) {
      if (!ui?.reposition) return;
      const {options,trigger} = ui.reposition;
      options.hidden = true; trigger.setAttribute('aria-expanded','false');
      ui.reposition = null;
      if (restore) focus(trigger);
    }
    function paintLayers() {
      const list = ui.layerList;
      if (!list) return;
      const focused = list.contains(document.activeElement) ? document.activeElement : null;
      view.layerOrder.forEach((layerId,index) => {
        const {row,visible,up,down} = ui.layerRows.get(layerId);
        if (list.children[index] !== row) list.insertBefore(row,list.children[index] ?? null);
        const shown = view.visibleLayers.includes(layerId);
        visible.innerHTML = icon(shown ? 'eye' : 'hide');
        name(visible,`${shown ? 'Hide' : 'Show'} ${layers[layerId].name}`);
        visible.setAttribute('aria-pressed',String(shown));
        up.disabled = index === 0;
        down.disabled = index === view.layerOrder.length-1;
      });
      if (focused && document.activeElement !== focused) focus(focused);
    }

    function createLegend(parent) {
      const entry = panel('legend','Legend','legend',parent,true);
      entry.body.append(element('h3','reader-legend-title','Regional condition'));
      const list = element('ul','reader-legend-list');
      for (const category of Object.values(categories)) {
        const item = element('li');
        const swatch = element('span','reader-swatch');
        swatch.style.setProperty('--swatch',category.color);
        swatch.style.setProperty('--stroke',category.line);
        item.append(swatch,element('span','',category.name)); list.append(item);
      }
      entry.body.append(list);
      return entry;
    }

    function intro() {
      const dialog = element('dialog','reader-intro');
      const title = element('h2','',profile.title || 'Greywater Valley Sea Level Rise');
      title.id = `${id}-intro-title`;
      dialog.setAttribute('aria-labelledby',title.id);
      const close = button('Close introduction','close',() => dialog.close());
      const head = element('div','reader-intro-head');
      head.append(title,close);
      const body = element('div','reader-intro-body');
      body.append(
        element('p','','Compare potential inundation along Greywater Valley’s shore and public access routes.'),
        element('p','','Drag the swipe handle to reveal the study’s water-level scenarios. In Layers, show or hide the 1, 3 or 6 ft scenarios independently, and change which one is on top.'),
        element('p','','These are illustrated scenarios, not official estimates or navigation guidance.')
      );
      const actions = element('div','reader-intro-actions');
      const preference = element('label');
      const checkbox = element('input'); checkbox.type = 'checkbox'; checkbox.checked = Boolean(view.skipIntroduction);
      preference.append(checkbox,document.createTextNode(' Do not show this introduction again'));
      checkbox.addEventListener('change',() => commands.skipIntroduction(checkbox.checked));
      const accepted = button('Got it!',null,() => dialog.close(),'reader-primary');
      actions.append(preference,accepted); dialog.append(head,body,actions);
      const information = button('Information','information',() => {
        dialog.showModal(); focus(accepted);
      });
      dialog.addEventListener('close',() => focus(information));
      chrome.append(dialog);
      if (!view.skipIntroduction) {dialog.showModal(); focus(accepted);}
      return information;
    }
    async function fullscreen() {
      try {
        if (document.fullscreenElement === root) await document.exitFullscreen();
        else await root.requestFullscreen();
      } catch {
        const text = 'Fullscreen is unavailable in this browser window.';
        ui.fullscreenNotice.textContent = text;
        report(text);
        focus(ui.fullscreen);
      }
    }
    function paintFullscreen() {
      if (!ui?.fullscreen) return;
      const active = document.fullscreenElement === root;
      ui.fullscreen.innerHTML = icon(active ? 'exit' : 'fullscreen');
      name(ui.fullscreen,active ? 'Exit fullscreen' : 'Fullscreen');
      ui.fullscreen.setAttribute('aria-pressed',String(active));
      if (active || ui.wasFullscreen) ui.fullscreenNotice.textContent = '';
      ui.wasFullscreen = active;
    }

    function createPopup() {
      const shell = element('section','reader-popup');
      shell.hidden = true;
      const header = element('div','reader-popup-heading');
      const title = element('h2'); title.id = `${id}-popup-title`;
      shell.setAttribute('aria-labelledby',title.id);
      const toolbar = element('div','reader-popup-buttons');
      const dock = button('Dock','dock',() => changePopup(!view.popupMode.startsWith('docked'),view.popupMode.endsWith('collapsed')));
      const collapse = button('Collapse','up',() => changePopup(view.popupMode.startsWith('docked'),!view.popupMode.endsWith('collapsed')));
      const close = button('Close','close',closePopup);
      toolbar.append(dock,collapse,close); header.append(title,toolbar);
      const body = element('div','reader-popup-body');
      body.id = `${id}-popup-body`;
      collapse.setAttribute('aria-controls',body.id);
      const data = element('dl','reader-popup-data');
      const zoom = button('Zoom to',null,() => commands.zoomToPlace(view.selectedPlaceId),'reader-zoom-to');
      body.append(data,zoom); shell.append(header,body); chrome.append(shell);
      return {shell,title,dock,collapse,close,body,data};
    }
    function changePopup(docked, collapsed) {
      commands.setPopup(`${docked ? 'docked' : 'anchored'}${collapsed ? '-collapsed' : ''}`);
    }
    function closePopup() {
      const origin = popupOrigin;
      commands.closePopup();
      if (origin?.source === 'search' && ui.search) {
        syncPopover(ui.search,true);
        focus(ui.search.body.querySelector(`[data-place-result="${origin.id}"]`) ?? ui.query);
      } else returnFocus(origin);
      popupOrigin = null;
    }
    function paintPopup() {
      const popup = ui.popup;
      if (!popup) return;
      const place = places[view.selectedPlaceId];
      const mode = view.popupMode;
      const visible = Boolean(place && mode);
      popup.shell.hidden = !visible;
      chrome.classList.toggle('reader-has-popup',visible);
      if (!visible) { lastPlace = undefined; lastPopupMode = undefined; return; }
      const focused = document.activeElement;
      if (pendingSearch === place.id) {
        popupOrigin = {source:'search',id:place.id};
        pendingSearch = null;
      } else if (focused?.classList.contains('map-feature-target') && focused.dataset.placeId === place.id) {
        popupOrigin = focused;
      } else if (lastPlace !== place) {
        popupOrigin = viewport.querySelector(`.map-feature-target[data-place-id="${place.id}"]`);
      }
      if (lastPlace !== place) {
        popup.title.textContent = place.name;
        const category = profile.id === 'maryland' && categories[place.category];
        const attributes = [['Status',category?.name],...Object.entries(place.attributes)].filter(([,value]) => value);
        popup.data.replaceChildren(...attributes.map(([key,value]) => {
          const row = element('div'); row.append(element('dt','',key),element('dd','',value)); return row;
        }));
        lastPlace = place;
        if (popupOrigin === focused && focused?.matches('.map-feature-target')) focus(popup.close);
      }
      if (lastPopupMode !== mode) {
        const docked = mode.startsWith('docked'), collapsed = mode.endsWith('collapsed');
        popup.shell.classList.toggle('reader-popup-docked',docked);
        popup.body.hidden = collapsed;
        popup.dock.innerHTML = icon(docked ? 'undock' : 'dock');
        name(popup.dock,docked ? 'Undock' : 'Dock');
        popup.collapse.innerHTML = icon(collapsed ? 'down' : 'up');
        name(popup.collapse,collapsed ? 'Expand' : 'Collapse');
        popup.collapse.setAttribute('aria-expanded',String(!collapsed));
        lastPopupMode = mode;
      }
      positionPopup();
    }
    function positionPopup() {
      const shell = ui?.popup?.shell;
      if (!shell || shell.hidden) return;
      shell.removeAttribute('data-positioned');
      shell.style.removeProperty('--popup-x'); shell.style.removeProperty('--popup-y'); shell.style.removeProperty('--popup-tail');
      shell.removeAttribute('data-tail');
      if (narrow.matches || shell.classList.contains('reader-popup-docked')) return;
      const subject = places[view.selectedPlaceId];
      if (!subject) return;
      const bounds = viewport.getBoundingClientRect();
      const w = shell.offsetWidth, h = shell.offsetHeight;
      const {x,y} = worldToScreen(subject.point);
      const inset = 12, gap = 12;
      const visiblePanels = [...chrome.querySelectorAll('.reader-panel:not([hidden]),.reader-map-tools,.reader-corner-tools,.reader-panel-tools')].map(panel => panel.getBoundingClientRect());
      visiblePanels.push(publications.getBoundingClientRect());
      const inside = (left,top) => left >= inset && top >= inset && left+w <= bounds.width-inset && top+h <= bounds.height-28;
      const overlaps = (left,top) => visiblePanels.some(overlay => left+bounds.left < overlay.right+6 && left+bounds.left+w > overlay.left-6 && top+bounds.top < overlay.bottom+6 && top+bounds.top+h > overlay.top-6);
      const horizontal = Math.max(inset,Math.min(bounds.width-inset-w,x-w/2));
      const vertical = Math.max(inset,Math.min(bounds.height-28-h,y-h/2));
      const candidates = [
        [horizontal,y-h-gap,'bottom',x-horizontal],
        [horizontal,y+gap,'top',x-horizontal],
        [x+gap,vertical,'left',y-vertical],
        [x-w-gap,vertical,'right',y-vertical],
        [bounds.width-w-inset,inset,'none',0],
        [inset,bounds.height-h-34,'none',0]
      ];
      const position = candidates.find(([left,top]) => inside(left,top) && !overlaps(left,top));
      if (!position) return;
      const [left,top,tail,tailPosition] = position;
      shell.dataset.positioned = '';
      shell.style.setProperty('--popup-x',`${left}px`);
      shell.style.setProperty('--popup-y',`${top}px`);
      if (tail !== 'none' && tailPosition > 9 && tailPosition < (['top','bottom'].includes(tail) ? w : h)-9) {
        shell.dataset.tail = tail;
        shell.style.setProperty('--popup-tail',`${tailPosition}px`);
      }
    }

    function build() {
      const previousIntro = chrome.querySelector('dialog[open]');
      if (previousIntro) previousIntro.close();
      chrome.replaceChildren();
      ui = {};
      popupOrigin = pendingSearch = lastPlace = lastPopupMode = lastPanel = null;
      report('');
      chrome.className = `reader-controls${capabilities[profile.id].dark ? ' reader-dark' : ''}`;
      const left = element('div','reader-map-tools');
      left.setAttribute('role','group'); left.setAttribute('aria-label','Map navigation');
      const zoom = element('div','reader-zoom');
      zoom.append(button('Zoom in','plus',() => commands.zoom(1.25)),button('Zoom out','minus',() => commands.zoom(.8)));
      left.append(button('Home','home',() => commands.home()),zoom);
      const right = element('div','reader-corner-tools');
      const lower = element('div','reader-panel-tools');
      chrome.append(left,right,lower);
      if (profile.attribution) chrome.append(element('div','reader-attribution',profile.attribution));
      const config = capabilities[profile.id];
      if (config.bookmarks) ui.bookmarks = createBookmarks(right);
      if (config.search) ui.search = createSearch(right);
      if (config.intro) right.append(intro());
      if (config.fullscreen) {
        ui.fullscreen = button('Fullscreen','fullscreen',fullscreen);
        ui.fullscreenNotice = element('p','reader-fullscreen-notice');
        right.append(ui.fullscreen);
        chrome.append(ui.fullscreenNotice);
        paintFullscreen();
      }
      if (config.layers) ui.layers = createLayers(lower);
      if (config.legend) ui.legend = createLegend(lower);
      if (config.search) ui.popup = createPopup();
    }

    document.addEventListener('fullscreenchange',paintFullscreen);
    document.addEventListener('pointerdown',event => {
      if (ui?.reposition && !ui.reposition.options.contains(event.target) && !ui.reposition.trigger.contains(event.target)) closeReposition();
    });
    root.addEventListener('keydown',event => {
      if (event.defaultPrevented || event.key !== 'Escape' || chrome.querySelector('dialog[open]')) return;
      if (ui?.reposition) closeReposition(true);
      else {
        const activePanel = [ui?.bookmarks,ui?.search,ui?.layers,ui?.legend].find(entry => isOpen(entry) && (entry.body.contains(event.target) || entry.toggle === event.target));
        if (activePanel) {syncPopover(activePanel,false); focus(activePanel.toggle);}
        else if (ui?.popup && !ui.popup.shell.hidden) closePopup();
        else if (isOpen(lastPanel)) { const panel = lastPanel; syncPopover(panel,false); focus(panel.toggle); }
        else return;
      }
      event.preventDefault();
    });
    const resize = new ResizeObserver(positionPopup);
    resize.observe(viewport);
    resize.observe(publications);
    function render(nextProfile,nextView) {
      const changed = profile?.id !== nextProfile.id;
      profile = nextProfile; view = nextView;
      if (changed) build();
      paintLayers(); paintPopup();
    }
    return {render};
  }
  window.mountReaderControls = mountReaderControls;
})();
