(() => {
  'use strict';
  const eventNames = ['Product Viewed', 'Add to Cart', 'Checkout Started', 'Checkout Error', 'Purchase Completed', 'Session Start', 'Help Opened', 'Experiment Started', 'Element Clicked'];
  const properties = ['Platform', 'UTM Medium', 'Country', 'Variant', 'Order Value', 'Error Code', 'Browser', 'Page URL', 'Element', 'Experiment'];
  const users = [];
  const events = [];
  const firstNames = ['Avery', 'Drew', 'Emery', 'Harper', 'Inez', 'Jules', 'Kai', 'Lane', 'Marin', 'Noor', 'Quinn', 'Reese', 'Sage', 'Toni', 'Wren', 'Zora'];
  const lastNames = ['Aoki', 'Bell', 'Choi', 'Diaz', 'Evans', 'Fern', 'Gray', 'Haddad', 'Ishikawa', 'Jones', 'Kim', 'Lam', 'Morgan', 'Nikola', 'Ortiz', 'Park'];

  function addEvent(user, sessionId, name, day, time, properties) {
    const event = {
      id: `evt-${events.length + 1}`, userId: user.id, sessionId, name, day, time,
      properties: { Platform: user.platform, 'UTM Medium': user.channel, Country: user.country, Browser: user.browser, ...properties },
    };
    events.push(event);
    return event;
  }

  function visit(user, day, attempt, outcomes) {
    const sessionId = `${user.id}-s${attempt}`;
    const time = 540 + (user.sequence * 17 % 540);
    const emit = (name, delta, props) => addEvent(user, sessionId, name, day, time + delta, props);
    emit('Session Start', 0, { 'Page URL': '/products/canvas-bag' });
    emit('Product Viewed', 1, { 'Page URL': '/products/canvas-bag' });
    if (outcomes.exposed) emit('Experiment Started', 2, { Experiment: 'Checkout CTA test', Variant: user.variant });
    if (!outcomes.added) return;
    emit('Element Clicked', 3, { 'Page URL': '/products/canvas-bag', Element: 'Add to Cart' });
    emit('Add to Cart', 3, { 'Page URL': '/cart' });
    emit('Checkout Started', 5, { 'Page URL': '/checkout' });
    emit('Element Clicked', 6, { 'Page URL': '/checkout', Element: 'Continue to payment' });
    if (outcomes.error) {
      emit('Checkout Error', 6, { 'Page URL': '/checkout', 'Error Code': 'PAYMENT_STATE_EXPIRED' });
      emit('Element Clicked', 8, { 'Page URL': '/checkout', Element: 'Need help?' });
      emit('Help Opened', 8, { 'Page URL': '/checkout' });
    }
    if (outcomes.bought) {
      emit('Purchase Completed', 9, { 'Page URL': '/thank-you', 'Order Value': 28 + (user.sequence % 7) * 12.5 + (outcomes.repeat ? 5 : 0), ...(outcomes.exposed ? { Variant: user.variant } : {}) });
    }
  }

  function cohort(projectId, channel, started, added, bought, startDay, endDay) {
    for (let index = 0; index < started; index++) {
      const sequence = users.length;
      const platform = ['iOS Native', 'Web', 'Android Native', 'Web'][sequence % 4];
      const browser = platform === 'iOS Native' ? 'Safari' : platform === 'Android Native' ? 'Chrome Mobile' : ['Firefox', 'Chrome', 'Safari'][sequence % 3];
      const first = firstNames[sequence % firstNames.length];
      const last = lastNames[Math.floor(sequence / firstNames.length) % lastNames.length];
      const user = {
        id: `usr-${String(sequence + 1).padStart(4, '0')}`,
        name: `${first} ${last}`,
        email: `${first.toLowerCase()}.${last.toLowerCase()}${sequence + 1}@example.test`,
        sequence, projectId, platform, browser, channel,
        country: ['US', 'JP', 'DE', 'GB', 'US'][sequence % 5],
        plan: sequence % 7 === 0 ? 'Plus' : 'Standard', variant: index % 3 ? 'Sticky CTA' : 'Control',
      };
      users.push(user);
      const day = startDay + index * 11 % (endDay - startDay + 1);
      visit(user, day, 1, { added: index < added, bought: index < bought,
        error: index >= bought && index < added && browser === 'Safari', exposed: projectId === 'store' && day < 18 });
      if (index < bought && day >= startDay + 7 && index % 4 === 0) visit(user, day - 7, 2, { added: true, bought: true, repeat: true });
      // This buyer also has a different, failed session; a replay drill must respect its session ID.
      if (projectId === 'store' && channel === 'Organic' && index === 12 && day >= startDay + 3 && browser === 'Safari') visit(user, day - 3, 3, { added: true, error: true });
    }
  }

  cohort('store', 'Organic', 120, 80, 60, 0, 29);
  cohort('store', 'Email', 4, 4, 2, 0, 29);
  cohort('store', 'Paid Search', 72, 42, 21, 0, 29);
  cohort('store', 'Direct', 48, 30, 12, 0, 29);
  cohort('store', 'Organic', 120, 71, 42, 30, 94);
  cohort('store', 'Email', 16, 8, 5, 30, 94);
  cohort('store', 'Paid Search', 85, 42, 17, 30, 94);
  cohort('store', 'Direct', 55, 24, 12, 30, 94);
  cohort('sandbox', 'Direct', 27, 20, 13, 0, 70);

  const defaultQuery = { days: 30, window: 7, aggregation: 'unique', filters: [], breakdown: '', chart: 'Line', compare: false, interval: 'day' };
  const reports = {
    'funnel-checkout': { id: 'funnel-checkout', title: 'First purchase', type: 'funnels', query: { ...defaultQuery,
      events: ['Product Viewed', 'Add to Cart', 'Purchase Completed'], breakdown: 'UTM Medium', chart: 'Funnel Steps' } },
    'daily-activity': { id: 'daily-activity', title: 'Daily checkout activity', type: 'insights', query: { ...defaultQuery,
      events: ['Checkout Started', 'Purchase Completed'], aggregation: 'total' } },
    'repeat-buyers': { id: 'repeat-buyers', title: 'Purchase again', type: 'retention', query: { ...defaultQuery,
      events: ['Purchase Completed', 'Purchase Completed'], chart: 'Retention Curve', interval: 'week' } },
    'checkout-path': { id: 'checkout-path', title: 'Paths after checkout', type: 'flows', query: { ...defaultQuery,
      events: ['Checkout Started'], chart: 'Sankey', direction: 'after', pathSteps: 3 } },
  };

  function board(id, title, description, items, settings = {}) {
    return { id, title, description, items, parentId: null, pinned: false, favorite: false, filter: null, access: {}, ...settings };
  }
  const shopBoards = {
    'checkout-health': board('checkout-health', 'Checkout health', 'Understand first purchases, checkout errors, and repeat visits.', [
      { kind: 'report', id: 'funnel-checkout', span: 2 }, { kind: 'report', id: 'daily-activity', span: 1 },
      { kind: 'report', id: 'checkout-path', span: 1 },
      { kind: 'text', id: 'review-note', span: 2, title: 'Weekly review', body: 'Compare conversion rates with entrant counts before drawing a conclusion.' },
      { kind: 'board', id: 'mobile-follow-up', span: 1 },
    ], { pinned: true }),
    'acquisition': board('acquisition', 'Acquisition', 'Compare entry channels and first purchase.', [{ kind: 'report', id: 'funnel-checkout', span: 1 }], { pinned: true }),
    'store-kpis': board('store-kpis', 'Store KPIs', 'Selected store activity and retention reports.', [
      { kind: 'report', id: 'daily-activity', span: 1 }, { kind: 'report', id: 'repeat-buyers', span: 1 },
    ], { favorite: true }),
    'mobile-follow-up': board('mobile-follow-up', 'Mobile follow-up', 'Investigate mobile payment failures.', [{ kind: 'report', id: 'checkout-path', span: 1 }], { parentId: 'checkout-health' }),
  };
  const cohorts = {
    'recent-buyers': { id: 'recent-buyers', title: 'Recent buyers', description: 'Purchased in the previous 30 days.', rules: [{ type: 'event', event: 'Purchase Completed', operator: 'at least', count: 1, days: 30 }] },
    'mobile-shoppers': { id: 'mobile-shoppers', title: 'iOS shoppers', description: 'Profiles on iOS Native.', rules: [{ type: 'property', property: 'Platform', operator: 'is', value: 'iOS Native' }] },
  };
  const descriptions = {
    'Product Viewed': 'A visitor opens a product detail page.',
    'Add to Cart': 'The displayed product is added to the cart.',
    'Checkout Started': 'The shopper enters checkout with a nonempty cart.',
    'Purchase Completed': 'The transaction completed with a confirmed payment.',
    'Session Start': 'A new web or app session started.',
    'Help Opened': 'The shopper opened checkout help.',
    'Experiment Started': 'The shopper was exposed to a checkout variant.',
    'Element Clicked': 'A tracked storefront control was clicked.',
  };
  const lexicon = {
    events: Object.fromEntries(eventNames.map(name => [name, { name, label: name, description: descriptions[name] ?? '', status: name === 'Checkout Error' ? 'Unverified' : 'Verified', hidden: false, tags: ['Checkout'] }])),
    properties: Object.fromEntries(properties.map(name => [name, { name, label: name, description: '', type: name === 'Order Value' ? 'Number' : 'String', status: 'Verified', hidden: false }])),
    plans: { 'checkout-instrumentation': { id: 'checkout-instrumentation', title: 'Checkout instrumentation', events: ['Checkout Started', 'Checkout Error', 'Purchase Completed'] } },
    rules: { approval: false, botTraffic: true, requireDescription: false },
  };
  const teammates = [
    { id: 'owner', name: 'Jamie Chen', email: 'jamie@example.test', role: 'Admin' },
    { id: 'editor', name: 'Morgan Lee', email: 'morgan@example.test', role: 'Analyst' },
    { id: 'viewer', name: 'Casey Reed', email: 'casey@example.test', role: 'Consumer' },
  ];
  const settings = { timezone: 'UTC', name: 'Northstar Store', region: 'US', role: 'Admin', teammates };
  const projects = {
    store: {
      id: 'store', title: 'Northstar Store', boards: shopBoards, reports, cohorts, lexicon, playlists: {}, heatmaps: {}, trees: {},
      experiments: { 'checkout-experiment': { id: 'checkout-experiment', title: 'Checkout CTA test', flagId: 'checkout-cta',
        exposure: 'Experiment Started', control: 'Control', metric: 'Purchase Completed', days: 18, target: 100,
        hypothesis: 'Keeping Continue to payment visible will improve first purchases without increasing checkout errors.', status: 'In progress', decision: null } },
      flags: { 'checkout-cta': { id: 'checkout-cta', title: 'Sticky checkout CTA', key: 'checkout-cta', type: 'Experiment',
        assignment: 'distinct_id', enabled: true, rollout: 45, cohortId: '', variants: [{ name: 'Control', split: 50 }, { name: 'Sticky CTA', split: 50 }], history: [] } },
      settings,
    },
    sandbox: {
      id: 'sandbox', title: 'Northstar Sandbox', boards: {}, reports: {}, cohorts: {},
      lexicon: { events: {}, properties: {}, plans: {}, rules: { approval: false, botTraffic: false, requireDescription: false } },
      playlists: {}, heatmaps: {}, trees: {}, experiments: {}, flags: {}, settings: { ...structuredClone(settings), name: 'Northstar Sandbox' },
    },
  };
  window.CohortLens = { fixture: { users, events, metadata: { eventNames, properties }, projects } };
})();
