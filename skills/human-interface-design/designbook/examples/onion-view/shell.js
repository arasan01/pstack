(() => {
  'use strict';

  const { H } = window;
  const byId = id => document.getElementById(id);
  const menuBar = byId('h-menus');
  const workspacePicker = byId('h-workspace');
  const help = byId('h-help');
  const mac = /Macintosh|iPhone|iPad/.test(navigator.userAgent);
  const commandKey = mac ? '⌘' : 'Ctrl+';
  const option = mac ? '⌥' : 'Alt+';
  const menus = {
    File: [
      ['New Scene…', 'new-scene'], ['Open Scene…', 'open-scene'], ['Save', 'save-scene', `${commandKey}S`], ['Save As…', 'save-as'], null,
      ['Import Library Templates…', 'import-files'], ['Export', [['Images…', 'export-images', `${commandKey}Shift+Y`], ['Movie…', 'export-movie']]],
    ],
    Edit: [['Undo', 'undo', `${commandKey}Z`], ['Redo', 'redo', `${commandKey}Shift+Z`]],
    View: [
      ['Show Onion Skin', 'toggle-onion', `${option}O`], ['Onion Skin by Frames', 'onion-frames'], ['Onion Skin by Drawings', 'onion-drawings'], null,
      ['Reset View', 'reset-camera', 'Shift+M'],
    ],
    Play: [
      ['Play', 'play', 'Shift+Enter'], ['Stop', 'stop'], null,
      ['First Frame', 'first-frame'], ['Previous Frame', 'previous-frame', ','], ['Next Frame', 'next-frame', '.'], ['Last Frame', 'last-frame'], null,
      ['Render and Play…', 'render-preview'],
    ],
    Insert: [['Drawing Layer…', 'add-drawing-layer'], ['Peg', 'add-peg'], ['Transparency', 'add-transparency']],
    Scene: [['Scene Settings…', 'scene-settings']],
    Drawing: [
      ['Select', 'select-tool', `${option}S`], ['Brush', 'brush', `${option}B`], ['Pencil', 'pencil', `${option}/`], ['Eraser', 'eraser', `${option}E`], ['Paint', 'paint', `${option}I`], null,
      ['Create Empty Drawing', 'create-drawing', `${option}Shift+R`], ['Duplicate Drawing', 'duplicate-drawing', `${option}Shift+D`], null,
      ['Commit Drawing', 'commit-drawing'], ['Cancel Drawing', 'cancel-drawing'],
    ],
    Animation: [
      ['Transform', 'transform-tool'], ['Extend Exposure', 'extend-exposure', 'F5'], ['Clear Exposure', 'clear-exposure'], null,
      ['Add Key', 'add-key', 'F6'], ['Delete Key', 'delete-key', 'F7'],
    ],
    Windows: [
      ['Camera', 'show-camera'], ['Drawing', 'show-drawing'], ['Timeline', 'show-timeline'], ['Xsheet', 'show-xsheet'], null,
      ['Tool Properties', 'show-tool-properties'], ['Colour', 'show-colour'], ['Onion Skin', 'show-onion'],
      ['Drawing Substitutions', 'show-substitutions'], ['Library', 'show-library'],
    ],
    Help: [['Workspace Guide', 'workspace-guide'], ['Keyboard Shortcuts', 'keyboard-shortcuts']],
  };
  const presets = {
    Default: { stage: 'camera', timing: 'timeline', dock: 'onion', resource: 'onion' },
    'Hand-Drawn Animation': { stage: 'drawing', timing: 'xsheet', dock: 'colour', resource: 'colour' },
    Compositing: { stage: 'camera', timing: 'timeline', dock: 'tool-properties', resource: 'onion' },
  };
  const panes = {
    stage: byId('h-stage'), timing: byId('h-timing'), resource: byId('h-art-dock'), library: byId('h-library'), properties: byId('h-tool-properties'),
  };
  const routes = {
    camera: ['stage', 'stage'], drawing: ['stage', 'stage'], timeline: ['timing', 'timing'], xsheet: ['timing', 'timing'],
    colour: ['dock', 'resource'], onion: ['dock', 'resource'], substitutions: ['dock', 'resource'], library: ['dock', 'library'],
    'tool-properties': ['dock', 'properties'],
  };
  const tablists = Array.from(document.querySelectorAll('.view-tab[role=tablist]'));
  const controls = new Map();
  const focusByView = new Map();
  const focusByWorkspace = new Map();
  const editable = 'input, textarea, select, [contenteditable]:not([contenteditable=false])';
  const setRoute = route => H.patch({ [routes[route][0]]: route });
  let openMenu;
  let lastSceneName;

  function resourceRoute() {
    return presets[H.view.workspace].resource;
  }
  function routeForPane(pane) {
    if (pane === 'stage' || pane === 'timing') return H.view[pane];
    if (pane === 'properties') return 'tool-properties';
    return pane === 'library' ? 'library' : resourceRoute();
  }
  function restoreFocus(route) {
    const pane = panes[routes[route][1]];
    const last = focusByView.get(route);
    let target = last?.element;
    const available = node => node && pane.contains(node) && node.getClientRects().length && !node.matches(':disabled');
    if (!available(target) && last?.id) target = byId(last.id);
    if (!available(target) && last?.label) {
      target = [...pane.querySelectorAll('[aria-label]')].find(node => available(node) && node.getAttribute('aria-label') === last.label);
    }
    if (!available(target)) target = pane;
    target.focus();
  }
  document.addEventListener('focusin', ({ target }) => {
    for (const [pane, node] of Object.entries(panes)) {
      if (!node.contains(target)) continue;
      const route = routeForPane(pane);
      if (target !== node) focusByView.set(route, { element: target, id: target.id, label: target.getAttribute('aria-label') });
      focusByWorkspace.set(H.view.workspace, pane);
      break;
    }
  });

  workspacePicker.addEventListener('change', () => {
    const workspace = workspacePicker.value;
    const { stage, timing, dock, resource } = presets[workspace];
    panes.resource.dataset.view = resource;
    H.patch({ workspace, stage, timing, dock });
    const pane = focusByWorkspace.get(workspace);
    if (pane) restoreFocus(pane === 'library' && resource !== 'library' ? resource : routeForPane(pane));
  });

  for (const [route, [, pane]] of Object.entries(routes)) {
    H.register(`show-${route}`, () => {
      setRoute(route);
      if (pane === 'properties') panes.properties.closest('.properties').scrollIntoView({ block: 'nearest' });
      restoreFocus(route);
    });
  }
  function openHelp(shortcuts) {
    byId('h-help-start').hidden = shortcuts;
    byId('h-help-shortcuts').hidden = !shortcuts;
    byId('h-help-title').textContent = shortcuts ? 'Keyboard shortcuts' : 'Harmony workspace guide';
    help.showModal();
  }
  H.register('workspace-guide', () => openHelp(false));
  H.register('keyboard-shortcuts', () => openHelp(true));

  function closeMenu(restore = false) {
    if (!openMenu) return;
    if (restore) openMenu.firstElementChild.focus({ preventScroll: true });
    const submenu = openMenu.querySelector('.submenu');
    if (submenu) submenu.open = false;
    openMenu.open = false;
    openMenu = null;
  }
  function positionMenu() {
    if (!openMenu) return;
    const trigger = openMenu.firstElementChild.getBoundingClientRect();
    const chrome = menuBar.parentElement.getBoundingClientRect();
    openMenu.style.setProperty('--menu-left', `${trigger.left - chrome.left}px`);
    openMenu.style.setProperty('--menu-top', `${trigger.bottom - chrome.top}px`);
  }
  window.addEventListener('resize', positionMenu);

  function appendItems(panel, items) {
    for (const item of items) {
      if (!item) {
        const rule = document.createElement('hr');
        rule.className = 'menu-separator';
        panel.append(rule);
        continue;
      }
      const [label, command, shortcut] = item;
      if (Array.isArray(command)) {
        const submenu = document.createElement('details');
        submenu.className = 'submenu';
        const title = document.createElement('summary');
        title.textContent = label;
        submenu.append(title);
        appendItems(submenu, command);
        panel.append(submenu);
        continue;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.command = command;
      button.textContent = label;
      if (shortcut) {
        const key = document.createElement('kbd');
        key.textContent = shortcut;
        key.setAttribute('aria-hidden', 'true');
        button.append(key);
      }
      controls.set(command, button);
      panel.append(button);
    }
  }

  for (const [label, items] of Object.entries(menus)) {
    const group = document.createElement('details');
    group.className = 'menu-group';
    const trigger = document.createElement('summary');
    trigger.textContent = label;
    const panel = document.createElement('div');
    panel.className = 'menu';
    appendItems(panel, items);
    group.append(trigger, panel);
    menuBar.append(group);
    trigger.addEventListener('click', event => {
      event.preventDefault();
      const wasOpen = openMenu === group;
      closeMenu();
      if (wasOpen) return;
      openMenu = group;
      group.open = true;
      positionMenu();
      if (event.detail === 0) panel.querySelector('button:not(:disabled)')?.focus();
    });
  }

  menuBar.addEventListener('keydown', event => {
    if (!openMenu?.contains(event.target)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      const submenu = event.target.closest('.submenu[open]');
      if (submenu) {
        submenu.open = false;
        submenu.firstElementChild.focus();
      } else closeMenu(true);
      return;
    }
    const items = [...openMenu.querySelectorAll('button:not(:disabled), .submenu > summary')].filter(node => node.getClientRects().length);
    const index = items.indexOf(event.target);
    let target;
    if (event.key === 'ArrowDown') target = items[(index + 1) % items.length];
    if (event.key === 'ArrowUp') target = items[(index < 0 ? items.length - 1 : index + items.length - 1) % items.length];
    if (event.key === 'Home') target = items[0];
    if (event.key === 'End') target = items.at(-1);
    if (target) {
      event.preventDefault();
      target.focus();
    }
  });
  menuBar.addEventListener('focusout', event => {
    if (openMenu && !openMenu.contains(event.relatedTarget)) closeMenu();
  });
  document.addEventListener('pointerdown', event => {
    if (openMenu && !openMenu.contains(event.target)) closeMenu();
  });

  function activateTab(tab) {
    const route = tab.dataset.stage ?? tab.dataset.timing ?? tab.dataset.dock;
    setRoute(route);
    tab.focus({ preventScroll: true });
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  for (const list of tablists) {
    const tabs = [...list.children];
    list.addEventListener('click', event => {
      const tab = event.target.closest('[role=tab]');
      if (tab) activateTab(tab);
    });
    list.addEventListener('keydown', event => {
      const index = tabs.indexOf(event.target);
      if (index < 0 || event.altKey || event.metaKey || event.ctrlKey) return;
      const tab = tabs[index];
      if (event.key === 'Tab' && !event.shiftKey && tab.getAttribute('aria-selected') === 'true') {
        event.preventDefault();
        restoreFocus(tab.dataset.stage ?? tab.dataset.timing ?? tab.dataset.dock);
        return;
      }
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      activateTab(tabs[next]);
    });
  }

  for (const scope of [menuBar, document.querySelector('.workspace-toolbar')]) {
    scope.addEventListener('click', event => {
      const button = event.target.closest('button[data-command]');
      if (!button) return;
      closeMenu(true);
      H.command(button.dataset.command);
    });
  }

  function render() {
    const { workspace, stage, timing, dock, onion, draft, playing } = H.view;
    const layout = presets[workspace];
    Object.assign(layout, { stage, timing, dock });
    if (dock !== 'tool-properties') layout.resource = dock;
    if (workspacePicker.value !== workspace) workspacePicker.value = workspace;
    const name = `${H.scene.name}${H.dirty ? ' •' : ''}`;
    if (name !== lastSceneName) {
      byId('h-scene-name').textContent = name;
      document.title = `${name} — Harmony Advanced`;
      lastSceneName = name;
    }
    const resource = layout.resource;
    for (const list of tablists) for (const tab of list.children) {
      const selected = tab.dataset.stage === stage || tab.dataset.timing === timing || tab.dataset.dock === resource;
      tab.setAttribute('aria-selected', selected);
      tab.tabIndex = selected ? 0 : -1;
    }
    panes.stage.setAttribute('aria-labelledby', `h-tab-${stage}`);
    panes.timing.setAttribute('aria-labelledby', `h-tab-${timing}`);
    panes.resource.dataset.view = resource;
    panes.resource.hidden = resource === 'library';
    if (!panes.resource.hidden) panes.resource.setAttribute('aria-labelledby', `h-tab-${resource}`);
    panes.library.hidden = resource !== 'library';
    document.body.toggleAttribute('data-properties-active', dock === 'tool-properties');
    controls.get('undo').disabled = !H.canUndo;
    controls.get('redo').disabled = !H.canRedo;
    controls.get('commit-drawing').disabled = !draft;
    controls.get('cancel-drawing').disabled = !draft;
    controls.get('play').disabled = Boolean(playing);
    controls.get('stop').disabled = !playing;
    controls.get('toggle-onion').setAttribute('aria-pressed', onion.enabled);
    controls.get('onion-frames').setAttribute('aria-pressed', stage === 'camera' && onion.mode === 'frames');
    controls.get('onion-drawings').setAttribute('aria-pressed', stage === 'drawing' || onion.mode === 'drawings');
    controls.get('onion-frames').disabled = stage === 'drawing';
    for (const [route, [group]] of Object.entries(routes)) controls.get(`show-${route}`).setAttribute('aria-pressed', H.view[group] === route);
  }

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.repeat || openMenu || document.querySelector('dialog[open]') || event.target.closest(editable)) return;
    const { altKey: alt, shiftKey: shift, metaKey: meta, ctrlKey: ctrl, key, code } = event;
    let command;
    if ((meta || ctrl) && !alt) {
      if (code === 'KeyS' && !shift) command = 'save-scene';
      if (code === 'KeyZ') command = shift ? 'redo' : 'undo';
      if (code === 'KeyY' && shift) command = 'export-images';
    } else if (alt && !meta && !ctrl) {
      command = (shift ? { KeyD: 'duplicate-drawing', KeyR: 'create-drawing' } : {
        KeyB: 'brush', KeyS: 'select-tool', Slash: 'pencil', KeyE: 'eraser', KeyI: 'paint', KeyO: 'toggle-onion',
      })[code];
    } else if (!alt && !meta && !ctrl) {
      if (!shift) command = { F5: 'extend-exposure', F6: 'add-key', F7: 'delete-key', ',': 'previous-frame', '.': 'next-frame' }[key];
      if (shift && key === 'Enter') command = H.view.playing ? 'stop' : 'play';
      if (shift && code === 'KeyM') command = 'reset-camera';
    }
    if (!command || controls.get(command).disabled) return;
    event.preventDefault();
    H.command(command);
  });

  H.subscribe(render);
  render();

  document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(location.search);
    if (!window.StudioApp || window.parent === window || params.get('studio') !== '1' || !params.get('instance')) return;
    document.documentElement.dataset.studioHosted = '';
    window.StudioApp.connect({
      id: 'onion-view',
      onState({ active, visible }) {
        if (!active || !visible) {
          H.command('pause-output-playback');
          H.command('pause-library-preview');
        }
      },
    });
  }, { once: true });
})();
