(() => {
  'use strict';
  const app = window.CohortLens;
  const text = app.text;
  const kinds = { metric: 'Metric', strategy: 'Strategy', note: 'Note', text: 'Text' };
  const windows = [7, 30, 90];
  const nodeWidth = 154;
  const millisecondDay = 86_400_000;
  const treeState = new WeakMap();
  const svg = (body, className = 'mt-icon') => `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const canChangeTree = () => app.actor().role !== 'Consumer';
  const icons = {
    metric: '<path d="m12 2 9 5v10l-9 5-9-5V7z"/><path d="m12 7 4.5 2.5v5L12 17l-4.5-2.5v-5z"/>',
    strategy: '<path d="M5 22V2l15 5-15 6"/>',
    note: '<path d="M20 14V3H4v18h9zM13 21v-7h7"/>',
    text: '<path d="M4 7V4h16v3M12 4v16m-4 0h8"/>',
    hand: '<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-13 4l-3-5a1.5 1.5 0 0 1 2-2z"/>',
    select: '<path d="M5 3v17l5-4 4 5 3-2-4-6 6-1z"/>',
    undo: '<path d="m9 5-5 5 5 5M4 10h9a5 5 0 0 1 0 10h-2"/>',
    share: '<path d="M12 15V3m-4 4 4-4 4 4M6 10H4v11h16V10h-2"/>',
    link: '<path d="m10 13 4-4m-6 6-1 1a3.5 3.5 0 1 1-5-5l5-5a3.5 3.5 0 0 1 5 0m0 12a3.5 3.5 0 0 0 5 0l5-5a3.5 3.5 0 0 0-5-5l-1 1"/>',
    favorite: '<path d="M12 20 4 12C-1 6 7 1 12 7c5-6 13-1 8 5z"/>',
    filter: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
    fit: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
  };
  const icon = name => svg(icons[name]);
  const option = (value, label, selected) => `<option value="${text(value)}"${value === selected ? ' selected' : ''}>${text(label)}</option>`;
  const button = (action, contents, attrs = '') => `<button type="button" data-action="${action}" data-focus="mt-${action}" ${attrs}>${contents}</button>`;
  const iconButton = (action, glyph, name, attrs = '') => button(action, icon(glyph), `class="icon-button" aria-label="${name}" title="${name}" ${attrs}`);
  const nameField = title => `<label>Name<input name="title" maxlength="80" value="${text(title)}" required></label>`;
  const bodyField = (body, label = 'Notes') => `<label>${label}<textarea name="body" rows="4" maxlength="600">${text(body)}</textarea></label>`;
  const height = node => ({ metric: 138, strategy: 112, note: 99, text: 30 })[node.kind];

  function makeTree(id, title, starter) {
    const tree = { id, title, nodes: [], edges: [], access: {}, favorite: false, scope: { endDay: 0, days: 30, filter: null }, charts: true };
    if (!starter) return tree;
    const draft = starter === 'outline';
    const metric = (id, title, x, y, reportId) => ({ id, title, kind: 'metric', x, y, reportId: draft ? '' : reportId, annotations: [], pinned: [], experiments: [] });
    const outcome = metric('outcome', 'First purchase conversion', 243, 40, 'funnel-checkout');
    if (!draft) {
      outcome.annotations.push({ id: 'weekly-review', date: app.date(2), author: 'Jamie Chen', body: 'Compare entrant counts as well as conversion before acting on differences between channels.' });
      outcome.pinned.push({ kind: 'board', id: 'checkout-health' });
      outcome.experiments.push('checkout-experiment');
    }
    tree.nodes = [
      { id: 'outcomes-heading', kind: 'text', title: 'Outcome', x: 45, y: 40 }, outcome,
      { id: 'inputs-heading', kind: 'text', title: 'Input metrics', x: 45, y: 182 },
      metric('activity', 'Checkout activity', 65, 218, 'daily-activity'),
      metric('paths', 'Paths after checkout', 243, 218, 'checkout-path'),
      metric('repeat', 'Purchase again', 421, 218, 'repeat-buyers'),
      { id: 'strategy-heading', kind: 'text', title: 'Initiatives', x: 45, y: 366 },
      { id: 'payment', kind: 'strategy', title: 'Remove payment friction', body: 'Review mobile payment errors before changing the checkout CTA.', x: 65, y: 405 },
      { id: 'denominator', kind: 'note', title: 'Weekly review', body: 'Start with the first purchase funnel. A higher rate on fewer entrants can hide a loss in volume.', x: 243, y: 405 },
      metric('conversion', 'Repeat purchase lift', 421, 405, ''),
    ];
    tree.edges = [['outcome', 'activity'], ['outcome', 'paths'], ['outcome', 'repeat'], ['activity', 'payment'], ['paths', 'denominator'], ['repeat', 'conversion']];
    return tree;
  }

  const store = app.state.projects.store;
  if (!store.trees['checkout-metric-tree']) {
    const tree = makeTree('checkout-metric-tree', 'Checkout KPI Tree', 'checkout');
    tree.favorite = true;
    store.trees[tree.id] = tree;
  }

  function createTree() {
    if (!canChangeTree()) { app.notify('Your current role can view metric trees but cannot create them.'); return; }
    app.dialog('New Metric Tree', `${nameField('')}<label>Start with<select name="starter">${option('', 'Blank canvas')}${option('outline', 'Checkout KPI outline')}</select></label>`, values => {
      const title = values.get('title').trim();
      if (!title) return 'Enter a name for the metric tree.';
      const id = app.id('tree');
      app.project().trees[id] = makeTree(id, title, values.get('starter'));
      app.go('metric-tree', id);
    }, 'Create tree');
  }

  function treeList(root, route) {
    const trees = Object.values(app.project().trees);
    root.innerHTML = `<header class="work-header"><h1>Metric Trees</h1>${canChangeTree() ? button('create', '+ New Metric Tree', 'class="primary"') : ''}</header>
      ${route.id ? '<p class="empty-state">This metric tree is not available in the current project.</p>' : ''}
      ${trees.length ? `<ul class="mt-tree-list">${trees.map(tree => `<li><button type="button" data-tree="${text(tree.id)}" data-focus="mt-tree-${text(tree.id)}">${icon('metric')}<strong>${text(tree.title)}</strong><small>${tree.nodes.filter(node => node.kind === 'metric').length} metrics</small></button></li>`).join('')}</ul>` : '<div class="empty-state">Start from a blank canvas or a checkout KPI outline.</div>'}`;
    root.querySelector('[data-action=create]')?.addEventListener('click', createTree);
    for (const item of root.querySelectorAll('[data-tree]')) item.addEventListener('click', () => app.go('metric-tree', item.dataset.tree));
    if (route.params?.create) {
      const frame = requestAnimationFrame(() => createTree());
      return () => cancelAnimationFrame(frame);
    }
  }

  function metricData(report, scope) {
    const filter = { days: scope.days, endDay: scope.endDay, filters: scope.filter ? [scope.filter] : [] };
    const current = app.reportMetric(report, filter);
    const previous = app.reportMetric(report, { ...filter, endDay: scope.endDay + scope.days });
    return { current, previous, report };
  }

  function seriesPoints(series, low, span, width, chartHeight) {
    let continues = false;
    return series.map((value, index) => {
      if (!Number.isFinite(value)) { continues = false; return ''; }
      const point = `${2 + index * (width - 4) / Math.max(1, series.length - 1)},${2 + (chartHeight - 4) * (1 - (value - low) / span)}`;
      const command = continues ? `L${point}` : `M${point}h.01M${point}`;
      continues = true;
      return command;
    }).join(' ');
  }

  function chart(data, large = false) {
    const current = data.current.series;
    const previous = data.previous.series;
    const values = [...current, ...previous].filter(Number.isFinite);
    if (!values.length) return '';
    const width = large ? 250 : 131;
    const chartHeight = large ? 85 : 25;
    const min = Math.min(...values), max = Math.max(...values);
    const low = min === max ? min - .5 : min, span = max - min || 1;
    return `<svg class="mt-chart" viewBox="0 0 ${width} ${chartHeight}" role="img" aria-label="Metric trend, solid for current period and dotted for previous period"><path class="mt-chart-baseline" d="M2 ${chartHeight - 2}H${width - 2}"/><path class="mt-previous" d="${seriesPoints(previous, low, span, width, chartHeight)}"/><path d="${seriesPoints(current, low, span, width, chartHeight)}"/></svg>`;
  }

  const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const readable = ({ value, label }) => value === null ? '—' : `${number.format(value)}${label.includes('%') ? '%' : ''}`;
  const dayRange = (endDay, days) => `${app.formatDate(endDay + days - 1)} – ${app.formatDate(endDay)}`;

  function graphEdges(nodes, edges, selected) {
    return `<defs><marker id="mt-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 8 4 0 8z" fill="currentColor"/></marker></defs>${edges.map(([parentId, childId]) => {
      const parent = nodes.get(parentId), child = nodes.get(childId);
      const related = selected === parentId || selected === childId;
      const x = parent.x + nodeWidth / 2, y = parent.y + height(parent) / 2;
      const tx = child.x + nodeWidth / 2, ty = child.y + height(child) / 2;
      if (Math.abs(ty - y) < 100) {
        const direction = Math.sign(tx - x) || 1;
        const source = x + direction * (nodeWidth / 2 + 4), target = tx - direction * (nodeWidth / 2 + 4);
        const middle = (source + target) / 2;
        return `<path data-related="${related}" d="M${source} ${y} C${middle} ${y} ${middle} ${ty} ${target} ${ty}" marker-start="url(#mt-arrow)"/>`;
      }
      const direction = Math.sign(ty - y);
      const source = y + direction * (height(parent) / 2 + 4), target = ty - direction * (height(child) / 2 + 4);
      const middle = (source + target) / 2;
      return `<path data-related="${related}" d="M${x} ${source} C${x} ${middle} ${tx} ${middle} ${tx} ${target}" marker-start="url(#mt-arrow)"/>`;
    }).join('')}`;
  }

  function nodeMarkup(node, data, selected, connecting, editable, showChart, { endDay, days }) {
    const tag = `<span class="mt-node-name">${node.kind === 'text' ? '' : icon(node.kind)}<strong>${text(node.title)}</strong></span>`;
    let body = '';
    if (node.kind === 'metric') body = data ? `<span class="mt-value">${text(readable(data.current))}</span><small class="mt-unit">${data.current.value === null ? 'No matching data' : text(data.current.label)}</small>${showChart ? chart(data) : ''}
      <span class="mt-period"><span><small>Last ${days}D</small><b>${text(dayRange(endDay, days))}</b></span><span><small>Previous ${days}D</small><b>${text(readable(data.previous))}</b></span></span>` : '<span class="mt-value mt-unlinked">—</span><small class="mt-unit">No data source</small>';
    else if (node.kind !== 'text') body = `<span class="mt-node-body">${text(node.body)}</span>`;
    return `<div class="mt-node mt-${node.kind}" data-node="${text(node.id)}" data-selected="${selected}"${connecting ? ' data-connecting' : ''} style="left:${node.x}px;top:${node.y}px;height:${height(node)}px">
      <button type="button" class="mt-card" data-action="node" data-focus="mt-node-${text(node.id)}" aria-pressed="${selected}" aria-label="${text(kinds[node.kind])}: ${text(node.title)}${data ? `, ${text(readable(data.current))} ${text(data.current.label)}` : ''}">${tag}${body}</button>
      ${editable && node.kind === 'metric' && !data ? `<button type="button" class="mt-unlinked-action" data-action="link-node" data-focus="mt-link-${text(node.id)}">+ Connect metric</button>` : ''}
      ${editable && node.kind !== 'text' ? `<button type="button" class="mt-port" data-action="port" data-focus="mt-port-${text(node.id)}" title="Connect ${text(node.title)} to a child node" aria-label="Connect ${text(node.title)} to a child node">+</button>` : ''}
      </div>`;
  }

  function renderTree(root, tree) {
    const project = app.project();
    if (!treeState.has(tree)) treeState.set(tree, { undo: null, selected: tree.nodes.find(node => node.kind === 'metric')?.id, inspector: true,
      tab: 'annotations', tool: 'select', zoom: 1, scroll: [0, 0], panelScroll: 0, connecting: '', search: '', viewer: '' });
    const state = treeState.get(tree);
    const teammate = id => project.settings.teammates.find(person => person.id === id);
    const canEdit = () => canChangeTree() && (!state.viewer || tree.access[state.viewer] === 'Editor');
    const previewingScope = () => Boolean(state.viewer) || !canChangeTree();
    const activeScope = () => (previewingScope() && state.previewScope) || tree.scope;
    const panelNode = () => tree.nodes.find(node => node.id === state.selected);
    let surface, plane, edges, shell, index;
    let gesture;
    let ignoreClick = false;
    let dataScope;
    const results = new Map();

    function paint(focus) {
      const active = document.activeElement;
      const key = focus ?? (shell?.contains(active) ? active.dataset.focus : null);
      const cursor = shell?.contains(active) && active.matches('[type=search]') ? active.selectionStart : null;
      const scope = activeScope();
      const selected = panelNode();
      const editable = canEdit();
      const scopeDate = scope.endDay ? app.formatDate(scope.endDay) : 'Now';
      index = new Map(tree.nodes.map(node => [node.id, node]));
      if (scope !== dataScope) { results.clear(); dataScope = scope; }
      const data = new Map();
      for (const node of tree.nodes) {
        const report = node.kind === 'metric' && project.reports[node.reportId];
        if (!report) continue;
        if (!results.has(report)) results.set(report, metricData(report, scope));
        data.set(node.id, results.get(report));
      }
      const width = tree.nodes.length ? Math.max(...tree.nodes.map(node => node.x + nodeWidth + 14)) : 300;
      const stageHeight = tree.nodes.length ? Math.max(...tree.nodes.map(node => node.y + height(node) + 14)) : 180;
      root.innerHTML = `<section class="mt-workspace">
        <header class="work-header mt-header"><div class="mt-title">${iconButton('list', 'metric', 'All Metric Trees')}<h1>${text(tree.title)}</h1>${state.viewer ? `<small>Viewing as ${text(teammate(state.viewer)?.name)}</small>` : ''}</div>
          <div class="tool-row">${iconButton('undo', 'undo', 'Undo last edit', !editable || !state.undo ? 'disabled' : '')}${iconButton('copy', 'link', 'Copy tree link')}
          ${iconButton('favorite', 'favorite', tree.favorite ? 'Remove from favorites' : 'Add to favorites', `aria-pressed="${tree.favorite}" ${editable ? '' : 'disabled'}`)}
          ${state.viewer ? button('exit-preview', 'Exit preview') : button('share', `${icon('share')} Share`)}<details class="mt-menu"><summary aria-label="Tree options" title="Tree options">···</summary><div>
          ${button('rename', 'Rename tree', editable ? '' : 'disabled')}${button('arrange', 'Arrange by hierarchy', editable && tree.nodes.some(node => node.kind !== 'text') ? '' : 'disabled')}
          ${button('charts', `${tree.charts ? 'Hide' : 'Show'} metric charts`, `aria-pressed="${tree.charts}" ${editable ? '' : 'disabled'}`)}
          </div></details></div></header>
        <div class="mt-body"${selected && state.inspector ? ' data-inspecting' : ''}>
          <section class="mt-canvas" aria-label="Metric tree canvas">
            <div class="mt-top"><div class="mt-scope" aria-label="Metric scope">
              ${button('as-of', `<span>As of</span> <b>${text(scopeDate)}</b> <span aria-hidden="true">⌄</span>`, `title="${app.date(scope.endDay)}"`)}
              <select aria-label="Metric time range" data-focus="mt-period" data-scope-period>${windows.map(days => option(days, `Last ${days}D`, scope.days)).join('')}</select>
              ${button('filter', scope.filter ? `${icon('filter')} ${text(scope.filter.property)}: ${text(scope.filter.value)}` : `${icon('filter')} Filter`, `aria-pressed="${Boolean(scope.filter)}"`)}
              ${scope.filter ? iconButton('clear-filter', 'close', 'Clear tree filter') : ''}
            </div>
            ${state.connecting ? `<div class="mt-connect-hint" role="status">Connect ${text(index.get(state.connecting).title)} to a child · ${button('cancel-connect', 'Cancel')}</div>` : ''}</div>
            <div class="mt-surface" data-tool="${state.tool}" tabindex="0" data-focus="mt-canvas" aria-label="Scroll canvas with arrow keys; select a card to inspect it">
              <div class="mt-sheet" style="width:${width * state.zoom}px;height:${stageHeight * state.zoom}px">
                <div class="mt-plane" style="width:${width}px;height:${stageHeight}px;transform:scale(${state.zoom})">
                  <svg class="mt-edges" width="${width}" height="${stageHeight}" aria-hidden="true">${graphEdges(index, tree.edges, state.selected)}</svg>
                  ${tree.nodes.map(node => nodeMarkup(node, data.get(node.id), node.id === state.selected, node.id === state.connecting, editable, tree.charts, scope)).join('')}
                  ${tree.nodes.length ? '' : '<div class="mt-blank"><h2>Build your metric tree</h2><p>Add an outcome metric, then connect its inputs and initiatives.</p></div>'}
                </div>
              </div>
            </div>
            <div class="mt-bottom"><div class="mt-tools" role="group" aria-label="Canvas tools">
              ${iconButton('hand', 'hand', 'Pan tool', `aria-pressed="${state.tool === 'hand'}"`)}
              ${iconButton('select', 'select', 'Select tool', `aria-pressed="${state.tool === 'select'}"`)}
              ${Object.keys(kinds).map(kind => button(`add-${kind}`, `${icon(kind)}<span>${kinds[kind]}</span>`, editable ? '' : 'disabled')).join('')}
            </div><div class="mt-zoom" role="group" aria-label="Canvas zoom">
              ${button('zoom-out', '−', `aria-label="Zoom out" ${state.zoom <= .5 ? 'disabled' : ''}`)}<output aria-label="Zoom">${Math.round(state.zoom * 100)}%</output>${button('zoom-in', '+', `aria-label="Zoom in" ${state.zoom >= 1.6 ? 'disabled' : ''}`)}${iconButton('fit', 'fit', 'Fit tree to canvas')}
            </div></div>
          </section>
          ${selected && state.inspector ? inspector(selected, data.get(selected.id), editable) : ''}
        </div></section>`;
      shell = root.querySelector('.mt-workspace');
      surface = shell.querySelector('.mt-surface');
      plane = shell.querySelector('.mt-plane');
      edges = shell.querySelector('.mt-edges');
      surface.scrollTo(...state.scroll);
      state.scroll = [surface.scrollLeft, surface.scrollTop];
      const panel = shell.querySelector('.mt-panel-scroll');
      if (panel) panel.scrollTop = state.panelScroll;
      if (key) {
        const target = shell.querySelector(`[data-focus="${CSS.escape(key)}"]`);
        target?.focus({ preventScroll: true });
        if (cursor !== null && target?.matches('[type=search]')) target.setSelectionRange(cursor, cursor);
      }
      surface.onscroll = () => { state.scroll = [surface.scrollLeft, surface.scrollTop]; };
      if (panel) panel.onscroll = () => { state.panelScroll = panel.scrollTop; };
    }

    function inspector(node, data, editable) {
      const scope = activeScope();
      const metric = node.kind === 'metric';
      const related = tree.edges.filter(edge => edge.includes(node.id));
      const disabled = editable ? '' : 'disabled';
      const titled = (action, label, attrs = '') => button(action, label, `${disabled} ${attrs}`);
      const tabs = { annotations: 'Annotations', pinned: 'Pinned', experiments: 'Experiments' };
      return `<aside class="mt-inspector" aria-label="${metric ? 'Metric Insights' : `${kinds[node.kind]} details`}">
        <header><h2>${metric ? 'Metric Insights' : `${kinds[node.kind]} details`}</h2>${iconButton('close-inspector', 'close', 'Close inspector')}</header>
        <div class="mt-panel-scroll"><div class="mt-inspector-section"><h3>${text(node.title)}</h3>
          ${metric ? data ? `<div class="mt-reading"><strong>${text(readable(data.current))}</strong><small>${data.current.value === null ? 'No matching data' : text(data.current.label)}</small></div>
            <div class="mt-comparison"><span>${text(dayRange(scope.endDay, scope.days))}</span><span title="${text(dayRange(scope.endDay + scope.days, scope.days))}">Previous: ${text(readable(data.previous))}</span></div>
            ${tree.charts ? chart(data, true) : ''}
            <div class="mt-panel-actions">${button('open-report', `↗ ${text(data.report.title)}`)}${titled('link-node', 'Relink')}${titled('unlink-metric', 'Disconnect metric')}</div>` : `<p class="mt-explanation">Connect a saved report to calculate this metric for the tree’s scope.</p>${titled('link-node', '+ Connect metric', 'class="primary"')}` : `<p class="mt-inspector-body">${text(node.body)}</p>`}
        </div>
        ${metric ? `<div class="mt-tabs" role="group" aria-label="Metric context">${Object.entries(tabs).map(([key, label]) => button(`tab-${key}`, label, `aria-pressed="${state.tab === key}"`)).join('')}</div>${context(node, disabled)}` : ''}
        <div class="mt-inspector-section"><h3>Connections</h3>
          ${related.length ? `<ul class="mt-connections">${related.map(([parent, child]) => {
            const isChild = parent === node.id;
            const other = index.get(isChild ? child : parent);
            const encoded = `${parent}/${child}`;
            return `<li><button type="button" data-action="jump" data-target="${text(other.id)}" data-focus="mt-jump-${text(encoded)}"><small>${isChild ? 'Child' : 'Parent'}</small> ${text(other.title)}</button>${editable ? `<button type="button" class="icon-button" data-action="disconnect" data-target="${text(encoded)}" aria-label="Disconnect ${text(other.title)}" data-focus="mt-disconnect-${text(encoded)}">${icon('close')}</button>` : ''}</li>`;
          }).join('')}</ul>` : '<p class="mt-explanation">No connections.</p>'}
          ${node.kind === 'text' ? '' : titled('connect', '+ Connect child')}
          <small class="mt-causality">Connections describe a hypothesis, not causation.</small>
        </div>
        <div class="mt-inspector-section mt-panel-actions">${titled('edit-node', 'Edit card')}${titled('move-node', 'Move card')}${titled('delete-node', 'Delete', 'class="mt-danger"')}</div></div>
        </aside>`;
    }

    function context(node, disabled) {
      const recordButton = (action, id, label, attrs = '') => `<button type="button" data-action="${action}" data-target="${text(id)}" data-focus="mt-${action}-${text(id)}" ${attrs}>${label}</button>`;
      if (state.tab === 'annotations') {
        const query = state.search.trim().toLowerCase();
        const notes = node.annotations.filter(note => `${note.body} ${note.author} ${note.date}`.toLowerCase().includes(query));
        return `<div class="mt-inspector-section"><div class="mt-note-toolbar"><input type="search" placeholder="Search annotations" aria-label="Search annotations" data-focus="mt-search" value="${text(state.search)}">${button('add-note-context', '+', `aria-label="Add annotation" title="Add annotation" ${disabled}`)}</div>
          ${notes.length ? `<ul class="mt-annotations">${notes.map(note => `<li><div><time datetime="${text(note.date)}">${text(note.date)}</time> <small>${text(note.author)}</small></div><p>${text(note.body)}</p>${disabled ? '' : `<div class="mt-panel-actions">${recordButton('edit-note-context', note.id, 'Edit')}${recordButton('delete-note-context', note.id, 'Remove', 'class="mt-danger"')}</div>`}</li>`).join('')}</ul>` : `<p class="mt-explanation">${query ? 'No matching annotations.' : 'No annotations yet.'}</p>`}</div>`;
      }
      const pinned = state.tab === 'pinned';
      const links = pinned ? node.pinned : node.experiments.map(id => ({ kind: 'experiments', id }));
      return `<div class="mt-inspector-section">
        ${links.length ? `<ul class="mt-connections">${links.map(({ kind, id }) => {
          const record = project[kind === 'report' ? 'reports' : kind === 'board' ? 'boards' : 'experiments'][id];
          const target = `${kind}/${id}`;
          return `<li>${recordButton('open-context', target, `${kind === 'experiments' ? 'Experiment' : kind === 'board' ? 'Board' : 'Report'} · ${text(record?.title ?? 'Unavailable')}`, record ? '' : 'disabled')}
            ${disabled ? '' : recordButton('unlink-context', target, icon('close'), `class="icon-button" aria-label="Remove ${text(record?.title ?? 'unavailable link')}"`)}</li>`;
        }).join('')}</ul>` : `<p class="mt-explanation">${pinned ? 'No reports or boards pinned.' : 'No experiments linked.'}</p>`}
        ${button('link-context', pinned ? '+ Pin report or board' : '+ Link experiment', disabled)}</div>`;
    }

    function commit(change, message, focus, redrawSidebar = false) {
      if (!canEdit()) return;
      const { nodes, edges, title, access, favorite, charts } = tree;
      state.undo = { content: structuredClone({ nodes, edges, title, access, favorite, charts }), selected: state.selected };
      change();
      app.save();
      app.notify(message);
      if (redrawSidebar) app.refresh(focus);
      else paint(focus);
    }

    function undo() {
      if (!canEdit() || !state.undo) return;
      const { content, selected } = state.undo;
      const refreshSidebar = tree.favorite !== content.favorite || tree.title !== content.title;
      Object.assign(tree, content);
      state.undo = null;
      state.connecting = '';
      state.selected = selected;
      app.save();
      app.notify('Last tree edit undone.');
      const focus = state.selected ? `mt-node-${state.selected}` : 'mt-add-metric';
      if (refreshSidebar) app.refresh(focus);
      else paint(focus);
    }

    function reveal(id) {
      const card = shell.querySelector(`[data-focus="mt-node-${CSS.escape(id)}"]`);
      if (!card) return;
      const bounds = surface.getBoundingClientRect(), rect = card.getBoundingClientRect();
      const dx = rect.left < bounds.left + 4 ? rect.left - bounds.left - 4 : Math.max(0, rect.right - bounds.left - surface.clientWidth + 4);
      const dy = rect.top < bounds.top + 4 ? rect.top - bounds.top - 4 : Math.max(0, rect.bottom - bounds.top - surface.clientHeight + 4);
      if (dx || dy) {
        surface.scrollBy(dx, dy);
        state.scroll = [surface.scrollLeft, surface.scrollTop];
      }
      card.focus({ preventScroll: true });
    }

    function select(id, focus) {
      const changed = state.selected !== id;
      state.selected = id;
      state.inspector = true;
      if (changed) { state.search = ''; state.panelScroll = 0; }
      paint(focus);
      if (focus?.startsWith('mt-node-')) reveal(id);
    }

    function freeSlot() {
      const x = Math.max(20, Math.round(state.scroll[0] / state.zoom / 10) * 10 + 30);
      let y = Math.max(48, Math.round(state.scroll[1] / state.zoom / 10) * 10 + 64);
      while (tree.nodes.some(node => x < node.x + nodeWidth + 15 && node.x < x + nodeWidth + 15 && y < node.y + height(node) + 14 && node.y < y + 150)) y += 45;
      return { x, y };
    }

    function editNode(kind, node) {
      if (!canEdit()) return;
      const fields = nameField(node?.title ?? '') + (kind === 'note' || kind === 'strategy' ? bodyField(node?.body ?? '') : '');
      app.dialog(`${node ? 'Edit' : 'Add'} ${kinds[kind].toLowerCase()}`, fields, values => {
        const title = values.get('title').trim();
        const body = values.get('body')?.trim();
        if (!title) return 'Enter a name for this card.';
        if (node) {
          if (title === node.title && (body === undefined || body === node.body)) return;
          commit(() => { node.title = title; if (body !== undefined) node.body = body; }, `${kinds[kind]} updated.`);
          return;
        }
        const id = app.id('node');
        commit(() => {
          tree.nodes.push({ id, kind, title, body, ...freeSlot(), ...(kind === 'metric' ? { reportId: '', annotations: [], pinned: [], experiments: [] } : {}) });
          state.selected = id;
          state.inspector = true;
          state.tab = 'annotations';
          state.panelScroll = 0;
          state.search = '';
        }, `${kinds[kind]} added.`);
        requestAnimationFrame(() => reveal(id));
      }, node ? 'Save card' : 'Add card');
    }

    function linkMetric(node) {
      if (!canEdit()) return;
      const reports = Object.values(project.reports);
      if (!reports.length) { app.notify('Save a report in this project before connecting a metric.'); return; }
      const report = project.reports[node.reportId];
      app.dialog(report ? 'Relink metric' : 'Connect metric', `<label>Saved report<select name="report" required>${option('', 'Choose a report', node.reportId)}${reports.map(item => option(item.id, item.title, node.reportId)).join('')}</select></label>
        <small>The tree uses the saved report’s query and applies the tree’s filters and dates. Relinking does not edit the report.</small>`, values => {
        const id = values.get('report');
        if (id === node.reportId) return;
        commit(() => { node.reportId = id; state.selected = node.id; state.inspector = true; state.panelScroll = 0; }, 'Metric connected.', `mt-node-${node.id}`);
      }, 'Connect');
    }

    function connectionError(parent, child) {
      if (parent === child) return 'Choose a different child card.';
      if (tree.edges.some(edge => edge[0] === parent && edge[1] === child)) return 'These cards are already connected in this direction.';
      const seen = new Set(), pending = [child];
      while (pending.length) {
        const id = pending.pop();
        if (id === parent) return 'That connection would create a cycle.';
        if (seen.has(id)) continue;
        seen.add(id);
        for (const [source, target] of tree.edges) if (source === id) pending.push(target);
      }
      return '';
    }

    function connect(parent, child) {
      const error = connectionError(parent, child);
      if (error) return error;
      commit(() => { tree.edges.push([parent, child]); state.connecting = ''; }, 'Cards connected.', `mt-node-${parent}`);
    }

    function connectDialog(node) {
      const candidates = tree.nodes.filter(candidate => candidate.kind !== 'text' && candidate !== node);
      if (!candidates.length) { app.notify('Add another card before making a connection.'); return; }
      app.dialog(`Connect ${node.title}`, `<label>Child card<select name="child" required>${option('', 'Choose a card')}${candidates.map(candidate => option(candidate.id, candidate.title)).join('')}</select></label>`, values => connect(node.id, values.get('child')), 'Connect cards');
    }

    function move(node, x, y) {
      x = Math.max(8, Math.round(x));
      y = Math.max(8, Math.round(y));
      if (x === node.x && y === node.y) return;
      commit(() => { node.x = x; node.y = y; state.selected = node.id; }, 'Card moved.', `mt-node-${node.id}`);
      reveal(node.id);
    }

    function arrange() {
      const levels = new Map();
      const parents = new Map();
      for (const [parent, child] of tree.edges) {
        if (!parents.has(child)) parents.set(child, []);
        parents.get(child).push(parent);
      }
      function level(id) {
        if (!levels.has(id)) levels.set(id, Math.max(0, ...(parents.get(id) ?? []).map(parent => level(parent) + 1)));
        return levels.get(id);
      }
      const columns = new Map();
      commit(() => {
        for (const node of tree.nodes) {
          if (node.kind === 'text') continue;
          const row = level(node.id), column = columns.get(row) ?? 0;
          columns.set(row, column + 1);
          node.x = 54 + column * 178;
          node.y = 76 + row * 179;
        }
      }, 'Tree arranged by hierarchy.', 'mt-canvas');
    }

    function setScope(updates, focus) {
      if (previewingScope()) state.previewScope = { ...activeScope(), ...updates };
      else {
        tree.scope = { ...tree.scope, ...updates };
        app.save();
      }
      paint(focus);
    }

    function filterDialog() {
      const scope = activeScope().filter;
      const available = app.properties.map(property => [property, app.propertyValues(property)]).filter(([, list]) => list.length);
      if (!available.length) { app.notify('No event properties are available in this data view.'); return; }
      const property = available.find(([name]) => name === scope?.property)?.[0] ?? available[0][0];
      const byProperty = new Map(available);
      const valuesFor = key => byProperty.get(key).map((value, index) => option(index, value, value === scope?.value ? index : undefined)).join('');
      app.dialog('Filter metric tree', `<label>Property<select name="property">${available.map(([name]) => option(name, name, property)).join('')}</select></label>
        <label>is<select name="value">${valuesFor(property)}</select></label><small>This filter applies to every connected metric.</small>`, values => {
        const key = values.get('property');
        setScope({ filter: { property: key, operator: 'is', value: byProperty.get(key)[Number(values.get('value'))] } }, 'mt-filter');
      }, 'Apply filter');
      const form = document.getElementById('dialog-form');
      form.elements.property.onchange = event => { form.elements.value.innerHTML = valuesFor(event.target.value); };
    }

    function annotation(node, existing) {
      const author = state.viewer ? teammate(state.viewer)?.name ?? 'You' : app.actor().name ?? 'You';
      app.dialog(existing ? 'Edit annotation' : 'Add annotation', `<label>Annotation<textarea name="body" rows="4" maxlength="600" required>${text(existing?.body)}</textarea></label>`, values => {
        const body = values.get('body').trim();
        if (!body) return 'Enter an annotation.';
        if (existing?.body === body) return;
        commit(() => {
          if (existing) existing.body = body;
          else node.annotations.unshift({ id: app.id('annotation'), body, author, date: app.date() });
          state.search = '';
        }, existing ? 'Annotation updated.' : 'Annotation added.');
      }, 'Save annotation');
    }

    function attachContext(node) {
      const pinned = state.tab === 'pinned';
      const records = pinned ? [['report', project.reports], ['board', project.boards]] : [['experiments', project.experiments]];
      const choices = records.flatMap(([kind, items]) => Object.values(items).filter(item => pinned ? !node.pinned.some(link => link.kind === kind && link.id === item.id) : !node.experiments.includes(item.id)).map(item => option(`${kind}/${item.id}`, `${kind === 'experiments' ? 'Experiment' : kind === 'board' ? 'Board' : 'Report'} · ${item.title}`)));
      if (!choices.length) { app.notify(pinned ? 'No more reports or boards to pin.' : 'No more experiments to link.'); return; }
      app.dialog(pinned ? 'Pin content' : 'Link experiment', `<label>${pinned ? 'Report or board' : 'Experiment'}<select name="target" required>${option('', 'Choose saved content')}${choices.join('')}</select></label>`, values => {
        const [kind, id] = values.get('target').split('/');
        commit(() => { if (pinned) node.pinned.push({ kind, id }); else node.experiments.push(id); }, pinned ? 'Content pinned.' : 'Experiment linked.');
      }, pinned ? 'Pin' : 'Link');
    }

    function share() {
      if (!canEdit()) {
        app.dialog('Tree access', '<p>Your current project role can inspect this tree but cannot edit sharing permissions.</p>', () => {}, 'Done');
        return;
      }
      const people = project.settings.teammates.filter(person => person.id !== 'owner');
      const fields = people.map(person => `<label>${text(person.name)} <small>${text(person.email)}</small><select name="${text(person.id)}">${['No access', 'Viewer', 'Editor'].map(role => option(role, role, tree.access[person.id] ?? 'No access')).join('')}</select></label>`).join('');
      const preview = people.filter(person => tree.access[person.id]).map(person => option(person.id, person.name)).join('');
      app.dialog('Share metric tree', `<small>Access is stored in this local project. No invitations are sent.</small>${fields}
        ${preview ? `<label>Preview saved access<select name="preview">${option('', 'Keep editing')}${preview}</select></label>` : ''}`, values => {
        const access = {};
        for (const person of people) if (values.get(person.id) !== 'No access') access[person.id] = values.get(person.id);
        if (people.some(person => access[person.id] !== tree.access[person.id])) commit(() => { tree.access = access; }, 'Tree access updated.');
        const person = values.get('preview');
        state.viewer = person && tree.access[person] ? person : '';
        state.previewScope = null;
        state.connecting = '';
        paint('mt-share');
        if (state.viewer) requestAnimationFrame(() => shell.querySelector('[data-action=exit-preview]')?.focus());
      }, 'Save access');
    }

    function zoom(value) {
      const next = Math.max(Math.min(.5, state.zoom), Math.min(1.6, Math.round(value * 100) / 100));
      const halfX = surface.clientWidth / 2, halfY = surface.clientHeight / 2;
      const scene = plane.getBoundingClientRect(), viewport = surface.getBoundingClientRect();
      const ratio = next / state.zoom;
      state.scroll = [Math.max(0, (viewport.left + halfX - scene.left) * ratio - halfX),
        Math.max(0, (viewport.top + halfY - scene.top) * ratio - halfY)];
      state.zoom = next;
      paint();
    }

    function action(event) {
      const control = event.target.closest('[data-action]');
      if (!control) return;
      const action = control.dataset.action;
      const card = control.closest('[data-node]');
      const node = card ? index.get(card.dataset.node) : panelNode();
      if (ignoreClick && action === 'node') { ignoreClick = false; return; }
      if (action.startsWith('add-') && Object.hasOwn(kinds, action.slice(4))) { editNode(action.slice(4)); return; }
      if (action.startsWith('tab-')) { state.tab = action.slice(4); paint(); return; }
      switch (action) {
        case 'list': app.go('metric-tree'); break;
        case 'node': {
          if (state.connecting) {
            if (node.kind === 'text') { app.notify('Text headings are not connectable. Choose a metric, strategy or note.'); break; }
            const message = connect(state.connecting, node.id);
            if (message) app.notify(message);
          } else select(node.id, `mt-node-${node.id}`);
          break;
        }
        case 'port':
          if (!canEdit()) break;
          state.connecting = state.connecting === node.id ? '' : node.id;
          select(node.id, `mt-port-${node.id}`);
          break;
        case 'cancel-connect': { const id = state.connecting; state.connecting = ''; paint(`mt-port-${id}`); break; }
        case 'jump': select(control.dataset.target); reveal(control.dataset.target); break;
        case 'connect': connectDialog(node); break;
        case 'disconnect': commit(() => { tree.edges = tree.edges.filter(edge => edge.join('/') !== control.dataset.target); }, 'Connection removed.', 'mt-connect'); break;
        case 'close-inspector': state.inspector = false; paint(`mt-node-${node.id}`); break;
        case 'link-node': linkMetric(node); break;
        case 'unlink-metric': commit(() => { node.reportId = ''; }, 'Metric disconnected. The saved report was not changed.', 'mt-link-node'); break;
        case 'open-report': app.go('report', node.reportId); break;
        case 'edit-node': editNode(node.kind, node); break;
        case 'delete-node': commit(() => {
          tree.nodes = tree.nodes.filter(item => item !== node);
          tree.edges = tree.edges.filter(edge => !edge.includes(node.id));
          state.selected = undefined;
          state.connecting = '';
        }, 'Card deleted. Undo restores its connections.', 'mt-undo'); break;
        case 'move-node': app.dialog('Move card', `<label>Horizontal position<input type="number" min="8" step="1" name="x" value="${node.x}" required></label><label>Vertical position<input type="number" min="8" step="1" name="y" value="${node.y}" required></label><small>You can also focus a card and press Alt + arrow keys to move it.</small>`, values => move(node, Number(values.get('x')), Number(values.get('y'))), 'Move card'); break;
        case 'rename': app.dialog('Rename metric tree', nameField(tree.title), values => {
          const title = values.get('title').trim();
          if (!title) return 'Enter a name for the metric tree.';
          if (title !== tree.title) commit(() => { tree.title = title; }, 'Tree renamed.', 'mt-list', true);
        }); break;
        case 'favorite': commit(() => { tree.favorite = !tree.favorite; }, tree.favorite ? 'Removed from favorites.' : 'Added to favorites.', 'mt-favorite', true); break;
        case 'share': share(); break;
        case 'exit-preview': state.viewer = ''; state.previewScope = null; paint('mt-share'); break;
        case 'copy': {
          const url = location.href;
          const showLink = () => app.dialog('Tree link', `<label>Link<input readonly value="${text(url)}"></label>`, () => {}, 'Done');
          if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(() => app.notify('Tree link copied.'), showLink);
          else showLink();
          break;
        }
        case 'undo': undo(); break;
        case 'arrange': arrange(); break;
        case 'charts': commit(() => { tree.charts = !tree.charts; }, tree.charts ? 'Metric charts hidden.' : 'Metric charts shown.', 'mt-canvas'); break;
        case 'as-of': app.dialog('As of date', `<label>End date<input type="date" name="date" max="${app.date()}" value="${app.date(activeScope().endDay)}" required></label><small>This date is the last day of each metric’s selected time range.</small>`, values => {
          const day = (Date.parse(app.date()) - Date.parse(values.get('date'))) / millisecondDay;
          setScope({ endDay: day }, 'mt-as-of');
        }, 'Set date'); break;
        case 'filter': filterDialog(); break;
        case 'clear-filter': setScope({ filter: null }, 'mt-filter'); break;
        case 'add-note-context': annotation(node); break;
        case 'edit-note-context': annotation(node, node.annotations.find(note => note.id === control.dataset.target)); break;
        case 'delete-note-context': commit(() => { node.annotations = node.annotations.filter(note => note.id !== control.dataset.target); }, 'Annotation removed.', 'mt-add-note-context'); break;
        case 'link-context': attachContext(node); break;
        case 'open-context': { const [kind, id] = control.dataset.target.split('/'); app.go(kind, id); break; }
        case 'unlink-context': {
          const [kind, id] = control.dataset.target.split('/');
          commit(() => {
            if (kind === 'experiments') node.experiments = node.experiments.filter(item => item !== id);
            else node.pinned = node.pinned.filter(link => link.kind !== kind || link.id !== id);
          }, 'Context link removed.', 'mt-link-context');
          break;
        }
        case 'hand': case 'select': state.tool = action; paint(); break;
        case 'zoom-in': zoom(state.zoom + .1); break;
        case 'zoom-out': zoom(state.zoom - .1); break;
        case 'fit': {
          if (surface.clientWidth <= 2 || surface.clientHeight <= 2) break;
          state.zoom = Math.min(1, (surface.clientWidth - 2) / plane.offsetWidth, (surface.clientHeight - 2) / plane.offsetHeight);
          state.scroll = [0, 0];
          paint();
          break;
        }
      }
    }

    function pointerDown(event) {
      if (event.button !== 0 || !surface.contains(event.target)) return;
      ignoreClick = false;
      const card = event.target.closest('.mt-node');
      const node = card && index.get(card.dataset.node);
      const dragCard = state.tool === 'select' && canEdit() && !state.connecting && event.target.closest('.mt-card');
      const pan = state.tool === 'hand' && !event.target.closest('button');
      if (!pan && !dragCard) return;
      if (dragCard && event.pointerType === 'touch') return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, left: surface.scrollLeft, top: surface.scrollTop, node: dragCard ? node : null, card, started: false };
    }

    function pointerMove(event) {
      if (event.pointerId !== gesture?.id) return;
      const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
      if (!gesture.started && Math.hypot(dx, dy) < 5) return;
      if (!gesture.started) {
        gesture.started = true;
        surface.setPointerCapture(event.pointerId);
        surface.setAttribute('data-dragging', '');
      }
      if (!gesture.node) { surface.scrollTo(gesture.left - dx, gesture.top - dy); return; }
      const node = gesture.node;
      gesture.position = { x: Math.max(8, node.x + dx / state.zoom), y: Math.max(8, node.y + dy / state.zoom) };
      gesture.card.style.left = `${gesture.position.x}px`;
      gesture.card.style.top = `${gesture.position.y}px`;
      index.set(node.id, { ...node, ...gesture.position });
      edges.innerHTML = graphEdges(index, tree.edges, state.selected);
    }

    function pointerEnd(event) {
      if (event.pointerId !== gesture?.id) return;
      const completed = gesture;
      gesture = undefined;
      if (!completed.started) return;
      surface.removeAttribute('data-dragging');
      if (!completed.position) return;
      ignoreClick = true;
      const { node, position } = completed;
      if (event.type === 'pointercancel' || (Math.round(position.x) === node.x && Math.round(position.y) === node.y)) paint();
      else move(node, position.x, position.y);
    }

    function keyDown(event) {
      if (event.target.matches('input,textarea,select') || event.defaultPrevented) return;
      if (event.key === 'Escape' && state.connecting) { state.connecting = ''; paint('mt-canvas'); event.preventDefault(); return; }
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); return; }
      if (state.connecting) return;
      const card = event.target.closest('.mt-card');
      if (!card) return;
      const node = index.get(card.closest('[data-node]').dataset.node);
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (!canEdit()) return;
        event.preventDefault();
        if (node.id !== state.selected || !state.inspector) select(node.id);
        shell.querySelector('[data-action=delete-node]').click();
      } else if (event.altKey && event.key.startsWith('Arrow') && canEdit()) {
        event.preventDefault();
        const step = event.shiftKey ? 40 : 10;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        move(node, node.x + dx, node.y + dy);
      }
    }

    const listeners = {
      click: action, keydown: keyDown, pointerdown: pointerDown, pointermove: pointerMove, pointerup: pointerEnd, pointercancel: pointerEnd,
      change: event => { if (event.target.hasAttribute('data-scope-period')) setScope({ days: Number(event.target.value) }, 'mt-period'); },
      input: event => { if (event.target.dataset.focus === 'mt-search') { state.search = event.target.value; paint('mt-search'); } },
    };
    paint();
    for (const [type, handler] of Object.entries(listeners)) root.addEventListener(type, handler);
    return () => { for (const [type, handler] of Object.entries(listeners)) root.removeEventListener(type, handler); };
  }

  app.views['metric-tree'] = (root, route) => {
    const tree = app.project().trees[route.id];
    return tree ? renderTree(root, tree) : treeList(root, route);
  };
})();
