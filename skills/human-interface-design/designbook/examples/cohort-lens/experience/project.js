(() => {
  'use strict';
  const app = window.CohortLens;
  const { text: t } = app;
  const all = Object.values;
  const project = app.project;
  const dataViews = [
    { id: 'all', label: 'All Project Data', rule: 'All recorded profiles and events' },
    { id: 'mobile', label: 'Mobile Only', rule: 'Platform is iOS Native or Android Native' },
  ];
  const types = { insights: 'Insights', funnels: 'Funnels', flows: 'Flows', retention: 'Retention' };
  const pages = [['home','Home'],['agent','Mixpanel Agent'],['events','Events'],['users','Users'],['cohorts','Cohorts'],['lexicon','Lexicon'],['destinations','Destinations'],['replay','Session Replay'],['heatmap','Heatmaps'],['experiments','Experiments'],['flags','Feature Flags'],['agent-intelligence','Agent Intelligence'],['metric-tree','Metric Trees'],['settings','Settings']];
  const settingsTabs = [['profile','Profile','Account'],['org-projects','Projects','Organization'],['overview','Overview','Project'],['users','Project Users','Project'],['data-views','Data Views','Project']];
  const icons = {
    agent:'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z', destinations:'M7 12h13m-5-5 5 5-5 5M10 5H4v14h6', 'agent-intelligence':'M3 17l5-5 4 4 8-9m-6 0h6v6',
    home:'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', search:'M21 21l-5-5M18 11a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
    data:'M20 6v12c0 4-16 4-16 0V6m16 0c0 4-16 4-16 0s16-4 16 0Zm0 6c0 4-16 4-16 0',
    events:'M3 12h4l3-7 4 14 3-7h4', users:'M16 21H3v-2c0-5 13-5 13 0Zm-3-13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Zm4-4c5 1 5 6 1 7m0 4c2 0 4 2 4 4v2h-3',
    cohorts:'M12 3l9 5-9 5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5', lexicon:'M4 4h7v16H4zm9 0h7v16h-7',
    replay:'M4 5h16v14H4zm6 4 5 3-5 3z', experiments:'M9 3h6m-5 0v6L4 19c-.5 1 .5 2 1.5 2h13c1 0 2-1 1.5-2L14 9V3M7 15h10',
    flags:'M5 22V3h14l-3 5 3 5H5', board:'M3 4h18v16H3zm0 5h18M9 9v11', plus:'M12 5v14M5 12h14',
    insights:'M4 19h16M5 16l5-6 4 2 5-7', funnels:'M4 5h16m-13 5h10m-7 5h4m-3 5h2', flows:'M4 5h4v4H4zm12 10h4v4h-4zm0-10h4v4h-4zM8 7h8M8 8c4 0 1 9 8 9', retention:'M4 5v14h16M7 8c0 4 3 7 12 7',
    heatmap:'M4 4h16v16H4zm8 0v16M4 12h16', 'metric-tree':'M10 3h4v4h-4zm-7 14h4v4H3zm14 0h4v4h-4zM12 7v6m7 4v-4H5v4',
    settings:'M10 3h4l.6 3 2 .9 2.6-.8 2 3.5-2 2v2l2 2-2 3.5-2.6-.8-2 .9-.6 3h-4l-.6-3-2-.9-2.6.8-2-3.5 2-2v-2l-2-2 2-3.5 2.6.8 2-.9Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    heart:'M12 21S3 15 3 9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 12-9 12Z', link:'M9 15l6-6m-5-3 2-2a5 5 0 0 1 7 7l-2 2m-3 5-2 2a5 5 0 0 1-7-7l2-2', pin:'M8 3h8l-1 8 3 4H6l3-4zm4 12v7',
    more:'M4 12h2m5 0h2m5 0h2', expand:'m9 5 7 7-7 7', down:'m5 9 7 7 7-7', close:'m6 6 12 12M6 18 18 6',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9c0-4 8-3 6 1-.5 1-3 1-3 4m0 2v1', rail:'M4 4h16v16H4zm5 0v16',
    text:'M4 6h16m-8 0v13m-4 0h8', media:'M4 4h16v16H4zm0 13 5-5 4 4 3-3 4 4', grip:'M8 5h1m6 0h1m-8 7h1m6 0h1m-8 7h1m6 0h1',
    filter:'M4 6h16M7 12h10m-7 6h4', check:'m4 12 5 5L20 6', clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  };
  function icon(name) { return '<svg class="cl-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'; }
  function option(value, label, selected, disabled = false) {
    return '<option value="'+t(value)+'"'+(value === selected ? ' selected' : '')+(disabled ? ' disabled' : '')+'>'+t(label)+'</option>';
  }
  function action(name, label, glyph, { key = name, active = '', kind = '', description = '' } = {}) {
    return '<button type="button" class="cl-action '+kind+'" data-action="'+t(name)+'" data-focus="'+t(key)+'"'+active+'>'+ (glyph ? icon(glyph) : '') +'<span>'+t(label)+'</span>'+description+'</button>';
  }
  function iconButton(name, label, glyph, attr = '', key = name) {
    return '<button type="button" class="icon-button cl-icon-button" data-action="'+t(name)+'" data-focus="'+t(key)+'" title="'+t(label)+'" aria-label="'+t(label)+'"'+attr+'>'+icon(glyph)+'</button>';
  }
  function bind(root, handlers) {
    const listener = event => {
      const target = event.target.closest('[data-action]');
      if (target && root.contains(target)) handlers[target.dataset.action]?.(target, event);
    };
    root.onclick = listener;
    return () => { if (root.onclick===listener) root.onclick=null; };
  }
  function focus(key) { document.querySelector('[data-focus="'+CSS.escape(key)+'"]')?.focus(); }
  const keyboard = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  const previewActors = new Map();
  const workSessions = new Map();
  const retainedViews = new Map();
  const activeView = () => dataViews.find(view => view.id === app.state.viewId) ?? dataViews[0];
  const person = (id, p = project()) => p.settings.teammates.find(member => member.id === id);
  const actor = (p = project()) => person(previewActors.get(p.id) ?? 'owner', p) ?? p.settings.teammates[0];
  const isAdmin = (p = project()) => actor(p).role === 'Admin';
  const canCreate = () => actor().role !== 'Consumer';
  const boardRecord = value => typeof value === 'string' ? project().boards[value] : value;
  const reportRecord = value => typeof value === 'string' ? project().reports[value] : value;
  const owner = board => board.ownerId ?? 'owner';
  const directGrant = (board, who) => board.access[who.id] ?? (who.role === 'Consumer' ? '' : board.access['team:product']);
  const projectGrant = board => board.access.project ?? (board.ownerId ? 'Off' : 'Viewer');
  function canEditBoard(value) {
    const board = boardRecord(value), who = actor();
    return !!board && (isAdmin() || owner(board) === who.id || (directGrant(board, who) || projectGrant(board)) === 'Editor');
  }
  function canViewBoard(value) { return !!boardRecord(value); }
  function discoverable(board) {
    return canEditBoard(board) || !!(directGrant(board, actor()) || (projectGrant(board) !== 'Off'));
  }
  function reportSource(value) {
    const report = reportRecord(value);
    return report && (project().boards[report.boardId] ?? all(project().boards).find(board => board.items.some(item => item.kind === 'report' && item.id === report.id)));
  }
  function canEditReport(value) {
    const report = reportRecord(value);
    const source = reportSource(report);
    return !!report && (source ? canEditBoard(source) : isAdmin() || (report.ownerId ?? 'owner') === actor().id);
  }
  function reportBoards(report) { return all(project().boards).filter(board => board.items.some(item => item.kind === 'report' && item.id === report.id)); }
  function getPath(board) {
    const path = [];
    while (board) { path.unshift(board); board = project().boards[board.parentId]; }
    return path;
  }
  function favorite(board) { return board.favorites?.[actor().id] ?? (actor().id === 'owner' && board.favorite); }
  function toggleFavorite(board) {
    const value = !favorite(board);
    changeBoards(value ? 'Favorite '+board.title : 'Unfavorite '+board.title, [board], () => { (board.favorites ??= {})[actor().id] = value; });
  }
  function currentBoard() {
    const route = app.route();
    return route.view === 'board' ? project().boards[route.id] : route.view === 'report' ? project().boards[route.params?.boardId] ?? reportSource(route.id) : route.view === 'home' ? homeBoard() : undefined;
  }
  function homeBoard() {
    const board = project().boards[project().settings.homeBoard];
    return board && discoverable(board) ? board : undefined;
  }
  function boardURL(board, scope = app.state.viewId) {
    const url = new URL(location.href);
    url.hash = new URLSearchParams({ view: 'board', project: project().id, scope, id: board.id }).toString();
    return url.href;
  }
  function switchContext(projectId, scope) {
    const reset = projectId !== project().id;
    if (reset) {
      retainedViews.set(project().id, app.state.viewId);
      scope = retainedViews.get(projectId) ?? app.state.projects[projectId].settings.defaultView ?? 'all';
    }
    if (!reset && app.state.viewId === scope) return;
    app.switchContext(projectId, scope, { reset });
    app.notify(project().title+' · '+activeView().label+' — '+activeView().rule);
  }
  function findRecord(kind, id) {
    return { board: project().boards, report: project().reports, 'metric-tree': project().trees, playlist: project().playlists, heatmap: project().heatmaps, experiments: project().experiments, flags: project().flags }[kind]?.[id];
  }
  function actorRecents() { return (project().settings.recents ??= {})[actor().id] ??= []; }
  function recordVisit(route) {
    const kind = route.view === 'replay' && project().playlists[route.id] ? 'playlist' : route.view;
    const id = route.view === 'home' ? homeBoard()?.id : route.id;
    const entry = id && findRecord(route.view === 'home' ? 'board' : kind, id);
    if (!entry) return;
    const type = route.view === 'home' ? 'board' : kind;
    const visit = route.visit ?? route;
    if (workSessions.get(project().id) === visit) return;
    workSessions.set(project().id, visit);
    const recent = actorRecents();
    const index = recent.findIndex(item => item.kind === type && item.id === id);
    if (index >= 0) recent.splice(index, 1);
    recent.unshift({ kind: type, id });
    if (recent.length > 18) recent.pop();
    const views = (project().settings.views ??= {});
    const key = type+':'+id;
    views[key] = (views[key] ?? 0) + 1;
    app.save();
  }
  const undoStacks = new Map();
  function journal() {
    const key = project().id+':'+actor().id;
    if (!undoStacks.has(key)) undoStacks.set(key, { undo: [], redo: [] });
    return undoStacks.get(key);
  }
  function changeBoards(label, boards, apply, { reports = [], key, finish } = {}) {
    const p = project();
    const fields = [['boards', boards], ['reports', reports]].flatMap(([collection, records]) => records.map(record => {
      const id = typeof record === 'string' ? record : record.id;
      return { collection, id, before: structuredClone(p[collection][id]) };
    }));
    apply();
    for (const change of fields) change.after = structuredClone(p[change.collection][change.id]);
    if (fields.some(change=>JSON.stringify(change.before)!==JSON.stringify(change.after))) {
      const history = journal();
      history.undo.push({ label, fields });
      history.redo.length = 0;
      app.save();
    }
    if (finish) finish();
    else app.refresh(key);
  }
  function eligibleEdit(type) {
    const entry=journal()[type].at(-1), board=currentBoard();
    return entry && (!board || entry.fields.some(change=>change.collection==='boards' && change.id===board.id)) ? entry : undefined;
  }
  function replayEdit(type) {
    const history = journal(), operation = eligibleEdit(type);
    if (!operation) return;
    const reverse = type === 'undo';
    const [before, after] = reverse ? ['after','before'] : ['before','after'];
    const p = project();
    if (operation.fields.some(change => JSON.stringify(p[change.collection][change.id]) !== JSON.stringify(change[before]))) {
      app.notify('A newer change affects this content. '+(reverse ? 'Undo' : 'Redo')+' is unavailable.');
      return;
    }
    for (const change of operation.fields) {
      if (change[after] === undefined) delete p[change.collection][change.id];
      else p[change.collection][change.id] = structuredClone(change[after]);
    }
    history[type].pop();
    history[reverse ? 'redo' : 'undo'].push(operation);
    app.save();
    if (currentBoard() === undefined && app.route().view === 'board') app.go('home');
    else app.refresh();
    app.notify((reverse ? 'Undid ' : 'Redid ')+operation.label);
  }

  let openMenu;
  function closeMenu(restore = true) { openMenu?.(restore); }
  function menu(trigger, title, sections) {
    closeMenu(false);
    const box = document.createElement('div');
    box.className = 'cl-popover';
    box.setAttribute('role', 'menu');
    box.setAttribute('aria-label', title);
    box.innerHTML = sections.map(([caption, entries]) => (caption ? '<div class="cl-menu-caption">'+t(caption)+'</div>' : '') + entries.map(entry =>
      '<button type="button" role="'+(entry.selected===undefined?'menuitem':'menuitemradio')+'" tabindex="-1"'+(entry.selected===undefined?'':' aria-checked="'+entry.selected+'"')+(entry.disabled ? ' aria-disabled="true"' : '')+'>'+ (entry.icon ? icon(entry.icon) : '') +'<span>'+t(entry.label)+(entry.meta ? '<small>'+t(entry.meta)+'</small>' : '')+'</span>'+(entry.selected ? icon('check') : '')+'</button>').join('')).join('');
    // Menus in a native dialog must stay inside its top layer.
    (trigger.closest('dialog') ?? document.body).append(box);
    const area = trigger.getBoundingClientRect(), panel = box.getBoundingClientRect();
    const overlap = area.bottom + panel.height + 6 > innerHeight;
    box.style.left = Math.max(6, Math.min(area.left, innerWidth-panel.width-6))+'px';
    box.style.top = Math.max(6, overlap ? Math.min(area.top-panel.height-4, innerHeight-panel.height-6) : area.bottom+4)+'px';
    trigger.setAttribute('aria-expanded', 'true');
    const entries = sections.flatMap(([, list]) => list), buttons = [...box.querySelectorAll('button')];
    const onOutside = event => { if (!box.contains(event.target) && !trigger.contains(event.target)) closeMenu(false); };
    const onResize = () => closeMenu();
    openMenu = restore => {
      box.remove(); trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('resize', onResize);
      openMenu = null;
      if (restore) trigger.focus();
    };
    document.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('resize', onResize);
    box.onkeydown = event => {
      const at = buttons.indexOf(document.activeElement);
      let next;
      if (event.key === 'Escape') { event.preventDefault(); closeMenu(); return; }
      if (event.key === 'Tab') { closeMenu(); return; }
      if (event.key === 'ArrowDown') next = (at+1)%buttons.length;
      if (event.key === 'ArrowUp') next = (at-1+buttons.length)%buttons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = buttons.length-1;
      if (next !== undefined) { event.preventDefault(); buttons[next]?.focus(); }
    };
    buttons.forEach((button, index) => button.onclick = () => {
      const entry = entries[index];
      if (entry.disabled) return;
      closeMenu();
      entry.run(trigger);
    });
    buttons[0]?.focus();
  }
  function launch(view, id, params) { closeMenu(); app.go(view, id, params); }
  function createEntries() {
    return [['Reports', Object.entries(types).map(([type,label]) => ({ label, icon:type, run:() => app.newReport(type) }))],
      ['Analysis', [
        { label:'Board', icon:'board', run:() => createBoard() },
        { label:'Metric Tree', icon:'metric-tree', run:() => launch('metric-tree', null, { create:true }) },
        { label:'Heatmap', icon:'heatmap', run:() => launch('heatmap') },
      ]], ['Experimentation', [
        { label:'Experiment', icon:'experiments', run:() => launch('experiments', null, { create:true }) },
        { label:'Feature Flag', icon:'flags', run:() => launch('flags', null, { create:true }) },
      ]]];
  }
  function scopeMenu(trigger, tab) {
    const p = project();
    if (tab === 'project') return menu(trigger,'Switch project',[[null,[{label:'Back',run:b=>scopeMenu(b)},...all(app.state.projects).map(item=>({label:item.title, selected:item===p,run:()=>switchContext(item.id)})),{label:'Project library',run:()=>launch('projects')}]]]);
    if (tab === 'view') return menu(trigger,'Data Views',[[null,[{label:'Back',run:b=>scopeMenu(b)},...dataViews.map(view=>({label:view.label,meta:view.rule,selected:view.id===app.state.viewId,run:()=>switchContext(p.id,view.id)})),{label:'Data View Library',run:()=>launch('settings','data-views')}]]]);
    menu(trigger,'Project and data view',[[null,[{label:'Switch project',icon:'board',meta:p.title,run:b=>scopeMenu(b,'project')},{label:'Data Views',icon:'data',meta:activeView().label,run:b=>scopeMenu(b,'view')}]]]);
  }
  let railCollapsed = false;
  let sidebarScroll = 0;
  const openTree = new Set();
  const closedGroups = new Set();
  function sidebar(root) {
    closeMenu(false);
    const route = app.route();
    const selected = currentBoard();
    recordVisit(route);
    const handlers = {};
    const boardList = all(project().boards).filter(discoverable);
    const group = name => !closedGroups.has(project().id+':'+name);
    const section = (name, contents) => {
      const id = 'cl-group-'+name.replace(' ', '-').toLowerCase();
      handlers[id] = () => {
        const key = project().id+':'+name;
        if (group(name)) closedGroups.add(key); else closedGroups.delete(key);
        sidebar(root); focus(id);
      };
      return '<section class="cl-nav-group">'+action(id,name,group(name) ? 'down' : 'expand',{active:' aria-expanded="'+group(name)+'"',kind:'cl-nav-caption'})+(group(name) ? contents || '<small class="cl-none">No boards</small>' : '')+'</section>';
    };
    function tree(board, part, depth = 0) {
      const node = part+':'+board.id;
      const select = 'nav-board:'+node, overflow = 'nav-more:'+node, toggle = 'nav-tree:'+node;
      const children = boardList.filter(item => item.parentId === board.id);
      const expanded = openTree.has(node) || (!closedGroups.has(node) && selected && getPath(selected).slice(0,-1).includes(board));
      handlers[select] = () => launch('board',board.id);
      handlers[overflow] = button => boardMenu(button,board);
      handlers[toggle] = () => {
        if (expanded) { openTree.delete(node); closedGroups.add(node); }
        else { closedGroups.delete(node); openTree.add(node); }
        sidebar(root); focus(toggle);
      };
      return '<div class="cl-tree" style="--depth:'+depth+'"><div class="cl-tree-row">'+
        (children.length ? iconButton(toggle,'Toggle '+board.title,expanded ? 'down':'expand',' aria-expanded="'+Boolean(expanded)+'"') : '<span class="cl-tree-space"></span>')+
        action(select,board.title,'board',{active:selected?.id===board.id ? ' aria-current="page"' : '',kind:'cl-nav-link'})+
        iconButton(overflow,'More options for '+board.title,'more',' aria-haspopup="menu"')+'</div>'+
        (expanded ? children.map(child => tree(child,part,depth+1)).join('') : '')+'</div>';
    }
    const nav = (view, label, glyph = view, id) => {
      const key = 'nav:'+view;
      handlers[key] = () => launch(view,id);
      return action(key,label,glyph,{kind:'cl-nav-link',active:' aria-label="'+t(label)+'"'+(route.view===view ? ' aria-current="page"' : '')});
    };
    handlers.scope = scopeMenu;
    handlers.create = b => menu(b,'Create New',createEntries());
    handlers.search = () => openSearch();
    handlers.help = () => app.dialog('Keyboard shortcuts','<dl class="cl-shortcuts"><dt>Search</dt><dd>'+keyboard+'</dd><dt>Collapse navigation</dt><dd><kbd>&#96;</kbd></dd><dt>Dismiss menu or dialog</dt><dd>Esc</dd><dt>Move through results</dt><dd>↑ / ↓</dd></dl>',()=>{},'Done');
    handlers.rail = () => { railCollapsed = !railCollapsed; sidebar(root); focus('rail'); };
    handlers['close-drawer'] = () => {
      const toggle=document.getElementById('nav-toggle');
      if (root.hasAttribute('data-open')) toggle.click();
      toggle.focus();
    };
    handlers['rail-data'] = button => menu(button,'Data',[[null,pages.filter(([view])=>['events','users','cohorts','lexicon','destinations'].includes(view)).map(([view,label])=>({label,icon:view,run:()=>launch(view)}))]]);
    if (root.querySelector('.cl-nav-scroll')) sidebarScroll = root.querySelector('.cl-nav-scroll').scrollTop;
    root.classList.toggle('cl-rail-collapsed', railCollapsed);
    root.innerHTML = '<div class="cl-nav-head"><button type="button" class="cl-context" data-action="scope" data-focus="scope" aria-haspopup="menu" aria-label="Project and data view: '+t(project().title)+' / '+t(activeView().label)+'"><span class="cl-project-mark" aria-hidden="true">'+t(project().title.slice(0,1))+'</span><span class="cl-context-name"><strong>'+t(project().title)+'</strong><small>'+t(activeView().label)+'</small></span>'+icon('down')+'</button>'+
      (canCreate() ? action('create','Create New','plus',{kind:'primary cl-create',active:' aria-haspopup="menu" aria-label="Create New"'}) : '')+
      action('search','Search','search',{kind:'cl-nav-link',active:' aria-haspopup="dialog" aria-label="Search"',description:'<kbd>'+keyboard+'</kbd>'})+'</div><div class="cl-nav-scroll"><nav aria-label="Workspaces">'+nav('home','Home')+nav('agent','Mixpanel Agent')+
      iconButton('rail-data','Data','data',' aria-haspopup="menu"')+
      section('Data',nav('events','Events')+nav('users','Users')+nav('lexicon','Lexicon')+nav('cohorts','Cohorts')+nav('destinations','Destinations'))+
      nav('replay','Session Replay')+nav('experiments','Experiments')+nav('flags','Feature Flags')+nav('agent-intelligence','Agent Intelligence')+'</nav><div class="cl-library-tree">'+
      section('Pinned',boardList.filter(board=>board.pinned).map(board=>tree(board,'pinned')).join(''))+
      section('Favorites',boardList.filter(favorite).map(board=>tree(board,'favorite')).join('')+all(project().trees).filter(item=>item.favorite).map(item=>{
        const key = 'favorite:'+item.id;
        handlers[key] = () => launch('metric-tree',item.id);
        return action(key,item.title,'metric-tree',{kind:'cl-nav-link'});
      }).join(''))+section('Your Content',boardList.filter(board=>!boardList.some(parent=>parent.id===board.parentId)).map(board=>tree(board,'own')).join(''))+
      '</div></div><footer class="cl-nav-foot">'+iconButton('nav:settings','Settings','settings')+iconButton('help','Help and shortcuts','help')+iconButton('rail',railCollapsed?'Expand navigation':'Collapse navigation','rail',' aria-pressed="'+railCollapsed+'"')+
      '<button type="button" class="icon-button cl-icon-button cl-drawer-close" data-action="close-drawer" aria-label="Close project navigation">'+icon('close')+'</button></footer><div class="cl-drawer-scrim" data-action="close-drawer" aria-hidden="true"></div>';
    if (previewActors.has(project().id)) {
      const banner = document.createElement('div');
      banner.className = 'cl-actor-banner';
      banner.innerHTML = '<span>Preview as '+t(actor().name)+'</span>'+action('exit-preview','Exit preview');
      root.prepend(banner);
      handlers['exit-preview'] = () => setPersona();
    }
    handlers['nav:settings'] = () => launch('settings','overview');
    const scroller = root.querySelector('.cl-nav-scroll');
    scroller.scrollTop = sidebarScroll;
    bind(root,handlers);
  }
  document.addEventListener('keydown', event => {
    const drawer=document.querySelector('#project-navigation[data-open]');
    if (event.key==='Tab' && drawer && !openMenu && !document.querySelector('dialog[open]')) {
      const buttons=[...drawer.querySelectorAll('button:not(:disabled)')].filter(button=>button.getClientRects().length);
      const first=buttons[0], last=buttons.at(-1), current=document.activeElement;
      if (!drawer.contains(current) || (event.shiftKey ? current===first : current===last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
      return;
    }
    if (event.key === String.fromCharCode(96) && !event.metaKey && !event.ctrlKey && !event.altKey && !event.isComposing && !document.querySelector('dialog[open]') && !event.target.closest('input,textarea,select,[contenteditable]')) {
      const rail = document.querySelector('#project-navigation [data-action="rail"]');
      if (rail && rail.getClientRects().length) { event.preventDefault(); rail.click(); }
    }
  });

  const kindNames = { board:'Board', 'metric-tree':'Metric Tree', playlist:'Replay playlist', heatmap:'Heatmap', experiments:'Experiment', flags:'Feature Flag' };
  function content(kind, record) {
    const source = kind === 'report' ? reportSource(record) : kind === 'board' ? project().boards[record.parentId] : null;
    const placement = kind==='report' && source && !discoverable(source) ? reportBoards(record).find(discoverable) : source;
    const label = kind === 'report' ? types[record.type] : kindNames[kind];
    const iconName = kind === 'report' ? record.type : kind === 'playlist' ? 'replay' : kind;
    const path = source ? getPath(source).map(board => board.title).join(' / ') : project().title;
    const who = person(record.ownerId ?? (kind==='report' && source ? owner(source) : 'owner'))?.name;
    const views = project().settings.views?.[kind+':'+record.id] ?? 0;
    let meta = label+' · '+path+' · '+who+' · '+views+' '+(views===1 ? 'view' : 'views');
    if (kind === 'report') {
      const links = reportBoards(record).filter(board=>board!==source && discoverable(board));
      if (links.length) meta += ' · Also linked in '+links.map(board=>board.title).join(', ');
    }
    const title = record.title ?? record.config?.title ?? record.name ?? record.urlPattern ?? record.id;
    return { key:kind+':'+record.id, group:'Saved content', label:title, meta, type:label, icon:iconName,
      run:() => kind === 'report' ? launch('report',record.id,placement ? {boardId:placement.id,boardFilter:placement.filter} : undefined) : launch(kind==='playlist' ? 'replay' : kind,record.id) };
  }
  function contentItems() {
    const p = project();
    return [
      ...all(p.boards).filter(discoverable).map(item=>content('board',item)),
      ...all(p.reports).filter(report=>{
        const boards = reportBoards(report);
        return boards.length ? boards.some(discoverable) : canEditReport(report);
      }).map(item=>content('report',item)),
      ...[['metric-tree',p.trees],['playlist',p.playlists],['heatmap',p.heatmaps],['experiments',p.experiments],['flags',p.flags]].flatMap(([kind, records])=>all(records).map(item=>content(kind,item))),
    ];
  }
  function recentItems() {
    const items = new Map(contentItems().map(item=>[item.key,item]));
    return actorRecents().map(({kind,id})=>items.get(kind+':'+id)).filter(Boolean);
  }
  function resultButton(item, opt) {
    const disabled = item.disabled ? ' aria-disabled="true"' : '';
    return '<button type="button" class="cl-result" data-focus="'+t(opt+item.key)+'" data-result="'+t(item.key)+'"'+disabled+'>'+
      icon(item.icon)+'<span><strong>'+t(item.label)+'</strong><small>'+t(item.meta)+'</small></span>'+icon('expand')+'</button>';
  }
  function resultBinding(root, items, callback = item => item.run()) {
    const map = new Map(items.map(item=>[item.key,item]));
    root.onclick = event => {
      const button = event.target.closest('[data-result]');
      const item = button && map.get(button.dataset.result);
      if (item && !item.disabled) callback(item);
    };
  }
  function searchRank(item, query) {
    const label = item.label.toLowerCase(), detail = item.meta?.toLowerCase() ?? '';
    return label === query ? 0 : label.startsWith(query) ? 1 : label.includes(query) ? 2 : detail.includes(query) ? 3 : 4;
  }
  function matches(items, query) {
    const needle = query.trim().toLowerCase();
    return needle ? items.map(item=>[item,searchRank(item,needle)]).filter(([,rank])=>rank<4).sort((a,b)=>a[1]-b[1]).map(([item])=>item) : items;
  }
  function paletteItems() {
    const result = pages.map(([id,label])=>({key:'page:'+id,group:'Pages',label,icon:id,run:()=>launch(id)}));
    for (const [id,label,section] of settingsTabs) result.push({key:'settings:'+id,group:'Settings',label,meta:section+' settings',icon:'settings',run:()=>launch('settings',id)});
    for (const p of all(app.state.projects)) result.push({key:'project:'+p.id,group:'Projects',label:p.title,meta:p===project() ? 'Current project' : 'Switch project',icon:'board',run:()=>switchContext(p.id)});
    for (const view of dataViews) result.push({key:'scope:'+view.id,group:'Data views',label:view.label,meta:view.rule,icon:'data',run:()=>switchContext(project().id,view.id)});
    for (const [kind, entries] of Object.entries({ events:project().lexicon.events, properties:project().lexicon.properties })) {
      for (const entry of all(entries)) result.push({key:'lexicon:'+kind+':'+entry.name,group:'Lexicon',label:entry.label,meta:kind==='events'?'Event':'Property',icon:'lexicon',run:()=>launch('lexicon',entry.name,{ section:kind })});
    }
    if (canCreate()) for (const [, entries] of createEntries()) for (const item of entries) result.push({ ...item,key:'create:'+item.icon,group:'Actions',label:'Create '+item.label });
    for (const type of ['undo','redo']) {
      const op = eligibleEdit(type), label = type==='undo' ? 'Undo' : 'Redo';
      result.push({key:type,group:'Actions',label:op ? label+' '+op.label : label,meta:op ? 'Board edit' : 'No eligible board edit',icon:'clock',disabled:!op,run:()=>replayEdit(type)});
    }
    const route = app.route(), report = route.view==='report' && project().reports[route.id];
    const source = report && reportSource(report);
    result.push({key:'export',group:'Actions',label:'Export report',meta:route.view==='report' ? 'CSV · displayed scope' : 'Open a report to export it',icon:'insights',disabled:route.view!=='report',run:()=>app.exportReport()});
    result.push({key:'share',group:'Actions',label:'Share report',meta:source ? 'Access through '+source.title : 'Open a saved report with a source board',icon:'link',disabled:!source,run:()=>shareBoard(source)});
    result.push({key:'agent',group:'Actions',label:'Open Mixpanel Agent',meta:'Context for this workspace',icon:'agent',run:()=>launch('agent',null,{title:report?.title ?? currentBoard()?.title})});
    return [...result,...contentItems()];
  }
  function openSearch() {
    closeMenu();
    if (document.querySelector('dialog[open]')) return;
    const opener = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'cl-palette';
    dialog.setAttribute('aria-label','Command Palette');
    dialog.innerHTML = '<header>'+icon('search')+'<input type="search" aria-label="Search pages, projects, content and actions" placeholder="Search or run a command…" autocomplete="off" autofocus><button type="button" class="icon-button" aria-label="Close search">Esc</button></header><div class="cl-palette-tabs" role="group" aria-label="Search categories"><button type="button" data-category="navigation">Navigation</button><button type="button" data-category="actions">Actions</button><button type="button" data-category="results">Search results</button></div><div class="cl-palette-results"></div><footer><span><kbd>↑ ↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>Esc</kbd> Close</span></footer>';
    document.body.append(dialog);
    const input = dialog.querySelector('input'), results = dialog.querySelector('.cl-palette-results');
    const catalog = paletteItems();
    let active = -1, rows = [], category = 'navigation';
    const browse = { key:'browse',label:'Browse all content',group:'Discover',meta:'Filter by content type',icon:'board',run:()=>launch('search',null,{query:input.value}) };
    function highlight(index) {
      active = index;
      for (const [i,row] of rows.entries()) row.toggleAttribute('data-active',i===index);
      if (index>=0) {
        input.setAttribute('aria-activedescendant',rows[index].id);
        rows[index].scrollIntoView({block:'nearest'});
      } else input.removeAttribute('aria-activedescendant');
    }
    function activate(item) {
      dialog.close(); dialog.remove();
      if (opener?.isConnected && !opener.closest('[inert]')) opener.focus();
      if (item===browse && input.value.trim()) {
        launch('search',null,{query:input.value.trim()});
      } else item.run();
    }
    function render() {
      const query = input.value.trim();
      const eligible = category==='actions' ? catalog.filter(item=>item.group==='Actions') : category==='navigation' ? catalog.filter(item=>item.group!=='Actions' && item.group!=='Saved content') : catalog;
      const found = query ? matches(eligible,query) : category==='navigation' ? eligible : category==='actions' ? eligible : contentItems();
      const showBrowse = category!=='actions';
      const browseMatch = query && searchRank(browse,query)<4;
      const recent = !query && category==='navigation' ? recentItems().map(item=>({...item,group:'Recently viewed'})) : [];
      const items = showBrowse ? [...recent,...(!query || browseMatch ? [browse,...found] : [...found,browse])] : found;
      for (const button of dialog.querySelectorAll('[data-category]')) button.setAttribute('aria-pressed',String(button.dataset.category===category));
      const groups = new Map();
      for (const item of items) {
        if (!groups.has(item.group)) groups.set(item.group,[]);
        groups.get(item.group).push(item);
      }
      results.innerHTML = (query && !found.length && !browseMatch ? '<div class="cl-empty-search">No results for “'+t(query)+'”. <button type="button" class="cl-clear">Clear search</button></div>' : '')+
        [...groups].map(([group,entries])=>'<section><h2>'+t(group)+'</h2>'+entries.map(item=>resultButton(item,'palette:')).join('')+'</section>').join('');
      results.querySelector('.cl-clear')?.addEventListener('click',()=>{ input.value=''; category='navigation'; render(); input.focus(); });
      resultBinding(results,items,activate);
      rows = [...results.querySelectorAll('[data-result]:not([aria-disabled])')];
      rows.forEach((row,i)=>{ row.id='cl-command-'+i; });
      highlight(query && !found.length && !browseMatch ? -1 : rows.length ? 0 : -1);
    }
    input.oninput = () => { category=input.value.trim()?'results':'navigation'; render(); };
    for (const button of dialog.querySelectorAll('[data-category]')) button.onclick = () => { category=button.dataset.category; render(); input.focus(); };
    dialog.querySelector('header button').onclick = () => dialog.close();
    dialog.onclick = event => { if (event.target===dialog) dialog.close(); };
    dialog.onclose = () => { if (dialog.isConnected) { dialog.remove(); if (opener?.isConnected) opener.focus(); } };
    dialog.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key==='Escape') { event.preventDefault(); dialog.close(); return; }
      if (event.target!==input) return;
      if (event.key==='ArrowDown' || event.key==='ArrowUp') {
        event.preventDefault();
        if (rows.length) highlight(active<0 ? (event.key==='ArrowDown' ? 0 : rows.length-1) : (active+(event.key==='ArrowDown' ? 1 : -1)+rows.length)%rows.length);
      } else if (event.key==='Enter') {
        event.preventDefault();
        rows[active]?.click();
      }
    };
    render(); dialog.showModal(); input.focus();
  }
  function discover(root, route) {
    const params = route.params ??= {};
    const catalog = contentItems();
    root.innerHTML = '<header class="work-header"><h1>Browse all content</h1>'+action('search','Command Palette','search')+'</header><div class="cl-index"><div class="tool-row cl-discover-controls"><label>Search content <input type="search" id="cl-browse" data-focus="browse:query" value="'+t(params.query)+'"></label><label>Type <select id="cl-browse-type" data-focus="browse:type">'+option('','All types',params.type??'')+Object.values({...types,...kindNames}).map(type=>option(type,type,params.type)).join('')+'</select></label></div><div class="cl-index-rows"></div></div>';
    const search = root.querySelector('input'), type = root.querySelector('select'), rows = root.querySelector('.cl-index-rows');
    function update() {
      params.query = search.value; params.type = type.value;
      const items = matches(type.value ? catalog.filter(item=>item.type===type.value) : catalog,search.value);
      rows.innerHTML = items.length ? items.map(item=>resultButton(item,'browse:')).join('') : '<p class="empty-state">No content matches these filters.</p>';
      resultBinding(rows,items);
    }
    search.oninput = type.onchange = update;
    update();
    return bind(root,{search:openSearch});
  }
  function home(root, route) {
    if (homeBoard()) return boardView(root, {...route,id:homeBoard().id});
    const recent = recentItems().slice(0,8);
    const boards = all(project().boards).filter(board=>board.pinned && discoverable(board));
    const pinned = boards.map(board=>content('board',board));
    const handlers = {browse:()=>launch('search')};
    const featured = boards.find(board=>board.items.some(item=>item.kind==='report' && project().reports[item.id]));
    function boardRow(board, i) {
      const link = resultButton(pinned[i],'home:pinned:');
      if (board!==featured) return link;
      const reports = board.items.filter(item=>item.kind==='report' && project().reports[item.id]).slice(0,2);
      const plots = reports.map(({id})=>{
        const report = project().reports[id], key = 'pinned-report:'+id;
        handlers[key] = ()=>launch('report',id,{boardId:board.id,boardFilter:board.filter});
        return `<article><button type="button" data-action="${t(key)}" data-focus="${t(key)}">${icon(report.type)}${t(report.title)}</button>
          ${app.reportPreview(report,board.filter,{legend:true})}</article>`;
      }).join('');
      return link+`<div class="cl-home-plots">${plots}</div>`;
    }
    root.innerHTML = `<header class="work-header"><h1>Home</h1>${action('browse','Browse all content','search')}</header>
      <div class="cl-index cl-home">
        <section><h2>Pinned boards</h2><div id="cl-pinned">${boards.length ? boards.map(boardRow).join('') : '<p class="empty-state">No boards have been pinned in this project.</p>'}</div></section>
        ${recent.length ? `<section><h2>Recently viewed</h2><div id="cl-recent">${recent.map(item=>resultButton(item,'home:recent:')).join('')}</div></section>` : ''}
        <form class="cl-home-agent"><label for="cl-home-question"><strong>Ask Mixpanel Agent</strong></label><div><input id="cl-home-question" type="search" placeholder="Ask a question about your project…" required><button type="submit">Open Agent</button></div></form>
      </div>`;
    if (recent.length) resultBinding(root.querySelector('#cl-recent'),recent);
    resultBinding(root.querySelector('#cl-pinned'),pinned);
    root.querySelector('.cl-home-agent').onsubmit=event=>{
      event.preventDefault();
      const question=event.currentTarget.querySelector('input').value.trim();
      if (question) launch('agent',null,{question});
    };
    return bind(root,handlers);
  }

  function itemTitle(item) { return item.title ?? findRecord(item.kind,item.id)?.title ?? (item.kind==='media' ? 'Image' : 'Unavailable content'); }
  function width(item) { return item.span <= 2 ? item.span*4 : item.span; }
  function rowsFor(board) {
    const rows = [];
    let row, used = 0;
    for (const item of board.items) {
      if (!row || board.rowStarts?.includes(item.id) || used+width(item)>12) {
        rows.push(row=[]); used=0;
      }
      row.push(item); used+=width(item);
    }
    return rows;
  }
  function setRows(board, rows, heights = rowsFor(board).map(row=>board.heights?.[row[0].id])) {
    board.heights=Object.fromEntries(rows.flatMap((row,i)=>row.length && heights[i]!==undefined ? [[row[0].id,heights[i]]] : []));
    board.items = rows.flat();
    board.rowStarts = rows.filter(row=>row.length).slice(1).map(row=>row[0].id);
  }
  function addItem(board,item,index=board.items.length) { board.items.splice(index,0,item); }
  function removeById(board,id) {
    const rows = rowsFor(board).map(row=>row.filter(item=>item.id!==id));
    setRows(board,rows);
  }
  function createBoard(parent, index) {
    if (!canCreate() || (parent && (!canEditBoard(parent) || getPath(parent).length>=3))) return;
    const id = app.id('board');
    const board = { id,title:'Untitled',description:'',items:[],filter:null,access:{project:project().settings.defaultAccess ?? 'Off'},parentId:parent?.id ?? null,pinned:false,favorite:false,ownerId:actor().id };
    changeBoards('Create board',parent ? [parent,id] : [id],()=>{
      project().boards[id]=board;
      if (parent) addItem(parent,{kind:'board',id,span:4},index);
    },{finish:()=>launch('board',id,{rename:true})});
  }
  function editTitle(board, heading) {
    if (!canEditBoard(board)) return;
    if (!heading) {
      const drawer=document.querySelector('#project-navigation[data-open]');
      if (drawer) document.getElementById('nav-toggle').click();
      if (currentBoard()?.id===board.id && app.route().view!=='report') app.refresh('board:'+board.id+':title');
      else launch('board',board.id,{rename:true});
      heading=document.querySelector('.cl-board h1');
    }
    if (!heading || heading.querySelector('input')) return;
    const before = heading.innerHTML;
    heading.innerHTML = '<form class="cl-board-title-form"><input aria-label="Board name" aria-describedby="cl-title-error" value="'+t(board.title)+'" maxlength="120"><button type="submit" class="primary">Save</button><button type="button">Cancel</button><small id="cl-title-error" role="alert"></small></form>';
    const form=heading.querySelector('form'), input=form.querySelector('input');
    function cancel() { heading.innerHTML=before; focus('board:'+board.id+':title'); }
    let composing=false;
    input.oncompositionstart=()=>{composing=true;}; input.oncompositionend=()=>{composing=false;};
    form.onsubmit=event=>{
      event.preventDefault();
      if (composing || !canEditBoard(board)) return;
      const value=input.value.trim();
      if (!value) { form.querySelector('small').textContent='Enter a board name.'; input.setAttribute('aria-invalid','true'); input.focus(); return; }
      if (value===board.title) { cancel(); return; }
      changeBoards('Rename '+board.title,[board],()=>{board.title=value;},{key:'board:'+board.id+':title'});
    };
    form.querySelector('button[type=button]').onclick=cancel;
    input.onkeydown=event=>{ if (event.key==='Escape'&&!event.isComposing) {event.preventDefault();event.stopPropagation();cancel();} };
    input.focus(); input.select();
  }
  function editDescription(board) {
    app.dialog('Edit description','<label>Board description<textarea name="description" rows="4" maxlength="1600">'+t(board.description)+'</textarea></label>',data=>{
      if (!canEditBoard(board)) return 'You cannot edit this board.';
      changeBoards('Edit board description',[board],()=>{ board.description=data.get('description').trim(); });
    });
  }
  function parentChoices(board, duplicate) {
    const height = id => 1+Math.max(0,...all(project().boards).filter(child=>child.parentId===id).map(child=>height(child.id)));
    const descendants = duplicate ? 1 : height(board.id);
    return option('','Project root',duplicate ? '' : board.parentId ?? '')+all(project().boards).filter(discoverable).map(parent=>{
      const path=getPath(parent), reason=parent===board ? 'Cannot nest inside itself' : path.includes(board) ? 'Descendant of this board' : !canEditBoard(parent) ? 'Read only' : path.length+descendants>3 ? 'Three-level limit' : '';
      return option(parent.id,path.map(node=>node.title).join(' / ')+(reason ? ' — '+reason : ''),duplicate ? '' : board.parentId,Boolean(reason));
    }).join('');
  }
  function moveBoard(board,duplicate=false) {
    const label=duplicate?'Duplicate':'Move to';
    app.dialog(label+' '+board.title,(duplicate?'<label>Name<input name="title" value="'+t(board.title+' copy')+'" maxlength="120"></label>':'')+
      '<label>Destination<select name="parent">'+parentChoices(board,duplicate)+'</select></label><p class="muted">'+(duplicate?'Copy layout, text and media. Report cards stay linked to their originals. Child boards and existing access are not copied.':'The board retains its own access. Changing its parent moves its card and its place in navigation.')+'</p>',data=>{
      if (!canEditBoard(board)) return 'You cannot change this board.';
      const p=project(), parent=p.boards[data.get('parent')], old=p.boards[board.parentId];
      if (parent && (!canEditBoard(parent) || getPath(parent).includes(board))) return 'Choose a writable destination outside this board.';
      if (duplicate) {
        const title=data.get('title').trim();
        if (!title) return 'Enter a board name.';
        const id=app.id('board'), copy=structuredClone(board);
        Object.assign(copy,{id,title,parentId:parent?.id ?? null,ownerId:actor().id,pinned:false,favorite:false,favorites:{},access:{project:p.settings.defaultAccess ?? 'Off'}});
        setRows(copy,rowsFor(copy).map(row=>row.filter(item=>item.kind!=='board')));
        changeBoards('Duplicate '+board.title,parent?[id,parent]:[id],()=>{
          p.boards[id]=copy;
          if (parent) addItem(parent,{kind:'board',id,span:4});
        },{finish:()=>launch('board',id)});
      } else if (old!==parent) {
        if (old && !canEditBoard(old)) return 'The current parent is read only.';
        changeBoards('Move '+board.title,[board,...[old,parent].filter(Boolean)],()=>{
          if (old) removeById(old,board.id);
          board.parentId=parent?.id ?? null;
          if (parent) addItem(parent,{kind:'board',id:board.id,span:4});
        });
      }
    },duplicate?'Duplicate':'Move board');
  }
  function deleteBoard(board) {
    const p=project(), parent=p.boards[board.parentId], children=all(p.boards).filter(item=>item.parentId===board.id);
    if (children.length) {
      app.dialog('Move child boards before deleting','<p>Move '+t(children.map(child=>child.title).join(', '))+' to another board or the project root first.</p>',()=>{},'Done');
      return;
    }
    const originals=all(p.reports).filter(report=>reportSource(report)===board);
    const ids=new Set(originals.map(report=>report.id)), linked=all(p.boards).filter(item=>item!==board && item.items.some(card=>card.kind==='report'&&ids.has(card.id)));
    app.dialog('Delete '+board.title+'?','<p>This deletes the board, its original reports, and linked copies of those reports.</p>'+
      (originals.length ? '<p><strong>Original reports:</strong> '+t(originals.map(report=>report.title).join(', '))+'</p>' : '')+
      (linked.length ? '<p><strong>Linked placements:</strong> '+t(linked.map(item=>item.title).join(', '))+'</p>' : ''),()=>{
      if (!canEditBoard(board) || (parent && !canEditBoard(parent))) return 'You cannot remove this board from its parent.';
      changeBoards('Delete '+board.title,[...new Set([board,parent,...linked].filter(Boolean))],()=>{
        if (parent) removeById(parent,board.id);
        for (const item of linked) for (const id of ids) removeById(item,id);
        for (const id of ids) delete p.reports[id];
        delete p.boards[board.id];
      },{reports:originals,finish:()=>currentBoard()?.id===board.id || app.route().id===board.id || app.route().view==='home' ? launch(parent?'board':'home',parent?.id) : app.refresh()});
    },'Delete board');
    document.getElementById('dialog-cancel').focus();
  }
  function boardMenu(trigger,board) {
    const edit=canEditBoard(board), pin=isAdmin() || actor().id===owner(board);
    menu(trigger,board.title,[[null,[
      {label:'Rename',disabled:!edit,run:()=>editTitle(board)},
      {label:'Duplicate',disabled:!edit || !canCreate(),run:()=>moveBoard(board,true)},
      {label:'Move to',disabled:!edit,run:()=>moveBoard(board)},
      {label:favorite(board)?'Unfavorite':'Favorite',icon:'heart',run:()=>toggleFavorite(board)},
      {label:board.pinned?'Unpin':'Pin to project',icon:'pin',disabled:!pin,meta:pin?'':'Requires board owner or project admin',run:()=>changeBoards(board.pinned?'Unpin board':'Pin board',[board],()=>{board.pinned=!board.pinned;})},
      {label:'Delete',disabled:!edit,run:()=>deleteBoard(board)},
    ]]]);
  }
  function setPersona(id) {
    if (id) previewActors.set(project().id,id);
    else previewActors.delete(project().id);
    app.refresh(id?'exit-preview':'nav:settings');
    app.notify(id?'Preview as '+actor().name+' · Local project role '+actor().role:'Exited local access preview');
  }
  function copyLink(value) {
    if (navigator.clipboard) navigator.clipboard.writeText(value).then(()=>app.notify('Link copied'),()=>showLink(value));
    else showLink(value);
  }
  function showLink(value) {
    const current=document.getElementById('cl-share-link');
    if (current) { current.focus(); current.select(); return; }
    app.dialog('Board link','<label>Local link<input readonly value="'+t(value)+'"></label>',()=>{},'Done');
    document.querySelector('#dialog-fields input')?.select();
  }
  function shareBoard(board) {
    const editable=canEditBoard(board), people=project().settings.teammates.filter(member=>member.id!==owner(board));
    const names = new Map([...people.map(member=>[member.id,member.name]),['team:product','Product team']]);
    const staged = {...board.access};
    const roles=(value, off='Off')=>[off,'Viewer','Editor'].map(role=>option(role,role,value??off)).join('');
    app.dialog('Share '+board.title,'<div class="cl-sharing"><label>Board link<input id="cl-share-link" readonly value="'+t(boardURL(board))+'"></label><button type="button" id="cl-share-copy">Copy link</button></div><p class="muted">Local link only. Off removes project-wide discovery; project members can still read via a direct link.</p><label>Project access<select name="project"'+(editable?'':' disabled')+'>'+roles(projectGrant(board))+'</select></label><h3>People with access</h3><div id="cl-share-members"></div>'+
      (editable?'<div class="cl-sharing"><label>Add member or team<select id="cl-share-member">'+option('','Choose a member or team','')+[...names].map(([id,name])=>option(id,name)).join('')+'</select></label><button type="button" id="cl-share-add">Add grant</button></div>':'<p class="muted">You can view access but cannot change it.</p>')+
      (isAdmin()?'<div class="cl-sharing"><label>Preview as<select id="cl-share-preview">'+people.map(member=>option(member.id,member.name+' · '+member.role,'viewer')).join('')+'</select></label><button type="button" id="cl-preview-start">Enter preview</button></div><p class="muted">Preview uses saved access. It does not invite anyone.</p>':''),data=>{
      if (!editable) return;
      if (!canEditBoard(board)) return 'You cannot change access for this board.';
      const access={project:data.get('project')};
      for (const [id] of names) {
        const role=data.get('grant:'+id);
        if (role && role!=='Remove') access[id]=role;
      }
      changeBoards('Change sharing for '+board.title,[board],()=>{board.access=access;});
    },editable?'Save access':'Done');
    const fields=document.getElementById('dialog-fields'), grants=fields.querySelector('#cl-share-members');
    function list() {
      grants.innerHTML='<p class="cl-grant-owner">'+t(person(owner(board))?.name)+' <small>Owner</small></p>'+[...names].filter(([id])=>staged[id]).map(([id,name])=>'<label class="cl-grant">'+t(name)+'<select name="grant:'+t(id)+'"'+(editable?'':' disabled')+'>'+roles(staged[id],'Remove')+'</select></label>').join('');
    }
    list();
    fields.querySelector('#cl-share-copy').onclick=()=>copyLink(boardURL(board));
    const add=fields.querySelector('#cl-share-add');
    if (add) add.onclick=()=>{
      const id=fields.querySelector('#cl-share-member').value;
      if (!id) { fields.querySelector('#cl-share-member').focus(); return; }
      for (const [key] of names) {
        const current=grants.querySelector('select[name="grant:'+key+'"]');
        if (current) staged[key]=current.value;
      }
      if (!staged[id] || staged[id]==='Remove') staged[id]='Viewer';
      list();
      grants.querySelector('select[name="grant:'+id+'"]').focus();
    };
    const start=fields.querySelector('#cl-preview-start');
    if (start) start.onclick=()=>{
      const id=fields.querySelector('#cl-share-preview').value;
      document.getElementById('action-dialog').close();
      if (id) setPersona(id);
    };
  }

  const scopePreviews = new Map();
  function previewKey(board,route) { return [route.visit,route.project,route.scope,actor().id,board.id].join(':'); }
  function boardScope(board,route=app.route()) { return scopePreviews.get(previewKey(board,route)) ?? board.filter; }
  function scopeDays(scope) {
    if (scope?.startDay !== undefined) return app.formatDate(scope.startDay)+' – '+app.formatDate(scope.endDay);
    return scope?.days ? 'Last '+scope.days+' days' : 'Report dates';
  }
  function scopeText(scope) { return [scopeDays(scope),...(scope?.filters ?? []).map(filter=>filter.property+' '+(filter.operator ?? 'is')+' '+filter.value)].join(' · '); }
  function setScope(board,route,next,key) {
    const session=previewKey(board,route);
    if (JSON.stringify(next)===JSON.stringify(board.filter ?? {filters:[]})) scopePreviews.delete(session);
    else scopePreviews.set(session,next);
    app.refresh('board:'+board.id+':'+key);
  }
  function boardDate(board,route) {
    const current=boardScope(board,route);
    app.dialog('Custom board dates','<label>Start date<input type="date" name="start" max="'+app.date()+'" value="'+app.date(current?.startDay ?? ((current?.days ?? 30)-1))+'"></label><label>End date<input type="date" name="end" max="'+app.date()+'" value="'+app.date(current?.endDay ?? 0)+'"></label><p class="muted">Preview replaces each report’s date range on this board only.</p>',data=>{
      const start=data.get('start'), end=data.get('end');
      if (!start || !end || start>end || end>app.date()) return 'Enter a start date and an end date in chronological order, no later than '+app.date()+'.';
      const offset=value=>(Date.parse(app.date())-Date.parse(value))/86400000;
      setScope(board,route,{filters:current?.filters ?? [],startDay:offset(start),endDay:offset(end)},'custom-date');
    },'Apply preview');
  }
  function filterDialog(board,route,index,duplicate=false) {
    const scope=boardScope(board,route) ?? {filters:[]}, existing=scope.filters[index];
    app.dialog(existing && !duplicate?'Edit board filter':'Add board filter','<label>Property<select name="property">'+app.properties.map(property=>option(property,property,existing?.property ?? 'UTM Medium')).join('')+'</select></label><label>Operator<select name="operator">'+['is','is not'].map(op=>option(op,op,existing?.operator ?? 'is')).join('')+'</select></label><label>Value<select name="value"></select></label>',data=>{
      const property=data.get('property'), values=app.propertyValues(property);
      const token=data.get('value');
      if (token==='' || token===null) return 'Choose a value observed in this data view.';
      const filter={property,value:values[Number(token)],operator:data.get('operator')};
      const filters=scope.filters.slice();
      if (existing && !duplicate) filters[index]=filter; else filters.push(filter);
      setScope(board,route,{...scope,filters},'filter');
    },'Apply preview');
    const fields=document.getElementById('dialog-fields'), property=fields.querySelector('[name=property]'), value=fields.querySelector('[name=value]');
    function values(first) {
      const choices=app.propertyValues(property.value);
      value.innerHTML=option('',choices.length?'Choose a value':'No values in this data view','')+choices.map((choice,i)=>option(i,String(choice),first && property.value===existing?.property && choice===existing?.value?i:undefined)).join('');
    }
    property.onchange=()=>values(false);
    values(true);
  }
  function textHTML(value) {
    return t(value).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/_([^_\n]+)_/g,'<em>$1</em>').replace(/\n/g,'<br>');
  }
  function textCard(board,index,item) {
    app.dialog(item?'Edit text':'Add text','<label>Title<input name="title" maxlength="120" value="'+t(item?.title)+'"></label><div class="tool-row cl-format"><button type="button" data-format="bold"><b>Bold</b></button><button type="button" data-format="italic"><i>Italic</i></button></div><label>Text<textarea name="body" rows="5" maxlength="4000">'+t(item?.body)+'</textarea></label><section class="cl-text-preview"><h3>Preview</h3><div></div></section>',data=>{
      if (!canEditBoard(board)) return 'You cannot change cards on this board.';
      const body=data.get('body').trim(), title=data.get('title').trim() || 'Text';
      if (!body) return 'Enter text for the card.';
      const id=item?.id ?? app.id('text');
      changeBoards(item?'Edit '+itemTitle(item):'Add text',[board],()=>{
        if (item) Object.assign(item,{title,body});
        else addItem(board,{kind:'text',id,span:4,title,body},index);
      },{key:'card:'+id+':open'});
    },item?'Save text':'Add text');
    const fields=document.getElementById('dialog-fields'), area=fields.querySelector('textarea'), preview=fields.querySelector('.cl-text-preview div');
    function update() { preview.innerHTML=textHTML(area.value); }
    area.oninput=update;
    for (const button of fields.querySelectorAll('[data-format]')) button.onclick=()=>{
      const start=area.selectionStart,end=area.selectionEnd, wrap=button.dataset.format==='bold'?'**':'_';
      const content=area.value.slice(start,end) || 'text';
      if (area.value.length+2*wrap.length+(end===start ? content.length : 0)>area.maxLength) return;
      area.setRangeText(wrap+content+wrap,start,end,'select');
      area.focus(); area.setSelectionRange(start+wrap.length,start+wrap.length+content.length); update();
    };
    update();
  }
  function mediaCard(board,index,item) {
    app.dialog(item?'Edit image':'Add image','<label>Title<input name="title" maxlength="120" value="'+t(item?.title)+'"></label><label>Alternative text<input name="alt" maxlength="240" value="'+t(item?.alt)+'"></label><label>Image file<input type="file" name="image" accept="image/png,image/jpeg,image/webp,image/gif"></label>'+(item?'':'<label><input type="checkbox" name="sample"> Use the local checkout steps illustration</label>')+'<small>Images stay in this browser. Maximum file size: 512 KB.</small><p id="cl-image-error" role="alert" hidden></p>',data=>{
      if (!canEditBoard(board)) return 'You cannot change cards on this board.';
      const file=data.get('image'), sample=data.has('sample'), alt=data.get('alt').trim() || (sample ? 'Three checkout steps: Cart, Payment, Confirmation' : '');
      if (!alt) return 'Enter alternative text for the image.';
      if (!file.size && !sample && !item) return 'Choose a local image or the checkout steps illustration.';
      if (file.size>512*1024 || (file.size && !['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))) return 'Choose a PNG, JPEG, WebP or GIF no larger than 512 KB.';
      const id=item?.id ?? app.id('image'), title=data.get('title').trim() || 'Image';
      function commit(url) {
        changeBoards(item?'Edit image':'Add image',[board],()=>{
          if (item) Object.assign(item,{ title,alt,url });
          else addItem(board,{kind:'media',id,span:4,title,alt,url},index);
        },{key:'card:'+id+':open'});
      }
      if (!file.size) { commit(sample?null:item.url); return; }
      const reader=new FileReader(), dialog=document.getElementById('action-dialog');
      const token=dialog.querySelector('#cl-image-error'), submit=dialog.querySelector('#dialog-submit');
      submit.disabled=true;
      dialog.addEventListener('close',()=>{submit.disabled=false;},{once:true});
      reader.onload=()=>{
        if (!dialog.open || !token.isConnected) return;
        commit(reader.result); dialog.close();
      };
      reader.onerror=()=>{
        if (!token.isConnected) return;
        token.hidden=false; token.textContent='Could not read this image. Select it again to retry.'; submit.disabled=false;
      };
      reader.readAsDataURL(file);
      return false;
    },item?'Save image':'Add image');
  }
  function panel(title, content, onClose) {
    const opener=document.activeElement, dialog=document.createElement('dialog');
    dialog.className='cl-panel-dialog'; dialog.setAttribute('aria-label',title);
    dialog.innerHTML='<header class="dialog-header"><h2>'+t(title)+'</h2><button type="button" class="icon-button" aria-label="Close '+t(title)+'">'+icon('close')+'</button></header>'+content;
    document.body.append(dialog);
    dialog.querySelector('header button').onclick=()=>dialog.close();
    dialog.onclick=event=>{if(event.target===dialog)dialog.close();};
    function restore(){dialog.remove();if(opener?.isConnected && !opener.closest('[inert]'))opener.focus();onClose?.();}
    dialog.onclose=()=>{if(dialog.isConnected)restore();};
    dialog.showModal();
    return {dialog,dismiss(){dialog.close();restore();}};
  }
  function catalog(board,index) {
    if (!canEditBoard(board)) return;
    const tabs=[['new','New Report'],['existing','Existing Report'],['text','Text'],['media','Media'],['playlist','Replay Playlist'],['child','New child board']];
    const layer=panel('Add to '+board.title,'<div class="cl-catalog-layout"><div class="cl-catalog-tabs" role="group" aria-label="Content types">'+tabs.map(([id,label])=>action(id,label,({new:'insights',existing:'link',text:'text',media:'media',playlist:'replay',child:'board'})[id],{active:' aria-pressed="false"'})).join('')+'</div><div class="cl-catalog-selection"></div></div>');
    const {dialog}=layer, body=dialog.querySelector('.cl-catalog-selection');
    const finish=callback=>{layer.dismiss();callback();};
    function openTab(tab, autofocus=false) {
      for (const button of dialog.querySelectorAll('.cl-catalog-tabs button')) button.setAttribute('aria-pressed',String(button.dataset.action===tab));
      if (tab==='new') {
        body.innerHTML='<h3>Create a report</h3>'+Object.entries(types).map(([type,label])=>action(type,label,type)).join('');
        bind(body,Object.fromEntries(Object.keys(types).map(type=>[type,()=>finish(()=>app.newReport(type,{boardId:board.id,index}))])));
      } else if (tab==='existing' || tab==='playlist') {
        const kind=tab==='existing'?'report':'playlist';
        const collection=contentItems().filter(item=>item.key.startsWith(kind+':'));
        body.innerHTML='<label>Search '+(kind==='report'?'saved reports':'replay playlists')+'<input type="search"></label><div class="cl-catalog-results"></div>'+(kind==='playlist'?action('playlists','Open Session Replay','replay'):'');
        bind(body,{playlists:()=>finish(()=>launch('replay'))});
        const input=body.querySelector('input'), results=body.querySelector('.cl-catalog-results');
        if (autofocus) input.focus();
        function update() {
          const items=matches(collection,input.value).map(item=>{
            const id=item.key.slice(kind.length+1), exists=board.items.some(card=>card.kind===kind && card.id===id);
            return {...item,meta:(exists?'Go to card · ':kind==='report'?'Linked report · ':'Link playlist · ')+item.meta,run:()=>finish(()=>{
              if (exists) { focus('card:'+id+':open'); return; }
              if (canEditBoard(board)) changeBoards('Add '+item.label,[board],()=>addItem(board,{kind,id,span:4},index),{key:'card:'+id+':open'});
            })};
          });
          results.innerHTML=items.length?items.map(item=>resultButton(item,'catalog:')).join(''):'<p class="muted">No matching saved '+(kind==='report'?'reports.':'playlists. Save a playlist in Session Replay to add it here.')+'</p>';
          resultBinding(results,items);
        }
        input.oninput=update; update();
      } else {
        const allowed=tab!=='child'||getPath(board).length<3;
        const text=tab==='text'?'Add context or reading notes between reports.':tab==='media'?'Add a local image with alternative text.':'Create a board nested under '+board.title+'. Its sharing is separate.';
        const label=tab==='child'?'Create child board':tab==='text'?'Write text':'Choose image';
        body.innerHTML='<p>'+t(allowed?text:'Boards can be nested up to three levels.')+'</p>'+(allowed?action('continue',label,null,{kind:'primary'}):'');
        bind(body,{continue:()=>finish(()=>tab==='child'?createBoard(board,index):tab==='text'?textCard(board,index):mediaCard(board,index))});
      }
    }
    bind(dialog,Object.fromEntries(tabs.map(([id])=>[id,()=>openTab(id,true)])));
    openTab('new'); dialog.querySelector('.cl-catalog-tabs button').focus();
  }

  function placement(board,item,rowIndex,position,newRow=false) {
    const previous=rowsFor(board), heights=previous.map(row=>board.heights?.[row[0].id]);
    const rows=previous.map(row=>row.filter(card=>card!==item));
    if (newRow || rowIndex===rows.length) {
      rows.splice(rowIndex,0,[]);
      heights.splice(rowIndex,0,undefined);
    }
    const row=rows[rowIndex];
    if (!row || row.reduce((sum,card)=>sum+width(card),0)+width(item)>12) return 'That row is full. Choose another row or start a new row.';
    row.splice(position,0,item);
    const visualRow=rows.filter(value=>value.length).indexOf(row)+1;
    changeBoards('Move '+itemTitle(item),[board],()=>setRows(board,rows,heights),{key:'card:'+item.id+':grip'});
    app.notify(itemTitle(item)+' moved to row '+visualRow+', position '+(position+1));
  }
  function moveCard(board,item) {
    const rows=rowsFor(board);
    app.dialog('Move '+itemTitle(item),'<label>Position<select name="position">'+rows.flatMap((row,i)=>{
      const others=row.filter(card=>card!==item), full=others.reduce((sum,card)=>sum+width(card),0)+width(item)>12;
      return others.map((card,j)=>option(i+':'+j,'Row '+(i+1)+' · Before '+itemTitle(card)+(full?' — row full':''),undefined,full)).concat(option(i+':'+others.length,'Row '+(i+1)+' · Last'+(full?' — row full':''),undefined,full), option(i+':0:1','New row before row '+(i+1)));
    }).join('')+option(rows.length+':0','New row at the end')+'</select></label>',data=>{
      if (!canEditBoard(board)) return 'You cannot move cards on this board.';
      const [row,position,newRow]=data.get('position').split(':').map(Number);
      return placement(board,item,row,position,Boolean(newRow));
    },'Move card');
  }
  function resizeCard(board,left,right,pixels,key) {
    const original=width(left), total=original+width(right);
    const span=Math.max(3,Math.min(total-3,original+pixels));
    if (span===original||!canEditBoard(board)) return;
    changeBoards('Resize '+itemTitle(left),[board],()=>{left.span=span;right.span=total-span;},{key});
    app.notify(itemTitle(left)+' '+span+'/12, '+itemTitle(right)+' '+(total-span)+'/12');
  }
  function rowHeight(board,row,index) {
    const height=board.heights?.[row[0].id] ?? 270;
    app.dialog('Row '+(index+1)+' height','<label>Height<select name="height">'+[220,270,340,420].map(value=>option(value,value+' px',height)).join('')+'</select></label><p class="muted">Changes height for this row only.</p>',data=>{
      if (!canEditBoard(board)) return 'You cannot resize this board.';
      changeBoards('Change row height',[board],()=>{(board.heights ??= {})[row[0].id]=Number(data.get('height'));},{key:'card:'+row[0].id+':menu'});
    },'Apply height');
  }
  function removeCard(board,item) {
    const report=item.kind==='report' && project().reports[item.id];
    const original=report && reportSource(report)===board;
    const linked=original?reportBoards(report).filter(target=>target!==board):[];
    const title=itemTitle(item);
    app.dialog((original?'Delete report ':'Remove card ')+title+'?',original?'<p>This is the original report. Deleting it removes all linked placements.</p>'+(linked.length?'<p>'+t(linked.map(target=>target.title).join(', '))+'</p>':''):'<p>Remove this placement from '+t(board.title)+'. Linked originals are not changed.</p>',()=>{
      if (!canEditBoard(board) || (original && !canEditReport(report))) return 'You cannot remove this content.';
      changeBoards((original?'Delete ':'Remove ')+title,[board,...linked],()=>{
        removeById(board,item.id);
        if (original) { for (const target of linked) removeById(target,item.id); delete project().reports[item.id]; }
      },{reports:original?[report]:[],key:'board:'+board.id+':add'});
    },original?'Delete report':'Remove card');
    document.getElementById('dialog-cancel').focus();
  }
  function cardMenu(trigger, board,item,row,rowIndex) {
    const edit=canEditBoard(board);
    const original=item.kind==='report' && reportSource(item.id)===board;
    const cardIndex=row.indexOf(item), neighbor=row[cardIndex+1] ?? row[cardIndex-1];
    const entries=[{label:'Move',disabled:!edit,run:()=>moveCard(board,item)}, {label:'Row height',disabled:!edit,run:()=>rowHeight(board,row,rowIndex)}];
    if (neighbor) entries.push({label:'Resize',disabled:!edit || matchMedia('(max-width: 760px)').matches,meta:'Adjust width beside '+itemTitle(neighbor),run:()=>{
      const left=cardIndex===row.length-1 ? neighbor : item, right=left===item ? neighbor : item;
      const widthNow=width(left), total=widthNow+width(right), key='resize:'+left.id;
      app.dialog('Resize cards','<label>Width for '+t(itemTitle(left))+' <select name="width">'+Array.from({length:total-5},(_,i)=>option(i+3,(i+3)+'/12 · '+(total-i-3)+'/12',widthNow)).join('')+'</select></label>',data=>resizeCard(board,left,right,Number(data.get('width'))-widthNow,key),'Apply width');
    }});
    if (item.kind==='text' || item.kind==='media') entries.unshift({label:'Edit '+(item.kind==='text'?'text':'image'),disabled:!edit,run:()=>item.kind==='text'?textCard(board,null,item):mediaCard(board,null,item)});
    if (item.kind==='board') entries.push({label:'Move child to another board',disabled:!edit || !canEditBoard(item.id),run:()=>moveBoard(project().boards[item.id])});
    else entries.push({label:original?'Delete original report':'Remove card',disabled:!edit,run:()=>removeCard(board,item)});
    menu(trigger,itemTitle(item),[[null,entries]]);
  }
  function boardView(root,route) {
    const board=project().boards[route.id];
    if (!board || !canViewBoard(board)) {
      root.innerHTML='<header class="work-header"><h1>Board no longer available</h1>'+action('back','Back')+'</header>';
      return bind(root,{back:app.back});
    }
    const scope=boardScope(board,route), id=board.id, key=action=>'board:'+id+':'+action, edit=canEditBoard(board);
    const preview=scopePreviews.has(previewKey(board,route));
    const handlers={};
    const path=getPath(board).slice(0,-1);
    const breadcrumb=path.map(parent=>{
      handlers['ancestor:'+parent.id]=()=>launch('board',parent.id);
      return action('ancestor:'+parent.id,parent.title)+icon('expand');
    }).join('');
    const filters=scope?.filters ?? [];
    const preset=(value,label)=>action('date:'+value,label,null,{key:key('date:'+value),active:' aria-pressed="'+(scope?.startDay===undefined && (scope?.days ?? 0)===value)+'"'});
    const reportRows=rowsFor(board);
    const layout=reportRows.map((row,rowIndex)=>{
      const first=board.items.indexOf(row[0]);
      handlers['insert:'+rowIndex]=()=>catalog(board,first);
      return (edit?'<div class="cl-row-add" data-insert-row="'+rowIndex+'">'+action('insert:'+rowIndex,'Add before row '+(rowIndex+1),'plus',{key:key('insert:'+rowIndex)})+'</div>':'')+
        '<div class="cl-board-row" data-row="'+rowIndex+'" style="--row-height:'+(board.heights?.[row[0].id] ?? (row.some(item=>item.kind==='report')?270:138))+'px">'+ row.map((item,i)=>{
          const report=item.kind==='report' && project().reports[item.id];
          const glyph=report?.type ?? (item.kind==='playlist'?'replay':item.kind);
          const source=report && reportSource(report), linked=source && source!==board;
          const name=itemTitle(item), itemId='card:'+item.id;
          const info=report ? types[report.type]+' · '+scopeText(scope ?? {days:report.query.days})+(linked?' · Linked from '+source.title+(canEditReport(report)?'':' · Read only'):'') : item.kind==='playlist'?'Replay playlist · Saved playback criteria':item.kind==='board'?'Nested board · Separate access':item.kind==='media'?'Image · Local media':'Text';
          const next=row[i+1];
          handlers[itemId+':menu']=button=>cardMenu(button,board,item,row,rowIndex);
          handlers[itemId+':grip']=()=>moveCard(board,item);
          if (item.kind==='report' && report) handlers[itemId+':open']=()=>launch('report',item.id,{boardId:id,boardFilter:scope});
          else if (item.kind==='board') handlers[itemId+':open']=()=>launch('board',item.id);
          else if (item.kind==='playlist') handlers[itemId+':open']=()=>launch('replay',item.id);
          else if (edit && item.kind==='text') handlers[itemId+':open']=()=>textCard(board,null,item);
          else if (edit && item.kind==='media') handlers[itemId+':open']=()=>mediaCard(board,null,item);
          let body='';
          if (report) body=app.reportPreview(report,scope);
          else if (item.kind==='text') body='<div class="cl-note">'+textHTML(item.body)+'</div>';
          else if (item.kind==='media') body=item.url?'<img class="cl-board-image" src="'+t(item.url)+'" alt="'+t(item.alt)+'">':'<div class="cl-media-sample" role="img" aria-label="'+t(item.alt)+'"><span>Cart</span>'+icon('expand')+'<span>Payment</span>'+icon('expand')+'<span>Confirmation</span></div>';
          else if (item.kind==='board') body='<p class="cl-note">'+t(project().boards[item.id]?.description ?? 'Board no longer available')+'</p>';
          else if (item.kind==='playlist') body='<p class="cl-note">'+t(project().playlists[item.id]?.description ?? 'Open the linked playlist in Session Replay.')+'</p>';
          else body='<p class="empty-state">Saved report no longer available.</p>';
          const label=handlers[itemId+':open'] ? action(itemId+':open',name,glyph,{kind:'cl-card-title'}) : '<span class="cl-card-title">'+icon(glyph)+'<b>'+t(name)+'</b></span>';
          return '<article class="cl-board-card cl-card-'+item.kind+'" data-card="'+t(item.id)+'" data-kind="'+item.kind+'" style="--span:'+width(item)+'"><header>'+
            (edit?iconButton(itemId+':grip','Move '+name,'grip',' draggable="true" data-grip="'+t(item.id)+'"'):'')+label+
            (linked?'<span class="cl-linked" aria-label="Linked report" title="Linked report">'+icon('link')+'</span>':'')+
            (edit?iconButton(itemId+':menu','More options for '+name,'more',' aria-haspopup="menu"'):'')+'</header><div class="cl-card-meta">'+t(info)+'</div><div class="cl-card-body">'+body+'</div>'+
            (edit && next?'<button type="button" class="cl-divider" data-resize="'+t(item.id)+'" data-focus="resize:'+t(item.id)+'" aria-label="Resize '+t(name)+' and '+t(itemTitle(next))+', current width '+width(item)+' of 12" title="Resize · use Left or Right Arrow"></button>':'')+'</article>';
        }).join('')+'</div>';
    }).join('');
    root.innerHTML='<div class="cl-board"><div class="cl-board-top"><nav class="cl-breadcrumb" aria-label="Board location">'+action('home',project().title)+icon('expand')+breadcrumb+'<span aria-current="page">'+t(board.title)+'</span></nav><header class="cl-board-toolbar"><h1>'+ (edit?action('title',board.title,null,{key:key('title'),kind:'cl-board-name',active:' title="Rename board"'}):t(board.title))+'</h1><div class="tool-row cl-board-actions">'+
      (edit?action('add','Add','plus',{key:key('add'),kind:'primary',active:' aria-haspopup="dialog"'}):'')+action('share','Share',null,{key:key('share'),active:' aria-haspopup="dialog"'})+
      iconButton('favorite',favorite(board)?'Unfavorite board':'Favorite board','heart',' aria-pressed="'+Boolean(favorite(board))+'"',key('favorite'))+iconButton('copy-link','Copy board link','link','',key('link'))+
      iconButton('board-menu','More board options','more',' aria-haspopup="menu"',key('menu'))+'</div></header><div class="cl-description">'+(edit?action('description',board.description||'Add description',null,{key:key('description'),active:' aria-label="Edit board description"'}):t(board.description))+'</div></div>'+
      (previewActors.has(project().id) ? '<div class="cl-board-persona">Preview as '+t(actor().name)+' · '+(edit?'Can edit this board':'Viewer · Only you see scope previews')+action('exit-preview','Exit preview')+'</div>' : '')+
      '<section class="cl-scope" aria-label="Board dates and filters"><div class="cl-scope-controls"><div class="cl-periods" role="group" aria-label="Board dates">'+preset(0,'Report dates')+preset(7,'7D')+preset(30,'30D')+preset(90,'90D')+'</div>'+action('custom-date',scope?.startDay!==undefined?scopeDays(scope):'Custom dates','clock',{key:key('custom-date')})+
      action('filter','Filter','filter',{key:key('filter')})+filters.map((filter,index)=>action('chip:'+index,filter.property+' '+(filter.operator ?? 'is')+' '+filter.value,'down',{kind:'cl-filter-chip',key:key('chip:'+index),active:' aria-haspopup="menu"'})).join('')+'</div>'+
      (preview?'<div class="cl-scope-preview"><span><strong>Preview</strong> <small>Saved default: '+t(scopeText(board.filter))+'</small></span><div class="tool-row">'+action('cancel-scope','Cancel',null,{key:key('cancel')})+(edit?action('save-scope','Save',null,{key:key('save'),kind:'primary'}):'<small>Only you see this preview</small>')+'</div></div>':scope?'<small class="cl-scope-saved">Saved default · '+t(scopeText(scope))+'</small>':'')+'</section>'+
      '<div class="cl-board-layout"'+(!edit?' data-readonly':'')+'>'+layout+
      (reportRows.length ? (edit?'<div class="cl-row-add cl-row-end">'+action('add-end','Add content','plus',{key:key('add-end')})+'</div>':'') : '<div class="cl-board-empty"><h2>No content on this board</h2><p>'+(edit?'Add a report, text, an image, or a child board.':'This board has no saved cards yet.')+'</p>'+(edit?action('add-empty','Add','plus',{kind:'primary',key:key('add-empty')}):'')+'</div>')+'</div></div>';
    Object.assign(handlers,{
      home:()=>launch('home'),title:()=>editTitle(board,root.querySelector('h1')), description:()=>editDescription(board),
      share:()=>shareBoard(board),favorite:()=>toggleFavorite(board), 'copy-link':()=>copyLink(boardURL(board)),
      'board-menu':b=>boardMenu(b,board),add:()=>catalog(board,board.items.length),'add-end':()=>catalog(board,board.items.length),'add-empty':()=>catalog(board,0),
      'exit-preview':()=>setPersona(),filter:()=>filterDialog(board,route), 'custom-date':()=>boardDate(board,route),
      'cancel-scope':()=>{scopePreviews.delete(previewKey(board,route));app.refresh(key('filter'));},
      'save-scope':()=>{if(canEditBoard(board) && preview)changeBoards('Save board scope',[board],()=>{board.filter=scope;scopePreviews.delete(previewKey(board,route));},{key:key('filter')});},
    });
    for (const days of [0,7,30,90]) handlers['date:'+days]=()=>setScope(board,route,{filters,...(days?{days}:{})},'date:'+days);
    filters.forEach((filter,index)=>{handlers['chip:'+index]=trigger=>menu(trigger,filter.property,[[null,[
      {label:'Edit filter',run:()=>filterDialog(board,route,index)}, {label:'Duplicate filter',run:()=>filterDialog(board,route,index,true)},
      {label:'Remove filter',run:()=>setScope(board,route,{...scope,filters:filters.filter((_,i)=>i!==index)},'filter')},
    ]]]);});
    const cleanup=bind(root,handlers);
    if (edit) attachLayout(root,board,reportRows);
    if (route.params?.rename && edit && route.view==='board') {
      route.params.rename=false;
      queueMicrotask(()=>{if(root.querySelector('.cl-board'))editTitle(board,root.querySelector('h1'));});
    }
    return cleanup;
  }
  function attachLayout(root,board,rows) {
    let dragging;
    const rowNodes=[...root.querySelectorAll('.cl-board-row')];
    for (const grip of root.querySelectorAll('[data-grip]')) {
      grip.ondragstart=event=>{
        dragging=board.items.find(item=>item.id===grip.dataset.grip);
        event.dataTransfer.setData('text/plain',dragging.id); event.dataTransfer.effectAllowed='move';
        grip.closest('article').classList.add('cl-drag-source');
      };
      grip.ondragend=()=>{
        dragging=null;
        for (const node of root.querySelectorAll('.cl-drop-ready,.cl-drag-source')) node.classList.remove('cl-drop-ready','cl-drag-source');
      };
    }
    function drop(target,rowIndex,index,newRow=false) {
      target.ondragover=event=>{if(dragging){event.preventDefault();event.dataTransfer.dropEffect='move';target.classList.add('cl-drop-ready');}};
      target.ondragleave=event=>{if(!target.contains(event.relatedTarget))target.classList.remove('cl-drop-ready');};
      target.ondrop=event=>{
        if (!dragging) return;
        event.stopPropagation(); event.preventDefault(); target.classList.remove('cl-drop-ready');
        if (!canEditBoard(board)) return;
        const message=placement(board,dragging,rowIndex,index(dragging,event),newRow);
        if (message) app.notify(message);
      };
    }
    rowNodes.forEach((rowNode,rowIndex)=>{
      const row=rows[rowIndex];
      for (const card of rowNode.querySelectorAll('[data-card]')) drop(card,rowIndex,(item,event)=>{
        const to=row.findIndex(other=>other.id===card.dataset.card), from=row.indexOf(item);
        let position=to+Number(event.clientX>card.getBoundingClientRect().left+card.clientWidth/2);
        if (from>=0 && from<position) position--;
        return position;
      });
      drop(rowNode,rowIndex,item=>row.length-Number(row.includes(item)));
      for (const divider of rowNode.querySelectorAll('[data-resize]')) {
        const i=row.findIndex(item=>item.id===divider.dataset.resize), left=row[i], right=row[i+1], key=divider.dataset.focus;
        divider.onkeydown=event=>{
          if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
          event.preventDefault(); resizeCard(board,left,right,event.key==='ArrowLeft'?-1:1,key);
        };
        divider.onpointerdown=event=>{
          if (event.button!==0 || !canEditBoard(board)) return;
          const x=event.clientX, step=rowNode.clientWidth/12;
          const a=divider.closest('article'), b=a.nextElementSibling, first=width(left), second=width(right);
          let units=0;
          const projectUnits=pointer=>Math.min(second-3,Math.max(3-first,Math.round((pointer.clientX-x)/step)));
          divider.setPointerCapture(event.pointerId);
          divider.onpointermove=pointer=>{
            units=projectUnits(pointer);
            a.style.setProperty('--span',first+units); b.style.setProperty('--span',second-units);
          };
          function cleanup(commit) {
            document.removeEventListener('keydown',escape,true);
            divider.onpointerup=divider.onpointermove=divider.onlostpointercapture=divider.onpointercancel=null;
            if (divider.hasPointerCapture(event.pointerId)) divider.releasePointerCapture(event.pointerId);
            a.style.setProperty('--span',first); b.style.setProperty('--span',second);
            if (commit) resizeCard(board,left,right,units,key);
          }
          const escape=keyboardEvent=>{
            if (keyboardEvent.key!=='Escape') return;
            keyboardEvent.preventDefault(); cleanup(false);
          };
          document.addEventListener('keydown',escape,true);
          divider.onpointerup=pointer=>{units=projectUnits(pointer);cleanup(true);};
          divider.onlostpointercapture=divider.onpointercancel=()=>cleanup(false);
        };
      }
    });
    for (const edge of root.querySelectorAll('[data-insert-row]')) drop(edge,Number(edge.dataset.insertRow),()=>0,true);
    const end=root.querySelector('.cl-row-end');
    if (end) drop(end,rows.length,()=>0);
  }

  function settingsSection(root,route,projects=false) {
    const p=project(), tab=projects?'org-projects':settingsTabs.some(([id])=>id===route.id)?route.id:'overview';
    const active=settingsTabs.find(([id])=>id===tab);
    const handlers={};
    const chooser=action('section',active[1],'down',{active:' aria-haspopup="menu"'});
    const directory=['Account','Organization','Project'].map(group=>'<section><h2>'+group+'</h2>'+settingsTabs.filter(([, ,section])=>section===group).map(([id,label])=>{
      const key='settings:'+id;
      handlers[key]=()=>launch('settings',id);
      return action(key,label,null,{active:id===tab?' aria-current="page"':'',kind:'cl-settings-link'});
    }).join('')+'</section>').join('');
    handlers.section=b=>menu(b,'Settings section',['Account','Organization','Project'].map(group=>[group,settingsTabs.filter(([,,section])=>section===group).map(([id,label])=>({label,selected:id===tab,run:()=>launch('settings',id)}))]));
    const edit=isAdmin();
    const row=(label,value,button='')=>'<div class="cl-setting"><dt>'+label+'</dt><dd>'+value+'</dd>'+button+'</div>';
    const editButton=(id,label='Edit')=>edit ? action(id,label) : '';
    const roleExplanation={Admin:'Project administration and editing',Analyst:'Create reports and boards',Consumer:'Read content and preview filters'};
    let body='';
    if (tab==='overview') {
      body='<dl class="cl-settings-list">'+row('Project name',t(p.title),editButton('project-name','Edit name'))+
        row('Organization','Northstar')+row('Project ID','<code>'+t(p.id)+'</code>')+row('Timezone',t(p.settings.timezone)+' <small>Fixture timestamps are in UTC</small>')+row('Region',t(p.settings.region))+
        row('Created by',t(person('owner').name))+row('Default board access',t(p.settings.defaultAccess ?? 'Off')+' <small>New boards only</small>',editButton('default-access','Edit default'))+
        row('Project homepage',t(p.boards[p.settings.homeBoard]?.title ?? 'Default Home'),editButton('homepage','Choose homepage'))+'</dl>';
      handlers['project-name']=()=>app.dialog('Edit project name','<label>Project name<input name="value" maxlength="100" value="'+t(p.title)+'"></label>',data=>{
        const value=data.get('value').trim();
        if (!isAdmin()) return 'Only project admins can rename this project.';
        if (!value) return 'Enter a project name.';
        p.title=p.settings.name=value; app.save(); app.refresh('project-name');
      });
      handlers['default-access']=()=>app.dialog('Default board access','<label>New board access<select name="access">'+['Off','Viewer','Editor'].map(role=>option(role,role,p.settings.defaultAccess ?? 'Off')).join('')+'</select></label><p class="muted">This does not change access for existing boards.</p>',data=>{
        if (!isAdmin()) return 'Only project admins can change defaults.';
        p.settings.defaultAccess=data.get('access'); app.save(); app.refresh('default-access');
      });
      handlers.homepage=()=>app.dialog('Project homepage','<label>Open when Home is selected<select name="homepage">'+option('','Default Home',p.settings.homeBoard ?? '')+all(p.boards).map(board=>option(board.id,board.title,p.settings.homeBoard)).join('')+'</select></label>',data=>{
        if (!isAdmin()) return 'Only project admins can set the homepage.';
        p.settings.homeBoard=data.get('homepage'); app.save(); app.refresh('homepage');
      });
    } else if (tab==='profile') {
      const who=actor();
      body='<dl class="cl-settings-list">'+row('Display name',t(who.name),action('profile-name','Edit name'))+row('Email',t(who.email))+row('Current role',t(who.role))+'</dl>';
      handlers['profile-name']=()=>app.dialog('Edit display name','<label>Display name<input name="name" maxlength="100" value="'+t(who.name)+'"></label>',data=>{
        const name=data.get('name').trim();
        if (!name) return 'Enter a display name.';
        // Account identity is not a project grant; retain its byline across local projects.
        for (const local of all(app.state.projects)) { const member=person(who.id,local); if (member) member.name=name; }
        app.save(); app.refresh('profile-name');
      });
    } else if (tab==='users') {
      body='<div class="cl-settings-people">'+p.settings.teammates.map(who=>{
        const key='member:'+who.id;
        handlers[key]=()=>app.dialog('Change role for '+who.name,'<p>Current role: <strong>'+t(who.role)+'</strong></p><label>New project role<select name="role">'+Object.keys(roleExplanation).map(role=>option(role,role+' — '+roleExplanation[role],who.role)).join('')+'</select></label><p class="muted">Board-specific grants stay the same.</p>',data=>{
          if (!isAdmin()) return 'Only project admins can change project roles.';
          const role=data.get('role');
          if (who.role==='Admin' && role!=='Admin' && p.settings.teammates.filter(member=>member.role==='Admin').length===1) return 'Keep at least one project admin.';
          who.role=role;
          if (who.id==='owner') p.settings.role=role;
          app.save(); app.refresh(key);
        });
        return '<article><span class="cl-avatar" aria-hidden="true">'+t(who.name[0])+'</span><span><strong>'+t(who.name)+'</strong><small>'+t(who.email)+'</small></span><span class="cl-person-role">'+t(who.role)+'</span>'+editButton(key,'Edit role')+'</article>';
      }).join('')+'</div>';
    } else if (tab==='data-views') {
      const defaultView=p.settings.defaultView ?? 'all';
      body='<dl class="cl-settings-list">'+dataViews.map(view=>{
        const key='view:'+view.id;
        handlers[key]=()=>switchContext(p.id,view.id);
        return row(t(view.label)+(defaultView===view.id?' <small>Default</small>':''),t(view.rule)+' <small>Members: project users</small>',action(key,activeView().id===view.id?'Current view':'Open view',null,{active:activeView().id===view.id?' aria-current="true"':''}));
      }).join('')+'</dl>'+(edit?action('default-view','Change default data view'):'');
      handlers['default-view']=()=>app.dialog('Default data view','<label>View for new entries<select name="view">'+dataViews.map(view=>option(view.id,view.label,defaultView)).join('')+'</select></label><p class="muted">Your current view does not change.</p>',data=>{
        if (!isAdmin()) return 'Only project admins can change the default view.';
        p.settings.defaultView=data.get('view'); app.save(); app.refresh('default-view');
      });
    } else {
      body='<div class="cl-project-directory">'+all(app.state.projects).map(local=>{
        const key='project:'+local.id;
        handlers[key]=()=>switchContext(local.id);
        return '<article><span class="cl-avatar" aria-hidden="true">'+t(local.title[0])+'</span><span><strong>'+t(local.title)+'</strong><small>'+t(local.settings.region)+' · '+t(actor(local).role)+'</small></span>'+action(key,local===p?'Current project':'Open project',null,{active:local===p?' aria-current="true"':''})+'</article>';
      }).join('')+'</div>';
    }
    root.innerHTML='<div class="cl-settings"><aside class="cl-settings-directory" aria-label="Settings directory">'+directory+'</aside><div class="cl-settings-body"><header><div class="cl-settings-crumb"><span>'+t(active[2])+' Settings</span><div class="cl-settings-chooser">'+chooser+'</div></div><h1>'+t(active[1])+'</h1></header>'+body+'</div></div>';
    return bind(root,handlers);
  }
  Object.assign(app.views,{home,board:boardView,search:discover,settings:settingsSection,projects:(root,route)=>settingsSection(root,route,true)});
  Object.assign(app,{sidebar,openSearch,actor,canEditBoard,canViewBoard,canEditReport,reportSource,boardScope,shareBoard});
})();
