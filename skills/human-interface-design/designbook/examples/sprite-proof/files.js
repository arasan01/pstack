/* Home, document tabs and browser file dialogs. Sprite owns documents;
 * the active form and its uncommitted values live in this workspace. */
window.SpriteFiles = (() => {
  const formats = SpriteFormats;
  const supported = /\.(aseprite|ase|png)$/i;
  const basename = name => name.replace(/\.(aseprite|ase|png|gif|json)$/i, '');
  const byId = id => Sprite.state.docs.find(doc => doc.id === id);
  let home, tabs, dialogs, modal, recoverTab, homeMode, recoveryId;
  let tabSignature, homeSignature, closedId, nextSprite = 1;
  let newSize = { width: 32, height: 32, background: 'transparent' };
  const sheetDrafts = new Map();
  const writable = new Map();

  function el(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function button(label, action, cls) {
    const node = el('button', cls, label);
    node.type = 'button';
    if (action) node.addEventListener('click', action);
    return node;
  }

  function showHome(mode = 'home') {
    homeMode = mode;
    if (mode === 'recovery') recoverTab = true;
    Sprite.select(null);
    render();
  }

  function tab(label, active, action) {
    const node = button(label, action, 'sf-tab');
    node.setAttribute('role', 'tab');
    node.setAttribute('aria-selected', String(active));
    return node;
  }

  function renderTabs() {
    const { activeId, docs } = Sprite.state;
    const signature = JSON.stringify([activeId, homeMode, recoverTab, docs.map(({ id, dirty, name }) => [id, dirty, name])]);
    if (signature === tabSignature) return;
    tabSignature = signature;
    const focused = tabs.contains(document.activeElement) ? document.activeElement.dataset.tabKey : undefined;
    const homeTab = tab('⌂ Home', activeId === null && homeMode === 'home', () => showHome());
    homeTab.setAttribute('aria-label', 'Home');
    homeTab.dataset.tabKey = 'Home';
    tabs.replaceChildren(homeTab);
    if (recoverTab) {
      const group = el('div', 'sf-tab-group');
      const recovery = tab('Recover Files', activeId === null && homeMode === 'recovery', () => showHome('recovery'));
      recovery.dataset.tabKey = 'Recovery';
      const x = button('×', () => { recoverTab = false; if (activeId === null) showHome(); else render(); }, 'sf-tab-close');
      x.setAttribute('aria-label', 'Close Recover Files');
      group.append(recovery, x);
      tabs.append(group);
    }
    for (const doc of docs) {
      const group = el('div', 'sf-tab-group');
      const name = tab(doc.name, doc.id === activeId, () => Sprite.select(doc.id));
      name.dataset.tabKey = doc.id;
      name.title = doc.name;
      if (doc.dirty) name.classList.add('sf-tab-dirty');
      const x = button('×', () => close(doc.id), 'sf-tab-close');
      x.setAttribute('aria-label', `Close ${doc.name}`);
      x.dataset.tabKey = `close:${doc.id}`;
      group.append(name, x);
      tabs.append(group);
    }
    if (focused) [...tabs.querySelectorAll('button')].find(node => node.dataset.tabKey === focused)?.focus({ preventScroll: true });
  }

  function pane(title) {
    const section = el('section', 'sf-home-pane');
    const heading = el('h2', '', title);
    heading.tabIndex = -1;
    const well = el('div', 'sf-home-well');
    section.append(heading, well);
    return { section, well };
  }

  function recentRow(name, detail, action, icon = 'file') {
    const node = button('', action, 'sf-recent-row');
    const mark = el('span', `sf-icon sf-icon-${icon}`);
    const title = el('span', 'sf-recent-name', name);
    const origin = el('small', '', detail);
    node.append(mark, title, origin);
    return node;
  }

  function homeWorkspace() {
    const header = el('div', 'sf-home-header');
    const actions = el('div', 'sf-home-actions');
    const recover = button('Recover Files', () => showHome('recovery'), 'sf-link');
    if (Sprite.state.recovery.length) {
      recover.textContent += ` (${Sprite.state.recovery.length})`;
      recover.classList.add('sf-recovery-present');
    }
    actions.append(button('New File…', newDialog, 'sf-link'), button('Open File…', openDialog, 'sf-link'), recover);
    header.append(actions);
    const grid = el('div', 'sf-home-grid');
    const files = pane('Recent Files'), folders = pane('Recent Folders');
    files.section.id = 'sf-recent-files';
    for (const entry of Sprite.state.recent) {
      const place = entry.browserFolder || 'Browser snapshots';
      const sprite = byId(entry.id) ?? Sprite.state.recovery.find(item => item.id === entry.id) ?? entry;
      const source = sprite.dirty ? 'Unsaved' : entry.id === 'lamp-courier' && !entry.savedFile ? 'Built-in sample' : place;
      const { width, height, frames } = sprite;
      const row = recentRow(sprite.name, `${source} · ${width} × ${height} · ${frames.length} frame${frames.length === 1 ? '' : 's'}`,
        () => Sprite.openRecent(entry.id));
      const image = el('canvas', 'sf-thumb');
      image.width = width;
      image.height = height;
      image.setAttribute('aria-hidden', 'true');
      image.getContext('2d').putImageData(new ImageData(Sprite.composite(sprite, sprite.view.frame), width, height), 0, 0);
      row.firstChild.replaceWith(image);
      files.well.append(row);
    }
    if (!Sprite.state.recent.length) files.well.append(el('p', 'sf-empty', 'No recent files.'));
    const recentFolders = new Set(Sprite.state.recent.map(entry => entry.browserFolder).filter(Boolean));
    for (const folder of recentFolders) folders.well.append(recentRow(folder, 'Choose the folder again to browse it', () => openDialog(folder), 'folder'));
    if (!recentFolders.size) folders.well.append(el('p', 'sf-empty', 'No recent folders. Use Choose Folder in Open to add one.'));
    grid.append(files.section, folders.section);
    home.replaceChildren(header, grid);
  }

  function recoveryWorkspace() {
    const header = el('div', 'sf-recovery-bar');
    const list = pane('Previous session');
    const { recovery, storage } = Sprite.state;
    const target = recovery.find(entry => entry.id === recoveryId);
    const reopen = button('Recover Sprite', () => {
      if (!Sprite.recover(target.id)) Sprite.announce('The recovery copy is no longer available.');
    });
    const remove = button('Delete', () => deleteRecovery(target));
    reopen.disabled = remove.disabled = !target;
    header.append(button('‹ Home', () => showHome()), reopen, remove);
    for (const entry of recovery) {
      const row = recentRow(entry.name, 'Unsaved browser recovery copy', () => {
        recoveryId = entry.id;
        render();
        focusRecoveryRow();
      });
      row.dataset.recoveryId = entry.id;
      row.setAttribute('aria-pressed', String(entry === target));
      row.addEventListener('keydown', event => {
        if (event.key === 'Enter' && entry === target) {
          event.preventDefault();
          Sprite.recover(entry.id);
        }
      });
      list.well.append(row);
    }
    if (!recovery.length) {
      const message = storage === 'ready' ? 'No unsaved sprites were found from the previous session.' :
        storage === 'pending' ? 'Checking the previous session…' : 'The browser’s recovery storage could not be read.';
      list.well.append(el('p', 'sf-empty', message));
    }
    home.replaceChildren(header, list.section);
  }

  function focusRecoveryRow() {
    [...home.querySelectorAll('[data-recovery-id]')].find(row => row.dataset.recoveryId === recoveryId)?.focus();
  }

  function deleteRecovery(target) {
    const box = makeModal('Delete Recovery Copy', focusRecoveryRow);
    box.body.append(el('p', '', `Discard unsaved changes in “${target.name}” from the previous session?`));
    box.actions.append(button('Delete', () => {
      if (!Sprite.discardRecovery(target.id)) {
        box.message.textContent = 'The recovery copy is no longer available.';
        return;
      }
      box.dismiss();
      home.querySelector('.sf-recovery-bar button').focus();
    }), button('Cancel', box.cancel));
    box.open(box.actions.lastElementChild);
  }

  function render() {
    renderTabs();
    const { activeId, recent, recovery, storage } = Sprite.state;
    for (const [id, draft] of sheetDrafts) {
      if (!byId(id)) { removeSheet(id); continue; }
      draft.panel.hidden = activeId !== id;
    }
    if (activeId !== null) {
      homeSignature = null;
      return;
    }
    const signature = JSON.stringify([homeMode, recent.map(({ id, name, browserFolder, savedFile }) => [id, name, browserFolder, savedFile]),
      recovery.map(({ id, name }) => [id, name]), recoveryId, storage]);
    if (signature === homeSignature) return;
    homeSignature = signature;
    if (homeMode === 'recovery') recoveryWorkspace();
    else homeWorkspace();
  }

  function makePanel(title, modifier = '', tag = 'section') {
    const panel = el(tag, `sf-dialog ${modifier}`);
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', title);
    const bar = el('header', 'sf-dialog-title');
    bar.append(el('strong', '', title));
    const body = el('div', 'sf-dialog-body');
    const message = el('div', 'sf-dialog-message');
    message.setAttribute('role', 'status');
    const actions = el('footer', 'sf-dialog-actions');
    panel.append(bar, body, message, actions);
    return { panel, bar, body, actions, message };
  }

  function makeModal(title, onCancel) {
    if (modal) modal.dismiss(false);
    const origin = document.activeElement;
    const box = makePanel(title, 'sf-modal', 'dialog');
    box.dismiss = (restore = true) => {
      if (modal !== box) return;
      box.panel.close();
      box.panel.remove();
      modal = null;
      if (restore && origin?.isConnected) origin.focus({ preventScroll: true });
    };
    function cancel() { if (box.busy) return; box.dismiss(); onCancel?.(); }
    const x = button('×', cancel, 'sf-window-close');
    x.setAttribute('aria-label', 'Cancel');
    box.bar.append(x);
    box.cancel = cancel;
    box.panel.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
    box.open = first => {
      modal = box;
      dialogs.append(box.panel);
      box.panel.showModal();
      first?.focus();
    };
    return box;
  }

  function sectionTitle(title) { return el('h3', 'sf-section-title', title); }
  function field(parent, label, input) {
    const row = el('label', 'sf-field');
    row.append(el('span', '', label), input);
    parent.append(row);
    return input;
  }
  function number(name, value, min, max) {
    const input = el('input');
    Object.assign(input, { type: 'number', name, value, min, max, step: 1 });
    return input;
  }
  function text(name, value) {
    const input = el('input');
    Object.assign(input, { type: 'text', name, value, spellcheck: false, maxLength: 120 });
    return input;
  }
  function choose(name, options, value) {
    const select = el('select');
    select.name = name;
    for (const [key, label] of options) select.add(new Option(label, key));
    select.value = value;
    return select;
  }
  function check(parent, name, label, checked) {
    const node = el('label', 'sf-check');
    const input = el('input');
    Object.assign(input, { type: 'checkbox', name, checked });
    node.append(input, document.createTextNode(label));
    parent.append(node);
    return input;
  }
  function exclusive(parent, name, options, value) {
    const row = el('div', 'sf-radios');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', name);
    for (const [key, title, boundary] of options) {
      const label = el('label');
      const input = el('input');
      Object.assign(input, { type: 'radio', name, value: key, checked: key === value, disabled: Boolean(boundary) });
      label.append(input, el('span', `sf-choice sf-choice-${key}`, title));
      if (boundary) label.title = boundary;
      row.append(label);
    }
    parent.append(row);
    return row;
  }

  function newDialog() {
    const box = makeModal('New Sprite');
    box.body.append(sectionTitle('Size'));
    const { maxSide } = formats;
    const width = field(box.body, 'Width (px)', number('width', newSize.width, 1, maxSide));
    const height = field(box.body, 'Height (px)', number('height', newSize.height, 1, maxSide));
    box.body.append(sectionTitle('Color Mode'));
    exclusive(box.body, 'Color Mode', [['rgba', 'RGBA'], ['gray', 'Grayscale', 'RGBA editor only'], ['indexed', 'Indexed', 'RGBA editor only']], 'rgba');
    box.body.append(sectionTitle('Background'));
    const colors = exclusive(box.body, 'Background', [['transparent', 'Transparent'], ['white', 'White'], ['black', 'Black']], newSize.background);
    const advanced = el('details', 'sf-advanced');
    advanced.append(el('summary', '', 'Advanced Options'), el('p', '', 'Pixel Ratio: Square Pixels (1:1). Non-square pixels are not supported.'));
    box.body.append(advanced, el('small', 'sf-note', 'Editable sprites use RGBA with opaque or transparent pixels.'));
    function create() {
      if (![width, height].every(input => input.value && input.checkValidity())) {
        box.message.textContent = `Choose dimensions from 1 to ${maxSide} pixels.`;
        (width.value && width.checkValidity() ? height : width).focus();
        return;
      }
      const background = colors.querySelector(':checked').value;
      newSize = { width: width.valueAsNumber, height: height.valueAsNumber, background };
      let name;
      do { name = `Sprite-${String(nextSprite++).padStart(4, '0')}`; } while (
        [...Sprite.state.docs, ...Sprite.state.recent].some(doc => basename(doc.name) === name));
      const item = Sprite.make(name, newSize.width, newSize.height);
      if (background !== 'transparent') {
        item.layers[0].cels[0] = Array(item.width * item.height).fill(background === 'white' ? '#ffffff' : '#000000');
      }
      item.dirty = true;
      box.dismiss(false);
      Sprite.add(item);
      Sprite.announce(`${name} created.`);
    }
    box.panel.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target.matches('input[type="number"]')) { event.preventDefault(); create(); }
    });
    box.actions.append(button('OK', create), button('Cancel', box.cancel));
    box.open(width);
    width.select();
  }

  function openDialog(recentFolder) {
    const box = makeModal('Open');
    const imported = new WeakMap();
    const files = el('input', 'sf-file-input');
    files.type = 'file';
    files.multiple = true;
    files.accept = '.ase,.aseprite,.png';
    files.setAttribute('aria-label', 'Files to open');
    const folder = el('input', 'sf-file-input');
    folder.type = 'file';
    folder.setAttribute('webkitdirectory', '');
    folder.setAttribute('aria-label', 'Folder to browse');
    const list = el('div', 'sf-open-list');
    const path = el('p', 'sf-note', recentFolder ? `Recent folder: ${recentFolder}. Select it again to grant access.` :
      'Choose sprite files or a folder. Only files you select are shared with this window.');
    const pickFiles = button('Choose Files…', () => files.click());
    const pickFolder = button('Choose Folder…', () => folder.click());
    box.body.append(path, pickFiles, pickFolder, files, folder, list);
    const open = button('Open', importSelected);
    open.disabled = true;
    box.actions.append(open, button('Cancel', box.cancel));
    let batch = [];
    function collect(chosen, directory) {
      if (!chosen.length || box.busy) return;
      batch = [...chosen].filter(file => !directory || supported.test(file.name));
      list.replaceChildren();
      box.message.textContent = '';
      for (const [index, file] of batch.entries()) {
        const label = check(list, String(index), file.webkitRelativePath || file.name, !directory && !imported.has(file));
        label.addEventListener('input', () => { open.disabled = !list.querySelector('input:checked'); });
      }
      if (!batch.length) box.message.textContent = 'This folder contains no .aseprite, .ase or .png files.';
      open.disabled = !list.querySelector('input:checked');
      (directory ? list.querySelector('input') : !open.disabled && open)?.focus?.();
    }
    function pick(input, directory) {
      input.addEventListener('change', () => {
        collect(input.files, directory);
        input.value = '';
      });
    }
    pick(files, false);
    pick(folder, true);
    box.body.addEventListener('dragover', event => event.preventDefault());
    box.body.addEventListener('drop', event => {
      event.preventDefault();
      collect(event.dataTransfer.files, false);
    });
    async function importSelected() {
      if (box.busy) return;
      const selections = [...list.querySelectorAll('input:checked')];
      if (!selections.length) return;
      box.busy = true;
      open.disabled = pickFiles.disabled = pickFolder.disabled = true;
      const errors = [];
      for (const checkbox of selections) {
        const file = batch[Number(checkbox.name)];
        if (imported.has(file)) { Sprite.select(imported.get(file)); checkbox.checked = false; continue; }
        try {
          const item = await importFile(file);
          imported.set(file, item.id);
          checkbox.checked = false;
        } catch (error) {
          errors.push(`${file.name}: ${error.message}`);
        }
      }
      box.busy = false;
      open.disabled = pickFiles.disabled = pickFolder.disabled = false;
      if (!errors.length) { box.dismiss(false); return; }
      box.message.textContent = errors.join('\n');
      open.focus();
    }
    box.open(pickFiles);
  }

  async function importFile(file) {
    let item;
    const isPNG = /\.png$/i.test(file.name);
    if (isPNG) {
      const { width, height, pixels } = await formats.readPNG(file);
      item = Sprite.make(file.name, width, height);
      item.layers[0].cels[0] = pixels;
    } else if (/\.(aseprite|ase)$/i.test(file.name)) {
      const decoded = await formats.readAseprite(file);
      item = Sprite.make(file.name, decoded.width, decoded.height, decoded.palette.length ? decoded.palette : undefined);
      Object.assign(item, { layers: decoded.layers, frames: decoded.frames, tags: decoded.tags });
      item.view.layer = item.layers.findIndex(layer => layer.kind === 'image');
    } else throw new Error('Choose an .aseprite, .ase or .png file.');
    const relative = file.webkitRelativePath;
    if (relative) item.browserFolder = relative.split('/')[0];
    if (!isPNG) item.savedFile = file.name;
    Sprite.add(item);
    Sprite.announce(`${file.name} opened.`);
    return item;
  }

  function nameFor(input, extension) {
    const value = input.value.trim();
    if (!value || /[\\/:*?"<>|\u0000-\u001f]/.test(value) || /^\.+$/.test(value)) {
      throw new Error('Enter a filename without path separators or reserved characters.');
    }
    return value.toLowerCase().endsWith(extension) || extension === '.aseprite' && value.toLowerCase().endsWith('.ase') ? value : `${basename(value)}${extension}`;
  }

  function downloadLink(name, blob) {
    const link = el('a', 'sf-download-link', `Download ${name}`);
    link.href = URL.createObjectURL(blob);
    link.download = name;
    return link;
  }

  function requestDownload(name, blob) {
    const link = downloadLink(name, blob);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
  }

  function saved(item, name, handle, complete) {
    item.name = item.savedFile = name;
    if (handle) writable.set(item.id, handle);
    else writable.delete(item.id);
    Sprite.markSaved(item);
    Sprite.announce(handle ? `${name} saved.` : `Download requested for ${name}. The original file was not overwritten.`);
    complete?.();
  }

  async function writeFile(handle, blob) {
    const stream = await handle.createWritable();
    try { await stream.write(blob); await stream.close(); }
    catch (error) { await stream.abort().catch(() => {}); throw error; }
  }

  function saveDialog(item, complete, abort) {
    const box = makeModal('Save As', abort);
    const filename = field(box.body, 'File name', text('filename', item.savedFile || `${basename(item.name)}.aseprite`));
    box.body.append(el('p', 'sf-note', 'Aseprite project (.aseprite or .ase) · Layers, cels, frame times, palette and tags. Download saves a copy; it cannot replace the original file.'));
    function submit() {
      try {
        const name = nameFor(filename, '.aseprite');
        requestDownload(name, formats.aseprite(item));
        box.dismiss(false);
        saved(item, name, null, complete);
      } catch (error) { box.message.textContent = error.message; }
    }
    const download = button('Download Copy', submit);
    box.actions.append(download);
    if (typeof window.showSaveFilePicker === 'function') box.actions.append(button('Save To…', async () => {
      if (box.busy) return;
      box.busy = download.disabled = filename.disabled = true;
      try {
        const name = nameFor(filename, '.aseprite');
        const blob = formats.aseprite(item);
        const handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Aseprite Project',
          accept: { 'application/octet-stream': ['.aseprite', '.ase'] } }] });
        await writeFile(handle, blob);
        box.dismiss(false);
        saved(item, handle.name, handle, complete);
      } catch (error) {
        box.message.textContent = error.name === 'AbortError' ? 'No file was saved.' : error.message;
      } finally { box.busy = download.disabled = filename.disabled = false; }
    }));
    box.actions.append(button('Cancel', box.cancel));
    filename.addEventListener('keydown', event => { if (event.key === 'Enter' && !box.busy) submit(); });
    box.open(filename);
    filename.select();
  }

  async function save(item = Sprite.doc(), complete, abort) {
    if (!item) return;
    const handle = writable.get(item.id);
    if (!handle) { saveDialog(item, complete, abort); return; }
    const box = makeModal('Saving Sprite');
    box.body.append(el('p', '', `Writing “${handle.name}”…`));
    box.busy = true;
    box.bar.lastElementChild.disabled = true;
    box.open();
    try {
      await writeFile(handle, formats.aseprite(item));
      box.dismiss();
      saved(item, handle.name, handle, complete);
    } catch (error) {
      box.dismiss();
      Sprite.announce(`Save failed: ${error.message}`);
      saveDialog(item, complete, abort);
    }
  }

  function close(id = Sprite.state.activeId, complete) {
    const item = byId(id);
    if (!item) return;
    const finish = () => {
      closedId = Sprite.state.recent.some(entry => entry.id === id) ? id : null;
      Sprite.close(id);
      complete?.();
    };
    if (!item.dirty) { finish(); return; }
    const box = makeModal('Unsaved Changes');
    box.body.append(el('p', '', `Save changes to “${item.name}” before closing?`));
    box.actions.append(button('Save', () => { box.dismiss(); void save(item, finish); }),
      button('Discard', () => { box.dismiss(false); finish(); }), button('Cancel', box.cancel));
    box.open(box.actions.lastElementChild);
  }

  function closeAll() {
    const ids = Sprite.state.docs.map(doc => doc.id);
    if (Sprite.state.activeId !== null) ids.splice(0, 0, ...ids.splice(ids.indexOf(Sprite.state.activeId), 1));
    function advance() { if (ids.length) close(ids.shift(), advance); }
    advance();
  }

  function exportImage() {
    const item = Sprite.doc();
    if (!item) return;
    const box = makeModal('Export As');
    const filename = field(box.body, 'Output File', text('filename', `${basename(item.name)}.png`));
    const format = field(box.body, 'Format', choose('format', [['png', 'PNG'], ['gif', 'Animated GIF']], 'png'));
    const frame = field(box.body, 'Frame', choose('frame', item.frames.map((_, i) => [i, `Frame ${i + 1}`]), String(item.view.frame)));
    const layer = field(box.body, 'Layers', choose('layer', layerChoices(item), ''));
    const scale = field(box.body, 'Resize', choose('scale', [1, 2, 3, 4].map(i => [i, `${i * 100}%`]), '1'));
    const animation = el('div');
    const scope = field(animation, 'Frames', choose('frames', [
      ['all', 'All Frames'], ['single', 'Selected Frame'],
      ...item.tags.map((tag, i) => [`tag:${i}`, `${tag.name} (${tag.from + 1}–${tag.to + 1})`])
    ], 'all'));
    const loop = check(animation, 'loop', 'Animation Loop', true);
    animation.append(el('p', 'sf-note', 'GIF supports up to 255 opaque colors per frame plus transparency. Alpha below 50% is transparent; GIF stores frame times in 10 ms units.'));
    const pngNote = el('p', 'sf-note', 'PNG exports one composited frame. Use Export Sprite Sheet for several frames.');
    box.body.append(animation, pngNote);
    function updateScope() {
      const animated = format.value === 'gif';
      animation.hidden = !animated;
      pngNote.hidden = animated;
      frame.closest('label').hidden = animated && scope.value !== 'single';
    }
    format.addEventListener('change', () => {
      filename.value = `${basename(filename.value)}.${format.value}`;
      box.message.textContent = '';
      updateScope();
    });
    scope.addEventListener('change', updateScope);
    updateScope();
    const submit = button('Export', async () => {
      if (box.busy) return;
      box.busy = submit.disabled = true;
      try {
        const name = nameFor(filename, `.${format.value}`);
        const index = Number(frame.value), resize = Number(scale.value);
        const blob = format.value === 'gif' ? formats.gif(item, {
          frame: scope.value === 'single' ? index : undefined,
          tag: scope.value.startsWith('tag:') ? item.tags[Number(scope.value.slice(4))] : undefined,
          loop: loop.checked, layerId: layer.value, scale: resize
        }) : await formats.framePNG(item, index, resize, layer.value);
        box.dismiss(false);
        requestDownload(name, blob);
        Sprite.announce(`Download requested for ${name}.`);
      } catch (error) { box.message.textContent = error.message; }
      finally { box.busy = submit.disabled = false; }
    });
    box.actions.append(submit, button('Cancel', box.cancel));
    box.open(filename);
  }

  function layerChoices(item) {
    return [['', 'Visible Layers'], ...item.layers.map(row => [row.id, row.name])];
  }

  function removeSheet(id, restore = false) {
    const draft = sheetDrafts.get(id);
    if (!draft) return;
    draft.cleanup?.();
    draft.panel.remove();
    sheetDrafts.delete(id);
    if (restore && draft.origin?.isConnected) draft.origin.focus({ preventScroll: true });
  }

  function restoreDraftFocus() {
    const draft = sheetDrafts.get(Sprite.state.activeId);
    if (!draft || draft.panel.hidden || modal) return false;
    const target = draft.focus?.isConnected && !draft.focus.disabled && draft.focus.getClientRects().length ? draft.focus : draft.first;
    target.focus({ preventScroll: true });
    return document.activeElement === target;
  }

  function exportSheet() {
    const item = Sprite.doc();
    if (!item) return;
    if (sheetDrafts.has(item.id)) { restoreDraftFocus(); return; }
    const box = makePanel('Export Sprite Sheet', 'sf-sheet');
    const draft = { panel: box.panel, origin: document.activeElement };
    sheetDrafts.set(item.id, draft);
    box.panel.addEventListener('focusin', event => { draft.focus = event.target; });
    const results = el('div', 'sf-sheet-results');
    const controls = el('div', 'sf-sheet-tabs');
    controls.setAttribute('role', 'tablist');
    controls.setAttribute('aria-label', 'Sprite Sheet Settings');
    const sections = new Map();
    let active = 'Sprite', expanded = false;
    const sectionHost = el('div', 'sf-sheet-pages');
    function navigate() {
      for (const [name, { toggle, section }] of sections) {
        section.hidden = !expanded && name !== active;
        toggle.setAttribute('aria-selected', String(expanded || name === active));
      }
    }
    for (const name of ['Layout', 'Sprite', 'Borders', 'Output']) {
      const toggle = tab(name, name === active, () => { active = name; expanded = false; navigate(); });
      const section = el('section', 'sf-sheet-page');
      section.setAttribute('aria-label', name);
      section.hidden = name !== active;
      sections.set(name, { toggle, section });
      sectionHost.append(section);
      controls.append(toggle);
    }
    const expand = button('▤', () => { expanded = !expanded; navigate(); });
    expand.setAttribute('aria-label', 'Expand or collapse all settings');
    controls.append(expand);
    const layoutPage = sections.get('Layout').section;
    const layout = field(layoutPage, 'Sheet Type', choose('layout', [['horizontal', 'Horizontal Strip'], ['vertical', 'Vertical Strip'], ['rows', 'By Rows'], ['columns', 'By Columns']], 'rows'));
    const columns = field(layoutPage, 'Columns', number('columns', 4, 1, 1024));
    const rows = field(layoutPage, 'Rows', number('rows', 4, 1, 1024));
    const changeLayout = () => { columns.closest('label').hidden = layout.value !== 'rows'; rows.closest('label').hidden = layout.value !== 'columns'; };
    layout.addEventListener('input', changeLayout);
    changeLayout();
    const merge = check(layoutPage, 'merge', 'Merge Duplicates', false);
    const empty = check(layoutPage, 'empty', 'Ignore Empty', false);
    const power = check(layoutPage, 'pot', 'Power of Two Size', false);
    layoutPage.append(el('small', 'sf-note', 'Packed and custom texture-size constraints are not available.'));

    const spritePage = sections.get('Sprite').section;
    spritePage.append(el('p', 'sf-target-label', item.name));
    const layer = field(spritePage, 'Layers', choose('layer', layerChoices(item), ''));
    const tagKey = ({ name, from, to, direction }) => JSON.stringify([name, from, to, direction]);
    const currentFrame = item.view.frame;
    const tag = field(spritePage, 'Frames', choose('tag', [
      ['', 'All Frames'], ['current', `Current Frame (${currentFrame + 1})`],
      ...item.tags.map(row => [tagKey(row), `${row.name} (${row.from + 1}–${row.to + 1})`])
    ], ''));
    spritePage.append(el('small', 'sf-note', 'Tilemap layers export as rendered pixels. Separate tilesets and sheets per layer or tag are not available.'));

    const borders = sections.get('Borders').section;
    const border = field(borders, 'Border Padding', number('border', 0, 0, 128));
    const gap = field(borders, 'Shape Padding', number('gap', 0, 0, 128));
    const inner = field(borders, 'Inner Padding', number('inner', 0, 0, 128));
    borders.append(el('small', 'sf-note', 'Padding is in pixels. Frames keep the full canvas; trim and extrude are not available.'));

    const output = sections.get('Output').section;
    const base = basename(item.name);
    const imageEnabled = check(output, 'imageEnabled', 'Output File (PNG)', true);
    const imageName = field(output, 'PNG File', text('imageName', `${base}.png`));
    const dataEnabled = check(output, 'dataEnabled', 'JSON Data', true);
    const dataName = field(output, 'JSON File', text('dataName', `${base}.json`));
    const dataFormat = field(output, 'Data Format', choose('dataFormat', [['hash', 'JSON Hash'], ['array', 'JSON Array']], 'hash'));
    const listTags = check(output, 'listTags', 'List Tags', true);
    const listLayers = check(output, 'listLayers', 'List Layers', true);
    const changeOutput = () => {
      imageName.disabled = !imageEnabled.checked;
      for (const input of [dataName, dataFormat, listTags, listLayers]) input.disabled = !dataEnabled.checked;
    };
    imageEnabled.addEventListener('input', changeOutput);
    dataEnabled.addEventListener('input', changeOutput);
    box.body.append(controls, sectionHost, results);

    let urls = [], revision = 0;
    function clearResults() {
      revision++;
      for (const url of urls) setTimeout(() => URL.revokeObjectURL(url), 30_000);
      urls = [];
      results.replaceChildren();
    }
    draft.cleanup = clearResults;
    const dismiss = () => { if (!box.busy) removeSheet(item.id, true); };
    const x = button('×', dismiss, 'sf-window-close');
    x.setAttribute('aria-label', 'Close Export Sprite Sheet');
    box.bar.append(x);
    box.panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.stopPropagation(); dismiss(); }
    });
    box.panel.addEventListener('input', () => { clearResults(); box.message.textContent = ''; });

    function build() {
      const selectedTag = item.tags.find(row => tagKey(row) === tag.value);
      if (tag.value && tag.value !== 'current' && !selectedTag) throw new Error('The chosen tag has changed. Select a different tag or reopen the settings.');
      if (tag.value === 'current' && !item.frames[currentFrame]) throw new Error('The chosen frame no longer exists.');
      const values = [border, gap, inner, ...(layout.value === 'rows' ? [columns] : layout.value === 'columns' ? [rows] : [])];
      if (values.some(input => !input.value || !input.checkValidity())) throw new Error('Check the layout and padding values.');
      const pngName = imageEnabled.checked ? nameFor(imageName, '.png') : null;
      const jsonName = dataEnabled.checked ? nameFor(dataName, '.json') : null;
      return { pngName, jsonName, ...formats.sheet(item, {
        base, imageName: pngName || undefined, layer: layer.value, tag: selectedTag, layout: layout.value,
        frame: tag.value === 'current' ? currentFrame : undefined,
        columns: columns.valueAsNumber, rows: rows.valueAsNumber, border: border.valueAsNumber, gap: gap.valueAsNumber,
        inner: inner.valueAsNumber, powerOfTwo: power.checked, ignoreEmpty: empty.checked, merge: merge.checked,
        array: dataFormat.value === 'array', listTags: listTags.checked, listLayers: listLayers.checked
      }) };
    }
    const preview = button('Preview', () => {
      clearResults();
      try {
        const out = build();
        out.image.className = 'sf-sheet-preview';
        out.image.setAttribute('aria-label', 'Sprite sheet preview');
        results.append(out.image);
        box.message.textContent = `${out.image.width} × ${out.image.height} px`;
      } catch (error) { box.message.textContent = error.message; }
    });
    const submit = button('Export', async () => {
      if (box.busy) return;
      box.busy = submit.disabled = preview.disabled = true;
      clearResults();
      const generation = revision;
      try {
        const out = build();
        if (!out.pngName && !out.jsonName) throw new Error('Select PNG, JSON, or both.');
        const links = [];
        const imageBlob = out.pngName && await formats.png(out.image);
        if (revision !== generation) return;
        if (imageBlob) links.push(downloadLink(out.pngName, imageBlob));
        if (out.jsonName) links.push(downloadLink(out.jsonName, new Blob([JSON.stringify(out.data, null, 2)], { type: 'application/json' })));
        urls = links.map(link => link.href);
        results.append(...links);
        box.message.textContent = `Sheet generated · ${out.image.width} × ${out.image.height} px. Download each output below the settings.`;
      } catch (error) { box.message.textContent = error.message; }
      finally { box.busy = submit.disabled = preview.disabled = false; }
    });
    box.actions.append(preview, submit, button('Cancel', dismiss));
    dialogs.append(box.panel);
    draft.first = sections.get('Sprite').toggle;
    draft.first.focus();
  }

  function init() {
    tabs = document.querySelector('#tabs');
    tabs.setAttribute('role', 'tablist');
    home = document.querySelector('#home');
    dialogs = document.querySelector('#file-dialogs');
    homeMode = 'home';
    Sprite.subscribe(render);
    render();
  }

  const commands = {
    New: newDialog, Open: () => openDialog(), 'Open Recent': () => {
      showHome(); (home.querySelector('#sf-recent-files button') || home.querySelector('#sf-recent-files h2')).focus();
    },
    'Reopen Closed File': () => { if (!closedId || !Sprite.openRecent(closedId)) Sprite.announce('No closed saved sprite to reopen.'); },
    Save: () => void save(), 'Save As': () => { const item = Sprite.doc(); if (item) saveDialog(item); },
    Close: () => close(), 'Close All': closeAll, Export: exportImage, 'Export As': exportImage,
    'Export Sprite Sheet': exportSheet, 'Recover Files': () => showHome('recovery'), Home: () => showHome()
  };
  return { init, commands, close, restoreDraftFocus };
})();