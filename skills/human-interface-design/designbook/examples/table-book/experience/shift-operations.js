(() => {
  'use strict';

  const app = TableBook;
  const { state, html: e, dateLabel, timeLabel } = app;
  const shifts = ['Brunch', 'Lunch', 'Dinner'];
  const reportTypes = ['Reservation Report', 'Spread of Covers', 'Close of Shift'];
  const analyticsTabs = ['Home', 'Reservations', 'Covers', 'Ratings', 'Timing', 'Monthly Guestbook'];
  const settingsGroups = [
    ['Device Settings', 'Applies to this device.', ['Reservations', 'Waitlist', 'Quick Replies', 'Printing', 'Floor Plan', 'About']],
    ['Group Settings', 'Applies across the venues in this local session.', ['Tags', 'VIP']]
  ];
  const statusLabels = {
    notify: 'Notify', waiting: 'Waiting', booked: 'Booked', seated: 'Seated', completed: 'Completed',
    canceled: 'Canceled', 'no-show': 'No show', released: 'Released', pickup: 'Awaiting pickup', collected: 'Collected'
  };
  const scopes = ['All Day', ...shifts];
  const cancelled = new Set(['canceled', 'no-show']);
  const excluded = new Set(['waiting', 'notify', 'released', 'pickup', 'collected', ...cancelled]);
  const venue = () => state.venues.find(item => item.id === state.venue);
  const dayKey = date => date.toISOString().slice(0, 10);
  const asDate = value => new Date(`${value}T12:00:00Z`);
  const monthName = value => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(asDate(`${value}-01`));
  const id = key => `so-${key}`;
  const option = (value, current, name = value) => `<option value="${e(value)}"${String(value) === String(current) ? ' selected' : ''}>${e(name)}</option>`;
  const select = (name, choices, current) => `<select name="${name}" data-focus="${id(name)}">${choices.map(value => option(value, current)).join('')}</select>`;
  const action = (label, command, value = '', style = 'so-button', current) =>
    `<button type="button" class="${style}" data-so="${command}" data-value="${e(value)}" data-focus="${id(command)}${value ? '-' + e(value) : ''}"${current === undefined ? '' : ` aria-pressed="${current}"`}>${e(label)}</button>`;
  const submit = (label, style = 'so-primary') => `<button class="${style}" type="submit" data-focus="so-submit">${e(label)}</button>`;
  const context = () => `${dateLabel(state.date)} · ${state.shift}`;
  const shiftService = (date, shift) => state.services[app.serviceKey(state.venue, date, shift)];
  const shiftScope = scope => scope === 'All Day' ? shifts : [scope];
  const guest = visit => visit.guestId ? app.guestName(visit.guestId) : 'Walk-in';
  const errorMarkup = () => ui.error ? `<p class="so-error" role="alert">${e(ui.error)}</p>` : '';
  const byTime = (a, b) => a.time - b.time || guest(a).localeCompare(guest(b));
  const ui = {
    menu: false, view: '', child: '', error: '', trigger: '', date: '', month: '', scope: '',
    type: '', analytics: 'Home', reportDate: '', reportMonth: '', reportShift: '', vipOnly: false, setting: 'Reservations',
    plan: '', record: '', transaction: '', sessionEnded: false, device: '', notify: null, note: null
  };
  let header;
  let panel;

  function open(view, reference) {
    if (ui.menu || !ui.view) ui.trigger = ui.menu ? 'so-venue' : document.activeElement?.dataset.focus || '';
    ui.menu = false;
    ui.view = view;
    ui.child = '';
    ui.error = '';
    ui.date = state.date;
    ui.scope = state.shift;
    ui.month = state.date.slice(0, 7);
    ui.record = typeof reference === 'string' ? reference : reference?.id || '';
    ui.transaction = ui.record;
    ui.reportDate = state.date;
    ui.reportMonth = state.date.slice(0, 7);
    ui.reportShift = view === 'analytics' ? 'All Day' : state.shift;
    ui.type = reportTypes[0];
    ui.analytics = 'Home';
    ui.vipOnly = false;
    ui.plan = state.plan;
    if (view === 'settings') ui.setting = '';
    if (view === 'floor-editor') {
      floorDraft = comboDraft = null;
      floorTab = 'Tables';
    }
    if (view === 'notify') {
      const start = app.startTime(state.shift);
      const end = app.endTime(state.shift);
      const from = state.date === app.today && app.now >= start && app.now + 15 < end ? Math.ceil(app.now / 15) * 15 : start;
      ui.notify = { query: '', guestId: '', size: '2', time: String(from), endTime: String(end), staff: '' };
    }
    const focus = view === 'notify' && !ui.record ? 'so-notify-query' : view === 'pickup-add' ? 'so-pickup-guest' : 'so-close';
    app.render(focus);
  }

  function close() {
    if (ui.view === 'floor-editor' && protectPlanDraft()) return;
    const focus = ui.trigger || 'so-venue';
    ui.view = '';
    ui.child = '';
    ui.error = '';
    app.render(focus);
  }

  function escape() {
    if (ui.sessionEnded) return true;
    if (ui.child) {
      dismissChild();
      return true;
    }
    if (ui.view === 'settings' && ui.setting) {
      settingsBack();
      return true;
    }
    if (ui.view) {
      close();
      return true;
    }
    if (ui.menu) {
      ui.menu = false;
      app.render('so-venue');
      return true;
    }
    return false;
  }

  function dismissChild() {
    const previous = ui.child;
    ui.child = previous.startsWith('plan-') ? 'plans' : '';
    ui.error = '';
    const focus = { note: 'edit-note', closure: 'edit-closure', 'vip-add': 'vip-add', plans: 'plan-manager', 'delete-table': 'confirm-table-delete', 'delete-combo': 'confirm-combo-delete' };
    app.render(`so-${focus[previous] || 'back'}`);
  }

  function dialog(title, body, cls = '', child = false, leading = '') {
    const titleId = child ? 'so-child-title' : 'so-dialog-title';
    const modal = ui.child && !child ? ' inert' : ' aria-modal="true"';
    return `<div class="so-shade"><section class="so-dialog so-surface ${cls}" role="dialog"${modal} aria-labelledby="${titleId}">
      <header class="so-dialog-head">${leading}<h2 id="${titleId}">${e(title)}</h2>${ui.sessionEnded ? '' : action(child ? 'Back' : 'Close', child ? 'back' : 'close')}</header>
      <div class="so-dialog-body" data-keep-scroll="${titleId}">${body}</div></section></div>`;
  }

  function workspace(title, body, cls = '', keepTitle = true) {
    return `<section class="so-workspace so-surface ${cls}" role="dialog"${ui.child ? ' inert' : ' aria-modal="true"'} aria-label="${e(title)}">${keepTitle ? `<header class="so-dialog-head"><h2>${e(title)}</h2>${action('Close', 'close')}</header>` : ''}${body}</section>`;
  }

  function calendar() {
    const first = asDate(`${ui.month}-01`);
    const firstDay = first.getUTCDay();
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const days = Array(firstDay).fill('<span></span>');
    for (let number = 1; number <= count; number++) {
      const date = `${ui.month}-${String(number).padStart(2, '0')}`;
      const closed = shifts.filter(shift => shiftService(date, shift)?.closed);
      const note = shifts.flatMap(shift => shiftService(date, shift)?.notes || [])[0];
      const text = closed.length === shifts.length ? 'Closed all day' : closed.length ? `${closed.join(', ')} closed` : note?.text;
      days.push(`<button type="button" data-so="calendar-date" data-value="${date}" data-focus="so-calendar-${date}" aria-label="${e(dateLabel(date) + (text ? `, ${text}` : ''))}" aria-pressed="${date === ui.date}"${date === app.today ? ' aria-current="date"' : ''}><span>${number}</span>${text ? `<span class="so-day-mark${closed.length ? ' so-day-closed' : ''}">${e(text)}</span>` : ''}</button>`);
    }
    const notes = [];
    for (const shift of shifts) {
      const service = shiftService(ui.date, shift);
      for (const note of service?.notes || []) {
        if (note.scope === 'All Day' && notes.some(entry => entry.scope === 'All Day' && entry.text === note.text && entry.prompt === note.prompt)) continue;
        notes.push({ scope: shift, ...note });
      }
    }
    const operations = `<div class="so-stack"><strong>${e(dateLabel(ui.date))}</strong><div class="so-actions">${action('Open service', 'calendar-open')}${action('Add note', 'edit-note')}</div><div class="so-actions">${action('Close / reopen', 'edit-closure')}</div></div>
      <ul class="so-list">${shifts.map(shift => {
        const service = shiftService(ui.date, shift);
        return `<li class="so-row"><strong>${shift}</strong><span${service?.closed ? ' class="so-closed"' : ''}>${service?.closed ? 'Closed' : service?.online === false ? 'In-house only' : 'Online'}</span></li>`;
      }).join('')}</ul>
      <div class="so-stack"><strong>Notes</strong>${notes.length ? `<ul class="so-list">${notes.map(note => `<li><span class="so-aux">${e(note.scope)}${note.prompt ? ' · Prompt on opening' : ''}</span><span class="so-value">${e(note.text)}</span></li>`).join('')}</ul>` : '<p class="so-aux">No notes for this day.</p>'}</div>`;
    const content = `<div class="so-calendar"><header class="so-calendar-head"><strong>Calendar</strong><div class="so-actions so-month-nav"><button type="button" class="so-button" data-so="month" data-value="-1" data-focus="so-month-previous" aria-label="Previous month">‹</button><strong>${e(monthName(ui.month))}</strong><button type="button" class="so-button" data-so="month" data-value="1" data-focus="so-month-next" aria-label="Next month">›</button></div>${action('Close', 'close')}</header>
      <div class="so-calendar-body"><div class="so-month"><div class="so-weekday" aria-hidden="true">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => `<span>${day}</span>`).join('')}</div><div class="so-days">${days.join('')}</div></div><aside class="so-calendar-side so-section" data-keep-scroll="so-calendar-side">${operations}</aside></div></div>`;
    return workspace('Calendar', content, 'so-calendar-workspace', false) + childDialog();
  }

  function childDialog() {
    if (ui.child === 'note') {
      return dialog(`Add note · ${dateLabel(ui.date)}`, `<form class="so-content" data-form="note">
        <label class="so-stack">Service${select('note-scope', scopes, ui.scope)}</label>
        <label class="so-stack">Description<textarea name="text" data-focus="so-note-text" required maxlength="400">${e(ui.note.text)}</textarea></label>
        <label class="so-check"><input type="checkbox" name="prompt" data-focus="so-note-prompt"${ui.note.prompt ? ' checked' : ''}>Prompt with note when the service opens</label>${errorMarkup()}${submit(ui.scope === 'All Day' ? 'Add note to day' : `Add note to ${ui.scope}`)}</form>`, '', true);
    }
    if (ui.child === 'closure') {
      const scoped = shiftScope(ui.scope);
      const closed = scoped.every(shift => shiftService(ui.date, shift)?.closed);
      const hasOpen = scoped.some(shift => !shiftService(ui.date, shift)?.closed);
      const hasClosed = scoped.some(shift => shiftService(ui.date, shift)?.closed);
      return dialog(dateLabel(ui.date), `<form class="so-content" data-form="closure">
        <label class="so-stack">Service${select('closure-scope', scopes, ui.scope)}</label>
        <p>${hasOpen && hasClosed ? 'Some services are already closed. Choose whether to close the rest or reopen the day.' : closed ? 'Reopening restores in-house booking. The online reservation setting does not change.' : 'This blocks new reservations for the selected service. Existing reservations stay in the book.'}</p>
        ${hasOpen ? `<label class="so-stack">Closure note<textarea name="reason" data-focus="so-closure-reason" maxlength="400">${e(ui.note.text)}</textarea></label>` : ''}${errorMarkup()}
        <div class="so-actions">${hasClosed ? '<button class="so-button" type="submit" name="operation" value="open" data-focus="so-reopen">Reopen service</button>' : ''}${hasOpen ? `<button class="so-danger" type="submit" name="operation" value="close" data-focus="so-confirm-close">${ui.scope === 'All Day' ? 'Close for day' : `Close ${ui.scope}`}</button>` : ''}</div></form>`, '', true);
    }
    return '';
  }

  function service() {
    const current = app.service();
    return dialog('Service controls', `<div class="so-content"><p class="so-secondary">${e(context())}</p><div class="so-section">
      <div class="so-row"><div class="so-stack"><strong>Online reservations</strong><span class="so-aux">${current.closed ? 'Service closed; no reservations can be taken.' : current.online ? 'Online · in-house booking available' : 'Offline · in-house booking available'}</span></div>${action(current.online ? 'Turn off' : 'Turn on', 'online')}</div>
      <div class="so-row"><div class="so-stack"><strong>Remote waitlist</strong><span class="so-aux">${current.remoteWaitlist ? 'Open' : 'Closed'} · local setting, not published</span></div>${action(current.remoteWaitlist ? 'Close' : 'Open', 'remote-wait')}</div>
      <div class="so-row"><div class="so-stack"><strong>${e(state.shift)}</strong><span class="so-aux">${current.closed ? 'Closed' : 'Open'} for ${e(dateLabel(state.date))}</span></div>${action('Close / reopen', 'edit-closure')}</div></div>
      <div class="so-section"><div class="so-row"><strong>Service notes</strong>${action('Add note', 'edit-note')}</div>${current.notes.length ? `<ul class="so-list">${current.notes.map(note => `<li>${e(note.text)}${note.prompt ? '<span class="so-aux">Prompt on opening</span>' : ''}</li>`).join('')}</ul>` : '<p class="so-aux">No notes for this service.</p>'}</div></div>`) + childDialog();
  }

  function notify() {
    const records = app.serviceVisits().filter(visit => visit.source === 'notify');
    const record = ui.record ? records.find(visit => visit.id === ui.record) : null;
    if (record) {
      const resolved = record.status !== 'notify';
      const reply = state.quickReplies.Notify;
      return dialog('Notify', `<div class="so-content"><div class="so-stack"><h3>${e(guest(record))}</h3><p>${e(context())} · ${e(timeLabel(record.time))}${record.end ? ` – ${e(timeLabel(record.end))}` : ''} · ${record.size} guests</p><p class="so-aux">Completed by ${e(record.staff || '—')}</p></div><p>${resolved ? 'Resolved locally. No message was sent.' : 'Waiting for an opening. Resolving records an alert without sending a message.'}</p>${record.localReply ? `<div class="so-stack"><strong>Saved local reply</strong><p>${e(record.localReply)}</p></div>` : ''}${errorMarkup()}${resolved ? '' : `<form data-form="resolve-notify"><label class="so-stack">Resolved by${select('resolver', state.staff, record.staff)}</label>${reply ? `<label class="so-check"><input type="checkbox" name="reply" data-focus="so-notify-reply">Save local reply: ${e(reply)}</label>` : ''}${submit('Resolve Notify')}</form>`}<div class="so-actions">${action('Notify list', 'notify-list')}</div></div>`);
    }
    const range = [];
    for (let minute = app.startTime(state.shift); minute <= app.endTime(state.shift); minute += 15) range.push(minute);
    const draft = ui.notify;
    const query = draft.query.trim().toLowerCase();
    const found = state.guests.filter(item => item.id === draft.guestId || [item.name, item.phone, item.email].some(value => value?.toLowerCase().includes(query))).sort((a, b) => a.name.localeCompare(b.name));
    const edit = `<form data-form="notify" class="so-section"><div class="so-fields">
      <label class="so-stack">Party size<select name="size" data-focus="so-size">${Array.from({ length: 12 }, (_, i) => option(i + 1, draft.size, `${i + 1} ${i ? 'guests' : 'guest'}`)).join('')}</select></label>
      ${[['time', 'From'], ['endTime', 'Until']].map(([name, label]) => `<label class="so-stack">${label}<select name="${name}" data-focus="so-${name}">${range.map(min => option(min, draft[name], timeLabel(min))).join('')}</select></label>`).join('')}</div>
      <label class="so-stack">Find a guest<input type="search" name="query" value="${e(draft.query)}" placeholder="Name, phone, or email" data-focus="so-notify-query" autocomplete="off"></label>
      <label class="so-stack">Guest<select name="guestId" data-focus="so-guestId" required><option value="">${found.length ? 'Choose a guest' : 'No guests found'}</option>${found.map(item => option(item.id, draft.guestId, item.name)).join('')}</select></label>
      <label class="so-stack">Completed by<select name="staff" data-focus="so-staff" required><option value="">Choose staff</option>${state.staff.map(member => option(member, draft.staff)).join('')}</select></label>${errorMarkup()}
      <p class="so-aux">A Notify entry is not a reservation. This study does not send email or text.</p>${submit('Set Notify')}</form>`;
    return dialog('Set Notify', `<div class="so-content"><p class="so-secondary">${e(context())}</p><div class="so-notify-layout">${edit}<div class="so-section"><h3>Notify list</h3>${records.length ? `<ul class="so-list">${records.sort(byTime).map(visit => `<li><div class="so-row"><div class="so-stack"><strong>${e(guest(visit))}</strong><span class="so-aux">${e(timeLabel(visit.time))}${visit.end ? ` – ${e(timeLabel(visit.end))}` : ''} · ${visit.size} guests · ${visit.status === 'notify' ? 'Waiting' : 'Resolved'}</span></div>${action('Details', 'notify-record', visit.id)}</div></li>`).join('')}</ul>` : '<p class="so-aux">No Notify entries.</p>'}</div></div></div>`, 'so-notify');
  }

  function alerts() {
    const rows = state.alerts.filter(alert => alert.venue === state.venue && alert.date === state.date && alert.shift === state.shift);
    return dialog('Alerts', `<div class="so-content"><p class="so-secondary">${e(context())} · ${rows.filter(alert => !alert.read).length} unread</p>${rows.length ? `<ul class="so-list">${rows.map(alert => `<li><div class="so-row"><span class="so-value">${e(alert.text)}${alert.read ? '<span class="so-aux"> · Read</span>' : ''}</span>${alert.read ? '' : action('Mark read', 'read-alert', alert.id)}</div>${alert.visitId && app.visit(alert.visitId)?.source === 'notify' ? `<div>${action('Notify details', 'notify-from-history', alert.visitId)}</div>` : ''}</li>`).join('')}</ul>` : '<p>No alerts for this service.</p>'}</div>`);
  }

  function history() {
    const outcomes = app.serviceVisits().flatMap(visit => (visit.history || []).map(item => ({ visit, ...item })));
    outcomes.sort((a, b) => b.time - a.time);
    return dialog('History', `<div class="so-content"><p class="so-secondary">${e(context())}</p>${outcomes.length ? `<ul class="so-list">${outcomes.map(item => `<li><div class="so-row"><strong>${e(guest(item.visit))}</strong><span class="so-aux">${e(timeLabel(item.time))}</span></div><span class="so-value">${e(item.text || item.action)}${item.staff ? ` · ${e(item.staff)}` : ''}</span>${item.visit.source === 'notify' ? action('Notify details', 'notify-from-history', item.visit.id) : action('Visit details', 'open-record', item.visit.id)}</li>`).join('')}</ul>` : '<p>No visit activity for this service.</p>'}</div>`);
  }

  function pickup() {
    const records = app.serviceVisits().filter(visit => visit.source === 'pickup').sort(byTime);
    if (!venue().pickup) return dialog('Pickup', '<div class="so-content"><p>Pickup is not configured for this venue.</p></div>');
    return dialog('Pickup', `<div class="so-content"><div class="so-row"><p class="so-secondary">${e(context())}</p>${action('Add pickup', 'show', 'pickup-add', 'so-primary')}</div>
      <p class="so-aux">Collection is recorded here only. No order, payment or fulfillment service is connected.</p>${errorMarkup()}
      ${records.length ? `<ul class="so-list">${records.map(visit => `<li><div class="so-row"><div class="so-stack"><strong>${e(guest(visit))}</strong><span class="so-aux">${e(timeLabel(visit.time))} · ${e(statusLabels[visit.status])}</span></div>${visit.status === 'pickup' ? action('Mark collected', 'collect', visit.id, 'so-primary') : ''}</div>${visit.note ? `<p>${e(visit.note)}</p>` : ''}</li>`).join('')}</ul>` : '<p>No pickups for this service.</p>'}</div>`);
  }

  function pickupAdd() {
    if (!venue().pickup) return pickup();
    const timeOptions = [];
    const suggested = Math.min(app.endTime() - 5, Math.ceil(app.serviceTime() / 5) * 5);
    for (let minute = app.startTime(); minute < app.endTime(); minute += 5) timeOptions.push(option(minute, suggested, timeLabel(minute)));
    const people = [...state.guests].sort((a, b) => a.name.localeCompare(b.name));
    return dialog('Add pickup', `<form class="so-content" data-form="pickup"><p class="so-secondary">${e(context())}</p>
      <div class="so-fields"><label class="so-stack">Guest<select name="guestId" data-focus="so-pickup-guest" required><option value="">Choose a guest</option>${people.map(person => option(person.id, '', person.name)).join('')}</select></label>
      <label class="so-stack">Pickup time<select name="time" data-focus="so-pickup-time" required>${timeOptions.join('')}</select></label></div>
      <label class="so-stack">Pickup note<textarea name="note" data-focus="so-pickup-note" maxlength="400" placeholder="Name on the order, where to find it, or handoff instructions"></textarea></label>
      ${errorMarkup()}<p class="so-aux">An entry for the host stand, not a new order or a payment.</p><div class="so-actions">${action('Pickup list', 'show', 'pickup')}${submit('Add pickup')}</div></form>`);
  }

  function transaction() {
    const records = app.serviceVisits().filter(visit => visit.payment);
    const selected = state.visits.find(visit => visit.id === ui.transaction && visit.venue === state.venue);
    const payment = selected?.payment;
    return dialog('Transactions', `<div class="so-content"><p class="so-secondary">${e(selected ? `${dateLabel(selected.date)} · ${selected.shift}` : context())}</p>
      ${!ui.record && records.length ? `<label class="so-stack">Visit<select name="transaction-visit" data-focus="so-transaction-visit"><option value="">Select a visit</option>${records.map(visit => option(visit.id, ui.transaction, guest(visit))).join('')}</select></label>` : ''}
      ${selected ? `<div class="so-section"><h3>${e(guest(selected))}</h3>${payment ? `<ul class="so-list"><li><strong>Recorded amount</strong><span>${e(new Intl.NumberFormat('en-US', { style: 'currency', currency: payment.currency }).format(payment.amount / 100))}</span></li><li><strong>Recorded outcome</strong><span>${e(payment.state)}${payment.cardLast4 ? ` · card ending ${e(payment.cardLast4)}` : ''}</span></li></ul>` : '<p>No payment is recorded for this visit.</p>'}</div>` : !records.length ? '<p>No transactions for this service.</p>' : ''}
      <div class="so-section"><h3>Payment policy</h3><p>Prepaid reservations collect payment in advance. A cancellation or no-show does not automatically incur a fee.</p><p class="so-aux">Local review only. No payment accounts, card data, charges, fees or refunds.</p></div></div>`);
  }

  const covers = rows => rows.reduce((total, visit) => total + visit.size, 0);
  const reportRows = (month = false) => state.visits.filter(visit =>
    visit.venue === state.venue && (month ? visit.date.startsWith(ui.reportMonth) : visit.date === ui.reportDate) &&
    (ui.reportShift === 'All Day' || visit.shift === ui.reportShift) && (!ui.vipOnly || app.guest(visit.guestId)?.vip)
  ).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b));

  function table(headers, rows, empty = 'No records in this selection.') {
    return `<div class="hid-data-scroll"><table class="so-table hid-data-table hid-data-tabular"><thead><tr>${headers.map(header => `<th scope="col">${e(header)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(cells => `<tr>${cells.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}">${e(empty)}</td></tr>`}</tbody></table></div>`;
  }

  function summary(values) {
    return `<dl class="so-summary">${values.map(([label, value]) => `<div><dt>${e(label)}</dt><dd>${e(value)}</dd></div>`).join('')}</dl>`;
  }

  function reservationTable(rows) {
    const byGuest = new Map();
    for (const visit of state.visits) {
      if (visit.venue !== state.venue || !visit.guestId || visit.status !== 'completed') continue;
      const completed = byGuest.get(visit.guestId) || [];
      completed.push(visit.date);
      byGuest.set(visit.guestId, completed);
    }
    return table(['Time', 'Guest name', 'Party size', 'Table #', 'Last visit', 'Status'], rows.map(visit => {
      const profile = app.guest(visit.guestId);
      const earlier = (byGuest.get(visit.guestId) || []).filter(date => date < visit.date).sort().at(-1);
      const assigned = app.table(visit.tableId);
      const status = visit.status === 'booked' ? visit.confirmed ? 'Confirmed' : 'Reserved' : statusLabels[visit.status];
      return [e(timeLabel(visit.time)), `<strong>${e(guest(visit))}${profile?.vip ? ` · ${e(profile.vip)}` : ''}</strong>${profile?.phone ? `<div class="so-aux">${e(profile.phone)}</div>` : ''}${visit.note ? `<div class="so-value">${e(visit.note)}</div>` : ''}`, visit.size,
        e(assigned?.label || assigned?.id || '—'), earlier ? e(dateLabel(earlier)) : '—', e(status)];
    }));
  }

  function spread(rows) {
    const shiftsShown = shiftScope(ui.reportShift);
    return shiftsShown.map(shift => {
      const start = app.startTime(shift);
      const end = app.endTime(shift);
      const intervals = new Map();
      for (const visit of rows) {
        if (visit.shift !== shift || excluded.has(visit.status)) continue;
        const minute = Math.floor(visit.time / 15) * 15;
        const interval = intervals.get(minute) || { sizes: [], total: 0 };
        interval.sizes.push(visit.size);
        interval.total += visit.size;
        intervals.set(minute, interval);
      }
      const slots = [];
      for (let minute = start; minute <= end; minute += 15) {
        const bucket = intervals.get(minute);
        slots.push(`<div><time>${e(timeLabel(minute))}</time>${bucket ? `<strong class="so-cell" aria-label="${bucket.total} covers">${bucket.total}</strong><span class="so-aux">${bucket.sizes.join(' + ')}</span>` : '<span class="so-cell">—</span>'}</div>`);
      }
      return `<section><h3>${shift}</h3><div class="hid-data-scroll"><div class="so-spread">${slots.join('')}</div></div></section>`;
    }).join('');
  }

  function closeReport(rows) {
    const relevant = rows.filter(visit => visit.source !== 'notify');
    return `${summary([
      ['Booked covers', covers(relevant.filter(visit => visit.status === 'booked'))],
      ['Seated covers', covers(relevant.filter(visit => visit.status === 'seated'))],
      ['Completed covers', covers(relevant.filter(visit => visit.status === 'completed'))],
      ['Canceled / no show', relevant.filter(visit => cancelled.has(visit.status)).length],
      ['Collected pickups', relevant.filter(visit => visit.status === 'collected').length]
    ])}<section><h3>Service outcomes</h3>${reservationTable(relevant)}</section>`;
  }

  function reportChooser() {
    return dialog('Reports', `<form class="so-content" data-form="report">
      <label class="so-stack">Report type${select('report-type', reportTypes, ui.type)}</label>
      <div class="so-fields"><label class="so-stack">Date<input type="date" name="report-date" value="${e(ui.reportDate)}" data-focus="so-report-date" required></label>
      <label class="so-stack">Service period${select('report-shift', scopes, ui.reportShift)}</label></div>${submit('View report')}</form>`, 'so-report-dialog');
  }

  function documentView(isAnalytics) {
    const tab = ui.analytics;
    const monthly = isAnalytics && ['Covers', 'Ratings', 'Monthly Guestbook'].includes(tab);
    const rows = reportRows(monthly);
    const dining = rows.filter(visit => !excluded.has(visit.status));
    const isReservationReport = !isAnalytics && ui.type === 'Reservation Report';
    const reservations = isReservationReport ? rows.filter(visit => visit.source === 'reserve' || visit.source === 'walk-in') : [];
    const main = isAnalytics ? analyticsContent(tab, rows, dining) :
      ui.type === 'Spread of Covers' ? spread(rows) :
      ui.type === 'Close of Shift' ? closeReport(rows) :
      reservationTable(reservations);
    const docTitle = isAnalytics ? 'Analytics' : `${ui.type} for ${ui.reportShift}`;
    const input = `<label class="so-stack">${monthly ? 'Month' : 'Date'}<input type="${monthly ? 'month' : 'date'}" name="analytics-date" value="${e(monthly ? ui.reportMonth : ui.reportDate)}" data-focus="so-analytics-date"></label>`;
    const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(asDate(ui.reportDate));
    const total = covers(isReservationReport ? reservations.filter(visit => !excluded.has(visit.status)) : dining);
    return workspace(docTitle, `<div class="so-document">
      <header class="so-document-top so-row">${isAnalytics ? '<span></span>' : action('Reports', 'reports-back')}<strong>${e(docTitle)}</strong>${action('Close', 'close')}</header>
      <div class="so-document-scroll" data-keep-scroll="so-document">${isAnalytics ? `<nav class="so-document-nav" aria-label="Analytics">${analyticsTabs.map(name => action(name, 'analytics-tab', name, '', name === tab)).join('')}</nav>` : ''}
        <div class="so-paper"><div class="so-row"><div class="so-stack"><span class="so-secondary">${e(venue().name)}</span><h2>${e(isAnalytics ? tab : fullDate)}</h2><span>${e(isAnalytics ? monthly ? monthName(ui.reportMonth) : dateLabel(ui.reportDate) : ui.reportShift)}</span></div>${isAnalytics ? input : `<strong>${total} Total Covers</strong>`}</div>
        ${isAnalytics ? `<div class="so-actions"><label class="so-stack">Service period${select('analytics-shift', scopes, ui.reportShift)}</label>${tab === 'Reservations' ? `<div class="so-segments">${action('All', 'analytics-vip', 'all', '', !ui.vipOnly)}${action('VIP reservations', 'analytics-vip', 'vip', '', ui.vipOnly)}</div>` : ''}</div>` : ''}
        ${main}<p class="so-aux">Calculated from this venue’s local records. Printing and report delivery are not connected.</p></div></div></div>`, 'so-document-workspace', false);
  }

  function analyticsContent(tab, rows, dining) {
    if (tab === 'Reservations') return reservationTable(rows.filter(visit => visit.source === 'reserve' || visit.source === 'walk-in'));
    if (tab === 'Ratings') {
      const rated = dining.filter(visit => Number.isInteger(visit.rating));
      return `${rated.length ? summary([['Average rating', `${(rated.reduce((sum, visit) => sum + visit.rating, 0) / rated.length).toFixed(1)} / 5`], ['Rated visits', rated.length]]) : ''}<section><h3>Guest ratings</h3>${table(['Guest', 'Date', 'Service', 'Rating'], rated.map(visit => [e(guest(visit)), e(dateLabel(visit.date)), e(visit.shift), `${visit.rating} / 5`]), 'No ratings for this selection.')}<p class="so-aux">Sample feedback only. Guest surveys are not connected.</p></section>`;
    }
    if (tab === 'Timing') {
      const timed = dining.filter(visit => visit.seatedAt != null || visit.arrived);
      return table(['Guest', 'Arrival', 'Seated', 'Finished', 'Time at table'], timed.map(visit => [e(guest(visit)), visit.arrived ? 'Arrived' : '—', visit.seatedAt == null ? '—' : e(timeLabel(visit.seatedAt)), visit.finishedAt == null ? '—' : e(timeLabel(visit.finishedAt)), visit.seatedAt != null && visit.finishedAt != null ? `${Math.max(0, visit.finishedAt - visit.seatedAt)} min` : '—']));
    }
    if (tab === 'Monthly Guestbook') {
      const visits = new Map();
      for (const visit of dining) {
        if (!visit.guestId || visit.status !== 'completed') continue;
        const item = visits.get(visit.guestId) || { count: 0, last: '' };
        item.count++;
        item.last = visit.date;
        visits.set(visit.guestId, item);
      }
      const ordered = [...visits].sort(([left], [right]) => app.guestName(left).localeCompare(app.guestName(right)));
      return table(['Guest', 'VIP', 'Phone', 'Completed visits', 'Last visit'], ordered.map(([guestId, item]) => {
        const profile = app.guest(guestId);
        return [e(profile.name), e(profile.vip || '—'), e(profile.phone || '—'), item.count, e(dateLabel(item.last))];
      }), 'No guests completed a visit in this period.');
    }
    const totals = summary([
      ['Total covers', covers(dining)], ['Reservation covers', covers(dining.filter(visit => visit.source === 'reserve'))],
      ['Walk-in covers', covers(dining.filter(visit => visit.source === 'walk-in'))], ['Waitlist covers', covers(dining.filter(visit => visit.source === 'waitlist'))]
    ]);
    if (tab === 'Covers') {
      const days = new Map();
      for (const visit of dining) {
        const key = `${visit.date}|${visit.shift}`;
        const group = days.get(key) || [];
        group.push(visit);
        days.set(key, group);
      }
      return `${totals}<section><h3>Daily covers</h3>${table(['Day', 'Service', 'Total covers', 'Reservation', 'Walk-in', 'Waitlist'], [...days].map(([key, group]) => {
        const [date, shift] = key.split('|');
        return [e(dateLabel(date)), e(shift), covers(group), covers(group.filter(visit => visit.source === 'reserve')), covers(group.filter(visit => visit.source === 'walk-in')), covers(group.filter(visit => visit.source === 'waitlist'))];
      }))}</section>`;
    }
    return `${totals}<section><h3>By service</h3>${table(['Service', 'Dining parties', 'Total covers', 'Completed parties', 'Canceled / no show'], shiftScope(ui.reportShift).map(shift => {
      const selected = dining.filter(visit => visit.shift === shift);
      return [e(shift), selected.length, covers(selected), selected.filter(visit => visit.status === 'completed').length, rows.filter(visit => visit.shift === shift && cancelled.has(visit.status)).length];
    }))}</section>`;
  }

  const toggles = {
    Reservations: [
      ['autoSeatDrag', 'Auto-seat by dragging from the reservation list to a table'],
      ['showVip', 'Show VIP indicators in the reservation list'],
      ['showVisitNotes', 'Show visit notes'], ['showAutoAssigned', 'Show automatically assigned tables'],
      ['promptAssignment', 'Prompt for table assignment'], ['overlapAlert', 'Alert on reservation overlaps'],
      ['allNotes', 'Show all guest and visit notes on the guest profile']
    ],
    Waitlist: [
      ['sortWaitAdded', 'Sort by time added'],
      ['showQuotedTime', 'Show reservation time as Time Added + Quoted Wait Time'],
      ['combineWait', 'Combine waitlist and reservations']
    ],
    Printing: [['autoPrint', 'Automatically queue local print previews']],
    'Floor Plan': [['showSeatDuration', 'Show time seated']]
  };
  const replyCategories = ['Waitlist', 'Reservation', 'Notify'];

  function settings() {
    const current = ui.setting;
    if (!current) {
      const groups = settingsGroups.map(([name, description, categories]) => `<section class="so-settings-group">
        <h3>${name}</h3><p class="so-secondary">${description}</p><ul>${categories.map(category => `<li><button type="button" data-so="setting-tab" data-value="${category}" data-focus="so-setting-tab-${category}">${category}<span aria-hidden="true">›</span></button></li>`).join('')}</ul></section>`).join('');
      return dialog('Settings', `<nav class="so-settings-index" aria-label="Settings categories">${groups}</nav>`, 'so-settings-dialog', false, '<span></span>');
    }
    const switches = (toggles[current] || []).map(([key, label]) => {
      const unavailable = key === 'combineWait' && !state.settings.showQuotedTime;
      return `<label class="so-check so-switch"><span>${label}${unavailable ? '<small id="so-combine-wait-help" class="so-aux">Turn on Time Added + Quoted Wait Time to combine the lists.</small>' : ''}</span><input type="checkbox" role="switch" name="${key}" data-setting data-focus="so-setting-${key}"${state.settings[key] && !unavailable ? ' checked' : ''}${unavailable ? ' disabled aria-describedby="so-combine-wait-help"' : ''}></label>`;
    }).join('');
    const custom = {
      Reservations: `<label class="so-stack">Guest name order${select('name-order', ['First Last', 'Last, First'], state.settings.nameOrder)}</label>`,
      Waitlist: `<label class="so-stack">Time Interval (minutes)${select('wait-interval', [5, 15], state.settings.waitInterval)}</label>`,
      'Quick Replies': `<form data-form="quick-reply">${replyCategories.map(category => `<label class="so-stack">${category} Quick Reply<textarea name="${category}" data-focus="so-reply-${category}" maxlength="160" placeholder="Enter a quick reply">${e(state.quickReplies[category])}</textarea></label>`).join('')}<p class="so-aux">Use a reply in the matching visit’s Chat or in Notify. No message is sent.</p>${submit('Save quick replies')}</form>`,
      Printing: `<p>Automatic previews appear in this session when a party is seated. No paper ticket is printed by this study.</p>${action('Device and print queue', 'show', 'device')}`,
      'Floor Plan': `<p class="so-aux">Plot by touch or keyboard still leaves seating as a separate action.</p>${action('Edit Floor Plans', 'show', 'floor-editor')}`,
      About: `<div class="so-section"><p><strong>Table Book</strong> · Local study session</p><p>This app uses sample data for one device. It does not connect to an account or publish changes.</p><div class="so-actions">${action('Set up device', 'show', 'device')}${action('Transactions', 'show', 'transaction')}</div></div>`,
      Tags: `<p>Tags belong to guests and visits. Changes to the catalog are reflected in their tag pickers.</p>
        ${table(['Tag', 'Guests', 'Visits', ''], [...state.tags].sort()
          .map(tag => [e(tag), state.guests.filter(item => item.tags.includes(tag)).length, state.visits.filter(visit => visit.venue === state.venue && visit.tags.includes(tag)).length, action('Remove', 'tag-remove', tag)]))}
        <form data-form="tag-add"><label class="so-stack">Tag<input name="tag" data-focus="so-tag" required maxlength="36"></label>${submit('Add tag')}</form><div>${action('Guest Book', 'directory')}</div>`,
      VIP: `<div class="so-row"><h3>VIP tags</h3>${action('Add New', 'vip-add', '', 'so-primary')}</div><ul class="so-list">${state.vipLabels.map(label => {
        const users = state.guests.filter(person => person.vip === label).length;
        return `<li><div class="so-row"><strong>${e(label)}</strong><span class="so-aux">${users} ${users === 1 ? 'guest' : 'guests'}</span></div></li>`;
      }).join('')}</ul><p class="so-aux">Open a profile in Guest Book and use Change VIP Status to apply a tag.</p><div>${action('Guest Book', 'directory')}</div>`
    };
    const vipAdd = ui.child === 'vip-add' ? dialog('Add New VIP Tag', `<form class="so-content" data-form="vip-add">
      <label class="so-stack">VIP Tag Name<input name="name" value="${e(ui.note.text)}" data-focus="so-vip-label" required maxlength="36"></label>
      ${errorMarkup()}${submit('Create VIP Tag')}</form>`, '', true) : '';
    return dialog(current, `<div class="so-content">${switches}${custom[current] || ''}${ui.child ? '' : errorMarkup()}</div>`, 'so-settings-dialog', false, action('Back', 'settings-back')) + vipAdd;
  }

  function settingsBack() {
    const category = ui.setting;
    ui.setting = '';
    ui.error = '';
    app.render(`so-setting-tab-${category}`);
  }

  function device() {
    const printed = state.visits.filter(visit => visit.venue === state.venue && visit.printPreview);
    return dialog('Device setup', `<div class="so-content"><p>Set the name shown for this practice station. There is no account sign-in or device enrollment.</p>
      <form data-form="device"><label class="so-stack">Station name<input name="name" value="${e(ui.device)}" required maxlength="60" data-focus="so-device-name"></label>${submit('Save station')}</form>
      <div class="so-section"><h3>Printing</h3><p>${ui.device ? `${e(ui.device)} · ` : ''}No printer connected. Bluetooth discovery and physical printing are not available.</p>
      <p class="so-aux">${state.settings.autoPrint ? 'Automatic previews enabled' : 'Automatic previews disabled'}</p>
      ${printed.length ? `<ul class="so-list">${printed.map(visit => `<li>${e(guest(visit))} · ${e(dateLabel(visit.date))} · ${e(visit.shift)}</li>`).join('')}</ul>` : '<p class="so-aux">No previews queued.</p>'}</div></div>`);
  }

  function support() {
    return dialog('Support', `<div class="so-content"><p>Support chat is not connected. This device cannot send messages or open a support case.</p><ul class="so-list">
      <li><strong>Booking unavailable</strong><span>Check the date and service, then review online access or a closure under Service controls.</span>${action('Service controls', 'show', 'service')}</li>
      <li><strong>Printer or payment question</strong><span>Review the local station and visit details without connecting hardware or taking payment.</span><div class="so-actions">${action('Device setup', 'show', 'device')}${action('Transactions', 'show', 'transaction')}</div></li></ul></div>`);
  }

  let floorDraft = null;
  let comboDraft = null;
  let floorTab = 'Tables';
  let gesture = null;
  const tableTypes = ['Dining', 'Bar', 'Patio', 'High Top', 'Booth'];
  const tableShapes = ['square', 'round', 'long', 'diamond'];
  const byPlan = () => state.tables.filter(table => table.venue === state.venue && table.plan === ui.plan);
  const tableLabel = table => table.label || table.id;
  const floorFields = ['label', 'type', 'min', 'capacity', 'section', 'shape', 'x', 'y', 'width', 'height', 'rotation'];
  const freshTable = shape => ({ id: '', label: '', type: 'Dining', min: 1, capacity: 2, section: 'Main', shape, x: 50, y: 50, width: shape === 'long' ? 85 : 58, height: 52, rotation: 0 });
  const editTable = table => Object.assign(freshTable(table.shape), table);
  const numberField = (name, label, value, min, max) => `<label class="so-stack">${label}<input name="${name}" type="number" min="${min}" max="${max}" step="1" value="${e(value)}" required data-focus="so-floor-${name}"></label>`;

  function tableInspector() {
    const draft = floorDraft;
    if (!draft) return `<p class="so-aux">Select a table, or choose a shape to add one.</p>`;
    return `<form data-form="floor-table" class="so-editor-inspector">
      <div class="so-fields"><label class="so-stack">Table ID<input name="label" value="${e(draft.label)}" required maxlength="20" data-focus="so-floor-label"></label>
      <label class="so-stack">Table type${select('type', tableTypes, draft.type)}</label>
      ${numberField('min', 'Min seats', draft.min, 1, 50)}${numberField('capacity', 'Max seats', draft.capacity, 1, 50)}
      <label class="so-stack">Section<input name="section" value="${e(draft.section)}" required maxlength="36" data-focus="so-floor-section"></label>
      <label class="so-stack">Shape${select('shape', tableShapes, draft.shape)}</label>
      ${numberField('x', 'X (%)', draft.x, 0, 100)}${numberField('y', 'Y (%)', draft.y, 0, 100)}
      ${numberField('width', 'Width', draft.width, 24, 160)}${numberField('height', 'Height', draft.height, 24, 160)}${numberField('rotation', 'Rotation (°)', draft.rotation, 0, 359)}</div>
      ${draft.id ? '<p class="so-aux">Changing the displayed number keeps existing assignments linked to this table.</p>' : ''}
      ${errorMarkup()}<div class="so-actions">${draft.id ? action('Delete table', 'confirm-table-delete', '', 'so-danger') : ''}${action('Revert', 'floor-revert')}${submit('Save table')}</div></form>`;
  }

  function comboInspector(tables) {
    if (!comboDraft) {
      const combinations = app.floorCombinations(ui.plan);
      return `<div class="so-section">${combinations.length ? `<ul class="so-list">${combinations.map(item => `<li>${action(`${item.name} · ${item.tableIds.map(tableId => tableLabel(app.table(tableId))).join(' + ')}`, 'combo-edit', item.id)}</li>`).join('')}</ul>` : '<p>No combinations for this plan.</p>'}${action('Create combo', 'combo-add', '', 'so-primary')}</div>`;
    }
    const draft = comboDraft;
    return `<form data-form="combo" class="so-editor-inspector"><label class="so-stack">Combination name<input name="name" value="${e(draft.name)}" required maxlength="36" data-focus="so-combo-name"></label>
      <div class="so-fields"><label class="so-stack">Table type${select('type', tableTypes, draft.type)}</label>${numberField('min', 'Min seats', draft.min, 1, 50)}${numberField('capacity', 'Max seats', draft.capacity, 1, 50)}</div>
      <fieldset class="so-stack"><legend>Tables in combination</legend>${tables.map(table => `<label class="so-check"><input type="checkbox" name="member" value="${e(table.id)}" data-focus="so-combo-${e(table.id)}"${draft.tableIds.includes(table.id) ? ' checked' : ''}>${e(tableLabel(table))} · ${table.min}–${table.capacity} seats</label>`).join('')}</fieldset>
      ${errorMarkup()}<div class="so-actions">${draft.id ? action('Delete combo', 'confirm-combo-delete', '', 'so-danger') : ''}${action('Cancel', 'combo-cancel')}${submit('Save combination')}</div></form>`;
  }

  function floorObject(table, active, member, interactive) {
    const shape = table.shape;
    const target = table.id || 'new';
    return `<div class="so-floor-object${active ? ' is-active' : ''}${member ? ' is-member' : ''}" style="left:${table.x}%;top:${table.y}%;width:${table.width ?? (shape === 'long' ? 85 : 58)}px;height:${table.height ?? 52}px;--so-turn:${table.rotation || 0}deg" data-so-table="${e(target)}">
      <button type="button" data-so="floor-object" data-value="${e(target)}" data-focus="so-object-${e(target)}" aria-pressed="${active || member}" class="so-shape so-shape-${shape}"><strong>${e(tableLabel(table) || 'New')}</strong><small>${table.min}–${table.capacity}</small></button>
      ${interactive ? '<span class="so-handle so-handle-size" data-gesture="size" aria-hidden="true"></span><span class="so-handle so-handle-turn" data-gesture="turn" aria-hidden="true"></span>' : ''}</div>`;
  }

  function planDialog() {
    if (ui.child === 'plans') {
      return dialog('Manage Floor Plans', `<div class="so-content"><ul class="so-list">${app.planNames(state.venue).map(name => `<li>${action(name, 'plan-select', name, 'so-button', ui.plan === name)}</li>`).join('')}</ul>
        <div class="so-actions">${action('New plan', 'plan-mode', 'new')}${action('Rename', 'plan-mode', 'rename')}${action('Duplicate', 'plan-mode', 'copy')}${action('Delete plan', 'plan-mode', 'delete', 'so-danger')}</div></div>`, '', true);
    }
    const mode = ui.child;
    if (!mode.startsWith('plan-') && !mode.startsWith('delete-')) return '';
    const deleting = mode.endsWith('delete') || mode.startsWith('delete-');
    const title = { 'plan-new': 'New Floor Plan', 'plan-rename': 'Rename Floor Plan', 'plan-copy': 'Duplicate Floor Plan', 'plan-delete': 'Delete Floor Plan', 'delete-table': 'Delete Table', 'delete-combo': 'Delete Combination' }[mode];
    const target = mode === 'delete-table' ? tableLabel(floorDraft) : mode === 'delete-combo' ? comboDraft.name : ui.plan;
    return dialog(title, `<form class="so-content" data-form="plan-manage">${deleting ? `<p>Delete ${e(target)}?</p>` : `<label class="so-stack">Plan name<input name="name" value="${e(ui.note.text)}" data-focus="so-plan-name" required maxlength="40"></label>`}
      ${errorMarkup()}${submit(deleting ? 'Delete' : 'Save plan', deleting ? 'so-danger' : 'so-primary')}</form>`, '', true);
  }

  function floorEditor() {
    const tables = byPlan();
    const canvas = tables.map(table => floorObject(floorDraft?.id === table.id ? floorDraft : table,
      floorDraft?.id === table.id, comboDraft?.tableIds.includes(table.id), floorDraft?.id === table.id)).join('');
    return workspace('Edit Floor Plans', `<header class="so-dialog-head"><div class="so-actions"><strong>Floor Plan Editor</strong>${action(ui.plan, 'plan-manager')}</div>${action('Close', 'close')}</header>
      <div class="so-editor-grid"><aside class="so-editor-side" data-keep-scroll="so-editor-side"><div class="so-segments">${['Tables', 'Combinations'].map(tab => action(tab, 'floor-tab', tab, '', floorTab === tab)).join('')}</div>
      ${floorTab === 'Tables' ? `<ul class="so-list so-editor-list">${tables.map(table => `<li>${action(`${tableLabel(table)} · ${table.type || 'Dining'} · ${table.min}–${table.capacity}`, 'floor-table', table.id, 'so-button', floorDraft?.id === table.id)}</li>`).join('')}</ul>${tableInspector()}` : comboInspector(tables)}</aside>
      <div class="so-editor-main"><div class="so-floor-canvas" data-so-canvas>${canvas}${floorDraft && !floorDraft.id ? floorObject(floorDraft, true, false, true) : ''}</div>
        <footer class="so-editor-toolbar"><div class="so-actions">${floorTab === 'Tables' ? tableShapes.map(shape => action(`Add ${shape}`, 'floor-add', shape)).join('') : ''}${action('View in service', 'floor-view')}</div><p class="so-aux">Local floor plans only. Dashboard shift activation and online availability are not connected.</p></footer></div></div>`, 'so-floor-workspace', false) + planDialog();
  }

  const menuItems = [
    ['Change Venue', 'venues'], ['Guest Book', 'directory'], ['Analytics', 'analytics'], ['Reports', 'reports'],
    ['Edit Floor Plans', 'floor-editor'], ['Settings', 'settings'], ['Support', 'support'], ['Sign Out', 'sign-out']
  ];
  let lastScope = '';

  function promptNotes() {
    const notes = app.service().notes.filter(note => note.prompt);
    return dialog(`Notes for ${dateLabel(state.date)}`, `<div class="so-content"><ul class="so-list">${notes.map(note => `<li><strong>${e(note.scope || state.shift)}</strong><p class="so-value">${e(note.text)}</p></li>`).join('')}</ul>${action('View All Notes', 'show', 'calendar', 'so-primary')}</div>`);
  }

  function render() {
    if (!header) {
      header = document.getElementById('venue-menu');
      panel = document.getElementById('operations-panel');
      header.addEventListener('click', handleClick);
      panel.addEventListener('click', handleClick);
      panel.addEventListener('submit', handleSubmit);
      panel.addEventListener('input', handleInput);
      panel.addEventListener('change', handleChange);
      panel.addEventListener('pointerdown', startGesture);
      panel.addEventListener('pointermove', moveGesture);
      panel.addEventListener('pointerup', endGesture);
      panel.addEventListener('pointercancel', cancelGesture);
    }
    const scope = app.serviceKey();
    if (lastScope !== scope) {
      lastScope = scope;
      if (!ui.view && !ui.sessionEnded && app.service().notes.some(note => note.prompt)) {
        ui.view = 'notes-prompt';
        ui.trigger = 'so-venue';
      }
    }
    header.innerHTML = `<button type="button" class="so-venue" data-so="venue" data-focus="so-venue" aria-expanded="${ui.menu}" aria-controls="so-venue-options">${e(venue().name)} <span aria-hidden="true">▾</span></button>${ui.menu ? `<button type="button" class="so-menu-shield" data-so="venue" tabindex="-1" aria-label="Dismiss venue menu"></button><nav class="so-menu" id="so-venue-options" aria-label="Venue menu">${menuItems.map(([label, view]) => action(label, view === 'directory' ? 'directory' : 'show', view, '')).join('')}</nav>` : '<span id="so-venue-options" hidden></span>'}`;
    const pages = {
      calendar, service, notify, alerts, history, pickup, 'pickup-add': pickupAdd, transaction, reports: reportChooser, 'floor-editor': floorEditor, settings, device, support, 'notes-prompt': promptNotes,
      document: () => documentView(false), analytics: () => documentView(true),
      venues: () => dialog('Change Venue', `<div class="so-content"><p class="so-aux">Choose a venue to open its service book.</p><ul class="so-list">${state.venues.map(item => `<li>${action(item.name, 'venue-select', item.id, 'so-button', item.id === state.venue)}</li>`).join('')}</ul></div>`),
      'sign-out': () => dialog('Sign Out', `<div class="so-content"><p>End this local session? Your practice records will remain on this page.</p>${action('Sign Out', 'signout-confirm', '', 'so-danger')}</div>`),
      'signed-out': () => dialog('Signed out', `<div class="so-content"><p>This practice session is signed out. No account or credentials are connected.</p>${action('Return to local session', 'signin-local', '', 'so-primary')}</div>`)
    };
    panel.innerHTML = ui.view ? pages[ui.view]() : '';
  }

  function result(error, message, focusKey) {
    ui.error = error || '';
    app.render(focusKey);
    if (!error && message) app.announce(message);
    return !error;
  }

  function switchScope(fields) {
    const error = app.setScope(fields);
    if (error) return app.announce(error);
    ui.view = '';
    ui.child = '';
    app.render(ui.trigger || 'so-venue');
  }

  function beginChild(child, key) {
    ui.child = child;
    ui.note = { text: '', prompt: false };
    ui.error = '';
    app.render(key);
  }

  function protectPlanDraft() {
    if (floorDraft) {
      const saved = floorDraft.id && editTable(app.table(floorDraft.id));
      if (!saved || floorFields.some(key => floorDraft[key] !== saved[key])) {
        result('Save or revert the table edit first.', '', 'so-floor-label');
        return true;
      }
    }
    if (comboDraft) {
      const saved = app.floorCombinations(ui.plan).find(item => item.id === comboDraft.id);
      if (!saved || ['name', 'type', 'min', 'capacity'].some(key => saved[key] !== comboDraft[key]) || saved.tableIds.join() !== comboDraft.tableIds.join()) {
        result('Save or cancel the combination edit first.', '', 'so-combo-name');
        return true;
      }
    }
    return false;
  }

  function selectTable(tableId) {
    if (floorTab === 'Combinations') {
      if (!comboDraft) return;
      const member = comboDraft.tableIds.indexOf(tableId);
      if (member < 0) comboDraft.tableIds.push(tableId);
      else comboDraft.tableIds.splice(member, 1);
    } else if (tableId !== 'new' && floorDraft?.id !== tableId) {
      if (protectPlanDraft()) return;
      floorDraft = editTable(app.table(tableId));
    }
    ui.error = '';
    app.render();
  }

  const newCombo = () => ({ id: '', name: '', type: 'Dining', min: 2, capacity: 4, tableIds: [] });
  function handleClick(event) {
    const button = event.target.closest('[data-so]');
    if (!button) return;
    const command = button.dataset.so;
    const val = button.dataset.value;
    switch (command) {
      case 'venue':
        ui.menu = !ui.menu;
        app.render(ui.menu ? 'so-show-venues' : 'so-venue');
        break;
      case 'show': open(val); break;
      case 'directory':
        ui.menu = false;
        ui.view = '';
        app.guests.openDirectory();
        break;
      case 'back': dismissChild(); break;
      case 'close': close(); break;
      case 'venue-select': switchScope({ venue: val, plan: app.planNames(val)[0], pane: 'main' }); break;
      case 'calendar-open': switchScope({ date: ui.date }); break;
      case 'month': {
        const month = asDate(`${ui.month}-01`);
        month.setUTCMonth(month.getUTCMonth() + Number(val));
        ui.month = dayKey(month).slice(0, 7);
        break;
      }
      case 'calendar-date': ui.date = val; break;
      case 'edit-note': return beginChild('note', 'so-note-text');
      case 'edit-closure': return beginChild('closure', 'so-closure-scope');
      case 'online': {
        const online = !app.service().online;
        return result(app.updateService({ online }), online ? 'Online reservations enabled locally.' : 'Online reservations disabled. In-house booking remains available when the service is open.');
      }
      case 'remote-wait': {
        const remoteWaitlist = !app.service().remoteWaitlist;
        return result(app.updateService({ remoteWaitlist }), `Remote waitlist ${remoteWaitlist ? 'opened' : 'closed'} locally.`);
      }
      case 'read-alert': return result(app.markAlertRead(val), 'Alert marked read.', 'so-close');
      case 'notify-list': ui.record = ''; break;
      case 'notify-record': ui.record = val; break;
      case 'notify-from-history': return open('notify', val);
      case 'open-record':
        ui.view = '';
        return app.openRecord(val);
      case 'collect': return result(app.transitionVisit(val, 'collected'), 'Pickup marked collected.', 'so-close');
      case 'reports-back': ui.view = 'reports'; break;
      case 'analytics-tab': ui.analytics = val; ui.vipOnly = false; break;
      case 'analytics-vip': ui.vipOnly = val === 'vip'; break;
      case 'setting-tab':
        ui.setting = val;
        ui.error = '';
        return app.render('so-settings-back');
      case 'settings-back': return settingsBack();
      case 'tag-remove': return result(app.removeTag(val), 'Tag removed.', 'so-tag');
      case 'vip-add': return beginChild('vip-add', 'so-vip-label');
      case 'signout-confirm': ui.sessionEnded = true; ui.view = 'signed-out'; break;
      case 'signin-local': ui.sessionEnded = false; return close();
      case 'plan-manager':
        if (!protectPlanDraft()) beginChild('plans', 'so-back');
        return;
      case 'plan-mode':
        ui.child = `plan-${val}`;
        ui.note = { text: val === 'copy' ? `${ui.plan} copy` : val === 'rename' ? ui.plan : '' };
        return app.render(val === 'delete' ? 'so-back' : 'so-plan-name');
      case 'plan-select':
        ui.plan = val;
        floorDraft = comboDraft = null;
        ui.child = '';
        return app.render('so-plan-manager');
      case 'floor-view':
        if (protectPlanDraft()) return;
        return switchScope({ plan: ui.plan, view: 'floor', pane: 'main' });
      case 'floor-tab':
        if (floorTab === val || protectPlanDraft()) return;
        floorTab = val;
        if (floorTab === 'Combinations') floorDraft = null;
        else comboDraft = null;
        ui.error = '';
        break;
      case 'floor-add':
        if (protectPlanDraft()) return;
        floorDraft = freshTable(val);
        ui.error = '';
        return app.render('so-floor-label');
      case 'floor-object':
        if (performance.now() < suppressClickUntil) return;
        return selectTable(val);
      case 'floor-table': return selectTable(val);
      case 'floor-revert': floorDraft = null; ui.error = ''; break;
      case 'confirm-table-delete': return beginChild('delete-table', 'so-back');
      case 'combo-add': comboDraft = newCombo(); ui.error = ''; return app.render('so-combo-name');
      case 'combo-edit': {
        if (protectPlanDraft()) return;
        const stored = app.floorCombinations(ui.plan).find(item => item.id === val);
        comboDraft = { ...newCombo(), ...stored, tableIds: [...stored.tableIds] };
        return app.render('so-combo-name');
      }
      case 'combo-cancel': comboDraft = null; ui.error = ''; break;
      case 'confirm-combo-delete': return beginChild('delete-combo', 'so-back');
      default: return;
    }
    if (!['venue', 'show', 'directory', 'back', 'close'].includes(command)) app.render();
  }

  function handleSubmit(event) {
    const kind = event.target.dataset.form;
    if (!kind) return;
    event.preventDefault();
    const data = new FormData(event.target);
    let error;
    switch (kind) {
      case 'note': {
        const text = data.get('text').trim();
        if (!text) return result('Enter a note.');
        const note = { text, prompt: data.has('prompt'), scope: ui.scope };
        for (const shift of shiftScope(ui.scope)) {
          error = app.addServiceNote(note, { date: ui.date, shift });
          if (error) return result(error);
        }
        dismissChild();
        return app.announce('Service note added.');
      }
      case 'closure': {
        const closed = event.submitter?.value !== 'open';
        const text = String(data.get('reason') || '').trim();
        for (const shift of shiftScope(ui.scope)) {
          const wasClosed = Boolean(shiftService(ui.date, shift)?.closed);
          error = app.updateService({ closed }, { date: ui.date, shift });
          if (error) return result(error);
          if (closed && !wasClosed && text) app.addServiceNote({ text, prompt: false, scope: ui.scope }, { date: ui.date, shift });
        }
        dismissChild();
        return app.announce(`${ui.scope === 'All Day' ? 'The day' : ui.scope} ${closed ? 'closed' : 'reopened'} for ${dateLabel(ui.date)}.`);
      }
      case 'pickup': {
        const saved = app.saveVisit({ status: 'pickup', source: 'pickup', guestId: data.get('guestId'), time: Number(data.get('time')), size: 1, note: data.get('note').trim() });
        if (saved.error) return result(saved.error);
        ui.view = 'pickup';
        return result('', 'Pickup added to this service.', `so-collect-${saved.visit.id}`);
      }
      case 'notify': {
        const start = Number(data.get('time'));
        const end = Number(data.get('endTime'));
        const saved = app.saveVisit({ status: 'notify', source: 'notify', guestId: data.get('guestId'), staff: data.get('staff'), size: Number(data.get('size')), time: start, start, end });
        if (saved.error) return result(saved.error);
        ui.record = saved.visit.id;
        return result('', 'Guest added to Notify. No message was sent.', 'so-close');
      }
      case 'resolve-notify':
        return result(app.transitionVisit(ui.record, 'released', { staff: data.get('resolver'), localReply: data.has('reply') ? state.quickReplies.Notify : '' }), 'Notify resolved. No message was sent.', 'so-close');
      case 'report':
        ui.type = data.get('report-type');
        ui.reportDate = data.get('report-date');
        ui.reportShift = data.get('report-shift');
        ui.view = 'document';
        return app.render('so-close');
      case 'tag-add': return result(app.saveTag(data.get('tag')), 'Tag added to the catalog.', 'so-tag');
      case 'vip-add':
        error = app.saveVipLabel(data.get('name'));
        if (error) return result(error);
        dismissChild();
        return app.announce('VIP tag created. It is available in Guest Book.');
      case 'quick-reply':
        for (const category of replyCategories) {
          error = app.saveQuickReply(category, data.get(category));
          if (error) return result(error);
        }
        return result('', 'Quick replies saved for this session.', 'so-submit');
      case 'device':
        ui.device = data.get('name').trim();
        return ui.device ? result('', `Station saved as ${ui.device}.`, 'so-device-name') : result('Enter the station name.');
      case 'floor-table': {
        const patch = { plan: ui.plan };
        for (const key of floorFields) patch[key] = ['label', 'type', 'section', 'shape'].includes(key) ? data.get(key).trim() : Number(data.get(key));
        const saved = app.saveFloorTable(patch, floorDraft.id || undefined);
        if (saved.error) return result(saved.error);
        floorDraft = null;
        return result('', 'Table saved to the floor plan.', `so-object-${saved.table.id}`);
      }
      case 'combo': {
        const saved = app.saveFloorCombination({ id: comboDraft.id || undefined, plan: ui.plan, name: data.get('name'), tableIds: data.getAll('member'), type: data.get('type'), min: Number(data.get('min')), capacity: Number(data.get('capacity')) });
        if (saved.error) return result(saved.error);
        comboDraft = null;
        return result('', 'Table combination saved.', 'so-combo-add');
      }
      case 'plan-manage': return savePlan(data.get('name'));
    }
  }

  function savePlan(name) {
    let error;
    switch (ui.child) {
      case 'delete-table':
        error = app.removeFloorTable(floorDraft.id);
        if (!error) floorDraft = null;
        break;
      case 'delete-combo':
        error = app.removeFloorCombination(comboDraft.id);
        if (!error) comboDraft = null;
        break;
      case 'plan-delete':
        error = app.removeFloorPlan(ui.plan);
        if (!error) ui.plan = app.planNames(state.venue)[0];
        break;
      default: {
        const next = name.trim();
        error = app.saveFloorPlan({ name: next, original: ui.child === 'plan-rename' ? ui.plan : undefined, copyOf: ui.child === 'plan-copy' ? ui.plan : undefined });
        if (!error) ui.plan = next;
      }
    }
    if (error) return result(error);
    floorDraft = comboDraft = null;
    ui.child = '';
    ui.note = null;
    return result('', 'Floor plan changes saved.', 'so-plan-manager');
  }

  function handleInput(event) {
    const input = event.target;
    const kind = input.form?.dataset.form;
    if (kind === 'notify') {
      ui.notify[input.name] = input.value;
      if (input.name === 'query') app.render();
    }
    if (['note', 'closure', 'plan-manage', 'vip-add'].includes(kind) && ['text', 'reason', 'name'].includes(input.name)) ui.note.text = input.value;
    if (kind === 'note' && input.name === 'prompt') ui.note.prompt = input.checked;
    if (kind === 'floor-table' && floorFields.includes(input.name)) {
      if (input.type === 'number' && (input.value === '' || !input.validity.valid)) return;
      floorDraft[input.name] = input.type === 'number' ? Number(input.value) : input.value;
      updateObject();
    }
    if (kind === 'combo' && input.name !== 'member') comboDraft[input.name] = input.type === 'number' ? Number(input.value) : input.value;
  }

  function handleChange(event) {
    const input = event.target;
    switch (input.name) {
      case 'closure-scope':
      case 'note-scope': ui.scope = input.value; return app.render();
      case 'transaction-visit': ui.transaction = input.value; return app.render();
      case 'analytics-date':
        if (input.value && input.type === 'month') ui.reportMonth = input.value;
        else if (input.value) {
          ui.reportDate = input.value;
          ui.reportMonth = input.value.slice(0, 7);
        }
        return app.render();
      case 'analytics-shift': ui.reportShift = input.value; return app.render();
      case 'name-order': return result(app.updateSettings({ nameOrder: input.value }), 'Guest name display updated.');
      case 'wait-interval': return result(app.updateSettings({ waitInterval: Number(input.value) }), 'Waitlist time interval updated.');
      case 'showQuotedTime':
        return result(app.updateSettings(input.checked ? { showQuotedTime: true } : { showQuotedTime: false, combineWait: false }), 'Waitlist time display updated.');
      case 'member': return selectTable(input.value);
      default:
        if (input.hasAttribute('data-setting')) return result(app.updateSettings({ [input.name]: input.checked }), 'Setting updated.');
    }
  }

  let suppressClickUntil = 0;
  const clamp = (number, min, max) => Math.max(min, Math.min(max, Math.round(number)));
  function startGesture(event) {
    if (event.button !== 0 || floorTab !== 'Tables') return;
    const object = event.target.closest('[data-so-table]');
    if (!object) return;
    const tableId = object.dataset.soTable;
    if (floorDraft && tableId !== (floorDraft.id || 'new')) return;
    const source = tableId === 'new' || floorDraft?.id === tableId ? floorDraft : editTable(app.table(tableId));
    const rect = object.parentElement.getBoundingClientRect();
    gesture = { pointer: event.pointerId, x: event.clientX, y: event.clientY, original: { ...source }, preview: { ...source }, mode: event.target.dataset.gesture || 'move', object, rect, active: false };
  }

  function moveGesture(event) {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const { x, y, original, preview, object, rect, mode } = gesture;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    if (!gesture.active && Math.hypot(dx, dy) < 4) return;
    if (!gesture.active) {
      gesture.active = true;
      object.setPointerCapture(event.pointerId);
    }
    if (mode === 'move') {
      preview.x = clamp(original.x + 100 * dx / rect.width, 0, 100);
      preview.y = clamp(original.y + 100 * dy / rect.height, 0, 100);
    } else if (mode === 'size') {
      preview.width = clamp(original.width + 2 * dx, 24, 160);
      preview.height = clamp(original.height + 2 * dy, 24, 160);
    } else {
      const centerX = rect.left + original.x * rect.width / 100;
      const centerY = rect.top + original.y * rect.height / 100;
      preview.rotation = ((Math.round(90 + Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180 / Math.PI) % 360) + 360) % 360;
    }
    paintObject(object, preview);
  }

  function endGesture(event) {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const { active, preview, object } = gesture;
    if (object.hasPointerCapture(event.pointerId)) object.releasePointerCapture(event.pointerId);
    gesture = null;
    if (!active) return;
    suppressClickUntil = performance.now() + 250;
    floorDraft = preview;
    app.render(`so-object-${floorDraft.id || 'new'}`);
  }

  function cancelGesture(event) {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    paintObject(gesture.object, gesture.original);
    gesture = null;
  }

  function paintObject(object, table) {
    object.style.left = `${table.x}%`;
    object.style.top = `${table.y}%`;
    object.style.width = `${table.width}px`;
    object.style.height = `${table.height}px`;
    object.style.setProperty('--so-turn', `${table.rotation}deg`);
  }

  function updateObject() {
    const object = panel.querySelector(`[data-so-table="${CSS.escape(floorDraft.id || 'new')}"]`);
    if (!object) return;
    paintObject(object, floorDraft);
    const shape = object.querySelector('button');
    shape.className = `so-shape so-shape-${floorDraft.shape}`;
    shape.querySelector('strong').textContent = tableLabel(floorDraft) || 'New';
    shape.querySelector('small').textContent = `${floorDraft.min}–${floorDraft.capacity}`;
  }

  app.ops = { open, render, escape, checkFor: record => record?.check || null };
})();