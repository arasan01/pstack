(() => {
  'use strict';

  const app = window.PickFace;
  const frame = document.querySelector('#warehouse-app');
  const stage = document.querySelector('#wh-stage');
  const title = document.querySelector('#wh-title');
  const statusBar = document.querySelector('#wh-status');
  const backButton = document.querySelector('#wh-back');
  const menuButton = document.querySelector('#wh-menu-button');
  const menuDialog = document.querySelector('#wh-command-panel');
  const commands = document.querySelector('#wh-commands');
  const routes = new Map();
  const stack = [];
  const deviceLog = [];
  const profileModes = Object.freeze({STOCK: 'grid', RECEIVING: 'tile', DOCK: 'card'});
  const company = 'Northline Fixtures';
  let profile = Object.freeze({code: 'STOCK', location: 'MAIN', displayMode: 'grid', device: 'HANDHELD-01', statusDisplay: 'company', remember: true, logLevel: 'activity'});
  let operator = 'admin';
  let current;
  let commandReturn;
  let activeInStudio = true;

  const tiles = [
    ['item', 'Item Inquiry', 'M5 4h19v22H5z M23 23l6 6 M9 14a6 6 0 1 0 12 0 6 6 0 1 0-12 0 M12 11v6m3-6v6m3-6v6'],
    ['bin', 'Bin Inquiry', 'M4 9l4 3h15l5-4v17H4z M9 9l3-5h12 M22 12l6-7 M22 22l7 7 M10 15h9m-9 4h9m-7-5v6m4-6v6'],
    ['count', 'Count', 'm3 17 13-13h11l-3 4m-16 14-5-5m6 4L21 8h8v9L17 29z'],
    ['basic', 'Basic Count', 'm3 12 9-9h7v7l-9 9z M15 14h14v16H15z m3 4h8m-8 4h8m-8 4h8'],
    ['receive', 'Receive', 'm5 3 5 3 4 21 13-4m-15-3 11-2-2-10-10 2 M10 29a2 2 0 1 0 4 0 2 2 0 1 0-4 0'],
    ['putaway', 'Put-Away', 'M2 15h11v12H2z M11 9h17m-13-5 5 5-5 5 M8 10V7q0-3 3-3h5'],
    ['adhoc', 'Ad-hoc Move', 'M2 26h27m-14-3V12h11v11z M15 19H7l3-3m-3 3 3 3 M5 3l1 3 3 .5-2 2 .5 3L5 10l-2.5 1.5.5-3-2-2 3-.5z'],
    ['move', 'Movement', 'M2 26h27m-14-3V12h11v11z M15 19H7l3-3m-3 3 3 3'],
    ['pick', 'Pick', 'M11 8h12v12H11z M10 23h15 M7 16H4v10m-2-3 2 3 3-3'],
    ['ship', 'Ship', 'M2 9h16v13H7m11 0h9v-7l-5-6h-4 M4 14H1m7 4H3m15-3h8 M7 23a3 3 0 1 0 6 0 3 3 0 1 0-6 0m13 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0'],
    ['consumption', 'Consumption', 'm2 9 4-6h7l4 6-4 6H6z m14 8 4-6h7l4 6-4 6h-7z M2 23l4-6h7l4 6-4 6H6z M24 26v6m-3-3h6'],
    ['output', 'Output', 'M11 4h11v11H11z M4 19h24a4 4 0 0 1 0 8H4a4 4 0 0 1 0-8z m2 4h2m7 0h2m7 0h2'],
    ['assembly', 'Assembly Order', 'M7 15h18v15H7z M16 2v11m-4-4 4 4 4-4'],
    ['plates', 'License Plate', 'M11 4h10v11H11z M5 17h10v11H5z M17 17h10v11H17z M2 30h28'],
    ['scratch', 'Scratchpad', 'M7 2h20v28H7z m4 5h12m-12 4h12m-12 4h12m-12 4h12m-12 4h12m-12 4h12'],
  ];

  function el(tag, text = '', className = '') {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, action, className) {
    const node = el('button', label, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function svgIcon(path) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS(svg.namespaceURI, 'path');
    line.setAttribute('d', path);
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', 'currentColor');
    line.setAttribute('stroke-width', '1.55');
    line.setAttribute('stroke-linejoin', 'round');
    line.setAttribute('stroke-linecap', 'round');
    svg.append(line);
    return svg;
  }

  function displayStatus(value) {
    statusBar.replaceChildren(value instanceof Node ? value : String(value ?? ''));
  }

  function status(value) {
    current.status = value;
    displayStatus(value);
  }

  function chrome() {
    title.textContent = current.title;
    backButton.hidden = !stack.length;
    menuButton.hidden = current.menu.length === 0;
    displayStatus(current.status);
  }

  function show({title: heading, status: footer = '', menu = []}, node) {
    Object.assign(current, {title: heading, menu, status: footer});
    if (current.host.firstChild !== node) current.host.replaceChildren(node);
    chrome();
  }

  function focusRecord(element) {
    const selection = typeof element?.selectionStart === 'number'
      ? [element.selectionStart, element.selectionEnd, element.selectionDirection]
      : null;
    return {element, selection};
  }

  function restoreFocus(record, fallback = title) {
    const target = record?.element;
    if (target instanceof HTMLElement && target.isConnected && target.getClientRects().length) {
      target.focus({preventScroll: true});
      if (document.activeElement === target) {
        if (record.selection && target.selectionStart !== null) target.setSelectionRange(...record.selection);
        return;
      }
    }
    fallback.focus({preventScroll: true});
  }

  function callerFocus() {
    const target = document.activeElement;
    return current.host.contains(target) ? focusRecord(target) : current.lastFocus;
  }

  function topDialog() {
    return [...current.host.querySelectorAll('dialog[open]')].at(-1);
  }

  function open(id, context = {}) {
    const route = routes.get(id);
    if (!route) throw new Error(`Unregistered warehouse route: ${id}`);
    if (current) {
      current.focus = context.returnFocus ? focusRecord(context.returnFocus) : commandReturn ?? callerFocus();
      current.scroll = [current.host.scrollLeft, current.host.scrollTop];
      current.host.hidden = true;
      stack.push(current);
    }
    const host = el('div', '', 'wh-scope');
    current = {id, context, route, host, title: '', status: '', menu: []};
    host.dataset.workspace = id;
    stage.append(host);
    route.open(context);
    if (stack.length && !host.contains(document.activeElement) && document.activeElement !== title) title.focus({preventScroll: true});
  }

  function back() {
    if (menuDialog.open) {
      closeCommands();
      return true;
    }
    if (current.id === 'login' && !operator) return false;
    const dialog = topDialog();
    if (dialog) {
      if (typeof dialog.requestClose === 'function') dialog.requestClose();
      else if (dialog.dispatchEvent(new Event('cancel', {cancelable: true}))) dialog.close();
      return true;
    }
    if (!stack.length) return false;
    current.host.remove();
    current = stack.pop();
    current.host.hidden = false;
    chrome();
    current.route.resume?.(current.context);
    [current.host.scrollLeft, current.host.scrollTop] = current.scroll;
    restoreFocus(current.focus);
    return true;
  }

  let menuFocus;
  function closeCommands(restore = true) {
    menuDialog.close();
    menuButton.setAttribute('aria-expanded', 'false');
    if (restore) restoreFocus(menuFocus, menuButton);
  }

  function toggleMenu() {
    if (menuDialog.open) return closeCommands();
    if (!current.menu.length) return;
    menuFocus = callerFocus();
    document.querySelector('#wh-menu-title').textContent = current.title;
    commands.replaceChildren(...current.menu.map((entry) => {
      const cmd = button(entry.label, () => {
        closeCommands();
        runCommand(entry, menuFocus);
      });
      if (entry.shortcut) cmd.append(el('kbd', entry.shortcut));
      return cmd;
    }));
    menuDialog.showModal();
    menuButton.setAttribute('aria-expanded', 'true');
    commands.firstElementChild.focus();
  }

  function runCommand(entry, focus) {
    commandReturn = focus;
    try {
      entry.action();
    } finally {
      commandReturn = undefined;
    }
  }

  stage.addEventListener('focusout', event => {
    if (current.host.contains(event.target)) current.lastFocus = focusRecord(event.target);
  });
  backButton.addEventListener('click', back);
  menuButton.addEventListener('click', toggleMenu);
  menuDialog.addEventListener('cancel', event => { event.preventDefault(); closeCommands(); });
  menuDialog.addEventListener('close', () => { menuButton.setAttribute('aria-expanded', 'false'); });
  menuDialog.querySelector('form').addEventListener('submit', event => { event.preventDefault(); closeCommands(); });
  menuDialog.addEventListener('click', event => { if (event.target === menuDialog) closeCommands(); });
  let composingSubmit;
  stage.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || !(event.isComposing || event.keyCode === 229)) return;
    composingSubmit = event.target.form;
    setTimeout(() => { composingSubmit = undefined; });
  }, true);
  stage.addEventListener('submit', event => {
    if (!current.host.contains(event.target) || event.target === composingSubmit) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (!current || !activeInStudio || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.repeat) return;
    if (menuDialog.open || topDialog()) return;
    if (event.key === 'Escape' && back()) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Enter' && event.target.closest('input, textarea, select, button, a, [contenteditable]')) return;
    const command = current.menu.find(entry => entry.shortcut === event.key);
    if (command) {
      event.preventDefault();
      runCommand(command, callerFocus());
    }
  });

  Object.assign(app, {
    register(id, route) {
      if (routes.has(id)) throw new Error(`Duplicate warehouse route: ${id}`);
      routes.set(id, route);
    }, show, open, back, status,
  });
  Object.defineProperty(app, 'profile', {get: () => profile});

  function log(message) {
    if (profile.logLevel === 'activity') deviceLog.push(message);
  }

  const homeTitle = () => `${profile.location} · ${profile.device}`;
  function homeStatus() {
    const line = el('div', '', 'wh-login-status');
    const right = profile.statusDisplay === 'location' ? profile.location : profile.statusDisplay === 'company' ? company : '';
    line.append(el('span', operator), el('span', right));
    return line;
  }

  function home() {
    const main = el('main', '', 'wh-home');
    const grid = el('nav', '', 'wh-home-grid');
    grid.setAttribute('aria-label', 'Warehouse applications');
    const groups = [
      ['Outbound', 'pick', 'ship', 'plates'],
      ['Receiving', 'receive', 'putaway', 'move'],
      ['Inventory', 'item', 'bin', 'adhoc'],
      ['Counting', 'count', 'basic', 'scratch'],
      ['Production', 'consumption', 'output', 'assembly'],
    ];
    for (const [heading, ...ids] of groups) {
      grid.append(el('h2', heading));
      for (const id of ids) {
        const [, label, path] = tiles.find(([route]) => route === id);
        const tile = button('', () => open(id, {returnFocus: tile}), 'wh-tile');
        tile.dataset.route = id;
        tile.append(svgIcon(path), el('span', label));
        grid.append(tile);
      }
    }
    main.append(grid);
    show({title: homeTitle(), status: homeStatus(), menu: [
      {label: 'Reload Config', action: () => open('reload')},
      {label: 'Configure', action: () => open('config')},
      {label: 'Sign Out', action: signOut},
      {label: 'Show Log', action: () => open('log')},
      {label: 'About', action: () => open('about')},
    ]}, main);
  }

  function screen(heading, subtitle) {
    const main = el('main', '', 'wh-settings');
    if (subtitle) main.append(el('p', subtitle));
    show({title: heading, status: `${profile.code} · ${profile.location}`}, main);
    return main;
  }

  function signOut() {
    log(`${operator} signed out.`);
    operator = '';
    open('login');
  }

  function reloadConfig() {
    log(`Reloaded ${profile.code} configuration.`);
    const main = screen('Reload Config', profile.remember ? `${profile.code} configuration reloaded. The stock journal was not changed.` : 'Configuration reloaded. Sign in again to continue.');
    main.append(button('OK', () => {
      back();
      if (!profile.remember) signOut();
    }, 'wh-setting-primary'));
  }

  function login() {
    const main = screen('Sign In', 'Choose a local study operator. No account or password is used.');
    backButton.hidden = true;
    const form = el('form');
    const chosen = selectField(form, 'Operator', 'admin', [['admin', 'admin'], ['picker', 'picker'], ['receiver', 'receiver']]);
    const submit = el('button', 'Sign In', 'wh-setting-primary');
    submit.type = 'submit';
    form.append(submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      operator = chosen.value;
      log(`${operator} signed in.`);
      back();
    });
    main.append(form);
    chosen.focus();
  }

  function labelled(parent, name, input) {
    const label = el('label', name, 'wh-setting-row');
    label.append(input);
    parent.append(label);
    return input;
  }

  function selectField(parent, name, value, options) {
    const select = el('select');
    for (const [code, label] of options) {
      const option = el('option', label);
      option.value = code;
      select.append(option);
    }
    select.value = value;
    return labelled(parent, name, select);
  }

  function textField(parent, name, value = '') {
    const input = el('input');
    input.autocomplete = 'off';
    input.value = value;
    return labelled(parent, name, input);
  }

  function toggleField(parent, name, value) {
    const input = el('input');
    const label = el('label');
    input.type = 'checkbox';
    input.checked = value;
    label.append(input, ` ${name}`);
    parent.append(label);
    return input;
  }

  function logScreen() {
    const main = screen('Show Log');
    const records = app.warehouse.entries().map(event => {
      const details = event.details;
      const name = [details.type, details.document, details.source].filter(Boolean).join(' · ');
      return `#${event.sequence} ${name || event.id} — ${event.changes.length} stock changes`;
    });
    const list = el('ol', '', 'wh-activity');
    const activity = [...deviceLog, ...records];
    if (activity.length) list.append(...activity.map(value => el('li', value)));
    else list.append(el('li', 'No local activity yet.'));
    main.append(list);
    const actions = el('div', '', 'wh-actions');
    actions.append(button('Clear Device Log', () => {
      deviceLog.length = 0;
      list.replaceChildren(...(records.length ? records : ['No local activity yet.']).map(value => el('li', value)));
    }), button('Close', back));
    main.append(actions);
  }

  function about() {
    const main = screen('About', 'Local interface study. It does not connect to Business Central.');
    const info = el('dl');
    for (const [name, value] of [
      ['Connection', 'Local study data'], ['Reference client', 'Warehouse Insight Android 2.16.9833.2'],
      ['Reference extension', 'Business Central 2.16.9833.1'], ['Device', profile.device],
      ['Configuration Code', profile.code], ['Company', company], ['Location', profile.location],
    ]) info.append(el('dt', name), el('dd', value));
    main.append(info, button('Close', back));
  }

  function configure() {
    const main = screen('Configure');
    const draft = {...profile};
    const nav = el('nav', '', 'wh-settings-sections');
    nav.setAttribute('aria-label', 'Configuration sections');
    const panel = el('section');
    const actions = el('div', '', 'wh-actions');
    const error = el('p');
    error.setAttribute('role', 'alert');
    const sections = {
      System() {
        const code = selectField(panel, 'Configuration Code', draft.code, Object.keys(profileModes).map(code => [code, code]));
        const load = value => {
          if (value !== draft.code) draft.displayMode = profileModes[value];
          draft.code = value;
          code.value = value;
          error.textContent = '';
        };
        code.addEventListener('change', () => load(code.value));
        panel.append(el('p', `Location Code: ${draft.location}`), el('p', `Company Name: ${company}`), el('p', 'Service Type: Local study'));
        const form = el('form', '', 'wh-code-entry');
        const input = textField(form, 'Configuration barcode');
        input.placeholder = 'CFG:STOCK';
        const scan = el('button', 'Scan Configuration');
        scan.type = 'submit';
        form.append(scan);
        form.addEventListener('submit', event => {
          event.preventDefault();
          const value = input.value.trim().toUpperCase().replace(/^CFG:/, '');
          if (!Object.hasOwn(profileModes, value)) {
            error.textContent = 'Configuration not found. Scan CFG:STOCK, CFG:RECEIVING or CFG:DOCK.';
            input.focus();
            input.select();
            return;
          }
          load(value);
          input.value = '';
        });
        panel.append(form);
      },
      Logins() {
        panel.append(el('p', 'Login Method: Local operator'));
        const remember = toggleField(panel, 'Remember Me on Reload Config', draft.remember);
        remember.addEventListener('change', () => { draft.remember = remember.checked; });
      },
      Device() {
        const device = textField(panel, 'Device Name', draft.device);
        device.addEventListener('input', () => { draft.device = device.value; });
        const mode = selectField(panel, 'Display Mode', draft.displayMode, [['grid', 'Grid'], ['card', 'Directed Card'], ['tile', 'Rich Tile']]);
        mode.addEventListener('change', () => { draft.displayMode = mode.value; });
        const footer = selectField(panel, 'Status Bar Display', draft.statusDisplay, [['company', 'Company Name'], ['location', 'Location Code'], ['blank', 'Blank']]);
        footer.addEventListener('change', () => { draft.statusDisplay = footer.value; });
      },
      Barcoding() {
        panel.append(el('p', 'The browser accepts manual barcode entry. Android scanner intents and camera are not connected.'));
      },
      Logging() {
        const level = selectField(panel, 'Device Logging', draft.logLevel, [['activity', 'Activity'], ['off', 'Off']]);
        level.addEventListener('change', () => { draft.logLevel = level.value; });
        panel.append(el('p', 'Posted stock transactions remain in the journal at either level.'));
      },
      Data() {
        panel.append(el('p', 'Items and bins are loaded from the local fixture. Configuration reload never resets balances or posted transactions.'));
      },
    };
    function switchSection(name) {
      error.textContent = '';
      for (const tab of nav.children) tab.setAttribute('aria-current', String(tab.textContent === name));
      panel.replaceChildren(el('h2', name));
      sections[name]();
    }
    for (const name of Object.keys(sections)) nav.append(button(name, () => switchSection(name)));
    actions.append(button('Cancel', back), button('Save', () => {
      draft.device = draft.device.trim();
      if (!draft.device) {
        switchSection('Device');
        error.textContent = 'Enter a device name.';
        panel.querySelector('input').focus();
        return;
      }
      profile = Object.freeze(draft);
      log(`Saved ${profile.code} configuration on ${profile.device}.`);
      back();
    }, 'wh-setting-primary'));
    main.append(nav, panel, error, actions);
    switchSection('System');
  }

  app.register('home', {open: home, resume: () => show({title: homeTitle(), status: homeStatus(), menu: current.menu}, current.host.firstChild)});
  app.register('reload', {open: reloadConfig});
  app.register('login', {open: login});
  app.register('log', {open: logScreen});
  app.register('about', {open: about});
  app.register('config', {open: configure});

  document.addEventListener('DOMContentLoaded', () => {
    open('home');
    window.StudioApp?.connect({
      id: 'pick-face',
      onState({active, visible}) {
        activeInStudio = active;
        if (!active && menuDialog.open) closeCommands(false);
        frame.inert = !visible;
      },
    });
  }, {once: true});
})();
