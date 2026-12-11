(() => {
  'use strict';

  const freeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  };
  const resources = freeze({
    templates: [
      {id: 'a5-booklet', label: 'A5 Saddle-Stitched Booklet', detail: 'A5 trim · 3 mm bleed · A3 stock · F04 scheme'},
      {id: 'blank', label: 'Blank Imposition Job', detail: 'Single product part · no sources or page assignments'},
    ],
    stocks: [
      {id: 'a3', label: 'A3 Offset 120 g/m²', width: 420, height: 297, grammage: 120},
      {id: 'sra3', label: 'SRA3 Silk 150 g/m²', width: 450, height: 320, grammage: 150},
      {id: 'a4', label: 'A4 Offset 100 g/m²', width: 297, height: 210, grammage: 100},
    ],
    plates: [
      {id: 'sm52', label: 'Speedmaster 52 · 525 × 459', width: 525, height: 459, gripper: 10, workStyle: 'Sheetwise'},
      {id: 'proof-440', label: 'Proofing Plate · 440 × 315', width: 440, height: 315, gripper: 8, workStyle: 'Sheetwise'},
    ],
    schemes: [{id: 'f04', label: 'F04 · 4 pages / 1 fold', pages: 4, folds: 1, capacity: 4}],
    customers: [
      {id: 'harbour', label: 'Harbour Field Press', detail: 'HF-27 · Editorial and map publications'},
      {id: 'north', label: 'North Cove Studio', detail: 'NC-14 · Independent publishing'},
      {id: 'west', label: 'West Quay Editions', detail: 'WQ-03 · Small-run books'},
    ],
    output: [
      {id: 'proof', label: 'Press Proof', marks: true, detail: 'Press sides with production marks'},
      {id: 'review', label: 'Editorial Review', marks: false, detail: 'Placed artwork without production marks'},
    ],
  });

  const steps = freeze([
    {id: 'job', label: 'Job', scope: 'job'}, {id: 'product', label: 'Product Part', scope: 'part'},
    {id: 'master', label: 'Master Pages', scope: 'part'}, {id: 'binding', label: 'Binding', scope: 'part'},
    {id: 'marks', label: 'Marks', scope: 'part'}, {id: 'plates', label: 'Plates', scope: 'part'},
    {id: 'schemes', label: 'Schemes', scope: 'part'}, {id: 'contents', label: 'Contents', scope: 'job'},
    {id: 'output', label: 'Output', scope: 'job'},
  ]);
  const views = ['press', 'folding', 'pages', 'sheets', 'document'];
  const fixtures = freeze({documents: window.FoldProofDocuments});
  const partDefaults = (id, name, template = true) => ({
    id, name, kind: 'imposition', trim: {width: 148, height: 210}, bleed: template ? 3 : 0,
    binding: 'saddlestitch', backGap: null, marks: {cut: template, fold: template}, plateId: 'sm52', stockId: 'a3', schemeId: 'f04',
    assignments: {1: null, 2: null, 3: null, 4: null},
  });
  const jobDefaults = () => ({number: '', name: 'Untitled', customer: '', quantity: 1, dueDate: '', notes: '', parts: [], documents: [], output: {parameterSetId: 'proof', overrides: {}}});
  function suppliedJob() {
    const parts = [partDefaults('booklet', 'Booklet'), partDefaults('second-edition', 'Second edition')];
    parts[1].stockId = 'sra3';
    parts.forEach((part, index) => fixtures.documents[index].pages.forEach(item => { part.assignments[item.number] = item.id; }));
    return {...jobDefaults(), number: 'HS-104', name: 'Harbour Soundings', customer: 'Harbour Field Press', quantity: 750,
      dueDate: '2026-12-18', notes: 'Proof both sides against the bound reading order.', parts, documents: fixtures.documents.slice(0, 2)};
  }

  const listeners = new Set();
  const past = [];
  const future = [];
  const partSelection = new Map();
  let sources;
  let current = freeze(suppliedJob());
  let saved = current;
  let generation = 0;
  let navigation = defaultContext('folding');
  rebuildSources();

  function defaultContext(view = 'press') {
    const partId = current.parts[0].id;
    return freeze({partId, step: 'job', view, slot: 1, sheetId: `${partId}:sheet-1`, documentId: null, sourceId: null});
  }

  function rebuildSources() {
    sources = new Map();
    for (const doc of current.documents) for (const page of doc.pages) sources.set(page.id, page);
  }

  function emit(kind, label = '') {
    const event = freeze({kind, label, job: current, context: navigation});
    for (const listener of listeners) listener(event);
  }

  const part = (id = navigation.partId) => current.parts.find(item => item.id === id);
  const source = id => sources.get(id);
  const sheetId = id => `${id}:sheet-1`;
  function slot(partId, number) {
    const item = part(partId);
    if (!item || ![1, 2, 3, 4].includes(number)) return undefined;
    const sourceId = item.assignments[number] ?? null;
    return {id: `${item.id}:slot-${number}`, number, leafId: `${item.id}:leaf-${number <= 2 ? 'a' : 'b'}`,
      sheetId: sheetId(item.id), side: number === 1 || number === 4 ? 'front' : 'back', sourceId, page: source(sourceId)};
  }
  function sheet(partId = navigation.partId) {
    return {id: sheetId(partId), front: [slot(partId, 4), slot(partId, 1)], back: [slot(partId, 2), slot(partId, 3)]};
  }

  function normalize(selection) {
    if (!part(selection.partId)) selection.partId = current.parts[0].id;
    selection.sheetId = sheetId(selection.partId);
    if (!steps.some(step => step.id === selection.step)) selection.step = 'job';
    if (!views.includes(selection.view)) selection.view = 'press';
    if (selection.slot !== null && ![1, 2, 3, 4].includes(selection.slot)) selection.slot = 1;
    if (selection.documentId !== null && !current.documents.some(doc => doc.id === selection.documentId)) selection.documentId = null;
    if (selection.sourceId !== null && !source(selection.sourceId)) selection.sourceId = null;
    return freeze(selection);
  }

  function select(patch) {
    const target = patch.partId ?? navigation.partId;
    const changingPart = target !== navigation.partId && part(target);
    if (changingPart) partSelection.set(navigation.partId, navigation.slot);
    const slot = changingPart ? (partSelection.has(target) ? partSelection.get(target) : 1) : navigation.slot;
    const next = normalize({...navigation, slot, ...patch});
    if (Object.keys(navigation).every(key => navigation[key] === next[key])) return;
    navigation = next;
    emit('context');
  }

  function replace(job, kind, label) {
    const documentsChanged = current.documents !== job.documents;
    current = freeze(job);
    if (documentsChanged) rebuildSources();
    generation += 1;
    navigation = normalize({...navigation});
    emit(kind, label);
  }

  function equal(left, right) {
    if (Object.is(left, right)) return true;
    if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every(key => Object.hasOwn(right, key) && equal(left[key], right[key]));
  }

  function commit(label, mutate) {
    const {documents, ...values} = current;
    const next = {...structuredClone(values), documents: documents.slice()};
    mutate(next);
    if (equal(next.documents, documents)) next.documents = documents;
    if (equal(next, current)) return false;
    past.push({job: current, label});
    if (past.length > 10) past.shift();
    future.length = 0;
    replace(next, 'commit', label);
    return true;
  }

  function moveHistory(from, to, kind) {
    const entry = from.pop();
    if (!entry) return false;
    to.push({job: current, label: entry.label});
    replace(entry.job, kind, entry.label);
    return true;
  }
  const undo = () => moveHistory(past, future, 'undo');
  const redo = () => moveHistory(future, past, 'redo');

  function start(job, kind, isSaved) {
    current = freeze(job);
    saved = isSaved ? current : null;
    generation += 1;
    past.length = 0;
    future.length = 0;
    partSelection.clear();
    navigation = defaultContext();
    rebuildSources();
    emit(kind);
  }

  function newJob(templateId, fields) {
    start({...jobDefaults(), ...fields, parts: [partDefaults('booklet', 'Booklet', templateId !== 'blank')]}, 'new', false);
  }
  const reopenSupplied = () => start(suppliedJob(), 'open', true);

  const format = 'Fold Proof Job';
  const isText = value => typeof value === 'string';
  const positive = value => Number.isFinite(value) && value > 0;
  const known = (group, id) => resources[group].some(resource => resource.id === id);
  const unique = (items, key) => new Set(items.map(item => item[key])).size === items.length;
  function validPage(page) {
    return page && isText(page.id) && page.id && isText(page.title) && Number.isInteger(page.number) && page.number > 0
      && isText(page.art) && /^data:image\/(?:svg\+xml|png|jpeg|webp)(?:;[^,]*)?,/i.test(page.art);
  }
  function validDocument(doc) {
    return doc && isText(doc.id) && doc.id && isText(doc.label) && Array.isArray(doc.pages) && doc.pages.length && doc.pages.every(validPage) && unique(doc.pages, 'id');
  }
  const pageNumbers = [1, 2, 3, 4];
  function partSignature(part) {
    return JSON.stringify([part.trim.width, part.trim.height, part.bleed, part.binding, part.marks.cut, part.marks.fold,
      part.plateId, part.stockId, part.schemeId, ...pageNumbers.map(number => part.assignments[number])]);
  }

  function validDerived(item, partIds) {
    return partIds.has(item.derivedFrom) && Number.isInteger(item.sourceRevision) && item.sourceRevision >= 0
      && pageNumbers.every(number => item.assignments[number] !== null) && item.sourceSignature === partSignature(item);
  }

  function validPlacement(item, pageIds) {
    return positive(item.trim?.width) && positive(item.trim?.height)
      && Number.isFinite(item.bleed) && item.bleed >= 0 && item.binding === 'saddlestitch'
      && (item.backGap == null || (Number.isFinite(item.backGap) && item.backGap >= 0))
      && typeof item.marks?.cut === 'boolean' && typeof item.marks?.fold === 'boolean'
      && known('plates', item.plateId) && known('stocks', item.stockId) && known('schemes', item.schemeId)
      && pageNumbers.every(number => item.assignments?.[number] === null || pageIds.has(item.assignments?.[number]));
  }

  function validOutput(output) {
    return output && known('output', output.parameterSetId) && output.overrides && !Array.isArray(output.overrides)
      && typeof output.overrides === 'object' && (output.overrides.marks === undefined || typeof output.overrides.marks === 'boolean');
  }

  function validSnapshot(job) {
    if (!job || !['number', 'name', 'customer', 'dueDate', 'notes'].every(key => isText(job[key])) || !Number.isInteger(job.quantity) || !positive(job.quantity)) return false;
    if (!Array.isArray(job.documents) || !job.documents.every(validDocument) || !unique(job.documents, 'id')) return false;
    const pages = job.documents.flatMap(doc => doc.pages);
    if (!unique(pages, 'id')) return false;
    const pageIds = new Set(pages.map(page => page.id));
    if (!Array.isArray(job.parts) || !job.parts.length || !job.parts.every(item => item && isText(item.id) && item.id && isText(item.name))) return false;
    if (!unique(job.parts, 'id')) return false;
    const originals = new Set(job.parts.filter(item => item.kind === 'imposition').map(item => item.id));
    return originals.size > 0 && validOutput(job.output) && job.parts.every(item => validPlacement(item, pageIds)
      && (item.kind === 'imposition' || (item.kind === 'readersspread' && validDerived(item, originals))));
  }

  function openSnapshot(text) {
    const snapshot = JSON.parse(text);
    if (snapshot?.format !== format || snapshot.version !== 1) throw new Error('Choose a Fold Proof job snapshot (.foldproof.json).');
    if (!validSnapshot(snapshot.job)) throw new Error('This job snapshot contains invalid settings or incomplete source records. The active job was not changed.');
    for (const part of snapshot.job.parts) part.backGap ??= null;
    start(snapshot.job, 'open', true);
  }

  function importDocument(doc) {
    if (!validDocument(doc)) throw new Error('The document does not contain a valid ordered list of source pages.');
    if (current.documents.some(existing => existing.id === doc.id)) return false;
    if (doc.pages.some(page => source(page.id))) throw new Error('A different source document already uses one of these page IDs.');
    return commit(`Import ${doc.label}`, draft => { draft.documents.push(doc); });
  }

  function download(filename, text, type = 'text/html;charset=utf-8') {
    const uri = URL.createObjectURL(new Blob([text], {type}));
    const link = document.createElement('a');
    link.href = uri;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(uri), 30000);
  }

  function saveSnapshot() {
    const filename = `${[current.number, current.name].filter(Boolean).join(' ').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'Fold-Proof'}.foldproof.json`;
    download(filename, JSON.stringify({format, version: 1, job: current}, null, 2), 'application/json');
    saved = current;
    emit('save', filename);
  }

  window.FoldProof = {
    resources, fixtures, steps, job: () => current, part, partSignature, source, slot, sheet, context: () => navigation, generation: () => generation,
    select, commit, subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    undo, redo, undoLabel: () => past.at(-1)?.label, redoLabel: () => future.at(-1)?.label, isDirty: () => saved !== current,
    newJob, reopenSupplied, openSnapshot, saveSnapshot, importDocument, download, actions: {},
  };
})();
