(() => {
  'use strict';
  const app = window.CohortLens;
  const { text: h } = app;
  const names = { insights: 'Insights', funnels: 'Funnels', flows: 'Flows', retention: 'Retention' };
  const icons = { insights: '↗', funnels: '▽', flows: '⇶', retention: '▦' };
  const modes = {
    insights: ['Line', 'Column', 'Bar', 'Pie', 'Metric', 'Table'],
    funnels: ['Funnel Steps', 'Trends', 'Bar', 'Metric'],
    flows: ['Sankey', 'Top Paths'],
    retention: ['Retention Curve', 'Trends', 'Metric'],
  };
  const colors = ['#7954d9', '#32a78e', '#de8348', '#5189d9', '#e16892', '#8b9b46', '#6075ad', '#916848'];
  const n = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const profileFields = { name: 'Name', email: 'Email', platform: 'Platform', channel: 'UTM Medium', country: 'Country', plan: 'Plan', browser: 'Browser', variant: 'Variant' };
  const cutoff = 1440;
  const time = event => event.time - event.day * 1440;
  const eventOrder = (a, b) => time(a) - time(b) || Number(a.id.slice(4)) - Number(b.id.slice(4));
  const distinct = values => [...new Set(values)];
  const group = (values, key) => {
    const groups = new Map();
    for (const value of values) {
      const k = key(value);
      if (groups.has(k)) groups.get(k).push(value);
      else groups.set(k, [value]);
    }
    return groups;
  };
  const color = index => colors[index % colors.length];
  const keyOf = (...parts) => JSON.stringify(parts);
  const defaultQuery = type => ({ events: type === 'retention' ? ['', ''] : type === 'funnels' ? ['', ''] : [''], days: 30,
    filters: [], breakdown: '', interval: type === 'retention' ? 'week' : 'day', chart: modes[type][0], window: 7,
    windowUnit: 'days', aggregation: 'unique', compare: false, direction: 'after', pathSteps: 3, flowRows: 4,
    criteria: 'On or After', retentionAge: 1 });

  function normalize(report) {
    const q = { ...defaultQuery(report.type), ...report.query };
    q.slots = report.query.slots ?? q.events.map((event, index) => ({ key: String(index), event, filters: [] }));
    return q;
  }
  function range(q, board) {
    if (board?.startDay != null && board?.endDay != null) return [board.startDay, board.endDay];
    if (board?.days || board?.endDay != null) { const end = board.endDay ?? 0; return [end + (board.days ?? q.days) - 1, end]; }
    return q.fixed ?? [q.days - 1, 0];
  }
  const dayFormat = day => app.formatDate(day);
  const rangeLabel = ([start, end]) => dayFormat(start) + ' – ' + dayFormat(end) + ' · UTC';
  const dayNumber = date => Math.round((Date.parse(app.date()) - Date.parse(date)) / 86400000);
  const within = (event, [start, end]) => event.day <= start && event.day >= end;
  const spans = { day: 1, week: 7, month: 30 };
  const win = q => q.window * ({ minutes: 1, hours: 60, days: 1440 }[q.windowUnit] ?? 1440);
  const ratio = (count, size) => size ? count * 100 / size : null;
  const matchedCohorts = new Set();
  const histories = new WeakMap();

  function historyByPerson() {
    const events = app.events();
    if (!histories.has(events)) {
      const people = group(events, event => event.userId);
      for (const log of people.values()) log.sort(eventOrder);
      histories.set(events, people);
    }
    return histories.get(events);
  }

  function context(report, board) {
    const q = normalize(report);
    let people;
    const userIds = q.candidateIds ? new Set(q.candidateIds) : null;
    const boardIds = board?.ids ? new Set(board.ids) : null;
    const sessions = q.candidateSessions ? new Set(q.candidateSessions) : null;
    const histories = historyByPerson();
    const horizon = board?.asOf ? (1 - (board.endDay ?? 0)) * 1440 : cutoff;
    let byPerson = histories;
    if (horizon !== cutoff || userIds || boardIds || sessions) {
      byPerson = new Map();
      for (const [id, log] of histories) {
        if (userIds && !userIds.has(id) || boardIds && !boardIds.has(id)) continue;
        const allowed = sessions || horizon !== cutoff ? log.filter(event => time(event) < horizon && (!sessions || sessions.has(event.sessionId))) : log;
        if (allowed.length) byPerson.set(id, allowed);
      }
    }
    const cache = new Map();
    function cohort(id) {
      if (!cache.has(id)) {
        if (matchedCohorts.has(id)) return new Set();
        matchedCohorts.add(id);
        try { cache.set(id, new Set(app.members(id))); }
        finally { matchedCohorts.delete(id); }
      }
      return cache.get(id);
    }
    function value(event, ref) {
      if (!event) return undefined;
      if (ref.startsWith('profile:')) {
        people ??= new Map(app.users().map(person => [person.id, app.profileValues?.(person) ?? person]));
        const field = ref.slice(8);
        const profile = people.get(event.userId);
        return profile?.[app.profileValues ? profileFields[field] ?? field : field];
      }
      return app.propertyValue(event, ref);
    }
    function matches(event, filter) {
      if (filter.firstEver) return histories.get(event.userId)?.find(entry => entry.name === event.name)?.id === event.id;
      if (filter.cohortId) return cohort(filter.cohortId).has(event.userId) === (filter.operator !== 'is not');
      const v = value(event, filter.property);
      if (filter.operator === 'is not') return v !== filter.value;
      if (filter.operator === 'is not set') return v == null;
      if (filter.operator === 'is set') return v != null;
      if (filter.operator === 'greater than') return typeof v === 'number' && v > filter.value;
      if (filter.operator === 'less than') return typeof v === 'number' && v < filter.value;
      return v === filter.value;
    }
    function clauses(event, filters) {
      if (!event) return false;
      let result = true;
      for (const [i, filter] of filters.entries()) {
        const test = matches(event, filter);
        result = i && filter.join === 'OR' ? result || test : result && test;
      }
      return result;
    }
    function segment(event) {
      if (!q.breakdown) return { key: 'overall', label: 'Overall' };
      if (q.breakdown.startsWith('cohort:')) {
        const id = q.breakdown.slice(7);
        const name = app.project().cohorts[id]?.title ?? 'Cohort';
        const included = cohort(id).has(event.userId);
        return { key: keyOf(included), label: (included ? 'In ' : 'Not in ') + name };
      }
      const values = [q.breakdown, q.breakdown2].filter(Boolean).map(ref => value(event, ref) ?? null);
      return { key: keyOf(...values), label: values.map(v => v == null ? '(not set)' : v === '' ? '(empty string)' : String(v)).join(' / ') };
    }
    const boardFilters = board?.filters ?? [];
    function eligible(entry, attributed = entry) {
      return clauses(entry, boardFilters) && clauses(attributed, q.filters);
    }
    function fit(event, slot) { return (slot.event === 'Any Event' || event.name === slot.event) && clauses(event, slot.filters); }
    return { q, byPerson, eligible, fit, segment, value, horizon };
  }

  function mark(period, row, column, label, observations, value, unit, numerator, denominator, status) {
    return { key: keyOf(period, row, column), period, row, column, label, observations, value, unit, numerator, denominator, status };
  }
  function evidence(m) {
    const entries = m.observations.flat();
    return { ids: distinct(entries.map(e => e.userId)), eventIds: distinct(entries.map(e => e.id)), sessionIds: distinct(entries.map(e => e.sessionId)) };
  }
  function format(m) {
    if (m.status === 'pending') return '—*';
    if (m.value == null) return '—';
    return n.format(m.value) + (m.unit === '%' ? '%' : m.unit === 'min' ? ' min' : '');
  }
  function dateColumns([start, end], interval) {
    const step = spans[interval];
    const columns = [];
    for (let day = start; day >= end; day -= step) columns.push({ key: columns.length, label: dayFormat(day), range: [day, Math.max(end, day - step + 1)] });
    return columns;
  }
  function grouped(records, segment, overall = true) {
    const groups = group(records, entry => segment(entry).key);
    const rows = [...groups].filter(([key]) => key !== 'overall').map(([key, entries]) => ({ ...segment(entries[0]), entries }));
    rows.sort((a, b) => a.label.localeCompare(b.label));
    if (overall || !rows.length) rows.unshift({ key: 'overall', label: 'Overall', entries: records });
    return rows;
  }
  function countUnit(aggregation) {
    return { unique: 'users', total: 'events', sessions: 'sessions', sum: 'property sum', average: 'property average' }[aggregation];
  }

  function evaluateInsights(ctx, dates, period) {
    const { q, byPerson, eligible, fit, segment, value } = ctx;
    const columns = dateColumns(dates, q.interval);
    const rows = [];
    const fraction = q.chart === 'Table';
    for (const [index, slot] of q.slots.entries()) {
      if (!slot.event) continue;
      const measure = slot.measure ?? q.aggregation;
      const ref = slot.property ?? 'Order Value';
      const numeric = measure === 'sum' || measure === 'average';
      const metric = String.fromCharCode(65 + index) + ' · ' + eventName(slot.event);
      const events = [];
      for (const history of byPerson.values()) for (const event of history) {
        if (within(event, dates) && eligible(event) && fit(event, slot) && (!numeric || typeof value(event, ref) === 'number')) events.push(event);
      }
      function cell(row, column, label, items) {
        let result;
        if (measure === 'unique') result = new Set(items.map(e => e.userId)).size;
        else if (measure === 'sessions') result = new Set(items.map(e => e.sessionId)).size;
        else if (numeric) result = items.length ? items.reduce((sum, e) => sum + value(e, ref), 0) / (measure === 'average' ? items.length : 1) : null;
        else result = items.length;
        return mark(period, row, column, label, [items], result, countUnit(measure));
      }
      for (const g of grouped(events, segment)) {
        const id = keyOf(slot.key, g.key);
        const label = metric + (g.key === 'overall' ? '' : ' · ' + g.label);
        const inBucket = group(g.entries, e => Math.floor((dates[0] - e.day) / spans[q.interval]));
        const cells = columns.map(c => cell(id, c.key, label + ' · ' + c.label, inBucket.get(c.key) ?? []));
        const total = cell(id, 'total', label + ' · period total', g.entries);
        rows.push({ id, label, cells, total, overall: g.key === 'overall', groupLabel: g.label,
          average: fraction ? cells.reduce((sum, c) => sum + (c.value ?? 0), 0) / (cells.filter(c => c.value != null).length || 1) : null });
      }
    }
    return { columns, rows, total: rows[0]?.total, series: rows[0]?.cells ?? [] };
  }

  function evaluateFunnels(ctx, dates, period) {
    const { q, byPerson, fit, eligible, segment, value, horizon } = ctx;
    const slots = q.slots;
    const columns = slots.map((slot, index) => ({ key: index, label: slot.event }));
    const attribution = Math.min(slots.length - 1, q.attribution ?? 0);
    const from = Math.min(Math.max(0, q.from ?? 0), slots.length - 2);
    const to = Math.max(from + 1, Math.min(q.to ?? slots.length - 1, slots.length - 1));
    const measure = q.funnelMeasure ?? 'rate';
    const window = win(q);
    const records = [];
    for (const history of byPerson.values()) {
      const attempts = [];
      let consumed = -1;
      for (let i = 0; i < history.length; i++) {
        const entry = history[i];
        if (i <= consumed || !within(entry, dates) || !fit(entry, slots[0])) continue;
        const path = [entry];
        let end = i;
        for (let j = i + 1; j < history.length && path.length < slots.length; j++) {
          const next = history[j];
          if (time(next) - time(entry) > window) break;
          if (q.aggregation === 'sessions' && next.sessionId !== entry.sessionId) continue;
          if (q.hold && value(next, q.hold) !== value(entry, q.hold)) continue;
          if (fit(next, slots[path.length])) { path.push(next); end = j; }
        }
        const event = path[attribution];
        if (!eligible(entry, event ?? (q.filters.length ? null : entry))) continue;
        const part = event ? segment(event) : q.breakdown ? { key: 'unattributed', label: '(not reached)' } : { key: 'overall', label: 'Overall' };
        attempts.push({ path, entry, part, pending: time(entry) + window > horizon });
        if (q.aggregation === 'total') consumed = end;
      }
      if (q.aggregation === 'total') records.push(...attempts);
      else {
        const best = list => list.sort((a, b) => b.path.length - a.path.length || eventOrder(a.entry, b.entry))[0];
        for (const list of group(attempts, a => q.aggregation === 'sessions' ? a.entry.sessionId : a.part.key).values()) records.push(best(list));
      }
    }
    const overallRecords = q.aggregation === 'unique'
      ? [...group(records, a => a.entry.userId).values()].map(list => list.sort((a, b) => b.path.length - a.path.length || eventOrder(a.entry, b.entry))[0]) : records;
    const bucketColumns = dateColumns(dates, q.interval);
    const count = q.aggregation === 'unique' ? 'users' : q.aggregation === 'sessions' ? 'sessions' : 'attempts';
    function rateCell(items, id, label, column, target, base) {
      const reached = items.filter(x => x.path.length > target);
      const eligible = items.filter(x => x.path.length > base);
      const denominator = eligible.length;
      const numerator = reached.length;
      const value = measure === 'count' ? numerator : measure === 'time' ? (numerator ? reached.reduce((sum, x) => sum + time(x.path[target]) - time(x.path[base]), 0) / numerator : null) : ratio(numerator, denominator);
      const cell = mark(period, id, column, label, reached.map(x => x.path.slice(0, target + 1)), value, measure === 'time' ? 'min' : measure === 'count' ? count : '%', numerator, denominator);
      cell.funnel = { countUnit: count, base: eventName(slots[base].event) };
      return cell;
    }
    const rows = grouped(records, x => x.part).map(g => {
      const entries = g.key === 'overall' ? overallRecords : g.entries;
      const cells = columns.map(c => rateCell(entries, g.key, g.label + ' · Reached ' + eventName(c.label), c.key, c.key, q.rateBase === 'previous' ? Math.max(0, c.key - 1) : 0));
      for (const [i, cell] of cells.entries()) {
        cell.funnel.firstCount = cells[0].numerator;
        if (i > 0) cell.funnel.previousCount = cells[i - 1].numerator;
      }
      const losses = columns.map((c, i) => {
        if (!i) return null;
        const eligible = entries.filter(x => x.path.length >= i);
        const lost = eligible.filter(x => x.path.length === i && !x.pending);
        const m = mark(period, g.key, 'loss' + i, g.label + ' · Dropped off: ' + columns[i - 1].label + ' → ' + c.label,
          lost.map(x => x.path), lost.length, count, lost.length, eligible.length);
        m.pending = eligible.filter(x => x.path.length === i && x.pending).length;
        return m;
      });
      const total = rateCell(entries, g.key, g.label + ' · ' + eventName(slots[from].event) + ' → ' + eventName(slots[to].event), 'total', to, from);
      const series = bucketColumns.map(c => rateCell(entries.filter(x => within(x.entry, c.range)), g.key, total.label + ' · ' + c.label, 'trend' + c.key, to, from));
      return { id: g.key, label: g.label, groupLabel: g.label, overall: g.key === 'overall', cells, losses, total, series };
    });
    return { columns, bucketColumns, rows, total: rows[0].total, series: rows[0].series };
  }

  function evaluateFlows(ctx, dates, period) {
    const { q, byPerson, fit, eligible, segment, value, horizon } = ctx;
    const slots = q.slots.filter(slot => slot.event);
    const before = q.before ?? (q.direction === 'after' ? 0 : q.pathSteps);
    const after = q.after ?? (q.direction === 'before' ? 0 : q.pathSteps);
    const between = slots.length > 1 ? (q.between ?? 1) : 0;
    const records = [];
    const hidden = new Set(q.hiddenEvents ?? []);
    const window = win(q);
    const label = event => {
      const ref = q.flowExpand?.[event.name];
      return ref ? event.name + ' · ' + (value(event, ref) ?? '(not set)') : event.name;
    };
    for (const history of byPerson.values()) {
      const observed = q.aggregation === 'sessions' ? group(history, e => e.sessionId).values() : [history];
      let counted = false;
      for (const log of observed) {
        if (counted && q.aggregation === 'unique') break;
        let consumed = -1;
        for (let i = 0; i < log.length; i++) {
          const entry = log[i];
          if (i <= consumed || !within(entry, dates) || !eligible(entry) || !fit(entry, slots[0])) continue;
          const prefix = [];
          for (let j = i - 1; j >= 0 && prefix.length < before; j--) {
            const event = log[j];
            if (time(entry) - time(event) > window) break;
            if (!hidden.has(event.name)) prefix.unshift(event);
          }
          const path = [...Array(before - prefix.length).fill('No previous event'), ...prefix, entry];
          let cursor = i;
          for (const anchor of slots.slice(1)) {
            const next = log.findIndex((event, j) => j > cursor && time(event) - time(entry) <= window && fit(event, anchor) && (!q.hold || value(entry, q.hold) === value(event, q.hold)));
            const gap = [];
            for (let j = cursor + 1; j < log.length && j !== next && gap.length < between; j++) {
              const e = log[j];
              if (time(e) - time(entry) > window) break;
              if (!hidden.has(e.name)) gap.push(e);
            }
            const end = time(entry) + window > horizon && q.aggregation !== 'sessions' ? 'Pending' : 'Drop-off';
            path.push(...gap, ...Array(between - gap.length).fill(next < 0 ? end : 'Direct'), next < 0 ? end : log[next]);
            if (next < 0) { cursor = log.length; break; }
            cursor = next;
          }
          const gapColumns = (slots.length - 1) * (between + 1);
          path.push(...Array(Math.max(0, before + 1 + gapColumns - path.length)).fill(path.at(-1)));
          const lastAnchor = log[cursor];
          const suffix = [];
          for (let j = cursor + 1; j < log.length && suffix.length < after; j++) {
            const event = log[j];
            if (time(event) - time(lastAnchor) > window) break;
            if (!hidden.has(event.name)) suffix.push(event);
          }
          const end = time(lastAnchor ?? entry) + window > horizon && q.aggregation !== 'sessions' ? 'Pending' : 'Drop-off';
          path.push(...suffix, ...Array(after - suffix.length).fill(lastAnchor ? end : path.at(-1)));
          records.push({ entry, path, labels: path.map(e => typeof e === 'string' ? e : label(e)), part: segment(entry) });
          counted = true;
          if (q.aggregation !== 'total') break;
          consumed = Math.max(i, Math.min(log.length - 1, cursor), suffix.length ? log.indexOf(suffix.at(-1)) : i);
        }
      }
    }
    const unit = q.aggregation === 'unique' ? 'users' : q.aggregation === 'sessions' ? 'sessions' : 'traversals';
    const rows = [];
    const lanes = grouped(records, x => x.part).filter(g => !q.breakdown || g.key !== 'overall');
    const totals = grouped(records, x => x.part)[0];
    const total = mark(period, 'overall', 'total', 'Anchor entries', records.map(x => [x.entry]), records.length, unit);
    const columns = dateColumns(dates, q.interval);
    const series = columns.map(c => {
      const entries = records.filter(x => within(x.entry, c.range));
      return mark(period, 'overall', c.key, c.label, entries.map(x => [x.entry]), entries.length, unit);
    });
    function flowMark(id, title, entries, size, slice = x => x.path) {
      return mark(period, id, 'path', title, entries.map(x => slice(x).filter(e => typeof e !== 'string')), entries.length, unit, entries.length, size);
    }
    const graphs = [];
    for (const g of q.breakdown ? lanes : [totals]) {
      const routes = [...group(g.entries, x => keyOf(...x.labels)).entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
      for (const [id, paths] of routes) {
        const label = paths[0].labels.join(' → ');
        const cell = flowMark(keyOf(g.key, id), g.label + ' · ' + label, paths, g.entries.length);
        rows.push({ id: cell.row, label, groupLabel: g.label, total: cell, cells: [cell] });
      }
      const width = g.entries[0]?.labels.length ?? 0;
      const nodes = [];
      const nodeKeys = [];
      for (let i = 0; i < width; i++) {
        const groups = [...group(g.entries, x => x.labels[i])].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
        const rank = (q.flowRows ?? 4) + (q.expandedStages?.includes(i) ? groups.length : 0);
        const terminals = ['Drop-off', 'Pending', 'Direct', 'No previous event'];
        const shown = new Set([...groups.filter(([name]) => !terminals.includes(name)).slice(0, rank).map(([name]) => name), ...terminals]);
        const display = x => shown.has(x.labels[i]) ? x.labels[i] : 'Other events';
        nodeKeys.push(display);
        nodes.push([...group(g.entries, display)].map(([name, entries]) => ({ name, i, cell: flowMark(keyOf(g.key, 'node', i, name), name, entries, g.entries.length, x => [x.path[i], x.entry]) })));
      }
      const edges = [];
      for (let i = 1; i < width; i++) for (const entries of group(g.entries, x => keyOf(nodeKeys[i - 1](x), nodeKeys[i](x))).values()) {
        const a = nodeKeys[i - 1](entries[0]);
        const b = nodeKeys[i](entries[0]);
        edges.push({ i, a, b, cell: flowMark(keyOf(g.key, 'edge', i, a, b), a + ' → ' + b, entries, g.entries.length, x => [x.path[i - 1], x.path[i], x.entry]) });
      }
      graphs.push({ label: g.label, nodes, edges, size: g.entries.length, before });
    }
    return { columns: [], rows, total, series, graphs };
  }

  function evaluateRetention(ctx, dates, period) {
    const { q, byPerson, eligible, fit, segment, value } = ctx;
    const unitSpan = spans[q.interval];
    const frequency = q.retentionMode === 'Frequency';
    const age = q.retentionAge;
    const maxAge = Math.max(8, age);
    const columns = Array.from({ length: maxAge + (frequency ? 0 : 1) }, (_, i) => {
      const key = i + (frequency ? 1 : 0);
      return { key, label: frequency ? i + 1 + ' intervals' : (q.interval === 'month' ? '30-day period' : q.interval === 'week' ? 'Week' : 'Day') + ' ' + key };
    });
    const entryColumns = dateColumns(dates, q.interval);
    const records = [];
    const measure = q.retentionMeasure ?? 'rate';
    for (const log of byPerson.values()) {
      const seen = new Set();
      const returns = log.filter(e => fit(e, q.slots[1]));
      const seenOverall = new Set();
      for (const entry of log) {
        if (!within(entry, dates) || !fit(entry, q.slots[0]) || !eligible(entry)) continue;
        const slot = Math.floor((dates[0] - entry.day) / unitSpan);
        const part = segment(entry);
        const k = keyOf(slot, part.key);
        if (seen.has(k)) continue;
        seen.add(k);
        const anchor = q.retentionClock === 'calendar' ? -entry.day * 1440 : time(entry);
        const latest = Math.floor((ctx.horizon - anchor) / (1440 * unitSpan)) - 1;
        const later = returns.filter(e => eventOrder(e, entry) > 0).map(e => ({ e, age: Math.floor((time(e) - anchor) / (1440 * unitSpan)) }));
        records.push({ entry, slot, part, latest, later, overall: !seenOverall.has(slot) });
        seenOverall.add(slot);
      }
    }
    function cell(records, id, label, column) {
      const mature = records.filter(x => x.latest >= column.key - (frequency ? 1 : 0));
      let numericTotal = 0;
      let numericCount = 0;
      const misses = [];
      const hits = [];
      for (const record of mature) {
        let matches;
        if (frequency) {
          const count = new Set(record.later.map(x => x.age)).size;
          matches = (q.criteria === 'On' ? count === column.key : count >= column.key) ? record.later : [];
        } else if (q.criteria === 'Streak') {
          matches = Array.from({ length: column.key + 1 }, (_, i) => i).every(i => record.later.some(r => r.age === i)) ? record.later.filter(r => r.age <= column.key) : [];
        } else matches = record.later.filter(r => q.criteria === 'On' ? r.age === column.key : q.criteria === 'On or Before' ? r.age <= column.key : r.age >= column.key);
        if (measure === 'sum' || measure === 'average') matches = matches.filter(r => typeof value(r.e, q.retentionProperty ?? 'Order Value') === 'number');
        if (matches.length) {
          hits.push([record.entry, ...matches.map(match => match.e)]);
          if (measure === 'sum' || measure === 'average') for (const { e } of matches) { numericTotal += value(e, q.retentionProperty ?? 'Order Value'); numericCount++; }
        } else misses.push([record.entry]);
      }
      const result = measure === 'users' ? hits.length : measure === 'sum' || measure === 'average' ? numericCount ? numericTotal / (measure === 'average' ? numericCount : 1) : null : ratio(hits.length, mature.length);
      const m = mark(period, id, column.key, label + ' · ' + column.label, hits, result, measure === 'rate' ? '%' : measure === 'users' ? 'users' : countUnit(measure), hits.length, mature.length,
        records.length && !mature.length ? 'pending' : undefined);
      m.pending = records.length - mature.length;
      m.nonreturners = mark(period, id, 'miss' + column.key, label + ' · No qualifying return · ' + column.label, misses, misses.length, 'users', misses.length, mature.length);
      return m;
    }
    const rows = [];
    const curves = [];
    const overall = records.filter(x => x.overall);
    for (const g of grouped(records, x => x.part)) {
      const source = g.key === 'overall' ? overall : g.entries;
      const cells = columns.map(c => cell(source, g.key, g.label, c));
      const ageIndex = frequency ? Math.max(0, age - 1) : age;
      const total = cells[ageIndex];
      const byBucket = group(source, x => x.slot);
      const trend = entryColumns.map(c => cell(byBucket.get(c.key) ?? [], keyOf(g.key, c.key), g.label + ' · ' + c.label, columns[ageIndex]));
      curves.push({ id: g.key, label: g.label, cells, total, series: trend, overall: g.key === 'overall' });
      for (const [bucket, items] of [...byBucket].sort(([a], [b]) => a - b)) {
        const date = entryColumns[bucket].label;
        const label = date + (g.key === 'overall' ? '' : ' · ' + g.label);
        const id = keyOf(g.key, bucket);
        const size = mark(period, id, 'size', label + ' · Starting users', items.map(x => [x.entry]), items.length, 'users');
        const cells = columns.map(c => cell(items, id, label, c));
        rows.push({ id, label, cells, size, total: cells[ageIndex], overall: g.key === 'overall', groupLabel: g.label });
      }
    }
    return { columns, bucketColumns: entryColumns, rows, curves, total: curves[0].total, series: curves[0].series };
  }

  const evaluators = { insights: evaluateInsights, funnels: evaluateFunnels, flows: evaluateFlows, retention: evaluateRetention };
  const labels = { day: 'Day', week: 'Week', month: '30 days', unique: 'Unique users', total: 'Total events', sessions: 'Sessions',
    sum: 'Property sum', average: 'Property average', rate: 'Conversion rate', count: 'Reached count', time: 'Time to convert', users: 'Unique users',
    overall: 'From first step', previous: 'From previous step', rolling: 'Rolling time', calendar: 'Calendar time (UTC)' };
  const eventName = key => app.dataLabel?.('events', key) ?? key;
  const propName = ref => ref.startsWith('cohort:') ? app.project().cohorts[ref.slice(7)]?.title ?? 'Deleted cohort' :
    ref.startsWith('profile:') ? app.dataLabel?.('profiles', profileFields[ref.slice(8)]) ?? profileFields[ref.slice(8)] : app.dataLabel?.('properties', ref) ?? ref;
  const compareMode = q => q.compare === true ? 'previous' : q.compare?.mode;
  const supportsTime = (type, chart) => type === 'insights' && ['Line', 'Column', 'Bar', 'Metric', 'Table'].includes(chart) ||
    type === 'funnels' && ['Funnel Steps', 'Trends'].includes(chart) || type === 'retention' && chart === 'Trends';
  function evaluate(report, boardFilter) {
    const ctx = context(report, boardFilter);
    const { q } = ctx;
    const dates = range(q, boardFilter);
    const mode = compareMode(q);
    const valid = report.type === 'insights' ? q.slots.some(slot => slot.event) : q.slots.every(slot => slot.event) && q.slots.length >= (report.type === 'flows' ? 1 : 2);
    if (!valid) return { q, dates, valid, marks: new Map() };
    const fn = evaluators[report.type];
    const current = fn(ctx, dates, 'current');
    let prior;
    let priorDates;
    if (['previous', 'week', 'month', 'custom'].includes(mode) && supportsTime(report.type, q.chart)) {
      const shift = mode === 'week' ? 7 : mode === 'month' ? 30 : dates[0] - dates[1] + 1;
      priorDates = mode === 'custom' ? q.compare.range ?? dates.map(day => day + shift) : dates.map(day => day + shift);
      prior = fn(ctx, priorDates, 'prior');
    }
    const marks = new Map();
    function add(m) { if (m) { marks.set(m.key, m); if (m.nonreturners) add(m.nonreturners); } }
    for (const result of [current, prior].filter(Boolean)) {
      add(result.total);
      for (const row of [...result.rows, ...(result.curves ?? [])]) {
        add(row.total); add(row.size);
        for (const m of [...row.cells, ...(row.series ?? []), ...(row.losses ?? [])]) add(m);
      }
      for (const graph of result.graphs ?? []) {
        for (const edge of graph.edges) add(edge.cell);
        for (const node of graph.nodes.flat()) add(node.cell);
      }
    }
    return { valid, q, dates, current, priorDates, prior, marks };
  }
  function reportMembers(rule) { return evidence(evaluate(rule.report, rule.boardFilter).marks.get(rule.markKey) ?? { observations: [] }).ids; }
  function reportMetric(report, filter) {
    const result = evaluate(report, filter?.endDay == null ? filter : { ...filter, asOf: true });
    const m = result.current?.total;
    const q = result.q;
    const label = report.type === 'funnels' ? labels[q.funnelMeasure ?? 'rate'] : report.type === 'retention' ?
      (q.retentionMeasure === 'users' ? 'Retained users' : q.retentionMeasure === 'sum' || q.retentionMeasure === 'average' ? labels[q.retentionMeasure] : 'Retention rate') :
      report.type === 'flows' ? 'Anchor entries' : eventName(q.slots[0]?.event ?? '') || 'Insights';
    return { value: m?.value ?? null, label: label + (m?.unit ? ' (' + m.unit + ')' : ''), series: result.current?.series.map(cell => cell.value) ?? [] };
  }
  const empty = (title, detail) => '<div class="cl-report-empty"><strong>' + h(title) + '</strong><span>' + h(detail) + '</span></div>';
  const button = (name, contents, extra = '') => '<button type="button" data-report-action="' + h(name) + '" data-focus="report:' + h(name) + '" ' + extra + '>' + contents + '</button>';
  const selection = (key, label, choices, selected, extra = '') => '<label class="cl-report-select"><span>' + h(label) + '</span><select data-report-field="' + h(key) + '" data-focus="report:' + h(key) + '" ' + extra + '>' + options(choices, selected) + '</select></label>';
  function options(choices, selected) {
    return choices.map(item => {
      const [value, label] = Array.isArray(item) ? item : [item, labels[item] ?? item];
      return '<option value="' + h(value) + '"' + (String(selected ?? '') === String(value) ? ' selected' : '') + '>' + h(label) + '</option>';
    }).join('');
  }
  const dot = i => '<i class="cl-report-dot" style="--series:' + color(i) + '"></i>';
  function markTitle(m) {
    const suffix = (m.pending ? '; ' + n.format(m.pending) + ' not yet observable' : '') + (m.period === 'prior' ? '; Previous period' : '');
    if (m.funnel) {
      const { countUnit, base, firstCount, previousCount } = m.funnel;
      const percent = (denominator, from) => denominator
        ? '; ' + n.format(ratio(m.numerator, denominator)) + '% from ' + from + ' (' + n.format(m.numerator) + ' of ' + n.format(denominator) + ')'
        : '; no eligible ' + countUnit + ' at ' + from;
      const stepDetail = firstCount == null ? percent(m.denominator, base) : previousCount == null
        ? '; first step, the denominator for overall conversion' : percent(previousCount, 'previous step') + percent(firstCount, 'first step');
      return m.label + '; ' + n.format(m.numerator) + ' ' + countUnit + ' reached' + stepDetail +
        (m.unit === 'min' && m.value != null ? '; ' + format(m) + ' average from ' + base : '') + suffix;
    }
    if (String(m.column).startsWith('loss')) {
      return m.label + '; ' + n.format(m.numerator) + ' ' + m.unit + ' dropped off; ' + n.format(m.denominator) + ' reached previous step' + suffix;
    }
    return m.label + ' · ' + format(m) + (m.numerator != null ? ' · ' + m.numerator + ' / ' + m.denominator : '') + suffix;
  }
  function markAttrs(m, selected, source) {
    return 'data-mark="' + h(m.key) + '" data-focus="report:' + source + ':' + h(m.key) + '" aria-label="' + h(markTitle(m)) + '" aria-pressed="' + (selected === m.key) + '" title="' + h(markTitle(m)) + '"';
  }
  function cellButton(m, ui, source = 'table', content = '', extra = '') {
    if (!m) return '—';
    return '<button type="button" class="cl-report-cell hid-data-cell-action" ' + markAttrs(m, ui.selected, source) + ' ' + extra + '>' + (content || format(m)) + '</button>';
  }
  function svgMark(shape, m, ui, props, id = 'plot') {
    return '<' + shape + ' ' + props + (ui.preview ? '' : ' role="button" tabindex="0" ' + markAttrs(m, ui.selected, id)) + '><title>' + h(markTitle(m)) + '</title></' + shape + '>';
  }
  function axis(max, unit, w, height, left, top) {
    return Array.from({ length: 5 }, (_, i) => {
      const y = top + i * height / 4;
      return '<line class="cl-report-grid" x1="' + left + '" x2="' + (w - 12) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (left - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + n.format(max * (4 - i) / 4) + (unit === '%' ? '%' : '') + '</text>';
    }).join('');
  }
  function scaleFor(marks, unit) {
    if (unit === '%') return 100;
    const max = Math.max(0, ...marks.map(m => m?.value ?? 0));
    const step = max >= 100 ? 20 : max >= 20 ? 10 : max >= 4 ? 4 : 1;
    return Math.max(step, Math.ceil(max / step) * step);
  }
  function svg(title, width, height, contents, type = '') {
    return '<svg class="cl-report-svg ' + type + '" viewBox="0 0 ' + width + ' ' + height + '" aria-label="' + h(title) + '">' + contents + '</svg>';
  }
  function trend(rows, columns, ui, chart = 'Line') {
    const series = rows.filter(row => !ui.hidden.has(row.visibilityId ?? row.id));
    if (!series.length || !columns.length) return empty('No series shown', 'Select a series in the legend to plot it.');
    const indices = columns.map((_, i) => i).filter(i => !ui.zoom || (i >= ui.zoom[0] && i <= ui.zoom[1]));
    if (!indices.length) return empty('No points in view', 'Reset zoom to see the full period.');
    const width = 820, height = 294, top = 18, left = 54, plotHeight = 234, plotWidth = width - left - 26;
    const unit = series.find(row => row.cells.some(m => m.value != null))?.cells.find(m => m.value != null)?.unit;
    const max = scaleFor(series.flatMap(s => indices.map(i => s.cells[i])), unit);
    const x = i => left + (i + .5) * plotWidth / indices.length;
    const y = m => top + plotHeight * (1 - (m.value ?? 0) / max);
    const labels = indices.map((column, i) => (i % Math.ceil(indices.length / 10) === 0 || i === indices.length - 1)
      ? '<text x="' + x(i) + '" y="274" text-anchor="middle">' + h(columns[column].label) + '</text>' : '').join('');
    const graphic = series.map(row => {
      const style = color(row.colorIndex);
      const points = indices.map(i => row.cells[i]);
      if (chart === 'Column') {
        const bar = Math.max(2, Math.min(30, plotWidth / indices.length / (series.length + 1)));
        return points.map((m, i) => m?.value != null ? svgMark('rect', m, ui, 'x="' + (x(i) - series.length * bar / 2 + series.indexOf(row) * bar) + '" y="' + y(m) + '" width="' + Math.max(1, bar - 1) + '" height="' + Math.max(1, top + plotHeight - y(m)) + '" fill="' + style + '" rx="2"') : '').join('');
      }
      let path = '';
      let connected = false;
      for (const [i, m] of points.entries()) {
        if (m?.value == null) { connected = false; continue; }
        path += (connected ? ' L' : ' M') + x(i) + ' ' + y(m);
        connected = true;
      }
      return '<path fill="none" stroke="' + style + '" stroke-width="2.5" d="' + path + '"' + (row.prior ? ' stroke-dasharray="6 4"' : '') + '/>' + points.map((m, i) => m?.value != null ? svgMark('circle', m, ui, 'cx="' + x(i) + '" cy="' + y(m) + '" r="' + (points.length > 30 ? 2.6 : 4) + '" fill="white" stroke="' + style + '" stroke-width="2"') : '').join('');
    }).join('');
    return svg('Trend', width, height, axis(max, unit, width, plotHeight, left, top) + labels + graphic, 'cl-report-trend');
  }
  function funnelPlot(rows, columns, ui) {
    const visible = rows.filter(row => !ui.hidden.has(row.visibilityId ?? row.id));
    if (!visible.length) return empty('No segments shown', 'Select a segment in the legend to plot it.');
    const width = Math.max(820, columns.length * 157), height = 310, top = 30, left = 56, plotHeight = 231;
    const unit = visible[0].total.unit;
    const max = scaleFor(visible.flatMap(row => row.cells), unit);
    const colWidth = (width - left - 16) / columns.length;
    const bar = Math.min(88, (colWidth - 30) / visible.length);
    const chart = columns.map((c, i) => {
      const x = left + (i + .5) * colWidth;
      const texts = '<text x="' + x + '" y="284" text-anchor="middle">' + (i + 1) + ' · ' + h(eventName(c.label)) + '</text>';
      return texts + visible.map((row, j) => {
        const m = row.cells[i];
        const c = color(row.colorIndex);
        const previous = row.cells[Math.max(0, i - 1)];
        const value = m.value ?? 0;
        const baseline = Math.max(previous.value ?? 0, value);
        const y = top + plotHeight * (1 - value / max);
        const bY = top + plotHeight * (1 - baseline / max);
        const bX = x - visible.length * bar / 2 + j * bar;
        const pale = row.losses[i] && unit !== 'min' && !row.prior && y - bY > 1 ? svgMark('rect', row.losses[i], ui, 'x="' + bX + '" y="' + bY + '" width="' + (bar - 4) + '" height="' + (y - bY) + '" fill="' + c + '" fill-opacity=".19" rx="3"', 'loss') : '';
        const body = svgMark('rect', m, ui, 'x="' + bX + '" y="' + y + '" width="' + (bar - 4) + '" height="' + Math.max(2, top + plotHeight - y) + '" fill="' + c + '" fill-opacity="' + (row.prior ? '.45' : '1') + '" rx="3"');
        const tag = ratio(m.numerator, m.funnel.previousCount);
        const tagX = bX + (bar - 4) / 2;
        const caption = n.format(m.numerator);
        const sub = i > 0 && bar >= 44 && tag != null ? unit === 'min' ? format(m) : n.format(tag) + '%' : '';
        const tagText = (text, y, extraClass = '') => '<text aria-hidden="true" class="cl-report-bar-tag' + extraClass +
          '" x="' + tagX + '" y="' + y + '" text-anchor="middle">' + text + '</text>';
        const countTag = bar >= Math.max(17, caption.length * 7) ? tagText(caption, y - (sub ? 16 : 6)) : '';
        const measureTag = countTag && sub ? tagText(sub, y - 5, ' cl-report-bar-subtag') : '';
        return pale + body + countTag + measureTag;
      }).join('');
    }).join('');
    const plot = svg('Funnel Steps', width, height, axis(max, unit, width, plotHeight, left, top) + chart, 'cl-report-funnel');
    return '<div class="cl-report-scroll cl-report-funnel-scroll hid-data-scroll" style="--funnel-plot-width:' + width + 'px">' + plot + '</div>';
  }
  function totalBars(rows, ui, metric = false) {
    const visible = rows.filter(r => !ui.hidden.has(r.visibilityId ?? r.id));
    if (!visible.length) return empty('No series shown', 'Select a series in the legend to plot it.');
    const max = scaleFor(visible.map(r => r.total), visible[0].total.unit);
    return '<div class="cl-report-totals' + (metric ? ' cl-report-kpis' : '') + '">' + visible.map(row => {
      const m = row.total;
      const indicator = metric ? '' : '<i style="--extent:' + ((m.value ?? 0) / max * 100) + '%;--series:' + color(row.colorIndex) + '"></i>';
      const data = dot(row.colorIndex) + '<span>' + h(row.label) + '</span>' + indicator + '<strong>' + format(m) + '<small>' + (m.unit === '%' ? '' : h(m.unit)) + '</small></strong>';
      return ui.preview ? '<div class="cl-report-total">' + data + '</div>' : '<button type="button" class="cl-report-total" ' + markAttrs(m, ui.selected, 'summary') + '>' + data + '</button>';
    }).join('') + '</div>';
  }
  function sankey(graphs, ui) {
    if (!graphs.some(g => g.size)) return empty('No paths in this scope', 'Try another anchor, date range or filter.');
    return graphs.filter(g => g.size).map(graph => {
      const width = Math.max(660, graph.nodes.length * 194), height = 302;
      const maxRows = Math.max(...graph.nodes.map(col => col.length));
      const scale = (height - 54 - (maxRows - 1) * 10) / graph.size;
      const nodes = graph.nodes.map((col, i) => {
        let y = 35;
        const x = 12 + i * (width - 158) / Math.max(1, graph.nodes.length - 1);
        return col.map(node => {
          const bar = node.cell.value * scale;
          const geometry = { ...node, x, y, bar, incoming: 0, outgoing: 0 };
          y += bar + 10;
          return geometry;
        });
      });
      const edges = graph.edges.map(edge => {
        const a = nodes[edge.i - 1].find(node => node.name === edge.a);
        const b = nodes[edge.i].find(node => node.name === edge.b);
        const w = edge.cell.value * scale;
        const ax = a.x + 131, bx = b.x;
        const ay = a.y + a.outgoing, by = b.y + b.incoming;
        const mid = (ax + bx) / 2;
        a.outgoing += w; b.incoming += w;
        const d = 'M' + ax + ',' + ay + ' C' + mid + ',' + ay + ' ' + mid + ',' + by + ' ' + bx + ',' + by +
          ' L' + bx + ',' + (by + w) + ' C' + mid + ',' + (by + w) + ' ' + mid + ',' + (ay + w) + ' ' + ax + ',' + (ay + w) + ' Z';
        const selectedPath = ui.pathSelection;
        const highlighted = selectedPath && edge.cell.observations.some(events => events.some(e => selectedPath.has(e.id)));
        return svgMark('path', edge.cell, ui, 'd="' + d + '" fill="' + (edge.b === 'Drop-off' || edge.b === 'Pending' ? '#b3afc1' : '#8c68df') + '" fill-opacity="' + (highlighted ? '.64' : selectedPath ? '.13' : '.32') + '"');
      }).join('');
      const bodies = nodes.map((col, i) => {
        const x = col[0].x;
        const head = '<text x="' + x + '" y="18">' + (i === graph.before ? 'Anchor' : i < graph.before ? 'Before ' + (graph.before - i) : 'Step +' + (i - graph.before)) + '</text>';
        return head + col.map(node => {
          const faded = ['Drop-off', 'Pending', 'No previous event', 'Direct', 'Other events'].includes(node.name);
          const rect = svgMark('rect', node.cell, ui, 'x="' + node.x + '" y="' + node.y + '" width="131" height="' + Math.max(1, node.bar) + '" rx="4" fill="' + (faded ? '#ece9f2' : '#dfd1fc') + '" stroke="' + (faded ? '#d2cddc' : '#b295ee') + '"', 'node');
          const label = node.name.length > 22 ? node.name.slice(0, 20) + '…' : node.name;
          return rect + (node.bar > 13 ? '<text class="cl-report-flow-label" x="' + (node.x + 6) + '" y="' + (node.y + 12) + '">' + h(label) + '</text>' : '') +
            (node.bar > 27 ? '<text class="cl-report-flow-count" x="' + (node.x + 6) + '" y="' + (node.y + 25) + '">' + n.format(node.cell.value) + ' · ' + n.format(ratio(node.cell.value, graph.size)) + '%</text>' : '');
        }).join('');
      }).join('');
      return '<section class="cl-report-flow-lane"><div><strong>' + h(graph.label) + '</strong><span>' + n.format(graph.size) + ' anchor entries</span></div><div class="cl-report-scroll hid-data-scroll">' + svg('Weighted paths around anchor', width, height, edges + bodies, 'cl-report-sankey') + '</div></section>';
    }).join('');
  }

  function composition(rows, overall, ui) {
    const measures = distinct(rows.map(row => row.total.unit));
    const count = rows.reduce((sum, row) => sum + (row.total.value ?? 0), 0);
    if (rows.some(row => row.overall) || measures.length !== 1 || !count || Math.abs(count - (overall?.value ?? 0)) > 1e-7 ||
      rows.some(row => row.total.value < 0 || row.total.unit === 'property average')) {
      return empty('No additive segments to plot', 'Use one metric and a breakdown whose segments form a whole. Overlapping groups and averages are available in Bar or Table.');
    }
    let start = 0;
    const point = (radius, angle) => [185 + radius * Math.cos(angle - Math.PI / 2), 130 + radius * Math.sin(angle - Math.PI / 2)].join(',');
    const slices = rows.map(row => {
      const portion = row.total.value / count;
      const angle = portion * (2 * Math.PI - 1e-6);
      const end = start + angle;
      const flag = angle > Math.PI ? 1 : 0;
      const d = 'M' + point(99, start) + ' A99,99 0 ' + flag + ',1 ' + point(99, end) + ' L' + point(52, end) +
        ' A52,52 0 ' + flag + ',0 ' + point(52, start) + ' Z';
      start = end;
      return portion && !ui.hidden.has(row.id) ? svgMark('path', row.total, ui, 'd="' + d + '" fill="' + color(row.colorIndex) + '" stroke="white" stroke-width="1.5"') : '';
    }).join('');
    const center = '<text x="185" y="126" text-anchor="middle" class="cl-report-pie-total">' + n.format(count) + '</text>' +
      '<text x="185" y="144" text-anchor="middle">' + h(overall.unit) + '</text>';
    return '<div class="cl-report-composition">' + svg('Composition by segment', 370, 264, slices + center) + '</div>';
  }

  function plotRows(report, result) {
    const { current, prior, q } = result;
    const colorIndex = new Map();
    function project(data, isPrior) {
      if (!data) return [];
      const source = report.type === 'retention' ? data.curves : data.rows;
      const filtered = source.filter(row => !q.breakdown || !row.overall || source.length === 1);
      return filtered.map(row => {
        if (!colorIndex.has(row.id)) colorIndex.set(row.id, colorIndex.size);
        return { ...row, id: isPrior ? row.id + ':prior' : row.id, visibilityId: row.id, prior: isPrior, colorIndex: colorIndex.get(row.id),
          label: row.label + (isPrior ? ' · Previous' : ''), cells: q.chart === 'Trends' ? row.series : row.cells };
      });
    }
    return [...project(current, false), ...project(prior, true)];
  }
  function chart(report, result, ui) {
    if (!result.valid) return empty('Build your ' + names[report.type] + ' report', 'Choose events in Query to see results.');
    const { q, current } = result;
    if (report.type === 'flows') return q.chart === 'Top Paths'
      ? totalBars([...current.rows].sort((a, b) => b.total.value - a.total.value).slice(0, q.flowRows ?? 4).map((row, i) => ({ ...row, colorIndex: i })), ui)
      : sankey(current.graphs, ui);
    const rows = plotRows(report, result);
    if (q.chart === 'Table') return ui.preview ? totalBars(rows, ui) : '';
    if (q.chart === 'Pie') return composition(rows, current.total, ui);
    if (q.chart === 'Metric' || q.chart === 'Bar') return totalBars(rows, ui, q.chart === 'Metric');
    if (q.chart === 'Funnel Steps') return funnelPlot(rows, current.columns, ui);
    return trend(rows, q.chart === 'Trends' ? current.bucketColumns : current.columns, ui, q.chart);
  }

  function reportPreview(report, boardFilter, {legend = false} = {}) {
    const result = evaluate(report, boardFilter);
    const total = result.current?.total;
    const meta = total ? '<strong>' + format(total) + ' ' + (total.unit === '%' ? '' : h(total.unit)) + '</strong><span>' + h(rangeLabel(result.dates)) + '</span>' : '';
    const series = legend && result.valid && report.type !== 'flows' ? plotRows(report, result).filter(row => !row.prior) : [];
    const key = series.length ? `<div class="cl-report-legend">${series.map(row => `<span>${dot(row.colorIndex)} ${h(row.label)}</span>`).join('')}</div>` : '';
    return '<div class="cl-report-preview"><div class="cl-report-preview-meta">' + meta + '</div>' + key + chart(report, result, { hidden: new Set(), preview: true }) + '</div>';
  }

  function delta(m, baseline, relative) {
    if (m?.value == null || baseline?.value == null || !baseline.value) return '';
    const amount = relative ? (m.value - baseline.value) * 100 / baseline.value : m.value * 100 / baseline.value;
    return '<span class="cl-report-delta" title="' + (relative ? 'Percent change over baseline' : 'Share of overall') + '">' + (relative && amount > 0 ? '+' : '') + n.format(amount) + '%</span>';
  }
  function table(report, result, ui) {
    if (!result.valid) return '';
    const { q, current, prior } = result;
    const flows = report.type === 'flows', funnels = report.type === 'funnels', retention = report.type === 'retention';
    const pinned = funnels ? ' class="hid-data-pinned-column"' : '';
    const pinnedTotal = funnels ? ' class="hid-data-pinned-column cl-report-pinned-total"' : '';
    const mode = compareMode(q);
    const timeMode = q.chart === 'Trends';
    const columns = timeMode && funnels ? current.bucketColumns : current.columns;
    const previousById = new Map(prior?.rows.map(row => [row.id, row]));
    const baselineByMeasure = new Map();
    for (const row of current.rows) if (row.overall) baselineByMeasure.set(funnels ? 'all' : row.label.split(' · ').slice(0, 2).join(' · '), row.total);
    const segmentBaseline = mode === 'segment' ? current.rows.filter(row => row.groupLabel === q.compare.segment) : [];
    const list = current.rows.map(row => ({ ...row, prior: previousById.get(row.id) }));
    if (prior) for (const row of prior.rows) if (!list.some(current => current.id === row.id)) list.push({ ...row, onlyPrior: true });
    const search = ui.search.trim().toLowerCase();
    let rows = list.filter(row => (row.label + ' ' + row.groupLabel).toLowerCase().includes(search));
    if (ui.sort) rows = [...rows].sort((a, b) => {
      const get = row => ui.sort === 'label' ? row.label : ui.sort === 'total' ? row.total?.value : (timeMode && funnels ? row.series : row.cells)[Number(ui.sort)]?.value;
      const da = get(a), db = get(b);
      if (typeof da === 'number' && typeof db === 'number') return (da - db) * ui.order;
      return (String(da ?? '').localeCompare(String(db ?? ''), 'en', { numeric: true })) * ui.order;
    });
    const sortButton = (key, label) => button('sort:' + key, h(label) + (ui.sort === key ? (ui.order > 0 ? ' ↑' : ' ↓') : ' ↕'));
    const segmentColors = new Map(plotRows(report, result).filter(row => !row.prior).map(row => [row.id, row.colorIndex]));
    const head = sortButton('label', flows ? 'Path' : retention ? 'Entry cohort' : 'Series');
    const totalHead = flows ? 'Entries' : funnels ? 'Total conv.' : retention ? 'Selected age' : 'Total';
    const bodies = rows.map(row => {
      const m = row.total;
      const priorM = row.prior?.total;
      const activeCells = funnels && timeMode ? row.series : row.cells;
      const priorCells = funnels && timeMode ? row.prior?.series : row.prior?.cells;
      const measureKey = row.label.split(' · ').slice(0, 2).join(' · ');
      const baseline = priorM ?? segmentBaseline.find(candidate => funnels || candidate.label.startsWith(measureKey + ' · '))?.total ??
        (mode === 'overall' ? baselineByMeasure.get(funnels ? 'all' : measureKey) : null);
      const values = columns.map((c, i) => {
        const cell = activeCells[i];
        const pale = retention && cell ? (cell.status === 'pending' ? ' class="cl-report-pending"' : ' style="--heat:' + Math.min(.65, .05 + (ratio(cell.numerator, cell.denominator) ?? 0) / 160) + '" class="cl-report-heat"') : '';
        const step = cell?.funnel?.previousCount;
        const stepRate = step == null ? null : ratio(cell.numerator, step);
        const reading = cell?.funnel && !timeMode ? '<b>' + n.format(cell.numerator) + '</b>' +
          (step == null ? '' : ' <small>' + (q.funnelMeasure === 'time' ? format(cell) : stepRate == null ? '—' : n.format(stepRate) + '% from previous') + '</small>') : '';
        const loss = funnels && !timeMode && i ? cellButton(row.losses[i], ui, 'table-loss', '<small>−' + row.losses[i].value + ' dropped' + (row.losses[i].pending ? ' · ' + row.losses[i].pending + ' pending' : '') + '</small>') : '';
        return '<td' + pale + '>' + cellButton(cell, ui, 'table', reading) + loss + (priorCells?.[i] ? '<span class="cl-report-prior">' + cellButton(priorCells[i], ui, 'table', '<small>' + format(priorCells[i]) + ' prior</small>') + '</span>' : '') + '</td>';
      }).join('');
      const swatch = segmentColors.has(row.id) ? dot(segmentColors.get(row.id)) : '';
      return '<tr' + (row.overall ? ' class="cl-report-overall"' : '') + '><th scope="row"' + pinned + '>' + swatch + h(row.label) + (row.onlyPrior ? ' · Previous' : '') +
        (flows && q.breakdown ? '<small>' + h(row.groupLabel) + '</small>' : '') + '</th>' + (retention ? '<td>' + cellButton(row.size, ui) + '</td>' : '') +
        '<td' + pinnedTotal + '>' + cellButton(m, ui) + (priorM ? '<span class="cl-report-prior">' + cellButton(priorM, ui, 'table', '<small>' + format(priorM) + ' prior</small>') + '</span>' : '') +
        (flows ? '<small>' + n.format(ratio(m.value, m.denominator)) + '% of anchors</small>' : (mode === 'overall' || mode === 'segment' || q.compare?.display === 'change') ? delta(m, baseline, mode !== 'overall') : '') + '</td>' +
        (row.average != null ? '<td>' + n.format(row.average) + '</td>' : '') + values + '</tr>';
    }).join('');
    const width = funnels ? ' style="--funnel-step-count:' + columns.length + '"' : '';
    return '<div class="cl-report-scroll hid-data-scroll" tabindex="0" aria-label="' + names[report.type] + ' data table"' + width + '><table class="cl-report-table hid-data-table hid-data-tabular"><thead><tr><th' + pinned + '>' + head + '</th>' +
      (retention ? '<th>Size</th>' : '') + '<th' + pinnedTotal + '>' + sortButton('total', totalHead) + '</th>' + (q.chart === 'Table' && report.type === 'insights' ? '<th>Average</th>' : '') +
      columns.map((c, i) => '<th>' + sortButton(i, funnels && !timeMode ? (i + 1) + ' · ' + eventName(c.label) : c.label) + '</th>').join('') + '</tr></thead><tbody>' +
      (bodies || '<tr><td colspan="' + (columns.length + 4) + '">No matching rows</td></tr>') + '</tbody></table></div>';
  }

  function profileValue(user, field) {
    return user && (app.profileValues ? app.profileValues(user)[profileFields[field] ?? field] : user[field]);
  }
  const propertyChoices = (selected = '') => [
    ...(app.dataChoices?.('properties', selected) ?? app.properties).map(key => [key, 'Event · ' + propName(key)]),
    ...Object.keys(profileFields).map(key => ['profile:' + key, 'Profile · ' + propName('profile:' + key)]),
  ];
  const cohortChoices = () => Object.values(app.project().cohorts).map(cohort => ['cohort:' + cohort.id, 'Cohort · ' + cohort.title]);
  function filterName(filter) {
    if (filter.firstEver) return 'First Time Ever';
    const prop = filter.cohortId ? 'cohort:' + filter.cohortId : filter.property;
    const op = filter.operator ?? 'is';
    return propName(prop) + ' ' + (filter.cohortId ? (op === 'is not' ? '· not a member' : '· member') : op + (op.endsWith(' set') ? '' : ' ' + (filter.value === '' ? '(empty string)' : String(filter.value))));
  }
  function queryControls(report, q, tab) {
    const type = report.type;
    const isInsight = type === 'insights', isFunnel = type === 'funnels', isFlow = type === 'flows', isRetention = type === 'retention';
    const chartOptions = tab === 'chart' ? '<div class="cl-report-query-section"><h2>Visualization</h2>' + selection('chart', 'Chart type', modes[type], q.chart) +
      (!isFlow ? selection('interval', isRetention ? 'Elapsed interval' : 'Time grain', Object.keys(spans), q.interval) : '') +
      (isFunnel ? selection('rateBase', 'Funnel step rates', ['overall', 'previous'], q.rateBase ?? 'overall') : '') +
      (isRetention ? selection('retentionAge', 'Selected age', Array.from({ length: 13 }, (_, i) => i), q.retentionAge) : '') +
      '<p>Series selections, table search and zoom change what you see, not who qualifies.</p></div>' : '';
    if (chartOptions) return chartOptions;
    const behavior = isInsight ? 'Metrics' : isFunnel ? 'Steps' : isFlow ? 'Anchors' : 'Retention events';
    const slots = q.slots.map((slot, i) => {
      const label = isInsight ? String.fromCharCode(65 + i) : (i + 1);
      const role = isRetention ? (i ? 'Then did' : 'Did') : isFlow ? (i ? 'Then passes through' : 'Anchor event') : isFunnel ? 'Step ' + label : 'Metric ' + label;
      const min = isInsight || isFlow ? 1 : 2;
      return '<div class="cl-report-slot"><div class="cl-report-slot-head"><span class="cl-report-token">' + label + '</span><span>' + role + '</span></div><div class="cl-report-slot-control">' +
        button('event:' + i, h(slot.event ? eventName(slot.event) : 'Select an event') + ' <span aria-hidden="true">⌄</span>', 'aria-label="' + role + ': ' + h(slot.event ? eventName(slot.event) : 'Select an event') + '"') +
        button('slot-menu:' + i, '⋯', 'aria-label="' + role + ' actions"') + '</div>' +
        (isInsight ? selection('measure:' + i, 'Measured as', ['unique', 'total', 'sessions', 'sum', 'average'], slot.measure ?? q.aggregation) +
          (['sum', 'average'].includes(slot.measure ?? q.aggregation) ? selection('property:' + i, 'Numeric property', ['Order Value'], slot.property ?? 'Order Value') : '') : '') +
        slot.filters.map((filter, j) => '<div class="cl-report-filter-chip">' + button('filter:' + i + ':' + j, h(filterName(filter))) + button('remove-filter:' + i + ':' + j, '×', 'aria-label="Remove ' + h(filterName(filter)) + '"') + '</div>').join('') +
        '<div class="cl-report-slot-tools">' + button('filter:' + i + ':new', '+ Filter ' + (isInsight ? 'metric' : isFunnel ? 'step' : 'event')) +
        (!isRetention && q.slots.length > min ? button('remove-slot:' + i, 'Remove', 'aria-label="Remove ' + role + '"') : '') + '</div></div>';
    }).join('');
    const window = '<div class="cl-report-inline">' + button('window', '◷ ' + q.window + ' ' + h(q.windowUnit), 'aria-label="Conversion window: ' + q.window + ' ' + h(q.windowUnit) + '"') + '</div>';
    const stepList = q.slots.map((slot, i) => [i, (i + 1) + ' · ' + (slot.event ? eventName(slot.event) : 'Select event')]);
    const counts = [['unique', 'Unique users'], ['total', isFlow ? 'Total traversals' : 'Total attempts'], ['sessions', 'Sessions']];
    const numberChoices = (min, max) => Array.from({ length: max - min + 1 }, (_, i) => min + i);
    const advanced = isFunnel ? '<div class="cl-report-query-section"><h2>Conversion</h2>' + window +
      selection('aggregation', 'Counting method', counts, q.aggregation) + selection('funnelMeasure', 'Measurement', ['rate', 'count', 'time'], q.funnelMeasure ?? 'rate') +
      '<details class="cl-report-details"><summary>Advanced settings</summary>' + selection('from', 'From step', stepList.slice(0, -1), q.from ?? 0) +
      selection('to', 'To step', stepList.slice(1), q.to ?? q.slots.length - 1) + selection('attribution', 'Filter and breakdown by step', stepList, q.attribution ?? 0) +
      selection('hold', 'Hold property constant', [['', 'None'], ...propertyChoices()], q.hold) + '</details></div>' : isFlow ? '<div class="cl-report-query-section"><h2>Path settings</h2>' +
      selection('before', 'Steps before anchor', numberChoices(0, 5), q.before ?? (q.direction === 'after' ? 0 : q.pathSteps)) +
      selection('after', 'Steps after anchor', numberChoices(0, 5), q.after ?? (q.direction === 'before' ? 0 : q.pathSteps)) +
      (q.slots.length > 1 ? selection('between', 'Steps between anchors', numberChoices(0, 4), q.between ?? 1) + window + selection('hold', 'Hold property constant', [['', 'None'], ...propertyChoices()], q.hold) : '') +
      selection('aggregation', 'Count by', counts, q.aggregation) + selection('flowRows', 'Rows of events', numberChoices(2, 8), q.flowRows ?? 4) +
      button('hide-events', 'Hide Events' + (q.hiddenEvents?.length ? ' · ' + q.hiddenEvents.length : '')) + '</div>' : isRetention ? '<div class="cl-report-query-section"><h2>Return behavior</h2>' +
      selection('retentionMode', 'Analysis', ['Retention', 'Frequency'], q.retentionMode ?? 'Retention') +
      selection('criteria', 'Return criterion', q.retentionMode === 'Frequency' ? [['On', 'Exactly'], ['On or After', 'At least']] : ['On', 'On or After', 'On or Before', 'Streak'], q.criteria) +
      selection('interval', 'Each', Object.keys(spans), q.interval) + selection('retentionClock', 'Start of interval', ['rolling', 'calendar'], q.retentionClock ?? 'rolling') +
      selection('retentionMeasure', 'Measurement', [['rate', 'Retention rate'], 'users', 'sum', 'average'], q.retentionMeasure ?? 'rate') +
      (['sum', 'average'].includes(q.retentionMeasure) ? selection('retentionProperty', 'Numeric return property', ['Order Value'], q.retentionProperty ?? 'Order Value') : '') +
      selection('retentionAge', 'Selected age', numberChoices(q.retentionMode === 'Frequency' ? 1 : 0, 12), q.retentionAge) + '</div>' : '';
    const filterChips = q.filters.map((filter, i) => '<div class="cl-report-filter-chip">' +
      (i ? '<span class="cl-report-join">' + h(filter.join ?? 'AND') + '</span>' : '') + button('filter:global:' + i, h(filterName(filter))) +
      button('remove-filter:global:' + i, '×', 'aria-label="Remove ' + h(filterName(filter)) + '"') + '</div>').join('');
    return '<div class="cl-report-query-section"><h2>' + behavior + '</h2>' + slots +
      (!isRetention ? button('add-slot', '+ ' + (isInsight ? 'Add Metric' : isFunnel ? 'Add Step' : 'Add Anchor'), q.slots.length >= (isInsight ? 6 : isFunnel ? 8 : 4) ? 'disabled' : '') : '') + '</div>' + advanced +
      '<div class="cl-report-query-section"><h2>Filter</h2>' + filterChips + button('filter:global:new', '+ Filter') + '</div>' +
      '<div class="cl-report-query-section"><h2>Breakdown</h2>' + selection('breakdown', 'Group by', [['', 'None'], ...propertyChoices(), ...cohortChoices()], q.breakdown) +
      (isInsight && q.breakdown && !q.breakdown.startsWith('cohort:') ? selection('breakdown2', 'Then group by', [['', 'None'], ...propertyChoices().filter(([key]) => key !== q.breakdown)], q.breakdown2) : '') + '</div>';
  }

  const uiByVisit = new Map();
  const actorId = () => app.actor().id;
  const canCreateReport = () => app.actor().role !== 'Consumer';
  const canModifyReport = saved => canCreateReport() && (!saved || app.canEditReport(saved));
  const draftKey = id => keyOf('report', actorId(), id);
  function newReport(type, destination = {}) {
    if (!Object.hasOwn(names, type)) return;
    if (!canCreateReport()) return app.notify('Your project role does not allow creating reports.');
    const params = typeof destination === 'string' ? { boardId: destination } : destination;
    const id = app.id('report');
    const query = { ...defaultQuery(type), ...params.query };
    if (params.ids) query.candidateIds = params.ids;
    app.setDraft(draftKey(id), { id, title: 'Untitled ' + names[type], type, query, boardId: params.boardId, insertAt: params.index });
    app.go('report', id, params);
  }
  function activeReport(route) {
    const saved = app.project().reports[route.id];
    const id = route.id ?? 'new-' + (route.params?.type ?? 'insights');
    const draft = canModifyReport(saved) ? app.draft(draftKey(id)) : undefined;
    if (draft || saved) return { report: draft ?? saved, draft, saved };
    if (!canCreateReport() || route.id || !route.params?.type || !Object.hasOwn(names, route.params.type)) return {};
    const type = route.params.type;
    return { report: { id, title: 'Untitled ' + names[type], type, boardId: route.params.boardId,
      query: { ...defaultQuery(type), ...route.params.query, candidateIds: route.params.ids } } };
  }
  function inherited(route) {
    const board = app.project().boards[route.params?.boardId];
    return route.params?.boardFilter ?? board?.filter;
  }
  function reportExport(report, result) {
    if (!result.valid) return app.notify('Choose the report events before exporting.');
    const rows = [['Report', 'Period', 'Result', 'Value', 'Unit', 'Numerator', 'Denominator', 'Status']];
    for (const m of result.marks.values()) rows.push([report.title, m.period, m.label, m.value, m.unit, m.numerator, m.denominator, m.status]);
    app.csv(report.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') + '.csv', rows);
  }
  function exportReport() {
    const route = app.route();
    if (route?.view !== 'report') return app.notify('Open a report before exporting.');
    const { report } = activeReport(route);
    if (report) reportExport(report, evaluate(report, inherited(route)));
  }
  function openDate(q, result, commit, comparing = false) {
    const initial = comparing ? result.priorDates ?? result.dates.map(day => day + result.dates[0] - result.dates[1] + 1) : q.fixed ?? result.dates;
    app.dialog(comparing ? 'Compare to custom period' : 'Custom date range',
      '<label>From<input type="date" name="start" max="' + app.date() + '" required value="' + app.date(initial[0]) + '"></label><label>Through<input type="date" name="end" max="' + app.date() + '" required value="' + app.date(initial[1]) + '"></label><p>Dates are inclusive and use UTC.</p>', data => {
        const start = dayNumber(data.get('start')), end = dayNumber(data.get('end'));
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < end || end < 0) return 'Set an inclusive date range ending on or before today.';
        if (start - end > 365) return 'Choose no more than 366 days in this local project.';
        commit([start, end]);
      }, 'Apply');
  }
  function openEvent(slot, onPick) {
    const catalog = app.dataChoices?.('events', slot.event) ?? app.eventNames;
    const choices = distinct(['Any Event', ...catalog.map(value => typeof value === 'string' ? value : value.key ?? value.raw ?? value.name).filter(Boolean), slot.event].filter(Boolean));
    const list = entries => options([['', 'Choose an event'], ...entries.map(e => [e, eventName(e) === e ? e : eventName(e) + ' · ' + e])], slot.event);
    app.dialog('Select an event', '<label>Search events<input type="search" name="search" placeholder="Search by event name" autofocus></label>' +
      '<label>Event<select name="event" required size="8">' + list(choices) + '</select></label>', data => {
      if (!data.get('event')) return 'Select an event.';
      onPick(data.get('event'));
    }, 'Select');
    const dialog = document.querySelector('#action-dialog');
    const search = dialog.querySelector('[name="search"]');
    const select = dialog.querySelector('[name="event"]');
    search.addEventListener('input', () => {
      const query = search.value.toLowerCase().trim();
      select.innerHTML = list(choices.filter(e => (e + ' ' + eventName(e)).toLowerCase().includes(query)));
      if (select.options.length === 2) select.selectedIndex = 1;
    });
    search.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') { event.preventDefault(); select.focus(); }
    });
    select.addEventListener('dblclick', () => { if (select.value) select.form.requestSubmit(); });
  }
  function openFilter(initial, allowJoin, onPick) {
    const reference = initial?.firstEver ? 'first' : initial?.cohortId ? 'cohort:' + initial.cohortId : initial?.property;
    const choices = [['', 'Choose a property'], ...propertyChoices(reference), ...cohortChoices(), ['first', 'Event · First Time Ever']];
    const join = allowJoin ? '<label>Combine with previous<select name="join">' + options(['AND', 'OR'], initial?.join ?? 'AND') + '</select></label>' : '';
    app.dialog(initial ? 'Edit filter' : 'Add filter', '<label>Property or cohort<select name="property" required>' + options(choices, reference) + '</select></label>' +
      '<div data-filter-operand></div>' + join, data => {
      const ref = data.get('property');
      const operator = data.get('operator') ?? 'is';
      const join = data.get('join') ?? 'AND';
      if (!ref) return 'Choose a property or cohort.';
      if (ref === 'first') { onPick({ firstEver: true, join }); return; }
      if (ref.startsWith('cohort:')) { onPick({ cohortId: ref.slice(7), operator, join }); return; }
      const token = data.get('value');
      if (!operator.endsWith(' set') && (token == null || token === '')) return 'Choose a filter value.';
      const value = operator.endsWith(' set') ? undefined : ref === 'Order Value' ? Number(token) : JSON.parse(token);
      onPick({ property: ref, operator, value, join });
    }, 'Apply');
    const dialog = document.querySelector('#action-dialog');
    const select = dialog.querySelector('[name="property"]');
    const operands = dialog.querySelector('[data-filter-operand]');
    function operandsFor(ref, operator, value) {
      if (!ref || ref === 'first') { operands.replaceChildren(); return; }
      const cohort = ref.startsWith('cohort:');
      const numeric = ref === 'Order Value';
      const ops = cohort ? [['is', 'Is a member'], ['is not', 'Is not a member']] : ['is', 'is not', 'is set', 'is not set', ...(numeric ? ['greater than', 'less than'] : [])];
      operands.innerHTML = '<label>Operator<select name="operator">' + options(ops, operator) + '</select></label>';
      if (cohort || operator?.endsWith(' set')) return;
      const values = ref.startsWith('profile:') ? distinct(app.users().map(u => profileValue(u, ref.slice(8))).filter(v => v != null)).sort() : app.propertyValues(ref);
      operands.insertAdjacentHTML('beforeend', numeric ? '<label>Value<input type="number" name="value" step="any" required value="' + h(value) + '"></label>' :
        '<label>Value<select name="value" required>' + options([['', 'Choose a value'], ...values.map(v => [JSON.stringify(v), v === '' ? '(empty string)' : v])], value == null ? '' : JSON.stringify(value)) + '</select></label>');
    }
    select.addEventListener('change', () => operandsFor(select.value, 'is'));
    operands.addEventListener('change', event => {
      if (event.target.name !== 'operator') return;
      const token = operands.querySelector('[name="value"]')?.value;
      operandsFor(select.value, event.target.value, token ? select.value === 'Order Value' ? Number(token) : JSON.parse(token) : undefined);
      operands.querySelector('[name="operator"]').focus();
    });
    operandsFor(reference, initial?.operator ?? 'is', initial?.value);
  }
  function compareDialog(type, result, setCompare) {
    const q = result.q;
    const available = supportsTime(type, q.chart);
    const mode = compareMode(q) ?? '';
    app.dialog('Compare', '<label>Baseline<select name="mode">' + options([['', 'No comparison'], ...(available ? [['previous', 'Time period · Previous period'], ['week', 'Time period · Previous week'], ['month', 'Time period · Previous 30 days'], ['custom', 'Time period · Custom']] : []),
      ...(q.breakdown && type !== 'flows' && type !== 'retention' ? [['segment', 'Segment'], ['overall', 'Overall']] : [])], mode) + '</select></label><div data-compare-fields></div>' +
      (!available ? '<p>Time comparison is unavailable for ' + h(q.chart) + '.</p>' : ''), data => {
      const mode = data.get('mode');
      if (!mode) { setCompare(false); return; }
      if (mode === 'custom') {
        const start = dayNumber(data.get('start')), end = dayNumber(data.get('end'));
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < end || end < 0 || start - end > 365) return 'Enter a valid range of at most 366 days.';
        setCompare({ mode, range: [start, end], display: data.get('display') });
      } else setCompare({ mode, segment: data.get('segment'), display: data.get('display') });
    }, 'Apply');
    const dialog = document.querySelector('#action-dialog');
    const select = dialog.querySelector('[name="mode"]');
    const fields = dialog.querySelector('[data-compare-fields]');
    const render = () => {
      const mode = select.value;
      const [a, b] = result.priorDates ?? result.dates;
      const dateFields = '<label>From<input name="start" type="date" required value="' + app.date(a) + '"></label><label>Through<input name="end" type="date" required value="' + app.date(b) + '"></label>';
      const groups = distinct(result.current?.rows.filter(row => !row.overall).map(row => row.groupLabel) ?? []);
      fields.innerHTML = (mode === 'custom' ? dateFields : mode === 'segment' ? '<label>Segment<select name="segment" required>' + options(groups, q.compare?.segment) + '</select></label>' : '') +
        (mode && mode !== 'overall' ? '<label>Display<select name="display">' + options([['values', 'Values'], ['change', 'Percent change over baseline']], q.compare?.display ?? 'values') + '</select></label>' : '');
    };
    select.addEventListener('change', render);
    render();
  }

  function saveReport(report, saved, forceNew, afterSave = () => {}) {
    const writable = Object.values(app.project().boards).filter(board => app.canEditBoard(board));
    const place = forceNew || !saved;
    const destination = report.boardId ?? app.reportSource(report)?.id;
    if (place ? !canCreateReport() : !canModifyReport(saved)) {
      app.notify('You can inspect this report, but cannot save it with your current access.');
      return;
    }
    const initial = writable.some(board => board.id === destination) ? destination : writable[0]?.id ?? '__new';
    const boardField = '<label>Save to board<select name="board">' + options([...writable.map(board => [board.id, board.title]), ['__new', 'Save to New Board']], initial) + '</select></label>' +
      '<label data-new-board>New board name<input name="boardName" maxlength="90"></label>';
    app.dialog(place ? 'Save to board' : 'Save report', '<label>Report name<input name="title" maxlength="120" required autofocus value="' + h(report.title + (forceNew ? ' copy' : '')) + '"></label>' +
      (place ? boardField : '<p>Updates this report wherever it appears. Board filters do not change.</p>'), data => {
      if (place ? !canCreateReport() : !canModifyReport(saved)) return 'Your current access does not allow saving this report.';
      const title = String(data.get('title')).trim();
      if (!title) return 'Enter a report name.';
      const project = app.project();
      const ownerId = actorId();
      let boardId = place ? data.get('board') : destination;
      let board = project.boards[boardId];
      if (place && boardId === '__new') {
        const boardTitle = String(data.get('boardName')).trim();
        if (!boardTitle) return 'Enter a name for the new board.';
        boardId = app.id('board');
        board = { id: boardId, title: boardTitle, description: '', items: [], parentId: null, pinned: false, favorite: false,
          filter: null, ownerId, access: { project: project.settings.defaultAccess ?? 'Off' } };
        project.boards[boardId] = board;
      } else if (place && (!board || !app.canEditBoard(board))) return 'Choose a writable board.';
      const id = forceNew || report.id.startsWith('new-') ? app.id('report') : report.id;
      const versions = place ? [] : [{ title: saved.title, query: structuredClone(saved.query), at: saved.savedAt ?? 'Fixture version' }, ...(saved.versions ?? [])];
      const stored = { id, title, type: report.type, query: structuredClone(report.query), boardId, ownerId: saved && !forceNew ? saved.ownerId ?? ownerId : ownerId, savedAt: new Date().toISOString(), versions };
      project.reports[id] = stored;
      if (place && !board.items.some(item => item.kind === 'report' && item.id === id)) {
        board.items.splice(forceNew ? board.items.length : report.insertAt ?? board.items.length, 0, { kind: 'report', id, span: 1 });
      }
      const persisted = forceNew ? app.save() : app.setDraft(draftKey(report.id), undefined);
      afterSave();
      if (app.route().id !== id || (place && app.route().params?.boardId !== boardId)) app.go('report', id, { boardId });
      else app.refresh('report:save');
      if (persisted !== false) app.notify('Saved ' + title + (board ? ' to ' + board.title : '') + '.');
    });
    if (place) {
      const dialog = document.querySelector('#action-dialog');
      const select = dialog.querySelector('[name="board"]');
      const field = dialog.querySelector('[data-new-board]');
      const render = () => { field.hidden = select.value !== '__new'; field.querySelector('input').required = !field.hidden; };
      select.addEventListener('change', render);
      render();
    }
  }

  function reportView(root, route) {
    const { report: base, draft, saved } = activeReport(route);
    if (!base) {
      root.innerHTML = '<div class="cl-report"><h1>Report unavailable</h1><p>This report is not in the current project.</p><button type="button">Back</button></div>';
      root.querySelector('button').addEventListener('click', app.back);
      return;
    }
    const visit = keyOf(route.project, route.scope, actorId(), base.id, route.params?.boardId);
    if (!uiByVisit.has(visit)) uiByVisit.set(visit, { tab: 'query', selected: '', hidden: new Set(), search: '', order: 1 });
    const ui = uiByVisit.get(visit);
    const version = ui.version;
    const report = version ? { ...base, title: version.title, query: version.query } : base;
    const { type } = report;
    const board = app.project().boards[route.params?.boardId ?? base.boardId] ?? app.reportSource(base);
    const boardFilter = inherited(route);
    const result = evaluate(report, boardFilter);
    const { q } = result;
    const mark = result.marks.get(ui.selected);
    if (ui.selected && !mark) ui.selected = '';
    ui.pathSelection = type === 'flows' && mark ? new Set(evidence(mark).eventIds) : null;
    const canSave = canModifyReport(saved);
    const canCreate = canCreateReport();
    const periodControl = result.prior ? 'Compare · On' : compareMode(q) === 'segment' ? 'Compare · Segment' : compareMode(q) === 'overall' ? 'Compare · Overall' : 'Compare';
    const prior = result.priorDates ? '<span>vs. ' + h(rangeLabel(result.priorDates)) + '</span>' : '';
    const presets = canSave ? '<div class="cl-report-preset" aria-label="Report date range">' + [7, 14, 30, 60, 90].map(days => button('days:' + days, days + 'D', 'aria-pressed="' + (!q.fixed && q.days === days) + '"')).join('') +
      button('date', 'Custom', 'aria-pressed="' + Boolean(q.fixed) + '"') + '</div>' : '';
    const dateLine = '<div class="cl-report-date-line">' + presets + '<span>' + h(rangeLabel(result.dates)) + '</span>' + prior + '</div>';
    const inheritedScope = boardFilter ? '<div class="cl-report-inherited"><strong>Board scope</strong>' +
      (boardFilter.days || boardFilter.startDay != null ? '<span>Date override: ' + h(rangeLabel(result.dates)) + '</span>' : '') +
      (boardFilter.filters ?? []).map(filter => '<span>' + h(filterName(filter)) + '</span>').join('') + '</div>' : '';
    const narrowed = q.candidateIds ? '<div class="cl-report-inherited"><strong>Selection scope</strong><span>' + q.candidateIds.length + ' selected users</span>' + (canSave ? button('clear-candidates', 'Remove scope') : '') + '</div>' : '';
    const chartLabel = type === 'flows' ? (q.chart === 'Top Paths' ? 'Top Paths' : 'User Flows') : q.chart;
    const tree = type === 'flows' ? [] : result.valid ? plotRows(report, result).filter(row => !row.prior) : [];
    const legend = tree.length ? '<div class="cl-report-legend" aria-label="Plotted series">' + tree.map(row => button('legend:' + row.visibilityId,
      dot(row.colorIndex) + h(row.label) + (type === 'funnels' ? ' · ' + format(row.total) : ''), 'aria-pressed="' + !ui.hidden.has(row.visibilityId) + '"')).join('') + '</div>' : '';
    const zoomable = ['Line', 'Column', 'Trends'].includes(q.chart);
    const scoped = result.current?.total;
    const title = mark ? markTitle(mark) : '';
    const drill = mark ? evidence(mark) : null;
    const lossLinks = mark && type === 'funnels' && typeof mark.column === 'number' && mark.column > 0 ? (() => {
      const missing = result.marks.get(keyOf(mark.period, mark.row, 'loss' + mark.column));
      return missing ? button('select-loss', 'View dropped-off users', 'data-jump-mark="' + h(missing.key) + '"') : '';
    })() : '';
    const nonreturners = mark?.nonreturners && mark.status !== 'pending' ? button('nonreturners', 'View eligible non-returners', 'data-jump-mark="' + h(mark.nonreturners.key) + '"') : '';
    const flowTools = canSave && mark && type === 'flows' ? (() => {
      const [, encoded] = JSON.parse(mark.key);
      let parts;
      try { parts = JSON.parse(encoded); } catch { return ''; }
      if (parts?.[1] !== 'node') return '';
      if (parts[3] === 'Other events') return button('expand-stage:' + parts[2], 'Show more events at this step');
      const name = app.eventNames.find(raw => parts[3] === raw || parts[3].startsWith(raw + ' · '));
      if (!name) return '';
      return button('expand-node', 'Expand by property', 'data-event-name="' + h(name) + '"') +
        (q.slots.some(slot => slot.event === name) ? '' : button('hide-node', 'Hide this event', 'data-event-name="' + h(name) + '"'));
    })() : '';
    const selectionPane = mark ? '<section class="cl-report-drill" aria-label="Result selection"><div><span>Selected result</span><strong>' + h(title) + '</strong><small>' + h(rangeLabel(mark.period === 'prior' ? result.priorDates : result.dates)) +
      ' · ' + drill.ids.length + ' people · ' + drill.sessionIds.length + ' matching sessions</small></div>' + button('clear-mark', '×', 'aria-label="Clear result selection"') +
      '<div class="cl-report-drill-actions">' + (drill.ids.length ? button('users', type === 'funnels' && !String(mark.column).startsWith('loss') ? 'View converted users' : 'View Users') +
        button('events', 'View Events') + button('replays', 'View Replays') + (canCreate ? button('cohort', 'Save as cohort') : '') : '<span>No contributing records to inspect.</span>') +
      (canCreate && type === 'funnels' && drill.ids.length ? button('view-flow', 'View as Flow') : '') + lossLinks + nonreturners + flowTools + '</div></section>' : '';
    const versionBanner = version ? '<div class="cl-report-inherited"><strong>Viewing a saved version</strong><span>' + h(formatVersion(version.at)) + '</span>' +
      button('exit-version', 'Back to current') + (canSave ? button('restore-version', 'Restore this version') : '') + '</div>' : '';
    const rightTab = '<div class="cl-report-tabs" aria-label="Report editor">' + ['query', 'chart'].map(tab => button('tab:' + tab, tab === 'query' ? 'Query' : 'Chart', 'aria-pressed="' + (ui.tab === tab) + '"')).join('') +
      button('jump-results', 'Results ↑', 'class="cl-report-jump"') + '</div>';
    const chartBox = chart(report, result, ui);
    root.innerHTML = '<div class="cl-report cl-report-' + type + '"><header class="cl-report-header"><div><div class="cl-report-breadcrumb">' + button('back', '‹', 'aria-label="Back"') +
      (board ? button('board', h(board.title), 'data-board="' + h(board.id) + '"') + '<span> / </span>' : '') + '<span>' + names[type] + '</span></div><div class="cl-report-heading"><span class="cl-report-glyph" aria-hidden="true">' + icons[type] + '</span><h1>' + h(report.title) + '</h1>' + (canSave ? button('rename', '✎', 'aria-label="Rename report"') : '') + '</div></div><div class="cl-report-header-actions">' +
      button('jump-query', 'Query', 'class="cl-report-jump"') +
      (!canSave ? '<span class="cl-report-saved">View only</span>' : draft || !saved ? '<span class="cl-report-draft">Draft</span>' : '') +
      (canSave && (draft || !saved) ? button('discard', 'Discard') : '') + button('more', '⋯', 'aria-label="Report actions"') +
      (canCreate ? button('save', !canSave ? 'Save as New' : saved && !draft && !version ? 'Saved' : 'Save', 'class="cl-report-primary" ' + (!result.valid || (saved && !draft && !version && canSave) ? 'disabled' : '')) : '') +
      '</div></header>' + versionBanner + '<div class="cl-report-work"><section class="cl-report-results" aria-label="Report results">' + dateLine + inheritedScope + narrowed +
      '<div class="cl-report-chart-head"><div><h2>' + h(chartLabel) + '</h2>' + (type === 'funnels' && scoped ? '<span>' + h(scoped.label.split(' · ').at(-1)) + ' · ' + h(labels[q.rateBase ?? 'overall']) + '</span>' :
        type === 'retention' ? '<span>' + h(q.criteria + ' · ' + (labels[q.retentionClock ?? 'rolling']) + ' · as of ' + dayFormat(0)) + '</span>' : '') + '</div><div class="cl-report-chart-actions">' +
      (canSave ? (type !== 'flows' ? button('compare', h(periodControl), 'aria-pressed="' + Boolean(result.prior || ['segment', 'overall'].includes(compareMode(q))) + '"') : button('hide-events', 'Hide Events')) : '') +
      (ui.zoom ? button('reset-zoom', 'Reset zoom') : '') +
      (canSave ? (zoomable ? selection('interval', 'Interval', Object.keys(spans), q.interval) : '') + selection('chart', 'Visualization', modes[type], q.chart) : '') + '</div></div>' +
      legend + (chartBox ? '<div class="cl-report-plot">' + chartBox + '</div>' : '') + selectionPane +
      (result.valid ? '<section class="cl-report-evidence"><header><div><h2>' + (type === 'retention' ? 'Cohort breakdown' : type === 'flows' ? 'Top Paths' : 'Data') + '</h2>' +
        (type === 'funnels' ? '<span>Step rates use previous step; total uses the selected pair.</span>' : type === 'retention' ? '<span>* Not yet observable. Partial rows use mature entries only.</span>' : '') + '</div>' +
        '<div><input type="search" data-focus="report:search-rows" data-report-search placeholder="Search rows" aria-label="Search result rows" value="' + h(ui.search) + '">' + button('export', 'Export CSV') + '</div></header><div data-report-table>' + table(report, result, ui) + '</div></section>' : '') +
      '</section><aside class="cl-report-query" aria-label="Query and chart settings">' + rightTab +
      '<fieldset class="cl-report-query-fields"' + (canSave ? '' : ' disabled') + ' aria-label="Report query">' + queryControls(report, q, ui.tab) + '</fieldset></aside></div></div>';

    function update(change, clear = true, focus) {
      if (!canModifyReport(saved)) return;
      const query = structuredClone(q);
      change(query);
      query.events = query.slots.map(slot => slot.event);
      if (clear) {
        if (ui.selected) app.notify('Selection cleared because the query changed.');
        ui.selected = ''; ui.zoom = undefined; ui.hidden.clear();
      }
      if (version) ui.version = undefined;
      app.setDraft(draftKey(base.id), { ...base, title: report.title, query });
      app.refresh(focus);
    }
    function showMark(key, opener) {
      ui.selected = key;
      ui.opener = opener ?? ui.opener;
      app.refresh(opener ?? 'report:clear-mark');
      if (!opener) root.querySelector('[data-focus="report:clear-mark"]')?.focus();
    }
    function navigate(kind, selected = mark) {
      const records = evidence(selected);
      const title = selected.label;
      const rule = { type: 'report', label: title, report: { type, query: structuredClone(report.query) }, boardFilter: boardFilter ? structuredClone(boardFilter) : null, markKey: selected.key };
      const source = { ...rule, title, eventIds: records.eventIds, sessionIds: records.sessionIds, rules: [rule],
        range: selected.period === 'prior' ? result.priorDates : result.dates, reportId: report.id };
      const params = { ...records, title, source };
      if (kind === 'cohort') app.go('cohorts', null, params);
      if (kind === 'users') app.go('users', null, params);
      if (kind === 'replays') app.go('replay', null, params);
      if (kind === 'events') app.go('events', null, { ...params, ids: records.eventIds });
    }
    function filterTarget(query, where) { return where === 'global' ? query.filters : query.slots[Number(where)].filters; }
    function onAction(target) {
      const action = target.dataset.reportAction;
      const colon = action.indexOf(':');
      const op = colon < 0 ? action : action.slice(0, colon);
      const suffix = colon < 0 ? '' : action.slice(colon + 1);
      const index = Number(suffix);
      if (op === 'back') app.back();
      else if (op === 'board') app.go('board', target.dataset.board);
      else if (op === 'jump-query') {
        ui.tab = 'query';
        app.refresh('report:tab:query');
        root.querySelector('[data-focus="report:tab:query"]').scrollIntoView({ block: 'start' });
      }
      else if (op === 'jump-results') root.querySelector('[data-focus="report:jump-query"]').focus();
      else if (op === 'tab') { ui.tab = suffix; app.refresh(); }
      else if (op === 'event') openEvent(q.slots[index], event => update(query => { query.slots[index].event = event; }));
      else if (op === 'add-slot') update(query => { query.slots.push({ key: app.id('slot'), event: '', filters: [] }); }, true, 'report:event:' + q.slots.length);
      else if (op === 'remove-slot') update(query => { query.slots.splice(index, 1); }, true, 'report:event:' + Math.max(0, index - 1));
      else if (op === 'slot-menu') {
        const list = [['filter', 'Add filter']];
        if (type !== 'retention') {
          const max = type === 'insights' ? 6 : type === 'funnels' ? 8 : 4;
          if (q.slots.length < max) list.push(['duplicate', 'Duplicate']);
          if (index > 0) list.push(['up', 'Move up']);
          if (index < q.slots.length - 1) list.push(['down', 'Move down']);
        }
        app.dialog('Event options', '<label>Action<select name="action">' + options(list, 'filter') + '</select></label>', data => {
          const choice = data.get('action');
          if (choice === 'filter') {
            document.querySelector('#action-dialog').addEventListener('close', () => openFilter(null, Boolean(q.slots[index].filters.length), filter => update(query => { query.slots[index].filters.push(filter); })), { once: true });
          } else update(query => {
            if (choice === 'duplicate') query.slots.splice(index + 1, 0, { ...structuredClone(query.slots[index]), key: app.id('slot') });
            else {
              const delta = choice === 'up' ? -1 : 1;
              [query.slots[index], query.slots[index + delta]] = [query.slots[index + delta], query.slots[index]];
            }
          });
        }, 'Apply');
      }
      else if (op === 'filter' || op === 'remove-filter') {
        const [where, which] = suffix.split(':');
        const i = Number(which);
        if (op === 'remove-filter') update(query => { filterTarget(query, where).splice(i, 1); }, true, 'report:filter:' + where + ':new');
        else {
          const list = filterTarget(q, where);
          openFilter(list[i], which === 'new' ? Boolean(list.length) : i > 0, filter => update(query => {
            const dest = filterTarget(query, where);
            if (which === 'new') dest.push(filter); else dest[i] = filter;
          }));
        }
      }
      else if (op === 'window') app.dialog('Conversion window', '<label>Window<input name="window" type="number" min="1" max="365" required value="' + q.window + '"></label>' +
        '<label>Unit<select name="unit">' + options(['minutes', 'hours', 'days'], q.windowUnit) + '</select></label>', data => update(query => {
          query.window = Number(data.get('window')); query.windowUnit = data.get('unit');
        }), 'Apply');
      else if (op === 'days') update(query => { query.days = index; delete query.fixed; });
      else if (op === 'date') openDate(q, result, fixed => update(query => { query.fixed = fixed; }));
      else if (op === 'compare') compareDialog(type, result, compare => update(query => { query.compare = compare; }));
      else if (op === 'clear-candidates') update(query => { delete query.candidateIds; delete query.candidateSessions; });
      else if (op === 'legend') {
        if (ui.hidden.has(suffix)) ui.hidden.delete(suffix); else ui.hidden.add(suffix);
        app.refresh();
      }
      else if (op === 'sort') { ui.order = ui.sort === suffix ? -ui.order : 1; ui.sort = suffix; app.refresh(); }
      else if (op === 'reset-zoom') { ui.zoom = undefined; app.refresh(); }
      else if (op === 'clear-mark') { ui.selected = ''; app.refresh(ui.opener); }
      else if (['users', 'events', 'replays', 'cohort'].includes(op)) navigate(op);
      else if (op === 'nonreturners') navigate('users', result.marks.get(target.dataset.jumpMark));
      else if (op === 'select-loss') navigate('users', result.marks.get(target.dataset.jumpMark));
      else if (op === 'view-flow') {
        const dates = mark.period === 'prior' ? result.priorDates : result.dates;
        const entry = q.slots[Math.min(q.slots.length - 1, typeof mark.column === 'number' ? mark.column : String(mark.column).startsWith('loss') ? Number(mark.column.slice(4)) - 1 : 0)].event;
        newReport('flows', { query: { events: [entry], fixed: dates, candidateSessions: drill.sessionIds }, ids: drill.ids });
      }
      else if (op === 'expand-stage') update(query => { query.expandedStages = distinct([...(query.expandedStages ?? []), index]); });
      else if (op === 'expand-node') app.dialog('Expand ' + target.dataset.eventName, '<label>Event property<select name="property">' + options([['', 'No expansion'], ...propertyChoices()], q.flowExpand?.[target.dataset.eventName]) + '</select></label>', data => update(query => { (query.flowExpand ??= {})[target.dataset.eventName] = data.get('property'); }), 'Apply');
      else if (op === 'hide-node') update(query => { query.hiddenEvents = distinct([...(query.hiddenEvents ?? []), target.dataset.eventName]); });
      else if (op === 'hide-events') {
        const anchors = q.slots.map(slot => slot.event);
        app.dialog('Hide Events', '<fieldset class="cl-report-checks"><legend>Hide from paths, not from the event log</legend>' + app.eventNames.filter(e => !anchors.includes(e)).map(event => '<label><input type="checkbox" name="hidden" value="' + h(event) + '"' + (q.hiddenEvents?.includes(event) ? ' checked' : '') + '> ' + h(eventName(event)) + '</label>').join('') + '</fieldset>',
          data => update(query => { query.hiddenEvents = data.getAll('hidden'); }), 'Apply');
      }
      else if (op === 'rename') app.dialog('Rename report', '<label>Name<input name="name" value="' + h(report.title) + '" required maxlength="120" autofocus></label>', data => {
        if (!canModifyReport(saved)) return 'You do not have edit access to the original board.';
        const title = data.get('name').trim();
        if (!title) return 'Enter a report name.';
        app.setDraft(draftKey(base.id), { ...base, title }); app.refresh();
      }, 'Apply');
      else if (op === 'export') reportExport(report, result);
      else if (op === 'save') saveReport(report, saved, !canSave, () => { ui.version = undefined; });
      else if (op === 'discard' && canSave) app.dialog('Discard report draft?', '<p>' + (saved ? 'Restore the saved name and query. Linked boards are unchanged.' : 'This closes the draft without adding a report to any board.') + '</p>', () => {
        if (!canModifyReport(saved)) return 'You do not have edit access to this report.';
        ui.selected = ''; ui.version = undefined; ui.hidden.clear(); ui.zoom = undefined;
        app.setDraft(draftKey(base.id), undefined);
        if (saved) app.refresh('report:rename'); else app.back();
      }, 'Discard');
      else if (op === 'more') reportActions();
      else if (op === 'exit-version') { ui.version = undefined; ui.selected = ''; app.refresh('report:more'); }
      else if (op === 'restore-version') app.dialog('Restore this version?', '<p>The current saved report remains in Version History. Linked board cards will use the restored query.</p>', () => {
        if (!canModifyReport(saved)) return 'You do not have edit access to the original board.';
        const history = [{ title: saved.title, query: saved.query, at: saved.savedAt ?? 'Fixture version' }, ...(saved.versions ?? [])];
        app.project().reports[saved.id] = { ...saved, title: version.title, query: structuredClone(version.query), savedAt: new Date().toISOString(), versions: history };
        ui.version = undefined; ui.selected = '';
        const persisted = app.setDraft(draftKey(base.id), undefined);
        app.refresh('report:more');
        if (persisted !== false) app.notify('Version restored.');
      }, 'Restore');
    }
    function reportActions() {
      const actions = [['export', 'Export CSV'], ...(canCreate ? [['duplicate', 'Save as New']] : []), ...(saved ? [['history', 'Version History'], ['copy', 'Copy link']] : [])];
      app.dialog('Report actions', '<label>Action<select name="action">' + options(actions, 'export') + '</select></label>', data => {
        const choice = data.get('action');
        const dialog = document.querySelector('#action-dialog');
        if (choice === 'export') reportExport(report, result);
        else if (choice === 'copy') {
          const link = new URL(location.href);
          link.hash = new URLSearchParams({ view: 'report', project: route.project, scope: route.scope, id: saved.id }).toString();
          dialog.addEventListener('close', () => {
            app.dialog('Report link', '<label>Link<input name="link" readonly value="' + h(link.href) + '"></label>', () => {}, 'Done');
            const field = document.querySelector('#action-dialog [name="link"]');
            field.focus(); field.select();
            navigator.clipboard?.writeText(link.href).then(() => app.notify('Link copied.'), () => {});
          }, { once: true });
        } else if (choice === 'duplicate') {
          if (!result.valid) return 'Choose report events before saving a copy.';
          dialog.addEventListener('close', () => saveReport(report, saved, true), { once: true });
        } else if (choice === 'history') dialog.addEventListener('close', historyDialog, { once: true });
      }, 'Continue');
    }
    function historyDialog() {
      const versions = saved.versions ?? [];
      const list = [['current', 'Current · ' + formatVersion(saved.savedAt ?? 'Fixture version')], ...versions.map((entry, i) => [i, formatVersion(entry.at) + ' · ' + entry.title])];
      app.dialog('Version History', '<label>Saved version<select name="version" size="' + Math.min(list.length + 1, 8) + '">' + options(list, 'current') + '</select></label>', data => {
        const choice = data.get('version');
        ui.version = choice === 'current' ? undefined : versions[Number(choice)]; ui.selected = ''; ui.zoom = undefined;
        app.refresh('report:more');
      }, 'Preview');
    }
    const surface = root.firstElementChild;
    function linkMark(event) {
      const mark = event.target.closest('[data-mark]');
      if (!mark || mark.contains(event.relatedTarget)) return;
      const linked = event.type === 'pointerover' || event.type === 'focusin';
      for (const peer of surface.querySelectorAll(`[data-mark="${CSS.escape(mark.dataset.mark)}"]`)) {
        if (peer !== mark) peer.classList.toggle('cl-linked-mark',linked);
      }
    }
    for (const name of ['pointerover','pointerout','focusin','focusout']) surface.addEventListener(name,linkMark);
    const advanced = surface.querySelector('.cl-report-details');
    if (advanced) {
      advanced.open = Boolean(ui.advanced);
      advanced.addEventListener('toggle', () => { ui.advanced = advanced.open; });
    }
    let skipClick = false;
    surface.addEventListener('click', event => {
      if (skipClick) { skipClick = false; return; }
      const target = event.target.closest('[data-mark], [data-report-action]');
      if (!target) return;
      if (target.dataset.mark) showMark(target.dataset.mark, target.dataset.focus);
      else onAction(target);
    });
    surface.addEventListener('keydown', event => {
      if (event.key === 'Escape' && ui.selected && !document.querySelector('#action-dialog').open) {
        event.preventDefault(); ui.selected = ''; app.refresh(ui.opener); return;
      }
      if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof SVGElement && event.target.dataset.mark) {
        event.preventDefault(); showMark(event.target.dataset.mark, event.target.dataset.focus);
      }
    });
    surface.addEventListener('change', event => {
      const field = event.target.dataset.reportField;
      if (!field) return;
      const [name, index] = field.split(':');
      let value = event.target.value;
      if (['before', 'after', 'between', 'flowRows', 'retentionAge', 'attribution', 'from', 'to'].includes(name)) value = Number(value);
      update(query => {
        if (name === 'measure' || name === 'property') query.slots[Number(index)][name] = value;
        else query[name] = value;
        if (name === 'breakdown' && (!value || value.startsWith('cohort:') || value === query.breakdown2)) query.breakdown2 = '';
        if (name === 'from' && (query.to ?? query.slots.length - 1) <= value) query.to = value + 1;
        if (name === 'to' && (query.from ?? 0) >= value) query.from = value - 1;
        if (name === 'retentionMode' && value === 'Frequency') { query.criteria = 'On or After'; query.retentionAge = Math.max(1, query.retentionAge); }
      }, !['chart', 'rateBase'].includes(name));
    });
    surface.querySelector('[data-report-search]')?.addEventListener('input', event => {
      ui.search = event.target.value;
      surface.querySelector('[data-report-table]').innerHTML = table(report, result, ui);
    });
    if (zoomable) {
      const graph = surface.querySelector('.cl-report-trend');
      let x;
      graph?.addEventListener('pointerdown', event => { if (event.button === 0 && event.pointerType !== 'touch') x = event.clientX; });
      graph?.addEventListener('pointerleave', () => { x = undefined; });
      graph?.addEventListener('pointerup', event => {
        const start = x; x = undefined;
        if (start == null || Math.abs(start - event.clientX) < 30) return;
        event.preventDefault(); skipClick = true;
        const bounds = graph.getBoundingClientRect();
        const columns = q.chart === 'Trends' ? result.current.bucketColumns : result.current.columns;
        const visible = ui.zoom ?? [0, columns.length - 1];
        const index = x => Math.min(visible[1], Math.max(visible[0], visible[0] + Math.floor(((x - bounds.left) / bounds.width * 820 - 54) / 740 * (visible[1] - visible[0] + 1))));
        ui.zoom = [index(Math.min(start, event.clientX)), index(Math.max(start, event.clientX))];
        app.refresh('report:reset-zoom');
      });
    }
    if (type === 'funnels') return keepCompactFunnelPosition(surface, ui);
  }

  function keepCompactFunnelPosition(surface, ui) {
    const compact = matchMedia('(max-width: 760px)');
    const plot = surface.querySelector('.cl-report-plot .cl-report-funnel-scroll');
    const table = () => surface.querySelector('[data-report-table] .cl-report-scroll');
    if (compact.matches) {
      if (plot) plot.scrollLeft = ui.funnelPlotLeft ?? 0;
      const data = table();
      if (data) data.scrollLeft = ui.funnelTableLeft ?? 0;
    }
    surface.addEventListener('focusin', event => {
      if (!compact.matches) return;
      const port = event.target.closest('.cl-report-scroll');
      if (!port || port !== plot && port !== table() || event.target === port) return;
      const cell = event.target.closest('th, td');
      if (cell && cell.cellIndex < 2) return;
      const viewport = port.getBoundingClientRect();
      const pinned = cell?.parentElement.cells[1];
      const left = (pinned ? pinned.getBoundingClientRect().right : viewport.left) + 5;
      const right = viewport.left + port.clientWidth - 5;
      const target = event.target.getBoundingClientRect();
      if (target.left < left) port.scrollLeft += target.left - left;
      else if (target.right > right) port.scrollLeft += target.right - right;
    });
    return () => {
      if (!compact.matches) return;
      ui.funnelPlotLeft = plot?.scrollLeft ?? 0;
      ui.funnelTableLeft = table()?.scrollLeft ?? 0;
    };
  }

  function formatVersion(date) {
    if (date === 'Fixture version') return date;
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));
  }
  app.views.report = reportView;
  Object.assign(app, { newReport, reportPreview, exportReport, reportMetric, reportMembers });
})();
