(() => {
  'use strict';
  const app = window.CohortLens;
  const h = app.text;
  const profileKeys = ['Name', 'Email', 'Platform', 'UTM Medium', 'Country', 'Plan', 'Browser', 'Variant'];
  const original = ['name', 'email', 'platform', 'channel', 'country', 'plan', 'browser', 'variant'];
  const sysKeys = ['Distinct ID', 'Event ID', 'Session ID'];
  const project = app.project;
  const dict = () => project().lexicon;
  const role = () => app.actor?.().role ?? project().settings.role;
  const elevated = () => ['Admin', 'Owner'].includes(role());
  const canEdit = () => role() !== 'Consumer';
  const writeActions = new Set(['add-profile', 'cohort', 'new', 'edit', 'delete', 'duplicate', 'save', 'add-rule', 'add-group', 'remove-rule', 'fill', 'undo-fills', 'edit-definition', 'visibility', 'bulk-hide', 'bulk-show']);
  const cmp = (a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : String(a ?? '').localeCompare(String(b ?? ''), 'en', { numeric: true });
  const contains = (value, query) => String(value ?? '').toLowerCase().includes(query.trim().toLowerCase());
  const newest = (a, b) => a.day - b.day || b.time - a.time || cmp(a.id, b.id);
  const dateTime = event => `${app.date(event.day)} ${app.formatTime(event.time)} UTC`;
  const option = (value, label, chosen) => `<option value="${h(value)}"${value === chosen ? ' selected' : ''}>${h(label)}</option>`;
  const select = (key, label, choices, value, blank) => `<select aria-label="${h(label)}" data-field="${key}" data-focus="data-${key}">${blank == null ? '' : option('', blank, value)}${choices.map(item => Array.isArray(item) ? option(item[0], item[1], value) : option(item, item, value)).join('')}</select>`;
  const search = (key, label, value) => `<input type="search" data-field="${key}" data-focus="data-${key}" aria-label="${h(label)}" placeholder="${h(label)}" value="${h(value)}">`;
  const button = (action, label, key = '', extra = '') => {
    const disabled = writeActions.has(action) && !canEdit() || action === 'save-rules' && !elevated();
    return `<button type="button" data-data-action="${action}" data-focus="data-${action}${key ? `-${h(key)}` : ''}"${key ? ` data-key="${h(key)}"` : ''}${extra}${disabled && !extra.includes(' disabled') ? ' disabled title="Requires edit access"' : ''}>${label}</button>`;
  };
  const primary = (action, label) => button(action, label, '', ' class="primary"');
  const link = (action, label, key, extra = '') => button(action, h(label), key, ` class="dl-link"${extra}`);
  const empty = (title, detail = '') => `<div class="dl-empty"><strong>${h(title)}</strong>${detail ? `<p>${h(detail)}</p>` : ''}</div>`;
  const head = (title, actions = '', trail = '') => `<header class="dl-head">${trail ? `<div class="dl-trail">${trail}</div>` : ''}<div class="dl-headline"><h1>${h(title)}</h1><div class="dl-actions">${actions}</div></div></header>`;
  const wrap = (cols, rows, name) => `<div class="dl-table-wrap hid-data-scroll" tabindex="0" role="region" aria-label="${h(name)}"><table class="hid-data-table"><thead><tr>${cols}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const col = name => `<th scope="col">${h(name)}</th>`;
  const read = (form, key) => String(form.get(key) ?? '').trim();
  const words = value => String(value ?? '').split(',').map(word => word.trim()).filter(Boolean);

  function dataLabel(kind, raw) { return dict()[kind]?.[raw]?.label || raw; }
  function dataChoices(kind, selected) {
    const raw = kind === 'events' ? app.eventNames : kind === 'profiles' ? profileKeys : app.properties;
    return raw.filter(key => {
      const entry = dict()[kind]?.[key];
      return key === selected || !(entry?.hidden || entry?.status === 'Pending');
    });
  }
  const choices = (kind, selected) => dataChoices(kind, selected).map(raw => [raw, dataLabel(kind, raw)]);
  const sourceTitle = params => params?.title || params?.source?.title || params?.source?.label || (typeof params?.source === 'string' ? params.source : 'Analysis selection');
  const pick = (params, key) => Array.isArray(params?.[key]) ? params[key] : Array.isArray(params?.source?.[key]) ? params.source[key] : undefined;
  function allowed(items, ids, get = row => row.id) {
    if (ids === undefined) return items;
    const matching = new Set(ids);
    return items.filter(item => matching.has(get(item)));
  }
  function profile(user) {
    const overrides = project().profileEdits?.[user.id];
    if (overrides?.deleted) return {};
    return { ...Object.fromEntries(profileKeys.map((key, i) => [key, user[original[i]]])), ...overrides?.values };
  }
  const person = (user, value = profile(user)) => value.Name || user.id;
  const actorRows = () => [...app.users(), ...Object.values(project().addedProfiles ?? {}).filter(user => app.state.viewId !== 'mobile' || profile(user).Platform !== 'Web')];
  const eventValue = (row, key) => key === 'Distinct ID' ? row.userId : key === 'Event ID' ? row.id : key === 'Session ID' ? row.sessionId : app.propertyValue(row, key);
  function compare(value, operator, sought) {
    if (operator === 'is set') return value !== undefined && value !== '';
    if (operator === 'is not set') return value === undefined || value === '';
    if (value === undefined) return false;
    const target = typeof value === 'number' && String(sought).trim() !== '' ? Number(sought) : sought;
    if (operator === 'is not') return value !== target;
    if (operator === 'contains') return contains(value, sought);
    if (operator === 'greater than') return typeof value === 'number' && value > target;
    if (operator === 'less than') return typeof value === 'number' && value < target;
    return value === target;
  }
  const typed = value => value === undefined ? '<span class="dl-missing">—</span>' : `<span class="dl-value">${h(value)}</span>`;
  const typeOf = value => ({ number: 'Number', boolean: 'Boolean', string: 'String' })[typeof value] ?? 'Unknown';
  function properties(entries, showType = false) {
    return `<dl class="dl-properties">${entries.map(([key, value]) => `<div><dt>${h(key)}</dt><dd>${typed(value)}${showType ? `<small>${typeOf(value)}</small>` : ''}</dd></div>`).join('')}</dl>`;
  }
  function scopeBanner(params, count, removed, label) {
    return removed ? '' : `<div class="dl-source"><div><strong>${h(sourceTitle(params))}</strong><small>${count.toLocaleString()} ${h(label)} in source selection</small></div>${button('unscope', 'Remove scope')}</div>`;
  }
  function setMounted(root, ui, draw, actions, changed, options = {}) {
    function render(focus) {
      const top = root.querySelector('.dl-table-wrap')?.scrollTop ?? 0;
      const left = root.querySelector('.dl-table-wrap')?.scrollLeft ?? 0;
      draw();
      const table = root.querySelector('.dl-table-wrap');
      if (table) table.scrollTo(left, top);
      if (focus) root.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    }
    const listeners = new AbortController();
    root.addEventListener('click', event => {
      const target = event.target.closest('[data-data-action]');
      if (target) actions(target.dataset.dataAction, target.dataset.key, target, render);
    }, { signal: listeners.signal });
    function field(event) {
      const target = event.target;
      const live = target.type === 'search' || target.hasAttribute('data-live');
      if (!target.dataset.field || event.type === 'change' && live || event.type === 'input' && !live) return;
      const caret = live ? target.selectionStart : null;
      const result = changed?.(target.dataset.field, target.type === 'checkbox' ? target.checked : target.value, target);
      if (result === false) return;
      render(result || target.dataset.focus);
      if (caret !== null) root.querySelector(`[data-focus="${CSS.escape(target.dataset.focus)}"]`)?.setSelectionRange(caret, caret);
    }
    root.addEventListener('input', field, { signal: listeners.signal });
    root.addEventListener('change', field, { signal: listeners.signal });
    root.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const key = options.escape?.();
      if (key) { event.preventDefault(); render(key); }
    }, { signal: listeners.signal });
    render();
    return () => listeners.abort();
  }
  function state(route, defaults) { return route.dataState ??= defaults; }
  function paging(total, ui, size = 35) {
    ui.page = Math.min(ui.page, Math.max(0, Math.ceil(total / size) - 1));
    const start = ui.page * size;
    return { start, end: start + size, footer: total <= size ? '' : `<footer class="dl-pagination"><span>${start + 1}–${Math.min(start + size, total)} of ${total.toLocaleString()}</span>${button('prev', '← Previous', '', ui.page ? '' : ' disabled')}${button('next', 'Next →', '', start + size < total ? '' : ' disabled')}</footer>` };
  }
  function sortHead(ui, key, label = key) {
    const current = ui.sort === key;
    return `<th scope="col"${current ? ` aria-sort="${ui.desc ? 'descending' : 'ascending'}"` : ''}>${button('sort', `${h(label)}${current ? ui.desc ? ' ↓' : ' ↑' : ''}`, key, ' class="dl-sort"')}</th>`;
  }
  function sortAction(ui, key) {
    if (ui.sort === key) ui.desc = !ui.desc;
    else { ui.sort = key; ui.desc = false; }
    ui.page = 0;
  }
  function columnDialog(keys, current, name, onSave) {
    app.dialog('Edit columns', `<p>Choose the ${name} shown in the table and CSV export.</p><div class="dl-checks">${keys.map(([key, label]) => `<label><input type="checkbox" name="columns" value="${h(key)}"${current.includes(key) ? ' checked' : ''}> ${h(label)}</label>`).join('')}</div>`, form => onSave(form.getAll('columns')), 'Apply');
  }
  const periods = [['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['60', 'Last 60 days'], ['90', 'Last 90 days'], ['all', 'All time'], ['custom', 'Custom range']];
  const dateInput = (key, label, value) => `<label>${h(label)} <input type="date" aria-label="${h(label)}" data-field="${key}" data-focus="data-${key}" value="${h(value)}" max="${app.date()}"></label>`;
  function dateControls(ui) {
    return `${select('days', 'Date range', periods, ui.days)}${ui.days === 'custom' ? `${dateInput('from', 'From', ui.from)}${dateInput('to', 'To', ui.to)}` : ''}`;
  }
  function dateMatch(event, ui) {
    if (ui.days === 'custom') { const day = app.date(event.day); return (!ui.from || day >= ui.from) && (!ui.to || day <= ui.to); }
    return ui.days === 'all' || event.day < Number(ui.days);
  }
  const operators = ['is', 'is not', 'contains', 'greater than', 'less than', 'is set', 'is not set'];
  function filterControls(ui, keys) {
    const editing = ui.property ? `${select('operator', 'Property operator', operators, ui.operator)}${['is set', 'is not set'].includes(ui.operator) ? '' : search('value', 'Property value', ui.value)}${button('clear-property', 'Remove property filter')}${button('add-property', 'Add another filter', '', currentFilter(ui) ? '' : ' disabled')}` : '';
    return `${(ui.filters ?? []).map((filter, index) => button('remove-property', `${h(ruleLabel({ ...filter, type: 'property' }))} ×`, String(index), ' class="dl-filter-chip"')).join('')}${select('property', 'Filter property', keys, ui.property, '+ Filter by property')}${editing}`;
  }
  function currentFilter(ui) {
    return ui.property && (ui.value || ['is set', 'is not set'].includes(ui.operator)) ? { property: ui.property, operator: ui.operator, value: ui.value } : null;
  }
  function allFilters(ui) {
    const current = currentFilter(ui);
    return current ? [...ui.filters ?? [], current] : ui.filters ?? [];
  }
  function changeFilter(action, key, ui) {
    if (action === 'remove-property') ui.filters.splice(Number(key), 1);
    else if (action === 'add-property' || action === 'clear-property') {
      if (action === 'add-property') (ui.filters ??= []).push(currentFilter(ui));
      Object.assign(ui, { property: '', operator: 'is', value: '' });
    } else return false;
    ui.page = 0;
    return true;
  }
  function filterMatch(row, filters, accessor) {
    return filters.every(filter => compare(accessor(row, filter.property), filter.operator, filter.value));
  }
  function openReplay(event, title) {
    app.go('replay', null, { ids: [event.userId], sessionIds: [event.sessionId], eventIds: [event.id], title, source: { view: 'events', label: title } });
  }
  function eventDetails(event, ui, includeProfile) {
    const raw = ui.json ? `<pre class="dl-json">${h(JSON.stringify({ event: event.name, distinct_id: event.userId, time: `${app.date(event.day)}T${app.formatTime(event.time)}:00Z`, event_id: event.id, session_id: event.sessionId, properties: event.properties }, null, 2))}</pre>` : `<div class="dl-property-grid"><section><h3>Your Properties</h3>${properties(Object.entries(event.properties), true)}</section><section><h3>Mixpanel Properties</h3>${properties([['Distinct ID', event.userId], ['Event ID', event.id], ['Session ID', event.sessionId], ['Time', dateTime(event)]])}</section></div>`;
    const lex = dict().events[event.name];
    return `<div class="dl-event-detail"><div class="dl-detail-top"><div><h3>${h(lex?.label || event.name)} ${lex ? marker(lex, 'label') : ''}</h3>${lex?.label && lex.label !== event.name ? `<code>${h(event.name)}</code>` : ''}${lex?.description ? `<p>${h(lex.description)} ${marker(lex, 'description')}</p>` : ''}</div><div class="dl-actions">${button('json', ui.json ? 'Properties' : 'View JSON', event.id, ` aria-pressed="${Boolean(ui.json)}"`)}${includeProfile ? button('profile', 'Open profile', event.id) : button('occurrence', 'View in Events', event.id)}${button('replay', 'View Replay', event.id)}${button('definition', 'View definition', event.name)}</div></div>${raw}</div>`;
  }
  app.views.events = (root, route) => {
    const params = route.params;
    const ids = pick(params, 'eventIds') ?? pick(params, 'ids');
    const ui = state(route, { query: '', event: '', days: ids ? 'all' : '30', from: app.date(29), to: app.date(), property: '', operator: 'is', value: '', sort: 'Time', desc: true, columns: ['Platform', 'Page URL'], expanded: ids?.length === 1 ? ids[0] : '', json: false, page: 0, removed: false });
    const events = app.events();
    const lookup = new Map(events.map(event => [event.id, event]));
    const people = new Map(app.users().map(user => [user.id, person(user)]));
    const keys = [...choices('properties', ui.property), ...sysKeys.map(key => [key, key])];
    let rows;
    const draw = () => {
      const scoped = allowed(events, ui.removed ? undefined : ids);
      const filters = allFilters(ui);
      const q = ui.query.trim();
      rows = scoped.filter(event => (!ui.event || event.name === ui.event) && dateMatch(event, ui) && filterMatch(event, filters, eventValue) && (!q || [event.name, dataLabel('events', event.name), event.userId, people.get(event.userId), event.id, event.sessionId, ...Object.values(event.properties)].some(value => contains(value, q))));
      const key = ui.sort;
      rows.sort((a, b) => (key === 'Time' ? (b.day - a.day || a.time - b.time) : key === 'Event' ? cmp(dataLabel('events', a.name), dataLabel('events', b.name)) : key === 'User' ? cmp(people.get(a.userId), people.get(b.userId)) : cmp(eventValue(a, key), eventValue(b, key))) * (ui.desc ? -1 : 1) || cmp(a.id, b.id));
      const page = paging(rows.length, ui);
      const body = rows.slice(page.start, page.end).map(event => {
        const opened = ui.expanded === event.id;
        return `<tr${opened ? ' class="dl-active"' : ''}><td class="dl-disclosure">${button('expand', opened ? '▾' : '▸', event.id, ` aria-label="${opened ? 'Collapse' : 'Inspect'} ${h(event.name)} at ${app.formatTime(event.time)}" aria-expanded="${opened}"`)}</td><th scope="row">${link('expand', dataLabel('events', event.name), event.id, ` aria-expanded="${opened}"`)}</th><td class="dl-nowrap">${dateTime(event)}</td><td>${link('profile', people.get(event.userId) ?? event.userId, event.id)}</td>${ui.columns.map(column => `<td>${typed(eventValue(event, column))}</td>`).join('')}</tr>${opened ? `<tr><td colspan="${4 + ui.columns.length}" class="dl-details-cell">${eventDetails(event, ui, true)}</td></tr>` : ''}`;
      }).join('');
      root.innerHTML = `<section class="dl">${head('Events', button('columns', 'Edit Columns') + button('export', 'Export CSV', '', rows.length ? '' : ' disabled'))}<div class="dl-tools"><div class="dl-actions">${dateControls(ui)}${select('event', 'Event name', choices('events', ui.event), ui.event, 'All Events')}${search('query', 'Search events', ui.query)}</div><div class="dl-actions">${filterControls(ui, keys)}${button('reset', 'Reset filters')}</div></div>${ids ? scopeBanner(params, allowed(events, ids).length, ui.removed, 'events') : ''}<div class="dl-list-title"><strong>${rows.length.toLocaleString()} Events</strong><small>Recorded project data · UTC</small></div>${rows.length ? wrap(col('') + sortHead(ui, 'Event') + sortHead(ui, 'Time') + sortHead(ui, 'User') + ui.columns.map(key => sortHead(ui, key, dataLabel('properties', key))).join(''), body, 'Event stream') : empty('No matching events', 'Change your filters or remove the source scope.')}${page.footer}</section>`;
    };
    return setMounted(root, ui, draw, (action, key, target, render) => {
      const event = lookup.get(key);
      if (action === 'profile') return app.go('profile', event.userId, { title: params?.title || event.name, source: params?.source ?? 'Events', eventIds: [event.id] });
      if (action === 'replay') return openReplay(event, event.name);
      if (action === 'definition') return app.go('lexicon', key, { section: 'events' });
      if (action === 'export') return app.csv('events.csv', [['Event', 'Time (UTC)', 'Distinct ID', ...ui.columns], ...rows.map(event => [event.name, dateTime(event), event.userId, ...ui.columns.map(key => eventValue(event, key))])]);
      if (action === 'columns') return columnDialog(keys, ui.columns, 'event properties', columns => { ui.columns = columns; if (!columns.includes(ui.sort) && keys.some(([key]) => key === ui.sort)) sortAction(ui, 'Time'); render(target.dataset.focus); });
      if (action === 'sort') sortAction(ui, key);
      if (action === 'expand') { ui.expanded = ui.expanded === key ? '' : key; ui.json = false; }
      if (action === 'json') ui.json = !ui.json;
      if (action === 'unscope') { ui.removed = true; ui.page = 0; }
      if (action === 'reset') Object.assign(ui, { query: '', event: '', days: ids && !ui.removed ? 'all' : '30', property: '', operator: 'is', value: '', filters: [], page: 0 });
      if (changeFilter(action, key, ui)) return render('data-property');
      if (action === 'prev' || action === 'next') ui.page += action === 'prev' ? -1 : 1;
      render(action === 'unscope' ? 'data-query' : target.dataset.focus);
    }, (field, value) => {
      ui[field] = value;
      if (field === 'property') { ui.value = ''; ui.operator = 'is'; }
      ui.page = 0;
    }, { escape: () => { const key = ui.expanded; ui.expanded = ''; return key && `data-expand-${key}`; } });
  };

  function recentByUser(events) {
    const latest = new Map();
    for (const event of events) if (!latest.has(event.userId) || newest(event, latest.get(event.userId)) < 0) latest.set(event.userId, event);
    return latest;
  }
  app.views.users = (root, route) => {
    const params = route.params;
    const ids = pick(params, 'ids');
    const ui = state(route, { query: '', mode: 'all', property: '', operator: 'is', value: '', behavior: '', behaviorDays: '30', sort: 'Last seen', desc: true, columns: ['Email', 'Platform', 'Country', 'Plan'], page: 0, removed: false, selected: [] });
    const latest = recentByUser(app.events());
    let rows;
    const draw = () => {
      const people = actorRows();
      const scoped = allowed(people, ui.removed ? undefined : ids);
      const filters = allFilters(ui);
      const performed = ui.behavior ? new Set(app.events().filter(event => event.name === ui.behavior && event.day < Number(ui.behaviorDays)).map(event => event.userId)) : null;
      rows = scoped.map(user => ({ user, profile: profile(user) })).filter(({ user, profile }) =>
        (ui.mode === 'profiles' ? Object.keys(profile).length : latest.has(user.id) || ids && !ui.removed) &&
        (!performed || performed.has(user.id)) && filterMatch(profile, filters, (row, key) => key === 'Distinct ID' ? user.id : row[key]) &&
        (!ui.query.trim() || [user.id, ...Object.values(profile)].some(value => contains(value, ui.query))));
      const name = row => person(row.user, row.profile);
      const seen = row => { const event = latest.get(row.user.id); return event ? (100 - event.day) * 1440 + event.time : -1; };
      rows.sort((a, b) => (ui.sort === 'Last seen' ? seen(a) - seen(b) : ui.sort === 'User' ? cmp(name(a), name(b)) : cmp(a.profile[ui.sort], b.profile[ui.sort])) * (ui.desc ? -1 : 1) || cmp(a.user.id, b.user.id));
      const visibleIds = new Set(rows.map(({ user }) => user.id));
      ui.selected = ui.selected.filter(id => visibleIds.has(id));
      const marked = new Set(ui.selected);
      const page = paging(rows.length, ui);
      const visible = rows.slice(page.start, page.end);
      const toggleAll = visible.length && visible.every(({ user }) => marked.has(user.id));
      const body = visible.map(({ user, profile }) => `<tr${marked.has(user.id) ? ' class="dl-active"' : ''}><td><input type="checkbox" data-field="row" data-key="${h(user.id)}" data-focus="data-user-check-${h(user.id)}" aria-label="Select ${h(person(user, profile))}, ${user.id}"${marked.has(user.id) ? ' checked' : ''}></td><th scope="row"><span class="dl-person"><span aria-hidden="true" class="dl-avatar">${h(initials(profile.Name))}</span><span>${link('profile', person(user, profile), user.id)}<small>${h(user.id)}</small></span></span></th><td class="dl-nowrap">${latest.has(user.id) ? dateTime(latest.get(user.id)) : '—'}</td>${ui.columns.map(key => `<td>${typed(profile[key])}</td>`).join('')}</tr>`).join('');
      const behavior = `${select('behavior', 'Filter by activity', choices('events', ui.behavior), ui.behavior, '+ Performed event')}${ui.behavior ? select('behaviorDays', 'Activity window', periods.slice(0, 5), ui.behaviorDays) : ''}`;
      root.innerHTML = `<section class="dl">${head('Users', button('columns', 'Edit Columns') + button('export', 'Export CSV', '', rows.length ? '' : ' disabled') + primary('add-profile', '+ Add Profile'))}<div class="dl-tools"><div class="dl-actions">${select('mode', 'User source', [['all', 'All Users'], ['profiles', 'Users with Profiles']], ui.mode)}${search('query', 'Search users', ui.query)}${behavior}</div><div class="dl-actions">${filterControls(ui, [['Distinct ID', 'Distinct ID'], ...choices('profiles', ui.property)])}</div></div>${ids ? scopeBanner(params, allowed(people, ids).length, ui.removed, 'users') : ''}<div class="dl-list-title"><strong>${rows.length.toLocaleString()} Users${marked.size ? ` · ${marked.size} selected` : ''}</strong>${button('cohort', 'Save as Cohort', '', rows.length ? '' : ' disabled')}</div>${rows.length ? wrap(`<th scope="col"><input type="checkbox" data-field="all-rows" data-focus="data-all-rows" aria-label="Select all users on this page"${toggleAll ? ' checked' : ''}></th>${sortHead(ui, 'User')}${sortHead(ui, 'Last seen')}${ui.columns.map(key => sortHead(ui, key, dataLabel('profiles', key))).join('')}`, body, 'Users and profiles') : empty('No matching users', 'Change your search, property filter, activity filter, or source scope.')}${page.footer}</section>`;
    };
    return setMounted(root, ui, draw, (action, key, target, render) => {
      if (action === 'profile') return app.go('profile', key, !ui.removed && ids !== undefined ? { ...params, userIds: ids } : undefined);
      if (action === 'columns') return columnDialog(choices('profiles').filter(([key]) => key !== 'Name'), ui.columns, 'profile properties', columns => { ui.columns = columns; if (!columns.includes(ui.sort) && profileKeys.includes(ui.sort)) sortAction(ui, 'Last seen'); render(target.dataset.focus); });
      if (action === 'add-profile') return profileEditor(null, () => { ui.mode = 'profiles'; render(target.dataset.focus); });
      const selected = new Set(ui.selected);
      const people = selected.size ? rows.filter(({ user }) => selected.has(user.id)) : rows;
      if (action === 'export') return app.csv('users.csv', [['Distinct ID', 'Name', 'Last seen (UTC)', ...ui.columns], ...people.map(({ user, profile }) => [user.id, profile.Name, latest.has(user.id) ? dateTime(latest.get(user.id)) : '', ...ui.columns.map(key => profile[key])])]);
      if (action === 'cohort') {
        const reportRules = !ui.removed && pick(params, 'ids') !== undefined && Array.isArray(params?.source?.rules) ? params.source.rules : [];
        const filters = allFilters(ui);
        const fixed = selected.size || ui.query.trim() || ui.mode !== 'all' || filters.some(filter => filter.property === 'Distinct ID') || !ui.removed && ids !== undefined && !reportRules.length;
        const rules = fixed ? [{ type: 'ids', ids: people.map(({ user }) => user.id) }] : [...reportRules];
        if (!fixed && !reportRules.length) rules.push({ type: 'activity' });
        for (const filter of filters) if (filter.property !== 'Distinct ID') rules.push({ type: 'property', ...filter });
        if (ui.behavior) rules.push({ type: 'event', event: ui.behavior, operator: 'at least', count: 1, days: Number(ui.behaviorDays) });
        return app.go('cohorts', null, { create: true, ids: people.map(({ user }) => user.id), rules, source: !ui.removed && ids !== undefined ? params?.source : undefined, title: !ui.removed && ids !== undefined ? params?.title : undefined });
      }
      if (action === 'sort') sortAction(ui, key);
      if (action === 'unscope') { ui.removed = true; ui.page = 0; }
      if (changeFilter(action, key, ui)) return render('data-property');
      if (action === 'prev' || action === 'next') ui.page += action === 'prev' ? -1 : 1;
      render(action === 'unscope' ? 'data-query' : target.dataset.focus);
    }, (field, value, target) => {
      if (field === 'row' || field === 'all-rows') {
        const selected = new Set(ui.selected);
        const keys = field === 'row' ? [target.dataset.key] : rows.slice(ui.page * 35, (ui.page + 1) * 35).map(({ user }) => user.id);
        for (const key of keys) value ? selected.add(key) : selected.delete(key);
        ui.selected = [...selected];
      } else {
        ui[field] = value;
        if (field === 'property') { ui.operator = 'is'; ui.value = ''; }
        ui.page = 0;
      }
    });
  };
  function initials(name) { return name ? name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase() : 'ID'; }
  function profileEditor(user, onSave) {
    const details = user ? profile(user) : {};
    app.dialog(user ? 'Edit Profile' : 'Add Profile', `${user ? `<p>Distinct ID: <code>${h(user.id)}</code>. Changes apply to the latest profile only.</p>` : '<label>Distinct ID<input name="id" required></label>'}${profileKeys.map(key => `<label>${h(key)}<input name="${h(key)}" value="${h(details[key])}"${key === 'Email' ? ' type="email"' : ''}></label>`).join('')}`, form => {
      const id = user?.id ?? read(form, 'id');
      const values = Object.fromEntries(profileKeys.map(key => [key, read(form, key)]).filter(([, value]) => value));
      if (!id || !Object.keys(values).length) return 'Enter a distinct ID and at least one profile property.';
      const edits = project().profileEdits ??= {};
      if (!user && (app.fixture.users.some(row => row.id === id) || Object.hasOwn(project().addedProfiles ?? {}, id))) return 'That distinct ID already belongs to a user.';
      if (!user) Object.defineProperty(project().addedProfiles ??= {}, id, { value: { id, projectId: app.state.projectId }, writable: true, enumerable: true, configurable: true });
      Object.defineProperty(edits, id, { value: { values: Object.fromEntries(profileKeys.map(key => [key, values[key] ?? ''])), updated: new Date().toISOString() }, writable: true, enumerable: true, configurable: true });
      app.save();
      onSave(id);
      app.notify('Profile saved');
    });
  }
  app.views.profile = (root, route) => {
    const user = actorRows().find(user => user.id === route.id);
    if (!user) { root.innerHTML = `<section class="dl">${head('User Profile')}${empty('User not found in this data view')}${button('back', '← Back')}</section>`; root.querySelector('[data-data-action]').onclick = app.back; return; }
    const params = route.params;
    const eventIds = pick(params, 'eventIds');
    const sessionIds = pick(params, 'sessionIds');
    const ui = state(route, { days: eventIds || sessionIds ? 'all' : '30', from: app.date(29), to: app.date(), event: '', query: '', expanded: '', json: false, removed: false });
    const all = app.events().filter(event => event.userId === user.id).sort(newest);
    const lookup = new Map(all.map(event => [event.id, event]));
    const matched = allowed(allowed(all, eventIds), sessionIds, event => event.sessionId);
    const sessionActivity = allowed(all, sessionIds ?? matched.map(event => event.sessionId), event => event.sessionId);
    const hasSource = eventIds !== undefined || sessionIds !== undefined;
    const canShowSessionActivity = eventIds !== undefined && sessionActivity.length > matched.length;
    if (!ui.expanded && !ui.closed && (eventIds || sessionIds)) ui.expanded = matched[0]?.id || '';
    let activity;
    const draw = () => {
      const details = profile(user);
      const latest = project().profileEdits?.[user.id]?.updated?.slice(0, 10) || (all[0] ? app.date(all[0].day) : '—');
      const source = hasSource && !ui.removed
        ? `<div class="dl-source"><div><strong>${h(sourceTitle(params))}</strong><small>${matched.length} matched ${matched.length === 1 ? 'event' : 'events'}${ui.sessionActivity ? ` · Showing ${sessionActivity.length} events from matching sessions` : ''}</small></div><div class="dl-actions">${canShowSessionActivity ? button('session-activity', ui.sessionActivity ? 'Show matched events' : 'View matching session activity') : ''}${button('unscope', 'Remove scope')}</div></div>`
        : !hasSource && (params?.source || params?.title) ? `<div class="dl-source"><div><strong>${h(sourceTitle(params))}</strong><small>Showing activity for this user</small></div></div>` : '';
      activity = hasSource && !ui.removed ? ui.sessionActivity ? sessionActivity : matched : all;
      activity = activity.filter(event => dateMatch(event, ui) && (!ui.event || event.name === ui.event));
      let day = -1;
      const feed = activity.map(event => {
        const newDay = event.day !== day;
        day = event.day;
        const opened = ui.expanded === event.id;
        return `${newDay ? `<h3 class="dl-date-label">${app.formatDate(day)} <small>${app.date(day)}</small></h3>` : ''}<article class="dl-activity${opened ? ' dl-active' : ''}">${button('expand', `<time>${app.formatTime(event.time)}</time><span class="dl-event-dot" aria-hidden="true"></span><strong>${h(dataLabel('events', event.name))}</strong><span aria-hidden="true">${opened ? '▾' : '▸'}</span>`, event.id, ` aria-expanded="${opened}" class="dl-feed-row"`)}${opened ? eventDetails(event, ui, false) : ''}</article>`;
      }).join('');
      root.innerHTML = `<section class="dl">${head(person(user, details), button('replays', 'View Replays', '', activity.length ? '' : ' disabled') + button('edit', 'Edit Profile'), button('back', '← Users'))}${source}<div class="dl-profile"><aside class="dl-profile-card"><div class="dl-identity"><span class="dl-avatar" aria-hidden="true">${h(initials(details.Name))}</span><div><h2>${h(person(user, details))}</h2><small>${h(details.Email || user.id)}</small></div></div>${properties([['Distinct ID', user.id], ['Last active', all[0] ? dateTime(all[0]) : undefined], ['Profile updated', latest]])}<div class="dl-section"><h2>User Profile Properties</h2><small>Current values</small>${search('query', 'Search profile properties', ui.query)}${Object.keys(details).length ? properties(Object.entries(details).filter(([key, value]) => value && [key, value].some(item => contains(item, ui.query)))) : empty('No profile properties', 'Tracked activity remains attributed to this distinct ID.')}</div>${Object.keys(details).length ? button('delete', 'Delete profile properties', '', ' class="dl-danger-link"') : ''}</aside><div class="dl-feed"><div class="dl-feed-head"><div><h2>Activity Feed</h2><small>${activity.length} events · UTC</small></div><div class="dl-actions">${dateControls(ui)}${select('event', 'Activity event', [...new Set(all.map(event => event.name))].map(key => [key, dataLabel('events', key)]), ui.event, 'All Events')}</div></div>${feed || empty('No activity in this view', 'Change the date range or event filter to see other recorded activity.')}</div></div></section>`;
    };
    return setMounted(root, ui, draw, (action, key, target, render) => {
      const event = lookup.get(key);
      if (action === 'back') return app.back();
      if (action === 'edit') return profileEditor(user, () => render(target.dataset.focus));
      if (action === 'delete') return app.dialog('Delete profile properties?', '<p>Current profile properties will be removed. Tracked events will remain linked to this distinct ID.</p>', () => {
        Object.defineProperty(project().profileEdits ??= {}, user.id, { value: { deleted: true }, writable: true, enumerable: true, configurable: true });
        app.save(); render('data-edit'); app.notify('Profile properties deleted');
      }, 'Delete');
      if (action === 'replays') return app.go('replay', null, { ids: [user.id], sessionIds: [...new Set(activity.map(row => row.sessionId))], eventIds: activity.map(row => row.id), title: person(user), source: params?.source ?? 'Profile activity' });
      if (action === 'replay') return openReplay(event, person(user));
      if (action === 'occurrence') return app.go('events', null, { ids: [event.id], title: `${event.name} · ${person(user)}`, source: 'Profile activity' });
      if (action === 'definition') return app.go('lexicon', key, { section: 'events' });
      if (action === 'unscope') { ui.removed = true; return render('data-days'); }
      if (action === 'session-activity') {
        ui.sessionActivity = !ui.sessionActivity;
        const next = ui.sessionActivity ? sessionActivity : matched;
        if (ui.expanded && !next.some(event => event.id === ui.expanded)) {
          ui.expanded = next[0]?.id ?? '';
          ui.json = false;
        }
      }
      if (action === 'expand') { ui.expanded = ui.expanded === key ? '' : key; ui.closed = !ui.expanded; ui.json = false; }
      if (action === 'json') ui.json = !ui.json;
      render(target.dataset.focus);
    }, (field, value) => { ui[field] = value; }, { escape: () => { const key = ui.expanded; ui.expanded = ''; ui.closed = true; return key && `data-expand-${key}`; } });
  };

  const eventRule = () => ({ type: 'event', event: dataChoices('events')[0] ?? app.eventNames[0], operator: 'at least', count: 1, days: 30 });
  const cohortStore = () => project().cohorts;
  function ruleLabel(rule) {
    switch (rule.type) {
      case 'ids': return `In a fixed selection of ${rule.ids.length} users`;
      case 'report': return rule.label || rule.report.title || `${rule.report.type} · ${rule.markKey}`;
      case 'cohort': return `In ${cohortStore()[rule.cohortId]?.title ?? 'a deleted cohort'}`;
      case 'property': return `${rule.property} ${rule.operator}${['is set', 'is not set'].includes(rule.operator) ? '' : ` ${rule.value}`}`;
      case 'event': return `${dataLabel('events', rule.event)} · ${rule.operator}${['did not perform', 'first occurred'].includes(rule.operator) ? '' : ` ${rule.count}`} · last ${rule.days} days`;
      case 'group': return `${rule.match === 'any' ? 'Any' : 'All'} of ${rule.rules.length} conditions`;
      case 'activity': return 'Has recorded activity';
      default: return '';
    }
  }
  function membership() {
    const people = actorRows();
    const events = new Map();
    for (const event of app.events()) {
      const rows = events.get(event.userId);
      if (rows) rows.push(event);
      else events.set(event.userId, [event]);
    }
    const cached = new Map();
    const active = new Set();
    const testRules = (rules, match) => {
      const checks = rules.map(testRule);
      if (!checks.length) return () => true;
      return match === 'any' ? user => checks.some(check => check(user)) : user => checks.every(check => check(user));
    };
    function testRule(rule) {
      switch (rule.type) {
        case 'group': return testRules(rule.rules, rule.match);
        case 'ids': { const ids = new Set(rule.ids); return user => ids.has(user.id); }
        case 'cohort': { const ids = saved(rule.cohortId); return user => ids.has(user.id); }
        case 'report': { const ids = new Set(app.reportMembers(rule)); return user => ids.has(user.id); }
        case 'property': return user => compare(profile(user)[rule.property], rule.operator, rule.value);
        case 'activity': return user => events.has(user.id);
        case 'event': return user => {
          const rows = events.get(user.id) ?? [];
          if (rule.operator === 'first occurred') {
            let firstDay = -1;
            for (const event of rows) if (event.name === rule.event) firstDay = Math.max(firstDay, event.day);
            return firstDay >= 0 && firstDay < rule.days;
          }
          let count = 0;
          for (const event of rows) if (event.name === rule.event && event.day < rule.days) count++;
          if (rule.operator === 'did not perform') return count === 0;
          if (rule.operator === 'exactly') return count === Number(rule.count);
          if (rule.operator === 'at most') return count <= Number(rule.count);
          return count >= Number(rule.count);
        };
        default: return () => false;
      }
    }
    function evaluate(cohort) { return people.filter(testRules(cohort.rules, cohort.match)); }
    function saved(id) {
      if (cached.has(id)) return cached.get(id);
      if (!cohortStore()[id] || active.has(id)) return new Set();
      active.add(id);
      const ids = new Set(evaluate(cohortStore()[id]).map(user => user.id));
      active.delete(id);
      cached.set(id, ids);
      return ids;
    }
    return { evaluate, saved };
  }
  const resolving = new Set();
  function members(id) {
    if (resolving.has(id) || !Object.hasOwn(cohortStore(), id)) return [];
    resolving.add(id);
    try { return [...membership().saved(id)]; }
    finally { resolving.delete(id); }
  }
  function dependencies(rules) {
    return rules.flatMap(rule => {
      if (rule.type === 'cohort') return [rule.cohortId];
      if (rule.type === 'group') return dependencies(rule.rules);
      if (rule.type === 'report') return [rule.report.query, rule.boardFilter].flatMap(query => {
        if (!query) return [];
        const filters = [...query.filters ?? [], ...(query.slots ?? []).flatMap(slot => slot.filters ?? [])];
        const ids = filters.filter(filter => filter.cohortId).map(filter => filter.cohortId);
        if (query.breakdown?.startsWith('cohort:')) ids.push(query.breakdown.slice(7));
        return ids;
      });
      return [];
    });
  }
  function cycles(id, rules, seen = new Set()) {
    return dependencies(rules).some(dependency => {
      if (id && dependency === id) return true;
      if (!Object.hasOwn(cohortStore(), dependency) || seen.has(dependency)) return false;
      seen.add(dependency);
      return cycles(id, cohortStore()[dependency].rules, seen);
    });
  }
  function validRules(rules) {
    return rules.every(rule => {
      if (rule.type === 'group') return rule.rules.length > 0 && validRules(rule.rules);
      if (rule.type === 'cohort') return Object.hasOwn(cohortStore(), rule.cohortId);
      if (rule.type === 'property') return rule.property && (['is set', 'is not set'].includes(rule.operator) || rule.value !== '');
      if (rule.type === 'event') return rule.event && Number.isInteger(Number(rule.days)) && Number(rule.days) >= 1 && Number(rule.days) <= 36500 &&
        (['did not perform', 'first occurred'].includes(rule.operator) || rule.count !== '' && Number.isInteger(Number(rule.count)) && Number(rule.count) >= 0);
      return true;
    });
  }
  function ruleField(path, name, label, options, value, placeholder) {
    return select(`rule:${path}:${name}`, label, options, value, placeholder);
  }
  function ruleNumber(path, name, label, value, min) {
    return `<label>${label} <input class="dl-rule-number" inputmode="numeric" pattern="[0-9]+" aria-label="${label} (minimum ${min})" data-live data-field="rule:${path}:${name}" data-focus="data-rule:${path}:${name}" value="${h(value)}"></label>`;
  }
  function ruleRows(rules, editId, prefix = '') {
    return rules.map((rule, i) => {
      const path = `${prefix}${i}`;
      const type = ['group', 'report', 'ids', 'activity'].includes(rule.type) ? `<strong>${h(ruleLabel(rule))}</strong>` : ruleField(path, 'type', `Condition ${i + 1} kind`, [['event', 'Performed an event'], ['property', 'Profile property'], ['cohort', 'Cohort membership']], rule.type);
      let controls = '';
      if (rule.type === 'group') controls = `<div class=\"dl-rule-group\">${ruleField(path, 'match', 'Match group conditions', [['all', 'All (AND)'], ['any', 'Any (OR)']], rule.match)}${ruleRows(rule.rules, editId, `${path}.`)}${button('add-rule', '+ Add condition', path)}</div>`;
      if (rule.type === 'event') controls = `${ruleField(path, 'event', 'Event', choices('events', rule.event), rule.event)}${ruleField(path, 'operator', 'Event occurrence', ['at least', 'at most', 'exactly', 'did not perform', 'first occurred'], rule.operator)}${['did not perform', 'first occurred'].includes(rule.operator) ? '' : ruleNumber(path, 'count', 'Times', rule.count, 0)}${ruleNumber(path, 'days', 'Last days', rule.days, 1)}<small>${rule.days >= 1 && rule.days <= 36500 ? `${h(app.date(Number(rule.days) - 1))}–${app.date()} UTC` : 'Enter a day count from 1 to 36,500.'}</small>`;
      if (rule.type === 'property') controls = `${ruleField(path, 'property', 'Profile property', choices('profiles', rule.property), rule.property)}${ruleField(path, 'operator', 'Property comparison', operators, rule.operator)}${['is set', 'is not set'].includes(rule.operator) ? '' : search(`rule:${path}:value`, 'Property value', rule.value)}`;
      if (rule.type === 'cohort') controls = ruleField(path, 'cohortId', 'Saved cohort', Object.values(cohortStore()).filter(cohort => cohort.id !== editId).map(cohort => [cohort.id, cohort.title]), rule.cohortId, 'Choose a cohort');
      return `<div class=\"dl-rule\"><div class=\"dl-rule-top\">${type}${button('remove-rule', '×', path, ` class=\"icon-button\" aria-label=\"Remove condition ${i + 1}\"`)}</div><div class=\"dl-rule-fields\">${controls}</div></div>`;
    }).join('');
  }
  function locateRule(rules, path) {
    const parts = path.split('.').map(Number);
    for (const index of parts.slice(0, -1)) rules = rules[index].rules;
    return [rules, parts.at(-1)];
  }
  const cohortBlank = () => ({ title: '', description: '', match: 'all', rules: [eventRule()] });
  function startCohort(route, ui) {
    const { params, id } = route;
    const saved = Object.hasOwn(cohortStore(), id) ? cohortStore()[id] : null;
    if (saved) { ui.current = saved.id; if (params?.edit && canEdit()) ui.edit = structuredClone(saved); return; }
    if (canEdit() && (params?.create || params?.source || Array.isArray(params?.ids))) {
      const ids = pick(params, 'ids');
      const rules = params?.rules ?? params?.source?.rules ?? (ids ? [{ type: 'ids', ids }] : [eventRule()]);
      ui.edit = { ...cohortBlank(), title: params.title ?? '', rules: structuredClone(rules), ...(params.source ? { source: structuredClone(params.source) } : {}) };
    }
  }
  function cohortView(root, route, insideLexicon = false) {
    const ui = state(route, { query: '', current: '', edit: null, page: 0, started: false, errors: '' });
    if (!ui.started) { startCohort(route, ui); ui.started = true; }
    let preview = [];
    const draw = () => {
      const store = cohortStore();
      const cohort = ui.edit ?? store[ui.current];
      const list = Object.values(store).filter(item => contains(item.title, ui.query) || contains(item.description, ui.query));
      const engine = membership();
      const valid = cohort && validRules(cohort.rules) && !cycles(cohort.id, cohort.rules);
      preview = valid ? engine.evaluate(cohort) : [];
      const page = paging(preview.length, ui, 18);
      const navigation = `<div class=\"dl-tabs\">${['Events', 'Event Properties', 'Profile Properties', 'Cohorts', 'Data Rules', 'Tracking Plans'].map((label, index) => index === 3 ? button('active-tab', label, '', ' aria-current=\"page\"') : button('lex-tab', label, ['events','properties','profiles','','rules','plans'][index])).join('')}</div>`;
      const source = cohort?.source ? `<div class="dl-source"><div><strong>${h(sourceTitle({ source: cohort.source }))}</strong><small>Definition copied from analysis</small></div></div>` : '';
      const conditionMode = cohort?.match === 'any' ? 'any' : 'all';
      const editing = ui.edit ? `<div class="dl-section"><h2>${ui.edit.id ? 'Edit Cohort' : 'New Cohort'}</h2><label>Name ${search('edit-title', 'Cohort name', ui.edit.title)}</label><label>Description ${search('edit-description', 'Cohort description', ui.edit.description)}</label></div>${source}<div class="dl-section"><h2>Users who match</h2>${select('match', 'Match conditions', [['all', 'All conditions (AND)'], ['any', 'Any condition (OR)']], conditionMode)}${ruleRows(cohort.rules, cohort.id)}<div class="dl-actions">${button('add-rule', '+ Add condition')}${button('add-group', '+ Add group')}</div></div>${ui.errors ? `<p class="dl-validation" role="alert">${h(ui.errors)}</p>` : ''}<div class="dl-section dl-actions">${primary('save', 'Save Cohort')}${button('cancel', 'Cancel')}</div>` : '';
      const definition = !ui.edit && cohort ? `<div class="dl-section"><h2>${h(cohort.title)}</h2>${cohort.description ? `<p>${h(cohort.description)}</p>` : ''}<small>Users who match ${conditionMode} conditions</small><ul class="dl-condition-list">${cohort.rules.map(rule => `<li>${h(ruleLabel(rule))}</li>`).join('') || '<li>All users in this data view</li>'}</ul><div class="dl-actions">${button('edit', 'Edit Cohort')}${button('duplicate', 'Duplicate')}${button('delete', 'Delete')}${button('destinations', 'Export to…')}</div></div>${source}` : '';
      const matching = preview.slice(page.start, page.end).map(user => {
        const details = profile(user);
        return `<tr><th scope="row">${link('profile', person(user, details), user.id)}<small class="dl-block">${h(user.id)}</small></th><td>${typed(details.Platform)}</td><td>${typed(details.Country)}</td></tr>`;
      }).join('');
      const previewTools = `<div class="dl-list-title"><div><h2>Members preview</h2><small aria-live="polite">${valid ? `${preview.length.toLocaleString()} matching users` : 'Complete the definition to preview members'}</small></div><div class="dl-actions">${button('view-users', 'View Users', '', preview.length ? '' : ' disabled')}${button('export', 'Export CSV', '', preview.length ? '' : ' disabled')}</div></div>`;
      const content = cohort ? `<div class="dl-cohort-body"><section class="dl-cohort-definition">${editing || definition}</section><section class="dl-cohort-preview">${previewTools}${preview.length ? wrap(col('User') + col('Platform') + col('Country'), matching, 'Matching cohort members') : empty(valid ? 'No matching users' : 'No preview yet')}${page.footer}</section></div>` : empty('Choose a cohort', 'Open a saved definition or create a cohort to preview its members.');
      root.innerHTML = `<section class=\"dl\">${head(insideLexicon ? 'Lexicon' : 'Cohorts', primary('new', '+ New Cohort'))}${navigation}<div class=\"dl-cohorts\"><aside class=\"dl-cohort-list\"><h2>Saved Cohorts</h2>${search('query', 'Search cohorts', ui.query)}${list.length ? list.map(item => button('select-cohort', `<strong>${h(item.title)}</strong><small>${engine.saved(item.id).size.toLocaleString()} users</small>`, item.id, ` class=\"dl-cohort-item\"${ui.current === item.id ? ' aria-current=\"true\"' : ''}${ui.edit ? ' disabled' : ''}`)).join('') : empty('No saved cohorts found')}</aside>${content}</div></section>`;
    };
    return setMounted(root, ui, draw, (action, key, target, render) => {
      const active = ui.edit ?? cohortStore()[ui.current];
      if (action === 'active-tab') return;
      if (action === 'lex-tab') return app.go('lexicon', null, { section: key });
      if (action === 'select-cohort') { ui.current = key; ui.page = 0; }
      if (action === 'new' && !ui.edit) { ui.edit = cohortBlank(); ui.page = 0; ui.errors = ''; return render('data-edit-title'); }
      if (action === 'edit' || action === 'duplicate') { ui.edit = structuredClone(active); if (action === 'duplicate') { delete ui.edit.id; ui.edit.title += ' copy'; } return render('data-edit-title'); }
      if (action === 'cancel') { ui.edit = null; ui.errors = ''; return render(ui.current ? 'data-edit' : 'data-new'); }
      if (action === 'destinations') return app.go('destinations', null, { cohortId: active.id });
      if (action === 'save') {
        const title = ui.edit.title.trim();
        if (!title || !validRules(ui.edit.rules) || cycles(ui.edit.id, ui.edit.rules)) {
          ui.errors = !title ? 'Enter a cohort name.' : !validRules(ui.edit.rules) ? 'Complete each condition before saving.' : 'A cohort cannot reference itself, even through another definition.';
          return render(!title ? 'data-edit-title' : target.dataset.focus);
        }
        const id = ui.edit.id || app.id('cohort');
        cohortStore()[id] = { ...ui.edit, title, id };
        ui.current = id; ui.edit = null; ui.errors = '';
        app.save(); app.notify('Cohort saved');
        return render('data-edit');
      }
      if (action === 'delete') return app.dialog('Delete Cohort?', `<p>Delete <strong>${h(active.title)}</strong>? Reports that reference it will no longer match members through this cohort.</p>`, () => {
        delete cohortStore()[active.id]; ui.current = ''; app.save(); render('data-new'); app.notify('Cohort deleted');
      }, 'Delete');
      if (action === 'add-rule' || action === 'add-group') {
        const rules = key ? (() => { const [base, index] = locateRule(ui.edit.rules, key); return base[index].rules; })() : ui.edit.rules;
        rules.push(action === 'add-group' ? { type: 'group', match: 'all', rules: [eventRule()] } : eventRule());
        ui.errors = '';
        const path = `${key ? `${key}.` : ''}${rules.length - 1}`;
        return render(`data-rule:${path}${action === 'add-group' ? '.0' : ''}:type`);
      }
      if (action === 'remove-rule') { const [rules, i] = locateRule(ui.edit.rules, key); rules.splice(i, 1); return render('data-add-rule'); }
      if (action === 'view-users') return app.go('users', null, { ids: preview.map(user => user.id), title: active.title || 'Cohort preview', source: { view: 'cohorts', rules: ui.edit ? undefined : [{ type: 'cohort', cohortId: active.id }] } });
      if (action === 'profile') return app.go('profile', key, { source: 'Cohort members', title: active.title || 'Cohort preview' });
      if (action === 'export') return app.csv('cohort-members.csv', [['Distinct ID', 'Name', 'Email', 'Platform', 'Country'], ...preview.map(user => { const details = profile(user); return [user.id, details.Name, details.Email, details.Platform, details.Country]; })]);
      if (action === 'prev' || action === 'next') ui.page += action === 'prev' ? -1 : 1;
      render(target.dataset.focus);
    }, (field, value) => {
      if (field === 'query') ui.query = value;
      else if (field === 'edit-title') ui.edit.title = value;
      else if (field === 'edit-description') ui.edit.description = value;
      else if (field === 'match') ui.edit.match = value;
      else {
        const [, path, name] = field.split(':');
        const [rules, index] = locateRule(ui.edit.rules, path);
        if (name === 'type') rules[index] = value === 'event' ? eventRule() : value === 'property' ? { type: 'property', property: dataChoices('profiles')[0] ?? 'Name', operator: 'is', value: '' } : { type: 'cohort', cohortId: '' };
        else rules[index][name] = value;
      }
      ui.page = 0; ui.errors = '';
    });
  }
  app.views.cohorts = (root, route) => cohortView(root, route);

  const lexTabs = [['events', 'Events'], ['properties', 'Event Properties'], ['profiles', 'Profile Properties'], ['cohorts', 'Cohorts'], ['rules', 'Data Rules'], ['plans', 'Tracking Plans']];
  const marker = (entry, field) => entry.provenance?.[field] === 'suggested' ? '<span class="dl-suggestion" role="img" aria-label="Fixture suggestion" title="Fixture suggestion">✦</span>' : '';
  const checkoutPlanProperties = {
    'Checkout Started': ['Platform', 'UTM Medium', 'Browser', 'Page URL'],
    'Checkout Error': ['Platform', 'UTM Medium', 'Browser', 'Page URL', 'Error Code'],
    'Purchase Completed': ['Platform', 'UTM Medium', 'Page URL', 'Order Value'],
  };
  function lexEntry(kind, key) {
    return dict()[kind]?.[key] ?? { name: key, label: '', description: '', type: key === 'Order Value' ? 'Number' : 'String', status: 'Unverified', hidden: false };
  }
  function lexEntries(kind) {
    const observed = kind === 'events' ? app.events().map(row => row.name) : kind === 'properties' ? app.events().flatMap(row => Object.keys(row.properties)) : actorRows().length ? profileKeys : [];
    return [...new Set([...Object.keys(dict()[kind] ?? {}), ...observed])].map(key => lexEntry(kind, key));
  }
  function saveEntry(kind, entry) { (dict()[kind] ??= {})[entry.name] = entry; }
  function editMetadata(kind, entry, refresh) {
    const fields = ['label', 'description', 'owner', 'tags'];
    const metadata = key => key === 'tags' ? (entry.tags ?? []).join(', ') : entry[key] ?? '';
    let review;
    app.dialog('Edit Definition', `<p><code>${h(entry.name)}</code> is the raw key and will not change.</p><div data-definition-input>${fields.map((key, index) => `<label>${['Display Name', 'Description', 'Owner', 'Tags (comma separated)'][index]}${key === 'description' ? `<textarea name="${key}" rows="3">${h(metadata(key))}</textarea>` : `<input name="${key}" value="${h(metadata(key))}">`}</label>`).join('')}</div><div data-definition-review hidden></div>`, (data, form) => {
      const submit = form.querySelector('#dialog-submit');
      const inputs = form.querySelector('[data-definition-input]');
      const preview = form.querySelector('[data-definition-review]');
      if (!review) {
        const after = Object.fromEntries(fields.map(key => [key, read(data, key)]));
        const changed = fields.filter(key => after[key] !== metadata(key));
        if (!changed.length) return 'Change at least one field to preview.';
        review = { after, changed };
        preview.innerHTML = `<h3>Review changes</h3>${wrap(col('Field') + col('Before') + col('After'), changed.map(key => `<tr><th scope="row">${h(key === 'label' ? 'Display name' : key)}</th><td>${typed(metadata(key) || undefined)}</td><td>${typed(after[key] || undefined)}</td></tr>`).join(''), 'Definition changes')}${button('revise-metadata', '← Edit fields')}`;
        preview.querySelector('button').addEventListener('click', () => { review = null; preview.hidden = true; inputs.hidden = false; submit.textContent = 'Preview'; inputs.querySelector('input').focus(); });
        inputs.hidden = true; preview.hidden = false; submit.textContent = 'Apply'; submit.focus();
        return false;
      }
      const next = { ...entry, provenance: { ...entry.provenance } };
      for (const key of review.changed) { next[key] = key === 'tags' ? words(review.after[key]) : review.after[key]; delete next.provenance[key]; }
      saveEntry(kind, next); app.save(); refresh(); app.notify('Definition updated');
    }, 'Preview');
  }
  const labelSuggestion = raw => raw.replace(/^\$+/, '').replaceAll(/[_-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  const lexSuggestions = {
    'Checkout Error': 'The shopper encountered a payment or checkout failure before completing the order.',
    Platform: 'The web or native application on which this event was recorded.',
    'UTM Medium': 'The acquisition medium attributed to this shopper at event time.',
    'Order Value': 'Total order amount recorded for the completed purchase.',
    'Error Code': 'The application code identifying why checkout could not continue.',
    Browser: 'The browser or web client that recorded the event.',
    'Page URL': 'Storefront path open when this event was recorded.',
    Element: 'The interface element selected by the shopper.',
    Experiment: 'The experiment in which this exposure was recorded.',
    Variant: 'The experiment variant associated with this event.',
    Country: 'Country attributed to the identity at event time.',
  };
  function missingSuggestions() {
    return ['events', 'properties'].flatMap(kind => lexEntries(kind).flatMap(entry => ['label', 'description'].flatMap(field => {
      if (entry[field]) return [];
      const value = field === 'label' ? labelSuggestion(entry.name) : lexSuggestions[entry.name] ?? '';
      return value ? [{ kind, entry, field, value }] : [];
    })));
  }
  function suggestedFields() {
    return ['events', 'properties', 'profiles'].flatMap(kind => Object.values(dict()[kind] ?? {}).flatMap(entry =>
      Object.keys(entry.provenance ?? {}).filter(field => entry.provenance[field] === 'suggested').map(field => ({ entry, field }))));
  }
  function namingWarning(value) { return value && !/^[A-Z][A-Za-z0-9 ]*$/.test(value) ? 'Does not follow the project name format: start with a capital letter and use spaces.' : ''; }
  function tidyUp(refresh) {
    const fields = missingSuggestions();
    if (!fields.length) return app.notify('No blank fields have available suggestions.');
    app.dialog('Fill in the blanks', `<div class="dl-tidy-intro"><p>Review fixture suggestions before applying. Edit a suggestion to keep it on undo, or clear it to leave the field blank.</p><small>Applies to this project’s Lexicon. Raw keys and recorded events are unchanged.</small></div><div class="dl-tidy-list">${fields.map(({ entry, field, value }, i) => `<div><label><span><strong>${h(entry.name)}</strong> · ${field === 'label' ? 'Display name' : 'Description'} <small>Fixture suggestion</small></span><textarea rows="2" name="fill-${i}">${h(value)}</textarea></label><small data-fill-warning="${i}" role="status">${field === 'label' ? h(namingWarning(value)) : ''}</small></div>`).join('')}</div>`, form => {
      let count = 0;
      fields.forEach(({ kind, entry, field, value }, i) => {
        const proposal = read(form, `fill-${i}`);
        const current = lexEntry(kind, entry.name);
        if (!proposal || current[field]) return;
        saveEntry(kind, { ...current, [field]: proposal, provenance: { ...current.provenance, [field]: proposal === value ? 'suggested' : 'human-edited' } });
        count++;
      });
      if (!count) return 'No nonblank suggestions to apply.';
      app.save(); refresh(); app.notify(`${count} ${count === 1 ? 'field' : 'fields'} filled`);
    }, 'Apply suggestions');
    for (const [i, field] of fields.entries()) {
      if (field.field !== 'label') continue;
      const textarea = document.querySelector(`#action-dialog [name="fill-${i}"]`);
      textarea.addEventListener('input', () => { document.querySelector(`[data-fill-warning="${i}"]`).textContent = namingWarning(textarea.value.trim()); });
    }
  }
  function undoFills(refresh) {
    const fields = suggestedFields();
    if (!fields.length) return app.notify('There are no fixture suggestions to undo.');
    return app.dialog('Undo previous fills?', `<p>Clear ${fields.length} unchanged ${fields.length === 1 ? 'suggestion' : 'suggestions'}. Edited suggestions and existing definitions will be kept.</p><ul>${fields.slice(0, 12).map(({ entry, field }) => `<li>${h(entry.name)} · ${h(field === 'label' ? 'Display name' : field)}</li>`).join('')}</ul>${fields.length > 12 ? `<small>And ${fields.length - 12} more</small>` : ''}`, () => {
      for (const { entry, field } of fields) { entry[field] = ''; delete entry.provenance[field]; }
      app.save(); refresh(); app.notify(`${fields.length} suggestions undone`);
    }, 'Undo fills');
  }
  function dictDetail(kind, entry, events) {
    const has = kind === 'events';
    const rows = has ? events.filter(event => event.name === entry.name) : kind === 'properties' ? events.filter(event => Object.hasOwn(event.properties, entry.name)) : [];
    const associated = has ? [...new Set(rows.flatMap(event => Object.keys(event.properties)))] : [];
    const users = kind === 'profiles' ? actorRows().filter(user => Boolean(profile(user)[entry.name])) : [];
    const example = kind === 'properties' ? rows[0]?.properties[entry.name] : kind === 'profiles' ? users.length ? profile(users[0])[entry.name] : undefined : undefined;
    return `<aside class="dl-inspector"><div class="dl-inspector-head"><div><small>${has ? 'Event Definition' : 'Property Definition'}</small><h2>${h(entry.label || entry.name)} ${marker(entry, 'label')}</h2><code>${h(entry.name)}</code></div>${button('close-detail', '×', '', ' class="icon-button" aria-label="Close definition"')}</div><div class="dl-section"><h3>Description</h3><p>${entry.description ? h(entry.description) : '<em>No description</em>'} ${marker(entry, 'description')}</p>${properties([['Status', entry.status], ['Visibility', entry.hidden ? 'Hidden' : 'Visible'], ['Owner', entry.owner], ['Tags', entry.tags?.join(', ')], ['Type', has ? undefined : entry.type], ['Example', example]].filter(([, value]) => value))}<div class="dl-actions">${button('edit-definition', 'Edit Definition', entry.name)}${button('visibility', entry.hidden ? 'Unhide' : 'Hide', entry.name)}${elevated() ? button('approve', entry.status === 'Pending' ? 'Approve' : entry.status === 'Verified' ? 'Remove verification' : 'Verify', entry.name) : ''}</div></div><div class="dl-section"><h3>${has ? 'Event Properties' : 'Recorded usage'}</h3>${associated.length ? `<ul class="dl-schema">${associated.map(key => { const value = rows.find(event => Object.hasOwn(event.properties, key)).properties[key]; return `<li>${link('property-detail', key, key)}<small>${typeOf(value)}</small><span>${typed(value)}</span></li>`; }).join('')}</ul>` : ''}<div class="dl-actions">${kind !== 'profiles' ? button('observe-events', `View ${rows.length.toLocaleString()} Events`, entry.name, rows.length ? '' : ' disabled') : button('observe-users', `View ${users.length.toLocaleString()} Users`, entry.name, users.length ? '' : ' disabled')}</div></div></aside>`;
  }
  const standards = [['requireDescription', 'Require an event description'], ['requireOwner', 'Require an owner'], ['nameFormat', 'Require capitalized display names']];
  function violations(entries, rules) {
    return entries.filter(entry => rules.requireDescription && !entry.description || rules.requireOwner && !entry.owner || rules.nameFormat && namingWarning(entry.label || entry.name));
  }
  function rulesView(ui) {
    const rule = ui.policy;
    const issues = violations(lexEntries('events'), rule);
    const toggle = (key, label) => `<label><input type="checkbox" data-field="policy:${key}" data-focus="data-policy:${key}"${rule[key] ? ' checked' : ''}${elevated() ? '' : ' disabled'}> ${h(label)}</label>`;
    return `<div class="dl-governance"><div class="dl-governance-top"><div><h2>Data Governance</h2><p>Review standards, event approval and bot handling for this project.</p></div><div class="dl-actions">${primary('save-rules', 'Save Changes')}${button('cancel-rules', 'Cancel')}</div></div>${!elevated() ? '<p class="dl-source">Only project admins can change data rules.</p>' : ''}<section class="dl-governance-rule"><div><h3>Data Standards</h3><small>Metadata of tracked events</small></div><div class="dl-checks">${standards.map(([key, label]) => toggle(key, label)).join('')}${button('violations', `View ${issues.length} ${issues.length === 1 ? 'violation' : 'violations'}`)}</div></section><section class="dl-governance-rule"><div><h3>Event Approval</h3><small>Controls visibility of newly tracked events, not ingestion.</small></div><div class="dl-checks">${toggle('approval', 'Require approval for new events')}${rule.approval ? toggle('autoApprove', 'Automatically approve events that meet data standards') : ''}${button('pending', 'Review pending events')}</div></section><section class="dl-governance-rule"><div><h3>Bot Management</h3><small>Policy for future ingestion. Already recorded events are retained.</small></div><div class="dl-checks">${toggle('botTraffic', 'Drop classified bot traffic')}</div></section></div>`;
  }
  function plansView(ui) {
    const plans = Object.values(dict().plans);
    const current = plans.find(plan => plan.id === ui.detail);
    return `<div class="dl-plans"><div class="dl-list-title"><div><h2>Tracking Plans</h2><small>Expected events and properties for this project. Plans are maintained through Mixpanel MCP.</small></div></div>${plans.length ? wrap(col('Tracking Plan') + col('Expected Events') + col('Recorded'), plans.map(plan => {
      const seen = new Set(app.events().map(event => event.name));
      return `<tr><th scope="row">${link('plan', plan.title, plan.id, ` aria-expanded="${plan === current}"`)}</th><td>${plan.events.length}</td><td>${plan.events.filter(name => seen.has(name)).length} of ${plan.events.length}</td></tr>`;
    }).join(''), 'Tracking plans') : empty('No tracking plans in this project')}${current ? `<div class="dl-section"><h2>${h(current.title)}</h2>${wrap(col('Expected Event') + col('Expected Properties') + col('Status'), current.events.map(name => {
      const rows = app.events().filter(event => event.name === name);
      const expected = current.properties?.[name] ?? checkoutPlanProperties[name] ?? [];
      const recorded = new Set(rows.flatMap(event => Object.keys(event.properties)));
      return `<tr><th scope="row">${link('event-detail', name, name)}</th><td>${expected.length ? expected.map(key => `<span class="dl-token${recorded.has(key) ? '' : ' dl-token-warning'}">${h(key)}</span>`).join(' ') : '—'}</td><td>${rows.length ? expected.every(key => recorded.has(key)) ? 'Observed' : 'Missing properties' : 'Not observed'}</td></tr>`;
    }).join(''), 'Expected events and properties')}</div>` : ''}</div>`;
  }
  app.views.lexicon = (root, route) => {
    if (route.params?.section === 'cohorts') return cohortView(root, route, true);
    const start = ['events', 'properties', 'profiles', 'rules', 'plans'].includes(route.params?.section) ? route.params.section : 'events';
    const ui = state(route, { kind: start, query: '', status: '', tag: '', visibility: 'all', detail: route.id ?? '', sort: 'Raw name', desc: false, page: 0, selected: [], tidy: false, issues: null, policy: { ...dict().rules } });
    const events = app.events();
    let rows = [];
    const draw = () => {
      const kind = ui.kind;
      const tabs = `<nav class="dl-tabs" aria-label="Lexicon sections">${lexTabs.map(([key, label]) => button('tab', label, key, key === kind ? ' aria-current="page"' : '')).join('')}</nav>`;
      if (kind === 'rules' || kind === 'plans') {
        root.innerHTML = `<section class="dl">${head('Lexicon')}${tabs}${kind === 'rules' ? rulesView(ui) : plansView(ui)}</section>`;
        return;
      }
      const entries = lexEntries(kind);
      const tags = [...new Set(entries.flatMap(entry => entry.tags ?? []))].sort(cmp);
      const statuses = [...new Set(entries.map(entry => entry.status))].sort(cmp);
      const keyOf = { 'Raw name': 'name', 'Display name': 'label', Status: 'status', Description: 'description' };
      const actionName = kind === 'events' ? 'Events' : kind === 'properties' ? 'Event Properties' : 'Profile Properties';
      rows = entries.filter(entry => (contains(entry.name, ui.query) || contains(entry.label, ui.query) || contains(entry.description, ui.query)) &&
        (!ui.status || entry.status === ui.status) && (!ui.tag || entry.tags?.includes(ui.tag)) &&
        (ui.visibility === 'all' || entry.hidden === (ui.visibility === 'hidden')) && (!ui.issues || ui.issues.includes(entry.name)));
      rows.sort((a, b) => cmp(a[keyOf[ui.sort]], b[keyOf[ui.sort]]) * (ui.desc ? -1 : 1) || cmp(a.name, b.name));
      const displayed = new Set(rows.map(entry => entry.name));
      ui.selected = ui.selected.filter(key => displayed.has(key));
      const marked = new Set(ui.selected);
      const page = paging(rows.length, ui, 25);
      const current = entries.find(entry => entry.name === ui.detail);
      const sliced = rows.slice(page.start, page.end);
      const body = sliced.map(entry => `<tr${entry === current || marked.has(entry.name) ? ' class="dl-active"' : ''}><td><input type="checkbox" data-field="definition-row" data-key="${h(entry.name)}" data-focus="data-lex-check-${h(entry.name)}" aria-label="Select ${h(entry.name)}"${marked.has(entry.name) ? ' checked' : ''}></td><th scope="row">${link('inspect', entry.name, entry.name, ` aria-expanded="${entry === current}"`)}</th><td>${typed(entry.label || undefined)} ${marker(entry, 'label')}</td><td class="dl-description">${typed(entry.description || undefined)} ${marker(entry, 'description')}</td><td>${entry.status === 'Verified' ? '<span class="dl-verified">✓ Verified</span>' : h(entry.status)}${entry.hidden ? '<small class="dl-block">Hidden</small>' : ''}</td><td>${typed(kind === 'events' ? entry.owner : entry.type)}</td></tr>`).join('');
      root.innerHTML = `<section class="dl">${head('Lexicon', button('export', 'Export CSV', '', rows.length ? '' : ' disabled') + `<div class="dl-tidy-anchor">${button('tidy', '✦ Tidy Up', '', ` aria-expanded="${ui.tidy}"`)}${ui.tidy ? `<div class="dl-tidy-menu">${button('fill', 'Fill in the blanks')}${button('undo-fills', 'Undo previous fills', '', suggestedFields().length ? '' : ' disabled')}</div>` : ''}</div>`)}${tabs}<div class="dl-tools"><div class="dl-actions">${search('query', `Search ${actionName.toLowerCase()}`, ui.query)}${select('visibility', 'Visibility', [['all', 'All visibility'], ['visible', 'Visible'], ['hidden', 'Hidden']], ui.visibility)}${select('status', 'Definition status', statuses.includes(ui.status) || !ui.status ? statuses : [...statuses, ui.status], ui.status, 'Any status')}${tags.length ? select('tag', 'Tag', tags, ui.tag, 'Any tag') : ''}${ui.issues ? button('clear-issues', 'Clear standards filter') : ''}</div></div><div class="dl-lex-layout${current ? ' dl-lex-inspecting' : ''}"><div><div class="dl-list-title"><strong>${rows.length} ${actionName}${marked.size ? ` · ${marked.size} selected` : ''}</strong>${marked.size ? `<div class="dl-actions">${button('bulk-hide', 'Hide selected')}${button('bulk-show', 'Unhide selected')}</div>` : ''}</div>${rows.length ? wrap(`<th scope="col"><input type="checkbox" data-field="definition-all" data-focus="data-lex-all" aria-label="Select all definitions on this page"${sliced.every(entry => marked.has(entry.name)) ? ' checked' : ''}></th>${sortHead(ui, 'Raw name')}${sortHead(ui, 'Display name')}${sortHead(ui, 'Description')}${sortHead(ui, 'Status')}${col(kind === 'events' ? 'Owner' : 'Type')}`, body, actionName) : empty('No definitions match these filters')}${page.footer}</div>${current ? dictDetail(kind, current, events) : ''}</div></section>`;
    };
    return setMounted(root, ui, draw, (action, key, target, render) => {
      const refresh = () => render(target.dataset.focus);
      if (action === 'tab') {
        if (key === 'cohorts') return app.go('lexicon', null, { section: 'cohorts' });
        Object.assign(ui, { kind: key, query: '', status: '', tag: '', visibility: 'all', detail: '', selected: [], page: 0, issues: null, tidy: false });
        ui.policy = { ...dict().rules };
      }
      if (action === 'tidy') ui.tidy = !ui.tidy;
      if (action === 'fill' || action === 'undo-fills') {
        ui.tidy = false; render('data-tidy');
        const done = () => render('data-tidy');
        return action === 'fill' ? tidyUp(done) : undoFills(done);
      }
      if (action === 'plan' || action === 'inspect') ui.detail = ui.detail === key ? '' : key;
      if (action === 'close-detail') { const id = ui.detail; ui.detail = ''; return render(`data-inspect-${id}`); }
      if (action === 'event-detail' || action === 'property-detail') return app.go('lexicon', key, { section: action === 'event-detail' ? 'events' : 'properties' });
      if (action === 'save-rules') {
        if (!elevated()) return;
        dict().rules = { ...ui.policy }; app.save(); app.notify('Data rules saved');
      }
      if (action === 'cancel-rules') { ui.policy = { ...dict().rules }; app.notify('Unsaved rule changes discarded'); }
      if (action === 'violations' || action === 'pending') {
        const ids = action === 'violations' ? violations(lexEntries('events'), ui.policy).map(entry => entry.name) : null;
        Object.assign(ui, { kind: 'events', detail: '', query: '', visibility: 'all', tag: '', issues: ids, status: ids ? '' : 'Pending', page: 0, selected: [] });
        return render('data-query');
      }
      if (action === 'clear-issues') ui.issues = null;
      const entry = key ? lexEntry(ui.kind, key) : null;
      if (action === 'edit-definition') return editMetadata(ui.kind, entry, refresh);
      if (action === 'approve' && elevated()) {
        const status = entry.status === 'Pending' ? 'Unverified' : entry.status === 'Verified' ? 'Unverified' : 'Verified';
        saveEntry(ui.kind, { ...entry, status, ...(entry.status === 'Pending' ? { hidden: false } : {}) });
        app.save(); app.notify(entry.status === 'Pending' ? 'Event approved' : 'Verification updated');
      }
      if (action === 'visibility' || action.startsWith('bulk-')) {
        const hidden = action === 'visibility' ? !entry.hidden : action === 'bulk-hide';
        const selection = action === 'visibility' ? [entry] : rows.filter(row => ui.selected.includes(row.name));
        return app.dialog(hidden ? 'Hide definitions?' : 'Unhide definitions?', `<p>${selection.length === 1 ? h(selection[0].name) : `${selection.length} definitions`} ${hidden ? 'will be hidden in new selections. Existing analysis and recorded events are unchanged.' : 'will be available in new selections unless pending approval.'}</p>`, () => {
          for (const row of selection) saveEntry(ui.kind, { ...row, hidden });
          app.save(); refresh(); app.notify(`${selection.length} ${hidden ? 'hidden' : 'unhidden'}`);
        }, hidden ? 'Hide' : 'Unhide');
      }
      if (action === 'observe-events') return app.go('events', null, { ids: events.filter(event => ui.kind === 'events' ? event.name === key : Object.hasOwn(event.properties, key)).map(event => event.id), title: entry.label || entry.name, source: 'Lexicon definition' });
      if (action === 'observe-users') return app.go('users', null, { ids: actorRows().filter(user => Boolean(profile(user)[key])).map(user => user.id), title: entry.label || entry.name, source: 'Lexicon definition' });
      if (action === 'export') return app.csv('lexicon.csv', [['Raw name', 'Display name', 'Description', 'Status', 'Hidden', 'Type', 'Owner', 'Tags'], ...rows.filter(row => !ui.selected.length || ui.selected.includes(row.name)).map(row => [row.name, row.label, row.description, row.status, row.hidden, row.type, row.owner, row.tags?.join(', ')])]);
      if (action === 'prev' || action === 'next') ui.page += action === 'prev' ? -1 : 1;
      if (action === 'sort') sortAction(ui, key);
      refresh();
    }, (field, value, target) => {
      if (field.startsWith('policy:')) ui.policy[field.slice(7)] = value;
      else if (field === 'definition-row' || field === 'definition-all') {
        const marked = new Set(ui.selected);
        const keys = field === 'definition-row' ? [target.dataset.key] : rows.slice(ui.page * 25, (ui.page + 1) * 25).map(row => row.name);
        for (const key of keys) value ? marked.add(key) : marked.delete(key);
        ui.selected = [...marked];
      } else { ui[field] = value; ui.page = 0; }
    }, { escape: () => {
      if (ui.tidy) { ui.tidy = false; return 'data-tidy'; }
      if (ui.detail) { const id = ui.detail; ui.detail = ''; return `data-inspect-${id}`; }
      return '';
    } });
  };
  Object.assign(app, { members, dataLabel, dataChoices, profileValues: profile, actorRows });
})();