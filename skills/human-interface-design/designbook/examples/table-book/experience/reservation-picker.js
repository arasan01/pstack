(() => {
  'use strict';

  const app = window.TableBook;
  const { html, dateLabel, timeLabel, today } = app;
  const shifts = ['Brunch', 'Lunch', 'Dinner'];
  const turnOptions = [['', 'Standard turn'], ...[45, 60, 75, 90, 105, 120, 135, 150, 165, 180].map((value) => [value, `${value} min`])];
  const wheelLabels = { date: 'Date', size: 'Party size', time: 'Time', plan: 'Reservation type' };
  const confirmationLabels = {
    reserve: ['Make Reservation', 'Confirm Reservation'], change: ['Change Reservation', 'Confirm Change'],
    canceled: ['Confirm Cancel', 'Confirm Cancellation'], 'no-show': ['Mark No Show', 'Confirm No Show'],
  };

  function dateOffset(date, days) {
    const value = new Date(`${date}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
  }

  app.makeReservationPicker = function makeReservationPicker(ui, booking) {
    const { action, banner, errorText, field, focusAttrs, memo, press, select, symbol, tabBar } = ui;
    const { bookingError, chosenTable, closedService, durationOf, guestLabel, planOf, slotIssue, tableLabel, tableOptions } = booking;

    function wheelValues(draft, key) {
      if (key === 'date') {
        const first = draft.date < today ? draft.date : today;
        const cutoff = dateOffset(draft.date > dateOffset(today, 30) ? draft.date : today, 30);
        return Array.from({ length: 13 }, (_, index) => {
          const date = dateOffset(draft.date, index - 6);
          return date < first || date > cutoff ? null : date;
        });
      }
      let values;
      if (key === 'size') values = Array.from({ length: 20 }, (_, index) => index + 1);
      if (key === 'plan') values = app.planNames(draft.venue);
      if (key === 'time') {
        const candidates = new Set([draft.time]);
        for (let time = app.startTime(draft.shift); time < app.endTime(draft.shift); time += 15) candidates.add(time);
        values = [...candidates].sort((a, b) => a - b);
      }
      const selected = values.indexOf(draft[key]);
      return Array.from({ length: 13 }, (_, index) => values[selected + index - 6] ?? null);
    }

    function cell(draft, key, value) {
      if (key === 'date') return { label: value === today ? 'Today' : value === dateOffset(today, 1) ? 'Tomorrow' : dateLabel(value) };
      if (key === 'size') return { label: `${value} ${value === 1 ? 'Guest' : 'Guests'}` };
      if (key === 'plan') {
        const count = tableOptions(draft, draft.time, value).length;
        return { label: value, detail: `${count} available`, available: count > 0 };
      }
      const available = !closedService(draft) && (draft.tableId ? !slotIssue(draft, draft.tableId, value) : tableOptions(draft, value).length > 0);
      return { label: timeLabel(value), detail: available ? 'Available' : 'Unavailable', available };
    }

    function picker(draft) {
      return `<section class="rg-picker" aria-label="Reservation picker">
        <div class="rg-pick-head" aria-hidden="true">${Object.values(wheelLabels).map((label) => `<span>${label}</span>`).join('')}</div>
        <div class="rg-wheels">${Object.entries(wheelLabels).map(([key, label]) => `<div class="rg-wheel" data-wheel="${key}" role="group" aria-label="${label}"><div class="rg-wheel-inner">${wheelValues(draft, key).map((value, index) => {
          if (value == null) return '<span aria-hidden="true"></span>';
          const item = cell(draft, key, value);
          const selected = index === 6;
          return action('pick', `${html(item.label)}${item.detail ? `<small>${html(item.detail)}</small>` : ''}`, {
            value, className: 'rg-pick', key: selected ? `rg-wheel-${key}` : `rg-wheel-${key}-${value}`,
            attrs: `${press(selected)} data-field="${key}" data-available="${Boolean(item.available)}"${selected ? '' : ' tabindex="-1"'}`,
          });
        }).join('')}</div></div>`).join('')}</div>
      </section>`;
    }

    function details(draft) {
      const plans = app.planNames(draft.venue);
      const available = tableOptions(draft);
      const summary = (table) => `${table.isCombination ? 'Combination' : 'Table'} ${table.label}`;
      const options = [['', available.length ? `Auto · ${summary(available[0])}` : 'Automatically choose']];
      if (draft.tableId && !available.some((table) => table.id === draft.tableId)) {
        const chosen = chosenTable(draft);
        options.push([draft.tableId, `${chosen ? summary(chosen) : `Table ${draft.tableId}`} · unavailable`]);
      }
      options.push(...available.map((table) => [table.id, `${summary(table)} · ${table.capacity} seats`]));
      return `<div class="rg-scroll" data-keep-scroll="rg-details"><div class="rg-form">
        ${field('booking-date', 'Date', draft.date, 'date', `min="${html(draft.date < today ? draft.date : today)}"`)}
        ${select('booking-shift', 'Service', shifts.map((shift) => [shift, shift]), draft.shift)}
        ${select('booking-plan', 'Reservation type', plans.map((plan) => [plan, plan]), draft.plan)}
        ${select('booking-table', 'Table', options, draft.tableId ?? '')}
        ${select('booking-duration', 'Duration', turnOptions, draft.duration ?? '')}
        ${memo('visit-note', 'Visit note', draft.note)}
        <p class="rg-note">${html(timeLabel(draft.time))} · ${draft.size} guests · ${durationOf(draft)} min</p>${errorText(bookingError(draft))}
        ${action('step', 'Continue to Guest', { value: 'guest', key: 'rg-continue-guest', className: 'rg-btn rg-primary' })}
      </div></div>`;
    }

    function editor(draft, person, guestContent) {
      const title = draft.originalId ? 'Change Reservation' : 'Make Reservation';
      return `<section class="rg-editor" aria-label="${title}">${banner(title, `${action('inspect', 'Inspect service')}${symbol('discard', '×', 'Discard draft')}`, `<span class="rg-muted rg-scope">${html(dateLabel(draft.date))} · ${html(draft.shift)}</span>`)}
        <div class="rg-editor-body">${picker(draft)}<aside class="rg-inspector" aria-label="Booking details and guest">
        ${tabBar('step', [['details', 'Details'], ['guest', person ? 'Guest ✓' : 'Guest']], draft.step, 'rg-step')}
        ${draft.step === 'details' ? details(draft) : guestContent()}
        ${!draft.newPerson ? `<footer class="rg-bottom">${errorText(draft.error)}${person ? action('review-booking', draft.originalId ? '✓ Change' : '✓ Reserve', { className: 'rg-primary' }) : ''}</footer>` : ''}
        </aside></div></section>`;
    }

    function review(model, record, person, tableId, staffList) {
      const [title, done] = confirmationLabels[model.kind];
      const contact = !record.contactProxy && (person?.email || person?.phone);
      const staffChoices = staffList.includes(model.staff) || !model.staff ? staffList : [...staffList, model.staff];
      return `<div class="rg-confirm-mask"><section class="rg-confirm" role="dialog" aria-modal="true" aria-labelledby="rg-confirm-title">
        <header><h2 id="rg-confirm-title">${title}</h2>${symbol('review-close', '×', 'Close confirmation')}</header>
        <div class="rg-confirm-body"><section><h3>Reservation</h3><strong>${html(person?.name ?? guestLabel(record))}</strong>
          <p>${html(dateLabel(record.date))}<br>${html(record.shift)} · ${html(timeLabel(record.time))}<br>Party of ${record.size}<br>${html(planOf(record))}${tableId ? ` · Table ${html(tableLabel(tableId))}` : ''}</p></section>
        <section><h3>Completed by</h3><div class="rg-confirm-staff">${staffChoices.map((staff) => action('staff', html(staff), { value: staff, attrs: press(staff === model.staff) })).join('')}${action('add-staff', 'Add Name')}</div>
        ${model.custom ? `<form class="rg-inline" data-rg-form="staff">${field('staff-name', 'Staff name', model.name, 'text', 'required')}
          <button type="submit" class="rg-btn rg-primary" ${focusAttrs('rg-add-staff-confirm')}>Add Name</button></form>` : ''}</section></div>
        ${contact && model.kind !== 'no-show' ? `<label class="rg-check"><input type="checkbox" data-rg-check="confirm-request" ${focusAttrs('rg-confirm-request')} ${model.requested ? 'checked' : ''}><span>Record confirmation preference<br><small>${html(contact)} · No confirmation will be sent</small></span></label>`
          : '<p class="rg-check rg-note">No confirmation will be sent.</p>'}
        ${errorText(model.error)}${action('commit', done, { className: 'rg-primary', attrs: model.staff && !model.custom ? '' : 'disabled' })}
        </section></div>`;
    }

    return { editor, review, nextValue: (draft, key, step) => wheelValues(draft, key)[6 + step] };
  };
})();
