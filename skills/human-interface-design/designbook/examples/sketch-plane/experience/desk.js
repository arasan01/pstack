(() => {
  'use strict';

  const suffix = '.sketchplane.json';
  const localOnly = 'Sketch Plane can only read its local .sketchplane.json format; it has no AutoCAD DWG reader.';
  const dateLabel = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'short'});
  const svgNS = 'http://www.w3.org/2000/svg';
  const paths = {
    down: 'm6 9 6 6 6-6',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h2M3 12h2M3 18h2',
    grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    pin: 'm14 3 7 7-4 1-3 4v3l-4-4-6 6 6-6-4-4h3l4-3z',
    close: 'm6 6 12 12M18 6 6 18',
    plus: 'M12 4v16M4 12h16',
    search: 'M15 15l5 5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',
    file: 'M5 3h9l5 5v13H5zm9 0v5h5',
  };

  function element(tag, className = '', text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(text, action, className = '') {
    const node = element('button', className, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function svgElement(tag, attributes) {
    const node = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function icon(name) {
    const svg = svgElement('svg', {viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'desk-icon'});
    svg.append(svgElement('path', {d: paths[name]}));
    return svg;
  }

  function iconButton(name, label, action) {
    const node = button('', action, 'desk-icon-button');
    node.setAttribute('aria-label', label);
    node.title = label;
    node.append(icon(name));
    return node;
  }

  function preview({data, kind}) {
    const {camera, projection, visible, footprint} = window.SketchGeometry;
    const {solids, rings} = window.SketchModel;
    const basis = camera(-45, 35);
    const height = data.solid ? window.SketchModel.rise(data) : 0;
    const project = projection(basis, 80, 51, Math.min(kind==='assembly' ? .68 : .82, 94 / (50 + height)), [0, 0, height / 2]);
    const svg = svgElement('svg', {viewBox: '0 0 160 107', 'aria-hidden': 'true', class: 'desk-preview'});
    function shape(tag, vertices, className) {
      const points = vertices.map(vertex => project(vertex).join(',')).join(' ');
      svg.append(svgElement(tag, {points, class: className}));
    }
    const grid = svgElement('g', {class:'desk-preview-grid'});
    for (let i = -180; i <= 180; i += 20) {
      for (const [a,b] of [[[i,-180,0],[i,180,0]],[[-180,i,0],[180,i,0]]]) {
        const [x1,y1] = project(a), [x2,y2] = project(b);
        grid.append(svgElement('line', {x1,y1,x2,y2}));
      }
    }
    svg.append(grid);
    const faces = visible(solids(data, kind), basis);
    faces.sort((a, b) => Number(b.layer === 'FIXTURE') - Number(a.layer === 'FIXTURE'));
    for (const face of faces) {
      shape('polygon', face.vertices, face.id === 'top' ? 'desk-preview-top' : 'desk-preview-face');
      svg.lastChild.style.fillOpacity = window.SketchModeling.shade(face.normal, 'front');
    }
    if (data.layers.PROFILE.visible) shape('polygon', footprint(0), 'desk-preview-profile');
    if (data.layers.FIXTURE.visible) for (const ring of rings(data, kind)) shape('polygon', ring, 'desk-preview-bore');
    if (svg.childElementCount === 1) {
      shape('polyline', [[0, 24, 0], [0, 0, 0], [24, 0, 0]], 'desk-preview-bore');
    }
    return svg;
  }

  function mount({start, tabs, session, onActivate, onChange, onNotice, dialog}) {
    const section = dialog.querySelector('section');
    const fileInput = element('input');
    fileInput.type = 'file';
    fileInput.hidden = true;
    const opened = new Map();
    let tabStamp, listStamp, dragged = null, dropTarget = null, dismissMenu = null;
    let view = 'grid', sort = 'opened', descending = true;
    const selectionDate = entry => opened.get(entry.id) ?? 0;
    const startNav = element('aside', 'desk-side');
    const recent = element('section', 'desk-recent');
    const header = element('header', 'desk-recent-head');
    const toolbar = element('div', 'desk-recent-tools');
    const results = element('div', 'desk-results');
    const search = element('input');
    search.type = 'search';
    search.placeholder = 'Search Recent';
    search.setAttribute('aria-label', 'Search recent drawings');
    search.addEventListener('input', renderRecent);
    const searchBox = element('label', 'desk-search');
    searchBox.append(icon('search'), search);
    const listMode = iconButton('list', 'List view', () => { view = 'list'; renderRecent(); });
    const gridMode = iconButton('grid', 'Grid view', () => { view = 'grid'; renderRecent(); });
    const viewGroup = element('div', 'desk-view-group');
    viewGroup.setAttribute('role', 'group');
    viewGroup.setAttribute('aria-label', 'Recent documents view');
    const sortSelect = element('select');
    sortSelect.setAttribute('aria-label', 'Sort recent drawings by');
    for (const [value, label] of [['opened', 'Last Opened'], ['name', 'Name']]) {
      const option = element('option', '', label);
      option.value = value;
      sortSelect.append(option);
    }
    sortSelect.addEventListener('change', () => setSort(sortSelect.value));
    const reverseSort = button('↓', () => { descending = !descending; renderRecent(); }, 'desk-sort-order');
    const sortGroup = element('div', 'desk-grid-sort');
    sortGroup.append(sortSelect, reverseSort);
    viewGroup.append(listMode, gridMode);
    toolbar.append(viewGroup, sortGroup, searchBox);
    header.append(element('h1', '', 'Recent'), toolbar);
    recent.append(header, results);

    function split(label, primary, options) {
      const group = element('div', 'desk-split');
      const popup = element('div', 'desk-split-popup');
      const toggle = iconButton('down', `${label.replace(/…$/, '')} options`, () => {
        if (!popup.hidden) { close(true); return; }
        dismissMenu?.();
        popup.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        dismissMenu = close;
        popup.firstElementChild.focus();
      });
      toggle.setAttribute('aria-expanded', 'false');
      popup.hidden = true;
      function close(focus = false) {
        if (dismissMenu !== close) return;
        dismissMenu = null;
        popup.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (focus) toggle.focus();
      }
      for (const [text, action] of options) popup.append(button(text, () => { close(true); action(); }));
      group.append(button(label, primary, 'desk-split-main'), toggle, popup);
      group.addEventListener('focusout', event => {
        if (!group.contains(event.relatedTarget)) close();
      });
      group.addEventListener('keydown', event => {
        if (popup.hidden) return;
        const items = [...popup.children];
        const index = items.indexOf(document.activeElement);
        if (event.key === 'Escape') close(true);
        else if (event.key === 'ArrowDown') items[(index + 1) % items.length].focus();
        else if (event.key === 'ArrowUp') items[(index <= 0 ? items.length : index) - 1].focus();
        else return;
        event.preventDefault();
        event.stopPropagation();
      });
      return group;
    }

    const sideActions = element('div', 'desk-side-actions');
    sideActions.append(
      split('Open…', openFile, [['Open files…', openFile], ['Explore sample drawings…', showSamples]]),
      split('New', create, [['Browse templates…', showTemplates]]),
    );
    const startLinks = element('nav', 'desk-start-links');
    startLinks.setAttribute('aria-label', 'Start destinations');
    const recentLink = button('Recent', () => search.focus());
    recentLink.setAttribute('aria-current', 'page');
    startLinks.append(recentLink, button('Drawing Recovery Manager', showRecovery));
    startNav.append(sideActions, startLinks);
    start.replaceChildren(startNav, recent, fileInput);
    document.addEventListener('pointerdown', event => {
      if (!event.target.closest('.desk-split')) dismissMenu?.();
    });

    function notifyChange(activated = false) {
      render();
      if (activated) onActivate(session.active?.id ?? null);
      else onChange();
    }

    function activate(id) {
      if ((session.active?.id ?? null) === id) return;
      const wasOpen = session.drawings.has(id);
      const drawing = session.activate(id);
      if (drawing && !wasOpen) opened.set(id, Date.now());
      dismissMenu?.();
      notifyChange(true);
    }

    function newDrawing(drawing, message) {
      opened.set(drawing.id, Date.now());
      dismissMenu?.();
      notifyChange(true);
      onNotice(message);
    }

    function create() {
      const drawing = session.create();
      newDrawing(drawing, `Created ${drawing.name}.`);
    }

    function openFile() {
      fileInput.value = '';
      fileInput.click();
    }

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      if (!file) return;
      if (/\.dwg$/i.test(file.name)) { onNotice(`Cannot open ${file.name}. ${localOnly}`); return; }
      if (!file.name.toLowerCase().endsWith(suffix)) {
        onNotice(`Cannot open ${file.name}. Choose a Sketch Plane drawing (${suffix}).`);
        return;
      }
      let drawing;
      try {
        const text = await file.text();
        if (/^AC10\d{2}/.test(text)) { onNotice(`Cannot open ${file.name}. ${localOnly}`); return; }
        drawing = session.open(text);
      } catch (error) {
        onNotice(`Cannot open ${file.name}. ${error.message}`);
        return;
      }
      newDrawing(drawing, `Opened ${drawing.name}.`);
    });

    function openDialog(title) {
      if (dialog.open) return null;
      section.className = 'desk-dialog';
      const heading = element('header', 'dialog-head', title);
      heading.id = `${dialog.id || 'sketch-desk'}-file-title`;
      dialog.setAttribute('aria-labelledby', heading.id);
      const body = element('div', 'dialog-body');
      const actions = element('footer', 'dialog-actions');
      section.replaceChildren(heading, body, actions);
      return {body, actions};
    }

    function closeDialog() {
      dialog.close();
      dialog.removeAttribute('aria-labelledby');
      section.classList.remove('desk-dialog');
    }

    dialog.addEventListener('cancel', event => {
      if (!section.classList.contains('desk-dialog')) return;
      event.preventDefault();
      closeDialog();
    });

    function showTemplates() {
      const panel = openDialog('Select Template');
      if (!panel) return;
      const choice = element('label', 'desk-template');
      const radio = element('input');
      radio.type = 'radio';
      radio.name = 'desk-template';
      radio.checked = true;
      choice.append(radio, ' Blank drawing · millimeters');
      radio.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); closeDialog(); create(); }
      });
      panel.body.append(choice, element('p', 'desk-note', 'Sketch Plane does not load AutoCAD .dwt templates.'));
      panel.actions.append(button('Open', () => { closeDialog(); create(); }, 'desk-primary'), button('Cancel', closeDialog));
      dialog.showModal();
      radio.focus();
    }

    function showSamples() {
      const panel = openDialog('Sample Drawings');
      if (!panel) return;
      const choices = element('ul', 'desk-file-choices');
      for (const id of ['bracket', 'assembly']) {
        const entry = session.recent.get(id);
        const item = element('li');
        const select = button(entry.name, () => { closeDialog(); activate(id); });
        select.prepend(icon('file'));
        item.append(select);
        choices.append(item);
      }
      panel.body.append(choices);
      panel.actions.append(button('Cancel', closeDialog));
      dialog.showModal();
    }

    function save(drawing, name) {
      session.save(drawing, name);
      return `Requested a Sketch Plane download for “${drawing.name}”.`;
    }

    function saveAs(drawing, afterSave) {
      const panel = openDialog('Save Drawing As');
      if (!panel) return;
      const form = element('form', 'desk-save-form');
      form.id = `${dialog.id || 'sketch-desk'}-save-form`;
      const label = element('label', '', 'File name');
      const name = element('input');
      name.value = drawing.name;
      const extension = element('span', 'desk-extension', suffix);
      const error = element('p', 'desk-error');
      error.setAttribute('role', 'alert');
      error.hidden = true;
      label.append(name, extension);
      form.append(label, error);
      panel.body.append(form);
      const submit = element('button', 'desk-primary', 'Save');
      submit.type = 'submit';
      submit.setAttribute('form', form.id);
      panel.actions.append(submit, button('Cancel', closeDialog));
      form.addEventListener('submit', event => {
        event.preventDefault();
        let message;
        try { message = save(drawing, name.value); }
        catch (failure) { name.setAttribute('aria-invalid', 'true'); error.hidden = false; error.textContent = failure.message; name.focus(); return; }
        closeDialog();
        if (afterSave) afterSave();
        else notifyChange();
        onNotice(message);
      });
      dialog.showModal();
      name.focus();
      name.select();
    }

    function closeDrawing(drawing) {
      const wasActive = session.active === drawing;
      session.close(drawing.id);
      notifyChange(wasActive);
      if (tabs.contains(document.activeElement) || document.activeElement === document.body) {
        tabs.querySelector('[aria-current="page"]')?.focus();
      }
    }

    function requestClose(drawing) {
      if (!drawing.dirty) { closeDrawing(drawing); return; }
      const panel = openDialog('Save Changes');
      if (!panel) return;
      panel.body.append(
        element('p', '', `Save changes to “${drawing.name}” before closing?`),
        element('p', 'desk-note', 'Discard closes without saving. If a checkpoint exists, it remains in Drawing Recovery Manager for this session.'),
      );
      const error = element('p', 'desk-error');
      error.setAttribute('role', 'alert');
      error.hidden = true;
      panel.body.append(error);
      const cancel = button('Cancel', closeDialog);
      panel.actions.append(button('Save', () => {
        if (drawing.name.length > 90) {
          closeDialog();
          saveAs(drawing, () => closeDrawing(drawing));
          return;
        }
        let message;
        try { message = save(drawing); }
        catch (failure) { error.hidden = false; error.textContent = failure.message; return; }
        closeDialog();
        closeDrawing(drawing);
        onNotice(message);
      }, 'desk-primary'), button('Discard', () => {
        closeDialog();
        closeDrawing(drawing);
        onNotice(`Closed ${drawing.name} without saving.`);
      }), cancel);
      dialog.showModal();
      cancel.focus();
    }

    function showRecovery() {
      const panel = openDialog('Drawing Recovery Manager');
      if (!panel) return;
      const heading = element('h2', '', 'Session checkpoints');
      const intro = element('p', 'desk-note', 'Open a checkpoint as an unsaved working copy. The original is not replaced. Checkpoints do not survive reloading or closing this study.');
      panel.body.append(heading, intro);
      if (!session.recovery.size) {
        panel.body.append(element('p', 'desk-empty', 'No drawings to recover.'));
      } else {
        const choices = element('ul', 'desk-file-choices');
        for (const [id, entry] of session.recovery) {
          const item = element('li');
          const recover = button(entry.name, () => {
            const drawing = session.recover(id);
            if (!drawing) return;
            closeDialog();
            newDrawing(drawing, `Opened ${drawing.name} as an unsaved working copy.`);
          });
          recover.setAttribute('aria-label', `Recover ${entry.name}`);
          recover.prepend(icon('file'));
          recover.append(element('span', 'desk-note', 'Open working copy'));
          item.append(recover);
          choices.append(item);
        }
        panel.body.append(choices);
      }
      panel.actions.append(button('Close', closeDialog));
      dialog.showModal();
    }

    function showAbout() {
      const panel = openDialog('About study');
      if (!panel) return;
      panel.body.append(element('p', 'desk-note', 'Workflow reference: AutoCAD 2027.1. The study works with local .sketchplane.json drawings, not DWG files.'));
      panel.actions.append(button('Close', closeDialog));
      dialog.showModal();
    }

    function focusKey(container) {
      return container.contains(document.activeElement) ? document.activeElement.dataset.deskFocus : null;
    }

    function restoreFocus(container, key) {
      if (key) [...container.querySelectorAll('[data-desk-focus]')].find(node => node.dataset.deskFocus === key)?.focus({preventScroll: true});
    }

    function reorder(id, otherId, after) {
      if (id === otherId) return;
      const remaining = [...session.drawings].filter(([key]) => key !== id);
      const target = remaining.findIndex(([key]) => key === otherId);
      if (target < 0) return;
      const drawing = session.drawings.get(id);
      remaining.splice(target + Number(after), 0, [id, drawing]);
      session.drawings.clear();
      for (const [key, value] of remaining) session.drawings.set(key, value);
      notifyChange();
    }

    function resetDrag() {
      dragged = null;
      if (dropTarget) delete dropTarget.dataset.drop;
      dropTarget = null;
    }

    function renderTabs() {
      const active = session.active?.id ?? null;
      const stamp = JSON.stringify([active, Array.from(session.drawings.values(), ({id, name, dirty}) => [id, name, dirty])]);
      if (stamp === tabStamp) return;
      tabStamp = stamp;
      const key = focusKey(tabs);
      const startTab = button('Start', () => activate(null), 'desk-tab desk-start-tab');
      startTab.dataset.deskFocus = 'start';
      if (active === null) startTab.setAttribute('aria-current', 'page');
      const items = [startTab];
      for (const drawing of session.drawings.values()) {
        const {id, name, dirty} = drawing;
        const tab = element('div', 'desk-tab desk-drawing-tab');
        const select = button(`${name}${dirty ? '*' : ''}`, () => activate(id), 'desk-tab-select');
        select.title = `${name}${dirty ? ' — Unsaved changes' : ''}\nMove tab: Alt+Shift+Left or Right Arrow`;
        select.setAttribute('aria-keyshortcuts', 'Alt+Shift+ArrowLeft Alt+Shift+ArrowRight');
        if (dirty) select.setAttribute('aria-label', `${name} (unsaved)`);
        select.dataset.deskFocus = `tab-${id}`;
        if (id === active) {
          tab.classList.add('desk-tab-active');
          select.setAttribute('aria-current', 'page');
        }
        const close = iconButton('close', `Close ${name}`, () => requestClose(drawing));
        close.dataset.deskFocus = `close-${id}`;
        tab.append(select, close);
        const tabIndex = items.length - 1;
        tab.draggable = true;
        tab.addEventListener('dragstart', event => {
          dragged = {id, index: tabIndex};
          event.dataTransfer.setData('text/plain', name);
          event.dataTransfer.effectAllowed = 'move';
        });
        tab.addEventListener('dragover', event => {
          if (!dragged || dragged.id === id) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          if (dropTarget && dropTarget !== tab) delete dropTarget.dataset.drop;
          dropTarget = tab;
          const bounds = tab.getBoundingClientRect();
          const delta = event.clientX - (bounds.left + bounds.width / 2);
          const towardRight = dragged.index < tabIndex;
          tab.dataset.drop = (Math.abs(delta) <= 2 ? towardRight : delta > 0) ? 'after' : 'before';
        });
        tab.addEventListener('dragleave', event => {
          if (tab.contains(event.relatedTarget)) return;
          delete tab.dataset.drop;
          if (dropTarget === tab) dropTarget = null;
        });
        tab.addEventListener('drop', event => {
          if (!dragged || dragged.id === id) return;
          event.preventDefault();
          const source = dragged.id;
          const after = tab.dataset.drop === 'after';
          resetDrag();
          reorder(source, id, after);
        });
        tab.addEventListener('dragend', resetDrag);
        tab.addEventListener('keydown', event => {
          if (!event.altKey || !event.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
          event.preventDefault();
          event.stopPropagation();
          const ids = [...session.drawings.keys()];
          const after = event.key === 'ArrowRight';
          const target = ids[ids.indexOf(id) + (after ? 1 : -1)];
          if (target) reorder(id, target, after);
        });
        items.push(tab);
      }
      const add = iconButton('plus', 'New drawing', create);
      add.dataset.deskFocus = 'new';
      items.push(add);
      const scroll = tabs.scrollLeft;
      resetDrag();
      tabs.replaceChildren(...items);
      restoreFocus(tabs, key);
      tabs.scrollLeft = scroll;
      const current = tabs.querySelector('[aria-current="page"]');
      const bounds = current.getBoundingClientRect(), strip = tabs.getBoundingClientRect();
      if (current !== startTab && (bounds.left < startTab.getBoundingClientRect().right || bounds.right > strip.right)) {
        current.scrollIntoView({block: 'nearest', inline: 'nearest'});
      }
    }

    function setSort(key) {
      descending = sort === key ? !descending : key === 'opened';
      sort = key;
      renderRecent();
    }

    function renderRecent() {
      const query = search.value.trim().toLocaleLowerCase();
      const entries = [...session.recent.values()];
      const stamp = JSON.stringify([view, sort, descending, query, entries.map(entry => [entry.id, entry.name, entry.pinned, entry.kind, selectionDate(entry)])]);
      const savedData = entries.map(entry => entry.data);
      if (listStamp?.stamp === stamp && savedData.every((data, i) => data === listStamp.savedData[i])) return;
      listStamp = {stamp, savedData};
      const key = focusKey(results);
      const filtered = entries.filter(entry => entry.name.toLocaleLowerCase().includes(query));
      filtered.sort((a, b) => Number(b.pinned) - Number(a.pinned) || (descending ? -1 : 1) * (
        sort === 'name' ? a.name.localeCompare(b.name, undefined, {numeric: true}) : selectionDate(a) - selectionDate(b)
      ));
      listMode.setAttribute('aria-pressed', String(view === 'list'));
      gridMode.setAttribute('aria-pressed', String(view === 'grid'));
      sortGroup.hidden = view === 'list';
      sortSelect.value = sort;
      reverseSort.textContent = descending ? '↓' : '↑';
      reverseSort.title = descending ? 'Descending; change to ascending' : 'Ascending; change to descending';
      reverseSort.setAttribute('aria-label', reverseSort.title);
      if (!filtered.length) {
        results.replaceChildren(element('p', 'desk-empty', query ? 'No drawings match your search.' : 'No recent drawings.'));
        return;
      }

      function openButton(entry, tile) {
        const control = button('', () => activate(entry.id), 'desk-recent-open');
        control.dataset.deskFocus = `recent-${entry.id}`;
        control.title = entry.name;
        if (tile) control.append(preview(entry));
        const label = element('span', 'desk-recent-name');
        label.append(icon('file'), element('span', '', entry.name));
        control.append(label);
        return control;
      }

      function pinButton(entry) {
        const pin = iconButton('pin', `Pin ${entry.name}`, () => { session.pin(entry.id); notifyChange(); });
        pin.title = `${entry.pinned ? 'Unpin' : 'Pin'} ${entry.name}`;
        pin.setAttribute('aria-pressed', String(entry.pinned));
        pin.dataset.deskFocus = `pin-${entry.id}`;
        return pin;
      }

      function source(entry) {
        return entry.id === 'bracket' || entry.id === 'assembly' ? 'Sample drawing' : 'Local drawing';
      }

      function openedLabel(entry) {
        return selectionDate(entry) ? dateLabel.format(selectionDate(entry)) : '—';
      }

      if (view === 'grid') {
        const grid = element('ul', 'desk-recent-grid');
        for (const entry of filtered) {
          const tile = element('li', 'desk-tile');
          tile.append(openButton(entry, true), pinButton(entry), element('span', 'desk-tile-date', selectionDate(entry) ? openedLabel(entry) : source(entry)));
          grid.append(tile);
        }
        results.replaceChildren(grid);
      } else {
        const table = element('table', 'desk-recent-list');
        table.setAttribute('aria-label', 'Recent drawings');
        const columns = table.createTHead().insertRow();
        for (const [label, field, className] of [['Name', 'name', ''], ['File Type', '', 'desk-source'], ['Last Opened', 'opened', 'desk-opened'], ['Pinned', '', 'desk-pinned']]) {
          const column = element('th', className);
          column.scope = 'col';
          if (field) {
            const sortBy = button(label, () => setSort(field));
            sortBy.dataset.deskFocus = `sort-${field}`;
            if (field === sort) {
              column.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
              sortBy.append(element('span', 'desk-sort-indicator', descending ? '↓' : '↑'));
            }
            column.append(sortBy);
          } else column.textContent = label;
          columns.append(column);
        }
        const rows = table.createTBody();
        for (const entry of filtered) {
          const row = rows.insertRow();
          row.insertCell().append(openButton(entry, false));
          const type = row.insertCell();
          type.className = 'desk-source';
          type.textContent = source(entry);
          const date = row.insertCell();
          date.className = 'desk-opened';
          date.textContent = openedLabel(entry);
          row.insertCell().append(pinButton(entry));
        }
        results.replaceChildren(table);
      }
      restoreFocus(results, key);
    }

    function render() {
      start.hidden = Boolean(session.active);
      renderTabs();
      if (!start.hidden) renderRecent();
    }

    function command(action, id = session.active?.id) {
      if (action === 'new') create();
      else if (action === 'open') openFile();
      else if (action === 'recover') showRecovery();
      else if (action === 'about') showAbout();
      else if (action === 'save' || action === 'saveas' || action === 'close') {
        const drawing = session.drawings.get(id);
        if (!drawing) onNotice('No drawing is open.');
        else if (action === 'close') requestClose(drawing);
        else if (action === 'saveas' || drawing.name.length > 90) saveAs(drawing);
        else {
          let message;
          try { message = save(drawing); }
          catch (error) { onNotice(error.message); return true; }
          notifyChange();
          onNotice(message);
        }
      } else return false;
      return true;
    }

    render();
    return {render, command};
  }

  window.SketchDesk = {mount};
})();
