(() => {
  'use strict';

  const model = window.DextModel;
  const bank = () => model.data.operations.bank;
  const actor = () => model.data.actor;
  const account = id => bank().accounts.find(row => row.id === id);
  const transaction = id => bank().transactions.find(row => row.id === id);
  const statement = id => bank().statements.find(row => row.id === id);
  const user = id => model.data.users.find(row => row.id === id);
  const members = () => model.data.users.filter(row => row.active && row.login);
  const attr = (key, value) => ` data-${key}="${window.DextApp.text(value)}"`;
  const text = value => window.DextApp.text(value);
  const now = () => new Date().toISOString();
  const next = prefix => `${prefix}-${++model.data.sequence}`;
  const minor = value => Math.round(Number(value) * 100);
  const decimal = value => value == null ? '—' : Number(value).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const currency = row => account(row.accountId)?.currency || 'GBP';
  const amount = (row, value) => value ? `${currency(row)} ${decimal(value)}` : '—';
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const date = value => value ? dateFormat.format(new Date(value)) : '—';
  const name = row => row ? `${row.last4 || '—'} | ${row.bank} | ${row.name}` : 'Unassigned';
  const gapFill = row => row.gap && bank().statements.find(candidate =>
    !candidate.deletedAt && candidate.lane === 'processed' && candidate.gapStatementId === row.id &&
    candidate.accountId === row.accountId && candidate.from === row.gap.from && candidate.to === row.gap.to &&
    minor(candidate.closingBalance) === minor(row.openingBalance) &&
    minor(candidate.openingBalance) === minor(row.openingBalance) - minor(row.gap.difference));
  const statementTabs = [['processed', 'Processed'], ['collected', 'Collected']];
  const bankTabs = [['transactions', 'Transactions'], ['statements', 'Statements'], ['accounts', 'Accounts']];
  const paymentTabs = [['discover', 'Discover'], ['invoices', 'Supplier invoices'], ['runs', 'Payment runs'], ['wallet', 'Wallet'], ['history', 'History'], ['payroll', 'Payroll'], ['permissions', 'Settings']];
  const roleNames = { owner: 'Payment Owner', admin: 'Payment Admin', standard: 'Standard User (Payments)' };
  const capabilities = [['payees', 'Manage payees'], ['runs', 'Create payment runs'], ['process', 'Process payments'], ['payroll', 'Manage payroll']];
  const views = app => app.view.bank ??= {};
  function view(app,key) {
    const entry = app.route === 'bank' && app.params.tab === 'statements' && app.params.id ? statement(app.params.id) : null;
    const id = entry && entry.lane === key && !entry.deletedAt ? entry.id : null;
    const scope = id ? `${key}:${id}` : key;
    return views(app)[scope] ??= {selected:id ? [id] : [], handoff:id, draft:{}, filters:{}, rangeStart:null, sort:''};
  }
  const bankTab = app => bankTabs.some(([key]) => key === app.params.tab) ? app.params.tab : 'transactions';
  const paymentTab = app => paymentTabs.some(([key]) => key === app.params.tab) ? app.params.tab : 'discover';
  const subtab = app => {
    if (statementTabs.some(([key]) => key === app.params.lane)) return app.params.lane;
    if (app.params.id && statement(app.params.id)) return statement(app.params.id).lane;
    return views(app).statementLane || 'processed';
  };

  function ensureFixtures() {
    const records = bank();
    if (records.studyFixtures) return;
    const june = statement('stmt-studio-june');
    if (june) Object.assign(june, { sample: true, submittedAt: '2026-06-10', openingBalance: 490, closingBalance: 451.5, suggestedAccountId: 'manual-4816', sourceAccount: '4816 | Monzo | Studio card' });
    records.statements.push(
      { id: '14862634', filename: 'barclays-2026-06-04-to-08.pdf', accountId: 'current-1120', lane: 'processed', sample: true, sourceAccount: '1120 | Barclays | Business current',
        from: '2026-06-04', to: '2026-06-08', openingBalance: 4127.07, closingBalance: 4214.34, submittedAt: '2026-06-08',
        lines: [
          { date: '2026-06-04', description: 'ELM COFFEE 08:24 EH-0821', paidOut: 140, paidIn: 0, transactionId: 'txn-elm-early' },
          { date: '2026-06-04', description: 'ELM COFFEE 08:29 EH-0893', paidOut: 140, paidIn: 0, transactionId: 'txn-elm-later' },
          { date: '2026-06-06', description: 'NORTHWIND STATIONERY NW-6041', paidOut: 58.2, paidIn: 0, transactionId: 'txn-northwind' },
          { date: '2026-06-08', description: 'JUNIPER DESIGN INV-SI-057', paidOut: 0, paidIn: 425.47, transactionId: 'txn-juniper' },
        ], gap: { from: '2026-02-25', to: '2026-06-03', days: 99, difference: 3020.61, currency: 'GBP' } },
      { id: '13775930', filename: 'barclays-2026-02-21-to-24.pdf', accountId: 'current-1120', lane: 'processed', sample: true, sourceAccount: '1120 | Barclays | Business current',
        from: '2026-02-21', to: '2026-02-24', openingBalance: 1443.53, closingBalance: 1106.46, submittedAt: '2026-02-24',
        lines: [ { date: '2026-02-23', description: 'BRAMBLE OFFICE BO-193', paidOut: 212.07, paidIn: 0, transactionId:'txn-bramble-feb' },
          { date: '2026-02-24', description: 'STUDIO INTERNET FEB-26', paidOut: 125, paidIn: 0, transactionId:'txn-internet-feb' } ] },
      { id: '13771149', filename: 'office-supplies-receipt.pdf', accountId: 'current-1120', lane: 'collected', sample: true,
        submittedAt: '2026-02-24', rejection: 'The file submitted is not a bank or credit card statement.',
        paper: ['SAMPLE RECEIPT - NOT A BANK STATEMENT', 'Foxbridge Studio - Office supplies', '24 Feb 2026', 'TOTAL GBP 24.00'], lines: [] },
    );
    records.transactions.push({ id: 'txn-juniper', accountId: 'current-1120', date: '2026-06-08', description: 'JUNIPER DESIGN INV-SI-057', paidOut: 0, paidIn: 425.47, matchedItemId: null, request: null, attachments: [] });
    const february = statement('13775930');
    for (const {transactionId:id,date,description,paidOut,paidIn} of february.lines) {
      records.transactions.push({id,date,description,paidOut,paidIn,accountId:february.accountId,statementId:february.id,matchedItemId:null,request:null,attachments:[]});
    }
    records.studyFixtures = true;
    model.save();
  }

  const button = (label, action, options = {}) => `<button type="button" class="button ${options.style || 'subtle'}" data-click="${action}"${attr('focus', options.focus || (options.id ? `${action}-${options.id}` : action))}${options.id == null ? '' : attr('id', options.id)}${options.current ? ' aria-current="page"' : ''}${options.disabled ? ' disabled' : ''}>${label}</button>`;
  const route = (label, dest, params, options = {}) => `<button type="button" class="${options.style || 'button outline'}" data-route="${dest}"${attr('params', JSON.stringify(params))}${attr('focus', options.focus || dest)}${options.current ? ' aria-current="page"' : ''}>${label}</button>`;
  const option = (key, label, value) => `<option value="${text(key)}"${value === key ? ' selected' : ''}>${text(label)}</option>`;
  const badge = (label, style = '') => `<span class="badge ${style}">${text(label)}</span>`;
  const field = (label, html) => `<label class="dext-bank-field">${label}${html}</label>`;
  const inputField = (key, value, type = 'text', extra = '') => `<input name="${key}" type="${type}" value="${text(value)}" data-input="bank-draft"${attr('focus', `bank-field-${key}`)} ${extra}>`;
  const selectField = (key, options, value, extra = '') => `<select name="${key}" data-input="bank-draft"${attr('focus', `bank-field-${key}`)} ${extra}>${options.map(([id, label]) => option(id, label, value)).join('')}</select>`;
  const accounts = () => bank().accounts.map(row => [row.id, name(row)]);
  const heading = (label, accountId = '') => `<div class="heading"><h1>${label}</h1>${route('Add documents', 'intake', {kind:'bank', accountId}, {focus:'bank-intake'})}</div>`;
  const modal = (app, title, body, focus) => app.dialog(title, `<div class="dext-bank-dialog">${body}</div>`, focus, window.DextBank);
  const cancel = '<button type="button" class="button" data-close>Cancel</button>';
  const actions = html => `<div class="dialog-actions">${html}</div>`;
  const confirm = (label, style = 'primary') => `<button type="submit" class="button ${style}" data-focus="bank-confirm">${label}</button>`;
  const form = (command, body, id = '') => `<form data-submit="${command}"${attr('id', id)}><p class="dext-bank-error" data-bank-error role="alert"></p>${body}</form>`;
  const identity = row => `${date(row.date)} · ${row.description} · ${amount(row, row.paidOut || row.paidIn)} · ${row.id}`;
  const error = (el, message) => { el.querySelector('[data-bank-error]').textContent = message; };

  function sections(app) {
    if (!model.can(app.route)) return [];
    const payments = app.route === 'payments';
    const current = payments ? paymentTab(app) : bankTab(app);
    return (payments ? paymentTabs.filter(([tab]) => tab !== 'permissions' || paymentEnabled()) : bankTabs)
      .map(([tab, label]) => ({ label, route: app.route, params: { tab }, selected: tab === current }));
  }

  function render(app) {
    if (!model.can(app.route)) return '<h1>Access unavailable</h1>';
    if (app.route === 'payments') return `<section class="dext-bank dext-payments">${renderPayments(app)}</section>`;
    ensureFixtures();
    const tab = bankTab(app);
    return `<section class="dext-bank">${tab === 'accounts' ? renderAccounts(app) : tab === 'statements' ? renderStatements(app) : renderTransactions(app)}</section>`;
  }

  function search(key, v, placeholder, advanced = '') {
    return `<form class="dext-bank-search" data-submit="bank-search"${attr('id', key)} role="search"><input type="search" name="query" aria-label="${placeholder}" placeholder="${placeholder}" value="${text(v.draft.query ?? v.filters.query)}" data-input="bank-filter-draft"${attr('key', key)}${attr('focus', `bank-search-${key}`)}><button class="button" type="submit">Search</button>${advanced}</form>`;
  }
  const accountFilter = (key, v, unassigned = false) => `<select aria-label="Filter by bank account" class="dext-bank-account-select" data-change="bank-filter" name="accountId"${attr('key', key)}${attr('focus', `bank-account-${key}`)}>${[['', 'All bank accounts'], ...(unassigned ? [['unassigned', 'Unassigned']] : []), ...accounts()].map(([id, label]) => option(id, label, v.filters.accountId || '')).join('')}</select>`;
  const filterStatus = row => row.request?.status || 'none';
  const requestable = row => !row.matchedItemId && !row.attachments.length && ['none', 'unavailable'].includes(filterStatus(row));
  const codeable = row => row.paidOut > 0 && !row.matchedItemId && !row.attachments.length && !['pending', 'answered'].includes(filterStatus(row));
  const visibleSelection = (v, rows) => rows.filter(row => v.selected.includes(row.id));
  const selection = (key, row, v, label) => `<input type="checkbox" aria-label="Select ${text(label)}" data-change="bank-select"${attr('key', key)}${attr('id', row.id)}${attr('focus', `bank-select-${row.id}`)}${v.selected.includes(row.id) ? ' checked' : ''}>`;
  const selectAll = (key, rows, v) => {
    const selected = visibleSelection(v, rows).length;
    return `<input type="checkbox" aria-label="Select all visible rows" data-change="bank-select-all"${attr('key', key)}${attr('focus', `bank-select-all-${key}`)}${selected && selected === rows.length ? ' checked' : selected ? ' aria-checked="mixed"' : ''}${rows.length ? '' : ' disabled'}>`;
  };
  const table = (key, headers, body, empty) => `<div class="table-wrap dext-bank-table" data-scroll="bank-${key}" tabindex="0" role="region" aria-label="${text(key)} table"${attr('focus', `bank-table-${key}`)}><table><thead><tr>${headers.join('')}</tr></thead><tbody>${body || `<tr><td colspan="${headers.length}" class="dext-bank-empty">${empty}</td></tr>`}</tbody></table></div>`;
  const th = label => `<th scope="col">${label}</th>`;
  const sortable = (key, v, fieldName, label) => {
    const direction = v.sort?.startsWith(`${fieldName}:`) ? v.sort.split(':')[1] : '';
    return `<th scope="col"${direction ? ` aria-sort="${direction === 'desc' ? 'descending' : 'ascending'}"` : ''}>${button(`${label} <span aria-hidden="true">${direction ? direction === 'asc' ? '↑' : '↓' : '↕'}</span>`, 'bank-sort', {id:`${key}:${fieldName}`, style:'dext-bank-sort'})}</th>`;
  };
  const filterByAccount = (row, value) => !value || (value === 'unassigned' ? !row.accountId : row.accountId === value);
  const matches = (row, query, ...values) => {
    if (!query) return true;
    const q = query.trim().toLowerCase(), id = row.id.toLowerCase();
    return id === q || values.some(value => String(value ?? '').toLowerCase().includes(q));
  };
  function sorted(rows, sort, fallback) {
    const [fieldName, direction] = (sort || fallback).split(':');
    if (!fieldName) return rows;
    return rows.sort((a, b) => {
      const x = a[fieldName], y = b[fieldName];
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'en-GB', { numeric: true });
      return direction === 'desc' ? -order : order;
    });
  }
  function filtered(app, key) {
    const v = view(app, key), f = v.filters;
    if (key === 'transactions') return sorted(bank().transactions.filter(row => filterByAccount(row, f.accountId) &&
      matches(row, f.query, row.description, row.paidOut || row.paidIn) &&
      (!f.request || filterStatus(row) === f.request) && (!f.match || Boolean(row.matchedItemId) === (f.match === 'matched')) &&
      (!f.from || row.date >= f.from) && (!f.to || row.date <= f.to)), v.sort, 'date:desc');
    if (key === 'accounts') return sorted(bank().accounts.filter(row => matches(row, f.query, row.name, row.bank, row.last4) && (!f.source || row.source === f.source)), v.sort, '');
    return sorted(bank().statements.filter(row => !row.deletedAt && row.lane === key && filterByAccount(row, f.accountId) && matches(row, f.query, row.filename) &&
      (!f.status || (f.status === 'rejected' ? row.rejection : !row.rejection))), v.sort, key === 'processed' ? 'to:desc' : 'submittedAt:desc');
  }
  function selectionLine(v, chosen, key) {
    const hidden = v.selected.length - chosen.length;
    return v.selected.length ? `<div class="dext-bank-selection"><span role="status">${chosen.length} selected${hidden ? ` · ${hidden} outside this filter` : ''}</span>${button('Clear selection', 'bank-clear-selection', {id:key,style:'dext-bank-link'})}</div>` : '';
  }
  function filterLine(v, key) {
    const labels = { query: 'Search', request: 'Paperwork', match: 'Match', from: 'From', to: 'To', status: 'Status', source: 'Source' };
    const active = Object.entries(labels).filter(([name]) => v.filters[name]);
    return active.length ? `<div class="dext-bank-selection"><b>Active filter:</b>${active.map(([name,label]) => `<span class="dext-bank-chip">${label}: ${text(v.filters[name] === 'none' ? 'Without requested paperwork' : v.filters[name])}</span>`).join('')}${button('Reset', 'bank-reset-filter', {id:key,style:'dext-bank-link'})}</div>` : '';
  }

  function renderTransactions(app) {
    const key = 'transactions', v = view(app, key), rows = filtered(app, key), selected = visibleSelection(v, rows);
    const controls = `<div class="toolbar dext-bank-toolbar">${button(selected.length ? 'Export' : 'Export all', 'bank-export-transactions', {disabled:!rows.length})}${button('Request paperwork', 'bank-request', {disabled:!selected.length || !selected.every(requestable)})}<div class="dext-bank-filters">${accountFilter(key, v)}${search(key, v, 'Search transactions', button('Advanced ▾', 'bank-advanced', {id:key}))}</div></div>`;
    const headers = [th(selectAll(key, rows, v)), sortable(key,v,'date','Date'), sortable(key,v,'description','Description'), th('Sub-account'), sortable(key,v,'paidOut','Paid out'), sortable(key,v,'paidIn','Paid in'), th('Match'), th('Paperwork requests'), th('Action')];
    const body = rows.map(row => {
      const item = model.get(row.matchedItemId), request = row.request, linked = model.visible(item);
      const match = linked ? route(row.cashCodedItemId === item.id ? 'Cash coded' : 'Match found', 'detail', {id:item.id}, {style:'button dext-bank-link dext-bank-match',focus:`bank-match-${row.id}`}) : '—';
      const label = request ? ({pending:'Pending', answered:'Answered', unavailable:'Unavailable'})[request.status] : 'Request';
      const paperwork = request || requestable(row) ? button(label, request ? 'bank-request-status' : 'bank-request', {id:row.id, style:request ? `dext-bank-state ${request.status}` : 'dext-bank-link'}) : '—';
      const action = row.attachments.length ? button(`Paperwork (${row.attachments.length})`,'bank-transaction',{id:row.id,focus:`bank-attachments-${row.id}`}) : button('Attach paperwork','bank-attach',{id:row.id,style:'dext-bank-link'});
      return `<tr${v.selected.includes(row.id) ? ' class="selected"' : ''}><td>${selection(key,row,v,`${row.description}, ${row.id}`)}</td><td class="dext-bank-nowrap">${date(row.date)}</td><td>${button(text(row.description),'bank-transaction',{id:row.id,style:'dext-bank-description'})}<small>${text(row.id)}</small></td><td>${text(account(row.accountId)?.name)}</td><td class="dext-bank-money">${amount(row,row.paidOut)}</td><td class="dext-bank-money">${amount(row,row.paidIn)}</td><td>${match}</td><td>${paperwork}</td><td><div class="dext-bank-inline">${codeable(row) ? button('Cash code','bank-cash-code',{id:row.id}) : ''}${action}</div></td></tr>`;
    }).join('');
    return heading('Transactions',v.filters.accountId) + controls + filterLine(v,key) + selectionLine(v,selected,key) + table(key, headers, body, 'No transactions match these filters.');
  }

  function renderStatements(app) {
    const key = subtab(app), v = view(app, key);
    views(app).statementLane = key;
    const rows = filtered(app,key), selected = visibleSelection(v,rows), processed = key === 'processed';
    const tabs = `<nav class="tabs" aria-label="Statement status">${statementTabs.map(([lane,label]) => button(label,'bank-statement-lane',{id:lane,style:'dext-bank-tab',current:lane === key})).join('')}</nav>`;
    const tools = processed ? `<details class="dext-bank-tools"><summary class="button subtle" data-focus="bank-statement-tools">Tools <span aria-hidden="true">▾</span></summary><div>${button(selected.length ? 'Export selected CSV' : 'Export all CSV','bank-export-statements',{disabled:!rows.length})}${button('Review dismissed gaps','bank-dismissed-gaps')}</div></details>` : '';
    const controls = `<div class="toolbar dext-bank-toolbar">${button('Delete','bank-delete-statements',{disabled:!selected.length,style:'danger'})}${button('Assign bank account','bank-assign',{disabled:!selected.length})}${tools}<div class="dext-bank-filters">${accountFilter(key,v,true)}${search(key,v,'Find Source ID or filename', processed ? '' : button('Filter ▾','bank-advanced',{id:key}))}</div></div>`;
    const common = [th(selectAll(key,rows,v)),th('<span class="dext-bank-sr">Download original</span>'),sortable(key,v,'id','Source ID')];
    const headers = processed ? [...common,sortable(key,v,'from','Opening date'),sortable(key,v,'to','Closing date'),sortable(key,v,'openingBalance','Opening balance'),sortable(key,v,'closingBalance','Closing balance'),th('Action')] : [...common,th('Status'),th('Bank'),sortable(key,v,'filename','File name'),sortable(key,v,'submittedAt','Submission date'),th('Action')];
    const body = rows.map(row => {
      const source = `<td>${selection(key,row,v,`statement ${row.id}`)}</td><td>${button('<span aria-hidden="true">↓</span><span class="dext-bank-sr">Download original</span>','bank-source-download',{id:row.id,style:'dext-bank-download'})}</td><td>${button(text(row.id),'bank-source',{id:row.id,style:'dext-bank-link'})}${row.sample ? '<small>Study sample</small>' : ''}</td>`;
      const cols = processed ? `<td>${date(row.from)}</td><td>${date(row.to)}</td><td class="dext-bank-money">${currency(row)} ${decimal(row.openingBalance)}</td><td class="dext-bank-money">${currency(row)} ${decimal(row.closingBalance)}</td><td>${button('Export','bank-export-one',{id:row.id})}</td>` :
        `<td>${row.rejection ? button('Rejected','bank-source',{id:row.id,focus:`bank-rejected-${row.id}`,style:'dext-bank-state unavailable'}) : badge(row.duplicateOf ? 'Duplicate' : 'Collected',row.duplicateOf ? 'warning' : '')}${row.duplicateOf ? button(`Source ID ${text(row.duplicateOf)}`,'bank-original-statement',{id:row.duplicateOf,style:'dext-bank-link'}) : ''}${row.gapStatementId ? `<small>For gap ${text(row.gapStatementId)}</small>` : ''}</td><td>${text(name(account(row.accountId)))}</td><td>${text(row.filename)}</td><td>${date(row.submittedAt)}</td><td>${button(row.sample && !row.rejection ? 'Send for extraction' : 'Import lines', 'bank-import', {id:row.id,disabled:Boolean(row.rejection)})}</td>`;
      const gap = processed && app.data.settings.notifyBankGaps !== false && row.gap && !row.gap.dismissedAt && !gapFill(row) ? `<tr class="dext-bank-gap"><td></td><td aria-hidden="true">⚠</td><td colspan="5"><strong>Missing bank data for ${row.gap.days} days with a difference of ${row.gap.currency} ${decimal(row.gap.difference)}</strong><small>${date(row.gap.from)} – ${date(row.gap.to)}</small></td><td>${button('Resolve','bank-gap',{id:row.id})}</td></tr>` : '';
      return `<tr${v.selected.includes(row.id) ? ' class="selected"' : ''}>${source}${cols}</tr>${gap}`;
    }).join('');
    const handoff = rows.find(row => row.id === v.handoff);
    const hint = handoff ? `<div class="dext-bank-selection">${text(handoff.filename)} · ${text(handoff.id)} ${button('Open source','bank-source',{id:handoff.id,focus:'bank-handoff-source',style:'dext-bank-link'})}</div>` : '';
    return heading('Statements',v.filters.accountId === 'unassigned' ? '' : v.filters.accountId) + tabs + controls + filterLine(v,key) + selectionLine(v,selected,key) + hint + table(key,headers,body,`No ${key} statements match these filters.`);
  }

  function renderAccounts(app) {
    const key = 'accounts', v = view(app,key), rows = filtered(app,key);
    const headers = [sortable(key,v,'name','Bank account'),th('Status'),sortable(key,v,'bank','Bank'),sortable(key,v,'last4','Account No.'),sortable(key,v,'currency','Currency'),sortable(key,v,'source','Source'),th('Requested paperwork'),th('Actions')];
    const pending = bank().transactions.some(requestable);
    const controls = `<div class="toolbar dext-bank-toolbar">${button('Bulk request paperwork','bank-bulk-request',{disabled:!pending})}<div class="dext-bank-filters">${button('Add bank account','bank-add-account',{style:'outline'})}${search(key,v,'Search bank accounts',button('Advanced ▾','bank-advanced',{id:key}))}</div></div>`;
    const body = rows.map(row => {
      const requestCount = bank().transactions.filter(line => line.accountId === row.id && line.request?.status === 'pending').length;
      return `<tr><td>${button(text(row.name),'bank-account-transactions',{id:row.id,style:'dext-bank-description'})}</td><td>${row.feedState === 'disconnected' ? badge('Disconnected','warning') : badge('Ready','ready')}</td><td>${text(row.bank)}</td><td>${text(row.last4 || '—')}</td><td>${text(row.currency)}</td><td>${text(({Feed:'Bank feed',Manual:'Manually added',Integration:'Integration'})[row.source] || row.source)}</td><td>${requestCount || '—'}</td><td>${button('Manage ▾','bank-manage-account',{id:row.id,disabled:row.source === 'Integration'})}</td></tr>`;
    }).join('');
    return heading('Bank accounts') + controls + filterLine(v,key) + table(key,headers,body,'No bank accounts match these filters.');
  }

  function draft(app, command, id, defaults) {
    const all = views(app).dialogs ??= {};
    return all[`${command}:${id}`] ??= defaults;
  }
  function clearDraft(app, command, id) { delete views(app).dialogs?.[`${command}:${id}`]; }
  function redraw(app, message, focus) {
    model.save(); app.close(); app.draw(focus); if (message) app.notice(message);
  }
  function filterDialog(app, key) {
    const f = view(app,key).filters;
    const select = (label, name, options) => field(label, `<select name="${name}">${[['','Any'],...options].map(([id,value]) => option(id,value,f[name] || '')).join('')}</select>`);
    const fields = key === 'transactions' ? [select('Paperwork requests','request',[['none','Without requested paperwork'],['pending','Pending'],['answered','Answered'],['unavailable','Unavailable']]), select('Match','match',[['matched','Matched'],['unmatched','Unmatched']]), field('Date from',`<input type="date" name="from" value="${text(f.from)}">`), field('Date to',`<input type="date" name="to" value="${text(f.to)}">`)] : key === 'accounts' ? [select('Source','source',[['Feed','Bank feed'],['Manual','Manually added'],['Integration','Integration']])] : [select('Status','status',[['collected','Collected'],['rejected','Rejected']])];
    modal(app,'Advanced filters',form('bank-set-filters',`<div class="dext-bank-fields">${fields.join('')}</div>${actions(cancel + confirm('Apply filters'))}`,key));
  }

  function openRequests(app, rows) {
    if (!rows.length || !rows.every(requestable)) return app.notice('Select transactions without a match or open paperwork request.');
    const id = rows.map(row => row.id).join(',');
    const d = draft(app,'bank-send-request',id,{});
    const recipients = [['','Choose recipient'], ...members().map(member => [member.id,member.name])];
    const notes = rows.map(row => `<tr><td>${date(row.date)}<small>${text(row.id)}</small></td><td>${text(row.description)}</td><td class="dext-bank-money">${amount(row,row.paidOut || row.paidIn)}</td><td><textarea name="note:${text(row.id)}" aria-label="Note for ${text(row.description)}" data-input="bank-draft" rows="2" maxlength="400">${text(d[`note:${row.id}`])}</textarea></td></tr>`).join('');
    modal(app,'Request paperwork',form('bank-send-request',`${field('Recipient',selectField('recipient',recipients,d.recipient,'required'))}<div class="table-wrap dext-bank-request-table"><table><thead><tr>${['Date','Description','Amount','Note'].map(th).join('')}</tr></thead><tbody>${notes}</tbody></table></div><p class="dext-bank-muted">The request goes to the recipient’s simulated mobile inbox. It does not attach a document or post a transaction.</p>${actions(cancel + button('Export CSV','bank-export-request',{id}) + confirm('Send'))}`,id),'bank-field-recipient');
  }
  function requesterStatus(app, row) {
    const request = row.request;
    if (!request) return;
    const response = request.status === 'pending' ? button('Open simulated mobile inbox','bank-mobile',{id:row.id}) : '';
    const attach = request.status === 'answered' && !row.attachments.some(file => file.requestId === request.id) ? button('Review and attach reply','bank-attach',{id:row.id,style:'primary'}) : '';
    modal(app,'Paperwork request',`<p class="dext-bank-target">${text(identity(row))}</p><dl class="dext-bank-facts"><dt>Recipient</dt><dd>${text(user(request.recipient)?.name || request.recipient)}</dd><dt>Status</dt><dd>${text(({pending:'Pending',answered:'Answered',unavailable:'Unavailable'})[request.status])}</dd><dt>Requested</dt><dd>${date(request.at)}</dd><dt>Note</dt><dd>${text(request.note || '—')}</dd>${request.response ? `<dt>Reply</dt><dd>${text(request.response)}</dd>` : ''}${request.reply ? `<dt>Evidence</dt><dd>${text(request.reply.name)}</dd>` : ''}</dl>${actions('<button type="button" class="button" data-close>Close</button>' + response + attach)}`);
  }

  const evidenceItem = row => model.items('cost').find(item => {
    if (item.duplicateOf || !['inbox','archive','approvals'].includes(item.lane) || item.match && item.match !== row.id || item.currency !== currency(row) || minor(item.total) !== minor(row.paidOut)) return false;
    const reference = item.reference?.toUpperCase();
    return reference && row.description.toUpperCase().split(/\s+/).includes(reference) && item.date <= row.date && Date.parse(row.date) - Date.parse(item.date) <= 10 * 86400000;
  });
  const referenceOf = row => row.description.match(/\b[A-Z]{2,4}-[A-Z0-9-]+$/)?.[0] || '';
  function sampleEvidence(row) {
    if (!['txn-elm-later','txn-northwind'].includes(row.id)) return null;
    const ref = referenceOf(row);
    return { name: `${ref}-mobile-sample.pdf`, mime:'application/pdf', sample:true, lines:['STUDY SAMPLE - MOBILE RECEIPT',row.description,date(row.date),`REFERENCE ${ref}`,`TOTAL ${amount(row,row.paidOut)}`] };
  }
  function mobileResponse(app,row) {
    const request = row.request;
    if (!request || request.status !== 'pending') return;
    const d = draft(app,'bank-reply',request.id,{}), sample = sampleEvidence(row);
    modal(app,`${user(request.recipient)?.name || 'Recipient'} · Mobile paperwork`,form('bank-reply',`<p class="dext-bank-muted">Simulated recipient view. Your signed-in business role has not changed.</p><p class="dext-bank-target">${text(identity(row))}</p><p>${text(request.note || 'Please provide paperwork for this transaction.')}</p><div class="dext-bank-fields">${field('Reply',inputField('response',d.response,'text','maxlength="400"'))}${field('Receipt (PDF, JPEG or PNG)','<input type="file" name="evidence" accept="application/pdf,image/jpeg,image/png" data-focus="bank-reply-file">')}${sample ? `<label class="dext-bank-check"><input type="checkbox" name="sample" value="yes"> Use study receipt ${text(sample.name)}</label>` : ''}</div>${actions(cancel + '<button type="submit" class="button" name="outcome" value="unavailable">Mark unavailable</button>' + '<button type="submit" class="button primary" name="outcome" value="answered">Send paperwork</button>')}`,`${row.id},${request.id}`),'bank-field-response');
  }

  function attachDialog(app,row) {
    const evidence = evidenceItem(row), request = row.request;
    const reply = request?.status === 'answered' && !row.attachments.some(file => file.requestId === request.id) ? request.reply : null;
    const existing = evidence && !row.attachments.some(file => file.source === evidence.id) ? evidence : null;
    const body = `<p class="dext-bank-target">${text(identity(row))}</p><p>Attach evidence to this bank transaction. This does not create a Costs item, send to Xero, or alter the bank amount.</p><div class="dext-bank-fields">${reply ? `<div class="dext-bank-inline"><label class="dext-bank-check"><input type="radio" name="source" value="reply" checked> Reply: ${text(reply.name)}</label>${button('Open reply','bank-reply-preview',{id:row.id,style:'dext-bank-link'})}</div>` : ''}${existing ? `<div class="dext-bank-inline"><label class="dext-bank-check"><input type="radio" name="source" value="existing"${reply ? '' : ' checked'}> Costs item ${text(existing.id)} · ${text(existing.reference)}</label>${route('Open item','detail',{id:existing.id},{style:'button dext-bank-link',focus:'bank-attach-existing'})}</div>` : ''}<label class="dext-bank-check"><input type="radio" name="source" value="upload"${reply || existing ? '' : ' checked'}> Attach a file to this line</label>${field('Paperwork file','<input type="file" name="evidence" accept="application/pdf,image/jpeg,image/png">')}</div>`;
    modal(app,'Attach paperwork',form('bank-save-attach',body + actions(cancel + confirm('Attach')),row.id));
  }
  function transactionDialog(app,row) {
    const list = row.attachments.map((file,index) => `<li>${text(file.name)} ${button('Open','bank-attachment-preview',{id:`${row.id},${index}`,style:'dext-bank-link'})} ${button('Download','bank-attachment-download',{id:`${row.id},${index}`,style:'dext-bank-link'})}</li>`).join('');
    modal(app,'Bank transaction',`<p class="dext-bank-target">${text(identity(row))}</p><dl class="dext-bank-facts"><dt>Account</dt><dd>${text(name(account(row.accountId)))}</dd><dt>Paid out</dt><dd>${amount(row,row.paidOut)}</dd><dt>Paid in</dt><dd>${amount(row,row.paidIn)}</dd></dl><h3>Attached paperwork</h3>${list ? `<ul class="dext-bank-attachments">${list}</ul>` : '<p>No paperwork attached.</p>'}${actions((row.request ? button('Paperwork request','bank-request-status',{id:row.id}) : '') + button('Attach paperwork','bank-attach',{id:row.id}) + (codeable(row) ? button('Cash code','bank-cash-code',{id:row.id}) : ''))}`);
  }
  const categories = () => model.data.settings.categories.filter(value => model.data.settings.listVisibility?.[value] !== false);
  function cashDialog(app,row) {
    if (!codeable(row)) return;
    const d = draft(app,'bank-create-cost',row.id,{ party:row.description, reference:referenceOf(row) });
    const fields = field('Supplier',inputField('party',d.party,'text','required maxlength="120"')) + field('Reference',inputField('reference',d.reference,'text','maxlength="80"')) + field('Category',selectField('category',[['','Choose category'],...categories().map(value=>[value,value])],d.category,'required'));
    modal(app,'Cash code',form('bank-create-cost',`<p class="dext-bank-target">${text(identity(row))}</p><p>Create one new linked Costs item from this payment. No paperwork is attached and nothing is published to Xero.</p><div class="dext-bank-fields">${fields}</div>${actions(cancel + confirm('Create Costs item'))}`,row.id),'bank-field-party');
  }

  function pdfBlob(lines) {
    const escape = value => String(value).replace(/[^\x20-\x7e]/g,'-').replace(/[()\\]/g,'\\$&');
    const pages = [];
    for (let index=0; index<lines.length; index+=37) {
      pages.push(`BT /F1 11 Tf 48 790 Td 19 TL ${lines.slice(index,index+37).map(line=>`(${escape(line)}) Tj T*`).join('\n')} ET\n`);
    }
    const objects = ['<< /Type /Catalog /Pages 2 0 R >>',`<< /Type /Pages /Kids [${pages.map((_,i)=>`${4+2*i} 0 R`).join(' ')}] /Count ${pages.length} >>`,'<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'];
    pages.forEach((stream,i)=>objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5+2*i} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`));
    let pdf='%PDF-1.4\n';
    const offsets = objects.map((object,i)=>{const offset=pdf.length; pdf+=`${i+1} 0 obj\n${object}\nendobj\n`; return offset;});
    const start=pdf.length;
    pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.map(value=>`${String(value).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
    return new Blob([pdf],{type:'application/pdf'});
  }
  const fixtureFiles = new WeakMap();
  function sourceFile(row) {
    if (row.files?.length) return row.files[0];
    if (!row.sample) return null;
    const existing = fixtureFiles.get(row);
    if (existing) return existing;
    const file = { name: row.filename, mime:'application/pdf', sample:true,
      lines: row.paper || ['STUDY SAMPLE - FOXBRIDGE STUDIO', 'BANK STATEMENT', `Source ID ${row.id}`,
        row.sourceAccount || name(account(row.suggestedAccountId || row.accountId)), `${date(row.from)} to ${date(row.to)}`,
        `Opening balance GBP ${decimal(row.openingBalance)}`, '',
        ...row.lines.map(line => `${line.date}  ${line.description}  ${line.paidOut ? '-' : '+'}${decimal(line.paidOut || line.paidIn)}`),
        '', `Closing balance GBP ${decimal(row.closingBalance)}`] };
    fixtureFiles.set(row,file);
    return file;
  }
  function resolvedFile(file) {
    if (file?.requestId && file.transactionId) {
      const request = transaction(file.transactionId)?.request;
      return request?.id === file.requestId ? request.reply : null;
    }
    if (!file?.source) return file;
    const item = model.get(file.source);
    if (!model.visible(item)) return null;
    return item.files.find(source => source.name === file.name) || item.files[0];
  }
  const objectUrls = new WeakMap();
  function fileUrl(file) {
    if (!file) return '';
    const url = objectUrls.get(file);
    if (url) return url;
    let blob;
    if (file.dataUrl) {
      if (/^data:application\/pdf;base64,/i.test(file.dataUrl)) {
        blob = new Blob([Uint8Array.from(atob(file.dataUrl.slice(file.dataUrl.indexOf(',')+1)),char=>char.charCodeAt(0))],{type:'application/pdf'});
      } else return /^(data:image\/(?:png|jpeg|webp|gif)|data:text\/(?:plain|csv)|data:application\/octet-stream);base64,/i.test(file.dataUrl) ? file.dataUrl : '';
    } else if (file.lines?.length) {
      blob = file.name?.toLowerCase().endsWith('.pdf') ? pdfBlob(file.lines) : new Blob([file.lines.join('\n')],{type:'text/plain'});
    } else return '';
    const created = URL.createObjectURL(blob);
    objectUrls.set(file,created);
    return created;
  }
  function download(file) {
    const record = resolvedFile(file), url = fileUrl(record);
    if (!url) return false;
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = record.name;
    document.body.append(anchor); anchor.click(); anchor.remove();
    return true;
  }
  function preview(file) {
    const source = resolvedFile(file), url = fileUrl(source);
    if (!url) return '<p>Original file is not available.</p>';
    const mime = source.mime || (source.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'text/plain');
    const previewHtml = mime === 'application/pdf' ? `<iframe class="dext-bank-paper" title="Original PDF: ${text(source.name)}" src="${text(url)}"></iframe>` : mime.startsWith('image/') ? `<img class="dext-bank-paper-image" src="${text(url)}" alt="${text(source.name)}">` : source.lines?.length ? `<pre class="dext-bank-text-paper">${text(source.lines.join('\n'))}</pre>` : '';
    return `<p><a class="button outline" href="${text(url)}" target="_blank" rel="noopener">Open original</a> <a class="button" href="${text(url)}" download="${text(source.name)}">Download original</a></p>${previewHtml}`;
  }
  function sourceDialog(app,row) {
    const original = sourceFile(row), gap = row.gapStatementId ? statement(row.gapStatementId) : null, fill = gapFill(row);
    const lines = row.lane === 'processed' ? `<h3>Statement lines (${row.lines.length})</h3><div class="table-wrap dext-bank-lines"><table><thead><tr>${['Date','Description','Paid out','Paid in'].map(th).join('')}</tr></thead><tbody>${row.lines.map(line=>`<tr><td>${date(line.date)}</td><td>${text(line.description)}</td><td>${amount(row,line.paidOut)}</td><td>${amount(row,line.paidIn)}</td></tr>`).join('')}</tbody></table></div>` : '';
    const context = gap ? `<dt>Gap source</dt><dd>${button(text(gap.id),'bank-source',{id:gap.id,style:'dext-bank-link'})}</dd>` : fill ? `<dt>Gap filled by</dt><dd>${button(text(fill.id),'bank-source',{id:fill.id,style:'dext-bank-link'})}</dd>` : '';
    const action = row.deletedAt ? '' : row.rejection ? route('Add documents','intake',{kind:'bank',accountId:row.accountId}) : row.lane === 'collected' ? button(row.sample ? 'Send for extraction' : 'Import lines','bank-import',{id:row.id,style:'primary'}) : button('Export CSV','bank-export-one',{id:row.id,style:'primary'});
    modal(app,`Source ID ${row.id}`,`<div class="dext-bank-source"><p class="dext-bank-target">${text(row.filename)}</p><dl class="dext-bank-facts"><dt>Bank account</dt><dd>${text(name(account(row.accountId)))}</dd><dt>Status</dt><dd>${row.deletedAt ? badge('Deleted') : row.rejection ? badge('Rejected','unavailable') : badge(row.lane === 'processed' ? 'Processed' : 'Collected')}</dd>${context}</dl>${row.rejection ? `<p class="dext-bank-error">${text(row.rejection)} Add a bank or credit card statement instead.</p>` : ''}${row.sample ? '<p class="dext-bank-muted">Study sample. The PDF and shown lines are from the same local fixture.</p>' : ''}${preview(original)}${lines}${actions(action)}</div>`);
  }

  function assignDialog(app,rows) {
    if (!rows.length) return;
    const id = rows.map(row=>row.id).join(','), current = rows.every(row=>row.accountId === rows[0].accountId) ? rows[0].accountId : '';
    const d = draft(app,'bank-save-assign',id,{accountId: current || (rows.length === 1 ? rows[0].suggestedAccountId : '')});
    modal(app,'Assign bank account',form('bank-save-assign',`<p>${rows.length} ${rows.length === 1 ? 'statement' : 'statements'} · ${text(rows.map(row=>row.id).join(', '))}</p><div class="dext-bank-fields">${field('Bank account',selectField('accountId',[['','Choose a bank account'],...accounts()],d.accountId,'required'))}</div>${actions(cancel + confirm('Assign bank account'))}`,id),'bank-field-accountId');
  }
  function importDialog(app,row) {
    if (row.rejection || row.lane !== 'collected') return;
    const d = draft(app,'bank-save-import',row.id,{accountId:row.accountId || row.suggestedAccountId || ''});
    const fields = field('Bank account',selectField('accountId',[['','Choose a bank account'],...accounts()],d.accountId,'required'));
    const sample = row.sample && row.lines.length;
    modal(app,sample ? 'Send for extraction' : 'Import statement lines',form('bank-save-import',`<p class="dext-bank-target">${text(row.filename)} · ${text(row.id)}</p>${sample ? `<p>This study sample has ${row.lines.length} verified fixture ${row.lines.length === 1 ? 'line' : 'lines'} for ${date(row.from)} to ${date(row.to)}. Use those lines to process the statement.</p><p class="dext-bank-muted">No OCR or bank connection is used.</p><div class="dext-bank-fields">${fields}</div>` : `<p>Keep the original source and enter statement data from it. The local study cannot extract arbitrary PDFs or images. Paste source rows or select a verified CSV with headers Date, Description, Paid out, Paid in. Use ISO dates and decimal amounts.</p><div class="dext-bank-fields">${fields}${field('Opening date',inputField('from',d.from,'date','required'))}${field('Closing date',inputField('to',d.to,'date','required'))}${field('Opening balance',inputField('openingBalance',d.openingBalance,'number','required step="0.01"'))}${field('Closing balance',inputField('closingBalance',d.closingBalance,'number','required step="0.01"'))}${field('CSV file','<input name="csvFile" type="file" accept=".csv,text/csv">')}${field('CSV rows',`<textarea name="rows" rows="5" data-input="bank-draft" placeholder="Date,Description,Paid out,Paid in">${text(d.rows)}</textarea>`)}</div>`}${actions(cancel + confirm(sample ? 'Process sample' : 'Import lines'))}`,row.id),'bank-field-accountId');
  }
  function parseRows(csv) {
    const grid = [];
    let row = [], cell = '', mode = 'field';
    const advance = () => { row.push(cell); cell = ''; mode = 'field'; };
    const end = () => { advance(); if (row.some(value => value.trim())) grid.push(row); row = []; };
    for (let i=0; i<csv.length; i++) {
      const char=csv[i];
      if (mode === 'quoted') {
        if (char !== '"') cell+=char;
        else if (csv[i+1] === '"') { cell+='"'; i++; }
        else mode='closed';
      } else if (char === ',') advance();
      else if (char === '\r' || char === '\n') { end(); if(char === '\r' && csv[i+1] === '\n') i++; }
      else if (mode === 'closed') throw new Error('Check quotation marks in the CSV.');
      else if (char === '"') {
        if (cell) throw new Error('Quote the whole CSV field, not just part of it.');
        mode='quoted';
      } else cell+=char;
    }
    if (mode === 'quoted') throw new Error('Close the quoted field in the CSV.');
    if (cell || row.length || mode === 'closed') end();
    return grid;
  }
  function verifiedLines(csv,from,to) {
    const [header,...rows] = parseRows(csv.replace(/^\uFEFF/,''));
    const keys = ['date','description','paid out','paid in'];
    const fields = keys.map(key=>header?.findIndex(value=>value.trim().toLowerCase() === key) ?? -1);
    if (fields.includes(-1) || !rows.length) throw new Error('Include the four CSV headers and at least one statement line.');
    return rows.map((row,index) => {
      const [day,description,out,incoming] = fields.map(field=>row[field]?.trim() ?? '');
      const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
      if (!dateValid || day < from || day > to || !description || ![out,incoming].every(value=>value === '' || /^\d+(\.\d{1,2})?$/.test(value)) || (Number(out) > 0) === (Number(incoming) > 0) || ![out,incoming].every(value=>Number.isSafeInteger(minor(value)))) throw new Error(`Check date, description and the single nonzero amount on CSV row ${index+2}.`);
      return {date:day,description,paidOut:Number(out),paidIn:Number(incoming)};
    });
  }
  function gapDialog(app,row) {
    if (!row.gap || row.gap.dismissedAt) return;
    modal(app,'Resolve missing bank data',`<p class="dext-bank-target">${text(name(account(row.accountId)))} · Source ID ${text(row.id)}</p><p>Missing ${row.gap.days} days: ${date(row.gap.from)} – ${date(row.gap.to)}. Balance difference ${row.gap.currency} ${decimal(row.gap.difference)}.</p><p class="dext-bank-muted">Add the missing statement, or hide this alert. Dismissing it does not create lines or fill the gap.</p>${actions(cancel + button('Dismiss','bank-dismiss-gap',{id:row.id,style:'danger'}) + route('Add documents','intake',{kind:'bank',accountId:row.accountId,statementId:row.id},{style:'button primary',focus:'bank-gap-add'}))}`);
  }
  function dismissals(app) {
    const rows = bank().statements.filter(row=>!row.deletedAt && row.gap?.dismissedAt);
    modal(app,'Dismissed gaps',rows.length ? rows.map(row=>`<p class="dext-bank-inline">${text(row.id)} · ${date(row.gap.from)} – ${date(row.gap.to)} ${button('Restore alert','bank-restore-gap',{id:row.id})}</p>`).join('') : '<p>No dismissed gaps.</p>');
  }

  async function exportBank(app, name, ids, rows, count) {
    if (!count) return app.notice('No lines to export.');
    const by = actor();
    const entry = {id:next('export'),name,kind:'bank',format:'CSV',csvFormat:'Default CSV',count,itemIds:ids,by,byName:user(by)?.name,at:now(),status:'Ready',rows};
    model.data.exports.unshift(entry);
    const saved = model.save();
    try {
      await window.DextFiles.download(entry);
      app.notice(`${count} ${count === 1 ? 'line' : 'lines'} exported.${saved ? '' : ' The export history could not be saved to local storage.'}`);
    } catch (reason) { app.notice(`CSV download failed: ${reason.message}`); }
  }
  function exportTransactions(app,rows) {
    exportBank(app,'Bank transactions',rows.map(row=>row.id),[['Transaction ID','Account','Date','Description','Paid out','Paid in','Currency'],...rows.map(row=>[row.id,name(account(row.accountId)),row.date,row.description,row.paidOut.toFixed(2),row.paidIn.toFixed(2),currency(row)])],rows.length);
  }
  function exportStatements(app,statements) {
    const rows = statements.flatMap(row=>row.lines.map(line=>[row.id,name(account(row.accountId)),line.date,line.description,line.paidOut.toFixed(2),line.paidIn.toFixed(2),currency(row)]));
    exportBank(app,statements.length === 1 ? `Statement ${statements[0].id}` : 'Bank statements',statements.map(row=>row.id),[['Source ID','Account','Date','Description','Paid out','Paid in','Currency'],...rows],rows.length);
  }

  function accountSetup(app) {
    modal(app,'Add a bank account',`<p>Choose how to add this account. Bank accounts supplied by an accounting integration are managed by that integration.</p><div class="dext-bank-choices">${button('Connect to bank','bank-account-method',{id:'Feed',style:'outline'})}${button('Manually','bank-account-method',{id:'Manual',style:'outline'})}</div>`);
  }
  const fixtureBanks = ['Barclays','Lloyds Bank','Monzo','NatWest','Starling Bank'];
  function accountEditor(app,source,row) {
    const id = row?.id || source, d = draft(app,'bank-save-account',id,row ? {name:row.name,bank:row.bank,last4:row.last4,currency:row.currency} : {currency:'GBP'});
    const pick = source === 'Feed' && !row ? selectField('bank',[['','Select a bank'],...fixtureBanks.map(value=>[value,value])],d.bank,'required') : inputField('bank',d.bank,'text','required maxlength="60"');
    const controls = field('Bank',pick) + field('Bank account name',inputField('name',d.name,'text','required maxlength="70"')) + field('Last four digits',inputField('last4',d.last4,'text','required inputmode="numeric" maxlength="4" pattern="[0-9]{4}"')) + field('Currency',selectField('currency',['GBP','EUR','USD'].map(value=>[value,value]),d.currency,row ? 'disabled' : 'required'));
    modal(app,row ? 'Edit bank account' : source === 'Feed' ? 'Connect to bank' : 'Add bank account manually',form('bank-save-account',`${source === 'Feed' && !row ? '<p class="dext-bank-muted">Connect a local example feed. No bank sign-in, credentials or Open Banking authorisation are used.</p>' : ''}<div class="dext-bank-fields">${controls}</div>${actions((row ? cancel : button('Back','bank-add-account')) + confirm(row ? 'Save changes' : source === 'Feed' ? 'Connect sample feed' : 'Add bank account'))}`,id),'bank-field-bank');
  }
  function manageAccount(app,row) {
    if (row.source === 'Integration') return;
    const disconnected = row.feedState === 'disconnected';
    modal(app,'Manage bank account',`<p class="dext-bank-target">${text(name(row))}</p><p>${row.source === 'Feed' ? disconnected ? 'The sample feed is disconnected. Existing transactions remain available.' : 'Sample feed connected. No live data is imported.' : 'Statements can be uploaded and assigned to this manual account.'}</p>${actions(button('Edit bank account','bank-edit-account',{id:row.id}) + (row.source === 'Feed' ? button(disconnected ? 'Reconnect sample feed' : 'Disconnect sample feed','bank-toggle-feed',{id:row.id}) : route('Add documents','intake',{kind:'bank',accountId:row.id})))}`);
  }
  function bulkRequests(app,id) {
    const rows = bank().transactions.filter(row => requestable(row) && (!id || row.accountId === id));
    if (id) return openRequests(app,rows);
    const options = bank().accounts.filter(row=>rows.some(line=>line.accountId===row.id)).map(row=>button(text(name(row)), 'bank-bulk-request',{id:row.id})).join('');
    modal(app,'Bulk request paperwork',`<p>Choose an account to review its unmatched transactions before sending a request.</p><div class="dext-bank-choices">${options}</div>`);
  }

  async function evidenceFile(file) {
    if (!file?.size) throw new Error('Choose a receipt file or use the study receipt.');
    if (file.size > 2 * 1024 * 1024) throw new Error('Choose a receipt smaller than 2 MB for local storage.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = bytes[0]===37 && bytes[1]===80 && bytes[2]===68 && bytes[3]===70 && bytes[4]===45 ? 'application/pdf' : bytes[0]===255 && bytes[1]===216 && bytes[2]===255 ? 'image/jpeg' : bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71 && bytes[4]===13 && bytes[5]===10 && bytes[6]===26 && bytes[7]===10 ? 'image/png' : '';
    if (!mime) throw new Error('Choose a PDF, JPEG or PNG receipt.');
    return { name:file.name, mime, dataUrl:await new Promise((resolve,reject)=>{
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The file could not be read.'));
      reader.readAsDataURL(new Blob([bytes],{type:mime}));
    }) };
  }

  function chosenStatements(app) { const key=subtab(app); return visibleSelection(view(app,key),filtered(app,key)); }
  function chosenTransactions(app) { return visibleSelection(view(app,'transactions'),filtered(app,'transactions')); }
  function switchLane(app,lane) {
    views(app).statementLane = lane;
    app.go('bank',{tab:'statements',lane},{replace:true,focusKey:`bank-statement-lane-${lane}`});
  }
  function click(app,el) {
    if (!model.can(app.route)) return;
    const action = el.dataset.click, id = el.dataset.id;
    if (app.route === 'payments') return clickPayments(app,action,id);
    const row = id ? transaction(id) : null, stmt = id ? statement(id) : null, acct = id ? account(id) : null;
    switch (action) {
      case 'bank-statement-lane': return switchLane(app,id);
      case 'bank-sort': {
        const [key,fieldName] = id.split(':'), v = view(app,key);
        v.sort = `${fieldName}:${v.sort === `${fieldName}:asc` ? 'desc' : 'asc'}`;
        return app.draw(el.dataset.focus);
      }
      case 'bank-clear-selection': {const v=view(app,id); v.selected=[]; v.rangeStart=null; v.handoff=null; return app.draw(`bank-select-all-${id}`);}
      case 'bank-reset-filter': {const v=view(app,id); v.filters={accountId:v.filters.accountId}; v.draft={}; return app.draw(`bank-search-${id}`);}
      case 'bank-advanced': return filterDialog(app,id);
      case 'bank-request': return openRequests(app,row ? [row] : chosenTransactions(app));
      case 'bank-export-request': {
        const rows=id.split(',').map(transaction);
        const d=draft(app,'bank-send-request',id,{});
        return exportBank(app,'Paperwork request',id.split(','),[['Transaction ID','Date','Description','Amount','Recipient','Note'],...rows.map(line=>[line.id,line.date,line.description,amount(line,line.paidOut || line.paidIn),user(d.recipient)?.name || '',d[`note:${line.id}`] || ''])],rows.length);
      }
      case 'bank-request-status': return requesterStatus(app,row);
      case 'bank-mobile': return mobileResponse(app,row);
      case 'bank-attach': return attachDialog(app,row);
      case 'bank-reply-preview': return modal(app,'Paperwork reply',preview(row.request?.reply) + actions(button('Back to attach','bank-attach',{id})));
      case 'bank-transaction': return transactionDialog(app,row);
      case 'bank-attachment-preview': case 'bank-attachment-download': {
        const [line,index] = id.split(','), file = transaction(line)?.attachments[Number(index)];
        if (action === 'bank-attachment-download') return download(file) || app.notice('Original file is not available.');
        return modal(app,'Attached paperwork',preview(file) + actions(button('Back to transaction','bank-transaction',{id:line})));
      }
      case 'bank-cash-code': return cashDialog(app,row);
      case 'bank-export-transactions': {const selected = chosenTransactions(app); return exportTransactions(app,selected.length ? selected : filtered(app,'transactions'));}
      case 'bank-original-statement': if (stmt) return stmt.deletedAt ? sourceDialog(app,stmt) : app.go('bank',{tab:'statements',id}); break;
      case 'bank-source': if (stmt) return sourceDialog(app,stmt); break;
      case 'bank-source-download': if (stmt && !stmt.deletedAt) return download(sourceFile(stmt)) || app.notice('Original file is not available.'); break;
      case 'bank-assign': return assignDialog(app,chosenStatements(app));
      case 'bank-delete-statements': {
        const rows = chosenStatements(app);
        if (!rows.length) return;
        return modal(app,'Delete statements',form('bank-confirm-delete',`<p>Remove ${text(rows.map(row=>row.id).join(', '))} from Statements? Imported lines for these sources will be removed only if they have no attached paperwork, requests, or Costs matches. Existing feed transactions are not removed.</p>${actions(cancel + confirm('Delete','danger'))}`,rows.map(row=>row.id).join(',')));
      }
      case 'bank-import': if (stmt && !stmt.deletedAt) return importDialog(app,stmt); break;
      case 'bank-export-one': if (stmt?.lane === 'processed' && !stmt.deletedAt) return exportStatements(app,[stmt]); break;
      case 'bank-export-statements': {const selected = chosenStatements(app); return exportStatements(app,selected.length ? selected : filtered(app,'processed'));}
      case 'bank-gap': return gapDialog(app,stmt);
      case 'bank-dismiss-gap': stmt.gap.dismissedAt=now(); return redraw(app,'Alert dismissed. No missing lines were added.',`bank-source-${stmt.id}`);
      case 'bank-restore-gap': delete stmt.gap.dismissedAt; return redraw(app,'Gap alert restored.',`bank-gap-${stmt.id}`);
      case 'bank-dismissed-gaps': return dismissals(app);
      case 'bank-add-account': return accountSetup(app);
      case 'bank-account-method': return accountEditor(app,id);
      case 'bank-manage-account': return manageAccount(app,acct);
      case 'bank-edit-account': return accountEditor(app,acct.source,acct);
      case 'bank-toggle-feed': if (acct?.source === 'Feed') {acct.feedState=acct.feedState === 'disconnected' ? 'connected' : 'disconnected'; return redraw(app,`Sample feed ${acct.feedState}. No existing transactions changed.`);} break;
      case 'bank-account-transactions': {
        const v=view(app,'transactions'); v.filters={accountId:id}; v.draft={};
        return app.go('bank',{tab:'transactions'});
      }
      case 'bank-bulk-request': return bulkRequests(app,id);
    }
  }

  function input(app,el) {
    if (!model.can(app.route)) return;
    const form = el.form;
    if (el.dataset.input === 'bank-filter-draft') view(app,el.dataset.key).draft[el.name] = el.value;
    if (el.dataset.input === 'bank-draft') {
      const [,requestId] = form.dataset.id.split(',');
      const id = form.dataset.submit === 'bank-reply' ? requestId : form.dataset.id;
      draft(app,form.dataset.submit,id,{})[el.name] = el.value;
    }
  }
  function change(app,el,event) {
    if (!model.can(app.route) || app.route !== 'bank') return;
    const key = el.dataset.key, v = view(app,key);
    if (el.dataset.change === 'bank-filter') {v.filters[el.name]=el.value; return app.draw(el.dataset.focus);}
    const rows = filtered(app,key), id = el.dataset.id;
    const selected = new Set(v.selected);
    if (el.dataset.change === 'bank-select-all') {
      for (const row of rows) if (el.checked) selected.add(row.id); else selected.delete(row.id);
      v.rangeStart = null;
    } else if (el.dataset.change === 'bank-select') {
      const start = rows.findIndex(row=>row.id===v.rangeStart), end = rows.findIndex(row=>row.id===id);
      const ids = (event.shiftKey || rangeClick === el) && start >= 0 && end >= 0 ? rows.slice(Math.min(start,end),Math.max(start,end)+1).map(row=>row.id) : [id];
      rangeClick = undefined;
      for (const key of ids) if (el.checked) selected.add(key); else selected.delete(key);
      v.rangeStart = id;
    } else return;
    v.selected = [...selected];
    app.draw(el.dataset.focus);
  }
  let rangeClick;
  document.addEventListener('click', event => {
    rangeClick = event.shiftKey && event.target.matches('[data-change="bank-select"]') ? event.target : undefined;
  },true);

  async function submit(app,el,event) {
    const guard = app.route;
    if (!model.can(guard)) return;
    const command = el.dataset.submit, id = el.dataset.id, formData = new FormData(el), values = Object.fromEntries(formData);
    if (guard === 'payments') return submitPayments(app,el,command,id,values);
    const acting = actor(), current = () => actor() === acting && app.route === guard && el.isConnected && model.can(guard);
    try {
      switch (command) {
        case 'bank-search': {view(app,id).filters.query=values.query.trim(); return app.draw(`bank-search-${id}`);}
        case 'bank-set-filters': {
          if (values.from && values.to && values.from>values.to) return error(el,'End date must be on or after the start date.');
          Object.assign(view(app,id).filters,values); app.close(); return app.draw();
        }
        case 'bank-send-request': {
          const rows = id.split(',').map(transaction);
          if (!rows.every(row=>row && requestable(row)) || !members().some(row=>row.id===values.recipient)) return error(el,'Choose an active recipient and eligible transactions.');
          for (const row of rows) row.request = {id:next('paperwork'),recipient:values.recipient,note:(values[`note:${row.id}`] || '').trim(),status:'pending',by:acting,at:now()};
          clearDraft(app,command,id); return redraw(app,`Paperwork requested from ${user(values.recipient).name}. No email was sent.`);
        }
        case 'bank-reply': {
          const [line,requestId] = id.split(','), row = transaction(line), request = row?.request;
          if (request?.id !== requestId || request.status !== 'pending') return error(el,'This request has already been answered.');
          const outcome = event.submitter?.value;
          if (outcome !== 'answered' && outcome !== 'unavailable') return;
          const reply = outcome === 'answered' ? values.evidence.size ? await evidenceFile(values.evidence) : values.sample && sampleEvidence(row) || await evidenceFile(values.evidence) : null;
          if (!current() || row.request !== request || request.status !== 'pending') return;
          row.request={...request,status:outcome,reply,response:values.response.trim(),respondedAt:now(),respondedBy:request.recipient};
          if (!model.save()) {row.request=request; return error(el,'Could not save the reply. Local storage is full or unavailable; keep the original file.');}
          clearDraft(app,command,requestId); app.draw(`bank-request-status-${row.id}`); requesterStatus(app,row); return app.notice(outcome === 'answered' ? 'Paperwork reply received. Review it before attaching.' : 'Recipient marked paperwork unavailable.');
        }
        case 'bank-save-attach': {
          const row = transaction(id), request = row?.request;
          if (!row) return error(el,'This bank transaction is no longer available.');
          let file;
          if (values.source === 'reply' && request?.status === 'answered' && request.reply && !row.attachments.some(file=>file.requestId===request.id)) file={name:request.reply.name,requestId:request.id,transactionId:row.id};
          else if (values.source === 'existing') {
            const item=evidenceItem(row);
            if (item && !row.attachments.some(file=>file.source===item.id)) file={name:item.filename,source:item.id};
          } else if (values.source === 'upload') file=await evidenceFile(values.evidence);
          if (!current()) return;
          if (!file) return error(el,'This evidence is no longer available to attach.');
          if (row.attachments.some(other=>file.source && other.source===file.source || file.requestId && other.requestId===file.requestId || file.dataUrl && other.dataUrl===file.dataUrl)) return error(el,'This paperwork is already attached to the transaction.');
          row.attachments.push(file);
          if (!model.save()) {row.attachments.pop(); return error(el,'Could not save the attachment. Local storage is full or unavailable; keep the original file.');}
          app.close(); app.draw(`bank-attachments-${row.id}`); return app.notice('Paperwork attached to this bank line. No Costs item or Xero transaction was created.');
        }
        case 'bank-create-cost': {
          const row = transaction(id);
          if (!row || !codeable(row)) return error(el,'This transaction already has a match or paperwork.');
          const party=values.party.trim(), reference=values.reference.trim();
          if (!party || !categories().includes(values.category)) return error(el,'Enter a supplier and choose a category.');
          const description=`Cash coded from ${row.id}: ${row.description}`;
          const result=model.add({kind:'cost',method:'Cash code',filename:`${row.id}-cash-code.txt`,paper:[description,date(row.date),amount(row,row.paidOut)]});
          if (!result.ok) return error(el,result.message);
          const item=result.item;
          model.perform('process',item.id,{manual:true});
          model.update(item.id,{party,reference,date:row.date,total:row.paidOut,currency:currency(row),category:values.category,description,type:'Other'},description);
          model.perform('match',item.id,{transactionId:row.id,autofill:true});
          row.cashCodedItemId=item.id;
          clearDraft(app,command,id); model.save(); app.go('detail',{id:item.id}); return app.notice('One linked Costs item created. Nothing was published.');
        }
        case 'bank-save-assign': {
          const rows=id.split(',').map(statement), target=account(values.accountId);
          if (!target || !rows.every(row=>row && !row.deletedAt)) return error(el,'Choose an active statement and bank account.');
          if (rows.some(row=>row.lane==='processed' && row.accountId && currency(row)!==target.currency)) return error(el,'Processed statements must stay in their original currency.');
          if (rows.some(row=>row.accountId!==target.id && row.lines.some(line=>line.transactionId && transaction(line.transactionId)?.statementId!==row.id))) return error(el,'A statement joined to existing feed transactions cannot be reassigned.');
          for (const row of rows) {
            row.accountId=target.id;
            for (const line of row.lines) if (line.transactionId) transaction(line.transactionId).accountId=target.id;
          }
          const v=view(app,subtab(app)); if (v.filters.accountId) v.filters.accountId=target.id;
          clearDraft(app,command,id); return redraw(app,`${rows.length} ${rows.length === 1 ? 'statement assigned' : 'statements assigned'} to ${target.name}.`);
        }
        case 'bank-confirm-delete': {
          const rows=id.split(',').map(statement);
          if (!rows.every(row=>row && !row.deletedAt)) return;
          const idsRemoved=new Set(rows.map(row=>row.id));
          const related=bank().transactions.filter(row=>idsRemoved.has(row.statementId));
          if (related.some(row=>row.matchedItemId || row.attachments.length || row.request)) return error(el,'An imported line is already in use. Its statement cannot be deleted.');
          bank().transactions=bank().transactions.filter(row=>!idsRemoved.has(row.statementId));
          rows.forEach(row=>{row.deletedAt=now();});
          const v=view(app,subtab(app)); v.selected=v.selected.filter(key=>!idsRemoved.has(key));
          return redraw(app,'Statements removed. Feed transactions are unchanged.');
        }
        case 'bank-save-import': {
          const row=statement(id), target=account(values.accountId);
          if (!row || row.deletedAt || row.rejection || row.lane!=='collected' || !target) return error(el,'Choose a Collected statement and bank account.');
          let {lines,from,to,openingBalance,closingBalance}=row;
          if (!row.sample || !lines.length) {
            from=values.from; to=values.to;
            openingBalance=Number(values.openingBalance); closingBalance=Number(values.closingBalance);
            if (!from || !to || from>to || !values.openingBalance || !values.closingBalance || ![openingBalance,closingBalance].every(value=>Number.isSafeInteger(minor(value)))) return error(el,'Check statement dates and opening and closing balances.');
            if (values.csvFile.size && values.rows.trim()) return error(el,'Choose a CSV file or paste the rows, not both.');
            if (values.csvFile.size>256*1024) return error(el,'Choose a CSV file smaller than 256 KB for local import.');
            lines=verifiedLines(values.csvFile.size ? await values.csvFile.text() : values.rows,from,to);
          }
          if (!current() || row.lane !== 'collected') return;
          if (row.sample && target.currency!=='GBP') return error(el,'This study statement is in GBP. Choose a GBP account.');
          if (minor(openingBalance)+lines.reduce((sum,line)=>sum+minor(line.paidIn)-minor(line.paidOut),0)!==minor(closingBalance)) return error(el,'The statement movements do not reconcile to the closing balance. Check the imported lines.');
          const same=bank().statements.find(other=>!other.deletedAt && other!==row && other.lane==='processed' && other.accountId===target.id && other.from===from && other.to===to && minor(other.openingBalance)===minor(openingBalance) && minor(other.closingBalance)===minor(closingBalance) && other.lines.length===lines.length && other.lines.every((line,i)=>line.date===lines[i].date && line.description===lines[i].description && minor(line.paidOut)===minor(lines[i].paidOut) && minor(line.paidIn)===minor(lines[i].paidIn)));
          if (same) {
            row.duplicateOf=same.id; model.save();
            return modal(app,'Duplicate statement',`<p>No lines imported. This statement matches the existing Source ID ${text(same.id)}.</p>${actions(cancel + route(`Open Source ID ${text(same.id)}`,'bank',{tab:'statements',id:same.id},{style:'button primary'}))}`);
          }
          const lineKey = ({date,description,paidOut,paidIn}) => JSON.stringify([date,description,minor(paidOut),minor(paidIn)]);
          const existing = new Set();
          for (const entry of bank().transactions) if (entry.accountId===target.id) existing.add(lineKey(entry));
          const overlap = lines.some(line=>existing.has(lineKey(line)));
          if (overlap) return error(el,'At least one line already exists on this account. Check the account or use a statement for a non-overlapping period. No lines imported.');
          const records=bank(), statementIndex=records.statements.indexOf(row);
          const sequence=model.data.sequence, transactionCount=records.transactions.length;
          const processedLines=lines.map(({date,description,paidOut,paidIn})=>{
            const transactionId=next('txn');
            records.transactions.push({id:transactionId,accountId:target.id,statementId:row.id,date,description,paidOut,paidIn,request:null,attachments:[],matchedItemId:null});
            return {date,description,paidOut,paidIn,transactionId};
          });
          const processed={...row,lines:processedLines,from,to,openingBalance,closingBalance,accountId:target.id,lane:'processed',processedAt:now()};
          delete processed.duplicateOf;
          records.statements[statementIndex]=processed;
          if (!model.save()) {
            records.statements[statementIndex]=row;
            records.transactions.length=transactionCount;
            model.data.sequence=sequence;
            return error(el,'Could not save these statement lines. Local storage is full or unavailable; keep your original and CSV.');
          }
          delete views(app)[`collected:${id}`];
          const regular = views(app).collected;
          if (regular) regular.selected=regular.selected.filter(key=>key!==id);
          clearDraft(app,command,id);
          app.go('bank',{tab:'statements',id,lane:'processed'},{replace:true,focusKey:`bank-source-${id}`});
          return app.notice(`${lines.length} ${lines.length===1 ? 'line' : 'lines'} imported. Nothing was published.`);
        }
        case 'bank-save-account': {
          const row=account(id), source=row?.source || id, title=values.name.trim(), provider=values.bank.trim();
          if (!['Manual','Feed'].includes(source) || !title || !provider || !/^\d{4}$/.test(values.last4) || source==='Feed' && !row && !fixtureBanks.includes(provider)) return error(el,'Complete bank name, account name and four account digits.');
          if (bank().accounts.some(other=>other!==row && other.bank.toLowerCase()===provider.toLowerCase() && other.last4===values.last4)) return error(el,'An account with this bank and last four digits already exists.');
          if (row) Object.assign(row,{name:title,bank:provider,last4:values.last4});
          else {
            if (!['GBP','EUR','USD'].includes(values.currency)) return error(el,'Choose a supported currency.');
            const created={id:next('bank-account'),name:title,bank:provider,last4:values.last4,currency:values.currency,source};
            if (source==='Feed') {
              created.feedState='connected';
              bank().transactions.push({id:next('txn'),accountId:created.id,date:'2026-06-10',description:'STUDY FEED · WORKSHOP SUBSCRIPTION',paidOut:24,paidIn:0,request:null,attachments:[],matchedItemId:null});
            }
            bank().accounts.push(created);
          }
          clearDraft(app,command,id); return redraw(app,row ? 'Bank account updated.' : source==='Feed' ? 'Example feed connected with one labelled test transaction.' : 'Bank account added.');
        }
      }
    } catch (reason) { if (current()) error(el,reason.message); }
  }

  const paymentEnabled = () => model.data.settings.paymentsEnabled === true;
  const payments = () => model.data.operations.payments ??= { ownerId:null, grants:{}, requests:{}, runs:[], events:[] };
  const paymentRole = () => payments().ownerId === actor() ? 'owner' : payments().grants[actor()]?.role;
  const paymentManager = () => paymentEnabled() && ['owner','admin'].includes(paymentRole());
  const permitted = capability => paymentEnabled() && (paymentManager() || payments().grants[actor()]?.permissions.includes(capability));
  const invoices = () => model.items('cost').filter(item=>item.type==='Invoice' && item.published && item.total>0 && item.currency==='GBP' && !item.paid);
  const logPayment = description => payments().events.unshift({at:now(),by:actor(),description});
  const canDemoLicence = () => user(actor()).role === 'business-admin';
  const paymentSections = [
    ['invoices','Supplier invoices','Review published invoices before building a payment run.','M2 3h10l4 4v10H2zM5 10h8m-8 3h8'],
    ['runs','Plan ahead and stay in control','Group invoices and check who can approve them.','M2 5h14v12H2zM5 2v5m8-5v5M5 11h3m2 0h3m-8 3h3'],
    ['wallet','Wallet permissions','Only the Payment Owner can withdraw funds.','M2 5h14v12H2zM2 5l10-3m-2 7h6v4h-6z'],
    ['history','Payment history','Trace permissions and draft-run actions.','M9 4v6l4 2M2 9a7 7 0 1 1 2 5M2 5v4h4'],
    ['payroll','Payroll','UK payroll payments require a configured service and the right permission.','M2 3h14v14H2zM5 7h8m-8 3h8m-8 3h4'],
    ['permissions','Access and approval','Payments roles are separate from the roles in your business.','M9 2l6 3v5c0 4-6 7-6 7s-6-3-6-7V5zM6 9l2 2 4-4'],
  ];
  function discoverPayments() {
    const enabled = paymentEnabled();
    const action = !enabled ? button('Buy Payments','payments-licence',{style:'primary'}) : !payments().ownerId ? button('Start Payments setup','payments-setup',{style:'primary'}) : !paymentRole() ? button('Request permissions','payments-request',{style:'primary',disabled:payments().requests[actor()]?.status==='pending'}) : route('Supplier invoices','payments',{tab:'invoices'},{style:'button primary'});
    return `<div class="dext-payments-hero"><h1>Effortless payments. All in one place</h1><p>Review supplier invoices, manage approvals, and prepare payment runs.</p><div class="dext-bank-inline">${action}${button('Payments roles','payments-roles',{style:'subtle'})}</div><small>${enabled ? 'Sample licence enabled. No live payment service is connected.' : 'Payments is a separate add-on and is not included in this business plan.'}</small></div><div class="dext-payments-grid">${paymentSections.map(([tab,label,copy,path])=>`<article><div class="dext-payments-illustration"><svg viewBox="0 0 18 19" aria-hidden="true"><path d="${path}"/></svg></div><h2>${label}</h2><p>${copy}</p>${route(tab==='permissions' ? 'View roles and access' : 'View section','payments',{tab},{style:'button dext-bank-link',focus:`payments-discover-${tab}`})}</article>`).join('')}</div>`;
  }
  function paymentGate(label) {
    if (!paymentEnabled()) return `<div class="dext-payments-gate"><h1>${label}</h1><h2>Payments add-on required</h2><p>Your business role lets you see Payments, but this plan does not include it.</p>${button('Buy Payments','payments-licence',{style:'primary'})} ${route('Discover Payments','payments',{tab:'discover'})}</div>`;
    if (!payments().ownerId) return `<div class="dext-payments-gate"><h1>${label}</h1><h2>Set up Payments first</h2><p>The admin who starts setup becomes the Payment Owner.</p>${button('Start Payments setup','payments-setup',{style:'primary'})}</div>`;
    if (!paymentRole()) {
      const state=payments().requests[actor()]?.status;
      return `<div class="dext-payments-gate"><h1>${label}</h1><h2>Request Payments access</h2><p>A business role does not grant Payments permissions. ${state==='pending' ? 'Your request is waiting for a Payment Owner or Payment Admin.' : state==='rejected' ? 'Your previous request was declined. You can request access again.' : 'A Payment Owner or Payment Admin can review your request.'}</p>${button(state==='pending'?'Request pending':'Request permissions','payments-request',{style:'primary',disabled:state==='pending'})}</div>`;
    }
    return '';
  }
  function renderPayments(app) {
    const tab=paymentTab(app), label=paymentTabs.find(([key])=>key===tab)[1];
    if (tab==='discover') return discoverPayments();
    const gated=paymentGate(label);
    if (gated) return gated;
    const p=payments(), role=paymentRole();
    const title=`<div class="heading"><h1>${label}</h1>${badge(roleNames[role],'ready')}</div>`;
    if (tab==='permissions') {
      const entries=members().filter(member=>p.ownerId===member.id || p.grants[member.id]);
      const requests=Object.entries(p.requests).filter(([,request])=>request.status==='pending');
      const permissionRows=entries.map(member=>{
        const grant=p.grants[member.id], current=p.ownerId===member.id ? 'owner' : grant.role;
        return `<tr><td>${text(member.name)}</td><td>${roleNames[current]}</td><td>${current==='standard' ? (capabilities.filter(([key])=>grant.permissions.includes(key)).map(([,label])=>label).join(', ') || 'View and approve runs') : 'Manage Payments access'}</td><td>${paymentManager() && current!=='owner' ? button('Manage','payments-grant',{id:member.id}) : '—'}</td></tr>`;
      }).join('');
      const pending=requests.map(([id,request])=>`<tr><td>${text(user(id)?.name || id)}</td><td>${text(request.note || '—')}</td><td>${date(request.at)}</td><td>${button('Review','payments-review-request',{id})}</td></tr>`).join('');
      return title + `<div class="toolbar">${paymentManager()?button('Add user','payments-grant',{style:'outline'}):''}${button('Payments roles','payments-roles')}${canDemoLicence()?button('Disable sample licence','payments-disable'):''}</div><h2>Permissions</h2>${table('payment permissions',['User','Payments role','Access','Action'].map(th),permissionRows,'No users have Payments access.')} ${paymentManager()?`<h2 class="dext-bank-subheading">Pending permission requests</h2>${table('payment requests',['User','Note','Requested','Action'].map(th),pending,'No pending requests.')}`:''}<p class="dext-bank-muted">Mobile authorisation and authentication devices apply to live Payments only. No identity or bank details are collected here.</p>`;
    }
    if (tab==='wallet') return title + `<div class="dext-payments-gate"><h2>Company wallet</h2><p>No wallet is connected in the study. There are no funds to add or withdraw.</p><p>${role==='owner' ? 'Payment Owners have exclusive withdrawal permission in live Payments.' : 'Only the Payment Owner can withdraw funds.'}</p></div>`;
    if (tab==='payroll') return title + `<div class="dext-payments-gate"><h2>Payroll payments</h2><p>${permitted('payroll') ? 'This role can manage payroll in the UK. A live workspace and payroll setup are required.' : 'Your Payments role does not have Manage payroll permission.'} No employee data is collected.</p></div>`;
    if (tab==='invoices') {
      const body=invoices().map(item=>`<tr><td>${route(text(item.party),'detail',{id:item.id},{style:'button dext-bank-link',focus:`payment-invoice-${item.id}`})}</td><td>${text(item.reference)}</td><td>${date(item.due || item.date)}</td><td class="dext-bank-money">GBP ${decimal(item.total)}</td><td>${p.runs.some(run=>run.invoices.some(invoice=>invoice.id===item.id)) ? badge('In payment run','ready') : badge('To pay')}</td></tr>`).join('');
      return title + `<div class="toolbar">${button('Create payment run','payments-create-run',{disabled:!permitted('runs') || !availableInvoices().length})}</div>${table('supplier invoices',['Supplier','Reference','Due date','Amount','Status'].map(th),body,'No published supplier invoices to pay.')}<p class="dext-bank-muted">Draft runs do not mark these invoices as paid.</p>`;
    }
    if (tab==='runs') {
      const body=p.runs.map(run=>`<tr><td>${button(text(run.name),'payments-open-run',{id:run.id,style:'dext-bank-link'})}</td><td>${date(run.date)}</td><td>${run.invoices.length}</td><td class="dext-bank-money">GBP ${decimal(run.total)}</td><td>${badge(run.approvedBy ? 'Approved locally' : 'Draft',run.approvedBy ? 'ready' : '')}</td></tr>`).join('');
      return title + `<div class="toolbar">${button('Create payment run','payments-create-run',{disabled:!permitted('runs') || !availableInvoices().length})}</div>${table('payment runs',['Name','Scheduled date','Invoices','Total','Status'].map(th),body,'No payment runs.')}<p class="dext-bank-muted">This study stops before authentication or payment processing.</p>`;
    }
    const events=p.events.map(entry=>`<tr><td>${date(entry.at)}</td><td>${text(user(entry.by)?.name)}</td><td>${text(entry.description)}</td></tr>`).join('');
    return title + table('payment history',['Date','User','Activity'].map(th),events,'No Payments activity.');
  }
  function paymentRoles(app) {
    modal(app,'Dext Payments roles',`<dl class="dext-bank-facts"><dt>Payment Owner</dt><dd>Starts setup; can approve runs, manage access and is the only role that can withdraw funds.</dd><dt>Payment Admin</dt><dd>Can approve runs, prepare and process payments, and manage permissions except for the owner.</dd><dt>Standard User (Payments)</dt><dd>Can view invoices and payment runs, and approve runs. Manage payees, Create payment runs, Process payments and Manage payroll are separate permissions.</dd><dt>Business roles</dt><dd>Business Admin and User Admin can see Payments. Standard business users cannot open Payments. A business role does not grant Payments access.</dd></dl>`);
  }
  const availableInvoices = () => invoices().filter(item=>!payments().runs.some(run=>run.invoices.some(invoice=>invoice.id===item.id)));
  function grantDialog(app,id,review = false) {
    const p=payments(), existing=p.grants[id];
    const eligible=members().filter(member=>member.role!=='standard' && member.id!==p.ownerId && (id ? member.id===id : !p.grants[member.id]));
    if (!eligible.length) return app.notice('There are no eligible admins to add.');
    const recipient=field('User',selectField('recipient',eligible.map(member=>[member.id,member.name]),id,'required'));
    const role=field('Payments role',selectField('role',[['standard',roleNames.standard],['admin',roleNames.admin]],existing?.role || 'standard','required'));
    const checks=capabilities.map(([key,label])=>`<label class="dext-bank-check"><input type="checkbox" name="${key}"${existing?.permissions.includes(key)?' checked':''}> ${label}</label>`).join('');
    modal(app,review ? 'Review permission request' : existing ? 'Edit Payments permissions' : 'Give a user access to Payments',form('payments-save-grant',`${review?`<p>${text(p.requests[id].note || 'No note supplied.')}</p>`:''}<div class="dext-bank-fields">${recipient}${role}</div><fieldset class="dext-bank-fields"><legend>Optional permissions for Standard User (Payments)</legend>${checks}</fieldset><p class="dext-bank-muted">This changes sample permissions only. Live permission changes require mobile confirmation.</p>${actions(cancel + (review?button('Decline request','payments-decline',{id,style:'danger'}):existing?button('Remove access','payments-remove-review',{id,style:'danger'}):'') + confirm(review ? 'Grant permissions' : 'Save permissions'))}`,id),'bank-field-recipient');
  }
  function clickPayments(app,action,id) {
    switch (action) {
      case 'payments-roles': return paymentRoles(app);
      case 'payments-licence': return modal(app,'Buy Payments',`<p>Payments is a separate add-on. This study cannot buy or bill for a licence.${canDemoLicence() ? ' To explore access controls, enable the study licence only.' : ' A Business Admin can enable the study licence.'}</p>${actions(cancel + (canDemoLicence() ? button('Enable sample licence','payments-enable',{style:'primary'}) : ''))}`);
      case 'payments-enable': if (canDemoLicence()) {model.data.settings.paymentsEnabled=true; return redraw(app,'Sample Payments licence enabled. No purchase was made.');} return;
      case 'payments-disable': if (canDemoLicence() && paymentEnabled()) return modal(app,'Disable sample licence',`<p>Lock the Payments workspace. Sample roles, requests and runs are retained.</p>${actions(cancel+button('Disable sample licence','payments-confirm-disable',{style:'danger'}))}`); return;
      case 'payments-confirm-disable': if (canDemoLicence() && paymentEnabled()) {model.data.settings.paymentsEnabled=false; return redraw(app,'Sample Payments licence disabled.');} return;
    }
    if (!paymentEnabled()) return;
    const p=payments();
    switch (action) {
      case 'payments-setup': if (!p.ownerId) return modal(app,'Start Payments setup',`<p>${text(user(actor()).name)} will become the Payment Owner in this study. There is no real KYC, identity verification, wallet or transfer.</p>${actions(cancel + button('Start sample setup','payments-confirm-setup',{style:'primary'}))}`); return;
      case 'payments-confirm-setup': if (!p.ownerId) {p.ownerId=actor(); logPayment('Started sample setup and became Payment Owner.'); return redraw(app,'Payment Owner assigned in this study.');} return;
      case 'payments-request': if (!paymentRole() && p.ownerId && p.requests[actor()]?.status!=='pending') return modal(app,'Request Payments permissions',form('payments-send-request',`<p>Ask the Payment Owner or Payment Admin for access. No email is sent from this study.</p><div class="dext-bank-fields">${field('Note',inputField('note',draft(app,'payments-send-request','',{}).note,'text','maxlength="400"'))}</div>${actions(cancel + confirm('Request permissions'))}`),'bank-field-note'); return;
      case 'payments-grant': if (paymentManager()) return grantDialog(app,id || ''); return;
      case 'payments-review-request': if (paymentManager() && p.requests[id]?.status==='pending') return grantDialog(app,id,true); return;
      case 'payments-decline': if (paymentManager() && p.requests[id]?.status==='pending') {p.requests[id].status='rejected'; logPayment(`Declined Payments permissions for ${user(id).name}.`); return redraw(app,'Permission request declined.');} return;
      case 'payments-remove-review': if (paymentManager() && id!==p.ownerId && p.grants[id]) return modal(app,'Remove Payments access',`<p>${text(user(id).name)} will lose access to protected Payments pages. Their business role does not change.</p>${actions(cancel+button('Remove access','payments-remove',{id,style:'danger'}))}`); return;
      case 'payments-remove': if (paymentManager() && id!==p.ownerId && p.grants[id]) {delete p.grants[id]; logPayment(`Removed Payments access for ${user(id).name}.`); return redraw(app,'Payments access removed.');} return;
      case 'payments-create-run': {
        if (!permitted('runs')) return;
        const d=draft(app,'payments-save-run','',{});
        return modal(app,'Create payment run',form('payments-save-run',`<p>Choose invoices for a draft run. This does not schedule a real transfer.</p><div class="dext-bank-fields">${field('Run name',inputField('name',d.name,'text','required maxlength="80"'))}${field('Payment date',inputField('date',d.date,'date','required'))}</div><fieldset class="dext-bank-fields"><legend>Invoices</legend>${availableInvoices().map(item=>`<label class="dext-bank-check"><input type="checkbox" name="invoice:${text(item.id)}"> ${text(item.party)} · ${text(item.reference)} · GBP ${decimal(item.total)}</label>`).join('')}</fieldset>${actions(cancel+confirm('Save draft'))}`),'bank-field-name');
      }
      case 'payments-open-run': {
        if (!paymentRole()) return;
        const run=p.runs.find(value=>value.id===id);
        if (!run) return;
        return modal(app,'Payment run',`<p class="dext-bank-target">${text(run.name)} · ${date(run.date)}</p><ul class="dext-bank-attachments">${run.invoices.map(item=>`<li>${text(item.party)} · ${text(item.reference)} · GBP ${decimal(item.total)}</li>`).join('')}</ul><p>Total GBP ${decimal(run.total)}${run.approvedBy ? ` · Approved locally by ${text(user(run.approvedBy)?.name)}` : ''}</p><p class="dext-bank-muted">Processing requires a live Payments account and mobile authentication. This run will not transfer money.</p>${run.approvedBy?'':actions(button('Approve draft locally','payments-approve-run',{id,style:'primary'}))}`);
      }
      case 'payments-approve-run': {
        const run=p.runs.find(value=>value.id===id);
        if (!paymentRole() || !run || run.approvedBy) return;
        run.approvedBy=actor(); logPayment(`Approved draft run ${run.name} locally.`); return redraw(app,'Draft approved locally. No transfer was made.');
      }
    }
  }
  function submitPayments(app,el,command,id,values) {
    if (!paymentEnabled()) return;
    const p=payments();
    if (command==='payments-send-request' && !paymentRole() && p.ownerId && p.requests[actor()]?.status!=='pending') {
      p.requests[actor()]={status:'pending',note:values.note.trim(),at:now()}; logPayment('Requested Payments access.'); clearDraft(app,command,id); return redraw(app,'Permission request saved. No email was sent.');
    }
    if (command==='payments-save-grant' && paymentManager()) {
      const recipient=members().find(member=>member.id===values.recipient && member.role!=='standard' && member.id!==p.ownerId);
      if (!recipient || id && recipient.id!==id || !['admin','standard'].includes(values.role)) return error(el,'Choose an eligible business admin and a Payments role.');
      p.grants[recipient.id]={role:values.role,permissions:values.role==='standard' ? capabilities.filter(([key])=>values[key]==='on').map(([key])=>key) : []};
      if (p.requests[recipient.id]?.status==='pending') p.requests[recipient.id].status='granted';
      logPayment(`Granted ${roleNames[values.role]} to ${recipient.name}.`); return redraw(app,'Sample Payments permissions saved.');
    }
    if (command==='payments-save-run' && permitted('runs')) {
      const name=values.name.trim(), chosen=availableInvoices().filter(item=>values[`invoice:${item.id}`]);
      if (!name || !values.date || !chosen.length) return error(el,'Name the run, choose a date and select at least one available invoice.');
      const rows=chosen.map(({id,party,reference,total})=>({id,party,reference,total}));
      p.runs.unshift({id:next('payment-run'),name,date:values.date,invoices:rows,total:rows.reduce((sum,item)=>sum+minor(item.total),0)/100,by:actor()});
      logPayment(`Created draft run ${name}.`); clearDraft(app,command,id); model.save();
      app.go('payments',{tab:'runs'},{replace:true}); return app.notice('Draft run saved. No payment was scheduled.');
    }
  }
  window.DextBank = Object.freeze({render,sections,click,input,change,submit});
})();
