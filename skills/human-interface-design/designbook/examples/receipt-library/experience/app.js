(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const workspace = $('workspace');
  const model = window.DextModel;
  const routes = {
    overview: window.DextSettings,
    costs: window.DextQueues,
    sales: window.DextQueues,
    intake: window.DextQueues,
    detail: window.DextReview,
    duplicate: window.DextReview,
    history: window.DextReview,
    ledger: window.DextReview,
    bank: window.DextBank,
    payments: window.DextBank,
    'expense-claims': window.DextExpense,
    'supplier-statements': window.DextExpense,
    mileage: window.DextExpense,
    suppliers: window.DextExpense,
    customers: window.DextExpense,
    'products-services': window.DextExpense,
    vault: window.DextSettings,
    users: window.DextSettings,
    exports: window.DextSettings,
    settings: window.DextSettings,
    checklist: window.DextSettings,
    'ai-assist': window.DextSettings,
  };
  const topRoutes = [
    ['overview', 'Overview', 'overview'], ['costs', 'Costs', 'costs'],
    ['sales', 'Sales', 'sales'], ['bank', 'Bank', 'bank'],
    ['ai-assist', 'AI Assist', 'ai'], ['payments', 'Payments', 'sales'], ['vault', 'Vault', 'vault'],
  ];
  const lowerRoutes = [
    ['checklist', 'Get started', 'checklist'], ['users', 'Users', 'users'], ['exports', 'Exports', 'export'],
    ['history', 'Submission history', 'history'], ['settings', 'Business settings', 'settings'],
  ];
  const costSections = [
    ['costs', 'Costs inbox'], ['expense-claims', 'Expense claims'],
    ['supplier-statements', 'Supplier statements'], ['mileage', 'Mileage'],
    null, ['suppliers', 'Suppliers'],
  ];
  const salesSections = [
    ['sales', 'Sales inbox'], null, ['customers', 'Customers'], ['products-services', 'Products and services'],
  ];
  const queueSections = { costs: costSections, sales: salesSections };
  const queueGroups = Object.entries(queueSections);
  const contextualRoutes = new Set(['bank', 'vault', 'settings', 'ai-assist', 'payments']);
  const documentRoutes = { cost: 'costs', sale: 'sales', statement: 'supplier-statements', vault: 'vault' };
  const registerRoutes = new Set(Object.values(documentRoutes));
  const overlayRoutes = new Set(['intake', 'duplicate']);
  const roleLabels = { 'business-admin': 'Business admin', 'user-admin': 'User admin', standard: 'Standard' };
  const paths = {
    overview: 'M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z',
    costs: 'M2 3h2l2.4 9h9.8l2-6H5m3 11h.1m7 0h.1',
    sales: 'M3 5h14v10H3zM3 8h14M6 12h3',
    bank: 'M2 7l8-5 8 5zM4 9v6m4-6v6m4-6v6m4-6v6M2 18h16',
    ai: 'M7 2l1.5 4.5L13 8l-4.5 1.5L7 14l-1.5-4.5L1 8l4.5-1.5L7 2zm8 9 1 2.5 2.5 1-2.5 1L15 18l-1-2.5-2.5-1 2.5-1 1-2.5z',
    vault: 'M3 4h14v12H3zM8 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0m0 0H6m6 0h2',
    users: 'M2 17v-2c0-5 10-5 10 0v2m3-12c4 0 4 5 0 5m0 2c2 0 3 2 3 3v2M4 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0z',
    user: 'M4 17v-2c0-5 12-5 12 0v2M7 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0z',
    export: 'M10 2v11m-4-4 4 4 4-4M3 13v4h14v-4',
    history: 'M2 9a8 8 0 1 1 2 7M2 4v5h5m3-4v5l3 2',
    settings: 'M10 2l2 3 3-1 2 3-2 3 2 3-2 3-3-1-2 3-2-3-3 1-2-3 2-3-2-3 2-3 3 1 2-3zM8 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0z',
    collapse: 'M3 4h14v12H3zM8 4v12m5-8-2 2 2 2',
    checklist: 'M3 5l2 2 3-4m2 3h7M3 12l2 2 3-4m2 3h7M10 17h7',
    help: 'M2 10a8 8 0 1 0 16 0 8 8 0 1 0-16 0zm6-3c0-3 6-2 4 1-1 1-2 1-2 3m0 3h.1',
    add: 'M10 4v12M4 10h12',
    lock: 'M5 9h10v8H5zM7 9V6a3 3 0 0 1 6 0v3',
    back: 'M16 10H4m5-5-5 5 5 5',
    menu: 'M3 5h14M3 10h14M3 15h14',
    close: 'M5 5l10 10M15 5 5 15',
    chevron: 'M5 8l5 5 5-5',
  };
  const icon = name => `<svg class="glyph" viewBox="0 0 20 20" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const storageKey = 'dext-business-workspace-v1';
  const compact = matchMedia('(max-width: 690px)');
  const labels = Object.fromEntries([...topRoutes, ...lowerRoutes].map(([route, label]) => [route, label]));

  function loadSession() {
    try { return JSON.parse(sessionStorage.getItem(storageKey)) || {}; }
    catch { return {}; }
  }

  function text(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);
  }

  const session = loadSession();
  const accounts = session.accounts || {};
  let signedOut = Boolean(session.signedOut);
  let collapsed = Boolean(session.collapsed);
  let navOpen = false;
  let scrollTimer;
  let toastTimer;
  let openDialog;
  let handlingArea;
  let activation;
  let currentAccount;

  function frame(route, params = {}) {
    return { route, params, scroll: {}, focus: null };
  }

  function account() {
    return accounts[model.data.actor] ??= { view: {}, stack: [frame('overview')] };
  }

  function accessible(route, params = {}) {
    if (!Object.hasOwn(routes, route) || !routes[route] || !model.can(route) || !params) return false;
    if (route === 'intake') {
      const destination = params.kind === 'bank' ? 'bank' : documentRoutes[params.kind ?? 'cost'];
      return Boolean(destination && model.can('submit') && model.can(destination));
    }
    const reviewRoute = route === 'detail' || route === 'duplicate' || route === 'history';
    const id = route === 'costs' || route === 'sales' ? params.queueItem ?? params.id : params.id;
    if (id == null) return route !== 'detail' && route !== 'duplicate';
    if (!reviewRoute && !registerRoutes.has(route)) return true;
    const item = model.get(id);
    return Boolean(item && model.visible(item) && model.can(documentRoutes[item.kind]) &&
      (reviewRoute ? model.can(route, item) : documentRoutes[item.kind] === route));
  }

  function current() {
    return currentAccount.stack.at(-1);
  }

  const app = {
    get route() { return current().route; },
    get params() { return current().params; },
    get data() { return model.data; },
    get view() { return currentAccount.view; },
    go, back, draw, store, text, notice, dialog, close, csv,
  };
  window.DextApp = app;

  function store() {
    try { sessionStorage.setItem(storageKey, JSON.stringify({ accounts, signedOut, collapsed })); }
    catch { /* The window can continue without session storage. */ }
  }

  function groupFor(route, params) {
    if (route === 'detail') {
      const destination = documentRoutes[model.get(params.id)?.kind];
      return destination === 'supplier-statements' ? 'costs' : destination;
    }
    if (route === 'products-services' && params.scope === 'lists') return route;
    for (const [group, entries] of queueGroups) {
      if (entries.some(entry => entry?.[0] === route)) return group;
    }
    return contextualRoutes.has(route) ? route : '';
  }

  function restoreAccount() {
    currentAccount = account();
    currentAccount.stack = currentAccount.stack.filter(entry => !overlayRoutes.has(entry.route) && accessible(entry.route, entry.params));
    if (!currentAccount.stack.length) currentAccount.stack.push(frame('overview'));
  }

  function locate(key, scope = document) {
    if (!key) return null;
    for (const el of scope.querySelectorAll(`[data-focus="${CSS.escape(key)}"]`)) {
      if (el.getClientRects().length && !el.matches(':disabled') && !el.closest('[inert]')) return el;
    }
    return null;
  }

  function focusState(el) {
    if (!el?.dataset.focus) return null;
    const hasSelection = typeof el.selectionStart === 'number';
    return { key: el.dataset.focus, selection: hasSelection ? [el.selectionStart, el.selectionEnd, el.selectionDirection] : null };
  }

  function focus(state, scope = workspace, preventScroll = true) {
    if (typeof state === 'string') state = { key: state };
    const el = locate(state?.key, scope);
    if (!el) return false;
    el.focus({ preventScroll });
    if (state.selection && typeof el.selectionStart === 'number') el.setSelectionRange(...state.selection);
    return true;
  }

  function isWorkControl(el) {
    return workspace.contains(el) && !el.closest('.account-wrap, [data-nav-toggle], .workspace-back');
  }

  function scrollTargets() {
    const result = [['workspace', workspace]];
    let automatic = 0;
    for (const el of workspace.querySelectorAll('[data-scroll], .table-wrap')) {
      result.push([el.dataset.scroll || `table:${automatic++}`, el]);
    }
    return result;
  }

  function remember(el = document.activeElement) {
    current().scroll = Object.fromEntries(scrollTargets().map(([key, target]) => [key, [target.scrollLeft, target.scrollTop]]));
    if (isWorkControl(el)) current().focus = focusState(el) || current().focus;
  }

  function focusHeading() {
    const heading = workspace.querySelector('h1') || workspace;
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function go(route, params = {}, { replace = false, focusKey } = {}) {
    if (signedOut || !accessible(route, params)) {
      notice('This destination is not available to the current user.');
      return false;
    }
    remember(activation ?? document.activeElement);
    if (overlayRoutes.has(route)) {
      if (route === 'duplicate' && activation?.closest('#appDialog')) close();
      compactNavigation(false, navOpen);
      const area = routes[route];
      const open = route === 'intake' ? area.openIntake : area.openDuplicate;
      const result = withArea(area, () => open(app, params));
      store();
      return result !== false;
    }
    const from = current();
    if (from.route === route && JSON.stringify(from.params) === JSON.stringify(params)) {
      close();
      compactNavigation(false, navOpen);
      if (focusKey) focus(focusKey, document, false);
      return true;
    }
    close(false);
    const stack = currentAccount.stack;
    const next = frame(route, params);
    if (replace) stack[stack.length - 1] = next;
    else stack.push(next);
    compactNavigation(false);
    renderRoute({ moveFocus: true, focusKey });
    store();
    return true;
  }

  function back() {
    close(false);
    remember();
    if (currentAccount.stack.length > 1) currentAccount.stack.pop();
    else if (app.route !== 'overview') currentAccount.stack[0] = frame('overview');
    compactNavigation(false);
    renderRoute({ moveFocus: true });
    store();
  }

  function draw(focusKey) {
    remember();
    renderRoute({ focusKey });
    store();
  }

  function renderRoute({ moveFocus = false, focusKey } = {}) {
    const active = document.activeElement;
    const wasInWork = isWorkControl(active);
    if (!accessible(app.route, app.params)) {
      restoreAccount();
      moveFocus = true;
    }
    renderNav();
    workspace.innerHTML = routes[app.route].render(app);
    renderWorkspaceHeading();
    const state = current();
    for (const [key, el] of scrollTargets()) el.scrollTo(...(state.scroll[key] ?? [0, 0]));
    if ($('appDialog').open) return;
    if (focusKey && focus(focusKey, document, true)) return;
    if (moveFocus || wasInWork) {
      if (!focus(state.focus)) focusHeading();
    } else if (!active.isConnected) {
      const shellFocus = active.closest('.account-wrap') ? 'account' : focusState(active);
      if (!focus(shellFocus, document) && !focus(state.focus)) focusHeading();
    }
  }

  function renderWorkspaceHeading() {
    const title = workspace.querySelector('h1');
    const detail = workspace.querySelector('.rv-top');
    let heading = detail || title.closest('.heading');
    const body = document.createElement('div');
    body.className = 'workspace-heading-body';
    if (heading) {
      body.append(...heading.childNodes);
    } else {
      heading = document.createElement('div');
      title.before(heading);
      body.append(title);
    }
    heading.classList.add('workspace-heading');
    const opener = `<button type="button" class="compact-navigation icon-button" data-nav-toggle data-focus="compact-navigation" aria-label="${navOpen ? 'Hide' : 'Show'} navigation" aria-controls="appNavigation" aria-expanded="${navOpen}">${icon('menu')}</button>`;
    if (detail) {
      body.querySelector('.rv-top-main').insertAdjacentHTML('afterbegin', opener);
    } else {
      const { route, params } = current();
      const showBack = route !== 'overview' && route !== 'detail' &&
        ((route !== 'costs' && route !== 'sales') || params.queueItem != null);
      const group = document.createElement('div');
      group.className = 'workspace-title';
      title.before(group);
      group.insertAdjacentHTML('afterbegin', opener + (showBack ? `<button type="button" class="workspace-back" data-route="back" data-focus="workspace-back" aria-label="Back" title="Back">${icon('back')}<span>Back</span></button>` : ''));
      group.append(title);
    }
    heading.append(body);
    const active = model.data.users.find(user => user.id === model.data.actor);
    heading.insertAdjacentHTML('beforeend', `
      <div class="account-wrap"><button type="button" class="account-button" data-account data-focus="account" aria-label="Account: ${text(active.name)}" aria-expanded="false" aria-controls="accountOptions" title="Account">${icon('user')}${icon('chevron')}</button>
        <div class="account-menu" id="accountOptions" hidden><p class="menu-heading">Switch study account</p>${accountButtons()}<hr><button type="button" data-logout>Sign out</button></div>
      </div>`);
  }

  function routeRow({ route, label, params, selected, glyph, count, focusKey, replace }) {
    if (!accessible(route, params)) return '';
    const locked = glyph && route === 'payments' && !app.data.settings?.paymentsEnabled;
    return `<button type="button" class="rail-row" data-route="${text(route)}" ${params ? `data-params="${text(JSON.stringify(params))}"` : ''} ${replace ? 'data-replace' : ''} data-focus="${text(focusKey)}" aria-label="${text(label)}${locked ? ' (locked)' : ''}" title="${text(label)}" ${selected ? 'aria-current="page"' : ''}>${glyph ? icon(glyph) : ''}<span class="rail-label">${text(label)}</span>${count != null ? `<span class="context-count" aria-hidden="true">${count}</span>` : ''}${locked ? `<span class="rail-marker">${icon('lock')}</span>` : ''}</button>`;
  }

  function primaryRows(entries, currentRoute) {
    return entries.map(([route, label, glyph]) => routeRow({
      route, label, glyph, selected: currentRoute === route, focusKey: `rail-${route}`,
    })).join('');
  }

  function contextRows(group) {
    const entries = queueSections[group];
    let sections;
    if (entries) {
      let inboxCount = 0;
      for (const item of model.items(group === 'costs' ? 'cost' : 'sale')) {
        if (item.lane === 'inbox') inboxCount++;
      }
      sections = entries.map(entry => entry && {
        route: entry[0], label: entry[1],
        selected: app.route === entry[0] || app.route === 'detail' && entry[0] === group,
        count: entry[0] === group ? inboxCount : null,
      });
    } else if (group) sections = routes[group].sections?.(app);
    let rows = '', separator = false;
    for (const entry of sections ?? []) {
      if (!entry) { separator = Boolean(rows); continue; }
      const focusKey = `section-${group}-${entry.route}-${JSON.stringify(entry.params ?? {})}`;
      const row = routeRow({ ...entry, focusKey, replace: entry.route === app.route });
      if (row) {
        rows += (separator ? '<hr>' : '') + row;
        separator = false;
      }
    }
    return rows;
  }

  function renderNav() {
    const { route, params } = current();
    const group = groupFor(route, params);
    const selected = group === 'products-services' ? 'settings' : group || route;
    const context = contextRows(group);
    const name = labels[selected] || '';
    const businessName = app.data.settings.profile?.name || app.data.connection.organisation;
    const intakeKind = { sales: 'sale', bank: 'bank', vault: 'vault' }[group] ??
      (route === 'supplier-statements' ? 'statement' : 'cost');
    const rail = $('appNavigation');
    const navScroll = rail.scrollTop;
    $('businessApp').classList.toggle('rail-collapsed', collapsed);
    rail.innerHTML = `
      <div class="business-context"><span class="business-name">${text(businessName)}</span><button type="button" class="compact-navigation icon-button" data-nav-toggle data-focus="compact-navigation-close" aria-label="Close navigation" aria-controls="appNavigation">${icon('close')}</button></div>
      <button type="button" class="button outline add-documents" data-route="intake" data-params="${text(JSON.stringify({ kind: intakeKind }))}" data-focus="rail-intake" aria-label="Add documents">${icon('add')}<span class="rail-label">Add documents</span></button>
      <div class="rail-group" role="group" aria-label="Workspaces">${primaryRows(topRoutes, selected)}</div>
      ${context ? `<div class="compact-sections" role="group" aria-label="${name} sections"><h2>${name}</h2>${context}</div>` : ''}
      <div class="rail-group secondary" role="group" aria-label="Business administration">${primaryRows(lowerRoutes, selected)}
        <button type="button" class="rail-row" data-help data-focus="help" aria-label="Help" title="Help">${icon('help')}<span class="rail-label">Help</span></button>
        <button type="button" class="rail-row desktop-collapse" data-collapse data-focus="collapse" aria-label="${collapsed ? 'Expand' : 'Collapse'} navigation">${icon('collapse')}<span class="rail-label">${collapsed ? 'Expand' : 'Collapse'}</span></button>
      </div>`;
    rail.scrollTop = navScroll;
    const secondary = $('contextNavigation');
    const contextScroll = secondary.scrollTop;
    secondary.hidden = !context;
    secondary.setAttribute('aria-label', context ? `${name} sections` : 'Workspace sections');
    secondary.innerHTML = context ? `<h2 class="context-title">${name.toUpperCase()}</h2>${context}` : '';
    secondary.scrollTop = contextScroll;
  }

  function accountButtons() {
    return model.data.users.filter(user => user.login && user.active).map(user => `<button type="button" data-account="${text(user.id)}" ${user.id === model.data.actor && !signedOut ? 'aria-current="true"' : ''}><span>${text(user.name)}</span><small>${roleLabels[user.role] || text(user.role)}${user.id === model.data.actor && !signedOut ? ' ✓' : ''}</small></button>`).join('');
  }

  function openAccount(show, returnFocus = false) {
    const options = $('accountOptions');
    const trigger = locate('account');
    options.hidden = !show;
    trigger.setAttribute('aria-expanded', String(show));
    if (show) (options.querySelector('[aria-current]') || options.querySelector('button')).focus();
    else if (returnFocus) trigger.focus();
  }

  function switchAccount(id) {
    close(false);
    remember();
    model.setActor(id);
    if (model.data.actor !== id) {
      notice('This account cannot sign in.');
      return;
    }
    restoreAccount();
    signedOut = false;
    compactNavigation(false);
    renderSession(true);
    store();
  }

  function renderSession(moveFocus = false) {
    $('businessApp').hidden = signedOut;
    document.querySelector('[data-skip]').hidden = signedOut;
    const signIn = $('localSignIn');
    signIn.hidden = !signedOut;
    if (!signedOut) {
      renderRoute({ moveFocus });
      return;
    }
    signIn.innerHTML = `<div class="sign-in-card"><h1>Sign in to Foxbridge Studio</h1><p>Choose a study account to continue. The study does not sign in to Dext or accept credentials.</p><div class="sign-in-options">${accountButtons()}</div></div>`;
    signIn.querySelector('button')?.focus();
  }

  function compactNavigation(show, returnFocus = false) {
    navOpen = show && compact.matches;
    $('businessApp').classList.toggle('nav-open', navOpen);
    const opener = workspace.querySelector('[data-focus="compact-navigation"]');
    opener?.setAttribute('aria-expanded', String(navOpen));
    opener?.setAttribute('aria-label', `${navOpen ? 'Hide' : 'Show'} navigation`);
    if (navOpen) {
      const rail = $('appNavigation');
      (rail.querySelector('.compact-sections [aria-current]') || rail.querySelector('[aria-current]') || locate('rail-intake', rail))?.focus();
    }
    else if (returnFocus) opener?.focus();
  }

  function toggleRail() {
    if (compact.matches) {
      compactNavigation(!navOpen, true);
      return;
    }
    const active = focusState(document.activeElement);
    collapsed = !collapsed;
    renderNav();
    if (!workspace.contains(document.activeElement)) focus(focusState(activation) || active || 'collapse', document);
    store();
  }

  function notice(value) {
    const output = $('appToast');
    clearTimeout(toastTimer);
    output.textContent = String(value ?? '');
    toastTimer = setTimeout(() => { output.textContent = ''; }, 6500);
  }

  function withArea(area, action) {
    const previous = handlingArea;
    handlingArea = area;
    try { return action(); }
    finally { handlingArea = previous; }
  }

  function dialog(title, html, focusKey, area = handlingArea ?? openDialog?.area ?? routes[app.route]) {
    const element = $('appDialog');
    const heading = $('appDialogTitle');
    const body = $('appDialogBody');
    const keepScroll = element.open && heading.textContent === title;
    if (!element.open) {
      const el = activation?.getClientRects().length ? activation : document.activeElement;
      openDialog = { node: el, focus: focusState(el), area };
    } else openDialog.area = area;
    heading.textContent = title;
    const scroll = keepScroll ? [element.scrollLeft, element.scrollTop] : [0, 0];
    const previousFocus = keepScroll && focusState(document.activeElement);
    body.innerHTML = html;
    if (!element.open) element.showModal();
    element.scrollTo(...scroll);
    if (!focus(focusKey || previousFocus, element, !focusKey)) {
      (element.querySelector('[autofocus]') || element.querySelector('[data-close]')).focus();
    }
  }

  function dialogClosed(returnFocus) {
    const origin = openDialog;
    openDialog = undefined;
    if (!origin || !returnFocus) return;
    if (origin.node !== document.body && origin.node?.isConnected && origin.node.getClientRects().length && !origin.node.disabled && !origin.node.closest('[inert]')) origin.node.focus({ preventScroll: true });
    else if (!focus(origin.focus, document) && !focus(current().focus)) focusHeading();
    if (document.activeElement.closest('.ds-papers')) document.activeElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function close(returnFocus = true) {
    const element = $('appDialog');
    if (!element.open) return;
    element.close();
    dialogClosed(returnFocus);
  }

  function csv(name, rows) {
    const parts = rows.map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','));
    const url = URL.createObjectURL(new Blob([parts.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = String(name).endsWith('.csv') ? name : `${name}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function dispatch(kind, el, event) {
    const dialog = $('appDialog');
    const area = dialog.open ? (dialog.contains(el) ? openDialog?.area : null) : routes[app.route];
    if (!area?.[kind]) return;
    return withArea(area, () => kind === 'key' ? area.key(app, event) : area[kind](app, el, event));
  }

  const isAreaControl = el => workspace.contains(el) || $('appDialogBody').contains(el);

  function linkParams(el) {
    try {
      const params = JSON.parse(el.dataset.params || '{}');
      if (!params || typeof params !== 'object' || Array.isArray(params)) return null;
      if (el.dataset.id) params.id = el.dataset.id;
      return params;
    } catch { return null; }
  }

  function activate(el, event) {
    if (el.hasAttribute('data-skip')) {
      event.preventDefault();
      compactNavigation(false);
      workspace.focus();
      return;
    }
    if (el.hasAttribute('data-account')) {
      if (el.dataset.account) {
        if (!signedOut && el.dataset.account === model.data.actor) openAccount(false, true);
        else switchAccount(el.dataset.account);
      } else openAccount($('accountOptions').hidden, true);
    } else if (el.hasAttribute('data-logout')) {
      close(false);
      remember();
      signedOut = true;
      renderSession();
      store();
    } else if (el.hasAttribute('data-close')) close();
    else if (el.hasAttribute('data-nav-toggle')) compactNavigation(!navOpen, true);
    else if (el.hasAttribute('data-collapse')) toggleRail();
    else if (el.hasAttribute('data-help')) {
      if (navOpen) compactNavigation(false, true);
      dialog('Help', '<p>Start in Costs or Sales to enter, review or file a document. Submission history can locate and recover removed Costs and Sales submissions.</p><div class="dialog-actions"><button class="button" data-route="history">Submission history</button><button class="button primary" data-route="costs">Costs inbox</button></div>', undefined, null);
    } else if (el.dataset.route) {
      event.preventDefault();
      if (el.dataset.route === 'back') { back(); return; }
      const params = linkParams(el);
      if (!params) { notice('This destination is not available.'); return; }
      go(el.dataset.route, params, { replace: el.hasAttribute('data-replace'), focusKey: el.hasAttribute('data-replace') ? el.dataset.focus : undefined });
    } else if (el.hasAttribute('data-click') && isAreaControl(el)) {
      if (workspace.contains(el)) remember(el);
      dispatch('click', el, event);
      store();
    }
  }

  document.addEventListener('click', event => {
    const target = event.target;
    if (!signedOut && !$('accountOptions').hidden && !target.closest('.account-wrap')) openAccount(false);
    if (navOpen && !target.closest('#appNavigation, [data-nav-toggle]')) compactNavigation(false);
    const el = target.closest('button, a, [data-click], [data-close], [data-route]');
    if (!el || el.disabled) return;
    activation = el;
    try { activate(el, event); }
    finally { activation = undefined; }
  });

  document.addEventListener('focusin', event => {
    if (!signedOut && !$('accountOptions').hidden && !event.target.closest('.account-wrap')) openAccount(false);
    if (navOpen && !event.target.closest('#appNavigation, [data-nav-toggle]')) compactNavigation(false);
  });

  for (const type of ['input', 'change', 'submit']) {
    document.addEventListener(type, event => {
      const el = event.target.closest(`[data-${type}]`);
      if (!el || !isAreaControl(el)) return;
      if (type === 'submit') event.preventDefault();
      dispatch(type, el, event);
      if (type !== 'submit') remember();
      store();
    });
  }

  for (const type of ['focusin', 'keyup', 'pointerup', 'select']) {
    workspace.addEventListener(type, event => {
      const state = isWorkControl(event.target) && focusState(event.target);
      if (state) {
        current().focus = state;
        store();
      }
    });
  }
  workspace.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => { remember(); store(); }, 150);
  }, true);
  addEventListener('pagehide', () => { if (!signedOut) remember(); store(); });

  document.addEventListener('keydown', event => {
    if (signedOut || event.isComposing) return;
    const dialog = $('appDialog');
    if (event.key === 'Escape' && !dialog.open) {
      if (!$('accountOptions').hidden) { event.preventDefault(); openAccount(false, true); return; }
      if (navOpen) { event.preventDefault(); compactNavigation(false, true); return; }
    }
    if (dispatch('key', event.target, event) === true || event.defaultPrevented) return;
    const editable = event.target.closest('input, textarea, select, [contenteditable]');
    if (!editable && !dialog.open && (event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === 'b') {
      event.preventDefault();
      if (!event.repeat) toggleRail();
      return;
    }
  });
  $('appDialog').addEventListener('cancel', event => { event.preventDefault(); close(); });
  $('appDialog').addEventListener('close', () => { if (!$('appDialog').open) dialogClosed(true); });
  compact.addEventListener('change', () => {
    const active = document.activeElement;
    if (navOpen && !compact.matches) compactNavigation(false);
    if (!signedOut && compact.matches && active.closest('#appNavigation, #contextNavigation')) focus('compact-navigation');
    else if (!compact.matches && active.matches('[data-nav-toggle]')) focusHeading();
  });

  restoreAccount();
  renderSession(!signedOut && (app.route !== 'overview' || Boolean(current().focus)));
  if (window.parent === window) return;
  const params = new URLSearchParams(location.search);
  if (params.get('studio') !== '1' || !params.get('instance')?.trim()) return;

  const bridge = document.createElement('script');
  bridge.src = '../../studio/app-bridge.js';
  bridge.addEventListener('load', () => {
    window.StudioApp?.connect({
      id: 'receipt-library',
      onState({ visible }) {
        if (!visible) store();
      },
    });
  }, { once: true });
  document.head.append(bridge);
})();
