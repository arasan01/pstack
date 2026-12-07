(() => {
  'use strict';

  const app = window.TableBook;
  const { state, html, timeLabel, dateLabel } = app;
  const outcomes = {
    notify: 'Notify', waiting: 'Waiting', booked: 'Booked', seated: 'Seated', completed: 'Completed',
    canceled: 'Canceled', 'no-show': 'No Show', released: 'Released', pickup: 'Pickup', collected: 'Collected',
  };
  const drafts = new Map();
  const directory = { query: '', sort: 'name', guestId: null, tab: 'profile' };
  let resumeKey = null;
  let route = null;
  let confirmation = null;
  let inline = null;
  let menu = false;
  let root;
  let wheelAt = 0;

  const activeDraft = () => route?.kind === 'booking' ? drafts.get(route.key) : null;
  const venueName = (venue) => state.venues.find((item) => item.id === venue)?.name ?? '';
  const selectedVisit = () => route?.kind === 'record' ? app.visit(state.recordId) : null;
  const tableLabel = (id) => app.tablePlacement(id)?.label ?? id;
  function displayName(name) {
    if (state.settings.nameOrder !== 'Last, First') return name;
    const separator = name.lastIndexOf(' ');
    return separator > 0 ? `${name.slice(separator + 1)}, ${name.slice(0, separator)}` : name;
  }
  const guestLabel = (record) => displayName(app.guestName(record.guestId));
  const statusLabel = (record) => record.status === 'booked' && record.confirmed !== false ? 'Confirmed' : outcomes[record.status];
  const durationOf = (record) => record.duration ?? app.turnMinutes(record.size);
  const planOf = (record) => app.tablePlacement(record.tableId)?.plan ?? record.plan ?? 'Dining Room';
  const draftPerson = (draft) => app.guest(draft.guestId) ?? draft.person;
  const focusAttrs = (key) => `data-focus="${html(key)}"`;
  const press = (value) => `aria-pressed="${Boolean(value)}"`;
  const banner = (title, trailing, leading = '') => `<header class="rg-titlebar"><div>${leading}</div><h2>${title}</h2><div>${trailing}</div></header>`;
  const action = (name, text, { value = '', key = `rg-${name}${value ? `-${value}` : ''}`, className = 'rg-btn', attrs = '' } = {}) =>
    `<button type="button" class="${className}" data-rg-action="${name}" data-value="${html(value)}" ${focusAttrs(key)} ${attrs}>${text}</button>`;
  const symbol = (name, text, label, attrs = '') => action(name, text, { className: 'rg-icon', attrs: `aria-label="${label}" ${attrs}` });
  const field = (key, label, value = '', type = 'text', attrs = '') =>
    `<label class="rg-field"><span>${label}</span><input type="${type}" data-rg-input="${key}" ${focusAttrs(`rg-${key}`)} value="${html(value)}" ${attrs}></label>`;
  const memo = (key, label, value = '') => `<label class="rg-field"><span>${label}</span><textarea data-rg-input="${key}" ${focusAttrs(`rg-${key}`)}>${html(value)}</textarea></label>`;
  const select = (key, label, options, selected) => `<label class="rg-field"><span>${label}</span><select ${focusAttrs(`rg-${key}`)} data-rg-select="${key}">${options.map(([value, text]) => `<option value="${html(value)}"${String(value) === String(selected) ? ' selected' : ''}>${html(text)}</option>`).join('')}</select></label>`;
  const search = (key, label, value) => `<label class="rg-search"><span>${label}</span><input type="search" placeholder="Search phone, name, or email" value="${html(value)}" data-rg-input="${key}" ${focusAttrs(`rg-${key}`)} autocomplete="off"></label>`;
  const errorText = (value) => value ? `<p class="rg-error" role="alert">${html(value)}</p>` : '';
  const tabBar = (key, choices, current, extra = '') => `<nav class="rg-tabs ${extra}" aria-label="${key === 'step' ? 'Reservation steps' : 'Record sections'}">${choices.map(([value, name]) => action(key, name, { value, className: 'rg-tab', attrs: press(value === current) })).join('')}</nav>`;

  function recordsFor(guestId) {
    if (!guestId) return [];
    return state.visits.filter((item) => item.guestId === guestId)
      .sort((a, b) => b.date.localeCompare(a.date) || b.time - a.time);
  }

  function matchesGuest(person, query) {
    if (!query) return true;
    const term = query.trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    return [person?.name, person?.phone, person?.email].some((value) => String(value ?? '').toLowerCase().includes(term))
      || Boolean(digits && /^[+\d\s().-]+$/.test(term) && String(person?.phone ?? '').replace(/\D/g, '').includes(digits));
  }

  const tagName = (tag) => typeof tag === 'string' ? tag : tag.name ?? tag.label ?? '';
  const messageText = (message) => typeof message === 'string' ? message : message.text;
  const noteText = (note) => typeof note === 'string' ? note : note.text;
  const isUnread = (message) => Boolean(message.unread ?? message.read === false);

  function filterVisits(visits, { query = '', filter = '', sort = 'time' } = {}) {
    const value = {
      time: (item) => item.time,
      size: (item) => item.size,
      name: (item) => guestLabel(item),
      table: (item) => tableLabel(item.tableId) ?? '\uffff',
      status: (item) => statusLabel(item),
      created: (item) => item.created ?? '',
    }[sort] ?? ((item) => item.time);
    return visits.filter((item) => {
      const person = app.guest(item.guestId);
      if (!matchesGuest(person ?? { name: guestLabel(item) }, query)) return false;
      const tags = [...(item.tags ?? []), ...(person?.tags ?? [])].map((tag) => tagName(tag).toLowerCase());
      switch (filter) {
        case 'vip': return Boolean(person?.vip);
        case 'occasion': return tags.some((tag) => /occasion|anniversary|birthday|celebrat/.test(tag));
        case 'allergy': return tags.some((tag) => /allerg|gluten|nut free|celiac|dairy free/.test(tag));
        case 'unconfirmed': return item.status === 'booked' && item.confirmed === false;
        case 'unread': return (item.messages ?? []).some(isUnread);
        default: return true;
      }
    }).sort((a, b) => {
      const left = value(a), right = value(b);
      return (typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true })) || a.time - b.time;
    });
  }

  function rememberFocus(control) {
    const draft = activeDraft();
    if (!draft || !control?.dataset?.focus || confirmation || ['rg-inspect', 'rg-discard'].includes(control.dataset.focus)) return;
    draft.focus = control.dataset.focus;
    draft.selection = Number.isInteger(control.selectionStart) ? [control.selectionStart, control.selectionEnd, control.selectionDirection] : null;
  }

  function clearRoute() {
    route = null;
    state.recordId = null;
    menu = false;
    inline = null;
    confirmation = null;
  }

  function closeRecord() {
    rememberFocus(document.activeElement);
    const draft = activeDraft();
    if (draft) {
      draft.inline = inline;
      draft.scroll = [...root.querySelectorAll('[data-keep-scroll]')].map((node) => [node.dataset.keepScroll, node.scrollTop]);
    }
    clearRoute();
  }

  function close() {
    const { returnFocus, alternateFocus } = route;
    closeRecord();
    app.render(returnFocus);
    if (document.activeElement === document.body && alternateFocus) {
      app.focus(alternateFocus)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function openRecord(id, returnFocus = document.activeElement?.dataset.focus, alternateFocus) {
    const record = app.visit(id);
    if (!record) return;
    closeRecord();
    state.recordId = id;
    route = { kind: 'record', tab: record.guestId || record.source === 'walk-in' ? 'profile' : 'reservation',
      returnFocus, alternateFocus, message: '' };
    state.pane = 'main';
    app.render('rg-close');
  }

  function bookingTime(shift, date) {
    const start = app.startTime(shift);
    return date === app.today && app.now >= start && app.now < app.endTime(shift)
      ? Math.ceil(app.now / 15) * 15 : start;
  }

  function createDraft(options, record) {
    const date = options.date ?? record?.date ?? state.date;
    const shift = options.shift ?? record?.shift ?? state.shift;
    const tableId = options.tableId ?? record?.tableId ?? null;
    const plans = app.planNames(record?.venue ?? state.venue);
    return {
      originalId: record?.id ?? null, venue: record?.venue ?? state.venue, date, shift,
      plan: app.tablePlacement(tableId)?.plan ?? (record ? planOf(record) : plans.includes(state.plan) ? state.plan : plans[0]),
      tableId, time: options.time ?? record?.time ?? bookingTime(shift, date),
      size: options.size ?? record?.size ?? 2, duration: record?.duration ?? null,
      guestId: record?.guestId ?? null, person: null, newPerson: null,
      contactProxy: Boolean(record?.contactProxy), query: '', note: record?.note ?? '', tags: [...(record?.tags ?? [])],
      confirmationRequested: record?.confirmationRequested ?? false,
      step: 'guest', tab: 'profile', focus: 'rg-guest-query', selection: null, error: '',
      returnFocus: options.origin || (record ? route.returnFocus : document.activeElement?.dataset.focus),
      originView: state.view,
    };
  }

  function openBooking(options = {}) {
    if (drafts.has('new')) return resumeDraft('new');
    const draft = createDraft(options);
    drafts.set('new', draft);
    resumeDraft('new');
  }

  function editBooking() {
    const record = selectedVisit();
    if (!drafts.has(record.id)) {
      const draft = createDraft({}, record);
      draft.focus = 'rg-step-details';
      drafts.set(record.id, draft);
    }
    resumeDraft(record.id);
  }

  function resumeDraft(key = resumeKey) {
    const draft = drafts.get(key);
    if (!draft) return;
    closeRecord();
    resumeKey = key;
    route = { kind: 'booking', key, returnFocus: draft.returnFocus };
    inline = draft.inline ?? null;
    state.pane = 'main';
    const selection = draft.selection;
    app.render(draft.focus);
    const control = document.activeElement;
    if (selection && control?.dataset.focus === draft.focus && typeof control.setSelectionRange === 'function') {
      control.setSelectionRange(...selection);
    }
    for (const [key, top] of draft.scroll ?? []) {
      const node = root.querySelector(`[data-keep-scroll="${CSS.escape(key)}"]`);
      if (node) node.scrollTop = top;
    }
  }

  function openDirectory(id) {
    directory.guestId = typeof id === 'string' && app.guest(id) ? id : null;
    if (directory.guestId) directory.query = '';
    const returnFocus = document.activeElement?.dataset.focus;
    closeRecord();
    directory.tab = 'profile';
    route = { kind: 'directory', returnFocus };
    state.pane = 'main';
    app.render(directory.guestId ? 'rg-directory-tab-profile' : 'rg-directory-query');
  }

  function showLinkedRecord(id, timeline = false) {
    const record = app.visit(id);
    if (!record) return;
    if (timeline) closeRecord();
    app.setScope({ venue: record.venue, date: record.date, shift: record.shift, plan: planOf(record),
      view: timeline ? 'timeline' : state.view, pane: 'main' });
    if (!timeline) openRecord(id);
    else {
      app.announce(`${guestLabel(record)} · ${dateLabel(record.date)} · ${timeLabel(record.time)}${record.tableId ? ` · Table ${tableLabel(record.tableId)}` : ''}`);
      app.floor.revealVisit(record.id);
    }
  }

  const closedService = (draft) => Boolean(state.services[app.serviceKey(draft.venue, draft.date, draft.shift)]?.closed);

  function slotIssue(draft, tableId, time = draft.time) {
    return app.availability({ tableId, venue: draft.venue, date: draft.date, shift: draft.shift,
      time, size: draft.size, exceptId: draft.originalId, duration: durationOf(draft) });
  }

  function tableOptions(draft, time = draft.time, plan = draft.plan) {
    if (closedService(draft)) return [];
    const available = state.tables.filter((table) => table.venue === draft.venue && table.plan === plan && !slotIssue(draft, table.id, time));
    for (const combo of app.floorCombinations(plan, draft.venue)) {
      if (!slotIssue(draft, combo.id, time)) available.push(app.tablePlacement(combo.id));
    }
    return available.sort((a, b) => Number(Boolean(a.isCombination)) - Number(Boolean(b.isCombination))
      || a.capacity - b.capacity || a.label.localeCompare(b.label, undefined, { numeric: true }));
  }

  function chosenTable(draft) {
    if (draft.tableId) return app.tablePlacement(draft.tableId);
    return tableOptions(draft)[0];
  }

  function bookingError(draft) {
    if (draft.originalId && app.visit(draft.originalId).status !== 'booked') return 'This reservation is no longer booked.';
    if (closedService(draft)) return 'This service is closed for reservations.';
    const target = chosenTable(draft);
    if (!target) return 'No tables available at this time. Choose a different time or reservation type.';
    return slotIssue(draft, target.id);
  }

  function guestResults(query, isDirectory = false) {
    const guests = state.guests.filter((person) => matchesGuest(person, query));
    const sortByVisits = isDirectory === true && directory.sort === 'visits';
    const counts = new Map();
    if (sortByVisits) for (const item of state.visits) counts.set(item.guestId, (counts.get(item.guestId) ?? 0) + 1);
    guests.sort((a, b) => (sortByVisits ? (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) : 0) || displayName(a.name).localeCompare(displayName(b.name)));
    if (isDirectory !== true && !query.trim()) return '<p class="rg-note">Search the guest book using a name, phone number, or email.</p>';
    if (!guests.length) return `<p class="rg-note">No guests match ${html(query)}.</p>`;
    return guests.map((person) => action(typeof isDirectory === 'string' ? isDirectory : isDirectory ? 'directory-person' : 'choose-person',
      `<strong>${html(displayName(person.name))}${person.vip && state.settings.showVip !== false ? ` · ${html(person.vip)}` : ''}</strong><small>${html(person.phone || person.email || 'No contact on file')}</small>`,
      { value: person.id, attrs: isDirectory === true ? press(person.id === directory.guestId) : '' })).join('');
  }

  function guestLookup(draft) {
    return `<div class="rg-scroll" data-keep-scroll="rg-lookup">${search('guest-query', 'Find a guest', draft.query)}
      <div class="rg-results" data-rg-results="booking">${guestResults(draft.query)}</div>
      <div class="rg-actions">${action('new-person', 'Create guest')}${action('no-phone', 'Book without a phone', { className: 'rg-link' })}</div>
      </div><div class="rg-keypad" aria-label="Phone keypad">${['1','2','3','4','5','6','7','8','9','+','0','Delete'].map((key) => action('digit', html(key), { value: key })).join('')}</div>`;
  }

  function newPersonForm(draft) {
    const { name, phone, email, contactProxy } = draft.newPerson;
    return `<div class="rg-scroll">${action('back-lookup', '‹ Back', { className: 'rg-link' })}
      <h3>NEW GUEST</h3><form class="rg-form" data-rg-form="new-person">
      ${field('new-name', 'Name', name, 'text', 'required autocomplete="off"')}
      ${field('new-phone', 'Mobile', phone, 'tel', 'autocomplete="off"')}
      ${field('new-email', 'Email', email, 'email', 'autocomplete="off"')}
      <label><input type="checkbox" data-rg-check="proxy" ${focusAttrs('rg-proxy')} ${contactProxy ? 'checked' : ''}> Use ${html(venueName(draft.venue))} as reservation contact</label>
      <p class="rg-note">The guest and reservation are saved together at confirmation. No message will be sent.</p>
      ${errorText(draft.error)}<button type="submit" class="rg-btn rg-primary" ${focusAttrs('rg-add-person')}>Add Guest</button></form></div>`;
  }

  function section(label, commands, contents) {
    return `<section class="rg-section"><header class="rg-section-head"><h3>${label}</h3><div>${commands}</div></header>${contents}</section>`;
  }

  function displayTags(values, scope) {
    if (!values?.length) return '';
    return `<div class="rg-tags">${values.map((tag, index) => {
      const name = tagName(tag);
      return `<span class="rg-tag" data-allergy="${/allerg|gluten|nut/i.test(name)}">${html(name)}${action('remove-tag', '×', { value: `${scope}:${index}`, className: '', attrs: `aria-label="Remove ${html(name)} tag"` })}</span>`;
    }).join('')}</div>`;
  }

  function noteSection(label, scope, notes, tags, editable, next = '') {
    const editActions = editable ? action('annotate', '＋', { value: scope, className: 'rg-icon', attrs: `aria-label="Add ${scope} note or tag" aria-expanded="${inline?.scope === scope}"` }) : '';
    let editor = '';
    if (inline?.scope === scope) {
      if (inline.mode === 'choose') editor = `<div class="rg-actions">${action('annotation-kind', `${label} Tag`, { value: 'tag' })}${action('annotation-kind', `${label} Note`, { value: 'note' })}</div>`;
      if (inline.mode === 'note' || inline.mode === 'tag') editor = `<form class="rg-inline" data-rg-form="annotation">
        ${inline.mode === 'note' ? memo('annotation-input', `${label} note`, inline.value) : field('annotation-input', `${label} tag`, inline.value, 'text', 'list="rg-tag-suggestions" required')}
        <datalist id="rg-tag-suggestions">${state.tags.map((tag) => `<option value="${html(tag)}"></option>`).join('')}</datalist>
        <div class="rg-actions"><button type="submit" class="rg-btn rg-primary" ${focusAttrs('rg-annotation-save')}>${inline.mode === 'note' ? 'Save Note' : 'Add Tag'}</button>${action('dismiss-inline', 'Cancel')}</div>${errorText(inline.error)}</form>`;
    }
    return section(label, next + editActions, `${displayTags(tags, scope)}${notes.filter(Boolean).map((note) => `<p class="rg-written">${html(noteText(note))}</p>`).join('')}${editor}`);
  }

  function profile(person, record, draft) {
    const linked = recordsFor(person.id);
    const visitCount = linked.filter((item) => item.status === 'completed').length;
    const historyButton = person.id ? action('profile-history', 'Guest History') : '';
    const vip = person.vip && state.settings.showVip !== false ? `<span class="rg-badge">${html(person.vip)}</span>` : '';
    const editContact = action('edit-contact', '＋', { className: 'rg-icon', attrs: 'aria-label="Edit contact information"' });
    return `<div class="rg-person"><i class="rg-avatar" aria-hidden="true"></i><div><h2>${html(displayName(person.name))}</h2>${vip}</div>
      ${symbol('profile-menu', '⋯', 'Guest actions', `aria-expanded="${inline?.scope === 'profile-menu'}"`)}</div>
      ${inline?.scope === 'profile-menu' ? `<div class="rg-actions">${action('edit-vip', 'Change VIP Status')}</div>` : ''}
      <dl class="rg-stats"><div><dt>Visits</dt><dd>${visitCount}</dd></div><div><dt>Reservations</dt><dd>${linked.filter((item) => item.source === 'reserve').length}</dd></div>
        <div><dt>No shows</dt><dd>${linked.filter((item) => item.status === 'no-show').length}</dd></div><div><dt>Cancellations</dt><dd>${linked.filter((item) => item.status === 'canceled').length}</dd></div></dl>
      ${inline?.scope === 'vip' ? `<form class="rg-inline" data-rg-form="vip">${select('vip', 'VIP status', [['', 'None'], ...state.vipLabels.map((label) => [label, label])], inline.value)}<div class="rg-actions"><button type="submit" class="rg-btn rg-primary" ${focusAttrs('rg-save-vip')}>Update</button>${action('dismiss-inline', 'Cancel')}</div>${errorText(inline.error)}</form>` : ''}
      ${record || draft ? noteSection('Visit', 'visit', [draft?.note ?? record?.note], draft?.tags ?? record?.tags, true) : ''}
      ${noteSection('Guest', 'guest', person.notes ?? [], person.tags ?? [], true, historyButton)}
      ${section('Contact Info', editContact, inline?.scope === 'contact' ? `<form class="rg-inline" data-rg-form="contact">
        ${guestFields('contact', inline)}
        <div class="rg-actions"><button type="submit" class="rg-btn rg-primary" ${focusAttrs('rg-save-contact')}>Save Contact</button>${action('dismiss-inline', 'Cancel')}</div>${errorText(inline.error)}</form>`
        : `<dl class="rg-contact"><dt>Mobile</dt><dd>${html(person.phone || '—')}</dd><dt>Email</dt><dd>${html(person.email || '—')}</dd>
        ${draft?.contactProxy || record?.contactProxy ? `<dt>Reservation contact</dt><dd>${html(venueName(draft?.venue ?? record.venue))}</dd>` : ''}</dl>`)}
      ${route.kind === 'record' && person.id ? `<div class="rg-section">${action('guest-book-profile', 'Open in Guest Book', { value: person.id, className: 'rg-link' })}</div>` : ''}`;
  }

  function linkedReservations(person) {
    const linked = recordsFor(person.id);
    if (!linked.length) return '<div class="rg-empty"><strong>No reservations yet</strong></div>';
    return `<ul class="rg-history">${linked.map((record) => `<li>${action('linked-record',
      `<strong>${html(dateLabel(record.date))} · ${html(timeLabel(record.time))}</strong><small>${html(venueName(record.venue))} · ${html(record.shift)} · Party of ${record.size} · ${html(statusLabel(record))}${record.tableId ? ` · Table ${html(tableLabel(record.tableId))}` : ''}</small>`,
      { value: record.id })}</li>`).join('')}</ul>`;
  }
  function auditHistory(record) {
    const entries = record.history ?? [];
    if (!entries.length) return '<div class="rg-empty"><strong>No activity recorded</strong></div>';
    return `<ol class="rg-history">${[...entries].reverse().map((entry) => `<li><strong>${html(entry.text || entry.action)}</strong><small>${html(entry.staff || 'Service team')}${entry.time == null ? '' : ` · ${html(typeof entry.time === 'number' && entry.time < 1440 ? timeLabel(entry.time) : new Date(entry.time).toLocaleString())}`}</small></li>`).join('')}</ol>`;
  }

  function chat(records, composer = false) {
    const messages = records.flatMap((record) => (record.messages ?? []).map((message) => ({ record, message })));
    const quickReply = state.quickReplies[records[0]?.source === 'waitlist' ? 'Waitlist' : 'Reservation'];
    const content = messages.length ? `<div class="rg-chat">${messages.map(({ record, message }) => `<article data-outgoing="${Boolean(message.outgoing ?? message.direction === 'out')}"${message.local ? ' data-local="true"' : ''}>
      <p>${html(messageText(message))}</p><small>${html(message.local ? 'Local reply · Not sent' : message.from ?? (message.outgoing ? 'Service team' : guestLabel(record)))}${message.time == null ? '' : ` · ${html(timeLabel(message.time))}`}${isUnread(message) ? ' · Unread' : ''}</small></article>`).join('')}</div>`
      : '<div class="rg-empty"><strong>No Messages</strong><span>Messages for this reservation appear here.</span></div>';
    return `<div class="rg-scroll" data-keep-scroll="rg-chat">${content}</div>${composer ? `<form class="rg-chat-compose" data-rg-form="chat">
      <div class="rg-actions"><input type="text" required data-rg-input="chat-message" ${focusAttrs('rg-chat-message')} value="${html(route.message ?? '')}" placeholder="Write a local reply" aria-label="Local reply">
      <button type="submit" class="rg-btn rg-primary" ${focusAttrs('rg-save-reply')}>Save Reply</button></div>
      <div class="rg-actions">${quickReply ? select('quick-reply', 'Quick Reply', [['', 'Choose a reply'], [quickReply, quickReply]], '') : ''}
      <p class="rg-note">Local record only. Replies are not sent.</p></div></form>` : ''}`;
  }

  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const money = (cents) => dollars.format(cents / 100);

  function checkContent(record, check) {
    const subtotal = check.items.reduce((sum, line) => sum + line.quantity * line.cents, 0);
    const service = check.serviceCents ?? 0, tax = check.taxCents ?? 0;
    return `<section aria-label="POS check"><dl class="rg-check-head">
      <div><dt>Ticket ID</dt><dd>${html(check.id)}</dd></div><div><dt>Status</dt><dd>${html(check.status)}</dd></div>
      <div><dt>Opened</dt><dd>${html(timeLabel(check.opened))}</dd></div><div><dt>Closed</dt><dd>${html(timeLabel(check.closed))}</dd></div></dl>
      <table class="rg-check-lines hid-data-table"><caption>Check items</caption><tbody>${check.items.map((line) => `<tr><td>${line.quantity} × ${html(line.name)}</td><td class="hid-data-number">${money(line.quantity * line.cents)}</td></tr>`).join('')}</tbody></table>
      <dl class="rg-check-totals"><dt>Subtotal</dt><dd class="hid-data-number">${money(subtotal)}</dd><dt>Service charge</dt><dd class="hid-data-number">${money(service)}</dd>
      <dt>Tax</dt><dd class="hid-data-number">${money(tax)}</dd><dt>Total</dt><dd class="hid-data-number">${money(subtotal + service + tax)}</dd></dl>
      <p class="rg-note">Local POS record. This view cannot connect to a device or change payment.</p>
      ${action('transaction-review', 'Review transaction', { value: record.id })}</section>`;
  }

  function guestFields(prefix, person) {
    return `${field(`${prefix}-name`, 'Name', person.name, 'text', 'required')}
      ${field(`${prefix}-phone`, 'Mobile', person.phone, 'tel')}
      ${field(`${prefix}-email`, 'Email', person.email, 'email')}`;
  }

  function createGuestForm() {
    return `<form class="rg-inline" data-rg-form="create-profile">${guestFields('create', inline)}
      ${errorText(inline.error)}<div class="rg-actions"><button type="submit" class="rg-btn rg-primary">${route.kind === 'record' ? 'Review Guest' : 'Create Guest'}</button>
      ${action('dismiss-inline', 'Cancel')}</div></form>`;
  }

  function walkGuestReview(record, person) {
    return `<section aria-label="Selected guest">
      <div class="rg-person"><i class="rg-avatar" aria-hidden="true"></i><div><h2>${html(displayName(person.name))}</h2>
        <p class="rg-muted">${html([person.phone, person.email].filter(Boolean).join(' · ') || 'No contact on file')}</p></div></div>
      <dl class="rg-summary"><dt>Walk-in</dt><dd>Table ${html(tableLabel(record.tableId))} · ${record.size} guests · ${html(timeLabel(record.time))}</dd></dl>
      ${errorText(inline.error)}
      <div class="rg-actions rg-section">${action('confirm-walk-person', 'Add Guest to Walk-in', { className: 'rg-btn rg-primary' })}
      ${action('back-walk-lookup', 'Choose a different guest')}</div>
    </section>`;
  }

  function anonymousProfile(record) {
    if (record.source !== 'walk-in' || record.status !== 'seated') return '<div class="rg-empty"><strong>No named guest</strong><span>Use the Reservation tab for this party.</span></div>';
    const candidate = inline?.scope === 'walk' ? app.guest(inline.guestId) ?? inline.person : null;
    return `${section('Guest', candidate ? '' : symbol('walk-guest', '＋', 'Add guest to walk-in'), candidate
      ? walkGuestReview(record, candidate)
      : inline?.scope === 'walk' ? `<h3>Add Guest to Walk-In</h3>${search('walk-query', 'Find a guest', inline.query)}
        <div class="rg-results" data-rg-results="walk">${guestResults(inline.query, 'select-walk-person')}</div>
        ${action('create-profile', 'Create New Guest')}${errorText(inline.error)}`
      : inline?.scope === 'create' ? createGuestForm() : '')}
      ${noteSection('Visit', 'visit', [record.note], record.tags, true)}`;
  }

  const pickerView = app.makeReservationPicker(
    { action, banner, errorText, field, focusAttrs, memo, press, select, symbol, tabBar },
    { bookingError, chosenTable, closedService, durationOf, guestLabel, planOf, slotIssue, tableLabel, tableOptions },
  );

  function bookingPanel(draft) {
    const person = draftPerson(draft);
    return pickerView.editor(draft, person, () => draft.newPerson ? newPersonForm(draft) : !person ? guestLookup(draft) : `
      ${tabBar('booking-tab', [['profile', 'Profile'], ['history', 'History']], draft.tab)}
      <div class="rg-scroll" data-keep-scroll="rg-booking-profile">${action('back-lookup', '‹ Change Guest', { className: 'rg-link' })}
      ${draft.tab === 'history' ? linkedReservations(person) : profile(person, null, draft)}</div>`);
  }

  function reservationDetail(record) {
    return `<dl class="rg-summary"><dt>Guest</dt><dd>${html(guestLabel(record))}</dd><dt>Service</dt><dd>${html(dateLabel(record.date))} · ${html(record.shift)}</dd>
      <dt>Arrival</dt><dd>${html(timeLabel(record.time))}</dd><dt>Party</dt><dd>${record.size}</dd><dt>Type</dt><dd>${html(planOf(record))}</dd>
      <dt>Table</dt><dd>${record.tableId ? html(tableLabel(record.tableId)) : 'Unassigned'}</dd><dt>Duration</dt><dd>${durationOf(record)} min</dd><dt>Status</dt><dd>${html(statusLabel(record))}</dd>
      <dt>Source</dt><dd>${html(record.source)}</dd><dt>Completed by</dt><dd>${html(record.staff || '—')}</dd>
      ${record.contactProxy ? `<dt>Contact</dt><dd>${html(venueName(record.venue))}</dd>` : ''}
      ${record.payment ? `<dt>Payment</dt><dd>${html(record.payment.state)}</dd>` : ''}
      ${record.confirmationRequested ? '<dt>Confirmation</dt><dd>Requested · not sent</dd>' : ''}</dl>
      ${noteSection('Visit', 'visit', [record.note], record.tags, true)}
      <div class="rg-actions rg-section">${action('timeline', 'Show in Timeline', { value: record.id })}${record.status === 'booked' ? action('edit-booking', 'Change Reservation') : ''}</div>`;
  }

  function recordPanel(record) {
    const person = app.guest(record.guestId);
    const tabs = [['profile', `Guests: ${person ? 1 : 0}`], ['reservation', 'Reservation'], ['chat', 'Chat'], ['history', 'History']];
    const check = app.ops.checkFor(record);
    if (check) tabs.push(['check', 'Check']);
    const status = statusLabel(record);
    const mutable = record.status === 'booked';
    const canAssign = ['booked', 'waiting', 'seated'].includes(record.status);
    const options = `${mutable ? `${action('edit-booking', 'Rebook Reservation')}${action('review-status', 'Cancel Reservation', { value: 'canceled', className: 'rg-btn rg-danger' })}${action('review-status', 'Mark No Show', { value: 'no-show', className: 'rg-btn rg-danger' })}` : ''}
      ${action('timeline', 'Show in Timeline', { value: record.id })}${canAssign ? action('record-assignment', record.tableId ? 'Reassign Table' : 'Assign Table', { value: record.id }) : ''}
      ${record.payment ? action('transaction-review', 'Review payment', { value: record.id }) : ''}`;
    const resume = drafts.has(resumeKey) ? action('resume', 'Resume Draft', { className: 'rg-btn rg-primary' }) : '';
    let panel;
    if (route.tab === 'chat') panel = chat([record], true);
    else panel = `<div class="rg-scroll" data-keep-scroll="rg-record-${route.tab}">${route.tab === 'reservation' ? reservationDetail(record)
      : route.tab === 'history' ? auditHistory(record)
      : route.tab === 'check' && check ? checkContent(record, check)
      : person ? profile(person, record, null) : anonymousProfile(record)}</div>`;
    return `<section class="rg-record" aria-label="Reservation for ${html(guestLabel(record))}"><header class="rg-record-head"><div>
      <h2>${html(guestLabel(record))} · ${html(timeLabel(record.time))}</h2><p><span class="rg-status-dot" data-status="${record.status}" aria-hidden="true"></span>${html(status)} | ${html(planOf(record))} · ${html(dateLabel(record.date))}</p></div>
      <div class="rg-actions">${resume}${symbol('close', '×', 'Close reservation')}</div>
      <div class="rg-actions"><span class="rg-btn">◷ ${html(timeLabel(record.time))}</span><span class="rg-btn">${record.size} guests</span><span class="rg-btn">${durationOf(record)} min</span>
      ${canAssign ? action('record-assignment', html(record.tableId ? `Table ${tableLabel(record.tableId)}` : 'Assign Table'), { value: record.id, key: 'rg-record-assign-header' }) : `<span class="rg-btn">${record.tableId ? `Table ${html(tableLabel(record.tableId))}` : 'Unassigned'}</span>`}
      ${symbol('record-menu', '⋯', 'Reservation actions', `aria-expanded="${menu}"`)}</div>
      ${menu ? `<div class="rg-menu">${options}</div>` : ''}</header>${tabBar('record-tab', tabs, route.tab)}${panel}</section>`;
  }

  function directoryPanel() {
    const person = app.guest(directory.guestId);
    const tabs = [['profile', 'Profile'], ['history', 'Reservations'], ['chat', 'Chat']];
    return `<section class="rg-directory" aria-label="Guest Book">${banner('Guest Book', `${drafts.has(resumeKey) ? action('resume', 'Resume Draft') : ''}${symbol('close', '×', 'Close Guest Book')}`, person ? action('directory-back', '‹ Guests', { className: 'rg-link' }) : symbol('create-profile', '＋', 'Create New Guest'))}
      ${person ? `<section class="rg-directory-profile" aria-label="Guest profile">${tabBar('directory-tab', tabs, directory.tab)}${directory.tab === 'chat' ? chat(recordsFor(person.id))
        : `<div class="rg-scroll" data-keep-scroll="rg-directory-profile">${directory.tab === 'history' ? `<div class="rg-person"><i class="rg-avatar" aria-hidden="true"></i><h2>${html(displayName(person.name))}</h2></div>${linkedReservations(person)}` : profile(person, null, null)}</div>`}</section>`
        : `<div class="rg-directory-list" aria-label="Guest directory">${inline?.scope === 'create' ? `<div class="rg-scroll">${createGuestForm()}</div>`
          : `${search('directory-query', 'Find a guest', directory.query)}<div class="rg-scroll" data-keep-scroll="rg-directory-list">
        ${select('directory-sort', 'Sort by', [['name', 'Name'], ['visits', 'Number of reservations']], directory.sort)}
        <div class="rg-results" data-rg-results="directory">${guestResults(directory.query, true)}</div></div>`}</div>`}</section>`;
  }

  function startConfirmation(kind) {
    const draft = activeDraft(), record = selectedVisit();
    if (draft) {
      draft.error = bookingError(draft);
      if (draft.error || !draftPerson(draft)) return app.render('rg-review-booking');
    }
    menu = false;
    confirmation = {
      kind, id: record?.id ?? draft?.originalId ?? null, staff: '', custom: false, name: '', error: '',
      requested: Boolean(draft?.confirmationRequested && (draftPerson(draft)?.email || draftPerson(draft)?.phone) && !draft.contactProxy),
      returnFocus: draft ? 'rg-review-booking' : 'rg-record-menu',
    };
    app.render('rg-review-close');
  }

  function confirmationPanel() {
    const draft = activeDraft(), record = draft ?? app.visit(confirmation.id);
    const person = draft ? draftPerson(draft) : app.guest(record.guestId);
    const tableId = draft ? chosenTable(draft)?.id : record.tableId;
    return pickerView.review(confirmation, record, person, tableId, state.staff);
  }

  function saveBooking(review, draft) {
    const reason = bookingError(draft);
    if (reason) return { error: reason };
    let guestId = draft.guestId;
    if (!guestId) {
      const result = app.saveGuest(draft.person);
      if (result.error) return result;
      guestId = result.guest.id;
    }
    const original = app.visit(draft.originalId);
    return app.saveVisit({
      id: draft.originalId ?? undefined, venue: draft.venue, date: draft.date, shift: draft.shift, time: draft.time,
      size: draft.size, duration: durationOf(draft), plan: draft.plan, tableId: chosenTable(draft).id, guestId,
      status: original?.status ?? 'booked', source: original?.source ?? 'reserve', note: draft.note, tags: draft.tags,
      staff: review.staff, confirmed: original?.confirmed ?? true, confirmationRequested: review.requested,
      contactProxy: draft.contactProxy,
    });
  }

  function commit() {
    if (!confirmation?.staff || confirmation.custom) return;
    const review = confirmation, draft = activeDraft();
    if (draft) {
      const result = saveBooking(review, draft);
      if (result.error) {
        review.error = result.error;
        app.render();
        return;
      }
      if (!state.staff.includes(review.staff)) state.staff.push(review.staff);
      const record = result.visit;
      drafts.delete(route.key);
      resumeKey = [...drafts.keys()].at(-1) ?? null;
      clearRoute();
      app.setScope({ venue: record.venue, date: record.date, shift: record.shift, plan: planOf(record), view: draft.originView, pane: 'main' });
      openRecord(record.id, draft.returnFocus, draft.originView === 'timeline' ? `event:${record.id}` : `queue:${record.id}`);
      app.announce(`${draft.originalId ? 'Reservation changed' : 'Reservation made'} for ${guestLabel(record)} at ${timeLabel(record.time)} by ${review.staff}.`);
      return;
    }
    const record = app.visit(review.id);
    const reason = app.transitionVisit(review.id, review.kind, { staff: review.staff,
      confirmationRequested: review.kind === 'no-show' ? undefined : review.requested });
    if (reason) {
      review.error = reason;
      return app.render();
    }
    if (!state.staff.includes(review.staff)) state.staff.push(review.staff);
    confirmation = null;
    route.tab = 'reservation';
    app.announce(`${guestLabel(record)} · ${outcomes[review.kind]} · ${review.staff}.`);
    app.render('rg-record-tab-reservation');
  }
  function draftChange(draft, key, value) {
    if (draft[key] !== value) {
      draft[key] = value;
      if (key === 'plan') draft.tableId = null;
      if (key === 'shift') draft.time = bookingTime(value, draft.date);
      draft.error = '';
    }
  }

  function stepWheel(key, step) {
    const draft = activeDraft();
    const value = pickerView.nextValue(draft, key, step);
    if (value == null) return;
    draftChange(draft, key, value);
    app.render(`rg-wheel-${key}`);
  }

  function currentPerson() {
    if (route.kind === 'directory') return app.guest(directory.guestId);
    const draft = activeDraft();
    return draft ? draftPerson(draft) : app.guest(selectedVisit().guestId);
  }

  function writePerson(changes) {
    const person = currentPerson();
    if (!person.id) {
      Object.assign(person, changes);
      return '';
    }
    return app.saveGuest({ id: person.id, ...changes }).error;
  }

  function writeVisit(changes) {
    const draft = activeDraft();
    if (draft) {
      Object.assign(draft, changes);
      return '';
    }
    return app.saveVisit({ id: state.recordId, ...changes }).error;
  }

  function annotationTags(scope) {
    return (scope === 'visit' ? (activeDraft() ?? selectedVisit()) : currentPerson()).tags;
  }

  function applyAnnotation() {
    const { scope, mode } = inline;
    const value = inline.value.trim();
    if (!value) return 'Enter a value.';
    if (mode === 'tag') {
      const tags = annotationTags(scope);
      if (tags.some((tag) => tagName(tag).toLowerCase() === value.toLowerCase())) return 'This tag is already applied.';
      const changes = { tags: [...tags, value] };
      return scope === 'visit' ? writeVisit(changes) : writePerson(changes);
    }
    return scope === 'visit' ? writeVisit({ note: value }) : writePerson({ notes: [...currentPerson().notes, value] });
  }

  function attachPerson() {
    const record = selectedVisit();
    let { guestId, person } = inline;
    if (person) {
      const result = app.saveGuest(person);
      if (result.error) {
        inline.error = result.error;
        return app.render('rg-confirm-walk-person');
      }
      guestId = result.guest.id;
      inline.guestId = guestId;
      inline.person = null;
    }
    const { error } = app.saveVisit({ id: record.id, guestId });
    if (error) {
      inline.error = error;
      return app.render();
    }
    inline = null;
    app.announce(`${guestLabel(record)} added to the walk-in.`);
    app.render('rg-record-tab-profile');
  }

  function discardOpenDraft() {
    const draft = activeDraft();
    drafts.delete(route.key);
    resumeKey = [...drafts.keys()].at(-1) ?? null;
    const origin = draft.returnFocus;
    clearRoute();
    app.announce('Reservation draft discarded.');
    app.render(origin);
  }

  function closeReview() {
    const focus = confirmation.returnFocus;
    confirmation = null;
    app.render(focus);
  }

  const actions = {
    close, discard: discardOpenDraft,
    inspect() {
      closeRecord();
      state.pane = 'rail';
      app.announce('Reservation draft paused. Inspect a service record or choose Resume booking draft.');
      app.render('resume-draft');
    },
    resume: () => resumeDraft(),
    pick(value, button) {
      const key = button.dataset.field;
      draftChange(activeDraft(), key, ['size', 'time'].includes(key) ? Number(value) : value);
      app.render(`rg-wheel-${key}`);
    },
    step(value) {
      activeDraft().step = value;
      inline = null;
      app.render(`rg-step-${value}`);
    },
    'booking-tab'(value) {
      activeDraft().tab = value;
      inline = null;
      app.render();
    },
    digit(value) {
      const draft = activeDraft();
      draft.query = value === 'Delete' ? draft.query.slice(0, -1) : draft.query + value;
      app.render('rg-guest-query');
    },
    'new-person'() {
      const draft = activeDraft();
      const initial = draft.query.trim();
      const isPhone = /^[+\d\s().-]+$/.test(initial);
      draft.newPerson = { name: isPhone || initial.includes('@') ? '' : initial,
        phone: isPhone ? initial : '', email: initial.includes('@') ? initial : '', contactProxy: false };
      draft.error = '';
      app.render('rg-new-name');
    },
    'no-phone'() {
      const draft = activeDraft();
      draft.newPerson = { name: '', phone: '', email: '', contactProxy: true };
      draft.error = '';
      app.render('rg-new-name');
    },
    'back-lookup'() {
      const draft = activeDraft();
      draft.guestId = null;
      draft.person = null;
      draft.newPerson = null;
      draft.contactProxy = false;
      draft.error = '';
      inline = null;
      app.render('rg-guest-query');
    },
    'choose-person'(id) {
      const draft = activeDraft();
      draft.guestId = id;
      draft.contactProxy = !app.guest(id).phone && !app.guest(id).email;
      draft.tab = 'profile';
      draft.error = '';
      app.render('rg-review-booking');
    },
    'directory-back'() {
      directory.guestId = null;
      inline = null;
      app.render('rg-directory-query');
    },
    'directory-person'(id) {
      directory.guestId = id;
      directory.tab = 'profile';
      inline = null;
      app.render('rg-directory-tab-profile');
    },
    'directory-tab'(value) {
      directory.tab = value;
      inline = null;
      app.render();
    },
    'record-tab'(value) {
      const record = selectedVisit();
      route.tab = value;
      menu = false;
      inline = null;
      if (value === 'chat' && record.messages.some(isUnread)) {
        const messages = record.messages.map((message) => isUnread(message) ? { ...message, read: true, unread: false } : message);
        const { error } = app.saveVisit({ id: record.id, messages });
        if (error) app.announce(error);
      }
      app.render();
    },
    'record-menu'() {
      menu = !menu;
      app.render();
    },
    'guest-book-profile': openDirectory,
    'linked-record': (id) => showLinkedRecord(id),
    timeline: (id) => showLinkedRecord(id, true),
    'edit-booking': editBooking,
    'record-assignment': (id) => app.openAssignment(id),
    'transaction-review': (id) => app.ops.open('transaction', id),
    'walk-guest'() {
      inline = { scope: 'walk', query: '', error: '' };
      app.render('rg-walk-query');
    },
    'create-profile'() {
      inline = { scope: 'create', query: inline?.query ?? '', name: '', phone: '', email: '', error: '' };
      app.render('rg-create-name');
    },
    'select-walk-person'(guestId) {
      inline.guestId = guestId;
      inline.error = '';
      app.render('rg-confirm-walk-person');
    },
    'back-walk-lookup'() {
      const { query, guestId } = inline;
      inline = { scope: 'walk', query, error: '' };
      app.render(guestId ? `rg-select-walk-person-${guestId}` : 'rg-walk-query');
    },
    'confirm-walk-person': attachPerson,
    'profile-history'() {
      inline = null;
      if (activeDraft()) {
        activeDraft().tab = 'history';
        app.render('rg-booking-tab-history');
      } else if (route.kind === 'directory') {
        directory.tab = 'history';
        app.render('rg-directory-tab-history');
      } else {
        openDirectory(selectedVisit().guestId);
        directory.tab = 'history';
        app.render('rg-directory-tab-history');
      }
    },
    annotate(scope) {
      inline = { scope, mode: 'choose', value: '', error: '' };
      app.render('rg-annotation-kind-tag');
    },
    'annotation-kind'(kind) {
      inline.mode = kind;
      inline.value = inline.scope === 'visit' && kind === 'note' ? (activeDraft() ?? selectedVisit()).note : '';
      app.render('rg-annotation-input');
    },
    'remove-tag'(value) {
      const [scope, index] = value.split(':');
      const changes = { tags: annotationTags(scope).filter((_, at) => at !== Number(index)) };
      const error = scope === 'visit' ? writeVisit(changes) : writePerson(changes);
      if (error) app.announce(error);
      app.render(`rg-annotate-${scope}`);
    },
    'edit-contact'() {
      const { name, phone, email } = currentPerson();
      inline = { scope: 'contact', name, phone, email, error: '' };
      app.render('rg-contact-name');
    },
    'profile-menu'() {
      inline = inline?.scope === 'profile-menu' ? null : { scope: 'profile-menu' };
      app.render();
    },
    'edit-vip'() {
      inline = { scope: 'vip', value: currentPerson().vip ?? '', error: '' };
      app.render('rg-vip');
    },
    'dismiss-inline'() {
      if (inline.scope === 'walk' && (inline.guestId || inline.person)) return actions['back-walk-lookup']();
      if (inline.scope === 'create' && route.kind === 'record') {
        inline = { scope: 'walk', query: inline.query, error: '' };
        return app.render('rg-create-profile');
      }
      const key = { visit: 'rg-annotate-visit', guest: 'rg-annotate-guest', vip: 'rg-profile-menu', 'profile-menu': 'rg-profile-menu',
        contact: 'rg-edit-contact', create: 'rg-create-profile', walk: 'rg-walk-guest' }[inline.scope];
      inline = null;
      app.render(key);
    },
    'review-booking': () => startConfirmation(activeDraft().originalId ? 'change' : 'reserve'),
    'review-status': startConfirmation,
    'review-close': closeReview,
    staff(value) {
      confirmation.staff = value;
      confirmation.custom = false;
      confirmation.error = '';
      app.render();
    },
    'add-staff'() {
      confirmation.custom = true;
      app.render('rg-staff-name');
    },
    commit,
  };

  function validatePerson(person) {
    const phone = person.phone.trim();
    const digits = phone.replace(/\D/g, '');
    if (!person.name.trim()) return 'Enter the guest’s name.';
    if (phone && (!/^\+?[\d\s().-]+$/.test(phone) || digits.length < 7 || digits.length > 15)) return 'Enter a valid phone number or leave it blank.';
    return '';
  }

  const forms = {
    'new-person'() {
      const draft = activeDraft();
      const { contactProxy, ...person } = draft.newPerson;
      const reason = validatePerson(person) || (!person.phone.trim() && !contactProxy ? 'Enter a mobile number or choose the venue as contact.' : '');
      if (reason) {
        draft.error = reason;
        return app.render();
      }
      draft.person = { ...person, vip: null, tags: [], notes: [] };
      draft.contactProxy = contactProxy;
      draft.newPerson = null;
      draft.tab = 'profile';
      draft.error = '';
      app.render('rg-review-booking');
    },
    'create-profile'() {
      const { name, phone, email } = inline;
      if (route.kind === 'record') {
        const person = { name, phone, email };
        const error = validatePerson(person);
        if (error) {
          inline.error = error;
          return app.render();
        }
        inline = { scope: 'walk', query: inline.query, person, error: '' };
        return app.render('rg-confirm-walk-person');
      }
      const result = app.saveGuest({ name, phone, email });
      if (result.error) {
        inline.error = result.error;
        return app.render();
      }
      actions['directory-person'](result.guest.id);
    },
    annotation() {
      const error = applyAnnotation();
      if (error) {
        inline.error = error;
        return app.render();
      }
      actions['dismiss-inline']();
    },
    contact() {
      const { name, phone, email } = inline;
      const error = validatePerson(inline) || writePerson({ name, phone, email });
      if (error) {
        inline.error = error;
        return app.render();
      }
      actions['dismiss-inline']();
    },
    vip() {
      const error = writePerson({ vip: inline.value || null });
      if (error) {
        inline.error = error;
        return app.render();
      }
      actions['dismiss-inline']();
    },
    chat() {
      const record = selectedVisit();
      const message = route.message.trim();
      if (!message) return;
      const { error } = app.saveVisit({ id: record.id, messages: [...record.messages, { text: message, time: app.now, outgoing: true, local: true, read: true }] });
      if (error) return app.announce(error);
      route.message = '';
      app.announce('Reply saved locally. No message sent.');
      app.render('rg-chat-message');
      const scroll = root.querySelector('[data-keep-scroll="rg-chat"]');
      scroll.scrollTop = scroll.scrollHeight;
    },
    staff() {
      const value = confirmation.name.trim();
      if (!value) return;
      confirmation.staff = value;
      confirmation.custom = false;
      app.render('rg-commit');
    },
  };

  function onInput(event) {
    const { rgInput: key } = event.target.dataset;
    const { value } = event.target;
    const draft = activeDraft();
    switch (key) {
      case 'guest-query':
        draft.query = value;
        root.querySelector('[data-rg-results="booking"]').innerHTML = guestResults(value);
        break;
      case 'directory-query':
        directory.query = value;
        root.querySelector('[data-rg-results="directory"]').innerHTML = guestResults(value, true);
        break;
      case 'walk-query':
        inline.query = value;
        root.querySelector('[data-rg-results="walk"]').innerHTML = guestResults(value, 'select-walk-person');
        break;
      case 'annotation-input': inline.value = value; break;
      case 'visit-note': draft.note = value; break;
      case 'staff-name': confirmation.name = value; break;
      case 'chat-message': route.message = value; break;
      case 'new-name':
      case 'new-phone':
      case 'new-email': draft.newPerson[key.slice(4)] = value; break;
      case 'contact-name':
      case 'contact-phone':
      case 'contact-email': inline[key.slice(8)] = value; break;
      case 'create-name':
      case 'create-phone':
      case 'create-email': inline[key.slice(7)] = value; break;
      default: break;
    }
  }

  function onChange(event) {
    const { rgSelect, rgInput, rgCheck } = event.target.dataset;
    const { value, checked } = event.target;
    const draft = activeDraft();
    if (rgCheck === 'proxy') draft.newPerson.contactProxy = checked;
    else if (rgCheck === 'confirm-request') confirmation.requested = checked;
    else if (rgInput === 'booking-date') {
      if (!value || !event.target.validity.valid) return;
      draftChange(draft, 'date', value);
      app.render();
    } else if (rgSelect?.startsWith('booking-')) {
      const key = rgSelect.slice(8);
      draftChange(draft, key === 'table' ? 'tableId' : key, value ? (key === 'duration' ? Number(value) : value) : null);
      app.render();
    } else if (rgSelect === 'directory-sort') {
      directory.sort = value;
      app.render();
    } else if (rgSelect === 'vip') inline.value = value;
    else if (rgSelect === 'quick-reply' && value) {
      route.message = value;
      app.render('rg-chat-message');
    }
  }

  function onKey(event) {
    const wheel = event.target.closest('[data-wheel]');
    if (wheel && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      stepWheel(wheel.dataset.wheel, event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1);
      return;
    }
  }

  function mount() {
    root = document.getElementById('record-panel');
    root.addEventListener('click', (event) => {
      const button = event.target.closest('[data-rg-action]');
      if (button) actions[button.dataset.rgAction]?.(button.dataset.value, button);
    });
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('focusin', (event) => rememberFocus(event.target));
    root.addEventListener('focusout', (event) => {
      if (event.target.dataset.focus === activeDraft()?.focus) rememberFocus(event.target);
    });
    root.addEventListener('submit', (event) => {
      const form = forms[event.target.dataset.rgForm];
      if (form) {
        event.preventDefault();
        form();
      }
    });
    root.addEventListener('keydown', onKey);
    root.addEventListener('wheel', (event) => {
      const wheel = event.target.closest('[data-wheel]');
      if (!wheel || !event.deltaY) return;
      event.preventDefault();
      if (event.timeStamp - wheelAt < 85) return;
      wheelAt = event.timeStamp;
      stepWheel(wheel.dataset.wheel, Math.sign(event.deltaY));
    }, { passive: false });
  }

  function render() {
    if (!root) mount();
    const draft = activeDraft(), record = selectedVisit();
    if (!route) {
      root.replaceChildren();
      return;
    }
    const content = draft ? bookingPanel(draft) : record ? recordPanel(record) : directoryPanel();
    const layer = `rg-layer-${route.kind}`;
    const dialog = draft ? ` data-booking-modal role="dialog" aria-modal="true" aria-label="${draft.originalId ? 'Change Reservation' : 'Make Reservation'}"`
      : record ? ` data-compact-modal role="dialog" aria-label="Reservation for ${html(guestLabel(record))}"` : '';
    root.innerHTML = `<div class="rg rg-layer ${layer}"${dialog}><div class="rg-layer-content" ${confirmation ? 'inert' : ''}>${content}</div>${confirmation ? confirmationPanel() : ''}</div>`;
  }

  function escape() {
    if (confirmation) closeReview();
    else if (inline) actions['dismiss-inline']();
    else if (menu) {
      menu = false;
      app.render('rg-record-menu');
    } else if (activeDraft()) app.focus('rg-inspect');
    else if (route) close();
    else return false;
    return true;
  }

  app.guests = { render, escape, openRecord, closeRecord, openBooking, openDirectory, filterVisits,
    hasDraft: () => drafts.has(resumeKey), resumeDraft };
})();