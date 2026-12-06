(() => {
  'use strict';

  const trashId = 'trash';
  const date = (day, time = '09:00:00') => `2026-06-${day}T${time}Z`;
  const folder = (id, parent, name, fields = {}) => ({ id, parent, name, kind: 'folder', size: 0, ...fields });
  const text = (id, parent, name, body, fields = {}) => ({
    id, parent, name, kind: 'text', size: new TextEncoder().encode(body).length, text: body, ...fields,
  });
  const audio = (id, parent, name, src, size, modified, fields = {}) => ({
    id, parent, name, kind: 'audio', src, size, modified, ...fields,
  });

  function fixture() {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900" width="900" height="900"><rect width="900" height="900" fill="#e2e0cc"/><path d="M-50 670Q265 735 572 571T950 461V900H-50Z" fill="#42584c"/><path d="M-50 768Q265 816 530 650T950 565V900H-50Z" fill="#243e37"/><circle cx="658" cy="268" r="105" fill="#dbb77e"/><path d="M0 420Q260 358 496 416T900 360" fill="none" stroke="#7e8365" stroke-width="8"/><text x="80" y="200" font-family="serif" font-size="82" fill="#203633">Greywater</text><text x="84" y="263" font-family="sans-serif" font-size="24" letter-spacing="6" fill="#203633">THE SESSIONS</text></svg>`;
    return [
      folder('root', null, 'Macintosh HD'),
      folder('home', 'root', 'Engineer'),
      folder('applications', 'root', 'Applications'),
      folder('studio', 'root', 'Studio'),
      folder('desktop', 'home', 'Desktop'),
      folder('documents', 'home', 'Documents'),
      folder('downloads', 'home', 'Downloads'),
      folder('greywater', 'studio', 'Greywater'),
      folder('library', 'studio', 'Sound Library'),
      folder('project', 'greywater', 'Project'),
      folder('delivery', 'greywater', 'Delivery'),
      folder('listening', 'greywater', 'Listening'),
      folder('stems', 'project', 'Stems'),
      folder('archive', 'delivery', 'Archive'),
      folder('artwork', 'greywater', 'Artwork'),
      folder('references', 'documents', 'Session References'),
      audio('project-mix', 'project', 'Mix.wav', 'assets/project.wav', 192044, date('18', '16:42:14'), { duration: 6, sampleRate: 16000, channels: 1, bitDepth: 16, author: 'Bea Ward' }),
      audio('delivery-mix', 'delivery', 'Mix.wav', 'assets/delivery.wav', 160044, date('16', '10:19:29'), { duration: 5, sampleRate: 16000, channels: 1, bitDepth: 16, author: 'Bea Ward', tags: ['Approved'], shared: true }),
      audio('listening-mix', 'listening', 'Mix Check.wav', 'assets/delivery.wav', 160044, date('17', '13:52:19'), { duration: 5, sampleRate: 16000, channels: 1, bitDepth: 16, author: 'Ida Gale' }),
      audio('archived-mix', 'archive', 'Mix 2026-06-12.wav', 'assets/delivery.wav', 160044, date('12', '11:41:00'), { duration: 5, sampleRate: 16000, channels: 1, bitDepth: 16 }),
      text('mix-notes', 'project', 'Mix Notes.txt', 'GREYWATER — MIX NOTES\n\nLift the bridge vocal 1 dB. Leave 1.2 dB of headroom at the loudest peak.\n\nKeep the June 16 master intact. Put the new print in Delivery as Bridge Revision.wav.', { modified: date('18', '16:18:00') }),
      text('stem-notes', 'stems', 'Stem Notes.txt', 'Start all exports at bar 1. Keep the two-bar count-in and tail.\nDeliver the vocal dry as well as through the mix bus.'),
      text('cue-sheet', 'listening', 'Cue Sheet.txt', 'LISTENING PASS\n\nThe June 18 Project print opens with a different phrase from the June 16 delivery. Compare before marking a file for review.', { shared: true }),
      text('tracklist', 'delivery', 'Tracklist.txt', '01  Long Run\n02  Greywater\n03  Borrowed Lights\n'),
      text('credits', 'delivery', 'Credits.txt', 'Greywater Sessions\n\nMix engineer: Bea Ward\nAssistant engineer: Ida Gale\n', { tags: ['Approved'] }),
      text('sample-log', 'library', 'Room Tone Log.txt', 'Room A\nMic pair: spaced omnis\nAfter the last take, capture 30 seconds of the room with musicians seated.'),
      text('desk-log', 'desktop', 'Today.txt', 'Print the Greywater review reference. Compare Project with the delivered master. Send listening notes after the evening session.', { tags: ['Review'] }),
      text('room-plan', 'documents', 'Studio Call.txt', 'June 18 · Room B\n14:00 Playback\n16:30 Label review\n18:00 Delivery checkpoint'),
      text('reference-notes', 'references', 'Loudness Notes.txt', 'The approved reference is a listening guide, not a broadcast target.'),
      text('label-email', 'downloads', 'Label Notes.txt', 'Please include the mix and tracklist. Leave the original delivery master in place.'),
      text('workspace-apps', 'applications', 'Studio Tools.txt', 'This sample contains readable records only. System applications are not installed or launched from File Bay.'),
      { id: 'cover-art', parent: 'artwork', name: 'Greywater Cover.svg', kind: 'image', src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artwork)}`, size: new TextEncoder().encode(artwork).length, tags: ['Approved'], shared: true },
      { id: 'delivery-alias', parent: 'desktop', name: 'Delivery alias', kind: 'alias', target: 'delivery', size: 0 },
      text('old-cues', trashId, 'Old Cue Notes.txt', 'Replaced draft cue notes.', { originalParent: 'listening', modified: date('10') }),
      text('hidden-notes', 'project', '.Session Markers.txt', 'Bar 1 · start\nBar 57 · bridge\nBar 89 · tail', { hidden: true }),
    ].map(record => ({ created: date('02'), modified: date('14'), tags: [], ...record }));
  }

  const nameKey = name => name.normalize('NFC').toLocaleLowerCase('en-US');
  const kinds = { folder: 'Folder', audio: 'WAV audio', text: 'Plain text', image: 'Image', alias: 'Alias' };
  const parts = entry => {
    const dot = entry.kind === 'folder' ? -1 : entry.name.lastIndexOf('.');
    return dot > 0 ? [entry.name.slice(0, dot), entry.name.slice(dot)] : [entry.name, ''];
  };
  const invalidName = name => !name || /^[.]/u.test(name) || /[:/\u0000-\u001f]/u.test(name) || new TextEncoder().encode(name).length > 255;
  const bytes = size => `${size.toLocaleString('en-US')} bytes`;
  const shortDate = value => `${value.slice(0, 10)} ${value.slice(11, 19)}`;
  const idOf = value => typeof value === 'string' ? value : value?.id;
  const colors = { Red: '#f13535', Orange: '#e58415', Yellow: '#e3b120', Green: '#43a861', Blue: '#2785ea', Purple: '#a369da', Gray: '#868a92' };

  function mount(app) {
    const records = new Map(fixture().map(entry => [entry.id, entry]));
    const trashRoot = folder(trashId, null, 'Trash', { created: date('02'), modified: date('02'), tags: [] });
    const tags = { Review: colors.Blue, Approved: colors.Green };
    const fixed = new Set(['root', 'home', 'studio', 'desktop', 'documents', 'downloads', 'applications', trashId]);
    const recentlyOpened = new Set();
    const past = [];
    const future = [];
    let serial = 0;
    let clipboard = [];
    let activeDialog;
    let noticeTimer;
    let notice;

    const get = id => id === trashId ? trashRoot : records.get(id);
    const children = id => Array.from(records.values()).filter(entry => entry.parent === id);
    function ancestors(id) {
      const path = [];
      for (let entry = get(id); entry; entry = get(entry.parent)) path.push(entry);
      return path.reverse();
    }
    const inTrash = id => ancestors(id).some(entry => entry.id === trashId);
    const live = id => records.has(id) && !inTrash(id);
    const all = () => Array.from(records.values()).filter(entry => !inTrash(entry.id));
    const recents = () => Array.from(recentlyOpened).reverse().filter(live).map(get);
    function open(value) {
      const id = idOf(value);
      if (!live(id) || get(id).kind === 'folder') return;
      recentlyOpened.delete(id);
      recentlyOpened.add(id);
      app.changed();
    }
    const selected = () => Array.from(app.nav.selectedIds(), value => get(idOf(value))).filter(Boolean);
    const currentFolder = () => idOf(app.nav.activeFolder());
    const writable = id => live(id) && get(id).kind === 'folder';
    const editable = entry => entry && !fixed.has(entry.id) && live(entry.id);
    const have = predicate => {
      const entries = selected();
      return entries.length > 0 && entries.every(predicate);
    };
    const canEdit = () => have(editable);
    const canCopy = () => have(entry => entry.id !== 'root' && live(entry.id));
    const canPaste = () => clipboard.length > 0 && writable(currentFolder());
    const canMoveHere = () => canPaste() && clipboard.map(get).every(editable) && clipboard.some(id => get(id).parent !== currentFolder());
    const canGroup = () => {
      const parent = currentFolder();
      return writable(parent) && have(entry => entry.parent === parent && editable(entry));
    };
    const hasTrashSelection = () => have(entry => entry.parent === trashId);
    const canTag = canCopy;
    const labelPath = id => ancestors(id).filter(entry => entry.id !== 'root' || entry.id === id).map(entry => entry.name).join(' › ');
    const trimName = value => value.trim().normalize('NFC');
    const freshId = () => `item-${++serial}`;
    const now = () => new Date().toISOString();

    function notify(message) {
      if (!notice) {
        notice = element('div', { class: 'fb-operation-notice', role: 'status' });
        app.$('#floating').append(notice);
      }
      clearTimeout(noticeTimer);
      notice.hidden = false;
      notice.textContent = message;
      noticeTimer = setTimeout(() => { notice.hidden = true; }, 3200);
    }

    function transaction() {
      const updates = new Map();
      const tagUpdates = new Map();
      function items(parent) {
        const result = [];
        for (const entry of records.values()) {
          if (!updates.has(entry.id) && entry.parent === parent) result.push(entry);
        }
        for (const entry of updates.values()) {
          if (entry.parent === parent) result.push(entry);
        }
        return result;
      }
      function commit(label) {
        if (!updates.size && !tagUpdates.size) return;
        const patch = {
          label,
          entries: Array.from(updates, ([id, next]) => [id, get(id), next]),
          tags: Array.from(tagUpdates, ([id, next]) => [id, tags[id], next]),
        };
        apply(patch, 'redo');
        past.push(patch);
        future.length = 0;
        app.changed();
      }
      return { items, put: entry => updates.set(entry.id, entry), tag: (label, color) => tagUpdates.set(label, color), commit };
    }

    function apply(patch, direction) {
      for (const [id, before, after] of patch.entries) {
        const record = direction === 'redo' ? after : before;
        if (record) records.set(id, record);
        else records.delete(id);
      }
      for (const [id, before, after] of patch.tags) {
        const color = direction === 'redo' ? after : before;
        if (color) tags[id] = color;
        else delete tags[id];
      }
    }

    function travel(from, to, direction) {
      const patch = from.pop();
      apply(patch, direction);
      to.push(patch);
      app.changed();
      notify(`${direction === 'redo' ? 'Redid' : 'Undid'} ${patch.label}`);
    }

    function topLevel(entries) {
      const ids = new Set(entries.map(entry => entry.id));
      return entries.filter(entry => !ancestors(entry.parent).some(parent => ids.has(parent.id)));
    }
    const collision = (rows, name) => rows.find(entry => nameKey(entry.name) === nameKey(name));
    function uniqueName(rows, base, extension, suffix = '') {
      let name = `${base}${suffix}${extension}`;
      for (let index = 2; collision(rows, name); index++) name = `${base}${suffix} ${index}${extension}`;
      return name;
    }
    const trashRecord = entry => ({ ...entry, originalParent: entry.parent, parent: trashId });
    function moveRecord(entry, parent, name) {
      const { originalParent, ...fields } = entry;
      return { ...fields, parent, name };
    }
    function copyTree(tx, entry, parent, name) {
      const duplicate = { ...entry, id: freshId(), parent, name, created: now(), shared: false };
      tx.put(duplicate);
      for (const child of tx.items(entry.id)) copyTree(tx, child, duplicate.id, child.name);
      return duplicate.id;
    }
    function selectAfter(id, reveal = false) {
      if (reveal) app.nav.reveal(id);
      else app.nav.select(id);
      app.nav.focusSelection();
    }

    function element(tag, attrs = {}, textValue) {
      const node = document.createElement(tag);
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
      if (textValue !== undefined) node.textContent = textValue;
      return node;
    }
    function modal(title, content) {
      if (activeDialog) return;
      const origin = document.activeElement;
      const dialog = element('dialog', { class: 'fb-operation-dialog', 'aria-labelledby': 'fb-operation-title' });
      const heading = element('h2', { id: 'fb-operation-title' }, title);
      const body = element('div', { class: 'fb-operation-body' });
      const error = element('p', { class: 'fb-operation-error', role: 'alert', hidden: '' });
      const actions = element('div', { class: 'fb-operation-buttons' });
      dialog.append(heading, body, error, actions);
      let afterClose;
      const close = next => { afterClose = next; dialog.close(); };
      const showError = message => { error.hidden = !message; error.textContent = message || ''; };
      const action = (label, run = () => close(), variant = '') => {
        const button = element('button', { type: 'button', class: variant }, label);
        button.addEventListener('click', run);
        actions.append(button);
        return button;
      };
      const acceptOnEnter = (input, button) => input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); button.click(); }
      });
      const focus = content({ body, action, close, showError, acceptOnEnter });
      dialog.addEventListener('close', () => {
        dialog.remove();
        activeDialog = null;
        if (origin?.isConnected && origin !== document.body) origin.focus();
        else app.nav.focusSelection();
        afterClose?.();
      }, { once: true });
      app.$('#floating').append(dialog);
      activeDialog = dialog;
      dialog.showModal();
      focus?.focus();
      return dialog;
    }
    function field(container, labelText, control) {
      const label = element('label', { class: 'fb-operation-field' });
      label.append(element('span', {}, labelText), control);
      container.append(label);
      return control;
    }
    function input(value = '', attrs = {}) {
      const node = element('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', ...attrs });
      node.value = value;
      return node;
    }
    function options(entries) {
      const control = element('select');
      for (const [value, label] of entries) control.append(element('option', { value }, label));
      return control;
    }
    function nameDialog(title, label, value, confirm, save) {
      let name;
      const dialog = modal(title, ({ body, action, close, showError, acceptOnEnter }) => {
        name = field(body, label, input(value));
        action('Cancel');
        const accept = action(confirm, () => {
          const result = trimName(name.value);
          if (invalidName(result)) return showError('Enter a name without a leading period, colon, or slash (up to 255 bytes).');
          const error = save(result, close);
          if (error) showError(error);
        }, 'primary');
        acceptOnEnter(name, accept);
        return name;
      });
      if (dialog) name.select();
    }
    function newFolder(withSelection) {
      const parent = currentFolder();
      const members = withSelection ? selected() : [];
      const candidate = uniqueName(children(parent), withSelection ? 'New Folder With Items' : 'untitled folder', '');
      nameDialog(withSelection ? 'New Folder with Selection' : 'New Folder', 'Name', candidate, 'Create', (name, close) => {
        if (collision(children(parent), name)) return 'An item already has that name in this folder.';
        close(() => {
          const tx = transaction();
          const id = freshId();
          tx.put(folder(id, parent, name, { created: now(), modified: now(), tags: [] }));
          for (const entry of members) tx.put(moveRecord(entry, id, entry.name));
          tx.commit(withSelection ? 'New Folder with Selection' : 'New Folder');
          selectAfter(id);
        });
      });
    }
    function rename() {
      const entries = selected();
      if (entries.length === 1) {
        const [entry] = entries;
        nameDialog('Rename', 'Name', entry.name, 'Rename', (name, close) => {
          if (collision(children(entry.parent).filter(row => row.id !== entry.id), name)) return 'An item already has that name in this folder.';
          close(() => {
            if (name === entry.name) return;
            const tx = transaction();
            tx.put({ ...entry, name });
            tx.commit('Rename');
            app.nav.focusSelection();
          });
        });
        return;
      }
      modal(`Rename ${entries.length} Finder Items`, ({ body, action, close, showError }) => {
        const mode = field(body, 'Rename method', options([['replace', 'Replace Text'], ['add', 'Add Text'], ['format', 'Format']]));
        const fields = element('div', { class: 'fb-operation-fields' });
        const preview = element('p', { class: 'fb-operation-example', 'aria-live': 'polite' });
        body.append(fields, preview);
        let proposed;
        function updateFields() {
          fields.replaceChildren();
          showError();
          if (mode.value === 'replace') {
            const find = field(fields, 'Find', input());
            const replacement = field(fields, 'Replace with', input());
            proposed = entry => find.value ? entry.name.split(find.value).join(replacement.value) : null;
          } else if (mode.value === 'add') {
            const added = field(fields, 'Text', input());
            const position = field(fields, 'Where', options([['after', 'After Name'], ['before', 'Before Name']]));
            proposed = entry => {
              const [stem, ext] = parts(entry);
              return added.value ? (position.value === 'before' ? `${added.value}${stem}${ext}` : `${stem}${added.value}${ext}`) : null;
            };
          } else {
            const format = field(fields, 'Name Format', options([['index', 'Name and Index'], ['counter', 'Name and Counter'], ['date', 'Name and Date']]));
            const custom = field(fields, 'Custom Format', input(entries[0].kind === 'folder' ? 'Folder' : 'Item'));
            const position = field(fields, 'Where', options([['after', 'After Name'], ['before', 'Before Name']]));
            const start = field(fields, 'Start numbers at', input('1', { inputmode: 'numeric' }));
            format.addEventListener('change', () => { start.parentNode.hidden = format.value === 'date'; });
            proposed = (entry, index) => {
              if (!custom.value.trim() || (format.value !== 'date' && !/^[0-9]{1,8}$/u.test(start.value))) return null;
              const value = format.value === 'date'
                ? `${now().slice(0, 10)}${index ? ` ${index + 1}` : ''}`
                : String(Number(start.value) + index).padStart(format.value === 'counter' ? 5 : 1, '0');
              return `${position.value === 'before' ? `${value} ${custom.value}` : `${custom.value} ${value}`}${parts(entry)[1]}`;
            };
          }
          updatePreview();
        }
        function updatePreview() {
          const name = proposed(entries[0], 0);
          preview.textContent = name ? `Example: ${name}` : 'Enter the text or format to use.';
        }
        body.addEventListener('input', updatePreview);
        mode.addEventListener('change', updateFields);
        updateFields();
        action('Cancel');
        action('Rename', () => {
          const ids = new Set(entries.map(entry => entry.id));
          const siblings = new Map();
          const changes = entries.map((entry, index) => ({ ...entry, name: trimName(proposed(entry, index) || '') }));
          for (const entry of changes) {
            if (invalidName(entry.name)) return showError('Check the format. Every item needs a valid name.');
            if (!siblings.has(entry.parent)) siblings.set(entry.parent, children(entry.parent).filter(row => !ids.has(row.id)));
            const rows = siblings.get(entry.parent);
            if (collision(rows, entry.name)) return showError(`“${entry.name}” would appear twice in ${get(entry.parent).name}.`);
            rows.push(entry);
          }
          close(() => {
            const tx = transaction();
            for (const entry of changes) if (get(entry.id).name !== entry.name) tx.put(entry);
            tx.commit('Rename');
          });
        }, 'primary');
        return mode;
      });
    }

    function duplicate() {
      const tx = transaction();
      let id;
      for (const entry of topLevel(selected())) {
        const [stem, ext] = parts(entry);
        id = copyTree(tx, entry, entry.parent, uniqueName(tx.items(entry.parent), stem, ext, ' copy'));
      }
      tx.commit('Duplicate');
      selectAfter(id);
    }
    function copy() {
      const items = topLevel(selected());
      clipboard = items.map(entry => entry.id);
      app.changed();
      notify(items.length === 1 ? `Copied “${items[0].name}” from ${labelPath(items[0].parent)}` : `Copied ${items.length} items`);
      app.nav.focusSelection();
    }

    function conflict(tx, entry, existing, parent, mode, next) {
      modal(`An item named “${entry.name}” already exists in “${get(parent).name}”.`, ({ body, action, close, showError, acceptOnEnter }) => {
        body.append(element('p', {}, 'Compare the items before replacing the existing one or keeping both under different names.'));
        const comparison = element('table', { class: 'fb-operation-comparison', 'aria-label': 'Existing and incoming item information' });
        const head = comparison.createTHead().insertRow();
        for (const value of ['Information', 'Existing', 'Incoming']) head.append(element('th', { scope: 'col' }, value));
        const table = comparison.createTBody();
        for (const [title, display] of [
          ['Name', item => item.name], ['Where', item => labelPath(item.parent)],
          ['Kind', item => kinds[item.kind]], ['Size', item => item.kind === 'folder' ? `${tx.items(item.id).length} items` : bytes(item.size)],
          ['Modified', item => shortDate(item.modified)],
        ]) {
          const row = table.insertRow();
          row.append(element('th', { scope: 'row' }, title), element('td', {}, display(existing)), element('td', {}, display(entry)));
        }
        body.append(comparison);
        const [stem, ext] = parts(entry);
        const suggested = uniqueName(tx.items(parent), stem, ext, ' copy');
        const name = field(body, mode === 'Copy' ? 'Name of the copy' : 'Name of the incoming item', input(suggested));
        const stop = action('Stop');
        if (!fixed.has(existing.id) && !ancestors(entry.id).some(item => item.id === existing.id)) {
          action('Replace', () => close(() => next(entry.name, existing)), 'destructive');
        }
        const keep = action('Keep Both', () => {
          const picked = trimName(name.value);
          if (invalidName(picked)) return showError('Enter a valid name for the incoming item.');
          if (collision(tx.items(parent), picked)) return showError(`“${picked}” is already used in ${get(parent).name}.`);
          close(() => next(picked));
        }, 'primary');
        acceptOnEnter(name, keep);
        return stop;
      });
    }

    function transfer(entries, destination, mode, reveal = false) {
      const tx = transaction();
      const items = topLevel(entries);
      if (!writable(destination)) return notify('Choose a folder before transferring these items.');
      if (items.some(entry => ancestors(destination).some(parent => parent.id === entry.id))) {
        return notify('A folder cannot be put inside itself or one of its subfolders.');
      }
      const moving = mode === 'Move';
      let selectedId;
      function advance(index) {
        if (index === items.length) {
          if (!selectedId) return notify('These items are already in this folder.');
          tx.commit(mode);
          selectAfter(selectedId, reveal);
          return;
        }
        const entry = items[index];
        if (moving && entry.parent === destination) return advance(index + 1);
        const existing = collision(tx.items(destination), entry.name);
        function add(name, replaced) {
          if (replaced) tx.put(trashRecord(replaced));
          if (moving) {
            tx.put(moveRecord(entry, destination, name));
            selectedId = entry.id;
          } else {
            selectedId = copyTree(tx, entry, destination, name);
          }
          advance(index + 1);
        }
        if (existing) conflict(tx, entry, existing, destination, mode, add);
        else add(entry.name);
      }
      advance(0);
    }
    function transferClipboard(mode) {
      const entries = clipboard.map(get);
      if (entries.some(entry => !entry || !live(entry.id))) return notify('A copied item is no longer available. Copy the items again.');
      transfer(entries, currentFolder(), mode);
    }
    function moveToFolder() {
      const entries = topLevel(selected());
      const illegal = new Set(entries.map(entry => entry.id));
      const destinations = all().filter(entry => entry.kind === 'folder' && !ancestors(entry.id).some(parent => illegal.has(parent.id)));
      modal('Move to Folder', ({ body, action, close }) => {
        const target = field(body, 'Destination', options(destinations.map(entry => [entry.id, labelPath(entry.id)])));
        if (destinations.some(entry => entry.id === currentFolder())) target.value = currentFolder();
        action('Cancel');
        action('Move', () => close(() => transfer(entries, target.value, 'Move', currentFolder() !== target.value)), 'primary');
        return target;
      });
    }
    function moveToTrash() {
      const tx = transaction();
      for (const entry of topLevel(selected())) tx.put(trashRecord(entry));
      tx.commit('Move to Trash');
      app.nav.focusSelection();
    }
    function putBack() {
      const entries = selected();
      const tx = transaction();
      for (const entry of entries) {
        const parent = entry.originalParent;
        if (!writable(parent)) return notify(`The original folder for “${entry.name}” is unavailable. Choose Move to Folder to restore it elsewhere.`);
        if (collision(tx.items(parent), entry.name)) return notify(`An item named “${entry.name}” is already in ${get(parent).name}. Rename that item first.`);
        tx.put(moveRecord(entry, parent, entry.name));
      }
      tx.commit('Put Back');
      selectAfter(entries[0].id, true);
    }
    function confirmErase(entries, allItems) {
      const roots = new Set(entries.map(entry => entry.id));
      const doomed = new Set();
      for (const entry of records.values()) {
        if (ancestors(entry.id).some(ancestor => roots.has(ancestor.id))) doomed.add(entry.id);
      }
      const title = allItems ? 'Permanently erase the items in the Trash?' : 'Delete the selected items immediately?';
      const confirm = allItems ? 'Empty Trash' : 'Delete';
      modal(title, ({ body, action, close }) => {
        const subject = entries.length === 1 ? `“${entries[0].name}”` : `${entries.length} items and their contents`;
        body.append(element('p', {}, `${subject} will be erased from File Bay. You can’t undo this action.`));
        const cancel = action('Cancel');
        action(confirm, () => close(() => {
          for (const id of doomed) {
            records.delete(id);
            recentlyOpened.delete(id);
          }
          const referencesErasedItem = entry => entry && (doomed.has(entry.parent) || doomed.has(entry.originalParent));
          const barrier = past.findLastIndex(patch => patch.entries.some(([id, before, after]) => doomed.has(id) || referencesErasedItem(before) || referencesErasedItem(after)));
          if (barrier >= 0) past.splice(0, barrier + 1);
          future.length = 0;
          app.changed();
          app.nav.focusSelection();
          notify(allItems ? 'Trash emptied' : 'Items deleted');
        }), 'destructive');
        return cancel;
      });
    }

    function makeAlias() {
      const tx = transaction();
      let id;
      for (const entry of selected()) {
        id = freshId();
        const name = uniqueName(children(entry.parent), entry.name, '', ' alias');
        tx.put({ id, parent: entry.parent, name, kind: 'alias', target: entry.kind === 'alias' ? entry.target : entry.id, size: 0, tags: [], created: now(), modified: now() });
      }
      tx.commit('Make Alias');
      selectAfter(id);
    }
    function showOriginal() {
      const entry = selected()[0];
      if (!live(entry.target)) return notify(`The original item for “${entry.name}” is not available.`);
      selectAfter(entry.target, true);
    }

    function editTags() {
      const entries = selected();
      const names = Object.keys(tags);
      modal('Edit Tags', ({ body, action, close, showError, acceptOnEnter }) => {
        body.append(element('p', {}, entries.length === 1 ? entries[0].name : `${entries.length} selected items`));
        const toggles = new Map();
        for (const name of names) {
          const count = entries.filter(entry => entry.tags.includes(name)).length;
          const control = element('input', { type: 'checkbox' });
          control.checked = count === entries.length;
          control.indeterminate = count > 0 && count < entries.length;
          const label = element('label', { class: 'fb-operation-tag' });
          const dot = element('span', { class: 'fb-operation-tag-dot', 'aria-hidden': 'true' });
          dot.style.backgroundColor = tags[name];
          label.append(control, dot, document.createTextNode(name));
          body.append(label);
          toggles.set(name, control);
        }
        const newTag = field(body, 'Add a tag', input());
        const cancel = action('Cancel');
        const done = action('Done', () => {
          const name = trimName(newTag.value);
          if (name && (name.length > 32 || !validTagName(name))) return showError('Enter a tag name of up to 32 characters without control characters.');
          const actualName = names.find(tag => nameKey(tag) === nameKey(name)) || name;
          close(() => {
            const tx = transaction();
            if (actualName && !Object.hasOwn(tags, actualName)) tx.tag(actualName, colors.Gray);
            for (const entry of entries) {
              const next = new Set(entry.tags);
              for (const [tag, control] of toggles) {
                if (control.indeterminate) continue;
                if (control.checked) next.add(tag);
                else next.delete(tag);
              }
              if (actualName) next.add(actualName);
              if (next.size !== entry.tags.length || entry.tags.some(tag => !next.has(tag))) tx.put({ ...entry, tags: [...next] });
            }
            tx.commit('Edit Tags');
          });
        }, 'primary');
        acceptOnEnter(newTag, done);
        return toggles.values().next().value || cancel;
      });
    }
    function validTagName(name) {
      return name && !Object.hasOwn(Object.prototype, name) && !/[\u0000-\u001f]/u.test(name);
    }
    function manageTags() {
      modal('Tags', ({ body, action, close, showError }) => {
        const editor = element('div', { class: 'fb-operation-tag-settings' });
        body.append(editor);
        const rows = new Map();
        const addRow = (original = '', color = colors.Gray) => {
          const row = element('div', { class: 'fb-operation-tag-setting' });
          const name = input(original, { 'aria-label': original ? `Name for ${original}` : 'New tag name', maxlength: '32' });
          const chooser = options(Object.entries(colors).map(([label, value]) => [value, label]));
          chooser.setAttribute('aria-label', original ? `Color for ${original}` : 'New tag color');
          chooser.value = color;
          const remove = element('button', { type: 'button', 'aria-label': original ? `Remove ${original}` : 'Remove new tag' }, '−');
          const fields = { original, name, chooser };
          remove.addEventListener('click', () => { rows.delete(row); row.remove(); add.focus(); });
          row.append(name, chooser, remove);
          rows.set(row, fields);
          editor.append(row);
          return name;
        };
        const add = element('button', { type: 'button', class: 'fb-operation-add-tag' }, '+ Add Tag');
        add.addEventListener('click', () => addRow().focus());
        body.append(add);
        for (const [name, color] of Object.entries(tags)) addRow(name, color);
        action('Cancel');
        action('Done', () => {
          const existingLabels = Object.keys(tags);
          const labels = new Map();
          const remap = new Map();
          const used = new Set();
          for (const { original, name, chooser } of rows.values()) {
            const next = trimName(name.value);
            if (!validTagName(next)) return showError('Enter a valid name for each tag or remove the unused row.');
            if (used.has(nameKey(next))) return showError(`“${next}” is already a tag.`);
            used.add(nameKey(next));
            labels.set(next, chooser.value);
            if (original) remap.set(original, next);
          }
          close(() => {
            const tx = transaction();
            for (const name of existingLabels) if (!labels.has(name)) tx.tag(name, undefined);
            for (const [name, color] of labels) if (tags[name] !== color) tx.tag(name, color);
            for (const entry of records.values()) {
              const next = entry.tags.map(tag => remap.get(tag)).filter(Boolean);
              if (next.length !== entry.tags.length || next.some((tag, index) => tag !== entry.tags[index])) tx.put({ ...entry, tags: next });
            }
            tx.commit('Manage Tags');
          });
        }, 'primary');
        return editor.querySelector('input') || add;
      });
    }

    const command = (label, key, enabled, run) => ({ label, key, enabled, run });
    Object.assign(app.commands, {
      'new-folder': command('New Folder', '⇧⌘N', () => writable(currentFolder()), () => newFolder(false)),
      'new-folder-selection': command('New Folder with Selection', '⌃⌘N', canGroup, () => newFolder(true)),
      rename: command('Rename', 'Return', canEdit, rename),
      duplicate: command('Duplicate', '⌘D', canEdit, duplicate),
      copy: command('Copy', '⌘C', canCopy, copy),
      paste: command(() => `Paste ${clipboard.length > 1 ? `${clipboard.length} Items` : 'Item'}`, '⌘V', canPaste, () => transferClipboard('Copy')),
      'move-here': command('Move Item Here', '⌥⌘V', canMoveHere, () => transferClipboard('Move')),
      'move-to-folder': command('Move to Folder…', '', () => canEdit() || hasTrashSelection(), moveToFolder),
      trash: command('Move to Trash', '⌘⌫', canEdit, moveToTrash),
      'put-back': command('Put Back', '', hasTrashSelection, putBack),
      'empty-trash': command('Empty Trash…', '', () => children(trashId).length > 0, () => confirmErase(children(trashId), true)),
      'delete-immediately': command('Delete Immediately…', '⌥⌘⌫', () => canEdit() || hasTrashSelection(), () => confirmErase(topLevel(selected()), false)),
      undo: command(() => past.length ? `Undo ${past.at(-1).label}` : 'Undo', '⌘Z', () => past.length > 0, () => travel(past, future, 'undo')),
      redo: command(() => future.length ? `Redo ${future.at(-1).label}` : 'Redo', '⇧⌘Z', () => future.length > 0, () => travel(future, past, 'redo')),
      tags: command('Edit Tags…', '', canTag, editTags),
      'manage-tags': command('Manage Tags…', '', null, manageTags),
      'make-alias': command('Make Alias', '', canEdit, makeAlias),
      'show-original': command('Show Original', '', () => selected().length === 1 && selected()[0].kind === 'alias', showOriginal),
    });
    return { get, children, ancestors, all, trash: () => children(trashId), recents, open, tags, inTrash, clipboard: () => clipboard.map(get).filter(Boolean) };
  }

  window.FBOperations = { mount };
})();
