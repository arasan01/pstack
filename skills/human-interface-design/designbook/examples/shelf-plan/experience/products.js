(() => {
  const state = { archived: false, view: 'table', query: '', category: '', brand: '', placement: '', filters: false, sku: '', tab: 'information', layoutQuery: '' };
  const history = new Map();
  const dimensions = ['height', 'width', 'depth'];
  const fields = ['name', 'brand', 'category', ...dimensions];
  const captions = { name: 'Product name', brand: 'Brand', category: 'Category', height: 'Height', width: 'Width', depth: 'Depth', archived: 'Product condition' };
  const tabs = [['information', 'Product information'], ['layout', 'Layout'], ['history', 'History of changes']];
  const distance = mm => `${new Intl.NumberFormat('en', { maximumFractionDigits: 6 }).format(mm / 1000)} m`;
  const stamp = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
  const count = (n, item) => `${n} ${item}${n === 1 ? '' : 's'}`;
  const valueText = (key, value) => key === 'archived' ? (value ? 'Archived' : 'Active') : dimensions.includes(key) ? `${value} mm` : value;
  const events = product => history.get(product.id) ?? [];
  const archiveEvent = product => events(product).find(event => event.changes.archived?.after === true);
  const article = product => product.article ?? product.code ?? product.id.toUpperCase();
  const matches = (query, ...values) => query.trim().toLowerCase().split(/\s+/).every(word => values.some(value => String(value ?? '').toLowerCase().includes(word)));

  function record(product, title, changes, reason = '', impact = [], recovery = []) {
    history.set(product.id, [{ title, changes, reason, impact, recovery, at: new Date() }, ...events(product)]);
  }

  function download(name, columns, rows) {
    const csv = [columns, ...rows].map(row => row.map(value => {
      const text = String(value ?? '');
      return `"${(/^[\t\r\n]|^\s*[=+\-@]/.test(text) && typeof value !== 'number' ? `'${text}` : text).replaceAll('"', '""')}"`;
    }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv, '\r\n'], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  (window.ShelfAreas ||= {}).products = (root, ctx) => {
    const model = window.ShelfModel;
    const { esc } = ctx;
    const explicit = model.products.find(product => product.id === ctx.params.sku);
    if (explicit) {
      state.archived = !!explicit.archived;
      if (state.sku !== explicit.id || ctx.params.tab) state.tab = ctx.params.tab === 'layout' ? 'layout' : 'information';
      if (state.sku !== explicit.id) state.layoutQuery = '';
      state.sku = explicit.id;
    }
    const find = sku => model.products.find(product => product.id === sku);
    const selected = () => find(state.sku);
    const storeName = id => model.stores.find(store => store.id === id)?.name ?? id;
    const fixture = id => model.fixtures.find(item => item.id === id);
    const placementRows = product => model.layout(product.id);
    const anyUse = product => model.inUse(product.id);
    const affected = rows => rows.map(row => {
      const target = fixture(row.fixtureId);
      return { ...row, name: target.name, store: storeName(target.storeId), shelf: target.shelves.find(shelf => shelf.id === row.shelfId)?.name ?? row.shelfId };
    });
    const visual = (product, size = '') => {
      const color = /^#[\da-f]{3,8}$/i.test(product.color ?? '') ? product.color : '#667b80';
      const shape = ['can', 'bottle', 'box'].includes(product.form) ? product.form : 'box';
      return `<span class="sp-product-pack sp-product-pack--${shape} ${size}" style="--pack-color:${color}" aria-hidden="true"><span>${esc(product.brand?.slice(0, 2).toUpperCase() || article(product).slice(0, 2))}</span></span>`;
    };
    const condition = product => `<span class="sp-product-condition ${product.archived ? 'is-archived' : ''}">${product.archived ? 'Archived' : 'Active'}</span>`;
    const option = (value, label, selectedValue) => `<option value="${esc(value)}"${value === selectedValue ? ' selected' : ''}>${esc(label)}</option>`;
    const clearFilters = () => { state.query = state.category = state.brand = state.placement = ''; };
    const inScope = () => model.products.filter(product => !!product.archived === state.archived);
    const visibleProducts = () => inScope().filter(product => matches(state.query, product.name, product.id, article(product), product.barcode, product.brand) &&
      (!state.category || state.category === product.category) && (!state.brand || state.brand === product.brand) &&
      (!state.placement || (placementRows(product).length > 0) === (state.placement === 'placed')));

    root.innerHTML = `<section class="sp-products" aria-label="Network assortment">
      <header class="sp-product-head"><label><span class="sp-product-sr">Product list or archive</span><select data-scope>
        <option value="active">Product list</option><option value="archive">Product archive</option></select></label>
        <button type="button" data-download-assortment>Download assortment <span class="sp-product-format">CSV</span></button></header>
      <section class="sp-product-work">
        <div class="sp-product-catalog" aria-label="Assortment results">
          <div class="sp-product-tools"><div class="sp-product-view" role="group" aria-label="View mode">
            <button type="button" aria-label="Thumbnail view" title="Thumbnail view" data-view="cards"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h4v4H2zM10 2h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z"/></svg></button>
            <button type="button" aria-label="Table view" title="Table view" data-view="table"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12M2 8h12M2 13h12"/></svg></button>
          </div><label class="sp-product-search"><span class="sp-product-sr">Search products</span><input type="search" data-query placeholder="Search name, article, or barcode"></label>
          <button type="button" data-filter-toggle aria-expanded="false" aria-controls="sp-product-filters">Filters<span data-filter-count></span></button>
          <span class="sp-product-count" data-count aria-live="polite"></span></div>
          <div class="sp-product-filters" id="sp-product-filters" hidden></div>
          <div class="sp-product-results" data-results></div>
        </div>
        <section class="sp-product-detail" data-detail aria-label="Product details" hidden></section>
      </section>
      <dialog class="sp-product-dialog" aria-labelledby="sp-product-dialog-title"></dialog>
    </section>`;
    const section = root.querySelector('.sp-products');
    const work = section.querySelector('.sp-product-work');
    const detail = section.querySelector('[data-detail]');
    const results = section.querySelector('[data-results]');
    const filters = section.querySelector('.sp-product-filters');
    const dialog = section.querySelector('dialog');
    const search = section.querySelector('[data-query]');
    const scope = section.querySelector('[data-scope]');
    const catalogFocus = id => [...results.querySelectorAll('[data-open]')].find(button => button.dataset.open === id) ?? search;

    function renderFilters() {
      scope.value = state.archived ? 'archive' : 'active';
      search.value = state.query;
      for (const button of section.querySelectorAll('[data-view]')) button.setAttribute('aria-pressed', button.dataset.view === state.view);
      filters.hidden = !state.filters;
      section.querySelector('[data-filter-toggle]').setAttribute('aria-expanded', state.filters);
      if (!state.filters) return;
      const optionsFor = key => [option('', 'All', state[key]), ...[...new Set(inScope().map(product => product[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b)).map(value => option(value, value, state[key]))].join('');
      filters.innerHTML = `<label>Category<select data-filter="category">${optionsFor('category')}</select></label>
        <label>Brand<select data-filter="brand">${optionsFor('brand')}</select></label>
        <label>Placement<select data-filter="placement">${option('', 'All', state.placement)}${option('placed', 'On a planogram', state.placement)}${option('unplaced', 'Not placed', state.placement)}</select></label>
        <button type="button" data-reset>Reset filters</button>`;
    }

    function renderResults() {
      const visible = visibleProducts();
      const activeFilters = [state.category, state.brand, state.placement].filter(Boolean).length;
      section.querySelector('[data-filter-count]').textContent = activeFilters ? ` (${activeFilters})` : '';
      section.querySelector('[data-count]').textContent = count(visible.length, 'product');
      section.querySelector('[data-download-assortment]').disabled = visible.length === 0;
      const open = (p, children) => `<button type="button" data-open="${esc(p.id)}"${p.id === state.sku ? ' aria-current="true"' : ''}>${children}</button>`;
      if (!visible.length) {
        const narrowed = state.query.trim() || activeFilters;
        results.innerHTML = `<div class="sp-product-empty"><strong>${narrowed ? 'No matching products' : state.archived ? 'No archived products' : 'No active products'}</strong>
          <p>${narrowed ? 'Try a different search or clear the filters.' : state.archived ? 'Products you archive appear here.' : 'Look in the product archive to restore a product.'}</p>
          ${narrowed ? '<button type="button" data-reset>Clear search and filters</button>' : ''}</div>`;
        return;
      }
      results.innerHTML = state.view === 'cards' ? `<div class="sp-product-tiles">${visible.map(p => open(p, `${visual(p, 'is-tile')}<span class="sp-product-tile-name">${esc(p.name)}</span><span class="sp-product-muted">${esc(p.brand)} · ${esc(article(p))}</span>${condition(p)}`)).join('')}</div>` :
        `<div class="sp-product-table-wrap"><table class="sp-product-table" aria-label="${state.archived ? 'Product archive' : 'Product list'}">
          <thead><tr><th scope="col">Product</th><th scope="col">Article</th><th scope="col">Brand</th><th scope="col">Category</th><th scope="col">Condition</th></tr></thead>
          <tbody>${visible.map(p => `<tr${p.id === state.sku ? ' class="is-selected"' : ''}><td>${open(p, `${visual(p)}<span>${esc(p.name)}</span>`)}</td><td class="sp-product-numeric">${esc(article(p))}</td><td>${esc(p.brand)}</td><td>${esc(p.category)}</td><td>${condition(p)}</td></tr>`).join('')}</tbody>
        </table></div>`;
    }

    function information(product) {
      return `<section class="sp-product-sheet"><h4>General information</h4><div class="sp-product-general">
        <dl><dt>Article</dt><dd>${esc(article(product))}</dd><dt>SKU</dt><dd>${esc(product.id)}</dd><dt>Barcode</dt><dd>${esc(product.barcode ?? 'Not recorded')}</dd>
          <dt>Brand</dt><dd>${esc(product.brand)}</dd><dt>Category</dt><dd>${esc(product.category)}</dd><dt>Product type</dt><dd>${esc(product.type ?? 'Packaged product')}</dd><dt>Catalog source</dt><dd>Local assortment</dd></dl>
        <div class="sp-product-sample">${visual(product, 'is-sample')}<span>Package illustration</span></div></div></section>
        <section class="sp-product-sheet"><h4>Physical parameters</h4><dl class="sp-product-dimensions">
          ${dimensions.map(key => `<div><dt>${captions[key]}</dt><dd>${esc(product[key])} <small>mm</small></dd></div>`).join('')}</dl>
          ${anyUse(product) ? `<p class="sp-product-muted">Current or recoverable planogram revisions still reference these dimensions. This local catalog cannot change the package in place or create a replacement SKU. ${placementRows(product).length ? '<button type="button" class="sp-product-link" data-open-layout>View current placements</button>' : ''}</p>` : ''}</section>
        ${product.archived ? `<section class="sp-product-sheet"><h4>Archive reason</h4><p>${esc(archiveEvent(product)?.reason || 'No reason recorded.')}</p></section>` : ''}`;
    }

    function renderLayoutRows(product) {
      const all = affected(placementRows(product));
      const rows = all.filter(row => matches(state.layoutQuery, row.name, row.store, row.shelf));
      const totals = rows.reduce((sum, row) => ({ facings: sum.facings + row.facings, stock: sum.stock + row.stock, usedWidth: sum.usedWidth + row.usedWidth }), { facings: 0, stock: 0, usedWidth: 0 });
      detail.querySelector('[data-layout-download]').disabled = !rows.length;
      detail.querySelector('[data-layout-rows]').innerHTML = rows.length ? `<div class="sp-product-table-wrap"><table class="sp-product-table sp-product-placement" aria-label="Product placements">
        <thead><tr><th scope="col">Planogram / shelf</th><th scope="col">Store plan</th><th scope="col">Facings</th><th scope="col">Shelf stock</th><th scope="col">Linear space</th></tr></thead>
        <tbody>${rows.map(row => `<tr><td><button type="button" class="sp-product-link" data-fixture="${esc(row.fixtureId)}">${esc(row.name)}</button><span class="sp-product-shelf">${esc(row.shelf)}</span></td>
          <td>${esc(row.store)}</td><td class="sp-product-numeric">${row.facings}</td><td class="sp-product-numeric">${row.stock}</td><td class="sp-product-numeric">${distance(row.usedWidth)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="2">${rows.length === all.length ? 'Total' : 'Matching total'}</th><td>${totals.facings}</td><td>${totals.stock}</td><td>${distance(totals.usedWidth)}</td></tr></tfoot>
      </table></div>` : `<div class="sp-product-empty"><strong>${all.length ? 'No matching placements' : 'Not placed on any planogram'}</strong><p>${all.length ? 'Search by planogram, store, or shelf.' : product.archived ? 'Restore this product before adding it to a planogram.' : 'Choose Add to planogram to start a placement in the editor.'}</p></div>`;
    }

    function layoutRecovery(product) {
      const lastChange = events(product).find(event => event.changes.archived);
      if (!lastChange?.recovery.length) return '';
      const pending = lastChange.recovery.filter(id => !placementRows(product).some(row => row.fixtureId === id));
      return pending.length ? `<section class="sp-product-sheet"><h4>Previous placements not restored</h4>
        <p>Open these planograms to review the old destination, or use Add to planogram to make a new placement.</p>${fixtureLinks(pending)}</section>` : '';
    }

    function fixtureLinks(ids) {
      return `<ul class="sp-product-impact">${ids.map(id => {
        const target = fixture(id);
        return `<li><button type="button" class="sp-product-link" data-resume-fixture="${esc(id)}">${esc(target.name)}</button> · ${esc(storeName(target.storeId))}</li>`;
      }).join('')}</ul>`;
    }

    function productHistory(product) {
      const log = events(product);
      return `<section class="sp-product-sheet"><h4>Catalog changes</h4>${log.length ? `<div class="sp-product-history">${log.map((event, index) => {
        const previous = Object.entries(event.changes).filter(([key, change]) => key !== 'archived' && product[key] !== change.before);
        const canRestore = previous.length && !product.archived && (!previous.some(([key]) => dimensions.includes(key)) || !anyUse(product));
        return `<details><summary><strong>${esc(event.title)}</strong><time datetime="${event.at.toISOString()}">${esc(stamp.format(event.at))}</time></summary>
          <dl>${Object.entries(event.changes).map(([key, change]) => `<dt>${captions[key]}</dt><dd>${esc(valueText(key, change.before))} → ${esc(valueText(key, change.after))}</dd>`).join('')}
          <dt>Source</dt><dd>Local catalog</dd>${event.reason ? `<dt>Reason</dt><dd>${esc(event.reason)}</dd>` : ''}
          ${event.impact.length ? `<dt>Placements at change</dt><dd>${event.impact.map(row => `${esc(row.store)} / ${esc(row.name)} / ${esc(row.shelf)}`).join('<br>')}</dd>` : ''}</dl>
          ${event.recovery.length ? `<p>Previous placements not restored on ${count(event.recovery.length, 'planogram')}:</p>${fixtureLinks(event.recovery)}` : ''}
          ${canRestore ? `<button type="button" data-history-restore="${index}">Restore previous parameters…</button>` : previous.length ? '<p class="sp-product-muted">These previous parameters cannot be reapplied while this product is archived or its dimensions are locked.</p>' : ''}</details>`;
      }).join('')}</div>` : '<p class="sp-product-muted">No local catalog changes recorded for this product.</p>'}</section>`;
    }

    function renderDetail(focus) {
      const product = selected();
      detail.hidden = !product;
      work.classList.toggle('has-product', !!product);
      if (!product) { detail.replaceChildren(); return; }
      detail.innerHTML = `<header class="sp-product-detail-head"><div class="sp-product-identity">${visual(product, 'is-identity')}<div><h3>${esc(product.name)}</h3><span class="sp-product-muted">${esc(article(product))} · ${esc(product.brand)}</span></div>${condition(product)}</div>
        <button type="button" class="sp-product-close" data-close title="Close product" aria-label="Close product">×</button></header>
        <div class="sp-product-tabs" role="tablist" aria-label="Product detail tabs">${tabs.map(([id, name]) => `<button type="button" data-tab="${id}" id="sp-product-tab-${id}" role="tab" aria-selected="${state.tab === id}" tabindex="${state.tab === id ? 0 : -1}" aria-controls="sp-product-tab-panel">${name}</button>`).join('')}</div>
        <div class="sp-product-tab-panel" id="sp-product-tab-panel" role="tabpanel" tabindex="0" aria-labelledby="sp-product-tab-${state.tab}">${state.tab === 'information' ? information(product) : state.tab === 'history' ? productHistory(product) :
        `<section class="sp-product-sheet"><h4>Planogram placements</h4><p class="sp-product-muted">Shelf stock is planned capacity in units, not live inventory. Values reflect the planogram work, excluding unconfirmed placement previews.</p>
          <div class="sp-product-layout-tools"><label class="sp-product-search"><span class="sp-product-sr">Search placements</span><input type="search" data-layout-query placeholder="Search planogram, store, or shelf" value="${esc(state.layoutQuery)}"></label>
          <button type="button" data-layout-download>Download layout <span class="sp-product-format">CSV</span></button></div><div data-layout-rows></div></section>${layoutRecovery(product)}`}</div>
        <footer class="sp-product-detail-actions"><button type="button" data-lifecycle="${product.archived ? 'restore' : 'archive'}">${product.archived ? 'Restore product…' : 'Archive…'}</button>
          ${product.archived ? '' : '<button type="button" data-edit>Edit parameters…</button><button type="button" class="sp-product-primary" data-destination>Add to planogram</button>'}</footer>`;
      if (state.tab === 'layout') renderLayoutRows(product);
      if (focus) detail.querySelector(focus)?.focus();
    }

    function showDialog(title, content, commitLabel, onSubmit) {
      const opener = document.activeElement;
      dialog.innerHTML = `<form><header><h3 id="sp-product-dialog-title">${esc(title)}</h3></header><div class="sp-product-dialog-body">${content}</div>
        <footer><button type="button" data-cancel>Cancel</button><button type="submit" class="sp-product-primary">${esc(commitLabel)}</button></footer></form>`;
      dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
      dialog.onclose = () => { if (opener.isConnected) opener.focus(); };
      dialog.querySelector('form').onsubmit = event => { event.preventDefault(); onSubmit(new FormData(event.currentTarget), event.currentTarget); };
      dialog.showModal();
    }

    function chooseDestination(product) {
      const present = new Set(placementRows(product).map(row => row.fixtureId));
      showDialog(`Add ${product.name} to a planogram`, `<p>Choose a destination. The editor opens a placement preview; nothing is placed until you confirm it there.</p>
        <label>Destination planogram<select name="fixture" required autofocus><option value="">Choose a planogram</option>${model.stores.map(store => {
          const options = model.fixtures.filter(item => item.storeId === store.id).map(item => `<option value="${esc(item.id)}">${esc(item.name)}${present.has(item.id) ? ' — already has a placement' : ''}</option>`);
          return options.length ? `<optgroup label="${esc(store.name)}">${options.join('')}</optgroup>` : '';
        }).join('')}</select></label><div data-destination-error></div>`, 'Open in editor', (data, form) => {
        const id = data.get('fixture');
        if (model.pending(model.doc(id))) {
          const notice = form.querySelector('[data-destination-error]');
          notice.innerHTML = `<p role="alert">This planogram already has a placement draft. Confirm or cancel it in the editor before adding another placement.</p>${fixtureLinks([id])}`;
          notice.querySelector('button').focus();
          return;
        }
        state.tab = 'layout';
        state.layoutQuery = '';
        dialog.close();
        ctx.go('editor', { fixtureId: id, sku: product.id, insert: true });
      });
    }

    function changeCondition(product) {
      const restoring = !!product.archived;
      const rows = restoring ? (archiveEvent(product)?.impact ?? []) : affected(placementRows(product));
      showDialog(`${restoring ? 'Restore' : 'Archive'} ${product.name}?`,
        `<p>${restoring ? 'The product returns to the active assortment and becomes available for new placements.' : 'The product moves to the archive, is removed from these local planograms, and is unavailable for new placements.'} Previously published proofs do not change.</p>
        <h4>${restoring ? 'Previous placements' : 'Affected placements'}</h4>${rows.length ? `<ul class="sp-product-impact">${rows.map(row => `<li><strong>${esc(row.name)}</strong> · ${esc(row.store)} / ${esc(row.shelf)} <span>${count(row.facings, 'facing')}</span></li>`).join('')}</ul>` : `<p>${restoring ? 'No previous placements were recorded.' : 'No current planogram placements.'}</p>`}
        ${restoring && rows.length ? '<label class="sp-product-check"><input type="checkbox" name="placements"> Restore previous placements where the planogram is unchanged and the product still fits</label>' : ''}
        <label>${restoring ? 'Restore' : 'Archive'} reason <small>(optional)</small><textarea name="reason" maxlength="500" rows="3" autofocus></textarea></label>
        <div data-archive-error></div>`, restoring ? 'Restore product' : 'Archive product', (data, form) => {
        let recovery = [];
        if (restoring) {
          const restore = data.has('placements');
          const result = model.unarchiveProduct(product.id, { restore });
          recovery = restore ? result.skipped : [...new Set(rows.map(row => row.fixtureId))];
        } else {
          const result = model.archiveProduct(product.id);
          if (!result.ok) {
            const notice = form.querySelector('[data-archive-error]');
            notice.innerHTML = `<p role="alert">No products or placements were changed. Finish or cancel the placement draft and save any confirmed edits on these planograms before retrying.</p>${fixtureLinks(result.blocked)}`;
            notice.querySelector('button')?.focus();
            return;
          }
        }
        record(product, restoring ? 'Product restored' : 'Product archived', { archived: { before: restoring, after: !restoring } }, String(data.get('reason')).trim(), rows, recovery);
        state.archived = product.archived;
        clearFilters();
        state.layoutQuery = '';
        if (recovery.length) state.tab = 'layout';
        dialog.close();
        renderFilters();
        renderResults();
        renderDetail('[data-lifecycle]');
        const outcome = restoring ? 'restored to the product list' : 'moved to the product archive';
        ctx.notify(`${product.name} was ${outcome}.${recovery.length ? ` Previous placements on ${count(recovery.length, 'planogram')} were not restored; see Layout.` : ''}`);
      });
    }

    function updateParameters(product, proposed, title) {
      const changes = {};
      for (const key of fields) {
        if (!(key in proposed) || proposed[key] === product[key] || (dimensions.includes(key) && anyUse(product))) continue;
        changes[key] = { before: product[key], after: proposed[key] };
        product[key] = proposed[key];
        if (state[key] === changes[key].before && (key === 'brand' || key === 'category')) state[key] = proposed[key];
      }
      if (Object.keys(changes).length) record(product, title, changes);
      dialog.close();
      renderFilters();
      renderResults();
      renderDetail(state.tab === 'history' ? '[data-tab="history"]' : '[data-edit]');
      ctx.notify(Object.keys(changes).length ? `${product.name}: parameters saved locally.` : 'No parameter changes to save.');
    }

    function editParameters(product) {
      const locked = anyUse(product);
      showDialog(`Edit ${product.name}`, `<div class="sp-product-edit-fields">${fields.slice(0, 3).map(key => `<label>${captions[key]}<input name="${key}" value="${esc(product[key])}" required maxlength="100" pattern=".*\\S.*"></label>`).join('')}</div>
        <h4>Physical parameters</h4><div class="sp-product-edit-dimensions">${dimensions.map(key => `<label>${captions[key]} (mm)<input type="number" name="${key}" value="${esc(product[key])}" min="1" step="1" required${locked ? ' readonly' : ''}></label>`).join('')}</div>
        ${locked ? '<p class="sp-product-muted">Planogram revisions still reference these dimensions. Only catalog metadata can be changed here.</p>' : ''}`, 'Apply changes', data => {
        const proposed = Object.fromEntries(fields.slice(0, 3).map(key => [key, String(data.get(key)).trim()]));
        if (!locked) for (const key of dimensions) proposed[key] = Number(data.get(key));
        updateParameters(product, proposed, 'Product parameters changed');
      });
    }

    function restoreParameters(product, index) {
      const event = events(product)[index];
      const entries = Object.entries(event.changes).filter(([key, change]) => key !== 'archived' && product[key] !== change.before);
      if (product.archived || (entries.some(([key]) => dimensions.includes(key)) && anyUse(product))) return;
      showDialog(`Restore parameters for ${product.name}?`, `<ul class="sp-product-impact">${entries.map(([key, change]) => `<li>${captions[key]}: ${esc(valueText(key, product[key]))} → ${esc(valueText(key, change.before))}</li>`).join('')}</ul>`, 'Restore parameters', () => updateParameters(product, Object.fromEntries(entries.map(([key, change]) => [key, change.before])), 'Previous parameters restored'));
    }

    section.addEventListener('input', event => {
      const target = event.target;
      if (target === search) { state.query = search.value; renderResults(); }
      if (target.matches('[data-layout-query]')) { state.layoutQuery = target.value; renderLayoutRows(selected()); }
    });
    section.addEventListener('change', event => {
      const target = event.target;
      if (target === scope) {
        state.archived = scope.value === 'archive';
        state.sku = '';
        clearFilters();
        renderFilters(); renderResults(); renderDetail();
      } else if (target.matches('[data-filter]')) {
        state[target.dataset.filter] = target.value;
        renderResults();
      } else if (target.matches('select[name="fixture"]')) {
        dialog.querySelector('[data-destination-error]').replaceChildren();
      }
    });
    detail.addEventListener('keydown', event => {
      if (!event.target.matches('[data-tab]')) return;
      const index = tabs.findIndex(([id]) => id === state.tab);
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      state.tab = tabs[next][0];
      renderDetail(`[data-tab="${state.tab}"]`);
    });
    section.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const product = selected();
      if (button.matches('[data-view]')) {
        state.view = button.dataset.view;
        renderFilters(); renderResults();
      } else if (button.matches('[data-filter-toggle]')) {
        state.filters = !state.filters;
        renderFilters();
      } else if (button.matches('[data-reset]')) {
        clearFilters(); renderFilters(); renderResults(); search.focus();
      } else if (button.matches('[data-open]')) {
        state.sku = button.dataset.open;
        state.tab = 'information';
        state.layoutQuery = '';
        renderResults(); renderDetail('[aria-selected="true"]');
      } else if (button.matches('[data-close]')) {
        state.sku = '';
        renderResults(); renderDetail(); catalogFocus(product.id).focus();
      } else if (button.matches('[data-tab], [data-open-layout]')) {
        state.tab = button.dataset.tab ?? 'layout';
        renderDetail(`[data-tab="${state.tab}"]`);
      } else if (button.matches('[data-edit]')) {
        editParameters(product);
      } else if (button.matches('[data-lifecycle]')) {
        changeCondition(product);
      } else if (button.matches('[data-history-restore]')) {
        restoreParameters(product, Number(button.dataset.historyRestore));
      } else if (button.matches('[data-destination]')) {
        chooseDestination(product);
      } else if (button.matches('[data-resume-fixture]')) {
        if (dialog.open) dialog.close();
        ctx.go('editor', { fixtureId: button.dataset.resumeFixture });
      } else if (button.matches('[data-fixture]')) {
        ctx.go('editor', { fixtureId: button.dataset.fixture, sku: product.id });
      } else if (button.matches('[data-download-assortment]')) {
        download(state.archived ? 'product-archive.csv' : 'product-list.csv', ['Product', 'Article', 'Barcode', 'Brand', 'Category', 'Height (mm)', 'Width (mm)', 'Depth (mm)', 'Condition', 'Archive reason'], visibleProducts().map(p => [p.name, article(p), p.barcode, p.brand, p.category, p.height, p.width, p.depth, p.archived ? 'Archived' : 'Active', p.archived ? archiveEvent(p)?.reason : '']));
        ctx.notify('Downloaded the matching assortment rows as CSV.');
      } else if (button.matches('[data-layout-download]')) {
        download(`${product.id}-layout.csv`, ['Planogram', 'Store plan', 'Shelf', 'Facings', 'Shelf stock (units)', 'Linear space (mm)'], affected(placementRows(product)).filter(row => matches(state.layoutQuery, row.name, row.store, row.shelf)).map(row => [row.name, row.store, row.shelf, row.facings, row.stock, row.usedWidth]));
        ctx.notify('Downloaded the matching placement rows as CSV.');
      }
    });

    renderFilters(); renderResults(); renderDetail(explicit ? '[aria-selected="true"]' : undefined);
  };
})();
