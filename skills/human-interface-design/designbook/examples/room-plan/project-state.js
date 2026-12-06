'use strict';

const RoomProjects = (() => {
  const format = 'room-plan-project';
  const version = 1;
  const suffix = '.room-plan.json';
  const defaults = Object.freeze({
    unit: 'cm', catalogMode: 'folders', grid: true, rulers: true, magnetism: true,
    wallThickness: 12, wallHeight: 250, floorThickness: 20,
    navigationArrows: true, editIn3d: false, centerSelectionIn3d: false
  });
  const pageDefaults = Object.freeze({
    paper: 'a4', orientation: 'portrait', top: 18, right: 18, bottom: 18, left: 18,
    furniture: true, plan: true, view: true, scale: 0, header: '{project}', footer: '{page} / {pages}'
  });
  const floorId = 'ground';
  const rad = degrees => degrees * Math.PI / 180;
  const clone = value => structuredClone(value);
  const text = value => typeof value === 'string';
  const named = value => text(value) && !!value.trim();
  const finite = Number.isFinite;
  const positive = value => finite(value) && value > 0;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const fields = (value, keys, check) => keys.every(key => check(value[key]));
  const fail = message => { throw new Error(message); };
  const freeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  };
  const same = (a, b) => {
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && same(a[key], b[key]));
  };
  const fileName = name => (name.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').slice(0, 160) || 'Untitled') + suffix;
  const camera = (bounds, yaw = -28, pitch = 39) => ({
    mode: 'aerial', yaw: rad(yaw), pitch: rad(pitch), zoom: 1, x: bounds.w / 2, y: bounds.d / 2, z: 75
  });
  const startingView = (doc, persisted = {}) => ({
    levelId: doc.levels.some(level => level.id === persisted.levelId) ? persisted.levelId : doc.levels[0].id,
    camera: persisted.camera ?? camera(doc.bounds), plan: persisted.plan ?? {zoom: 1, dx: 0, dy: 0},
    selection: [], draft: null, focus: null
  });
  const workspaceView = ({levelId, camera, plan}) => ({levelId, camera, plan});
  function blank(preferences) {
    return {
      bounds: {w: 740, d: 475}, levels: [{id: floorId, name: 'Ground floor', elevation: 0,
        height: preferences.wallHeight, thickness: preferences.floorThickness}],
      entities: [], background: null, appearance: {}, cameraPresets: [], pageSetup: {...pageDefaults}
    };
  }
  const models = {
    sofa: ['Sofa', 'sofa', 218, 88, 84, '#b8a98f'],
    'coffee-table': ['Coffee table', 'table', 110, 58, 42, '#ad7644'],
    armchair: ['Armchair', 'chair', 81, 79, 83, '#86967a'],
    sideboard: ['Sideboard', 'cabinet', 133, 47, 91, '#987153'],
    bookcase: ['Filled bookcase', 'shelf', 85, 35, 180, '#82604b'],
    plant: ['Potted plant', 'plant', 50, 50, 82, '#6a8953'],
    'dining-table': ['Dining table', 'dining', 124, 82, 75, '#a27e59', 'Kitchen'],
    chair: ['Dining chair', 'seat', 46, 46, 87, '#b5946d', 'Kitchen'],
    'work-table': ['Work table', 'dining', 142, 68, 74, '#a27e59', 'Study'],
    'desk-chair': ['Desk chair', 'chair', 58, 58, 86, '#86967a', 'Study']
  };
  function floorEntities(levelId, wallPrefix, height, walls, pieces, rooms) {
    return [
      ...rooms.map(([id, name, left, top, right, bottom, color]) => ({
        id, name, type: 'room', levelId, color, points: [[left,top],[right,top],[right,bottom],[left,bottom]]
      })),
      ...walls.map(([x1,y1,x2,y2], i) => ({id: `${wallPrefix}${i+1}`, type: 'wall', levelId, x1,y1,x2,y2,
        thickness: 12, height, color: '#e1ddd1'})),
      ...pieces.map(([model,x,y,id = model,caption,angle = 0]) => {
        const [name,kind,w,d,h,color,category = 'Living room'] = models[model];
        return {type: 'furniture', id, levelId, name: caption ?? name, kind, x,y,w,d,h,
          elevation: 0, angle: rad(angle), visible: true, color, category};
      })
    ];
  }
  function fixture(name, w, d, doorway, yaw, pitch, pieces, rooms, upper) {
    const doc = blank(defaults);
    doc.bounds = {w, d};
    const walls = [[0,0,w,0],[0,0,0,d],[w,0,w,d],[0,d,doorway,d],[doorway+90,d,w,d]];
    doc.entities = floorEntities(floorId, 'wall-', doc.levels[0].height, walls, pieces, rooms);
    if (upper) {
      const {level, walls, pieces, rooms} = upper;
      doc.levels.push(level);
      doc.entities.push(...floorEntities(level.id, `${level.id}-wall-`, level.height, walls, pieces, rooms));
    }
    return {name, document: freeze(doc), view: freeze({camera: camera(doc.bounds, yaw, pitch)})};
  }
  const initialHomes = ['linden','cedar'];
  const samples = new Map([
    ['linden', fixture('Linden apartment', 740, 475, 534, -28, 39, [
      ['sofa',195,80], ['coffee-table',390,228], ['armchair',107,328], ['sideboard',477,35], ['bookcase',684,35],
      ['dining-table',565,247], ['chair',563,177,'chair-north','Chair (north)'],
      ['chair',564,318,'chair-south','Chair (south)',180], ['plant',679,389]
    ], [
      ['living','Living room',6,6,450,469,'#e7dac3'], ['dining','Dining room',450,6,734,469,'#ecdfca']
    ])],
    ['cedar', fixture('Cedar loft', 550, 410, 368, 25, 47, [
      ['work-table',158,59], ['desk-chair',160,132], ['bookcase',480,32], ['armchair',129,278],
      ['coffee-table',231,278], ['plant',504,319]
    ], [
      ['studio','Studio',6,6,544,207,'#dfd6c9'], ['reading','Reading area',6,207,544,404,'#e8ded2']
    ])],
    ['maple', fixture('Maple duplex', 620, 440, 466, -31, 42, [
      ['sofa',215,70,'maple-sofa','Entry sofa'], ['dining-table',425,253,'maple-table','Breakfast table'],
      ['chair',425,183,'maple-chair','Breakfast chair']
    ], [
      ['maple-living','Entry and living',6,6,357,434,'#eadac0'],
      ['maple-breakfast','Breakfast room',357,6,614,434,'#e9e1d0']
    ], {
      level: {id:'maple-mezzanine', name:'Mezzanine', elevation:270, height:225, thickness:20, visible:true},
      walls: [[30,20,365,20],[30,20,30,245],[365,20,365,151]],
      pieces: [['work-table',230,66,'maple-desk','Mezzanine desk'], ['desk-chair',231,135,'maple-desk-chair','Mezzanine chair'],
        ['bookcase',55,186,'maple-mezzanine-bookcase','Mezzanine bookcase',90]],
      rooms: [['maple-study','Mezzanine study',36,26,359,239,'#d7e4e0']]
    })]
  ]);

  const endpoint = e => fields(e, ['x1','y1','x2','y2'], finite);
  const point = value => Array.isArray(value) && value.length === 2 && value.every(finite);
  const entityValid = {
    furniture: e => named(e.name) && named(e.kind) && fields(e, ['x','y','elevation','angle'], finite) &&
      fields(e, ['w','d','h'], positive) && typeof e.visible === 'boolean',
    wall: e => endpoint(e) && fields(e, ['thickness','height'], positive),
    room: e => Array.isArray(e.points) && e.points.length >= 3 && e.points.every(point),
    polyline: e => Array.isArray(e.points) && e.points.length >= 2 && e.points.every(point),
    dimension: e => endpoint(e) && finite(e.offset),
    text: e => fields(e, ['x','y'], finite) && text(e.text) && positive(e.size)
  };
  function validPage(page) {
    return object(page) && ['a4','letter'].includes(page.paper) && ['portrait','landscape'].includes(page.orientation) &&
      fields(page, ['top','right','bottom','left'], n => finite(n) && n >= 5 && n <= 45) &&
      fields(page, ['furniture','plan','view'], flag => typeof flag === 'boolean') && (page.furniture || page.plan || page.view) &&
      Number.isInteger(page.scale) && page.scale >= 0 && page.scale <= 2000 && text(page.header) && text(page.footer);
  }
  function parseArtifact(source) {
    let file;
    try { file = JSON.parse(source); }
    catch { fail('This file is not valid project JSON.'); }
    if (!object(file) || file.format !== format) fail('Choose a Room Plan project (.room-plan.json), not a Sweet Home 3D .sh3d file.');
    if (file.version !== version) fail('This Room Plan project uses an unsupported file version.');
    const {projectId, name, document: doc, view} = file;
    if (!named(projectId) || !named(name) || !object(doc) || !object(doc.bounds) || !fields(doc.bounds, ['w','d'], positive) ||
        !Array.isArray(doc.levels) || !doc.levels.length || !Array.isArray(doc.entities) || !object(doc.appearance) ||
        !(doc.background === null || object(doc.background)) || !Array.isArray(doc.cameraPresets) || !validPage(doc.pageSetup)) {
      fail('The project is missing its geometry, levels, or page setup.');
    }
    const levels = new Set();
    for (const level of doc.levels) {
      if (!object(level) || !fields(level, ['id','name'], named) || levels.has(level.id) || !finite(level.elevation) ||
          !fields(level, ['height','thickness'], positive)) fail('The project has an invalid level.');
      levels.add(level.id);
    }
    const entities = new Set();
    for (const entity of doc.entities) {
      if (!object(entity) || !named(entity.id) || entities.has(entity.id) || !levels.has(entity.levelId) ||
          !Object.hasOwn(entityValid, entity.type) || !entityValid[entity.type](entity)) fail('The project has an invalid plan object.');
      entities.add(entity.id);
    }
    if (!object(view) || !levels.has(view.levelId) || !object(view.camera) || !['aerial','visit'].includes(view.camera.mode) ||
        !fields(view.camera, ['yaw','pitch','x','y','z'], finite) || !positive(view.camera.zoom) || !object(view.plan) ||
        !fields(view.plan, ['dx','dy'], finite) || !positive(view.plan.zoom)) fail('The project has an invalid saved viewpoint.');
    return {id: projectId, name, document: freeze(doc), view: freeze(view)};
  }

  function download(name, content, mime = 'application/octet-stream') {
    const blob = content instanceof Blob ? content : new Blob([content], {type: mime});
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
    return name;
  }

  function create(onChange = () => {}) {
    const opened = new Map();
    const baseline = new Map(samples);
    const mru = new Set();
    let activeId = 'linden';
    let preferences = defaults;
    let sequence = 0;
    const entry = () => opened.get(activeId);
    const active = () => entry()?.current ?? null;
    const summary = ({id,name,dirty = false}) => ({id,name,dirty});
    const notify = (type, projectId = activeId) => onChange({type, projectId});
    const remember = id => { mru.delete(id); mru.add(id); };
    const newId = () => {
      let id;
      do { id = `home-${Date.now().toString(36)}-${++sequence}`; }
      while (opened.has(id) || baseline.has(id));
      return id;
    };
    function put(id, source, dirty = false) {
      const current = Object.freeze({id, name: source.name, document: source.document,
        view: freeze(startingView(source.document, source.view)), dirty});
      const project = {current, past: [], future: []};
      opened.set(id, project);
      return project;
    }
    for (const id of initialHomes) { put(id, samples.get(id)); remember(id); }
    remember(activeId);
    function activate(id) {
      activeId = id;
      remember(id);
      notify('project');
      return active();
    }
    function update(project, patch, type) {
      project.current = Object.freeze({...project.current, ...patch});
      notify(type, project.current.id);
    }
    function isDirty(id, name, doc) {
      const saved = baseline.get(id);
      return !saved || name !== saved.name || !(doc === saved.document || same(doc, saved.document));
    }
    function setDocument(project, doc) {
      const {id, name, view} = project.current;
      const levelId = doc.levels.some(level => level.id === view.levelId) ? view.levelId : doc.levels[0].id;
      const selection = view.selection.filter(id => doc.entities.some(e => e.id === id));
      update(project, {document: doc, dirty: isDirty(id, name, doc),
        view: levelId === view.levelId && selection.length === view.selection.length ? view : freeze({...view, levelId, selection})}, 'document');
    }
    function undoRedo(from, to, field) {
      const project = entry();
      if (!project?.[from].length) return false;
      const change = project[from].pop();
      project[to].push(change);
      setDocument(project, change[field]);
      return true;
    }
    function save(id = activeId, nameAs) {
      const project = opened.get(id);
      if (!project) return null;
      const current = project.current;
      const name = nameAs ?? current.name;
      const snapshot = {name, document: current.document, view: workspaceView(current.view)};
      const artifact = JSON.stringify({format, version, projectId: id, ...snapshot}, null, 2) + '\n';
      const filename = download(fileName(name), artifact, 'application/json');
      baseline.set(id, snapshot);
      update(project, {name, dirty: false}, 'saved');
      return filename;
    }
    function add(name = 'Untitled', sampleId) {
      const titles = new Set(Array.from(opened.values(), ({current}) => current.name));
      let title = name;
      for (let n = 2; titles.has(title); n++) title = `${name} ${n}`;
      const source = sampleId === undefined ? {document: freeze(blank(preferences))} : samples.get(sampleId);
      if (!source) return null;
      const id = newId();
      put(id, {...source, name: title}, true);
      return activate(id);
    }
    return {
      active,
      list: () => Array.from(opened.values(), item => summary(item.current)),
      recent: () => Array.from(mru).reverse().filter(id => opened.has(id) || baseline.has(id))
        .map(id => summary(opened.get(id)?.current ?? {id, ...baseline.get(id)})),
      open(id) {
        if (id === activeId) return active();
        if (!opened.has(id)) {
          const saved = baseline.get(id);
          if (!saved) return null;
          put(id, saved);
        }
        return activate(id);
      },
      add: name => add(name),
      addFromDemo: id => add('Untitled', id),
      demos: () => Array.from(samples, ([id, {name, document}]) => ({id,name,document})),
      rename(name) {
        const project = entry();
        const title = name.trim();
        if (!project || !title || title === project.current.name) return false;
        update(project, {name: title, dirty: isDirty(activeId, title, project.current.document)}, 'project');
        return true;
      },
      close(id = activeId, {discard = false} = {}) {
        const current = opened.get(id)?.current;
        if (!current || ((current.dirty || current.view.draft) && !discard)) return false;
        const saved = baseline.get(id);
        if (saved) baseline.set(id, {...saved, view: workspaceView(current.view)});
        else mru.delete(id);
        opened.delete(id);
        if (activeId === id) activeId = Array.from(mru).reverse().find(key => opened.has(key)) ?? null;
        notify('project');
        return true;
      },
      get: id => opened.get(id)?.current ?? null,
      commit(label, mutate) {
        const project = entry();
        if (!project) return false;
        const before = project.current.document;
        const after = clone(before);
        mutate(after);
        if (same(before, after)) return false;
        freeze(after);
        project.past.push({label, before, after});
        project.future.length = 0;
        setDocument(project, after);
        return true;
      },
      undo: () => undoRedo('past','future','before'),
      redo: () => undoRedo('future','past','after'),
      canUndo: () => !!entry()?.past.length,
      canRedo: () => !!entry()?.future.length,
      undoLabel: () => entry()?.past.at(-1)?.label ?? '',
      redoLabel: () => entry()?.future.at(-1)?.label ?? '',
      changeView(mutate) {
        const project = entry();
        if (!project) return false;
        const view = clone(project.current.view);
        mutate(view);
        if (same(view, project.current.view)) return false;
        update(project, {view: freeze(view)}, 'view');
        return true;
      },
      setDraft(draft) {
        const project = entry();
        if (project && !same(project.current.view.draft, draft)) update(project,
          {view: freeze({...project.current.view, draft: freeze(clone(draft))})}, 'draft');
      },
      setFocus(key) {
        const project = entry();
        if (project && key !== project.current.view.focus) update(project,
          {view: freeze({...project.current.view, focus: key})}, 'focus');
      },
      preferences: () => preferences,
      changePreferences(mutate) {
        const next = {...preferences};
        mutate(next);
        if (same(preferences, next)) return false;
        preferences = freeze(next);
        notify('preferences');
        return true;
      },
      download,
      save,
      importArtifact(source) {
        const file = parseArtifact(source);
        // Import a disk version into a separate tab when that identity is already open.
        const id = opened.has(file.id) ? newId() : file.id;
        baseline.set(id, file);
        put(id, file);
        return activate(id);
      }
    };
  }
  return {create, suffix};
})();
