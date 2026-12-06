/* The project document and routing are shared; each registered workspace owns its editing state. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const mounts = Object.fromEntries(['projects','script','shot','production'].map(name => [name, $(name + '-workspace')]));
  const workspaces = new Map();
  const savedFocus = new Map();
  const projects = new Map();
  const source = structuredClone(window.breakwaterFixture);
  projects.set(source.id, source);
  let project;
  let scope = { workspace: 'projects', dayId: null, sceneId: null, slateId: null, takeId: null, revisionId: null, episodeId: null };
  let lastShot;
  let dialogTrigger;
  let liveNotice = 'On this device';
  const dialog = $('common-dialog');
  const uid = prefix => prefix + '-' + (crypto.randomUUID?.() ?? (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)));

  function el(tag, text, className = '') {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, click, className) {
    const node = el('button', label, className);
    node.type = 'button';
    node.onclick = click;
    return node;
  }

  function field(label, control) {
    const node = el('label', label, 'se-field');
    node.append(control);
    return node;
  }

  function notify(message) {
    liveNotice = message;
    $('notice').textContent = message;
  }

  function save() {
    // Closing a project keeps its in-session state. Downloaded backups are the durable, portable copy.
    if (project) projects.set(project.id, project);
  }

  function showDialog({title, content, actions = [{label:'Done'}], className = ''}) {
    if (!dialog.open) dialogTrigger = document.activeElement;
    dialog.className = 'se-dialog ' + className;
    $('common-title').textContent = title;
    const body = $('common-content');
    body.replaceChildren(content);
    $('common-actions').replaceChildren(...actions.map(({label, run, primary}) => button(label, event => {
      const result = run?.(event);
      if (result !== false && dialog.open) dialog.close();
    }, primary ? 'se-primary' : '')));
    if (!dialog.open) dialog.showModal();
    (body.querySelector('[autofocus]') ?? $('common-actions').lastElementChild)?.focus();
    return dialog;
  }

  dialog.addEventListener('close', () => {
    const target = dialogTrigger;
    dialogTrigger = null;
    const replacement = target?.isConnected ? target : (target?.id ? $(target.id) : null);
    const focusable = replacement && !replacement.disabled && !replacement.closest('[hidden]') ? replacement : mounts[scope.workspace].querySelector('[data-workspace-focus]');
    if (!mounts[scope.workspace].contains(document.activeElement) || replacement) focusable?.focus({preventScroll:true});
  });

  function download(name, blob) {
    const url = URL.createObjectURL(blob);
    const link = el('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function lookup(kind, id) { return project?.[kind].find(row => row.id === id); }
  function revision(scene, id = scene?.currentRevisionId) { return scene?.revisions.find(row => row.id === id); }
  function selection(input = {}) {
    const next = { ...scope, ...input };
    const explicitTake = input.takeId ? lookup('takes', input.takeId) : null;
    if (explicitTake) Object.assign(next, { sceneId: explicitTake.sceneId, slateId: explicitTake.slateId, revisionId: explicitTake.revisionId });
    if (input.episodeId && input.episodeId !== scope.episodeId && !Object.hasOwn(input, 'sceneId')) next.sceneId = null;
    const explicitSlate = input.slateId && lookup('slates', input.slateId) || explicitTake && lookup('slates', explicitTake.slateId);
    if (explicitSlate) {
      next.dayId = explicitSlate.dayId;
      if (!explicitSlate.sceneIds.includes(next.sceneId)) next.sceneId = explicitSlate.sceneIds[0];
    }
    const scene = lookup('scenes', next.sceneId) ?? project.scenes.find(item => item.episode === next.episodeId) ?? (!next.episodeId ? project.scenes[0] : undefined);
    next.sceneId = scene?.id ?? null;
    next.episodeId = scene?.episode ?? (lookup('episodes', next.episodeId) ?? project.episodes[0])?.id ?? null;
    const day = lookup('days', next.dayId) ?? project.days.at(-1);
    next.dayId = day?.id ?? null;
    const eligible = project.slates.filter(row => row.dayId === next.dayId && row.sceneIds.includes(next.sceneId));
    const slate = eligible.find(row => row.id === next.slateId) ?? eligible[0];
    next.slateId = slate?.id ?? null;
    const sameShot = next.sceneId === scope.sceneId && next.slateId === scope.slateId;
    const take = explicitTake ?? (sameShot ? lookup('takes', next.takeId) : null);
    next.takeId = take?.id ?? null;
    next.revisionId = (revision(scene, input.revisionId ?? explicitTake?.revisionId) ?? revision(scene))?.id ?? null;
    return next;
  }

  function rememberFocus(name) {
    const active = document.activeElement;
    if (mounts[name]?.contains(active) && active.id) savedFocus.set(name, active.id);
  }

  function render() {
    $('project-title').textContent = project?.name ?? 'Projects';
    document.title = 'Take Log · ' + (project?.name ?? 'Projects');
    document.querySelectorAll('[data-project]').forEach(node => node.hidden = !project);
    document.querySelectorAll('[data-picker]').forEach(node => node.hidden = Boolean(project));
    $('script-footer-tools').hidden = scope.workspace !== 'script';
    $('production-footer-tools').hidden = scope.workspace !== 'production';
    $('shot-camsound').hidden = scope.workspace !== 'shot';
    $('go-reports').hidden = scope.workspace === 'shot';
    for (const [name, mount] of Object.entries(mounts)) mount.hidden = name !== scope.workspace;
    for (const control of document.querySelectorAll('[data-destination]')) {
      control.setAttribute('aria-pressed', String(control.dataset.destination === scope.workspace));
      control.disabled = !workspaces.has(control.dataset.destination) || (control.id === 'go-shot' && !scope.slateId);
    }
    $('last-shot').disabled = !lastShot || !workspaces.has('shot');
    $('go-reports').disabled = !api.reports;
    $('go-actors').disabled = $('go-characters').disabled = !api.script;
    $('notice').textContent = liveNotice;
    workspaces.get(scope.workspace)?.render(mounts[scope.workspace], {...scope});
  }

  function openWorkspace(name, input = {}) {
    if (!workspaces.has(name) || (name !== 'projects' && !project)) return false;
    const before = scope;
    rememberFocus(before.workspace);
    workspaces.get(before.workspace)?.leave?.(mounts[before.workspace], {...before});
    scope = project ? selection(input) : { ...scope, dayId:null, sceneId:null, slateId:null, takeId:null, revisionId:null, episodeId:null };
    scope.workspace = name;
    if (name === 'shot' && scope.slateId) lastShot = { dayId:scope.dayId, sceneId:scope.sceneId, slateId:scope.slateId, takeId:scope.takeId, revisionId:scope.revisionId };
    render();
    if (name !== 'shot' && before.workspace !== name && !mounts[name].contains(document.activeElement)) {
      const target = $(savedFocus.get(name)) ?? mounts[name].querySelector('[data-workspace-focus]');
      if (target && mounts[name].contains(target) && !target.disabled) target.focus({preventScroll:true});
    }
    return true;
  }

  function registerWorkspace(name, controller) { workspaces.set(name, controller); }

  function openProject(entry) {
    project = entry;
    lastShot = null;
    savedFocus.clear();
    const initial = entry.id === 'breakwater' ? { dayId:'day-4', sceneId:'scene-12', slateId:'slate-12a' } : {};
    scope = { workspace:'projects', dayId:null, sceneId:null, slateId:null, takeId:null, revisionId:null, episodeId:null };
    notify('Local project · ' + (entry.type === 'series' ? 'Series' : 'Stand-Alone'));
    openWorkspace('script', initial);
  }

  function closeProject() {
    rememberFocus(scope.workspace);
    workspaces.get(scope.workspace)?.leave?.(mounts[scope.workspace], {...scope});
    save();
    project = undefined;
    lastShot = null;
    scope.workspace = 'projects';
    notify('Project closed · Back up to keep a copy beyond this session');
    render();
    mounts.projects.querySelector('[data-workspace-focus]')?.focus();
  }

  function createProject() {
    const content = el('div', undefined, 'se-form');
    const name = el('input');
    name.placeholder = 'Project name';
    name.autofocus = true;
    const type = el('select');
    type.add(new Option('New Stand-Alone File','standalone'));
    type.add(new Option('New Series File','series'));
    const episode = el('input');
    episode.value = '101';
    const episodeField = field('Episode', episode);
    episodeField.hidden = true;
    type.onchange = () => episodeField.hidden = type.value !== 'series';
    content.append(field('File Type',type), field('Name',name), episodeField);
    const commit = () => {
      if (!name.value.trim() || (type.value === 'series' && !episode.value.trim())) {
        const missing = !name.value.trim() ? name : episode;
        missing.setCustomValidity('Enter a value.'); missing.reportValidity(); return false;
      }
      const id = uid('project');
      const entry = {
        id, name:name.value.trim(), type:type.value,
        episodes:[{id:'episode-1',number:type.value === 'series' ? episode.value.trim() : '',title:''}],
        scenes:[], slates:[], takes:[], attachments:[], participants:[], characters:[], savedReports:[], reportGroups:[], days:[],
        units:[{id:'unit-main',name:'Main Unit',label:'Main Unit'}], preferences: structuredClone(source.preferences)
      };
      projects.set(id, entry);
      render();
      requestAnimationFrame(() => $(id)?.focus());
    };
    for (const input of [name,episode]) {
      input.oninput = () => input.setCustomValidity('');
      input.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing && commit() !== false) dialog.close(); };
    }
    showDialog({title:'New project file', content, actions:[{label:'Cancel'},{label:'Enter',run:commit,primary:true}]});
  }

  function backup(entry = project) {
    const stem = entry.name.replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-') || 'project';
    download(stem + '.takelog.json', new Blob([JSON.stringify({format:'take-log-project',version:1,project:entry}, null, 2)], {type:'application/json'}));
    notify('Backup downloaded · ' + entry.name);
  }

  function readBackup(value) {
    const data = JSON.parse(value);
    const entry = data.project;
    const families = ['episodes','scenes','slates','takes','attachments','participants','characters','savedReports','reportGroups','days','units'];
    if (data.format !== 'take-log-project' || data.version !== 1 || !entry?.name || !['series','standalone'].includes(entry.type) || !entry.preferences || !families.every(key => Array.isArray(entry[key]) && entry[key].every(row => row && typeof row === 'object'))) throw new Error('Not a Take Log project backup (version 1).');
    const scenes = new Map(entry.scenes.map(item => [item.id,item]));
    const slates = new Map(entry.slates.map(item => [item.id,item]));
    if (entry.scenes.some(item => !Array.isArray(item.revisions) || !item.revisions.some(row => row?.id === item.currentRevisionId) || item.revisions.some(row => !Array.isArray(row?.segments) || !row.segments.length || row.segments.some(segment => typeof segment?.text !== 'string')) || !item.metadata || !Array.isArray(item.credits) || !Array.isArray(item.characters) || !Array.isArray(item.notes) || !Array.isArray(item.changes)) || entry.slates.some(item => !Array.isArray(item.sceneIds) || !Array.isArray(item.cameras))) throw new Error('The backup is missing script or slate data.');
    for (const take of entry.takes) {
      const scene = scenes.get(take.sceneId), slate = slates.get(take.slateId);
      const segments = revision(scene,take.revisionId)?.segments;
      const start = segments?.findIndex(row => row.id === take.startId), end = segments?.findIndex(row => row.id === take.endId);
      if (!slate?.sceneIds.includes(take.sceneId) || !slate.cameras.some(row => row.id === take.cameraId) || start === undefined || start < 0 || end < start) throw new Error('A take refers to camera or script coverage missing from the backup.');
    }
    return entry;
  }

  $('backup-file').onchange = async event => {
    const input = event.target;
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try {
      const entry = readBackup(await file.text());
      const copy = projects.has(entry.id);
      if (copy) { entry.id = uid('restored'); entry.name += ' (restored)'; }
      projects.set(entry.id, entry);
      notify('Backup imported · ' + entry.name);
      render();
      $(entry.id)?.focus();
    } catch (error) {
      showDialog({title:'Import Backup',content:el('p',error.message,'se-alert')});
    }
  };

  function renderProjects(mount) {
    const folders = el('div', undefined, 'project-folders');
    for (const entry of projects.values()) {
      const tile = el('article', undefined, 'project-folder');
      const open = button(entry.name, () => openProject(entry), 'project-cover');
      open.id = entry.id;
      open.setAttribute('aria-label', 'Open ' + entry.name);
      open.dataset.workspaceFocus = '';
      const kind = el('span', entry.type === 'series' ? 'Series File' : 'Stand-Alone File');
      open.append(kind);
      tile.append(el('span','Take Log','project-tab'), button('Backups', () => showDialog({title:'Backups · '+entry.name,content:el('p','Download the current project as a local Take Log JSON file. Import Backup restores this file without replacing an open project.'),actions:[{label:'Cancel'},{label:'Download Backup',run:()=>backup(entry),primary:true}]}), 'project-backups'), open);
      folders.append(tile);
    }
    mount.replaceChildren(folders);
  }

  function configure() {
    if (project && api.reports) { api.reports.configure(); return; }
    showDialog({title:'Configure',content:el('p','This local project library can create or restore Take Log project files without an account.')});
  }

  function timecodeDialog() {
    const content = el('div', undefined, 'se-form');
    const selector = el('select');
    for (const [key,label] of [['manual','Manual entry'],['ltc','LTC · unavailable offline'],['teradek','Teradek · unavailable offline']]) selector.add(new Option(label,key));
    const stored = project.preferences.timecode;
    selector.value = stored.source;
    const reference = el('input');
    reference.placeholder = 'HH:MM:SS:FF';
    reference.value = stored.reference;
    const status = el('p');
    const fps = project.preferences.fps;
    const modeMessage = () => selector.value === 'manual' ? 'Enter a local slate reference. This is not a running clock.' : 'No external signal. Existing and draft takes are unchanged. Choose Manual entry to log timecode.';
    function update() { status.textContent = modeMessage(); reference.disabled = selector.value !== 'manual'; }
    selector.onchange = update;
    content.append(field('Timecode source',selector), field('Slate reference · '+fps+' fps',reference), status);
    status.setAttribute('role','status');
    update();
    const validate = () => {
      const value = reference.value.trim();
      const matched = value.match(/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d:(\d\d)$/);
      return Boolean(matched && Number(matched[2]) < fps);
    };
    showDialog({title:'Timecode',content,actions:[{label:'Cancel'},{label:'Clear',run:()=>{reference.value='';status.textContent='Reference cleared in this form; Set applies it.';return false;}},{label:'Verify',run:()=>{status.textContent=selector.value!=='manual'?modeMessage():validate()?'Reference has valid '+fps+' fps notation. No hardware signal was checked.':'Enter valid HH:MM:SS:FF notation.';return false;}},{label:'Set',primary:true,run:()=>{
      if (selector.value === 'manual' && reference.value.trim() && !validate()) {status.textContent='Enter valid HH:MM:SS:FF notation.';reference.focus();return false;}
      project.preferences.timecode={source:selector.value,reference:selector.value==='manual'?reference.value.trim():stored.reference};
      save();notify(selector.value==='manual'?'Timecode · Manual entry':'Timecode · External source offline');
    }}]});
  }

  const api = window.TakeLog = { getProject: () => project, getContext: () => ({...scope}), openWorkspace, render, save, showDialog, download, registerWorkspace, mounts, notify, lookup, revision, el, button, field, uid };
  registerWorkspace('projects',{render:renderProjects});
  $('add-project').onclick = createProject;
  $('import-project').onclick = () => $('backup-file').click();
  $('close-project').onclick = () => showDialog({title:'Close Project',content:el('p','Return to Projects? Changes stay in this session. Download a Backup to reopen this project after leaving the page.'),actions:[{label:'Cancel'},{label:'Close Project',run:closeProject,primary:true}]});
  $('configure').onclick = configure;
  $('backup').onclick = () => backup();
  $('publish').onclick = () => showDialog({title:'Publish · Offline',content:el('p','This review has no sync service. Nothing was sent or downloaded from a server. A local backup contains the project and committed records.'),actions:[{label:'Cancel'},{label:'Download Backup Instead',run:()=>backup(),primary:true}]});
  $('timecode').onclick = timecodeDialog;
  $('teradek').onclick = () => showDialog({title:'Teradek · No signal',content:el('p','Teradek and live camera feeds are not connected to this local review. Use manual timecode or attach a local reference image in the Shot Window.'),actions:[{label:'Cancel'},{label:'Timecode',run:()=>{timecodeDialog();return false;},primary:true}]});
  $('go-script').onclick = () => openWorkspace('script');
  $('go-production').onclick = () => openWorkspace('production');
  $('go-shot').onclick = () => {
    const context = api.getContext();
    if (!context.slateId) return;
    openWorkspace('shot', {dayId:context.dayId,sceneId:context.sceneId,slateId:context.slateId,...(context.takeId ? {takeId:context.takeId} : {})});
  };
  $('last-shot').onclick = () => openWorkspace('shot',lastShot);
  $('go-reports').onclick = () => api.reports.open(scope.workspace === 'production' ? api.production.reportScope() : { ...scope, source:'script' });
  $('shot-camsound').onclick = () => api.shot.openTool('camSound');
  $('go-characters').onclick = () => api.script.cast('characters');
  $('go-actors').onclick = () => api.script.cast('actors');
  document.addEventListener('DOMContentLoaded', () => {
    render();
    if (window.parent === window) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('studio') !== '1' || !params.get('instance')) return;
    const bridge = document.createElement('script');
    bridge.src = '../../studio/app-bridge.js';
    bridge.addEventListener('load', () => {
      window.StudioApp.connect({id:'take-log', onState() {}});
    }, {once:true});
    document.head.append(bridge);
  }, {once:true});
})();
