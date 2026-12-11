(() => {
  'use strict';

  const model = window.DextModel;
  const roles = { 'business-admin': 'Business Admin', 'user-admin': 'User Admin', standard: 'Standard' };
  const publishOptions = [['none', 'No publishing'], ['all', 'Publish items and expense claims'], ['claims', 'Publish expense claims only']];
  const settingsPages = [['profile', 'Business profile'], ['connections', 'Connections'], ['extraction', 'Extraction'], ['automation', 'Automation'], ['approvals', 'Approvals'], ['mileage', 'Mileage'], ['exports', 'Exports'], ['lists', 'Lists'], ['accountant', 'Accountant'], ['vault', 'Vault'], null, ['subscription', 'Subscription'], ['authentication', 'Authentication']];
  const vaultPages = [['files', 'Files'], ['tags', 'Tags'], ['downloads', 'Downloads'], null, ['sync', 'Manage Vault sync']];
  const guidancePages = [['core', 'Core guidance'], ['account', 'Account guidance']];
  const exportKinds = [['cost', 'Costs', 'costs'], ['sale', 'Sales', 'sales'], ['claim', 'Expense claims', 'expense-claims'], ['bank', 'Bank', 'bank']];
  const csvColumns = ['Item ID', 'Supplier / Customer', 'Document date', 'Reference', 'Total', 'Tax', 'Currency', 'Category'];
  const actor = () => model.data.users.find(user => user.id === model.data.actor);
  const admin = () => model.can('settings-write');
  const businessAdmin = () => admin() && actor().role === 'business-admin';
  const kindRoute = kind => kind === 'sale' ? 'sales' : 'costs';
  const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
  const timestamp = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
  const amount = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = 86400000;
  const dateText = (date, formatter = dateFormat) => date && Number.isFinite(Date.parse(date)) ? formatter.format(new Date(date)) : '—';
  const attr = (app, key, value) => ` ${key}="${app.text(value)}"`;
  const option = (app, value, label, selected) => `<option${attr(app, 'value', value)}${value === selected ? ' selected' : ''}>${app.text(label)}</option>`;
  const options = (app, rows, selected) => rows.map(([value, label]) => option(app, value, label, selected)).join('');
  const fields = (app, title, control, help = '') => `<label class="ds-field"><strong>${app.text(title)}</strong>${control}${help ? `<small>${app.text(help)}</small>` : ''}</label>`;
  const inputField = (app, name, title, value = '', props = '') => fields(app, title, `<input name="${name}"${attr(app, 'value', value)} data-focus="ds-form-${name}" ${props}>`);
  const selectField = (app, name, title, values, value, props = '') => fields(app, title, `<select name="${name}" ${props}>${options(app, values, value)}</select>`);
  const check = (app, name, title, checked, props = '') => `<label class="ds-check"><input type="checkbox" name="${name}"${checked ? ' checked' : ''} ${props}><span>${app.text(title)}</span></label>`;
  const multiline = (app, name, title, value) => fields(app, title, `<textarea name="${name}" rows="3">${app.text(value)}</textarea>`);
  const button = (app, title, action, id = '', css = '', props = '') => `<button type="button" class="button ${css}"${attr(app, 'data-click', action)}${attr(app, 'data-id', id)}${attr(app, 'data-focus', `ds-${action}${id ? `-${id}` : ''}`)} ${props}>${app.text(title)}</button>`;
  const routeLink = (app, title, route, params = {}, css = 'button', id = route) => `<button type="button" class="${css}" data-route="${route}"${attr(app, 'data-params', JSON.stringify(params))}${attr(app, 'data-focus', `ds-go-${id}`)}>${app.text(title)}</button>`;
  const tab = (app, action, value, label, active) => button(app, label, action, value, '', active ? 'aria-current="page"' : '');
  const tabs = (app, action, rows, current, label) => `<nav class="tabs ds-tabs" aria-label="${label}">${rows.map(([value, title]) => tab(app, action, value, title, value === current)).join('')}</nav>`;
  const heading = (app, title, actions = '') => `<header class="heading ds-heading"><h1>${app.text(title)}</h1>${actions}</header>`;
  const empty = (app, title, description = '', actions = '') => `<div class="empty ds-empty"><strong>${app.text(title)}</strong>${description ? `<p>${app.text(description)}</p>` : ''}${actions}</div>`;
  const td = content => `<td>${content}</td>`;
  const cells = values => values.map(td).join('');
  const row = (content, props = '') => `<tr ${props}>${content}</tr>`;
  const register = (app, keys, headers, rows, noRows) => `<div class="table-wrap ds-table" data-scroll="ds-${keys}" tabindex="0" aria-label="${app.text(keys)}"><table><thead><tr>${headers.map(header => `<th scope="col">${header}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>${rows.length ? '' : noRows}</div>`;
  const card = (app, title, body, id = '') => `<section class="ds-card"${id ? attr(app, 'id', `ds-section-${id}`) : ''}><h2>${app.text(title)}</h2><div class="ds-card-body">${body}</div></section>`;
  const userName = id => model.data.users.find(user => user.id === id)?.name || '—';
  const activeUsers = () => model.data.users.filter(user => user.active && user.login);
  const clock = () => new Date(model.data.items.reduce((latest, item) => Math.max(latest, Date.parse(item.submittedAt) || 0), Date.parse('2026-06-12')));
  const save = (app, message, key) => { model.save(); app.draw(key); if (message) app.notice(message); };
  const dialog = (app, title, body, key) => app.dialog(title, body, key, api);
  const form = (app, action, body, label = 'Save', id = '', css = 'primary') => `<form class="ds-form" data-submit="${action}"${attr(app, 'data-id', id)}>${body}<p class="ds-error" aria-live="polite" data-ds-error></p><div class="dialog-actions"><button type="button" class="button" data-close>Cancel</button><button type="submit" class="button ${css}" data-focus="ds-confirm">${app.text(label)}</button></div></form>`;
  const failForm = (form, message) => { form.querySelector('[data-ds-error]').textContent = message; };
  const doneForm = (app, message, focusKey) => { app.close(); save(app, message, focusKey); };
  const money = (total, currency = 'GBP') => `${currency} ${amount.format(total)}`;
  const totalOf = records => records.reduce((total, item) => total + Math.round((Number(item.total) || 0) * 100), 0) / 100;
  function currencyTotals(records) {
    const totals = new Map();
    for (const item of records) {
      if (item.total == null) continue;
      const currency = item.currency || 'GBP';
      totals.set(currency, (totals.get(currency) || 0) + Math.round(Number(item.total) * 100));
    }
    return totals.size ? Array.from(totals, ([currency, total]) => money(total / 100, currency)).join(' · ') : '—';
  }

  function settingsSections() {
    if (!admin()) return [['connections', 'Connections'], ['vehicles', 'Vehicles']];
    return settingsPages.filter(section => businessAdmin() || section && !['subscription', 'authentication'].includes(section[0]));
  }
  const selectedPage = (rows, page, fallback) => rows.some(entry => entry && entry[0] === page) ? page : fallback;
  const settingsPage = app => selectedPage(settingsSections(), app.params.section, admin() ? 'profile' : 'connections');
  const visibleVaultPages = () => admin() ? vaultPages : vaultPages.slice(0, 3);
  const vaultPage = app => selectedPage(visibleVaultPages(), app.params.section, 'files');
  const guidancePage = app => selectedPage(guidancePages, app.params.section, 'core');
  function sections(app) {
    if (!model.can(app.route)) return [];
    const [rows, selected] = app.route === 'settings' ? [settingsSections(), settingsPage(app)]
      : app.route === 'vault' ? [visibleVaultPages(), vaultPage(app)] : app.route === 'ai-assist' ? [guidancePages, guidancePage(app)] : [[], ''];
    return rows.map(entry => entry && ({ label: entry[1], route: app.route, params: { section: entry[0] }, selected: selected === entry[0] }));
  }

  const overviewView = app => app.view.dextOverview ??= { scale: 'month', current: false, breakdown: 'Suppliers' };
  function taskPanel(app, title, rows, waiting = false) {
    const days = app.data.settings.approvalReminderDays, cutoff = days > 0 ? Date.now() - days * day : null;
    const content = rows.filter(task => task.records.length).map(({ label, records, route, params }) => {
      const overdue = cutoff && records.filter(item => item.approval === 'pending' && Date.parse(item.events.findLast(event => event.action === 'request')?.at) <= cutoff).length;
      return `<button type="button" class="ds-task" data-route="${route}"${attr(app, 'data-params', JSON.stringify(params))}${attr(app, 'data-focus', `ds-task-${route}-${label}`)}><span class="badge ${label === 'Ready' ? 'ready' : waiting || label !== 'Processing' ? 'review' : ''}">${app.text(label)}</span><span>${records.length} ${route === 'costs' ? 'cost' : 'sales'} ${records.length === 1 ? 'item' : 'items'}${overdue ? ` · ${overdue} overdue` : ''}</span><span class="ds-task-amount">${app.text(currencyTotals(records))}</span><span aria-hidden="true">›</span></button>`;
    }).join('');
    return card(app, title, content || empty(app, waiting ? 'Nothing pending' : 'All caught up', waiting ? 'Actions sent to others will appear here.' : 'Items you can act on will appear here.'));
  }
  function approvalTasks(app, items) {
    const attention = [], waiting = [];
    for (const kind of ['cost', 'sale']) {
      const route = kindRoute(kind), list = items.filter(item => item.kind === kind);
      for (const label of ['To review', 'Ready', 'Rejected']) attention.push({ label, route, params: { lane: 'inbox', status: label, ...(['To review', 'Ready'].includes(label) ? { readiness: label } : {}) }, records: list.filter(item => item.lane === 'inbox' && model.status(item) === label) });
      const pending = list.filter(item => item.lane === 'approvals' && item.approval === 'pending');
      attention.push({ label: 'Approve', route, params: { lane: 'approvals', status: 'Awaiting approval', assigned: true }, records: pending.filter(item => item.approver === app.data.actor) });
      waiting.push({ label: 'Awaiting approval', route, params: { lane: 'approvals', status: 'Awaiting approval', waiting: true }, records: pending.filter(item => item.approver !== app.data.actor) });
      waiting.push({ label: 'Processing', route, params: { lane: 'processing' }, records: list.filter(item => item.lane === 'processing') });
    }
    return `<div class="ds-task-grid">${taskPanel(app, 'Needs your attention', attention)}${taskPanel(app, 'Waiting on others', waiting, true)}</div>`;
  }
  function reportingPeriod(app) {
    const { scale, current } = overviewView(app), date = clock();
    const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    if (scale === 'week') start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
    else { start.setUTCDate(1); if (scale === 'quarter') start.setUTCMonth(Math.floor(start.getUTCMonth() / 3) * 3); else if (scale === 'year') start.setUTCMonth(0); }
    const shift = (value, offset) => {
      const copy = new Date(value);
      if (scale === 'week') copy.setUTCDate(copy.getUTCDate() + 7 * offset);
      else copy.setUTCMonth(copy.getUTCMonth() + ({ month: 1, quarter: 3, year: 12 })[scale] * offset);
      return copy;
    };
    return [shift(start, current ? 0 : -1), shift(start, current ? 1 : 0)];
  }
  function businessSummary(app, items) {
    const [start, end] = reportingPeriod(app), { scale, current, breakdown } = overviewView(app);
    const inPeriod = date => { const time = Date.parse(date); return time >= +start && time < +end; };
    const live = items.filter(item => !['deleted', 'duplicate', 'merged', 'processing'].includes(item.lane) && inPeriod(item.date));
    const costs = live.filter(item => item.kind === 'cost' && !item.claimId), sales = live.filter(item => item.kind === 'sale');
    const claims = app.data.operations.claims.filter(claim => claim.approval !== 'rejected' && inPeriod(claim.submittedAt || claim.events?.find(event => ['submit', 'request', 'request-approval'].includes(event.action))?.at));
    const groupKey = { Suppliers: 'party', Categories: 'category', Type: 'type' }[breakdown];
    const groups = new Map();
    for (const item of costs) { const key = item[groupKey] || 'Unassigned'; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(item); }
    const figure = (label, records, itemCount, none) => `<section class="ds-figure"><h3>${label}</h3>${itemCount ? `<div class="ds-figure-metrics"><div><small>Total</small><strong>${app.text(currencyTotals(records))}</strong></div><div><small>Items</small><strong>${itemCount}</strong></div></div>` : empty(app, none, 'Nothing recorded for this period.')}${label === 'Costs incurred' && costs.length ? `${tabs(app, 'summary-group', ['Suppliers', 'Categories', 'Type'].map(name => [name, name]), breakdown, 'Break down costs')}<table class="ds-breakdown"><thead><tr><th scope="col">Name</th><th scope="col">Total</th></tr></thead><tbody>${Array.from(groups).sort((a, b) => totalOf(b[1]) - totalOf(a[1])).map(([name, entries]) => row(cells([app.text(name), app.text(currencyTotals(entries))]))).join('')}</tbody></table>` : ''}</section>`;
    const claimItems = claims.flatMap(claim => claim.itemIds.map(model.get).filter(Boolean));
    return `<section class="ds-overview-section"><h2>Business summary</h2><div class="ds-summary"><div class="ds-summary-controls"><p>Summary of documents submitted through Dext</p><span>${dateText(start.toISOString())} – ${dateText(new Date(+end - day).toISOString())}</span><select aria-label="Reporting period" data-change="summary-scale" data-focus="ds-report-scale">${options(app, ['week', 'month', 'quarter', 'year'].map(key => [key, key[0].toUpperCase() + key.slice(1)]), scale)}</select><div class="ds-segments">${tab(app, 'summary-period', 'complete', `Last complete ${scale}`, !current)}${tab(app, 'summary-period', 'current', `Current ${scale}`, current)}</div></div><div class="ds-figures">${figure('Costs incurred', costs, costs.length, 'No costs yet')}${figure('Expense claims submitted', claimItems, claims.length, 'No expense claims')}${figure('Sales recorded', sales, sales.length, 'No sales yet')}</div></div></section>`;
  }
  function recentSubmissions(app, items) {
    const latest = items.filter(item => item.submittedBy === app.data.actor).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt) || b.id.localeCompare(a.id)).slice(0, 5);
    return `<section class="ds-card ds-recent"><header><h2>Recent submissions</h2>${routeLink(app, 'View all', 'history', {}, 'ds-text-button')}</header>${latest.length ? latest.map(item => {
      const status = model.status(item), params = ['processing', 'approvals'].includes(item.lane) ? { queueItem: item.id } : { id: item.id };
      const target = ['processing', 'approvals'].includes(item.lane) ? kindRoute(item.kind) : ['deleted', 'duplicate', 'merged'].includes(item.lane) ? 'history' : 'detail';
      return `<button type="button" class="ds-recent-row" data-route="${target}"${attr(app, 'data-params', JSON.stringify(params))}${attr(app, 'data-focus', `ds-home-${item.id}`)}><span class="ds-doc-token" aria-hidden="true">▤</span><span class="ds-recent-id"><strong>${app.text(item.party || item.filename)}</strong><small>${dateText(item.submittedAt)}</small></span><span>${item.total == null ? '' : app.text(money(item.total, item.currency))}</span><span class="badge ${status === 'Ready' ? 'ready' : ''}">${app.text(status)}</span></button>`;
    }).join('') : empty(app, 'No recent submissions', 'Your submitted Costs and Sales documents will appear here.')}</section>`;
  }
  function discover(app, items) {
    const cards = [
      ['expense-claims', 'Expense claims', 'Group and submit receipts for approval.', 'claims', !app.data.operations.claims.some(claim => claim.owner === app.data.actor && claim.itemIds.length)],
      ['supplier-statements', 'Supplier statements', 'Compare statements with your invoices.', 'supplier', !model.items('statement').some(item => item.reconciled)],
      ['mileage', 'Mileage claims', 'Record business journeys and mileage costs.', 'mileage', !items.some(item => item.mileage || item.mileageTrip)],
      ['vault', 'Vault', 'File policies and records outside the bookkeeping queue.', 'vault', !model.items('vault').some(item => item.submittedBy === app.data.actor)],
      ['intake', 'Mobile app', 'Capture a receipt with the local camera example.', 'mobile', !items.some(item => item.method === 'Via mobile')],
    ].filter(([route, , , , show]) => show && model.can(route));
    const usage = app.data.operations;
    return `<section class="ds-overview-section"><h2>${admin() ? 'Get the most out of Dext' : 'Discover features'}</h2><div class="ds-discover-layout">${admin() ? card(app, 'Usage in this account', `<dl class="ds-usage"><div><dt>Bank statement extractions</dt><dd>${usage.bank.statements.filter(statement => statement.lane === 'processed').length}</dd></div><div><dt>Supplier statements received</dt><dd>${model.items('statement').length}</dd></div><div><dt>Vault files</dt><dd>${model.items('vault').filter(item => item.lane !== 'deleted').length}</dd></div></dl>${businessAdmin() ? routeLink(app, 'View subscription', 'settings', { section: 'subscription' }) : ''}`) : ''}${card(app, admin() ? 'Discover features' : 'Tools to try', `<div class="ds-feature-strip">${cards.map(([route, title, description, icon]) => `<button type="button" class="ds-feature" data-route="${route}"${attr(app, 'data-params', JSON.stringify(route === 'intake' ? { kind: 'cost', channel: 'camera' } : {}))}${attr(app, 'data-focus', `ds-discover-${icon}`)}><span class="ds-feature-art" data-art="${icon}" aria-hidden="true"><i></i><b></b><em></em></span><strong>${title}</strong><small>${description}</small></button>`).join('') || '<p>You’ve tried the available features.</p>'}</div>`)}</div></section>`;
  }
  function pendingPapers(app, items) {
    const groups = new Map();
    for (const item of items) {
      if (!item.duplicateOf || !model.can('duplicate', item)) continue;
      if (!groups.has(item.duplicateOf)) groups.set(item.duplicateOf, [model.get(item.duplicateOf)]);
      groups.get(item.duplicateOf).push(item);
    }
    if (!groups.size) return '';
    const strips = Array.from(groups.values(), group => {
      const [original, candidate] = group;
      const papers = group.map((item, index) => {
        const id = index ? item.id : candidate.id;
        const lines = item.files[0]?.lines ?? item.paper;
        const sample = lines?.length ? `<span class="ds-slip">${app.text(lines.slice(0,7).join('\n'))}</span>` : '';
        return `<button type="button" data-route="duplicate"${attr(app, 'data-params', JSON.stringify({id}))}${attr(app,'data-focus',`review-${item.id}`)}>
          <span>${index ? 'Possible duplicate' : 'Original'}</span>${sample}<span>${app.text(item.filename)}</span></button>`;
      }).join('');
      return `<section class="ds-incoming"><header><h3>${app.text(original.party)}</h3><span>${dateText(original.date)}</span>
        ${routeLink(app,'Review items','duplicate',{id:candidate.id},'button outline',`compare-${original.id}`)}</header>
        <div class="ds-papers"${attr(app,'data-scroll',`papers-${original.id}`)}>${papers}</div></section>`;
    });
    return `<section class="ds-overview-section"><h2>Possible duplicates</h2>${strips.join('')}</section>`;
  }
  function renderOverview(app) {
    const items = model.items().filter(item => ['cost', 'sale'].includes(item.kind));
    const add = routeLink(app, 'Add documents', 'intake', {}, 'button primary');
    const create = `<details class="ds-menu ds-create"><summary class="button outline">Create documents <span aria-hidden="true">▾</span></summary><div class="ds-popup">${model.can('create-claim') ? routeLink(app, 'Expense claim', 'expense-claims', { create: true }, 'ds-menu-item') : ''}${routeLink(app, 'Mileage claim', 'mileage', { create: true }, 'ds-menu-item')}${routeLink(app, 'Sales document', 'intake', { kind: 'sale' }, 'ds-menu-item', 'create-sales')}</div></details>`;
    return `<div class="ds-surface ds-overview">${heading(app, 'Documents', `<div class="ds-actions">${create}${add}</div>`)}
      ${pendingPapers(app, items)}
      <section class="ds-overview-section"><h2>To do</h2>${approvalTasks(app, items)}</section>
      ${admin() ? businessSummary(app, items) : recentSubmissions(app, items)}${discover(app, items)}
      ${routeLink(app, 'Get started', 'checklist', {}, 'button outline')}</div>`;
  }

  const usersView = app => app.view.dextUsers ??= { active: true, query: '', role: '' };
  const userEditable = user => model.can('users') && (businessAdmin() || user.role !== 'business-admin');
  const changeableRole = user => userEditable(user) && !user.owner;
  const changeableStatus = user => changeableRole(user) && user.id !== model.data.actor;
  const roleChoices = () => Object.entries(roles).filter(([role]) => businessAdmin() || role !== 'business-admin');
  const searchBox = (app, action, value, placeholder = 'Search') => `<input type="search" class="ds-search"${attr(app, 'placeholder', placeholder)}${attr(app, 'aria-label', placeholder)}${attr(app, 'value', value)}${attr(app, 'data-input', action)}${attr(app, 'data-focus', `ds-${action}`)}>`;
  const nativeMenu = (app, label, controls, cls = '', props = '') => `<details class="ds-menu ${cls}"><summary class="button subtle" ${props}>${app.text(label)} <span aria-hidden="true">▾</span></summary><div class="ds-popup">${controls}</div></details>`;
  const menuButton = (app, title, action, id) => button(app, title, action, id, 'ds-menu-item');
  function visibleUsers(app) {
    const view = usersView(app), query = view.query.trim().toLowerCase();
    return app.data.users.filter(user => user.active === view.active && (!view.role || user.role === view.role) && (!query || `${user.name} ${user.email}`.toLowerCase().includes(query))).sort((a, b) => a.name.localeCompare(b.name));
  }
  function renderUsers(app) {
    const view = usersView(app), users = visibleUsers(app);
    const rows = users.map(user => {
      const controls = userEditable(user) ? nativeMenu(app, 'Manage', menuButton(app, 'Edit user details', 'user-details', user.id) + (changeableRole(user) ? menuButton(app, 'Edit privileges', 'user-privileges', user.id) : '') + (changeableStatus(user) ? menuButton(app, user.active ? 'Deactivate user' : 'Reactivate user', 'user-toggle', user.id) : ''), '', attr(app, 'data-focus', `ds-user-manage-${user.id}`)) : '<button class="button subtle" disabled title="Only a Business Admin can manage this user">Manage</button>';
      return row(cells([`<strong>${app.text(user.name)}</strong>${user.owner ? ' <small>(Owner)</small>' : ''}`, app.text(user.email), app.text(user.mobileApp || 'Not used'), user.login && user.active ? 'Yes' : 'No', roles[user.role], dateText(user.lastLogin, timestamp), controls]));
    });
    return `<div class="ds-surface">${heading(app, 'Users', button(app, 'Add a user', 'user-add', '', 'outline'))}<div class="ds-toolbar toolbar ds-between"><div class="ds-segments">${tab(app, 'user-tab', 'active', 'Active', view.active)}${tab(app, 'user-tab', 'deactivated', 'Deactivated', !view.active)}</div><div class="ds-actions">${button(app, 'Export to CSV', 'users-export', '', 'subtle', users.length ? '' : 'disabled')}${searchBox(app, 'user-search', view.query, 'Search users')}<select aria-label="Filter by role" data-change="user-filter" data-focus="ds-user-filter">${options(app, [['', 'All roles'], ...Object.entries(roles)], view.role)}</select></div></div>${register(app, 'Users', ['Name', 'Email', 'Mobile app', 'Login access', 'Role', 'Last login', 'Manage'], rows, empty(app, view.active ? 'No matching users' : 'No deactivated users'))}<footer class="ds-count">Showing ${users.length} of ${app.data.users.filter(user => user.active === view.active).length} users</footer></div>`;
  }
  function privilegeFields(app, user) {
    const role = user?.role || 'standard';
    const standard = role === 'standard';
    return `${selectField(app, 'role', 'Role', roleChoices(), role, 'data-change="user-role" data-focus="ds-role"')}<fieldset class="ds-standard-privileges"${standard ? '' : ' hidden'}><legend>Standard user privileges</legend>${check(app, 'accessAll', 'Access all documents', standard && user?.accessAll)}${check(app, 'createClaims', 'Create expense claims', standard && user?.createClaims)}${selectField(app, 'publish', 'Publishing permissions', publishOptions, standard && user?.publish || 'none')}</fieldset><p class="ds-form-note">Admins always have access to all documents, can create expense claims and can publish.</p>`;
  }
  function userDialog(app, action, id) {
    const user = app.data.users.find(entry => entry.id === id);
    if (!model.can('users') || action !== 'user-add' && (!user || !userEditable(user))) return;
    if (action === 'user-toggle') {
      if (!changeableStatus(user)) return;
      dialog(app, user.active ? 'Deactivate user' : 'Reactivate user', form(app, action, `<p>${app.text(user.active ? `${user.name} will no longer have access to this account. Their submissions will remain.` : `${user.name} will return to the Active list with their previous privileges.`)}</p>`, user.active ? 'Deactivate' : 'Reactivate', id, user.active ? 'danger' : 'primary'));
      return;
    }
    if (action === 'user-privileges') {
      if (!changeableRole(user)) return;
      dialog(app, `Edit privileges · ${user.name}`, form(app, action, privilegeFields(app, user), 'Save', id), 'ds-role');
      return;
    }
    const body = inputField(app, 'name', 'Name', user?.name, 'required maxlength="80"') + inputField(app, 'email', 'Email', user?.email, 'type="email" required maxlength="120"') + (user?.owner || user?.id === app.data.actor ? '' : check(app, 'login', 'Login access', user?.login ?? true));
    dialog(app, user ? `Edit user details · ${user.name}` : 'Add a user', form(app, action, body + (user ? '' : `${privilegeFields(app)}<p class="ds-form-note">Creates a local study account. No invitation is sent.</p>`), user ? 'Save' : 'Add user', id), 'ds-form-name');
  }
  function userSubmit(app, el, data) {
    const action = el.dataset.submit, user = app.data.users.find(entry => entry.id === el.dataset.id);
    if (!model.can('users') || action !== 'user-add' && (!user || !userEditable(user))) return failForm(el, 'You cannot manage this user.');
    if (action === 'user-toggle') {
      if (!changeableStatus(user)) return failForm(el, 'You cannot change this account’s status.');
      user.active = !user.active;
      return doneForm(app, user.active ? 'User reactivated.' : 'User deactivated.', 'ds-user-tab-' + (usersView(app).active ? 'active' : 'deactivated'));
    }
    let privileges;
    if (action !== 'user-details') {
      if (user && !changeableRole(user)) return failForm(el, 'You cannot change this user’s privileges.');
      const role = data.get('role'), publishing = data.get('publish');
      if (!roleChoices().some(([value]) => value === role) || !Object.hasOwn(roles, role)) return failForm(el, 'Select an available role.');
      if (user?.id === app.data.actor && role === 'standard') return failForm(el, 'Another admin must change your admin role.');
      if (role === 'standard' && !publishOptions.some(([value]) => value === publishing)) return failForm(el, 'Select publishing permissions.');
      privileges = { role, accessAll: role !== 'standard' || data.has('accessAll'), createClaims: role !== 'standard' || data.has('createClaims'), publish: role === 'standard' ? publishing : 'all' };
    }
    if (action === 'user-privileges') { Object.assign(user, privileges); return doneForm(app, 'Privileges updated.'); }
    const name = data.get('name').trim(), email = data.get('email').trim();
    if (!name || !email) return failForm(el, 'Enter a name and email address.');
    if (app.data.users.some(entry => entry !== user && entry.email.toLowerCase() === email.toLowerCase())) return failForm(el, 'A user already has that email address.');
    const login = user?.owner || user?.id === app.data.actor ? user.login : data.has('login');
    if (user) Object.assign(user, { name, email, login });
    else app.data.users.push({ id: `user-${++app.data.sequence}`, name, email, login, active: true, owner: false, ...privileges });
    if (!user) { usersView(app).active = true; usersView(app).query = ''; usersView(app).role = ''; }
    doneForm(app, user ? 'User details updated.' : 'Local user added.');
  }

  const exportsView = app => app.view.dextExports ??= { kind: 'cost', sort: 'at', order: -1 };
  const exportKeys = [['at', 'Date generated'], ['name', 'Name'], ['format', 'Format'], ['csvFormat', 'CSV format'], ['count', 'Number of items'], ['by', 'Exported by']];
  const exportUnavailable = entry => ['failed', 'expired'].includes(String(entry.status).toLowerCase()) || Boolean(entry.expiresAt && Date.parse(entry.expiresAt) < Date.now());
  function renderExports(app) {
    const view = exportsView(app), selected = exportKinds.find(([key]) => key === (app.params.tab || view.kind)) || exportKinds[0];
    const entries = app.data.exports.filter(entry => entry.kind === selected[0]).sort((a, b) => view.order * (view.sort === 'count' ? a.count - b.count : String(view.sort === 'by' ? a.byName || userName(a.by) : a[view.sort] || '').localeCompare(String(view.sort === 'by' ? b.byName || userName(b.by) : b[view.sort] || ''))));
    const headers = exportKeys.map(([key, label]) => button(app, `${label}${view.sort === key ? view.order < 0 ? ' ↓' : ' ↑' : ''}`, 'export-sort', key, 'ds-text-button'));
    const rows = entries.map(entry => row(cells([dateText(entry.at, timestamp), app.text(entry.name), app.text(entry.format), app.text(entry.csvFormat || '—'), app.text(entry.count), app.text(entry.byName || userName(entry.by)), exportUnavailable(entry) ? `<span class="badge warning">${app.text(String(entry.status).toLowerCase() === 'failed' ? 'Failed' : 'Expired')}</span> ${routeLink(app, 'Export again', selected[2], {}, 'button outline', entry.id)}` : button(app, 'Download', 'export-download', entry.id, 'subtle')])));
    return `<div class="ds-surface">${heading(app, 'Exports')}${tabs(app, 'export-tab', exportKinds, selected[0], 'Export types')}${register(app, 'Exports', [...headers, 'Download'], rows, empty(app, `No ${selected[1].toLowerCase()} exports yet`, 'Files you generate in this workspace appear here.', routeLink(app, `Open ${selected[1]}`, selected[2])))}<footer class="ds-count">Showing ${entries.length} ${entries.length === 1 ? 'export' : 'exports'}</footer></div>`;
  }
  async function download(app, entry) {
    if (!window.DextFiles?.download) { app.notice('The shared file downloader is unavailable.'); return false; }
    try { await window.DextFiles.download(entry); return true; }
    catch (error) { app.notice(error.message || 'Could not prepare this file for download.'); return false; }
  }
  const note = (app, value) => `<p class="ds-form-note">${app.text(value)}</p>`;
  const settingForm = (app, id, content) => `<form class="ds-form ds-inline-form" data-submit="settings-save" data-id="${id}">${content}<p class="ds-error" data-ds-error aria-live="polite"></p><div><button type="submit" class="button outline" data-focus="ds-save-${id}">Save changes</button></div></form>`;
  const stat = (app, enabled, on, off) => `<span class="badge ${enabled ? 'ready' : ''}">${app.text(enabled ? on : off)}</span>`;
  const connectionLine = (app, name, detail, controls, status = '') => `<div class="ds-connection-row"><div><h3>${app.text(name)} ${status}</h3><p>${app.text(detail)}</p></div>${controls ? `<div class="ds-actions">${controls}</div>` : ''}</div>`;
  const logoTypes = ['image/png', 'image/jpeg', 'image/webp'];
  const logoUrl = value => typeof value === 'string' && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : '';
  const pairs = values => values.map(value => [value, value]);
  const numberProps = 'type="number" min="0" max="365" step="1"';
  const eligibleCategories = app => app.data.settings.categories.filter(category => !app.data.settings.archivedCategories.includes(category));
  const vaultState = () => model.data.operations.vault;
  const vaultSync = () => vaultState().sync || {};
  const visibleVehicles = app => (app.data.settings.vehicles || []).filter(vehicle => admin() || vehicle.owner === app.data.actor);
  function vehiclesPanel(app) {
    const rows = visibleVehicles(app).map(vehicle => row(cells([app.text(vehicle.name), app.text(vehicle.owner ? userName(vehicle.owner) : 'Company vehicle'), app.text(money(vehicle.rate, vehicle.currency || 'GBP')) + ' / mile', button(app, 'Edit', 'vehicle-edit', vehicle.id, 'subtle')])));
    return ['vehicles', 'Vehicles', `<div class="ds-actions ds-inset-toolbar">${button(app, 'Add vehicle', 'vehicle-add', '', 'outline')}</div>${register(app, 'Vehicles', ['Vehicle', 'Driver', 'Rate per mile', ''], rows, empty(app, 'No vehicles', 'Add a vehicle to use it when creating a mileage claim.'))}`];
  }
  function settingsPanels(app, page) {
    const s = app.data.settings, e = s.exportOptions || {}, m = s.mileage || {}, p = s.profile || {};
    const f = (id, title, body) => [id, title, settingForm(app, id, body)];
    const c = (name, caption, value) => check(app, name, caption, value);
    const select = (name, caption, values, value) => selectField(app, name, caption, values, value);
    const number = (name, caption, value) => inputField(app, name, caption, value, numberProps);
    const text = (name, caption, value, props = 'maxlength="120"') => inputField(app, name, caption, value, props);
    const categoryChoices = [['', 'No default'], ...pairs(eligibleCategories(app))];
    switch (page) {
      case 'profile': return [
        f('logo', 'Upload your logo', `${logoUrl(p.logoDataUrl) ? `<img class="ds-business-logo"${attr(app, 'src', p.logoDataUrl)} alt="Business logo">${c('removeLogo', 'Remove current logo', false)}` : ''}${fields(app, 'Business logo', `<input name="logo" type="file" accept="${logoTypes.join(',')}" data-focus="ds-business-logo">`, 'PNG, JPG or WebP, up to 200 KB in this study.')}`),
        f('profile', 'Business profile', `${text('name', 'Business name', p.name || 'Foxbridge Studio', 'required maxlength="80"')}${text('industry', 'Industry', p.industry || 'Design services')}<dl class="ds-info"><div><dt>Country of registration</dt><dd>United Kingdom</dd></div><div><dt>Base currency</dt><dd>GBP</dd></div><div><dt>Account language</dt><dd>English (UK)</dd></div></dl>`),
        f('address', 'Registered address', text('line1', 'Address line 1', p.line1) + text('city', 'Town or city', p.city) + text('postcode', 'Postcode', p.postcode)),
      ];
      case 'connections': return connectionPanels(app);
      case 'extraction': return [
        ['email', 'Extract by Email', connectionLine(app, 'Extract by Email', 'Use the sample email attachment without sending mail.', routeLink(app, 'Open email intake', 'intake', { kind: 'cost', channel: 'email' }))],
        f('extraction-options', 'Inbox and item options', c('showReadinessTabs', 'Show To review and Ready tabs in Costs and Sales', s.showReadinessTabs) + c('notesInDetails', 'Show item notes in Details', s.notesInDetails) + c('extractTax', 'Extract tax from new Costs and Sales documents', s.extractTax !== false)),
        f('duplicates', 'Duplicate items', select('duplicateMode', 'When Dext finds a possible duplicate', pairs(['Review', 'Automatic', 'Off']), s.duplicateMode) + note(app, 'Applies to new Costs documents. Existing possible duplicates keep their review state.')),
        f('document-defaults', 'Due dates and payment status', number('dueDaysCost', 'Costs invoice due after (days)', s.dueDaysCost) + number('dueDaysSale', 'Sales invoice due after (days)', s.dueDaysSale) + select('defaultPaidReceipt', 'New receipts', [['', 'Use extracted status'], ['paid', 'Paid'], ['unpaid', 'Not paid']], s.defaultPaidReceipt === true ? 'paid' : s.defaultPaidReceipt === false ? 'unpaid' : '')),
        f('bank-gaps', 'Bank statements', c('notifyBankGaps', 'Show missing statement period notifications', s.notifyBankGaps !== false)),
      ];
      case 'automation': return [
        f('categorisation', 'Categorisation', c('autoCategorise', 'Apply supplier categorisation rules to new Costs documents', s.autoCategorise !== false) + select('defaultCostCategory', 'Default Costs category', categoryChoices, s.defaultCostCategory || '') + note(app, 'Existing item coding is not changed.')),
        f('suggestions', 'Smart Suggestions', c('smartSuggestions', 'Show suggestions on Costs and Sales documents', s.smartSuggestions !== false) + `<div>${routeLink(app, 'Open AI Assist', 'ai-assist')}</div>`),
        f('archive', 'Archive', c('archiveAfterCSV', 'Select Archive by default when exporting CSV', s.archiveAfterCSV) + c('archiveAfterPDF', 'Select Archive by default when exporting PDF', s.archiveAfterPDF) + note(app, 'You can change this for each export.')),
      ];
      case 'approvals': return [
        f('workflow', 'Workflows', c('cost', 'Require approval for Costs', s.approvalRequired.cost) + c('sale', 'Require approval for Sales', s.approvalRequired.sale) + c('claim', 'Require approval for expense claims', s.approvalRequired.claim) + select('approver', 'Default approver', [['', 'Select an approver'], ...activeUsers().map(user => [user.id, user.name])], s.approver || '') + note(app, 'Existing requests keep their assigned approver.')),
        f('reminders', 'Reminders', number('approvalReminderDays', 'Mark pending approvals overdue after (days)', s.approvalReminderDays ?? 0) + note(app, 'Zero disables overdue reminders. Overdue items appear on Overview; no email is sent.')),
      ];
      case 'exports': return [
        f('csv', 'CSV exports', select('csvFormat', 'Default CSV format', pairs(['Default CSV', 'Custom CSV']), e.csvFormat || 'Default CSV')),
        f('custom-csv', 'CSV custom exports', select('customDecimalSeparator', 'Decimal separator', [['.', 'Full stop (.)'], [',', 'Comma (,)']], e.customDecimalSeparator || '.') + select('customDateFormat', 'Date format', pairs(['YYYY-MM-DD', 'DD/MM/YYYY']), e.customDateFormat || 'YYYY-MM-DD') + `<fieldset class="ds-form-checkgrid"><legend>Columns</legend>${csvColumns.map(column => check(app, 'columns', column, (e.customColumns || csvColumns).includes(column), attr(app, 'value', column))).join('')}</fieldset>`),
        f('pdf', 'PDF exports', c('pdfHeaders', 'Include item headers', e.pdfHeaders !== false) + select('pdfOrder', 'Order of items', pairs(['Selection order', 'Oldest first', 'Newest first']), e.pdfOrder || 'Selection order')),
        f('zip', 'ZIP exports', select('zipNaming', 'File naming', pairs(['Original filename', 'Item ID and filename']), e.zipNaming || 'Original filename')),
        f('image-sharing', 'Image sharing', c('shareImages', 'Include shareable images in export preferences', e.shareImages !== false) + note(app, 'This saves the preference only. Live sharing links require a Dext account and are not generated here.')),
      ];
      case 'mileage': return [
        f('mileage-defaults', 'Defaults', select('distanceUnit', 'Distance unit', pairs(['Miles', 'Kilometres']), m.distanceUnit || 'Miles') + select('category', 'Default mileage category', categoryChoices, m.category || '') + select('supplier', 'Default mileage supplier', [['', 'No default'], ...pairs(app.data.operations.parties.suppliers.map(supplier => supplier.name))], m.supplier || '')),
        f('mileage-tax', 'Tax', c('vat', 'Allow VAT on the eligible fuel element', m.vat) + note(app, 'VAT is not calculated from the full reimbursement amount.')), vehiclesPanel(app),
      ];
      case 'vehicles': return [vehiclesPanel(app)];
      case 'lists': return listPanels(app);
      case 'vault': return [f('flagging', 'Flagging files', number('vaultFlagDays', 'Days before due date', s.vaultFlagDays ?? 14) + note(app, 'Files within this window appear in To review. You can also flag a file manually.')), ['vault-sync', 'Vault sync', renderVaultSync(app, false)]];
      case 'accountant': return [['accountant', 'Accountant access', connectionLine(app, 'No accountant is connected', 'Inviting an accountant or changing practice access requires a live Dext account.', '')]];
      case 'subscription': return [
        ['plan', 'Your subscription', `<dl class="ds-info"><div><dt>Plan</dt><dd>Dext Business · United Kingdom</dd></div><div><dt>Billing</dt><dd>Direct subscription · study fixture</dd></div><div><dt>Includes</dt><dd>Costs, Sales, Bank, approvals and base Vault</dd></div></dl>${note(app, 'Payments and Commerce Lite require separate entitlements. No purchase or cancellation is sent.')}`],
        f('ai-entitlement', 'AI Assist', c('aiAssistEnabled', 'Use the licensed Account guidance example', s.aiAssistEnabled) + note(app, 'UK Core guidance stays available for free. This switch changes only the study entitlement; nothing is purchased.')),
      ];
      case 'authentication': return [
        f('two-factor', 'Two-factor authentication', c('enforceTwoFactor', 'Require two-factor authentication for account users', s.authentication?.enforceTwoFactor) + note(app, 'This saves a policy example. Local account switching does not authenticate or challenge users.')),
        ['sso', 'Single sign-on', connectionLine(app, 'Single sign-on is not configured', 'An identity provider and a live Dext account are required to configure SSO.', '')],
      ];
    }
  }
  function connectionPanels(app) {
    const { connected, provider, organisation } = app.data.connection;
    const backup = app.data.settings.connections?.account?.backup;
    const panels = [];
    if (admin()) {
      panels.push(['accounting', 'Accounting software', connectionLine(app, connected ? `${provider} · ${organisation}` : 'Connect and manage software for bookkeeping',
        connected ? 'Publish to the sample organisation and use its synced accounting lists.' : 'Connect Xero to publish transactions. Until then, use Move to Ready and export from Costs or Sales.',
        button(app, connected ? 'Disconnect' : 'Connect', 'account-connection', '', connected ? 'danger' : 'outline'), stat(app, connected, 'Connected', 'Not connected'))]);
      panels.push(['backup', 'Back up', connectionLine(app, 'Cloud backup', backup ? `${backup} fixture. No copies are sent to a cloud account.` : 'Connect a fixture provider for Costs and Sales paperwork.', button(app, backup ? 'Disconnect' : 'Connect', 'secondary-connection', 'backup', 'outline'))]);
    }
    const count = fetchConnections().filter(connection => connection.connected).length;
    panels.push(['cost-connections', 'Cost connections', connectionLine(app, 'Invoice Fetch',
      count ? `${count} connected supplier ${count === 1 ? 'portal' : 'portals'}. Fetched invoices appear in Costs.` : 'Automatically collect bills and invoices from supplier portals into Costs.',
      routeLink(app, count ? 'Manage' : 'Connect', 'settings', { section: 'connections', tab: 'fetch' }, 'button outline', 'fetch'))]);
    panels.push(['sales-connections', 'Sales connections (Commerce Lite)', connectionLine(app, 'Collect online sales', 'Commerce Lite is a separate add-on. It is not included in this local Business plan.', '', '<span class="badge">Add-on required</span>')]);
    return panels;
  }
  function listPanels(app) {
    const s = app.data.settings;
    const groups = (s.visibilityGroups || []).map(group => row(cells([app.text(group.name), app.text(group.userIds.map(userName).join(', ') || '—'), app.text(group.hidden.length), button(app, 'Edit', 'visibility-edit', group.id, 'subtle')])));
    const categories = eligibleCategories(app).map(label => row(cells([app.text(label), app.data.connection.connected ? app.text(app.data.connection.provider) : 'Local list', check(app, 'visibility', s.listVisibility[label] !== false ? 'Visible' : 'Hidden', s.listVisibility[label] !== false, `data-change="list-visibility"${attr(app, 'data-id', label)}${attr(app, 'data-focus', `ds-visible-${label}`)}${attr(app, 'aria-label', `Show ${label}`)}`)])));
    return [
      ['list-visibility', 'List visibility', `<div class="ds-inset-toolbar ds-between"><p>Restrict available choices without removing existing coding.</p>${button(app, 'Create group', 'visibility-add', '', 'outline')}</div>${register(app, 'List visibility groups', ['Group', 'Users', 'Hidden categories', ''], groups, empty(app, 'No visibility groups'))}`],
      ['categories', 'Categories', register(app, 'Categories', ['Category', 'Source', 'New item selection'], categories, empty(app, 'No categories'))],
      ['tax-rates', 'Tax rates', `<ul class="ds-list">${s.taxRates.map(rate => `<li>${app.text(rate)}</li>`).join('')}</ul>${note(app, app.data.connection.connected ? `Synced from ${app.data.connection.provider}. Edit tax rates in your accounting software.` : 'The last known rates remain visible after disconnecting.')}`],
      ['products-services', 'Products and services', connectionLine(app, 'Products and services', 'Manage products and services available when coding documents.', routeLink(app, 'Open products and services', 'products-services', { scope: 'lists' }))],
      vehiclesPanel(app),
    ];
  }
  const visitedSettingFrames = new WeakSet();
  function renderSettings(app) {
    if (settingsPage(app) === 'connections' && app.params.tab === 'fetch') return renderFetch(app);
    const page = settingsPage(app), panels = settingsPanels(app, page), params = app.params;
    const label = sections(app).find(section => section?.selected)?.label || 'Business settings';
    const requested = params.tab === 'visibility' ? 'list-visibility' : params.tab;
    const active = (app.view.dextSettingsJump ??= {});
    if (!visitedSettingFrames.has(params)) {
      visitedSettingFrames.add(params);
      if (panels.some(([id]) => id === requested)) {
        active[page] = requested;
        queueMicrotask(() => {
          if (app.route === 'settings' && app.params === params) document.getElementById(`ds-section-${requested}`)?.scrollIntoView({ block: 'start' });
        });
      }
    }
    const selected = active[page] || panels[0][0];
    const jump = panels.length > 1 ? `<nav class="ds-settings-index" aria-label="${app.text(label)} sections">${panels.map(([id, name]) => button(app, name, 'settings-jump', id, 'ds-text-button', id === selected ? 'aria-current="location"' : '')).join('')}</nav>` : '';
    return `<div class="ds-surface ds-setting-page">${heading(app, label)}<div class="ds-settings-columns${jump ? '' : ' ds-no-index'}">${jump}<div class="ds-settings-panels">${panels.map(([id, title, contents]) => card(app, title, contents, id)).join('')}</div></div></div>`;
  }
  async function saveSettings(app, el, data) {
    const s = app.data.settings, id = el.dataset.id, str = name => String(data.get(name) || '').trim();
    if (!(['ai-entitlement', 'two-factor'].includes(id) ? businessAdmin() : admin())) return failForm(el, 'You cannot change this setting.');
    const assign = (target, keys) => keys.forEach(key => { target[key] = str(key); });
    const toggles = (target, keys) => keys.forEach(key => { target[key] = data.has(key); });
    switch (id) {
      case 'logo': {
        const logo = data.get('logo'), user = app.data.actor;
        if (logo.size && data.has('removeLogo')) return failForm(el, 'Choose either a replacement image or Remove current logo.');
        if (!logo.size && !data.has('removeLogo')) return failForm(el, 'Choose an image or remove the current logo.');
        let url = '';
        if (logo.size) {
          if (!logoTypes.includes(logo.type) || logo.size > 200000) return failForm(el, 'Choose a PNG, JPG or WebP no larger than 200 KB.');
          try { url = await window.DextFiles.originalData(await logo.arrayBuffer(), logo.type); }
          catch { return failForm(el, 'Could not read the selected image.'); }
          if (app.data.actor !== user || !admin()) return;
        }
        (s.profile ??= {}).logoDataUrl = url;
        break;
      }
      case 'profile': if (!str('name')) return failForm(el, 'Enter a business name.'); assign(s.profile ??= {}, ['name', 'industry']); break;
      case 'address': assign(s.profile ??= {}, ['line1', 'city', 'postcode']); break;
      case 'extraction-options': toggles(s, ['showReadinessTabs', 'notesInDetails', 'extractTax']); break;
      case 'duplicates': s.duplicateMode = str('duplicateMode'); break;
      case 'document-defaults':
        for (const key of ['dueDaysCost', 'dueDaysSale']) s[key] = str(key) === '' ? null : Number(str(key));
        s.defaultPaidReceipt = str('defaultPaidReceipt') ? str('defaultPaidReceipt') === 'paid' : null;
        break;
      case 'bank-gaps': toggles(s, ['notifyBankGaps']); break;
      case 'categorisation': toggles(s, ['autoCategorise']); assign(s, ['defaultCostCategory']); break;
      case 'suggestions': toggles(s, ['smartSuggestions']); break;
      case 'archive': toggles(s, ['archiveAfterCSV', 'archiveAfterPDF']); break;
      case 'workflow':
        if (['cost', 'sale', 'claim'].some(key => data.has(key)) && !activeUsers().some(user => user.id === str('approver'))) return failForm(el, 'Choose an active approver.');
        toggles(s.approvalRequired, ['cost', 'sale', 'claim']); assign(s, ['approver']); break;
      case 'reminders': s.approvalReminderDays = Number(str('approvalReminderDays')); break;
      case 'csv': assign(s.exportOptions ??= {}, ['csvFormat']); break;
      case 'custom-csv': {
        const columns = csvColumns.filter(column => data.getAll('columns').includes(column));
        if (!columns.length) return failForm(el, 'Include at least one column.');
        (s.exportOptions ??= {}).customColumns = columns;
        assign(s.exportOptions, ['customDecimalSeparator', 'customDateFormat']); break;
      }
      case 'pdf': toggles(s.exportOptions ??= {}, ['pdfHeaders']); assign(s.exportOptions, ['pdfOrder']); break;
      case 'zip': assign(s.exportOptions ??= {}, ['zipNaming']); break;
      case 'image-sharing': toggles(s.exportOptions ??= {}, ['shareImages']); break;
      case 'mileage-defaults': assign(s.mileage ??= {}, ['distanceUnit', 'category', 'supplier']); break;
      case 'mileage-tax': toggles(s.mileage ??= {}, ['vat']); break;
      case 'flagging': s.vaultFlagDays = str('vaultFlagDays') === '' ? 14 : Number(str('vaultFlagDays')); break;
      case 'ai-entitlement': toggles(s, ['aiAssistEnabled']); break;
      case 'two-factor': toggles(s.authentication ??= {}, ['enforceTwoFactor']); break;
      default: return;
    }
    save(app, 'Settings saved.', `ds-save-${id}`);
  }
  function connectionDialog(app, kind) {
    const account = app.data.connection;
    if (kind === 'account') {
      if (!admin()) return;
      dialog(app, account.connected ? `Disconnect ${account.provider}` : 'Connect accounting software', form(app, 'account-connection', account.connected
        ? `<p>Disconnect ${app.text(account.provider)} from ${app.text(account.organisation)}? Publishing will stop. Existing documents, downloads and Xero transactions will remain.</p>`
        : `<p>Connect the ${app.text(account.provider)} sample organisation, ${app.text(account.organisation)}. This restores fixture publishing without contacting Xero or requesting credentials.</p>`, account.connected ? 'Disconnect' : 'Connect', '', account.connected ? 'danger' : 'primary'), 'ds-confirm');
      return;
    }
    if (kind !== 'backup' || !admin()) return;
    const value = app.data.settings.connections?.account?.backup;
    dialog(app, value ? `Disconnect ${value}` : 'Connect cloud backup', form(app, 'secondary-connection', value
      ? `<p>${app.text(value)} will be disconnected from this study. Existing documents remain in the workspace.</p>`
      : `${selectField(app, 'provider', 'Fixture provider', pairs(['Dropbox', 'Google Drive', 'Microsoft OneDrive']), 'Dropbox')}${note(app, 'No provider is contacted and no files are transferred.')}`, value ? 'Disconnect' : 'Connect', kind, value ? 'danger' : 'primary'));
  }
  function connectionSubmit(app, el, data) {
    if (!model.can('settings')) return;
    if (el.dataset.submit === 'account-connection') {
      if (!admin()) return failForm(el, 'Only admins can change the accounting connection.');
      const connection = app.data.connection;
      connection.connected = !connection.connected;
      return doneForm(app, `${connection.provider} ${connection.connected ? 'connected' : 'disconnected'}.`);
    }
    if (el.dataset.id !== 'backup' || !admin()) return failForm(el, 'You cannot manage this connection.');
    const state = ((app.data.settings.connections ??= {}).account ??= {});
    const provider = data.get('provider');
    if (state.backup) { const name = state.backup; delete state.backup; return doneForm(app, `${name} disconnected.`); }
    if (!['Dropbox', 'Google Drive', 'Microsoft OneDrive'].includes(provider)) return failForm(el, 'Choose a provider.');
    state.backup = provider;
    doneForm(app, `${provider} fixture connected.`);
  }

  const fetchParams = { section: 'connections', tab: 'fetch' };
  const onFetchPage = app => app.route === 'settings' && app.params.section === 'connections' && app.params.tab === 'fetch';
  const portals = [
    { id: 'northwind-gb', name: 'Northwind Stationery', region: 'United Kingdom', account: 'Business', code: 'NW', service: 'Office supplies', currency: 'GBP', vat: 20 },
    { id: 'northwind-ie', name: 'Northwind Stationery', region: 'Ireland', account: 'Business', code: 'NWI', service: 'Office supplies', currency: 'EUR', vat: 23 },
    { id: 'northwind-us', name: 'Northwind Stationery', region: 'United States', account: 'Business', code: 'NWU', service: 'Office supplies', currency: 'USD', vat: 0 },
    { id: 'bramble-gb', name: 'Bramble Office', region: 'United Kingdom', account: 'Business', code: 'BO', service: 'Studio supplies', currency: 'GBP', vat: 20 },
    { id: 'parkway-gb', name: 'Parkway Travel', region: 'United Kingdom', account: 'Business', code: 'PT', service: 'Travel account charges', currency: 'GBP', vat: 0 },
    { id: 'parkway-personal-gb', name: 'Parkway Travel', region: 'United Kingdom', account: 'Personal', code: 'PTP', service: 'Ticket purchases', currency: 'GBP', vat: 0 },
  ];
  const fetchRegions = [...new Set(portals.map(portal => portal.region))];
  const portalById = id => portals.find(portal => portal.id === id);
  const fetchConnections = () => (model.data.settings.fetchConnections || []).filter(connection => admin() || connection.owner === model.data.actor);
  const fetchConnection = id => fetchConnections().find(connection => connection.id === id);
  const fetchMembers = () => activeUsers().filter(user => admin() || user.id === model.data.actor);
  const fetchMember = id => fetchMembers().some(user => user.id === id);
  const validFetchOwner = connection => activeUsers().some(user => user.id === connection.owner);
  const fetchView = app => app.view.dextFetch ??= { filter: 'all', region: 'United Kingdom', query: '' };
  const busyFetch = new Set();
  const isoDay = time => new Date(time).toISOString().slice(0, 10);
  const sampleFetchDay = () => model.data.settings.fetchFixtureDay || isoDay(Date.now());
  const sampleDate = (anchor, offset) => isoDay(Date.parse(anchor) + offset * day);
  const sampleInvoices = [
    { offset: -27, number: '101', net: 2400 },
    { offset: -13, number: '102', net: 4850 },
    { offset: -6, number: '103', net: 6200 },
    { offset: 0, number: '104', net: 1790 },
  ];
  const portalCaption = portal => `${portal.region} · ${portal.account}`;
  const fetchCount = connection => connection.history.reduce((count, entry) => count + entry.added.length, 0);
  const lastFetch = connection => connection.history[0];
  const attentionFetch = connection => connection.connected && (!validFetchOwner(connection) || Boolean(lastFetch(connection)?.errors.length));

  function renderFetch(app) {
    const { filter } = fetchView(app), connections = fetchConnections(), attention = connections.filter(attentionFetch);
    const selected = app.params.connection && fetchConnection(app.params.connection);
    if (app.params.connection) {
      const back = routeLink(app, 'Back to Invoice Fetch', 'settings', fetchParams);
      return `<div class="ds-surface">${selected ? renderFetchHistory(app, selected, back) : `${heading(app, 'Invoice Fetch', back)}${empty(app, 'Connection not available')}`}</div>`;
    }
    scheduleFetchCheck(app, connections);
    const rows = (filter === 'attention' ? attention : connections).map(connection => {
      const portal = portalById(connection.portal), busy = busyFetch.has(connection.id), last = lastFetch(connection);
      const lastCollected = connection.history.find(entry => entry.added.length);
      const needsOwner = !validFetchOwner(connection), status = !connection.connected ? 'Disconnected' : busy ? 'Fetching' : needsOwner ? 'Document owner inactive' : last?.errors.length ? 'Needs attention' : 'Connected';
      const controls = menuButton(app, 'View fetch history', 'fetch-history', connection.id) + (connection.connected && !busy
        ? menuButton(app, 'Edit connection', 'fetch-edit', connection.id) + menuButton(app, 'Disconnect', 'fetch-disconnect', connection.id)
        : !connection.connected ? menuButton(app, 'Reconnect', 'fetch-edit', connection.id) : '');
      const notification = `<select data-change="fetch-notify"${attr(app, 'data-id', connection.id)}${attr(app, 'data-focus', `ds-fetch-notify-${connection.id}`)}${attr(app, 'aria-label', `Notification recipient for ${portal.name} ${portal.region}`)}${busy || !connection.connected ? ' disabled' : ''}>${options(app, [[connection.notify, userName(connection.notify)], ...fetchMembers().filter(user => user.id !== connection.notify).map(user => [user.id, user.name])], connection.notify)}</select>`;
      return row(cells([
        `<strong>${app.text(portal.name)}</strong><small class="ds-fetch-meta">${app.text(portalCaption(portal))}</small>`,
        `${app.text(userName(connection.owner))}<small class="ds-fetch-meta">Since ${dateText(connection.since)}</small>`,
        `<span class="badge ${attentionFetch(connection) ? 'review' : connection.connected && !busy ? 'ready' : ''}">${status}</span>`,
        String(fetchCount(connection)),
        `${dateText(lastCollected?.at, timestamp)}${last && last !== lastCollected ? `<small class="ds-fetch-meta">Last check: ${dateText(last.at, timestamp)}</small>` : ''}${connection.connected && !needsOwner ? `<small class="ds-fetch-meta">Next check: ${dateText(connection.nextAt)}</small>` : ''}`,
        app.text(userName(connection.createdBy)), notification,
        `<div class="ds-actions">${connection.connected ? button(app, 'Fetch sample invoices', 'fetch-run', connection.id, 'outline', busy || needsOwner ? 'disabled' : '') : ''}${nativeMenu(app, 'Manage', controls, '', attr(app, 'data-focus', `ds-fetch-manage-${connection.id}`))}</div>`,
      ]));
    });
    return `<div class="ds-surface ds-fetch">${heading(app, 'Invoice Fetch', routeLink(app, 'Back to Connections', 'settings', { section: 'connections', tab: 'cost-connections' }))}<div class="ds-description"><p>Invoice Fetch collects supplier invoices into Costs. This study uses sample portals only: no website is contacted, no credentials are requested, and no emails are sent.</p><p>The first sample check is due after two days; later checks are weekly. Due checks run while this list is open, including when you return. You can fetch immediately.</p></div><div class="toolbar ds-between"><div class="ds-segments">${tab(app, 'fetch-filter', 'all', 'All', filter === 'all')}${tab(app, 'fetch-filter', 'attention', `Needing attention (${attention.length})`, filter === 'attention')}</div>${button(app, 'Add connection', 'fetch-catalog', '', 'outline')}</div>${register(app, 'Invoice Fetch', ['Supplier', 'Document owner', 'Status', 'Documents', 'Last fetched', 'Created by', 'Notification sent to', 'Actions'], rows, empty(app, filter === 'attention' ? 'No connections need attention' : 'No supplier portals connected', filter === 'attention' ? '' : 'Add a connection to choose a supplier portal and start date.'))}</div>`;
  }
  function renderFetchHistory(app, connection, back) {
    const portal = portalById(connection.portal);
    const rows = connection.history.map(entry => row(cells([
      dateText(entry.at, timestamp), entry.mode,
      `${entry.eligible} available · ${entry.added.length} submitted · ${entry.skipped} already collected`,
      `<div class="ds-fetch-items">${entry.added.map(id => {
        const item = model.get(id);
        return item && model.visible(item) && !['deleted', 'duplicate', 'merged'].includes(item.lane) ? routeLink(app, item.filename, 'costs', { queueItem: id }, 'ds-text-button', `${entry.at}-${id}`) : '';
      }).join('') || '—'}</div>${entry.errors.map(error => `<p class="ds-error">${app.text(error)}</p>`).join('')}`,
    ])));
    return `${heading(app, `Fetch history · ${portal.name}`, back)}<div class="ds-description"><p>${app.text(portalCaption(portal))} · ${app.text(userName(connection.owner))} · Since ${dateText(connection.since)}</p></div>${register(app, 'Fetch history', ['Checked at', 'Check', 'Result', 'Submission and errors'], rows, empty(app, 'No checks yet', 'Fetch sample invoices or wait until the next scheduled check.'))}`;
  }
  function portalResults(app, selected) {
    const { region, query } = fetchView(app), search = query.trim().toLowerCase();
    const matches = portals.filter(portal => (!region || portal.region === region) && `${portal.name} ${portal.region} ${portal.account}`.toLowerCase().includes(search));
    return matches.length ? matches.map(portal => `<div class="ds-portal"><div><strong>${app.text(portal.name)}</strong><small>${app.text(portalCaption(portal))}</small></div>${button(app, 'Connect', 'fetch-choose', portal.id, 'outline', attr(app, 'aria-label', `Connect to ${portal.name}, ${portalCaption(portal)}`) + (portal.id === selected ? ' aria-current="true"' : ''))}</div>`).join('')
      : empty(app, 'No supplier portals found', 'Try a different name or region, or use Extract by Email.', routeLink(app, 'Open email intake', 'intake', { kind: 'cost', channel: 'email' }));
  }
  function fetchCatalog(app, selected = '') {
    const { region, query } = fetchView(app);
    dialog(app, 'Connect to a supplier', `<div class="ds-form ds-fetch-catalog">${note(app, 'Choose the portal for the right country and account type. The suppliers below are local fixtures.')}<div class="ds-fetch-catalog-controls">${searchBox(app, 'fetch-search', query, 'Search suppliers')}${selectField(app, 'region', 'Region', [['', 'All regions'], ...pairs(fetchRegions)], region, 'data-change="fetch-region" data-focus="ds-fetch-region"')}</div><div class="ds-portal-results" data-ds-portal-results aria-live="polite">${portalResults(app, selected)}</div><div class="dialog-actions"><button type="button" class="button" data-close>Cancel</button></div></div>`, selected ? `ds-fetch-choose-${selected}` : 'ds-fetch-search');
  }
  function updatePortalResults(app, el) {
    el.closest('.ds-fetch-catalog').querySelector('[data-ds-portal-results]').innerHTML = portalResults(app);
  }
  function fetchConfig(app, portal, connection) {
    const anchor = sampleFetchDay(), since = connection?.since || sampleDate(anchor, -30);
    const owners = fetchMembers().map(user => [user.id, user.name]);
    const owner = connection && fetchMember(connection.owner) ? connection.owner : app.data.actor;
    const controls = `<p><strong>${app.text(portal.name)}</strong> · ${app.text(portalCaption(portal))}</p>${selectField(app, 'owner', 'Document owner', owners, owner, 'data-focus="ds-fetch-owner"')}${inputField(app, 'since', 'Load transactions since', since, 'type="date" required')}${note(app, `The sample portal has invoices dated ${dateText(sampleDate(anchor, sampleInvoices[0].offset))} to ${dateText(anchor)}. Invoices on or after the date you choose are eligible.`)}${note(app, 'No supplier login, password or external connection is needed.')}${connection ? '' : button(app, 'Choose another supplier', 'fetch-catalog', portal.id, 'subtle')}`;
    const label = connection?.connected ? 'Save changes' : connection ? 'Reconnect' : 'Connect';
    dialog(app, label === 'Save changes' ? 'Edit Fetch connection' : 'Connect to supplier portal', form(app, 'fetch-save', controls, label, connection?.id || portal.id), 'ds-fetch-owner');
  }
  function saveFetch(app, el, data) {
    const key = el.dataset.id, existing = fetchConnection(key), portal = portalById(existing?.portal || key);
    if (!portal || existing && busyFetch.has(existing.id)) return failForm(el, 'This connection is not available to change.');
    const owner = data.get('owner'), since = data.get('since');
    if (!fetchMember(owner) || !/^\d{4}-\d{2}-\d{2}$/.test(since) || !Number.isFinite(Date.parse(since))) return failForm(el, 'Choose an active document owner and a valid start date.');
    const all = app.data.settings.fetchConnections ??= [];
    if (all.some(other => other !== existing && other.connected && other.portal === portal.id && other.owner === owner)) return failForm(el, 'This portal is already connected for this document owner.');
    const now = Date.now();
    const wasConnected = existing?.connected;
    const connection = existing || { id: `fetch-${++app.data.sequence}`, portal: portal.id, createdBy: app.data.actor, notify: app.data.actor, history: [] };
    app.data.settings.fetchFixtureDay ??= isoDay(now);
    Object.assign(connection, { owner, since, connected: true, nextAt: wasConnected ? connection.nextAt : new Date(now + 2 * day).toISOString() });
    if (!existing) all.push(connection);
    fetchView(app).filter = 'all';
    doneForm(app, wasConnected ? 'Fetch connection updated.' : 'Sample portal connected. Use Fetch sample invoices to run the first check now.', `ds-fetch-run-${connection.id}`);
  }
  function disconnectFetch(app, connection) {
    if (!connection?.connected || busyFetch.has(connection.id)) return;
    const portal = portalById(connection.portal);
    dialog(app, 'Disconnect Fetch', form(app, 'fetch-disconnect', `<p>Disconnect ${app.text(portal.name)} (${app.text(portalCaption(portal))})? Future checks stop. Previously collected invoices and fetch history are kept.</p>`, 'Disconnect', connection.id, 'danger'));
  }

  async function fetchInvoice(portal, invoice, date, fingerprint) {
    const tax = Math.round(invoice.net * portal.vat / 100), total = (invoice.net + tax) / 100;
    const reference = `FETCH-${portal.code}-${invoice.number}`, filename = `${reference}.pdf`;
    const paper = [portal.name.toUpperCase(), `${portal.region} / ${portal.account} portal`, `Invoice ${reference}`, `Invoice date: ${date}`, portal.service,
      `Net: ${money(invoice.net / 100, portal.currency)}`, `VAT (${portal.vat}%): ${money(tax / 100, portal.currency)}`, `Total due: ${money(total, portal.currency)}`];
    const pdf = await window.DextFiles.generate({ format: 'PDF', documents: [{ id: reference, filename, files: [{ name: filename, lines: paper }] }] });
    const dataUrl = await window.DextFiles.originalData(await pdf.arrayBuffer(), pdf.type);
    return {
      filename, paper, files: [{ name: filename, mime: pdf.type, lines: paper, dataUrl, fingerprint }],
      extraction: { party: portal.name, type: 'Invoice', reference, date, total, tax: tax / 100, rate: portal.vat === 20 ? '20% VAT' : portal.vat === 0 ? 'Zero rated' : '', currency: portal.currency, description: portal.service },
    };
  }
  const fetchFingerprint = (portal, invoice) => `fetch-fixture:${portal.id}:${invoice.number}`;
  const previouslyCollected = fingerprint => model.data.items.some(item => item.fingerprints?.includes(fingerprint));
  async function runFetch(app, connection, mode = 'Manual') {
    if (!connection?.connected || !validFetchOwner(connection) || busyFetch.has(connection.id)) return;
    const portal = portalById(connection.portal), actorId = app.data.actor, owner = connection.owner;
    const authorized = () => app.data.actor === actorId && fetchConnection(connection.id) === connection && connection.connected && connection.owner === owner && validFetchOwner(connection);
    const entry = { at: new Date().toISOString(), mode, eligible: 0, added: [], skipped: 0, errors: [] };
    busyFetch.add(connection.id);
    if (onFetchPage(app)) app.draw();
    try {
      for (const invoice of sampleInvoices) {
        if (!authorized()) break;
        const date = sampleDate(sampleFetchDay(), invoice.offset);
        if (date < connection.since) continue;
        entry.eligible++;
        const fingerprint = fetchFingerprint(portal, invoice);
        if (previouslyCollected(fingerprint)) { entry.skipped++; continue; }
        let source;
        try { source = await fetchInvoice(portal, invoice, date, fingerprint); }
        catch { entry.errors.push(`${portal.code}-${invoice.number}: Could not prepare the original sample PDF.`); continue; }
        if (!authorized()) break;
        if (previouslyCollected(fingerprint)) { entry.skipped++; continue; }
        const outcome = model.add({ ...source, kind: 'cost', method: 'Via Fetch', owner });
        if (outcome.ok) entry.added.push(outcome.item.id);
        else entry.errors.push(`${source.filename}: ${outcome.message}`);
      }
      if (authorized()) {
        connection.nextAt = new Date(Date.now() + 7 * day).toISOString();
        connection.history.unshift(entry);
        model.save();
        const detail = `${entry.added.length} sent to Costs · Processing, ${entry.skipped} already collected${entry.errors.length ? `, ${entry.errors.length} failed` : ''}.`;
        app.notice(entry.eligible ? `Fetch complete: ${detail}` : 'No sample invoices match the start date.');
      } else if (entry.added.length) {
        connection.history.unshift({ ...entry, errors: [...entry.errors, 'Check interrupted. Successfully submitted invoices were kept.'] });
        model.save();
      }
    } finally {
      busyFetch.delete(connection.id);
      if (onFetchPage(app)) app.draw(authorized() ? `ds-fetch-run-${connection.id}` : undefined);
    }
  }
  let fetchTimer;
  function scheduleFetchCheck(app, connections) {
    clearTimeout(fetchTimer);
    const next = connections.reduce((due, connection) => connection.connected && !busyFetch.has(connection.id) && validFetchOwner(connection) ? Math.min(due, Date.parse(connection.nextAt)) : due, Infinity);
    if (Number.isFinite(next)) fetchTimer = setTimeout(() => {
      if (!onFetchPage(app) || app.params.connection) return;
      for (const connection of fetchConnections()) if (Date.parse(connection.nextAt) <= Date.now()) void runFetch(app, connection, 'Scheduled');
    }, Math.max(0, Math.min(next - Date.now(), 2147483647)));
  }
  function vehicleDialog(app, id = '') {
    const vehicle = visibleVehicles(app).find(entry => entry.id === id);
    if (!model.can('settings') || id && !vehicle) return;
    const body = `<p>Set the rate used for new mileage claims. Existing trips are not changed.</p>${inputField(app, 'name', 'Vehicle name', vehicle?.name, 'required maxlength="80"')}${inputField(app, 'rate', 'GBP per mile', vehicle?.rate ?? 0.45, 'type="number" min="0" max="10" step=".001" required')}${admin() ? selectField(app, 'owner', 'Driver', [['', 'Company vehicle'], ...activeUsers().map(user => [user.id, user.name])], vehicle ? vehicle.owner || '' : app.data.actor) : ''}`;
    dialog(app, vehicle ? 'Edit vehicle' : 'Add vehicle', form(app, 'vehicle-save', body, vehicle ? 'Save' : 'Add vehicle', id), 'ds-form-name');
  }
  function vehicleSubmit(app, el, data) {
    if (!model.can('settings')) return;
    const id = el.dataset.id, vehicle = visibleVehicles(app).find(entry => entry.id === id);
    if (id && !vehicle) return failForm(el, 'You cannot edit this vehicle.');
    const name = data.get('name').trim(), rate = Number(data.get('rate'));
    const owner = admin() ? data.get('owner') || null : app.data.actor;
    if (!name || !Number.isFinite(rate) || rate < 0 || rate > 10 || (owner && owner !== vehicle?.owner && !activeUsers().some(user => user.id === owner))) return failForm(el, 'Enter a name, valid rate and an available driver.');
    if (vehicle) Object.assign(vehicle, { name, rate, owner });
    else (app.data.settings.vehicles ??= []).push({ id: `vehicle-${++app.data.sequence}`, name, owner, rate, currency: 'GBP' });
    doneForm(app, vehicle ? 'Vehicle updated.' : 'Vehicle added.');
  }
  function visibilityDialog(app, id = '') {
    if (!admin()) return;
    const group = app.data.settings.visibilityGroups?.find(entry => entry.id === id);
    if (id && !group) return;
    const checks = (name, label, rows, checked) => `<fieldset class="ds-form-checkgrid"><legend>${label}</legend>${rows.map(([value, text]) => check(app, name, text, checked.includes(value), attr(app, 'value', value))).join('')}</fieldset>`;
    dialog(app, group ? 'Edit visibility group' : 'Create visibility group', form(app, 'visibility-save', `${inputField(app, 'name', 'Group name', group?.name, 'required maxlength="80"')}${checks('users', 'Users', activeUsers().map(user => [user.id, user.name]), group?.userIds || [])}${checks('hidden', 'Hide these categories for group members', pairs(eligibleCategories(app)), group?.hidden || [])}${note(app, 'Assigning a member replaces their previous list visibility group.')}`, 'Save group', id), 'ds-form-name');
  }
  function visibilitySubmit(app, el, data) {
    if (!admin()) return failForm(el, 'You cannot manage list visibility.');
    const all = app.data.settings.visibilityGroups ??= [], id = el.dataset.id, existing = all.find(group => group.id === id);
    if (id && !existing) return failForm(el, 'This group no longer exists.');
    const name = data.get('name').trim();
    if (!name || all.some(group => group !== existing && group.name.toLowerCase() === name.toLowerCase())) return failForm(el, 'Enter a unique group name.');
    const userIds = data.getAll('users').filter(id => activeUsers().some(user => user.id === id));
    const hidden = data.getAll('hidden').filter(label => eligibleCategories(app).includes(label));
    for (const group of all) if (group !== existing) group.userIds = group.userIds.filter(id => !userIds.includes(id));
    if (existing) Object.assign(existing, { name, userIds, hidden });
    else all.push({ id: `group-${++app.data.sequence}`, name, userIds, hidden });
    doneForm(app, 'List visibility saved.');
  }

  const vaultView = app => app.view.dextVault ??= { tab: 'folders', folder: '', query: '', tag: '', grid: false, selected: [] };
  const folders = () => vaultState().folders;
  const tags = () => vaultState().tags;
  const folder = id => folders().find(entry => entry.id === id);
  const vaultItems = () => model.items('vault').filter(item => !['deleted', 'duplicate', 'merged'].includes(item.lane));
  const vaultItem = id => vaultItems().find(item => item.id === id);
  function folderPath(id) {
    const path = [];
    for (let parent = folder(id); parent && !path.includes(parent); parent = folder(parent.parent)) path.unshift(parent);
    return path;
  }
  const folderLabel = id => folderPath(id).map(entry => entry.name).join(' / ') || 'Vault';
  const folderOptions = () => [['', 'Vault (root)'], ...folders().map(entry => [entry.id, folderLabel(entry.id)])];
  const selectedVault = (app, visible = vaultItems()) => visible.filter(item => vaultView(app).selected.includes(item.id));
  const vaultNeedsReview = (app, item) => {
    if (item.flagged) return true;
    const now = Date.now(), date = Date.parse(item.due);
    return date >= now - 30 * day && date <= now + (app.data.settings.vaultFlagDays ?? 14) * day;
  };
  const tagNames = item => tags().filter(tag => item.tags?.includes(tag.id)).map(tag => tag.name);
  const tagChips = (app, item) => tagNames(item).map(name => `<span class="badge">${app.text(name)}</span>`).join(' ');
  const accessLabel = item => item.access === 'restricted' ? 'Restricted' : 'Everyone in account';
  const vaultDetails = (app, title, item) => routeLink(app, title, 'vault', { section: 'files', id: item.id }, 'ds-text-button ds-file-name', item.id);
  function vaultFilter(app) {
    const v = vaultView(app), query = v.query.trim().toLowerCase();
    const items = vaultItems().filter(item => (v.tab !== 'folders' || query || (item.folder || '') === v.folder)
      && (v.tab !== 'review' || vaultNeedsReview(app, item))
      && (!query || v.tab === 'review' || [item.filename, item.subject, item.summary, item.id, userName(item.submittedBy), ...tagNames(item)].some(value => String(value || '').toLowerCase().includes(query)))
      && (!v.tag || item.tags?.includes(v.tag)));
    return items.sort((a, b) => a.filename.localeCompare(b.filename));
  }
  const fileMark = (app, item) => `<span class="ds-filemark" aria-hidden="true">${app.text(item.filename.split('.').at(-1).slice(0, 4).toUpperCase())}</span>`;
  function vaultActions(app, item) {
    const edit = model.can('edit', item), access = model.can('manage-access', item);
    return nativeMenu(app, 'Actions', `${menuButton(app, 'Download original', 'vault-original', item.id)}${edit ? menuButton(app, 'Rename file', 'vault-rename', item.id) + menuButton(app, 'Assign tags', 'vault-tag-file', item.id) + menuButton(app, 'Move', 'vault-move', item.id) : ''}${access ? menuButton(app, 'Manage access', 'vault-access', item.id) : ''}${model.can('delete', item) ? menuButton(app, 'Delete', 'vault-delete', item.id) : ''}`, '', attr(app, 'data-focus', `ds-file-menu-${item.id}`));
  }
  function renderVaultFiles(app) {
    const v = vaultView(app), items = vaultFilter(app), selected = selectedVault(app, items);
    const folderView = v.tab === 'folders', legalSelection = action => !selected.length || selected.some(item => !model.can(action, item)) ? 'disabled' : '';
    const add = routeLink(app, 'Add documents', 'intake', { kind: 'vault', folder: folderView && v.folder || null }, 'button outline');
    const toolbar = `<div class="toolbar ds-between"><div class="ds-actions">${folderView ? button(app, 'Create folder', 'vault-create-folder', '', 'subtle') : ''}${button(app, 'Download', 'vault-download', '', 'subtle', selected.length ? '' : 'disabled')}${button(app, 'Move', 'vault-move', '', 'subtle', legalSelection('edit'))}${button(app, 'Delete', 'vault-delete', '', 'danger', legalSelection('delete'))}${nativeMenu(app, 'Tools', `${menuButton(app, 'Assign tags', 'vault-tag-file', '')}${menuButton(app, 'Flag selected files', 'vault-flag-selected', '')}${menuButton(app, 'Clear filters', 'vault-clear', '')}`)}${vaultSync().lastAt ? `<small>Last synced: ${dateText(vaultSync().lastAt, timestamp)}</small>` : ''}</div><div class="ds-actions">${v.tab === 'review' ? '' : searchBox(app, 'vault-search', v.query, 'Search by name')}<select aria-label="Filter by tag" data-change="vault-filter-tag" data-focus="ds-vault-filter-tag">${options(app, [['', 'All tags'], ...tags().map(tag => [tag.id, tag.name])], v.tag)}</select>${button(app, v.grid ? 'List view' : 'Grid view', 'vault-layout', '', 'outline', `aria-pressed="${v.grid}"`)}</div></div>`;
    const path = folderView ? `<nav class="ds-breadcrumb" aria-label="Current folder">${button(app, 'Vault', 'vault-folder', '', 'ds-text-button')}${folderPath(v.folder).map(entry => `<span aria-hidden="true">›</span>${button(app, entry.name, 'vault-folder', entry.id, 'ds-text-button')}`).join('')}</nav>` : '';
    const childFolders = folderView ? folders().filter(entry => v.query.trim() ? !entry.parent && entry.name.toLowerCase().includes(v.query.trim().toLowerCase()) : (entry.parent || '') === v.folder) : [];
    const folderStrip = childFolders.length ? `<div class="ds-folders">${childFolders.map(entry => `<div class="ds-folder-tile"><span class="ds-foldermark" aria-hidden="true"></span>${button(app, entry.name, 'vault-folder', entry.id, 'ds-text-button')}${admin() || entry.owner === app.data.actor ? nativeMenu(app, 'Actions', menuButton(app, 'Rename folder', 'vault-rename-folder', entry.id) + menuButton(app, 'Delete empty folder', 'vault-delete-folder', entry.id)) : ''}</div>`).join('')}</div>` : '';
    const selectFile = item => `<input type="checkbox" data-change="vault-select"${attr(app, 'data-id', item.id)}${attr(app, 'data-focus', `ds-vault-select-${item.id}`)}${attr(app, 'aria-label', `Select ${item.filename}`)}${v.selected.includes(item.id) ? ' checked' : ''}>`;
    const none = empty(app, v.tab === 'review' ? 'No files to review' : 'No matching files', v.query || v.tag ? 'Clear the filters to find more files.' : 'Files you add to this location appear here.');
    const content = v.grid ? `<div class="ds-file-grid">${items.map(item => `<article class="ds-file-card"><div class="ds-between">${selectFile(item)}${vaultActions(app, item)}</div>${fileMark(app, item)}${vaultDetails(app, item.filename, item)}<small>${dateText(item.submittedAt)} · ${accessLabel(item)}</small><div>${tagChips(app, item)}</div></article>`).join('') || none}</div>`
      : register(app, 'Vault files', [`<input type="checkbox" aria-label="Select all visible files" data-change="vault-select-all" data-focus="ds-vault-select-all"${items.length && selected.length === items.length ? ' checked' : ''}${items.length ? '' : ' disabled'}>`, 'Name', 'Tags', 'Date added', 'Creator', 'Access', ''],
        items.map(item => row(cells([selectFile(item), `<div class="ds-file-cell">${fileMark(app, item)}${vaultDetails(app, item.filename, item)}${vaultNeedsReview(app, item) ? '<span class="badge review">To review</span>' : ''}</div>`, tagChips(app, item), dateText(item.submittedAt), app.text(userName(item.submittedBy)), accessLabel(item), vaultActions(app, item)]))), none);
    return `${heading(app, 'Vault', add)}${tabs(app, 'vault-tab', [['folders', 'Folders'], ['all', 'All files'], ['review', 'To review']], v.tab, 'Vault files')}${toolbar}${path}${folderStrip}${content}<footer class="ds-count">${selected.length ? `${selected.length} selected · ` : ''}${items.length} files</footer>`;
  }
  function vaultPreview(app, file) {
    if (!file) return empty(app, 'No original is available');
    const encoded = typeof file.dataUrl === 'string' && /^data:(image\/(?:jpeg|png|webp|gif)|application\/pdf);base64,[A-Za-z0-9+/=\r\n]+$/i.test(file.dataUrl);
    if (encoded && file.dataUrl.startsWith('data:image/')) return `<img class="ds-original-image"${attr(app, 'src', file.dataUrl)}${attr(app, 'alt', file.name)}>`;
    if (encoded && file.dataUrl.startsWith('data:application/pdf')) return `<object class="ds-original-pdf" type="application/pdf"${attr(app, 'data', file.dataUrl)}${attr(app, 'aria-label', file.name)}><p>Download the original to view it.</p></object>`;
    if (file.lines?.length) return `<pre class="ds-original-paper">${app.text(file.lines.join('\n'))}</pre>`;
    return empty(app, 'Preview is unavailable', 'Download the original file to open it in a compatible app.');
  }
  function renderVaultDetail(app, item) {
    const fileView = app.view.dextVaultPages ??= {}, page = Math.min(Math.max(0, fileView[item.id] || 0), item.files.length - 1);
    const edit = model.can('edit', item), manage = model.can('manage-access', item);
    return `${heading(app, item.filename, `<div class="ds-actions">${routeLink(app, 'Back to files', 'back')}${manage ? button(app, 'Manage access', 'vault-access', item.id, 'outline') : ''}${button(app, 'Download original', 'vault-original', item.id, 'outline')}</div>`)}<div class="ds-vault-detail"><section class="ds-card ds-source"><h2>Original file</h2><div class="ds-source-scroll" data-scroll="ds-vault-original">${vaultPreview(app, item.files[page])}</div>${item.files.length > 1 ? `<div class="ds-actions ds-inset-toolbar">${item.files.map((file, index) => button(app, String(index + 1), 'vault-page', String(index), 'outline', `aria-label="Original file ${index + 1}" aria-pressed="${page === index}"`)).join('')}</div>` : ''}</section>${card(app, 'Details', `<dl class="ds-info"><div><dt>Folder</dt><dd>${app.text(folderLabel(item.folder))}</dd></div><div><dt>Creator</dt><dd>${app.text(userName(item.submittedBy))}</dd></div><div><dt>Date added</dt><dd>${dateText(item.submittedAt)}</dd></div><div><dt>Subject</dt><dd>${app.text(item.subject || '—')}</dd></div><div><dt>Summary</dt><dd>${app.text(item.summary || '—')}</dd></div><div><dt>Due date</dt><dd>${dateText(item.due)}</dd></div><div><dt>Access</dt><dd>${accessLabel(item)}</dd></div><div><dt>Tags</dt><dd>${tagChips(app, item) || '—'}</dd></div></dl><div class="ds-actions">${edit ? button(app, 'Edit details', 'vault-edit', item.id) + button(app, 'Rename file', 'vault-rename', item.id) + button(app, 'Assign tags', 'vault-tag-file', item.id) + button(app, 'Move', 'vault-move', item.id) + button(app, item.flagged ? 'Remove flag' : 'Flag', 'vault-flag', item.id) : ''}${model.can('delete', item) ? button(app, 'Delete', 'vault-delete', item.id, 'danger') : ''}</div>`)}</div>`;
  }
  function renderVaultTags(app) {
    const tag = tags().find(entry => entry.id === app.params.tag);
    if (tag) return `${heading(app, tag.name, routeLink(app, 'Back to tags', 'back'))}${card(app, 'Details', `${note(app, tag.description || 'No description.')}<div class="ds-actions">${button(app, 'View tagged files', 'vault-find-tag', tag.id, 'outline')}${admin() ? button(app, 'Edit tag', 'vault-edit-tag', tag.id) : ''}</div>`)}${card(app, 'History', `<ul class="ds-list">${(tag.events || []).slice().reverse().map(event => `<li>${app.text(event.text)} · ${app.text(userName(event.by))} · ${dateText(event.at, timestamp)}</li>`).join('') || '<li>No changes recorded.</li>'}</ul>`)}`;
    return `${heading(app, 'Tags', admin() ? button(app, 'Add tags', 'vault-create-tag', '', 'outline') : '')}${register(app, 'Vault tags', ['Name', 'Description', 'Files', ''], tags().map(entry => row(cells([routeLink(app, entry.name, 'vault', { section: 'tags', tag: entry.id }, 'ds-text-button', entry.id), app.text(entry.description || '—'), String(vaultItems().filter(item => item.tags?.includes(entry.id)).length), button(app, 'View files', 'vault-find-tag', entry.id, 'subtle')]))), empty(app, 'No tags yet'))}`;
  }
  const vaultDownloads = app => (vaultState().downloads || []).filter(entry => entry.by === app.data.actor && entry.itemIds.every(vaultItem));
  function renderVaultDownloads(app) {
    return `${heading(app, 'Downloads')}${register(app, 'Vault downloads', ['Date generated', 'Name', 'Files', ''], vaultDownloads(app).map(entry => row(cells([dateText(entry.at, timestamp), app.text(entry.name), String(entry.itemIds.length), button(app, 'Download', 'vault-redownload', entry.id, 'subtle')]))), empty(app, 'No Vault downloads', 'ZIP archives of multiple files appear here.'))}`;
  }
  function renderVaultSync(app, standalone = true) {
    const sync = vaultSync();
    const controls = admin() ? (sync.connected ? `${button(app, 'Sync', 'vault-sync-now', '', 'outline')}${button(app, 'Disconnect', 'vault-sync-connection', '', 'danger')}` : button(app, 'Connect', 'vault-sync-connection', '', 'outline')) : '';
    const contents = `${connectionLine(app, sync.provider || 'Cloud storage', sync.connected ? `Fixture folder: ${sync.path}` : 'Copy files from the sample cloud folder into Vault. This connection is separate from accounting software and backup.', controls, stat(app, sync.connected, 'Connected', 'Not connected'))}${note(app, sync.lastAt ? `Last synced: ${dateText(sync.lastAt, timestamp)}.` : 'This sample folder has not been synced.')}${note(app, 'Provider sharing is not copied. A newly synced file is restricted to account admins until access is changed in Vault.')}${!admin() ? note(app, 'An admin manages the Vault sync connection.') : ''}`;
    return standalone ? `${heading(app, 'Manage Vault sync')}${card(app, 'Vault sync', contents)}` : contents;
  }
  function renderVault(app) {
    const page = vaultPage(app);
    let content;
    if (page === 'tags') content = renderVaultTags(app);
    else if (page === 'downloads') content = renderVaultDownloads(app);
    else if (page === 'sync') content = renderVaultSync(app);
    else if (app.params.id) {
      const item = vaultItem(app.params.id);
      content = item ? renderVaultDetail(app, item) : `${heading(app, 'Vault')}${empty(app, 'File not available', 'It may have been deleted or you may not have access.', routeLink(app, 'Back to files', 'vault', { section: 'files' }))}`;
    } else content = renderVaultFiles(app);
    return `<div class="ds-surface">${content}</div>`;
  }
  function vaultDocument(item) {
    const files = item.files.map(file => {
      if (!file.dataUrl && !file.mime && file.lines?.length && /\.txt$/i.test(file.name)) {
        const bytes = new TextEncoder().encode(file.lines.join('\n') + '\n');
        return { ...file, dataUrl: `data:text/plain;base64,${btoa(String.fromCharCode(...bytes))}` };
      }
      return file;
    });
    return { id: item.id, filename: item.filename, files };
  }
  async function originalDownload(app, item) {
    const record = vaultDocument(item), file = record.files.length === 1 ? record.files[0] : null;
    const original = /^data:[^;,]+;base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(file?.dataUrl || '');
    if (original) {
      // Use opaque bytes rather than navigating to an uploaded HTML or SVG document.
      const blob = new Blob([Uint8Array.from(atob(original[1]), char => char.charCodeAt(0))], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url;
      link.download = String(file.name || item.filename).split(/[\\/]/).pop();
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      app.notice('Original downloaded.');
      return;
    }
    if (!file) return archiveVault(app, [item]);
    const name = file.name?.replace(/\.[^.]+$/, '') || item.filename;
    if (await download(app, { name, format: 'PDF', documents: [record] })) app.notice('Original downloaded.');
  }
  async function archiveVault(app, items) {
    if (!items.length || !items.every(item => vaultItem(item.id))) return;
    const by = app.data.actor, at = new Date().toISOString();
    const entry = { name: `vault-${at.slice(0, 10)}.zip`, format: 'ZIP', at, by, itemIds: items.map(item => item.id), documents: structuredClone(items.map(vaultDocument)) };
    if (!await download(app, entry)) return;
    entry.id = `vault-download-${++app.data.sequence}`;
    (vaultState().downloads ??= []).unshift(entry);
    model.save();
    app.notice('Vault ZIP ready. Find it again under Downloads.');
  }
  function vaultFilesDialog(app, action, id) {
    const items = id ? [vaultItem(id)].filter(Boolean) : selectedVault(app, vaultFilter(app));
    if (!items.length) { app.notice('Select one or more files.'); return; }
    const permission = action === 'vault-delete' ? 'delete' : action === 'vault-access' ? 'manage-access' : 'edit';
    if (items.some(item => !model.can(permission, item))) { app.notice('You do not have access to change these files.'); return; }
    const item = items[0], targets = items.map(file => file.id).join(',');
    const edit = (title, contents, label = 'Save', focusKey = 'ds-confirm', css = 'primary') => dialog(app, title, form(app, action, contents, label, targets, css), focusKey);
    if (action === 'vault-delete') edit('Delete files', `<p>${app.text(items.length === 1 ? `Delete ${item.filename}?` : `Delete ${items.length} selected files?`)} Vault files cannot be restored from Submission history.</p>`, 'Delete', 'ds-confirm', 'danger');
    if (action === 'vault-move') edit('Move files', selectField(app, 'folder', 'Destination', folderOptions(), item.folder || ''), 'Move');
    if (action === 'vault-rename') edit('Rename file', inputField(app, 'filename', 'File name', item.filename, 'required maxlength="180"'), 'Save', 'ds-form-filename');
    if (action === 'vault-edit') edit('Edit Vault file', inputField(app, 'subject', 'Subject', item.subject, 'maxlength="120"') + multiline(app, 'summary', 'Summary', item.summary) + inputField(app, 'due', 'Due date', item.due, 'type="date"'), 'Save', 'ds-form-subject');
    if (action === 'vault-tag-file') edit('Assign tags', `<fieldset class="ds-form-checkgrid"><legend>Tags to apply</legend>${tags().map(tag => check(app, 'tags', tag.name, items.every(file => file.tags?.includes(tag.id)), attr(app, 'value', tag.id))).join('') || '<p>Create a tag in Tags first.</p>'}</fieldset>${note(app, items.length > 1 ? 'Applies this tag list to all selected files.' : 'The original file stays unchanged.')}`, 'Apply');
    if (action === 'vault-access') edit('Manage access', selectField(app, 'access', 'General access', [['all', 'Everyone in account'], ['restricted', 'Restricted']], item.access || 'all') + `<fieldset class="ds-form-checkgrid"><legend>Who can view a restricted file</legend>${activeUsers().map(user => check(app, 'allowed', user.name, user.id === item.owner || item.allowedUsers?.includes(user.id), attr(app, 'value', user.id) + (user.id === item.owner ? ' disabled' : ''))).join('')}</fieldset>${note(app, 'The owner retains access. Vault permissions do not change access in accounting software or cloud storage.')}`);
  }
  function vaultFilesSubmit(app, el, data) {
    const action = el.dataset.submit;
    const items = el.dataset.id.split(',').map(vaultItem);
    const permission = action === 'vault-delete' ? 'delete' : action === 'vault-access' ? 'manage-access' : 'edit';
    if (items.some(item => !item || !model.can(permission, item))) return failForm(el, 'One or more files are no longer available for this action.');
    let patch, message;
    switch (action) {
      case 'vault-delete': message = 'Vault files deleted.'; break;
      case 'vault-move': {
        const target = data.get('folder');
        if (target && !folder(target)) return failForm(el, 'Select an existing folder.');
        patch = { folder: target || null }; message = 'Files moved.'; break;
      }
      case 'vault-rename': {
        const name = data.get('filename').trim();
        if (!name || /[\\/]/.test(name)) return failForm(el, 'Enter a file name without path separators.');
        patch = { filename: name }; message = 'File renamed.'; break;
      }
      case 'vault-edit': patch = { subject: data.get('subject').trim(), summary: data.get('summary').trim(), due: data.get('due') }; message = 'File details saved.'; break;
      case 'vault-tag-file': patch = { tags: data.getAll('tags').filter(id => tags().some(tag => tag.id === id)) }; message = 'Tags updated.'; break;
      case 'vault-access': patch = { access: data.get('access') === 'restricted' ? 'restricted' : 'all', allowedUsers: data.getAll('allowed').filter(id => activeUsers().some(user => user.id === id)) }; message = 'File access updated.'; break;
      default: return;
    }
    for (const item of items) {
      const result = patch ? model.update(item.id, patch, message) : model.perform('delete', item.id);
      if (!result.ok) return failForm(el, result.message);
    }
    vaultView(app).selected = [];
    if (app.params.id && !vaultItem(app.params.id)) { app.close(); app.go('vault', { section: 'files' }, { replace: true }); app.notice(message); }
    else doneForm(app, message);
  }
  function vaultFolderDialog(app, action, id) {
    const current = id ? folder(id) : null;
    if (id && (!current || !(admin() || current.owner === app.data.actor))) return;
    const deleting = action === 'vault-delete-folder';
    const name = current ? deleting ? 'Delete empty folder' : 'Rename folder' : 'Create folder';
    dialog(app, name, form(app, action, deleting ? `<p>Delete ${app.text(current.name)}? Only empty folders can be deleted.</p>` : inputField(app, 'name', 'Folder name', current?.name, 'required maxlength="80"'), deleting ? 'Delete' : current ? 'Save' : 'Create folder', id, deleting ? 'danger' : 'primary'), deleting ? 'ds-confirm' : 'ds-form-name');
  }
  function vaultFolderSubmit(app, el, data) {
    const action = el.dataset.submit, id = el.dataset.id, current = id ? folder(id) : null;
    if (id && (!current || !(admin() || current.owner === app.data.actor))) return failForm(el, 'You cannot change this folder.');
    if (action === 'vault-delete-folder') {
      if (folders().some(entry => entry.parent === id) || app.data.items.some(item => item.kind === 'vault' && item.folder === id && item.lane !== 'deleted')) return failForm(el, 'Move the files and subfolders out before deleting this folder.');
      folders().splice(folders().indexOf(current), 1);
      if (vaultView(app).folder === id) vaultView(app).folder = current.parent || '';
      return doneForm(app, 'Folder deleted.');
    }
    const name = data.get('name').trim(), parent = current ? current.parent : vaultView(app).folder || null;
    if (!name || /[\\/]/.test(name) || folders().some(entry => entry !== current && entry.parent === parent && entry.name.toLowerCase() === name.toLowerCase())) return failForm(el, 'Enter a unique name in this folder without path separators.');
    if (current) current.name = name;
    else folders().push({ id: `folder-${++app.data.sequence}`, name, parent, owner: app.data.actor });
    doneForm(app, current ? 'Folder renamed.' : 'Folder created.');
  }
  function vaultTagDialog(app, id = '') {
    if (!admin()) return;
    const tag = tags().find(entry => entry.id === id);
    if (id && !tag) return;
    dialog(app, tag ? 'Edit tag' : 'Add tags', form(app, 'vault-save-tag', inputField(app, 'name', 'Tag name', tag?.name, 'required maxlength="50"') + multiline(app, 'description', 'Description', tag?.description), tag ? 'Save' : 'Add tag', id), 'ds-form-name');
  }
  function vaultTagSubmit(app, el, data) {
    if (!admin()) return;
    const id = el.dataset.id, tag = tags().find(entry => entry.id === id);
    if (id && !tag) return failForm(el, 'This tag is no longer available.');
    const name = data.get('name').trim(), description = data.get('description').trim();
    if (!name || tags().some(entry => entry !== tag && entry.name.toLowerCase() === name.toLowerCase())) return failForm(el, 'Enter a unique tag name.');
    const event = { by: app.data.actor, at: new Date().toISOString(), text: tag ? 'Tag updated' : 'Tag created' };
    if (tag) { Object.assign(tag, { name, description }); (tag.events ??= []).push(event); }
    else tags().push({ id: `tag-${++app.data.sequence}`, name, description, events: [event] });
    doneForm(app, event.text + '.');
  }
  function vaultSyncDialog(app) {
    if (!admin()) return;
    const sync = vaultSync();
    dialog(app, sync.connected ? 'Disconnect Vault sync' : 'Connect Vault sync', form(app, 'vault-sync-connection', sync.connected
      ? '<p>This stops future syncs. Files already in Vault and their permissions are kept.</p>'
      : selectField(app, 'provider', 'Sample cloud storage', pairs(['Google Drive', 'Dropbox', 'Microsoft OneDrive']), sync.provider || 'Google Drive') + note(app, 'No sign-in is required. The connection reads only the sample cloud folder.'),
    sync.connected ? 'Disconnect' : 'Connect', '', sync.connected ? 'danger' : 'primary'));
  }
  function syncVault(app) {
    const sync = vaultSync();
    if (!admin() || !sync.connected) return;
    if (!sync.fixtureImported) {
      const lines = ['FOXBRIDGE STUDIO', 'Cloud storage access register', 'Quarterly review · local fixture'];
      const item = model.add({ kind: 'vault', filename: 'cloud-access-register.txt', folder: null, method: 'Via Vault sync', paper: lines, access: 'restricted', allowedUsers: activeUsers().filter(user => user.role !== 'standard').map(user => user.id) });
      if (!item.ok) { app.notice(item.message); return; }
      sync.fixtureImported = true;
      sync.lastAt = new Date().toISOString();
      save(app, 'Synced one sample file with restricted access.', 'ds-vault-sync-now');
    } else {
      sync.lastAt = new Date().toISOString();
      save(app, 'Sync complete. No new sample files.', 'ds-vault-sync-now');
    }
  }

  const coreRules = [
    ['alcohol', 'Alcohol', 'Flag receipts that mention alcohol.', item => /\b(alcohol|wine|beer|cider|champagne)\b/i.test(model.searchText(item)), () => ({ flagged: true })],
    ['car-lease', 'Car lease', 'Flag a car lease for review of the recoverable input VAT.', item => /\b(car lease|vehicle lease|car leasing)\b/i.test(model.searchText(item)), () => ({ flagged: true })],
    ['car-purchase', 'Car purchase', 'Flag a car purchase for review of input VAT.', item => /\b(car purchase|purchase of a car)\b/i.test(model.searchText(item)), () => ({ flagged: true })],
    ['entertaining', 'Entertaining', 'Flag client entertaining so input VAT can be reviewed before publishing.', item => /\b(client entertain(?:ment|ing)|client dinner)\b/i.test(model.searchText(item)), () => ({ flagged: true })],
    ['fuel', 'Fuel receipts', 'Flag fuel purchases to confirm business or private use.', item => /\b(fuel|diesel|petrol|unleaded)\b/i.test(model.searchText(item)), () => ({ flagged: true })],
    ['future-date', 'Future dated invoice', 'Flag invoices dated after today before posting.', item => /invoice/i.test(item.type) && Date.parse(item.date) > Date.now(), () => ({ flagged: true })],
    ['overseas', 'Overseas suppliers', 'Flag non-GBP supplier documents for VAT review.', item => item.kind === 'cost' && item.currency !== 'GBP', () => ({ flagged: true })],
    ['pro-forma', 'Pro-forma invoice', 'Flag a pro-forma invoice before it is posted.', item => /\bpro[\s-]?forma\b/i.test(model.searchText(item)), () => ({ flagged: true })],
  ];
  const coreActive = () => model.data.settings.coreGuidance || {};
  const accountRules = () => model.data.settings.accountGuidance || [];
  const licensed = () => Boolean(model.data.settings.aiAssistEnabled);
  const documentKind = item => ['cost', 'sale'].includes(item?.kind);
  const guidanceAvailable = () => model.data.settings.smartSuggestions !== false;
  const canSuggest = item => documentKind(item) && item.lane === 'inbox' && model.can('edit', item) && (admin() || item.owner === model.data.actor);
  const customMatches = (rule, item) => (rule.kind === 'both' || rule.kind === item.kind) && model.searchText(item).toLowerCase().includes(rule.keyword.toLowerCase());
  function customPatch(rule, item) {
    if (rule.action === 'flag') return item.flagged ? null : { flagged: true };
    if (rule.category === item.category || !model.data.settings.categories.includes(rule.category) || !model.categoryVisible(rule.category, item.owner)) return null;
    return { category: rule.category };
  }
  function suggestions(item) {
    if (!guidanceAvailable() || !canSuggest(item)) return [];
    const outcomes = item.aiSuggestionOutcomes || {};
    const result = coreRules.flatMap(([id, name, description, matches, patch]) => !item.flagged && coreActive()[id] && !outcomes[id] && matches(item) ? [{ id, name, description, patch: patch(item) }] : []);
    if (licensed()) for (const rule of accountRules()) {
      if (!rule.active || outcomes[rule.id] || !customMatches(rule, item)) continue;
      const patch = customPatch(rule, item);
      if (patch) result.push({ id: rule.id, name: rule.name, description: rule.action === 'flag' ? `Flag this document · ${rule.keyword}` : `Set category to ${rule.category}`, patch });
    }
    return result;
  }
  function stampSuggestion(item, id, state) {
    (item.aiSuggestionOutcomes ??= {})[id] = { state, by: model.data.actor, at: new Date().toISOString() };
  }
  function respondSuggestion(input, id, apply) {
    const item = model.get(input?.id), suggested = suggestions(item).find(entry => entry.id === id);
    if (!suggested) return { ok: false, message: 'This suggestion is no longer available.' };
    if (apply) {
      const patch = suggested.patch;
      const result = patch.flagged ? model.perform('flag', item.id, { flagged: true }) : model.update(item.id, patch, `AI Assist suggestion applied: ${suggested.name}.`);
      if (!result.ok) return result;
    }
    stampSuggestion(item, id, apply ? 'applied' : 'dismissed');
    model.save();
    return { ok: true, message: apply ? 'Suggestion applied.' : 'Suggestion dismissed.', item };
  }
  function autoApplySuggestions(item) {
    if (!guidanceAvailable() || !licensed() || !documentKind(item)) return;
    for (const rule of accountRules()) {
      if (!rule.active || rule.mode !== 'auto' || item.aiSuggestionOutcomes?.[rule.id] || !customMatches(rule, item)) continue;
      const patch = customPatch(rule, item);
      if (!patch) continue;
      Object.assign(item, patch);
      stampSuggestion(item, rule.id, 'applied');
      item.events.push({ action: 'ai-suggestion', by: 'system', at: new Date().toISOString(), text: `AI Assist suggestion applied: ${rule.name}.` });
    }
  }
  function guidanceMetrics(id, predicate) {
    let applied = 0, dismissed = 0, triggered = 0;
    for (const item of model.items()) {
      if (!documentKind(item)) continue;
      const outcome = item.aiSuggestionOutcomes?.[id]?.state;
      if (outcome === 'applied') applied++;
      if (outcome === 'dismissed') dismissed++;
      if (outcome || predicate(item)) triggered++;
    }
    return [String(triggered), String(applied), String(dismissed)];
  }
  function renderGuidance(app) {
    let content;
    if (guidancePage(app) === 'core') {
      const rows = coreRules.map(([id, name, description]) => row(cells([app.text(name), app.text(description), admin() ? button(app, coreActive()[id] ? 'Deactivate' : 'Activate', 'core-toggle', id, 'outline', `aria-pressed="${Boolean(coreActive()[id])}"`) : stat(app, coreActive()[id], 'Active', 'Not active')])));
      content = `${heading(app, 'Core guidance')}<div class="ds-description"><p>A library of ready-to-use guidance for the UK.</p><p>Core guidance is free to use. Admins can activate a preset without editing it. In this study, presets flag documents for review and do not change VAT automatically.</p></div>${register(app, 'Core guidance', ['Name', 'Description', ''], rows, '')}`;
    } else if (!licensed()) {
      content = `${heading(app, 'Account guidance')}${card(app, 'AI Assist add-on', `<p>Create account-specific guidance, track suggestions and choose Manual review or Auto-apply. Account guidance requires the AI Assist add-on.</p><div class="ds-actions ds-inset-toolbar">${routeLink(app, 'Open free Core guidance', 'ai-assist', { section: 'core' })}${businessAdmin() ? routeLink(app, 'View subscription', 'settings', { section: 'subscription' }, 'button primary') : ''}</div>`)}`;
    } else if (!admin()) {
      content = `${heading(app, 'Account guidance')}${card(app, 'Managed by your admins', '<p>Open one of your Costs or Sales documents to review any suggestions. Standard users cannot manage account guidance.</p>' + `<div class="ds-actions ds-inset-toolbar">${routeLink(app, 'Open Costs', 'costs')}${routeLink(app, 'Open Sales', 'sales')}</div>`)}`;
    } else {
      const query = app.view.dextGuidanceSearch || '', all = model.items(), usage = all.reduce((total, item) => total + Object.values(item.aiSuggestionOutcomes || {}).filter(outcome => outcome.state === 'applied').length, 0);
      const rows = accountRules().filter(rule => `${rule.name} ${rule.keyword}`.toLowerCase().includes(query.trim().toLowerCase())).map(rule => {
        const metrics = guidanceMetrics(rule.id, item => rule.active && customMatches(rule, item));
        const mode = `<select data-change="guidance-mode"${attr(app, 'data-id', rule.id)}${attr(app, 'data-focus', `ds-guidance-mode-${rule.id}`)}${attr(app, 'aria-label', `Application mode: ${rule.name}`)}>${options(app, [['manual', 'Manual review'], ['auto', 'Auto-apply']], rule.mode)}</select>`;
        return row(cells([app.text(rule.name), app.text(`“${rule.keyword}” → ${rule.action === 'flag' ? 'Flag for review' : rule.category}`), app.text(userName(rule.by)), ...metrics, mode, button(app, rule.active ? 'Yes' : 'No', 'guidance-toggle', rule.id, rule.active ? 'ds-active-switch' : 'subtle', `aria-pressed="${rule.active}"${attr(app, 'aria-label', `Active: ${rule.name}`)}`), `<div class="ds-actions">${button(app, 'Edit', 'guidance-edit', rule.id, 'subtle')}${button(app, 'Delete', 'guidance-delete', rule.id, 'danger')}</div>`]));
      });
      content = `${heading(app, 'AI Assist Guidance')}<div class="ds-description"><p>Create custom guidance for Costs and Sales. The study matches text already on the document, without sending it to an AI service.</p><p>Use Manual review for individual suggestions or Auto-apply when newly extracted items match.</p></div><div class="ds-guidance-usage"><strong>AI Assist usage to date</strong><span>Suggestions applied <b class="badge ready">${usage}</b></span></div><div class="toolbar ds-between">${button(app, 'Create guidance', 'guidance-add', '', 'outline')}${searchBox(app, 'guidance-search', query, 'Search guidance')}</div>${register(app, 'Account guidance', ['Name', 'Description', 'Created by', 'Suggestions triggered', 'Suggestions applied', 'Suggestions dismissed', 'Application mode', 'Active', ''], rows, empty(app, 'No matching account guidance', 'Create a rule to get suggestions for relevant documents.'))}`;
    }
    return `<div class="ds-surface">${content}</div>`;
  }
  const guidanceCategories = app => eligibleCategories(app).filter(label => model.categoryVisible(label));
  function guidanceDialog(app, action, id) {
    if (!admin() || !licensed()) return;
    const rule = accountRules().find(entry => entry.id === id);
    if (id && !rule) return;
    if (action === 'guidance-delete') return dialog(app, 'Delete guidance', form(app, action, `<p>${app.text(rule.name)} will no longer generate suggestions. Past changes to documents remain.</p>`, 'Delete', id, 'danger'));
    const available = guidanceCategories(app), current = rule?.category || '';
    const hasHiddenValue = current && !available.includes(current);
    const categories = [['', 'Select category'], ...pairs(available)];
    if (hasHiddenValue) categories.push([current, `${current} (unavailable)`]);
    const content = `${inputField(app, 'name', 'Name', rule?.name, 'required maxlength="80"')}${inputField(app, 'keyword', 'Document text contains', rule?.keyword, 'required maxlength="100"')}${selectField(app, 'kind', 'Workspace', [['both', 'Costs and Sales'], ['cost', 'Costs'], ['sale', 'Sales']], rule?.kind || 'both')}${selectField(app, 'action', 'Suggest', [['flag', 'Flag for review'], ['category', 'Set category']], rule?.action || 'flag', 'data-change="guidance-action"')}<div data-ds-guidance-category${rule?.action === 'category' ? '' : ' hidden'}>${selectField(app, 'category', 'Category', categories, current)}${hasHiddenValue ? note(app, 'The saved category is unavailable and will not be applied while hidden. You can retain it or choose another category.') : ''}</div>${selectField(app, 'mode', 'Application mode', [['manual', 'Manual review'], ['auto', 'Auto-apply']], rule?.mode || 'manual')}${check(app, 'active', 'Active', rule?.active ?? true)}`;
    dialog(app, rule ? 'Edit guidance' : 'Create guidance', form(app, 'guidance-save', content, rule ? 'Save' : 'Create guidance', id), 'ds-form-name');
  }
  function guidanceSubmit(app, el, data) {
    if (!admin() || !licensed()) return failForm(el, 'Account guidance requires an admin and the AI Assist entitlement.');
    const rules = app.data.settings.accountGuidance ??= [], id = el.dataset.id, rule = rules.find(entry => entry.id === id);
    if (id && !rule) return failForm(el, 'This rule is no longer available.');
    if (el.dataset.submit === 'guidance-delete') {
      rules.splice(rules.indexOf(rule), 1);
      return doneForm(app, 'Guidance deleted.');
    }
    const name = data.get('name').trim(), keyword = data.get('keyword').trim(), category = data.get('category'), kind = data.get('kind'), action = data.get('action'), mode = data.get('mode'), active = data.has('active');
    if (!name || !keyword || !['both', 'cost', 'sale'].includes(kind) || !['flag', 'category'].includes(action) || !['manual', 'auto'].includes(mode)) return failForm(el, 'Enter a rule name, a phrase to match and a valid action.');
    if (action === 'category' && (!category || !guidanceCategories(app).includes(category) && !(rule?.action === 'category' && category === rule.category))) return failForm(el, 'Choose an available category.');
    if (rule) Object.assign(rule, { name, keyword, category, kind, action, mode, active });
    else rules.push({ id: `guidance-${++app.data.sequence}`, by: app.data.actor, name, keyword, category, kind, action, mode, active });
    doneForm(app, 'Guidance saved.');
  }

  function renderChecklist(app) {
    const costs = model.items('cost'), actorId = app.data.actor;
    const tasks = [
      ['Add a Costs document', 'Upload a receipt or select a study sample.', 'intake', { kind: 'cost' }, costs.some(item => item.submittedBy === actorId && !['deleted', 'duplicate'].includes(item.lane))],
      ['Review a Costs item', 'Check the supplier, amount and category against the original.', 'costs', { lane: 'inbox' }, costs.some(item => item.events.some(event => event.by === actorId && event.action === 'edit'))],
      ['Create an expense claim', 'Group receipts for reimbursement.', 'expense-claims', { create: true }, app.data.operations.claims.some(claim => claim.owner === actorId && claim.itemIds.length)],
      ['Store a document in Vault', 'Keep a contract or policy separate from bookkeeping.', 'intake', { kind: 'vault' }, vaultItems().some(item => item.submittedBy === actorId)],
    ].filter(task => task[2] !== 'expense-claims' || model.can('create-claim'));
    if (admin()) tasks.splice(1, 0,
      ['Connect accounting software', 'Choose the Xero fixture, or work without a connection.', 'settings', { section: 'connections' }, app.data.connection.connected],
      ['Add a team member', 'Set the right role before granting login access.', 'users', {}, app.data.users.some(user => user.id.startsWith('user-'))]);
    const done = tasks.filter(task => task[4]).length;
    const rows = tasks.map(([label, description, route, params, complete], index) => {
      const next = route === 'users' && !complete ? button(app, 'Add a user', 'user-add', '', 'outline') : routeLink(app, complete ? 'Review' : 'Open', route, params, 'button outline', `task-${index}`);
      return `<div class="ds-checklist-row"><span class="ds-checklist-step${complete ? ' complete' : ''}" aria-label="${complete ? 'Complete' : 'Not complete'}">${complete ? '✓' : index + 1}</span><div><h3>${app.text(label)}</h3><p>${app.text(description)}</p></div>${next}</div>`;
    }).join('');
    return `<div class="ds-surface ds-checklist">${heading(app, 'Checklist')}<section class="ds-card"><header class="ds-checklist-header"><h2>Get started with Dext</h2><div><span>${done} of ${tasks.length} complete</span><progress value="${done}" max="${tasks.length}" aria-label="Checklist progress"></progress></div></header>${rows}</section></div>`;
  }

  function render(app) {
    if (!model.can(app.route)) return `<div class="ds-surface">${heading(app, 'Access unavailable')}${empty(app, 'This destination is not available to the current user.')}</div>`;
    switch (app.route) {
      case 'overview': return renderOverview(app);
      case 'users': return renderUsers(app);
      case 'exports': return renderExports(app);
      case 'settings': return renderSettings(app);
      case 'vault': return renderVault(app);
      case 'ai-assist': return renderGuidance(app);
      case 'checklist': return renderChecklist(app);
    }
  }
  function click(app, el) {
    if (!model.can(app.route)) return;
    const action = el.dataset.click, id = el.dataset.id;
    const redraw = () => app.draw(el.dataset.focus);
    switch (action) {
      case 'summary-period': overviewView(app).current = id === 'current'; return redraw();
      case 'summary-group': overviewView(app).breakdown = id; return redraw();
      case 'user-tab': usersView(app).active = id === 'active'; return redraw();
      case 'user-add': case 'user-details': case 'user-privileges': case 'user-toggle': return userDialog(app, action, id);
      case 'users-export':
        if (model.can('users')) app.csv('dext-users', [['Name', 'Email', 'Role', 'Login access'], ...visibleUsers(app).map(user => [user.name, user.email, roles[user.role], user.login && user.active ? 'Yes' : 'No'])]);
        return;
      case 'export-tab': exportsView(app).kind = id; return app.go('exports', { tab: id }, { replace: true, focusKey: el.dataset.focus });
      case 'export-sort': {
        const view = exportsView(app);
        view.order = view.sort === id ? -view.order : 1;
        view.sort = id; return redraw();
      }
      case 'export-download': {
        if (!model.can('exports')) return;
        const entry = app.data.exports.find(entry => entry.id === id);
        if (entry && !exportUnavailable(entry)) return download(app, entry);
        app.notice('This export is no longer available. Generate a new one from its workspace.'); return;
      }
      case 'settings-jump': {
        const section = document.getElementById(`ds-section-${id}`);
        if (!section) return;
        (app.view.dextSettingsJump ??= {})[settingsPage(app)] = id;
        el.closest('nav')?.querySelector('[aria-current]')?.removeAttribute('aria-current');
        el.setAttribute('aria-current', 'location'); section.scrollIntoView({ block: 'start' }); return;
      }
      case 'account-connection': return connectionDialog(app, 'account');
      case 'secondary-connection': return connectionDialog(app, id);
      case 'fetch-filter':
        if (!onFetchPage(app)) return;
        fetchView(app).filter = id;
        return redraw();
      case 'fetch-catalog':
        if (onFetchPage(app)) return fetchCatalog(app, id);
        return;
      case 'fetch-choose': {
        const portal = portalById(id);
        if (onFetchPage(app) && portal) return fetchConfig(app, portal);
        return;
      }
      case 'fetch-edit': {
        const connection = fetchConnection(id);
        if (onFetchPage(app) && connection && !busyFetch.has(id)) return fetchConfig(app, portalById(connection.portal), connection);
        return;
      }
      case 'fetch-history':
        if (onFetchPage(app) && fetchConnection(id)) return app.go('settings', { ...fetchParams, connection: id });
        return;
      case 'fetch-run':
        if (onFetchPage(app)) return runFetch(app, fetchConnection(id));
        return;
      case 'fetch-disconnect':
        if (onFetchPage(app)) return disconnectFetch(app, fetchConnection(id));
        return;
      case 'vehicle-add': case 'vehicle-edit': return vehicleDialog(app, id);
      case 'visibility-add': case 'visibility-edit': return visibilityDialog(app, id);
      case 'vault-tab': Object.assign(vaultView(app), { tab: id, query: '', tag: '', selected: [] }); return redraw();
      case 'vault-folder':
        if (id && !folder(id)) return;
        Object.assign(vaultView(app), { tab: 'folders', folder: id, query: '', tag: '', selected: [] }); return redraw();
      case 'vault-find-tag':
        if (!tags().some(tag => tag.id === id)) return;
        Object.assign(vaultView(app), { tab: 'all', tag: id, query: '', selected: [] }); return app.go('vault', { section: 'files' });
      case 'vault-layout': vaultView(app).grid = !vaultView(app).grid; return redraw();
      case 'vault-clear': Object.assign(vaultView(app), { tag: '', query: '', selected: [] }); return app.draw('ds-vault-search');
      case 'vault-move': case 'vault-delete': case 'vault-rename': case 'vault-tag-file': case 'vault-access': case 'vault-edit': return vaultFilesDialog(app, action, id);
      case 'vault-create-folder': case 'vault-rename-folder': case 'vault-delete-folder': return vaultFolderDialog(app, action, id);
      case 'vault-create-tag': case 'vault-edit-tag': return vaultTagDialog(app, id);
      case 'vault-page': {
        const item = vaultItem(app.params.id), page = Number(id);
        if (item?.files[page]) (app.view.dextVaultPages ??= {})[item.id] = page;
        return redraw();
      }
      case 'vault-original': {
        const item = vaultItem(id);
        if (item) return originalDownload(app, item);
        return;
      }
      case 'vault-download': {
        const items = selectedVault(app, vaultFilter(app));
        return items.length === 1 ? originalDownload(app, items[0]) : archiveVault(app, items);
      }
      case 'vault-redownload': {
        const entry = vaultDownloads(app).find(record => record.id === id);
        if (entry) return download(app, entry);
        return;
      }
      case 'vault-flag': case 'vault-flag-selected': {
        const items = id ? [vaultItem(id)].filter(Boolean) : selectedVault(app, vaultFilter(app));
        if (!items.length || items.some(item => !model.can('flag', item))) { app.notice('Select files that you can flag.'); return; }
        for (const item of items) model.perform('flag', item.id, { flagged: id ? !item.flagged : true });
        app.notice(id && !items[0].flagged ? 'Flag removed.' : 'Files flagged.'); return redraw();
      }
      case 'vault-sync-connection': return vaultSyncDialog(app);
      case 'vault-sync-now': return syncVault(app);
      case 'core-toggle':
        if (admin() && coreRules.some(rule => rule[0] === id)) {
          const state = app.data.settings.coreGuidance ??= {};
          state[id] = !state[id]; save(app, state[id] ? 'Core guidance activated.' : 'Core guidance deactivated.', el.dataset.focus);
        }
        return;
      case 'guidance-add': case 'guidance-edit': case 'guidance-delete': return guidanceDialog(app, action, id);
      case 'guidance-toggle': {
        const rule = admin() && licensed() && accountRules().find(entry => entry.id === id);
        if (rule) { rule.active = !rule.active; save(app, rule.active ? 'Guidance activated.' : 'Guidance deactivated.', el.dataset.focus); }
        return;
      }
    }
  }
  function input(app, el) {
    switch (el.dataset.input) {
      case 'fetch-search':
        if (!onFetchPage(app)) return;
        fetchView(app).query = el.value;
        return updatePortalResults(app, el);
      case 'user-search': usersView(app).query = el.value; break;
      case 'vault-search': Object.assign(vaultView(app), { query: el.value, selected: [] }); break;
      case 'guidance-search': app.view.dextGuidanceSearch = el.value; break;
      default: return;
    }
    const selection = [el.selectionStart, el.selectionEnd];
    app.draw(el.dataset.focus);
    if (selection[0] != null && typeof document.activeElement.setSelectionRange === 'function') document.activeElement.setSelectionRange(...selection);
  }
  function change(app, el) {
    const action = el.dataset.change, id = el.dataset.id;
    switch (action) {
      case 'fetch-region':
        if (!onFetchPage(app)) return;
        fetchView(app).region = el.value;
        return updatePortalResults(app, el);
      case 'fetch-notify': {
        const connection = fetchConnection(id);
        if (!onFetchPage(app) || !connection?.connected || busyFetch.has(id) || !fetchMember(el.value)) return;
        connection.notify = el.value;
        return save(app, 'Notification recipient saved for this fixture. No email is sent.', el.dataset.focus);
      }
      case 'summary-scale': overviewView(app).scale = el.value; break;
      case 'user-filter': usersView(app).role = el.value; break;
      case 'user-role': el.form.querySelector('.ds-standard-privileges').hidden = el.value !== 'standard'; return;
      case 'guidance-action': el.form.querySelector('[data-ds-guidance-category]').hidden = el.value !== 'category'; return;
      case 'list-visibility':
        if (!admin() || !eligibleCategories(app).includes(id)) return;
        app.data.settings.listVisibility[id] = el.checked;
        return save(app, 'List visibility updated.', el.dataset.focus);
      case 'vault-filter-tag': Object.assign(vaultView(app), { tag: el.value, selected: [] }); break;
      case 'vault-select': {
        if (!vaultItem(id)) return;
        const selected = new Set(vaultView(app).selected);
        if (el.checked) selected.add(id); else selected.delete(id);
        vaultView(app).selected = [...selected]; break;
      }
      case 'vault-select-all': vaultView(app).selected = el.checked ? vaultFilter(app).map(item => item.id) : []; break;
      case 'guidance-mode': {
        const rule = admin() && licensed() && accountRules().find(entry => entry.id === id);
        if (rule && ['manual', 'auto'].includes(el.value)) { rule.mode = el.value; save(app, 'Application mode updated.', el.dataset.focus); }
        return;
      }
      default: return;
    }
    app.draw(el.dataset.focus);
  }
  function submit(app, el) {
    if (!model.can(app.route)) return;
    const data = new FormData(el), action = el.dataset.submit;
    switch (action) {
      case 'user-add': case 'user-details': case 'user-privileges': case 'user-toggle': return userSubmit(app, el, data);
      case 'account-connection': case 'secondary-connection': return connectionSubmit(app, el, data);
      case 'fetch-save':
        if (onFetchPage(app)) return saveFetch(app, el, data);
        return;
      case 'fetch-disconnect': {
        const connection = fetchConnection(el.dataset.id);
        if (!onFetchPage(app) || !connection?.connected || busyFetch.has(connection.id)) return failForm(el, 'This connection is no longer available to disconnect.');
        connection.connected = false;
        fetchView(app).filter = 'all';
        return doneForm(app, 'Fetch disconnected. Collected invoices and history were kept.', `ds-fetch-manage-${connection.id}`);
      }
      case 'settings-save': return saveSettings(app, el, data);
      case 'vehicle-save': return vehicleSubmit(app, el, data);
      case 'visibility-save': return visibilitySubmit(app, el, data);
      case 'vault-move': case 'vault-delete': case 'vault-rename': case 'vault-tag-file': case 'vault-access': case 'vault-edit': return vaultFilesSubmit(app, el, data);
      case 'vault-create-folder': case 'vault-rename-folder': case 'vault-delete-folder': return vaultFolderSubmit(app, el, data);
      case 'vault-save-tag': return vaultTagSubmit(app, el, data);
      case 'vault-sync-connection': {
        if (!admin()) return failForm(el, 'Only admins can change Vault sync.');
        const state = vaultState().sync ??= {};
        if (state.connected) { state.connected = false; return doneForm(app, 'Vault sync disconnected. Existing files were retained.'); }
        const provider = data.get('provider');
        if (!['Google Drive', 'Dropbox', 'Microsoft OneDrive'].includes(provider)) return failForm(el, 'Select a provider.');
        Object.assign(state, { connected: true, provider, path: 'Foxbridge Studio / Shared records' });
        return doneForm(app, 'Vault sync fixture connected.');
      }
      case 'guidance-save': case 'guidance-delete': return guidanceSubmit(app, el, data);
    }
  }
  function key(app, event) {
    if (event.key !== 'Escape') return false;
    const menu = event.target.closest('.ds-menu[open]');
    if (!menu) return false;
    menu.open = false;
    menu.querySelector('summary').focus();
    event.preventDefault();
    return true;
  }
  const api = Object.freeze({ render, sections, click, input, change, submit, key, suggestions, autoApplySuggestions,
    applySuggestion: (item, id) => respondSuggestion(item, id, true), dismissSuggestion: (item, id) => respondSuggestion(item, id, false) });
  window.DextSettings = api;
})();