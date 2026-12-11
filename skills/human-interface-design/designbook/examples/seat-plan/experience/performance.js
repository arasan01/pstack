window.createPerformanceWorkspace = function createPerformanceWorkspace(root, booking, navigation) {
  const DATE = new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'});
  const DAY = new Intl.DateTimeFormat('en-US', {weekday:'long', month:'short', day:'numeric', year:'numeric', timeZone:'UTC'});
  const MONTH = new Intl.DateTimeFormat('en-US', {month:'short', year:'numeric', timeZone:'UTC'});
  const dates = booking.events.flatMap(event => event.performances.map(performance => ({event, performance})))
    .sort((a,b) => a.performance.dateISO.localeCompare(b.performance.dateISO));
  const utc = date => new Date(`${date}T00:00:00Z`);
  const iso = date => date.toISOString().slice(0,10);
  const firstMonth = utc(`${dates[0].performance.dateISO.slice(0,7)}-01`);
  const lastMonth = utc(`${dates.at(-1).performance.dateISO.slice(0,7)}-01`);
  const filters = {genre:[], ensemble:[], soloist:[], venue:[]};
  const calendar = {month:firstMonth, day:'', layout:'program', cost:'all', filters, scroll:0, focus:''};
  const chosenDates = new Map();
  const detailScroll = new Map();
  const localBack = [];
  let panel = 'calendar', eventId = '', artworkIndex = 0, quantity = 0, returnToWorkspace = false;
  root.classList.add('sp-performance');
  root.innerHTML = '<div class="sp-perf-scroll"></div>';
  const page = root.firstElementChild;
  const scrollTo = top => window.scrollTo({top, behavior:'instant'});

  const e = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const button = (action, label, key = action, style = 'link', value = '', attrs = '') =>
    `<button type="button" class="sp-p-${style}" data-perf-action="${e(action)}" data-focus-key="${e(key)}" data-value="${e(value)}" ${attrs}>${label}</button>`;
  const heading = text => `<h1 tabindex="-1" data-focus-key="performance-heading">${e(text)}</h1>`;
  const availability = {available:'Available', limited:'Limited availability', 'sold-out':'Sold out'};
  const selectedEvent = () => booking.events.find(event => event.id === eventId);
  const students = row => row.performance.offerCodes.find(code => code.toUpperCase() === 'STUDENT');
  const performerTypes = event => ({ensemble:event.performers.filter(name => /orchestra|chorus|ensemble|choir|quartet/i.test(name)),
    soloist:event.performers.filter(name => !/orchestra|chorus|ensemble|choir|quartet/i.test(name))});
  const genres = event => Array.isArray(event.genre) ? event.genre : [event.genre];
  const unique = values => [...new Set(values)].sort((a,b) => a.localeCompare(b));
  const options = {genre:unique(booking.events.flatMap(genres)), ensemble:unique(booking.events.flatMap(event => performerTypes(event).ensemble)),
    soloist:unique(booking.events.flatMap(event => performerTypes(event).soloist)), venue:unique(dates.map(row => row.performance.venue))};

  function focus(key) {
    const node = [...page.querySelectorAll('[data-focus-key]')].find(item =>
      item.dataset.focusKey === key && !item.matches(':disabled') && item.getClientRects().length);
    (node || page.querySelector('h1'))?.focus({preventScroll:true});
  }

  function capture() {
    if (panel === 'calendar') {
      calendar.scroll = window.scrollY;
      if (root.contains(document.activeElement)) calendar.focus = document.activeElement.dataset.focusKey || '';
    }
    if (panel === 'detail') detailScroll.set(eventId, window.scrollY);
  }

  function go(next, nextEvent = '', sourceKey = '', push = true) {
    capture();
    if (push) localBack.push({panel, eventId, sourceKey, artworkIndex, scroll:window.scrollY});
    if (nextEvent && nextEvent !== eventId) artworkIndex = 0;
    panel = next;
    if (nextEvent) eventId = nextEvent;
    render();
    scrollTo(panel === 'calendar' ? calendar.scroll : 0);
    focus(panel === 'calendar' && calendar.focus ? calendar.focus : 'performance-heading');
  }

  function back() {
    const item = localBack.pop();
    if (!item) {
      if (returnToWorkspace) navigation.back();
      else if (panel !== 'calendar') go('calendar', '', '', false);
      return;
    }
    panel = item.panel;
    eventId = item.eventId;
    artworkIndex = item.artworkIndex;
    render();
    scrollTo(item.scroll);
    focus(item.sourceKey || 'performance-heading');
  }

  function breadcrumb(label) {
    const backButton = localBack.length || returnToWorkspace
      ? button('back', 'Back', 'performance-back') : '';
    return `<div class="sp-p-crumb">${backButton}${backButton ? '<span aria-hidden="true">/</span>' : ''}${panel === 'calendar' ? 'What’s On' : `${button('calendar', 'What’s On')}<span aria-hidden="true">/</span>${e(label)}`}</div>`;
  }

  function matches({event, performance}) {
    const people = performerTypes(event);
    const fields = {genre:genres(event), ...people, venue:[performance.venue]};
    return (calendar.cost === 'all' || (calendar.cost === 'free') === (performance.fromCents === 0)) &&
      Object.entries(filters).every(([key, values]) => !values.length || values.some(value => fields[key].includes(value)));
  }

  function calendarGrid() {
    const month = calendar.month;
    const monthISO = iso(month).slice(0,7);
    const todayByFixture = dates[0].performance.dateISO;
    const validDays = new Set(dates.filter(matches).map(row => row.performance.dateISO));
    const days = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth()+1, 0)).getUTCDate();
    const firstDay = month.getUTCDay();
    const cellCount = Math.ceil((firstDay + days) / 7) * 7;
    return `<div class="sp-p-month">
      <div class="sp-p-month-title">${button('month','‹','performance-month-prev','icon','-1',`aria-label="Previous month" ${month <= firstMonth ? 'disabled' : ''}`)}
        <strong>${MONTH.format(month)}</strong>${button('month','›','performance-month-next','icon','1',`aria-label="Next month" ${month >= lastMonth ? 'disabled' : ''}`)}</div>
      <div class="sp-p-week" aria-hidden="true">${['S','M','T','W','Th','F','S'].map(day => `<span>${day}</span>`).join('')}</div>
      <div class="sp-p-days">${Array.from({length:cellCount}, (_,index) => {
        const date = new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth(), index - firstDay + 1));
        const value = iso(date);
        const active = calendar.day === value;
        if (!value.startsWith(monthISO) || !validDays.has(value)) return `<span aria-hidden="true">${date.getUTCDate()}</span>`;
        return button('day', date.getUTCDate(), `performance-day-${value}`, 'day', value,
          `aria-label="${DAY.format(date)}" aria-pressed="${active}" ${value === todayByFixture ? 'data-first-day' : ''}`);
      }).join('')}</div>
    </div>`;
  }

  function datesText(performances) {
    const first = utc(performances[0].dateISO), last = utc(performances.at(-1).dateISO);
    if (first.getTime() === last.getTime()) return DATE.format(first);
    if (first.getUTCMonth() !== last.getUTCMonth() || first.getUTCFullYear() !== last.getUTCFullYear()) return `${DATE.format(first)} – ${DATE.format(last)}`;
    return `${new Intl.DateTimeFormat('en-US',{month:'short',timeZone:'UTC'}).format(first)} ${first.getUTCDate()}–${last.getUTCDate()}, ${last.getUTCFullYear()}`;
  }

  function art(event, variant = 0, instance = event.id) {
    const genre = genres(event).join(' ');
    const film = /movie|film/i.test(genre);
    const orchestral = /orchestral|piano/i.test(genre) && !film;
    const prefix = `sp-p-art-${e(instance)}-${variant}`;
    const title = orchestral ? (variant ? 'Piano and concert lights' : 'A gold moon above a rising piano keyboard') : film ? 'Film reel beneath a marquee' : 'A river of strings in the evening sun';
    const ink = orchestral ? ['#091524','#2e4866','#f7cd86'] : film ? ['#121829','#344568','#f6cf89'] : ['#82342c','#e77a47','#ffdd9d'];
    let subject;
    if (orchestral && !variant) {
      const keys = Array.from({length:19},(_,i)=>{
        const a=i*3.55-57;
        return `<g transform="rotate(${a} 97 -35)">
          <path d="M84 365h26l5 181H79z" fill="#ffead1" stroke="#0e1926" stroke-width="2"/>
          ${[0,1,3,4,5].includes(i%7)?'<path d="M103 365h15l5 111h-18z" fill="#101c29"/>':''}</g>`;
      }).join('');
      subject = `<g fill="#ffe9bd">${Array.from({length:68},(_,i)=>`<circle cx="${(i*199)%705+8}" cy="${(i*i*71)%470+21}" r="${i%5===0?1.8:1}"/>`).join('')}</g>
        <circle cx="498" cy="172" r="109" fill="#f7cd86"/>
        <g stroke="#f7cd86" fill="none">${[115,124,145,181].map(r=>`<circle cx="498" cy="172" r="${r}" opacity=".45"/>`).join('')}</g>
        <path d="M0 335Q167 168 336 289T720 199V540H0Z" fill="#26425a"/>
        <path d="M0 289Q188 386 349 274T720 302V540H0Z" fill="#132739"/>
        <g fill="none" stroke="#efac62">${Array.from({length:17},(_,i)=>`<path d="M-20 ${240+i*8}Q170 ${485+i*7} 423 ${306+i*5}T785 ${210+i*14}" opacity="${.35+i*.03}" stroke-width="${i%5?1:2}"/>`).join('')}</g>
        <g transform="translate(20 0)">${keys}</g>`;
    } else if (orchestral) {
      subject = `<path d="M120 310h440v32H120z M155 342v72m362-72v72" stroke="#a67258" stroke-width="8" fill="#1e181e"/>
      <path d="M120 308Q188 91 500 129l62 180z" fill="#1a1416" stroke="#d8ae6b" stroke-width="3"/>
      ${Array.from({length:22},(_,i)=>`<rect x="${126+i*19.7}" y="311" width="18" height="28" fill="${i%3 ? '#dbb895' : '#956151'}"/>`).join('')}`;
    } else if (film) {
      subject = `<g fill="#e5b86f" transform="translate(392 239)"><circle r="131" fill="#221d2a" stroke="#e5b86f" stroke-width="5"/>${Array.from({length:6},(_,i)=>`<ellipse rx="25" ry="35" cy="-78" transform="rotate(${i*60})"/>`).join('')}<circle r="16"/></g><path d="M396 370q66 59 214 26t178-20" fill="none" stroke="#e5b86f" stroke-width="12" stroke-dasharray="20 8"/>`;
    } else {
      subject = `<circle cx="240" cy="243" r="160" fill="#ffcc8c"/>
        <path d="M0 296Q204 362 441 216T720 139V540H0Z" fill="#632f39"/>
        <path d="M0 212Q202 275 351 346T720 266V540H0Z" fill="#282b39"/>
        <g fill="none" stroke="#fed9ab">${Array.from({length:40},(_,i)=>`<path d="M-20 ${155+i*9} C161 ${500+i*2} 420 ${95+i*12} 758 ${242+i*9}" stroke-width="${i%5?1:3}" opacity="${.97-i*.015}"/>`).join('')}</g>`;
    }
    return `<svg class="sp-p-art" viewBox="0 0 720 540" role="img" aria-label="${title}"><defs>
      <radialGradient id="${prefix}"><stop stop-color="${ink[1]}"/><stop offset="1" stop-color="${ink[0]}"/></radialGradient>
      <pattern id="${prefix}-texture" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 1h4m-2 4h4" stroke="#e7bc99" opacity=".06"/></pattern></defs>
      <path d="M0 0h720v540H0z" fill="url(#${prefix})"/>${subject}
      <path d="M0 0h720v540H0z" fill="url(#${prefix}-texture)"/></svg>`;
  }

  function listing(row, byDay) {
    const {event, performance} = row;
    const k = `perf-event-${event.id}${byDay ? `-${performance.id}` : ''}`;
    return `<article class="sp-p-event">
      ${button('detail', art(event,0,k), `${k}-image`, 'image', performance.id, `aria-label="${e(event.title)}"`)}
      <div class="sp-p-event-text"><p class="sp-p-event-date">${e(byDay || event.performances.length === 1 ? `${DAY.format(utc(performance.dateISO))} · ${performance.time}` : datesText(event.performances))}</p>
        <h2>${button('detail',e(event.title),`${k}-title`,'title',performance.id)}</h2>
        <p class="sp-p-metadata">${genres(event).map(genre => button('genre',e(genre),`${k}-${genre}`,'link',genre)).join(', ')} <span aria-hidden="true">|</span> ${e(performance.venue)}</p>
        <p class="sp-p-description">${e(event.description)}</p>
        <div class="sp-p-text-actions">${button('detail','Event details',`${k}-detail`,'link',performance.id)}
          ${performance.availability === 'sold-out' ? '<span>Sold out</span>' : button('detail','Order now',`${k}-order`,'link',performance.id,'data-schedule')}</div>
      </div>
    </article>`;
  }

  function renderCalendar() {
    const results = dates.filter(row => matches(row) && (!calendar.day || row.performance.dateISO === calendar.day));
    const byDay = calendar.layout === 'date';
    const seen = new Set();
    const rows = byDay ? results : results.filter(({event}) => !seen.has(event.id) && seen.add(event.id));
    const filterCount = Object.values(filters).flat().length;
    return `<div class="sp-p-calendar">${localBack.length || returnToWorkspace ? breadcrumb('') : ''}
      <header class="sp-p-calendar-header"><div>${heading('Calendar')}<p class="sp-p-rehearsal">Sample dates and availability. No live bookings.</p></div>
        <div class="sp-p-selects">
          <select aria-label="By program or date" data-focus-key="calendar-layout" data-perf-field="layout"><option value="program">View by program</option><option value="date" ${byDay ? 'selected' : ''}>View by date</option></select>
          <select aria-label="Paid or free" data-focus-key="calendar-cost" data-perf-field="cost"><option value="all">All events</option><option value="paid" ${calendar.cost === 'paid' ? 'selected' : ''}>Paid events</option><option value="free" ${calendar.cost === 'free' ? 'selected' : ''}>Free events</option></select>
        </div>
      </header>
      <div class="sp-p-calendar-columns">
        <aside class="sp-p-calendar-side" aria-label="Calendar and filters">
          <div class="sp-p-inline-month">${calendarGrid()}</div>
          ${button('calendar-picker','Open calendar','performance-date-picker','primary')}
          <div class="sp-p-filter-box"><p>Filter by genre, ensemble, featured soloist and venue</p>${button('filters',`<span aria-hidden="true">☷</span> ${filterCount ? `Filters (${filterCount})` : 'Open filters'}`,'performance-filters','outline')}</div>
          <div class="sp-p-side-links">${button('packages','Subscribe to 2026/27','calendar-subscribe','primary')}${button('venues','Plan your visit','calendar-visit','outline')}${button('offers','Student tickets','calendar-student')}${button('access','Accessibility','calendar-access')}</div>
        </aside>
        <div class="sp-p-results" aria-label="Performances">
          ${calendar.day || filterCount ? `<div class="sp-p-results-summary"><span>${calendar.day ? e(DAY.format(utc(calendar.day))) : Object.values(filters).flat().map(e).join(' · ')}</span>${button('reset','Clear filters and date','calendar-clear')}</div>` : ''}
          ${rows.length ? rows.map(row => listing(row, byDay)).join('') : '<div class="sp-p-empty"><h2>No performances match</h2><p>Choose another date or clear the filters.</p>'+button('reset','Clear filters and date','calendar-empty-clear','outline')+'</div>'}
          <nav class="sp-p-compact-links" aria-label="More ticket and venue options">${button('packages','Subscribe','calendar-compact-subscribe')}${button('venues','Plan your visit','calendar-compact-visit')}${button('offers','Student tickets','calendar-compact-student')}${button('access','Accessibility','calendar-compact-access')}</nav>
        </div>
      </div>
    </div>`;
  }

  function performanceSelect(event, key = 'performance-date') {
    const id = chosenDates.get(event.id) || event.performances[0].id;
    return `<label class="sp-p-performance-select"><span>${event.performances.length} ${event.performances.length === 1 ? 'performance' : 'performances'}</span><select aria-label="Select a performance date" data-perf-field="performance" data-value="${e(event.id)}" data-focus-key="${key}">${event.performances.map(performance => `<option value="${e(performance.id)}" ${id === performance.id ? 'selected' : ''}>${e(`${DAY.format(utc(performance.dateISO))} · ${performance.time}${performance.availability === 'sold-out' ? ' · Sold out' : ''}`)}</option>`).join('')}</select></label>`;
  }

  function renderDetail() {
    const event = selectedEvent();
    const performance = booking.performance(chosenDates.get(event.id) || event.performances[0].id);
    const multipleArt = /orchestral|piano/i.test(genres(event).join(' '));
    const price = performance.availability === 'sold-out' ? 'Sold out'
      : performance.fromCents === 0 ? 'Free' : `${booking.money(performance.fromCents)}+ (incl. fees)`;
    const metadata = [['Venue',performance.venue],['Genre',genres(event).join(', ')],['Price',price]];
    return `<article class="sp-p-detail">
      <section class="sp-p-detail-top">${breadcrumb(event.title)}
        <div class="sp-p-hero"><div class="sp-p-hero-text"><p class="sp-p-eyebrow">${e(performerTypes(event).ensemble[0] || genres(event)[0])}</p>${heading(event.title)}
          <p class="sp-p-date-range">${e(datesText(event.performances))}</p>
          <div id="sp-p-schedule" tabindex="-1" data-focus-key="performance-schedule">${performanceSelect(event)}
            <p class="sp-p-rehearsal" id="sp-p-rehearsal">Rehearsal only. No real seats will be booked.</p>
            <div class="sp-p-hero-actions">${performance.availability === 'sold-out' ? '<p class="sp-p-sold">Sold out for this date</p>' : button('order-seats','Order now','performance-order','primary',performance.id,'aria-describedby="sp-p-rehearsal"')}${button('packages','Subscribe','performance-subscribe','outline')}</div>
            ${performance.availability === 'limited' ? '<p class="sp-p-availability">Limited availability</p>' : ''}
            <p class="sp-p-selection" data-perf-selection data-performance-id="${e(performance.id)}" hidden></p>
          </div></div>
          <div class="sp-p-hero-media">${art(event, artworkIndex)}${multipleArt ? `<div class="sp-p-art-controls" aria-label="Performance artwork">${button('art','←','performance-art-prev','icon','-1','aria-label="Previous artwork"')}<span aria-live="polite">${artworkIndex+1} / 2</span>${button('art','→','performance-art-next','icon','1','aria-label="Next artwork"')}</div>` : ''}</div>
        </div>
      </section>
      <nav class="sp-p-detail-nav" aria-label="Performance information">${['Overview','Program','Performers','Extras'].map(name => button('section',name,`performance-section-${name}`,'plain',name)).join('')}</nav>
      <div class="sp-p-editorial">
        <section id="sp-p-Overview" tabindex="-1"><h2>Overview</h2><p>${e(event.description)}</p><dl>${metadata.map(([key,value]) => `<div><dt>${key}</dt><dd>${key==='Venue' ? button('venues',e(value),'performance-venues') : e(value)}</dd></div>`).join('')}</dl></section>
        <section id="sp-p-Program" tabindex="-1"><h2>Program</h2><ul>${event.program.map(item=>`<li>${e(item)}</li>`).join('')}</ul></section>
        <section id="sp-p-Performers" tabindex="-1"><h2>Performers</h2><ul>${event.performers.map(name=>`<li>${e(name)}</li>`).join('')}</ul></section>
        <section id="sp-p-Extras" tabindex="-1"><h2>Extras</h2><p>${e(event.notes)}</p><div class="sp-p-text-actions">${button('access','Accessible seating','detail-access')}${button('offers','Student tickets','detail-student')}</div></section>
      </div>
    </article>`;
  }

  function performanceLinks(rows, action, label) {
    return `<p class="sp-p-rehearsal" id="sp-p-rehearsal">Rehearsal only. No real seats will be booked.</p><ul class="sp-p-eligibles">${rows.map(({event,performance}) => `<li><div><strong>${e(event.title)}</strong><span>${e(DAY.format(utc(performance.dateISO)))} · ${e(performance.time)} · ${availability[performance.availability]}</span></div>${performance.availability !== 'sold-out' ? button(action,label,`performance-${action}-${performance.id}`,'outline',performance.id,'aria-describedby="sp-p-rehearsal"') : ''}</li>`).join('')}</ul>`;
  }

  function aux(title, body, kicker = 'Concerts & Tickets') {
    return `<div class="sp-p-aux">${breadcrumb(title)}<header><p class="sp-p-eyebrow">${kicker}</p>${heading(title)}</header><div class="sp-p-editorial">${body}</div></div>`;
  }

  const auxViews = {
    offers: () => aux('Student tickets', `
      <section>
        <h2>Find eligible performances at Cedar Concert Hall</h2>
        <p>Chicago Symphony student tickets start at $18 for select concerts, or $25 on the day of the performance. An individual student ID is needed at entry. Limit two per person, per concert. Student tickets cannot be refunded or exchanged.</p>
        <p>The performances below use the local equivalent of advance student pricing.</p>
        ${performanceLinks(dates.filter(students),'student-seats','View student seats')}
      </section>
      <section>
        <h2>Other ticket options at Chicago Symphony</h2>
        <dl>
          <div><dt>Rush</dt><dd>Eligible Main Floor seats are half price at the box office on the day of the performance, up to two tickets.</dd></div>
          <div><dt>Community NETWORK</dt><dd>Limited seats are offered through a separate member program. Eligible members receive instructions and ticket delivery through that program.</dd></div>
          <div><dt>Sold-out dates</dt><dd>Check another date or ask Patron Services. No general online waitlist was confirmed.</dd></div>
        </dl>
        ${button('calendar','Browse Cedar standard tickets','offers-calendar','outline')}
      </section>`),
    access: () => aux('Accessibility', `
      <section>
        <h2>Accessible seating at Cedar Concert Hall</h2>
        <p>Compare wheelchair locations, companion seats and swing-arm seats on the local seat map. In the Chicago Symphony reference, a companion attending the performance needs a separate ticket; a person assisting a patron to and from a seat can wait outside during the performance.</p>
        <h3>Choose a performance</h3>
        ${performanceLinks(dates,'accessible-seats','View accessible seats')}
      </section>
      <section>
        <h2>Visiting Chicago Symphony Center</h2>
        <details><summary>Entry, paratransit and lifts</summary><p>Use the automated doors at 220 S. Michigan Avenue. Elevators serve the upper floors. For paratransit, request a drop-off near the automated doors.</p></details>
        <details><summary>Parking and public transit</summary><p>Accessible parking is available at Grant Park South Garage. Nearby CTA stops with elevators include Washington/Wabash and Jackson.</p></details>
        <details><summary>Assistive listening and programs</summary><p>Ask the House Manager for an assistive listening device. Large-print programs are available for most orchestra concerts. Request Braille or ASL in advance.</p></details>
        <details><summary>Restrooms and quiet spaces</summary><p>All public restrooms at Symphony Center are accessible. Ask an usher for a quieter space. Grainger Ballroom, the lower lobby and the upper arcades may be available.</p></details>
        <details><summary>Service animals</summary><p>Service animals are welcome. Ask about your seating location at the time of order. The venue has no designated relief area.</p></details>
        ${button('venues','Venues & seating','access-venues')}
      </section>`, 'Plan Your Visit'),
    venues: () => aux('Venues & seating', `
      <section>
        <h2>Explore seating at Cedar Concert Hall</h2>
        ${button('access','Accessible seating and services','venues-access','outline')}
        ${performanceLinks(dates,'order-seats','View seating')}
      </section>
      <section>
        <h2>Chicago Symphony Center venues</h2>
        <dl><div><dt>Orchestra Hall</dt><dd>220 S. Michigan Avenue. Main Floor, Box Level, Lower Balcony, Upper Balcony, Gallery and Terrace.</dd></div>
        <div><dt>Buntrock Hall</dt><dd>Recitals and small-ensemble programs</dd></div>
        <div><dt>Grainger Ballroom</dt><dd>Special events and sensory-friendly space during select concerts</dd></div></dl>
      </section>`, 'Plan Your Visit'),
    packages: () => aux('Subscribe to 2026/27', `
      <section>
        <h2>Movies</h2>
        <p>Hear film scores performed live with each film projected in Orchestra Hall.</p>
        <div class="sp-p-packages">
          <article><h3>Curated movie package</h3><p>Three Friday evenings at 7:30 p.m. Dates prescribed.</p>${button('fixed','View fixed package','package-fixed','outline')}</article>
          <article><h3>Movie Magic</h3><p>Choose three or more movie concerts. Save 15%.</p>${button('flex','Create your own','package-flex','primary')}</article>
        </div>
      </section>
      <section>
        <h2>Chicago Symphony Orchestra</h2>
        <p>Curated subscription packages arrange performances by series, day and time.</p>
        ${button('lang-lang','Lang Lang Plays Beethoven','packages-lang-lang','outline')}
      </section>
      <section>
        <h2>Ticket exchanges</h2>
        <p>Subscribers can exchange eligible tickets after signing in.</p>
        ${button('exchanges','Ticket exchanges','packages-exchanges','outline')}
      </section>`, 'Chicago Symphony subscriptions'),
    flex: () => aux('Movie Magic (Create Your Own Subscription)', `
      <section>
        <p>Your seat quantity applies to every concert in the subscription package.</p>
        <h2>Select seat quantity</h2>
        <label class="sp-p-performance-select">
          <span>CYO Subscription 15%</span>
          <select data-perf-field="quantity" data-focus-key="package-quantity" aria-label="Subscription seat quantity">
            ${Array.from({length:6},(_,n)=>`<option ${n===quantity?'selected':''}>${n}</option>`).join('')}
          </select>
        </label>
        <p aria-live="polite">${quantity ? `${quantity} ${quantity===1?'seat':'seats'} per concert. ` : ''}This local preview stops before choosing dates. No seats have been requested.</p>
        <p>Subscription orders are subject to a $25 fee.</p>
        ${button('venues','Explore venues and seating','flex-venues','outline')}
      </section>`, 'Chicago Symphony subscriptions'),
    fixed: () => aux('Curated movie package', `
      <section>
        <h2>Package unavailable</h2>
        <p>The public fixed-package link did not open an order form. No fixed-package inventory is represented here.</p>
        ${button('packages','Return to subscriptions','fixed-packages','outline')}
      </section>`, 'Chicago Symphony subscriptions'),
    'lang-lang': () => aux('Lang Lang Plays Beethoven (3 Evenings)', `
      <section>
        <p>Five Beethoven piano concertos over three performances with the Chicago Symphony Orchestra.</p>
        <ul><li>Wednesday, March 24, 2027 · 7:30 PM · Concertos 1 &amp; 4</li>
        <li>Friday, March 26, 2027 · 1:30 PM · Concertos 2 &amp; 3</li>
        <li>Saturday, March 27, 2027 · 7:30 PM · Emperor Concerto</li></ul>
      </section>
      <section>
        <h2>Choose from available items</h2>
        <h3>Seating sections</h3>
        <p>No sections or price zones are available online for the package. Contact Patron Services for seating options.</p>
        <p>When inventory is available, seating is assigned by Best Available within the chosen section. The order has a $25 subscription fee.</p>
        ${button('venues','Explore venues and seating','fixed-venues','outline')}
      </section>`, 'Chicago Symphony subscriptions'),
    exchanges: () => aux('Ticket exchanges', `
      <section>
        <h2>Subscriber sign-in required</h2>
        <p>Chicago Symphony exchanges are handled on a subscriber account. Sign-in and real ticket changes are not available in this study.</p>
        ${button('packages','Return to subscriptions','exchange-packages','outline')}
      </section>`, 'Chicago Symphony subscriptions')
  };

  function render() {
    page.innerHTML = panel === 'calendar' ? renderCalendar() : panel === 'detail' ? renderDetail() : auxViews[panel]();
    updateSelection();
  }

  function updateSelection() {
    const status = page.querySelector('[data-perf-selection]');
    if (!status) return;
    const {performanceId} = status.dataset;
    const {count} = booking.total(performanceId);
    const offer = booking.offer(performanceId);
    const labels = [];
    if (count) labels.push(`${count} ${count === 1 ? 'seat' : 'seats'} selected for this performance`);
    if (offer === 'STUDENT') labels.push('Student offer active');
    status.textContent = labels.join(' · ');
    status.hidden = !labels.length;
  }

  function rerender(key, scroll = window.scrollY) {
    render();
    scrollTo(scroll);
    focus(key);
  }

  function showDialog(kind, restoreKey) {
    const modal = document.createElement('dialog');
    modal.className = 'sp-p-dialog';
    modal.dataset.kind = kind;
    const labels = {genre:'Genre', ensemble:'Ensemble', soloist:'Featured soloist', venue:'Venue'};
    modal.setAttribute('aria-labelledby','sp-p-dialog-title');
    modal.innerHTML = `<div class="sp-p-dialog-header"><h2 id="sp-p-dialog-title">${kind==='filters' ? 'What would you like to see?' : 'Choose a date'}</h2>${button('close','×','calendar-dialog-close','icon','','aria-label="Close"')}</div>
      ${kind === 'filters' ? `<form><div class="sp-p-dialog-options">${Object.entries(options).filter(([,values])=>values.length).map(([name,values])=>`<fieldset><legend>${labels[name]}</legend>${values.map(value => `<label><input type="checkbox" name="${name}" value="${e(value)}" ${filters[name].includes(value)?'checked':''}> ${e(value)}</label>`).join('')}</fieldset>`).join('')}</div><div class="sp-p-dialog-actions"><button class="sp-p-primary" type="submit">Find events</button>${button('clear-fields','Clear filters')}</div></form>` : `<div data-perf-month>${calendarGrid()}</div>${calendar.day ? `<div class="sp-p-dialog-actions">${button('dialog-reset-day','Clear date','calendar-clear-date')}</div>` : ''}`}`;
    modal.addEventListener('close', () => {
      modal.remove();
      focus(restoreKey);
    }, {once:true});
    modal.addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.target);
      Object.keys(filters).forEach(name => { filters[name] = form.getAll(name); });
      modal.close();
      rerender(restoreKey, 0);
    });
    root.append(modal);
    modal.showModal();
  }

  function enterSeats(performanceId, mode, sourceKey) {
    focus(sourceKey);
    navigation.open('venue', {performanceId, mode});
  }

  root.addEventListener('click', event => {
    const control = event.target.closest('[data-perf-action]');
    if (!control) return;
    const {perfAction:action, value, focusKey:key} = control.dataset;
    const modal = control.closest('dialog');
    if (action === 'back') return back();
    if (action === 'calendar') return go('calendar', '', key);
    if (action in auxViews) return go(action, '', key);
    if (action === 'detail') {
      const owner = booking.eventFor(value);
      if (calendar.day || calendar.layout === 'date' || !chosenDates.has(owner.id)) chosenDates.set(owner.id,value);
      go('detail',owner.id,key);
      if ('schedule' in control.dataset) focus('performance-date');
      return;
    }
    if (action === 'order-seats') return enterSeats(value,'map',key);
    if (action === 'accessible-seats') return enterSeats(value,'accessible',key);
    if (action === 'student-seats') {
      const code = students({performance:booking.performance(value)});
      const result = booking.applyOffer(value,code);
      if (result.ok) enterSeats(value,'map',key);
      else navigation.announce(result.message);
      return;
    }
    if (action === 'art') {
      artworkIndex = (artworkIndex+2+Number(value))%2;
      return rerender(key);
    }
    if (action === 'section') {
      const section = page.querySelector(`#sp-p-${value}`);
      section.focus({preventScroll:true});
      section.scrollIntoView({block:'start'});
      return;
    }
    if (action === 'filters' || action === 'calendar-picker') return showDialog(action,key);
    if (action === 'close') return modal.close();
    if (action === 'clear-fields') return modal.querySelectorAll('input:checked').forEach(input => { input.checked = false; });
    if (action === 'day' || action === 'dialog-reset-day') {
      calendar.day = calendar.day === value || action === 'dialog-reset-day' ? '' : value;
      if (modal) modal.close();
      rerender(modal ? 'performance-date-picker' : key,0);
      navigation.announce(calendar.day ? `Showing performances on ${DAY.format(utc(calendar.day))}` : 'Showing all dates');
      return;
    }
    if (action === 'month') {
      const month = calendar.month;
      calendar.month = new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+Number(value),1));
      if (modal) {
        modal.querySelector('[data-perf-month]').innerHTML = calendarGrid();
        (modal.querySelector(`[data-focus-key="${key}"]:not(:disabled)`) || modal.querySelector('.sp-p-month-title button:not(:disabled)'))?.focus();
      } else {
        rerender(key);
        if (document.activeElement === document.body) page.querySelector('.sp-p-month-title button:not(:disabled)')?.focus();
      }
      return;
    }
    if (action === 'genre') {
      filters.genre = [value];
      rerender('performance-filters',0);
      return;
    }
    if (action === 'reset') {
      Object.keys(filters).forEach(name => { filters[name] = []; });
      calendar.day = '';
      calendar.cost = 'all';
      rerender('performance-filters',0);
    }
  });

  root.addEventListener('change', event => {
    const field = event.target;
    const {perfField:name, value, focusKey:key} = field.dataset;
    if (name === 'performance') chosenDates.set(value,field.value);
    else if (name === 'quantity') quantity = Number(field.value);
    else if (name === 'layout' || name === 'cost') calendar[name] = field.value;
    else return;
    rerender(key, name === 'layout' || name === 'cost' ? 0 : window.scrollY);
  });

  render();
  return {
    captureNavigation() {
      capture();
      return {panel, eventId, artworkIndex, returnToWorkspace, trail:localBack.slice(),
        performanceId:panel === 'detail' ? chosenDates.get(eventId) : null,
        scroll:window.scrollY, focusKey:root.contains(document.activeElement) ? document.activeElement.dataset.focusKey : ''};
    },
    activate(options = {}) {
      if (options.restore) {
        const saved = options.restore;
        ({panel, eventId, artworkIndex, returnToWorkspace} = saved);
        if (saved.performanceId) chosenDates.set(eventId,saved.performanceId);
        localBack.splice(0, localBack.length, ...saved.trail);
        render();
        scrollTo(saved.scroll);
        focus(saved.focusKey || 'performance-heading');
        return;
      }
      if (!options.panel) {
        updateSelection();
        return;
      }
      localBack.length = 0;
      returnToWorkspace = true;
      panel = options.panel;
      if (options.eventId && options.eventId !== eventId) {
        eventId = options.eventId;
        artworkIndex = 0;
      }
      if (panel === 'detail' && !selectedEvent()) panel = 'calendar';
      if (panel === 'detail' && booking.eventFor(options.performanceId)?.id === eventId) {
        chosenDates.set(eventId,options.performanceId);
      }
      render();
      scrollTo(panel === 'calendar' ? calendar.scroll : panel === 'detail' ? detailScroll.get(eventId) || 0 : 0);
      focus(panel === 'calendar' && calendar.focus ? calendar.focus : 'performance-heading');
    },
    update: updateSelection
  };
};
