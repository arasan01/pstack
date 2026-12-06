(() => {
  const sections = [
    ['Products', [['archives', 'Archives', '▣']]],
    ['Insights', [['overview', 'Overview', '◇']]],
    ['Reports', [['hangs', 'Hangs', '◴'], ['launches', 'Launches', '↗']]],
    ['Metrics', [['launch-time', 'Launch Time', '◷'], ['storage', 'Storage', '▤']]]
  ];
  const labels = Object.fromEntries(sections.flatMap(([, entries]) => entries.map(([id, title]) => [id, title])));
  const releases = [
    { version: '1.2', build: '96', date: 'Oct 14', phone: { launch: .82, storage: 74, size: 31 }, pad: { launch: .65, storage: 68, size: 30 } },
    { version: '1.3', build: '110', date: 'Nov 5', phone: { launch: .78, storage: 81, size: 32 }, pad: { launch: .62, storage: 75, size: 31 } },
    { version: '1.4', build: '127', date: 'Nov 22', phone: { launch: 1.27, storage: 96, size: 33 }, pad: { launch: .79, storage: 86, size: 32 } }
  ];
  const signatures = [
    { id: 'decode', report: 'launches', title: 'SavedWalkStore.loadSnapshot()', category: 'Snapshot decode on first launch', file: 'store', symbol: 'loadSnapshot', token: 'JSONDecoder().decode([Walk].self, from: data)', counts: [8, 6, 24], instrument: 'App Launch' },
    { id: 'refresh', report: 'hangs', title: 'SavedWalkStore.writeSnapshot(_:)', category: 'Snapshot write after refresh', file: 'store', symbol: 'writeSnapshot', token: 'data.write(to: snapshotURL, options: .atomic)', counts: [2, 3, 9], instrument: 'Time Profiler' },
    { id: 'load', report: 'launches', title: 'SavedWalksView.loadSavedWalks()', category: 'Initial Saved Walks request', file: 'saved-walks', symbol: 'loadSavedWalks', token: 'walks = try await store.loadSnapshot()', counts: [3, 3, 6], instrument: 'App Launch' }
  ];
  const methods = [
    { id: 'store', name: 'TestFlight & App Store', note: 'Upload a build and symbols to App Store Connect.' },
    { id: 'internal', name: 'TestFlight Internal Only', note: 'Limit distribution to your development team.' },
    { id: 'release-testing', name: 'Release Testing', note: 'Export for registered test devices.' }
  ];
  const today = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const latest = releases.at(-1);

  function meetsMinimum(actual, required) {
    if (!/^\d+(?:\.\d+){0,2}$/.test(actual) || !required) return false;
    const a = actual.split('.').map(Number);
    const b = required.split('.').map(Number);
    for (let index = 0; index < 3; index++) {
      const difference = (a[index] ?? 0) - (b[index] ?? 0);
      if (difference) return difference > 0;
    }
    return true;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function action(text, fn, { key = text, primary = false, active, title, icon } = {}) {
    const node = el('button', `xd-button${primary ? ' xd-primary' : ''}`, text);
    node.type = 'button';
    node.dataset.key = key;
    if (active !== undefined) node.setAttribute('aria-pressed', String(active));
    if (title) node.title = title;
    if (icon) {
      const mark = el('span', 'xd-icon', icon);
      mark.setAttribute('aria-hidden', 'true');
      node.prepend(mark);
    }
    node.addEventListener('click', fn);
    return node;
  }

  function field(label, values, selected, change) {
    const node = el('label', 'xd-field');
    const select = el('select');
    select.dataset.key = label;
    for (const [value, name] of values) {
      const option = el('option', '', name);
      option.value = value;
      option.selected = value === selected;
      select.append(option);
    }
    select.addEventListener('change', () => change(select.value));
    node.append(el('span', '', label), select);
    return node;
  }

  function properties(rows) {
    const list = el('dl', 'xd-properties');
    for (const [title, value] of rows) list.append(el('dt', '', title), el('dd', '', value));
    return list;
  }

  function download(name, type, text) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = el('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function mount(host, { project, openDocument, getLatestRun, readDocument, openReport, showDeviceHub, targetState }) {
    const app = project.targets.app.name;
    const configFile = project.targets.app.config;
    const archives = [
      { id: 2, version: '1.4', build: '127', minimum: '18.0', required: '18.0', bundle: project.targets.app.bundle, date: 'Nov 22, 10:42:00 AM' },
      { id: 1, version: '1.3', build: '110', minimum: '18.0', required: '18.0', bundle: project.targets.app.bundle, date: 'Nov 5, 9:16:00 AM' }
    ];
    const organizer = el('dialog', 'xd-window');
    const profiler = el('dialog', 'xd-window xd-profiler');
    organizer.setAttribute('aria-label', 'Organizer');
    profiler.setAttribute('aria-label', 'Instruments handoff');
    host.append(organizer, profiler);
    let page = 'overview';
    let archiveId = archives[0].id;
    let sheet = null;
    let method = methods[0];
    let release = latest;
    let device = 'phone';
    let signature = signatures[0];
    let profile;
    let message = '';

    function releaseSettings() {
      const file = targetState?.mapping?.app?.Release ?? configFile;
      const values = Object.create(null);
      if (project.files[file]) {
        const text = readDocument?.(file) ?? project.files[file].text;
        for (const line of text.split('\n')) {
          const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*(?:\/\/.*)?$/.exec(line);
          if (match) values[match[1]] = match[2];
        }
      }
      return { ...values, ...targetState?.overrides?.app?.Release };
    }

    function navigate(next) {
      page = next;
      sheet = null;
      message = '';
      if (signature.report !== page) signature = signatures.find(item => item.report === page) ?? signatures[0];
      drawOrganizer();
      organizer.querySelector('.xd-title')?.focus({ preventScroll: true });
    }

    function goSource(item) {
      if (profiler.open) profiler.close();
      if (organizer.open) organizer.close();
      openDocument(item.file, { token: item.token, symbol: item.symbol });
    }

    function openOrganizer() {
      drawOrganizer();
      if (!organizer.open) {
        organizer.showModal();
        organizer.querySelector('.xd-title')?.focus({ preventScroll: true });
      }
    }

    function archive() {
      const run = getLatestRun?.();
      const settings = releaseSettings();
      const checklist = readDocument?.('offline-doc') ?? project.files['offline-doc'].text;
      const required = /offline guide requires iOS (\d+(?:\.\d+){0,2})/i.exec(checklist)?.[1] ?? '';
      const item = {
        id: archives[0].id + 1,
        version: settings.MARKETING_VERSION ?? '',
        build: settings.CURRENT_PROJECT_VERSION ?? '',
        bundle: settings.PRODUCT_BUNDLE_IDENTIFIER ?? '',
        minimum: settings.IPHONEOS_DEPLOYMENT_TARGET ?? '',
        required,
        configSource: targetState?.overrides?.app?.Release?.IPHONEOS_DEPLOYMENT_TARGET !== undefined
          ? 'project' : targetState?.mapping?.app?.Release || configFile,
        local: true,
        date: today.format(new Date()),
        run
      };
      archives.unshift(item);
      archiveId = item.id;
      page = 'archives';
      sheet = null;
      message = 'Archive record added · No .xcarchive was built.';
      openOrganizer();
      return item.id;
    }

    function windowTitle(title, close) {
      const bar = el('header', 'xd-window-bar');
      bar.append(action('Close', close, { icon: '×' }));
      const heading = el('h1', 'xd-title', title);
      heading.tabIndex = -1;
      bar.append(heading, el('span', 'xd-project-name', app));
      return bar;
    }

    function restoreFocus(dialog, content, preferred) {
      const key = dialog.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      const previous = dialog.querySelector('.xd-area');
      const area = content.querySelector('.xd-area');
      const scrollTop = previous && area && previous.getAttribute('aria-label') === area.getAttribute('aria-label') ? previous.scrollTop : 0;
      dialog.replaceChildren(content);
      if (area && scrollTop) area.scrollTop = scrollTop;
      const next = [...dialog.querySelectorAll('[data-key]')].find(item => item.dataset.key === (preferred ?? key));
      if (dialog.open && next) next.focus({ preventScroll: true });
    }

    function runContext(run) {
      if (!run) return el('p', 'xd-muted', 'No local activity report is available.');
      const wrap = el('div', 'xd-run-context');
      wrap.append(el('h3', '', 'Workspace Activity'), properties([
        ['Action', run.name ?? run.kind], ['Scheme', `${run.scheme} · ${run.configuration}`],
        ['Destination', run.destination], ['Outcome', run.status === 'passed' ? 'Succeeded' : run.status]
      ]));
      if (openReport) wrap.append(action('Open Activity Report', () => {
        if (organizer.open) organizer.close();
        if (profiler.open) profiler.close();
        openReport(run.id, run.name);
      }));
      return wrap;
    }

    function archiveView(area) {
      const selected = archives.find(item => item.id === archiveId);
      const table = el('table', 'xd-table');
      table.setAttribute('aria-label', 'Archive records');
      const headings = el('tr');
      for (const title of ['Name', 'Version (Build)', 'Creation Date']) headings.append(el('th', '', title));
      const header = el('thead');
      header.append(headings);
      const body = el('tbody');
      for (const item of archives) {
        const row = el('tr');
        const active = item === selected;
        if (active) row.className = 'xd-selected';
        const name = el('td');
        const pick = action(app, () => { archiveId = item.id; sheet = null; message = ''; drawOrganizer(); }, {
          icon: '▣', active, key: `archive-${item.id}`
        });
        const deployment = item.minimum ? `iOS ${item.minimum}` : 'No deployment target';
        pick.setAttribute('aria-label', `${app} ${item.version || 'unnamed version'} (${item.build || 'no build'}), ${deployment}, ${item.date}`);
        name.append(pick);
        const version = el('td', '', `${item.version || '—'} (${item.build || '—'})`);
        version.append(el('small', 'xd-archive-deployment', deployment));
        row.append(name, version, el('td', '', item.date));
        body.append(row);
      }
      table.append(header, body);
      const grid = el('div', 'xd-archive-grid');
      const listing = el('div', 'xd-list-pane');
      listing.append(table, action('Archive Current Configuration', archive));
      const details = el('aside', 'xd-detail');
      details.append(el('h2', '', `${app} ${selected.version || '—'}`), properties([
        ['Build', selected.build || '—'], ['Identifier', selected.bundle || '—'],
        ['Deployment', selected.minimum ? `iOS ${selected.minimum}` : '—'],
        ['Configuration', 'Release'], ['Platform', 'iOS · arm64'], ['Archive', selected.local ? 'Local candidate' : 'Recorded fixture'],
        ['Signing', 'Not available in this preview']
      ]));
      details.append(action('Distribute App', () => { sheet = 'methods'; method = methods[0]; drawOrganizer('sheet-title'); }, { primary: true }));
      details.append(action('Validate App', () => { sheet = 'validate'; drawOrganizer('sheet-title'); }));
      if (selected.run) details.append(runContext(selected.run));
      grid.append(listing, details);
      area.append(grid);
    }

    function preflight(candidate) {
      return [
        ['Bundle identifier', /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(candidate.bundle), candidate.bundle || 'Missing'],
        ['Marketing version', /^\d+(?:\.\d+){1,2}$/.test(candidate.version), candidate.version || 'Missing'],
        ['Build number', /^\d+(?:\.\d+){0,2}$/.test(candidate.build), candidate.build || 'Missing'],
        ['Offline release minimum', meetsMinimum(candidate.minimum, candidate.required),
          candidate.required ? `Release: ${candidate.minimum || 'not set'} · Checklist: iOS ${candidate.required} or newer` : 'No minimum specified in the release checklist']
      ];
    }

    function sheetView() {
      const candidate = archives.find(item => item.id === archiveId);
      const checks = preflight(candidate);
      const ready = checks.every(([, ok]) => ok);
      const node = el('section', 'xd-sheet');
      const title = el('h2', '', { validate: 'Validate App', methods: 'Select a method for distribution', review: 'Review Distribution Plan' }[sheet]);
      title.dataset.key = 'sheet-title';
      title.tabIndex = -1;
      node.append(title, el('p', 'xd-muted', `${app} ${candidate.version || '—'} (${candidate.build || '—'}) · Local archive record`));
      const controls = el('footer', 'xd-sheet-actions');
      if (sheet === 'validate') {
        node.append(el('p', '', ready ? 'Local preflight passed.' : 'Resolve the highlighted release checks, then create a new archive record.'));
        for (const [name, ok, value] of checks) {
          node.append(el('p', `xd-check${ok ? '' : ' xd-check-failed'}`, `${ok ? '✓' : '×'} ${name}: ${value}`));
        }
        node.append(el('p', 'xd-notice', 'Code signing, provisioning, and App Store Connect validation were not performed.'));
        if (!checks.at(-1)[1]) {
          const file = candidate.configSource ?? configFile;
          controls.append(action('Open Release Configuration', () => goSource({ file, token: file === 'project' ? undefined : 'IPHONEOS_DEPLOYMENT_TARGET' })));
          controls.append(action('Open Release Checklist', () => goSource({ file: 'offline-doc', token: 'Release checklist' })));
        } else if (!ready) {
          controls.append(action('Open Release Configuration', () => goSource({ file: configFile, token: 'MARKETING_VERSION' })));
        }
      } else if (sheet === 'methods') {
        const choices = el('fieldset', 'xd-methods');
        choices.append(el('legend', 'xd-muted', 'Distribution method'));
        for (const option of methods) {
          const label = el('label');
          const radio = el('input');
          radio.type = 'radio'; radio.name = 'delivery-method'; radio.value = option.id; radio.checked = method === option;
          radio.addEventListener('change', () => { method = option; });
          const description = el('span');
          description.append(el('strong', '', option.name), el('small', '', option.note));
          label.append(radio, description);
          choices.append(label);
        }
        node.append(choices, el('p', 'xd-muted', 'Continue to review a plan. Nothing is signed or uploaded.'));
        controls.append(action('Next', () => { sheet = 'review'; drawOrganizer('sheet-title'); }, { primary: true }));
      } else {
        const registered = method.id === 'release-testing';
        node.append(properties([
          ['Method', method.name], ['Bundle identifier', candidate.bundle || '—'],
          ['Destination', registered ? 'Registered devices' : 'App Store Connect'],
          ['Signing', 'Unavailable'], ['Transfer', 'Not started']
        ]));
        node.append(el('p', 'xd-notice', registered
          ? 'No physical device or provisioning profile is connected. For a native install, pair and register an iPhone or iPad in Xcode Device Hub. Here you can inspect the local devices or save the plan.'
          : 'Open the native project in Xcode with an authorized developer account to sign and upload. The browser can only save the plan.'));
        if (!ready) node.append(el('p', 'xd-muted', 'This plan includes unresolved local checks. Use Validate App to inspect them.'));
        controls.append(action('Back', () => { sheet = 'methods'; drawOrganizer('sheet-title'); }));
        if (registered && showDeviceHub) controls.append(action('Device Hub Preview', () => { organizer.close(); showDeviceHub(); }));
        controls.append(action('Save Distribution Plan', () => {
          download('Harbor-distribution-plan.json', 'application/json', JSON.stringify({
            type: 'local-distribution-plan', app, archive: candidate, method: method.name,
            localPreflightPassed: ready, signed: false, uploaded: false, installable: false
          }, null, 2));
        }, { primary: true }));
      }
      controls.prepend(action(sheet === 'validate' ? 'Done' : 'Cancel', () => {
        const previous = sheet;
        sheet = null;
        drawOrganizer(previous === 'validate' ? 'Validate App' : 'Distribute App');
      }));
      node.append(controls);
      return node;
    }

    function releasePicker() {
      return field('Version', releases.map(item => [item.version, `${item.version} (${item.build})`]), release.version, value => {
        release = releases.find(item => item.version === value);
        drawOrganizer();
      });
    }

    function chart(key, title, unit) {
      const figure = el('figure', `xd-chart xd-${key}`);
      figure.append(el('figcaption', '', title));
      const row = el('div', 'xd-chart-row');
      const maximum = Math.max(...releases.map(item => item[device][key]));
      const bars = el('div', 'xd-bars');
      for (const item of releases) {
        const value = item[device][key];
        const bar = action(item.version, () => { release = item; drawOrganizer(); }, { active: release === item, key: `${key}-${item.version}` });
        bar.setAttribute('aria-label', `${item.version}: ${value} ${unit}`);
        const height = el('span', 'xd-measure');
        height.style.height = `${value / maximum * 82}%`;
        const number = el('span', 'xd-chart-number', String(value));
        bar.prepend(number, height);
        bars.append(bar);
      }
      const value = release[device][key];
      const difference = Number((latest[device][key] - value).toFixed(2));
      const info = el('aside', 'xd-compare');
      info.append(el('strong', '', `${value} ${unit}`), el('p', 'xd-muted', `${release.version} · ${release.date}`));
      if (release !== latest) info.append(el('p', '', `Latest ${latest.version}: ${latest[device][key]} ${unit} (${difference > 0 ? '+' : ''}${difference} ${unit})`));
      else info.append(el('p', '', 'Latest recorded release'));
      row.append(bars, info);
      figure.append(row);
      return figure;
    }

    function metricsView(area, metric) {
      const filters = el('div', 'xd-filters');
      filters.append(field('Device', [['phone', 'iPhone (All)'], ['pad', 'iPad (All)']], device, value => { device = value; drawOrganizer(); }), releasePicker());
      area.append(filters);
      if (metric === 'storage') area.append(chart('storage', 'Documents & Data · 90th percentile', 'MB'), chart('size', 'App Size', 'MB'));
      else area.append(chart('launch', 'Cold Launch · 90th percentile', 's'));
    }

    function overviewView(area) {
      const prior = releases.at(-2).phone.launch;
      const delta = Math.round((latest.phone.launch / prior - 1) * 100);
      const insight = el('section', 'xd-insight');
      insight.append(el('h2', '', 'Launch Time Regression'), el('p', '', `iPhone cold launch increased ${delta}% from 1.3 to 1.4 in the recorded fixture.`));
      insight.append(action('View Launch Time', () => navigate('launch-time')));
      area.append(insight, chart('launch', 'Cold Launch · 90th percentile', 's'));
      const reports = el('section', 'xd-insight');
      reports.append(el('h2', '', 'Diagnostic Signatures'));
      for (const item of [...signatures].sort((a, b) => b.counts.at(-1) - a.counts.at(-1))) {
        reports.append(action(`${item.category} · ${item.counts.at(-1)} reports in ${latest.version}`, () => { signature = item; release = latest; navigate(item.report); }, { icon: '›' }));
      }
      area.append(reports, runContext(getLatestRun?.()));
    }

    function reportsView(area) {
      const entries = signatures.filter(item => item.report === page);
      const index = releases.indexOf(release);
      area.append(releasePicker());
      const layout = el('div', 'xd-archive-grid');
      const list = el('div', 'xd-signatures');
      for (const item of entries) list.append(action(`${item.category} · ${item.counts[index]}`, () => { signature = item; drawOrganizer(); }, { active: signature === item, icon: '◇' }));
      const details = el('aside', 'xd-detail');
      details.append(el('h2', '', signature.category), properties([
        ['Signature', signature.title], ['Version', `${release.version} (${release.build})`],
        ['Occurrences', String(signature.counts[index])], ['Sample', project.files[signature.file].name]
      ]));
      details.append(action('Open Source', () => goSource(signature)), action('Profile in Instruments…', () => openInstruments(signature), { primary: true }));
      layout.append(list, details);
      area.append(layout);
    }

    function drawOrganizer(preferred) {
      const shell = el('div', 'xd-shell');
      shell.append(windowTitle(`Organizer · ${labels[page]}`, () => { sheet = null; organizer.close(); }));
      const center = el('div', 'xd-center');
      const sidebar = el('nav', 'xd-sidebar');
      sidebar.setAttribute('aria-label', 'Organizer sections');
      for (const [name, entries] of sections) {
        const group = el('div', 'xd-sidebar-group');
        group.append(el('h2', '', name));
        for (const [id, heading, symbol] of entries) group.append(action(heading, () => navigate(id), { active: page === id, icon: symbol, key: `section-${id}` }));
        sidebar.append(group);
      }
      const area = el('main', 'xd-area');
      area.setAttribute('aria-label', labels[page]);
      if (message) {
        const status = el('p', 'xd-status', message);
        status.setAttribute('role', 'status'); area.append(status);
      }
      if (page === 'archives') archiveView(area);
      else if (page === 'overview') overviewView(area);
      else if (page === 'hangs' || page === 'launches') reportsView(area);
      else metricsView(area, page);
      center.append(sidebar, area);
      shell.append(center, el('footer', 'xd-window-footer', 'Local release and performance fixtures · Not connected to App Store Connect'));
      if (sheet) {
        center.inert = true;
        const shade = el('div', 'xd-shade');
        shade.append(sheetView());
        shell.append(shade);
      }
      restoreFocus(organizer, shell, preferred);
    }

    function openInstruments(item) {
      const run = getLatestRun?.();
      const fromOrganizer = organizer.open;
      if (fromOrganizer) organizer.close();
      profile = {
        item: item ?? signatures[0], run, fromOrganizer,
        version: fromOrganizer ? release.version : null,
        template: item?.instrument ?? 'Time Profiler',
        destination: run?.destination && !run.destination.startsWith('Any ') ? run.destination : 'iPhone 17 Pro'
      };
      drawProfiler();
      if (!profiler.open) profiler.showModal();
    }

    function dismissProfiler() {
      profiler.close();
      if (profile.fromOrganizer) {
        openOrganizer();
        organizer.querySelector('[data-key="Profile in Instruments…"]')?.focus();
      }
    }

    function drawProfiler() {
      const shell = el('div', 'xd-shell');
      shell.append(windowTitle('Instruments Handoff', dismissProfiler));
      const body = el('div', 'xd-profile-body');
      body.append(el('p', 'xd-notice', 'Instruments is a separate macOS app. This browser cannot launch it, attach to a device, or record a .trace.'));
      const picks = el('div', 'xd-filters');
      picks.append(field('Template', [['Time Profiler', 'Time Profiler'], ['App Launch', 'App Launch']], profile.template, value => { profile.template = value; drawProfiler(); }));
      const destinations = [...new Set(['iPhone 17 Pro', 'iPad Pro (13-inch)', profile.run?.destination].filter(value => value && !value.startsWith('Any ')))];
      picks.append(field('Destination', destinations.map(value => [value, value]), profile.destination, value => { profile.destination = value; drawProfiler(); }));
      body.append(picks, el('h2', '', 'Profile Context'), properties([
        ['App', app], ['Target', profile.destination], ['Template', profile.template], ['Starting point', profile.item.title],
        ['Release', profile.version ?? 'Current workspace']
      ]));
      body.append(runContext(profile.run));
      const steps = el('ol', 'xd-steps');
      steps.append(el('li', '', 'Open the native Harbor project and choose Product › Profile.'),
        el('li', '', `Choose ${profile.template} and ${profile.destination} in Instruments.`),
        el('li', '', 'Start recording and open Saved Walks using an offline snapshot.'));
      body.append(steps);
      const actions = el('footer', 'xd-sheet-actions');
      actions.append(action('Open Source', () => goSource(profile.item)));
      if (showDeviceHub) actions.append(action('Device Hub Preview', () => { profiler.close(); showDeviceHub(); }));
      actions.append(action('Save Profiling Brief', () => download('Harbor-Instruments-brief.json', 'application/json', JSON.stringify({
        type: 'local-profiling-brief', app, template: profile.template, destination: profile.destination,
        source: { file: project.files[profile.item.file].name, symbol: profile.item.symbol },
        version: profile.version, activity: profile.run, scenario: 'Open Saved Walks using an offline snapshot.', traceRecorded: false
      }, null, 2)), { primary: true }));
      body.append(actions);
      shell.append(body);
      restoreFocus(profiler, shell);
    }

    organizer.addEventListener('cancel', event => {
      if (!sheet) return;
      event.preventDefault();
      const previous = sheet;
      sheet = null;
      drawOrganizer(previous === 'validate' ? 'Validate App' : 'Distribute App');
    });
    profiler.addEventListener('cancel', event => { event.preventDefault(); dismissProfiler(); });

    return { openOrganizer, archive, openInstruments };
  }

  window.WorkspaceDelivery = { mount };
})();
