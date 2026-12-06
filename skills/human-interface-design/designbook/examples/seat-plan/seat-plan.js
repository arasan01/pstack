(() => {
  const $ = selector => document.querySelector(selector);
  const svg = (tag, attrs) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
  };
  const scroller = $('.seat-scroll');
  const viewer = $('#viewer');
  const canvas = $('#scene');
  const select = $('#select');
  const hold = $('#hold');
  const release = $('#release');
  const result = $('#result');
  const selection = $('.selection');
  const each = $('.each');
  const sections = [...document.querySelectorAll('[data-section]')];
  const sectionNames = sections.map(button => button.getAttribute('aria-label'));
  const filters = [...document.querySelectorAll('.filters button')];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const {banks, sectionOffsets, stage, rails, stageBearing, theatre} = auditorium;
  const mapHeight = 380;
  const coordinates = new Map();
  const views = new Map();
  const scrollPositions = [];
  const gbp = price => `£${price}`;
  const matches = seat => price === 'all' || seat.price === Number(price);
  const adjacent = (a,b) => Boolean(a && b && a.bank === b.bank && a.i === b.i && Math.abs(a.index-b.index) === 1);
  let section = 1;
  let price = 'all';
  let chosen = [];
  let held = false;
  let inspection, drag, drawScene, frame = 0;
  let active = !embedded;
  let visible = !embedded;

  function makePlan(rows, bank) {
    const width = bank === 1 ? 368 : 296;
    const project = (x,z) => [width/2+53*(x-sectionOffsets[bank]),83+31*z];
    const plan = document.createElement('div');
    plan.className = 'plan';
    plan.dataset.bank = bank;
    plan.style.setProperty('--min-plan', `${width}px`);
    plan.style.setProperty('--hit', `${100*(.78*53)/width}%`);
    const art = svg('svg', {class:'map-art', viewBox:`0 0 ${width} ${mapHeight}`, preserveAspectRatio:'none', 'aria-hidden':'true'});
    const [, stageY] = project(0,stage.front);
    const [, stageBack] = project(0,stage.back);
    const [stageLeft] = project(-stage.width/2,stage.front);
    const [stageRight] = project(stage.width/2,stage.front);
    art.append(svg('path', {class:'stalls-edge', d:`M8 48Q${width/2} 32 ${width-8} 48V352Q${width/2} 375 8 352Z`}),
      svg('path', {class:'apron', fill:'url(#planks)', d:`M${stageLeft} ${stageBack}H${stageRight}V${stageY}H${stageLeft}Z`}));
    const seats = rows.flat();
    const rowLabels = rows.map(row => {
      const {row:letter, z} = row[Math.floor(row.length/2)];
      const [,y] = project(0,z);
      const lineY = y+16;
      art.append(svg('path', {class:'tread', d:`M9 ${lineY-6}Q${width/2} ${lineY+6} ${width-9} ${lineY-6}`}));
      const label = document.createElement('span');
      label.className = 'row-label';
      label.dataset.row = letter;
      const index = document.createElement('span');
      index.className = 'row-index';
      index.style.top = `calc(var(--map-top,0px) + ${y}px)`;
      label.textContent = letter;
      index.setAttribute('aria-hidden','true');
      index.append(label);
      return label;
    });
    plan.append(art,...rowLabels.map(label => label.parentNode));
    let railLabel;
    for (const [[x,,z],[xx,,zz]] of rails) {
      const [ax,ay] = project(x,z);
      const [bx,by] = project(xx,zz);
      if (Math.max(ax,bx) < 0 || Math.min(ax,bx) > width) continue;
      art.append(svg('path', {class:'rail', d:`M${ax} ${ay}L${bx} ${by}`}));
      if (!railLabel && z === zz) {
        railLabel = document.createElement('span');
        railLabel.className = 'rail-label';
        railLabel.textContent = 'Rail';
        railLabel.style.left = `${50*(ax+bx)/width}%`;
        railLabel.style.top = `calc(var(--map-top,0px) + ${ay-3}px)`;
        plan.append(railLabel);
      }
    }
    const lines = svg('g', {});
    art.append(lines);
    const chairMarkup = `<rect class="cushion" x="-17.5" y="-16" width="35" height="31" rx="5"/>
      <path class="back" d="M-21 11Q0 16 21 11v5q0 3-3 4q-18 5-36 0q-3-1-3-4Z"/>
      <rect class="arm" x="-22" y="-9" width="4" height="21" rx="2"/>
      <rect class="arm" x="18" y="-9" width="4" height="21" rx="2"/>`;
    for (const seat of seats) {
      const [x,y] = project(seat.x,seat.z);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'seat';
      button.value = seat.id;
      button.dataset.price = seat.price;
      button.style.left = `${100*x/width}%`;
      button.style.top = `calc(var(--map-top,0px) + ${y}px)`;
      button.style.setProperty('--angle', `${-.7*seat.angle*180/Math.PI}deg`);
      const icon = svg('svg', {class:'chair', viewBox:'-24 -17 48 40', 'aria-hidden':'true', focusable:'false'});
      icon.innerHTML = chairMarkup;
      const number = svg('text', {class:'chair-number', y:5});
      number.textContent = seat.index+1;
      const mark = svg('text', {class:'selection-mark', x:11, y:-7});
      icon.append(number,mark);
      button.append(icon);
      button.addEventListener('click', () => openSeat(seat));
      button.addEventListener('focus', () => {
        cursors[bank] = seat;
        updateTabStop();
      });
      plan.append(button);
      coordinates.set(seat,{x,y,button,mark});
    }
    scroller.append(plan);
    return {plan, lines, seats, rowLabels};
  }

  const maps = banks.map(makePlan);
  const cursors = banks.map(rows => rows[1].find(seat => !seat.occupied));
  cursors[1] = banks[1][1][1];
  const connections = new Map();
  const tickets = Array.from({length:2}, (_, index) => {
    const ticket = document.createElement('span');
    ticket.className = 'ticket';
    ticket.innerHTML = '<b></b><span></span><button type="button">×</button>';
    ticket.lastElementChild.addEventListener('click', () => {
      const seat = chosen[index];
      toggleDraft(seat);
      if (!focusSeat(seat)) focusFilter();
    });
    selection.insertBefore(ticket, each);
    return ticket;
  });

  function updateTabStop() {
    for (const seat of maps[section].seats) {
      coordinates.get(seat).button.tabIndex = seat === cursors[section] ? 0 : -1;
    }
  }

  function focusSeat(seat, scroll = true) {
    if (!seat || seat.bank !== section) return false;
    const {button} = coordinates.get(seat);
    button.focus({preventScroll:true});
    if (scroll) button.scrollIntoView({block:'nearest',inline:'nearest'});
    return true;
  }

  function focusFilter() {
    filters.find(button => button.dataset.price === price).focus();
  }

  function toggleDraft(seat) {
    if (held || seat.occupied) return;
    if (chosen.includes(seat)) chosen = chosen.filter(item => item !== seat);
    else if (chosen.length < 2 && matches(seat)) {
      chosen = [...chosen, seat].sort((a,b) => a.i-b.i || a.bank-b.bank || a.index-b.index);
    }
    render();
  }

  function stopMotion() {
    for (const path of connections.values()) {
      for (const animation of path.getAnimations()) animation.cancel();
    }
  }

  function renderConnections(a,b,ready,neighbors,blocker) {
    const keep = new Set();
    function draw(from,to,kind) {
      const key = from.index < to.index ? `${from.id}/${to.id}` : `${to.id}/${from.id}`;
      const before = connections.get(key);
      keep.add(key);
      const start = coordinates.get(from);
      const end = coordinates.get(to);
      const direction = Math.sign(end.x-start.x);
      const cutoff = kind === 'error' ? 18*direction : 0;
      const segment = shift => `M${start.x} ${start.y+13+shift}L${end.x-cutoff} ${end.y+13+shift}`;
      const path = before ?? svg('path', {class:'pair-line'});
      path.dataset.kind = kind;
      path.setAttribute('d',segment(0)+(kind === 'held' ? segment(3) : ''));
      if (before) return;
      maps[from.bank].lines.append(path);
      connections.set(key,path);
      if (active && visible && from.bank === section && !reduceMotion.matches && kind !== 'error') {
        path.style.transformBox = 'fill-box';
        path.style.transformOrigin = direction > 0 ? 'left center' : 'right center';
        path.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:140,easing:'ease-out'});
      }
    }
    if (ready) draw(a,b,held ? 'held' : 'ready');
    else if (blocker) {
      draw(a,blocker,'error');
      draw(b,blocker,'error');
    } else for (const neighbor of neighbors) draw(a,neighbor,'candidate');
    for (const [key,path] of connections) {
      if (keep.has(key)) continue;
      path.remove();
      connections.delete(key);
    }
  }

  function render() {
    const [a,b] = chosen;
    const ready = adjacent(a,b);
    const sameBank = b && a.bank === b.bank;
    const sameRow = b && a.i === b.i;
    const row = a && banks[a.bank][a.i];
    const blocker = sameBank && sameRow && !ready
      ? row.find(seat => seat.occupied && seat.index > a.index && seat.index < b.index)
      : undefined;
    const neighbors = a && !b ? row.filter(seat => !seat.occupied && matches(seat) && adjacent(a,seat)) : [];
    for (const [index,map] of maps.entries()) {
      map.plan.hidden = index !== section;
      for (const label of map.rowLabels) {
        label.toggleAttribute('data-current', chosen.some(seat => seat.bank === index && seat.row === label.dataset.row));
      }
      for (const seat of map.seats) {
        const {button,mark} = coordinates.get(seat);
        const picked = chosen.includes(seat);
        const neighbor = neighbors.includes(seat);
        const state = seat.occupied ? 'occupied' : picked ? held ? 'held' : 'selected' : 'available';
        button.dataset.state = state;
        const muted = !matches(seat) && !picked && !seat.occupied;
        button.toggleAttribute('data-muted',muted);
        button.toggleAttribute('data-neighbor',neighbor);
        button.toggleAttribute('data-blocker',seat === blocker);
        button.setAttribute('aria-label',seat.id);
        button.setAttribute('aria-haspopup','dialog');
        button.setAttribute('aria-description',`${sectionNames[index]}. ${gbp(seat.price)}. ${state}. ${muted ? 'Outside the price filter. ' : ''}${neighbor ? `Next to ${a.id}. ` : ''}Inspect seat view.`);
        button.title = `${seat.id} · ${seat.occupied ? 'Occupied' : gbp(seat.price)}${picked ? ` · ${held ? 'Held' : 'Selected'}` : ''} · Inspect view`;
        mark.textContent = seat === blocker ? '!' : held ? '◆' : '✓';
      }
    }
    $('.pan-hint').hidden = section !== 1;
    updateTabStop();
    renderConnections(a,b,ready,neighbors,blocker);
    const equalPrice = b && a.price === b.price;
    $('.empty-selection').hidden = Boolean(a);
    each.hidden = !equalPrice;
    each.textContent = equalPrice ? `${gbp(a.price)} each` : '';
    for (const [index,ticket] of tickets.entries()) {
      const seat = chosen[index];
      ticket.hidden = !seat;
      if (!seat) continue;
      const [code,cost,remove] = ticket.children;
      code.textContent = seat.id;
      cost.textContent = gbp(seat.price);
      cost.hidden = Boolean(equalPrice);
      remove.hidden = held;
      remove.setAttribute('aria-label',`Remove ${seat.id}`);
    }
    $('#total span').textContent = gbp((a?.price ?? 0)+(b?.price ?? 0));
    $('.booking').dataset.mode = held ? 'held' : b && !ready ? 'error' : 'draft';
    let message = 'Inspect a seat, then select it.';
    if (held) message = 'Held in this tab.';
    else if (ready) message = 'Seats are adjacent. Not held yet.';
    else if (blocker) message = `${blocker.id} is occupied between your seats.`;
    else if (b && !sameBank) message = 'An aisle separates your seats.';
    else if (b && !sameRow) message = `Rows ${a.row} and ${b.row} are separate.`;
    else if (b) message = 'The seats are not next to each other.';
    else if (neighbors.length) message = `Next to ${a.id}: ${neighbors.map(seat => seat.id).join(' or ')}.`;
    else if (a) message = `No matching seat next to ${a.id}.`;
    if (result.textContent !== message) result.textContent = message;
    hold.hidden = held;
    hold.disabled = !ready || held;
    release.hidden = !a;
    release.textContent = held ? 'Release hold' : 'Release';
  }

  function faceStage() {
    inspection.view.yaw = stageBearing(inspection.seat);
    inspection.view.pitch = .025;
    paint();
  }

  function paint() {
    if (frame || !inspection || !visible) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (inspection && visible) drawScene(inspection.seat,inspection.view.yaw,inspection.view.pitch);
    });
  }

  function openSeat(seat) {
    const view = views.get(seat) ?? {yaw:stageBearing(seat), pitch:.025};
    views.set(seat,view);
    inspection = {seat, view, mapX:scroller.scrollLeft, mapY:scroller.scrollTop, pageX:scrollX, pageY:scrollY};
    const picked = chosen.includes(seat);
    $('#view-title').textContent = `Seat ${seat.id}`;
    $('#view-section').textContent = sectionNames[seat.bank];
    $('#seat-price').textContent = seat.occupied ? 'Occupied' : gbp(seat.price);
    select.textContent = seat.occupied ? 'Unavailable' : held ? (picked ? 'Held in this tab' : 'Release hold first')
      : picked ? `Remove ${seat.id}` : !matches(seat) ? 'Outside price filter'
      : chosen.length === 2 ? 'Remove a seat first' : `Select ${seat.id}`;
    select.disabled = seat.occupied || held || (!picked && (!matches(seat) || chosen.length === 2));
    drawScene ??= theatre(canvas);
    viewer.showModal();
    paint();
  }

  function backToMap() {
    const {seat,mapX,mapY,pageX,pageY} = inspection;
    endDrag();
    inspection = undefined;
    viewer.close();
    focusSeat(seat,false);
    scroller.scrollLeft = mapX;
    scroller.scrollTop = mapY;
    scrollTo(pageX,pageY);
  }

  function turn(dx,dy) {
    const view = inspection.view;
    view.yaw = (view.yaw+dx) % (2*Math.PI);
    view.pitch = Math.min(.90,Math.max(-.85,view.pitch+dy));
    paint();
  }

  function endDrag() {
    if (!drag) return;
    const {id} = drag;
    drag = undefined;
    delete canvas.dataset.dragging;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  for (const button of filters) button.addEventListener('click', () => {
    price = price === button.dataset.price ? 'all' : button.dataset.price;
    for (const filter of filters) filter.setAttribute('aria-pressed',String(filter.dataset.price === price));
    render();
  });
  for (const button of sections) button.addEventListener('click', () => {
    const bank = Number(button.dataset.section);
    if (section === bank) return;
    scrollPositions[section] = [scroller.scrollLeft,scroller.scrollTop];
    section = bank;
    $('#map-name').textContent = sectionNames[section];
    for (const tab of sections) tab.setAttribute('aria-pressed',String(tab === button));
    render();
    const [x,y] = scrollPositions[section] ?? [(scroller.scrollWidth-scroller.clientWidth)/2,0];
    scroller.scrollLeft = x;
    scroller.scrollTop = y;
  });
  scroller.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
    const cursor = cursors[section];
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
    const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
    const origin = coordinates.get(cursor).x;
    let best, bestRow = Infinity, bestOffset = Infinity;
    for (const seat of maps[section].seats) {
      const row = (seat.i-cursor.i)*direction;
      const across = (coordinates.get(seat).x-origin)*direction;
      if (horizontal ? row !== 0 || across <= 0 : row <= 0) continue;
      const offset = Math.abs(across);
      if (row < bestRow || (row === bestRow && offset < bestOffset)) {
        best = seat;
        bestRow = row;
        bestOffset = offset;
      }
    }
    event.preventDefault();
    focusSeat(best);
  });
  hold.addEventListener('click', () => {
    if (!adjacent(...chosen)) return;
    held = true;
    render();
    release.focus();
  });
  release.addEventListener('click', () => {
    const [first] = chosen;
    held = false;
    chosen = [];
    render();
    if (!focusSeat(first)) focusFilter();
  });
  $('#back').addEventListener('click', backToMap);
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    backToMap();
  });
  select.addEventListener('click', () => {
    toggleDraft(inspection.seat);
    backToMap();
  });
  const arrows = {ArrowLeft:[-.15,0], ArrowRight:[.15,0], ArrowUp:[0,.12], ArrowDown:[0,-.12]};
  viewer.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      backToMap();
    } else if (event.key === 'Home' || Object.hasOwn(arrows,event.key)) {
      event.preventDefault();
      if (event.key === 'Home') faceStage();
      else turn(...arrows[event.key]);
    }
  });
  for (const [id,dx,dy] of [['left',-.262,0],['right',.262,0],['up',0,.16],['down',0,-.16]]) {
    $(`#${id}`).addEventListener('click', () => turn(dx,dy));
  }
  $('#centre').addEventListener('click', faceStage);
  canvas.addEventListener('pointerdown', event => {
    if (!active || !visible || event.button !== 0 || drag) return;
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.dataset.dragging = '';
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const speed = 1.8/Math.min(canvas.clientWidth,canvas.clientHeight);
    turn((drag.x-event.clientX)*speed,(event.clientY-drag.y)*speed);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type,event => { if (event.pointerId === drag?.id) endDrag(); });
  }
  new ResizeObserver(() => { endDrag(); paint(); }).observe(canvas);
  addEventListener('resize',endDrag);
  addEventListener('blur',endDrag);
  reduceMotion.addEventListener('change',event => { if (event.matches) stopMotion(); });
  render();
  scroller.scrollLeft = (scroller.scrollWidth-scroller.clientWidth)/2;
  if (embedded) {
    StudioApp.connect({id:'seat-plan', onState(state) {
      ({active,visible} = state);
      if (!active || !visible) {
        endDrag();
        stopMotion();
      }
      if (visible) paint();
    }});
  }
})();
