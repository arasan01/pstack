(() => {
  'use strict';

  const model = window.DextModel;
  const { data, can } = model;
  const area = () => window.DextExpense;
  const state = app => app.view.expense ??= {};
  const view = (app, key = app.route) => state(app)[key] ??= {};
  const person = id => data.users.find(user => user.id === id);
  const people = () => data.users.filter(user => user.active && user.login);
  const admin = () => can('settings-write');
  const allCosts = () => model.items('cost');
  const claims = () => data.operations.claims;
  const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  const minor = value => Math.round(Number(value) * 100);
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const numberFormat = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const date = value => value && Number.isFinite(Date.parse(value)) ? dateFormat.format(new Date(value)) : '—';
  const money = (value, currency = 'GBP') => value == null || value === '' ? '—' : `${currency} ${numberFormat.format(value)}`;
  const perMileFormat = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  const perMile = (value, currency) => `${currency || 'GBP'} ${perMileFormat.format(value)}/mi`;
  const today = () => new Date().toISOString().slice(0, 10);
  const stamp = () => new Date().toISOString();
  const idFor = prefix => `${prefix}-${++data.sequence}`;
  const attrs = (app, pairs) => Object.entries(pairs).map(([name, value]) => ` ${name}="${app.text(value)}"`).join('');
  const button = (app, label, action, { id, value, focus = action, className = '', disabled = false, title } = {}) =>
    `<button type="button" class="${className || 'button'}"${attrs(app, { 'data-click': `ex-${action}`, 'data-focus': `ex-${focus}`, ...(id == null ? {} : { 'data-id': id }), ...(value == null ? {} : { 'data-value': value }), ...(title ? { title, 'aria-label': title } : {}) })}${disabled ? ' disabled' : ''}>${app.text(label)}</button>`;
  const link = (app, label, route, params = {}, focus = route, className = 'ex-link') =>
    `<button type="button" class="${className}"${attrs(app, { 'data-route': route, 'data-params': JSON.stringify(params), 'data-focus': `ex-${focus}` })}>${app.text(label)}</button>`;
  const tag = (app, label, tone = '') => `<span class="ex-status${tone ? ` ex-${tone}` : ''}">${app.text(label)}</span>`;
  const submitButton = label => `<button class="button primary" data-focus="ex-submit">${label}</button>`;
  const cancel = '<button type="button" class="button" data-close>Cancel</button>';
  const errorSlot = '<p class="ex-error" data-ex-error role="alert"></p>';
  const error = (form, message) => { form.querySelector('[data-ex-error]').textContent = message; };
  const dialog = (app, title, body, focus) => app.dialog(title, body, `ex-${focus}`, area());
  const dialogForm = (app, title, kind, body, label, focus, extra = {}) => dialog(app, title,
    `<form class="ex-form"${attrs(app, { 'data-submit': `ex-${kind}`, ...extra })}>${body}${errorSlot}<div class="dialog-actions">${cancel}${submitButton(label)}</div></form>`, focus);
  const heading = (app, label, action = '') => `<header class="heading ex-heading"><h1>${app.text(label)}</h1>${action}</header>`;
  const trail = (app, backLabel, label, route, params) => `<nav class="ex-trail" aria-label="Breadcrumb">${link(app, backLabel, route, params, 'list')}<span aria-hidden="true">›</span><span aria-current="page">${app.text(label)}</span></nav>`;
  const tabs = (app, selected, choices, action = 'tab') => `<nav class="tabs ex-tabs" aria-label="${action === 'tab' ? 'Workspace views' : 'Record views'}">${choices.map(([id, label, count]) =>
    `<button type="button" data-click="ex-${action}" data-value="${id}" data-focus="ex-${action}-${id}"${id === selected ? ' aria-current="page"' : ''}>${app.text(label)}${count ? `<span class="ex-count">${count}</span>` : ''}</button>`).join('')}</nav>`;
  const table = (app, key, columns, rows, empty) => `<div class="table-wrap ex-table" tabindex="0" data-scroll="ex-${key}" aria-label="${app.text(key.replaceAll('-', ' '))}"><table><thead><tr>${columns.map(col => `<th scope="col">${col}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${columns.length}" class="ex-empty">${app.text(empty)}</td></tr>`}</tbody></table></div>`;
  const row = (cells, isSelected = false) => `<tr${isSelected ? ' class="ex-selected"' : ''}>${cells.map(value => `<td>${value}</td>`).join('')}</tr>`;
  const search = (app, label, value) => `<form role="search" class="ex-search" data-submit="ex-search"><input type="search" name="query" placeholder="Search…" data-focus="ex-search"${attrs(app, { 'aria-label': `Search ${label}`, value: value || '' })}><button class="ex-sr">Search</button></form>`;
  const check = (app, label, action, id, checked) => `<input type="checkbox"${attrs(app, { 'aria-label': label, 'data-change': `ex-${action}`, 'data-focus': `ex-check-${id}`, 'data-id': id, ...(action === 'select' ? { 'data-click': 'ex-select-gesture' } : {}) })}${checked ? ' checked' : ''}>`;
  const options = (app, entries, selected, blank) => (blank == null ? '' : `<option value="">${app.text(blank)}</option>`) + entries.map(entry => {
    const [key, label] = Array.isArray(entry) ? entry : [entry, entry];
    return `<option value="${app.text(key)}"${String(key) === String(selected) ? ' selected' : ''}>${app.text(label)}</option>`;
  }).join('');
  const label = (app, name, control) => `<label class="ex-field"><span>${app.text(name)}</span>${control}</label>`;
  const inputField = (app, name, value, extra = {}) => `<input${attrs(app, { name, value: value ?? '', 'data-focus': `ex-${name}`, ...extra })}>`;
  const selectField = (app, name, entries, value, blank, required = false) => `<select name="${name}" data-focus="ex-${name}"${required ? ' required' : ''}>${options(app, entries, value, blank)}</select>`;
  const textarea = (app, name, value) => `<textarea name="${name}" data-focus="ex-${name}" rows="3">${app.text(value ?? '')}</textarea>`;
  const history = (app, events = []) => events.length ? `<ol class="ex-history">${events.slice().reverse().map(event => `<li><strong>${app.text(event.text)}</strong><span>${app.text(person(event.by)?.name || (event.by === 'system' ? 'System' : event.by || ''))} · ${date(event.at)}</span></li>`).join('')}</ol>` : '<p class="ex-note">No activity yet.</p>';
  const recordEvent = (record, action, text, extra) => (record.events ??= []).push({ action, text, by: data.actor, at: stamp(), ...extra });
  const finish = (app, message, focus) => { model.save(); app.draw(focus && `ex-${focus}`); app.notice(message); };

  data.operations.parties.products ??= [
    { id: 'product-print', name: 'Print production', kind: 'cost', visible: true, category: '460 - Printing', description: 'Client print production', unitPrice: 32, rate: '20% VAT', sku: 'PRINT-01' },
    { id: 'product-board', name: 'Presentation boards', kind: 'cost', visible: true, category: '429 - Office costs', description: 'A2 presentation board', unitPrice: 7.5, rate: '20% VAT', sku: 'BOARD-A2' },
    { id: 'product-design', name: 'Design services', kind: 'sale', visible: true, category: '200 - Sales', description: 'Studio design services', unitPrice: 80, rate: '20% VAT', sku: 'DESIGN' },
    { id: 'product-workshop', name: 'Workshop materials', kind: 'both', visible: true, category: '200 - Sales', description: 'Workshop materials', unitPrice: 20, rate: '20% VAT', sku: 'WORKSHOP' },
  ];
  data.settings.vehicles ??= [
    { id: 'vehicle-maya', owner: 'maya', name: 'Maya’s car', rate: 0.45, currency: 'GBP' },
    { id: 'vehicle-alex', owner: 'alex', name: 'Alex’s car', rate: 0.45, currency: 'GBP' },
    { id: 'vehicle-studio', owner: null, name: 'Studio van', rate: 0.22, currency: 'GBP' },
  ];
  const products = app => app.data.operations.parties.products;
  const productName = (app, id) => products(app).find(product => product.id === id || product.name === id)?.name || id || '';
  const productChoices = (app, kind) => products(app).filter(product => product.visible !== false && [kind, 'both'].includes(product.kind)).map(product => [product.id, product.name]);
  const categories = app => app.data.settings.categories.map(entry => typeof entry === 'object' ? entry.name : entry).filter(name => name && app.data.settings.listVisibility?.[name] !== false && !app.data.settings.archivedCategories?.includes(name));
  const keepChoice = (values, current, name = current) => current && !values.some(value => (Array.isArray(value) ? value[0] : value) === current) ? [[current, `${name} (not selectable for new coding)`], ...values] : values;

  function registerView(app, defaultTab) {
    const s = view(app);
    const tab = app.params.tab || s.tab || defaultTab;
    return (s.registers ??= {})[tab] ??= { tab, query: '', selected: [] };
  }
  const includes = (query, ...values) => values.some(value => String(value || '').toLowerCase().includes(query.toLowerCase().trim()));
  function visibleClaim(claim) {
    return Boolean(claim && (admin() || person(data.actor)?.accessAll || claim.owner === data.actor || claim.lane === 'approvals' && claim.approver === data.actor));
  }
  const claimById = id => claims().find(claim => claim.id === id && visibleClaim(claim));
  const claimItems = claim => claim.itemIds.map(model.get).filter(Boolean);
  const claimEditable = claim => claim?.lane === 'inbox' && can('create-claim') && (claim.owner === data.actor || admin() || person(data.actor)?.accessAll);
  const canClaim = item => Boolean(item && can('add-to-claim', item));
  function claimItemIssue(item) {
    if (!item.date) return 'Enter the document date.';
    if (data.settings.archivedCategories?.includes(item.category)) return 'Choose an active category.';
    return model.issues(item)[0] || '';
  }
  const approval = claim => ({ pending: 'Awaiting approval', approved: 'Approved', rejected: 'Rejected' })[claim.approval] || 'Not submitted';
  const claimReady = claim => {
    const items = claimItems(claim);
    return items.length > 0 && items.length === claim.itemIds.length && items.every(item => item.claimId === claim.id && !item.published && !item.ledgerId && !item.paperworkLedgerId && !claimItemIssue(item)) && new Set(items.map(item => item.currency)).size === 1;
  };
  const mustApprove = claim => Boolean(claim.approval === 'rejected' || claim.approvalRequired || data.settings.approvalRequired?.claim ||
    claimItems(claim).some(item => item.approval !== 'approved' && (item.approvalRequired || item.approval === 'rejected' || data.settings.approvalRequired?.cost)));
  const canActClaim = (action, claim) => {
    if (!visibleClaim(claim)) return false;
    const own = admin() || claim.owner === data.actor || person(data.actor)?.accessAll;
    const approved = claim.approval === 'approved';
    if (action === 'request') return claimEditable(claim) && claim.itemIds.length > 0;
    if (action === 'approve' || action === 'reject') return claim.lane === 'approvals' && claim.approval === 'pending' && claim.approver === data.actor;
    if (action === 'withdraw') return claim.lane === 'approvals' && claim.approval === 'pending' && (admin() || claim.requestedBy === data.actor);
    if (action === 'export') return own || claim.approver === data.actor;
    if (!own) return false;
    if (action === 'restore') return claim.lane === 'archive' && !claim.ledgerId;
    if (action === 'archive') return claim.lane === 'inbox' || claim.lane === 'approvals' && approved;
    if (action === 'publish') return data.connection.connected && (admin() || ['all', 'claims'].includes(person(data.actor)?.publish)) &&
      !claim.ledgerId && (claim.lane === 'inbox' || claim.lane === 'approvals' && approved) && (approved || !mustApprove(claim)) && claimReady(claim);
    return false;
  };
  function totals(items) {
    const byCurrency = new Map();
    for (const item of items) {
      const currency = item.currency || 'GBP';
      const pair = byCurrency.get(currency) || { total: 0, tax: 0, complete: true };
      pair.complete &&= item.total != null;
      pair.total += minor(item.total); pair.tax += minor(item.tax);
      byCurrency.set(currency, pair);
    }
    const format = key => [...byCurrency].map(([currency, pair]) => key === 'total' && !pair.complete ? 'Incomplete' : money(pair[key] / 100, currency)).join(' / ') || '—';
    return [format('total'), format('tax')];
  }
  function claimStatus(app, claim) {
    if (claim.lane === 'archive') return claim.ledgerId ? tag(app, 'Published', 'green') : tag(app, 'Archived');
    return claimReady(claim) ? tag(app, 'Ready', 'green') : tag(app, 'To review', 'amber');
  }
  function findClaims(r) {
    return claims().filter(claim => visibleClaim(claim) && claim.lane === r.tab && includes(r.query, claim.id, claim.name, person(claim.owner)?.name, claim.endDate));
  }
  const selectedFrom = (records, r) => records.filter(record => r.selected.includes(record.id));
  const selectionHead = (app, rows, r) => rows.length ? check(app, 'Select all visible rows', 'all', 'all', rows.every(record => r.selected.includes(record.id))) : '';
  const claimLink = (app, claim) => link(app, claim.name, 'expense-claims', { id: claim.id }, `claim-${claim.id}`);
  function claimRegister(app) {
    const r = registerView(app, 'inbox');
    const found = findClaims(r);
    const selected = selectedFrom(found, r);
    const available = action => selected.length && selected.every(claim => canActClaim(action, claim));
    const count = lane => claims().filter(claim => visibleClaim(claim) && claim.lane === lane).length;
    return `${heading(app, 'Expense claims', can('create-claim') ? link(app, 'Create expense claim', 'expense-claims', { create: true }, 'create', 'button primary') : '')}
      ${tabs(app, r.tab, [['inbox', 'Inbox', count('inbox')], ['approvals', 'Approvals', count('approvals')], ['archive', 'Archive']])}
      <div class="toolbar ex-toolbar"><div>${button(app, 'Publish', 'claim-command', { value: 'publish', disabled: !available('publish'), focus: 'publish' })}
      ${button(app, r.tab === 'archive' ? 'Return to inbox' : 'Archive', 'claim-command', { value: r.tab === 'archive' ? 'restore' : 'archive', disabled: !available(r.tab === 'archive' ? 'restore' : 'archive'), focus: 'archive' })}
      ${button(app, 'Submit for approval', 'claim-command', { value: 'request', disabled: !available('request'), focus: 'request' })}
      ${r.tab === 'approvals' ? button(app, 'Approve', 'claim-command', { value: 'approve', disabled: !available('approve'), focus: 'approve' }) + button(app, 'Reject', 'claim-command', { value: 'reject', disabled: !available('reject'), focus: 'reject' }) : ''}
      ${button(app, 'Export', 'claim-command', { value: 'export', disabled: !available('export'), focus: 'export' })}</div>${search(app, 'expense claims', r.query)}</div>
      ${table(app, 'expense-claims', [selectionHead(app, found, r), 'Publishing status', 'New items', 'Claim for', 'Type', 'Name', 'End date', 'Total', 'Tax', 'Approval status', ''], found.map(claim => row([
        check(app, `Select ${claim.name}`, 'select', claim.id, r.selected.includes(claim.id)), claimStatus(app, claim), claim.lane === 'inbox' ? claim.itemIds.length || '—' : '—', app.text(person(claim.owner)?.name || claim.owner), 'Regular', claimLink(app, claim), date(claim.endDate), ...totals(claimItems(claim)), tag(app, approval(claim), claim.approval === 'rejected' ? 'rose' : ''), canActClaim('publish', claim) ? button(app, 'Publish', 'claim-command', { value: 'publish', id: claim.id, focus: `publish-${claim.id}` }) : '',
      ], r.selected.includes(claim.id))).join(''), r.query ? 'No claims match your search.' : 'No expense claims in this view.')}
      <footer class="ex-register-footer">Showing ${found.length} of ${count(r.tab)} claims</footer>`;
  }
  function claimDraft(app, claim) {
    const s = view(app);
    const selected = [...new Set((app.params.itemIds || []).map(String))];
    const key = claim?.id || `new:${selected.join(',')}`;
    const owner = claim?.owner || selected.map(model.get).find(canClaim)?.owner || data.actor;
    return (s.drafts ??= {})[key] ??= { key, name: claim?.name || '', owner, endDate: claim?.endDate || today(), ids: claim ? claim.itemIds.slice() : selected.filter(id => canClaim(model.get(id))) };
  }
  function claimEditor(app, claim) {
    if (!can('create-claim') || claim && !claimEditable(claim)) return unavailable('Expense claim');
    const d = claimDraft(app, claim);
    const candidates = allCosts().filter(item => (canClaim(item) && item.owner === d.owner) || claim?.itemIds.includes(item.id));
    const visibleIds = new Set(candidates.filter(item => item.owner === d.owner).map(item => item.id));
    const excluded = d.ids.filter(id => !visibleIds.has(id));
    const skipped = !claim && (app.params.itemIds || []).some(id => !canClaim(model.get(id)));
    return `${trail(app, 'Expense claims', claim ? 'Edit expense claim' : 'Create expense claim', 'expense-claims')}${heading(app, claim ? 'Edit expense claim' : 'Create expense claim')}
      <form class="ex-form ex-editor" data-submit="ex-claim-save"${claim ? attrs(app, { 'data-id': claim.id }) : ''} data-input="ex-claim-draft" data-change="ex-claim-draft">
      <div class="ex-fields">${label(app, 'Name', inputField(app, 'name', d.name, { required: '', maxlength: '120' }))}
      ${label(app, 'Claim for', selectField(app, 'owner', people().filter(user => admin() || person(data.actor)?.accessAll || user.id === data.actor).map(user => [user.id, user.name]), d.owner, null, true))}
      ${label(app, 'End date', inputField(app, 'endDate', d.endDate, { required: '', type: 'date' }))}</div>
      <h2>Costs items</h2><p class="ex-note">Selected receipts move to Costs Archive as In expense claim. Their source, coding and owner are kept.</p>
      ${skipped ? '<p class="ex-warning">Some starting items are no longer eligible. Review the selection before saving.</p>' : ''}
      ${excluded.length ? `<div class="ex-warning"><p>These items cannot be included for this claim owner. Change the owner or remove the items:</p>${excluded.map(id => {
        const item = model.get(id);
        const name = model.visible(item) ? `${item.party || item.filename} · ${person(item.owner)?.name || item.owner}` : 'Item no longer available';
        return `<label>${check(app, `Include ${name}`, 'claim-item', id, true)} ${app.text(name)}</label>`;
      }).join('')}</div>` : ''}
      ${table(app, 'eligible-costs', ['Include', 'Supplier', 'Date', 'Reference', 'Amount', 'Source'], candidates.filter(item => visibleIds.has(item.id)).map(item => row([
        check(app, `Include ${item.filename}`, 'claim-item', item.id, d.ids.includes(item.id)), app.text(item.party || '—'), date(item.date), app.text(item.reference || '—'), money(item.total, item.currency), link(app, item.filename, 'detail', { id: item.id }, `cost-${item.id}`) +
          (claimItemIssue(item) ? `<small class="ex-discrepancy">${app.text(claimItemIssue(item))}</small>` : ''),
      ], d.ids.includes(item.id))).join(''), 'No eligible Costs items for this owner.')}
      ${errorSlot}<div class="ex-form-actions">${button(app, 'Cancel', 'claim-cancel')}${submitButton(claim ? 'Save changes' : 'Create expense claim')}</div></form>`;
  }
  function saveClaim(app, form) {
    const previous = form.dataset.id && claimById(form.dataset.id);
    if (!can('create-claim') || form.dataset.id && !claimEditable(previous)) return error(form, 'This claim cannot be edited.');
    const d = claimDraft(app, previous);
    const name = d.name.trim();
    if (!name || !d.endDate || !people().some(user => user.id === d.owner) || !(admin() || person(data.actor)?.accessAll || d.owner === data.actor)) return error(form, 'Enter a name, an active owner and an end date.');
    const items = d.ids.map(model.get);
    if (!items.length) return error(form, 'Select at least one Costs item.');
    if (items.some(item => !item || item.owner !== d.owner || !(canClaim(item) || previous && item.claimId === previous.id))) return error(form, 'Only eligible Costs items for the claim owner can be included.');
    const incomplete = items.find(claimItemIssue);
    if (incomplete) return error(form, `${incomplete.filename}: ${claimItemIssue(incomplete)} Open the source in Costs to correct it before saving.`);
    if (new Set(items.map(item => item.currency)).size > 1) return error(form, 'Use a separate claim for each currency. This workspace does not convert expenses.');
    if (items.some(item => item.date > d.endDate)) return error(form, 'Set the claim end date on or after the latest document date.');
    const claim = previous || { id: idFor('CL'), lane: 'inbox', itemIds: [], events: [], approver: null, approvalRequired: Boolean(data.settings.approvalRequired?.claim) };
    const changed = name !== claim.name || d.owner !== claim.owner || d.endDate !== claim.endDate ||
      claim.itemIds.length !== d.ids.length || claim.itemIds.some(id => !d.ids.includes(id));
    if (changed && claim.approval === 'approved') {
      Object.assign(claim, { approval: null, approver: null, approvedBy: null, approvalRequired: true });
      recordEvent(claim, 'reset-approval', 'This claim changed after approval and must be approved again.');
    }
    for (const item of claimItems(claim)) {
      if (d.ids.includes(item.id)) continue;
      Object.assign(item, { lane: 'inbox', claimId: null });
      delete item.archiveReason;
      recordEvent(item, 'remove-from-claim', `Returned to Costs inbox from ${claim.id}.`, { relatedId: claim.id });
    }
    for (const item of items) {
      if (item.claimId === claim.id) continue;
      Object.assign(item, { lane: 'archive', claimId: claim.id, archiveReason: 'claim' });
      recordEvent(item, 'add-to-claim', `Added to expense claim ${claim.id}.`, { relatedId: claim.id });
    }
    Object.assign(claim, { name, owner: d.owner, endDate: d.endDate, itemIds: d.ids.slice() });
    recordEvent(claim, previous ? 'edit' : 'create', previous ? 'Claim details and included items saved.' : 'Expense claim created.');
    if (!previous) claims().unshift(claim);
    delete view(app).drafts[d.key];
    model.save();
    app.go('expense-claims', { id: claim.id }, { replace: true });
    app.notice(previous ? 'Expense claim updated.' : 'Expense claim created.');
  }
  const safeSource = file => typeof file?.dataUrl === 'string' && /^data:(?:image\/(?:jpeg|png)|application\/pdf);base64,[A-Za-z0-9+/=\s]+$/.test(file.dataUrl) ? file.dataUrl : '';
  function sourceView(app, item, file) {
    const src = safeSource(file);
    const name = file?.name || item.filename || 'Original document';
    const type = src.slice(5).split(';', 1)[0];
    return `<figure class="ex-source"><figcaption><span>${app.text(name)}</span>${src ? `<a download="${app.text(name)}" href="${app.text(src)}">Download original</a>` : file?.source && model.visible(model.get(file.source)) ? link(app, 'Open linked original', 'detail', { id: file.source }, `source-${file.source}`) : ''}</figcaption>
      <div class="ex-source-canvas">${type === 'application/pdf' ? `<object type="application/pdf" data="${app.text(src)}" aria-label="${app.text(name)}"><p>PDF preview is unavailable. Use Download original.</p></object>` : type.startsWith('image/') ? `<img alt="${app.text(name)}" src="${app.text(src)}">` : `<pre>${app.text((file?.lines?.length ? file.lines : item.paper || []).join('\n') || 'No preview is available for this source.')}</pre>`}</div></figure>`;
  }
  function attachmentCompare(app, claim, s) {
    const files = claimItems(claim).flatMap(item => item.files.map((file, index) => ({ key: `${item.id}:${index}`, item, file, index })));
    if (!files.length) return '<p class="ex-note">No attachments. Edit the claim to include a receipt.</p>';
    const counts = new Map();
    for (const entry of files) counts.set(entry.file.name, (counts.get(entry.file.name) || 0) + 1);
    return `<div class="ex-compare">${(files.length > 1 ? ['left', 'right'] : ['left']).map((side, index) => {
      const chosen = files.find(entry => entry.key === s[side]) || files[index];
      return `<section><label class="ex-compare-picker"><span>${index ? 'Compare with' : 'Attachment'}</span><select data-change="ex-compare" data-value="${side}" data-focus="ex-compare-${side}">${options(app, files.map(entry => [entry.key, `${entry.item.reference || entry.item.party || entry.item.id} · ${entry.file.name}${counts.get(entry.file.name) > 1 ? ` (${entry.index + 1})` : ''}`]), chosen.key)}</select></label>${sourceView(app, chosen.item, chosen.file)}</section>`;
    }).join('')}</div>`;
  }
  function claimDetail(app, claim) {
    const s = view(app, `claim:${claim.id}`);
    const panel = s.panel || 'items';
    const items = claimItems(claim);
    const action = (text, value) => canActClaim(value, claim) ? button(app, text, 'claim-command', { value, id: claim.id, focus: value, className: value === 'publish' || value === 'approve' ? 'button primary' : '' }) : '';
    const [total, tax] = totals(items);
    const approvalNeeded = mustApprove(claim) && !['approved', 'pending'].includes(claim.approval);
    return `${trail(app, 'Expense claims', claim.id, 'expense-claims', { tab: claim.lane })}${heading(app, claim.name, `<div class="ex-actions">${claimEditable(claim) ? link(app, 'Edit claim', 'expense-claims', { id: claim.id, edit: true }, 'edit', 'button') : ''}${action('Submit for approval', 'request')}${action('Withdraw request', 'withdraw')}${action('Approve', 'approve')}${action('Reject', 'reject')}${action('Publish', 'publish')}${action('Archive', 'archive')}${action('Return to inbox', 'restore')}${action('Export', 'export')}</div>`)}
      <dl class="ex-facts"><div><dt>Claim for</dt><dd>${app.text(person(claim.owner)?.name || claim.owner)}</dd></div><div><dt>End date</dt><dd>${date(claim.endDate)}</dd></div><div><dt>Total</dt><dd>${total}</dd></div><div><dt>Tax</dt><dd>${tax}</dd></div><div><dt>Approval</dt><dd>${app.text(approval(claim))}${claim.approver && claim.approval === 'pending' ? ` · ${app.text(person(claim.approver)?.name || claim.approver)}` : ''}</dd></div><div><dt>Publishing status</dt><dd>${claimStatus(app, claim)} ${claim.ledgerId && can('ledger') ? link(app, 'View payable', 'ledger', { id: claim.ledgerId }, 'claim-ledger') : ''}</dd></div></dl>
      ${claim.approval === 'rejected' ? `<p class="ex-warning"><strong>Rejected:</strong> ${app.text(claim.rejection || '')}</p>` : claim.approval === 'pending' && claim.requestNote ? `<p class="ex-note">${app.text(claim.requestNote)}</p>` : ''}
      ${!data.connection.connected && !claim.ledgerId ? '<p class="ex-note">Accounting software is disconnected. Export the claim instead of publishing.</p>' : ''}
      ${approvalNeeded && claim.lane === 'inbox' ? '<p class="ex-note">This expense claim must be approved before it can be published.</p>' : ''}
      ${tabs(app, panel, [['items', 'Items', items.length], ['attachments', 'Attachments'], ['history', 'History']], 'panel')}
      ${panel === 'attachments' ? attachmentCompare(app, claim, s) : panel === 'history' ? history(app, claim.events) : table(app, 'claim-items', ['Supplier', 'Date', 'Reference', 'Category', 'Total', 'Tax', 'Source'], items.map(item => row([
        app.text(item.party || '—'), date(item.date), app.text(item.reference || '—'), app.text(item.category || productName(app, item.product) || '—'), money(item.total, item.currency), money(item.tax, item.currency), model.visible(item) ? link(app, item.filename, 'detail', { id: item.id }, `claim-source-${item.id}`) : app.text(item.filename),
      ])).join(''), 'No Costs items in this claim.')}`;
  }
  function claimDestination(app) {
    const claim = app.params.id && claimById(app.params.id);
    if (app.params.id && !claim) return unavailable('Expense claim');
    if (app.params.create || app.params.itemIds || app.params.edit) return claimEditor(app, claim);
    return claim ? claimDetail(app, claim) : claimRegister(app);
  }
  const claimCommands = {
    request: ['Submit for approval', 'Submit for approval'], approve: ['Approve expense claim', 'Approve'], reject: ['Reject expense claim', 'Reject'],
    withdraw: ['Withdraw approval request', 'Withdraw request'], archive: ['Archive expense claim', 'Archive'], restore: ['Return expense claim to inbox', 'Return to inbox'], publish: ['Publish as payable', 'Publish payable'], export: ['Export expense claims', 'Export'],
  };
  function openClaimCommand(app, command, selected) {
    if (!selected.length || !selected.every(claim => canActClaim(command, claim))) return app.notice('This action is not available for the selected claims.');
    const summary = `<ul class="ex-selection-list">${selected.map(claim => `<li><strong>${app.text(claim.name)}</strong> <span>${totals(claimItems(claim))[0]}</span></li>`).join('')}</ul>`;
    const fields = {
      request: label(app, 'Approver', selectField(app, 'approver', people().filter(user => !selected.some(claim => claim.owner === user.id)).map(user => [user.id, user.name]), data.settings.approver, 'Choose an approver', true)) + label(app, 'Note', textarea(app, 'note')),
      reject: label(app, 'Reason', `<textarea name="reason" required data-focus="ex-reason" rows="3"></textarea>`),
      publish: '<p class="ex-note">Each claim creates one draft payable for the claim owner, with a separate line and retained sources for each Costs item. Nothing is sent to Xero.</p>',
      archive: '<p class="ex-note">Filing a claim does not create a payable. Its Costs items remain in the claim.</p>',
      export: label(app, 'Format', selectField(app, 'format', [['CSV', 'CSV · one row per Costs item'], ['PDF', 'PDF · document bundle'], ['ZIP', 'ZIP · original files']], 'CSV', null)),
    };
    const [title, actionLabel] = claimCommands[command];
    dialogForm(app, title, 'claim-command', summary + (fields[command] || ''), actionLabel,
      ({ request: 'approver', reject: 'reason', export: 'format' })[command] || 'submit', { 'data-value': command, 'data-ids': JSON.stringify(selected.map(claim => claim.id)) });
  }
  async function exportEntry(app, entry, form) {
    const submit = form?.querySelector('[type="submit"], button:not([type])');
    if (submit) submit.disabled = true;
    try {
      if (entry.format === 'CSV') app.csv(entry.name, entry.rows);
      else await window.DextFiles.download(entry);
    } catch (cause) {
      const message = cause?.message || 'The file could not be prepared.';
      if (submit) submit.disabled = false;
      if (form?.isConnected) error(form, message); else app.notice(message);
      return false;
    }
    data.exports.unshift(entry);
    model.save();
    if (form?.isConnected) app.close();
    app.notice(`${entry.format} export generated.`);
    return true;
  }
  function claimExport(app, form, selected, format) {
    const items = selected.flatMap(claim => claimItems(claim).map(item => ({ claim, item })));
    if (!items.length) return error(form, 'Include at least one Costs item before exporting.');
    if (format === 'CSV' && items.some(({ item }) => item.total == null)) return error(form, 'Complete the total on each Costs item before exporting CSV.');
    const rows = [['Claim ID', 'Claim', 'Claim for', 'End date', 'Item ID', 'Source', 'Supplier', 'Reference', 'Date', 'Category', 'Total', 'Tax', 'Currency'],
      ...items.map(({ claim, item }) => [claim.id, claim.name, person(claim.owner)?.name, claim.endDate, item.id, item.filename, item.party, item.reference, item.date, item.category, item.total, item.tax, item.currency])];
    const entry = { id: idFor('export'), name: selected.length === 1 ? selected[0].name : 'Expense claims', kind: 'claim', format,
      csvFormat: format === 'CSV' ? 'Default CSV' : '', count: selected.length, itemIds: selected.map(claim => claim.id),
      by: data.actor, byName: person(data.actor)?.name, at: stamp(), status: 'Ready', rows };
    if (format !== 'CSV') {
      entry.documents = items.map(({ item }) => ({ id: item.id, filename: item.filename, files: structuredClone(item.files) }));
      if (format === 'ZIP') entry.zipNaming = 'Item ID and filename';
    }
    return exportEntry(app, entry, form);
  }
  function publishClaim(claim) {
    const items = claimItems(claim);
    const ledgerId = idFor('payable');
    const lines = items.map(item => ({ sourceItemId: item.id, reference: item.reference, party: item.party, description: item.description || item.filename,
      date: item.date, category: item.category, product: item.product, total: item.total, tax: item.tax, currency: item.currency }));
    const entry = { id: ledgerId, sourceClaimId: claim.id, party: person(claim.owner)?.name || claim.owner, reference: claim.id, date: claim.endDate,
      total: items.reduce((value, item) => value + minor(item.total), 0) / 100, tax: items.reduce((value, item) => value + minor(item.tax), 0) / 100,
      currency: items[0].currency, status: 'Draft', kind: 'payable', category: [...new Set(lines.map(line => line.category).filter(Boolean))].join(', '), lineItems: lines,
      attachments: items.flatMap(item => item.files.map((file, fileIndex) => ({ name: file.name, source: file.source || item.id, itemId: item.id, fileIndex, fingerprint: file.fingerprint }))) };
    data.ledger.unshift(entry);
    Object.assign(claim, { lane: 'archive', ledgerId, publishedAt: stamp() });
    for (const item of items) recordEvent(item, 'claim-published', `Included in payable for expense claim ${claim.id}.`, { relatedId: claim.id, ledgerId });
  }
  function doClaimCommand(app, form) {
    const command = form.dataset.value;
    const selected = JSON.parse(form.dataset.ids).map(claimById);
    if (!selected.length || !selected.every(claim => canActClaim(command, claim))) return error(form, 'One or more claims have changed. Close this dialog and review the register.');
    const values = new FormData(form);
    if (command === 'export') return claimExport(app, form, selected, values.get('format'));
    const approver = values.get('approver');
    const reason = String(values.get('reason') || '').trim();
    if (command === 'request' && (!people().some(user => user.id === approver) || selected.some(claim => claim.owner === approver))) return error(form, 'Choose an active approver other than the claim owner.');
    if (command === 'reject' && !reason) return error(form, 'Enter a reason for rejecting the claim.');
    let message;
    for (const claim of selected) {
      switch (command) {
        case 'request':
          Object.assign(claim, { lane: 'approvals', approval: 'pending', approver, requestedBy: data.actor, submittedAt: stamp(), requestNote: String(values.get('note') || '').trim() });
          message = `Submitted for approval to ${person(approver).name}.`; break;
        case 'approve': Object.assign(claim, { approval: 'approved', approvedBy: data.actor }); message = 'Expense claim approved.'; break;
        case 'reject': Object.assign(claim, { lane: 'inbox', approval: 'rejected', rejection: reason }); message = `Returned to inbox: ${reason}`; break;
        case 'withdraw': Object.assign(claim, { lane: 'inbox', approval: claim.rejection ? 'rejected' : null, approver: null }); message = 'Approval request withdrawn.'; break;
        case 'archive': claim.lane = 'archive'; message = 'Expense claim archived without publishing.'; break;
        case 'restore': claim.lane = 'inbox'; message = 'Expense claim returned to inbox.'; break;
        case 'publish': publishClaim(claim); message = 'Draft payable created in the local ledger.'; break;
      }
      recordEvent(claim, command, message);
    }
    app.close();
    finish(app, selected.length > 1 ? `${selected.length} claims updated. ${message}` : message);
  }

  const trips = () => data.operations.mileage ??= [];
  const vehicles = driver => data.settings.vehicles.filter(vehicle => !vehicle.owner || vehicle.owner === driver);
  const taxYear = value => {
    if (!value) return '';
    const year = Number(value.slice(0, 4));
    return value.slice(5) < '04-06' ? year - 1 : year;
  };
  const unit = () => data.settings.mileage?.distanceUnit === 'Kilometres' ? 'km' : 'mi';
  const distanceFor = (miles, distanceUnit) => miles * (distanceUnit === 'km' ? 1.609344 : 1);
  const asMiles = (distance, distanceUnit) => distance / (distanceUnit === 'km' ? 1.609344 : 1);
  const showDistance = (miles, distanceUnit = unit()) => `${numberFormat.format(distanceFor(miles, distanceUnit))} ${distanceUnit}`;
  const canSeeTrip = trip => Boolean(trip && (admin() || person(data.actor)?.accessAll || trip.driver === data.actor));
  const samples = [
    { id: 'm1', from: 'London, UK', to: 'Leeds, UK', via: 'M1 via Leicester', miles: 195.4, path: 'M334 291 317 268 299 244 285 216 281 191 262 164', end: [262, 164] },
    { id: 'a1', from: 'London, UK', to: 'Leeds, UK', via: 'A1(M) via Peterborough', miles: 202.7, path: 'M334 291 347 255 342 231 331 206 308 177 262 164', end: [262, 164] },
    { id: 'm4', from: 'London, UK', to: 'Bristol, UK', via: 'M4 via Reading', miles: 119.2, path: 'M334 291 299 286 269 285 239 276 207 278 184 288', end: [184, 288] },
    { id: 'm40', from: 'London, UK', to: 'Birmingham, UK', via: 'M40 via Oxford', miles: 126.6, path: 'M334 291 307 283 276 264 247 237 225 225', end: [225, 225] },
  ];
  const routeSample = d => samples.find(sample => sample.id === d.sample);
  function mileageDraft(app, trip) {
    const key = trip?.id || 'new';
    const driver = trip?.driver || data.actor;
    return (view(app).drafts ??= {})[key] ??= trip ? { ...trip } :
      { driver, vehicleId: vehicles(driver)[0]?.id || '', date: today(), from: '', to: '', tripType: 'One-way', distance: '', passengers: 0, description: '', sample: '', unit: unit() };
  }
  function tripCalculation(d, vehicle) {
    const miles = asMiles(Number(d.distance) || 0, d.unit);
    const passengerRate = Number(vehicle?.passengerRate ?? 0);
    const rate = Number(vehicle?.rate ?? 0);
    const total = minor(miles * (rate + Number(d.passengers) * passengerRate)) / 100;
    const fuelVatMissing = Boolean(data.settings.mileage?.vat && !vehicle?.fuelVatPerMile);
    const tax = data.settings.mileage?.vat && vehicle?.fuelVatPerMile ? Math.min(total, minor(miles * vehicle.fuelVatPerMile) / 100) : 0;
    return { miles, total, tax, passengerRate, rate, currency: vehicle?.currency || 'GBP', fuelVatMissing };
  }
  function driverDistance(d) {
    const year = taxYear(d.date);
    let miles = 0;
    for (const trip of trips()) if (trip.driver === d.driver && trip.itemId && taxYear(trip.date) === year) miles += trip.miles;
    return showDistance(miles, d.unit);
  }
  function routeMap(app, d) {
    const sample = routeSample(d);
    const zoom = Number(view(app).mapZoom || 1);
    const halfWidth = 230 / zoom, halfHeight = 170 / zoom;
    const x = sample ? Math.max(halfWidth, Math.min(460 - halfWidth, (334 + sample.end[0]) / 2)) : 230;
    const y = sample ? Math.max(halfHeight, Math.min(340 - halfHeight, (291 + sample.end[1]) / 2)) : 170;
    return `<section class="ex-map" data-ex-map aria-label="Trip route"><div class="ex-map-options"><label>Offline route samples ${selectField(app, 'sample', samples.map(entry => [entry.id, `${entry.from.split(',')[0]} → ${entry.to.split(',')[0]} · ${entry.via}`]), d.sample, 'Manual distance')}</label><p>${sample ? `${app.text(sample.via)} · ${showDistance(sample.miles, d.unit)} one way` : 'Enter a measured distance, or choose a route sample to fill the trip.'}</p></div>
      <svg viewBox="${x - halfWidth} ${y - halfHeight} ${halfWidth * 2} ${halfHeight * 2}" role="img" aria-labelledby="ex-map-title"><title id="ex-map-title">${sample ? app.text(`Sample route from ${d.from} to ${d.to} via ${sample.via}`) : 'Schematic map of England, no route selected'}</title>
      <path class="ex-land" d="M61 1 69 26 93 34 113 24 139 32 156 21 175 8 221 0h105l-7 29 11 29-9 21 22 35 24 24 8 26-5 18 28 22 4 32 12 13-9 22-22 10-14 25-42 7-38-3-64 10-24 15-55-6-28 11-25-10 39-21 6-18 25-16-22-16-40-13 23-18-5-14 14-15-28-11-18 8 9-25 25-11 19-25-11-17 24-20-37-28-23 10-22-15L35 6Z"/>
      <path class="ex-map-road" d="M100 248 184 288 217 270 276 264 334 291 385 279M184 288 225 225 234 193 262 164 271 131 279 80M142 152 185 171 223 176 262 164 327 142M225 225 288 217 328 206 374 220M231 56 221 121 234 193M129 304 184 288"/>
      <path class="ex-map-river" d="M235 88q33 15 45 41t77 19M268 286q24 10 54 6t67-23M154 257q28 10 39 0t15-27"/>
      <g class="ex-map-label"><text x="225" y="88">ENGLAND</text><text x="69" y="218">WALES</text><text x="174" y="147">Manchester</text><text x="262" y="151">Leeds</text><text x="197" y="214">Birmingham</text><text x="152" y="306">Bristol</text><text x="342" y="309">London</text></g>
      ${sample ? `<path class="ex-map-route" d="${sample.path}"/><g class="ex-map-pin"><circle cx="334" cy="291" r="10"/><text x="334" y="295">A</text><circle cx="${sample.end[0]}" cy="${sample.end[1]}" r="10"/><text x="${sample.end[0]}" y="${sample.end[1] + 4}">B</text></g>` : ''}</svg>
      <div class="ex-map-scale">Route illustration · not for navigation</div><div class="ex-map-zoom">${button(app, '+', 'map-zoom', { value: 0.25, focus: 'map-in', title: 'Zoom in', disabled: zoom >= 2 })}${button(app, '−', 'map-zoom', { value: -0.25, focus: 'map-out', title: 'Zoom out', disabled: zoom <= 1 })}</div></section>`;
  }
  function mileageEditor(app, trip) {
    if (!can('create-claim') || trip?.itemId) return unavailable('Mileage claim');
    const d = mileageDraft(app, trip);
    const available = vehicles(d.driver);
    const vehicle = available.find(entry => entry.id === d.vehicleId);
    const calc = tripCalculation(d, vehicle);
    const field = (name, title, extra) => label(app, title, inputField(app, name, d[name], extra));
    return `${trail(app, 'Mileage', trip ? 'Held trip' : 'Create mileage claim', 'mileage')}${heading(app, trip ? 'Held mileage claim' : 'Create mileage claim')}
      <form class="ex-mile-editor" data-submit="ex-mile-save" data-input="ex-mile-draft" data-change="ex-mile-draft"${trip ? attrs(app, { 'data-id': trip.id }) : ''}>
      ${routeMap(app, d)}<section class="ex-form ex-editor ex-mile-form" aria-label="Trip details"><h2>Trip details</h2>
      ${label(app, 'Driver', selectField(app, 'driver', people().filter(user => admin() || person(data.actor)?.accessAll || user.id === data.actor).map(user => [user.id, user.name]), d.driver, null, true))}
      ${label(app, 'Vehicle', selectField(app, 'vehicleId', available.map(entry => [entry.id, `${entry.name} · ${perMile(entry.rate, entry.currency)}`]), d.vehicleId, 'Choose a vehicle', true))}
      ${button(app, 'Add a vehicle', 'vehicle-add', { className: 'ex-link' })}
      <div class="ex-field ex-mile-readonly"><span>Distance claimed for tax year</span><output data-ex-driver-distance>${driverDistance(d)}</output></div>
      ${field('date', 'Date', { type: 'date', required: '' })}${field('from', 'From', { maxlength: '100' })}${field('to', 'To', { maxlength: '100' })}
      <fieldset class="ex-trip-type"><legend>Trip type</legend>${['One-way', 'Round trip'].map(value => `<label><input type="radio" name="tripType" value="${value}" data-focus="ex-type-${value}"${d.tripType === value ? ' checked' : ''}> ${value}</label>`).join('')}</fieldset>
      ${field('distance', `Total distance (${d.unit})`, { type: 'number', step: '0.01', min: '0.01', required: '' })}
      ${field('passengers', 'Passengers', { type: 'number', step: '1', min: '0', required: '' })}${label(app, 'Description', textarea(app, 'description', d.description))}
      <details class="ex-calculation"${view(app).showCalculation ? ' open' : ''}><summary data-click="ex-mile-calculation" data-focus="ex-calculation">Show trip calculation</summary><div data-ex-mile-breakdown>${calculation(calc, d)}</div></details>
      <div class="ex-mile-total"><strong>Total reimbursement</strong><output data-ex-mile-total aria-live="polite">${money(calc.total, calc.currency)}</output></div>
      ${errorSlot}<div class="ex-form-actions"><button class="button" name="intent" value="hold" data-focus="ex-hold">Save on hold</button><button class="button primary" name="intent" value="submit" data-focus="ex-submit">Create claim</button></div></section></form>`;
  }
  function calculation(calc, d) {
    return `${showDistance(calc.miles, 'mi')} × ${perMile(calc.rate, calc.currency)}${calc.passengerRate && Number(d.passengers) ? ` + ${Number(d.passengers)} × ${perMile(calc.passengerRate, calc.currency)} per passenger` : ''}<br>Tax included: ${money(calc.tax, calc.currency)}${calc.fuelVatMissing ? ' · no fuel VAT rate configured for this vehicle' : ''}`;
  }
  function changeMileage(app, el, repaint) {
    const trip = app.params.id && trips().find(entry => entry.id === app.params.id && canSeeTrip(entry));
    const d = mileageDraft(app, trip);
    const { name, value } = el;
    if (!name || !Object.hasOwn(d, name) || el.type === 'radio' && !el.checked) return;
    d[name] = value;
    if (name === 'driver' && !vehicles(value).some(vehicle => vehicle.id === d.vehicleId)) d.vehicleId = vehicles(value)[0]?.id || '';
    if (name === 'sample' && routeSample(d)) {
      const sample = routeSample(d);
      Object.assign(d, { from: sample.from, to: sample.to });
    }
    if (['from', 'to', 'distance'].includes(name) && d.sample) {
      const sample = routeSample(d);
      const expected = distanceFor(sample.miles * (d.tripType === 'Round trip' ? 2 : 1), d.unit).toFixed(2);
      if (!same(d.from, sample.from) || !same(d.to, sample.to) || name === 'distance' && Number(d.distance) !== Number(expected)) d.sample = '';
    }
    if (['sample', 'tripType'].includes(name) && routeSample(d)) d.distance = distanceFor(routeSample(d).miles * (d.tripType === 'Round trip' ? 2 : 1), d.unit).toFixed(2);
    const form = el.form;
    const calc = tripCalculation(d, vehicles(d.driver).find(entry => entry.id === d.vehicleId));
    if (repaint && ['driver', 'sample', 'tripType'].includes(name)) return app.draw(el.dataset.focus);
    const map = form.querySelector('[data-ex-map]');
    if (!d.sample && map.querySelector('.ex-map-route')) map.outerHTML = routeMap(app, d);
    if (name === 'date') form.querySelector('[data-ex-driver-distance]').textContent = driverDistance(d);
    form.querySelector('[data-ex-mile-total]').textContent = money(calc.total, calc.currency);
    form.querySelector('[data-ex-mile-breakdown]').innerHTML = calculation(calc, d);
  }
  function saveTrip(app, form, hold) {
    const previous = form.dataset.id && trips().find(trip => trip.id === form.dataset.id && canSeeTrip(trip));
    if (!can('create-claim') || form.dataset.id && (!previous || previous.itemId)) return error(form, 'This trip cannot be edited.');
    const d = mileageDraft(app, previous);
    const vehicle = vehicles(d.driver).find(entry => entry.id === d.vehicleId);
    if ((!admin() && !person(data.actor)?.accessAll && d.driver !== data.actor) || !people().some(user => user.id === d.driver) || !vehicle) return error(form, 'Select an active driver and a vehicle for that driver.');
    if (!d.date || !(Number(d.distance) > 0) || !Number.isInteger(Number(d.passengers)) || Number(d.passengers) < 0) return error(form, 'Enter a trip date, a positive distance and a whole passenger count.');
    const calc = tripCalculation(d, vehicle);
    const trip = { ...d, ...calc, vehicleName: vehicle.name, id: previous?.id || idFor('MI'), itemId: previous?.itemId || null };
    if (!hold) {
      const paper = ['MILEAGE CLAIM', trip.id, `${person(trip.driver).name} · ${trip.vehicleName}`, `Trip date: ${trip.date}`,
        `${trip.from || 'Start not entered'} → ${trip.to || 'Destination not entered'} · ${trip.tripType}`, `${showDistance(trip.miles, trip.unit)} · ${routeSample(trip)?.via || 'Manual distance'}`,
        `${perMile(trip.rate, trip.currency)} · Passengers: ${trip.passengers}`, trip.description, `Tax: ${money(trip.tax, trip.currency)}`, `Total: ${money(trip.total, trip.currency)}`];
      const coding = { party: data.settings.mileage?.supplier || 'Mileage', category: data.settings.mileage?.category || '449 - Travel', date: trip.date,
        type: 'Mileage', reference: trip.id, currency: trip.currency, total: trip.total, tax: trip.tax, rate: trip.tax ? '' : 'Zero rated', description: trip.description };
      const outcome = model.add({ kind: 'cost', owner: trip.driver, filename: `Mileage ${trip.id}.pdf`, method: 'Mileage', paper });
      if (!outcome.ok) return error(form, outcome.message);
      model.perform('process', outcome.item.id, { manual: true });
      model.update(outcome.item.id, coding, 'Mileage calculation recorded.');
      trip.itemId = outcome.item.id;
      outcome.item.mileageTrip = trip.id;
    }
    if (previous) Object.assign(previous, trip); else trips().unshift(trip);
    delete view(app).drafts[previous?.id || 'new'];
    view(app).year = taxYear(trip.date);
    model.save();
    app.go('mileage', { id: trip.id }, { replace: true });
    app.notice(hold ? 'Trip saved on hold. No Costs item was created.' : 'Mileage claim created in Costs inbox.');
  }
  function mileageDetail(app, trip) {
    return `${trail(app, 'Mileage', trip.id, 'mileage', { tab: 'trips' })}${heading(app, 'Mileage claim', model.visible(model.get(trip.itemId)) ? link(app, 'Open in Costs', 'detail', { id: trip.itemId }, 'trip-cost', 'button') : '')}
      <dl class="ex-facts"><div><dt>Driver</dt><dd>${app.text(person(trip.driver)?.name || trip.driver)}</dd></div><div><dt>Vehicle</dt><dd>${app.text(trip.vehicleName)}</dd></div><div><dt>Date</dt><dd>${date(trip.date)}</dd></div><div><dt>Trip type</dt><dd>${app.text(trip.tripType)}</dd></div><div><dt>Distance</dt><dd>${showDistance(trip.miles, trip.unit)}</dd></div><div><dt>Passengers</dt><dd>${app.text(trip.passengers)}</dd></div><div><dt>Total</dt><dd>${money(trip.total, trip.currency)}</dd></div></dl>
      <div class="ex-trip-proof"><div><h2>${app.text(trip.from || 'Start not entered')} → ${app.text(trip.to || 'Destination not entered')}</h2><p>${app.text(routeSample(trip)?.via || 'Manual distance')}</p>${trip.description ? `<p>${app.text(trip.description)}</p>` : ''}</div><p>${calculation(trip, trip)}</p></div>`;
  }
  function mileageRegister(app) {
    const r = registerView(app, 'summary');
    const visible = trips().filter(canSeeTrip);
    const currentYear = taxYear(today());
    const years = [...new Set([currentYear, currentYear - 1, ...visible.map(trip => taxYear(trip.date))])].sort((a, b) => b - a);
    const year = view(app).year || currentYear;
    const found = visible.filter(trip => taxYear(trip.date) === year);
    const submitted = found.filter(trip => trip.itemId);
    const [total, tax] = totals(submitted);
    const summary = new Map();
    for (const trip of submitted) {
      const key = `${trip.driver}/${trip.vehicleId}/${trip.currency}`;
      const entry = summary.get(key) || { trips: 0, total: 0, miles: 0, driver: trip.driver, vehicleName: trip.vehicleName, currency: trip.currency };
      entry.trips++; entry.total += minor(trip.total); entry.miles += trip.miles; summary.set(key, entry);
    }
    return `${heading(app, 'Mileage', can('create-claim') ? link(app, 'Create mileage claim', 'mileage', { create: true }, 'create', 'button') : '')}
      ${tabs(app, r.tab, [['summary', 'Summary'], ['trips', 'All trips']])}<div class="toolbar ex-toolbar"><div>${r.tab === 'trips' ? button(app, 'Export CSV', 'mileage-export', { disabled: !found.length }) : ''}</div><label>Tax year <select data-change="ex-mile-year" data-focus="ex-year">${options(app, years.map(value => [value, `${value}/${value + 1}`]), year)}</select></label></div>
      <dl class="ex-mile-metrics"><div><dt>Total amount</dt><dd>${submitted.length ? total : money(0)}</dd></div><div><dt>Total tax</dt><dd>${submitted.length ? tax : money(0)}</dd></div><div><dt>Total distance</dt><dd>${showDistance(submitted.reduce((sum, trip) => sum + trip.miles, 0))}</dd></div><div><dt>Total trips</dt><dd>${submitted.length}${found.length > submitted.length ? `<small>${found.length - submitted.length} on hold</small>` : ''}</dd></div></dl>
      ${r.tab === 'summary' ? table(app, 'mileage-summary', ['Driver', 'Vehicle', 'Trips', 'Distance', 'Total'], [...summary.values()].map(entry => row([app.text(person(entry.driver)?.name), app.text(entry.vehicleName), entry.trips, showDistance(entry.miles), money(entry.total / 100, entry.currency)])).join(''), 'No submitted trips in this tax year.') : table(app, 'mileage-trips', ['Trip date', 'From', 'To', 'Trip type', 'Distance', 'Vehicle', 'Driver', 'Description', 'Total', 'Status'], found.slice().sort((a, b) => b.date.localeCompare(a.date)).map(trip => row([link(app, date(trip.date), 'mileage', { id: trip.id }, `trip-${trip.id}`), app.text(trip.from || '—'), app.text(trip.to || '—'), app.text(trip.tripType), showDistance(trip.miles), app.text(trip.vehicleName), app.text(person(trip.driver)?.name), app.text(trip.description || '—'), money(trip.total, trip.currency), trip.itemId ? tag(app, 'Submitted', 'green') : tag(app, 'On hold', 'amber')])).join(''), 'No trips in this tax year.')}`;
  }
  function mileageDestination(app) {
    const trip = app.params.id && trips().find(entry => entry.id === app.params.id && canSeeTrip(entry));
    if (app.params.id && !trip) return unavailable('Mileage claim');
    if (app.params.create || trip && !trip.itemId) return mileageEditor(app, trip);
    return trip ? mileageDetail(app, trip) : mileageRegister(app);
  }
  function openVehicle(app) {
    const trip = app.params.id && trips().find(entry => entry.id === app.params.id && canSeeTrip(entry));
    const d = mileageDraft(app, trip);
    dialogForm(app, 'Add a vehicle', 'vehicle', label(app, 'Vehicle name', inputField(app, 'vehicle-name', '', { required: '', maxlength: '80' })) +
      label(app, 'Reimbursement rate (GBP per mile)', inputField(app, 'vehicle-rate', '0.45', { type: 'number', min: '0', max: '10', step: '0.001', required: '' })), 'Add vehicle', 'vehicle-name', { 'data-owner': d.driver });
  }
  function saveVehicle(app, form) {
    const owner = form.dataset.owner;
    if (!can('create-claim') || !(admin() || person(data.actor)?.accessAll || owner === data.actor) || !people().some(user => user.id === owner)) return error(form, 'You cannot add a vehicle for this driver.');
    const formValues = new FormData(form);
    const name = String(formValues.get('vehicle-name') || '').trim();
    const rate = Number(formValues.get('vehicle-rate'));
    if (!name || !Number.isFinite(rate) || rate < 0 || rate > 10) return error(form, 'Enter a vehicle name and a rate from 0 to 10 GBP per mile.');
    if (vehicles(owner).some(vehicle => same(vehicle.name, name))) return error(form, 'A vehicle with this name is already available for the driver.');
    const vehicle = { id: idFor('VEH'), owner, name, rate, currency: 'GBP' };
    data.settings.vehicles.push(vehicle);
    const trip = app.params.id && trips().find(entry => entry.id === app.params.id && canSeeTrip(entry));
    mileageDraft(app, trip).vehicleId = vehicle.id;
    app.close(); finish(app, 'Vehicle added.', 'vehicleId');
  }

  const statementById = id => {
    const item = model.get(id);
    return item?.kind === 'statement' && model.visible(item) ? item : null;
  };
  const statementStatus = item => item.lane === 'archive' ? item.reconciled ? 'Reconciled' : 'Archived'
    : item.lane === 'processing' ? 'Processing' : item.lane === 'deleted' ? 'Deleted' : item.party && item.date && item.total != null ? 'Ready' : 'To review';
  const statementTag = (app, item) => {
    const status = statementStatus(item);
    return tag(app, status, ['Ready', 'Reconciled'].includes(status) ? 'green' : status === 'To review' ? 'amber' : '');
  };
  const findStatements = (r, lane = r.tab) => model.items('statement').filter(item => item.lane === lane && (!r.query || includes(r.query, model.searchText(item), item.notes?.at(-1)?.text)));
  function statementRegister(app) {
    const r = registerView(app, 'inbox');
    const found = findStatements(r);
    const selected = selectedFrom(found, r);
    const active = r.tab === 'inbox' && selected.length > 0;
    const processing = r.tab === 'processing' && selected.length > 0;
    return `${heading(app, 'Supplier statements', link(app, 'Add documents', 'intake', { kind: 'statement' }, 'add-statement', 'button'))}
      ${tabs(app, r.tab, [['inbox', 'Inbox', findStatements({ tab: 'inbox' }).length], ['processing', 'Processing', findStatements({ tab: 'processing' }).length], ['archive', 'Archive']])}
      <div class="toolbar ex-toolbar"><div>${r.tab === 'processing' ? button(app, 'Send to inbox', 'statement-command', { value: 'process', disabled: !processing, focus: 'process' }) : r.tab === 'archive' ? button(app, 'Return to inbox', 'statement-command', { value: 'unarchive', disabled: !selected.length, focus: 'unarchive' }) : button(app, 'Mark as reconciled', 'statement-command', { value: 'reconcile', disabled: !active, focus: 'reconcile' }) + button(app, 'Archive', 'statement-command', { value: 'archive', disabled: !active, focus: 'archive' })}
      ${r.tab !== 'archive' ? button(app, 'Delete', 'statement-command', { value: 'delete', disabled: !(active || processing), focus: 'delete' }) : ''}</div>${search(app, 'supplier statements', r.query)}</div>
      ${table(app, 'supplier-statements', [selectionHead(app, found, r), 'Status', 'File', 'Supplier', 'Date', 'Outstanding balance', 'User', 'Note'], found.map(item => row([
        check(app, `Select ${item.filename}`, 'select', item.id, r.selected.includes(item.id)), statementTag(app, item), link(app, item.filename, 'supplier-statements', { id: item.id }, `statement-${item.id}`), app.text(item.party || '—'), date(item.date), money(item.total, item.currency), app.text(person(item.owner)?.name || item.owner), app.text(item.notes?.at(-1)?.text || '—'),
      ], r.selected.includes(item.id))).join(''), r.query ? 'No statements match your search.' : 'No supplier statements in this view.')}
      <footer class="ex-register-footer">Showing ${found.length} statements</footer>`;
  }
  function statementMatches(item) {
    if (!item.party || !item.date) return [];
    const scope = record => same(record.party, item.party) && same(record.currency, item.currency) && record.date && record.date <= item.date && record.reference;
    const costs = allCosts().filter(record => scope(record) && ['inbox', 'approvals', 'archive'].includes(record.lane) && !record.duplicateOf);
    const payables = data.ledger.filter(record => scope(record) && !record.bankLineId && !record.sourceClaimId && model.get(record.sourceItemId)?.kind !== 'sale' &&
      record.paid !== true && !['Paid', 'Voided', 'Reconciled'].includes(record.status));
    const out = [];
    for (const line of item.statementLines || []) {
      const d = costs.filter(record => same(record.reference, line.reference));
      const p = payables.filter(record => same(record.reference, line.reference));
      const status = d.length ? p.length ? 'In Payables & Dext' : 'Dext only' : p.length ? 'In Payables only' : 'Missing';
      const issue = d.length > 1 || p.length > 1 ? 'Multiple records share this reference' : [...d, ...p].some(record => record.total == null || minor(record.total) !== minor(line.total)) ? 'Amount differs' : '';
      out.push({ line, d, p, status, issue });
    }
    for (const payable of payables) if (!out.some(match => same(match.line.reference, payable.reference))) {
      out.push({ line: payable, d: costs.filter(record => same(record.reference, payable.reference)), p: payables.filter(record => same(record.reference, payable.reference)), status: 'Not on statement', issue: '' });
    }
    return out;
  }
  function statementMatrix(app, item) {
    return `<section class="ex-reconcile"><header><h2>Reconciliation</h2>${button(app, 'Refresh', 'statement-refresh', { id: item.id })}</header>
      ${!data.connection.connected ? '<p class="ex-note">Accounting software is disconnected. Payables below are from the last local records.</p>' : ''}
      ${!(item.statementLines || []).length ? '<p class="ex-note">No invoice lines have been entered. Add lines from the original statement to compare them; they will not be created as Costs items.</p>' : ''}
      ${table(app, 'statement-reconciliation', ['Status', 'Date', 'Due date', 'Reference', 'Type', 'Total amount'], statementMatches(item).map(match => {
        const { line, d, p, status, issue } = match;
        const source = d[0] || p[0] || {};
        const proof = `<div class="ex-proof-links">${p.map(record => link(app, p.length > 1 || issue ? `Payables · ${money(record.total, record.currency)}` : 'Payables', 'ledger', { id: record.id }, `payable-${record.id}`)).join('')}${d.map(record => link(app, d.length > 1 || issue ? `Costs · ${money(record.total, record.currency)}` : 'Costs', 'detail', { id: record.id }, `proof-${record.id}`)).join('')}${!d.length && !p.length ? link(app, 'Add invoice', 'intake', { kind: 'cost' }, `missing-${line.reference}`) : ''}</div>`;
        return row([`${tag(app, status, status === 'In Payables & Dext' && !issue ? 'green' : status === 'Missing' || issue ? 'amber' : '')}${issue ? `<small class="ex-discrepancy">${app.text(issue)}</small>` : ''}${proof}`,
          date(line.date || source.date), date(line.due || source.due), app.text(line.reference), app.text(line.type || source.type || 'Invoice'), money(line.total, item.currency)]);
      }).join(''), 'No invoice lines to compare.')}
      <p class="ex-balance"><strong>Outstanding balance</strong> ${money(item.total, item.currency)}</p></section>`;
  }
  function statementDraft(app, item) {
    const s = view(app, `statement:${item.id}`);
    return s.draft ??= { party: item.party, date: item.date, total: item.total ?? '', note: item.notes?.at(-1)?.text || '', lines: structuredClone(item.statementLines || []) };
  }
  function statementForm(app, item, s) {
    const d = statementDraft(app, item);
    return `<form class="ex-form" data-submit="ex-statement-save" data-input="ex-statement-draft"${attrs(app, { 'data-id': item.id })}>
      <div class="ex-fields">${label(app, 'Supplier', inputField(app, 'party', d.party, { required: '', list: 'ex-statement-suppliers' }))}<datalist id="ex-statement-suppliers">${options(app, data.operations.parties.suppliers.map(party => party.name))}</datalist>
      ${label(app, 'Date (statement end)', inputField(app, 'date', d.date, { type: 'date', required: '' }))}
      ${label(app, `Outstanding balance (${item.currency})`, inputField(app, 'total', d.total, { type: 'number', step: '0.01', required: '' }))}${label(app, 'Note', textarea(app, 'note', d.note))}</div>
      ${s.lineEditor ? `<section class="ex-statement-line-edit"><h3>Invoice lines from this statement</h3><p class="ex-note">Enter the invoice reference exactly as printed. Saving these lines will not create invoices.</p>
      ${d.lines.map((line, i) => `<fieldset><legend>Line ${i + 1}</legend>${label(app, 'Reference', inputField(app, `reference:${i}`, line.reference, { required: '' }))}${label(app, 'Date', inputField(app, `date:${i}`, line.date, { type: 'date' }))}${label(app, 'Due date', inputField(app, `due:${i}`, line.due, { type: 'date' }))}${label(app, 'Total amount', inputField(app, `total:${i}`, line.total, { type: 'number', step: '0.01', required: '' }))}${button(app, 'Remove line', 'statement-line', { id: item.id, value: i, focus: `remove-line-${i}` })}</fieldset>`).join('')}
      ${button(app, 'Add line', 'statement-line', { id: item.id, value: 'add', focus: 'add-line' })}</section>` : button(app, 'Edit invoice lines', 'statement-line', { id: item.id, value: 'open' })}
      ${errorSlot}<div class="ex-form-actions">${button(app, 'Cancel', 'statement-edit', { id: item.id, value: 'cancel', focus: 'cancel' })}${submitButton('Save details')}</div></form>`;
  }
  function statementDetail(app, item) {
    const s = view(app, `statement:${item.id}`);
    const panel = s.panel || 'details';
    const action = (text, value) => button(app, text, 'statement-command', { id: item.id, value, focus: value });
    return `${trail(app, 'Supplier statements', item.id, 'supplier-statements', { tab: ['processing', 'archive'].includes(item.lane) ? item.lane : 'inbox' })}
      ${heading(app, item.filename, `<div class="ex-actions">${item.lane === 'processing' ? action('Send to inbox', 'process') + action('Delete', 'delete') : item.lane === 'inbox' ? action('Mark as reconciled', 'reconcile') + action('Archive', 'archive') + action('Export', 'export') : item.lane === 'archive' ? action('Return to inbox', 'unarchive') + action('Export', 'export') : ''}</div>`)}
      <div class="ex-statement-detail"><section class="ex-statement-original" aria-label="Statement original">
      ${sourceView(app, item, item.files[s.file || 0])}${item.files.length > 1 ? `<label class="ex-file-picker">Original page <select data-change="ex-statement-file" data-id="${app.text(item.id)}" data-focus="ex-statement-file">${options(app, item.files.map((file, index) => [index, `${index + 1}. ${file.name}`]), s.file || 0)}</select></label>` : ''}</section>
      <section class="ex-statement-inspector">${tabs(app, panel, [['details', 'Details'], ['history', 'History']], 'panel')}
      ${panel === 'history' ? history(app, item.events) : `<div class="ex-statement-fields"><header><h2>Statement details</h2>${statementTag(app, item)}${item.lane === 'inbox' && !s.draft ? button(app, 'Edit details', 'statement-edit', { id: item.id, value: 'open' }) : ''}</header>
      ${item.lane === 'inbox' && s.draft ? statementForm(app, item, s) : `<dl class="ex-details-list"><div><dt>Item ID</dt><dd>${app.text(item.id)}</dd></div><div><dt>Supplier</dt><dd>${app.text(item.party || '—')}</dd></div><div><dt>Date (statement end)</dt><dd>${date(item.date)}</dd></div><div><dt>Outstanding balance</dt><dd>${money(item.total, item.currency)}</dd></div><div><dt>Note</dt><dd>${app.text(item.notes?.at(-1)?.text || '—')}</dd></div></dl>`}</div>
      ${['inbox', 'archive'].includes(item.lane) ? statementMatrix(app, item) : item.lane === 'processing' ? '<p class="ex-note">Send the document to Inbox to review fields and add invoice lines from the original. Arbitrary uploads are not extracted in this local workspace.</p>' : ''}`}</section></div>`;
  }
  function saveStatement(app, form) {
    const item = statementById(form.dataset.id);
    if (!item || !can('edit', item)) return error(form, 'This statement cannot be edited.');
    const d = statementDraft(app, item);
    if (!d.party.trim() || !d.date || d.total === '' || !Number.isFinite(Number(d.total))) return error(form, 'Enter the supplier, end date and outstanding balance.');
    if (d.lines.some(line => !line.reference.trim() || line.total === '' || !Number.isFinite(Number(line.total)))) return error(form, 'Enter a reference and total for each invoice line.');
    const references = new Set(d.lines.map(line => line.reference.trim().toLowerCase()));
    if (references.size !== d.lines.length) return error(form, 'Enter each invoice reference only once.');
    const note = d.note.trim();
    const current = item.notes?.at(-1)?.text || '';
    const patch = { party: d.party.trim(), date: d.date, total: Number(d.total), statementLines: d.lines.map(line => ({ ...line, reference: line.reference.trim(), total: Number(line.total) })) };
    if (note !== current) patch.notes = note ? [...item.notes, { text: note, by: data.actor, at: stamp() }] : [];
    const result = model.update(item.id, patch, 'Supplier statement details saved.');
    if (!result.ok) return error(form, result.message);
    const s = view(app, `statement:${item.id}`);
    delete s.draft; delete s.lineEditor;
    finish(app, result.message, 'statement-edit');
  }
  const statementCommands = {
    process: ['Send to inbox', 'Confirmed fixture fields will be retained. Unrecognised uploads will need manual entry; this does not run OCR.'],
    reconcile: ['Mark as reconciled', 'Statements move to Archive as Reconciled. No invoices or payables are added or changed.'],
    archive: ['Archive', 'Statements move to Archive without being marked as reconciled.'],
    unarchive: ['Return to inbox', 'Statements return to Inbox for review; an earlier reconciliation remains in History.'],
    delete: ['Delete', 'Statements leave the register. Their source and activity remain in Submission history.'],
  };
  function statementAllows(action, item) {
    if (!item) return false;
    if (action === 'reconcile') return can('archive', item) && item.party && item.date && item.total != null;
    return can(action, item);
  }
  function openStatementCommand(app, action, selected) {
    if (action === 'export' && selected.length === 1) {
      const [item] = selected;
      if (!['inbox', 'archive'].includes(item.lane)) return;
      app.csv(`${item.reference || item.filename.replace(/\.[^.]+$/, '')} reconciliation`, [['Statement ID', 'Supplier', 'Statement date', 'Reference', 'Total', 'Currency', 'Status', 'Discrepancy', 'Costs IDs', 'Payables IDs'],
        ...statementMatches(item).map(({ line, d, p, status, issue }) => [item.id, item.party, item.date, line.reference, line.total, item.currency, status, issue, d.map(record => record.id).join('; '), p.map(record => record.id).join('; ')]),
        [item.id, item.party, item.date, 'Outstanding balance', item.total, item.currency]]);
      recordEvent(item, 'export-statement', 'Statement reconciliation CSV downloaded.');
      finish(app, 'Statement reconciliation exported.', 'export');
      return;
    }
    if (!selected.length || !selected.every(item => statementAllows(action, item))) return app.notice(action === 'reconcile' ? 'Complete the supplier, date and outstanding balance before reconciling.' : 'This action is not available for the selected statements.');
    const [title, copy] = statementCommands[action];
    const reconciling = action === 'reconcile';
    const unresolved = reconciling ? selected.flatMap(item => statementMatches(item)).filter(match => ['Missing', 'Dext only'].includes(match.status) || match.issue).length : 0;
    const unentered = reconciling && selected.some(item => !item.statementLines?.length);
    const reviewNote = unresolved || unentered ? label(app, 'Reconciliation note', '<textarea name="reason" required data-focus="ex-reason" rows="2"></textarea>') : '';
    const warning = (unresolved ? `<p class="ex-warning">${unresolved} invoice ${unresolved === 1 ? 'line still needs' : 'lines still need'} attention. Mark as reconciled only after checking the difference.</p>` : '') +
      (unentered ? '<p class="ex-warning">At least one statement has no invoice lines entered. Record how you checked it against the original.</p>' : '');
    dialogForm(app, title, 'statement-command', `<ul class="ex-selection-list">${selected.map(item => `<li>${app.text(item.filename)}</li>`).join('')}</ul><p>${copy}</p>${warning}${reviewNote}`, title,
      reviewNote ? 'reason' : 'submit', { 'data-value': action, 'data-ids': JSON.stringify(selected.map(item => item.id)) });
  }
  function doStatementCommand(app, form) {
    const action = form.dataset.value;
    const selected = JSON.parse(form.dataset.ids).map(statementById);
    if (!selected.length || !selected.every(item => statementAllows(action, item))) return error(form, 'This action is no longer available.');
    const values = new FormData(form);
    const reason = String(values.get('reason') || '').trim();
    if (values.has('reason') && !reason) return error(form, 'Explain how the outstanding differences were reviewed.');
    for (const item of selected) {
      if (action === 'reconcile') {
        item.reconciled = true;
        item.lane = 'archive';
        item.archiveReason = 'reconciled';
        recordEvent(item, 'reconcile', `Statement marked as reconciled.${reason ? ` ${reason}` : ''}`);
      } else {
        const outcome = model.perform(action, item.id);
        if (!outcome.ok) return error(form, outcome.message);
        if (action === 'archive' || action === 'unarchive') item.reconciled = false;
      }
      if (action !== 'process' && action !== 'unarchive') delete view(app, `statement:${item.id}`).draft;
    }
    app.close();
    finish(app, action === 'reconcile' ? 'Moved to Archive as Reconciled.' : ({ archive: 'Statements archived without reconciling.', process: 'Statements moved to inbox.', unarchive: 'Statements returned to inbox.', delete: 'Statements deleted.' })[action]);
  }
  function statementsDestination(app) {
    if (!can('supplier-statements')) return unavailable('Supplier statements');
    const item = app.params.id && statementById(app.params.id);
    if (app.params.id && !item) return unavailable('Supplier statement');
    return item ? statementDetail(app, item) : statementRegister(app);
  }

  const partyKind = app => app.route === 'customers' ? 'sale' : 'cost';
  const partyType = app => partyKind(app) === 'sale' ? 'Customer' : 'Supplier';
  const partyRows = app => app.data.operations.parties[app.route];
  const partyById = (app, id) => partyRows(app).find(party => party.id === id);
  const partyItems = (app, party) => model.items(partyKind(app)).filter(item => same(item.party, party.name) && ['inbox', 'approvals', 'archive'].includes(item.lane));
  const partyOrigin = party => party.source === 'local' ? 'Local' : `Present in ${data.connection.provider || 'Xero'}`;
  function partyRegister(app) {
    const r = registerView(app, 'all');
    const noun = partyType(app);
    const list = partyRows(app).filter(party => includes(r.query, party.name, party.rules?.category || party.category));
    return `${heading(app, `${noun}s`, button(app, `Add ${noun.toLowerCase()}`, 'party-add', { className: 'button primary', disabled: !admin() }))}
      <div class="toolbar ex-toolbar"><p class="ex-note">${data.connection.connected ? `${app.text(data.connection.provider || 'Xero')} sample list · Provider entries are read-only. Rules are saved here.` : 'Accounting software is disconnected. Working from the local list.'}</p>${search(app, `${noun.toLowerCase()}s`, r.query)}</div>
      ${table(app, app.route, ['Name', 'Source', 'Default category', 'Items', ''], list.map(party => row([
        link(app, party.name, app.route, { id: party.id }, `party-${party.id}`), app.text(partyOrigin(party)), app.text(party.rules?.category || party.category || '—'), partyItems(app, party).length,
        link(app, 'View rules', app.route, { id: party.id }, `rules-${party.id}`, 'button'),
      ])).join(''), r.query ? `No ${noun.toLowerCase()}s match your search.` : `No ${noun.toLowerCase()}s.`)}
      <footer class="ex-register-footer">Showing ${list.length} of ${partyRows(app).length} ${noun.toLowerCase()}s</footer>`;
  }
  function partyDraft(app, party) {
    const s = view(app, `party:${party.id}`);
    return s.draft ??= { category: party.rules?.category || '', rate: party.rules?.rate || '', duplicateMode: party.rules?.duplicateMode || '', product: party.rules?.product || '', description: party.rules?.description || '' };
  }
  function partyDetail(app, party) {
    const noun = partyType(app);
    const d = partyDraft(app, party);
    const items = partyItems(app, party);
    const queue = partyKind(app) === 'cost' ? 'costs' : 'sales';
    const total = totals(items)[0];
    const stats = ['inbox', 'archive'].map(lane => `<span>${lane === 'inbox' ? 'Inbox' : 'Archive'}: <strong>${items.filter(item => item.lane === lane).length}</strong> ${link(app, 'View', queue, { tab: lane, party: party.name }, `party-${lane}`)}</span>`).join('');
    return `${trail(app, `All ${noun.toLowerCase()}s`, party.name, app.route)}${heading(app, party.name)}
      <div class="ex-party-stats"><span>${app.text(partyOrigin(party))}</span><span>${noun === 'Supplier' ? 'Total spent' : 'Total sales'}: <strong>${total === '—' ? money(0) : total}</strong></span><span>Total items: <strong>${items.length}</strong></span>${stats}</div>
      <form class="ex-form ex-party-rules" data-submit="ex-party-save" data-input="ex-party-draft" data-change="ex-party-draft"${attrs(app, { 'data-id': party.id })}><h2>${noun} rules</h2><p class="ex-note">Rules fill blank fields on new matching documents. Existing items and the accounting provider's list are not changed.</p>
      <div class="ex-rule-grid">
      ${label(app, `Duplicate ${queue} items`, selectField(app, 'duplicateMode', [['Review', 'Review duplicates'], ['Automatic', 'Automatically remove duplicates'], ['Off', 'Do not check duplicates']], d.duplicateMode, 'Follow business settings'))}
      ${label(app, 'Tax rate', selectField(app, 'rate', keepChoice(data.settings.taxRates, d.rate), d.rate, 'Use extracted amount'))}
      ${label(app, 'Category', selectField(app, 'category', keepChoice(categories(app), d.category), d.category, party.category ? `Use list default: ${party.category}` : 'No default'))}
      ${label(app, 'Product/Service', selectField(app, 'product', keepChoice(productChoices(app, partyKind(app)), d.product, productName(app, d.product)), d.product, 'No default'))}
      ${label(app, 'Description', textarea(app, 'description', d.description))}</div>
      ${errorSlot}<div class="ex-form-actions">${button(app, 'Discard changes', 'party-reset', { id: party.id })}${submitButton('Save rules')}</div></form>`;
  }
  function partyDestination(app) {
    if (!can(app.route)) return unavailable(`${partyType(app)}s`);
    const party = app.params.id && partyById(app, app.params.id);
    if (app.params.id && !party) return unavailable(partyType(app));
    return party ? partyDetail(app, party) : partyRegister(app);
  }
  function addParty(app, form) {
    if (!admin()) return error(form, 'You cannot add to this list.');
    const name = String(new FormData(form).get('party-name') || '').trim();
    if (!name) return error(form, 'Enter a name.');
    if (partyRows(app).some(party => same(party.name, name))) return error(form, 'A list entry with that name already exists.');
    const party = { id: idFor(partyType(app).toLowerCase()), name, source: 'local', rules: {} };
    partyRows(app).push(party);
    model.save();
    app.go(app.route, { id: party.id });
    app.notice(`${partyType(app)} added locally.`);
  }
  function saveParty(app, form) {
    const party = partyById(app, form.dataset.id);
    if (!admin() || !party) return error(form, 'You cannot change these rules.');
    const d = partyDraft(app, party);
    if (d.product && d.product !== party.rules?.product && !productChoices(app, partyKind(app)).some(([id]) => id === d.product)) return error(form, 'Choose a visible product or service.');
    if (d.category && d.category !== party.rules?.category && !categories(app).includes(d.category)) return error(form, 'Choose a visible category.');
    const rules = { ...party.rules };
    for (const [key, value] of Object.entries(d)) {
      if (value.trim()) rules[key] = value.trim(); else delete rules[key];
    }
    party.rules = rules;
    delete view(app, `party:${party.id}`).draft;
    finish(app, `${partyType(app)} rules saved.`, 'submit');
  }
  function productRegister(app) {
    if (!can('products-services')) return unavailable('Products and services');
    const r = registerView(app, 'cost');
    const list = products(app).filter(product => [r.tab, 'both'].includes(product.kind) && includes(r.query, product.name, product.sku, product.description));
    return `${heading(app, 'Products and services')}${tabs(app, r.tab, [['cost', 'Cost products & services'], ['sale', 'Sales products & services']])}
      <section class="ex-product-register"><p class="ex-sync-note">This list is a local snapshot from ${app.text(data.connection.provider || 'Xero')}. Change visibility here to control new coding. Previously coded documents keep their product. Edit product names and prices in the accounting provider; this workspace does not connect to it.</p>
      <div class="toolbar ex-toolbar"><div>${button(app, 'Reload local list', 'products-reload')}</div>${search(app, 'products and services', r.query)}</div>
      ${table(app, 'products-and-services', ['Name', 'SKU', 'Type', 'Unit price', 'Visible'], list.map(product => row([
        app.text(product.name), app.text(product.sku || '—'), app.text(product.type || ({ both: 'Costs & Sales', cost: 'Cost', sale: 'Sale' })[product.kind]), money(product.unitPrice),
        `<label class="ex-switch"><input type="checkbox" role="switch" data-change="ex-product-visibility"${attrs(app, { 'data-id': product.id, 'data-focus': `ex-product-${product.id}`, 'aria-label': `Show ${product.name} for new coding` })}${product.visible !== false ? ' checked' : ''}><span aria-hidden="true"></span>${product.visible !== false ? 'Yes' : 'No'}</label>`,
      ])).join(''), r.query ? 'No products or services match your search.' : 'No products and services in this list.')}</section>`;
  }

  const defaultTabs = { 'expense-claims': 'inbox', 'supplier-statements': 'inbox', mileage: 'summary', suppliers: 'all', customers: 'all', 'products-services': 'cost' };
  const tabsByRoute = { 'expense-claims': ['inbox', 'approvals', 'archive'], 'supplier-statements': ['inbox', 'processing', 'archive'], mileage: ['summary', 'trips'], 'products-services': ['cost', 'sale'] };
  const unavailable = title => `<header class="heading"><h1>${title}</h1></header><p class="ex-note">This record or workspace is not available to the current user.</p>`;
  const section = (label, route, params, selected) => ({ label, route, ...(params ? { params } : {}), selected });
  function sections(app) {
    const selected = route => app.route === route;
    if (selected('products-services')) return [section('List visibility', 'settings', { section: 'lists', tab: 'visibility' }, false), section('Categories', 'settings', { section: 'lists', tab: 'categories' }, false), section('Tax rates', 'settings', { section: 'lists', tab: 'tax-rates' }, false), section('Products and services', 'products-services', app.params, true), section('Vehicles', 'settings', { section: 'lists', tab: 'vehicles' }, false)];
    if (selected('customers')) return [section('Sales inbox', 'sales', {}, false), null, section('Customers', 'customers', {}, true), section('Products and services', 'products-services', { tab: 'sale' }, false)].filter(entry => !entry || can(entry.route));
    return [section('Costs inbox', 'costs', {}, false), section('Expense claims', 'expense-claims', {}, selected('expense-claims')), section('Supplier statements', 'supplier-statements', {}, selected('supplier-statements')), section('Mileage', 'mileage', {}, selected('mileage')), null, section('Suppliers', 'suppliers', {}, selected('suppliers'))].filter(entry => !entry || can(entry.route));
  }
  const routes = {
    'expense-claims': claimDestination, 'supplier-statements': statementsDestination, mileage: mileageDestination,
    suppliers: partyDestination, customers: partyDestination, 'products-services': productRegister,
  };
  function render(app) {
    return `<section class="ex-page">${can(app.route) ? routes[app.route](app) : unavailable('Workspace')}</section>`;
  }
  function activeRecords(app, r) {
    if (app.route === 'expense-claims') return findClaims(r);
    if (app.route === 'supplier-statements') return findStatements(r);
    return [];
  }
  function click(app, el, event) {
    const { id, value } = el.dataset;
    const action = el.dataset.click;
    if (action === 'ex-select-gesture') {
      registerView(app, defaultTabs[app.route]).extend = event.shiftKey;
    } else if (action === 'ex-tab' && tabsByRoute[app.route]?.includes(value)) {
      view(app).tab = value;
      app.go(app.route, { ...(app.params.scope === 'lists' ? { scope: 'lists' } : {}), tab: value }, { replace: true, focusKey: el.dataset.focus });
    } else if (action === 'ex-panel') {
      const key = app.route === 'expense-claims' ? 'claim' : 'statement';
      view(app, `${key}:${app.params.id}`).panel = value;
      app.draw(`ex-panel-${value}`);
    } else if (action === 'ex-claim-cancel') {
      const d = claimDraft(app, app.params.id && claimById(app.params.id));
      delete view(app).drafts[d.key];
      app.back();
    } else if (action === 'ex-claim-command') {
      const r = registerView(app, 'inbox');
      openClaimCommand(app, value, id ? [claimById(id)].filter(Boolean) : selectedFrom(findClaims(r), r));
    } else if (action === 'ex-statement-command') {
      const r = registerView(app, 'inbox');
      openStatementCommand(app, value, id ? [statementById(id)].filter(Boolean) : selectedFrom(findStatements(r), r));
    } else if (action === 'ex-statement-refresh' && statementById(id)) {
      app.draw('ex-statement-refresh');
      app.notice('Reconciliation refreshed against local Costs and Payables.');
    } else if (action === 'ex-statement-edit' || action === 'ex-statement-line') {
      const item = statementById(id);
      if (!item || !can('edit', item)) return;
      const s = view(app, `statement:${id}`);
      if (action === 'ex-statement-edit') {
        if (value === 'cancel') { delete s.draft; delete s.lineEditor; app.draw('ex-statement-edit'); }
        else { statementDraft(app, item); app.draw('ex-party'); }
      } else {
        const d = statementDraft(app, item);
        s.lineEditor = true;
        if (value === 'add') { d.lines.push({ reference: '', total: '' }); app.draw(`ex-reference:${d.lines.length - 1}`); }
        else if (value === 'open') app.draw('ex-add-line');
        else { d.lines.splice(Number(value), 1); app.draw('ex-add-line'); }
      }
    } else if (action === 'ex-party-add' && admin()) {
      dialogForm(app, `Add ${partyType(app).toLowerCase()}`, 'party-add', label(app, 'Name', inputField(app, 'party-name', '', { required: '', maxlength: '120' })) + '<p class="ex-note">This adds a local entry only. No contact is created in accounting software.</p>', 'Add', 'party-name');
    } else if (action === 'ex-party-reset') {
      delete view(app, `party:${id}`).draft;
      app.draw('ex-party-reset');
    } else if (action === 'ex-products-reload') {
      app.draw('ex-products-reload'); app.notice('Local snapshot reloaded. The accounting provider was not contacted.');
    } else if (action === 'ex-map-zoom') {
      view(app).mapZoom = (view(app).mapZoom || 1) + Number(value);
      app.draw(el.dataset.focus);
    } else if (action === 'ex-mile-calculation') {
      view(app).showCalculation = !el.parentElement.open;
    } else if (action === 'ex-vehicle-add' && can('create-claim')) {
      openVehicle(app);
    } else if (action === 'ex-mileage-export') {
      const year = view(app).year || taxYear(today());
      const rows = trips().filter(trip => canSeeTrip(trip) && taxYear(trip.date) === year);
      if (!rows.length) return;
      app.csv(`Mileage ${year}-${year + 1}`, [['Trip ID', 'Costs ID', 'Driver', 'Vehicle', 'Date', 'From', 'To', 'Trip type', 'Distance (mi)', 'Passengers', 'Description', 'Total', 'Tax', 'Currency', 'Status'],
        ...rows.map(trip => [trip.id, trip.itemId, person(trip.driver)?.name, trip.vehicleName, trip.date, trip.from, trip.to, trip.tripType, trip.miles.toFixed(2), trip.passengers, trip.description, trip.total, trip.tax, trip.currency, trip.itemId ? 'Submitted' : 'On hold'])]);
      app.notice('Mileage CSV exported.');
    }
  }
  function input(app, el, event) {
    const target = event.target;
    const id = el.dataset.id;
    if (!target.name) return;
    if (el.dataset.input === 'ex-claim-draft' && ['name', 'owner', 'endDate'].includes(target.name)) claimDraft(app, id && claimById(id))[target.name] = target.value;
    else if (el.dataset.input === 'ex-party-draft') {
      const party = partyById(app, id);
      if (party) partyDraft(app, party)[target.name] = target.value;
    } else if (el.dataset.input === 'ex-mile-draft') changeMileage(app, target, false);
    else if (el.dataset.input === 'ex-statement-draft') {
      const item = statementById(id);
      if (!item) return;
      const d = statementDraft(app, item);
      const [name, index] = target.name.split(':');
      if (index != null && d.lines[Number(index)]) d.lines[Number(index)][name] = target.value;
      else if (Object.hasOwn(d, name)) d[name] = target.value;
    }
  }
  function change(app, el, event) {
    const { id, value } = el.dataset;
    const action = el.dataset.change;
    if (action === 'ex-select' || action === 'ex-all') {
      const r = registerView(app, defaultTabs[app.route]);
      const listed = activeRecords(app, r).map(record => record.id);
      if (!listed.length || action === 'ex-select' && !listed.includes(id)) return;
      const selected = new Set(r.selected);
      const a = listed.indexOf(r.anchor), b = listed.indexOf(id);
      const ids = action === 'ex-all' ? listed : r.extend && a !== -1 ? listed.slice(Math.min(a, b), Math.max(a, b) + 1) : [id];
      for (const key of ids) el.checked ? selected.add(key) : selected.delete(key);
      r.selected = [...selected]; r.anchor = id; r.extend = false;
      app.draw(el.dataset.focus);
    } else if (action === 'ex-claim-item') {
      const d = claimDraft(app, app.params.id && claimById(app.params.id));
      if (el.checked && !d.ids.includes(id)) d.ids.push(id);
      else if (!el.checked) d.ids = d.ids.filter(key => key !== id);
      app.draw(el.dataset.focus);
    } else if (action === 'ex-claim-draft') {
      const target = event.target;
      const d = claimDraft(app, id && claimById(id));
      if (['owner', 'name', 'endDate'].includes(target.name)) d[target.name] = target.value;
      if (target.name === 'owner') app.draw('ex-owner');
    } else if (action === 'ex-compare') {
      view(app, `claim:${app.params.id}`)[value] = el.value;
      app.draw(el.dataset.focus);
    } else if (action === 'ex-statement-file' && statementById(id)) {
      view(app, `statement:${id}`).file = Number(el.value);
      app.draw(el.dataset.focus);
    } else if (action === 'ex-mile-draft') changeMileage(app, event.target, true);
    else if (action === 'ex-mile-year') { view(app).year = Number(el.value); app.draw(el.dataset.focus); }
    else if (action === 'ex-party-draft') input(app, { dataset: { input: action, id } }, event);
    else if (action === 'ex-product-visibility' && admin()) {
      const product = products(app).find(entry => entry.id === id);
      if (!product) return;
      product.visible = el.checked;
      finish(app, product.visible ? `${product.name} is available for new coding.` : `${product.name} is hidden for new coding.`, `product-${id}`);
    }
  }
  function submit(app, form, event) {
    switch (form.dataset.submit) {
      case 'ex-search': {
        const r = registerView(app, defaultTabs[app.route]);
        r.query = new FormData(form).get('query');
        app.draw('ex-search'); break;
      }
      case 'ex-claim-save': saveClaim(app, form); break;
      case 'ex-claim-command': doClaimCommand(app, form); break;
      case 'ex-mile-save': saveTrip(app, form, event.submitter?.value === 'hold'); break;
      case 'ex-vehicle': saveVehicle(app, form); break;
      case 'ex-statement-save': saveStatement(app, form); break;
      case 'ex-statement-command': doStatementCommand(app, form); break;
      case 'ex-party-add': addParty(app, form); break;
      case 'ex-party-save': saveParty(app, form); break;
    }
  }

  window.DextExpense = Object.freeze({ render, click, input, change, submit, sections, canClaim, productChoices, productName });
})();
