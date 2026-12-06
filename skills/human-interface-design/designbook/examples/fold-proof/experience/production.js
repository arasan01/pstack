(() => {
  'use strict';

  const FP = window.FoldProof;
  const {stocks, plates, schemes} = FP.resources;
  const numbers = [1, 2, 3, 4];
  const modes = {press: 'Press Sheet', folding: 'Folding Sheet', pages: 'Page List', sheets: 'Press Sheet List', document: 'Document'};
  const faces = ['front', 'back', 'both'];
  const faceName = face => ({front: 'Front', back: 'Back', both: 'Both'})[face];
  const inspectorSteps = new Set(['master', 'binding', 'marks', 'plates', 'schemes', 'contents']);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
  const rect = (x, y, width, height) => ({x, y, width, height});
  const line = (x1, y1, x2, y2) => ({x1, y1, x2, y2});
  const attrs = object => Object.entries(object).map(([key, value]) => `${key}="${escape(value)}"`).join(' ');
  const dimensions = ({width, height}) => `${width} × ${height} mm`;
  const automaticBackGap = 0;
  const markInset = 2;
  const markLength = 5;

  function pressGeometry(part) {
    const stock = stocks.find(item => item.id === part.stockId);
    const plate = plates.find(item => item.id === part.plateId);
    const scheme = schemes.find(item => item.id === part.schemeId);
    const backGap = part.backGap ?? automaticBackGap;
    const paper = rect((plate.width - stock.width) / 2, (plate.height - stock.height) / 2, stock.width, stock.height);
    const gripper = rect(paper.x, paper.y + paper.height - plate.gripper, paper.width, plate.gripper);
    const trimWidth = part.trim.width * 2 + backGap;
    const trim = rect(paper.x + (paper.width - trimWidth) / 2, paper.y + (paper.height - plate.gripper - part.trim.height) / 2, trimWidth, part.trim.height);
    const bleed = part.bleed;
    const bleedRect = rect(trim.x - bleed, trim.y - bleed, trim.width + bleed * 2, trim.height + bleed * 2);
    const pages = [rect(trim.x, trim.y, part.trim.width, trim.height), rect(trim.x + part.trim.width + backGap, trim.y, part.trim.width, trim.height)];
    const away = bleed + markInset;
    const end = away + markLength;
    const right = trim.x + trim.width;
    const bottom = trim.y + trim.height;
    const spine = trim.x + part.trim.width + backGap / 2;
    const cutEdges = backGap > 0 ? [trim.x, spine - backGap / 2, spine + backGap / 2, right] : [trim.x, right];
    const cutLines = part.marks.cut ? [
      ...[trim.y, bottom].flatMap(y => [line(trim.x - end, y, trim.x - away, y), line(right + away, y, right + end, y)]),
      ...cutEdges.flatMap(x => [line(x, trim.y - end, x, trim.y - away), line(x, bottom + away, x, bottom + end)]),
    ] : [];
    const foldLines = part.marks.fold ? [line(spine, trim.y - end, spine, trim.y - away), line(spine, bottom + away, spine, bottom + end)] : [];
    const markWidth = part.marks.cut ? end * 2 : bleed * 2;
    const markHeight = part.marks.cut || part.marks.fold ? end * 2 : bleed * 2;
    const printWidth = trimWidth + markWidth;
    const printHeight = trim.height + markHeight;
    let issue = '';
    if (stock.width > plate.width || stock.height > plate.height) {
      issue = `Paper ${dimensions(stock)} does not fit plate ${dimensions(plate)}. Choose smaller paper or a larger plate.`;
    } else if (printWidth > paper.width || printHeight > paper.height - plate.gripper) {
      issue = `Trim, Back Gap, bleed and enabled marks need ${printWidth} × ${printHeight} mm; paper clear of the gripper allows ${paper.width} × ${paper.height - plate.gripper} mm. Choose larger paper or adjust the layout.`;
    }
    return {plate, stock, scheme, paper, gripper, trim, bleedRect, pages, cutLines, foldLines, backGap, issue};
  }

  function ruler(extent, vertical) {
    let ticks = '';
    for (let offset = 0; offset <= extent; offset += 10) {
      const major = offset % 50 === 0;
      ticks += `<path d="M${offset} -16v${major ? 5 : 3}"/>`;
      if (major) ticks += `<text x="${offset + 1}" y="-7" stroke="none"${vertical ? ` transform="translate(0 -14) scale(1 -1)"` : ''}>${offset}</text>`;
    }
    return `<g ${vertical ? 'transform="matrix(0 1 1 0 0 0)"' : ''}><rect x="0" y="-16" width="${extent}" height="16" fill="#efeff1" stroke="none"/>${ticks}</g>`;
  }

  function pressSVG(geometry, slots, {marks = true, labels = true, title = 'Press Sheet', rulers = false} = {}) {
    const {plate, paper, gripper, pages, bleedRect, cutLines, foldLines} = geometry;
    const offset = rulers ? 16 : 0;
    const svgRect = (box, style) => `<rect ${attrs(box)} ${style}/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-offset} ${-offset} ${plate.width + offset} ${plate.height + offset}" role="img" aria-label="${escape(title)}">
      <title>${escape(title)}</title><rect width="${plate.width}" height="${plate.height}" fill="#d9d9dd" stroke="#55565d" stroke-width="1"/>
      ${svgRect(paper, 'fill="#fcfbf7" stroke="#387451" stroke-width=".8"')}
      ${svgRect(gripper, 'fill="#ded3d4" stroke="#94616c" stroke-width=".65"')}
      ${rulers ? svgRect(bleedRect, 'fill="none" stroke="#6a6993" stroke-width=".7" stroke-dasharray="3 2"') : ''}
      ${pages.map((box, index) => {
        const slot = slots[index];
        return `${slot?.page ? `<image ${attrs(box)} preserveAspectRatio="xMidYMid meet" href="${escape(slot.page.art)}"/>` : svgRect(box, 'fill="#eeeef0"')}
          ${svgRect(box, 'fill="none" stroke="#44494d" stroke-width=".5"')}
          ${labels ? `<text x="${box.x + box.width / 2}" y="${box.y + box.height + 8}" text-anchor="middle" fill="#272a2c" font-family="Arial, sans-serif" font-size="6">${slot?.number ?? ''}${slot?.page ? '' : ' · No content'}</text>` : ''}`;
      }).join('')}
      ${marks ? `<g fill="none" stroke="#242629" stroke-width=".55">
        ${cutLines.map(values => `<line ${attrs(values)}/>`).join('')}
        ${foldLines.map(values => `<line ${attrs(values)} stroke-dasharray="1.5 1"/>`).join('')}
      </g>` : ''}
      ${rulers ? `<g fill="#303337" stroke="#686a72" stroke-width=".45" style="font: 6px Arial,sans-serif">${ruler(plate.width, false)}${ruler(plate.height, true)}<rect x="-16" y="-16" width="16" height="16" fill="#dadbdf"/><text x="-13" y="-6" stroke="none">mm</text></g>` : ''}
    </svg>`;
  }

  const button = (label, key, extra = '') => `<button type="button" data-pf-key="${escape(key)}" ${extra}>${label}</button>`;
  const pressed = value => `aria-pressed="${value}"`;
  const option = (value, label, selected) => `<option value="${escape(value)}"${value === selected ? ' selected' : ''}>${escape(label)}</option>`;
  const artwork = page => page ? `<img src="${escape(page.art)}" alt="${escape(page.title)}" draggable="false">` : '<span class="pf-empty-art">No content</span>';
  const metric = (label, value) => `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`;
  const fieldset = (label, content) => `<fieldset class="pf-group"><legend>${label}</legend>${content}</fieldset>`;
  const message = text => `<p class="pf-message" role="${text ? 'status' : 'presentation'}"${text ? '' : ' hidden'}>${escape(text)}</p>`;
  const viewButton = (view, current) => button(modes[view], `view-${view}`, `data-view="${view}" ${pressed(view === current)}`);
  const table = (headings, rows, label) => `<table class="pf-table" aria-label="${label}"><thead><tr>${headings.map(heading => `<th scope="col">${heading}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;

  function mount({inspector, graphic, list}) {
    const pressFaces = new Map();
    const assignments = new Map();
    const settings = new Map();
    let contentMessage = '';
    let previous = FP.context();
    let listFilter = '';
    const contextPart = () => FP.part();
    const face = () => pressFaces.get(FP.context().partId) ?? 'front';
    const slotAt = number => FP.slot(FP.context().partId, number);
    const documentById = id => FP.job().documents.find(item => item.id === id);
    const documentForPage = id => FP.job().documents.find(item => item.pages.some(page => page.id === id));
    const selectedDocument = () => documentById(FP.context().documentId) ?? FP.job().documents[0];
    const selectedPage = () => FP.source(FP.context().sourceId);
    const currentDraft = () => assignments.get(FP.context().partId);
    const settingsKey = () => `${FP.context().partId}:${FP.context().step}`;
    const currentSettings = () => settings.get(settingsKey());
    const focusKey = (root, key) => [...root.querySelectorAll('[data-pf-key]')].find(node => node.dataset.pfKey === key);

    function paint(root, html) {
      const active = root.contains(document.activeElement) ? document.activeElement : null;
      const key = active?.dataset.pfKey;
      const top = root.scrollTop;
      const left = root.scrollLeft;
      const scrolls = [...root.querySelectorAll('.pf-sheet-scroll, .pf-document-tree, .pf-tabs')].map(node => [node.scrollLeft, node.scrollTop]);
      const inspectorOpen = root.querySelector('.pf-doc-inspector')?.open;
      root.innerHTML = html;
      root.scrollTop = top;
      root.scrollLeft = left;
      root.querySelectorAll('.pf-sheet-scroll, .pf-document-tree, .pf-tabs').forEach((node, i) => {
        if (scrolls[i]) [node.scrollLeft, node.scrollTop] = scrolls[i];
      });
      const details = root.querySelector('.pf-doc-inspector');
      if (details && inspectorOpen !== undefined) details.open = inspectorOpen;
      if (key) focusKey(root, key)?.focus({preventScroll: true});
    }

    function setFace(next) {
      const revealSelection = next === 'both' && face() !== 'both';
      pressFaces.set(FP.context().partId, next);
      if (!['press', 'folding'].includes(FP.context().view)) FP.select({view: 'press'});
      else { renderGraphic(); renderList(); }
      if (revealSelection) {
        const selected = graphic.querySelector('.pf-plate-hit[aria-pressed="true"]');
        if (selected) revealPlateSlot(selected);
      }
    }

    function selectSlot(number) {
      FP.select({slot: number});
    }

    function selectSource(documentId, sourceId, inspect = false) {
      const hadFilter = !!listFilter;
      const before = FP.context();
      if (inspect) listFilter = '';
      FP.select({documentId, sourceId, ...(inspect ? {view: 'document'} : {})});
      if (hadFilter && inspect && FP.context() === before) renderList();
    }

    function updatePart(label, change, {checkFit = false} = {}) {
      const part = contextPart();
      const patch = {...part, ...change};
      const issue = checkFit ? pressGeometry(patch).issue : '';
      if (issue) return issue;
      FP.commit(label, draft => Object.assign(draft.parts.find(item => item.id === part.id), change));
      return '';
    }

    function draftFor(source, doc, part, invoker) {
      return {
        documentId: doc?.id ?? '', sourceId: source?.id ?? '',
        start: String(FP.context().slot ?? 1), invoker, focus: doc ? 'draft-start' : 'draft-document',
      };
    }

    function openAssignment(invoker = document.activeElement) {
      const part = contextPart();
      if (part.kind !== 'imposition') return;
      if (!assignments.has(part.id)) assignments.set(part.id, draftFor(selectedPage(), selectedDocument(), part, invoker));
      FP.select({step: 'contents'});
      renderInspector();
      focusKey(inspector, currentDraft().focus)?.focus();
    }

    function closeAssignment(draft) {
      assignments.delete(FP.context().partId);
      renderInspector();
      const invoker = draft.invoker;
      const replacement = invoker?.dataset.pfKey && [inspector, graphic, list].map(root => focusKey(root, invoker.dataset.pfKey)).find(Boolean);
      (invoker?.isConnected && !invoker.closest('[hidden]') ? invoker : replacement ?? focusKey(inspector, 'assign'))?.focus();
    }

    function proposed(draft) {
      const doc = documentById(draft.documentId);
      const pages = draft.sourceId ? doc?.pages.filter(page => page.id === draft.sourceId) : doc?.pages;
      if (!pages?.length) return {error: 'Choose an imported source document and page range.'};
      const start = Number(draft.start);
      if (!numbers.includes(start) || start + pages.length - 1 > numbers.length) return {error: 'Source pages do not fit from this starting position. Choose another position or one source page.'};
      return {entries: pages.map((page, index) => ({page, target: start + index}))};
    }

    function applyAssignment(entries) {
      const part = contextPart();
      FP.commit(entries.length === 1 ? `Assign Page ${entries[0].target}` : 'Assign Pages', draft => {
        const target = draft.parts.find(item => item.id === part.id);
        for (const entry of entries) target.assignments[entry.target] = entry.page.id;
      });
    }

    function assistantPreview(draft) {
      const {entries, error} = proposed(draft);
      if (error) return message(error);
      return table(['Position', 'Current page', 'Proposed source'], entries.map(({page, target}) => `<tr><td>${target}</td><td>${escape(slotAt(target).page?.title ?? 'Unassigned')}</td><td><div class="pf-inline-art">${artwork(page)}<span>${escape(page.title)}</span></div></td></tr>`).join(''), 'Proposed page assignment');
    }

    function renderAssistant(draft, part) {
      const docs = FP.job().documents;
      const doc = documentById(draft.documentId);
      return `<section class="pf-assistant" aria-labelledby="pf-assistant-title">
        <div class="pf-caption"><h3 id="pf-assistant-title">Page Assignment Assistant</h3><kbd>F7</kbd></div>
        <p class="pf-scope">${escape(part.name)} · All Positions</p>
        <form data-pf-form="assignment" novalidate>
          <label>Source document<select data-pf-key="draft-document" name="documentId">${option('', 'Choose document…', draft.documentId)}${docs.map(item => option(item.id, item.label, draft.documentId)).join('')}</select></label>
          <label>Source pages<select data-pf-key="draft-page" name="sourceId">${option('', 'All pages in document order', draft.sourceId)}${(doc?.pages ?? []).map(page => option(page.id, `${page.number} · ${page.title}`, draft.sourceId)).join('')}</select></label>
          <label>Start from (position)<select data-pf-key="draft-start" name="start">${numbers.map(n => option(String(n), n, draft.start)).join('')}</select></label>
          <div class="pf-proposal">${assistantPreview(draft)}</div>
          <div class="pf-actions">${button('Cancel', 'cancel-draft', 'data-action="cancel-draft"')}${button('Apply', 'apply-draft', `data-action="apply-draft" ${proposed(draft).entries ? '' : 'disabled'}`)}</div>
        </form>
      </section>`;
    }

    function usage(id, part) {
      const local = part.kind === 'imposition' ? numbers.filter(n => part.assignments[n] === id) : [];
      if (local.length) return `Position ${local.join(', ')}`;
      return FP.job().parts.some(item => item.kind === 'imposition' && numbers.some(n => item.assignments[n] === id)) ? 'Assigned in another part' : 'Not assigned';
    }

    function contents(part) {
      const docs = FP.job().documents;
      const doc = selectedDocument();
      const source = selectedPage();
      const fixtureOptions = FP.fixtures.documents.filter(item => !documentById(item.id));
      const target = part.kind === 'imposition' ? slotAt(FP.context().slot) : null;
      const blank = numbers.find(number => !part.assignments?.[number]);
      const draft = currentDraft();
      return `${fieldset('Contents', `
        <div class="pf-source-import">
          <label>Supplied documents<select data-pf-key="fixture-source" ${fixtureOptions.length ? '' : 'disabled'}>${fixtureOptions.length ? fixtureOptions.map(item => option(item.id, item.label)).join('') : option('', 'All supplied documents imported')}</select></label>
          <div class="pf-actions pf-leading">${button('Import Document', 'import-fixture', `data-action="import-fixture" ${fixtureOptions.length ? '' : 'disabled'}`)}<label class="pf-file">Import from file…<input data-pf-key="import-file" type="file" aria-label="Import document from file" accept=".json,.foldproof-document.json,application/json"></label></div>
          <p class="pf-hint">Supplied artwork or a Fold Proof document JSON with ordered page images. PDF and PostScript are not parsed in this local study.</p>
        </div>
        ${message(contentMessage)}
        ${docs.length ? `<ul class="pf-document-tree">${docs.map(item => `<li>
          ${button(`<span aria-hidden="true">${doc?.id === item.id ? '▾' : '▸'}</span> ${escape(item.label)} <small>${item.pages.length} pp.</small>`, `document-${item.id}`, `data-document="${escape(item.id)}" ${pressed(!source && item.id === doc?.id)} aria-expanded="${item.id === doc?.id}"`)}
          ${item.id === doc?.id ? `<ol>${item.pages.map(page => `<li>${button(`${artwork(page)}<span><b>${page.number} · ${escape(page.title)}</b><small>${escape(usage(page.id, part))}</small></span>`, `source-${page.id}`, `data-source="${escape(page.id)}" ${pressed(source?.id === page.id)}`)}</li>`).join('')}</ol>` : ''}
        </li>`).join('')}</ul>` : '<p class="pf-hint">No imported documents. Import a source before assigning pages.</p>'}
        ${part.kind === 'imposition' ? `<div class="pf-placement-tools">
          <div class="pf-target">${escape(part.name)} · ${target ? `Position ${target.number} · ${escape(target.page?.title ?? 'Unassigned')}` : 'No position selected'}</div>
          <div class="pf-actions pf-leading">
            ${button(draft ? 'Resume Assignment… <kbd>F7</kbd>' : 'Assign Pages… <kbd>F7</kbd>', 'assign', 'data-action="assign"')}
            ${button('Assign Pages', 'direct-assign', `data-action="direct-assign" ${doc && blank ? '' : 'disabled'} title="Place selected source pages in the next blank positions"`)}
            ${button('Delete Page Assignment', 'delete-assignment', `data-action="delete-assignment" ${target?.page ? '' : 'disabled'}`)}
          </div>
        </div>` : ''}`)}
        ${draft ? renderAssistant(draft, part) : ''}
        <details class="pf-doc-inspector" open><summary>Document Inspector</summary>
          ${doc ? `<dl class="pf-metrics">${metric('Document', doc.label)}${metric('Pages', doc.pages.length)}${metric('Source format', 'Local page images')}${source ? `${metric('Source page', `${source.number} · ${source.title}`)}${metric('Assignment', usage(source.id, part))}` : ''}</dl>
          ${button('Show Document', 'show-document', 'data-action="show-document"')}` : '<p class="pf-hint">Select an imported document to inspect its pages.</p>'}
        </details>`;
    }

    function settingsForm(name, body, issue) {
      return `<form data-pf-form="${name}" novalidate>${body}${message(issue)}<div class="pf-actions"><button type="submit" data-pf-key="settings-apply">Apply</button></div></form>`;
    }

    const settingsReadouts = {
      master(part, {values, issue}) {
        const width = values.width ?? part.trim.width;
        const height = values.height ?? part.trim.height;
        const bleed = values.bleed ?? part.bleed;
        const number = (name, label, value) => `<label>${label} (mm)<input type="number" min="${name === 'bleed' ? 0 : 1}" step="any" required name="${name}" data-pf-key="setting-${name}" value="${escape(value)}"></label>`;
        return settingsForm('master', fieldset('Master Page Types and Trimmed Size', `
          <dl class="pf-metrics">${metric('Types', 'One Master Page')}</dl>
          <div class="pf-actions pf-leading">${button('Load A5 (148 × 210 mm)', 'a5', 'data-action="a5"')}</div>
          <div class="pf-fields">${number('width', 'Width', width)}${number('height', 'Height', height)}${number('bleed', 'Bleed', bleed)}</div>`), issue);
      },
      binding(part, _, {backGap}) {
        return fieldset('Binding Method', `<dl class="pf-metrics">${metric('Method', 'Saddlestitching')}${metric('Pagination', 'Nested outer and inner leaves')}</dl>`) +
          fieldset('Defaults for Automatic Gap Computation', `<label class="pf-check"><input type="checkbox" data-pf-key="binding-auto-gap" data-auto-gap ${part.backGap == null ? 'checked' : ''}>Automatic Gap Computation</label>
          <dl class="pf-metrics">${metric('Current Back Gap on paper', `${backGap} mm`)}</dl>
          <p class="pf-hint">Automatic Saddlestitching sets the Back Gap to ${automaticBackGap} mm. Set a manual Back Gap in Schemes.</p>`);
      },
      marks(part, {issue}) {
        return fieldset('Automatic Marks', `<label class="pf-check"><input type="checkbox" data-pf-key="mark-cut" data-mark="cut" ${part.marks.cut ? 'checked' : ''}>Cut Marks</label>
          <label class="pf-check"><input type="checkbox" data-pf-key="mark-fold" data-mark="fold" ${part.marks.fold ? 'checked' : ''}>Fold Marks</label>
          <p class="pf-hint">Cut marks sit beyond the bleed envelope; fold marks align with the centre fold.</p>${message(issue)}`);
      },
      plates(part, {values, issue}, geometry) {
        const {plate, stock} = geometry;
        return settingsForm('plates',
          fieldset('Selected Plate Template', `<label>Replace Plate Template<select name="plateId" data-pf-key="setting-plate">${plates.map(item => option(item.id, item.label, values.plateId ?? part.plateId)).join('')}</select></label>
          <dl class="pf-metrics">${metric('Plate dimensions', dimensions(plate))}${metric('Work Style', plate.workStyle)}${metric('Gripper margin', `${plate.gripper} mm`)}</dl>`) +
          fieldset('Paper Definition for Production', `<label>Paper (Printing Material)<select name="stockId" data-pf-key="setting-stock">${stocks.map(item => option(item.id, item.label, values.stockId ?? part.stockId)).join('')}</select></label>
          <dl class="pf-metrics">${metric('Paper dimensions', dimensions(stock))}${metric('Grammage', `${stock.grammage} g/m²`)}</dl>`), issue);
      },
      schemes(part, {values, issue}, {plate, scheme, backGap}) {
        const missing = numbers.filter(number => !part.assignments[number]).length;
        const manual = values.manual ?? (part.backGap != null);
        return fieldset('Page Assignment &amp; Master Schemes', `<dl class="pf-metrics">${metric('Placeable Pages', numbers.length)}${metric('Unplaced Pages (scheme capacity)', Math.max(0, numbers.length - scheme.capacity))}${metric('Positions without source content', missing)}</dl>`) +
          fieldset('List of Used Schemes', table(['Scheme', 'No.', 'Printing Plate'], `<tr><td>${escape(scheme.label)}</td><td>1</td><td>${escape(plate.label)}</td></tr>`, 'Schemes linked to selected plate')) +
          settingsForm('schemes', fieldset('Gaps and Master Pages', `
            <label class="pf-check"><input type="checkbox" name="manual" data-pf-key="scheme-manual-gap" ${manual ? 'checked' : ''}>No Automatic Gap Computation</label>
            <label>Back Gap (mm)<input type="number" name="backGap" min="0" step="any" required data-pf-key="scheme-back-gap" value="${escape(manual ? values.backGap ?? backGap : automaticBackGap)}" ${manual ? '' : 'disabled'}></label>
            <dl class="pf-metrics">${metric('Committed Back Gap', `${backGap} mm`)}</dl>
            <p class="pf-hint">Spacing between the two page trims on the press sheet; leaf order and the single fold are unchanged.</p>`), issue);
      },
    };

    function renderInspector() {
      const {step} = FP.context();
      if (!inspectorSteps.has(step)) return;
      const part = contextPart();
      const local = currentSettings() ?? {values: {}, issue: ''};
      const body = step === 'contents' ? contents(part) : part.kind === 'readersspread' ?
        '<p class="pf-hint">Reader’s spread layouts are derived proofs. Edit production settings in the source product part.</p>' :
        settingsReadouts[step](part, local, pressGeometry(part));
      paint(inspector, `<div class="pf-inspector">${body}</div>`);
    }

    function slotTile(slot, selected) {
      return button(`<span class="pf-page-art">${artwork(slot.page)}</span><span class="pf-tile-caption"><b>${slot.number}</b>${escape(slot.page?.title ?? 'Unassigned')}</span>`, `tile-${slot.number}`, `class="pf-slot-tile" data-slot="${slot.number}" ${pressed(selected === slot.number)}`);
    }

    function pressFigure(geometry, slots, side, selected) {
      const title = `${faceName(side)} · Press Sheet 1`;
      const ruler = 16;
      const scale = geometry.plate.width + ruler;
      const height = geometry.plate.height + ruler;
      return `<figure class="pf-press-figure"><figcaption>${title}</figcaption><div class="pf-printing-plate" style="--pf-ratio:${scale} / ${height};--pf-ruler-width:${100 * ruler / scale}%">
        ${pressSVG(geometry, slots, {title, rulers: true, labels: false})}
        <span class="pf-plate-side" id="pf-plate-side-${side}">${faceName(side)}</span>
        ${geometry.pages.map((box, index) => {
          const slot = slots[index];
          const labelDrop = 100 * (geometry.plate.height - box.y) / box.height;
          const style = `left:${100 * (box.x + ruler) / scale}%;top:${100 * (box.y + ruler) / height}%;width:${100 * box.width / scale}%;height:${100 * box.height / height}%;--pf-label-drop:${labelDrop}%`;
          return button(`<span class="pf-plate-number" aria-hidden="true">${slot.number}</span>`, `plate-${slot.number}`, `class="pf-plate-hit" style="${style}" aria-label="Position ${slot.number} · ${escape(slot.page?.title ?? 'No content')}" aria-describedby="pf-plate-side-${side}" data-slot="${slot.number}" ${pressed(slot.number === selected)}`);
        }).join('')}
      </div></figure>`;
    }

    function revealPlateSlot(slot) {
      const pane = slot.closest('.pf-sheet-scroll');
      const paneTop = pane.getBoundingClientRect().top + pane.clientTop;
      const paneBottom = paneTop + pane.clientHeight;
      const bottom = slot.querySelector('.pf-plate-number').getBoundingClientRect().bottom + 3;
      const captionTop = slot.closest('figure').getBoundingClientRect().top;
      const top = bottom - captionTop <= pane.clientHeight ? captionTop : slot.getBoundingClientRect().top - 4;
      if (top < paneTop) pane.scrollTop += top - paneTop;
      else if (bottom > paneBottom) pane.scrollTop += bottom - paneBottom;
    }

    graphic.addEventListener('focusin', event => {
      if (event.target.matches('.pf-plate-hit:focus-visible')) revealPlateSlot(event.target);
    });

    function faceControls(current) {
      return `<div class="pf-face-controls" role="group" aria-label="Press Sheet side">${faces.map(side => button(faceName(side), `face-${side}`, `data-face="${side}" ${pressed(side === current)} ${side === 'front' ? 'aria-keyshortcuts="Control+ArrowLeft"' : side === 'back' ? 'aria-keyshortcuts="Control+ArrowRight"' : ''}`)).join('')}</div>`;
    }

    function layoutView(part, context, geometry) {
      const current = face();
      const sheet = FP.sheet(part.id);
      const sides = current === 'both' ? ['front', 'back'] : [current];
      const folding = context.view === 'folding';
      const selected = folding ? null : slotAt(context.slot);
      const selection = selected ? `<span class="pf-press-selection">Selected: ${faceName(selected.side)} · ${selected.number}${sides.includes(selected.side) ? '' : ' (not shown)'}</span>` : '';
      return `<div class="pf-face-bar"><span>${folding ? 'Folding Sheet 1 · F04' : `${faceName(current)}: Press Sheet 1<span class="pf-work-style"> (Sheetwise)</span>`}</span>${selection}${faceControls(current)}</div>
        <div class="pf-sheet-scroll ${folding ? 'pf-fold-scroll' : ''}">
          ${geometry.issue ? message(geometry.issue) : ''}
          <div class="pf-faces${sides.length === 2 ? ' pf-both' : ''}">${sides.map(side => folding ?
            `<figure class="pf-fold-figure" style="--pf-page-ratio:${part.trim.width} / ${part.trim.height}"><figcaption>${faceName(side)} · Folding Sheet 1</figcaption><div>${sheet[side].map(slot => slotTile(slot, context.slot)).join('')}</div></figure>` :
            pressFigure(geometry, sheet[side], side, context.slot)).join('')}</div>
        </div>
        <div class="pf-graphic-footer">${folding ? `${button('Folding Sheet Animation with Data…', 'open-fold', 'data-action="open-fold"')}<span>1 centre fold</span><div class="pf-fold-menu" hidden>${button('Folding Sheet Animation with Data…', 'fold-context', 'data-action="open-fold-context"')}</div>` :
          `<span><i class="pf-key-plate"></i>Plate ${dimensions(geometry.plate)}</span><span><i class="pf-key-paper"></i>Paper ${dimensions(geometry.stock)}</span><span><i class="pf-key-grip"></i>Gripper ${geometry.plate.gripper} mm</span><span>Back Gap ${geometry.backGap} mm</span>`}</div>`;
    }

    function documentView() {
      const source = selectedPage();
      const doc = selectedDocument();
      const page = source ?? doc?.pages[0];
      if (!doc) return '<p class="pf-hint pf-pane-empty">No document selected. Import a source in Contents.</p>';
      const index = doc.pages.indexOf(page);
      return `<div class="pf-face-bar"><span>${escape(doc.label)}</span><div class="pf-face-controls">
        ${button('‹', 'doc-previous', `data-source="${escape(doc.pages[index - 1]?.id ?? '')}" aria-label="Previous source page" ${index < 1 ? 'disabled' : ''}`)}
        <span>${index + 1} / ${doc.pages.length}</span>
        ${button('›', 'doc-next', `data-source="${escape(doc.pages[index + 1]?.id ?? '')}" aria-label="Next source page" ${index >= doc.pages.length - 1 ? 'disabled' : ''}`)}</div></div>
        <div class="pf-sheet-scroll pf-document-view"><figure><div class="pf-page-art">${artwork(page)}</div><figcaption>Source page ${page.number} · ${escape(page.title)}</figcaption></figure></div>`;
    }

    function renderGraphic() {
      const context = FP.context();
      const part = contextPart();
      let body;
      if (context.view === 'document') body = documentView();
      else if (part.kind === 'readersspread') body = '<p class="pf-hint pf-pane-empty">This derived proof is a reader’s spread, not a press sheet. Inspect its captured layout in Output.</p>';
      else if (context.view === 'pages') body = `<div class="pf-face-bar">${escape(part.name)} · Page Positions</div><div class="pf-sheet-scroll"><div class="pf-page-grid" style="--pf-page-ratio:${part.trim.width} / ${part.trim.height}">${numbers.map(n => slotTile(slotAt(n), context.slot)).join('')}</div></div>`;
      else {
        const geometry = pressGeometry(part);
        if (context.view === 'sheets') {
          const sheet = FP.sheet(part.id);
          body = `<div class="pf-face-bar">${escape(part.name)} · 1 Press Sheet</div><div class="pf-sheet-scroll"><div class="pf-sheet-previews">${['front', 'back'].map(side => button(`${pressSVG(geometry, sheet[side], {labels: false, title: faceName(side)})}<span>Press Sheet 1 · ${faceName(side)}</span>`, `sheet-${side}`, `data-face="${side}"`)).join('')}</div></div>`;
        } else body = layoutView(part, context, geometry);
      }
      paint(graphic, `<div class="pf-graphic"><nav class="pf-tabs" aria-label="Graphic Window views">${Object.keys(modes).map(view => viewButton(view, context.view)).join('')}</nav>${body}</div>`);
    }

    function rowsForSources(part, current, {all = false, assigned} = {}) {
      const docs = all ? FP.job().documents : [selectedDocument()].filter(Boolean);
      const pageId = current.sourceId ?? (all ? null : docs[0]?.pages[0]?.id);
      return docs.flatMap(doc => doc.pages.flatMap(page => {
        const used = usage(page.id, part);
        if (assigned !== undefined && (used !== 'Not assigned') !== assigned) return [];
        return `<tr ${page.id === pageId ? 'class="pf-selected"' : ''}>
          <td>${button(String(page.number), `listed-${page.id}`, `data-source="${escape(page.id)}" aria-label="Source page ${page.number} · ${escape(page.title)}" ${pressed(page.id === pageId)}`)}</td>
          <td>${escape(page.title)}</td><td>${escape(doc.label)}</td><td>${escape(used)}</td></tr>`;
      })).join('');
    }

    function renderList() {
      const context = FP.context();
      const part = contextPart();
      const tabs = [['press', 'Press Sheet'], ['folding', 'Folding Sheet'], ['pages', 'Page List'], ['document', 'Document']];
      const active = listFilter || (context.view === 'sheets' ? 'press' : context.view);
      const headings = ['Page', 'Source', 'Document', 'Assignment'];
      let body;
      if (listFilter || active === 'document') {
        const rows = rowsForSources(part, context, {all: !!listFilter, assigned: listFilter ? listFilter === 'assigned' : undefined});
        body = rows ? table(headings, rows, 'Source pages') : '<p class="pf-hint pf-pane-empty">No matching source pages.</p>';
      } else if (part.kind === 'readersspread') body = '<p class="pf-hint pf-pane-empty">No production sheet for this derived proof.</p>';
      else if (active === 'pages') {
        body = table(['Position', 'Side', 'Leaf', 'Assigned source', 'Document'], numbers.map(number => {
          const slot = slotAt(number);
          const selected = context.slot === number;
          return `<tr ${selected ? 'class="pf-selected"' : ''}><td>${button(String(number), `listed-slot-${number}`, `data-slot="${number}" aria-label="Position ${number}" ${pressed(selected)}`)}</td><td>${faceName(slot.side)}</td><td>${slot.leafId.endsWith('-a') ? 'A' : 'B'}</td><td>${escape(slot.page?.title ?? 'Unassigned')}</td><td>${escape(documentForPage(slot.sourceId)?.label ?? '—')}</td></tr>`;
        }).join(''), 'Page positions');
      } else {
        const {plate, stock, trim, scheme} = pressGeometry(part);
        const sheet = FP.sheet(part.id);
        const folding = active === 'folding';
        const order = side => `<td${[side, 'both'].includes(face()) ? ' class="pf-visible-side"' : ''}>${sheet[side].map(slot => slot.number).join(' – ')}</td>`;
        body = table(['No.', 'Sheet Name', 'Format', 'Front', 'Back', 'Paper Size'],
          `<tr class="pf-selected"><td>${button('1', 'listed-sheet', `data-view="${folding ? 'folding' : 'press'}" aria-label="${folding ? 'Folding' : 'Press'} Sheet 1" ${pressed(true)}`)}</td><td>${folding ? `Folding Sheet 1 · ${escape(scheme.label.split(' · ')[0])}` : 'Press Sheet 1'}</td><td>${dimensions(folding ? trim : plate)}</td>${order('front')}${order('back')}<td>${dimensions(stock)}</td></tr>`, 'Sheets');
      }
      paint(list, `<div class="pf-list"><nav class="pf-tabs" aria-label="List View tabs">${tabs.map(([id, label]) => button(label, `list-${id}`, `data-view="${id}" ${pressed(id === active)}`)).join('')}${[['assigned', 'Assigned'], ['unassigned', 'Not Assigned']].map(([id, label]) => button(label, `list-${id}`, `data-filter="${id}" ${pressed(listFilter === id)}`)).join('')}</nav>${body}</div>`);
    }

    function changeView(view) {
      const changedFilter = !!listFilter;
      listFilter = '';
      if (changedFilter && view === FP.context().view) renderList();
      FP.select({view});
    }

    function importDocument(doc) {
      try {
        if (!FP.importDocument(doc)) {
          contentMessage = 'This document is already in the job.';
          renderInspector();
          return;
        }
        contentMessage = '';
        selectSource(doc.id, null);
      } catch (error) {
        contentMessage = error.message;
        renderInspector();
      }
    }

    function directAssignment() {
      const doc = selectedDocument();
      const source = selectedPage();
      const pages = source ? [source] : doc?.pages ?? [];
      const blanks = numbers.filter(number => !contextPart().assignments[number]);
      if (pages.length > blanks.length) {
        contentMessage = 'Not enough blank positions. Select one source page or use Assign Pages… to replace an existing assignment.';
        renderInspector();
        return;
      }
      contentMessage = '';
      applyAssignment(pages.map((page, index) => ({page, target: blanks[index]})));
    }

    const controlActions = {
      assign: openAssignment,
      'cancel-draft': () => closeAssignment(currentDraft()),
      'apply-draft': () => {
        const draft = currentDraft();
        const {entries} = proposed(draft);
        if (!entries) return;
        assignments.delete(FP.context().partId);
        applyAssignment(entries);
        closeAssignment(draft);
      },
      'import-fixture': () => importDocument(FP.fixtures.documents.find(item => item.id === focusKey(inspector, 'fixture-source').value)),
      'show-document': () => changeView('document'),
      'direct-assign': directAssignment,
      'delete-assignment': () => {
        const number = FP.context().slot;
        const part = contextPart();
        FP.commit(`Delete Page Assignment ${number}`, draft => { draft.parts.find(item => item.id === part.id).assignments[number] = null; });
      },
      'open-fold': invoker => FP.actions.openFold({partId: FP.context().partId, slot: FP.context().slot, invoker}),
      'open-fold-context': () => {
        graphic.querySelector('.pf-fold-menu').hidden = true;
        controlActions['open-fold'](focusKey(graphic, 'open-fold'));
      },
      a5: () => {
        const values = {...currentSettings()?.values, width: '148', height: '210'};
        settings.set(settingsKey(), {values, issue: ''});
        renderInspector();
        focusKey(inspector, 'settings-apply').focus();
      },
    };

    function click(event) {
      const control = event.target.closest('button');
      if (!control) return;
      const {view, filter, slot, source, document: docId, face: side, action} = control.dataset;
      if (view) changeView(view);
      else if (filter) { listFilter = filter; renderList(); }
      else if (side) setFace(side);
      else if (slot) {
        const reveal = event.detail > 0 && control.matches('.pf-plate-hit') && !event.target.closest('.pf-plate-number');
        selectSlot(Number(slot));
        if (reveal) revealPlateSlot(focusKey(graphic, control.dataset.pfKey));
      }
      else if (source) selectSource(documentForPage(source).id, source, event.currentTarget === list || (event.currentTarget === inspector && FP.context().sourceId === source && event.detail > 0));
      else if (docId) selectSource(docId, null);
      else if (action) controlActions[action](control);
    }

    for (const root of [inspector, graphic, list]) root.addEventListener('click', click);
    inspector.addEventListener('focusin', event => {
      const draft = currentDraft();
      if (draft && event.target.closest('.pf-assistant')) draft.focus = event.target.dataset.pfKey ?? draft.focus;
    });
    const gapValues = form => ({manual: form.elements.manual.checked, backGap: form.elements.backGap.value});

    inspector.addEventListener('input', event => {
      const form = event.target.form;
      if (!form || !['master', 'plates', 'schemes'].includes(form.dataset.pfForm)) return;
      const values = form.dataset.pfForm === 'schemes' ? gapValues(form) : Object.fromEntries(new FormData(form));
      settings.set(settingsKey(), {values, issue: ''});
    });
    inspector.addEventListener('change', async event => {
      const control = event.target;
      if (control.dataset.mark) {
        const part = contextPart();
        settings.delete(settingsKey());
        const issue = updatePart('Change Automatic Marks', {marks: {...part.marks, [control.dataset.mark]: control.checked}}, {checkFit: control.checked});
        if (issue) { settings.set(settingsKey(), {values: {}, issue}); renderInspector(); }
      } else if ('autoGap' in control.dataset) {
        settings.delete(`${contextPart().id}:schemes`);
        updatePart('Change Automatic Gap Computation', {backGap: control.checked ? null : automaticBackGap});
      } else if (control.name === 'manual' && control.form?.dataset.pfForm === 'schemes') {
        renderInspector();
      } else if (control.form?.dataset.pfForm === 'assignment') {
        const draft = currentDraft();
        draft[control.name] = control.value;
        if (control.name === 'documentId') draft.sourceId = '';
        renderInspector();
      } else if (control.type === 'file' && control.files[0]) {
        const file = control.files[0];
        try { importDocument(JSON.parse(await file.text())); }
        catch { contentMessage = 'Choose a Fold Proof document JSON file with ordered page images.'; renderInspector(); }
      }
    });
    inspector.addEventListener('submit', event => {
      event.preventDefault();
      const form = event.target;
      const name = form.dataset.pfForm;
      if (name === 'assignment') return;
      const values = name === 'schemes' ? gapValues(form) : Object.fromEntries(new FormData(form));
      const key = settingsKey();
      settings.delete(key);
      let issue;
      if (name === 'master') {
        const {width, height, bleed} = values;
        issue = width && height && bleed !== '' && Number(width) >= 1 && Number(height) >= 1 && Number(bleed) >= 0 ?
          updatePart('Edit Master Page', {trim: {width: Number(width), height: Number(height)}, bleed: Number(bleed)}, {checkFit: true}) : 'Enter positive trim dimensions and non-negative bleed.';
      } else if (name === 'schemes') {
        const backGap = values.manual ? Number(values.backGap) : null;
        issue = !values.manual || (values.backGap !== '' && Number.isFinite(backGap) && backGap >= 0) ?
          updatePart('Change Back Gap', {backGap}, {checkFit: true}) : 'Enter a non-negative Back Gap in millimetres.';
      } else issue = updatePart('Change Plate and Paper', {plateId: values.plateId, stockId: values.stockId}, {checkFit: true});
      if (issue) { settings.set(key, {values, issue}); renderInspector(); }
      else renderInspector();
    });

    function openFoldMenu(target) {
      const slot = target.closest('[data-slot]')?.dataset.slot;
      if (slot) selectSlot(Number(slot));
      const menu = graphic.querySelector('.pf-fold-menu');
      if (!menu) return;
      menu.hidden = false;
      focusKey(graphic, 'fold-context').focus();
    }

    graphic.addEventListener('contextmenu', event => {
      if (FP.context().view !== 'folding' || !event.target.closest('.pf-sheet-scroll')) return;
      event.preventDefault();
      openFoldMenu(event.target);
    });
    document.addEventListener('pointerdown', event => {
      const menu = graphic.querySelector('.pf-fold-menu:not([hidden])');
      if (menu && !menu.contains(event.target)) menu.hidden = true;
    });
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.target.closest?.('dialog[open], [role="dialog"]')) return;
      if (event.target.closest?.('.pf-fold-menu') && event.key === 'Escape') {
        event.preventDefault();
        event.target.closest('.pf-fold-menu').hidden = true;
        focusKey(graphic, 'open-fold').focus();
        return;
      }
      if (graphic.contains(event.target) && FP.context().view === 'folding' && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
        event.preventDefault();
        openFoldMenu(event.target);
        return;
      }
      if (event.key === 'Escape' && event.target.closest?.('.pf-assistant')) {
        event.preventDefault();
        closeAssignment(currentDraft());
      } else if (event.ctrlKey && !event.altKey && !event.shiftKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)
        && !event.target.closest?.('input, textarea, select, [contenteditable]') && ['press', 'folding'].includes(FP.context().view)
        && contextPart().kind === 'imposition') {
        event.preventDefault();
        setFace(event.key === 'ArrowRight' ? 'back' : 'front');
      }
    });

    FP.subscribe(({kind, context}) => {
      if (kind === 'save') return;
      if (kind === 'open' || kind === 'new') {
        assignments.clear(); settings.clear(); pressFaces.clear(); listFilter = ''; contentMessage = '';
      } else if (kind === 'context' && context.view !== previous.view) listFilter = '';
      if (kind === 'context' && (context.slot !== previous.slot || previous.view === 'pages')
        && context.partId === previous.partId && ['press', 'folding'].includes(context.view) && face() !== 'both') {
        const slot = slotAt(context.slot);
        if (slot) pressFaces.set(context.partId, slot.side);
      }
      previous = context;
      renderInspector();
      renderGraphic();
      renderList();
    });
    renderInspector();
    renderGraphic();
    renderList();
    return {openAssignment};
  }

  FP.production = {mount, pressGeometry, pressSVG};
})();
