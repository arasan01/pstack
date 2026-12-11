(() => {
  'use strict';

  const model = window.ShelfModel;
  const areas = (window.ShelfAreas ||= {});
  const storageKey = 'shelf-plan.floor-equipment.v1';
  let disk = true;
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
  } catch {
    disk = false;
  }
  const storeById = id => model.stores.find(store => store.id === id);
  const fixtureById = id => model.fixtures.find(fixture => fixture.id === id);
  const placed = fixture => Number.isFinite(fixture.x) && Number.isFinite(fixture.y);
  const onFloor = store => model.fixtures.filter(f => f.storeId === store.id && placed(f));
  const formatter = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
  const number = value => formatter.format(value);
  const matches = (query, ...fields) => fields.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const activeLabel = active => active ? 'Active' : 'Inactive';

  for (const store of model.stores) {
    const active = saved.activity?.[store.id];
    if (typeof active === 'boolean') store.active = active;
  }
  for (const fixture of model.fixtures) {
    const point = saved.points?.[fixture.id];
    if (point && placed(point)) Object.assign(fixture, { x: point.x, y: point.y });
  }

  const unit = 10;
  const floor = { left: 20, top: 24, right: 360, bottom: 236, width: 380, height: 260 };
  const plans = {
    north: { checkout: [286, 174, 52, 32], stock: [282, 24, 78, 48], entry: [124, 181], rooms: 'M282 24v48h78 M20 116h28v45h-28' },
    harbor: { checkout: [251, 154, 65, 32], stock: [270, 24, 90, 52], entry: [97, 181], rooms: 'M270 24v52h90 M20 54h38v61h-38' },
  };
  const defaultPlan = { checkout: [275, 180, 55, 30], stock: [280, 24, 80, 50], entry: [125, 180], rooms: '' };
  const planOf = store => plans[store.id] ?? defaultPlan;
  const sizeOf = f => ({ w: f.width / unit, h: f.depth / unit });
  const boundsOf = (f, x = f.x, y = f.y) => [x, y, f.width / unit, f.depth / unit];
  const intersects = ([x, y, w, h], [a, b, c, d]) => x < a+c && a < x+w && y < b+d && b < y+h;

  const recipes = [
    { name: 'Wall rack', type: 'Gondola', width: 1000, depth: 400, height: 2000, color: '#657477', levels: [320, 690, 1060, 1430, 1800] },
    { name: 'Refrigerated display', type: 'Refrigerator', width: 900, depth: 620, height: 2150, color: '#446a7a', levels: [350, 800, 1250, 1700] },
    { name: 'Promo island', type: 'Island rack', width: 1200, depth: 800, height: 1300, color: '#8b6351', levels: [330, 760, 1130] },
  ];
  const seededEquipment = model.fixtures.map(f => ({
    id: `equipment-${f.id}`, name: `${f.name} rack`, type: 'Gondola', fixtureId: f.id,
    width: f.width, depth: f.depth, height: f.shelves.reduce((sum, shelf) => sum + shelf.height, 200),
    color: '#657477', active: true,
    shelves: f.shelves.map((shelf, index) => ({ id: index + 1, elevation: f.shelves.slice(0, index + 1).reduce((sum, level) => sum + level.height, 0), color: '#657477', active: true })),
  }));
  const equipment = Array.isArray(saved.equipment) ? saved.equipment : seededEquipment;
  const linkedEquipment = id => equipment.find(item => item.fixtureId === id);
  function persist() {
    if (!disk) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        activity: Object.fromEntries(model.stores.map(store => [store.id, store.active])),
        points: Object.fromEntries(model.fixtures.filter(placed).map(f => [f.id, { x: f.x, y: f.y }])),
        equipment,
      }));
    } catch {
      disk = false;
    }
  }
  function savedMessage(ctx, message) {
    persist();
    const text = `${message} ${disk ? 'Saved in this browser.' : 'Kept in this session only.'}`;
    ctx.notify(text);
    return text;
  }
  const status = active => `<span class="sp-status" data-active="${active}">${activeLabel(active)}</span>`;
  const empty = (heading, description, action = '') => `<div class="sp-empty"><strong>${heading}</strong><p>${description}</p>${action}</div>`;
  const clear = '<button type="button" data-do="clear">Clear filters</button>';
  const option = (value, label, current, esc) => `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(label)}</option>`;
  function mount(root, kind, ctx, handler) {
    const body = document.createElement('div');
    body.className = `sp-planning sp-${kind}`;
    root.append(body);
    body.addEventListener('click', event => {
      const button = event.target.closest('[data-do]');
      if (button) handler(button.dataset.do, button.dataset.id, button, event);
    });
    return { body, ...ctx };
  }
  const modeButtons = mode => `<div class="sp-switch" role="group" aria-label="Display mode">${['List', 'Thumbnails'].map(label => `<button type="button" data-do="mode" data-id="${label}" aria-pressed="${mode === label}">${label}</button>`).join('')}</div>`;
  const search = (label, value, esc) => `<label class="sp-search"><span>${label}</span><input type="search" value="${esc(value)}" placeholder="Search by name…" data-filter="query" /></label>`;
  const filter = (label, key, choices, value, esc) => `<label><span>${label}</span><select data-filter="${key}">${choices.map(([id, text]) => option(id, text, value, esc)).join('')}</select></label>`;

  function floorDrawing(store, isMini = false) {
    const { checkout: [cx, cy, cw, ch], stock: [sx, sy, sw, sh], entry: [start, end], rooms } = planOf(store);
    return `<svg class="sp-floor-drawing" viewBox="0 0 380 260" aria-hidden="true">
      <rect class="sp-walkable" x="20" y="24" width="340" height="212"/>
      <path class="sp-grid" d="${Array.from({ length: 33 }, (_, i) => `M${30+i*10} 24v212`).join(' ')} ${Array.from({ length: 21 }, (_, i) => `M20 ${26+i*10}h340`).join(' ')}"/>
      <rect class="sp-service" x="${sx}" y="${sy}" width="${sw}" height="${sh}"/>
      <path class="sp-wall" d="M${start} 236H20V24h340v212H${end} ${rooms}"/>
      <path class="sp-door" d="M${start} 236v-22a22 22 0 0 1 22 22M${end} 236v-22a22 22 0 0 0 -22 22"/>
      <rect class="sp-service" x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="2"/>
      <path class="sp-divider" d="M${cx+cw/2} ${cy}v${ch}"/>
      <text x="${sx+sw/2}" y="${sy+sh/2+2}" text-anchor="middle">Stockroom</text>
      <text x="${cx+cw/2}" y="${cy-5}" text-anchor="middle">Checkouts</text>
      <text x="${(start+end)/2}" y="249" text-anchor="middle">Entrance</text>
      ${isMini ? onFloor(store).map((f, i) => {
        const { w, h } = sizeOf(f);
        return `<g transform="translate(${f.x} ${f.y})">
          <rect class="sp-mini-fixture" width="${w}" height="${h}" rx="1"/>
          <path d="M2 3H${w-2}M2 ${h-3}H${w-2}" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>
          <text class="sp-pin" x="${w/2}" y="${h/2}" text-anchor="middle" dominant-baseline="central">${i+1}</text>
        </g>`;
      }).join('') : `
        <path class="sp-divider" d="M25 250v-5m0 2h100m0-2v5"/><text x="75" y="256" text-anchor="middle">1 m</text>
      `}
    </svg>`;
  }

  function storeMap(store, esc) {
    const fixtures = onFloor(store);
    return `<article class="sp-store-map">
      <button type="button" data-do="floor" data-id="${esc(store.id)}">
        <strong>${esc(store.name)}</strong>${status(store.active)}
        <small>${esc(store.format)} · ${esc(store.manager || 'No assigned manager')}</small>
        ${floorDrawing(store, true)}
      </button>
      ${fixtures.map((f, i) => {
        const { saved } = model.doc(f.id);
        return `<button type="button" data-do="locate" data-id="${esc(f.id)}">
          <b>${i + 1}</b>
          <span>${esc(f.name)}<small>${f.width} × ${f.depth} mm</small></span>
          ${planogramDrawing(f, saved.placements)}
        </button>`;
      }).join('') || '<p>No placed planograms</p>'}
    </article>`;
  }

  const storeList = { query: '', state: '', mode: 'Thumbnails' };
  const floorSessions = new Map();
  areas.stores = (root, ctx) => {
    const store = storeById(ctx.params.storeId);
    if (store) return renderFloor(root, ctx, store);
    const { body, esc, go } = mount(root, 'stores', ctx, (action, id) => {
      if (action === 'mode') { storeList.mode = id; paintMode(); body.querySelector('[aria-pressed="true"]').focus(); }
      if (action === 'clear') {
        storeList.query = storeList.state = '';
        body.querySelector('[data-filter="query"]').value = '';
        body.querySelector('[data-filter="state"]').value = '';
        paintResults();
        body.querySelector('[data-filter="query"]').focus();
      }
      if (action === 'floor') go('stores', { storeId: id });
      if (action === 'locate') go('stores', { storeId: fixtureById(id).storeId, fixtureId: id });
    });
    body.innerHTML = `<header class="sp-header"><h1>Store Plans</h1><div data-modes></div></header>
      <div class="sp-filters">${search('Search store plans', storeList.query, esc)}${filter('Plan status', 'state', [['', 'All plans'], ['true', 'Active'], ['false', 'Inactive']], storeList.state, esc)}</div>
      <div class="sp-count" data-count aria-live="polite"></div><div data-results></div>`;
    const paintMode = () => {
      body.querySelector('[data-modes]').innerHTML = modeButtons(storeList.mode);
      paintResults();
    };
    function paintResults() {
      const stores = model.stores.filter(store => matches(storeList.query, store.name, store.format, store.manager) && (!storeList.state || String(store.active) === storeList.state));
      body.querySelector('[data-count]').textContent = `${stores.length} of ${model.stores.length} store plans`;
      body.querySelector('[data-results]').innerHTML = !stores.length ? empty('No matching store plans', 'Search by store name or choose All plans.', clear) : storeList.mode === 'List' ?
        `<div class="sp-table-wrap"><table><thead><tr><th>Plan name</th><th>Store format</th><th>Store manager</th><th>Planograms</th><th>Status</th></tr></thead><tbody>${stores.map(store => `<tr><th scope="row"><button class="sp-text" data-do="floor" data-id="${esc(store.id)}">${esc(store.name)}</button></th><td>${esc(store.format)}</td><td>${esc(store.manager || 'Unassigned')}</td><td>${onFloor(store).length}</td><td>${status(store.active)}</td></tr>`).join('')}</tbody></table></div>` :
        `<div class="sp-store-grid">${stores.map(store => storeMap(store, esc)).join('')}</div>`;
    }
    body.addEventListener('input', event => {
      if (!event.target.dataset.filter) return;
      storeList[event.target.dataset.filter] = event.target.value;
      paintResults();
    });
    paintMode();
  };

  function renderFloor(root, ctx, store) {
    const fixtures = onFloor(store);
    const state = floorSessions.get(store.id) ?? { query: '', fixtureId: null };
    const requested = fixtures.find(f => f.id === ctx.params.fixtureId);
    if (requested) Object.assign(state, { fixtureId: requested.id, query: '' });
    state.fixtureId ??= fixtures[0]?.id;
    floorSessions.set(store.id, state);
    const fixture = () => fixtures.find(f => f.id === state.fixtureId);
    const visible = f => matches(state.query, f.name, f.zone, f.id);
    let moving = null;
    let edit = false;
    let message = '';
    const { body, esc, go } = mount(root, 'floor', ctx, (action, id, button, event) => {
      if (action === 'back') go('stores');
      if (action === 'select' && !moving) select(id, button.classList.contains('sp-fixture') ? '.sp-fixture' : '.sp-record');
      if (action === 'clear') {
        state.query = '';
        body.querySelector('[data-filter="query"]').value = '';
        paintSelection();
        body.querySelector('[data-filter="query"]').focus();
      }
      if (action === 'edit-floor') {
        edit = true;
        message = '';
        paintMode();
        body.querySelector('[data-do="move"]')?.focus();
      }
      if (action === 'view-floor') {
        if (moving) finishMove(false);
        edit = false;
        paintMode();
        body.querySelector('[data-do="edit-floor"]').focus();
      }
      if (action === 'activity') {
        store.active = !store.active;
        message = savedMessage(ctx, `${store.name} plan is now ${activeLabel(store.active).toLowerCase()}.`);
        paintMode();
        body.querySelector('[data-do="activity"]').focus();
      }
      if (action === 'move') {
        moving = { rawX: String(fixture().x * unit), rawY: String(fixture().y * unit) };
        message = '';
        paintSelection();
        body.querySelector('[name="x"]').focus();
      }
      if (action === 'cancel-move') finishMove(false);
      if (action === 'map' && moving && event.detail !== 0) {
        const r = button.getBoundingClientRect();
        moving.rawX = String(Math.round((event.clientX-r.left) / r.width * floor.width * unit / 10) * 10);
        moving.rawY = String(Math.round((event.clientY-r.top) / r.height * floor.height * unit / 10) * 10);
        body.querySelector('[name="x"]').value = moving.rawX;
        body.querySelector('[name="y"]').value = moving.rawY;
        paintProposal();
      }
      if (action === 'edit') go('editor', { fixtureId: state.fixtureId });
      if (action === 'view') go('planograms', { fixtureId: state.fixtureId });
      if (action === 'equipment') go('equipment', { fixtureId: state.fixtureId });
      if (action === 'send') go('send', { fixtureId: state.fixtureId });
    });
    body.innerHTML = `<header class="sp-header"><div><button class="sp-back" data-do="back">← Store Plans</button><h1>${esc(store.name)}</h1><p>${esc(store.format)} · ${esc(store.manager || 'No assigned manager')}</p></div><div class="sp-tools" data-floor-mode></div></header>
      <div class="sp-workspace"><aside class="sp-records"><h2>Placed planograms</h2>${search('Search placed planograms', state.query, esc)}<div class="sp-count" data-count aria-live="polite"></div><div data-records></div></aside>
      <section class="sp-floor-section" aria-label="${esc(store.name)} floor plan"><div class="sp-stage"><div class="sp-canvas">${floorDrawing(store)}<div class="sp-hit-layer" data-hits></div><div data-ghost></div></div></div>
      <div class="sp-selection" data-selection></div><p class="sp-feedback" data-feedback role="status"></p></section></div>
      <p class="sp-boundary">Placement moves only the floor footprint. Shelf contents and their revision stay unchanged. Native CAD, POS links and shared plans are not connected.</p>`;
    const query = body.querySelector('[data-filter="query"]');
    const hits = body.querySelector('[data-hits]');
    const ghost = body.querySelector('[data-ghost]');
    const feedback = body.querySelector('[data-feedback]');
    const selection = body.querySelector('[data-selection]');
    const records = body.querySelector('[data-records]');
    function select(id, selector) {
      const f = fixtures.find(item => item.id === id);
      if (!visible(f)) { state.query = ''; query.value = ''; }
      state.fixtureId = id;
      message = '';
      paintSelection();
      Array.from(body.querySelectorAll(selector)).find(el => el.dataset.id === id)?.focus();
    }
    function paintMode() {
      body.querySelector('[data-floor-mode]').innerHTML = `${status(store.active)}${edit ? `<button data-do="activity"${moving ? ' disabled' : ''}>${store.active ? 'Deactivate plan' : 'Activate plan'}</button><button data-do="view-floor">Done editing floor</button>` : '<button data-do="edit-floor">Edit floor</button>'}`;
      paintSelection();
    }
    function floorStyle(x, y, w, h) {
      return `left:${x/floor.width*100}%;top:${y/floor.height*100}%;width:${w/floor.width*100}%;height:${h/floor.height*100}%`;
    }
    function paintSelection() {
      const selected = fixture();
      const found = fixtures.filter(visible);
      const enabled = selected && visible(selected);
      query.disabled = Boolean(moving);
      body.querySelector('[data-count]').textContent = `${found.length} of ${fixtures.length} placed`;
      records.innerHTML = found.length ? found.map(f => `<button class="sp-record" data-do="select" data-id="${esc(f.id)}" aria-pressed="${f === selected}"${moving ? ' disabled' : ''}><strong>${esc(f.name)}</strong><small>${esc(f.zone)} · ${number(f.x*unit)}, ${number(f.y*unit)} mm</small></button>`).join('') : fixtures.length ? empty('No matching placements', 'Try the planogram name or zone.', clear) : empty('No placed planograms', 'This store plan has no local fixture documents.');
      hits.innerHTML = `${fixtures.map(f => `<button class="sp-fixture${visible(f) ? '' : ' sp-unmatched'}" data-do="select" data-id="${esc(f.id)}" aria-pressed="${f === selected && enabled ? 'true' : 'false'}" style="${floorStyle(...boundsOf(f))}"${moving ? ' disabled' : ''}><span>${esc(f.name)}</span></button>`).join('')}${moving ? '<div class="sp-move-surface" data-do="map" aria-hidden="true"></div>' : ''}`;
      if (!enabled) selection.innerHTML = '<p>Select a placed planogram on the floor or in the list.</p>';
      else {
        const ref = linkedEquipment(selected.id);
        selection.innerHTML = `<div><h2>${esc(selected.name)}</h2><p>${esc(selected.zone)} · ${selected.width} × ${selected.depth} mm · X ${number(selected.x*unit)} / Y ${number(selected.y*unit)} mm</p>${ref ? `<p class="sp-ref"><i style="--sp-ref-color:${esc(ref.color)}"></i>Equipment reference: ${esc(ref.name)}</p>` : ''}</div>${moving ? `
          <form data-move class="sp-move" novalidate><label><span>X from left (mm)</span><input type="number" name="x" step="10" value="${esc(moving.rawX)}"></label><label><span>Y from top (mm)</span><input type="number" name="y" step="10" value="${esc(moving.rawY)}"></label><div class="sp-tools"><button class="sp-primary" type="submit">Save placement</button><button type="button" data-do="cancel-move">Cancel</button></div></form>` : `
          <div class="sp-tools"><button data-do="view">View planogram</button><button class="${edit ? '' : 'sp-primary'}" data-do="edit">Edit planogram</button>${edit ? '<button class="sp-primary" data-do="move">Move placement</button>' : ''}<button data-do="equipment">Equipment</button><button data-do="send">Send for execution</button></div>`}`;
      }
      paintProposal();
    }
    function proposal() {
      const f = fixture();
      const x = Number(moving.rawX) / unit;
      const y = Number(moving.rawY) / unit;
      if (!moving.rawX || !moving.rawY || !Number.isFinite(x) || !Number.isFinite(y)) return { issue: 'Enter both floor coordinates in millimetres.' };
      const rect = boundsOf(f, x, y), [, , w, h] = rect;
      const plan = planOf(store);
      let issue = '';
      if (x < floor.left || y < floor.top || x+w > floor.right || y+h > floor.bottom) issue = 'The footprint crosses the sales-floor boundary.';
      else if (intersects(rect, plan.checkout) || intersects(rect, plan.stock) || (plan === plans.north && intersects(rect, [20,116,28,45])) || (plan === plans.harbor && intersects(rect, [20,54,38,61]))) issue = 'The footprint crosses a fixed store element.';
      else if (intersects(rect, [plan.entry[0], 213, plan.entry[1]-plan.entry[0], 23])) issue = 'Keep the entrance clear.';
      else {
        const contact = fixtures.find(other => other !== f && intersects(rect, boundsOf(other)));
        if (contact) issue = `The footprint overlaps ${contact.name}.`;
      }
      return { x, y, rect, issue, changed: x !== f.x || y !== f.y };
    }
    function paintProposal() {
      if (!moving) { ghost.innerHTML = ''; feedback.textContent = message; return; }
      const next = proposal();
      ghost.innerHTML = next.rect ? `<div class="sp-ghost" data-invalid="${Boolean(next.issue)}" style="${floorStyle(...next.rect)}"></div>` : '';
      feedback.textContent = next.issue || (next.changed ? 'Placement preview · Save placement to commit.' : 'Choose a destination on the floor or enter coordinates.');
      selection.querySelector('[type="submit"]').disabled = Boolean(next.issue) || !next.changed;
    }
    function finishMove(apply) {
      const f = fixture();
      if (apply) {
        const next = proposal();
        if (next.issue || !next.changed) return;
        Object.assign(f, { x: next.x, y: next.y });
        message = savedMessage(ctx, `${f.name} moved to X ${number(f.x*unit)} / Y ${number(f.y*unit)} mm.`);
      } else message = 'Move canceled. The saved position is unchanged.';
      moving = null;
      paintMode();
      body.querySelector('[data-do="move"]')?.focus();
    }
    body.addEventListener('mousedown', event => {
      if (event.target.matches('.sp-move-surface')) event.preventDefault();
    });
    body.addEventListener('input', event => {
      if (event.target === query) { state.query = query.value; message = ''; paintSelection(); }
      if (!moving || !event.target.closest('[data-move]')) return;
      moving[event.target.name === 'x' ? 'rawX' : 'rawY'] = event.target.value;
      paintProposal();
    });
    body.addEventListener('submit', event => { event.preventDefault(); finishMove(true); });
    body.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !moving) return;
      event.preventDefault();
      event.stopPropagation();
      finishMove(false);
    });
    paintMode();
  }

  const planogramList = { query: '', store: '', state: '', mode: 'List' };
  const hasDraft = doc => doc.dirty || model.pending(doc);
  const documentStatus = f => hasDraft(model.doc(f.id)) ? 'Unsaved changes' : 'Saved';
  const actionsFor = (id, esc) => `<div class="sp-tools"><button data-do="view" data-id="${esc(id)}">View</button><button data-do="edit" data-id="${esc(id)}">Edit</button><button data-do="send" data-id="${esc(id)}">Send for execution</button></div>`;

  function planogramDrawing(fixture, placements, topShelf = null) {
    const width = fixture.width;
    const shelves = topShelf ? [] : model.frontShelves(fixture);
    const shelfBase = new Map(shelves.map(s => [s.id, s.baseline]));
    const upperShelf = shelves.at(-1);
    const height = topShelf ? fixture.depth : upperShelf.baseline + upperShelf.height;
    const inset = 22;
    const labels = shelves.map(s => `<path class="sp-bay" d="M0 ${height-s.baseline}H${width}"/><text x="${width+14}" y="${height-s.baseline-12}">${s.id}</text>`).join('');
    const stock = placements.map(p => {
      if (topShelf && p.shelfId !== topShelf) return '';
      const product = model.product(p.sku);
      const box = model.footprint(p);
      const y = topShelf ? p.y : height - shelfBase.get(p.shelfId) - product.height;
      const h = topShelf ? box.d : product.height;
      return `<rect class="sp-stock" x="${p.x}" y="${y}" width="${box.w}" height="${h}" fill="${product.color}"/>
        ${Array.from({length: p.facings - 1}, (_, i) => `<path class="sp-pack" d="M${p.x+(i+1)*box.unitWidth} ${y}v${h}"/>`).join('')}
        ${topShelf ? Array.from({length: p.rows-1}, (_, i) => `<path class="sp-pack" d="M${p.x} ${p.y+(i+1)*box.unitDepth}h${box.w}"/>`).join('') : ''}`;
    }).join('');
    return `<svg class="sp-document-drawing" viewBox="${-inset} ${-inset} ${width+inset*3} ${height+inset*2}" role="img" aria-label="${topShelf ? 'Top view of saved shelf' : 'Front elevation of saved planogram'}"><rect class="sp-bay" width="${width}" height="${height}"/>${stock}${labels}</svg>`;
  }

  areas.planograms = (root, ctx) => {
    const opened = fixtureById(ctx.params.fixtureId);
    if (opened) return renderPlanogram(root, ctx, opened);
    const state = planogramList;
    const { body, esc, go } = mount(root, 'planograms', ctx, (action, id) => {
      if (action === 'view') go('planograms', { fixtureId: id });
      if (action === 'edit') go('editor', { fixtureId: id });
      if (action === 'send') go('send', { fixtureId: id });
      if (action === 'mode') { state.mode = id; paintMode(); body.querySelector('[aria-pressed="true"]').focus(); }
      if (action === 'clear') {
        for (const field of body.querySelectorAll('[data-filter]')) state[field.dataset.filter] = field.value = '';
        paintResults();
        body.querySelector('[data-filter="query"]').focus();
      }
    });
    body.innerHTML = `<header class="sp-header"><div><h1>Planograms</h1><p>Planogram list</p></div><div data-modes></div></header>
      <div class="sp-filters">${search('Search planograms', state.query, esc)}${filter('Store', 'store', [['', 'All stores'], ...model.stores.map(s => [s.id, s.name])], state.store, esc)}${filter('Document status', 'state', [['', 'All documents'], ['Saved', 'Saved'], ['Unsaved changes', 'Unsaved changes']], state.state, esc)}</div>
      <div class="sp-count" data-count aria-live="polite"></div><div data-results></div>`;
    function paintMode() { body.querySelector('[data-modes]').innerHTML = modeButtons(state.mode); paintResults(); }
    function paintResults() {
      const entries = model.fixtures.filter(f => (!state.store || f.storeId === state.store) && (!state.state || documentStatus(f) === state.state) && matches(state.query, f.name, f.zone, storeById(f.storeId)?.name, f.id));
      body.querySelector('[data-count]').textContent = `${entries.length} of ${model.fixtures.length} planograms`;
      body.querySelector('[data-results]').innerHTML = !entries.length ? empty('No matching planograms', 'Clear the filters to return to the planogram list.', clear) : state.mode === 'List' ?
        `<div class="sp-table-wrap"><table><thead><tr><th>Planogram</th><th>Store / Zone</th><th>Document</th><th>Actions</th></tr></thead><tbody>${entries.map(f => `<tr><th scope="row"><button class="sp-text" data-do="view" data-id="${esc(f.id)}">${esc(f.name)}</button></th><td>${esc(storeById(f.storeId)?.name ?? 'Not placed')}<small>${esc(f.zone)}</small></td><td>Revision ${model.doc(f.id).saved.revision}<small>${documentStatus(f)}</small></td><td>${actionsFor(f.id, esc)}</td></tr>`).join('')}</tbody></table></div>` :
        `<div class="sp-cards">${entries.map(f => `<article class="sp-card"><div class="sp-thumbnail">${planogramDrawing(f, model.doc(f.id).saved.placements)}</div><h2><button class="sp-text" data-do="view" data-id="${esc(f.id)}">${esc(f.name)}</button></h2><p>${esc(storeById(f.storeId)?.name ?? 'Not placed')} · ${esc(f.zone)}</p><p>Revision ${model.doc(f.id).saved.revision} · ${documentStatus(f)}</p>${actionsFor(f.id, esc)}</article>`).join('')}</div>`;
    }
    body.addEventListener('input', event => { if (event.target.dataset.filter) { state[event.target.dataset.filter] = event.target.value; paintResults(); } });
    paintMode();
  };

  function renderPlanogram(root, ctx, f) {
    const doc = model.doc(f.id);
    const snapshot = doc.saved;
    const dirty = hasDraft(doc);
    const store = storeById(f.storeId);
    const metrics = model.metrics(f.id, snapshot.placements);
    let top = false;
    let shelfId = f.shelves.at(-1).id;
    const { body, esc, go } = mount(root, 'planogram', ctx, action => {
      if (action === 'back') go('planograms');
      if (action === 'view-floor') go('stores', { storeId: f.storeId, fixtureId: f.id });
      if (action === 'edit') go('editor', { fixtureId: f.id });
      if (action === 'send') go('send', { fixtureId: f.id });
      if (action === 'paper') go('paper', { fixtureId: f.id });
      if (action === 'front' || action === 'top') {
        top = action === 'top';
        body.querySelector('[data-do="front"]').setAttribute('aria-pressed', String(!top));
        body.querySelector('[data-do="top"]').setAttribute('aria-pressed', String(top));
        body.querySelector('[data-shelf-label]').hidden = !top;
        paintDrawing();
      }
    });
    body.innerHTML = `<header class="sp-header"><div><button class="sp-back" data-do="back">← Planograms</button><h1>${esc(f.name)}</h1><p>${esc(store?.name ?? 'Not placed')} · ${esc(f.zone)} · Saved revision ${snapshot.revision}</p></div><div class="sp-tools"><button data-do="paper">Planogram proof</button><button data-do="send">Send for execution</button><button class="sp-primary" data-do="edit">Edit planogram</button></div></header>
      <div class="sp-workspace"><aside class="sp-records"><h2>Planogram information</h2><dl><dt>Fixture size</dt><dd>${f.width} × ${f.depth} mm</dd><dt>Shelves</dt><dd>${f.shelves.length}</dd><dt>Facings</dt><dd>${metrics.facings}</dd><dt>Units on shelf</dt><dd>${metrics.stock}</dd></dl>${store && placed(f) ? '<button data-do="view-floor">Locate on store plan</button>' : ''}${dirty ? '<p class="sp-note">Unsaved edits are in the editor. This view shows only the saved revision.</p>' : ''}</aside>
      <section class="sp-floor-section" aria-label="Saved planogram view"><div class="sp-viewbar"><div class="sp-switch" role="group" aria-label="Planogram projection"><button data-do="front" aria-pressed="true">Front</button><button data-do="top" aria-pressed="false">Top</button></div><label data-shelf-label hidden><span>Shelf</span><select>${f.shelves.map(s => option(s.id, s.name, shelfId, esc)).join('')}</select></label></div><div class="sp-stage sp-document-stage" data-drawing></div></section></div>`;
    body.addEventListener('change', event => { if (event.target.matches('select')) { shelfId = event.target.value; paintDrawing(); } });
    function paintDrawing() { body.querySelector('[data-drawing]').innerHTML = planogramDrawing(f, snapshot.placements, top ? shelfId : null); }
    paintDrawing();
  }

  const equipmentList = { query: '', usage: '', mode: 'Thumbnails' };
  const copyEquipment = item => ({ ...item, shelves: item.shelves.map(shelf => ({ ...shelf })) });
  const newEquipment = recipe => ({
    ...recipe, id: null, fixtureId: '', active: true,
    shelves: recipe.levels.map((elevation, index) => ({ id: index+1, elevation, color: recipe.color, active: true })),
  });
  const activeShelves = item => item.active ? item.shelves.filter(shelf => shelf.active).length : 0;
  function equipmentDrawing(item, view, selectedId = null) {
    const top = view === 'Top';
    const w = item.width;
    const h = top ? item.depth : item.height;
    const gap = Math.max(w, h) / 12;
    const edge = Math.min(w,h) / 28;
    const color = item.color;
    const baseClass = `sp-element${item.active ? '' : ' sp-inactive'}${selectedId === 'base' ? ' sp-element-selected' : ''}`;
    const topShelf = top && item.shelves.find(s => s.id === selectedId);
    const hit = id => selectedId !== null ? ` data-do="element" data-id="${id}"` : '';
    return `<svg class="sp-equipment-drawing" viewBox="${-gap} ${-gap} ${w+2*gap} ${h+2*gap}" role="img" aria-label="${view} preview, ${w} by ${h} millimetres">
      ${top ? `<rect class="${baseClass}" width="${w}" height="${h}" fill="${color}"${topShelf ? '' : hit('base')}/>${topShelf ? `<rect class="sp-element sp-element-selected${item.active && topShelf.active ? '' : ' sp-inactive'}" x="${edge}" y="${edge}" width="${w-2*edge}" height="${h-2*edge}" fill="${topShelf.color}"${hit(topShelf.id)}/>` : ''}<path class="sp-front-edge" d="M${edge/2} ${h-edge*2}h${w-edge}m${edge-w} ${edge}h${w-edge}"/>` : `
        <rect x="0" y="0" width="${w}" height="${h}" class="sp-equipment-back"/><path class="sp-upright" d="M${edge/2} 0v${h}M${w-edge/2} 0v${h}" stroke="${color}" stroke-width="${edge}"/>
        <rect class="${baseClass}" x="0" y="${h-edge}" width="${w}" height="${edge}" fill="${color}"${hit('base')}/>
        ${item.shelves.map(s => `<rect class="sp-element${item.active && s.active ? '' : ' sp-inactive'}${selectedId === s.id ? ' sp-element-selected' : ''}" x="0" y="${Math.max(0, Math.min(h-edge, h-s.elevation-edge/2))}" width="${w}" height="${edge}" fill="${s.color}"${hit(s.id)}/>`).join('')}`}
      <path class="sp-size-line" d="M0 ${h+gap/2}h${w}M0 ${h+gap/3}v${gap/3}M${w} ${h+gap/3}v${gap/3}"/>
      <text class="sp-size-label" x="${w/2}" y="${h+gap*0.44}" text-anchor="middle" font-size="${gap*0.22}">${w} mm</text>
      <text x="${w+gap*0.42}" y="${h/2}" text-anchor="middle" transform="rotate(90 ${w+gap*0.42} ${h/2})" font-size="${gap*0.22}">${h} mm</text>
    </svg>`;
  }

  areas.equipment = (root, ctx) => {
    const contextFixture = fixtureById(ctx.params.fixtureId);
    let opened = contextFixture ? linkedEquipment(contextFixture.id) : null;
    let draft = null;
    let selectedId = 'base';
    let view = 'Front';
    let notice = '';
    const { body, esc, go } = mount(root, 'equipment', ctx, (action, id) => {
      if (action === 'back') { opened = draft = null; notice = ''; paint(); body.querySelector('h1').focus(); }
      if (action === 'mode') { equipmentList.mode = id; paintControls(); body.querySelector('[aria-pressed="true"]').focus(); }
      if (action === 'clear') {
        equipmentList.query = equipmentList.usage = '';
        for (const input of body.querySelectorAll('[data-filter]')) input.value = '';
        paintItems();
        body.querySelector('[data-filter="query"]').focus();
      }
      if (action === 'open') { opened = equipment.find(item => item.id === id); view = 'Front'; notice = ''; paint(); body.querySelector('h1').focus(); }
      if (action === 'recipe' || action === 'edit') {
        draft = action === 'recipe' ? newEquipment(recipes[Number(id)]) : copyEquipment(opened);
        if (action === 'recipe' && contextFixture && placed(contextFixture)) draft.fixtureId = contextFixture.id;
        selectedId = 'base'; view = 'Front'; notice = ''; paint(); body.querySelector('[name="name"]').focus();
      }
      if (action === 'cancel') cancelDraft();
      if (action === 'projection') {
        view = id;
        for (const button of body.querySelectorAll('[data-do="projection"]')) button.setAttribute('aria-pressed', String(button.dataset.id === id));
        paintPreview();
      }
      if (action === 'element') { selectedId = id === 'base' ? id : Number(id); paint(); focusElement(); }
      if (action === 'add-shelf') {
        selectedId = Math.max(0, ...draft.shelves.map(shelf => shelf.id)) + 1;
        const levels = [0, ...draft.shelves.map(shelf => Number(shelf.elevation)).filter(v => v > 0 && v < draft.height).sort((a,b) => a-b), Number(draft.height)];
        let index = 1;
        for (let i = 2; i < levels.length; i++) if (levels[i]-levels[i-1] > levels[index]-levels[index-1]) index = i;
        draft.shelves.push({ id: selectedId, elevation: Math.round((levels[index]+levels[index-1])/2), color: draft.color, active: true });
        view = 'Front'; paint(); focusElement();
      }
      if (action === 'remove-shelf') { draft.shelves = draft.shelves.filter(shelf => shelf.id !== selectedId); selectedId = 'base'; paint(); focusElement(); }
      if (action === 'locate') {
        const f = fixtureById(opened.fixtureId);
        go('stores', { storeId: f.storeId, fixtureId: f.id });
      }
    });
    const projections = () => `<div class="sp-switch" role="group" aria-label="Equipment projection">${['Front','Top'].map(key => `<button type="button" data-do="projection" data-id="${key}" aria-pressed="${view === key}">${key}</button>`).join('')}</div>`;
    const limitations = '<p class="sp-boundary">Local equipment only. This editor does not import CAD or spreadsheets, apply branding assets, or synchronize an organization library.</p>';
    const input = (label, name, value, type = 'number') => `<label><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}"${type === 'number' ? ' step="1"' : ''}/></label>`;
    function focusElement() { Array.from(body.querySelectorAll('[data-do="element"]')).find(button => button.dataset.id === String(selectedId)).focus(); }
    function cancelDraft() {
      draft = null;
      notice = 'Equipment changes canceled.';
      paint();
      (body.querySelector('[data-do="edit"]') ?? body.querySelector('h1')).focus();
      ctx.notify(notice);
    }
    function validate() {
      if (!draft.name.trim()) return 'Enter an equipment name.';
      if (['width','depth','height'].some(k => !Number.isInteger(Number(draft[k])) || Number(draft[k]) < 100 || Number(draft[k]) > 5000)) return 'Enter width, depth and height from 100 to 5000 mm.';
      const levels = draft.shelves.map(shelf => Number(shelf.elevation));
      if (levels.some(level => !Number.isInteger(level) || level <= 0 || level >= Number(draft.height))) return 'Each shelf elevation must be above the base and below the fixture height.';
      if (new Set(levels).size !== levels.length) return 'Shelves cannot share an elevation.';
      return '';
    }
    function paintControls() {
      body.querySelector('[data-modes]').innerHTML = modeButtons(equipmentList.mode);
      paintItems();
    }
    function paintItems() {
      const shown = equipment.filter(item => matches(equipmentList.query, item.name, item.type, fixtureById(item.fixtureId)?.name) && (!equipmentList.usage || String(Boolean(item.fixtureId)) === equipmentList.usage));
      body.querySelector('[data-count]').textContent = `${shown.length} of ${equipment.length} saved equipment records`;
      body.querySelector('[data-results]').innerHTML = !shown.length ? empty('No matching equipment', 'Try another name or choose All equipment.', clear) : equipmentList.mode === 'List' ?
        `<div class="sp-table-wrap"><table><thead><tr><th>Equipment</th><th>Type</th><th>Width × depth × height</th><th>Floor reference</th></tr></thead><tbody>${shown.map(item => `<tr><th scope="row"><button class="sp-text" data-do="open" data-id="${esc(item.id)}">${esc(item.name)}</button></th><td>${esc(item.type)}</td><td>${item.width} × ${item.depth} × ${item.height} mm</td><td>${esc(fixtureById(item.fixtureId)?.name ?? 'Not linked')}</td></tr>`).join('')}</tbody></table></div>` :
        `<div class="sp-cards">${shown.map(item => `<article class="sp-card"><div class="sp-thumbnail">${equipmentDrawing(item, 'Front')}</div><h3><button class="sp-text" data-do="open" data-id="${esc(item.id)}">${esc(item.name)}</button></h3><p>${esc(item.type)} · ${activeShelves(item)} / ${item.shelves.length} active shelves</p><p>${esc(fixtureById(item.fixtureId)?.name ?? 'Not linked')}</p></article>`).join('')}</div>`;
    }
    function paint() {
      const f = opened ? fixtureById(opened.fixtureId) : contextFixture;
      if (!opened && !draft) {
        body.innerHTML = `<header class="sp-header"><div><h1 tabindex="-1">Equipment</h1><p>Templates and saved equipment${f ? ` · ${esc(f.name)}` : ''}</p></div></header>${notice ? `<p class="sp-feedback">${esc(notice)}</p>` : ''}
          <section aria-labelledby="sp-template-title"><h2 id="sp-template-title">Equipment templates</h2><div class="sp-recipes">${recipes.map((recipe, i) => `<button class="sp-recipe" data-do="recipe" data-id="${i}">${equipmentDrawing(newEquipment(recipe), 'Front')}<span><strong>${esc(recipe.name)}</strong><small>${recipe.width} × ${recipe.depth} mm</small></span></button>`).join('')}</div></section>
          <header class="sp-subhead"><h2>Saved equipment</h2><div data-modes></div></header><div class="sp-filters">${search('Search equipment', equipmentList.query, esc)}${filter('Usage', 'usage', [['', 'All equipment'], ['true', 'Linked to a floor'], ['false', 'Not linked']], equipmentList.usage, esc)}</div>
          <div class="sp-count" data-count aria-live="polite"></div><div data-results></div>${limitations}`;
        paintControls();
        return;
      }
      if (!draft) {
        const store = storeById(f?.storeId);
        body.innerHTML = `<header class="sp-header"><div><button class="sp-back" data-do="back">← Equipment</button><h1 tabindex="-1">${esc(opened.name)}</h1><p>${esc(opened.type)} · Saved equipment</p></div><button class="sp-primary" data-do="edit">Edit equipment</button></header>
          <div class="sp-workspace"><aside class="sp-records"><h2>Equipment information</h2><dl><dt>Dimensions (W × D × H)</dt><dd>${opened.width} × ${opened.depth} × ${opened.height} mm</dd><dt>Base</dt><dd>${activeLabel(opened.active)}</dd><dt>Active shelves</dt><dd>${activeShelves(opened)} of ${opened.shelves.length}</dd><dt>Floor reference</dt><dd>${f ? `${esc(store?.name ?? 'Not placed')} · ${esc(f.name)}` : 'Not linked'}</dd></dl>${store && placed(f) ? '<button data-do="locate">Locate on store plan</button>' : ''}<p class="sp-note">A floor reference does not change the planogram’s shelving or validated dimensions.</p></aside>
          <section class="sp-floor-section" aria-label="Equipment preview"><div class="sp-viewbar">${projections()}</div><div class="sp-stage sp-document-stage" data-preview></div><div class="sp-selection" role="status">${esc(notice)}</div></section></div>${limitations}`;
        paintPreview();
        return;
      }
      const shelf = draft.shelves.find(item => item.id === selectedId);
      const element = shelf ?? draft;
      const available = model.fixtures.filter(fixture => placed(fixture) && storeById(fixture.storeId));
      body.innerHTML = `<header class="sp-header"><div><h1>${opened ? 'Edit equipment' : 'Create equipment'}</h1><p>${esc(draft.type)} · Local configuration</p></div></header>
        <form class="sp-workspace" novalidate><aside class="sp-records"><h2>Set up equipment</h2>${input('Name', 'name', draft.name, 'text')}
        <div class="sp-dimensions">${input('Width (mm)', 'width', draft.width)}${input('Depth (mm)', 'depth', draft.depth)}${input('Height (mm)', 'height', draft.height)}</div>
        <label><span>Floor reference</span><select name="fixtureId">${option('', 'Not linked', draft.fixtureId, esc)}${available.map(fixture => option(fixture.id, `${storeById(fixture.storeId)?.name} · ${fixture.name}`, draft.fixtureId, esc)).join('')}</select></label>
        <p class="sp-note">A reference does not resize the planogram or replace its validated shelves.</p><p class="sp-note" data-link-note></p>
        <h2>Elements</h2><div class="sp-elements"><button type="button" class="sp-record" data-do="element" data-id="base" aria-pressed="${selectedId === 'base'}"><strong>Base</strong><small data-base-state></small></button>
        ${draft.shelves.map(s => `<button type="button" class="sp-record" data-do="element" data-id="${s.id}" aria-pressed="${s.id === selectedId}"><strong>Shelf ${s.id}</strong><small data-shelf-state="${s.id}"></small></button>`).join('')}</div>
        <button type="button" data-do="add-shelf">+ Add shelf</button></aside>
        <section class="sp-floor-section" aria-label="Equipment element editor"><div class="sp-viewbar">${projections()}<span data-active-count></span></div><div class="sp-stage sp-document-stage" data-preview></div>
        <fieldset class="sp-element-fields"><legend>${shelf ? `Shelf ${shelf.id}` : 'Base'} settings</legend>${shelf ? input('Elevation (mm)', 'elevation', shelf.elevation) : ''}${input('Color', 'color', element.color, 'color')}
        <label class="sp-check"><input type="checkbox" name="active"${element.active ? ' checked' : ''}> ${shelf ? 'Enable shelf' : 'Active base'}</label>${shelf ? '<p class="sp-note" data-base-effect></p><button type="button" data-do="remove-shelf">Remove shelf</button>' : ''}</fieldset>
        <div class="sp-selection"><div class="sp-tools"><button class="sp-primary" type="submit">Save equipment</button><button type="button" data-do="cancel">Cancel</button></div><p class="sp-feedback" role="status" data-issue></p></div></section></form>${limitations}`;
      paintPreview();
    }
    function paintPreview() {
      const item = draft ?? opened;
      const preview = body.querySelector('[data-preview]');
      if (!draft) { preview.innerHTML = equipmentDrawing(item, view); return; }
      const issue = validate();
      const numeric = { ...item, width: Number(item.width), depth: Number(item.depth), height: Number(item.height) };
      const dimsValid = ['width','depth','height'].every(k => numeric[k] >= 100 && numeric[k] <= 5000);
      preview.innerHTML = dimsValid ? equipmentDrawing({ ...numeric, shelves: item.shelves.filter(s => s.elevation > 0 && s.elevation < numeric.height) }, view, selectedId) : empty('Preview needs valid dimensions', 'Enter width, depth and height in millimetres.');
      body.querySelector('[data-base-state]').textContent = activeLabel(item.active);
      for (const shelf of item.shelves) body.querySelector(`[data-shelf-state="${shelf.id}"]`).textContent = `${shelf.elevation || '—'} mm · ${activeLabel(item.active && shelf.active)}`;
      body.querySelector('[data-active-count]').textContent = `${activeShelves(item)} / ${item.shelves.length} active shelves`;
      const prior = item.fixtureId && linkedEquipment(item.fixtureId);
      body.querySelector('[data-link-note]').textContent = prior && prior !== opened ? `Saving will replace ${prior.name} as the floor reference. Its equipment record stays in the library.` : '';
      const baseEffect = body.querySelector('[data-base-effect]');
      if (baseEffect) baseEffect.textContent = item.active ? '' : 'Shelves remain inactive while the base is inactive.';
      body.querySelector('[data-issue]').textContent = issue;
      body.querySelector('[type="submit"]').disabled = Boolean(issue);
    }
    body.addEventListener('input', event => {
      const { target } = event;
      if (!draft) {
        if (target.dataset.filter) { equipmentList[target.dataset.filter] = target.value; paintItems(); }
        return;
      }
      const { name, value } = target;
      if (!name) return;
      const shelf = draft.shelves.find(s => s.id === selectedId);
      const record = shelf && ['active', 'color', 'elevation'].includes(name) ? shelf : draft;
      record[name] = name === 'active' ? target.checked : value;
      paintPreview();
    });
    body.addEventListener('submit', event => {
      event.preventDefault();
      if (!draft || validate()) return;
      const { id, name, type, fixtureId, width, depth, height, active, color, shelves } = draft;
      const record = { id: id ?? `equipment-local-${Date.now()}`, name: name.trim(), type, fixtureId, width: Number(width), depth: Number(depth), height: Number(height), active, color,
        shelves: shelves.map(shelf => ({ ...shelf, elevation: Number(shelf.elevation) })) };
      const prior = fixtureId && linkedEquipment(fixtureId);
      if (prior && prior !== opened) prior.fixtureId = '';
      if (!id) equipment.push(record);
      else equipment[equipment.indexOf(opened)] = record;
      opened = record;
      draft = null;
      notice = savedMessage(ctx, `${record.name} saved.`);
      paint();
      body.querySelector('h1').focus();
    });
    body.addEventListener('keydown', event => {
      if (!draft || event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      cancelDraft();
    });
    paint();
  };
})();
