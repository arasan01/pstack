const cancelConnectionTripGesture = (() => {
  const area=Board.register('trips',draw), root=area.el, esc=Board.words;
  root.classList.add('edge');
  const q=selector=>root.querySelector(selector);
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const sample=Board.sample.id;
  const svg=body=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const icons={
    walk:svg('<circle cx="13" cy="4" r="1.5"/><path d="m11 9 3 2 3 1m-6-3-2 3-2 1m4-4 1-2 1 1-1 6 3 4 1 3m-4-7-2 4-2 3"/>'),
    lift:svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 7v10m-3-7 3-3 3 3m-6 4 3 3 3-3"/>'),
    star:svg('<path d="m12 2 3 6 7 .7-5.2 4.8 1.3 7L12 17l-6.1 3.5 1.3-7L2 8.7 9 8z"/>'),
    list:svg('<path d="M9 4h11M9 11h11m-11 7h11M5 4v14"/><circle cx="5" cy="4" r="1.6"/><circle cx="5" cy="11" r="1.6"/><circle cx="5" cy="18" r="1.6"/>'),
    locate:svg('<path d="m4 11 16-7-7 16-2-7z"/>'),
    layers:svg('<path d="m12 3 9 6-9 6-9-6 9-6Zm-9 10 9 6 9-6"/>'),
    train:svg('<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 10h14M9 15h.01m6 0h.01M8 18l-3 3m11-3 3 3"/>'),
    bell:svg('<path d="M4 17h16l-2-3V9A6 6 0 0 0 6 9v5zM10 21h4"/>'),
    chevron:svg('<path d="m7 10 5 5 5-5"/>')
  };
  const bernSteps=[['S3','S3 to Bern','rail'],['Walk','Walk — change in Bern','walk'],['IC 6','IC 6 toward Brig','express'],['Walk','Walk — change in Thun','walk'],['B 1','Bus 1 toward Steffisburg','rail'],['Walk','Walk to Zeltweg 10','walk']];
  let section='single', journeyId=null, journeyReturn='list', editor=null, picker=null, overlay=null, removeCommute=null, navState, swiping, panning;
  const commutes=new Map(), journeys=new Map(), recentTrips=new Set(), favorites=new Set(['Bern','Biel/Bienne']);
  let sequence=0, recentStops=['Biel/Bienne','Bern',Board.sample.to,'Thun'];
  const time=n=>`${String(Math.floor(n/60)%24).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
  const minutes=s=>{const [h,m]=s.split(':').map(Number);return h*60+m;};
  const trip=()=>Board.trips.get(journeyId);
  const newView=t=>({step:t.id===sample?1:0,floor:-1,layer:'step',x:0,y:0,zoom:1,stepFree:Board.state.preferences.stepFree,delay:0,alternative:false,formed:null});
  const changeView=()=>{overlay=null;render();area.top();};
  const note=message=>Board.note(message);
  const focus=selector=>q(selector)?.focus({preventScroll:true});
  const button=(label,action,attrs='')=>`<button type="button" data-trip-act="${action}" ${attrs}>${label}</button>`;
  const escId=id=>esc(id);
  const plan=(from,to)=>Board.go('plan',from&&to?{from,to}:undefined);
  const fare=id=>Board.go('tickets',{buyTripId:id});
  const depart=()=>navState.alternative?882:862;
  const arrival=()=>854+navState.delay;
  const walkEnd=()=>arrival()+(navState.stepFree?4:3);
  const isDecision=()=>journeyId===sample&&navState.step===1&&navState.delay>0;
  const readAhead=()=>navState.alternative?20:0;
  const renderTicketMark=id=>Board.state.tickets.some(t=>t.tripId===id&&t.status==='valid')?'<span class="trip-ticket">Sample ticket</span>':'';

  function draw(intent,first) {
    if(intent?.tripId){openJourney(intent.tripId,'list');return;}
    if(first){render();return;}
    if(journeyId)refreshTicketAndSave();
    else if(!editor)render();
  }

  function openJourney(id,back) {
    const t=Board.trips.get(id);
    if(!t){note('This trip is not in the local timetable.');return;}
    recentTrips.add(id);
    journeyId=id;journeyReturn=back;
    if(!journeys.has(id))journeys.set(id,newView(t));
    navState=journeys.get(id);
    changeView();
  }

  function closeJourney() {
    const id=journeyId;
    journeyId=null;navState=null;
    if(!editor)section=journeyReturn==='commuting'?'commuting':'single';
    changeView();
    const origins=root.querySelectorAll('[data-trip-act="open"],[data-trip-act="commute-notice"],[data-trip-act="commute-disruption"],[data-trip-act="commute-service"]');
    const current=[...origins].find(b=>b.dataset.id===id);
    (current??q('[aria-pressed="true"]'))?.focus({preventScroll:true});
  }

  function render() {
    if(journeyId){area.title('Your journey',closeJourney);root.innerHTML=journeyView(trip());refreshTicketAndSave();return;}
    if(editor){
      const title=picker?`Select ${picker==='via'?'via station':picker==='from'?'departure':'destination'}`:{route:'Commuter route',outward:'Outward services',return:'Return services',notifications:'Notifications'}[editor.stage];
      area.title(title,editorBack);root.innerHTML=editorView();return;
    }
    area.title('Trips');
    root.innerHTML=`<div class="trip-switch"><div class="hid-toolbar hid-segments" role="group" aria-label="Trips sections">${button('Single Trips','single',`class="hid-segment" aria-pressed="${section==='single'}"`)}${button('Commuting','commuting',`class="hid-segment" aria-pressed="${section==='commuting'}"`)}</div></div><div class="trip-list">${section==='single'?singleView():commuteView()}</div>`;
  }

  function tripRow(id,saved) {
    const t=Board.trips.get(id), detail=journeys.get(id);
    const end=id===sample&&detail?.alternative?time(896+20):t.end;
    return `<article class="trip-list-row">${button(`<b>${esc(t.from)} <span aria-hidden="true">→</span> ${esc(t.to)}</b><span class="trip-row-time">${esc(t.date)} · ${esc(t.start)}–${esc(end)} ${renderTicketMark(id)}</span><span class="trip-leg-badges">${t.lines.map(line=>`<i>${esc(line)}</i>`).join('')}</span><span class="trip-next" aria-hidden="true">›</span>`,'open',`data-id="${escId(id)}"`)}${button(icons.star,saved?'unsave-row':'save-row',`class="trip-star" aria-label="${saved?'Remove saved trip':'Save trip'}: ${esc(t.from)} to ${esc(t.to)}" aria-pressed="${saved}" data-id="${escId(id)}"`)}</article>`;
  }

  function singleView() {
    const saved=[...Board.state.saved], recent=[...recentTrips].filter(id=>!Board.state.saved.has(id));
    return `<h2>Saved trips</h2>${saved.length?saved.map(id=>tripRow(id,true)).join(''):`<div class="trip-empty">${icons.train}<h3>No saved trips</h3><p>Save a connection from the timetable or review a sample journey. Trips linked to sample purchases appear here too.</p>${button('Plan a journey','plan','class="trip-primary"')}</div>`}${recent.length?`<h2>Recently viewed</h2>${recent.map(id=>tripRow(id,false)).join('')}`:''}`;
  }

  function commuterTrip(id,returning,start){
    const origin=Board.sample.from,destination=Board.sample.to;
    const stops=returning?[destination,'Thun','Bern',origin]:[origin,'Bern','Thun',destination];
    const lines=returning?['B 1','IC 6','S3']:['S3','IC 6','B 1'];
    const minute=minutes(start), times=returning?[[0,15],[22,40],[47,82]]:[[0,36],[43,61],[68,78]];
    const legs=times.map(([dep,arr],i)=>({from:stops[i],to:stops[i+1],line:lines[i],start:time(minute+dep),end:time(minute+arr),platform:'',arrivePlatform:''}));
    return {id,from:stops[0],to:stops.at(-1),start,end:legs.at(-1).end,duration:returning?'1 h 22 min':'1 h 18 min',changes:2,lines,date:'Today',fare:23.6,stops:stops.slice(1,-1),via:stops[1],legs};
  }
  const commuteFixtures=[
    commuterTrip('commute-biel-thun-1358',false,'13:58'),
    commuterTrip('commute-thun-biel-1715',true,'17:15'),
    commuterTrip('commute-thun-biel-1745',true,'17:45')
  ];
  function matchingTrips(route,direction) {
    const returning=direction==='return', earliest=minutes(returning?route.returnStart:route.start), width=returning?route.returnWidth:route.width;
    const from=returning?route.to:route.from, to=returning?route.from:route.to;
    const candidates=new Map(commuteFixtures.map(t=>[t.id,t]));for(const t of Board.trips.values())candidates.set(t.id,t);
    return [...candidates.values()].filter(t=>{
      const via=t.id===sample?['Bern','Thun']:t.stops??(t.via?[t.via]:[]);
      const since=(minutes(t.start)-earliest+1440)%1440;
      return t.from===from&&t.to===to&&(!route.via||via.includes(route.via))&&since<width;
    }).sort((a,b)=>(minutes(a.start)-earliest+1440)%1440-(minutes(b.start)-earliest+1440)%1440);
  }
  const windowLabel=(start,width)=>`${start}–${time(minutes(start)+width)}`;
  const selectedDays=route=>days.filter(day=>route.days.includes(day)).join(', ');
  const commuterSummary=(route,direction='outward')=>{
    const returning=direction==='return';
    return `<div class=\"trip-commute-result\"><b>${esc(returning?route.to:route.from)} ${direction==='both'&&!route.outwardOnly?'⇄':'→'} ${esc(returning?route.from:route.to)}</b><p>${selectedDays(route)}${route.via?' · Via '+esc(route.via):''}</p>${direction==='both'?'':`<p>Departures ${returning?windowLabel(route.returnStart,route.returnWidth):windowLabel(route.start,route.width)}</p>`}</div>`;
  };

  const canNotify=route=>Board.state.preferences.notifications&&route.on&&!route.paused;

  function commuteView() {
    const rows=[...commutes.values()];
    return `<h2>Commuter routes</h2>${rows.length?rows.map(route=>{
      const directions=route.outwardOnly?['outward']:['outward','return'];
      const affected=route.days.includes('Mon')&&directions.some(direction=>route.selected[direction].includes(sample))?Board.sample:null;
      const serviceList=directions.map(direction=>`<section class="trip-commute-service-list" aria-label="${direction==='outward'?'Outward services':'Return services'}"><h4>${direction==='outward'?'Outward services':'Return services'}</h4>${route.selected[direction].map(id=>{
        const t=Board.trips.get(id);
        return button(`<span>${lineMark(t.lines[0])} <b>${esc(t.start)}–${esc(t.end)}</b><small> ${esc(t.from)} → ${esc(t.to)}</small></span><i aria-hidden="true">›</i>`,'commute-service',`data-id="${esc(t.id)}"`);
      }).join('')}</section>`).join('');
      const notification=affected&&canNotify(route)?button(`${icons.bell}<span><b>Sample notification · ${affected.start}</b><small>S3 delayed 8 min · change in Bern</small></span><i aria-hidden="true">›</i>`,'commute-notice',`class="trip-notice" data-id="${sample}" data-route="${route.id}"`):'';
      const status=affected?`<div class="trip-commute-service-list">${button('<span><b>Service status</b><small> S3 delayed 8 min · change in Bern</small></span><i aria-hidden="true">›</i>','commute-disruption',`data-id="${sample}"`)}</div>`:'<p class="trip-disclaimer">No known disruptions for your selected services in this sample.</p>';
      const preference=!route.on?'Route notifications off.':route.paused?'Route notifications paused.':!Board.state.preferences.notifications?'Notifications are off in Profile.':'';
      return `<article class="trip-commute-card"><header>${icons.train}<div><h3>${esc(route.from)} ${route.outwardOnly?'→':'⇄'} ${esc(route.to)}</h3>${route.via?`<p>Via ${esc(route.via)}</p>`:''}<p>${selectedDays(route)} · ${windowLabel(route.start,route.width)}</p>${route.outwardOnly?'':`<p>Return ${windowLabel(route.returnStart,route.returnWidth)}</p>`}</div></header><div class="trip-route-actions">${button('Edit','edit-commute',`data-id="${route.id}"`)}${route.on?button(route.paused?'Resume notifications':'Pause notifications','toggle-commute',`data-id="${route.id}"`):''}${button('Delete','ask-remove',`data-id="${route.id}"`)}</div>${removeCommute===route.id?`<div class="trip-confirm"><p>Remove this commuter route and its notification settings?</p>${button('Keep route','cancel-remove')}${button('Delete route','remove-commute',`data-id="${route.id}"`)}</div>`:''}${preference?`<p class="trip-disclaimer">${preference}</p>`:''}${notification}${status}${serviceList}</article>`;
    }).join(''):`<div class=\"trip-commute-empty\"><h3>No commuter routes saved</h3><p>Receive information about the operational situation on routes you use regularly.</p>${commuteArt()}</div>`}${button(rows.length?'Add commuter route':'Set up commuter route','new-commute','class=\"trip-primary\"')}<p class=\"trip-disclaimer\">Sample notifications stay in this preview. No device notifications are sent.</p>`;
  }

  function commuteArt(){
    return `<svg viewBox=\"0 0 370 240\" role=\"img\" aria-label=\"Original illustration of a railway carriage\"><defs><linearGradient id=\"trip-cabin\" x2=\"0\" y2=\"1\"><stop stop-color=\"#e7e8e9\"/><stop offset=\"1\" stop-color=\"#8c9aa1\"/></linearGradient></defs><path fill=\"url(#trip-cabin)\" d=\"M0 0h370v240H0z\"/><path fill=\"#f4f5f3\" d=\"M0 0h370L229 76h-90Z\"/><path fill=\"#c8cdcf\" d=\"M0 0l139 76-20 37L0 76zm370 0L229 76l22 37 119-37z\"/><path fill=\"#68777f\" d=\"m139 76 90 0 22 37v127H118V113Z\"/><path fill=\"#344a56\" d=\"M157 88h55v72h-55Z\"/><path fill=\"#b8d7e3\" d=\"M0 86l119 33v65L0 173zm370 0-119 33v65l119-11z\"/><path fill=\"#71957c\" d=\"m0 148 50-18 69 25v23L0 173zm370 8-52-20-67 22v20l119-5z\"/><path stroke=\"#f7f8f8\" stroke-width=\"4\" d=\"M48 101v79m40-69v68m234-76v76m-42-65v65\"/><path fill=\"#7d807d\" d=\"m171 149 31 0 65 91H106Z\"/><path fill=\"#173d57\" d=\"M0 157h58q12 0 13 20l6 63H0zm370 0h-58q-12 0-13 20l-6 63h77zM79 145h46q10 0 12 15l3 47H76zm213 0h-46q-10 0-12 15l-3 47h64z\"/><path fill=\"#2c5873\" d=\"M0 164h55l6 28H0zm370 0h-55l-6 28h61zM81 151h43l4 21H80zm210 0h-43l-4 21h48z\"/><path stroke=\"#d7dadb\" stroke-width=\"2\" d=\"m158 87 54 0m-49-24 45 0m-64-10 84 0m-104-12 124 0\"/></svg>`;
  }

  function startEditor(id) {
    const route=commutes.get(id);
    const copyDirections=source=>({outward:[...(source?.outward??[])],return:[...(source?.return??[])]});
    editor=route?{...route,days:[...route.days],selected:copyDirections(route.selected),excluded:copyDirections(route.excluded),stage:'route'}:{id:null,from:'',via:'',to:'',start:'',width:120,returnStart:'',returnWidth:120,outwardOnly:false,days:[],on:true,selected:copyDirections(),excluded:copyDirections(),stage:'route'};
    picker=null;removeCommute=null;changeView();
  }

  function editorBack() {
    if(picker)picker=null;
    else if(editor.stage==='notifications')editor.stage=editor.outwardOnly?'outward':'return';
    else if(editor.stage==='return')editor.stage='outward';
    else if(editor.stage==='outward')editor.stage='route';
    else {cancelEditor();return;}
    changeView();
  }

  function finishEditor(id){
    picker=null;editor=null;changeView();
    focus(id?`[data-trip-act="edit-commute"][data-id="${id}"]`:'[data-trip-act="new-commute"]');
  }
  function cancelEditor(){
    finishEditor(editor.id);note('Commuter route changes discarded.');
  }

  function editorView() {
    if(picker){
      const list=[...new Set([...recentStops,...favorites,...Board.stations])];
      return `<div class="trip-form"><label class="trip-search"><span>Find a station or address</span><input type="search" id="trip-query" autocomplete="off" placeholder="Search places"></label><h2>Recent and favorites</h2><div class="trip-place-list">${placeRows(list)}</div>${picker==='via'?button('No via station','select-place','data-place=""'):''}${button('Back','editor-back')}</div>`;
    }
    if(editor.stage==='route')return `<div class=\"trip-form\"><div class=\"trip-stops\">${[['from','From'],['via','Via'],['to','To']].map(([key,label])=>button(`<span>${label}${key==='via'?' · optional':''}</span><b>${esc(editor[key]||(key==='from'?'Departure':key==='via'?'Add a stop':'Destination'))}</b>`,'pick',`data-key=\"${key}\"`)).join('')}</div><fieldset><legend>On which days do you commute?</legend><div class=\"trip-days\">${days.map(day=>`<label><input type=\"checkbox\" name=\"trip-day\" value=\"${day}\" ${editor.days.includes(day)?'checked':''}><span>${day}</span></label>`).join('')}</div></fieldset><fieldset><legend>When would you like to travel?</legend>${windowFields('Outward journey','start','width')}${editor.outwardOnly?'':windowFields('Return journey','returnStart','returnWidth')}<label class=\"trip-check\"><input type=\"checkbox\" name=\"trip-outward-only\" ${editor.outwardOnly?'checked':''}> Set up outward journey only</label></fieldset><div class=\"trip-form-footer\">${button('Continue','continue',`class=\"trip-primary\" ${validRoute()&&validWindow()?'':'disabled'}`)}${button('Cancel','cancel-edit')}</div></div>`;
    if(editor.stage==='notifications')return `<div class=\"trip-form\">${commuterSummary(editor,'both')}<p class=\"trip-disclaimer\">Would you like to receive notifications for this commuter route?</p><fieldset><legend>Service disruption information</legend><label class=\"trip-check\"><input type=\"checkbox\" name=\"trip-notify\" ${editor.on?'checked':''}> Show notifications for this route</label><p class=\"trip-disclaimer\">Disruptions appear in Commuting. No system notifications are sent.</p></fieldset><div class=\"trip-form-footer\">${button('Finalise','save-commute','class=\"trip-primary\"')}${button('Cancel','cancel-edit')}</div></div>`;
    const current=editor.stage, services=matchingTrips(editor,current);
    return `<div class=\"trip-form\">${commuterSummary(editor,current)}<p class=\"trip-disclaimer\">Deselect the connections you do not want to subscribe to.</p>${services.map(t=>`<label class=\"trip-service-option\"><input type=\"checkbox\" name=\"trip-service\" value=\"${esc(t.id)}\" ${editor.selected[current].includes(t.id)?'checked':''}><span>${lineMark(t.lines[0])} <b>${esc(t.start)} — ${esc(t.end)}</b><small>${esc(t.duration)} · ${esc(t.to)}</small></span></label>`).join('')||'<p>No sample departures match this time window. Go back to change the route or times.</p>'}<div class=\"trip-form-footer\">${button('Continue','commute-next',`class=\"trip-primary\" ${editor.selected[current].length?'':'disabled'}`)}${button('Cancel','cancel-edit')}</div></div>`;
  }

  function placeRows(places) {
    return places.length?places.map(place=>`<div>${button(esc(place),'select-place',`data-place="${esc(place)}"`)}${button(icons.star,'favorite',`class="trip-star" data-place="${esc(place)}" aria-label="${favorites.has(place)?'Remove favorite':'Favorite'}: ${esc(place)}" aria-pressed="${favorites.has(place)}"`)}</div>`).join(''):'<p class="trip-disclaimer">No matching sample places.</p>';
  }
  function validRoute(){return editor.from&&editor.to&&editor.from!==editor.to&&(!editor.via||(editor.via!==editor.from&&editor.via!==editor.to));}
  function windowFields(label,timeKey,widthKey){
    return `<div class=\"trip-times\"><label>${label} earliest <input type=\"time\" name=\"${timeKey}\" value=\"${editor[timeKey]}\" required></label><label>Duration <select name=\"${widthKey}\">${[30,60,90,120,180].map(n=>`<option value=\"${n}\" ${editor[widthKey]===n?'selected':''}>${n} min</option>`).join('')}</select></label></div>`;
  }
  function validWindow(){return editor.days.length&&editor.start&&(editor.outwardOnly||editor.returnStart);}
  function openServices(direction){
    editor.selected[direction]=matchingTrips(editor,direction).map(t=>t.id).filter(id=>!editor.excluded[direction].includes(id));
    editor.stage=direction;changeView();
  }
  function selectPlace(place) {
    const key=picker??(!editor.from?'from':'to');
    editor[key]=place;
    if(place)recentStops=[place,...recentStops.filter(name=>name!==place)].slice(0,5);
    picker=null;render();focus(`[data-trip-act="pick"][data-key="${key}"]`);
    if(editor.from&&editor.to&&!validRoute())note('Choose distinct stations for From, Via and To.');
  }

  const stationArt=(()=>{
    let track='',platform='',doors='';
    for(let i=0;i<18;i++){
      const y=i*31;
      track+=`<path d="M-65 ${42+y}Q111 ${-11+y} 211 ${-121+y}T455 ${-325+y}"/>`;
      platform+=`<path d="M-65 ${59+y}Q112 ${6+y} 216 ${-105+y}T455 ${-310+y}"/>`;
    }
    for(let x=12;x<390;x+=53)for(let y=16+(x%29);y<330;y+=36)doors+=`<rect x="${x}" y="${y}" width="${14+(y%17)}" height="5" rx="1" transform="rotate(-35 ${x} ${y})"/>`;
    return `<rect x="-400" y="-500" width="1190" height="1320" fill="#ede9e3"/><path d="m-30 30 124-51 63 52L12 122-36 124Z" fill="#cdddbd"/><g fill="none" stroke="#faf7f2" stroke-width="12">${platform}</g><g fill="none" stroke="#858581" stroke-width="3">${track}</g><g fill="none" stroke="#e9e4de" stroke-width="1.2">${track}</g><g fill="#a9a4a0" opacity=".5">${doors}</g><path d="M-40 295Q90 215 171 158T405-46" fill="none" stroke="#db0b1d" stroke-width="3.7"/><path d="M265 299Q353 246 422 155" fill="none" stroke="#333b73" stroke-width="4"/>`;
  })();

  function stationMap() {
    const {stepFree,floor,x,y,zoom}=navState;
    const path=stepFree?'M329 159Q345 186 321 200L273 241Q256 254 236 242L142 187Q128 177 119 187L95 203Q86 210 77 200':'M329 159Q316 149 304 158L227 208Q216 212 208 205L144 141Q136 134 126 139L78 173Q63 184 77 200';
    const point=(cx,cy,label,dx,compact='')=>`<circle cx="${cx}" cy="${cy}" r="6.5" fill="white" stroke="#181818" stroke-width="2.5"/>${compact}<text x="${cx+dx}" y="${cy+18}" class="trip-map-label">${label}</text>`;
    const lift=(x,y)=>`<rect x="${x}" y="${y}" width="26" height="15" rx="3" fill="#075d60"/><text x="${x+13}" y="${y+10.5}" fill="white" font-size="8" text-anchor="middle">Lift</text>`;
    return `<svg viewBox="0 ${isDecision()?118:63} 390 ${isDecision()?158:230}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Local Bern station map, ${stepFree?'step-free via lifts':'via the passage'}, platform 1A–D to 7, floor ${floor}"><g transform="translate(${x} ${y}) translate(195 191) scale(${zoom}) translate(-195 -191)">${stationArt}<path d="m148 150 65 74 27-18-68-79Z" fill="${floor===-1?'#c4c0bb':'#fdfbf6'}" stroke="#a9a5a0" stroke-dasharray="${floor===0?'4 3':'0'}" opacity=".86"/><path d="${path}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="${path}" fill="none" stroke="${stepFree?'#087579':'#0077a5'}" stroke-width="4.5" stroke-linecap="round" opacity="${floor===0?.64:1}"/><path d="${path}" fill="none" stroke="#fff" stroke-dasharray="4 7" stroke-width="1.25"/>${stepFree?lift(245,239)+lift(105,175):''}${point(77,200,'Platform 7',-39)}<g class="trip-map-platform-arrival">${point(329,159,'Platform 1A–D',-69,'<path class="trip-map-platform-leader" d="m323 162-30 16h-13" fill="none" stroke="#262626" aria-hidden="true"/>')}</g></g></svg>`;
  }

  function journeySteps(t) {
    if(t.id===sample)return bernSteps;
    if(t.legs?.length)return t.legs.map(({line,from,to})=>[line,`${line}: ${from} to ${to}`,line==='Walk'?'walk':line.startsWith('IC ')?'express':'rail']);
    return t.lines.length?t.lines.map(line=>[line,`${line} toward ${t.to}`,'rail']):[['Trip',`${t.from} to ${t.to}`,'rail']];
  }

  function wholeMap(t) {
    const labels=t.id===sample?['Biel/Bienne','Bern','Thun','Bahnhof','Zeltweg','Zeltweg 10']:t.legs?.length?[t.legs[0].from,...t.legs.map(leg=>leg.to)]:[t.from,...(t.stops??[]),t.to];
    const points=t.id===sample?[[36,204],[122,164],[204,128],[256,113],[308,83],[350,55]]:labels.map((_,i)=>[45+300*i/(labels.length-1),192-123*i/(labels.length-1)]);
    return `<svg viewBox="0 0 390 233" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Local overview from ${esc(t.from)} to ${esc(t.to)}"><g transform="translate(${navState.x} ${navState.y}) translate(195 116) scale(${navState.zoom}) translate(-195 -116)"><rect x="-500" y="-400" width="1390" height="1033" fill="#e9e8dc"/><path fill="#ccdbbd" d="M-40 8 147-18l38 92-84 53L-35 89Zm246 231 35-99 59 4 130 43v80Zm-202-22 103-32 72 34-22 23H-5Z"/><path d="M-30 144c74-53 120 33 182 10s87-72 136-34 64 66 123 33" fill="none" stroke="#9fc7de" stroke-width="11"/><path d="M-40 212 97 85 166 35 295 9m-88-30 22 124 126 97M-30 62 118 103 270 74l155-29M61 255l68-82 107-50 145-24M55-19l50 107-32 143" fill="none" stroke="#fff" stroke-width="5"/><polyline points="${points.join(' ')}" fill="none" stroke="white" stroke-width="8"/><polyline points="${points.join(' ')}" fill="none" stroke="#3b6170" stroke-width="4"/>${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${navState.step===i?7:4}" fill="${navState.step===i?'#0074a8':'white'}" stroke="${navState.step===i?'white':'#263d44'}" stroke-width="2"/><text class="trip-map-label" text-anchor="${i===0?'start':'end'}" x="${x+(i===0?1:-6)}" y="${y+(i%2?14:-8)}">${esc(labels[i])}</text>`).join('')}</g></svg>`;
  }

  function mapSvg(){return journeyId===sample&&navState.step===1&&navState.layer==='step'?stationMap():wholeMap(trip());}
  function timeline(count){
    const n=Math.max(2,count);
    return `<svg viewBox="0 0 170 14" preserveAspectRatio="none" aria-hidden="true"><path d="M6 7h158" stroke="currentColor" stroke-width="2"/>${Array.from({length:n},(_,i)=>`<circle cx="${6+158*i/(n-1)}" cy="7" r="${i===navState.step?4.8:3}" fill="${i===navState.step?'currentColor':'var(--paper)'}" stroke="currentColor" stroke-width="1.6"/>`).join('')}</svg>`;
  }
  const tool=(key,label,graphic)=>button(graphic,key,`class="trip-round" aria-label="${label}" ${['floor','layers','stops','options'].includes(key)?`aria-expanded="${overlay===key}"`:''}`);

  function journeyView(t) {
    const steps=journeySteps(t), alt=t.id===sample&&navState.alternative;
    const finish=alt?'15:16':t.end;
    return `<div class="trip-journey${isDecision()?' has-decision':''}"><div ${overlay?'inert':''}><section class="trip-summary" aria-label="Full journey"><strong>${esc(t.from)} <span aria-label="to">→</span> ${esc(t.to)}</strong>${button('⋮','options',`class="trip-more" aria-label="Journey options" aria-expanded="${overlay==='options'}"`)}<div class="trip-duration">${esc(t.date)}, ${alt?'1 h 38 min · Alternative':esc(t.duration)} <span data-trip-ticket>${renderTicketMark(t.id)}</span></div><div class="trip-timeline"><b>${esc(t.start)}</b>${timeline(steps.length)}<b>${esc(finish)}</b>${t.id===sample?`<span>${icons.walk}7′</span>`:''}</div></section><section class="trip-map" aria-label="Sample journey map"><div class="trip-map-canvas" tabindex="0" aria-label="Map. Use arrow keys to pan.">${mapSvg()}</div><div class="trip-tools left">${button(icons.star,'save-journey','class="trip-round" data-trip-saved')}${tool('stops','Journey stops',icons.list)}</div><div class="trip-tools right">${tool('locate','Fit map to selected step',icons.locate)}${tool('layers','Map layers and zoom',icons.layers)}</div>${t.id===sample&&navState.step===1&&navState.layer==='step'?button(`${navState.stepFree?icons.lift:icons.walk}<b>${navState.floor===-1?'−1':'0'}</b>${icons.chevron}`,'floor',`class="trip-floor" aria-label="Floor and accessible route" aria-expanded="${overlay==='floor'}"`):''}<span class="trip-offline">Sample map</span></section><div class="trip-step-zone"><div class="trip-grip" aria-hidden="true"></div><div class="trip-step-rail" aria-label="Journey steps">${steps.map(([code,label,type],index)=>button(type==='walk'?icons.walk:esc(code),'step',`data-index="${index}" class="${type}" aria-label="${esc(label)}" ${index===navState.step?'aria-current="step"':''}`)).join('')}</div>${stepCard(t)}</div></div>${overlay?panel(t):''}</div>`;
  }

  function pair(term,value,side,platform){return `<div class="trip-pair"><div><span>${term}</span><b>${value}</b></div><div><span>${side}</span><b>${platform}</b></div></div>`;}
  function lineMark(line){return `<i class="trip-line-mark ${line==='IC 6'?'express':''}">${esc(line)}</i>`;}
  function transferCard() {
    const margin=depart()-walkEnd(), missed=margin<=0;
    const walkMinutes=walkEnd()-arrival();
    const walkShare=100*walkMinutes/Math.max(walkMinutes,depart()-arrival());
    const crossing=`<div class="trip-crossing${missed?' missed':''}">
      <div>${icons.walk}<span>${walkMinutes} min walk</span><span>${navState.delay ? `Reach ${time(walkEnd())}` : `${margin} min to board`}</span></div>
      <div class="trip-window" aria-hidden="true" style="--walk:${walkShare}%;--departure:${100-walkShare*Math.max(0,-margin)/walkMinutes}%"></div>
    </div>`;
    const status=missed?'Connection missed':navState.alternative?'Alternative selected':'Connection available';
    const explanation=margin===0?`Platform 7 at ${time(walkEnd())} · No boarding time.`:margin<0?`Platform 7 at ${time(walkEnd())} · ${-margin} min after departure.`:`Platform 7 at ${time(walkEnd())} · ${margin} min to board.`;
    return `<article class="trip-step-card trip-transfer"><div class="trip-arrival"><h2>Change in <b>Bern</b></h2>${pair('Arrival',time(arrival()),'Platform','1A–D')}</div>${crossing}<div class="trip-departure">${pair('Departure',time(depart()),'Platform','7')}<div class="trip-service">${icons.train}${lineMark('IC 6')} Direction Brig</div></div><div class="trip-assist">${button(`${icons.lift} Step-free${navState.stepFree?' · 4 min':''}`,'step-free',`aria-pressed="${navState.stepFree}"`)}${button(navState.delay?`Delay +${navState.delay} min ›`:'Sample arrival delay ›','delay',`aria-expanded="${overlay==='delay'}"`)}</div>${navState.delay?`<div class="trip-alert${missed?'':' available'}"><b>${status}</b><p>${explanation}</p>${missed?button('Open 14:42 alternative ›','alternative'):navState.alternative?button('Compare original 14:22 ›','original'):''}</div>`:''}</article>`;
  }

  function stepCard(t) {
    if(t.id!==sample){
      const leg=t.legs?.[navState.step];
      if(leg){
        const walking=leg.line==='Walk';
        return `<article class="trip-step-card trip-standard"><h2>${esc(leg.from)} → ${esc(leg.to)}</h2><div class="trip-service">${walking?icons.walk:lineMark(leg.line)}</div>${pair('Departure',esc(leg.start),leg.platform?'Platform':'',esc(leg.platform))}${pair('Arrival',esc(leg.end),leg.arrivePlatform?'Platform':'',esc(leg.arrivePlatform))}${button('Ticket options ›','fare')}</article>`;
      }
      const steps=journeySteps(t), [code,label]=steps[navState.step];
      return `<article class="trip-step-card trip-standard"><h2>${esc(label)}</h2><div class="trip-service">${icons.train}${lineMark(code)}</div>${pair('Journey starts',esc(t.start),'Journey ends',esc(t.end))}<p>${esc(t.from)} → ${esc(t.to)} · ${esc(t.duration)}</p><p class="trip-disclaimer">This timetable fixture does not include intermediate platform or formation data.</p>${button('Ticket options ›','fare')}</article>`;
    }
    if(navState.step===1)return transferCard();
    const later=readAhead();
    const data={
      0:['Biel/Bienne → Bern','S3','Direction Belp',pair('Departure','13:38','Platform','4'),pair('Arrival',time(arrival()),'Platform','1A–D')],
      2:['Bern → Thun','IC 6','Direction Brig',pair('Departure',time(depart()),'Platform','7'),pair('Arrival',time(880+later),'Platform','1')],
      3:['Change in Thun','Walk','6 min via the concourse',pair('Arrival',time(880+later),'Platform','1'),pair('Bus departure',time(886+later),'Stop','B')],
      4:['Thun, Bahnhof → Zeltweg','B 1','Direction Steffisburg',pair('Departure',time(886+later),'Stop','B'),pair('Arrival',time(889+later),'Stop','Zeltweg')],
      5:['Walk to Zeltweg 10','Walk','7 min · 450 m',pair('From',time(889+later),'Arrival',time(896+later)),null]
    }[navState.step];
    const [title,line,description,first,last]=data;
    return `<article class="trip-step-card trip-standard"><h2>${title}</h2><div class="trip-service">${line==='Walk'?icons.walk:lineMark(line)} ${description}</div>${first}${last??''}${navState.step===0||navState.step===2?`<section class="trip-formation" aria-label="Train formation"><h3>Train formation</h3>${formation()}</section>`:''}${navState.step===5?'<p>From the Zeltweg stop, follow Zeltweg to number 10. This is the final step.</p>':''}</article>`;
  }

  function panel(t) {
    const choice=(name,id,on=false)=>button(`${name}${on?'<span aria-label="selected">✓</span>':''}`,id,on?'class="selected"':'');
    const variants={
      options:['Journey options',choice(Board.state.saved.has(t.id)?'Remove saved journey':'Save journey','save-journey')+choice('Ticket options','fare')+choice('Journey alerts','alerts')+(t.id===sample?choice('Restore original journey','restore'):'')],
      stops:['Journey stops',journeySteps(t).map(([,label],i)=>button(esc(label),'step',`data-index="${i}" ${i===navState.step?'aria-current="step"':''}`)).join('')],
      layers:['Map layers',choice('Selected step','layer-step',navState.layer==='step')+choice('Whole journey','layer-overview',navState.layer==='overview')+`<div class="trip-zoom">${button('−','zoom-out','aria-label="Zoom out" '+(navState.zoom<=.8?'disabled':''))}<span>${Math.round(navState.zoom*100)}%</span>${button('+','zoom-in','aria-label="Zoom in" '+(navState.zoom>=1.6?'disabled':''))}</div>`],
      floor:['Bern station',choice('−1 · Underpass','floor-under',navState.floor===-1)+choice('0 · Platforms','floor-level',navState.floor===0)+choice('Step-free','step-free',navState.stepFree)],
      delay:['Sample arrival delay',choice('No delay','delay-0',navState.delay===0)+choice('+4 min','delay-4',navState.delay===4)+choice('+8 min','delay-8',navState.delay===8)],
      alerts:['Journey alerts',t.id===sample?(navState.delay?`<p>S3 arrival in Bern +${navState.delay} min. Check the connection to platform 7.</p>`:'<p>No reported disruptions in this local scenario.</p>'):'<p>No disruption data for this local trip.</p>']
    };
    return `<div class="trip-scrim" data-trip-act="close-panel"></div><section class="trip-panel" data-panel="${overlay}" aria-label="${variants[overlay][0]}"><header><h2>${variants[overlay][0]}</h2>${button('×','close-panel','aria-label="Close"')}</header>${variants[overlay][1]}</section>`;
  }

  function formation() {
    if(journeyId!==sample||![0,2].includes(navState.step))return '';
    const cars=navState.step===0?['B','C','D']:['A','B','C','D','E'];
    const contents={A:'First class · Quiet area',B:'Second class · Level boarding',C:'Second class · Wheelchair space',D:'Second class · Bicycle spaces',E:'Second class · Family area'};
    const selected=cars.includes(navState.formed)?navState.formed:null;
    const platform=navState.step===0?'4':'7';
    return `<p>Platform ${platform} · Direction of travel →</p><div class="trip-cars">${cars.map(car=>button(`<span>Sector ${car}</span><span>${icons.train} ${car==='A'?'1st':'2nd'}</span>`,'car',`aria-label="Sector ${car}, ${contents[car]}" aria-pressed="${car===selected}" data-car="${car}"`)).join('')}</div><p aria-live="polite">${selected?contents[selected]:'Select a sector to see facilities.'}</p>`;
  }

  function refreshTicketAndSave(){
    const saved=Board.state.saved.has(journeyId), button=q('[data-trip-saved]');
    if(button){button.setAttribute('aria-label',saved?'Remove saved journey':'Save journey');button.setAttribute('aria-pressed',saved);}
    if(q('[data-trip-ticket]'))q('[data-trip-ticket]').innerHTML=renderTicketMark(journeyId);
  }

  function syncJourney(focusSelector){render();if(focusSelector)focus(focusSelector);}
  function updateMap(){q('.trip-map-canvas').innerHTML=mapSvg();}
  function fit(){Object.assign(navState,{x:0,y:0,zoom:1});updateMap();note('Sample map fitted to this step.');}
  function selectStep(index){
    const steps=journeySteps(trip());
    if(index<0||index>=steps.length)return;
    Object.assign(navState,{step:index,layer:'step',x:0,y:0,zoom:1,formed:null});overlay=null;syncJourney(`.trip-step-rail [data-index="${index}"]`);note(steps[index][1]);
  }
  function showPanel(name){overlay=name;syncJourney('.trip-panel button');}
  function closePanel(){
    const previous=overlay;if(!previous)return;
    overlay=null;syncJourney(`[data-trip-act="${previous==='alerts'?'options':previous}"]`);
  }
  function applyDelay(delay){
    Object.assign(navState,{delay,alternative:false,step:1,layer:'step',x:0,y:0,zoom:1});overlay=null;
    syncJourney(navState.delay&&walkEnd()>=depart()?'[data-trip-act="alternative"]':'[data-trip-act="delay"]');
    note(delay?`Sample arrival delay ${delay} minutes. Platform 7 at ${time(walkEnd())}.`:'Original timetable restored.');
  }

  function action(name,b){
    const {id,key,place,index,car}=b.dataset;
    if(name==='single'||name==='commuting'){section=name;removeCommute=null;render();focus(`[data-trip-act="${name}"]`);return;}
    if(name==='plan'){plan();return;}
    if(name==='open'){openJourney(id,'list');return;}
    if(name==='save-row'||name==='unsave-row'){Board.toggleSave(id,name==='save-row');render();[...root.querySelectorAll('.trip-star')].find(x=>x.dataset.id===id)?.focus();return;}
    if(name==='new-commute'||name==='edit-commute'){startEditor(id);return;}
    if(name==='pick'){picker=key;changeView();focus('#trip-query');return;}
    if(name==='favorite'){
      if(favorites.has(place))favorites.delete(place);else favorites.add(place);
      const saved=favorites.has(place);
      b.setAttribute('aria-pressed',saved);b.setAttribute('aria-label',`${saved?'Remove favorite':'Favorite'}: ${place}`);return;
    }
    if(name==='select-place'){selectPlace(place);return;}
    if(name==='editor-back'){editorBack();return;}
    if(name==='cancel-edit'){cancelEditor();return;}
    if(name==='continue'&&validRoute()&&validWindow()){openServices('outward');return;}
    if(name==='commute-next'){
      if(editor.stage==='outward'&&!editor.outwardOnly)openServices('return');
      else{editor.stage='notifications';changeView();}
      return;
    }
    if(name==='save-commute'){
      const {stage,...route}=editor;
      for(const direction of route.outwardOnly?['outward']:['outward','return']){
        for(const t of matchingTrips(route,direction))if(route.selected[direction].includes(t.id)&&!Board.trips.has(t.id))Board.trips.set(t.id,t);
      }
      route.id??=String(++sequence);commutes.set(route.id,route);finishEditor(route.id);note('Commuter route saved.');return;
    }
    if(name==='ask-remove'||name==='cancel-remove'){removeCommute=name==='ask-remove'?id:null;render();focus(removeCommute?'[data-trip-act="cancel-remove"]':'[data-trip-act="ask-remove"]');return;}
    if(name==='remove-commute'){commutes.delete(id);removeCommute=null;render();focus('[data-trip-act="new-commute"]');note('Commuter route removed.');return;}
    if(name==='toggle-commute'){
      const route=commutes.get(id);route.paused=!route.paused;render();focus(`[data-trip-act="toggle-commute"][data-id="${id}"]`);note(route.paused?'Route notifications paused.':canNotify(route)?'Sample notifications resumed.':'Route notifications resumed. Notifications are off in Profile.');return;
    }
    if(name==='commute-notice'||name==='commute-disruption'||name==='commute-service'){
      if(name==='commute-notice'&&!canNotify(commutes.get(b.dataset.route)))return;
      if(name!=='commute-service'){
        const t=Board.trips.get(id), state=journeys.get(id)??newView(t);
        if(!state.alternative)Object.assign(state,{delay:8,step:1,layer:'step',x:0,y:0,zoom:1});
        journeys.set(id,state);
      }
      openJourney(id,'commuting');return;
    }
    if(!journeyId)return;
    if(name==='options'||name==='stops'||name==='layers'||name==='floor'||name==='delay'||name==='alerts'){showPanel(name);return;}
    if(name==='close-panel'){closePanel();return;}
    if(name==='save-journey'){Board.toggleSave(journeyId);overlay=null;syncJourney('[data-trip-saved]');return;}
    if(name==='locate'){fit();return;}
    if(name==='step'){selectStep(Number(index));return;}
    if(name==='fare'){closePanel();fare(journeyId);return;}
    if(name==='layer-step'||name==='layer-overview'){navState.layer=name.slice(6);Object.assign(navState,{x:0,y:0,zoom:1});closePanel();return;}
    if(name==='zoom-in'||name==='zoom-out'){
      navState.zoom=Math.max(.8,Math.min(1.6,Math.round((navState.zoom+(name==='zoom-in'?.2:-.2))*10)/10));syncJourney(`[data-trip-act="${name}"]:not(:disabled)`);if(document.activeElement===document.body)focus('.trip-panel [aria-label="Close"]');return;
    }
    if(name==='floor-under'||name==='floor-level'){navState.floor=name==='floor-under'?-1:0;closePanel();note(navState.floor===-1?'Underpass level.':'Platform level.');return;}
    if(name==='step-free'){navState.stepFree=!navState.stepFree;Object.assign(navState,{floor:-1,layer:'step',x:0,y:0,zoom:1});overlay=null;syncJourney('[data-trip-act="step-free"]');note(navState.stepFree?'Step-free route, 4 minutes.':'Short route, 3 minutes.');return;}
    if(name.startsWith('delay-')){applyDelay(Number(name.slice(6)));return;}
    if(name==='alternative'||name==='original'){
      navState.alternative=name==='alternative';syncJourney(`[data-trip-act=\"${navState.alternative?'original':'alternative'}\"]`);note(navState.alternative?`14:42 alternative selected. ${depart()-walkEnd()} minutes to board.`:'Original departure 14:22.');return;
    }
    if(name==='restore'){
      Object.assign(navState,newView(trip()),{stepFree:false});applyDelay(0);return;
    }
    if(name==='car'){navState.formed=car;syncJourney(`[data-car="${car}"]`);return;}
  }

  root.addEventListener('click',event=>{const b=event.target.closest('[data-trip-act]');if(b)action(b.dataset.tripAct,b);});
  root.addEventListener('input',event=>{
    const field=event.target;if(!editor)return;
    if(field.id==='trip-query'){
      const query=field.value.trim().toLocaleLowerCase();
      const all=[...new Set([...recentStops,...favorites,...Board.stations])];
      q('.trip-place-list').innerHTML=placeRows(all.filter(place=>place.toLocaleLowerCase().includes(query)));return;
    }
    if(field.name==='trip-outward-only'){editor.outwardOnly=field.checked;render();focus('[name=\"trip-outward-only\"]');return;}
    if(field.name==='start'||field.name==='returnStart')editor[field.name]=field.value;
    if(field.name==='width'||field.name==='returnWidth')editor[field.name]=Number(field.value);
    if(field.name==='trip-notify')editor.on=field.checked;
    if(field.name==='trip-day')editor.days=[...root.querySelectorAll('[name=\"trip-day\"]:checked')].map(box=>box.value);
    if(field.name==='trip-service'){
      const direction=editor.stage;
      const choices=[...root.querySelectorAll('[name="trip-service"]')];
      const eligible=new Set(choices.map(box=>box.value));
      editor.excluded[direction]=editor.excluded[direction].filter(id=>!eligible.has(id)).concat(choices.filter(box=>!box.checked).map(box=>box.value));
      editor.selected[direction]=choices.filter(box=>box.checked).map(box=>box.value);
      q('[data-trip-act="commute-next"]').disabled=!editor.selected[direction].length;
    }
    if(q('[data-trip-act=\"continue\"]'))q('[data-trip-act=\"continue\"]').disabled=!(validRoute()&&validWindow());
  });
  root.addEventListener('keydown',event=>{
    if(event.key==='Escape'){if(overlay){event.preventDefault();closePanel();}else if(editor){event.preventDefault();editorBack();}return;}
    if(event.target.matches('.trip-map-canvas')&&event.key.startsWith('Arrow')){
      event.preventDefault();const delta=12;
      if(event.key==='ArrowLeft')navState.x=Math.min(160,navState.x+delta);
      if(event.key==='ArrowRight')navState.x=Math.max(-160,navState.x-delta);
      if(event.key==='ArrowUp')navState.y=Math.min(100,navState.y+delta);
      if(event.key==='ArrowDown')navState.y=Math.max(-100,navState.y-delta);
      updateMap();return;
    }
    if(!journeyId||!event.target.closest('.trip-step-rail'))return;
    const count=journeySteps(trip()).length;
    const to={ArrowLeft:Math.max(0,navState.step-1),ArrowRight:Math.min(count-1,navState.step+1),Home:0,End:count-1}[event.key];
    if(to!==undefined){event.preventDefault();selectStep(to);}
  });
  root.addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary||overlay)return;
    const map=event.target.closest('.trip-map-canvas');
    if(map){const m=map.querySelector('svg').getScreenCTM();panning={id:event.pointerId,capture:map,x:event.clientX,y:event.clientY,ox:navState.x,oy:navState.y,m};map.setPointerCapture(event.pointerId);return;}
    if(event.target.closest('.trip-step-card')&&!event.target.closest('button'))swiping={id:event.pointerId,capture:event.target,x:event.clientX,y:event.clientY};
  });
  root.addEventListener('pointermove',event=>{
    if(panning?.id!==event.pointerId)return;
    navState.x=Math.max(-160,Math.min(160,panning.ox+(event.clientX-panning.x)/panning.m.a));
    navState.y=Math.max(-100,Math.min(100,panning.oy+(event.clientY-panning.y)/panning.m.d));updateMap();
  });
  function endPointer(event){
    if(panning?.id===event.pointerId)panning=null;
    if(swiping?.id!==event.pointerId)return;
    const dx=event.clientX-swiping.x,dy=event.clientY-swiping.y;swiping=null;
    if(event.type==='pointerup'&&Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.3)selectStep(navState.step+(dx<0?1:-1));
  }
  root.addEventListener('lostpointercapture',endPointer);
  window.addEventListener('pointerup',endPointer);
  window.addEventListener('pointercancel',endPointer);
  function cancelGesture() {
    const pan=panning, swipe=swiping;
    panning=null;swiping=null;
    if(pan?.capture.hasPointerCapture(pan.id))pan.capture.releasePointerCapture(pan.id);
    if(swipe?.capture.hasPointerCapture(swipe.id))swipe.capture.releasePointerCapture(swipe.id);
  }
  root.addEventListener('board:clear',()=>{
    section='single';journeyId=null;navState=null;editor=null;picker=null;overlay=null;removeCommute=null;sequence=0;panning=null;swiping=null;
    commutes.clear();journeys.clear();recentTrips.clear();favorites.clear();favorites.add('Bern').add('Biel/Bienne');recentStops=['Biel/Bienne','Bern',Board.sample.to,'Thun'];render();
  });
  return cancelGesture;
})();
