'use strict';

(() => {
  const workspace = window.PagesWorkspace;
  const settings = new Map();
  const dialog = document.createElement('dialog');
  dialog.id = 'print-dialog';
  dialog.className = 'output-dialog';
  dialog.setAttribute('aria-labelledby', 'output-title');
  dialog.innerHTML = `
    <header class="output-heading"><h2 id="output-title"></h2><span data-document-name></span></header>
    <div class="output-layout">
      <div class="output-preview-pane">
        <div class="output-preview-tools">
          <span>Preview</span>
          <button type="button" data-preview-zoom aria-pressed="false" aria-controls="output-preview" aria-label="Magnify preview to 200%">200%</button>
        </div>
        <section id="output-preview" class="output-preview" aria-label="Page preview" tabindex="0"></section>
      </div>
      <form class="output-controls" novalidate>
        <fieldset class="output-medium">
          <legend>Destination</legend>
          <p data-browser-destination>Browser print dialog</p>
          <label data-format>Format <select name="format">
            <option value="pdf">PDF via browser</option>
            <option value="html">HTML Proof</option>
          </select></label>
          <p data-destination-hint class="output-hint"></p>
        </fieldset>
        <fieldset data-page-scope>
          <legend>Pages</legend>
          <label><input type="radio" name="scope" value="all"> <span data-all-pages></span></label>
          <div class="output-range">
            <label><input type="radio" name="scope" value="range"> Range</label>
            <label>From <input type="number" name="from" min="1" step="1" aria-label="First page"></label>
            <label>to <input type="number" name="to" min="1" step="1" aria-label="Last page"></label>
          </div>
          <label><input type="radio" name="scope" value="selection"> Selection</label>
        </fieldset>
        <fieldset>
          <legend>Pages Options</legend>
          <label><input type="checkbox" name="comments"> Include comments</label>
          <label data-revisions><input type="checkbox" name="revisions"> Include tracked changes</label>
          <label><input type="checkbox" name="backgrounds" checked> Include page backgrounds</label>
        </fieldset>
        <p class="output-summary" role="status"></p>
        <footer class="sheet-actions output-actions">
          <button type="button" data-cancel>Cancel</button>
          <button type="submit" class="accent"></button>
        </footer>
      </form>
    </div>`;
  const printRoot = document.createElement('main');
  printRoot.id = 'print-output';
  const pageRule = document.createElement('style');
  pageRule.media = 'print';
  document.head.append(pageRule);
  document.body.append(dialog, printRoot);

  const get = selector => dialog.querySelector(selector);
  const preview = get('.output-preview');
  const zoom = get('[data-preview-zoom]');
  const form = get('form');
  const controls = form.elements;
  const submit = get('[type=submit]');
  const summary = get('.output-summary');
  const pageScope = get('[data-page-scope]');
  const scale = 96 / PagesLayout.units;
  let sheet;
  let returningFromPrint = false;

  function wantedPages({snapshot, options}) {
    if (options.scope === 'all') return snapshot.pages;
    if (options.scope === 'selection') return snapshot.pages.filter(({page}) => options.selected.has(page.id));
    const from = Number(options.from), to = Number(options.to);
    return Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from && to <= snapshot.pageCount
      ? snapshot.pages.slice(from - 1, to) : [];
  }

  function paper(snapshot, entry, options) {
    const article = workspace.renderPaper(snapshot.document, entry.page, 'proof', options.comments ? entry.comments : [], options.revisions);
    if (!options.backgrounds) article.style.setProperty('background', 'transparent', 'important');
    article.dataset.pageNumber = entry.page.number;
    return article;
  }

  function printSurface(state) {
    const pages = wantedPages(state);
    document.body.classList.add('output-printing');
    if (!pages.length) {
      printRoot.replaceChildren();
      pageRule.textContent = '';
      return;
    }
    const {width, height} = pages[0].page.geometry;
    pageRule.textContent = `@page { size: ${width}in ${height}in; margin: 0; }`;
    printRoot.style.setProperty('--output-print-scale', scale);
    printRoot.style.setProperty('--output-print-width', `${width}in`);
    printRoot.style.setProperty('--output-print-height', `${height}in`);
    printRoot.replaceChildren(...pages.map(entry => {
      const wrapper = document.createElement('section');
      wrapper.className = 'output-print-sheet';
      wrapper.append(paper(state.snapshot, entry, state.options));
      return wrapper;
    }));
  }

  window.addEventListener('beforeprint', () => {
    if (dialog.open) printSurface(sheet);
    else if (workspace.active()) printSurface({snapshot: workspace.output(), options: {scope: 'all', backgrounds: true}});
  });
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('output-printing');
    printRoot.replaceChildren();
    pageRule.textContent = '';
    if (returningFromPrint && dialog.open) dialog.close();
    returningFromPrint = false;
  });

  function refreshSummary() {
    const {snapshot, options} = sheet;
    const count = wantedPages(sheet).length;
    submit.disabled = !count;
    if (!count) summary.textContent = options.scope === 'selection'
      ? 'Select at least one page in the preview.' : `Enter a page range from 1 to ${snapshot.pageCount}.`;
    else {
      const {name, orientation} = snapshot.pages[0].page.geometry;
      summary.textContent = `${count} ${count === 1 ? 'page' : 'pages'} · ${name}, ${orientation}`;
    }
  }

  function refreshPreview() {
    const {snapshot, options} = sheet;
    const selecting = options.scope === 'selection';
    controls.from.disabled = controls.to.disabled = options.scope !== 'range';
    const pages = selecting ? snapshot.pages : wantedPages(sheet);
    zoom.disabled = !pages.length;
    preview.replaceChildren(...pages.map(entry => {
      const {page} = entry;
      const figure = document.createElement('figure');
      const frame = document.createElement('div');
      frame.className = 'output-stock';
      const article = paper(snapshot, entry, options);
      frame.style.setProperty('--paper-width', article.style.getPropertyValue('--paper-width'));
      frame.style.setProperty('--paper-height', article.style.getPropertyValue('--paper-height'));
      frame.append(article);
      const caption = document.createElement('figcaption');
      const name = `Page ${page.number} of ${snapshot.pageCount}`;
      if (selecting) {
        const label = document.createElement('label');
        const include = document.createElement('input');
        include.type = 'checkbox';
        include.checked = options.selected.has(page.id);
        include.setAttribute('aria-label', `Include ${name.toLowerCase()}`);
        figure.classList.toggle('excluded', !include.checked);
        include.onchange = () => {
          if (include.checked) options.selected.add(page.id);
          else options.selected.delete(page.id);
          figure.classList.toggle('excluded', !include.checked);
          refreshSummary();
        };
        label.append(include, name);
        caption.append(label);
      } else caption.textContent = name;
      figure.append(frame, caption);
      return figure;
    }));
    refreshSummary();
  }

  zoom.onclick = () => {
    const top = preview.getBoundingClientRect().top;
    let stock, before;
    for (const frame of preview.querySelectorAll(':scope > figure > .output-stock')) {
      stock = frame;
      before = frame.getBoundingClientRect();
      if (before.bottom > top) break;
    }
    const offset = top - before.top;
    const magnified = preview.classList.toggle('is-magnified');
    zoom.setAttribute('aria-pressed', String(magnified));
    const after = stock.getBoundingClientRect();
    preview.scrollTo(0, preview.scrollTop + after.top - top + (offset > 0 ? offset * after.height / before.height : offset));
  };

  function refreshDestination() {
    const {exporting} = sheet;
    const html = exporting && controls.format.value === 'html';
    get('#output-title').textContent = exporting ? 'Export a Copy' : 'Print';
    get('[data-browser-destination]').hidden = exporting;
    get('[data-format]').hidden = !exporting;
    get('[data-destination-hint]').textContent = html
      ? 'Downloads a standalone HTML file with styled pages.'
      : exporting ? 'Choose Save as PDF in the browser print dialog. The browser controls the file name and location.'
      : 'Choose the printer, copies, or Save as PDF in the browser dialog.';
    submit.textContent = html ? 'Download HTML' : exporting ? 'Open Print Dialog…' : 'Print…';
    pageScope.hidden = exporting;
  }

  // Resolve author styles at document scale, not from the fitted view or print sheet.
  const presentation = /^(?:(?:align|justify|place|flex|grid|border|padding|margin|outline|font|text|background|overflow|object|list-style|column|stroke|fill)(?:-|$)|(?:display|position|top|right|bottom|left|z-index|(?:min-|max-)?(?:width|height)|box-sizing|box-shadow|gap|row-gap|color|letter-spacing|word-spacing|word-break|white-space|line-height|vertical-align|visibility|opacity|float|clear|shape-outside|shape-margin|table-layout|empty-cells|caption-side|rotate|translate|scale|transform|transform-origin|paint-order|vector-effect|clip-path|aspect-ratio|dominant-baseline|direction|writing-mode|unicode-bidi)$)/;

  function copyPresentation(style, target) {
    for (let i = 0; i < style.length; i++) {
      const name = style[i];
      if (presentation.test(name)) target.setProperty(name, style.getPropertyValue(name));
    }
  }

  function freezePaper(proof, source, style) {
    const article = proof.importNode(source, true);
    let stripe;
    let revision = 0;
    const visit = (from, to) => {
      copyPresentation(getComputedStyle(from), to.style);
      if (from.matches('.passage-wrap:has([data-review-change])')) {
        const cue = getComputedStyle(from, '::before');
        if (cue.content !== 'none') {
          stripe ??= proof.createElement('span').style;
          stripe.cssText = '';
          copyPresentation(cue, stripe);
          stripe.setProperty('content', cue.content);
          to.dataset.proofRevision = String(revision++);
          style.append(`\narticle[data-page-number="${source.dataset.pageNumber}"] [data-proof-revision="${to.dataset.proofRevision}"]::before { ${stripe.cssText} }`);
        }
      }
      for (let i = 0; i < from.children.length; i++) visit(from.children[i], to.children[i]);
    };
    visit(source, article);
    return article;
  }

  function downloadProof() {
    const {snapshot, options} = sheet;
    const page = snapshot.pages[0].page;
    const proof = document.implementation.createHTMLDocument(snapshot.document.title);
    proof.documentElement.lang = 'en';
    const charset = proof.createElement('meta');
    charset.setAttribute('charset', 'utf-8');
    const style = proof.createElement('style');
    style.textContent = `
      body { margin: 0; background: #dedee2; }
      .proof-sheet { width: max-content; margin: 20px auto; background: white; box-shadow: 0 1px 5px #20202829; }
      .proof-sheet > article { box-shadow: none !important; }
      @page { size: ${page.geometry.width}in ${page.geometry.height}in; margin: 0; }
      @media print {
        body { background: none; }
        .proof-sheet { margin: 0; box-shadow: none; background: none; break-inside: avoid; break-after: page; width: ${page.geometry.width}in; height: calc(${page.geometry.height}in - .25px); }
        .proof-sheet:last-child { break-after: auto; }
        .proof-sheet > article { zoom: ${scale}; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      }`;
    proof.head.prepend(charset);
    proof.head.append(style);
    const main = proof.createElement('main');
    main.setAttribute('aria-label', `Proof of ${snapshot.document.title}`);
    main.dataset.pageCount = snapshot.pageCount;
    const measurement = document.createElement('div');
    measurement.className = 'output-measure';
    measurement.setAttribute('aria-hidden', 'true');
    document.body.append(measurement);
    try {
      for (const entry of wantedPages(sheet)) {
        const source = paper(snapshot, entry, options);
        const wrapper = proof.createElement('section');
        wrapper.className = 'proof-sheet';
        measurement.replaceChildren(source);
        wrapper.append(freezePaper(proof, source, style));
        main.append(wrapper);
      }
    } finally {
      measurement.remove();
    }
    proof.body.append(main);
    const blob = new Blob(['<!doctype html>\n', proof.documentElement.outerHTML], {type: 'text/html;charset=utf-8'});
    const anchor = document.createElement('a');
    const url = URL.createObjectURL(blob);
    const basename = snapshot.document.title.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || 'Untitled';
    anchor.href = url;
    anchor.download = `${basename} - Proof.html`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    dialog.close();
  }

  function open(kind) {
    if (!workspace.active() || document.querySelector('dialog[open]')) return false;
    const snapshot = workspace.output({comments: true});
    if (!snapshot.pageCount) return false;
    const exporting = kind !== 'print';
    const id = snapshot.document.id;
    const defaults = {scope: 'all', from: '1', to: String(snapshot.pageCount), selected: new Set(), comments: false, revisions: false, backgrounds: true};
    const options = exporting ? defaults : settings.get(id) ?? defaults;
    if (!exporting) settings.set(id, options);
    sheet = {snapshot, exporting, options};
    get('[data-document-name]').textContent = snapshot.document.title;
    controls.format.value = kind === 'html' ? 'html' : 'pdf';
    controls.scope.value = options.scope;
    controls.from.max = controls.to.max = snapshot.pageCount;
    controls.from.value = options.from;
    controls.to.value = options.to;
    controls.comments.checked = options.comments;
    controls.revisions.disabled = !snapshot.document.changes.length;
    controls.revisions.checked = options.revisions && !controls.revisions.disabled;
    get('[data-revisions]').hidden = controls.revisions.disabled;
    controls.backgrounds.checked = options.backgrounds;
    get('[data-all-pages]').textContent = `All ${snapshot.pageCount} ${snapshot.pageCount === 1 ? 'Page' : 'Pages'}`;
    refreshDestination();
    preview.classList.remove('is-magnified');
    zoom.setAttribute('aria-pressed', 'false');
    refreshPreview();
    preview.scrollTo(0, 0);
    form.scrollTop = 0;
    workspace.showLibraryDialog(dialog);
    (exporting ? controls.format : get('input[name=scope]:checked')).focus({preventScroll: true});
    return true;
  }

  form.oninput = event => {
    if (event.target === controls.format) { refreshDestination(); return; }
    Object.assign(sheet.options, {scope: sheet.exporting ? 'all' : controls.scope.value, from: controls.from.value,
      to: controls.to.value, comments: controls.comments.checked, revisions: controls.revisions.checked, backgrounds: controls.backgrounds.checked});
    refreshPreview();
  };
  function launchPrint() {
    returningFromPrint = true;
    window.print();
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (sheet.exporting && controls.format.value === 'html') downloadProof();
    else launchPrint();
  };
  dialog.addEventListener('keydown', event => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== 'p') return;
    event.preventDefault();
    if (!submit.disabled && (!sheet.exporting || controls.format.value === 'pdf')) launchPrint();
  });
  get('[data-cancel]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    returningFromPrint = false;
    const sameOwner = workspace.active()?.id === sheet.snapshot.document.id;
    sheet = null;
    preview.replaceChildren();
    if (sameOwner && !document.querySelector('dialog[open]')) workspace.focusEditor();
  });

  const openExport = (format = 'pdf') => {
    if (format !== 'pdf' && format !== 'html') throw new RangeError(`Unknown output format: ${format}`);
    return open(format);
  };
  window.PagesOutput = Object.freeze({openPrint: () => open('print'), openExport});
  window.PagesLibrary.registerFileCommand('output', {label: 'Print…', shortcut: '⌘P', run: window.PagesOutput.openPrint});
  window.PagesLibrary.registerFileCommand('export', {label: 'PDF…', run: () => openExport('pdf')});
  window.PagesLibrary.registerFileCommand('export', {label: 'HTML Proof…', run: () => openExport('html')});
})();
