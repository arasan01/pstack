(() => {
  'use strict';

  const { escape: e, href, date, money, today } = CB;
  const monthStart = `${today.slice(0, 7)}-01`;
  const reportList = [
    ['profit-loss', 'Income Statement (Profit and Loss)', 'Financial statements', 'Review income, expenses and net profit over a period.'],
    ['balance-sheet', 'Balance Sheet', 'Financial statements', 'See assets, liabilities and equity as of a date.'],
    ['aged-receivables', 'Accounts Receivable Aging Summary', 'Receivables and payables', 'See what customers owed as of a date.'],
    ['aged-payables', 'Accounts Payable Aging Summary', 'Receivables and payables', 'See outstanding supplier bills by age.'],
    ['transactions', 'Account Transactions', 'Balances and transactions', 'Review account postings and follow them to the original records.'],
    ['bank-reconciliation', 'Bank Reconciliation Summary', 'Balances and transactions', 'Compare book and statement balances and identify outstanding items.'],
    ['sales-tax', 'Sales Tax Report', 'Tax', 'Review sales and the sales tax recorded on approved invoices.'],
  ];
  const reports = new Map(reportList.map(([id, title, category, description]) => [id, { title, category, description }]));
  const accountTypes = { bank: 'Bank', asset: 'Current Asset', liability: 'Current Liability', equity: 'Equity', income: 'Revenue', expense: 'Expense' };
  const accountsByCode = data => [...data.accounts].sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
  const incoming = account => ['asset', 'bank', 'expense'].includes(account.type);
  const natural = (account, signed) => signed && (incoming(account) ? signed : -signed);
  const sum = (rows, get) => rows.reduce((total, row) => total + get(row), 0);
  const accountLabel = account => account ? `${account.code} · ${account.name}` : 'Unknown account';
  const contactName = (data, id) => data.contacts.find(contact => contact.id === id)?.name ?? 'Unknown contact';
  const iso = value => value && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const previousDay = value => new Date(Date.parse(value) - 86400000).toISOString().slice(0, 10);
  const shiftDate = (value, months) => {
    const [year, month, day] = value.split('-').map(Number);
    const maxDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1 + months, Math.min(day, maxDay))).toISOString().slice(0, 10);
  };
  const priorMonthEnd = value => previousDay(`${value.slice(0, 7)}-01`);
  function fiscalStart(data, end) {
    const closing = data.preferences.accounting.financialYearEnd || '12-31';
    const year = Number(end.slice(0, 4));
    const [month, day] = closing.split('-').map(Number);
    const closingYear = end.slice(5) > closing ? year : year - 1;
    return new Date(Date.UTC(closingYear, month - 1, day + 1)).toISOString().slice(0, 10);
  }
  const totalNet = line => Math.round(line.qty * line.unit);
  const isTrading = doc => doc.kind === 'invoice' || doc.kind === 'bill';
  const booked = doc => ['paid', 'awaitingPayment'].includes(doc.status) || (doc.status === 'void' && doc.voidedDate);
  const isPosted = (doc, end) => booked(doc) && doc.date <= end && !(doc.voidedDate && doc.voidedDate <= end);
  const keyFor = (doc, income, expense) => doc.kind === 'invoice' ? income : expense;
  const creditBooked = doc => doc.kind === 'credit' && (doc.status === 'approved' || booked(doc));
  const source = (name, params) => ({ name, params });
  const docSource = doc => source('document', { kind: doc.kind, id: doc.id });
  const bankSource = tx => source('bank-transaction', { id: tx.id });
  const creditApproved = (doc, at) => creditBooked(doc) && doc.date <= at && !(doc.voidedDate && doc.voidedDate <= at);
  const unallocated = (doc, at) => Math.max(0, CB.docTotal(doc) - sum(doc.allocations || [], allocation => allocation.date <= at && (!allocation.reversedDate || allocation.reversedDate > at) ? allocation.cents : 0));

  // One debit-positive projection. Reports choose the window and the display sign; nothing posts here.
  function postings(data, at, basis = 'accrual') {
    const entries = [];
    const docs = new Map(data.docs.filter(doc => isTrading(doc) && booked(doc)).map(doc => [doc.id, doc]));
    const append = (account, signed, metadata) => {
      if (account && signed) entries.push({ account, signed, ...metadata });
    };
    function lines(doc, amount, sign, metadata, paidBefore = 0) {
      const gross = CB.docTotal(doc);
      if (!gross) return;
      let consumed = 0;
      let allocated = 0;
      for (const item of doc.items) {
        const net = totalNet(item);
        const sales = doc.kind === 'invoice' || doc.side === 'sales';
        const grossLine = CB.lineTotal(item);
        const splits = sales ? [[item.accountId, net], ['sales-tax', grossLine - net]] : [[item.accountId, grossLine]];
        for (const [account, cents] of splits) {
          consumed += cents;
          const throughItem = Math.round(consumed * (paidBefore + amount) / gross) - Math.round(consumed * paidBefore / gross);
          const portion = throughItem - allocated;
          allocated = throughItem;
          append(account, sign * portion, metadata);
        }
      }
    }
    for (const bank of data.bankAccounts) {
      const when = bank.openingDate || '2026-10-31';
      if (when > at) continue;
      const metadata = { date: when, source: 'Opening balance', description: bank.name, reference: 'Opening balance', target: source('bank', { id: bank.id, tab: 'transactions' }) };
      append(bank.id, bank.opening, metadata);
      append('equity', -bank.opening, metadata);
    }
    if (basis === 'accrual') {
      for (const doc of data.docs) {
        const credit = creditBooked(doc);
        if ((!credit && !docs.has(doc.id)) || doc.date > at) continue;
        const sales = doc.kind === 'invoice' || doc.side === 'sales';
        const gross = CB.docTotal(doc);
        const name = `${sales ? 'Receivable' : 'Payable'} ${credit ? 'Credit Note' : 'Invoice'}`;
        const reference = [doc.number, doc.reference].filter(Boolean).join(' · ');
        const metadata = { date: doc.date, source: name, description: contactName(data, doc.contactId), reference, target: docSource(doc) };
        const sign = sales === credit ? 1 : -1;
        const control = sales ? 'receivables' : 'payables';
        lines(doc, gross, sign, metadata);
        append(control, -sign * gross, metadata);
        if (doc.voidedDate && doc.voidedDate <= at) {
          const reversal = { ...metadata, date: doc.voidedDate, source: `Void ${name}` };
          lines(doc, gross, -sign, reversal);
          append(control, sign * gross, reversal);
        }
      }
    }
    const paidTotals = new Map();
    const bankTransactions = basis === 'cash' ? [...data.transactions].sort((a, b) => a.date.localeCompare(b.date)) : data.transactions;
    for (const tx of bankTransactions) {
      if (tx.date > at) continue;
      const doc = docs.get(tx.docId);
      const metadata = { date: tx.date, source: tx.transferId ? 'Bank Transfer' : tx.docId ? (tx.cents < 0 ? 'Bill Payment' : 'Invoice Payment') : (tx.cents < 0 ? 'Spend Money' : 'Receive Money'), description: tx.payee || tx.memo || 'Bank transaction', reference: tx.reference || doc?.number || 'View transaction', target: bankSource(tx) };
      append(tx.bankId, tx.cents, metadata);
      if (doc && basis === 'cash') {
        const paid = paidTotals.get(doc.id) || 0;
        const cents = keyFor(doc, tx.cents, -tx.cents);
        lines(doc, cents, keyFor(doc, -1, 1), metadata, paid);
        paidTotals.set(doc.id, paid + cents);
      } else if (doc) {
        append(keyFor(doc, 'receivables', 'payables'), -tx.cents, metadata);
      } else if (!tx.transferId) {
        append(tx.accountId, -tx.cents, metadata);
      }
    }
    for (const journal of data.journals) {
      if ((!['posted', 'void'].includes(journal.status) || (journal.status === 'void' && !journal.voidedDate)) || (basis === 'cash' && !journal.showOnCash)) continue;
      const reference = journal.number || journal.narration;
      const target = source('journal', { id: journal.id });
      for (const line of journal.lines) {
        const amount = line.debit - line.credit;
        const metadata = { date: journal.date, source: 'Manual Journal', description: line.description || journal.narration, reference, target };
        if (journal.date <= at) append(line.accountId, amount, metadata);
        const reverseAt = journal.voidedDate && (!journal.reverseDate || journal.voidedDate <= journal.reverseDate) ? journal.voidedDate : journal.reverseDate;
        if (reverseAt && reverseAt <= at) append(line.accountId, -amount, { ...metadata, date: reverseAt, source: reverseAt === journal.voidedDate ? 'Journal Void' : 'Journal Reversal' });
      }
    }
    return entries.sort((a, b) => a.date.localeCompare(b.date));
  }

  const page = (root, content, modifier = '') => {
    root.dataset.area = 'ledger';
    root.innerHTML = `<section class="page ledger-page ${modifier}">${content}</section>`;
  };
  const heading = (title, trail = '', actions = '') => `<header class="ledger-title">${trail ? `<div class="ledger-crumb">${trail}</div>` : ''}<div class="bar"><h1>${e(title)}</h1>${actions}</div></header>`;
  const link = (name, params, label, classes = '', id = '') => `<a href="${e(href(name, params))}"${classes ? ` class="${classes}"` : ''}${id ? ` id="${id}"` : ''}>${e(label)}</a>`;
  const button = (label, attrs = '', classes = '') => `<button type="button" class="button ${classes}" ${attrs}>${e(label)}</button>`;
  const checked = value => value ? ' checked' : '';
  const disabled = value => value ? ' disabled' : '';
  const options = (list, value) => list.map(([key, label]) => `<option value="${e(key)}"${String(key) === String(value) ? ' selected' : ''}>${e(label)}</option>`).join('');
  const select = (label, name, list, value) => `<label>${e(label)}<select name="${name}" aria-label="${e(label)}">${options(list, value)}</select></label>`;
  const field = (label, name, value, type = 'text', extra = '') => `<label>${e(label)}<input name="${name}" type="${type}" value="${e(value)}" ${extra}></label>`;
  const toggle = (label, name, value, extra = '') => `<label class="ledger-check"><input type="checkbox" name="${name}"${checked(value)} ${extra}> ${e(label)}</label>`;
  const submit = label => `<button class="button primary" type="submit">${e(label)}</button>`;
  const tabs = (list, active, route, key = 'tab') => `<nav class="tabs ledger-tabs" aria-label="Views">${list.map(([id, label]) => `<a href="${e(href(route, { [key]: id }))}"${id === active ? ' aria-current="page"' : ''}>${e(label)}</a>`).join('')}</nav>`;
  const cell = (text, target, num = false) => ({ text, target, num });
  const amount = (cents, target) => ({ ...cell(money(cents || 0), target && cents ? target : undefined, true), cents: cents || 0 });
  const headerCell = (text, num = false) => cell(text, undefined, num);
  const group = (text, key) => ({ kind: 'group', key, cells: [cell(text)] });
  const total = (...cells) => ({ kind: 'total', cells });
  const row = (...cells) => ({ cells });
  const sheetTable = (header, rows, label) => ({ header, rows, label });
  const named = (html, label) => `<div class="hid-worklist-scroll" tabindex="0" role="region" aria-label="${e(label)}">${html}</div>`;
  const empty = message => `<p class="ledger-empty">${e(message)}</p>`;
  const dateRange = filter => `${date(filter.from)} – ${date(filter.to)}`;
  const reportName = id => reports.get(id)?.title;
  const dropdown = (label, body, id = '') => `<details class="ledger-menu" ${id ? `id="${id}"` : ''}><summary class="button">${e(label)} <span aria-hidden="true">▾</span></summary><div class="ledger-pop">${body}</div></details>`;
  const returnFocus = new Map();
  const scoped = hash => `${CB.data().org.id}:${hash}`;
  const validReturn = target => typeof target === 'string' && /^#(?:report|reports|chart|journal|journals)(?:\?|$)/.test(target);
  const backLink = (target, label) => `<a class="ledger-back" href="${e(target)}">‹ ${e(label)}</a>`;
  const reportTarget = params => source('report', params);
  function targetHref(target, origin) {
    return href(target.name, { ...target.params, return: origin });
  }
  function restoreFocus(root, hash) {
    const key = scoped(hash);
    const id = returnFocus.get(key);
    if (!id) return;
    returnFocus.delete(key);
    root.querySelector(`#${id}`)?.focus({ preventScroll: true });
  }
  function bindDrills(root, hash) {
    root.querySelectorAll('[data-ledger-drill]').forEach(anchor => anchor.addEventListener('click', () => returnFocus.set(scoped(hash), anchor.id)));
    restoreFocus(root, hash);
  }
  function renderTable(table, origin, tableIndex, frozen = false) {
    const { header, rows, label } = table;
    const contents = `<table class="hid-worklist-table ledger-table"><thead><tr>${header.map(column => `<th scope="col"${column.num ? ' class="hid-worklist-hid-worklist-number"' : ''}>${e(column.text)}</th>`).join('')}</tr></thead><tbody>${rows.map((record, index) => {
      if (record.kind === 'group' || record.kind === 'note') return `<tr class="ledger-${record.kind}"><${record.kind === 'group' ? 'th scope="row"' : 'td'} colspan="${header.length}">${e(record.cells[0].text)}</${record.kind === 'group' ? 'th' : 'td'}></tr>`;
      return `<tr class="ledger-${record.kind || 'row'}">${record.cells.map((value, col) => {
        const tag = col ? 'td' : 'th';
        const id = `ledger-source-${tableIndex}-${index}-${col}`;
        const text = !frozen && value.target ? `<a id="${id}" data-ledger-drill href="${e(targetHref(value.target, origin))}">${e(value.text)}</a>` : e(value.text);
        return `<${tag}${col ? '' : ' scope="row"'}${value.num ? ' class="hid-worklist-hid-worklist-number"' : ''}>${text}</${tag}>`;
      }).join('')}</tr>`;
    }).join('') || `<tr><td class="ledger-empty" colspan="${header.length}">No results for the applied filters.</td></tr>`}</tbody></table>`;
    return named(contents, label);
  }

  function favourites(name) {
    const active = CB.data().favouriteReports.includes(name);
    return `<button type="button" class="ledger-star" aria-label="Favourite ${e(reportName(name))}" aria-pressed="${active}" data-favourite="${name}" id="favourite-${name}">${active ? '★' : '☆'}</button>`;
  }
  function bindFavourites(root) {
    root.querySelectorAll('[data-favourite]').forEach(star => star.addEventListener('click', () => {
      const name = star.dataset.favourite;
      CB.change(data => {
        if (data.favouriteReports.includes(name)) data.favouriteReports = data.favouriteReports.filter(id => id !== name);
        else data.favouriteReports.push(name);
      });
      CB.render(`#${star.id}`);
    }));
  }
  const reportTabs = [['home', 'Home'], ['custom', 'Custom'], ['draft', 'Drafts'], ['published', 'Published'], ['archived', 'Archived']];
  CB.route('reports', (root, route) => {
    const data = CB.data();
    const ui = CB.ui;
    const active = reportTabs.some(([id]) => id === route.params.tab) ? route.params.tab : 'home';
    const entry = (name, featured = false) => `<li><div>${link('report', { name }, reportName(name))}${ui.descriptions && !featured ? `<p>${e(reports.get(name).description)}</p>` : ''}</div>${featured ? '' : favourites(name)}</li>`;
    const library = () => {
      const query = (ui.query || '').trim().toLowerCase();
      const matches = reportList.filter(([, title, category, desc]) => !query || `${title} ${category} ${desc}`.toLowerCase().includes(query));
      if (active !== 'home') {
        const copies = data.reportCopies.filter(copy => (active === 'archived' ? copy.archived : !copy.archived && copy.state === active) && copy.title.toLowerCase().includes(query));
        if (!copies.length) return empty(query ? 'No saved reports match your search.' : `No ${active === 'draft' ? 'draft' : active} reports.`);
        return named(`<table class="hid-worklist-table ledger-table"><thead><tr><th scope="col">Name</th><th scope="col">Report</th><th scope="col">Saved</th></tr></thead><tbody>${copies.map(copy => `<tr><th scope="row">${link('report', { name: copy.name, copy: copy.id }, copy.title)}</th><td>${e(reportName(copy.name))}</td><td>${e(date(copy.saved))}</td></tr>`).join('')}</tbody></table>`, 'Saved reports');
      }
      const hits = new Set(matches.map(([id]) => id));
      const favs = data.favouriteReports.filter(id => hits.has(id));
      const sections = ['Financial statements', 'Balances and transactions', 'Receivables and payables', 'Tax'];
      if (!matches.length) return empty('No reports match your search.');
      return `<section class="ledger-favourites"><h2>Favourites</h2>${favs.length ? `<ul>${favs.map(name => entry(name, true)).join('')}</ul>` : '<p class="muted">Star a report to add it to Favourites and the Reporting menu.</p>'}</section><div class="ledger-categories">${sections.map(category => {
        const list = matches.filter(([, , groupName]) => groupName === category);
        return list.length ? `<section><h2>${category}</h2><ul>${list.map(([name]) => entry(name)).join('')}</ul></section>` : '';
      }).join('')}</div>`;
    };
    page(root, `${heading('All reports', 'Reporting')}<div class="ledger-body">${tabs(reportTabs, active, 'reports')}<div class="ledger-tools">${field('Find a report', 'query', ui.query, 'search')}${active === 'home' ? toggle('Show descriptions', 'descriptions', ui.descriptions) : ''}</div><div id="ledger-catalog">${library()}</div></div>`);
    function refresh() {
      root.querySelector('#ledger-catalog').innerHTML = library();
      bindFavourites(root);
    }
    root.querySelector('[name=query]').addEventListener('input', event => { ui.query = event.target.value; refresh(); });
    root.querySelector('[name=descriptions]')?.addEventListener('change', event => { ui.descriptions = event.target.checked; refresh(); });
    bindFavourites(root);
  });

  const isAging = name => name.startsWith('aged-');
  const isRange = name => ['profit-loss', 'transactions', 'sales-tax'].includes(name);
  const hasBasis = name => ['profit-loss', 'transactions'].includes(name);
  const byName = data => [...data.contacts].sort((a, b) => a.name.localeCompare(b.name));
  const defaultFilters = (name, data, params = {}) => {
    const bank = data.bankAccounts.find(item => item.id === params.bank) || data.bankAccounts[0];
    const compare = params.compare;
    return {
      from: iso(params.from) ? params.from : monthStart,
      to: iso(params.to) ? params.to : today,
      basis: params.basis === 'cash' || params.basis === 'accrual' ? params.basis : data.preferences.accounting.basis || 'accrual',
      compare: ['none', 'previous', 'year'].includes(compare) ? compare : name === 'balance-sheet' ? 'previous' : 'none',
      account: data.accounts.some(account => account.id === params.account) ? params.account : '',
      bank: bank?.id || '',
      days: ['15', '30', '60'].includes(params.days) ? params.days : '30',
      ageBy: params.ageBy === 'invoice' ? 'invoice' : 'due',
      contact: data.contacts.some(contact => contact.id === params.contact) ? params.contact : '',
      grouping: params.grouping === 'document' ? 'document' : 'contact',
      zero: params.zero === 'true',
      tax: params.tax || '',
    };
  };
  const formatList = name => name === 'profit-loss' ? [['standard', 'Standard'], ['previous', 'Monthly comparison'], ['ytd', 'Year to date']] :
    name === 'balance-sheet' ? [['standard', 'Standard'], ['previous', 'Previous month comparison'], ['year', 'Prior year comparison']] : [];
  function comparison(name, filter) {
    if (filter.compare === 'none') return null;
    if (filter.compare === 'year') return { from: shiftDate(filter.from, -12), to: shiftDate(filter.to, -12) };
    if (name === 'balance-sheet') return { to: priorMonthEnd(filter.to) };
    if (filter.from.endsWith('-01') && filter.to === priorMonthEnd(shiftDate(filter.from, 1))) {
      return { from: shiftDate(filter.from, -1), to: previousDay(filter.from) };
    }
    const span = Date.parse(filter.to) - Date.parse(filter.from) + 86400000;
    return { from: new Date(Date.parse(filter.from) - span).toISOString().slice(0, 10), to: previousDay(filter.from) };
  }
  function aggregate(entries, from) {
    const values = new Map();
    for (const item of entries) if (!from || item.date >= from) values.set(item.account, (values.get(item.account) || 0) + item.signed);
    return values;
  }
  function financial(name, data, filter, layout) {
    const profit = name === 'profit-loss';
    const compare = comparison(name, filter);
    const windows = compare ? [filter, compare] : [filter];
    const balances = windows.map(period => aggregate(postings(data, period.to, profit ? filter.basis : 'accrual'), profit ? period.from : null));
    const cols = [headerCell('Account')];
    if (layout.codes) cols.push(headerCell('Code'));
    for (const window of windows) cols.push(headerCell(profit ? dateRange(window) : date(window.to), true));
    const accounts = accountsByCode(data);
    const categories = profit ? [['income', 'Trading income'], ['expense', 'Operating expenses']] : [['asset', 'Assets'], ['liability', 'Liabilities'], ['equity', 'Equity']];
    const rows = [];
    const totals = new Map();
    const get = (index, account) => natural(account, balances[index].get(account.id) || 0);
    for (const [kind, defaultLabel] of categories) {
      const configurations = layout.groups?.[kind] || {};
      const label = configurations.label || defaultLabel;
      const inGroup = accounts.filter(account => account.type === kind || (kind === 'asset' && account.type === 'bank'));
      totals.set(kind, windows.map((_, index) => sum(inGroup, account => get(index, account))));
      rows.push(group(label, kind));
      if (!configurations.collapsed) {
        for (const account of inGroup) {
          const values = windows.map((window, index) => {
            const target = !profit && account.type === 'bank' ? reportTarget({ name: 'bank-reconciliation', bank: account.id, to: window.to }) :
              reportTarget({ name: 'transactions', account: account.id, from: profit ? window.from : '1900-01-01', to: window.to, basis: profit ? filter.basis : 'accrual' });
            return amount(get(index, account), target);
          });
          if (filter.zero || values.some(value => value.cents !== 0)) rows.push(row(cell(account.name), ...(layout.codes ? [cell(account.code)] : []), ...values));
        }
      }
      const summary = totals.get(kind);
      if (kind === 'equity') {
        const earnings = balances.map((_, index) => sum(accounts.filter(account => account.type === 'income' || account.type === 'expense'), account => -((balances[index].get(account.id)) || 0)));
        rows.push(row(cell('Current and retained earnings'), ...(layout.codes ? [cell('')] : []), ...earnings.map(value => amount(value))));
        for (const [index, value] of earnings.entries()) summary[index] += value;
      }
      rows.push(total(cell(`Total ${label.toLowerCase()}`), ...(layout.codes ? [cell('')] : []), ...summary.map(value => amount(value))));
    }
    const final = windows.map((_, index) => profit ? totals.get('income')[index] - totals.get('expense')[index] : totals.get('liability')[index] + totals.get('equity')[index]);
    rows.push(total(cell(layout.totalLabel || (profit ? 'Net profit' : 'Total liabilities and equity')), ...(layout.codes ? [cell('')] : []), ...final.map(value => amount(value))));
    return [sheetTable(cols, rows, reportName(name))];
  }

  function ageBucket(doc, filter) {
    const base = filter.ageBy === 'invoice' ? doc.date : doc.due || doc.date;
    const daysLate = (Date.parse(filter.to) - Date.parse(base)) / 86400000;
    return Math.min(4, Math.max(0, Math.ceil(daysLate / Number(filter.days))));
  }
  function aging(name, data, filter, params) {
    const kind = name === 'aged-payables' ? 'bill' : 'invoice';
    const bucket = params.bucket === undefined ? null : Number(params.bucket);
    const side = kind === 'invoice' ? 'sales' : 'purchases';
    const docs = data.docs.filter(doc => (!filter.contact || filter.contact === doc.contactId) &&
      (doc.kind === kind && isPosted(doc, filter.to) || doc.side === side && creditApproved(doc, filter.to)));
    const items = docs.map(doc => ({
      doc, due: doc.kind === 'credit' ? -unallocated(doc, filter.to) : CB.due(doc, filter.to), bucket: ageBucket(doc, filter),
    }));
    const step = Number(filter.days);
    const bands = ['Current', `1–${step} days`, `${step + 1}–${2 * step} days`, `${2 * step + 1}–${3 * step} days`, `${3 * step + 1}+ days`];
    if (params.view === 'detail' || params.view === 'contact') {
      const selected = items.filter(item => params.view === 'contact' || (item.due !== 0 && (bucket === null || item.bucket === bucket)));
      const header = ['Document', 'Reference', 'Document date', 'Due date', 'Status', 'Original amount', 'Outstanding'].map((label, index) => headerCell(label, index > 4));
      const original = doc => (doc.kind === 'credit' ? -1 : 1) * CB.docTotal(doc);
      const rows = selected.map(({ doc, due }) => row(cell(doc.number, docSource(doc)), cell(doc.reference), cell(date(doc.date)), cell(date(doc.due)), cell(doc.kind === 'credit' ? due ? 'Credit available' : 'Allocated' : due ? 'Awaiting payment' : 'Paid'), amount(original(doc)), amount(due)));
      if (rows.length) rows.push(total(cell('Total'), cell(''), cell(''), cell(''), cell(''), amount(sum(selected, item => original(item.doc))), amount(sum(selected, item => item.due))));
      return [sheetTable(header, rows, 'Outstanding documents')];
    }
    const outstandingItems = items.filter(item => item.due !== 0);
    const rows = [];
    const agingDrill = (contact, view, bucket) => reportTarget({ name, ...filter, contact, view, bucket });
    if (filter.grouping === 'document') {
      for (const item of outstandingItems) {
        const { doc, due, bucket } = item;
        rows.push(row(cell(`${contactName(data, doc.contactId)} · ${doc.number}`, docSource(doc)), ...bands.map((_, i) => amount(i === bucket ? due : 0)), amount(due, docSource(doc))));
      }
    } else {
      for (const contact of byName(data)) {
        const subset = outstandingItems.filter(item => item.doc.contactId === contact.id);
        if (!subset.length) continue;
        rows.push(row(cell(contact.name, agingDrill(contact.id, 'contact')), ...bands.map((_, i) => amount(sum(subset, item => i === item.bucket ? item.due : 0), agingDrill(contact.id, 'detail', i))), amount(sum(subset, item => item.due), agingDrill(contact.id, 'detail'))));
      }
    }
    if (rows.length) rows.push(total(cell('Total'), ...bands.map((_, i) => amount(sum(outstandingItems, item => i === item.bucket ? item.due : 0))), amount(sum(outstandingItems, item => item.due))));
    return [sheetTable([headerCell(filter.grouping === 'document' ? 'Document' : 'Contact'), ...bands.map(band => headerCell(band, true)), headerCell('Total', true)], rows, reportName(name))];
  }
  function transactions(data, filter) {
    const entries = postings(data, filter.to, filter.basis);
    const rows = [];
    for (const account of accountsByCode(data)) {
      if (filter.account && account.id !== filter.account) continue;
      const selected = entries.filter(entry => entry.account === account.id);
      const inside = selected.filter(entry => entry.date >= filter.from);
      let running = sum(selected, entry => entry.date < filter.from ? entry.signed : 0);
      if (!inside.length && !running) continue;
      rows.push(group(accountLabel(account)));
      if (running) rows.push(row(cell(''), cell(''), cell('Opening balance'), cell(''), cell(''), cell(''), amount(natural(account, running))));
      for (const entry of inside) {
        running += entry.signed;
        rows.push(row(cell(date(entry.date)), cell(entry.source), cell(entry.description), cell(entry.reference, entry.target), entry.signed > 0 ? amount(entry.signed) : cell('—', undefined, true), entry.signed < 0 ? amount(-entry.signed) : cell('—', undefined, true), amount(natural(account, running))));
      }
      rows.push(total(cell(''), cell(''), cell('Closing balance'), cell(''), amount(sum(inside, entry => Math.max(0, entry.signed))), amount(sum(inside, entry => Math.max(0, -entry.signed))), amount(natural(account, running))));
    }
    return [sheetTable(['Date', 'Source', 'Description', 'Reference', 'Debit', 'Credit', 'Running balance'].map((name, index) => headerCell(name, index >= 4)), rows, 'Account Transactions')];
  }
  function reconciliation(data, filter) {
    const bank = data.bankAccounts.find(account => account.id === filter.bank);
    if (!bank) return [];
    const bankTarget = source('bank', { id: bank.id, tab: 'reconcile' });
    const txs = data.transactions.filter(tx => tx.bankId === bank.id && tx.date <= filter.to);
    const statements = data.statements.filter(line => line.bankId === bank.id && line.date <= filter.to && !line.deleted);
    const reconciledTxs = new Set();
    const reconciledLines = new Set();
    const txIds = new Set(txs.map(tx => tx.id));
    const statementIds = new Set(statements.map(line => line.id));
    for (const link of data.reconciliations) {
      if (!statementIds.has(link.statementId) || !link.transactionIds.every(id => txIds.has(id))) continue;
      reconciledLines.add(link.statementId);
      for (const id of link.transactionIds) reconciledTxs.add(id);
    }
    const outstandingTxs = txs.filter(tx => !reconciledTxs.has(tx.id));
    const outstandingLines = statements.filter(line => !reconciledLines.has(line.id));
    const opening = filter.to >= (bank.openingDate || '2026-10-31') ? bank.opening : 0;
    const book = opening + sum(txs, tx => tx.cents);
    const payments = sum(outstandingTxs, tx => Math.max(0, -tx.cents));
    const receipts = sum(outstandingTxs, tx => Math.max(0, tx.cents));
    const pending = sum(outstandingLines, line => line.cents);
    const actual = opening + sum(statements, line => line.cents);
    const calculated = book + payments - receipts;
    const header = [headerCell(bank.name), headerCell(data.org.currency, true)];
    const summary = [row(cell('Balance in Xero'), amount(book, reportTarget({ name: 'transactions', account: bank.id, from: '1900-01-01', to: filter.to, basis: 'accrual' }))), row(cell('Plus outstanding payments'), amount(payments)), row(cell('Less outstanding receipts'), amount(receipts)), total(cell('Statement balance (calculated)'), amount(calculated)), row(cell('Actual statement balance'), amount(actual, source('bank', { id: bank.id, tab: 'statements' }))), total(cell('Difference'), amount(actual - calculated)), row(cell('Unreconciled statement lines (net)'), amount(pending))];
    const detailHeader = [headerCell('Date'), headerCell('Payee'), headerCell('Reference'), headerCell('Amount', true)];
    const detail = (item, target) => row(cell(date(item.date)), cell(item.payee), cell(item.reference || 'View record', target), amount(item.cents));
    return [sheetTable(header, summary, 'Reconciliation summary'), sheetTable(detailHeader, outstandingTxs.map(tx => detail(tx, bankSource(tx))), 'Unreconciled account transactions'), sheetTable(detailHeader, outstandingLines.map(line => detail(line, { ...bankTarget, params: { ...bankTarget.params, statement: line.id } })), 'Unreconciled statement lines')];
  }
  function salesTax(data, filter, params) {
    const treatments = new Map();
    for (const doc of data.docs) {
      const salesCredit = doc.side === 'sales' && creditBooked(doc);
      if (!salesCredit && (doc.kind !== 'invoice' || !booked(doc))) continue;
      const inPeriod = value => value && value >= filter.from && value <= filter.to;
      const recognition = Number(!!inPeriod(doc.date)) - Number(!!inPeriod(doc.voidedDate));
      if (!recognition) continue;
      for (const item of doc.items) {
        const tax = Number(item.tax) || 0;
        if (params.view === 'detail' && String(tax) !== params.tax) continue;
        if (!treatments.has(tax)) treatments.set(tax, []);
        const sign = recognition * (salesCredit ? -1 : 1);
        const net = totalNet(item);
        treatments.get(tax).push({ doc, net: sign * net, tax: sign * (CB.lineTotal(item) - net) });
      }
    }
    const rows = [];
    const detail = params.view === 'detail';
    for (const [rate, values] of [...treatments].sort(([a], [b]) => a - b)) {
      if (detail) {
        const byDoc = new Map();
        for (const item of values) {
          const previous = byDoc.get(item.doc.id) || { doc: item.doc, net: 0, tax: 0 };
          previous.net += item.net;
          previous.tax += item.tax;
          byDoc.set(item.doc.id, previous);
        }
        for (const { doc, net, tax } of byDoc.values()) rows.push(row(cell(doc.number, docSource(doc)), cell(contactName(data, doc.contactId)), amount(net), amount(tax)));
      } else {
        const target = reportTarget({ name: 'sales-tax', from: filter.from, to: filter.to, view: 'detail', tax: rate });
        rows.push(row(cell(rate ? `Sales tax (${rate}%)` : 'Tax Exempt (0%)', target), amount(sum(values, item => item.net), target), amount(sum(values, item => item.tax), target)));
      }
    }
    const values = [...treatments.values()].flat();
    if (rows.length) rows.push(total(cell('Total'), ...(detail ? [cell('')] : []), amount(sum(values, item => item.net)), amount(sum(values, item => item.tax))));
    return [sheetTable([headerCell(detail ? 'Document' : 'Tax treatment'), ...(detail ? [headerCell('Contact')] : []), headerCell('Sales', true), headerCell('Sales tax', true)], rows, 'Sales tax by recorded rate')];
  }

  function calculate(name, data, filter, layout, params) {
    let tables;
    switch (name) {
      case 'profit-loss':
      case 'balance-sheet': tables = financial(name, data, filter, layout); break;
      case 'aged-receivables':
      case 'aged-payables': tables = aging(name, data, filter, params); break;
      case 'transactions': tables = transactions(data, filter); break;
      case 'bank-reconciliation': tables = reconciliation(data, filter); break;
      case 'sales-tax': tables = salesTax(data, filter, params); break;
    }
    if (layout.hidden?.length) tables = tables.map(table => {
      const visible = (_, index) => index === 0 || !layout.hidden.includes(table.header[index].text);
      return { ...table, header: table.header.filter(visible), rows: table.rows.map(item => item.kind === 'group' ? item : { ...item, cells: item.cells.filter(visible) }) };
    });
    if (tables.length && layout.note?.trim()) {
      const first = tables[0];
      tables[0] = { ...first, rows: [...first.rows, { kind: 'note', cells: [cell(layout.note.trim())] }] };
    }
    return tables;
  }
  function reportCaption(name, data, filter) {
    return [isRange(name) ? dateRange(filter) : `As of ${date(filter.to)}`, hasBasis(name) ? (filter.basis === 'cash' ? 'Cash basis' : 'Accrual basis') : '', isAging(name) ? `${filter.days}-day periods · ${filter.ageBy === 'due' ? 'Due date' : 'Document date'}` : '', filter.contact ? contactName(data, filter.contact) : '', filter.account ? accountLabel(data.accounts.find(account => account.id === filter.account)) : '', data.org.currency].filter(Boolean).join(' · ');
  }

  function renderReportFilters(name, data, filter, params) {
    const comparisonOptions = [['none', 'None'], ['previous', name === 'balance-sheet' ? 'Previous month' : 'Previous period'], ['year', 'Same period last year']];
    const filters = [];
    if (name === 'bank-reconciliation') filters.push(select('Bank account', 'bank', data.bankAccounts.map(bank => [bank.id, bank.name]), filter.bank));
    if (isRange(name)) filters.push(field('Start date', 'from', filter.from, 'date', 'required'));
    filters.push(field(isRange(name) ? 'End date' : 'Date', 'to', filter.to, 'date', 'required'));
    if (!params.view && isAging(name)) {
      filters.push(select('Aging periods', 'days', ['15', '30', '60'].map(days => [days, `${days} days`]), filter.days));
      filters.push(select('Aging by', 'ageBy', [['due', 'Due date'], ['invoice', 'Document date']], filter.ageBy));
    }
    if (['profit-loss', 'balance-sheet'].includes(name)) filters.push(select('Compare with', 'compare', comparisonOptions, filter.compare));
    if (hasBasis(name)) filters.push(select('Accounting basis', 'basis', [['accrual', 'Accrual'], ['cash', 'Cash']], filter.basis));
    if (name === 'transactions') filters.push(select('Account', 'account', [['', 'All accounts'], ...accountsByCode(data).map(account => [account.id, accountLabel(account)])], filter.account));
    const advanced = [];
    if (!params.view && isAging(name)) {
      advanced.push(dropdown('Grouping', select('Group by', 'grouping', [['contact', 'Contact'], ['document', 'Document']], filter.grouping)));
      advanced.push(dropdown('Filter', select('Contact', 'contact', [['', 'All contacts'], ...byName(data).map(contact => [contact.id, contact.name])], filter.contact)));
    }
    if (['profit-loss', 'balance-sheet'].includes(name)) advanced.push(dropdown('More', toggle('Show accounts with zero balances', 'zero', filter.zero)));
    return `<form id="ledger-filters" novalidate><div class="ledger-tools">${filters.join('')}${submit('Update')}</div>${advanced.length ? `<div class="ledger-tools ledger-advanced">${advanced.join('')}</div>` : ''}<p class="ledger-error" id="report-error" role="alert" hidden></p></form>`;
  }
  const copyStateLabel = { custom: 'Custom', draft: 'Draft', published: 'Published' };
  function downloadCsv(filename, tables) {
    const quote = value => {
      const text = String(value ?? '');
      const safe = /^[\s]*[=+@-]/.test(text) && !/^-?[\d,.]+$/.test(text) ? `'${text}` : text;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const csv = tables.map(table => [quote(table.label), table.header.map(value => quote(value.text)).join(','), ...table.rows.map(item => item.cells.map(value => quote(value.cents === undefined ? value.text : value.cents / 100)).join(','))].join('\r\n')).join('\r\n\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${filename}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function reportBody(tables, origin, frozen) {
    return tables.map((table, index) => `${index > 0 ? `<h3 class="ledger-report-subhead">${e(table.label)}</h3>` : ''}${renderTable(table, origin, index, frozen)}`).join('');
  }
  function dialogOpen(root, id) {
    const dialog = root.querySelector(`#${id}`);
    dialog.showModal();
    dialog.querySelector('[autofocus]')?.focus();
    return dialog;
  }
  function closeMenuOnEscape(root) {
    root.querySelectorAll('.ledger-menu').forEach(menu => menu.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !menu.open) return;
      event.preventDefault();
      menu.open = false;
      menu.querySelector('summary').focus();
    }));
  }
  function reportLayout(root, name, data, ui, filter, params) {
    const financialReport = ['profit-loss', 'balance-sheet'].includes(name);
    const categories = name === 'profit-loss' ? [['income', 'Trading income'], ['expense', 'Operating expenses']] : [['asset', 'Assets'], ['liability', 'Liabilities'], ['equity', 'Equity']];
    const layout = ui.editing;
    ui.layoutGroup ??= categories[0][0];
    const category = categories.find(([key]) => key === ui.layoutGroup) || categories[0];
    const selected = (layout.groups ||= {})[category[0]] ||= {};
    const available = [...new Set(calculate(name, data, filter, { ...layout, hidden: [] }, params).flatMap(table => table.header.slice(1).map(column => column.text)))];
    const addRow = layout.note === undefined ? button('Add row', 'id="layout-add-row"') : button('Remove note row', 'id="layout-remove-row"');
    const columns = financialReport ? dropdown('Add column', toggle('Account code', 'codes', layout.codes)) :
      dropdown('Columns', available.map(label => toggle(label, 'layout-column', !layout.hidden?.includes(label), `value="${e(label)}"`)).join(''));
    const groups = financialReport ? `<nav aria-label="Report groups">${categories.map(([id, label]) => button(layout.groups[id]?.label || label, `data-layout-group="${id}" aria-pressed="${category[0] === id}"`)).join('')}</nav>` : '';
    const groupFields = financialReport ? `${field('Group heading', 'groupName', selected.label ?? category[1])}${toggle('Show group subtotal only', 'collapsed', selected.collapsed)}${field('Total row label', 'totalLabel', layout.totalLabel ?? (name === 'profit-loss' ? 'Net profit' : 'Total liabilities and equity'))}` : '';
    const noteField = layout.note === undefined ? '' : `<label>Report note<textarea name="note" rows="3" maxlength="350">${e(layout.note)}</textarea></label>`;
    page(root, `${heading('Edit layout', link('reports', {}, 'All reports') + ` / ${e(reportName(name))}`)}<div class="ledger-body ledger-layout"><div class="ledger-layout-bar">${addRow}${columns}${financialReport ? button('Group accounts', `id="layout-group-toggle" aria-pressed="${!!selected.collapsed}"`) : ''}${button('Reset layout', 'id="layout-reset"')}</div><div class="ledger-layout-grid"><div class="ledger-layout-canvas">${groups}<div id="layout-preview"></div></div><aside class="ledger-layout-details"><h2>Details</h2>${field('Report subtitle', 'subtitle', layout.subtitle)}${groupFields}${noteField}</aside></div><footer class="ledger-footer">${button('Cancel', 'id="layout-cancel"')}${button('Update layout', 'id="layout-apply"', 'primary')}</footer></div>`);
    const preview = root.querySelector('#layout-preview');
    const refresh = () => { preview.innerHTML = `<h3>Preview</h3>${layout.subtitle ? `<p>${e(layout.subtitle)}</p>` : ''}${reportBody(calculate(name, data, filter, layout, params), '', true)}`; };
    refresh();
    closeMenuOnEscape(root);
    root.querySelectorAll('[data-layout-group]').forEach(control => control.addEventListener('click', () => { ui.layoutGroup = control.dataset.layoutGroup; CB.render('[name=groupName]'); }));
    const groupButton = root.querySelector('#layout-group-toggle');
    const collapsed = root.querySelector('[name=collapsed]');
    groupButton?.addEventListener('click', () => {
      selected.collapsed = !selected.collapsed;
      collapsed.checked = selected.collapsed;
      groupButton.setAttribute('aria-pressed', selected.collapsed);
      refresh();
    });
    for (const key of ['subtitle', 'totalLabel', 'note']) root.querySelector(`[name=${key}]`)?.addEventListener('input', event => { layout[key] = event.target.value; refresh(); });
    root.querySelector('[name=groupName]')?.addEventListener('input', event => {
      selected.label = event.target.value;
      root.querySelector(`[data-layout-group="${category[0]}"]`).textContent = selected.label || category[1];
      refresh();
    });
    collapsed?.addEventListener('change', event => {
      selected.collapsed = event.target.checked;
      groupButton.setAttribute('aria-pressed', selected.collapsed);
      refresh();
    });
    root.querySelector('[name=codes]')?.addEventListener('change', event => { layout.codes = event.target.checked; refresh(); });
    root.querySelectorAll('[name=layout-column]').forEach(control => control.addEventListener('change', () => {
      layout.hidden = [...root.querySelectorAll('[name=layout-column]:not(:checked)')].map(input => input.value);
      refresh();
    }));
    root.querySelector('#layout-add-row')?.addEventListener('click', () => { layout.note = ''; CB.render('[name=note]'); });
    root.querySelector('#layout-remove-row')?.addEventListener('click', () => { delete layout.note; CB.render('#layout-add-row'); });
    root.querySelector('#layout-reset').addEventListener('click', () => { ui.editing = {}; CB.render('#layout-reset'); });
    root.querySelector('#layout-cancel').addEventListener('click', () => { delete ui.editing; CB.render('#edit-layout'); });
    root.querySelector('#layout-apply').addEventListener('click', () => { ui.layout = layout; delete ui.editing; CB.render('#edit-layout'); });
  }

  CB.route('report', (root, route) => {
    const params = route.params;
    const data = CB.data();
    const ui = CB.ui;
    const name = params.name || 'profit-loss';
    if (!reports.has(name)) {
      page(root, `${heading('Report not found', link('reports', {}, 'All reports'))}`);
      return;
    }
    const copy = params.copy ? data.reportCopies.find(item => item.id === params.copy && item.name === name) : undefined;
    if (params.copy && !copy) {
      page(root, `${heading('Report copy not found', link('reports', {}, 'All reports'))}`);
      return;
    }
    const frozen = copy?.state === 'published';
    const filter = ui.filter ||= copy?.filter ? { ...copy.filter } : defaultFilters(name, data, params);
    const layout = ui.layout ||= copy?.layout ? structuredClone(copy.layout) : {};
    if (ui.editing && !frozen && !copy?.archived) { reportLayout(root, name, data, ui, filter, params); return; }
    const readOnly = frozen || copy?.archived;
    const tables = frozen ? copy.tables : calculate(name, data, filter, layout, params);
    const directoryLink = href('reports', { tab: copy?.archived ? 'archived' : copy?.state });
    const origin = href('report', params);
    const returnTo = validReturn(params.return) ? params.return : directoryLink;
    const title = copy?.title || (params.view === 'contact' ? (name === 'aged-payables' ? 'Bill Summary' : 'Invoice Summary') : params.view === 'detail' ? (isAging(name) ? (name === 'aged-payables' ? 'Accounts Payable Aging Detail' : 'Accounts Receivable Aging Detail') : 'Sales Tax Detail') : reportName(name));
    const returnLabel = returnTo.startsWith('#chart') ? 'Chart of accounts' : returnTo.startsWith('#journal') ? 'Manual Journal' : returnTo.startsWith('#report?') ? 'Return to previous report' : 'All reports';
    const allReports = backLink(returnTo, returnLabel);
    const format = !readOnly && formatList(name).length ? `<aside class="ledger-formats"><h2>Common formats</h2>${formatList(name).map(([id, label]) => `<button type="button" data-format="${id}" aria-pressed="${(ui.format || (filter.compare === 'none' ? 'standard' : filter.compare)) === id}">${e(label)}</button>`).join('')}</aside>` : '';
    const agingOptions = !readOnly && isAging(name) && !params.view ? `<aside class="ledger-formats"><h2>Related views</h2><button type="button" data-aging-view="contact" aria-pressed="${filter.grouping === 'contact'}">Summary</button><button type="button" data-aging-view="document" aria-pressed="${filter.grouping === 'document'}">By document</button></aside>` : '';
    const saveChoices = ['custom', 'draft', 'published'].map(state => button(copyStateLabel[state], `data-copy-state="${state}"`)).join('');
    const bankLink = name === 'bank-reconciliation' && !frozen && filter.bank ? link('bank', { id: filter.bank, tab: 'reconcile', return: origin }, 'Go to bank reconciliation', 'button') : '';
    const actions = `<footer class="ledger-footer"><div>${!readOnly && !params.view ? button('Edit layout', 'id="edit-layout"') : ''}${!readOnly && !params.view && isAging(name) ? button('Columns', 'id="report-columns"') : ''}${bankLink}</div><div>${copy && !copy.archived && !frozen ? button('Save changes', 'id="update-copy"') : ''}${!readOnly && !params.view ? dropdown('Save as', saveChoices, 'save-as') : ''}${copy ? button(copy.archived ? 'Restore' : 'Archive', 'id="archive-copy"') : ''}${button('Export CSV', 'id="export-report"')}</div></footer>`;
    const badge = copy ? `<span class="ledger-status">${e(copy.archived ? 'Archived' : copyStateLabel[copy.state])}</span>` : favourites(name);
    page(root, `${heading(title, allReports, badge)}<div class="ledger-body ledger-report-frame${format || agingOptions ? ' has-rail' : ''}">${format || agingOptions}<div class="ledger-report-work">${copy?.archived ? '<p class="ledger-note">This copy is archived. Restore it to return it to the report library.</p>' : frozen ? `<p class="ledger-note">Published ${e(date(copy.saved))}. Figures are fixed to this saved version.</p>` : renderReportFilters(name, data, ui.pending || filter, params)}<section class="ledger-sheet"><header><h2>${e(title)}</h2><p>${e(frozen ? copy.organization : data.org.name)}<br>${e(frozen ? copy.caption : reportCaption(name, data, filter))}</p>${layout.subtitle ? `<p>${e(layout.subtitle)}</p>` : ''}</header>${reportBody(tables, origin, frozen)}</section>${actions}</div></div><dialog id="ledger-save-dialog"><form id="ledger-copy-form"><h2 id="ledger-save-heading">Save report</h2>${field('Name', 'title', copy?.title || reportName(name), 'text', 'required maxlength="100" autofocus')}<p id="ledger-save-message" class="muted"></p><p id="ledger-copy-error" class="ledger-error" role="alert" hidden></p><div class="ledger-footer">${button('Cancel', 'id="cancel-copy"')}${submit('Save')}</div></form></dialog>`);
    bindDrills(root, origin);
    bindFavourites(root);
    closeMenuOnEscape(root);
    root.querySelector('#export-report').addEventListener('click', () => downloadCsv(title, tables));
    const filterForm = root.querySelector('#ledger-filters');
    if (filterForm) {
      function pending(form) {
        const fields = Object.fromEntries(new FormData(form));
        return { ...filter, ...fields, ...(form.elements.zero ? { zero: form.elements.zero.checked } : {}) };
      }
      filterForm.addEventListener('input', () => { ui.pending = pending(filterForm); });
      filterForm.addEventListener('submit', event => {
        event.preventDefault();
        ui.pending = pending(filterForm);
        const validity = !iso(ui.pending.to) ? ['to', 'Enter a valid end date.'] : isRange(name) && (!iso(ui.pending.from) || ui.pending.from > ui.pending.to) ? ['from', 'Enter a start date on or before the end date.'] : null;
        if (validity) {
          const error = root.querySelector('#report-error');
          error.hidden = false;
          error.textContent = validity[1];
          filterForm.elements[validity[0]].focus();
          return;
        }
        ui.filter = ui.pending;
        delete ui.pending;
        delete ui.format;
        CB.render('#ledger-filters button[type=submit]');
      });
    }
    root.querySelectorAll('[data-format]').forEach(control => control.addEventListener('click', () => {
      const id = control.dataset.format;
      ui.format = id;
      delete ui.pending;
      const yearStart = fiscalStart(data, filter.to);
      ui.filter = { ...filter, compare: id === 'ytd' || id === 'standard' ? 'none' : id, from: id === 'ytd' ? yearStart : name === 'profit-loss' ? `${filter.to.slice(0, 7)}-01` : filter.from };
      CB.render(`[data-format="${id}"]`);
    }));
    root.querySelectorAll('[data-aging-view]').forEach(control => control.addEventListener('click', () => {
      const view = control.dataset.agingView;
      ui.filter = { ...filter, grouping: view };
      if (ui.pending) ui.pending.grouping = view;
      CB.render(`[data-aging-view="${view}"]`);
    }));
    const editLayout = () => { ui.editing = structuredClone(layout); CB.render('.ledger-layout-bar summary'); };
    root.querySelector('#edit-layout')?.addEventListener('click', editLayout);
    root.querySelector('#report-columns')?.addEventListener('click', editLayout);
    let saveState;
    root.querySelectorAll('[data-copy-state]').forEach(control => control.addEventListener('click', () => {
      saveState = control.dataset.copyState;
      root.querySelector('#ledger-save-heading').textContent = `Save as ${copyStateLabel[saveState]}`;
      root.querySelector('#ledger-save-message').textContent = { custom: 'Save the current filters and layout as a reusable report.', draft: 'Keep an editable version in Drafts.', published: 'Publish a fixed copy of the current figures, period and layout.' }[saveState];
      const dialog = dialogOpen(root, 'ledger-save-dialog');
      dialog.addEventListener('close', () => root.querySelector('#save-as summary')?.focus(), { once: true });
    }));
    root.querySelector('#cancel-copy').addEventListener('click', () => root.querySelector('#ledger-save-dialog').close());
    root.querySelector('#ledger-copy-form').addEventListener('submit', event => {
      event.preventDefault();
      const title = event.currentTarget.elements.title.value.trim();
      if (!title) {
        const error = root.querySelector('#ledger-copy-error');
        error.textContent = 'Enter a name for the saved report.';
        error.hidden = false;
        event.currentTarget.elements.title.focus();
        return;
      }
      const saved = { id: CB.id('report'), name, title, state: saveState, filter, layout, saved: today };
      if (saveState === 'published') Object.assign(saved, { tables, caption: reportCaption(name, data, filter), organization: data.org.name });
      CB.change(next => next.reportCopies.push(saved));
      CB.notice(`${copyStateLabel[saveState]} report saved.`);
      CB.go('report', { name, copy: saved.id });
    });
    root.querySelector('#update-copy')?.addEventListener('click', () => {
      CB.change(next => Object.assign(next.reportCopies.find(item => item.id === copy.id), { filter, layout, saved: today }));
      CB.notice('Report changes saved.');
    });
    root.querySelector('#archive-copy')?.addEventListener('click', () => {
      CB.change(next => { next.reportCopies.find(item => item.id === copy.id).archived = !copy.archived; });
      CB.notice(copy.archived ? 'Report restored.' : 'Report archived.');
      CB.go('reports', { tab: copy.archived ? copy.state : 'archived' });
    });
  });
  const chartTabs = [['all', 'All Accounts'], ['asset', 'Assets'], ['liability', 'Liabilities'], ['equity', 'Equity'], ['expense', 'Expenses'], ['income', 'Revenue'], ['archived', 'Archive']];
  const systemAccount = account => account.type === 'bank' || ['receivables', 'payables', 'sales-tax', 'equity'].includes(account.id);
  const journalAccount = account => !account.archived && (account.id === 'equity' || !systemAccount(account));
  function usedAccount(data, id) {
    return data.docs.some(doc => doc.items.some(line => line.accountId === id) && (isTrading(doc) && booked(doc) || creditBooked(doc)))
      || data.transactions.some(tx => tx.accountId === id)
      || data.journals.some(journal => ['posted', 'void'].includes(journal.status) && journal.lines.some(line => line.accountId === id));
  }
  const chartLabel = account => account.tax === undefined || Number(account.tax) === 0 ? 'Tax Exempt (0%)' : `Sales tax (${account.tax}%)`;
  function confirm(root, title, message, action, run) {
    const dialog = root.querySelector('#ledger-confirm');
    dialog.innerHTML = `<form><h2>${e(title)}</h2><p>${e(message)}</p><div class="ledger-footer">${button('Cancel', 'autofocus data-confirm-cancel')}${submit(action)}</div></form>`;
    dialog.querySelector('[data-confirm-cancel]').addEventListener('click', () => dialog.close());
    dialog.querySelector('form').addEventListener('submit', event => { event.preventDefault(); dialog.close(); run(); });
    dialog.showModal();
  }
  const confirmMarkup = '<dialog id="ledger-confirm" aria-label="Confirm change"></dialog>';

  CB.route('chart', (root, route) => {
    const ui = CB.ui;
    const data = CB.data();
    const active = chartTabs.some(([id]) => id === route.params.tab) ? route.params.tab : 'all';
    const archived = active === 'archived';
    const selected = ui.selected ||= new Set();
    const start = fiscalStart(data, today);
    const activity = aggregate(postings(data, today), start);
    const chartHash = href('chart', route.params);
    const accounts = accountsByCode(data);
    const matches = () => {
      const search = (ui.query || '').trim().toLowerCase();
      return accounts.filter(account => !!account.archived === archived && (['all', 'archived'].includes(active) || active === (account.type === 'bank' ? 'asset' : account.type)) && `${account.code} ${account.name} ${account.description || ''}`.toLowerCase().includes(search));
    };
    function table() {
      const shown = matches();
      const content = shown.map((account, index) => {
        const locked = systemAccount(account);
        const cents = natural(account, activity.get(account.id) || 0);
        return `<tr${selected.has(account.id) ? ' class="ledger-selected"' : ''}><td class="ledger-selection">${locked ? '<span title="This system account cannot be archived" tabindex="0" aria-label="System account. Cannot be archived.">Locked</span>' : `<input type="checkbox" aria-label="Select ${e(account.name)}" value="${e(account.id)}" data-chart-select${checked(selected.has(account.id))}>`}</td><td>${e(account.code)}</td><th scope="row">${locked ? e(account.name) : `<a data-ledger-drill id="account-${index}" href="${e(href('account-edit', { id: account.id, return: chartHash }))}">${e(account.name)}</a>`}${account.description ? `<small class="ledger-description">${e(account.description)}</small>` : ''}</th><td>${e(accountTypes[account.type])}</td><td>${e(chartLabel(account))}</td><td class="hid-worklist-hid-worklist-number"><a data-ledger-drill id="chart-balance-${index}" href="${e(href('report', { name: 'transactions', account: account.id, from: start, to: today, basis: 'accrual', return: chartHash }))}">${money(cents)}</a></td></tr>`;
      }).join('');
      return named(`<table class="hid-worklist-table ledger-table"><thead><tr><th scope="col">Select</th><th scope="col" aria-sort="ascending">Code ↑</th><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Tax Rate</th><th scope="col" class="hid-worklist-hid-worklist-number">YTD</th></tr></thead><tbody>${content || '<tr><td colspan="6" class="ledger-empty">No accounts match your search.</td></tr>'}</tbody></table>`, 'Chart of accounts');
    }
    page(root, `${heading('Chart of accounts', 'Accounting')}<div class="ledger-body"><div class="ledger-tools">${link('account-edit', { return: chartHash }, 'Add Account', 'button primary')}${button('Export CSV', 'id="export-chart"')}${link('settings', { section: 'accounting' }, 'Financial settings', 'button')}</div>${tabs(chartTabs, active, 'chart')}<div class="ledger-tools ledger-split-tools"><div>${button(archived ? 'Restore' : 'Archive', 'id="chart-action"')} <span id="chart-selection" class="muted"></span></div><form id="chart-search" class="ledger-tools">${field('Search accounts', 'query', ui.query, 'search')}${submit('Search')}</form></div><div id="chart-results">${table()}</div></div>${confirmMarkup}`);
    const action = root.querySelector('#chart-action');
    const chosen = () => matches().filter(account => !systemAccount(account) && selected.has(account.id));
    function updateSelection() {
      const count = chosen().length;
      action.disabled = !count;
      root.querySelector('#chart-selection').textContent = count ? `${count} account${count === 1 ? '' : 's'} selected` : 'No accounts selected';
    }
    function bindResults() {
      root.querySelectorAll('[data-chart-select]').forEach(control => control.addEventListener('change', () => {
        if (control.checked) selected.add(control.value);
        else selected.delete(control.value);
        control.closest('tr').classList.toggle('ledger-selected', control.checked);
        updateSelection();
      }));
      updateSelection();
      bindDrills(root, chartHash);
    }
    bindResults();
    root.querySelector('#chart-search').addEventListener('submit', event => {
      event.preventDefault();
      ui.query = event.currentTarget.elements.query.value;
      selected.clear();
      root.querySelector('#chart-results').innerHTML = table();
      bindResults();
    });
    action.addEventListener('click', () => {
      const records = chosen();
      const verb = archived ? 'Restore' : 'Archive';
      confirm(root, `${verb} ${records.length === 1 ? records[0].name : `${records.length} accounts`}?`, archived ? 'Restored accounts will be available for new entries and retain their posting history.' : 'Archived accounts are removed from new entry lists. Existing postings and report totals are unchanged.', verb, () => {
        const ids = new Set(records.map(account => account.id));
        CB.change(next => { for (const account of next.accounts) if (ids.has(account.id)) account.archived = !archived; });
        selected.clear();
        CB.notice(`${archived ? 'Restored' : 'Archived'} ${records.length === 1 ? accountLabel(records[0]) : `${records.length} accounts`}.`);
        CB.render('#chart-action');
      });
    });
    root.querySelector('#export-chart').addEventListener('click', () => downloadCsv('chart-of-accounts', [sheetTable(['Code', 'Name', 'Type', 'Tax Rate', 'YTD'].map(label => headerCell(label)), matches().map(account => row(cell(account.code), cell(account.name), cell(accountTypes[account.type]), cell(chartLabel(account)), amount(natural(account, activity.get(account.id) || 0)))), 'Chart of accounts')]));
  });

  CB.route('account-edit', (root, { params }) => {
    const data = CB.data();
    const account = data.accounts.find(item => item.id === params.id);
    const destination = validReturn(params.return) ? params.return : href('chart');
    const trail = backLink(destination, 'Chart of accounts');
    if (params.id && !account || account && systemAccount(account)) {
      page(root, `${heading('Account unavailable', trail)}<div class="ledger-body">${empty(account ? 'This system account cannot be edited.' : 'This account does not exist in this organization.')}</div>`);
      return;
    }
    const ui = CB.ui;
    const edit = ui.account ||= { type: account?.type || 'expense', code: account?.code || '', name: account?.name || '', description: account?.description || '', tax: account?.tax || '0', watchlist: !!account?.watchlist };
    const typeLocked = account && usedAccount(data, account.id);
    const types = Object.entries(accountTypes).filter(([type]) => type !== 'bank');
    const explanations = { asset: 'Shown under Assets on the Balance Sheet.', liability: 'Shown under Liabilities on the Balance Sheet.', equity: 'Shown under Equity on the Balance Sheet.', income: 'Shown under Trading income on the Income Statement.', expense: 'Shown under Operating expenses on the Income Statement.' };
    page(root, `${heading(account ? 'Edit Account' : 'Add Account', trail)}<form id="account-form" class="ledger-body ledger-form-sheet" novalidate><div class="ledger-account-fields"><div>${typeLocked ? `<p><strong>Account Type</strong><br>${e(accountTypes[account.type])}</p><p class="muted">The account type is fixed because this account has postings.</p>` : select('Account Type', 'type', types, edit.type)}${field('Code', 'code', edit.code, 'text', 'required maxlength="20"')}${field('Name', 'name', edit.name, 'text', 'required maxlength="100"')}<label>Description (optional)<textarea name="description" rows="3" maxlength="250">${e(edit.description)}</textarea></label>${field('Default tax rate (%)', 'tax', edit.tax, 'text', 'inputmode="decimal"')}${toggle('Show on Dashboard Watchlist', 'watchlist', edit.watchlist)}</div><aside class="ledger-note"><strong>Account type</strong><p id="account-type-help">${e(explanations[edit.type])}</p></aside></div><p id="account-error" class="ledger-error" role="alert" hidden></p><footer class="ledger-footer">${button('Cancel', 'id="cancel-account"')}${submit('Save')}</footer></form>`);
    const form = root.querySelector('#account-form');
    form.addEventListener('input', event => {
      const { name, value, type, checked: on } = event.target;
      if (!name) return;
      edit[name] = type === 'checkbox' ? on : value;
      if (name === 'type') root.querySelector('#account-type-help').textContent = explanations[value];
    });
    root.querySelector('#cancel-account').addEventListener('click', () => { delete ui.account; location.hash = destination; });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const code = edit.code.trim();
      const name = edit.name.trim();
      const tax = Number(edit.tax);
      const duplicate = data.accounts.find(item => item.id !== account?.id && item.code.toLowerCase() === code.toLowerCase());
      const error = !code ? ['code', 'Enter an account code.'] : duplicate ? ['code', `Code ${code} is in use by ${duplicate.name}. Enter an unused code.`] : !name ? ['name', 'Enter an account name.'] : !Number.isFinite(tax) || tax < 0 || tax > 100 ? ['tax', 'Enter a tax rate from 0 to 100.'] : null;
      if (error) {
        const alert = root.querySelector('#account-error');
        alert.hidden = false;
        alert.textContent = error[1];
        form.elements[error[0]].focus();
        return;
      }
      CB.change(next => {
        const fields = { type: edit.type, code, name, description: edit.description.trim(), tax, watchlist: edit.watchlist };
        if (account) Object.assign(next.accounts.find(item => item.id === account.id), fields);
        else next.accounts.push({ id: CB.id('account'), ...fields });
      });
      delete ui.account;
      CB.notice(account ? 'Account updated.' : 'Account added.');
      location.hash = destination;
    });
  });

  const journalList = [['narration', 'Narration'], ['status', 'Status'], ['date', 'Date'], ['debit', 'Debit'], ['credit', 'Credit']];
  const journalDetail = [['description', 'Description'], ['account', 'Account'], ['department', 'Department'], ['debit', 'Debit'], ['credit', 'Credit']];
  const journalStatus = { draft: 'Draft', posted: 'Posted', void: 'Voided' };
  const journalTabs = [['all', 'All'], ['draft', 'Draft'], ['posted', 'Posted'], ['void', 'Voided']];
  const debitCredit = new Set(['debit', 'credit']);
  const journalTotals = lines => ({ debit: sum(lines, line => line.debit || 0), credit: sum(lines, line => line.credit || 0) });
  const journalLabel = journal => journal.number || journal.narration;
  const journalDefault = cols => ({ columns: cols.map(([id]) => id), hidden: [], compact: false });

  function journalPreferences(root, key, cols, mandatory, saved) {
    const edit = structuredClone(saved);
    const menu = root.querySelector('#journal-columns');
    const panel = menu.querySelector('.ledger-pop');
    const label = id => cols.find(([name]) => name === id)[1];
    const paint = () => {
      panel.innerHTML = `<h2>Columns</h2><p class="muted">Choose the columns to show or move.</p><ul class="ledger-column-list">${edit.columns.map((id, index) => `<li>${toggle(label(id), id, !edit.hidden.includes(id), disabled(id === mandatory))}<div>${button('↑', `data-move="${id}" data-dir="-1" aria-label="Move ${label(id)} up"${disabled(index === 0)}`)}${button('↓', `data-move="${id}" data-dir="1" aria-label="Move ${label(id)} down"${disabled(index === edit.columns.length - 1)}`)}</div></li>`).join('')}</ul>${toggle('Compact view', 'compact', edit.compact)}<div class="ledger-footer">${button('Reset to default', 'id="journal-columns-reset"')}${button('Save', 'id="journal-columns-save"', 'primary')}</div>`;
      panel.querySelectorAll('[data-move]').forEach(control => control.addEventListener('click', () => {
        const { move, dir } = control.dataset;
        const index = edit.columns.indexOf(move);
        const next = index + Number(dir);
        [edit.columns[index], edit.columns[next]] = [edit.columns[next], edit.columns[index]];
        paint();
        const focus = panel.querySelector(`[data-move="${move}"][data-dir="${dir}"]:enabled`) || panel.querySelector(`[name="${move}"]:enabled`) || panel.querySelector(`[data-move="${move}"]:enabled`);
        focus?.focus();
      }));
      panel.querySelectorAll('input').forEach(input => input.addEventListener('change', () => {
        if (input.name === 'compact') edit.compact = input.checked;
        else if (input.checked) edit.hidden = edit.hidden.filter(id => id !== input.name);
        else edit.hidden.push(input.name);
      }));
      panel.querySelector('#journal-columns-reset').addEventListener('click', () => {
        Object.assign(edit, journalDefault(cols));
        paint();
        panel.querySelector('#journal-columns-reset').focus();
      });
      panel.querySelector('#journal-columns-save').addEventListener('click', () => {
        CB.change(next => { (next.preferences.journalViews ||= {})[key] = edit; });
        CB.render('#journal-columns summary');
      });
    };
    menu.addEventListener('toggle', () => {
      if (!menu.open) {
        Object.assign(edit, structuredClone(saved));
        paint();
      }
    });
    paint();
    closeMenuOnEscape(root);
  }
  const journalColumns = () => dropdown('Columns', '', 'journal-columns');
  const journalView = (data, key, cols) => data.preferences.journalViews?.[key] || journalDefault(cols);
  function journalGrid(cols, config, rows, label) {
    const visible = config.columns.filter(id => !config.hidden.includes(id));
    const headers = visible.map(id => `<th scope="col"${debitCredit.has(id) ? ' class="hid-worklist-hid-worklist-number"' : ''}${id === 'date' ? ' aria-sort="descending"' : ''}>${e(cols.find(([name]) => name === id)[1])}${id === 'date' ? ' ↓' : ''}</th>`).join('');
    const content = rows.map(record => `<tr${record.total ? ' class="ledger-total"' : ''}>${visible.map((id, index) => {
      const tag = index === 0 ? 'th' : 'td';
      return `<${tag}${index === 0 ? ' scope="row"' : ''}${debitCredit.has(id) ? ' class="hid-worklist-hid-worklist-number"' : ''}>${record[id] ?? ''}</${tag}>`;
    }).join('')}</tr>`).join('');
    return named(`<table class="hid-worklist-table ledger-table ledger-journal-grid${config.compact ? ' ledger-compact' : ''}"><thead><tr>${headers}</tr></thead><tbody>${content || `<tr><td class="ledger-empty" colspan="${visible.length}">No entries for the applied filters.</td></tr>`}</tbody></table>`, label);
  }

  CB.route('journals', (root, route) => {
    const ui = CB.ui;
    const data = CB.data();
    const active = journalTabs.some(([id]) => id === route.params.tab) ? route.params.tab : 'all';
    const hash = href('journals', route.params);
    const filters = ui.journalFilters ||= { from: '', to: today, query: '' };
    const draft = ui.journalPending || filters;
    const list = data.journals.filter(item => (active === 'all' || active === item.status) && item.date >= filters.from && item.date <= filters.to && `${item.narration} ${item.number || ''}`.toLowerCase().includes(filters.query.toLowerCase()));
    list.sort((a, b) => b.date.localeCompare(a.date));
    const config = journalView(data, 'list', journalList);
    const rows = list.map((journal, index) => {
      const totals = journalTotals(journal.lines);
      return { narration: `<a data-ledger-drill id="list-journal-${index}" href="${e(href('journal', { id: journal.id, return: hash }))}">${e(journal.narration)}</a>`, status: `<span class="ledger-status${journal.status === 'posted' ? ' is-posted' : ''}">${e(journalStatus[journal.status])}</span>`, date: e(date(journal.date)), debit: money(totals.debit), credit: money(totals.credit) };
    });
    page(root, `${heading('Manual Journals', 'Accounting', link('journal-edit', { return: hash }, 'New Journal', 'button primary'))}<div class="ledger-body">${tabs(journalTabs, active, 'journals')}<div class="ledger-split-tools"><form id="journal-filters" class="ledger-tools" novalidate>${field('Search journals', 'query', draft.query, 'search')}${field('Start date', 'from', draft.from, 'date')}${field('End date', 'to', draft.to, 'date')}${submit('Search')}</form>${journalColumns()}</div><p id="journal-filter-error" class="ledger-error" role="alert" hidden></p>${journalGrid(journalList, config, rows, 'Manual Journals')}</div>`);
    const form = root.querySelector('#journal-filters');
    form.addEventListener('input', () => { ui.journalPending = Object.fromEntries(new FormData(form)); });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const next = Object.fromEntries(new FormData(form));
      if ((next.from && !iso(next.from)) || !iso(next.to) || next.from > next.to) {
        const error = root.querySelector('#journal-filter-error');
        error.textContent = 'Enter a valid end date on or after the start date.';
        error.hidden = false;
        form.elements.to.focus();
        return;
      }
      ui.journalFilters = { ...next, query: next.query.trim() };
      delete ui.journalPending;
      CB.render('#journal-filters button[type=submit]');
    });
    bindDrills(root, hash);
    journalPreferences(root, 'list', journalList, 'narration', config);
  });

  CB.route('journal', (root, { params }) => {
    const data = CB.data();
    const journal = data.journals.find(item => item.id === params.id);
    const destination = validReturn(params.return) ? params.return : href('journals');
    const trail = backLink(destination, params.return?.startsWith('#report') ? 'Return to Account Transactions' : 'Manual Journals');
    if (!journal) { page(root, heading('Manual Journal not found', trail)); return; }
    const config = journalView(data, 'detail', journalDetail);
    const accounts = new Map(data.accounts.map(account => [account.id, account]));
    const totals = journalTotals(journal.lines);
    const rows = journal.lines.map(line => ({ description: e(line.description || '—'), account: e(accountLabel(accounts.get(line.accountId))), department: e(line.department || '—'), debit: line.debit ? money(line.debit) : '—', credit: line.credit ? money(line.credit) : '—' }));
    rows.push({ total: true, description: `Total ${e(data.org.currency)}`, debit: money(totals.debit), credit: money(totals.credit) });
    const editable = journal.status === 'draft';
    const voidable = journal.status === 'posted' && !CB.isLocked(journal.date) && journal.date <= today;
    page(root, `${heading(`Manual Journal${journal.number ? ` ${journal.number}` : ''}`, trail, `<span class="ledger-status${journal.status === 'posted' ? ' is-posted' : ''}">${e(journalStatus[journal.status])}</span>`)}<div class="ledger-body"><div class="bar"><h2>${e(journal.narration)}</h2>${journalColumns()}</div><p class="muted">${e(date(journal.date))} · No tax${journal.showOnCash ? ' · Included in cash basis reports' : ''}${journal.reverseDate ? ` · Auto-reverses ${e(date(journal.reverseDate))}` : ''}${journal.voidedDate ? ` · Voided ${e(date(journal.voidedDate))}` : ''}</p>${journalGrid(journalDetail, config, rows, 'Journal entry lines')}${journal.status === 'posted' ? `<p class="ledger-note is-posted">Posted · Debits and credits total ${money(totals.debit)} ${e(data.org.currency)}.</p>` : ''}<footer class="ledger-footer"><div>${editable ? link('journal-edit', { id: journal.id, return: destination }, 'Edit', 'button primary') : link('report', { name: 'transactions', from: journal.date, to: journal.voidedDate || journal.date, basis: 'accrual' }, 'Account Transactions', 'button')}</div><div>${editable ? button('Delete draft', 'id="delete-journal"') : voidable ? button('Void', 'id="void-journal"') : ''}</div></footer></div>${confirmMarkup}`);
    journalPreferences(root, 'detail', journalDetail, 'account', config);
    root.querySelector('#delete-journal')?.addEventListener('click', () => confirm(root, 'Delete draft journal?', 'The draft will be removed. No accounts have been posted.', 'Delete draft', () => {
      CB.change(next => { next.journals = next.journals.filter(item => item.id !== journal.id); });
      CB.notice('Draft journal deleted.');
      location.hash = destination;
    }));
    root.querySelector('#void-journal')?.addEventListener('click', () => confirm(root, 'Void manual journal?', `This reverses the posting on ${date(today)} and retains the original journal.`, 'Void', () => {
      if (CB.isLocked(journal.date) || CB.isLocked(today)) { CB.notice('The journal falls in a locked period.'); return; }
      CB.change(next => Object.assign(next.journals.find(item => item.id === journal.id), { status: 'void', voidedDate: today }));
      CB.notice('Journal voided.');
      CB.render();
    }));
  });

  const blankLine = () => ({ description: '', accountId: '', department: '', debit: '', credit: '' });
  const amountInput = value => value ? (value / 100).toFixed(2) : '';
  function journalDraft(journal) {
    if (!journal) return { narration: '', date: today, reverseDate: '', showOnCash: false, autofill: true, lines: [blankLine(), blankLine()] };
    const lines = journal.lines.map(line => ({ ...line, department: line.department || '',
      debit: amountInput(line.debit), credit: amountInput(line.credit) }));
    while (lines.length < 2) lines.push(blankLine());
    return { narration: journal.narration, date: journal.date, reverseDate: journal.reverseDate || '',
      showOnCash: !!journal.showOnCash, autofill: journal.autofill ?? true, lines };
  }
  const parseAmount = text => text.trim() ? CB.cents(text) : 0;
  function journalValidation(edit, data, posting) {
    if (!edit.narration.trim()) return { name: 'narration', text: 'Enter a narration for this journal.' };
    if (!iso(edit.date)) return { name: 'date', text: 'Enter a valid journal date.' };
    if (edit.reverseDate && (!iso(edit.reverseDate) || edit.reverseDate <= edit.date)) return { name: 'reverseDate', text: 'The auto-reversing date must be after the journal date.' };
    if (posting && CB.isLocked(edit.date)) return { name: 'date', text: `The period is locked through ${date(data.preferences.accounting.lockDate)}. Choose a later date or save the entry as a draft.` };
    if (posting && edit.reverseDate && CB.isLocked(edit.reverseDate)) return { name: 'reverseDate', text: 'The auto-reversing date falls in a locked period.' };
    const lines = [];
    for (const [index, item] of edit.lines.entries()) {
      const debit = parseAmount(item.debit);
      const credit = parseAmount(item.credit);
      if (!Number.isFinite(debit) || debit < 0) return { name: 'debit', index, text: `Line ${index + 1}: enter a nonnegative debit with at most two decimal places.` };
      if (!Number.isFinite(credit) || credit < 0) return { name: 'credit', index, text: `Line ${index + 1}: enter a nonnegative credit with at most two decimal places.` };
      if (!debit && !credit && !item.accountId && !item.department.trim() && (!item.description.trim() || item.description === edit.narration)) continue;
      if (posting && !data.accounts.some(account => account.id === item.accountId && journalAccount(account))) return { name: 'accountId', index, text: `Line ${index + 1}: choose an active account permitted in manual journals.` };
      if (posting && (!debit && !credit || debit && credit)) return { name: 'debit', index, text: `Line ${index + 1}: enter either a debit or a credit, not both.` };
      lines.push({ ...item, debit, credit, description: item.description.trim() || (edit.autofill ? edit.narration.trim() : ''), department: item.department.trim() });
    }
    const totals = journalTotals(lines);
    if (posting && (lines.length < 2 || totals.debit !== totals.credit || !totals.debit)) return { text: !totals.debit && !totals.credit ? 'Enter at least two balanced journal lines.' : `Total is out by ${money(Math.abs(totals.debit - totals.credit))}. Balance the debits and credits before posting.` };
    return { lines, totals };
  }

  CB.route('journal-edit', (root, { params }) => {
    const data = CB.data();
    const existing = data.journals.find(item => item.id === params.id);
    const destination = validReturn(params.return) ? params.return : href('journals');
    const back = existing ? href('journal', { id: existing.id, return: destination }) : destination;
    if (params.id && existing?.status !== 'draft') { page(root, heading('Journal is not editable', backLink(back, 'Manual Journals'))); return; }
    const ui = CB.ui;
    const edit = ui.journal ||= journalDraft(existing);
    const eligible = accountsByCode(data).filter(journalAccount);
    const lines = edit.lines.map((line, index) => {
      const customAccount = line.accountId && !eligible.some(account => account.id === line.accountId) ? [[line.accountId, `${accountLabel(data.accounts.find(account => account.id === line.accountId))} (Unavailable)`]] : [];
      const label = (key, text) => `name=\"${key}\" data-line=\"${index}\" aria-label=\"${text} line ${index + 1}\"`;
      return `<tr><th scope="row">${index + 1}</th><td><input ${label('description', 'Description')} value="${e(line.description)}" maxlength="200"></td><td><select ${label('accountId', 'Account')}>${options([['', 'Select account'], ...eligible.map(account => [account.id, accountLabel(account)]), ...customAccount], line.accountId)}</select></td><td><input ${label('department', 'Department')} value="${e(line.department)}" maxlength="60"></td><td><input class="hid-worklist-hid-worklist-number" ${label('debit', 'Debit')} inputmode="decimal" value="${e(line.debit)}"></td><td><input class="hid-worklist-hid-worklist-number" ${label('credit', 'Credit')} inputmode="decimal" value="${e(line.credit)}"></td><td class="ledger-row-actions">${button('Copy', `data-copy-line="${index}" aria-label="Copy line ${index + 1}"`)}${button('Delete', `data-delete-line="${index}" aria-label="Delete line ${index + 1}"`)}</td></tr>`;
    }).join('');
    const grid = named(`<table class="hid-worklist-table ledger-table ledger-journal-editor-grid"><thead><tr><th scope="col">Line</th><th scope="col">Description</th><th scope="col">Account</th><th scope="col">Department</th><th scope="col" class="hid-worklist-hid-worklist-number">Debit</th><th scope="col" class="hid-worklist-hid-worklist-number">Credit</th><th scope="col">Row actions</th></tr></thead><tbody>${lines}</tbody></table>`, 'Journal entry lines');
    page(root, `${heading(existing ? 'Edit Manual Journal' : 'New Manual Journal', backLink(back, 'Manual Journals'))}<form class="ledger-body ledger-journal-editor" id="journal-edit-form" novalidate><div class="ledger-tools ledger-journal-fields">${field('Narration', 'narration', edit.narration, 'text', 'maxlength="150" required')}${field('Date', 'date', edit.date, 'date', 'required')}${field('Auto-reversing date (optional)', 'reverseDate', edit.reverseDate, 'date')}<p class="ledger-tax-label"><strong>Tax</strong><br>No tax</p></div><div class="ledger-tools">${toggle('Show journal on cash basis reports', 'showOnCash', edit.showOnCash)}${toggle('Autofill description with journal title', 'autofill', edit.autofill)}</div>${grid}<div class="ledger-tools">${button('Add rows', 'id="journal-add-lines"')}${button('Paste lines', 'id="journal-paste"')}${button('Clear lines', 'id="journal-clear"')}</div><table class="hid-worklist-table ledger-table ledger-amount-box"><thead><tr><th scope="col">${e(data.org.currency)}</th><th scope="col" class="hid-worklist-hid-worklist-number">Debit</th><th scope="col" class="hid-worklist-hid-worklist-number">Credit</th></tr></thead><tbody><tr class="ledger-total"><th scope="row">Total</th><td class="hid-worklist-hid-worklist-number" id="journal-debit"></td><td class="hid-worklist-hid-worklist-number" id="journal-credit"></td></tr></tbody></table><p id="journal-balance" class="ledger-error" hidden></p><p id="journal-lock" class="ledger-note" hidden></p><p id="journal-error" tabindex="-1" class="ledger-error" role="alert" hidden></p><footer class="ledger-footer">${button('Cancel', 'id="journal-cancel"')}<div><button type="submit" class="button" name="intent" value="draft">Save as draft</button><button type="submit" class="button primary" id="journal-post" name="intent" value="post">Post</button></div></footer></form>${confirmMarkup}<dialog id="journal-paste-dialog" aria-label="Paste journal lines"><form><h2>Paste lines</h2><label>Tab-separated values: Description, Account code, Debit, Credit<textarea name="lines" rows="6" autofocus></textarea></label><p class="ledger-error" role="alert" hidden></p><div class="ledger-footer">${button('Cancel', 'id="journal-paste-cancel"')}${submit('Add lines')}</div></form></dialog>`);
    const form = root.querySelector('#journal-edit-form');
    const query = selector => root.querySelector(selector);
    const balance = query('#journal-balance');
    const error = query('#journal-error');
    function focusField(key, index, focus = true) {
      const selector = index === undefined ? `[name="${key}"]:not([data-line])` : `[name="${key}"][data-line="${index}"]`;
      if (focus) query(selector)?.focus();
      return selector;
    }
    function showTotals() {
      const totals = { debit: 0, credit: 0 };
      let invalid = '';
      for (const [index, line] of edit.lines.entries()) {
        for (const side of debitCredit) {
          const cents = parseAmount(line[side]);
          const input = query(focusField(side, index, false));
          if (!Number.isFinite(cents) || cents < 0) {
            invalid ||= `Line ${index + 1}: enter a nonnegative ${side} with at most two decimal places.`;
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-describedby', 'journal-balance');
          } else {
            totals[side] += cents;
            input.removeAttribute('aria-invalid');
            input.removeAttribute('aria-describedby');
          }
        }
      }
      query('#journal-debit').textContent = money(totals.debit);
      query('#journal-credit').textContent = money(totals.credit);
      const difference = totals.debit - totals.credit;
      balance.hidden = !invalid && !difference;
      balance.textContent = invalid || (difference ? `Total is out by ${money(Math.abs(difference))}. ${difference > 0 ? 'Credits' : 'Debits'} are ${money(Math.abs(difference))} less than ${difference > 0 ? 'debits' : 'credits'}.` : '');
      const lock = query('#journal-lock');
      lock.hidden = !CB.isLocked(edit.date);
      lock.textContent = lock.hidden ? '' : `The period is locked through ${date(data.preferences.accounting.lockDate)}. You can save a draft, but cannot post for this date.`;
      query('#journal-post').disabled = !!invalid || !!difference || !lock.hidden;
    }
    showTotals();
    form.addEventListener('input', event => {
      const input = event.target;
      if (!input.name) return;
      const value = input.type === 'checkbox' ? input.checked : input.value;
      const index = input.dataset.line;
      if (index !== undefined) edit.lines[index][input.name] = value;
      else {
        if ((input.name === 'narration' && edit.autofill) || (input.name === 'autofill' && value)) {
          const narration = input.name === 'narration' ? value : edit.narration;
          for (const [rowIndex, line] of edit.lines.entries()) {
            if (line.description && line.description !== edit.narration) continue;
            line.description = narration;
            query(focusField('description', rowIndex, false)).value = narration;
          }
        }
        edit[input.name] = value;
      }
      error.hidden = true;
      showTotals();
    });
    const redraw = index => CB.render(focusField('description', index, false));
    query('#journal-add-lines').addEventListener('click', () => {
      const first = edit.lines.length;
      edit.lines.push(blankLine(), blankLine());
      redraw(first);
    });
    form.querySelectorAll('[data-copy-line]').forEach(control => control.addEventListener('click', () => {
      const index = Number(control.dataset.copyLine);
      edit.lines.splice(index + 1, 0, { ...edit.lines[index] });
      redraw(index + 1);
    }));
    form.querySelectorAll('[data-delete-line]').forEach(control => control.addEventListener('click', () => {
      const index = Number(control.dataset.deleteLine);
      edit.lines.splice(index, 1);
      redraw(Math.min(index, Math.max(0, edit.lines.length - 1)));
    }));
    query('#journal-clear').addEventListener('click', () => confirm(root, 'Clear journal lines?', 'This removes the lines in the editor. The saved journal is not changed.', 'Clear lines', () => { edit.lines = [blankLine(), blankLine()]; redraw(0); }));
    const paste = query('#journal-paste-dialog');
    query('#journal-paste').addEventListener('click', () => dialogOpen(root, 'journal-paste-dialog'));
    query('#journal-paste-cancel').addEventListener('click', () => paste.close());
    paste.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const fields = event.currentTarget.elements.lines.value.split(/\r?\n/).filter(line => line.trim()).map(line => line.split('\t'));
      if (!fields.length) {
        const alert = paste.querySelector('[role=alert]');
        alert.hidden = false;
        alert.textContent = 'Paste at least one journal line.';
        return;
      }
      const added = [];
      for (const [index, [description, code, debit, credit, extra]] of fields.entries()) {
        const account = eligible.find(item => item.code === code?.trim());
        if (!account || debit === undefined || credit === undefined || extra !== undefined || [debit, credit].some(value => !Number.isFinite(parseAmount(value)) || parseAmount(value) < 0)) {
          const alert = paste.querySelector('[role=alert]');
          alert.hidden = false;
          alert.textContent = `Row ${index + 1}: enter four tab-separated fields, an active account code and valid amounts.`;
          return;
        }
        added.push({ ...blankLine(), description, accountId: account.id, debit, credit });
      }
      paste.close();
      const first = edit.lines.length;
      edit.lines.push(...added);
      redraw(first);
    });
    query('#journal-cancel').addEventListener('click', () => {
      const leave = () => { delete ui.journal; location.hash = back; };
      if (JSON.stringify(edit) === JSON.stringify(journalDraft(existing))) leave();
      else confirm(root, 'Discard unsaved changes?', 'The saved journal, if any, will not be changed.', 'Discard', leave);
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const posting = event.submitter?.value === 'post';
      const result = journalValidation(edit, CB.data(), posting);
      if (result.text) {
        error.hidden = false;
        error.textContent = result.text;
        if (result.name) focusField(result.name, result.index);
        else error.focus();
        return;
      }
      const id = existing?.id || CB.id('journal');
      CB.change(next => {
        const record = { id, date: edit.date, narration: edit.narration.trim(), reverseDate: edit.reverseDate, showOnCash: edit.showOnCash, autofill: edit.autofill, lines: result.lines, status: posting ? 'posted' : 'draft' };
        if (existing) Object.assign(next.journals.find(item => item.id === id), record);
        else {
          const number = (next.preferences.journalNumber || 0) + 1;
          next.preferences.journalNumber = number;
          next.journals.push({ ...record, number: `MJ-${String(number).padStart(3, '0')}` });
        }
      });
      delete ui.journal;
      CB.notice(posting ? 'Manual journal posted.' : 'Draft journal saved.');
      CB.go('journal', { id, return: destination });
    });
  });

  window.CashbookLedger = Object.freeze({
    summary(from, to, basis) {
      const data = CB.data();
      const balances = aggregate(postings(data, to, basis || data.preferences.accounting.basis), from);
      const income = sum(data.accounts, account => account.type === 'income' ? -(balances.get(account.id) || 0) : 0);
      const expenses = sum(data.accounts, account => account.type === 'expense' ? balances.get(account.id) || 0 : 0);
      return { income, expenses, net: income - expenses };
    },
    balance(accountId, to = today) {
      const data = CB.data();
      const account = data.accounts.find(item => item.id === accountId);
      return account ? natural(account, sum(postings(data, to), entry => entry.account === accountId ? entry.signed : 0)) : 0;
    },
  });
})();