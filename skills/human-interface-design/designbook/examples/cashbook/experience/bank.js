(() => {
  'use strict';

  const { escape: esc, href, money, date } = CB;
  const tabs = {
    reconcile: 'Reconcile', coding: 'Cash coding',
    statements: 'Bank statements', transactions: 'Account transactions',
  };
  const kinds = { spend: 'Spend money', receive: 'Receive money', transfer: 'Transfer money' };
  const lockMessage = 'This date is locked for accounting changes.';
  const bankHref = (id, tab = 'reconcile', params) => href('bank', { id, tab, ...params });
  const reportHref = bank => href('report', { name: 'bank-reconciliation', bank });
  const bankTxHref = (id, back) => href('bank-transaction', { id, return: back });
  const reportReturn = value => typeof value === 'string' && /^#report\?[^\r\n]*$/.test(value) ? value : undefined;
  const reportCrumb = url => url ? `${link('Back to report', url)} <span aria-hidden="true">/</span> ` : '';
  const link = (text, url, style = '') => `<a${style ? ` class="${style}"` : ''} href="${esc(url)}">${esc(text)}</a>`;
  const button = (text, attrs = '', style = '') => `<button type="button" class="button ${style}" ${attrs}>${esc(text)}</button>`;
  const submit = (text, style = 'primary') => `<button class="button ${style}">${esc(text)}</button>`;
  const selected = (value, other) => value === other ? ' selected' : '';
  const checked = condition => condition ? ' checked' : '';
  const disabled = condition => condition ? ' disabled' : '';
  const option = (value, title, current) => `<option value="${esc(value)}"${selected(value, current)}>${esc(title)}</option>`;
  const lower = value => String(value ?? '').toLowerCase();
  const amount = n => money(Math.abs(n));
  const sums = n => `<td class="hid-worklist-number">${n < 0 ? amount(n) : '—'}</td><td class="hid-worklist-number">${n > 0 ? amount(n) : '—'}</td>`;
  const findBank = (data, id) => data.bankAccounts.find(bank => bank.id === id);
  const statementLink = (data, id) => data.reconciliations.find(item => item.statementId === id);
  const transactionLink = (data, id) => data.reconciliations.find(item => item.transactionIds.includes(id));
  const queue = (data, id) => data.statements.filter(line => line.bankId === id && !line.deleted && !statementLink(data, line.id));
  const chronological = (a, b) => a.date.localeCompare(b.date);
  const lastFirst = (a, b) => chronological(b, a);
  const textMatch = (needle, ...fields) => fields.some(field => lower(field).includes(lower(needle.trim())));
  const searchRecords = (record, query) => textMatch(query, record.payee, record.reference, record.description, record.memo, record.number, amount(record.cents), amount(record.cents).replace(/,/g, ''));
  const fields = form => Object.fromEntries(new FormData(form));
  const tags = { reconciled: 'Reconciled', unreconciled: 'Unreconciled', deleted: 'Deleted' };
  const status = key => `<span class="bank-status ${key}">${tags[key]}</span>`;
  const statementStatus = (data, line) => line.deleted ? 'deleted' : statementLink(data, line.id) ? 'reconciled' : 'unreconciled';
  const transactionStatus = (data, tx) => transactionLink(data, tx.id) ? 'reconciled' : 'unreconciled';
  const label = (text, input) => `<label><span>${text}</span>${input}</label>`;
  const input = (name, value = '', attrs = '') => `<input name="${name}" value="${esc(value)}" ${attrs}>`;
  const select = (name, options, attrs = '') => `<select name="${name}" ${attrs}>${options}</select>`;
  const bankOptions = (data, current, exclude) => data.bankAccounts.filter(bank => bank.id !== exclude).map(bank => option(bank.id, bank.name, current)).join('');
  const chartOptions = (data, current) => option('', 'Select an account', current) + data.accounts.filter(account => account.type !== 'bank' && !account.archived).map(account => option(account.id, `${account.code} – ${account.name}`, current)).join('');
  const contactOptions = (data, current) => option('', 'No contact', current) + data.contacts.filter(contact => !contact.archived).map(contact => option(contact.id, contact.name, current)).join('');
  const table = (name, cols, rows, empty = 'No results match these filters.') => `<div class="hid-worklist-scroll bank-scroll" role="region" tabindex="0" aria-label="${esc(name)}"><table class="hid-worklist-table"><thead><tr>${cols.map(col => `<th scope="col"${['Spent', 'Received', 'Amount', 'Balance'].includes(col) ? ' class="hid-worklist-number"' : ''}>${col}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${cols.length}" class="bank-empty">${esc(empty)}</td></tr>`}</tbody></table></div>`;

  function page(root, title, { crumb = '', actions = '', extra = '', content = '' } = {}) {
    root.dataset.area = 'bank';
    root.innerHTML = `<div class="bank-title"><div class="bank-width">${crumb ? `<div class="bank-crumb">${crumb}</div>` : ''}<div class="bar bank-heading"><h1 tabindex="-1">${title}</h1>${actions ? `<div class="bank-actions">${actions}</div>` : ''}</div>${extra}</div></div><div class="page bank-content">${content}</div>`;
  }

  function missing(root, title, back) {
    page(root, title, { crumb: back, content: '<p>This record is not available in the current organization.</p>' });
  }

  function menu(title, content, cls = '') {
    return `<details class="bank-menu ${cls}"><summary class="button">${esc(title)} <span aria-hidden="true">▾</span></summary><div class="bank-menu-list">${content}</div></details>`;
  }

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const open = event.target.closest?.('.bank-menu[open]');
    if (open) {
      open.open = false;
      open.querySelector('summary').focus();
      event.preventDefault();
    }
  });
  document.addEventListener('click', event => {
    for (const open of document.querySelectorAll('[data-area="bank"] .bank-menu[open]')) {
      if (!open.contains(event.target)) open.open = false;
    }
  });

  function balances(data, bank) {
    const statements = data.statements.filter(line => line.bankId === bank.id && !line.deleted);
    const book = data.transactions.filter(tx => tx.bankId === bank.id).reduce((sum, tx) => sum + tx.cents, bank.opening);
    return {
      statement: statements.reduce((sum, line) => sum + line.cents, bank.opening), book,
      last: statements.reduce((latest, line) => line.date > latest ? line.date : latest, ''),
    };
  }

  function balanceBand(data, bank) {
    const { statement, book, last } = balances(data, bank);
    return `<div class="bank-balances"><div><strong>${money(statement)}</strong><small>Statement balance${last ? ` · ${date(last)}` : ''}</small></div><div><strong>${money(book)}</strong><small>Balance in Xero · ${esc(data.org.currency)}</small></div></div>`;
  }

  function newLinks(data, bank) {
    return Object.entries(kinds).filter(([kind]) => kind !== 'transfer' || data.bankAccounts.length > 1).map(([kind, text]) => link(text, href('bank-create', { kind, bank: bank.id }))).join('');
  }

  function manage(data, bank) {
    return menu('Manage Account', `<strong>Find</strong>${link('Bank statements', bankHref(bank.id, 'statements'))}${link('Account transactions', bankHref(bank.id, 'transactions'))}<strong>New</strong>${newLinks(data, bank)}${link('Import a statement', bankHref(bank.id, 'statements', { import: '1' }))}<strong>Reconcile</strong>${link('Reconcile account', bankHref(bank.id))}${link('Cash coding', bankHref(bank.id, 'coding'))}${link('Reconciliation Report', reportHref(bank.id))}`);
  }

  CB.route('banks', root => {
    const data = CB.data();
    page(root, 'Bank accounts', {
      actions: link('Bank rules', href('bank-rules'), 'button'),
      content: `<div class="bank-account-list">${data.bankAccounts.map(bank => {
        const count = queue(data, bank.id).length;
        return `<article class="bank-account-card"><div class="bar"><h2>${link(bank.name, bankHref(bank.id))}</h2>${manage(data, bank)}</div><small class="muted">${esc(bank.number)} · ${esc(data.org.currency)}</small>${balanceBand(data, bank)}<div class="bank-tools">${link(count ? `Reconcile ${count} ${count === 1 ? 'item' : 'items'}` : 'Reconcile account', bankHref(bank.id), 'button primary')}${link('Import a statement', bankHref(bank.id, 'statements', { import: '1' }), 'button')}</div></article>`;
      }).join('')}</div>`,
    });
  });

  CB.route('bank', (root, { params }) => {
    const data = CB.data();
    const bank = findBank(data, params.id || data.bankAccounts[0]?.id);
    const tab = params.tab || 'reconcile';
    if (!bank || !Object.hasOwn(tabs, tab)) return missing(root, 'Bank workspace not found', link('Bank accounts', href('banks')));
    const count = queue(data, bank.id).length;
    const back = reportReturn(params.return);
    const workspaceHref = (id, key) => esc(bankHref(id, key, { return: back }));
    const accountPicker = data.bankAccounts.length > 1 ? menu(bank.number, data.bankAccounts.map(candidate => `<a href="${workspaceHref(candidate.id, tab)}"${candidate.id === bank.id ? ' aria-current="page"' : ''}>${esc(candidate.name)} <small>${esc(candidate.number)}</small></a>`).join(''), 'bank-picker') : `<small>${esc(bank.number)}</small>`;
    page(root, esc(bank.name), {
      crumb: reportCrumb(back) + link('Bank accounts', href('banks')),
      actions: `${accountPicker}${link('Reconciliation Report', reportHref(bank.id))}${manage(data, bank)}`,
      extra: balanceBand(data, bank) + `<nav class="tabs bank-tabs" aria-label="Bank account workspace">${Object.entries(tabs).map(([key, text]) => `<a href="${workspaceHref(bank.id, key)}"${key === tab ? ' aria-current="page"' : ''}>${text}${key === 'reconcile' ? ` (${count})` : ''}</a>`).join('')}</nav>`,
    });
    bankViews[tab](root.querySelector('.bank-content'), data, bank, params);
  });

  function filterForm(settings, { placeholder, statuses, dateRange = false, compact = false, offered = '' }) {
    return `<form class="bank-filter"><div class="bank-tools">${offered}${label('Search', input('q', settings.q, `type="search" placeholder="${esc(placeholder)}"`))}${submit('Search', '')}<details class="bank-filters"${settings.filterOpen ? ' open' : ''}><summary class="button">Filter</summary><div class="bank-tools">${statuses ? label(statuses.label || 'Status', select('status', Object.entries(statuses.options).map(([value, text]) => option(value, text, settings.status)).join(''))) : ''}${dateRange ? label('From', input('from', settings.from, 'type="date"')) + label('To', input('to', settings.to, 'type="date"')) : ''}${submit('Apply filters', '')}${button('Clear filters', 'data-clear')}</div></details>${compact ? `<label class="bank-check"><input type="checkbox" name="compact"${checked(settings.compact)}> Compact view</label>` : ''}</div><p class="error bank-form-error" role="alert" hidden></p></form>`;
  }

  function bindFilter(root, settings) {
    const form = root.querySelector('.bank-filter');
    const disclosure = form.querySelector('.bank-filters');
    disclosure.addEventListener('toggle', () => { if (disclosure.isConnected) settings.filterOpen = disclosure.open; });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const { compact, ...values } = fields(form);
      if (values.from && values.to && values.from > values.to) return formError(form, 'The end date must be on or after the start date.', 'to');
      Object.assign(settings, values);
      CB.render(event.submitter?.textContent === 'Apply filters' ? '.bank-filter summary' : '.bank-filter [name=q]');
    });
    form.querySelector('[data-clear]').onclick = () => {
      Object.assign(settings, { q: '', status: '', from: '', to: '' });
      CB.render('.bank-filter [name=q]');
    };
    if (form.elements.namedItem('compact')) form.elements.compact.onchange = () => {
      settings.compact = form.elements.compact.checked;
      root.classList.toggle('bank-compact', settings.compact);
    };
  }

  function inFilter(record, settings, state) {
    return (!settings.q || searchRecords(record, settings.q)) && (!settings.from || record.date >= settings.from) &&
      (!settings.to || record.date <= settings.to) && (!settings.status || state === settings.status);
  }

  function formError(form, text, name) {
    const message = form.querySelector('.bank-form-error');
    message.textContent = text;
    message.hidden = false;
    if (name) form.elements.namedItem(name)?.focus();
  }

  function track(form, draft) {
    const store = () => Object.assign(draft, fields(form));
    form.addEventListener('input', store);
    form.addEventListener('change', store);
  }

  function candidates(data, line) {
    const sign = Math.sign(line.cents);
    const txs = data.transactions.filter(tx => tx.bankId === line.bankId && !transactionLink(data, tx.id) && Math.sign(tx.cents) === sign);
    const docs = CB.isLocked(line.date) ? [] : data.docs.flatMap(doc => {
      if (doc.kind !== (sign > 0 ? 'invoice' : 'bill') || CB.docStatus(doc) !== 'awaitingPayment' || doc.date > line.date) return [];
      const cents = Math.min(CB.due(doc), CB.due(doc, line.date)) * sign;
      if (!cents) return [];
      const payee = data.contacts.find(contact => contact.id === doc.contactId)?.name;
      return [{ ...doc, cents, payee, doc }];
    });
    return [...txs, ...docs].sort(chronological);
  }

  function sameReference(line, candidate) {
    const ref = lower(line.reference.trim());
    return ref && (lower(candidate.reference) === ref || lower(candidate.number) === ref);
  }

  function suggested(line, choices) {
    const exact = choices.filter(choice => choice.cents === line.cents && sameReference(line, choice));
    if (exact.length === 1) return exact[0];
    const named = exact.filter(choice => lower(choice.payee) === lower(line.payee));
    return named.length === 1 ? named[0] : null;
  }

  function matchingRule(data, line) {
    return data.rules.find(rule => rule.enabled && (!rule.bankId || rule.bankId === line.bankId) &&
      (!rule.direction || rule.direction === (line.cents < 0 ? 'spend' : 'receive')) &&
      data.accounts.some(account => account.id === rule.accountId && !account.archived) &&
      textMatch(rule.contains, line.payee, line.reference, line.description));
  }

  function possibleTransfers(data, line, other) {
    const unlinked = data.transactions.filter(tx => tx.bankId === line.bankId && tx.cents === line.cents && tx.transferId &&
      !transactionLink(data, tx.id) && data.transactions.some(side => side.transferId === tx.transferId && side.bankId === other));
    const exact = unlinked.filter(tx => sameReference(line, tx));
    return exact.length ? exact : unlinked.filter(tx => tx.date === line.date && (!tx.reference || !line.reference));
  }

  function recordCash(bankId, cents, draft) {
    return {
      id: CB.id('transaction'), bankId, cents, date: draft.date, payee: draft.payee.trim(),
      reference: draft.reference.trim(), accountId: draft.accountId, memo: draft.memo.trim(),
      ...(draft.contactId ? { contactId: draft.contactId } : {}),
    };
  }

  function recordTransfer(bankId, other, cents, draft) {
    const transferId = CB.id('transfer');
    const base = { transferId, date: draft.date, reference: draft.reference.trim(), memo: draft.memo.trim() };
    return [
      { ...base, id: CB.id('transaction'), bankId, cents, payee: other.name },
      { ...base, id: CB.id('transaction'), bankId: other.id, cents: -cents, payee: draft.bankName },
    ];
  }

  function commitMatch(line, selectedRows) {
    CB.change(data => {
      const ids = selectedRows.map(choice => {
        if (!choice.doc) return choice.id;
        const tx = {
          id: CB.id('payment'), bankId: line.bankId, docId: choice.id, contactId: choice.contactId,
          date: line.date, cents: choice.cents, payee: choice.payee || line.payee, reference: choice.reference || choice.number,
        };
        data.transactions.push(tx);
        return tx.id;
      });
      data.reconciliations.push({ statementId: line.id, transactionIds: ids });
    });
  }

  function postAndLink(line, entries, linked = entries[0]) {
    CB.change(data => {
      data.transactions.push(...entries);
      data.reconciliations.push({ statementId: line.id, transactionIds: [linked.id] });
    });
  }

  const lineTitle = line => `bank-line-${line.id}`;
  const lineFocus = line => `#${CSS.escape(lineTitle(line))}`;

  function reconcile(root, data, bank, params) {
    const ui = CB.ui;
    const filter = ui.filter ??= {};
    const drafts = ui.lines ??= {};
    const outstanding = queue(data, bank.id);
    const shown = outstanding.filter(line => inFilter(line, filter, line.cents > 0 ? 'received' : 'spent'));
    const focusLine = shown.find(line => line.id === params.statement);
    if (focusLine && !ui.arrived) {
      ui.active = focusLine.id;
      ui.arrived = true;
      requestAnimationFrame(() => {
        const heading = root.querySelector(lineFocus(focusLine));
        heading?.scrollIntoView({ block: 'nearest' });
        heading?.focus({ preventScroll: true });
      });
    }
    root.classList.toggle('bank-compact', !!filter.compact);
    root.innerHTML = filterForm(filter, { placeholder: 'Payee, amount, reference or description', compact: true, dateRange: true, statuses: { label: 'Money', options: { '': 'Spent and received', spent: 'Spent', received: 'Received' } } }) +
      `<p class="bank-result-count muted">${shown.length} of ${outstanding.length} ${outstanding.length === 1 ? 'item' : 'items'} to reconcile</p><div class="bank-queue">${shown.length ? shown.map(line => {
        const row = drafts[line.id] ??= {};
        const choices = candidates(data, line);
        const suggestion = suggested(line, choices);
        const rule = !suggestion && matchingRule(data, line);
        return queueLine(data, bank, line, row, ui.active === line.id, suggestion, rule);
      }).join('') : `<section class="bank-empty"><h2 id="bank-queue-empty" tabindex="-1">${outstanding.length ? 'No items match these filters' : 'No items to reconcile'}</h2><p>${outstanding.length ? 'Try another search or clear the filters.' : 'All bank statement lines for this account are reconciled.'}</p></section>`}</div>`;
    bindFilter(root, filter);
    function finish(line, note = 'Bank statement line reconciled.') {
      delete drafts[line.id];
      ui.active = undefined;
      const index = shown.indexOf(line);
      const next = shown[index + 1] || shown[index - 1];
      CB.render();
      const main = document.getElementById('main');
      const target = main.querySelector(next ? lineFocus(next) : '#bank-queue-empty');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'nearest' });
      CB.notice(note);
    }
    for (const article of root.querySelectorAll('.bank-line')) {
      const line = shown.find(item => item.id === article.dataset.line);
      const row = drafts[line.id];
      const matchChoices = candidates(data, line);
      for (const control of article.querySelectorAll('[data-mode]')) control.onclick = () => {
        ui.active = line.id;
        row.mode = control.dataset.mode;
        CB.render(`.bank-line[data-line="${CSS.escape(line.id)}"] [data-mode="${row.mode}"]`);
      };
      const finder = article.querySelector('[data-find]');
      if (finder) finder.onclick = () => {
        ui.active = line.id;
        row.mode = 'match';
        row.sheet = true;
        CB.render('.bank-match-search [name=q]');
      };
      const quick = article.querySelector('[data-quick]');
      if (quick) quick.onclick = () => {
        const choice = suggested(line, matchChoices);
        if (!choice) return;
        commitMatch(line, [choice]);
        finish(line);
      };
      const acceptRule = article.querySelector('[data-accept-rule]');
      if (acceptRule) acceptRule.onclick = () => {
        const rule = matchingRule(data, line);
        const payee = data.contacts.find(contact => contact.id === rule.contactId)?.name || line.payee;
        postAndLink(line, [recordCash(bank.id, line.cents, { ...line, accountId: rule.accountId, contactId: rule.contactId, payee, memo: line.description })]);
        finish(line, `Applied bank rule “${rule.name}” and reconciled the line.`);
      };
      if (ui.active !== line.id) continue;
      const sheet = article.querySelector('.bank-worksheet');
      if (sheet) bindWorksheet(sheet, line, row, matchChoices, finish);
      const form = article.querySelector('.bank-mode-form');
      if (form) bindLineForm(form, line, row, data, bank, finish);
    }
  }

  function queueLine(data, bank, line, row, active, suggestion, rule) {
    const mode = active ? row.mode || 'match' : 'match';
    const worksheet = active && mode === 'match' && row.sheet;
    const title = lineTitle(line);
    return `<article class="bank-line" data-line="${esc(line.id)}" aria-labelledby="${esc(title)}"><div class="bank-pair"><div class="bank-source"><div class="bank-caption">Bank statement</div><div class="bank-statement-slip"><h2 id="${esc(title)}" tabindex="-1">${esc(line.payee)}</h2><p class="bank-line-ref"><span>${date(line.date)}</span> <b>${esc(line.reference || 'No reference')}</b></p><p class="bank-line-description">${esc(line.description)}</p><dl class="bank-line-amount"><dt>${line.cents < 0 ? 'Spent' : 'Received'}</dt><dd>${amount(line.cents)}</dd></dl>${link('Statement details', bankHref(bank.id, 'statements', { statement: line.id }))}</div></div><div class="bank-destination"><div class="bank-caption">Account transactions</div><div class="bank-pair-content"><div class="bank-modes" role="group" aria-label="Reconciliation choices for ${esc(line.payee)}">${[['match', 'Match'], ['create', 'Create'], ...(data.bankAccounts.length > 1 ? [['transfer', 'Transfer']] : []), ['discuss', 'Discuss']].map(([key, title]) => `<button type="button" data-mode="${key}" aria-pressed="${mode === key}">${title}</button>`).join('')}</div>${mode === 'match' ? matchPane(data, line, worksheet, suggestion, rule) : lineForm(data, bank, line, row, mode)}</div></div></div>${worksheet ? worksheetMarkup(row) : ''}</article>`;
  }

  function matchPane(data, line, sheet, suggestion, rule) {
    if (sheet) return '<div class="bank-selected-at-line"></div>';
    const account = rule && data.accounts.find(item => item.id === rule.accountId);
    const proposed = suggestion ? `<div class="bank-suggestion"><div><strong>${esc(suggestion.payee || line.payee)}</strong><small>${esc(suggestion.number || suggestion.reference || 'No reference')} · ${date(suggestion.date)}</small></div><strong class="hid-worklist-number">${amount(suggestion.cents)}</strong></div>` : rule ? `<div class="bank-suggestion"><div><strong>Bank rule: ${esc(rule.name)}</strong><small>Code to ${esc(account?.name)}</small></div><strong class="hid-worklist-number">${amount(line.cents)}</strong></div>` : `<p class="muted">${line.memo ? `Discussion: ${esc(line.memo)}` : 'No suggested match selected'}</p>`;
    const locked = CB.isLocked(line.date);
    return `${proposed}${locked ? `<p class="muted">${lockMessage} Existing entries can still be matched.</p>` : ''}<div class="bank-tools">${suggestion ? button('OK', 'data-quick aria-label="OK, reconcile suggested match"', 'primary') : rule && !locked ? button('Apply rule', 'data-accept-rule', 'primary') : ''}${button('Find & Match', 'data-find')}</div>`;
  }

  function worksheetMarkup(row) {
    return `<section class="bank-worksheet" aria-label="Find and Match"><h3>1. Find &amp; select matching transactions</h3><form class="bank-tools bank-match-search">${label('Search by name or reference', input('q', row.query, 'type="search"'))}${label('Search by amount', input('amount', row.amount, 'inputmode="decimal"'))}${submit('Go', '')}${button('Clear search', 'data-clear-match')}</form><div class="bank-candidates"></div><h3>2. Review your selected transactions</h3><div class="bank-review"></div><h3>3. Check that the totals match</h3><div class="bank-match-totals"><div>Must match <b data-must-match></b></div><div>Selected <b data-selected-total></b></div><strong data-difference></strong><div class="bank-tools">${button('Reconcile', 'data-reconcile disabled', 'primary')}${button('Cancel', 'data-cancel-match')}</div></div></section>`;
  }

  function bindWorksheet(sheet, line, row, choices, finish) {
    const chosen = row.chosen ??= new Set();
    const splits = row.splits ??= new Map();
    const form = sheet.querySelector('form');
    const pane = sheet.closest('.bank-line').querySelector('.bank-selected-at-line');
    const target = sheet.querySelector('.bank-candidates');
    const commit = sheet.querySelector('[data-reconcile]');
    const selection = sheet.querySelector('.bank-review');
    const difference = sheet.querySelector('[data-difference]');
    const targetTotal = Math.abs(line.cents);
    sheet.querySelector('[data-must-match]').textContent = amount(targetTotal);

    const selectedChoices = () => choices.filter(choice => chosen.has(choice.id));

    function allocation(choice) {
      if (!choice.doc || !splits.has(choice.id)) return { cents: choice.cents, error: '' };
      const value = CB.cents(splits.get(choice.id));
      if (!(value > 0)) return { cents: 0, error: 'Enter a positive amount with up to two decimal places.' };
      if (value > Math.abs(choice.cents)) return { cents: 0, error: 'The amount exceeds the balance available on this document.' };
      return { cents: value * Math.sign(choice.cents), error: '' };
    }

    function drawReview() {
      const rows = selectedChoices();
      selection.innerHTML = rows.length ? `<ul>${rows.map(choice => {
        const title = `${choice.payee || line.payee} · ${choice.reference || 'No reference'}${choice.number ? ` · ${choice.number}` : ''}`;
        const identity = `<strong>${esc(title)}</strong><small class="bank-cell-note">${date(choice.date)}</small>`;
        if (!choice.doc) return `<li><span>${identity}</span><b class="hid-worklist-number">${amount(choice.cents)}</b></li>`;
        const id = esc(choice.id);
        const split = splits.has(choice.id);
        return `<li class="bank-split-row" data-split-row="${id}">
          <div>${identity}<small class="bank-cell-note">Available ${amount(choice.cents)}</small></div>
          <div class="bank-tools bank-split-controls">
            ${split ? label(choice.kind === 'bill' ? 'Payment amount' : 'Receipt amount',
              input('allocation', splits.get(choice.id), `inputmode="decimal" aria-describedby="bank-split-${id}-error"`))
              : '<b class="hid-worklist-number" data-allocated></b>'}
            ${button(split ? 'Use full amount' : 'Split', `data-split aria-label="${split ? 'Use full amount for' : 'Split'} ${esc(choice.number)}"`)}
          </div>
          <small class="bank-cell-note" data-split-balance></small>
          <p class="bank-split-error error" id="bank-split-${id}-error" hidden></p>
        </li>`;
      }).join('')}</ul>` : '<p class="muted">No transactions selected.</p>';
      return reviewTotals(rows);
    }

    function reviewTotals(rows = selectedChoices()) {
      let total = 0;
      let invalid = false;
      const applied = rows.map(choice => {
        const { cents, error } = allocation(choice);
        total += cents;
        if (choice.doc) {
          const item = selection.querySelector(`[data-split-row="${CSS.escape(choice.id)}"]`);
          const hint = item.querySelector('.bank-split-error');
          const control = item.querySelector('input');
          const readout = item.querySelector('[data-allocated]');
          if (control) control.setAttribute('aria-invalid', error ? 'true' : 'false');
          if (readout) readout.textContent = `Selected ${amount(cents)}`;
          item.querySelector('[data-split-balance]').textContent = error ? '' : `Remaining due ${amount(Math.abs(choice.cents) - Math.abs(cents))}`;
          hint.textContent = error;
          hint.hidden = !error;
          if (error) invalid = true;
        }
        return cents === choice.cents ? choice : { ...choice, cents };
      });
      const diff = targetTotal - Math.abs(total);
      const balanced = !invalid && diff === 0;
      difference.textContent = invalid ? 'Check split amount' : balanced ? 'Difference 0.00' : `${amount(diff)} ${diff > 0 ? 'short' : 'over'}`;
      difference.className = balanced ? 'bank-status reconciled' : 'bank-status conflict';
      sheet.querySelector('[data-selected-total]').textContent = amount(total);
      pane.innerHTML = rows.length ? `<div class="bank-selected-total"><strong>${rows.length} selected</strong><b class="hid-worklist-number">${amount(total)}</b></div>
        <ul>${applied.map(choice => `<li><span><b>${esc(choice.reference || choice.number || 'No reference')}</b><small>${date(choice.date)}</small></span>
          <b class="hid-worklist-number">${choice.cents ? amount(choice.cents) : '—'}</b></li>`).join('')}</ul>` : '<p class="muted">No transactions selected.</p>';
      if (rows.length && !invalid) {
        const coverage = document.createElement('progress');
        coverage.max = targetTotal;
        coverage.value = Math.abs(total);
        coverage.setAttribute('aria-label', 'Statement amount covered');
        coverage.setAttribute('aria-valuetext', difference.textContent);
        pane.append(coverage);
      }
      if (rows.length) {
        const status = document.createElement('strong');
        status.className = difference.className;
        status.textContent = difference.textContent;
        pane.append(status);
      }
      commit.disabled = !applied.length || !balanced;
      return applied;
    }
    function drawChoices() {
      const visible = choices.filter(choice => (!row.query || textMatch(row.query, choice.payee, choice.reference, choice.number)) && (!row.amount || amount(choice.cents).replace(/,/g, '').includes(row.amount.trim().replace(/[$,]/g, ''))));
      target.classList.toggle('bank-candidates-spent', line.cents < 0);
      target.innerHTML = table('Find & Match candidate transactions', ['Select', 'Date', 'Name', 'Reference', 'Spent', 'Received'], visible.map(choice => {
        const name = esc(choice.payee || line.payee);
        const type = esc(choice.doc ? choice.number : choice.docId ? 'Payment' : choice.transferId ? 'Transfer' : 'Bank transaction');
        return `<tr${chosen.has(choice.id) ? ' class="bank-chosen"' : ''}>
          <td><input type="checkbox" value="${esc(choice.id)}" aria-label="Select ${esc(`${choice.payee || line.payee}, ${choice.reference || 'no reference'}, ${amount(choice.cents)}`)}"${checked(chosen.has(choice.id))}></td>
          <td>${date(choice.date)}</td><td>${name}<small class="bank-cell-note">${type}</small></td>
          <td>${esc(choice.reference || '—')}<small class="bank-cell-note bank-candidate-narrow-name">${name} · ${type}</small></td>
          ${sums(choice.cents)}</tr>`;
      }).join(''), 'No available transactions match your search.');
    }
    function cancel() {
      row.sheet = false;
      row.chosen = new Set();
      splits.clear();
      row.query = '';
      row.amount = '';
      CB.render(`.bank-line[data-line="${CSS.escape(line.id)}"] [data-find]`);
    }
    target.addEventListener('change', event => {
      const control = event.target;
      if (control.checked) chosen.add(control.value);
      else {
        chosen.delete(control.value);
        splits.delete(control.value);
      }
      control.closest('tr').classList.toggle('bank-chosen', control.checked);
      drawReview();
    });
    selection.addEventListener('click', event => {
      const control = event.target.closest('[data-split]');
      if (!control) return;
      const { splitRow: id } = control.closest('[data-split-row]').dataset;
      const rows = selectedChoices();
      const choice = rows.find(item => item.id === id);
      const isSplit = splits.has(id);
      if (isSplit) splits.delete(id);
      else {
        const others = rows.reduce((sum, item) => item.id === id ? sum : sum + Math.abs(allocation(item).cents), 0);
        const remaining = Math.min(Math.abs(choice.cents), targetTotal - others);
        splits.set(id, remaining > 0 ? (remaining / 100).toFixed(2) : '');
      }
      drawReview();
      const next = selection.querySelector(`[data-split-row="${CSS.escape(id)}"] ${isSplit ? '[data-split]' : 'input'}`);
      next.focus();
      if (!isSplit) next.select();
    });
    selection.addEventListener('input', event => {
      const control = event.target;
      if (control.name !== 'allocation') return;
      splits.set(control.closest('[data-split-row]').dataset.splitRow, control.value);
      reviewTotals();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const values = fields(form);
      row.query = values.q;
      row.amount = values.amount;
      drawChoices();
    });
    form.querySelector('[data-clear-match]').onclick = () => {
      form.elements.q.value = row.query = '';
      form.elements.amount.value = row.amount = '';
      drawChoices();
      form.elements.q.focus();
    };
    sheet.closest('.bank-line').onkeydown = event => {
      if (event.key === 'Escape') { event.preventDefault(); cancel(); }
    };
    sheet.querySelector('[data-cancel-match]').onclick = cancel;
    commit.onclick = () => {
      const rows = reviewTotals();
      if (commit.disabled) return;
      commitMatch(line, rows);
      finish(line);
    };
    drawChoices();
    drawReview();
  }

  function lineForm(data, bank, line, row, mode) {
    let body;
    if (mode === 'create') {
      if (CB.isLocked(line.date)) return `<p class="muted">${lockMessage}</p>`;
      const draft = row.create ??= { payee: line.payee, accountId: '', memo: line.description, contactId: data.contacts.find(contact => contact.name === line.payee && !contact.archived)?.id || '' };
      body = `<div class="bank-field-grid">${label('Who', input('payee', draft.payee, 'required'))}${label('Contact', select('contactId', contactOptions(data, draft.contactId)))}${label('What (account)', select('accountId', chartOptions(data, draft.accountId), 'required'))}${label('Why (description)', input('memo', draft.memo))}</div>${submit(line.cents < 0 ? 'Reconcile as spend money' : 'Reconcile as receive money')}`;
    } else if (mode === 'transfer') {
      const other = row.transfer ??= { other: '', memo: line.description };
      body = `${label(line.cents < 0 ? 'Transfer to' : 'Transfer from', select('other', option('', 'Select bank account', other.other) + bankOptions(data, other.other, bank.id), 'required'))}${label('Description', input('memo', other.memo))}<p class="muted bank-transfer-outcome"></p>${submit('Reconcile transfer')}`;
    } else {
      const note = row.discuss ??= { memo: line.memo || '' };
      body = `${label('Note about this bank statement line', `<textarea name="memo" rows="2">${esc(note.memo)}</textarea>`)}${submit('Save note')}`;
    }
    return `<form class="bank-mode-form" data-line-mode="${mode}">${body}</form>`;
  }

  function bindLineForm(form, line, row, data, bank, finish) {
    const mode = form.dataset.lineMode;
    const draft = row[mode];
    track(form, draft);
    const updateTransfer = () => {
      const other = findBank(data, form.elements.other.value);
      const matches = other ? possibleTransfers(data, line, other.id) : [];
      const locked = CB.isLocked(line.date);
      form.querySelector('button').disabled = !other || matches.length > 1 || locked && !matches.length;
      form.querySelector('.bank-transfer-outcome').textContent = !other ? 'Select the other bank account.'
        : matches.length > 1 ? 'Multiple existing transfers could match. Choose the correct one in Find & Match.'
        : matches.length === 1 ? 'An existing transfer matches this line. Its entry will be linked, not recorded again.'
        : locked ? lockMessage : 'Records both sides of a transfer in Xero. No money moves at the bank.';
    };
    if (mode === 'transfer') {
      form.elements.other.addEventListener('change', updateTransfer);
      updateTransfer();
    }
    if (mode === 'create') form.elements.contactId.addEventListener('change', () => {
      const contact = data.contacts.find(item => item.id === form.elements.contactId.value);
      if (contact) form.elements.payee.value = draft.payee = contact.name;
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      Object.assign(draft, fields(form));
      if (mode === 'discuss') {
        CB.change(next => { next.statements.find(item => item.id === line.id).memo = draft.memo.trim(); });
        CB.notice(draft.memo.trim() ? 'Discussion note saved.' : 'Discussion note cleared.');
      } else if (mode === 'create') {
        if (!draft.payee.trim()) {
          form.elements.payee.setCustomValidity('Enter a payee.');
          form.elements.payee.reportValidity();
          form.elements.payee.oninput = () => form.elements.payee.setCustomValidity('');
          return;
        }
        postAndLink(line, [recordCash(bank.id, line.cents, { ...line, ...draft })]);
        finish(line);
      } else {
        const other = findBank(data, draft.other);
        const [existing] = possibleTransfers(data, line, other.id);
        if (existing) postAndLink(line, [], existing);
        else postAndLink(line, recordTransfer(bank.id, other, line.cents, { ...line, ...draft, bankName: bank.name }));
        finish(line, existing ? 'Existing transfer reconciled.' : 'Transfer recorded and statement line reconciled.');
      }
    });
  }

  function coding(root, data, bank) {
    const ui = CB.ui;
    const filter = ui.filter ??= {};
    const drafts = ui.coding ??= {};
    const available = queue(data, bank.id).filter(line => !CB.isLocked(line.date) &&
      !candidates(data, line).some(choice => sameReference(line, choice) || choice.cents === line.cents && lower(choice.payee) === lower(line.payee)) &&
      !/\btransfer\b/i.test(line.description) && !data.bankAccounts.some(account => account.id !== bank.id && possibleTransfers(data, line, account.id).length));
    const shown = available.filter(line => inFilter(line, filter, line.cents > 0 ? 'received' : 'spent')).sort(lastFirst);
    const draftFor = line => drafts[line.id] ??= { accountId: matchingRule(data, line)?.accountId || '', memo: line.description, pick: false };
    root.classList.toggle('bank-compact', !!filter.compact);
    root.innerHTML = `<h2>Cash coding</h2><p class="muted">Match known invoices, bills, transfers and existing transactions in ${link('Reconcile', bankHref(bank.id))} before coding unrecorded cash.</p>${filterForm(filter, { placeholder: 'Search uncoded cash lines', dateRange: true, compact: true })}<form class="bank-code"><div class="bank-tools"><strong data-coding-count></strong>${submit('Save & Reconcile')}</div>${table('Cash coding grid', ['<input type="checkbox" aria-label="Select all displayed cash lines" data-code-all>', 'Date', 'Payee', 'Description', 'Reference', 'Account', 'Spent', 'Received'], shown.map(line => {
      const draft = draftFor(line);
      return `<tr data-code-id="${esc(line.id)}"${draft.pick ? ' class="bank-chosen"' : ''}><td><input type="checkbox" name="pick" aria-label="Select ${esc(line.payee + ' ' + line.reference)}"${checked(draft.pick)}></td><td>${date(line.date)}</td><td>${esc(line.payee)}</td><td>${input('memo', draft.memo, `aria-label="Description for ${esc(line.payee)}"`)}</td><td>${esc(line.reference || '—')}</td><td>${select('accountId', chartOptions(data, draft.accountId), `aria-label="Account for ${esc(line.payee + ' ' + line.reference)}"`)}</td>${sums(line.cents)}</tr>`;
    }).join(''), 'There are no uncoded cash lines to display.')}</form>`;
    bindFilter(root, filter);
    const form = root.querySelector('.bank-code');
    const toggle = form.querySelector('[data-code-all]');
    const selectedLines = () => available.filter(line => drafts[line.id]?.pick);
    const count = form.querySelector('[data-coding-count]');
    const save = form.querySelector('button');
    function review() {
      const picked = selectedLines();
      const missing = picked.filter(line => !data.accounts.some(account => account.id === drafts[line.id].accountId && !account.archived && account.type !== 'bank')).length;
      const shownCount = shown.filter(line => draftFor(line).pick).length;
      const incoming = picked.reduce((sum, line) => sum + Math.max(0, line.cents), 0);
      const outgoing = picked.reduce((sum, line) => sum + Math.max(0, -line.cents), 0);
      toggle.checked = shown.length > 0 && shownCount === shown.length;
      toggle.indeterminate = shownCount > 0 && shownCount !== shown.length;
      toggle.disabled = !shown.length;
      count.textContent = `${picked.length} selected · ${money(outgoing)} spent · ${money(incoming)} received${picked.length > shownCount ? ` · ${picked.length - shownCount} hidden by filters` : ''}${missing ? ` · ${missing} need an account` : ''}`;
      save.disabled = !picked.length || missing > 0;
    }
    function change(event) {
      const control = event.target;
      if (control === toggle) {
        for (const line of shown) draftFor(line).pick = toggle.checked;
        for (const row of form.querySelectorAll('[data-code-id]')) {
          row.querySelector('[name=pick]').checked = toggle.checked;
          row.classList.toggle('bank-chosen', toggle.checked);
        }
      } else {
        const row = control.closest('[data-code-id]');
        if (!row) return;
        const draft = drafts[row.dataset.codeId];
        draft[control.name] = control.name === 'pick' ? control.checked : control.value;
        row.classList.toggle('bank-chosen', draft.pick);
      }
      review();
    }
    form.addEventListener('input', change);
    form.addEventListener('change', change);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (save.disabled) return;
      const picked = selectedLines();
      CB.change(next => {
        for (const line of picked) {
          const rule = matchingRule(data, line);
          const draft = drafts[line.id];
          const contactId = rule?.accountId === draft.accountId ? rule.contactId : '';
          const tx = recordCash(bank.id, line.cents, { ...line, ...draft, contactId });
          next.transactions.push(tx);
          next.reconciliations.push({ statementId: line.id, transactionIds: [tx.id] });
        }
      });
      for (const line of picked) delete drafts[line.id];
      CB.render('.bank-filter [name=q]');
      CB.notice(`${picked.length} ${picked.length === 1 ? 'line' : 'lines'} coded and reconciled.`);
    });
    review();
  }

  function openDialog(anchor, title, body, ready) {
    const dialog = document.createElement('dialog');
    dialog.className = 'bank-dialog';
    dialog.setAttribute('aria-labelledby', 'bank-dialog-title');
    dialog.innerHTML = `<div class="bar bank-dialog-heading"><h2 id="bank-dialog-title">${esc(title)}</h2><button type="button" class="bank-dismiss" aria-label="Close">×</button></div><div class="bank-dialog-body">${body}</div>`;
    dialog.querySelector('.bank-dismiss').onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (anchor?.isConnected) anchor.focus();
    }, { once: true });
    document.querySelector('[data-area="bank"]').append(dialog);
    ready?.(dialog);
    dialog.showModal();
    return dialog;
  }

  function confirm(anchor, title, text, action, run) {
    openDialog(anchor, title, `<p>${esc(text)}</p><form class="bank-tools bank-dialog-actions" method="dialog"><button value="cancel" class="button" autofocus>Cancel</button>${button(action, 'data-confirm', 'primary')}</form>`, dialog => {
      dialog.querySelector('[data-confirm]').onclick = () => {
        dialog.close();
        run();
      };
    });
  }

  function statements(root, data, bank, params) {
    const ui = CB.ui;
    const filter = ui.filter ??= {};
    if (params.statement && !ui.statementInitialized) {
      ui.statement = params.statement;
      ui.statementInitialized = true;
    }
    const all = data.statements.filter(line => line.bankId === bank.id);
    const group = ui.statementGroup && all.find(line => statementGroup(line) === ui.statementGroup);
    const visible = all.filter(line => inFilter(line, filter, statementStatus(data, line)) && (filter.status || !line.deleted)).sort(lastFirst);
    const inspection = all.find(line => line.id === ui.statement);
    const mode = ui.statementMode || 'lines';
    const rows = group ? visible.filter(line => statementGroup(line) === ui.statementGroup) : visible;
    const records = mode === 'lines' ? table('Bank statement lines', ['Date', 'Payee', 'Reference', 'Source', 'Spent', 'Received', 'Status'], rows.map(line => `<tr${inspection?.id === line.id ? ' class="bank-chosen"' : ''}>
      <td>${date(line.date)}</td><td><button type="button" class="bank-inline-link" data-inspect="${esc(line.id)}" aria-expanded="${inspection?.id === line.id}">${esc(line.payee)}</button><small class="bank-cell-note">${esc(line.description)}</small></td>
      <td>${esc(line.reference || '—')}</td><td>${esc(line.source || 'Bank feed')}</td>${sums(line.cents)}<td>${status(statementStatus(data, line))}</td></tr>`).join(''),
      filter.status === 'deleted' ? 'No deleted statement lines.' : 'No bank statement lines match these filters.') : statementSummaries(visible, bank);
    const scope = mode === 'lines' && group ? `<div class="bank-tools bank-statement-scope"><strong tabindex="-1" id="bank-statement-scope">${esc(group.source || 'Bank feed')} · ${rows.length} ${rows.length === 1 ? 'line' : 'lines'}</strong>${button('Show all statement lines', 'data-clear-group')}</div>` : '';
    root.innerHTML = `<div class="bar"><h2>Bank statements</h2><label class="bank-check">${select('view', option('lines', 'Statement lines', mode) + option('summaries', 'Statements', mode), 'aria-label="Statement view"')}</label></div>${filterForm(filter, {
      placeholder: 'Payee, description or reference', offered: button('Import a statement', 'data-import', 'primary'), dateRange: true, statuses: { options: { '': 'All active lines', ...tags } },
    })}${scope}${records}${mode === 'lines' && inspection ? statementDetail(data, bank, inspection) : ''}`;
    bindFilter(root, filter);
    root.querySelector('[name=view]').onchange = event => {
      ui.statementMode = event.target.value;
      CB.render('[name=view]');
    };
    const clearGroup = root.querySelector('[data-clear-group]');
    if (clearGroup) clearGroup.onclick = () => {
      delete ui.statementGroup;
      CB.render('[name=view]');
    };
    const importButton = root.querySelector('[data-import]');
    importButton.onclick = () => importStatement(importButton, bank);
    if (params.import && !ui.importOpened) {
      ui.importOpened = true;
      importStatement(importButton, bank);
    }
    for (const control of root.querySelectorAll('[data-inspect]')) control.onclick = () => {
      ui.statement = ui.statement === control.dataset.inspect ? undefined : control.dataset.inspect;
      CB.render(ui.statement ? '#bank-statement-detail' : `[data-inspect="${CSS.escape(control.dataset.inspect)}"]`);
    };
    for (const control of root.querySelectorAll('[data-import-group]')) control.onclick = () => {
      ui.statementMode = 'lines';
      ui.statementGroup = control.dataset.importGroup;
      ui.statement = undefined;
      CB.render('#bank-statement-scope');
    };
    if (!inspection || mode !== 'lines') return;
    const action = root.querySelector('[data-line-action]');
    action.onclick = () => {
      const restore = inspection.deleted;
      confirm(action, restore ? 'Restore statement line?' : 'Delete statement line?', restore ? `Restore ${inspection.payee} · ${inspection.reference || date(inspection.date)} to ${bank.name}? No accounting transaction will be created.` : `Delete ${inspection.payee} · ${inspection.reference || date(inspection.date)} from ${bank.name}? Any reconciliation link will be cleared. Accounting transactions are kept. You can restore the statement line later.`, restore ? 'Restore' : 'Delete statement line', () => {
        CB.change(next => {
          const line = next.statements.find(item => item.id === inspection.id);
          if (restore) delete line.deleted;
          else {
            line.deleted = true;
            next.reconciliations = next.reconciliations.filter(item => item.statementId !== line.id);
          }
        });
        if (restore && filter.status === 'deleted') filter.status = '';
        if (!restore) filter.status = 'deleted';
        CB.render('#bank-statement-detail');
        CB.notice(restore ? 'Statement line restored.' : 'Statement line deleted. Accounting records were kept.');
      });
    };
  }

  const statementGroup = line => line.importId || 'feed';

  function statementSummaries(lines, bank) {
    const groups = new Map();
    for (const line of lines) {
      const key = statementGroup(line);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(line);
    }
    return table(`${bank.name} statement summary`, ['Statement', 'From', 'To', 'Lines', 'Spent', 'Received'], [...groups.values()].map(group => {
      group.sort(chronological);
      const first = group[0];
      const spent = group.reduce((sum, line) => sum + Math.max(0, -line.cents), 0);
      const received = group.reduce((sum, line) => sum + Math.max(0, line.cents), 0);
      return `<tr><td><button type="button" class="bank-inline-link" data-import-group="${esc(statementGroup(first))}">${esc(first.source || 'Bank feed')}</button></td><td>${date(first.date)}</td><td>${date(group.at(-1).date)}</td><td>${group.length}</td><td class="hid-worklist-number">${money(spent)}</td><td class="hid-worklist-number">${money(received)}</td></tr>`;
    }).join(''), 'No statements match these filters.');
  }

  function statementDetail(data, bank, line) {
    const group = statementLink(data, line.id);
    const related = group?.transactionIds.map(id => data.transactions.find(tx => tx.id === id)).filter(Boolean) || [];
    return `<section class="bank-record" aria-labelledby="bank-statement-detail"><div class="bar"><h2 id="bank-statement-detail" tabindex="-1">Statement line · ${esc(line.payee)}</h2>${status(statementStatus(data, line))}</div><dl class="bank-evidence"><div><dt>Date</dt><dd>${date(line.date)}</dd></div><div><dt>Reference</dt><dd>${esc(line.reference || '—')}</dd></div><div><dt>${line.cents < 0 ? 'Spent' : 'Received'}</dt><dd class="hid-worklist-number">${amount(line.cents)}</dd></div><div><dt>Description</dt><dd>${esc(line.description || '—')}</dd></div><div><dt>Source</dt><dd>${esc(line.source || 'Bank feed')}</dd></div>${line.memo ? `<div><dt>Discussion</dt><dd>${esc(line.memo)}</dd></div>` : ''}</dl>${related.length ? `<h3>Linked account transactions</h3><ul>${related.map(tx => `<li>${link(`${tx.payee} · ${tx.reference || date(tx.date)} · ${amount(tx.cents)}`, bankTxHref(tx.id))}</li>`).join('')}</ul>` : ''}<div class="bank-tools">${!related.length && !line.deleted ? link('Reconcile this line', bankHref(bank.id, 'reconcile', { statement: line.id }), 'button primary') : ''}${button(line.deleted ? 'Restore statement line' : 'Delete statement line', 'data-line-action')}</div></section>`;
  }

  function readCSV(text) {
    const rows = [];
    let row = [], field = '', quoted = false, closed = false;
    for (let index = 0; index < text.length; index++) {
      const char = text[index];
      if (quoted) {
        if (char !== '"') field += char;
        else if (text[index + 1] === '"') { field += char; index++; }
        else { quoted = false; closed = true; }
      } else if (char === ',' || char === '\n' || char === '\r') {
        row.push(field.trim());
        field = '';
        closed = false;
        if (char !== ',') {
          if (char === '\r' && text[index + 1] === '\n') index++;
          if (row.some(Boolean)) rows.push(row);
          row = [];
        }
      } else if (char === '"' && !field && !closed) quoted = true;
      else if (char === '"' || (closed && !/\s/.test(char))) throw new Error('A quoted CSV field is not closed correctly.');
      else if (!closed) field += char;
    }
    if (quoted) throw new Error('A quoted CSV field is not closed correctly.');
    row.push(field.trim());
    if (row.some(Boolean)) rows.push(row);
    return rows;
  }

  function importDate(value) {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) || /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
    if (!parts) return '';
    const [, a, b, c] = parts;
    const iso = a.length === 4 ? value : `${c}-${a.padStart(2, '0')}-${b.padStart(2, '0')}`;
    const parsed = new Date(`${iso}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(iso) ? iso : '';
  }

  function importCents(value) {
    const normalized = value.trim().replace(/^\((.*)\)$/, '-$1').replace(/^(-?)\$/, '$1');
    if (normalized.includes(',') && !/^-?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(normalized)) return NaN;
    return normalized ? CB.cents(normalized.replace(/,/g, '')) : NaN;
  }

  const columnNames = {
    date: ['Date', 'Transaction Date', 'Posting Date', 'Posted Date'],
    payee: ['Payee', 'Name', 'Merchant'],
    description: ['Description', 'Details', 'Memo', 'Narrative'],
    reference: ['Reference', 'Ref', 'Check Number', 'Transaction ID'],
    amount: ['Amount', 'Transaction Amount', 'Net Amount'],
    spent: ['Spent', 'Debit', 'Withdrawal', 'Withdrawals'],
    received: ['Received', 'Credit', 'Deposit', 'Deposits'],
  };
  const columnKey = value => lower(value).replace(/[^a-z0-9]/g, '');
  const statementKey = line => JSON.stringify([line.date, line.cents, lower(line.reference || line.payee || line.description).trim()]);

  function reviewCSV(data, bankId, mapping, rows) {
    const used = new Set(data.statements.filter(line => line.bankId === bankId).map(statementKey));
    return rows.map((row, index) => {
      const get = key => row[mapping[key]] || '';
      const lineDate = importDate(get('date'));
      const rawSpent = get('spent');
      const rawReceived = get('received');
      const spent = rawSpent ? Math.abs(importCents(rawSpent)) : 0;
      const received = rawReceived ? Math.abs(importCents(rawReceived)) : 0;
      const cents = mapping.amount !== '' ? importCents(get('amount')) : received - spent;
      const description = get('description');
      const payee = get('payee') || description;
      const line = { bankId, date: lineDate, payee, reference: get('reference'), description, cents };
      const key = statementKey(line);
      const error = !lineDate ? 'Invalid date' : !payee ? 'Missing payee or description' : !Number.isSafeInteger(cents) || !cents || (mapping.amount === '' && spent && received) ? 'Invalid amount' : used.has(key) ? 'Duplicate statement line' : '';
      if (!error) used.add(key);
      return { line, error, index: index + 2, rawDate: get('date'), rawAmount: get('amount') || rawSpent || rawReceived };
    });
  }

  function importStatement(anchor, bank) {
    openDialog(anchor, 'Import a bank statement', `<p>Import to <strong>${esc(bank.name)} · ${esc(bank.number)}</strong>. A CSV can use a signed Amount column or separate Spent and Received columns.</p><form class="bank-import-file">${label('CSV statement file', '<input type="file" accept=".csv,text/csv" name="statement" required autofocus>')}<p class="error bank-form-error" role="alert" hidden></p><div class="bank-tools">${submit('Upload CSV')}${button('Cancel', 'data-cancel-import')}</div></form><div class="bank-import-stage"></div>`, dialog => {
      const fileForm = dialog.querySelector('.bank-import-file');
      const stage = dialog.querySelector('.bank-import-stage');
      fileForm.querySelector('[data-cancel-import]').onclick = () => dialog.close();
      fileForm.elements.statement.onchange = () => { stage.replaceChildren(); fileForm.querySelector('.bank-form-error').hidden = true; };
      fileForm.onsubmit = async event => {
        event.preventDefault();
        const file = fileForm.elements.statement.files[0];
        if (!file) return;
        stage.replaceChildren();
        fileForm.querySelector('.bank-form-error').hidden = true;
        try {
          const [headers, ...rows] = readCSV((await file.text()).replace(/^\uFEFF/, ''));
          if (!dialog.open || fileForm.elements.statement.files[0] !== file) return;
          if (!headers || !rows.length) return formError(fileForm, 'The CSV must contain a header and at least one statement line.', 'statement');
          mapColumns(stage, headers, rows, file.name, bank, dialog);
        } catch (error) {
          if (dialog.open && fileForm.elements.statement.files[0] === file) formError(fileForm, error.message || 'The CSV could not be read.', 'statement');
        }
      };
    });
  }

  function mapColumns(stage, headers, rows, filename, bank, dialog) {
    stage.innerHTML = `<form class="bank-import-map"><h3 tabindex="-1">Assign CSV columns</h3><div class="bank-field-grid">${Object.entries(columnNames).map(([key, aliases]) => {
      const guess = String(headers.findIndex(header => aliases.some(alias => columnKey(alias) === columnKey(header))));
      return label(aliases[0], select(key, option('', 'Not used', guess) + headers.map((title, index) => option(String(index), title || `Column ${index + 1}`, guess)).join('')));
    }).join('')}</div><p class="error bank-form-error" role="alert" hidden></p>${submit('Review statement')}</form><div class="bank-import-review"></div>`;
    const form = stage.querySelector('form');
    const review = stage.querySelector('.bank-import-review');
    form.querySelector('h3').focus();
    form.onchange = () => review.replaceChildren();
    form.onsubmit = event => {
      event.preventDefault();
      const mapping = fields(form);
      const assigned = Object.values(mapping).filter(value => value !== '');
      if (mapping.date === '') return formError(form, 'Choose the date column.', 'date');
      if (mapping.payee === '' && mapping.description === '') return formError(form, 'Choose a payee or description column.', 'payee');
      if ((mapping.amount === '' && mapping.spent === '' && mapping.received === '') || (mapping.amount !== '' && (mapping.spent !== '' || mapping.received !== ''))) return formError(form, 'Choose either Amount or Spent and Received, not both.', 'amount');
      if (new Set(assigned).size !== assigned.length) return formError(form, 'Use each CSV column only once.');
      form.querySelector('.bank-form-error').hidden = true;
      const preview = reviewCSV(CB.data(), bank.id, mapping, rows);
      const accepted = preview.filter(row => !row.error).length;
      const previewRows = preview.map(({ line, index, error, rawDate, rawAmount }) => `<tr>
        <td>${index}</td><td>${line.date ? date(line.date) : esc(rawDate || '—')}</td>
        <td>${esc(line.payee || '—')}</td><td>${esc(line.reference || '—')}</td>
        <td>${esc(line.description || '—')}</td>
        <td class="hid-worklist-number">${Number.isFinite(line.cents) ? money(line.cents) : esc(rawAmount || '—')}</td>
        <td class="${error ? 'error' : ''}">${esc(error || 'Ready')}</td>
      </tr>`).join('');
      review.innerHTML = `<h3 tabindex="-1">Review ${esc(filename)}</h3>
        <p><strong>${accepted} ready to import</strong> · ${preview.length - accepted} excluded</p>
        ${table('Statement import review', ['Row', 'Date', 'Payee', 'Reference', 'Description', 'Amount', 'Review'], previewRows)}
        <div class="bank-tools bank-dialog-actions">
          ${button(`Import ${accepted} ${accepted === 1 ? 'line' : 'lines'}`, `data-commit-import${disabled(!accepted)}`, 'primary')}
          ${button('Cancel review', 'data-cancel-review')}
        </div>`;
      review.querySelector('h3').focus();
      review.querySelector('[data-cancel-review]').onclick = () => dialog.close();
      review.querySelector('[data-commit-import]').onclick = () => {
        const current = reviewCSV(CB.data(), bank.id, mapping, rows).filter(row => !row.error);
        if (current.length !== accepted) return form.requestSubmit();
        const importId = CB.id('statement-import');
        CB.change(next => {
          for (const { line } of current) next.statements.push({ ...line, id: CB.id('statement'), importId, source: filename });
        });
        const ui = CB.ui;
        ui.statementMode = 'lines';
        ui.statement = undefined;
        delete ui.statementGroup;
        ui.filter = {};
        dialog.close();
        CB.render('[data-import]');
        CB.notice(`${accepted} statement ${accepted === 1 ? 'line' : 'lines'} imported. No account transactions were posted.`);
      };
    };
  }

  function txTitle(tx) {
    return tx.transferId ? `Transfer · ${tx.payee}` : tx.docId ? `${tx.payee} payment` : tx.payee;
  }

  function transactions(root, data, bank) {
    const ui = CB.ui;
    const filter = ui.filter ??= {};
    const relevant = data.transactions.filter(tx => tx.bankId === bank.id);
    const order = ui.order || 'newest';
    const rows = relevant.filter(tx => inFilter(tx, filter, transactionStatus(data, tx))).sort(order === 'newest' ? lastFirst : chronological);
    root.classList.toggle('bank-compact', !!filter.compact);
    root.innerHTML = `<h2>Account transactions</h2>${filterForm(filter, { placeholder: 'Payee, description, reference or amount', offered: menu('New Transaction', newLinks(data, bank)), dateRange: true, compact: true, statuses: { options: { '': 'All transactions', reconciled: 'Reconciled', unreconciled: 'Unreconciled' } } })}${table(`${bank.name} account transactions`, [`<button type="button" class="bank-inline-link" data-date-order aria-label="Date, ${order} first. Reverse sort">Date ${order === 'newest' ? '↓' : '↑'}</button>`, 'Description', 'Reference', 'Spent', 'Received', 'Status'], rows.map(tx => `<tr><td>${date(tx.date)}</td><td>${link(txTitle(tx), bankTxHref(tx.id))}${tx.memo ? `<small class="bank-cell-note">${esc(tx.memo)}</small>` : ''}</td><td>${esc(tx.reference || '—')}</td>${sums(tx.cents)}<td>${status(transactionStatus(data, tx))}</td></tr>`).join(''), 'No account transactions match these filters.')}`;
    bindFilter(root, filter);
    const sort = root.querySelector('[data-date-order]');
    sort.closest('th').setAttribute('aria-sort', order === 'newest' ? 'descending' : 'ascending');
    sort.onclick = () => {
      ui.order = order === 'newest' ? 'oldest' : 'newest';
      CB.render('[data-date-order]');
    };
  }

  CB.route('bank-transaction', (root, { params }) => {
    const data = CB.data();
    const tx = data.transactions.find(transaction => transaction.id === params.id);
    if (!tx) return missing(root, 'Account transaction not found', link('Bank accounts', href('banks')));
    const bank = findBank(data, tx.bankId);
    const group = transactionLink(data, tx.id);
    const line = group && data.statements.find(item => item.id === group.statementId);
    const doc = tx.docId && data.docs.find(item => item.id === tx.docId);
    const account = tx.accountId && data.accounts.find(item => item.id === tx.accountId);
    const counterpart = tx.transferId && data.transactions.find(item => item.transferId === tx.transferId && item.id !== tx.id);
    const back = reportCrumb(reportReturn(params.return));
    const related = group?.transactionIds.filter(id => id !== tx.id).map(id => data.transactions.find(item => item.id === id)).filter(Boolean) || [];
    const mayRemove = !CB.isLocked(tx.date) && !CB.isLocked(counterpart?.date);
    const commands = `${group ? '<button type="button" data-unreconcile>Unreconcile</button>' : ''}${mayRemove ? '<button type="button" data-remove>Remove &amp; Redo</button>' : `<strong>${lockMessage}</strong>`}`;
    page(root, esc(txTitle(tx)), {
      crumb: `${back}${link(bank.name, bankHref(bank.id))} <span aria-hidden="true">/</span> ${link('Account transactions', bankHref(bank.id, 'transactions'))}`,
      actions: `${status(group ? 'reconciled' : 'unreconciled')}${menu('Options', commands, 'bank-options')}`,
      content: `<section class="bank-record"><h2>Account transaction</h2><dl class="bank-evidence"><div><dt>Bank account</dt><dd>${link(bank.name, bankHref(bank.id, 'transactions'))}</dd></div><div><dt>Date</dt><dd>${date(tx.date)}</dd></div><div><dt>Reference</dt><dd>${esc(tx.reference || '—')}</dd></div><div><dt>${tx.cents < 0 ? 'Spent' : 'Received'}</dt><dd class="hid-worklist-number">${amount(tx.cents)} ${esc(data.org.currency)}</dd></div>${account ? `<div><dt>Account</dt><dd>${esc(`${account.code} – ${account.name}`)}</dd></div>` : ''}${doc ? `<div><dt>Source ${doc.kind}</dt><dd>${link(doc.number, href('document', { kind: doc.kind, id: doc.id, return: bankTxHref(tx.id, params.return) }))}</dd></div>` : ''}${counterpart ? `<div><dt>Other side</dt><dd>${link(findBank(data, counterpart.bankId).name, bankTxHref(counterpart.id))}</dd></div>` : ''}${tx.memo ? `<div><dt>Description</dt><dd>${esc(tx.memo)}</dd></div>` : ''}</dl></section><section class="bank-record"><h2>Bank statement link</h2>${line ? `<p>${link(`${line.payee} · ${line.reference || date(line.date)}`, bankHref(bank.id, 'statements', { statement: line.id }))} · ${line.cents < 0 ? 'Spent' : 'Received'} ${amount(line.cents)}</p>${related.length ? `<h3>Other transactions matched to this line</h3><ul>${related.map(item => `<li>${link(`${txTitle(item)} · ${amount(item.cents)}`, bankTxHref(item.id))}</li>`).join('')}</ul>` : ''}` : `<p>This transaction is not linked to a bank statement line.</p>${link('Go to Reconcile', bankHref(bank.id))}`}</section>`,
    });
    const options = root.querySelector('.bank-options');
    const trigger = options.querySelector('summary');
    const unreconcile = options.querySelector('[data-unreconcile]');
    if (unreconcile) unreconcile.onclick = () => {
      options.open = false;
      confirm(trigger, 'Unreconcile this transaction?', `Remove the link between ${tx.payee} · ${tx.reference || date(tx.date)} and statement line ${line?.reference || line?.payee} in ${bank.name}? ${related.length ? 'This releases the whole match, including the other linked transactions. ' : ''}The bank statement line and account transactions will remain.`, 'Unreconcile', () => {
        CB.change(next => { next.reconciliations = next.reconciliations.filter(item => item.statementId !== group.statementId); });
        CB.render('.bank-options summary');
        CB.notice('Unreconciled. The statement line and accounting records were kept.');
      });
    };
    const remove = options.querySelector('[data-remove]');
    if (remove) remove.onclick = () => {
      options.open = false;
      confirm(trigger, 'Remove & Redo this transaction?', `Remove ${tx.payee} · ${tx.reference || date(tx.date)} from ${bank.name}? ${counterpart ? 'Both sides of the transfer will be removed. ' : ''}${group || counterpart && transactionLink(data, counterpart.id) ? 'Linked statement lines stay in the bank and become unreconciled. ' : ''}${doc ? `The payment to ${doc.number} will be removed and its balance recalculated. ` : ''}This is not the same as Unreconcile.`, 'Remove & Redo', () => {
        const removed = new Set(counterpart ? [tx.id, counterpart.id] : [tx.id]);
        CB.change(next => {
          next.transactions = next.transactions.filter(item => !removed.has(item.id));
          next.reconciliations = next.reconciliations.filter(item => !item.transactionIds.some(id => removed.has(id)));
        });
        CB.go('bank', { id: bank.id, tab: group ? 'reconcile' : 'transactions', statement: group?.statementId });
        CB.notice('Account transaction removed. Bank statement records were kept.');
      });
    };
  });

  CB.route('bank-create', (root, { params }) => {
    const data = CB.data();
    const initialBank = findBank(data, params.bank || data.bankAccounts[0]?.id);
    const kind = params.kind || 'spend';
    if (!initialBank || !Object.hasOwn(kinds, kind) || kind === 'transfer' && data.bankAccounts.length < 2) return missing(root, 'Bank transaction form not available', link('Bank accounts', href('banks')));
    const draft = CB.ui.money ??= { bankId: initialBank.id, other: '', date: CB.today, payee: '', reference: '', amount: '', contactId: '', accountId: '', memo: '' };
    const isTransfer = kind === 'transfer';
    page(root, kinds[kind], {
      crumb: `${link('Bank accounts', href('banks'))} <span aria-hidden="true">/</span> ${link('Account transactions', bankHref(initialBank.id, 'transactions'))}`,
      content: `<form class="bank-editor"><div class="bank-field-grid">${label(isTransfer ? 'Transfer from' : 'Bank account', select('bankId', bankOptions(data, draft.bankId)))}${isTransfer ? label('Transfer to', select('other', option('', 'Select a bank account', draft.other) + bankOptions(data, draft.other, draft.bankId), 'required')) : label('Payee', input('payee', draft.payee, 'required'))}${label('Date', input('date', draft.date, 'type="date" required'))}${label('Reference', input('reference', draft.reference))}${label(`Amount (${esc(data.org.currency)})`, input('amount', draft.amount, 'inputmode="decimal" required'))}${isTransfer ? '' : label('Contact', select('contactId', contactOptions(data, draft.contactId))) + label('Account', select('accountId', chartOptions(data, draft.accountId), 'required'))}</div>${label('Description', `<textarea name="memo" rows="3">${esc(draft.memo)}</textarea>`)}${isTransfer ? '<p class="muted">Records both sides of the transfer in Xero. It does not move money at the bank.</p>' : ''}<p class="error bank-form-error" role="alert" hidden></p><div class="bank-tools">${submit('Save')}${link('Cancel', bankHref(initialBank.id, 'transactions'), 'button')}</div></form>`,
    });
    const form = root.querySelector('form');
    track(form, draft);
    form.querySelector('.bank-tools a').onclick = () => { delete CB.ui.money; };
    if (isTransfer) form.elements.bankId.addEventListener('change', () => {
      if (draft.bankId === draft.other) draft.other = '';
      form.elements.other.innerHTML = option('', 'Select a bank account', draft.other) + bankOptions(data, draft.other, draft.bankId);
    });
    else form.elements.contactId.addEventListener('change', () => {
      const contact = data.contacts.find(item => item.id === draft.contactId);
      if (contact) draft.payee = form.elements.payee.value = contact.name;
    });
    form.onsubmit = event => {
      event.preventDefault();
      Object.assign(draft, fields(form));
      if (CB.isLocked(draft.date)) return formError(form, lockMessage, 'date');
      const cents = CB.cents(draft.amount);
      if (!(cents > 0)) return formError(form, 'Enter a positive amount with up to two decimal places.', 'amount');
      if (!isTransfer && !draft.payee.trim()) return formError(form, 'Enter a payee.', 'payee');
      const bank = findBank(data, draft.bankId);
      const entries = isTransfer ? recordTransfer(bank.id, findBank(data, draft.other), -cents, { ...draft, bankName: bank.name }) : [recordCash(bank.id, kind === 'spend' ? -cents : cents, draft)];
      CB.change(next => { next.transactions.push(...entries); });
      delete CB.ui.money;
      CB.go('bank-transaction', { id: entries[0].id });
      CB.notice(`${kinds[kind]} transaction saved.`);
    };
  });

  CB.route('bank-rules', (root, { params }) => {
    const data = CB.data();
    const ui = CB.ui;
    const filter = ui.filter ??= { bank: params.bank || '' };
    const rules = data.rules.filter(rule => (!filter.bank || rule.bankId === filter.bank || !rule.bankId) && (!filter.q || textMatch(filter.q, rule.name, rule.contains)));
    page(root, 'Bank rules', {
      crumb: link('Bank accounts', href('banks')),
      actions: link('Create bank rule', href('bank-rule', { bank: filter.bank }), 'button primary'),
      content: `<p class="muted">Rules are suggested in this order. The first enabled match applies when you confirm it.</p><form class="bank-tools bank-rule-filter">${label('Search', input('q', filter.q, 'type="search" placeholder="Search rules"'))}${label('Bank account', select('bank', option('', 'All accounts', filter.bank) + bankOptions(data, filter.bank)))}${submit('Search', '')}</form>${table('Bank rules', ['Order', 'Rule', 'Bank account', 'Condition', 'Account to code', 'Status', 'Change order'], rules.map(rule => {
        const order = data.rules.indexOf(rule);
        const bank = findBank(data, rule.bankId);
        const account = data.accounts.find(item => item.id === rule.accountId);
        return `<tr><td>${order + 1}</td><td>${link(rule.name, href('bank-rule', { id: rule.id }))}</td><td>${esc(bank?.name || 'All bank accounts')}</td><td>${rule.direction ? `${esc(kinds[rule.direction])} · ` : ''}Contains ${esc(rule.contains)}</td><td>${esc(account?.name || 'Unavailable')}</td><td>${rule.enabled ? 'Enabled' : 'Disabled'}</td><td><div class="bank-tools bank-priority">${button('↑', `data-rule="${esc(rule.id)}" data-move="-1" aria-label="Move ${esc(rule.name)} up"${disabled(order === 0)}`)}${button('↓', `data-rule="${esc(rule.id)}" data-move="1" aria-label="Move ${esc(rule.name)} down"${disabled(order === data.rules.length - 1)}`)}</div></td></tr>`;
      }).join(''), 'No bank rules match these filters.')}`,
    });
    root.querySelector('form').onsubmit = event => {
      event.preventDefault();
      Object.assign(filter, fields(event.currentTarget));
      CB.render('.bank-rule-filter [name=q]');
    };
    for (const control of root.querySelectorAll('[data-move]')) control.onclick = () => {
      const { rule, move } = control.dataset;
      CB.change(next => {
        const from = next.rules.findIndex(item => item.id === rule);
        const to = from + Number(move);
        [next.rules[from], next.rules[to]] = [next.rules[to], next.rules[from]];
      });
      CB.render(`[data-rule="${CSS.escape(rule)}"]:not(:disabled)`);
      CB.notice('Bank rule order updated.');
    };
  });

  CB.route('bank-rule', (root, { params }) => {
    const data = CB.data();
    const existing = params.id && data.rules.find(rule => rule.id === params.id);
    const back = link('Bank rules', href('bank-rules'));
    if (params.id && !existing) return missing(root, 'Bank rule not found', back);
    const defaults = { name: '', bankId: params.bank || '', direction: '', contains: '', accountId: '', contactId: '', enabled: true };
    const draft = CB.ui.rule ??= { ...defaults, ...existing };
    page(root, existing ? esc(existing.name) : 'Create bank rule', {
      crumb: back,
      content: `<form class="bank-editor"><div class="bank-field-grid">${label('Rule name', input('name', draft.name, 'required'))}${label('Bank account', select('bankId', option('', 'All bank accounts', draft.bankId) + bankOptions(data, draft.bankId)))}${label('Money type', select('direction', option('', 'Spent and received', draft.direction) + option('spend', 'Spend money', draft.direction) + option('receive', 'Receive money', draft.direction)))}</div><fieldset><legend>Match a statement line</legend>${label('Payee, description or reference contains', input('contains', draft.contains, 'required'))}</fieldset><fieldset><legend>Code the transaction</legend><div class="bank-field-grid">${label('Account', select('accountId', chartOptions(data, draft.accountId), 'required'))}${label('Contact (optional)', select('contactId', contactOptions(data, draft.contactId)))}</div></fieldset><label class="bank-check"><input type="checkbox" name="enabled"${checked(draft.enabled)}> Enabled</label><p class="muted">Saving or disabling a rule does not change transactions already posted.</p><p class="error bank-form-error" role="alert" hidden></p><div class="bank-tools">${submit('Save')}${link('Cancel', href('bank-rules'), 'button')}${existing ? button('Delete rule', 'data-delete-rule') : ''}</div></form>`,
    });
    const form = root.querySelector('form');
    const readDraft = () => Object.assign(draft, fields(form), { enabled: form.elements.enabled.checked });
    form.addEventListener('input', readDraft);
    form.addEventListener('change', readDraft);
    form.querySelector('.bank-tools a').onclick = () => { delete CB.ui.rule; };
    form.onsubmit = event => {
      event.preventDefault();
      readDraft();
      if (!draft.name.trim()) return formError(form, 'Enter a rule name.', 'name');
      if (!draft.contains.trim()) return formError(form, 'Enter the text to match.', 'contains');
      const rule = { ...draft, id: existing?.id || CB.id('rule'), name: draft.name.trim(), contains: draft.contains.trim() };
      CB.change(next => {
        if (existing) next.rules[next.rules.findIndex(item => item.id === existing.id)] = rule;
        else next.rules.push(rule);
      });
      delete CB.ui.rule;
      CB.go('bank-rules');
      CB.notice(`Bank rule “${rule.name}” saved.`);
    };
    const remove = form.querySelector('[data-delete-rule]');
    if (remove) remove.onclick = () => confirm(remove, 'Delete bank rule?', `Delete “${existing.name}”? Existing transactions will not change.`, 'Delete rule', () => {
      CB.change(next => { next.rules = next.rules.filter(item => item.id !== existing.id); });
      delete CB.ui.rule;
      CB.go('bank-rules');
      CB.notice('Bank rule deleted.');
    });
  });

  const bankViews = { reconcile, coding, statements, transactions };
})();
