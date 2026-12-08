(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const menuBar = byId('sprite-menus');
  const triggers = Array.from(menuBar.querySelectorAll('[data-menu]'));
  const overlay = byId('sprite-menu-overlay');
  const workspace = byId('workspace');
  const homeView = byId('home');
  const tabs = byId('tabs');
  const info = byId('sprite-info');
  const preferences = byId('sprite-preferences');
  const prefQuery = byId('sprite-pref-query');
  const prefHover = byId('sprite-pref-hover');
  const prefSections = [...preferences.querySelectorAll('[data-pref-section]')];
  const prefControls = [...preferences.querySelectorAll('[data-pref-command]')];
  const areas = { files: SpriteFiles, editor: SpriteEditor, motion: SpriteMotion };
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const nativeOnly = {
    scripts: 'Runs native Lua scripts; not available in this browser study.',
    exit: 'Close the window in Pearl.',
    fullScreen: 'Use the window controls in Pearl.',
    release: 'External content is not loaded in the offline reference.',
    license: 'Licensing applies to the installed Aseprite app.'
  };

  // Menus and accelerators share the same command records. Native defaults:
  // https://github.com/aseprite/aseprite/blob/v1.3.18.6/data/gui.xml
  const command = (area, id, keys = [], options = {}) => ({ area, id, label: id, keys, ...options });
  const file = (id, keys, options) => command('files', id, keys, options);
  const edit = (id, keys, options) => command('editor', id, keys, options);
  const motion = (id, keys, options) => command('motion', id, keys, options);
  const local = (id, keys) => command('shell', id, keys);
  const branch = (label, children) => ({ label, children });
  const held = (label, reason) => ({ label, reason });
  const global = { app: true };
  const checked = { toggle: true };
  const menus = {
    File: [
      file('New', ['Mod+n'], { ...global, label: 'New…' }), file('Open', ['Mod+o'], { ...global, label: 'Open…' }),
      branch('Open Recent', [
        file('Reopen Closed File', ['Mod+Shift+t'], global),
        () => Sprite.state.recent.map(({ id, name }) => ({ label: name, perform: () => Sprite.openRecent(id) })),
        null, file('Open Recent', [], { ...global, label: 'Recent Files…' })
      ]),
      null, file('Save', ['Mod+s']), file('Save As', ['Mod+Shift+s'], { label: 'Save As…' }),
      file('Close', ['Mod+w']), file('Close All', ['Mod+Shift+w'], global), null,
      branch('Export', [file('Export As', ['Mod+Alt+Shift+s'], { label: 'Export As…' }), file('Export Sprite Sheet', ['Mod+e'])]),
      branch('Import', [held('Import Sprite Sheet', 'Open can import a PNG as one frame. Sheet slicing is not part of this study.')]),
      file('Recover Files', [], global), null, held('Scripts', nativeOnly.scripts), held('Exit', nativeOnly.exit)
    ],
    Edit: [
      edit('Undo', ['Mod+z']), edit('Redo', ['Mod+y', 'Mod+Shift+z']), null,
      edit('Cut', ['Mod+x', 'Shift+Delete']), edit('Copy', ['Mod+c', 'Mod+Insert']),
      edit('Copy Merged', ['Mod+Shift+c']), edit('Paste', ['Mod+v', 'Shift+Insert']),
      edit('Clear', ['Delete', 'Backspace'], { label: 'Delete' }), null,
      edit('Fill', ['f']), edit('Stroke', ['s']), null,
      edit('Flip Horizontal', ['Shift+h']), edit('Flip Vertical', ['Shift+v']),
      edit('Transform', [], { focus: 'sprite' }), null,
      local('Keyboard Shortcuts…', ['Mod+Alt+Shift+k']),
      local('Preferences…', mac ? ['Mod+,', 'Mod+k'] : ['Mod+k'])
    ],
    Sprite: [
      edit('Sprite Properties', [], { label: 'Properties…' }), null,
      edit('Sprite Size', ['Mod+Alt+i'], { label: 'Sprite Size…' }), edit('Canvas Size', ['c'], { label: 'Canvas Size…' }),
      branch('Rotate Canvas', [edit('Rotate 90° CW', [], { label: '90° CW' }), edit('Rotate 90° CCW', [], { label: '90° CCW' })]),
      null, edit('Trim')
    ],
    Layer: [
      motion('Layer Properties', ['Shift+p'], { label: 'Properties…' }),
      motion('Toggle Layer Visibility', ['Shift+x'], { ...checked, label: 'Visible' }),
      motion('Toggle Layer Lock', [], { label: 'Lock Layers' }),
      motion('Toggle Layer Group', ['Shift+e'], { ...checked, label: 'Open Group' }), null,
      branch('New…', [
        motion('New Layer', ['Shift+n']), motion('New Layer Group', ['Alt+Shift+n'], { label: 'New Group' }),
        motion('New Tilemap Layer')
      ]),
      motion('Remove Layer', [], { label: 'Delete Layer' })
    ],
    Frame: [
      motion('Frame Properties', ['p'], { label: 'Frame Properties…' }), motion('Cel Properties', [], { label: 'Cel Properties…' }), null,
      motion('New Frame', ['Alt+n']), motion('New Empty Frame', ['Alt+b']),
      motion('Duplicate Cel', ['Alt+d'], { label: 'Duplicate Cel(s)' }),
      motion('Duplicate Linked Cel', ['Alt+m', 'Alt+Shift+d'], { label: 'Duplicate Linked Cel(s)' }),
      motion('Remove Frame', ['Alt+c'], { label: 'Delete Frame' }),
      branch('Cel', [motion('Clear Cel'), motion('Unlink Cel')]), null,
      branch('Playback', [motion('Play Animation', ['Enter'], checked), motion('Play Preview', ['Shift+Enter'], checked)]),
      branch('Tags', [motion('Tag Properties', [], { label: 'Tag Properties…' }), motion('New Tag'), motion('Remove Tag', [], { label: 'Delete Tag' })]),
      branch('Jump to', [motion('First Frame', ['Home']), motion('Previous Frame', ['ArrowLeft']),
        motion('Next Frame', ['ArrowRight']), motion('Last Frame', ['End'])])
    ],
    Select: [
      edit('Select All', ['Mod+a'], { label: 'All' }), edit('Select Content'), edit('Deselect', ['Mod+d']),
      edit('Reselect', ['Mod+Shift+d']), edit('Invert Selection', ['Mod+Shift+i'], { label: 'Inverse' })
    ],
    View: [
      branch('Show', [edit('Grid', ['Mod+Quote'], checked), edit('Pixel Grid', ['Mod+Shift+Quote'], checked)]),
      branch('Grid', [edit('Snap to Grid', ['Shift+s'], checked)]),
      branch('Zoom', [edit('Zoom In', ['Mod+=', 'Mod+Shift+=', 'Mod++']), edit('Zoom Out', ['Mod+-']),
        edit('Actual Size', ['1']), edit('Fit Screen', ['Mod+0'], { label: 'Fit on Screen' }), edit('Center Sprite', ['Shift+z'])]),
      null, motion('Loop Tag', [], { label: 'Set Loop Section' }),
      motion('Onion Skin', ['F3'], { ...checked, label: 'Show Onion Skin' }), motion('Onion Skin Settings', [], { label: 'Onion Skin Settings…' }), null,
      motion('Timeline', [], checked), motion('Preview', ['F7'], checked),
      held('Full Screen Mode', nativeOnly.fullScreen), file('Home', [], global)
    ],
    Help: [local('Quick Reference'), held('Documentation', nativeOnly.release), held('Release Notes', nativeOnly.release),
      held('Enter License', nativeOnly.license), null, local('About')]
  };

  function* actions(entries) {
    for (const entry of entries) {
      if (entry?.children) yield* actions(entry.children);
      else if (entry?.area) yield entry;
    }
  }

  function* displayed(entries) {
    for (const entry of entries) {
      if (typeof entry === 'function') yield* entry();
      else yield entry;
    }
  }

  const shortcut = new Map();
  const commands = new Map();
  for (const action of actions(Object.values(menus).flat())) {
    commands.set(action.id, action);
    for (const key of action.keys) shortcut.set(key, action);
  }
  const menuAccelerators = new Map('feslrtvh'.split('').map((key, index) => [`Alt+${key}`, triggers[index]]));
  const localCommands = {
    'Keyboard Shortcuts…': () => showKeys('Keyboard Shortcuts'),
    'Preferences…': openPreferences,
    'Quick Reference': () => showKeys('Quick Reference'),
    About: () => showInfo('About Sprite Proof', [
      'An offline HTML, CSS and JavaScript study of Aseprite 1.3.18.6 Light.',
      'Aseprite is made by Igara Studio. This study is not the native application.'
    ])
  };

  function getHandler(action) {
    if (action.perform) return action.perform;
    return action.area === 'shell' ? localCommands[action.id] : areas[action.area]?.commands[action.id];
  }

  function heldReason(action) {
    return action.reason || areas[action.area]?.heldReason?.(action.id);
  }

  function enabled(action) {
    if (!getHandler(action) || heldReason(action)) return false;
    if (action.perform || action.area === 'shell') return true;
    if (!action.app && !Sprite.doc()) return false;
    return areas[action.area].available?.(action.id) ?? true;
  }

  function run(action) {
    if (!enabled(action)) return false;
    getHandler(action)();
    if (action.focus) byId(action.focus).focus({ preventScroll: true });
    return true;
  }

  function keyLabel(key) {
    const translated = { Mod: mac ? '⌘' : 'Ctrl', Alt: mac ? '⌥' : 'Alt', Shift: mac ? '⇧' : 'Shift',
      Quote: "'", ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
    return key.replace(/Mod|Alt|Shift|Quote|Arrow(?:Left|Right|Up|Down)|[a-z]+/g,
      (part) => translated[part] ?? (part.length === 1 ? part.toUpperCase() : part))
      .replace(mac ? /([⌘⌥⇧])\+/g : /$^/, '$1');
  }

  function showInfo(title, paragraphs) {
    byId('sprite-info-title').textContent = title;
    byId('sprite-info-content').replaceChildren(...paragraphs.map((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    }));
    info.showModal();
  }

  function showKeys(title) {
    showInfo(title, [
      'On the focused canvas, arrows move the pixel cursor and Space paints. Escape cancels a provisional edit.',
      'Tab moves focus in this study; use View → Timeline to toggle the timeline. F2 opens Layer Properties in the editor or handles a loop section in the timeline.',
      'Use Layer → New… → New Tilemap Layer to create a tilemap. With that layer selected, use the tool options to switch tile and tileset modes.',
      'Browser-owned shortcuts may be unavailable. Open the same command from the application menu.'
    ]);
    const list = document.createElement('dl');
    list.className = 'sprite-key-list';
    for (const [label, key] of [['New', 'Mod+n'], ['Save', 'Mod+s'], ['Undo', 'Mod+z'], ['Redo', 'Mod+Shift+z'],
      ['Pencil', 'b'], ['Eraser', 'e'], ['Eyedropper', 'i'], ['Paint Bucket', 'g'], ['100% zoom', '1'],
      ['Play Animation', 'Enter'], ['Play Preview', 'Shift+Enter'], ['Onion Skin', 'F3'], ['Preview', 'F7']]) {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const binding = document.createElement('dd');
      term.textContent = label;
      binding.textContent = keyLabel(key);
      row.append(term, binding);
      list.append(row);
    }
    byId('sprite-info-content').append(list);
  }

  function refreshPreferences() {
    for (const control of prefControls) {
      const action = commands.get(control.dataset.prefCommand);
      control.disabled = !enabled(action);
      control.checked = !control.disabled && areas[action.area].checked(action.id);
    }
    byId('sprite-pref-scope').textContent = Sprite.doc()
      ? 'Grid, editor and timeline options apply to the front sprite. Changes take effect immediately.'
      : 'Open a sprite to change its grid, editor and timeline options.';
  }

  function filterPreferences() {
    const query = prefQuery.value.trim().toLowerCase();
    let found = false;
    for (const section of prefSections) {
      const heading = section.querySelector('legend').textContent.toLowerCase();
      const items = section.querySelectorAll('label, p');
      let matches = false;
      for (const item of items) {
        item.hidden = !`${heading} ${item.textContent.toLowerCase()}`.includes(query);
        matches ||= !item.hidden;
      }
      section.hidden = !matches;
      found ||= matches;
    }
    byId('sprite-pref-empty').hidden = found;
  }

  function openPreferences() {
    prefQuery.value = '';
    filterPreferences();
    refreshPreferences();
    preferences.showModal();
  }

  prefQuery.addEventListener('input', filterPreferences);
  for (const control of prefControls) {
    control.addEventListener('change', () => {
      run(commands.get(control.dataset.prefCommand));
      refreshPreferences();
    });
  }

  let top = null;
  let returnFocus = null;
  let pointerOrigin = null;
  const popups = [];

  function trimPopups(count) {
    while (popups.length > count) {
      const { popup, anchor } = popups.pop();
      anchor.setAttribute('aria-expanded', 'false');
      popup.remove();
    }
  }

  function closeMenus(restore = false, toTrigger = false) {
    if (!top) return;
    const target = toTrigger ? top : returnFocus || top;
    trimPopups(0);
    top = null;
    returnFocus = null;
    if (restore && target.isConnected && !target.closest('[hidden]')) target.focus({ preventScroll: true });
  }

  function roveTrigger(trigger) {
    for (const button of triggers) button.tabIndex = button === trigger ? 0 : -1;
  }

  function openMenu(trigger, last = false, origin = document.activeElement) {
    if (!top) returnFocus = origin;
    trimPopups(0);
    top = trigger;
    roveTrigger(trigger);
    openPopup(trigger, menus[trigger.dataset.menu], 0, last);
  }

  function openPopup(anchor, entries, depth, last = false) {
    trimPopups(depth);
    const popup = document.createElement('div');
    popup.className = 'sprite-menu-popup';
    popup.setAttribute('role', 'menu');
    popup.setAttribute('aria-label', anchor.dataset.menu ?? anchor.dataset.label);
    const buttons = [];
    for (const entry of displayed(entries)) {
      if (!entry) {
        const separator = document.createElement('div');
        separator.setAttribute('role', 'separator');
        popup.append(separator);
        continue;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.dataset.label = entry.label;
      button.setAttribute('role', entry.toggle ? 'menuitemcheckbox' : 'menuitem');
      const mark = document.createElement('span');
      mark.className = 'sprite-menu-mark';
      mark.setAttribute('aria-hidden', 'true');
      if (entry.toggle) {
        const active = Boolean(Sprite.doc() && areas[entry.area].checked?.(entry.id));
        button.setAttribute('aria-checked', String(active));
        if (active) mark.textContent = '✓';
      }
      const label = document.createElement('span');
      label.textContent = entry.label;
      const explanation = heldReason(entry);
      if (explanation) {
        const reason = document.createElement('small');
        reason.className = 'sprite-menu-reason';
        reason.textContent = explanation;
        label.append(reason);
      }
      const binding = document.createElement('kbd');
      if (entry.children) {
        button.setAttribute('aria-haspopup', 'menu');
        button.setAttribute('aria-expanded', 'false');
        binding.textContent = '▸';
      } else {
        if (!enabled(entry)) button.setAttribute('aria-disabled', 'true');
        if (entry.keys?.length) binding.textContent = keyLabel(entry.keys[0]);
      }
      binding.setAttribute('aria-hidden', 'true');
      button.append(mark, label, binding);
      button.addEventListener('click', () => {
        if (entry.children) openPopup(button, entry.children, depth + 1);
        else if (enabled(entry)) {
          closeMenus(true);
          run(entry);
        }
      });
      buttons.push({ button, entry });
      popup.append(button);
    }
    overlay.append(popup);
    popups.push({ popup, anchor, buttons });
    anchor.setAttribute('aria-expanded', 'true');
    const rect = anchor.getBoundingClientRect();
    const width = popup.offsetWidth;
    const topEdge = depth ? rect.top : rect.bottom;
    const maxHeight = Math.max(40, window.innerHeight - 8);
    popup.style.maxBlockSize = `${maxHeight}px`;
    const x = depth && rect.right + width > window.innerWidth - 4 ? rect.left - width : depth ? rect.right : rect.left;
    popup.style.left = `${Math.max(4, Math.min(x, window.innerWidth - width - 4))}px`;
    popup.style.top = `${Math.max(4, Math.min(topEdge, window.innerHeight - popup.offsetHeight - 4))}px`;
    buttons[last ? buttons.length - 1 : 0]?.button.focus();
  }

  for (const trigger of triggers) {
    trigger.addEventListener('pointerenter', (event) => {
      if (prefHover.checked && event.pointerType === 'mouse' && top && top !== trigger) openMenu(trigger);
    });
    trigger.addEventListener('click', () => {
      if (top === trigger) closeMenus(true, true);
      else openMenu(trigger, false, pointerOrigin || document.activeElement);
      pointerOrigin = null;
    });
  }

  function moveTop(trigger, delta, open) {
    const next = triggers[(triggers.indexOf(trigger) + delta + triggers.length) % triggers.length];
    if (open) openMenu(next);
    else {
      roveTrigger(next);
      next.focus();
    }
  }

  function menuKey(event) {
    const trigger = event.target.closest('[data-menu]');
    const key = event.key;
    if (!top) {
      if (!trigger) return false;
      if (key === 'ArrowLeft' || key === 'ArrowRight') moveTop(trigger, key === 'ArrowLeft' ? -1 : 1, false);
      else if (key === 'ArrowDown' || key === 'ArrowUp') openMenu(trigger, key === 'ArrowUp');
      else return false;
      return true;
    }
    if (key === 'Tab') {
      closeMenus(true, true);
      return false;
    }
    const depth = popups.findIndex(({ popup }) => popup.contains(event.target));
    if (key === 'Escape') {
      if (depth > 0) {
        const { anchor } = popups[depth];
        trimPopups(depth);
        anchor.focus();
      } else closeMenus(true, true);
      return true;
    }
    if (depth < 0) return false;
    const { buttons, anchor } = popups[depth];
    const index = buttons.findIndex(({ button }) => button === event.target);
    if (index < 0) return false;
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      trimPopups(depth + 1);
      const next = key === 'Home' ? 0 : key === 'End' ? buttons.length - 1 :
        (index + (key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].button.focus();
    } else if (key === 'ArrowRight') {
      const { button, entry } = buttons[index];
      if (entry.children) openPopup(button, entry.children, depth + 1);
      else moveTop(top, 1, true);
    } else if (key === 'ArrowLeft') {
      if (depth === 0) moveTop(top, -1, true);
      else {
        trimPopups(depth);
        anchor.focus();
      }
    } else return false;
    return true;
  }

  document.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-menu]')) pointerOrigin = document.activeElement;
    if (top && !menuBar.contains(event.target)) closeMenus();
  });
  window.addEventListener('resize', () => closeMenus(true, true));

  function shortcutKey(event) {
    if (mac ? event.ctrlKey : event.metaKey) return '';
    const mod = mac ? event.metaKey : event.ctrlKey;
    let key = event.key;
    if (event.altKey && /^Key[A-Z]$/.test(event.code)) key = event.code.at(-1);
    else if (event.code === 'Quote') key = 'Quote';
    else if (event.code === 'Equal' && mod) key = '=';
    if (/^[A-Z]$/.test(key)) key = key.toLowerCase();
    return `${mod ? 'Mod+' : ''}${event.altKey ? 'Alt+' : ''}${event.shiftKey ? 'Shift+' : ''}${key}`;
  }

  function switchTab(direction) {
    const ordered = [...tabs.querySelectorAll('[role="tab"]')];
    if (ordered.length < 2) return false;
    const current = ordered.indexOf(selectedTab());
    ordered[(current + direction + ordered.length) % ordered.length].click();
    return true;
  }

  let hostActive = true;
  document.addEventListener('keydown', (event) => {
    if (!hostActive || event.defaultPrevented || event.isComposing || !(event.target instanceof Element)) return;
    const target = event.target;
    if (document.querySelector('dialog:modal') || target.closest('dialog, [role="dialog"], input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    const key = shortcutKey(event);
    let handled = false;
    const accelerator = menuAccelerators.get(key);
    if (accelerator) {
      if (top === accelerator) closeMenus(true, true);
      else openMenu(accelerator);
      handled = true;
    } else if (menuKey(event)) handled = true;
    else if (!top && event.ctrlKey && !event.metaKey && !event.altKey && event.key === 'Tab') {
      handled = switchTab(event.shiftKey ? -1 : 1);
    } else if (!top && event.key !== 'Tab' && !target.closest('[role="menu"]')) {
      const buttonKey = ['Enter', ' '].includes(event.key) && target.closest('button, a[href], summary, [role="button"], [role="tab"]');
      const focusedTimeline = target.closest('#timeline');
      if (buttonKey && !event.shiftKey) return;
      if (Sprite.doc() && areas.editor.keydown(event)) handled = true;
      else if (event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && ['PageDown', 'PageUp'].includes(event.key)) {
        handled = switchTab(event.key === 'PageDown' ? 1 : -1);
      } else if (key === 'F2') handled = run(commands.get(focusedTimeline ? 'Loop Tag' : 'Layer Properties'));
      else if (!event.repeat || ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        const action = shortcut.get(key);
        if (action) handled = run(action);
      }
    }
    if (handled) event.preventDefault();
  });

  // The front view is model-owned; remember focus without treating navigation as an edit.
  const focusByDocument = new Map();
  let frontId;
  let pendingFocus = 0;
  const selectedTab = () => tabs.querySelector('[aria-selected="true"], [aria-current="page"]');
  const focusScope = () => frontId === null ? homeView : workspace;

  document.addEventListener('focusin', ({ target }) => {
    if (target instanceof Element && focusScope().contains(target)) {
      focusByDocument.set(frontId, { element: target, key: target.dataset.focusKey, id: target.id });
    }
  });

  function usable(element) {
    return element?.isConnected && !element.closest('[hidden], [inert]') && !element.disabled && element.getClientRects().length;
  }

  function restoreFocus(preferExisting) {
    cancelAnimationFrame(pendingFocus);
    const expectedId = frontId;
    pendingFocus = requestAnimationFrame(() => {
      if (!hostActive || expectedId !== frontId || document.querySelector('dialog:modal')) return;
      const current = document.activeElement;
      const scope = focusScope();
      if (areas.files.restoreDraftFocus?.()) return;
      if (preferExisting && usable(current) && scope.contains(current)) return;
      const saved = focusByDocument.get(frontId);
      const found = saved?.key ? scope.querySelector(`[data-focus-key="${CSS.escape(saved.key)}"]`) : saved?.id ? byId(saved.id) : saved?.element;
      const canvas = byId('sprite');
      const fallback = frontId === null ? selectedTab() || homeView : usable(canvas) ? canvas : selectedTab();
      const target = usable(found) && scope.contains(found) ? found : fallback;
      if (usable(target)) target.focus({ preventScroll: true });
    });
  }

  function renderFront() {
    const next = Sprite.state.activeId;
    if (frontId === next) return;
    const first = frontId === undefined;
    frontId = next;
    workspace.hidden = next === null;
    homeView.hidden = next !== null;
    closeMenus();
    for (const id of focusByDocument.keys()) {
      if (id !== null && !Sprite.state.docs.some((doc) => doc.id === id)) focusByDocument.delete(id);
    }
    if (!first) restoreFocus(next === null);
  }

  Sprite.resume();
  Sprite.subscribe(renderFront);
  renderFront();
  areas.files.init();
  areas.editor.init();
  areas.motion.init();
  window.StudioApp?.connect({ id: 'sprite-proof', onState({ active, visible }) {
    hostActive = active && visible;
    if (!hostActive) closeMenus();
    areas.editor.setActive(hostActive);
    areas.motion.setActive(hostActive);
  } });
})();
