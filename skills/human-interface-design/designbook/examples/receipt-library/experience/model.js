(() => {
  'use strict';

  const STORE = 'dext-business-records-v1';
  const ELM = '2191550110';
  const ELMS = ['2191550120', '2191550130'];
  const NORTHWIND = '2191550140';
  const providerDate = '2026-06-12';
  const categories = ['420 - Entertainment', '429 - Office costs', '449 - Travel', '460 - Printing', '200 - Sales'];
  const archivedCategory = '490 - Office supplies (archived)';
  const registerKinds = ['cost', 'sale'];
  const defaultTypes = { cost: 'Receipt', sale: 'Invoice', statement: 'Supplier statement', vault: 'Document' };
  const register = item => registerKinds.includes(item.kind);
  const money = value => value == null || String(value).trim() === '' || !Number.isFinite(Number(value)) ? null : Number(value);
  const minor = value => Math.round(Number(value) * 100);
  const copy = value => structuredClone(value);
  const now = () => new Date().toISOString();
  const result = (message, item, extra) => ({ ok: true, message, item, ...extra });
  const fail = (message, item, extra) => ({ ok: false, message, item, ...extra });

  function record(draft) {
    const { id, paper = [], filename, files, ...rest } = draft;
    return {
      id, kind: 'cost', lane: 'inbox', party: '', category: '', date: '', due: '', total: null, tax: null, rate: '', currency: 'GBP',
      reference: '', type: defaultTypes[rest.kind || 'cost'], filename, paper,
      files: files?.length ? files : [{ name: filename, lines: paper }], description: '', owner: 'maya', submittedBy: 'maya',
      submittedAt: '2026-06-04T10:40:00Z', method: 'Via web', duplicateOf: null, match: null, notes: [], events: [],
      approvedBy: null, approver: null, approval: null, published: false, publishAs: 'Draft', paid: false, read: false,
      flagged: false, exported: null, manualReady: null, publishError: null, ledgerId: null, lineItems: [], ...rest,
    };
  }

  function elm(id, time, reference, duplicateOf = null) {
    const paper = ['ELM COFFEE', '45 Elm Street, London EC1A 1BB', 'TERMINAL 03', '--------------------------------', 'Date: 04/06/2026',
      `Time: ${time}`, `Receipt no.: ${reference}`, '', 'General goods           £84.00', 'Service fee             £36.00',
      '--------------------------------', 'Subtotal               £120.00', 'VAT                     £20.00', 'TOTAL                  £140.00',
      'CARD PAYMENT · CUSTOMER COPY'];
    return record({ id, party: 'Elm Coffee', filename: `elm-coffee-${id.slice(-3)}.pdf`, date: '2026-06-04', total: 140,
      tax: 20, rate: '20% VAT', category: categories[0], paper, reference, receiptTime: time, duplicateOf,
      owner: 'alex', submittedBy: 'alex', match: id === ELM ? 'txn-elm-early' : null });
  }

  function seed() {
    const items = [
      elm(ELM, '08:24:19', 'EH-0821'), elm(ELMS[0], '08:29:05', 'EH-0893', ELM), elm(ELMS[1], '08:24:19', 'EH-0821', ELM),
      record({ id: NORTHWIND, owner: 'alex', submittedBy: 'alex', party: 'Northwind Stationery', filename: 'northwind-NW-6041.pdf', type: 'Invoice', reference: 'NW-6041',
        description: 'Restock for the workshop', total: null, tax: 9.7, rate: '20% VAT', date: '2026-06-05', due: '2026-07-05',
        paper: ['NORTHWIND STATIONERY', 'INVOICE NW-6041', '05/06/2026 · Foxbridge Studio', 'Recycled graph pads — batch ORIOLE-17', 'Archival pens', 'Net £48.50', 'VAT £9.70', 'Amount due £58.20'],
        events: [{ action: 'process', by: 'system', at: '2026-06-05T09:41:00Z', text: 'Extraction finished. Check the total and category.' }] }),
      record({ id: '2191550150', owner: 'maya', party: 'Bramble Office', filename: 'bramble-CN-182.pdf', type: 'Credit note', reference: 'CN-182', category: categories[1],
        total: -48, tax: -8, rate: '20% VAT', date: '2026-06-05', paper: ['BRAMBLE OFFICE', 'CREDIT NOTE CN-182', '05 June 2026', 'Returned desk accessories', 'NET −£40.00', 'VAT −£8.00', 'TOTAL CREDIT −£48.00', 'Signed: Lydia Finch, Accounts'] }),
      record({ id: '2191550160', lane: 'processing', owner: 'alex', submittedBy: 'alex', filename: 'parkway-travel-rail.txt', method: 'Via email', submittedAt: '2026-06-10T09:42:00Z',
        paper: ['PARKWAY TRAVEL', 'Receipt PT-441', '10 June 2026', 'London to Cambridge', 'TOTAL £38.50'],
        extraction: { party: 'Parkway Travel', date: '2026-06-10', total: 38.5, tax: 0, rate: 'Zero rated', reference: 'PT-441' } }),
      record({ id: '2191550170', lane: 'approvals', owner: 'maya', party: 'South Bank Print', filename: 'southbank-SB-5240.pdf', type: 'Invoice', reference: 'SB-5240',
        total: 96, tax: 16, rate: '20% VAT', category: categories[3], date: '2026-06-08', approver: 'alex', requestedBy: 'maya', approval: 'pending',
        paper: ['SOUTH BANK PRINT', 'INVOICE SB-5240', '8 Jun 2026', 'Event programmes, 60 copies', 'Total £96.00'],
        events: [{ action: 'request', by: 'maya', at: '2026-06-08T11:02:00Z', text: 'Approval requested from Alex Chen.' }] }),
      record({ id: '2191550180', lane: 'archive', owner: 'maya', party: 'Northwind Stationery', filename: 'northwind-NW-5920.pdf', type: 'Invoice', reference: 'NW-5920',
        total: 72, tax: 12, rate: '20% VAT', category: categories[1], date: '2026-05-25', published: true, ledgerId: 'xero-nw-5920',
        paper: ['NORTHWIND STATIONERY', 'INVOICE NW-5920', '25 May 2026', 'Storage supplies', 'Total £72.00'],
        events: [{ action: 'publish', by: 'maya', at: '2026-05-26T14:25:00Z', text: 'Published to Xero as Draft.' }] }),
      record({ id: '2191550190', lane: 'archive', owner: 'alex', submittedBy: 'alex', party: 'Parkway Travel', filename: 'parkway-rail-381.pdf', reference: 'PT-381',
        total: 28.4, tax: 0, rate: 'Zero rated', category: categories[2], date: '2026-05-27', archiveReason: 'manual',
        paper: ['PARKWAY TRAVEL', 'Receipt PT-381', '27 May 2026', 'Off-peak return', 'Total £28.40'],
        events: [{ action: 'archive', by: 'alex', at: '2026-05-27T18:49:00Z', text: 'Manually archived.' }] }),
      record({ id: '2191550200', party: 'North Road Books', filename: 'north-road-NR-921.pdf', reference: 'NR-921',
        total: 29.5, tax: 0, rate: 'Zero rated', category: archivedCategory, date: '2026-06-09',
        paper: ['NORTH ROAD BOOKS', 'Receipt NR-921', '09/06/2026', 'Reference manuals', 'Total £29.50'] }),
      record({ id: '2191550210', kind: 'sale', owner: 'alex', submittedBy: 'alex', party: 'Juniper Design', filename: 'foxbridge-SI-062.pdf',
        reference: 'SI-062', date: '2026-06-08', due: '2026-07-08', total: 960, tax: 160, category: categories[4], rate: '20% VAT', product: 'Design services',
        paper: ['FOXBRIDGE STUDIO', 'SALES INVOICE SI-062', 'Customer: Juniper Design', '8 June 2026 · due 8 July 2026', 'Design services', 'Total £960.00'] }),
      record({ id: '2191550220', kind: 'sale', party: 'Harbour Workshop', filename: 'foxbridge-SI-063.pdf', reference: 'SI-063',
        date: '2026-06-10', due: '2026-07-10', total: 240, tax: 40, category: categories[4], rate: '20% VAT', product: 'Workshop materials',
        paper: ['FOXBRIDGE STUDIO', 'SALES INVOICE SI-063', 'Customer: Harbour Workshop', '10 June 2026', 'Workshop materials', 'Total £240.00'] }),
      record({ id: '2191550230', kind: 'statement', party: 'Northwind Stationery', filename: 'northwind-statement-june.pdf', reference: 'NW-ST-0626',
        date: providerDate, total: 145.2, statementLines: [{ reference: 'NW-5920', total: 72, itemId: '2191550180' }, { reference: 'NW-6041', total: 58.2, itemId: NORTHWIND }, { reference: 'NW-6048', total: 15, itemId: null }],
        paper: ['NORTHWIND STATIONERY', 'ACCOUNT STATEMENT NW-ST-0626', '12 June 2026', 'NW-5920 £72.00', 'NW-6041 £58.20', 'NW-6048 £15.00', 'Outstanding balance £145.20'] }),
      record({ id: '2191550240', kind: 'vault', party: 'Meridian Mutual', filename: 'studio-insurance-2026.pdf', date: '2026-06-01', due: '2027-06-01',
        folder: 'insurance', tags: ['insurance'], access: 'restricted', allowedUsers: ['maya', 'rina'],
        paper: ['MERIDIAN MUTUAL', 'STUDIO PROPERTY INSURANCE', 'Foxbridge Studio', 'Policy FS-8074', '1 June 2026 to 31 May 2027'] }),
      record({ id: '2191550250', kind: 'vault', owner: 'alex', submittedBy: 'alex', filename: 'equipment-return-policy.txt', folder: 'policies', tags: [], access: 'all',
        paper: ['FOXBRIDGE STUDIO', 'EQUIPMENT RETURN POLICY', 'Return borrowed equipment at reception with its original issue slip.'] }),
      record({ id: '2191550260', party: 'Riverside Couriers', filename: 'riverside-RC-740.pdf', reference: 'RC-740', date: '2026-06-09',
        category: categories[2], total: 32, tax: 0, rate: 'Zero rated', publishScenario: 'unknown',
        paper: ['RIVERSIDE COURIERS', 'Receipt RC-740', '9 June 2026', 'Same-day delivery', 'Total £32.00'] }),
      record({ id: '2191550270', party: 'Bramble Office', filename: 'bramble-BO-388.pdf', reference: 'BO-388', date: '2026-06-10',
        category: categories[1], total: 36, tax: 6, rate: '20% VAT', publishScenario: 'image',
        paper: ['BRAMBLE OFFICE', 'Receipt BO-388', '10 June 2026', 'Noticeboard supplies', 'Total £36.00'] }),
    ];
    for (const item of items) {
      item.events.unshift({ action: 'submit', by: item.submittedBy, at: item.submittedAt, text: 'Document submitted.' });
      if (item.duplicateOf) item.events.push({ action: 'potential-duplicate', by: 'system', at: item.submittedAt,
        text: `Marked as potential duplicate of item ${item.duplicateOf}.`, relatedId: item.duplicateOf });
    }
    return {
      sequence: 2191550270, actor: 'maya', items,
      users: [
        { id: 'maya', name: 'Maya Walsh', email: 'maya@foxbridge.example', role: 'business-admin', login: true, active: true, accessAll: true, createClaims: true, publish: 'all', owner: true },
        { id: 'alex', name: 'Alex Chen', email: 'alex@foxbridge.example', role: 'standard', login: true, active: true, accessAll: false, createClaims: true, publish: 'none', owner: false },
        { id: 'rina', name: 'Rina Patel', email: 'rina@foxbridge.example', role: 'user-admin', login: true, active: true, accessAll: true, createClaims: true, publish: 'all', owner: false },
      ],
      connection: { connected: true, provider: 'Xero', organisation: 'Foxbridge Studio' },
      settings: { paymentsEnabled: false, aiAssistEnabled: false, showReadinessTabs: false, duplicateMode: 'Review',
        categories, archivedCategories: [archivedCategory], taxRates: ['20% VAT', 'Zero rated', 'Exempt'], listVisibility: {},
        approvalRequired: { cost: false, sale: false }, approver: 'rina' },
      ledger: [
        { id: 'xero-nw-5920', sourceItemId: '2191550180', party: 'Northwind Stationery', date: '2026-05-25', total: 72, tax: 12,
          category: categories[1], reference: 'NW-5920', currency: 'GBP', status: 'Draft', attachments: [{ name: 'northwind-NW-5920.pdf', source: '2191550180' }] },
        { id: 'xero-elm-140', bankLineId: 'txn-elm-early', party: 'Elm Coffee', date: '2026-06-04', total: 140, tax: 20,
          category: categories[0], reference: 'EH-0821', currency: 'GBP', status: 'Reconciled', attachments: [] },
      ],
      exports: [],
      operations: {
        bank: {
          accounts: [{ id: 'current-1120', name: 'Business current', bank: 'Barclays', last4: '1120', currency: 'GBP', source: 'Feed' },
            { id: 'manual-4816', name: 'Studio card', bank: 'Monzo', last4: '4816', currency: 'GBP', source: 'Manual' }],
          transactions: [
            { id: 'txn-elm-early', accountId: 'current-1120', date: '2026-06-04', description: 'ELM COFFEE 08:24 EH-0821', paidOut: 140, paidIn: 0, matchedItemId: ELM, request: null, attachments: [] },
            { id: 'txn-elm-later', accountId: 'current-1120', date: '2026-06-04', description: 'ELM COFFEE 08:29 EH-0893', paidOut: 140, paidIn: 0, matchedItemId: null, request: null, attachments: [] },
            { id: 'txn-northwind', accountId: 'current-1120', date: '2026-06-06', description: 'NORTHWIND STATIONERY NW-6041', paidOut: 58.2, paidIn: 0, matchedItemId: null, request: null, attachments: [] },
          ],
          statements: [{ id: 'stmt-studio-june', filename: 'studio-card-june.pdf', accountId: null, lane: 'collected', from: '2026-06-01', to: '2026-06-10',
            lines: [{ date: '2026-06-10', description: 'PARKWAY TRAVEL PT-441', paidOut: 38.5, paidIn: 0 }] }],
        },
        claims: [{ id: 'CL-760', name: 'May rail and supplies', owner: 'alex', endDate: '2026-05-31', itemIds: [], lane: 'inbox', approver: null, events: [] }],
        parties: {
          suppliers: ['Elm Coffee', 'Northwind Stationery', 'Bramble Office', 'Parkway Travel', 'South Bank Print', 'North Road Books', 'Riverside Couriers']
            .map((name, index) => ({ id: `supplier-${index + 1}`, name, category: [categories[0], categories[1], categories[1], categories[2], categories[3], categories[1], categories[2]][index], rules: {} })),
          customers: ['Juniper Design', 'Harbour Workshop'].map((name, index) => ({ id: `customer-${index + 1}`, name, category: categories[4], rules: {} })),
        },
        vault: { folders: [{ id: 'insurance', name: 'Insurance', parent: null }, { id: 'policies', name: 'Studio policies', parent: null }],
          tags: [{ id: 'insurance', name: 'Insurance' }], downloads: [] },
      },
    };
  }

  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || seed(); }
    catch { return seed(); }
  }
  const data = load();
  const save = () => {
    try { sessionStorage.setItem(STORE, JSON.stringify(data)); return true; }
    catch { return false; }
  };
  const storageError = 'This browser could not save the original files. Download a copy or free space before trying again.';
  const user = id => data.users.find(entry => entry.id === id);
  const actor = () => user(data.actor);
  const admin = () => ['business-admin', 'user-admin'].includes(actor()?.role);
  const seeAll = () => admin() || actor()?.accessAll === true;
  const categoryVisible = (label, userId = data.actor) => !data.settings.archivedCategories.includes(label) &&
    data.settings.listVisibility?.[label] !== false &&
    !data.settings.visibilityGroups?.find(group => group.userIds.includes(userId))?.hidden.includes(label);
  const productAvailable = (id, kind) => data.operations.parties.products?.some(product =>
    product.id === id && product.visible !== false && (product.kind === kind || product.kind === 'both'));
  const owns = item => (item.owner || item.submittedBy) === data.actor;
  const canWork = item => item.kind === 'vault' ? owns(item) || admin() : seeAll() || owns(item);
  const activeUser = id => Boolean(user(id)?.active && user(id)?.login);
  const hiddenRoutes = new Set(['bank', 'users', 'suppliers', 'customers', 'products-services', 'payments', 'ledger', 'exports', 'supplier-statements']);
  const routes = new Set(['overview', 'costs', 'sales', 'intake', 'detail', 'duplicate', 'history', 'ledger', 'bank', 'payments', 'expense-claims',
    'supplier-statements', 'mileage', 'suppliers', 'customers', 'products-services', 'vault', 'users', 'exports', 'settings', 'checklist', 'ai-assist']);
  const get = id => data.items.find(item => item.id === String(id));
  const lookup = item => typeof item === 'object' && item !== null ? get(item.id) : get(item);
  const hasConnection = () => data.connection.connected;
  const settled = item => item.published || Boolean(item.ledgerId || item.paperworkLedgerId);
  const priorTransaction = item => item.oldLedgerId && data.ledger.some(entry => entry.id === item.oldLedgerId);
  const pendingComparison = item => data.items.some(other => other.duplicateOf === item.id && other.lane === 'inbox');
  const moveRoutes = { cost: 'costs', sale: 'sales', vault: 'vault', statement: 'supplier-statements' };
  const moveNames = { cost: 'Costs', sale: 'Sales', vault: 'Vault', statement: 'Supplier statements' };
  function moveDestinations(item) {
    if (!can('move', item)) return [];
    return [item.kind === 'sale' ? 'cost' : 'sale', ...(item.kind === 'cost' && can('supplier-statements') ? ['statement'] : []), 'vault'];
  }
  const approvalNeeded = item => item.approval !== 'approved' &&
    (item.approval === 'rejected' || item.approvalRequired || data.settings.approvalRequired?.[item.kind]);
  const duplicateActions = new Set(['different', 'attach-duplicate', 'delete-duplicate']);

  function visible(item) {
    if (!activeUser(data.actor) || !item) return false;
    if (item.kind === 'vault') return item.access !== 'restricted' || owns(item) || Boolean(item.allowedUsers?.includes(data.actor));
    if (item.kind === 'statement' && !admin()) return false;
    return seeAll() || owns(item) || item.lane === 'approvals' && item.approval === 'pending' && item.approver === data.actor;
  }

  function can(action, input) {
    if (!activeUser(data.actor)) return false;
    if (input == null) {
      if (routes.has(action)) return !hiddenRoutes.has(action) || admin();
      if (action === 'publish') return hasConnection() && (admin() || actor().publish === 'all');
      if (action === 'create-claim') return admin() || actor().createClaims;
      if (['settings-write', 'paperwork-match', 'match', 'undo-autofill'].includes(action)) return admin();
      if (action === 'export') return true;
      return action === 'submit' || action === 'merge';
    }
    const item = lookup(input);
    if (!visible(item)) return false;
    const working = canWork(item);
    const inbox = item.lane === 'inbox';
    const review = item.lane === 'approvals';
    if (['detail', 'history', 'mark'].includes(action)) return true;
    if (action === 'approve' || action === 'reject') return review && item.approval === 'pending' && (admin() || item.approver === data.actor);
    if (action === 'cancel' || action === 'cancel-request') return review && !settled(item) && (admin() || item.requestedBy === data.actor);
    if (!working) return false;
    if (action === 'add-to-claim') return can('create-claim') && item.kind === 'cost' && inbox &&
      !item.duplicateOf && !item.claimId && !settled(item) && !priorTransaction(item) && item.publishError?.kind !== 'unknown';
    if (action === 'duplicate' || duplicateActions.has(action)) {
      const original = get(item.duplicateOf);
      return register(item) && inbox && seeAll() && original?.kind === item.kind &&
        ['inbox', 'approvals', 'archive'].includes(original.lane) && visible(original);
    }
    if (['publish', 'publish-candidate', 'check-publication', 'republish-image'].includes(action)) {
      if (!register(item) || !can('publish')) return false;
      if (action === 'check-publication') return !settled(item) && item.publishError?.kind === 'unknown';
      if (action === 'republish-image') return settled(item) && item.publishError?.kind === 'image' && Boolean(ledgerFor(item));
      if (settled(item) || item.claimId || approvalNeeded(item) || item.publishError?.kind === 'unknown' ||
        !(inbox || review && item.approval === 'approved')) return false;
      return action === 'publish-candidate' || !priorTransaction(item) && publicationIssues(item).length === 0;
    }
    if (action === 'process') return item.lane === 'processing';
    if (action === 'request') return register(item) && inbox && !settled(item) && !item.claimId && !item.duplicateOf;
    if (action === 'archive') return (inbox || review && item.approval === 'approved') && !item.duplicateOf && item.publishError?.kind !== 'unknown';
    if (action === 'unarchive') return item.lane === 'archive' && !item.claimId &&
      (!settled(item) || register(item) && item.published && (admin() || actor().publish === 'all'));
    if (action === 'clear-publishing') return register(item) && inbox && item.published && (admin() || actor().publish === 'all');
    if (action === 'restore') return register(item) && !item.attachedTo && item.archiveReason !== 'unmerged' &&
      (item.lane === 'deleted' || item.lane === 'merged' || item.lane === 'duplicate' && seeAll());
    if (action === 'delete') return (inbox || item.lane === 'processing' || item.lane === 'archive') && !settled(item) && !item.claimId &&
      item.publishError?.kind !== 'unknown' && !pendingComparison(item);
    if (['ready', 'unready', 'to-review'].includes(action)) return register(item) && !hasConnection() && inbox && !item.duplicateOf && !item.exported && !settled(item);
    if (action === 'export') return register(item) && !approvalNeeded(item) && !item.duplicateOf &&
      (inbox || item.lane === 'archive' || review && item.approval === 'approved');
    if (action === 'merge' || action === 'move' || action === 'split') {
      return register(item) && inbox && !settled(item) && !item.claimId && !item.duplicateOf && !priorTransaction(item) &&
        item.publishError?.kind !== 'unknown' && (action !== 'move' || !pendingComparison(item) && !item.mergedInto && !item.mergedFrom?.length);
    }
    if (action === 'unmerge') return register(item) && inbox && Boolean(item.mergedFrom?.length) && !settled(item);
    if (['match', 'paperwork-match', 'undo-autofill'].includes(action)) {
      if (item.kind !== 'cost' || !admin() || item.published || item.ledgerId || priorTransaction(item) || !(inbox || review && item.approval === 'approved')) return false;
      if (action === 'paperwork-match') return hasConnection() && !item.paperworkLedgerId && !item.duplicateOf && item.publishError?.kind !== 'unknown';
      return action === 'match' || Boolean(item.beforeAutofill);
    }
    if (action === 'manage-access') return item.kind === 'vault' && (owns(item) || admin());
    if (action === 'note' || action === 'flag') return !['deleted', 'duplicate', 'merged'].includes(item.lane);
    if (action === 'edit') return !settled(item) && (inbox || item.kind === 'vault' && item.lane === 'archive');
    return false;
  }

  function items(kind) { return data.items.filter(item => (!kind || item.kind === kind) && visible(item)); }
  function setActor(id) {
    if (!activeUser(id)) return false;
    data.actor = id; save(); return true;
  }
  function log(item, action, text, extra = {}) { item.events.push({ action, by: data.actor, at: now(), text, ...extra }); }
  function commit(item, action, text, extra) { log(item, action, text); save(); return result(text, item, extra); }

  function issues(item) {
    if (!register(item)) return [];
    const missing = [];
    if (item.duplicateOf) missing.push('Review duplicate items.');
    if (!item.party?.trim()) missing.push(`Complete the ${item.kind === 'sale' ? 'Customer' : 'Supplier'} field.`);
    if (item.kind === 'cost' && !item.category?.trim() && !item.product) missing.push('Complete the Category or Product/Service field.');
    if (money(item.total) === null) missing.push('Complete the Total amount field.');
    if (item.lineItems?.length && money(item.total) !== null) {
      let total = 0, tax = 0;
      for (const line of item.lineItems) {
        const extractedTax = minor(money(line.tax) ?? 0);
        const pricedTotal = money(line.total);
        total += pricedTotal === null
          ? minor(money(line.net) ?? (money(line.quantity) ?? 1) * (money(line.unitPrice) ?? 0)) + extractedTax
          : minor(pricedTotal);
        tax += extractedTax;
      }
      if (total !== minor(item.total) || tax !== minor(item.tax)) missing.push('Line items do not add up to the item total or tax.');
    }
    return missing;
  }
  function publicationIssues(item) {
    const problems = issues(item);
    if (!register(item)) return problems;
    if (!item.date) problems.push('Complete the Date field.');
    if (item.publishError?.kind === 'confirmed' && data.settings.archivedCategories.includes(item.category)) {
      problems.push('Select an active category. This account code is archived in Xero.');
    }
    return problems;
  }
  function status(item) {
    if (!item) return '';
    if (item.lane === 'duplicate') return item.attachedTo ? 'Attached to original' : 'Confirmed duplicate';
    if (['processing', 'deleted', 'merged'].includes(item.lane)) return { processing: 'Processing', deleted: 'Deleted', merged: 'Merged' }[item.lane];
    if (item.lane === 'archive') return item.published ? 'Published' : item.claimId ? 'In expense claim' :
      item.paperworkLedgerId ? 'Image attached' : !hasConnection() && item.exported ? 'Exported' : item.reconciled ? 'Reconciled' : 'Archived';
    if (item.lane === 'approvals') return item.approval === 'approved' ? 'Approved' : 'Awaiting approval';
    if (item.published) return 'Published';
    if (item.paperworkLedgerId) return 'Image attached';
    if (item.approval === 'rejected') return 'Rejected';
    if (!hasConnection() && item.exported) return 'Exported';
    if (!hasConnection() && item.manualReady !== null) return item.manualReady ? 'Ready' : 'To review';
    if (item.kind === 'vault') return item.flagged ? 'To review' : 'Ready';
    return (hasConnection() ? publicationIssues(item) : issues(item)).length ? 'To review' : 'Ready';
  }

  const editable = ['party', 'category', 'date', 'due', 'total', 'tax', 'rate', 'currency', 'reference', 'type', 'description', 'owner',
    'publishAs', 'paid', 'paymentMethod', 'paymentDate', 'customer', 'project', 'product', 'lineItems', 'approvalRequired', 'notes',
    'filename', 'subject', 'summary', 'folder', 'tags', 'access', 'allowedUsers', 'statementLines', 'reconciled'];
  function assignFields(item, patch, keys) {
    for (const key of keys) if (Object.hasOwn(patch, key)) {
      const value = patch[key];
      item[key] = ['total', 'tax'].includes(key) ? money(value) : value !== null && typeof value === 'object' ? copy(value) : value;
    }
  }
  function update(id, patch, event = 'Item details updated.') {
    const item = get(id);
    if (!can('edit', item)) return fail('You cannot edit this item.', visible(item) ? item : undefined);
    if (Object.hasOwn(patch, 'owner') && !canAssignOwner(patch.owner)) return fail('You cannot change the document owner.', item);
    if (item.kind === 'vault' && ['access', 'allowedUsers'].some(key => Object.hasOwn(patch, key)) && !can('manage-access', item)) return fail('You cannot change access to this file.', item);
    const keys = editable.filter(key => !['access', 'allowedUsers', 'tags', 'folder', 'filename'].includes(key) || item.kind === 'vault');
    assignFields(item, patch, keys);
    return commit(item, 'edit', typeof event === 'string' ? event : event?.text || 'Item details updated.');
  }
  const canAssignOwner = id => activeUser(id) && (seeAll() || id === data.actor);

  function add(draft) {
    const kind = draft.kind || 'cost';
    if (!can('submit') || !Object.hasOwn(defaultTypes, kind) || kind === 'statement' && !admin()) return fail('You cannot submit to this workspace.');
    const owner = draft.owner || data.actor;
    if (!canAssignOwner(owner)) return fail('You cannot submit on behalf of this user.');
    const filename = String(draft.filename || draft.files?.[0]?.name || '').trim();
    if (!filename || draft.rejected) return fail(draft.rejectionMessage || 'Choose a valid document to upload.');
    const pageFingerprints = (draft.files || []).map(file => file.fingerprint).filter(Boolean);
    const fingerprints = [...new Set([draft.fingerprint, ...(draft.fingerprints || []), ...pageFingerprints].filter(Boolean))];
    if (new Set(pageFingerprints).size !== pageFingerprints.length ||
      fingerprints.some(key => data.items.some(item => !['deleted', 'duplicate'].includes(item.lane) && item.fingerprints?.includes(key)))) {
      return fail('This item already exists in your account. No new submission was recorded.');
    }
    const paper = copy(draft.paper || draft.files?.[0]?.lines || [filename]);
    const files = draft.files?.length ? copy(draft.files) : [{ name: filename, lines: paper }];
    const item = record({ kind, id: String(++data.sequence), owner, filename, paper, files, lane: kind === 'vault' ? 'inbox' : 'processing',
      method: draft.method || 'Via web', submittedAt: now(), submittedBy: data.actor, fingerprints });
    const extraction = draft.extraction || draft;
    if (kind === 'vault') assignFields(item, draft, ['date', 'due', 'description', 'subject', 'summary', 'folder', 'tags', 'access', 'allowedUsers']);
    else {
      item.extraction = {};
      assignFields(item.extraction, extraction, [...editable.filter(key => key !== 'owner'), 'receiptTime']);
    }
    data.items.unshift(item);
    const message = kind === 'vault' ? 'File added to Vault.' : 'Document submitted for processing.';
    log(item, 'submit', message);
    if (save()) return result(message, item);
    data.items.shift(); data.sequence--;
    return fail(storageError);
  }

  function clockSeconds(value) {
    const match = /^(\d\d):(\d\d)(?::(\d\d))?$/.exec(value || '');
    return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] || 0) : null;
  }
  function duplicateFor(item) {
    if (item.kind !== 'cost' || !item.party || !item.total) return null;
    const type = item.type.toLowerCase();
    if (!['receipt', 'invoice', 'credit note', 'refund', 'statement', 'remittance advice'].includes(type)) return null;
    return data.items.find(original => {
      if (original === item || !['inbox', 'approvals', 'archive'].includes(original.lane) || original.duplicateOf || original.kind !== item.kind ||
        original.type.toLowerCase() !== type || original.party !== item.party || original.currency !== item.currency || money(original.total) === null || minor(original.total) !== minor(item.total)) return false;
      if (['invoice', 'credit note', 'refund'].includes(type)) {
        const ref = value => value?.replace(/\s/g, '') || '';
        const left = ref(item.reference), right = ref(original.reference);
        return left || right ? left === right : Boolean(item.date && item.date === original.date);
      }
      if (!item.date || original.date !== item.date || original.owner !== item.owner) return false;
      const a = clockSeconds(original.receiptTime), b = clockSeconds(item.receiptTime);
      return type !== 'receipt' || a === null || b === null || Math.abs(a - b) < 600;
    }) || null;
  }
  function process(item, payload) {
    item.lane = 'inbox';
    if (payload.manual) { delete item.extraction; return commit(item, 'process', 'Moved to inbox without extraction or supplier rules.'); }
    assignFields(item, payload.extraction || item.extraction || {}, [...editable.filter(key => !['owner', 'filename'].includes(key)), 'receiptTime']);
    delete item.extraction;
    const settings = data.settings;
    const party = (item.kind === 'sale' ? data.operations.parties.customers : data.operations.parties.suppliers).find(entry => entry.name === item.party);
    if (register(item)) {
      const rules = party?.rules;
      const category = rules?.category || (settings.autoCategorise !== false ? party?.category || (item.kind === 'cost' ? settings.defaultCostCategory : '') : '');
      if (!item.category && category && categoryVisible(category, item.owner)) item.category = category;
      if (!item.rate && rules?.rate) item.rate = rules.rate;
      if (!item.product && productAvailable(rules?.product, item.kind)) item.product = rules.product;
      if (!item.description && rules?.description) item.description = rules.description;
      if (settings.extractTax === false) { item.tax = null; item.rate = ''; }
      if (item.kind === 'cost' && item.type === 'Receipt' && typeof settings.defaultPaidReceipt === 'boolean') item.paid = settings.defaultPaidReceipt;
      const dueDays = item.kind === 'sale' ? settings.dueDaysSale : settings.dueDaysCost;
      if (!item.due && item.type === 'Invoice' && item.date && Number.isInteger(dueDays)) {
        const due = new Date(item.date);
        due.setUTCDate(due.getUTCDate() + dueDays);
        if (Number.isFinite(+due)) item.due = due.toISOString().slice(0, 10);
      }
    }
    const mode = String(party?.rules?.duplicateMode || settings.duplicateMode).toLowerCase();
    const original = mode === 'off' ? null : duplicateFor(item);
    if (original) {
      item.duplicateOf = original.id;
      log(item, 'potential-duplicate', `Marked as potential duplicate of item ${original.id}.`, { by: 'system', relatedId: original.id });
      if (mode === 'automatic') {
        item.lane = 'duplicate';
        log(item, 'delete-duplicate', `Confirmed as duplicate of item ${original.id}.`, { by: 'system', relatedId: original.id });
      }
    }
    if (register(item) && !item.duplicateOf) window.DextSettings?.autoApplySuggestions?.(item);
    return commit(item, 'process', item.lane === 'duplicate' ? 'Confirmed duplicate. Find the submission in Submission history.' : 'Processing finished. Item moved to inbox.');
  }

  function approval(item, action, payload) {
    const note = String(payload.note || payload.reason || '').trim();
    if (action === 'request') {
      const id = payload.approver || payload.approverId || data.settings.approver;
      if (!activeUser(id)) return fail('Choose an active approver.', item);
      Object.assign(item, { lane: 'approvals', approval: 'pending', approver: id, requestedBy: data.actor, approvedBy: null });
      return commit(item, action, `Approval requested from ${user(id).name}.${note ? ` ${note}` : ''}`);
    }
    if (action === 'approve') {
      Object.assign(item, { approval: 'approved', approvedBy: data.actor });
      return commit(item, action, `Approved by ${actor().name}.${note ? ` ${note}` : ''}`);
    }
    const rejected = action === 'reject';
    Object.assign(item, { lane: 'inbox', approval: rejected ? 'rejected' : null, approvedBy: null, approver: null, requestedBy: null });
    if (rejected) item.approvalRequired = true;
    return commit(item, action, rejected ? `Rejected by ${actor().name}.${note ? ` ${note}` : ''}` : 'Approval request cancelled. Item returned to inbox.');
  }

  function compare(item, action) {
    const original = get(item.duplicateOf);
    if (action === 'different') {
      item.duplicateOf = null;
      return commit(item, action, `Different purchase. Original ${original.id} and this item were both kept.`);
    }
    item.lane = 'duplicate';
    if (action === 'attach-duplicate') {
      item.attachedTo = original.id;
      original.files.push(...item.files.map(file => ({ ...file, source: file.source || item.id })));
      const message = `Image attached to original item ${original.id}.`;
      log(original, action, `Image from item ${item.id} attached.`, { relatedId: item.id });
      log(item, action, message);
      if (save()) return result(message, item);
      original.files.length -= item.files.length; original.events.pop(); item.events.pop();
      item.lane = 'inbox'; delete item.attachedTo;
      return fail(storageError, item);
    }
    return commit(item, action, `Confirmed duplicate of ${original.id}. Restore is available in Submission history.`);
  }

  function restore(item) {
    if (item.attachedTo) return fail('This image is attached to the original purchase.', item);
    const previous = item.lane;
    item.lane = 'inbox';
    if (previous === 'duplicate') {
      item.duplicateOf = null;
      item.manualReady = null;
    }
    return commit(item, 'restore', 'Item restored to inbox without changing the original or merged item.');
  }

  function split(item, payload) {
    const current = payload.current || {};
    const details = payload.newItem || {};
    for (const [label, form, fallback] of [['Current item', current, item], ['New item', details, {}]]) {
      const value = key => Object.hasOwn(form, key) ? form[key] : fallback[key];
      if (money(value('total')) === null) return fail(`${label}: enter a total amount.`, item);
      if (String(value('tax') ?? '').trim() !== '' && money(value('tax')) === null) return fail(`${label}: enter a valid tax amount.`, item);
    }

    const amounts = ['category', 'product', 'total', 'tax'];
    const child = record({ id: String(++data.sequence), kind: item.kind, type: item.type, owner: item.owner,
      submittedBy: data.actor, submittedAt: now(), method: 'Split', filename: item.filename, paper: item.paper,
      files: item.files.map(file => ({ ...file, source: file.source || item.id })), splitFrom: item.id,
      fingerprints: item.fingerprints, approvalRequired: item.approvalRequired });
    assignFields(child, item, ['party', 'category', 'product', 'date', 'due', 'description', 'currency', 'rate',
      'reference', 'receiptTime', 'paid', 'paymentMethod', 'paymentDate', 'customer', 'project', 'publishAs']);
    assignFields(child, details, amounts);
    assignFields(item, current, amounts);
    data.items.unshift(child);
    log(item, 'split', `Split into this item and item ${child.id}.`, { relatedId: child.id });
    log(child, 'split', `Split from item ${item.id}.`, { relatedId: item.id });
    save();
    return result(`Item split. New item ${child.id} shares the original document.`, item, { newItem: child });
  }

  function merge(payload) {
    const ids = [...new Set((payload.ids || []).map(String))];
    const sources = ids.map(get);
    if (sources.length < 2 || sources.some(item => !item || !can('merge', item) || item.kind !== sources[0].kind)) return fail('Select at least two eligible items from the same inbox.');
    const first = sources[0], oldest = sources.reduce((a, b) => a.submittedAt <= b.submittedAt ? a : b);
    const item = record({ id: String(++data.sequence), kind: first.kind, filename: `merged-${data.sequence}.pdf`, paper: first.paper,
      owner: oldest.owner, submittedBy: data.actor, submittedAt: now(), method: 'Merged', mergedFrom: ids,
      files: sources.flatMap(source => source.files.map(file => ({ ...file, source: file.source || source.id }))) });
    const fields = ['party', 'category', 'date', 'due', 'total', 'tax', 'rate', 'currency', 'reference', 'type', 'description', 'product'];
    assignFields(item, first, fields); assignFields(item, payload.patch || {}, fields);
    data.items.unshift(item);
    for (const source of sources) {
      source.lane = 'merged'; source.mergedInto = item.id;
      log(source, 'merge', `Combined in item ${item.id}.`, { relatedId: item.id });
    }
    return commit(item, 'merge', `${sources.length} items merged.`, { ids });
  }
  function unmerge(item) {
    const sources = item.mergedFrom.map(get);
    if (sources.some(source => !source || source.mergedInto !== item.id || !visible(source) || !canWork(source) ||
      !['inbox', 'merged'].includes(source.lane) || settled(source) || source.claimId)) return fail('One of the original items has changed. Review its submission history before unmerging.', item);
    for (const source of sources) {
      source.lane = 'inbox'; delete source.mergedInto;
      log(source, 'unmerge', `Restored from merged item ${item.id}.`, { relatedId: item.id });
    }
    item.lane = 'deleted'; item.archiveReason = 'unmerged'; delete item.mergedFrom;
    return commit(item, 'unmerge', 'Original items returned to inbox.', { ids: sources.map(source => source.id) });
  }

  const ledgerFor = item => data.ledger.find(entry => entry.sourceItemId === item.id || entry.id === item.ledgerId);

  function canDeleteDraft(id) {
    if (!can('ledger')) return false;
    const entry = data.ledger.find(row => row.id === id);
    if (entry?.status !== 'Draft' || !entry.sourceItemId || entry.bankLineId || entry.sourceClaimId) return false;
    const item = get(entry.sourceItemId);
    return Boolean(visible(item) && register(item) &&
      (item.published ? item.ledgerId === id : item.oldLedgerId === id) &&
      !data.items.some(other => other.paperworkLedgerId === id));
  }

  function deleteDraft(id) {
    if (!canDeleteDraft(id)) return fail('Only eligible document drafts can be deleted from this local ledger.');
    const index = data.ledger.findIndex(row => row.id === id);
    const [entry] = data.ledger.splice(index, 1);
    const item = get(entry.sourceItemId), deleted = data.deletedDrafts ??= [];
    const record = { ...entry, deletedAt: now(), deletedBy: data.actor };
    deleted.unshift(record);
    const message = 'Draft deleted from the local Xero ledger. No document was published or changed.';
    log(item, 'delete-ledger-draft', `Draft ${id} deleted from the local Xero ledger.`, { ledgerId: id });
    if (save()) return result(message, item, { transaction: record });
    deleted.shift(); item.events.pop(); data.ledger.splice(index, 0, entry);
    return fail('This browser could not save the draft deletion. The ledger is unchanged.', item);
  }
  function attachImages(transaction, item) {
    item.files.forEach((file, fileIndex) => {
      const source = file.source || item.id;
      if (transaction.attachments.some(entry => entry.itemId === item.id ? entry.fileIndex === fileIndex :
        file.fingerprint ? entry.fingerprint === file.fingerprint :
        entry.itemId == null && entry.name === file.name && entry.source === source && item.files.length === 1)) return;
      transaction.attachments.push({ name: file.name, source, itemId: item.id, fileIndex, fingerprint: file.fingerprint });
    });
  }
  function createTransaction(item, status) {
    const base = `xero-${item.id}`;
    const id = item.oldLedgerId || data.deletedDrafts?.some(row => row.id === base) ? `${base}-${++data.sequence}` : base;
    const entry = { id, sourceItemId: item.id, party: item.party, date: item.date, total: item.total, tax: item.tax,
      category: item.category, currency: item.currency, reference: item.reference, status, attachments: [] };
    data.ledger.push(entry); return entry;
  }
  function published(item, entry) {
    Object.assign(item, { lane: 'archive', archiveReason: 'published', published: true, ledgerId: entry.id, publishAs: entry.status, publishError: null });
  }
  function publicationFailure(item, kind, message) {
    item.publishError = { kind, message };
    log(item, `publish-${kind}`, message); save();
    return fail(message, item, { kind });
  }
  function publish(item, payload) {
    const existing = ledgerFor(item);
    if (existing) {
      published(item, existing);
      return commit(item, 'check-publication', 'Existing Xero transaction found. No duplicate was created.', { transaction: existing, kind: 'existing' });
    }
    if (data.settings.archivedCategories.includes(item.category)) return publicationFailure(item, 'confirmed', 'The account code has been archived in Xero. Select an active category and retry.');
    const status = payload.publishAs || item.publishAs || 'Draft';
    const scenario = item.publishScenario;
    if (scenario === 'unknown' || scenario === 'unknown-missing') {
      if (scenario === 'unknown') { const entry = createTransaction(item, status); attachImages(entry, item); }
      delete item.publishScenario;
      return publicationFailure(item, 'unknown', 'Xero did not confirm publication. Check for the transaction before retrying.');
    }
    const entry = createTransaction(item, status);
    published(item, entry);
    if (scenario === 'image') {
      delete item.publishScenario;
      return publicationFailure(item, 'image', 'The transaction was published to Xero, but the image failed. Republish the image from Archive.');
    }
    attachImages(entry, item);
    return commit(item, 'publish', `Published to Xero as ${status}.`, { transaction: entry, kind: 'published' });
  }
  function reconcilePublication(item) {
    const entry = ledgerFor(item);
    if (!entry) {
      item.publishError = null;
      return commit(item, 'check-publication', 'No matching transaction found in Xero. You can retry publication.', { kind: 'missing' });
    }
    published(item, entry);
    return commit(item, 'check-publication', 'Transaction found in Xero. Item archived without publishing again.', { transaction: entry, kind: 'existing' });
  }
  function republishImage(item) {
    const entry = ledgerFor(item);
    if (!entry) return fail('The original Xero transaction could not be found.', item);
    attachImages(entry, item); item.publishError = null;
    return commit(item, 'republish-image', 'Image sent to the existing Xero transaction.', { transaction: entry, kind: 'image' });
  }

  function bankMatch(item, payload) {
    const transactions = data.operations.bank.transactions;
    const id = payload.transactionId || payload.bankLineId || payload.match || item.match;
    const entry = transactions.find(line => line.id === id);
    if (!entry || entry.matchedItemId && entry.matchedItemId !== item.id) return fail('Select an available bank transaction.', item);
    if (item.match && item.match !== entry.id) {
      const old = transactions.find(line => line.id === item.match && line.matchedItemId === item.id);
      if (old) old.matchedItemId = null;
    }
    item.match = entry.id; entry.matchedItemId = item.id;
    if (payload.autofill === true) {
      item.beforeAutofill ??= { paid: item.paid, paymentDate: item.paymentDate || '', paymentMethod: item.paymentMethod || '' };
      item.paid = true; item.paymentDate = entry.date; item.paymentMethod = entry.accountId;
    }
    return commit(item, 'match', 'Bank transaction matched. No Xero transaction or attachment was created.', { transaction: entry });
  }
  function paperworkCandidates(item) {
    const date = Date.parse(item.date);
    if (!hasConnection() || !item.party || money(item.total) === null || !Number.isFinite(date)) return [];
    return data.ledger.filter(entry => {
      const difference = (Date.parse(entry.date) - date) / 86400000;
      return difference >= 0 && difference <= 10 && entry.party === item.party && entry.currency === item.currency &&
        minor(entry.total) === minor(item.total) && entry.sourceItemId !== item.id;
    });
  }
  function paperwork(item, payload) {
    if (!hasConnection()) return fail('Connect Xero to send an image to an existing transaction.', item);
    const entry = paperworkCandidates(item).find(row => row.id === payload.transactionId || row.bankLineId && row.bankLineId === payload.transactionId);
    if (!entry) return fail('Choose an existing transaction matched by supplier, date and amount.', item);
    if (item.paperworkLedgerId && item.paperworkLedgerId !== entry.id) return fail('This image was already sent to a different transaction.', item);
    attachImages(entry, item); item.paperworkLedgerId = entry.id;
    if (entry.bankLineId) {
      const line = data.operations.bank.transactions.find(row => row.id === entry.bankLineId);
      if (line) attachImages(line, item);
    }
    return commit(item, 'paperwork-match', 'Image attached to the existing Xero transaction. Its coding and amount were not changed.', { transaction: entry });
  }

  function exportDocuments(selected, requested) {
    if (requested == null) return selected.map(item => ({ id: item.id, filename: item.filename, files: copy(item.files) }));
    if (!Array.isArray(requested) || requested.length !== selected.length) return null;
    const remaining = new Map(selected.map(item => [item.id, item]));
    const documents = [];
    for (const doc of requested) {
      const item = remaining.get(String(doc?.id));
      if (!item || !Array.isArray(doc.files) || doc.files.length !== item.files.length) return null;
      const unused = new Set(item.files.keys());
      const files = [];
      for (const file of doc.files) {
        const index = [...unused].find(i => {
          const original = item.files[i];
          return file?.fingerprint ? original.fingerprint === file.fingerprint :
            file && original.dataUrl === file.dataUrl && (original.dataUrl || JSON.stringify(original.lines) === JSON.stringify(file.lines));
        });
        if (index === undefined) return null;
        unused.delete(index);
        files.push({ ...copy(item.files[index]), name: file.name || item.files[index].name });
      }
      remaining.delete(item.id);
      documents.push({ id: item.id, filename: doc.filename || item.filename, files });
    }
    return documents;
  }

  function exportItems(payload) {
    const ids = [...new Set((payload.ids || []).map(String))];
    const selected = ids.map(get);
    if (!selected.length || selected.some(item => !item || !can('export', item) || item.kind !== selected[0].kind)) return fail('Select eligible items from one workspace to export.');
    const format = String(payload.format || 'CSV').toUpperCase();
    if (!['CSV', 'PDF', 'ZIP'].includes(format)) return fail('Choose CSV, PDF or ZIP.');
    if (format === 'CSV' && selected.some(item => money(item.total) === null)) return fail('Complete the Total amount field on each selected item to export CSV.');
    if (payload.archive && selected.some(item => item.lane !== 'archive' && !can('archive', item))) return fail('At least one selected item cannot be archived.');
    if (!hasConnection() && selected.some(item => item.lane !== 'archive' && !['Ready', 'Exported', 'Approved', 'Published', 'Image attached'].includes(status(item)))) return fail('Move the selected items to Ready before exporting.');
    const at = now();
    if (format === 'CSV' && payload.rows != null && (!Array.isArray(payload.rows) ||
      payload.rows.length !== selected.length + 1 || payload.rows.some(row => !Array.isArray(row)))) return fail('The CSV snapshot does not match the selection.');
    const rows = format !== 'CSV' ? [] : payload.rows != null ? copy(payload.rows) :
      [['Item ID', 'Supplier / Customer', 'Document date', 'Reference', 'Total', 'Tax', 'Currency', 'Category'],
        ...selected.map(item => [item.id, item.party, item.date, item.reference, item.total ?? '', item.tax ?? '', item.currency, item.category])];
    const documents = format === 'CSV' ? null : exportDocuments(selected, payload.documents);
    if (format !== 'CSV' && !documents) return fail('The document snapshot does not match the selection.');
    const entry = { id: `export-${++data.sequence}`, name: payload.name || `${moveNames[selected[0].kind]} export`, kind: selected[0].kind,
      format, csvFormat: format === 'CSV' ? payload.csvFormat || 'Default CSV' : '', count: ids.length, itemIds: ids, by: data.actor, byName: actor().name, at, status: 'Ready', rows };
    if (documents) entry.documents = documents;
    if (format === 'PDF') entry.pdfHeaders = Boolean(payload.pdfHeaders);
    if (format === 'ZIP') entry.zipNaming = payload.zipNaming || 'Item ID and filename';
    data.exports.unshift(entry);
    const before = selected.map(({ lane, archiveReason, exported }) => ({ lane, archiveReason, exported }));
    for (const item of selected) {
      if (!hasConnection()) item.exported = { id: entry.id, at, by: data.actor };
      const archive = payload.archive || item.lane === 'approvals';
      if (archive && item.lane !== 'archive') { item.lane = 'archive'; item.archiveReason = item.published ? 'published' : item.paperworkLedgerId ? 'paperwork' : 'manual'; }
      log(item, 'export', `${format} export generated${archive ? '; item archived' : ''}.`);
    }
    if (save()) return result(`${ids.length} ${ids.length === 1 ? 'item' : 'items'} exported.`, undefined, { export: entry, rows });
    selected.forEach((item, index) => { Object.assign(item, before[index]); item.events.pop(); });
    data.exports.shift(); data.sequence--;
    return fail(storageError);
  }

  function clearPublishingData(item) {
    item.oldLedgerId = item.ledgerId || ledgerFor(item)?.id || item.oldLedgerId;
    Object.assign(item, { published: false, ledgerId: null, publishError: null, publishAs: 'Draft' });
  }

  function move(item, payload) {
    const kind = payload.kind || payload.destination;
    if (!moveDestinations(item).includes(kind)) return fail('You cannot move this item to that workspace.', item);
    const folder = kind === 'vault' ? payload.folder || null : null;
    if (folder && !data.operations.vault.folders.some(entry => entry.id === folder)) return fail('Choose an available Vault folder.', item);
    if (payload.keepCopy && kind !== 'vault') return fail('Only Vault supports keeping a copy in both places.', item);
    const from = moveNames[item.kind], to = moveNames[kind], route = moveRoutes[kind];
    const vaultFields = { folder, tags: [], access: 'restricted', allowedUsers: item.owner === data.actor ? [] : [data.actor] };
    if (kind === 'vault' && payload.keepCopy) {
      const saved = record({ id: String(++data.sequence), kind, owner: item.owner, submittedBy: data.actor, submittedAt: now(),
        method: 'Copied', filename: item.filename, paper: copy(item.paper), files: copy(item.files), fingerprints: item.fingerprints,
        description: item.description, ...vaultFields, vaultCopyOf: item.id });
      data.items.unshift(saved);
      log(item, 'move-copy', `Copy saved to ${to} as ${saved.id}.`, { relatedId: saved.id });
      const message = `Copy saved to ${to}. The original remains in ${from}.`;
      log(saved, 'move-copy', message, { relatedId: item.id });
      if (save()) return result(message, saved, { route });
      data.items.shift(); item.events.pop(); data.sequence--;
      return fail(storageError, item);
    }
    const line = item.match && data.operations.bank.transactions.find(entry => entry.id === item.match && entry.matchedItemId === item.id);
    const patch = {
      ...item.beforeAutofill, beforeAutofill: null, kind, type: defaultTypes[kind], category: '', manualReady: null, match: null, exported: null,
      approval: null, approvedBy: null, approver: null, requestedBy: null, publishError: null, publishScenario: null,
    };
    if (registerKinds.includes(kind)) Object.assign(patch, {
      party: '', product: '', due: '',
      lineItems: item.lineItems.map(line => ({ ...line, category: '', product: '', customer: '' })),
    });
    if (kind === 'statement') Object.assign(patch, { statementLines: [], reconciled: false });
    if (kind === 'vault') Object.assign(patch, vaultFields);
    const previous = Object.entries(patch).map(([key]) => [key, Object.hasOwn(item, key), item[key]]);
    Object.assign(item, patch);
    if (line) line.matchedItemId = null;
    const message = `Item moved from ${from} to ${to}.`;
    log(item, 'move', message);
    if (save()) return result(message, item, { route });
    for (const [key, present, value] of previous) {
      if (present) item[key] = value; else delete item[key];
    }
    if (line) line.matchedItemId = item.id;
    item.events.pop();
    return fail(storageError, item);
  }

  function perform(action, id, payload = {}) {
    if (action === 'submit') return add(payload);
    if (action === 'merge') return merge(payload);
    if (action === 'export') return exportItems(payload.ids ? payload : { ...payload, ids: [id] });
    if (action === 'delete-ledger-draft') return deleteDraft(id);
    const item = get(id);
    if (!item || !can(action, item)) {
      if (action === 'publish' && visible(item) && item.publishError?.kind === 'unknown') return fail('Check Xero before retrying publication.', item, { kind: 'unknown' });
      if (action === 'publish' && visible(item) && settled(item)) return fail('This item already has an accounting transaction.', item, { kind: 'existing' });
      if (action === 'publish' && visible(item) && approvalNeeded(item)) return fail('This item needs approval before it can be published.', item);
      if (action === 'publish' && can('publish-candidate', item)) {
        if (priorTransaction(item)) return fail('The previous Xero transaction still exists. Ask an administrator to remove it before publishing again. This study can delete eligible drafts only.', item);
        return fail(publicationIssues(item).join(' '), item);
      }
      return fail('This action is not available for the item.', visible(item) ? item : undefined);
    }
    if (duplicateActions.has(action)) return compare(item, action);
    switch (action) {
      case 'process': return process(item, payload);
      case 'split': return split(item, payload);
      case 'request': case 'approve': case 'reject': case 'cancel': case 'cancel-request': return approval(item, action, payload);
      case 'publish': return publish(item, payload);
      case 'check-publication': return reconcilePublication(item);
      case 'republish-image': return republishImage(item);
      case 'match': return bankMatch(item, payload);
      case 'paperwork-match': return paperwork(item, payload);
      case 'undo-autofill':
        if (!item.beforeAutofill) return fail('There are no autofilled payment details to undo.', item);
        Object.assign(item, item.beforeAutofill); delete item.beforeAutofill;
        return commit(item, action, 'Payment details reverted. The bank match remains.');
      case 'archive':
        item.lane = 'archive';
        item.archiveReason = item.published ? 'published' : item.paperworkLedgerId ? 'paperwork' : 'manual';
        return commit(item, action, item.published ? 'Item archived with its existing Xero transaction.' : 'Item archived without publishing.');
      case 'unarchive':
        if (payload.clearPublishingData === true && item.published) clearPublishingData(item);
        item.lane = 'inbox'; delete item.archiveReason;
        return commit(item, action, item.oldLedgerId && !item.published
          ? `Item returned to inbox. Publishing data cleared.${priorTransaction(item) ? ' The previous Xero transaction still exists.' : ''}`
          : item.published ? 'Item returned to inbox with publishing data retained.' : 'Item returned to inbox.');
      case 'clear-publishing':
        clearPublishingData(item);
        return commit(item, action, `Publishing data cleared.${priorTransaction(item) ? ' The previous Xero transaction still exists.' : ''}`);
      case 'delete':
        item.lane = 'deleted';
        return commit(item, action, register(item) ? 'Item deleted. Restore is available in Submission history.' : 'Item deleted.');
      case 'restore': return restore(item);
      case 'unmerge': return unmerge(item);
      case 'ready': case 'unready': case 'to-review':
        item.manualReady = action === 'ready' && payload.ready !== false;
        return commit(item, action, item.manualReady ? 'Item moved to Ready.' : 'Item moved to To review.');
      case 'move': return move(item, payload);
      case 'mark':
        item.read = payload.read ?? !item.read;
        save(); return result(item.read ? 'Marked as read.' : 'Marked as unread.', item);
      case 'flag':
        item.flagged = payload.flagged ?? !item.flagged;
        return commit(item, action, item.flagged ? 'Item flagged.' : 'Flag removed.');
      case 'note': {
        const text = String(payload.text || payload.note || '').trim();
        if (!text) return fail('Enter a note.', item);
        item.notes.push({ text, by: data.actor, at: now() });
        return commit(item, action, 'Note added.');
      }
      default: return fail('This action is not available.', item);
    }
  }

  const searchText = item => [item.id, item.party, item.reference, item.filename, item.description, ...item.paper,
    ...item.files.flatMap(file => [file.name, ...(file.lines || [])])].join(' ');
  window.DextModel = Object.freeze({ data, can, visible, items, status, issues, publicationIssues, needsApproval: approvalNeeded, get, searchText, categoryVisible, moveDestinations, paperworkCandidates, canDeleteDraft, add, update, perform, save, setActor });
})();
