(() => {
  'use strict';

  const byId = id => document.getElementById(`studio-${id}`);
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, className) => {
    const node = element('button', text, className);
    node.type = 'button';
    return node;
  };
  const panes = { catalog: byId('catalog'), furniture: byId('furniture'), plan: byId('plan'), view: byId('view') };
  const menubar = byId('menubar'), toolbar = byId('toolbar'), popup = byId('popup');
  const workspace = byId('workspace'), libraryToggle = byId('library-toggle');
  const projectsBar = byId('projects'), help = byId('help');
  const compact = matchMedia('(max-width: 740px)');
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const editingText = node => Boolean(node?.closest('textarea, input:not([type]), input:is([type=text], [type=search], [type=number], [type=email], [type=url], [type=password]), [contenteditable]:not([contenteditable=false])'));
  const formControl = node => node?.closest('button, input, select, textarea, summary, a[href], [contenteditable], [tabindex]');
  const inLibrary = key => key === 'catalog' || key === 'furniture';
  const planMode = v => v.plan.mode ?? 'select';
  const textStyleOn = property => (view, doc) => {
    let found = false;
    for (const entity of doc.entities) {
      if (entity.type !== 'text' || !view.selection.includes(entity.id)) continue;
      if (entity[property] !== true) return false;
      found = true;
    }
    return found;
  };
  const definitions = {
    'file.new': ['New…', 'n'], 'file.newFromDemo': ['New Home from Demo…'], 'file.open': ['Open…', 'o'], 'file.recent': ['Open Recent…'],
    'file.close': ['Close Home'], 'file.rename': ['Rename Home…'], 'file.save': ['Save', 's'], 'file.saveAs': ['Save As…', 'shift+s'],
    'file.pageSetup': ['Page Setup…'], 'file.printPreview': ['Print Preview…'], 'file.print': ['Print…', 'p'], 'file.printPdf': ['Print to PDF…'],
    'file.preferences': ['Preferences…', ','],
    'edit.undo': ['Undo', 'z'], 'edit.redo': ['Redo', 'shift+z'], 'edit.cut': ['Cut', 'x'], 'edit.copy': ['Copy', 'c'],
    'edit.paste': ['Paste', 'v'], 'edit.delete': ['Delete', 'Delete'], 'edit.selectAll': ['Select All', 'a'],
    'edit.pasteToGroup': ['Paste to Group'], 'edit.pasteStyle': ['Paste Style'], 'edit.selectAllLevels': ['Select All at All Levels'],
    'catalog.add': ['Add to Home'], 'catalog.search': ['Search Catalog…'], 'catalog.import': ['Import Furniture…'],
    'furniture.modify': ['Modify Furniture…'], 'furniture.flip': ['Mirror Furniture'], 'furniture.visibility': ['Toggle Selected Furniture Visibility'],
    'furniture.columns': ['Show Additional Columns'],
    'furniture.exportCsv': ['Export to CSV…'],
    'furniture.addToGroup': ['Add to Group'], 'furniture.group': ['Group'], 'furniture.ungroup': ['Ungroup'],
    'furniture.alignTop': ['Align on Top'], 'furniture.alignBottom': ['Align on Bottom'],
    'furniture.alignLeft': ['Align on Left'], 'furniture.alignRight': ['Align on Right'],
    'furniture.alignFront': ['Align on Front Side'], 'furniture.alignBack': ['Align on Back Side'],
    'furniture.alignLeftSide': ['Align on Left Side'], 'furniture.alignRightSide': ['Align on Right Side'],
    'furniture.alignSideBySide': ['Align Side by Side'],
    'furniture.distributeHorizontal': ['Distribute Horizontally'], 'furniture.distributeVertical': ['Distribute Vertically'],
    'furniture.resetElevation': ['Reset Elevation'],
    'plan.select': ['Select', '', v => planMode(v) === 'select'], 'plan.pan': ['Pan', '', v => planMode(v) === 'pan'],
    'plan.wall': ['Create Walls', '', v => planMode(v) === 'wall'], 'plan.room': ['Create Rooms', '', v => planMode(v) === 'room'],
    'plan.polyline': ['Create Polylines', '', v => planMode(v) === 'polyline'],
    'plan.dimension': ['Create Dimensions', '', v => planMode(v) === 'dimension'], 'plan.text': ['Add Text', '', v => planMode(v) === 'text'],
    'plan.modify': ['Modify Plan Item…'], 'plan.wallSplit': ['Split Wall'], 'plan.finish': ['Finish Drawing'], 'plan.cancel': ['Cancel Drawing'],
    'plan.wallJoin': ['Join Walls'], 'plan.wallReverse': ['Reverse Wall Direction'],
    'plan.flipHorizontal': ['Flip Horizontally'], 'plan.flipVertical': ['Flip Vertically'],
    'plan.compassModify': ['Modify Compass…'],
    'plan.textIncrease': ['Increase Text Size'], 'plan.textDecrease': ['Decrease Text Size'],
    'plan.textBold': ['Bold', '', textStyleOn('bold')], 'plan.textItalic': ['Italic', '', textStyleOn('italic')],
    'plan.magnetism': ['Magnetism', '', v => v.plan.magnetism ?? store.preferences().magnetism !== false],
    'plan.lock': ['Lock Base Plan', '', v => Boolean(v.plan.locked)], 'plan.rulers': ['Rulers', '', v => v.plan.rulers ?? store.preferences().rulers],
    'plan.levelAdd': ['Add Level…'], 'plan.levelModify': ['Modify Level…'], 'plan.levelDelete': ['Delete Level…'],
    'plan.levelAddSameElevation': ['Add Level at Same Elevation…'], 'plan.levelHide': ['Make Level Unviewable'],
    'plan.levelOnly': ['Make Level the Only Viewable One'], 'plan.levelShowAll': ['Make All Levels Viewable'],
    'plan.backgroundImport': ['Import Background Image…'], 'plan.backgroundModify': ['Modify Background Image…'],
    'plan.backgroundToggle': ['Show Background Image', '', (v, doc) => doc.background?.levelId === v.levelId && doc.background.visible !== false],
    'plan.backgroundDelete': ['Delete Background Image'], 'plan.zoomIn': ['Zoom In', '+'], 'plan.zoomOut': ['Zoom Out', '-'],
    'plan.fit': ['Fit Plan'], 'plan.exportSvg': ['Export to SVG…'],
    'view.aerial': ['Aerial View', '', v => v.camera.mode === 'aerial'], 'view.visit': ['Virtual Visit', '', v => v.camera.mode === 'visit'],
    'view.move': ['Selection and Editing in 3D View', '', v => store.preferences().editIn3d && v.camera.editing !== false],
    'view.edit': ['Modify Selected Furniture…'], 'view.camera': ['Modify Point of View…'], 'view.reset': ['Reset Point of View'],
    'view.store': ['Store Point of View…'], 'view.recall': ['Go to Point of View…'], 'view.remove': ['Delete Points of View…'],
    'view.allLevels': ['Display All Viewable Levels', '', v => v.allLevels === true],
    'view.selectedLevel': ['Display Current Level Only', '', v => v.allLevels !== true],
    'view.settings': ['Modify 3D View…'],
    'view.photo': ['Create Photo…'], 'view.batchPhoto': ['Create Photos at Points of View…'], 'view.route': ['Create Camera Route…'], 'view.obj': ['Export to OBJ…'],
    'help.guide': ['Room Plan Help', 'F1'], 'help.keys': ['Keyboard Shortcuts'], 'help.files': ['File and Output Formats'],
    'help.visibility': ['Visibility and Levels'], 'help.differences': ['Differences from Sweet Home 3D'], 'help.about': ['About Room Plan'],
  };
  const groupCommands = ['furniture.addToGroup','furniture.group','furniture.ungroup'];
  const alignCommands = [
    'furniture.alignTop','furniture.alignBottom','furniture.alignLeft','furniture.alignRight',
    'furniture.alignFront','furniture.alignBack','furniture.alignLeftSide','furniture.alignRightSide',
    'furniture.alignSideBySide','furniture.distributeHorizontal','furniture.distributeVertical','furniture.resetElevation',
  ];
  const wallCommands = ['plan.wallJoin','plan.wallReverse','plan.wallSplit'];
  const textCommands = ['plan.textIncrease','plan.textDecrease','plan.textBold','plan.textItalic'];
  const levelCommands = [
    'plan.levelAdd','plan.levelAddSameElevation','plan.levelModify','plan.levelDelete','',
    ':Document level visibility','plan.levelHide','plan.levelOnly','plan.levelShowAll',
  ];
  const viewScopeCommands = ['', ':3D display scope','view.selectedLevel','view.allLevels'];
  const menus = {
    File: ['file.new','file.newFromDemo','file.open','file.recent','', 'file.save','file.saveAs','file.rename','file.close','', 'file.pageSetup','file.printPreview','file.print','file.printPdf','', 'file.preferences'],
    Edit: ['edit.undo','edit.redo','', 'edit.cut','edit.copy','edit.paste','edit.pasteToGroup','edit.pasteStyle','edit.delete','edit.selectAll','edit.selectAllLevels'],
    Furniture: ['catalog.add','furniture.modify','furniture.flip','furniture.visibility',...groupCommands,'', ':Align and distribute',...alignCommands,'', 'furniture.columns','catalog.search','catalog.import','furniture.exportCsv'],
    Plan: ['plan.select','plan.pan','plan.wall','plan.room','plan.polyline','plan.dimension','plan.text','', 'plan.modify','plan.flipHorizontal','plan.flipVertical','plan.compassModify',...wallCommands,'plan.finish','plan.cancel','', ':Text style',...textCommands,'', 'plan.magnetism','plan.lock','plan.rulers','', ':Levels',...levelCommands,'', ':Background image','plan.backgroundImport','plan.backgroundModify','plan.backgroundToggle','plan.backgroundDelete','', 'plan.zoomIn','plan.zoomOut','plan.fit','plan.exportSvg'],
    '3D view': ['view.aerial','view.visit','view.move','view.edit',...viewScopeCommands,'', 'view.camera','view.reset','view.settings','', 'view.store','view.recall','view.remove','', 'view.photo','view.batchPhoto','view.route','view.obj'],
    Window: [],
    Help: ['help.guide','help.keys','help.visibility','help.files','help.differences','help.about'],
  };
  const contextMenus = {
    catalog: ['catalog.add','furniture.addToGroup','catalog.search','catalog.import'],
    furniture: ['furniture.modify','furniture.visibility','furniture.flip',...groupCommands,'', ...alignCommands,'', 'edit.cut','edit.copy','edit.paste','edit.pasteToGroup','edit.pasteStyle','edit.delete','edit.selectAll','', 'furniture.columns','furniture.exportCsv'],
    plan: ['plan.select','plan.pan','', 'plan.modify','plan.flipHorizontal','plan.flipVertical','plan.compassModify',...wallCommands,...textCommands,'furniture.modify','', 'edit.cut','edit.copy','edit.paste','edit.pasteToGroup','edit.pasteStyle','edit.delete','edit.selectAll','edit.selectAllLevels','', 'plan.finish','plan.cancel','', 'plan.magnetism','plan.lock','plan.zoomIn','plan.zoomOut','plan.fit'],
    view: ['view.aerial','view.visit','view.move','view.edit',...viewScopeCommands,'', 'view.camera','view.reset','view.store','view.recall','view.settings','', 'view.photo','view.batchPhoto'],
  };
  const toolGroups = {
    File: [['file.new','plus'],['file.open','folder'],['file.save','save']],
    History: [['edit.undo','undo'],['edit.redo','redo']],
    Clipboard: [['edit.cut','cut'],['edit.copy','copy'],['edit.paste','paste']],
    Furniture: [['catalog.add','chair']],
    Plan: [['plan.select','pointer'],['plan.pan','pan'],['plan.wall','wall'],['plan.room','room'],['plan.polyline','line'],['plan.dimension','dimension'],['plan.text','text']],
    'Text style': [['plan.textIncrease','textUp'],['plan.textDecrease','textDown'],['plan.textBold','bold'],['plan.textItalic','italic']],
    Zoom: [['plan.zoomIn','zoomIn'],['plan.zoomOut','zoomOut']],
    Magnetism: [['plan.magnetism','magnet']],
    Render: [['view.photo','photo'],['view.route','route']],
    Help: [['help.guide','help']],
  };
  const icons = {
    plus:'M8 2v12M2 8h12', folder:'M1 4h5l2 2h7l-2 7H1zM1 4v9', save:'M2 1h10l2 2v12H2zM5 1v5h6V1M5 15v-5h6v5',
    chair:'M1 2h5v6h5v3H3V2M3 11v4m7-4v3m3-6v6m-3-3h6', help:'M15 8a7 7 0 1 0-14 0 7 7 0 1 0 14 0ZM6 6a2 2 0 0 1 4 0c0 2-2 2-2 4m0 2v.1',
    wall:'M1 13l12-8 2 2-12 8zM1 13V9l12-8 2 2v4M13 1v4', room:'M2 2h12v8h-4v4H2z',
    line:'M1 12l5-7 4 4 5-8M1 14v-2h2M14 1h1v2', magnet:'M3 2v7a5 5 0 0 0 10 0V2h-3v7a2 2 0 0 1-4 0V2zM3 5h3m4 0h3',
    cut:'M6 10l8-9M10 10 2 1M7 8l-3 3m5-3 3 3M6 12a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Zm9 0a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z',
    copy:'M5 5h9v10H5zM11 2H2v10', paste:'M5 3H3v12h10V3h-2M5 2h6v3H5zM5 9h6m-6 3h6',
    undo:'M5 2 1 6l4 4M1 6h9a4 4 0 0 1 0 8', redo:'M11 2l4 4-4 4m4-4H6a4 4 0 0 0 0 8',
    pointer:'M3 1v13l4-4 3 5 2-1-3-5h5z', pan:'M5 8V4a1 1 0 0 1 2 0v3-5a1 1 0 0 1 2 0v5-4a1 1 0 0 1 2 0v5-2a1 1 0 0 1 2 0v5l-2 4H6L2 9a1 1 0 0 1 2-1l1 2',
    zoomIn:'M10 10l4 4M12 6.5a5.5 5.5 0 1 0-11 0 5.5 5.5 0 0 0 11 0ZM4 6.5h5M6.5 4v5', zoomOut:'M10 10l4 4M12 6.5a5.5 5.5 0 1 0-11 0 5.5 5.5 0 0 0 11 0ZM4 6.5h5',
    text:'m1 13 5-10 5 10M3 9h6m4-5v5m-2-2.5h4', dimension:'M2 3v10m12-10v10M2 8h12m-9-2L2 8l3 2m6-4 3 2-3 2',
    textUp:'M1 13 5 3l4 10M3 9h4m5 2V4m-2 2 2-2 2 2', textDown:'M1 13 5 3l4 10M3 9h4m5-5v7m-2-2 2 2 2-2',
    bold:'M4 2h4c5 0 5 6 0 6H4m0-6v12h5c5 0 5-6 0-6H4', italic:'M7 2h6M3 14h6M10 2 6 14',
    photo:'M1 5h4l1-2h4l1 2h4v9H1zM11 9a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z', route:'M2 3h6v5h6v5M1 2h2v2H1zM13 12h2v2h-2z',
  };
  const objectCommands = new Set(['edit.cut','edit.copy','edit.paste','edit.pasteToGroup','edit.pasteStyle','edit.delete','edit.selectAll','edit.selectAllLevels']);
  const planModes = new Set(['plan.select','plan.pan','plan.wall','plan.room','plan.polyline','plan.dimension','plan.text']);
  const radioCommands = new Set([...planModes, 'view.aerial','view.visit','view.allLevels','view.selectedLevel']);
  const draftCommands = new Set(['plan.modify', 'furniture.modify']);
  const globalWithoutHome = new Set(['file.new','file.newFromDemo','file.open','file.recent','file.preferences','help.guide','help.keys','help.visibility','help.files','help.differences','help.about']);
  const commandControls = Array.from(document.querySelectorAll('#studio-chrome [data-command], #studio-home [data-command]'));
  const commands = new Map();
  const register = (id, run, enabled = () => true) => { commands.set(id, { run, enabled }); };
  const paneForProject = new Map();
  const draftContexts = new Map();
  let menuPress = null;
  let mounted = false, front = true, menu = null, projectId = '', activePane = 'plan', workFocus = null;
  let projectsSignature = '', recentSignature = '', dragSplit = null;
  const status = message => { byId('status').textContent = message; };
  const store = RoomProjects.create(onChange);

  function setPane(key) {
    if (!key || key === activePane) return;
    activePane = key;
    if (projectId) paneForProject.set(projectId, key);
    renderScope();
  }

  function renderScope() {
    for (const key of Object.keys(panes)) panes[key].toggleAttribute('data-active', key === activePane);
    updateCommands();
  }

  function toggleLibrary(open, moveFocus = false) {
    if (open && (!compact.matches || !store.active())) return;
    const wasOpen = workspace.hasAttribute('data-library-open');
    workspace.toggleAttribute('data-library-open', open);
    libraryToggle.setAttribute('aria-expanded', String(open));
    if (moveFocus && wasOpen !== open) {
      if (open) panes.catalog.focus({ preventScroll: true });
      else {
        if (inLibrary(activePane)) setPane('plan');
        libraryToggle.focus({ preventScroll: true });
      }
    }
  }

  function scope() {
    return { pane: activePane, text: workFocus?.isConnected && editingText(workFocus) };
  }

  function enabled(id, source) {
    const command = commands.get(id);
    if (!command) return false;
    if (!store.active() && !globalWithoutHome.has(id)) return false;
    if (source.text && (objectCommands.has(id) || id === 'edit.undo' || id === 'edit.redo')) return false;
    if (objectCommands.has(id) && source.pane === 'catalog') return false;
    if (id === 'view.edit' && source.pointed === false) return false;
    return command.enabled(source);
  }

  function rememberDraftContext(project) {
    if (!project) return;
    const {draft, camera} = project.view;
    if (draft?.owner === 'plan-editor' && draft.kind === 'entity') {
      if (draftContexts.get(project.id)?.target === draft.id) return;
      if (project.document.entities.some(entity => entity.id === draft.id && entity.type === 'furniture')) {
        draftContexts.set(project.id, {target: draft.id, mode: camera.mode, route: false});
        return;
      }
    }
    draftContexts.delete(project.id);
  }

  function focusedDraft() {
    return document.activeElement?.closest('[data-room-plan-draft] :is(input, select, textarea)[name]')
      ? draftContexts.get(projectId) : null;
  }

  function returnFromRoute() {
    const owner = draftContexts.get(projectId);
    if (!owner?.route) return;
    owner.route = false;
    if (owner.mode === store.active()?.view.camera.mode) planEditor.resumeDraftFocus();
  }

  function run(id, source = scope(), origin = focusedDraft()) {
    if (!enabled(id, source)) return;
    if (id === 'catalog.search' || id === 'furniture.columns') toggleLibrary(true);
    else if (compact.matches && (id.startsWith('plan.') || id.startsWith('view.') || draftCommands.has(id))) toggleLibrary(false);
    if (planModes.has(id)) panes.plan.focus({ preventScroll: true });
    const historyLabel = id === 'edit.undo' ? store.undoLabel() : id === 'edit.redo' ? store.redoLabel() : null;
    const owner = draftContexts.get(projectId);
    const beforeMode = owner && store.active().view.camera.mode;
    if (id === 'view.route' && owner) owner.route = owner === origin && owner.mode === beforeMode;
    commands.get(id).run(source);
    if ((id === 'view.aerial' || id === 'view.visit') && owner && beforeMode !== owner.mode &&
        store.active().view.camera.mode === owner.mode) planEditor.resumeDraftFocus();
    if (id === 'furniture.columns' && compact.matches) panes.furniture.focus({ preventScroll: true });
    if (historyLabel !== null) status(historyLabel ? `${id === 'edit.undo' ? 'Undid' : 'Redid'}: ${historyLabel}` : '');
    updateCommands();
  }

  function checked(id) {
    const active = store.active();
    return active && Boolean(definitions[id][2](active.view, active.document));
  }

  function shortcutText(key) {
    if (!key) return '';
    if (key === 'Delete') return mac ? '⌫' : 'Del';
    if (key === 'F1') return key;
    const shift = key.startsWith('shift+');
    return `${shift ? mac ? '⇧' : 'Shift+' : ''}${mac ? '⌘' : 'Ctrl+'}${(shift ? key.slice(6) : key).toUpperCase()}`;
  }

  function buildControls() {
    Object.keys(menus).forEach((name, index) => {
      const trigger = button(name);
      trigger.dataset.menu = name;
      trigger.tabIndex = index === 0 ? 0 : -1;
      trigger.setAttribute('role', 'menuitem');
      trigger.setAttribute('aria-haspopup', 'menu');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', popup.id);
      menubar.append(trigger);
    });
    for (const [group, items] of Object.entries(toolGroups)) {
      const block = element('div', '', 'studio-tool-group');
      block.setAttribute('role', 'group');
      block.setAttribute('aria-label', group);
      for (const [id, icon] of items) {
        const tool = button('', 'studio-tool');
        const label = definitions[id][0];
        tool.dataset.command = id;
        tool.title = label;
        tool.setAttribute('aria-label', label);
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 16 16');
        svg.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS(svg.namespaceURI, 'path');
        path.setAttribute('d', icons[icon]);
        svg.append(path);
        tool.append(svg);
        commandControls.push(tool);
        block.append(tool);
      }
      toolbar.append(block);
    }
  }

  function updateCommands() {
    const source = scope();
    for (const control of commandControls) {
      const id = control.dataset.command;
      control.disabled = !enabled(id, source);
      if (definitions[id]?.[2]) control.setAttribute('aria-pressed', String(Boolean(checked(id))));
    }
    if (menu) for (const item of popup.querySelectorAll('[data-command]')) setMenuItemState(item, menu.source);
  }

  function setMenuItemState(item, source) {
    const id = item.dataset.command;
    item.setAttribute('aria-disabled', String(!enabled(id, source)));
    if (definitions[id][2]) {
      const on = Boolean(checked(id));
      item.setAttribute('aria-checked', String(on));
      item.firstChild.textContent = on ? '✓' : '';
    }
  }

  function closeMenu(restore = false) {
    if (!menu) return;
    const { trigger, prior } = menu;
    menu = null;
    popup.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    if (restore) (trigger ?? (prior?.isConnected ? prior : panes[activePane]))?.focus({ preventScroll: true });
  }

  function menuItem(label, role, key) {
    const item = button('');
    const mark = element('span');
    mark.setAttribute('aria-hidden', 'true');
    item.append(mark, element('span', label), element('kbd', shortcutText(key)));
    item.tabIndex = -1;
    item.setAttribute('role', role);
    return item;
  }

  function appendWindowItems() {
    const open = store.list();
    for (const {id, name, dirty} of open) {
      const selected = id === store.active()?.id;
      const item = menuItem(name, 'menuitemradio');
      item.dataset.openProject = id;
      item.setAttribute('aria-checked', String(selected));
      if (dirty) item.setAttribute('aria-label', `${name}, unsaved changes`);
      item.firstChild.textContent = selected ? '✓' : '';
      popup.append(item);
    }
    if (!open.length) {
      const item = menuItem('No open homes', 'menuitem');
      item.setAttribute('aria-disabled', 'true');
      popup.append(item);
    }
  }

  function openMenu(items, options) {
    const origin = options.origin ?? menu?.origin ?? focusedDraft();
    closeMenu();
    const { trigger, point, source = scope(), last = false } = options;
    const prior = document.activeElement;
    menu = { trigger, prior, source, origin };
    popup.replaceChildren();
    popup.setAttribute('aria-label', trigger?.textContent || panes[source.pane].getAttribute('aria-label'));
    if (trigger?.dataset.menu === 'Window') appendWindowItems();
    for (const id of items) {
      if (!id) {
        const line = element('hr');
        line.setAttribute('role', 'separator');
        popup.append(line);
        continue;
      }
      if (id.startsWith(':')) {
        const caption = element('div', id.slice(1), 'studio-popup-caption');
        caption.setAttribute('role', 'presentation');
        popup.append(caption);
        continue;
      }
      const [label, key, toggle] = definitions[id];
      const item = menuItem(label, radioCommands.has(id) ? 'menuitemradio' : toggle ? 'menuitemcheckbox' : 'menuitem', key);
      item.dataset.command = id;
      setMenuItemState(item, source);
      popup.append(item);
    }
    const anchor = trigger?.getBoundingClientRect();
    const x = point?.x ?? anchor.left, y = point?.y ?? anchor.bottom;
    popup.style.maxHeight = anchor ? `${Math.max(0, innerHeight - y - 6)}px` : '';
    popup.hidden = false;
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    const { width, height } = popup.getBoundingClientRect();
    popup.style.left = `${Math.max(6, Math.min(x, innerWidth - width - 6))}px`;
    popup.style.top = `${Math.max(6, Math.min(y, innerHeight - height - 6))}px`;
    const entries = popup.querySelectorAll('button');
    (last ? entries[entries.length - 1] : entries[0])?.focus({ preventScroll: false });
  }

  const menuTriggers = () => Array.from(menubar.querySelectorAll('button'));
  function moveMenuTrigger(trigger, step, open = false) {
    const triggers = menuTriggers();
    const next = triggers.at((triggers.indexOf(trigger) + step) % triggers.length);
    triggers.forEach(item => { item.tabIndex = item === next ? 0 : -1; });
    next.focus();
    if (open) openMenu(menus[next.dataset.menu], { trigger: next });
  }
  function popupKey(event) {
    const buttons = Array.from(popup.querySelectorAll('button'));
    const index = buttons.indexOf(document.activeElement);
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') buttons.at((index + (key === 'ArrowDown' ? 1 : -1)) % buttons.length)?.focus();
    else if (key === 'Home' || key === 'End') buttons.at(key === 'Home' ? 0 : -1)?.focus();
    else if (menu.trigger && (key === 'ArrowLeft' || key === 'ArrowRight')) moveMenuTrigger(menu.trigger, key === 'ArrowRight' ? 1 : -1, true);
    else if (key === 'Escape') closeMenu(true);
    else if (key === 'Tab') { closeMenu(true); return; }
    else if (key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey && key !== ' ') {
      const search = buttons.slice(index + 1).concat(buttons.slice(0, index + 1));
      search.find(item => item.children[1].textContent.toLowerCase().startsWith(key.toLowerCase()))?.focus();
    } else return;
    event.preventDefault();
  }

  function renderProjects() {
    const active = store.active();
    const list = store.list();
    const signature = JSON.stringify([active?.id, list]);
    if (signature !== projectsSignature) {
      projectsSignature = signature;
      const current = document.activeElement;
      const previous = current.closest('[data-project]');
      projectsBar.replaceChildren();
      for (const project of list) {
        const tab = element('div', '', 'studio-project');
        tab.dataset.project = project.id;
        tab.toggleAttribute('data-active', project.id === active?.id);
        const select = button('', 'studio-project-name');
        const label = project.dirty ? `${project.name}, unsaved changes` : project.name;
        select.title = label;
        select.setAttribute('aria-label', label);
        select.append(element('span', project.name));
        if (project.dirty) {
          const mark = element('span', '', 'studio-project-dirty');
          mark.setAttribute('aria-hidden', 'true');
          select.append(mark);
        }
        select.setAttribute('aria-current', String(project.id === active?.id));
        select.addEventListener('click', () => store.open(project.id));
        const close = button('×', 'studio-project-close');
        close.setAttribute('aria-label', `Close ${project.name}`);
        close.addEventListener('click', () => projectActions.requestClose(project.id));
        tab.append(select, close);
        projectsBar.append(tab);
        if (previous?.dataset.project === project.id) (current.matches('.studio-project-close') ? close : select).focus({ preventScroll: true });
      }
    }
    document.title = active ? `${active.name}${active.dirty ? ' •' : ''} — Room Plan` : 'Room Plan';
    workspace.hidden = !active;
    toolbar.hidden = !active;
    libraryToggle.hidden = !active;
    byId('home').hidden = Boolean(active);
    if (active) return;
    const recent = store.recent();
    const nextRecent = JSON.stringify(recent);
    if (nextRecent === recentSignature) return;
    recentSignature = nextRecent;
    const listNode = byId('recent');
    listNode.replaceChildren();
    for (const project of recent) {
      const row = element('li');
      const open = button(project.name);
      open.addEventListener('click', () => store.open(project.id));
      row.append(open);
      listNode.append(row);
    }
    if (!recent.length) listNode.append(element('li', 'No recent homes in this session.'));
  }

  function renderSummary(active) {
    if (!active) return void (byId('summary').textContent = '');
    const { selection, levelId } = active.view;
    const level = active.document.levels.find(item => item.id === levelId);
    const selected = selection.length === 1 ? active.document.entities.find(item => item.id === selection[0]) : null;
    const name = selected?.name || selected?.text || selected?.type;
    const selectionText = selection.length === 1 ? (name ?? '1 selected') : selection.length ? `${selection.length} selected` : '';
    byId('summary').textContent = level ? [level.name, selectionText].filter(Boolean).join(' · ') : selectionText;
  }

  function onChange(event) {
    if (!mounted) return;
    const active = store.active();
    const id = active?.id ?? '';
    const switching = id !== projectId;
    if (switching) {
      projectId = id;
      activePane = paneForProject.get(id) ?? 'plan';
      workFocus = null;
      closeMenu();
      toggleLibrary(Boolean(!active?.view.draft && inLibrary(activePane)));
      status(active ? '' : 'Create a home or reopen a recent project.');
    }
    if (event.type === 'focus') return;
    if (event.type === 'draft' || switching) rememberDraftContext(active);
    if (event.type === 'project') {
      const open = new Set(store.list().map(project => project.id));
      for (const id of draftContexts.keys()) if (!open.has(id)) draftContexts.delete(id);
    }
    if (active?.view.draft?.owner === 'plan-editor' && (event.type === 'draft' || switching)) toggleLibrary(false);
    if (switching || ['project', 'document', 'saved'].includes(event.type)) renderProjects();
    if (event.type !== 'draft' && event.type !== 'saved') {
      const focused = document.activeElement;
      const inWork = Boolean(focused?.closest('[data-pane]'));
      if (active) planEditor.render();
      perspective.render();
      if (active && inWork && !focused.isConnected && document.activeElement === document.body) {
        panes[activePane].focus({ preventScroll: true });
      }
    }
    renderScope();
    renderSummary(active);
    if (switching) {
      if (!active) byId('home').querySelector('button').focus({ preventScroll: true });
      else if (!document.activeElement?.closest('[data-pane], dialog:modal')) panes[activePane].focus({ preventScroll: true });
    }
  }

  const planEditor = RoomPlanEditor.mount({ ...panes, store, status, register });
  const perspective = RoomPerspective.mount({
    viewport: panes.view, store, status, register,
    edit(id, field) { toggleLibrary(false); planEditor.edit(id, field); },
    resumeDraftFocus: planEditor.resumeDraftFocus,
    onRouteDismiss: returnFromRoute,
  });
  const projectActions = RoomProjectActions.mount({
    store, register, status, dialogs: byId('dialogs'),
    printSources: { plan: planEditor.printSource, view: perspective.printSource, scope: perspective.describeScope },
  });

  const helpContent = {
    guide: '<h3>Build a home</h3><p>Choose a level above the plan. Draw walls, then add a room and drag furniture from the catalog onto the ruled plan. Double-click an object or use Modify to edit exact dimensions and placement.</p><h3>Compare plan and 3D</h3><p>Drag an empty part of the 3D view to orbit. With 3D editing on, drag a visible piece of furniture to move it in the floor plane. Hold Alt to orbit over furniture. Switch to Virtual Visit to see from the visitor’s position.</p><h3>Return to work</h3><p>Switch homes using the tabs. Each keeps its own selection, view and pending edit. Undo changes the active home’s document, not its camera. In a narrow window, Furniture panes opens the catalog and list without hiding the plan or unloading the 3D view.</p>',
    visibility: '<h3>One piece of furniture</h3><p>Use Item visible in the furniture list to show or hide that piece in the plan and 3D view. Undo can reverse this change.</p><h3>Which levels the 3D view shows</h3><p>Under 3D view, choose Display Current Level Only or Display All Viewable Levels. This does not change furniture visibility, the camera, or Undo history. If you are editing furniture, focus returns to the same field without applying its value.</p><h3>Which levels are viewable in the home</h3><p>Use Document level visibility in the Plan menu or the level-tab context menu to change which floors are viewable. This edits the home. The 3D view does not show unviewable levels, even when it displays all viewable levels.</p>',
    files: '<ul><li>Save and Open use .room-plan.json. Native Sweet Home 3D (.sh3d) files and online accounts are not supported.</li><li>Furniture exports the current level’s list as a tab-delimited CSV, using the table’s visible columns and sort order. Import Furniture accepts a local JSON description: name, kind, width (w), depth (d) and height (h) in centimeters. It does not import native OBJ, DAE or SH3F geometry.</li><li>Plan exports the current level as SVG. Import Background Image accepts a local image and lets you calibrate it in the plan.</li><li>Create Photo saves a PNG from the browser’s 3D view, not a photorealistic render. Camera routes play locally; they do not encode a video.</li><li>Use Save OBJ… for geometry and Save matching MTL… for solid colors. Keep both files in the same folder. The export does not include textures.</li><li>Print and PDF use the browser’s print controls. The app cannot choose a printer or write silently to disk.</li></ul>',
    differences: '<h3>Handled by Pearl or the desktop app</h3><p>Use Window to switch between homes open in Room Plan. Pearl owns window controls. Room Plan does not open separate app windows or detach the 3D view. Native library and texture imports, .sh3d save and compression, and native video rendering are not available here.</p><h3>Study limits</h3><p>Groups are flat and cannot be nested. Additional Columns switches between fixed table layouts instead of exposing every native column, such as price and sales tax.</p>',
    about: '<p>Room Plan is a local read-through reference for a four-pane interior editor. It uses original demonstration homes and plain HTML, CSS and JavaScript. It is not Sweet Home 3D and does not require an account.</p>',
  };
  const shortcuts = new Map(Object.entries(definitions).filter(([, item]) => item[1]).map(([id, item]) => [item[1], id]));
  for (const [section, title] of [['guide','Room Plan Help'], ['keys','Keyboard Shortcuts'], ['visibility','Visibility and Levels'], ['files','File and Output Formats'], ['differences','Differences from Sweet Home 3D'], ['about','About Room Plan']]) register(`help.${section}`, () => {
    byId('help-title').textContent = title;
    const body = byId('help-body');
    if (section === 'keys') {
      const list = element('dl');
      for (const [key, id] of shortcuts) list.append(element('dt', definitions[id][0]), element('dd', shortcutText(key)));
      for (const [label, key] of [['Open pane context menu','Shift+F10'],['Close menu or cancel gesture','Esc'],['Resize focused divider','Arrow keys'],['Open or switch menu','Alt + F/E/U/P/3/W/H']]) list.append(element('dt', label), element('dd', key));
      body.replaceChildren(list, element('p', 'Cut, copy, paste, Delete, Select All and undo stay with the text field while you type. Use a pane’s context menu or leave the field to act on the home.'));
    } else body.innerHTML = helpContent[section];
    help.showModal();
  });

  buildControls();
  document.addEventListener('focusin', ({ target }) => {
    const pane = target.closest('[data-pane]');
    if (pane) {
      workFocus = target;
      setPane(pane.dataset.pane);
      updateCommands();
    }
  });
  document.addEventListener('pointerdown', ({ target, button: mouseButton }) => {
    const trigger = target.closest('[data-menu]');
    menuPress = trigger && mouseButton === 0 ? {trigger, origin: focusedDraft()} : null;
    if (menu && !popup.contains(target) && !menubar.contains(target)) closeMenu();
    const pane = target.closest('[data-pane]');
    if (pane && mouseButton === 0) {
      if (!formControl(target) || formControl(target) === pane) pane.focus({ preventScroll: true });
      workFocus = target;
      setPane(pane.dataset.pane);
      updateCommands();
    }
  }, true);
  document.addEventListener('click', ({ target }) => {
    if (target.closest('#studio-library-toggle')) { toggleLibrary(!workspace.hasAttribute('data-library-open'), true); return; }
    const trigger = target.closest('[data-menu]');
    if (trigger) {
      const origin = menuPress?.trigger === trigger ? menuPress.origin : null;
      menuPress = null;
      if (menu?.trigger === trigger) closeMenu(true);
      else openMenu(menus[trigger.dataset.menu], { trigger, origin });
      return;
    }
    const home = target.closest('#studio-popup [data-open-project]');
    if (home) {
      closeMenu(true);
      store.open(home.dataset.openProject);
      return;
    }
    const item = target.closest('[data-command]');
    if (!item || (!popup.contains(item) && !commandControls.includes(item))) return;
    const id = item.dataset.command;
    const source = menu?.source ?? scope();
    const origin = menu ? menu.origin : focusedDraft();
    if (!enabled(id, source)) return;
    if (menu) closeMenu(true);
    run(id, source, origin);
  });
  menubar.addEventListener('keydown', event => {
    const trigger = event.target.closest('[data-menu]');
    if (!trigger) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') moveMenuTrigger(trigger, event.key === 'ArrowRight' ? 1 : -1, Boolean(menu));
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') openMenu(menus[trigger.dataset.menu], { trigger, last: event.key === 'ArrowUp' });
    else if (event.key === 'Home' || event.key === 'End') {
      const triggers = menuTriggers();
      moveMenuTrigger(trigger, event.key === 'Home' ? -triggers.indexOf(trigger) : triggers.length - 1 - triggers.indexOf(trigger), Boolean(menu));
    } else return;
    event.preventDefault();
  });
  popup.addEventListener('keydown', popupKey);
  workspace.addEventListener('contextmenu', event => {
    const pane = event.target.closest('[data-pane]');
    if (!front || event.defaultPrevented || !pane || editingText(event.target)) return;
    const key = pane.dataset.pane;
    const items = key === 'plan' && event.target.closest('[data-level]') ? levelCommands : contextMenus[key];
    const anchor = event.target.getBoundingClientRect();
    event.preventDefault();
    pane.focus({ preventScroll: true });
    const source = { pane: key, text: false };
    if (key === 'view') source.pointed = Boolean(perspective.contextTarget(event));
    else planEditor.contextTarget(event);
    openMenu(items, {
      point: { x: event.clientX || anchor.left + 12, y: event.clientY || anchor.top + 12 },
      source,
    });
  });
  document.addEventListener('keydown', event => {
    if (!front || event.defaultPrevented || event.isComposing || document.querySelector('dialog:modal')) return;
    const { key, altKey, ctrlKey, metaKey, shiftKey, target } = event;
    const pane = target.closest('[data-pane]');
    if (pane && !editingText(target) && (key === 'ContextMenu' || (shiftKey && key === 'F10'))) {
      const rect = target.getBoundingClientRect();
      event.preventDefault();
      const key = pane.dataset.pane;
      const items = key === 'plan' && target.closest('[data-level][aria-selected=true]') ? levelCommands : contextMenus[key];
      openMenu(items, { point: { x: rect.left + 12, y: rect.top + 12 }, source: { pane: key, text: false } });
      return;
    }
    if (altKey && !ctrlKey && !metaKey) {
      const names = ['KeyF', 'KeyE', 'KeyU', 'KeyP', 'Digit3', 'KeyW', 'KeyH'];
      const trigger = menuTriggers()[names.indexOf(event.code)];
      if (trigger) {
        event.preventDefault();
        openMenu(menus[trigger.dataset.menu], { trigger });
      }
      return;
    }
    if (menu) return;
    if (key === 'Escape' && workspace.hasAttribute('data-library-open') && !store.active()?.view.draft) {
      event.preventDefault();
      toggleLibrary(false, true);
      return;
    }
    const commandKey = !editingText(target) && (key === 'Delete' || (key === 'Backspace' && pane)) ? 'Delete' :
      key === 'F1' ? key : (metaKey || ctrlKey) ? (shiftKey && key.length === 1 && /[A-Z]/i.test(key) ? `shift+${key.toLowerCase()}` : key.toLowerCase()) : '';
    const id = shortcuts.get(commandKey);
    const source = { pane: activePane, text: editingText(target) };
    if (!id || !enabled(id, source) || (id === 'edit.delete' && !pane)) return;
    if (source.text && id.startsWith('plan.')) return;
    event.preventDefault();
    run(id, source);
  });

  function resizeSplit(divider, ratio) {
    const min = Number(divider.getAttribute('aria-valuemin')), max = Number(divider.getAttribute('aria-valuemax'));
    const value = Math.max(min, Math.min(max, Math.round(ratio)));
    divider.parentElement.style.setProperty('--studio-split', `${value}%`);
    divider.setAttribute('aria-valuenow', String(value));
    divider.setAttribute('aria-valuetext', `${value}%`);
  }
  for (const divider of workspace.querySelectorAll('[data-split]')) {
    const split = divider.dataset.split;
    const column = split === 'workspace';
    divider.setAttribute('aria-valuemin', column ? '23' : '21');
    divider.setAttribute('aria-valuemax', column ? '54' : '78');
    resizeSplit(divider, { workspace: 30, library: 48, spatial: 48 }[split]);
    divider.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      divider.focus({ preventScroll: true });
      divider.setPointerCapture(event.pointerId);
      divider.dataset.dragging = '';
      const start = column ? event.clientX : event.clientY;
      const bounds = divider.parentElement.getBoundingClientRect();
      dragSplit = { divider, start, span: column ? bounds.width : bounds.height, value: Number(divider.getAttribute('aria-valuenow')) };
    });
    divider.addEventListener('pointermove', event => {
      if (dragSplit?.divider !== divider) return;
      const point = column ? event.clientX : event.clientY;
      resizeSplit(divider, dragSplit.value + 100 * (point - dragSplit.start) / dragSplit.span);
    });
    divider.addEventListener('lostpointercapture', () => {
      delete divider.dataset.dragging;
      if (dragSplit?.divider === divider) dragSplit = null;
    });
    divider.addEventListener('keydown', event => {
      const steps = column ? { ArrowLeft: -3, ArrowRight: 3 } : { ArrowUp: -3, ArrowDown: 3 };
      if (event.key === 'Home' || event.key === 'End') resizeSplit(divider, Number(divider.getAttribute(event.key === 'Home' ? 'aria-valuemin' : 'aria-valuemax')));
      else if (steps[event.key]) resizeSplit(divider, Number(divider.getAttribute('aria-valuenow')) + steps[event.key]);
      else return;
      event.preventDefault();
    });
  }

  compact.addEventListener('change', () => {
    closeMenu(true);
    if (compact.matches && inLibrary(activePane)) toggleLibrary(true);
    if (!compact.matches && document.activeElement === libraryToggle) panes[activePane].focus({ preventScroll: true });
  });
  addEventListener('resize', () => closeMenu(true));
  addEventListener('blur', () => closeMenu());
  mounted = true;
  onChange({ type: 'project' });
  window.StudioApp?.connect({ id: 'room-plan', onState({ active, visible }) {
    front = active;
    if (!active || !visible) {
      closeMenu();
      if (dragSplit) {
        delete dragSplit.divider.dataset.dragging;
        dragSplit = null;
      }
    }
  } });
})();
