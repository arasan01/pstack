(() => {
  'use strict';
  const app = window.CohortLens;
  const byId = id => document.getElementById(id);
  const root = byId('workspace');
  const side = byId('project-navigation');
  const navToggle = byId('nav-toggle');
  const compact = matchMedia('(max-width: 760px)');
  const dialog = byId('action-dialog');
  const form = byId('dialog-form');
  const error = byId('dialog-error');
  const notification = byId('notifications');
  let activeRoute;
  let afterRender;
  let onSubmit;
  let opener;
  let toastTimer;

  function routeURL(route) {
    const params = new URLSearchParams({ view: route.view, project: route.project, scope: route.scope });
    if (route.id) params.set('id', route.id);
    return `#${params}`;
  }
  function readRoute() {
    if (history.state?.route) return history.state.route;
    const hash = new URLSearchParams(location.hash.slice(1));
    const project = hash.get('project');
    return {
      view: Object.hasOwn(app.views, hash.get('view')) ? hash.get('view') : 'home',
      id: hash.get('id'), project: Object.hasOwn(app.state.projects, project) ? project : app.state.projectId,
      scope: hash.get('scope') ?? app.state.viewId,
      visit: app.id('visit'),
    };
  }
  function focusKey() { return document.activeElement?.dataset.focus; }
  function restoreFocus(key) {
    if (!key) return false;
    const target = document.querySelector(`[data-focus="${CSS.escape(key)}"]`);
    if (!target || target.closest('[inert]')) return false;
    target.focus({ preventScroll: true });
    return document.activeElement === target;
  }
  function headingFocus() {
    const title = root.querySelector('h1') ?? root;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
  function render(route, key, scroll = 0, keepFocus = false) {
    const wasInside = root.contains(document.activeElement) || side.contains(document.activeElement);
    app.state.projectId = route.project;
    app.state.viewId = route.scope;
    activeRoute = route;
    afterRender?.();
    afterRender = null;
    app.sidebar(side);
    byId('compact-project').textContent = app.project().title;
    root.replaceChildren();
    const cleanup = (app.views[route.view] ?? app.views.home)(root, route);
    if (typeof cleanup === 'function') afterRender = cleanup;
    root.scrollTop = scroll;
    if (!restoreFocus(key) && (!keepFocus || wasInside)) headingFocus();
  }
  function go(view, id, params) {
    const historyState = history.state ?? {};
    const actionFocus = document.activeElement;
    const key = dialog.contains(actionFocus) ? opener?.key : focusKey();
    history.replaceState({ ...historyState, route: activeRoute, scroll: root.scrollTop, focus: key }, '', routeURL(activeRoute));
    const route = { view, id, params, project: app.state.projectId, scope: app.state.viewId, visit: app.id('visit') };
    history.pushState({ route, previous: true }, '', routeURL(route));
    setNavigation(false);
    render(route);
    app.save();
  }
  function switchContext(project, scope, { reset = project !== activeRoute.project } = {}) {
    const current = history.state ?? {};
    const key = dialog.open ? opener?.key : focusKey();
    const route = reset ? { project, scope, view: 'home', visit: app.id('visit') } : { ...activeRoute, project, scope };
    const scroll = reset ? 0 : root.scrollTop;
    history.replaceState({ ...current, route, scroll, focus: key, previous: !reset && current.previous }, '', routeURL(route));
    setNavigation(false);
    render(route, reset ? undefined : key, scroll);
    app.save();
  }
  function back() {
    if (history.state?.previous) history.back();
    else go('home');
  }
  function refresh(key = focusKey()) {
    if (dialog.open && key) opener.nextFocus = key;
    render(activeRoute, key, root.scrollTop, true);
  }
  function setNavigation(open) {
    const expanded = compact.matches && open;
    navToggle.setAttribute('aria-expanded', String(expanded));
    side.toggleAttribute('data-open', expanded);
    side.inert = compact.matches && !expanded;
    root.inert = expanded;
    if (expanded) side.querySelector('button, a')?.focus();
  }
  function notify(message) {
    clearTimeout(toastTimer);
    notification.textContent = message;
    toastTimer = setTimeout(() => { notification.textContent = ''; }, 4200);
  }
  function actionDialog(title, fields, handler, submit = 'Save') {
    if (dialog.open) return;
    opener = { node: document.activeElement, key: focusKey(), route: activeRoute };
    byId('dialog-title').textContent = title;
    byId('dialog-fields').innerHTML = fields;
    byId('dialog-submit').textContent = submit;
    onSubmit = handler;
    error.hidden = true;
    dialog.showModal();
    byId('dialog-fields').querySelector('[autofocus], input, select, textarea, button')?.focus();
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const message = onSubmit(new FormData(form), form);
    if (typeof message === 'string') {
      error.textContent = message;
      error.hidden = false;
    } else if (message !== false) dialog.close();
  });
  for (const id of ['dialog-close', 'dialog-cancel']) byId(id).addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const request = opener;
    opener = null;
    if (request?.route === activeRoute && request.nextFocus && restoreFocus(request.nextFocus)) return;
    if (request?.route === activeRoute) {
      if (request.node?.isConnected && !request.node.closest('[inert]')) request.node.focus({ preventScroll: true });
      if (document.activeElement === request.node || restoreFocus(request.key)) return;
    }
    if (!root.contains(document.activeElement)) headingFocus();
  });
  navToggle.addEventListener('click', () => setNavigation(!side.hasAttribute('data-open')));
  document.querySelector('.skip-link').addEventListener('click', event => {
    event.preventDefault();
    setNavigation(false);
    root.focus();
  });
  compact.addEventListener('change', () => {
    const focused = side.contains(document.activeElement);
    setNavigation(false);
    if (focused && compact.matches) navToggle.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || dialog.open) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      app.openSearch();
    } else if (event.key === 'Escape' && side.hasAttribute('data-open')) {
      setNavigation(false);
      navToggle.focus();
    }
  });
  window.addEventListener('popstate', () => {
    if (dialog.open) dialog.close();
    setNavigation(false);
    render(readRoute(), history.state?.focus, history.state?.scroll);
    app.save();
  });

  Object.assign(app, { go, back, switchContext, refresh, notify, dialog: actionDialog, route: () => activeRoute });
  const initialRoute = readRoute();
  history.replaceState({ ...history.state, route: initialRoute }, '', routeURL(initialRoute));
  setNavigation(false);
  render(initialRoute);

  if (window.parent === window) return;
  const studio = new URLSearchParams(location.search);
  if (studio.get('studio') !== '1' || !studio.get('instance')?.trim()) return;

  const bridge = document.createElement('script');
  bridge.src = '../../studio/app-bridge.js';
  bridge.addEventListener('load', () => window.StudioApp?.connect({
    id: 'cohort-lens',
    onState(detail) {
      document.dispatchEvent(new CustomEvent('cohort:visibility', { detail }));
    },
  }), { once: true });
  document.head.append(bridge);
})();
