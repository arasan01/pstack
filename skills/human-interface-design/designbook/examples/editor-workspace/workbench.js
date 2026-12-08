// The local workbench owns layout and navigation; contributed views own their content.
const panelViews = new Map();
const secondaryViews = new Map();
let activeSecondary = 'outline';
const panelOrder = ['problems', 'output', 'debug-console', 'terminal', 'ports', 'test-results'];
const layoutListeners = new Set();
const layout = { primary: true, secondary: false, panel: false, centered: false, primaryPosition: 'left', panelAlignment: 'center' };
const editorSettings = { fontSize: 14, wordWrap: 'off', enablePreview: true };
let activePanel;
let lastPanel;
let panelOpener;

function registerActivity({ id, label, icon: glyph, mount }) {
  const root = byId(`view-${id}`) ?? document.createElement('div');
  if (!root.isConnected) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.view = id;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-controls', 'sidebar');
    button.setAttribute('aria-pressed', 'false');
    const drawing = document.createElement('span');
    drawing.className = 'activity-glyph';
    drawing.textContent = glyph;
    drawing.setAttribute('aria-hidden', 'true');
    button.append(drawing);
    button.addEventListener('click', () => showActivity(id, true));
    document.querySelector('.activity').append(button);
    root.id = `view-${id}`;
    root.classList.add('sidebar-body');
    root.hidden = true;
    byId('sidebar').append(root);
  }
  root.classList.add('contribution');
  activityLabels.set(id, label);
  mount(root);
}

function registerPanel({ id, label, mount }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => showPanel(id));
  const root = document.createElement('div');
  root.className = 'panel-contribution';
  root.hidden = true;
  const toolbar = document.createElement('div');
  toolbar.className = 'panel-tools';
  toolbar.hidden = true;
  panelViews.set(id, { button, root, toolbar });
  const nav = byId('panel-views');
  const rank = key => panelOrder.includes(key) ? panelOrder.indexOf(key) : panelOrder.length;
  const before = [...panelViews].find(([key, entry]) => rank(key) > rank(id) && entry.button.parentElement === nav);
  nav.insertBefore(button, before?.[1].button ?? null);
  byId('panel-body').append(root);
  byId('close-panel').before(toolbar);
  mount(root, toolbar);
}

function notifyLayout() {
  const current = getLayout();
  for (const listener of layoutListeners) listener(current);
}

function showPanel(id) {
  if (id != null && !panelViews.has(id)) return;
  const panel = byId('lower-panel');
  if (id && panel.hidden) panelOpener = document.activeElement;
  if (id) lastPanel = id;
  const closedWithFocus = id == null && panel.contains(document.activeElement);
  activePanel = id;
  panel.hidden = !id;
  for (const [key, view] of panelViews) {
    const current = key === id;
    view.button.setAttribute('aria-pressed', String(current));
    view.root.hidden = !current;
    view.toolbar.hidden = !current;
  }
  if (closedWithFocus) {
    if (panelOpener?.isConnected && !panelOpener.closest('[hidden]')) panelOpener.focus({ preventScroll: true });
    else focusEditor(activeGroup);
  }
  notifyLayout();
}

function showActivity(id, toggle = false) {
  showView(id, { toggle, focus: true });
  notifyLayout();
}

function getLayout() {
  return { ...layout, primary: !!sidebar, panel: !!activePanel };
}

function setLayout(patch) {
  if ('primary' in patch) showView(patch.primary ? sidebar ?? lastSidebar : null);
  if ('secondary' in patch) byId('secondary-sidebar').hidden = !(layout.secondary = patch.secondary);
  if ('centered' in patch) workbench.classList.toggle('centered-editor', layout.centered = patch.centered);
  if ('primaryPosition' in patch) workbench.classList.toggle('navigation-right', (layout.primaryPosition = patch.primaryPosition) === 'right');
  if ('panelAlignment' in patch) byId('lower-panel').dataset.alignment = layout.panelAlignment = patch.panelAlignment;
  if ('panel' in patch) showPanel(patch.panel ? activePanel ?? lastPanel ?? panelViews.keys().next().value : null);
  else notifyLayout();
  updateSecondary();
}

function setSettings(patch) {
  const visibleEditors = groups.flatMap(viewsIn);
  for (const view of visibleEditors) remember(view);
  Object.assign(editorSettings, patch);
  if ('fontSize' in patch) {
    workbench.style.setProperty('--code-size', `${editorSettings.fontSize}px`);
    workbench.style.setProperty('--compact-code-size', `${editorSettings.fontSize}px`);
  }
  if ('wordWrap' in patch) {
    const wrapped = editorSettings.wordWrap === 'on';
    workbench.classList.toggle('wrap-editor', wrapped);
    for (const view of visibleEditors) view.applyWrap?.(wrapped);
  }
  if ('enablePreview' in patch) previewEnabled = editorSettings.enablePreview;
  for (const view of visibleEditors) if (view.active) restorePosition(view, view.active);
}

function openAux({ id, label, mount }) {
  const group = activeGroup;
  const key = `aux:${id}`;
  let tab = group.tabs.find(item => item.key === key);
  if (!tab) {
    tab = { key, aux: { label, mount }, preview: false };
    group.tabs.push(tab);
  }
  selectTab(group, tab);
  focusEditor(group);
}

function jump(path, line, column = 1) {
  openFile(path, { line, offset: column - 1, focus: true });
}

function getActiveLocation() {
  const editor = (activeGroup.focusLane ?? activeGroup).textarea;
  if (!editor) return null;
  const end = editor.selectionDirection === 'backward' ? editor.selectionStart : editor.selectionEnd;
  const before = editor.value.slice(0, end);
  return { path: activeGroup.active.path, line: before.split('\n').length, column: end - before.lastIndexOf('\n') };
}

function refreshGutter() {
  for (const view of groups.flatMap(viewsIn)) {
    view.paintGutter?.();
    view.sync?.();
  }
}

function subscribe(set, listener) {
  set.add(listener);
  return () => set.delete(listener);
}

function registerSecondary({ id, label, mount }) {
  const button = document.createElement('button');
  const root = document.createElement('section');
  const current = id === activeSecondary;
  button.type = 'button';
  button.textContent = label;
  root.id = `secondary-${id}`;
  root.className = 'secondary-view';
  root.hidden = !current;
  button.setAttribute('aria-pressed', String(current));
  button.setAttribute('aria-controls', root.id);
  button.addEventListener('click', () => showSecondary(id));
  secondaryViews.set(id, { button, root });
  byId('secondary-views').append(button);
  byId('secondary-sidebar').append(root);
  mount(root);
}

function showSecondary(id) {
  if (!secondaryViews.has(id)) return;
  activeSecondary = id;
  for (const [key, view] of secondaryViews) {
    const current = id === key;
    view.root.hidden = !current;
    view.button.setAttribute('aria-pressed', String(current));
  }
  setLayout({ secondary: true });
}

function updateSecondary() {
  const root = byId('secondary-outline');
  if (!root || root.hidden || !layout.secondary) return;
  const tab = activeGroup.active;
  const path = tab?.path;
  const symbols = path ? fileText(path).split('\n').flatMap((line, index) => {
    const item = /^\s*(?:export\s+)?(?:async\s+)?(?:function|const|let)\s+([\w$]+)|^\s*#+\s+(.+)$/.exec(line);
    return item ? [{ name: item[1] ?? item[2], line: index + 1 }] : [];
  }) : [];
  const markup = `${path ? `<p class="outline-file">${esc(basename(path))}</p>` : ''}${symbols.length ? symbols.map(({ name, line }) => `<button class="nav-file" type="button" data-outline-line="${line}"><span class="filename">${esc(name)}</span><span class="path-secondary">${line}</span></button>`).join('') : '<p class="scm-note">No symbols in this editor</p>'}`;
  if (root.dataset.markup !== markup) {
    root.innerHTML = markup;
    root.dataset.markup = markup;
  }
}

registerSecondary({ id: 'outline', label: 'Outline', mount(root) {
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-outline-line]');
    if (button) jump(activeGroup.active.path, Number(button.dataset.outlineLine));
  });
} });
byId('close-secondary').addEventListener('click', () => {
  setLayout({ secondary: false });
  focusEditor(activeGroup);
});
byId('close-panel').addEventListener('click', () => showPanel(null));
function registerCommand(command) { commands.set(command.id, command); }
function runCommand(id) {
  const command = commands.get(id);
  if (!command || !(command.when?.() ?? true)) return false;
  command.run();
  return true;
}
registerCommand({ id: 'find-editor', label: 'Find: Find in Editor', run: () => openEditorFind(activeGroup), when: () => !!activeGroup.textarea });
for (const command of [
  { id: 'quick-open', label: 'File: Quick Open', run: () => requestAnimationFrame(() => showQuick('files')) },
  { id: 'save-editor', label: 'File: Save', run: () => saveFile(activeGroup.active.path), when: () => !!activeGroup.textarea && drafts.has(activeGroup.active.path) },
  { id: 'explorer-new-file', label: 'Explorer: New File', run: () => { showActivity('explorer'); showFileOperation('file'); } },
  { id: 'explorer-new-folder', label: 'Explorer: New Folder', run: () => { showActivity('explorer'); showFileOperation('folder'); } },
  { id: 'explorer-rename', label: 'Explorer: Rename', run: () => { showActivity('explorer'); showFileOperation('rename'); }, when: () => savedFiles.has(treeTarget()) || folders.has(treeTarget()) },
  { id: 'explorer-delete', label: 'Explorer: Delete', run: () => { showActivity('explorer'); showFileOperation('delete'); }, when: () => savedFiles.has(treeTarget()) || folders.has(treeTarget()) },
  { id: 'explorer-undo', label: 'Explorer: Undo File Operation', run: () => { showActivity('explorer'); undoFileOperation(); }, when: () => fileUndo.length > 0 },
  { id: 'reopen-editor', label: 'View: Reopen Closed Editor', run: reopenClosed, when: () => closed.length > 0 },
  { id: 'keep-editor', label: 'View: Keep Editor Open', run: () => keepOpen(activeGroup, activeGroup.active), when: () => !!activeGroup.active?.preview },
  { id: 'split-editor', label: 'View: Split Editor Right', run: () => splitGroup(activeGroup), when: () => canSplitGroup(activeGroup) },
  { id: 'split-editor-down', label: 'View: Split Editor Down', run: () => splitGroup(activeGroup, 'down'), when: () => canSplitGroup(activeGroup) },
  { id: 'split-editor-in-group', label: 'View: Split Editor in Group', run: () => splitInline(activeGroup), when: () => !!activeGroup.textarea && !activeGroup.inline },
  { id: 'close-split-editor', label: 'View: Close Split', run: () => closeInline(activeGroup), when: () => !!activeGroup.inline },
  { id: 'move-editor-group', label: 'View: Move Editor to Other Group', run: () => chooseGroupDestination(activeGroup, 'move'), when: () => groups.length > 1 && !!activeGroup.active },
  { id: 'copy-editor-group', label: 'View: Copy Editor to Group', run: () => chooseGroupDestination(activeGroup, 'copy'), when: () => groups.length > 1 && !!activeGroup.active && !activeGroup.active.aux },
  { id: 'swap-editor-groups', label: 'View: Swap Editor Groups', run: swapGroups, when: () => groups.filter(group => !group.detached).length > 1 },
  { id: 'editor-layout-toggle', label: 'View: Toggle Vertical/Horizontal Editor Layout', run: () => setEditorLayout(editorLayout === 'rows' ? 'columns' : 'rows'), when: () => groups.length > 1 },
  { id: 'editor-two-columns', label: 'View: Two Columns', run: () => setEditorLayout('columns'), when: () => groups.length === 2 },
  { id: 'editor-three-columns', label: 'View: Three Columns', run: () => setEditorLayout('columns'), when: () => groups.length === 3 },
  { id: 'editor-grid', label: 'View: Grid (2x2)', run: () => setEditorLayout('grid'), when: () => groups.length > 1 },
  { id: 'editor-reset-sizes', label: 'View: Reset Editor Group Sizes', run: resetGroupSizes, when: () => [...dividers.values()].some(item => !item.element.hidden) },
  { id: 'editor-detach-group', label: 'View: Detach Group', run: () => detachGroup(activeGroup), when: () => canDetach(activeGroup) },
  { id: 'editor-show-detached', label: 'View: Show Detached Group', run: showDetachedGroup, when: () => groups.some(group => group.detached) },
  { id: 'editor-reattach-group', label: 'View: Reattach to Grid', run: returnDetachedGroup, when: () => groups.some(group => group.detached) },
  { id: 'show-explorer', label: 'View: Show Explorer', run: () => showActivity('explorer') },
  { id: 'show-changes', label: 'View: Show Source Control', run: () => showActivity('scm') }
]) registerCommand(command);

window.editorWorkspace = {
  registerActivity, registerPanel, registerCommand, registerSecondary, openAux, showActivity, showPanel, showSecondary, runCommand,
  setChangedFiles,
  getLayout, setLayout,
  refreshDiff,
  onLayoutChange: listener => subscribe(layoutListeners, listener),
  getEditorLayout: () => editorLayout, setEditorLayout,
  getEditorGroupCount: () => groups.length,
  onEditorLayoutChange: listener => subscribe(editorLayoutListeners, listener),
  getSettings: () => ({ ...editorSettings }), setSettings,
  files: workspacePaths,
  readFile: fileText,
  readWorking, readBaseline: path => Object.hasOwn(sourceFiles, path) ? baselines[path] ?? sourceFiles[path] : undefined,
  writeBuffer, saveFile, openDiff,
  openFile, jump, getActiveLocation,
  onBufferChange: listener => subscribe(bufferListeners, listener),
  onSave: listener => subscribe(saveListeners, listener),
  onFilesChange: listener => subscribe(fileListeners, listener),
  registerGutter(provider) { gutterProvider = provider; refreshGutter(); },
  refreshGutter
};
document.dispatchEvent(new Event('editor-workspace-ready'));
