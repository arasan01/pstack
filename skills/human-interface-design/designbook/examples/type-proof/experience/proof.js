(() => {
  'use strict';

  const app = window.TypeProof;
  const { model, commands } = app;
  const preferences = new Map();
  const checkedIn = story => story.checkedIn;
  const labelByAction = { export:'Export', print:'Print' };

  const proofStyles = `
    .tp-proof-document { box-sizing:border-box; color:#252924; color-scheme:light; }
    .tp-proof-document *, .tp-proof-document *::before, .tp-proof-document *::after { box-sizing:border-box; }
    .tp-proof-layout { display:grid; justify-items:center; gap:16px; width:max-content; min-width:100%; }
    .tp-proof-layout .tp-paper { margin:0; overflow:hidden; box-shadow:none; border:0; }
    .tp-proof-layout .tp-frame { border:0; outline:0; }
    .tp-proof-source { width:min(100%, 670px); margin-inline:auto; padding:26px clamp(16px, 5vw, 40px); background:#fffefb; font:15px/1.55 Georgia,serif; }
    .tp-proof-source-title { margin:0; font:700 25px/1.18 Georgia,serif; }
    .tp-proof-source-label { margin:4px 0 19px; color:#4f534a; font:12px/1.45 system-ui,sans-serif; }
    .tp-proof-story { margin:0 0 24px; }
    .tp-proof-story:last-child { margin-bottom:0; }
    .tp-proof-story-title { margin:0 0 6px; padding-top:9px; border-top:1px solid #a1a597; font:700 16px/1.32 system-ui,sans-serif; break-after:avoid; }
    .tp-proof-source-text { white-space:pre-wrap; overflow-wrap:anywhere; }
    .tp-proof-line { min-height:1.55em; break-inside:avoid; }
    .tp-proof-numbered .tp-proof-line { position:relative; padding-inline-start:3em; }
    .tp-proof-line-number { position:absolute; inset-inline-start:0; width:2.1em; color:#565d52; text-align:end; user-select:none; font:11px/2.1 system-ui,sans-serif; }
    .tp-proof-document ins { color:#153d29; text-decoration:underline; text-decoration-thickness:1px; }
    .tp-proof-document del { color:#79382b; text-decoration:line-through; }
    .tp-proof-note-ref { margin-inline:2px; color:#305477; font:700 10px/1.1 system-ui,sans-serif; }
    .tp-proof-notes { margin:8px 0 0; padding-inline-start:25px; font:12px/1.4 system-ui,sans-serif; color:#343a31; }
    .tp-proof-notes li { margin-bottom:3px; white-space:pre-wrap; overflow-wrap:anywhere; }
    @media print {
      .tp-proof-layout { display:block; min-width:0; width:auto; }
      .tp-proof-layout .tp-paper { margin:0 auto; break-inside:avoid; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
      .tp-proof-layout .tp-paper:not(:last-child) { break-after:page; }
      .tp-proof-source { width:auto; padding:0; background:#fff; }
    }
  `;
  const paperSize = (snapshot, view) => view === 'layout'
    ? `@page { size: 560px ${Math.max(...snapshot.pages.map(page => page.height))}px; margin:0; }`
    : '@page { margin: 14mm; }';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const stylesheet = el('style', '', proofStyles);
  const printSize = el('style');
  printSize.media = 'print';
  document.head.append(stylesheet, printSize);

  function numberedPages(value, pages) {
    const tokens = value.trim().split(/\s*,\s*/);
    const byNumber = new Map(pages.map(page => [page.number, page.id]));
    const numbers = new Set();
    for (const token of tokens) {
      const match = /^(\d{1,5})(?:\s*[-–]\s*(\d{1,5}))?$/.exec(token);
      if (!match) throw new Error('Enter page numbers or ranges, separated by commas (for example, 1, 3–5).');
      const first = Number(match[1]);
      const last = match[2] ? Number(match[2]) : first;
      if (!byNumber.has(first) || !byNumber.has(last)) throw new Error(`Page ${!byNumber.has(first) ? first : last} is not in this document.`);
      if (first > last) throw new Error('The end of a page range must follow its start.');
      for (let number = first; number <= last; number++) {
        if (!byNumber.has(number)) throw new Error(`Page ${number} is not in this document.`);
        numbers.add(number);
      }
    }
    return pages.filter(page => numbers.has(page.number)).map(page => page.id);
  }

  function annotations(revision, settings) {
    const events = [];
    if (settings.notes) {
      revision.notes.forEach((note, index) => events.push({ at:note.anchor.end, type:'note', index }));
    }
    if (settings.changes) {
      for (const change of revision.changes) {
        if (change.before) events.push({ at:change.start, type:'deletion', text:change.before });
        if (change.after) {
          events.push({ at:change.start, type:'insert' }, { at:change.start + change.after.length, type:'end' });
        }
      }
    }
    const order = { end:0, note:1, deletion:2, insert:3 };
    events.sort((a, b) => a.at - b.at || order[a.type] - order[b.type]);
    let index = 0;
    let inserted = false;
    const copy = (host, start, end) => {
      if (start === end) return;
      const text = revision.text.slice(start, end);
      host.append(inserted ? el('ins', '', text) : document.createTextNode(text));
    };
    return (host, start, end, last, composedLine = false) => {
      let cursor = start;
      const visibleEnd = composedLine && end > start && revision.text[end - 1] === '\n' ? end - 1 : end;
      while (index < events.length && (events[index].at < end || (last && events[index].at === end))) {
        const event = events[index++];
        const boundary = Math.min(event.at, visibleEnd);
        copy(host, cursor, boundary);
        cursor = boundary;
        if (event.type === 'insert' || event.type === 'end') inserted = event.type === 'insert';
        else if (event.type === 'deletion') host.append(el('del', '', event.text));
        else {
          const note = el('sup', 'tp-proof-note-ref', `[${event.index + 1}]`);
          note.setAttribute('aria-label', `Note ${event.index + 1}`);
          host.append(note);
        }
      }
      copy(host, cursor, visibleEnd);
    };
  }

  function sourceStory(story, settings) {
    const revision = checkedIn(story);
    const article = el('article', 'tp-proof-story');
    article.dataset.storyId = story.id;
    article.append(el('h2', 'tp-proof-story-title', story.title));
    const source = el('div', settings.numbers && settings.accurate ? 'tp-proof-source-text tp-proof-numbered' : 'tp-proof-source-text');
    const copy = annotations(revision, settings);
    if (settings.accurate) {
      // Use the same line boundaries as Layout, including the lines that do not fit its frame.
      const { lines } = app.layout.compose(story, revision);
      (lines.length ? lines : [{ start:0, end:0 }]).forEach(({ start, end }, index, rows) => {
        const row = el('div', 'tp-proof-line');
        if (settings.numbers) {
          const number = el('span', 'tp-proof-line-number', String(index + 1));
          number.setAttribute('aria-hidden', 'true');
          row.append(number);
        }
        copy(row, start, end, index === rows.length - 1, true);
        source.append(row);
      });
    } else {
      // The continuous source keeps every authored newline, including a final one.
      copy(source, 0, revision.text.length, true);
    }
    article.append(source);
    if (settings.notes && revision.notes.length) {
      const notes = el('ol', 'tp-proof-notes');
      notes.setAttribute('aria-label', 'Editorial notes');
      for (const note of revision.notes) {
        const item = el('li');
        item.append(el('strong', '', `${note.author}: `), document.createTextNode(note.text));
        notes.append(item);
      }
      article.append(notes);
    }
    return article;
  }

  function proofDocument(snapshot, settings) {
    const result = el('main', `tp-proof-document tp-proof-${settings.view === 'layout' ? 'layout' : 'source'}`);
    if (settings.view === 'layout') {
      for (const page of snapshot.pages) result.append(app.layout.renderPage(page, snapshot.stories, { revision:checkedIn, mode:'output' }));
    } else {
      result.append(el('h1', 'tp-proof-source-title', snapshot.title), el('p', 'tp-proof-source-label', 'Galley & Story · Checked-in copy'));
      for (const story of snapshot.stories) result.append(sourceStory(story, settings));
    }
    return result;
  }

  function portableProof(title, content, dimensions) {
    const html = document.implementation.createHTMLDocument(title);
    html.documentElement.lang = 'en';
    const charset = html.createElement('meta');
    charset.setAttribute('charset', 'utf-8');
    html.head.prepend(charset);
    const viewport = html.createElement('meta');
    viewport.name = 'viewport';
    viewport.content = 'width=device-width, initial-scale=1';
    html.head.append(viewport);
    const css = html.createElement('style');
    css.textContent = `${proofStyles}\n${dimensions}\nbody { margin:0; padding:16px; background:#e8e7e2; }\n@media print { body { padding:0; background:#fff; } }`;
    html.head.append(css);
    html.body.append(html.importNode(content, true));
    return `<!doctype html>\n${html.documentElement.outerHTML}\n`;
  }

  function select(id, choices) {
    const node = el('select');
    node.id = id;
    for (const [value, label] of choices) {
      const option = el('option', '', label);
      option.value = value;
      node.append(option);
    }
    return node;
  }

  function field(label, input) {
    const wrapper = el('label', 'tp-proof-field');
    wrapper.htmlFor = input.id;
    wrapper.append(el('span', '', label), input);
    return wrapper;
  }

  function checkbox(id, text) {
    const input = el('input');
    input.type = 'checkbox';
    input.id = id;
    const label = el('label', 'tp-proof-check');
    label.htmlFor = id;
    label.append(input, el('span', '', text));
    return { input, label };
  }

  function openProof(action) {
    const opened = model.activeDocument;
    if (!opened || !app.layout) return;
    const key = `${opened.id}:${action}`;
    const previous = preferences.get(key);
    const currentStoryId = model.activeStory?.id;
    const currentStoryTitle = model.activeStory?.title;
    const initialView = model.view === 'layout' ? 'layout' : 'source';
    const initialRange = String(opened.pages.find(page => page.id === model.context?.pageId)?.number ?? opened.pages[0]?.number ?? '');
    const origin = document.activeElement;
    const selection = window.getSelection();
    const range = selection?.rangeCount &&
      app.hosts.view.contains(selection.anchorNode) && app.hosts.view.contains(selection.focusNode)
      ? { anchor:selection.anchorNode, anchorOffset:selection.anchorOffset, focus:selection.focusNode, focusOffset:selection.focusOffset }
      : null;
    const dialog = el('dialog', 'tp-proof-dialog');
    dialog.id = 'type-proof-output';
    const title = el('h2', '', `${labelByAction[action]} Proof`);
    title.id = 'type-proof-output-title';
    dialog.setAttribute('aria-labelledby', title.id);
    dialog.dataset.action = action;
    const header = el('header', 'tp-proof-dialog-heading');
    header.append(title, el('span', '', opened.title));

    const form = el('form', 'tp-proof-settings');
    form.id = 'type-proof-output-settings';
    form.noValidate = true;
    const view = select('proof-view', [['layout','Layout'], ['source','Galley & Story']]);
    view.value = previous?.view ?? initialView;
    const pageScope = select('proof-page-scope', [['all','All pages'], ['range','Page range']]);
    pageScope.value = previous?.pageScope ?? 'all';
    const rangeInput = el('input');
    rangeInput.id = 'proof-page-range';
    rangeInput.type = 'text';
    rangeInput.value = previous?.range ?? initialRange;
    rangeInput.placeholder = 'e.g. 1, 3–5';
    rangeInput.spellcheck = false;
    rangeInput.autocomplete = 'off';
    rangeInput.setAttribute('aria-describedby', 'proof-range-hint proof-output-error');
    const rangeField = field('Pages', rangeInput);
    const rangeHint = el('p', 'tp-proof-muted', `Available: ${opened.pages.map(page => page.number).join(', ')}`);
    rangeHint.id = 'proof-range-hint';
    const layoutOptions = el('fieldset');
    layoutOptions.append(el('legend', '', 'Layout'), field('Page scope', pageScope), rangeField, rangeHint);

    const storyScope = select('proof-story-scope', [['all','All stories'], ['current','Current story']]);
    storyScope.value = previous?.storyScope ?? 'all';
    const accurate = checkbox('proof-accurate-lines', 'Match layout line endings');
    const numbers = checkbox('proof-line-numbers', 'Include line numbers');
    const notes = checkbox('proof-include-notes', 'Include inline notes');
    const changes = checkbox('proof-include-changes', 'Include tracked changes');
    accurate.input.checked = previous?.accurate ?? model.view === 'galley';
    numbers.input.checked = previous?.numbers ?? false;
    notes.input.checked = previous?.notes ?? false;
    changes.input.checked = previous?.changes ?? false;
    const sourceOptions = el('fieldset');
    sourceOptions.append(el('legend', '', 'Galley & Story'), field('Story scope', storyScope), accurate.label, numbers.label, notes.label, changes.label);
    const current = el('p', 'tp-proof-muted', currentStoryTitle ? `Current story: ${currentStoryTitle}` : 'No current story');
    sourceOptions.append(current);

    const error = el('p', 'tp-proof-error');
    error.id = 'proof-output-error';
    error.setAttribute('role', 'alert');
    const sourceNote = el('p', 'tp-proof-muted');
    form.append(field('View', view), layoutOptions, sourceOptions, sourceNote, error);
    const preview = el('section', 'tp-proof-preview');
    preview.id = 'proof-preview';
    preview.setAttribute('aria-label', 'Proof preview');
    preview.tabIndex = 0;
    const surfaces = el('div', 'tp-proof-surfaces');
    surfaces.append(form, preview);

    const footer = el('footer', 'tp-proof-dialog-footer');
    const summary = el('p', 'tp-proof-result');
    summary.id = 'proof-scope-summary';
    summary.setAttribute('role', 'status');
    const buttons = el('div', 'tp-proof-actions');
    const submit = el('button', 'tp-proof-primary', action === 'export' ? 'Export HTML' : 'Print…');
    submit.type = 'submit';
    submit.id = 'proof-confirm';
    submit.setAttribute('form', form.id);
    const cancel = el('button', '', 'Cancel');
    cancel.type = 'button';
    cancel.id = 'proof-cancel';
    cancel.addEventListener('click', () => dialog.close());
    buttons.append(cancel, submit);
    footer.append(summary, buttons);
    dialog.append(header, surfaces, footer);

    const printOutput = el('div');
    printOutput.id = 'type-proof-print-output';
    document.body.append(dialog, printOutput);
    let result;

    function readSettings() {
      return { view:view.value, pageScope:pageScope.value, range:rangeInput.value, storyScope:storyScope.value,
        accurate:accurate.input.checked, numbers:numbers.input.checked, notes:notes.input.checked, changes:changes.input.checked };
    }

    function refresh() {
      const settings = readSettings();
      const isLayout = settings.view === 'layout';
      const useRange = isLayout && settings.pageScope === 'range';
      layoutOptions.hidden = !isLayout;
      sourceOptions.hidden = isLayout;
      rangeField.hidden = rangeHint.hidden = !useRange;
      numbers.input.disabled = !settings.accurate;
      current.hidden = settings.storyScope !== 'current';
      sourceNote.textContent = isLayout ? 'Checked-in text only. Overset copy and editing marks are not printed.'
        : 'Checked-in text only, including any copy beyond the layout frame.';
      rangeInput.removeAttribute('aria-invalid');
      storyScope.removeAttribute('aria-invalid');
      error.textContent = '';
      const filters = {};
      if (useRange) {
        try { filters.pageIds = numberedPages(settings.range, opened.pages); }
        catch (problem) {
          error.textContent = problem.message;
          rangeInput.setAttribute('aria-invalid', 'true');
        }
      }
      if (!isLayout && settings.storyScope === 'current') filters.storyIds = currentStoryId ? [currentStoryId] : [];
      const snapshot = error.textContent ? null : model.snapshot(opened.id, filters);
      if (snapshot && !snapshot.stories.length) {
        error.textContent = isLayout ? 'No checked-in stories on those pages. Change the page scope.' : 'No checked-in story in this scope. Choose All stories.';
        (isLayout ? rangeInput : storyScope).setAttribute('aria-invalid', 'true');
      }
      if (!snapshot || error.textContent) {
        result = null;
        summary.textContent = 'No proof to output';
        preview.replaceChildren(el('p', 'tp-proof-empty', 'Select a valid scope to preview the proof.'));
        printOutput.replaceChildren();
        printSize.textContent = '';
        submit.disabled = true;
        return;
      }
      const content = proofDocument(snapshot, settings);
      const dimensions = paperSize(snapshot, settings.view);
      result = { settings, content, dimensions };
      preview.replaceChildren(content);
      printOutput.replaceChildren(content.cloneNode(true));
      printSize.textContent = dimensions;
      submit.disabled = false;
      const quantity = isLayout ? snapshot.pages.length : snapshot.stories.length;
      const count = isLayout ? quantity === 1 ? '1 page' : `${quantity} pages` : quantity === 1 ? '1 story' : `${quantity} stories`;
      summary.textContent = `${count} · ${action === 'export' ? 'Standalone HTML' : 'Browser print dialog'}`;
    }

    form.addEventListener('change', refresh);
    rangeInput.addEventListener('input', refresh);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!result) return;
      const { settings, content, dimensions } = result;
      preferences.set(key, settings);
      if (action === 'print') {
        window.print();
        return;
      }
      const basename = opened.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'document';
      const filename = `${basename}-${settings.view === 'layout' ? 'layout' : 'galley-story'}-proof.html`;
      app.download(filename, portableProof(`${opened.title} — Type Proof`, content, dimensions), 'text/html;charset=utf-8');
      dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      printOutput.remove();
      printSize.textContent = '';
      if (range?.anchor.isConnected && range.focus.isConnected) {
        selection.setBaseAndExtent(range.anchor, range.anchorOffset, range.focus, range.focusOffset);
      }
      origin?.focus({ preventScroll:true });
    }, { once:true });
    if (action === 'print') {
      const printHelp = el('p', 'tp-proof-muted', 'Choose a printer or Save as PDF in the browser. This is not Adobe PDF export.');
      form.append(printHelp);
    }
    refresh();
    dialog.showModal();
    view.focus({ preventScroll:true });
  }

  commands.register('file.export', { menu:'File', label:'Export…', enabled:() => !!model.activeDocument, run:() => openProof('export') });
  commands.register('file.print', { menu:'File', label:'Print…', shortcut:'Mod+P', enabled:() => !!model.activeDocument, run:() => openProof('print') });
})();
