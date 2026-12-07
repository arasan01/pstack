(() => {
  'use strict';

  const book = window.TableBook;
  const { state, html, timeLabel } = book;
  const groups = [
    ['notify', 'Notify', ['notify'], 'ops:notify'],
    ['waitlist', 'Waitlist', ['waiting'], 'waitlist'],
    ['pickup', 'Pickup', ['pickup', 'collected'], 'ops:pickup-add'],
    ['booked', 'Booked', ['booked'], 'reserve'],
    ['seated', 'Seated', ['seated']],
    ['done', 'Done', ['completed']],
    ['outcome', 'XCL / No Show', ['canceled', 'no-show', 'released']],
  ];
  const defaultExpanded = new Set(['waitlist', 'booked', 'seated', 'done']);
  const expanded = new Set(defaultExpanded);
  const sortOptions = [['time', 'Time'], ['size', 'Party Size'], ['name', 'Name'], ['table', 'Table Number'], ['status', 'Status'], ['created', 'Date Created']];
  const filterOptions = [['', 'All Bookings'], ['vip', 'VIP'], ['occasion', 'Special Occasion'], ['allergy', 'Allergy'], ['unconfirmed', 'Unconfirmed'], ['unread', 'Unread Message']];
  const statusLabels = { notify: 'Notify', waiting: 'Waiting', booked: 'Booked', seated: 'Seated', completed: 'Done', canceled: 'Canceled', 'no-show': 'No Show', released: 'Released', pickup: 'Pickup', collected: 'Collected' };
  const inventoryLabels = { online: 'Online', house: 'In-house', 'walk-in': 'Walk-in only' };
  const arrivalStatuses = ['On The Way', 'Partially Arrived', 'All Arrived', 'Table Ready', 'Confirmed', 'Partially Seated'];
  const serviceStatuses = ['Appetizer', 'Entrée', 'Dessert', 'Check Dropped', 'Paid', 'Bussing'];
  const glyphs = {
    search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 4 4"/>',
    grid: '<rect x="2" y="2" width="12" height="12" rx="1"/><path d="M2 6h12M2 10h12M6 2v12m4-12v12"/>',
    floor: '<path d="M2 2h12v12H2zM2 7h5V2m0 12v-4h7"/>',
    list: '<path d="M6 4h8M6 8h8m-8 4h8M2 4h1M2 8h1m-1 4h1"/>',
    sort: '<path d="M2 4h8M2 8h6m-6 4h4m7-9v10m-2-2 2 2 2-2"/>',
    filter: '<path d="M4 2v12M8 2v12m4-12v12M2 6h4M6 10h4m0-5h4"/>',
    calendar: '<rect x="2" y="4" width="12" height="10" rx="1"/><path d="M2 7h12M5 2v4m6-4v4"/>',
    wait: '<circle cx="8" cy="8" r="6"/><path d="M8 4v4H5"/>',
    notify: '<path d="M3 11h10l-1.5-2V6a3.5 3.5 0 0 0-7 0v3zM6.5 13h3"/>',
    book: '<path d="M8 5c-1.5-2-3-2-6-2v9c3 0 4.5 0 6 2 1.5-2 3-2 6-2V3c-3 0-4.5 0-6 2zm0 0v9"/>',
    seat: '<circle cx="8" cy="8" r="5"/><circle cx="8" cy="8" r="2.4"/>',
    done: '<circle cx="8" cy="8" r="6"/><path d="m5 8 2 2 4-4"/>',
    cross: '<circle cx="8" cy="8" r="6"/><path d="m4 12 8-8"/>',
    bag: '<path d="M3 6h10l1 8H2zM5 6V5a3 3 0 0 1 6 0v1"/>',
    person: '<circle cx="8" cy="5" r="2.2"/><path d="M4 13v-1a4 4 0 0 1 8 0v1z"/>',
    table: '<ellipse cx="8" cy="5" rx="6" ry="2"/><path d="M8 7v6m-3 0h6"/>',
    plus: '<path d="M8 2v12M2 8h12"/>',
    house: '<path d="m2 7 6-5 6 5m-1-1v8h-3v-4H6v4H3V6"/>',
    walk: '<circle cx="9" cy="2.5" r="1"/><path d="m4 8 3-3 3 1 2 2m-4-2-1 4-2 4m2-4 4 2v2"/>',
    pencil: '<path d="m3 12 1-4 7-7 4 4-7 7-5 1zM9 3l4 4"/>',
    left: '<path d="m10 3-5 5 5 5"/>',
    right: '<path d="m6 3 5 5-5 5"/>',
    down: '<path d="m3 6 5 5 5-5"/>',
    close: '<path d="m4 4 8 8m0-8-8 8"/>',
    more: '<circle cx="8" cy="3" r=".6"/><circle cx="8" cy="8" r=".6"/><circle cx="8" cy="13" r=".6"/>',
  };
  const groupIcons = { notify: 'notify', waitlist: 'wait', pickup: 'bag', booked: 'book', seated: 'seat', done: 'done', outcome: 'cross' };
  const icon = name => `<svg class="sf-icon" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
  const at = id => document.getElementById(id);
  const focusAttr = key => `data-focus="${html(key)}"`;
  function button(action, label, { key = '', value = '', css = '', glyph, pressed, expanded, disabled = false, labelOnly = false, caption } = {}) {
    const nameOverride = labelOnly || caption != null;
    return `<button type="button" class="${css}" data-sf="${action}" data-value="${html(value)}" ${focusAttr(key || (value ? `${action}:${value}` : action))}${pressed == null ? '' : ` aria-pressed="${pressed}"`}${expanded == null ? '' : ` aria-expanded="${expanded}"`}${disabled ? ' disabled' : ''}${nameOverride ? ` aria-label="${html(label)}" title="${html(label)}"` : ''}>${glyph ? icon(glyph) : ''}${caption != null ? `<span class="sf-target-label" aria-hidden="true">${html(caption)}</span>` : labelOnly ? '' : html(label)}</button>`;
  }
  const sumSize = visits => visits.reduce((total, visit) => total + visit.size, 0);
  const visitName = visit => visit.guestId ? book.guestName(visit.guestId) : 'Walk-in';
  const serviceTime = book.serviceTime;
  const stamp = () => book.serviceKey();
  const isWaitPlot = visit => visit.status === 'waiting' && !!visit.tableId;
  const isActive = visit => ['waiting', 'booked', 'seated'].includes(visit.status) && !!visit.tableId;
  const minutesInput = minutes => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const inputMinutes = value => value ? value.split(':').reduce((hour, minute) => hour * 60 + Number(minute), 0) : NaN;
  let currentScope;
  let query = '';
  let sort = 'time';
  let filter = '';
  let tableTarget = null;
  let timelineTarget = null;
  let timelineCursor = null;
  let party = 0;
  let groupBy = 'plan';
  let showRail = true;
  let birdseye = false;
  let combinations = false;
  let displayMenu = '';
  let datePicker = false;
  let showTurnTimes = true;
  let revealedVisit = null;
  let coversOpen = false;
  let showSections = false;
  let sectionMetric = 'covers';
  let server = '';
  let sectionDraft = null;
  let dialog = null;
  let statusId = null;
  let statusOrigin = '';
  let problem = '';
  let draggedId = null;
  let holdTimer;
  let holdPoint;
  const wired = new WeakSet();

  const venueTables = () => state.tables.filter(table => table.venue === state.venue);
  const chosenTable = id => {
    const table = book.tablePlacement(id);
    return table?.venue === state.venue ? table : undefined;
  };
  const coversTable = (visit, tableId) => visit.tableId === tableId || chosenTable(visit.tableId)?.tableIds.includes(tableId);
  function resetOnScope() {
    if (currentScope === stamp()) return;
    currentScope = stamp();
    tableTarget = timelineTarget = timelineCursor = dialog = statusId = sectionDraft = null;
    displayMenu = '';
    revealedVisit = null;
    problem = '';
    expanded.clear();
    for (const key of defaultExpanded) expanded.add(key);
  }

  function renderControls(rail, actions, view) {
    const timeline = state.view === 'timeline';
    rail.innerHTML = `<div class="sf-service-switch">
      ${button('view', timeline ? 'Floor Plan' : 'Timeline', { key: 'sf-view', value: timeline ? 'floor' : 'timeline', glyph: timeline ? 'floor' : 'grid', labelOnly: true, css: 'sf-square sf-view-switch' })}
      <div class="sf-service-date">${button('previous', 'Previous day', { glyph: 'left', labelOnly: true, css: 'sf-square' })}
      <div class="sf-date-wrap">${button('date-picker', book.dateLabel(state.date), { key: 'sf-calendar', css: 'sf-datepicker', expanded: datePicker })}
        ${datePicker ? `<label class="sf-date-pop">Go to service date <input type="date" aria-label="Service date" data-control="date" value="${state.date}" ${focusAttr('sf-choose-date')}></label>` : ''}</div>
      ${button('today', 'Return to current service', { glyph: 'done', labelOnly: true, css: 'sf-square sf-current' })}<select aria-label="Service period" class="sf-period" data-control="shift" ${focusAttr('sf-period')}>${options(['Brunch', 'Lunch', 'Dinner'].map(shift => [shift, shift]), state.shift)}</select>${button('next', 'Next day', { glyph: 'right', labelOnly: true, css: 'sf-square' })}</div></div>`;
    actions.innerHTML = `<div class="sf-top-actions">${button('ops', 'Calendar and shift notes', { value: 'calendar', glyph: 'calendar', labelOnly: true, css: 'sf-square sf-service-button' })}${button('waitlist', 'Waitlist', { glyph: 'wait', css: 'sf-quick' })}${button('reserve', 'Reserve', { glyph: 'book', css: 'sf-quick' })}</div>`;
    view.hidden = !timeline;
    view.innerHTML = timeline ? `<div class="sf-view-strip">
      ${button('rail-toggle', showRail ? 'Hide service rail' : 'Show service rail', { pressed: showRail, glyph: 'list', labelOnly: true, css: 'sf-square sf-wide-only' })}
      <div class="sf-segment" aria-label="Timeline layout">${button('layout', 'Table grid', { value: 'grid', glyph: 'grid', pressed: state.layout === 'grid', labelOnly: true })}${button('layout', 'Reservations list', { value: 'list', glyph: 'list', pressed: state.layout === 'list', labelOnly: true })}</div>
      ${button('birdseye', 'Bird’s Eye', { pressed: birdseye, disabled: state.layout !== 'grid' })}
      <div class="sf-party-sizes"><span>Party Size</span>${[1, 2, 3, 4, 5, 6, 7].map(size => button('size', size === 7 ? '7+' : size, { value: size, pressed: party === size })).join('')}</div>
      <label class="sf-group-by">Group By <select data-control="group" ${focusAttr('sf-group')}>${options([['plan', 'Floor Plan'], ['section', 'Section'], ['size', 'Capacity'], ['none', 'None']], groupBy)}</select></label>
      <div class="sf-options-wrap">${button('display-menu', 'Display customizations', { value: 'timeline', glyph: 'more', labelOnly: true, css: 'sf-square', expanded: displayMenu === 'timeline' })}
      ${displayMenu === 'timeline' ? `<div class="sf-display-menu">${button('combinations', combinations ? 'Hide Table Combinations' : 'Show Table Combinations', { pressed: combinations })}${button('ops', 'Service settings', { value: 'service' })}</div>` : ''}</div></div>` : '';
    document.body.classList.toggle('sf-hide-rail', timeline && !showRail);
  }

  function options(pairs, value) {
    return pairs.map(([option, label]) => `<option value="${html(option)}"${String(value) === String(option) ? ' selected' : ''}>${html(label)}</option>`).join('');
  }

  function statusMenu(visit, origin) {
    if (statusId !== visit.id || statusOrigin !== origin) return '';
    const actions = [];
    if (visit.status === 'waiting' || visit.status === 'booked') {
      actions.push(visit.tableId ? ['seat-visit', 'Seated', 'seat'] : ['start-assignment', 'Choose table', 'table']);
      if (visit.tableId && visit.status === 'waiting') actions.push(['clear-plot', 'Clear plotted table', 'cross']);
      if (visit.status === 'waiting') actions.push(['release-visit', 'Release from waitlist', 'cross']);
    }
    if (visit.status === 'seated') actions.push(['finish-visit', 'Done', 'done']);
    if (visit.tableId && ['booked', 'waiting', 'seated'].includes(visit.status)) actions.push(['start-assignment', 'Change table', 'table']);
    if (visit.source === 'pickup') actions.push(['pickup-orders', 'Open Pickup orders', 'bag']);
    actions.push(['record', 'Open guest record', 'person']);
    const statuses = visit.status === 'seated' ? serviceStatuses : ['waiting', 'booked'].includes(visit.status) ? arrivalStatuses : [];
    const secondary = statuses.map(label => button('service-status', label, { value: label, pressed: effectiveStatus(visit) === label, disabled: label === 'Partially Seated' && !visit.tableId })).join('');
    return `<div class="sf-status-menu" role="group" aria-label="Status actions for ${html(visitName(visit))}">${actions.map(([action, label, glyph], index) => button(action, label, { value: visit.id, glyph, key: index === 0 ? 'sf-status-first' : '' })).join('')}${button('status-close', 'Close')}${secondary ? `<div class="sf-service-statuses" role="group" aria-label="Service progress">${secondary}${visit.serviceStatus ? button('service-status', 'Clear service status') : ''}</div>` : ''}</div>`;
  }

  function effectiveStatus(visit) {
    if (!['waiting', 'booked', 'seated'].includes(visit.status)) return '';
    return visit.serviceStatus || (visit.confirmed && visit.status === 'booked' ? 'Confirmed' : '');
  }
  const tableLabel = id => chosenTable(id)?.label ?? id;
  const cancellationAge = visit => serviceTime(visit) - visit.canceledAt;
  const hiddenAutoAssigned = visit => visit.status === 'booked' && state.settings.showAutoAssigned === false && visit.autoAssigned;
  const waitAddedAt = visit => Number.isFinite(visit.created) ? visit.created : visit.time;
  const waitQuotedAt = visit => waitAddedAt(visit) + (visit.quote ?? 0);
  const combineQueues = () => state.settings.showQuotedTime && state.settings.combineWait;

  function railVisit(visit, group) {
    const guest = book.guest(visit.guestId);
    const name = visitName(visit);
    const waiting = visit.status === 'waiting';
    const seated = visit.status === 'seated';
    const status = statusLabels[visit.status] || visit.status;
    const plot = isWaitPlot(visit);
    const assignment = ['booked', 'waiting', 'seated'].includes(visit.status);
    const active = state.assignment?.id === visit.id || state.recordId === visit.id;
    const created = waitAddedAt(visit);
    const quoteLeft = visit.quote != null ? waitQuotedAt(visit) - serviceTime() : null;
    const progress = effectiveStatus(visit);
    const accessibilityStatus = plot ? 'WAIT · table plotted' : progress || status;
    const duration = Math.max(0, serviceTime() - (visit.seatedAt ?? serviceTime()));
    const quoted = waiting && quoteLeft != null && state.settings.showQuotedTime;
    const displayedTime = waiting ? quoted ? waitQuotedAt(visit) : created : visit.time;
    const statusGroup = waiting ? 'waitlist' : group;
    const recentCancellation = visit.status === 'canceled' && group === 'booked';
    const rowId = recentCancellation ? `${visit.id}:recent` : visit.id;
    return `<article class="sf-visit${active ? ' is-active' : ''}" data-status="${html(visit.status)}">
      ${button('status-rail', `Status for ${name}: ${accessibilityStatus}`, { value: visit.id, key: `status-rail:${rowId}`, css: `sf-status sf-status-${recentCancellation ? 'outcome' : statusGroup}`, glyph: groupIcons[recentCancellation ? 'outcome' : progress === 'Confirmed' ? 'done' : statusGroup], labelOnly: true, expanded: statusId === visit.id && statusOrigin === `rail:${rowId}` })}
      <button type="button" class="sf-visit-record" data-sf="record" data-value="${html(visit.id)}" ${focusAttr(`record:${rowId}`)}${assignment ? ` draggable="true" data-drag-visit="${html(visit.id)}"` : ''}>
        <span class="sf-visit-name">${html(name)}${guest?.vip && state.settings.showVip !== false ? `<i>${html(guest.vip)}</i>` : ''}${visit.messages?.some(message => message.read === false) ? '<span class="sf-unread" aria-label="Unread message">●</span>' : ''}</span>
        <span class="sf-visit-time">${timeLabel(displayedTime)}${quoted ? ` <span title="Added ${timeLabel(created)} · Quoted ${visit.quote} min" class="${quoteLeft < 0 && state.date === book.today ? 'sf-overdue' : ''}">${state.date === book.today ? `${quoteLeft < 0 ? `+${-quoteLeft}` : quoteLeft}m` : `Added ${timeLabel(created)}`}</span>` : ''}${plot ? ' <b>WAIT</b>' : ''}${progress ? ` <span>${html(progress)}</span>` : ''}${seated && state.settings.showSeatDuration !== false ? ` <span>${duration}m seated</span>` : ''}${recentCancellation ? ` <span class="sf-overdue">Canceled ${cancellationAge(visit)}m ago</span>` : ''}</span>
        ${visit.note && state.settings.showVisitNotes !== false ? `<small>${html(visit.note)}</small>` : visit.tableId ? `<small>${html(chosenTable(visit.tableId)?.plan || '')}</small>` : ''}
      </button>
      <span class="sf-visit-size" aria-label="${visit.size} guests">${visit.size}</span>
      ${assignment ? button('start-assignment', `${visit.tableId ? 'Change table for' : 'Choose table for'} ${name}${visit.tableId ? ` (${tableLabel(visit.tableId)})` : ''}`, { value: visit.id, css: 'sf-visit-table', glyph: visit.tableId ? undefined : 'right', caption: visit.tableId ? tableLabel(visit.tableId) : undefined, labelOnly: true }) : `<span class="sf-visit-table sf-static">${html(tableLabel(visit.tableId) || '')}</span>`}
      ${statusMenu(visit, `rail:${rowId}`)}</article>`;
  }

  function renderRail(root, visits) {
    const matched = book.guests.filterVisits(visits, { query, sort, filter: '' });
    const alerts = state.alerts.filter(alert => !alert.read && alert.venue === state.venue && alert.date === state.date && alert.shift === state.shift).length;
    const service = book.service();
    const pickupConfigured = state.venues.find(venue => venue.id === state.venue)?.pickup;
    const visibleGroups = groups.filter(([key, , statuses]) => key !== 'pickup' || pickupConfigured || visits.some(visit => statuses.includes(visit.status)));
    const combined = combineQueues();
    root.innerHTML = `<nav class="sf-rail-tabs" aria-label="Service rail">${button('directory', 'Guests')}${button('ops', `Alerts${alerts ? ` · ${alerts}` : ''}`, { value: 'alerts' })}${button('ops', 'History', { value: 'history' })}</nav>
      <div class="sf-rail-tools">
        <div class="sf-search">${icon('search')}<input type="search" aria-label="Search reservations" placeholder="Search phone, name, or email" value="${html(query)}" ${focusAttr('sf-search')} data-control="search"></div>
        <div class="sf-rail-sort">
          <label class="sf-select-icon">${icon('sort')}<select aria-label="Sort reservations" data-control="sort" ${focusAttr('sf-sort')}>${options(sortOptions, sort)}</select></label>
          <label class="sf-select-icon sf-filter${filter ? ' is-filtered' : ''}">${icon('filter')}<select aria-label="Filter booked reservations" data-control="filter" ${focusAttr('sf-filter')}>${options(filterOptions, filter)}</select></label>
          ${filter ? button('clear-filter', 'Clear booked filter', { glyph: 'close', labelOnly: true, css: 'sf-square' }) : ''}
        </div>
      </div>
      ${book.guests.hasDraft() ? button('resume-draft', 'Resume booking draft', { css: 'sf-resume' }) : ''}
      <div class="sf-rail-scroll" data-keep-scroll="sf-rail" aria-label="Service queues">${visibleGroups.map(([key, title, statuses, add]) => {
        if (combined && key === 'waitlist') return '';
        const joint = combined && key === 'booked';
        const matches = matched.filter(visit => !hiddenAutoAssigned(visit) && (statuses.includes(visit.status) || (key === 'booked' && visit.status === 'canceled' && Number.isFinite(visit.canceledAt) && cancellationAge(visit) >= 0 && cancellationAge(visit) < 30)));
        let rows = key === 'booked' && filter ? book.guests.filterVisits(matches, { query: '', sort, filter }) : matches;
        if (joint) rows.push(...matched.filter(visit => visit.status === 'waiting'));
        if (sort === 'time' && (joint || key === 'waitlist')) {
          const queueTime = visit => visit.status === 'waiting' ? state.settings.sortWaitAdded || !state.settings.showQuotedTime ? waitAddedAt(visit) : waitQuotedAt(visit) : visit.time;
          rows.sort((a, b) => queueTime(a) - queueTime(b));
        } else if (joint) rows = book.guests.filterVisits(rows, { query: '', sort, filter: '' });
        const heading = joint ? 'Waitlist & Booked' : title;
        const isOpen = expanded.has(key) || !!query;
        const presence = [];
        if (joint || key === 'waitlist') presence.push(['Remote Waitlist', service.remoteWaitlist ? 'OPEN' : 'CLOSED']);
        if (key === 'booked') presence.push(['Bookings', service.closed ? 'CLOSED' : service.online ? 'ONLINE' : 'OFFLINE']);
        const [action, value = ''] = add ? add.split(':') : ['', ''];
        return `<section class="sf-queue" aria-label="${heading}"><div class="sf-queue-head${joint ? ' sf-combined-queue' : ''}">
          <button type="button" data-sf="queue" data-value="${key}" ${focusAttr(`queue:${key}`)} aria-expanded="${isOpen}"${query ? ' disabled' : ''}>${icon(isOpen ? 'down' : 'right')}<strong>${heading}</strong><span aria-label="${rows.length} parties">${icon('table')}${rows.length}</span><span aria-label="${sumSize(rows)} covers">${icon('person')}${sumSize(rows)}</span></button>
          ${joint ? button('waitlist', 'Add waitlist', { key: 'add:waitlist', labelOnly: true, glyph: 'wait', css: 'sf-square' }) : ''}
          ${add ? button(action, `Add ${title === 'Booked' ? 'reservation' : title.toLowerCase()}`, { key: `add:${key}`, value, labelOnly: true, glyph: 'plus', css: 'sf-square' }) : '<span class="sf-queue-spacer"></span>'}
        </div>${presence.map(([label, state]) => `<div class="sf-queue-presence"><span class="${['OPEN', 'ONLINE'].includes(state) ? 'on' : ''}"></span>${label} <strong>${state}</strong></div>`).join('')}
        ${isOpen ? rows.map(visit => railVisit(visit, key)).join('') || `<div class="sf-queue-empty">${query || (key === 'booked' && filter) ? 'No matches' : 'No parties'}</div>` : ''}</section>`;
      }).join('')}</div>
      <nav class="sf-queue-dock" aria-label="Jump to queue">${visibleGroups.filter(([key, , statuses]) => !(combined && key === 'waitlist') && (['notify', 'waitlist', 'booked', 'outcome'].includes(key) || visits.some(visit => statuses.includes(visit.status)))).map(([key, title]) => button('jump', combined && key === 'booked' ? 'Waitlist & Booked' : title, { value: key, glyph: groupIcons[key], css: `sf-dock-item sf-status-${key}`, caption: key === 'outcome' ? 'XCL' : combined && key === 'booked' ? 'Book' : undefined, pressed: expanded.has(key) })).join('')}</nav>`;
  }

  function tableInfo(table, visits, blocks) {
    const now = serviceTime();
    const relevant = visits.filter(visit => isActive(visit) && coversTable(visit, table.id) && (state.view === 'timeline' || !hiddenAutoAssigned(visit)));
    const seated = relevant.find(visit => visit.status === 'seated');
    const waiting = relevant.find(isWaitPlot);
    const current = relevant.find(visit => visit.status === 'booked' && visit.time <= now && now < visit.time + book.turnMinutes(visit.size));
    const next = relevant.filter(visit => visit.status === 'booked' && visit.time >= now).sort((a, b) => a.time - b.time)[0];
    const block = blocks.filter(block => block.tableId === table.id && block.end > now).sort((a, b) => a.start - b.start)[0];
    if (seated) return { label: 'SEATED', tone: 'seated', visit: seated };
    if (waiting) return { label: 'WAIT', tone: 'waiting', visit: waiting };
    if (block && block.start <= now) return { label: 'BLOCKED', tone: 'blocked', block };
    if (current || next) return { label: 'BOOKED', tone: 'booked', visit: current || next, block };
    return { label: 'Available', tone: 'available', block };
  }

  function presentation(table, visits, blocks) {
    const { tone, label, visit } = tableInfo(table, visits, blocks);
    const serverName = showSections ? book.tableServer(table.id) : '';
    const candidate = (state.assignment || (dialog?.type === 'walk-table' ? dialog : null))?.tableId === table.id;
    const selected = candidate || tableTarget === table.id || sectionDraft?.tables.has(table.id) || timelineTarget?.id === table.id;
    const range = table.min === table.capacity ? `${table.capacity}` : `${table.min}–${table.capacity}`;
    const readable = `Table ${tableLabel(table.id)}, ${range} ${table.capacity === 1 ? 'seat' : 'seats'}, ${label}${visit ? `, ${visitName(visit)}` : ''}`;
    const shape = ['round', 'square', 'long', 'diamond'].includes(table.shape) ? table.shape : 'square';
    const capacity = `<span class="sf-capacity" aria-hidden="true">${'●'.repeat(Math.min(8, table.min))}${'○'.repeat(Math.min(8, table.capacity - table.min))}</span>`;
    const stool = table.capacity === 1 ? ' sf-stool' : '';
    const dimensions = `${Number.isFinite(table.width) ? `;--sf-custom-w:${table.width}px` : ''}${Number.isFinite(table.height) ? `;--sf-custom-h:${table.height}px` : ''};--sf-rotation:${Number(table.rotation || 0)}deg`;
    return `<button type="button" class="sf-table-object sf-shape-${shape}${stool} sf-table-${tone}${selected ? ' is-selected' : ''}${candidate ? ' is-candidate' : ''}" data-sf="table" data-drop-table="${html(table.id)}" data-value="${html(table.id)}" ${focusAttr(`table:${table.id}`)} aria-label="${html(readable)}" aria-pressed="${!!selected}" style="--sf-x:${Number(table.x)}%;--sf-y:${Number(table.y)}%${dimensions}">
        <span class="sf-table-top"><strong>${html(tableLabel(table.id))}</strong>${tone === 'available' ? capacity : `<small>${label}${visit && tone !== 'waiting' && showTurnTimes ? ` · ${timeLabel(visit.seatedAt ?? visit.time).replace(/ [AP]M$/, '')}` : ''}</small>`}${tone !== 'available' && !showTurnTimes ? capacity : ''}</span>
        ${serverName ? `<span class="sf-table-server" aria-label="Server ${html(serverName)}">${html(serverName.split(/\s+/).map(part => part[0]).join('').slice(0, 3))}</span>` : ''}
      </button>`;
  }

  function renderFloor(tables, visits, blocks) {
    const plans = book.planNames();
    const plan = plans.includes(state.plan) ? state.plan : plans[0];
    const currentTables = tables.filter(table => table.plan === plan);
    return `<div class="sf-map-tools"><div class="sf-map-modes">${button('turn-times', 'View Turn Times', { glyph: 'wait', pressed: showTurnTimes, labelOnly: true, css: 'sf-square' })}${button('sections', 'Server Sections', { glyph: 'person', pressed: showSections })}${button('walk-in', 'Walk-In', { glyph: 'plus' })}</div>
      <nav class="sf-segment sf-plan-switch" aria-label="Floor plans">${plans.map(name => button('plan', name, { value: name, pressed: plan === name })).join('')}</nav>
      <div class="sf-options-wrap">${button('display-menu', 'Floor options', { value: 'floor', glyph: 'more', labelOnly: true, css: 'sf-square', expanded: displayMenu === 'floor' })}
      ${displayMenu === 'floor' ? `<div class="sf-display-menu">${button('auto-assigned', state.settings.showAutoAssigned !== false ? 'Hide auto-assigned reservations' : 'Show auto-assigned reservations', { pressed: state.settings.showAutoAssigned !== false })}${button('ops', 'Service settings', { value: 'service' })}</div>` : ''}</div></div>
      ${showSections ? sectionControls(currentTables, visits) : ''}
      <div class="sf-floor-viewport${state.assignment || dialog?.type === 'walk-table' ? ' is-assigning' : ''}" data-keep-scroll="sf-floor">
        <div class="sf-floor-map" aria-label="${html(plan || 'Floor Plan')} map">
          <div class="sf-floor-architecture" aria-hidden="true">${plan === 'Terrace' ? '<span class="sf-wall sf-terrace-edge"></span>' : '<span class="sf-wall sf-bar-edge"></span><span class="sf-wall sf-entry-edge"></span>'}</div>
          ${currentTables.map(table => presentation(table, visits, blocks)).join('') || '<p class="sf-main-empty">No tables on this floor plan.</p>'}
        </div>
      </div>`;
  }

  function sectionControls(tables, visits) {
    const servers = [...new Set([...state.staff, ...tables.map(table => book.tableServer(table.id)).filter(Boolean)])];
    const activeServer = servers.includes(server) ? server : servers[0];
    const detail = new Map(servers.map(name => [name, { active: [], future: [], done: [] }]));
    const now = serviceTime();
    for (const visit of visits) {
      if (!visit.tableId || !tables.some(table => table.id === visit.tableId)) continue;
      const row = detail.get(book.tableServer(visit.tableId));
      if (!row) continue;
      if (visit.status === 'completed') row.done.push(visit);
      else if (visit.status === 'seated' || isWaitPlot(visit)) row.active.push(visit);
      else if (visit.status === 'booked' && visit.time >= now) row.future.push(visit);
    }
    const displayCount = items => sectionMetric === 'covers' ? sumSize(items) : new Set(items.map(visit => visit.tableId)).size;
    return `<section class="sf-section-tools" aria-label="Server section assignments"><div class="sf-section-summary" data-keep-scroll="sf-servers">${servers.map(name => {
      const counts = detail.get(name);
      return `<span class="${name === activeServer ? 'is-server-active' : ''}"><strong>${html(name)}</strong> ${displayCount(counts.active)} / ${displayCount(counts.future)} / ${displayCount(counts.done)}</span>`;
    }).join('')}<span>${tables.filter(table => !book.tableServer(table.id)).length} unassigned tables</span></div>
      <div class="sf-section-commands"><span class="sf-section-counts">Active / Future / Done</span>
      <label><select aria-label="Section totals" data-control="metric" ${focusAttr('sf-section-metric')}>${options([['covers', 'View Covers'], ['tables', 'View Tables']], sectionMetric)}</select></label>
      <label><select aria-label="Server" data-control="server" ${focusAttr('sf-section-server')} ${sectionDraft ? ' disabled' : ''}>${options(servers.map(name => [name, name]), activeServer)}</select></label>
      ${sectionDraft ? `<span>${sectionDraft.tables.size} selected</span>${button('save-section', sectionDraft.server ? 'Assign selected' : 'Unassign selected', { value: sectionDraft.server, css: 'sf-primary', disabled: !sectionDraft.tables.size })}${button('cancel-section', 'Cancel')}` : `${button('add-server', 'Add Server', { glyph: 'plus' })}${button('edit-section', 'Assign tables', { value: activeServer })}${button('edit-section', 'Unassign tables')}`}</div></section>`;
  }

  function assignmentStrip() {
    const assignment = state.assignment;
    const walk = dialog?.type === 'walk-table' ? dialog : null;
    if (!assignment && !walk) return '';
    const visit = assignment && book.visit(assignment.id);
    const table = chosenTable(assignment ? assignment.tableId : walk.tableId);
    const tableId = table?.id;
    return `<section class="sf-assignment" aria-label="Table assignment">
      <span><strong>${html(visit ? visitName(visit) : 'Walk-in')}</strong> · ${visit ? visit.size : walk.size} guests${table ? ` · ${table.isCombination ? 'Combination' : 'Table'} ${html(table.label)}` : ''}</span>
      <span class="sf-assignment-message" role="${problem ? 'alert' : 'status'}">${html(problem || (tableId ? 'Confirm this table' : 'Choose a table'))}</span>
      ${button('cancel-assignment', 'Cancel')}${button('save-assignment', walk ? 'Seat Walk-In' : 'Done', { css: 'sf-primary', disabled: !tableId || !!problem })}</section>`;
  }

  const matchesTimelineParty = table => !party || (party === 7 ? table.capacity >= 7 : table.min <= party && table.capacity >= party);

  function orderedTimelineTables(tables) {
    const matching = party ? tables.filter(matchesTimelineParty) : tables;
    const key = table => groupBy === 'plan' ? table.plan : groupBy === 'section' ? table.section : groupBy === 'size' ? `${table.capacity} seats` : '';
    const sorted = matching.slice().sort((a, b) => key(a).localeCompare(key(b), undefined, { numeric: true }) || a.id.localeCompare(b.id, undefined, { numeric: true }));
    const result = new Map();
    for (const table of sorted) {
      const group = key(table);
      if (!result.has(group)) result.set(group, []);
      result.get(group).push(table);
    }
    return result;
  }

  function timelineEvents(table, visits, blocks, start, end) {
    const columnStyle = (from, to) => `--sf-from:${Math.max(0, (from - start) / 15)};--sf-span:${Math.max(0, (Math.min(end, to) - Math.max(start, from)) / 15)}`;
    const turns = visits.filter(visit => isActive(visit) && coversTable(visit, table.id)).map(visit => {
      const time = visit.seatedAt ?? visit.plottedAt ?? visit.time;
      return { time, end: time + (visit.duration ?? book.turnMinutes(visit.size)), visit };
    });
    const items = [...turns, ...blocks.filter(block => block.tableId === table.id).map(block => ({ time: block.start, end: block.end, block }))];
    return items.filter(item => item.time < end && item.end > start).map(item => {
      const visit = item.visit;
      const tone = visit ? visit.status : 'blocked';
      const name = visit ? visitName(visit) : item.block.note || 'Block';
      const label = visit ? `${name}, ${visit.size} guests, ${statusLabels[visit.status]}, ${timeLabel(item.time)}` : `Table ${tableLabel(table.id)} block, ${timeLabel(item.time)} to ${timeLabel(item.end)}: ${name}`;
      const key = visit ? (visit.tableId === table.id ? `event:${visit.id}` : `event:${visit.id}:${table.id}`) : `event:${item.block.id}`;
      return `<button type="button" class="sf-timeline-event sf-event-${tone}${visit && visit.id === revealedVisit ? ' is-revealed' : ''}" data-sf="${visit ? 'timeline-visit' : 'timeline-block'}" data-value="${html(visit?.id || item.block.id)}" ${focusAttr(key)} aria-label="${html(label)}" style="${columnStyle(item.time, item.end)}"><strong>${html(name)}</strong><small>${timeLabel(item.time)} · ${visit ? `${visit.size}${isWaitPlot(visit) ? ' · WAIT' : ''}` : 'Blocked'}</small></button>`;
    }).join('');
  }

  function venueCombinations() {
    return book.planNames().flatMap(plan => book.floorCombinations(plan)).map(combo => chosenTable(combo.id));
  }

  function timelineRow(table, visits, blocks, start, end, slots) {
    const combo = table.isCombination;
    const { label: name } = table;
    let lastMode = '';
    return `<div class="sf-timeline-row">
      <div class="sf-grid-key hid-data-pinned-column">${button('table', name, { value: table.id, key: `grid-table:${table.id}`, css: 'sf-grid-table' })}<span>${table.min === table.capacity ? table.capacity : `${table.min}–${table.capacity}`}</span></div>
      <div class="sf-grid-track" data-drop-table="${html(table.id)}">${Array.from({ length: slots }, (_, index) => {
        const time = start + index * 15;
        const key = `${table.id}:${time}`;
        const selected = timelineTarget?.id === table.id && timelineTarget.at === time;
        const focused = timelineCursor?.id === table.id && timelineCursor.at === time;
        const now = state.date === book.today && time <= book.now && book.now < time + 15;
        const mode = combo ? '' : book.inventoryAt(table.id, time);
        const marker = mode !== lastMode;
        lastMode = mode;
        const conflict = combo && book.availability({ tableId: table.id, time, size: slotPartySize(table), duration: 15 });
        const inventory = combo ? conflict ? 'Reserved' : 'All tables free' : inventoryLabels[mode];
        const label = `${combo ? 'Combination' : 'Table'} ${name} at ${timeLabel(time)}, ${inventory}`;
        return `<button type="button" class="sf-grid-slot${combo ? ' sf-combo-cell' : ` sf-inventory-${mode}`}${conflict ? ' is-reserved' : ''}${selected ? ' is-selected' : ''}${now ? ' is-now' : ''}" data-sf="slot" data-value="${html(table.id)}" data-time="${time}" ${focusAttr(`slot:${key}`)} tabindex="${focused ? '0' : '-1'}" aria-label="${html(label)}" title="${html(conflict || label)}" aria-pressed="${selected}">${conflict ? icon('cross') : marker && mode && mode !== 'online' ? icon(mode === 'house' ? 'house' : 'walk') : ''}</button>`;
      }).join('')}${timelineEvents(table, visits, blocks, start, end)}</div></div>`;
  }

  const slotPartySize = table => Math.max(table.min, Math.min(party || (table.isCombination ? table.min : table.capacity), table.capacity));

  function renderTimeline(tables, visits, blocks) {
    if (state.layout === 'list') return renderTimelineList(tables, visits);
    const start = book.startTime(state.shift);
    const end = book.endTime(state.shift);
    const hours = Math.ceil((end - start) / 15);
    const tableGroups = orderedTimelineTables(tables);
    const comboRows = combinations ? venueCombinations().filter(matchesTimelineParty) : [];
    const orderedTables = [...Array.from(tableGroups.values()).flat(), ...comboRows];
    if (!orderedTables.some(table => table.id === timelineCursor?.id)) timelineCursor = orderedTables[0] ? { id: orderedTables[0].id, at: start } : null;
    return `<div class="sf-timeline-scroll hid-data-scroll" data-keep-scroll="sf-timeline"><div class="sf-timeline-grid${birdseye ? ' sf-birdseye' : ''}" style="--sf-slots:${hours}" aria-label="Table timeline, 15 minute slots">
      <div class="sf-time-header hid-data-sticky-header"><div class="sf-grid-key hid-data-pinned-column">${icon('table')}${icon('person')}</div><div class="sf-time-scale">${Array.from({ length: hours }, (_, index) => index % 4 ? '<span></span>' : `<span>${timeLabel(start + index * 15)}</span>`).join('')}</div></div>
      ${Array.from(tableGroups, ([group, rows]) => `${group ? `<h3 class="sf-grid-group">${html(group)}</h3>` : ''}${rows.map(table => timelineRow(table, visits, blocks, start, end, hours)).join('')}`).join('') || '<p class="sf-main-empty">No tables match that party size.</p>'}
      ${combinations ? `<h3 class="sf-grid-group">${comboRows.length ? 'Table combinations' : 'No table combinations for this party size'}</h3>${comboRows.map(table => timelineRow(table, visits, blocks, start, end, hours)).join('')}` : ''}</div></div>
      <div class="sf-inventory-legend" aria-label="Inventory types"><span>Online</span><span>${icon('house')} In-house</span><span>${icon('walk')} Walk-in only</span></div>`;
  }

  function renderTimelineList(tables, visits) {
    const grouped = orderedTimelineTables(tables);
    for (const combo of venueCombinations()) {
      const group = groupBy === 'plan' ? combo.plan : groupBy === 'section' ? 'Table combinations' : groupBy === 'size' ? `${combo.capacity} seats` : '';
      if (!grouped.has(group)) grouped.set(group, []);
      grouped.get(group).push(combo);
    }
    const visible = new Set(Array.from(grouped.values()).flat().map(table => table.id));
    const matchesParty = visit => !party || (party === 7 ? visit.size >= 7 : party === visit.size);
    const matches = visits.filter(visit => ['waiting', 'booked', 'seated', 'completed', 'canceled', 'no-show', 'released'].includes(visit.status) && matchesParty(visit) && (!visit.tableId || visible.has(visit.tableId))).sort((a, b) => a.time - b.time);
    const sections = new Map();
    for (const visit of matches) {
      const group = Array.from(grouped).find(([, tables]) => tables.some(table => table.id === visit.tableId))?.[0] ?? (groupBy === 'none' ? '' : 'Unassigned');
      if (!sections.has(group)) sections.set(group, []);
      sections.get(group).push(visit);
    }
    const ordering = [...grouped.keys(), 'Unassigned'].filter((key, index, list) => list.indexOf(key) === index && sections.has(key));
    return `<div class="sf-timeline-scroll sf-timeline-list hid-data-scroll" data-keep-scroll="sf-timeline-list"><table class="hid-data-table" aria-label="Timeline reservation list"><thead class="hid-data-sticky-header"><tr><th>Time</th><th>Guest</th><th>Party</th><th>Table</th><th>Status</th></tr></thead>
      ${ordering.map(key => `<tbody>${key ? `<tr><th class="sf-list-group" colspan="5">${html(key)}</th></tr>` : ''}${sections.get(key).map(visit => `<tr>
        <td>${timeLabel(visit.time)}</td><td>${button('record', visitName(visit), { value: visit.id, key: `list-event:${visit.id}`, css: `sf-list-name hid-data-cell-action${visit.id === revealedVisit ? ' is-revealed' : ''}` })}</td><td>${visit.size}</td><td>${visit.tableId ? button('table', tableLabel(visit.tableId), { value: visit.tableId, key: `list-table:${visit.id}` }) : '—'}</td><td>${isWaitPlot(visit) ? 'WAIT · plotted' : html(statusLabels[visit.status])}</td></tr>`).join('')}</tbody>`).join('') || '<tbody><tr><td colspan="5">No parties match this view.</td></tr></tbody>'}</table></div>`;
  }

  function detailBar(visits, blocks) {
    if (state.assignment || dialog?.type === 'walk-table') return '';
    const table = chosenTable(timelineTarget?.id ?? tableTarget);
    if (!table) return '';
    const { visit, block, label } = tableInfo(table, visits, blocks);
    if (timelineTarget) {
      const { at } = timelineTarget;
      const slotBlock = blocks.find(block => block.tableId === table.id && block.start <= at && at < block.end);
      const mode = table.isCombination ? null : book.inventoryAt(table.id, at);
      const range = `${timeLabel(at)} · ${table.min}–${table.capacity} guests · ${mode ? inventoryLabels[mode] : `Tables ${table.tableIds.map(id => html(tableLabel(id))).join(' + ')}`}`;
      const reason = book.availability({ tableId: table.id, date: state.date, shift: state.shift, time: at, size: slotPartySize(table) });
      return `<div class="sf-table-details" aria-label="Selected timeline slot"><div><strong>${table.isCombination ? 'Combination' : 'Table'} ${html(tableLabel(table.id))}</strong><small>${range}${slotBlock ? ` · ${html(slotBlock.note || 'Blocked')}` : reason ? ` · ${html(reason)}` : ''}</small></div>
        ${slotBlock ? button('edit-block', 'Edit Block', { value: slotBlock.id }) : button('reserve-slot', 'Reserve', { css: 'sf-primary', glyph: 'plus', disabled: !!reason || book.service().closed })}
        ${mode ? `${slotBlock ? '' : button('block', 'Block', { value: table.id, glyph: 'cross' })}${button('edit-inventory', 'Edit Inventory', { value: table.id, glyph: 'pencil' })}` : ''}
        ${button('clear-table', 'Clear selection', { glyph: 'close', labelOnly: true, css: 'sf-square' })}</div>`;
    }
    const blockLabel = block ? `${timeLabel(block.start)}–${timeLabel(block.end)}${block.note ? ` · ${html(block.note)}` : ''}` : '';
    const detail = visit ? `${html(visitName(visit))} · ${visit.size} guests · ${timeLabel(visit.time)}` : blockLabel || html(table.plan);
    return `<div class="sf-table-details" aria-label="Selected table"><div><strong>Table ${html(tableLabel(table.id))} · ${label}</strong><small>${table.capacity} seats · ${detail}</small></div>
      ${visit ? `${button('status-table', 'Status', { value: visit.id, glyph: visit.status === 'seated' ? 'seat' : 'book', expanded: statusId === visit.id && statusOrigin === 'table' })}${button('record', 'Guest record', { value: visit.id, key: `table-record:${visit.id}` })}` : ''}
      ${table.isCombination ? '' : block ? `${button('edit-block', 'Edit Block', { value: block.id })}${button('release-block', 'Release Block', { value: block.id })}` : button('block', 'Block Table', { value: table.id })}
      ${button('clear-table', 'Clear selection', { glyph: 'close', labelOnly: true, css: 'sf-square' })}
      ${visit ? statusMenu(visit, 'table') : ''}</div>`;
  }

  function renderCovers(visits, tables) {
    const counted = visits.filter(visit => ['booked', 'seated', 'completed'].includes(visit.status));
    const start = book.startTime(state.shift);
    const count = Math.ceil((book.endTime(state.shift) - start) / 15);
    const capacity = tables.reduce((total, table) => total + table.capacity, 0);
    const buckets = Array.from({ length: count }, () => ({ covers: 0, parties: coversOpen ? Array(7).fill(0) : null }));
    for (const visit of counted) {
      const bucket = buckets[Math.floor((visit.time - start) / 15)];
      if (bucket) {
        bucket.covers += visit.size;
        if (bucket.parties) bucket.parties[Math.min(7, visit.size) - 1]++;
      }
    }
    return `<footer class="sf-covers" aria-label="Shift covers and turns">
      ${coversOpen ? `<div class="sf-cover-summary"><span><b>${sumSize(counted.filter(visit => visit.status === 'booked'))}</b> Booked covers</span><span><b>${sumSize(counted.filter(visit => visit.status === 'seated'))}</b> Seated covers</span><span><b>${sumSize(counted.filter(visit => visit.status === 'completed'))}</b> Finished covers</span><span><b>${counted.filter(visit => visit.status === 'completed' && visit.tableId).length}</b> Completed turns</span></div>` : ''}
      ${coversOpen ? `<div class="sf-cover-detail hid-data-scroll" data-keep-scroll="sf-covers-detail" tabindex="0"><table class="hid-data-table" aria-label="Party sizes by 15-minute interval"><thead class="hid-data-sticky-header"><tr><th scope="col">Time</th>${[1, 2, 3, 4, 5, 6, '7+'].map(size => `<th scope="col">${size} ${size === 1 ? 'guest' : 'guests'}</th>`).join('')}<th scope="col">Covers</th></tr></thead><tbody>${buckets.map(({ covers, parties }, index) => `<tr><th scope="row">${timeLabel(start + index * 15)}</th>${parties.map(count => `<td>${count || '—'}</td>`).join('')}<td>${covers}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="sf-cover-strip">${button('covers', `${sumSize(counted)} Covers`, { glyph: coversOpen ? 'down' : 'right', expanded: coversOpen })}
      <div class="sf-cover-scale" data-keep-scroll="sf-covers" aria-label="Arrivals by 15 minute slot" tabindex="0">${buckets.map(({ covers }, index) => {
        const time = start + index * 15;
        const now = state.date === book.today && time <= book.now && book.now < time + 15;
        return `<span class="${now ? 'is-now' : ''}" title="${covers} covers arriving at ${timeLabel(time)}; ${capacity} physical seats"><b>${covers}</b><small>${timeLabel(time).replace(/ [AP]M$/, '')}</small></span>`;
      }).join('')}</div></div></footer>`;
  }

  function waitlistGuestFields() {
    const selected = book.guest(dialog.guestId);
    return `<fieldset class="sf-wait-guest"><legend>Guest</legend>
      ${selected && !dialog.creatingGuest ? `<p class="sf-selected-guest">Selected: <strong>${html(selected.name)}</strong> · ${html(selected.phone)}</p>` : ''}
      <label>Phone number <input type="tel" name="phoneQuery" autocomplete="off" placeholder="Search by phone number" value="${html(dialog.phoneQuery)}" ${focusAttr('sf-field-phone')} data-control="wait-phone"${dialog.creatingGuest ? ' required readonly' : ''}></label>
      ${dialog.creatingGuest
        ? `<label>Guest name <input name="name" required value="${html(dialog.name || '')}" ${focusAttr('sf-field-name')}></label>${button('cancel-wait-guest', 'Back to search')}`
        : `<div class="sf-wait-results" data-sf-wait-results aria-label="Guest matches">${waitlistGuestResults()}</div>`}
    </fieldset>`;
  }

  function phoneDigits(phone) {
    const digits = phone.replace(/\D/g, '');
    return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  }

  function validWaitPhone(phone) {
    return /^\+?[\d\s().-]+$/.test(phone.trim()) && /^\d{7,15}$/.test(phoneDigits(phone));
  }

  function waitlistGuestResults() {
    const term = phoneDigits(dialog.phoneQuery);
    if (term.length < 3) return '<p role="status">Enter at least three digits to find a guest.</p>';
    const matches = state.guests.filter(guest => guest.phone && phoneDigits(guest.phone).includes(term));
    if (!matches.length) {
      return `<p role="status">${validWaitPhone(dialog.phoneQuery) ? 'No guest found with this number.' : 'No matches. Enter the full phone number to create a guest.'}</p>${validWaitPhone(dialog.phoneQuery) ? button('create-wait-guest', 'Create New Guest', { glyph: 'plus' }) : ''}`;
    }
    return `<p class="sf-match-count" role="status">${matches.length} ${matches.length === 1 ? 'match' : 'matches'}${matches.length > 6 ? ' · enter more digits to narrow results' : ''}</p>${matches.slice(0, 6).map(guest => button('select-wait-guest', `${guest.name} · ${guest.phone}`, { value: guest.id, pressed: guest.id === dialog.guestId })).join('')}`;
  }

  function selectWaitlistGuest(id) {
    dialog.guestId = id;
    dialog.creatingGuest = false;
    problem = '';
    book.render(`select-wait-guest:${id}`);
  }

  function dialogControls() {
    if (!dialog || dialog.type === 'walk-table') return '';
    if (dialog.type === 'server') return floorForm('Add Server', `<label>Server name <input name="name" required maxlength="60" autocomplete="off" value="${html(dialog.name || '')}" ${focusAttr('sf-server-name')}></label>`, 'Add Server');
    const type = dialog.type;
    const interval = type === 'block' || type === 'inventory';
    const inventory = type === 'inventory';
    const walk = type === 'walk';
    const title = inventory ? `Single Day Inventory · Table ${tableLabel(dialog.tableId)}` : interval ? `${dialog.id ? 'Edit Block' : 'Block Table'} ${tableLabel(dialog.tableId)}` : walk ? 'Seat Walk-In' : 'Add to Waitlist';
    const fields = interval ? `<div class="sf-dialog-pair"><label>Starts <input name="start" type="time" required value="${minutesInput(dialog.start)}" ${focusAttr('sf-field-start')}></label><label>Ends <input name="end" type="time" required value="${minutesInput(dialog.end)}" ${focusAttr('sf-field-end')}></label></div>
      ${button('whole-shift', 'Entire shift')}${inventory ? `<label>Inventory <select name="mode">${options(Object.entries(inventoryLabels), dialog.mode)}</select></label><small>Only table ${html(tableLabel(dialog.tableId))} on ${book.dateLabel(state.date)} · ${state.shift} changes.</small>` : `<label>Description <textarea name="note" rows="2">${html(dialog.note || '')}</textarea></label>`}` : `<div class="sf-dialog-pair"><label>Party size <select name="size" ${focusAttr('sf-field-size')}>${options(Array.from({ length: 12 }, (_, index) => [index + 1, `${index + 1} ${index ? 'guests' : 'guest'}`]), dialog.size)}</select></label>${walk ? `<label>Service time <output>${timeLabel(dialog.time)}</output></label>` : `<label>Quoted wait <select name="quote">${options(quoteOptions(), dialog.quote)}</select></label>`}</div>
      ${walk ? '' : waitlistGuestFields()}
      <label>${walk ? 'Visit note' : 'Description'} <textarea name="note" rows="2"${walk ? '' : ' placeholder="Blue jacket near the bar"'}>${html(dialog.note || '')}</textarea></label>`;
    const remove = dialog.id && interval ? button(inventory ? 'remove-inventory' : 'release-block', inventory ? 'Restore default' : 'Release Block', { value: dialog.id }) : '<span></span>';
    const submit = inventory ? 'Save Inventory' : interval ? dialog.id ? 'Save Block' : 'Create Block' : walk ? 'Choose Table' : 'Add to Waitlist';
    return floorForm(title, fields, submit, remove);
  }

  function floorForm(title, fields, submit, secondary = '<span></span>') {
    return `<div class="sf-form-layer"><form class="sf-form" data-sf-form="${dialog.type}" role="dialog" aria-modal="true" aria-labelledby="sf-form-title">
      <header><h2 id="sf-form-title">${html(title)}</h2>${button('close-dialog', 'Close', { glyph: 'close', labelOnly: true, css: 'sf-square' })}</header><div class="sf-form-fields">${fields}${problem ? `<p class="sf-error" role="alert">${html(problem)}</p>` : ''}</div>
      <footer>${secondary}<button type="submit" class="sf-primary" ${focusAttr('sf-submit')}>${submit}</button></footer></form></div>`;
  }

  function quoteOptions() {
    const interval = Math.max(5, Number(state.settings.waitInterval) || 5);
    return Array.from({ length: Math.floor(120 / interval) + 1 }, (_, index) => [index * interval, `${index * interval} min`]);
  }

  function renderMain(root, visits) {
    const tables = venueTables();
    const blocks = state.blocks.filter(block => book.serviceKey(block.venue, block.date, block.shift) === stamp());
    root.innerHTML = `${assignmentStrip()}${book.service().closed ? '<div class="sf-service-closed">This service is closed to new bookings.</div>' : ''}${state.view === 'floor' ? renderFloor(tables, visits, blocks) : renderTimeline(tables, visits, blocks)}${detailBar(visits, blocks)}${renderCovers(visits, tables)}${dialogControls()}`;
  }

  function render() {
    resetOnScope();
    const controls = at('service-controls');
    const actions = at('action-controls');
    const view = at('view-controls');
    const rail = at('service-rail');
    const main = at('service-main');
    renderControls(controls, actions, view);
    const visits = book.serviceVisits();
    renderRail(rail, visits);
    renderMain(main, visits);
    for (const root of [controls, actions, view, rail, main]) wire(root);
  }

  function switchScope(changes, focusKey) {
    datePicker = false;
    const error = book.setScope(changes);
    if (error) return book.announce(error);
    book.render(focusKey);
  }

  function passTime(delta, key) {
    const day = new Date(`${state.date}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + delta);
    switchScope({ date: day.toISOString().slice(0, 10) }, key);
  }

  function dismissDetails() {
    tableTarget = null;
    timelineTarget = null;
    statusId = null;
  }

  function willUseMain() {
    state.pane = 'main';
  }

  function openAssignment(id, { preserveProfile = false } = {}) {
    const visit = book.visit(id);
    if (!visit || !book.serviceVisits().includes(visit) || !['waiting', 'booked', 'seated'].includes(visit.status)) return;
    if (!preserveProfile) book.guests.closeRecord();
    dismissDetails();
    sectionDraft = null;
    dialog = null;
    problem = '';
    state.assignment = { id, tableId: null };
    const previous = chosenTable(visit.tableId);
    if (previous) state.plan = previous.plan;
    willUseMain();
    if (state.view === 'timeline' && state.layout === 'list') state.layout = 'grid';
    book.render('cancel-assignment');
  }

  function openWaitlist() {
    book.guests.closeRecord();
    state.assignment = null;
    sectionDraft = null;
    const options = quoteOptions();
    dialog = { type: 'wait', size: 2, quote: options.find(([quote]) => quote >= 15)?.[0] ?? options[0][0], guestId: '', phoneQuery: '', creatingGuest: false };
    problem = '';
    willUseMain();
    book.render('sf-field-phone');
  }

  function openWalkIn() {
    book.guests.closeRecord();
    state.assignment = null;
    sectionDraft = null;
    dialog = { type: 'walk', size: 2, time: serviceTime() };
    problem = '';
    willUseMain();
    book.render('sf-field-size');
  }

  function clearAssignment() {
    const id = state.assignment?.id;
    const wasWalk = dialog?.type === 'walk-table';
    state.assignment = null;
    if (wasWalk) dialog = { ...dialog, type: 'walk' };
    if (id) state.pane = 'rail';
    problem = '';
    book.render(id ? `start-assignment:${id}` : 'sf-field-size');
  }

  function selectionProblem(tableId) {
    const id = state.assignment?.id;
    const visit = id && book.visit(id);
    const walk = dialog?.type === 'walk-table' ? dialog : null;
    if (!visit && !walk) return '';
    const time = visit?.status === 'booked' ? visit.time : walk?.time ?? serviceTime();
    return book.availability({ tableId, date: state.date, shift: state.shift, time, size: visit?.size ?? walk.size, exceptId: id, source: visit?.status === 'booked' ? visit.source : 'walk-in', duration: visit?.duration });
  }

  function chooseTable(id, focusKey) {
    if (sectionDraft) {
      if (sectionDraft.tables.has(id)) sectionDraft.tables.delete(id);
      else sectionDraft.tables.add(id);
    } else if (state.assignment || dialog?.type === 'walk-table') {
      problem = selectionProblem(id);
      if (state.assignment) state.assignment.tableId = id;
      else dialog.tableId = id;
    } else {
      tableTarget = tableTarget === id && !timelineTarget ? null : id;
      timelineTarget = statusId = null;
    }
    book.render(focusKey);
  }

  function saveAssignment() {
    const pick = state.assignment || dialog;
    const { id, tableId, type } = pick;
    const table = chosenTable(tableId);
    problem = selectionProblem(tableId);
    if (problem) return book.render(`table:${tableId}`);
    if (type === 'walk-table') {
      const result = book.saveVisit({ venue: state.venue, date: state.date, shift: state.shift, time: pick.time, size: pick.size, tableId, guestId: null, source: 'walk-in', status: 'seated', seatedAt: pick.time, note: pick.note });
      if (result.error) {
        problem = result.error;
        return book.render('save-assignment');
      }
      dialog = null;
      expanded.add('seated');
      book.announce(`Walk-in · ${pick.size} guests seated at ${table.isCombination ? 'combination' : 'table'} ${table.label}.`);
    } else {
      problem = book.assign(id, tableId);
      if (problem) return book.render(`table:${tableId}`);
      const visit = book.visit(id);
      state.assignment = null;
      if (visit.status === 'waiting') expanded.add(combineQueues() ? 'booked' : 'waitlist');
      book.announce(`${visitName(visit)} ${visit.status === 'waiting' ? 'plotted, not seated,' : 'assigned'} at ${table.isCombination ? 'combination' : 'table'} ${table.label}.`);
    }
    tableTarget = tableId;
    if (table) state.plan = table.plan;
    timelineTarget = null;
    book.render(state.view === 'floor' ? `table:${tableId}` : `grid-table:${tableId}`);
  }

  function changeStatus(id, next) {
    const visit = book.visit(id);
    const name = visitName(visit);
    const error = book.transitionVisit(id, next);
    if (error) return book.announce(error);
    const target = statusOrigin;
    statusId = null;
    if (next === 'seated') expanded.add('seated');
    if (next === 'completed') expanded.add('done');
    if (next === 'released') expanded.add('outcome');
    book.announce(`${name} · ${statusLabels[next]}${next === 'seated' && visit.tableId ? ` at table ${tableLabel(visit.tableId)}` : ''}.`);
    const tableId = tableTarget ?? visit.tableId;
    book.render(target === 'table' && tableId ? (state.view === 'floor' ? `table:${tableId}` : `grid-table:${tableId}`) : `status-rail:${id}`);
  }

  function openBlock(tableId, time, id) {
    const existing = id && state.blocks.find(block => block.id === id);
    const start = time ?? serviceTime();
    dialog = existing ? { ...existing, type: 'block' } : { type: 'block', tableId, start, end: Math.min(start + 60, book.endTime(state.shift)) };
    problem = '';
    willUseMain();
    book.render('sf-field-start');
  }

  function openInventory(tableId, time) {
    const existing = book.service().inventory.find(rule => rule.tableId === tableId && rule.start <= time && time < rule.end);
    dialog = existing ? { ...existing, type: 'inventory' } : { type: 'inventory', tableId, start: time, end: Math.min(time + 60, book.endTime(state.shift)), mode: book.inventoryAt(tableId, time) };
    problem = '';
    willUseMain();
    book.render('sf-field-start');
  }

  function pickSlot(id, at, key, useActions = false) {
    timelineCursor = { id, at };
    if (state.assignment || dialog?.type === 'walk-table' || sectionDraft) return chooseTable(id, key);
    timelineTarget = { id, at };
    tableTarget = statusId = null;
    book.render(key);
    if (useActions) {
      atMainAction()?.focus();
    }
  }

  function atMainAction() {
    return document.querySelector('.sf-table-details button:not(:disabled)');
  }

  function revealVisit(id) {
    const visit = book.visit(id);
    if (!visit || !book.serviceVisits().includes(visit)) return;
    resetOnScope();
    dismissDetails();
    party = 0;
    revealedVisit = id;
    if (chosenTable(visit.tableId)?.isCombination) combinations = true;
    const layout = isActive(visit) ? 'grid' : 'list';
    book.setScope({ view: 'timeline', layout, pane: 'main' });
    book.render(layout === 'grid' ? `event:${id}` : `list-event:${id}`);
  }

  function saveForm(event) {
    const form = event.target.closest('[data-sf-form]');
    if (!form) return;
    event.preventDefault();
    Object.assign(dialog, Object.fromEntries(new FormData(form)));
    const { type } = dialog;
    if (type === 'server') {
      problem = book.addStaff(dialog.name);
      if (problem) return book.render('sf-server-name');
      server = dialog.name.trim();
      dialog = null;
      book.announce(`${server} added to Server Sections.`);
      return book.render('sf-section-server');
    }
    if (type === 'block' || type === 'inventory') {
      const start = inputMinutes(dialog.start);
      const end = inputMinutes(dialog.end);
      Object.assign(dialog, { start, end });
      const fields = { id: dialog.id, tableId: dialog.tableId, venue: state.venue, date: state.date, shift: state.shift, start, end, note: dialog.note, mode: dialog.mode };
      const result = type === 'inventory' ? book.saveInventory(fields) : book.saveBlock(fields);
      if (result.error) {
        problem = result.error;
        return book.render('sf-field-start');
      }
      book.announce(`Table ${tableLabel(dialog.tableId)} ${type === 'inventory' ? `inventory changed to ${inventoryLabels[dialog.mode]}` : 'blocked'} from ${timeLabel(start)} to ${timeLabel(end)}.`);
      finishInterval();
      return;
    }
    dialog.size = Number(dialog.size);
    if (type === 'walk') {
      dialog.type = 'walk-table';
      dismissDetails();
      if (state.view === 'timeline') state.layout = 'grid';
      return book.render('cancel-assignment');
    }
    const service = book.service();
    if (service.closed) {
      problem = 'This service is closed.';
      return book.render('sf-submit');
    }
    let guestId = dialog.guestId;
    if (dialog.creatingGuest) {
      if (!validWaitPhone(dialog.phoneQuery)) {
        problem = 'Enter a valid phone number before creating a guest.';
        dialog.creatingGuest = false;
        return book.render('sf-field-phone');
      }
      const existing = state.guests.find(guest => guest.phone && phoneDigits(guest.phone) === phoneDigits(dialog.phoneQuery));
      if (existing) return selectWaitlistGuest(existing.id);
      const result = book.saveGuest({ name: dialog.name, phone: dialog.phoneQuery });
      if (result.error) {
        problem = result.error;
        return book.render('sf-field-name');
      }
      guestId = result.guest.id;
    }
    if (!book.guest(guestId)?.phone) {
      problem = 'Choose a guest with a phone number or create a guest.';
      return book.render('sf-field-phone');
    }
    dialog.creatingGuest = false;
    dialog.guestId = guestId;
    const time = serviceTime();
    const result = book.saveVisit({ venue: state.venue, date: state.date, shift: state.shift, guestId, time, size: dialog.size, source: 'waitlist', status: 'waiting', quote: Number(dialog.quote), note: dialog.note });
    if (result.error) {
      problem = result.error;
      return book.render('sf-submit');
    }
    dialog = null;
    expanded.add(combineQueues() ? 'booked' : 'waitlist');
    state.pane = 'rail';
    query = '';
    book.announce(`${visitName(result.visit)} · ${result.visit.size} guests added to the waitlist.`);
    book.render(`record:${result.visit.id}`);
  }

  function finishInterval() {
    const key = timelineTarget ? `slot:${timelineTarget.id}:${timelineTarget.at}` : state.view === 'floor' ? `table:${dialog.tableId}` : `grid-table:${dialog.tableId}`;
    dialog = null;
    problem = '';
    book.render(key);
  }

  function click(event) {
    const target = event.target.closest('button[data-sf]');
    if (!target) return;
    const { sf: action, value, focus: key } = target.dataset;
    switch (action) {
      case 'view': dismissDetails(); displayMenu = ''; return switchScope({ view: value, pane: 'main' }, key);
      case 'previous': return passTime(-1, key);
      case 'next': return passTime(1, key);
      case 'today': {
        const shift = ['Brunch', 'Lunch', 'Dinner'].find(shift => book.now >= book.startTime(shift) && book.now < book.endTime(shift));
        return switchScope({ date: book.today, shift }, key);
      }
      case 'date-picker': datePicker = !datePicker; return book.render(datePicker ? 'sf-choose-date' : key);
      case 'plan': dismissDetails(); sectionDraft = null; return switchScope({ plan: value, pane: 'main' }, key);
      case 'ops': dialog = null; displayMenu = ''; statusId = null; return book.ops.open(value);
      case 'directory': statusId = null; return book.guests.openDirectory();
      case 'layout': timelineTarget = null; state.layout = value; return book.render(key);
      case 'display-menu': displayMenu = displayMenu === value ? '' : value; return book.render(key);
      case 'birdseye': birdseye = !birdseye; return book.render(key);
      case 'combinations': {
        combinations = !combinations;
        state.layout = 'grid';
        displayMenu = '';
        const first = combinations && venueCombinations().find(matchesTimelineParty);
        return book.render(first ? `grid-table:${first.id}` : 'display-menu:timeline');
      }
      case 'turn-times': showTurnTimes = !showTurnTimes; return book.render(key);
      case 'auto-assigned': book.updateSettings({ showAutoAssigned: state.settings.showAutoAssigned === false }); displayMenu = ''; return book.render('display-menu:floor');
      case 'size': party = party === Number(value) ? 0 : Number(value); timelineTarget = null; return book.render(key);
      case 'rail-toggle': showRail = !showRail; return book.render(key);
      case 'clear-filter': filter = ''; return book.render('sf-filter');
      case 'resume-draft': return book.guests.resumeDraft();
      case 'pickup-orders': statusId = null; return book.ops.open('pickup');
      case 'waitlist': return openWaitlist();
      case 'select-wait-guest': return selectWaitlistGuest(value);
      case 'create-wait-guest':
        dialog.creatingGuest = true;
        problem = '';
        return book.render('sf-field-name');
      case 'cancel-wait-guest':
        dialog.creatingGuest = false;
        problem = '';
        return book.render('sf-field-phone');
      case 'walk-in': return openWalkIn();
      case 'reserve': statusId = null; return book.openBooking({ origin: key });
      case 'reserve-slot': {
        const table = chosenTable(timelineTarget.id);
        return book.openBooking({ tableId: table.id, date: state.date, shift: state.shift, time: timelineTarget.at, size: slotPartySize(table), origin: key });
      }
      case 'queue': return toggleQueue(value, key);
      case 'jump': return jumpQueue(value);
      case 'record': statusId = null; return book.openRecord(value);
      case 'status-rail': return toggleStatus(value, `rail:${key.slice('status-rail:'.length)}`, key);
      case 'status-table': return toggleStatus(value, 'table', key);
      case 'status-close': return closeStatus();
      case 'service-status': {
        const id = statusId;
        const error = book.setVisitServiceStatus(id, value);
        if (error) return book.announce(error);
        book.announce(`${visitName(book.visit(id))} · ${value || 'service status cleared'}.`);
        return closeStatus();
      }
      case 'start-assignment': return openAssignment(value);
      case 'clear-plot': {
        const error = book.assign(value, null);
        if (error) return book.announce(error);
        statusId = null;
        book.announce(`${visitName(book.visit(value))} remains in the waitlist. Plotted table cleared.`);
        return book.render(`status-rail:${value}`);
      }
      case 'seat-visit': return changeStatus(value, 'seated');
      case 'finish-visit': return changeStatus(value, 'completed');
      case 'release-visit': return changeStatus(value, 'released');
      case 'table': return chooseTable(value, key);
      case 'cancel-assignment': return clearAssignment();
      case 'save-assignment': return saveAssignment();
      case 'clear-table': {
        const table = timelineTarget?.id ?? tableTarget;
        const time = timelineTarget?.at;
        dismissDetails();
        return book.render(time == null ? `table:${table}` : `slot:${table}:${time}`);
      }
      case 'slot': return pickSlot(value, Number(target.dataset.time), key, event.detail === 0);
      case 'timeline-visit': statusId = null; return book.openRecord(value);
      case 'timeline-block': return openBlock(null, null, value);
      case 'block': return openBlock(value, timelineTarget?.at);
      case 'edit-block': return openBlock(null, null, value);
      case 'edit-inventory': return openInventory(value, timelineTarget.at);
      case 'whole-shift': dialog.start = book.startTime(state.shift); dialog.end = book.endTime(state.shift); return book.render('sf-field-start');
      case 'remove-inventory': {
        const error = book.removeInventory(value);
        if (error) return book.announce(error);
        book.announce(`Table ${tableLabel(dialog.tableId)} returned to its default inventory.`);
        return finishInterval();
      }
      case 'close-dialog': return closeDialog();
      case 'release-block': {
        const block = state.blocks.find(block => block.id === value);
        const error = book.removeBlock(value);
        if (error) return book.announce(error);
        dialog = null;
        book.announce(`Table ${tableLabel(block.tableId)} block released.`);
        return book.render(timelineTarget ? `slot:${timelineTarget.id}:${timelineTarget.at}` : `table:${block.tableId}`);
      }
      case 'sections': showSections = !showSections; sectionDraft = null; return book.render(key);
      case 'add-server':
        statusId = null;
        problem = '';
        dialog = { type: 'server' };
        return book.render('sf-server-name');
      case 'edit-section': sectionDraft = { server: value, tables: new Set() }; dismissDetails(); return book.render('cancel-section');
      case 'cancel-section': sectionDraft = null; return book.render('sections');
      case 'save-section': {
        const error = book.assignServer(Array.from(sectionDraft.tables), sectionDraft.server);
        if (error) return book.announce(error);
        book.announce(sectionDraft.server ? `${sectionDraft.tables.size} tables assigned to ${sectionDraft.server}.` : `${sectionDraft.tables.size} table assignments cleared.`);
        sectionDraft = null;
        return book.render('sections');
      }
      case 'covers': coversOpen = !coversOpen; return book.render(key);
    }
  }

  function toggleQueue(value, key) {
    if (expanded.has(value)) expanded.delete(value);
    else expanded.add(value);
    statusId = null;
    book.render(key);
  }

  function jumpQueue(value) {
    expanded.add(value);
    book.render(`queue:${value}`);
    document.querySelector(`[data-focus="queue:${value}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  function toggleStatus(id, source, key) {
    const open = statusId === id && statusOrigin === source;
    statusId = open ? null : id;
    statusOrigin = source;
    book.render(open ? key : 'sf-status-first');
  }

  function closeStatus() {
    const key = statusOrigin.startsWith('rail:') ? `status-rail:${statusOrigin.slice(5)}` : `status-table:${statusId}`;
    statusId = null;
    book.render(key);
  }

  function closeDialog() {
    const key = { wait: 'waitlist', walk: 'walk-in', server: 'add-server', inventory: `edit-inventory:${dialog.tableId}` }[dialog.type] || (dialog.id ? `edit-block:${dialog.id}` : `block:${dialog.tableId}`);
    dialog = null;
    problem = '';
    book.render(key);
  }

  function change(event) {
    const target = event.target;
    const { value } = target;
    switch (target.dataset.control) {
      case 'shift': return switchScope({ shift: value }, 'sf-period');
      case 'date': if (value) return switchScope({ date: value }, 'sf-calendar'); return;
      case 'sort': sort = value; return book.render('sf-sort');
      case 'filter': filter = value; if (filter) expanded.add('booked'); return book.render('sf-filter');
      case 'group': groupBy = value; return book.render('sf-group');
      case 'server': server = value; return book.render('sf-section-server');
      case 'metric': sectionMetric = value; return book.render('sf-section-metric');
    }
  }

  function onInput(event) {
    const target = event.target;
    if (target.dataset.control === 'search') {
      query = target.value;
      statusId = null;
      book.render('sf-search');
    } else if (target.form?.matches('[data-sf-form]') && target.name) {
      dialog[target.name] = target.type === 'time' ? inputMinutes(target.value) : target.value;
      if (target.dataset.control === 'wait-phone') {
        const results = target.form.querySelector('[data-sf-wait-results]');
        if (results) results.innerHTML = waitlistGuestResults();
      }
    }
  }

  function onGridKey(event) {
    if (event.key === 'Enter' && !event.isComposing && event.target.dataset.control === 'wait-phone') {
      event.preventDefault();
      const results = event.target.form.querySelectorAll('[data-sf="select-wait-guest"]');
      if (results.length === 1) selectWaitlistGuest(results[0].dataset.value);
      return;
    }
    const target = event.target.closest('.sf-grid-slot');
    if (!target) {
      if (event.key === 'Tab' && event.target.closest('[data-sf-form]')) {
        const controls = Array.from(event.target.form?.querySelectorAll('input, select, textarea, button') || event.target.closest('form').querySelectorAll('input, select, textarea, button'));
        const boundary = event.shiftKey ? controls[0] : controls.at(-1);
        if (event.target === boundary) {
          event.preventDefault();
          (event.shiftKey ? controls.at(-1) : controls[0]).focus();
        }
      }
      return;
    }
    const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (direction) {
      const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      const rows = Array.from(at('service-main').querySelectorAll('.sf-timeline-row .sf-grid-track'));
      const row = target.parentElement;
      const slots = Array.from(row.querySelectorAll('.sf-grid-slot'));
      const next = horizontal ? slots[slots.indexOf(target) + direction] : rows[rows.indexOf(row) + direction]?.querySelectorAll('.sf-grid-slot')[slots.indexOf(target)];
      event.preventDefault();
      if (!next) return;
      target.tabIndex = -1;
      next.tabIndex = 0;
      timelineCursor = { id: next.dataset.value, at: Number(next.dataset.time) };
      next.focus();
    } else if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') {
      event.preventDefault();
      pickSlot(target.dataset.value, Number(target.dataset.time), target.dataset.focus, true);
    }
  }

  function stopHold() {
    clearTimeout(holdTimer);
    holdPoint = null;
  }

  function wire(root) {
    if (wired.has(root)) return;
    wired.add(root);
    root.addEventListener('click', click);
    root.addEventListener('change', change);
    root.addEventListener('input', onInput);
    if (root.id === 'service-rail') {
      root.addEventListener('dragstart', event => {
        const source = event.target.closest('[data-drag-visit]');
        if (!source) return;
        draggedId = source.dataset.dragVisit;
        event.dataTransfer.setData('text/plain', visitName(book.visit(draggedId)));
        event.dataTransfer.effectAllowed = 'move';
      });
      root.addEventListener('dragend', () => { draggedId = null; });
    }
    if (root.id !== 'service-main') return;
    root.addEventListener('submit', saveForm);
    root.addEventListener('keydown', onGridKey);
    root.addEventListener('contextmenu', event => {
      const target = event.target.closest('.sf-grid-slot');
      if (!target) return;
      event.preventDefault();
      stopHold();
      pickSlot(target.dataset.value, Number(target.dataset.time), target.dataset.focus);
    });
    root.addEventListener('pointerdown', event => {
      const target = event.target.closest('.sf-grid-slot');
      if (!target || event.button !== 0) return;
      stopHold();
      holdPoint = { x: event.clientX, y: event.clientY };
      holdTimer = setTimeout(() => {
        holdPoint = null;
        if (target.isConnected) pickSlot(target.dataset.value, Number(target.dataset.time), target.dataset.focus);
      }, 500);
    });
    root.addEventListener('pointermove', event => {
      if (holdPoint && Math.hypot(event.clientX - holdPoint.x, event.clientY - holdPoint.y) > 8) stopHold();
    });
    for (const event of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(event, stopHold);
    root.addEventListener('dragover', event => {
      if (!draggedId || !event.target.closest('[data-drop-table]')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    });
    root.addEventListener('drop', event => {
      const table = event.target.closest('[data-drop-table]');
      if (!table || !draggedId) return;
      event.preventDefault();
      const id = draggedId;
      draggedId = null;
      openAssignment(id);
      chooseTable(table.dataset.dropTable);
      if (!problem && state.settings.autoSeatDrag) {
        saveAssignment();
        if (['waiting', 'booked'].includes(book.visit(id).status) && book.visit(id).tableId === table.dataset.dropTable) changeStatus(id, 'seated');
      }
    });
  }

  function escape() {
    if (datePicker) { datePicker = false; book.render('sf-calendar'); return true; }
    if (displayMenu) { const menu = displayMenu; displayMenu = ''; book.render(`display-menu:${menu}`); return true; }
    if (statusId) { closeStatus(); return true; }
    if (state.assignment || dialog?.type === 'walk-table') { clearAssignment(); return true; }
    if (dialog) { closeDialog(); return true; }
    if (sectionDraft) { sectionDraft = null; book.render('sections'); return true; }
    if (tableTarget || timelineTarget) { dismissDetails(); book.render(); return true; }
    return false;
  }

  book.floor = { render, escape, openAssignment, openWaitlist, openWalkIn, revealVisit };
})();
