(() => {
  'use strict';

  const model = window.ShelfModel;
  const areas = (window.ShelfAreas ||= {});
  const publications = [];
  const events = [];
  const sendDrafts = new Map();
  const controlView = { status: '', store: '', query: '', group: 'store' };
  const reportView = { tab: 'layout', store: '', dimension: 'fixture', scope: 'saved', metric: 'turnover' };
  const status = {
    unsent: 'Not sent', scheduled: 'Scheduled for sending', sent: 'Sent for execution',
    review: 'For check', returned: 'Returned for execution', confirmed: 'Confirmed', cancelled: 'Cancelled'
  };
  const next = {
    release: { scheduled: 'sent' }, cancel: { scheduled: 'cancelled' },
    submit: { sent: 'review', returned: 'review' }, return: { review: 'returned' }, confirm: { review: 'confirmed' }
  };
  const actionLabels = {
    release: 'Released to local Layout', cancel: 'Local schedule cancelled', submit: 'Proof submitted for review',
    return: 'Proof returned for correction', confirm: 'Execution confirmed'
  };
  const now = () => Date.now();
  const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const dateLabel = timestamp => new Date(timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  function localDate() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function freeze(value) {
    if (value && typeof value === 'object') {
      for (const part of Object.values(value)) freeze(part);
      Object.freeze(value);
    }
    return value;
  }

  function savedPlan(fixture) {
    const { saved } = model.doc(fixture.id);
    const store = model.stores.find(item => item.id === fixture.storeId);
    const skus = Object.fromEntries([...new Set(saved.placements.map(p => p.sku))].map(id => [id, model.products.find(p => p.id === id)]));
    return { fixture, store, revision: saved.revision, placements: saved.placements, skus };
  }

  function positionRows(plan) {
    const shelves = new Map(model.frontShelves(plan.fixture).map(shelf => [shelf.id, shelf]));
    return plan.placements.map(placement => {
      const sku = plan.skus[placement.sku];
      return {
        ...placement, sku, shelf: shelves.get(placement.shelfId),
        span: (placement.turned ? sku.depth : sku.width) * placement.facings, units: placement.facings * placement.rows
      };
    }).sort((a, b) => b.shelf.baseline - a.shelf.baseline || a.x - b.x || a.y - b.y);
  }

  function currentPublications() {
    const byFixture = new Map();
    for (const item of publications) {
      if (item.state !== 'cancelled' && item.state !== 'scheduled') byFixture.set(item.plan.fixture.id, item);
    }
    return byFixture;
  }

  function record(item, title, actor, route, note = '') {
    events.unshift({ publicationId: item.id, title, actor, route, note, at: now(), state: item.state, read: false });
  }

  function elapsed(item) {
    return item.timeMs + (item.startedAt === null ? 0 : now() - item.startedAt);
  }

  function stopClock(item) {
    item.timeMs = elapsed(item);
    item.startedAt = null;
  }

  function duration(ms) {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
  }

  function transition(item, action, note = '') {
    const state = next[action][item.state];
    if (!state) return false;
    if (action === 'release' && (item.sendDate > localDate() || scheduledRecipientChanged(item))) return false;
    if (action === 'submit') {
      if (!item.draft.evidence || !item.draft.compared || item.draft.issue) return false;
      stopClock(item);
      item.proofs.push(freeze({ ...item.draft, at: now(), attempt: item.proofs.length + 1, timeMs: item.timeMs }));
      item.draft = newProof();
    }
    if (action === 'return' && !note.trim()) return false;
    if (action === 'return') item.correction = note.trim();
    item.state = state;
    const managerAction = action === 'submit';
    record(item, actionLabels[action], managerAction ? item.manager : 'Local reviewer', state === 'sent' || state === 'returned' ? 'layout' : 'control', note);
    return true;
  }

  function newProof(alpha = 65) {
    return { evidence: null, alpha, compared: false, issue: '', note: '' };
  }

  const go = (label, route, value = '', primary = false, tab = '') =>
    `<button type="button" class="ex-button${primary ? ' ex-primary' : ''}" data-ex-go="${route}" data-ex-id="${e(value)}" data-ex-tab="${e(tab)}">${e(label)}</button>`;
  const action = (label, name, primary = false, disabled = false) =>
    `<button type="button" class="ex-button${primary ? ' ex-primary' : ''}" data-ex-action="${name}"${disabled ? ' disabled' : ''}>${e(label)}</button>`;
  const chip = state => `<span class="ex-status ex-${state}">${status[state]}</span>`;
  const blank = (title, text, actions = '') => `<div class="ex-empty"><h2>${e(title)}</h2><p>${e(text)}</p>${actions}</div>`;
  const meta = pairs => `<dl class="ex-meta">${pairs.map(([label, value]) => `<div><dt>${e(label)}</dt><dd>${e(value)}</dd></div>`).join('')}</dl>`;
  const select = (name, label, values, selected) => `<label class="ex-field">${e(label)}<select name="${name}">${values.map(([value, title]) => `<option value="${e(value)}"${value === selected ? ' selected' : ''}>${e(title)}</option>`).join('')}</select></label>`;
  const storeOptions = () => [['', 'All stores'], ...model.stores.map(store => [store.id, store.name])];
  const tabs = (label, entries, current) => `<nav class="ex-tabs" aria-label="${e(label)}">${entries.map(([value, title]) => `<button type="button" class="ex-button" data-ex-view="${value}"${value === current ? ' aria-current="page"' : ''}>${e(title)}</button>`).join('')}</nav>`;
  const table = (headers, body) => `<div class="ex-table-scroll" tabindex="0" role="region" aria-label="${e(headers[0])} table"><table><thead><tr>${headers.map(header => `<th scope="col">${e(header)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
  const cells = values => `<tr>${values.map(value => `<td>${e(value)}</td>`).join('')}</tr>`;
  const fileStem = plan => `${plan.fixture.id}-r${plan.revision}`;

  function mount(root, ctx, area, title, scope, body, tools = '') {
    root.innerHTML = `<section class="shelf-ex shelf-ex-${area}"><header class="ex-header"><div><p class="ex-scope">${e(scope)}</p><h1>${e(title)}</h1></div><div class="ex-actions">${tools}</div></header>${body}</section>`;
    const page = root.firstElementChild;
    page.addEventListener('click', event => {
      const button = event.target.closest('[data-ex-go]');
      if (!button) return;
      const { exGo: route, exId: id, exTab: tab } = button.dataset;
      const publication = route === 'layout' || route === 'control' || (route === 'paper' && id.startsWith('pub-'));
      const params = id ? { [publication ? 'publicationId' : 'fixtureId']: id } : {};
      if (tab) params.tab = tab;
      ctx.go(route, params);
    });
    return page;
  }

  function answer(page, message, field) {
    page.querySelector('.ex-error').textContent = message;
    field?.focus();
  }

  function listen(page, handlers) {
    page.addEventListener('click', event => {
      const key = event.target.closest('[data-ex-action]')?.dataset.exAction;
      if (key) handlers[key]?.();
    });
  }

  function download(name, mime, content) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function csv(name, headers, rows) {
    const quote = value => {
      let text = String(value ?? '');
      if (typeof value === 'string' && /^\s*[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    download(`${name}.csv`, 'text/csv;charset=utf-8', '\uFEFF' + [headers, ...rows].map(row => row.map(quote).join(',')).join('\r\n'));
  }

  function positionCsv(plan, item) {
    const stem = item ? `${fileStem(plan)}-${item.id}` : fileStem(plan);
    csv(`${stem}-positions`, ['Store plan', 'Fixture', 'Publication', 'Revision', 'Shelf', 'Placement ID', 'SKU', 'Product', 'X from left mm', 'Y from rear mm', 'Facings', 'Rows', 'Units', 'Turned', 'Span mm', 'SKU width mm', 'SKU depth mm', 'SKU height mm'],
      positionRows(plan).map(p => [plan.store?.name, plan.fixture.name, item?.id, plan.revision, p.shelf.name, p.id, p.sku.id, p.sku.name, p.x, p.y, p.facings, p.rows, p.units, p.turned ? 'yes' : 'no', p.span, p.sku.width, p.sku.depth, p.sku.height]));
  }

  function drawing(plan, { mask = false, sample = false, shifted = false, interactive = false, paper = false } = {}) {
    const { fixture } = plan;
    const left = 72;
    const span = 586;
    const unit = span / fixture.width;
    const shelves = model.frontShelves(fixture).toReversed();
    const upper = shelves[0];
    const verticalScale = 0.23;
    const rackHeight = (upper.baseline + upper.height) * verticalScale;
    const height = 80 + rackHeight;
    const top = 30;
    const floor = top + rackHeight;
    const rows = positionRows(plan);
    let content = mask ? '' : `<rect width="720" height="${height}" fill="${sample ? '#c5b8a9' : '#f8f9f8'}"/><rect x="${left}" y="${top}" width="${span}" height="${rackHeight}" fill="${sample ? '#776d65' : '#fff'}"/>`;
    for (const shelf of shelves) {
      const base = floor - shelf.baseline * verticalScale;
      content += `<path d="M${left} ${base}H${left + span}" stroke="${mask ? '#ff6a24' : sample ? '#504439' : '#4e555a'}" stroke-width="${sample ? 8 : 2}"/>`;
      if (!sample) content += `<text x="${left - 8}" y="${base - 8}" text-anchor="end" font-size="13" fill="${mask ? '#7e2e06' : '#454d51'}">${e(shelf.id)}</text>`;
      for (const row of rows.filter(p => p.shelf.id === shelf.id)) {
        const x = left + (row.x + (shifted && shelf === upper ? fixture.width * 0.055 : 0)) * unit;
        const w = row.span * unit;
        const h = row.sku.height * verticalScale;
        const y = base - h;
        const pack = w / row.facings;
        const color = /^#[0-9a-f]{3,8}$/i.test(row.sku.color) ? row.sku.color : '#769b9d';
        if (interactive) content += `<g tabindex="0" role="button" aria-pressed="false" aria-label="${e(`${row.sku.name}, ${shelf.name}, ${row.facings} facings`)}" data-ex-placement="${e(row.id)}" data-ex-sku="${e(row.sku.id)}">`;
        for (let facing = 0; facing < row.facings; facing++) {
          const px = x + pack * facing;
          content += `<rect x="${px}" y="${y}" width="${Math.max(1, pack - 1)}" height="${h}" rx="${sample ? 3 : 0}" fill="${mask ? 'none' : color}" stroke="${mask ? '#ff6a24' : '#30383c'}" stroke-width="${mask ? 1.5 : 0.65}"/>`;
          if (sample) content += `<path d="M${px + pack * 0.15} ${y + h * 0.64}h${pack * 0.7}" stroke="#fcf4de" stroke-width="3" opacity=".7"/>`;
        }
        if (!mask && !sample && w >= 33) content += `<text x="${x + w / 2}" y="${base - 6}" text-anchor="middle" font-size="${Math.min(11, w / (row.sku.id.length * 0.66 + 1))}" font-weight="650" stroke="#fff" stroke-width="3" paint-order="stroke" fill="#111">${e(row.sku.id)}</text>`;
        if (interactive) content += '</g>';
      }
    }
    content += `<rect x="${left}" y="${top}" width="${span}" height="${rackHeight}" fill="none" stroke="${mask ? '#ff6a24' : '#454d51'}" stroke-width="${mask ? 3 : 2}"/>`;
    const footer = sample ? `Deterministic sample · ${shifted ? `${upper.name} shifted · ` : ''}not a store photo` : `${fixture.width} mm wide · front schematic`;
    if (!mask) content += `<text x="365" y="${height - 17}" text-anchor="middle" fill="#30383c" font-size="13">${e(footer)}</text>`;
    const viewport = paper ? 'x="48" y="146" width="720" height="525" preserveAspectRatio="xMidYMin meet"' : `width="720" height="${height}"`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 ${height}" ${viewport} font-family="Arial,sans-serif" role="${interactive ? 'group' : 'img'}" aria-label="${e(`${fixture.name} ${mask ? 'position mask' : sample ? 'sample shelf evidence' : 'front drawing'}`)}">${content}</svg>`;
  }

  function sheet(plan, item) {
    const header = `${plan.store?.name ?? 'Unassigned store'} · ${item ? `${item.id} · ${status[item.state]}` : 'Saved document'} · Revision ${plan.revision}`;
    const front = drawing(plan, { paper: true });
    const skus = Object.values(plan.skus);
    const legendY = 703;
    const legend = skus.slice(0, 16).map((sku, index) => {
      const x = 48 + index % 2 * 354;
      const y = legendY + Math.floor(index / 2) * 20;
      const label = `${sku.id.toUpperCase()} · ${sku.name}`;
      return `<text x="${x}" y="${y}" font-size="13">${e(label.length > 46 ? `${label.slice(0, 45)}…` : label)}</text>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 816 1056" width="8.5in" height="11in" font-family="Arial,sans-serif" role="img" aria-label="Print sheet for ${e(plan.fixture.name)}">
      <rect width="816" height="1056" fill="#fff"/>
      <text x="48" y="66" font-size="13" letter-spacing="2">SHELF PLAN / LOCAL PAPER PROOF</text>
      <text x="48" y="102" font-size="30" font-weight="700">${e(plan.fixture.name)}</text>
      <text x="48" y="128" font-size="14">${e(header)}</text>
      ${front}
      ${legend ? `<text x="48" y="${legendY - 21}" font-size="16" font-weight="700">SKU key</text>${legend}` : ''}
      <path d="M48 984H768" stroke="#777"/>
      <text x="48" y="1010" font-size="14">${plan.fixture.width} × ${plan.fixture.depth} mm · ${plan.fixture.shelves.length} shelves</text>
      <text x="48" y="1030" font-size="12">Horizontal scale relative to fixture width. See the position CSV for exact offsets and stock rows.</text>
    </svg>`;
  }

  function positionTable(plan) {
    return table(['Shelf', 'Product / SKU', 'X (mm)', 'Y (mm)', 'Facing × row', 'Units'], positionRows(plan).map(p => cells([p.shelf.name, `${p.sku.name} / ${p.sku.id}`, p.x, p.y, `${p.facings} × ${p.rows}`, p.units])).join(''));
  }

  function eligibility(fixture, store, doc) {
    if (!store || !Number.isFinite(fixture.x) || !Number.isFinite(fixture.y)) return 'Place this planogram on a store plan before sending.';
    if (!store.active) return 'Sending requires an active store plan. Open Store plans to check this placement.';
    if (!store.manager?.trim()) return 'Assign a store manager in Store plans before sending.';
    if (doc.dirty || model.pending(doc)) return 'This planogram has unsaved changes. Save it in the editor before sending.';
    return '';
  }

  function scheduledRecipientChanged(item) {
    const fixture = model.fixtures.find(row => row.id === item.plan.fixture.id);
    const store = model.stores.find(row => row.id === item.plan.store.id);
    return !store?.active || store.manager !== item.manager || fixture?.storeId !== store.id
      || !Number.isFinite(fixture.x) || !Number.isFinite(fixture.y);
  }

  areas.send = (root, ctx) => {
    const fixture = model.fixtures.find(row => row.id === ctx.params.fixtureId);
    if (!fixture) {
      mount(root, ctx, 'send', 'Sending planograms', 'Planograms / Execution', blank('Choose a planogram', 'Select a planogram to see its saved revision and destination.', go('Open Planograms', 'planograms')));
      return;
    }
    const store = model.stores.find(row => row.id === fixture.storeId);
    const doc = model.doc(fixture.id);
    const blocked = eligibility(fixture, store, doc);
    const plan = savedPlan(fixture);
    const today = localDate();
    const draft = sendDrafts.get(fixture.id) ?? { manager: '', sendDate: '', due: '', track: false, notes: '' };
    sendDrafts.set(fixture.id, draft);
    const managers = typeof store?.manager === 'string' && store.manager.trim() ? [[store.manager, store.manager]] : [];
    const page = mount(root, ctx, 'send', 'Sending planograms', 'Planograms / Execution', `<div class="ex-split">
      <aside class="ex-rail">
        <h2>Planogram</h2><div class="ex-rail-current"><strong>${e(fixture.name)}</strong><small>Saved revision ${e(plan.revision)}</small></div>
        <h2>Selected store</h2>${meta([['Store plan', store?.name ?? 'Unassigned'], ['Store format', store?.format ?? '—'], ['Availability', store?.active ? 'Active' : 'Inactive']])}
      </aside>
      <div class="ex-work">
        <div class="ex-heading"><div><h2>${e(fixture.name)}</h2><p>${e(store?.name ?? 'No store plan')} · Saved revision ${e(plan.revision)}</p></div>${go('Review saved paper', 'paper', fixture.id)}</div>
        ${blocked ? `<div class="ex-warning">${e(blocked)}</div><div class="ex-actions">${go('Open editor', 'editor', fixture.id)}${go('Open Store plans', 'stores')}</div>`
          : `<form class="ex-form" novalidate>
            ${select('manager', 'Store manager', [['', 'Select assigned manager'], ...managers], draft.manager)}
            <div class="ex-form-pair">
              <label class="ex-field">Sending date<input type="date" name="sendDate" min="${today}"${draft.due ? ` max="${e(draft.due)}"` : ''} value="${e(draft.sendDate)}"><small>Blank means send now.</small></label>
              <label class="ex-field">Due date<input type="date" name="due" min="${e(draft.sendDate || today)}" value="${e(draft.due)}"><small>Blank means no deadline.</small></label>
            </div>
            <label class="ex-field">Comment for store manager<textarea name="notes" rows="3" maxlength="800">${e(draft.notes)}</textarea></label>
            <label class="ex-check"><input type="checkbox" name="track"${draft.track ? ' checked' : ''}>Enable time tracker</label>
            <p class="ex-note">Publications stay in this session. To send on a future date, record a schedule and release it manually in Control on or after that date. No accounts, messages or background services are connected.</p>
            <p class="ex-error" role="alert"></p>
            <div class="ex-actions"><button class="ex-button ex-primary" type="submit">${draft.sendDate > today ? 'Schedule locally' : 'Send for execution'}</button>${go('Cancel', 'editor', fixture.id)}</div>
          </form>`}
      </div>
    </div>`, go('Back to Planograms', 'planograms'));
    const form = page.querySelector('form');
    if (!form) return;
    const { manager, sendDate, due, notes, track } = form.elements;
    function update() {
      Object.assign(draft, { manager: manager.value, sendDate: sendDate.value, due: due.value, notes: notes.value, track: track.checked });
      due.min = sendDate.value || localDate();
      sendDate.max = due.value;
      form.querySelector('[type=submit]').textContent = sendDate.value > localDate() ? 'Schedule locally' : 'Send for execution';
    }
    form.addEventListener('input', update);
    form.addEventListener('submit', event => {
      event.preventDefault();
      update();
      const target = model.stores.find(row => row.id === fixture.storeId);
      const changed = eligibility(fixture, target, model.doc(fixture.id));
      const baseline = localDate();
      if (changed) return answer(page, changed);
      if (!draft.manager || draft.manager !== target.manager) return answer(page, 'Select the assigned store manager.', manager);
      if (sendDate.validity.badInput || (draft.sendDate && draft.sendDate < baseline)) return answer(page, 'Choose today or a future sending date.', sendDate);
      if (due.validity.badInput || (draft.due && draft.due < (draft.sendDate || baseline))) return answer(page, 'Due date must be on or after the sending date.', due);
      const scheduled = draft.sendDate > baseline;
      const item = {
        id: `pub-${String(publications.length + 1).padStart(3, '0')}`, plan: freeze(structuredClone(savedPlan(fixture))),
        state: scheduled ? 'scheduled' : 'sent', sendDate: draft.sendDate || baseline,
        due: draft.due, manager: draft.manager, notes: draft.notes.trim(), track: draft.track,
        draft: newProof(), proofs: [], correction: '', timeMs: 0, startedAt: null
      };
      publications.push(item);
      record(item, scheduled ? 'Local schedule created' : 'Sent to local Layout', 'Local reviewer', scheduled ? 'control' : 'layout');
      sendDrafts.delete(fixture.id);
      ctx.notify(scheduled ? 'Schedule recorded locally.' : 'Published revision sent to local Layout.');
      ctx.go('control', { publicationId: item.id });
    });
  };

  areas.paper = (root, ctx) => {
    const item = publications.find(row => row.id === ctx.params.publicationId);
    const fixture = model.fixtures.find(row => row.id === ctx.params.fixtureId);
    if (!item && (ctx.params.publicationId || !fixture)) {
      mount(root, ctx, 'paper', 'Paper proof', 'Planograms / Paper', blank('No paper selected', 'Open a saved planogram or a publication to view its paper proof.', go('Planograms', 'planograms')));
      return;
    }
    const plan = item?.plan ?? savedPlan(fixture);
    const svg = sheet(plan, item);
    const scope = item ? `Publication ${item.id}` : 'Saved planogram';
    const page = mount(root, ctx, 'paper', 'Paper proof', `${scope} · Revision ${plan.revision}`, `<div class="ex-paper-work"><figure class="ex-paper-sheet">${svg}</figure><section class="ex-work ex-paper-positions"><h2>Position schedule</h2><p>X starts at the left edge; Y starts at the rear edge. Download the full schedule for orientation and package dimensions.</p>${positionTable(plan)}</section></div>`, `${action('Download SVG', 'svg', true)}${action('Print sheet', 'print')}${action('Download position CSV', 'csv')}${item ? go('Open Control', 'control', item.id) : go('Back to editor', 'editor', fixture.id)}`);
    listen(page, { svg: () => download(`${fileStem(plan)}${item ? `-${item.id}` : ''}-paper.svg`, 'image/svg+xml;charset=utf-8', svg), print: () => window.print(), csv: () => positionCsv(plan, item) });
  };

  function proofFigure(plan, proof) {
    const evidence = proof.evidence;
    return `<figure class="ex-proof"><div class="ex-compare">${evidence?.kind === 'upload' ? `<img src="${e(evidence.url)}" alt="${e(evidence.name)}">` : evidence ? drawing(plan, { sample: true, shifted: evidence.kind === 'shifted' }) : '<div class="ex-proof-empty">Choose a local image or create sample evidence.</div>'}<div class="ex-mask" style="opacity:${proof.alpha / 100}">${drawing(plan, { mask: true })}</div></div><figcaption>${e(evidence?.name ?? 'Published fixture mask')} · <span data-ex-alpha-caption>${proof.alpha}%</span> mask</figcaption></figure>`;
  }

  function readImage(file) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return Promise.reject(new Error('Choose a PNG, JPEG or WebP image.'));
    if (file.size > 12 * 1024 * 1024) return Promise.reject(new Error('Choose an image smaller than 12 MB.'));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      const fail = () => reject(new Error('This image could not be opened. Choose another file.'));
      reader.onerror = fail;
      reader.onload = () => {
        const image = new Image();
        image.onload = () => resolve({ kind: 'upload', name: file.name, url: reader.result });
        image.onerror = fail;
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function historyFor(item, managerOnly = false) {
    const rows = events.filter(event => event.publicationId === item.id && (!managerOnly || event.route === 'layout' || event.actor === item.manager || event.state === 'confirmed'));
    return `<ol class="ex-history">${rows.map(event => `<li><div><strong>${e(event.title)}</strong><span>${e(event.actor)} · ${e(dateLabel(event.at))}</span></div>${event.note ? `<p>${e(event.note)}</p>` : ''}</li>`).join('')}</ol>`;
  }

  function publicationFacts(item) {
    return meta([['Store plan', item.plan.store.name], ['Store manager', item.manager], ['Sending date', item.sendDate], ['Due date', item.due || 'No deadline'], ['Tracked time', item.track ? duration(elapsed(item)) : 'Not enabled']]);
  }

  function layoutList(root, ctx) {
    const jobs = publications.filter(item => !['scheduled', 'cancelled'].includes(item.state)).slice().reverse();
    const entries = [['dashboard', 'Dashboard'], ['records', 'Planograms']];
    const view = ctx.params.tab === 'records' ? 'records' : 'dashboard';
    const counts = [['sent', 'For execution'], ['returned', 'Returned'], ['review', 'Awaiting check'], ['confirmed', 'Confirmed']];
    const page = mount(root, ctx, 'layout', 'Layout', 'Local store manager', `${tabs('Layout sections', entries, view)}<div class="ex-work">${view === 'dashboard' ? `<h2>Work at the store</h2><div class="ex-counts">${counts.map(([id, title]) => `<button type="button" class="ex-count" data-ex-filter="${id}"><span>${e(title)}</span><strong>${jobs.filter(item => item.state === id).length}</strong></button>`).join('')}</div>` : '<h2>Assigned planograms</h2>'}${jobs.length ? `<label class="ex-field ex-search">Search by planogram, store or SKU<input type="search"></label><div class="ex-records"></div>` : blank('No local assignments', 'Send a saved revision to a manager to open it here.')}<p class="ex-note">Local manager view. No account, device camera or store system is connected.</p></div>`);
    const list = page.querySelector('.ex-records');
    if (!list) return;
    let filter = '';
    function paint() {
      const query = page.querySelector('input').value.trim().toLowerCase();
      const rows = jobs.filter(item => (!filter || item.state === filter) && [item.plan.fixture.name, item.plan.store.name, ...Object.values(item.plan.skus).flatMap(p => [p.id, p.name])].some(value => value.toLowerCase().includes(query)));
      list.innerHTML = rows.length ? rows.map(item => `<article class="ex-record"><div><strong>${e(item.plan.fixture.name)}</strong><small>${e(item.plan.store.name)} · ${e(item.manager)} · ${item.id} / r${item.plan.revision}</small></div>${chip(item.state)}${go('Open planogram', 'layout', item.id)}</article>`).join('') : blank('No matching planograms', 'Change the search or select the active status to clear it.');
    }
    paint();
    page.querySelector('input').addEventListener('input', paint);
    page.addEventListener('click', event => {
      const statusButton = event.target.closest('[data-ex-filter]');
      const tab = event.target.closest('[data-ex-view]')?.dataset.exView;
      if (tab) ctx.go('layout', { tab });
      if (!statusButton) return;
      filter = filter === statusButton.dataset.exFilter ? '' : statusButton.dataset.exFilter;
      page.querySelectorAll('[data-ex-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.exFilter === filter)));
      paint();
    });
  }

  areas.layout = (root, ctx) => {
    const item = publications.find(row => row.id === ctx.params.publicationId && !['scheduled', 'cancelled'].includes(row.state));
    if (!item) return layoutList(root, ctx);
    const plan = item.plan;
    const entries = [['dashboard', 'Dashboard'], ['planogram', 'Planogram'], ['equipment', 'Equipment'], ['proof', 'Photoreports']];
    const view = entries.some(([id]) => id === ctx.params.tab) ? ctx.params.tab : 'dashboard';
    const draft = item.draft;
    const editable = ['sent', 'returned'].includes(item.state);
    const prior = item.proofs.at(-1);
    const openProof = go(editable ? 'Execute planogram' : 'Open photoreports', 'layout', item.id, editable, 'proof');
    let body;
    if (view === 'equipment') {
      body = `<h2>Equipment and positions</h2>${meta([['Width', `${plan.fixture.width} mm`], ['Depth', `${plan.fixture.depth} mm`], ['Shelves', plan.fixture.shelves.length], ['Zone', plan.fixture.zone || '—']])}${positionTable(plan)}<div class="ex-actions">${action('Download position CSV', 'csv')}${openProof}</div>`;
    } else if (view === 'planogram') {
      const skus = Object.values(plan.skus);
      body = `<div class="ex-heading">
          <div><h2>Published front layout</h2><p>Revision ${plan.revision} · ${e(plan.fixture.zone || plan.store.name)}</p></div>
          ${go('Paper proof', 'paper', item.id)}
        </div>
        <div class="ex-drawing">${drawing(plan, { interactive: true })}</div>
        ${skus.length ? select('sku', 'Inspect placed product', [['', 'Choose a SKU'], ...skus.map(p => [p.id, `${p.name} · ${p.id}`])], '') : ''}
        <div data-ex-product></div><div class="ex-actions">${openProof}</div>`;
    } else if (view === 'proof') {
      const canCompare = draft.evidence && !draft.issue;
      const proofHistory = item.proofs.slice().reverse();
      body = `<div class="ex-heading">
          <div><h2>Photoreports</h2><p>Compare the evidence against the published fixture mask.</p></div>${chip(item.state)}
        </div>
        ${item.correction ? `<div class="ex-warning"><strong>Reviewer correction</strong><p>${e(item.correction)}</p></div>` : ''}
        ${editable ? `${proofFigure(plan, draft)}
          <div class="ex-proof-tools">
            <label class="ex-field">Mask opacity <output>${draft.alpha}%</output><input type="range" min="50" max="90" value="${draft.alpha}" aria-label="Mask opacity"></label>
            <label class="ex-field">Add local image<input type="file" accept="image/png,image/jpeg,image/webp"${draft.issue ? ' disabled' : ''}></label>
          </div>
          <div class="ex-actions">${action('Use sample evidence', 'sample', false, Boolean(draft.issue))}${action('Use shifted sample', 'shifted', false, Boolean(draft.issue))}</div>
          <p class="ex-note">The sample is a drawing, not a photo. Uploaded images stay in this session. Adjust opacity and confirm your comparison before submitting.</p>
          <form class="ex-form" novalidate>
            <label class="ex-field">Proof note<textarea name="note" rows="2" maxlength="800" placeholder="Describe a problem or what you corrected.">${e(draft.note)}</textarea></label>
            <div class="ex-actions">${action(draft.issue ? 'Retry proof' : 'Record an issue', draft.issue ? 'retry' : 'issue', false, !draft.evidence && !draft.issue)}</div>
            ${draft.issue ? `<div class="ex-warning"><strong>Proof paused</strong><p>${e(draft.issue)}</p><p>Retry to replace the evidence. The issue stays in the activity log.</p></div>` : ''}
            <label class="ex-check"><input type="checkbox" name="compared"${draft.compared ? ' checked' : ''}${canCompare ? '' : ' disabled'}>I compared the evidence and mask at the chosen opacity.</label>
            <p class="ex-error" role="alert"></p>
            <div class="ex-actions"><button type="submit" class="ex-button ex-primary"${canCompare && draft.compared ? '' : ' disabled'}>${prior ? 'Resubmit proof' : 'Submit proof'}</button></div>
          </form>` : `<h3>Submitted proof ${prior.attempt}</h3>${proofFigure(plan, prior)}${prior.note ? `<p class="ex-note">${e(prior.note)}</p>` : ''}`}
        ${proofHistory.length ? `<details class="ex-history-details"><summary>Proof history (${proofHistory.length})</summary>
          ${proofHistory.map(proof => `<details><summary>Attempt ${proof.attempt} · ${e(dateLabel(proof.at))}</summary>${proofFigure(plan, proof)}${proof.note ? `<p>${e(proof.note)}</p>` : ''}</details>`).join('')}
        </details>` : ''}
        <h3>Activity</h3>${historyFor(item, true)}`;
    } else {
      body = `<div class="ex-heading"><div><h2>Execution brief</h2><p>${e(plan.fixture.zone || plan.store.name)} · ${item.id} / r${plan.revision}</p></div>${chip(item.state)}</div>${publicationFacts(item)}${item.notes ? `<div class="ex-instruction"><h3>Comment from the sender</h3><p>${e(item.notes)}</p></div>` : ''}${item.correction ? `<div class="ex-warning"><strong>Reviewer correction</strong><p>${e(item.correction)}</p></div>` : ''}<div class="ex-actions">${openProof}${go('View planogram', 'layout', item.id, false, 'planogram')}</div><h3>Activity</h3>${historyFor(item, true)}`;
    }
    const clock = item.track && editable ? `<div class="ex-clock"><span>Local time tracker <output aria-live="off">${duration(elapsed(item))}</output></span>${action(item.startedAt === null ? (item.timeMs ? 'Resume timer' : 'Start timer') : 'Pause timer', 'timer')}</div>` : '';
    const page = mount(root, ctx, 'layout', plan.fixture.name, `Layout / Local store manager · ${item.manager}`, `<div class="ex-split"><aside class="ex-rail"><h2>Assignment</h2><div class="ex-rail-current"><strong>${e(plan.store.name)}</strong><small>${item.id} · Revision ${plan.revision}</small></div><p>Published snapshot. Editing the source planogram does not change this assignment.</p>${clock}</aside><div class="ex-work">${tabs('Assignment sections', entries, view)}${body}</div></div>`, go('Assigned planograms', 'layout', '', false, 'records'));
    page.addEventListener('click', event => {
      const button = event.target.closest('[data-ex-view]');
      if (button) ctx.go('layout', { publicationId: item.id, tab: button.dataset.exView });
    });
    const skuPicker = page.querySelector('select[name=sku]');
    if (skuPicker) {
      const inspected = page.querySelector('[data-ex-product]');
      const placements = page.querySelectorAll('[data-ex-placement]');
      function inspect(id, placementId) {
        skuPicker.value = id;
        const sku = plan.skus[id];
        const matching = positionRows(plan).filter(row => row.sku.id === id && (!placementId || row.id === placementId));
        placements.forEach(mark => mark.setAttribute('aria-pressed', String(mark.dataset.exSku === id && (!placementId || mark.dataset.exPlacement === placementId))));
        inspected.innerHTML = sku ? `${meta([['Product', sku.name], ['Brand', sku.brand], ['Category', sku.category], ['SKU', sku.id], ['Package W × D × H', `${sku.width} × ${sku.depth} × ${sku.height} mm`]])}${table(['Shelf', 'X (mm)', 'Y (mm)', 'Facing × row'], matching.map(row => cells([row.shelf.name, row.x, row.y, `${row.facings} × ${row.rows}`])).join(''))}` : '';
      }
      skuPicker.addEventListener('change', () => inspect(skuPicker.value));
      placements.forEach(mark => {
        const pick = () => inspect(mark.dataset.exSku, mark.dataset.exPlacement);
        mark.addEventListener('click', pick);
        mark.addEventListener('keydown', event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          pick();
        });
      });
    }
    let mounted = true;
    let read = 0;
    const form = page.querySelector('form');
    const setEvidence = (kind, name) => {
      draft.evidence = { kind, name };
      draft.compared = false;
      ctx.refresh();
      root.querySelector('input[type=range]')?.focus();
    };
    listen(page, {
      csv: () => positionCsv(plan, item),
      timer: () => {
        if (item.startedAt === null) item.startedAt = now();
        else stopClock(item);
        ctx.refresh();
      },
      sample: () => setEvidence('sample', 'Sample evidence · aligned'),
      shifted: () => setEvidence('shifted', 'Sample evidence · top shelf shifted'),
      issue: () => {
        const note = draft.note.trim();
        if (!note) return answer(page, 'Describe the evidence problem in the proof note first.', form.elements.note);
        draft.issue = note;
        draft.compared = false;
        record(item, 'Proof issue reported', item.manager, 'layout', note);
        ctx.refresh();
      },
      retry: () => {
        item.draft = newProof(draft.alpha);
        record(item, 'Proof retried', item.manager, 'layout');
        ctx.refresh();
        root.querySelector('input[type=file]')?.focus();
      }
    });
    const tick = clock && item.startedAt !== null ? setInterval(() => { page.querySelector('.ex-clock output').textContent = duration(elapsed(item)); }, 1000) : null;
    if (form) {
      let readingImage = false;
      const enabled = () => { form.querySelector('[type=submit]').disabled = readingImage || !draft.evidence || !draft.compared || Boolean(draft.issue); };
      form.elements.note.addEventListener('input', () => { draft.note = form.elements.note.value; });
      form.elements.compared.addEventListener('change', () => { draft.compared = form.elements.compared.checked; enabled(); });
      page.querySelector('input[type=range]').addEventListener('input', event => {
        draft.alpha = Number(event.target.value);
        draft.compared = false;
        form.elements.compared.checked = false;
        enabled();
        page.querySelector('.ex-mask').style.opacity = draft.alpha / 100;
        page.querySelector('.ex-proof-tools output').textContent = `${draft.alpha}%`;
        page.querySelector('[data-ex-alpha-caption]').textContent = `${draft.alpha}%`;
      });
      page.querySelector('input[type=file]').addEventListener('change', async event => {
        const input = event.target;
        const file = input.files[0];
        if (!file) return;
        const token = ++read;
        readingImage = true;
        draft.compared = false;
        form.elements.compared.checked = false;
        form.elements.compared.disabled = true;
        enabled();
        try {
          const evidence = await readImage(file);
          if (!mounted || token !== read) return;
          draft.evidence = evidence;
          ctx.refresh();
          root.querySelector('input[type=range]')?.focus();
        } catch (error) {
          if (!mounted || token !== read) return;
          readingImage = false;
          form.elements.compared.disabled = !draft.evidence || Boolean(draft.issue);
          enabled();
          answer(page, error.message, input);
        }
      });
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (readingImage || !transition(item, 'submit')) return answer(page, 'Add evidence and complete the mask comparison first.');
        ctx.notify(item.proofs.length > 1 ? 'Revised proof submitted to local Control.' : 'Proof submitted to local Control.');
        ctx.refresh();
      });
    }
    return () => {
      mounted = false;
      clearInterval(tick);
    };
  };

  function controlRows() {
    const current = currentPublications();
    const rows = model.fixtures.filter(fixture => !current.has(fixture.id)).map(fixture => ({
      state: 'unsent', fixture, store: model.stores.find(store => store.id === fixture.storeId)
    }));
    return rows.concat(publications.slice().reverse().map(item => ({ state: item.state, fixture: item.plan.fixture, store: item.plan.store, item })));
  }

  function overdue(item) {
    return item?.due && item.due < localDate() && ['sent', 'returned'].includes(item.state);
  }

  const controlHeaders = ['Planogram', 'Store plan', 'Publication', 'Revision', 'Status', 'Manager', 'Sending date', 'Due date', 'Overdue', 'Time tracking', 'Tracked seconds', 'Proof attempts'];
  function controlValues(row) {
    const item = row.item;
    return [row.fixture.name, row.store?.name, item?.id, item?.plan.revision, status[row.state], item?.manager, item?.sendDate, item?.due, overdue(item) ? 'yes' : 'no', item ? (item.track ? 'yes' : 'no') : '', item?.track ? Math.floor(elapsed(item) / 1000) : '', item?.proofs.length];
  }

  function storeEfficiency(rows) {
    const stages = ['sent', 'review', 'returned', 'confirmed'];
    const byStore = Map.groupBy(rows.filter(row => stages.includes(row.state)), row => row.store.name);
    if (!byStore.size) return '';
    const scale = Math.max(...[...byStore.values()].map(items => items.length));
    const legend = stages.map(key => chip(key)).join(' ');
    const bars = [...byStore].map(([name, items]) => {
      const segments = stages.map(key => {
        const count = items.filter(item => item.state === key).length;
        return count ? `<span class="ex-segment ex-${key}" style="width:${count / scale * 100}%" title="${status[key]}: ${count}"><span class="ex-segment-value">${count}</span></span>` : '';
      }).join('');
      const overdueCount = items.filter(row => overdue(row.item)).length;
      return `<div class="ex-chart-row"><strong>${e(name)}</strong><div><div class="ex-segments">${segments}</div><small>${items.length} released${overdueCount ? ` · ${overdueCount} overdue` : ''}</small></div></div>`;
    }).join('');
    return `<figure class="ex-chart"><figcaption>Store efficiency · Released publications</figcaption><div>${legend}</div>${bars}</figure>`;
  }

  function controlList(root, ctx) {
    const keys = Object.keys(status);
    const state = controlView;
    const page = mount(root, ctx, 'control', 'Execution control', 'Local reviewer', `<div class="ex-work"><div class="ex-filters"><label class="ex-field">Search planogram or store<input type="search" value="${e(state.query)}"></label>${select('store', 'Store plan', storeOptions(), state.store)}${select('group', 'Summary by', [['store', 'Store plan'], ['fixture', 'Planogram']], state.group)}</div><div class="ex-counts" data-ex-counts></div><div data-ex-summary></div><div data-ex-records></div><p class="ex-note">Counts include each local publication version and planograms that have not been sent. Scheduled publications need manual release; reviewer and manager are separate views, not account permissions.</p></div>`, action('Download Control CSV', 'csv'));
    const source = controlRows();
    function chosen() {
      const query = state.query.toLowerCase().trim();
      return source.filter(row => (!state.store || row.store?.id === state.store) && `${row.fixture.name} ${row.store?.name ?? ''} ${row.item?.id ?? ''}`.toLowerCase().includes(query));
    }
    function paint() {
      const rows = chosen();
      const counts = page.querySelector('[data-ex-counts]');
      counts.innerHTML = keys.filter(key => key !== 'cancelled' || rows.some(row => row.state === key)).map(key => `<button type="button" class="ex-count ex-${key}" data-ex-view="${key}" aria-pressed="${key === state.status}"><span>${status[key]}</span><strong>${rows.filter(row => row.state === key).length}</strong></button>`).join('');
      const groups = Map.groupBy(rows, row => state.group === 'store' ? row.store?.name ?? 'Unassigned' : row.fixture.name);
      const summary = [...groups].map(([name, members]) => {
        const live = members.filter(row => ['sent', 'review', 'returned', 'confirmed'].includes(row.state));
        const count = key => members.filter(row => row.state === key).length;
        return cells([name, members.length, count('unsent'), count('scheduled'), count('sent'), live.filter(row => overdue(row.item)).length, count('review'), count('returned'), count('confirmed')]);
      }).join('');
      page.querySelector('[data-ex-summary]').innerHTML = `${storeEfficiency(rows)}<h2>Execution by ${state.group === 'store' ? 'store plan' : 'planogram'}</h2>${table([state.group === 'store' ? 'Store plan' : 'Planogram', 'Records', 'Not sent', 'Scheduled', 'Sent', 'Overdue', 'For check', 'Returned', 'Confirmed'], summary)}`;
      const results = rows.filter(row => !state.status || row.state === state.status);
      page.querySelector('[data-ex-records]').innerHTML = `<div class="ex-heading"><h2>${e(status[state.status] ?? 'All execution records')}</h2><span>${results.length} records</span></div>${results.length ? results.map(row => `<article class="ex-record"><div><strong>${e(row.fixture.name)}</strong><small>${e(row.store?.name ?? 'Unassigned')}${row.item ? ` · ${row.item.id} / r${row.item.plan.revision} · ${e(row.item.manager)}` : ''}</small></div><div>${chip(row.state)}${overdue(row.item) ? ' <span class="ex-overdue">Overdue</span>' : ''}</div>${row.item ? go(row.state === 'review' ? 'Review proof' : 'Open record', 'control', row.item.id) : go('Send for execution', 'send', row.fixture.id)}</article>`).join('') : blank('No matching records', 'Change the store, search or status selection.')}`;
    }
    paint();
    page.querySelector('input').addEventListener('input', event => { state.query = event.target.value; paint(); });
    page.querySelectorAll('select').forEach(input => input.addEventListener('change', () => { state[input.name] = input.value; paint(); }));
    page.addEventListener('click', event => {
      const button = event.target.closest('[data-ex-view]');
      if (!button) return;
      state.status = state.status === button.dataset.exView ? '' : button.dataset.exView;
      paint();
      page.querySelector(`[data-ex-view="${button.dataset.exView}"]`)?.focus();
    });
    listen(page, { csv: () => csv('shelf-plan-control', controlHeaders, chosen().filter(row => !state.status || row.state === state.status).map(controlValues)) });
  }

  areas.control = (root, ctx) => {
    const item = publications.find(row => row.id === ctx.params.publicationId);
    if (!item) return controlList(root, ctx);
    const plan = item.plan;
    const proof = item.proofs.at(-1);
    const scheduled = item.state === 'scheduled';
    const review = item.state === 'review';
    const changedRecipient = scheduled && scheduledRecipientChanged(item);
    const page = mount(root, ctx, 'control', 'Execution control', 'Local reviewer', `<div class="ex-split">
      <aside class="ex-rail">
        <h2>Publication</h2>
        <div class="ex-rail-current"><strong>${e(plan.fixture.name)}</strong><small>${item.id} · Revision ${e(plan.revision)}</small></div>
        ${publicationFacts(item)}
        <div class="ex-actions">${go('Open paper proof', 'paper', item.id)}${!['scheduled', 'cancelled'].includes(item.state) ? go('Open manager view', 'layout', item.id) : ''}</div>
      </aside>
      <div class="ex-work">
        <div class="ex-heading"><h2>${proof ? `Submitted proof ${proof.attempt}` : e(plan.fixture.name)}</h2><div>${chip(item.state)}${overdue(item) ? ' <span class="ex-overdue">Overdue</span>' : ''}</div></div>
        ${item.notes ? `<div class="ex-instruction"><h3>Comment for store manager</h3><p>${e(item.notes)}</p></div>` : ''}
        ${proof ? `${proofFigure(plan, proof)}
          ${meta([['Submitted', dateLabel(proof.at)], ['Tracked at submission', item.track ? duration(proof.timeMs) : 'Not enabled']])}
          ${proof.note ? `<div class="ex-instruction"><h3>Manager proof note</h3><p>${e(proof.note)}</p></div>` : ''}
          <div class="ex-actions">${action('Download submitted evidence', 'evidence')}</div>`
          : `<div class="ex-drawing">${drawing(plan)}</div>`}
        ${scheduled ? `<p class="ex-note">Release manually on or after ${e(item.sendDate)}. No background sending service runs.</p>
          ${changedRecipient ? '<div class="ex-warning">The store placement or manager assignment has changed. Cancel this schedule and choose a current destination on the sending page.</div>' : ''}
          <div class="ex-actions">${action('Release to local Layout', 'release', true, changedRecipient || item.sendDate > localDate())}${action('Cancel local schedule', 'cancel')}</div>` : ''}
        ${review ? `<form class="ex-form">
          <label class="ex-field">Correction note<textarea name="correction" rows="3" maxlength="800" placeholder="Name the shelf or product, and say what needs to change."></textarea></label>
          <p class="ex-error" role="alert"></p>
          <div class="ex-actions">${action('Confirm execution', 'confirm', true)}<button type="submit" class="ex-button">Return for execution</button></div>
        </form>` : ''}
        <h3>Activity</h3>${historyFor(item)}
      </div>
    </div>`, `${go('All execution records', 'control')}${action('Download record CSV', 'csv')}`);
    const finish = (key, note) => {
      if (!transition(item, key, note)) return;
      ctx.notify(actionLabels[key]);
      ctx.refresh();
    };
    const form = page.querySelector('form');
    form?.addEventListener('submit', event => {
      event.preventDefault();
      const field = form.elements.correction;
      if (!field.value.trim()) return answer(page, 'Write which shelf or product needs correction and what to change.', field);
      finish('return', field.value);
    });
    listen(page, {
      confirm: () => finish('confirm'), release: () => finish('release'), cancel: () => finish('cancel'),
      csv: () => csv(`${item.id}-control`, controlHeaders, [controlValues({ fixture: plan.fixture, store: plan.store, state: item.state, item })]),
      evidence: () => {
        const evidence = proof.evidence;
        if (evidence.kind === 'upload') {
          const link = document.createElement('a');
          link.href = evidence.url;
          link.download = evidence.name;
          document.body.append(link);
          link.click();
          link.remove();
        } else {
          download(`${item.id}-proof-${proof.attempt}-sample.svg`, 'image/svg+xml;charset=utf-8', drawing(plan, { sample: true, shifted: evidence.kind === 'shifted' }));
        }
      }
    });
  };

  const receipts = [
    ['north', '2026-11-14', 'N-180', 26, 18, 3], ['north', '2026-11-23', 'N-204', 39, 24, 5],
    ['harbor', '2026-11-17', 'H-182', 21, 15, 4], ['harbor', '2026-11-27', 'H-197', 33, 19, 5],
    ['north', '2026-10-12', 'N-115', 22, 14, 3], ['north', '2026-10-24', 'N-143', 31, 21, 4],
    ['harbor', '2026-10-14', 'H-102', 31, 21, 5], ['harbor', '2026-10-23', 'H-134', 16, 11, 3]
  ];
  const salesMetrics = [['turnover', 'Turnover (USD)'], ['profit', 'Profit (USD)'], ['units', 'Units sold'], ['receipts', 'Receipts']];
  const layoutDimensions = [['fixture', 'Planogram'], ['store', 'Store plan'], ['category', 'Category'], ['brand', 'Brand'], ['sku', 'Product / SKU']];

  function layoutReport(view) {
    const plans = view.scope === 'published'
      ? [...currentPublications().values()].map(item => [item.plan, `${item.id} / r${item.plan.revision}`])
      : model.fixtures.map(fixture => { const plan = savedPlan(fixture); return [plan, `${fixture.name} / r${plan.revision}`]; });
    const groups = new Map();
    let total = 0;
    for (const [plan, revision] of plans) {
      if (view.store && plan.store?.id !== view.store) continue;
      for (const row of positionRows(plan)) {
        const key = { fixture: plan.fixture.name, store: plan.store?.name ?? 'Unassigned', category: row.sku.category, brand: row.sku.brand, sku: `${row.sku.name} / ${row.sku.id}` }[view.dimension];
        const group = groups.get(key) ?? { name: key, width: 0, facings: 0, stock: 0, skus: new Set(), revisions: new Set() };
        group.width += row.span;
        group.facings += row.facings;
        group.stock += row.units;
        group.skus.add(row.sku.id);
        group.revisions.add(revision);
        groups.set(key, group);
        total += row.span;
      }
    }
    const rows = [...groups.values()].sort((a, b) => b.width - a.width).map(row => [
      row.name, Number((row.width / 1000).toFixed(3)), row.facings, row.stock, row.skus.size,
      total ? Number((row.width / total * 100).toFixed(1)) : 0, [...row.revisions].join('; ')
    ]);
    return { headers: [layoutDimensions.find(([key]) => key === view.dimension)[1], 'Linear metres', 'Facings', 'Planned units', 'Distinct SKUs', 'Share (%)', 'Revision source'], rows, bars: rows.map(row => [row[0], row[1]]), unit: 'm', total: `${(total / 1000).toFixed(3)} m of planned shelf width` };
  }

  function salesReport(view) {
    const stores = model.stores.filter(store => !view.store || store.id === view.store);
    function metrics(store, month) {
      const rows = receipts.filter(row => row[0] === store.id && row[1].startsWith(month));
      return rows.reduce((sum, [, , , turnover, cost, units]) => ({ turnover: sum.turnover + turnover, profit: sum.profit + turnover - cost, units: sum.units + units, receipts: sum.receipts + 1 }), { turnover: 0, profit: 0, units: 0, receipts: 0 });
    }
    const rows = stores.map(store => {
      const current = metrics(store, '2026-11');
      const previous = metrics(store, '2026-10');
      return [store.name, current[view.metric], previous[view.metric], current[view.metric] - previous[view.metric]];
    });
    return { headers: ['Store plan', 'Nov 2026 sample', 'Oct 2026 sample', 'Change'], rows, bars: rows.map(row => row.slice(0, 3)), unit: ['turnover', 'profit'].includes(view.metric) ? 'USD' : '', total: salesMetrics.find(([key]) => key === view.metric)[1] };
  }

  function chart(result) {
    const limit = Math.max(1, ...result.bars.flatMap(([, ...values]) => values));
    return `<figure class="ex-chart"><figcaption>${e(result.total)}</figcaption>${result.bars.map(([name, ...values]) => `<div class="ex-chart-row"><strong>${e(name)}</strong><div>${values.map((value, index) => `<div class="ex-bar-line"><div class="ex-bar${index ? ' ex-previous' : ''}" style="width:${Math.max(0, value / limit * 100)}%"></div><span>${e(value)} ${e(result.unit)}</span></div>`).join('')}</div></div>`).join('')}${result.bars.some(row => row.length === 3) ? '<small>Orange: November sample. Gray: October sample.</small>' : ''}</figure>`;
  }

  areas.reports = (root, ctx) => {
    const state = reportView;
    const entries = [['layout', 'Layout analysis'], ['sales', 'Chain sales sample']];
    const layout = state.tab === 'layout';
    const result = layout ? layoutReport(state) : salesReport(state);
    const filters = `${select('store', 'Store plan', storeOptions(), state.store)}${layout ? `${select('dimension', 'Group by', layoutDimensions, state.dimension)}${select('scope', 'Revision source', [['saved', 'Latest saved planograms'], ['published', 'Latest released publications']], state.scope)}` : select('metric', 'Metric', salesMetrics, state.metric)}`;
    const description = layout ? 'Geometry from saved planograms or immutable released revisions. Planned units are facings × rows; they are not actual stock.' : 'Fixed demonstration receipts for November and October 2026. These sales are not linked to a planogram or a connected ERP.';
    const page = mount(root, ctx, 'reports', 'Reports', 'Analytics / Local data', `${tabs('Report type', entries, state.tab)}<div class="ex-work"><div class="ex-filters">${filters}</div><p class="ex-note">${description}</p>${result.rows.length ? `${chart(result)}<h2>Summary</h2>${table(result.headers, result.rows.map(cells).join(''))}` : blank('No rows for this selection', 'Change the store or revision source to see saved layout data.')}</div>`, `${action('Download report CSV', 'csv', true)}${go('Execution control', 'control')}`);
    page.addEventListener('click', event => {
      const button = event.target.closest('[data-ex-view]');
      if (!button) return;
      state.tab = button.dataset.exView;
      ctx.refresh();
      root.querySelector(`[data-ex-view="${state.tab}"]`)?.focus();
    });
    page.querySelectorAll('select').forEach(input => input.addEventListener('change', () => {
      state[input.name] = input.value;
      ctx.refresh();
      root.querySelector(`select[name="${input.name}"]`)?.focus();
    }));
    listen(page, { csv: () => csv(layout ? `layout-analysis-${state.scope}` : `chain-sales-sample-${state.metric}`, result.headers, result.rows) });
  };

  const taskGroups = [
    ['sent', 'Planograms on execution', 'layout', 'Open assignment'],
    ['returned', 'Returned for correction', 'layout', 'Open correction'],
    ['review', 'Proofs for check', 'control', 'Review proof'],
    ['scheduled', 'Scheduled sending', 'control', 'Open local schedule'],
    ['confirmed', 'Confirmed execution', 'control', 'Open record']
  ];
  areas.tasks = (root, ctx) => {
    const groups = taskGroups.map(([key, label, route, command]) => {
      const items = publications.filter(item => item.state === key).slice().reverse();
      return `<section class="ex-task-group"><div class="ex-heading"><h2>${label}</h2><span>${items.length}</span></div>${items.length ? items.map(item => `<article class="ex-record"><div><strong>${e(item.plan.fixture.name)}</strong><small>${e(item.plan.store.name)} · ${e(item.manager)} · r${item.plan.revision}${item.due ? ` · Due ${e(item.due)}` : ''}${item.track ? ` · ${duration(elapsed(item))} tracked` : ''}</small></div>${overdue(item) ? '<span class="ex-overdue">Overdue</span>' : ''}${go(command, route, item.id, false, key === 'returned' ? 'proof' : '')}</article>`).join('') : '<p class="ex-note">No records.</p>'}</section>`;
    });
    mount(root, ctx, 'tasks', 'Tasks', 'Local work queue', `<div class="ex-work">${groups.join('')}</div>`, `${go('Manager work', 'layout')}${go('Reviewer work', 'control')}`);
  };

  areas.notifications = (root, ctx) => {
    const unread = events.filter(event => !event.read).length;
    const page = mount(root, ctx, 'notifications', 'Notifications', `${unread} unread local events`, `<div class="ex-work">${events.length ? events.map((event, index) => {
      const item = publications.find(row => row.id === event.publicationId);
      return `<article class="ex-record ex-notice${event.read ? '' : ' ex-unread'}"><div><strong>${e(event.title)}</strong><small>${e(dateLabel(event.at))} · ${e(event.actor)} · ${e(item.plan.fixture.name)} · r${item.plan.revision} · ${item.id}${event.read ? '' : ' · Unread'}</small>${event.note ? `<p>${e(event.note)}</p>` : ''}</div><button type="button" class="ex-button" data-ex-event="${index}">Open ${event.route === 'layout' ? 'Layout' : 'Control'}</button></article>`;
    }).join('') : blank('No local notifications', 'Sending, proof submissions and review decisions will appear here.')}</div>`, action('Mark all read', 'read', false, !unread));
    page.addEventListener('click', event => {
      const button = event.target.closest('[data-ex-event]');
      if (!button) return;
      const notice = events[Number(button.dataset.exEvent)];
      notice.read = true;
      ctx.go(notice.route, { publicationId: notice.publicationId, ...(notice.state === 'returned' ? { tab: 'proof' } : {}) });
    });
    listen(page, { read: () => { for (const event of events) event.read = true; ctx.refresh(); } });
  };
})();
