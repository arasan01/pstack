(() => {
  const icons = {
    play: '<path d="M5 3.1v13.8L16 10z" fill="currentColor" stroke="none"/>',
    stop: '<rect x="4" y="4" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    more: '<path d="m6 8 4 4 4-4"/>',
    forward: '<path d="m8 5 5 5-5 5"/>',
    check: '<path d="m5 10 3 3 7-7"/>',
    close: '<path d="m6 6 8 8m0-8-8 8"/>',
    phone: '<rect x="5.5" y="2" width="9" height="16" rx="2"/><path d="M8.5 15.5h3"/>',
    tablet: '<rect x="3" y="2.5" width="14" height="15" rx="2"/><path d="M8 15.5h4"/>',
    app: '<rect x="3" y="3" width="14" height="14" rx="3"/><path d="m6.5 13 3.5-6 3.5 6M5.5 11h9"/>',
    report: '<path d="M5 2.5h7l3 3v12H5zM8 8h4m-4 3h4m-4 3h3"/>',
    warning: '<path d="m10 3 7 13H3zM10 8v3m0 2.5v.2"/>',
    error: '<circle cx="10" cy="10" r="7"/><path d="m7.5 7.5 5 5m0-5-5 5"/>',
    rotate: '<path d="M3 9a7 7 0 1 1 2 6m-2-10v4h4"/>',
    home: '<path d="m3 9 7-6 7 6M5 8v8h10V8m-7 8v-5h4v5"/>',
    inspect: '<rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M12 4v12m2-9h1m-1 3h1"/>',
    next: '<path d="M3 10h11m-4-4 4 4-4 4m6-9v10"/>',
    pause: '<path d="M7 4v12m6-12v12" stroke-width="2.6"/>'
  };
  const schemes = [{ name: 'Harbor', configuration: 'Debug' }, { name: 'Harbor Release', configuration: 'Release' }];
  const devices = [
    { name: 'iPhone 17 Pro', platform: 'iOS', version: '27.2', icon: 'phone' },
    { name: 'iPad Pro (13-inch)', platform: 'iPadOS', version: '27.2', icon: 'tablet' },
    { name: 'iPhone 16', platform: 'iOS', version: '18.0', icon: 'phone' }
  ];
  const generic = { name: 'Any iOS Device (arm64)', icon: 'phone' };
  const modeNames = { issues: 'Issues', tests: 'Tests', reports: 'Reports', debug: 'Debug' };
  const statusNames = {
    building: 'Building', launching: 'Launching', testing: 'Testing', running: 'Running', paused: 'Paused',
    passed: 'Succeeded', failed: 'Failed', stopped: 'Stopped', ready: 'Not Run'
  };
  const fixtureNote = 'Local fixture · No Swift compiler, simulator, or hardware is connected.';
  const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function icon(name) {
    const element = node('span', 'xr-icon');
    element.setAttribute('aria-hidden', 'true');
    element.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
    return element;
  }

  function button(label, action, options = {}) {
    const { pictogram, className = 'xr-button', iconOnly = false, disabled = false, tip = label, key } = options;
    const element = node('button', className);
    element.type = 'button';
    element.title = tip;
    element.disabled = disabled;
    if (key) element.dataset.xrFocus = key;
    if (pictogram) element.append(icon(pictogram));
    if (iconOnly) element.setAttribute('aria-label', label);
    else element.append(node('span', 'xr-label', label));
    element.addEventListener('click', action);
    return element;
  }

  function statusMark(status) {
    const mark = node('span', `xr-status xr-${status}`);
    mark.title = statusNames[status];
    mark.setAttribute('aria-label', statusNames[status]);
    mark.setAttribute('role', 'img');
    if (status === 'passed') mark.append(icon('check'));
    if (status === 'failed') mark.append(icon('close'));
    if (status === 'stopped' || status === 'paused') mark.append(icon(status === 'paused' ? 'pause' : 'stop'));
    return mark;
  }

  function row(title, subtitle, action, options) {
    const element = button(title, action, { ...options, className: 'xr-row' });
    if (subtitle) element.querySelector('.xr-label').append(node('span', 'xr-secondary', subtitle));
    return element;
  }

  function mount(host, { project, openDocument, selectNavigator, updateActivity, openReport, targetState, readDocument, onRunChange }) {
    const { files, tests, issues: fixtureIssues, targets } = project;
    const team = targets.app.name;
    const testTarget = targets.tests.name;
    const baselineTest = tests[0];
    const reportList = [];
    const navigatorSlots = new Map();
    const reportSlots = new Map();
    const testOutcomes = new Map();
    const buildOutcomes = new Map();
    let scheme = schemes[0];
    let destination = devices[0];
    let selectedTest = null;
    let selectedIssue = null;
    let selectedReport = null;
    let active = null;
    let timer;
    let serial = 0;
    let toolbar;
    let menu;
    let hub;
    let issueFilter = false;
    const viewByReport = new Map();
    const closedGroups = new Set();
    const debugTrace = [
      { file: 'app', symbol: 'body', token: 'SavedWalksView(store: store)', text: 'HarborApp opened Saved Walks.' },
      { file: 'store', symbol: 'loadSnapshot', token: 'Data(contentsOf: snapshotURL)', text: 'Read the local saved-walks snapshot.' },
      { file: 'saved-walks', symbol: 'loadSavedWalks', token: 'walks = try await store.loadSnapshot()', text: 'Displayed North Pier Loop from the fixture snapshot.' }
    ];

    function scopeKey(report) {
      return `${report.scheme.name}/${report.destination.name}`;
    }

    function reportsForSelection() {
      return testOutcomes.get(scopeKey({ scheme, destination })) ?? new Map();
    }

    function issues() {
      const build = buildOutcomes.get(scopeKey({ scheme, destination }));
      const testIssues = [];
      for (const entry of reportsForSelection().values()) if (entry.issue) testIssues.push(entry.issue);
      return [...(build?.diagnostics ?? []), ...testIssues];
    }

    function makeReport(kind, testList) {
      return {
        id: `run-${++serial}`, kind, scheme, destination, testList, results: [], diagnostics: [], log: [],
        status: 'building', started: Date.now(), finished: null, buildDuration: null, trace: 0
      };
    }

    function setTestResults(report, results) {
      const key = scopeKey(report);
      if (!testOutcomes.has(key)) testOutcomes.set(key, new Map());
      const outcomes = testOutcomes.get(key);
      for (const outcome of results) outcomes.set(outcome.test.symbol, outcome);
      report.results = results;
    }

    const baseline = makeReport('Test', [baselineTest]);
    baseline.status = 'failed';
    baseline.baseline = true;
    baseline.started -= 135000;
    baseline.finished = baseline.started + 1820;
    baseline.buildDuration = 950;
    baseline.diagnostics = fixtureIssues;
    const baselineIssue = {
      ...baselineTest, severity: 'error', token: '#expect(saved == [.pierLoop])',
      message: 'Expectation failed: saved was [] instead of [North Pier Loop].'
    };
    setTestResults(baseline, [{ test: baselineTest, status: 'failed', issue: baselineIssue }]);
    baseline.log.push('Recorded baseline · fixture snapshot was empty.', baselineIssue.message);
    reportList.push(baseline);
    buildOutcomes.set(scopeKey(baseline), baseline);

    function locate(source) {
      if (!source.file) return;
      openDocument(source.file, { symbol: source.symbol, token: source.token });
    }

    function elapsed(report) {
      return `${(((report.finished ?? Date.now()) - report.started) / 1000).toFixed(1)} s`;
    }

    function reportName(report) {
      return report.testList.length === 1 ? `${report.kind} ${report.testList[0].symbol}()` : report.kind;
    }

    function getReport(id) {
      const report = reportList.find(item => item.id === id);
      if (!report) return null;
      return {
        id: report.id, name: reportName(report), kind: report.kind, scheme: report.scheme.name,
        configuration: report.scheme.configuration, destination: report.destination.name, status: report.status,
        started: report.started, finished: report.finished, buildDuration: report.buildDuration,
        baseline: Boolean(report.baseline), diagnostics: report.diagnostics.map(item => ({ ...item })),
        results: report.results.map(({ test, status }) => ({ symbol: test.symbol, status })), fixture: true
      };
    }

    function getLatestRun() {
      return getReport(reportList[0].id);
    }

    function activity() {
      const report = active ?? reportList[0];
      let text = `${report.kind} ${statusNames[report.status].toLowerCase()}`;
      if (report.status === 'building') text = `Building ${report.scheme.name}`;
      if (report.status === 'launching') text = `Launching ${team}`;
      if (report.status === 'testing') text = `Testing ${report.testList.length === 1 ? `${report.testList[0].symbol}()` : testTarget}`;
      if (report.status === 'running') text = `Running ${team}`;
      if (report.status === 'paused') text = `Paused ${team} fixture`;
      if (report.baseline) text = 'Test failed';
      const visibleIssues = issues();
      updateActivity({
        text, detail: report.destination.name, busy: Boolean(active),
        progress: { building: 0.28, launching: 0.72, testing: 0.72 }[report.status] ?? null,
        issues: visibleIssues.length,
        errors: visibleIssues.filter(item => item.severity === 'error').length,
        warnings: visibleIssues.filter(item => item.severity === 'warning').length
      });
    }

    function refresh() {
      if (toolbar) {
        const focused = document.activeElement;
        toolbar.run.disabled = Boolean(active);
        toolbar.stop.disabled = !active;
        if (focused === toolbar.run && active) toolbar.stop.focus({ preventScroll: true });
        if (focused === toolbar.stop && !active) toolbar.run.focus({ preventScroll: true });
        toolbar.scheme.querySelector('.xr-label').textContent = scheme.name;
        toolbar.destination.querySelector('.xr-label').textContent = destination.name;
        toolbar.scheme.title = `Scheme: ${scheme.name}`;
        toolbar.destination.title = `Destination: ${destination.name}`;
        toolbar.scheme.setAttribute('aria-description', scheme.name);
        toolbar.destination.setAttribute('aria-description', destination.name);
        const deviceIcon = toolbar.destination.firstElementChild;
        if (deviceIcon.dataset.deviceIcon !== destination.icon) {
          const value = icon(destination.icon);
          value.dataset.deviceIcon = destination.icon;
          deviceIcon.replaceWith(value);
        }
      }
      for (const [mode, slot] of navigatorSlots) {
        if (slot.isConnected && slot.firstElementChild?.classList.contains('xr-navigator')) drawNavigator(mode, slot);
        else navigatorSlots.delete(mode);
      }
      for (const [slot, id] of reportSlots) {
        if (slot.isConnected && slot.firstElementChild?.dataset.reportId === id) drawReport(id, slot);
        else reportSlots.delete(slot);
      }
      if (hub?.dialog.open) drawHub();
      activity();
    }

    function publish() {
      refresh();
      onRunChange?.(getLatestRun());
    }

    function versionBelow(current, minimum) {
      const a = String(current).split('.');
      const b = String(minimum).split('.');
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const change = Number(a[i] ?? 0) - Number(b[i] ?? 0);
        if (change) return change < 0;
      }
      return false;
    }

    function settings(configuration) {
      if (window.ProjectEditor && targetState && readDocument) {
        return window.ProjectEditor.inspect({ project, targetState, readDocument }, configuration);
      }
      return { appDeployment: targets.app.minimum, testDeployment: targets.tests.minimum, testHost: 'app', testDependency: true, compatible: true };
    }

    function diagnostic(message, file, token) {
      return { severity: 'error', message, file, token };
    }

    function validate(report) {
      const { kind, destination: device } = report;
      const { appDeployment, testDeployment, testHost, testDependency, compatible } = report.settings;
      if (kind === 'Test' && (!testHost || !testDependency)) {
        return diagnostic(`${testTarget} needs the ${team} host app and its target dependency.`, 'project');
      }
      if (kind === 'Test' && !compatible) {
        return diagnostic(`The hosted test deployment target (${testDeployment}) is incompatible with the app (${appDeployment}).`, 'test-config', 'IPHONEOS_DEPLOYMENT_TARGET');
      }
      if (kind !== 'Build' && !device.version) {
        return diagnostic('A build-only destination cannot launch this product. Choose an iPhone or iPad simulator.');
      }
      if (kind !== 'Build' && versionBelow(device.version, appDeployment)) {
        return diagnostic(`${device.name} runs ${device.platform} ${device.version}; ${team} requires ${appDeployment} or later.`, 'project');
      }
      if (kind === 'Test' && versionBelow(device.version, testDeployment)) {
        return diagnostic(`${device.name} runs ${device.platform} ${device.version}; ${testTarget} requires ${testDeployment} or later.`, 'test-config', 'IPHONEOS_DEPLOYMENT_TARGET');
      }
      return null;
    }

    function finish(status, message) {
      clearTimeout(timer);
      const report = active;
      report.status = status;
      report.finished = Date.now();
      report.log.push(message);
      active = null;
      publish();
    }

    function buildFinished() {
      const report = active;
      report.buildDuration = Date.now() - report.started;
      const failure = validate(report);
      report.diagnostics = failure ? [failure, ...fixtureIssues] : fixtureIssues;
      buildOutcomes.set(scopeKey(report), report);
      if (failure) {
        finish('failed', failure.message);
        selectNavigator('issues');
        return;
      }
      report.log.push(`Fixture build completed (${report.scheme.configuration}).`);
      if (report.kind === 'Build') {
        finish('passed', `Created ${team}.app fixture for ${report.destination.name}.`);
        return;
      }
      if (report.kind === 'Test') {
        report.status = 'testing';
        report.log.push('Prepared snapshot with North Pier Loop. Refresh fixture returns notConnectedToInternet.');
        timer = setTimeout(() => {
          setTestResults(report, report.testList.map(test => ({ test, status: 'passed' })));
          for (const test of report.testList) report.log.push(`Passed: ${test.symbol}()`);
          finish('passed', `${report.results.length} ${report.results.length === 1 ? 'test' : 'tests'} passed.`);
        }, 800);
      } else {
        report.status = 'launching';
        report.log.push(`Preparing the ${report.destination.name} preview.`);
        timer = setTimeout(() => {
          report.status = report.kind === 'Debug' ? 'paused' : 'running';
          report.log.push(debugTrace[0].text);
          if (report.kind === 'Debug') {
            report.log.push('Paused at the first recorded fixture event.');
            selectNavigator('debug');
          } else {
            for (const frame of debugTrace.slice(1)) report.log.push(frame.text);
          }
          showDeviceHub(report.destination);
          publish();
        }, 480);
      }
      publish();
    }

    function start(kind = 'Run', testList = tests) {
      if (active || !['Run', 'Build', 'Test', 'Debug'].includes(kind)) return false;
      closeMenu(false);
      active = makeReport(kind, kind === 'Test' ? testList : []);
      active.settings = settings(scheme.configuration);
      reportList.unshift(active);
      active.log.push(`Started ${kind} fixture for ${scheme.name} on ${destination.name}.`);
      timer = setTimeout(buildFinished, 850);
      publish();
      return true;
    }

    function stop() {
      if (!active) return false;
      finish('stopped', 'Stopped by user.');
      return true;
    }

    function runTest(symbol) {
      const test = tests.find(item => [item.symbol, `${item.symbol}()`, item.name].includes(symbol));
      if (!test || active) return false;
      selectedTest = test.symbol;
      return start('Test', [test]);
    }

    function currentTestStatus(test) {
      return active?.kind === 'Test' && scopeKey(active) === scopeKey({ scheme, destination }) && active.testList.includes(test)
        ? active.status : reportsForSelection().get(test.symbol)?.status ?? 'ready';
    }

    function getTests(file) {
      return tests.filter(test => test.file === file).map(test => ({ ...test, status: currentTestStatus(test) }));
    }

    function sourceLabel(source) {
      if (!source.file) return '';
      if (!source.symbol && !source.token) return files[source.file].name;
      const file = files[source.file];
      const text = readDocument ? readDocument(source.file) ?? file.text : file.text;
      const start = source.symbol ? text.indexOf(source.symbol) : 0;
      const index = text.indexOf(source.token ?? source.symbol, Math.max(0, start));
      return index < 0 ? file.name : `${file.name}:${text.slice(0, index).split('\n').length}`;
    }

    function replacePreservingFocus(container, child) {
      const focus = container.contains(document.activeElement) ? document.activeElement.dataset.xrFocus : null;
      container.replaceChildren(child);
      if (focus) {
        const match = [...container.querySelectorAll('[data-xr-focus]')].find(item => item.dataset.xrFocus === focus);
        if (match && !match.disabled) match.focus({ preventScroll: true });
      }
    }

    function group(title, body) {
      const details = node('details', 'xr-group');
      details.append(node('summary', '', title), body);
      return details;
    }

    function issueView(panel) {
      const available = issues();
      const entries = issueFilter ? available.filter(item => item.severity === 'error') : available;
      const filters = node('div', 'xr-subtools');
      for (const [label, onlyErrors] of [['All Issues', false], ['Errors', true]]) {
        const toggle = button(label, () => { issueFilter = onlyErrors; refresh(); }, { key: label });
        toggle.setAttribute('aria-pressed', String(issueFilter === onlyErrors));
        filters.append(toggle);
      }
      panel.append(filters);
      if (!entries.length) panel.append(node('p', 'xr-empty', issueFilter ? 'No errors for this destination.' : 'No issues for this destination.'));
      const grouped = new Map();
      for (const entry of entries) {
        if (!grouped.has(entry.file)) grouped.set(entry.file, []);
        grouped.get(entry.file).push(entry);
      }
      for (const [file, items] of grouped) {
        const body = node('div', 'xr-tree');
        for (const entry of items) {
          const item = entry.file
            ? row(entry.message, sourceLabel(entry), () => { selectedIssue = entry; refresh(); locate(entry); }, { pictogram: entry.severity, key: entry.message })
            : node('p', 'xr-static-issue', entry.message);
          if (entry.file) item.setAttribute('aria-pressed', String(selectedIssue === entry));
          item.classList.add(`xr-diagnostic-${entry.severity}`);
          body.append(item);
        }
        panel.append(group(file ? files[file].name : 'Run Destination', body));
      }
    }

    function testView(panel) {
      const tools = node('div', 'xr-subtools');
      tools.append(button('Run All Tests', () => start('Test'), { pictogram: 'play', disabled: Boolean(active), key: 'all' }));
      panel.append(tools);
      const suite = node('div', 'xr-tree');
      for (const test of tests) {
        const status = currentTestStatus(test);
        const line = node('div', 'xr-test-row');
        const target = row(`${test.symbol}()`, test.name, () => { selectedTest = test.symbol; refresh(); locate(test); }, { key: test.symbol });
        target.prepend(statusMark(status));
        target.setAttribute('aria-pressed', String(selectedTest === test.symbol));
        const play = button(`Run Test ${test.symbol}()`, () => runTest(test.symbol), { pictogram: 'play', iconOnly: true, disabled: Boolean(active), key: `${test.symbol}-run` });
        line.append(target, play);
        suite.append(line);
      }
      const plan = node('div', 'xr-tree');
      const target = node('div', 'xr-tree');
      target.append(group(files[tests[0].file].name.replace(/\.swift$/, ''), suite));
      plan.append(group(testTarget, target));
      panel.append(group(`${team} Test Plan`, plan));
      panel.append(node('p', 'xr-footnote', 'The recorded baseline used an empty snapshot. New fixture tests use the seeded snapshot.'));
    }

    function reportView(panel) {
      const groups = new Map();
      for (const report of reportList) {
        if (!groups.has(report.scheme.name)) groups.set(report.scheme.name, []);
        groups.get(report.scheme.name).push(report);
      }
      for (const [name, entries] of groups) {
        const body = node('div', 'xr-tree');
        for (const report of entries) {
          const item = row(reportName(report), `${report.baseline ? 'Recorded baseline' : timeFormat.format(report.started)} · ${report.destination.name}`, () => {
            selectedReport = report.id;
            refresh();
            openReport?.(report.id);
          }, { key: report.id });
          item.prepend(statusMark(report.status));
          item.setAttribute('aria-pressed', String(selectedReport === report.id));
          body.append(item);
        }
        panel.append(group(name, body));
      }
      if (!openReport && selectedReport) panel.append(reportDetail(selectedReport));
    }

    function advanceDebug(single) {
      if (active?.status !== 'paused') return;
      const report = active;
      const next = ++report.trace;
      if (single) {
        report.log.push(debugTrace[next].text);
        locate(debugTrace[next]);
      } else {
        for (let i = next; i < debugTrace.length; i++) report.log.push(debugTrace[i].text);
        report.trace = debugTrace.length;
        report.status = 'running';
        report.log.push('Fixture resumed.');
      }
      publish();
    }

    function debugView(panel) {
      const report = active?.kind === 'Run' || active?.kind === 'Debug' ? active : reportList.find(item => item.kind === 'Run' || item.kind === 'Debug');
      const paused = active?.status === 'paused';
      const controls = node('div', 'xr-subtools');
      controls.append(button('Debug Fixture', () => start('Debug'), { pictogram: 'play', disabled: Boolean(active), key: 'debug' }));
      if (paused) controls.append(
        button('Continue', () => advanceDebug(false), { pictogram: 'play', key: 'continue' }),
        button('Next Event', () => advanceDebug(true), { pictogram: 'next', disabled: active.trace + 1 >= debugTrace.length, key: 'next' })
      );
      if (report === active && active) controls.append(button('Stop', stop, { pictogram: 'stop', key: 'debug-stop' }));
      panel.append(controls);
      if (paused && debugTrace[active.trace]) {
        const frame = debugTrace[active.trace];
        panel.append(group('Fixture Trace', row(frame.text, sourceLabel(frame), () => locate(frame), { pictogram: 'forward', key: 'frame' })));
      }
      if (report) {
        const console = node('pre', 'xr-log', report.log.join('\n'));
        panel.append(group(`${report.destination.name} · ${statusNames[report.status]}`, console));
      } else {
        panel.append(node('p', 'xr-empty', 'Start Debug Fixture to pause on the first recorded event.'));
      }
      panel.append(node('p', 'xr-footnote', 'Recorded event trace only. No LLDB process or Swift expressions are evaluated.'));
    }

    function drawNavigator(mode, container) {
      const panel = node('section', 'xr-navigator');
      panel.setAttribute('aria-label', `${modeNames[mode]} navigator`);
      panel.append(node('header', 'xr-nav-heading', modeNames[mode]));
      ({ issues: issueView, tests: testView, reports: reportView, debug: debugView })[mode](panel);
      for (const detail of panel.querySelectorAll('details')) {
        const summary = detail.firstElementChild;
        const key = `${mode}:${summary.textContent}`;
        summary.dataset.xrFocus = key;
        detail.open = !closedGroups.has(key);
        detail.addEventListener('toggle', () => {
          if (!detail.isConnected) return;
          if (detail.open) closedGroups.delete(key);
          else closedGroups.add(key);
        });
      }
      replacePreservingFocus(container, panel);
    }

    function renderNavigator(mode, container) {
      if (!Object.hasOwn(modeNames, mode)) return false;
      for (const [otherMode, slot] of navigatorSlots) if (slot === container) navigatorSlots.delete(otherMode);
      navigatorSlots.set(mode, container);
      drawNavigator(mode, container);
      return true;
    }

    function reportDetail(id) {
      const report = reportList.find(item => item.id === id);
      const detail = node('article', 'xr-report');
      detail.dataset.reportId = id;
      if (!report) return detail;
      const heading = node('header', 'xr-report-heading');
      const title = node('h2', '', reportName(report));
      heading.append(title, statusMark(report.status));
      detail.append(heading, node('p', 'xr-report-meta', `${report.scheme.name} · ${report.scheme.configuration} · ${report.destination.name}`));
      detail.append(node('p', 'xr-report-meta', `${statusNames[report.status]} · ${elapsed(report)}${report.baseline ? ' · Recorded baseline' : ''}`));
      const tabs = report.kind === 'Test' ? ['Summary', 'Tests', 'Log', 'Build'] : ['Summary', 'Log', 'Build'];
      const current = viewByReport.get(id) ?? tabs[0];
      const segments = node('nav', 'xr-report-tabs');
      segments.setAttribute('aria-label', 'Report sections');
      for (const tab of tabs) {
        const item = button(tab, () => { viewByReport.set(id, tab); refresh(); }, { key: `report-${tab}` });
        item.setAttribute('aria-pressed', String(current === tab));
        segments.append(item);
      }
      detail.append(segments);
      const output = node('section', 'xr-report-content');
      output.setAttribute('aria-label', current);
      if (current === 'Log') output.append(node('pre', 'xr-log', report.log.join('\n')));
      if (current === 'Summary' || current === 'Build') {
        if (current === 'Build') {
          output.append(node('h3', '', 'Build'), node('p', '', report.buildDuration === null ? 'The build phase did not complete.' : `${report.buildDuration} ms · ${report.scheme.configuration} fixture configuration`));
        }
        if (report.diagnostics.length) {
          output.append(node('h3', '', 'Diagnostics'));
          for (const entry of report.diagnostics) {
            if (entry.file) output.append(row(entry.message, sourceLabel(entry), () => locate(entry), { pictogram: entry.severity, key: entry.message }));
            else output.append(node('p', 'xr-static-issue', entry.message));
          }
        }
        if (current === 'Summary' && report.kind !== 'Test') {
          output.append(node('p', '', report.log.at(-1)));
        }
      }
      if (report.kind === 'Test' && (current === 'Summary' || current === 'Tests')) {
        const passed = report.results.filter(result => result.status === 'passed').length;
        const failed = report.results.length - passed;
        output.append(node('h3', '', 'Test Results'), node('p', '', report.results.length ? `${passed} passed · ${failed} failed` : 'No completed test results.'));
        for (const { test, status, issue } of report.results) {
          const target = issue ?? test;
          const item = row(issue?.message ?? `${test.symbol}()`, sourceLabel(target), () => locate(target), { key: test.symbol });
          item.prepend(statusMark(status));
          output.append(item);
        }
      }
      detail.append(output, node('p', 'xr-footnote', fixtureNote));
      return detail;
    }

    function drawReport(id, container) {
      replacePreservingFocus(container, reportDetail(id));
    }

    function renderReport(id, container) {
      reportSlots.set(container, id);
      drawReport(id, container);
    }

    function closeMenu(restore = true) {
      if (!menu) return;
      const { anchor, panel } = menu;
      menu = null;
      panel.remove();
      anchor.setAttribute('aria-expanded', 'false');
      if (restore) anchor.focus({ preventScroll: true });
    }

    function setDestination(device) {
      destination = device;
      refresh();
    }

    function openMenu(anchor, type) {
      if (menu?.anchor === anchor) { closeMenu(); return; }
      closeMenu(false);
      const panel = node('div', 'xr-menu');
      const options = [];
      const choice = (label, action, pictogram, selected, disabled = false) => {
        const item = button(label, () => { closeMenu(); action(); }, { pictogram, className: 'xr-menu-item', disabled });
        if (selected !== undefined) {
          item.setAttribute('aria-pressed', String(selected));
          if (selected) item.append(icon('check'));
        }
        panel.append(item);
        if (!disabled) options.push(item);
      };
      const heading = title => panel.append(node('div', 'xr-menu-heading', title));
      if (type === 'scheme') {
        heading('Schemes');
        for (const item of schemes) choice(item.name, () => { scheme = item; refresh(); }, 'app', scheme === item);
        heading('Project');
        choice('Project Settings', () => openDocument('project'), 'inspect');
      } else if (type === 'destination') {
        heading('iOS Simulators');
        for (const device of devices) choice(`${device.name} · ${device.platform} ${device.version}`, () => setDestination(device), device.icon, device === destination);
        heading('Build Only');
        choice(generic.name, () => setDestination(generic), generic.icon, generic === destination);
        heading('Device Hub');
        choice('Manage Devices…', () => showDeviceHub(destination.version ? destination : devices[0]), 'inspect');
      } else {
        heading('Product');
        choice('Build', () => start('Build'), 'app', undefined, Boolean(active));
        choice('Test', () => { selectNavigator('tests'); start('Test'); }, 'play', undefined, Boolean(active));
        choice('Debug Fixture', () => { selectNavigator('debug'); start('Debug'); }, 'pause', undefined, Boolean(active));
        heading('Navigators');
        for (const [mode, title] of Object.entries(modeNames)) choice(title, () => selectNavigator(mode), mode === 'issues' ? 'warning' : 'report');
      }
      panel.addEventListener('keydown', event => {
        const index = options.indexOf(document.activeElement);
        if (event.key === 'Escape') { event.stopPropagation(); closeMenu(); }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
          options[next].focus();
        }
      });
      anchor.setAttribute('aria-expanded', 'true');
      anchor.parentElement.append(panel);
      menu = { anchor, panel };
      options[0].focus({ preventScroll: true });
    }

    host.addEventListener('focusout', event => {
      if (menu?.panel.contains(event.target) && event.relatedTarget && !menu.panel.contains(event.relatedTarget) && event.relatedTarget !== menu.anchor) closeMenu(false);
    });
    document.addEventListener('pointerdown', event => {
      if (menu && !menu.panel.contains(event.target) && !menu.anchor.contains(event.target)) closeMenu(false);
    });

    function renderToolbar(container, pickerContainer = container) {
      closeMenu(false);
      const actions = node('div', 'xr-actions');
      const run = button('Run', () => start(), { pictogram: 'play', iconOnly: true, tip: 'Run (⌘R)' });
      const stopButton = button('Stop', stop, { pictogram: 'stop', iconOnly: true, tip: 'Stop (⌘.)' });
      const product = node('div', 'xr-anchor');
      const productButton = button('Product Actions', () => openMenu(productButton, 'product'), { pictogram: 'more', iconOnly: true });
      productButton.setAttribute('aria-expanded', 'false');
      product.append(productButton);
      actions.append(run, stopButton, product);
      const picker = node('div', 'xr-picker');
      function pickerButton(type, label, pictogram) {
        const wrapper = node('div', `xr-anchor xr-${type}-anchor`);
        const control = button(label, () => openMenu(control, type), { pictogram, className: 'xr-picker-button' });
        control.setAttribute('aria-expanded', 'false');
        control.setAttribute('aria-label', type === 'scheme' ? 'Scheme' : 'Run Destination');
        control.append(icon('more'));
        wrapper.append(control);
        picker.append(wrapper);
        return control;
      }
      const schemeButton = pickerButton('scheme', scheme.name, 'app');
      const destinationButton = pickerButton('destination', destination.name, destination.icon);
      toolbar = { run, stop: stopButton, scheme: schemeButton, destination: destinationButton };
      if (container === pickerContainer) container.replaceChildren(actions, picker);
      else { container.replaceChildren(actions); pickerContainer.replaceChildren(picker); }
      refresh();
    }

    function showDeviceHub(device) {
      if (!hub) {
        const dialog = node('dialog', 'xr-hub');
        dialog.setAttribute('aria-label', 'Device Hub');
        dialog.addEventListener('keydown', event => {
          if (event.key === 'Escape') { event.stopPropagation(); dialog.close(); }
        });
        host.append(dialog);
        hub = { dialog, device, landscape: false, inspector: false, dark: false, large: false, screen: 'app', expanded: false };
      }
      if (hub.device !== device) {
        hub.device = device;
        hub.landscape = false;
      }
      hub.screen = 'app';
      drawHub();
      if (!hub.dialog.open) hub.dialog.show();
    }

    function drawHub() {
      const { dialog, device } = hub;
      const session = active?.destination === device && ['running', 'paused'].includes(active.status) ? active : null;
      const frame = node('div', 'xr-hub-frame');
      const title = node('header', 'xr-hub-toolbar');
      title.append(node('strong', '', 'Device Hub'), node('span', 'xr-hub-caption', device.name));
      function hubControl(label, pictogram, action, toggle) {
        const control = button(label, () => { action(); if (dialog.open) drawHub(); }, { pictogram, iconOnly: true, key: label });
        if (toggle !== undefined) control.setAttribute('aria-pressed', String(toggle));
        title.append(control);
      }
      hubControl('Devices', 'tablet', () => { hub.expanded = !hub.expanded; }, hub.expanded);
      if (session) {
        hubControl('Home', 'home', () => { hub.screen = hub.screen === 'home' ? 'app' : 'home'; }, hub.screen === 'home');
        hubControl('Rotate', 'rotate', () => { hub.landscape = !hub.landscape; });
      }
      hubControl('Inspector', 'inspect', () => { hub.inspector = !hub.inspector; }, hub.inspector);
      hubControl('Close Device Hub', 'close', () => dialog.close());
      frame.append(title);
      const body = node('div', 'xr-hub-body');
      if (hub.expanded) {
        const sidebar = node('aside', 'xr-hub-devices');
        sidebar.append(node('h3', '', 'Simulators'));
        for (const item of devices) {
          const pick = row(item.name, `${item.platform} ${item.version}`, () => {
            hub.device = item; hub.landscape = false; hub.screen = 'app'; drawHub();
          }, { pictogram: item.icon, key: item.name });
          pick.setAttribute('aria-pressed', String(item === device));
          sidebar.append(pick);
        }
        sidebar.append(node('p', 'xr-footnote', 'Local inventory only.'));
        body.append(sidebar);
      }
      const canvas = node('section', 'xr-hub-canvas');
      if (session) {
        const phone = node('div', `xr-device ${device.icon === 'tablet' ? 'xr-device-tablet' : ''}${hub.landscape ? ' xr-landscape' : ''}${hub.dark ? ' xr-device-dark' : ''}${hub.large ? ' xr-device-large' : ''}`);
        if (hub.screen === 'home') {
          phone.append(button(team, () => { hub.screen = 'app'; drawHub(); }, { pictogram: 'app', className: 'xr-home-app', key: 'home-app' }));
        } else {
          phone.append(node('div', 'xr-device-time', '9:41'), node('h2', '', 'Saved Walks'));
          if (hub.screen === 'walk') {
            phone.append(button('‹ Saved Walks', () => { hub.screen = 'app'; drawHub(); }, { key: 'walk-back' }), node('h3', '', 'North Pier Loop'), node('p', '', 'Available offline'));
          } else {
            phone.append(row('North Pier Loop', 'Available offline', () => { hub.screen = 'walk'; drawHub(); }, { pictogram: 'forward', key: 'walk' }));
          }
          if (session.status === 'paused') phone.append(node('p', 'xr-device-paused', 'Fixture trace paused'));
        }
        canvas.append(phone);
      } else {
        const ready = node('div', 'xr-device-idle');
        ready.append(icon(device.icon), node('h2', '', device.name), node('p', '', `${device.platform} ${device.version} · Local preview`));
        ready.append(button('Use as Run Destination', () => setDestination(device), { disabled: device === destination, key: 'use-device' }));
        if (device === destination) ready.append(node('p', 'xr-secondary', 'Start Run to open the Harbor preview.'));
        canvas.append(ready);
      }
      body.append(canvas);
      if (hub.inspector) {
        const inspector = node('aside', 'xr-hub-inspector');
        inspector.append(node('h3', '', 'Environment'), node('p', '', `${device.platform} ${device.version}`));
        for (const [key, name] of [['dark', 'Dark Appearance'], ['large', 'Larger Text']]) {
          const label = node('label', 'xr-toggle');
          const box = node('input');
          box.type = 'checkbox';
          box.checked = hub[key];
          box.dataset.xrFocus = key;
          box.addEventListener('change', () => { hub[key] = box.checked; drawHub(); });
          label.append(box, document.createTextNode(name));
          inspector.append(label);
        }
        body.append(inspector);
      }
      frame.append(body, node('footer', 'xr-hub-footer', 'Local preview · No native simulator or physical device'));
      replacePreservingFocus(dialog, frame);
    }

    return {
      renderToolbar, renderNavigator, renderReport, start, stop, runTest, getTests, getReport, getLatestRun,
      getRecordedBreakpoint: () => ({ ...debugTrace[0] }),
      showDeviceHub: () => showDeviceHub(destination.version ? destination : devices[0])
    };
  }

  window.WorkspaceRun = { mount };
})();
