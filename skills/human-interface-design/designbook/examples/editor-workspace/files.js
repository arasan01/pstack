// Explorer owns the local directory tree. Path changes never touch the host filesystem.
const savedFiles = new Map(Object.entries(sourceFiles));
const folders = new Set();
const fileListeners = new Set();
const fileUndo = [];
const saveHistory = new Map();
let nextSaveId = 0;
let explorerFolder = null;
let fileOperation;
let activeFileDialog;

for (const path of savedFiles.keys()) {
  const parts = path.split('/');
  for (let i = 1; i < parts.length; i++) folders.add(parts.slice(0, i).join('/'));
}

const workspacePaths = () => Array.from(savedFiles.keys());
const readWorking = path => savedFiles.get(path);

function saveToHistory(path, text, before) {
  const entries = saveHistory.get(path) ?? [];
  entries.unshift({ id: ++nextSaveId, before, text, time: new Date() });
  saveHistory.set(path, entries);
}

function renderTimeline() {
  const root = byId('file-timeline');
  if (!root) return;
  const path = activeGroup.active?.path;
  const history = saveHistory.get(path) ?? [];
  const markup = history.length
    ? history.map(entry => `<button type="button" class="timeline-entry" data-history="${entry.id}" title="Compare saved version ${entry.id} of ${esc(path)}"><span>Saved version ${entry.id}</span><time datetime="${entry.time.toISOString()}">${esc(entry.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}</time></button>`).join('')
    : '<p class="timeline-empty">No local saves for this file.</p>';
  if (root.dataset.markup !== markup) {
    root.innerHTML = markup;
    root.dataset.markup = markup;
  }
  byId('timeline-file').textContent = path ? basename(path) : '';
}

function treeTarget() {
  return explorerFolder !== null ? explorerFolder : activeGroup.active?.path ?? '';
}

function syncFileControls() {
  if (!byId('file-actions')) return;
  const target = treeTarget();
  const selected = savedFiles.has(target) || folders.has(target);
  byId('rename-entry').hidden = !selected;
  byId('delete-entry').hidden = !selected;
  byId('undo-file').hidden = !fileUndo.length;
  const selectedFolder = explorerFolder === '' ? 'root' : `${explorerFolder}/`;
  for (const button of document.querySelectorAll('#explorer [data-folder]:not([data-folder="open"])')) {
    const current = explorerFolder !== null && button.dataset.folder === selectedFolder;
    button.classList.toggle('folder-selected', current);
    button.setAttribute('aria-current', String(current));
  }
  renderTimeline();
}

function showFileOperation(mode, target = treeTarget()) {
  const dialog = byId('file-operation');
  const input = byId('entry-name');
  const isCreate = mode === 'file' || mode === 'folder';
  if (!isCreate && !savedFiles.has(target) && !folders.has(target)) return;
  const parent = folders.has(target) ? target : directory(target);
  fileOperation = { mode, target, parent };
  activeFileDialog = document.activeElement;
  byId('file-operation-title').textContent = { file: 'New File', folder: 'New Folder', rename: 'Rename', delete: 'Delete' }[mode];
  byId('file-operation-context').textContent = mode === 'delete' ? `Delete ${target}? You can undo this in Explorer.` : mode === 'rename' ? `Rename ${target}` : `In ${workspaceName}${parent ? `/${parent}` : ''}`;
  byId('entry-field').hidden = mode === 'delete';
  byId('file-operation-submit').textContent = mode === 'delete' ? 'Delete' : mode === 'rename' ? 'Rename' : 'Create';
  byId('file-operation-error').textContent = '';
  input.value = mode === 'rename' ? basename(target) : '';
  dialog.showModal();
  if (mode === 'delete') byId('file-operation-cancel').focus();
  else { input.focus(); input.select(); }
}

function movePathEntries(map, changes) {
  for (const [before, after] of changes) {
    if (!map.has(before)) continue;
    const value = map.get(before);
    map.delete(before);
    map.set(after, value);
  }
}

function renamePaths(root, destination) {
  const isFolder = folders.has(root);
  const within = path => path === root || (isFolder && path.startsWith(`${root}/`));
  const remap = path => destination + path.slice(root.length);
  const changed = workspacePaths().filter(within).map(path => [path, remap(path)]);
  const location = new Map(changed);
  const nextFolders = Array.from(folders).filter(within);
  for (const path of nextFolders) { folders.delete(path); folders.add(remap(path)); }
  movePathEntries(savedFiles, changed);
  movePathEntries(drafts, changed);
  movePathEntries(saveHistory, changed);
  const renamed = new Set();
  const follow = tab => !tab.diff || tab.comparison.timeline;
  function renameTab(tab) {
    if (!follow(tab) || !location.has(tab.path) || renamed.has(tab)) return;
    renamed.add(tab);
    const before = tab.key;
    tab.path = location.get(tab.path);
    tab.key = tab.diff ? `diff:${tab.comparison.label}:${tab.path}` : tab.path;
    if (tab.inlinePosition) movePathEntries(tab.inlinePosition, [[before, tab.key]]);
  }
  for (const group of groups) {
    const active = group.active;
    const changedActive = active && follow(active) && location.has(active.path);
    const wasInline = !!group.focusLane;
    if (changedActive) for (const view of viewsIn(group)) remember(view);
    movePathEntries(group.positions, changed);
    group.tabs.forEach(tab => {
      const before = tab.key;
      renameTab(tab);
      if (tab.diff && before !== tab.key) movePathEntries(group.positions, [[before, tab.key]]);
    });
    if (changedActive) {
      paintEditor(group);
      if (wasInline) group.focusLane = group.inline;
    }
  }
  for (const item of closed) renameTab(item.tab);
  for (const token of Array.from(collapsed)) if (token.endsWith('/') && within(token.slice(0, -1))) {
    collapsed.delete(token);
    collapsed.add(`${remap(token.slice(0, -1))}/`);
  }
  if (explorerFolder !== null && within(explorerFolder)) explorerFolder = remap(explorerFolder);
  return changed.flat();
}

function removeEntry(root) {
  const isFolder = folders.has(root);
  const within = path => path === root || (isFolder && path.startsWith(`${root}/`));
  const paths = workspacePaths().filter(within);
  const entries = paths.map(path => ({ path, saved: savedFiles.get(path), draft: drafts.get(path), history: saveHistory.get(path) }));
  const removedFolders = Array.from(folders).filter(within);
  const affected = new Set(paths);
  const tabs = [];
  const positions = [];
  const closedTabs = [];
  const isRemoved = tab => (!tab.diff || tab.comparison.timeline) && affected.has(tab.path);
  for (let i = closed.length - 1; i >= 0; i--) {
    if (isRemoved(closed[i].tab)) closedTabs.unshift({ slot: i, item: closed.splice(i, 1)[0] });
  }
  for (const group of groups) {
    const keys = new Set(paths);
    group.tabs.forEach((tab, index) => {
      if (!isRemoved(tab)) return;
      const current = tab === group.active;
      if (current) for (const view of viewsIn(group)) remember(view);
      tabs.push({ group, tab, index, current, inline: !!group.focusLane });
      keys.add(tab.key);
    });
    for (const key of keys) {
      if (group.positions.has(key)) positions.push({ group, key, value: group.positions.get(key) });
      group.positions.delete(key);
    }
    group.tabs = group.tabs.filter(tab => !isRemoved(tab));
    if (group.active && isRemoved(group.active)) {
      group.active = group.tabs.at(-1) ?? null;
      paintEditor(group);
    }
  }
  for (const { path } of entries) { savedFiles.delete(path); drafts.delete(path); saveHistory.delete(path); }
  for (const path of removedFolders) folders.delete(path);
  if (explorerFolder !== null && within(explorerFolder)) explorerFolder = directory(root) || null;
  return { entries, folders: removedFolders, tabs, paths, closedTabs, positions };
}

function restoreEntry(snapshot) {
  for (const { path, saved, draft, history } of snapshot.entries) {
    savedFiles.set(path, saved);
    if (draft !== undefined) drafts.set(path, draft);
    if (history) saveHistory.set(path, history);
  }
  for (const path of snapshot.folders) folders.add(path);
  for (const { item, slot } of snapshot.closedTabs) closed.splice(slot, 0, item);
  for (const { group, key, value } of snapshot.positions) group.positions.set(key, value);
  for (const { group, tab, current, index, inline } of snapshot.tabs) {
    if (tab.preview && group.tabs.some(item => item.preview)) tab.preview = false;
    group.tabs.splice(index, 0, tab);
    if (current) {
      if (group.active) for (const view of viewsIn(group)) remember(view);
      group.active = tab;
      paintEditor(group);
      if (inline) group.focusLane = group.inline;
    }
  }
  return snapshot.paths;
}

function notifyFiles(paths) {
  const affected = new Set(paths);
  for (const group of groups) if (group.active?.diff && affected.has(group.active.path)) {
    group.region.querySelector('[data-command="open-source"]').hidden = !savedFiles.has(group.active.path);
  }
  renderExplorer();
  updateChrome();
  if (paths.length) for (const listener of fileListeners) listener({ paths });
}

function focusExplorer(path = treeTarget()) {
  const entries = document.querySelectorAll('#explorer button[data-path], #explorer button[data-folder]');
  const target = Array.from(entries).find(button => button.dataset.path === path || button.dataset.folder === (path ? `${path}/` : 'root'));
  (target ?? byId('new-file')).focus({ preventScroll: true });
}

function undoFileOperation() {
  const change = fileUndo.pop();
  if (!change) return;
  let paths;
  if (change.kind === 'delete') paths = restoreEntry(change.snapshot);
  else if (change.kind === 'rename') paths = renamePaths(change.to, change.from);
  else paths = removeEntry(change.path).paths;
  notifyFiles(paths);
  focusExplorer();
  announce(`Undid Explorer ${change.kind}.`);
}

function applyFileOperation(event) {
  event.preventDefault();
  const { mode, target, parent } = fileOperation;
  let paths = [];
  let focusPath;
  let createdFile;
  if (mode === 'delete') {
    const snapshot = removeEntry(target);
    paths = snapshot.paths;
    fileUndo.push({ kind: 'delete', snapshot });
  } else {
    const name = byId('entry-name').value.trim();
    if (!name || name === '.' || name === '..' || /[\\/\u0000-\u001f]/.test(name)) {
      byId('file-operation-error').textContent = 'Enter a single file or folder name.';
      return;
    }
    const base = mode === 'rename' ? directory(target) : parent;
    const path = base ? `${base}/${name}` : name;
    if (mode === 'rename' && path === target) { byId('file-operation').close('cancel'); return; }
    if (savedFiles.has(path) || folders.has(path)) {
      byId('file-operation-error').textContent = 'An entry with that name already exists here.';
      return;
    }
    if (mode === 'rename') {
      paths = renamePaths(target, path);
      focusPath = path;
      fileUndo.push({ kind: 'rename', from: target, to: path });
    } else if (mode === 'folder') {
      folders.add(path);
      explorerFolder = path;
      fileUndo.push({ kind: 'create', path });
    } else {
      savedFiles.set(path, '');
      paths = [path];
      explorerFolder = null;
      createdFile = path;
      fileUndo.push({ kind: 'create', path });
    }
    if (base) collapsed.delete(`${base}/`);
    collapsed.delete('root');
  }
  byId('file-operation').close('applied');
  notifyFiles(paths);
  if (createdFile) openFile(createdFile, { kept: true, focus: true });
  else focusExplorer(focusPath);
  announce(mode === 'delete' ? `${target} deleted. Undo is available in Explorer.` : mode === 'rename' ? `${target} renamed.` : `${mode === 'folder' ? 'Folder' : 'File'} created.`);
}

function initFileManagement() {
  for (const button of byId('file-actions').querySelectorAll('[data-file-operation]')) {
    button.addEventListener('click', () => showFileOperation(button.dataset.fileOperation));
  }
  byId('undo-file').addEventListener('click', undoFileOperation);
  byId('view-explorer').addEventListener('keydown', event => {
    if (event.isComposing) return;
    const key = event.key.toLowerCase();
    const fromTree = event.target.closest('.tree-file,.folder');
    if (fileUndo.length && (event.metaKey || event.ctrlKey) && !event.shiftKey && key === 'z') {
      event.preventDefault();
      undoFileOperation();
    } else if (fromTree && (key === 'f2' || key === 'delete' || (event.metaKey && key === 'backspace'))) {
      event.preventDefault();
      const path = fromTree.dataset.path ?? fromTree.dataset.folder.slice(0, -1);
      showFileOperation(key === 'f2' ? 'rename' : 'delete', path);
    }
  });
  byId('file-operation-form').addEventListener('submit', applyFileOperation);
  byId('file-operation-cancel').addEventListener('click', () => byId('file-operation').close('cancel'));
  byId('file-operation').addEventListener('close', event => {
    if (event.target.returnValue !== 'applied' && activeFileDialog?.isConnected) activeFileDialog.focus({ preventScroll: true });
    event.target.returnValue = '';
  });
  byId('file-timeline').addEventListener('click', event => {
    const button = event.target.closest('[data-history]');
    const path = activeGroup.active?.path;
    const entry = saveHistory.get(path)?.find(item => item.id === Number(button?.dataset.history));
    if (entry) openDiff({ path, before: entry.before, after: entry.text, label: `Saved version ${entry.id}`, timeline: true });
  });
  syncFileControls();
}
