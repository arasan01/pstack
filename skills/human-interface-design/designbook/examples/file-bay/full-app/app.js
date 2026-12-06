(() => {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const commands = {};
  const listeners = new Set();
  const app = {
    $, commands,
    on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    changed() {
      for (const listener of listeners) listener();
      for (const button of document.querySelectorAll('button[data-cmd]')) {
        const command = commands[button.dataset.cmd];
        if (command) button.disabled = !isEnabled(command);
      }
    },
    run(id, ...args) {
      const command = commands[id];
      if (command && isEnabled(command, ...args)) command.run(...args);
    },
    contextMenu(ids, event) {
      event.preventDefault();
      openMenu(ids, event.currentTarget, { x: event.clientX, y: event.clientY });
    },
  };

  function isEnabled(command, ...args) {
    return !command.enabled || command.enabled(...args);
  }

  const views = ['view-icon', 'view-list', 'view-column', 'view-gallery'];
  const groups = ['group-none', 'group-kind', 'group-date', 'group-tags'];
  const sort = ['sort-name', 'sort-date', 'sort-kind', 'sort-size'];
  const menus = {
    Finder: ['about-finder', 'finder-settings', '|', 'manage-tags', 'empty-trash'],
    File: ['new-window', 'new-tab', 'close-tab', 'close-window', '|', 'new-folder', 'new-folder-selection', 'new-smart-folder', '|', 'open', 'open-in-tab', 'open-in-window', 'quick-look', 'get-info', 'inspector', '|', 'rename', 'duplicate', 'make-alias', 'show-original', '|', 'share', 'tags', 'trash', 'put-back', 'delete-immediately', 'empty-trash'],
    Edit: ['undo', 'redo', '|', 'copy', 'paste', 'move-here', 'move-to-folder', '|', 'select-all', 'clear-selection'],
    View: [...views, '|', ...groups, '|', ...sort, '|', 'view-options', 'preview', 'preview-options', 'show-path', 'show-status', 'show-sidebar', 'tab-bar', 'show-hidden'],
    Go: ['back', 'forward', 'enclosing-folder', '|', 'go-recents', 'go-home', 'go-desktop', 'go-documents', 'go-downloads', 'go-applications', 'go-root', 'go-trash', '|', 'go-folder', 'search'],
    Window: ['new-window', 'minimize-window', 'zoom-window', 'show-window', 'close-window', '|', 'next-tab', 'previous-tab'],
    Help: ['finder-help'],
    'view-menu': views,
    'group-menu': [...groups, '|', ...sort],
    actions: ['open', 'open-in-tab', 'quick-look', 'get-info', 'inspector', 'reveal', '|', 'share', 'tags', 'copy', 'paste', 'move-here', 'rename', 'duplicate', 'favorite', 'unfavorite', 'trash', 'put-back'],
  };

  let menu;
  let menuAnchor;

  function closeMenu(restore = false) {
    if (!menu) return;
    const anchor = menuAnchor;
    menu.remove();
    anchor?.setAttribute('aria-expanded', 'false');
    menu = menuAnchor = null;
    if (restore) (anchor?.isConnected ? anchor.focus() : app.nav.focusSelection());
  }

  function openMenu(ids, anchor, point) {
    if (!point && menu && menuAnchor === anchor) return closeMenu(true);
    closeMenu();
    const panel = document.createElement('div');
    panel.className = 'finder-command-menu';
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', anchor?.getAttribute('aria-label') || 'Finder commands');
    panel.style.position = 'fixed';
    panel.style.zIndex = '100';
    panel.style.maxHeight = 'calc(100dvh - 16px)';
    panel.style.overflowY = 'auto';
    let separator = false;
    for (const id of ids) {
      if (id === '|') { separator = panel.children.length > 0; continue; }
      const command = commands[id];
      if (!command) continue;
      if (separator) {
        const divider = document.createElement('hr');
        divider.setAttribute('role', 'separator');
        panel.append(divider);
        separator = false;
      }
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'menuitem');
      item.tabIndex = -1;
      item.disabled = !isEnabled(command);
      const label = document.createElement('span');
      label.textContent = typeof command.label === 'function' ? command.label() : command.label;
      item.append(label);
      if (command.key) {
        const key = document.createElement('kbd');
        key.textContent = command.key;
        item.append(key);
      }
      item.addEventListener('click', () => {
        closeMenu(true);
        app.run(id);
      });
      panel.append(item);
    }
    if (!panel.children.length) return;
    document.body.append(panel);
    menu = panel;
    menuAnchor = anchor;
    anchor?.setAttribute('aria-expanded', 'true');
    const rect = anchor?.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(point?.x ?? rect?.left ?? 8, innerWidth - panel.offsetWidth - 8))}px`;
    panel.style.top = `${Math.max(8, Math.min(point?.y ?? rect?.bottom ?? 8, innerHeight - panel.offsetHeight - 8))}px`;
    panel.querySelector('button:not(:disabled)')?.focus();
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-menu], [data-cmd]');
    if (!trigger) return;
    const id = trigger.dataset.menu || trigger.dataset.cmd;
    const ids = menus[id];
    if (ids) {
      openMenu(ids, trigger);
    } else if (commands[id]) {
      const arg = trigger.dataset.arg;
      app.run(id, ...(arg === undefined ? [] : [arg]));
    }
  });
  document.addEventListener('pointerdown', event => {
    if (menu && !menu.contains(event.target) && !menuAnchor?.contains(event.target)) closeMenu();
  });
  window.addEventListener('resize', () => closeMenu());

  const shortcuts = {
    '⌘n': 'new-window', '⌘t': 'new-tab', '⌘w': 'close-tab', '⇧⌘w': 'close-window',
    '⇧⌘n': 'new-folder', '⌃⌘n': 'new-folder-selection', '⌘f': 'search', '⇧⌘g': 'go-folder',
    '⌘1': 'view-icon', '⌘2': 'view-list', '⌘3': 'view-column', '⌘4': 'view-gallery',
    '⌘j': 'view-options', '⇧⌘p': 'preview', '⌥⌘p': 'show-path', '⌘i': 'get-info', '⌥⌘i': 'inspector',
    '⌘c': 'copy', '⌘v': 'paste', '⌥⌘v': 'move-here', '⌘d': 'duplicate', '⌘z': 'undo', '⇧⌘z': 'redo',
    '⌘a': 'select-all', '⌘backspace': 'trash', '⌘delete': 'trash', '⌘[': 'back', '⌘]': 'forward',
    '⌥⌘backspace': 'delete-immediately', '⌥⌘delete': 'delete-immediately',
    '⌘arrowup': 'enclosing-folder', '⌘arrowdown': 'open', '⌃tab': 'next-tab', '⌃⇧tab': 'previous-tab',
  };
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing) return;
    if (menu) {
      const items = Array.from(menu.querySelectorAll('button:not(:disabled)'));
      const current = items.indexOf(document.activeElement);
      if (event.key === 'Escape' || event.key === 'Tab') {
        closeMenu(true);
        if (event.key === 'Escape') event.preventDefault();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const index = current < 0 ? (step === 1 ? 0 : items.length - 1) : (current + step + items.length) % items.length;
        items[index]?.focus();
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        (event.key === 'Home' ? items[0] : items.at(-1))?.focus();
      }
      return;
    }
    const ctrlTab = event.ctrlKey && event.key === 'Tab';
    if (event.target.closest('dialog[open], [role="dialog"]')) return;
    if (!ctrlTab && event.target.closest('input, textarea, select, [contenteditable]')) return;
    const command = event.metaKey || (event.ctrlKey && !ctrlTab);
    const modifiers = `${event.ctrlKey && (ctrlTab || event.metaKey) ? '⌃' : ''}${event.altKey ? '⌥' : ''}${event.shiftKey ? '⇧' : ''}${command ? '⌘' : ''}`;
    const key = event.key.toLowerCase();
    const direct = event.target.closest('#content') && !modifiers ? { ' ': 'quick-look', enter: 'rename' }[key] : null;
    const id = direct || shortcuts[modifiers + key];
    if (commands[id] && isEnabled(commands[id])) {
      event.preventDefault();
      app.run(id);
    }
  });

  function information(title, paragraphs) {
    const origin = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'finder-information';
    dialog.setAttribute('aria-labelledby', 'finder-information-title');
    const heading = document.createElement('h2');
    heading.id = 'finder-information-title';
    heading.textContent = title;
    dialog.append(heading);
    for (const paragraph of paragraphs) {
      const line = document.createElement('p');
      line.textContent = paragraph;
      dialog.append(line);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Done';
    close.addEventListener('click', () => dialog.close());
    dialog.append(close);
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (origin?.isConnected) origin.focus();
    }, { once: true });
    $('#floating').append(dialog);
    dialog.showModal();
  }

  commands['about-finder'] = {
    label: 'About File Bay',
    run: () => information('File Bay', [
      'A local study of Finder on macOS Tahoe 26. The sample folders, files, and changes belong to this window, not your Mac.',
      'No disks are mounted and no accounts, devices, servers, or Apple services are connected.',
    ]),
  };
  commands['finder-help'] = {
    label: 'File Bay Help',
    run: () => information('File Bay Help', [
      'Browse a favorite, a tag, or a recent file. Use the path at the bottom to see where the selected item is stored.',
      'Search within the current folder or choose This Mac to search all sample folders. Space opens Quick Look; Command-I opens Get Info.',
      'Use Copy and Paste Item to keep the original. To move it instead, choose Move Item Here. File operations never affect the operating system.',
    ]),
  };
  app.model = window.FBOperations.mount(app);
  app.nav = window.FBNavigation.mount(app);
  app.inspect = window.FBInspection.mount(app);
  app.changed();
  const hostParams = new URLSearchParams(location.search);
  if (window.parent !== window && hostParams.get('studio') === '1' && hostParams.get('instance')) {
    const connect = () => window.StudioApp?.connect({
      id: 'file-bay',
      onState(state) {
        document.documentElement.setAttribute('data-studio-embedded', '');
        app.inspect.onHostState(state);
      },
    });
    if (window.StudioApp) {
      connect();
    } else {
      const bridge = document.createElement('script');
      bridge.src = '../../studio/app-bridge.js';
      bridge.addEventListener('load', connect, { once: true });
      document.head.append(bridge);
    }
  }
})();
