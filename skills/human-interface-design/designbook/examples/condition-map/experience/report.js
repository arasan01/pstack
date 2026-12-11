(() => {
  'use strict';
  const {store, html, go, refresh, notify} = CM;
  const commonIcons = {'chevron-left': 'back', 'chevron-down': 'down', 'file': 'reports', 'folder': 'groups', 'users': 'share'};
  const localIcons = {
    star: '<path d="m12 3 2.8 5.9 6.5.8-4.7 4.6 1.1 6.5-5.7-3.1-5.7 3.1 1.1-6.5-4.7-4.6 6.5-.8z"/>',
    list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h1m-1 7h1m-1 7h1"/>',
    'check-square': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 12 3 3 6-6"/>',
    video: '<rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 10 6-3v10l-6-3"/>',
    tag: '<path d="M3 4h9l9 9-8 8-10-9zM7 8h.01"/>',
    'chevron-right': '<path d="m9 6 6 6-6 6"/>',
    compare: '<path d="M4 4h6v16H4zM14 4h6v16h-6z"/>',
    upload: '<path d="M4 15v5h16v-5M12 16V4m-5 5 5-5 5 5"/>',
    trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    qr: '<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM13 13h3v3h5v5h-4m-4-2v2"/>',
    print: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM6 11h1"/>',
  };
  const icon = name => localIcons[name]
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${localIcons[name]}</svg>`
    : CM.icon(commonIcons[name] || name);
  const dateTime = new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC'});
  const dateOnly = new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeZone: 'UTC'});
  const documentTypes = ['Loan agreement', 'Conservation record', 'Shipping document', 'Other'];
  const sections = [
    ['summary', 'Summary', 'star'], ['details', 'Details', 'list'],
    ['documents', 'Additional documents', 'folder'], ['checks', 'Checks', 'check-square'],
    ['images', 'Images', 'image'], ['videos', 'Videos', 'video'], ['history', 'History', 'history'],
  ];
  const fields = {
    details: [
      ['title', 'Title'], ['maker', 'Artist / Maker'], ['creationDate', 'Date of Creation'],
      ['accession', 'ID'], ['lender', 'Client / Lender'], ['marks', 'Artist / Maker Marks or Signature', 'textarea'],
    ],
    media: [['medium', 'Media'], ['edition', 'Edition Number'], ['dimensions', 'Artwork / Object Dimensions']],
    exam: [
      ['examiner', 'Examined By'], ['date', 'Date', 'date'], ['location', 'Examination Location'],
      ['notes', 'General Condition Notes', 'textarea'], ['category', 'General Condition Category', ['Excellent', 'Good', 'Fair', 'Poor', 'Very poor', 'Not examined']],
      ['title', 'Examiner Title'], ['signature', 'Signature'],
    ],
    treatment: [['notes', 'Treatment notes', 'textarea']],
    environment: [['temperatureMin', 'Minimum temperature (°C)', 'number'], ['temperatureMax', 'Maximum temperature (°C)', 'number'], ['humidityMin', 'Minimum relative humidity (%)', 'humidity'], ['humidityMax', 'Maximum relative humidity (%)', 'humidity']],
  };
  const headings = {details: 'Object details', media: 'Media details', exam: 'Examination', treatment: 'Treatment Report', environment: 'Environmental Criteria'};
  const steps = [['details', 'Update report'], ['media', 'Media details'], ['exam', 'Examination'], ['images', 'Images'], ['videos', 'Videos']];
  const versionName = snapshot => snapshot.name || `${snapshot.id.toUpperCase()}`;
  const formattedDate = (value, dateOnlyEvent = false) => value ? (dateOnlyEvent ? dateOnly : dateTime).format(new Date(value)) + (dateOnlyEvent ? '' : ' UTC') : '—';
  const overview = snapshot => snapshot.images.find(image => image.id === snapshot.overviewId) || snapshot.images[0];
  const button = (label, action, symbol = '', className = '') => `<button type="button" class="cm-r-button ${className}" data-command="${action}">${symbol ? icon(symbol) : ''}<span>${label}</span></button>`;
  const cells = rows => `<dl class="cm-r-fields">${rows.map(([label, value]) => `<div><dt>${html(label)}</dt><dd>${value ? html(value) : '<span class="cm-r-muted">—</span>'}</dd></div>`).join('')}</dl>`;
  const rowsFor = (group, snapshot) => fields[group].map(([key, label]) => [label, snapshot[group]?.[key]]);

  function dialog(title, body, opener = document.activeElement) {
    const modal = document.createElement('dialog');
    modal.className = 'cm-r-dialog';
    modal.setAttribute('aria-labelledby', 'cm-r-dialog-title');
    modal.innerHTML = `<div class="cm-r-dialog-head"><h2 id="cm-r-dialog-title">${html(title)}</h2><button type="button" class="cm-r-button cm-r-close" aria-label="Close">×</button></div>${body}`;
    modal.querySelector('.cm-r-close').onclick = () => modal.close();
    modal.addEventListener('close', () => {
      modal.remove();
      if (opener?.isConnected) opener.focus();
    }, {once: true});
    (document.querySelector('.cm-report') || document.querySelector('#cm-view')).append(modal);
    modal.showModal();
    return modal;
  }

  function summary(snapshot, report, status, canManage) {
    const image = overview(snapshot);
    const groups = store.listGroups().filter(group => report.groups.includes(group.id));
    return `<section class="cm-r-summary" aria-label="Summary">
      <div class="cm-r-hero">
        <div class="cm-r-overview">${image ? `<button type="button" data-command="overview" aria-label="Open ${html(image.label)}"><img src="${html(image.src)}" alt="${html(image.label)}"></button>` : '<span>No overview image</span>'}</div>
        <div class="cm-r-object"><span class="cm-r-status" data-status="${status}">${icon('tag')}${status}</span>
          ${cells([...rowsFor('details', snapshot).slice(2, 4), ['Medium', snapshot.media.medium], ['Dimensions', snapshot.media.dimensions]])}
          <h2>Report information</h2>
          ${cells([['Author', snapshot.author], ['Saved at', formattedDate(snapshot.savedAt)], ['Version name', status === 'Draft' ? 'Draft' : versionName(snapshot)]])}
          ${snapshot.images.length > 1 ? `<div class="cm-r-details">${snapshot.images.filter(item => item !== image).map(item => `
            <button type="button" data-command="overview" data-id="${html(item.id)}">
              <img src="${html(item.src)}" alt=""><span>${html(item.label)}<small>${item.marks.length} ${item.marks.length === 1 ? 'mark' : 'marks'}</small></span>
            </button>`).join('')}</div>` : ''}
        </div>
      </div>
      <div class="cm-r-summary-lower">
        <section><h2>Groups</h2>${groups.length ? `<ul class="cm-r-chips">${groups.map(group => `<li>${html(group.name)}${canManage ? `<button type="button" data-command="remove-group" data-id="${html(group.id)}" aria-label="Remove from ${html(group.name)}">×</button>` : ''}</li>`).join('')}</ul>` : '<p class="cm-r-muted">No groups yet.</p>'}</section>
      </div>
    </section>`;
  }

  function reportDetails(snapshot, editable) {
    return Object.keys(fields).map(group => `<section class="cm-r-section">
      <header><h2>${headings[group]}</h2>${editable ? button('Edit', 'edit-' + group, 'edit', 'cm-r-text') : ''}</header>
      ${cells(rowsFor(group, snapshot))}
    </section>`).join('');
  }

  function fileRows(items, type, editable = false) {
    if (!items.length) return `<p class="cm-r-empty">This report has no ${type === 'videos' ? 'videos' : 'additional documents'}.</p>`;
    return `<ul class="cm-r-files">${items.map(item => `<li>
      ${type === 'videos' ? `<video controls preload="metadata" src="${html(item.src)}" aria-label="${html(item.name)}"></video>` : icon('file')}
      <a href="${html(item.src)}" download="${html(item.name)}">${html(item.title || item.name)}</a>
      ${type === 'documents' ? `<span class="cm-r-file-type">${html(item.kind || 'Other')}</span>` : ''}
      ${editable ? `${type === 'documents' ? `<button type="button" class="cm-r-button cm-r-text" data-command="edit-file" data-id="${html(item.id)}" aria-label="Edit ${html(item.title || item.name)}">Edit</button>` : ''}<button type="button" class="cm-r-button cm-r-text" data-command="remove-file" data-id="${html(item.id)}" aria-label="Remove ${html(item.title || item.name)}">Remove</button>` : ''}
    </li>`).join('')}</ul>`;
  }

  function checksPanel(items, editable = false) {
    if (!items.length) return '<p class="cm-r-empty">This report has no checks.</p>';
    return `<ul class="cm-r-checks">${items.map(item => `<li><div><strong>${html(item.name)}</strong><span>${html([item.date, item.examiner].filter(Boolean).join(' · '))}</span>${item.notes ? `<p>${html(item.notes)}</p>` : ''}</div><span class="cm-r-status">${html(item.result)}</span>${editable ? `<button type="button" class="cm-r-button cm-r-text" data-command="remove-check" data-id="${html(item.id)}" aria-label="Remove ${html(item.name)}">Remove</button>` : ''}</li>`).join('')}</ul>`;
  }

  function history(report, snapshot) {
    const entries = report.versions.map(version => ({version, date: version.savedAt}));
    const seen = new Set();
    for (const version of report.versions) {
      for (const [kind, items] of [['check', version.checks], ['document', version.documents]]) {
        for (const item of items) {
          const key = `${kind}:${item.id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          entries.push({version, kind, item, date: item.addedAt || (kind === 'check' && item.date ? item.date : version.savedAt)});
        }
      }
    }
    entries.sort((a, b) => new Date(b.date) - new Date(a.date));
    const entry = ({version, kind, item, date}) => {
      const current = !kind && snapshot.id === version.id;
      const title = kind === 'check' ? item.name : kind === 'document' ? `Document · ${item.title || item.name}` : `Report version ${version.id.slice(1)} · ${versionName(version)}`;
      const author = item?.author || item?.examiner || version.author;
      const text = `<span><strong>${html(title)}</strong><small>${html(formattedDate(date, date.length === 10))} · ${html(author || '—')} · Web-V3</small></span>`;
      if (kind === 'document') return `<li><a href="${html(item.src)}" download="${html(item.name)}">${icon('file')}${text}${icon('chevron-right')}</a></li>`;
      const check = kind === 'check' ? `data-check="${html(item.id)}"` : '';
      return `<li><button type="button" data-command="${kind === 'check' ? 'open-check' : 'open-version'}" data-id="${html(version.id)}" ${check} ${current ? 'aria-current="true"' : ''}>${icon(kind === 'check' ? 'check-square' : 'file')}${text}${current ? '<span class="cm-r-history-current">This version</span>' : ''}${icon('chevron-right')}</button></li>`;
    };
    return `<section class="cm-r-section"><header><h2>History</h2>${report.versions.length > 1 ? button('Compare versions', 'compare', 'compare', 'cm-r-secondary') : ''}</header>
      ${entries.length ? `<ul class="cm-r-history">${entries.map(entry).join('')}</ul>` : '<p class="cm-r-empty">No version has been submitted yet.</p>'}
    </section>`;
  }

  function control(key, label, kind, value) {
    const text = html(value || '');
    return `<label class="cm-r-field"><span>${html(label)}</span>${Array.isArray(kind)
      ? `<select name="${key}"><option value="">Select a category</option>${(value && !kind.includes(value) ? [value, ...kind] : kind).map(option => `<option ${option === value ? 'selected' : ''}>${html(option)}</option>`).join('')}</select>`
      : kind === 'textarea' ? `<textarea name="${key}" rows="4">${text}</textarea>`
      : `<input name="${key}" type="${kind === 'humidity' ? 'number' : kind || 'text'}" value="${text}"${kind === 'humidity' ? ' min="0" max="100" step="any"' : kind === 'number' ? ' step="any"' : ''}>`}</label>`;
  }

  function openWizard(reportId, section, direct) {
    const report = store.getReport(reportId);
    store.startDraft(reportId);
    go({screen: 'wizard', reportId, section, direct, mode: report.versions.length ? 'update' : 'create'});
  }

  function submissionError(reportId) {
    const snapshot = store.getDraft(reportId);
    if (!snapshot.details.title.trim()) return 'Enter a title in Object details before submitting.';
    if (store.hasAccession(snapshot.details.accession, reportId)) return 'This ID already belongs to another report. Change the ID in Object details before submitting.';
    const environment = snapshot.environment || {};
    for (const [min, max, label] of [['temperatureMin', 'temperatureMax', 'temperature'], ['humidityMin', 'humidityMax', 'relative humidity']]) {
      if (environment[min] && environment[max] && Number(environment[min]) > Number(environment[max])) return `The minimum ${label} exceeds the maximum. Correct Environmental Criteria before submitting.`;
    }
    if (['humidityMin', 'humidityMax'].some(key => environment[key] && (Number(environment[key]) < 0 || Number(environment[key]) > 100))) return 'Relative humidity must be between 0% and 100%. Correct Environmental Criteria before submitting.';
    return '';
  }

  function showSubmissionError(form, reportId) {
    const message = submissionError(reportId);
    const error = form.querySelector('.cm-r-submit-error');
    error.textContent = message;
    error.hidden = !message;
    if (message) error.focus();
    return Boolean(message);
  }

  function finish(reportId, commit, name, section = 'summary') {
    if (commit) {
      const version = store.submit(reportId, name);
      go({screen: 'report', reportId, section, mode: 'view', versionId: null});
      notify(`Version ${version.id.slice(1)} submitted · ${versionName(version)}`);
    } else {
      store.saveDraft(reportId);
      go({screen: 'report', reportId, section, mode: 'draft', versionId: null});
      notify('Draft saved. Published versions are unchanged.');
    }
  }

  function draftDecision(reportId, section) {
    const modal = dialog('Save changes', `<p>Save your changes as a draft or submit a new report version. Submitted versions are kept in History.</p>
      <form><label class="cm-r-field"><span>Version name</span><input name="version" placeholder="e.g. Post-transport"></label>
      <p class="cm-r-submit-error" tabindex="-1" role="alert" hidden></p>
      <footer>${button('Cancel', 'cancel')}${button('Save as draft', 'save', '', 'cm-r-secondary')}<button type="submit" class="cm-r-button cm-r-primary">Save as version</button></footer></form>`);
    modal.querySelector('[data-command="cancel"]').onclick = () => modal.close();
    modal.querySelector('[data-command="save"]').onclick = () => { modal.close(); finish(reportId, false, '', section); };
    modal.querySelector('form').onsubmit = event => {
      event.preventDefault();
      if (showSubmissionError(event.currentTarget, reportId)) return;
      const name = new FormData(event.currentTarget).get('version').trim();
      modal.close();
      finish(reportId, true, name, section);
    };
  }

  function pickFiles(input) {
    return Promise.all(Array.from(input.files, file => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('load', () => resolve({id: crypto.randomUUID(), name: file.name, type: file.type, src: reader.result, addedAt: new Date().toISOString(), author: store.me}), {once: true});
      reader.addEventListener('error', () => reject(new Error(`Could not read ${file.name}`)), {once: true});
      reader.readAsDataURL(file);
    })));
  }

  function bindFileInput(input, apply, {maxFiles = Infinity, maxBytes = 1024 * 1024, accept} = {}) {
    input.onchange = async () => {
      if (!input.files.length) return;
      if (input.files.length > maxFiles || [...input.files].some(file => file.size > maxBytes || (accept && !accept(file)))) {
        notify(`Choose ${maxFiles === Infinity ? 'supported files' : `up to ${maxFiles} supported file${maxFiles === 1 ? '' : 's'}`} of ${Math.round(maxBytes / 1024)} KB or less each.`);
        input.value = '';
        return;
      }
      let items;
      try { items = await pickFiles(input); }
      catch (error) { notify(error.message); input.value = ''; return; }
      if (input.isConnected) apply(items);
    };
  }

  function recordFiles(reportId, key, modalHost) {
    const snapshot = store.getDraft(reportId);
    const videos = key === 'videos';
    const suffix = videos ? 'Upload video' : 'Upload documents';
    modalHost.innerHTML = `<section class="cm-r-section"><header><h2>${videos ? 'Videos' : 'Additional documents'}</h2></header>
      ${videos && snapshot.videos.length === 2 ? '<p class="cm-r-muted">Both video slots are in use. Remove a video to attach another.</p>' : `<label class="cm-r-upload"><span>${suffix}</span><input type="file" ${videos ? 'accept="video/mp4,video/webm,video/ogg,video/quicktime"' : 'accept="application/pdf,image/jpeg,image/png,text/plain,.pdf,.jpg,.jpeg,.png,.txt"'} multiple></label><p class="cm-r-muted">${videos ? 'Up to two videos per report.' : 'PDF, JPEG, PNG or text.'} 1 MB per file in this local study.</p>`}
      ${fileRows(snapshot[key], key, true)}</section>`;
    modalHost.querySelectorAll('[data-command="edit-file"]').forEach(element => element.onclick = () => {
      const item = snapshot.documents.find(document => document.id === element.dataset.id);
      const modal = dialog('Edit document', `<form>${control('title', 'Title', 'text', item.title || item.name)}${control('kind', 'Type', documentTypes, item.kind || 'Other')}
        <footer>${button('Cancel', 'cancel') }<button type="submit" class="cm-r-button cm-r-primary">Save document details</button></footer></form>`, element);
      modal.querySelector('[data-command="cancel"]').onclick = () => modal.close();
      modal.querySelector('form').onsubmit = event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        store.updateDraft(reportId, draft => {
          const document = draft.documents.find(file => file.id === item.id);
          document.title = values.get('title').trim() || document.name;
          document.kind = values.get('kind') || 'Other';
        });
        modal.close();
        recordFiles(reportId, key, modalHost);
        modalHost.querySelector(`[data-command="edit-file"][data-id="${CSS.escape(item.id)}"]`).focus();
      };
    });
    modalHost.querySelectorAll('[data-command="remove-file"]').forEach(element => element.onclick = () => {
      store.updateDraft(reportId, draft => { draft[key] = draft[key].filter(item => item.id !== element.dataset.id); });
      recordFiles(reportId, key, modalHost);
      modalHost.querySelector('input')?.focus();
    });
    const input = modalHost.querySelector('input');
    if (input) bindFileInput(input, items => {
      store.updateDraft(reportId, draft => draft[key].push(...items));
      recordFiles(reportId, key, modalHost);
      modalHost.querySelector('input,button,a')?.focus();
    }, {maxFiles: videos ? 2 - snapshot.videos.length : Infinity, accept: videos ? file => file.type.startsWith('video/') : file => /\.(pdf|jpe?g|png|txt)$/i.test(file.name)});
  }

  function checkEditor(host, reportId) {
    const snapshot = store.getDraft(reportId);
    host.innerHTML = `<section class="cm-r-section"><header><h2>Checks</h2></header>${checksPanel(snapshot.checks, true)}
      <form class="cm-r-check-form"><h3>Add a check</h3>
      <label class="cm-r-field"><span>Check name</span><input name="name" placeholder="e.g. Packing inspection" required></label>
      ${control('examiner', 'Checked by', 'text', snapshot.exam.examiner)}${control('date', 'Check date', 'date', new Date().toISOString().slice(0, 10))}
      ${control('result', 'Result', ['No change', 'Change observed', 'Needs follow-up'], 'No change')}
      ${control('notes', 'Check notes', 'textarea')}
      <button type="submit" class="cm-r-button cm-r-primary">Add check to draft</button></form></section>`;
    host.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.currentTarget));
      values.name = values.name.trim();
      const input = event.currentTarget.elements.name;
      if (!values.name) {
        input.setCustomValidity('Enter a check name.');
        input.reportValidity();
        input.oninput = () => input.setCustomValidity('');
        return;
      }
      store.updateDraft(reportId, draft => draft.checks.push({id: crypto.randomUUID(), author: store.me, ...values}));
      checkEditor(host, reportId);
      host.querySelector('[name="name"]').focus();
      notify('Check added to the draft.');
    };
    host.querySelectorAll('[data-command="remove-check"]').forEach(element => element.onclick = () => {
      store.updateDraft(reportId, draft => { draft.checks = draft.checks.filter(item => item.id !== element.dataset.id); });
      checkEditor(host, reportId);
      host.querySelector('[name="name"]').focus();
    });
  }

  function renderWizard(root, route, report, snapshot) {
    const {reportId, section, direct} = route;
    const step = steps.findIndex(([key]) => key === section);
    const label = headings[section] || sections.find(([key]) => key === section)?.[1];
    const reportSection = fields[section] ? 'details' : section;
    const leave = mode => go({screen: 'report', reportId, section: direct ? reportSection : 'summary', mode});
    root.innerHTML = `<div class="cm-report cm-r-wizard">
      <div class="cm-r-tools"><div class="cm-r-tools-back">${button('Go back', 'leave', 'chevron-left')}</div>
        ${direct ? `<span class="cm-r-direct-label">Edit ${html(label)}</span>` : `<nav class="cm-r-steps" aria-label="Update report steps">${steps.map(([key, name], index) => `<button type="button" data-command="step" data-id="${key}" ${index === step ? 'aria-current="step"' : ''}>${html(index === 0 && route.mode === 'create' ? 'Create report' : name)}</button>`).join('')}</nav>`}
        ${button('Discard update', 'discard', 'trash', 'cm-r-tools-end')}
      </div>
      <section class="cm-r-wizard-main" aria-labelledby="cm-r-wizard-title"><header class="cm-r-wizard-head"><p>${html(snapshot.details.accession || 'New report')} · ${html(snapshot.details.title || 'Untitled report')}</p><h1 id="cm-r-wizard-title" tabindex="-1">${html(label)}</h1></header>
        <div data-wizard-content></div>
        ${!direct && section === 'videos' ? `<form id="cm-r-finish" class="cm-r-finish"><fieldset><legend>Finish update</legend>
          <label><input type="radio" name="disposition" value="draft"><span><strong>Save version as a draft</strong><small>Keep working without changing the published report.</small></span></label>
          <label><input type="radio" name="disposition" value="submit" checked><span><strong>Submit version</strong><small>Save this examination and evidence as a separate version in History.</small></span></label>
          <label class="cm-r-field"><span>Version name</span><input name="version" placeholder="${report.versions.length ? 'e.g. Post-transport' : 'e.g. Intake'}"></label>
          <p class="cm-r-submit-error" tabindex="-1" role="alert" hidden></p>
        </fieldset></form>` : ''}
        <footer class="cm-r-wizard-footer">${step > 0 && !direct ? button('Back', 'previous', 'chevron-left', 'cm-r-secondary') : ''}
          ${direct ? button('Save', 'finish-direct', '', 'cm-r-primary') : section === 'videos' ? '<button type="submit" form="cm-r-finish" class="cm-r-button cm-r-primary">Finish</button>' : button('Next', 'next', 'chevron-right', 'cm-r-primary')}
        </footer>
      </section></div>`;
    const host = root.querySelector('[data-wizard-content]');
    if (fields[section]) {
      host.innerHTML = `<div class="cm-r-wizard-fields">${fields[section].map(([key, text, kind]) => control(key, text, kind, snapshot[section]?.[key])).join('')}</div>`;
      host.addEventListener('change', event => {
        const {name, value} = event.target;
        if (fields[section].some(([key]) => key === name)) store.updateDraft(reportId, draft => { (draft[section] ||= {})[name] = value; });
      });
      if (section === 'details') {
        const artwork = overview(snapshot);
        host.insertAdjacentHTML('beforeend', `<div class="cm-r-overview-edit"><div>
          <label class="cm-r-upload"><span>Upload overview image</span><input type="file" accept="image/jpeg,image/png,image/webp"></label>
          ${snapshot.images.length ? `<label class="cm-r-field"><span>Overview image</span><select name="overview">${snapshot.images.map(image => `<option value="${html(image.id)}" ${image.id === artwork.id ? 'selected' : ''}>${html(image.label)}</option>`).join('')}</select></label>` : ''}
          </div>${artwork ? `<img src="${html(artwork.src)}" alt="${html(artwork.label)}">` : ''}</div>`);
        bindFileInput(host.querySelector('[type="file"]'), ([item]) => {
          store.updateDraft(reportId, draft => {
            draft.images.push({id: item.id, label: item.name, src: item.src, marks: []});
            draft.overviewId = item.id;
          });
          refresh();
        }, {maxFiles: 1, accept: file => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)});
        const selector = host.querySelector('[name="overview"]');
        if (selector) selector.onchange = () => {
          const selected = selector.value;
          store.updateDraft(reportId, draft => { draft.overviewId = selected; });
          const img = host.querySelector('.cm-r-overview-edit img');
          const artwork = snapshot.images.find(image => image.id === selected);
          img.src = artwork.src;
          img.alt = artwork.label;
        };
      }
    } else if (section === 'images') {
      CM.renderImages(host, {reportId, snapshot, editable: true, wizard: true, direct, reportMode: 'draft'});
    } else if (section === 'checks') {
      checkEditor(host, reportId);
    } else {
      recordFiles(reportId, section, host);
    }
    const chooseStep = value => {
      go({section: value});
      root.querySelector('.cm-r-wizard h1').setAttribute('tabindex', '-1');
      root.querySelector('.cm-r-wizard h1').focus();
    };
    root.querySelector('.cm-r-wizard').onclick = event => {
      const target = event.target.closest('[data-command]');
      if (!target) return;
      switch (target.dataset.command) {
        case 'leave':
          store.saveDraft(reportId);
          leave('draft');
          break;
        case 'discard': {
          const modal = dialog('Discard update?', `<p>${report.versions.length ? 'Changes in this draft will be lost. All submitted versions will remain in History.' : 'This report has no submitted versions. Its draft and evidence will be discarded.'}</p><footer>${button('Keep editing', 'cancel')}${button('Discard update', 'confirm', '', 'cm-r-danger')}</footer>`, target);
          modal.querySelector('[data-command="cancel"]').onclick = () => modal.close();
          modal.querySelector('[data-command="confirm"]').onclick = () => {
            modal.close();
            store.discardDraft(reportId);
            if (report.versions.length) leave('view');
            else CM.backToCollection();
          };
          break;
        }
        case 'step': chooseStep(target.dataset.id); break;
        case 'previous': chooseStep(steps[step - 1][0]); break;
        case 'next': chooseStep(steps[step + 1][0]); break;
        case 'finish-direct': draftDecision(reportId, reportSection); break;
      }
    };
    const form = root.querySelector('#cm-r-finish');
    if (form) {
      form.onchange = () => { form.elements.version.disabled = form.elements.disposition.value === 'draft'; };
      form.onsubmit = event => {
        event.preventDefault();
        const request = new FormData(form);
        if (request.get('disposition') === 'submit' && showSubmissionError(form, reportId)) return;
        finish(reportId, request.get('disposition') === 'submit', (request.get('version') || '').trim());
      };
    }
  }

  function changeGroup(report, removeId) {
    const groups = store.listGroups();
    const removing = removeId ? groups.find(group => group.id === removeId) : null;
    const available = groups.filter(group => !report.groups.includes(group.id));
    if (!removing && !available.length) {
      const modal = dialog('Add to group', `<p>${groups.length ? 'This report already belongs to every group.' : 'Create a group in the collection before adding a report.'}</p><footer>${button('Close', 'cancel', '', 'cm-r-secondary')}</footer>`);
      modal.querySelector('[data-command="cancel"]').onclick = () => modal.close();
      return;
    }
    const modal = dialog(removing ? 'Remove from group?' : 'Add to group', `<form>${removing
      ? `<p>This report will be removed from ${html(removing.name)}. The report and its versions will not be deleted.</p>`
      : `<label class="cm-r-field"><span>Group</span><select name="group">${available.map(group => `<option value="${html(group.id)}">${html(group.name)}</option>`).join('')}</select></label>`}
      <footer>${button('Cancel', 'cancel')}<button type="submit" class="cm-r-button cm-r-primary">${removing ? 'Remove from group' : 'Add to group'}</button></footer></form>`);
    modal.querySelector('[data-command="cancel"]').onclick = () => modal.close();
    modal.querySelector('form').onsubmit = event => {
      event.preventDefault();
      store.setGroupMembers(removing ? removing.id : new FormData(event.currentTarget).get('group'), [report.id], !removing);
      modal.close();
      refresh();
    };
  }

  function renderReport(root, route) {
    const {reportId, mode, versionId, accessGroup} = route;
    const report = store.getReport(reportId);
    const latest = store.getVersion(reportId);
    const draft = store.getDraft(reportId);
    const handoff = mode === 'handoff';
    const draftView = !handoff && (mode === 'draft' || !latest) && Boolean(draft);
    const snapshot = draftView ? draft : store.getVersion(reportId, versionId);
    const historical = !draftView && snapshot && snapshot.id !== latest?.id;
    const hasAccess = !handoff || (versionId && snapshot && CM.isPreview(reportId, versionId, accessGroup));
    if (!hasAccess || !snapshot) {
      root.innerHTML = `<section class="cm-report cm-r-unavailable"><h1>${hasAccess ? 'Report not available' : 'Preview unavailable'}</h1><p>${hasAccess ? 'The requested report version could not be found.' : 'Local preview access is not active for this version.'}</p>${button('Go back', 'leave', 'chevron-left')}</section>`;
      root.querySelector('button').onclick = () => CM.backToCollection();
      return;
    }
    const external = report.organisation !== store.organisation || report.shared;
    const ownerAccess = !handoff && store.canEdit(report);
    const editable = ownerAccess && !historical && mode !== 'version';
    if (route.screen === 'wizard' && editable && draft) {
      renderWizard(root, route, report, draft);
      return;
    }
    const active = sections.some(([key]) => key === route.section && (!handoff || key !== 'history')) ? route.section : 'summary';
    const versionView = historical || mode === 'version';
    const status = handoff || external ? 'Read only' : historical ? 'Historical version' : mode === 'version' ? 'Read only' : report.archived ? 'Archived' : draftView ? 'Draft' : 'Published';
    const version = draftView ? null : snapshot;
    const nav = sections.filter(([key]) => !handoff || key !== 'history');
    const selectedTitle = nav.find(([key]) => key === active)[1];
    const body = {
      summary: () => summary(snapshot, report, status, editable),
      details: () => reportDetails(snapshot, editable),
      documents: () => `<section class="cm-r-section"><header><h2>Additional documents</h2>${editable ? button('Upload', 'edit-documents', 'upload', 'cm-r-text') : ''}</header>${fileRows(snapshot.documents, 'documents')}</section>`,
      checks: () => `<section class="cm-r-section"><header><h2>Checks</h2>${editable ? button('Add a check', 'edit-checks', 'plus', 'cm-r-text') : ''}</header>${checksPanel(snapshot.checks)}</section>`,
      images: () => `<section class="cm-r-section"><header><h2>Images</h2>${editable ? button('Edit / Add images', 'edit-images', 'edit', 'cm-r-text') : ''}</header><div data-report-images></div></section>`,
      videos: () => `<section class="cm-r-section"><header><h2>Videos</h2>${editable ? button('Edit / Add video', 'edit-videos', 'edit', 'cm-r-text') : ''}</header>${fileRows(snapshot.videos, 'videos')}</section>`,
      history: () => history(report, snapshot),
    };
    root.innerHTML = `<div class="cm-report">
      <div class="cm-r-tools">
        <div class="cm-r-tools-back">${button(handoff ? 'Exit preview' : 'Go back', 'back', 'chevron-left')}</div>
        <div class="cm-r-tool-cluster">
          ${version && ownerAccess ? button('Share', 'share', 'users', 'cm-r-primary') : ''}
          ${editable ? button(draft ? 'Resume draft' : 'Update', draft ? 'resume-draft' : 'update', 'edit', !version ? 'cm-r-primary' : '') : ''}
          ${version && (!handoff || CM.canExportPreview(reportId, version.id, accessGroup)) ? button('PDF', 'pdf', 'file') : ''}
          ${editable ? button('Add Check', 'edit-checks', 'plus') : ''}
          ${!handoff ? button('QR Code', 'qr', 'qr') : ''}
          ${editable ? button('Add to', 'add-to', 'chevron-down', 'cm-r-tools-end') : ''}
        </div>
      </div>
      <div class="cm-r-workspace">
        <nav class="cm-r-nav" aria-label="Report sections"><div class="cm-r-nav-label">${icon('file')} Report</div>
          <div>${nav.map(([key, label, symbol]) => `<button type="button" data-command="section" data-id="${key}" ${key === active ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span></button>`).join('')}</div>
          <label class="cm-r-section-select"><span>Report section</span><select name="report-section">${nav.map(([key, label]) => `<option value="${key}" ${key === active ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        </nav>
        <section class="cm-r-main" aria-label="${selectedTitle}">
          ${handoff || versionView || draftView ? `<div class="cm-r-context"><strong>${handoff ? 'Read-only preview' : status}</strong>${handoff && accessGroup ? `<span>${html(store.listGroups().find(group => group.id === accessGroup)?.name)}</span>` : ''}<span>${draftView ? 'Not submitted' : `${html(snapshot.id.toUpperCase())} · ${html(versionName(snapshot))}`}</span>${versionView && !handoff ? button('Back to current version', 'latest', '', 'cm-r-text') : ''}${draftView && latest ? button('View published version', 'latest', '', 'cm-r-text') : ''}</div>` : ''}
          <header class="cm-r-title"><span>TEMPLATE: ${html(snapshot.template)}</span><h1 tabindex="-1">${html(snapshot.details.title || 'Untitled report')}</h1><p>${html(snapshot.details.maker || 'Unknown maker')}</p></header>
          ${body[active]()}
        </section>
      </div>
    </div>`;
    if (active === 'images') CM.renderImages(root.querySelector('[data-report-images]'), {reportId, snapshot, editable: draftView && editable, wizard: false, versionId: snapshot.id, reportMode: mode, accessGroup});
    root.querySelector('[name="report-section"]').onchange = event => {
      go({section: event.target.value});
      root.querySelector('[name="report-section"]').focus();
    };
    root.querySelector('.cm-report').onclick = event => {
      const target = event.target.closest('[data-command]');
      if (!target) return;
      const {command, id} = target.dataset;
      if (command.startsWith('edit-')) {
        if (editable) openWizard(reportId, command.slice(5), true);
        return;
      }
      switch (command) {
        case 'back':
          if (handoff) CM.exitPreview(reportId, versionId, accessGroup);
          else CM.backToCollection();
          break;
        case 'section':
          if (id !== active) {
            go({section: id});
            root.querySelector(`.cm-r-nav [data-id="${id}"]`).focus();
          }
          break;
        case 'update': openWizard(reportId, 'details', false); break;
        case 'resume-draft': CM.resumeDraft(reportId); break;
        case 'latest':
          go({section: 'summary', mode: 'view', versionId: null});
          root.querySelector('.cm-r-title h1').focus();
          break;
        case 'open-version':
          go({section: 'summary', mode: 'version', versionId: id});
          root.querySelector('.cm-r-title h1').focus();
          break;
        case 'open-check': {
          const check = store.getVersion(reportId, id).checks.find(item => item.id === target.dataset.check);
          const modal = dialog(check.name, `${cells([['Date', check.date], ['Checked by', check.examiner], ['Result', check.result], ['Check notes', check.notes]])}
            <footer>${button('Close', 'close-check', '', 'cm-r-secondary')}</footer>`, target);
          modal.querySelector('[data-command="close-check"]').onclick = () => modal.close();
          break;
        }
        case 'compare': CM.openComparison(reportId, draftView ? latest.id : snapshot.id); break;
        case 'overview': {
          const image = id ? snapshot.images.find(item => item.id === id) : overview(snapshot);
          go({screen: 'image', reportId, imageId: image.id, versionId: draftView ? null : snapshot.id, mode: draftView ? 'draft' : 'readonly', returnTo: 'report', returnSection: 'summary', reportMode: mode, accessGroup});
          break;
        }
        case 'share': CM.openShare(reportId, version.id); break;
        case 'pdf': CM.openReportOutput(reportId, version.id); break;
        case 'qr': CM.openIdentityLabel(reportId, snapshot); break;
        case 'add-to': changeGroup(report); break;
        case 'remove-group': changeGroup(report, id); break;
      }
    };
  }

  Object.assign(CM, {renderReport, reportFields: Object.entries(fields).map(([key, entries]) => [key, headings[key], entries]), reportDialog: dialog, reportIcon: icon});
})();
