(() => {
  'use strict';

  const today = '2026-12-06';
  const now = 18 * 60 + 15;
  const hours = { Brunch: [9 * 60, 15 * 60], Lunch: [11 * 60, 16 * 60], Dinner: [17 * 60, 23 * 60] };
  const plans = ['Dining Room', 'Terrace'];
  const venues = [{ id: 'lark', name: 'The Lark Dining Room', pickup: true }, { id: 'juniper', name: 'Juniper House', pickup: false }];
  const staff = ['Alma Rivera', 'Dev Singh', 'Milo Warren', 'Inez Park'];
  const venuePlans = new Map(venues.map(({ id }) => [id, [...plans]]));
  const combinations = [{ id: 'lark-pair-114-115', venue: 'lark', plan: plans[0], name: '114 + 115', tableIds: ['114', '115'], min: 5, capacity: 8 }];
  const contact = (id, name, number, details = {}) => ({
    id, name, phone: `415555${number}`, email: `${name.toLowerCase().replaceAll(' ', '.')}@example.test`,
    vip: null, tags: [], notes: [], ...details,
  });
  const guests = [
    contact('noor', 'Noor Patel', '0111'),
    contact('felix', 'Felix Moreno', '0112', { vip: 'VIP', notes: ['Prefers the dining room near the windows.'] }),
    contact('maya', 'Maya Chen', '0126', { vip: 'Patron', tags: ['Allergy'], notes: ['Shellfish allergy; tell the server.'] }),
    contact('avery', 'Avery Brooks', '0113'),
    contact('devon', 'Devon James', '0114'),
    contact('samira', 'Samira Khan', '0115'),
    contact('elio', 'Elio Santos', '0116'),
    contact('rosa', 'Rosa Herrera', '0117'),
    contact('ada', 'Ada Okafor', '0118'),
    contact('gwen', 'Gwen Hall', '0119'),
    contact('sana', 'Sana Bell', '0120'),
    contact('iman', 'Iman Reed', '0121'),
    contact('luca', 'Luca Price', '0122'),
    contact('morgan', 'Morgan Ellis', '0123'),
    contact('niko', 'Niko Weiss', '0124'),
    contact('leo', 'Leo Ortiz', '0125'),
    contact('rae', 'Rae Bennett', '0127'),
  ];
  const tables = [];
  function makeTable(id, x, y, capacity, shape, section, plan = plans[0], venue = 'lark', inventory = 'online') {
    tables.push({ id, label: id, venue, plan, section, capacity, min: 1, x, y, shape, server: '', inventory });
  }
  for (const [id, x, y, capacity, shape, section, inventory] of [
    ['101', 8, 16, 2, 'square', 'Window'], ['102', 8, 29, 2, 'square', 'Window'],
    ['103', 8, 42, 4, 'square', 'Window'], ['104', 8, 55, 2, 'square', 'Window'],
    ['105', 8, 68, 2, 'square', 'Window'], ['106', 8, 87, 2, 'square', 'Window'],
    ['107', 19, 87, 2, 'square', 'Main'], ['108', 30, 87, 2, 'square', 'Main'],
    ['109', 41, 87, 4, 'square', 'Main'], ['110', 53, 87, 4, 'square', 'Main'],
    ['111', 65, 87, 4, 'square', 'Main'], ['112', 77, 87, 2, 'square', 'Main'],
    ['113', 65, 65, 6, 'round', 'Main'], ['114', 41, 45, 4, 'long', 'Main'],
    ['115', 28, 45, 4, 'long', 'Main'], ['HT1', 24, 16, 2, 'diamond', 'High Tops', 'house'],
    ['HT2', 38, 16, 2, 'diamond', 'High Tops'], ['HT3', 52, 16, 4, 'diamond', 'High Tops'],
  ]) makeTable(id, x, y, capacity, shape, section, plans[0], 'lark', inventory);
  for (let i = 1; i <= 8; i++) makeTable(`B${i}`, 82, 12 + i * 7, 1, 'round', 'Bar', plans[0], 'lark', 'walk-in');
  makeTable('B9', 72, 71, 1, 'round', 'Bar');
  makeTable('B10', 78, 71, 1, 'round', 'Bar');
  for (const [id, x, y, capacity, shape] of [
    ['T1', 23, 25, 2, 'round'], ['T2', 48, 25, 4, 'square'], ['T3', 73, 25, 4, 'square'],
    ['T4', 23, 60, 4, 'square'], ['T5', 48, 60, 6, 'long'], ['T6', 73, 60, 2, 'round'],
  ]) makeTable(id, x, y, capacity, shape, 'Terrace', plans[1]);
  for (const [id, x, y, capacity, shape] of [
    ['J1', 22, 27, 2, 'round'], ['J2', 50, 27, 4, 'square'], ['J3', 78, 27, 4, 'square'],
    ['J4', 22, 65, 4, 'square'], ['J5', 50, 65, 6, 'long'], ['J6', 78, 65, 2, 'round'],
  ]) makeTable(id, x, y, capacity, shape, 'Main', plans[0], 'juniper');
  makeTable('JT1', 32, 42, 4, 'round', 'Terrace', plans[1], 'juniper');
  makeTable('JT2', 68, 42, 6, 'long', 'Terrace', plans[1], 'juniper');

  const posCheck = (id, status, opened, closed, items, taxCents) =>
    ({ id, status, opened, closed, items, serviceCents: 0, taxCents });
  const checkItem = (name, quantity, cents) => ({ name, quantity, cents });

  function visitDefaults(fields) {
    return {
      venue: 'lark', date: today, shift: 'Dinner', guestId: null, tableId: null,
      note: '', tags: [], messages: [], history: [], staff: staff[0],
      created: 16 * 60, quote: null, arrived: false, seatedAt: null, finishedAt: null,
      confirmed: false, serviceStatus: '', ...fields,
    };
  }
  const seedVisit = (id, guestId, time, size, status, source, fields) =>
    visitDefaults({ id, guestId, time, size, status, source, ...fields });
  const visits = [
    seedVisit('noor-wait', 'noor', 18 * 60, 4, 'waiting', 'waitlist', {
      quote: 20, note: 'All here · navy coats near the door', arrived: true, created: 18 * 60,
      serviceStatus: 'All Arrived',
    }),
    seedVisit('avery-wait', 'avery', 18 * 60 + 5, 2, 'waiting', 'waitlist', {
      quote: 30, note: 'Waiting at the bar', created: 18 * 60 + 5,
    }),
    seedVisit('samira-notify', 'samira', 19 * 60, 2, 'notify', 'notify', {
      start: 19 * 60, end: 20 * 60, note: 'Dining Room preferred',
    }),
    seedVisit('elio-pickup', 'elio', 18 * 60 + 30, 2, 'pickup', 'pickup', { note: 'At the front desk' }),
    seedVisit('devon-seated', 'devon', 17 * 60 + 45, 2, 'seated', 'reserve', {
      tableId: '102', arrived: true, seatedAt: 17 * 60 + 49, confirmed: true,
      serviceStatus: 'Entrée',
      check: posCheck('514', 'Open', 17 * 60 + 50, null, [
        checkItem('Chicory salad', 1, 1400), checkItem('Roast chicken', 2, 3200),
      ], 663),
    }),
    seedVisit('felix-booked', 'felix', 18 * 60 + 15, 4, 'booked', 'reserve', {
      tableId: '103', confirmed: true, note: 'Window if available',
      payment: { state: 'Card on file', amount: 0, currency: 'USD', cardLast4: '0421' },
      messages: [{ text: 'We’re looking forward to dinner.', time: 16 * 60 + 20, read: false }],
    }),
    seedVisit('rosa-booked', 'rosa', 18 * 60 + 30, 2, 'booked', 'reserve', { tableId: '107', confirmed: true, autoAssigned: true }),
    seedVisit('ada-booked', 'ada', 18 * 60 + 45, 4, 'booked', 'reserve', {
      tableId: '109', confirmed: true, tags: ['Special Occasion'], note: 'Anniversary',
    }),
    seedVisit('maya-booked', 'maya', 19 * 60, 2, 'booked', 'reserve', { tableId: 'T1', tags: ['Allergy'] }),
    seedVisit('gwen-booked', 'gwen', 19 * 60 + 15, 2, 'booked', 'reserve', { tableId: '108' }),
    seedVisit('sana-booked', 'sana', 19 * 60 + 30, 5, 'booked', 'reserve', { tableId: '113', confirmed: true }),
    seedVisit('iman-booked', 'iman', 19 * 60 + 45, 4, 'booked', 'reserve', { tableId: '115', confirmed: true }),
    seedVisit('luca-booked', 'luca', 20 * 60 + 15, 2, 'booked', 'reserve', { tableId: '112' }),
    seedVisit('morgan-canceled', 'morgan', 17 * 60 + 30, 2, 'canceled', 'reserve', {
      canceledAt: 16 * 60 + 42,
      history: [{ action: 'canceled', text: 'Morgan Ellis canceled', time: 16 * 60 + 42, staff: staff[1] }],
    }),
    seedVisit('niko-no-show', 'niko', 17 * 60 + 15, 2, 'no-show', 'reserve', {
      history: [{ action: 'no-show', text: 'Niko Weiss marked no-show', time: 18 * 60, staff: staff[2] }],
    }),
    seedVisit('maya-visit', 'maya', 19 * 60, 2, 'completed', 'reserve', {
      date: '2026-11-28', tableId: '101', seatedAt: 19 * 60 + 3, finishedAt: 20 * 60 + 11,
      arrived: true, confirmed: true, tags: ['Allergy'], note: 'Shellfish allergy briefed',
      rating: 5,
      payment: { state: 'Paid', amount: 9475, currency: 'USD', cardLast4: '0126' },
      check: posCheck('421', 'Closed', 19 * 60 + 3, 20 * 60 + 11, [
        checkItem('Steak frites', 2, 3600), checkItem('Chocolate tart', 2, 750),
      ], 775),
    }),
    seedVisit('rae-tomorrow', 'rae', 18 * 60 + 30, 2, 'booked', 'reserve', {
      date: '2026-12-07', tableId: '101', confirmed: true,
    }),
    seedVisit('rosa-lunch', 'rosa', 12 * 60 + 30, 2, 'booked', 'reserve', { shift: 'Lunch', tableId: '101' }),
    seedVisit('leo-juniper', 'leo', 18 * 60 + 30, 4, 'booked', 'reserve', {
      venue: 'juniper', tableId: 'J2', confirmed: true,
    }),
    seedVisit('avery-dec-05', 'avery', 17 * 60 + 30, 2, 'completed', 'reserve', {
      date: '2026-12-05', tableId: '111', seatedAt: 17 * 60 + 33, finishedAt: 18 * 60 + 47,
      arrived: true, confirmed: true, rating: 4,
    }),
    seedVisit('leo-juniper-dec-04', 'leo', 18 * 60 + 45, 3, 'completed', 'reserve', {
      venue: 'juniper', date: '2026-12-04', tableId: 'J2', seatedAt: 18 * 60 + 49, finishedAt: 20 * 60 + 8,
      arrived: true, confirmed: true, rating: 3,
    }),
  ];
  const blocks = [{ id: 'quiet-table', venue: 'lark', date: today, shift: 'Dinner', tableId: '105', start: 17 * 60, end: 20 * 60, note: 'Keep clear for the pass' }];
  const alerts = [{ id: 'shift-note-alert', venue: 'lark', date: today, shift: 'Dinner', text: 'The Terrace is available for Dinner.', read: false }];
  const state = {
    venue: 'lark', date: today, shift: 'Dinner', view: 'floor', layout: 'grid', plan: plans[0],
    pane: 'main', recordId: null, assignment: null, venues, tables, guests, visits, blocks, alerts, staff,
    tags: ['Allergy', 'Special Occasion'],
    vipLabels: ['VIP', 'Patron'],
    services: Object.create(null),
    quickReplies: {
      Waitlist: 'Your table is ready.',
      Reservation: 'Please check in at the host stand.',
      Notify: 'A table is available in your requested time range.',
    },
    settings: {
      showVip: true, showVisitNotes: true, showAutoAssigned: true, promptAssignment: true,
      overlapAlert: true, allNotes: true, nameOrder: 'First Last', sortWaitAdded: true,
      showQuotedTime: true, combineWait: false, waitInterval: 5, showSeatDuration: true,
      autoSeatDrag: false, autoPrint: false,
    },
  };
  let serial = 0;
  const newId = prefix => `${prefix}-${++serial}`;
  function retainId(record) {
    Object.defineProperty(record, 'id', { writable: false, configurable: false });
    return record;
  }
  for (const collection of [venues, tables, guests, visits, blocks, alerts, combinations]) collection.forEach(retainId);

  const byId = (records, id) => records.find(record => record.id === id);
  const guest = id => byId(guests, id);
  const visit = id => byId(visits, id);
  const table = id => byId(tables, id);
  const placement = id => table(id) ?? byId(combinations, id);
  const placementLabel = target => target.label ?? target.name;
  function tablePlacement(id) {
    const target = placement(id);
    if (!target) return undefined;
    const { venue, plan, capacity, min } = target;
    return { id, venue, plan, capacity, min, label: placementLabel(target),
      tableIds: target.tableIds ? [...target.tableIds] : [id], isCombination: Boolean(target.tableIds) };
  }
  function placementsIntersect(target, otherId) {
    if (otherId == null) return false;
    if (target.id === otherId) return true;
    const otherMembers = byId(combinations, otherId)?.tableIds;
    if (!target.tableIds) return otherMembers?.includes(target.id) ?? false;
    return otherMembers ? otherMembers.some(id => target.tableIds.includes(id)) : target.tableIds.includes(otherId);
  }
  const guestName = id => guest(id)?.name ?? 'Walk-in';
  const startTime = (shift = state.shift) => hours[shift][0];
  const endTime = (shift = state.shift) => hours[shift][1];
  const turnMinutes = size => size <= 2 ? 75 : size <= 4 ? 90 : 120;
  const serviceKey = (venue = state.venue, date = state.date, shift = state.shift) => `${venue}/${date}/${shift}`;
  function service(venue = state.venue, date = state.date, shift = state.shift) {
    return state.services[serviceKey(venue, date, shift)] ??= {
      closed: false, online: true, remoteWaitlist: false, notes: [], servers: Object.create(null), inventory: [],
    };
  }
  const inService = (record, venue = state.venue, date = state.date, shift = state.shift) =>
    record.venue === venue && record.date === date && record.shift === shift;
  const serviceVisits = () => visits.filter(record => inService(record));
  const serviceTables = () => tables.filter(record => record.venue === state.venue && record.plan === state.plan);
  service().servers['101'] = staff[1];
  service().servers['102'] = staff[1];
  service().servers['103'] = staff[1];
  service().servers['114'] = staff[2];
  service().servers['115'] = staff[2];
  service().notes.push({ text: 'Keep the pass clear until the late turn.', prompt: false });
  service('lark', '2026-12-07', 'Dinner').notes.push({ text: 'Tasting at 7 PM in the dining room.', prompt: true });

  const dateFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  function dateLabel(date) {
    return dateFormat.format(new Date(`${date}T00:00:00Z`));
  }
  function timeLabel(minutes) {
    if (!Number.isFinite(minutes)) return '—';
    const hour = Math.floor(minutes / 60);
    return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
  }
  const html = (value = '') => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function validDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(`${date}T00:00:00Z`);
    return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
  }
  const validScope = (venue, date, shift) => Boolean(byId(venues, venue) && validDate(date) && Object.hasOwn(hours, shift));
  const validSize = size => Number.isInteger(size) && size >= 1;
  const inHours = (time, shift) => Number.isInteger(time) && time >= startTime(shift) && time < endTime(shift);
  const serviceTime = ({ date, shift } = state) => date === today && inHours(now, shift) ? now : startTime(shift);
  const overlaps = (start, end, otherStart, otherEnd) => start < otherEnd && end > otherStart;
  const occupies = status => status === 'booked' || status === 'waiting' || status === 'seated';
  const inventoryModes = ['online', 'house', 'walk-in'];
  function inventoryAt(tableId, time, date = state.date, shift = state.shift, venue = state.venue) {
    const rules = state.services[serviceKey(venue, date, shift)]?.inventory;
    return rules?.find(item => item.tableId === tableId && item.start <= time && time < item.end)?.mode
      ?? table(tableId)?.inventory ?? 'online';
  }
  function saveInventory({ id, tableId, start, end, mode }) {
    const { inventory } = service();
    const existing = id == null ? null : byId(inventory, id);
    if (id != null && !existing) return { error: 'This inventory rule is not in the current service.' };
    if (table(tableId)?.venue !== state.venue) return { error: 'Choose a table in this venue.' };
    if (!inventoryModes.includes(mode)) return { error: 'Choose an inventory type.' };
    if (!inHours(start, state.shift) || !Number.isInteger(end) || end <= start || end > endTime()) return { error: 'Choose a valid time range in this service.' };
    if (inventory.some(item => item.id !== id && item.tableId === tableId && overlaps(start, end, item.start, item.end))) return { error: 'The selected time already has an inventory rule for this table.' };
    const rule = existing ?? retainId({ id: newId('inventory') });
    Object.assign(rule, { tableId, start, end, mode });
    if (!existing) inventory.push(rule);
    return { rule, error: '' };
  }
  function removeInventory(id) {
    const { inventory } = service();
    const index = inventory.findIndex(record => record.id === id);
    if (index < 0) return 'This inventory rule is not in the current service.';
    inventory.splice(index, 1);
    return '';
  }

  function reservationRule(target, venue, date, shift, time, end, channel) {
    const disallowsReservation = mode => mode === 'walk-in' || (mode === 'house' && channel === 'online');
    const rules = state.services[serviceKey(venue, date, shift)]?.inventory;
    const rule = rules?.find(item => item.tableId === target.id &&
      overlaps(time, end, item.start, item.end) && disallowsReservation(item.mode));
    const baseMode = target.inventory ?? 'online';
    let coveredUntil = time;
    if (!rule && disallowsReservation(baseMode)) {
      while (coveredUntil < end) {
        const next = rules?.find(item => item.tableId === target.id && item.start <= coveredUntil && item.end > coveredUntil);
        if (!next) break;
        coveredUntil = next.end;
      }
    }
    if (!rule && (!disallowsReservation(baseMode) || coveredUntil >= end)) return '';
    const use = (rule?.mode ?? baseMode) === 'walk-in' ? 'walk-ins' : 'in-house reservations';
    const range = rule ? ` from ${timeLabel(rule.start)} to ${timeLabel(rule.end)}` : '';
    return `Table ${target.label} is reserved for ${use}${range}.`;
  }

  function availability({ tableId, date = state.date, shift = state.shift, time, size, exceptId,
    duration = turnMinutes(size), venue = state.venue, source = 'reserve', channel = 'house' }) {
    const target = placement(tableId);
    if (!target || target.venue !== venue) return 'Choose a table at this venue.';
    if (!validScope(venue, date, shift) || !inHours(time, shift)) return 'Choose a time in this service.';
    if (!validSize(size)) return 'Enter a party size.';
    if (!validSize(duration)) return 'Enter a valid turn length.';
    const subject = `${target.tableIds ? 'Combination' : 'Table'} ${placementLabel(target)}`;
    if (size > target.capacity) return `${subject} seats ${target.capacity}; this party has ${size}.`;
    if (size < target.min) return `${subject} needs at least ${target.min} guests.`;
    const end = time + duration;
    if (source === 'reserve') {
      if (target.tableIds) {
        for (const id of target.tableIds) {
          const error = reservationRule(table(id), venue, date, shift, time, end, channel);
          if (error) return error;
        }
      } else {
        const error = reservationRule(target, venue, date, shift, time, end, channel);
        if (error) return error;
      }
    }
    const block = blocks.find(record => inService(record, venue, date, shift) &&
      overlaps(time, end, record.start, record.end) && placementsIntersect(target, record.tableId));
    if (block) return `Table ${table(block.tableId).label} is blocked until ${timeLabel(block.end)}${block.note ? `: ${block.note}` : '.'}`;
    const conflict = visits.find(record => {
      if (record.id === exceptId || !inService(record, venue, date, shift) ||
        !occupies(record.status) || !placementsIntersect(target, record.tableId)) return false;
      const start = record.seatedAt ?? record.plottedAt ?? record.time;
      return overlaps(time, end, start, start + (record.duration ?? turnMinutes(record.size))) ||
        (record.status === 'seated' && date === today && time <= now && now >= start);
    });
    if (!conflict) return '';
    const name = guestName(conflict.guestId);
    const occupied = placement(conflict.tableId);
    const label = placementLabel(occupied);
    const kind = occupied.tableIds ? 'Combination' : 'Table';
    if (conflict.status === 'seated') return `${name} is seated at ${kind.toLowerCase()} ${label}.`;
    if (conflict.status === 'waiting') return `${kind} ${label} is plotted for ${name}.`;
    return `${kind} ${label} is booked for ${name} at ${timeLabel(conflict.time)}.`;
  }

  function addAlert(text, { venue = state.venue, date = state.date, shift = state.shift, visitId } = {}) {
    const item = retainId({ id: newId('alert'), venue, date, shift, text, read: false, visitId });
    alerts.unshift(item);
    return item;
  }
  function recordHistory(record, action, text, staffName = record.staff) {
    const item = { action, text, time: serviceTime(record), staff: staffName };
    record.history.push(item);
    return item;
  }
  function tableServer(id) {
    return service().servers[id] ?? table(id)?.server ?? '';
  }
  function addStaff(name) {
    const label = name.trim().replace(/\s+/g, ' ');
    if (!label) return 'Enter the staff member’s name.';
    if (staff.some(item => item.toLowerCase() === label.toLowerCase())) return 'A staff member with that name already exists.';
    staff.push(label);
    return '';
  }
  function assignServer(tableIds, server) {
    if (server != null && server !== '' && !staff.includes(server)) return 'Choose a staff member.';
    if (!tableIds.length || !tableIds.every(id => {
      const target = table(id);
      return target?.venue === state.venue && target.plan === state.plan;
    })) return 'Choose tables in the current floor plan.';
    const { servers } = service();
    for (const id of tableIds) servers[id] = server ?? '';
    return '';
  }

  function assign(id, tableId) {
    const record = visit(id);
    if (!record || !inService(record)) return 'This party is not in the current service.';
    if (!occupies(record.status)) return 'This party is no longer active.';
    if (record.tableId === tableId) return '';
    if (tableId == null && record.status === 'seated') return 'Choose a replacement table for the seated party.';
    const time = record.status === 'seated' ? record.seatedAt ?? record.time
      : record.status === 'booked' ? record.time : serviceTime(record);
    if (tableId != null) {
      const error = availability({ ...record, time, tableId, exceptId: id, source: record.status === 'seated' ? 'walk-in' : record.source });
      if (error) return error;
    }
    record.tableId = tableId;
    record.autoAssigned = false;
    if (tableId != null) record.plan = placement(tableId).plan;
    if (record.status === 'waiting') record.plottedAt = tableId == null ? null : time;
    recordHistory(record, tableId == null ? 'unassigned' : 'assigned', `${guestName(record.guestId)} ${tableId == null ? 'had their table assignment removed' : `assigned table ${placementLabel(placement(tableId))}`}`);
    return '';
  }

  const nextStatuses = {
    notify: ['released', 'canceled'], waiting: ['seated', 'released', 'canceled'],
    booked: ['seated', 'canceled', 'no-show'], seated: ['completed'], pickup: ['collected', 'canceled'],
  };
  const outcomes = { released: 'released', canceled: 'canceled', 'no-show': 'marked no-show', completed: 'finished', collected: 'collected', seated: 'seated' };
  function transitionVisit(id, nextStatus, details = {}) {
    const record = visit(id);
    if (!record || !inService(record)) return 'This party is not in the current service.';
    const priorStatus = record.status;
    if (!nextStatuses[priorStatus]?.includes(nextStatus)) return 'That action is no longer available for this party.';
    const time = serviceTime(record);
    if (nextStatus === 'seated') {
      if (record.tableId == null) return 'Assign a table before seating this party.';
      const error = availability({ ...record, time, exceptId: id, source: 'walk-in' });
      if (error) return error;
      record.arrived = true;
      record.seatedAt = time;
      record.serviceStatus = '';
      if (state.settings.autoPrint) record.printPreview = true;
    } else if (nextStatus === 'completed') {
      record.finishedAt = time;
    } else if (priorStatus === 'waiting') {
      record.tableId = null;
      record.plottedAt = null;
    }
    record.status = nextStatus;
    if (nextStatus === 'canceled') record.canceledAt = time;
    if (details.staff) record.staff = details.staff;
    if (typeof details.confirmationRequested === 'boolean') record.confirmationRequested = details.confirmationRequested;
    if (priorStatus === 'notify' && nextStatus === 'released' && typeof details.localReply === 'string') record.localReply = details.localReply;
    const name = guestName(record.guestId);
    const text = priorStatus === 'notify' ? `Notify for ${name} ${nextStatus === 'released' ? 'resolved locally' : 'canceled'}.` : `${name} ${outcomes[nextStatus]}.`;
    recordHistory(record, nextStatus, text);
    if (priorStatus === 'notify') addAlert(text, { venue: record.venue, date: record.date, shift: record.shift, visitId: id });
    return '';
  }

  const preSeatStatuses = ['On The Way', 'Partially Arrived', 'All Arrived', 'Table Ready', 'Confirmed', 'Partially Seated'];
  const seatedStatuses = ['Appetizer', 'Entrée', 'Dessert', 'Check Dropped', 'Paid', 'Bussing'];
  function setVisitServiceStatus(id, label) {
    const record = visit(id);
    if (!record || !inService(record) || !occupies(record.status)) return 'Choose an active party in this service.';
    const allowed = record.status === 'seated' ? seatedStatuses : preSeatStatuses;
    if (label !== '' && !allowed.includes(label)) return 'Choose a service status available for this party.';
    if (label === 'Partially Seated' && record.tableId == null) return 'Assign a table before marking the party partially seated.';
    if (record.serviceStatus === label) return '';
    record.serviceStatus = label;
    recordHistory(record, 'service-status', `${guestName(record.guestId)}: ${label || 'Service status cleared'}.`);
    return '';
  }

  const createStatus = { reserve: 'booked', waitlist: 'waiting', 'walk-in': 'seated', notify: 'notify', pickup: 'pickup' };
  function saveVisit(fields) {
    const { id, ...changes } = fields;
    const existing = id == null ? null : visit(id);
    if (id != null && !existing) return { error: 'This visit no longer exists.' };
    const scoped = { venue: state.venue, date: state.date, shift: state.shift };
    const proposed = existing ? { ...existing, ...changes } : visitDefaults({ ...scoped, created: serviceTime(scoped), ...changes });
    const { venue, date, shift, status, source, guestId, tableId, size } = proposed;
    if (!validScope(venue, date, shift)) return { error: 'Choose a venue, date, and service.' };
    if (existing && (status !== existing.status || venue !== existing.venue || source !== existing.source)) return { error: 'Use the visit’s available actions to change its status.' };
    if (!existing && createStatus[source] !== status) return { error: 'Choose a valid visit type.' };
    if (source === 'pickup' && !byId(venues, venue).pickup) return { error: 'Pickup is not configured for this venue.' };
    if ((!guestId && source !== 'walk-in') || (guestId && !guest(guestId))) return { error: 'Choose a guest for this visit.' };
    if (!validSize(size)) return { error: 'Enter a party size.' };
    if (proposed.duration != null && !validSize(proposed.duration)) return { error: 'Enter a valid turn length.' };
    if (!inHours(proposed.time, shift)) return { error: 'Choose a time in this service.' };
    if (status === 'notify' && (!inHours(proposed.start, shift) || !Number.isInteger(proposed.end) || proposed.end > endTime(shift) || proposed.end <= proposed.start)) return { error: 'Choose an available time range in this service.' };
    if (status === 'seated' && tableId == null) return { error: 'Choose a table before seating this party.' };
    if (tableId != null) {
      const target = placement(tableId);
      if (!target || target.venue !== venue || (proposed.plan && target.plan !== proposed.plan)) return { error: 'Choose a table in this floor plan.' };
    }
    const placementChanged = !existing || ['tableId', 'size', 'time', 'date', 'shift', 'seatedAt', 'duration', 'channel'].some(key => existing[key] !== proposed[key]);
    const serviceSettings = service(venue, date, shift);
    if (placementChanged && status === 'booked') {
      if (serviceSettings.closed) return { error: `${shift} is closed for reservations on ${dateLabel(date)}.` };
      if (proposed.channel === 'online' && !serviceSettings.online) return { error: 'Online reservations are off for this service.' };
    }
    if (placementChanged && tableId != null && occupies(status)) {
      const time = status === 'seated' ? proposed.seatedAt ?? proposed.time : proposed.time;
      const error = availability({ ...proposed, time, exceptId: id });
      if (error) return { error };
    }
    if (existing) {
      if (existing.tableId !== tableId) existing.autoAssigned = false;
      Object.assign(existing, changes);
      recordHistory(existing, 'updated', `${guestName(guestId)}’s visit updated.`);
      return { visit: existing, error: '' };
    }
    proposed.id = newId('visit');
    if (status === 'seated') {
      proposed.seatedAt ??= proposed.time;
      proposed.arrived = true;
      if (state.settings.autoPrint) proposed.printPreview = true;
    }
    visits.push(retainId(proposed));
    const startAction = { notify: 'added to Notify', waiting: 'added to Waitlist', pickup: 'added to Pickup' };
    recordHistory(proposed, status, `${guestName(guestId)} ${startAction[status] ?? outcomes[status] ?? 'booked'}.`);
    return { visit: proposed, error: '' };
  }

  function saveGuest(fields) {
    const { id, ...changes } = fields;
    const existing = id == null ? null : guest(id);
    if (id != null && !existing) return { error: 'This guest no longer exists.' };
    const proposed = { name: '', phone: '', email: '', vip: null, tags: [], notes: [], ...existing, ...changes };
    const name = proposed.name.trim();
    const phone = proposed.phone?.trim() ?? '';
    const digits = phone.replace(/\D/g, '');
    if (!name) return { error: 'Enter the guest’s name.' };
    if (phone && !/^\+?[\d\s().-]+$/.test(phone)) return { error: 'Enter a valid phone number or leave it blank.' };
    if (phone && (digits.length < 7 || digits.length > 15)) return { error: 'Enter a valid phone number or leave it blank.' };
    if (proposed.vip !== null && !state.vipLabels.includes(proposed.vip)) return { error: 'Choose a VIP label from the catalog.' };
    const record = existing ?? retainId({ ...proposed, id: newId('guest') });
    Object.assign(record, changes, { name, phone });
    if (!existing) guests.push(record);
    return { guest: record, error: '' };
  }

  function saveBlock(fields) {
    const { id, ...changes } = fields;
    const existing = id == null ? null : byId(blocks, id);
    if (id != null && (!existing || !inService(existing))) return { error: 'This block is not in the current service.' };
    const proposed = { venue: state.venue, date: state.date, shift: state.shift, note: '', ...existing, ...changes };
    const { venue, date, shift, tableId, start, end } = proposed;
    const target = table(tableId);
    if (!validScope(venue, date, shift) || !inService(proposed) || target?.venue !== venue) return { error: 'Choose a table in this service.' };
    if (!inHours(start, shift) || !Number.isInteger(end) || end <= start || end > endTime(shift)) return { error: 'Choose a valid block time range in this service.' };
    if (blocks.some(record => record.id !== id && record.tableId === tableId && inService(record) && overlaps(start, end, record.start, record.end))) return { error: 'This overlaps another block on the same table.' };
    const conflict = serviceVisits().find(record => {
      if (!occupies(record.status) || !placementsIntersect(target, record.tableId)) return false;
      const from = record.seatedAt ?? record.plottedAt ?? record.time;
      return overlaps(start, end, from, from + (record.duration ?? turnMinutes(record.size)));
    });
    if (conflict) return { error: `Table ${target.label} is already reserved for ${guestName(conflict.guestId)} during that interval.` };
    const record = existing ?? retainId({ ...proposed, id: newId('block') });
    if (existing) Object.assign(existing, changes);
    else blocks.push(record);
    return { block: record, error: '' };
  }
  function removeBlock(id) {
    const index = blocks.findIndex(record => record.id === id && inService(record));
    if (index < 0) return 'This block is not in the current service.';
    blocks.splice(index, 1);
    return '';
  }

  function updateService(changes, { venue = state.venue, date = state.date, shift = state.shift } = {}) {
    if (!validScope(venue, date, shift)) return 'Choose a venue, date, and service.';
    const target = service(venue, date, shift);
    for (const key of ['closed', 'online', 'remoteWaitlist']) {
      if (typeof changes[key] === 'boolean') target[key] = changes[key];
    }
    return '';
  }
  function addServiceNote({ text, prompt = false, scope }, { venue = state.venue, date = state.date, shift = state.shift } = {}) {
    if (!validScope(venue, date, shift)) return 'Choose a venue, date, and service.';
    const note = text.trim();
    if (!note) return 'Enter a service note.';
    service(venue, date, shift).notes.push({ text: note, prompt, scope });
    return '';
  }
  function markAlertRead(id) {
    const item = byId(alerts, id);
    if (!item || !inService(item)) return 'This alert is not in the current service.';
    item.read = true;
    return '';
  }
  function updateSettings(changes) {
    for (const [key, value] of Object.entries(changes)) {
      if (Object.hasOwn(state.settings, key)) state.settings[key] = value;
    }
    return '';
  }
  function saveQuickReply(category, text) {
    if (!Object.hasOwn(state.quickReplies, category)) return 'Choose a reply category.';
    state.quickReplies[category] = text.trim();
    return '';
  }
  function saveTag(text) {
    const label = text.trim();
    if (!label) return 'Enter a tag.';
    if (state.tags.some(tag => tag.toLowerCase() === label.toLowerCase())) return 'A tag with that name already exists.';
    state.tags.push(label);
    return '';
  }
  function removeTag(text) {
    const index = state.tags.indexOf(text);
    if (index < 0) return 'This tag no longer exists.';
    state.tags.splice(index, 1);
    return '';
  }
  function saveVipLabel(text) {
    const label = text.trim().replace(/\s+/g, ' ');
    if (!label) return 'Enter a VIP label.';
    if (state.vipLabels.some(item => item.toLowerCase() === label.toLowerCase())) return 'A VIP label with that name already exists.';
    state.vipLabels.push(label);
    return '';
  }

  const planNames = (venue = state.venue) => venuePlans.get(venue) ?? [];
  const floorCombinations = (plan = state.plan, venue = state.venue) => combinations.filter(record => record.venue === venue && record.plan === plan);
  const matchesPlan = (record, plan) => record.venue === state.venue && record.plan === plan;
  function saveFloorPlan({ original, name, copyOf }) {
    const label = name.trim();
    if (!label) return 'Enter a floor plan name.';
    const names = planNames();
    if (original != null && !names.includes(original)) return 'This floor plan no longer exists.';
    if (copyOf != null && !names.includes(copyOf)) return 'The floor plan to copy no longer exists.';
    if (label === original) return '';
    if (names.some(item => item.toLowerCase() === label.toLowerCase() && item !== original)) return 'A floor plan with that name already exists.';
    if (original != null) {
      names[names.indexOf(original)] = label;
      for (const collection of [tables, combinations, visits]) {
        for (const record of collection) {
          if (matchesPlan(record, original)) record.plan = label;
        }
      }
      if (state.plan === original) state.plan = label;
    } else {
      names.push(label);
      if (copyOf != null) {
        const copyIds = new Map();
        for (const record of tables.filter(item => matchesPlan(item, copyOf))) {
          const id = newId('table');
          copyIds.set(record.id, id);
          tables.push(retainId({ ...record, id, plan: label, server: '' }));
        }
        for (const combination of floorCombinations(copyOf)) {
          const tableIds = combination.tableIds.map(id => copyIds.get(id));
          combinations.push(retainId({ ...combination, id: newId('combination'), plan: label, tableIds }));
        }
      }
    }
    return '';
  }
  function removeFloorPlan(name) {
    const names = planNames();
    const index = names.indexOf(name);
    if (index < 0) return 'This floor plan no longer exists.';
    if (names.length < 2) return 'Keep at least one floor plan in this venue.';
    if (tables.some(record => matchesPlan(record, name))) return 'Remove this floor plan’s tables before deleting it.';
    if (visits.some(record => matchesPlan(record, name))) return 'This floor plan is referenced by a visit.';
    names.splice(index, 1);
    if (state.plan === name) state.plan = names[0];
    return '';
  }
  const tableShapes = ['round', 'square', 'long', 'diamond'];
  function saveFloorTable(fields, originalId) {
    const { id, venue, ...changes } = fields;
    const existing = originalId == null ? null : table(originalId);
    if (originalId != null && existing?.venue !== state.venue) return { error: 'This table is not in the current venue.' };
    const proposed = {
      venue: state.venue, plan: state.plan, section: 'Main', min: 1, capacity: 2,
      shape: 'square', x: 50, y: 50, server: '', ...existing, ...changes,
    };
    if (!planNames().includes(proposed.plan) || (existing && existing.plan !== proposed.plan)) return { error: 'Choose a floor plan for this table.' };
    const label = proposed.label?.trim();
    if (!label) return { error: 'Enter the table number or name.' };
    if (tables.some(item => item !== existing && matchesPlan(item, proposed.plan) && item.label.toLowerCase() === label.toLowerCase())) return { error: 'That table number is already used on this plan.' };
    if (!validSize(proposed.min) || !validSize(proposed.capacity) || proposed.min > proposed.capacity) return { error: 'Enter a valid minimum and maximum party size.' };
    if (!tableShapes.includes(proposed.shape)) return { error: 'Choose a table shape.' };
    if (![proposed.x, proposed.y].every(value => Number.isFinite(value) && value >= 0 && value <= 100)) return { error: 'Place the table inside the floor plan.' };
    if (existing && (existing.min !== proposed.min || existing.capacity !== proposed.capacity) &&
      visits.some(item => item.tableId === originalId && occupies(item.status) &&
        (item.size < proposed.min || item.size > proposed.capacity))) return { error: 'A party already assigned to this table would not fit.' };
    if (existing && proposed.capacity < existing.capacity && combinations.some(item =>
      item.tableIds.includes(originalId) && item.capacity > item.tableIds.reduce((sum, id) =>
        sum + (id === originalId ? proposed.capacity : table(id).capacity), 0))) {
      return { error: 'This table’s capacity is required by a combination. Update the combination first.' };
    }
    const record = existing ?? retainId({ ...proposed, id: newId('table') });
    Object.assign(record, changes, { label });
    if (!existing) tables.push(record);
    return { table: record, error: '' };
  }
  function updateTable(id, changes) {
    return saveFloorTable(changes, id).error;
  }
  function removeFloorTable(id) {
    const index = tables.findIndex(record => record.id === id && record.venue === state.venue);
    if (index < 0) return 'This table is not in the current venue.';
    if (visits.some(record => record.tableId === id) || blocks.some(record => record.tableId === id)) return 'This table is referenced by a visit or block.';
    if (combinations.some(record => record.tableIds.includes(id))) return 'Remove the table from its combination before deleting it.';
    for (const config of Object.values(state.services)) {
      if (config.inventory.some(item => item.tableId === id)) return 'This table has a single-day inventory rule.';
    }
    for (const config of Object.values(state.services)) delete config.servers[id];
    tables.splice(index, 1);
    return '';
  }
  function saveFloorCombination({ id, plan = state.plan, name, tableIds, type = '', min, capacity }) {
    const existing = id == null ? null : byId(combinations, id);
    if (id != null && existing?.venue !== state.venue) return { error: 'This combination is not in the current venue.' };
    if (!planNames().includes(plan)) return { error: 'Choose a floor plan for this combination.' };
    const members = new Set(tableIds);
    if (members.size < 2 || !tableIds.every(tableId => {
      const member = table(tableId);
      return member && matchesPlan(member, plan);
    })) return { error: 'Choose at least two tables in this floor plan.' };
    const label = name.trim();
    if (!label) return { error: 'Enter a combination name.' };
    if (floorCombinations(plan).some(item => item.id !== id && item.name.toLowerCase() === label.toLowerCase())) return { error: 'A combination with that name already exists.' };
    let total = 0;
    for (const member of members) total += table(member).capacity;
    capacity ??= total;
    min ??= 1;
    if (!validSize(min) || !validSize(capacity) || min > capacity || capacity > total) return { error: 'Enter a valid party size for these combined tables.' };
    if (existing && visits.some(item => item.tableId === id)) {
      if (plan !== existing.plan || members.size !== existing.tableIds.length || !existing.tableIds.every(member => members.has(member))) {
        return { error: 'This combination is referenced by a visit. Create a separate combination to change its tables.' };
      }
      if (visits.some(item => item.tableId === id && occupies(item.status) && (item.size < min || item.size > capacity))) {
        return { error: 'A party already assigned to this combination would not fit.' };
      }
    }
    const record = existing ?? retainId({ id: newId('combination'), venue: state.venue });
    Object.assign(record, { plan, name: label, tableIds: [...members], type, min, capacity });
    if (!existing) combinations.push(record);
    return { combination: record, error: '' };
  }
  function removeFloorCombination(id) {
    const index = combinations.findIndex(record => record.id === id && record.venue === state.venue);
    if (index < 0) return 'This combination is not in the current venue.';
    if (visits.some(record => record.tableId === id)) return 'This combination is referenced by a visit.';
    combinations.splice(index, 1);
    return '';
  }

  function setScope({ venue = state.venue, date = state.date, shift = state.shift, view = state.view,
    plan = state.plan, pane = state.pane, layout = state.layout }) {
    if (!validScope(venue, date, shift)) return 'Choose a venue, date, and service.';
    if (serviceKey(venue, date, shift) !== serviceKey()) state.assignment = null;
    const availablePlans = planNames(venue);
    const values = { venue, date, shift, view, plan: availablePlans.includes(plan) ? plan : availablePlans[0], pane, layout };
    for (const [key, options] of Object.entries({ view: ['floor', 'timeline'], pane: ['main', 'rail'], layout: ['grid', 'list'] })) {
      if (!options.includes(values[key])) values[key] = state[key];
    }
    Object.assign(state, values);
    return '';
  }

  window.TableBook = {
    state, serviceKey, service, serviceVisits, serviceTables, guest, visit, table, tablePlacement, guestName,
    timeLabel, dateLabel, today, now, startTime, endTime, serviceTime, turnMinutes, newId, html,
    availability, assign, addStaff, assignServer, tableServer, transitionVisit, setVisitServiceStatus, saveVisit, saveGuest,
    saveBlock, removeBlock, saveInventory, removeInventory, inventoryAt, addAlert, markAlertRead, setScope,
    updateService, addServiceNote, updateSettings, saveTag, removeTag, saveVipLabel, saveQuickReply,
    planNames, saveFloorPlan, removeFloorPlan, saveFloorTable, updateTable, removeFloorTable,
    floorCombinations, saveFloorCombination, removeFloorCombination,
  };
})();
