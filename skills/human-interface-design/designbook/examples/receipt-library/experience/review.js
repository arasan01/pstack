(() => {
  'use strict';
  const model = window.DextModel;
  const ISO = { dateStyle: 'medium', timeZone: 'UTC' };
  const date = value => value ? new Date(value.length === 10 ? `${value}T12:00Z` : value).toLocaleDateString('en-GB', ISO) : '—';
  const stamp = value => value ? new Date(value).toLocaleString('en-GB', { ...ISO, timeStyle: 'short' }) : '—';
  const amount = value => value == null || value === '' ? '—' : Number(value).toFixed(2);
  const cents = value => Math.round((Number(value) || 0) * 100);
  const name = (app, id) => app.data.users.find(user => user.id === id)?.name || (id === 'system' ? 'Dext' : 'None');
  const can = (action, item) => model.can(action, item);
  const key = (prefix, id) => `${prefix}-${id}`;
  const shown = id => { const item = model.get(id); return model.visible(item) ? item : null; };
  const selected = app => shown(app.params.id);
  const view = app => app.view.review ??= { documents: {}, history: { kind: 'register', query: '', filters: {} } };
  function docView(app, item) {
    const state = view(app).documents[item.id] ??= { tab: 'details', pane: 'image', paper: { page: 0, zoom: 100, rotation: 0 } };
    if (state.kind && state.kind !== item.kind) delete state.lines;
    state.kind = item.kind;
    return state;
  }
  const b = (app, label, action, { id, value, focus, css = '', disabled = false, title } = {}) => `<button type="button" class="button ${css}" data-click="rv-${action}"${id != null ? ` data-id="${app.text(id)}"` : ''}${value != null ? ` data-value="${app.text(value)}"` : ''}${focus ? ` data-focus="${app.text(focus)}"` : ''}${title ? ` title="${app.text(title)}" aria-label="${app.text(title)}"` : ''}${disabled ? ' disabled' : ''}>${app.text(label)}</button>`;
  const command = (app, item, label, action, css = '') => b(app, label, action, { id: item.id, focus: key(action, item.id), css, disabled: !can(action, item) });
  const route = (app, label, name, params = {}, focus) => `<button type="button" class="button" data-route="${name}" data-params="${app.text(JSON.stringify(params))}"${focus ? ` data-focus="${focus}"` : ''}>${app.text(label)}</button>`;
  const fieldOptions = (app, values, current, blank = false) => (blank ? '<option value="">—</option>' : '') + values.map(value => {
    const [id, label] = Array.isArray(value) ? value : [value, value];
    return `<option value="${app.text(id)}"${current === id ? ' selected' : ''}>${app.text(label)}</option>`;
  }).join('');
  const withCurrent = (values, current, label = current) => current &&
    !values.some(entry => (Array.isArray(entry) ? entry[0] : entry) === current) ? [[current, label], ...values] : values;
  const workspaceNames = { cost: 'Costs', sale: 'Sales', statement: 'Supplier statements', vault: 'Vault' };
  const workspaceRoute = item => item.kind === 'vault' ? 'vault' : item.kind === 'statement' ? 'supplier-statements' : 'detail';
  const back = '<button type="button" class="button subtle" data-route="back" data-focus="review-back">‹ Back</button>';
  const modal = (app, title, body, focus) => app.dialog(title, body, focus, window.DextReview);
  const cancel = '<button type="button" class="button" data-close>Cancel</button>';
  const done = '<button type="button" class="button primary" data-close>Done</button>';
  const wrapForm = (app, item, action, html, label) => `<form class="rv-form" data-submit="rv-${action}" data-id="${app.text(item.id)}">${html}<p class="rv-form-error" role="alert" data-rv-error></p><div class="dialog-actions">${cancel}<button class="button primary" data-focus="review-confirm">${app.text(label)}</button></div></form>`;

  function fields(app, item, keyName, label, options = {}) {
    const value = item[keyName] ?? '';
    const mark = ` data-change="rv-field" data-id="${item.id}" data-field="${keyName}" data-focus="field-${keyName}"${can('edit', item) ? '' : ' disabled'}`;
    let control;
    if (options.values) {
      const values = withCurrent(options.values, value, options.currentLabel || value);
      control = `<select${mark}>${fieldOptions(app, values, value, options.blank !== false)}</select>`;
    } else if (options.textarea) control = `<textarea rows="2"${mark}>${app.text(value)}</textarea>`;
    else if (options.type === 'checkbox') control = `<input type="checkbox"${mark}${value ? ' checked' : ''}>`;
    else control = `<input type="${options.type || 'text'}"${options.type === 'number' ? ' step="0.01"' : ''}${options.suggestions ? ` list="rv-suggest-${keyName}"` : ''} value="${app.text(value)}"${mark}>${options.suggestions ? `<datalist id="rv-suggest-${keyName}">${options.suggestions.map(entry => `<option value="${app.text(entry)}"></option>`).join('')}</datalist>` : ''}`;
    return `<label class="rv-field"><span>${app.text(label)}</span>${control}</label>`;
  }
  function categoryChoices(app) {
    return app.data.settings.categories.map(entry => typeof entry === 'object' ? entry.name : entry)
      .filter(entry => entry && model.categoryVisible(entry));
  }
  const productChoices = (app, item) => window.DextExpense?.productChoices?.(app, item.kind) || [];
  const productName = (app, id) => id && (window.DextExpense?.productName?.(app, id) || id);
  const productOptions = (app, item, current) => withCurrent(productChoices(app, item), current, productName(app, current));
  const parties = (app, item) => app.data.operations.parties[item.kind === 'sale' ? 'customers' : 'suppliers'].map(entry => entry.name);
  const editableUsers = app => app.data.users.filter(entry => entry.active && entry.login).map(entry => [entry.id, entry.name]);
  const safeUrl = file => typeof file?.dataUrl === 'string' && /^data:(?:image\/(?:jpeg|png)|application\/pdf);base64,[A-Za-z0-9+\/=\s]+$/.test(file.dataUrl) ? file.dataUrl : '';
  const dimensions = (app, file) => file?.mime === 'application/pdf' ? 'PDF' : file?.mime?.startsWith('image/') ? 'Image' : 'Original';
  function page(item, state) {
    state.page = Math.max(0, Math.min(state.page, item.files.length - 1));
    return item.files[state.page] || { name: item.filename, lines: item.paper };
  }
  function paper(app, item, state, side) {
    const file = page(item, state);
    const url = safeUrl(file);
    const controls = (label, op, extra = {}) => b(app, label, 'paper', { value: `${side}:${op}`, focus: `paper-${side}-${op}`, ...extra });
    const content = url && file.mime?.startsWith('image/') ? `<img class="rv-original-image" src="${app.text(url)}" alt="${app.text(file.name)}">`
      : url && file.mime === 'application/pdf' ? `<object class="rv-original-pdf" data="${app.text(`${url}#toolbar=0&navpanes=0&view=FitH`)}" type="application/pdf" aria-label="${app.text(file.name)}"><p>PDF preview is unavailable. Use Download original.</p></object>`
      : `<div class="rv-printed${item.receiptTime ? ' rv-thermal' : ''}"><pre>${app.text(file.lines?.join('\n') || item.paper.join('\n'))}</pre></div>`;
    const download = url ? `<a class="button" download="${app.text(file.name)}" href="${app.text(url)}" title="Download original" aria-label="Download original">↓</a>`
      : controls('↓', 'download', { title: 'Download fixture transcription' });
    return `<section class="rv-paper" aria-label="${app.text(dimensions(app, file))} viewer"><div class="rv-paper-window" data-scroll="paper-${side}" tabindex="0" aria-label="Scrollable original document"><div class="rv-paper-transform" style="--rv-zoom:${state.zoom / 100};--rv-turn:${state.rotation}deg">${content}</div></div><div class="rv-paper-tools"><span class="rv-page-name" title="${app.text(file.name)}">${app.text(file.name)}</span><div>${item.files.length > 1 ? controls('‹', 'page-prev', { title: 'Previous page', disabled: state.page === 0 }) + `<output>${state.page + 1} / ${item.files.length}</output>` + controls('›', 'page-next', { title: 'Next page', disabled: state.page + 1 >= item.files.length }) : ''}${controls('−', 'out', { title: 'Zoom out', disabled: state.zoom <= 50 })}<output>${state.zoom}%</output>${controls('+', 'in', { title: 'Zoom in', disabled: state.zoom >= 200 })}${controls('↶', 'left', { title: 'Rotate left' })}${controls('↷', 'right', { title: 'Rotate right' })}${download}${controls('⛶', 'full', { title: 'Expand original' })}</div></div></section>`;
  }
  function filesDialog(app, item, focus, full = false) {
    const state = docView(app, item).paper;
    modal(app, full ? item.filename : `Image for item ${item.id}`, `<div class="rv-paper-dialog" data-rv-paper-id="${item.id}">${paper(app, item, state, 'modal')}<div class="dialog-actions">${done}</div></div>`, focus);
  }
  function saveFile(file, item) {
    const url = safeUrl(file), link = document.createElement('a');
    link.href = url || URL.createObjectURL(new Blob([(file.lines || item.paper).join('\r\n')], { type: 'text/plain;charset=utf-8' }));
    link.download = url ? file.name : `${file.name.replace(/\.[^.]+$/, '')}.txt`;
    link.click();
    if (!url) setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function statusText(item) { return model.status(item); }
  function badge(app, item) {
    const status = statusText(item);
    const warning = item.publishError || ['To review', 'Rejected', 'Awaiting approval'].includes(status);
    return `<span class="badge ${warning ? 'rv-warning-badge' : 'rv-clear-badge'}">${app.text(status)}</span>`;
  }
  function historyKind(action) {
    switch (action) {
      case 'submit': case 'request': return 'hid-evidence-input';
      case 'cancel': case 'cancel-request': case 'delete': case 'delete-duplicate': case 'delete-ledger-draft':
      case 'clear-publishing': case 'unmerge': case 'unarchive': return 'hid-evidence-reversal';
      default: return 'hid-evidence-result';
    }
  }
  function historyEvents(app, item) {
    return item.events.length ? `<ol class="rv-events hid-evidence-list">${item.events.slice().reverse().map(event => {
      const related = shown(event.relatedId);
      return `<li class="hid-evidence-columns ${historyKind(event.action)}"><time class="hid-evidence-value" datetime="${app.text(event.at)}">${app.text(stamp(event.at))}</time><div>${app.text(event.text)} <small>· ${app.text(name(app, event.by))}</small>${related ? `<div>Item ${route(app, related.id, workspaceRoute(related), { id: related.id })}</div>` : ''}${event.ledgerId && can('ledger') ? ` ${route(app, 'View in Xero ledger', 'ledger', { id: event.ledgerId })}` : ''}</div></li>`;
    }).join('')}</ol>` : '<p class="empty">No recorded activity.</p>';
  }
  function nextIds(app, item) {
    if (!app.params.ids) return [item.id];
    return app.params.ids.filter(id => {
      const row = shown(id);
      return row && row.kind === item.kind && (!app.params.lane || row.lane === app.params.lane || id === item.id);
    });
  }
  function actions(app, item) {
    const options = [
      ['Move to', 'move', can('move', item)], ['Mark as read', 'read', true], ['Mark as unread', 'unread', true],
      ['Request approval', 'request', can('request', item) && (!app.data.connection.connected || !model.needsApproval(item))],
      ['Delete', 'delete', can('delete', item)], ['Clear publishing data', 'clear-publishing', can('clear-publishing', item)],
      ['Unmerge', 'unmerge', can('unmerge', item)],
    ].filter(([, , allowed]) => allowed);
    return options.length ? `<details class="rv-actions"><summary class="button" data-focus="detail-actions">Actions ▾</summary><div>${options.map(([label, action]) => b(app, label, action, { id: item.id, focus: key(action, item.id) })).join('')}</div></details>` : '';
  }
  function detailToolbar(app, item) {
    const ids = nextIds(app, item), i = ids.indexOf(item.id), connected = app.data.connection.connected;
    let buttons = '';
    if (item.lane === 'inbox') {
      if (connected && can('request', item) && model.needsApproval(item)) buttons += command(app, item, 'Request approval', 'request', 'primary');
      else if (can('publish-candidate', item)) buttons += command(app, item, 'Publish', 'publish', 'primary');
      if (!connected && can('ready', item)) buttons += command(app, item, item.manualReady === true || (item.manualReady === null && statusText(item) === 'Ready') ? 'Move to review' : 'Move to Ready', 'ready', 'primary');
      if (can('add-to-claim', item)) buttons += route(app, 'Add to expense claim', 'expense-claims', { itemIds: [item.id] }, 'add-to-claim');
      if (can('split', item)) buttons += command(app, item, 'Split', 'split');
      if (can('archive', item)) buttons += command(app, item, 'Archive', 'archive');
    }
    if (item.lane === 'archive' && can('unarchive', item)) buttons += command(app, item, 'Unarchive', 'unarchive');
    if (can('republish-image', item)) buttons += command(app, item, 'Republish image', 'republish-image', 'primary');
    if (can('check-publication', item)) buttons += command(app, item, 'Check in Xero', 'check-publication', 'primary');
    if (can('approve', item)) buttons += command(app, item, 'Approve', 'approve', 'primary') + command(app, item, 'Reject', 'reject');
    if (can('cancel-request', item)) buttons += command(app, item, 'Cancel request', 'cancel-request');
    if (item.lane === 'approvals' && item.approval === 'approved') {
      if (can('publish-candidate', item)) buttons += command(app, item, 'Publish', 'publish', 'primary');
      if (can('export', item)) buttons += command(app, item, 'Export', 'export');
    }
    if (can('process', item)) buttons += command(app, item, 'Move to Inbox', 'process');
    return `<header class="rv-top"><div class="rv-top-main">${back}${can('flag', item) ? b(app, item.flagged ? '⚑' : '⚐', 'flag', { id: item.id, focus: key('flag', item.id), title: item.flagged ? 'Remove flag' : 'Flag item' }) : ''}${buttons}${actions(app, item)}</div><div class="rv-arrows">${b(app, '‹ Previous', 'step', { value: -1, focus: 'detail-prev', disabled: i <= 0 })}<span>${i + 1} / ${ids.length}</span>${b(app, 'Next ›', 'step', { value: 1, focus: 'detail-next', disabled: i < 0 || i >= ids.length - 1 })}</div></header>`;
  }
  function draftRecovery(app, id) {
    const entry = ledgerEntry(app, id);
    if (!entry || entry.deletedAt) return 'No previous transaction remains in the local ledger. No draft deletion is needed.';
    if (model.canDeleteDraft(id)) return 'To publish again, open the previous draft in the local Xero ledger and choose Delete draft.';
    if (entry.status === 'Draft' && !can('ledger')) return 'Publishing is blocked while the previous draft exists. Ask an administrator to review it in the local Xero ledger.';
    return 'Publishing is blocked while the previous transaction exists. This transaction cannot be deleted in the local study.';
  }

  function publicationOutcome(app, item) {
    const ledgerId = item.ledgerId || item.paperworkLedgerId || item.oldLedgerId;
    if (!ledgerId) return '';
    const entry = ledgerEntry(app, ledgerId);
    if (!entry) return '';
    const label = entry.deletedAt ? 'Draft deleted in the local Xero ledger'
      : item.paperworkLedgerId ? 'Image attached to an existing transaction'
      : item.published ? `Published to Xero · ${entry.status}` : 'Previous Xero transaction';
    const link = model.canDeleteDraft(entry.id) ? 'Open draft in Xero ledger' : 'View in Xero ledger';
    return `<div class="rv-publication" data-focus="publication-outcome" tabindex="-1"><strong>${app.text(label)}</strong><span>${app.text(entry.reference ? `${entry.reference} · ${entry.id}` : entry.id)}</span>${can('ledger') ? route(app, link, 'ledger', { id: entry.id }, 'publication-ledger') : ''}</div>`;
  }
  function warnings(app, item) {
    const inReview = item.lane === 'inbox' || item.lane === 'approvals' && item.approval === 'approved';
    const canPrepare = inReview && !item.published && !item.paperworkLedgerId && ['cost', 'sale'].includes(item.kind);
    const connected = app.data.connection.connected;
    const issues = connected && canPrepare ? model.publicationIssues(item).filter(value => value !== 'Review duplicate items.') : [];
    const csvTotalMissing = !connected && canPrepare && item.total == null;
    const duplicate = item.lane === 'inbox' && item.duplicateOf;
    return `${duplicate ? `<div class="rv-alert"><strong>This item looks like another in your archive</strong><span>Check if only one item should describe this purchase.</span>${can('duplicate', item) ? route(app, 'Review item', 'duplicate', { id: item.id }, 'review-duplicate') : ''}</div>` : ''}
      ${issues.length ? `<div class="rv-alert"><strong>Before publishing to Xero</strong>${issues.map(text => `<span>${app.text(text)}</span>`).join('')}</div>` : ''}
      ${item.publishError ? `<div class="rv-alert"><strong>${item.publishError.kind === 'confirmed' ? 'Previous Xero attempt failed' : 'Xero publication needs attention'}</strong><span>${app.text(item.publishError.message)}</span></div>` : ''}
      ${csvTotalMissing ? `<p class="rv-readonly">Enter a Total amount to export CSV.${can('ready', item) ? ' You can still mark the item Ready.' : ''}</p>` : ''}
      ${item.lane === 'approvals' ? `<p class="rv-readonly">Read only · ${item.approval === 'approved' ? `Approved by ${app.text(name(app, item.approvedBy))}` : `Awaiting approval from ${app.text(name(app, item.approver))}`}</p>` : ''}
      ${publicationOutcome(app, item)}
      ${item.lane === 'inbox' && item.published ? `<p class="rv-readonly">Publishing data retained. ${can('clear-publishing', item) ? 'Use Actions to clear it separately before publishing again.' : 'This item cannot be published again.'}</p>` : ''}
      ${item.oldLedgerId && !item.published ? `<p class="rv-readonly">${app.text(draftRecovery(app, item.oldLedgerId))}</p>` : ''}
      ${item.claimId ? `<p class="rv-readonly">In expense claim · ${route(app, 'View expense claim', 'expense-claims', { id: item.claimId }, 'open-claim')}</p>` : ''}
      ${item.mileageTrip ? `<p class="rv-readonly">Mileage · ${route(app, 'View mileage trip', 'mileage', { id: item.mileageTrip }, 'open-mileage')}</p>` : ''}
      ${item.splitFrom && shown(item.splitFrom) ? `<p class="rv-readonly">Split item · ${route(app, 'View original item', 'detail', { id: item.splitFrom })}</p>` : ''}
      ${suggestions(app, item)}`;
  }
  function suggestions(app, item) {
    const pending = window.DextSettings?.suggestions?.(item) || [];
    return pending.map(entry => `<section class="rv-alert"><strong>${app.text(entry.name)}</strong><span>${app.text(entry.description)}</span><div>${b(app, 'Apply', 'suggestion-apply', { id: item.id, value: entry.id, focus: key('apply', entry.id) })} ${b(app, 'Dismiss', 'suggestion-dismiss', { id: item.id, value: entry.id, focus: key('dismiss', entry.id) })}</div></section>`).join('');
  }
  function detailFields(app, item) {
    const f = (key, label, options) => fields(app, item, key, label, options);
    const register = ['cost', 'sale'].includes(item.kind);
    const linked = app.data.connection.connected && register;
    const bankLine = app.data.operations.bank.transactions.find(line => line.id === item.match);
    const matches = can('paperwork-match', item) ? model.paperworkCandidates(item) : [];
    return `<section class="rv-form-section"><h3>Item details</h3>
      ${f('owner', 'Document owner', { values: can('users') ? editableUsers(app) : [[item.owner, name(app, item.owner)]], blank: false })}
      ${f('type', 'Type', { values: item.kind === 'sale' ? ['Invoice', 'Credit note', 'Receipt'] : ['Receipt', 'Invoice', 'Credit note', 'Refund', 'Supplier statement', 'Document'], blank: false })}
      ${f('date', 'Date', { type: 'date' })}${item.type === 'Invoice' ? f('due', 'Due date', { type: 'date' }) : ''}
      ${f('party', item.kind === 'sale' ? 'Customer' : 'Supplier', { suggestions: parties(app,item) })}
      ${f('reference', 'Document reference')}
      ${register ? f('category', 'Category', { values: categoryChoices(app) }) + f('product', 'Product or service', { values: productChoices(app, item), currentLabel: productName(app, item.product) }) : ''}
      ${f('description', 'Description', { textarea: true })}</section>
      <section class="rv-form-section"><h3>Amount</h3>${f('currency', 'Currency', { values: ['GBP', 'USD', 'EUR'], blank: false })}${f('total', 'Total amount', { type: 'number' })}${f('rate', 'Tax', { values: [...app.data.settings.taxRates, 'Extracted amount'] })}${f('tax', 'Tax amount', { type: 'number' })}<div class="rv-field"><span>Net amount</span><output>${item.total == null ? '—' : amount((cents(item.total) - cents(item.tax)) / 100)}</output></div></section>
      ${register ? `<section class="rv-form-section"><h3>Payment</h3>${f('paid', 'Paid', { type: 'checkbox' })}${f('paymentMethod', 'Payment method')}${item.paid ? f('paymentDate', 'Payment date', { type: 'date' }) : ''}${linked ? `<div class="rv-field"><span>Publish to</span><span>${item.kind === 'sale' ? 'Sales' : 'Purchases'}</span></div>${f('publishAs', 'Publish as', { values: ['Draft', 'Awaiting Approval', 'Awaiting Payment', 'Paid'], blank: false })}` : ''}
      ${bankLine ? `<div class="rv-field"><span>Bank Match</span><span>${app.text(bankLine.description)}</span></div>` : ''}${can('match', item) ? b(app, bankLine ? 'Review bank match' : 'Find bank match', 'bank-dialog', { id: item.id, focus: 'bank-match' }) : ''}
      ${can('undo-autofill', item) ? command(app, item, 'Undo autofill', 'undo-autofill') : ''}
      ${matches.length ? b(app, 'Send image to', 'paperwork-dialog', { id: item.id, focus: 'paperwork-match' }) : ''}
      </section><section class="rv-form-section"><h3>Line items</h3>${b(app, item.lineItems?.length ? `Review ${item.lineItems.length} line items` : 'Add line items', 'lines', { id: item.id, focus: 'line-items' })}</section>` : ''}
      <div class="rv-foot-meta">Item ID: ${item.id}</div>`;
  }
  function notes(app, item, draft) {
    return `<section class="rv-note"><h3>Notes for this item</h3>${item.notes.map(entry => `<article><small>${app.text(name(app, entry.by))} · ${app.text(stamp(entry.at))}</small><p>${app.text(entry.text)}</p></article>`).join('')}${can('note', item) ? `<form data-submit="rv-note" data-id="${item.id}"><label>Add a note<textarea name="text" data-input="rv-note" data-id="${item.id}" data-focus="note-draft" rows="4">${app.text(draft)}</textarea></label><button class="button primary">Save note</button></form>` : ''}</section>`;
  }
  function inspector(app, item, state) {
    const tabs = [['details', 'Details'], ['note', 'Note'], ['history', 'History']];
    if (/email/i.test(item.method)) tabs.push(['email', 'Email']);
    const pane = state.tab === 'note' ? notes(app, item, state.note)
      : state.tab === 'history' ? historyEvents(app, item)
      : state.tab === 'email' ? `<section class="rv-note"><h3>Submission email</h3><p>Received ${app.text(stamp(item.submittedAt))} · ${app.text(name(app, item.submittedBy))}</p>${item.email ? `<p>${app.text(item.email.subject || '')}</p><p>${app.text(item.email.body || '')}</p>` : '<p>No email body was included in this local submission.</p>'}</section>`
      : warnings(app, item) + detailFields(app, item) + (app.data.settings.notesInDetails ? notes(app, item, state.note) : '');
    return `<aside class="rv-inspector"><nav class="tabs" aria-label="Item information">${tabs.map(([id, label]) => `<button type="button" data-click="rv-tab" data-value="${id}" data-focus="tab-${id}"${state.tab === id ? ' aria-current="page"' : ''}>${label}</button>`).join('')}${badge(app, item)}</nav><div class="rv-inspector-scroll" data-scroll="review-inspector">${pane}</div></aside>`;
  }
  function detail(app, item) {
    const state = docView(app, item);
    return `<section class="rv-detail"><h1 class="rv-sr" tabindex="-1">Item details · ${app.text(item.party || item.filename)} · ${item.id}</h1>${detailToolbar(app, item)}<div class="rv-compact"><button class="button" data-click="rv-pane" data-value="image" data-focus="pane-image" aria-pressed="${state.pane === 'image'}">Image</button><button class="button" data-click="rv-pane" data-value="details" data-focus="pane-details" aria-pressed="${state.pane === 'details'}">Item details</button></div><div class="rv-detail-bays" data-pane="${state.pane}">${paper(app, item, state.paper, 'detail')}${inspector(app, item, state)}</div></section>`;
  }

  function duplicateSet(app, first) {
    const original = first.duplicateOf || view(app).duplicate?.original;
    if (!original) return [];
    const ids = model.items(first.kind).filter(item => item.id !== first.id && item.duplicateOf === original && can('duplicate', item)).map(item => item.id);
    return [first.id, ...ids];
  }
  function comparison(app, first) {
    const state = view(app).duplicate ??= { target: first.id, original: first.duplicateOf, root: first.id, choice: false, mobile: 'new' };
    if (state.root !== first.id) Object.assign(state, { target: first.id, root: first.id, original: first.duplicateOf, choice: false, mobile: 'new' });
    const ids = duplicateSet(app, first), active = shown(state.target) || first, original = shown(active.duplicateOf);
    if (!original || !can('duplicate', active)) return '<p class="empty">Duplicate review is not available to this user or this item is no longer flagged.</p>';
    const i = ids.indexOf(active.id), dv = docView(app, active).paper, ov = docView(app, original).paper;
    return `<section class="rv-comparison" data-rv-compare-id="${active.id}" data-rv-root="${first.id}" data-rv-mobile="${state.mobile}"><div class="rv-match-details"><h3>Matching item details</h3><dl class="hid-evidence-line"><div><dt>Supplier</dt><dd>${app.text(active.party)}</dd></div><div><dt>Total</dt><dd class="hid-evidence-value">${app.text(active.currency)} ${amount(active.total)}</dd></div><div><dt>Date</dt><dd class="hid-evidence-value">${app.text(date(active.date))}</dd></div></dl></div>
      <div class="rv-compact"><button type="button" class="button" data-click="rv-mobile-original" data-focus="mobile-original">${state.mobile === 'new' ? 'View original' : 'View duplicate'}</button></div><div class="rv-pair hid-evidence-columns"><section class="rv-original-side"><h3>Original item</h3>${paper(app, original, ov, 'original')}</section><section class="rv-new-side"><header><h3>Duplicate items</h3><div class="rv-arrows">${b(app, '‹ Previous', 'dup-step', { value: -1, focus: 'duplicate-prev', disabled: i <= 0 })}<span>${i + 1} / ${ids.length}</span>${b(app, 'Next ›', 'dup-step', { value: 1, focus: 'duplicate-next', disabled: i + 1 >= ids.length })}</div></header>${paper(app, active, dv, 'duplicate')}</section></div>
      <div class="rv-choice"><p>Does the <b>duplicate item</b> describe the same purchase as the <b>original item</b>?</p><div>${b(app, "No, it's a different purchase", 'different', { id: active.id, focus: 'different' })}<span class="rv-yes-wrap"><button type="button" class="button" data-click="rv-yes" data-focus="duplicate-yes" aria-expanded="${state.choice}">Yes, it's the same purchase ▾</button>${state.choice ? `<span class="rv-yes-menu">${b(app, 'Delete image', 'delete-duplicate', { id: active.id, focus: 'delete-duplicate' })}${b(app, 'Attach image to original purchase', 'attach-duplicate', { id: active.id, focus: 'attach-duplicate' })}${b(app, 'Cancel', 'yes', { focus: 'cancel-duplicate-choice' })}</span>` : ''}</span></div></div></section>`;
  }
  function compareUpdate(app, first, focus) {
    modal(app, 'Review duplicate items', comparison(app, first), focus);
  }
  function openDuplicate(app, { id }) {
    const item = shown(id);
    if (!item || !can('duplicate', item)) {
      app.notice('Duplicate review is not available to this user or item.');
      return false;
    }
    view(app).duplicate = { target: item.id, root: item.id, original: item.duplicateOf, choice: false, mobile: 'new' };
    compareUpdate(app, item, 'different');
    return true;
  }

  const lineBlank = () => ({ description: '', category: '', product: '', customer: '', rate: 'Extracted amount', quantity: 1, unitPrice: 0, tax: 0 });
  const lineDraft = (app, item) => docView(app, item).lines ??= { rows: structuredClone(item.lineItems?.length ? item.lineItems : []), picked: [], vertical: false, hide: false, query: '', width: 34 };
  function lineAmounts(line) {
    const n = cents((Number(line.quantity) || 0) * (Number(line.unitPrice) || 0));
    const percent = /^([\d.]+)%/.exec(line.rate || '');
    const tax = percent ? Math.round(n * Number(percent[1]) / 100) : /zero|exempt/i.test(line.rate || '') ? 0 : cents(line.tax);
    return [n, tax, n + tax];
  }
  function lineSummary(item, lines) {
    const all = lines.reduce((acc, line) => lineAmounts(line).map((value, i) => value + acc[i]), [0, 0, 0]);
    const total = [cents(item.total) - cents(item.tax), cents(item.tax), cents(item.total)];
    return { all, total, out: total.map((value, i) => value - all[i]) };
  }
  function lineEditor(app, item, focus) {
    const state = lineDraft(app, item), edit = can('edit', item), numbers = lineSummary(item, state.rows);
    const allChecked = state.rows.length > 0 && state.rows.length === state.picked.length;
    const keys = ['description', 'category', 'product', 'customer', 'rate', 'quantity', 'unitPrice'];
    const lineRows = state.rows.map((line, index) => {
      if (state.query && ![line.description, line.category, line.product, line.customer].join(' ').toLowerCase().includes(state.query.toLowerCase())) return '';
      const cells = keys.map(keyName => {
        const attrs = ` data-input="rv-line-cell" data-id="${item.id}" data-index="${index}" data-field="${keyName}" data-focus="line-${index}-${keyName}" aria-label="${keyName}, row ${index + 1}"${edit ? '' : ' disabled'}`;
        const choices = keyName === 'category' ? withCurrent(categoryChoices(app), line.category)
          : keyName === 'product' ? productOptions(app, item, line.product)
          : keyName === 'rate' ? [...app.data.settings.taxRates, 'Extracted amount'] : null;
        return choices ? `<td><select${keyName === 'rate' ? ' data-change="rv-line-rate"' : ''}${attrs}>${fieldOptions(app, choices, line[keyName], keyName !== 'rate')}</select></td>`
          : `<td><input type="${['quantity', 'unitPrice'].includes(keyName) ? 'number' : 'text'}" step="any"${attrs} value="${app.text(line[keyName] ?? '')}"></td>`;
      }).join('');
      const [net, tax, total] = lineAmounts(line);
      return `<tr><td><input type="checkbox" aria-label="Select row ${index + 1}" data-change="rv-line-pick" data-value="${index}"${state.picked.includes(index) ? ' checked' : ''}${edit ? '' : ' disabled'}></td>${cells}<td data-rv-net="${index}">${amount(net / 100)}</td><td>${line.rate === 'Extracted amount' ? `<input type="number" step="0.01" value="${app.text(line.tax ?? 0)}" aria-label="Tax amount, row ${index + 1}" data-input="rv-line-cell" data-index="${index}" data-field="tax" data-focus="line-${index}-tax"${edit ? '' : ' disabled'}>` : `<output data-rv-tax="${index}">${amount(tax / 100)}</output>`}</td><td data-rv-total="${index}">${amount(total / 100)}</td><td>${b(app, '×', 'line-delete', { value: index, disabled: !edit, title: `Delete row ${index + 1}` })}</td></tr>`;
    }).join('');
    const buttons = (label, action, disabled = false) => b(app, label, action, { id: item.id, focus: action, disabled });
    const summary = `<table class="rv-balances" aria-label="Line item balances"><thead><tr><th></th><th>Net</th><th>Tax</th><th>Total</th></tr></thead><tbody>${[['all', 'Line items'], ['out', 'Out by'], ['total', 'Item total']].map(([id, label]) => `<tr data-balance="${id}"><th scope="row">${label}</th>${numbers[id].map((v, index) => `<td data-col="${index}">${amount(v / 100)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    modal(app, 'Line items', `<section class="rv-lines ${state.vertical ? 'vertical' : ''} ${state.hide ? 'no-preview' : ''}" style="--rv-preview:${state.width}%" data-rv-lines-id="${item.id}">${state.hide ? '' : paper(app, item, docView(app, item).paper, 'lines')}
      <div class="rv-line-controls"><div>${buttons(state.hide ? 'Show preview' : 'Hide preview', 'line-preview')}${buttons('Bulk edit', 'line-bulk', !edit || !state.picked.length)}${buttons('Merge line items', 'line-merge', !edit || state.picked.length < 2)}${buttons('Unmerge all', 'line-unmerge', !edit || !state.rows.some(line => line.merged?.length))}${buttons('Add remaining balance', 'line-remaining', !edit || !numbers.out.some(Boolean))}${buttons('Delete', 'line-delete-selected', !edit || !state.picked.length)}</div><div>${buttons(state.vertical ? 'Horizontal split' : 'Vertical split', 'line-layout')}<input type="search" aria-label="Search line items" placeholder="Search" value="${app.text(state.query)}" data-change="rv-line-search" data-focus="line-search">${state.vertical && !state.hide ? `<label>Preview width <input type="range" min="22" max="55" value="${state.width}" data-input="rv-line-width" aria-label="Preview width"></label>` : ''}</div></div>
      <div class="rv-line-table table-wrap" tabindex="0" aria-label="Line items table"><table><thead><tr><th><input type="checkbox" aria-label="Select all lines" data-change="rv-line-all"${allChecked ? ' checked' : ''}${edit ? '' : ' disabled'}></th>${['Description','Category','Product or service','Customer','Tax rate','Quantity','Unit price (exc. tax)','Net','Tax','Total',''].map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${lineRows}</tbody></table>${buttons('+ Add new line item', 'line-add', !edit)}</div><footer>${edit ? buttons('Done', 'line-save') : done}${summary}</footer></section>`, focus);
  }

  const historyFields = [['party','Supplier'],['customer','Customer'],['owner','Owned by'],['submittedBy','Submitted by'],['method','Submission method'],['from','Submitted from'],['to','Submitted to'],['dateFrom','Document date from'],['dateTo','Document date to'],['min','Minimum total'],['max','Maximum total'],['status','Status'],['id','Item ID']];
  function historyList(app) {
    if (app.params.id) {
      const item = shown(app.params.id);
      return item ? [item] : [];
    }
    const state = view(app).history, filters = state.filters;
    const text = (value, query) => String(value ?? '').toLowerCase().includes(String(query).toLowerCase());
    return model.items().filter(item => (state.kind === 'register' ? ['cost','sale'].includes(item.kind) : item.kind === state.kind) &&
      (!state.query || text(item.party, state.query) || text(item.id, state.query) || state.kind === 'vault' && text(item.filename, state.query)) &&
      Object.entries(filters).every(([key, value]) => !value || ({
        party: () => item.kind !== 'sale' && text(item.party, value), customer: () => item.kind === 'sale' && text(item.party, value),
        min: () => item.total != null && item.total >= Number(value), max: () => item.total != null && item.total <= Number(value),
        from: () => item.submittedAt.slice(0,10) >= value, to: () => item.submittedAt.slice(0,10) <= value,
        dateFrom: () => item.date && item.date >= value, dateTo: () => item.date && item.date <= value,
        status: () => statusText(item) === value, id: () => text(item.id, value),
      })[key]?.() || (!['party','customer','min','max','from','to','dateFrom','dateTo','status','id'].includes(key) && item[key] === value)))
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt) || b.id.localeCompare(a.id));
  }
  const workspaceName = item => workspaceNames[item.kind];
  function history(app) {
    const state = view(app).history, list = historyList(app);
    const values = item => [item.id, stamp(item.submittedAt), name(app, item.submittedBy), item.method, name(app, item.owner), date(item.date), item.kind === 'sale' ? '—' : item.party || '—', item.kind === 'sale' ? item.party || '—' : '—', item.total == null ? '—' : `${item.currency} ${amount(item.total)}`, workspaceName(item)];
    const tabs = [['register', 'Costs and sales'], ['statement', 'Supplier statements'], ['vault', 'Vault']]
      .filter(([kind]) => kind !== 'statement' || can('supplier-statements'));
    const tools = app.params.id
      ? `<div class="toolbar rv-history-tools"><span>Item ID: ${app.text(app.params.id)}</span>${route(app, 'All submissions', 'history')}</div>`
      : `<nav class="tabs" aria-label="Submission history workspace">${tabs.map(([kind, label]) => `<button type="button" data-click="rv-history-tab" data-value="${kind}" data-focus="history-${kind}"${state.kind === kind ? ' aria-current="page"' : ''}>${label}</button>`).join('')}</nav>
        <div class="toolbar rv-history-tools">${b(app, 'Export history', 'export-history', { disabled: !list.length })}<form role="search" data-submit="rv-history-search"><input type="search" name="query" value="${app.text(state.query)}" placeholder="Search" aria-label="Search submission history" data-focus="history-search">${b(app, 'Advanced ▾', 'history-advanced', { focus: 'history-advanced' })}<button class="rv-sr">Search</button></form></div>
        ${Object.values(state.filters).some(Boolean) || state.query ? `<div class="rv-meta rv-filter-status">Active filter ${state.query ? `· ${app.text(state.query)}` : ''} ${b(app, 'Reset', 'history-reset', { focus: 'history-reset' })}</div>` : ''}`;
    return `<section class="rv-page"><header class="heading"><h1>Submission history</h1></header>${tools}
      <div class="table-wrap rv-history-table" tabindex="0" data-scroll="submission-table" aria-label="Submission history table"><table><thead><tr>${['','Status','Item ID','Submitted at','Submitted by','Submission method','Owned by','Date','Supplier','Customer','Total amount','Workspace','Action'].map(value => `<th scope="col">${value}</th>`).join('')}</tr></thead><tbody>${list.map(item => `<tr><td><div class="rv-history-icons">${b(app, '▧', 'history-image', { id: item.id, title: 'View image', focus: key('image',item.id) })}${b(app, '↓', 'history-download', { id: item.id, title: 'Download original', focus: key('download',item.id) })}${b(app, '◴', 'history-events', { id: item.id, title: 'History', focus: key('history-item',item.id) })}</div></td><td>${badge(app,item)}</td>${values(item).map(val => `<td>${app.text(val)}</td>`).join('')}<td>${can('restore', item) ? b(app, 'Restore', 'restore', { id: item.id, focus: key('restore',item.id) }) : !['deleted','duplicate','merged'].includes(item.lane) || item.attachedTo ? b(app, 'Show', 'history-show', { id: item.id, focus: key('show',item.id) }) : '—'}</td></tr>`).join('')}</tbody></table>${list.length ? '' : '<p class="empty">No submissions match these filters.</p>'}</div><footer class="rv-meta">Showing ${list.length} ${list.length === 1 ? 'item' : 'items'}</footer></section>`;
  }
  const ledgerEntry = (app, id) => app.data.ledger.find(row => row.id === id) || app.data.deletedDrafts?.find(row => row.id === id);

  function claimLedgerLines(app, entry) {
    if (!entry?.sourceClaimId || !entry.lineItems?.length) return '';
    return `<section aria-label="Expense claim payable lines"><h2>Payable lines</h2><table><thead><tr>${['Item', 'Reference', 'Supplier', 'Description', 'Date', 'Category', 'Total', 'Tax'].map(value => `<th scope="col">${value}</th>`).join('')}</tr></thead><tbody>${entry.lineItems.map(line => {
      const source = shown(line.sourceItemId);
      return `<tr><td>${source ? route(app, source.id, 'detail', { id: source.id }) : '—'}</td>${[line.reference, line.party, line.description, date(line.date), line.category, `${line.currency} ${amount(line.total)}`, amount(line.tax)].map(value => `<td>${app.text(value)}</td>`).join('')}</tr>`;
    }).join('')}</tbody></table></section>`;
  }

  function ledger(app) {
    const pinned = app.params.id ? ledgerEntry(app, app.params.id) : null;
    const entries = app.params.id ? (pinned ? [pinned] : []) : app.params.deleted ? app.data.deletedDrafts || [] : app.data.ledger;
    const showingDeleted = Boolean(app.params.deleted || pinned?.deletedAt);
    return `<section class="rv-page"><header class="heading"><h1 data-focus="ledger-heading" tabindex="-1">${showingDeleted ? 'Xero ledger · Deleted drafts' : 'Xero ledger'}</h1></header><p class="rv-ledger-intro">Local fixture · No data has been sent to Xero. ${app.params.id || showingDeleted ? route(app, 'All transactions', 'ledger') : route(app, 'Draft deletion history', 'ledger', { deleted: true })}</p><div class="table-wrap rv-history-table" tabindex="0" aria-label="Accounting transactions"><table><thead><tr>${['Reference','Transaction ID','Supplier / Customer','Date','Total','Tax','Category','Status','Outcome','Images','Action'].map(value => `<th scope="col">${value}</th>`).join('')}</tr></thead><tbody>${entries.map(entry => {
      const source = shown(entry.sourceItemId);
      const status = entry.deletedAt ? 'Draft deleted' : entry.status;
      const outcome = entry.deletedAt ? `Deleted by ${name(app, entry.deletedBy)} · ${stamp(entry.deletedAt)}`
        : entry.sourceItemId ? 'Published document' : entry.sourceClaimId ? 'Expense claim payable'
        : entry.attachments.length ? 'Image attached to existing transaction' : 'Existing transaction';
      const cells = [entry.reference || '—', entry.id, entry.party, date(entry.date), `${entry.currency} ${amount(entry.total)}`, amount(entry.tax), entry.category, status];
      const origin = source ? route(app, source.id, workspaceRoute(source), { id: source.id })
        : entry.sourceClaimId ? route(app, entry.sourceClaimId, 'expense-claims', { id: entry.sourceClaimId }) : '';
      return `<tr>${cells.map(value => `<td>${app.text(value)}</td>`).join('')}<td><strong>${app.text(outcome)}</strong> ${origin}</td><td>${entry.attachments.length ? b(app, `${entry.attachments.length} ${entry.attachments.length === 1 ? 'image' : 'images'}`, 'ledger-images', { value: entry.id, focus: `ledger-${entry.id}` }) : '—'}</td><td>${model.canDeleteDraft(entry.id) ? b(app, 'Delete draft', 'delete-draft', { value: entry.id, focus: `delete-${entry.id}` }) : '—'}</td></tr>`;
    }).join('')}</tbody></table>${entries.length ? claimLedgerLines(app, pinned) : `<p class="empty">${showingDeleted && !app.params.id ? 'No drafts have been deleted.' : 'No matching transaction.'}</p>`}</div></section>`;
  }

  function actionResult(app, item, action, payload = {}, { close = false, focus, backToQueue = false } = {}) {
    const outcome = model.perform(action, item.id, payload);
    if (!outcome.ok && close) return outcome;
    if (close) app.close(false);
    if (backToQueue || !shown(item.id)) app.back();
    else if ((outcome.transaction?.attachments || outcome.kind === 'image') && app.route === 'detail') {
      Object.assign(docView(app, item), { tab: 'details', pane: 'details' });
      app.draw('publication-outcome');
    } else app.draw(focus || 'tab-details');
    app.notice(outcome.message);
    return outcome;
  }
  function splitFields(app, item, prefix) {
    const current = prefix === 'current';
    const category = current ? item.category : '', product = current ? item.product : '';
    return `<fieldset><legend>${current ? 'Current item' : 'New item'}</legend><label>Category<select name="${prefix}-category">${fieldOptions(app, withCurrent(categoryChoices(app), category), category, true)}</select></label><label>Product or service<select name="${prefix}-product">${fieldOptions(app, productOptions(app, item, product), product, true)}</select></label><label>Total amount<input required type="number" step="0.01" name="${prefix}-total" value="${current && item.total != null ? app.text(item.total) : ''}"></label><label>Tax amount<input type="number" step="0.01" name="${prefix}-tax" value="${current && item.tax != null ? app.text(item.tax) : ''}"></label></fieldset>`;
  }
  function chooseMove(app, item, previous = {}) {
    const choices = model.moveDestinations(item).map(kind => [kind, workspaceNames[kind]]);
    const kind = previous.kind || choices[0]?.[0];
    const folders = app.data.operations.vault.folders.map(folder => [folder.id, folder.name]);
    const body = `<label>Destination<select name="kind" data-change="rv-move-kind" data-focus="move-destination">${fieldOptions(app, choices, kind)}</select></label><fieldset data-rv-vault ${kind === 'vault' ? '' : 'hidden disabled'}><legend>Vault</legend><label>Folder<select name="folder">${fieldOptions(app, [['', 'Root folder'], ...folders], previous.folder || '')}</select></label><label class="rv-check"><input type="checkbox" name="keepCopy"${previous.keepCopy ? ' checked' : ''}> Keep a copy in both places</label></fieldset>`;
    modal(app, 'Move to', wrapForm(app, item, 'move-choose', body, 'Move'), 'move-destination');
  }

  function confirmMove(app, item, payload) {
    const { kind, folder, keepCopy } = payload;
    const destination = kind === 'vault' ? app.data.operations.vault.folders.find(entry => entry.id === folder)?.name : '';
    const summary = keepCopy ? `Keep item ${item.id} in ${workspaceName(item)} and save a copy to ${workspaceNames[kind]}.`
      : `Remove item ${item.id} from ${workspaceName(item)} and move it to ${workspaceNames[kind]}.`;
    const detail = kind === 'vault' ? `The original files will be saved in ${destination || 'the root folder'} with restricted access.`
      : kind === 'statement' ? 'The original files will be kept. Review the statement and add the reconciliation lines there.'
      : 'The original files and amounts will be kept. Review the party and coding in the destination inbox.';
    const hidden = Object.entries({ kind, folder, keepCopy: keepCopy ? 'yes' : '' }).map(([name, value]) => `<input type="hidden" name="${name}" value="${app.text(value)}">`).join('');
    modal(app, 'Convert item?', wrapForm(app, item, 'move-confirm', `${hidden}<p>${app.text(summary)}</p><p>${app.text(detail)}</p>${b(app, 'Change destination', 'move-revise', { id: item.id, focus: 'move-revise' })}`, 'Convert'), 'move-revise');
  }

  function openCommand(app, item, action) {
    const forms = {
      request: ['Request approval', `<label>Approver<select name="approver" required>${fieldOptions(app, editableUsers(app), app.data.settings.approver)}</select></label><label>Note<textarea name="note" rows="3"></textarea></label>`],
      reject: ['Reject item', '<label>Reason<textarea required name="reason" rows="3"></textarea></label>'],
      'cancel-request': ['Cancel request', '<p>Return this item to the inbox. It can be edited and sent for approval again.</p>'],
      split: ['Split', `<p>Both items keep the full original document.</p><div class="rv-form-grid">${splitFields(app,item,'current')}${splitFields(app,item,'new')}</div>`],
      delete: ['Delete', '<p>Remove this item from its current workspace.</p>'],
      unarchive: ['Unarchive', `<p>Move this item back to its inbox.</p>${item.published ? `<label class="rv-check"><input type="checkbox" name="clearPublishingData"> Clear publishing data</label><p>Clearing the link does not delete the previous transaction. ${app.text(draftRecovery(app, item.ledgerId))}</p>` : ''}`],
      'clear-publishing': ['Clear publishing data', `<p>Clearing the link does not delete the previous transaction. ${app.text(draftRecovery(app, item.ledgerId))}</p>`],
      unmerge: ['Unmerge', '<p>Return the original items to the inbox and remove the combined item.</p>'],
    };
    const [label, content] = forms[action];
    modal(app, label, wrapForm(app, item, 'command', `<input type="hidden" name="action" value="${action}">${content}`, label), 'review-confirm');
  }
  function matchDialog(app, item, paperwork) {
    const choices = paperwork ? model.paperworkCandidates(item) : app.data.operations.bank.transactions.filter(line => !line.matchedItemId || line.matchedItemId === item.id);
    const kind = paperwork ? 'paperwork-match' : 'match';
    const options = choices.map(entry => [entry.id, paperwork ? `${entry.party} · ${date(entry.date)} · ${entry.currency} ${amount(entry.total)} · ${entry.reference}` : `${entry.description} · ${date(entry.date)} · ${amount(entry.paidOut || entry.paidIn)}`]);
    modal(app, paperwork ? 'Send image to' : 'Bank Match', choices.length ? wrapForm(app, item, 'command', `<input type="hidden" name="action" value="${kind}"><p>${paperwork ? 'Attach only the image to this existing accounting transaction. No amounts, tax or categories will change.' : 'Match the bank-feed line. You can autofill payment details without sending anything to Xero.'}</p><label>${paperwork ? 'Accounting transaction' : 'Bank transaction'}<select required name="transactionId">${fieldOptions(app, options, item.match)}</select></label>${paperwork ? '' : '<label class="rv-check"><input type="checkbox" name="autofill"> Autofill payment details</label>'}`, paperwork ? 'Send image' : 'Match') : '<p class="empty">No available match.</p>', 'review-confirm');
  }
  function historyDialog(app, item) {
    modal(app, `History for item ${item.id}`, `${historyEvents(app,item)}<div class="dialog-actions">${done}</div>`, 'history-done');
  }
  function advanced(app) {
    const state = view(app).history;
    const body = historyFields.map(([key, label]) => {
      const value = state.filters[key] || '';
      const choices = ['owner', 'submittedBy'].includes(key) ? editableUsers(app) : key === 'status' ? ['Ready','To review','Processing','Awaiting approval','Approved','Rejected','Published','Image attached','In expense claim','Reconciled','Archived','Deleted','Merged','Confirmed duplicate','Attached to original'] : null;
      const input = choices ? `<select name="${key}">${fieldOptions(app, choices, value, true)}</select>` : `<input name="${key}" type="${['from','to','dateFrom','dateTo'].includes(key) ? 'date' : ['min','max'].includes(key) ? 'number' : 'text'}" step="0.01" value="${app.text(value)}">`;
      return `<label>${label}${input}</label>`;
    }).join('');
    modal(app, 'Advanced search', `<form class="rv-form" data-submit="rv-history-filters"><div class="rv-form-grid">${body}</div><div class="dialog-actions">${cancel}<button class="button primary" data-focus="history-apply">Apply</button></div></form>`, 'history-apply');
  }
  const comparisonNode = () => document.querySelector('.rv-comparison');
  function compareRoot(app, control) { return shown(control.closest('.rv-comparison')?.dataset.rvRoot) || selected(app); }
  function redrawCompare(app, control, focus) { const item = compareRoot(app, control); if (item) compareUpdate(app,item,focus); }
  function lineContext(control) { return shown(control.closest('[data-rv-lines-id]')?.dataset.rvLinesId); }
  function paperClick(app, control) {
    const [side, operation] = control.dataset.value.split(':');
    const compare = control.closest('.rv-comparison');
    const item = side === 'modal' ? shown(control.closest('[data-rv-paper-id]')?.dataset.rvPaperId) : side === 'lines' ? lineContext(control)
      : compare ? shown(side === 'original' ? shown(compare.dataset.rvCompareId)?.duplicateOf : compare.dataset.rvCompareId) : selected(app);
    if (!item) return;
    const state = docView(app,item).paper;
    if (operation === 'download') { saveFile(page(item,state),item); return; }
    if (operation === 'full') {
      const element = control.closest('.rv-paper');
      if (document.fullscreenElement) document.exitFullscreen();
      else if (element.requestFullscreen) element.requestFullscreen().catch(() => filesDialog(app,item,undefined,true));
      else filesDialog(app,item,undefined,true);
      return;
    }
    if (operation === 'in' || operation === 'out') state.zoom += operation === 'in' ? 25 : -25;
    if (operation === 'left' || operation === 'right') state.rotation += operation === 'right' ? 90 : -90;
    if (operation === 'page-prev' || operation === 'page-next') state.page += operation === 'page-next' ? 1 : -1;
    const wrapper = control.closest('.rv-paper'), viewport = wrapper.querySelector('.rv-paper-window');
    const left = viewport.scrollLeft, top = viewport.scrollTop;
    wrapper.outerHTML = paper(app,item,state,side);
    const replaced = document.querySelector(`[data-scroll="paper-${side}"]`);
    if (replaced) { replaced.scrollTo(left, top); (replaced.parentElement.querySelector(`[data-focus="${control.dataset.focus}"]:not(:disabled)`) || replaced).focus(); }
  }
  function moveDetail(app, delta) {
    const item = selected(app);
    if (!item) return;
    const ids = nextIds(app,item), cursor = ids.indexOf(item.id), target = shown(ids[cursor + delta]);
    if (!target) return;
    model.perform('mark',target.id,{ read:true });
    const focusKey = delta < 0 && cursor + delta > 0 ? 'detail-prev' : delta > 0 && cursor + delta + 1 < ids.length ? 'detail-next' : 'review-back';
    app.go('detail', { ...app.params, id: target.id }, { replace: true, focusKey });
  }
  function lineClick(app, control, act, value) {
    const item = lineContext(control);
    if (!item) return;
    const state = lineDraft(app,item), edit = can('edit',item);
    if (act === 'line-preview') state.hide = !state.hide;
    else if (act === 'line-layout') state.vertical = !state.vertical;
    else if (!edit) return;
    else if (act === 'line-add') { state.rows.push(lineBlank()); lineEditor(app,item,`line-${state.rows.length - 1}-description`); return; }
    else if (act === 'line-remaining') {
      const [net,tax] = lineSummary(item,state.rows).out;
      state.rows.push({ ...lineBlank(), description:'Remaining balance', unitPrice:net/100, tax:tax/100 });
    } else if (act === 'line-bulk') {
      modal(app, 'Bulk edit line items', wrapForm(app,item,'line-bulk',`<label>Category<select name="category">${fieldOptions(app,categoryChoices(app),'',true)}</select></label><label>Tax rate<select name="rate">${fieldOptions(app,[...app.data.settings.taxRates,'Extracted amount'],'',true)}</select></label>`, 'Apply'), 'review-confirm'); return;
    } else if (act === 'line-merge') {
      const rows = state.rows.filter((_,index) => state.picked.includes(index));
      if (rows.length < 2) return;
      const [net,tax] = lineSummary(item,rows).all, start = Math.min(...state.picked);
      state.rows = state.rows.filter((_,index) => !state.picked.includes(index));
      state.rows.splice(start,0,{ ...rows[0], description:rows.map(row=>row.description).filter(Boolean).join(' + '), rate:'Extracted amount', quantity:1, unitPrice:net/100, tax:tax/100, merged:rows }); state.picked = [];
    } else if (act === 'line-unmerge') {
      const flatten = row => row.merged ? row.merged.flatMap(flatten) : [row];
      state.rows = state.rows.flatMap(flatten); state.picked = [];
    } else if (act === 'line-delete' || act === 'line-delete-selected') {
      modal(app,'Delete line items',wrapForm(app,item,'line-delete',`<input type="hidden" name="rows" value="${app.text(act === 'line-delete' ? value : state.picked.join(','))}"><p>Remove the selected lines from this item?</p>`,'Delete'), 'review-confirm'); return;
    } else if (act === 'line-save') {
      const rows = state.rows.map(row => { const [net,tax,total] = lineAmounts(row); return { ...row, net:net/100, tax:tax/100, total:total/100 }; });
      const result = model.update(item.id,{ lineItems:rows },'Line items updated.');
      if (!result.ok) { app.notice(result.message); return; }
      delete docView(app,item).lines; app.close(false); app.draw('line-items'); app.notice(result.message); return;
    }
    lineEditor(app,item,control.dataset.focus);
  }

  function click(app, control) {
    if (!control.dataset.click?.startsWith('rv-')) return;
    const action = control.dataset.click.slice(3), value = control.dataset.value;
    const item = control.dataset.id ? shown(control.dataset.id) : selected(app);
    const filters = view(app).history;
    switch (action) {
      case 'tab': case 'pane':
        if (item) { docView(app,item)[action] = value; app.draw(control.dataset.focus); } return;
      case 'step': moveDetail(app,Number(value)); return;
      case 'paper': paperClick(app,control); return;
      case 'dup-step': {
        const first = compareRoot(app,control), state = view(app).duplicate, ids = duplicateSet(app,first);
        const target = ids[ids.indexOf(state.target) + Number(value)];
        if (target) { state.target = target; state.choice = false; compareUpdate(app,first,'different'); } return;
      }
      case 'yes': case 'mobile-original': {
        const state = view(app).duplicate;
        if (action === 'yes') state.choice = !state.choice; else state.mobile = state.mobile === 'new' ? 'original' : 'new';
        redrawCompare(app,control, action === 'yes' ? state.choice ? 'delete-duplicate' : 'duplicate-yes' : 'mobile-original'); return;
      }
      case 'different': case 'delete-duplicate': case 'attach-duplicate':
        if (item && can(action,item)) {
          const result = model.perform(action,item.id);
          if (result.ok) {
            app.close(false);
            app.draw(app.route === 'detail' ? 'tab-details' : result.item.lane === 'inbox' ? `item-${result.item.id}` : 'lane-inbox');
          }
          app.notice(result.message);
        } return;
      case 'history-tab': filters.kind = value; filters.query = ''; filters.filters = {}; app.draw(control.dataset.focus); return;
      case 'history-reset': filters.query = ''; filters.filters = {}; app.draw('history-search'); return;
      case 'history-advanced': advanced(app); return;
      case 'history-show': if (item) app.go(workspaceRoute(item), { id: item.id }); return;
      case 'history-download': if (item) saveFile(page(item,docView(app,item).paper),item); return;
      case 'history-image': if (item) filesDialog(app,item,undefined); return;
      case 'history-events': if (item) historyDialog(app,item); return;
      case 'export-history': {
        app.csv('submission-history.csv',[['Item ID','Status','Submitted at','Submitted by','Submission method','Owner','Date','Supplier / Customer','Total','Currency','Workspace'],...historyList(app).map(row=>[row.id,statusText(row),row.submittedAt,name(app,row.submittedBy),row.method,name(app,row.owner),row.date,row.party,row.total,row.currency,workspaceName(row)])]); return;
      }
      case 'ledger-images': {
        const entry = ledgerEntry(app, value);
        if (!entry || !can('ledger')) return;
        modal(app,'Images on accounting transaction',`<ul>${entry.attachments.map(file => {
          const source = shown(file.itemId || file.source);
          const index = file.fileIndex ?? source?.files.findIndex(original => original.name === file.name);
          return `<li>${app.text(file.name)} ${source?.files[index] ? b(app, 'View image', 'ledger-file', { id: source.id, value: index, focus: `attachment-${index}` }) : ''}</li>`;
        }).join('')}</ul><div class="dialog-actions">${done}</div>`); return;
      }
      case 'delete-draft': {
        if (app.route !== 'ledger' || !model.canDeleteDraft(value)) return;
        const entry = ledgerEntry(app, value);
        const summary = `<p data-focus="ledger-delete-summary" tabindex="-1">Delete draft ${app.text(entry.id)}${entry.reference ? ` (${app.text(entry.reference)})` : ''} from the local Xero ledger?</p>`;
        modal(app, 'Delete draft?', wrapForm(app, entry, 'delete-draft', `${summary}<p>The source document and its publishing data are unchanged. This does not send or delete anything in Xero.</p>`, 'Delete draft'), 'ledger-delete-summary');
        return;
      }
      case 'ledger-file':
        if (item && can('ledger')) { docView(app, item).paper.page = Number(value); filesDialog(app, item); } return;
      case 'move':
        if (item && can('move', item)) chooseMove(app, item); return;
      case 'move-revise':
        if (item && can('move', item)) {
          const values = new FormData(control.form);
          chooseMove(app, item, { kind: values.get('kind'), folder: values.get('folder'), keepCopy: values.get('keepCopy') === 'yes' });
        } return;
      case 'suggestion-apply': case 'suggestion-dismiss': {
        if (!item) return;
        const settings = window.DextSettings;
        const outcome = action === 'suggestion-apply' ? settings.applySuggestion(item, value) : settings.dismissSuggestion(item, value);
        if (outcome.ok) app.draw('tab-details');
        app.notice(outcome.message);
        return;
      }
      case 'restore': if (item) actionResult(app,item,'restore',{}, {focus:key('show',item.id)}); return;
      case 'lines': if (item) lineEditor(app,item,'line-preview'); return;
      case 'bank-dialog': case 'paperwork-dialog': if (item) matchDialog(app,item,action === 'paperwork-dialog'); return;
      default: break;
    }
    if (action.startsWith('line-')) { lineClick(app,control,action,value); return; }
    if (!item) return;
    if (['request','reject','cancel-request','split','delete','unarchive','clear-publishing','unmerge'].includes(action)) { if (can(action,item)) openCommand(app,item,action); return; }
    if (action === 'export') {
      const result = model.perform('export',item.id,{ format:'CSV', archive:true });
      if (result.ok) { app.csv('document-export.csv',result.rows); app.back(); } app.notice(result.message); return;
    }
    if (['read','unread'].includes(action)) { actionResult(app,item,'mark',{read:action === 'read'}); return; }
    if (action === 'ready') {
      actionResult(app,item,'ready',{ready:statusText(item) !== 'Ready'},{focus:control.dataset.focus}); return;
    }
    if (['flag','publish','approve','archive','process','check-publication','republish-image','undo-autofill'].includes(action)) {
      actionResult(app,item,action,action === 'process' ? {manual:true} : {},{focus:control.dataset.focus});
    }
  }

  function updateLineNumbers(app, item, index) {
    const state = lineDraft(app,item), container = document.querySelector('[data-rv-lines-id]');
    if (!container) return;
    const [net,tax,total] = lineAmounts(state.rows[index]);
    for (const [key, val] of [['net',net],['tax',tax],['total',total]]) { const output=container.querySelector(`[data-rv-${key}="${index}"]`); if(output) output.textContent=amount(val/100); }
    const summary = lineSummary(item,state.rows);
    for (const [key,vals] of Object.entries(summary)) vals.forEach((val,i)=>{container.querySelector(`[data-balance="${key}"] [data-col="${i}"]`).textContent=amount(val/100);});
    container.querySelector('[data-click="rv-line-remaining"]').disabled = !summary.out.some(Boolean);
  }
  function input(app, control) {
    if (control.dataset.input === 'rv-note') {
      const item = shown(control.dataset.id);
      if (item) docView(app,item).note = control.value;
    }
    const item = lineContext(control);
    if (!item) return;
    const state = lineDraft(app,item);
    if (control.dataset.input === 'rv-line-cell' && can('edit',item)) {
      const index = Number(control.dataset.index), field = control.dataset.field;
      state.rows[index][field] = control.type === 'number' ? Number(control.value) : control.value;
      updateLineNumbers(app,item,index);
    }
    if (control.dataset.input === 'rv-line-width') { state.width = Number(control.value); control.closest('.rv-lines').style.setProperty('--rv-preview',`${state.width}%`); }
  }
  function change(app, control) {
    const change = control.dataset.change;
    if (change === 'rv-move-kind') {
      const fields = control.form.querySelector('[data-rv-vault]');
      fields.hidden = fields.disabled = control.value !== 'vault';
      return;
    }
    if (change === 'rv-field') {
      const item = shown(control.dataset.id);
      if (!item) return;
      const key = control.dataset.field, value = control.type === 'checkbox' ? control.checked : control.type === 'number' ? control.value === '' ? null : control.valueAsNumber : control.value;
      if ((item[key] ?? '') === value) return;
      const result = model.update(item.id,{[key]:value},`${control.closest('label')?.querySelector('span')?.textContent || key} updated.`);
      if (!result.ok) { app.notice(result.message); return; }
      const active = document.activeElement;
      if (active === control || active === document.body) {
        requestAnimationFrame(() => { if (app.route === 'detail' && app.params.id === item.id && (document.activeElement === control || document.activeElement === document.body)) app.draw(document.activeElement === control ? control.dataset.focus : undefined); });
      }
      return;
    }
    const item = lineContext(control);
    if (!item) return;
    const state = lineDraft(app,item);
    if (change === 'rv-line-rate') {
      state.rows[Number(control.dataset.index)].rate = control.value;
      lineEditor(app,item,control.dataset.focus);
      return;
    }
    if (change === 'rv-line-search') state.query = control.value;
    if (change === 'rv-line-all') state.picked = control.checked ? state.rows.map((_,i)=>i) : [];
    if (change === 'rv-line-pick') {
      const index = Number(control.dataset.value);
      state.picked = control.checked ? [...new Set([...state.picked,index])] : state.picked.filter(i=>i!==index);
    }
    lineEditor(app,item,change === 'rv-line-search' ? 'line-search' : undefined);
    if (change === 'rv-line-all' || change === 'rv-line-pick') {
      const selector = change === 'rv-line-all' ? '[data-change="rv-line-all"]' : `[data-change="rv-line-pick"][data-value="${control.dataset.value}"]`;
      document.querySelector(selector)?.focus();
    }
  }
  function submit(app, form) {
    const action = form.dataset.submit;
    const values = new FormData(form);
    if (action === 'rv-history-search' || action === 'rv-history-filters') {
      const state = view(app).history;
      if (action === 'rv-history-search') state.query = String(values.get('query') || '').trim();
      else { state.filters = Object.fromEntries(values); app.close(false); }
      app.draw('history-search'); return;
    }
    if (action === 'rv-delete-draft' && app.route === 'ledger') {
      const outcome = model.perform('delete-ledger-draft', form.dataset.id);
      if (!outcome.ok) { form.querySelector('[data-rv-error]').textContent = outcome.message; return; }
      app.go('ledger', { id: form.dataset.id, deleted: true }, { replace: true, focusKey: 'ledger-heading' });
      app.notice(outcome.message);
      return;
    }
    const item = shown(form.dataset.id);
    if (!item) return;
    if (action === 'rv-move-choose' || action === 'rv-move-confirm') {
      const payload = { kind: values.get('kind'), folder: values.get('folder') || '', keepCopy: values.get('keepCopy') === 'on' || values.get('keepCopy') === 'yes' };
      if (action === 'rv-move-choose') {
        if (model.moveDestinations(item).includes(payload.kind)) confirmMove(app, item, payload);
        else form.querySelector('[data-rv-error]').textContent = 'Choose an available destination.';
        return;
      }
      const outcome = model.perform('move', item.id, payload);
      if (!outcome.ok) { form.querySelector('[data-rv-error]').textContent = outcome.message; return; }
      if (!payload.keepCopy) app.back();
      const target = ['costs', 'sales'].includes(outcome.route) ? { queueItem: outcome.item.id } : { id: outcome.item.id };
      modal(app, payload.keepCopy ? 'Copy saved' : 'Item moved', `<p>${app.text(outcome.message)}</p><p>Item ID: ${app.text(outcome.item.id)}</p><div class="dialog-actions">${done}${route(app, `Open in ${workspaceName(outcome.item)}`, outcome.route, target, 'open-moved-item')}</div>`, 'open-moved-item');
      return;
    }
    if (action === 'rv-note') {
      const outcome = model.perform('note',item.id,{text:values.get('text')});
      if (outcome.ok) { delete docView(app,item).note; app.draw('note-draft'); } app.notice(outcome.message); return;
    }
    if (action === 'rv-line-bulk' || action === 'rv-line-delete') {
      if (!can('edit',item)) return;
      const state = lineDraft(app,item);
      if (action === 'rv-line-bulk') state.picked.forEach(index=>{for(const key of ['category','rate']) if(values.get(key)) state.rows[index][key]=values.get(key);});
      else { const ids = values.get('rows').split(',').map(Number); state.rows = state.rows.filter((_,index)=>!ids.includes(index)); state.picked=[]; }
      lineEditor(app,item,'line-add'); return;
    }
    if (action !== 'rv-command') return;
    const operation = values.get('action'), payload = Object.fromEntries(values);
    if (operation === 'split') {
      const read = prefix => Object.fromEntries([...values].filter(([name])=>name.startsWith(`${prefix}-`)).map(([name,value])=>[name.slice(prefix.length+1),value]));
      payload.current=read('current'); payload.newItem=read('new');
    }
    if (operation === 'unarchive') payload.clearPublishingData = values.has('clearPublishingData');
    if (operation === 'match') payload.autofill = values.has('autofill');
    const outcome = actionResult(app,item,operation,payload,{close:true,backToQueue:['delete','unmerge'].includes(operation)});
    if (!outcome.ok) form.querySelector('[data-rv-error]').textContent=outcome.message;
  }
  function keyboard(app, event) {
    const compare = comparisonNode();
    if (compare && event.key === 'Escape') {
      event.preventDefault();
      if (view(app).duplicate?.choice) { view(app).duplicate.choice=false; redrawCompare(app,compare,'duplicate-yes'); }
      else app.close();
      return true;
    }
    if (app.route !== 'detail' || selected(app)?.lane !== 'inbox' || event.target.closest('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]') || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const actions = { j:()=>moveDetail(app,-1), k:()=>moveDetail(app,1), a:()=>{ const item=selected(app); if(item && can('archive',item)) actionResult(app,item,'archive'); }, p:()=>{ const item=selected(app); if(item && can('publish',item)) actionResult(app,item,'publish'); } };
    const handler=actions[event.key.toLowerCase()]; if(handler) { event.preventDefault(); handler(); return true; }
  }
  function render(app) {
    if (app.route === 'history') return history(app);
    if (app.route === 'ledger') return ledger(app);
    const item = selected(app);
    if (!item) return `<section class="rv-page">${back}<h1>Item details</h1><p class="empty">This item is not available to the current user.</p></section>`;
    return detail(app,item);
  }
  matchMedia('(max-width: 690px)').addEventListener('change', event => {
    const app = window.DextApp;
    if (!event.matches || app?.route !== 'detail') return;
    const input = document.activeElement;
    if (!input?.matches('input, textarea, select, [contenteditable]')) return;
    const bays = input.closest('.rv-inspector')?.parentElement;
    if (bays?.dataset.pane !== 'image') return;
    const item = selected(app);
    if (!item) return;
    docView(app, item).pane = bays.dataset.pane = 'details';
    for (const button of bays.parentElement.querySelectorAll('[data-click="rv-pane"]')) {
      button.setAttribute('aria-pressed', String(button.dataset.value === 'details'));
    }
    app.store();
  });
  window.DextReview = Object.freeze({ render, openDuplicate, click, input, change, submit, key:keyboard });
})();
