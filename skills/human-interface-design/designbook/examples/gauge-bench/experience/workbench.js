(() => {
  const $ = id => document.getElementById(id);
  const M = GaugeRoutine;
  const canvas = $('model'), ctx = canvas.getContext('2d');
  const fixtures = GaugeCAD.fixtures;
  const documents = Object.keys(M.sampleNames).map(fixture => M.create(M.sampleNames[fixture], fixture, true));
  const sampleDocs = [...documents];
  let doc = documents[0], hover = null, projection = null, drag = null, dialogMode = null;
  const fixture = () => fixtures[doc.state.fixture];
  const view = () => doc.view;
  const fmt = value => value == null ? '—' : value.toFixed(3);
  const point = xyz => xyz ? `<${xyz.map(fmt).join(', ')}>` : '—';
  const transform = (frame, xyz) => frame ? GaugeFrames.transform(frame, xyz) : null;
  const typeName = feature => ({plane: 'Plane', line: 'Line', circle: 'Circle'})[M.kind(feature)];
  const frameOptions = [['A1 · CAD origin', 'A1'], ['A2 · Fixture offset', 'A2'], ['A3 · Measured datum', 'A3']];
  const message = text => { $('status').textContent = text; };
  const node = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  function options(element, items, value) {
    element.replaceChildren(...items.map(([label, key]) => new Option(label, key)));
    element.value = value ?? '';
  }
  const probeOptions = Object.entries(GaugeMetrology.probes).map(([key, probe]) => [`${key} · ${probe.name}`, key]);
  for (const id of ['draft-probe', 'setup-probe']) options($(id), probeOptions);
  for (const id of ['draft-alignment', 'setup-alignment']) options($(id), frameOptions, 'A1');
  options($('file-fixture'), Object.entries(fixtures).map(([key, model]) => [model.name, key]));

  function paint() {
    if (view().area !== 'program' || !canvas.clientWidth || !canvas.clientHeight) return;
    const width = canvas.clientWidth, height = canvas.clientHeight, scale = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
      canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const {pose, selected} = view();
    projection = fixture().project(width, height, pose);
    fixture().draw(ctx, width, height, projection, {selected, hover, actual: M.actual(doc, selected), programmed: doc.state.commands.map(c => c.id)});
    $('pose').textContent = `Az ${pose.azimuth}° / El ${pose.elevation}° · ${Math.round(pose.zoom * 100)}%`;
  }

  function renderTabs() {
    $('title-file').textContent = `${doc.name}${doc.state !== doc.saved ? ' *' : ''}`;
    for (const [id, labels] of [['documents', false], ['window-menu', true]]) {
      const strip = $(id);
      for (const item of documents) {
        let button = strip.querySelector(`[data-document="${item.key}"]`);
        if (!button) {
          button = node('button');
          button.dataset.document = item.key;
          strip.append(button);
        }
        button.textContent = item.name + (item.state !== item.saved ? ' *' : '') + (labels && item.view.draft ? ' · draft' : '');
        if (item === doc) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      }
    }
    document.querySelectorAll('.workspaces button').forEach(button => {
      if (button.dataset.view === view().area) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-do="undo"]').forEach(button => {button.disabled = !doc.past.length;});
    document.querySelectorAll('[data-do="redo"]').forEach(button => {button.disabled = !doc.future.length;});
  }

  function renderCommands() {
    const box = $('commands'), scroll = box.scrollTop;
    const {setup, commands} = doc.state;
    const datum = doc.state.datum;
    const header = node('pre', `UNITS/MM\nLOADPROBE/${setup.probe}\nALIGNMENT/RECALL,${setup.alignment}${datum ? `\nALIGNMENT/A3,LEVEL=${datum.plane},CLOCK=${datum.line},ORIGIN=${datum.origin}` : ''}\nWORKPLANE/ZPLUS`);
    const list = commands.map(command => {
      const feature = M.featureById(doc.state.fixture, command.id);
      const actual = M.actual(doc, command.id);
      const type = typeName(feature).toUpperCase(), isCircle = type === 'CIRCLE';
      const frame = M.frame(doc, command.alignment);
      const [x, y] = feature.center ?? [feature.x, feature.y];
      const nominalCenter = transform(frame, [x, y, -command.depth]);
      const metric = M.metric(feature);
      const nominal = isCircle ? `Ø${fmt(M.nominal(feature))}` : `${metric.label} ${fmt(M.nominal(feature))}`;
      const value = actual ? `${point(transform(frame, actual.center))}, ${metric.label} ${fmt(actual[metric.key])}` : 'NOT RUN';
      const line = view().mode === 'summary'
        ? `${command.id}  ${type}  ${nominal}  ${actual ? 'MEASURED' : 'NOT RUN'}`
        : `${command.id} = FEAT/${type}${isCircle ? ',INNER' : ''}\nTHEO/${point(nominalCenter)}, ${nominal}\nACTL/${value}\nMEAS/${type},${command.count},${command.probe},${command.alignment}${command.sites ? `\nCONTACTS/${command.sites.map(i => i + 1).join(',')}` : ''}`;
      const button = node('button', line, 'command-line');
      button.dataset.command = command.id;
      button.setAttribute('aria-pressed', String(view().selected === command.id));
      return button;
    });
    box.replaceChildren(header, ...list, node('pre', 'END ROUTINE', 'command-end'));
    box.scrollTop = scroll;
    $('routine-mode').textContent = view().mode === 'command' ? 'Command Mode' : 'Summary Mode';
    $('command-count').textContent = `${commands.length} ${commands.length === 1 ? 'command' : 'commands'}`;
    $('run-label').textContent = doc.run ? `Last run #${doc.run.number}` : 'No execution';
  }

  function renderFeature() {
    const {selected, draft} = view();
    const model = fixture();
    $('cad-name').textContent = model.filename;
    const feature = selected && M.featureById(doc.state.fixture, selected);
    const type = feature && M.kind(feature);
    const programmed = doc.state.commands.find(c => c.id === selected);
    $('selection').textContent = selected ? `${selected} · ${M.actual(doc, selected) ? 'Measured' : programmed ? 'Programmed' : type === 'circle' ? 'CAD aperture' : `CAD ${type}`}` : 'No feature selected';
    options($('feature'), [['Select CAD target…', ''], ...model.features.map(f => [`${f.id} · ${typeName(f)}`, f.id])], selected);
    $('feature-nominal').textContent = !feature ? 'Pick a bore, datum face or edge in the model or list.' : type === 'circle'
      ? `Nominal Ø ${fmt(M.nominal(feature))} mm` : `Nominal ${M.metric(feature).label.toLowerCase()} ${fmt(M.nominal(feature))} mm`;
    const config = draft ?? programmed ?? {...M.defaults, ...doc.state.setup};
    $('draft-depth').setCustomValidity('');
    $('draft-probe').value = config.probe;
    $('draft-count').value = config.count;
    $('draft-depth').value = config.depth;
    $('draft-sites').value = config.sitesText ?? config.sites?.map(site => site + 1).join(', ') ?? '';
    $('draft-sites').setCustomValidity('');
    $('draft-alignment').value = config.alignment;
    $('depth-row').hidden = type === 'plane';
    $('sites-row').hidden = !type || type === 'circle';
    $('sites-hint').textContent = feature?.sites ? `1–${feature.sites.length}, comma-separated. Blank uses evenly spaced sites.` : '';
    for (const id of ['draft-probe', 'draft-count', 'draft-alignment', 'commit-feature']) $(id).disabled = !draft;
    $('draft-depth').disabled = !draft || type === 'plane';
    $('draft-sites').disabled = !draft || !feature?.sites;
    $('cancel-feature').disabled = !draft;
    $('commit-feature').textContent = programmed ? 'Update command' : 'Create';
    $('feature-heading').textContent = selected ? `Measured ${typeName(feature)} [${selected}]${draft ? ' · Draft' : ''}` : 'Measured Feature';
  }

  function renderSetup() {
    $('setup-probe').value = doc.state.setup.probe;
    $('setup-alignment').value = doc.state.setup.alignment;
    alignmentText();
    const circles = doc.state.commands.filter(c => M.kind(M.featureById(doc.state.fixture, c.id)) === 'circle');
    const origin = view().datumOrigin ?? doc.state.datum?.origin ?? circles[0]?.id;
    options($('datum-origin'), circles.length ? circles.map(c => [c.id, c.id]) : [['No programmed circles', '']], origin);
    $('datum-origin').disabled = !circles.length;
    const frame = M.frame(doc, 'A3');
    const sources = doc.state.datum;
    const fromOlderRun = sources && Object.values(sources).some(id => !M.actual(doc, id));
    $('datum-status').textContent = frame ? `A3 from ${sources.plane}, ${sources.line}, ${sources.origin} · run #${doc.run.number}${fromOlderRun ? ' · source edit not run; previous frame retained' : ''}`
      : 'A3 not built. Program and run a plane, line and origin circle first.';
    $('datum-axes').textContent = frame ? `Origin ${point(frame.origin)} mm\n${frame.axes.map((axis, i) => `${'XYZ'[i]} ${point(axis)}`).join('\n')}` : 'No measured frame';
  }
  function alignmentText() {
    const name = $('setup-alignment').value, frame = M.frame(doc, name);
    $('alignment-origin').textContent = `${GaugeFrames.describe(name)} · ${frame ? `CAD origin ${point(frame.origin)} mm` : 'Build A3 first'}`;
  }

  function choices(id, preferred) {
    const items = doc.state.commands.map(c => [`${c.id} · ${M.metric(M.featureById(doc.state.fixture, c.id)).label}`, c.id]);
    const value = items.some(([, key]) => key === preferred) ? preferred : items[0]?.[1];
    options($(id), items.length ? items : [['No measured features', '']], value ?? '');
    $(id).disabled = !items.length;
    return value;
  }

  function deviationScale(row) {
    const { minus, plus, delta } = row;
    const extent = Math.max(minus, plus, Math.abs(delta), .001);
    const position = n => `${50 + 46 * n / extent}%`;
    const figure = node('figure', null, 'deviation');
    const range = `−${fmt(minus)} to +${fmt(plus)} mm`;
    figure.append(node('figcaption', `Tolerance · ${range}`));
    const track = node('div', null, 'deviation-track');
    track.setAttribute('aria-hidden', 'true');
    const band = node('span');
    band.style.left = position(-minus);
    band.style.right = position(-plus);
    const marker = node('i');
    marker.style.left = position(delta);
    marker.className = row.status === 'FAIL' ? 'outside' : '';
    track.append(band, marker);
    const labels = node('div', null, 'deviation-labels');
    labels.append(node('span', `−${fmt(extent)}`), node('span', '0'), node('span', `+${fmt(extent)}`));
    figure.append(track, labels);
    return figure;
  }

  function renderResults() {
    const id = choices('result-feature', view().result ?? view().selected);
    $('execution').textContent = doc.run ? `Run #${doc.run.number} · Prepared contact samples` : 'No offline run yet';
    const actual = M.actual(doc, id);
    const command = doc.state.commands.find(c => c.id === id);
    const frameName = view().resultFrame || command?.alignment;
    const frame = frameName && M.frame(doc, frameName);
    $('result-frame').value = view().resultFrame;
    $('export-contacts').disabled = !actual || !frame;
    const row = M.rows(doc).find(item => item.id === id);
    const axis = actual?.normal ?? actual?.direction;
    const data = row ? [
      ['Feature', row.id], [`Nominal ${row.metric.toLowerCase()}`, `${fmt(row.nominal)} mm`], [`Actual ${row.metric.toLowerCase()}`, actual ? `${fmt(row.actual)} mm` : 'Not run with this command'],
      ['Deviation', actual ? `${fmt(row.delta)} mm` : '—'], ['Fitted center', actual && frame ? `${point(transform(frame, actual.center))} mm` : '—'],
      ...(axis ? [[actual.normal ? 'Plane normal' : 'Line direction', frame ? point(GaugeFrames.direction(frame, axis)) : '—']] : []),
      ...(actual?.span != null ? [['Fitted span', `${fmt(actual.span)} mm`]] : []),
      ['Probe / Alignment', actual ? `${actual.probe} / ${frameName}${frame ? '' : ' unavailable'}` : '—'], ['Inspection', row.status]
    ] : [['Feature', 'Program a measured feature first.']];
    const fit = $('fit-result');
    fit.replaceChildren(...data.flatMap(([key, value]) => [node('dt', key), node('dd', value)]));
    fit.parentElement.querySelector('.deviation')?.remove();
    if (actual) fit.after(deviationScale(row));
    $('hit-list').replaceChildren(...(frame ? actual?.hits ?? [] : []).map((xyz, i) => {
      const row = node('tr');
      const index = node('th', i + 1); index.scope = 'row';
      row.append(index, ...transform(frame, xyz).map(n => node('td', fmt(n))));
      return row;
    }));
  }

  const reportKey = doc => JSON.stringify(M.reportData(doc));
  function renderReport() {
    const id = choices('dimension-feature', view().dimension ?? view().selected);
    const row = M.rows(doc).find(item => item.id === id);
    const circle = row?.type === 'circle';
    $('dimension-value').textContent = row ? `${row.metric} · Nominal ${circle ? 'Ø ' : ''}${fmt(row.nominal)} mm · Actual ${circle ? 'Ø ' : ''}${fmt(row.actual)} mm · ${row.status}` : 'Program a measured feature to inspect it.';
    const dimensionDraft = view().dimensionDrafts.get(id);
    $('minus').value = dimensionDraft?.minus ?? row?.minus ?? '';
    $('plus').value = dimensionDraft?.plus ?? row?.plus ?? '';
    for (const id of ['minus', 'plus', 'report-title']) $(id).setCustomValidity('');
    $('lower-row').hidden = Boolean(row) && !circle;
    $('minus').disabled = !circle;
    for (const id of ['plus', 'apply-dimension']) $(id).disabled = !row;
    $('report-template').value = view().templateDraft.template ?? doc.state.template;
    $('report-title').value = view().templateDraft.title ?? doc.state.title;
    const current = doc.report?.key === reportKey(doc);
    $('report-state').textContent = !doc.report ? 'No report generated' : current ? 'Current report' : 'Report out of date · regenerate';
    document.querySelectorAll('[data-do^="report-"]').forEach(button => {button.disabled = !current;});
    const paper = $('paper');
    if (!doc.report) {paper.replaceChildren(node('p', 'Choose a template and regenerate to preview the inspection report.')); return;}
    const report = doc.report.data;
    const heading = node('h2', report.title);
    const meta = node('p', `${report.fixture} · ${report.template} · ${report.run == null ? 'Not run' : `Offline run #${report.run}`} · mm`);
    const table = node('table');
    const titles = node('tr');
    for (const label of ['Feature', 'Metric', 'Nominal', 'Actual', 'Δ', 'Lower', 'Upper', 'Frame', 'Result']) {const th = node('th', label); th.scope = 'col'; titles.append(th);}
    const head = node('thead'); head.append(titles);
    const body = node('tbody');
    for (const row of visibleRows(report)) {
      const line = node('tr');
      const label = node('th', row.id); label.scope = 'row';
      line.append(label, node('td', row.metric), ...[row.nominal, row.actual, row.delta, row.nominal - row.minus, row.nominal + row.plus].map(n => node('td', fmt(n))), node('td', row.alignment), node('td', row.status, `status-${row.status.toLowerCase().replaceAll(' ', '-')}`));
      body.append(line);
    }
    table.append(head, body);
    const scroll = node('div', null, 'table-scroll'); scroll.append(table);
    paper.replaceChildren(heading, meta, body.childElementCount ? scroll : node('p', report.rows.length ? 'No exceptions in this report.' : 'No dimensional features.'));
  }
  const visibleRows = report => report.template === 'Exceptions Only' ? report.rows.filter(row => row.status !== 'PASS') : report.rows;

  function render() {
    renderTabs();
    for (const area of ['program', 'setup', 'results', 'report']) $(area).hidden = area !== view().area;
    $('alignment-current').textContent = doc.state.setup.alignment;
    $('probe-current').textContent = doc.state.setup.probe;
    if (view().area === 'program') {renderCommands(); renderFeature(); paint();}
    if (view().area === 'setup') renderSetup();
    if (view().area === 'results') renderResults();
    if (view().area === 'report') renderReport();
  }

  function rememberFocus(element) {
    if (!element.id || !element.closest('main')) return;
    view().focus = {id: element.id, start: element.selectionStart, end: element.selectionEnd, direction: element.selectionDirection};
  }
  document.addEventListener('focusout', event => rememberFocus(event.target));
  function switchDoc(target) {
    if (target === doc) {document.querySelector(`#documents [data-document="${doc.key}"]`).focus(); return;}
    rememberFocus(document.activeElement);
    doc = target; hover = null; projection = null;
    render();
    const focus = view().focus, element = focus && $(focus.id);
    if (element && !element.closest('[hidden]') && !element.disabled) {
      element.focus();
      if (focus.start != null) element.setSelectionRange(focus.start, focus.end, focus.direction);
    } else document.querySelector(`#documents [data-document="${doc.key}"]`).focus();
    message(`${doc.name} · ${view().draft ? 'Draft resumed' : 'Routine active'}`);
  }
  function switchArea(area) {
    view().area = area;
    render();
    document.querySelector(`.workspaces [data-view="${area}"]`).focus();
  }

  function begin(id) {
    const prior = view().draft;
    if (prior?.id === id) return;
    if (prior?.dirty) {
      renderFeature();
      message(`Draft ${prior.id} is still open. Create or cancel it before editing another target.`);
      return;
    }
    view().selected = id;
    const command = doc.state.commands.find(item => item.id === id);
    view().draft = id ? {...M.defaults, ...doc.state.setup, ...command, id, dirty: false} : null;
    if (id && M.kind(M.featureById(doc.state.fixture, id)) === 'plane') view().draft.depth = 0;
    if (command?.sites) view().draft.sitesText = command.sites.map(i => i + 1).join(', ');
    render();
    message(id ? `${id} selected · ${command ? 'Edit programmed feature' : 'Set strategy, then Create'}` : 'No feature selected.');
  }
  function cancelFeature() {
    view().draft = null;
    render();
    $('feature').focus();
    message('Draft canceled · routine unchanged.');
  }
  function decimal(input, min, max, allowZero) {
    const text = input.value.trim();
    const n = Number(text);
    const valid = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) && (allowZero ? n >= min : n > min) && n <= max;
    input.setCustomValidity(valid ? '' : `Enter a decimal ${allowZero ? 'from' : 'greater than'} ${min} up to ${max} mm.`);
    if (!valid) {input.reportValidity(); return null;}
    return n;
  }
  $('feature').addEventListener('change', event => begin(event.target.value || null));
  for (const [id, key] of [['draft-probe', 'probe'], ['draft-count', 'count'], ['draft-depth', 'depth'], ['draft-alignment', 'alignment'], ['draft-sites', 'sitesText']]) $(id).addEventListener('input', event => {
    if (!view().draft) return;
    view().draft[key] = event.target.value;
    view().draft.dirty = true;
    event.target.setCustomValidity('');
  });
  $('feature-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!view().draft) return;
    const {id, probe, count, alignment, sitesText} = view().draft;
    const feature = M.featureById(doc.state.fixture, id);
    const depth = M.kind(feature) === 'plane' ? 0 : decimal($('draft-depth'), 0, 8, false);
    if (depth == null) return;
    if (!M.frame(doc, alignment)) {message(`Alignment ${alignment} is unavailable. Build the measured datum first.`); $('draft-alignment').focus(); return;}
    const commands = [...doc.state.commands], command = {id, probe, count: Number(count), depth, alignment};
    if (feature.sites && sitesText?.trim()) {
      const parts = sitesText.split(',').map(site => site.trim());
      if (parts.length !== command.count || parts.some(site => !/^\d+$/.test(site) || Number(site) < 1 || Number(site) > feature.sites.length)) {
        $('draft-sites').setCustomValidity(`Enter ${command.count} site numbers from 1 to ${feature.sites.length}.`);
        $('draft-sites').reportValidity(); return;
      }
      command.sites = parts.map(site => Number(site) - 1);
    }
    const index = commands.findIndex(item => item.id === id);
    if (index < 0) commands.push(command); else commands[index] = command;
    M.change(doc, {commands}); view().draft = null; view().result = view().dimension = id;
    render(); $('feature').focus();
    const disposition = M.actual(doc, id)
      ? `Retained run #${doc.run.number} · ${alignment} reporting coordinates.`
      : 'Execute Offline to measure this command.';
    message(`${id} ${index < 0 ? 'created' : 'updated'} · ${disposition}`);
  });
  $('setup-alignment').addEventListener('change', alignmentText);
  $('datum-origin').addEventListener('change', event => {view().datumOrigin = event.target.value;});
  $('datum-form').addEventListener('submit', event => {
    event.preventDefault();
    const datum = {...GaugeFrames.sourceIds, origin: $('datum-origin').value};
    try {
      const frame = GaugeFrames.resolve('A3', id => M.actual(doc, id), datum);
      if (!frame) {message('Cannot build A3: run PLN1, LIN1 and the selected origin circle with their current contact strategies. Previous frame unchanged.'); return;}
      M.change(doc, {datum});
      view().datumOrigin = null;
      render(); message(`A3 built from run #${doc.run.number} · ${datum.origin} projected to PLN1. Contacts and camera unchanged.`);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      message(`Cannot build A3: ${error.message} Previous frame unchanged.`);
    }
  });
  $('setup-form').addEventListener('submit', event => {
    event.preventDefault();
    const alignment = $('setup-alignment').value;
    if (!M.frame(doc, alignment)) {message(`Alignment ${alignment} is unavailable. Build A3 before applying it.`); return;}
    M.change(doc, {setup: {probe: $('setup-probe').value, alignment}});
    render(); message('Setup applied to new feature commands.');
  });
  $('result-feature').addEventListener('change', event => {view().result = event.target.value; renderResults();});
  $('result-frame').addEventListener('change', event => {view().resultFrame = event.target.value; renderResults();});
  $('dimension-feature').addEventListener('change', event => {view().dimension = event.target.value; renderReport();});
  for (const id of ['minus', 'plus']) $(id).addEventListener('input', event => {
    event.target.setCustomValidity('');
    const feature = $('dimension-feature').value;
    const draft = view().dimensionDrafts.get(feature) ?? {};
    draft[id] = event.target.value;
    view().dimensionDrafts.set(feature, draft);
  });
  $('report-title').addEventListener('input', event => {
    event.target.setCustomValidity('');
    view().templateDraft.title = event.target.value;
  });
  $('report-template').addEventListener('change', event => {view().templateDraft.template = event.target.value;});
  $('dimension-form').addEventListener('submit', event => {
    event.preventDefault();
    const id = $('dimension-feature').value;
    const minus = $('minus').disabled ? 0 : decimal($('minus'), 0, 10, true), plus = decimal($('plus'), 0, 10, true);
    if (!id || minus == null || plus == null) return;
    M.change(doc, {dimensions: {...doc.state.dimensions, [id]: {minus, plus}}});
    view().dimensionDrafts.delete(id);
    render(); message(`${id} tolerance updated · existing contact data unchanged.`);
  });
  $('template-form').addEventListener('submit', event => {
    event.preventDefault();
    const title = $('report-title').value.trim(), template = $('report-template').value;
    if (!title) { $('report-title').setCustomValidity('Enter a report title.'); $('report-title').reportValidity(); return; }
    if (title !== doc.state.title || template !== doc.state.template) M.change(doc, {title, template});
    view().templateDraft = {};
    const data = M.reportData(doc);
    doc.report = {key: JSON.stringify(data), data}; render();
    message(`Report regenerated · ${data.run == null ? 'no offline run to include' : `reused run #${data.run}`}.`);
  });

  function dialog(mode) {
    dialogMode = mode;
    $('file-heading').textContent = {new: 'New Measurement Routine', open: 'Open Measurement Routine', cad: 'CAD Models'}[mode];
    $('file-form').hidden = mode === 'open'; $('open-options').hidden = mode !== 'open';
    $('new-name-label').hidden = mode !== 'new'; $('new-name').value = 'Inspection';
    $('new-name').setCustomValidity('');
    $('file-fixture').value = doc.state.fixture;
    $('file-submit').textContent = mode === 'cad' ? 'Replace CAD' : 'Create routine';
    $('file-error').textContent = '';
    $('file-dialog').showModal();
  }
  function closeDialog(restoreFocus = true) {
    $('file-dialog').close();
    if (restoreFocus) {
      const selector = dialogMode === 'cad' ? '.menubar details:first-child summary' : `.toolbar [data-do="${dialogMode}"]`;
      document.querySelector(selector).focus();
    }
  }
  $('file-dialog').addEventListener('cancel', event => {event.preventDefault(); closeDialog();});
  $('sample-buttons').append(...sampleDocs.map(sample => {
    const button = node('button', sample.name); button.dataset.document = sample.key; return button;
  }));
  $('file-form').addEventListener('submit', event => {
    event.preventDefault();
    const model = $('file-fixture').value;
    if (dialogMode === 'new') {
      const name = $('new-name').value.trim();
      if (!name) { $('new-name').setCustomValidity('Enter a routine name.'); $('new-name').reportValidity(); return; }
      const created = M.create(name, model);
      documents.push(created); closeDialog(false); switchDoc(created);
    } else {
      closeDialog();
      if (doc.state.fixture === model) return;
      if (view().draft || doc.state.commands.length) {
        message('CAD not replaced: this routine has programmed features or a draft. Use New Routine to work on a different CAD model.');
        return;
      }
      M.change(doc, {fixture: model}); view().selected = null;
      render(); message(`Attached ${fixture().filename}.`);
    }
  });
  $('new-name').addEventListener('input', event => event.target.setCustomValidity(''));
  $('routine-file').addEventListener('change', async event => {
    const file = event.target.files[0]; event.target.value = '';
    if (!file) return;
    try {
      const loaded = M.readFile(await file.text());
      documents.push(loaded); closeDialog(false); switchDoc(loaded);
      message(`Opened ${file.name}.`);
    } catch (error) { $('file-error').textContent = error.message; }
  });
  function download(text, type, extension) {
    const url = URL.createObjectURL(new Blob([text], {type})), link = node('a');
    link.href = url; link.download = doc.name.replace(/[^\w -]/g, '_') + extension;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function save() {
    download(JSON.stringify(M.record(doc), null, 2), 'application/json', '.gauge.json');
    doc.saved = doc.state;
    renderTabs(); message('Routine exported as .gauge.json · uncommitted drafts are not written.');
  }
  function exportReport(format) {
    if (!doc.report || doc.report.key !== reportKey(doc)) return;
    const data = {...doc.report.data, rows: visibleRows(doc.report.data)};
    const html = format === 'html';
    download(html ? GaugeDelivery.reportHTML(data) : GaugeDelivery.reportCSV(data), html ? 'text/html;charset=utf-8' : 'text/csv;charset=utf-8', html ? '.inspection.html' : '.inspection.csv');
    message(`Exported ${html ? 'HTML' : 'CSV'} inspection report.`);
  }
  function exportContacts() {
    const id = $('result-feature').value, actual = M.actual(doc, id);
    if (!actual) return;
    const alignment = view().resultFrame || doc.state.commands.find(c => c.id === id).alignment;
    const frame = M.frame(doc, alignment);
    if (!frame) return;
    download(GaugeDelivery.contacts({...actual, alignment}, doc.run.number, frame), 'text/csv;charset=utf-8', `.${actual.id}.contacts.csv`);
    message(`Exported ${actual.id} surface and tip center coordinates.`);
  }
  function run() {
    if (!doc.state.commands.length) {message('Add a measured feature to the routine before running.'); return;}
    try {
      const pendingRun = M.fitRun(doc.state.fixture, doc.state.commands, (doc.run?.number ?? 0) + 1);
      if (doc.state.datum && !M.frame({...doc, run: pendingRun}, 'A3')) throw new RangeError('Invalid datum sources.');
      doc.run = pendingRun;
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      message(`Run rejected · ${error.message}. Previous run and frame unchanged.`);
      return;
    }
    const last = doc.state.commands.at(-1).id;
    view().result = doc.state.commands.some(c => c.id === view().selected) ? view().selected : last;
    switchArea('results');
    message(`Run #${doc.run.number} · ${doc.state.commands.length} feature fits from prepared contact samples.${view().draft ? ' Uncommitted draft excluded.' : ''}`);
  }
  function history(redo) {
    if (!M.history(doc, redo)) return;
    if (view().selected && !M.featureById(doc.state.fixture, view().selected)) view().selected = view().draft = null;
    render(); message(`${redo ? 'Redo' : 'Undo'} · routine changed; camera unchanged.`);
  }
  function orbit(dx, dy) {
    const pose = view().pose;
    pose.azimuth = ((Math.round(pose.azimuth + dx) + 540) % 360) - 180;
    pose.elevation = Math.max(15, Math.min(90, Math.round(pose.elevation + dy)));
    hover = null; paint();
  }
  function zoom(delta) {view().pose.zoom = Math.max(.7, Math.min(2, view().pose.zoom + delta)); paint();}
  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    return projection && fixture().pick(projection, event.clientX - rect.left, event.clientY - rect.top);
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, moved: false};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (drag.moved || Math.hypot(dx, dy) > 4) {
        drag.moved = true; drag.x = event.clientX; drag.y = event.clientY;
        orbit(dx * .65, dy * .5);
      }
      return;
    }
    const target = pick(event);
    if (target !== hover) {hover = target; paint();}
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      const id = pick(event);
      if (id) begin(id); else message('No aperture at this point.');
    }
    drag = null;
  });
  canvas.addEventListener('lostpointercapture', () => {drag = null;});
  canvas.addEventListener('pointerleave', () => {if (hover) {hover = null; paint();}});

  const actions = {
    new: () => dialog('new'), open: () => dialog('open'), cad: () => dialog('cad'), save, run,
    'close-dialog': () => closeDialog(), 'choose-file': () => $('routine-file').click(),
    undo: () => history(false), redo: () => history(true),
    command: () => {view().mode = 'command'; switchArea('program');}, summary: () => {view().mode = 'summary'; switchArea('program');},
    fit: () => {view().pose = M.pose(); switchArea('program');}, top: () => {view().pose.elevation = 90; switchArea('program');},
    feature: () => {switchArea('program'); if (view().selected) begin(view().selected); $('feature').focus();},
    'cancel-feature': cancelFeature,
    'report-html': () => exportReport('html'), 'report-csv': () => exportReport('csv'), contacts: exportContacts
  };
  const controls = HID.spatial.createInspectionView(canvas, {
    commands: {
      left: () => orbit(-29, 0), right: () => orbit(29, 0),
      up: () => orbit(0, 12), down: () => orbit(0, -12),
      top: actions.top, 'zoom-in': () => zoom(.1), 'zoom-out': () => zoom(-.1),
    },
    keys: {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'},
    acceptsKey: () => !$('file-dialog').open,
    onResize: paint,
  });
  controls.mountControls($('orbit-controls'), [
    {command: 'left', text: '◀', label: 'Orbit left', data: {orbit: 'left'}},
    {command: 'right', text: '▶', label: 'Orbit right', data: {orbit: 'right'}},
    {command: 'up', text: '▲', label: 'Tilt up', data: {orbit: 'up'}},
    {command: 'down', text: '▼', label: 'Tilt down', data: {orbit: 'down'}},
  ], 'Orbit without dragging');
  controls.mountControls($('display-controls'), [
    {command: 'top', text: 'Top view'},
    {command: 'zoom-in', text: '＋', label: 'Zoom in'},
    {command: 'zoom-out', text: '−', label: 'Zoom out'},
  ], undefined, $('selection'));
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    const activeMenu = event.target.closest('.menubar details');
    document.querySelectorAll('.menubar details[open]').forEach(menu => {if (button || menu !== activeMenu) menu.open = false;});
    if (!button) return;
    if (button.dataset.do) actions[button.dataset.do]();
    if (button.dataset.view) switchArea(button.dataset.view);
    if (button.dataset.command) {begin(button.dataset.command); $('feature').focus();}
    if (button.dataset.document) {
      if ($('file-dialog').open) $('file-dialog').close();
      switchDoc(documents.find(item => item.key === Number(button.dataset.document)));
    }
  });
  document.addEventListener('keydown', event => {
    if ($('file-dialog').open) return;
    const menus = [...document.querySelectorAll('.menubar details[open]')];
    if (event.key === 'Escape' && menus.length) {
      menus.forEach(menu => {menu.open = false;}); menus[0].querySelector('summary').focus(); return;
    }
    if (event.key === 'Escape' && view().area === 'program' && view().draft) {cancelFeature(); return;}
    const editable = event.target.matches('input,select,textarea');
    const key = event.key.toLowerCase();
    const action = event.key === 'F9' ? 'run' : (event.ctrlKey || event.metaKey) ?
      ({n: 'new', o: 'open', s: 'save', z: editable ? null : event.shiftKey ? 'redo' : 'undo', y: editable ? null : 'redo'})[key] : null;
    if (action) {event.preventDefault(); actions[action]();}
  });
  function revealFocusedEditor() {
    const target = document.activeElement;
    if (!document.hasFocus() || !target.matches('main input, main select')) return;
    const bounds = target.getBoundingClientRect();
    const bottom = Math.min(window.innerHeight, $('status').closest('footer').getBoundingClientRect().top);
    if (bounds.top < 0 || bounds.bottom > bottom) target.scrollIntoView({block: 'center'});
  }

  const titlebar = $('standalone-titlebar');
  const application = titlebar.parentElement;
  render();
  window.StudioApp?.connect({
    id: 'gauge-bench',
    onState({active, visible}) {
      if (!titlebar.hidden) {
        titlebar.hidden = true;
        application.setAttribute('data-pearl-hosted', '');
        window.addEventListener('resize', revealFocusedEditor);
      }
      if (active && visible) revealFocusedEditor();
    }
  });
})();
