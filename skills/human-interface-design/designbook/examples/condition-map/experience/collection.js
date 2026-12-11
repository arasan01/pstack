(() => {
  const CM = window.CM;
  const {store} = CM;
  const root = document.querySelector('#cm-view');
  const search = document.querySelector('#cm-search');
  const dialog = document.querySelector('#cm-dialog');
  const notice = document.querySelector('#cm-notice');
  const profile = document.querySelector('#cm-profile');
  const dateFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
  const h = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
  const paths = {
    reports: '<path d="M7 2h8l4 4v16H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM14 2v5h5M8 12h8m-8 4h8"/>',
    groups: '<path d="M3 6h7l2 2h9v12H3z"/>',
    organisation: '<path d="M4 21h16M6 21V5h12v16M9 9h1m4 0h1m-6 4h1m4 0h1m-3 8v-4"/>',
    share: '<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2m0-16a3 3 0 0 1 0 6m2 4a4 4 0 0 1 4 4v2"/>',
    edit: '<path d="m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4"/>',
    archive: '<path d="M4 8h16v13H4zM3 3h18v5H3zm6 10h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    import: '<path d="M4 14v6h16v-6M12 3v12m-4-4 4 4 4-4"/>',
    filter: '<path d="M4 5h16m-13 7h10m-7 7h4"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    back: '<path d="m15 6-6 6 6 6"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    history: '<path d="M4 13a8 8 0 1 1 3 6M4 5v8h7m1-5v5l3 2"/>'
  };
  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
  }

  const scopes = [
    ['all', 'All reports', 'reports'], ['my', 'My reports', 'user'], ['organisation', 'My organisation’s reports', 'organisation'],
    ['shared', 'Shared with me', 'share'], ['drafts', 'My drafts', 'edit'], ['archive', 'Archive', 'archive']
  ];
  const defaultRoute = {screen: 'collection', scope: 'all', groupId: null, reportId: null, section: null, mode: null, imageId: null, versionId: null};
  const sections = {report: 'summary', wizard: 'details', image: null};
  const modes = {report: 'view', wizard: 'update', image: 'draft'};
  const collectionViews = new Map();
  let contactSheet = true;
  const draftRoutes = new Map();
  let collectionRoute = defaultRoute;
  let route = defaultRoute;
  let noticeTimer;
  let storageWarning = '';
  let groupsExpanded = true;
  let railExpanded = false;

  const isCollection = () => route.screen === 'collection';
  const scopeKey = () => route.scope === 'group' ? `group:${route.groupId}` : route.scope;
  function view() {
    const key = scopeKey();
    if (!collectionViews.has(key)) collectionViews.set(key, {query: '', medium: '', status: '', sort: 'date', direction: -1, filtering: false, selected: new Set(), x: 0, y: 0, focus: ''});
    return collectionViews.get(key);
  }
  function rememberCollection() {
    const grid = root.querySelector('.cm-grid-scroll');
    if (!grid) return;
    Object.assign(view(), {x: grid.scrollLeft, y: grid.scrollTop, focus: document.activeElement?.dataset.focus || ''});
  }
  function rememberDraft() {
    if (route.screen !== 'wizard' && (route.screen !== 'image' || route.mode === 'readonly')) return;
    const draft = store.getDraft(route.reportId);
    if (draft) draftRoutes.set(draft.id, route);
  }
  function refresh(restoreFocus = false) {
    root.dataset.screen = route.screen;
    search.value = isCollection() ? view().query : '';
    if (isCollection()) renderCollection(restoreFocus);
    else if (route.screen === 'image') CM.renderImage(root, route);
    else CM.renderReport(root, route);
  }
  function navigate(next, options = {}) {
    const leftCollection = isCollection();
    if (leftCollection) rememberCollection();
    rememberDraft();
    if (dialog.open) dialog.close();
    route = next;
    if (isCollection()) collectionRoute = route;
    if (options.record !== false) history.pushState({conditionMap: route}, '');
    refresh(isCollection() && !leftCollection);
    if (isCollection() && (leftCollection || !root.contains(document.activeElement))) root.querySelector('h1').focus({preventScroll: true});
    if ((leftCollection || options.focusHeading) && (route.screen === 'report' || route.screen === 'wizard') && !root.contains(document.activeElement)) {
      const heading = root.querySelector('h1');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({preventScroll: true});
      }
    }
  }
  function go(patch) {
    if (patch.screen && patch.screen !== route.screen) {
      if (patch.screen === 'collection') navigate({...collectionRoute, ...patch});
      else navigate({...defaultRoute, reportId: route.reportId, section: sections[patch.screen], mode: modes[patch.screen], ...patch});
    } else navigate({...route, ...patch});
  }
  function resumeDraft(reportId) {
    const report = store.getReport(reportId);
    if (!report?.draft || !store.canEdit(report)) return;
    const saved = draftRoutes.get(report.draft.id);
    const next = saved || {...defaultRoute, screen: 'wizard', reportId, section: sections.wizard, mode: report.versions.length ? modes.wizard : 'create'};
    navigate(next.screen === 'wizard' && next.section === 'images' ? {...next, restoreImageFocus: true} : next, {focusHeading: true});
  }
  function notify(text) {
    if (text.startsWith('Changes are kept in this window.')) storageWarning = text;
    notice.textContent = storageWarning && text !== storageWarning ? `${text} ${storageWarning}` : text;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 4800);
  }
  Object.assign(CM, {getCollectionRoute: () => ({...collectionRoute}), go, resumeDraft, refresh, notify, html: h, icon, backToCollection: () => navigate(collectionRoute)});
  Object.defineProperty(CM, 'route', {get: () => route});

  function action(label, command, symbol, extra = '') {
    return `<button type="button" class="cm-button ${extra}" data-action="${command}">${symbol ? icon(symbol) : ''}${h(label)}</button>`;
  }
  function matchesScope(report) {
    if (route.scope === 'archive') return report.archived;
    if (report.archived) return false;
    switch (route.scope) {
      case 'my': return report.owner === store.me;
      case 'organisation': return report.organisation === store.organisation;
      case 'shared': return report.shared;
      case 'drafts': return report.draft?.author === store.me;
      case 'group': return report.groups.includes(route.groupId);
      default: return true;
    }
  }
  const displaySnapshot = report => route.scope === 'drafts' ? report.draft : report.versions.at(-1) || report.draft;
  const statusOf = report => report.archived ? 'Archived' : !report.versions.length || route.scope === 'drafts' ? 'Draft' : report.draft ? 'Draft in progress' : 'Published';
  const columns = [['title', 'Title'], ['maker', 'Artist'], ['accession', 'ID'], ['medium', 'Media'], ['date', 'Last update'], ['author', 'Updated by']];
  const scopedEntries = () => store.listReports().filter(matchesScope).map(report => ({report, snap: displaySnapshot(report)}));
  const collator = new Intl.Collator('en', {numeric: true, sensitivity: 'base'});
  function sortedEntries(entries) {
    const {query, medium, status, sort, direction} = view();
    const tokens = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    return entries.filter(({report, snap}) => {
      if (medium && snap.template !== medium || status && statusOf(report) !== status) return false;
      if (!tokens.length) return true;
      const text = [snap.details.title, snap.details.maker, snap.details.accession, snap.details.lender, snap.template, snap.media.medium, snap.author, ...store.listGroups().filter(group => report.groups.includes(group.id)).map(group => group.name)].join(' ').toLocaleLowerCase();
      return tokens.every(token => text.includes(token));
    }).sort((a, b) => {
      const key = ({snap}) => sort === 'date' ? snap.savedAt : sort === 'medium' ? snap.template : sort === 'author' ? snap.author : snap.details[sort];
      return (collator.compare(key(a), key(b)) || collator.compare(a.report.id, b.report.id)) * direction;
    });
  }
  function rail() {
    const groups = store.listGroups();
    return `<nav class="cm-collection-nav${railExpanded ? ' is-open' : ''}" aria-label="Report collections">
      ${scopes.map(([key, label, glyph]) => `<button type="button" data-scope="${key}" data-focus="scope:${key}" ${route.scope === key ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span></button>`).join('')}
      <div class="cm-group-nav-head"><button type="button" data-scope="groups" data-focus="scope:groups" ${route.scope === 'groups' ? 'aria-current="page"' : ''}>${icon('groups')}<span>Groups</span></button><button type="button" class="cm-group-toggle" data-action="toggle-groups" aria-label="${groupsExpanded ? 'Collapse' : 'Expand'} groups" aria-expanded="${groupsExpanded}">${icon('down')}</button></div>
      ${groupsExpanded ? `<div class="cm-group-nav">${groups.map(({id, name}) => `<button type="button" data-group="${h(id)}" data-focus="group:${h(id)}" ${route.scope === 'group' && route.groupId === id ? 'aria-current="page"' : ''}><span>${h(name)}</span></button>`).join('')}</div>` : ''}
    </nav>`;
  }
  function renderCollection(restoreFocus) {
    const group = store.listGroups().find(item => item.id === route.groupId);
    const label = group?.name || scopes.find(([scope]) => scope === route.scope)?.[1] || 'Groups';
    root.innerHTML = `<div class="cm-collection">
      <div class="cm-collection-actions">
        <button type="button" class="cm-button cm-rail-toggle" data-action="toggle-rail" aria-expanded="${railExpanded}" title="Report collections">${icon('reports')}<span>Collections</span></button>
        ${action('Create report', 'create', 'plus', 'cm-primary')}${action('Import', 'import', 'import')}${action('Create group', 'new-group', 'groups')}
      </div>
      <div class="cm-collection-layout">${rail()}
        <section class="cm-list-pane" aria-label="${h(label)}">
          <div class="cm-list-header"><h1 tabindex="-1">${h(label)}</h1><div class="cm-list-tools">
            ${group ? `${action('Manage reports', 'manage-group', 'groups')}<button class="cm-button" type="button" data-action="share-group" data-focus="share-group" aria-haspopup="dialog">${icon('share')}Share group</button>` : ''}
            ${route.scope !== 'groups' ? `<button class="cm-button" type="button" data-action="layout">${contactSheet ? icon('reports') + 'Table' : icon('image') + 'Photos'}</button>
            <button class="cm-button" type="button" data-action="filter" aria-expanded="${view().filtering}" aria-controls="cm-filter-fields">${icon('filter')}Filter${view().medium || view().status ? '<span class="cm-active-dot" aria-label="filters active"></span>' : ''}</button>` : ''}
          </div></div>
          <div class="cm-list-content"></div>
        </section>
      </div>
    </div>`;
    paintList({restoreFocus});
  }
  function paintList({restoreFocus = true} = {}) {
    const body = root.querySelector('.cm-list-content');
    const state = view();
    const currentGrid = body.querySelector('.cm-grid-scroll');
    const focus = document.activeElement?.dataset.focus;
    if (currentGrid) Object.assign(state, {x: currentGrid.scrollLeft, y: currentGrid.scrollTop});
    if (route.scope === 'groups') {
      const groups = store.listGroups().filter(group => group.name.toLocaleLowerCase().includes(state.query.toLocaleLowerCase().trim()));
      const counts = new Map();
      for (const report of store.listReports()) {
        if (!report.archived) for (const id of report.groups) counts.set(id, (counts.get(id) || 0) + 1);
      }
      body.innerHTML = `<div class="cm-grid-scroll"><table class="cm-groups-table"><thead><tr><th scope="col">Name</th><th scope="col">Reports</th></tr></thead><tbody>${groups.map(group => `<tr><td><button class="cm-title-link" data-group="${h(group.id)}" data-focus="group-row:${h(group.id)}" type="button">${icon('groups')}${h(group.name)}</button></td><td>${counts.get(group.id) || 0}</td></tr>`).join('')}</tbody></table>${groups.length ? '' : '<p class="cm-list-empty">No groups match your search.</p>'}</div>`;
    } else {
      const entries = scopedEntries();
      const visible = sortedEntries(entries);
      const activeIds = new Set(visible.filter(({report}) => route.scope === 'archive' ? report.organisation === store.organisation && !report.shared : store.canEdit(report)).map(({report}) => report.id));
      const selected = [...activeIds].filter(id => state.selected.has(id));
      const group = route.scope === 'group';
      const options = [...new Set(entries.map(({snap}) => snap.template))].sort(collator.compare);
      const statuses = [...new Set(entries.map(({report}) => statusOf(report)))];
      if (state.medium && !options.includes(state.medium)) options.push(state.medium);
      if (state.status && !statuses.includes(state.status)) statuses.push(state.status);
      const filter = (key, label, values) => `<label>${label}<select data-filter="${key}" data-focus="filter:${key}"><option value="">Any</option>${values.map(value => `<option ${value === state[key] ? 'selected' : ''}>${h(value)}</option>`).join('')}</select></label>`;
      body.innerHTML = `${state.filtering ? `<div class="cm-filter-fields" id="cm-filter-fields">${filter('medium', 'Media', options)}${filter('status', 'Status', statuses)}${action('Clear filters', 'clear-filters', '')}</div>` : ''}
        ${selected.length ? `<div class="cm-batch"><span>${selected.length} selected</span>${route.scope === 'archive' ? action('Restore', 'restore', 'archive') : `${action('Add to group', 'assign-group', 'groups')}${group ? action('Remove from group', 'remove-group', '') : ''}${action('Archive', 'archive', 'archive')}`}${action('Clear selection', 'deselect', '')}</div>` : ''}
        <div class="cm-grid-scroll" role="region" aria-label="${contactSheet ? 'Report photos' : 'Reports table'}" tabindex="0">
          ${contactSheet ? `<div class="cm-sheet">${visible.map(entry => reportRow(entry, state, activeIds.has(entry.report.id))).join('')}</div>` :
          `<table class="cm-report-table"><colgroup><col class="cm-select-col"><col class="cm-preview-col"><col class="cm-title-col"><col class="cm-maker-col"><col class="cm-accession-col"><col class="cm-media-col"><col class="cm-date-col"><col class="cm-author-col"></colgroup>
            <thead><tr><th scope="col"><input type="checkbox" data-select-all data-focus="select-all" aria-label="Select visible reports" ${activeIds.size ? '' : 'disabled'} ${selected.length && selected.length === activeIds.size ? 'checked' : ''}></th><th scope="col"><span class="cm-sr-only">Overview</span></th>${columns.map(([key, title]) => `<th scope="col" ${state.sort === key ? `aria-sort="${state.direction === 1 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-sort="${key}" data-focus="sort:${key}">${title}${state.sort === key ? `<span aria-hidden="true">${state.direction === 1 ? ' ↑' : ' ↓'}</span>` : ''}</button></th>`).join('')}</tr></thead>
            <tbody>${visible.map(entry => reportRow(entry, state, activeIds.has(entry.report.id))).join('')}</tbody>
          </table>`}${visible.length ? '' : `<p class="cm-list-empty">${state.query || state.medium || state.status ? 'No reports match your search and filters.' : ({drafts: 'No drafts to resume.', archive: 'No archived reports.', group: 'No reports in this group.'}[route.scope] || 'No reports in this collection.')}</p>`}</div>
        <div class="cm-list-footer" aria-live="polite">${visible.length} ${visible.length === 1 ? 'report' : 'reports'}${visible.length !== entries.length ? ` of ${entries.length}` : ''}</div>`;
      const all = body.querySelector('[data-select-all]');
      if (all) all.indeterminate = selected.length > 0 && selected.length < activeIds.size;
      body.currentSelection = selected;
      body.visibleSelectable = activeIds;
    }
    const grid = body.querySelector('.cm-grid-scroll');
    grid.scrollLeft = state.x;
    grid.scrollTop = state.y;
    if (restoreFocus) {
      const target = focus || state.focus;
      if (target) [...root.querySelectorAll('[data-focus]')].find(node => node.dataset.focus === target)?.focus({preventScroll: true});
    }
  }
  function reportRow({report, snap}, state, selectable) {
    const selected = selectable && state.selected.has(report.id);
    const thumbnail = snap.images.find(image => image.id === snap.overviewId);
    const title = snap.details.title || 'Untitled report';
    const check = selectable ? `<input type="checkbox" aria-label="Select ${h(title)}" data-select="${h(report.id)}" data-focus="select:${h(report.id)}" ${selected ? 'checked' : ''}>` : '';
    if (contactSheet) return `<div class="cm-print">
      <button type="button" data-open="${h(report.id)}" data-focus="report:${h(report.id)}">
        <span class="cm-exposure">${thumbnail ? `<img src="${h(thumbnail.src)}" alt="">` : `${icon('image')}No overview`}</span>
        <strong>${h(title)}</strong>
        <small>${h(snap.details.accession || 'No ID')} · ${snap.savedAt ? dateFormat.format(new Date(snap.savedAt)) : 'Unsaved'}</small>
        ${!report.archived && report.draft ? `<span class="cm-draft-label">${report.versions.length && route.scope !== 'drafts' ? 'Draft in progress' : 'Draft'}</span>` : ''}
      </button>${check ? `<label>${check}</label>` : ''}
    </div>`;
    return `<tr class="${selected ? 'is-selected' : ''}">
      <td>${check}</td>
      <td><span class="cm-report-thumb">${thumbnail ? `<img src="${h(thumbnail.src)}" alt="">` : icon('image')}</span></td>
      <td><button class="cm-title-link" type="button" data-open="${h(report.id)}" data-focus="report:${h(report.id)}">${h(title)}</button>${snap.details.accession ? `<span class="cm-compact-id" aria-hidden="true">${h(snap.details.accession)}</span>` : ''}${!report.archived && report.draft ? `<span class="cm-draft-label">${report.versions.length && route.scope !== 'drafts' ? 'Draft in progress' : 'Draft'}</span>` : ''}</td>
      <td>${h(snap.details.maker || '—')}</td><td>${h(snap.details.accession || '—')}</td>
      <td>${h(snap.template)}</td><td>${snap.savedAt ? dateFormat.format(new Date(snap.savedAt)) : '—'}<small>${report.versions.length ? `${report.versions.length} ${report.versions.length === 1 ? 'version' : 'versions'}` : 'Unsubmitted'}</small></td><td>${h(snap.author || '—')}</td>
    </tr>`;
  }

  function openReport(id) {
    const report = store.getReport(id);
    const resume = !report.archived && (route.scope === 'drafts' || !report.versions.length);
    if (resume) resumeDraft(id);
    else go({screen: 'report', reportId: id});
  }
  function showDialog(title, fields, submitLabel, onSubmit) {
    dialog.innerHTML = `<form><div class="cm-dialog-head"><h2 id="cm-dialog-title">${h(title)}</h2><button class="cm-button" type="button" data-cancel aria-label="Close">${icon('close')}</button></div><div class="cm-dialog-fields">${fields}<p class="cm-form-error" role="alert" hidden></p></div><div class="cm-dialog-actions"><button class="cm-button" type="button" data-cancel>${onSubmit ? 'Cancel' : 'Close'}</button>${onSubmit ? `<button class="cm-button cm-primary" type="submit">${h(submitLabel)}</button>` : ''}</div></form>`;
    dialog.querySelectorAll('[data-cancel]').forEach(button => button.addEventListener('click', () => dialog.close()));
    const form = dialog.querySelector('form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!onSubmit) return;
      const message = onSubmit(new FormData(form));
      if (message) {
        const error = form.querySelector('.cm-form-error');
        error.hidden = false;
        error.textContent = message;
      }
    });
    dialog.showModal();
    (form.querySelector('input:not([type=checkbox]), textarea, select') || form.querySelector('button')).focus();
    return form;
  }
  function groupInput(selected, required = false) {
    return `<label>Group<select name="group" ${required ? 'required' : ''}><option value="">${required ? 'Select a group' : 'No group'}</option>${store.listGroups().map(group => `<option value="${h(group.id)}" ${group.id === selected ? 'selected' : ''}>${h(group.name)}</option>`).join('')}</select></label>`;
  }
  function createDialog() {
    const form = showDialog('Create report', `<label>Template<select name="template">${store.templates.map(template => `<option>${h(template)}</option>`).join('')}</select></label>
      <label>Title<input name="title" maxlength="160" required></label><label>ID<input name="accession" maxlength="56"></label>${groupInput(route.groupId)}
      <button type="button" class="cm-text-button" data-intake>Use the Winter Exhibition jar details</button>`, 'Start report', values => {
      const title = values.get('title').trim();
      const accession = values.get('accession').trim().toUpperCase();
      if (!title) return 'Enter the artwork or object title.';
      if (store.hasAccession(accession)) return `A report already uses the ID ${accession}.`;
      const fixture = accession === 'CM-104';
      const report = store.createReport({title, accession, template: values.get('template'), fixture, ...(fixture ? {maker: 'Unknown', creationDate: 'Late 19th century', lender: 'Alder Museum', medium: 'Salt-glazed stoneware', dimensions: '24.4 × 19.8 cm'} : {})}, values.get('group'));
      go({screen: 'wizard', mode: 'create', reportId: report.id});
    });
    form.querySelector('[data-intake]').addEventListener('click', () => {
      form.elements.template.value = store.templates[0];
      form.elements.title.value = 'Salt-glazed storage jar';
      form.elements.accession.value = 'CM-104';
      form.elements.group.value = 'winter';
      form.elements.title.focus();
    });
  }
  function newGroupDialog() {
    showDialog('Create group', '<label>Group name<input name="name" maxlength="90" required></label>', 'Create group', values => {
      const name = values.get('name').trim();
      if (!name) return 'Enter a group name.';
      if (store.listGroups().some(group => collator.compare(group.name, name) === 0)) return 'A group already has this name.';
      const id = store.createGroup(name);
      groupsExpanded = true;
      go({scope: 'group', groupId: id});
      notify(`Created ${name}.`);
    });
  }
  function manageGroupDialog() {
    const group = store.listGroups().find(item => item.id === route.groupId);
    const reports = store.listReports().filter(store.canEdit);
    showDialog(`Manage reports · ${group.name}`, `<div class="cm-members">${reports.map(report => {
      const item = report.versions.at(-1) || report.draft;
      return `<label><input type="checkbox" name="report" value="${h(report.id)}" ${report.groups.includes(group.id) ? 'checked' : ''}> <span>${h(item.details.title || 'Untitled report')} <small>${h(item.details.accession)}</small></span></label>`;
    }).join('') || '<p>No editable reports are available.</p>'}</div>`, 'Save membership', values => {
      const checked = new Set(values.getAll('report'));
      const added = [], removed = [];
      for (const report of reports) {
        const before = report.groups.includes(group.id);
        const after = checked.has(report.id);
        if (after !== before) (after ? added : removed).push(report.id);
      }
      if (added.length) store.setGroupMembers(group.id, added, true);
      if (removed.length) store.setGroupMembers(group.id, removed, false);
      dialog.close();
      paintList();
      notify(`${group.name} membership saved.`);
    });
  }
  function batchAction(command) {
    const ids = root.querySelector('.cm-list-content').currentSelection;
    if (!ids?.length) return;
    const count = `${ids.length} ${ids.length === 1 ? 'report' : 'reports'}`;
    const done = message => {
      for (const id of ids) view().selected.delete(id);
      dialog.close();
      paintList();
      notify(message);
    };
    if (command === 'assign-group') {
      showDialog('Add to group', `<p>Add ${count} from this selection.</p>${groupInput('', true)}`, 'Add reports', values => {
        const group = store.listGroups().find(item => item.id === values.get('group'));
        store.setGroupMembers(group.id, ids, true);
        done(`Added ${count} to ${group.name}.`);
      });
    } else if (command === 'remove-group') {
      const group = store.listGroups().find(item => item.id === route.groupId);
      showDialog('Remove from group', `<p>Remove ${count} from ${h(group.name)}? The reports and their versions remain in the collection.</p>`, 'Remove reports', () => {
        store.setGroupMembers(group.id, ids, false);
        done(`Removed ${count} from ${group.name}.`);
      });
    } else if (command === 'archive') {
      showDialog('Archive reports', `<p>Move ${count} to Archive? Their versions and group memberships are kept.</p>`, 'Archive', () => {
        store.setArchived(ids, true);
        done(`Archived ${count}.`);
      });
    } else {
      store.setArchived(ids, false);
      done(`Restored ${count}.`);
    }
  }

  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', quoted = false, closed = false, line = 1, startLine = 1;
    const endField = () => { row.push(field.trim()); field = ''; closed = false; };
    const endRow = () => {
      endField();
      if (row.some(Boolean)) rows.push({cells: row, line: startLine});
      row = [];
    };
    for (let i = 0; i < text.length; i++) {
      const character = text[i];
      if (quoted) {
        if (character === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (character === '"') { quoted = false; closed = true; }
        else { field += character; if (character === '\n') line++; }
      } else if (character === ',') endField();
      else if (character === '\n' || character === '\r') {
        if (character === '\r' && text[i + 1] === '\n') i++;
        endRow();
        startLine = ++line;
      } else if (character === '"' && !field.trim() && !closed) { field = ''; quoted = true; }
      else if (closed && /[\t ]/.test(character)) continue;
      else if (character === '"' || closed) throw new Error(`Unexpected character after a quote on line ${line}.`);
      else field += character;
    }
    if (quoted) throw new Error(`Unclosed quoted field starting on line ${startLine}.`);
    endRow();
    return rows;
  }
  const csvFields = {
    title: 'title', id: 'accession', accession: 'accession', 'accession number': 'accession', artist: 'maker', maker: 'maker',
    'artist / maker': 'maker', 'date of creation': 'creationDate', 'client / lender': 'lender', medium: 'medium', media: 'medium',
    dimensions: 'dimensions', 'edition number': 'edition', template: 'template', notes: 'notes'
  };
  function validateCSV(text) {
    const [header, ...rows] = parseCSV(text.replace(/^\uFEFF/, ''));
    const fields = header?.cells.map(name => Object.hasOwn(csvFields, name.toLowerCase()) ? csvFields[name.toLowerCase()] : null) || [];
    if (!fields.includes('title')) throw new Error('Include a Title column in the first line.');
    const unknown = fields.indexOf(null);
    if (unknown !== -1) throw new Error(`Unrecognised column: “${header.cells[unknown] || '(blank)'}”. Rename or remove it before importing.`);
    if (fields.some((field, index) => fields.indexOf(field) !== index)) throw new Error('Each column may occur only once.');
    if (!rows.length) throw new Error('Add at least one data row below the column names.');
    const used = new Set();
    return rows.map(({cells, line}) => {
      if (cells.length !== fields.length) throw new Error(`Line ${line} has ${cells.length} columns; the header has ${fields.length}.`);
      const seed = {};
      fields.forEach((field, index) => { seed[field] = cells[index]; });
      if (!seed.title) throw new Error(`Line ${line}: Title is required.`);
      if (seed.template && !store.templates.includes(seed.template)) throw new Error(`Line ${line}: “${seed.template}” is not an available template.`);
      const accession = seed.accession?.toLocaleLowerCase();
      if (accession && (used.has(accession) || store.hasAccession(accession))) throw new Error(`Line ${line}: A report already uses the ID ${seed.accession}.`);
      if (accession) used.add(accession);
      return seed;
    });
  }
  function importDialog() {
    const form = showDialog('Import reports', `<p>Choose a local CSV file or paste its contents. Required: <strong>Title</strong>. Optional: ID, Artist, Media, Template, Date of Creation, Client / Lender, Dimensions, Edition Number, and Notes.</p>
      <label>CSV file<input name="file" type="file" accept=".csv,text/csv"></label>
      <label>CSV text<textarea name="csv" rows="6" spellcheck="false" placeholder="Title,ID,Artist,Media"></textarea></label>${groupInput(route.groupId)}`, 'Import as drafts', values => {
      let seeds;
      try { seeds = validateCSV(values.get('csv')); }
      catch (error) { return error.message; }
      store.importReports(seeds, values.get('group'));
      const scope = values.get('group') ? 'group' : 'drafts';
      go({scope, groupId: values.get('group') || null});
      const state = view();
      state.query = state.medium = state.status = '';
      refresh();
      notify(`Imported ${seeds.length} ${seeds.length === 1 ? 'draft' : 'drafts'}.`);
    });
    form.elements.file.addEventListener('change', async () => {
      const file = form.elements.file.files[0];
      if (!file) return;
      const submit = form.querySelector('[type=submit]');
      const error = form.querySelector('.cm-form-error');
      error.hidden = true;
      submit.disabled = true;
      try {
        const text = await file.text();
        if (form.elements.file.files[0] === file) form.elements.csv.value = text;
      } catch {
        error.textContent = 'Could not read the selected file. Choose another file or paste the CSV.';
        error.hidden = false;
      } finally {
        if (form.elements.file.files[0] === file) submit.disabled = false;
      }
    });
  }

  root.addEventListener('click', event => {
    if (!isCollection()) return;
    const button = event.target.closest('button');
    if (!button) return;
    const {scope, group, open, sort, action: command} = button.dataset;
    if (scope || group) {
      railExpanded = false;
      if (scope === 'groups' || group) groupsExpanded = true;
      go({scope: group ? 'group' : scope, groupId: group || null});
    } else if (open) openReport(open);
    else if (sort) {
      const state = view();
      state.direction = state.sort === sort ? -state.direction : sort === 'date' ? -1 : 1;
      state.sort = sort;
      paintList();
    } else if (command === 'create') createDialog();
    else if (command === 'import') importDialog();
    else if (command === 'new-group') newGroupDialog();
    else if (command === 'manage-group') manageGroupDialog();
    else if (command === 'share-group') {
      button.focus({preventScroll: true});
      CM.openGroupAccess(route.groupId);
    } else if (command === 'layout') {
      contactSheet = !contactSheet;
      view().x = view().y = 0;
      renderCollection(false);
      root.querySelector('[data-action="layout"]').focus({preventScroll: true});
    } else if (command === 'toggle-groups' || command === 'toggle-rail' || command === 'filter') {
      if (command === 'toggle-groups') groupsExpanded = !groupsExpanded;
      if (command === 'toggle-rail') railExpanded = !railExpanded;
      if (command === 'filter') view().filtering = !view().filtering;
      rememberCollection();
      renderCollection(false);
      root.querySelector(`[data-action="${command}"]`).focus({preventScroll: true});
    } else if (command === 'clear-filters') {
      view().medium = view().status = '';
      rememberCollection();
      renderCollection(false);
      root.querySelector('[data-action="clear-filters"]').focus();
    } else if (command === 'deselect') {
      view().selected.clear();
      paintList();
      root.querySelector('[data-select-all], .cm-sheet [data-select]').focus();
    } else if (['archive', 'restore', 'assign-group', 'remove-group'].includes(command)) batchAction(command);
  });
  root.addEventListener('change', event => {
    if (!isCollection()) return;
    const input = event.target;
    if (input.dataset.filter) {
      view()[input.dataset.filter] = input.value;
      rememberCollection();
      renderCollection(true);
    } else if (input.dataset.select) {
      const set = view().selected;
      if (input.checked) set.add(input.dataset.select);
      else set.delete(input.dataset.select);
      paintList();
    } else if (input.hasAttribute('data-select-all')) {
      const set = view().selected;
      for (const id of root.querySelector('.cm-list-content').visibleSelectable) {
        if (input.checked) set.add(id);
        else set.delete(id);
      }
      paintList();
    }
  });
  search.addEventListener('input', () => {
    if (!isCollection()) return;
    view().query = search.value;
    paintList({restoreFocus: false});
  });
  document.querySelector('#cm-search-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!isCollection()) {
      const query = search.value;
      navigate(defaultRoute);
      view().query = query;
      refresh();
      search.focus();
    }
  });
  document.querySelector('#cm-home').addEventListener('click', () => {
    if (!isCollection()) CM.backToCollection();
    else if (route.scope !== 'all') go({scope: 'all', groupId: null});
  });
  profile.innerHTML = `${icon('user')}<span class="cm-sr-only">Workspace account</span>`;
  profile.addEventListener('click', () => showDialog('Workspace account', `<dl class="cm-account"><dt>Signed in as</dt><dd>${h(store.me)}</dd><dt>Organisation</dt><dd>${h(store.organisation)}</dd></dl>`));
  window.addEventListener('popstate', event => {
    const next = event.state?.conditionMap || defaultRoute;
    navigate(next.reportId && !store.getReport(next.reportId) ? collectionRoute : next, {record: false});
  });
  document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(location.search);
    const id = params.get('report');
    const versionId = params.get('version');
    if (id && store.getVersion(id, versionId)) route = {...defaultRoute, screen: 'report', reportId: id, section: 'summary', mode: 'view', versionId};
    history.replaceState({conditionMap: route}, '');
    refresh();
    window.StudioApp?.connect({
      id: 'condition-map',
      onState({active}) {
        if (!active && route.screen === 'image') CM.cancelImageInput?.();
      },
    });
  });
})();
