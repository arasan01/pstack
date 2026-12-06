(() => {
  'use strict';

  const model = window.CashbookModel;
  const chromeRoot = document.getElementById('chrome');
  const main = document.getElementById('main');
  const status = document.getElementById('notice');
  const routes = new Map();
  const drafts = new Map();
  const stores = new Map();
  const positions = new Map();
  const departures = new Map();
  const storagePrefix = 'cashbook-study:v1:';
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  let current;
  let drawChrome;
  let noticeTimeout;
  let hostState = Object.freeze({ active: true, visible: true });
  let orgId = model.organizations[0].id;

  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => escapes[character]);
  }

  function readStorage(key) {
    try { return localStorage.getItem(storagePrefix + key); }
    catch { return null; }
  }

  function writeStorage(key, value) {
    try { localStorage.setItem(storagePrefix + key, value); }
    catch { notice('Changes are saved for this window only. Browser storage is unavailable.'); }
  }

  function freeze(object) {
    if (object && typeof object === 'object' && !Object.isFrozen(object)) {
      for (const value of Object.values(object)) freeze(value);
      Object.freeze(object);
    }
    return object;
  }

  function loadOrganization(id) {
    const stored = readStorage(id);
    if (stored) {
      try {
        const data = JSON.parse(stored);
        if (data.org?.id === id && Array.isArray(data.docs) && Array.isArray(data.transactions)) return freeze(data);
      } catch {
        // A damaged local snapshot is not a valid organization file.
      }
    }
    return freeze(model.create(id));
  }

  function data() {
    if (!stores.has(orgId)) stores.set(orgId, loadOrganization(orgId));
    return stores.get(orgId);
  }

  function change(mutate) {
    const next = structuredClone(data());
    const result = mutate(next);
    const snapshot = JSON.stringify(next);
    stores.set(orgId, freeze(next));
    writeStorage(orgId, snapshot);
    return result;
  }

  function href(name, params = {}) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    }
    query.sort();
    const search = query.toString();
    return `#${encodeURIComponent(name)}${search ? `?${search}` : ''}`;
  }

  function readRoute() {
    const hash = location.hash.slice(1);
    const separator = hash.indexOf('?');
    const path = separator < 0 ? hash : hash.slice(0, separator);
    const query = separator < 0 ? '' : hash.slice(separator + 1);
    const name = path || 'home';
    const params = Object.fromEntries(new URLSearchParams(query));
    return { name, params, key: `${orgId}:${href(name, params)}` };
  }

  function go(name, params) {
    const hash = href(name, params);
    if (location.hash === hash) navigate();
    else location.hash = hash;
  }

  function useOrg(id) {
    if (!model.organizations.some(company => company.id === id) || id === orgId) return;
    orgId = id;
    writeStorage('active-organization', id);
    go('home');
  }

  function render(focusSelector) {
    const route = current;
    drawChrome?.(chromeRoot, route);
    delete main.dataset.area;
    main.replaceChildren();
    const view = routes.get(route.name);
    if (view) view(main, route);
    else main.innerHTML = '<section class="page"><h1>Page not found</h1><p><a href="#home">Return to Home</a></p></section>';
    const heading = main.querySelector('h1');
    heading?.setAttribute('tabindex', '-1');
    document.title = heading ? `${heading.textContent.trim()} · Cashbook` : 'Cashbook';
    if (focusSelector) main.querySelector(focusSelector)?.focus();
  }

  function navigate() {
    const next = readRoute();
    const previous = current;
    if (previous?.key === next.key) return;
    if (previous) positions.set(previous.key, window.scrollY);
    current = next;
    render();
    if (!previous) return;
    if (!main.contains(document.activeElement)) {
      const departure = departures.get(next.key);
      const trigger = departure?.destination === previous.key &&
        [...main.querySelectorAll('a[href]')].find(link =>
          link.getAttribute('href') === departure.href && link.textContent.trim() === departure.label);
      (trigger || main.querySelector('h1') || main).focus({ preventScroll: true });
    }
    window.scrollTo(0, positions.get(next.key) ?? 0);
  }

  function notice(text) {
    window.clearTimeout(noticeTimeout);
    status.textContent = text;
    noticeTimeout = window.setTimeout(() => { status.textContent = ''; }, 6000);
  }

  function date(iso) {
    return iso ? dateFormat.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : '';
  }

  window.CB = Object.freeze({
    today: model.today,
    route(name, view) { routes.set(name, view); },
    chrome(view) { drawChrome = view; },
    go, href, render, notice, escape, date, data, change, useOrg,
    orgs: () => model.organizations,
    money: value => moneyFormat.format(value / 100),
    cents: model.cents,
    lineTotal: model.lineTotal,
    docTotal: model.docTotal,
    paid: (doc, asOf) => model.paid(data(), doc, asOf),
    allocatedCredit: (doc, asOf) => model.allocatedCredit(data(), doc, asOf),
    due: (doc, asOf) => model.due(data(), doc, asOf),
    docStatus: doc => model.docStatus(data(), doc),
    isLocked: date => Boolean(date && date <= (data().preferences.accounting.lockDate || '')),
    id: prefix => `${prefix}-${crypto.randomUUID()}`,
    get host() { return hostState; },
    get ui() {
      const key = current?.key ?? readRoute().key;
      if (!drafts.has(key)) drafts.set(key, {});
      return drafts.get(key);
    },
  });

  document.addEventListener('DOMContentLoaded', () => {
    const selected = readStorage('active-organization');
    if (model.organizations.some(company => company.id === selected)) orgId = selected;
    history.scrollRestoration = 'manual';
    document.getElementById('skip-content').addEventListener('click', event => {
      event.preventDefault();
      main.focus();
    });
    main.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const href = link.getAttribute('href');
      const [name, query] = href.slice(1).split('?');
      if (!routes.has(name)) return;
      const key = `${orgId}:${CB.href(name, Object.fromEntries(new URLSearchParams(query)))}`;
      departures.set(current.key, { destination: key, href, label: link.textContent.trim() });
    });
    window.addEventListener('hashchange', navigate);
    navigate();
    if (window.parent === window) return;
    const params = new URLSearchParams(location.search);
    if (params.get('studio') !== '1' || !params.get('instance')?.trim()) return;

    const bridge = document.createElement('script');
    bridge.src = '../../studio/app-bridge.js';
    bridge.addEventListener('load', () => window.StudioApp?.connect({
      id: 'cashbook',
      onState(state) {
        hostState = Object.freeze(state);
        document.documentElement.toggleAttribute('data-host-inactive', !state.active);
        document.documentElement.toggleAttribute('data-host-hidden', !state.visible);
      },
    }), { once: true });
    document.head.append(bridge);
  });
})();
