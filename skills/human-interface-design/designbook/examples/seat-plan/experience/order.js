(() => {
  const seatKinds = {
    wheelchair: 'Wheelchair location · no fixed chair',
    companion: 'Companion seat',
    'swing-arm': 'Swing-arm seat',
  };
  const rehearsalNote = 'Rehearsal only. No real seats are held, no tickets are issued, and no payment is taken.';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, key, action, style = 'secondary') {
    const node = element('button', `order-button order-button--${style}`, text);
    node.type = 'button';
    node.dataset.focusKey = key;
    node.addEventListener('click', action);
    return node;
  }

  window.createOrderWorkspace = (root, booking, navigation) => {
    root.classList.add('order-workspace');
    root.setAttribute('aria-labelledby', 'order-heading');
    const frame = element('div', 'order-frame');
    const heading = element('h1', 'order-heading');
    heading.id = 'order-heading';
    heading.tabIndex = -1;
    heading.dataset.focusKey = 'order-heading';
    const intro = element('p', 'order-intro');
    const layout = element('div', 'order-layout');
    const items = element('div', 'order-items');
    const aside = element('aside', 'order-summary');
    aside.setAttribute('aria-label', 'Order summary');
    const error = element('p', 'order-error');
    error.hidden = true;
    layout.append(items, aside);
    frame.append(heading, intro, error, layout);
    root.replaceChildren(frame);

    const browse = () => navigation.open('performance', {panel:'calendar'});
    const packages = () => navigation.open('performance', {panel:'packages'});
    const map = performanceId => navigation.open('venue', {performanceId});
    const identity = seat => `Row ${seat.row}, Seat ${seat.number}`;
    const keyFor = (line, action) => `order-${action}:${line.performanceId}:${line.seatId}`;
    let step = 'cart';
    let previousPerformance;

    function focus(key) {
      const control = [...frame.querySelectorAll('[data-focus-key]')].find(node =>
        node.dataset.focusKey === key && !node.disabled);
      if (control) control.focus({preventScroll:true});
      else (frame.querySelector('.order-recovery-action') ?? heading).focus();
    }

    function feedback(message, failed = false) {
      error.textContent = failed ? message : '';
      error.hidden = !failed;
      navigation.announce(message);
    }

    function openStep(next) {
      step = next;
      render();
      heading.focus();
    }

    function displayTotal(total) {
      const summary = element('dl', 'order-total');
      const entries = [
        [`Tickets (${total.count})`, total.ticketCents],
        ['Fees', total.feeCents],
        ['Total including fees', total.totalCents],
      ];
      for (const [label, amount] of entries) {
        const row = element('div');
        row.append(element('dt', '', label), element('dd', '', booking.money(amount)));
        summary.append(row);
      }
      return summary;
    }

    function seatRules(line) {
      const {seat, price} = line;
      const notes = [];
      if (seat.kind === 'wheelchair') notes.push('This location has space for a wheelchair instead of a fixed chair.');
      if (seat.kind === 'companion') notes.push('This ticket is for a guest accompanying someone who uses a wheelchair.');
      if (seat.partial) notes.push('Part of the stage may be obscured.');
      if (price.code.toLowerCase() === 'student') notes.push('Student ID is required at entry. Limit two student tickets per concert. No refunds or exchanges on student tickets.');
      return notes;
    }

    function editPrice(line, priceCode) {
      const key = keyFor(line, 'price');
      const outcome = booking.setPriceType(line.performanceId, line.seatId, priceCode);
      render();
      focus(key);
      feedback(outcome.message, !outcome.ok);
    }

    function remove(line) {
      const current = booking.lines();
      const index = current.findIndex(item => item.performanceId === line.performanceId && item.seatId === line.seatId);
      const alternatives = [...current.slice(index+1), ...current.slice(0,index)];
      const next = alternatives.find(item => item.performanceId === line.performanceId) ?? alternatives[0];
      const outcome = booking.removeSeat(line.performanceId, line.seatId);
      if (outcome.ok) previousPerformance = line.performanceId;
      render();
      focus(!outcome.ok ? keyFor(line, 'remove') : next ? keyFor(next, 'remove') : 'order-return');
      feedback(outcome.message, !outcome.ok);
    }

    function seatLine(line, editable) {
      const {seat, price} = line;
      const row = element('li', 'order-seat');
      const identification = element('div', 'order-seat-id');
      const section = booking.sections.find(section => section.id === seat.sectionId);
      identification.append(element('strong', '', identity(seat)), element('span', 'order-muted', section.name));
      const flags = [seatKinds[seat.kind], seat.partial ? 'Partial view' : ''].filter(Boolean);
      if (flags.length) identification.append(element('span', 'order-seat-flags', flags.join(' · ')));
      const priceBox = element('div', 'order-seat-price');
      if (editable && seat.prices.length > 1) {
        const label = element('label', 'order-price-control');
        label.append(element('span', 'order-muted', 'Ticket type'));
        const select = element('select');
        select.dataset.focusKey = keyFor(line, 'price');
        select.setAttribute('aria-label', `Ticket type for ${identity(seat)} on ${booking.performance(line.performanceId).dateLabel}`);
        for (const option of seat.prices) {
          const node = element('option', '', `${option.label} · ${booking.money(option.ticketCents+option.feeCents)}`);
          node.value = option.code;
          node.selected = option.code === line.priceCode;
          select.append(node);
        }
        select.addEventListener('change', () => editPrice(line, select.value));
        label.append(select);
        priceBox.append(label);
      } else {
        priceBox.append(element('span', 'order-price-label', price.label));
      }
      priceBox.append(element('span', 'order-muted', `${booking.money(price.ticketCents)} ticket + ${booking.money(price.feeCents)} fee`));
      const amount = element('strong', 'order-seat-amount', booking.money(price.ticketCents+price.feeCents));
      row.append(identification, priceBox, amount);
      if (editable) {
        const removeButton = button('Remove', keyFor(line, 'remove'), () => remove(line), 'link');
        removeButton.setAttribute('aria-label', `Remove ${identity(seat)} on ${booking.performance(line.performanceId).dateLabel}`);
        row.append(removeButton);
      }
      const notes = seatRules(line);
      if (notes.length) {
        const list = element('ul', 'order-seat-rules');
        for (const note of notes) list.append(element('li', '', note));
        row.append(list);
      }
      return row;
    }

    function performances(lines, editable) {
      const groups = new Map();
      for (const line of lines) {
        if (!groups.has(line.performanceId)) groups.set(line.performanceId, []);
        groups.get(line.performanceId).push(line);
      }
      const list = document.createDocumentFragment();
      for (const [id, seats] of groups) {
        const date = booking.performance(id);
        const event = booking.eventFor(id);
        const group = element('section', 'order-performance');
        const header = element('header', 'order-performance-header');
        const title = element('div');
        title.append(element('h2', '', event.title), element('p', 'order-muted', `${date.dateLabel} · ${date.time} · ${date.venue}`));
        header.append(title);
        if (editable) {
          const change = button('Change seats', `order-map:${id}`, () => map(id), 'link');
          change.setAttribute('aria-label', `Change seats for ${event.title}, ${date.dateLabel} at ${date.time}`);
          header.append(change);
        }
        const rows = element('ul', 'order-seats');
        for (const seat of seats) rows.append(seatLine(seat, editable));
        group.append(header, rows);
        list.append(group);
      }
      return list;
    }

    function holdRecovery(hold) {
      const notice = element('div', 'order-empty order-hold-recovery');
      const title = hold.reason === 'expired' ? 'Your rehearsal hold expired' : 'Your rehearsal hold was released';
      notice.append(element('h2', '', title));
      if (hold.lastPerformanceId) {
        const date = booking.performance(hold.lastPerformanceId);
        const event = booking.eventFor(hold.lastPerformanceId);
        notice.append(element('strong', '', event.title),
          element('p', 'order-muted', `${date.dateLabel} · ${date.time} · ${date.venue}`));
      }
      notice.append(element('p', '', hold.lastPerformanceId
        ? 'The seats are no longer in your cart. Return to the seat map to check availability and select seats again.'
        : 'The seats are no longer in your cart. Browse the calendar to choose a performance and select seats again.'));
      return notice;
    }

    function confirm() {
      const outcome = booking.confirmLocal();
      if (outcome.ok) openStep('confirmed');
      else {
        render();
        focus('order-confirm');
        if (frame.querySelector('.order-hold-recovery')) return;
      }
      feedback(outcome.message, !outcome.ok);
    }

    function render() {
      const hold = booking.rehearsalHold();
      const lines = booking.lines();
      const receipt = booking.lastOrder();
      if ((step === 'review' && lines.length === 0) || (step === 'confirmed' && !receipt)) step = 'cart';
      frame.dataset.orderStep = step;
      error.hidden = true;
      items.replaceChildren();
      aside.replaceChildren();
      aside.hidden = step === 'cart' && lines.length === 0;

      if (step === 'confirmed') {
        heading.textContent = 'Rehearsal order confirmed';
        intro.textContent = rehearsalNote;
        items.append(element('p', 'order-reference', `Rehearsal reference ${receipt.reference}`), performances(receipt.lines, false));
        aside.append(element('h2', '', 'Receipt'), displayTotal(receipt.totals),
          element('p', 'order-muted', 'This receipt is for the rehearsal. It cannot be used for admission.'),
          button('Browse calendar', 'order-browse', browse, 'primary'));
        aside.append(button('Back to cart', 'order-cart', () => openStep('cart')));
        return;
      }

      if (step === 'review') {
        heading.textContent = 'Review your order';
        intro.textContent = 'Check the performance, date, seats and ticket types before confirming.';
        items.append(performances(lines, false));
        const delivery = element('section', 'order-delivery');
        delivery.append(element('h2', '', 'Ticket delivery'), element('p', '', 'Digital tickets are the delivery method for the modeled order. This rehearsal does not issue or send tickets.'));
        items.append(delivery);
        aside.append(element('h2', '', 'Order total'), displayTotal(booking.total()),
          element('p', 'order-notice', rehearsalNote),
          button('Confirm rehearsal order', 'order-confirm', confirm, 'primary'),
          button('Back to cart', 'order-edit', () => openStep('cart')));
        return;
      }

      heading.textContent = 'Cart';
      intro.textContent = 'Review your order or add more concerts.';
      const checkout = button('Check out', 'order-review', () => openStep('review'), 'primary');
      checkout.disabled = lines.length === 0;
      if (lines.length) {
        items.append(performances(lines, true));
        aside.append(element('h2', '', 'Order summary'), displayTotal(booking.total()),
          element('p', 'order-notice', rehearsalNote), checkout,
          button('Browse calendar', 'order-browse', browse));
        if (receipt) aside.append(button('View last rehearsal receipt', 'order-receipt', () => openStep('confirmed'), 'link'));
        return;
      }

      const recovery = Boolean(hold.reason);
      const empty = recovery ? holdRecovery(hold) : element('div', 'order-empty');
      if (!recovery) empty.append(element('h2', '', 'Your cart is currently empty'));
      const actions = element('div', 'order-empty-actions');
      const returnTo = recovery ? hold.lastPerformanceId : previousPerformance;
      const returnButton = returnTo
        ? button('Return to seat map', 'order-return', () => {
          if (recovery) navigation.open('venue', {performanceId:returnTo}, {revealFocus:true});
          else map(returnTo);
        }, recovery ? 'primary' : 'link')
        : null;
      const browseButton = button('Browse calendar', 'order-browse', browse, 'link');
      if (recovery) (returnButton ?? browseButton).classList.add('order-recovery-action');
      if (returnButton && recovery) actions.append(returnButton);
      actions.append(browseButton);
      if (returnButton && !recovery) actions.append(returnButton);
      actions.append(checkout);
      const extras = element('section', 'order-extras');
      extras.append(element('h2', '', 'More ways to plan a concert visit'),
        button('Explore subscription options', 'order-packages', packages, 'link'));
      if (receipt) extras.append(button('View last rehearsal receipt', 'order-receipt', () => openStep('confirmed'), 'link'));
      items.append(empty, actions, element('p', 'order-notice', rehearsalNote), extras);
    }

    render();
    return {
      activate() {
        if (step === 'confirmed' && booking.lines().length) step = 'cart';
        render();
      },
      update() {
        const key = root.contains(document.activeElement) ? document.activeElement.dataset.focusKey : undefined;
        render();
        if (key) focus(key);
      },
    };
  };
})();
