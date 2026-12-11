const byId = id => document.getElementById(id);
const groupHost = byId('groups');
const detachedEditor = byId('detached-editor');
const detachedHost = byId('detached-groups');
const switcher = byId('group-switch');
const workbench = byId('workbench');
const quick = byId('quick');
const quickInput = byId('quick-input');
const drafts = new Map();
const saveListeners = new Set();
const closed = [];
const groups = [];
const maxGroups = 4;
const editorLayouts = new Set(['columns', 'rows', 'grid']);
const editorLayoutListeners = new Set();
const dividers = new Map();
let editorLayout = 'columns';
const collapsed = new Set();
const activityLabels = new Map([['explorer', 'Explorer'], ['search', 'Search'], ['scm', 'Source Control']]);
let changedFiles = new Map();
const bufferListeners = new Set();
let gutterProvider;
let previewEnabled = true;
const commands = new Map();
let activeGroup;
let sidebar = 'explorer';
let lastSidebar = sidebar;
let quickIndex = 0;
let quickPaths = [];
let quickOrigin;
let draggedTab;

const basename = path => path.slice(path.lastIndexOf('/') + 1);
const directory = path => path.slice(0, Math.max(0, path.lastIndexOf('/')));
const fileText = path => drafts.get(path) ?? readWorking(path);
const language = path => path.endsWith('.js') ? 'JavaScript' : path.endsWith('.json') ? 'JSON' : path.endsWith('.md') ? 'Markdown' : 'Plain Text';
const nameFor = tab => tab.aux?.label ?? (basename(tab.path) + (tab.diff ? ` (${tab.comparison?.label ?? 'Changes'})` : ''));
const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const icon = name => `<svg aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
const fileIcon = path => `<span class="file-icon" data-language="${language(path)}" aria-hidden="true">${path.endsWith('.js') ? 'JS' : path.endsWith('.json') ? '{}' : path.endsWith('.md') ? 'M↓' : '▤'}</span>`;
const iconButton = (command, label, glyph) => `<button type="button" class="icon-button" data-command="${command}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;

function announce(message) {
  byId('announcement').textContent = message;
}

function newGroup() {
  const region = document.createElement('section');
  const number = groups.length + 1;
  region.className = 'group hid-pane';
  region.dataset.group = number;
  region.setAttribute('aria-label', `Editor group ${number}`);
  region.innerHTML = '<div class="editor-bar"><div class="tabs hid-tab-rail" aria-label="Open editor tabs"></div><div class="editor-actions"></div></div><div class="breadcrumbs" aria-label="File path"></div><div class="group-body"><div class="surface"></div></div>';
  groupHost.append(region);
  const group = { number, region, tabs: [], active: null, positions: new Map() };
  region.addEventListener('focusin', () => activate(group));
  region.addEventListener('pointerdown', () => activate(group));
  region.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    const unit = control.closest('[data-tab]');
    const tab = unit && group.tabs.find(item => item.key === unit.dataset.tab);
    switch (control.dataset.command) {
      case 'tab': selectTab(group, tab); break;
      case 'close': closeTab(group, tab); break;
      case 'keep': keepOpen(group, group.active); break;
      case 'split': splitGroup(group); break;
      case 'close-inline': closeInline(group); break;
      case 'move-tab': chooseGroupDestination(group, 'move'); break;
      case 'copy-tab': chooseGroupDestination(group, 'copy'); break;
      case 'detach-group': detachGroup(group); break;
      case 'open-source': openFile(group.active.path, { focus: true }); break;
    }
  });
  region.addEventListener('dblclick', event => {
    const unit = event.target.closest('[data-command="tab"]')?.closest('[data-tab]');
    if (unit) keepOpen(group, group.tabs.find(tab => tab.key === unit.dataset.tab));
  });
  region.addEventListener('dragstart', event => {
    const unit = event.target.closest('[data-tab]');
    if (!unit || groups.length < 2) return;
    draggedTab = { group, tab: group.tabs.find(item => item.key === unit.dataset.tab) };
    event.dataTransfer.setData('application/x-wayline-editor', draggedTab.tab.key);
    event.dataTransfer.effectAllowed = draggedTab.tab.aux ? 'move' : 'copyMove';
  });
  region.addEventListener('dragover', event => {
    if (!draggedTab || draggedTab.group === group) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = !draggedTab.tab.aux && (event.altKey || event.ctrlKey) ? 'copy' : 'move';
    region.classList.add('drop-target');
  });
  region.addEventListener('dragleave', event => {
    if (!region.contains(event.relatedTarget)) region.classList.remove('drop-target');
  });
  region.addEventListener('drop', event => {
    if (!draggedTab || draggedTab.group === group) return;
    event.preventDefault();
    const { group: source, tab } = draggedTab;
    clearTabDrag();
    if (!tab.aux && (event.altKey || event.ctrlKey)) copyEditor(source, tab, group);
    else moveEditor(source, tab, group);
  });
  region.addEventListener('dragend', clearTabDrag);
  groups.push(group);
  return group;
}

function openEditorFind(group) {
  if (!group.textarea) return;
  if (group.find) { group.find.querySelector('input').focus(); return; }
  const view = group.focusLane ?? group;
  const form = document.createElement('form');
  form.className = 'editor-find';
  form.setAttribute('aria-label', 'Find in editor');
  form.innerHTML = `<input type="search" placeholder="Find" aria-label="Find in editor" autocomplete="off" spellcheck="false"><output aria-live="polite"></output>${iconButton('previous', 'Previous Match', 'up')}${iconButton('next', 'Next Match', 'down')}${iconButton('finish', 'Close Find', 'close')}`;
  group.region.querySelector('.group-body').append(form);
  group.find = form;
  const editor = view.textarea;
  const input = form.querySelector('input');
  const output = form.querySelector('output');
  const origin = editor.selectionStart;
  const selected = editor.value.slice(origin, editor.selectionEnd);
  if (selected && !selected.includes('\n')) input.value = selected;
  let index = -1;
  function find(delta = 0) {
    const term = input.value.toLowerCase();
    if (!term) { output.value = ''; return; }
    const text = editor.value.toLowerCase();
    const offsets = [];
    for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + term.length)) offsets.push(at);
    if (!offsets.length) { output.value = 'No results'; index = -1; return; }
    if (delta) index = (index + delta + offsets.length) % offsets.length;
    else index = Math.max(0, offsets.findIndex(at => at >= origin));
    const matchStart = offsets[index];
    const prefix = editor.value.slice(0, matchStart);
    jumpTo(view, prefix.split('\n').length, matchStart - prefix.lastIndexOf('\n') - 1, term.length);
    output.value = `${index + 1} of ${offsets.length}`;
  }
  input.addEventListener('input', () => find());
  form.addEventListener('submit', event => { event.preventDefault(); find(1); });
  form.addEventListener('click', event => {
    const command = event.target.closest('button')?.dataset.command;
    if (command === 'previous') find(-1);
    if (command === 'next') find(1);
    if (command === 'finish') closeEditorFind(group, true);
  });
  form.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); closeEditorFind(group, true); }
    if (event.key === 'Enter' && event.shiftKey && event.target === input) { event.preventDefault(); find(-1); }
  });
  input.focus({ preventScroll: true });
  input.select();
  find();
}

function closeEditorFind(group, focus = false) {
  group.find?.remove();
  group.find = null;
  if (focus) focusEditor(group);
}

function editorStatus() {
  const group = activeGroup.focusLane ?? activeGroup;
  const tab = activeGroup.active;
  byId('status-mode').textContent = !tab ? '' : tab.diff ? 'Read-only diff' : drafts.has(tab.path) ? 'Unsaved' : tab.preview ? 'Preview' : '';
  let position = '';
  if (group.textarea) {
    const end = group.textarea.selectionDirection === 'backward' ? group.textarea.selectionStart : group.textarea.selectionEnd;
    const text = group.textarea.value.slice(0, end);
    position = `Ln ${text.split('\n').length}, Col ${end - text.lastIndexOf('\n')}`;
    const selected = group.textarea.selectionEnd - group.textarea.selectionStart;
    if (selected) position += ` (${selected} selected)`;
  }
  byId('status-position').textContent = position;
  byId('status-language').textContent = tab && !tab.aux ? language(tab.path) : '';
}

function activate(group) {
  if (group.detached && group.detachedHidden) {
    group.detachedHidden = false;
    detachedEditor.hidden = false;
  }
  if (group === activeGroup) return;
  activeGroup = group;
  updateChrome();
  if (group.active) for (const view of viewsIn(group)) restorePosition(view, group.active);
  editorStatus();
}

function viewsIn(group) {
  return group.inline ? [group, group.inline] : [group];
}

function releaseInline(group) {
  const lane = group.inline;
  if (!lane) return;
  lane.releaseEditor?.();
  lane.region.remove();
  group.inline = null;
  group.focusLane = null;
}

function attachInline(group) {
  const tab = group.active;
  const region = document.createElement('section');
  region.className = 'surface source-surface inline-lane';
  region.setAttribute('aria-label', 'Split editor in group');
  group.region.querySelector('.group-body').append(region);
  const lane = { region, owner: group, active: tab, positions: tab.inlinePosition, number: group.number };
  group.inline = lane;
  codeEditor(lane, tab, region);
  restorePosition(lane, tab);
}

function splitInline(group) {
  remember(group);
  const tab = group.active;
  tab.inlinePosition = new Map(group.positions.has(tab.key) ? [[tab.key, group.positions.get(tab.key)]] : []);
  attachInline(group);
  updateChrome();
  group.inline.textarea.focus({ preventScroll: true });
  announce(`${basename(tab.path)} split within Group ${group.number}.`);
}

function closeInline(group) {
  closeEditorFind(group);
  group.active.inlinePosition = null;
  releaseInline(group);
  updateChrome();
  focusEditor(group);
  announce(`Split closed in Group ${group.number}.`);
}

function remember(group, tab = group.active, captureSelection = document.activeElement === group.textarea) {
  if (!tab) return;
  const editor = group.textarea ?? group.diffScroll;
  if (!editor || !editor.clientHeight) return;
  const prior = group.positions.get(tab.key);
  // Moving focus to a dialog may reset the DOM range; only the focused editor or an explicit jump owns it.
  const selection = !prior || captureSelection
    ? { start: editor.selectionStart, end: editor.selectionEnd, direction: editor.selectionDirection }
    : { start: prior.start, end: prior.end, direction: prior.direction };
  group.positions.set(tab.key, { top: editor.scrollTop, left: editor.scrollLeft, ...selection });
}

function restorePosition(group, tab) {
  const editor = group.textarea ?? group.diffScroll;
  const position = group.positions.get(tab.key);
  if (!editor || !position) return;
  if (group.textarea) editor.setSelectionRange(position.start, position.end, position.direction);
  editor.scrollTop = position.top;
  editor.scrollLeft = position.left;
  group.sync?.();
}

function selectTab(group, tab) {
  activate(group);
  if (!tab && !group.active && group.region.querySelector('.empty-open')) return;
  if (tab && tab === group.active) return;
  for (const view of viewsIn(group)) remember(view);
  group.active = tab;
  if (tab?.path) explorerFolder = null;
  paintEditor(group);
  updateChrome();
}

function openFile(path, { group = activeGroup, line, offset, length, kept = false, focus = false } = {}) {
  if (!savedFiles.has(path)) return;
  explorerFolder = null;
  const tab = openTab(group, path, { path, diff: false }, kept);
  if (kept) keepOpen(group, tab);
  if (line !== undefined && group.textarea) {
    group.focusLane = null;
    jumpTo(group, line, offset ?? 0, length ?? 0);
  }
  if (focus) focusEditor(group);
  syncFileControls();
  return tab;
}

function openTab(group, key, content, kept) {
  let tab = group.tabs.find(item => item.key === key);
  if (!tab) {
    const preview = previewEnabled && !kept && (content.diff || !drafts.has(content.path));
    tab = { key, ...content, preview };
    const oldPreview = preview ? group.tabs.findIndex(item => item.preview) : -1;
    if (oldPreview >= 0) group.tabs.splice(oldPreview, 1, tab);
    else group.tabs.push(tab);
  } else if (content.diff) {
    updateComparison(group, tab, content.comparison);
  }
  selectTab(group, tab);
  return tab;
}

function openDiff({ path, before, after, label = 'Changes', timeline = false }, { group = activeGroup, kept = false, focus = true } = {}) {
  const tab = openTab(group, `diff:${label}:${path}`, { path, diff: true, comparison: { before, after, label, timeline } }, kept);
  if (kept) keepOpen(group, tab);
  if (focus) focusEditor(group);
  return tab;
}

function updateComparison(group, tab, comparison) {
  if (tab.comparison.before === comparison.before && tab.comparison.after === comparison.after) return;
  tab.comparison = comparison;
  if (tab === group.active) group.diffScroll.innerHTML = diffRows(tab);
}

function refreshDiff({ path, before, after, label = 'Changes' }) {
  const key = `diff:${label}:${path}`;
  for (const group of groups) {
    const tab = group.tabs.find(item => item.key === key);
    if (tab) updateComparison(group, tab, { before, after, label });
  }
}

function keepOpen(group, tab) {
  if (!tab?.preview) return;
  tab.preview = false;
  updateChrome();
  announce(`${nameFor(tab)} kept open in Group ${group.number}.`);
  if (document.activeElement === group.region.querySelector('[data-command="keep"]')) focusEditor(group);
}

function canSplitGroup(group) {
  return groups.length < maxGroups && !!group.active && !group.active.aux;
}

function splitGroup(from, direction = 'right') {
  if (!canSplitGroup(from)) return;
  const group = newGroup();
  const layout = editorLayout === 'grid' ? 'grid' : direction === 'down' ? 'rows' : 'columns';
  placeGroups(layout);
  copyEditor(from, from.active, group, !from.active.preview);
}

function otherGroups(group) {
  return groups.filter(item => item !== group);
}

function chooseGroupDestination(group, action) {
  const tab = group.active;
  if (!tab || (tab.aux && action === 'copy')) return;
  const others = otherGroups(group);
  const apply = action === 'copy' ? copyEditor : moveEditor;
  if (others.length === 1) {
    apply(group, tab, others[0]);
    return;
  }
  const picker = byId('group-destination');
  const list = byId('group-destination-list');
  byId('group-destination-title').textContent = `${action === 'copy' ? 'Copy' : 'Move'} ${nameFor(tab)} to Group`;
  list.replaceChildren(...others.map(destination => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `Group ${destination.number} · ${destination.active ? nameFor(destination.active) : 'No editor'}${destination.detached ? ' · Detached' : ''}`;
    button.addEventListener('click', () => {
      picker.close();
      apply(group, tab, destination);
    });
    return button;
  }));
  picker.showModal();
  list.firstElementChild.focus();
}

function copyEditor(from, tab, to, kept = true) {
  if (!tab || tab.aux || !to) return;
  const existing = to.tabs.find(item => item.key === tab.key);
  if (existing) {
    selectTab(to, existing);
    focusEditor(to);
    announce(`${nameFor(tab)} is already open in Group ${to.number}.`);
    return;
  }
  const view = from.active === tab ? from.focusLane ?? from : from;
  if (from.active === tab) remember(view);
  const position = view.positions.get(tab.key);
  if (position) to.positions.set(tab.key, position);
  if (tab.diff) openDiff({ path: tab.path, ...tab.comparison }, { group: to, kept });
  else openFile(tab.path, { group: to, kept, focus: true });
  announce(`${nameFor(tab)} copied to Group ${to.number}.`);
}

function clearTabDrag() {
  draggedTab = null;
  for (const group of groups) group.region.classList.remove('drop-target');
}

function moveEditor(from, tab, to) {
  if (!tab || !to) return;
  const index = from.tabs.indexOf(tab);
  if (index < 0) return;
  if (from.active === tab) for (const view of viewsIn(from)) remember(view);
  const position = from.positions.get(tab.key);
  from.tabs.splice(index, 1);
  if (from.active === tab) selectTab(from, from.tabs[index] ?? from.tabs.at(-1) ?? null);
  const existing = to.tabs.findIndex(item => item.key === tab.key);
  if (to.tabs.some(item => item.key !== tab.key && item.preview) || (existing >= 0 && !to.tabs[existing].preview)) tab.preview = false;
  if (existing >= 0) to.tabs.splice(existing, 1, tab);
  else to.tabs.push(tab);
  if (to.active?.key === tab.key) to.active = null;
  if (position) to.positions.set(tab.key, position);
  else to.positions.delete(tab.key);
  selectTab(to, tab);
  focusEditor(to);
  announce(`${nameFor(tab)} moved to Group ${to.number}.`);
}

function makeGroupDivider(axis) {
  const vertical = axis === 'x';
  const divider = document.createElement('div');
  divider.className = 'group-divider hid-pane-separator';
  divider.dataset.axis = axis;
  divider.tabIndex = 0;
  divider.setAttribute('role', 'separator');
  divider.setAttribute('aria-label', vertical ? 'Resize editor columns' : 'Resize editor rows');
  divider.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
  divider.setAttribute('aria-valuemin', '22');
  divider.setAttribute('aria-valuemax', '78');
  let ratio = 50;
  function setRatio(next) {
    ratio = Math.max(22, Math.min(78, Math.round(next)));
    groupHost.style.setProperty(`--group-${axis}`, `${ratio}%`);
    divider.setAttribute('aria-valuenow', String(ratio));
  }
  globalThis.HID.workspace.bindPointerDrag(divider, {
    start() {
      divider.classList.add('dragging');
      return ratio;
    },
    move(event) {
      const box = groupHost.getBoundingClientRect();
      setRatio(100 * (vertical ? (event.clientX - box.left) / box.width : (event.clientY - box.top) / box.height));
    },
    cancel(_event, initialRatio) { setRatio(initialRatio); },
    lost() { divider.classList.remove('dragging'); }
  });
  divider.addEventListener('dblclick', () => setRatio(50));
  divider.addEventListener('keydown', event => {
    const backward = vertical ? 'ArrowLeft' : 'ArrowUp';
    const forward = vertical ? 'ArrowRight' : 'ArrowDown';
    const next = event.key === backward ? ratio - 4 : event.key === forward ? ratio + 4 : event.key === 'Home' ? 22 : event.key === 'End' ? 78 : null;
    if (next === null) return;
    event.preventDefault();
    setRatio(next);
  });
  setRatio(50);
  groupHost.append(divider);
  return { element: divider, reset: () => setRatio(50) };
}

function placeGroups(layout = editorLayout) {
  const currentFocus = groups.some(group => group.region.contains(document.activeElement)) ? document.activeElement : null;
  for (const group of groups) for (const view of viewsIn(group)) remember(view);
  const previousAttached = Number(groupHost.dataset.groupCount ?? 0);
  const changedLayout = layout !== editorLayout;
  editorLayout = layout;
  const attached = groups.filter(group => !group.detached);
  const detached = groups.find(group => group.detached);
  workbench.classList.toggle('has-detached-active', !!activeGroup?.detached);
  workbench.classList.toggle('has-detached-group', !!detached);
  groupHost.dataset.layout = editorLayout;
  groupHost.dataset.groupCount = attached.length;
  detachedEditor.hidden = !detached || detached.detachedHidden;
  if (detached) {
    detachedEditor.dataset.detachedGroup = detached.number;
    byId('detached-title').textContent = `Group ${detached.number} · Detached in this workspace`;
    delete detached.region.dataset.slot;
    if (detached.region.parentElement !== detachedHost) detachedHost.append(detached.region);
  } else delete detachedEditor.dataset.detachedGroup;
  attached.forEach((group, index) => {
    group.region.dataset.slot = index;
    const existing = groupHost.querySelectorAll(':scope > .group')[index];
    if (existing !== group.region) groupHost.insertBefore(group.region, existing ?? null);
  });
  const axes = attached.length === 2 && layout !== 'grid' ? [layout === 'columns' ? 'x' : 'y']
    : layout === 'grid' && attached.length >= 3 ? ['x', 'y'] : [];
  for (const axis of axes) if (!dividers.has(axis)) dividers.set(axis, makeGroupDivider(axis));
  for (const [axis, divider] of dividers) divider.element.hidden = !axes.includes(axis);
  if (currentFocus?.isConnected && currentFocus !== document.activeElement) currentFocus.focus({ preventScroll: true });
  for (const group of groups) if (group.active) {
    for (const view of viewsIn(group)) restorePosition(view, group.active);
  }
  editorStatus();
  if (changedLayout || previousAttached !== attached.length) {
    for (const listener of editorLayoutListeners) listener(editorLayout);
  }
}

function resetGroupSizes() {
  for (const divider of dividers.values()) divider.reset();
  announce('Editor group sizes reset.');
}

function setEditorLayout(layout) {
  if (!editorLayouts.has(layout) || (layout === 'grid' && groups.length < 2)) return;
  if (layout === 'grid') while (groups.length < maxGroups) paintEditor(newGroup());
  placeGroups(layout);
  updateChrome();
}

function canDetach(group) {
  return groups.length > 1 && !groups.some(item => item.detached) && !!group;
}

function detachGroup(group) {
  if (!canDetach(group)) return;
  group.detached = true;
  group.detachedHidden = false;
  placeGroups();
  updateChrome();
  focusEditor(group);
  announce(`Group ${group.number} detached within this workbench.`);
}

function showDetachedGroup() {
  const group = groups.find(item => item.detached);
  if (!group) return;
  activate(group);
  focusEditor(group);
}

function hideDetachedGroup() {
  const group = groups.find(item => item.detached);
  if (!group) return;
  for (const view of viewsIn(group)) remember(view);
  group.detachedHidden = true;
  detachedEditor.hidden = true;
  if (activeGroup === group) activate(groups.find(item => !item.detached));
  else updateChrome();
  focusEditor(activeGroup);
  announce(`Group ${group.number} hidden. Select it in Editor Groups to show it again.`);
}

function returnDetachedGroup() {
  const group = groups.find(item => item.detached);
  if (!group) return;
  group.detached = false;
  group.detachedHidden = false;
  placeGroups();
  activate(group);
  updateChrome();
  focusEditor(group);
  announce(`Group ${group.number} returned to its grid position.`);
}

function swapGroups() {
  const attached = groups.filter(group => !group.detached);
  if (attached.length < 2) return;
  const at = attached.includes(activeGroup) ? attached.indexOf(activeGroup) : 0;
  const first = groups.indexOf(attached[at]);
  const second = groups.indexOf(attached[(at + 1) % attached.length]);
  [groups[first], groups[second]] = [groups[second], groups[first]];
  placeGroups();
  updateChrome();
  focusEditor(activeGroup);
  announce('Editor group arrangement swapped.');
}

function focusEditor(group) {
  const view = group.focusLane ?? group;
  const target = view.textarea ?? group.diffScroll ?? group.region.querySelector('.empty-open, .aux-surface');
  target?.focus({ preventScroll: true });
  if (group.active) restorePosition(view, group.active);
  editorStatus();
}

function closeTab(group, tab) {
  const index = group.tabs.indexOf(tab);
  if (!tab.preview) closed.push({ group, tab, index });
  group.tabs.splice(index, 1);
  if (group.active === tab) selectTab(group, group.tabs[index] ?? group.tabs.at(-1) ?? null);
  else updateChrome();
  focusEditor(group);
  announce(`${nameFor(tab)} closed.${tab.preview ? '' : ' Reopen Closed Editor is available.'}`);
}

function reopenClosed() {
  if (!closed.length) return;
  const { group, tab, index } = closed.pop();
  const existing = group.tabs.find(item => item.key === tab.key);
  if (existing) existing.preview = false;
  else group.tabs.splice(index, 0, tab);
  selectTab(group, existing ?? tab);
  updateChrome();
  focusEditor(group);
  announce(`${nameFor(tab)} reopened in Group ${group.number}.`);
}

function jumpTo(group, line, offset, length) {
  const editor = group.textarea;
  const lines = editor.value.split('\n');
  line = Math.max(1, Math.min(line, lines.length));
  const start = lines.slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, Math.max(0, Math.min(offset, lines[line - 1].length)));
  editor.setSelectionRange(start, start + length);
  const ink = group.region.querySelector('.ink');
  const target = ink?.children[Math.max(0, line - 4)];
  const row = ink?.children[line - 1];
  let top = target?.offsetTop ?? 0;
  let left = 0;
  if (row?.textContent) {
    const match = document.createRange();
    const nodes = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let column = Math.min(offset, row.textContent.length);
    let node = nodes.nextNode();
    while (node && column > node.length) {
      column -= node.length;
      node = nodes.nextNode();
    }
    if (node) {
      match.setStart(node, column);
      match.setEnd(node, Math.min(column + Math.max(1, length), node.length));
      const rectangle = match.getBoundingClientRect();
      const origin = ink.getBoundingClientRect();
      if (editor.wrap === 'soft') {
        if (rectangle.bottom - origin.top - top > editor.clientHeight) top = Math.max(0, rectangle.top - origin.top - editor.clientHeight * .35);
      } else if (rectangle.right - origin.left >= editor.clientWidth - 14) {
        left = Math.max(0, rectangle.left - origin.left - editor.clientWidth * .45);
      }
    }
  }
  editor.scrollTop = top;
  editor.scrollLeft = left;
  group.sync();
  remember(group, group.active, true);
  editorStatus();
}

function syntax(line, path) {
  if (language(path) === 'Plain Text') return esc(line);
  if (path.endsWith('.md')) return line.startsWith('#') ? `<span class="tok-key">${esc(line)}</span>` : esc(line);
  const pattern = /\/\/.*$|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\b(?:const|let|import|from|export|async|await|function|return|if|throw|new|try|catch|finally)\b|\b(?:true|false|NaN|\d[\d_]*)\b|\b[A-Za-z_$][\w$]*(?=\()|[{}()[\]]/g;
  let result = '';
  let end = 0;
  for (const match of line.matchAll(pattern)) {
    const token = match[0];
    const role = token.startsWith('//') ? 'comment' : /^["']/.test(token) ? 'string' : /^(?:\d|true$|false$|NaN$)/.test(token) ? 'number'
      : /^[{}()[\]]$/.test(token) ? 'bracket' : /\($/.test(line.slice(match.index, match.index + token.length + 1)) && token !== 'function' ? 'call' : 'key';
    result += esc(line.slice(end, match.index)) + `<span class="tok-${role}">${esc(token)}</span>`;
    end = match.index + token.length;
  }
  return result + esc(line.slice(end));
}

function writeBuffer(path, text, source) {
  if (!savedFiles.has(path) || text === fileText(path)) return false;
  const dirty = text !== readWorking(path);
  if (dirty) drafts.set(path, text);
  else drafts.delete(path);
  for (const group of groups) {
    const tab = group.tabs.find(item => item.path === path && !item.diff);
    if (tab) tab.preview = false;
    if (!tab || group.active !== tab) continue;
    for (const view of viewsIn(group)) {
      const editor = view.textarea;
      if (!editor) continue;
      if (view !== source) {
        remember(view);
        editor.value = text;
      }
      view.paintText();
      if (view !== source) restorePosition(view, tab);
    }
  }
  updateChrome();
  for (const listener of bufferListeners) listener({ path, text, dirty });
  return true;
}

function saveFile(path) {
  if (!drafts.has(path)) return false;
  const text = drafts.get(path);
  saveToHistory(path, text, readWorking(path));
  savedFiles.set(path, text);
  drafts.delete(path);
  updateChrome();
  for (const listener of saveListeners) listener({ path, text });
  announce(`${basename(path)} saved to the local workspace.`);
  return true;
}

function documentMap(surface, editor, ink) {
  const map = document.createElement('div');
  const page = document.createElement('canvas');
  const thumb = document.createElement('div');
  map.className = 'document-map';
  map.tabIndex = 0;
  map.setAttribute('role', 'scrollbar');
  map.setAttribute('aria-label', `Scroll ${editor.getAttribute('aria-label')}`);
  map.setAttribute('aria-controls', editor.id);
  map.setAttribute('aria-orientation', 'vertical');
  map.setAttribute('aria-valuemin', '0');
  map.append(page, thumb);
  surface.append(map);
  let grab;
  map.onpointerdown = event => {
    if (event.button !== 0) return;
    map.setPointerCapture(event.pointerId);
    const box = thumb.getBoundingClientRect();
    grab = event.target === thumb ? event.clientY - box.top : box.height / 2;
    map.onpointermove(event);
  };
  map.onpointermove = event => {
    if (!map.hasPointerCapture(event.pointerId)) return;
    const y = event.clientY - map.getBoundingClientRect().top - grab;
    editor.scrollTop = y * editor.scrollHeight / map.clientHeight;
  };
  map.onkeydown = event => {
    const step = parseFloat(getComputedStyle(editor).lineHeight);
    const delta = { ArrowUp: -step, ArrowDown: step, PageUp: -editor.clientHeight,
      PageDown: editor.clientHeight, Home: -editor.scrollHeight, End: editor.scrollHeight }[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    editor.scrollTop += delta;
  };
  function sync() {
    if (map.hidden) return;
    thumb.style.top = `${100 * editor.scrollTop / editor.scrollHeight}%`;
    map.setAttribute('aria-valuenow', Math.round(editor.scrollTop));
  }
  function paint() {
    map.hidden = editor.wrap === 'soft' || surface.clientWidth < 720 || editor.clientHeight === 0 || editor.scrollHeight <= editor.clientHeight;
    if (map.hidden) return;
    const rows = ink.children;
    page.width = 192;
    page.height = Math.min(1440, rows.length * 7);
    map.style.height = `${page.height / 2}px`;
    const ctx = page.getContext('2d');
    const colors = new Map();
    const pitch = page.height / rows.length;
    for (let i = 0; i < rows.length; i++) {
      let x = 8;
      for (const part of rows[i].childNodes) {
        if (x >= page.width) break;
        const token = part.nodeType === Node.TEXT_NODE ? ink : part;
        if (!colors.has(token.className)) colors.set(token.className, getComputedStyle(token).color);
        ctx.fillStyle = colors.get(token.className);
        const text = part.textContent;
        for (let j = 0; j < text.length && x < page.width; j++) {
          if (text[j] !== ' ' && text[j] !== '\t') ctx.fillRect(x, i * pitch, 1.8, Math.max(1, pitch * .62));
          x += text[j] === '\t' ? 4 : 2;
        }
      }
    }
    thumb.style.height = `${100 * editor.clientHeight / editor.scrollHeight}%`;
    map.setAttribute('aria-valuemax', editor.scrollHeight - editor.clientHeight);
    sync();
  }
  return { paint, sync };
}

function codeEditor(group, tab, surface) {
  surface.innerHTML = '<div class="line-gutter"><div></div></div><div class="code-viewport"><div class="ink" aria-hidden="true"></div><textarea class="code-input" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea></div>';
  const editor = surface.querySelector('textarea');
  const ink = surface.querySelector('.ink');
  const gutter = surface.querySelector('.line-gutter div');
  editor.setAttribute('aria-label', `${tab.path}, Group ${group.number}`);
  editor.id = `source-${group.number}-${group.owner ? 'side' : 'main'}`;
  const map = documentMap(surface, editor, ink);
  editor.value = fileText(tab.path);
  editor.setSelectionRange(0, 0);
  group.textarea = editor;
  group.paintGutter = () => {
    const lines = editor.value.split('\n');
    gutter.setAttribute('aria-label', 'Editor line numbers');
    gutter.innerHTML = lines.map((_, index) => {
      const line = index + 1;
      const mark = gutterProvider?.mark(tab.path, line) ?? '';
      return gutterProvider
        ? `<div><button type="button" tabindex="-1" class="gutter-line ${esc(mark)}" data-line="${line}" aria-label="Toggle breakpoint at line ${line}" aria-pressed="${mark.includes('breakpoint')}">${line}</button></div>`
        : `<div aria-hidden="true">${line}</div>`;
    }).join('');
    group.alignRows();
  };
  group.alignRows = () => {
    ink.style.width = editor.wrap === 'soft' ? `${editor.clientWidth}px` : '';
    map.paint();
    for (let index = 0; index < gutter.children.length; index++) {
      const row = gutter.children[index];
      row.style.height = editor.wrap === 'soft' && ink.children[index]?.offsetHeight ? `${ink.children[index].getBoundingClientRect().height}px` : '';
    }
  };
  group.paintText = () => {
    ink.innerHTML = editor.value.split('\n').map(line => {
      const indent = line.search(/\S/);
      const guides = indent >= 2 ? ` style="--indent:${indent}ch"` : '';
      return `<div${guides}>${syntax(line, tab.path) || ' '}</div>`;
    }).join('');
    group.paintGutter();
  };
  group.applyWrap = enabled => {
    editor.wrap = enabled ? 'soft' : 'off';
    group.alignRows();
  };
  group.applyWrap(surface.closest('.wrap-editor') !== null);
  const resize = new ResizeObserver(group.alignRows);
  resize.observe(editor);
  const appearance = new MutationObserver(map.paint);
  appearance.observe(document.documentElement, { attributeFilter: ['data-appearance'] });
  group.releaseEditor = () => {
    resize.disconnect();
    appearance.disconnect();
  };
  gutter.addEventListener('click', event => {
    const button = event.target.closest('[data-line]');
    if (button) gutterProvider?.toggle(tab.path, Number(button.dataset.line));
  });
  group.sync = () => {
    const before = editor.value.slice(0, editor.selectionDirection === 'backward' ? editor.selectionStart : editor.selectionEnd);
    const row = before.split('\n').length - 1;
    ink.querySelector('.current-line')?.classList.remove('current-line');
    gutter.querySelector('.current-line')?.classList.remove('current-line');
    ink.children[row]?.classList.add('current-line');
    gutter.children[row]?.classList.add('current-line');
    ink.style.transform = `translate(${-editor.scrollLeft}px, ${-editor.scrollTop}px)`;
    gutter.style.transform = `translateY(${-editor.scrollTop}px)`;
    map.sync();
  };
  function updatePosition() {
    group.sync();
    remember(group);
    if ((group.owner ?? group) === activeGroup) editorStatus();
  }
  editor.addEventListener('input', () => {
    writeBuffer(tab.path, editor.value, group);
    updatePosition();
    editorStatus();
  });
  editor.addEventListener('focus', () => {
    const owner = group.owner ?? group;
    owner.focusLane = group.owner ? group : null;
    editorStatus();
  });
  for (const event of ['scroll', 'select', 'keyup', 'click']) editor.addEventListener(event, updatePosition);
  group.paintText();
  group.sync();
}

function diffRows(tab) {
  const { before: oldText, after: newText } = tab.comparison;
  if (oldText === newText) return '<p class="diff-empty" role="status">No differences between these snapshots.</p>';
  const before = oldText ? oldText.split('\n') : [];
  const after = newText ? newText.split('\n') : [];
  const rows = [];
  const row = (line, left, right, sign, kind) => `<div class="diff-row ${kind}"><span>${left}</span><span>${right}</span><span class="sign" aria-label="${kind}">${sign}</span><code>${syntax(line, tab.path)}</code></div>`;
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) {
    rows.push(row(before[start], start + 1, start + 1, ' ', 'context'));
    start++;
  }
  let endBefore = before.length, endAfter = after.length;
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
    endBefore--;
    endAfter--;
  }
  // Match only the changed interval; identical prefix and suffix need no alignment table.
  const width = endAfter - start + 1;
  const lcs = new Uint32Array((endBefore - start + 1) * width);
  const at = (i, j) => (i - start) * width + j - start;
  for (let i = endBefore - 1; i >= start; i--) for (let j = endAfter - 1; j >= start; j--) {
    lcs[at(i, j)] = before[i] === after[j] ? 1 + lcs[at(i + 1, j + 1)] : Math.max(lcs[at(i + 1, j)], lcs[at(i, j + 1)]);
  }
  let i = start, j = start;
  while (i < endBefore || j < endAfter) {
    if (i < endBefore && j < endAfter && before[i] === after[j]) {
      rows.push(row(before[i], ++i, ++j, ' ', 'context'));
    } else if (j === endAfter || (i < endBefore && lcs[at(i + 1, j)] >= lcs[at(i, j + 1)])) {
      rows.push(row(before[i], ++i, '', '−', 'removed'));
    } else {
      rows.push(row(after[j], '', ++j, '+', 'added'));
    }
  }
  while (i < before.length) rows.push(row(before[i], ++i, ++j, ' ', 'context'));
  return rows.join('');
}

function diffEditor(group, tab, surface) {
  const { label } = tab.comparison;
  const scope = tab.comparison.timeline ? `Previous save → ${label}` : { 'Working Tree': 'Index → Working Tree', 'Staged Changes': 'HEAD → Index' }[label] ?? label;
  surface.innerHTML = `<div class="comparison"><span><strong>${esc(scope)}</strong><span class="read-only">${icon('lock')} Read-only</span></span><button class="text-button" type="button" data-command="open-source"${savedFiles.has(tab.path) ? '' : ' hidden'}>Open File</button></div><div class="diff-scroll" tabindex="0" role="region" aria-label="${esc(`${scope} diff for ${tab.path}`)}">${diffRows(tab)}</div>`;
  group.diffScroll = surface.querySelector('.diff-scroll');
  group.diffScroll.addEventListener('scroll', () => remember(group));
}

function paintEditor(group) {
  closeEditorFind(group);
  const surface = group.region.querySelector('.group-body > .surface');
  const breadcrumbs = group.region.querySelector('.breadcrumbs');
  releaseInline(group);
  group.releaseEditor?.();
  group.releaseEditor = null;
  group.applyWrap = null;
  group.paintGutter = null;
  const oldAux = surface.querySelector(':scope > .aux-content');
  if (oldAux) oldAux.remove();
  group.textarea = null;
  group.diffScroll = null;
  group.sync = null;
  const tab = group.active;
  surface.className = `surface${tab ? tab.aux ? ' aux-surface' : tab.diff ? ' compare-surface' : ' source-surface' : ''}`;
  surface.tabIndex = tab?.aux ? 0 : -1;
  breadcrumbs.hidden = !tab;
  if (!tab) {
    surface.innerHTML = '<button type="button" class="text-button empty-open">Quick Open…</button>';
    surface.firstElementChild.addEventListener('click', showQuick);
    return;
  }
  if (tab.aux) {
    breadcrumbs.innerHTML = `<span>${esc(tab.aux.label)}</span>`;
    if (!tab.root) {
      tab.root = document.createElement('div');
      tab.root.className = 'aux-content';
      surface.replaceChildren(tab.root);
      tab.aux.mount(tab.root);
    } else surface.replaceChildren(tab.root);
    return;
  }
  breadcrumbs.innerHTML = tab.path.split('/').map((part, index, parts) => index === parts.length - 1 ? `${fileIcon(tab.path)}<span>${esc(part)}</span>` : `<span>${esc(part)}</span>${icon('right')}`).join('');
  if (tab.diff) diffEditor(group, tab, surface);
  else codeEditor(group, tab, surface);
  restorePosition(group, tab);
  if (tab.inlinePosition) attachInline(group);
}

function updateChrome() {
  workbench.classList.toggle('has-detached-active', !!activeGroup.detached);
  for (const group of groups) {
    const groupActive = activeGroup === group;
    group.region.classList.toggle('active-group', groupActive);
    const tabs = group.region.querySelector('.tabs');
    const markup = group.tabs.map(tab => {
      const active = group.active === tab;
      const dirty = !tab.diff && drafts.has(tab.path);
      return `<div class="tab hid-tab${active ? ' current-tab' : ''}${tab.preview ? ' preview-tab' : ''}${dirty ? ' dirty-tab' : ''}" data-tab="${esc(tab.key)}"><button type="button" class="tab-select hid-tab-trigger" data-command="tab" draggable="${groups.length > 1}" aria-pressed="${active}" title="${esc(tab.path ?? tab.aux.label)}${tab.preview ? ' · Preview (double-click to keep open)' : ''}" aria-label="${esc(nameFor(tab))}${tab.preview ? ', preview' : ''}${dirty ? ', unsaved' : ''}">${tab.aux ? '' : fileIcon(tab.path)}<span class="hid-tab-label">${esc(nameFor(tab))}</span></button>${iconButton('close', `Close ${esc(nameFor(tab))}`, 'close')}</div>`;
    }).join('');
    if (tabs.dataset.markup !== markup) {
      const focused = document.activeElement?.closest('[data-tab]');
      const key = focused && tabs.contains(focused) ? focused.dataset.tab : null;
      const command = document.activeElement?.dataset.command;
      tabs.innerHTML = markup;
      tabs.dataset.markup = markup;
      if (key) Array.from(tabs.children).find(unit => unit.dataset.tab === key)?.querySelector(`[data-command="${command}"]`)?.focus({ preventScroll: true });
    }
    const actions = group.region.querySelector('.editor-actions');
    const next = (group.active?.preview ? `<button type="button" class="text-button keep-open" data-command="keep" title="Keep Open">${icon('keep')}<span>Keep Open</span></button>` : '') +
      (canSplitGroup(group) ? iconButton('split', 'Split Editor', 'split') : '') +
      (group.inline ? iconButton('close-inline', 'Close Split', 'close') : '') +
      (group.active && groups.length > 1 ? iconButton('move-tab', groups.length === 2 ? `Move Editor to Group ${otherGroups(group)[0].number}` : 'Move Editor to Group…', 'move') : '') +
      (group.active && !group.active.aux && groups.length > 1 ? iconButton('copy-tab', 'Copy Editor to Group', 'copy-editor') : '') +
      (canDetach(group) ? iconButton('detach-group', 'Detach Group', 'detach-group') : '');
    if (actions.dataset.markup !== next) {
      const command = actions.contains(document.activeElement) ? document.activeElement.dataset.command : null;
      actions.innerHTML = next;
      actions.dataset.markup = next;
      if (command && groupActive) (actions.querySelector(`[data-command="${command}"]`) ?? group.textarea ?? group.diffScroll)?.focus({ preventScroll: true });
    }
  }
  const groupMarkup = groups.map(group => `<button type="button" data-group="${group.number}" data-detached="${!!group.detached}" aria-pressed="${group === activeGroup}"${group.detached ? ` title="${group.detachedHidden ? 'Show hidden detached group' : 'Focus detached group'}"` : ''}><span>Group ${group.number}${group.detached ? ' ↗' : ''}</span><strong>${group.active ? esc(nameFor(group.active)) : 'No editor'}</strong></button>`).join('');
  switcher.hidden = groups.length < 2;
  if (switcher.dataset.markup !== groupMarkup) {
    const focusedGroup = switcher.contains(document.activeElement) ? document.activeElement.dataset.group : null;
    switcher.innerHTML = groupMarkup;
    switcher.dataset.markup = groupMarkup;
    if (focusedGroup) switcher.querySelector(`[data-group="${focusedGroup}"]`)?.focus({ preventScroll: true });
  }
  byId('reopen').hidden = !closed.length;
  paintOpenEditors();
  updateNavigationSelection();
  editorStatus();
  syncFileControls();
  if (typeof updateSecondary === 'function') updateSecondary();
}

function paintOpenEditors() {
  const list = byId('open-editors');
  if (!list) return;
  const markup = groups.map(group => {
    const current = group === activeGroup;
    const detail = group.detachedHidden ? 'Detached · Hidden' : group.detached ? 'Detached' : current ? 'Active' : '';
    const heading = groups.length > 1 ? `<button type="button" class="open-group" data-open-group="${group.number}" aria-pressed="${current}">Group ${group.number}${detail ? `<span>${detail}</span>` : ''}</button>` : '';
    return heading + group.tabs.map(tab => `<button type="button" class="nav-file open-editor${tab.preview ? ' is-preview' : ''}" data-open-group="${group.number}" data-open-tab="${esc(tab.key)}" aria-current="${current && group.active === tab}">${tab.aux ? '' : fileIcon(tab.path)}<span class="filename">${esc(nameFor(tab))}</span>${tab.aux ? '' : !tab.diff && drafts.has(tab.path) ? '<span aria-label="Unsaved">●</span>' : `<span class="path-secondary">${esc(directory(tab.path))}</span>`}</button>`).join('');
  }).join('');
  if (list.dataset.markup === markup) return;
  const focused = list.contains(document.activeElement) ? document.activeElement.dataset : null;
  list.innerHTML = markup;
  list.dataset.markup = markup;
  if (focused) Array.from(list.children).find(button => button.dataset.openGroup === focused.openGroup && button.dataset.openTab === focused.openTab)?.focus({ preventScroll: true });
}

function updateNavigationSelection() {
  for (const button of document.querySelectorAll('.tree-file')) {
    button.setAttribute('aria-current', String(button.dataset.path === activeGroup.active?.path && !activeGroup.active.diff));
  }
}

function setChangedFiles(paths, marks = new Map(paths.map(path => [path, 'M']))) {
  changedFiles = marks;
  const badge = byId('change-badge');
  badge.textContent = paths.length;
  badge.hidden = paths.length === 0;
  badge.closest('button').setAttribute('aria-description', `${paths.length} changed ${paths.length === 1 ? 'file' : 'files'}`);
  for (const mark of document.querySelectorAll('.tree-file .modified')) {
    const code = changedFiles.get(mark.parentElement.dataset.path);
    mark.textContent = code ?? '';
    mark.hidden = !code;
    mark.setAttribute('aria-label', decorationLabel(code));
  }
}

const decorationLabel = code => ({ M: 'Modified', A: 'Added', D: 'Deleted' }[code] ?? '');

function renderExplorer() {
  const tree = Object.create(null);
  function nodeAt(parts) {
    let node = tree;
    for (const part of parts) node = node[part] ??= Object.create(null);
    return node;
  }
  for (const path of folders) nodeAt(path.split('/'));
  for (const path of workspacePaths()) {
    const parts = path.split('/');
    const name = parts.pop();
    nodeAt(parts)[name] = path;
  }
  function entries(folder, parent, depth) {
    return Object.entries(folder).sort(([a, one], [b, two]) => (Number(typeof one === 'string') - Number(typeof two === 'string')) || a.localeCompare(b)).map(([name, item]) => {
      if (typeof item === 'string') {
        const code = changedFiles.get(item);
        return `<button type="button" class="nav-file tree-file hid-tree-row" data-path="${esc(item)}" style="--hid-tree-depth:${depth}" title="${esc(item)}">${fileIcon(item)}<span class="filename">${esc(name)}</span><span class="modified" aria-label="${decorationLabel(code)}"${code ? '' : ' hidden'}>${code ?? ''}</span></button>`;
      }
      const path = `${parent}${name}/`;
      return `<div><button type="button" class="nav-file folder hid-tree-row" data-folder="${esc(path)}" style="--hid-tree-depth:${depth}" aria-expanded="${!collapsed.has(path)}"><span class="disclosure">${icon(collapsed.has(path) ? 'right' : 'down')}</span>${icon('folder')}${esc(name)}</button><div ${collapsed.has(path) ? 'hidden' : ''}>${entries(item, path, depth + 1)}</div></div>`;
    }).join('');
  }
  byId('explorer').innerHTML = `<section><button type="button" class="section-heading" data-folder="open" aria-expanded="${!collapsed.has('open')}"><span class="disclosure">${icon(collapsed.has('open') ? 'right' : 'down')}</span>Open Editors</button><div id="open-editors" ${collapsed.has('open') ? 'hidden' : ''}></div></section><section><button type="button" class="section-heading" data-folder="root" aria-expanded="${!collapsed.has('root')}"><span class="disclosure">${icon(collapsed.has('root') ? 'right' : 'down')}</span>${workspaceName}</button><div ${collapsed.has('root') ? 'hidden' : ''}>${entries(tree, '', 0)}</div></section>`;
  paintOpenEditors();
  updateNavigationSelection();
}

function showView(view, { toggle = false, focus = false } = {}) {
  if (view && !activityLabels.has(view)) return;
  sidebar = toggle && sidebar === view ? null : view;
  if (sidebar) lastSidebar = sidebar;
  workbench.classList.toggle('navigation-closed', !sidebar);
  byId('sidebar').hidden = !sidebar;
  if (sidebar) byId('view-title').textContent = activityLabels.get(sidebar);
  for (const key of activityLabels.keys()) {
    document.querySelector(`.activity [data-view="${key}"]`).setAttribute('aria-pressed', String(key === sidebar));
    byId(`view-${key}`).hidden = key !== sidebar;
  }
  if (focus && sidebar === 'search') byId('search-input')?.focus();
}

function matchesPath(query, path) {
  let at = 0;
  for (const character of query) {
    at = path.toLowerCase().indexOf(character, at) + 1;
    if (!at) return false;
  }
  return true;
}

function renderQuick() {
  const raw = quickInput.value.trim().toLowerCase();
  const palette = raw.startsWith('>');
  const query = palette ? raw.slice(1).trim() : raw;
  quickPaths = palette
    ? Array.from(commands.values()).filter(command => (command.when?.() ?? true) && command.label.toLowerCase().includes(query)).map(command => ({ label: command.label, run: command.run }))
    : workspacePaths().filter(path => matchesPath(query, path)).sort((a, b) => Number(basename(b).toLowerCase().includes(query)) - Number(basename(a).toLowerCase().includes(query)) || basename(a).localeCompare(basename(b))).map(path => ({ label: basename(path), path, run: () => openFile(path, { focus: true }) }));
  quickIndex = 0;
  byId('quick-results').innerHTML = quickPaths.length ? quickPaths.map(({ path, label }, index) => `<button type="button" class="nav-file quick-item" data-index="${index}">${path ? fileIcon(path) : icon('command')}<span class="filename">${esc(label)}</span>${path ? `<span class="path-secondary">${esc(directory(path))}</span>` : ''}</button>`).join('') : `<p class="result-summary">No matching ${palette ? 'commands' : 'files'}</p>`;
  markQuick();
}

function markQuick() {
  for (const button of byId('quick-results').querySelectorAll('button')) button.classList.toggle('quick-current', Number(button.dataset.index) === quickIndex);
  byId('quick-results').children[quickIndex]?.scrollIntoView({ block: 'nearest' });
}

function rememberQuickPosition() {
  const view = activeGroup.focusLane ?? activeGroup;
  remember(view);
}

function showQuick(mode) {
  if (quick.open) return;
  quickOrigin = document.activeElement;
  rememberQuickPosition();
  const palette = mode === 'commands';
  quickInput.value = palette ? '>' : '';
  quickInput.placeholder = palette ? 'Run a command…' : 'Go to File…';
  byId('quick-label').textContent = palette ? 'Command Palette' : 'Quick Open';
  quick.showModal();
  renderQuick();
  quickInput.focus();
  quickInput.setSelectionRange(quickInput.value.length, quickInput.value.length);
}

function closeQuick() {
  const view = activeGroup.focusLane ?? activeGroup;
  const tab = activeGroup.active;
  quick.close();
  if (quickOrigin?.isConnected) quickOrigin.focus({ preventScroll: true });
  if (tab) restorePosition(view, tab);
  editorStatus();
  quickOrigin = null;
}

function chooseQuick(item) {
  if (!item) return;
  closeQuick();
  item.run();
}

byId('quick-trigger').addEventListener('click', showQuick);
byId('palette-trigger').addEventListener('click', () => showQuick('commands'));
for (const trigger of [byId('quick-trigger'), byId('palette-trigger')]) {
  trigger.addEventListener('pointerdown', rememberQuickPosition);
}
byId('reopen').addEventListener('click', reopenClosed);
quick.addEventListener('cancel', event => { event.preventDefault(); closeQuick(); });
quick.addEventListener('click', event => { if (event.target === quick) closeQuick(); });
quickInput.addEventListener('input', renderQuick);
quickInput.addEventListener('keydown', event => {
  const delta = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
  if (!delta || !quickPaths.length) return;
  event.preventDefault();
  quickIndex = (quickIndex + delta + quickPaths.length) % quickPaths.length;
  markQuick();
});
byId('quick-form').addEventListener('submit', event => { event.preventDefault(); chooseQuick(quickPaths[quickIndex]); });
byId('quick-results').addEventListener('click', event => chooseQuick(quickPaths[Number(event.target.closest('[data-index]')?.dataset.index)]));
byId('explorer').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { folder, openGroup, openTab, path } = button.dataset;
  if (folder) {
    if (collapsed.has(folder)) collapsed.delete(folder);
    else collapsed.add(folder);
    button.setAttribute('aria-expanded', String(!collapsed.has(folder)));
    button.nextElementSibling.hidden = collapsed.has(folder);
    button.querySelector('.disclosure').innerHTML = icon(collapsed.has(folder) ? 'right' : 'down');
    if (folder !== 'open') explorerFolder = folder === 'root' ? '' : folder.slice(0, -1);
    syncFileControls();
  } else if (openGroup) {
    const group = groups.find(item => item.number === Number(openGroup));
    if (openTab) selectTab(group, group.tabs.find(tab => tab.key === openTab));
    else activate(group);
    if (event.detail === 0) focusEditor(group);
  } else if (path) openFile(path, { kept: event.detail > 1, focus: event.detail === 0 });
});
for (const key of activityLabels.keys()) {
  document.querySelector(`.activity [data-view="${key}"]`).addEventListener('click', () => showActivity(key, true));
}
switcher.addEventListener('click', event => {
  const button = event.target.closest('[data-group]');
  if (!button) return;
  const group = groups.find(item => item.number === Number(button.dataset.group));
  const reopening = group.detached && group.detachedHidden;
  activate(group);
  if (reopening) focusEditor(group);
});
byId('reattach-group').addEventListener('click', returnDetachedGroup);
byId('hide-detached-group').addEventListener('click', hideDetachedGroup);
byId('cancel-group-destination').addEventListener('click', () => byId('group-destination').close());
document.addEventListener('keydown', event => {
  if (byId('file-operation').open || byId('group-destination').open) return;
  const cursor = activeGroup.focusLane ?? activeGroup;
  if (!quick.open && event.key === 'F9' && cursor.textarea && gutterProvider) {
    event.preventDefault();
    gutterProvider.toggle(activeGroup.active.path, cursor.textarea.value.slice(0, cursor.textarea.selectionStart).split('\n').length);
    return;
  }
  if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key === 'p') { event.preventDefault(); showQuick(event.shiftKey ? 'commands' : 'files'); }
  else if (!quick.open && key === 's' && cursor.textarea) { event.preventDefault(); saveFile(activeGroup.active.path); }
  else if (!quick.open && key === 'f' && event.shiftKey) { event.preventDefault(); showActivity('search'); }
  else if (!quick.open && key === 'f' && (event.target === cursor.textarea || activeGroup.find?.contains(event.target))) { event.preventDefault(); openEditorFind(activeGroup); }
  else if (!quick.open && key === 't' && event.shiftKey && closed.length) { event.preventDefault(); reopenClosed(); }
  else if (!quick.open && key === '\\' && canSplitGroup(activeGroup)) { event.preventDefault(); splitGroup(activeGroup); }
});

activeGroup = newGroup();
placeGroups();
openFile(startingFile, { kept: true });
renderExplorer();
initFileManagement();
showView(sidebar);
