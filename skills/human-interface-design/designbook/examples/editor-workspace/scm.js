(() => {
  'use strict';

  const api = window.editorWorkspace;
  const branch = 'map/freshness';
  const workingLabel = 'Working Tree';
  const stagedLabel = 'Staged Changes';
  const staged = new Map();
  const baseline = new Map();
  for (const path of api.files()) {
    const text = api.readBaseline(path);
    if (text !== undefined) baseline.set(path, text);
  }
  let head = {id: 0, parent: null, message: 'Workspace baseline', snapshot: baseline};

  // HEAD, the index, and the saved working tree are separate snapshots. The editor owns drafts.
  const indexText = path => staged.has(path) ? staged.get(path) : head.snapshot.get(path);
  function workingChanges() {
    const paths = new Set([...head.snapshot.keys(), ...staged.keys(), ...api.files()]);
    return [...paths].filter(path => api.readWorking(path) !== indexText(path)).sort();
  }
  const stagedChanges = () => [...staged.keys()].sort();
  const basename = path => path.split('/').at(-1);
  const directory = path => path.slice(0, Math.max(0, path.lastIndexOf('/')));
  const commitLabel = id => `Local commit ${id}`;

  let status, message, stagedList, changesList, graph, stageGroup, unstageGroup;
  const expandedCommits = new Set();

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, text, click, className = 'sc-local-icon') {
    const node = element('button', className, text);
    node.type = 'button';
    node.setAttribute('aria-label', label);
    node.title = label;
    node.onclick = click;
    return node;
  }

  function updateStatus(text, error = false) {
    status.textContent = text;
    status.classList.toggle('sc-local-error', error);
  }

  function refreshDiffs(paths) {
    for (const path of paths) {
      const index = indexText(path) ?? '';
      api.refreshDiff({path, label: workingLabel, before: index, after: api.readWorking(path) ?? ''});
      api.refreshDiff({path, label: stagedLabel, before: head.snapshot.get(path) ?? '', after: index});
    }
  }

  function refreshChanges(paths) {
    refreshDiffs(paths);
    render();
  }

  function stage(paths, unstage = false) {
    for (const path of paths) {
      const text = api.readWorking(path);
      if (unstage || text === head.snapshot.get(path)) staged.delete(path);
      else staged.set(path, text);
    }
    refreshChanges(paths);
    const subject = paths.length === 1 ? basename(paths[0]) : `${paths.length} files`;
    updateStatus(`${unstage ? 'Unstaged' : 'Staged'} ${subject}.`);
  }

  function commit() {
    const description = message.value.trim();
    if (!staged.size) {
      updateStatus(workingChanges().length ? 'Stage the files you want to commit.' : 'No saved changes to commit.', true);
      (changesList.querySelector('.sc-local-icon') ?? message).focus();
      return;
    }
    if (!description) {
      updateStatus('Enter a commit message.', true);
      message.setAttribute('aria-invalid', 'true');
      message.focus();
      return;
    }
    const snapshot = new Map(head.snapshot);
    const changed = stagedChanges();
    for (const path of changed) {
      const text = staged.get(path);
      if (text === undefined) snapshot.delete(path);
      else snapshot.set(path, text);
    }
    head = {id: head.id + 1, parent: head, message: description, snapshot, changed};
    staged.clear();
    message.value = '';
    message.removeAttribute('aria-invalid');
    refreshChanges(changed);
    renderGraph();
    updateStatus(`${commitLabel(head.id)} recorded · ${changed.length} ${changed.length === 1 ? 'file' : 'files'}.`);
  }

  function fileRow(path, before, after, context, action) {
    const row = element('div', 'sc-local-row');
    const file = button(`Open ${context} diff for ${path}`, '', () => {
      api.openDiff({path, before: before ?? '', after: after ?? '', label: context});
    }, 'sc-local-file');
    const icon = element('span', 'sc-local-file-icon', path.endsWith('.js') ? 'JS' : path.endsWith('.json') ? '{}' : '▤');
    icon.setAttribute('aria-hidden', 'true');
    file.append(icon, element('span', 'sc-local-name', basename(path)), element('span', 'sc-local-path', directory(path)));
    const mark = before === undefined ? 'A' : after === undefined ? 'D' : 'M';
    const state = element('abbr', `sc-local-state sc-local-${mark}`, mark);
    state.title = {A: 'Added', D: 'Deleted', M: 'Modified'}[mark];
    row.append(file);
    if (action) row.append(action);
    row.append(state);
    return row;
  }

  function group(title, action) {
    const section = element('details', 'sc-local-group');
    section.open = true;
    const header = element('summary');
    const count = element('span', 'sc-local-count');
    header.append(element('span', '', title), count);
    const list = element('div');
    section.append(header, list);
    if (action) {
      const wrap = element('div', 'sc-local-group-wrap');
      action.classList.add('sc-local-group-action');
      wrap.append(section, action);
      return {root: wrap, action, count, list};
    }
    return {root: section, count, list};
  }

  function render() {
    const working = workingChanges();
    const pending = stagedChanges();
    const changed = [...new Set([...working, ...pending])];
    const marks = new Map(changed.map(path => [
      path, !head.snapshot.has(path) ? 'A' : api.readWorking(path) === undefined ? 'D' : 'M',
    ]));
    api.setChangedFiles(changed, marks);
    stageGroup.count.textContent = working.length;
    unstageGroup.count.textContent = pending.length;
    stageGroup.action.hidden = !working.length;
    unstageGroup.action.hidden = unstageGroup.root.hidden = !pending.length;
    const focused = document.activeElement;
    const focusLabel = stagedList.contains(focused) || changesList.contains(focused)
      ? focused.closest('.sc-local-row')?.querySelector('.sc-local-file')?.getAttribute('aria-label')
      : undefined;
    stagedList.replaceChildren(...pending.map(path => fileRow(path, head.snapshot.get(path), indexText(path), stagedLabel,
      button(`Unstage Changes for ${path}`, '−', () => stage([path], true)))));
    changesList.replaceChildren(...working.map(path => fileRow(path, indexText(path), api.readWorking(path), workingLabel,
      button(`Stage Changes for ${path}`, '+', () => stage([path])))));
    if (!working.length) changesList.append(element('p', 'sc-local-empty', 'No unstaged changes.'));
    if (focusLabel) {
      const rows = [...stagedList.querySelectorAll('.sc-local-file'), ...changesList.querySelectorAll('.sc-local-file')];
      (rows.find(file => file.getAttribute('aria-label') === focusLabel) ?? stageGroup.root.querySelector('summary')).focus({preventScroll: true});
    }
  }

  function renderGraph() {
    const entries = [];
    for (let entry = head; entry; entry = entry.parent) {
      const content = element(entry.parent ? 'details' : 'div', 'sc-local-commit');
      const header = element(entry.parent ? 'summary' : 'div', 'sc-local-commit-title');
      header.append(element('span', 'sc-local-commit-dot'), element('span', 'sc-local-name', entry.message.split('\n')[0]));
      if (entry === head) header.append(element('span', 'sc-local-branch', branch));
      if (entry.parent) {
        header.title = `${commitLabel(entry.id)} · ${entry.message}`;
        content.open = expandedCommits.has(entry.id);
        content.ontoggle = () => {
          if (!content.isConnected) return;
          if (content.open) expandedCommits.add(entry.id);
          else expandedCommits.delete(entry.id);
        };
      }
      content.append(header);
      for (const path of entry.changed ?? []) {
        content.append(fileRow(path, entry.parent.snapshot.get(path), entry.snapshot.get(path), commitLabel(entry.id)));
      }
      entries.push(content);
    }
    graph.replaceChildren(...entries);
  }

  function activePath() { return api.getActiveLocation()?.path; }
  function mount(root) {
    root.classList.add('sc-local');
    const form = element('form', 'sc-local-form');
    message = element('textarea', 'sc-local-message');
    message.rows = 2;
    message.placeholder = 'Message (⌘Enter to commit)';
    message.setAttribute('aria-label', 'Commit message');
    message.oninput = () => { message.removeAttribute('aria-invalid'); updateStatus(''); };
    message.onkeydown = event => {
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    };
    const submit = element('button', 'sc-local-submit', '✓ Commit');
    submit.type = 'submit';
    status = element('p', 'sc-local-status');
    status.setAttribute('aria-live', 'polite');
    form.onsubmit = event => { event.preventDefault(); commit(); };
    form.append(message, submit, status);
    unstageGroup = group('Staged Changes', button('Unstage All Changes', '−', () => stage(stagedChanges(), true)));
    stageGroup = group('Changes', button('Stage All Changes', '+', () => stage(workingChanges())));
    const history = group('Source Control Graph');
    history.count.remove();
    stagedList = unstageGroup.list;
    changesList = stageGroup.list;
    graph = history.list;
    root.append(form, unstageGroup.root, stageGroup.root, history.root);
    renderGraph();
    render();
  }

  api.registerActivity({id: 'scm', label: 'Source Control', icon: '⑂', mount});
  api.onSave(({path}) => refreshChanges([path]));
  api.onFilesChange(({paths}) => refreshChanges(paths));
  const show = () => api.showActivity('scm');
  const commands = [
    {id: 'git.stage', label: 'Git: Stage Changes', run: () => stage([activePath()]), when: () => workingChanges().includes(activePath())},
    {id: 'git.unstage', label: 'Git: Unstage Changes', run: () => stage([activePath()], true), when: () => staged.has(activePath())},
    {id: 'git.stageAll', label: 'Git: Stage All Changes', run: () => stage(workingChanges()), when: () => workingChanges().length > 0},
    {id: 'git.unstageAll', label: 'Git: Unstage All Changes', run: () => stage(stagedChanges(), true), when: () => staged.size > 0},
    {id: 'git.commit', label: 'Git: Commit Staged', run: () => { show(); commit(); }},
  ];
  for (const command of commands) api.registerCommand(command);
  document.addEventListener('keydown', event => {
    if (!event.defaultPrevented && !event.isComposing && event.ctrlKey && event.shiftKey && !event.altKey &&
        event.key.toLowerCase() === 'g' && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      show();
    }
  });
})();
