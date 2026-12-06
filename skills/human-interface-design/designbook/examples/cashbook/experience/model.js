(() => {
  'use strict';

  const today = '2026-11-30';
  const organizations = Object.freeze([
    Object.freeze({ id: 'harbour', name: 'Harbour Studio', initials: 'HS', currency: 'USD' }),
    Object.freeze({ id: 'breakwater', name: 'Breakwater Letterpress', initials: 'BL', currency: 'USD' }),
  ]);

  function cents(value) {
    const amount = String(value ?? '').trim();
    if (!/^-?(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(amount)) return NaN;
    const [whole, fraction = ''] = amount.replace(/^-/, '').split('.');
    const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(result) ? (amount.startsWith('-') ? -result : result) : NaN;
  }

  function lineTotal(line) {
    const net = Math.round(line.qty * line.unit);
    return net + Math.round(net * (Number(line.tax) || 0) / 100);
  }

  function docTotal(doc) {
    return doc.items.reduce((total, line) => total + lineTotal(line), 0);
  }

  function paid(data, doc, asOf = '9999-12-31') {
    if (doc.kind !== 'invoice' && doc.kind !== 'bill') return 0;
    const sign = doc.kind === 'invoice' ? 1 : -1;
    return data.transactions.reduce((total, transaction) =>
      total + (transaction.docId === doc.id && transaction.date <= asOf ? sign * transaction.cents : 0), 0);
  }

  function allocatedCredit(data, doc, asOf = '9999-12-31') {
    let cents = 0;
    for (const credit of data.docs) {
      if (credit.kind !== 'credit' || credit.date > asOf) continue;
      const posted = ['approved', 'awaitingPayment', 'paid'].includes(credit.status) ||
        (credit.status === 'void' && credit.voidedDate > asOf);
      if (!posted) continue;
      for (const allocation of credit.allocations ?? []) {
        if (allocation.docId === doc.id && allocation.date <= asOf &&
          (!allocation.reversedDate || allocation.reversedDate > asOf)) cents += allocation.cents;
      }
    }
    return cents;
  }

  function due(data, doc, asOf) {
    return Math.max(0, docTotal(doc) - paid(data, doc, asOf) - allocatedCredit(data, doc, asOf));
  }

  function docStatus(data, doc) {
    if ((doc.kind === 'invoice' || doc.kind === 'bill') && ['paid', 'awaitingPayment'].includes(doc.status)) {
      return due(data, doc) === 0 ? 'paid' : 'awaitingPayment';
    }
    return doc.status;
  }

  const income = (id, code, name) => ({ id, code, name, type: 'income' });
  const expense = (id, code, name) => ({ id, code, name, type: 'expense' });
  const item = (id, code, description, unit, accountId) => ({ id, code, description, unit, accountId });
  const contact = (id, name, kind, email, phone, address) => ({ id, name, kind, email, phone, address });
  const line = (description, qty, unit, accountId) => ({ description, qty, unit, accountId });
  const payment = (id, docId, date, payee, reference, cents) =>
    ({ id, bankId: 'checking', docId, date, payee, reference, cents });
  const statement = (id, date, payee, reference, description, cents, bankId = 'checking') =>
    ({ id, bankId, date, payee, reference, description, cents });

  function document(id, kind, number, contactId, reference, date, due, status, items) {
    return { id, kind, number, contactId, reference, date, due, status, items, sent: false, history: [] };
  }

  function commonAccounts() {
    return [
      { id: 'checking', code: '090', name: 'Checking Account', type: 'bank' },
      { id: 'savings', code: '091', name: 'Savings Account', type: 'bank' },
      { id: 'receivables', code: '120', name: 'Accounts Receivable', type: 'asset' },
      { id: 'equipment', code: '150', name: 'Equipment', type: 'asset' },
      { id: 'payables', code: '200', name: 'Accounts Payable', type: 'liability' },
      { id: 'sales-tax', code: '220', name: 'Sales Tax Payable', type: 'liability' },
      { id: 'equity', code: '300', name: 'Owner’s Equity', type: 'equity' },
      income('sales', '400', 'Sales'),
      income('interest', '470', 'Interest Income'),
      expense('supplies', '610', 'Studio Supplies'),
      expense('printing', '620', 'Printing & Stationery'),
      expense('shipping', '630', 'Postage & Delivery'),
      expense('software', '640', 'Software Subscriptions'),
      expense('insurance', '650', 'Insurance'),
      expense('fees', '660', 'Bank Fees'),
    ];
  }

  function harbour() {
    return {
      contacts: [
        contact('northline', 'Northline', 'customer', 'accounts@northline.example', '503-555-0141', '43 Alameda Street, Portland, OR'),
        contact('copper', 'Copper Press', 'supplier', 'billing@copperpress.example', '503-555-0162', '814 Elliott Avenue, Portland, OR'),
        contact('alderside', 'Alderside Market', 'customer', 'office@aldersidemarket.example', '503-555-0146', '78 Alder Lane, Portland, OR'),
        contact('ellery', 'Ellery House', 'customer', 'bookings@elleryhouse.example', '503-555-0104', '21 Linwood Road, Portland, OR'),
        contact('juniper', 'Juniper Supply', 'supplier', 'office@junipersupply.example', '503-555-0157', '159 Taylor Avenue, Portland, OR'),
        contact('cairn', 'Cairn Workshop', 'both', 'studio@cairnworkshop.example', '503-555-0137', '420 Waterline Road, Portland, OR'),
        { ...contact('waypoint', 'Waypoint Editions', 'customer', 'hello@waypoint.example', '503-555-0189', ''), archived: true },
      ],
      docs: [
        document('northline-a', 'invoice', 'INV-0041', 'northline', 'SET-4831', '2026-11-04', '2026-11-17', 'paid', [line('Launch signage and counter cards', 1, 80000, 'sales')]),
        document('northline-b', 'invoice', 'INV-0042', 'northline', 'SET-4831', '2026-11-05', '2026-11-18', 'paid', [line('Counter card reprint', 4, 11200, 'sales')]),
        document('northline-other', 'invoice', 'INV-0039', 'northline', 'SET-4827', '2026-11-02', '2026-11-16', 'paid', [line('October campaign balance', 1, 124800, 'sales')]),
        document('ellery-paid', 'invoice', 'INV-0040', 'ellery', 'EH-1104', '2026-11-02', '2026-11-16', 'paid', [line('Guest materials', 1, 92000, 'sales')]),
        document('ellery-open', 'invoice', 'INV-0043', 'ellery', 'EH-1120', '2026-11-09', '2026-11-23', 'awaitingPayment', [line('December event print package', 1, 114000, 'sales')]),
        document('cairn-open', 'invoice', 'INV-0044', 'cairn', 'CW-448', '2026-11-10', '2026-11-24', 'awaitingPayment', [line('Wayfinding artwork', 1, 44800, 'sales')]),
        document('northline-open', 'invoice', 'INV-0045', 'northline', 'NL-1123', '2026-11-23', '2026-12-07', 'awaitingPayment', [line('Winter display proofs', 1, 58000, 'sales')]),
        document('invoice-review', 'invoice', 'INV-0046', 'cairn', 'CW-452', '2026-11-29', '2026-12-13', 'awaitingApproval', [line('Shop window variation', 1, 38500, 'sales')]),
        document('invoice-draft', 'invoice', 'INV-0047', 'ellery', '', '2026-11-30', '2026-12-14', 'draft', [line('Table cards', 40, 160, 'sales')]),
        document('juniper-bill', 'bill', 'BILL-0031', 'juniper', 'JS-810', '2026-11-12', '2026-11-26', 'awaitingPayment', [line('Mount board and sleeves', 1, 26800, 'supplies')]),
        document('copper-bill-draft', 'bill', 'BILL-0032', 'copper', 'CP-390', '2026-11-23', '2026-12-07', 'draft', [line('Proof shipping', 1, 2800, 'shipping')]),
        document('cairn-quote', 'quote', 'QU-0012', 'cairn', 'CW-452', '2026-11-27', '2026-12-11', 'draft', [line('Seasonal window refresh', 1, 87500, 'sales')]),
        document('juniper-order', 'order', 'PO-0018', 'juniper', 'JS-812', '2026-11-26', '2026-12-09', 'draft', [line('Satin board, 30 × 40', 12, 1650, 'supplies')]),
      ],
      items: [
        item('studio-hour', 'WORKSHOP', 'Studio workshop', 17500, 'sales'),
        item('delivery', 'DELIVERY', 'Delivery and setup', 6000, 'sales'),
        item('proof-print', 'PROOF', 'Printed proof', 8000, 'printing'),
        item('satin-board', 'SATIN-3040', 'Satin board, 30 × 40', 1650, 'supplies'),
      ],
      bankAccounts: [
        { id: 'checking', name: 'Checking Account', number: '•••• 6543', opening: 686818 },
        { id: 'savings', name: 'Savings Account', number: '•••• 1208', opening: 350000 },
      ],
      statements: [
        statement('northline-bundle', '2026-11-24', 'Northline', 'SET-4831', 'Merchant settlement', 124800),
        statement('copper-clearing', '2026-11-30', 'Copper Press', 'CP-418', 'ACH debit · Production prints', -32000),
        statement('alderside-receipt', '2026-11-30', 'Alderside Market', 'AM-1130', 'ACH credit · Workshop and setup', 146000),
        statement('reserve-out', '2026-11-25', 'Harbour Studio', 'RESERVE-1125', 'Transfer to savings', -42000),
        statement('postage', '2026-11-24', 'Riverside Postal', 'PR-245', 'Postage and packing', -6890),
        statement('software-debit', '2026-11-23', 'Assembly Cloud', 'AS-209', 'Monthly subscription', -18500),
        statement('neighbouring-unmatched', '2026-11-22', 'Bridge Terminal', 'CARD-384', 'Card payment', -9800),
        statement('ellery-deposit', '2026-11-13', 'Ellery House', 'EH-1104', 'Invoice receipt', 92000),
        statement('reserve-in', '2026-11-25', 'Harbour Studio', 'RESERVE-1125', 'Transfer from checking', 42000, 'savings'),
        statement('savings-interest', '2026-11-30', 'River Bank', 'INT-1126', 'Monthly interest', 15000, 'savings'),
      ],
      transactions: [
        payment('northline-pay-a', 'northline-a', '2026-11-24', 'Northline', 'SET-4831', 80000),
        payment('northline-pay-b', 'northline-b', '2026-11-24', 'Northline', 'SET-4831', 44800),
        payment('northline-pay-decoy', 'northline-other', '2026-11-23', 'Northline', 'SET-4827', 124800),
        payment('ellery-payment', 'ellery-paid', '2026-11-13', 'Ellery House', 'EH-1104', 92000),
        { id: 'annual-policy', bankId: 'checking', date: '2026-11-20', payee: 'West Basin Insurance', reference: 'POL-511', cents: -124750, accountId: 'insurance' },
        { id: 'nov-interest', bankId: 'savings', date: '2026-11-30', payee: 'River Bank', reference: 'INT-1126', cents: 15000, accountId: 'interest' },
      ],
      reconciliations: [
        { statementId: 'ellery-deposit', transactionIds: ['ellery-payment'] },
        { statementId: 'savings-interest', transactionIds: ['nov-interest'] },
      ],
      journals: [
        { id: 'opening-equipment', date: '2026-10-31', narration: 'Record production equipment at opening', status: 'posted', lines: [
          { accountId: 'equipment', description: 'Press equipment brought into use', debit: 145000, credit: 0 },
          { accountId: 'equity', description: 'Owner contribution', debit: 0, credit: 145000 },
        ] },
        { id: 'draft-supplies-allocation', date: '2026-11-30', narration: 'Reclass packaging supplies', status: 'draft', lines: [
          { accountId: 'shipping', description: 'Packaging for deliveries', debit: 6400, credit: 0 },
          { accountId: 'supplies', description: 'Reclass packaging supplies', debit: 0, credit: 6400 },
        ] },
      ],
      rules: [
        { id: 'rule-postage', name: 'Postal charges', bankId: 'checking', contains: 'Riverside Postal', accountId: 'shipping', contactId: '', enabled: true },
        { id: 'rule-studio-cloud', name: 'Cloud subscriptions', bankId: 'checking', contains: 'Assembly Cloud', accountId: 'software', contactId: '', enabled: true },
      ],
    };
  }

  function breakwater() {
    return {
      contacts: [contact('sable', 'Sable Editions', 'customer', 'sales@sableeditions.example', '503-555-0140', '23 Reed Street, Astoria, OR')],
      docs: [document('sable-print', 'invoice', 'INV-0013', 'sable', 'SE-24', '2026-11-13', '2026-12-13', 'awaitingPayment', [line('Hand-set book covers', 120, 725, 'sales')])],
      items: [item('cover', 'COVER', 'Hand-set book cover', 725, 'sales')],
      bankAccounts: [{ id: 'checking', name: 'Checking Account', number: '•••• 0306', opening: 230000 }],
      statements: [statement('sable-clearing', '2026-11-26', 'Sable Editions', 'SE-24', 'Book cover payment', 87000)],
      transactions: [], reconciliations: [], journals: [], rules: [],
    };
  }

  function create(id) {
    const org = organizations.find(company => company.id === id);
    const fixture = id === 'harbour' ? harbour() : breakwater();
    return {
      org, accounts: commonAccounts().filter(account => account.type !== 'bank' || fixture.bankAccounts.some(bank => bank.id === account.id)),
      ...fixture,
      preferences: { homeWidgets: [], accounting: { basis: 'accrual', financialYearEnd: '12-31' } },
      favouriteReports: ['profit-loss', 'balance-sheet'], reportCopies: [],
    };
  }

  window.CashbookModel = Object.freeze({ organizations, create, today, cents, lineTotal, docTotal, paid, allocatedCredit, due, docStatus });
})();
