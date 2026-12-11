(() => {
  const project = window.HarborProject;
  const { files, tree, targets } = project;
  const { createSource, symbolList, pointAt, offsetAt, escape: esc } = window.WorkspaceSource;
  const $ = id => document.getElementById(id);
  const root = $('workspace');
  const compact = matchMedia('(max-width: 690px)');
  const icon = (name, extra = '') => `<svg class="icon ${extra}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const fileIcon = file => file ? icon(({ conversation: 'assistant', history: 'branch' })[file.kind] ?? file.kind, file.kind) : icon('file');
  const button = (label, body, attributes = '') => `<button type="button" title="${esc(label)}" aria-label="${esc(label)}" ${attributes}>${body}</button>`;
  const symbolIcon = kind => `<span class="symbol-icon symbol-${kind}" aria-hidden="true">${kind}</span>`;
  const textFor = id => drafts.get(id) ?? files[id]?.text ?? '';
  const symbolsFor = id => symbolList(files[id], textFor(id));
  const dirty = id => drafts.has(id);
  const sourceKinds = new Set(['swift', 'config', 'file']);
  const drafts = new Map();
  const targetState = { target: 'app', section: 'General', membership: {} };
  const expanded = new Set(['root', 'harbor', 'saved', 'models', 'harbor-tests', 'configuration', 'documentation']);
  const collapsedMatches = new Set();
  const bookmarks = new Map();
  const panes = [];
  let paneSerial = 0, tabSerial = 0, bookmarkSerial = 0, activePane;
  let mode = 'project', wideNavigator = true, compactPanel = '', inspectorOpen = false;
  let command = null, companions, run, delivery, conversations, entry, sourceControl;
  const modeItems = [
    ['project', 'Project', 'folder'], ['changes', 'Source Control', 'branch'], ['bookmarks', 'Bookmarks', 'bookmark'],
    ['find', 'Find', 'find'], ['issues', 'Issue', 'issue'], ['tests', 'Test', 'test'],
    ['debug', 'Debug', 'debug'], ['breakpoints', 'Breakpoints', 'breakpoint'], ['reports', 'Report', 'report']
  ];
  const companionModes = [['canvas', 'Canvas'], ['assistant', 'Assistant'], ['comparison', 'Code Review']];

  const blankLocation = file => ({ file, start: 0, end: 0, top: 0, left: 0, match: null });
  const currentTab = pane => pane?.tabs.find(tab => tab.id === pane.active);
  const location = (pane = activePane) => {
    const tab = currentTab(pane);
    return tab?.history[tab.cursor];
  };
  const activeDocument = () => {
    const spot = location();
    return spot ? { file: files[spot.file], location: spot } : null;
  };

  function stash(pane) {
    const spot = location(pane);
    if (spot && sourceKinds.has(files[spot.file].kind) && !pane.parts.source.hidden && pane.root.getClientRects().length && !pane.parts.document.classList.contains('parked')) {
      Object.assign(spot, pane.source.capture());
    }
  }

  function createPane() {
    const element = $('pane-template').content.firstElementChild.cloneNode(true);
    const parts = Object.fromEntries([...element.querySelectorAll('[data-part]')].map(part => [part.dataset.part, part]));
    const id = `pane-${++paneSerial}`;
    parts.document.id = `${id}-document`;
    parts['source-input'].id = `${id}-source`;
    parts.command.id = `${id}-command`;
    parts['list-tabs'].setAttribute('aria-controls', parts.command.id);
    const pane = { id, root: element, parts, tabs: [], active: null, source: null, jumpMarkup: '' };
    pane.source = createSource(parts, {
      onEdit: value => editDocument(pane, value),
      onMove: () => {
        stash(pane);
        if (pane === activePane) syncPosition();
      }
    });
    element.dataset.paneId = id;
    element.addEventListener('pointerdown', () => activatePane(pane));
    element.addEventListener('focusin', () => activatePane(pane));
    element.addEventListener('click', event => paneClick(pane, event));
    parts.tabs.addEventListener('keydown', event => {
      const tab = event.target.closest('[role=tab]');
      if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const i = pane.tabs.findIndex(item => item.id === tab.dataset.tab);
      const last = pane.tabs.length - 1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? last : (i + (event.key === 'ArrowLeft' ? last : 1)) % (last + 1);
      selectTab(pane, pane.tabs[next].id, true);
    });
    panes.push(pane);
    $('editors').append(element);
    return pane;
  }

  function activatePane(pane) {
    if (activePane === pane) return;
    if (activePane) stash(activePane);
    closeCommand();
    activePane = pane;
    for (const other of panes) other.root.classList.toggle('active-pane', other === pane);
    pane.parts.document.append($('companion'));
    refreshContext();
  }

  function addTab(pane, spot, pinned = false) {
    const tab = { id: `tab-${++tabSerial}`, pinned, history: [spot], cursor: 0 };
    pane.tabs.push(tab);
    pane.active = tab.id;
    return tab;
  }

  function selectTab(pane, id, focus = false) {
    if (compactPanel) { compactPanel = ''; renderPanels(); }
    if (pane.active !== id) {
      stash(pane);
      pane.active = id;
      closeCommand();
      renderPane(pane);
      refreshContext();
    }
    if (focus) pane.parts.tabs.querySelector(`[data-tab="${id}"]`)?.focus();
  }

  function selectLocation(file, opts) {
    if (opts.snapshot) return [{ ...opts.snapshot }, true];
    const text = textFor(file);
    const spot = blankLocation(file);
    let start = opts.start;
    if (opts.symbol) start = symbolsFor(file).find(symbol => symbol.name === opts.symbol)?.start ?? start;
    if (opts.token) {
      const found = text.indexOf(opts.token, start ?? 0);
      if (found !== -1) {
        spot.match = { start: found, end: found + opts.token.length };
        start = found;
      }
    }
    if (start == null && opts.line) start = offsetAt(text, opts.line, opts.column ?? 1);
    spot.start = start ?? 0;
    spot.end = opts.end ?? spot.match?.end ?? spot.start;
    if (opts.match) spot.match = { start: spot.start, end: spot.end };
    return [spot, start != null];
  }

  function openDocument(id, opts = {}) {
    if (!files[id]) return;
    const pane = activePane;
    stash(pane);
    closeCommand();
    if (compactPanel === 'navigator') {
      compactPanel = '';
      renderPanels();
    }
    const tab = currentTab(pane);
    const [destination, exact] = selectLocation(id, opts);
    const existing = opts.reuse && pane.tabs.find(item => item.history[item.cursor].file === id);
    const here = location(pane);
    if (existing) pane.active = existing.id;
    const active = currentTab(pane);
    if (opts.newTab || !tab || (!existing && tab.pinned && here.file !== id)) addTab(pane, destination);
    else if (exact || (!existing && here.file !== id)) {
      if (!exact) {
        const previous = active.history.findLast(item => item.file === id);
        if (previous) Object.assign(destination, previous);
      }
      active.history.splice(active.cursor + 1, Infinity, destination);
      active.cursor++;
    }
    renderPane(pane, exact && !opts.snapshot);
    refreshContext();
    restoreFocus(pane, opts.focusEditor ?? exact);
  }

  function restoreFocus(pane, edit) {
    if (edit && !compact.matches && !pane.parts.source.hidden) pane.source.focus();
    else pane.parts.tabs.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
  }

  function stepHistory(delta) {
    const tab = currentTab(activePane);
    if (!tab || !tab.history[tab.cursor + delta]) return;
    stash(activePane);
    closeCommand();
    if (compactPanel) { compactPanel = ''; renderPanels(); }
    tab.cursor += delta;
    renderPane(activePane);
    refreshContext();
    restoreFocus(activePane, true);
  }

  function closeTab(pane, id) {
    const index = pane.tabs.findIndex(tab => tab.id === id);
    const tab = pane.tabs[index];
    if (!tab || tab.pinned) return;
    stash(pane);
    closeCommand();
    pane.tabs.splice(index, 1);
    if (pane.active === id) pane.active = pane.tabs[Math.min(index, pane.tabs.length - 1)]?.id ?? null;
    renderPane(pane);
    refreshContext();
    restoreFocus(pane, false);
  }
  function addPane(direction) {
    if (panes.length > 1) return;
    const current = activeDocument();
    const pane = createPane();
    $('editors').dataset.split = direction;
    addTab(pane, blankLocation(current?.file.id === 'store' ? 'tests' : 'store'));
    activatePane(pane);
    renderPane(pane);
    refreshContext();
    restoreFocus(pane, false);
  }

  function removePane(pane) {
    if (panes.length < 2) return;
    const next = panes.find(other => other !== pane);
    activatePane(next);
    panes.splice(panes.indexOf(pane), 1);
    pane.root.remove();
    delete $('editors').dataset.split;
    restoreFocus(next, false);
  }

  function editDocument(pane, value) {
    const spot = location(pane);
    const file = files[spot.file];
    const old = textFor(file.id);
    if (old === value) return;
    // Translate stored offsets through the changed span so history still points into the same document.
    let first = 0, last = old.length, end = value.length;
    while (first < last && first < end && old[first] === value[first]) first++;
    while (last > first && end > first && old[last - 1] === value[end - 1]) { last--; end--; }
    const translate = offset => offset <= first ? offset : offset >= last ? offset + end - last : first;
    const moveLocation = item => {
      if (item === spot || item.file !== file.id) return;
      item.start = translate(item.start);
      item.end = translate(item.end);
      if (item.match) item.match = { start: translate(item.match.start), end: translate(item.match.end) };
    };
    for (const owner of panes) for (const tab of owner.tabs) tab.history.forEach(moveLocation);
    bookmarks.forEach(moveLocation);
    if (file.text === value) drafts.delete(file.id);
    else drafts.set(file.id, value);
    stash(pane);
    for (const other of panes) {
      if (other !== pane && location(other)?.file === file.id) renderPane(other);
      else renderTabs(other, false);
    }
    pane.source.setTests(run?.getTests(file.id));
    if (mode === 'find') renderFind();
    else if (['bookmarks', 'breakpoints', 'changes'].includes(mode)) renderNavigator();
    updateTreeSelection();
    syncPosition();
    companions?.refresh();
  }

  function renderTabs(pane, reveal = true) {
    const root = pane.parts.tabs;
    pane.parts['list-tabs'].hidden = !pane.tabs.length;
    const focused = root.contains(document.activeElement) ? document.activeElement.dataset : null;
    root.innerHTML = pane.tabs.map(tab => {
      const file = files[tab.history[tab.cursor].file];
      const active = pane.active === tab.id;
      const close = tab.pinned ? '<span class="tab-close" aria-hidden="true"></span>' : button(`Close ${file.name}`, icon('close'), `class="tab-close" data-close="${tab.id}"`);
      const pin = button(`${tab.pinned ? 'Unpin' : 'Pin'} ${file.name}`, icon('pin'), `class="tab-pin" data-pin="${tab.id}" aria-pressed="${tab.pinned}"`);
      const state = dirty(file.id) ? '<span class="dirty-dot" title="Session draft"></span>' : '';
      return `<div class="tab-item hid-tab ${active ? 'selected' : ''} ${tab.pinned ? 'pinned' : ''}" data-tab-id="${tab.id}">${close}
        <button type="button" class="tab-name hid-tab-trigger" id="${tab.id}" data-tab="${tab.id}" data-file="${file.id}" role="tab" aria-selected="${active}" aria-controls="${pane.parts.document.id}" tabindex="${active ? 0 : -1}">${fileIcon(file)}<span class="hid-tab-label">${esc(file.name)}</span>${state}</button>${pin}</div>`;
    }).join('');
    if (focused) {
      for (const key of ['tab', 'pin', 'close']) if (focused[key]) root.querySelector(`[data-${key}="${focused[key]}"]`)?.focus({ preventScroll: true });
    }
    const active = root.querySelector('.selected');
    if (reveal && active) {
      const left = active.offsetLeft;
      if (left < root.scrollLeft) root.scrollLeft = left;
      else if (left + active.offsetWidth > root.scrollLeft + root.clientWidth) root.scrollLeft = left + active.offsetWidth - root.clientWidth;
    }
  }

  function activeSymbol(file, spot) {
    return symbolsFor(file.id).findLast(symbol => symbol.start <= spot.end);
  }

  function renderJump(pane) {
    const spot = location(pane);
    const root = pane.parts['jump-bar'];
    if (!spot) {
      pane.jumpMarkup = '';
      root.innerHTML = '<span class="empty-crumb">Start Page</span>';
      return;
    }
    const file = files[spot.file];
    const symbol = activeSymbol(file, spot);
    const sep = '<span class="crumb-divider" aria-hidden="true">›</span>';
    const crumb = (label, body, piece, extra = '') => button(label, body, `class="crumb ${extra}" data-jump="${piece}" aria-expanded="false"`);
    let result = crumb('Workspace files', `${icon('project', 'project')}<span>Harbor</span>`, 'root', 'root-crumb');
    file.groups.forEach((group, i) => { result += sep + crumb(`Files in ${group}`, `${icon('group', 'group')}<span>${esc(group)}</span>`, `group-${i}`, 'group-crumb'); });
    if (file.kind === 'history') result += `${sep}<span class="empty-crumb">Branches</span>${sep}<span class="crumb" aria-current="location">${fileIcon(file)}<span>main</span></span>`;
    else if (file.id !== 'project') result += sep + crumb(`Files near ${file.name}`, `${fileIcon(file)}<span>${esc(file.name)}</span>`, 'file', 'file-crumb');
    if (sourceKinds.has(file.kind) && symbolsFor(file.id).length) {
      const label = symbol ? `${symbolIcon(symbol.kind)}<span>${esc(symbol.name)}</span>` : '<span>No Selection</span>';
      result += sep + crumb('Jump to Symbol', `${label}${icon('down', 'crumb-down')}`, 'symbols', 'symbol-crumb');
    }
    if (pane.jumpMarkup !== result) {
      pane.jumpMarkup = result;
      const focus = root.contains(document.activeElement) ? document.activeElement.dataset.jump : null;
      root.innerHTML = result;
      if (focus) root.querySelector(`[data-jump="${focus}"]`)?.focus({ preventScroll: true });
    }
  }

  function renderPane(pane, reveal = false) {
    renderTabs(pane);
    renderJump(pane);
    const spot = location(pane);
    const file = spot && files[spot.file];
    const sourceVisible = file && sourceKinds.has(file.kind);
    pane.parts.source.hidden = !sourceVisible;
    const host = pane.parts['project-editor'];
    host.hidden = Boolean(sourceVisible);
    pane.parts.document.dataset.kind = file?.kind ?? 'start';
    if (currentTab(pane)) pane.parts.document.setAttribute('aria-labelledby', currentTab(pane).id);
    else pane.parts.document.removeAttribute('aria-labelledby');
    if (sourceVisible) {
      host.replaceChildren();
      pane.source.show(file, textFor(file.id), spot, reveal);
      pane.source.setTests(run?.getTests(file.id));
    } else if (!file) {
      host.innerHTML = `<div class="start-page">${icon('project', 'project')}<h2>Start Page</h2>${button('Open Quickly', 'Open Quickly', 'data-pane-action="open-quick"')}</div>`;
    } else if (file.kind === 'project') {
      window.ProjectEditor?.render(host, { openDocument, targetState, project, readDocument: textFor, onChange: refreshContext });
    } else if (file.kind === 'report') run?.renderReport(file.reportId, host);
    else if (file.kind === 'history') sourceControl.renderHistory(host);
    else if (file.kind === 'conversation') conversations?.renderConversation(file.conversationId, host);
    else if (file.kind === 'assets') renderAssets(host);
  }

  function renderAssets(host) {
    const catalog = JSON.parse(files.assets.text);
    const entries = [catalog.appIcon, ...Object.keys(catalog.colors)];
    host.innerHTML = `<div class="asset-catalog"><div class="asset-sidebar"><h2>Assets</h2>${entries.map((name, i) => button(name, `${icon(i === 0 ? 'app' : 'assets', i === 0 ? 'app' : 'assets')} ${esc(name)}`, `data-asset="${esc(name)}"`)).join('')}</div><div data-asset-detail></div></div>`;
    const view = name => {
      host.querySelectorAll('[data-asset]').forEach(el => el.setAttribute('aria-pressed', el.dataset.asset === name));
      const color = catalog.colors[name];
      const detail = color ? `<div class="asset-swatches"><span><i style="background:${color.light}"></i>Any Appearance</span><span><i style="background:${color.dark}"></i>Dark</span></div>` : `<div class="asset-icon">${icon('app')}</div><p>iOS App Icon · Universal</p>`;
      host.querySelector('[data-asset-detail]').innerHTML = `<h2>${esc(name)}</h2>${detail}`;
    };
    host.querySelectorAll('[data-asset]').forEach(el => el.onclick = () => view(el.dataset.asset));
    view(catalog.appIcon);
  }

  function syncPosition() {
    if (!activePane) return;
    const doc = activeDocument();
    const spot = doc?.location;
    const file = doc?.file;
    if (spot && sourceKinds.has(file.kind)) {
      const { line, col } = pointAt(textFor(file.id), spot.end);
      document.querySelector('#document-location').textContent = `Line: ${line}   Col: ${col}`;
      $('draft-status').textContent = dirty(file.id) ? 'Session draft' : file.kind === 'swift' ? 'Swift' : file.kind === 'config' ? 'Xcode Configuration' : 'Markdown';
    } else {
      $('document-location').textContent = '';
      $('draft-status').textContent = '';
    }
    renderJump(activePane);
  }

  function refreshContext() {
    const tab = currentTab(activePane);
    $('back').disabled = !tab || tab.cursor === 0;
    $('forward').disabled = !tab || tab.cursor >= tab.history.length - 1;
    if (mode === 'project') updateTreeSelection();
    else if (mode === 'find') updateFindSelection();
    else if (mode === 'changes') sourceControl.renderNavigator($('extra-navigator'));
    else if (mode === 'bookmarks') renderBookmarks();
    else if (mode === 'coding') conversations?.renderNavigator($('extra-navigator'), activeDocument()?.file.conversationId);
    if (inspectorOpen) renderInspector();
    syncPosition();
    if (activeDocument()?.file.kind === 'history') companions?.setMode('editor');
    else companions?.refresh();
  }

  function renderPanels() {
    root.dataset.panel = compactPanel;
    root.dataset.navigator = String(wideNavigator);
    $('navigator').hidden = compact.matches ? compactPanel !== 'navigator' : !wideNavigator;
    $('inspector').hidden = compact.matches ? compactPanel !== 'inspector' : !inspectorOpen;
    $('navigator-toggle').setAttribute('aria-expanded', String(!$('navigator').hidden));
    $('navigator-toggle').setAttribute('aria-label', $('navigator').hidden ? 'Show Navigator' : 'Hide Navigator');
    $('inspector-toggle').setAttribute('aria-expanded', String(!$('inspector').hidden));
    const parked = Boolean(compact.matches && compactPanel);
    for (const pane of panes) {
      pane.parts.document.classList.toggle('parked', parked);
      pane.parts.document.inert = parked;
    }
  }

  function toggleNavigator() {
    stash(activePane);
    closeCommand();
    if (compact.matches) compactPanel = compactPanel === 'navigator' ? '' : 'navigator';
    else wideNavigator = !wideNavigator;
    renderPanels();
  }

  function selectNavigator(next, focus = false) {
    stash(activePane);
    closeCommand();
    if (compact.matches) compactPanel = 'navigator';
    else wideNavigator = true;
    if (mode !== next || next !== 'find') {
      mode = next;
      renderNavigator();
    }
    renderPanels();
    if (focus) (next === 'find' ? $('find-query') : $(`${next}-mode`))?.focus();
  }

  function renderNavigator() {
    const projectMode = mode === 'project';
    $('project-tree').hidden = $('tree-filter').hidden = !projectMode;
    $('find-panel').hidden = mode !== 'find';
    $('extra-navigator').hidden = projectMode || mode === 'find';
    for (const [key] of modeItems) $(`${key}-mode`)?.setAttribute('aria-pressed', String(key === mode));
    $('coding-toggle').setAttribute('aria-pressed', String(mode === 'coding'));
    if (projectMode) renderTree();
    else if (mode === 'find') renderFind();
    else if (mode === 'changes') sourceControl.renderNavigator($('extra-navigator'));
    else if (mode === 'bookmarks') renderBookmarks();
    else if (mode === 'breakpoints') renderBreakpoints();
    else if (mode === 'coding') conversations?.renderNavigator($('extra-navigator'), activeDocument()?.file.conversationId);
    else run?.renderNavigator(mode, $('extra-navigator'));
  }

  function fileRow(file, depth) {
    return `<div class="tree-row hid-tree-row" style="--hid-tree-depth:${depth}">${button(file.name, `${fileIcon(file)}<span>${esc(file.name)}</span><i class="dirty-dot" hidden></i>`, `class="tree-main" data-open="${file.id}"`)}${button(`Open ${file.name} in New Tab`, icon('new'), `class="new-action" data-new="${file.id}"`)}</div>`;
  }

  function renderTree() {
    const filter = $('file-filter').value.trim().toLowerCase();
    const groupRow = (group, depth) => {
      const children = group.children.map(item => typeof item === 'string'
        ? (!filter || files[item].name.toLowerCase().includes(filter) ? fileRow(files[item], depth + 1) : '')
        : groupRow(item, depth + 1)).join('');
      if (filter && !children) return '';
      const open = expanded.has(group.id) || Boolean(filter);
      return `<div class="tree-row group-row hid-tree-row" style="--hid-tree-depth:${depth}">${button(`${open ? 'Collapse' : 'Expand'} ${group.name}`, `${icon(open ? 'down' : 'next', 'disclosure')}${icon('group', 'group')}<span>${esc(group.name)}</span>`, `data-group="${group.id}" class="group-button" aria-expanded="${open}"`)}</div>${open ? children : ''}`;
    };
    const children = tree.map(item => groupRow(item, 1)).join('');
    const open = expanded.has('root') || Boolean(filter);
    $('project-tree').innerHTML = `<div class="tree-row root-row hid-tree-row">${button(`${open ? 'Collapse' : 'Expand'} Harbor project`, icon(open ? 'down' : 'next', 'disclosure'), `data-group="root" class="root-disclosure" aria-expanded="${open}"`)}${button('Harbor', `${fileIcon(files.project)}<span>Harbor</span>`, 'class="tree-main" data-open="project"')}${button('Open Harbor project in New Tab', icon('new'), 'class="new-action" data-new="project"')}</div>${open ? children || '<p class="nav-empty">No matching files.</p>' : ''}`;
    updateTreeSelection();
  }

  function updateTreeSelection() {
    for (const el of $('project-tree').querySelectorAll('[data-open]')) {
      const id = el.dataset.open;
      const selected = id === location()?.file;
      el.parentElement.classList.toggle('is-current', selected);
      if (selected) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
      const edited = el.querySelector('.dirty-dot');
      if (edited) edited.hidden = !dirty(id);
    }
  }

  function renderFind() {
    const query = $('find-query').value.trim();
    const lower = query.toLowerCase();
    let matches = 0, fileCount = 0;
    const groups = [];
    if (query) for (const file of Object.values(files)) {
      if (!sourceKinds.has(file.kind)) continue;
      let position = 0;
      const hits = [];
      textFor(file.id).split('\n').forEach((line, row) => {
        let start = 0;
        const normalized = line.toLowerCase();
        while ((start = normalized.indexOf(lower, start)) >= 0) {
          hits.push({ line, row: row + 1, column: start, start: position + start });
          start += query.length;
        }
        position += line.length + 1;
      });
      if (!hits.length) continue;
      matches += hits.length;
      fileCount++;
      const open = !collapsedMatches.has(file.id);
      const body = hits.map(hit => {
        const before = hit.line.slice(Math.max(0, hit.column - 18), hit.column).trimStart();
        const after = hit.line.slice(hit.column + query.length).trimEnd();
        const match = hit.line.slice(hit.column, hit.column + query.length);
        const attributes = `data-file="${file.id}" data-start="${hit.start}" data-end="${hit.start + query.length}"`;
        return `<div class="find-row">${button(`Open match in ${file.name}, line ${hit.row}, column ${hit.column + 1}, in current tab`, `<small>${hit.row}</small><span>${esc(before)}<mark>${esc(match)}</mark>${esc(after)}</span>`, `class="find-hit" ${attributes}`)}${button(`Open match in ${file.name}, line ${hit.row}, column ${hit.column + 1}, in New Tab`, icon('new'), `class="new-action" data-new-hit ${attributes}`)}</div>`;
      }).join('');
      groups.push(`<section class="find-file"><div class="find-heading">${button(`${open ? 'Collapse' : 'Expand'} matches in ${file.name}`, `${icon(open ? 'down' : 'next', 'disclosure')}${fileIcon(file)}<span>${esc(file.name)}</span><small>${hits.length}</small>`, `data-find-group="${file.id}" aria-expanded="${open}"`)}</div>${open ? body : ''}</section>`);
    }
    $('find-summary').textContent = query ? `${matches} ${matches === 1 ? 'match' : 'matches'} in ${fileCount} ${fileCount === 1 ? 'file' : 'files'}` : 'Text · In Workspace';
    $('find-results').innerHTML = groups.join('') || (query ? '<p class="nav-empty">No results.</p>' : '');
    updateFindSelection();
  }

  function updateFindSelection() {
    const spot = location();
    for (const hit of $('find-results').querySelectorAll('.find-hit')) {
      const selected = hit.dataset.file === spot?.file && Number(hit.dataset.start) === spot?.match?.start;
      const scope = currentTab(activePane)?.pinned && hit.dataset.file !== spot?.file ? 'in a new tab, preserving the pinned tab' : 'in current tab';
      for (const name of ['aria-label', 'title']) hit.setAttribute(name, hit.getAttribute(name).replace(/in current tab$|in a new tab, preserving the pinned tab$/, scope));
      if (selected) hit.setAttribute('aria-current', 'true'); else hit.removeAttribute('aria-current');
    }
  }

  function addBookmark() {
    stash(activePane);
    const spot = location();
    if (!spot || !sourceKinds.has(files[spot.file].kind)) return;
    const id = `bookmark-${++bookmarkSerial}`;
    bookmarks.set(id, { ...spot });
    selectNavigator('bookmarks');
    $('extra-navigator').querySelector(`[data-bookmark="${id}"]`)?.focus({ preventScroll: true });
  }

  function renderBookmarks() {
    const here = activeDocument();
    const add = here && sourceKinds.has(here.file.kind) ? button('Bookmark Current Location', `${icon('plus')}<span>Bookmark Current Location</span>`, 'class="nav-command" data-add-bookmark') : '';
    const entries = [...bookmarks].map(([id, spot]) => {
      const file = files[spot.file];
      const point = pointAt(textFor(spot.file), spot.start);
      const symbol = activeSymbol(file, spot)?.name || 'Source';
      const detail = `${file.name}:${point.line}`;
      return `<div class="nav-location">${button(`Go to bookmark ${detail}`, `${icon('bookmark')}<span><strong>${esc(symbol)}</strong><small>${esc(detail)}</small></span>`, `data-bookmark="${id}"`)}${button(`Remove bookmark ${detail}`, icon('close'), `class="location-remove" data-remove-bookmark="${id}"`)}</div>`;
    }).join('') || '<p class="nav-empty">No bookmarks.</p>';
    $('extra-navigator').innerHTML = `<div class="nav-section-label">Bookmarks</div>${add}${entries}`;
  }

  function renderBreakpoints() {
    const breakpoint = run.getRecordedBreakpoint();
    const latest = run.getLatestRun();
    const text = textFor(breakpoint.file);
    const offset = text.indexOf(breakpoint.token);
    const detail = offset < 0 ? 'Source has changed' : `${files[breakpoint.file].name}:${pointAt(text, offset).line}`;
    const replaying = latest?.kind === 'Debug' && ['building', 'launching', 'paused', 'running'].includes(latest.status);
    $('extra-navigator').innerHTML = `<div class="nav-section-label">Recorded Breakpoints</div><div class="nav-location">${button(`Go to recorded breakpoint, ${detail}`, `${icon('breakpoint')}<span><strong>${esc(detail)}</strong><small>${esc(breakpoint.text)}</small></span>`, 'data-visit-breakpoint')}</div>${button('Replay Recorded Debug', `${icon('debug')}<span>Replay Recorded Debug</span>`, `class="nav-command" data-replay-breakpoint ${replaying ? 'disabled' : ''}`)}`;
  }

  function renderInspector() {
    const file = activeDocument()?.file;
    const host = $('inspector');
    let content = '<p class="nav-empty">No file selected.</p>';
    if (file) {
      const path = [...file.groups, file.name].join('/');
      const type = { swift: 'Swift Source', config: 'Xcode Configuration', project: 'Xcode Project', assets: 'Asset Catalog', file: 'Markdown', report: 'Activity Report', conversation: 'Conversation', history: 'Branch History' }[file.kind];
      content = `<section><h3>Identity and Type</h3><dl><dt>Name</dt><dd>${esc(file.name)}</dd><dt>Type</dt><dd>${type}</dd><dt>Path</dt><dd>${esc(path)}</dd></dl></section>`;
      if (file.kind === 'swift' || file.kind === 'assets') {
        const selected = targetState.membership[file.id] ?? (file.target ? [file.target] : []);
        content += `<section><h3>Target Membership</h3>${Object.entries(targets).map(([id, target]) => `<label class="membership"><input type="checkbox" data-member="${id}" ${selected.includes(id) ? 'checked' : ''}>${icon(id === 'app' ? 'app' : 'test', id === 'app' ? 'app' : 'test')}<span>${esc(target.name)}</span></label>`).join('')}</section>`;
      }
      if (sourceKinds.has(file.kind)) content += `<section><h3>Text Settings</h3><dl><dt>Encoding</dt><dd>Unicode (UTF-8)</dd><dt>Line Endings</dt><dd>macOS / Unix (LF)</dd></dl></section>`;
    }
    host.innerHTML = `<header>${icon('file')}<strong>File Inspector</strong></header>${content}`;
  }
  function commandRow(item, index) {
    return `<button type="button" class="command-row" data-command-index="${index}"${item.current ? ' aria-current="true"' : ''}>${item.glyph || ''}<span><strong>${esc(item.label)}</strong>${item.detail ? `<small>${esc(item.detail)}</small>` : ''}</span></button>`;
  }

  function fileCommand(file, options = {}) {
    return { label: file.name, detail: file.groups.join(' / '), glyph: fileIcon(file), action: () => openDocument(file.id, options) };
  }

  function listCommands(kind, query = '') {
    const doc = activeDocument();
    const file = doc?.file;
    const all = Object.values(files).filter(item => !['report', 'conversation', 'history'].includes(item.kind));
    const commandItem = (label, glyph, action) => ({ label, glyph: icon(glyph), action });
    const term = query.toLowerCase().trim();
    if (kind === 'quick' || kind === 'new-tab') {
      const openQuick = (id, params = {}) => openDocument(id, {
        ...params, reuse: true, newTab: !activePane.tabs.some(tab => tab.history[tab.cursor].file === id)
      });
      const matchingFiles = all.filter(item => item.name.toLowerCase().includes(term)).map(item =>
        kind === 'quick' ? { ...fileCommand(item), action: () => openQuick(item.id) } : fileCommand(item, { newTab: true }));
      if (term && kind === 'quick') for (const item of all) for (const symbol of symbolsFor(item.id)) {
        if (symbol.name.toLowerCase().includes(term)) matchingFiles.push({
          label: symbol.name, detail: item.name, glyph: symbolIcon(symbol.kind),
          action: () => openQuick(item.id, { start: symbol.start })
        });
      }
      return matchingFiles;
    }
    if (kind === 'symbols') return symbolsFor(file.id).map(symbol => ({
      label: symbol.name, detail: `Line ${pointAt(textFor(file.id), symbol.start).line}`, glyph: symbolIcon(symbol.kind),
      action: () => openDocument(file.id, { start: symbol.start })
    }));
    if (kind === 'root') return all.map(item => fileCommand(item, { reuse: true }));
    if (kind === 'file' || kind.startsWith('group-')) {
      const groups = kind === 'file' ? file.groups : file.groups.slice(0, Number(kind.slice(6)) + 1);
      return all.filter(item => groups.every((group, i) => item.groups[i] === group)).map(item => fileCommand(item, { reuse: true }));
    }
    if (kind === 'all-tabs') {
      const pane = activePane;
      return pane.tabs.map(tab => {
        const tabFile = files[tab.history[tab.cursor].file];
        const current = pane.active === tab.id;
        const detail = [tab.pinned && 'Pinned', current && 'Current Tab', dirty(tabFile.id) && 'Session draft'].filter(Boolean).join(' · ');
        return { label: tabFile.name, detail, glyph: fileIcon(tabFile), current, action: () => selectTab(pane, tab.id, true) };
      });
    }
    if (kind === 'add') {
      const items = [commandItem('Tab', 'new', () => showCommand('new-tab', $('workspace-add')))];
      if (panes.length === 1) items.push(commandItem('Editor Pane on Right', 'assistant', () => addPane('right')),
        commandItem('Editor Pane Below', 'assistant', () => addPane('below')));
      else items.push(commandItem('Focus Other Editor Pane', 'assistant', () => {
        const other = panes.find(pane => pane !== activePane);
        activatePane(other);
        restoreFocus(other, false);
      }), commandItem('Close Editor Pane', 'close', () => removePane(activePane)));
      return items;
    }
    if (kind === 'workspace') {
      const items = [
        commandItem('File › Open in New Tab…', 'new', () => showCommand('new-tab', $('workspace-menu'))),
        commandItem('File › Open Quickly…', 'quick', () => showCommand('quick', $('workspace-menu')))
      ];
      if (file && sourceKinds.has(file.kind)) items.push(commandItem('Editor › Add Bookmark', 'bookmark', addBookmark));
      if (run) items.push(commandItem('Product › Build', 'project', () => run.start('Build')),
        commandItem('Product › Test', 'test', () => run.start('Test')),
        commandItem('Product › Debug', 'debug', () => run.start('Debug')));
      if (delivery) items.push(commandItem('Product › Archive', 'report', () => delivery.archive()),
        commandItem('Product › Profile', 'report', () => delivery.openInstruments()),
        commandItem('Window › Organizer', 'report', () => delivery.openOrganizer()));
      if (run) items.push(commandItem('Window › Device Hub', 'device', () => run.showDeviceHub()));
      if (entry) items.push(commandItem('File › New › Project…', 'project', () => entry.newProject()),
        commandItem('Window › Welcome to Xcode', 'app', () => entry.openWelcome()));
      if (conversations) items.push(commandItem('Coding Agent › Conversations', 'assistant', () => conversations.open()));
      return items;
    }
    if (kind === 'tab-menu') {
      const tab = currentTab(activePane);
      return [
        commandItem(tab.pinned ? 'Unpin Tab' : 'Pin Tab', 'pin', () => togglePin(activePane, tab.id)),
        commandItem('Duplicate Tab', 'new', () => {
          const from = activePane;
          addTab(from, { ...location(from) });
          renderPane(from);
          refreshContext();
          restoreFocus(from, false);
        }),
        ...(!tab.pinned ? [commandItem('Close Tab', 'close', () => closeTab(activePane, tab.id))] : []),
        ...(activePane.tabs.some(item => item !== tab && !item.pinned) ? [commandItem('Close Other Tabs', 'close', () => {
          const pane = activePane;
          pane.tabs = pane.tabs.filter(item => item === tab || item.pinned);
          renderPane(pane);
          refreshContext();
          restoreFocus(pane, false);
        })] : [])
      ];
    }
    return [];
  }

  function togglePin(pane, id) {
    const tab = pane.tabs.find(item => item.id === id);
    tab.pinned = !tab.pinned;
    renderTabs(pane);
    refreshContext();
  }

  function showCommand(kind, opener) {
    if (command?.kind === kind && command.opener === opener) { closeCommand(true); return; }
    closeCommand();
    const pane = activePane;
    const host = pane.parts.command;
    const searchable = ['quick', 'new-tab'].includes(kind);
    const titles = {
      quick: 'Open Quickly', 'new-tab': 'Open in New Tab', symbols: 'Jump to Symbol',
      add: 'Add Editor', workspace: 'Workspace Commands', 'tab-menu': 'Tab', 'all-tabs': 'All Editor Tabs'
    };
    const title = titles[kind] || 'Workspace Files';
    command = { pane, kind, opener, items: [], index: 0 };
    const rect = pane.root.getBoundingClientRect();
    const trigger = opener.getBoundingClientRect();
    host.style.setProperty('--command-left', `${Math.max(7, Math.min(trigger.left - rect.left, rect.width - Math.min(365, rect.width - 14) - 7))}px`);
    host.hidden = false;
    host.classList.toggle('command-search', searchable);
    host.setAttribute('aria-label', title);
    opener.setAttribute('aria-expanded', 'true');
    host.innerHTML = searchable
      ? `<label class="command-search-field">${icon('find')}<input type="search" aria-label="${title}" placeholder="${kind === 'quick' ? 'Open Quickly' : 'Open in New Tab'}" autocomplete="off" spellcheck="false"></label><div class="command-items"></div>`
      : `<div class="command-items"></div>`;
    const input = host.querySelector('input');
    function renderItems() {
      command.items = listCommands(kind, input?.value ?? '');
      command.index = 0;
      host.querySelector('.command-items').innerHTML = command.items.map(commandRow).join('') || '<p class="nav-empty">No results.</p>';
      highlightCommand(false);
    }
    renderItems();
    if (input) { input.addEventListener('input', renderItems); input.focus(); }
    else host.querySelector('.command-row')?.focus();
  }

  function highlightCommand(focus = false) {
    if (!command) return;
    const rows = command.pane.parts.command.querySelectorAll('.command-row');
    rows.forEach((row, i) => row.classList.toggle('command-picked', i === command.index));
    const row = rows[command.index];
    row?.scrollIntoView({ block: 'nearest' });
    if (focus) row?.focus({ preventScroll: true });
  }

  function closeCommand(restore = false) {
    if (!command) return;
    const { pane, opener } = command;
    command = null;
    pane.parts.command.hidden = true;
    pane.parts.command.replaceChildren();
    opener.setAttribute('aria-expanded', 'false');
    if (restore) opener.focus({ preventScroll: true });
  }

  function runCommand(index) {
    const item = command?.items[index];
    closeCommand();
    item?.action();
  }

  function paneClick(pane, event) {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.tab) selectTab(pane, el.dataset.tab, true);
    else if (el.dataset.test) run?.runTest(el.dataset.test);
    else if (el.dataset.pin) togglePin(pane, el.dataset.pin);
    else if (el.dataset.close) closeTab(pane, el.dataset.close);
    else if (el.dataset.jump) showCommand(el.dataset.jump, el);
    else if (el.dataset.commandIndex) runCommand(Number(el.dataset.commandIndex));
    else if (el.dataset.paneAction === 'new-tab') showCommand('new-tab', el);
    else if (el.dataset.paneAction === 'all-tabs') showCommand('all-tabs', el);
    else if (el.dataset.paneAction === 'open-quick') showCommand('quick', el);
  }

  function addDynamicDocument(kind, externalId, name) {
    const id = `${kind}-${externalId}`;
    files[id] ??= { id, kind, name, groups: [], target: null, text: '', [`${kind}Id`]: externalId };
    openDocument(id, { reuse: true, newTab: !activePane.tabs.some(tab => tab.history[tab.cursor].file === id) });
  }

  function openDiff(fileId, revision) {
    const existing = activePane.tabs.some(tab => tab.history[tab.cursor].file === fileId);
    openDocument(fileId, { reuse: true, newTab: !existing, symbol: revision?.symbol, token: revision?.token });
    companions.setMode('comparison', revision ? { ...revision, file: fileId } : null);
  }

  const openReport = (id, name = 'Harbor Report') => addDynamicDocument('report', id, name);
  const openConversation = id => addDynamicDocument('conversation', id, conversations?.entries.find(item => item.id === id)?.title ?? 'Coding Agent');
  const updateActivity = data => {
    $('activity').textContent = typeof data === 'string' ? data : data.text;
    $('activity').title = data.detail || '';
    $('activity').classList.toggle('busy', Boolean(data.busy));
    if (typeof data === 'string') return;
    const { errors, warnings } = data;
    $('show-issues').hidden = !errors && !warnings;
    $('show-issues').title = `Show issues: ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}`;
    $('show-issues').setAttribute('aria-label', $('show-issues').title);
    $('error-count').hidden = !errors;
    $('warning-count').hidden = !warnings;
    $('error-count').textContent = errors;
    $('warning-count').textContent = warnings;
  };
  const onCompanionMode = next => {
    const pressed = $('editor-modes').querySelector('[aria-pressed=true]');
    const inside = $('companion').contains(document.activeElement);
    $('editor-modes').querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.companion === next)));
    if (inside && next === 'editor') pressed?.focus();
  };

  const initial = createPane();
  activatePane(initial);
  addTab(initial, blankLocation('project'), true);
  addTab(initial, blankLocation('saved-walks'));

  const context = { openDocument, openReport, openConversation, selectNavigator, updateActivity, project, targetState, readDocument: textFor };
  const onRunChange = () => {
    for (const pane of panes) {
      const spot = location(pane);
      if (spot && !pane.parts.source.hidden) pane.source.setTests(run?.getTests(spot.file));
    }
    if (mode === 'breakpoints') renderBreakpoints();
  };
  run = window.WorkspaceRun?.mount($('operation-host'), { ...context, onRunChange });
  run?.renderToolbar($('operation-actions'), $('operation-picker'));
  delivery = window.WorkspaceDelivery?.mount($('delivery-host'), {
    ...context, getLatestRun: () => run?.getLatestRun(), showDeviceHub: () => run?.showDeviceHub()
  });
  entry = window.WorkspaceEntry?.mount($('entry-host'), { project, openHarbor: () => restoreFocus(activePane, false) });
  conversations = window.WorkspaceConversation?.mount($('extra-navigator'), { ...context, getActiveDocument: activeDocument });
  companions = window.WorkspaceCompanions?.mount($('companion'), {
    openDocument, getActiveDocument: activeDocument, getDocument: id => files[id],
    getDocumentText: textFor, readDocument: textFor, documents: files, project, onModeChange: onCompanionMode
  });
  sourceControl = window.WorkspaceSourceControl.mount({
    project, listModified: () => [...drafts.keys()], getActiveDocument: activeDocument,
    openHistory: () => addDynamicDocument('history', 'main', 'main'),
    openDiff
  });

  $('navigator-modes').innerHTML = modeItems.filter(([id]) => run || !['issues', 'tests', 'debug', 'breakpoints', 'reports'].includes(id)).map(([id, label, glyph]) =>
    button(`${label} navigator`, icon(glyph), `class="mode" id="${id}-mode" data-mode="${id}" aria-pressed="false"`)).join('');
  $('editor-modes').innerHTML = companions ? companionModes.map(([id, label]) => button(label, icon(id === 'comparison' ? 'review' : id),
    `class="tool" data-companion="${id}" aria-pressed="false"`)).join('') : '';
  $('coding-toggle').hidden = !conversations;

  $('navigator-toggle').onclick = toggleNavigator;
  $('inspector-toggle').onclick = () => {
    stash(activePane);
    closeCommand();
    if (compact.matches) compactPanel = compactPanel === 'inspector' ? '' : 'inspector';
    else inspectorOpen = !inspectorOpen;
    renderInspector();
    renderPanels();
  };
  $('back').onclick = () => stepHistory(-1);
  $('forward').onclick = () => stepHistory(1);
  $('show-reports').onclick = () => selectNavigator('reports', true);
  $('show-issues').onclick = () => selectNavigator('issues', true);
  $('branch').onclick = () => selectNavigator('changes', true);
  $('quick-toggle').onclick = () => showCommand('quick', $('quick-toggle'));
  $('workspace-add').onclick = () => showCommand('add', $('workspace-add'));
  $('workspace-menu').onclick = () => showCommand('workspace', $('workspace-menu'));
  $('coding-toggle').onclick = () => mode === 'coding' && !$('navigator').hidden ? selectNavigator('project') : conversations?.open();
  $('find-query').oninput = renderFind;
  $('file-filter').oninput = renderTree;
  $('navigator').addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el) return;
    const data = el.dataset;
    if (data.mode) selectNavigator(data.mode, data.mode === 'find');
    else if (data.group) {
      if (expanded.has(data.group)) expanded.delete(data.group); else expanded.add(data.group);
      renderTree();
      $('project-tree').querySelector(`[data-group="${data.group}"]`)?.focus({ preventScroll: true });
    } else if (data.new) openDocument(data.new, { newTab: true });
    else if (data.open) openDocument(data.open, { reuse: true });
    else if (data.findGroup) {
      if (collapsedMatches.has(data.findGroup)) collapsedMatches.delete(data.findGroup); else collapsedMatches.add(data.findGroup);
      renderFind();
      $('find-results').querySelector(`[data-find-group="${data.findGroup}"]`)?.focus({ preventScroll: true });
    } else if (data.start) openDocument(data.file, { start: Number(data.start), end: Number(data.end), match: true, newTab: 'newHit' in data });
    else if ('addBookmark' in data) addBookmark();
    else if (data.bookmark) {
      const snapshot = bookmarks.get(data.bookmark);
      openDocument(snapshot.file, { snapshot, reuse: true });
    } else if (data.removeBookmark) {
      bookmarks.delete(data.removeBookmark);
      renderBookmarks();
      ($('extra-navigator').querySelector('[data-add-bookmark], [data-bookmark]') ?? $('bookmarks-mode')).focus({ preventScroll: true });
    } else if ('visitBreakpoint' in data) {
      const breakpoint = run.getRecordedBreakpoint();
      openDocument(breakpoint.file, { ...breakpoint, reuse: true });
    } else if ('replayBreakpoint' in data) run.start('Debug');
  });
  $('inspector').addEventListener('change', event => {
    const target = event.target.dataset.member;
    if (!target) return;
    const file = activeDocument().file;
    const assigned = new Set(targetState.membership[file.id] ?? (file.target ? [file.target] : []));
    if (event.target.checked) assigned.add(target); else assigned.delete(target);
    targetState.membership[file.id] = [...assigned];
    for (const pane of panes) if (location(pane)?.file === 'project') renderPane(pane);
  });
  $('editor-modes').addEventListener('click', event => {
    const el = event.target.closest('[data-companion]');
    if (el) companions.setMode(el.getAttribute('aria-pressed') === 'true' ? 'editor' : el.dataset.companion);
  });
  $('editors').addEventListener('contextmenu', event => {
    const el = event.target.closest('[data-tab]');
    if (!el) return;
    event.preventDefault();
    const pane = panes.find(item => item.root.contains(el));
    activatePane(pane);
    selectTab(pane, el.dataset.tab);
    showCommand('tab-menu', pane.parts.tabs.querySelector(`[data-tab="${el.dataset.tab}"]`));
  });

  document.addEventListener('pointerdown', event => {
    if (command && !command.pane.parts.command.contains(event.target) && !command.opener.contains(event.target)) closeCommand();
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.target.closest('dialog[open]')) return;
    const key = event.key.toLowerCase();
    if (key === 'escape') {
      if (command) { event.preventDefault(); closeCommand(true); }
      else if (compactPanel) {
        const toggle = compactPanel === 'navigator' ? 'navigator-toggle' : 'inspector-toggle';
        compactPanel = ''; renderPanels(); $(toggle).focus();
      }
      return;
    }
    if (command && command.pane.parts.command.contains(event.target)) {
      if (['arrowdown', 'arrowup'].includes(key) && command.items.length) {
        event.preventDefault();
        command.index = (command.index + (key === 'arrowdown' ? 1 : command.items.length - 1)) % command.items.length;
        highlightCommand(event.target.tagName !== 'INPUT');
      } else if (key === 'enter' && event.target.tagName === 'INPUT') {
        event.preventDefault();
        runCommand(command.index);
      }
    }
    if (!event.metaKey && !event.ctrlKey) return;
    if (event.shiftKey && key === 'o') { event.preventDefault(); showCommand('quick', $('quick-toggle')); }
    else if (event.shiftKey && key === 'f') { event.preventDefault(); selectNavigator('find', true); }
    else if (key === '1') { event.preventDefault(); selectNavigator('project', true); }
    else if (key === 'w') { event.preventDefault(); if (activePane.active) closeTab(activePane, activePane.active); }
    else if (key === 't' && !event.shiftKey) { event.preventDefault(); showCommand('new-tab', activePane.root.querySelector('.add-tab')); }
    else if (key === '[' || key === ']') { event.preventDefault(); stepHistory(key === '[' ? -1 : 1); }
  });
  compact.addEventListener('change', () => {
    closeCommand();
    renderPanels();
    if (!compactPanel || !compact.matches) renderPane(activePane);
  });
  renderPane(initial);
  renderNavigator();
  renderPanels();
  refreshContext();
  window.StudioApp.connect({
    id: 'project-workspace',
    onState() {
      if (!root.classList.contains('studio-hosted')) root.classList.add('studio-hosted');
    },
  });
})();