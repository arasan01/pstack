(() => {
  'use strict';

  const resolve = window.resolve;
  const el = id => document.getElementById(id);
  const app = el('app');
  const footer = app.querySelector('.footer');
  const nav = el('workspaceNav');
  const workspaceOrder = ['media', 'photo', 'cut', 'edit', 'fusion', 'color', 'fairlight', 'deliver'];
  const names = {
    media: ['Media', 'film'], cut: ['Cut', 'cutIcon'], edit: ['Edit', 'editIcon'],
    fusion: ['Fusion', 'fusionIcon'], color: ['Color', 'colorIcon'],
    fairlight: ['Fairlight', 'fairlightIcon'], deliver: ['Deliver', 'deliverIcon'], photo: ['Photo', 'photoIcon'],
  };
  const pages = new Map();
  const projectPages = new WeakMap();
  const editTools = [el('poolBtn'), el('insBtn'), el('undoBtn')];
  let active = null;
  let modal = null;
  let ready = false;

  function register(id, page) {
    if (pages.has(id)) throw new Error(`Workspace already registered: ${id}`);
    const [name, icon] = names[id];
    let root = app.querySelector(`[data-workspace="${id}"]`);
    if (!root) {
      root = document.createElement('section');
      root.id = id;
      root.dataset.workspace = id;
      root.setAttribute('aria-label', `${name} page`);
      app.insertBefore(root, footer);
    }
    root.hidden = true;
    const link = document.createElement('a');
    link.href = `#${id}`;
    link.id = `${id}Page`;
    link.className = 'page';
    link.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#${icon}"/></svg><span>${name}</span>`;
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      go(id);
    });
    const next = workspaceOrder.slice(workspaceOrder.indexOf(id) + 1).find(candidate => pages.has(candidate));
    nav.insertBefore(link, next ? pages.get(next).link : null);
    pages.set(id, {id, page, root, link, mounted: false});
    if (ready && (location.hash === `#${id}` || (!active && id === 'edit'))) routeFromLocation();
  }

  function render() {
    const {name, settings} = resolve.project;
    el('projectTitle').textContent = name;
    el('projectTitle').title = `${name} · ${settings.width} × ${settings.height} · ${resolve.fps} fps`;
    document.title = `Cut Room — ${name}`;
    if (!modal) active?.page.render?.();
  }

  function activate(id) {
    const entry = pages.get(id);
    if (!entry) return false;
    projectPages.set(resolve.project, id);
    if (entry === active) return true;
    if (active) {
      if (!modal) active.page.leave?.();
      active.root.hidden = true;
      active.link.removeAttribute('aria-current');
    }
    active = entry;
    if (id !== 'photo' && id !== 'color' && id !== 'deliver') resolve.project.photoContext = null;
    for (const tool of editTools) tool.hidden = id !== 'edit';
    active.root.hidden = false;
    active.link.setAttribute('aria-current', 'page');
    if (!active.mounted) {
      active.page.mount(active.root);
      active.mounted = true;
    }
    if (!modal) active.page.enter?.();
    render();
    return true;
  }

  function go(id) {
    if (!activate(id)) return false;
    const hash = `#${id}`;
    if (location.hash !== hash) history.pushState(null, '', hash);
    return true;
  }

  function routeFromLocation() {
    if (!activate(location.hash.slice(1))) activate('edit');
  }

  Object.defineProperty(resolve, 'page', {get: () => active?.id ?? null});
  Object.assign(resolve, {register, go});
  resolve.subscribe(render);
  window.addEventListener('popstate', routeFromLocation);
  window.addEventListener('hashchange', routeFromLocation);
  document.addEventListener('DOMContentLoaded', () => {
    ready = true;
    routeFromLocation();
    let available = true;
    window.StudioApp?.connect({id:'cut-room', onState({active: focused, visible}) {
      const next = focused && visible;
      if (available && !next) active?.page.stopPrivatePlayback?.();
      available = next;
    }});
  });

  function showDialog(dialog) {
    active?.page.leave?.();
    modal = dialog;
    dialog.showModal();
  }

  for (const dialog of [el('projectManager'), el('projectSettings')]) {
    dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('close', () => {
      if (modal !== dialog) return;
      modal = null;
      active?.page.enter?.();
      render();
    });
  }

  const library = el('projectManager');
  const localLibrary = el('localLibrary');
  const newProjectForm = el('newProjectForm');
  const newProjectName = el('newProjectName');
  const tiles = el('projectTiles');
  const projectButtons = new Map();
  let selectedProject;

  function selectProject(id) {
    selectedProject = id;
    for (const [key, button] of projectButtons) button.setAttribute('aria-pressed', String(key === id));
  }

  function openProject(id) {
    resolve.openProject(id);
    go(projectPages.get(resolve.project) ?? (resolve.project.pool.length ? 'edit' : 'media'));
    library.close();
  }

  function openSelectedProject() {
    openProject(selectedProject);
  }

  function makeProjectTile(project) {
    const tile = document.createElement('button');
    tile.className = 'project-tile';
    tile.type = 'button';
    const thumbnail = document.createElement('canvas');
    thumbnail.width = 240;
    thumbnail.height = 135;
    thumbnail.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = project.name;
    tile.append(thumbnail, label);
    tile.addEventListener('click', () => selectProject(project.id));
    tile.addEventListener('dblclick', openSelectedProject);
    projectButtons.set(project.id, tile);
    tiles.append(tile);
    return tile;
  }

  function showProjects() {
    localLibrary.hidden = false;
    newProjectForm.hidden = true;
    el('managerTitle').textContent = 'Project Manager';
  }

  function showNewProject() {
    localLibrary.hidden = true;
    newProjectForm.hidden = false;
    el('managerTitle').textContent = 'New Project';
    newProjectForm.reset();
    newProjectName.setCustomValidity('');
    newProjectName.focus();
  }

  function cancelNewProject() {
    showProjects();
    el('newProjectBtn').focus();
  }

  el('projectManagerBtn').addEventListener('click', () => {
    for (const project of resolve.projects) {
      const tile = projectButtons.get(project.id) ?? makeProjectTile(project);
      const timeline = project.timelines.find(item => item.id === project.timelineId);
      resolve.draw(tile.firstElementChild, timeline, timeline.view.frame);
    }
    showProjects();
    selectProject(resolve.project.id);
    showDialog(library);
    projectButtons.get(selectedProject).focus();
  });
  el('newProjectBtn').addEventListener('click', showNewProject);
  el('cancelNewProject').addEventListener('click', cancelNewProject);
  library.addEventListener('cancel', event => {
    if (newProjectForm.hidden) return;
    event.preventDefault();
    cancelNewProject();
  });
  newProjectName.addEventListener('input', () => newProjectName.setCustomValidity(''));
  newProjectForm.addEventListener('submit', event => {
    event.preventDefault();
    const created = resolve.createProject(newProjectName.value);
    if (!created) {
      newProjectName.setCustomValidity(newProjectName.value.trim() ? 'A local project already has this name.' : 'Enter a project name.');
      newProjectName.reportValidity();
      return;
    }
    openProject(created.id);
  });
  el('openProject').addEventListener('click', openSelectedProject);

  const settings = el('projectSettings');
  const resolution = el('projectResolution');
  function openSettings() {
    const {name, settings: {width, height}} = resolve.project;
    el('settingsTitle').textContent = `Project Settings: ${name}`;
    resolution.value = `${width}x${height}`;
    showDialog(settings);
    resolution.focus();
  }
  el('projectSettingsBtn').addEventListener('click', openSettings);
  el('settingsForm').addEventListener('submit', event => {
    event.preventDefault();
    const [width, height] = resolution.value.split('x').map(Number);
    resolve.setResolution(width, height);
    settings.close();
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || modal ||
        event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (event.shiftKey && event.code === 'Digit9' && !event.altKey && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      openSettings();
      return;
    }
    if (!['fusion', 'color', 'fairlight', 'photo'].includes(resolve.page) || event.shiftKey || event.altKey ||
        !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
    const photo = resolve.page === 'photo' || (resolve.page === 'color' && resolve.project.photoContext);
    if (photo ? resolve.undoPhotos() : resolve.undo()) event.preventDefault();
  });
})();
