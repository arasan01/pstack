(() => {
  'use strict';

  const app = window.TypeProof;
  const { model, commands } = app;
  const format = 'type-proof';
  const extension = '.typeproof.json';
  const version = 1;
  const kinds = ['assignment', 'return', 'forward'];
  const recent = [];
  const collapsed = new Set();
  const issued = new Map();
  let user = 'Rowan Shaw';
  app.currentUser = () => user;

  const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(value);
  const string = (value, max = 160) => typeof value === 'string' && value.length <= max;
  const name = value => string(value) && value.trim() !== '';
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const size = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  const integer = (value, min, max) => Number.isSafeInteger(value) && size(value, min, max);
  const distinct = values => new Set(values).size === values.length;

  function requireFile(condition, message) {
    if (!condition) throw new Error(message);
  }

  function validChanges(text, changes) {
    if (!changes.every(change => object(change) && id(change.id) && integer(change.start, 0, text.length) &&
      string(change.before, 150000) && string(change.after, 150000) && change.before !== change.after &&
      change.start + change.after.length <= text.length &&
      text.startsWith(change.after, change.start) && name(change.author)) ||
      !distinct(changes.map(change => change.id))) return false;
    const ordered = [...changes].sort((left, right) =>
      left.start - right.start || Number(!!left.after.length) - Number(!!right.after.length));
    let previousEnd = 0;
    for (const change of ordered) {
      if (change.start < previousEnd) return false;
      if (change.after.length) previousEnd = change.start + change.after.length;
    }
    return true;
  }

  function validRevision(rev) {
    if (!object(rev) || !string(rev.text, 150000) || !name(rev.fontFamily) ||
      !size(rev.fontSize, 1, 512) || !size(rev.leading, 0.4, 8) || typeof rev.tracking !== 'boolean' ||
      !Array.isArray(rev.notes) || !Array.isArray(rev.changes)) return false;
    const length = rev.text.length;
    return rev.notes.every(note => object(note) && id(note.id) && object(note.anchor) &&
      integer(note.anchor.start, 0, length) && integer(note.anchor.end, note.anchor.start, length) &&
      string(note.text, 15000) && name(note.author)) && distinct(rev.notes.map(note => note.id)) &&
      validChanges(rev.text, rev.changes);
  }

  function portableRevision({ text, fontSize, fontFamily, leading, tracking, notes, changes }) {
    return {
      text, fontSize, fontFamily, leading, tracking,
      notes:notes.map(({ id, anchor:{ start, end }, text, author }) => ({ id, anchor:{ start, end }, text, author })),
      changes:changes.map(({ id, start, before, after, author }) => ({ id, start, before, after, author })),
    };
  }

  function decode(text, packageOnly) {
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error('This file is not valid JSON. Choose a Type Proof file.'); }
    requireFile(data?.format === format && data.schemaVersion === version && kinds.includes(data.kind),
      'Unsupported file. Choose a Type Proof assignment or package (.typeproof.json). Adobe files are not supported.');
    requireFile(!packageOnly || data.kind !== 'assignment', 'This is an assignment. Use File > Open to open it.');
    const doc = data.document;
    requireFile(object(doc) && id(doc.id) && name(doc.title) && object(doc.assignment) &&
      id(doc.assignment.id) && name(doc.assignment.title) && name(doc.assignment.desk) &&
      integer(data.packageVersion, data.kind === 'assignment' ? 0 : 1, Number.MAX_SAFE_INTEGER - 1),
    'The file is missing its assignment identity or revision.');
    requireFile(!fixtureIds.has(doc.id) || (doc.id === 'city-package' && data.kind !== 'assignment'),
      'This file uses a built-in assignment name. It cannot replace the built-in assignment.');
    requireFile(Array.isArray(doc.pages) && doc.pages.length > 0 && doc.pages.length <= 100 && doc.pages.every(page =>
      object(page) && id(page.id) && integer(page.number, 1, 10000) && page.width === 560 && integer(page.height, 150, 2800) &&
      ['publication', 'edition', 'date', 'section', 'folio'].every(key => name(page[key]))) &&
      distinct(doc.pages.map(page => page.id)) && distinct(doc.pages.map(page => page.number)),
    'The file has invalid or duplicate page definitions. Type Proof pages must be 560 px wide.');
    const pageById = new Map(doc.pages.map(page => [page.id, page]));
    requireFile(Array.isArray(doc.stories) && doc.stories.length > 0 && doc.stories.length <= 500 && doc.stories.every(story => {
      if (!object(story) || !id(story.id) || !name(story.title) || !object(story.frame)) return false;
      const page = pageById.get(story.pageId);
      const { x, y, width, height } = story.frame;
      return !!page && size(x, 0, page.width) && size(y, 0, page.height) &&
        size(width, 1, page.width - x) && size(height, 1, page.height - y) && validRevision(story.checkedIn);
    }) && distinct(doc.stories.map(story => story.id)), 'The file has invalid or duplicate stories, text revisions, or frames.');
    return {
      id:doc.id, title:doc.title,
      assignment:{ id:doc.assignment.id, title:doc.assignment.title, name:doc.assignment.title,
        desk:doc.assignment.desk, kind:data.kind === 'assignment' ? 'assignment' : 'package',
        handoff:data.kind, packageVersion:data.packageVersion },
      pages:doc.pages.map(({ id, number, width, height, publication, edition, date, section, folio, artwork }) =>
        ({ id, number, width, height, publication, edition, date, section, folio,
          artwork:artwork === 'east-pier' ? artwork : undefined })),
      stories:doc.stories.map(({ id, title, pageId, frame:{ x, y, width, height }, checkedIn }) =>
        ({ id, title, pageId, frame:{ x, y, width, height }, checkedIn:portableRevision(checkedIn) })),
    };
  }

  function cityAssignment() {
    const doc = app.fixtures.city();
    doc.stories.find(story => story.id === 'harbour-weather').lockOwner = 'Mara Bell';
    doc.stories.find(story => story.id === 'market-brief').stale = true;
    return doc;
  }
  const fixtures = [
    { id:'city-edition', title:'City edition', kind:'Local assignment', create:cityAssignment },
    { id:'city-package', title:'City package', kind:'Offline package', create:app.fixtures.package },
    { id:'weekend-desk', title:'Weekend desk', kind:'Local assignment', create:app.fixtures.second },
  ];
  const fixtureIds = new Set(fixtures.map(entry => entry.id));
  const packageDoc = doc => doc?.assignment.kind === 'package';
  const checkoutAvailable = story => !!story && !story.checkedOut && !story.lockOwner && !story.stale;
  const saveAvailable = story => !!story?.dirty && story.checkedOut && !story.lockOwner && !story.stale;
  const active = () => model.activeStory;
  const doc = () => model.activeDocument;
  const allDirty = () => model.documents.some(document => document.stories.some(saveAvailable));
  const pendingDesign = document => document?.id === 'city-edition' && document.pages.some(page => page.edition === 'City edition');

  function incomingContent(document, story) {
    if (document?.id !== 'city-edition' || !story || story.checkedOut || story.dirty) return null;
    if (story.id === 'harbour-weather' && story.lockOwner === 'Mara Bell') return {
      text:'A southerly wind eases after dusk. The inner harbor remains calm. The final crossing is due at 11:10 p.m.',
      message:'Mara Bell’s checked-in copy is included in this local assignment. Apply that copy to replace the earlier read-only revision. The new revision is available for checkout.',
    };
    if (story.id === 'market-brief' && story.stale) return {
      text:'The Saturday market opens at eight in Lantern Square during resurfacing on King Street.',
      message:'A newer checked-in revision is included in this local assignment. Apply it to replace the earlier read-only revision.',
    };
    return null;
  }

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const control = (label, run, className = 'af-button') => {
    const node = element('button', className, label);
    node.type = 'button';
    node.addEventListener('click', run);
    return node;
  };

  function dialog(title, origin = document.activeElement) {
    const pane = element('dialog', 'af-dialog');
    pane.setAttribute('aria-labelledby', 'af-dialog-title');
    const heading = element('h2', '', title);
    heading.id = 'af-dialog-title';
    const content = element('div', 'af-dialog-content');
    const actions = element('footer', 'af-dialog-actions');
    pane.append(heading, content, actions);
    document.body.append(pane);
    pane.addEventListener('close', () => {
      pane.remove();
      if (document.activeElement === document.body && origin?.isConnected) origin.focus({ preventScroll:true });
    }, { once:true });
    return { pane, content, actions, open:() => pane.showModal(), close:() => pane.close() };
  }

  function confirmAction(title, description, options) {
    const ui = dialog(title);
    ui.content.append(element('p', '', description));
    for (const { label, run, quiet } of options) {
      ui.actions.append(control(label, () => {
        ui.close();
        run();
      }, quiet ? 'af-button' : 'af-button af-primary'));
    }
    const cancel = control('Cancel', ui.close);
    ui.actions.append(cancel);
    ui.open();
    cancel.focus();
  }

  function remember(id) {
    const index = recent.indexOf(id);
    if (index > -1) recent.splice(index, 1);
    recent.unshift(id);
    if (recent.length > 8) recent.pop();
  }

  function showOpened(title, revision) {
    app.openPanel('assignments');
    app.announce(revision === undefined ? `Opened ${title}.` : `Opened ${title} · revision ${revision}.`);
  }

  function fileChoice(title, caption, run) {
    const action = control('', run, 'af-file-choice');
    action.append(element('span', 'af-file-icon', '▤'), element('strong', '', title), element('span', 'af-file-caption', caption));
    action.firstChild.setAttribute('aria-hidden', 'true');
    return action;
  }

  function reportImport(title, text) {
    const ui = dialog(title);
    ui.content.append(element('p', '', text));
    ui.actions.append(control('OK', ui.close, 'af-button af-primary'));
    ui.open();
  }

  function duplicateProblem(incoming) {
    const existing = model.snapshot(incoming.id);
    const received = existing?.assignment.packageVersion ?? 0;
    const newest = Math.max(received, issued.get(incoming.id) ?? 0);
    if (incoming.assignment.packageVersion < newest) return `This revision is older than the local copy (revision ${newest}). Choose a newer file.`;
    if (!existing) return '';
    if (incoming.assignment.id !== existing.assignment.id || incoming.assignment.kind !== existing.assignment.kind) {
      return 'This file uses an existing document ID for a different assignment. The open or saved copy was not changed.';
    }
    if (incoming.assignment.packageVersion === received) return `Revision ${received} is already in this workspace. Open the local copy from Open Recent.`;
    const open = model.documents.find(document => document.id === incoming.id);
    const blocker = open?.stories.find(story => story.checkedOut || story.dirty);
    return blocker ? `“${blocker.title}” is still checked out or has an unsaved draft. Save and check it in before opening the newer file.` : '';
  }

  function openPicker({ packageOnly = false, recentOnly = false } = {}) {
    const ui = dialog(recentOnly ? 'Open Recent' : packageOnly ? 'Open Package' : 'Open');
    ui.pane.id = 'assignment-open-dialog';
    const list = element('div', 'af-file-list');
    if (recentOnly) {
      for (const id of recent) {
        const current = model.snapshot(id);
        if (!current) continue;
        list.append(fileChoice(current.title, packageDoc(current) ? 'Offline package' : 'Local assignment', () => {
          ui.close();
          // The model reopens its retained record; the snapshot is not a fresh draft.
          model.openDocument(current);
          showOpened(current.title);
        }));
      }
      if (!list.childElementCount) list.append(element('p', '', 'No documents have been opened yet.'));
    } else {
      ui.content.append(element('h3', 'af-dialog-kicker', 'Sample files'));
      for (const entry of fixtures) {
        if (packageOnly && entry.kind !== 'Offline package') continue;
        list.append(fileChoice(entry.title, entry.kind, () => {
          ui.close();
          showOpened(model.openDocument(entry.create()).title);
        }));
      }
    }
    ui.content.append(list);
    if (!recentOnly) {
      const fileSection = element('div', 'af-file-import');
      const input = element('input', 'af-file-input');
      input.type = 'file';
      input.id = 'assignment-local-file';
      input.accept = `${extension},application/json,.json`;
      const label = element('label', '', 'Open from this device');
      label.htmlFor = input.id;
      const help = element('p', 'af-hint', packageOnly ?
        `Choose a Type Proof offline package (${extension}). Adobe package files are not supported.` :
        `Choose a Type Proof assignment or offline package (${extension}). Adobe files are not supported.`);
      help.id = 'assignment-file-help';
      input.setAttribute('aria-describedby', help.id);
      const problem = element('p', 'af-problem');
      problem.setAttribute('role', 'alert');
      const showProblem = message => {
        problem.textContent = message;
        input.value = '';
        input.setAttribute('aria-invalid', 'true');
      };
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        problem.textContent = '';
        input.setAttribute('aria-invalid', 'false');
        if (file.size > 5_000_000) {
          showProblem('This file exceeds the 5 MB Type Proof limit.');
          return;
        }
        input.disabled = true;
        let text;
        try { text = await file.text(); }
        catch {
          if (ui.pane.open) showProblem('The browser could not read this file. Choose it again or try another file.');
          return;
        } finally {
          input.disabled = false;
        }
        if (!ui.pane.open) return;
        let incoming;
        try {
          incoming = decode(text, packageOnly);
          const conflict = duplicateProblem(incoming);
          requireFile(!conflict, conflict);
        } catch (error) {
          showProblem(error.message);
          return;
        }
        if (!model.openDocument(incoming, { replace:true })) {
          showProblem('The retained workspace copy has a checkout or draft. Reopen it from Open Recent and finish that work first.');
          return;
        }
        ui.close();
        showOpened(incoming.title, incoming.assignment.packageVersion);
      });
      fileSection.append(label, input, help, problem);
      ui.content.append(fileSection);
    }
    ui.actions.append(control('Cancel', ui.close));
    ui.open();
  }

  function userDialog() {
    const ui = dialog('User');
    const form = element('form', 'af-user-form');
    const label = element('label', '', 'User name');
    label.htmlFor = 'assignment-user-name';
    const input = element('input', 'af-text-input');
    input.id = label.htmlFor;
    input.value = user;
    input.required = true;
    input.maxLength = 64;
    const save = element('button', 'af-button af-primary', 'OK');
    save.type = 'submit';
    save.setAttribute('form', 'assignment-user-form');
    form.id = 'assignment-user-form';
    form.append(label, input, element('p', 'af-hint', 'Used for your local checkout label, new notes and tracked changes. Existing authors are unchanged.'));
    input.addEventListener('input', () => input.setCustomValidity(''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const next = input.value.trim();
      if (!next) {
        input.setCustomValidity('Enter a user name.');
        input.reportValidity();
        return;
      }
      user = next;
      ui.close();
      app.render('user');
      app.announce(`Working as ${user}.`);
    });
    ui.content.append(form);
    ui.actions.append(save, control('Cancel', ui.close));
    ui.open();
    input.select();
  }

  function closeDocument(id = doc()?.id) {
    const target = model.documents.find(document => document.id === id);
    if (!target) return false;
    const dirty = target.stories.filter(story => story.dirty);
    const close = () => {
      if (!model.closeDocument(id)) return false;
      app.announce(`Closed ${target.title}.`);
      if (document.activeElement === document.body) {
        const focus = document.querySelector('#workspace-documents [aria-selected="true"]') ?? document.getElementById('workspace-menu-file-trigger');
        focus?.focus({ preventScroll:true });
      }
      return true;
    };
    if (!dirty.length) return close();
    const canSave = dirty.every(saveAvailable);
    confirmAction('Close Document',
      `${target.title} has unsaved changes in ${dirty.map(story => `“${story.title}”`).join(', ')}.${canSave ? ' Saving or discarding the draft will not check in the story.' : ' A locked story prevents saving or discarding from here. Keep its draft in this workspace to close the tab safely.'}`, [
        ...(canSave ? [
          { label:'Save Content & Close', run:() => { if (dirty.every(story => model.save(story.id, id))) close(); } },
          { label:'Discard Unsaved & Close', quiet:true, run:() => { if (dirty.every(story => model.revert(story.id, id))) close(); } },
        ] : [{ label:'Keep Draft & Close', run:close }]),
      ]);
    return false;
  }

  function checkoutStory() {
    const story = active();
    if (model.checkout(story.id)) app.announce(`Checked out ${story.title} to ${user}.`);
  }

  function checkoutAssignment() {
    const target = doc();
    const eligible = target.stories.filter(checkoutAvailable);
    const skipped = target.stories.filter(story => !checkoutAvailable(story) && !story.checkedOut);
    confirmAction('Check Out Assignment',
      `Check out ${eligible.map(story => `“${story.title}”`).join(', ')} to ${user}?${skipped.length ? ` ${skipped.map(story => `“${story.title}”`).join(', ')} will stay read-only.` : ''}`, [
        { label:'Check Out', run:() => {
          if (doc() !== target) return;
          let count = 0;
          for (const story of eligible) if (model.checkout(story.id)) count++;
          app.announce(`Checked out ${count} ${count === 1 ? 'story' : 'stories'} to ${user}.`);
        } },
      ]);
  }

  function saveStory() {
    const story = active();
    if (model.save(story.id)) app.announce(`Saved ${story.title}. It is still checked out.`);
  }

  function saveAll() {
    let count = 0;
    for (const document of model.documents) {
      for (const story of document.stories) if (saveAvailable(story) && model.save(story.id, document.id)) count++;
    }
    app.announce(`Saved ${count} ${count === 1 ? 'story' : 'stories'} across open documents. Checkouts remain in place.`);
  }

  function checkIn() {
    const story = active();
    const publish = () => {
      if (active() === story && model.checkIn(story.id)) app.announce(`Checked in ${story.title}. It is now read-only.`);
    };
    if (story.dirty) confirmAction('Check In Content', `Save and check in “${story.title}”? This publishes the current text to this workspace’s checked-in revision.`, [
      { label:'Save & Check In', run:publish },
    ]);
    else publish();
  }

  function revert() {
    const story = active();
    confirmAction('Revert Content', `Discard unsaved changes in “${story.title}” and reload its last saved revision? The story stays checked out. Other stories will not change.`, [
      { label:'Revert Content', run:() => {
        if (active() === story && model.revert(story.id)) app.announce(`Restored the last saved revision of ${story.title}.`);
      } },
    ]);
  }

  function updateContent() {
    const story = active();
    const incoming = incomingContent(doc(), story);
    if (!incoming) return;
    confirmAction('Update Content', incoming.message, [
      { label:'Apply Checked-in Revision', run:() => {
        if (active() !== story || !model.updateStory(story.id, { ...story.checkedIn, text:incoming.text }, { lockOwner:null })) return;
        app.announce(`Updated ${story.title} from its local checked-in revision.`);
      } },
    ]);
  }

  function updateDesign() {
    const target = doc();
    confirmAction('Update Design', 'Apply the late plate from this local assignment? The running section names will change. Story copy, frame positions and checkouts will not change.', [
      { label:'Apply Late Plate', run:() => {
        if (doc() !== target) return;
        const pages = target.pages.map(page => ({ ...page, edition:'City edition · Late plate',
          section:page.number === 1 ? 'Waterfront & shipping' : 'Around the city' }));
        if (model.updateDesign(target.id, { pages })) app.announce(`Updated the layout of ${target.title}.`);
      } },
    ]);
  }

  function exportPackage(kind) {
    const target = doc();
    const blocked = target?.stories.find(story => story.checkedOut || story.lockOwner || story.stale);
    const title = kind === 'return' ? 'Return For InDesign' : 'Forward For InCopy';
    if (blocked) {
      reportImport(title, blocked.checkedOut ? `Check in “${blocked.title}” before packaging this assignment.` :
        `“${blocked.title}” is not current and available for packaging. Select it and use Update Content before trying again.`);
      return;
    }
    const snapshot = model.snapshot(target.id);
    const packageId = packageDoc(target) ? target.id : `${target.id.slice(0, 112)}-package`;
    const lastVersion = Math.max(snapshot.assignment.packageVersion ?? 0, issued.get(packageId) ?? 0);
    if (lastVersion >= Number.MAX_SAFE_INTEGER - 1) {
      reportImport(title, 'This package has reached the highest supported revision.');
      return;
    }
    const packageVersion = lastVersion + 1;
    const defaultName = snapshot.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'assignment';
    const ui = dialog(title);
    const form = element('form', 'af-user-form');
    form.id = 'assignment-package-form';
    const label = element('label', '', 'File name');
    label.htmlFor = 'assignment-package-name';
    const input = element('input', 'af-text-input');
    input.id = label.htmlFor;
    input.value = `${defaultName}-${kind}-r${packageVersion}${extension}`;
    input.required = true;
    input.maxLength = 150;
    input.addEventListener('input', () => input.setCustomValidity(''));
    form.append(label, input, element('p', 'af-hint',
      `Includes ${snapshot.stories.length} checked-in ${snapshot.stories.length === 1 ? 'story' : 'stories'}. The download is Type Proof JSON, not an Adobe file. Reopen it from File > Open.`));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const stem = input.value.trim().replace(/\.typeproof\.json$/i, '');
      if (!stem || /[\\/:*?"<>|\u0000-\u001f]/.test(stem) || /^\.+$/.test(stem)) {
        input.setCustomValidity('Enter a file name without path separators or reserved characters.');
        input.reportValidity();
        return;
      }
      const { title:documentTitle, assignment, pages, stories } = snapshot;
      const portable = {
        format, schemaVersion:version, kind, packageVersion,
        document:{ id:packageId, title:documentTitle, assignment:{ id:assignment.id, title:assignment.title, desk:assignment.desk }, pages, stories },
      };
      app.download(`${stem}${extension}`, `${JSON.stringify(portable, null, 2)}\n`, 'application/json');
      issued.set(packageId, packageVersion);
      ui.close();
      app.announce(`Downloaded ${stem}${extension}.`);
    });
    const save = element('button', 'af-button af-primary', 'Download Package');
    save.type = 'submit';
    save.setAttribute('form', form.id);
    ui.content.append(form);
    ui.actions.append(save, control('Cancel', ui.close));
    ui.open();
    input.select();
  }

  const panelEntries = new Map();
  function register(commandId, command, panel = false) {
    commands.register(commandId, command);
    if (panel) panelEntries.set(commandId, command);
  }

  register('file.open', { menu:'File', label:'Open…', shortcut:'Mod+O', run:() => openPicker() });
  register('file.openRecent', { menu:'File', label:'Open Recent…', enabled:() => recent.length > 0, run:() => openPicker({ recentOnly:true }) });
  register('file.close', { menu:'File', label:'Close Document…', enabled:() => !!doc(), run:closeDocument });
  register('file.checkout', { menu:'File', label:'Check Out', enabled:() => checkoutAvailable(active()), run:checkoutStory }, true);
  register('file.save', { menu:'File', label:'Save Content', shortcut:'Mod+S', enabled:() => saveAvailable(active()), run:saveStory }, true);
  register('file.saveAll', { menu:'File', label:'Save All Content', enabled:allDirty, run:saveAll }, true);
  register('file.checkIn', { menu:'File', label:'Check In', enabled:() => model.canEdit(), run:checkIn }, true);
  register('file.revert', { menu:'File', label:'Revert Content…', enabled:() => saveAvailable(active()), run:revert }, true);
  register('file.updateContent', { menu:'File', label:'Update Content…', enabled:() => !!incomingContent(doc(), active()), run:updateContent }, true);
  register('file.updateDesign', { menu:'File', label:'Update Design…', enabled:() => pendingDesign(doc()), run:updateDesign }, true);
  register('file.user', { menu:'File', label:'User…', enabled:() => !model.documents.some(document => document.stories.some(story => story.checkedOut)), run:userDialog });
  register('assignments.checkoutAssignment', { label:'Check Out Assignment…', enabled:() => !!doc()?.stories.some(checkoutAvailable), run:checkoutAssignment }, true);
  register('assignments.openPackage', { label:'Open Package…', run:() => openPicker({ packageOnly:true }) }, true);
  register('assignments.return', { label:'Return For InDesign…', enabled:() => packageDoc(doc()), run:() => exportPackage('return') }, true);
  register('assignments.forward', { label:'Forward For InCopy…', enabled:() => packageDoc(doc()), run:() => exportPackage('forward') }, true);

  function storyStatus(story) {
    if (story.lockOwner) return { key:'locked', mark:'▣', label:`In use · ${story.lockOwner}` };
    if (story.stale) return { key:'stale', mark:'△', label:'Content out of date' };
    if (story.checkedOut && story.dirty) return { key:'editing', mark:'●', label:`Checked out · ${user} · Unsaved` };
    if (story.checkedOut) return { key:'editing', mark:'●', label:`Checked out · ${user}` };
    return { key:'available', mark:'○', label:'Available · Read-only' };
  }

  function panelButton(id, label = panelEntries.get(id).label, className = 'af-button') {
    const command = panelEntries.get(id);
    const node = control(label, event => {
      const menu = event.currentTarget.closest('details');
      if (menu) {
        menu.open = false;
        menu.querySelector('summary').focus({ preventScroll:true });
      }
      commands.run(id);
    }, className);
    node.disabled = command.enabled !== undefined && !command.enabled();
    node.dataset.afFocus = id;
    return node;
  }

  function assignmentTree(document) {
    const block = element('div', 'af-tree');
    const label = control('', () => {
      if (collapsed.has(document.id)) collapsed.delete(document.id);
      else collapsed.add(document.id);
      app.render('assignment-disclosure');
    }, 'af-assignment');
    const hidden = collapsed.has(document.id);
    label.dataset.afFocus = 'assignment';
    label.setAttribute('aria-expanded', String(!hidden));
    label.setAttribute('aria-controls', 'af-story-list');
    const marker = element('span', 'af-disclosure', hidden ? '▸' : '▾');
    marker.setAttribute('aria-hidden', 'true');
    label.append(marker, element('strong', '', document.assignment.title), element('span', 'af-assignment-count', String(document.stories.length)));
    block.append(label);
    if (pendingDesign(document)) {
      const design = element('div', 'af-design-cue');
      design.append(element('span', '', '△ Layout update available'), panelButton('file.updateDesign', 'Update Design…', 'af-inline-action'));
      block.append(design);
    }
    const stories = element('ul', 'af-story-list');
    stories.id = 'af-story-list';
    stories.hidden = hidden;
    for (const story of document.stories) {
      const listItem = element('li', '');
      const row = control('', event => app.navigateFromControl(event, () => model.selectStory(story.id)), 'af-story-row');
      row.dataset.afFocus = `story-${story.id}`;
      if (active() === story) row.setAttribute('aria-current', 'true');
      const status = storyStatus(story);
      const badge = element('span', `af-story-mark af-status-${status.key}`, status.mark);
      badge.setAttribute('aria-hidden', 'true');
      row.append(badge, element('strong', '', story.title), element('span', 'af-story-state', status.label));
      const page = document.pages.find(page => page.id === story.pageId);
      row.append(element('span', 'af-story-folio', `p. ${page.number}`));
      listItem.append(row);
      stories.append(listItem);
    }
    block.append(stories);
    return block;
  }

  function renderPanel(host) {
    const focus = host.contains(document.activeElement) ? document.activeElement.dataset.afFocus : null;
    const target = doc();
    const panel = element('section', 'af-panel');
    panel.id = 'assignments-panel';
    panel.setAttribute('aria-label', 'Assignment contents');
    const bar = element('div', 'af-panel-bar');
    bar.append(element('span', 'af-panel-kind', target ? packageDoc(target) ? 'Offline package' : target.assignment.desk : 'No assignment open'));
    const menu = element('details', 'af-panel-menu');
    const summary = element('summary', '', '⋯');
    summary.setAttribute('aria-label', 'Assignments panel menu');
    summary.title = 'Assignments panel menu';
    summary.dataset.afFocus = 'panel-menu';
    const list = element('div', 'af-panel-menu-list');
    for (const group of [
      ['assignments.openPackage', 'assignments.return', 'assignments.forward'],
      ['file.checkout', 'assignments.checkoutAssignment', 'file.save', 'file.saveAll', 'file.checkIn', 'file.revert'],
      ['file.updateContent', 'file.updateDesign'],
    ]) {
      const controls = element('div', 'af-panel-command-group');
      for (const id of group) controls.append(panelButton(id, undefined, 'af-panel-command'));
      list.append(controls);
    }
    menu.addEventListener('focusout', event => { if (!menu.contains(event.relatedTarget)) menu.open = false; });
    menu.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !menu.open) return;
      event.stopPropagation();
      menu.open = false;
      summary.focus();
    });
    menu.append(summary, list);
    bar.append(menu);
    panel.append(bar);
    if (target) {
      panel.append(assignmentTree(target));
      const strip = element('div', 'af-action-strip');
      strip.setAttribute('role', 'group');
      strip.setAttribute('aria-label', 'Selected story actions');
      strip.append(panelButton('file.checkout'), panelButton('file.save'), panelButton('file.checkIn'));
      if (incomingContent(target, active())) strip.append(panelButton('file.updateContent'));
      panel.append(strip);
    } else panel.append(panelButton('assignments.openPackage'));
    host.replaceChildren(panel);
    if (focus) {
      const next = [...panel.querySelectorAll('[data-af-focus]')].find(node => node.dataset.afFocus === focus && !node.disabled);
      (next ?? panel.querySelector('[aria-current="true"]') ?? summary).focus({ preventScroll:true });
    }
  }
  app.registerPanel('assignments', { label:'Assignments', render:renderPanel });
  app.onRender(() => { if (doc()) remember(doc().id); });
  const front = model.openDocument(cityAssignment()).pages[0];
  model.setView('layout');
  const rail = matchMedia('(max-width: 720px)').matches;
  const widthScale = (innerWidth - (rail ? 90 : 366)) / (front.width + 22);
  const heightScale = Math.max(.75, (innerHeight - 185) / (front.height + 22));
  model.updateContext({ zoom:Math.max(25, Math.floor(100 * Math.min(1, widthScale, heightScale))) });
})();
