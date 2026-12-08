(() => {
  'use strict';

  const FP = window.FoldProof;
  const $ = id => document.getElementById(id);
  const steps = $('wb-steps');
  const browser = $('wb-browser-content');
  const menu = $('wb-menu');
  const dialog = $('wb-dialog');
  const dialogBody = $('wb-dialog-body');
  const jobFile = $('wb-job-file');
  const jobInspector = $('job-inspector');
  const productInspector = $('product-inspector');
  const hostParams = new URLSearchParams(location.search);
  const hosted = window.parent !== window && hostParams.get('studio') === '1' && Boolean(hostParams.get('instance')?.trim());
  let browserMode = 'active-job';
  let resourceQuery = '';
  let menuAnchor = null;
  let dialogInvoker = null;
  let status = 'Ready';
  let browserSignature;
  const closedBranches = new Set();

  function html(value) {
    return String(value ?? '').replace(/[&<>'"]/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'}[char]));
  }

  const icons = {
    job: '<path d="M3 7h7l2 2h9v10H3z"/><path class="wb-icon-accent" d="M7 5l8-2 3 9-8 2z"/><path d="M3 11h18l-2 8H3z"/>',
    product: '<path d="M5 4h14v16H5z"/><path class="wb-icon-accent" d="M5 4h4v16H5z"/><path class="wb-icon-ink" d="M12 8h4m-4 3h4m-4 3h3"/>',
    master: '<path d="M6 3h13v18H6z"/><path class="wb-icon-ink" d="M9 6h7v12H9zM3 8v9m0-9h2m-2 9h2"/>',
    binding: '<path d="M3 5q5-2 9 1 4-3 9-1v13q-5-2-9 1-4-3-9-1z"/><path class="wb-icon-ink" d="M12 6v13m-6-9 3 1m6 0 3-1"/>',
    marks: '<circle cx="12" cy="12" r="7"/><path class="wb-icon-ink" d="M12 2v7m0 6v7M2 12h7m6 0h7"/>',
    plates: '<path d="M3 6h18v12H3z"/><path class="wb-icon-accent" d="M6 8h12v8H6z"/><path class="wb-icon-ink" d="M8 12h8m-4-3v6"/>',
    schemes: '<path d="M3 5h18v14H3z"/><path class="wb-icon-ink" d="M12 5v14M5 12h3m8 0h3"/><path class="wb-icon-mark" d="M12 9l2 3-2 3-2-3z"/>',
    contents: '<path d="M5 3h9l5 5v13H5z"/><path class="wb-icon-ink" d="M14 3v5h5m-10 4h6m-6 4h6"/>',
    output: '<path d="M6 3h12v7H6zM3 9h18v8H3z"/><path class="wb-icon-accent" d="M7 14h10v7H7z"/><path class="wb-icon-ink" d="M16 12h2"/>',
    new: '<path d="M6 3h8l5 5v12H6z"/><path class="wb-icon-ink" d="M14 3v5h5"/><circle class="wb-icon-mark" cx="8" cy="17" r="4"/><path class="wb-icon-ink" d="M8 15v4m-2-2h4"/>',
    open: '<path d="M3 6h8l2 3h8v10H3z"/><path class="wb-icon-mark" d="M5 11h17l-3 8H3z"/>',
  };
  const icon = key => `<svg class="wb-icon" viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>`;
  $('wb-new').insertAdjacentHTML('afterbegin', icon('new'));
  $('wb-open').insertAdjacentHTML('afterbegin', icon('open'));
  const visited = new Set();
  const expandedPages = new Set();
  steps.innerHTML = FP.steps.map(step => `<li><button class="wb-step" type="button" data-step="${step.id}">${icon(step.id)}<span>${step.label}</span><small hidden></small></button></li>`).join('');

  const library = [
    {key: 'templates', label: 'Job Templates', field: 'Template'},
    {key: 'plates', label: 'Plate Templates', field: 'Plate template'},
    {key: 'stocks', label: 'Papers (Printing Stocks)', field: 'Printing stock'},
    {key: 'schemes', label: 'Schemes', field: 'Folding scheme'},
    {key: 'customers', label: 'Customer Data', field: 'Customer'},
    {key: 'output', label: 'Output Parameter Sets', field: 'Output parameter set'},
  ];
  const captions = Object.fromEntries(library.map(entry => [entry.key, entry]));
  const jobName = job => [job.number, job.name].filter(Boolean).join(' · ');
  const findResource = (group, id) => FP.resources[group].find(resource => resource.id === id);
  const resourceSummary = (group, id) => findResource(group, id)?.label ?? 'Not assigned';
  const pressResourceFields = {plates: 'plateId', stocks: 'stockId', schemes: 'schemeId'};

  function treeItem({iconName, label, focus, current = false, attrs, menuAttrs = ''}) {
    return `<div class="wb-tree-row"><button class="wb-tree-item" type="button" data-focus="${html(focus)}" title="${html(label)}"${current ? ' aria-current="true"' : ''} ${attrs}>${icon(iconName)}<span>${html(label)}</span></button>${menuAttrs ? `<button class="wb-tree-more" type="button" aria-label="Commands for ${html(label)}" aria-haspopup="menu" aria-expanded="false" data-focus="more-${html(focus)}" ${menuAttrs}>···</button>` : ''}</div>`;
  }

  function jobBranch(job, context) {
    const node = treeItem({iconName: 'job', label: jobName(job), focus: 'job', current: context.step === 'job', attrs: 'data-step="job"', menuAttrs: 'data-job-menu'});
    const parts = job.parts.map(part => {
      const active = context.partId === part.id;
      const id = html(part.id);
      const partNode = treeItem({iconName: part.kind === 'imposition' ? 'product' : 'binding', label: part.name, focus: `part-${part.id}`, current: active,
        attrs: `data-part="${id}"`, menuAttrs: `data-part-menu="${id}"`});
      if (!active || part.kind !== 'imposition') return `<li>${partNode}</li>`;
      const sheetNodes = [['press', 'plates', 'Press Sheet 1'], ['folding', 'schemes', 'Folding Sheet 1']].map(([view, iconName, label]) => `<li>${treeItem({
        iconName, label, focus: `${view}-${part.id}`, current: context.view === view,
        attrs: `data-tree-view="${view}" data-tree-part="${id}"`,
        menuAttrs: view === 'folding' ? `data-fold-menu="${id}"` : '',
      })}</li>`).join('');
      const pages = [1, 2, 3, 4].map(number => `<li>${treeItem({
        iconName: 'contents', label: `Page ${number}`, focus: `page-${part.id}-${number}`,
        current: context.view === 'pages' && context.slot === number,
        attrs: `data-tree-view="pages" data-tree-part="${id}" data-tree-slot="${number}"`,
      })}</li>`).join('');
      return `<li>${partNode}<ul>${sheetNodes}<li><details data-pages-for="${id}"${expandedPages.has(part.id) ? ' open' : ''}><summary class="wb-page-branch">Page List</summary><ul>${pages}</ul></details></li></ul></li>`;
    }).join('');
    const docs = job.documents.map(doc => `<li>${treeItem({iconName: 'contents', label: doc.label, focus: `document-${doc.id}`,
      current: context.view === 'document' && context.documentId === doc.id, attrs: `data-document="${html(doc.id)}"`})}</li>`).join('');
    const active = FP.part();
    const currentResources = active.kind === 'imposition' ? [['plates', active.plateId], ['stocks', active.stockId], ['schemes', active.schemeId]] : [];
    currentResources.push(['output', job.output.parameterSetId]);
    const internal = currentResources.map(([group, id]) => `<li>${treeItem({iconName: group === 'stocks' ? 'master' : group, label: resourceSummary(group, id), focus: `internal-${group}`,
      attrs: `data-resource="${group}" data-resource-id="${html(id)}" data-internal`})}</li>`).join('');
    return `<div class="wb-job-tree"><ul class="wb-tree"><li>${node}<ul>${parts}</ul></li>
      <li><div class="wb-tree-section">Documents (${job.documents.length})</div>${docs ? `<ul>${docs}</ul>` : '<div class="wb-empty">No source documents</div>'}</li></ul>
      <h3 class="wb-pane-title wb-internal-caption">Internal Resources</h3><ul class="wb-tree">${internal}</ul></div>`;
  }

  function resourceGroups() {
    const query = resourceQuery.trim().toLowerCase();
    return library.map(({key, label}) => {
      const matches = FP.resources[key].filter(item => !query || `${label} ${item.label}`.toLowerCase().includes(query));
      if (!matches.length) return '';
      return `<li><details data-branch="${key}"${closedBranches.has(key) && !query ? '' : ' open'}><summary>${label}</summary><ul>${matches.map(item => `<li>${treeItem({
        iconName: ({templates: 'open', stocks: 'master', customers: 'job'})[key] ?? key, label: item.label, focus: `library-${key}-${item.id}`,
        attrs: `data-resource="${key}" data-resource-id="${item.id}"`,
      })}</li>`).join('')}</ul></details></li>`;
    }).join('') || '<li class="wb-empty">No matching resources</li>';
  }

  function renderBrowser(job, context) {
    $('wb-active-job').setAttribute('aria-pressed', String(browserMode === 'active-job'));
    $('wb-resources').setAttribute('aria-pressed', String(browserMode === 'resources'));
    const active = FP.part();
    const key = browserMode === 'resources' ? browserMode : JSON.stringify([browserMode, jobName(job), job.parts.map(item => [item.id, item.name]),
      job.documents.map(item => [item.id, item.label]), active.id, active.stockId, active.plateId, active.schemeId, job.output.parameterSetId,
      context.step === 'job', context.view, context.view === 'pages' ? context.slot : context.documentId]);
    if (browserSignature === key) return;
    browserSignature = key;
    const focused = browser.contains(document.activeElement) ? document.activeElement.dataset.focus : null;
    const scroll = browser.scrollTop;
    browser.innerHTML = browserMode === 'active-job' ? jobBranch(job, context)
      : `<div class="wb-browser-body"><input type="search" class="wb-filter" id="wb-resource-filter" aria-label="Find resources" placeholder="Find…" value="${html(resourceQuery)}"><ul class="wb-tree" id="wb-resource-groups">${resourceGroups()}</ul></div>`;
    if (focused) browser.querySelector(focusSelector(focused))?.focus({preventScroll: true});
    browser.scrollTop = scroll;
  }

  const focusSelector = key => `[data-focus="${CSS.escape(key)}"]`;
  function recoverFocus(invoker) {
    if (!invoker) return;
    const fallback = invoker.dataset.focus ? browser.querySelector(focusSelector(invoker.dataset.focus)) : null;
    const target = invoker.isConnected && invoker.getClientRects().length ? invoker : fallback ?? stepButton(FP.context().step);
    target?.focus({preventScroll: true});
  }

  function switchBrowser(mode, focus = false) {
    browserMode = mode;
    renderBrowser(FP.job(), FP.context());
    if (focus) $(mode === 'resources' ? 'wb-resource-filter' : 'wb-active-job').focus();
  }

  const saveButton = (label, id = '') => `<div class="wb-actions"><button ${id ? `id="${id}" ` : ''}class="wb-button wb-primary" type="submit">${label}</button></div>`;
  const input = (name, label, value, attrs = '') => `<label for="wb-field-${name}">${label}</label><input name="${name}" id="wb-field-${name}" value="${html(value)}" ${attrs}>`;
  const jobFields = ['number', 'name', 'customer', 'quantity', 'dueDate', 'notes'];

  function renderJobInspector(job, reset) {
    const key = JSON.stringify(jobFields.map(field => job[field]));
    if (!reset && jobInspector.dataset.key === key) return;
    jobInspector.dataset.key = key;
    jobInspector.innerHTML = `<form id="wb-job-form"><fieldset class="wb-fieldset"><legend>Job Data</legend><div class="wb-fields">
      ${input('number', 'Job Number', job.number)}${input('name', 'Job Name', job.name, 'required')}
      <label for="wb-field-customer">Customer</label><div class="wb-field-pair"><input name="customer" id="wb-field-customer" value="${html(job.customer)}"><button type="button" class="wb-button" data-customer-picker aria-label="Choose customer from resources">…</button></div>
      </div></fieldset><fieldset class="wb-fieldset"><legend>Administration</legend><div class="wb-fields">
      ${input('quantity', 'Quantity', job.quantity, 'type="number" min="1" step="1" required')}${input('dueDate', 'Due Date', job.dueDate, 'type="date"')}
      <label for="wb-field-notes">Notes</label><textarea id="wb-field-notes" name="notes" rows="3">${html(job.notes)}</textarea>
      </div></fieldset>${saveButton('Apply Job Data', 'wb-job-apply')}</form>`;
  }

  function renderProductInspector(part, reset) {
    const original = part.kind === 'readersspread' ? FP.part(part.derivedFrom) : null;
    const key = JSON.stringify([part.id, part.name, part.kind, original?.name, part.trim, part.bleed, part.stockId, part.schemeId]);
    if (!reset && productInspector.dataset.key === key) return;
    productInspector.dataset.key = key;
    productInspector.innerHTML = `<form id="wb-part-form" data-part-form="${html(part.id)}"><fieldset class="wb-fieldset"><legend>Product Part Data</legend>
      <div class="wb-fields">${input('part-name', 'Part Name', part.name, 'required')}</div>
      <dl class="wb-fields wb-work-mode"><dt>Work Mode</dt><dd>${original ? 'Reader’s Spread' : 'Imposition'}</dd></dl></fieldset>
      <fieldset class="wb-fieldset"><legend>${original ? 'Source' : 'Production'}</legend><dl class="wb-fields">${original ? `<dt>Product Part</dt><dd>${html(original.name)}</dd>`
        : `<dt>Pages</dt><dd>4</dd><dt>Trim</dt><dd>${part.trim.width} × ${part.trim.height} mm</dd><dt>Bleed</dt><dd>${part.bleed} mm</dd>
        <dt>Stock</dt><dd>${html(resourceSummary('stocks', part.stockId))}</dd><dt>Scheme</dt><dd>${html(resourceSummary('schemes', part.schemeId))}</dd>`}</dl>
      </fieldset>${saveButton('Apply Product Part Data', 'wb-part-apply')}</form>`;
  }

  function stepButton(id) { return steps.querySelector(`[data-step="${CSS.escape(id)}"]`); }
  let activeStep;
  function updateWorkflow(job, context) {
    const step = FP.steps.find(item => item.id === context.step);
    const part = FP.part();
    const imposition = part.kind === 'imposition';
    const counts = {plates: imposition ? 1 : 0, schemes: imposition ? 1 : 0, contents: job.documents.length,
      output: job.parts.filter(item => item.kind === 'imposition').length};
    visited.add(step.id);
    for (const button of steps.querySelectorAll('button')) {
      const id = button.dataset.step;
      button.toggleAttribute('data-visited', visited.has(id));
      if (id === step.id) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      const count = button.querySelector('small');
      count.hidden = !counts[id];
      count.textContent = counts[id] || '';
      count.setAttribute('aria-hidden', 'true');
    }
    if (activeStep !== step.id) {
      activeStep = step.id;
      const active = stepButton(step.id).getBoundingClientRect();
      const strip = steps.getBoundingClientRect();
      if (active.right > strip.right) steps.scrollLeft += Math.ceil(active.right - strip.right);
      else if (active.left < strip.left) steps.scrollLeft += Math.floor(active.left - strip.left);
    }
    $('wb-inspector-scope').textContent = step.scope === 'part' ? part.name : jobName(job);
    $('wb-inspector-step').textContent = step.label;
    $('wb-graphic-scope').textContent = `${job.number ? `${job.number} / ` : ''}${part.name}`;
    jobInspector.hidden = step.id !== 'job';
    productInspector.hidden = step.id !== 'product';
    $('output-inspector').hidden = step.id !== 'output';
    $('production-inspector').hidden = ['job', 'product', 'output'].includes(step.id);
  }

  function render(event) {
    const {job, context, kind, label} = event;
    const reset = kind === 'new' || kind === 'open';
    const priorFocus = document.activeElement;
    const oldInspector = priorFocus?.closest('.wb-inspector-body');
    if (reset) {
      status = kind === 'new' ? 'New job created' : 'Job opened';
      browserMode = 'active-job';
      visited.clear();
      expandedPages.clear();
    } else if (kind === 'save') status = `Snapshot export · ${label}`;
    else if (kind === 'undo') status = `Undid ${label}`;
    else if (kind === 'redo') status = `Redid ${label}`;
    else if (kind === 'commit') status = label;
    const name = jobName(job);
    const dirty = FP.isDirty();
    const title = $('wb-title-job');
    title.textContent = `${name}${dirty ? ' *' : ''}`;
    title.title = title.textContent;
    $('wb-status-job').textContent = dirty ? 'Unsaved job changes' : 'Job snapshot';
    if ($('wb-status-message').textContent !== status) $('wb-status-message').textContent = status;
    document.title = `${name} — Fold Proof`;
    updateWorkflow(job, context);
    renderBrowser(job, context);
    renderJobInspector(job, reset);
    renderProductInspector(FP.part(), reset);
    if (oldInspector?.hidden) stepButton(context.step).focus({preventScroll: true});
    else if (oldInspector && !priorFocus.isConnected && priorFocus.id) $(priorFocus.id)?.focus({preventScroll: true});
  }

  const navMenus = {
    file: () => [['new', 'New Job…', 'Ctrl+N'], ['open', 'Open Job…', 'Ctrl+O'], ['save', 'Save Job Snapshot…', 'Ctrl+S']],
    edit: () => [['undo', FP.undoLabel() ? `Undo ${FP.undoLabel()}` : 'Undo', 'Ctrl+Z', !FP.undoLabel()],
      ['redo', FP.redoLabel() ? `Redo ${FP.redoLabel()}` : 'Redo', 'Ctrl+Y', !FP.redoLabel()]],
    navigation: () => [['resources', 'Resources', 'Alt+0'], ['active-job', 'Active Job', 'Alt+1'], null,
      ['previous-step', 'Previous Workflow Step', 'Ctrl+Shift+Space'], ['next-step', 'Next Workflow Step', 'Ctrl+Space']],
    inspectors: () => FP.steps.map(step => [`step:${step.id}`, step.label]),
    tools: () => [['assignment', 'Page Assignment Assistant…', 'F7', FP.part().kind !== 'imposition'], ['report', 'Job Report…'], null,
      ['source-files', 'Supplied Source Documents…']],
  };

  function openMenu(anchor, entries, position) {
    closeMenu(false);
    menuAnchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    menu.innerHTML = entries.map(entry => entry ? `<button type="button" role="menuitem" tabindex="-1" data-command="${html(entry[0])}"${entry[3] ? ' disabled' : ''}><span>${html(entry[1])}</span>${entry[2] ? `<kbd>${entry[2]}</kbd>` : ''}</button>` : '<hr role="separator">').join('');
    menu.hidden = false;
    const bounds = anchor.getBoundingClientRect();
    const left = position?.clientX ?? bounds.left;
    const top = position?.clientY ?? bounds.bottom;
    menu.style.left = `${Math.max(4, Math.min(left, innerWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(top, innerHeight - menu.offsetHeight - 4))}px`;
    (menu.querySelector('button:not(:disabled)') ?? menu).focus();
  }

  function closeMenu(focus = true) {
    if (!menuAnchor) return;
    const anchor = menuAnchor;
    menuAnchor = null;
    anchor.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
    if (focus) recoverFocus(anchor);
  }

  function productMenu(anchor, partId, event) {
    const part = FP.part(partId);
    const entries = [[`part:${partId}`, `Select ${part.name}`], [`product:${partId}`, 'Product Part Data']];
    if (part.kind === 'imposition') entries.push(null, [`reader:${partId}`, '3D Reader’s Spread Visualization…'], [`derive:${partId}`, 'Product Part in Reader’s Spread…']);
    else entries.push([`original:${part.derivedFrom}`, 'Go to Source Product Part'], [`output:${partId}`, 'Output']);
    openMenu(anchor, entries, event);
  }

  function showDialog(title, content, invoker) {
    dialogInvoker = invoker;
    $('wb-dialog-title').textContent = title;
    dialogBody.innerHTML = content;
    if (!dialog.open) dialog.showModal();
    (dialog.querySelector('[autofocus]') ?? dialog.querySelector('form input, form select, .wb-dialog-body button')).focus();
  }

  function closeDialog() { dialog.close(); }
  dialog.addEventListener('close', () => {
    recoverFocus(dialogInvoker);
    dialogInvoker = null;
  });

  function replaceNote() {
    return FP.isDirty() ? '<p>Opening or creating another job replaces unsaved changes in the active job. Cancel to keep working or save a job snapshot first.</p>' : '';
  }

  function showNew(invoker, template = 'a5-booklet') {
    showDialog('New Job', `${replaceNote()}<form id="wb-new-form"><fieldset class="wb-fieldset"><legend>Job Template</legend><div class="wb-fields">
      <label for="wb-template">Template</label><select id="wb-template" name="template" autofocus>${FP.resources.templates.map(item => `<option value="${item.id}"${item.id === template ? ' selected' : ''}>${item.label}</option>`).join('')}</select>
      </div><p class="wb-form-help" id="wb-template-detail">${html(findResource('templates', template).detail)}</p></fieldset>
      <fieldset class="wb-fieldset"><legend>Job Data</legend><div class="wb-fields">
      <label for="wb-new-no">Job Number</label><input id="wb-new-no" name="number">
      <label for="wb-new-name">Job Name</label><input id="wb-new-name" name="name" value="Untitled" required>
      </div></fieldset><div class="wb-actions"><button class="wb-button" type="button" data-command="dismiss">Cancel</button><button class="wb-button wb-primary" type="submit">Create Job</button></div></form>`, invoker);
  }

  function showOpen(invoker) {
    showDialog('Open Job', `${replaceNote()}<fieldset class="wb-fieldset"><legend>Local Job Snapshot</legend>
      <p class="wb-form-help">Open a <code>.foldproof.json</code> file saved from this workbench.</p>
      <button type="button" class="wb-button wb-primary" data-command="open-file" autofocus>Open File…</button>
      <p class="wb-error" id="wb-open-error" role="alert" hidden></p></fieldset>
      <fieldset class="wb-fieldset"><legend>Supplied Job</legend><button type="button" class="wb-button" data-command="open-supplied">Open HS-104 · Harbour Soundings</button></fieldset>`, invoker);
  }

  function showSourceFiles(invoker) {
    showDialog('Supplied Source Documents', `<p>Download an original source or the page 2 correction. In Contents, choose Import from file to add it to the job.</p>
      <ul class="wb-source-files">${FP.fixtures.documents.map(doc => `<li><span>${html(doc.label)} · ${doc.pages.length} ${doc.pages.length === 1 ? 'page' : 'pages'}</span>
      <button type="button" class="wb-button" data-command="source-file:${doc.id}" aria-label="Download ${html(doc.label)}">Download</button></li>`).join('')}</ul>`, invoker);
  }

  function showResource(group, id, invoker, internal = false) {
    const resource = findResource(group, id);
    if (!resource) return;
    const data = captions[group];
    const part = FP.part();
    const currentPart = Boolean(pressResourceFields[group]);
    const target = currentPart ? part.name : jobName(FP.job());
    const selectLabel = currentPart ? `Apply to ${target}` : group === 'templates' ? 'New Job from Template…' : 'Apply to Job';
    const details = resource.width ? `${resource.width} × ${resource.height} mm${resource.gripper ? ` · ${resource.gripper} mm gripper` : ''}` : resource.detail ?? `${resource.pages} pages · ${resource.folds} fold`;
    showDialog(`${internal ? 'Internal Resource' : 'Resource Library'} · ${data.field}`, `<dl class="wb-fields">
      <dt>Name</dt><dd>${html(resource.label)}</dd><dt>Definition</dt><dd>${html(details)}</dd>
      ${group === 'templates' ? '' : `<dt>${internal ? 'Assigned to' : 'Target'}</dt><dd>${html(target)}</dd>`}</dl>
      <p class="wb-error" id="wb-resource-error" role="alert" hidden></p>
      <div class="wb-actions"><button class="wb-button" type="button" data-command="dismiss" autofocus>${internal ? 'Close' : 'Cancel'}</button>
      ${internal || (currentPart && part.kind !== 'imposition') ? '' : `<button type="button" class="wb-button wb-primary" data-apply-resource="${group}" data-resource-id="${id}" data-target="${html(part.id)}">${html(selectLabel)}</button>`}</div>`, invoker);
  }

  function showCustomerPicker(invoker) {
    showDialog('Select Customer', `<form id="wb-customer-picker"><div class="wb-fields"><label for="wb-picker-value">Customer</label>
      <select name="customer" id="wb-picker-value" autofocus>${FP.resources.customers.map(item => `<option${item.label === $('wb-field-customer').value ? ' selected' : ''}>${html(item.label)}</option>`).join('')}</select></div>
      ${saveButton('Use Customer')}</form>`, invoker);
  }

  function applyResource(button) {
    const group = button.dataset.applyResource;
    const resource = findResource(group, button.dataset.resourceId);
    const target = button.dataset.target;
    if (group === 'templates') {
      showNew(dialogInvoker, resource.id);
      return;
    }
    const setting = pressResourceFields[group];
    if (setting) {
      const issue = FP.production.pressGeometry({...FP.part(target), [setting]: resource.id}).issue;
      if (issue) {
        const error = $('wb-resource-error');
        error.textContent = issue;
        error.hidden = false;
        return;
      }
    }
    FP.commit(`Select ${captions[group].field.toLowerCase()} · ${resource.label}`, draft => {
      if (group === 'customers') draft.customer = resource.label;
      else if (group === 'output') draft.output = {...draft.output, parameterSetId: resource.id, overrides: {}};
      else draft.parts.find(item => item.id === target)[setting] = resource.id;
    });
    closeDialog();
  }

  function stepBy(direction) {
    const context = FP.context();
    const index = FP.steps.findIndex(step => step.id === context.step);
    const next = FP.steps[index + direction];
    if (next) goStep(next.id, true);
  }

  function goStep(step, focus = false) {
    FP.select({step});
    if (focus) stepButton(step).focus();
  }

  function command(action, invoker) {
    const colon = action.indexOf(':');
    if (colon >= 0) {
      const type = action.slice(0, colon);
      const id = action.slice(colon + 1);
      if (type === 'step') goStep(id, true);
      else if (type === 'part' || type === 'original') FP.select({partId: id});
      else if (type === 'source-file') {
        const doc = FP.fixtures.documents.find(item => item.id === id);
        FP.download(`${doc.id}.foldproof-document.json`, JSON.stringify(doc), 'application/json');
      }
      else if (type === 'product') { FP.select({partId: id}); goStep('product', true); }
      else if (type === 'output') { FP.select({partId: id}); goStep('output', true); }
      else if (type === 'fold') {
        FP.select({partId: id, view: 'folding'});
        const anchor = invoker?.isConnected ? invoker : browser.querySelector(focusSelector(`more-folding-${id}`));
        FP.actions.openFold({partId: id, invoker: anchor});
      }
      else if (type === 'reader' || type === 'derive') {
        FP.select({partId: id});
        const anchor = invoker?.isConnected ? invoker : browser.querySelector(focusSelector(`more-part-${id}`));
        if (type === 'reader') FP.actions.openReader({partId: id, invoker: anchor});
        else FP.actions.deriveReader({partId: id, invoker: anchor});
      }
      return;
    }
    switch (action) {
      case 'new': showNew(invoker); break;
      case 'open': showOpen(invoker); break;
      case 'open-file': jobFile.click(); break;
      case 'open-supplied': FP.reopenSupplied(); closeDialog(); break;
      case 'save': FP.saveSnapshot(); break;
      case 'undo': FP.undo(); break;
      case 'redo': FP.redo(); break;
      case 'dismiss': closeDialog(); break;
      case 'active-job': case 'resources': switchBrowser(action, true); break;
      case 'previous-step': stepBy(-1); break;
      case 'next-step': stepBy(1); break;
      case 'assignment':
        if (FP.part().kind === 'imposition') {
          goStep('contents');
          FP.actions.openAssignment(invoker?.isConnected && invoker.getClientRects().length ? invoker : stepButton('contents'));
        }
        break;
      case 'report': FP.actions.openReport({invoker}); break;
      case 'source-files': showSourceFiles(invoker); break;
    }
  }

  document.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) { if (menuAnchor && !menu.contains(event.target)) closeMenu(false); return; }
    if (target.dataset.menu) {
      if (menuAnchor === target) closeMenu(); else openMenu(target, navMenus[target.dataset.menu]());
      return;
    }
    if (browser.contains(target)) {
      if (target.dataset.partMenu) { productMenu(target, target.dataset.partMenu); return; }
      if (target.dataset.foldMenu) { openMenu(target, [[`fold:${target.dataset.foldMenu}`, 'Folding Sheet Animation…']]); return; }
      if ('jobMenu' in target.dataset) { openMenu(target, [['step:job', 'Job Data'], ['report', 'Job Report…'], ['save', 'Save Job Snapshot…']]); return; }
    }
    const fromMenu = menu.contains(target);
    const invoker = fromMenu ? menuAnchor : target;
    if (menuAnchor) closeMenu(fromMenu);
    if (!(fromMenu || target.closest('.wb-top, .wb-browser, #job-inspector, #product-inspector') || dialog.contains(target))) return;
    if (target.dataset.command) command(target.dataset.command, invoker);
    else if (target.dataset.step) goStep(target.dataset.step);
    else if (target.dataset.part) FP.select({partId: target.dataset.part});
    else if (target.dataset.treeView) FP.select({partId: target.dataset.treePart, view: target.dataset.treeView,
      slot: target.dataset.treeSlot ? Number(target.dataset.treeSlot) : null});
    else if (target.dataset.document) FP.select({view: 'document', documentId: target.dataset.document, sourceId: null});
    else if (target.dataset.applyResource) applyResource(target);
    else if (target.dataset.resource) showResource(target.dataset.resource, target.dataset.resourceId, target, 'internal' in target.dataset);
    else if ('customerPicker' in target.dataset) showCustomerPicker(target);
  });

  browser.addEventListener('contextmenu', event => {
    const node = event.target.closest('[data-part], [data-part-menu], [data-focus="job"], [data-job-menu], [data-tree-view="folding"], [data-fold-menu]');
    if (!node) return;
    event.preventDefault();
    const partId = node.dataset.part ?? node.dataset.partMenu;
    if (partId) productMenu(node, partId, event);
    else if (node.dataset.foldMenu || node.dataset.treePart) openMenu(node, [[`fold:${node.dataset.foldMenu ?? node.dataset.treePart}`, 'Folding Sheet Animation…']], event);
    else openMenu(node, [['step:job', 'Job Data'], ['report', 'Job Report…'], ['save', 'Save Job Snapshot…']], event);
  });

  browser.addEventListener('keydown', event => {
    const node = event.target.closest('.wb-tree-item');
    if (!node) return;
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      const more = node.nextElementSibling;
      if (more) { event.preventDefault(); more.click(); }
    } else if (['ArrowUp', 'ArrowDown'].includes(event.key)) {
      const nodes = [...browser.querySelectorAll('.wb-tree-item')].filter(item => item.getClientRects().length);
      const next = nodes[nodes.indexOf(node) + (event.key === 'ArrowDown' ? 1 : -1)];
      if (next) { event.preventDefault(); next.focus(); }
    }
  });

  browser.addEventListener('input', event => {
    if (event.target.id !== 'wb-resource-filter') return;
    resourceQuery = event.target.value;
    $('wb-resource-groups').innerHTML = resourceGroups();
  });
  browser.addEventListener('click', event => {
    const branch = event.target.closest('details[data-branch] > summary')?.parentElement;
    if (branch && !resourceQuery.trim()) {
      if (branch.open) closedBranches.add(branch.dataset.branch);
      else closedBranches.delete(branch.dataset.branch);
    }
    const pages = event.target.closest('details[data-pages-for] > summary')?.parentElement;
    if (pages?.open) expandedPages.delete(pages.dataset.pagesFor);
    else if (pages) expandedPages.add(pages.dataset.pagesFor);
  });

  $('wb-menus').addEventListener('keydown', event => {
    const button = event.target.closest('[data-menu]');
    if (!button) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); openMenu(button, navMenus[button.dataset.menu]()); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const buttons = [...$('wb-menus').querySelectorAll('button')];
      buttons[(buttons.indexOf(button) + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length].focus();
      event.preventDefault();
    }
  });

  menu.tabIndex = -1;
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      closeMenu();
      if (event.key === 'Escape') event.preventDefault();
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const items = [...menu.querySelectorAll('button:not(:disabled)')];
      const index = items.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
    const writing = event.target.matches('input, textarea, select, [contenteditable="true"]');
    const invoker = document.activeElement;
    const ctrl = (event.ctrlKey || event.metaKey) && !event.altKey;
    const key = event.code;
    let action;
    if (event.altKey && !event.ctrlKey && !event.metaKey && ['Digit0', 'Digit1'].includes(key)) action = key === 'Digit0' ? 'resources' : 'active-job';
    else if (ctrl && key === 'Space') action = event.shiftKey ? 'previous-step' : 'next-step';
    else if (event.key === 'F7' && !event.altKey && !ctrl && FP.part().kind === 'imposition') action = 'assignment';
    else if (ctrl && key === 'KeyN') action = 'new';
    else if (ctrl && key === 'KeyO') action = 'open';
    else if (ctrl && key === 'KeyS') action = 'save';
    else if (ctrl && !writing && key === 'KeyZ') action = event.shiftKey ? 'redo' : 'undo';
    else if (ctrl && !writing && key === 'KeyY') action = 'redo';
    if (!action) return;
    event.preventDefault();
    closeMenu(false);
    command(action, invoker);
  });

  dialog.addEventListener('change', event => {
    if (event.target.id === 'wb-template') $('wb-template-detail').textContent = findResource('templates', event.target.value).detail;
  });

  jobFile.addEventListener('change', async () => {
    const [file] = jobFile.files;
    jobFile.value = '';
    if (!file || !dialog.open) return;
    const previous = FP.job();
    const error = $('wb-open-error');
    try {
      const text = await file.text();
      if (!error.isConnected || !dialog.open || FP.job() !== previous) return;
      FP.openSnapshot(text);
      closeDialog();
    } catch (exception) {
      if (!error.isConnected) return;
      error.textContent = exception instanceof SyntaxError ? 'This file is not a readable Fold Proof job snapshot.' : exception.message;
      error.hidden = false;
    }
  });

  document.addEventListener('submit', event => {
    const form = event.target;
    if (!['wb-new-form', 'wb-job-form', 'wb-part-form', 'wb-customer-picker'].includes(form.id)) return;
    event.preventDefault();
    const data = new FormData(form);
    if (form.id === 'wb-new-form') {
      FP.newJob(data.get('template'), {number: data.get('number').trim(), name: data.get('name').trim() || 'Untitled'});
      closeDialog();
    } else if (form.id === 'wb-job-form') {
      FP.commit('Edit Job Data', draft => {
        for (const field of jobFields) draft[field] = field === 'quantity' ? Number(data.get(field)) : data.get(field).trim();
        if (!draft.name) draft.name = 'Untitled';
      });
    } else if (form.id === 'wb-customer-picker') {
      $('wb-field-customer').value = data.get('customer');
      closeDialog();
    } else {
      const part = FP.part(form.dataset.partForm);
      const name = data.get('part-name').trim() || part.name;
      FP.commit('Rename Product Part', draft => { draft.parts.find(item => item.id === part.id).name = name; });
    }
  });

  FP.subscribe(render);
  render({job: FP.job(), context: FP.context()});
  Object.assign(FP.actions, FP.production.mount({inspector: $('production-inspector'), graphic: $('graphic'), list: $('list-view')}));
  Object.assign(FP.actions, FP.simulation.mount({overlay: $('simulation-overlay')}));
  Object.assign(FP.actions, FP.output.mount({inspector: $('output-inspector'), overlay: $('output-overlay')}));

  if (hosted) {
    const bridge = document.createElement('script');
    bridge.src = '../../studio/app-bridge.js';
    bridge.addEventListener('load', () => {
      window.StudioApp.connect({
        id: 'fold-proof',
        onState() {},
      });
    }, {once: true});
    document.head.append(bridge);
  }
})();
