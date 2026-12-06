(() => {
  const me = 'Eleanor Brooks';
  const organisation = 'Alder Museum';
  const storageKey = 'condition-map.workspace.1';
  const templates = Object.freeze(['Artwork / Object - Basic', 'Painting - Basic', 'Furniture / Design Object', 'Custom examination']);
  const assetsByAccession = {
    'CM-104': [['front', 'Overview', 'jar.svg'], ['rim', 'Rim close-up', 'rim.svg'], ['foot', 'Foot close-up', 'foot.svg']],
    'CM-107': [['front', 'Overview', 'bowl.svg'], ['rim', 'Rim close-up', 'bowl-rim.svg']],
    'CM-162': [['front', 'Overview', 'plate.svg']],
    'CM-082': [['front', 'Overview', 'painting.svg']],
    'CM-139': [['front', 'Overview', 'box.svg']],
    'CM-061': [['front', 'Overview', 'pitcher.svg']],
    'CM-213': [['front', 'Overview', 'bronze.svg']],
    'CM-208': [['front', 'Overview', 'drawing.svg']],
    'CM-028': [['front', 'Overview', 'weave.svg']]
  };
  function assets(accession) {
    return (assetsByAccession[accession] || []).map(([id, label, file]) => ({id, label, src: `assets/${file}`, marks: []}));
  }

  function snapshot(seed = {}) {
    const images = seed.fixture ? assets(seed.accession) : [];
    return {
      id: '', name: '', savedAt: '', author: me, template: seed.template || templates[0],
      details: {title: seed.title || '', maker: seed.maker || '', creationDate: seed.creationDate || '', accession: seed.accession || '', lender: seed.lender || '', marks: seed.marks || ''},
      media: {medium: seed.medium || '', edition: seed.edition || '', dimensions: seed.dimensions || ''},
      exam: {examiner: seed.examiner || '', date: seed.date || '', location: seed.location || '', notes: seed.notes || '', category: seed.category || '', title: seed.examinerTitle || '', signature: ''},
      images, overviewId: images[0]?.id || null, documents: [], checks: [], videos: []
    };
  }
  function freeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    Object.values(value).forEach(freeze);
    return Object.freeze(value);
  }
  const mark = (id, category, x, y, notes, level) => ({id, category, tool: 'ellipse', strokes: [[{x: x - 57, y: y - 34}, {x: x + 57, y: y + 34}]], notes, level, details: []});
  function fixtures() {
    const root = {
      counter: 0,
      groups: [{id: 'winter', name: 'Winter Exhibition'}, {id: 'loan', name: 'North Gallery Loan'}],
      reports: []
    };
    const records = [
      {accession: 'CM-107', title: 'Stoneware bowl', maker: 'Unknown', creationDate: 'c. 1880', lender: 'Alder Museum', medium: 'Ash-glazed stoneware', dimensions: '7.2 × 22.4 cm', group: 'winter', day: '2026-10-23', location: 'Collections intake, table 2', notes: 'Stable on intake. A shallow abrasion at the inner rim was already present on arrival.', category: 'Good', marks: 'Illegible seal under foot'},
      {accession: 'CM-162', title: 'Slipware plate', maker: 'Unknown', creationDate: 'Late 19th century', lender: 'Alder Museum', medium: 'Glazed earthenware', dimensions: '3.5 × 29.3 cm', group: 'loan', day: '2026-10-22', owner: 'Lucia Patel', location: 'North Gallery, packing bench', notes: 'Stable under handling. Existing kiln scar on reverse.', category: 'Good'},
      {accession: 'CM-082', title: 'Low water at Reed Point', maker: 'Nora Hale', creationDate: '1954', medium: 'Oil on board', dimensions: '38 × 52 cm', group: 'winter', day: '2026-10-19', owner: 'Lucia Patel', template: templates[1], location: 'Paintings store', notes: 'Dust on rebate; frame corners secure.', category: 'Fair'},
      {accession: 'CM-139', title: 'Inlaid document box', maker: 'Unknown', creationDate: 'c. 1910', lender: 'Holt Collection', medium: 'Walnut with brass inlay', dimensions: '11 × 31 × 22 cm', group: 'loan', day: '2026-10-16', owner: 'Samir Holt', organisation: 'Holt Collection', shared: true, template: templates[2], location: 'Lender inspection room', notes: 'Loose hinge reported before transport. Keep closed when moving.', category: 'Fair'},
      {accession: 'CM-061', title: 'Covered cream pitcher', maker: 'R. Fenwick', creationDate: 'c. 1902', medium: 'Glazed earthenware', dimensions: '16 × 11 cm', group: 'winter', day: '2026-10-14', location: 'Study store', notes: 'Lid marked to match the body. No movement at the handle.', category: 'Good'},
      {accession: 'CM-213', title: 'Seated cat statuette', maker: 'Mira Lennox', creationDate: '1932', medium: 'Patinated bronze', dimensions: '19.1 × 8.4 cm', group: 'winter', day: '2026-10-12', location: 'Sculpture store', notes: 'Small isolated areas of old polish at the top of the ears.', category: 'Good'},
      {accession: 'CM-208', title: 'Rushes at the causeway', maker: 'Nora Hale', creationDate: '1951', medium: 'Graphite on laid paper', dimensions: '28 × 19 cm', group: 'loan', day: '2026-10-11', owner: 'Lucia Patel', location: 'Works on paper, exam table', notes: 'Toned along the top edge. Keep in window mount for transport.', category: 'Fair'},
      {accession: 'CM-179', title: 'Spindle-backed side chair', maker: 'Unknown', creationDate: 'c. 1860', medium: 'Elm and ash', dimensions: '88 × 44 × 46 cm', day: '2026-10-09', owner: 'Lucia Patel', template: templates[2], location: 'Furniture store', notes: 'Minor movement at the rear left stretcher. Photographs are not filed yet.', category: 'Fair'},
      {accession: 'CM-028', title: 'Embroidered herbarium folio', maker: 'Unknown', creationDate: 'c. 1925', medium: 'Linen and silk', dimensions: '25 × 34 cm', day: '2026-08-20', archived: true, location: 'Textile storage', notes: 'Returned to lender after final inspection.', category: 'Good'}
    ];
    for (const seed of records) {
      const owner = seed.owner || me;
      const version = snapshot({...seed, fixture: true, examiner: owner, date: seed.day, examinerTitle: 'Registrar'});
      Object.assign(version, {id: 'v1', name: 'Intake', author: owner, savedAt: `${seed.day}T12:41:53Z`});
      if (seed.accession === 'CM-107') version.images[1].marks.push(mark('intake-abrasion', 'Abrasion', 704, 571, 'Small pre-existing abrasion along the inner rim.', 2));
      root.reports.push({id: seed.accession, owner, organisation: seed.organisation || organisation, shared: Boolean(seed.shared), archived: Boolean(seed.archived), groups: seed.group ? [seed.group] : [], versions: [freeze(version)], draft: null});
    }
    return root;
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) {
        saved.reports.forEach(report => report.versions.forEach(freeze));
        return saved;
      }
    } catch { /* A file origin can decline persistent storage. */ }
    return fixtures();
  }
  const data = load();
  const getReport = id => data.reports.find(report => report.id === id) || null;
  const getDraft = id => getReport(id)?.draft || null;
  const getVersion = (id, versionId) => {
    const versions = getReport(id)?.versions;
    return (versionId ? versions?.find(version => version.id === versionId) : versions?.at(-1)) || null;
  };
  const canEdit = report => Boolean(report && !report.archived && report.organisation === organisation && !report.shared);
  const ownDraft = id => canEdit(getReport(id)) ? getDraft(id) : null;
  const stamp = () => new Date().toISOString();
  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      window.CM?.notify('Changes are kept in this window. Browser storage is unavailable or full.');
    }
  }
  function makeDraft(version) {
    return Object.assign(structuredClone(version), {id: `draft-${++data.counter}`, savedAt: stamp(), author: me});
  }
  function addDraft(seed, groupId) {
    const accession = seed.accession?.trim();
    const id = accession && !getReport(accession) ? accession : `report-${++data.counter}`;
    const draft = makeDraft(snapshot({...seed, accession}));
    if (seed.fixture && accession === 'CM-104') draft.images.find(image => image.id === 'foot').marks.push(mark('foot-abrasion', 'Abrasion', 693, 578, 'Old abrasion with softened edges; no loose material.', 2));
    const report = {id, owner: me, organisation, shared: false, archived: false, groups: groupId ? [groupId] : [], versions: [], draft};
    data.reports.unshift(report);
    return report;
  }
  const cleanAccession = value => value.trim().toLowerCase();
  function hasAccession(value, except) {
    const accession = cleanAccession(value);
    return Boolean(accession && data.reports.some(report => report.id !== except && [report.draft, ...report.versions].some(version => version && cleanAccession(version.details.accession) === accession)));
  }
  function createReport(seed, groupId) {
    const report = addDraft(seed, groupId);
    persist();
    return report;
  }
  function createGroup(name) {
    const id = `group-${++data.counter}`;
    data.groups.push({id, name});
    persist();
    return id;
  }
  function setGroupMembers(groupId, ids, included) {
    if (!data.groups.some(group => group.id === groupId)) return;
    for (const id of ids) {
      const report = getReport(id);
      if (!canEdit(report)) continue;
      if (included && !report.groups.includes(groupId)) report.groups.push(groupId);
      if (!included) report.groups = report.groups.filter(group => group !== groupId);
    }
    persist();
  }
  function setArchived(ids, archived) {
    for (const id of ids) {
      const report = getReport(id);
      if (report?.organisation === organisation && !report.shared) report.archived = archived;
    }
    persist();
  }
  function startDraft(id, versionId) {
    const report = getReport(id);
    if (!canEdit(report)) return null;
    if (!report.draft) {
      const base = getVersion(id, versionId);
      if (!base) return null;
      report.draft = makeDraft(base);
      persist();
    }
    return report.draft;
  }
  function updateDraft(id, mutate) {
    const draft = ownDraft(id);
    if (!draft) return null;
    mutate(draft);
    persist();
    return draft;
  }
  function saveDraft(id) {
    return updateDraft(id, draft => { draft.savedAt = stamp(); });
  }
  function discardDraft(id) {
    const report = getReport(id);
    if (!canEdit(report)) return;
    if (report.versions.length) report.draft = null;
    else data.reports.splice(data.reports.indexOf(report), 1);
    persist();
  }
  function submit(id, name) {
    const report = getReport(id);
    const draft = ownDraft(id);
    if (!draft) return null;
    const number = report.versions.length + 1;
    const version = freeze(Object.assign(structuredClone(draft), {
      id: `v${number}`, name: name?.trim() || (number === 1 ? 'Intake' : `Version ${number}`), savedAt: stamp(), author: me
    }));
    report.versions.push(version);
    report.draft = null;
    persist();
    return version;
  }

  window.CM = {
    assets,
    store: {
      me, organisation, templates, getReport, getDraft, startDraft, updateDraft, saveDraft, discardDraft, submit,
      getVersion, listVersions: id => getReport(id)?.versions.slice() || [], canEdit, hasAccession, createReport,
      listReports: () => data.reports.slice(), listGroups: () => data.groups.slice(), createGroup, setGroupMembers, setArchived,
      importReports(seeds, groupId) {
        const imported = seeds.map(seed => addDraft(seed, groupId));
        persist();
        return imported;
      }
    }
  };
})();
