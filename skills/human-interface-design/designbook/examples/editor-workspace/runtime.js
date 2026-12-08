(() => {
  'use strict';

  const paths = {
    status: 'src/ui/status.js', tests: 'test/status.test.js', overlay: 'src/map/overlay.js',
    feed: 'src/data/feed.js', stops: 'src/map/stops.js', package: 'package.json',
  };
  const number = String.raw`(?:\d(?:_?\d)*)`;
  const quoted = String.raw`(?:'[^'\\]*'|"[^"\\]*")`;
  const literal = value => value.slice(1, -1);
  const integer = value => Number(value.replaceAll('_', ''));
  const label = path => path.split('/').at(-1);
  const location = ({path, line}) => `${label(path)}:${line}`;
  const valueText = value => typeof value === 'number' ? String(value) : JSON.stringify(value, (_, item) => typeof item === 'number' && !Number.isFinite(item) ? String(item) : item);
  const compare = {
    '>=': (a, b) => a >= b, '>': (a, b) => a > b,
    '<=': (a, b) => a <= b, '<': (a, b) => a < b,
    '===': (a, b) => a === b, '!==': (a, b) => a !== b,
  };

  function reader(path, text, issues) {
    const rows = typeof text === 'string' ? text.split(/\r?\n/).map((raw, index) => ({
      path, line: index + 1, column: raw.length - raw.trimStart().length + 1, text: raw.trim(),
    })).filter(row => row.text && !row.text.startsWith('//')) : [];
    let index = 0;
    function expect(pattern, description) {
      const row = rows[index];
      if (!row) {
        const message = text === undefined ? `Missing fixture file: ${path}. Restore its original path.` : `Expected ${description}.`;
        issues.push({path, line: (rows.at(-1)?.line ?? 0) + 1, column: 1, message});
        return null;
      }
      index++;
      const match = typeof pattern === 'string' ? (pattern === row.text ? [] : null) : pattern.exec(row.text);
      if (!match) {
        issues.push({...row, message: `Wayline runner expected ${description}.`});
        return null;
      }
      return {...row, match};
    }
    return {
      expect,
      get next() { return rows[index]; },
      end() {
        if (rows[index]) issues.push({...rows[index], message: 'Extra statements are not supported by the Wayline runner.'});
      },
    };
  }

  function readStatus(text, issues) {
    const read = reader(paths.status, text, issues);
    const second = read.expect(new RegExp(`^const SECOND\\s*=\\s*(${number});$`), 'a numeric SECOND constant');
    if (!second) return null;
    const threshold = read.expect(new RegExp(`^const STALE_AFTER\\s*=\\s*(${number})(\\s*\\*\\s*SECOND)?;$`), 'a numeric STALE_AFTER constant, optionally multiplied by SECOND');
    if (!threshold || !read.expect(/^export function freshnessLabel\(updatedAt,\s*now\)\s*\{$/, 'the freshnessLabel function')) return null;
    const missing = read.expect(new RegExp(`^if\\s*\\(!Number\\.isFinite\\(updatedAt\\)\\)\\s*return (${quoted});$`), 'the missing timestamp guard and return label');
    if (!missing) return null;
    const stale = read.expect(new RegExp(`^if\\s*\\(now\\s*-\\s*updatedAt\\s*(>=|<=|===|!==|>|<)\\s*STALE_AFTER\\)\\s*return (${quoted});$`), 'the age comparison and stale label');
    if (!stale) return null;
    const live = read.expect(new RegExp(`^return (${quoted});$`), 'the final live label');
    if (!live || !read.expect('}', 'the closing brace')) return null;
    read.end();
    const seconds = integer(second.match[1]);
    const cutoff = integer(threshold.match[1]) * (threshold.match[2] ? seconds : 1);
    if (!Number.isSafeInteger(seconds) || !Number.isSafeInteger(cutoff)) {
      issues.push({...threshold, message: 'Threshold and seconds must be safe integers.'});
      return null;
    }
    return {missing, stale, live, seconds, cutoff};
  }

  function readTests(text, issues) {
    const read = reader(paths.tests, text, issues);
    if (!read.expect(/^import \{\s*test\s*\} from ['"]node:test['"];$/, 'the node:test import') ||
        !read.expect(/^import assert from ['"]node:assert\/strict['"];$/, 'the node:assert/strict import') ||
        !read.expect(/^import \{\s*freshnessLabel\s*\} from ['"]\.\.\/src\/ui\/status\.js['"];$/, 'the freshnessLabel import')) return [];
    const timestamp = read.expect(new RegExp(`^const updated\\s*=\\s*(${number});$`), 'the numeric test timestamp');
    if (!timestamp) return [];
    const updated = integer(timestamp.match[1]);
    if (!Number.isSafeInteger(updated)) {
      issues.push({...timestamp, message: 'The test timestamp must be a safe integer.'});
      return [];
    }
    const time = String.raw`(?:updated(?:\s*[+-]\s*${number})?|${number}|NaN)`;
    const assertion = new RegExp(`^assert\\.equal\\(freshnessLabel\\((${time}),\\s*(${time})\\),\\s*(${quoted})\\);$`);
    function input(value) {
      if (value === 'NaN') return NaN;
      if (!value.startsWith('updated')) return integer(value);
      const delta = value.slice('updated'.length).replace(/\s/g, '');
      return delta ? updated + integer(delta) : updated;
    }
    const tests = [];
    while (read.next) {
      const start = read.expect(new RegExp(`^test\\((${quoted}),\\s*\\(\\)\\s*=>\\s*\\{$`), 'a named test');
      if (!start) break;
      const check = read.expect(assertion, 'an assert.equal call comparing freshnessLabel to a string');
      if (!check || !read.expect('});', 'the end of the test')) break;
      const name = literal(start.match[1]);
      const updatedAt = input(check.match[1]);
      const now = input(check.match[2]);
      if ([updatedAt, now].some(value => !Number.isNaN(value) && !Number.isSafeInteger(value))) {
        issues.push({...check, message: 'Test inputs must be NaN or safe integer timestamps.'});
        continue;
      }
      tests.push({start, check, name, updated, updatedAt, now, expected: literal(check.match[3]), id: `${name}\u0000${tests.filter(test => test.name === name).length}`});
    }
    return tests;
  }

  const overlayActions = [
    /^const feed = await readFeed\((FEED_URL)\);$/,
    'const status = freshnessLabel(feed.updatedAt, now);',
    'map.setMarkers(feed.stops.map(toMarker));',
    'map.setStatus(status);',
    'return feed;',
  ];
  const feedActions = [
    'const response = await get(path);',
    'if (response.ok) return decodeFeed(await response.json());',
    'const cached = await get(FALLBACK_PATH);',
    'if (!cached.ok) throw new Error(\'Feed unavailable\');',
    'return decodeFeed(await cached.json());',
  ];

  function readReplay(buffers, issues) {
    const read = reader(paths.overlay, buffers[paths.overlay], issues);
    const feedPath = read.expect("import { readFeed } from '../data/feed.js';", 'the readFeed import') &&
      read.expect("import { labelForStop } from './stops.js';", 'the labelForStop import') &&
      read.expect("import { freshnessLabel } from '../ui/status.js';", 'the freshnessLabel import') &&
      read.expect(new RegExp(`^const FEED_URL = (${quoted});$`), 'the feed path');
    if (!feedPath || !read.expect(/^const REFRESH_MS = \d[\d_]*;$/, 'the refresh interval constant') ||
        !read.expect('export async function refreshOverlay(map, now = Date.now()) {', 'the refreshOverlay function')) return null;
    const overlay = overlayActions.map(action => read.expect(action, action instanceof RegExp ? 'the readFeed call' : `“${action}”`));
    if (overlay.includes(null) || !read.expect('}', 'the end of refreshOverlay') ||
        !read.expect('function toMarker(stop) {', 'the toMarker function')) return null;
    for (const line of ['return {', 'id: stop.id,', 'title: labelForStop(stop),', 'position: [stop.longitude, stop.latitude],', 'services: stop.routes,', '};', '}']) {
      if (!read.expect(line, `“${line}”`)) return null;
    }
    const stops = reader(paths.stops, buffers[paths.stops], issues);
    for (const line of ['export function labelForStop(stop) {', 'const name = stop.name.trim();', "return stop.platform ? name + ' · ' + stop.platform : name;", '}']) {
      if (!stops.expect(line, `“${line}”`)) return null;
    }
    const service = reader(paths.feed, buffers[paths.feed], issues);
    const fallback = service.expect(new RegExp(`^const FALLBACK_PATH = (${quoted});$`), 'the cache path');
    if (!fallback || !service.expect('export async function readFeed(path, get = fetch) {', 'the readFeed function')) return null;
    const feed = feedActions.map(action => service.expect(action, `“${action}”`));
    if (feed.includes(null) || !service.expect('}', 'the end of readFeed')) return null;
    for (const line of ['export function decodeFeed(payload) {', 'return {', 'updatedAt: Date.parse(payload.updatedAt),', 'stops: payload.stops.filter(hasPosition),', '};', '}', 'function hasPosition(stop) {', 'return Number.isFinite(stop.latitude) &&', 'Number.isFinite(stop.longitude);', '}']) {
      if (!service.expect(line, `“${line}”`)) return null;
    }
    service.end();
    return {path: literal(feedPath.match[1]), fallback: literal(fallback.match[1]), overlay, feed};
  }

  function frame(name, at, locals) { return {name, at, locals}; }

  function* freshness(model, {updatedAt, now}, caller) {
    const locals = {updatedAt, now, SECOND: model.seconds, STALE_AFTER: model.cutoff};
    yield [frame('freshnessLabel', model.missing, locals), caller];
    if (!Number.isFinite(updatedAt)) return literal(model.missing.match[1]);
    yield [frame('freshnessLabel', model.stale, locals), caller];
    if (compare[model.stale.match[1]](now - updatedAt, model.cutoff)) return literal(model.stale.match[2]);
    yield [frame('freshnessLabel', model.live, locals), caller];
    return literal(model.live.match[1]);
  }

  function* testProgram(model, tests, report) {
    for (const test of tests) {
      const locals = {updated: test.updated};
      yield [frame(test.name, test.start, locals)];
      const assertion = frame(test.name, test.check, locals);
      yield [assertion];
      const actual = yield* freshness(model, test, assertion);
      report({test, actual, ok: actual === test.expected});
    }
  }

  const replayTime = Date.UTC(2026, 0, 1, 8);
  const sampleStops = [
    {id: 'wk', name: ' West Quay ', platform: 'A', longitude: -123.12, latitude: 49.29, routes: ['Harbor']},
    {id: 'nf', name: 'North Ferry', platform: 'B', longitude: -123.14, latitude: 49.30, routes: ['Harbor', 'North']},
    {id: 'iw', name: 'Ironworks', platform: 'C', longitude: null, latitude: 49.28, routes: ['North']},
  ];
  const livePath = '/feeds/wayline.json';
  const cachePath = '/feeds/cached.json';

  function* replayProgram(model, replay, scenario, log) {
    const map = {markers: [], status: ''};
    const overlay = {now: replayTime, FEED_URL: replay.path, map};
    const root = index => frame('refreshOverlay', replay.overlay[index], overlay);
    const inset = {path: replay.path, FALLBACK_PATH: replay.fallback};
    const nested = index => [frame('readFeed', replay.feed[index], inset), root(0)];
    const get = path => {
      const ok = (path === livePath && scenario === 'live') || (path === cachePath && scenario !== 'offline');
      const status = ok ? 200 : path === livePath || path === cachePath ? 503 : 404;
      log(`GET ${path} → ${status} (local fixture)`);
      return {ok, status, url: path};
    };
    yield [root(0)];
    yield nested(0);
    inset.response = get(replay.path);
    yield nested(1);
    let served = inset.response;
    if (!inset.response.ok) {
      yield nested(2);
      inset.cached = get(replay.fallback);
      yield nested(3);
      if (!inset.cached.ok) {
        yield {frames: nested(3), exception: 'Feed unavailable'};
        return 1;
      }
      yield nested(4);
      served = inset.cached;
    }
    const age = served.url === cachePath ? 90_000 : 25_000;
    const feed = {updatedAt: replayTime - age, stops: sampleStops.filter(stop => Number.isFinite(stop.latitude) && Number.isFinite(stop.longitude))};
    overlay.feed = feed;
    yield [root(1)];
    overlay.status = yield* freshness(model, {updatedAt: feed.updatedAt, now: replayTime}, root(1));
    yield [root(2)];
    map.markers = feed.stops.map(stop => ({id: stop.id, title: stop.platform ? `${stop.name.trim()} · ${stop.platform}` : stop.name.trim(), position: [stop.longitude, stop.latitude], services: stop.routes}));
    yield [root(3)];
    map.status = overlay.status;
    yield [root(4)];
    log(`${map.status} · ${map.markers.length} markers (${map.markers.map(marker => marker.title).join(', ')})`);
    return 0;
  }

  function inspect(expression, locals) {
    const parts = expression.trim().split(/\s+-\s+/);
    const lookup = part => {
      if (!/^[A-Za-z_$][\w$]*(?:\.(?:[A-Za-z_$][\w$]*|\d+)|\[\d+\])*$/.test(part)) throw Error('Enter a local variable, property path, or a difference between numeric locals.');
      let value = locals;
      for (const key of part.replace(/\[(\d+)\]/g, '.$1').split('.')) {
        if (value == null || !Object.hasOwn(value, key)) throw Error(`Not available in the selected frame: ${part}`);
        value = value[key];
      }
      return value;
    };
    if (parts.length === 1) return lookup(parts[0]);
    if (parts.length === 2) {
      const left = lookup(parts[0]), right = lookup(parts[1]);
      if (typeof left === 'number' && typeof right === 'number') return left - right;
    }
    throw Error('Only numeric differences are supported.');
  }

  const api = window.editorWorkspace;
  const sources = Object.values(paths);
  const sourceSet = new Set(sources);
  const breakpointKey = (path, line) => `${path}:${line}`;
  const breakpoints = new Map();
  const views = new Map();
  const logs = {Wayline: [], Testing: []};
  const consoleEntries = [];
  const runs = [];
  const watches = new Set();
  const configs = {
    live: 'Replay overlay (live)',
    cache: 'Replay overlay (cache)',
    offline: 'Replay overlay (offline)',
    tests: 'Debug freshness tests',
  };
  let model, replay, tests, issues, testIssues, replayIssues, executable;
  let configuration = 'cache', stopOnEntry = true, uncaught = true;
  let session = null, lastLaunch = null, selectedFrame = 0, selectedRun = 0, outputChannel = 'Wayline';
  let generation = 0, testFilter = '', problemFilter = '', consoleFilter = '';
  let consoleDraft = '', consoleIndex = 0;
  const consoleHistory = [];

  function readWorkspace() {
    const buffers = Object.fromEntries(sources.map(path => [path, api.readFile(path)]));
    const modelIssues = [];
    testIssues = [];
    replayIssues = [];
    model = readStatus(buffers[paths.status], modelIssues);
    tests = readTests(buffers[paths.tests], testIssues);
    replay = readReplay(buffers, replayIssues);
    testIssues.unshift(...modelIssues);
    replayIssues.unshift(...modelIssues);
    issues = [...modelIssues, ...testIssues.slice(modelIssues.length), ...replayIssues.slice(modelIssues.length)];
    if (buffers[paths.package] !== undefined) {
      try { JSON.parse(buffers[paths.package]); }
      catch (error) {
        const position = /position (\d+)/.exec(error.message)?.[1];
        const prefix = buffers[paths.package].slice(0, Number(position ?? 0)).split('\n');
        issues.push({path: paths.package, line: prefix.length, column: prefix.at(-1).length + 1, message: error.message});
      }
    }
    const lines = [...(model ? [model.missing, model.stale, model.live] : []),
      ...tests.flatMap(test => [test.start, test.check]), ...(replay ? [...replay.overlay, ...replay.feed] : [])];
    executable = new Set(lines.map(({path, line}) => breakpointKey(path, line)));
  }

  function append(entries, text, type = '', at = null) {
    if (entries.length === 250) entries.shift();
    entries.push({text, type, at});
  }

  function showOutput(channel) {
    outputChannel = channel;
    api.showPanel('output');
    draw('output');
  }

  function refresh() {
    for (const id of views.keys()) draw(id);
    api.refreshGutter();
  }

  function jump(at) {
    if (api.readFile(at.path) !== undefined) api.jump(at.path, at.line, at.column ?? 1);
  }

  function updateBreakpoint(path, line) {
    if (!sourceSet.has(path) || !path.endsWith('.js')) return;
    const key = breakpointKey(path, line);
    if (!breakpoints.delete(key)) breakpoints.set(key, {path, line, enabled: true});
    refresh();
  }

  function pausedFrames() { return session?.frames ?? []; }

  function finishTests(results) {
    if (!results.length) return;
    const passed = results.filter(result => result.ok).length;
    selectedRun = 0;
    runs.unshift({results, generation, passed});
    if (runs.length > 10) runs.pop();
    for (const {test, ok, actual} of results) {
      append(logs.Testing, `${ok ? 'PASS' : 'FAIL'} ${test.name}${ok ? '' : ` · expected ${valueText(test.expected)}, received ${valueText(actual)}`}`, ok ? 'success' : 'error', test.check);
    }
    append(logs.Testing, `${passed}/${results.length} passed.`);
  }

  function testSelection(id) { return id === null ? tests : tests.filter(test => test.id === id); }

  function runTests(id = null) {
    const selected = testSelection(id);
    if (testIssues.length || !selected.length) {
      const issue = testIssues[0];
      append(logs.Testing, issue?.message ?? 'No tests were found.', issue ? 'error' : '', issue);
      if (issue) api.showPanel('problems');
      else showOutput('Testing');
    } else {
      const results = [];
      for (const _ of testProgram(model, selected, result => results.push(result))) { /* consume the same statements as the debugger */ }
      finishTests(results);
      api.showPanel('test-results');
    }
    refresh();
  }

  function launch({target = configuration, id = null, debug = true, entry = stopOnEntry} = {}) {
    if (session) endSession('Stopped.');
    const testing = target === 'tests';
    const selected = testing ? testSelection(id) : [];
    lastLaunch = {target, id, debug, entry};
    const invalid = (testing ? testIssues : replayIssues)[0];
    const channel = testing ? logs.Testing : logs.Wayline;
    const tell = (text, type, at) => {
      append(channel, text, type, at);
      if (debug) append(consoleEntries, text, type, at);
    };
    if (invalid || (testing && !selected.length)) {
      tell(invalid?.message ?? 'No tests were found.', invalid ? 'error' : '', invalid);
      if (invalid) api.showPanel('problems');
      else if (debug) api.showPanel('debug-console');
      else showOutput('Testing');
      refresh();
      return;
    }
    const results = [];
    const report = result => {
      results.push(result);
      if (!debug) return;
      const {test, ok, actual} = result;
      append(consoleEntries, ok ? `PASS ${test.name}` :
        `FAIL ${test.name} · expected ${valueText(test.expected)}, received ${valueText(actual)}`, ok ? 'success' : 'error', test.check);
    };
    const program = testing ? testProgram(model, selected, report) : replayProgram(model, replay, target, tell);
    session = {target, program, tell, results, debug, frames: [], reason: ''};
    tell(`Starting ${configs[target]}.`);
    if (debug) {
      api.showActivity('debug');
      api.showPanel('debug-console');
    } else showOutput(testing ? 'Testing' : 'Wayline');
    advance(debug && entry ? 'entry' : 'continue', false);
  }

  function endSession(message) {
    const current = session;
    session = null;
    if (current.target === 'tests') finishTests(current.results);
    current.tell(message);
  }

  function advance(action, stepped = true) {
    const current = session;
    if (!current) return;
    const depth = current.frames.length;
    let next;
    while (!(next = current.program.next()).done) {
      const tick = next.value;
      const {frames, exception} = Array.isArray(tick) ? {frames: tick} : tick;
      const at = frames[0].at;
      const breakpoint = !exception && breakpoints.get(breakpointKey(at.path, at.line))?.enabled;
      if (exception) current.tell(`Uncaught Error: ${exception}`, 'error', at);
      const pauseReason = exception ? (uncaught ? `Paused on exception: ${exception}` : '') :
        breakpoint ? 'Paused on breakpoint' :
        action === 'entry' ? 'Paused on entry' :
        action === 'into' || (action === 'over' && frames.length <= depth) || (action === 'out' && frames.length < depth) ? 'Paused on step' : '';
      if (current.debug && pauseReason) {
        current.frames = frames;
        current.reason = pauseReason;
        selectedFrame = 0;
        if (!exception && (breakpoint || !stepped)) append(consoleEntries, `${pauseReason} · ${location(at)}`, '', at);
        jump(at);
        refresh();
        return;
      }
    }
    endSession(next.value === 1 ? 'Exited with code 1.' : 'Finished.');
    refresh();
  }

  function node(tag, className = '', text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function button(title, text, run, className = 'ew-rt-icon') {
    const element = node('button', className, text);
    element.type = 'button';
    element.title = title;
    element.setAttribute('aria-label', title);
    element.onclick = run;
    return element;
  }

  function link(at, text, className = 'ew-rt-row') {
    const missing = api.readFile(at.path) === undefined;
    const target = button(missing ? `File no longer exists: ${at.path}` : `Go to ${at.path}:${at.line}`, text, () => jump(at), className);
    target.disabled = missing;
    return target;
  }

  function line(text, className = '') { return node('div', `ew-rt-message ${className}`, text); }

  function select(name, items, selected, change) {
    const field = node('select');
    field.setAttribute('aria-label', name);
    for (const [value, text] of Object.entries(items)) {
      const option = node('option', '', text);
      option.value = value;
      field.append(option);
    }
    field.value = selected;
    field.onchange = () => change(field.value);
    return field;
  }

  function checkbox(text, checked, change) {
    const row = node('label', 'ew-rt-check');
    const box = node('input');
    box.type = 'checkbox';
    box.checked = checked;
    box.setAttribute('aria-label', text);
    box.onchange = () => change(box.checked);
    row.append(box, document.createTextNode(text));
    return row;
  }

  function field(name, placeholder, value, change, type = 'search') {
    const input = node('input');
    input.type = type;
    input.setAttribute('aria-label', name);
    input.placeholder = placeholder;
    input.value = value;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.oninput = () => change(input.value);
    return input;
  }

  const expanded = new Map();
  function section(title, content, actions = []) {
    const container = node('section', 'ew-rt-section');
    const header = node('div', 'ew-rt-header');
    const toggle = button(title, '', () => {
      expanded.set(title, content.hidden);
      sync(content.hidden);
    }, 'ew-rt-caption');
    function sync(open) {
      toggle.setAttribute('aria-expanded', open);
      toggle.textContent = `${open ? '⌄' : '›'}  ${title}`;
      content.hidden = !open;
    }
    sync(expanded.get(title) ?? true);
    header.append(toggle, ...actions);
    container.append(header, content);
    return container;
  }

  function stackRow(text, detail, at) {
    const row = link(at, '');
    row.append(node('span', 'ew-rt-ellipsis', text), node('span', 'ew-rt-location', detail));
    row.setAttribute('aria-label', `${text}, ${at.path}:${at.line}`);
    return row;
  }

  function variable(key, value) {
    if (!value || typeof value !== 'object') {
      const row = node('div', 'ew-rt-variable');
      row.append(node('span', 'ew-rt-var-name', `${key}: `), node('span', 'ew-rt-value', valueText(value)));
      return row;
    }
    const group = node('details', 'ew-rt-variable');
    group.append(node('summary', 'ew-rt-var-name', `${key}: ${Array.isArray(value) ? `Array(${value.length})` : 'Object'}`));
    for (const [childKey, childValue] of Object.entries(value)) group.append(variable(childKey, childValue));
    return group;
  }

  function variables(locals) {
    if (!locals) return line('Not paused');
    const group = node('details', 'ew-rt-variable-list');
    group.open = expanded.get('Local') ?? true;
    group.ontoggle = () => { if (group.isConnected) expanded.set('Local', group.open); };
    group.append(node('summary', '', 'Local'));
    for (const [key, value] of Object.entries(locals)) group.append(variable(key, value));
    return group;
  }

  let watchDraft = null;
  function watchList(locals) {
    const watch = node('div');
    if (watchDraft !== null) {
      const form = node('form', 'ew-rt-toolbar');
      const close = () => {
        watchDraft = null;
        draw('debug');
        views.get('debug').querySelector('[aria-label="Add Watch Expression"]').focus();
      };
      const expression = field('Watch expression', 'Enter expression', watchDraft, value => { watchDraft = value; }, 'text');
      expression.onkeydown = event => {
        if (event.key === 'Escape' && !event.isComposing) { event.preventDefault(); close(); }
      };
      form.append(expression, button('Cancel Add Watch', '×', close));
      form.onsubmit = event => {
        event.preventDefault();
        if (watchDraft.trim()) watches.add(watchDraft.trim());
        close();
      };
      watch.append(form);
    }
    if (!watches.size && watchDraft === null) watch.append(line('No watch expressions'));
    for (const expression of watches) {
      const row = node('div', 'ew-rt-between ew-rt-watch');
      let value = 'Not paused';
      if (locals) {
        try { value = valueText(inspect(expression, locals)); }
        catch (error) { value = error.message; }
      }
      row.append(node('span', 'ew-rt-ellipsis', `${expression}: ${value}`), button(`Remove watch ${expression}`, '×', () => {
        watches.delete(expression);
        draw('debug');
      }));
      row.title = value;
      watch.append(row);
    }
    return watch;
  }

  function stop() { endSession('Stopped.'); refresh(); }
  function restart() { launch(lastLaunch); }
  function start() { session ? advance('continue') : launch(); }

  function debugView() {
    const root = node('div');
    const launchBar = node('div', 'ew-rt-toolbar');
    root.append(launchBar);
    if (!session) {
      launchBar.append(button('Start Debugging (F5)', '▷', start, 'ew-rt-icon ew-rt-success'),
        select('Launch configuration', configs, configuration, value => { configuration = value; }));
      const actions = node('div', 'ew-rt-launch');
      actions.append(button('Run and Debug', 'Run and Debug', start, 'ew-rt-primary'),
        checkbox('Stop on entry', stopOnEntry, value => { stopOnEntry = value; }),
        line('Wayline replay uses local fixture responses. Set a breakpoint in the editor margin or press F9.'));
      root.append(actions);
    } else {
      for (const [title, glyph, run, color] of [
        ['Continue (F5)', '▷', start, 'success'],
        ['Step Over (F10)', '↷', () => advance('over'), 'step'],
        ['Step Into (F11)', '↓', () => advance('into'), 'step'],
        ['Step Out (Shift+F11)', '↑', () => advance('out'), 'step'],
        ['Restart Debugging', '⟳', restart, 'success'],
        ['Stop Debugging (Shift+F5)', '□', stop, 'error'],
      ]) launchBar.append(button(title, glyph, run, `ew-rt-icon ew-rt-${color}`));
      launchBar.setAttribute('role', 'group');
      launchBar.setAttribute('aria-label', 'Debug controls');
      const frames = pausedFrames();
      const locals = frames[selectedFrame]?.locals;
      const stack = node('div');
      const state = line(configs[session.target], 'ew-rt-session');
      state.append(node('small', '', session.reason));
      state.setAttribute('role', 'status');
      stack.append(state);
      frames.forEach((entry, index) => {
        const row = stackRow(entry.name, location(entry.at), entry.at);
        row.setAttribute('aria-current', String(selectedFrame === index));
        row.onclick = () => { selectedFrame = index; jump(entry.at); draw('debug'); };
        stack.append(row);
      });
      root.append(section('Variables', variables(locals)),
        section('Watch', watchList(locals), [button('Add Watch Expression', '+', () => {
          watchDraft ??= '';
          expanded.set('Watch', true);
          draw('debug');
          views.get('debug').querySelector('[aria-label=\"Watch expression\"]').focus();
        })]), section('Call Stack', stack));
    }
    const stops = node('div', 'ew-rt-breakpoints');
    stops.append(checkbox('Uncaught Exceptions', uncaught, value => { uncaught = value; }));
    for (const [key, at] of breakpoints) {
      const valid = executable.has(key);
      const group = node('div', 'ew-rt-between');
      const icon = node('span', `ew-rt-breakpoint ${valid && at.enabled ? 'ew-rt-error' : ''}`, valid ? '●' : '○');
      icon.title = valid ? 'Breakpoint' : 'No supported statement on this line';
      const enabled = checkbox('', at.enabled, value => { at.enabled = value; refresh(); });
      enabled.firstChild.setAttribute('aria-label', `Enable breakpoint at ${at.path}:${at.line}`);
      const file = stackRow(label(at.path), String(at.line), at);
      group.append(icon, enabled, file, button(`Remove breakpoint at ${location(at)}`, '×', () => {
        breakpoints.delete(key);
        refresh();
      }));
      stops.append(group);
    }
    root.append(section('Breakpoints', stops, breakpoints.size ? [button('Remove All Breakpoints', '×', () => {
      breakpoints.clear();
      refresh();
    })] : []));
    return root;
  }

  const marks = {passed: ['✓', 'success'], failed: ['⊗', 'error'], stale: ['◌', ''], unrun: ['○', '']};
  function testState(test) {
    for (const run of runs) {
      const result = run.results.find(item => item.test.id === test.id);
      if (result) return run.generation === generation ? (result.ok ? 'passed' : 'failed') : 'stale';
    }
    return 'unrun';
  }

  function testingView() {
    const body = node('div');
    const results = node('div');
    const toolbar = node('div', 'ew-rt-toolbar');
    toolbar.append(field('Filter tests', 'Filter (text, @failed, @passed)', testFilter, value => {
      testFilter = value;
      listTests();
    }));
    const tools = [button('Refresh Tests', '⟳', () => { readWorkspace(); refresh(); }),
      button('Run All Tests', '▷', () => runTests()),
      button('Debug All Tests', '▷·', () => launch({target: 'tests', entry: true})),
      button('Show Test Results', '▤', () => api.showPanel('test-results'))];
    function listTests() {
      results.replaceChildren();
      const terms = testFilter.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
      const visible = tests.filter(test => terms.every(term => term.startsWith('@') ? testState(test) === term.slice(1) : `${test.name} ${paths.tests}`.toLocaleLowerCase().includes(term)));
      if (testIssues.length) {
        const error = testIssues[0];
        results.append(link(error, error.message, 'ew-rt-row ew-rt-error ew-rt-wrap'));
      }
      if (!visible.length) {
        results.append(line(tests.length ? 'No tests match the filter.' : 'No tests found.'));
        return;
      }
      if (runs.length) {
        const {passed, results: recent, generation: runGeneration} = runs[0];
        const summary = line(`${passed}/${recent.length} passed${generation !== runGeneration ? ' · Rerun after changes' : ''}`);
        summary.setAttribute('role', 'status');
        results.append(summary);
      }
      const tree = node('details', 'ew-rt-test-tree');
      tree.open = expanded.get(paths.tests) ?? true;
      tree.ontoggle = () => { if (tree.isConnected) expanded.set(paths.tests, tree.open); };
      tree.append(node('summary', '', '▧  test/status.test.js'));
      for (const test of visible) {
        const state = testState(test);
        const [glyph, color] = marks[state];
        const row = node('div', 'ew-rt-between ew-rt-test-row');
        const name = link(test.check, '', 'ew-rt-row');
        name.setAttribute('aria-label', `${test.name} · ${state} · Go to test`);
        name.title = `${test.name} · ${state}`;
        name.append(node('span', `ew-rt-test-mark ew-rt-${color}`, glyph), node('span', 'ew-rt-ellipsis', test.name));
        row.append(name, button(`Run test: ${test.name}`, '▷', () => runTests(test.id)),
          button(`Debug test: ${test.name}`, '▷·', () => launch({target: 'tests', id: test.id, entry: true})));
        tree.append(row);
      }
      results.append(tree);
    }
    body.append(toolbar, results);
    listTests();
    return section('Test Explorer', body, tools);
  }

  function testResults() {
    const root = node('div', 'ew-rt-panel');
    if (!runs.length) {
      root.append(line('No test results yet.'), button('Run All Tests', 'Run All Tests', () => runTests(), 'ew-rt-panel-action'));
      return root;
    }
    const run = runs[selectedRun];
    const toolbar = node('div', 'ew-rt-toolbar');
    toolbar.append(select('Test run', runs.map(({passed, results}, index) => `${index === 0 ? 'Latest run' : `Earlier run ${index}`} — ${passed}/${results.length} passed`),
      String(selectedRun), index => { selectedRun = Number(index); draw('test-results'); }),
    button('Rerun All Tests', '▷', () => runTests()), button('Show Testing Output', '▤', () => showOutput('Testing')));
    root.append(toolbar);
    if (run.generation !== generation) root.append(line('The test or source buffer has changed since this run.'));
    const list = node('div', 'ew-rt-scroll');
    for (const {test, actual, ok} of run.results) {
      const row = stackRow(`${ok ? '✓  PASS' : '⊗  FAIL'}  ${test.name}`, location(test.check), test.check);
      row.classList.add(ok ? 'ew-rt-success' : 'ew-rt-error');
      list.append(row);
      if (!ok) {
        list.append(line(`Expected: ${valueText(test.expected)}\nReceived: ${valueText(actual)}`, 'ew-rt-assertion'),
          link(model?.stale ?? {path: paths.status, line: 1}, 'Open freshnessLabel', 'ew-rt-panel-action'));
      }
    }
    root.append(list);
    return root;
  }

  function problemsView() {
    const root = node('div', 'ew-rt-panel');
    const toolbar = node('div', 'ew-rt-toolbar');
    const list = node('div', 'ew-rt-scroll');
    function renderProblems() {
      list.replaceChildren();
      const term = problemFilter.toLocaleLowerCase();
      const visible = issues.filter(issue => `${issue.path} ${issue.message}`.toLocaleLowerCase().includes(term));
      if (!visible.length) {
        list.append(line(issues.length ? 'No problems match the filter.' : 'No problems have been detected in the workspace.'));
        return;
      }
      const byFile = new Map();
      for (const issue of visible) {
        if (!byFile.has(issue.path)) byFile.set(issue.path, []);
        byFile.get(issue.path).push(issue);
      }
      for (const [path, group] of byFile) {
        list.append(line(`${label(path)}  ${path.slice(0, Math.max(0, path.lastIndexOf('/')))}  ${group.length}`, 'ew-rt-problem-file'));
        for (const issue of group) {
          list.append(stackRow(`⊗  ${issue.message}`, `[Ln ${issue.line}, Col ${issue.column}]`, issue));
        }
      }
    }
    toolbar.append(field('Filter problems', 'Filter by message or file', problemFilter, value => { problemFilter = value; renderProblems(); }),
      node('span', 'ew-rt-location', `${issues.length} ${issues.length === 1 ? 'problem' : 'problems'}`));
    renderProblems();
    root.append(toolbar, list);
    return root;
  }

  function renderLog(target, entries, empty, filter = '') {
    target.replaceChildren();
    const visible = entries.filter(entry => entry.text.toLocaleLowerCase().includes(filter.toLocaleLowerCase()));
    if (!visible.length) target.append(line(entries.length ? 'No matching messages.' : empty));
    for (const {text, type, at} of visible) {
      const message = line(text, `ew-rt-log-entry ew-rt-${type}`);
      if (at) message.append(link(at, location(at), 'ew-rt-source-link'));
      target.append(message);
    }
    target.scrollTop = target.scrollHeight;
  }

  function outputView() {
    const root = node('div', 'ew-rt-panel');
    const toolbar = node('div', 'ew-rt-toolbar');
    const list = node('div', 'ew-rt-scroll ew-rt-log');
    toolbar.append(select('Output channel', {Wayline: 'Wayline', Testing: 'Testing'}, outputChannel, value => {
      outputChannel = value;
      showLog();
    }), button('Clear Output', '≡×', () => {
      logs[outputChannel].length = 0;
      showLog();
    }));
    function showLog() { renderLog(list, logs[outputChannel], 'No output in this channel.'); }
    root.append(toolbar, list);
    showLog();
    return root;
  }

  function consoleView() {
    const root = node('div', 'ew-rt-panel');
    const toolbar = node('div', 'ew-rt-toolbar');
    const list = node('div', 'ew-rt-scroll ew-rt-log');
    list.setAttribute('role', 'log');
    function showLog() { renderLog(list, consoleEntries, 'Start debugging to see console output.', consoleFilter); }
    toolbar.append(field('Filter debug console', 'Filter console output', consoleFilter, value => { consoleFilter = value; showLog(); }),
      button('Clear Debug Console', '≡×', () => { consoleEntries.length = 0; showLog(); }));
    const form = node('form', 'ew-rt-repl');
    const input = field('Debug console expression', 'Inspect a local (e.g. updatedAt, now - updatedAt)', consoleDraft, value => { consoleDraft = value; }, 'text');
    const prefix = node('span', '', '›');
    prefix.setAttribute('aria-hidden', 'true');
    form.append(prefix, input);
    input.onkeydown = event => {
      if (event.isComposing || !['ArrowUp', 'ArrowDown'].includes(event.key) || !consoleHistory.length) return;
      event.preventDefault();
      consoleIndex = Math.min(consoleHistory.length, Math.max(0, consoleIndex + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = consoleHistory[consoleIndex] ?? consoleDraft;
    };
    form.onsubmit = event => {
      event.preventDefault();
      const expression = input.value.trim();
      if (!expression) return;
      if (consoleHistory.at(-1) !== expression) consoleHistory.push(expression);
      consoleIndex = consoleHistory.length;
      consoleDraft = input.value = '';
      append(consoleEntries, `› ${expression}`);
      const current = pausedFrames()[selectedFrame];
      if (!current) append(consoleEntries, 'Pause a debug session before inspecting locals.', 'error');
      else {
        try { append(consoleEntries, valueText(inspect(expression, current.locals)), 'step'); }
        catch (error) { append(consoleEntries, error.message, 'error'); }
      }
      showLog();
    };
    root.append(toolbar, list, form);
    showLog();
    return root;
  }

  const render = {
    debug: debugView, testing: testingView, problems: problemsView,
    output: outputView, 'test-results': testResults, 'debug-console': consoleView,
  };

  function draw(id) {
    const target = views.get(id);
    if (!target) return;
    const focus = target.contains(document.activeElement) ? document.activeElement : null;
    const title = focus?.getAttribute('aria-label');
    const scroll = target.querySelector('.ew-rt-scroll')?.scrollTop;
    target.replaceChildren(render[id]());
    const list = target.querySelector('.ew-rt-scroll');
    if (list) list.scrollTop = id === 'output' || id === 'debug-console' ? list.scrollHeight : (scroll ?? 0);
    if (title) {
      const replacement = [...target.querySelectorAll('[aria-label]')].find(element => element.getAttribute('aria-label') === title);
      replacement?.focus({preventScroll: true});
    }
  }

  function mount(id) {
    return target => {
      views.set(id, target);
      target.classList.add('ew-runtime');
      draw(id);
    };
  }

  readWorkspace();
  api.registerActivity({id: 'debug', label: 'Run and Debug', icon: '▷', mount: mount('debug')});
  api.registerActivity({id: 'testing', label: 'Testing', icon: '⚗', mount: mount('testing')});
  for (const [id, name] of [['problems', 'Problems'], ['output', 'Output'], ['debug-console', 'Debug Console'], ['test-results', 'Test Results']]) {
    api.registerPanel({id, label: name, mount: mount(id)});
  }
  const toggleAtCursor = () => {
    const at = api.getActiveLocation();
    if (at) updateBreakpoint(at.path, at.line);
  };
  const activeSession = () => Boolean(session?.frames.length);
  const into = () => advance('into'), over = () => advance('over'), out = () => advance('out');
  const showDebug = () => api.showActivity('debug'), showConsole = () => api.showPanel('debug-console');
  const runWithoutDebugging = () => launch({debug: false});
  const debugAll = () => launch({target: 'tests', entry: true});
  for (const [id, title, run, when] of [
    ['workbench.view.debug', 'View: Show Run and Debug', showDebug],
    ['workbench.view.testing', 'Testing: Focus on Test Explorer View', () => api.showActivity('testing')],
    ['workbench.actions.view.problems', 'View: Problems', () => api.showPanel('problems')],
    ['workbench.action.output.toggleOutput', 'View: Output', () => api.showPanel('output')],
    ['workbench.debug.action.toggleRepl', 'View: Debug Console', showConsole],
    ['testing.showResults', 'Testing: Show Test Results', () => api.showPanel('test-results')],
    ['testing.runAll', 'Test: Run All Tests', () => runTests()],
    ['testing.debugAll', 'Test: Debug All Tests', debugAll],
    ['workbench.action.debug.start', 'Debug: Start Debugging', start, () => !session],
    ['workbench.action.debug.run', 'Debug: Run Without Debugging', runWithoutDebugging, () => !session],
    ['workbench.action.debug.toggleBreakpoint', 'Debug: Toggle Breakpoint', toggleAtCursor],
    ['workbench.action.debug.continue', 'Debug: Continue', start, activeSession],
    ['workbench.action.debug.stepOver', 'Debug: Step Over', over, activeSession],
    ['workbench.action.debug.stepInto', 'Debug: Step Into', into, activeSession],
    ['workbench.action.debug.stepOut', 'Debug: Step Out', out, activeSession],
    ['workbench.action.debug.restart', 'Debug: Restart', restart, activeSession],
    ['workbench.action.debug.stop', 'Debug: Stop', stop, activeSession],
  ]) api.registerCommand({id, label: title, run, when});

  api.registerGutter({
    toggle: updateBreakpoint,
    mark(path, line) {
      const key = breakpointKey(path, line);
      const at = pausedFrames()[0]?.at;
      const marks = [];
      if (breakpoints.get(key)?.enabled && executable.has(key)) marks.push('breakpoint');
      if (at?.path === path && at.line === line) marks.push('execution');
      return marks.join(' ');
    },
  });
  function updateSources(changedPaths) {
    if (!changedPaths.some(path => sourceSet.has(path))) return;
    const testChanged = changedPaths.some(path => path === paths.status || path === paths.tests);
    const replayChanged = changedPaths.some(path => sourceSet.has(path) && path !== paths.package && path !== paths.tests);
    if (session && (session.target === 'tests' ? testChanged : replayChanged)) {
      endSession('Source changed. Restart to debug the current buffer.');
    }
    if (testChanged) generation++;
    readWorkspace();
    refresh();
  }
  api.onBufferChange(({path}) => updateSources([path]));
  api.onFilesChange(({paths}) => updateSources(paths));

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.repeat || document.querySelector('dialog[open]')) return;
    const {key, shiftKey: shift, metaKey: meta, ctrlKey: ctrl, altKey: alt} = event;
    if (alt) return;
    let run;
    if ((meta || ctrl) && shift && key.toLowerCase() === 'd') run = showDebug;
    if ((meta || ctrl) && shift && key.toLowerCase() === 'y') run = showConsole;
    if (key === 'F5') {
      if ((meta || ctrl) && shift && session) run = restart;
      else if (shift && session) run = stop;
      else if (!shift && ctrl && !meta && !session) run = runWithoutDebugging;
      else if (!shift && !meta && !ctrl) run = start;
    }
    if (!meta && !ctrl && !shift && key === 'F9') run = toggleAtCursor;
    if (!meta && !ctrl && key === 'F10' && !shift && session) run = over;
    if (!meta && !ctrl && key === 'F11' && session) run = shift ? out : into;
    if (run) { event.preventDefault(); run(); }
  });
})();