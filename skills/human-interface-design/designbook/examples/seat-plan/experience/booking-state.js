(() => {
  'use strict';

  const hall = 'Cedar Concert Hall';
  const sections = [
    {id:'main-floor', name:'Main Floor', shortName:'Floor'},
    {id:'box-level', name:'Box Level', shortName:'Boxes'},
    {id:'lower-balcony', name:'Lower Balcony', shortName:'Lower'},
    {id:'upper-balcony', name:'Upper Balcony', shortName:'Upper'},
    {id:'gallery', name:'Gallery', shortName:'Gallery'},
    {id:'terrace', name:'Terrace', shortName:'Terrace'},
  ];
  const schedule = [
    {
      id:'night-crossing', title:'Night Crossing', genre:'Orchestral',
      description:'Strings gather around a solo piano for a programme of night journeys and dances.',
      program:['Florence Price · Dances in the Canebrakes', 'Maurice Ravel · Piano Concerto in G', 'Jean Sibelius · Symphony No. 5'],
      performers:['Cedar Orchestra', 'Eleanor Reed, conductor', 'Nina Ito, piano'],
      notes:'About two hours with one interval. The piano sits near the front of the stage.',
      performances:[
        {id:'crossing-thu', dateISO:'2027-02-11', dateLabel:'Thu, Feb 11', time:'7:30 PM', venue:hall, offerCodes:['STUDENT']},
        {id:'crossing-fri', dateISO:'2027-02-12', dateLabel:'Fri, Feb 12', time:'1:30 PM', venue:hall, offerCodes:[]},
        {id:'crossing-sat', dateISO:'2027-02-13', dateLabel:'Sat, Feb 13', time:'7:30 PM', venue:hall, offerCodes:[]},
      ],
    },
    {
      id:'river-suite', title:'River Suite', genre:'Chamber',
      description:'A string quartet follows the river from a quiet tributary to the open sea.',
      program:['Bedřich Smetana · String Quartet No. 1', 'Caroline Shaw · Entr’acte', 'Claude Debussy · String Quartet'],
      performers:['Cedar Quartet'],
      notes:'About 85 minutes without an interval. The quartet plays from the centre of the stage.',
      performances:[
        {id:'river-sun', dateISO:'2027-02-21', dateLabel:'Sun, Feb 21', time:'3:00 PM', venue:hall, offerCodes:['STUDENT']},
        {id:'river-tue', dateISO:'2027-02-23', dateLabel:'Tue, Feb 23', time:'7:30 PM', venue:hall, offerCodes:[]},
      ],
    },
    {
      id:'winter-brass', title:'Winter Brass', genre:'Brass',
      description:'Horns, trumpets and trombones trade dance tunes across the hall.',
      program:['Giovanni Gabrieli · Canzon septimi toni', 'Paul Hindemith · Morgenmusik', 'Eric Ewazen · Colchester Fantasy'],
      performers:['Cedar Brass Ensemble', 'Miles Sato, director'],
      notes:'About 70 minutes without an interval.',
      performances:[
        {id:'brass-sun', dateISO:'2027-02-28', dateLabel:'Sun, Feb 28', time:'3:00 PM', venue:hall, offerCodes:[]},
      ],
    },
    {
      id:'open-rehearsal', title:'Open Rehearsal', genre:'Orchestral',
      description:'Hear the Cedar Orchestra rehearse two overtures, with short pauses to work through the score.',
      program:['Ludwig van Beethoven · Egmont Overture', 'Louise Farrenc · Overture No. 2'],
      performers:['Cedar Orchestra', 'Eleanor Reed, conductor'],
      notes:'About 55 minutes without an interval. Admission is free, but each guest needs a seat.',
      performances:[
        {id:'rehearsal-sun', dateISO:'2027-03-07', dateLabel:'Sun, Mar 7', time:'11:00 AM', venue:hall, offerCodes:[]},
      ],
    },
  ];
  // Each character describes a physical position: seat, aisle, wheelchair bay, companion or swing-arm.
  const floorPlans = [[
    ['A','ssssssss|ssssssss'], ['B','ssssssss|ssssssss'], ['C','ssssssss|ssssssss'],
    ['D','ssssssss|ssssssss'], ['E','swcsssss|sssswcsa'], ['F','ssssssss|ssssssss'],
  ], [
    ['A','ssss|ssss|ssss'], ['B','ssss|ssss|ssss'], ['C','ssss|ssss|ssss'],
  ], [
    ['A','ssssssss|ssssssss'], ['B','ssssssss|ssssssss'], ['C','ssssssss|ssssssss'],
    ['D','ssssssss|ssssssss'], ['E','ssssssss|ssssssss'],
  ], [
    ['A','sssssss|sssssss'], ['B','sssssss|sssssss'], ['C','sssssss|sssssss'], ['D','sssssss|sssssss'],
  ], [
    ['A','ssssss|ssssss'], ['B','ssssss|ssssss'], ['C','ssssss|ssssss'],
  ], [
    ['A','ssss|ssss'], ['B','ssss|ssss'], ['C','ssss|ssss'],
  ]];
  const seatKinds = {s:'regular', w:'wheelchair', c:'companion', a:'swing-arm'};
  const priceBands = [
    [17900,13900,9900], [19900,15900,11900], [18900,14900,11900],
    [12900,9900,7900], [8900,6900,4900], [7900,5900,3900],
  ];
  const availability = {
    'crossing-thu':{masks:['..xx..x........x', 'x.....x...xx', 'xx.x....x.x....x', 'x.x..xx.....x.', 'x....x...xx.', '...x...x'], stride:3, fee:1000, priceDelta:0},
    'crossing-fri':{masks:['.xx.x....xxx.x..', '.x....xxx...', 'x..x....xx...xx.', 'x...xxx.x.....', '..xx...x....', 'x.......'], stride:5, fee:1000, priceDelta:-2000},
    'crossing-sat':{soldOut:true, fee:1000, priceDelta:0},
    'river-sun':{masks:['.x....x....x.x..', '..xx.......x', '....x...x......x', '....xx........', '.x.......x..', '..x....x'], stride:7, fee:800, priceDelta:-1000},
    'river-tue':{masks:['xx..xxx.x..x..xx', 'xxxxx...xxxx', 'xxx..xxx...xxxx.', '..xxxxxxxx....', 'xxxxxx...xxx', 'xxxx.xx.'], stride:1, fee:800, priceDelta:-1600},
    'brass-sun':{masks:['x.......x.......', '.x.........x', '.xx..........x..', '....x.......x.', '.....x......', '...x....'], stride:2, fee:700, priceDelta:-1800},
    'rehearsal-sun':{masks:['.x........x.....', '......x.....', '.....x..........', '..x...........', '....x.......', '.......x'], stride:4, fee:0, free:true},
  };

  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  }

  const house = freeze(sections.flatMap((section, level) => floorPlans[level].flatMap(([row, pattern], rowIndex, rows) => {
    let number = 0;
    return [...pattern].flatMap((cell, column) => {
      if (cell === '|') return [];
      number++;
      const id = `${section.id}:${row}${number}`;
      const adjacent = [];
      if (pattern[column - 1] && pattern[column - 1] !== '|') adjacent.push(`${section.id}:${row}${number - 1}`);
      if (pattern[column + 1] && pattern[column + 1] !== '|') adjacent.push(`${section.id}:${row}${number + 1}`);
      const edge = Math.min(column, pattern.length - 1 - column);
      const band = edge < 3 ? 2 : rowIndex < 3 ? 0 : 1;
      return [{
        id, sectionId:section.id, row, number, zone:`${level + 1}${'ABC'[band]}`,
        kind:seatKinds[cell], partial:section.id === 'lower-balcony' && row === 'D' && number === 14 || edge === 0 && level > 0,
        position:{x:(column + 0.5) / pattern.length, y:(rowIndex + 0.5) / rows.length}, adjacent,
        level, band, rowIndex,
      }];
    });
  })));

  const inventory = new Map();
  const performances = new Map();
  const eventsByPerformance = new Map();
  const events = freeze(schedule.map(event => ({...event, performances:event.performances.map(performance => {
    const fixture = availability[performance.id];
    const stock = new Map();
    let fromCents = Infinity;
    let openCount = 0;
    for (const {level, band, rowIndex, ...seat} of house) {
      const mask = fixture.masks?.[level];
      const offset = mask && (seat.number - 1 + rowIndex * fixture.stride) % mask.length;
      const comparisonPair = (performance.id === 'crossing-thu' && seat.sectionId === 'lower-balcony' && seat.row === 'D' && [14,15].includes(seat.number));
      const accessPair = (performance.id === 'crossing-fri' && seat.sectionId === 'main-floor' && seat.row === 'E' && [2,3].includes(seat.number));
      const available = !fixture.soldOut && (comparisonPair || accessPair || mask[offset] !== 'x');
      const ticketCents = fixture.free ? 0 : priceBands[level][band] + fixture.priceDelta;
      const standard = {code:'standard', label:'Standard', ticketCents, feeCents:fixture.fee};
      const student = performance.offerCodes.includes('STUDENT') && seat.kind === 'regular' && (band === 2 || level >= 4)
        ? {code:'student', label:'Student', ticketCents:Math.max(0, 1800 - fixture.fee), feeCents:fixture.fee}
        : null;
      stock.set(seat.id, freeze({seat, available, standard, student}));
      if (available) {
        fromCents = Math.min(fromCents, ticketCents + fixture.fee);
        openCount++;
      }
    }
    inventory.set(performance.id, stock);
    const entry = {...performance, availability:!openCount ? 'sold-out' : openCount < 150 ? 'limited' : 'available', fromCents:openCount ? fromCents : null};
    performances.set(entry.id, entry);
    return entry;
  })})));
  for (const event of events) for (const performance of event.performances) eventsByPerformance.set(performance.id, event);
  freeze(sections);
  const dollars = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
  const money = cents => dollars.format(cents / 100);
  const fail = message => ({ok:false, message});
  const rehearsalHoldSeconds = 8 * 60;

  function sum(lines) {
    let ticketCents = 0;
    let feeCents = 0;
    for (const {price} of lines) {
      ticketCents += price.ticketCents;
      feeCents += price.feeCents;
    }
    return {count:lines.length, ticketCents, feeCents, totalCents:ticketCents + feeCents};
  }

  window.createBookingState = function createBookingState(onChange) {
    const draft = new Map();
    const ordered = new Map();
    const offers = new Map();
    let latest = null;
    let orderNumber = 0;
    let remainingSeconds = 0;
    let holdReason = null;
    let releasedPerformanceId;
    const key = (performanceId, seatId) => `${performanceId}/${seatId}`;
    const pricesFor = (performanceId, stock) => stock.student && offers.get(performanceId) === 'STUDENT' ? [stock.standard, stock.student] : [stock.standard];
    const changed = message => {
      onChange(message);
      return {ok:true, message};
    };

    function startHold() {
      if (draft.size) return;
      remainingSeconds = rehearsalHoldSeconds;
      holdReason = null;
      releasedPerformanceId = undefined;
    }

    function endHold(reason) {
      for (const line of draft.values()) releasedPerformanceId = line.performanceId;
      draft.clear();
      remainingSeconds = 0;
      holdReason = reason;
      return changed(reason === 'expired'
        ? 'Rehearsal hold expired. Unconfirmed seats were released.'
        : 'Unconfirmed rehearsal seats were released.');
    }

    function seatView(performanceId, stock) {
      const id = key(performanceId, stock.seat.id);
      const status = ordered.has(id) ? 'ordered' : draft.has(id) ? 'selected' : stock.available ? 'available' : 'unavailable';
      return {...stock.seat, status, prices:status === 'unavailable' || status === 'ordered' ? [] : pricesFor(performanceId, stock)};
    }

    function readLines(performanceId) {
      const lines = [];
      for (const line of draft.values()) {
        if (performanceId && line.performanceId !== performanceId) continue;
        const stock = inventory.get(line.performanceId).get(line.seatId);
        lines.push({...line, seat:seatView(line.performanceId, stock), price:line.priceCode === 'student' ? stock.student : stock.standard});
      }
      return lines;
    }

    function prepareLine(performanceId, seatId, priceCode, editing, pending, pendingStudents = 0) {
      const stock = inventory.get(performanceId)?.get(seatId);
      const id = key(performanceId, seatId);
      if (pending?.has(id)) return fail('The group contains the same seat twice.');
      if (!stock?.available || ordered.has(id)) return fail('This seat is not available for this performance.');
      const existing = draft.get(id);
      if (editing && !existing) return fail('This seat is not in your selection.');
      if (!editing && existing) return fail('This seat is already in your selection.');
      const code = priceCode ?? 'standard';
      if (!pricesFor(performanceId, stock).some(price => price.code === code)) {
        return fail('This price is not offered for this seat and performance.');
      }
      if (code === 'student' && existing?.priceCode !== code) {
        let studentCount = pendingStudents;
        for (const line of draft.values()) if (line.performanceId === performanceId && line.priceCode === code) studentCount++;
        for (const line of ordered.values()) if (line.performanceId === performanceId && line.priceCode === code) studentCount++;
        if (studentCount >= 2) return fail('The student offer allows two tickets per performance.');
      }
      return {ok:true, id, line:{performanceId, seatId, priceCode:code}, seat:stock.seat, unchanged:existing?.priceCode === code};
    }

    function setLine(performanceId, seatId, priceCode, editing) {
      const prepared = prepareLine(performanceId, seatId, priceCode, editing);
      if (!prepared.ok) return prepared;
      if (prepared.unchanged) return {ok:true,message:'The selected price is unchanged.'};
      if (!editing) startHold();
      draft.set(prepared.id, prepared.line);
      return changed(editing ? 'Ticket price updated.' : `Row ${prepared.seat.row}, seat ${prepared.seat.number} added.`);
    }

    function addSeats(performanceId, requests) {
      if (!requests.length) return fail('Choose seats before adding a group.');
      const pending = new Map();
      let pendingStudents = 0;
      for (const {seatId, priceCode} of requests) {
        const prepared = prepareLine(performanceId, seatId, priceCode, false, pending, pendingStudents);
        if (!prepared.ok) return prepared;
        pending.set(prepared.id, prepared.line);
        if (prepared.line.priceCode === 'student') pendingStudents++;
      }
      startHold();
      for (const [id, line] of pending) draft.set(id, line);
      return changed(`${pending.size} ${pending.size === 1 ? 'seat' : 'seats'} added.`);
    }

    return Object.freeze({
      events, sections, money,
      performance: id => performances.get(id),
      eventFor: id => eventsByPerformance.get(id),
      offer: id => offers.get(id) ?? null,
      applyOffer(performanceId, code) {
        const performance = performances.get(performanceId);
        if (!performance || performance.availability === 'sold-out') return fail('Offers are unavailable for this performance.');
        const next = code?.trim().toUpperCase() || null;
        if (next && !performance.offerCodes.includes(next)) return fail('This offer is not valid for this performance.');
        if (next === (offers.get(performanceId) ?? null)) return {ok:true, message:next ? 'Student offer active.' : 'No offer active.'};
        if (next) offers.set(performanceId, next);
        else {
          offers.delete(performanceId);
          let repriced = 0;
          for (const line of draft.values()) {
            if (line.performanceId !== performanceId || line.priceCode !== 'student') continue;
            line.priceCode = 'standard';
            repriced++;
          }
          if (repriced) return changed('Student offer removed. Student seats now use the standard price.');
        }
        return changed(next ? 'Student offer active on eligible seats.' : 'Student offer removed.');
      },
      seats(performanceId, sectionId) {
        const stock = inventory.get(performanceId);
        if (!stock) return [];
        const seats = [];
        for (const entry of stock.values()) {
          if (!sectionId || entry.seat.sectionId === sectionId) seats.push(seatView(performanceId, entry));
        }
        return seats;
      },
      inspectSeat(performanceId, seatId) {
        const stock = inventory.get(performanceId)?.get(seatId);
        return stock && seatView(performanceId, stock);
      },
      lines: readLines,
      addSeat: (performanceId, seatId, priceCode) => setLine(performanceId, seatId, priceCode, false),
      addSeats,
      rehearsalHold() {
        return {remainingSeconds, reason:holdReason, lastPerformanceId:releasedPerformanceId};
      },
      advanceRehearsalClock(seconds) {
        if (!draft.size) return fail('There is no active rehearsal hold.');
        if (!Number.isSafeInteger(seconds) || seconds < 1) return fail('Advance the rehearsal clock by whole seconds.');
        if (seconds >= remainingSeconds) return endHold('expired');
        remainingSeconds -= seconds;
        return changed('Rehearsal clock advanced.');
      },
      releaseRehearsalHold() {
        if (!draft.size) return fail('There is no active rehearsal hold.');
        return endHold('released');
      },
      setPriceType: (performanceId, seatId, priceCode) => setLine(performanceId, seatId, priceCode, true),
      removeSeat(performanceId, seatId) {
        if (!draft.delete(key(performanceId, seatId))) return fail('This seat is not in your selection.');
        if (!draft.size) remainingSeconds = 0;
        return changed('Seat removed from the selection.');
      },
      total: performanceId => sum(readLines(performanceId)),
      confirmLocal() {
        const lines = readLines();
        if (!lines.length) return fail('Add seats before confirming a rehearsal order.');
        latest = freeze({reference:`CED-${String(++orderNumber).padStart(4,'0')}`, lines, totals:sum(lines)});
        for (const [id, line] of draft) ordered.set(id, line);
        draft.clear();
        remainingSeconds = 0;
        return {...changed('Rehearsal order confirmed. No purchase or payment was made.'), order:latest};
      },
      lastOrder: () => latest,
    });
  };
})();
