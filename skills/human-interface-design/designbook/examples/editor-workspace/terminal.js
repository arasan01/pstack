(() => {
  'use strict';

  const api = window.editorWorkspace;
  const root = '/wayline';
  const prompt = 'wayline $';
  const limit = 200;
  const sessions = [];
  let nextId = 1;
  let active;
  let terminal, stack, tabs, name, add, clear, kill, empty, ports;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  const icons = {
    terminal: '<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="m5.5 7 3 3-3 3m5.5 0h3.5"/>',
    add: '<path d="M10 4v12M4 10h12"/>',
    clear: '<path d="M4 5h12M4 9h8m-8 4h4m3 3 5-5m-5 0 5 5"/>',
    kill: '<path d="M4 5h12m-8 0V3h4v2M6 5l.8 12h6.4L14 5M9 8v6m2-6v6"/>',
  };

  function iconButton(label, icon, run) {
    const button = node('button', 'term-tool');
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${icons[icon]}</svg>`;
    button.addEventListener('click', run);
    return button;
  }

  function fixturePath(arg) {
    if (/^(['"]).*\1$/.test(arg)) arg = arg.slice(1, -1);
    if (arg.startsWith('/')) {
      if (arg === root) return '';
      if (!arg.startsWith(`${root}/`)) return null;
      arg = arg.slice(root.length + 1);
    }
    const parts = [];
    for (const part of arg.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') {
        if (!parts.length) return null;
        parts.pop();
      } else {
        parts.push(part);
      }
    }
    return parts.join('/');
  }

  function interpret(command, argument) {
    switch (command) {
      case '': return {};
      case 'pwd': return argument ? {error: 'Usage: pwd'} : {output: root};
      case 'help': return argument ? {error: 'Usage: help'} : {
        output: [
          'Read-only workspace fixture. No system shell.',
          'pwd             Show the workspace path',
          'ls [directory]  List files and folders',
          'cat <file>      Print a workspace file',
          'clear           Clear this terminal',
          'help            List commands',
        ].join('\n'),
      };
      case 'clear': return argument ? {error: 'Usage: clear'} : {clear: true};
      case 'ls':
      case 'cat': {
        if (command === 'cat' && !argument) return {error: 'Usage: cat <file>'};
        const path = fixturePath(argument);
        if (path === null) return {error: `${command}: path is outside ${root}`};
        const paths = api.files();
        const prefix = path ? `${path}/` : '';
        if (command === 'cat') {
          if (paths.includes(path)) return {output: api.readFile(path)};
          const reason = paths.some(file => file.startsWith(prefix)) ? 'Is a directory' : 'No such file or directory';
          return {error: `cat: ${argument}: ${reason}`};
        }
        if (paths.includes(path)) return {output: path.split('/').at(-1)};
        const children = new Set();
        for (const file of paths) {
          if (!file.startsWith(prefix)) continue;
          const child = file.slice(prefix.length);
          const slash = child.indexOf('/');
          children.add(slash < 0 ? child : child.slice(0, slash + 1));
        }
        if (children.size) return {output: [...children].sort().join('  ')};
        return {error: `ls: ${argument}: No such file or directory`};
      }
      default: return {error: `${command}: command not available in fixture mode. Type help.`};
    }
  }

  function focusTerminal() {
    (active?.input ?? add).focus({preventScroll: true});
  }

  function refreshSessions() {
    empty.hidden = Boolean(active);
    name.parentElement.hidden = sessions.length !== 1;
    name.textContent = active?.label ?? '';
    tabs.hidden = sessions.length < 2;
    clear.disabled = !active;
    kill.hidden = sessions.length > 1;
    kill.disabled = !active;
    for (const session of sessions) {
      const selected = session === active;
      session.screen.hidden = !selected;
      session.tab.setAttribute('aria-pressed', String(selected));
    }
  }

  function selectSession(session) {
    active = session;
    refreshSessions();
    focusTerminal();
  }

  function addSession() {
    const label = `Fixture ${nextId++}`;
    const screen = node('section', 'term-screen');
    screen.setAttribute('aria-label', label);
    const log = node('div', 'term-log');
    log.setAttribute('role', 'log');
    log.setAttribute('aria-label', `${label} transcript`);
    const form = node('form', 'term-command');
    const input = node('input', 'term-input');
    input.setAttribute('aria-label', 'Terminal input');
    input.setAttribute('aria-describedby', 'term-fixture-label');
    input.autocomplete = 'off';
    input.setAttribute('autocapitalize', 'off');
    input.spellcheck = false;
    form.append(node('span', 'term-prompt', prompt), input);
    screen.append(log, form);
    stack.append(screen);

    const row = node('div', 'term-row');
    const tab = node('button', 'term-tab');
    tab.type = 'button';
    tab.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${icons.terminal}</svg>`;
    tab.append(node('span', '', label));
    const session = {label, screen, log, input, row, tab};
    tab.addEventListener('click', () => selectSession(session));
    row.addEventListener('keydown', event => {
      if (event.key === 'Delete' && event.target === tab) {
        event.preventDefault();
        killSession(session);
      }
    });
    row.append(tab, iconButton(`Kill Terminal: ${label}`, 'kill', () => killSession(session)));
    tabs.append(row);
    sessions.push(session);

    const history = [];
    let cursor = 0;
    let draft = '';
    form.addEventListener('submit', event => {
      event.preventDefault();
      const line = input.value;
      const trimmed = line.trim();
      if (trimmed) {
        if (history.length === limit) history.shift();
        history.push(line);
      }
      cursor = history.length;
      draft = input.value = '';
      const match = /^(\S+)(?:\s+(.+))?$/.exec(trimmed);
      const result = interpret(match?.[1] ?? '', match?.[2] ?? '');
      if (result.clear) {
        log.replaceChildren();
      } else {
        const entry = node('div', 'term-entry');
        const echo = node('div', 'term-echo');
        echo.append(node('span', 'term-prompt', prompt), document.createTextNode(` ${line}`));
        entry.append(echo);
        if (result.error) entry.append(node('pre', 'term-error', result.error));
        if (result.output) entry.append(node('pre', '', result.output));
        if (log.childElementCount === limit) log.firstElementChild.remove();
        log.append(entry);
      }
      screen.scrollTop = screen.scrollHeight;
    });
    input.addEventListener('input', () => { screen.scrollTop = screen.scrollHeight; });
    input.addEventListener('keydown', event => {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const direction = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
      if (!direction || !history.length) return;
      event.preventDefault();
      if (cursor === history.length) draft = input.value;
      cursor = Math.max(0, Math.min(history.length, cursor + direction));
      input.value = cursor === history.length ? draft : history[cursor];
      input.setSelectionRange(input.value.length, input.value.length);
      screen.scrollTop = screen.scrollHeight;
    });
    screen.addEventListener('click', event => {
      if (event.target === screen || event.target === form || event.target.classList.contains('term-prompt')) input.focus({preventScroll: true});
    });
    return session;
  }

  function killSession(session) {
    const index = sessions.indexOf(session);
    sessions.splice(index, 1);
    session.row.remove();
    session.screen.remove();
    selectSession(active === session ? sessions[index] ?? sessions.at(-1) : active);
  }

  function showTerminal() {
    api.showPanel('terminal');
    focusTerminal();
  }

  function newTerminal() {
    const alreadyMounted = Boolean(terminal);
    api.showPanel('terminal');
    if (alreadyMounted) selectSession(addSession());
    else focusTerminal();
  }

  function clearTerminal() {
    showTerminal();
    active.log.replaceChildren();
  }

  function cycleTerminal(direction) {
    api.showPanel('terminal');
    const index = (sessions.indexOf(active) + direction + sessions.length) % sessions.length;
    selectSession(sessions[index]);
  }

  api.registerPanel({id: 'terminal', label: 'Terminal', mount(element, toolbar) {
    terminal = element;
    element.classList.add('term-layout');
    const status = node('div', 'term-fixture', 'Fixture mode · Read-only workspace, no system shell');
    status.id = 'term-fixture-label';
    const work = node('div', 'term-work');
    stack = node('div', 'term-stack');
    const emptyText = node('p', '', 'No terminals are open.');
    const create = node('button', 'term-primary', 'Create New Terminal');
    create.type = 'button';
    create.addEventListener('click', newTerminal);
    empty = node('div', 'term-empty');
    empty.append(emptyText, create);
    stack.append(empty);
    tabs = node('div', 'term-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Terminal sessions');
    work.append(stack, tabs);

    const tools = node('div', 'term-tools');
    tools.setAttribute('role', 'group');
    tools.setAttribute('aria-label', 'Terminal actions');
    const namedSession = node('div', 'term-name');
    namedSession.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${icons.terminal}</svg>`;
    name = node('span', '');
    namedSession.append(name);
    add = iconButton('New Terminal', 'add', newTerminal);
    clear = iconButton('Clear Terminal', 'clear', clearTerminal);
    kill = iconButton('Kill Terminal', 'kill', () => killSession(active));
    tools.append(namedSession, add, clear, kill);
    (toolbar ?? element).append(tools);
    element.append(status, work);
    active = addSession();
    refreshSessions();
  }});

  api.registerPanel({id: 'ports', label: 'Ports', mount(element, toolbar) {
    const port = '3000';
    const service = 'Wayline Demo';
    const content = node('div', 'term-ports');
    const note = node('p', 'term-ports-reason', 'Local fixture · Preview stays in this editor. No network connection is opened.');
    const emptyPorts = node('div', 'term-ports-empty');
    const forward = node('button', 'term-primary', 'Forward a Port');
    forward.type = 'button';
    emptyPorts.append(node('p', '', 'No forwarded ports.'), forward);

    const pick = node('form', 'term-port-picker');
    pick.hidden = true;
    const label = node('label', '', 'Port');
    const input = node('input', 'term-port-input');
    input.id = 'term-demo-port';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.placeholder = port;
    label.htmlFor = input.id;
    const hint = node('p', 'term-ports-reason', `${port} · ${service}`);
    hint.id = 'term-port-hint';
    const error = node('p', 'term-port-error');
    error.id = 'term-port-error';
    error.setAttribute('role', 'alert');
    error.hidden = true;
    input.setAttribute('aria-describedby', `${hint.id} ${error.id}`);
    const apply = node('button', 'term-primary', 'Add Port');
    apply.type = 'submit';
    const cancel = node('button', 'term-port-action', 'Cancel');
    cancel.type = 'button';
    const fields = node('div', 'term-port-fields');
    fields.append(input, apply, cancel);
    pick.append(label, fields, hint, error);

    const routes = node('div', 'term-port-routes');
    routes.hidden = true;
    const table = node('table', 'term-port-table');
    table.setAttribute('aria-label', 'Forwarded fixture ports');
    const headers = table.createTHead().insertRow();
    for (const title of ['Port', 'Forwarded Address', 'Service', 'Visibility']) {
      const cell = node('th', '', title);
      cell.scope = 'col';
      headers.append(cell);
    }
    const route = table.createTBody().insertRow();
    route.insertCell().append(document.createTextNode(port), iconButton('Stop Forwarding Port 3000', 'kill', stop));
    const address = route.insertCell();
    const open = node('button', 'term-port-action', 'Open Preview');
    open.type = 'button';
    open.setAttribute('aria-expanded', 'false');
    open.setAttribute('aria-controls', 'term-port-preview');
    address.append(node('code', '', `fixture://wayline:${port}`), open);
    route.insertCell().textContent = service;
    route.insertCell().textContent = 'Local fixture';
    routes.append(table);

    const preview = node('section', 'term-port-preview');
    preview.id = 'term-port-preview';
    preview.setAttribute('aria-label', `${service} preview`);
    preview.hidden = true;
    const heading = node('h3', '', `${service} · package.json`);
    heading.tabIndex = -1;
    const summary = node('div', 'term-port-summary');
    const close = node('button', 'term-port-action', 'Close Preview');
    close.type = 'button';
    preview.append(heading, close, summary);
    const toolbarAdd = toolbar && iconButton('Add Port', 'add', start);
    if (toolbarAdd) toolbar.append(toolbarAdd);

    function resetError() {
      error.hidden = true;
      error.textContent = '';
      input.removeAttribute('aria-invalid');
    }

    function start() {
      api.showPanel('ports');
      if (pick.hidden) {
        emptyPorts.hidden = true;
        pick.hidden = false;
        if (toolbarAdd) toolbarAdd.hidden = true;
        input.value = port;
        resetError();
      }
      input.focus();
      input.select();
    }

    function showEmpty() {
      pick.hidden = true;
      routes.hidden = true;
      emptyPorts.hidden = false;
      if (toolbarAdd) toolbarAdd.hidden = false;
      forward.focus();
    }

    function closePreview() {
      preview.hidden = true;
      summary.replaceChildren();
      open.setAttribute('aria-expanded', 'false');
    }

    function stop() {
      api.showPanel('ports');
      closePreview();
      showEmpty();
    }

    function openPreview() {
      api.showPanel('ports');
      summary.replaceChildren();
      let manifest;
      try {
        manifest = JSON.parse(api.readFile('package.json'));
      } catch {
        summary.append(node('p', 'term-port-error', 'Preview could not read package.json. Fix the JSON, then open the preview again.'));
      }
      if (manifest && typeof manifest === 'object' && !Array.isArray(manifest)) {
        const details = node('dl', '');
        const fields = [
          ['Package', manifest.name],
          ['Module type', manifest.type],
          ['Private package', typeof manifest.private === 'boolean' ? (manifest.private ? 'Yes' : 'No') : undefined],
        ];
        for (const [key, value] of fields) {
          if (typeof value === 'string') details.append(node('dt', '', key), node('dd', '', value));
        }
        if (manifest.scripts && typeof manifest.scripts === 'object' && !Array.isArray(manifest.scripts)) {
          for (const [name, script] of Object.entries(manifest.scripts)) {
            if (typeof script === 'string') details.append(node('dt', '', `Script · ${name}`), node('dd', '', script));
          }
        }
        if (details.childElementCount) summary.append(details);
        else summary.append(node('p', '', 'No package name, module type, privacy setting, or scripts are defined.'));
      } else if (!summary.childElementCount) {
        summary.append(node('p', 'term-port-error', 'package.json must contain a package object.'));
      }
      preview.hidden = false;
      open.setAttribute('aria-expanded', 'true');
      heading.focus();
    }

    forward.addEventListener('click', start);
    cancel.addEventListener('click', showEmpty);
    input.addEventListener('input', resetError);
    pick.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        showEmpty();
      }
    });
    pick.addEventListener('submit', event => {
      event.preventDefault();
      if (input.value.trim() !== port) {
        error.hidden = false;
        error.textContent = `Only port ${port} is available for ${service}. This fixture cannot forward other ports.`;
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      pick.hidden = true;
      routes.hidden = false;
      open.focus();
    });
    open.addEventListener('click', openPreview);
    close.addEventListener('click', () => {
      closePreview();
      open.focus();
    });
    content.append(note, emptyPorts, pick, routes, preview);
    element.append(content);
    ports = {
      start, stop, openPreview,
      focus: () => (routes.hidden ? (pick.hidden ? forward : input) : open).focus(),
      forwarded: () => !routes.hidden,
    };
  }});

  const commands = [
    ['workbench.action.terminal.toggleTerminal', 'View: Toggle Terminal', () => {
      if (terminal && !terminal.closest('[hidden]')) api.showPanel(null);
      else showTerminal();
    }],
    ['workbench.action.terminal.focus', 'Terminal: Focus Terminal', showTerminal],
    ['workbench.action.terminal.new', 'Terminal: Create New Terminal', newTerminal],
    ['workbench.action.terminal.clear', 'Terminal: Clear', clearTerminal, () => Boolean(active)],
    ['workbench.action.terminal.kill', 'Terminal: Kill the Active Terminal Instance', () => {
      api.showPanel('terminal');
      killSession(active);
    }, () => Boolean(active)],
    ['workbench.action.terminal.focusNext', 'Terminal: Focus Next Terminal', () => cycleTerminal(1), () => sessions.length > 1],
    ['workbench.action.terminal.focusPrevious', 'Terminal: Focus Previous Terminal', () => cycleTerminal(-1), () => sessions.length > 1],
    ['workbench.panel.ports.focus', 'Ports: Focus on Ports View', () => {
      api.showPanel('ports');
      ports.focus();
    }],
    ['workbench.action.ports.forward', 'Ports: Forward a Port', () => ports.start(), () => !ports.forwarded()],
    ['workbench.action.ports.openPreview', 'Ports: Open Preview', () => ports.openPreview(), () => ports.forwarded()],
    ['workbench.action.ports.stopForwarding', 'Ports: Stop Forwarding Port', () => ports.stop(), () => ports.forwarded()],
  ];
  for (const [id, label, run, when] of commands) api.registerCommand({id, label, run, when});
})();
