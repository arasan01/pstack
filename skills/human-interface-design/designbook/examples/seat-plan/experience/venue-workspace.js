window.createVenueWorkspace = (root, booking, navigation) => {
  const $=selector=>root.querySelector(selector);
  const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const money=booking.money, fullPrice=p=>p.ticketCents+p.feeCents;
  const focus=el=>el?.focus({preventScroll:true});
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const eventFirst=booking.events[0].performances[0].id;
  const hall=window.createVenueHall(booking.seats(eventFirst));
  const sections=new Map(booking.sections.map(s=>[s.id,s]));
  const available=seat=>seat.status==='available';
  const label=seat=>`Row ${seat.row}, Seat ${seat.number}`;
  const sightline=seat=>!seat.partial?'Clear sightline':seat.sectionId==='lower-balcony'&&seat.row==='D'&&Number(seat.number)===14?'Partial view · Aisle rail':'Partial view';
  const kinds={'regular':'Standard seating','wheelchair':'Wheelchair location (no physical seat)','companion':'Companion seat','swing-arm':'Swing-arm seat'};
  const statuses={unavailable:'Unavailable',selected:'Selected',ordered:'Rehearsal Order'};
  const flags=[['partial','Partial View'],['available','Available'],['companion','Companion Seat'],['companion access-partial','Companion Seat (partial view)'],['wheelchair','Wheelchair Location (no seat)'],['wheelchair access-partial','Wheelchair Location (no seat, partial view)'],['swing-arm','Swing-arm Seat'],['unavailable','Unavailable'],['selected','Selected'],['ordered',statuses.ordered]];
  const symbols={companion:'C',wheelchair:'♿','swing-arm':'A',unavailable:'–',selected:'✓'};
  const mark=markClass=>`<span class="venue-mark ${markClass}" aria-hidden="true">${symbols[markClass.split(' ')[0]]||''}</span>`;
  const selectionFeedback=message=>`<p class="venue-selection-feedback" ${message?'':'hidden'}>${escape(message)}</p>`;
  const legend=flags.map(([k,t])=>`<li>${mark(k)}${t}</li>`).join('');
  root.classList.add('venue-workspace');
  root.innerHTML=`
    <div class="venue-study">Seat selection rehearsal. No real seats are held or sold.</div>
    <header class="venue-header">
      <div class="venue-event"><h2 tabindex="-1" data-focus-key="venue-heading"></h2><p><b data-vd="date"></b><span data-vd="hall"></span> <button type="button" class="venue-link" data-v="venue-info" data-focus-key="venue-info">View Seat Maps</button></p><details class="venue-dates"><summary data-focus-key="dates">Additional Dates and Times</summary><div data-vd="dates"></div></details></div>
      <div class="venue-aux"><button type="button" class="venue-link" data-v="calendar" data-focus-key="venue-calendar">Browse Calendar ↗</button><form class="venue-promo"><label class="venue-assist" for="venue-promo-code">Promo code</label><input id="venue-promo-code" name="code" data-focus-key="venue-promo" placeholder="Enter Promo Code" autocomplete="off" required><button class="venue-primary" type="submit">Apply</button><div class="venue-promo-result"><output aria-live="polite" data-vd="promo"></output> <button type="button" class="venue-link" data-v="remove-offer" hidden>Remove offer</button></div></form></div>
    </header>

    <nav class="venue-toolbar" aria-label="Booking view">
      <h3 data-vd="location"></h3>
      <button type="button" data-v="mode" data-mode="map" data-focus-key="mode-map">3D Seat View <span class="venue-mode-icon" aria-hidden="true">◫</span></button>
      <button type="button" data-v="mode" data-mode="2d" data-focus-key="mode-2d">2D Seat View <span class="venue-mode-icon" aria-hidden="true">▦</span></button>
      <button type="button" data-v="mode" data-mode="best" data-focus-key="mode-best">Choose Best Available <span class="venue-mode-icon" aria-hidden="true">➜</span></button>
      <button type="button" data-v="mode" data-mode="accessible" data-focus-key="mode-accessible">Accessible Seats <span class="venue-mode-icon" aria-hidden="true">♿</span></button>
      <button type="button" data-v="filters" data-focus-key="filters" aria-expanded="false" aria-controls="venue-filters">Filters <span class="venue-mode-icon" aria-hidden="true">☷</span></button>
      <button type="button" data-v="summary" data-focus-key="venue-summary" aria-expanded="false" aria-controls="venue-summary">Seats Selected <span class="venue-count">0</span></button>
      <button type="button" data-v="order" data-focus-key="venue-order" class="venue-primary">ORDER NOW</button>
    </nav>
    <div class="venue-body">
      <section class="venue-map" data-vd="map" aria-label="Auditorium seat map">
        <div class="venue-map-viewport" data-vd="map-viewport">
          <canvas class="venue-scene" data-vd="map-canvas" data-focus-key="venue-map" aria-label="Auditorium map camera" aria-describedby="venue-map-help"></canvas>
          <p id="venue-map-help" class="venue-assist">Drag or use arrow keys to pan. Use plus or minus to zoom, or Home to reset. Use Seating Sections or Seat List for named targets.</p>
          <div class="venue-overlay-layer" data-vd="markers"></div>
          <div class="venue-map-chrome"><span data-vd="map-caption"></span><button data-v="overview" data-focus-key="overview" type="button">Change section ×</button></div>
          <p class="venue-empty-note" data-vd="map-empty" hidden></p>
        </div>
        <div class="venue-camera venue-map-controls" data-kind="map"></div>
      </section>
      <section data-vd="alternate" class="venue-alternate" hidden></section>
      <section id="venue-filters" class="venue-filters" hidden>
        <button type="button" class="venue-close" data-v="filters" aria-label="Close filters">×</button><h3>Filters</h3>
        <fieldset><legend>Price range (including fees)</legend><label>Minimum <output data-vd="min-price"></output><input type="range" data-vf="min" data-focus-key="price-min" step="100"></label><label>Maximum <output data-vd="max-price"></output><input type="range" data-vf="max" step="100"></label></fieldset>
        <fieldset data-vd="section-filter"><legend>Sections</legend><div data-vd="section-choices"></div></fieldset>
        <fieldset><legend>Seat type</legend><label><input type="checkbox" data-vf="openOnly"> Available seats only</label><label><input type="checkbox" data-vf="clearOnly"> Clear sightlines only</label><label>Accessibility <select data-vf="access"><option value="all">All seat types</option><option value="wheelchair">Wheelchair location and companions</option><option value="swing-arm">Swing-arm seats</option></select></label></fieldset>
        <div class="venue-filter-footer"><button type="button" data-v="reset-filters" class="venue-link">Reset filters</button><button type="button" data-v="filters" class="venue-primary">Done</button></div>
      </section>
      <section id="venue-summary" class="venue-summary" hidden aria-label="Selected seats for this performance"></section>
      <section class="venue-seat-card" data-vd="card" hidden aria-labelledby="venue-card-seat"></section>
    </div>
    <div class="venue-legend-row" data-vd="legend"><details class="venue-legend-details"><summary>Legend</summary><ul class="venue-legend">${legend}</ul></details><ul class="venue-legend venue-legend-displayed" aria-label="Seat map legend">${legend}</ul><details class="venue-seat-list" data-vd="seat-list"><summary data-focus-key="venue-list">Seating Sections</summary><div class="venue-seat-list-content"><label>Find in this list <input type="search" data-vd="seat-search" data-focus-key="seat-search" placeholder="Row, seat or section"></label><p role="status" data-vd="list-empty" hidden>No matches.</p><ul></ul></div></details></div>
    <dialog class="venue-view" aria-labelledby="venue-view-title">
      <header><h3 id="venue-view-title"></h3><button type="button" class="venue-close" data-v="close-view" aria-label="Close Virtual View">×</button></header>
      <div class="venue-view-stage"><canvas class="venue-scene" data-vd="view-canvas" aria-label="Interactive view from seat" aria-describedby="venue-view-help"></canvas><span class="venue-sightline" data-vd="sightline"></span><p id="venue-view-help" class="venue-assist">Drag or use arrows to look around. Shift-drag, Shift with arrows, or Pan mode moves the camera. Plus or minus zooms. Home resets and Escape returns to the map without selecting.</p>
      <div class="venue-camera" data-kind="view"></div><div class="venue-view-actions" data-vd="view-actions"></div></div>
    </dialog>`;

  const mapWorkspace=$('[data-vd="map"]'), map=$('[data-vd="map-viewport"]');
  const markers=$('[data-vd="markers"]'), alt=$('[data-vd="alternate"]');
  const card=$('[data-vd="card"]'), dialog=$('.venue-view'), mapCanvas=$('[data-vd="map-canvas"]'), viewCanvas=$('[data-vd="view-canvas"]');
  const summary=$('#venue-summary'), filters=$('#venue-filters'), list=$('[data-vd="seat-list"]');
  const thumb=document.createElement('canvas');thumb.setAttribute('aria-hidden','true');
  const drawMap=hall.renderer(mapCanvas), drawView=hall.renderer(viewCanvas), drawThumb=hall.renderer(thumb);
  const snapshots=new Map();
  const defaultCamera=()=>({x:0,y:0,zoom:1});
  const eyeDefault=()=>({x:0,y:0,yaw:0,pitch:0,zoom:1});
  const noFilters=()=>({min:null,max:null,clearOnly:false,openOnly:false,access:'all'});
  const snapshot=id=>{
    if(!snapshots.has(id))snapshots.set(id,{
      mode:'map',section:null,accessSection:'main-floor',cameras:new Map(),filter:noFilters(),selectedOpen:false,filtersOpen:false,listOpen:false,
      listQueries:new Map(),
      flatSection:null,best:{section:null,zone:null,quantity:0,priceCode:null},
      inspections:new Map(),focusByMode:new Map(),offerText:'',offerResult:''
    });
    return snapshots.get(id);
  };
  let performanceId=eventFirst, state=snapshot(performanceId), seatRows=[], identified=new Map(), frame=0;
  let pendingFocus=null;
  let eye=eyeDefault(), panView=false, markerKey='', activeMarkers=[], bestProposal=[];
  const sectionId=()=>state.mode==='accessible'?state.accessSection:state.section;
  const camera=()=>{
    const key=sectionId();
    if(!state.cameras.has(key))state.cameras.set(key,defaultCamera());
    return state.cameras.get(key);
  };
  const priceFits=p=>fullPrice(p)>=(state.filter.min??0)&&fullPrice(p)<=(state.filter.max??Infinity);
  const offeredPrices=seat=>{
    const matches=seat.prices.filter(priceFits);
    return booking.offer(performanceId)==='STUDENT'?[...matches].sort((a,b)=>Number(b.code==='student')-Number(a.code==='student')):matches;
  };
  const choosePrice=(seat,preferred)=>{const prices=offeredPrices(seat);return prices.find(p=>p.code===preferred)||prices[0]};
  const asFocus=key=>Array.from(root.querySelectorAll('[data-focus-key]')).find(e=>e.dataset.focusKey===key&&!e.closest('[hidden]')&&e.getClientRects().length);
  function focusWhenPainted(key){
    if(!key)return;
    pendingFocus=key;schedule();
  }
  const seatInspection=()=>state.inspections.get(state.mode);
  const currentInspect=()=>identified.get(seatInspection()?.id);
  const accessibleSeat=seat=>seat.kind!=='regular';
  function selectedMark(seat){
    if(seat.status!=='available')return seat.status;
    const special=seat.kind==='wheelchair'||seat.kind==='companion';
    return special?seat.kind+(seat.partial?' access-partial':''):seat.partial?'partial':seat.kind==='swing-arm'?'swing-arm':'available';
  }
  function passes(seat,mode=state.mode){
    const f=state.filter;
    if(mode==='accessible'&&!accessibleSeat(seat))return false;
    if(f.access==='wheelchair'&&seat.kind!=='wheelchair'&&seat.kind!=='companion')return false;
    if(f.access==='swing-arm'&&seat.kind!=='swing-arm')return false;
    if(f.clearOnly&&seat.partial)return false;
    if(booking.offer(performanceId)==='STUDENT'&&available(seat)&&!seat.prices.some(p=>p.code==='student'))return false;
    if(f.openOnly&&!available(seat)&&seat.status!=='selected')return false;
    if((f.min!==null||f.max!==null)&&!seat.prices.some(priceFits))return false;
    return true;
  }
  const seatName=seat=>`${label(seat)} · ${kinds[seat.kind]}${seat.partial?' · Partial view':''}${statuses[seat.status]?' · '+statuses[seat.status]:''}`;
  const filterActive=()=>Object.values(state.filter).some(x=>x!==null&&x!==false&&x!=='all');
  function countSeats(level,mode=state.mode){return seatRows.reduce((n,s)=>n+Number(s.sectionId===level&&available(s)&&passes(s,mode)),0)}
  function geometry(canvas){
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);
    if(!w||!h)return null;
    const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
    if(canvas.width!==pw)canvas.width=pw;if(canvas.height!==ph)canvas.height=ph;
    return [w,h];
  }
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(paint)};
  function paint(){
    frame=0;
    if(root.hidden)return;
    const mapSize=geometry(mapCanvas);
    const mapPoints=new Map();
    if(mapSize){
      const [w,h]=mapSize,level=sectionId(),c=hall.mapCamera(w,h,level,camera());
      drawMap(c,level);
      for(const entry of activeMarkers){
        let [u,v]=hall.project(entry.point,c);
        if(!level){
          const overviewOffset={
            'main-floor':[-.03,.07],'box-level':[-.22,-.13],'lower-balcony':[.32,.04],
            'upper-balcony':[-.20,-.03],gallery:[.47,-.10],terrace:[.07,-.14]
          };
          const [du,dv]=overviewOffset[entry.button.dataset.section];
          u+=du;v+=dv;
          if(w<560){u=clamp(u,-.66,.66);v=clamp(v,-.79,.78);}
        }
        const x=(u+1)*w/2,y=(1-v)*h/2;
        const visible=Math.abs(u)<.985&&Math.abs(v)<.972;
        entry.button.hidden=!visible;entry.button.style.left=`${x}px`;entry.button.style.top=`${y}px`;
        if(entry.seatId&&visible)mapPoints.set(entry.seatId,[x,y]);
      }
      markers.style.setProperty('--dot',`${clamp(w*.012*camera().zoom,7,15)}px`);
      markers.style.setProperty('--target',`${clamp(w*.016*camera().zoom,12,24)}px`);
      if(!card.hidden&&!card.classList.contains('venue-inline-card')){
        const point=mapPoints.get(seatInspection().id);
        const width=card.offsetWidth,height=card.offsetHeight;
        const [x,y]=point||[w/2,h/2];
        const left=x+width+10>w-45;
        const top=clamp(y-.55*height,4,Math.max(4,h-height-4));
        card.dataset.anchor=String(Boolean(point));card.dataset.side=left?'left':'right';
        card.style.left=`${clamp(x+(left?-width-10:10),5,w-width-4)+map.offsetLeft}px`;
        card.style.top=`${top+map.offsetTop}px`;card.style.setProperty('--arrow-offset',`${clamp(y-top-5,13,height-18)}px`);
      }
    }
    const inspected=currentInspect();
    if(inspected&&!card.hidden){const size=geometry(thumb);if(size)drawThumb(hall.seatCamera(...size,inspected,eyeDefault()));}
    if(inspected&&dialog.open){const size=geometry(viewCanvas);if(size)drawView(hall.seatCamera(...size,inspected,eye));}
    if(pendingFocus){const key=pendingFocus;pendingFocus=null;focus(asFocus(key)||asFocus('venue-map')||asFocus('venue-heading'));}
  }

  function drawHeader(){
    const info=booking.performance(performanceId), event=booking.eventFor(performanceId);
    $('.venue-event h2').textContent=event.title;
    $('[data-vd="date"]').textContent=`${info.dateLabel} ${info.time}`;
    $('[data-vd="hall"]').textContent=info.venue;
    $('[data-vd="dates"]').innerHTML=event.performances.map(p=>`<button type="button" class="venue-link" data-v="date" data-id="${escape(p.id)}" ${p.id===performanceId?'aria-current="date"':''}>${escape(`${p.dateLabel} ${p.time}`)}${p.availability==='sold-out'?' · Sold out':''}</button>`).join('');
    $('#venue-promo-code').value=state.offerText;
    $('[data-vd="promo"]').textContent=state.offerResult|| (booking.offer(performanceId)?`Offer applied: ${booking.offer(performanceId)}`:'');
    $('[data-v="remove-offer"]').hidden=!booking.offer(performanceId);
    $('[data-vd="location"]').textContent=state.mode==='map'||state.mode==='accessible'?sections.get(sectionId())?.name||'Choose a section':state.mode==='best'?'Choose Best Available':'2D Seat View';
    for(const b of root.querySelectorAll('[data-mode]')){
      b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));
      b.hidden=b.dataset.mode==='map'&&state.mode==='map';
    }
    const {count,totalCents}=booking.total(performanceId);
    $('.venue-count').textContent=count;
    const order=$('[data-v="order"]');order.disabled=!count;order.textContent=count?`ORDER NOW · ${money(totalCents)}`:'ORDER NOW';
    $('[data-v="filters"]').setAttribute('aria-expanded',String(state.filtersOpen));
    $('[data-v="summary"]').setAttribute('aria-expanded',String(state.selectedOpen));
  }
  function drawMapOrList(){
    const spatial=state.mode==='map'||state.mode==='accessible';
    mapWorkspace.hidden=!spatial;alt.hidden=spatial;$('[data-vd="legend"]').hidden=!spatial;
    if(!spatial){drawAlternate();return;}
    const level=sections.get(sectionId()), data=level?seatRows.filter(s=>s.sectionId===level.id&&passes(s)):[];
    $('[data-v="overview"]').hidden=!level;
    $('[data-vd="map-caption"]').textContent=level?`${level.name} · ${data.filter(available).length} available`:'Cedar Concert Hall · Choose a section';
    const blank=$('[data-vd="map-empty"]');blank.hidden=level?data.some(available):booking.performance(performanceId).availability!=='sold-out';
    blank.textContent=level?'No available seats match this section and filter.':'This performance is sold out. Open Additional Dates and Times to look for another performance.';
    const plan=level?data.map(s=>[s.id,selectedMark(s)]):booking.sections.map(s=>[s.id,countSeats(s.id)]);
    const key=JSON.stringify([Boolean(level),plan]);
    if(key!==markerKey){
      markerKey=key;markers.replaceChildren();activeMarkers=[];
      for(const [id,tone] of plan){
        const b=document.createElement('button');b.type='button';b.className=`venue-marker ${level?'venue-seat-marker':'venue-level-marker'}`;
        if(level){
          const seat=identified.get(id);b.dataset.v='seat';b.dataset.seat=id;b.dataset.origin='map';b.dataset.focusKey=`map-${id}`;
          b.setAttribute('aria-label',seatName(seat));b.innerHTML=mark(tone);
          const tip=document.createElement('span');
          tip.className='venue-seat-tip';
          tip.textContent=label(seat);
          b.append(tip);
          activeMarkers.push({button:b,point:hall.marker(seat),seatId:id});
        }else{
          b.dataset.v='section';b.dataset.section=id;b.dataset.focusKey=`section-${id}`;
          b.innerHTML=`<b>${escape(sections.get(id).name)}</b><span>${tone} available</span>`;
          activeMarkers.push({button:b,point:hall.sections[id]});
        }
        markers.append(b);
      }
    }
    for(const entry of activeMarkers)if(entry.seatId){
      const seat=identified.get(entry.seatId);
      entry.button.setAttribute('aria-pressed',String(seat.status==='selected'));
      entry.button.setAttribute('aria-expanded',String(currentInspect()?.id===seat.id));
    }
    list.querySelector('summary').textContent=level?'Seat List':'Seating Sections';
    const listKey=JSON.stringify([key,state.mode,performanceId,data.map(s=>choosePrice(s)?.code),state.filter.min,state.filter.max,booking.offer(performanceId)]);
    if(list.dataset.content!==listKey){
      list.dataset.content=listKey;
      const seatRow=s=>{
        const price=choosePrice(s), amount=price?money(fullPrice(price)):statuses[s.status]||'No eligible price';
        return `<li><button type="button" data-v="seat" data-origin="list" data-seat="${escape(s.id)}" data-focus-key="list-${escape(s.id)}" aria-pressed="${s.status==='selected'}">${mark(selectedMark(s))} ${escape(label(s))}<small>${escape(kinds[s.kind])}${s.partial?' · Partial view':''} · ${escape(amount)}</small></button></li>`;
      };
      list.querySelector('ul').innerHTML=level?data.map(seatRow).join('')||'<li>No seats match this filter.</li>':plan.map(([id,n])=>`<li><button type="button" data-v="section" data-section="${escape(id)}" data-focus-key="list-section-${escape(id)}">${escape(sections.get(id).name)}<small>${n} seats available</small></button></li>`).join('');
    }
    list.open=state.listOpen;
    $('[data-vd="seat-search"]').value=state.listQueries.get(sectionId())||'';
    searchSeatList();
  }
  function searchSeatList(){
    const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
    const query=normalize(state.listQueries.get(sectionId())||'');
    let matches=0;
    for(const row of list.querySelectorAll('li')){
      const seat=identified.get(row.querySelector('[data-seat]')?.dataset.seat);
      row.hidden=!normalize(row.textContent).includes(query)&&!(seat&&normalize(`${seat.row}${seat.number}`).includes(query));
      if(!row.hidden)matches++;
    }
    $('[data-vd="list-empty"]').hidden=matches!==0;
  }
  function buildFlat(){
    const level=state.flatSection??state.section??'main-floor';
    const chart=seatRows.filter(s=>s.sectionId===level);
    const shown=chart.filter(s=>passes(s,'2d'));
    const rows=new Map();
    for(const seat of shown){if(!rows.has(seat.row))rows.set(seat.row,[]);rows.get(seat.row).push(seat);}
    const pin=(s,prefix,style='')=>`<button type="button" ${style} data-v="seat" data-seat="${escape(s.id)}" data-focus-key="${prefix}-${escape(s.id)}" aria-label="${escape(seatName(s))}" aria-pressed="${s.status==='selected'}">${mark(selectedMark(s))}<span>${escape(s.number)}</span></button>`;
    const points=chart.map(s=>[s,hall.marker(s)]);
    const z=points.map(([,p])=>p[2]), min=Math.min(...z),max=Math.max(...z), flip=level==='terrace';
    const shownIds=new Set(shown.map(s=>s.id));
    const diagram=points.filter(([s])=>shownIds.has(s.id)).map(([s,[x,,z]])=>{
      const px=50+(flip?-1:1)*x*3.55, py=24+67*(flip?max-z:z-min)/Math.max(max-min,1);
      return pin(s,'plan',`style="left:${px}%;top:${py}%"`);
    }).join('');
    const names=[...rows].map(([row,seats])=>`<tr><th scope="row">Row ${escape(row)}</th><td><div class="venue-flat-pins">${seats.map(s=>pin(s,'flat')).join('')}</div></td></tr>`).join('');
    return `<h3 tabindex="-1" data-focus-key="flat-heading">2D Seat View</h3><p>See the relative positions of seats and aisles. Inspect a numbered seat for its price and sightline.</p>
      <nav class="venue-flat-levels" aria-label="2D seating sections">${booking.sections.map(section=>`<button type="button" data-v="flat-level" data-section="${escape(section.id)}" data-focus-key="flat-section-${escape(section.id)}" aria-pressed="${level===section.id}">${escape(section.name)} <small>${countSeats(section.id,'2d')}</small></button>`).join('')}</nav>
      <div class="venue-flat"><div class="venue-plan" aria-label="${escape(sections.get(level).name)} seating chart"><div class="venue-flat-stage">Stage</div>${diagram||'<p class="venue-flat-empty">No seats match the current filter.</p>'}</div>
      <details class="venue-flat-seat-list" ${state.flatListOpen?'open':''}><summary>Seat List · ${escape(sections.get(level).name)}</summary>${names?`<table class="venue-rows"><tbody>${names}</tbody></table>`:'<p>No seats match the current filter.</p>'}</details></div>`;
  }
  function adjacentBlock(candidates,quantity){
    if(!quantity)return [];
    const byId=new Map(candidates.map(s=>[s.id,s]));
    const ordered=[...candidates].sort((a,b)=>Number(a.partial)-Number(b.partial)||a.row.localeCompare(b.row)||Math.abs(a.position.x-.5)-Math.abs(b.position.x-.5));
    const from=(seat,chain)=>{
      if(chain.length===quantity)return chain;
      for(const id of seat.adjacent){
        const next=byId.get(id);
        if(!next||next.row!==seat.row||chain.includes(next))continue;
        const block=from(next,[...chain,next]);if(block)return block;
      }
      return null;
    };
    for(const seat of ordered){const chain=from(seat,[seat]);if(chain)return chain;}
    return [];
  }
  function buildBest(){
    const proposal=state.best;
    if(!proposal.section)proposal.section=state.section||'lower-balcony';
    const options=seatRows.filter(s=>s.sectionId===proposal.section&&available(s)&&passes(s,'best'));
    const zones=[...new Set(options.map(s=>s.zone))].sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true}));
    if(!zones.includes(proposal.zone))proposal.zone=zones[0]||null;
    const zoned=options.filter(s=>s.zone===proposal.zone);
    const types=new Map();for(const s of zoned)for(const p of offeredPrices(s)){if(!types.has(p.code)||fullPrice(p)<fullPrice(types.get(p.code)))types.set(p.code,p);}
    if(!types.has(proposal.priceCode))proposal.priceCode=types.keys().next().value||null;
    const candidates=zoned.filter(s=>offeredPrices(s).some(p=>p.code===proposal.priceCode));
    bestProposal=adjacentBlock(candidates,proposal.quantity);
    const option=(value,text,on)=>`<option value="${escape(value)}" ${on?'selected':''}>${escape(text)}</option>`;
    const controls=`<div class="venue-zone-controls"><label>Section<select data-best="section" data-focus-key="best-section">${booking.sections.map(s=>option(s.id,`${s.name} · ${countSeats(s.id,'best')} available`,s.id===proposal.section)).join('')}</select></label><label>Zone<select data-best="zone" data-focus-key="best-zone">${zones.map(z=>option(z,`${z} · ${options.filter(s=>s.zone===z).length} available`,z===proposal.zone)).join('')||option('','No zones available',true)}</select></label><label>Quantity<select data-best="quantity" data-focus-key="best-quantity">${Array.from({length:7},(_,i)=>option(i,i,i===proposal.quantity)).join('')}</select></label></div>`;
    const total=bestProposal.reduce((n,s)=>n+fullPrice(choosePrice(s,proposal.priceCode)),0);
    return `<h3 tabindex="-1" data-focus-key="best-heading">Choose Best Available</h3><p>Choose a section, zone and quantity. Adjacent seats are proposed before they are added.</p>${controls}
      <label>Ticket type <select data-best="priceCode" data-focus-key="best-ticket-type">${[...types.values()].map(p=>option(p.code,`${p.label} · from ${money(fullPrice(p))} (${money(p.feeCents)} fee)`,p.code===proposal.priceCode)).join('')||option('','No eligible ticket types',true)}</select></label>
      <div class="venue-proposal"><strong aria-live="polite">${!proposal.quantity?'No seats proposed':!bestProposal.length?'No adjacent group for this quantity':`${bestProposal.length} proposed · ${money(total)}`}</strong>
        ${bestProposal.length?`<ul>${bestProposal.map(s=>{const p=choosePrice(s,proposal.priceCode);return `<li>${escape(label(s))} · ${escape(kinds[s.kind])}${s.partial?' · Partial view':''} · ${escape(money(fullPrice(p)))} <button type="button" class="venue-link" data-v="seat" data-seat="${escape(s.id)}" data-origin="best" data-focus-key="best-${escape(s.id)}">Inspect</button></li>`}).join('')}</ul>`:'<p>Try another zone or quantity to review seats together.</p>'}
        <button type="button" data-v="add-proposal" data-focus-key="best-add" class="venue-primary" ${bestProposal.length?'':'disabled'}>Select proposed seats</button>
        ${selectionFeedback(proposal.error)}
      </div>`;
  }
  function drawAlternate(){
    const html=state.mode==='2d'?buildFlat():buildBest();
    if(alt.dataset.content===html)return;
    alt.dataset.content=html;
    alt.innerHTML=html;
  }
  function drawFilters(){
    const values=seatRows.flatMap(s=>s.prices.map(fullPrice));
    const min=Math.min(4900,...values),max=Math.max(39900,...values);
    const f=state.filter;
    for(const key of ['min','max']){
      const input=$(`[data-vf="${key}"]`);input.min=min;input.max=max;
      input.value=f[key]??(key==='min'?min:max);
      $(`[data-vd="${key}-price"]`).textContent=money(Number(input.value));
    }
    for(const key of ['clearOnly','openOnly'])$(`[data-vf="${key}"]`).checked=f[key];
    $('[data-vf="access"]').value=f.access;
    filters.hidden=!state.filtersOpen;
    $('[data-v="filters"]').classList.toggle('filtered',filterActive());
    const field=$('[data-vd="section-filter"]');
    field.hidden=state.mode==='best'||state.mode==='2d';
    const choices=$('[data-vd="section-choices"]');
    if(!choices.children.length)choices.innerHTML=`<label><input type="radio" name="venue-section" value=""> All Sections</label>${booking.sections.map(s=>`<label><input type="radio" name="venue-section" value="${escape(s.id)}"> ${escape(s.name)}</label>`).join('')}`;
    for(const radio of choices.querySelectorAll('input'))radio.checked=(radio.value||null)===sectionId();
  }
  function drawSummary(){
    summary.hidden=!state.selectedOpen;
    if(summary.hidden)return;
    const lines=booking.lines(performanceId), total=booking.total(performanceId);
    summary.innerHTML=`<button type="button" class="venue-close" data-v="summary" data-focus-key="close-summary" aria-label="Close selected seats">×</button><h3>Seats Selected</h3>${lines.length?`<ul>${lines.map(l=>`<li><span>${escape(sections.get(l.seat.sectionId).name)} · ${escape(l.price.label)}<small>${escape(label(l.seat))} · ${escape(money(l.price.feeCents))} fee included</small></span><b>${escape(money(fullPrice(l.price)))}</b><button type="button" class="venue-link" data-v="remove" data-seat="${escape(l.seatId)}" data-focus-key="remove-${escape(l.seatId)}" aria-label="Remove ${escape(label(l.seat))}">Remove</button></li>`).join('')}</ul>`:'<p>No seats selected for this performance.</p>'}<div class="venue-summary-total"><b>Total Price:</b><strong>${escape(money(total.totalCents))}</strong></div><button type="button" data-v="order" data-focus-key="order-summary" class="venue-primary" ${lines.length?'':'disabled'}>ORDER NOW</button>`;
  }
  function focusSelectionSummary(){
    const control=asFocus(state.selectedOpen?'close-summary':'venue-summary');
    focus(control);
    if(state.selectedOpen)summary.scrollIntoView({block:'nearest',inline:'nearest'});
    control?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function priceControl(seat){
    const line=booking.lines(performanceId).find(l=>l.seatId===seat.id);
    const price=line?.price||choosePrice(seat,seatInspection().price);
    const eligible=offeredPrices(seat);
    const menu=eligible.length>1&&available(seat)?`<label>Ticket type <select data-vd="ticket-type" data-focus-key="inspect-ticket-type">${eligible.map(p=>`<option value="${escape(p.code)}" ${p.code===price?.code?'selected':''}>${escape(p.label)}</option>`).join('')}</select></label>`:'';
    const breakdown=price?`<span class="venue-card-price">${escape(price.label)} · <strong>${escape(money(fullPrice(price)))}</strong> (${escape(money(price.ticketCents))} + ${escape(money(price.feeCents))} fee)</span>`:'';
    return {menu,breakdown,selectable:available(seat)&&Boolean(price),button:statuses[seat.status]||(!price?'Not available':'SELECT SEAT')};
  }
  function drawInspection(){
    const seat=currentInspect();
    if(!seat||dialog.open){card.hidden=true;return;}
    card.hidden=false;
    const spatial=state.mode==='map'||state.mode==='accessible';
    card.classList.toggle('venue-inline-card',!spatial);
    if(!spatial){card.style.left='';card.style.top='';}
    const {menu,breakdown,selectable,button}=priceControl(seat);
    let notice=sightline(seat);
    if(seat.kind==='wheelchair')notice=`Wheelchair location; no physical chair. ${notice}`;
    if(seat.kind==='companion')notice=`Companion seat. ${notice}`;
    card.innerHTML=`<button type="button" class="venue-close" data-v="close-card" data-focus-key="close-seat-card" aria-label="Close seat preview">×</button><button type="button" class="venue-thumbnail" data-v="virtual" data-focus-key="virtual" aria-label="Virtual View"><span>Virtual View ⌕</span></button><h3 id="venue-card-seat">${escape(sections.get(seat.sectionId).name)}</h3><p>${escape(label(seat))} · Zone ${escape(seat.zone)}</p><p class="venue-card-notice">${escape(notice)}</p>${menu}${breakdown}<button type="button" data-v="select" data-focus-key="select-seat" class="venue-primary" ${selectable?'':'disabled'}>${escape(button)}</button>${selectionFeedback(seatInspection().error)}`;
    $('.venue-thumbnail').prepend(thumb);
  }
  function drawViewActions(){
    const seat=currentInspect(), {menu,breakdown,selectable,button}=priceControl(seat);
    $('#venue-view-title').textContent=`${sections.get(seat.sectionId).name} ${label(seat)}`;
    $('[data-vd="sightline"]').textContent=`${sightline(seat)}${seat.kind==='wheelchair'?' · Wheelchair location':''}`;
    $('[data-vd="view-actions"]').innerHTML=`${menu}${breakdown}<button type="button" data-v="select" data-focus-key="view-select-seat" class="venue-primary" ${selectable?'':'disabled'}>${escape(button)}</button>${selectionFeedback(seatInspection().error)}`;
  }
  function update(){
    const before=root.contains(document.activeElement)?document.activeElement:null;
    const key=before?.dataset.focusKey;
    seatRows=booking.seats(performanceId);
    identified=new Map(seatRows.map(s=>[s.id,s]));
    const inspected=currentInspect();
    if(inspected&&!passes(inspected)&&!dialog.open)state.inspections.delete(state.mode);
    drawHeader();drawMapOrList();drawFilters();drawSummary();drawInspection();
    if(dialog.open)drawViewActions();
    if(key&&!before.isConnected)focus(asFocus(key));
    schedule();
  }
  function activate(options={}){
    if(options.performanceId){performanceId=options.performanceId;state=snapshot(performanceId);}
    if(options.mode)state.mode=options.mode;
    update();
  }
  function inspect(id,origin){
    const seat=identified.get(id);
    state.inspections.set(state.mode,{id,origin,price:state.mode==='best'?state.best.priceCode:null});
    if(state.mode==='best')state.best.error='';
    state.selectedOpen=false;state.filtersOpen=false;
    state.listOpen=list.open;
    if(origin.startsWith('list-'))state.listOpen=false;
    update();focus(asFocus('virtual'));
    if(state.mode==='2d'||state.mode==='best')card.scrollIntoView({block:'nearest'});
    navigation.announce(`${label(seat)}. Preview only; no seat added.`);
  }
  function closeInspect(restore=true){
    const opened=seatInspection();
    if(!opened)return;
    if(dialog.open)dialog.close();
    const {origin}=opened;
    state.inspections.delete(state.mode);
    if(origin?.startsWith('list-'))state.listOpen=true;
    update();
    if(restore){
      const target=asFocus(origin)||asFocus('venue-map')||asFocus('venue-heading');
      focus(target);
      if(state.mode==='2d'||state.mode==='best')target?.scrollIntoView({block:'nearest'});
    }
  }
  function openView(){
    eye=eyeDefault();panView=false;
    dialog.classList.remove('expanded');
    for(const key of ['expand-view','pan-view'])viewControls.get(key).setAttribute('aria-pressed','false');
    card.hidden=true;drawViewActions();dialog.showModal();focus(viewCanvas);schedule();
  }
  function modeChange(mode){
    if(mode===state.mode)return;
    state.mode=mode;
    state.filtersOpen=false;state.selectedOpen=false;
    update();
    const key=state.focusByMode.get(mode);
    if(asFocus(key))focus(asFocus(key));
    else if(key?.startsWith('map-')||key?.startsWith('section-'))focusWhenPainted(key);
    else focus(mode==='map'||mode==='accessible'?mapCanvas:alt.querySelector('h3'));
  }
  function openSection(section){
    if(seatInspection())closeInspect(false);
    if(state.mode==='accessible')state.accessSection=section;
    else state.section=section;
    state.listOpen=false;
    update();focus(asFocus('venue-map'));
  }
  function showSelectionFailure(button,message){
    const feedback=button.parentElement.querySelector('.venue-selection-feedback');
    feedback.textContent=message;
    feedback.hidden=false;
    focus(button);
    schedule();
  }
  function select(button){
    const seat=currentInspect(),inspection=seatInspection(),price=choosePrice(seat,inspection.price);
    const result=booking.addSeat(performanceId,seat.id,price.code);
    navigation.announce(result.message);
    if(!result.ok){inspection.error=result.message;showSelectionFailure(button,result.message);return;}
    state.selectedOpen=true;
    closeInspect(false);focusSelectionSummary();
  }
  function selectProposed(button){
    const group=bestProposal.map(seat=>({seatId:seat.id,priceCode:choosePrice(seat,state.best.priceCode).code}));
    const result=booking.addSeats(performanceId,group);
    navigation.announce(result.message);
    if(!result.ok){
      state.best.error=result.message;
      delete alt.dataset.content;
      showSelectionFailure(button,result.message);
      return;
    }
    state.best.error='';
    state.best.quantity=0;state.selectedOpen=true;update();focusSelectionSummary();
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-v]');if(!b)return;
    const {v,seat,mode,section,id}=b.dataset;
    switch(v){
    case 'mode':modeChange(mode);break;
    case 'overview':{const previous=sectionId();openSection(null);focusWhenPainted(`section-${previous}`);break;}
    case 'section':openSection(section);break;
    case 'flat-level':state.inspections.delete(state.mode);state.flatSection=section;update();focus(asFocus(`flat-section-${section}`));break;
    case 'seat':inspect(seat,b.dataset.focusKey);break;
    case 'virtual':openView();break;
    case 'close-card':case 'close-view':closeInspect();break;
    case 'select':select(b);break;
    case 'add-proposal':selectProposed(b);break;
    case 'order':navigation.open('order');break;
    case 'summary':state.selectedOpen=!state.selectedOpen;state.filtersOpen=false;update();focusSelectionSummary();break;
    case 'filters':state.filtersOpen=!state.filtersOpen;state.selectedOpen=false;update();focus(asFocus(state.filtersOpen?'price-min':'filters'));break;
    case 'reset-filters':state.filter=noFilters();update();break;
    case 'remove':{const r=booking.removeSeat(performanceId,seat);update();focus(asFocus('close-summary'));navigation.announce(r.message);break;}
    case 'remove-offer':{const r=booking.applyOffer(performanceId,'');state.offerText='';state.offerResult=r.message;update();focus($('#venue-promo-code'));navigation.announce(r.message);break;}
    case 'calendar':navigation.open('performance',{panel:'calendar'});break;
    case 'venue-info':navigation.open('performance',{panel:'venues',eventId:booking.eventFor(performanceId).id});break;
    case 'date':$('.venue-dates').open=false;focus(asFocus('dates'));navigation.open('venue',{performanceId:id});break;
    }
  });
  root.addEventListener('input',e=>{
    const el=e.target;
    if(el.dataset.vd==='seat-search'){state.listQueries.set(sectionId(),el.value);searchSeatList();return;}
    if(el.name==='code'){state.offerText=el.value;return;}
    const key=el.dataset.vf;
    if(!key||el.type!=='range')return;
    state.filter[key]=key==='min'?Math.min(Number(el.value),state.filter.max??Infinity):Math.max(Number(el.value),state.filter.min??0);
    update();
  });
  root.addEventListener('change',e=>{
    const el=e.target, key=el.dataset.vf;
    if(el.name==='venue-section'){
      state.inspections.delete(state.mode);
      if(state.mode==='accessible')state.accessSection=el.value||null;
      else state.section=el.value||null;
      update();
    }
    if(key&&el.type!=='range'){state.filter[key]=el.type==='checkbox'?el.checked:el.value;update();}
    if(el.dataset.best){
      const k=el.dataset.best;state.best[k]=k==='quantity'?Number(el.value):el.value;
      state.best.error='';
      if(k==='section'){state.best.zone=null;state.best.quantity=0;}
      if(k==='zone')state.best.quantity=0;
      update();
    }
    if(el.dataset.vd==='ticket-type'){
      const inspection=seatInspection();
      inspection.price=el.value;
      inspection.error='';
      if(dialog.open){drawViewActions();focus(dialog.querySelector('[data-vd="ticket-type"]'));}else update();
    }
  });
  root.addEventListener('toggle',e=>{
    if(e.target===list){state.listOpen=list.open;return;}
    if(e.target.classList.contains('venue-flat-seat-list'))state.flatListOpen=e.target.open;
  },true);
  root.addEventListener('focusin',e=>{
    const key=e.target.dataset.focusKey;
    if(key&&(e.target.closest('.venue-body,.venue-legend-row')||e.target===mapCanvas))state.focusByMode.set(state.mode,key);
  });
  $('.venue-promo').addEventListener('submit',e=>{
    e.preventDefault();
    const code=$('#venue-promo-code').value.trim();
    const r=booking.applyOffer(performanceId,code);
    state.offerResult=r.message;update();navigation.announce(r.message);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeInspect()});
  root.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||dialog.open)return;
    if(state.filtersOpen){state.filtersOpen=false;update();focus(asFocus('filters'));}
    else if(state.selectedOpen){state.selectedOpen=false;update();focusSelectionSummary();}
    else closeInspect();
  });

  function cameraInput(canvas,kind){
    const spatial=kind==='map', pointers=new Map(), directions={up:[0,30],down:[0,-30],left:[30,0],right:[-30,0]};
    const get=()=>spatial?camera():eye;
    const zoom=factor=>{const c=get();c.zoom=clamp(c.zoom*factor,.72,3.25);schedule();};
    const move=(dx,dy,pan)=>{
      const c=get();
      if(spatial){c.x=clamp(c.x+dx,-map.clientWidth*.7,map.clientWidth*.7);c.y=clamp(c.y+dy,-map.clientHeight*.85,map.clientHeight*.85);}
      else if(pan||panView){c.x=clamp(c.x-dx*.012,-3,3);c.y=clamp(c.y+dy*.012,-1.5,1.5);}
      else {c.yaw=clamp(c.yaw-dx*.004,-1.22,1.22);c.pitch=clamp(c.pitch+dy*.004,-.7,.85);}
      schedule();
    };
    const commands={
      reset:()=>{Object.assign(get(),spatial?defaultCamera():eyeDefault());schedule();},
      in:()=>zoom(1.18),
      out:()=>zoom(1/1.18),
    };
    for(const [key,[dx,dy]] of Object.entries(directions))commands[key]=event=>move(dx,dy,event.type==='keydown'&&event.shiftKey);
    const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right','+':'in','=':'in','-':'out',Home:'reset'};
    const view=HID.spatial.createInspectionView(canvas,{commands,keys,onResize:schedule});
    const controls=[
      {className:'venue-directions',label:'Camera directions',items:[
        {command:'up',text:'▴',label:'Move up',data:{camera:'up'}},
        {command:'left',text:'◂',label:'Move left',data:{camera:'left'}},
        {command:'right',text:'▸',label:'Move right',data:{camera:'right'}},
        {command:'down',text:'▾',label:'Move down',data:{camera:'down'}},
      ]},
      {command:'in',text:'＋',label:'Zoom in',data:{camera:'in'}},
      {command:'out',text:'−',label:'Zoom out',data:{camera:'out'}},
      {command:'reset',text:'↺',label:'Reset camera',data:{camera:'reset'}},
    ];
    if(!spatial){
      commands['expand-view']=event=>{event.currentTarget.setAttribute('aria-pressed',String(dialog.classList.toggle('expanded')));schedule();};
      commands['pan-view']=event=>{panView=!panView;event.currentTarget.setAttribute('aria-pressed',String(panView));};
      controls.unshift(
        {command:'expand-view',text:'⛶',label:'Expand Virtual View',data:{v:'expand-view'}},
        {command:'pan-view',text:'✥',label:'Pan viewpoint',data:{v:'pan-view'}},
      );
    }
    const buttons=view.mountControls($(`[data-kind="${kind}"]`),controls,spatial?'Map controls':'Viewpoint controls');
    if(!spatial)for(const key of ['expand-view','pan-view'])buttons.get(key).setAttribute('aria-pressed','false');
    canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-100,100)*.002));},{passive:false});
    canvas.addEventListener('pointerdown',e=>{if(e.button===0){canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);}});
    canvas.addEventListener('pointermove',e=>{
      const from=pointers.get(e.pointerId);if(!from)return;
      const next=[e.clientX,e.clientY], dx=next[0]-from[0],dy=next[1]-from[1];pointers.set(e.pointerId,next);
      if(pointers.size===1)move(dx,dy,e.shiftKey);
      else if(pointers.size===2){
        for(const [id,p] of pointers)if(id!==e.pointerId){
          const distance=Math.hypot(from[0]-p[0],from[1]-p[1]);
          if(distance>4)zoom(Math.hypot(next[0]-p[0],next[1]-p[1])/distance);
          move(dx*.5,dy*.5,true);
        }
      }
    });
    for(const key of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(key,e=>pointers.delete(e.pointerId));
    return buttons;
  }
  cameraInput(mapCanvas,'map');
  const viewControls=cameraInput(viewCanvas,'view');
  return {activate,update};
};
