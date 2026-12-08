(() => {
  'use strict';

  const { escape: e, href, money, date, today } = CB;
  const modes = {
    invoice: { name: 'Invoice', list: 'invoices', plural: 'Invoices', area: 'sales', prefix: 'INV', contact: 'To', date: 'Issue date', due: 'Due date', account: 'income', tabs: ['draft', 'awaitingApproval', 'awaitingPayment', 'paid'] },
    quote: { name: 'Quote', list: 'quotes', plural: 'Quotes', area: 'sales', prefix: 'QU', contact: 'Customer', date: 'Issue date', due: 'Expiry date', account: 'income', tabs: ['draft', 'sent', 'declined', 'accepted', 'invoiced'] },
    bill: { name: 'Bill', list: 'bills', plural: 'Bills', area: 'purchases', prefix: 'BILL', contact: 'From', date: 'Date', due: 'Due date', account: 'expense', tabs: ['draft', 'awaitingApproval', 'awaitingPayment', 'paid'] },
    order: { name: 'Purchase order', list: 'orders', plural: 'Purchase orders', area: 'purchases', prefix: 'PO', contact: 'Supplier', date: 'Date raised', due: 'Delivery date', account: 'expense', tabs: ['draft', 'awaitingApproval', 'approved', 'billed', 'closed'] },
  };
  const labels = {
    all: 'All', draft: 'Draft', awaitingApproval: 'Awaiting approval', awaitingPayment: 'Awaiting payment',
    overdue: 'Overdue', paid: 'Paid', sent: 'Sent', accepted: 'Accepted', declined: 'Declined',
    invoiced: 'Invoiced', approved: 'Approved', billed: 'Billed', closed: 'Closed', void: 'Voided', credits: 'Credit notes',
    repeating: 'Repeating',
  };
  const areaNames = { sales: 'Sales', purchases: 'Purchases' };
  const edits = new Map();
  const book = () => CB.data();
  const contact = id => book().contacts.find(record => record.id === id);
  const accountName = account => `${account.code} · ${account.name}`;
  const display = doc => doc.kind === 'bill' && doc.reference ? doc.reference : doc.number;
  const isFinancial = kind => kind === 'invoice' || kind === 'bill';
  const isPosted = doc => doc.status === 'awaitingPayment' || doc.status === 'paid';
  const editable = doc => doc.status === 'draft' || doc.status === 'awaitingApproval';
  const statusOf = CB.docStatus;
  const credits = () => book().docs.filter(doc => doc.kind === 'credit');
  const creditKind = note => note.side === 'sales' ? 'invoice' : 'bill';
  const docLink = (doc, back, text = display(doc)) => link(text, 'document', { kind: doc.kind, id: doc.id, return: back });
  const contactLink = id => contact(id) ? link(contact(id).name, 'contact', { id }) : '—';
  const reportLink = kind => link(kind === 'invoice' ? 'Accounts Receivable Aging Summary' : 'Accounts Payable Aging Summary', 'report', { name: kind === 'invoice' ? 'aged-receivables' : 'aged-payables' });
  const history = (doc, text) => (doc.history ??= []).push({ date: today, text });
  const editUrl = (kind, params = {}) => href('document-edit', { ...params, kind });
  const repeatUrl = (kind, params = {}) => href('document-repeat', { ...params, kind });
  const creditUrl = (kind, params = {}) => href('credit-note', { ...params, kind });
  const creditDetailUrl = (id, back, doc) => href('document', { kind: 'credit', id, return: back, doc });
  const page = root => root.querySelector('.trade-page');
  const activeAllocations = note => (note.allocations ?? []).filter(row => !row.reversedDate);
  const routeBack = (value, fallback) => typeof value === 'string' && /^#[\w-]+(?:\?|$)/.test(value) ? value : fallback;
  const follow = url => { window.location.hash = url; };
  const anchor = (text, url, classes = '') => `<a${classes ? ` class="${classes}"` : ''} href="${e(url)}">${e(text)}</a>`;
  function link(text, route, params, classes) { return anchor(text, href(route, params), classes); }
  const button = (text, action, primary = false) => `<button class="button${primary ? ' primary' : ''}" type="button" data-action="${action}">${e(text)}</button>`;
  const option = (value, text, current) => `<option value="${e(value)}"${value === current ? ' selected' : ''}>${e(text)}</option>`;
  const input = (label, name, value, attrs = '') => `<label>${label}<input name="${name}" value="${e(value)}" ${attrs}></label>`;
  const select = (label, name, choices) => `<label>${e(label)}<select name="${name}" aria-label="${e(label)}">${choices}</select></label>`;
  const errorBox = '<p class="trade-error error" role="alert" tabindex="-1" hidden></p>';
  const grouped = (label, items) => `<details class="trade-menu"><summary class="button">${label} <span aria-hidden="true">▾</span></summary><div>${items}</div></details>`;
  const table = (label, head, rows, classes = '') => `<div class="hid-worklist-scroll trade-scroll" tabindex="0" role="region" aria-label="${e(label)}"><table class="hid-worklist-table ${classes}"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const th = (label, numeric = false) => `<th scope="col"${numeric ? ' class="hid-worklist-number"' : ''}>${label}</th>`;
  const td = (value, classes = '') => `<td${classes ? ` class="${classes}"` : ''}>${value}</td>`;
  const amount = (cents, currency = false) => `${currency ? `${book().org.currency} ` : ''}${money(cents)}`;

  function view(root, title, parent, actions, body, classes = '', note = '') {
    root.dataset.area = 'trade';
    root.innerHTML = `<section class="page trade-page ${classes}"><header class="trade-title">${parent ? `<nav class="trade-crumb" aria-label="Breadcrumb">${parent}</nav>` : ''}<div class="bar"><h1 tabindex="-1">${e(title)}</h1>${actions ? `<div class="trade-tools">${actions}</div>` : ''}</div>${note}</header><div class="trade-body">${body}</div></section>`;
    page(root).addEventListener('focusin', ({ target }) => {
      if (target.closest('.trade-line-grid td')) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    page(root).onkeydown = event => {
      if (event.key !== 'Escape') return;
      const menu = page(root).querySelector('.trade-menu[open]');
      if (!menu) return;
      menu.open = false;
      menu.querySelector('summary').focus();
      event.stopPropagation();
    };
  }

  function error(within, message) {
    const target = within.querySelector('.trade-error');
    target.hidden = false;
    target.textContent = message;
    target.focus();
  }

  function modal(root, title, body, commitLabel, commit, opener = document.activeElement) {
    const dialog = document.createElement('dialog');
    dialog.className = 'trade-dialog';
    dialog.setAttribute('aria-labelledby', 'trade-dialog-title');
    dialog.innerHTML = `<form novalidate><h2 id="trade-dialog-title">${e(title)}</h2>${body}${errorBox}<div class="trade-tools trade-dialog-actions">${button(commit ? 'Cancel' : 'Close', 'close')} ${commit ? `<button type="submit" class="button primary">${e(commitLabel)}</button>` : ''}</div></form>`;
    root.append(dialog);
    dialog.querySelector('[data-action="close"]').onclick = () => dialog.close();
    dialog.onclose = () => {
      dialog.remove();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      if (!commit) return;
      const message = commit(new FormData(event.currentTarget), event.currentTarget);
      if (message) error(dialog, message);
      else if (dialog.isConnected) dialog.close();
    };
    dialog.showModal();
    return dialog;
  }

  function overview(root, area) {
    const selling = area === 'sales';
    const main = selling ? 'invoice' : 'bill';
    const secondary = selling ? 'quote' : 'order';
    const docs = book().docs.filter(doc => doc.kind === main);
    const open = docs.filter(doc => statusOf(doc) === 'awaitingPayment');
    const overdue = open.filter(doc => doc.due && doc.due < today);
    const destination = (kind, tab) => href(modes[kind].list, { tab });
    const balances = (records, tab) => `<a class="trade-balance${tab === 'overdue' ? ' overdue' : ''}" href="${destination(main, tab)}"><span>${labels[tab]} <small>(${records.length})</small></span><strong>${amount(records.reduce((sum, doc) => sum + CB.due(doc), 0), true)}</strong></a>`;
    const recent = (selling ? docs.filter(isPosted).sort((a, b) => b.date.localeCompare(a.date)) : open.sort((a, b) => (a.planned || a.due).localeCompare(b.planned || b.due))).slice(0, 5);
    const secondaryDocs = book().docs.filter(doc => doc.kind === secondary);
    const shortcuts = modes[secondary].tabs.map(tab => `<li>${anchor(labels[tab], destination(secondary, tab))}<span>${secondaryDocs.filter(doc => doc.status === tab).length}</span></li>`).join('');
    view(root, `${areaNames[area]} overview`, '', anchor(`New ${modes[main].name.toLowerCase()}`, editUrl(main), 'button primary') + anchor(`New ${modes[secondary].name.toLowerCase()}`, editUrl(secondary), 'button'), `
      <div class="trade-overview ${area}"><section class="trade-queue"><h2>${anchor(modes[main].plural, destination(main))}</h2><div class="trade-balances">${balances(open, 'awaitingPayment')}${balances(overdue, 'overdue')}</div><ul class="trade-queue-links">${['draft', 'awaitingApproval', 'paid'].map(tab => `<li>${anchor(labels[tab], destination(main, tab))}<span>${docs.filter(doc => statusOf(doc) === tab).length}</span></li>`).join('')}</ul></section>
      <section class="trade-queue"><h2>${anchor(modes[secondary].plural, destination(secondary))}</h2><ul class="trade-queue-links">${shortcuts}</ul><div class="trade-related">${selling ? link('Products and services', 'products') : ''}${link(selling ? 'Customers' : 'Suppliers', 'contacts', { tab: selling ? 'customers' : 'suppliers' })}${link(`${areaNames[area]} settings`, 'settings', { section: area })}</div></section></div>
      <section class="trade-recent"><div class="bar"><h2>${selling ? 'Recent invoices' : 'Bills due for payment'}</h2>${reportLink(main)}</div>${table(selling ? 'Recent invoices' : 'Bills due for payment', th(selling ? 'Number' : 'Reference') + th(selling ? 'Customer' : 'Supplier') + th(selling ? 'Date' : 'Due date') + th(selling ? 'Status' : 'Planned date') + th(selling ? 'Total' : 'Due', true), recent.map(doc => `<tr>${td(docLink(doc, href(area)))}${td(contactLink(doc.contactId))}${td(e(date(selling ? doc.date : doc.due)), !selling && doc.due < today ? 'trade-nowrap overdue' : 'trade-nowrap')}${td(selling ? labels[statusOf(doc)] : e(date(doc.planned) || '—'))}${td(amount(selling ? CB.docTotal(doc) : CB.due(doc)), 'hid-worklist-number')}</tr>`).join('') || `<tr><td colspan="5">${selling ? 'No approved invoices yet.' : 'No bills awaiting payment.'}</td></tr>`)}</section>`);
  }

  function queueColumns(kind, tab, back) {
    const mode = modes[kind];
    const columns = {
      number: ['Number', doc => docLink(doc, back)],
      reference: ['Reference', doc => kind === 'bill' ? docLink(doc, back) : e(doc.reference || '—')],
      contact: [kind === 'invoice' ? 'To' : mode.contact, doc => kind === 'bill' ? docLink(doc, back, contact(doc.contactId)?.name || display(doc)) : `${contactLink(doc.contactId)}${doc.title ? `<br><small>${e(doc.title)}</small>` : ''}`],
      date: [mode.date, doc => e(date(doc.date)), 'trade-nowrap'],
      due: [mode.due, doc => `${e(date(doc.due) || '—')}${statusOf(doc) === 'awaitingPayment' && doc.due && doc.due < today ? '<br><small class="overdue">Overdue</small>' : ''}`, 'trade-nowrap'],
      planned: ['Planned date', doc => e(date(doc.planned) || '—'), 'trade-nowrap'],
      paid: ['Paid', doc => amount(CB.paid(doc)), 'hid-worklist-number'],
      dueAmount: ['Due', doc => isPosted(doc) ? amount(CB.due(doc)) : '—', 'hid-worklist-number'],
      credited: ['Credited', doc => amount(CB.allocatedCredit(doc)), 'hid-worklist-number'],
      files: ['Files', doc => doc.attachments?.length || '—', 'hid-worklist-number'],
      total: ['Amount', doc => amount(CB.docTotal(doc)), 'hid-worklist-number'],
      sent: ['Sent', doc => doc.sent ? 'Sent' : '—'],
      status: ['Status', doc => statusBadge(statusOf(doc))],
      quick: ['View', doc => `<button type="button" class="trade-inline" data-quick="${e(doc.id)}" aria-label="Quick View ${e(display(doc))}">Quick View</button>`],
      action: ['Action', doc => statusOf(doc) === 'awaitingPayment' ? link('Make payment', 'document', { kind, id: doc.id, flow: 'payment', return: back }) : '—'],
    };
    const keys = {
      invoice: ['number', 'reference', 'contact', 'date', 'due', 'paid', 'dueAmount', 'sent'],
      bill: ['quick', 'contact', 'reference', 'date', 'due', 'planned', 'paid', 'dueAmount', 'action'],
      quote: ['number', 'reference', 'contact', 'date', 'due', 'status', 'total'],
      order: ['number', 'contact', 'reference', 'date', 'due', 'status', 'sent', 'total', 'files'],
    }[kind];
    if (isFinancial(kind) && ['all', 'void'].includes(tab)) keys.push('status', 'total');
    if (kind === 'bill' && !keys.includes('total')) keys.push('total');
    if (kind === 'bill' && tab === 'all') keys.push('credited', 'files');
    return keys.map(key => [key, ...columns[key]]);
  }

  function queueTabs(route, mode, tabs, current, count, contactId) {
    return `<nav class="tabs trade-tabs" aria-label="${mode.plural} status">${tabs.map(key => {
      const tally = count(key);
      return `<a href="${href(route, { tab: key === 'all' ? undefined : key, contact: contactId })}"${key === current ? ' aria-current="page"' : ''}>${labels[key]}${tally == null ? '' : ` <small>(${tally})</small>`}</a>`;
    }).join('')}</nav>`;
  }

  function queue(root, route, kind) {
    const mode = modes[kind];
    const back = href(route.name, route.params);
    const ui = CB.ui;
    const filterContact = contact(route.params.contact);
    const byContact = doc => !filterContact || doc.contactId === filterContact.id;
    const drafts = book().docs.filter(doc => doc.kind === kind && byContact(doc));
    const creditRows = credits().filter(note => creditKind(note) === kind && byContact(note));
    const tabs = ['all', ...mode.tabs, ...(isFinancial(kind) ? ['overdue', 'repeating', 'credits'] : []), ...(drafts.some(doc => doc.status === 'void') ? ['void'] : [])];
    const tab = route.params.overdue === '1' && isFinancial(kind) ? 'overdue' : tabs.includes(route.params.tab) ? route.params.tab : 'all';
    const filterTab = (doc, key) => key === 'all' || key === 'overdue' && statusOf(doc) === 'awaitingPayment' && doc.due && doc.due < today || statusOf(doc) === key;
    const templates = isFinancial(kind) ? repeatingTemplates(kind).filter(byContact) : [];
    const nav = queueTabs(route.name, mode, tabs, tab, key => {
      if (key === 'repeating') return templates.length;
      if (!['all', 'void', 'credits'].includes(key)) return drafts.filter(doc => filterTab(doc, key)).length;
      return null;
    }, filterContact?.id);
    if (tab === 'repeating') return repeatingQueue(root, route, kind, nav, templates, filterContact);
    const filters = ui.tradeFilters ?? { q: '', start: '', end: '', by: 'date' };
    const creditTab = tab === 'credits';
    const rows = (creditTab ? creditRows : drafts.filter(doc => filterTab(doc, tab))).filter(doc => {
      const text = `${doc.number} ${doc.reference} ${contact(doc.contactId)?.name ?? ''} ${money(CB.docTotal(doc))} ${(CB.docTotal(doc) / 100).toFixed(2)}`.toLowerCase();
      const field = doc[filters.by];
      return text.includes(filters.q.toLowerCase().trim()) && (!filters.start || field && field >= filters.start) && (!filters.end || field && field <= filters.end);
    }).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
    const choices = queueColumns(kind, tab, back);
    const hidden = ui.tradeHidden ?? [];
    const visible = choices.filter(([key]) => !hidden.includes(key));
    const selectRows = isFinancial(kind) && !creditTab;
    const selected = rows.filter(doc => (ui.tradeSelected ?? []).includes(doc.id));
    const retained = [...edits].find(([key, value]) => key.startsWith(`${book().org.id}/${kind}/new/`) && value.dirty && !value.autosaved);
    const context = { return: back, contact: filterContact?.id };
    const queueTools = anchor(`New ${mode.name.toLowerCase()}`, editUrl(kind, context), 'button primary') + (isFinancial(kind) ? anchor('New credit note', creditUrl(kind, context), 'button') : '') + (kind === 'invoice' ? `<button class="button" type="button" data-action="search" aria-expanded="${!!ui.tradeSearch}">Search</button>` : '');
    const columns = ['bill', 'order'].includes(kind) && !creditTab ? grouped('Columns', `<fieldset><legend>Show columns</legend>${choices.filter(([key]) => key !== (kind === 'bill' ? 'reference' : 'number')).map(([key, title]) => `<label><input type="checkbox" data-column="${key}"${hidden.includes(key) ? '' : ' checked'}> ${title}</label>`).join('')}${button('Reset to default', 'reset-columns')}</fieldset>`) : '';
    const search = `<form class="trade-filters" ${kind === 'invoice' && !ui.tradeSearch ? 'hidden' : ''} novalidate>${input('Search', 'q', filters.q, `type="search" placeholder="${e(kind === 'quote' ? 'Contact, amount, reference or quote number' : 'Number, contact, amount or reference')}"`)}${kind === 'quote' ? '' : input('Start date', 'start', filters.start, 'type="date"') + input('End date', 'end', filters.end, 'type="date"') + select('Date type', 'by', option('date', mode.date, filters.by) + (creditTab ? '' : option('due', mode.due, filters.by)))}<div class="trade-tools"><button type="submit" class="button">Filter</button>${button('Clear', 'clear-filters')}${columns}</div>${errorBox}</form>`;
    let head;
    let contents;
    if (creditTab) {
      head = th('Credit note #') + th(mode.contact) + th('Reference') + th('Date') + th('Status') + th('Total', true) + th('Available', true);
      contents = rows.map(note => `<tr>${td(anchor(note.number, creditDetailUrl(note.id, back)))}${td(contactLink(note.contactId))}${td(e(note.reference || '—'))}${td(e(date(note.date)), 'trade-nowrap')}${td(statusBadge(note.status))}${td(amount(CB.docTotal(note)), 'hid-worklist-number')}${td(note.status === 'approved' ? amount(creditAvailable(note)) : '—', 'hid-worklist-number')}</tr>`).join('');
    } else {
      head = `${selectRows ? '<th scope="col"><input type="checkbox" aria-label="Select all visible documents" data-select-all></th>' : ''}${visible.map(([, label, , css]) => th(label, css === 'hid-worklist-number')).join('')}`;
      contents = rows.map(doc => `<tr class="${selected.includes(doc) ? 'trade-selected' : ''}">${selectRows ? td(`<input type="checkbox" data-select="${e(doc.id)}" aria-label="Select ${e(display(doc))}"${selected.includes(doc) ? ' checked' : ''}>`) : ''}${visible.map(([, , cell, css]) => td(cell(doc), css)).join('')}</tr>`).join('');
    }
    const batch = selected.length ? `<div class="trade-batch trade-tools"><strong>${selected.length} selected</strong>${selected.every(doc => statusOf(doc) === 'awaitingPayment') ? button('Record payment', 'batch-payment') : ''}${kind === 'bill' && selected.every(doc => statusOf(doc) === 'awaitingPayment') ? button('Add planned date', 'batch-plan') : ''}${selected.every(doc => doc.status === 'draft') ? button('Delete drafts', 'batch-delete') : ''}${button('Clear selection', 'clear-selection')}</div>` : '';
    const emptySpan = creditTab ? 7 : visible.length + Number(selectRows);
    const quick = kind === 'bill' && rows.find(doc => doc.id === ui.tradeQuick);
    view(root, mode.plural, link(areaNames[mode.area], mode.area), queueTools, `
      ${nav}
      ${filterContact ? `<p class="trade-resume">Showing ${contactLink(filterContact.id)} · ${link('All contacts', route.name, { tab })}</p>` : ''}
      ${retained ? `<p class="trade-resume">${anchor(`Resume unsaved ${mode.name.toLowerCase()}`, retained[1].url)}</p>` : ''}${search}${batch}
      <div class="trade-list-layout${quick ? ' trade-with-quick' : ''}">${table(mode.plural, head, contents || `<tr><td colspan="${emptySpan}">No ${creditTab ? 'credit notes' : mode.plural.toLowerCase()} match this view.</td></tr>`, 'trade-list')}${quick ? quickView(quick, back) : ''}</div><div class="trade-count">${rows.length} ${rows.length === 1 ? 'result' : 'results'}</div>`, `trade-${mode.list}`);
    if (ui.tradeOrigin) {
      const { target, left } = ui.tradeOrigin;
      const grid = root.querySelector('.trade-list-layout .trade-scroll');
      grid.scrollLeft = left;
      [...grid.querySelectorAll('a')].find(anchor => anchor.hash === target)?.focus({ preventScroll: true });
      delete ui.tradeOrigin;
    }
    const focusQuick = id => `button[data-quick="${CSS.escape(id)}"]`;
    const setSelected = ids => { ui.tradeSelected = ids; CB.render(); };
    const searchForm = root.querySelector('.trade-filters');
    searchForm.onsubmit = event => {
      event.preventDefault();
      const next = Object.fromEntries(new FormData(searchForm));
      if (next.start && next.end && next.start > next.end) return error(searchForm, 'Start date must be on or before end date.');
      ui.tradeFilters = { ...filters, ...next };
      CB.render('.trade-filters [type="submit"]');
    };
    const master = root.querySelector('[data-select-all]');
    if (master) {
      master.checked = !!rows.length && selected.length === rows.length;
      master.indeterminate = !!selected.length && !master.checked;
    }
    page(root).onchange = event => {
      const target = event.target;
      if (target.matches('[data-select], [data-select-all]')) {
        const ids = new Set(ui.tradeSelected ?? []);
        for (const id of target.matches('[data-select-all]') ? rows.map(doc => doc.id) : [target.dataset.select]) {
          if (target.checked) ids.add(id); else ids.delete(id);
        }
        ui.tradeSelected = [...ids];
        CB.render(target.matches('[data-select-all]') ? '[data-select-all]' : `[data-select="${CSS.escape(target.dataset.select)}"]`);
      }
      if (target.matches('[data-column]')) {
        ui.tradeHidden = target.checked ? hidden.filter(key => key !== target.dataset.column) : [...hidden, target.dataset.column];
        CB.render();
        const checkbox = root.querySelector(`[data-column="${target.dataset.column}"]`);
        checkbox.closest('details').open = true;
        checkbox.focus();
      }
    };
    page(root).onclick = event => {
      const recordLink = event.target.closest('.trade-list a');
      if (recordLink?.hash.startsWith('#document?')) {
        ui.tradeOrigin = { target: recordLink.hash, left: recordLink.closest('.trade-scroll').scrollLeft };
      }
      const target = event.target.closest('button');
      if (!target) return;
      const actions = {
        search() { ui.tradeSearch = !ui.tradeSearch; CB.render(ui.tradeSearch ? '[name="q"]' : '[data-action="search"]'); },
        'clear-filters'() { delete ui.tradeFilters; CB.render('[name="q"]'); },
        'reset-columns'() { delete ui.tradeHidden; CB.render('.trade-menu summary'); },
        'clear-selection'() { setSelected([]); },
        'close-quick'() { delete ui.tradeQuick; CB.render(focusQuick(quick.id)); },
        'batch-payment'() { paymentDialog(root, selected, () => { delete ui.tradeSelected; CB.render('.trade-title h1'); }); },
        'batch-plan'() {
          modal(root, 'Add planned date', `<p>${selected.length} selected. This changes the plan, not the bank balance.</p>${input('Planned date', 'planned', '', 'type="date"')}`, 'Save planned date', fields => {
            const planned = fields.get('planned');
            if (!planned) return 'Enter a planned payment date.';
            CB.change(data => { for (const doc of data.docs.filter(doc => selected.some(row => row.id === doc.id))) { doc.planned = planned; history(doc, `Payment planned for ${date(planned)}`); } });
            CB.notice('Planned payment date saved.');
            CB.render('[data-action="batch-plan"]');
          });
        },
        'batch-delete'() { deleteDrafts(root, selected, () => { delete ui.tradeSelected; CB.render('[data-select-all]'); }); },
      };
      if (target.dataset.quick) {
        ui.tradeQuick = target.dataset.quick;
        CB.render('[data-action="close-quick"]');
      } else if (target.dataset.action) actions[target.dataset.action]?.();
    };
  }

  function quickView(doc, back) {
    return `<aside class="trade-quick" aria-label="Bill Quick View"><div class="bar"><h2>Quick View</h2>${button('Close', 'close-quick')}</div><p><strong>${e(contact(doc.contactId)?.name)}</strong><br>${e(display(doc))} · ${labels[statusOf(doc)]}</p><dl class="trade-fields">${detailField('Due date', e(date(doc.due) || '—'))}${detailField(isPosted(doc) ? 'Amount due' : 'Total', amount(isPosted(doc) ? CB.due(doc) : CB.docTotal(doc), true))}</dl>${doc.items.map(line => `<p class="trade-quick-line"><span>${e(line.description)}</span><strong>${amount(CB.lineTotal(line))}</strong></p>`).join('')}<div class="trade-tools">${link('Open full bill', 'document', { kind: 'bill', id: doc.id, return: back }, 'button primary')}${statusOf(doc) === 'awaitingPayment' ? link('Make payment', 'document', { kind: 'bill', id: doc.id, return: back, flow: 'payment' }, 'button') : ''}</div></aside>`;
  }

  function nextNumber(kind, notes = false) {
    const prefix = notes ? (kind === 'invoice' ? 'CN' : 'SCN') : modes[kind].prefix;
    const source = notes ? credits() : book().docs;
    let max = 0;
    for (const record of source) {
      if ((notes ? creditKind(record) : record.kind) !== kind || !record.number.startsWith(`${prefix}-`)) continue;
      const number = Number(record.number.slice(prefix.length + 1));
      if (Number.isInteger(number) && number > max) max = number;
    }
    return `${prefix}-${String(max + 1).padStart(4, '0')}`;
  }

  function initialEdit(kind, record, contactId, note) {
    const previous = record ? structuredClone(record) : {
      kind, number: nextNumber(kind, note), contactId: contact(contactId) && !contact(contactId).archived ? contactId : '', reference: '',
      date: today, due: addDays(today, dueDays(kind)), status: 'draft', items: [], history: [], ...(note ? { allocations: [] } : {}),
    };
    return { ...previous, kind, items: previous.items.length ? previous.items.map(line => ({ ...line, qty: line.draftQty ?? String(line.qty), price: line.draftPrice ?? (line.unit / 100).toFixed(2) })) : [blankLine()] };
  }
  const addDays = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
  const dueDays = kind => isFinancial(kind) ? book().preferences[modes[kind].area]?.defaultDueDays ?? 14 : 14;
  const blankLine = () => ({ itemId: '', description: '', qty: '1', price: '', accountId: '' });
  const ownedAccounts = kind => book().accounts.filter(account => account.type === modes[kind].account);
  const selectedAccount = (kind, current) => option('', 'Choose account', current) + ownedAccounts(kind).filter(account => !account.archived || account.id === current).map(account => option(account.id, `${accountName(account)}${account.archived ? ' (archived)' : ''}`, current)).join('');
  const chosenContact = current => option('', 'Select a contact', current) + book().contacts.filter(row => !row.archived || row.id === current).sort((a, b) => a.name.localeCompare(b.name)).map(row => option(row.id, row.name, current)).join('');
  const editKey = (kind, id, contactId, note) => `${book().org.id}/${note ? `credit-${kind}` : kind}/${id || `new/${contactId ?? ''}`}`;

  function editor(root, route, kind, record, note = false) {
    const mode = modes[kind];
    const back = routeBack(route.params.return, record ? (note ? creditDetailUrl(record.id) : href('document', { kind, id: record.id })) : href(mode.list, { tab: note ? 'credits' : undefined }));
    const copied = !record && kind === 'bill' && !note && route.params.copy ? book().docs.find(doc => doc.kind === 'bill' && doc.id === route.params.copy) : undefined;
    const key = editKey(kind, record?.id, copied ? `copy/${copied.id}` : route.params.contact, note);
    let state = edits.get(key);
    if (!state) {
      const work = initialEdit(kind, record, route.params.contact, note);
      if (copied) {
        const original = initialEdit(kind, copied);
        work.contactId = original.contactId;
        work.items = original.items.map(({ sourceLine, ...line }) => line);
        history(work, `Copied from bill ${display(copied)}`);
      }
      if (note && route.params.doc && !record) {
        const source = book().docs.find(doc => doc.id === route.params.doc && doc.kind === kind);
        if (source) work.reference = source.reference || source.number;
      }
      state = { work, url: href(route.name, route.params), dirty: Boolean(copied) };
      edits.set(key, state);
    }
    const { work } = state;
    const legacy = kind === 'bill' && !record && !note;
    const title = note ? `${record ? 'Edit' : 'New'} credit note` : `${record ? 'Edit' : 'New'} ${mode.name.toLowerCase()}`;
    const source = book().docs.find(doc => doc.id === work.sourceId);
    const targets = book().docs.filter(doc => doc.kind === kind && editable(doc));
    const nextBill = record && targets[(targets.findIndex(doc => doc.id === record.id) + 1) % targets.length];
    const next = nextBill && nextBill.id !== record?.id && nextBill;
    const nav = `${link(mode.plural, mode.list)}${source ? ` <span aria-hidden="true">/</span> ${docLink(source)}` : ''}`;
    const save = button(note || legacy ? 'Save as draft' : 'Save & close', 'save');
    const request = isFinancial(kind) || kind === 'order' ? grouped('Save options', button('Submit for approval', 'submit')) : '';
    let commits;
    if (note) commits = save + button('Approve', 'approve', true);
    else if (kind === 'quote') commits = save + button('Send quote', 'send', true);
    else if (kind === 'invoice') commits = button('Preview', 'preview') + save + request + button('Approve & email', 'approve-email', true) + grouped('Approval options', button('Approve', 'approve'));
    else commits = save + request + button(kind === 'bill' && next ? 'Approve & next' : 'Approve', kind === 'bill' && next ? 'approve-next' : 'approve', true) + (kind === 'bill' && next ? grouped('Approval options', button('Approve', 'approve')) : '');
    const copyAction = kind === 'bill' && record && !note ? anchor('Copy bill', editUrl(kind, { copy: record.id, return: href(route.name, route.params) }), 'button') : '';
    const actions = legacy || note ? '' : copyAction + commits;
    const draftMessage = () => state.dirty ? ' · Unsaved changes' : state.autosaved ? ' · Saved' : '';
    const titleNote = `<p class="trade-draft-state">${labels[work.status]} <span data-draft-state>${draftMessage()}</span></p>`;
    const delivery = kind === 'order' && !note ? `<div class="trade-extras">${input('Delivery address', 'deliveryAddress', work.deliveryAddress || '')}<label>Delivery instructions<textarea name="deliveryInstructions" rows="2">${e(work.deliveryInstructions)}</textarea></label></div>` : '';
    const wording = kind === 'quote' && !note ? `<div class="trade-extras">${input('Title', 'title', work.title || '')}<label>Summary<textarea name="summary" rows="2">${e(work.summary)}</textarea></label></div>` : '';
    const terms = kind === 'quote' && !note ? `<label class="trade-terms">Terms<textarea name="terms" rows="2">${e(work.terms)}</textarea></label>` : '';
    const idLabel = note ? 'Credit note #' : `${mode.name} number`;
    const contactLabel = note ? mode.contact : kind === 'invoice' || kind === 'bill' && !legacy ? 'Contact' : mode.contact;
    const extras = !note && kind === 'bill' && !legacy ? input('Planned date', 'planned', work.planned, 'type="date"') : '';
    view(root, title, nav, actions, `<form class="trade-editor" novalidate>
      <div class="trade-fields">${select(contactLabel, 'contactId', chosenContact(work.contactId))}${input(note || legacy ? 'Date' : mode.date, 'date', work.date, 'type="date"')}${note ? '' : input(mode.due, 'due', work.due, 'type="date"')}${extras}${legacy ? '' : input(idLabel, 'number', work.number)}${input('Reference', 'reference', work.reference)}</div>
      ${wording}${delivery}<div class="trade-currency"><strong>${e(book().org.currency)}</strong><span>Amounts are tax exclusive</span></div>
      ${editorGrid(kind, work.items)}<div class="trade-tools trade-row-actions">${button(legacy ? 'Add a new line' : 'Add row', 'add-row')}<label class="button trade-file-button">Attach files<input name="attachments" type="file" multiple accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"></label></div><div data-attachments>${attachmentMarkup(work.attachments, true)}</div>${terms}
      <div class="trade-editor-bottom">${record && kind === 'bill' && !note ? `<p class="trade-original">Original bill total <strong>${amount(CB.docTotal(record), true)}</strong></p>` : ''}${totalsMarkup({ subtotal: 0, tax: 0, total: 0 }, true)}</div>
      ${errorBox}<footer class="trade-editor-footer"><div class="trade-tools">${button('Cancel', 'cancel')}${source ? `<span>Created from ${docLink(source)}</span>` : ''}</div>${legacy || note ? `<div class="trade-tools">${commits}</div>` : ''}</footer></form>`, `trade-document trade-editor-page trade-edit-${note ? 'credit' : kind}${legacy ? ' trade-legacy' : ''}`, titleNote);
    const form = root.querySelector('.trade-editor');
    form.onsubmit = event => event.preventDefault();
    const update = () => updateGrid(form, work.items);
    update();
    if (kind === 'invoice' && !note) alignInvoiceAmounts(form);
    const refreshAttachments = () => { form.querySelector('[data-attachments]').innerHTML = attachmentMarkup(work.attachments, true); };
    const remember = () => {
      state.dirty = true;
      if (!note && kind === 'invoice' && (!record || state.autosaved) && !validateDocument(work, state.autosaved, kind, false, true)) {
        const saved = writeDoc({ ...work, items: draftLines(work.items) }, state.autosaved, false, 'draft', state.autosaved ? '' : 'Draft autosaved');
        state.autosaved = saved.id;
        state.dirty = false;
        edits.set(editKey(kind, saved.id, undefined, false), state);
      }
      const chip = root.querySelector('[data-draft-state]');
      if (chip) chip.textContent = draftMessage();
      update();
    };
    form.oninput = event => {
      const node = event.target;
      if (node.type === 'file') return;
      if (!node.name) return;
      const row = node.closest('[data-line]');
      if (!row) {
        work[node.name] = node.value;
        if (!record && !note && node.name === 'date' && node.value && !state.dueEdited) {
          work.due = addDays(node.value, dueDays(kind));
          form.elements.due.value = work.due;
        }
        if (node.name === 'due') state.dueEdited = true;
      } else changeLine(work.items, row, node);
      remember();
    };
    form.onchange = async event => {
      const picker = event.target;
      if (picker.type !== 'file') return;
      const files = [...picker.files];
      if (!files.length) return;
      picker.disabled = true;
      state.readingFiles = true;
      const added = await importAttachments(files, work.attachments ?? []);
      state.readingFiles = false;
      picker.disabled = false;
      picker.value = '';
      if (typeof added === 'string') {
        if (form.isConnected) error(form, added);
      } else if (edits.get(key) === state) {
        work.attachments = [...(work.attachments ?? []), ...added];
        state.dirty = true;
        if (form.isConnected) { refreshAttachments(); remember(); }
      }
    };
    const clearEdit = () => {
      for (const [editId, value] of edits) if (value === state) edits.delete(editId);
    };
    const finish = (saved, action) => {
      clearEdit();
      CB.notice(`${note ? 'Credit note' : mode.name} ${action === 'draft' ? 'saved as draft' : action === 'awaitingApproval' ? 'submitted for approval' : action === 'sent' ? 'email recorded' : 'approved'}.`);
      if (action === 'awaitingPayment' && next && state.next) follow(editUrl(kind, { id: next.id, return: href(mode.list, { tab: 'awaitingApproval' }) }));
      else if (note) follow(creditDetailUrl(saved.id, record ? route.params.sourceReturn : back, route.params.doc));
      else if (action === 'draft' || action === 'awaitingApproval') follow(record ? back : href(mode.list, { tab: action, contact: route.params.contact }));
      else CB.go('document', { kind, id: saved.id, return: record && back.startsWith('#document?') ? route.params.sourceReturn ?? back : back });
    };
    const commit = (action, { send = false, preview = false, advance = false } = {}) => {
      if (state.readingFiles) return error(form, 'Wait for the selected files to finish loading.');
      if (legacy) work.number = nextNumber(kind);
      const draft = action === 'draft';
      const problem = validateDocument(work, state.autosaved || record?.id, kind, note, draft);
      if (problem) return error(form, problem);
      const prepared = { ...work, number: work.number.trim(), reference: work.reference.trim(), items: draft ? draftLines(work.items) : validLines(work.items) };
      if (preview) return modal(root, `Preview ${mode.name.toLowerCase()}`, `${documentFields(prepared, note)}${readLines(prepared)}${totalsMarkup(getTotals(prepared.items))}`);
      const saveRecord = email => {
        const text = draft ? 'Draft saved' : action === 'awaitingApproval' ? 'Submitted for approval' : action === 'sent' ? '' : 'Approved';
        const saved = writeDoc(prepared, state.autosaved || record?.id, note, action, text, email);
        state.next = advance;
        finish(saved, action);
      };
      const proceed = () => send ? emailDialog(root, prepared, saveRecord, action === 'sent' ? 'Send quote' : 'Approve & email') : saveRecord();
      const duplicate = !draft && kind === 'bill' && !note && prepared.reference && book().docs.find(doc => doc.id !== record?.id && doc.kind === 'bill' && doc.status !== 'void' && doc.contactId === prepared.contactId && doc.reference.toLowerCase() === prepared.reference.toLowerCase());
      if (duplicate) {
        modal(root, 'Review possible duplicate', `<p>${e(contact(duplicate.contactId)?.name)} already has a bill with reference ${e(duplicate.reference)}.</p>${table('Compare bills', th('Bill') + th('Date') + th('Total', true), `<tr>${td(docLink(duplicate, href(route.name, route.params), 'Existing bill'))}${td(e(date(duplicate.date)))}${td(amount(CB.docTotal(duplicate)), 'hid-worklist-number')}</tr><tr>${td('This bill')}${td(e(date(prepared.date)))}${td(amount(CB.docTotal(prepared)), 'hid-worklist-number')}</tr>`)}`, 'Continue with this bill', () => { proceed(); });
      } else proceed();
    };
    page(root).onclick = event => {
      const action = event.target.closest('button')?.dataset.action;
      if (action === 'remove-file') {
        if (state.readingFiles) return error(form, 'Wait for the selected files to finish loading.');
        const target = event.target.closest('button');
        work.attachments = work.attachments.filter(file => file.id !== target.dataset.file);
        refreshAttachments();
        remember();
        form.elements.attachments.focus();
        return;
      }
      if (!action) return;
      if (changeGridRows(form, kind, work.items, action, event.target, remember)) return;
      if (action === 'cancel') {
        const discard = () => { clearEdit(); follow(back); };
        if (state.dirty) modal(root, 'Discard unsaved changes?', `<p>${record || state.autosaved ? 'The saved version is unchanged.' : 'This unsaved document will not be added to the queue.'}</p>`, 'Discard changes', discard);
        else discard();
      } else if (action === 'save') commit('draft');
      else if (action === 'submit') commit('awaitingApproval');
      else if (action === 'preview') commit('draft', { preview: true });
      else if (action === 'send') commit('sent', { send: true });
      else if (['approve', 'approve-next', 'approve-email'].includes(action)) commit(note || kind === 'order' ? 'approved' : 'awaitingPayment', { send: action === 'approve-email', advance: action === 'approve-next' });
    };
  }

  function updateGrid(form, items) {
    items.forEach((line, index) => { form.querySelector(`[data-line-total="${index}"]`).textContent = money(CB.lineTotal(calculated(line))); });
    const totals = getTotals(items.map(calculated));
    for (const name of ['subtotal', 'tax', 'total']) form.querySelector(`[data-total="${name}"]`).textContent = money(totals[name]);
  }

  function changeLine(items, row, node) {
    const line = items[Number(row.dataset.line)];
    line[node.name] = node.value;
    if (node.name === 'itemId' && node.value) {
      const product = book().items.find(item => item.id === node.value);
      Object.assign(line, { description: product.description, price: (product.unit / 100).toFixed(2), accountId: product.accountId });
      for (const field of ['description', 'price', 'accountId']) row.querySelector(`[name="${field}"]`).value = line[field];
    }
  }

  function changeGridRows(form, kind, items, action, target, changed) {
    if (!['add-row', 'copy-row', 'remove-row'].includes(action)) return false;
    const index = Number(target.closest('[data-line]')?.dataset.line);
    let focusIndex;
    if (action === 'add-row') { focusIndex = items.length; items.push(blankLine()); }
    if (action === 'copy-row') { focusIndex = index + 1; items.splice(focusIndex, 0, { ...items[index] }); }
    if (action === 'remove-row') { items.splice(index, 1); if (!items.length) items.push(blankLine()); focusIndex = Math.min(index, items.length - 1); }
    const grid = form.querySelector('.trade-grid-scroll');
    const left = grid.scrollLeft;
    grid.querySelector('tbody').innerHTML = editorRows(kind, items);
    changed();
    grid.scrollLeft = left;
    form.querySelector(`[data-line="${focusIndex}"] [name="description"]`).focus();
    return true;
  }

  function editorGrid(kind, lines) {
    const priceLabel = modes[kind].account === 'expense' ? 'Unit price' : 'Price';
    const head = th('Item') + th('Description') + th('Qty', true) + th(priceLabel, true) + th('Account') + th('Tax rate') + th('Amount', true) + th('Row actions');
    return table('Document lines', head, editorRows(kind, lines), 'trade-line-grid')
      .replace('hid-worklist-scroll trade-scroll', 'hid-worklist-scroll trade-scroll trade-grid-scroll');
  }

  function editorRows(kind, lines) {
    const products = book().items.filter(item => ownedAccounts(kind).some(account => account.id === item.accountId && !account.archived));
    return lines.map((line, index) => {
      const num = index + 1;
      const productOptions = option('', 'Select item', line.itemId) + products.map(row => option(row.id, row.code, line.itemId)).join('');
      const cells = `<td><select name="itemId" aria-label="Item, line ${num}">${productOptions}</select></td><td><input name="description" aria-label="Description, line ${num}" value="${e(line.description)}"></td><td><input class="hid-worklist-number" name="qty" inputmode="decimal" aria-label="Quantity, line ${num}" value="${e(line.qty)}"></td><td><input class="hid-worklist-number" name="price" inputmode="decimal" aria-label="Unit price, line ${num}" value="${e(line.price)}"></td><td><select name="accountId" aria-label="Account, line ${num}">${selectedAccount(kind, line.accountId)}</select></td><td class="trade-nowrap">${line.tax ? `${e(line.tax)}%` : 'Tax Exempt'}</td><td class="hid-worklist-number" data-line-total="${index}"></td>`;
      const actions = `<td><div class="trade-line-controls">${line.sourceLine === undefined ? `<button class="trade-icon" type="button" data-action="copy-row" aria-label="Copy line ${num}" title="Copy line">⧉</button>` : ''}<button class="trade-icon" type="button" data-action="remove-row" aria-label="Remove line ${num}" title="Remove line">×</button></div></td>`;
      return `<tr data-line="${index}">${cells}${actions}</tr>`;
    }).join('');
  }

  function alignInvoiceAmounts(form) {
    const grid = form.querySelector('.trade-grid-scroll');
    const table = grid.querySelector('table');
    const actions = table.tHead.rows[0].lastElementChild;
    const observer = new ResizeObserver(() => {
      if (!grid.isConnected) return observer.disconnect();
      const inset = grid.scrollWidth > grid.clientWidth ? 0 : grid.getBoundingClientRect().right - actions.getBoundingClientRect().left;
      form.style.setProperty('--trade-amount-inset', `${inset}px`);
    });
    observer.observe(grid);
    observer.observe(table);
    observer.observe(actions, { box: 'border-box' });
  }

  function calculated(line) {
    const qty = Number(line.qty);
    const unit = CB.cents(line.price) || 0;
    return { ...line, qty: Number.isFinite(qty) && Number.isSafeInteger(Math.round(qty * unit)) ? qty : 0, unit };
  }
  const entered = line => !!(line.description.trim() || line.price || line.accountId || line.itemId || line.qty !== '1');
  const draftLines = lines => lines.filter(entered).map(line => {
    const { price, ...fields } = calculated(line);
    return { ...fields, draftPrice: price, draftQty: line.qty };
  });
  const validLines = lines => lines.filter(entered).map(line => {
    const { description, qty, unit, accountId, itemId, tax, sourceLine } = calculated(line);
    return { description: description.trim(), qty, unit, accountId, ...(itemId ? { itemId } : {}), ...(tax ? { tax } : {}), ...(sourceLine !== undefined ? { sourceLine } : {}) };
  });

  function validateDocument(work, id, kind, note, draft) {
    if (!contact(work.contactId) || contact(work.contactId).archived) return 'Select an active contact.';
    if (!work.date) return 'Enter a document date.';
    if (!work.number.trim()) return 'Enter a document number.';
    const all = note ? credits() : book().docs;
    if (all.some(doc => (note ? creditKind(doc) : doc.kind) === kind && doc.id !== id && doc.number.toLowerCase() === work.number.trim().toLowerCase())) return `${work.number.trim()} is already in use. Enter another number.`;
    if (!note && work.sourceId) {
      const source = book().docs.find(doc => doc.id === work.sourceId);
      if (source && source.contactId !== work.contactId) return `Use the same contact as ${source.number}.`;
      if (source?.kind === 'order') {
        const remaining = remainingOrder(source, id);
        for (const line of work.items) {
          if (line.sourceLine === undefined) continue;
          const qty = Number(line.qty);
          if (!Number.isFinite(qty) || qty <= 0) return 'Enter a positive quantity for each copied line or remove the line.';
          remaining[line.sourceLine] -= qty;
        }
        if (remaining.some(qty => qty < -1e-8)) return 'Billed quantity exceeds the quantity left on the purchase order.';
      }
    }
    if (draft) return '';
    if ((note || isFinancial(kind)) && CB.isLocked(work.date)) return 'This document date falls in a locked accounting period.';
    if (!note && (!work.due || work.due < work.date)) return `${modes[kind].due} must be on or after the document date.`;
    return validateLines(kind, work.items);
  }

  function validateLines(kind, items) {
    const active = items.map((line, index) => [line, index]).filter(([line]) => entered(line));
    if (!active.length) return 'Add at least one line.';
    for (const [line, index] of active) {
      const row = `Line ${index + 1}`;
      if (!line.description.trim()) return `${row}: enter a description.`;
      const qty = Number(line.qty);
      const unit = CB.cents(line.price);
      if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(line.qty.trim()) || !Number.isFinite(qty) || qty <= 0) return `${row}: enter a quantity greater than zero.`;
      if (!Number.isSafeInteger(unit) || unit < 0) return `${row}: enter a non-negative price with up to two decimal places.`;
      if (!ownedAccounts(kind).some(account => account.id === line.accountId && !account.archived)) return `${row}: choose an active ${modes[kind].account} account.`;
      if (!Number.isSafeInteger(CB.lineTotal({ ...line, qty, unit }))) return `${row}: amount is too large.`;
    }
    const total = CB.docTotal({ items: validLines(items) });
    if (!Number.isSafeInteger(total) || total <= 0) return 'Total must be a positive amount in USD.';
    return '';
  }

  function writeDoc(work, id, note, status, event, email) {
    return CB.change(data => {
      const rows = data.docs;
      const prior = rows.find(doc => doc.id === id);
      const saved = { ...work, id: id || CB.id(note ? 'credit' : work.kind), status, history: prior?.history ?? work.history.slice(), ...(work.attachments ? { attachments: work.attachments.slice() } : {}) };
      if (note) Object.assign(saved, { kind: 'credit', side: modes[work.kind].area, allocations: prior?.allocations ?? [] });
      if (event) history(saved, event);
      if (email) { saved.sent = true; history(saved, `Email recorded (simulated) to ${email.to} · ${email.subject}${email.message ? `\n${email.message}` : ''}`); }
      if (prior) rows[rows.indexOf(prior)] = saved;
      else rows.push(saved);
      if (!note && saved.kind === 'bill' && saved.sourceId) updateOrder(data, saved.sourceId);
      return saved;
    });
  }

  function getTotals(items) {
    let subtotal = 0;
    let total = 0;
    for (const line of items) { subtotal += Math.round(line.qty * line.unit); total += CB.lineTotal(line); }
    return { subtotal, tax: total - subtotal, total };
  }

  function totalsMarkup(totals, live = false, settlement) {
    const row = (label, key, cents, css = '') => `<tr class="${css}"><th scope="row">${label}</th><td class="hid-worklist-number"${live ? ` data-total="${key}"` : ''}>${money(cents)}</td></tr>`;
    return `<table class="hid-worklist-table trade-totals"><tbody>${row('Subtotal', 'subtotal', totals.subtotal)}${row('Total tax', 'tax', totals.tax)}${row(`Total ${e(book().org.currency)}`, 'total', totals.total, 'trade-total')}${settlement ?? ''}</tbody></table>`;
  }

  function statusBadge(status) {
    return `<span class="trade-status trade-status-${status}">${labels[status] ?? e(status)}</span>`;
  }

  const detailField = (label, value) => `<div><dt>${label}</dt><dd>${value || '—'}</dd></div>`;
  function documentFields(doc, note = false) {
    const mode = modes[doc.kind === 'credit' ? creditKind(doc) : doc.kind];
    return `<dl class="trade-fields">${detailField(mode.contact, contactLink(doc.contactId))}${detailField(note ? 'Date' : mode.date, e(date(doc.date)))}${note ? '' : detailField(mode.due, e(date(doc.due)))}${doc.kind === 'bill' && !note ? detailField('Planned date', e(date(doc.planned))) : ''}${detailField('Reference', e(doc.reference))}</dl>`;
  }

  function attachmentMarkup(files, editing = false) {
    if (!files?.length) return '';
    return `<section class="trade-files"><h2>Files</h2><ul>${files.map(file => `<li><a href="${e(file.url)}" download="${e(file.name)}">${e(file.name)}</a><small>${Math.ceil(file.size / 1024)} KB</small>${editing ? `<button type="button" class="trade-inline" data-action="remove-file" data-file="${e(file.id)}" aria-label="Remove ${e(file.name)}">Remove</button>` : ''}</li>`).join('')}</ul></section>`;
  }

  async function importAttachments(files, current) {
    const allowed = new Set(['application/pdf', 'image/png', 'image/jpeg']);
    if (files.some(file => !allowed.has(file.type))) return 'Choose a PDF, PNG or JPEG file.';
    if ([...current, ...files].reduce((size, file) => size + file.size, 0) > 512 * 1024) return 'Attachments for a document must total 512 KB or less in this local study.';
    try {
      return await Promise.all(files.map(file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ id: CB.id('attachment'), name: file.name, size: file.size, url: reader.result });
        reader.onerror = reject;
        reader.readAsDataURL(file);
      })));
    } catch {
      return 'A file could not be read. Choose it again; no files from this selection were added.';
    }
  }

  function readLines(doc, remaining) {
    const headers = th('Item') + th('Description') + th('Qty', true) + (remaining ? th('Qty remaining', true) : '') + th('Unit price', true) + th('Account') + th('Tax rate') + th('Amount', true);
    return table('Document line items', headers, doc.items.map((line, index) => {
      const product = book().items.find(item => item.id === line.itemId);
      const account = book().accounts.find(row => row.id === line.accountId);
      return `<tr>${td(product ? link(product.code, 'products', { id: product.id }) : '—')}${td(e(line.description))}${td(e(line.qty), 'hid-worklist-number')}${remaining ? td(e(Number(remaining[index].toFixed(8))), 'hid-worklist-number') : ''}${td(amount(line.unit), 'hid-worklist-number')}${td(account ? link(accountName(account), 'account-edit', { id: account.id }) : '—')}${td(line.tax ? `${e(line.tax)}%` : 'Tax Exempt', 'trade-nowrap')}${td(amount(CB.lineTotal(line)), 'hid-worklist-number')}</tr>`;
    }).join('') || `<tr><td colspan="${remaining ? 8 : 7}">No line items.</td></tr>`, 'trade-read-grid');
  }

  function historyMarkup(doc) {
    return `<section class="trade-history"><h2>History and notes</h2>${doc.history?.length ? `<ol>${doc.history.toReversed().map(entry => `<li><time datetime="${e(entry.date)}">${e(date(entry.date))}</time><span>${e(entry.text)}</span></li>`).join('')}</ol>` : '<p class="muted">No activity recorded.</p>'}</section>`;
  }

  function emailDialog(root, doc, send, title) {
    const subject = `${modes[doc.kind].name} ${doc.number} from ${book().org.name}`;
    modal(root, title, `<p>No email is delivered. The recipient and message are recorded in the document history.</p><div class="trade-modal-fields">${input('To', 'to', contact(doc.contactId)?.email, 'type="email"')}${input('Subject', 'subject', subject)}<label>Message<textarea name="message" rows="3">${e(`Hello ${contact(doc.contactId)?.name ?? ''},\nPlease find ${doc.number} for ${amount(CB.docTotal(doc), true)}.`)}</textarea></label></div>`, title, fields => {
      const details = Object.fromEntries(fields);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.to.trim())) return 'Enter a valid email address.';
      if (!details.subject.trim()) return 'Enter a subject.';
      send(details);
    });
  }

  function remainingOrder(order, except, records = book().docs) {
    const quantities = order.items.map(line => line.qty);
    for (const bill of records) {
      if (bill.kind !== 'bill' || bill.status === 'void' || bill.sourceId !== order.id || bill.id === except) continue;
      for (const line of bill.items) if (line.sourceLine !== undefined && quantities[line.sourceLine] !== undefined) quantities[line.sourceLine] -= line.qty;
    }
    return quantities;
  }

  function updateOrder(data, id) {
    const order = data.docs.find(doc => doc.id === id);
    if (!order || order.status === 'closed') return;
    order.status = remainingOrder(order, undefined, data.docs).some(qty => qty > 1e-8) ? 'approved' : 'billed';
  }

  function convert(root, source, back) {
    const quote = source.kind === 'quote';
    const toKind = quote ? 'invoice' : 'bill';
    const remaining = quote ? [] : remainingOrder(source);
    const make = (lines, markInvoiced = false) => {
      const saved = CB.change(data => {
        const original = data.docs.find(doc => doc.id === source.id);
        const result = { id: CB.id(toKind), kind: toKind, number: nextNumber(toKind), contactId: source.contactId, reference: quote ? source.reference : '', date: today, due: addDays(today, dueDays(toKind)), status: 'draft', items: lines, sourceId: source.id, history: [] };
        data.docs.push(result);
        if (quote && markInvoiced) original.status = 'invoiced';
        if (!quote) updateOrder(data, original.id);
        history(result, `Created from ${source.number}`);
        history(original, `Created ${modes[toKind].name.toLowerCase()} draft ${result.number}${markInvoiced ? '; marked as invoiced' : ''}`);
        return result;
      });
      follow(editUrl(toKind, { id: saved.id, return: back }));
    };
    if (quote) {
      const choice = `<p>Create a draft invoice from ${e(source.number)} for ${amount(CB.docTotal(source), true)}. It does not post until approved.</p><label class="trade-check"><input type="checkbox" name="markInvoiced" checked> Mark as invoiced</label>`;
      modal(root, 'Create invoice from quote', choice, 'Create', fields => make(structuredClone(source.items), fields.has('markInvoiced')), root.querySelector('[data-action="convert"]'));
      return;
    }
    const rows = remaining.map((qty, index) => qty > 1e-8 ? `<tr>${td(e(source.items[index].description))}${td(e(Number(qty.toFixed(8))), 'hid-worklist-number')}${td(`<input aria-label="Quantity to bill, line ${index + 1}" name="line-${index}" value="${e(Number(qty.toFixed(8)))}" inputmode="decimal">`, 'hid-worklist-number')}</tr>` : '').join('');
    modal(root, 'Create bill from purchase order', `<p>${e(source.number)} · ${e(contact(source.contactId)?.name)}. Set a quantity to zero to leave it on the order.</p>${table('Quantities to bill', th('Description') + th('Remaining', true) + th('Quantity to bill', true), rows)}`, 'Create draft bill', fields => {
      const lines = [];
      for (const [name, value] of fields) {
        const index = Number(name.slice(5));
        const qty = Number(value);
        if (!value.trim() || !Number.isFinite(qty) || qty < 0 || qty - remaining[index] > 1e-8) return `Line ${index + 1}: enter a quantity between zero and ${Number(remaining[index].toFixed(8))}.`;
        if (qty) lines.push({ ...source.items[index], qty, sourceLine: index });
      }
      if (!lines.length) return 'Select a quantity for at least one line.';
      make(lines);
    });
  }

  function paymentDialog(root, docs, done) {
    const payable = docs[0].kind === 'bill';
    const single = docs.length === 1;
    const balance = docs.reduce((sum, doc) => sum + CB.due(doc), 0);
    const bankSelect = select(payable ? 'Paid from' : 'Paid to', 'bank', book().bankAccounts.map(bank => option(bank.id, bank.name)).join(''));
    modal(root, payable ? 'Make payment' : 'Record payment', `<p>${single ? `${e(display(docs[0]))} · ${e(contact(docs[0].contactId)?.name)} · ${amount(balance, true)} due` : `${docs.length} documents · ${amount(balance, true)} due`}</p><div class="trade-modal-fields">${single ? input('Amount paid', 'amount', (balance / 100).toFixed(2), 'inputmode="decimal"') : ''}${input('Date paid', 'date', today, 'type="date"')}${bankSelect}${single ? input('Reference', 'reference', docs[0].reference || docs[0].number) : ''}</div><p class="muted">Records ${payable ? 'a payment already made' : 'money already received'} in Cashbook. It does not move money.</p>`, 'Add payment', fields => {
      const bank = book().bankAccounts.find(account => account.id === fields.get('bank'));
      const paidOn = fields.get('date');
      if (!bank || !paidOn) return 'Choose a bank account and enter a payment date.';
      if (paidOn > today || docs.some(doc => paidOn < doc.date)) return 'Payment date must be between the document date and the organization date.';
      if (CB.isLocked(paidOn)) return 'This payment date falls in a locked accounting period.';
      const enteredAmount = single ? CB.cents(fields.get('amount')) : 0;
      if (single && (!Number.isSafeInteger(enteredAmount) || enteredAmount <= 0 || enteredAmount > balance)) return `Enter an amount greater than zero and no more than ${amount(balance, true)}.`;
      const entries = docs.map(doc => ({ id: CB.id('payment'), bankId: bank.id, date: paidOn, docId: doc.id, contactId: doc.contactId, payee: contact(doc.contactId)?.name ?? '', reference: single ? fields.get('reference').trim() : doc.reference || doc.number, cents: (payable ? -1 : 1) * (single ? enteredAmount : CB.due(doc)) }));
      CB.change(data => {
        data.transactions.push(...entries);
        for (const entry of entries) {
          const doc = data.docs.find(row => row.id === entry.docId);
          history(doc, `Payment recorded · ${amount(Math.abs(entry.cents), true)} · ${bank.name}`);
        }
      });
      CB.notice(entries.length === 1 ? 'Payment recorded.' : `${entries.length} payments recorded.`);
      done();
    });
  }

  function deleteDrafts(root, docs, done) {
    modal(root, docs.length === 1 ? 'Delete draft?' : 'Delete selected drafts?', `<p>${e(docs.map(display).join(', '))} will be removed. There are no posted entries to reverse.</p>`, 'Delete', () => {
      const ids = new Set(docs.map(doc => doc.id));
      CB.change(data => {
        data.docs = data.docs.filter(doc => !ids.has(doc.id));
        for (const doc of docs) restoreSource(data, doc);
      });
      for (const doc of docs) {
        const key = editKey(doc.kind, doc.id, undefined, false);
        const state = edits.get(key);
        for (const [otherKey, item] of edits) if (otherKey === key || item === state) edits.delete(otherKey);
      }
      CB.notice(docs.length === 1 ? 'Draft deleted.' : 'Drafts deleted.');
      done();
    });
  }

  function restoreSource(data, doc) {
    const source = data.docs.find(row => row.id === doc.sourceId);
    if (!source) return;
    if (source.kind === 'quote' && !data.docs.some(row => row.sourceId === source.id && row.status !== 'void')) source.status = 'accepted';
    if (source.kind === 'order') updateOrder(data, source.id);
    history(source, `${modes[doc.kind].name} ${doc.number} ${doc.status === 'void' ? 'voided' : 'deleted'}`);
  }

  function detail(root, route, doc) {
    const kind = doc.kind;
    const mode = modes[kind];
    const back = routeBack(route.params.return, href(mode.list));
    const current = href('document', { kind, id: doc.id, return: route.params.return });
    const source = book().docs.find(row => row.id === doc.sourceId);
    const related = book().docs.filter(row => row.sourceId === doc.id && row.status !== 'void');
    const payments = book().transactions.filter(row => row.docId === doc.id);
    const allocationRows = credits().flatMap(note => note.status === 'approved' ? activeAllocations(note).filter(row => row.docId === doc.id).map(row => [note, row]) : []);
    const available = statusOf(doc) === 'awaitingPayment';
    const status = statusOf(doc);
    const orderRemainder = kind === 'order' ? remainingOrder(doc) : [];
    const actions = [];
    if (editable(doc)) actions.push(anchor(`Edit ${mode.name.toLowerCase()}`, editUrl(kind, { id: doc.id, return: current, sourceReturn: back }), 'button primary'));
    if (kind === 'quote' && status === 'sent') actions.push(button('Mark as accepted', 'accept', true), button('Mark as declined', 'decline'));
    if (kind === 'quote' && status === 'declined') actions.push(button('Send again', 'send'));
    if (kind === 'quote' && status === 'accepted') actions.push(button('Create invoice', 'convert', true));
    if (kind === 'order' && status === 'approved') {
      actions.push(button(doc.sent ? 'Email again' : 'Send purchase order', 'send'));
      if (orderRemainder.some(qty => qty > 1e-8)) actions.push(button('Create bill', 'convert', true), button('Mark as billed', 'close-order'));
    }
    if (kind === 'order' && status === 'closed') actions.push(button('Reopen purchase order', 'reopen-order'));
    if (kind === 'invoice' && isPosted(doc)) actions.push(button(doc.sent ? 'Email again' : 'Email invoice', 'send'));
    if (available) actions.push(button(kind === 'bill' ? 'Make payment' : 'Add payment', 'payment', true));
    const options = [];
    if (doc.status === 'draft') options.push(button('Delete draft', 'delete'));
    if (isPosted(doc) && !payments.length && !allocationRows.length && !CB.isLocked(doc.date)) options.push(button('Void', 'void'));
    if (available) options.push(anchor('New credit note', creditUrl(kind, { contact: doc.contactId, doc: doc.id, return: current }), 'button'));
    if (kind === 'bill') options.push(anchor('Copy bill', editUrl(kind, { copy: doc.id, return: current }), 'button'));
    if (isFinancial(kind) && doc.status !== 'void') options.push(anchor('Create repeating template', repeatUrl(kind, { source: doc.id, return: current }), 'button'));
    options.push(button('Add note', 'note'));
    if (options.length) actions.push(grouped('Options', options.join('')));
    const paymentRows = payments.map(tx => {
      const reconciled = book().reconciliations.some(link => link.transactionIds.includes(tx.id));
      return `<tr>${td(e(date(tx.date)), 'trade-nowrap')}${td(link(book().bankAccounts.find(bank => bank.id === tx.bankId)?.name ?? 'Bank transaction', 'bank-transaction', { id: tx.id, return: current }))}${td(e(tx.reference || '—'))}${td(reconciled ? 'Reconciled' : 'Unreconciled')}${td(amount(Math.abs(tx.cents)), 'hid-worklist-number')}</tr>`;
    }).join('');
    const allocationSection = allocationRows.length ? `<section class="trade-subsection"><h2>Credit allocations</h2>${table('Credit allocations', th('Date') + th('Credit note') + th('Amount', true), allocationRows.map(([note, row]) => `<tr>${td(e(date(row.date)), 'trade-nowrap')}${td(anchor(note.number, creditDetailUrl(note.id, current)))}${td(amount(row.cents), 'hid-worklist-number')}</tr>`).join(''))}</section>` : '';
    const balance = isPosted(doc) ? `<tr><th scope="row">Payments</th>${td(amount(CB.paid(doc)), 'hid-worklist-number')}</tr>${allocationRows.length ? `<tr><th scope="row">Credits applied</th>${td(amount(CB.allocatedCredit(doc)), 'hid-worklist-number')}</tr>` : ''}<tr class="trade-total"><th scope="row">Amount due</th>${td(amount(CB.due(doc)), 'hid-worklist-number')}</tr>` : '';
    const matching = available ? matchingLinks(doc) : '';
    const currentBill = kind === 'bill' ? `<div class="trade-bill-context">${billNeighbors(doc, route.params.return)}${anchor('Close bill', back, 'button')}</div>` : '';
    const quoteExtra = kind === 'quote' ? `<div class="trade-copy">${doc.title ? `<h2>${e(doc.title)}</h2>` : ''}${doc.summary ? `<p>${e(doc.summary)}</p>` : ''}</div>` : '';
    const orderExtra = kind === 'order' ? `<div class="trade-copy"><dl class="trade-fields">${detailField('Delivery address', e(doc.deliveryAddress))}${detailField('Delivery instructions', e(doc.deliveryInstructions))}</dl></div>` : '';
    const title = `${mode.name} ${display(doc)}`;
    const returnLabel = /^#report\?/.test(back) ? 'Back to report' : /^#bank/.test(back) ? 'Back to bank' : 'Back';
    const remainder = kind === 'order' && ['approved', 'billed', 'closed'].includes(status) ? orderRemainder : undefined;
    const template = doc.repeatId && repeatingTemplates(kind).find(record => record.id === doc.repeatId);
    const origins = [source && docLink(source, current), template && anchor(template.name, repeatUrl(kind, { id: template.id }))].filter(Boolean);
    view(root, title, [link(mode.plural, mode.list), ...origins].join(' <span aria-hidden="true">/</span> '), actions.join(''), `
      ${currentBill}${documentFields(doc)}${quoteExtra}${orderExtra}<div class="trade-currency"><strong>${e(book().org.currency)}</strong><span>Amounts are tax exclusive</span></div>${readLines(doc, remainder)}<div class="trade-editor-bottom">${doc.terms && kind === 'quote' ? `<div class="trade-copy"><strong>Terms</strong><p>${e(doc.terms)}</p></div>` : ''}${totalsMarkup(getTotals(doc.items), false, balance)}</div>
      ${related.length ? `<section class="trade-subsection"><h2>${kind === 'order' ? 'Bills created from this order' : 'Invoice created from this quote'}</h2><ul>${related.map(row => `<li>${docLink(row, current)} · ${labels[statusOf(row)]} · ${amount(CB.docTotal(row), true)}</li>`).join('')}</ul></section>` : ''}
      ${paymentRows ? `<section class="trade-subsection"><h2>Payments</h2>${table('Document payments', th('Date paid') + th('Bank account') + th('Reference') + th('Status') + th('Amount', true), paymentRows)}</section>` : ''}${allocationSection}
      ${attachmentMarkup(doc.attachments)}${isPosted(doc) ? `<div class="trade-related">${reportLink(kind)}${matching}</div>` : ''}${historyMarkup(doc)}<footer class="trade-editor-footer">${anchor(returnLabel, back)}</footer>`, `trade-document trade-detail-${kind}`, `<p class="trade-draft-state">${statusBadge(status)}${doc.sent ? ' <span>· Sent</span>' : ''}</p>`);
    const changeStatus = (next, text) => {
      CB.change(data => { const row = data.docs.find(row => row.id === doc.id); row.status = next; history(row, text); });
      CB.notice(`${mode.name} ${labels[next].toLowerCase()}.`);
      CB.render('.trade-title h1');
    };
    const actionsByName = {
      convert() { convert(root, doc, current); },
      payment() { paymentDialog(root, [doc], () => { if (route.params.flow) follow(current); else CB.render('.trade-title h1'); }); },
      accept() { changeStatus('accepted', 'Marked as accepted'); },
      decline() { changeStatus('declined', 'Marked as declined'); },
      send() { emailDialog(root, doc, email => { writeDoc(doc, doc.id, false, kind === 'quote' ? 'sent' : doc.status, '', email); CB.notice('Email recorded. No email was sent.'); CB.render('.trade-title h1'); }, kind === 'invoice' ? 'Email invoice' : `Send ${mode.name.toLowerCase()}`); },
      delete() { deleteDrafts(root, [doc], () => follow(back)); },
      note() {
        modal(root, 'Add note', '<label class="trade-modal-fields">Note<textarea name="note" rows="4"></textarea></label>', 'Save note', fields => {
          const note = fields.get('note').trim();
          if (!note) return 'Enter a note.';
          CB.change(data => history(data.docs.find(row => row.id === doc.id), note));
          CB.notice('Note added.'); CB.render('.trade-title h1');
        });
      },
      void() { modal(root, `Void ${mode.name.toLowerCase()}?`, `<p>${e(title)} will stay in the audit trail but will no longer contribute to the ledger. No payment will be removed.</p>`, 'Void', () => {
        CB.change(data => { const row = data.docs.find(row => row.id === doc.id); row.status = 'void'; row.voidedDate = today; history(row, 'Voided'); restoreSource(data, row); });
        CB.notice(`${mode.name} voided.`); CB.render('.trade-title h1');
      }); },
      'close-order'() { modal(root, 'Mark purchase order as billed?', '<p>Close the remaining quantities without creating another bill. You can reopen the order later.</p>', 'Mark as billed', () => changeStatus('closed', 'Closed with quantities remaining')); },
      'reopen-order'() { changeStatus('approved', 'Purchase order reopened'); },
    };
    page(root).onclick = event => { actionsByName[event.target.closest('button')?.dataset.action]?.(); };
    if (route.params.flow === 'payment' && available && !CB.ui.tradeFlowOpened) {
      CB.ui.tradeFlowOpened = true;
      actionsByName.payment();
    }
  }

  function matchingLinks(doc) {
    const expected = (doc.kind === 'invoice' ? 1 : -1) * CB.due(doc);
    const state = book();
    const line = state.statements.find(line => !line.deleted && !state.reconciliations.some(match => match.statementId === line.id) && line.cents === expected && line.date >= doc.date && (line.reference === doc.reference || line.payee.toLowerCase() === contact(doc.contactId)?.name.toLowerCase()));
    return line ? link(`Match bank line ${line.reference}`, 'bank', { id: line.bankId, tab: 'reconcile', statement: line.id }) : link('Bank accounts', 'banks');
  }

  function billNeighbors(doc, back) {
    const list = book().docs.filter(row => row.kind === 'bill').sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
    const index = list.findIndex(row => row.id === doc.id);
    const neighbor = (name, bill) => bill ? link(name, 'document', { kind: 'bill', id: bill.id, return: back }, 'button') : '';
    return neighbor('Previous bill', list[index - 1]) + neighbor('Next bill', list[index + 1]);
  }

  const creditAvailable = note => CB.docTotal(note) - activeAllocations(note).reduce((sum, row) => sum + row.cents, 0);

  function creditDetail(root, route, note) {
    const kind = creditKind(note);
    const mode = modes[kind];
    const back = routeBack(route.params.return, href(mode.list, { tab: 'credits' }));
    const current = creditDetailUrl(note.id, route.params.return, route.params.doc);
    const available = creditAvailable(note);
    const candidates = book().docs.filter(doc => doc.kind === kind && doc.contactId === note.contactId && statusOf(doc) === 'awaitingPayment');
    const appliedRows = activeAllocations(note);
    const actions = note.status === 'draft' ? anchor('Edit credit note', creditUrl(kind, { id: note.id, return: current, sourceReturn: back, doc: route.params.doc }), 'button primary') + button('Delete draft', 'delete-credit') : note.status === 'approved' ? `${available && candidates.length ? button('Allocate credit', 'allocate', true) : ''}${appliedRows.length || CB.isLocked(note.date) ? '' : button('Void', 'void-credit')}` : '';
    const allocation = appliedRows.length ? table('Credit applications', th('Date') + th(mode.name) + th('Amount', true) + th('Action'), appliedRows.map(row => {
      const doc = book().docs.find(doc => doc.id === row.docId);
      return `<tr>${td(e(date(row.date)), 'trade-nowrap')}${td(doc ? docLink(doc, current) : '—')}${td(amount(row.cents), 'hid-worklist-number')}${td(CB.isLocked(row.date) ? 'Locked period' : `<button type="button" class="trade-inline" data-reverse="${note.allocations.indexOf(row)}">Remove allocation</button>`)}</tr>`;
    }).join('')) : '<p class="muted">No allocations.</p>';
    const settlement = note.status === 'approved' ? `<tr><th scope="row">Allocated</th>${td(amount(CB.docTotal(note) - available), 'hid-worklist-number')}</tr><tr class="trade-total"><th scope="row">Remaining credit</th>${td(amount(available), 'hid-worklist-number')}</tr>` : '';
    const allocationSection = note.status === 'approved' ? `<section class="trade-subsection"><h2>Allocations</h2>${allocation}${available && !candidates.length ? `<p class="muted">No open ${mode.plural.toLowerCase()} for this contact.</p>` : ''}</section><div class="trade-related">${reportLink(kind)}</div>` : '';
    view(root, `Credit note ${note.number}`, anchor(`${mode.plural} / Credit notes`, href(mode.list, { tab: 'credits' })), actions, `${documentFields(note, true)}${readLines(note)}${totalsMarkup(getTotals(note.items), false, settlement)}${allocationSection}${attachmentMarkup(note.attachments)}${historyMarkup(note)}<footer class="trade-editor-footer">${anchor('Back', back)}</footer>`, 'trade-document trade-credit-detail', `<p class="trade-draft-state">${statusBadge(note.status)}</p>`);
    const changeNote = mutate => CB.change(data => mutate(data, data.docs.find(row => row.id === note.id)));
    page(root).onclick = event => {
      const target = event.target.closest('button');
      if (!target) return;
      if (target.dataset.action === 'allocate') {
        const preferred = candidates.find(doc => doc.id === route.params.doc) ?? candidates[0];
        const docOptions = candidates.map(doc => option(doc.id, `${display(doc)} · ${amount(CB.due(doc), true)} due`, preferred.id)).join('');
        const dialog = modal(root, 'Allocate credit', `<p>${e(contact(note.contactId)?.name)} · ${amount(available, true)} available. This reduces the document balance without a bank entry.</p><div class="trade-modal-fields">${select(mode.name, 'docId', docOptions)}${input('Credit amount', 'amount', (Math.min(available, CB.due(preferred)) / 100).toFixed(2), 'inputmode="decimal"')}${input('Allocation date', 'date', today, 'type="date"')}</div>`, 'Allocate credit', fields => {
          const doc = candidates.find(doc => doc.id === fields.get('docId'));
          const cents = CB.cents(fields.get('amount'));
          const applied = fields.get('date');
          if (!doc || !Number.isSafeInteger(cents) || cents <= 0 || cents > Math.min(available, CB.due(doc))) return 'Enter a positive amount no greater than the remaining credit and the document balance.';
          if (!applied || applied < doc.date || applied < note.date || applied > today) return 'Allocation date must be on or after both document dates and no later than the organization date.';
          if (CB.isLocked(applied)) return 'This allocation date falls in a locked accounting period.';
          changeNote((data, credit) => {
            credit.allocations.push({ docId: doc.id, date: applied, cents });
            history(credit, `Allocated ${amount(cents, true)} to ${display(doc)}`);
            const linked = data.docs.find(row => row.id === doc.id);
            history(linked, `Credit ${note.number} applied · ${amount(cents, true)}`);
          });
          CB.notice('Credit allocated. No bank transaction was created.'); CB.render('.trade-title h1');
        });
        const form = dialog.querySelector('form');
        form.elements.docId.onchange = () => {
          const chosen = candidates.find(doc => doc.id === form.elements.docId.value);
          form.elements.amount.value = (Math.min(available, CB.due(chosen)) / 100).toFixed(2);
        };
      } else if (target.dataset.reverse) {
        const row = note.allocations[Number(target.dataset.reverse)];
        const doc = book().docs.find(item => item.id === row.docId);
        modal(root, 'Remove credit allocation?', `<p>${amount(row.cents, true)} will return to this credit note and reopen the balance on ${e(doc ? display(doc) : 'the document')}.</p>`, 'Remove allocation', () => {
          changeNote((data, credit) => {
            credit.allocations[Number(target.dataset.reverse)].reversedDate = today;
            history(credit, `Removed allocation of ${amount(row.cents, true)}${doc ? ` from ${display(doc)}` : ''}`);
            const linked = data.docs.find(item => item.id === row.docId);
            if (linked) history(linked, `Credit ${note.number} allocation removed`);
          });
          CB.notice('Credit allocation removed.'); CB.render('.trade-title h1');
        });
      } else if (target.dataset.action === 'delete-credit' || target.dataset.action === 'void-credit') {
        const draft = note.status === 'draft';
        modal(root, draft ? 'Delete draft credit note?' : 'Void credit note?', `<p>${e(note.number)} ${draft ? 'will be removed without posting.' : 'will be kept in the history and will no longer reduce the posted balance.'}</p>`, draft ? 'Delete draft' : 'Void credit note', () => {
          changeNote((data, credit) => { if (draft) data.docs = data.docs.filter(row => row.id !== note.id); else { credit.status = 'void'; credit.voidedDate = today; history(credit, 'Voided'); } });
          if (draft) { edits.delete(editKey(kind, note.id, undefined, true)); follow(back); } else CB.render('.trade-title h1');
        });
      }
    };
  }

  function products(root, route) {
    const ui = CB.ui;
    const term = ui.tradeProductSearch ?? '';
    const catalog = book().items.toSorted((a, b) => a.code.localeCompare(b.code));
    const visible = catalog.filter(row => `${row.code} ${row.name ?? ''} ${row.description}`.toLowerCase().includes(term.toLowerCase().trim()));
    const item = catalog.find(row => row.id === route.params.id);
    const title = 'Products and services';
    const cellAccount = (product, type) => {
      const account = book().accounts.find(account => account.id === product.accountId && account.type === type);
      return account ? link(accountName(account), 'account-edit', { id: account.id }) : '—';
    };
    view(root, title, link('Sales', 'sales'), button('New item', 'new-item', true), `
      <form class="trade-filters">${input('Search items', 'search', term, 'type="search" placeholder="Code, name or description"')}<button type="submit" class="button">Search</button>${button('Clear', 'clear-products')}</form>
      ${table(title, th('Code') + th('Name / Description') + th('Sale price', true) + th('Sales account') + th('Purchase price', true) + th('Purchase account'), visible.map(row => {
        const sales = cellAccount(row, 'income');
        const cost = cellAccount(row, 'expense');
        return `<tr>${td(link(row.code, 'products', { id: row.id }))}${td(e(row.name || row.description))}${td(sales === '—' ? '—' : amount(row.unit), 'hid-worklist-number')}${td(sales)}${td(cost === '—' ? '—' : amount(row.unit), 'hid-worklist-number')}${td(cost)}</tr>`;
      }).join('') || '<tr><td colspan="6">No items match this search.</td></tr>', 'trade-list')}
      ${item ? `<section class="trade-subsection trade-product-detail"><div class="bar"><h2>${e(item.code)} · ${e(item.name || item.description)}</h2><div class="trade-tools">${button('Edit item', 'edit-item', true)}${link('Close', 'products', {}, 'button')}</div></div><p>${e(item.description)}</p><dl class="trade-fields">${detailField('Unit price', amount(item.unit, true))}${detailField('Account', cellAccount(item, 'income') === '—' ? cellAccount(item, 'expense') : cellAccount(item, 'income'))}</dl></section>` : ''}`, 'trade-products');
    const form = root.querySelector('form');
    form.onsubmit = event => { event.preventDefault(); ui.tradeProductSearch = new FormData(form).get('search'); CB.render('[name="search"]'); };
    function productEditor(record) {
      const accounts = book().accounts.filter(account => ['income', 'expense'].includes(account.type) && (!account.archived || account.id === record?.accountId));
      modal(root, record ? 'Edit item' : 'New item', `<div class="trade-modal-fields">${input('Item code', 'code', record?.code)}${input('Item name', 'name', record?.name)}${input('Description', 'description', record?.description)}${input('Unit price', 'price', record ? (record.unit / 100).toFixed(2) : '', 'inputmode="decimal"')}${select('Sales or purchase account', 'account', option('', 'Choose account', record?.accountId) + accounts.map(account => option(account.id, accountName(account), record?.accountId)).join(''))}</div>`, 'Save item', fields => {
        const code = fields.get('code').trim();
        const name = fields.get('name').trim();
        const description = fields.get('description').trim();
        const unit = CB.cents(fields.get('price'));
        const accountId = fields.get('account');
        if (!code || !description) return 'Enter an item code and description.';
        if (catalog.some(item => item.id !== record?.id && item.code.toLowerCase() === code.toLowerCase())) return 'That item code is already in use.';
        if (!Number.isSafeInteger(unit) || unit < 0 || !accounts.some(account => account.id === accountId && !account.archived)) return 'Enter a non-negative price and choose an active account.';
        const saved = { id: record?.id ?? CB.id('item'), code, name, description, unit, accountId };
        CB.change(data => { if (record) data.items[data.items.findIndex(item => item.id === record.id)] = saved; else data.items.push(saved); });
        CB.notice('Item saved. Existing document lines are unchanged.');
        if (record) CB.render('[data-action="edit-item"]'); else CB.go('products', { id: saved.id });
      });
    }
    page(root).onclick = event => {
      const action = event.target.closest('button')?.dataset.action;
      if (action === 'new-item') productEditor();
      if (action === 'edit-item') productEditor(item);
      if (action === 'clear-products') { delete ui.tradeProductSearch; CB.render('[name="search"]'); }
    };
  }

  const repeatingTemplates = kind => (book().repeating ?? []).filter(template => template.kind === kind);
  const repeatingStatus = template => template.end && template.next > template.end ? 'Completed' : template.active ? 'Active' : 'Stopped';
  const repeatCadence = (every, unit) => `Every ${every} ${unit}${every === 1 ? '' : 's'}`;

  function advanceRepeat(template) {
    if (template.unit === 'week') return addDays(template.next, 7 * template.every);
    const [year, month] = template.next.split('-').map(Number);
    const last = new Date(Date.UTC(year, month - 1 + template.every + 1, 0));
    last.setUTCDate(Math.min(template.anchorDay, last.getUTCDate()));
    return last.toISOString().slice(0, 10);
  }

  function repeatingQueue(root, route, kind, nav, templates, filterContact) {
    const mode = modes[kind];
    const ui = CB.ui;
    const q = ui.repeatSearch ?? '';
    const back = href(route.name, route.params);
    const visible = templates.filter(row => `${row.name} ${contact(row.contactId)?.name ?? ''} ${row.reference}`.toLowerCase().includes(q.trim().toLowerCase()))
      .sort((a, b) => a.next.localeCompare(b.next));
    const headings = th('Template') + th(mode.contact) + th('Schedule') + th('Next date') + th('Status') + th('Amount', true);
    const contents = visible.map(row => `<tr>${td(anchor(row.name, repeatUrl(kind, { id: row.id, return: back })))}${td(contactLink(row.contactId))}${td(e(repeatCadence(row.every, row.unit)))}${td(repeatingStatus(row) === 'Completed' ? '—' : e(date(row.next)), 'trade-nowrap')}${td(repeatingStatus(row))}${td(amount(CB.docTotal(row)), 'hid-worklist-number')}</tr>`).join('');
    const action = anchor(`New repeating ${mode.name.toLowerCase()}`, repeatUrl(kind, { contact: filterContact?.id, return: back }), 'button primary');
    view(root, mode.plural, link(areaNames[mode.area], mode.area), action, `${nav}
      ${filterContact ? `<p class="trade-resume">Showing ${contactLink(filterContact.id)} · ${link('All contacts', route.name, { tab: 'repeating' })}</p>` : ''}
      <form class="trade-filters">${input('Search repeating templates', 'q', q, 'type="search" placeholder="Name, contact or reference"')}<button class="button" type="submit">Search</button>${button('Clear', 'clear')}</form>
      ${table('Repeating templates', headings, contents || '<tr><td colspan="6">No repeating templates match this view.</td></tr>', 'trade-list')}`, `trade-${mode.list} trade-repeating-queue`);
    root.querySelector('form').onsubmit = event => {
      event.preventDefault();
      ui.repeatSearch = new FormData(event.currentTarget).get('q');
      CB.render('[name="q"]');
    };
    page(root).querySelector('[data-action="clear"]').onclick = () => {
      delete ui.repeatSearch;
      CB.render('[name="q"]');
    };
  }

  function repeatingEditor(root, route, kind, record) {
    const mode = modes[kind];
    const queueUrl = href(mode.list, { tab: 'repeating' });
    const back = routeBack(route.params.return, queueUrl);
    const current = href(route.name, route.params);
    const ui = CB.ui;
    const source = !record && book().docs.find(doc => doc.kind === kind && doc.id === route.params.source && doc.status !== 'void');
    if (!ui.repeatEdit) {
      const initial = initialEdit(kind, record || source, route.params.contact);
      const schedule = record ? structuredClone(record) : {
        kind, name: source ? `${display(source)} repeating template` : '', contactId: initial.contactId, reference: initial.reference, next: today, end: '',
        every: 1, unit: 'month', dueDays: dueDays(kind), active: true, ...(source ? { sourceId: source.id } : {}),
      };
      ui.repeatEdit = {
        work: { ...schedule, items: initial.items.map(({ sourceLine, ...line }) => line) },
        dirty: false,
      };
    }
    const { work } = ui.repeatEdit;
    const previous = work.sourceId && book().docs.find(doc => doc.id === work.sourceId);
    const title = record ? `Repeating ${mode.name.toLowerCase()} · ${record.name}` : `New repeating ${mode.name.toLowerCase()}`;
    const status = record ? repeatingStatus(record) : '';
    const actions = [button('Preview', 'preview-repeat'), record && status !== 'Completed' && button(status === 'Active' ? 'Stop repeating' : 'Start repeating', 'toggle-repeat'), status === 'Active' && button('Issue next draft', 'issue-repeat'), button('Save template', 'save-repeat', true)].filter(Boolean).join('');
    const issued = record ? book().docs.filter(doc => doc.repeatId === record.id).sort((a, b) => b.date.localeCompare(a.date)) : [];
    const crumbs = `${link(mode.plural, mode.list)} <span aria-hidden="true">/</span> ${anchor('Repeating', queueUrl)}`;
    const stateLine = `<p class="trade-draft-state">${status || 'New template'}<span data-repeat-state></span></p>`;
    const repeatFields = `${input('Repeat every', 'every', work.every, 'type="number" min="1" max="120" step="1"')}${select('Interval', 'unit', option('week', 'Weeks', work.unit) + option('month', 'Months', work.unit))}${input('Next document date', 'next', work.next, 'type="date"')}${input('End date (optional)', 'end', work.end, 'type="date"')}${input('Due after (days)', 'dueDays', work.dueDays, 'type="number" min="0" max="365" step="1"')}`;
    view(root, title, crumbs, actions, `<form class="trade-repeat" novalidate>
      <fieldset class="trade-repeat-schedule"><legend>Schedule</legend><div class="trade-fields">${repeatFields}</div><p data-next-run></p><p class="muted">Cashbook does not run templates automatically. Issue next draft makes one document dated for the next occurrence.</p></fieldset>
      <div class="trade-fields">${input('Template name', 'name', work.name)}${select(mode.contact, 'contactId', chosenContact(work.contactId))}${input('Reference', 'reference', work.reference)}</div>
      ${previous ? `<p>Line defaults copied from ${docLink(previous, current)}. Changes here leave the source unchanged.</p>` : ''}
      ${editorGrid(kind, work.items)}<div class="trade-tools trade-row-actions">${button('Add row', 'add-row')}</div>
      ${totalsMarkup({ subtotal: 0, tax: 0, total: 0 }, true)}${errorBox}
      <footer class="trade-editor-footer">${button('Back', 'back-repeat')}</footer></form>
      ${record ? `<section class="trade-subsection"><h2>Documents issued from this template</h2>${issued.length ? `<ul>${issued.map(doc => `<li>${docLink(doc, current)} · ${e(date(doc.date))} · ${labels[statusOf(doc)]}</li>`).join('')}</ul>` : '<p>No documents issued yet.</p>'}</section>` : ''}`, 'trade-document trade-repeat-page', stateLine);
    const form = root.querySelector('.trade-repeat');
    const scheduleState = form.querySelector('[data-next-run]');
    const renderSchedule = () => {
      const interval = Number(work.every);
      const terms = Number(work.dueDays);
      let text = 'Enter the next document date and payment terms.';
      if (work.next && work.dueDays !== '' && Number.isInteger(terms) && terms >= 0 && terms <= 365) {
        if (work.end && work.next > work.end) text = 'No further dates within this schedule.';
        else text = `Next document: ${date(work.next)} · Due: ${date(addDays(work.next, terms))}${interval > 0 && Number.isInteger(interval) ? ` · ${repeatCadence(interval, work.unit)}` : ''}`;
      }
      scheduleState.textContent = text;
      root.querySelector('[data-repeat-state]').textContent = ui.repeatEdit.dirty ? ' · Unsaved changes' : '';
    };
    const updated = () => {
      ui.repeatEdit.dirty = true;
      updateGrid(form, work.items);
      renderSchedule();
    };
    updateGrid(form, work.items);
    renderSchedule();
    form.oninput = event => {
      const node = event.target;
      const row = node.closest('[data-line]');
      if (row) changeLine(work.items, row, node);
      else work[node.name] = node.value;
      updated();
    };
    form.onsubmit = event => event.preventDefault();

    function readTemplate() {
      const every = Number(work.every);
      const terms = Number(work.dueDays);
      if (!work.name.trim()) return 'Enter a template name.';
      if (!contact(work.contactId) || contact(work.contactId).archived) return 'Select an active contact.';
      if (!Number.isInteger(every) || every < 1 || every > 120) return 'Enter a repeat interval from 1 to 120.';
      if (!/^\d{4}-\d\d-\d\d$/.test(work.next)) return 'Enter a next document date.';
      if (work.end && work.end < work.next && (record?.end !== work.end || record?.next !== work.next)) return 'End date must be on or after the next document date.';
      if (work.dueDays === '' || !Number.isInteger(terms) || terms < 0 || terms > 365) return 'Enter payment terms from 0 to 365 days.';
      const problem = validateLines(kind, work.items);
      if (problem) return problem;
      const anchorDay = record?.next === work.next && record.unit === work.unit ? record.anchorDay : Number(work.next.slice(-2));
      return { ...work, name: work.name.trim(), reference: work.reference.trim(), every, dueDays: terms, anchorDay, items: validLines(work.items) };
    }

    function nextDocument(template) {
      return { kind, contactId: template.contactId, reference: template.reference, date: template.next, due: addDays(template.next, template.dueDays), items: template.items };
    }

    page(root).onclick = event => {
      const trigger = event.target.closest('button');
      const action = trigger?.dataset.action;
      if (!action || changeGridRows(form, kind, work.items, action, trigger, updated)) return;
      if (action === 'back-repeat') {
        const leave = () => { delete ui.repeatEdit; follow(back); };
        if (ui.repeatEdit.dirty) modal(root, 'Discard template changes?', '<p>The saved schedule and issued documents will not change.</p>', 'Discard changes', leave, trigger);
        else leave();
        return;
      }
      if (['toggle-repeat', 'issue-repeat'].includes(action) && ui.repeatEdit.dirty) return error(form, 'Save your changes before using this schedule.');
      if (action === 'toggle-repeat') {
        CB.change(data => { data.repeating.find(row => row.id === record.id).active = !record.active; });
        delete ui.repeatEdit;
        CB.notice(record.active ? 'Repeating template stopped.' : 'Repeating template started.');
        CB.render('[data-action="toggle-repeat"]');
        return;
      }
      const template = readTemplate();
      if (typeof template === 'string') return error(form, template);
      if (action === 'preview-repeat') {
        const document = nextDocument(template);
        const caption = repeatingStatus(template) === 'Completed' ? 'No further dates in this schedule. The last saved line defaults are shown.' : `Next document · ${date(document.date)} · Due ${date(document.due)}`;
        modal(root, 'Preview repeating template', `<p>${e(caption)}</p>${documentFields(document)}${readLines(document)}${totalsMarkup(getTotals(document.items))}`, undefined, undefined, trigger);
      }
      if (action === 'save-repeat') {
        const saved = { ...template, id: record?.id ?? CB.id('repeat') };
        CB.change(data => {
          const rows = data.repeating ??= [];
          if (record) rows[rows.findIndex(row => row.id === record.id)] = saved;
          else rows.push(saved);
        });
        delete ui.repeatEdit;
        CB.notice('Repeating template saved.');
        if (record) CB.render('[data-action="save-repeat"]');
        else follow(repeatUrl(kind, { id: saved.id, return: queueUrl }));
      }
      if (action === 'issue-repeat') {
        const document = nextDocument(template);
        const next = advanceRepeat(template);
        const advance = template.end && next > template.end ? 'This is the final occurrence in the schedule.' : `The next occurrence after this is ${date(next)}.`;
        modal(root, 'Issue next draft', `<p>Create one ${e(mode.name.toLowerCase())} dated ${e(date(document.date))} for ${e(contact(document.contactId)?.name)} · ${amount(CB.docTotal(document), true)}.</p><p>${e(advance)} Nothing posts until you approve the draft.</p>`, 'Issue draft', () => {
          const savedTemplate = repeatingTemplates(kind).find(row => row.id === record.id);
          if (repeatingStatus(savedTemplate) !== 'Active' || savedTemplate.next !== template.next) return 'This occurrence is no longer available. Reopen the template.';
          const draft = { ...document, id: CB.id(kind), number: nextNumber(kind), status: 'draft', repeatId: record.id, history: [] };
          history(draft, `Issued from repeating template ${record.name}`);
          CB.change(data => {
            data.docs.push(draft);
            data.repeating.find(row => row.id === record.id).next = next;
          });
          delete ui.repeatEdit;
          CB.notice(`${mode.name} draft issued.`);
          follow(editUrl(kind, { id: draft.id, return: current }));
        }, trigger);
      }
    };
  }

  const unavailable = (root, message, kind) => {
    view(root, 'Document not found', kind ? link(modes[kind].plural, modes[kind].list) : link('Home', 'home'), '', `<p>${e(message)}</p>`);
  };
  CB.route('sales', root => overview(root, 'sales'));
  CB.route('purchases', root => overview(root, 'purchases'));
  for (const [kind, mode] of Object.entries(modes)) CB.route(mode.list, (root, route) => queue(root, route, kind));
  CB.route('products', products);
  CB.route('document', (root, route) => {
    const doc = book().docs.find(row => row.id === route.params.id && (!route.params.kind || row.kind === route.params.kind));
    if (doc?.kind === 'credit') creditDetail(root, route, doc);
    else if (doc) detail(root, route, doc);
    else unavailable(root, 'This record does not exist in the selected organization.', Object.hasOwn(modes, route.params.kind) ? route.params.kind : undefined);
  });
  CB.route('document-edit', (root, route) => {
    const { kind, id } = route.params;
    if (!Object.hasOwn(modes, kind)) return unavailable(root, 'Choose a document type to start.');
    const doc = id ? book().docs.find(row => row.id === id && row.kind === kind) : undefined;
    if (id && (!doc || !editable(doc))) return unavailable(root, 'Only a draft or a document awaiting approval can be edited here.', kind);
    editor(root, route, kind, doc);
  });
  CB.route('document-repeat', (root, route) => {
    const { kind, id } = route.params;
    if (!isFinancial(kind)) return unavailable(root, 'Open Invoices or Bills to manage repeating templates.');
    const record = id && repeatingTemplates(kind).find(row => row.id === id);
    if (id && !record) return unavailable(root, 'This repeating template does not exist in the selected organization.', kind);
    repeatingEditor(root, route, kind, record);
  });
  CB.route('credit-note', (root, route) => {
    const { kind, id } = route.params;
    if (!isFinancial(kind)) return unavailable(root, 'Open Invoices or Bills to create a credit note.');
    const note = id ? credits().find(row => row.id === id && creditKind(row) === kind && row.status === 'draft') : undefined;
    if (id && !note) return unavailable(root, 'This draft credit note does not exist in the selected organization.', kind);
    editor(root, route, kind, note, true);
  });
})();
