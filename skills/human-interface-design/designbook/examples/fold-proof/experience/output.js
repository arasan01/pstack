(() => {
  'use strict';

  const FP = window.FoldProof;
  const pages = [1, 2, 3, 4];
  const spreads = [[1], [2, 3], [4]];
  const surfaces = [['front', 'Front'], ['back', 'Back']];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
  const byId = id => document.getElementById(id);
  const checked = value => value ? ' checked' : '';
  const disabled = value => value ? ' disabled' : '';
  const selected = value => value ? ' selected' : '';
  const resource = (group, id) => FP.resources[group].find(item => item.id === id);
  const jobLabel = job => [job.number, job.name].filter(Boolean).join(' · ');
  const jobFile = job => [job.number, job.name].filter(Boolean).join('-');
  const outputSet = job => resource('output', job.output.parameterSetId) ?? FP.resources.output[0];
  const effectiveMarks = job => job.output.overrides?.marks ?? outputSet(job).marks;
  const marksLabel = value => value ? 'Show production marks' : 'Hide production marks';
  const partMarks = part => [part.marks.cut && 'Cut', part.marks.fold && 'Fold'].filter(Boolean).join(' + ') || 'None';
  const revisionLabel = revision => `Revision ${revision}`;
  const button = (label, command, {primary = false, attributes = ''} = {}) =>
    `<button type="button" class="wb-button${primary ? ' wb-primary' : ''}" data-output-command="${command}" ${attributes}>${label}</button>`;

  function readerIssue(part) {
    const original = FP.part(part.derivedFrom);
    if (part.sourceSignature !== FP.partSignature(original)) return `Source changed. Rebuild from ${original.name} before generating a new proof.`;
    return '';
  }

  function missingPages(part, slots) {
    const absent = slots.filter(slot => !slot?.page).map(slot => slot.number);
    return absent.length ? `${part.name}: assign ${absent.length === 1 ? 'page' : 'pages'} ${absent.join(', ')} in Contents.` : '';
  }

  function rangePages(text) {
    if (!text.trim()) return pages;
    const numbers = new Set();
    for (const token of text.trim().split(',')) {
      const match = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(token.trim());
      if (!match) return null;
      const first = Number(match[1]);
      const last = Number(match[2] ?? match[1]);
      if (first < 1 || last > pages.length || last < first) return null;
      for (let number = first; number <= last; number++) numbers.add(number);
    }
    return pages.filter(number => numbers.has(number));
  }

  function pressItem(part, side, label, sheet, geometry, marks) {
    const slots = sheet[side];
    const svg = FP.production.pressSVG(geometry, slots, {marks, labels: true, title: `${part.name} · Press Sheet 1 · ${label}`});
    const placement = slots.map(slot => `${slot.number} ${slot.page.title}`).join(' / ');
    return `<section class="proof-sheet"><h2>${esc(part.name)} · Press Sheet 1 · ${label}</h2>
      <div class="proof-facts"><span>${esc(geometry.stock.label)} · ${geometry.paper.width} × ${geometry.paper.height} mm</span><span>Left → right: ${slots.map(slot => slot.number).join(' – ')}</span><span>Marks: ${marks ? partMarks(part) : 'Hidden by parameter set'}</span></div>
      <div class="proof-press">${svg}</div><p class="proof-facts">${esc(placement)}</p></section>`;
  }

  function readerItems(part, numbers) {
    return spreads.map(spread => spread.filter(number => numbers.includes(number))).filter(spread => spread.length).map(spread =>
      `<section class="proof-sheet"><h2>${spread.length > 1 ? 'Facing pages' : 'Page'} ${spread.join('–')}</h2><div class="proof-spread">
        ${spread.map(number => {
          const {page} = FP.slot(part.id, number);
          return `<figure><img src="${esc(page.art)}" alt="${esc(page.title)}" width="${part.trim.width}" height="${part.trim.height}"><figcaption>${number} · ${esc(page.title)}</figcaption></figure>`;
        }).join('')}</div></section>`).join('');
  }

  function artifact(type, job, title, scope, detail, content) {
    const revision = revisionLabel(FP.generation());
    const heading = `${jobFile(job)}-${title}-${scope}-${revision}`;
    const filename = `${heading.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}.html`;
    const body = `<header class="proof-header"><p>${esc(jobLabel(job))} · ${revision}</p><h1>${esc(title)}</h1><p>${esc(detail)}</p></header>${content}`;
    return Object.freeze({type, filename, title, revision, detail, body});
  }

  const paperCSS = `
    .proof-paper{font:13px/1.4 'Segoe UI',Arial,sans-serif;color:#23282c;background:#fff;overflow-wrap:anywhere}
    .proof-header p,.proof-facts{margin:0;color:#4b545c}.proof-header h1{margin:3px 0;font-size:23px}.proof-header{border-bottom:1px solid #89949d;padding-bottom:10px;margin-bottom:13px}
    .proof-sheet{margin:0 0 17px;break-inside:avoid}.proof-sheet h2{margin:0 0 3px;font-size:15px}.proof-facts{display:flex;flex-wrap:wrap;gap:4px 16px;margin:4px 0}
    .proof-press{display:flex;justify-content:center;background:#eee}.proof-press svg{display:block;width:100%;height:min(70vw,60vh,560px)}
    .proof-spread{display:flex;justify-content:center;align-items:start;gap:2px}.proof-spread figure{min-width:0;width:min(50%,300px);margin:0}.proof-spread img{display:block;width:100%;height:auto;border:1px solid #aaa;background:#faf8f5}.proof-spread figcaption{text-align:center;padding:4px 1px}
    .proof-paper dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:3px 12px;margin:0 0 12px}.proof-paper dd{margin:0}.proof-paper table{width:100%;border-collapse:collapse;margin:0 0 12px;font-size:12px}.proof-paper caption{text-align:left;font-size:15px;font-weight:600;margin-bottom:4px}.proof-paper th,.proof-paper td{border:1px solid #aeb6bb;padding:5px 6px;text-align:left;vertical-align:top}.proof-paper thead{background:#ebedf0}
    .proof-table{overflow:auto}.proof-table table{min-width:480px}
    @media print{html{print-color-adjust:exact;-webkit-print-color-adjust:exact}.proof-sheet+.proof-sheet{break-before:page}.proof-press svg{height:175mm}.proof-table{overflow:visible}.proof-table table{min-width:0}}
  `;

  function documentHTML(item) {
    return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(item.filename)}</title><style>${paperCSS}
    body{max-width:990px;margin:20px auto;padding:0 16px}.proof-print{margin-bottom:12px}@media print{body{max-width:none;margin:0;padding:0}.proof-print{display:none}}
    </style><body class="proof-paper"><div class="proof-print"><button type="button" onclick="window.print()">Print…</button> · Offline HTML · ${item.type === 'report' ? 'Read-only job report' : 'Review proof, not a press-ready file'}</div>${item.body}</body></html>`;
  }

  function report(job) {
    const labels = new Map();
    for (const doc of job.documents) {
      for (const page of doc.pages) labels.set(page.id, doc.label);
    }
    const rows = job.parts.map(part => {
      const derived = part.kind === 'readersspread';
      const geometry = derived ? null : FP.production.pressGeometry(part);
      const layout = derived ? `Derived from ${FP.part(part.derivedFrom).name} · ${revisionLabel(part.sourceRevision)}` :
        `${geometry.plate.label} / ${geometry.stock.label} / ${geometry.scheme.label} · Marks: ${partMarks(part)}`;
      const slots = pages.map(number => FP.slot(part.id, number));
      const issue = (derived ? readerIssue(part) : geometry.issue) || missingPages(part, slots);
      const assignments = slots.map(slot => `<div>${slot.number} · ${esc(slot.page ? `${slot.page.title} (${labels.get(slot.sourceId)})` : 'Unassigned')}</div>`).join('');
      const sheet = derived ? null : FP.sheet(part.id);
      const order = derived ? 'Reader’s Spread · 1 / 2–3 / 4' : surfaces.map(([side, caption]) =>
        `${caption} ${sheet[side].map(slot => slot.number).join('–')}`).join(' / ');
      return `<tr><th scope="row">${esc(part.name)}</th><td>${order}</td><td>${esc(layout)}<br>${part.trim.width} × ${part.trim.height} mm trim · ${part.bleed} mm bleed</td><td>${assignments}</td><td>${esc(issue || 'Ready')}</td></tr>`;
    }).join('');
    const docs = job.documents.map(doc => `<li>${esc(doc.label)} · ${doc.pages.length} pages</li>`).join('');
    return artifact('report', job, 'Job Report', 'All product parts', 'Whole job · Offline HTML report, not an editable job snapshot', `<dl>
      <dt>Customer</dt><dd>${esc(job.customer || '—')}</dd><dt>Quantity</dt><dd>${job.quantity}</dd><dt>Due date</dt><dd>${esc(job.dueDate || '—')}</dd>
      <dt>Notes</dt><dd>${esc(job.notes || '—')}</dd><dt>Parameter set</dt><dd>${esc(outputSet(job).label)} · ${marksLabel(effectiveMarks(job))}${job.output.overrides?.marks !== undefined ? ' (job override)' : ''}</dd>
      </dl><div class="proof-table"><table><caption>Product parts</caption><thead><tr><th>Part</th><th>Layout</th><th>Definition</th><th>Placed pages and source</th><th>Proof status</th></tr></thead><tbody>${rows}</tbody></table></div>
      <h2>Source documents</h2>${docs ? `<ul>${docs}</ul>` : '<p>No source documents imported.</p>'}`);
  }

  function mount({inspector, overlay}) {
    const selection = new Map();
    const ranges = new Map();
    const saved = [];
    let mode = 'press';
    let readerId = '';
    let issue;
    let notice = '';
    let invoker = null;
    let dialog;

    function showDialog(title, body, origin, wide = false, beforeRestore) {
      invoker = origin;
      overlay.innerHTML = `<dialog class="wb-dialog fp-output-dialog${wide ? ' fp-output-wide' : ''}" aria-labelledby="fp-output-title"><header class="wb-dialog-caption">
        <h2 id="fp-output-title">${esc(title)}</h2>${button('×', 'close', {attributes: 'aria-label="Close"'})}</header>${body}</dialog>`;
      const opened = overlay.firstElementChild;
      dialog = opened;
      opened.addEventListener('close', () => {
        opened.remove();
        if (dialog !== opened) return;
        dialog = null;
        const fallback = beforeRestore?.();
        const target = origin?.isConnected ? origin : origin?.id ? byId(origin.id)
          : origin?.dataset.focus ? document.querySelector(`[data-focus="${CSS.escape(origin.dataset.focus)}"]`) : null;
        if (target?.getClientRects().length) target.focus({preventScroll: true});
        else if (fallback) fallback.focus();
        else document.querySelector(`[data-step="${FP.context().step}"]`)?.focus({preventScroll: true});
      });
      opened.showModal();
      return opened;
    }

    function renderer() {
      const job = FP.job();
      const press = job.parts.filter(part => part.kind === 'imposition');
      const readers = job.parts.filter(part => part.kind === 'readersspread');
      const parameterSet = outputSet(job);
      if (!readers.some(part => part.id === readerId)) readerId = readers[0]?.id ?? '';
      const activeReader = FP.part(readerId);
      const activeFocus = inspector.contains(document.activeElement) ? document.activeElement.id : '';
      const stale = activeReader && readerIssue(activeReader);
      inspector.innerHTML = `<div class="fp-output-controls">
        <fieldset class="wb-fieldset"><legend>Output Parameter Set</legend><div class="fp-output-row">
          <label class="fp-output-grow"><span class="fp-output-visually-hidden">Output Parameter Set</span><select id="fp-output-set">${FP.resources.output.map(set => `<option value="${esc(set.id)}"${selected(set === parameterSet)}>${esc(set.label)}</option>`).join('')}</select></label>
          ${button('Edit…', 'edit', {attributes: 'id="fp-output-edit" aria-label="Edit job output parameter set"'})}</div>
          <p class="fp-output-note">${marksLabel(effectiveMarks(job))} · ${job.output.overrides?.marks !== undefined ? 'Job override' : 'Resource default'}</p></fieldset>
        <div class="fp-output-modes" aria-label="Proof layout" role="group">
          ${button('Press Sheets', 'mode-press', {attributes: `id="fp-output-mode-press" aria-pressed="${mode === 'press'}"`})}
          ${button('Reader’s Spread', 'mode-reader', {attributes: `id="fp-output-mode-reader" aria-pressed="${mode === 'reader'}"`})}</div>
        <fieldset class="wb-fieldset" ${mode !== 'press' ? 'hidden' : ''}><legend>Press Sheet List</legend><div class="fp-output-tree">${press.map((part, index) => {
          const sheet = FP.sheet(part.id);
          if (!selection.has(sheet.id)) selection.set(sheet.id, new Set(surfaces.map(([side]) => side)));
          const sides = selection.get(sheet.id);
          return `<div class="fp-output-branch" role="group" aria-labelledby="fp-output-part-${index}"><label class="fp-output-sheet" id="fp-output-part-${index}"><input type="checkbox" id="fp-output-sheet-${index}" data-sheet="${esc(sheet.id)}"${checked(sides.size === surfaces.length)}> <span>${esc(part.name)} <small>· Press Sheet 1</small></span></label>
            <div class="fp-output-sides">${surfaces.map(([side, caption]) => `<label><input id="fp-output-${side}-${index}" type="checkbox" data-sheet="${esc(sheet.id)}" data-side="${side}"${checked(sides.has(side))}> ${caption}</label>`).join('')}</div></div>`;
        }).join('')}</div></fieldset>
        <fieldset class="wb-fieldset" ${mode !== 'reader' ? 'hidden' : ''}><legend>Reader’s Spread Proof</legend>
          ${activeReader ? `<div class="wb-fields"><label for="fp-output-reader">Product Part</label><select id="fp-output-reader">${readers.map(part => `<option value="${esc(part.id)}"${selected(part.id === readerId)}>${esc(part.name)}</option>`).join('')}</select>
            <label for="fp-output-range">Page Range</label><input id="fp-output-range" aria-describedby="fp-output-range-help" value="${esc(ranges.get(readerId) ?? '')}" placeholder="All pages"></div>
            <p class="fp-output-note" id="fp-output-range-help">1–4 · for example, 2–3 or 1, 4.</p>
            ${stale ? `<p class="wb-error fp-output-note">${esc(stale)}</p>${button('Rebuild Reader’s Spread…', 'rebuild', {attributes: 'id="fp-output-rebuild"'})}` : `<p class="fp-output-note">Source: ${esc(FP.part(activeReader.derivedFrom).name)} · ${revisionLabel(activeReader.sourceRevision)}</p>`}` : '<p class="fp-output-note">In Browser, choose Product Part in Reader’s Spread on an imposition part.</p>'}</fieldset>
        <p id="fp-output-issue" class="wb-error fp-output-note" role="alert" ${issue ? '' : 'hidden'}>${esc(issue?.message)}</p>
        <div id="fp-output-recovery" class="fp-output-recovery" ${issue?.recovery ? '' : 'hidden'}>${button('Go to Contents', 'fix-placement', {attributes: 'id="fp-output-fix"'})}</div>
        <div class="fp-output-row fp-output-actions">${button('View', 'view', {attributes: 'id="fp-output-view"'})}
          ${button('Save HTML…', 'save', {primary: true, attributes: 'id="fp-output-save"'})}</div>
        <p class="fp-output-note">Offline HTML proof. Print from the saved file.</p>
        <div class="fp-output-row fp-output-secondary">${button('Job Report…', 'report', {attributes: 'id="fp-output-report"'})}
          ${button('Saved Artifacts…', 'history', {attributes: `id="fp-output-history"${disabled(!saved.length)}`})}</div>
        <p class="fp-output-note" id="fp-output-notice" role="status" ${notice ? '' : 'hidden'}>${esc(notice)}</p>
      </div>`;
      for (const input of inspector.querySelectorAll('[data-sheet]:not([data-side])')) input.indeterminate = selection.get(input.dataset.sheet).size === 1;
      if (activeFocus) byId(activeFocus)?.focus({preventScroll: true});
    }

    function snapshot() {
      const job = FP.job();
      if (mode === 'reader') {
        const part = FP.part(readerId);
        if (!part) return {issue: {message: 'Create a Reader’s Spread product part from the Browser first.'}};
        const range = rangePages(ranges.get(readerId) ?? '');
        if (!range) return {issue: {message: 'Enter pages 1–4 in ascending ranges, for example 2–3 or 1, 4.', field: 'fp-output-range'}};
        const problem = readerIssue(part);
        if (problem) return {issue: {message: problem}};
        const missing = missingPages(part, range.map(number => FP.slot(part.id, number)));
        if (missing) return {issue: {message: missing}};
        const scope = range.length === pages.length ? 'All pages' : `Pages ${range.join(', ')}`;
        return {item: artifact('reader', job, `${part.name} · Reader’s Spread Proof`, scope,
          `${scope} · Reader order · Source: ${FP.part(part.derivedFrom).name} (${revisionLabel(part.sourceRevision)})`, readerItems(part, range))};
      }
      const tasks = [];
      const marks = effectiveMarks(job);
      for (const part of job.parts) {
        if (part.kind !== 'imposition') continue;
        const sheet = FP.sheet(part.id);
        const picked = surfaces.filter(([side]) => selection.get(sheet.id).has(side));
        if (!picked.length) continue;
        const geometry = FP.production.pressGeometry(part);
        if (geometry.issue) return {issue: {message: `${part.name}: ${geometry.issue}`}};
        const slots = picked.flatMap(([side]) => sheet[side]).sort((a, b) => a.number - b.number);
        const missing = slots.find(slot => !slot.page);
        if (missing) return {issue: {message: missingPages(part, slots), recovery: {partId: part.id, slot: missing.number}}};
        for (const [side, label] of picked) tasks.push({part, side, label, sheet, geometry});
      }
      if (!tasks.length) return {issue: {message: 'Select at least one press sheet surface.'}};
      const scope = tasks.map(({part, label}) => `${part.name} ${label}`).join(' · ');
      return {item: artifact('press', job, 'Press Proof', scope,
        `${scope} · ${outputSet(job).label} · ${marksLabel(marks)}`,
        tasks.map(({part, side, label, sheet, geometry}) => pressItem(part, side, label, sheet, geometry, marks)).join(''))};
    }

    function saveArtifact(item) {
      FP.download(item.filename, documentHTML(item), 'text/html;charset=utf-8');
      if (!saved.some(existing => existing.filename === item.filename && existing.body === item.body)) saved.unshift(item);
      notice = `Download requested: ${item.filename}`;
      renderer();
    }

    function showArtifact(item, target) {
      const opened = showDialog(item.title, `<style>${paperCSS}</style><div class="fp-output-preview proof-paper">${item.body}</div>
        <footer class="fp-output-footer"><span>${esc(item.filename)}</span><div class="fp-output-row">
        ${button('Save HTML…', 'save-preview', {primary: true})}${button('Close', 'close')}</div></footer>`, target, true);
      opened.querySelector('[data-output-command="save-preview"]').addEventListener('click', () => {
        opened.addEventListener('close', () => confirmSave(item, target, () => showArtifact(item, target)), {once: true});
        opened.close();
      });
    }

    function confirmSave(item, target, onCancel) {
      let downloaded = false;
      const opened = showDialog(item.type === 'report' ? 'Save Job as HTML Report' : 'Save Proof as HTML', `<form class="wb-dialog-body"><div class="wb-fields">
        <label for="fp-output-filename">File name</label><input id="fp-output-filename" name="filename" value="${esc(item.filename)}" required autofocus>
        <span>Format</span><span>Offline HTML</span></div><div class="wb-actions">
        ${button('Cancel', 'close')}<button type="submit" class="wb-button wb-primary">Download HTML</button></div></form>`, target);
      if (onCancel) opened.addEventListener('close', () => { if (!downloaded) onCancel(); });
      opened.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const input = event.currentTarget.elements.filename;
        const base = input.value.trim().replace(/\.html$/i, '').trim();
        if (!base || /[\\/:*?"<>|\x00-\x1f]/.test(base)) {
          input.setCustomValidity('Enter a file name without path separators or reserved characters.');
          input.reportValidity();
          return;
        }
        saveArtifact(Object.freeze({...item, filename: `${base}.html`}));
        downloaded = true;
        opened.close();
      });
      byId('fp-output-filename').addEventListener('input', event => event.target.setCustomValidity(''));
    }

    function openReport({invoker: target}) {
      showArtifact(report(FP.job()), target);
    }

    function deriveReader({partId, invoker: target}) {
      const source = FP.part(partId);
      const old = FP.job().parts.find(part => part.kind === 'readersspread' && part.derivedFrom === partId);
      const previous = old ? readerIssue(old) : '';
      const gap = missingPages(source, pages.map(number => FP.slot(source.id, number)));
      const message = gap ? `<p class="wb-error">${esc(gap)}</p>` : previous ? '<p>Replace the derived layout with the committed source pages. Saved HTML proofs stay unchanged.</p>' :
        old ? '<p>This Reader’s Spread is up to date. Open its proof settings.</p>' : '<p>Create a separate proof layout in reader order. The source product part stays unchanged.</p>';
      let completedId;
      const confirmation = showDialog('Product Part in Reader’s Spread', `<div class="wb-dialog-body"><dl class="wb-fields"><dt>Source</dt><dd>${esc(source.name)}</dd>
        <dt>Proof part</dt><dd>${esc(old?.name ?? `${source.name} readersspread`)}</dd><dt>Layout</dt><dd>1 · 2–3 · 4</dd></dl>${message}<div class="wb-actions">
        ${button('Cancel', 'close', {attributes: 'data-derive-cancel'})}${button(gap ? 'Go to Contents' : previous ? 'Rebuild' : old ? 'Open Output' : 'Create', 'derive-confirm', {primary: true})}</div></div>`, target, false, () => {
        if (!completedId) return;
        FP.select({partId: completedId, step: 'output'});
        if (target?.id === 'fp-output-rebuild') return byId('fp-output-reader');
      });
      confirmation.querySelector('[data-derive-cancel]').focus();
      confirmation.querySelector('[data-output-command="derive-confirm"]').addEventListener('click', () => {
        if (gap) {
          confirmation.addEventListener('close', () => FP.select({partId, step: 'contents', view: 'pages'}), {once: true});
          confirmation.close();
          return;
        }
        const current = FP.part(partId);
        const id = old?.id ?? `readersspread-${crypto.randomUUID()}`;
        if (!old || previous) FP.commit(`${old ? 'Rebuild' : 'Create'} Reader’s Spread · ${current.name}`, draft => {
          const derived = {...current, id, name: old?.name ?? `${current.name} readersspread`, kind: 'readersspread',
            derivedFrom: partId, sourceRevision: FP.generation(), sourceSignature: FP.partSignature(current)};
          if (old) draft.parts[draft.parts.findIndex(part => part.id === id)] = derived;
          else draft.parts.push(derived);
        });
        mode = 'reader';
        readerId = id;
        issue = null;
        renderer();
        completedId = id;
        confirmation.close();
      });
    }

    function editSet(target) {
      const job = FP.job();
      const set = outputSet(job);
      showDialog('Job-specific Output Parameter Set', `<form class="wb-dialog-body"><dl class="wb-fields">
        <dt>Resource</dt><dd>${esc(set.label)} · ${marksLabel(set.marks)}</dd><dt>Applies to</dt><dd>${esc(jobLabel(job))}</dd></dl>
        <p><label><input type="checkbox" name="marks"${checked(effectiveMarks(job))}> Show production marks in press proof</label></p>
        <div class="wb-actions">${button('Use Resource Default', 'reset-set', {attributes: disabled(job.output.overrides?.marks === undefined)})}
        ${button('Cancel', 'close', {attributes: 'autofocus'})}<button class="wb-button wb-primary">Apply to Job</button></div></form>`, target);
      dialog.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const marks = event.currentTarget.elements.marks.checked;
        FP.commit('Edit job output parameter set', draft => { draft.output.overrides = {marks}; });
        dialog.close();
      });
    }

    function renderIssue(problem) {
      issue = problem;
      const error = byId('fp-output-issue');
      error.textContent = issue?.message ?? '';
      error.hidden = !issue;
      byId('fp-output-recovery').hidden = !issue?.recovery;
      const range = byId('fp-output-range');
      if (range) {
        if (issue?.field) {
          range.setAttribute('aria-invalid', 'true');
          range.setAttribute('aria-describedby', 'fp-output-range-help fp-output-issue');
          range.focus();
        } else {
          range.removeAttribute('aria-invalid');
          range.setAttribute('aria-describedby', 'fp-output-range-help');
        }
      }
    }

    inspector.addEventListener('input', event => {
      if (event.target.id !== 'fp-output-range') return;
      ranges.set(readerId, event.target.value);
      if (issue) renderIssue(null);
    });
    inspector.addEventListener('change', event => {
      const input = event.target;
      if (issue) renderIssue(null);
      if (input.id === 'fp-output-set') FP.commit(`Select output parameter set · ${resource('output', input.value).label}`, draft => {
        draft.output = {parameterSetId: input.value, overrides: {}};
      });
      else if (input.id === 'fp-output-reader') {
        readerId = input.value;
        renderer();
      } else if (input.dataset.sheet) {
        const sides = selection.get(input.dataset.sheet);
        for (const side of input.dataset.side ? [input.dataset.side] : surfaces.map(([key]) => key)) {
          if (input.checked) sides.add(side);
          else sides.delete(side);
        }
        renderer();
      }
    });
    inspector.addEventListener('click', event => {
      const target = event.target.closest('[data-output-command]');
      if (!target) return;
      const command = target.dataset.outputCommand;
      if (command === 'view' || command === 'save') {
        const next = snapshot();
        renderIssue(next.issue);
        if (next.issue) return;
        if (command === 'view') showArtifact(next.item, target);
        else confirmSave(next.item, target);
      } else if (command === 'edit') editSet(target);
      else if (command === 'report') openReport({invoker: target});
      else if (command === 'rebuild') deriveReader({partId: FP.part(readerId).derivedFrom, invoker: target});
      else if (command === 'fix-placement') {
        FP.select({...issue.recovery, step: 'contents', view: 'pages'});
        document.querySelector('[data-step="contents"]')?.focus();
      } else if (command === 'history') showDialog('Saved Artifacts', `<div class="wb-dialog-body"><p class="fp-output-history-note">Downloads from this session. Open the file itself to review it offline.</p><ul class="fp-output-history">${saved.map((item, index) =>
        `<li>${button(`${esc(item.filename)} <small>${esc(item.revision)} · ${esc(item.detail)}</small>`, 'open-saved', {attributes: `data-artifact="${index}"`})}</li>`).join('')}</ul></div>`, target);
      else if (command.startsWith('mode-')) {
        mode = command.slice(5);
        issue = null;
        renderer();
      }
    });
    overlay.addEventListener('click', event => {
      const target = event.target.closest('[data-output-command]');
      if (!target) return;
      switch (target.dataset.outputCommand) {
        case 'close': dialog.close(); break;
        case 'reset-set':
          FP.commit('Reset job output parameter set', draft => { draft.output.overrides = {}; });
          dialog.close();
          break;
        case 'open-saved': {
          const item = saved[Number(target.dataset.artifact)];
          const previousInvoker = invoker;
          dialog.addEventListener('close', () => showArtifact(item, previousInvoker), {once: true});
          dialog.close();
          break;
        }
      }
    });
    FP.subscribe(event => {
      if (event.kind === 'open' || event.kind === 'new') {
        selection.clear();
        ranges.clear();
        mode = 'press';
        readerId = '';
        notice = '';
      }
      if (event.kind === 'save') return;
      if (event.kind === 'context') {
        const active = FP.part(event.context.partId);
        if (event.context.step !== 'output' || active.kind !== 'readersspread' || (active.id === readerId && mode === 'reader')) return;
        mode = 'reader';
        readerId = active.id;
      }
      issue = null;
      renderer();
    });
    renderer();
    return {deriveReader, openReport};
  }

  FP.output = {mount};
})();
