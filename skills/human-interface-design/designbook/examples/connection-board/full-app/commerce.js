(() => {
  'use strict';

  const {state, words: text} = Board;
  const money = amount => `CHF ${amount.toFixed(2)}`;
  const round = amount => Math.round(amount * 20) / 20;
  const preferences = state.preferences;
  const hasPayment = () => preferences.payment === 'demo-card';
  const button = (label, action, style = '') => `<button type="button" class="cb-button ${style}" data-cb="${action}">${label}</button>`;
  const primary = (label, action) => button(label, action, 'cb-primary');
  const row = (label, detail, action, trailing = '') => `<button type="button" class="cb-row" data-cb="${action}"><span><strong>${label}</strong>${detail ? `<small>${detail}</small>` : ''}</span>${trailing ? `<span class="cb-trailing">${trailing}</span>` : ''}<span class="cb-chevron" aria-hidden="true">›</span></button>`;
  const group = (title, body) => `<section class="cb-group">${title ? `<h2>${title}</h2>` : ''}${body}</section>`;
  const card = body => `<div class="cb-card">${body}</div>`;
  const quiet = copy => `<p class="cb-quiet">${copy}</p>`;
  const issue = copy => `<p class="cb-issue" role="status">${copy}</p>`;
  const segment = (label, name, current, options, red = false) => `<div class="cb-segment hid-toolbar hid-segments${red ? ' cb-red-segment' : ''}" role="group" aria-label="${label}">${options.map(([key, value]) => `<button type="button" class="hid-segment" data-cb="${name}:${key}" aria-pressed="${key === current}">${value}</button>`).join('')}</div>`;
  const select = (label, name, current, options) => `<label class="cb-select"><span>${label}</span><select data-cb-field="${name}">${options.map(([value, name]) => `<option value="${value}"${value === current ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;
  const count = Array.from({length: 10}, (_, value) => [value, value]);
  const classes = [['2', '2nd class'], ['1', '1st class']];
  const classLabel = cls => cls === '1' ? '1st class' : '2nd class';
  const paint = (pane, title, html, back = null, top = false) => {
    const active = document.activeElement;
    const attr = active?.hasAttribute('data-cb-field') ? 'data-cb-field' : 'data-cb';
    const key = pane.el.contains(active) ? active.getAttribute(attr) : null;
    pane.title(title, back);
    pane.el.innerHTML = html;
    if (top) pane.top();
    else if (key) Array.from(pane.el.querySelectorAll(`[${attr}]`)).find(el => el.getAttribute(attr) === key)?.focus({preventScroll:true});
  };
  function listen(pane, click, change = null) {
    pane.el.addEventListener('click', event => {
      const control = event.target.closest('button[data-cb]');
      if (control) click(...control.dataset.cb.split(':'));
    });
    if (change) pane.el.addEventListener('change', event => {
      const field = event.target.dataset.cbField;
      if (field) change(field, event.target.type === 'checkbox' ? event.target.checked : event.target.value);
    });
  }
  const profile = section => Board.go('profile', {section});
  const inspection = card('<div class="cb-inspection"><span aria-hidden="true">◎</span><strong>Not valid for inspection</strong><small>Sample details only · no scannable ticket</small></div>');
  const specs = {
    libero: {title:'Libero regional ticket', place:'Bern · Zones 100/101', type:'regional', desc:'Travel within sample Libero zones 100 and 101. Choose a short visit or unlimited local trips for the day.'},
    zvv: {title:'ZVV regional ticket', place:'Zürich · Zones 110/121', type:'regional', desc:'Travel within sample ZVV zones 110 and 121. Choose a single ticket or a day pass.'},
    day: {title:'Saver Day Pass', place:'GA Travelcard area', type:'day', desc:'Travel within the sample GA area. Advance purchase only; sample stock is available for tomorrow, not for today.'},
    halfday: {title:'Day Pass for the Half Fare Travelcard', place:'GA Travelcard area', type:'day', desc:'Unlimited trips for one sample day. Requires a sample Half Fare Travelcard.'},
    bike: {title:'Bike Day Pass', place:'GA Travelcard area', type:'extra', price:15, desc:'A pass for one sample bicycle, not for its rider. Check the connection separately for mandatory bike space reservations.'},
    dog: {title:'Day Pass for Dogs', place:'GA Travelcard area', type:'extra', price:25, desc:'A pass for one sample dog, not for its owner. Valid in the sample GA area for the selected day.'}
  };
  const serviceInfo = {
    luggage: ['Luggage', 'Thun station', 'Leave a bag while you change or continue into town. These local examples do not reserve or open a locker.', ['Small locker · sample CHF 5', 'Large locker · sample CHF 9'], ['Railway concourse → station information', 'Collect your bag before leaving Thun.']],
    bicycle: ['Bike parking', 'Thun station', 'Park at the station before continuing by train. Parking a bicycle is different from taking it on board.', ['Station side · covered racks', 'No bicycle carriage ticket included'], ['Follow the bicycle symbol from the station square.', 'Use a Bike Day Pass if taking the bicycle with you.']],
    mobility: ['Mobility car sharing', 'Thun station', 'Use the service point to locate a sample vehicle near the railway station. Vehicle rental requires a separate account and is not part of this example.', ['Thun station square', 'Cars are not bookable here'], ['Follow the station exit to the station square.', 'Use Plan to compare public transport for the onward trip.']]
  };
  const expiredSamples = [
    {id:'example-expired', kind:'rail', title:'Point-to-point ticket', from:'Bern', to:'Luzern', date:'Yesterday', cls:'2', amount:19.5, status:'expired', validity:'The sample validity period has already ended.'},
    {id:'example-international', kind:'rail', title:'International journey · sample', from:'Solothurn', to:'Paris Gare de Lyon', date:'Yesterday', cls:'2', amount:96.4, status:'expired', international:true, validity:'The sample validity period has already ended.'}
  ];
  const parkingSites = {
    thun: {title:'P+Rail Thun', place:'Thun station', distance:150, hourly:2, day:12, occupancy:[23,41,65,73,81,94,80,66,50,44,77,64,52,36,19,12]},
    spiez: {title:'P+Rail Spiez', place:'Spiez station', distance:90, hourly:1.5, day:9, occupancy:[12,22,45,59,67,82,75,59,42,48,65,75,82,62,33,20]}
  };
  const parkingDurations = [1, 2, 4, 24];
  const parkingStart = 14 * 60 + 5;
  const clock = minutes => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}${minutes >= 1440 ? ' tomorrow' : ''}`;
  const parkingPrice = (id, hours) => Math.min(parkingSites[id].day, parkingSites[id].hourly * hours);
  const parkingRates = id => parkingDurations.map(hours => [hours, parkingPrice(id, hours)]);
  const findParking = id => state.tickets.find(item => item.parkingId === id && item.status === 'valid');
  const getTicket = id => state.tickets.find(item => item.id === id) || expiredSamples.find(item => item.id === id);

  // A tab route is independent of the checkout draft. Only the final confirmation writes a receipt.
  const drafts = new Map();
  let ticketView = 'list', beforeRide = 'list', beforeSwiss = 'list', ticketFilter = 'valid', ticketId = '', draft = null, ticketSignature = '';
  let refundAttempt = 'ready';
  let shopView = 'home', shopSection = 'shop', shopId = '', shopOrigin = '', shopSignature = '';
  let shopBack = null, originDraft = '', quickParking = 'thun';
  let rideView = 'home', rideSignature = '', rideIssue = '', rideOptIn = false, selectedRide = 0;
  let rideSetup = {origin:'Biel/Bienne', cls:'2', bicycle:0, dog:0}, rideExtras = null;
  const rideHistory = [];
  const rideReports = new Map();
  let reportStop = '', reportError = false;
  let historyFromTickets = false;
  const tickets = Board.register('tickets', (intent, first) => {
    if (intent?.buyTripId) {
      const trip = Board.trips.get(intent.buyTripId);
      if (trip) return openDraft('rail', trip.id);
    }
    if (intent?.receiptId && getTicket(intent.receiptId)) return openTicket(intent.receiptId);
    if (intent?.travelcards) return openSwiss();
    if (first || ticketSignature !== ticketDeps()) drawTickets();
  });
  const easy = Board.register('easy', (intent, first) => {
    if (intent?.history) {
      historyFromTickets = true;
      if (rideView === 'report-saved' || !rideView.startsWith('report-')) return openEasy('history');
    }
    if (first || rideSignature !== rideDeps()) drawEasy();
  });
  const shop = Board.register('shop', (intent, first) => {
    if (intent?.parkingId === 'thun') {
      shopSection = 'services';
      shopBack = () => restoreShop('home', '', null, 0, 'parking:thun');
      shopView = 'parking'; shopId = 'thun'; drawShop(true);
    } else if (first || shopSignature !== shopDeps()) drawShop();
  });
  for (const pane of [tickets, easy, shop]) pane.el.classList.add('edge', 'cb-pane');

  function openDraft(kind, id, preset) {
    const key = `${kind}:${id}`;
    draft = drafts.get(key);
    if (!draft) {
      const defaults = {rail:{product:'regular', direction:'outward'}, pass:{product: specs[id]?.type === 'regional' ? 'single' : 'day', day:id === 'day' ? 'tomorrow' : 'today'}, parking:{hours:2, vehicle:'Sample car A'}}[kind];
      draft = {kind, id, key, stage:'options', attempt:'ready', decline:false, halfFare:preferences.halfFare, cls:'2', companion:false, dog:0, bicycle:0, ...defaults, ...preset};
      drafts.set(key, draft);
    }
    ticketView = 'checkout';
    drawTickets(true);
  }
  function checkoutFromShop(kind, id, preset) {
    Board.go('tickets');
    openDraft(kind, id, preset);
  }
  function closeDraft() {
    const fromShop = draft.kind !== 'rail';
    ticketView = 'list';
    drawTickets(true);
    if (fromShop) Board.go('shop');
  }
  const availability = {
    regular: ['Regular offer', 'Flexible departure on the selected day.'],
    saver: ['Supersaver Ticket', 'Only valid on the outward connection shown. Limited sample stock.'],
    city: ['City offer', 'Adds local travel in the destination zone.']
  };
  function fare(d) {
    const lines = [];
    let unavailable = '', validity = '', refund = 'started';
    if (d.kind === 'rail') {
      const trip = Board.trips.get(d.id);
      const single = trip.fare * (d.cls === '1' ? 1.65 : 1);
      const addDirection = label => {
        const factor = d.product === 'saver' ? 0.72 : 1;
        lines.push([`Sample traveller${d.halfFare ? ' · Half Fare' : ''}`, round(single * factor * (d.halfFare ? .5 : 1)), label]);
        if (d.companion) lines.push(['Sample co-passenger · adult', round(single * factor), label]);
        if (d.product === 'city') lines.push(['Destination zone', 5.5 * (d.companion ? 2 : 1), label]);
        if (d.dog) lines.push([`Dog ticket × ${d.dog}`, 5 * d.dog, label]);
        if (d.bicycle) lines.push([`Bicycle ticket × ${d.bicycle}`, 8 * d.bicycle, label]);
      };
      if (d.product === 'saver') {
        if (d.direction === 'return') unavailable = 'The Supersaver offer covers the outward connection only.';
        else if (d.cls === '1' || (trip.date === 'Today' && trip.start < '13:30')) unavailable = 'No sample Supersaver stock for this class or departure.';
      }
      addDirection('outward');
      if (d.direction === 'return') addDirection('return');
      const beforeStart = trip.date !== 'Today' || trip.start > '13:00';
      refund = d.product === 'saver' ? 'restricted' : beforeStart ? 'before-start' : 'started';
      validity = d.product === 'saver' ? `${text(trip.date)} · selected departure ${text(trip.start)} only` : `${text(trip.date)} · sample validity starts ${text(trip.start)}; flexible travel after that`;
    } else if (d.kind === 'pass') {
      const spec = specs[d.id];
      const second = spec.price ?? ({libero:d.product === 'day' ? 12.4 : 6.2, zvv:d.product === 'day' ? 14 : 7, day:52, halfday:78}[d.id]);
      const amount = second * (d.cls === '1' ? 1.65 : 1) * (d.halfFare && spec.type === 'regional' ? .5 : 1);
      if (d.id === 'day' && d.day === 'today') unavailable = 'Not sold on the day of travel. Choose Tomorrow.';
      if (d.id === 'halfday' && !d.halfFare) unavailable = 'A sample Half Fare Travelcard is required. Set it in Profile, then apply the updated fare.';
      lines.push([spec.type === 'regional' ? (d.product === 'day' ? 'Regional day pass' : 'Single ticket') : spec.title, round(amount)]);
      validity = `${d.day === 'today' ? 'Today' : 'Tomorrow'} · ${spec.place}${d.product === 'single' ? ' · 1 hour' : ' · day validity'}`;
      refund = d.id === 'day' ? 'restricted' : d.day === 'tomorrow' ? 'before-start' : 'started';
    } else {
      lines.push([`${d.hours} h · ${parkingSites[d.id].title}`, parkingPrice(d.id, d.hours)]);
      validity = `Today ${clock(parkingStart)}–${clock(parkingStart + d.hours * 60)}`;
      if (findParking(d.id)) unavailable = `There is already an active sample booking for ${parkingSites[d.id].title}.`;
    }
    return {lines, total:round(lines.reduce((sum, [,amount]) => sum + amount, 0)), unavailable, validity, refund};
  }
  function itinerary(d) {
    if (d.kind === 'rail') {
      const trip = Board.trips.get(d.id);
      return `<div class="cb-itinerary"><div><strong>${text(trip.from)} <span aria-hidden="true">→</span><span class="sr-only"> to </span> ${text(trip.to)}</strong><small>${text(trip.date)} · ${text(trip.start)}–${text(trip.end)} · ${text(trip.lines.join(' / '))}</small></div></div>`;
    }
    const place = d.kind === 'pass' ? specs[d.id] : parkingSites[d.id];
    return `<div class="cb-itinerary"><div><strong>${place.title}</strong><small>${place.place}${d.kind === 'parking' ? ' · Sample parking' : ''}</small></div></div>`;
  }
  const lineItems = lines => `<dl class="cb-lines">${lines.map(([label, price]) => `<div><dt>${label}</dt><dd>${money(price)}</dd></div>`).join('')}</dl>`;
  const totalRow = (price, label = 'Total') => `<div class="cb-total"><strong>${label}</strong><strong>${money(price)}</strong></div>`;
  function summary(d, price) {
    if (d.kind !== 'rail') return card(`${quiet(price.validity)}${lineItems(price.lines)}${totalRow(price.total)}`);
    const trip = Board.trips.get(d.id);
    const direction = (key, label, from, to, timing) => {
      const lines = price.lines.filter(([, , side]) => side === key);
      return `<div class="cb-journey"><div><h3>${label}</h3><strong>${text(from)} → ${text(to)}</strong><small>${timing} · ${classLabel(d.cls)}</small></div><strong>${money(lines.reduce((sum, [,amount]) => sum + amount, 0))}</strong></div>`;
    };
    return card(`${direction('outward', 'Outward journey', trip.from, trip.to, `${text(trip.date)} · ${text(trip.start)}–${text(trip.end)}`)}${d.direction === 'return' ? direction('return', 'Return journey', trip.to, trip.from, `${text(trip.date)} · flexible return`) : ''}${totalRow(price.total)}`);
  }
  function paymentCard() {
    return card(row('Payment method', hasPayment() ? 'Sample card · no charge' : 'No sample payment method selected', 'profile:payment', '<span class="cb-pay-icon" aria-hidden="true"></span>'));
  }
  function extrasEditor(d, easyRide = false) {
    const prefix = easyRide ? 'ride-' : '';
    return `${easyRide ? quiet('EasyRide is for the signed-in sample traveller only. Buy another person’s ticket through Plan.') : `<label class="cb-check"><input type="checkbox" data-cb-field="companion"${d.companion ? ' checked' : ''}> ${state.sampleCompanionSaved ? 'Add saved sample co-passenger' : 'Add sample co-passenger'}</label>`}${select('Bicycles', `${prefix}bicycle`, d.bicycle, count)}${select('Dogs', `${prefix}dog`, d.dog, count)}`;
  }
  const passengers = d => `${1 + Number(Boolean(d.companion))} ${d.companion ? 'travellers' : 'traveller'} · ${d.bicycle} ${d.bicycle === 1 ? 'bicycle' : 'bicycles'} · ${d.dog} ${d.dog === 1 ? 'dog' : 'dogs'}`;
  function checkoutOptions(d, price) {
    let choices;
    if (d.kind === 'rail') {
      choices = `${card(row(d.companion ? 'Sample traveller + Sample co-passenger' : 'Sample traveller', passengers(d), 'stage:passengers', '<span aria-hidden="true">✎</span>'))}
        <div class="cb-pair">${segment('Direction','direction', d.direction, [['outward','Outward'],['return','Return']])}${segment('Travel class','cls', d.cls, classes)}</div>
        ${group('Offers', card(Object.entries(availability).map(([key, [title, explanation]]) => {
          const offer = key === d.product ? price : fare({...d, product:key});
          return `<button type="button" class="cb-offer" aria-pressed="${key === d.product}" data-cb="product:${key}"${offer.unavailable ? ' aria-disabled="true"' : ''}><span class="cb-radio" aria-hidden="true"></span><span><strong>${title}</strong><small>${offer.unavailable || explanation}</small></span><strong class="cb-offer-price">${offer.unavailable ? 'Unavailable' : money(offer.total)}</strong></button>`;
        }).join('')))}${card(row('Ticket details', 'Individual fares, validity and refund terms', 'stage:details'))}`;
    } else if (d.kind === 'parking') {
      choices = group('Parking duration', card(`${select('Duration', 'hours', d.hours, parkingRates(d.id).map(([hours, price]) => [hours, `${hours} h · ${money(price)}`]))}${select('Vehicle','vehicle', d.vehicle, [['Sample car A','Sample car A'],['Sample car B','Sample car B']])}${quiet('No number plate is stored. Buying a parking ticket does not reserve a space.')}`));
    } else {
      const spec = specs[d.id];
      choices = `${group('Validity', card(`${select('Travel day','day', d.day, [['today','Today'],['tomorrow','Tomorrow']])}${quiet(spec.desc)}`))}${spec.type === 'regional' ? segment('Ticket type','product',d.product,[['single','Single ticket'],['day','Day pass']]) : ''}${spec.type !== 'extra' ? segment('Travel class','cls', d.cls, classes) : ''}${card(row('Ticket details', 'Fare and conditions', 'stage:details'))}`;
    }
    const discounts = d.kind !== 'parking' && (d.halfFare !== preferences.halfFare
      ? issue(`Profile discounts changed. The displayed price has not changed. ${button('Apply updated fare', 'refresh-discount', 'cb-link')}`)
      : quiet(d.halfFare ? 'Sample Half Fare Travelcard selected.' : 'No sample Half Fare discount selected.'));
    return `${choices}${discounts || ''}${price.unavailable ? issue(price.unavailable) : ''}${paymentCard()}${price.unavailable ? '' : `<div class="cb-actions cb-purchase-foot">${totalRow(price.total)}${primary('Continue to purchase overview', 'stage:review')}</div>`}`;
  }
  function refundCopy(item) {
    if (item.international) return 'International fares cannot be refunded in the app. For a real ticket, check the fare conditions and contact SBB online or a travel centre.';
    if (item.status === 'refunded') return 'Sample refund recorded. No money was transferred.';
    if (item.status !== 'valid') return 'The validity period has ended. In-app refund is not available here.';
    if (item.refund === 'restricted') return 'This sample saver offer is restricted. Check the individual fare terms; there is no automatic sample refund.';
    if (item.refund === 'started') return 'Validity has started. A real refund may require proof of non-use and a separate request.';
    return 'Eligible for a sample refund before validity starts.';
  }
  const refundable = item => !item.parkingId && item.status === 'valid' && !item.international && item.refund === 'before-start';
  function checkout(d) {
    const price = fare(d);
    const wrap = content => itinerary(d) + `<div class="cb-inset">${content}</div>`;
    const backOptions = () => changeStage('options');
    if (d.stage === 'passengers') return ['Edit travellers', wrap(group('Travellers', card(extrasEditor(d))) + primary('Done', 'stage:options')), backOptions];
    if (d.stage === 'details') {
      const terms = d.product === 'saver' || d.id === 'day' ? 'Limited stock · only the selected journey or day · sample refund restrictions apply.' : 'Domestic sample fare · review the validity and individual prices before purchase.';
      return ['Ticket details', wrap(group('Your tickets', card(`${quiet(price.validity)}${lineItems(price.lines)}${totalRow(price.total)}`)) + quiet(terms)), backOptions];
    }
    if (d.stage === 'review') {
      const setup = !hasPayment() ? issue('Add a payment method in Profile and return here. Your fare stays unchanged.') : d.attempt === 'rejected' ? issue('Sample payment rejected. No charge or ticket was made. Review the same fare and retry.') : d.attempt === 'retry' ? quiet('Ready to retry the same fare. Confirm explicitly to continue.') : '';
      return ['Confirm purchase', wrap(group(d.kind === 'parking' ? 'Your parking' : 'Your journey', summary(d, price))
        + (d.kind === 'parking' ? quiet(`${d.vehicle} · preset vehicle only`) : card(`<details class="cb-details"><summary>Your tickets</summary>${quiet(price.validity)}${lineItems(price.lines)}</details>`))
        + paymentCard() + (!preferences.account ? quiet('Buy as guest · preset sample traveller') : quiet('Linked sample SwissPass account')) + setup
        + (d.halfFare !== preferences.halfFare && d.kind !== 'parking' ? quiet('The previous fare is retained. Go back to Ticket options to apply changed discounts.') : '')
        + (price.unavailable ? issue(price.unavailable) : '')
        + (hasPayment() && !price.unavailable ? `<div class="cb-actions cb-purchase-foot">${d.attempt === 'ready' ? '<label class="cb-check cb-simulation"><input type="checkbox" data-cb-field="decline"' + (d.decline ? ' checked' : '') + '> Simulate payment rejection</label>' : ''}${quiet('Sample confirmation only. No charge will be made.')}${d.attempt === 'rejected' ? primary('Retry sample payment', 'retry') : primary(`Confirm sample purchase · ${money(price.total)}`, 'purchase')}</div>` : '')), backOptions];
    }
    return ['Ticket options', wrap(checkoutOptions(d, price)), closeDraft];
  }
  function changeStage(stage) {
    draft.stage = stage;
    drawTickets(true);
  }
  function purchase() {
    if (draft.stage !== 'review' || !hasPayment() || draft.attempt === 'rejected') return;
    const price = fare(draft);
    if (price.unavailable) return;
    if (draft.decline && draft.attempt === 'ready') {
      draft.attempt = 'rejected';
      draft.decline = false;
      drawTickets(true);
      Board.note('Sample payment rejected. No ticket issued.');
      return;
    }
    const d = draft;
    const trip = d.kind === 'rail' ? Board.trips.get(d.id) : null;
    const receipt = Board.addTicket({kind:d.kind, tripId:trip?.id, title:trip ? (d.product === 'regular' ? 'Point-to-point ticket' : availability[d.product][0]) : (d.kind === 'parking' ? parkingSites[d.id].title : specs[d.id].title), from:trip?.from, to:trip?.to, date:trip?.date ?? (d.day === 'tomorrow' ? 'Tomorrow' : 'Today'), cls:d.cls, amount:price.total, validity:price.validity, lines:price.lines, direction:d.direction, refund:price.refund,
      ...(d.kind === 'parking' ? {parkingId:d.id, hours:d.hours, vehicle:d.vehicle} : {})});
    drafts.delete(d.key); draft = null;
    ticketId = receipt.id; ticketFilter = 'valid'; ticketView = 'completed';
    drawTickets(true);
  }

  function ticketDeps() {
    return `${preferences.account}:${preferences.halfFare}:${preferences.payment}:${Boolean(state.sampleCompanionSaved)}:${Boolean(state.ride)}:${state.tickets.length}`;
  }
  const routeLabel = item => item.from ? `${text(item.from)} → ${text(item.to)}` : text(item.title);
  function swissCard() {
    if (!preferences.account) return card(row('SwissPass', 'Link a sample account to view travelcards', 'profile:account'));
    return `<button type="button" class="cb-swiss" data-cb="view:swiss"><span><strong>SwissPass</strong><small>Sample traveller</small></span><span class="cb-swiss-mark" aria-hidden="true">✚</span><span class="cb-swiss-caption">View sample SwissPass <span aria-hidden="true">›</span></span></button>`;
  }
  function ticketList() {
    const valid = ticketFilter === 'valid';
    const list = valid ? state.tickets.filter(item => item.status === 'valid') : state.tickets.filter(item => item.status !== 'valid').concat(expiredSamples);
    const ride = valid && state.ride ? row('EasyRide · Checked in', `${text(state.ride.origin)} · ${classLabel(state.ride.cls)} · Sample only`, 'view:ride', '<span class="cb-active-dot" aria-hidden="true"></span>') : '';
    const items = list.slice().reverse().map(item => {
      const status = item.status === 'valid' ? `Valid in sample · ${text(item.date)}` : item.status === 'refunded' ? 'Refunded · sample' : item.parkingId ? 'Ended · sample' : 'Expired · sample';
      const detail = item.from ? `${text(item.title)} · ${status} · ${text(item.id)}` : status;
      return row(routeLabel(item), detail, `ticket:${item.id}`);
    }).join('');
    const pastRides = valid ? '' : group('EasyRide', card(row('Show EasyRide journeys', 'Sample fare history and problem reports', 'easy-history')));
    const savedDrafts = Array.from(drafts.values(), pending => row(pending.kind === 'rail' ? routeLabel(Board.trips.get(pending.id)) : pending.kind === 'parking' ? parkingSites[pending.id].title : specs[pending.id].title, 'Resume sample checkout', `resume:${pending.kind}:${pending.id}`)).join('');
    return `${segment('Ticket validity','filter',ticketFilter,[['valid','Valid'],['expired','Expired']],true)}<div class="cb-inset">${valid ? swissCard() : ''}${pastRides}${group(valid ? 'Valid tickets' : 'Expired and refunded tickets', card(ride + items || quiet('No valid sample tickets yet.')))}${valid && preferences.account ? group('Travelcards on your SwissPass', card(row(preferences.halfFare ? 'Half Fare Travelcard' : 'Linked travelcards', preferences.halfFare ? 'Linked sample travelcard' : 'No sample travelcard linked', 'view:swiss'))) : ''}${savedDrafts ? group('Pending purchases', card(savedDrafts)) : ''}${quiet('This example never issues a valid ticket or inspection code.')}</div>`;
  }
  function parkingManage(item) {
    const until = item.endedAt ?? parkingStart + item.hours * 60;
    return group('Parking session', card(`<dl class="cb-lines"><div><dt>Vehicle</dt><dd>${item.vehicle}</dd></div><div><dt>Start</dt><dd>${clock(parkingStart)}</dd></div><div><dt>${item.endedAt ? 'Ended at' : 'Valid until'}</dt><dd>${clock(until)}</dd></div></dl>${totalRow(item.amount)}`))
      + (item.status === 'valid' ? `<div class="cb-actions">${item.hours < 24 ? button('Extend parking','view:extend') : quiet('Maximum sample duration reached.')} ${button('End parking now','view:end')}</div>` : quiet(`${money(item.released)} of unused sample parking released. No money was transferred.`));
  }
  const goTicketList = () => { ticketView = 'list'; drawTickets(true); };
  const goTicketDetail = () => { ticketView = 'detail'; drawTickets(true); };
  function openRefund() {
    if (!refundable(getTicket(ticketId))) return;
    refundAttempt = 'ready';
    ticketView = 'refund';
    drawTickets(true);
  }
  function refundTicket() {
    const item = getTicket(ticketId);
    if (ticketView !== 'refund' || !refundable(item) || refundAttempt === 'rejected') return;
    if (refundAttempt === 'simulate') {
      refundAttempt = 'rejected';
      drawTickets(true);
      return;
    }
    item.status = 'refunded';
    ticketFilter = 'expired';
    goTicketDetail();
    Board.note('Sample refund recorded. No money was transferred. Saved trip unchanged.');
  }
  function refundConfirmation(item) {
    const retry = refundAttempt === 'rejected';
    const feedback = retry ? issue('Sample refund rejected. The ticket is still valid in this example. Nothing was refunded.')
      : refundAttempt === 'retry' ? quiet('Ready to retry for the same receipt. Confirm again to record the sample refund.')
      : `<label class="cb-check cb-simulation"><input type="checkbox" data-cb-field="refund-rejection"${refundAttempt === 'simulate' ? ' checked' : ''}> Simulate refund rejection</label>`;
    const refundTotal = `<div class="cb-total"><strong>Sample refund</strong><strong>${money(item.amount)}</strong></div>`;
    return `<div class="cb-inset">${group('Confirm sample refund', card(`<div class="cb-ticket-header"><strong>${routeLabel(item)}</strong><small>${text(item.id)}</small></div>${refundTotal}`))}${quiet('Confirmation moves this ticket from Valid to Expired as Refunded. Your saved trip and other tickets stay unchanged. No money will be transferred.')}${feedback}<div class="cb-actions">${retry ? primary('Retry sample refund', 'retry-refund') : primary('Confirm sample refund', 'refund')}${button('Cancel','view:detail')}</div></div>`;
  }
  function openTicket(id) {
    ticketId = id;
    ticketFilter = getTicket(id).status === 'valid' ? 'valid' : 'expired';
    goTicketDetail();
  }
  function openRideTicket() {
    if (ticketView !== 'ride') beforeRide = ticketView;
    ticketView = 'ride';
    drawTickets(true);
  }
  function openSwiss() {
    if (ticketView !== 'swiss') beforeSwiss = ticketView;
    ticketView = 'swiss';
    drawTickets(true);
  }

  function drawTickets(top = false) {
    ticketSignature = ticketDeps();
    const item = getTicket(ticketId);
    let title = 'Tickets & Travelcards', html, back = null;
    switch (ticketView) {
      case 'list': html = ticketList(); break;
      case 'checkout': {
        [title, html, back] = checkout(draft);
        if (state.ride) html += `<div class="cb-inset">${card(row('EasyRide · Checked in', 'View sample ticket without replacing the fare draft', 'view:ride'))}</div>`;
        break;
      }
      case 'swiss':
        title = 'SwissPass'; back = () => { ticketView = beforeSwiss; drawTickets(true); };
        html = `<div class="cb-inset">${swissCard()}${group('Travelcards on your SwissPass', card(quiet(preferences.account && preferences.halfFare ? 'Half Fare Travelcard · linked sample, not valid for travel' : 'No travelcard linked to this sample account.')))}${inspection}${button('Manage sample account','profile:account')}</div>`; break;
      case 'ride':
        if (!state.ride) { ticketView = beforeRide; return drawTickets(top); }
        title = 'EasyRide ticket'; back = () => { ticketView = beforeRide; drawTickets(true); };
        html = `<div class="cb-inset">${inspection}${group('Checked in', card(quiet(`${text(state.ride.origin)} · ${classLabel(state.ride.cls)} · ${passengers(state.ride)}`)))}${primary('Return to EasyRide', 'easy')}</div>`; break;
      case 'completed':
        title = 'Purchase complete'; back = goTicketList;
        html = `<div class="cb-inset"><div class="cb-success"><strong>Sample purchase confirmed</strong><small>No charge was made.</small></div>${group(item.parkingId ? 'Your parking' : 'Your tickets', card(row(routeLabel(item), text(item.validity), `ticket:${item.id}`, money(item.amount))))}${primary('View sample ticket', `ticket:${item.id}`)}${item.tripId ? button('Open saved trip', 'trip') : ''}</div>`; break;
      case 'detail':
        title = item.parkingId ? 'P+Rail ticket' : 'Your ticket'; back = goTicketList;
        html = `<div class="cb-inset">${group('', card(`<div class="cb-ticket-header"><small>${text(item.title)}</small><strong>${routeLabel(item)}</strong><small>${text(item.date)}${item.parkingId ? '' : ` · ${classLabel(item.cls)}`} · ${item.status === 'valid' ? 'Valid in sample' : item.status === 'refunded' ? 'Refunded' : text(item.status)}</small>${!item.parkingId ? `<small>${text(item.id)}</small>` : ''}</div>`))}${item.parkingId ? parkingManage(item) : `${inspection}${group('Ticket details', card(`${quiet(item.validity)}${item.direction === 'return' ? quiet('Includes outward and return.') : ''}${item.lines ? lineItems(item.lines) : ''}${totalRow(item.amount)}`))}${group('Refund eligibility', card(quiet(refundCopy(item))))}${refundable(item) ? card(`<details class="cb-details"><summary><span aria-hidden="true">⋯ </span>Ticket actions</summary>${row('Refund ticket', '', 'open-refund')}</details>`) : ''}${item.tripId ? button('Open saved trip', 'trip') : ''}`}</div>`; break;
      case 'refund':
        title = 'Refund ticket'; back = goTicketDetail;
        html = refundConfirmation(item); break;
      case 'extend': {
        title = 'Extend parking'; back = goTicketDetail;
        const newHours = Math.min(24,item.hours + 1);
        html = `<div class="cb-inset">${group(text(item.title), card(`${quiet(`Valid until ${clock(parkingStart + newHours * 60)} after extension.`)}${totalRow(parkingPrice(item.parkingId, newHours) - item.amount)}`))}${quiet('This adds one sample hour. No charge will be made.')} ${hasPayment() ? primary('Confirm sample extension', 'extend') : paymentCard()} ${button('Cancel','view:detail')}</div>`; break;
      }
      case 'end':
        title = 'End parking'; back = goTicketDetail;
        html = `<div class="cb-inset">${group(text(item.title), card(`${quiet(`End at ${clock(parkingStart + 60)} on the sample parking clock.`)}<div class="cb-total"><strong>Unused sample amount</strong><strong>${money(item.amount - parkingPrice(item.parkingId, 1))}</strong></div>`))}${quiet('Your parking ticket will move to Expired. No money will be transferred.')} ${primary('End sample parking now','end')} ${button('Cancel','view:detail')}</div>`; break;
    }
    paint(tickets, title, html, back, top);
  }
  listen(tickets, (action, arg, id) => {
    if (action === 'profile') return profile(arg);
    if (action === 'easy') return Board.go('easy');
    if (action === 'easy-history') return Board.go('easy', {history:true});
    if (action === 'trip') return Board.go('trips', {tripId:getTicket(ticketId).tripId});
    if (action === 'ticket') return openTicket(arg);
    if (action === 'resume') return openDraft(arg, id);
    if (action === 'view' && arg === 'ride') return openRideTicket();
    if (action === 'view' && arg === 'swiss') return openSwiss();
    if (action === 'filter') { ticketFilter = arg; return drawTickets(); }
    if (action === 'view') { ticketView = arg; return drawTickets(true); }
    if (action === 'stage') return changeStage(arg);
    if (action === 'purchase') return purchase();
    if (action === 'retry') { draft.attempt = 'retry'; return drawTickets(true); }
    if (action === 'refresh-discount') { draft.halfFare = preferences.halfFare; return drawTickets(); }
    if (action === 'open-refund') return openRefund();
    if (action === 'refund') return refundTicket();
    if (action === 'retry-refund') { refundAttempt = 'retry'; return drawTickets(true); }
    if (action === 'extend' || action === 'end') {
      const item = getTicket(ticketId);
      if (action === 'extend' && hasPayment() && item.status === 'valid' && item.hours < 24) {
        item.hours += 1; item.amount = parkingPrice(item.parkingId, item.hours);
        item.validity = `Today ${clock(parkingStart)}–${clock(parkingStart + item.hours * 60)}`;
        Board.note(`Sample parking extended until ${clock(parkingStart + item.hours * 60)}.`);
      } else if (action === 'end' && item.status === 'valid') {
        const used = parkingPrice(item.parkingId, 1);
        item.endedAt = parkingStart + 60; item.released = item.amount - used; item.amount = used;
        item.status = 'expired'; ticketFilter = 'expired';
        Board.note('Sample parking ended.');
      }
      return goTicketDetail();
    }
    if (action === 'product' || action === 'cls' || action === 'direction') {
      if (action === 'product' && fare({...draft, product:arg}).unavailable) return;
      draft[action] = arg;
      drawTickets();
    }
  }, (field, value) => {
    if (field === 'refund-rejection') { refundAttempt = value ? 'simulate' : 'ready'; return; }
    draft[field] = ['bicycle','dog','hours'].includes(field) ? Number(value) : value;
    if (field !== 'decline') drawTickets();
  });

  const rideRoutes = {
    'Biel/Bienne': [['Biel/Bienne', 'Ready to board', 0], ['Bern', 'S3 · walk to the IC 6 platform', 11.1], ['Thun', 'IC 6 · alighted', 23.6]],
    Bern: [['Bern', 'Ready to board', 0], ['Thun', 'IC 6 · walk to the B 1 stop', 13.2], ['Thun, Zeltweg', 'B 1 · alighted', 16.3]],
    Thun: [['Thun', 'Ready to board', 0], ['Bern', 'IC 6 · walk to the S3 platform', 13.2], ['Biel/Bienne', 'S3 · alighted', 23.6]]
  };
  const scene = `<svg viewBox="0 0 380 150" class="cb-ride-scene" aria-hidden="true"><rect width="380" height="150" fill="#c9e1ee"/><path d="M0 93L70 34l49 43 52-56 54 55 32-26 115 48v52H0z" fill="#8eb6c5"/><path d="M0 114q74-38 142-4t238-12v52H0z" fill="#76a080"/><path d="M0 140h380" stroke="#586465" stroke-width="20"/><path d="M82 91h255q25 0 37 21v18H82q-14-18 0-39z" fill="#f9f8f6"/><path d="M82 124h290v8H82z" fill="#d40000"/><path d="M94 98h245l14 13H94z" fill="#253f56"/><path d="M113 91h18v39h-18zm82 0h18v39h-18zm93 0h18v39h-18z" fill="#c41221"/><path d="M28 150V74" stroke="#434a47" stroke-width="4"/><rect x="9" y="64" width="70" height="26" rx="2" fill="#143f6d"/><text x="44" y="82" font-family="system-ui" fill="white" font-size="10" font-weight="700" text-anchor="middle">EasyRide</text></svg>`;
  const rideDeps = () => `${preferences.account}:${preferences.halfFare}:${preferences.location}:${preferences.payment}:${state.ride?.step ?? 'idle'}`;
  function permissions() {
    return [
      ['account', preferences.account, 'Sample SwissPass account', 'Link sample account'],
      ['permissions', preferences.location, 'Sample location access', 'Allow sample location'],
      ['payment', hasPayment(), 'Sample payment method', 'Add sample payment method']
    ];
  }
  function slideControl(active) {
    return `<div class="cb-slide${active ? ' cb-slide-stop' : ''}" data-slide="${active ? 'stop' : 'start'}"><span class="cb-slide-knob" aria-hidden="true">${active ? 'Stop' : 'Start'}</span><span aria-hidden="true">${active ? '← Swipe left to check out' : 'Swipe right to check in →'}</span></div>${button(active ? 'Check out' : 'Check in', active ? 'stop' : 'start', 'cb-slide-alternative')}`;
  }
  const recordedRoute = record => `${text(record.origin)} → ${text(record.end)}`;
  const rideNumber = index => `Sample ride ${index + 1}`;
  const correctionStops = record => rideRoutes[record.origin].slice(0, record.step).map(([stop]) => stop);
  function cancelReport() {
    reportStop = ''; reportError = false;
    openEasy('record');
  }
  function reportPage(record) {
    const heading = card(`<div class="cb-ticket-header"><strong>${recordedRoute(record)}</strong><small>${rideNumber(selectedRide)} · ${classLabel(record.cls)}</small></div>${totalRow(record.amount, 'Recorded sample fare')}`);
    const cancel = button('Cancel', 'report-cancel');
    if (rideView === 'report-reason') return ['Report problem', heading + group('What happened?', card(row('Check-out forgotten','Suggest the stop where you got off','report-stop'))) + cancel, cancelReport];
    if (rideView === 'report-stop') return ['Correct stop', heading + group('Check-out forgotten', card(select('Correct stop', 'report-stop', reportStop, [['','Choose a stop'], ...correctionStops(record).map(stop => [text(stop),text(stop)])]))) + (reportError ? issue('Choose a stop on the recorded route before continuing.') : '') + `<div class="cb-actions">${primary('Review sample report','report-review')}${cancel}</div>`, () => openEasy('report-reason')];
    const details = group('Check-out forgotten', card(`<dl class="cb-lines cb-report-stops"><div><dt>Recorded check-out</dt><dd>${text(record.end)}</dd></div><div><dt>Suggested correct stop</dt><dd>${text(rideReports.get(selectedRide) ?? reportStop)}</dd></div></dl>`));
    if (rideView === 'report-review') return ['Review problem report', heading + details + quiet('Save this request locally. It will not be sent to SBB, change the recorded fare, or issue a refund.') + `<div class="cb-actions">${primary('Save sample report','report-save')}${cancel}</div>`, () => openEasy('report-stop')];
    return ['Sample report saved', `<div class="cb-success"><strong>Saved locally · Not sent</strong><small>No fare changed and no refund was made.</small></div>${heading}${details}${button('Back to journey','report-cancel')}`, cancelReport];
  }
  function drawEasy(top = false) {
    rideSignature = rideDeps();
    let title = 'EasyRide', content, back = null;
    const active = state.ride;
    if (rideView === 'history') {
      title = 'EasyRide journeys';
      back = () => {
        if (!historyFromTickets) return openEasy('home');
        historyFromTickets = false;
        openEasy('home');
        Board.go('tickets');
        if (ticketView !== 'list') return;
        if (ticketFilter !== 'expired') { ticketFilter = 'expired'; drawTickets(true); }
        tickets.el.querySelector('[data-cb="easy-history"]')?.focus();
      };
      const daily = totalRow(round(rideHistory.reduce((sum, record) => sum + record.amount, 0)), 'Sample day total');
      const records = rideHistory.map((record, index) => row(record.step === 0 ? 'Cancelled before departure' : recordedRoute(record), `${rideNumber(index)} · ${classLabel(record.cls)}${rideReports.has(index) ? ' · Report saved locally' : ''}`, `record:${index}`, money(record.amount))).reverse().join('');
      content = group('Sample fare history', card(rideHistory.length ? daily + records : quiet('No sample EasyRide journeys recorded yet.')));
    } else if (rideView === 'record') {
      const record = rideHistory[selectedRide], reported = rideReports.has(selectedRide);
      title = 'EasyRide journey'; back = () => openEasy('history');
      const detail = record.step === 0 ? 'Checked out at the first stop. No journey fare.' : `${recordedRoute(record)} · ${classLabel(record.cls)} · ${passengers(record)}`;
      content = group(record.step === 0 ? 'Cancelled' : 'Calculated sample fare', card(`${quiet(`${rideNumber(selectedRide)} · ${detail}`)}${lineItems(record.lines)}${totalRow(record.amount)}`)) + quiet('No payment was made.')
        + (record.step ? card(reported ? row('View sample report', 'Saved locally · Not sent', 'report-saved') : row('Report problem', 'Leave the recorded fare unchanged', 'report-reason')) : '');
    } else if (rideView.startsWith('report-')) {
      [title, content, back] = reportPage(rideHistory[selectedRide]);
    } else if (rideView === 'setup') {
      title = 'Set up EasyRide'; back = () => openEasy('home');
      content = group('Before you check in', card(permissions().map(([section, ok, label, action]) => row(label, ok ? 'Ready' : action, `profile:${section}`, ok ? '✓' : '')).join('')))
        + card(`<label class="cb-check"><input type="checkbox" data-cb-field="ride-optin"${rideOptIn ? ' checked' : ''}> Enable sample journey recording</label>${quiet('Uses only preset stops and a sample card. No GPS, physical activity, device permissions or payment services are accessed.')}`)
        + (rideIssue ? issue(rideIssue) : '') + primary('Done','done-setup');
    } else if (rideView === 'extras') {
      title = 'Edit EasyRide traveller'; back = () => openEasy('home');
      content = group('Sample traveller', card(extrasEditor(rideExtras, true))) + primary('Apply','apply-extras');
    } else if (active) {
      const steps = rideRoutes[active.origin];
      const [stop, status] = steps[active.step];
      content = `<div class="cb-success"><strong>Checked in</strong><small>${classLabel(active.cls)} · ${passengers(active)}</small></div>${scene}${group('Your sample journey', card(`<ol class="cb-track">${steps.slice(0,active.step + 1).map(([name, label], index) => `<li${index === active.step ? ' aria-current="step"' : ''}><strong>${text(name)}</strong><small>${label}</small></li>`).join('')}</ol>`))}${quiet(active.step === 0 ? 'Check out at the first stop to cancel without a sample fare.' : `${text(stop)} · ${status}. Stay checked in when changing vehicles.`)}${active.step < steps.length - 1 ? button(`Simulate arrival at ${text(steps[active.step + 1][0])}`, 'advance') : ''}${row('Show sample EasyRide ticket', 'Tickets & Travelcards · Valid', 'show-ride')}${slideControl(true)}`;
    } else {
      const ready = permissions().every(([, ok]) => ok) && rideOptIn;
      content = `${card(row(preferences.account ? 'Sample traveller' : 'Set up sample traveller', preferences.account ? passengers(rideSetup) : 'SwissPass account, location and payment', preferences.account ? 'extras' : 'setup', '<span aria-hidden="true">✎</span>'))}${scene}
        ${card(select('Departure stop', 'ride-origin', rideSetup.origin, Object.keys(rideRoutes).map(stop => [stop,stop])))}${segment('Travel class','ride-class',rideSetup.cls,classes)}
        ${rideIssue ? issue(rideIssue) : ''}${ready ? slideControl(false) : primary('Set up EasyRide', 'setup')}${quiet('Check in before departure. Check out after you alight. Sample journey only.')}${card(row('Journey history', `${rideHistory.length} ${rideHistory.length === 1 ? 'sample record' : 'sample records'}`, 'history') + row('EasyRide settings', 'Sample location, account and payment', 'setup'))}`;
    }
    paint(easy, title, `<div class="cb-inset">${content}</div>`, back, top);
  }
  function openEasy(view) { rideView = view; rideIssue = ''; drawEasy(true); }
  function startRide() {
    if (state.ride || !permissions().every(([, ok]) => ok) || !rideOptIn) {
      rideView = 'setup'; rideIssue = 'Complete all four sample setup choices before check-in.'; drawEasy(true); return;
    }
    state.ride = {...rideSetup, step:0, halfFare:preferences.halfFare};
    openEasy('home');
    Board.note('Checked in. Sample EasyRide ticket in Tickets & Travelcards.');
  }
  function stopRide() {
    const ride = state.ride;
    if (!ride) return;
    const [end, , base] = rideRoutes[ride.origin][ride.step];
    const lines = ride.step === 0 ? [] : [['Sample journey', round(base * (ride.cls === '1' ? 1.65 : 1) * (ride.halfFare ? .5 : 1))]];
    if (ride.step && ride.bicycle) lines.push([`Bicycle × ${ride.bicycle}`, Math.min(15, 8 + 4 * (ride.step - 1)) * ride.bicycle]);
    if (ride.step && ride.dog) lines.push([`Dog × ${ride.dog}`, (5 + 2 * (ride.step - 1)) * ride.dog]);
    rideHistory.push({...ride, end, lines, amount:round(lines.reduce((sum, [,amount]) => sum + amount, 0))});
    state.ride = null;
    selectedRide = rideHistory.length - 1;
    openEasy('record');
    Board.note(ride.step === 0 ? 'Check-in cancelled at first stop. No charge.' : 'Checked out. Sample fare recorded. No charge.');
  }
  listen(easy, (action, arg) => {
    if (action === 'profile') return profile(arg);
    if (action === 'done-setup') {
      if (permissions().every(([, ok]) => ok) && rideOptIn) return openEasy('home');
      rideIssue = 'Complete all four sample setup choices before check-in.'; return drawEasy();
    }
    if (action === 'extras') { rideExtras = {bicycle:rideSetup.bicycle, dog:rideSetup.dog}; return openEasy('extras'); }
    if (action === 'apply-extras') { Object.assign(rideSetup, rideExtras); rideExtras = null; return openEasy('home'); }
    if (action === 'ride-class') { rideSetup.cls = arg; return drawEasy(); }
    if (action === 'start') return startRide();
    if (action === 'stop') return stopRide();
    if (action === 'record') { selectedRide = Number(arg); return openEasy('record'); }
    if (action === 'history') { historyFromTickets = false; return openEasy('history'); }
    if (action === 'report-cancel') return cancelReport();
    if (action === 'report-review') {
      if (correctionStops(rideHistory[selectedRide]).includes(reportStop)) return openEasy('report-review');
      reportError = true; return drawEasy();
    }
    if (action === 'report-save') {
      rideReports.set(selectedRide, reportStop);
      reportStop = '';
      return openEasy('report-saved');
    }
    if (action === 'advance') { state.ride.step += 1; drawEasy(); return Board.note('Sample stop updated. EasyRide is still checked in.'); }
    if (action === 'show-ride') {
      Board.go('tickets'); return openRideTicket();
    }
    openEasy(action);
  }, (field, value) => {
    if (field === 'report-stop') {
      reportStop = value;
      if (reportError) { reportError = false; drawEasy(); }
    }
    if (field === 'ride-optin') rideOptIn = value;
    if (field === 'ride-origin') rideSetup.origin = value;
    if (field === 'ride-bicycle') rideExtras.bicycle = Number(value);
    if (field === 'ride-dog') rideExtras.dog = Number(value);
  });
  let gesture;
  easy.el.addEventListener('pointerdown', event => {
    const rail = event.target.closest('[data-slide]');
    if (!rail || !event.isPrimary || event.button !== 0) return;
    gesture = {rail, x:event.clientX, y:event.clientY, id:event.pointerId};
    rail.setPointerCapture(event.pointerId);
  });
  easy.el.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const limit = gesture.rail.clientWidth - 64;
    const distance = event.clientX - gesture.x;
    const offset = gesture.rail.dataset.slide === 'start' ? Math.max(0, Math.min(limit,distance)) : Math.min(0, Math.max(-limit,distance));
    gesture.rail.style.setProperty('--cb-slide-x', `${offset}px`);
  });
  function finishSlide(event, cancelled) {
    if (gesture?.id !== event.pointerId) return;
    const {rail,x,y} = gesture;
    gesture = null; rail.style.removeProperty('--cb-slide-x');
    const dx = event.clientX - x;
    if (cancelled || Math.abs(dx) < Math.abs(event.clientY - y)) return;
    const threshold = rail.clientWidth * .38;
    if (rail.dataset.slide === 'start' && dx > threshold) startRide();
    if (rail.dataset.slide === 'stop' && dx < -threshold) stopRide();
  }
  easy.el.addEventListener('pointerup', event => finishSlide(event, false));
  easy.el.addEventListener('pointercancel', event => finishSlide(event, true));
  easy.el.addEventListener('lostpointercapture', event => finishSlide(event, true));

  const shopOrigins = {libero:'Bern', zvv:'Zürich HB'};
  const shopDeps = () => {
    const bookings = Object.keys(parkingSites).map(id => {
      const booking = findParking(id);
      return booking ? `${booking.id}:${booking.hours}` : '';
    }).join('|');
    return `${preferences.account}:${preferences.location}:${bookings}`;
  };
  const shopGlyphs = {
    traveller:'<circle cx="12" cy="8" r="3"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/><circle cx="12" cy="12" r="10"/>',
    edit:'<path d="m4 16 11-11c2-2 5 1 3 3L7 19l-4 1zM13 7l4 4"/>',
    ticket:'<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2"/>'
  };
  const shopGlyph = key => `<svg class="cb-shop-glyph" viewBox="0 0 24 24" aria-hidden="true">${shopGlyphs[key]}</svg>`;
  const parkingStatus = id => {
    const booking = findParking(id);
    return booking ? `Sample parking active until ${clock(parkingStart + booking.hours * 60)}` : `${parkingSites[id].place} · Sample parking`;
  };
  function quickAccess(products) {
    const origin = shopOrigins[shopOrigin], booking = findParking(quickParking);
    const shortcut = (label, action, price) => row(`${shopGlyph('ticket')}<span>${label}</span>`, '', action, price);
    return `<div class="cb-shop-quick">
      <div class="cb-shop-traveller">${row(`${shopGlyph('traveller')}<span>Sample traveller</span>`, preferences.account ? 'Linked sample SwissPass account' : 'Guest · preset sample traveller', 'profile')}</div>
      <section class="cb-shop-shortcuts" aria-label="Regional tickets">
        ${row(origin ? `From: ${origin}` : 'From: Choose a sample stop', preferences.location ? 'Sample location only' : 'Location off · manual selection', 'origin', shopGlyph('edit'))}
        ${shortcut('Short-distance and single tickets', 'quick-regional:single')}
        ${shortcut('Regional day pass', 'quick-regional:day')}
      </section>
      <section class="cb-shop-shortcuts" aria-label="Park and Rail">
        ${row(`P+Rail: ${parkingSites[quickParking].title}`, parkingStatus(quickParking), 'pick-parking', shopGlyph('edit'))}
        ${booking ? shortcut('Manage sample parking', `manage:${quickParking}`) : [4, 24].map(hours => shortcut(`Parking ticket · ${hours} hours`, `quick-parking:${hours}`, money(parkingPrice(quickParking, hours)))).join('')}
      </section>
      <section class="cb-shop-products" aria-labelledby="cb-shop-products"><h2 id="cb-shop-products">Products</h2>${products}</section>
    </div>`;
  }
  function openParkingPicker() {
    const opener = shop.el.querySelector('[data-cb="pick-parking"]');
    const options = Object.entries(parkingSites).map(([id, site]) => row(site.title, `${site.place} · ${money(site.day)} / 24 h`, `pick-site:${id}`, id === quickParking ? 'Selected' : '')).join('');
    shop.el.insertAdjacentHTML('beforeend', `<dialog class="cb-parking-picker" aria-labelledby="cb-parking-picker-title"><div class="cb-picker-title"><h2 id="cb-parking-picker-title">Choose P+Rail location</h2>${button('<span aria-hidden="true">×</span><span class="sr-only">Close</span>', 'cancel-picker')}</div>${quiet('Sample locations only. No device location is used.')}${card(options)}<div class="cb-picker-footer">${button('Cancel', 'cancel-picker')}</div></dialog>`);
    const sheet = shop.el.lastElementChild;
    sheet.addEventListener('cancel', event => {
      event.preventDefault(); sheet.close();
    });
    sheet.addEventListener('close', () => {
      sheet.remove();
      if (opener.isConnected) opener.focus({preventScroll:true});
    }, {once:true});
    sheet.showModal();
  }

  function shopShortcut(kind, id, field, value) {
    const pending = drafts.get(`${kind}:${id}`);
    if (pending && pending[field] !== value) Object.assign(pending, {[field]:value, stage:'options', attempt:'ready', decline:false});
    checkoutFromShop(kind, id, pending ? null : {[field]:value});
  }

  function drawShop(top = false) {
    shopSignature = shopDeps();
    let title = 'Shop & Services', content, back = null;
    const sectionRows = ids => card(ids.map(id => row(specs[id].title, specs[id].place, `pass:${id}`)).join(''));
    if (shopView === 'home') {
      content = segment('Shop and services','shop-section',shopSection,[['shop','Quick access'],['services','Services']],true)
        + (shopSection === 'shop'
          ? quickAccess(group('Regional transport', sectionRows(['libero','zvv'])) + group('Day passes', sectionRows(['day','halfday','bike','dog'])))
          : `<div class="cb-inset">${group('Parking at the station', card(Object.entries(parkingSites).map(([id, site]) => row(site.title, parkingStatus(id), `parking:${id}`)).join('') + row('Find parking in Plan','Nearby map · parking filter','nearby')))}
            ${group('At Thun station', card(Object.entries(serviceInfo).map(([id,[name,place]]) => row(name, place, `service:${id}`)).join('')))}</div>`);
    } else if (shopView === 'origin') {
      title = 'Choose departure stop'; back = shopBack;
      content = `<div class="cb-inset">${quiet('Choose a sample stop to see local offers. No device location is used.')}
        ${group('Sample stops', card(select('From', 'shop-origin', originDraft, [['','Choose a sample stop'], ...Object.entries(shopOrigins).map(([id, stop]) => [id, `${stop} · ${specs[id].title}`])])))}
        <div class="cb-actions">${originDraft ? primary('Save','save-origin') : '<button type="button" class="cb-button" disabled>Save</button>'}${button('Cancel','shop-back')}</div></div>`;
    } else if (shopView === 'parking') {
      const site = parkingSites[shopId], booking = findParking(shopId), occupancy = site.occupancy;
      title = site.title; back = shopBack;
      content = `<div class="cb-inset"><div class="cb-parking-banner"><strong>P+R</strong><span><strong>${site.title}</strong><small>${site.place} · ${site.distance} m from station · Sample</small></span></div>
        <div class="cb-actions">${booking ? primary('Manage sample parking', `manage:${shopId}`) : primary('Book', 'buy-parking')}${shopId === 'thun' ? button('Show in Nearby','nearby') : ''}${button('Cancel','shop-back')}</div>
        ${group('Utilization · sample', card(`<div role="img" aria-label="Sample utilization peaks before noon, with a second peak in the afternoon"><div class="cb-histogram" aria-hidden="true">${occupancy.map((percent,index) => `<i style="--cb-fill:${percent}%"${index === 10 ? ' class="cb-peak"' : ''}></i>`).join('')}</div><div class="cb-chart-axis" aria-hidden="true"><span>06:00</span><span>12:00</span><span>18:00</span></div></div>`))}
        ${group('Rates and access', card(`${lineItems(parkingRates(shopId).map(([hours,price]) => [`${hours} h`,price]))}${quiet('Sample access all day. Rates and utilisation are illustrative. No parking space is reserved.')}`))}</div>`;
    } else if (shopView === 'pass') {
      const spec = specs[shopId]; title = spec.title; back = shopBack;
      content = `<div class="cb-inset">${group('Area of validity', card(`${quiet(spec.place)}${quiet(spec.desc)}`))}${primary('Choose ticket', 'buy-pass')}${shopId === 'halfday' && !preferences.halfFare ? button('Manage sample travelcard','profile') : ''}</div>`;
    } else {
      const [label,place,description,conditions,directions] = serviceInfo[shopId]; title = label; back = shopBack;
      content = `<div class="cb-inset">${group(place, card(quiet(description) + '<ul class="cb-service-list">' + conditions.map(line => `<li>${line}</li>`).join('') + '</ul>'))}${group('At the station', card(`<details class="cb-details"><summary>Access and directions</summary><ul class="cb-service-list">${directions.map(line => `<li>${line}</li>`).join('')}</ul></details>`))}${shopId === 'bicycle' ? primary('View Bike Day Pass','pass:bike') : ''}${button('Plan a trip from Thun','onward')}</div>`;
    }
    paint(shop,title,content,back,top);
  }
  function restoreShop(view, id, back, scroll, action) {
    shopView = view; shopId = id; shopBack = back;
    drawShop();
    shop.el.parentElement.scrollTop = scroll;
    const opener = Array.from(shop.el.querySelectorAll('[data-cb]')).find(control => control.dataset.cb === action);
    opener?.focus({preventScroll:true});
  }
  function openShop(view, id, action) {
    const previous = [shopView, shopId, shopBack, shop.el.parentElement.scrollTop, action];
    shopBack = () => restoreShop(...previous);
    shopView = view; shopId = id; drawShop(true);
  }
  listen(shop, (action, arg) => {
    if (action === 'shop-section') { shopSection = arg; return drawShop(); }
    if (action === 'origin' || (action === 'quick-regional' && !shopOrigin)) {
      originDraft = shopOrigin;
      return openShop('origin', '', arg ? `${action}:${arg}` : action);
    }
    if (action === 'save-origin') { shopOrigin = originDraft; return shopBack(); }
    if (action === 'shop-back') return shopBack();
    if (action === 'quick-regional') return shopShortcut('pass', shopOrigin, 'product', arg);
    if (action === 'pick-parking') return openParkingPicker();
    if (action === 'cancel-picker' || action === 'pick-site') {
      const sheet = shop.el.querySelector('.cb-parking-picker[open]');
      const scroll = shop.el.parentElement.scrollTop;
      sheet.close();
      if (action === 'pick-site') {
        quickParking = arg;
        restoreShop(shopView, shopId, shopBack, scroll, 'pick-parking');
      }
      return;
    }
    if (action === 'quick-parking') return shopShortcut('parking', quickParking, 'hours', Number(arg));
    if (action === 'nearby') return Board.go('plan', {nearby:'parking'});
    if (action === 'profile') return profile('account');
    if (action === 'onward') return Board.go('plan', {from:'Thun',to:Board.sample.from});
    if (action === 'buy-pass') return checkoutFromShop('pass', shopId);
    if (action === 'buy-parking') return checkoutFromShop('parking', shopId);
    if (action === 'manage') return Board.go('tickets', {receiptId:findParking(arg).id});
    openShop(action, arg, arg ? `${action}:${arg}` : action);
  }, (field, value) => {
    if (field === 'shop-origin') { originDraft = value; drawShop(); }
  });
  tickets.el.addEventListener('board:clear', () => {
    drafts.clear(); draft = null; refundAttempt = 'ready'; ticketFilter = 'valid'; ticketView = beforeRide = beforeSwiss = 'list'; ticketId = ''; drawTickets();
  });
  easy.el.addEventListener('board:clear', () => {
    rideHistory.length = 0; rideSetup = {origin:'Biel/Bienne', cls:'2', bicycle:0, dog:0}; rideExtras = null; rideOptIn = false; selectedRide = 0; rideIssue = ''; rideView = 'home'; drawEasy();
    rideReports.clear(); reportStop = ''; reportError = false; historyFromTickets = false;
  });
  shop.el.addEventListener('board:clear', () => {
    shopView = 'home'; shopSection = 'shop'; shopId = shopOrigin = originDraft = ''; quickParking = 'thun'; shopBack = null; drawShop();
  });
})();
