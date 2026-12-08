(() => {
  'use strict';

  const app = window.TypeProof;
  const byId = id => document.getElementById(id);
  const root = byId('type-proof');
  const menus = byId('workspace-menus');
  const documents = byId('workspace-documents');
  const documentName = byId('workspace-document-name');
  const modeStrip = byId('workspace-mode-strip');
  const modes = byId('workspace-modes');
  const view = byId('workspace-view');
  const dock = byId('workspace-dock');
  const dockContent = byId('workspace-panel-content');
  const panelButtons = byId('workspace-panel-buttons');
  const toggleDock = byId('workspace-toggle-dock');
  const hideDock = byId('workspace-hide-dock');
  const notice = byId('workspace-notice');
  const storyLine = byId('workspace-story');
  const menuNames = ['File', 'Edit', 'Type', 'Notes', 'Changes', 'View', 'Window'];
  const panelOrder = ['assignments', 'character', 'notes', 'changes'];
  const commandList = new Map();
  const panels = new Map();
  const panelControls = new Map();
  const renderers = new Set();
  const docControls = new Map();
  const menuControls = new Map();
  let viewController;
  let chosenPanel = null;
  let dockExpanded;
  let drawnPanel = null;
  let openMenu = null;
  let lastViewFocus = false;
  const focusedContexts = new WeakSet();
  let resumeOnNavigation = null;
  let pointerFromPanelField = false;
  let started = false;
  let foreground = true;

  const hosts = Object.freeze({ view, dock, status:byId('workspace-status'), tools:byId('workspace-tools') });
  const model = app.createModel({
    beforeNavigate() {
      lastViewFocus = view.contains(document.activeElement);
      if (model.activeDocument) viewController?.capture?.(view, model);
    },
    changed(reason, rebuild = true) {
      if (!started) return;
      if (rebuild) render(reason);
      else renderChrome();
    },
  });

  const resolve = value => typeof value === 'function' ? value(model) : value;
  const enabled = command => !!command && (command.enabled === undefined || !!resolve(command.enabled));
  const commandLabel = command => resolve(command.label);
  const announce = message => { notice.textContent = message; };

  const commands = {
    register(id, command) { commandList.set(id, command); },
    run(id, ...args) {
      const command = commandList.get(id);
      if (!foreground || !enabled(command)) return false;
      return command.run(...args);
    },
  };

  function button(label, className) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = className;
    element.textContent = label;
    return element;
  }

  function icon(element, name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#icon-${name}`);
    svg.append(use);
    element.append(svg);
  }

  function setPressed(element, pressed) {
    element.setAttribute('aria-expanded', String(pressed));
  }

  function navigateFromControl(event, navigate) {
    const previous = resumeOnNavigation;
    resumeOnNavigation = event.detail > 0 && !pointerFromPanelField;
    try { return navigate(); }
    finally { resumeOnNavigation = previous; }
  }

  function addDocumentTab(doc) {
    const item = document.createElement('div');
    item.className = 'workspace-document-tab';
    item.setAttribute('role', 'presentation');
    const tab = button('', 'workspace-doc-label');
    tab.id = `document-${doc.id}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'workspace-document');
    icon(tab, 'page');
    const text = document.createElement('span');
    tab.append(text);
    tab.addEventListener('click', event => navigateFromControl(event, () => model.activateDocument(doc.id)));
    const close = button('', 'workspace-doc-close workspace-icon-button');
    icon(close, 'close');
    close.setAttribute('aria-label', `Close ${doc.title}`);
    close.title = `Close ${doc.title}`;
    close.addEventListener('click', () => closeTab(doc.id));
    item.append(tab, close);
    documents.append(item);
    const controls = { item, tab, text, close };
    docControls.set(doc.id, controls);
    return controls;
  }

  function closeTab(id) {
    const { item } = docControls.get(id);
    const hadFocus = item.contains(document.activeElement);
    const restore = () => {
      if (hadFocus && !item.isConnected && document.activeElement === document.body) {
        (docControls.get(model.activeDocument?.id)?.tab ?? menuControls.get('File').trigger).focus({ preventScroll:true });
      }
    };
    const result = commands.run('file.close', id);
    if (result instanceof Promise) result.then(restore);
    else restore();
  }

  function renderChrome() {
    const doc = model.activeDocument;
    const story = model.activeStory;
    documents.hidden = !doc;
    documentName.hidden = !doc || model.documents.length < 2;
    documentName.textContent = documentName.title = doc?.title ?? '';
    modeStrip.hidden = !doc;
    storyLine.textContent = story ? `${story.title}  ·  ${model.canEdit() ? 'Checked out' : 'Read only'}` : '';
    for (const [id, controls] of docControls) {
      if (model.documents.some(document => document.id === id)) continue;
      controls.item.remove();
      docControls.delete(id);
    }
    for (const document of model.documents) {
      const { item, tab, text, close } = docControls.get(document.id) ?? addDocumentTab(document);
      const active = document === doc;
      const dirty = document.stories.some(entry => entry.dirty);
      item.classList.toggle('is-active', active);
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
      tab.setAttribute('aria-label', dirty ? `${document.title}, unsaved changes` : document.title);
      text.textContent = `${document.title}${dirty ? ' *' : ''}`;
      close.setAttribute('aria-label', `Close ${document.title}`);
      close.title = `Close ${document.title}`;
      close.hidden = !commandList.has('file.close');
      close.tabIndex = active ? 0 : -1;
      if (active) byId('workspace-document').setAttribute('aria-labelledby', tab.id);
    }
    const documentPanel = byId('workspace-document');
    if (doc) documentPanel.setAttribute('role', 'tabpanel');
    else {
      documentPanel.removeAttribute('role');
      documentPanel.removeAttribute('aria-labelledby');
    }
    for (const tab of modes.children) {
      const active = tab.dataset.view === model.view;
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
    }
    if (doc) {
      view.setAttribute('role', 'tabpanel');
      view.setAttribute('aria-labelledby', `mode-${model.view}`);
    } else {
      view.removeAttribute('role');
      view.removeAttribute('aria-labelledby');
    }
    for (const control of root.querySelectorAll('.workspace-utility [data-command]')) {
      const command = commandList.get(control.dataset.command);
      const label = command && commandLabel(command);
      control.disabled = !enabled(command);
      if (label) {
        control.setAttribute('aria-label', label);
        control.title = [label, resolve(command.shortcut)].filter(Boolean).join('  ·  ');
      }
    }
  }

  function registerPanel(id, panel) { panels.set(id, panel); }

  function renderDock(reason) {
    const hasDoc = !!model.activeDocument;
    if (hasDoc && dockExpanded === undefined) dockExpanded = !matchMedia('(max-width: 720px)').matches;
    let shown = false;
    for (const [id, element] of panelControls) {
      const panel = panels.get(id);
      const available = panel.enabled === undefined || !!resolve(panel.enabled);
      element.hidden = !available;
      const active = !!dockExpanded && id === chosenPanel && available;
      setPressed(element, active);
      shown ||= active;
    }
    root.classList.toggle('workspace-dock-open', shown);
    dock.hidden = !shown;
    setPressed(toggleDock, shown);
    const toggleLabel = shown ? 'Collapse panels' : 'Expand panels';
    toggleDock.setAttribute('aria-label', toggleLabel);
    toggleDock.title = toggleLabel;
    toggleDock.disabled = ![...panelControls.values()].some(control => !control.hidden);
    if (!shown) return;
    if (drawnPanel !== chosenPanel) {
      dockContent.replaceChildren();
      drawnPanel = chosenPanel;
    }
    const panel = panels.get(chosenPanel);
    byId('workspace-dock-title').textContent = resolve(panel.label);
    dock.setAttribute('aria-labelledby', 'workspace-dock-title');
    panel.render(dockContent, model, reason);
  }

  function openPanel(id, { focus = false } = {}) {
    if (!panels.has(id) || panelControls.get(id)?.hidden) return false;
    chosenPanel = id;
    dockExpanded = true;
    if (started) renderDock('panel');
    if (focus) dockContent.querySelector('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')?.focus();
    return true;
  }

  function collapsePanel(restoreFocus) {
    dockExpanded = false;
    renderDock('panel');
    if (restoreFocus) (panelControls.get(chosenPanel) ?? toggleDock).focus({ preventScroll:true });
  }

  function render(reason = 'refresh', { capture = true } = {}) {
    if (!started) return;
    const navigation = reason === 'navigation';
    const context = model.context;
    const focused = navigation
      ? resumeOnNavigation === null
        ? lastViewFocus
        : !!(resumeOnNavigation && context && (focusedContexts.has(context) || context.focus))
      : view.contains(document.activeElement);
    if (!navigation && capture && model.activeDocument) viewController?.capture?.(view, model);
    const resumePanel = navigation && focused && context?.focus === 'draft-panel' &&
      [...panels].find(([, panel]) => panel.hasResumeTarget?.(context.draftFocus?.id));
    if (resumePanel) {
      chosenPanel = resumePanel[0];
      dockExpanded = true;
    }
    const revealEditor = navigation && focused && !resumePanel && !dock.hidden && getComputedStyle(dock).position === 'absolute';
    if (revealEditor) dockExpanded = false;
    renderChrome();
    if (model.activeDocument) viewController?.render(view, model, reason);
    else {
      view.replaceChildren();
      hosts.status.replaceChildren();
      hosts.tools.replaceChildren();
    }
    renderDock(reason);
    for (const callback of renderers) callback(model, reason);
    if (model.activeDocument) viewController?.restore?.(view, model, reason, { reason, focus:focused, reveal:revealEditor });
  }

  function closeMenu(restoreFocus = false) {
    if (!openMenu) return;
    const { trigger, popup } = openMenu;
    openMenu = null;
    popup.hidden = true;
    setPressed(trigger, false);
    if (restoreFocus) trigger.focus({ preventScroll:true });
  }

  function menuItems(menu) {
    return [...menu.popup.querySelectorAll('[role^="menuitem"]')];
  }

  function showMenu(menu, focus = 0) {
    closeMenu();
    menu.popup.replaceChildren();
    for (const [id, command] of commandList) {
      if (command.menu !== menu.name || (command.hidden !== undefined && resolve(command.hidden))) continue;
      const item = button('', 'workspace-menu-item');
      item.dataset.command = id;
      item.tabIndex = -1;
      const checkable = command.checked !== undefined;
      const checked = checkable && !!resolve(command.checked);
      item.setAttribute('role', checkable ? 'menuitemcheckbox' : 'menuitem');
      if (checkable) item.setAttribute('aria-checked', String(checked));
      item.setAttribute('aria-disabled', String(!enabled(command)));
      const mark = document.createElement('span');
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = checked ? '✓' : '';
      const label = document.createElement('span');
      label.textContent = commandLabel(command);
      const shortcut = document.createElement('kbd');
      shortcut.textContent = resolve(command.shortcut) ?? '';
      item.append(mark, label, shortcut);
      menu.popup.append(item);
    }
    if (!menu.popup.childElementCount) return;
    activateMenuTrigger(menu.trigger);
    menu.popup.hidden = false;
    setPressed(menu.trigger, true);
    openMenu = menu;
    const maxLeft = root.clientWidth - menu.popup.offsetWidth - 4;
    menu.popup.style.insetInlineStart = `${Math.max(4, Math.min(menu.trigger.offsetLeft, maxLeft))}px`;
    menuItems(menu).at(focus)?.focus({ preventScroll:true });
  }

  function activateMenuTrigger(trigger) {
    for (const menu of menuControls.values()) menu.trigger.tabIndex = menu.trigger === trigger ? 0 : -1;
  }

  function buildMenus() {
    for (const name of menuNames) {
      const trigger = button(name, 'workspace-menu-trigger');
      const id = `workspace-menu-${name.toLowerCase()}`;
      trigger.id = `${id}-trigger`;
      trigger.setAttribute('role', 'menuitem');
      trigger.setAttribute('aria-haspopup', 'menu');
      trigger.setAttribute('aria-controls', id);
      setPressed(trigger, false);
      const popup = document.createElement('div');
      popup.id = id;
      popup.className = 'workspace-menu-popup';
      popup.setAttribute('role', 'menu');
      popup.setAttribute('aria-labelledby', trigger.id);
      popup.hidden = true;
      const menu = { name, trigger, popup };
      menuControls.set(name, menu);
      menus.append(trigger, popup);
      trigger.addEventListener('pointerenter', () => {
        if (openMenu && openMenu !== menu) showMenu(menu);
      });
      trigger.addEventListener('click', () => {
        if (openMenu === menu) closeMenu(true);
        else showMenu(menu);
      });
    }
    activateMenuTrigger(menuControls.get('File').trigger);
  }

  function menuKeydown(event) {
    const trigger = event.target.closest('.workspace-menu-trigger');
    const menu = trigger ? [...menuControls.values()].find(item => item.trigger === trigger) : openMenu;
    if (!menu) return;
    const { key } = event;
    if (key === 'Tab') {
      closeMenu(true);
      return;
    }
    if (key === 'Escape') closeMenu(true);
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const index = menuNames.indexOf(menu.name);
      const offset = key === 'ArrowLeft' ? -1 : 1;
      const next = menuControls.get(menuNames[(index + offset + menuNames.length) % menuNames.length]);
      if (openMenu) showMenu(next);
      else {
        activateMenuTrigger(next.trigger);
        next.trigger.focus();
      }
    } else if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      if (trigger) showMenu(menu, key === 'ArrowUp' || key === 'End' ? -1 : 0);
      else {
        const items = menuItems(menu);
        const index = items.indexOf(event.target);
        const next = key === 'Home' ? 0 : key === 'End' ? -1 : (index + (key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
        items.at(next)?.focus({ preventScroll:true });
      }
    } else return;
    event.preventDefault();
  }

  function tabKeydown(event) {
    const active = event.target.closest('[role="tab"]');
    if (!active) return;
    if (event.key === 'Delete' && event.currentTarget === documents) {
      const doc = model.documents.find(item => docControls.get(item.id).tab === active);
      closeTab(doc.id);
    } else {
      const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
      const index = tabs.indexOf(active);
      const offset = { ArrowLeft:-1, ArrowRight:1 }[event.key];
      const next = offset ? tabs[(index + offset + tabs.length) % tabs.length] : event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : null;
      if (!next) return;
      next.focus();
    }
    event.preventDefault();
  }

  function matchShortcut(event, shortcut) {
    const parts = shortcut.toLowerCase().split(/\s*\+\s*/);
    const key = parts.pop();
    const mod = parts.includes('mod');
    const ctrl = parts.includes('ctrl') || parts.includes('control');
    const meta = parts.includes('cmd') || parts.includes('meta');
    const shift = parts.includes('shift');
    const alt = parts.includes('alt') || parts.includes('option');
    return (mod ? (event.ctrlKey || event.metaKey) : event.ctrlKey === ctrl && event.metaKey === meta) &&
      event.altKey === alt && event.shiftKey === shift && event.key.toLowerCase() === key;
  }

  function bindControls() {
    root.addEventListener('pointerdown', () => {
      const focused = document.activeElement;
      pointerFromPanelField = dock.contains(focused) && !!focused.closest('input, textarea, select, [contenteditable]');
    }, true);
    root.addEventListener('click', event => {
      const control = event.target.closest('[data-command]');
      if (!control || control.getAttribute('aria-disabled') === 'true') return;
      if (menus.contains(control)) closeMenu(true);
      if (control.matches('[data-view]')) navigateFromControl(event, () => commands.run(control.dataset.command));
      else commands.run(control.dataset.command);
    });
    menus.addEventListener('keydown', menuKeydown);
    documents.addEventListener('keydown', tabKeydown);
    modes.addEventListener('keydown', tabKeydown);
    view.addEventListener('focusin', () => {
      if (model.context) focusedContexts.add(model.context);
    });
    document.addEventListener('pointerdown', event => {
      if (!menus.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.isComposing || !foreground || document.querySelector('dialog[open]')) return;
      if (event.key === 'F10') {
        closeMenu();
        menuControls.get('File').trigger.focus();
        event.preventDefault();
        return;
      }
      for (const [id, command] of commandList) {
        const shortcut = resolve(command.shortcut);
        if (!shortcut || !matchShortcut(event, shortcut)) continue;
        const historyCommand = id === 'edit.undo' || id === 'edit.redo';
        const inEditor = view.contains(event.target);
        if (historyCommand && !inEditor && event.target.closest('input, textarea, [contenteditable="true"]')) continue;
        if (!enabled(command) && !(historyCommand && inEditor) && id !== 'file.open' && id !== 'file.save') continue;
        event.preventDefault();
        commands.run(id);
        return;
      }
    });
    toggleDock.addEventListener('click', () => {
      if (!dock.hidden) collapsePanel(false);
      else if (!openPanel(chosenPanel)) openPanel([...panels.keys()].find(id => !panelControls.get(id).hidden));
    });
    hideDock.addEventListener('click', () => collapsePanel(true));
  }

  function buildPanels() {
    const ids = [...panelOrder.filter(id => panels.has(id)), ...[...panels.keys()].filter(id => !panelOrder.includes(id))];
    chosenPanel = ids[0] ?? null;
    for (const id of ids) {
      const { label, icon:panelIcon = id } = panels.get(id);
      const name = resolve(label);
      const control = button('', 'workspace-panel-button workspace-icon-button');
      control.dataset.panel = id;
      control.setAttribute('aria-label', name);
      control.title = name;
      control.setAttribute('aria-controls', 'workspace-dock');
      if (byId(`icon-${panelIcon}`)) icon(control, panelIcon);
      else control.textContent = name.slice(0, 2);
      control.addEventListener('click', () => {
        if (!dock.hidden && chosenPanel === id) collapsePanel(false);
        else openPanel(id);
      });
      panelControls.set(id, control);
      panelButtons.append(control);
      const key = `window.${id}`;
      if (!commandList.has(key)) commands.register(key, {
        menu:'Window', label, checked:() => !dock.hidden && chosenPanel === id,
        enabled:() => !control.hidden,
        run:() => !dock.hidden && chosenPanel === id ? collapsePanel(false) : openPanel(id, { focus:true }),
      });
    }
  }

  for (const direction of ['undo', 'redo']) {
    const name = direction === 'undo' ? 'Undo' : 'Redo';
    const entry = () => model[`${direction}Entry`];
    commands.register(`edit.${direction}`, {
      menu:'Edit', label:() => entry() ? `${name} ${entry().label}` : name,
      shortcut:direction === 'undo' ? 'Mod+Z' : 'Mod+Shift+Z', enabled:() => !!entry(),
      run() {
        const result = model[direction]();
        if (result) {
          const story = model.activeDocument.stories.find(item => item.id === result.storyId);
          announce(`${name}: ${result.label} — ${story.title}`);
        }
        return result;
      },
    });
  }
  for (const [id, label] of [['galley','Galley'], ['story','Story'], ['layout','Layout']]) {
    commands.register(`view.${id}`, {
      menu:'View', label, checked:() => model.view === id, enabled:() => !!model.activeDocument,
      run:() => model.setView(id),
    });
  }

  function download(filename, content, mime = 'text/plain') {
    const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type:mime }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function connectStudio() {
    if (window.parent === window) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('studio') !== '1' || !params.get('instance')) return;
    const bridge = document.createElement('script');
    bridge.src = '../../studio/app-bridge.js';
    bridge.addEventListener('load', () => {
      window.StudioApp?.connect({
        id:'type-proof',
        onState({ active, visible }) {
          foreground = active && visible;
          if (!foreground) closeMenu();
        },
      });
    }, { once:true });
    document.head.append(bridge);
  }

  Object.assign(app, {
    model, commands, hosts, render, announce, registerPanel, openPanel, download,
    navigateFromControl,
    setTextHandler:model.setTextHandler,
    registerView(controller) { viewController = controller; },
    onRender(callback) { renderers.add(callback); return () => renderers.delete(callback); },
    boot() {
      if (started) return;
      buildMenus();
      buildPanels();
      bindControls();
      started = true;
      render('boot', { capture:false });
      connectStudio();
    },
  });
})();
