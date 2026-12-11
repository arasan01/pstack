(() => {
  'use strict';

  const kinds = { folder: 'Folder', audio: 'WAV audio', text: 'Plain text', image: 'Image', alias: 'Alias' };
  const views = { icon: 'as Icons', list: 'as List', column: 'as Columns', gallery: 'as Gallery' };
  const groups = { none: 'None', kind: 'Kind', date: 'Date Modified', tags: 'Tags' };
  const sorts = { name: 'Name', date: 'Date Modified', kind: 'Kind', size: 'Size' };
  const fields = { name: 'Name', kind: 'Kind', date: 'Date Modified', tag: 'Tag' };
  const baseFavorites = ['applications', 'desktop', 'documents', 'downloads', 'studio', 'project', 'delivery'];
  const normalize = text => text.normalize('NFC').toLocaleLowerCase('en-US');
  const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  const formatDate = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const formatSize = size => size < 1000 ? `${size} bytes` : `${Math.round(size / 1000)} KB`;
  const option = (value, label = value) => new Option(label, value);
  const svgNS = 'http://www.w3.org/2000/svg';
  const icons = {
    folder: 'M2 6V4h6l2 2h8v11H2Z', audio: 'M8 15V6l8-2v9M8 7l8-2M8 15c0 2-5 3-5 0s5-4 5-1m8-1c0 2-5 3-5 0s5-4 5-1',
    text: 'M5 2.5h7L16 7v10.5H5Zm7 0V7h4M7.5 10h6m-6 2.5h6m-6 2.5H12',
    image: 'M3 4h14v12H3Zm0 9 4-4 3 3 3-4 4 5M8 7h.1', alias: 'M5 2.5h7L16 7v10.5H5Zm7 0V7h4m-8 7 4-4m-3 0h3v3',
    recents: 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM10 5v5l3 2', shared: 'M7 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm6-4a2 2 0 1 1 0 4M2 16v-2c0-4 10-4 10 0v2Zm12-5c3 0 4 1 4 3v2h-3',
    applications: 'm3 15 7-12 7 12M3 11h14', desktop: 'M2 4h16v10H2Zm5 13h6m-3-3v3', documents: 'M5 2.5h7L16 7v10.5H5Zm7 0V7h4M8 10h5m-5 3h5',
    downloads: 'M10 3v10m-4-4 4 4 4-4M3 13v4h14v-4', root: 'M4 4h12l2 9v3H2v-3Zm-2 9h16m-4 1.5h.1', trash: 'M3 5h14m-12 0 1 12h8l1-12M8 5V3h4v2m-3 3v6m2-6v6',
    smart: 'M2 6V4h6l2 2h8v11H2Zm8 3v5m-2.5-2.5h5', search: 'M12 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-1 3 5 5', home: 'm2 10 8-7 8 7M5 8v9h10V8m-6 9v-5h2v5',
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, action, className = 'fb-nav-button') {
    const node = element('button', className, text);
    node.type = 'button';
    if (action) node.addEventListener('click', action);
    return node;
  }

  function icon(kind, large = false) {
    const node = document.createElementNS(svgNS, 'svg');
    node.setAttribute('viewBox', '0 0 20 20');
    node.setAttribute('aria-hidden', 'true');
    node.setAttribute('class', `fb-nav-icon fb-nav-icon-${kind}${large ? ' is-large' : ''}`);
    if (large && kind === 'folder') {
      const back = document.createElementNS(svgNS, 'path');
      back.setAttribute('class', 'fb-folder-back');
      back.setAttribute('d', 'M2 15.5V5a1.3 1.3 0 0 1 1.3-1.3h4.5l2 2.1h6.9A1.3 1.3 0 0 1 18 7v8.5Z');
      const face = document.createElementNS(svgNS, 'path');
      face.setAttribute('class', 'fb-folder-face');
      face.setAttribute('d', 'M2 8.6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6.9a1.3 1.3 0 0 1-1.3 1.3H3.3A1.3 1.3 0 0 1 2 15.5Z');
      node.append(back, face);
    } else {
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', icons[kind] || icons.folder);
      node.append(path);
    }
    return node;
  }

  // Local syntax: implicit AND, explicit AND/OR/NOT, parentheses and quoted phrases.
  function queryMatcher(query, matchField) {
    const tokens = query.match(/(?:[\p{L}]+:)?"(?:[^"\\]|\\.)*"|[()]|[^\s()"]+|"/gu) || [];
    let index = 0;
    const is = token => tokens[index]?.toUpperCase() === token;
    function atom() {
      if (is('NOT')) {
        index += 1;
        const term = atom();
        return entry => !term(entry);
      }
      if (is('(')) {
        index += 1;
        const term = either();
        if (!is(')')) throw new Error('Close the group with a right parenthesis.');
        index += 1;
        return term;
      }
      if (index >= tokens.length || is(')') || is('OR') || is('AND')) throw new Error('Enter a search term after the operator.');
      const token = tokens[index++];
      const tagged = /^(name|kind|date|tags?):(.*)$/iu.exec(token);
      const field = tagged?.[1].toLowerCase().replace(/^tags$/, 'tag') || 'name';
      let value = tagged ? tagged[2] : token;
      if (value.startsWith('"')) {
        if (value.length < 2 || !value.endsWith('"')) throw new Error('Close the quoted phrase.');
        value = value.slice(1, -1).replace(/\\(["\\])/gu, '$1');
      }
      if (!value) throw new Error('Enter a value for the search term.');
      return entry => matchField(entry, field, value);
    }
    function both() {
      const terms = [atom()];
      while (index < tokens.length && !is(')') && !is('OR')) {
        if (is('AND')) index += 1;
        terms.push(atom());
      }
      return entry => terms.every(term => term(entry));
    }
    function either() {
      const terms = [both()];
      while (is('OR')) { index += 1; terms.push(both()); }
      return entry => terms.some(term => term(entry));
    }
    if (!tokens.length) return () => true;
    const match = either();
    if (index !== tokens.length) throw new Error('Remove the unmatched right parenthesis.');
    return match;
  }

  function matchField(entry, field, value, relation = 'contains') {
    const key = normalize(value.trim());
    if (!key) return true;
    if (field === 'kind') return key === entry.kind || normalize(kinds[entry.kind]).includes(key);
    if (field === 'tag') return entry.tags.some(tag => normalize(tag) === key);
    if (field === 'date') {
      const day = entry.modified.slice(0, 10);
      return relation === 'before' ? day < key : relation === 'after' ? day > key : day.startsWith(key);
    }
    const name = normalize(entry.name);
    return relation === 'is' ? name === key : relation === 'begins' ? name.startsWith(key) : name.includes(key);
  }

  function mount(app) {
    const { model, $ } = app;
    const shell = $('.finder-window');
    const sidebar = $('#sidebar');
    const tabs = $('#tabs');
    const input = $('#search-input');
    const options = $('#search-options');
    const content = $('#content');
    const pathbar = $('#pathbar');
    const status = $('#status');
    content.tabIndex = 0;
    const favorites = new Set(baseFavorites);
    const saved = new Map();
    const defaults = { folder: 'project', view: 'list', sidebar: true, tags: true, locations: true, favorites: true, path: true, status: true, tabs: null, hidden: false };
    let serial = 0;
    let windowId;
    let activeDialog;
    const windows = [];
    const windowsBar = element('div', 'fb-nav-windows');
    windowsBar.setAttribute('aria-label', 'Finder windows');
    shell.after(windowsBar);
    const currentWindow = () => windows.find(win => win.id === windowId);
    const activeTab = win => win?.tabs.find(item => item.id === win.tab);
    const tab = () => activeTab(currentWindow());
    const tabState = owner => owner?.entries[owner.index];
    const current = () => tabState(tab());
    const showTabs = win => defaults.tabs ?? ((win?.tabs.length || 0) > 1);
    const route = (location, view = defaults.view) => ({
      location, view, sort: 'name', reverse: false, group: 'none', expanded: new Set(),
      ids: [], anchor: null, focus: null, search: null, column: location, scroll: [0, 0],
    });
    const newTab = initial => ({ id: ++serial, entries: [initial], index: 0 });
    function newWindow(location, view, withListening = false) {
      const first = newTab(route(location, view));
      const win = { id: ++serial, tabs: [first], tab: first.id, zoom: false, minimized: false };
      if (withListening) win.tabs.push(newTab(route('listening', view)));
      windows.push(win);
      return win;
    }
    windowId = newWindow('project', 'list', true).id;
    current().ids = ['project-mix'];
    current().anchor = current().focus = 'project-mix';
    const isTag = id => id.startsWith('tag:');
    const isSmart = id => saved.has(id);
    const parentOf = id => model.get(id)?.parent;
    const isFolder = id => model.get(id)?.kind === 'folder';
    const validLocation = id => isFolder(id) || ['recents', 'shared', 'tags'].includes(id) || isTag(id) || isSmart(id);
    const label = id => model.get(id)?.name || saved.get(id)?.name || (isTag(id) ? id.slice(4) : ({ recents: 'Recents', shared: 'Shared', tags: 'All Tags' }[id] || 'Finder'));
    const activeFolder = () => {
      const state = current();
      if (state && columnMode(state)) return columnPath(state).at(-1);
      return isFolder(state?.location) ? state.location : null;
    };
    const selectedIds = () => (current()?.ids || []).filter(id => model.get(id));
    const selected = () => model.get(selectedIds().at(-1));
    const activeSearch = state => state.search || saved.get(state.location)?.rules;
    const visible = entry => defaults.hidden || !model.ancestors(entry.id).some(ancestor => ancestor.hidden);
    const liveEntries = () => model.all().filter(entry => entry.parent !== null);
    const destinations = {
      recents: () => model.recents(), shared: () => model.all().filter(entry => entry.shared),
      tags: () => model.all().filter(entry => entry.tags.length), trash: () => model.trash(),
    };
    function atLocation(id) {
      if (isFolder(id) && id !== 'trash') return model.children(id);
      if (isTag(id)) return model.all().filter(entry => entry.tags.includes(id.slice(4)));
      return destinations[id]?.() || [];
    }
    function scopeEntries(scope) {
      if (scope === 'mac') return liveEntries();
      if (!isFolder(scope)) return atLocation(scope);
      if (scope === 'root') return liveEntries();
      const entries = scope === 'trash' || model.inTrash(scope) ? model.trash().flatMap(function descend(entry) {
        return entry.kind === 'folder' ? [entry, ...model.children(entry.id).flatMap(descend)] : [entry];
      }) : liveEntries();
      return entries.filter(entry => entry.id !== scope && model.ancestors(entry.id).some(ancestor => ancestor.id === scope));
    }

    function compare(a, b, key) {
      if (key === 'date') return b.modified.localeCompare(a.modified);
      if (key === 'size') return b.size - a.size;
      if (key === 'kind') return collator.compare(kinds[a.kind], kinds[b.kind]);
      return collator.compare(a.name, b.name);
    }
    function ordered(entries, state) {
      if (state.location === 'recents' && !state.search && !state.sortExplicit) return entries;
      return entries.sort((a, b) => {
        if (defaults.foldersFirst && state.sort === 'name' && !activeSearch(state)) {
          const byFolder = Number(b.kind === 'folder') - Number(a.kind === 'folder');
          if (byFolder) return byFolder;
        }
        return (state.reverse ? -1 : 1) * compare(a, b, state.sort) || compare(a, b, 'name');
      });
    }
    function results(state) {
      const search = activeSearch(state);
      if (!search) return { entries: ordered(atLocation(state.location).filter(visible), state) };
      try {
        const match = queryMatcher(search.query, matchField);
        return { entries: ordered(scopeEntries(search.scope).filter(entry => visible(entry) && match(entry) && search.criteria.every(rule => matchField(entry, rule.field, rule.value, rule.relation))), state) };
      } catch (error) {
        return { entries: [], error: error.message };
      }
    }
    const columnMode = state => state.view === 'column' && isFolder(state.location) && !activeSearch(state);
    const descendant = (base, id) => model.ancestors(id).slice(model.ancestors(base).length - 1).map(entry => entry.id);
    function columnPath(state) {
      const path = descendant(state.location, state.column);
      return path[0] === state.location && isFolder(state.column) ? path : [state.location];
    }
    const visibleChildren = (id, state) => ordered(model.children(id).filter(visible), state);
    function visibleEntries(state, entries) {
      if (columnMode(state)) return columnPath(state).flatMap(id => id === state.location ? entries : visibleChildren(id, state));
      if (state.view !== 'list' || activeSearch(state)) return entries;
      return entries.flatMap(function expand(entry) {
        return entry.kind === 'folder' && state.expanded.has(entry.id) ? [entry, ...visibleChildren(entry.id, state).flatMap(expand)] : [entry];
      });
    }

    let searchFocusOwner;
    const searchFocus = () => ({
      type: 'search', start: input.selectionStart, end: input.selectionEnd, direction: input.selectionDirection,
    });
    function rememberSearchFocus() {
      if (searchFocusOwner && searchFocusOwner === current()) searchFocusOwner.focus = searchFocus();
    }

    function rememberedFocus() {
      const node = document.activeElement;
      if (node === input) return searchFocus();
      if (node === content) return { type: 'content' };
      if (content.contains(node)) return { type: 'item', id: node.closest('[data-file]')?.dataset.file };
      if (options.contains(node) && node.dataset.focus) return { type: 'criterion', id: node.dataset.focus };
      return null;
    }
    shell.addEventListener('focusin', () => {
      const focus = rememberedFocus();
      if (focus && current()) current().focus = focus;
      if (focus?.type === 'search') searchFocusOwner = current();
    });
    input.addEventListener('focusout', () => {
      rememberSearchFocus();
      searchFocusOwner = null;
    });
    input.addEventListener('select', () => {
      if (document.activeElement === input) rememberSearchFocus();
    });
    shell.addEventListener('pointerdown', () => {
      if (document.activeElement === input) rememberSearchFocus();
    }, { capture: true });
    function remember(state = current()) {
      if (!state) return;
      state.focus = rememberedFocus() || state.focus;
      state.scroll = [content.scrollLeft, content.scrollTop];
    }
    const findBy = (container, attribute, id) => Array.from(container.querySelectorAll(`[${attribute}]`)).find(node => node.getAttribute(attribute) === id);
    function itemButton(id) { return findBy(content, 'data-file', id); }
    function focusSelection() {
      if (shell.hidden) return;
      const target = itemButton(selected()?.id) || content;
      if (target.closest('[data-column]')) {
        target.focus({ preventScroll: true });
        keepColumnSelectionVisible(target);
      } else target.focus();
      const state = current();
      if (state) state.focus = rememberedFocus();
    }
    function restoreFocus(state, fallback) {
      if (!state || shell.hidden) return;
      const focus = state.focus;
      const target = focus?.type === 'search' ? input : focus?.type === 'item' ? itemButton(focus.id) : focus?.type === 'content' ? content : focus?.type === 'criterion' ? findBy(options, 'data-focus', focus.id) : null;
      if (target) {
        target.focus({ preventScroll: true });
        if (target === input) {
          searchFocusOwner = state;
          const end = input.value.length;
          input.setSelectionRange(focus.start ?? end, focus.end ?? end, focus.direction || 'none');
          rememberSearchFocus();
        }
      } else if (fallback) focusSelection();
    }
    function restoreRoute() {
      app.changed();
      const state = current();
      if (!state) return;
      [content.scrollLeft, content.scrollTop] = state.scroll;
      restoreFocus(state, true);
    }
    function push(state) {
      const owner = tab();
      remember();
      owner.entries.splice(owner.index + 1);
      owner.entries.push(state);
      owner.index += 1;
      restoreRoute();
    }
    function switchTab(id) {
      const win = currentWindow();
      if (!win || win.tab === id || !win.tabs.some(item => item.id === id)) return;
      remember();
      win.tab = id;
      restoreRoute();
    }
    function activate(win) {
      remember();
      win.minimized = false;
      windowId = win.id;
      restoreRoute();
    }
    function addTab(location = defaults.folder, view = defaults.view) {
      const win = currentWindow();
      if (!win) return;
      const item = newTab(route(location, view));
      win.tabs.push(item);
      switchTab(item.id);
    }
    function closeWindow(minimize = false) {
      const win = currentWindow();
      if (!win) return;
      remember();
      if (minimize) win.minimized = true;
      else windows.splice(windows.indexOf(win), 1);
      windowId = windows.filter(item => !item.minimized).at(-1)?.id;
      restoreRoute();
      if (!windowId) windowsBar.querySelector('button')?.focus();
    }
    function closeTab(id = tab()?.id) {
      const win = currentWindow();
      if (!win) return;
      const index = win.tabs.findIndex(item => item.id === id);
      if (index < 0) return;
      if (win.tabs.length === 1) return closeWindow();
      const active = id === win.tab;
      win.tabs.splice(index, 1);
      if (active) win.tab = win.tabs[Math.min(index, win.tabs.length - 1)].id;
      restoreRoute();
    }
    function travel(delta) {
      const owner = tab();
      if (!owner?.entries[owner.index + delta]) return;
      remember();
      owner.index += delta;
      restoreRoute();
    }
    function go(id) {
      if (!current() || !id || !validLocation(id)) return;
      const state = current();
      if (state.location === id && !state.search) return focusSelection();
      push(route(id, state.view));
    }
    function applySelection(ids, anchor = ids.at(-1), focus = true) {
      const state = current();
      if (!state) return;
      state.ids = ids;
      state.anchor = anchor;
      if (columnMode(state) && ids.length) {
        const record = model.get(ids.at(-1));
        if (record) state.column = record.kind === 'folder' ? record.id : record.parent;
      }
      app.changed();
      if (focus) focusSelection();
    }
    function select(id) {
      if (id && model.get(id)) applySelection([id], id, false);
      else applySelection([], null, false);
    }
    function reveal(id = selected()?.id) {
      const record = model.get(id);
      const state = current();
      if (!state || !record) return;
      if (!record.parent) return go(record.id);
      if (!visible(record)) defaults.hidden = true;
      if (state.location !== record.parent || activeSearch(state)) {
        const next = route(record.parent, state.view);
        next.ids = [id];
        next.anchor = id;
        next.focus = { type: 'item', id };
        push(next);
      } else applySelection([id]);
      const item = itemButton(id);
      if (item?.closest('[data-column]')) keepColumnSelectionVisible(item);
      else item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    function resolve(record) {
      const seen = new Set();
      while (record?.kind === 'alias' && record.target && !seen.has(record.id)) {
        seen.add(record.id);
        const target = model.get(record.target);
        if (!target || model.inTrash(target.id)) break;
        record = target;
      }
      return record;
    }
    function open(id = selected()?.id) {
      const record = resolve(model.get(id));
      if (!record) return;
      if (record.kind === 'folder') go(record.id);
      else {
        model.open(record.id);
        app.run('quick-look', record.id);
      }
    }

    function tagDots(entry) {
      const tags = element('span', 'fb-file-tags');
      tags.title = entry.tags.join(', ');
      for (const tag of entry.tags) {
        const dot = element('span', 'fb-tag-dot');
        dot.style.setProperty('--tag-color', model.tags[tag] || '#868a92');
        tags.append(dot);
      }
      return tags;
    }
    const pathText = entry => model.ancestors(entry.parent).map(item => item.name).join(' › ');
    function fileArt(entry, size) {
      if (entry.kind === 'image' && entry.src && size !== 'row') {
        const image = element('img', 'fb-file-art');
        image.alt = '';
        image.src = entry.src;
        return image;
      }
      return icon(entry.kind, size !== 'row');
    }
    function fileButton(entry, style, withLocation = false) {
      const node = button('', null, `fb-file fb-file-${style}`);
      node.dataset.file = entry.id;
      node.tabIndex = -1;
      node.title = `${pathText(entry)} › ${entry.name}`;
      node.setAttribute('aria-pressed', 'false');
      node.append(fileArt(entry, style === 'row' || style === 'column' ? 'row' : 'large'));
      const details = element('span', 'fb-file-label');
      details.append(element('span', 'fb-file-name', entry.name));
      if (withLocation) details.append(element('span', 'fb-file-location', pathText(entry)));
      node.append(details);
      if (entry.tags.length) node.append(tagDots(entry));
      return node;
    }
    function grouping(state, entries) {
      if (state.group === 'none') return [['', entries]];
      const buckets = new Map();
      for (const entry of entries) {
        const key = state.group === 'kind' ? kinds[entry.kind] : state.group === 'date' ? entry.modified.slice(0, 10) : entry.tags.at(0) || 'No Tags';
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(entry);
      }
      return [...buckets].sort(([a], [b]) => state.group === 'date' ? b.localeCompare(a) : collator.compare(a, b)).map(([key, items]) => [state.group === 'date' ? formatDate.format(new Date(`${key}T00:00:00Z`)) : key, items]);
    }
    function headingColumn(key) {
      const node = element('th', `fb-list-${key}`);
      node.scope = 'col';
      const sort = button(sorts[key], null, 'fb-list-sort');
      sort.dataset.sort = key;
      node.append(sort);
      return node;
    }
    function listView(state, entries) {
      const table = element('table', 'fb-list');
      const caption = element('caption', 'fb-nav-sr', 'Files');
      const header = table.createTHead().insertRow();
      for (const key of ['name', 'date', 'size', 'kind']) {
        const node = headingColumn(key);
        if (state.sort === key) node.setAttribute('aria-sort', state.reverse === (key === 'date' || key === 'size') ? 'ascending' : 'descending');
        header.append(node);
      }
      table.prepend(caption);
      const withLocation = Boolean(activeSearch(state) || !isFolder(state.location));
      for (const [title, items] of grouping(state, entries)) {
        const body = table.createTBody();
        if (title) {
          const heading = element('th', 'fb-group-label', title);
          heading.colSpan = 4;
          heading.scope = 'rowgroup';
          body.insertRow().append(heading);
        }
        function row(entry, level = 0) {
          const line = body.insertRow();
          line.dataset.row = entry.id;
          const name = line.insertCell();
          name.className = 'fb-list-name';
          const wrap = element('div', 'fb-list-label');
          wrap.style.setProperty('--depth', level);
          const disclosure = canExpand(entry, state);
          if (disclosure) {
            const expanded = state.expanded.has(entry.id);
            const toggle = button(expanded ? '▾' : '▸', null, 'fb-disclose');
            toggle.dataset.expand = entry.id;
            toggle.setAttribute('aria-expanded', expanded);
            toggle.setAttribute('aria-label', `${expanded ? 'Collapse' : 'Expand'} ${entry.name}`);
            wrap.append(toggle);
          } else wrap.append(element('span', 'fb-disclose-spacer'));
          wrap.append(fileButton(entry, 'row', withLocation));
          name.append(wrap);
          for (const [key, text] of [['date', formatDate.format(new Date(entry.modified))], ['size', entry.kind === 'folder' ? '—' : formatSize(entry.size)], ['kind', kinds[entry.kind]]]) {
            const cell = line.insertCell();
            cell.className = `fb-list-${key}`;
            cell.textContent = text;
          }
          if (disclosure && state.expanded.has(entry.id)) for (const child of visibleChildren(entry.id, state)) row(child, level + 1);
        }
        for (const entry of items) row(entry);
      }
      return table;
    }
    function gridView(state, entries) {
      const frame = element('div', 'fb-icon-view');
      const withLocation = Boolean(activeSearch(state) || !isFolder(state.location));
      for (const [title, items] of grouping(state, entries)) {
        if (title) frame.append(element('h2', 'fb-group-label', title));
        const grid = element('div', 'fb-icon-grid');
        for (const entry of items) grid.append(fileButton(entry, 'tile', withLocation));
        frame.append(grid);
      }
      return frame;
    }
    let previewColumn;
    function removeColumnPreview() {
      if (!previewColumn?.isConnected) return;
      app.inspect?.renderColumn?.(previewColumn, null);
      previewColumn.remove();
    }

    function keepColumnSelectionVisible(row, end = previewColumn?.isConnected ? previewColumn : null) {
      const pane = row.closest('[data-column]');
      end ||= findBy(pane.parentElement, 'data-column', row.dataset.file) || pane;
      const width = content.clientWidth;
      if (!width) return;
      const left = pane.offsetLeft;
      const right = end.offsetLeft + end.offsetWidth;
      const fit = right - left <= width;
      const preferred = fit ? Math.min(left, Math.max(content.scrollLeft, right - width))
        : Math.min(right - width, left + pane.offsetWidth - Math.min(90, width / 2));
      content.scrollLeft = preferred;
      const viewport = content.getBoundingClientRect();
      const bounds = row.getBoundingClientRect();
      if (bounds.top < viewport.top) content.scrollTop += bounds.top - viewport.top;
      else if (bounds.bottom > viewport.top + content.clientHeight) content.scrollTop += bounds.bottom - viewport.top - content.clientHeight;
    }

    function renderColumnPreview(frame, entry) {
      if (!entry) {
        removeColumnPreview();
        return;
      }
      if (!previewColumn) previewColumn = element('section', 'fb-column fb-column-preview');
      const idChanged = !previewColumn.isConnected || previewColumn.dataset.previewFile !== entry.id;
      if (!previewColumn.isConnected) frame.append(previewColumn);
      if (idChanged) previewColumn.dataset.previewFile = entry.id;
      const name = `Column preview: ${entry.name}`;
      if (previewColumn.getAttribute('aria-label') !== name) previewColumn.setAttribute('aria-label', name);
      app.inspect?.renderColumn?.(previewColumn, entry);
      if (idChanged) {
        const row = itemButton(entry.id);
        if (row) keepColumnSelectionVisible(row, previewColumn);
      }
    }

    function columnView(state, entries) {
      const frame = content.firstElementChild?.matches('.fb-column-view') ? content.firstElementChild : element('div', 'fb-column-view');
      if (!frame.isConnected) content.replaceChildren(frame);
      const traversing = columnMode(state);
      const path = traversing ? columnPath(state) : [state.location];
      const candidate = traversing && state.ids.length === 1 ? model.get(state.ids[0]) : null;
      const panes = Array.from(frame.children).filter(pane => pane.hasAttribute('data-column'));
      for (const pane of panes.slice(path.length)) pane.remove();
      for (const [index, id] of path.entries()) {
        const items = index === 0 ? entries : visibleChildren(id, state);
        let pane = panes[index];
        const signature = JSON.stringify([id, label(id), state.group, Boolean(activeSearch(state)), items.map(entry => fileSignature(entry, state)), Object.entries(model.tags)]);
        if (pane?.dataset.signature === signature) continue;
        const previous = pane;
        pane = element('section', 'fb-column');
        pane.dataset.signature = signature;
        pane.dataset.column = id;
        pane.setAttribute('aria-label', label(id));
        if (!items.length) pane.append(element('p', 'fb-nav-empty-column', 'No items'));
        for (const [title, records] of grouping(state, items)) {
          if (title) pane.append(element('h2', 'fb-group-label', title));
          for (const entry of records) {
            const row = fileButton(entry, 'column', Boolean(activeSearch(state) || !isFolder(state.location)));
            if (entry.kind === 'folder') row.append(element('span', 'fb-column-arrow', '›'));
            pane.append(row);
          }
        }
        if (previous) previous.replaceWith(pane);
        else frame.insertBefore(pane, previewColumn?.parentNode === frame ? previewColumn : null);
      }
      const section = frame.children[path.length - 1];
      if (section && frame.dataset.end !== path.at(-1)) {
        frame.dataset.end = path.at(-1);
        const right = section.offsetLeft + section.offsetWidth;
        if (right > content.scrollLeft + content.clientWidth) content.scrollLeft = right - content.clientWidth;
      }
      renderColumnPreview(frame, candidate && candidate.kind !== 'folder' ? candidate : null);
    }
    function galleryView(state, entries, redraw) {
      if (redraw) {
        const frame = element('div', 'fb-gallery');
        frame.append(element('div', 'fb-gallery-stage'));
        const strip = element('div', 'fb-gallery-strip');
        for (const [title, items] of grouping(state, entries)) {
          const group = element('div', 'fb-gallery-group');
          if (title) group.append(element('h2', 'fb-group-label', title));
          const row = element('div', 'fb-gallery-thumbs');
          for (const entry of items) row.append(fileButton(entry, 'thumb'));
          group.append(row);
          strip.append(group);
        }
        frame.append(strip);
        content.replaceChildren(frame);
      }
      const stage = content.querySelector('.fb-gallery-stage');
      const entry = entries.find(item => item.id === selected()?.id);
      const location = entry && pathText(entry);
      if (stage.entry === (entry || null) && stage.dataset.location === (location || '')) return;
      stage.entry = entry || null;
      stage.dataset.location = location || '';
      if (!entry) {
        stage.replaceChildren(element('p', 'fb-nav-empty-column', 'Select an item to see it in Gallery.'));
        return;
      }
      const art = entry.kind === 'text' && entry.text ? element('pre', 'fb-gallery-document', entry.text) : fileArt(entry, 'large');
      const title = element('div', 'fb-gallery-title');
      title.append(element('strong', '', entry.name), element('span', '', pathText(entry)));
      stage.replaceChildren(art, title);
    }

    function canExpand(entry, state) {
      return entry.kind === 'folder' && !activeSearch(state) && model.children(entry.id).some(visible);
    }
    function fileSignature(entry, state) {
      return [entry.id, entry.name, entry.kind, entry.size, entry.modified, entry.tags, pathText(entry),
        state.view === 'list' && canExpand(entry, state), state.view !== 'list' && entry.kind === 'image' ? entry.src : null];
    }

    let contentSignature;
    function renderContent(state, result, focus) {
      const search = activeSearch(state);
      const exposed = visibleEntries(state, result.entries);
      const allowed = new Set(exposed.map(entry => entry.id));
      state.ids = state.ids.filter(id => allowed.has(id));
      if (state.anchor && !allowed.has(state.anchor)) state.anchor = state.ids.at(-1) || null;
      const signature = JSON.stringify([state.location, state.view, state.group, state.sort, state.reverse, [...state.expanded], exposed.map(entry => fileSignature(entry, state)), Boolean(search), result.error, Object.entries(model.tags)]);
      const changed = signature !== contentSignature;
      contentSignature = signature;
      if (state.view !== 'column' || !result.entries.length) removeColumnPreview();
      if (!result.entries.length && changed) {
        const header = !result.error && state.view === 'list' ? listView(state, []) : null;
        const empty = element('div', 'fb-nav-empty');
        const title = result.error ? 'Check your search' : search ? 'No Results' : state.location === 'recents' ? 'No recent items' : state.location === 'trash' ? 'Trash is empty' : 'No items';
        const hint = result.error || (search ? 'Try a different term, remove a criterion, or choose a broader scope.' : ({ recents: 'Files appear here when you open them.', shared: 'Files marked as shared appear here.' }[state.location] || ''));
        empty.append(element('strong', '', title));
        if (hint) empty.append(element('span', '', hint));
        content.replaceChildren(...(header ? [header, empty] : [empty]));
      } else if (result.entries.length && state.view === 'column') columnView(state, result.entries);
      else if (result.entries.length && state.view === 'gallery') galleryView(state, result.entries, changed);
      else if (changed && result.entries.length) content.replaceChildren(state.view === 'list' ? listView(state, result.entries) : gridView(state, result.entries));
      const selectedSet = new Set(state.ids);
      const terminal = columnMode(state) ? columnPath(state) : [];
      for (const item of content.querySelectorAll('[data-file]')) {
        const id = item.dataset.file;
        const pressed = selectedSet.has(id);
        item.setAttribute('aria-pressed', pressed);
        item.classList.toggle('is-ancestor', !pressed && terminal.includes(id));
        item.closest('[data-row]')?.classList.toggle('is-selected', pressed);
        item.tabIndex = id === state.ids.at(-1) ? 0 : -1;
      }
      content.tabIndex = state.ids.length ? -1 : 0;
      if (focus?.type === 'item' && document.activeElement === document.body) (itemButton(focus.id) || content).focus({ preventScroll: true });
      return exposed.length;
    }

    function sidebarItem(id, glyph, name = label(id)) {
      const item = button('', () => go(id), 'fb-sidebar-item');
      item.dataset.destination = id;
      item.setAttribute('aria-current', current()?.location === id ? 'page' : 'false');
      if (isTag(id)) {
        const dot = element('span', 'fb-tag-dot');
        dot.style.setProperty('--tag-color', model.tags[id.slice(4)]);
        item.append(dot);
      } else item.append(icon(glyph));
      item.append(element('span', 'fb-sidebar-label', name));
      return item;
    }
    let sidebarSignature;
    function renderSidebar(state) {
      sidebar.hidden = !defaults.sidebar;
      shell.classList.toggle('fb-sidebar-hidden', !defaults.sidebar);
      if (!defaults.sidebar) return;
      const pins = [...favorites].filter(id => model.get(id) && !model.inTrash(id) && visible(model.get(id)));
      const rules = [...saved];
      const signature = JSON.stringify([defaults.tags, defaults.favorites, defaults.locations, pins.map(id => [id, label(id)]), rules.map(([id, item]) => [id, item.name]), Object.entries(model.tags)]);
      if (signature !== sidebarSignature) {
        sidebarSignature = signature;
        sidebar.replaceChildren();
        function section(name, items) {
          if (!items.length) return;
          const node = element('section', 'fb-sidebar-section');
          node.append(element('h2', '', name), ...items);
          sidebar.append(node);
        }
        const first = [sidebarItem('recents', 'recents'), sidebarItem('shared', 'shared')];
        if (defaults.favorites) section('Favorites', [...first, ...pins.map(id => sidebarItem(id, icons[id] ? id : 'folder'))]);
        else section('Browse', first);
        if (defaults.locations) section('Locations', [sidebarItem('root', 'root'), sidebarItem('home', 'home', `Home — ${label('home')}`), sidebarItem('trash', 'trash')]);
        if (rules.length) section('Smart Folders', rules.map(([id]) => sidebarItem(id, 'smart')));
        if (defaults.tags) section('Tags', [...Object.keys(model.tags).map(tag => sidebarItem(`tag:${tag}`, 'tag')), sidebarItem('tags', 'smart')]);
      }
      for (const item of sidebar.querySelectorAll('[data-destination]')) item.setAttribute('aria-current', state.location === item.dataset.destination ? 'page' : 'false');
    }
    let tabSignature;
    function renderTabs(win) {
      const show = showTabs(win);
      const signature = JSON.stringify([win.id, show, win.tab, win.tabs.map(item => [item.id, label(item.entries[item.index].location)])]);
      if (signature === tabSignature) return;
      tabSignature = signature;
      tabs.replaceChildren();
      tabs.hidden = !show;
      if (!show) return;
      const list = element('div', 'fb-tablist');
      list.setAttribute('role', 'tablist');
      for (const item of win.tabs) {
        const state = item.entries[item.index];
        const name = label(state.location);
        const wrap = element('div', 'fb-tab');
        wrap.classList.toggle('is-active', win.tab === item.id);
        const activateTab = button(name, () => switchTab(item.id), 'fb-tab-name');
        activateTab.id = `fb-tab-${item.id}`;
        activateTab.setAttribute('role', 'tab');
        activateTab.setAttribute('aria-selected', win.tab === item.id);
        activateTab.setAttribute('aria-controls', 'content');
        activateTab.tabIndex = win.tab === item.id ? 0 : -1;
        activateTab.addEventListener('keydown', event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const index = win.tabs.indexOf(item);
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? win.tabs.length - 1 : (index + (event.key === 'ArrowLeft' ? -1 : 1) + win.tabs.length) % win.tabs.length;
          switchTab(win.tabs[next].id);
          document.getElementById(`fb-tab-${win.tabs[next].id}`)?.focus();
        });
        const close = button('×', () => closeTab(item.id), 'fb-tab-close');
        close.setAttribute('aria-label', `Close ${name} tab`);
        wrap.append(activateTab, close);
        list.append(wrap);
      }
      const add = button('+', () => addTab(), 'fb-tab-add');
      add.setAttribute('aria-label', 'New Tab');
      tabs.append(list, add);
    }
    let windowsSignature;
    function renderWindows(win) {
      shell.hidden = !win;
      shell.classList.toggle('fb-window-zoomed', Boolean(win?.zoom));
      const signature = JSON.stringify([windowId, windows.map(item => [item.id, item.minimized, label(tabState(activeTab(item)).location)])]);
      if (signature === windowsSignature) return;
      windowsSignature = signature;
      windowsBar.hidden = Boolean(win && windows.length === 1);
      windowsBar.replaceChildren();
      for (const item of windows) {
        const name = label(tabState(activeTab(item)).location);
        const switcher = button(`${name}${item.minimized ? ' (minimized)' : ''}`, () => activate(item), 'fb-window-switch');
        switcher.setAttribute('aria-pressed', item.id === windowId);
        windowsBar.append(switcher);
      }
      if (!win) windowsBar.append(button('New Finder Window', () => app.run('new-window')));
    }

    function searchRules(state, scope = defaults.scope === 'mac' || state.location === 'root' ? 'mac' : state.location) {
      return { origin: state.location, scope, query: '', criteria: [] };
    }
    function editRules(state) {
      if (!state.search) {
        const rules = saved.get(state.location)?.rules;
        state.search = rules ? { ...rules, criteria: rules.criteria.map(rule => ({ ...rule })) } : searchRules(state);
      }
      return state.search;
    }
    function changeSearch(update) {
      const state = current();
      update(editRules(state));
      state.ids = [];
      state.anchor = null;
      content.scrollTop = 0;
      app.changed();
    }
    function focusSearch() {
      const state = current();
      if (!state) return;
      if (!activeSearch(state)) {
        push({ ...route(state.location, state.view), sort: state.sort, group: state.group, reverse: state.reverse, search: searchRules(state), focus: { type: 'search' } });
      } else input.focus();
    }
    function control(node, labelText, key) {
      node.setAttribute('aria-label', labelText);
      node.dataset.focus = key;
      return node;
    }
    function choice(entries, value, title, key) {
      const select = control(element('select'), title, key);
      for (const [id, text] of entries) select.append(option(id, text));
      select.value = value;
      return select;
    }
    function searchControl(text, title, key, action) {
      return control(button(text, action, 'fb-nav-button'), title, key);
    }
    let searchSignature;
    function renderSearch(state, previous) {
      const search = activeSearch(state);
      const value = search?.query || '';
      if (input.value !== value) input.value = value;
      const signature = JSON.stringify([state.location, Boolean(state.search), search?.origin, search?.scope, search?.criteria.map(rule => [rule.id, rule.field, rule.relation]), Object.entries(model.tags)]);
      if (signature === searchSignature) return;
      searchSignature = signature;
      options.replaceChildren();
      if (!search) return;
      const bar = element('div', 'fb-search-bar hid-toolbar hid-segments');
      bar.append(element('strong', 'fb-scope-label', 'Search:'));
      const scopeIds = [...new Set(['mac', search.origin, search.scope])];
      for (const scope of scopeIds) {
        if (scope === 'root') continue;
        const name = scope === 'mac' ? 'This Mac' : label(scope);
        const scopeButton = searchControl(name, name, `scope-${scope}`, () => changeSearch(rules => { rules.scope = scope; }));
        scopeButton.classList.add('hid-segment');
        scopeButton.setAttribute('aria-pressed', search.scope === scope);
        bar.append(scopeButton);
      }
      const actions = element('div', 'fb-search-actions hid-toolbar');
      actions.append(searchControl(isSmart(state.location) ? 'Save Changes' : 'Save', 'Save Search', 'save', () => app.run('save-search')),
        searchControl('+', 'Add Search Criterion', 'plus', () => {
          const id = ++serial;
          changeSearch(rules => rules.criteria.push({ id, field: 'kind', relation: 'contains', value: '' }));
          findBy(options, 'data-focus', `field-${id}`)?.focus();
        }), searchControl('Clear', 'Clear Search', 'clear', () => app.run('clear-search')));
      bar.append(actions);
      options.append(bar);
      for (const rule of search.criteria) {
        const row = element('div', 'fb-search-rule hid-toolbar');
        const field = choice(Object.entries(fields), rule.field, 'Search Attribute', `field-${rule.id}`);
        const updateRule = patch => changeSearch(rules => Object.assign(rules.criteria.find(item => item.id === rule.id), patch));
        field.addEventListener('change', () => updateRule({ field: field.value, relation: field.value === 'name' ? 'contains' : 'is', value: '' }));
        const relations = rule.field === 'date' ? [['is', 'is'], ['before', 'is before'], ['after', 'is after']] : rule.field === 'name' ? [['contains', 'contains'], ['is', 'is'], ['begins', 'begins with']] : [['is', 'is']];
        const relation = choice(relations, relations.some(([id]) => id === rule.relation) ? rule.relation : 'is', 'Search Comparison', `relation-${rule.id}`);
        relation.addEventListener('change', () => updateRule({ relation: relation.value }));
        let valueInput;
        if (rule.field === 'kind' || rule.field === 'tag') {
          const values = rule.field === 'kind' ? Object.entries({ folder: 'Folder', audio: 'Audio', text: 'Text', image: 'Image', alias: 'Alias' }) : Object.keys(model.tags).map(tag => [tag, tag]);
          if (rule.value && !values.some(([id]) => id === rule.value)) values.push([rule.value, rule.value]);
          valueInput = choice([['', 'Any'], ...values], rule.value, `Search ${fields[rule.field]} Value`, `value-${rule.id}`);
        } else {
          valueInput = control(element('input'), `Search ${fields[rule.field]} Value`, `value-${rule.id}`);
          valueInput.type = rule.field === 'date' ? 'date' : 'text';
          valueInput.value = rule.value;
        }
        valueInput.addEventListener(valueInput.type === 'text' ? 'input' : 'change', () => updateRule({ value: valueInput.value }));
        const remove = searchControl('−', 'Remove Search Criterion', `remove-${rule.id}`, () => {
          changeSearch(rules => { rules.criteria = rules.criteria.filter(item => item.id !== rule.id); });
          findBy(options, 'data-focus', 'plus')?.focus();
        });
        row.append(field, relation, valueInput, remove);
        options.append(row);
      }
      const help = element('details', 'fb-search-help');
      help.append(element('summary', '', 'Search syntax'), element('p', '', 'Separate terms with AND (or a space); use OR for alternatives and NOT to exclude. AND binds more tightly than OR; use parentheses to group terms and quotes for phrases. Use name:, kind:, tag: or date: to search a field, for example: Mix AND kind:audio NOT tag:Approved. Dates use YYYY-MM-DD or a prefix such as 2026-06. Rules below the scope are combined with AND. This local search uses fixture metadata, not Spotlight or file contents.'));
      options.append(help);
      if (previous?.type === 'criterion') findBy(options, 'data-focus', previous.id)?.focus({ preventScroll: true });
    }
    function clearSearch() {
      const state = current();
      if (!state || !activeSearch(state)) { focusSelection(); return; }
      if (isSmart(state.location)) {
        if (state.search) {
          state.search = null;
          state.ids = [];
          state.anchor = null;
          app.changed();
          focusSelection();
        } else go(saved.get(state.location).rules.origin);
        return;
      }
      const owner = tab();
      const previous = owner.entries[owner.index - 1];
      if (previous?.location === state.location && !previous.search) travel(-1);
      else push(route(state.location, state.view));
    }
    input.addEventListener('input', () => {
      const query = input.value;
      const focus = searchFocus();
      if (!activeSearch(current())) focusSearch();
      changeSearch(rules => { rules.query = query; });
      if (document.activeElement === input) {
        if (input.selectionStart !== focus.start || input.selectionEnd !== focus.end || input.selectionDirection !== focus.direction) {
          input.setSelectionRange(focus.start, focus.end, focus.direction);
        }
        rememberSearchFocus();
      }
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        clearSearch();
      } else if (event.key === 'Enter' || event.key === 'ArrowDown') {
        event.preventDefault();
        const first = content.querySelector('[data-file]');
        if (first) applySelection([first.dataset.file]);
        else content.focus();
      }
    });

    let pathSignature;
    function renderPath(state) {
      pathbar.hidden = !defaults.path;
      if (!defaults.path) return;
      const entries = model.ancestors(selected()?.id || state.location);
      const path = entries.length ? entries : [{ id: state.location, name: label(state.location), kind: null }];
      const signature = JSON.stringify(path.map(entry => [entry.id, entry.kind, entry.name]));
      if (signature === pathSignature) return;
      pathSignature = signature;
      pathbar.replaceChildren();
      for (const [index, entry] of path.entries()) {
        if (index) pathbar.append(element('span', 'fb-path-divider', '›'));
        const item = entry.kind === 'folder' ? button('', () => go(entry.id), 'fb-path-item') : element('span', 'fb-path-item');
        item.append(icon(entry.id === 'root' ? 'root' : entry.kind || 'search'), element('span', '', entry.name));
        if (index === path.length - 1) item.setAttribute('aria-current', 'location');
        pathbar.append(item);
      }
      pathbar.scrollLeft = pathbar.scrollWidth;
    }
    let renderedRoute;
    function render() {
      const win = currentWindow();
      renderWindows(win);
      const state = current();
      const focus = renderedRoute === state ? rememberedFocus() : null;
      renderedRoute = state;
      if (!state) {
        removeColumnPreview();
        return;
      }
      if (!validLocation(state.location)) state.location = defaults.folder;
      const title = activeSearch(state) && !isSmart(state.location) ? `Search: ${label(state.location)}` : label(state.location);
      if ($('#location-title').textContent !== title) $('#location-title').textContent = title;
      renderSidebar(state);
      renderTabs(win);
      renderSearch(state, focus);
      const result = results(state);
      const count = renderContent(state, result, focus);
      renderPath(state);
      status.hidden = !defaults.status;
      const itemCount = `${count} ${count === 1 ? 'item' : 'items'}`;
      const text = state.ids.length ? `${state.ids.length} of ${itemCount} selected` : state.location === 'shared' ? `${itemCount} · Local shared files` : itemCount;
      if (status.textContent !== text) status.textContent = text;
    }

    function setSort(key) {
      const state = current();
      if (state.sort === key && state.sortExplicit) state.reverse = !state.reverse;
      else { state.sort = key; state.reverse = false; }
      state.sortExplicit = true;
      app.changed();
    }
    function setView(view, focus = true) {
      const state = current();
      state.view = view;
      if (view === 'column' && isFolder(state.location) && selected()) {
        const entry = selected();
        state.column = entry.kind === 'folder' ? entry.id : entry.parent;
      } else if (view === 'list' && isFolder(state.location) && selected()) {
        const path = model.ancestors(selected().id).slice(model.ancestors(state.location).length, -1);
        for (const folder of path) state.expanded.add(folder.id);
      } else if (['gallery', 'icon'].includes(view) && isFolder(state.location) && !activeSearch(state)) {
        const path = model.ancestors(selected()?.id).slice(model.ancestors(state.location).length);
        if (path.length > 1) { state.ids = [path[0].id]; state.anchor = path[0].id; }
      }
      app.changed();
      if (focus) focusSelection();
    }
    function toggleExpanded(id) {
      const state = current();
      if (!state.expanded.delete(id)) state.expanded.add(id);
      app.changed();
    }
    function selectGesture(id, event) {
      const state = current();
      const anchor = state.anchor;
      if (event.shiftKey && anchor) {
        const pane = itemButton(id)?.closest('.fb-column') || content;
        const ids = Array.from(pane.querySelectorAll('[data-file]'), node => node.dataset.file);
        const from = ids.indexOf(anchor);
        const to = ids.indexOf(id);
        if (from !== -1 && to !== -1) {
          const interval = ids.slice(Math.min(from, to), Math.max(from, to) + 1).filter(value => value !== id);
          applySelection([...interval, id], anchor);
          itemButton(id)?.focus({ preventScroll: true });
          return;
        }
      }
      if (event.metaKey || event.ctrlKey) applySelection(state.ids.includes(id) ? state.ids.filter(value => value !== id) : [...state.ids, id], id);
      else applySelection([id]);
    }
    content.addEventListener('click', event => {
      const sort = event.target.closest('[data-sort]');
      const expand = event.target.closest('[data-expand]');
      const item = event.target.closest('[data-file], [data-row]');
      if (sort) {
        const { sort: key } = sort.dataset;
        app.run(`sort-${key}`);
        findBy(content, 'data-sort', key)?.focus();
      } else if (expand) {
        const { expand: id } = expand.dataset;
        toggleExpanded(id);
        findBy(content, 'data-expand', id)?.focus();
      } else if (item) selectGesture(item.dataset.file || item.dataset.row, event);
      else if (!event.target.closest('button, .fb-gallery-stage, .fb-column-preview')) app.run('clear-selection');
    });
    content.addEventListener('dblclick', event => {
      const item = event.target.closest('[data-file], [data-row]');
      if (!event.target.closest('[data-expand]') && item) open(item.dataset.file || item.dataset.row);
      else if (event.target.closest('.fb-gallery-stage') && selected()) open();
    });
    const regularMenu = ['open', 'open-in-tab', 'open-in-window', 'quick-look', 'get-info', 'inspector', 'reveal', 'show-original', '|', 'rename', 'duplicate', 'make-alias', 'copy', 'move-to-folder', '|', 'share', 'tags', 'favorite', 'unfavorite', 'trash'];
    content.addEventListener('contextmenu', event => {
      if (event.target.closest('.fb-column-preview')) return;
      const item = event.target.closest('[data-file], [data-row]');
      if (item) {
        const id = item.dataset.file || item.dataset.row;
        if (!selectedIds().includes(id)) applySelection([id]);
        app.contextMenu(model.inTrash(id) ? ['get-info', 'put-back', 'delete-immediately', '|', 'empty-trash'] : regularMenu, event);
      } else {
        applySelection([]);
        app.contextMenu(current().location === 'trash' ? ['empty-trash'] : ['new-folder', 'paste', 'move-here', '|', 'view-icon', 'view-list', 'view-column', 'view-gallery', 'view-options'], event);
      }
    });
    sidebar.addEventListener('contextmenu', event => {
      const item = event.target.closest('[data-destination]');
      if (!item) return;
      const id = item.dataset.destination;
      if (id === 'trash') app.contextMenu(['go-trash', 'empty-trash'], event);
      else if (isSmart(id)) {
        go(id);
        app.contextMenu(['search', 'save-search', 'remove-smart-folder'], event);
      } else if (favorites.has(id)) {
        sidebarTarget = id;
        app.contextMenu(['open-favorite', 'unfavorite'], event);
      }
    });
    let sidebarTarget;
    document.addEventListener('pointerdown', event => {
      if (!event.target.closest('.finder-command-menu')) sidebarTarget = null;
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') sidebarTarget = null;
    }, true);

    content.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const state = current();
      const item = event.target.closest('[data-file]');
      if (!item && event.target !== content) return;
      const all = Array.from((columnMode(state) && item ? item.closest('.fb-column') : content).querySelectorAll('[data-file]'));
      const id = item?.dataset.file;
      const index = all.indexOf(item);
      let next;
      if (event.key === 'Home') next = all[0];
      if (event.key === 'End') next = all.at(-1);
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        let step = 1;
        if (state.view === 'icon' && item) {
          const grid = item.closest('.fb-icon-grid');
          step = Array.from(grid.children).filter(child => child.offsetTop === grid.firstElementChild.offsetTop).length || 1;
        }
        next = all[Math.max(0, Math.min(all.length - 1, index + (event.key === 'ArrowUp' ? -step : step)))];
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const right = event.key === 'ArrowRight';
        if (columnMode(state) && item) {
          const pane = item.closest('.fb-column');
          if (right && isFolder(id)) {
            if (state.column !== id) applySelection([id]);
            const following = pane.nextElementSibling;
            if (following?.hasAttribute('data-column')) next = following.querySelector('[data-file]');
          } else if (!right) next = itemButton(pane.dataset.column);
        } else if (state.view === 'list' && item) {
          if (isFolder(id) && right && !state.expanded.has(id)) toggleExpanded(id);
          else if (isFolder(id) && !right && state.expanded.has(id)) toggleExpanded(id);
          else if (!right) next = itemButton(parentOf(id));
          else if (isFolder(id) && state.expanded.has(id)) next = all[index + 1];
        } else next = all[Math.max(0, Math.min(all.length - 1, index + (right ? 1 : -1)))];
      }
      if (next) {
        event.preventDefault();
        selectGesture(next.dataset.file, event);
        if (!next.closest('[data-column]')) next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') event.preventDefault();
      if (event.key === 'Escape' && state.ids.length) { event.preventDefault(); app.run('clear-selection'); }
      if (event.shiftKey && event.key === 'F10') {
        event.preventDefault();
        const target = item || content;
        const rect = target.getBoundingClientRect();
        target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: rect.left + 15, clientY: rect.top + 15 }));
      }
    });

    function dialog(title, build) {
      if (activeDialog) return;
      const origin = document.activeElement;
      const node = element('dialog', 'fb-nav-dialog');
      node.setAttribute('aria-label', title);
      const form = element('form');
      const heading = element('h2', '', title);
      const body = element('div', 'fb-dialog-body');
      const error = element('p', 'fb-dialog-error');
      error.setAttribute('role', 'alert');
      const actions = element('footer', 'fb-dialog-actions');
      const close = () => node.close();
      form.append(heading, body, error, actions);
      node.append(form);
      $('#floating').append(node);
      activeDialog = node;
      node.addEventListener('close', () => {
        activeDialog = null;
        node.remove();
        if (document.querySelector('dialog[open]')) return;
        if (!shell.contains(document.activeElement) || document.activeElement === origin) {
          if (origin?.isConnected && origin !== document.body) origin.focus();
          else restoreFocus(current(), true);
        }
      });
      const submit = (labelText, handler) => {
        const cancel = button('Cancel', close);
        const accept = button(labelText, null, 'fb-nav-button is-primary');
        accept.type = 'submit';
        actions.append(cancel, accept);
        form.addEventListener('submit', event => {
          event.preventDefault();
          const message = handler(close);
          error.textContent = message || '';
        });
      };
      const focus = build({ body, actions, submit, close, error });
      node.showModal();
      focus?.focus();
    }
    function labelInput(title, node) {
      const row = element('label', 'fb-dialog-field');
      row.append(element('span', '', title), node);
      return row;
    }
    function goFolderDialog() {
      const entries = model.all().filter(entry => entry.kind === 'folder' && visible(entry));
      const fullPath = entry => `/${model.ancestors(entry.id).slice(1).map(item => item.name).join('/')}`;
      const candidates = entries.map(entry => ({ entry, path: fullPath(entry) }));
      const here = model.get(activeFolder()) || model.get(defaults.folder);
      const pathFor = value => {
        const key = value.trim().replaceAll('›', '/').replace(/\s*\/\s*/gu, '/');
        const [first, ...parts] = key.split('/');
        if (normalize(first) === normalize(label('root'))) return `/${parts.join('/')}`;
        if (first === '~') return `${fullPath(model.get('home'))}${parts.length ? '/' : ''}${parts.join('/')}`;
        if (key.startsWith('/')) return key;
        if (first === '.' || first === '..') {
          const segments = fullPath(here).split('/').filter(Boolean);
          for (const part of [first, ...parts]) {
            if (part === '..') segments.pop();
            else if (part && part !== '.') segments.push(part);
          }
          return `/${segments.join('/')}`;
        }
        return key;
      };
      dialog('Go to Folder', ({ body, submit, error }) => {
        const path = element('input', 'fb-go-input');
        path.type = 'text';
        path.placeholder = 'Enter a path, for example /Studio/Greywater';
        path.autocomplete = 'off';
        const suggestions = element('div', 'fb-go-suggestions');
        suggestions.setAttribute('aria-label', 'Folder suggestions');
        body.append(labelInput('Folder path', path), suggestions);
        let visibleSuggestions = [];
        function refresh() {
          const key = normalize(pathFor(path.value));
          const same = value => normalize(value).replace(/\/$/u, '');
          visibleSuggestions = key ? candidates.filter(({ entry, path: full }) => normalize(full).includes(key) || normalize(entry.name).includes(key)).sort((a, b) => Number(same(b.path) === same(key)) - Number(same(a.path) === same(key))) : candidates.filter(({ entry }) => ['home', 'studio', 'project', 'delivery', 'listening'].includes(entry.id));
          suggestions.replaceChildren();
          for (const { entry, path: full } of visibleSuggestions.slice(0, 7)) {
            const result = button(full, () => { path.value = full; path.form.requestSubmit(); }, 'fb-go-result');
            result.prepend(icon('folder'));
            result.title = entry.name;
            suggestions.append(result);
          }
        }
        path.addEventListener('input', () => { error.textContent = ''; refresh(); });
        body.addEventListener('keydown', event => {
          if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
          const items = [path, ...suggestions.querySelectorAll('button')];
          const index = items.indexOf(document.activeElement);
          if (index === -1) return;
          event.preventDefault();
          items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
        });
        submit('Go', close => {
          const key = normalize(pathFor(path.value)).replace(/\/$/u, '');
          const exact = candidates.filter(({ entry, path: full }) => normalize(full).replace(/\/$/u, '') === key || normalize(entry.name) === key);
          const match = path.value.trim() && (exact.length === 1 ? exact[0] : !exact.length && visibleSuggestions.length === 1 ? visibleSuggestions[0] : null);
          if (!match) return 'Choose a suggestion or enter a complete folder path.';
          close();
          go(match.entry.id);
        });
        refresh();
        return path;
      });
    }
    function saveSearch() {
      const state = current();
      const search = activeSearch(state);
      const editing = saved.get(state.location);
      dialog(editing ? 'Edit Smart Folder' : 'Save Search', ({ body, submit }) => {
        const name = element('input');
        name.type = 'text';
        name.value = editing?.name || search.query.trim() || 'Untitled Smart Folder';
        body.append(labelInput('Smart Folder name', name), element('p', '', 'Save this search in the Sidebar. Its matches update as files change.'));
        submit('Save', close => {
          const title = name.value.trim();
          if (!title) return 'Enter a name for the Smart Folder.';
          if ([...saved].some(([id, item]) => id !== state.location && normalize(item.name) === normalize(title))) return 'A Smart Folder already has that name.';
          try { queryMatcher(search.query, matchField); } catch (error) { return error.message; }
          const id = editing ? state.location : `smart:${++serial}`;
          saved.set(id, { name: title, rules: { ...search, criteria: search.criteria.map(rule => ({ ...rule })) } });
          close();
          if (editing) { state.search = null; app.changed(); }
          else go(id);
        });
        return name;
      });
    }
    function viewOptions() {
      const state = current();
      dialog('View Options', ({ body, actions, close }) => {
        const view = choice(Object.entries(views), state.view, 'View', 'view');
        const sort = choice(Object.entries(sorts), state.sort, 'Sort By', 'sort');
        const group = choice(Object.entries(groups), state.group, 'Group By', 'group');
        view.addEventListener('change', () => setView(view.value, false));
        sort.addEventListener('change', () => setSort(sort.value));
        group.addEventListener('change', () => app.run(`group-${group.value}`));
        body.append(labelInput('View', view), labelInput('Group by', group), labelInput('Sort by', sort));
        actions.append(button('Use as Default', event => { defaults.view = state.view; event.currentTarget.textContent = 'Default Saved'; }), button('Done', close, 'fb-nav-button is-primary'));
        return view;
      });
    }
    function settings() {
      dialog('Finder Settings', ({ body, actions, close }) => {
        const categories = element('div', 'fb-settings-categories');
        categories.setAttribute('role', 'group');
        categories.setAttribute('aria-label', 'Settings category');
        const panel = element('div', 'fb-settings-panel');
        const note = element('p', '', 'Preferences apply to this File Bay session only.');
        const addChoice = (title, entries, value, update) => {
          const control = choice(entries, value, title, title);
          control.addEventListener('change', () => update(control.value));
          panel.append(labelInput(title, control));
        };
        function checkbox(container, title, value, update) {
          const check = element('input');
          check.type = 'checkbox';
          check.checked = Boolean(value);
          check.addEventListener('change', () => { update(check.checked); app.changed(); });
          const row = element('label');
          row.append(check, element('span', '', title));
          container.append(row);
        }
        function flags(title, entries) {
          const display = element('fieldset', 'fb-settings-display');
          display.append(element('legend', '', title));
          for (const [key, name] of Object.entries(entries)) {
            checkbox(display, name, defaults[key], value => { defaults[key] = key === 'tabs' && !value ? null : value; });
          }
          panel.append(display);
          return display;
        }
        const sections = {
          General() {
            addChoice('New Finder windows show', ['project', 'home', 'desktop', 'documents', 'downloads', 'studio', 'root'].map(id => [id, label(id)]), defaults.folder, value => { defaults.folder = value; });
            addChoice('Default view', Object.entries(views), defaults.view, value => { defaults.view = value; });
            flags('Window bars', { path: 'Path Bar', status: 'Status Bar', tabs: 'Tab Bar for one tab' });
          },
          Tags() {
            flags('Tags', { tags: 'Show Tags in the Sidebar' });
            panel.append(button('Manage Tags…', () => { close(); app.run('manage-tags'); }));
          },
          Sidebar() {
            flags('Show in Sidebar', { sidebar: 'Sidebar', favorites: 'Favorite folders', locations: 'Locations' });
            const group = flags('Favorite folders', {});
            for (const id of new Set([...baseFavorites, ...favorites])) {
              if (!model.get(id) || model.inTrash(id)) continue;
              checkbox(group, label(id), favorites.has(id), value => { if (value) favorites.add(id); else favorites.delete(id); });
            }
          },
          Advanced() {
            addChoice('When performing a search', [['folder', 'Current Folder'], ['mac', 'This Mac']], defaults.scope || 'folder', value => { defaults.scope = value; });
            flags('Display', { hidden: 'Show hidden items', foldersFirst: 'Keep folders on top when sorting by name' });
          },
        };
        function display(name) {
          for (const item of categories.children) item.setAttribute('aria-pressed', item.textContent === name);
          panel.setAttribute('aria-label', `${name} settings`);
          panel.replaceChildren();
          sections[name]();
        }
        for (const name of Object.keys(sections)) categories.append(button(name, () => display(name)));
        body.append(categories, panel, note);
        display('General');
        actions.append(button('Done', close, 'fb-nav-button is-primary'));
        return panel.querySelector('select');
      });
    }

    const command = (id, labelText, run, enabled = () => Boolean(current()), key) => {
      app.commands[id] = { label: labelText, run, enabled, key };
    };
    const check = (active, title) => `${active ? '✓  ' : ''}${title}`;
    const toggles = { 'show-sidebar': ['sidebar', 'Sidebar'], 'show-path': ['path', 'Path Bar', '⌥⌘P'], 'show-status': ['status', 'Status Bar'], 'tab-bar': ['tabs', 'Tab Bar'], 'show-hidden': ['hidden', 'Hidden Items'] };
    for (const [id, [property, title, key]] of Object.entries(toggles)) {
      const shown = () => property === 'tabs' ? showTabs(currentWindow()) : defaults[property];
      command(id, () => `${shown() ? 'Hide' : 'Show'} ${title}`, () => {
        defaults[property] = !shown();
        app.changed();
      }, undefined, key);
    }
    Object.entries(views).forEach(([view, title], index) => command(`view-${view}`, () => check(current()?.view === view, title), () => setView(view), undefined, `⌘${index + 1}`));
    for (const [group, title] of Object.entries(groups)) command(`group-${group}`, () => check(current()?.group === group, `Group by ${title}`), () => { current().group = group; app.changed(); });
    for (const [sort, title] of Object.entries(sorts)) command(`sort-${sort}`, () => check(current()?.sort === sort, `Sort by ${title}`), () => setSort(sort));
    for (const [id, target] of Object.entries({ 'go-recents': 'recents', 'go-home': 'home', 'go-desktop': 'desktop', 'go-documents': 'documents', 'go-downloads': 'downloads', 'go-applications': 'applications', 'go-root': 'root', 'go-trash': 'trash' })) {
      command(id, target === 'home' ? 'Home' : target === 'root' ? 'Computer' : () => label(target), () => go(target));
    }
    command('back', 'Back', () => travel(-1), () => (tab()?.index || 0) > 0, '⌘[');
    command('forward', 'Forward', () => travel(1), () => Boolean(tab()?.entries[tab().index + 1]), '⌘]');
    command('enclosing-folder', 'Enclosing Folder', () => go(parentOf(activeFolder()) || selected()?.parent || 'root'), undefined, '⌘↑');
    command('go-folder', 'Go to Folder…', goFolderDialog, undefined, '⇧⌘G');
    command('new-tab', 'New Tab', () => addTab(), undefined, '⌘T');
    command('close-tab', 'Close Tab', () => closeTab(), undefined, '⌘W');
    function cycle(delta) {
      const win = currentWindow();
      const index = win.tabs.findIndex(item => item.id === win.tab);
      switchTab(win.tabs[(index + delta + win.tabs.length) % win.tabs.length].id);
    }
    command('next-tab', 'Show Next Tab', () => cycle(1), () => (currentWindow()?.tabs.length || 0) > 1, '⌃Tab');
    command('previous-tab', 'Show Previous Tab', () => cycle(-1), () => (currentWindow()?.tabs.length || 0) > 1, '⌃⇧Tab');
    command('new-window', 'New Finder Window', () => activate(newWindow(defaults.folder)), () => true, '⌘N');
    command('close-window', 'Close Window', () => closeWindow(), undefined, '⇧⌘W');
    command('minimize-window', 'Minimize', () => closeWindow(true), undefined, '⌘M');
    command('zoom-window', () => currentWindow()?.zoom ? 'Restore Window Size' : 'Zoom', () => { currentWindow().zoom = !currentWindow().zoom; app.changed(); });
    command('show-window', 'Show Finder Window', () => {
      const other = windows.find(win => win.id !== windowId && win.minimized) || windows.find(win => win.id !== windowId);
      if (other) activate(other);
    }, () => windows.some(win => win.id !== windowId));
    command('view-options', 'Show View Options', viewOptions, undefined, '⌘J');
    command('finder-settings', 'Settings…', settings, () => true, '⌘,');
    command('search', 'Find', focusSearch, undefined, '⌘F');
    command('clear-search', 'Clear Search', clearSearch, () => Boolean(current() && activeSearch(current())));
    command('save-search', 'Save Search…', saveSearch, () => Boolean(current() && activeSearch(current())));
    command('new-smart-folder', 'New Smart Folder', () => {
      const state = current();
      const next = route(state.location, 'list');
      const origin = isSmart(state.location) ? saved.get(state.location).rules.origin : state.location;
      next.location = origin;
      next.search = searchRules(next, 'mac');
      next.focus = { type: 'search' };
      push(next);
      app.run('search');
    });
    command('remove-smart-folder', 'Remove from Sidebar', () => {
      const id = current().location;
      const dest = saved.get(id).rules.origin;
      saved.delete(id);
      go(dest);
    }, () => Boolean(current() && isSmart(current().location)));
    const one = () => selectedIds().length === 1;
    command('reveal', 'Show in Enclosing Folder', reveal, id => Boolean(id ? model.get(id) : one()));
    command('open', 'Open', id => {
      if (id || one()) return open(id);
      const entries = selectedIds().map(id => resolve(model.get(id)));
      const files = entries.filter(entry => entry.kind !== 'folder');
      if (files.length) {
        for (const entry of files) model.open(entry.id);
        app.run('quick-look', files.length === 1 ? files[0].id : undefined);
      } else {
        const { view } = current();
        for (const entry of entries) addTab(entry.id, view);
      }
    }, id => Boolean(id ? model.get(id) : selectedIds().length), '⌘↓');
    const folderTarget = id => resolve(model.get(id || selected()?.id));
    const canOpenFolder = id => Boolean((id || one()) && folderTarget(id)?.kind === 'folder');
    command('open-in-tab', 'Open in New Tab', id => addTab(folderTarget(id).id, current().view), canOpenFolder);
    command('open-in-window', 'Open in New Window', id => activate(newWindow(folderTarget(id).id, current().view)), canOpenFolder);
    command('favorite', 'Add to Favorites', () => { favorites.add(selected().id); app.changed(); }, () => one() && selected()?.kind === 'folder' && !model.inTrash(selected().id) && !favorites.has(selected().id));
    command('open-favorite', 'Open', () => { const id = sidebarTarget; sidebarTarget = null; go(id); }, () => Boolean(sidebarTarget && favorites.has(sidebarTarget)));
    const favoriteTarget = () => sidebarTarget || selected()?.id;
    command('unfavorite', 'Remove from Sidebar', () => { favorites.delete(favoriteTarget()); sidebarTarget = null; app.changed(); }, () => Boolean((sidebarTarget || one()) && favorites.has(favoriteTarget())));
    command('select-all', 'Select All', () => {
      const state = current();
      const pane = columnMode(state) ? itemButton(selected()?.id)?.closest('.fb-column') || content.querySelector('.fb-column:last-child') : content;
      applySelection(Array.from(pane?.querySelectorAll('[data-file]') || [], node => node.dataset.file));
    }, () => Boolean(current() && content.querySelector('[data-file]')), '⌘A');
    command('clear-selection', 'Deselect All', () => applySelection([]), () => selectedIds().length > 0);

    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.isComposing || event.altKey || !(event.metaKey || event.ctrlKey)) return;
      if (event.target.closest('input, textarea, select, [contenteditable], dialog')) return;
      const key = event.key.toLowerCase();
      const id = event.shiftKey ? (key === '>' || key === '.' ? 'show-hidden' : null) : ({ ',': 'finder-settings', m: 'minimize-window' }[key]);
      if (id && app.commands[id].enabled()) {
        event.preventDefault();
        app.run(id);
      }
    });

    app.on(render);
    return { current, selected, selectedIds, select, go, open, reveal, activeFolder, focusSelection };
  }

  window.FBNavigation = { mount };
})();
