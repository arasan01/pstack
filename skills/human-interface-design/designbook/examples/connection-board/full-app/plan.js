const cancelConnectionPlanGesture = (() => {
  const area = Board.register('plan', draw), root = area.el, esc = Board.words;
  root.classList.add('edge');
  const q = selector => root.querySelector(selector);
  const sample = Board.sample;
  const places = [...Board.stations, 'Luzern', 'Lausanne', 'Genève', 'Lugano', 'Paris Gare de Lyon', 'Thun, Bahnhof', 'Thun, See', 'Thun, Zeltweg'];
  const modes = {all:'All transport',train:'Train only',bus:'Bus only'};
  const demoDate = '2026-12-06';
  const focus = selector => q(selector)?.focus({preventScroll:true});
  const clock = min => `${String(Math.floor(min / 60)).padStart(2,'0')}:${String(min % 60).padStart(2,'0')}`;
  const minutes = str => { const [h,m] = str.split(':').map(Number); return h * 60 + m; };
  const elapsed = min => `${min >= 60 ? `${Math.floor(min / 60)} h ` : ''}${min % 60} min`;
  const money = price => `CHF ${price.toFixed(2)}`;
  const dateName = date => date === demoDate ? 'Today' : new Intl.DateTimeFormat('en-GB',{dateStyle:'full',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`));
  const keyFor = value => places.indexOf(value);
  const searchKey = text => text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const orderedPlaces = query => [...new Set([...s.recent,...s.favorites,...places])].filter(place => searchKey(place).includes(searchKey(query.trim())));
  const svg = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  const icons = {
    swap:svg('<path d="M8 19V5m-4 4 4-4 4 4m4-4v14m-4-4 4 4 4-4"/>'),
    time:svg('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l4 2"/>'),
    options:svg('<path d="M3 5h18M3 12h18M3 19h18"/><circle fill="var(--paper)" cx="8" cy="5" r="2"/><circle fill="var(--paper)" cx="15" cy="12" r="2"/><circle fill="var(--paper)" cx="9" cy="19" r="2"/>'),
    pin:svg('<path d="M12 22s7-6.5 7-13a7 7 0 0 0-14 0c0 6.5 7 13 7 13Z"/><circle cx="12" cy="9" r="2"/>'),
    center:svg('<path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>'),
    map:svg('<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>'),
    train:svg('<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 10h14M9 15h.01m6 0h.01M8 18l-3 3m11-3 3 3"/>'),
    star:svg('<path d="m12 2 3 6 7 .7-5.2 4.8 1.3 7L12 17l-6.1 3.5 1.3-7L2 8.7 9 8z"/>'),
    layers:svg('<path d="m12 3 9 6-9 6-9-6 9-6Zm-9 10 9 6 9-6"/>'),
    filter:svg('<path d="M3 5h18l-7 8v6l-4 2v-8z"/>')
  };
  const btn = (text,act,attributes='') => `<button type="button" data-plan-act="${act}" ${attributes}>${text}</button>`;
  const marked = (text,act,value,selected,attributes='') => btn(text,act,`data-value="${value}" aria-pressed="${selected}" ${attributes}`);
  const segment = (text,act,value,selected) => marked(text,act,value,selected,'class="hid-segment"');
  const fieldNames = {from:'Departure',to:'Destination',via:'Via station'};
  const newState = () => ({route:'home',mode:'standard',query:{from:'',to:'',via:'',date:demoDate,time:'13:00',direction:'depart',mode:'all'},recent:[sample.from,'Bern','Thun',sample.to],favorites:[sample.from,sample.to,'Bern','Zürich HB','Basel SBB','Lugano'],touchStart:'',picker:null,options:null,connection:null,results:[],page:0,issue:'',near:{station:'Thun',filter:'all',poi:null,board:'depart',x:0,y:0,layers:true,panel:null},resume:null});
  let s = newState(), gesture, suppressClick = false, clickTimer;

  // Each fixture describes consecutive legs from its first departure. Exactly one run uses the shared Bern transfer.
  const bernLegs = [[sample.from,'Bern','S3',0,36,'4','1A–D'],['Bern','Thun','IC 6',44,62,'7','1'],['Thun','Thun, Bahnhof','Walk',62,68,'1','B'],['Thun, Bahnhof','Thun, Zeltweg','B 1',68,71,'B','Zeltweg'],['Thun, Zeltweg',sample.to,'Walk',71,78,'Zeltweg','']];
  const patterns = [
    {key:'bern-a',slots:[minutes(sample.start)],fare:sample.fare,legs:bernLegs},
    {key:'biel-thun',slots:[738,858,918,978],fare:23.6,legs:bernLegs},
    {key:'thun-biel',slots:[727,787,847,907,967],fare:23.6,legs:[[sample.to,'Thun, Zeltweg','Walk',0,7,'','Zeltweg'],['Thun, Zeltweg','Thun, Bahnhof','B 1',8,12,'Zeltweg','B'],['Thun, Bahnhof','Thun','Walk',12,18,'B','2'],['Thun','Bern','IC 6',20,38,'2','7'],['Bern',sample.from,'S3',45,81,'1A–D','4']]},
    {key:'zh-bern',slots:[685,745,805,835,895,955,1015],fare:41,legs:[['Zürich HB','Bern','IC 8',0,57,'31','3'],['Bern','Spiez','IC 8',64,93,'3','2'],['Spiez','Brig','IC 8',94,126,'2','5']]},
    {key:'bern-zh',slots:[696,756,816,876,936,996],fare:41,legs:[['Bern','Zürich HB','IC 8',0,58,'4','32']]},
    {key:'bern-bsl',slots:[732,792,852,912,972],fare:35,legs:[['Bern','Basel SBB','IC 61',0,57,'7','8']]},
    {key:'bsl-bern',slots:[699,759,819,879,939,999],fare:35,legs:[['Basel SBB','Bern','IC 61',0,56,'9','7'],['Bern','Thun','IC 61',62,80,'7','2'],['Thun','Spiez','IC 61',81,91,'2','3']]},
    {key:'bern-luzern',slots:[720,780,840,900,960],fare:39,legs:[['Bern','Luzern','IR 15',0,62,'9','7']]},
    {key:'zh-lugano',slots:[633,693,753,813,873,933,993],fare:68,legs:[['Zürich HB','Lugano','IC 2',0,118,'7','2']]},
    {key:'bern-ge',slots:[718,778,838,898,958],fare:58,legs:[['Bern','Lausanne','IC 1',0,67,'6','1'],['Lausanne','Genève','IC 1',69,105,'1','4']]},
    {key:'basel-paris',slots:[695,815,935],fare:96,legs:[['Basel SBB','Paris Gare de Lyon','TGV',0,184,'5','7']]},
    {key:'thun-bus',slots:[765,785,805,825,845,865,885,905,925,945,965],fare:4.8,legs:[['Thun','Thun, Bahnhof','Walk',0,4,'1','B'],['Thun, Bahnhof','Thun, Zeltweg','B 1',4,9,'B','Zeltweg'],['Thun, Zeltweg',sample.to,'Walk',9,16,'Zeltweg','']]}
  ];
  function serviceLegs(legs, slot) {
    return legs.map(([from,to,line,start,end,platform,arrivePlatform]) => ({from,to,line,start:clock(slot+start),end:clock(slot+end),platform,arrivePlatform}));
  }
  function tripId(pattern,slot,query) {
    return pattern.key==='bern-a' && query.date===demoDate && query.from===sample.from && query.to===sample.to
      ? sample.id : `plan-${pattern.key}-${slot}-${query.date}-${keyFor(query.from)}-${keyFor(query.to)}`;
  }
  function records(query) {
    const results = [];
    for (const pattern of patterns) {
      const start = pattern.legs.findIndex(leg => leg[0] === query.from);
      const finish = pattern.legs.findIndex((leg,index) => index >= start && leg[1] === query.to);
      if (start === -1 || finish < start) continue;
      const subset = pattern.legs.slice(start,finish+1);
      const stops = subset.slice(0,-1).map(leg => leg[1]);
      if (query.via && !stops.includes(query.via)) continue;
      const lines = [...new Set(subset.map(leg => leg[2]).filter(line=>line!=='Walk'))];
      const hasBus = lines.some(line => line.startsWith('B '));
      if (!lines.length || (query.mode === 'train' && hasBus) || (query.mode === 'bus' && (!hasBus || lines.length !== 1))) continue;
      for (const slot of pattern.slots) {
        const id = tripId(pattern,slot,query);
        if (!Board.trips.has(id)) {
          const legs = serviceLegs(subset,slot);
          const first = legs[0], last = legs.at(-1);
          const duration = elapsed(minutes(last.end) - minutes(first.start));
          const fare = Math.round((pattern.fare * (finish-start+1) / pattern.legs.length)*100)/100;
          Board.trips.set(id,{id,from:query.from,to:query.to,start:first.start,end:last.end,duration,changes:lines.length-1,lines,date:dateName(query.date),fare,via:stops[0],stops,legs});
        }
        results.push(id);
      }
    }
    return results.sort((a,b)=>Board.trips.get(a).start.localeCompare(Board.trips.get(b).start));
  }
  function legsOf(trip) { return trip.id === sample.id ? serviceLegs(bernLegs,minutes(trip.start)) : trip.legs; }
  function issue(text) {
    s.issue = text;
    const box = q('[data-plan-issue]');
    if (box) {box.textContent=text;box.hidden=!text;}
    if (text) Board.note(text);
  }
  function search(returnTo=s.route) {
    const query = s.query;
    const problem = !query.from || !query.to ? 'Select a departure and destination from the local place list.'
      : query.from === query.to ? 'Departure and destination must be different.'
      : query.via && [query.from,query.to].includes(query.via) ? 'Choose a via station between the departure and destination.' : '';
    s.connection = null;
    if (problem) {
      if (returnTo==='connections') {s.results=[];s.page=0;s.issue=problem;change(returnTo);}
      issue(problem);
      return;
    }
    const result = records(query);
    const arrive = query.direction==='arrive';
    const reference=arrive?'end':'start';
    if(arrive)result.sort((a,b)=>Board.trips.get(a).end.localeCompare(Board.trips.get(b).end));
    const anchor = result.findIndex(id=>Board.trips.get(id)[reference] >= query.time);
    const exact = anchor >= 0 && Board.trips.get(result[anchor])[reference] === query.time;
    s.page = arrive ? (anchor < 0 ? result.length-1 : anchor-(exact?0:1)) : (anchor<0?result.length:anchor);
    s.results = result; s.issue='';
    change('connections');
  }
  function change(route, target) {
    s.route = route;
    render();
    area.top();
    if (target) focus(target);
  }
  function refreshSaved() {
    for (const button of root.querySelectorAll('[data-plan-act="save"]')) {
      const on = Board.state.saved.has(button.dataset.id);
      button.setAttribute('aria-pressed',String(on));
      button.querySelector('span').textContent = on ? 'Saved' : 'Save trip';
    }
  }
  function draw(intent, first) {
    if (intent?.nearby) {
      Object.assign(s.near,{station:'Thun',filter:intent.nearby === 'parking' ? 'parking' : 'all',poi:intent.nearby === 'parking' ? 'thun' : null,x:0,y:0});
      change('nearby');
    } else if (intent?.from || intent?.to) {
      if (places.includes(intent.from)) s.query.from=intent.from;
      if (places.includes(intent.to)) s.query.to=intent.to;
      s.query.via=''; s.issue=''; change('home');
    } else if (first) render();
    else {
      refreshSaved();
      if (s.route === 'nearby') syncLocation();
      if (s.resume?.isConnected) queueMicrotask(()=>{if(area.active && s.resume?.isConnected) s.resume.focus({preventScroll:true});});
    }
  }
  root.addEventListener('focusin',event=>{s.resume=event.target;});
  root.addEventListener('board:clear',()=>{s=newState();render();});

  function planSwitch() {
    return `<div class="plan-switch"><div class="hid-segments" role="group" aria-label="Plan methods">${segment('Timetable','mode','standard',s.mode==='standard')}${segment('Touch-Timetable','mode','touch',s.mode==='touch')}</div></div>`;
  }
  function endpoints() {
    const p=s.query;
    const field=(key,name,empty)=>btn(`<i aria-hidden="true"></i><span><small>${name}</small><b>${esc(p[key]||empty)}</b></span>`,'place',`data-value="${key}" class="plan-endpoint plan-${key}"`);
    return `<div class="plan-endpoints">${field('from','From','Choose departure')}${field('to','To','Choose destination')}${p.via?field('via','Via','') : ''}${btn(icons.swap,'swap','class="plan-swap" aria-label="Swap departure and destination"')}</div>`;
  }
  function optionsRow() {
    const p=s.query;
    return `<div class="plan-query-options">${btn(`${icons.time}<span>${p.date===demoDate?'Today':esc(p.date)} · ${esc(p.time)} ${p.direction==='depart'?'Dep':'Arr'}</span>`,'options','data-value="time" class="plan-time" aria-label="Date, time and departure or arrival"')}${btn(icons.options,'options',`data-value="transport" class="plan-transport" aria-label="Timetable options${p.mode!=='all'?`: ${modes[p.mode]}`:''}"`)}</div>`;
  }
  const issueHTML = () => `<p class="plan-issue" data-plan-issue role="status" ${s.issue?'':'hidden'}>${esc(s.issue)}</p>`;
  function timetable() {
    const markers=Object.entries(points).map(([id,point])=>mapMarker(id,point,'home-poi')).join('');
    return `${planSwitch()}<div class="plan-map-home"><div class="plan-map-back" aria-hidden="true">${mapArt(true)}</div><section class="plan-query" aria-label="Timetable enquiry">${endpoints()}${optionsRow()}${issueHTML()}${btn('Show connections','search','class="plan-primary"')}</section><div class="plan-home-markers" aria-label="Nearby places in Thun">${markers}</div><div class="plan-shortcuts">${btn(`${icons.map} Nearby`,'nearby')}${btn(`${icons.train} Departures`,'departures')}</div></div>`;
  }
  function touchTimetable() {
    const start=s.touchStart;
    return `${planSwitch()}<div class="plan-touch"><div class="plan-tile-grid" aria-label="Favorite places" data-plan-tiles>${s.favorites.map((place,i)=>marked(`<span>${esc(place)}</span>`,'tile',keyFor(place),start===place).replace('<button ',`<button class="plan-tile plan-tile-${i%6}" `)).join('')}<svg class="plan-drag-line" aria-hidden="true"><line/><circle r="4"/><circle r="4"/></svg></div><div class="plan-touch-actions">${btn(`${icons.center}<span>Current location</span>`,'location-touch')}${btn('From','place','data-value="from"')}${btn('To','place','data-value="to"')}</div><p class="plan-touch-hint">${start?`From <b>${esc(start)}</b> · choose your destination`:s.query.from&&s.query.to?`${esc(s.query.from)} → ${esc(s.query.to)}`:'Join two tiles or select one for departure and one for arrival.'}</p>${issueHTML()}<div class="plan-touch-footer">${optionsRow()}${btn('Edit favorites','favorites')}${s.query.from&&s.query.to?btn('Show connections','search','class="plan-primary"'):''}</div></div>`;
  }
  function placeRows(list, action) {
    return list.length ? list.map(place=>btn(`${icons.pin}<span>${esc(place)}</span><span aria-hidden="true">›</span>`,action,`class="plan-place-row" data-value="${keyFor(place)}"`)).join('') : '<p class="plan-empty">No matching local places. Try a city, station or the Zeltweg address.</p>';
  }
  function picker() {
    const {field,text}=s.picker;
    return `<div class="plan-subpage"><label class="plan-searchbox"><span>Find a station or address</span><input type="search" id="plan-place-query" placeholder="Search places" value="${esc(text)}" autocomplete="off"></label><h2 id="plan-place-heading">${text?'Matching places':'Recent and favorites'}</h2><div class="plan-place-list" id="plan-place-results">${placeRows(orderedPlaces(text),'chosen')}</div>${field==='via'?btn('Remove via station','chosen','data-value="-1" class="plan-secondary"'):''}</div>`;
  }
  function favorites() {
    return `<div class="plan-subpage"><h2>Favorite places</h2><p>Choose the places to show in your Touch-Timetable.</p><div class="plan-place-list">${places.map(place=>marked(`${icons.star}<span>${esc(place)}</span><span aria-hidden="true">${s.favorites.includes(place)?'✓':''}</span>`,'favorite',keyFor(place),s.favorites.includes(place)).replace('<button ','<button class="plan-place-row" ')).join('')}</div>${btn('Done','favorites-done','class="plan-primary"')}</div>`;
  }
  function optionView() {
    const p=s.options.draft;
    return `<form class="plan-subpage" data-plan-form="options"><div class="plan-option-fields"><div role="group" aria-label="Time reference" class="plan-selector hid-segments">${segment('Departure','direction','depart',p.direction==='depart')}${segment('Arrival','direction','arrive',p.direction==='arrive')}</div><label>Date<input type="date" name="date" value="${esc(p.date)}" min="2026-12-06" max="2027-01-03" required></label><label>Time<input type="time" name="time" value="${esc(p.time)}" required></label><label>Transport<select name="mode">${Object.entries(modes).map(([value,label])=>`<option value="${value}" ${p.mode===value?'selected':''}>${label}</option>`).join('')}</select></label>${btn(`<span>Via station</span><b>${esc(p.via||'Add stop')}</b>`,'place','data-value="via" class="plan-place-row"')}<p class="plan-empty">Sample times repeat on dates in this fixture. They do not represent a live timetable.</p></div><div class="plan-inline-actions"><button class="plan-primary" type="submit">Apply</button>${btn('Cancel','cancel-options')}</div></form>`;
  }
  function lineBadge(line) {return `<span class="plan-line${/^(IC|IR|TGV)/.test(line)?' plan-express':''}">${esc(line)}</span>`;}
  function saveButton(id) {
    const on=Board.state.saved.has(id);
    return btn(`${icons.star}<span>${on?'Saved':'Save trip'}</span>`,'save',`class="plan-save" data-id="${esc(id)}" aria-pressed="${on}"`);
  }
  function resultRow(id) {
    const trip=Board.trips.get(id), platform=legsOf(trip)[0].platform;
    return `<article class="plan-result" data-plan-result="${esc(id)}" ${s.connection===id?'data-selected':''}>${btn(`<span class="plan-result-service">${trip.lines.map(lineBadge).join('')}<span class="plan-price">From ${money(trip.fare)}</span></span><span class="plan-axis"><b>${trip.start}</b><span aria-hidden="true">${'<i></i>'.repeat(trip.changes)}</span><b>${trip.end}</b></span><span class="plan-result-meta"><span>${platform?`Pl. ${esc(platform)}`:'On foot'}</span><span>${trip.changes?`${trip.changes} ${trip.changes===1?'change':'changes'}`:'Direct'} · ${esc(trip.duration)}</span></span>`,'detail',`class="plan-result-main" data-id="${esc(id)}" aria-label="${esc(`${trip.start} to ${trip.end}, ${trip.lines.join(', ')}, ${trip.duration}, ${money(trip.fare)}`)}"`)}<div class="plan-result-actions">${saveButton(id)}${btn('Ticket options','fare',`data-id="${esc(id)}"`)}</div></article>`;
  }
  const pageSize=4;
  function resultList() {
    if(s.issue)return `<section class="plan-result-query" aria-label="Connection search">${endpoints()}${optionsRow()}${issueHTML()}</section>`;
    const length=s.results.length;
    const start=s.query.direction==='arrive'?Math.max(0,s.page-pageSize+1):s.page;
    const end=s.query.direction==='arrive'?s.page+1:s.page+pageSize;
    const rows=s.results.slice(start,end);
    const first=rows.length?start:Math.min(length,Math.max(0,s.page));
    const last=rows.length?Math.min(end,length):s.page+1;
    return `<section class="plan-result-query" aria-label="Connection search">${endpoints()}${optionsRow()}</section><div class="plan-results"><h2>${esc(dateName(s.query.date))} <small>Local timetable</small></h2>${btn('↑ Earlier connections','earlier',`class="plan-page" ${first>0?'':'disabled'}`)}${rows.map(resultRow).join('') || `<p class="plan-empty">${length?'No connections in this time window. Browse another window or change the selected time.':'No local services match these stations, via stop and transport mode. Change the query and try again.'}</p>`}${btn('↓ Later connections','later',`class="plan-page" ${last<length?'':'disabled'}`)}</div>`;
  }
  function detail() {
    const trip=Board.trips.get(s.connection), legs=legsOf(trip);
    return `<div class="plan-detail"><section class="plan-detail-summary"><h2>${esc(trip.from)} <span aria-hidden="true">→</span> ${esc(trip.to)}</h2><p>${esc(trip.date)} · ${trip.start}–${trip.end} · ${esc(trip.duration)}</p><div class="plan-inline-actions">${saveButton(trip.id)}${btn('Your journey','journey',`data-id="${esc(trip.id)}"`)}</div></section><ol class="plan-leg-list" aria-label="Route and times">${legs.map(leg=>`<li><span class="plan-leg-icon">${lineBadge(leg.line)}</span><div><b>${leg.start}</b><span>${esc(leg.from)}</span>${leg.platform?`<small>Pl. ${esc(leg.platform)}</small>`:''}</div><div><b>${leg.end}</b><span>${esc(leg.to)}</span>${leg.arrivePlatform?`<small>Pl. ${esc(leg.arrivePlatform)}</small>`:''}</div></li>`).join('')}</ol>${btn(`Ticket options · from ${money(trip.fare)}`,'fare',`data-id="${esc(trip.id)}" class="plan-primary"`)}<p class="plan-empty">Sample timetable and prices. No real fares are offered.</p></div>`;
  }

  // An original railway diagram. The service markers and the result sheet share the same selected place.
  const categories={all:'All places',stops:'Stops',parking:'P+Rail',services:'Services'};
  const points = {
    thun:{title:'P+Rail Thun',kind:'parking',mark:'P+R',label:'P+Rail',distance:'150 m',x:71,y:60},
    station:{title:'Thun railway station',kind:'stops',mark:'rail',label:'Thun',distance:'0 m',x:18,y:30},
    bus:{title:'Thun, Bahnhof',kind:'stops',mark:'B',label:'Bahnhof',distance:'55 m',x:34,y:45},
    lake:{title:'Thun, See',kind:'stops',mark:'B',label:'Thun, See',distance:'230 m',x:78,y:38},
    bike:{title:'Velostation Thun',kind:'services',mark:'V',label:'Velostation',distance:'120 m',x:47,y:63},
    help:{title:'SBB Travel Centre',kind:'services',mark:'i',label:'Travel Centre',distance:'35 m',x:52,y:21}
  };
  function mapArt(layers) {
    return `<svg viewBox="0 0 390 410" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="390" height="410" fill="#ebeae5"/>
      <path fill="#c9dfbe" d="M0 245 80 281 92 320 15 344H0ZM0 361 104 329 135 410H0ZM296 259l44 61-32 9-24-64Z"/>
      <path d="M411 90Q264 141 303 214T421 375" fill="none" stroke="#9dcede" stroke-width="54"/>
      <g fill="none" stroke="white" stroke-width="6" stroke-linejoin="round">
        <path d="M0 112 135 44 258 98 399 39M0 158 130 99 257 140 412 79M-9 240 113 180 151 200 8 279M-12 353 171 298 264 341 362 313 405 279M27 412 248 348 395 384M6 182 88 286 137 419M-8 264 59 339 86 417M141 119 95 191 187 310 216 416M151 210 256 361 326 418M239 164 284 256 349 333"/>
        <path stroke-width="10" d="M-18 185Q54 136 92 175L222 275Q261 305 309 270L412 207"/>
      </g>
      ${layers ? `<g fill="#d1d1cc" stroke="#c5c6c2" stroke-width=".7" transform="rotate(-18 100 310)">
        <path d="M-4 215h22v10H-4zM22 214h11v27H22zM46 208h25v17H60v-7H46zM55 229h20v12H55zM81 201h15v38H81zM39 255h18v16H39zM64 256h22v11H64zM75 276h15v15H75zM98 263h23v19h-11v-9H98zM128 263h23v11h-23zM126 282h21v13h-21zM107 330h24v10h-24zM107 347h18v18h-18zM142 361h18v20h-18zM175 375h24v12h-24zM218 382h16v17h-16zM243 378h13v17h-13zM266 384h14v13h-14zM292 375h27v11h-27zM324 367h23v13h-23z"/>
      </g>` : ''}
      <g transform="rotate(37 195 205)">
        <path fill="#dbdad6" d="M-78 130H489v69H-78z"/>
        <path stroke="#959695" stroke-width="1.3" d="M-77 138H502m-579 6h579m-579 12h579m-579 6h579m-579 12h579m-579 6h579m-579 12h579"/>
        <path d="M38 150h289m-277 18h268M58 186h301" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
        <path d="M86 150h174M113 168h159M141 186h105" stroke="#b4b9bd" stroke-width="4"/>
      </g>
      ${layers ? `<g fill="#60656b" stroke="#f6f6f3" stroke-width="2.5" paint-order="stroke" font-size="10" font-family="system-ui"><text x="91" y="161" transform="rotate(37 91 161)">Bahnhofstrasse</text><text x="261" y="238" transform="rotate(56 261 238)">Seestrasse</text><text x="139" y="365" transform="rotate(-16 139 365)">Seefeld</text></g>` : ''}
    </svg>`;
  }
  function mapMarker(id,point,action='poi') {
    return btn(`${point.mark==='rail'?icons.train:`<b>${point.mark}</b>`}<span>${esc(point.label)}</span>`,action,`class="plan-marker plan-marker-${point.kind}" style="--x:${point.x}%;--y:${point.y}%" data-value="${id}" ${action==='poi'?`aria-pressed="${s.near.poi===id}"`:''} aria-label="${esc(point.title)}"`);
  }
  function boardAt(station,kind) {
    const entries=[];
    for(const pattern of patterns) {
      const index=pattern.legs.findIndex(leg=>(kind==='depart'?leg[0]:leg[1])===station && leg[2]!=='Walk');
      if(index<0) continue;
      const query={from:pattern.legs[0][0],to:pattern.legs.at(-1)[1],via:'',date:demoDate,mode:'all'};
      records(query);
      for(const slot of pattern.slots) {
        const id=tripId(pattern,slot,query), leg=legsOf(Board.trips.get(id))[index];
        const time=kind==='depart'?leg.start:leg.end;
        if(time>='13:00') entries.push({leg,time,id});
      }
    }
    return entries.sort((a,b)=>a.time.localeCompare(b.time)).slice(0,4);
  }
  function nearbyBoard(station) {
    const kind=s.near.board;
    const hits=boardAt(station,kind);
    return `<div class="plan-selector hid-segments" role="group" aria-label="Station board">${segment('Departures','board','depart',kind==='depart')}${segment('Arrivals','board','arrive',kind==='arrive')}</div><div class="plan-place-list">${hits.map(({leg,time,id})=>btn(`<b>${time}</b>${lineBadge(leg.line)}<span>${esc(kind==='depart'?leg.to:leg.from)}</span><small>Pl. ${esc(kind==='depart'?leg.platform:leg.arrivePlatform)}</small>`,'board-detail',`class="plan-board-line" data-id="${esc(id)}"`)).join('') || '<p class="plan-empty">No sample services at this stop. Try Thun railway station or Thun, Bahnhof.</p>'}</div>`;
  }
  const parkingBars=[5,14,30,42,44,56,38,34,23,30,49,40,31,26,19,14,10,6,4,2];
  function parking() {
    return `<div class="plan-inline-actions">${btn('Book','park','class="plan-primary"')}${btn('Connection','near-connection','data-value="Thun"')}</div><h3>Utilization</h3><div class="plan-util" role="img" aria-label="Sample P+Rail occupancy rises until 09:00, peaks again around 14:00 and falls through the evening">${parkingBars.map((v,i)=>`<i style="--h:${v}px" ${i===10?'class="current"':''}></i>`).join('')}</div><div class="plan-util-time" aria-hidden="true"><span>06:00</span><span>14:00</span><span>22:00</span></div><p class="plan-empty">Sample occupancy · Open 24 hours · Local pricing in Shop &amp; Services</p>`;
  }
  function nearby() {
    const {station,filter,poi,x,y,layers,panel}=s.near;
    const point=points[poi], mapped=station==='Thun'||station==='Thun, Bahnhof'||station==='Thun, See';
    const markers=mapped?Object.entries(points).filter(([,entry])=>filter==='all'||entry.kind===filter).map(([id,entry])=>mapMarker(id,entry)).join(''):filter==='all'||filter==='stops'?mapMarker('station',{...points.station,title:station,label:station,x:43,y:49}):'';
    const name=mapped&&point?(poi==='station'?'Thun':point.title):station;
    const stop=point?.kind==='stops'&&mapped?(poi==='station'?'Thun':point.title):station;
    const location=Board.state.preferences.location;
    return `<div class="plan-near-map"><div class="plan-map-pan" data-plan-map style="--px:${x}px;--py:${y}px"><div>${mapArt(layers)}${markers}</div></div><div class="plan-near-top">${btn(`${icons.map}<span><small>Find a stop or location</small><b>${esc(station)}</b></span>`,'place','data-value="nearby" class="plan-lookup"')}</div><div class="plan-map-tools">${btn(icons.filter,'near-filter',`aria-label="Filter map places" aria-expanded="${panel==='filter'}"`)}${btn(icons.center,'near-center','aria-label="Re-center on the selected location"')}${btn(icons.layers,'near-layers',`aria-label="Buildings and street labels" aria-pressed="${layers}"`)}</div>${panel==='filter'?`<div class="plan-filter-pop" role="group" aria-label="Map places">${Object.entries(categories).map(([value,label])=>marked(label,'near-category',value,filter===value)).join('')}</div>`:''}<div class="plan-near-location">${btn(`${icons.center}<span>${location?'Sample location':'Use current location'}</span>`,'location','class="plan-location-toggle"')}</div></div><section class="plan-near-sheet"><header><div><h2>${esc(name)}</h2><p>${point&&mapped?`${point.kind==='parking'?'P+Rail':point.kind==='services'?'Station service':'Public transport'} · Distance: ${point.distance}`:'Sample station map'}</p></div>${point?btn('×','hide-poi','aria-label="Close selected place"'):''}</header>${mapped&&poi==='thun'?parking():mapped&&point?.kind==='services'?`<p>${poi==='bike'?'Covered bicycle parking near the platform entrance.':'Sample staffed counter inside the main station entrance.'}</p>${btn('Connections from Thun','near-connection','data-value="Thun" class="plan-secondary"')}`:`${btn('Connection','near-connection',`data-value="${esc(stop)}" class="plan-secondary"`)}${nearbyBoard(stop)}`}</section>`;
  }
  function syncLocation() {
    const label=q('.plan-location-toggle span');
    if(label) label.textContent=Board.state.preferences.location?'Sample location':'Use current location';
  }
  function closePicker() {
    const {back,field}=s.picker;
    s.picker=null;change(back,`[data-plan-act="place"][data-value="${field}"]`);
  }
  function render() {
    switch(s.route) {
      case 'home': area.title('Plan'); root.innerHTML=s.mode==='standard'?timetable():touchTimetable(); break;
      case 'picker': area.title(s.picker.field==='nearby'?'Find a location':`Select ${fieldNames[s.picker.field].toLowerCase()}`,closePicker);root.innerHTML=picker();break;
      case 'options': area.title('Timetable options',cancelOptions);root.innerHTML=optionView();break;
      case 'favorites': area.title('Edit favorites',()=>change('home','[data-plan-act="favorites"]'));root.innerHTML=favorites();break;
      case 'connections': area.title('Connections',()=>change('home'));root.innerHTML=resultList();break;
      case 'detail': area.title('Connection details',backFromDetail);root.innerHTML=detail();break;
      case 'nearby': {
        area.title('Plan',()=>change('home'));root.innerHTML=nearby();
        const map=q('[data-plan-map]');
        map.tabIndex=0;map.setAttribute('role','group');map.setAttribute('aria-label','Station map. Use arrow keys to pan.');
        break;
      }
    }
  }
  function remember(place) { if(place) s.recent=[place,...s.recent.filter(name=>name!==place)].slice(0,6); }
  function cancelOptions() {const {back,focus:control}=s.options;s.options=null;change(back,control);}
  function backFromDetail() {
    const origin=s.detailFrom;
    change(origin,origin==='connections'?`[data-plan-act="detail"][data-id="${s.connection}"]`:`[data-plan-act="board-detail"][data-id="${s.connection}"]`);
    q(`[data-id="${s.connection}"]`)?.scrollIntoView({block:'nearest'});
  }
  function openDetail(id) {s.detailFrom=s.route;s.connection=id;change('detail');}
  function pick(field) {s.picker={field,back:s.route,text:''};change('picker','#plan-place-query');}
  function chosen(place) {
    const {field,back}=s.picker;
    remember(place);
    if(field==='nearby') Object.assign(s.near,{station:place,poi:null,x:0,y:0});
    else if(back==='options') s.options.draft[field]=place;
    else s.query[field]=place;
    s.issue='';
    if(back==='connections'){s.picker=null;search(back);}
    else closePicker();
  }
  function openOptions(section) {
    const target=section==='time'?'[name="time"]':'[name="mode"]';
    s.options={back:s.route,draft:{...s.query},focus:`[data-plan-act="options"][data-value="${section}"]`};
    change('options',target);
  }
  function chooseTile(place) {
    if(!s.touchStart || s.touchStart===place) {
      s.touchStart=s.touchStart===place?'':place;
      render();focus(`[data-plan-act="tile"][data-value="${keyFor(place)}"]`);
      Board.note(s.touchStart?`Departure ${place}. Choose a destination.`:'Departure selection cleared.');
    } else finishTiles(s.touchStart,place);
  }
  function finishTiles(from,to) {
    Object.assign(s.query,{from,to,via:''});s.touchStart='';
    remember(to);remember(from);search();
  }
  function location(touch) {
    if(!Board.state.preferences.location) {
      Board.note('Sample location is off. Enable it in Profile or select a place manually.');
      Board.go('profile',{section:'permissions'});return;
    }
    if(touch){s.touchStart='Thun';render();focus('[data-plan-act="location-touch"]');Board.note('Departure Thun. Choose a destination.');}
    else {Object.assign(s.near,{station:'Thun',poi:'station',filter:'all',x:0,y:0});render();focus('[data-plan-act="location"]');Board.note('Showing the sample location at Thun railway station.');}
  }
  function shiftPage(action) {
    const arrive=s.query.direction==='arrive';
    const range=arrive?[-1,s.results.length-1]:[0,Math.max(0,s.results.length-1)];
    s.page=Math.min(range[1],Math.max(range[0],s.page+(action==='earlier'?-pageSize:pageSize)));
    render();area.top();
    const control=q(`[data-plan-act="${action}"]`);
    if(!control.disabled) control.focus({preventScroll:true});
    else focus('[data-plan-act="detail"]');
  }

  root.addEventListener('click',event=>{
    const b=event.target.closest('[data-plan-act]');
    if(!b)return;
    if(suppressClick && ['tile','poi','detail'].includes(b.dataset.planAct)) {suppressClick=false;return;}
    const {planAct:act,value,id}=b.dataset;
    switch(act) {
      case 'mode': if(s.mode!==value){s.mode=value;s.issue='';render();focus(`[data-plan-act="mode"][data-value="${value}"]`);}break;
      case 'place': pick(value);break;
      case 'chosen': chosen(places[Number(value)]||'');break;
      case 'swap': [s.query.from,s.query.to]=[s.query.to,s.query.from];s.issue='';if(s.route==='connections')search();else{render();focus('.plan-swap');}break;
      case 'options': openOptions(value);break;
      case 'direction': s.options.draft.direction=value;root.querySelectorAll('[data-plan-act="direction"]').forEach(control=>control.setAttribute('aria-pressed',control===b));break;
      case 'cancel-options': cancelOptions();break;
      case 'search': search();break;
      case 'tile': chooseTile(places[Number(value)]);break;
      case 'favorites': change('favorites');break;
      case 'favorites-done': change('home','[data-plan-act="favorites"]');break;
      case 'favorite': {const place=places[Number(value)], on=s.favorites.includes(place);s.favorites=on?s.favorites.filter(name=>name!==place):[...s.favorites,place];if(on&&s.touchStart===place)s.touchStart='';b.setAttribute('aria-pressed',String(!on));b.lastElementChild.textContent=on?'':'✓';break;}
      case 'home-poi': Object.assign(s.near,{station:'Thun',poi:value,filter:'all',x:0,y:0});change('nearby',`[data-plan-act="poi"][data-value="${value}"]`);break;
      case 'nearby': case 'departures': if(act==='departures'){s.near.poi='station';s.near.board='depart';s.near.filter='all';}change('nearby',act==='departures'?'.plan-near-sheet [aria-pressed="true"]':'.plan-lookup');break;
      case 'near-filter': s.near.panel=s.near.panel?null:'filter';render();focus('[data-plan-act="near-filter"]');break;
      case 'near-category': s.near.filter=value;s.near.panel=null;if(s.near.poi&&value!=='all'&&points[s.near.poi].kind!==value)s.near.poi=null;render();focus('[data-plan-act="near-filter"]');break;
      case 'near-layers': s.near.layers=!s.near.layers;render();focus('[data-plan-act="near-layers"]');break;
      case 'near-center': s.near.x=0;s.near.y=0;updatePan();Board.note(`Map centered on ${s.near.station}.`);break;
      case 'poi': s.near.poi=value;render();focus(`[data-plan-act="poi"][data-value="${value}"]`);break;
      case 'hide-poi': s.near.poi=null;render();focus('.plan-lookup');break;
      case 'board': s.near.board=value;render();focus(`[data-plan-act="board"][data-value="${value}"]`);break;
      case 'near-connection': s.query.from=value;s.query.to='';s.query.via='';s.mode='standard';s.issue='';change('home','[data-plan-act="place"][data-value="to"]');break;
      case 'park': Board.go('shop',{parkingId:'thun'});break;
      case 'location': location(false);break;
      case 'location-touch': location(true);break;
      case 'earlier': case 'later': shiftPage(act);break;
      case 'board-detail': case 'detail': openDetail(id);break;
      case 'save': Board.toggleSave(id);refreshSaved();break;
      case 'journey': Board.go('trips',{tripId:id});break;
      case 'fare': Board.go('tickets',{buyTripId:id});break;
    }
  });
  root.addEventListener('input',event=>{
    const input=event.target;
    if(input.id==='plan-place-query'){
      s.picker.text=input.value;q('#plan-place-heading').textContent=input.value?'Matching places':'Recent and favorites';q('#plan-place-results').innerHTML=placeRows(orderedPlaces(input.value),'chosen');
    } else if(input.form?.dataset.planForm==='options') s.options.draft[input.name]=input.value;
  });
  root.addEventListener('change',event=>{
    const input=event.target;
    if(input.form?.dataset.planForm==='options')s.options.draft[input.name]=input.value;
  });
  root.addEventListener('submit',event=>{
    if(event.target.dataset.planForm!=='options')return;
    event.preventDefault();
    const {back,draft,focus:control}=s.options;
    s.query=draft;s.options=null;
    if(back==='connections')search(back);else change(back,control);
  });
  const mapSteps={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]};
  root.addEventListener('keydown',event=>{
    if(event.target.id==='plan-place-query' && event.key==='Enter') {
      const matches=orderedPlaces(event.target.value);
      if(matches.length===1){event.preventDefault();chosen(matches[0]);}
    }
    const shift=mapSteps[event.key];
    if(event.target.matches('[data-plan-map]') && shift){
      event.preventDefault();panTo(s.near.x+shift[0],s.near.y+shift[1]);
    }
  });
  function panTo(x,y){
    s.near.x=Math.max(-105,Math.min(105,x));s.near.y=Math.max(-105,Math.min(105,y));
    updatePan();
  }
  function updatePan() {
    const node=q('[data-plan-map]');
    node.style.setProperty('--px',`${s.near.x}px`);node.style.setProperty('--py',`${s.near.y}px`);
  }
  function drawDrag(target,x,y) {
    const grid=q('[data-plan-tiles]'), line=grid.querySelector('.plan-drag-line');
    const origin=grid.getBoundingClientRect(), tile=target.getBoundingClientRect();
    const x1=tile.left+tile.width/2-origin.left,y1=tile.top+tile.height/2-origin.top;
    const x2=x-origin.left,y2=y-origin.top;
    line.style.visibility='visible';
    const nodes=line.children;
    for(const [key,value] of Object.entries({x1,y1,x2,y2}))nodes[0].setAttribute(key,value);
    [nodes[1],nodes[2]].forEach((node,i)=>{node.setAttribute('cx',i?x2:x1);node.setAttribute('cy',i?y2:y1);});
  }
  root.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0)return;
    const tile=event.target.closest('[data-plan-act="tile"]'), map=event.target.closest('[data-plan-map]'), result=event.target.closest('.plan-result-main');
    if(!tile && !map && !result)return;
    gesture={pointer:event.pointerId,capture:event.target,x:event.clientX,y:event.clientY,tile,map,result,px:s.near.x,py:s.near.y,moved:false};
  });
  window.addEventListener('pointermove',event=>{
    if(!gesture||event.pointerId!==gesture.pointer)return;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    if(!gesture.moved&&Math.hypot(dx,dy)<9)return;
    gesture.moved=true;
    if(gesture.tile)drawDrag(gesture.tile,event.clientX,event.clientY);
    if(gesture.map)panTo(gesture.px+dx,gesture.py+dy);
  });
  function clearGesture() {
    const current=gesture;
    gesture=null;
    if(current?.tile){const line=q('.plan-drag-line');if(line)line.style.visibility='hidden';}
    return current;
  }
  function finishGesture(event,commit) {
    if(!gesture||event.pointerId!==gesture.pointer)return;
    const {tile,result,map,moved,x,y}=clearGesture();
    if(!commit||!moved)return;
    const dx=event.clientX-x,dy=event.clientY-y;
    if(tile||map||(result&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)){
      suppressClick=true;
      clearTimeout(clickTimer);
      clickTimer=setTimeout(()=>{suppressClick=false;},0);
    }
    if(tile){const destination=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-plan-act="tile"]');if(destination&&destination!==tile)finishTiles(places[Number(tile.dataset.value)],places[Number(destination.dataset.value)]);}
    if(result&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){const id=result.dataset.id;if(dx>0){Board.toggleSave(id,true);refreshSaved();}else Board.go('tickets',{buyTripId:id});}
  }
  window.addEventListener('pointerup',event=>finishGesture(event,true));
  window.addEventListener('pointercancel',event=>finishGesture(event,false));
  return function cancelGesture() {
    const current=clearGesture();
    if(current?.capture.hasPointerCapture(current.pointer))current.capture.releasePointerCapture(current.pointer);
    clearTimeout(clickTimer);
    suppressClick=false;
  };
})();
