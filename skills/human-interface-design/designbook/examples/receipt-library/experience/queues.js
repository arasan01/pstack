(() => {
  'use strict';

  const model = window.DextModel;
  const lanes = { inbox: 'Inbox', processing: 'Processing', approvals: 'Approvals', archive: 'Archive' };
  const destinations = { cost: ['Costs', 'costs'], sale: ['Sales', 'sales'], bank: ['Bank', 'bank'], statement: ['Supplier statements', 'supplier-statements'], vault: ['Vault', 'vault'] };
  const layoutColumns = [
    ['status', 'Status'], ['owner', 'User'], ['date', 'Date'], ['due', 'Due date', 'sale'], ['party', 'Supplier'],
    ['category', 'Category'], ['product', 'Product/Service', 'sale'], ['total', 'Total'], ['tax', 'Tax'],
    ['rate', 'Tax rate'], ['match', 'Match', 'cost'], ['reference', 'Document reference'], ['method', 'Source'],
  ];
  const filters = [
    ['status', 'Status'], ['owner', 'Owner'], ['party', 'Supplier'], ['from', 'Document date from'], ['to', 'Document date to'],
    ['min', 'Minimum total'], ['max', 'Maximum total'], ['reference', 'Reference'], ['category', 'Category'], ['method', 'Submission method'],
    ['read', 'Read state'], ['flagged', 'Flag'], ['paid', 'Payment'], ['duplicate', 'Possible duplicate'], ['published', 'Publication'],
  ];
  const kindOf = app => app.route === 'sales' ? 'sale' : 'cost';
  function register(app) {
    const kind = kindOf(app), views = app.view.registers ??= {};
    const regular = views[kind] ??= { lane: 'inbox', scopes: {}, density: 'medium', columns: {}, splitInbox: false };
    const { queueItem, lane: requestedLane, tab, status, readiness, party, assigned, waiting } = app.params;
    const lane = requestedLane || tab;
    if (!queueItem && !Object.hasOwn(lanes, lane) && !status && !readiness && !party && !assigned && !waiting) return regular;
    const key = JSON.stringify([kind, queueItem, lane, status, readiness, party, assigned, waiting]);
    const foundLane = queueItem && model.get(queueItem)?.lane;
    if (!views[key]) {
      const initialLane = Object.hasOwn(lanes, foundLane) ? foundLane : Object.hasOwn(lanes, lane) ? lane : 'inbox';
      const scoped = views[key] = { ...regular, lane: initialLane, followProcessing: foundLane === 'processing', columns: { ...regular.columns }, scopes: {} };
      const initial = scope(scoped);
      if (queueItem) initial.query = queueItem;
      if (status || readiness) initial.filter.status = status || readiness;
      if (party) initial.filter.partyExact = party;
      if (assigned || waiting) initial.filter.approvalScope = assigned ? 'Assigned to me' : 'Waiting on others';
    }
    const scoped = views[key];
    if (scoped.followProcessing && foundLane === 'inbox') {
      scoped.lane = foundLane;
      scoped.followProcessing = false;
      scope(scoped).query = queueItem;
    }
    return scoped;
  }
  const scope = register => register.scopes[register.lane] ??= { query: '', filter: {}, checked: [], sort: 'date', direction: -1 };
  const records = kind => model.items(kind);
  const nameOf = (app, id) => app.data.users.find(user => user.id === id)?.name || 'None';
  const can = (action, item) => model.can(action, item);
  const money = (value, currency) => value == null || value === '' ? '—' : `${currency} ${Number(value).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const shortDate = value => value ? new Date(`${value.slice(0, 10)}T12:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
  const label = (key, name, kind) => key === 'party' && kind === 'sale' ? 'Customer' : name;
  const attr = (name, value) => ` data-${name}="${value}"`;
  const button = (title, action, extra = '', css = '') => `<button type="button" class="button ${css}" data-click="${action}"${extra}>${title}</button>`;
  const routeButton = (title, route, extra = '') => `<button type="button" class="button outline" data-route="${route}"${extra}>${title}</button>`;
  const opts = (app, values, value, blank = 'Any') => `${blank ? `<option value="">${blank}</option>` : ''}${values.map(entry => {
    const [id, text] = Array.isArray(entry) ? entry : [entry, entry];
    return `<option value="${app.text(id)}"${id === value ? ' selected' : ''}>${app.text(text)}</option>`;
  }).join('')}`;

  function matches(item, filter, actor) {
    return Object.entries(filter).every(([key, value]) => {
      if (value === '') return true;
      switch (key) {
        case 'status': return model.status(item) === value;
        case 'from': return item.date && item.date >= value;
        case 'to': return item.date && item.date <= value;
        case 'min': return item.total != null && Number(item.total) >= Number(value);
        case 'max': return item.total != null && Number(item.total) <= Number(value);
        case 'party': case 'reference': return (item[key] || '').toLowerCase().includes(value.toLowerCase());
        case 'partyExact': return item.party === value;
        case 'approvalScope': return (item.approver === actor) === (value === 'Assigned to me');
        case 'duplicate': return String(Boolean(item.duplicateOf)) === value;
        case 'read': case 'flagged': case 'paid': case 'published': return String(Boolean(item[key])) === value;
        default: return item[key] === value;
      }
    });
  }

  function rows(app) {
    const kind = kindOf(app), config = register(app), view = scope(config);
    const query = view.query.trim().toLowerCase();
    const value = item => view.sort === 'owner' ? nameOf(app, item.owner) : view.sort === 'status' ? model.status(item)
      : view.sort === 'product' ? window.DextExpense.productName(app, item.product) : item[view.sort];
    return records(kind).filter(item => item.lane === config.lane
      && (!view.readiness || model.status(item) === view.readiness)
      && (!query || model.searchText(item).toLowerCase().includes(query)
        || kind === 'sale' && window.DextExpense.productName(app, item.product).toLowerCase().includes(query))
      && matches(item, view.filter, app.data.actor))
      .sort((a, b) => {
        const x = value(a), y = value(b);
        if (x == null || x === '') return y == null || y === '' ? 0 : 1;
        if (y == null || y === '') return -1;
        return view.direction * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)));
      });
  }

  function chosen(app, found = rows(app)) {
    const ids = new Set(scope(register(app)).checked);
    return found.filter(item => ids.has(item.id));
  }

  function clearHiddenSelection(app) {
    const view = scope(register(app));
    const before = view.checked.length;
    view.checked = chosen(app).map(item => item.id);
    view.anchor = null;
    if (view.checked.length < before) app.notice('Selections outside the displayed results were cleared.');
  }

  function columnList(config, kind) {
    return layoutColumns.filter(([id, , target]) => (!target || target === kind) && (config.columns[id] ?? !['reference', 'method'].includes(id)));
  }

  function highlight(app, value, query) {
    const text = String(value ?? '');
    const index = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
    if (index < 0) return app.text(text);
    return `${app.text(text.slice(0, index))}<mark>${app.text(text.slice(index, index + query.length))}</mark>${app.text(text.slice(index + query.length))}`;
  }

  function rowAction(app, item) {
    if (item.lane === 'processing') return button('Move to Inbox', 'manual-process', attr('id', item.id) + attr('focus', `action-${item.id}`));
    if (item.publishError || item.lane === 'approvals' && item.approval === 'pending') return detailButton(app, item, 'Review', 'action');
    if (can('publish', item) && !model.issues(item).length) return button('Publish', 'row-publish', attr('id', item.id) + attr('focus', `action-${item.id}`), 'outline');
    if (can('request', item) && !model.issues(item).length && (item.approvalRequired || item.approval === 'rejected' || app.data.settings.approvalRequired?.[item.kind])) {
      return button('Request approval', 'row-request', attr('id', item.id) + attr('focus', `action-${item.id}`), 'outline');
    }
    if (can('ready', item) && item.manualReady !== true) return button('Move to Ready', 'row-ready', attr('id', item.id) + attr('focus', `action-${item.id}`), 'outline');
    return detailButton(app, item, 'Open', 'action');
  }

  function detailButton(app, item, title, key) {
    return `<button type="button" class="queue-detail ${key === 'action' ? 'button outline' : ''}" data-click="open-item" data-id="${item.id}" data-focus="${key}-${item.id}">${title}</button>`;
  }

  function cell(app, item, key, query) {
    const status = model.status(item), high = value => highlight(app, value, query);
    switch (key) {
      case 'status': {
        const cls = item.publishError || ['To review', 'Rejected', 'Awaiting approval'].includes(status) ? 'review' : ['Ready', 'Approved', 'Published'].includes(status) ? 'ready' : '';
        if (item.publishError) return `<span class="queue-status-error"><span class="badge review" tabindex="0" data-focus="publish-status-${item.id}" aria-describedby="publish-error-${item.id}">${app.text(status)}</span><span role="tooltip" id="publish-error-${item.id}">${app.text(item.publishError.message)}</span></span>`;
        return `<span class="badge ${cls}">${app.text(status)}</span>${item.lane === 'processing' ? '<small class="queue-meta">Local queue</small>' : ''}`;
      }
      case 'owner': return high(nameOf(app, item.owner));
      case 'party': return detailButton(app, item, high(item.party || item.filename), 'item');
      case 'product': return high(window.DextExpense.productName(app, item.product) || '—');
      case 'date': case 'due': return high(shortDate(item[key]));
      case 'total': case 'tax': return high(money(item[key], item.currency));
      case 'category': case 'rate': {
        if (!can('edit', item)) return `<span class="queue-coded${item[key] ? '' : ' missing'}">${high(item[key] || '—')}</span>`;
        const values = key === 'category' ? app.data.settings.categories : app.data.settings.taxRates;
        const options = item[key] && !values.includes(item[key]) ? [item[key], ...values] : values;
        return `<select class="queue-coded${item[key] ? '' : ' missing'}" data-change="coding" data-id="${item.id}" data-key="${key}" data-focus="coding-${key}-${item.id}" aria-label="${key === 'category' ? 'Category' : 'Tax rate'} for item ${item.id}">${opts(app, options, item[key], 'Choose…')}</select>`;
      }
      case 'match': return item.match ? '✓ Matched' : '—';
      default: return high(item[key] || '—');
    }
  }

  function table(app, found) {
    const kind = kindOf(app), config = register(app), view = scope(config), cols = columnList(config, kind);
    if (!found.length) return `<div class="empty queue-empty"><b>${view.query || Object.values(view.filter).some(Boolean) ? 'No documents match your search' : `No documents in ${lanes[config.lane]}`}</b><p>${view.query || Object.values(view.filter).some(Boolean) ? 'Clear the search and filters, or try another tab.' : 'Documents will appear here when they reach this stage.'}</p>${view.query || Object.values(view.filter).some(Boolean) ? button('Clear search and filters', 'reset-search', attr('focus', 'empty-reset')) : ''}</div>`;
    const ids = new Set(view.checked), selection = found.filter(item => ids.has(item.id)).length;
    const headers = cols.map(([key, name]) => {
      const sorting = view.sort === key, direction = view.direction === 1 ? 'ascending' : 'descending';
      return `<th scope="col" class="queue-${key}"${sorting ? ` aria-sort="${direction}"` : ''}>${button(`${label(key, name, kind)} <span aria-hidden="true">${sorting ? (view.direction === 1 ? '↑' : '↓') : '↕'}</span>`, 'sort', attr('value', key) + attr('focus', `sort-${key}`), 'queue-sort')}</th>`;
    }).join('');
    const records = found.map(item => {
      const id = item.id;
      const warning = item.duplicateOf ? `<details class="queue-warning"><summary data-focus="warning-${id}" aria-label="Possible duplicate, item ${id}">!</summary><div><b>This item looks like another in your account.</b><p>Check whether only one item describes this purchase.</p>${can('duplicate', item) ? button('Review item', 'duplicate', attr('id', id)) : ''}</div></details>` : '';
      const marks = `<input type="checkbox" data-click="select" data-id="${id}" data-focus="select-${id}" aria-label="Select item ${id}"${ids.has(id) ? ' checked' : ''}>${warning}${item.flagged ? '<span title="Flagged" aria-label="Flagged">⚑</span>' : ''}${detailButton(app, item, '<span aria-hidden="true">▧</span><span class="queue-sr">See original</span>', 'paper')}${item.read ? '' : '<span class="queue-unread" title="Unread" aria-label="Unread"></span>'}`;
      const cells = cols.map(([key]) => `<td class="queue-${key}">${cell(app, item, key, view.query.trim())}</td>`).join('');
      return `<tr${ids.has(id) ? ' class="selected"' : ''}><td><div class="queue-marks">${marks}</div></td>${cells}<td class="queue-row-action">${rowAction(app, item)}</td></tr>`;
    }).join('');
    return `<div class="table-wrap queue-table" data-scroll="queue-table" tabindex="0" aria-label="${destinations[kind][0]} ${lanes[config.lane]} documents"><table class="density-${config.density}"><thead><tr><th scope="col"><input type="checkbox" data-change="all" data-focus="select-all" aria-label="Select all shown items"${selection === found.length ? ' checked' : ''}></th>${headers}<th scope="col" class="queue-row-action">Action</th></tr></thead><tbody>${records}</tbody></table></div>`;
  }

  function allowedExport(app, item) {
    return can('export', item) && (app.data.connection.connected || item.lane === 'archive' || ['Ready', 'Exported', 'Approved', 'Published', 'Image attached'].includes(model.status(item)));
  }

  function toolbar(app, found) {
    const view = scope(register(app)), lane = register(app).lane, selected = chosen(app, found);
    const opted = selected.length > 0;
    const bulk = (title, act) => button(title, 'bulk', attr('op', act) + attr('focus', `bulk-${act}`) + (selected.some(item => can(modelAction(act), item)) ? '' : ' disabled'));
    const connected = app.data.connection.connected;
    const options = lane === 'archive' ? [bulk('Unarchive', 'unarchive'), routeButton('See submission history', 'history')]
      : lane === 'processing' ? [bulk('Move to Inbox', 'process'), button('Check processing', 'check-processing', attr('focus', 'check-processing'))]
      : [connected && can('publish') ? bulk('Publish', 'publish') : !connected ? bulk('Move to Ready', 'ready') : '', bulk('Request approval', 'request'), bulk('Archive', 'archive')];
    if (lane !== 'processing') options.push(button(opted ? 'Export' : 'Export all', 'export-options', attr('focus', 'export-options') + ((opted ? selected : found).some(item => allowedExport(app, item)) ? '' : ' disabled')));
    if (kindOf(app) === 'cost' && lane === 'inbox' && can('create-claim')) {
      options.push(button('Add to expense claim', 'claim', attr('focus', 'add-to-claim') + (selected.some(canClaim) ? '' : ' disabled')));
    }
    if (opted) {
      if (lane === 'inbox') options.push(bulk('Move to ▾', 'move'));
      options.push(`<details class="queue-actions"><summary class="button subtle">Actions ▾</summary><div>${bulk('Mark as read', 'mark')}${bulk('Mark as unread', 'unread')}${bulk('Flag', 'flag')}${bulk('Delete', 'delete')}</div></details>`);
    }
    return `<div class="toolbar queue-toolbar"><div class="queue-commands">${options.join('')}</div><div class="queue-search-tools"><form data-submit="search" role="search"><input type="search" name="query" aria-label="Search ${destinations[kindOf(app)][0]}" placeholder="Search…" value="${app.text(view.query)}" data-focus="queue-search"><button class="queue-sr">Search</button>${button('Advanced ▾', 'advanced', attr('focus', 'advanced'))}</form>${button('Filter', 'filter', attr('focus', 'filter'))}${button('⚙', 'settings', attr('focus', 'columns') + ' aria-label="Column and selection settings"')}</div></div>`;
  }

  function chips(app, view) {
    const entries = [...(view.query ? [['query', 'Search', view.query]] : []), ...Object.entries(view.filter).filter(([, value]) => value !== '').map(([key, value]) => {
      const title = key === 'partyExact' ? label('party', 'Supplier', kindOf(app)) : key === 'approvalScope' ? 'Approvals' : filters.find(entry => entry[0] === key)?.[1] || key;
      return [key, label(key, title, kindOf(app)), key === 'owner' ? nameOf(app, value) : value === 'true' ? 'Yes' : value === 'false' ? 'No' : value];
    })];
    if (!entries.length) return '';
    return `<div class="queue-chips" aria-label="Applied filters">${entries.map(([key, title, value]) => button(`${app.text(title)}: ${app.text(value)} ×`, 'remove-filter', attr('value', key) + attr('focus', `remove-${key}`))).join('')}${button('Reset', 'reset-search')}</div>`;
  }

  function render(app) {
    const kind = kindOf(app), config = register(app), view = scope(config), found = rows(app);
    const totals = Object.fromEntries(Object.keys(lanes).map(lane => [lane, records(kind).filter(item => item.lane === lane).length]));
    const group = destinations[kind][0];
    if (config.lane === 'processing') scheduleProcessing(app);
    return `<div class="queue-page"><header class="heading"><h1>${group} inbox</h1>${routeButton('Add documents', 'intake', ` data-params='{"kind":"${kind}"}' data-focus="queue-add"`)}</header><nav class="tabs" aria-label="${group} queues">${Object.entries(lanes).map(([lane, title]) => `<button type="button" data-click="lane" data-value="${lane}" data-focus="lane-${lane}"${config.lane === lane ? ' aria-current="page"' : ''}>${title}${lane === 'inbox' || totals[lane] ? ` <span class="queue-count">${totals[lane]}</span>` : ''}</button>`).join('')}</nav>${config.lane === 'inbox' && config.splitInbox ? `<nav class="queue-readiness" aria-label="Inbox readiness">${[['', 'All'], ['Ready', 'Ready'], ['To review', 'To review']].map(([id, title]) => button(title, 'readiness', attr('value', id) + attr('focus', `readiness-${id}`) + ` aria-pressed="${(view.readiness || '') === id}"`)).join('')}</nav>` : ''}${toolbar(app, found)}${chips(app, view)}${table(app, found)}<footer class="queue-summary">${chosen(app, found).length ? `${chosen(app, found).length} selected · ` : ''}Showing ${found.length} of ${totals[config.lane]} items</footer></div>`;
  }

  function filterField(app, key, title, value) {
    const kind = kindOf(app);
    const statuses = [...new Set(records(kind).map(model.status))].sort();
    const options = { status: statuses, owner: app.data.users.filter(user => records(kind).some(item => item.owner === user.id)).map(user => [user.id, user.name]),
      category: [...new Set(records(kind).map(item => item.category).filter(Boolean))].sort(), method: [...new Set(records(kind).map(item => item.method))],
      read: [['true', 'Read'], ['false', 'Unread']] };
    if (['flagged', 'paid', 'duplicate', 'published'].includes(key)) options[key] = [['true', 'Yes'], ['false', 'No']];
    const input = options[key] ? `<select name="${key}">${opts(app, options[key], value)}</select>`
      : `<input name="${key}" type="${['from', 'to'].includes(key) ? 'date' : ['min', 'max'].includes(key) ? 'number' : 'text'}" ${['min', 'max'].includes(key) ? 'step="0.01"' : ''} value="${app.text(value)}">`;
    return `<label>${label(key, title, kind)}${input}</label>`;
  }

  function filterDialog(app, type, reset = false) {
    const view = scope(register(app)), advanced = type === 'advanced';
    const keys = advanced ? ['owner', 'party', 'from', 'to', 'min', 'max', 'reference', 'category', 'method'] : ['status', 'read', 'flagged', 'paid', 'duplicate', 'published'];
    app.dialog(advanced ? 'Advanced search' : 'Filter documents', `<form data-submit="filters" data-mode="${type}"><div class="queue-fields">${advanced ? `<label>Search term<input name="query" autofocus value="${app.text(reset ? '' : view.query)}"></label>` : ''}${filters.filter(([key]) => keys.includes(key)).map(([key, title]) => filterField(app, key, title, reset ? '' : view.filter[key] || '')).join('')}</div><p class="queue-form-error" role="status" data-filter-error></p><div class="dialog-actions">${button('Reset', 'reset-dialog', attr('value', type))}<button type="button" class="button" data-close>Cancel</button><button class="button primary">Apply</button></div></form>`);
  }

  function settingsDialog(app, reset = false) {
    const kind = kindOf(app), config = register(app), checked = new Set(columnList(reset ? { columns: {} } : config, kind).map(([key]) => key));
    app.dialog('Table settings', `<form data-submit="settings"><fieldset><legend>Show columns</legend><div class="queue-fields">${layoutColumns.filter(([, , target]) => !target || target === kind).map(([key, title]) => `<label class="queue-check"><input type="checkbox" name="column" value="${key}"${checked.has(key) ? ' checked' : ''}${['status', 'party'].includes(key) ? ' disabled' : ''}>${label(key, title, kind)}</label>`).join('')}</div></fieldset><fieldset><legend>Table density</legend><div class="queue-inline">${['wide', 'medium', 'narrow'].map(mode => `<label><input type="radio" name="density" value="${mode}"${(reset ? 'medium' : config.density) === mode ? ' checked' : ''}> ${mode[0].toUpperCase() + mode.slice(1)}</label>`).join('')}</div></fieldset><label class="queue-check"><input type="checkbox" name="readiness"${!reset && config.splitInbox ? ' checked' : ''}>Show separate Ready and To review filters</label><p class="queue-meta">Shift-select a second checkbox to include the rows between the two selections.</p><div class="dialog-actions">${button('Reset', 'reset-settings')}<button type="button" class="button" data-close>Cancel</button><button class="button primary">Apply</button></div></form>`);
  }

  const bulkTitles = { archive: 'Archive', unarchive: 'Unarchive', request: 'Request approval', publish: 'Publish', ready: 'Move to Ready', process: 'Move to Inbox without extraction', mark: 'Mark as read', unread: 'Mark as unread', flag: 'Flag', delete: 'Delete', move: 'Move to another workspace' };
  const modelAction = action => action === 'unread' ? 'mark' : action;
  const canClaim = item => can('add-to-claim', item);

  function moveFields(app, items) {
    const choices = [...new Set(items.flatMap(model.moveDestinations))];
    const folders = app.data.operations.vault.folders.map(folder => [folder.id, folder.name]);
    return `<div class="queue-fields"><label>Destination<select name="kind" data-change="move-destination">${opts(app, choices.map(key => [key, destinations[key][0]]), choices[0], '')}</select></label><fieldset data-move-folder hidden disabled><legend>Vault destination</legend><label>Folder<select name="folder">${opts(app, folders, '', 'Root')}</select></label><label class="queue-check"><input type="checkbox" name="keepCopy">Keep the original in this inbox</label></fieldset></div>`;
  }
  function selectCommand(app, action, items) {
    const yes = items.filter(item => can(modelAction(action), item));
    if (!yes.length) { app.notice('This action is not available for the selected items.'); return; }
    const approvers = app.data.users.filter(user => user.active && user.login);
    const details = action === 'process' ? 'Extraction and supplier rules will not run. The document will need manual coding.'
      : action === 'publish' ? 'Send the selected records to the local Xero fixture. Nothing is sent to a live service.'
      : action === 'delete' ? 'Remove the selected documents. Eligible Costs and Sales items can be restored from Submission history.' : '';
    app.dialog(`${bulkTitles[action]} ${yes.length === 1 ? 'item' : `${yes.length} items`}`, `<form data-submit="run-bulk" data-op="${action}" data-ids="${yes.map(item => item.id).join(',')}">${details ? `<p>${details}</p>` : ''}${yes.length !== items.length ? `<p>${items.length - yes.length} selected ${items.length - yes.length === 1 ? 'item stays' : 'items stay'} unchanged because this action is unavailable.</p>` : ''}<ul class="queue-result-list">${yes.map(item => `<li>${app.text(item.party || item.filename)} · #${item.id}</li>`).join('')}</ul>${action === 'request' ? `<div class="queue-fields"><label>Approver<select name="approver">${opts(app, approvers.map(user => [user.id, user.name]), app.data.settings.approver, '')}</select></label><label>Note<textarea name="note"></textarea></label></div>` : action === 'move' ? moveFields(app, yes) : ''}<div class="dialog-actions"><button type="button" class="button" data-close>Cancel</button><button class="button ${action === 'delete' ? 'danger' : 'primary'}">${action === 'move' ? 'Move' : bulkTitles[action]}</button></div></form>`);
  }

  function runCommand(app, action, ids, values, focusKey) {
    const results = ids.map(id => {
      const item = model.get(id);
      const payload = action === 'process' ? { manual: true } : action === 'mark' || action === 'unread' ? { read: action === 'mark' }
        : action === 'flag' ? { flagged: true } : values;
      const outcome = model.perform(modelAction(action), id, payload);
      return { ...outcome, id, title: item?.party || item?.filename || id };
    });
    const failures = results.filter(result => !result.ok).length;
    scope(register(app)).checked = scope(register(app)).checked.filter(id => !results.some(result => result.ok && result.id === id));
    app.close();
    if (action === 'process' && results.some(result => result.ok)) {
      register(app).lane = 'inbox';
      const view = scope(register(app));
      view.query = results.length === 1 ? results[0].id : '';
      view.filter = {};
      view.readiness = '';
      view.checked = [];
      focusKey = results.length === 1 ? `item-${results[0].id}` : 'lane-inbox';
    }
    app.draw(focusKey);
    const destination = action === 'move' && destinations[values.kind];
    const successful = results.filter(result => result.ok);
    const params = values.kind === 'vault' || values.kind === 'statement' ? { id: successful.length === 1 ? successful[0].item.id : undefined }
      : { queueItem: successful.length === 1 ? successful[0].item.id : undefined };
    const open = destination && successful.length ? routeButton(`Open ${destination[0]}`, destination[1], ` data-params="${app.text(JSON.stringify(params))}"`) : '';
    if (results.length === 1 && !open) app.notice(results[0].message);
    else app.dialog('Action results', `<ul class="queue-result-list">${results.map(result => `<li><b>${app.text(result.title)}</b> · #${result.id}: ${app.text(result.message)}</li>`).join('')}</ul><div class="dialog-actions">${open}<button class="button primary" data-close>Done</button></div>`);
    if (failures && results.length > 1) app.notice(`${failures} items need attention. See action results.`);
  }

  const exportFormats = {
    CSV: 'Export the document data as a spreadsheet.',
    PDF: 'Combine the original pages into a single PDF.',
    ZIP: 'Download the original documents together as a ZIP archive.',
  };
  const exportColumns = {
    'Item ID': 'id', 'Supplier / Customer': 'party', 'Document date': 'date', Reference: 'reference',
    Total: 'total', Tax: 'tax', Currency: 'currency', Category: 'category',
  };
  const formatsOf = app => app.data.settings.exportOptions || {};

  function exportDialog(app) {
    const shown = rows(app), selected = chosen(app, shown), list = selected.length ? selected : shown;
    const eligible = list.filter(item => allowedExport(app, item));
    const archive = eligible.some(item => item.lane !== 'archive') && eligible.every(item => item.lane === 'archive' || can('archive', item));
    app.dialog(selected.length ? 'Export selected items' : 'Export all items', `<form class="queue-export" data-submit="export" data-ids="${eligible.map(item => item.id).join(',')}">
      <fieldset class="queue-export-formats"><legend class="queue-sr">Export format</legend>${Object.keys(exportFormats).map(format => `<label><input type="radio" name="format" value="${format}" data-change="export-format"${format === 'CSV' ? ' checked autofocus' : ''}><span>${format}</span></label>`).join('')}</fieldset>
      <p data-export-description>${exportFormats.CSV}</p>
      <div class="queue-fields">
        <label data-export-csv>CSV format<select name="csvFormat">${opts(app, [['Default CSV', 'Dext default'], ['Custom CSV', 'Dext default (custom)']], formatsOf(app).csvFormat || 'Default CSV', '')}</select></label>
        <label>Export name<input name="name" value="${destinations[kindOf(app)][0]} export" required></label>
      </div>
      ${archive ? `<label class="queue-check"><input type="checkbox" name="archive" data-change="export-archive"${app.data.settings.archiveAfterCSV ? ' checked' : ''}>Archive items after export</label>` : ''}
      <p class="queue-meta">${eligible.length} ${selected.length ? 'selected' : 'shown'} ${eligible.length === 1 ? 'document' : 'documents'} eligible for export.${eligible.length !== list.length ? ` ${list.length - eligible.length} will stay unchanged.` : ''}</p>
      <p role="status" class="queue-form-error" data-export-error></p>
      <div class="dialog-actions"><button type="button" class="button" data-close>Cancel</button><button class="button primary">Export</button></div></form>`);
  }

  function csvRows(items, values, options) {
    const custom = values.csvFormat === 'Custom CSV';
    const columns = custom && options.customColumns ? options.customColumns.filter(key => Object.hasOwn(exportColumns, key)) : Object.keys(exportColumns);
    if (!columns.length) throw new Error('Choose at least one column in Business settings → Exports.');
    return [columns, ...items.map(item => columns.map(column => {
      const value = item[exportColumns[column]] ?? '';
      if (custom && column === 'Document date' && value && options.customDateFormat === 'DD/MM/YYYY') return value.split('-').reverse().join('/');
      if (custom && typeof value === 'number' && options.customDecimalSeparator === ',') return String(value).replace('.', ',');
      return value;
    }))];
  }

  async function exportSelection(app, form, fields) {
    const submit = form.querySelector('button[type=submit], button:not([type])');
    if (submit.disabled) return;
    const error = form.querySelector('[data-export-error]'), actor = app.data.actor;
    const options = formatsOf(app), { format, csvFormat } = fields;
    const ids = form.dataset.ids.split(',').filter(Boolean), items = ids.map(model.get);
    error.textContent = '';
    submit.disabled = true; submit.textContent = 'Preparing…';
    try {
      if (!ids.length || items.some(item => !item || !allowedExport(app, item))) throw new Error('Select eligible items to export.');
      if (format === 'CSV' && items.some(item => item.total == null || item.total === '')) throw new Error('Complete the Total amount field on each selected item to export CSV.');
      const payload = { ...fields, name: fields.name.trim(), ids, archive: Object.hasOwn(fields, 'archive') };
      if (!payload.name) throw new Error('Enter an export name.');
      if (format === 'CSV') payload.rows = csvRows(items, { csvFormat }, options);
      else {
        if (format === 'PDF' && ['Oldest first', 'Newest first'].includes(options.pdfOrder)) {
          items.sort((a, b) => !a.date ? Number(Boolean(b.date)) : !b.date ? -1 : a.date.localeCompare(b.date) * (options.pdfOrder === 'Oldest first' ? 1 : -1));
        }
        payload.documents = items.map(item => ({ id: item.id, filename: item.filename, files: item.files }));
        payload.pdfHeaders = options.pdfHeaders !== false;
        payload.zipNaming = options.zipNaming || 'Original filename';
      }
      await window.DextFiles.generate(payload);
      if (!form.isConnected || !form.closest('dialog').open || actor !== app.data.actor) return;
      const result = model.perform('export', null, payload);
      if (!result.ok) throw new Error(result.message);
      clearHiddenSelection(app);
      app.draw();
      const entry = result.export;
      app.dialog('Export ready', `<p>${app.text(result.message)}</p><p>${app.text(entry.name)} · ${entry.format}${entry.csvFormat ? ` · ${app.text(entry.csvFormat)}` : ''}</p><div class="dialog-actions"><button class="button" data-close>Done</button>${can('exports') ? routeButton('See Exports', 'exports', ` data-params="${app.text(JSON.stringify({ tab: entry.kind }))}"`) : ''}${button(`Download ${entry.format}`, 'download-export', attr('value', entry.id) + attr('focus', 'download-export'), 'primary')}</div>`, 'download-export');
    } catch (cause) {
      error.textContent = cause.message;
    } finally {
      submit.disabled = false; submit.textContent = 'Export';
    }
  }

  function change(app, el) {
    if (el.dataset.change === 'files') { void pickFiles(app, [...el.files]); return; }
    if (el.dataset.change === 'intake-mode') {
      intakeView(app)[el.name] = el.value;
      paintIntake(app, el.dataset.focus);
      return;
    }
    if (el.dataset.change === 'export-archive') {
      el.dataset.changed = 'true';
      return;
    }
    if (el.dataset.change === 'export-format') {
      const field = el.form.querySelector('[data-export-csv]');
      field.hidden = field.firstElementChild.disabled = el.value !== 'CSV';
      el.form.querySelector('[data-export-description]').textContent = exportFormats[el.value];
      const archive = el.form.elements.archive;
      if (archive && !archive.dataset.changed) archive.checked = Boolean(app.data.settings[`archiveAfter${el.value}`]);
      return;
    }
    if (el.dataset.change === 'move-destination') {
      const field = el.form.querySelector('[data-move-folder]');
      field.hidden = field.disabled = el.value !== 'vault';
      return;
    }
    if (el.dataset.change === 'coding') {
      const { id, key, focus } = el.dataset;
      const result = model.update(id, { [key]: el.value }, `${key === 'category' ? 'Category' : 'Tax rate'} updated from the inbox.`);
      app.draw(focus);
      app.notice(result.message);
      return;
    }
    if (el.dataset.change === 'all') {
      const view = scope(register(app));
      view.checked = el.checked ? rows(app).map(item => item.id) : [];
      view.anchor = null;
      app.draw('select-all');
    }
  }

  function click(app, el, event) {
    const command = el.dataset.click, value = el.dataset.value;
    if (el.closest('.queue-intake')) { intakeClick(app, el); return; }
    const config = register(app), view = scope(config);
    switch (command) {
      case 'lane': config.lane = value; config.followProcessing = false; app.draw(`lane-${value}`); break;
      case 'readiness': view.readiness = value; clearHiddenSelection(app); app.draw(el.dataset.focus); break;
      case 'sort': view.direction = view.sort === value ? -view.direction : 1; view.sort = value; app.draw(el.dataset.focus); break;
      case 'select': {
        const ids = rows(app).map(item => item.id), picked = new Set(view.checked);
        const end = ids.indexOf(el.dataset.id), start = ids.indexOf(view.anchor);
        const range = event.shiftKey && start >= 0 ? ids.slice(Math.min(start, end), Math.max(start, end) + 1) : [el.dataset.id];
        for (const id of range) el.checked ? picked.add(id) : picked.delete(id);
        view.checked = [...picked]; view.anchor = el.dataset.id; app.draw(el.dataset.focus); break;
      }
      case 'open-item': {
        const ids = rows(app).map(item => item.id), item = model.get(el.dataset.id);
        if (item && !item.read) model.perform('mark', item.id, { read: true });
        el.focus({ preventScroll: true });
        app.go('detail', { id: el.dataset.id, ids, lane: config.lane }); break;
      }
      case 'duplicate':
        el.closest('details').querySelector('summary').focus({ preventScroll: true });
        app.go('duplicate', { id: el.dataset.id });
        break;
      case 'advanced': case 'filter': filterDialog(app, command); break;
      case 'reset-dialog': filterDialog(app, value, true); break;
      case 'settings': settingsDialog(app); break;
      case 'reset-settings': settingsDialog(app, true); break;
      case 'reset-search': view.query = ''; view.filter = {}; clearHiddenSelection(app); app.draw('queue-search'); break;
      case 'remove-filter': if (value === 'query') view.query = ''; else delete view.filter[value]; clearHiddenSelection(app); app.draw('queue-search'); break;
      case 'check-processing':
        if (!finishProcessing(app)) app.notice('Processing is still running for the documents in this queue.');
        break;
      case 'bulk': selectCommand(app, el.dataset.op, chosen(app)); break;
      case 'claim': {
        const itemIds = chosen(app).filter(canClaim).map(item => item.id);
        if (itemIds.length) app.go('expense-claims', { itemIds });
        break;
      }
      case 'row-ready': case 'row-publish': case 'row-request': case 'manual-process':
        selectCommand(app, command === 'manual-process' ? 'process' : command.slice(4), [model.get(el.dataset.id)]); break;
      case 'export-options': exportDialog(app); break;
      case 'download-export': {
        const entry = app.data.exports.find(row => row.id === value && row.by === app.data.actor);
        if (entry) {
          el.disabled = true;
          void window.DextFiles.download(entry).catch(error => app.notice(error.message)).finally(() => { el.disabled = false; });
        }
        break;
      }
    }
  }

  function submit(app, form) {
    const values = new FormData(form), command = form.dataset.submit;
    if (command === 'intake') { submitIntake(app); return; }
    if (command === 'export') { void exportSelection(app, form, Object.fromEntries(values)); return; }
    const config = register(app), view = scope(config);
    if (command === 'search') {
      view.query = values.get('query').trim(); clearHiddenSelection(app); app.draw('queue-search');
    } else if (command === 'filters') {
      const min = values.get('min'), max = values.get('max'), from = values.get('from'), to = values.get('to');
      if (min && max && Number(min) > Number(max) || from && to && from > to) {
        form.querySelector('[data-filter-error]').textContent = 'The start of a range must not be after the end.'; return;
      }
      for (const [key, value] of values) { if (key === 'query') view.query = value.trim(); else if (value !== '') view.filter[key] = value.trim(); else delete view.filter[key]; }
      clearHiddenSelection(app); app.close(); app.draw(form.dataset.mode === 'advanced' ? 'advanced' : 'filter');
    } else if (command === 'settings') {
      const names = values.getAll('column');
      config.columns = Object.fromEntries(layoutColumns.map(([key]) => [key, ['status', 'party'].includes(key) || names.includes(key)]));
      config.density = values.get('density'); config.splitInbox = values.has('readiness');
      if (!config.splitInbox && config.scopes.inbox) config.scopes.inbox.readiness = '';
      app.close(); app.draw('columns');
    } else if (command === 'run-bulk') {
      const ids = form.dataset.ids.split(',');
      runCommand(app, form.dataset.op, ids, Object.fromEntries(values), ids.length === 1 ? `item-${ids[0]}` : `lane-${config.lane}`);
    }
  }

  // Intake owns original-file staging; the record model owns submitted files and their extraction state.
  const staging = new WeakMap();
  const MB = 1024 ** 2, MAX_FILE = 6 * MB, MAX_ZIP = 100 * MB, MAX_AUTO_PDF = 40 * MB, MAX_STAGED_BYTES = 24 * MB, MAX_FILES = 50;
  const intakeView = app => app.view.intake ??= { kind: 'cost', owner: app.data.actor, channel: 'web', mode: 'file', cameraMode: 'single', page: 0, results: [] };
  function stage(app) {
    const view = intakeView(app);
    if (!staging.has(view)) staging.set(view, { files: [], errors: [], busy: false });
    return staging.get(view);
  }

  function openIntake(app, params = {}) {
    const view = intakeView(app);
    if (params.kind && params.kind !== view.kind) view.kind = params.kind;
    if (!destinationAllowed(view.kind)) view.kind = 'cost';
    if (['email', 'camera'].includes(params.channel) && params.channel !== view.channel) {
      view.channel = params.channel;
      view.review = false;
    }
    if (view.kind === 'bank') {
      const { accounts, statements } = app.data.operations.bank;
      view.accountId = accounts.find(account => account.id === params.accountId)?.id || '';
      view.gapStatementId = statements.find(statement => statement.id === params.statementId)?.id || '';
    }
    if (view.kind === 'vault' && Object.hasOwn(params, 'folder')) view.folder = params.folder || '';
    scheduleProcessing(app);
    const focus = params.channel === 'camera' ? (view.review ? 'camera-review-page' : 'shutter')
      : params.channel === 'email' ? 'email-add' : 'intake-files';
    paintIntake(app, focus);
  }

  const destinationAllowed = kind => Object.hasOwn(destinations, kind) && (kind !== 'statement' && kind !== 'bank' || can(destinations[kind][1]));
  const fileExtension = name => name.split('.').at(-1).toLowerCase();
  const intakeMode = view => view.channel === 'email' || view.kind === 'bank' ? 'file' : view.channel === 'web' ? view.mode : view.cameraMode;
  const savedBytes = file => file.dataUrl ? Math.floor((file.dataUrl.length - file.dataUrl.indexOf(',') - 1) * 3 / 4) : 0;
  const localExamples = [
    ['Field camera 01', ['NORTHWIND STATIONERY', 'RECEIPT CAM-610', '12 June 2026', 'Plotter paper · roll 2', 'TOTAL GBP 58.20']],
    ['Field camera 02', ['SOUTH BANK PRINT', 'RECEIPT CAM-611', '12 June 2026', 'Colour proof set', 'TOTAL GBP 24.00']],
    ['Field camera 03', ['PARKWAY TRAVEL', 'RECEIPT CAM-612', '12 June 2026', 'Brighton single ticket', 'TOTAL GBP 18.90']],
  ];
  const emailAttachment = ['Email attachment', ['NORTHWIND STATIONERY', 'INVOICE EMAIL-420', '12 June 2026', 'Recycled graph pads · ORIOLE-MAIL', 'TOTAL GBP 58.20']];
  const salesEmail = { party: 'Juniper Design', date: '2026-06-12', reference: 'EMAIL-420', description: 'June design services', total: 58.2, tax: 0, rate: 'Zero rated' };
  const salesEmailAttachment = ['Sales email attachment', [
    'FOXBRIDGE STUDIO', `SALES INVOICE ${salesEmail.reference}`, shortDate(salesEmail.date),
    `Customer: ${salesEmail.party}`, salesEmail.description, `VAT GBP ${salesEmail.tax.toFixed(2)}`, `TOTAL GBP ${salesEmail.total.toFixed(2)}`,
  ]];
  const emailFor = kind => kind === 'sale' ? salesEmailAttachment : emailAttachment;
  const emailFingerprints = new Set([emailAttachment, salesEmailAttachment].map(([name]) => `sample:${name}`));
  const isEmailExample = file => file.sample && emailFingerprints.has(file.fingerprint);
  function paper(app, file) {
    if (file.mime?.startsWith('image/')) return `<img class="queue-camera-image" src="${app.text(file.dataUrl)}" alt="${app.text(file.name)}">`;
    if (file.mime === 'application/pdf') return `<a class="button" href="${app.text(file.dataUrl)}" download="${app.text(file.name)}">Download original PDF</a>`;
    return `<pre class="queue-camera-paper${file.sample && !file.retake ? ' first-take' : ''}">${app.text(file.lines.join('\n'))}</pre>`;
  }

  function paintIntake(app, focus) {
    const view = intakeView(app), draft = stage(app), files = draft.files, kind = view.kind, camera = view.channel === 'camera';
    const emailIndex = files.findIndex(isEmailExample);
    if (emailIndex >= 0 && files[emailIndex].fingerprint !== `sample:${emailFor(kind)[0]}`) files[emailIndex] = example(emailFor(kind));
    const actor = app.data.users.find(user => user.id === app.data.actor);
    const owners = (actor.role === 'standard' ? [actor] : app.data.users.filter(user => user.active)).map(user => [user.id, user.name]);
    const tabs = Object.entries(destinations).filter(([key]) => destinationAllowed(key)).map(([key, [name]]) => button(name, 'destination', attr('value', key) + attr('focus', `dest-${key}`) + ` aria-pressed="${kind === key}"`)).join('');
    const channels = [['web', 'Upload from computer'], ['email', 'Extract by Email'], ['camera', 'Snap on mobile'], ['gallery', 'Gallery']];
    const mode = intakeMode(view), splitting = mode === 'page' || mode === 'auto';
    const cameraModes = [['single', 'Single'], ['multiple', 'Multiple'], ['combine', 'Combine']];
    const fileStatus = files.length || draft.errors.length ? `<section class="queue-upload-status" aria-label="Upload review"><h3>Review files</h3><ol>${files.map((file, index) => `<li><b>${app.text(file.name)}</b> ${file.derived ? '<small class="queue-meta">Split PDF</small>' : ''}${button('Remove', 'remove-file', attr('value', index) + ` aria-label="Remove ${app.text(file.name)}"${draft.busy ? ' disabled' : ''}`)}</li>`).join('')}${draft.errors.map(error => `<li class="queue-form-error">${app.text(error)}</li>`).join('')}</ol></section>` : '';
    const recent = view.results.length ? `<section class="queue-upload-status"><h3>Upload history</h3><ol>${view.results.map((result, index) => `<li${result.ok || result.id ? '' : ' class="queue-form-error"'}><b>${app.text(result.file)}</b> · ${app.text(result.message)}${result.id ? ` ${button(result.destination === 'costs' || result.destination === 'sales' ? 'Find document' : `Open ${destinations[result.kind][0]}`, 'find-submission', attr('value', index) + attr('focus', `uploaded-${index}`))}` : ''}</li>`).join('')}</ol></section>` : '';
    const availableFolders = app.data.operations.vault.folders.map(folder => [folder.id, folder.name]);
    const bankAccounts = app.data.operations.bank.accounts.map(account => [account.id, `${account.name} · ${account.bank} •${account.last4}`]);
    const input = `<label class="queue-drop" data-drop="files"><strong>Drag &amp; drop files to upload</strong><span>or</span><span class="button outline">Select files</span><input type="file" multiple accept="${splitting ? '.pdf,application/pdf' : '.pdf,.jpg,.jpeg,.png,.zip,application/pdf,image/jpeg,image/png,application/zip'}" data-change="files" aria-label="Select files" data-focus="intake-files"${draft.busy ? ' disabled' : ''}><small>${splitting ? `PDF files only · up to ${mode === 'auto' ? '40' : '6'} MB per file` : 'PDF, JPEG and PNG up to 6 MB each; ZIP up to 100 MB'}.</small></label>`;
    const stagedPaper = files.at(-1);
    const cameraPage = files[view.page];
    const cameraUI = view.review && cameraPage ? `<div class="queue-camera">
      <h3>Review ${view.page + 1} / ${files.length}</h3>${paper(app, cameraPage)}
      ${cameraPage.sample ? `<p>${cameraPage.retake ? 'Retake captured' : 'Check the alignment before submitting.'}</p>` : ''}
      <div class="queue-inline">${button('Previous', 'camera-page', attr('value', '-1') + (view.page ? '' : ' disabled'))}${button('Next', 'camera-page', attr('value', '1') + (view.page < files.length - 1 ? '' : ' disabled'))}${cameraPage.sample ? button('Retake', 'retake', attr('focus', 'retake')) : ''}${button('Back to camera', 'camera-back', attr('focus', 'camera-review-page'))}</div>
    </div>` : `<div class="queue-camera">
      <h3>Camera companion</h3><p>Local sample viewfinder · no device access</p>${paper(app, cameraSample(view.captureCount || 0))}
      <div class="queue-inline">${button('Capture', 'capture', attr('focus', 'shutter'))}${button('Undo last capture', 'camera-undo', files.length ? '' : ' disabled')}${button('Review', 'camera-review', attr('focus', 'camera-review') + (files.length ? '' : ' disabled'))}</div><p>${stagedPaper ? `${files.length} staged` : 'No captures yet'}</p>
    </div>`;
    const gallery = view.channel === 'gallery';
    const mobileMode = camera || gallery;
    const grouping = mobileMode ? cameraModes : [['file', 'One document per file', 'PDF, JPG, PNG, ZIP'], ['page', 'One document per page', 'PDF files only'], ['auto', 'Auto-splitting', 'By top-level PDF bookmarks'], ['combine', 'Combine files', 'Keep sources together']];
    const groupingName = mobileMode ? 'cameraMode' : 'mode';
    const description = { cost: 'receipts, bills and purchase invoices', sale: 'sales invoices and credit notes', bank: 'bank statements', statement: 'supplier statements', vault: 'files to Vault' };
    const channelInputs = camera ? cameraUI : view.channel === 'email' ? `<section class="queue-email">
      <h3>Extract by Email</h3><p>Preview email intake locally. No mailbox is contacted.</p>
      <label>Subject<input name="emailSubject" data-input="intake-field" value="${app.text(view.emailSubject || 'June supplier invoice')}"></label>
      ${button('Add sample email attachment', 'email-attachment', attr('focus', 'email-add'))}${input}
    </section>` : `${input}${gallery && cameraPage ? `<div class="queue-gallery-preview">${paper(app, cameraPage)}</div>` : ''}`;
    app.dialog('Add documents', `<form class="queue-intake" data-submit="intake">
      <nav class="queue-intake-dest" aria-label="Document workspace">${tabs}</nav><p>Use this panel to add ${description[kind]}.</p>
      <nav class="tabs queue-channels" aria-label="Intake method">${channels.map(([key, title]) => `<button type="button" data-click="channel" data-value="${key}" data-focus="channel-${key}" aria-pressed="${view.channel === key}">${title}</button>`).join('')}</nav>
      <div class="queue-fields">${kind === 'bank' ? `<label>Bank account<select name="accountId" data-input="intake-field">${opts(app, bankAccounts, view.accountId, 'Choose later')}</select></label>` : `<label>Document owner<select name="owner" data-focus="intake-owner" data-input="intake-field">${opts(app, owners, view.owner, '')}</select></label>`}${kind === 'vault' ? `<label>Vault folder<select name="folder" data-input="intake-field">${opts(app, availableFolders, view.folder, 'Root')}</select></label>` : ''}</div>
      ${kind === 'bank' && view.gapStatementId ? `<p class="queue-meta">Fill a date gap from Source ID ${app.text(view.gapStatementId)}.</p>` : ''}
      ${view.channel === 'email' || kind === 'bank' ? '' : `<fieldset${draft.busy ? ' disabled' : ''}><legend>${mobileMode ? 'Capture mode' : 'Document grouping'}</legend><div class="${mobileMode ? 'queue-inline' : 'queue-grouping'}">${grouping.map(([key, title, detail]) => `<label><input type="radio" name="${groupingName}" value="${key}" data-change="intake-mode" data-focus="intake-mode-${key}"${mode === key ? ' checked' : ''}${!mobileMode && files.length && (splitting || ['page', 'auto'].includes(key)) && key !== mode ? ' disabled' : ''}> <span>${title}${detail ? `<small>${detail}</small>` : ''}</span></label>`).join('')}</div>${!mobileMode && files.length ? '<p class="queue-meta">Remove staged files to change PDF splitting modes.</p>' : ''}</fieldset>`}
      ${channelInputs}${fileStatus}${recent}
      <p class="queue-meta">Stage up to ${MAX_FILES} files or ${MAX_STAGED_BYTES / MB} MB of expanded data. Browser storage is smaller and shared with documents and exports. ${splitting ? 'Split documents retain their generated PDF pages rather than the unsplit upload.' : 'Submitted documents keep their original bytes.'} Only known samples have local extraction values.</p>
      <div class="dialog-actions"><button class="button" type="button" data-close>Close</button><button class="button primary" data-focus="intake-submit"${draft.busy || !files.length || (camera && !view.review) ? ' disabled' : ''}>${draft.busy ? 'Reading files…' : 'Submit documents'}</button></div>
      ${view.channel === 'web' && kind === 'cost' ? `<section class="queue-intake-more"><h3>Connect to your suppliers</h3><p>Try Invoice Fetch with a local supplier portal sample. It uses no credentials or network.</p>${button('Open Invoice Fetch', 'open-fetch', attr('focus', 'intake-fetch') + (draft.busy ? ' disabled' : ''), 'outline')}</section>` : ''}
      ${view.channel === 'web' && kind === 'cost' ? `<div class="queue-intake-more"><b>Create mileage</b> ${routeButton('Create mileage', 'mileage')}</div>` : ''}
    </form>`, focus, window.DextQueues);
  }

  const filesByExtension = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  async function loadFile(name, bytes, type, derived = false) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const fingerprint = [...digest].map(byte => byte.toString(16).padStart(2, '0')).join('');
    return { name, lines: [name], fingerprint, dataUrl: await window.DextFiles.originalData(bytes, type), mime: type, derived };
  }

  async function* readUpload(file, mode, { maxFiles, maxBytes }) {
    const ext = fileExtension(file.name), type = filesByExtension[ext], splitting = mode === 'page' || mode === 'auto';
    if (!maxFiles) throw new Error(`Remove staged files before adding more (maximum ${MAX_FILES}).`);
    if (ext === 'zip' && !splitting) {
      if (!file.size || file.size > MAX_ZIP) throw new Error('Choose a non-empty ZIP no larger than 100 MB.');
      const members = await window.DextFiles.unzip(file, { maxFiles, maxFileBytes: MAX_FILE, maxBytes });
      for (const member of members) {
        try {
          if (fileExtension(member.name) === 'zip') throw new Error('Nested ZIP files are not supported.');
          yield* readUpload(member, 'file', { maxFiles: 1, maxBytes });
        } catch (error) { yield { error: `${member.name}: ${error.message}` }; }
      }
      return;
    }
    if (!type || splitting && ext !== 'pdf') throw new Error(splitting ? 'Choose a PDF file for this splitting mode.' : 'Choose a PDF, JPEG, PNG or ZIP file.');
    if (!file.size || file.size > (mode === 'auto' ? MAX_AUTO_PDF : MAX_FILE)) throw new Error(`Choose a non-empty file no larger than ${mode === 'auto' ? '40' : '6'} MB.`);
    if (!splitting && file.size > maxBytes) throw new Error('The file exceeds the remaining local staging space.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const valid = type === 'application/pdf' ? new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-' && new TextDecoder().decode(bytes.subarray(-1024)).includes('%%EOF')
      : type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
    if (!valid) throw new Error('The file content does not match its format or is incomplete.');
    if (!splitting) { yield await loadFile(file.name, bytes, type); return; }
    const parts = window.DextFiles.splitPdf(bytes, { maxPages: maxFiles, maxBytes, byBookmark: mode === 'auto' });
    if (parts.length === 1) { yield await loadFile(file.name, bytes, type); return; }
    for (const [index, part] of parts.entries()) {
      const unit = mode === 'auto' ? 'section' : 'page', name = `${file.name.slice(0, -4)} · ${unit} ${index + 1}.pdf`;
      yield await loadFile(name, new Uint8Array(await part.arrayBuffer()), type, true);
    }
  }

  async function pickFiles(app, list) {
    if (!list.length) return;
    const start = app.view, draft = stage(app), view = intakeView(app), mode = intakeMode(view);
    const singleGallery = view.channel === 'gallery' && view.cameraMode === 'single';
    if (draft.busy) return;
    draft.busy = true;
    draft.errors = [];
    if (singleGallery && list.length > 1) draft.errors.push('Single mode uses the first file only. Choose Multiple or Combine to add more.');
    paintIntake(app);
    try {
      for (const file of singleGallery ? list.slice(0, 1) : list) {
        try {
          const maxFiles = singleGallery ? 1 : MAX_FILES - draft.files.length;
          const maxBytes = singleGallery ? MAX_STAGED_BYTES : MAX_STAGED_BYTES - draft.files.reduce((sum, prior) => sum + savedBytes(prior), 0);
          for await (const loaded of readUpload(file, mode, { maxFiles, maxBytes })) {
            if (loaded.error) { draft.errors.push(`${file.name} / ${loaded.error}`); continue; }
            if (draft.files.some(prior => prior.fingerprint === loaded.fingerprint)) {
              draft.errors.push(`${loaded.name}: this file is already staged.`);
              continue;
            }
            if (singleGallery) draft.files = [];
            draft.files.push(loaded);
          }
        } catch (error) { draft.errors.push(`${file.name}: ${error.message || 'Could not read this file.'}`); }
      }
    } finally {
      draft.busy = false;
      if (app.view === start && document.querySelector('dialog[open] .queue-intake')) paintIntake(app, 'intake-files');
    }
  }

  function example(entry) {
    const [name, lines] = entry;
    return { name: `${name}.txt`, lines, fingerprint: `sample:${name}`, sample: true };
  }

  function cameraSample(count) {
    const [name, lines] = localExamples[count % localExamples.length];
    if (count < localExamples.length) return example([name, lines]);
    return example([`Field camera ${String(count + 1).padStart(2, '0')}`, lines.map((line, index) => index === 1 ? `RECEIPT CAM-${610 + count}` : line)]);
  }

  function intakeClick(app, el) {
    const view = intakeView(app), draft = stage(app), value = el.dataset.value;
    if (draft.busy && el.dataset.click !== 'find-submission') return;
    switch (el.dataset.click) {
      case 'destination': if (destinationAllowed(value)) view.kind = value; break;
      case 'channel': view.channel = value; view.review = false; break;
      case 'open-fetch':
        app.close();
        app.go('settings', { section: 'connections', tab: 'fetch' });
        return;
      case 'remove-file': draft.files.splice(Number(value), 1); view.page = Math.max(0, Math.min(view.page, draft.files.length - 1)); if (!draft.files.length) view.review = false; break;
      case 'capture': {
        const count = view.captureCount || 0;
        if (view.cameraMode === 'single') draft.files = [];
        if (draft.files.length >= MAX_FILES) { app.notice(`Review the ${MAX_FILES} staged captures before adding more.`); return; }
        draft.files.push(cameraSample(count)); view.captureCount = count + 1;
        if (view.cameraMode === 'single') { view.review = true; view.page = 0; }
        paintIntake(app, view.review ? 'retake' : 'shutter'); return;
      }
      case 'retake': {
        const file = draft.files[view.page];
        if (file.sample) {
          file.retake = (file.retake || 0) + 1;
        }
        paintIntake(app, 'retake');
        return;
      }
      case 'camera-undo': draft.files.pop(); break;
      case 'camera-review': view.review = true; view.page = 0; break;
      case 'camera-back': view.review = false; break;
      case 'camera-page': view.page += Number(value); break;
      case 'email-attachment':
        if (draft.files.length >= MAX_FILES) { app.notice(`Review the ${MAX_FILES} staged files before adding more.`); return; }
        if (!draft.files.some(isEmailExample)) draft.files.push(example(emailFor(view.kind)));
        break;
      case 'find-submission': {
        const result = view.results[Number(value)];
        if (!result) return;
        app.close();
        if (result.destination === 'costs' || result.destination === 'sales') {
          const item = model.get(result.id);
          if (item?.lane === 'duplicate') app.go('history', { id: result.id });
          else app.go(result.destination, { queueItem: result.id });
        } else app.go(result.destination, { id: result.id, tab: result.kind === 'bank' ? 'statements' : undefined });
        return;
      }
    }
    paintIntake(app, el.dataset.focus || (view.review ? 'retake' : undefined));
  }

  function input(app, el) {
    if (el.dataset.input !== 'intake-field') return;
    intakeView(app)[el.name] = el.value;
  }

  function extractSample(file, kind) {
    if (!file.sample) return {};
    if (kind === 'sale' && isEmailExample(file)) return salesEmail;
    const lines = file.lines, total = Number(lines.at(-1).match(/\d+[.]\d+/)?.[0]);
    return { party: kind === 'sale' ? 'Juniper Design' : lines[0].split(' ').map(word => word[0] + word.slice(1).toLowerCase()).join(' '),
      date: '2026-06-12', reference: lines[1].split(' ').at(-1), description: lines[3], total, tax: 0, rate: 'Zero rated' };
  }

  function addBank(app, file, view) {
    const bank = app.data.operations.bank;
    const duplicate = bank.statements.find(entry => entry.fingerprint === file.fingerprint);
    if (duplicate) return { ok: false, originalId: duplicate.id, message: `Duplicate upload. See original Source ID ${duplicate.id}.` };
    const accountId = bank.accounts.find(account => account.id === view.accountId)?.id || null;
    const gapStatementId = bank.statements.find(entry => entry.id === view.gapStatementId)?.id || null;
    const id = `stmt-${++app.data.sequence}`;
    bank.statements.unshift({ id, filename: file.name, accountId, gapStatementId, submittedAt: new Date().toISOString(),
      lane: 'collected', from: '', to: '', lines: [], files: [file], fingerprint: file.fingerprint });
    if (model.save()) return { ok: true, item: { id }, message: 'Added to Statements · Collected.' };
    bank.statements.shift(); app.data.sequence--;
    return { ok: false, message: 'The statement was not added. Local storage is full or unavailable; keep your original file.' };
  }

  function submitIntake(app) {
    const view = intakeView(app), draft = stage(app), kind = view.kind;
    if (draft.busy || !destinationAllowed(kind) || !draft.files.length) return;
    const mode = intakeMode(view);
    const method = { web: 'Via web', email: 'Via email', camera: 'Via mobile', gallery: 'Via mobile' }[view.channel];
    const groups = mode === 'combine' ? [draft.files] : draft.files.map(file => [file]);
    const retained = [];
    const results = groups.map(files => {
      const filename = files.length > 1 ? `${files[0].name} + ${files.length - 1} files` : files[0].name;
      const outcome = kind === 'bank' ? addBank(app, files[0], view) : model.add({ kind, owner: view.owner, files, filename, method, folder: view.folder || null,
        extraction: { ...extractSample(files[0], kind), ...(view.channel === 'email' ? { subject: view.emailSubject || 'June supplier invoice' } : {}) } });
      if (outcome.ok && outcome.item.lane === 'processing') processingDue.set(outcome.item.id, Date.now() + 4500);
      if (!outcome.ok && !outcome.originalId) retained.push(...files);
      return { id: outcome.ok ? outcome.item.id : outcome.originalId, ok: outcome.ok, message: outcome.message, file: filename, kind, destination: destinations[kind][1] };
    });
    view.results = [...results, ...view.results].slice(0, MAX_FILES);
    draft.files = retained;
    view.review = false; view.page = 0;
    if (kind === 'bank' && results.length === 1 && results[0].id) {
      app.close();
      app.go('bank', { tab: 'statements', id: results[0].id });
      app.notice(results[0].message);
      return;
    }
    app.draw();
    const firstLink = results.findIndex(result => result.id);
    paintIntake(app, firstLink < 0 ? 'intake-files' : `uploaded-${firstLink}`);
    scheduleProcessing(app);
    app.notice(results.some(result => result.ok) ? 'Upload history updated.' : 'No new submissions were created. Check Upload history.');
  }

  const processingDue = new Map();
  let processingTimer;
  function finishProcessing(app) {
    const currentQueue = ['costs', 'sales'].includes(app.route) ? register(app) : null;
    const processingScope = currentQueue?.lane === 'processing' ? scope(currentQueue) : null;
    let changed = false;
    const now = Date.now();
    for (const item of pendingDocuments()) {
      if (!processingDue.has(item.id)) processingDue.set(item.id, now + 4500);
      if (now < processingDue.get(item.id)) continue;
      changed = model.perform('process', item.id, {}).ok || changed;
      processingDue.delete(item.id);
    }
    if (changed && processingScope) {
      const input = document.querySelector('.queue-search-tools input');
      if (!input || input !== document.activeElement || input.value === processingScope.query) app.draw();
      app.notice('Processing finished. Check Inbox or Submission history for the result.');
    }
    scheduleProcessing(app);
    return changed;
  }

  const pendingDocuments = () => records().filter(item => item.lane === 'processing' && can('process', item));
  function scheduleProcessing(app) {
    if (processingTimer) return;
    const pending = pendingDocuments();
    if (!pending.length) return;
    const now = Date.now();
    for (const item of pending) if (!processingDue.has(item.id)) processingDue.set(item.id, now + 4500);
    const delay = Math.min(...pending.map(item => processingDue.get(item.id) - now));
    processingTimer = setTimeout(() => { processingTimer = null; finishProcessing(app); }, Math.max(0, delay));
  }

  function key(app, event) {
    const warning = event.target.closest('.queue-warning[open]');
    if (event.key !== 'Escape' || !warning) return;
    warning.open = false;
    warning.querySelector('summary').focus();
    return true;
  }

  for (const eventName of ['dragover', 'drop']) document.addEventListener(eventName, event => {
    if (!event.target.closest('.queue-intake [data-drop]')) return;
    event.preventDefault();
    if (eventName === 'drop' && event.dataTransfer.files.length) void pickFiles(window.DextApp, [...event.dataTransfer.files]);
  });
  document.addEventListener('paste', event => {
    if (!document.querySelector('dialog[open] .queue-intake') || !event.clipboardData.files.length) return;
    event.preventDefault();
    void pickFiles(window.DextApp, [...event.clipboardData.files]);
  });

  window.DextQueues = Object.freeze({ render, openIntake, click, change, input, submit, key });
})();
