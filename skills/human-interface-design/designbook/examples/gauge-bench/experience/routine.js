const GaugeRoutine = (() => {
  const sampleNames = {flange: 'Flange Inspection', valve: 'Valve Fixture Inspection'};
  const alignmentNames = ['A1', 'A2', 'A3'];
  const metrics = {circle: {label: 'Diameter', key: 'diameter'}, plane: {label: 'Flatness', key: 'flatness'}, line: {label: 'Straightness', key: 'straightness'}};
  const pose = () => ({azimuth: -24, elevation: 42, zoom: 1});
  const defaults = {probe: 'T1A0B0', alignment: 'A1', count: 6, depth: 2};
  const templates = ['Inspection Detail', 'Exceptions Only'];
  let nextId = 0;

  function create(name, fixture, sample = false) {
    const commands = sample ? [{id: GaugeCAD.fixtures[fixture].features[0].id, ...defaults}] : [];
    const state = {fixture, setup: {probe: defaults.probe, alignment: defaults.alignment}, commands, datum: null,
      dimensions: {}, template: templates[0], title: `${name} · Inspection`};
    return {key: ++nextId, name, state, saved: state, past: [], future: [], run: null, report: null,
      view: {pose: pose(), area: 'program', mode: 'command', selected: null, draft: null, result: null, dimension: null, focus: null,
        dimensionDrafts: new Map(), templateDraft: {}, resultFrame: '', datumOrigin: null}};
  }

  function change(doc, patch) {
    doc.past.push(doc.state);
    doc.state = {...doc.state, ...patch};
    doc.future.length = 0;
  }

  function history(doc, redo) {
    const from = redo ? doc.future : doc.past, to = redo ? doc.past : doc.future;
    if (!from.length) return false;
    to.push(doc.state);
    doc.state = from.pop();
    return true;
  }

  function featureById(fixture, id) {
    return GaugeCAD.fixtures[fixture].features.find(feature => feature.id === id);
  }

  const kind = feature => feature.type ?? 'circle';
  const metric = feature => metrics[kind(feature)];
  const nominal = feature => kind(feature) === 'circle' ? feature.radius * 2 : 0;
  function frame(doc, name) {
    if (name === 'A3' && !doc.state.datum) return null;
    return GaugeFrames.resolve(name, id => doc.run?.fixture === doc.state.fixture ? doc.run.actuals[id] : null, doc.state.datum ?? undefined);
  }

  function fitRun(fixture, commands, number) {
    const actuals = {};
    for (const command of commands) {
      const feature = featureById(fixture, command.id);
      try {
        actuals[command.id] = kind(feature) === 'circle'
          ? {...GaugeMetrology.fitSamples(fixture, feature, command), type: 'circle'}
          : GaugeTactile.fit(fixture, feature, command);
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        throw new RangeError(`${command.id}: ${error.message}`);
      }
    }
    return {fixture, commands, number, actuals};
  }

  function actual(doc, id) {
    if (doc.run?.fixture !== doc.state.fixture) return null;
    const executed = doc.run.commands.find(command => command.id === id);
    const current = doc.state.commands.find(command => command.id === id);
    if (!executed || !current || ['probe', 'count', 'depth'].some(key => current[key] !== executed[key]) ||
        JSON.stringify(current.sites) !== JSON.stringify(executed.sites)) return null;
    return doc.run.actuals[id];
  }

  function rows(doc) {
    return doc.state.commands.map(command => {
      const {id, alignment} = command;
      const feature = featureById(doc.state.fixture, id);
      const type = kind(feature);
      const nominalValue = nominal(feature);
      const dimensional = type === 'circle';
      const {minus, plus} = doc.state.dimensions[id] ?? {minus: dimensional ? .010 : 0, plus: .010};
      const measured = actual(doc, id);
      const value = measured?.[metric(feature).key] ?? null;
      const reference = measured && frame(doc, alignment);
      const coordinates = reference ? GaugeFrames.transform(reference, measured.center) : null;
      return {id, type, metric: metric(feature).label, unit: 'mm', nominal: nominalValue, minus, plus, actual: value,
        alignment, coordinates, probe: command.probe, ...GaugeMetrology.evaluate(value, nominalValue, minus, plus)};
    });
  }

  function reportData(doc) {
    const {title, template, fixture} = doc.state;
    return {title, template, fixture: GaugeCAD.fixtures[fixture].name, run: doc.run?.number ?? null, rows: rows(doc)};
  }

  function record(state) {
    return {format: 'gauge-bench/v1', name: state.name, routine: state.state,
      execution: state.run && {fixture: state.run.fixture, commands: state.run.commands, number: state.run.number}};
  }

  function validCommand(fixture, c) {
    const feature = c && typeof c.id === 'string' && featureById(fixture, c.id);
    if (!feature || !Object.hasOwn(GaugeMetrology.probes, c.probe) || !alignmentNames.includes(c.alignment) || ![3, 4, 6, 8].includes(c.count)) return false;
    if (kind(feature) === 'plane' ? c.depth !== 0 : !(typeof c.depth === 'number' && c.depth > 0 && c.depth <= 8)) return false;
    return c.sites === undefined || (kind(feature) !== 'circle' && Array.isArray(c.sites) && c.sites.length === c.count &&
      c.sites.every(site => Number.isInteger(site) && site >= 0 && site < feature.sites.length));
  }

  function commandsFrom(fixture, list) {
    if (!Array.isArray(list) || new Set(list.map(c => c?.id)).size !== list.length || !list.every(c => validCommand(fixture, c))) {
      throw new Error('The file contains invalid measurement commands.');
    }
    return list.map(({id, probe, alignment, count, depth, sites}) => sites === undefined
      ? {id, probe, alignment, count, depth} : {id, probe, alignment, count, depth, sites});
  }

  function readFile(text) {
    const file = JSON.parse(text);
    if (file?.format !== 'gauge-bench/v1' || typeof file.name !== 'string' || !file.name.trim() || file.name.length > 64) {
      throw new Error('Not a Gauge Bench routine (.gauge.json). Native PC-DMIS .PRG files cannot be opened here.');
    }
    const {fixture, setup, commands, dimensions, title, template, datum = null} = file.routine ?? {};
    if (!Object.hasOwn(GaugeCAD.fixtures, fixture) || !Object.hasOwn(GaugeMetrology.probes, setup?.probe) ||
        !alignmentNames.includes(setup.alignment) || !templates.includes(template) || typeof title !== 'string' || !title.trim() || title.length > 96) {
      throw new Error('The file contains invalid routine or setup values.');
    }
    const cleanCommands = commandsFrom(fixture, commands);
    if (datum !== null && (datum.plane !== GaugeFrames.sourceIds.plane || datum.line !== GaugeFrames.sourceIds.line ||
        !featureById(fixture, datum.origin) || kind(featureById(fixture, datum.origin)) !== 'circle')) {
      throw new Error('Invalid measured datum definition.');
    }
    const cleanDimensions = {};
    for (const c of cleanCommands) {
      const bounds = dimensions?.[c.id];
      if (bounds === undefined) continue;
      if (![bounds?.minus, bounds?.plus].every(n => Number.isFinite(n) && n >= 0 && n <= 10)) throw new Error('Invalid inspection tolerance.');
      cleanDimensions[c.id] = {minus: bounds.minus, plus: bounds.plus};
    }
    const doc = create(file.name, fixture);
    doc.state = doc.saved = {fixture, setup: {probe: setup.probe, alignment: setup.alignment}, commands: cleanCommands, dimensions: cleanDimensions, title, template,
      datum: datum && {plane: datum.plane, line: datum.line, origin: datum.origin}};
    if (file.execution !== null) {
      const {fixture: source, number, commands: ran} = file.execution ?? {};
      if (!Object.hasOwn(GaugeCAD.fixtures, source) || !Number.isSafeInteger(number) || number < 1) throw new Error('Invalid execution record.');
      doc.run = fitRun(source, commandsFrom(source, ran), number);
    }
    return doc;
  }

  return {sampleNames, defaults, pose, create, change, history, featureById, kind, metric, nominal, frame, fitRun, actual, rows, reportData, record, readFile};
})();
