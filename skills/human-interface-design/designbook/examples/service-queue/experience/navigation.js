(() => {
  'use strict';

  const SQ = window.SQ;
  const { S, escape: e } = SQ;
  const rail = document.querySelector('#sq-rail');
  const sidebar = document.querySelector('#sq-sidebar');
  const searchMount = document.querySelector('#sq-search');
  const list = document.querySelector('#sq-list');
  const q = S.search;
  q.active ??= false;
  q.query ??= '';
  q.scope ??= 'all';
  q.filters ??= {};
  q.sort ??= 'newest';
  migrateSearchSnooze(q.filters);

  const products = [
    ['inbox', 'Inbox', 'inbox'], ['calendar', 'Calendar', 'calendar'],
    ['relationships', 'Relationships', 'contact'], ['analytics', 'Analytics', 'chart'],
    ['knowledge', 'Help Center', 'help'], ['sequences', 'Sequences', 'layers'],
    ['settings', 'Settings', 'settings']
  ];
  const personal = [
    ['open', 'Open', 'inbox'], ['assigned', 'Assigned to me', 'person'],
    ['subscribed', 'Subscribed', 'bell'], ['work', 'Work emails', 'inbox'],
    ['later', 'Later', 'clock'], ['done', 'Done', 'done'],
    ['discussions', 'Discussions', 'comment'], ['tasks', 'Tasks', 'task'],
    ['mentions', 'Mentions', 'at'], ['drafts', 'Drafts', 'draft'],
    ['sent', 'Sent', 'send'], ['trash', 'Trash', 'trash'], ['spam', 'Spam', 'shield']
  ];
  const savedViews = [
    ['urgent-unassigned', 'Urgent unassigned', 'view', (ticket) => openTicket(ticket) && !ticket.owner && ticket.tags.includes('Urgent')],
    ['export-followup', 'Export follow-up', 'view', (ticket) => ticket.status !== 'resolved' && ticket.tags.includes('Export')]
  ];
  const icons = {
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    inbox: '<path d="M4 13l2.4-6.2A2 2 0 0 1 8.3 5h7.4a2 2 0 0 1 1.9 1.8L20 13v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 13h5l1 2h4l1-2h5"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16"/>',
    contact: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="9" r="2.6"/><path d="M7 17c1.4-3.8 8.6-3.8 10 0"/>',
    chart: '<path d="M4 20h16M6 20V9h4v11m0 0V4h4v16m0 0v-8h4v8"/>',
    help: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.1"/><path d="m5.8 5.8 4 4m4.4 4.4 4 4m0-12.4-4 4m-4.4 4.4-4 4"/>',
    layers: '<path d="m3 8 9-5 9 5-9 5zm0 4 9 5 9-5M3 16l9 5 9-5"/>',
    settings: '<path d="m9 4 1-2h4l1 2 2 1 2-.1 2 3.3-1.2 1.8v3l1.2 1.8-2 3.3-2-.1-2 1-1 2h-4l-1-2-2-1-2 .1-2-3.3 1.2-1.8v-3L3 8.2l2-3.3L7 5z"/><circle cx="12" cy="11.5" r="3"/>',
    search: '<circle cx="10.7" cy="10.7" r="6.1"/><path d="m15 15 5 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="m6 9 6 6 6-6"/>',
    right: '<path d="m9 6 6 6-6 6"/>', back: '<path d="m14 5-7 7 7 7"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    person: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="2.5"/><path d="M6 18c1-5 11-5 12 0"/>',
    bell: '<path d="M5 16h14c-2-2-2-3-2-7a5 5 0 0 0-10 0c0 4 0 5-2 7zm5 3a2 2 0 0 0 4 0"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    done: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    dots: '<circle cx="5" cy="12" r=".8"/><circle cx="12" cy="12" r=".8"/><circle cx="19" cy="12" r=".8"/>',
    dotsV: '<circle cx="12" cy="5" r=".8"/><circle cx="12" cy="12" r=".8"/><circle cx="12" cy="19" r=".8"/>',
    comment: '<path d="M20 10a7 7 0 0 1-7.5 7l-5 2v-3A7 7 0 1 1 20 10zM4 19l2 1-3 1v-2a6 6 0 0 1 0-7"/>',
    task: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 10h6m-6 4h6m-6 4h3"/>',
    at: '<circle cx="11" cy="12" r="3"/><path d="M14 9v5c0 4 6 2 6-2a8 8 0 1 0-3 6"/>',
    draft: '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9l-7-7zm0 0v7h7M8 14h8m-8 3h5"/>',
    send: '<path d="m3 10 18-7-7 18-3-8zm8 3 10-10"/>',
    trash: '<path d="M4 6h16M9 6V3h6v3m3 0-1 14H7L6 6m4 4v6m4-6v6"/>',
    shield: '<path d="m12 22-3-2a13 13 0 0 1-5-10V6l8-4 8 4v4c0 4-2 8-5 10zM12 7v6m0 3v.1"/>',
    tag: '<path d="M3 4h8l10 10-7 7L3 10zM7 8h.1"/>',
    view: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 9h8m-8 3h5m-5 3h8"/>',
    sort: '<path d="M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4"/>',
    filter: '<path d="M4 6h16M7 12h10m-7 6h4"/>',
    check: '<path d="m5 12 5 5 9-10"/>', shortcut: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 13h.1m4 0h.1m4 0h.1m4 0h.1m-10 3h8"/>',
    app: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'
  };
  const svg = (name) => `<svg class="sqn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  const btn = (icon, label, action, extra = '') => `<button type="button" class="sqn-icon-button" data-n="${action}" aria-label="${e(label)}" title="${e(label)}" ${extra}>${svg(icon)}</button>`;
  const lower = (value) => String(value ?? '').toLowerCase();
  const inboxName = (id) => SQ.inboxes.find((inbox) => inbox.id === id)?.name || id;
  const contact = (ticket) => S.contacts.find((person) => person.id === ticket.contact);
  const agent = (id) => S.teammates.find((person) => person.id === id);
  const externalDraft = (ticket) => {
    if (!ticket.draftOnly || ticket.kind !== 'email') return null;
    const entry = S.replies[ticket.id];
    return entry?.modes.new ?? entry?.scheduled?.draft;
  };
  const firstAddress = (value) => Array.isArray(value) ? value.find((item) => item.trim())?.trim() : value?.match(/[^,;\s][^,;]*/)?.[0].trim();

  function contactName(ticket, person = contact(ticket)) {
    return firstAddress(externalDraft(ticket)?.to) || person?.name || externalContactName(ticket);
  }

  function externalContactName(ticket) {
    if (ticket.kind === 'task') return 'Task';
    if (ticket.kind === 'discussion') return 'Internal discussion';
    const message = ticket.events.findLast(({ kind }) => kind === 'incoming' || kind === 'outgoing');
    return firstAddress(message?.kind === 'outgoing' ? message.to : message?.from) || (ticket.kind === 'chat' ? 'External chat' : 'External email');
  }
  const live = (ticket) => !ticket.trashed && !ticket.spam && !ticket.draftOnly && !ticket.mergedInto;
  const now = () => SQ.now();
  function activeSnoozeDeadline(ticket) {
    if (ticket.status !== 'waiting' || !ticket.snooze) return null;
    const deadline = Date.parse(ticket.snooze);
    return deadline > now() ? deadline : null;
  }
  const snoozed = (ticket) => activeSnoozeDeadline(ticket) !== null;
  const outboundDraft = (entry) => Boolean(entry?.scheduled || Object.values(entry?.modes || {}).some((draft) => draft.body?.trim() || draft.attachments?.length || draft.dirty));
  const noteDraft = (entry) => Boolean(entry?.body?.trim() || entry?.attachments?.length);
  const allTags = () => [...new Set(S.tickets.flatMap((ticket) => ticket.tags))].sort((a, b) => a.localeCompare(b));
  const recent = { newest: 'Newest first', oldest: 'Oldest first', unread: 'Unread first' };
  const statusCategories = ['open', 'waiting', 'resolved'];
  const categoryFilterPrefix = 'category:';
  const kinds = { email: 'Email', chat: 'Chat', discussion: 'Discussion', task: 'Task' };
  const timeFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
  const clockFormat = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' });
  const deadlineFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

  const routeStates = new Map();
  const selections = new Map();
  const scrolls = new Map();
  let listKey = null;
  const openBranches = { personal: true, more: false, pinned: true, views: true, shared: true };
  let filterChoice = null;
  let menu = null;
  let dialog = null;
  let dialogModel = null;
  let pendingFocus = null;
  let searchInput = null;
  const marked = new Set();

  function route() {
    if (!routeStates.has(S.view)) {
      const shared = S.view === 'shared' || S.view.startsWith('inbox:');
      routeStates.set(S.view, { tab: shared ? 'unassigned' : 'all', filters: {}, sort: 'newest' });
    }
    return routeStates.get(S.view);
  }

  function openTicket(ticket) {
    return ticket.status === 'open';
  }

  function inRoute(ticket, view, tab = 'all') {
    if (ticket.mergedInto) return false;
    if (view === 'trash') return Boolean(ticket.trashed);
    if (view === 'spam') return Boolean(ticket.spam);
    if (view === 'drafts') return !ticket.trashed && !ticket.spam && (ticket.draftOnly || outboundDraft(S.replies[ticket.id]) || noteDraft(S.notes[ticket.id]));
    if (!live(ticket)) return false;
    if (view === 'shared' || view.startsWith('inbox:')) {
      if (view === 'shared' ? !sharedInboxes().some(({ id }) => id === ticket.inbox) : ticket.inbox !== view.slice(6)) return false;
      if (tab === 'unassigned') return openTicket(ticket) && !ticket.owner;
      if (tab === 'assigned') return openTicket(ticket) && Boolean(ticket.owner);
      if (tab === 'snoozed') return snoozed(ticket);
      return tab === 'all' || ticket.status === tab;
    }
    if (view.startsWith('tag:')) return ticket.tags.includes(view.slice(4));
    const saved = savedViews.find(([id]) => id === view);
    if (saved) return saved[3](ticket);
    if (view === 'assigned') return openTicket(ticket) && ticket.owner === 'me';
    if (view === 'subscribed') return openTicket(ticket) && ticket.subscribed;
    if (view === 'work') return openTicket(ticket) && ticket.inbox === personalInbox()?.id;
    if (view === 'open') return openTicket(ticket);
    if (view === 'later') return tab === 'snoozed' ? snoozed(ticket) : ticket.status === 'waiting';
    if (view === 'done') return ticket.status === 'resolved';
    if (view === 'discussions') return ticket.kind === 'discussion';
    if (view === 'tasks') return ticket.kind === 'task';
    if (view === 'mentions') return ticket.events.some((event) => event.kind === 'comment' && event.mentions?.includes('me'));
    if (view === 'sent') return ticket.events.some((event) => event.kind === 'outgoing');
    return true;
  }

  function personalInbox() {
    return SQ.inboxes.find(({ id, name, personal }) => personal || /^(?:personal|work)(?:[-_ ]|$)/i.test(id) || /^(work emails|individual inbox)$/i.test(name));
  }

  function sharedInboxes() {
    const individual = personalInbox()?.id;
    return SQ.inboxes.filter(({ id }) => id !== individual);
  }

  function viewLabel(view) {
    if (view === 'shared') return 'Foldline';
    if (view.startsWith('inbox:')) return inboxName(view.slice(6));
    if (view.startsWith('tag:')) return view.slice(4);
    return personal.find(([id]) => id === view)?.[1] || savedViews.find(([id]) => id === view)?.[1] || 'Inbox';
  }

  function matchesFilter(ticket, key, value) {
    if (key === 'unread') return ticket.unread;
    if (key === 'owner') return value === 'unassigned' ? !ticket.owner : ticket.owner === value;
    if (key === 'tag') return ticket.tags.includes(value);
    if (key === 'from') return ticket.contact === value && ticket.events.some((event) => event.kind === 'incoming');
    if (key === 'to') return recipients(ticket).some((recipient) => lower(recipient).includes(lower(value)));
    if (key === 'attachments') return ticket.events.some((event) => event.attachments?.length);
    if (key === 'after') return ticket.date.slice(0, 10) >= value;
    if (key === 'before') return ticket.date.slice(0, 10) <= value;
    if (key === 'snoozed') return snoozed(ticket);
    if (key === 'status') {
      return value.startsWith(categoryFilterPrefix)
        ? ticket.status === value.slice(categoryFilterPrefix.length)
        : SQ.ticketStatus(ticket).id === value;
    }
    if (key === 'in') return true;
    return ticket[key] === value;
  }

  function recipients(ticket) {
    return ticket.events.flatMap((event) => [event.to, event.cc, event.bcc].flat().filter(Boolean));
  }

  function queryTerms(query) {
    return [...query.matchAll(/(-?)(?:([\w-]+):)?(?:"([^"]+)"|([^\s"]+))/g)].map(([, exclude, field, exact, word]) => ({ exclude, field, text: lower(exact || word) }));
  }

  function matchesTerm(ticket, term, location) {
    const person = contact(ticket);
    const { field, text } = term;
    const contains = (value) => lower(value).includes(text.replace(/\*$/, ''));
    const bodies = (select) => ticket.events.filter(select).map((event) => event.body);
    if (field === 'subject') return contains(ticket.subject);
    if (field === 'body') return bodies((event) => ['incoming', 'outgoing'].includes(event.kind)).some(contains);
    if (field === 'from') return [person?.name, person?.email].some(contains) && ticket.events.some((event) => event.kind === 'incoming');
    if (field === 'to') return recipients(ticket).some(contains);
    if (field === 'inbox') return contains(inboxName(ticket.inbox));
    if (field === 'assignee') return text === 'unassigned' ? !ticket.owner : [ticket.owner, agent(ticket.owner)?.name].some(contains);
    if (field === 'tag') return ticket.tags.some((tag) => lower(tag).replaceAll(' ', '_') === text.replace(/^!/, '').replaceAll(' ', '_'));
    if (field === 'ticket_status') return ticket.status === text;
    if (field === 'ticket_id') return contains(ticket.id);
    if (field === 'type' || field === 'channel_type') return ticket.kind === text;
    if (field === 'has') return text === 'attachment' ? matchesFilter(ticket, 'attachments', true) : text === 'no-tags' && !ticket.tags.length;
    if (field === 'before' || field === 'after') return matchesFilter(ticket, field, text);
    if (field === 'is') return ({ assigned: Boolean(ticket.owner), unassigned: !ticket.owner, spam: ticket.spam, trashed: ticket.trashed, unread: ticket.unread, snoozed: snoozed(ticket), archived: ticket.status === 'resolved' })[text] ?? ticket.status === text;
    if (field === 'in') return true;
    if (location === 'comments') return bodies((event) => event.kind === 'comment').some(contains);
    if (location === 'messages') return bodies((event) => ['incoming', 'outgoing'].includes(event.kind)).some(contains);
    if (location === 'attachments') return ticket.events.some((event) => event.attachments?.some((file) => contains(file.name || file)));
    return [ticket.subject, ticket.id, person?.name, person?.email, ...bodies((event) => event.kind !== 'activity')].some(contains);
  }

  function searchTickets(model) {
    const terms = queryTerms(model.query);
    const explicitFolder = terms.find(({ field, text, exclude }) => !exclude && field === 'is' && ['trashed', 'spam'].includes(text))?.text;
    const location = terms.find(({ field }) => field === 'in')?.text || model.filters.in;
    const filters = Object.entries(model.filters);
    const allowed = model.scope === 'sidebar' ? new Set(SQ.inboxes.map(({ id }) => id)) : null;
    const inbox = model.scope.startsWith('inbox:') ? model.scope.slice(6) : null;
    return S.tickets.filter((ticket) => {
      if (ticket.mergedInto || ticket.draftOnly || (explicitFolder ? !ticket[explicitFolder] : !live(ticket))) return false;
      if ((allowed && !allowed.has(ticket.inbox)) || (inbox && ticket.inbox !== inbox)) return false;
      return filters.every(([key, value]) => matchesFilter(ticket, key, value)) && terms.every((term) => matchesTerm(ticket, term, location) !== Boolean(term.exclude));
    });
  }

  function sortTickets(tickets, sort) {
    return tickets.sort((a, b) => {
      if (sort === 'unread' && Boolean(a.unread) !== Boolean(b.unread)) return a.unread ? -1 : 1;
      const date = new Date(b.date) - new Date(a.date);
      return (sort === 'oldest' ? -date : date) || a.id.localeCompare(b.id);
    });
  }

  function rows() {
    if (q.active) return sortTickets(searchTickets(q), q.sort);
    const { tab, filters, sort } = route();
    const entries = Object.entries(filters);
    return sortTickets(S.tickets.filter((ticket) => inRoute(ticket, S.view, tab) && entries.every(([key, value]) => matchesFilter(ticket, key, value))), sort);
  }

  function activeProduct() {
    if (['knowledge', 'content', 'help-center'].includes(S.product)) return 'knowledge';
    if (['relationships', 'accounts', 'contacts'].includes(S.product)) return 'relationships';
    return S.product;
  }

  function renderRail() {
    const self = agent('me');
    const availability = S.settings.availability || self?.availability || 'available';
    const initials = self?.name?.split(/\s+/).slice(0, 2).map((part) => part[0]).join('') || 'ME';
    rail.innerHTML = `<div class="sqn-rail-top">${activeProduct() === 'inbox' ? btn('sidebar', 'Toggle sidebar', 'sidebar', `aria-pressed="${Boolean(S.settings.sidebarCollapsed)}"`) + '<div class="sqn-rail-rule"></div>' : ''}${products.map(([id, name, glyph]) => btn(glyph, name, 'product', `data-product="${id}"${id === activeProduct() ? ' aria-current="page"' : ''}`)).join('')}</div><div class="sqn-rail-bottom">${btn('shortcut', 'Keyboard shortcuts', 'shortcuts')}${btn('app', 'Quick switcher', 'switch')}
      <button class="sqn-profile" type="button" data-n="profile" aria-label="Profile and availability: ${e(availability)}" title="Profile and availability"><span>${e(initials)}</span><i class="${lower(availability) === 'available' ? 'available' : 'away'}"></i></button></div>`;
  }

  function sidebarRoute(id, name, glyph, options = {}) {
    const count = S.tickets.filter((ticket) => inRoute(ticket, id) && (!id.startsWith('inbox:') || openTicket(ticket))).length;
    return `<div class="sqn-side-row${options.child ? ' sqn-side-child' : ''}"><button type="button" class="sqn-side-item" data-n="route" data-view="${e(id)}" ${S.view === id && !q.active ? 'aria-current="page"' : ''}>${svg(glyph)}<span>${e(name)}</span>${count ? `<small>${count}</small>` : ''}</button>${options.branch ? `<button class="sqn-open-disclosure" type="button" data-n="group" data-group="${options.branch}" aria-label="${openBranches[options.branch] ? 'Collapse' : 'Expand'} Open sections" aria-expanded="${openBranches[options.branch]}">${svg(openBranches[options.branch] ? 'down' : 'right')}</button>` : ''}</div>`;
  }

  function group(id, title, content) {
    return `<section class="sqn-side-section" aria-label="${title}"><button type="button" class="sqn-group" data-n="group" data-group="${id}" aria-expanded="${openBranches[id]}">${title}${svg(openBranches[id] ? 'down' : 'right')}</button>${openBranches[id] ? content : ''}</section>`;
  }

  function renderSidebar() {
    if (activeProduct() !== 'inbox') {
      sidebar.replaceChildren();
      return;
    }
    const tags = allTags();
    const pin = ['VIP', 'Urgent'].map((tag) => tags.find((candidate) => lower(candidate).startsWith(lower(tag)))).filter(Boolean);
    const [open, assigned, subscribed, work, later, done, ...more] = personal;
    sidebar.innerHTML = `<div class="sqn-sidebar-head"><h1>Inbox</h1>${btn('search', 'Search', 'search')}
      <div class="sqn-plus">${btn('plus', 'New message', 'compose', 'data-kind="email"')}${btn('down', 'New conversation options', 'create')}</div></div>
      <nav class="sqn-sidebar-scroll" aria-label="Inbox sections">
      ${sidebarRoute(...open, { branch: 'personal' })}
      ${openBranches.personal ? [assigned, subscribed, work].filter((entry) => entry !== work || personalInbox()).map((entry) => sidebarRoute(...entry, { child: true })).join('') : ''}
      ${sidebarRoute(...later)}${sidebarRoute(...done)}
      <button type="button" class="sqn-side-item sqn-more" data-n="group" data-group="more" aria-expanded="${openBranches.more}">${svg('dots')}<span>${openBranches.more ? 'Less' : 'More'}</span></button>
      ${openBranches.more ? more.map((entry) => sidebarRoute(...entry)).join('') : ''}
      ${pin.length ? group('pinned', 'Pinned', pin.map((tag) => sidebarRoute(`tag:${tag}`, tag, 'tag')).join('')) : ''}
      ${group('views', 'Views', savedViews.map(([id, title, glyph]) => sidebarRoute(id, title, glyph)).join(''))}
      ${group('shared', 'Shared', sidebarRoute('shared', viewLabel('shared'), 'layers') + sharedInboxes().map(({ id, name }) => sidebarRoute(`inbox:${id}`, name, 'inbox', { child: true })).join(''))}
      </nav>`;
  }

  function recordListScroll() {
    const scroller = list.querySelector('.sqn-list-scroll');
    if (scroller && listKey) scrolls.set(listKey, scroller.scrollTop);
  }

  function visible(element) {
    return element?.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
  }

  function focusPending() {
    if (!pendingFocus) return;
    const element = pendingFocus();
    pendingFocus = null;
    if (visible(element)) element.focus({ preventScroll: true });
  }

  function rowButton(id) {
    return list.querySelector(`[data-n="open"][data-id="${CSS.escape(id)}"]`);
  }

  function selectRoute(view) {
    recordListScroll();
    if (!q.active) selections.set(S.view, S.selected);
    q.active = false;
    searchInput = null;
    S.view = view;
    S.pane = 'list';
    marked.clear();
    const tickets = rows();
    const previous = selections.get(view);
    S.selected = tickets.find((ticket) => ticket.id === previous)?.id || tickets[0]?.id || null;
    pendingFocus = () => list.querySelector('.sqn-list-title');
    if (S.product !== 'inbox') SQ.product('inbox');
    else SQ.render();
  }

  function listTabs() {
    if (S.view === 'later') return [['all', 'All'], ['snoozed', 'Snoozed'], ['waiting', 'Waiting']];
    if (S.view === 'shared' || S.view.startsWith('inbox:')) return [['unassigned', 'Unassigned'], ['assigned', 'Assigned'], ['waiting', 'Waiting'], ['resolved', 'Resolved']];
    return [];
  }

  function selectedTab(tab) {
    route().tab = tab;
    marked.clear();
    const tickets = rows();
    if (!tickets.some(({ id }) => id === S.selected)) S.selected = tickets[0]?.id || null;
    pendingFocus = () => list.querySelector(`[data-tab="${tab}"]`) || list.querySelector('[data-n="other-tabs"]');
    SQ.render();
  }

  function highlight(text, model = q) {
    const words = model.active || model !== q ? queryTerms(model.query).filter(({ exclude, field }) => !exclude && (!field || ['subject', 'body'].includes(field))).map(({ text }) => text.replace(/\*$/, '')).filter(Boolean) : [];
    if (!words.length) return e(text);
    const matcher = new RegExp(`(${words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return String(text).split(matcher).map((part, index) => index % 2 ? `<mark>${e(part)}</mark>` : e(part)).join('');
  }

  function preview(ticket, model = q) {
    const matched = model.active || model !== q ? queryTerms(model.query).filter(({ exclude, field }) => !exclude && (!field || field === 'body')).map(({ text }) => text) : [];
    const events = ticket.events;
    const message = (event) => event.kind === 'incoming' || event.kind === 'outgoing';
    const matches = (event) => matched.some((term) => lower(event.body).includes(term));
    const candidate = matched.length && (events.find((event) => event.kind === 'incoming' && matches(event)) || events.findLast((event) => event.kind !== 'activity' && matches(event)));
    const item = candidate || events.findLast(message) || events.findLast((event) => event.kind !== 'activity');
    const text = String(item?.body || externalDraft(ticket)?.body || 'No messages yet').replace(/\s+/g, ' ').trim();
    if (!candidate) return text;
    const start = lower(text).indexOf(matched.find((term) => lower(text).includes(term)) || '');
    return start > 40 ? `…${text.slice(start - 24)}` : text;
  }

  function dateLabel(value) {
    const date = new Date(value);
    const elapsed = Math.max(0, Math.floor((now() - Number(date)) / 60000));
    if (S.settings.timestamps === 'exact') return `${timeFormat.format(date)}, ${clockFormat.format(date)}`;
    if (elapsed < 1) return 'Now';
    if (elapsed < 60) return `${elapsed}m`;
    if (elapsed < 24 * 60) return `${Math.floor(elapsed / 60)}h`;
    if (elapsed < 7 * 24 * 60) return `${Math.floor(elapsed / (24 * 60))}d`;
    return timeFormat.format(date);
  }

  function rowStatus(status) {
    return `<span class="sqn-row-status hid-worklist-number" data-status="${e(status.category)}">${e(status.label)}</span>`;
  }

  function rowMarkup(ticket) {
    const owner = agent(ticket.owner);
    const tag = ticket.tags[0];
    const person = contact(ticket);
    const account = person?.account && S.accounts.find(({ id }) => id === person.account);
    const participant = contactName(ticket, person);
    const company = account && account.name !== participant ? account.name : '';
    const name = company ? `${participant} · ${company}` : participant;
    const subject = ticket.subject || '(No subject)';
    const selected = ticket.id === S.selected;
    const status = SQ.ticketStatus(ticket);
    const showStatus = q.active || status.id !== status.category || status.category === 'waiting';
    const until = activeSnoozeDeadline(ticket);
    const deadline = until === null ? null : deadlineFormat.format(until);
    return `<li class="hid-worklist-list-row${selected ? ' hid-worklist-selected' : ''}${ticket.unread ? ' sqn-unread' : ''}${marked.has(ticket.id) ? ' hid-worklist-marked' : ''}">
      <label class="hid-worklist-mark sqn-row-mark" title="Select ${e(subject)}"><input type="checkbox" data-n-change="mark" data-id="${e(ticket.id)}" aria-label="Select ${e(subject)} (${e(ticket.id)})" ${marked.has(ticket.id) ? 'checked' : ''}></label>
      <button type="button" class="hid-worklist-action hid-worklist-action-stack" data-n="open" data-id="${e(ticket.id)}" aria-label="${e(`${name}: ${subject}, ${ticket.id}${showStatus ? `, ${status.label}` : ''}${deadline ? `, Snoozed until ${deadline}` : ''}`)}" ${selected ? 'aria-current="true"' : ''}>
        <span class="hid-worklist-line sqn-row-top"><span class="hid-worklist-ellipsis sqn-row-name">${ticket.kind === 'discussion' || ticket.kind === 'task' ? svg(ticket.kind === 'task' ? 'task' : 'comment') : ''}${e(participant)}${company ? `<span class="sqn-row-company"> · ${e(company)}</span>` : ''}${owner ? `<span class="sqn-row-owner"> › ${e(ticket.owner === 'me' ? 'Me' : owner.name.split(' ')[0])}</span>` : ''}</span><time class="hid-worklist-number" datetime="${e(ticket.date)}" title="${e(`${timeFormat.format(new Date(ticket.date))}, ${clockFormat.format(new Date(ticket.date))}`)}">${dateLabel(ticket.date)}</time></span>
        <span class="hid-worklist-line sqn-row-subject"><span class="hid-worklist-ellipsis">${highlight(subject)}</span>${showStatus ? rowStatus(status) : ''}</span>
        <span class="hid-worklist-line"><span class="hid-worklist-ellipsis sqn-row-preview">${highlight(preview(ticket))}</span>${q.active ? `<span class="hid-worklist-number sqn-row-inbox" title="${e(ticket.id)}">${e(inboxName(ticket.inbox))}</span>` : tag ? `<span class="sqn-row-tag" data-tone="${/urgent/i.test(tag) ? 'warm' : /vip/i.test(tag) ? 'green' : 'neutral'}">${e(tag)}</span>` : ''}</span>
        ${deadline ? `<time class="sqn-row-deadline" datetime="${e(ticket.snooze)}">${svg('clock')} ${e(deadline)}</time>` : ''}
      </button></li>`;
  }

  function emptyMarkup() {
    const filtered = Object.keys(q.active ? q.filters : route().filters).length > 0;
    const title = q.active ? 'No conversations found' : filtered ? 'No matching conversations' : S.view === 'open' ? 'You’re all caught up' : `Nothing in ${viewLabel(S.view)}`;
    const advice = filtered ? 'Remove filters to see more conversations.' : q.active ? 'Try a different search or look in all inboxes.' : 'Conversations will appear here when they match this view.';
    return `<div class="sqn-empty">${svg(q.active ? 'search' : 'inbox')}<strong>${e(title)}</strong><p>${e(advice)}</p>${filtered ? '<button type="button" data-n="clear-filters">Clear filters</button>' : q.active && q.scope !== 'all' ? '<button type="button" data-n="all-inboxes">Search all inboxes</button>' : ''}</div>`;
  }

  function migrateSearchSnooze(filters) {
    if (filters.status !== 'snoozed') return;
    delete filters.status;
    filters.snoozed = true;
  }

  function exactStatuses(inboxId) {
    if (inboxId) return SQ.ticketStatuses(inboxId);
    const byId = new Map();
    for (const inbox of SQ.inboxes) {
      for (const status of SQ.ticketStatuses(inbox.id)) byId.set(status.id, status);
    }
    return [...byId.values()];
  }

  function queueInbox() {
    if (S.view.startsWith('inbox:')) return S.view.slice(6);
    if (S.view === 'work') return personalInbox()?.id;
    return route().filters.inbox;
  }

  function searchInbox(model) {
    return model.scope.startsWith('inbox:') ? model.scope.slice(6) : model.filters.inbox;
  }

  function clearUnavailableStatus(filters, inboxId) {
    const id = filters.status;
    if (id && !id.startsWith(categoryFilterPrefix) && inboxId && !SQ.resolveTicketStatus(inboxId, id)) delete filters.status;
  }

  function filterDefinitions(inboxId) {
    const statusGroups = [
      ['Categories', statusCategories.map((category) => [`${categoryFilterPrefix}${category}`, `Any ${category} status`])],
      ['Ticket statuses', exactStatuses(inboxId).map(({ id, label }) => [id, label])]
    ];
    const catalog = {
      inbox: ['Inbox', SQ.inboxes.map(({ id, name }) => [id, name])],
      tag: ['Tag', allTags().map((tag) => [tag, tag])],
      owner: ['Assignee', [['unassigned', 'Unassigned'], ...S.teammates.map(({ id, name }) => [id, name])]],
      status: ['Ticket statuses', statusGroups.flatMap(([, choices]) => choices), statusGroups],
      snoozed: ['Snoozed', null],
      kind: ['Type', Object.entries(kinds)],
      from: ['From', S.contacts.map(({ id, name, email }) => [id, `${name} · ${email}`])],
      to: ['To', [...new Set(S.tickets.flatMap(recipients))].filter((item) => typeof item === 'string').sort().map((value) => [value, value])],
      in: ['In', [['messages', 'Messages'], ['comments', 'Comments'], ['attachments', 'Attachments']]],
      unread: ['Unread', null], attachments: ['Has attachments', null], after: ['On or after', 'date'], before: ['On or before', 'date']
    };
    return catalog;
  }

  function filterLabel(catalog, key, value) {
    const [name, choices] = catalog[key];
    if (value === true) return name;
    if (choices === 'date') return `${name}: ${value}`;
    return `${name}: ${choices.find(([id]) => id === value)?.[1] || value}`;
  }

  function renderList() {
    recordListScroll();
    if (activeProduct() !== 'inbox') {
      list.replaceChildren();
      return;
    }
    const tickets = rows();
    const keys = new Set(tickets.map(({ id }) => id));
    for (const id of marked) if (!keys.has(id)) marked.delete(id);
    const tabs = q.active ? [] : listTabs();
    const settings = route();
    const defs = !q.active && Object.keys(settings.filters).length ? filterDefinitions(queueInbox()) : null;
    const count = marked.size;
    const canUpdate = count && tickets.every((ticket) => !marked.has(ticket.id) || live(ticket));
    listKey = q.active ? 'search' : `${S.view}/${settings.tab}`;
    list.innerHTML = `<header class="sqn-list-head"><div class="sqn-list-bar">
      ${!q.active ? btn('sidebar', 'Inbox sidebar', 'show-sidebar') : ''}<h2 class="sqn-list-title" tabindex="-1">${e(q.active ? `${tickets.length} ${tickets.length === 1 ? 'result' : 'results'}` : viewLabel(S.view))}</h2>
      <div class="sqn-list-tools">${!q.active ? btn('search', 'Search', 'search') : ''}${!q.active ? btn('filter', 'Filter conversations', 'queue-filter', `aria-expanded="${menu?.name === 'queue-filter'}"`) : ''}${btn('sort', 'Sort conversations', 'sort', `aria-expanded="${menu?.name === 'sort'}"`)}${btn('dotsV', 'Conversation list options', 'list-options', `aria-expanded="${menu?.name === 'list-options'}"`)}</div></div>
      ${tabs.length ? `<div class="sqn-list-tabs" aria-label="Ticket status groups">${tabs.map(([id, title]) => `<button type="button" class="sqn-chip" data-n="tab" data-tab="${id}" aria-pressed="${settings.tab === id}">${title}</button>`).join('')}${S.view !== 'later' ? btn('dotsV', 'More status tabs', 'other-tabs') : ''}</div>` : ''}
      ${!q.active && Object.keys(settings.filters).length ? `<div class="sqn-list-chips">${Object.entries(settings.filters).map(([key, value]) => `<button type="button" class="sqn-chip" data-n="remove-filter" data-filter="${key}" aria-label="Remove ${e(filterLabel(defs, key, value))}">${e(filterLabel(defs, key, value))}${svg('close')}</button>`).join('')}</div>` : ''}
      ${count ? `<div class="sqn-bulk"><button type="button" data-n="select-all" title="Select all visible conversations">${count} selected</button>${canUpdate ? btn('person', 'Assign selected conversations', 'bulk-owner') + btn('done', 'Change status of selected conversations', 'bulk-status') : ''}${btn('dots', 'More bulk actions', 'bulk-more')}${btn('close', 'Clear selection', 'clear-selection')}</div>` : ''}
    </header><div class="hid-worklist-scroll sqn-list-scroll">${tickets.length ? `<ul class="hid-worklist-list" aria-label="${q.active ? 'Search results' : 'Conversations'}">${tickets.map(rowMarkup).join('')}</ul>` : emptyMarkup()}</div>`;
    list.querySelector('.sqn-list-scroll').scrollTop = scrolls.get(listKey) || 0;
  }

  function options(items, value, placeholder = '') {
    return (placeholder ? `<option value="">${e(placeholder)}</option>` : '') + items.map(([id, title]) => `<option value="${e(id)}"${id === value ? ' selected' : ''}>${e(title)}</option>`).join('');
  }

  function scopeOptions(model) {
    const inboxes = SQ.inboxes.map(({ id, name }) => [`inbox:${id}`, name]);
    return options([['all', 'All inboxes'], ['sidebar', 'My sidebar'], ...inboxes], model.scope);
  }

  function filterInput(catalog, key, model) {
    const [name, choices, groups] = catalog[key];
    const label = key === 'status' ? 'Status' : name;
    const value = model.filters[key];
    if (!choices) return `<button type="button" class="sqn-chip sqn-search-filter" data-n="toggle-search-filter" data-filter="${key}" aria-pressed="${Boolean(value)}">${e(label)}</button>`;
    if (choices === 'date') return `<label class="sqn-date-chip ${value ? 'sqn-on' : ''}">${e(label)} <input type="date" aria-label="${e(label)}" data-n-change="search-filter" data-filter="${key}" value="${e(value || '')}"></label>`;
    const displayValue = choices.find(([id]) => id === value)?.[1];
    const choicesMarkup = groups
      ? `<option value="">Any status</option>${groups.map(([group, values]) => `<optgroup label="${e(group)}">${options(values, value)}</optgroup>`).join('')}`
      : options(choices, value, `Any ${lower(label)}`);
    return `<label class="sqn-select-chip ${value ? 'sqn-on' : ''}"><span title="${e(displayValue || label)}">${e(displayValue ? `${label}: ${displayValue}` : label)}</span>${svg('down')}<select aria-label="${e(label)}" data-n-change="search-filter" data-filter="${key}">${choicesMarkup}</select></label>`;
  }

  function searchFilters(model, advanced) {
    const defs = filterDefinitions(searchInbox(model));
    const base = ['from', 'to', 'attachments', 'status', 'snoozed', 'in', 'tag'];
    const more = ['after', 'before', 'kind', 'owner', 'inbox'];
    const scope = model === q ? `<label class="sqn-select-chip sqn-on sqn-scope">${svg('inbox')}<span>${e(model.scope === 'all' ? 'All inboxes' : model.scope === 'sidebar' ? 'My sidebar' : inboxName(model.scope.slice(6)))}</span>${svg('down')}<select aria-label="Search scope" data-n-change="scope">${scopeOptions(model)}</select></label>` : '';
    return `<div class="sqn-search-filters" aria-label="Search filters">${scope}${base.map((key) => filterInput(defs, key, model)).join('')}
      ${model === q ? `<button type="button" class="sqn-filters-more" data-n="advanced" aria-expanded="${advanced}">${advanced ? 'Fewer filters' : 'More filters'}</button>` : ''}${more.filter((key) => advanced || model.filters[key]).map((key) => filterInput(defs, key, model)).join('')}</div>`;
  }

  function renderSearch() {
    if (!q.active || activeProduct() !== 'inbox') {
      searchMount.hidden = true;
      searchMount.replaceChildren();
      return;
    }
    searchMount.hidden = false;
    searchMount.innerHTML = `<div class="sqn-search-screen"><form class="sqn-search-line" data-n-form="search">
      ${btn('back', 'Back to inbox', 'exit-search')}${svg('search')}<input aria-label="Search conversations" type="search" value="${e(searchInput ?? q.query)}" placeholder="Search conversations…" autocomplete="off">${btn('close', 'Clear search query', 'clear-query')}${btn('filter', 'Advanced search filters', 'advanced', `aria-expanded="${Boolean(q.advanced)}"`)}</form>${searchFilters(q, Boolean(q.advanced))}</div>`;
  }

  function renderNavigation() {
    const focused = document.activeElement;
    const listControl = menu?.element.contains(focused) ? menu.anchor : focused;
    if (!pendingFocus && list.contains(listControl)) {
      const fields = ['data-n', 'data-n-change', 'data-id', 'data-tab', 'data-filter'];
      const selector = fields.filter((field) => listControl.hasAttribute(field))
        .map((field) => `[${field}="${CSS.escape(listControl.getAttribute(field))}"]`).join('');
      pendingFocus = () => (selector && list.querySelector(selector)) || list.querySelector('.sqn-list-title');
    }
    closeMenu();
    const sideScroll = sidebar.querySelector('.sqn-sidebar-scroll')?.scrollTop || 0;
    const searchField = searchMount.querySelector('input[type=search]');
    const restoreSearch = !pendingFocus && searchField && document.activeElement === searchField
      ? [searchField.selectionStart, searchField.selectionEnd] : null;
    sidebar.classList.toggle('sqn-sidebar-collapsed', Boolean(S.settings.sidebarCollapsed));
    sidebar.classList.toggle('sqn-sidebar-peek', Boolean(S.settings.sidebarCollapsed) && S.pane === 'sidebar');
    renderRail();
    renderSidebar();
    renderSearch();
    renderList();
    if (dialogModel?.kind === 'search') fillDialogResults();
    const sideScroller = sidebar.querySelector('.sqn-sidebar-scroll');
    if (sideScroller) sideScroller.scrollTop = sideScroll;
    focusPending();
    if (restoreSearch) {
      const field = searchMount.querySelector('input[type=search]');
      if (field?.getClientRects().length) {
        field.focus({ preventScroll: true });
        field.setSelectionRange(...restoreSearch);
      }
    }
  }

  function showSidebar() {
    S.pane = S.pane === 'sidebar' ? 'list' : 'sidebar';
    pendingFocus = () => S.pane === 'sidebar' ? sidebar.querySelector('[data-n="search"]') : list.querySelector('.sqn-list-title');
    SQ.render();
  }

  function back() {
    if (S.product !== 'inbox') {
      SQ.product('inbox');
      return;
    }
    if (S.pane === 'thread') {
      S.pane = 'list';
      pendingFocus = () => S.selected && rowButton(S.selected) || list.querySelector('.sqn-list-title');
      SQ.render();
    } else if (S.pane === 'sidebar') {
      S.pane = 'list';
      SQ.render();
    } else if (q.active) {
      exitSearch();
    } else {
      showSidebar();
    }
  }

  function exitSearch() {
    q.active = false;
    searchInput = null;
    marked.clear();
    S.view = q.originView || S.view;
    S.selected = rows().some(({ id }) => id === q.originSelected) ? q.originSelected : null;
    S.pane = q.originPane === 'sidebar' ? 'sidebar' : q.originPane === 'thread' && S.selected ? 'thread' : 'list';
    pendingFocus = () => {
      const origin = q.originFocus;
      const mount = origin?.mount === 'sidebar' ? sidebar : origin?.mount === 'list' ? list : null;
      const trigger = mount?.querySelector(origin.selector);
      if (visible(trigger)) return trigger;
      return [sidebar.querySelector('[data-n="search"]'), list.querySelector('[data-n="search"]'), list.querySelector('.sqn-list-title'), rail.querySelector('[data-product="inbox"]')].find(visible);
    };
    SQ.save();
    SQ.render();
  }

  function rememberSearch(model) {
    if (!model.query.trim()) return;
    const item = { query: model.query.trim(), scope: model.scope, filters: { ...model.filters } };
    q.recents = [item, ...(q.recents || []).filter((prior) => prior.query !== item.query || prior.scope !== item.scope)].slice(0, 6);
  }

  function searchOrigin(trigger) {
    if (sidebar.contains(trigger)) {
      return {
        mount: 'sidebar',
        selector: trigger.dataset.view ? `[data-view="${CSS.escape(trigger.dataset.view)}"]` : '[data-n="search"]'
      };
    }
    if (list.contains(trigger)) {
      return {
        mount: 'list',
        selector: trigger.dataset.id ? `[data-n="open"][data-id="${CSS.escape(trigger.dataset.id)}"]` :
          trigger.dataset.n === 'search' ? '[data-n="search"]' : '.sqn-list-title'
      };
    }
    return null;
  }

  function runSearch(model, selected = null) {
    if (!q.active) {
      q.originView = S.view;
      q.originSelected = S.selected;
      q.originPane = S.pane;
      q.originFocus = searchOrigin(model.trigger);
    }
    closeDialog(false);
    q.active = true;
    searchInput = null;
    q.query = model.query.trim();
    q.scope = model.scope;
    q.filters = { ...model.filters };
    migrateSearchSnooze(q.filters);
    q.advanced = model.advanced;
    rememberSearch(q);
    scrolls.set('search', 0);
    if (listKey === 'search') listKey = null;
    marked.clear();
    const tickets = rows();
    S.selected = tickets.find(({ id }) => id === (selected || S.selected))?.id || tickets[0]?.id || null;
    S.pane = 'list';
    if (S.product !== 'inbox') SQ.product('inbox');
    if (selected) openRow(selected);
    else {
      pendingFocus = () => searchMount.querySelector('input[type=search]');
      SQ.save();
      SQ.render();
    }
  }

  function updateSearch(model, focus) {
    if (model !== q) {
      renderSearchDialogFilters();
      fillDialogResults();
      if (focus) dialog.querySelector(focus)?.focus();
      return;
    }
    if (!S.selected) S.selected = rows()[0]?.id || null;
    pendingFocus = focus ? () => searchMount.querySelector(focus) : null;
    SQ.save();
    SQ.render();
  }

  function currentScope() {
    if (S.view.startsWith('inbox:')) return S.view;
    if (S.view === 'work' && personalInbox()) return `inbox:${personalInbox().id}`;
    return 'all';
  }

  function openDialog(kind, trigger) {
    closeMenu();
    if (dialog) closeDialog(false);
    dialogModel = kind === 'search' ? { kind, query: '', scope: currentScope(), filters: {}, advanced: false, cursor: -1, trigger }
      : { kind, query: '', cursor: -1, trigger };
    dialog = document.createElement('dialog');
    dialog.className = 'sqn-dialog';
    dialog.setAttribute('aria-label', kind === 'search' ? 'Search' : kind === 'switch' ? 'Quick switcher' : 'Keyboard shortcuts');
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeDialog(); });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) closeDialog();
    });
    rail.parentElement.append(dialog);
    if (kind === 'shortcuts') {
      dialog.innerHTML = `<div class="sqn-shortcuts"><header><h2>Keyboard shortcuts</h2>${btn('close', 'Close shortcuts', 'close-dialog')}</header><dl>${[
        ['Search conversations', 'Shift + F'], ['Quick switcher', '⌘ / Ctrl + K'], ['Previous or next conversation', '↑ / ↓'], ['Extend selection', 'Shift + ↑ / ↓'], ['Select all visible conversations', '⌘ / Ctrl + A'], ['Assign to me', 'Shift + A'], ['Back', '⌘ / Ctrl + ['], ['Return to inbox', 'Alt + 1']
      ].map(([name, keys]) => `<div><dt>${name}</dt><dd><kbd>${keys}</kbd></dd></div>`).join('')}</dl></div>`;
    } else {
      const label = kind === 'search' ? 'Search conversations' : 'Jump to…';
      dialog.innerHTML = `<form class="sqn-search-line" data-n-form="dialog">${svg('search')}
        <input type="search" aria-label="${label}" placeholder="${label}" value="${e(dialogModel.query)}" autocomplete="off">
        ${kind === 'search' ? '<label class="sqn-popup-scope"><select aria-label="Search scope" data-n-change="scope">' + scopeOptions(dialogModel) + '</select></label>' + btn('filter', 'Advanced search filters', 'advanced', 'aria-expanded="false"') : ''}${btn('close', 'Close', 'close-dialog')}</form>
        <div data-n-region="filters" hidden></div><div class="sqn-dialog-results" data-n-region="results"></div><div class="sqn-sr-only" data-n-region="active-suggestion" aria-live="polite"></div>`;
      fillDialogResults();
    }
    dialog.showModal();
    (dialog.querySelector('input') || dialog.querySelector('button')).focus();
  }

  function renderSearchDialogFilters() {
    const region = dialog.querySelector('[data-n-region="filters"]');
    region.hidden = !dialogModel.advanced;
    dialog.querySelector('[data-n="advanced"]').setAttribute('aria-expanded', String(dialogModel.advanced));
    region.innerHTML = dialogModel.advanced ? searchFilters(dialogModel, true) : '';
    dialog.querySelector('.sqn-popup-scope select').value = dialogModel.scope;
  }

  function fillDialogResults() {
    dialogModel.cursor = -1;
    dialog.querySelector('[data-n-region="active-suggestion"]').textContent = '';
    const region = dialog.querySelector('[data-n-region="results"]');
    const model = dialogModel;
    if (model.kind === 'switch') {
      const destinations = [
        ...personal.filter(([id]) => id !== 'work' || personalInbox()).map(([id, title, icon]) => [id, title, icon, 'switch-view']),
        ...savedViews.map(([id, title, icon]) => [id, title, icon, 'switch-view']),
        ['shared', viewLabel('shared'), 'layers', 'switch-view'],
        ...sharedInboxes().map(({ id, name }) => [`inbox:${id}`, name, 'inbox', 'switch-view']),
        ...allTags().map((tag) => [`tag:${tag}`, tag, 'tag', 'switch-view']),
        ...products.map(([id, title, icon]) => [id, title, icon, 'switch-product'])
      ].filter(([, title]) => lower(title).includes(lower(model.query.trim())));
      region.innerHTML = destinations.length ? `<p class="sqn-result-heading">${model.query ? 'Matching destinations' : 'Go to'}</p>${destinations.map(([id, title, glyph, action]) => `<button class="sqn-suggestion" type="button" data-n="${action}" data-id="${e(id)}" data-suggestion>${svg(glyph)}<span>${e(title)}</span></button>`).join('')}` : '<p class="sqn-no-suggestion">No matching destinations</p>';
      return;
    }
    const searching = model.query.trim() || Object.keys(model.filters).length;
    const matches = searching ? sortTickets(searchTickets(model), 'newest').slice(0, 5) : [];
    if (searching) {
      region.innerHTML = `<p class="sqn-result-heading">Top results</p>${matches.length ? matches.map((ticket) => `<button type="button" class="sqn-suggestion" data-n="suggested-ticket" data-suggestion data-id="${e(ticket.id)}">${svg('inbox')}<span><strong>${highlight(ticket.subject, model)}</strong><small>${e(contactName(ticket))} · ${e(inboxName(ticket.inbox))} · ${e(ticket.id)}</small></span>${rowStatus(SQ.ticketStatus(ticket))}<time>${dateLabel(ticket.date)}</time></button>`).join('') : '<p class="sqn-no-suggestion">No conversations match in this scope.</p>'}<button class="sqn-view-results" type="button" data-n="run-search" data-suggestion>View results <kbd>Enter</kbd></button>`;
    } else {
      const recents = q.recents || [];
      region.innerHTML = `${recents.length ? `<p class="sqn-result-heading">Recent searches</p>${recents.map(({ query, scope }, index) => `<button type="button" class="sqn-suggestion" data-n="recent" data-id="${index}" data-suggestion>${svg('clock')}<span>${e(query)}</span><small>${e(scope.startsWith('inbox:') ? inboxName(scope.slice(6)) : scope === 'sidebar' ? 'My sidebar' : 'All inboxes')}</small></button>`).join('')}` : '<p class="sqn-no-suggestion">Search for a subject, sender, or words in a conversation.</p>'}<p class="sqn-result-heading">Advanced filters</p><div class="sqn-query-tokens">${['from:', 'subject:', 'ticket_status:', 'assignee:', 'tag:', 'has:attachment', 'ticket_id:'].map((token) => `<button type="button" class="sqn-chip" data-n="token" data-id="${token}">${token}</button>`).join('')}</div>`;
    }
  }

  function closeDialog(restore = true) {
    if (!dialog) return;
    const trigger = dialogModel.trigger;
    dialog.close();
    dialog.remove();
    dialog = dialogModel = null;
    if (restore && trigger?.isConnected) trigger.focus();
  }

  function openMenu(name, anchor) {
    if (menu?.name === name) { closeMenu(true); return; }
    closeMenu();
    filterChoice = null;
    const element = document.createElement('div');
    element.className = 'sqn-menu';
    element.setAttribute('role', 'group');
    element.setAttribute('aria-label', anchor.getAttribute('aria-label') || anchor.textContent.trim());
    menu = { name, anchor, element };
    anchor.setAttribute('aria-expanded', 'true');
    rail.parentElement.append(element);
    drawMenu();
    element.querySelector('button')?.focus({ preventScroll: true });
  }

  function menuItem(action, label, value = '', glyph = '', checked) {
    const pressed = typeof checked === 'boolean' ? ` aria-pressed="${checked}"` : '';
    return `<button type="button" class="sqn-menu-item" data-n="${action}" data-id="${e(value)}"${pressed}>${glyph ? svg(glyph) : ''}<span>${e(label)}</span>${checked ? svg('check') : ''}</button>`;
  }

  function drawMenu() {
    const { name, anchor, element } = menu;
    const defs = name === 'queue-filter' || name === 'bulk-owner' ? filterDefinitions(queueInbox()) : null;
    if (name === 'create') element.innerHTML = [['email', 'New message', 'draft'], ['discussion', 'New discussion', 'comment'], ['task', 'New task', 'task']].map(([id, title, icon]) => `<button type="button" class="sqn-menu-item" data-n="compose" data-kind="${id}">${svg(icon)}<span>${title}</span></button>`).join('');
    if (name === 'profile') element.innerHTML = `<div class="sqn-menu-title">${e(agent('me')?.name || 'My profile')}</div>${['Available', 'Away', 'Busy'].map((value) => menuItem('availability', value, lower(value), '', lower(S.settings.availability || agent('me')?.availability) === lower(value))).join('')}${menuItem('product-settings', 'Settings', '', 'settings')}`;
    if (name === 'sort') element.innerHTML = `<div class="sqn-menu-title">Sort by</div>${Object.entries(recent).map(([id, title]) => menuItem('set-sort', title, id, '', (q.active ? q : route()).sort === id)).join('')}<div class="sqn-menu-title">Message timestamps</div>${menuItem('timestamps', 'Relative time', 'relative', '', S.settings.timestamps !== 'exact')}${menuItem('timestamps', 'Exact time', 'exact', '', S.settings.timestamps === 'exact')}`;
    if (name === 'list-options') element.innerHTML = `${menuItem('select-all', 'Select all conversations', '', 'check')}${menuItem('switch', 'Quick switcher', '', 'app')}${menuItem('shortcuts', 'Keyboard shortcuts', '', 'shortcut')}`;
    if (name === 'other-tabs') element.innerHTML = [['snoozed', 'Snoozed'], ['all', 'All conversations']].map(([id, title]) => menuItem('menu-tab', title, id, '', route().tab === id)).join('');
    if (name === 'bulk-owner') element.innerHTML = `<div class="sqn-menu-title">Assign to</div>${defs.owner[1].map(([id, title]) => menuItem('bulk-apply', title, id, 'person')).join('')}`;
    if (name === 'bulk-status') {
      const inboxes = [...new Set(S.tickets.filter(({ id }) => marked.has(id)).map(({ inbox }) => inbox))];
      const choices = SQ.ticketStatuses(inboxes[0]).filter(({ id }) => inboxes.every((inbox) => SQ.resolveTicketStatus(inbox, id)));
      element.innerHTML = `<div class="sqn-menu-title">Set status</div>${choices.map(({ id, category, label }) => menuItem('bulk-apply', label, id, category === 'resolved' ? 'done' : 'clock')).join('')}`;
    }
    if (name === 'bulk-more') element.innerHTML = `${menuItem('bulk-apply', 'Mark as read', 'read')}${menuItem('bulk-apply', 'Mark as unread', 'unread')}${menuItem('bulk-apply', S.view === 'trash' ? 'Restore' : 'Move to trash', S.view === 'trash' ? 'restore' : 'trash', 'trash')}`;
    if (name === 'queue-filter') {
      const filters = route().filters;
      if (!filterChoice) element.innerHTML = `<div class="sqn-menu-title">Filter conversations</div>${['inbox', 'tag', 'owner', 'status', 'snoozed', 'kind', 'unread'].map((key) => {
        const [label, choices] = defs[key];
        return menuItem(choices ? 'queue-field' : 'queue-toggle', label, key, key === 'snoozed' ? 'clock' : key === 'inbox' || key === 'tag' ? key : '', Boolean(filters[key]));
      }).join('')}${Object.keys(filters).length ? menuItem('clear-filters', 'Clear all filters', '', 'close') : ''}`;
      else {
        const [label, values, groups = [[label, values]]] = defs[filterChoice];
        element.innerHTML = menuItem('queue-field', 'All filters', '', 'back') + groups.map(([heading, choices]) =>
          `<div class="sqn-menu-title">${e(heading)}</div>${choices.map(([id, value]) => menuItem('queue-value', value, id, '', id === filters[filterChoice])).join('')}`
        ).join('');
      }
    }
    const box = anchor.getBoundingClientRect();
    const height = element.offsetHeight;
    element.style.left = `${Math.max(7, Math.min(box.left, innerWidth - element.offsetWidth - 7))}px`;
    element.style.top = `${Math.max(7, box.bottom + height + 10 <= innerHeight ? box.bottom + 4 : box.top - height - 4)}px`;
  }

  function closeMenu(restore = false) {
    if (!menu) return;
    const { anchor, element } = menu;
    anchor.setAttribute('aria-expanded', 'false');
    element.remove();
    menu = null;
    if (restore && anchor.isConnected) anchor.focus();
  }

  function assign(ids, owner) {
    for (const id of ids) SQ.assign(id, owner);
  }

  function bulkApply(value) {
    const mode = menu.name;
    const tickets = S.tickets.filter(({ id }) => marked.has(id));
    if (mode === 'bulk-status' && (tickets.length !== marked.size || tickets.some((ticket) =>
      !live(ticket) || !SQ.resolveTicketStatus(ticket.inbox, value)))) {
      closeMenu(true);
      SQ.notice('That ticket status is no longer available for the selection.');
      return;
    }
    closeMenu();
    marked.clear();
    focusAction('list-options');
    if (mode === 'bulk-owner') {
      assign(tickets.map(({ id }) => id), value === 'unassigned' ? null : value);
      SQ.render();
      return;
    }
    for (const ticket of tickets) {
      if (mode === 'bulk-status') {
        SQ.changeTicketStatus(ticket, value);
      } else if (value === 'read' || value === 'unread') {
        ticket.unread = value === 'unread';
      } else {
        ticket.trashed = value === 'trash';
        ticket.events.push({ kind: 'activity', author: 'me', body: ticket.trashed ? 'Moved conversation to Trash.' : 'Restored conversation from Trash.', date: new Date().toISOString() });
      }
    }
    SQ.save();
    SQ.render();
    SQ.notice(`${tickets.length} ${tickets.length === 1 ? 'conversation' : 'conversations'} updated`);
  }

  function openRow(id, focus = false) {
    if (focus) pendingFocus = () => rowButton(id);
    SQ.open(id);
    if (focus && rowButton(id)?.getClientRects().length) rowButton(id).scrollIntoView({ block: 'nearest' });
  }

  function focusAction(action) {
    pendingFocus = () => list.querySelector(`[data-n="${action}"]`);
  }

  function click(event) {
    const element = event.target.closest('button[data-n]');
    if (!element || element.closest('#sq-rail, #sq-sidebar, #sq-list, #sq-search, .sqn-menu, .sqn-dialog') === null) {
      if (menu && !menu.element.contains(event.target)) closeMenu();
      return;
    }
    const { n: action, id, view, kind, product, group: groupId, filter, tab } = element.dataset;
    const model = element.closest('.sqn-dialog') ? dialogModel : q;
    if (['create', 'profile', 'sort', 'queue-filter', 'list-options', 'other-tabs', 'bulk-owner', 'bulk-status', 'bulk-more'].includes(action)) {
      openMenu(action, element);
      return;
    }
    if (menu && !menu.element.contains(element)) closeMenu();
    switch (action) {
      case 'sidebar':
        if (getComputedStyle(sidebar).position === 'fixed' || !list.getClientRects().length) showSidebar();
        else {
          S.settings.sidebarCollapsed = !S.settings.sidebarCollapsed;
          if (S.pane === 'sidebar') S.pane = 'list';
          SQ.save();
          pendingFocus = () => rail.querySelector('[data-n="sidebar"]');
          SQ.render();
        }
        break;
      case 'show-sidebar':
        if (S.settings.sidebarCollapsed && sidebar.classList.contains('sqn-sidebar-collapsed')) {
          S.settings.sidebarCollapsed = false;
          SQ.save();
        }
        showSidebar();
        break;
      case 'product':
        if (product === 'inbox' && S.product === 'inbox' && sidebar.classList.contains('sqn-sidebar-collapsed')) showSidebar();
        else if (product === 'inbox' && S.product === 'inbox' && S.pane === 'thread' && !list.getClientRects().length) back();
        else if (product !== S.product) SQ.product(product);
        break;
      case 'product-settings': closeMenu(); SQ.product('settings'); break;
      case 'route': selectRoute(view); break;
      case 'group': {
        const scroller = sidebar.querySelector('.sqn-sidebar-scroll');
        const top = scroller.scrollTop;
        openBranches[groupId] = !openBranches[groupId];
        renderSidebar();
        sidebar.querySelector('.sqn-sidebar-scroll').scrollTop = top;
        sidebar.querySelector(`[data-group="${groupId}"]`)?.focus();
        break;
      }
      case 'compose': closeMenu(); SQ.compose(kind); break;
      case 'search': openDialog('search', element); break;
      case 'switch': openDialog('switch', menu?.anchor || element); break;
      case 'shortcuts': openDialog('shortcuts', menu?.anchor || element); break;
      case 'close-dialog': closeDialog(); break;
      case 'open':
        if (event.metaKey || event.ctrlKey) {
          if (!marked.delete(id)) marked.add(id);
          renderList();
          rowButton(id)?.focus({ preventScroll: true });
        } else openRow(id, true);
        break;
      case 'tab': selectedTab(tab); break;
      case 'menu-tab': closeMenu(); selectedTab(id); break;
      case 'set-sort': {
        const state = q.active ? q : route();
        state.sort = id;
        closeMenu(); focusAction('sort'); renderList(); focusPending();
        break;
      }
      case 'timestamps': S.settings.timestamps = id; closeMenu(); SQ.save(); focusAction('sort'); renderList(); focusPending(); break;
      case 'availability': {
        S.settings.availability = id;
        agent('me').availability = id;
        closeMenu(); SQ.save(); SQ.render();
        rail.querySelector('[data-n="profile"]')?.focus(); SQ.notice(`Availability set to ${id}`);
        break;
      }
      case 'queue-field':
        filterChoice = id || null;
        drawMenu();
        menu.element.querySelector('button')?.focus();
        break;
      case 'queue-toggle':
      case 'queue-value': {
        const filters = route().filters;
        const key = action === 'queue-toggle' ? id : filterChoice;
        const value = action === 'queue-toggle' ? true : id;
        if (filters[key] === value) delete filters[key];
        else filters[key] = value;
        if (key === 'inbox') clearUnavailableStatus(filters, queueInbox());
        closeMenu(); focusAction('queue-filter'); renderList(); focusPending();
        break;
      }
      case 'remove-filter': delete route().filters[filter]; focusAction('queue-filter'); renderList(); focusPending(); break;
      case 'clear-filters':
        if (q.active) { q.filters = {}; updateSearch(q, 'input[type=search]'); }
        else { route().filters = {}; closeMenu(); focusAction('queue-filter'); renderList(); focusPending(); }
        break;
      case 'clear-selection': marked.clear(); focusAction('list-options'); renderList(); focusPending(); break;
      case 'select-all': selectAll(); break;
      case 'bulk-apply': bulkApply(id); break;
      case 'exit-search': exitSearch(); break;
      case 'all-inboxes': q.scope = 'all'; updateSearch(q, '[data-n-change="scope"]'); break;
      case 'clear-query': searchInput = null; q.query = ''; updateSearch(q, 'input[type=search]'); break;
      case 'advanced':
        model.advanced = !model.advanced;
        if (model === q) { renderSearch(); searchMount.querySelector('[data-n="advanced"]').focus(); }
        else renderSearchDialogFilters();
        break;
      case 'toggle-search-filter':
        if (model.filters[filter]) delete model.filters[filter];
        else model.filters[filter] = true;
        updateSearch(model, `[data-n="toggle-search-filter"][data-filter="${filter}"]`);
        break;
      case 'recent': runSearch(q.recents[Number(id)]); break;
      case 'run-search': runSearch(model); break;
      case 'suggested-ticket': runSearch(model, id); break;
      case 'token': {
        const field = dialog.querySelector('input');
        field.value = `${field.value ? `${field.value} ` : ''}${id}`;
        model.query = field.value;
        fillDialogResults();
        field.focus();
        break;
      }
      case 'switch-view': closeDialog(false); selectRoute(id); break;
      case 'switch-product': closeDialog(false); SQ.product(id); break;
    }
  }

  function change(event) {
    const { nChange: action, filter, id } = event.target.dataset;
    if (!action || !event.target.closest('#sq-list, #sq-search, .sqn-dialog')) return;
    if (action === 'mark') {
      if (event.target.checked) marked.add(id);
      else marked.delete(id);
      renderList();
      list.querySelector(`input[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
      return;
    }
    const model = event.target.closest('.sqn-dialog') ? dialogModel : q;
    if (action === 'scope') model.scope = event.target.value;
    else if (event.target.value) model.filters[filter] = event.target.value;
    else delete model.filters[filter];
    if (action === 'scope' || filter === 'inbox') clearUnavailableStatus(model.filters, searchInbox(model));
    updateSearch(model, `[data-n-change="${action}"]${filter ? `[data-filter="${filter}"]` : ''}`);
  }

  function selectAll() {
    const tickets = rows();
    closeMenu();
    if (!tickets.length) return;
    if (marked.size === tickets.length) marked.clear();
    else for (const ticket of tickets) marked.add(ticket.id);
    renderList();
    (list.querySelector('[data-n="select-all"]') || list.querySelector('.sqn-list-title'))?.focus();
  }

  function dialogKeys(event) {
    if (dialogModel.kind === 'shortcuts') return;
    const choices = [...dialog.querySelectorAll('[data-suggestion]')];
    if (!choices.length) return;
    if (['ArrowDown', 'ArrowUp'].includes(event.key) && !event.target.matches('select, input[type=date]')) {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      dialogModel.cursor = dialogModel.cursor === -1 && delta === -1 ? choices.length - 1 : (dialogModel.cursor + delta + choices.length) % choices.length;
      choices.forEach((button, index) => button.classList.toggle('sqn-suggestion-current', index === dialogModel.cursor));
      choices[dialogModel.cursor].scrollIntoView({ block: 'nearest' });
      dialog.querySelector('[data-n-region="active-suggestion"]').textContent = choices[dialogModel.cursor].textContent.trim();
    } else if (event.key === 'Enter' && event.target.matches('input[type=search]') && dialogModel.cursor >= 0) {
      event.preventDefault();
      choices[dialogModel.cursor].click();
    }
  }

  function keys(event) {
    if (event.defaultPrevented || event.isComposing) return;
    if (dialog) { dialogKeys(event); return; }
    if (menu && event.key === 'Escape') { event.preventDefault(); closeMenu(true); return; }
    if (event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], dialog, [aria-modal="true"]')) return;
    if (menu) return;
    const key = lower(event.key);
    const command = event.metaKey || event.ctrlKey;
    const inbox = S.product === 'inbox';
    if ((command && key === 'k' && !event.shiftKey) || (command && event.shiftKey && key === 'p')) { event.preventDefault(); openDialog('switch', document.activeElement); return; }
    if (inbox && ((event.shiftKey && key === 'f' && !event.altKey) || (key === '/' && !command && !event.altKey))) {
      event.preventDefault();
      if (q.active) searchMount.querySelector('input[type=search]')?.focus();
      else openDialog('search', document.activeElement);
      return;
    }
    if ((event.altKey || event.ctrlKey) && !event.shiftKey && /^[1-7]$/.test(key)) { event.preventDefault(); SQ.product(products[Number(key) - 1][0]); return; }
    if (command && key === '[') { event.preventDefault(); back(); return; }
    if (!inbox || S.pane === 'sidebar') return;
    if (event.shiftKey && key === 'a' && S.selected && !event.altKey) {
      const ticket = S.tickets.find(({ id }) => id === S.selected);
      if (!ticket || !live(ticket)) return;
      event.preventDefault();
      assign([ticket.id], 'me');
      return;
    }
    const onList = event.target === document.body || list.contains(event.target);
    if (!onList) return;
    if (command && key === 'a') { event.preventDefault(); selectAll(); return; }
    if (key === 'arrowup' || key === 'arrowdown') {
      const tickets = rows();
      if (!tickets.length) return;
      const index = tickets.findIndex(({ id }) => id === S.selected);
      const delta = key === 'arrowup' ? -1 : 1;
      const following = tickets[index < 0 ? (delta > 0 ? 0 : tickets.length - 1) : Math.max(0, Math.min(tickets.length - 1, index + delta))];
      event.preventDefault();
      if (event.shiftKey) {
        if (index >= 0) marked.add(tickets[index].id);
        marked.add(following.id);
      }
      if (S.pane === 'list' && !searchMount.matches(':focus-within') && getComputedStyle(list).getPropertyValue('--sqn-compact').trim() === '1') {
        S.selected = following.id;
        renderList();
        rowButton(following.id)?.focus();
      } else openRow(following.id, true);
    }
  }

  document.addEventListener('click', click);
  document.addEventListener('change', change);
  document.addEventListener('keydown', keys);
  document.addEventListener('input', (event) => {
    if (dialog && event.target === dialog.querySelector('input[type=search]')) {
      dialogModel.query = event.target.value;
      fillDialogResults();
    }
    else if (event.target === searchMount.querySelector('input[type=search]')) searchInput = event.target.value;
  });
  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form.matches('[data-n-form]')) return;
    event.preventDefault();
    if (form.dataset.nForm === 'search') runSearch({ ...q, query: form.querySelector('input').value });
    else if (dialogModel.kind === 'switch') dialog.querySelector('[data-suggestion]')?.click();
    else runSearch(dialogModel);
  });
  window.addEventListener('resize', () => closeMenu());

  SQ.nav = renderNavigation;
  SQ.navBack = back;
  SQ.navSidebar = showSidebar;
})();
