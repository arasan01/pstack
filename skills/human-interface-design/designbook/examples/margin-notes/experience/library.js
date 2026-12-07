'use strict';

(() => {
  const workspace = window.PagesWorkspace;
  const $ = id => document.getElementById(id);
  const node = (tag, className = '', text = '') => Object.assign(document.createElement(tag), {className, textContent: text});
  const button = (text, run, className) => Object.assign(node('button', className, text), {type: 'button', onclick: run});
  const files = $('library-open');
  const chooser = $('library-templates');
  const nameSheet = $('library-name');
  const versions = $('library-versions');
  const fileButton = $('file-button');
  const fileMenu = $('file-menu');
  const search = $('library-search');
  const formatNote = 'Imports UTF-8 plain text (.txt). Pages, Word and PDF files are not supported here.';
  const kindName = kind => kind === 'page-layout' ? 'Page Layout' : 'Word Processing';
  const announce = message => { $('file-feedback').textContent = message; };
  const templates = [
    {id: 'blank', title: 'Blank', category: 'Basic', kind: 'word-processing'},
    {id: 'blank-layout', title: 'Blank Layout', category: 'Basic', kind: 'page-layout'},
    {id: 'field-report', title: 'Field Report', category: 'Reports', kind: 'word-processing', face: 'Arial', lines: [
      'Estuary Field Report', 'Observations · North Bank', 'The tide turned just after sunrise. Survey flags on the lower path were visible by eight.',
      'Next visit', 'Return at low water and photograph the seam in the east wall.'
    ]},
    {id: 'correspondence', title: 'Correspondence', category: 'Letters', kind: 'word-processing', align: 'center', lines: [
      'Harbor Editions', '17 October', 'Dear Rowan,', 'The first proof is ready to read. Please mark the page where the paper should change from cream to white.', 'Best,', 'Leah'
    ]}
  ];
  const templateCategories = [...new Set(templates.map(template => template.category))];
  const icons = {
    Documents: '<path d="M2 6h6l2 2h8v9H2z"/>', Recents: '<circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/>',
    'All Templates': '<path d="M3 3h5v5H3zm9 0h5v5h-5zM3 12h5v5H3zm9 0h5v5h-5z"/>',
    Basic: '<rect x="5" y="2" width="10" height="16" rx="1"/><path d="M7 6h6m-6 3h4"/>',
    Reports: '<path d="M3 16V5m0 11h14M5 13l4-5 4 2 4-5"/>',
    Letters: '<rect x="2" y="4" width="16" height="12" rx="1"/><path d="m2 6 8 5 8-5"/>'
  };
  let location = 'Documents', fileId, category = 'All Templates', templateId = 'blank';
  let returnToFiles = null, fileNameRequest, versionOwner;
  let fileVisit = 0;

  function rail(target, names, active, choose) {
    for (const name of names) {
      const row = button('', () => choose(name), 'hid-nav-row');
      const glyph = node('span', 'library-glyph');
      glyph.setAttribute('aria-hidden', 'true');
      glyph.innerHTML = `<svg viewBox="0 0 20 20">${icons[name]}</svg>`;
      row.append(glyph, name);
      row.dataset.location = name;
      row.setAttribute('aria-pressed', String(name === active));
      target.append(row);
    }
  }
  function showRail(target, active) {
    for (const row of target.children) row.setAttribute('aria-pressed', String(row.dataset.location === active));
  }
  function choose(parent, selected, action) {
    for (const item of parent.querySelectorAll('button[data-item]')) item.setAttribute('aria-pressed', String(item.dataset.item === selected));
    action.disabled = !selected;
  }
  function paperTile(label, id, miniature, select, open, detail = '') {
    miniature.setAttribute('aria-hidden', 'true');
    miniature.inert = true;
    const tile = button('', () => select(id), 'paper-tile');
    tile.dataset.item = id;
    tile.setAttribute('aria-label', label);
    tile.append(miniature, node('span', 'tile-title', label));
    if (detail) tile.title = detail;
    tile.ondblclick = open;
    tile.onkeydown = event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      select(id);
      open();
    };
    return tile;
  }

  function renderFiles() {
    showRail($('library-locations'), location);
    $('library-location-name').textContent = location === 'Recents' ? 'Recents' : 'Documents — Browser Library';
    const all = location === 'Recents' ? workspace.recent() : workspace.list();
    const query = search.value.trim().toLocaleLowerCase();
    const matching = all.filter(item => item.title.toLocaleLowerCase().includes(query));
    if (!matching.some(item => item.id === fileId)) fileId = null;
    const gallery = $('library-files');
    gallery.replaceChildren();
    if (!query && location === 'Documents') {
      const tile = button('', event => openTemplates(event.currentTarget), 'paper-tile new-file-tile');
      const paper = node('span', 'document-mini new-file-paper', '+');
      paper.setAttribute('aria-hidden', 'true');
      tile.append(paper, node('span', 'tile-title', 'New Document'));
      gallery.append(tile);
    }
    if (!matching.length) gallery.append(node('p', 'library-empty', query ? 'No matching documents.' : 'No recent documents.'));
    for (const item of matching) {
      const miniature = node('span', 'document-mini');
      miniature.append(...workspace.previewPages(item, {firstOnly: true}));
      gallery.append(paperTile(item.title, item.id, miniature, selectFile, openSelectedFile,
        `${kindName(item.kind)}${workspace.isSaved(item.id) ? '' : ' · This session only'}`));
    }
    choose(gallery, fileId, $('library-open-selected'));
  }
  function selectFile(id) {
    fileId = id;
    choose($('library-files'), fileId, $('library-open-selected'));
  }
  function finishOpen() {
    fileVisit++;
    files.close();
  }
  function openSelectedFile() {
    if (!fileId) return;
    finishOpen();
    workspace.activate(fileId);
    announce('');
  }
  function openFiles() {
    if (files.open) return;
    fileVisit++;
    location = 'Documents';
    fileId = null;
    search.value = '';
    $('library-open-note').textContent = formatNote;
    renderFiles();
    workspace.showLibraryDialog(files);
    search.focus();
  }
  rail($('library-locations'), ['Documents', 'Recents'], location, next => {
    location = next;
    fileId = null;
    renderFiles();
  });
  search.oninput = renderFiles;
  search.onkeydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss(files);
      return;
    }
    if (event.key === 'ArrowDown') {
      const tile = $('library-files').querySelector('[data-item]');
      if (tile) { event.preventDefault(); tile.focus(); }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const matches = $('library-files').querySelectorAll('[data-item]');
      if (!fileId && matches.length === 1) selectFile(matches[0].dataset.item);
      openSelectedFile();
    }
  };
  $('library-open-selected').onclick = openSelectedFile;
  $('library-new').onclick = event => openTemplates(event.currentTarget);
  $('library-import').onclick = () => $('library-input').click();
  $('library-input').onchange = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file || !files.open) return;
    const visit = fileVisit;
    const fail = message => { if (files.open && visit === fileVisit) $('library-open-note').textContent = message; };
    if (!/\.txt$/i.test(file.name)) return fail(`“${file.name}” cannot be opened. ${formatNote}`);
    if (file.size > 1024 * 1024) return fail('Choose a plain-text file no larger than 1 MB.');
    let text;
    try { text = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer()); }
    catch { return fail(`“${file.name}” could not be read as UTF-8 plain text.`); }
    if (text.includes('\0')) return fail(`“${file.name}” contains binary data, not plain text.`);
    const lines = text.split(/\r\n|\r|\n/);
    if (lines.length > 2000) return fail('Choose a plain-text file with at most 2,000 lines.');
    if (!files.open || visit !== fileVisit) return;
    finishOpen();
    const title = file.name.slice(0, -4).trim().slice(0, 120) || 'Untitled';
    createDocument('word-processing', title, lines);
    announce('Imported as an editable document. Save to keep it in this browser.');
  };

  function renderTemplates() {
    showRail($('template-categories'), category);
    const gallery = $('template-gallery');
    gallery.replaceChildren();
    const categories = category === 'All Templates' ? templateCategories : [category];
    for (const group of categories) {
      const section = node('section', 'template-section');
      section.append(node('h3', '', group));
      const tiles = node('div', 'template-tiles');
      for (const template of templates.filter(item => item.category === group)) {
        const miniature = node('span', `template-paper ${template.id}`);
        for (const line of template.lines ?? []) miniature.append(node('span', '', line));
        tiles.append(paperTile(template.title, template.id, miniature, selectTemplate, createTemplate, kindName(template.kind)));
      }
      section.append(tiles);
      gallery.append(section);
    }
    choose(gallery, templateId, $('template-create'));
    gallery.scrollTop = 0;
  }
  function selectTemplate(id) {
    templateId = id;
    choose($('template-gallery'), templateId, $('template-create'));
  }
  function openTemplates(from = null) {
    returnToFiles = from;
    if (from) finishOpen();
    renderTemplates();
    workspace.showLibraryDialog(chooser);
    $('template-gallery').querySelector('[aria-pressed="true"]')?.focus();
  }
  function createDocument(kind, title, lines, {face, align, headings = []} = {}) {
    const created = workspace.create({kind, title});
    workspace.activate(created.id);
    if (lines) workspace.transact(draft => {
      draft.blocks = [draft.blocks[0], ...lines.map((text, index) => {
        const block = {id: PagesDocuments.id(), kind: 'paragraph', text};
        const headingLevel = headings.indexOf(index) + 1;
        if (headingLevel) block.headingLevel = headingLevel;
        if (face) block.style = {face};
        if (align && index < 2) block.style = {align, ...block.style};
        return block;
      })];
    });
    workspace.focusEditor({start: true});
  }
  function availableTitle(name) {
    const existing = new Set(workspace.list().map(item => item.title));
    let title = name;
    for (let n = 2; existing.has(title); n++) title = `${name} ${n}`;
    return title;
  }
  function createTemplate() {
    const template = templates.find(item => item.id === templateId);
    if (!template) return;
    chooser.close();
    returnToFiles = null;
    createDocument(template.kind, availableTitle('Untitled'), template.lines, {
      face: template.face, align: template.align, headings: template.id === 'field-report' ? [0, 3] : template.lines ? [0] : []
    });
    announce('');
  }
  rail($('template-categories'), ['All Templates', ...templateCategories], category, next => {
    category = next;
    const included = templates.filter(item => next === 'All Templates' || item.category === next);
    if (!included.some(item => item.id === templateId)) templateId = included[0].id;
    renderTemplates();
  });
  $('template-create').onclick = createTemplate;

  function nameDocument(mode, fromTitle = false) {
    const item = workspace.active();
    if (!item) return;
    fileNameRequest = {id: item.id, mode, fromTitle};
    $('library-name-title').textContent = mode === 'save' ? 'Save Document' : 'Document Name';
    $('library-name-submit').textContent = mode === 'save' ? 'Save' : 'Done';
    const named = $('library-name-input');
    named.value = item.title;
    named.setCustomValidity('');
    $('library-name-note').textContent = mode === 'save' || workspace.isSaved(item.id)
      ? 'Where: Browser Library · No file is written to disk.' : 'Not saved · Use File → Save to keep this document in the browser.';
    nameSheet.classList.toggle('anchored-title', fromTitle);
    if (fromTitle) {
      const anchor = $('document-title').getBoundingClientRect();
      nameSheet.style.setProperty('--name-top', `${anchor.bottom + 5}px`);
      nameSheet.style.setProperty('--name-center', `${anchor.left + anchor.width / 2}px`);
    }
    workspace.showLibraryDialog(nameSheet);
    named.select();
  }
  $('library-name-input').oninput = event => event.target.setCustomValidity('');
  $('library-name-form').onsubmit = event => {
    event.preventDefault();
    const item = workspace.active();
    if (item?.id !== fileNameRequest.id) return;
    const named = $('library-name-input');
    const title = named.value.trim();
    if (!title) { named.setCustomValidity('Enter a document name.'); named.reportValidity(); return; }
    const {mode, fromTitle} = fileNameRequest;
    nameSheet.close();
    if (item.title !== title) workspace.transact(draft => { draft.title = title; });
    if (mode === 'save' || workspace.isSaved(item.id)) {
      const saved = workspace.save();
      announce(saved ? `Saved “${title}” in this browser.` : `“${title}” remains in this session. Browser storage could not save it.`);
    } else announce(`Renamed to “${title}”. This document is not saved yet.`);
    if (fromTitle) $('document-title').focus({preventScroll: true});
    else workspace.focusEditor();
  };
  $('document-title').onclick = () => nameDocument('rename', true);

  function saveCurrent() {
    const item = workspace.active();
    if (!item) return;
    if (!workspace.isSaved(item.id)) { nameDocument('save'); return; }
    announce(workspace.save() ? `Saved “${item.title}” in this browser.` : 'Could not save in this browser. The document remains open.');
    workspace.focusEditor();
  }
  function copyDocument(content) {
    const copy = workspace.copyContent(content, availableTitle(`${content.title} copy`));
    workspace.activate(copy.id);
    const saved = workspace.save();
    announce(saved ? `Saved separate copy “${copy.title}” in this browser.` : `Opened “${copy.title}”; the copy could not be saved in this browser.`);
  }
  function duplicate() {
    if (!workspace.active()) return;
    workspace.flushText();
    copyDocument(workspace.active());
  }
  function closeCurrent() {
    const item = workspace.active();
    if (!item) return;
    workspace.flushText();
    const note = workspace.isSaved(item.id) ? '' : 'Closed tab. This unsaved document remains in the library for this session.';
    announce(note);
    workspace.close();
    if (!workspace.active()) {
      openFiles();
      if (note) $('library-open-note').textContent = `${note} ${formatNote}`;
    }
  }

  const versionTime = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'medium'});
  function chosenVersion() {
    const item = workspace.active();
    return item?.id === versionOwner ? item.versions.find(version => version.id === $('library-version-select').value) : undefined;
  }
  function renderVersion() {
    const version = chosenVersion();
    if (!version) return;
    $('version-saved-title').textContent = version.content.title;
    const pages = $('version-saved-pages');
    pages.replaceChildren(...workspace.previewPages(version.content));
    pages.scrollTop = 0;
  }
  function browseVersions() {
    const item = workspace.active();
    if (!item?.versions.length) return;
    versionOwner = item.id;
    $('library-version-select').replaceChildren(...[...item.versions].reverse().map((version, index) =>
      new Option(`${versionTime.format(new Date(version.date))} · Version ${item.versions.length - index}`, version.id)));
    $('version-current-title').textContent = `Current Document — ${item.title}`;
    const pages = $('version-current-pages');
    pages.replaceChildren(...workspace.previewPages(workspace.workingDocument()));
    pages.scrollTop = 0;
    renderVersion();
    workspace.showLibraryDialog(versions);
    $('library-version-select').focus();
  }
  $('library-version-select').onchange = renderVersion;
  $('library-version-copy').onclick = () => {
    const version = chosenVersion();
    if (!version) return;
    versions.close();
    copyDocument(version.content);
  };
  $('library-version-restore').onclick = () => {
    const version = chosenVersion();
    if (!version) return;
    versions.close();
    if (!workspace.restoreVersion(version.id)) return;
    announce(workspace.save() ? 'Restored the selected version. The previous document is still in Versions.'
      : 'Restored in this session. Browser storage could not save the restored document.');
    workspace.focusEditor();
  };

  function exportText() {
    const item = workspace.workingDocument();
    const parts = [];
    const sections = new Map(item.sections.map(section => [section.id, section]));
    for (const block of item.blocks) {
      if (block.kind === 'section') {
        const section = sections.get(block.id);
        if (section?.title) parts.push(section.title);
        if (section?.byline) parts.push(section.byline);
      } else if (block.kind === 'page-break') parts.push('');
      else parts.push(block.text);
    }
    const url = URL.createObjectURL(new Blob([parts.join('\n')], {type: 'text/plain;charset=utf-8'}));
    const link = node('a');
    link.href = url;
    link.download = `${item.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')}.txt`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Plain-text download requested. Formatting, objects and comments are not included.');
    workspace.focusEditor();
  }

  function dismiss(dialog) {
    if (dialog === files) finishOpen();
    else dialog.close();
    if (dialog === chooser && returnToFiles) {
      const trigger = returnToFiles;
      returnToFiles = null;
      fileVisit++;
      workspace.showLibraryDialog(files);
      trigger.focus();
    } else if (dialog === nameSheet && fileNameRequest?.fromTitle) $('document-title').focus({preventScroll: true});
    else workspace.focusEditor();
  }
  for (const dialog of [files, chooser, nameSheet, versions]) {
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(dialog); });
    for (const cancel of dialog.querySelectorAll('[data-dismiss]')) cancel.onclick = () => dismiss(dialog);
  }
  nameSheet.onclick = event => {
    if (event.target !== nameSheet || !nameSheet.classList.contains('anchored-title')) return;
    const r = nameSheet.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dismiss(nameSheet);
  };

  const commands = {
    document: [],
    export: [{label: 'Plain Text…', enabled: item => item?.kind === 'word-processing', run: exportText}],
    output: []
  };
  function command(label, run, shortcut = '', enabled = () => true) { return {label, run, shortcut, enabled}; }
  function recentCommands() {
    const recent = workspace.recent().slice(0, 10);
    return recent.length ? recent.map(item => command(item.title, () => workspace.activate(item.id)))
      : [command('No Recent Documents', null, '', () => false)];
  }
  function fileGroups() {
    const active = item => !!item;
    return [
      [command('New…', () => openTemplates(), '⌘N'), command('Open…', openFiles, '⌘O'), {label: 'Open Recent', items: recentCommands()}],
      [command('Close', closeCurrent, '⌘W', active), command('Save', saveCurrent, '⌘S', active),
        command('Duplicate', duplicate, '⇧⌘S', active), command('Rename…', () => nameDocument('rename'), '', active),
        {label: 'Revert To', enabled: item => !!item?.versions.length, items: [command('Browse All Versions…', browseVersions)]}, ...commands.document],
      [{label: 'Export To', enabled: item => !!item && commands.export.some(entry => !entry.enabled || entry.enabled(item)), items: commands.export}, ...commands.output]
    ];
  }
  const enabled = (entry, item) => (entry.enabled ?? (entry.run || entry.items ? () => true : () => false))(item);
  function hideFileMenu({focus = false} = {}) {
    fileMenu.hidden = true;
    fileButton.setAttribute('aria-expanded', 'false');
    if (focus) fileButton.focus({preventScroll: true});
  }
  function openSubmenu(trigger) {
    const submenu = trigger.nextElementSibling;
    for (const opened of fileMenu.querySelectorAll('[aria-haspopup="menu"][aria-expanded="true"]')) {
      if (opened === trigger) continue;
      opened.setAttribute('aria-expanded', 'false');
      opened.nextElementSibling.hidden = true;
    }
    trigger.setAttribute('aria-expanded', 'true');
    submenu.hidden = false;
    (submenu.querySelector('[role="menuitem"]:not(:disabled)') ?? submenu).focus();
  }
  function menuItem(entry, item) {
    const action = button(entry.label, () => {
      if (entry.items) { openSubmenu(action); return; }
      hideFileMenu();
      announce('');
      entry.run(item);
    });
    action.disabled = !enabled(entry, item);
    action.setAttribute('aria-label', entry.label);
    action.setAttribute('role', 'menuitem');
    action.tabIndex = -1;
    if (entry.shortcut) action.append(node('kbd', '', entry.shortcut));
    if (!entry.items) return action;
    action.setAttribute('aria-haspopup', 'menu');
    action.setAttribute('aria-expanded', 'false');
    const arrow = node('span', '', '›');
    arrow.setAttribute('aria-hidden', 'true');
    action.append(arrow);
    const branch = node('div', 'file-branch');
    branch.setAttribute('role', 'none');
    const submenu = node('div', 'menu file-submenu');
    submenu.setAttribute('role', 'menu');
    submenu.setAttribute('aria-label', entry.label);
    submenu.tabIndex = -1;
    submenu.hidden = true;
    submenu.append(...entry.items.map(child => menuItem(child, item)));
    branch.append(action, submenu);
    return branch;
  }
  function showFileMenu(last = false) {
    const active = workspace.active();
    fileMenu.replaceChildren();
    for (const group of fileGroups().filter(group => group.length)) {
      if (fileMenu.childElementCount) fileMenu.append(node('hr'));
      fileMenu.append(...group.map(entry => menuItem(entry, active)));
    }
    fileMenu.hidden = false;
    fileButton.setAttribute('aria-expanded', 'true');
    const items = menuItems(fileMenu);
    items[last ? items.length - 1 : 0].focus();
  }
  function menuItems(menu) {
    return [...menu.querySelectorAll('[role="menuitem"]:not(:disabled)')].filter(item => item.closest('[role="menu"]') === menu);
  }
  fileButton.onclick = () => fileMenu.hidden ? showFileMenu() : hideFileMenu({focus: true});
  fileButton.onkeydown = event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    showFileMenu(event.key === 'ArrowUp');
  };
  fileMenu.onkeydown = event => {
    const currentMenu = event.target.closest('[role="menu"]');
    const items = menuItems(currentMenu);
    const index = items.indexOf(event.target);
    const submenu = currentMenu !== fileMenu;
    if (event.key === 'Escape' || event.key === 'ArrowLeft' && submenu) {
      event.preventDefault();
      if (submenu) {
        currentMenu.hidden = true;
        const trigger = currentMenu.previousElementSibling;
        trigger.setAttribute('aria-expanded', 'false');
        trigger.focus();
      } else hideFileMenu({focus: true});
    } else if (event.key === 'Tab') hideFileMenu({focus: true});
    else if (event.key === 'ArrowRight' && event.target.hasAttribute('aria-haspopup')) {
      event.preventDefault();
      openSubmenu(event.target);
    } else if (items.length && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const next = {ArrowDown: (index + 1) % items.length, ArrowUp: (index - 1 + items.length) % items.length, Home: 0, End: items.length - 1};
      items[next[event.key]].focus();
    }
  };
  document.addEventListener('pointerdown', event => {
    if (!fileMenu.hidden && !event.target.closest('.file-anchor')) hideFileMenu();
  });
  document.addEventListener('keydown', event => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    if (document.querySelector('dialog[open]')) {
      if (files.open && !event.shiftKey && (key === 'n' || key === 'o')) {
        event.preventDefault();
        if (key === 'n') openTemplates($('library-new'));
        else search.focus();
      }
      return;
    }
    if (key === 'p' && !event.shiftKey && workspace.active()) {
      event.preventDefault();
      hideFileMenu();
      window.PagesOutput.openPrint();
      return;
    }
    const run = key === 'n' && !event.shiftKey ? () => openTemplates() : key === 'o' && !event.shiftKey ? openFiles
      : key === 's' ? (event.shiftKey ? duplicate : saveCurrent) : key === 'w' && !event.shiftKey ? closeCurrent : null;
    if (!run) return;
    event.preventDefault();
    hideFileMenu();
    run();
  }, true);

  // Deferred feature scripts can add real commands without owning the File menu.
  window.PagesLibrary = Object.freeze({
    open: openFiles, newDocument: () => openTemplates(), duplicate,
    registerFileCommand(group, {label, run, shortcut, enabled: available = item => !!item}) {
      if (!Object.hasOwn(commands, group)) throw new RangeError(`Unknown File menu group: ${group}`);
      commands[group].push(command(label, run, shortcut, available));
    }
  });
  openFiles();
})();
