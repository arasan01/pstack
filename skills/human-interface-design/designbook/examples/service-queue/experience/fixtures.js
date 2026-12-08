(() => {
  'use strict';

  const HOUR = 3_600_000;
  const demoClock = new URLSearchParams(location.search).get('demo-clock') === '1';
  const started = demoClock ? Date.UTC(2026, 11, 7, 9) : Date.now();
  const hours = offset => new Date(started + offset * HOUR).toISOString();
  const event = (kind, author, offset, body, details) => ({ kind, author, date: hours(offset), body, ...details });
  const attachment = (name, type, content) => ({
    name, type, size: new Blob([content]).size, data: `data:${type};charset=utf-8,${encodeURIComponent(content)}`
  });
  const ticket = (id, subject, contact, offset, events, details) => ({
    id, subject, contact, inbox: 'support', owner: null, status: 'open', tags: [], events,
    unread: false, subscribed: false, kind: 'email', date: hours(offset), snooze: null,
    trashed: false, spam: false, fields: {}, ...details
  });

  const inboxes = [
    { id: 'support', name: 'Support', email: 'support@foldline.example' },
    { id: 'billing', name: 'Billing', email: 'billing@foldline.example' },
    { id: 'onboarding', name: 'Onboarding', email: 'onboarding@foldline.example' },
    { id: 'live-chat', name: 'Live chat', email: 'chat@foldline.example' },
    { id: 'work', name: 'Work emails', email: 'riley@foldline.example' }
  ];
  const open = Object.freeze({ id: 'open', category: 'open', label: 'Open' });
  const waiting = Object.freeze({ id: 'waiting', category: 'waiting', label: 'Waiting' });
  const resolved = Object.freeze({ id: 'resolved', category: 'resolved', label: 'Resolved' });
  const defaultStatuses = Object.freeze([open, waiting, resolved]);
  const supportStatuses = Object.freeze([
    open,
    waiting,
    Object.freeze({ id: 'waiting-approval', category: 'waiting', label: 'Waiting for Approval' }),
    Object.freeze({ id: 'waiting-fulfillment', category: 'waiting', label: 'Waiting for Fulfillment' }),
    Object.freeze({ id: 'waiting-customer', category: 'waiting', label: 'Waiting for Customer' }),
    resolved
  ]);
  const ticketStatuses = inboxId => inboxId === 'support' ? supportStatuses : defaultStatuses;
  const resolveTicketStatus = (inboxId, idOrCategory) => ticketStatuses(inboxId).find(status => status.id === idOrCategory);
  const ticketStatus = ticket => {
    const selected = ticket.statusId && resolveTicketStatus(ticket.inbox, ticket.statusId);
    return selected?.category === ticket.status ? selected : resolveTicketStatus(ticket.inbox, ticket.status);
  };

  const teammates = [
    { id: 'me', name: 'Riley Chen', email: 'riley@foldline.example', availability: 'available' },
    { id: 'sam', name: 'Sam Patel', email: 'sam@foldline.example', availability: 'available' },
    { id: 'mara', name: 'Mara Voss', email: 'mara@foldline.example', availability: 'away' },
    { id: 'jules', name: 'Jules Ng', email: 'jules@foldline.example', availability: 'available' }
  ];
  const accounts = [
    { id: 'orbit', name: 'Orbit Foods', domain: 'orbitfoods.example', tier: 'Enterprise', manager: 'mara', region: 'North America', billing: 'Annual', notes: 'Payroll closes Monday at noon. Confirm all warehouse rows before month-end handoff.' },
    { id: 'acme', name: 'Acme Supply', domain: 'acmesupply.example', tier: 'Growth', manager: 'sam', region: 'North America', billing: 'Monthly', notes: 'Wholesale reseller. Finance issues PDFs by reseller account, not by warehouse.' },
    { id: 'juniper', name: 'Juniper & Co.', domain: 'juniper.example', tier: 'Growth', manager: 'sam', region: 'Europe', billing: 'Monthly', notes: 'Recently changed finance contacts. Statements go to Alba.' },
    { id: 'cedar', name: 'Cedar Works', domain: 'cedarworks.example', tier: 'Standard', manager: 'me', region: 'North America', billing: 'Monthly', notes: 'Plant office hours are 07:00–15:00 Pacific.' },
    { id: 'lark', name: 'Lark Studio', domain: 'larkstudio.example', tier: 'Standard', manager: 'jules', region: 'Asia Pacific', billing: 'Annual', notes: 'New team; onboarding review is next week.' }
  ];
  const contacts = [
    { id: 'noor', name: 'Noor Haddad', email: 'noor@orbitfoods.example', account: 'orbit', kind: 'shared', notes: 'Payroll operations. Prefers replies by email for audit trail.' },
    { id: 'elena', name: 'Elena Park', email: 'elena@acmesupply.example', account: 'acme', kind: 'shared', notes: 'Reseller finance; routes tax questions to Acme’s controller.' },
    { id: 'alba', name: 'Alba Ruiz', email: 'alba@juniper.example', account: 'juniper', kind: 'shared', notes: 'Authorized billing and statements contact.' },
    { id: 'dara', name: 'Dara Mensah', email: 'dara@orbitfoods.example', account: 'orbit', kind: 'shared', notes: 'Warehouse systems; copied on payroll export incidents.' },
    { id: 'beck', name: 'Beck Mori', email: 'beck@cedarworks.example', account: 'cedar', kind: 'shared', notes: 'Account administrator.' },
    { id: 'maya', name: 'Maya Lin', email: 'maya@larkstudio.example', account: 'lark', kind: 'shared', notes: 'Owner and launch contact.' },
    { id: 'telemetry', name: 'Status digests', email: 'digest@telemetry.example', account: null, kind: 'auto', notes: 'Automated digest sender.' },
    { id: 'outreach', name: 'Vendor outreach', email: 'hello@outreach.example', account: null, kind: 'private', notes: '' }
  ];
  const tickets = [
    ticket('SU-4173', 'Invoice export missing totals', 'noor', -0.85, [
      event('incoming', 'noor', -1.15, 'Hi Support,\n\nThe invoice export for our November payroll leaves the totals blank for warehouses 02 and 05. I attached two rows from the CSV. Could you check before our Monday close?\n\nThanks,\nNoor', {
        to: ['support@foldline.example'],
        attachments: [attachment('november-sample.csv', 'text/csv', 'warehouse,period,total\n02,November,\n05,November,\n')]
      }),
      event('comment', 'mara', -0.85, 'Payroll CSV for Orbit, not the Acme reseller PDF. Reproduced with the warehouse filter. An available Support teammate can own this; ask Noor for the export timezone if the rerun still omits totals.')
    ], { unread: true, tags: ['Urgent', 'Export'], fields: { priority: 'High', reference: 'ORB-NOV-CSV' } }),
    ticket('SU-4162', 'Invoice export missing totals', 'elena', -2.4, [
      event('incoming', 'elena', -27, 'Hi,\n\nOur reseller invoice export is missing the tax total in the PDF. Can you check before our controller files it?\n\nElena', { to: ['support@foldline.example'] }),
      event('outgoing', 'sam', -3, 'Hi Elena,\n\nCould you send the invoice ID shown at the top of the PDF? The reseller summary and the invoice detail are generated separately.\n\nSam', { to: ['elena@acmesupply.example'] }),
      event('comment', 'sam', -2.4, 'Reseller PDF, not a payroll CSV. Waiting on Elena’s invoice ID. Keep with Billing liaison Sam until the customer replies.')
    ], { owner: 'sam', status: 'waiting', tags: ['Export'], fields: { priority: 'Normal', reference: 'ACME-RESELLER' } }),
    ticket('BI-2383', 'November statement has the old address', 'alba', -3.1, [
      event('incoming', 'alba', -3.1, 'The address on our November statement is still the old suite, but the invoice export has the new one. Can you reissue just the statement?\n\nAlba', { to: ['billing@foldline.example'] })
    ], { inbox: 'billing', unread: true, tags: ['Billing'] }),
    ticket('CH-1201', 'Scanner is stuck syncing', 'dara', -3.7, [
      event('incoming', 'dara', -3.7, 'The returns scanner is still stuck on “Syncing” after restart. Scans are queued on the device. Can I use the backup scanner meanwhile?')
    ], { kind: 'chat', inbox: 'live-chat', status: 'open', unread: true, tags: ['Urgent'] }),
    ticket('SU-4159', 'Invite links expire before sign-in', 'beck', -6.5, [
      event('incoming', 'beck', -7, 'Three shift leads say their invite links expired. I sent the links late Friday; is there a way to reissue just those three?', { to: ['support@foldline.example'] }),
      event('comment', 'jules', -6.5, '@Riley, the three existing invites are still pending. Don’t invite the whole group again.', { mentions: ['me'] })
    ], { owner: 'me', subscribed: true, tags: ['Accounts'] }),
    ticket('ON-1981', 'First warehouse launch checklist', 'maya', -10, [
      event('incoming', 'maya', -10, 'We start receiving on Tuesday. Is there a checklist for opening the first warehouse without granting every operator admin access?', { to: ['onboarding@foldline.example'] })
    ], { inbox: 'onboarding', owner: 'jules', tags: ['Onboarding'], unread: true }),
    ticket('SU-4144', 'Can auditors have read-only access?', 'beck', -17, [
      event('incoming', 'beck', -18, 'Our auditors need inventory views for one week. Can we give them viewing rights without access to supplier details?', { to: ['support@foldline.example'] }),
      event('outgoing', 'mara', -17, 'Yes. Assign the Inventory viewer role to each auditor and revoke the assignments after the audit.', { to: ['beck@cedarworks.example'] })
    ], { owner: 'mara', status: 'waiting', snooze: hours(35), subscribed: true, tags: ['Accounts'] }),
    ticket('WK-0531', 'Holiday support coverage', null, -20, [
      event('comment', 'jules', -20, '@Riley, can you cover the 08:00 queue Monday? Billing is covered by Sam.', { mentions: ['me'] })
    ], { inbox: 'work', owner: 'me', kind: 'discussion', subscribed: true, unread: true }),
    ticket('WK-0532', 'Review weekend handoff', null, -22, [
      event('comment', 'mara', -22, 'Check the overnight reports and notify the owner of each affected ticket.')
    ], { inbox: 'work', owner: 'me', kind: 'task' }),
    ticket('BI-2371', 'Separate purchase orders on one statement', 'elena', -25, [
      event('incoming', 'elena', -25, 'Our two departments have different purchase orders. Can the December statement list each order separately while keeping a single payment?', { to: ['billing@foldline.example'] })
    ], { inbox: 'billing', owner: 'sam', tags: ['Billing'] }),
    ticket('SU-4137', 'Inventory restore after a transfer correction', 'maya', -32, [
      event('incoming', 'maya', -32, 'I corrected the destination on transfer TR-0175 after it was received. The stock still shows in the original warehouse. Is there a way to reverse the transfer without duplicating it?', { to: ['support@foldline.example'] })
    ], { tags: ['Inventory'], unread: true }),
    ticket('SU-4129', 'Email summaries for two warehouses', 'dara', -41, [
      event('incoming', 'dara', -41, 'We have two different supervisors. Can each get only the inventory summary for their own warehouse?', { to: ['support@foldline.example'] })
    ], { owner: 'jules', tags: ['Accounts'] }),
    ticket('SU-4098', 'Warehouse filter hides closed locations', 'dara', -47, [
      event('incoming', 'dara', -48, 'Can I include closed warehouses in the summary for last quarter? The picker only shows active locations.', { to: ['support@foldline.example'] }),
      event('outgoing', 'me', -47, 'Turn on Include inactive warehouses above the picker before selecting the quarter.', { to: ['dara@orbitfoods.example'] })
    ], { owner: 'me', status: 'resolved', tags: ['Export'] }),
    ticket('WK-0529', 'Friday service digest', 'telemetry', -51, [
      event('incoming', 'telemetry', -51, 'Scheduled summary complete. No incident report was created.', { to: ['riley@foldline.example'] })
    ], { inbox: 'work', trashed: true }),
    ticket('SU-4110', 'Supplier directory offer', 'outreach', -64, [
      event('incoming', 'outreach', -64, 'Would your company like to be listed in our annual supplier catalog?', { to: ['support@foldline.example'] })
    ], { spam: true })
  ];
  const articles = [
    { id: 'invoice-csv', title: 'Export invoices as CSV', category: 'Billing and exports', access: 'public', status: 'published', body: 'Open Billing → Invoices and select Export. Choose CSV and a date range. To export by warehouse, select all locations you need. Check the timezone next to the date range before exporting; the selected day starts at midnight in that timezone.' },
    { id: 'statement-address', title: 'Update a billing address', category: 'Billing and exports', access: 'public', status: 'published', body: 'In Billing → Settings, choose Edit billing details. Save the new address. Future invoices use the new address; contact Support for a corrected copy of a prior statement.' },
    { id: 'export-runbook', title: 'Investigate missing export totals', category: 'Support playbooks', access: 'internal', status: 'published', body: 'Check the export type, timezone and warehouse scope. Reproduce using an empty filter and then add only the affected warehouses. Record both runs before assigning an incident. Never ask for a complete payroll export.' },
    { id: 'reseller-guide', title: 'Reseller PDF checks', category: 'Support playbooks', access: 'internal', status: 'draft', body: '', draft: { title: 'Reseller PDF checks', category: 'Support playbooks', access: 'internal', body: 'Confirm the customer’s invoice ID before inspecting the reseller summary.' } },
    { id: 'invite-members', title: 'Resend a pending team invitation', category: 'Accounts', access: 'public', status: 'published', body: 'Open Settings → Members. Find the person under Pending, then choose Resend invite. Do not create a new member while the original invitation is pending.' }
  ];
  const templates = [
    { id: 'export-details', name: 'Request export details', subject: 'Re: Invoice export missing totals', body: 'Hi,\n\nThanks for sending an example. Could you confirm the timezone shown in the export window and whether a warehouse filter was selected? Please leave any employee details out of the sample.\n\nThanks,\nRiley' },
    { id: 'investigating', name: 'Acknowledge and investigate', subject: '', body: 'Hi,\n\nThanks for the details. I’m checking this and will follow up with the next step.\n\nRiley' },
    { id: 'statement-copy', name: 'Corrected statement', subject: 'Your corrected statement', body: 'Hi,\n\nI’ve attached the corrected statement. Please let me know if the billing details still look wrong.\n\nRiley' }
  ];

  const S = {
    tickets, contacts, accounts, articles, templates, teammates,
    view: 'open', selected: 'SU-4173', pane: 'list', product: 'inbox', panel: null,
    search: { active: false, query: '', scope: 'all', filters: {}, sort: 'newest' },
    replies: {}, notes: {}, settings: { availability: 'available' }
  };
  if (demoClock) S.demoTime = started;

  window.SQ = {
    S, inboxes, ticketStatuses, resolveTicketStatus, ticketStatus, demoClock,
    now: demoClock ? () => S.demoTime : () => Date.now()
  };
})();
