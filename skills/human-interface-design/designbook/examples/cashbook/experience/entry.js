(() => {
  'use strict';

  const CB = window.CB;
  const esc = CB.escape;
  const amount = CB.money;
  const today = CB.today;
  const dollars = cents => `${cents < 0 ? '−' : ''}$${amount(Math.abs(cents))}`;
  const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  const link = (text, name, params, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(CB.href(name, params))}">${esc(text)}</a>`;
  const current = active => active ? ' aria-current="page"' : '';
  const selected = active => active ? ' selected' : '';
  const disabled = active => active ? ' disabled' : '';
  const labels = { invoice: 'Invoice', quote: 'Quote', bill: 'Bill', order: 'Purchase order', credit: 'Credit note' };
  const statuses = { draft: 'Draft', awaitingApproval: 'Awaiting approval', awaitingPayment: 'Awaiting payment', paid: 'Paid', sent: 'Sent', accepted: 'Accepted', declined: 'Declined', invoiced: 'Invoiced', billed: 'Billed', void: 'Void', approved: 'Approved', allocated: 'Allocated' };
  const reportNames = {
    'profit-loss': 'Income Statement (Profit and Loss)', 'balance-sheet': 'Balance Sheet',
    'aged-receivables': 'Accounts Receivable Aging Summary', 'aged-payables': 'Accounts Payable Aging Summary',
    'bank-reconciliation': 'Bank Reconciliation Summary', transactions: 'Account Transactions', 'sales-tax': 'Sales Tax Report',
  };
  const settingsNames = { organization: 'Organization details', sales: 'Sales settings', purchases: 'Purchases settings', reporting: 'Reporting settings', accounting: 'Accounting settings', contacts: 'Contacts settings' };
  const contactTabs = { all: 'All contacts', customers: 'Customers', suppliers: 'Suppliers', archived: 'Archived' };
  const detailTabs = { activity: 'Activity', details: 'Contact details', financial: 'Financial details' };
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });
  const monthStart = `${today.slice(0, 7)}-01`;
  const dateOf = iso => new Date(`${iso}T00:00:00Z`);
  const datePlus = (iso, days) => new Date(dateOf(iso).getTime() + days * 86_400_000).toISOString().slice(0, 10);
  const defaultBank = data => data.bankAccounts[0]?.id;
  const isLiveStatement = row => !row.deleted;
  const isReceivable = doc => doc.kind === 'invoice';
  const isPayable = doc => doc.kind === 'bill';
  const isPostedTrade = doc => isReceivable(doc) || isPayable(doc) ? ['awaitingPayment', 'paid'].includes(doc.status) : false;
  const linkedStatementIds = data => new Set(data.reconciliations.map(row => row.statementId));
  const docLink = (text, doc) => link(text, 'document', { id: doc.id, kind: doc.kind });
  const moneyCell = cents => `<td class="hid-worklist-number">${amount(cents)}</td>`;
  const returnParams = params => params.from && Object.hasOwn(contactTabs, params.from) ? { tab: params.from } : { tab: 'all' };

  function glyph(name) {
    const path = {
      plus: '<path d="M9 3.5v11m-5.5-5.5h11"/>', search: '<circle cx="7.5" cy="7.5" r="4.25"/><path d="m11 11 4 4"/>',
      close: '<path d="m4.5 4.5 9 9m0-9-9 9"/>', bell: '<path d="M5 7.5a4 4 0 1 1 8 0v3l1.5 2h-11L5 10.5zm2 7a2 2 0 0 0 4 0"/>',
      user: '<circle cx="9" cy="6" r="2.7"/><path d="M3.5 15c.5-2.7 2.4-4.1 5.5-4.1s5 1.4 5.5 4.1"/>',
    }[name];
    return `<svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  }

  function menuItem(text, route, params) { return { text, route, params }; }
  const setting = section => menuItem(settingsNames[section], 'settings', { section });
  const make = kind => menuItem(labels[kind], 'document-edit', { kind });
  const contactList = tab => menuItem(contactTabs[tab], 'contacts', { tab });
  const menuSections = [
    { id: 'sales', title: 'Sales', groups: [
      ['', [menuItem('Sales overview', 'sales'), menuItem('Invoices', 'invoices'), menuItem('Quotes', 'quotes'), menuItem('Products and services', 'products'), contactList('customers')]], ['', [setting('sales')]],
    ] },
    { id: 'purchases', title: 'Purchases', groups: [
      ['', [menuItem('Purchases overview', 'purchases'), menuItem('Bills', 'bills'), menuItem('Purchase orders', 'orders'), contactList('suppliers')]], ['', [setting('purchases')]],
    ] },
    { id: 'reporting', title: 'Reporting', groups: [ ['', [menuItem('All reports', 'reports')]] ] },
    { id: 'accounting', title: 'Accounting', groups: [
      ['Banking', [menuItem('Bank accounts', 'banks'), menuItem('Bank rules', 'bank-rules')]],
      ['Accounting tools', [menuItem('Chart of accounts', 'chart'), menuItem('Manual journals', 'journals')]], ['', [setting('accounting')]],
    ] },
    { id: 'tax', title: 'Tax', groups: [ ['', [menuItem('Sales tax report', 'report', { name: 'sales-tax' })]] ] },
    { id: 'contacts', title: 'Contacts', groups: [ ['', [contactList('all'), contactList('customers'), contactList('suppliers')]], ['', [setting('contacts')]] ] },
  ];

  function activeMenu(route, data) {
    if (route.name === 'settings') return route.params.section;
    if (route.name === 'report') return route.params.name === 'sales-tax' ? 'tax' : 'reporting';
    if (route.name === 'reports') return 'reporting';
    if (route.name.startsWith('bank') || ['chart', 'account-edit', 'journals', 'journal', 'journal-edit'].includes(route.name)) return 'accounting';
    if (route.name.startsWith('contact')) return 'contacts';
    if (['invoices', 'quotes', 'products', 'sales'].includes(route.name)) return 'sales';
    if (['bills', 'orders', 'purchases'].includes(route.name)) return 'purchases';
    if (route.name.startsWith('document') || route.name === 'credit-note') {
      const { id, kind, side } = route.params;
      const creditSide = side ?? (kind === 'credit' ? data.docs.find(doc => doc.id === id)?.side : undefined);
      return kind === 'bill' || kind === 'order' || creditSide === 'purchases' ? 'purchases' : 'sales';
    }
    return route.name;
  }

  function menuGroups(groups, route) {
    return groups.filter(([, items]) => items.length).map(([title, items]) => `<div class="entry-menu-group">${title ? `<strong>${esc(title)}</strong>` : ''}${items.map(({ text, route: name, params }) => {
      const target = CB.href(name, params);
      const onPage = CB.href(route.name, route.params) === target;
      return `<a href="${esc(target)}"${current(onPage)}>${esc(text)}</a>`;
    }).join('')}</div>`).join('');
  }

  function disclosure(id, caption, panel, { active = false, style = '', label = '' } = {}) {
    return `<div class="entry-disclosure ${style}"><button class="entry-nav-button${active ? ' entry-active' : ''}" type="button" data-menu="${id}" aria-controls="entry-menu-${id}" aria-expanded="false"${label ? ` aria-label="${label}"` : ''}>${caption}</button><div class="entry-menu" id="entry-menu-${id}" hidden>${panel}</div></div>`;
  }

  const compact = matchMedia('(max-width: 950px)');
  let activeDisclosure;
  let activeDialog;
  let overlayTrigger;
  let searchContext;
  let chromeRoot;

  function closeMenu(restore = false) {
    if (!activeDisclosure) return;
    const { trigger, panel } = activeDisclosure;
    activeDisclosure = null;
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restore) trigger.focus();
  }

  function openMenu(trigger) {
    if (activeDisclosure?.trigger === trigger) { closeMenu(); return; }
    closeMenu();
    const panel = document.getElementById(trigger.getAttribute('aria-controls'));
    activeDisclosure = { trigger, panel };
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  }

  function closeOverlay(restore = true) {
    if (!activeDialog) return;
    const dialog = activeDialog;
    const trigger = overlayTrigger;
    activeDialog = null;
    overlayTrigger = null;
    dialog.close();
    if (restore && trigger.isConnected) trigger.focus();
  }

  function showOverlay(name, trigger) {
    closeMenu();
    if (activeDialog) closeOverlay(false);
    const dialog = chromeRoot.querySelector(`#entry-${name}`);
    activeDialog = dialog;
    overlayTrigger = trigger;
    dialog.showModal();
    if (name === 'search') dialog.querySelector('input').focus();
  }

  CB.chrome((root, route) => {
    closeMenu();
    closeOverlay(false);
    chromeRoot = root;
    root.dataset.area = 'entry-chrome';
    const data = CB.data();
    const active = activeMenu(route, data);
    const navMenus = menuSections.map(section => ({ ...section, groups: section.id === 'reporting' ? [
      ...section.groups, ['Favorites', data.favouriteReports.filter(slug => reportNames[slug]).map(slug => menuItem(reportNames[slug], 'report', { name: slug }))], ['', [setting('reporting')]],
    ] : section.groups }));
    const home = `<a class="entry-nav-button${active === 'home' ? ' entry-active' : ''}" href="${CB.href('home')}"${current(active === 'home')}>Home</a>`;
    const browse = `<div class="entry-menu-group">${link('Home', 'home')}</div>${navMenus.map(section => `<details class="entry-browse-group"${active === section.id ? ' open' : ''}><summary>${section.title}</summary>${menuGroups(section.groups, route)}</details>`).join('')}`;
    const org = `<div class="entry-menu-group entry-org-current"><b>${esc(data.org.name)}</b><small>${esc(data.org.currency)} · United States</small></div><div class="entry-menu-group"><strong>Switch organization</strong>${CB.orgs().filter(company => company.id !== data.org.id).map(company => `<button type="button" data-org="${esc(company.id)}"><span class="entry-org-badge" aria-hidden="true">${esc(company.initials)}</span>${esc(company.name)}</button>`).join('')}</div><div class="entry-menu-group">${link('Settings', 'settings')}</div>`;
    const create = [make('invoice'), make('bill'), menuItem('Contact', 'contact-edit'), make('quote'), make('order'), menuItem('Manual journal', 'journal-edit')];
    const bankId = defaultBank(data);
    const bankActions = [['Spend money', 'spend'], ['Receive money', 'receive'], ['Transfer money', 'transfer']].filter(([, kind]) => bankId && (kind !== 'transfer' || data.bankAccounts.length > 1)).map(([text, kind]) => menuItem(text, 'bank-create', { bank: bankId, kind }));
    const unread = notificationItems(data).filter(row => !row.read).length;
    root.innerHTML = `<nav class="entry-chrome-bar" aria-label="Main navigation">${disclosure('organization', `<span class="entry-org-badge" aria-hidden="true">${esc(data.org.initials)}</span><span class="entry-org-label">${esc(data.org.name)}</span><span class="entry-chevron" aria-hidden="true"></span>`, org, { style: 'entry-organization' })}
      <div class="entry-desktop-nav">${home}${navMenus.map(({ id, title, groups }) => disclosure(id, title, menuGroups(groups, route), { active: active === id })).join('')}</div>
      ${disclosure('browse', 'Browse <span class="entry-chevron" aria-hidden="true"></span>', browse, { style: 'entry-compact-nav' })}
      <div class="entry-utilities">${disclosure('create', glyph('plus'), '<div class="entry-menu-title">Create new</div>' + menuGroups([['', create], ['', bankActions]], route), { style: 'entry-icon entry-align-end', label: 'Create new' })}
      <button class="entry-nav-button entry-icon" type="button" data-overlay="search" aria-label="Search" aria-haspopup="dialog" aria-keyshortcuts="/" title="Search (/)">${glyph('search')}</button>
      <button class="entry-nav-button entry-icon" type="button" data-overlay="notifications" aria-label="Notifications${unread ? `, ${unread} unread` : ''}" aria-haspopup="dialog">${glyph('bell')}<span class="entry-unread" aria-hidden="true"${unread ? '' : ' hidden'}></span></button>
      ${disclosure('profile', glyph('user'), `<div class="entry-menu-group entry-org-current"><b>Advisor</b><small>${esc(data.org.name)} · Advisor access</small></div><div class="entry-menu-group">${link('Organization settings', 'settings', { section: 'organization' })}</div>`, { style: 'entry-icon entry-align-end', label: 'Profile' })}</div></nav>
      <dialog class="entry-drawer" id="entry-search" aria-labelledby="entry-search-title"><div class="entry-drawer-head"><h2 id="entry-search-title">Search ${esc(data.org.name)}</h2><button class="button entry-dialog-close" type="button" data-close-drawer aria-label="Close search">${glyph('close')}</button></div>
      <form class="entry-search-fields" role="search"><label>Search <input type="search" name="query" placeholder="Name, number or reference" autocomplete="off"></label><label for="entry-search-filter">Filter by <select id="entry-search-filter" name="filter" aria-label="Filter search results by type"><option value="">All types</option>${[ ['contacts', 'Contacts'], ['documents', 'Documents'], ['transactions', 'Bank transactions'], ['statements', 'Bank statements'], ['journals', 'Manual journals'] ].map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label></form><p class="entry-result-count" role="status"></p><div class="entry-search-results"></div></dialog>
      <dialog class="entry-drawer" id="entry-notifications" aria-labelledby="entry-notifications-title"><div class="entry-drawer-head"><h2 id="entry-notifications-title">Notifications</h2><button class="button entry-dialog-close" type="button" data-close-drawer aria-label="Close notifications" autofocus>${glyph('close')}</button></div><div class="entry-notification-body"></div></dialog>`;

    for (const dialog of root.querySelectorAll('dialog')) {
      dialog.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        closeOverlay();
      }, { capture: true });
      dialog.addEventListener('cancel', event => { event.preventDefault(); closeOverlay(); });
      dialog.addEventListener('click', event => {
        if (event.target.closest('[data-close-drawer]')) { closeOverlay(); return; }
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientY < bounds.top || event.clientX >= bounds.right || event.clientY >= bounds.bottom) closeOverlay();
      });
    }

    const search = root.querySelector('#entry-search');
    if (searchContext?.org !== data.org.id) searchContext = { org: data.org.id, query: '', filter: '' };
    const form = search.querySelector('form');
    const results = search.querySelector('.entry-search-results');
    form.elements.query.value = searchContext.query;
    form.elements.filter.value = searchContext.filter;
    const refreshSearch = () => {
      searchContext.query = form.elements.query.value;
      searchContext.filter = form.elements.filter.value;
      renderSearch(data, searchContext, results, search.querySelector('.entry-result-count'));
    };
    form.addEventListener('input', refreshSearch);
    form.addEventListener('submit', event => { event.preventDefault(); results.querySelector('a')?.focus(); });
    form.elements.query.addEventListener('focus', refreshSearch, { once: true });

    const noticeBody = root.querySelector('.entry-notification-body');
    noticeBody.addEventListener('click', event => {
      const mark = event.target.closest('[data-notice-id], [data-notice-all]');
      if (!mark) return;
      markNotifications(mark.hasAttribute('data-notice-all') ? notificationItems(CB.data()).map(row => row.id) : [mark.dataset.noticeId]);
      if (mark.matches('button')) {
        renderNotifications(root, noticeBody);
        root.querySelector('#entry-notifications .entry-dialog-close').focus();
      } else {
        setUnread(root, notificationItems(CB.data()).filter(row => !row.read).length);
      }
    });
    root.onclick = event => {
      const menu = event.target.closest('[data-menu]');
      const overlay = event.target.closest('[data-overlay]');
      const company = event.target.closest('[data-org]');
      const href = event.target.closest('a[href]');
      if (menu) openMenu(menu);
      else if (overlay) {
        if (overlay.dataset.overlay === 'notifications') renderNotifications(root, noticeBody);
        showOverlay(overlay.dataset.overlay, overlay);
      } else if (company) { closeMenu(); CB.useOrg(company.dataset.org); }
      else if (href && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        const staysOnPage = href.hash === CB.href(route.name, route.params);
        if (activeDialog) closeOverlay(staysOnPage);
        if (activeDisclosure) closeMenu(staysOnPage);
      }
    };
  });

  document.addEventListener('pointerdown', event => {
    if (activeDisclosure && !activeDisclosure.trigger.parentElement.contains(event.target)) closeMenu();
  });
  document.addEventListener('focusin', event => {
    if (activeDisclosure && !activeDisclosure.trigger.parentElement.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (!chromeRoot || event.defaultPrevented || !CB.host.active || !CB.host.visible) return;
    if (event.key === 'Escape' && activeDisclosure) {
      event.preventDefault();
      closeMenu(true);
    } else if (event.key === 'ArrowDown' && event.target.matches('[data-menu]')) {
      event.preventDefault();
      if (activeDisclosure?.trigger !== event.target) openMenu(event.target);
      activeDisclosure.panel.querySelector('summary, a, button')?.focus();
    } else if (event.key === '/' && !activeDialog && !document.querySelector('dialog[open]') && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) {
      event.preventDefault();
      showOverlay('search', chromeRoot.querySelector('[data-overlay="search"]'));
    }
  });
  compact.addEventListener('change', event => {
    if (!chromeRoot) return;
    const disappearing = chromeRoot.querySelector(event.matches ? '.entry-desktop-nav' : '.entry-compact-nav');
    const restore = disappearing.contains(document.activeElement) || (activeDisclosure && disappearing.contains(activeDisclosure.trigger));
    if (!restore) return;
    closeMenu();
    const focus = event.matches ? chromeRoot.querySelector('[data-menu="browse"]') :
      chromeRoot.querySelector('.entry-desktop-nav .entry-active') ?? chromeRoot.querySelector('.entry-desktop-nav > a');
    focus.focus();
  });

  function matches(words, fields) {
    const text = fields.filter(value => value != null).join(' ').toLocaleLowerCase();
    return words.every(word => text.includes(word));
  }

  function words(query) { return query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean); }

  function renderSearch(data, { query, filter }, root, status) {
    const terms = words(query);
    if (!terms.length) {
      status.textContent = '';
      root.innerHTML = '<p class="muted">Enter a contact name, document number, bank reference, or amount.</p>';
      return;
    }
    const contactName = new Map(data.contacts.map(contact => [contact.id, contact.name]));
    const matchedStatements = linkedStatementIds(data);
    const groups = [
      ['contacts', 'Contacts', data.contacts, row => [row.name, row.email, row.phone], row => [row.name, [row.email, row.archived ? 'Archived' : ''].filter(Boolean).join(' · '), 'contact', { id: row.id }]],
      ['documents', 'Documents', data.docs, row => [row.number, row.reference, contactName.get(row.contactId), labels[row.kind], amount(CB.docTotal(row)), ...row.items.map(line => line.description)], row => [row.number, [labels[row.kind], contactName.get(row.contactId), row.reference].filter(Boolean).join(' · '), 'document', { kind: row.kind, id: row.id }]],
      ['transactions', 'Bank transactions', data.transactions, row => [row.payee, row.reference, row.memo, amount(row.cents)], row => [row.payee || row.reference || 'Untitled transaction', ['Account transaction', row.reference, CB.date(row.date), dollars(row.cents)].filter(Boolean).join(' · '), 'bank-transaction', { id: row.id }]],
      ['statements', 'Bank statements', data.statements.filter(isLiveStatement), row => [row.payee, row.reference, row.description, amount(row.cents)], row => [row.payee || row.reference || 'Untitled statement line', ['Bank statement line', row.reference, CB.date(row.date), dollars(row.cents)].filter(Boolean).join(' · '), 'bank', { id: row.bankId, statement: row.id, tab: matchedStatements.has(row.id) ? 'statements' : 'reconcile' }]],
      ['journals', 'Manual journals', data.journals, row => [row.number, row.narration, row.date], row => [row.narration, [row.number, CB.date(row.date), row.status].filter(Boolean).join(' · '), 'journal', { id: row.id }]],
    ];
    let count = 0;
    root.innerHTML = groups.filter(([key]) => !filter || filter === key).map(([, title, rows, fields, describe]) => {
      const hits = rows.filter(row => matches(terms, fields(row)));
      count += hits.length;
      if (!hits.length) return '';
      return `<section class="entry-results-group"><h3>${title}</h3><ul>${hits.map(row => {
        const [headline, subline, route, params] = describe(row);
        return `<li><a href="${esc(CB.href(route, params))}"><b>${esc(headline)}</b>${subline ? `<small>${esc(subline)}</small>` : ''}</a></li>`;
      }).join('')}</ul></section>`;
    }).join('');
    status.textContent = count ? plural(count, 'result') : 'No results. Try another term or filter.';
  }

  function notificationItems(data) {
    const read = new Set(data.preferences.readNotifications);
    const linked = linkedStatementIds(data);
    const rows = [];
    for (const doc of data.docs) {
      const state = CB.docStatus(doc);
      const overdue = state === 'awaitingPayment' && doc.due && doc.due < today;
      if (!overdue && state !== 'awaitingApproval') continue;
      const person = data.contacts.find(contact => contact.id === doc.contactId);
      rows.push({ id: `${doc.id}:${overdue ? doc.due : state}`, date: overdue ? doc.due : doc.date, title: `${labels[doc.kind]} ${doc.number} ${overdue ? 'is overdue' : 'awaits approval'}`, description: [person?.name, dollars(overdue ? CB.due(doc) : CB.docTotal(doc))].filter(Boolean).join(' · '), href: CB.href('document', { id: doc.id, kind: doc.kind }) });
    }
    for (const line of data.statements) {
      if (!isLiveStatement(line) || linked.has(line.id)) continue;
      rows.push({ id: `statement:${line.id}`, date: line.date, title: `Reconcile ${line.payee || line.reference || 'statement line'}`, description: [line.reference, dollars(line.cents)].filter(Boolean).join(' · '), href: CB.href('bank', { id: line.bankId, tab: 'reconcile', statement: line.id }) });
    }
    return rows.sort((a, b) => b.date.localeCompare(a.date)).map(row => ({ ...row, read: read.has(row.id) }));
  }

  function markNotifications(ids) {
    CB.change(data => {
      data.preferences.readNotifications = [...new Set([...(data.preferences.readNotifications ?? []), ...ids])];
    });
  }

  function setUnread(root, unread) {
    const trigger = root.querySelector('[data-overlay="notifications"]');
    trigger.setAttribute('aria-label', `Notifications${unread ? `, ${unread} unread` : ''}`);
    trigger.querySelector('.entry-unread').hidden = !unread;
  }

  function renderNotifications(root, body) {
    const notices = notificationItems(CB.data());
    const unread = notices.filter(row => !row.read).length;
    setUnread(root, unread);
    body.innerHTML = `${unread ? '<div class="entry-notification-actions"><button type="button" class="button" data-notice-all>Mark all as read</button></div>' : ''}${notices.length ? `<ul class="entry-results-group">${notices.map(row => `<li><a href="${esc(row.href)}" data-notice-id="${esc(row.id)}" class="${row.read ? '' : 'entry-notice-new'}"><b>${esc(row.title)}</b><small>${row.read ? '' : 'Unread · '}${esc(CB.date(row.date))} · ${esc(row.description)}</small></a></li>`).join('')}</ul>` : '<p class="muted">No current work notifications.</p>'}`;
  }

  function banking(data) {
    const linked = linkedStatementIds(data);
    return data.bankAccounts.map(bank => {
      let statement = bank.opening;
      let recorded = bank.opening;
      const daily = new Map();
      let last = '';
      let pending = 0;
      for (const line of data.statements) if (line.bankId === bank.id && isLiveStatement(line)) {
        daily.set(line.date, (daily.get(line.date) ?? 0) + line.cents);
        statement += line.cents;
        if (line.date > last) last = line.date;
        if (!linked.has(line.id)) pending++;
      }
      for (const txn of data.transactions) if (txn.bankId === bank.id) recorded += txn.cents;
      return { ...bank, statement, recorded, last, pending, daily };
    });
  }

  function dueSummary(docs, kind) {
    const summary = { open: 0, total: 0, late: 0, drafts: 0, draftsTotal: 0, approval: 0, approvalTotal: 0, buckets: [0, 0, 0, 0] };
    const weekday = dateOf(today).getUTCDay() || 7;
    const weekEnd = datePlus(today, 7 - weekday);
    const nextEnd = datePlus(weekEnd, 7);
    for (const doc of docs) {
      if (doc.kind !== kind) continue;
      const status = CB.docStatus(doc);
      if (status === 'draft') { summary.drafts++; summary.draftsTotal += CB.docTotal(doc); }
      else if (status === 'awaitingApproval') { summary.approval++; summary.approvalTotal += CB.docTotal(doc); }
      else if (status === 'awaitingPayment') {
        const outstanding = CB.due(doc);
        const bucket = !doc.due ? 3 : doc.due < today ? 0 : doc.due <= weekEnd ? 1 : doc.due <= nextEnd ? 2 : 3;
        summary.open++;
        summary.total += outstanding;
        summary.buckets[bucket] += outstanding;
        if (bucket === 0) summary.late++;
      }
    }
    return { ...summary, weekEnd, nextEnd };
  }

  function charts(buckets, label) {
    const max = Math.max(1, ...buckets.map(bucket => Math.abs(bucket.value)));
    return `<ul class="entry-chart" aria-label="${esc(label)}" style="--bars:${buckets.length}">${buckets.map(({ name, value, period, tone }) => `<li tabindex="0" aria-label="${esc(`${name}${period ? `, ${period}` : ''}: ${dollars(value)}`)}"><span class="entry-plot" aria-hidden="true"><span class="${tone ?? ''}" style="--height:${Math.abs(value) / max * 100}%"></span></span><span class="entry-plot-label">${esc(name)}</span><span class="entry-plot-value" aria-hidden="true"><b>${dollars(value)}</b>${period ? `<small>${esc(period)}</small>` : ''}</span></li>`).join('')}</ul>`;
  }

  function statementHistory(bank) {
    if (!bank.daily.size) return '';
    const days = [...bank.daily.keys()].sort().slice(-14);
    let balance = bank.statement;
    const closes = new Array(days.length);
    for (let i = days.length - 1; i >= 0; i--) {
      closes[i] = balance;
      balance -= bank.daily.get(days[i]);
    }
    const low = Math.min(balance, ...closes);
    const span = Math.max(balance, ...closes) - low || 1;
    const y = value => 52 - (value - low) * 44 / span;
    const start = Date.parse(days[0]) - 86400000;
    const period = Date.parse(bank.last) - start;
    const x = date => 4 + 292 * (Date.parse(date) - start) / period;
    const path = `M4 ${y(balance)}` + days.map((day, i) => ` H${x(day)} V${y(closes[i])}`).join('');
    return `<details class="entry-trend"><summary aria-label="Statement closing balances for ${esc(bank.name)}">
      <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="${path} V60 H4 Z" fill="currentColor" fill-opacity=".09"/>
        <path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
        ${days.map((day, i) => `<circle cx="${x(day)}" cy="${y(closes[i])}" r="3" fill="currentColor" stroke="white"/>`).join('')}
      </svg>
      <span><span>${days.length === 1 ? 'Opening' : CB.date(days[0])}</span><span>${CB.date(bank.last)}</span></span></summary>
      <ol>${days.map((day, i) => `<li>${CB.date(day)} <b>${dollars(closes[i])}</b></li>`).join('')}</ol>
    </details>`;
  }

  function bankCard(bank) {
    const params = { id: bank.id };
    return `<small>${esc(bank.number)}</small><div class="entry-amounts"><span><strong>${amount(bank.statement)}</strong><small>Statement balance</small></span><span><strong>${amount(bank.recorded)}</strong><small>Balance in Xero</small></span></div>${statementHistory(bank)}<p class="entry-balance-diff"><span>Balance difference</span><b class="hid-worklist-number">${amount(bank.statement - bank.recorded)}</b></p><div class="entry-actions">${bank.pending ? link(`Reconcile ${plural(bank.pending, 'item')}`, 'bank', { ...params, tab: 'reconcile' }, 'button primary') : link('View account transactions', 'bank', { ...params, tab: 'transactions' }, 'button')}${link('Import bank statement', 'bank', { ...params, tab: 'statements', import: '1' })}</div>`;
  }

  function tasksCard(banks, invoices, bills) {
    const rows = banks.filter(bank => bank.pending).map(bank => [`${plural(bank.pending, 'item')} to reconcile`, `${bank.name} · ${bank.number}`, 'bank', { id: bank.id, tab: 'reconcile' }, false]);
    if (invoices.late) rows.push([plural(invoices.late, 'overdue invoice'), '', 'invoices', { tab: 'awaitingPayment', overdue: '1' }, true]);
    if (bills.late) rows.push([plural(bills.late, 'overdue bill'), '', 'bills', { tab: 'awaitingPayment', overdue: '1' }, true]);
    if (invoices.approval) rows.push([`${plural(invoices.approval, 'invoice')} awaiting approval`, '', 'invoices', { tab: 'awaitingApproval' }, false]);
    if (bills.approval) rows.push([`${plural(bills.approval, 'bill')} awaiting approval`, '', 'bills', { tab: 'awaitingApproval' }, false]);
    return rows.length ? `<ul class="entry-widget-list">${rows.map(([label, hint, route, params, late]) => `<li><a${late ? ' class="overdue"' : ''} href="${esc(CB.href(route, params))}"><span><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ''}</span><span aria-hidden="true">›</span></a></li>`).join('')}</ul>` : '<p class="muted">No transactions waiting for review.</p>';
  }

  function dueCard(kind, summary) {
    const route = kind === 'invoice' ? 'invoices' : 'bills';
    const last = summary.buckets[3];
    const dates = (from, to) => `${CB.date(from)} – ${CB.date(to)}`;
    return `<div class="entry-amounts"><span><strong>${amount(summary.total)}</strong>${link(`${summary.open} awaiting payment`, route, { tab: 'awaitingPayment' })}</span><span class="${summary.late ? 'overdue' : ''}"><strong>${amount(summary.buckets[0])}</strong>${summary.late ? link(`${summary.late} overdue`, route, { tab: 'awaitingPayment', overdue: '1' }, 'overdue') : '<small>0 overdue</small>'}</span></div>${charts([
      { name: 'Overdue', value: summary.buckets[0], period: `Before ${CB.date(today)}`, tone: 'entry-bar-late' },
      { name: 'This week', value: summary.buckets[1], period: dates(today, summary.weekEnd) },
      { name: 'Next week', value: summary.buckets[2], period: dates(datePlus(summary.weekEnd, 1), summary.nextEnd) },
      ...(last ? [{ name: 'Later', value: last, period: `After ${CB.date(summary.nextEnd)} or undated` }] : []),
    ], 'Outstanding amounts by due date')}
    <ul class="entry-widget-list">${[[plural(summary.drafts, 'draft'), 'draft', summary.draftsTotal], [`${summary.approval} awaiting approval`, 'awaitingApproval', summary.approvalTotal]].map(([text, tab, sum]) => `<li><a href="${esc(CB.href(route, { tab }))}"><span>${text}</span><span class="hid-worklist-number">${amount(sum)}</span></a></li>`).join('')}</ul><div class="entry-actions">${link(kind === 'invoice' ? 'New invoice' : 'Add bill', 'document-edit', { kind }, 'button')}${link(`View all ${route}`, route)}</div>`;
  }

  function paymentsCard(data) {
    const invoices = new Map(data.docs.filter(isReceivable).map(doc => [doc.id, doc]));
    const payments = data.transactions.filter(txn => txn.cents > 0 && txn.date <= today && invoices.has(txn.docId)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    return payments.length ? `<ul class="entry-widget-list">${payments.map(txn => `<li><a href="${esc(CB.href('bank-transaction', { id: txn.id }))}"><span>${esc(txn.payee)}<small>${esc(invoices.get(txn.docId).number)} · ${esc(CB.date(txn.date))}</small></span><b class="hid-worklist-number">${amount(txn.cents)}</b></a></li>`).join('')}</ul>` : '<p class="muted">No invoice payments recorded yet.</p>';
  }

  function cashCard(data) {
    let incoming = 0;
    let outgoing = 0;
    for (const txn of data.transactions) {
      if (txn.date < monthStart || txn.date > today || txn.transferId) continue;
      if (txn.cents > 0) incoming += txn.cents;
      else outgoing -= txn.cents;
    }
    return `<p class="muted">${esc(CB.date(monthStart))} – ${esc(CB.date(today))} · excludes transfers</p>${charts([{ name: 'Cash in', value: incoming, tone: 'entry-bar-income' }, { name: 'Cash out', value: outgoing }], 'Bank cash movement')}<div class="entry-actions">${link('View bank accounts', 'banks')}</div>`;
  }

  function watchCard(data) {
    const watched = data.accounts.filter(account => account.watchlist && !account.archived);
    if (!watched.length) return `<p class="muted">No accounts on your watchlist.</p>${link('Choose accounts in Chart of accounts', 'chart')}`;
    return `<ul class="entry-widget-list">${watched.map(account => `<li><a href="${esc(CB.href('report', { name: 'transactions', account: account.id, to: today }))}"><span>${esc(account.name)}<small>${esc(account.code)}</small></span><b class="hid-worklist-number">${amount(window.CashbookLedger.balance(account.id, today))}</b></a></li>`).join('')}</ul>`;
  }

  function netCard(data) {
    const basis = data.preferences.accounting.basis;
    const { income, expenses, net } = window.CashbookLedger.summary(monthStart, today, basis);
    return `<b class="entry-net">${amount(net)}</b><small>${esc(monthName.format(dateOf(today)))} · ${basis === 'cash' ? 'Cash basis' : 'Accrual basis'}</small>${charts([{ name: 'Income', value: income, tone: 'entry-bar-income' }, { name: 'Expenses', value: expenses }], 'Income and expenses')}<div class="entry-actions">${link('View Income Statement (Profit and Loss)', 'report', { name: 'profit-loss', from: monthStart, to: today, basis })}</div>`;
  }

  function home(root) {
    root.dataset.area = 'entry';
    const data = CB.data();
    const banks = banking(data);
    const invoices = dueSummary(data.docs, 'invoice');
    const bills = dueSummary(data.docs, 'bill');
    const widgets = new Map(banks.map(bank => [`bank:${bank.id}`, { title: bank.name, contents: () => bankCard(bank), href: CB.href('bank', { id: bank.id, tab: 'reconcile' }) }]));
    widgets.set('invoices', { title: 'Invoices owed to you', contents: () => dueCard('invoice', invoices) });
    widgets.set('bills', { title: 'Bills to pay', contents: () => dueCard('bill', bills) });
    widgets.set('tasks', { title: 'Tasks', contents: () => tasksCard(banks, invoices, bills) });
    widgets.set('profit', { title: 'Net profit or loss', contents: () => netCard(data) });
    widgets.set('payments', { title: 'Recent invoice payments', contents: () => paymentsCard(data) });
    widgets.set('cash', { title: 'Cash in and out', contents: () => cashCard(data) });
    widgets.set('watchlist', { title: 'Account watchlist', contents: () => watchCard(data) });
    const saved = data.preferences.homeWidgets;
    const baseline = data.preferences.homeCustomized ? saved.filter(id => widgets.has(id)) : [...banks.map(bank => `bank:${bank.id}`), 'invoices', 'bills', 'tasks', 'profit', 'payments'];
    const draft = CB.ui.homeLayout;
    const order = draft ?? baseline;
    const hidden = [...widgets].filter(([id]) => !order.includes(id));
    root.innerHTML = `<section class="page entry-home"><div class="bar"><h1>Business overview</h1><div class="entry-actions">${draft ? `<button type="button" class="button" id="entry-add-widget"${disabled(!hidden.length)}>Add widget</button><button type="button" class="button" id="entry-cancel-layout">Cancel</button><button type="button" class="button primary" id="entry-save-layout">Save homepage</button>` : '<button type="button" class="button" id="entry-edit-layout">Edit homepage</button>'}</div></div>
      <div class="entry-board">${order.map((id, position) => {
        const widget = widgets.get(id);
        return `<article class="entry-widget" data-widget="${esc(id)}"><header><h3>${widget.href ? `<a href="${esc(widget.href)}">${esc(widget.title)}</a>` : esc(widget.title)}</h3>${draft ? `<div class="entry-widget-controls" aria-label="${esc(widget.title)} position"><button type="button" class="button" data-move="-1" aria-label="Move ${esc(widget.title)} earlier"${disabled(position === 0)}>↑</button><button type="button" class="button" data-move="1" aria-label="Move ${esc(widget.title)} later"${disabled(position === order.length - 1)}>↓</button><button type="button" class="button" data-hide-widget aria-label="Hide ${esc(widget.title)}">Hide</button></div>` : ''}</header>${widget.contents()}</article>`;
      }).join('')}</div>${order.length ? '' : '<p class="entry-empty">No widgets displayed. Add a widget in Edit homepage.</p>'}
      ${draft && hidden.length ? `<dialog id="entry-widget-dialog" aria-labelledby="entry-widget-dialog-title"><h2 id="entry-widget-dialog-title">Add widget</h2><ul class="entry-choice-list">${hidden.map(([id, widget]) => `<li><button type="button" class="button" data-show-widget="${esc(id)}">${esc(widget.title)}</button></li>`).join('')}</ul><button type="button" class="button" data-dismiss>Cancel</button></dialog>` : ''}</section>`;
    if (!draft) {
      root.querySelector('#entry-edit-layout').onclick = () => { CB.ui.homeLayout = baseline.slice(); CB.render(hidden.length ? '#entry-add-widget' : '#entry-save-layout'); };
      return;
    }
    root.querySelector('#entry-cancel-layout').onclick = () => { delete CB.ui.homeLayout; CB.render('#entry-edit-layout'); };
    root.querySelector('#entry-save-layout').onclick = () => {
      CB.change(next => { next.preferences.homeWidgets = draft; next.preferences.homeCustomized = true; });
      delete CB.ui.homeLayout;
      CB.render('#entry-edit-layout');
      CB.notice('Homepage saved.');
    };
    const add = root.querySelector('#entry-add-widget');
    const dialog = root.querySelector('#entry-widget-dialog');
    if (dialog) {
      add.onclick = () => dialog.showModal();
      dialog.querySelector('[data-dismiss]').onclick = () => dialog.close();
      dialog.addEventListener('close', () => { if (add.isConnected) add.focus(); });
      dialog.querySelectorAll('[data-show-widget]').forEach(button => {
        button.onclick = () => {
          const id = button.dataset.showWidget;
          dialog.close();
          draft.push(id);
          CB.render(`[data-widget="${CSS.escape(id)}"] [data-hide-widget]`);
        };
      });
    }
    root.querySelectorAll('[data-widget]').forEach(widget => {
      const id = widget.dataset.widget;
      widget.querySelector('[data-hide-widget]').onclick = () => {
        draft.splice(draft.indexOf(id), 1);
        CB.render('#entry-add-widget');
      };
      widget.querySelectorAll('[data-move]').forEach(button => {
        button.onclick = () => {
          const index = draft.indexOf(id);
          const direction = Number(button.dataset.move);
          const next = index + direction;
          [draft[index], draft[next]] = [draft[next], draft[index]];
          const focusDir = next + direction >= 0 && next + direction < draft.length ? direction : -direction;
          CB.render(`[data-widget="${CSS.escape(id)}"] [data-move="${focusDir}"]`);
        };
      });
    });
  }

  function titleBand(title, options = {}) {
    const { crumb = '', detail = '', actions = '', tabs = '' } = options;
    return `<div class="entry-titleband"><div class="entry-bound">${crumb ? `<div class="entry-crumb">${crumb}</div>` : ''}<div class="bar"><div><h1>${esc(title)}</h1>${detail}</div>${actions ? `<div class="entry-actions">${actions}</div>` : ''}</div>${tabs}</div></div>`;
  }

  function contactRoles(data) {
    const roles = new Map();
    for (const doc of data.docs) {
      if (!doc.contactId || doc.status === 'void') continue;
      const role = doc.kind === 'credit' ? (doc.side === 'purchases' ? 2 : 1) : ['invoice', 'quote'].includes(doc.kind) ? 1 : 2;
      roles.set(doc.contactId, (roles.get(doc.contactId) ?? 0) | role);
    }
    return roles;
  }

  function roleOf(contact, roles) { return roles.get(contact.id) ?? { customer: 1, supplier: 2, both: 3 }[contact.kind] ?? 0; }

  function openBalances(docs) {
    const balances = new Map();
    for (const doc of docs) {
      if (!isPostedTrade(doc) || CB.docStatus(doc) !== 'awaitingPayment') continue;
      let balance = balances.get(doc.contactId);
      if (!balance) { balance = { invoice: 0, bill: 0, overdueInvoice: 0, overdueBill: 0 }; balances.set(doc.contactId, balance); }
      const due = CB.due(doc);
      balance[doc.kind] += due;
      if (doc.due && doc.due < today) balance[isReceivable(doc) ? 'overdueInvoice' : 'overdueBill'] += due;
    }
    return balances;
  }

  function dueCell(total = 0, overdue = 0) {
    return `<td class="hid-worklist-number">${amount(total)}${overdue ? `<small class="overdue">${amount(overdue)} overdue</small>` : ''}</td>`;
  }

  function listTab(tab) { return Object.hasOwn(contactTabs, tab) ? tab : 'all'; }

  function contacts(root, { params }) {
    root.dataset.area = 'entry';
    const data = CB.data();
    const state = CB.ui;
    const tab = listTab(params.tab || data.preferences.contacts?.defaultTab);
    const ascending = () => (state.contactDirection ?? data.preferences.contacts?.sort) !== 'desc';
    const roles = contactRoles(data);
    const balances = openBalances(data.docs);
    const list = data.contacts.filter(contact => tab === 'archived' ? contact.archived : !contact.archived && (tab === 'all' || (roleOf(contact, roles) & (tab === 'customers' ? 1 : 2))));
    const tabs = `<nav class="tabs entry-tabs" aria-label="Contact lists">${Object.entries(contactTabs).map(([id, title]) => `<a href="${esc(CB.href('contacts', { tab: id }))}"${current(tab === id)}>${title}</a>`).join('')}</nav>`;
    root.innerHTML = `${titleBand('Contacts', { actions: link('New contact', 'contact-edit', { from: tab }, 'button primary'), tabs })}
      <section class="page"><div class="entry-register"><div class="entry-tools"><label class="entry-search-label">Search contacts<input id="entry-contact-search" type="search" placeholder="Name or email" value="${esc(state.contactQuery ?? '')}"></label><button type="button" class="button" id="entry-contact-sort"></button></div><div class="entry-table hid-worklist-scroll" role="region" aria-label="Contact list" tabindex="0"><table class="hid-worklist-table"><thead><tr><th scope="col" id="entry-name-column">Name</th><th scope="col">Email</th><th scope="col">Phone</th><th scope="col" class="hid-worklist-number">You owe</th><th scope="col" class="hid-worklist-number">They owe</th><th scope="col">Actions</th></tr></thead><tbody></tbody></table></div></div>
      <dialog id="entry-archive-dialog" aria-labelledby="entry-archive-title"><h2 id="entry-archive-title">Archive contact?</h2><p></p><div class="entry-actions"><button type="button" class="button" data-cancel autofocus>Cancel</button><button type="button" class="button primary" data-confirm>Archive</button></div></dialog></section>`;
    const input = root.querySelector('#entry-contact-search');
    const sort = root.querySelector('#entry-contact-sort');
    const body = root.querySelector('tbody');
    const dialog = root.querySelector('#entry-archive-dialog');
    let archiveId;
    let archiveTrigger;
    const refresh = () => {
      const terms = words(state.contactQuery ?? '');
      const asc = ascending();
      sort.textContent = `Name ${asc ? '↑' : '↓'}`;
      sort.setAttribute('aria-label', `Sort by name, ${asc ? 'ascending' : 'descending'}`);
      root.querySelector('#entry-name-column').setAttribute('aria-sort', asc ? 'ascending' : 'descending');
      const visible = list.filter(contact => matches(terms, [contact.name, contact.email])).sort((a, b) => (asc ? 1 : -1) * a.name.localeCompare(b.name));
      body.innerHTML = visible.length ? visible.map(contact => {
        const { invoice, bill, overdueInvoice, overdueBill } = balances.get(contact.id) ?? {};
        return `<tr><th scope="row">${link(contact.name, 'contact', { id: contact.id, from: tab })}</th><td>${esc(contact.email || '—')}</td><td>${esc(contact.phone || '—')}</td>${dueCell(bill, overdueBill)}${dueCell(invoice, overdueInvoice)}<td><details class="entry-row-actions"><summary aria-label="Actions for ${esc(contact.name)}">⋯</summary><div>${link('Edit', 'contact-edit', { id: contact.id, from: tab, returnTo: 'list' })}<button type="button" data-contact-action="${esc(contact.id)}">${contact.archived ? 'Restore' : 'Archive'}</button></div></details></td></tr>`;
      }).join('') : `<tr><td colspan="6" class="entry-empty">${terms.length ? 'No contacts match your search.' : `No ${tab === 'all' ? 'contacts' : contactTabs[tab].toLowerCase() + (tab === 'archived' ? ' contacts' : '')} to display.`}</td></tr>`;
    };
    input.oninput = () => { state.contactQuery = input.value; refresh(); };
    sort.onclick = () => { state.contactDirection = ascending() ? 'desc' : 'asc'; refresh(); };
    body.onclick = event => {
      const rowMenu = event.target.closest('.entry-row-actions');
      if (rowMenu && event.target.closest('summary')) {
        for (const other of body.querySelectorAll('.entry-row-actions[open]')) if (other !== rowMenu) other.open = false;
      }
      const button = event.target.closest('[data-contact-action]');
      if (!button) return;
      const contact = data.contacts.find(row => row.id === button.dataset.contactAction);
      if (contact.archived) {
        CB.change(next => { delete next.contacts.find(row => row.id === contact.id).archived; });
        CB.render('#entry-contact-search');
        CB.notice(`${contact.name} restored.`);
      } else {
        archiveId = contact.id;
        archiveTrigger = button;
        dialog.querySelector('p').textContent = `Archive ${contact.name}? Existing documents and payments will still be linked to this contact.`;
        dialog.showModal();
      }
    };
    body.onkeydown = event => {
      if (event.key !== 'Escape' || dialog.open) return;
      const menu = event.target.closest('.entry-row-actions[open]');
      if (menu) {
        event.preventDefault();
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    };
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.addEventListener('close', () => { if (archiveTrigger?.isConnected) archiveTrigger.focus(); });
    dialog.querySelector('[data-confirm]').onclick = () => {
      CB.change(next => { next.contacts.find(row => row.id === archiveId).archived = true; });
      const contact = data.contacts.find(row => row.id === archiveId);
      dialog.close();
      CB.render('#entry-contact-search');
      CB.notice(`${contact.name} archived.`);
    };
    refresh();
  }

  function activityTable(docs, contact) {
    return `<div class="entry-table hid-worklist-scroll" role="region" aria-label="${esc(contact.name)} activity" tabindex="0"><table class="hid-worklist-table"><thead><tr><th scope="col">Type</th><th scope="col">Number</th><th scope="col">Reference</th><th scope="col">Issue date</th><th scope="col" class="hid-worklist-number">Total</th><th scope="col" class="hid-worklist-number">Due</th><th scope="col">Status</th></tr></thead><tbody>${docs.length ? docs.map(doc => {
      const status = CB.docStatus(doc);
      const due = isPostedTrade(doc) ? CB.due(doc) : null;
      const late = status === 'awaitingPayment' && doc.due && doc.due < today;
      return `<tr><td>${labels[doc.kind]}</td><th scope="row">${docLink(doc.number, doc)}</th><td>${esc(doc.reference || '—')}</td><td>${esc(CB.date(doc.date))}</td>${moneyCell(CB.docTotal(doc))}<td class="hid-worklist-number${late ? ' overdue' : ''}">${due === null ? '—' : amount(due)}</td><td><span class="entry-tag${late ? ' overdue' : ''}">${late ? 'Overdue' : esc(statuses[status] ?? status)}</span></td></tr>`;
    }).join('') : '<tr><td class="entry-empty" colspan="7">No activity matches this view.</td></tr>'}</tbody></table></div>`;
  }

  function showActivity(root, contact, docs, balance) {
    const state = CB.ui;
    const kinds = { '': 'All', invoice: 'Invoices', quote: 'Quotes', bill: 'Bills', order: 'Purchase orders', credit: 'Credit notes' };
    state.activityKind ??= '';
    state.activityStatus ??= '';
    root.innerHTML = `<div class="entry-register"><div class="entry-amounts entry-contact-balances"><span>${link('Invoices owed to you ›', 'invoices', { tab: 'awaitingPayment', contact: contact.id })}<strong>${amount(balance.invoice ?? 0)}</strong></span><span>${link('Bills you need to pay ›', 'bills', { tab: 'awaitingPayment', contact: contact.id })}<strong>${amount(balance.bill ?? 0)}</strong></span></div><div class="entry-tools"><label>Type<select id="entry-activity-kind">${Object.entries(kinds).map(([id, label]) => `<option value="${id}"${selected(state.activityKind === id)}>${label}</option>`).join('')}</select></label><label class="entry-search-label">Search activity<input id="entry-activity-query" type="search" placeholder="Amount, reference or number" value="${esc(state.activityQuery ?? '')}"></label><label>Status<select id="entry-activity-status"><option value="">All statuses</option>${Object.entries(statuses).map(([id, label]) => `<option value="${id}"${selected(state.activityStatus === id)}>${label}</option>`).join('')}</select></label></div><div id="entry-activity-table"></div></div><details class="entry-history"${state.historyOpen ? ' open' : ''}><summary>History and notes</summary><div class="entry-history-body"></div></details>`;
    const query = root.querySelector('#entry-activity-query');
    const kind = root.querySelector('#entry-activity-kind');
    const status = root.querySelector('#entry-activity-status');
    const table = root.querySelector('#entry-activity-table');
    const update = () => {
      state.activityQuery = query.value;
      state.activityKind = kind.value;
      state.activityStatus = status.value;
      const terms = words(query.value);
      const visible = docs.filter(doc => (!kind.value || kind.value === doc.kind) && (!status.value || status.value === CB.docStatus(doc)) && matches(terms, [doc.number, doc.reference, amount(CB.docTotal(doc)), String(CB.docTotal(doc) / 100)]));
      table.innerHTML = activityTable(visible, contact);
    };
    kind.onchange = status.onchange = query.oninput = update;
    update();
    const history = root.querySelector('.entry-history');
    const historyBody = history.querySelector('.entry-history-body');
    history.ontoggle = () => { state.historyOpen = history.open; };
    renderHistory(historyBody, contact, docs);
  }

  function renderHistory(root, contact, docs) {
    const trail = (contact.history ?? []).map(item => ({ date: item.date, text: item.text }));
    for (const doc of docs) {
      trail.push({ date: doc.date, text: `${labels[doc.kind]} ${doc.number}`, doc });
      for (const item of doc.history ?? []) {
        const text = typeof item === 'string' ? item : item.text ?? item.action ?? item.label ?? item.message;
        if (text) trail.push({ date: item.date ?? doc.date, text, doc });
      }
    }
    const tradeById = new Map(docs.filter(isPostedTrade).map(doc => [doc.id, doc]));
    for (const transaction of CB.data().transactions) {
      const doc = tradeById.get(transaction.docId);
      if (doc) trail.push({
        date: transaction.date,
        text: `${isReceivable(doc) ? 'Receipt' : 'Payment'} · ${doc.number} · ${dollars(Math.abs(transaction.cents))}`,
        transactionId: transaction.id,
      });
    }
    trail.sort((a, b) => b.date.localeCompare(a.date));
    const state = CB.ui;
    const history = trail.map(({ date, text, doc, transactionId }) => {
      const item = doc ? docLink(text, doc) : transactionId ? link(text, 'bank-transaction', { id: transactionId }) : esc(text);
      return `<li><time datetime="${esc(date)}">${esc(CB.date(date))}</time><span>${item}</span></li>`;
    }).join('');
    root.innerHTML = `${history ? `<ul class="entry-history-list">${history}</ul>` : '<p class="muted">No history or notes for this contact.</p>'}<form><label for="entry-note">Add note</label><textarea id="entry-note" required rows="2">${esc(state.contactNote ?? '')}</textarea><button type="submit" class="button">Save note</button></form>`;
    const form = root.querySelector('form');
    const field = root.querySelector('textarea');
    field.oninput = () => { state.contactNote = field.value; field.setCustomValidity(''); };
    form.onsubmit = event => {
      event.preventDefault();
      const text = field.value.trim();
      if (!text) { field.setCustomValidity('Enter a note.'); field.reportValidity(); return; }
      CB.change(data => {
        const record = data.contacts.find(row => row.id === contact.id);
        (record.history ??= []).unshift({ date: today, text });
      });
      delete state.contactNote;
      state.historyOpen = true;
      CB.render('#entry-note');
      CB.notice('Note saved.');
    };
  }

  function financialDetails(contact, balance, docs) {
    return `<div class="entry-register"><div class="entry-amounts entry-contact-balances"><span><small>Invoices owed to you</small><strong>${amount(balance.invoice ?? 0)}</strong>${balance.overdueInvoice ? `<small class="overdue">${amount(balance.overdueInvoice)} overdue</small>` : ''}</span><span><small>Bills you need to pay</small><strong>${amount(balance.bill ?? 0)}</strong>${balance.overdueBill ? `<small class="overdue">${amount(balance.overdueBill)} overdue</small>` : ''}</span></div><div class="entry-section-caption"><h2>Open balances</h2><p class="muted">Approved invoices and bills with an amount still due.</p></div>${activityTable(docs.filter(doc => isPostedTrade(doc) && CB.due(doc) > 0), contact)}</div>`;
  }

  function detail(root, { params }) {
    root.dataset.area = 'entry';
    const data = CB.data();
    const contact = data.contacts.find(row => row.id === params.id);
    const from = returnParams(params);
    if (!contact) { root.innerHTML = `${titleBand('Contact not found')}<section class="page">${link('Back to contacts', 'contacts', from)}</section>`; return; }
    const tab = Object.hasOwn(detailTabs, params.tab) ? params.tab : 'activity';
    const docs = data.docs.filter(doc => doc.contactId === contact.id).sort((a, b) => b.date.localeCompare(a.date));
    const balance = openBalances(docs).get(contact.id) ?? {};
    const role = roleOf(contact, contactRoles(data));
    const edit = link('Edit', 'contact-edit', { id: contact.id, from: params.from, tab: params.tab }, 'button');
    const newInvoice = link('New invoice', 'document-edit', { kind: 'invoice', contact: contact.id }, role === 2 ? 'button' : 'button primary');
    const newBill = link('New bill', 'document-edit', { kind: 'bill', contact: contact.id }, role === 2 ? 'button primary' : 'button');
    const actions = `${edit}${contact.archived ? '' : role === 2 ? newInvoice + newBill : newBill + newInvoice}`;
    const crumbs = link(contactTabs[from.tab], 'contacts', from);
    const contactInfo = [contact.email, contact.phone].filter(Boolean).map(esc).join(' · ');
    const info = `${contact.archived ? '<span class="entry-tag">Archived</span>' : ''}${contactInfo || contact.address ? `<p class="entry-contact-info muted">${contactInfo}${contactInfo && contact.address ? '<br>' : ''}${esc(contact.address)}</p>` : ''}`;
    const tabs = `<nav class="tabs entry-tabs" aria-label="Contact detail">${Object.entries(detailTabs).map(([id, title]) => `<a href="${esc(CB.href('contact', { id: contact.id, from: params.from, tab: id === 'activity' ? undefined : id }))}"${current(id === tab)}>${title}</a>`).join('')}</nav>`;
    root.innerHTML = `${titleBand(contact.name, { crumb: crumbs, detail: info, actions, tabs })}<section class="page" id="entry-contact-body"></section>`;
    const body = root.querySelector('#entry-contact-body');
    if (tab === 'activity') showActivity(body, contact, docs, balance);
    else if (tab === 'financial') body.innerHTML = financialDetails(contact, balance, docs);
    else body.innerHTML = `<div class="entry-register entry-detail-fields"><h2>Contact information</h2><dl>${[['Name', contact.name], ['Email', contact.email], ['Phone', contact.phone], ['Address', contact.address], ['Relationship', ['Unclassified', 'Customer', 'Supplier', 'Customer and supplier'][role]]].map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value || '—')}</dd></div>`).join('')}</dl></div>`;
  }

  const contactFields = [ ['name', 'Contact name', 'text', 'organization'], ['email', 'Email', 'email', 'email'], ['phone', 'Phone', 'tel', 'tel'], ['address', 'Address', 'textarea', 'street-address'] ];
  function inputField([name, label, type, auto], value, { required = false, extra = '' } = {}) {
    const attributes = `id="entry-field-${name}" name="${name}"${required ? ' required' : ''}${auto ? ` autocomplete="${auto}"` : ''}${extra}`;
    return `<label for="entry-field-${name}">${label}${type === 'textarea' ? `<textarea ${attributes} rows="3">${esc(value)}</textarea>` : `<input ${attributes} type="${type}" value="${esc(value)}">`}</label>`;
  }

  function formActions(cancelHref, submitLabel) {
    return `<div class="entry-actions entry-form-actions"><a class="button" href="${esc(cancelHref)}" data-cancel-edit>Cancel</a><button type="submit" class="button primary">${submitLabel}</button></div>`;
  }

  function contactEdit(root, { params }) {
    root.dataset.area = 'entry';
    const data = CB.data();
    const contact = data.contacts.find(row => row.id === params.id);
    const from = returnParams(params);
    const listHref = CB.href('contacts', from);
    if (params.id && !contact) { root.innerHTML = `${titleBand('Contact not found')}<section class="page">${link('Back to contacts', 'contacts', from)}</section>`; return; }
    const state = CB.ui;
    const draft = state.contactDraft ?? Object.fromEntries(contactFields.map(([key]) => [key, contact?.[key] ?? '']));
    const contactHref = CB.href('contact', { id: contact?.id, from: params.from, tab: params.tab });
    const cancelHref = contact && params.returnTo !== 'list' ? contactHref : listHref;
    const crumb = contact ? link(contact.name, 'contact', { id: contact.id, from: params.from }) : link(contactTabs[from.tab], 'contacts', from);
    root.innerHTML = `${titleBand(contact ? `Edit ${contact.name}` : 'New contact', { crumb })}<section class="page"><form class="entry-form entry-register"><div class="entry-field-grid">${contactFields.map(field => inputField(field, draft[field[0]], { required: field[0] === 'name' })).join('')}</div>${formActions(cancelHref, 'Save')}</form></section>`;
    const form = root.querySelector('form');
    form.oninput = event => {
      state.contactDraft = draft;
      draft[event.target.name] = event.target.value;
      form.elements.name.setCustomValidity('');
    };
    for (const back of root.querySelectorAll('[data-cancel-edit]')) back.onclick = () => { delete state.contactDraft; };
    form.onsubmit = event => {
      event.preventDefault();
      const fields = Object.fromEntries(contactFields.map(([key]) => [key, form.elements[key].value.trim()]));
      const duplicate = data.contacts.find(row => row.id !== contact?.id && row.name.toLocaleLowerCase() === fields.name.toLocaleLowerCase());
      if (!fields.name || duplicate) {
        form.elements.name.setCustomValidity(duplicate ? 'A contact with this name already exists.' : 'Enter a contact name.');
        form.elements.name.reportValidity();
        return;
      }
      const id = contact?.id ?? CB.id('contact');
      CB.change(next => {
        if (contact) Object.assign(next.contacts.find(row => row.id === id), fields);
        else next.contacts.push({ id, ...fields, kind: from.tab === 'customers' ? 'customer' : from.tab === 'suppliers' ? 'supplier' : 'both' });
      });
      delete state.contactDraft;
      if (params.returnTo === 'list') CB.go('contacts', from);
      else CB.go('contact', { id, from: params.from, tab: params.tab });
      CB.notice(`${fields.name} saved.`);
    };
  }

  const yearEndMonths = Array.from({ length: 12 }, (_, index) => {
    const value = String(index + 1).padStart(2, '0');
    return [value, monthName.format(dateOf(`2024-${value}-01`))];
  });
  function selectField(name, label, value, options) {
    return `<label for="entry-field-${name}">${label}<select id="entry-field-${name}" name="${name}">${options.map(([id, title]) => `<option value="${esc(id)}"${selected(value === id)}>${esc(title)}</option>`).join('')}</select></label>`;
  }
  const basisField = basis => selectField('basis', 'Default report basis', basis, [['accrual', 'Accrual'], ['cash', 'Cash']]);
  const orgFields = [ ['legalName', 'Legal name', 'text', 'organization'], ['email', 'Organization email', 'email', 'email'], ['address', 'Postal address', 'textarea', 'street-address'] ];

  function settingsValues(data, section) {
    const prefs = data.preferences;
    if (section === 'accounting') {
      const [yearEndMonth, yearEndDay] = prefs.accounting.financialYearEnd.split('-');
      return { basis: prefs.accounting.basis, yearEndMonth, yearEndDay, lockDate: prefs.accounting.lockDate ?? '', nonAdvisorLockDate: prefs.accounting.nonAdvisorLockDate ?? '' };
    }
    if (section === 'reporting') return { basis: prefs.accounting.basis };
    if (section === 'organization') return { legalName: data.org.name, email: '', address: '', ...prefs.organization };
    if (section === 'contacts') return { defaultTab: 'all', sort: 'asc', ...prefs.contacts };
    return { defaultDueDays: String(prefs[section]?.defaultDueDays ?? 14) };
  }

  function settingsFields(data, section, values) {
    if (section === 'accounting') return `<fieldset><legend>Financial year end</legend><div class="entry-field-grid">${selectField('yearEndMonth', 'Month', values.yearEndMonth, yearEndMonths)}${inputField(['yearEndDay', 'Day', 'number'], values.yearEndDay, { required: true, extra: ' min="1" max="31" step="1"' })}</div></fieldset><div class="entry-field-grid">${basisField(values.basis)}</div><fieldset><legend>Lock dates</legend><p class="muted">A lock date prevents posting or changing transactions dated on or before that date. Leave it blank to remove the lock.</p><div class="entry-field-grid">${inputField(['lockDate', 'Lock date for all users', 'date'], values.lockDate)}${inputField(['nonAdvisorLockDate', 'Lock date for users without Advisor access', 'date'], values.nonAdvisorLockDate)}</div></fieldset><div class="entry-actions">${link('Chart of accounts', 'chart')}${link('Manual journals', 'journals')}</div>`;
    if (section === 'reporting') return `<div class="entry-field-grid">${basisField(values.basis)}</div><p class="muted">Used when opening reports that offer an accounting basis. You can still choose a different basis on the report.</p><p>${link('Browse all reports', 'reports')}</p>`;
    if (section === 'organization') return `<p class="muted">${esc(data.org.name)} · United States · ${esc(data.org.currency)}</p><div class="entry-field-grid">${orgFields.map(field => inputField(field, values[field[0]], { required: field[0] === 'legalName' })).join('')}</div>`;
    if (section === 'contacts') return `<div class="entry-field-grid">${selectField('defaultTab', 'Default contact list', values.defaultTab, Object.entries(contactTabs))}${selectField('sort', 'Default name order', values.sort, [['asc', 'A to Z'], ['desc', 'Z to A']])}</div><p>${link('Open contacts', 'contacts')}</p>`;
    const sales = section === 'sales';
    return `<div class="entry-field-grid">${inputField(['defaultDueDays', sales ? 'Invoice payment term (days)' : 'Bill payment term (days)', 'number'], values.defaultDueDays, { required: true, extra: ' min="0" max="365" step="1"' })}</div><p class="muted">Applies to new ${sales ? 'invoices' : 'bills'}. It does not change existing documents.</p><div class="entry-actions">${link(sales ? 'Invoices' : 'Bills', sales ? 'invoices' : 'bills')}${link(sales ? 'Products and services' : 'Purchase orders', sales ? 'products' : 'orders')}</div>`;
  }

  function settings(root, { params }) {
    root.dataset.area = 'entry';
    const section = Object.hasOwn(settingsNames, params.section) ? params.section : 'organization';
    const data = CB.data();
    const state = CB.ui;
    const values = state.settingsDraft ?? settingsValues(data, section);
    const links = Object.entries(settingsNames).map(([id, title]) => `<a href="${esc(CB.href('settings', { section: id }))}"${current(section === id)}>${title}</a>`).join('');
    root.innerHTML = `${titleBand('Settings', { detail: `<p class="entry-contact-info muted">${esc(data.org.name)}</p>` })}<section class="page entry-settings"><nav aria-label="Organization settings">${links}</nav><form class="entry-form entry-register"><h2>${settingsNames[section]}</h2>${settingsFields(data, section, values)}<div class="entry-actions entry-form-actions"><button type="button" class="button" id="entry-settings-cancel">Cancel</button><button type="submit" class="button primary" id="entry-settings-save">Save</button></div></form></section>`;
    const form = root.querySelector('form');
    form.oninput = event => {
      state.settingsDraft = values;
      values[event.target.name] = event.target.value;
      event.target.setCustomValidity('');
      if (event.target.name === 'yearEndMonth') form.elements.yearEndDay.setCustomValidity('');
    };
    root.querySelector('#entry-settings-cancel').onclick = () => { delete state.settingsDraft; CB.render('#entry-settings-cancel'); };
    form.onsubmit = event => {
      event.preventDefault();
      const saved = Object.fromEntries(new FormData(form));
      if (section === 'organization' && !saved.legalName.trim()) {
        form.elements.legalName.setCustomValidity('Enter a legal name.');
        form.elements.legalName.reportValidity();
        return;
      }
      let financialYearEnd;
      if (section === 'accounting') {
        const day = Number(saved.yearEndDay);
        const days = new Date(Date.UTC(2024, Number(saved.yearEndMonth), 0)).getUTCDate();
        if (day > days) {
          form.elements.yearEndDay.setCustomValidity(`Enter a day from 1 to ${days}.`);
          form.elements.yearEndDay.reportValidity();
          return;
        }
        financialYearEnd = `${saved.yearEndMonth}-${String(day).padStart(2, '0')}`;
      }
      CB.change(next => {
        const prefs = next.preferences;
        if (section === 'accounting') {
          const { basis, lockDate, nonAdvisorLockDate } = saved;
          Object.assign(prefs.accounting, { basis, financialYearEnd, lockDate, nonAdvisorLockDate });
        } else if (section === 'reporting') prefs.accounting.basis = saved.basis;
        else if (section === 'sales' || section === 'purchases') (prefs[section] ??= {}).defaultDueDays = Number(saved.defaultDueDays);
        else prefs[section] = Object.fromEntries(Object.entries(saved).map(([key, value]) => [key, value.trim()]));
      });
      delete state.settingsDraft;
      CB.render('#entry-settings-save');
      CB.notice(`${settingsNames[section]} saved.`);
    };
  }

  CB.route('home', home);
  CB.route('contacts', contacts);
  CB.route('contact', detail);
  CB.route('contact-edit', contactEdit);
  CB.route('settings', settings);
})();
