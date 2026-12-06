'use strict';

window.SubtitleWorkflow = (() => {
  const files = window.SubtitleFiles;

  function element(tag, text = '', attributes = {}) {
    const node = document.createElement(tag);
    node.textContent = text;
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function group(tag, className, ...children) {
    const node = element(tag, '', { class: className });
    node.append(...children);
    return node;
  }

  function field(label, control) {
    return group('label', 'command-field', element('span', label), control);
  }

  function button(text, action, id) {
    const node = element('button', text, { type: 'button' });
    if (id) node.id = id;
    node.onclick = action;
    return node;
  }

  function select(id, options, value) {
    const node = element('select', '', { id });
    for (const [key, label] of Object.entries(options)) node.add(new Option(label, key));
    node.value = value;
    return node;
  }

  function filePicker(id, multiple = false) {
    const node = element('input', '', { id, type: 'file', accept: files.accept });
    node.multiple = multiple;
    return node;
  }

  function textarea(id, rows) {
    return element('textarea', '', { id, rows, spellcheck: 'false', autocomplete: 'off' });
  }

  function table(id, columns) {
    const node = element('table', '', { class: 'command-table', id });
    const head = node.createTHead().insertRow();
    for (const title of columns) head.append(element('th', title, { scope: 'col' }));
    const body = node.createTBody();
    return { region: node, body, row(values) {
      const row = body.insertRow();
      for (const value of values) row.insertCell().append(value);
      return row;
    } };
  }

  function openDialog(api, title, cancelLabel = 'Cancel') {
    const { dialog } = api;
    const form = dialog.querySelector('#commandForm');
    const body = dialog.querySelector('#commandBody');
    const confirm = dialog.querySelector('#confirmCommand');
    const heading = dialog.querySelector('#commandTitle');
    heading.textContent = title;
    dialog.setAttribute('aria-labelledby', heading.id);
    const content = group('div', 'command-content');
    const status = element('p', '', { id: 'commandStatus', class: 'command-status', role: 'status' });
    body.replaceChildren(content, status);
    const cancel = dialog.querySelector('#cancelCommand, [value="cancel"]') ?? button(cancelLabel, null, 'cancelCommand');
    if (!dialog.contains(cancel)) body.append(cancel);
    cancel.textContent = cancelLabel;
    cancel.type = 'button';
    confirm.type = 'submit';
    form.onkeydown = null;
    let allowCancel = () => true;
    let submit;
    const close = () => dialog.close('ok');
    function attemptCancel() {
      if (allowCancel()) dialog.close('cancel');
    }
    function onCancel(event) {
      event.preventDefault();
      attemptCancel();
    }
    cancel.onclick = attemptCancel;
    form.onsubmit = event => {
      event.preventDefault();
      if (event.submitter && event.submitter !== confirm) return attemptCancel();
      if (!confirm.disabled && !confirm.hidden) submit?.();
    };
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('close', () => dialog.removeEventListener('cancel', onCancel), { once: true });
    dialog.returnValue = '';
    return {
      content, confirm, form, close,
      current: () => dialog.open && content.isConnected,
      guardCancel(callback) { allowCancel = callback; },
      tell(text) { status.textContent = text; },
      action(label, callback) {
        submit = callback;
        confirm.textContent = label;
        confirm.hidden = !label;
        confirm.disabled = !callback;
      },
      show(target) { dialog.showModal(); target?.focus(); },
    };
  }

  const count = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  const sameCue = (a, b) => a.in === b.in && a.out === b.out && a.text === b.text;

  function sourceCues(original, baseline, parsed) {
    const matches = Array(parsed.length).fill(-1);
    const remaining = new Set(baseline.keys());
    function matchBy(key, identityOnly = false) {
      const groups = new Map();
      for (const index of remaining) {
        const value = key(baseline[index]);
        if (!groups.has(value)) groups.set(value, []);
        groups.get(value).push(index);
      }
      const positions = new Map();
      parsed.forEach((row, index) => {
        if (matches[index] !== -1) return;
        const value = key(row);
        const indices = groups.get(value);
        if (!indices) return;
        const position = positions.get(value) ?? 0;
        if (position === indices.length || (identityOnly && indices[position] !== index)) return;
        matches[index] = indices[position];
        remaining.delete(indices[position]);
        positions.set(value, position + 1);
      });
    }
    matchBy(row => JSON.stringify([row.in, row.out, row.text]));
    matchBy(row => `${row.in}:${row.out}`);
    matchBy(row => row.text, true);
    if (parsed.length === baseline.length) {
      matches.forEach((match, i) => {
        if (match === -1 && remaining.delete(i)) matches[i] = i;
      });
    }
    return parsed.map((row, i) => {
      const old = original[matches[i]], shown = baseline[matches[i]];
      if (!old) return { ...row, id: files.nextCueId() };
      if (sameCue(row, shown)) return old;
      return {
        ...old,
        in: row.in === shown.in ? old.in : row.in,
        out: row.out === shown.out ? old.out : row.out,
        text: row.text === shown.text ? old.text : row.text,
      };
    });
  }

  function sourceView(api) {
    const view = openDialog(api, 'Source view');
    const { cues, format, selected } = api.doc;
    let baseline;
    const editor = textarea('sourceText', 14);
    editor.classList.add('command-preview');
    try {
      editor.value = files.serialize(cues, format);
      baseline = files.parse(editor.value, format);
    } catch (error) {
      view.tell(`${error.message} Edit the cue in the grid or select a format that supports it.`);
      view.action('', null);
      view.show();
      return;
    }
    const initial = editor.value;
    const caret = element('small', '', { id: 'sourceCaret' });
    const discard = button('Discard source edits', view.close, 'discardSource');
    const keep = button('Keep editing', () => { recovery.hidden = true; updateStatus(); editor.focus(); });
    const recovery = group('div', 'command-actions', discard, keep);
    recovery.hidden = true;
    let timer;
    let parsed;
    let issue;
    function updateStatus() {
      const lineCount = editor.value.split('\n').length;
      view.tell(issue ?? (parsed ? `${count(lineCount, 'source line')} · ${count(parsed.length, 'subtitle')} · Valid ${files.formats[format]}.` : 'Checking source…'));
    }
    function position() {
      const prefix = editor.value.slice(0, editor.selectionStart);
      const start = prefix.split('\n');
      const selection = editor.value.slice(editor.selectionStart, editor.selectionEnd);
      caret.textContent = `Line ${start.length}, column ${start.at(-1).length + 1}${selection ? ` · Selected ${count(selection.length, 'character')} in ${count(selection.split('\n').length, 'line')}` : ''}`;
    }
    function parse() {
      clearTimeout(timer);
      try {
        parsed = files.parse(editor.value, format);
        issue = null;
      } catch (error) {
        parsed = null;
        issue = `Could not parse ${files.formats[format]}: ${error.message}`;
      }
      view.confirm.disabled = !parsed || editor.value === initial;
      updateStatus();
    }
    editor.oninput = () => {
      recovery.hidden = true;
      parsed = issue = null;
      view.confirm.disabled = true;
      clearTimeout(timer);
      timer = setTimeout(() => { if (view.current()) parse(); }, 150);
      position();
      updateStatus();
    };
    editor.onselect = editor.onkeyup = editor.onclick = position;
    function apply() {
      parse();
      if (!parsed || editor.value === initial) return;
      const next = sourceCues(cues, baseline, parsed);
      if (next.length !== cues.length || next.some((row, i) => row !== cues[i])) {
        const keepSelected = next.findIndex(row => row.id === cues[selected]?.id);
        api.apply(next, 'Source view', { selected: keepSelected >= 0 ? keepSelected : Math.min(Math.max(0, selected), next.length - 1) });
      }
      view.close();
    }
    editor.onkeydown = event => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      apply();
    };
    view.content.append(field(`${api.doc.name} — ${files.formats[format]}`, editor), caret, recovery);
    view.guardCancel(() => {
      if (editor.value === initial) return true;
      clearTimeout(timer);
      recovery.hidden = false;
      view.tell('Discard your source edits or keep editing. The subtitle has not changed.');
      keep.focus();
      return false;
    });
    view.action('Apply', apply);
    parse();
    position();
    view.show(editor);
  }

  function batchConvert(api) {
    const view = openDialog(api, 'Batch convert', 'Close');
    const picker = filePicker('batchFiles', true);
    const target = select('batchFormat', files.formats, 'srt');
    const trim = element('input', '', { id: 'batchTrim', type: 'checkbox' });
    const offset = element('input', '', { id: 'batchOffset', type: 'number', step: '.001', value: '0', required: '' });
    const list = table('batchResults', ['Input file', 'Result', 'Output']);
    const clear = button('Clear list', () => { entries.length = 0; list.body.replaceChildren(); reset(); });
    const entries = [];
    let running = false;
    function reset() {
      for (const { status, output } of entries) {
        status.textContent = 'Ready to convert';
        output.replaceChildren();
      }
      clear.disabled = view.confirm.disabled = !entries.length;
      view.tell(entries.length ? `${count(entries.length, 'file')} queued. Choose Convert to prepare downloads.` : 'Add local subtitle files to begin.');
    }
    function add(selected) {
      if (running || !selected.length) return;
      for (const file of selected) {
        const row = list.row([file.name, '', '']);
        entries.push({ file, status: row.cells[1], output: row.cells[2] });
      }
      reset();
    }
    picker.onchange = () => { add(picker.files); picker.value = ''; };
    target.onchange = trim.onchange = offset.oninput = reset;
    view.content.ondragover = event => {
      if (event.dataTransfer.types.includes('Files')) event.preventDefault();
    };
    view.content.ondrop = event => {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      add(event.dataTransfer.files);
    };
    view.action('Convert', async () => {
      if (!offset.reportValidity()) return;
      const delta = offset.valueAsNumber * api.fps;
      const format = target.value;
      const tidy = trim.checked;
      running = true;
      reset();
      for (const control of [view.confirm, picker, target, trim, offset, clear]) control.disabled = true;
      let successes = 0;
      for (const [index, { file, status, output }] of entries.entries()) {
        status.textContent = 'Converting…';
        try {
          const input = await files.read(file);
          if (!view.current()) return;
          const cues = delta || tidy ? input.cues.map(row => ({
            ...row, in: row.in + delta, out: row.out + delta,
            text: tidy ? row.text.split('\n').map(line => line.trim()).join('\n').trim() : row.text,
          })) : input.cues;
          const beforeStart = cues.findIndex(row => row.in < 0);
          if (beforeStart !== -1) throw new Error(`The offset puts cue #${beforeStart + 1} before zero.`);
          const doc = { ...input, cues };
          files.serialize(doc, format);
          status.textContent = `${count(cues.length, 'subtitle')} · Ready`;
          output.append(button('Download', () => {
            try { view.tell(`Download started: ${files.download(doc, format)}.`); }
            catch (error) { view.tell(error.message); }
          }));
          output.firstChild.setAttribute('aria-label', `Download converted ${file.name}`);
          successes++;
        } catch (error) {
          if (!view.current()) return;
          status.textContent = error.message;
        }
        view.tell(`${successes} ready · ${index + 1} of ${entries.length} processed.`);
      }
      running = false;
      for (const control of [view.confirm, picker, target, trim, offset, clear]) control.disabled = false;
      view.tell(`${count(successes, 'file')} ready to download · ${entries.length - successes} failed.`);
    });
    view.content.append(field('Add subtitle files', picker), group('div', 'command-actions', clear), list.region,
      field('Target format', target), field('Offset (seconds)', offset),
      group('label', 'command-check', trim, element('span', 'Trim whitespace at the beginning and end of subtitle lines')),
      element('small', 'Outputs download individually. The original files and the open document are not changed.'));
    reset();
    view.show(picker);
  }

  function translation(api) {
    const view = openDialog(api, 'Copy/paste translate');
    const cues = api.doc.cues;
    if (!cues.length) {
      view.tell('Add subtitles before preparing a translation.');
      view.action('', null);
      view.show();
      return;
    }
    const max = element('input', '', { id: 'translationBlockSize', type: 'number', min: '100', max: '500000', value: '5000', required: '' });
    const separator = select('translationSeparator', { marker: 'Marker (...) on its own line', block: 'Blank line', line: 'New line (one display line per cue)' }, 'marker');
    const source = textarea('translationSource', 6), draft = textarea('translationPaste', 6);
    const sourceField = field('Original block', source);
    source.readOnly = true;
    const review = table('translationReview', ['Cue', 'Original', 'Translation']);
    const hint = element('small', 'Keep the selected separator between translated cues. No text is sent to a service.');
    const position = element('p');
    const sourceText = row => row.text.replace(/<\/?(?:i|b|u|s|font)(?:\s[^>]*)?>/gi, '');
    const prepare = button('Prepare blocks', () => {
      if (!max.reportValidity()) return;
      const mode = separator.value;
      const join = mode === 'marker' ? '\n(...)\n' : mode === 'block' ? '\n\n' : '\n';
      const split = mode === 'marker' ? /\n[ \t]*\(\.\.\.\)[ \t]*\n/ : mode === 'block' ? /\n[ \t]*\n(?:[ \t]*\n)*/ : '\n';
      const encoded = cues.map(row => {
        const text = sourceText(row).trim();
        if (mode === 'line') return text.replace(/\s*\n\s*/g, ' ');
        if (mode === 'block') return text.replace(/\n[ \t]*\n+/g, '\n');
        return text;
      });
      const ambiguous = mode === 'marker' ? encoded.findIndex(text => /(?:^|\n)[ \t]*\(\.\.\.\)[ \t]*(?:\n|$)/.test(text)) : -1;
      if (ambiguous !== -1) return view.tell(`Cue #${ambiguous + 1} contains the marker. Choose another separator.`);
      const oversized = encoded.findIndex(text => text.length > max.valueAsNumber);
      if (oversized !== -1) return view.tell(`Cue #${oversized + 1} exceeds the block size. Increase the limit to keep it intact.`);
      blocks = [];
      let start = 0, size = 0;
      for (let i = 0; i < encoded.length; i++) {
        const length = encoded[i].length;
        if (i > start && size + join.length + length > max.valueAsNumber) {
          blocks.push(makeBlock(start, i));
          start = i;
          size = 0;
        }
        size += length + (i > start ? join.length : 0);
      }
      blocks.push(makeBlock(start, cues.length));
      function makeBlock(start, end) {
        return { start, end, source: encoded.slice(start, end).join(join), split, draft: '', translation: null };
      }
      work.hidden = false;
      visit(0);
    }, 'translationPrepare');
    const copy = button('Copy block', async () => {
      const current = blocks[index];
      try {
        await navigator.clipboard.writeText(current.source);
        if (view.current() && blocks[index] === current) view.tell('Original block copied. Paste the translated version below.');
      } catch {
        if (!view.current() || blocks[index] !== current) return;
        source.focus();
        source.select();
        view.tell('Original block selected. Press Ctrl+C or Command+C to copy it.');
      }
    }, 'translationCopy');
    const previous = button('Previous block', () => visit(index - 1), 'translationPrevious');
    const next = button('Next block', () => visit(index + 1), 'translationNext');
    const work = group('div', 'command-content', position, group('div', 'command-actions', previous, next, copy),
      group('div', 'command-compare', sourceField, field('Paste translation', draft)));
    let blocks = [];
    let index = 0;
    let translated;
    function visit(target) {
      index = target;
      const block = blocks[index];
      source.value = block.source;
      draft.value = block.draft;
      position.textContent = `Block ${index + 1} of ${blocks.length} · Cues ${block.start + 1}–${block.end}`;
      previous.disabled = index === 0;
      next.disabled = index === blocks.length - 1;
      validate();
    }
    function validate() {
      const block = blocks[index];
      const value = draft.value.replace(/\r\n?/g, '\n').trim();
      const parts = value ? value.split(block.split).map(text => text.trim()) : [];
      const expected = block.end - block.start;
      translated = parts.length === expected && parts.every(Boolean) ? parts : null;
      const accepted = blocks.filter(item => item.translation).length;
      if (accepted === blocks.length) view.action('Review all', () => showReview(true));
      else view.action('Review block', translated ? () => showReview(false) : null);
      review.region.hidden = true;
      review.body.replaceChildren();
      view.tell(!value ? `Paste ${count(expected, 'cue')} in the same order. ${accepted} of ${blocks.length} blocks accepted.`
        : translated ? `${count(expected, 'cue')} matched. ${accepted} of ${blocks.length} blocks accepted.`
        : `Expected ${count(expected, 'cue')}; found ${parts.length}. Keep every cue non-empty and check the separators.`);
    }
    function showReview(all) {
      review.body.replaceChildren();
      const block = blocks[index];
      const start = all ? 0 : block.start;
      const text = all ? blocks.flatMap(item => item.translation) : translated;
      text.forEach((line, i) => review.row([String(start + i + 1), captionCell(sourceText(cues[start + i])), captionCell(line)]));
      review.region.hidden = false;
      if (all) {
        view.tell('All blocks accepted. Apply replaces the text only; timing is not changed.');
        view.action('Apply translation', () => {
          const next = cues.map((row, i) => row.text === text[i] ? row : { ...row, text: text[i] });
          if (next.some((row, i) => row !== cues[i])) api.apply(next, 'Copy/paste translate');
          view.close();
        });
      } else {
        view.tell('Check this block against its originals. Accepting a block does not change the open subtitle.');
        view.action('Accept block', () => {
          block.translation = text;
          max.disabled = separator.disabled = prepare.disabled = true;
          const pending = blocks.findIndex((item, at) => at > index && !item.translation);
          visit(pending >= 0 ? pending : Math.max(0, blocks.findIndex(item => !item.translation)));
          draft.focus();
        });
      }
      review.region.focus();
    }
    review.region.tabIndex = -1;
    draft.oninput = () => {
      blocks[index].draft = draft.value;
      blocks[index].translation = null;
      validate();
    };
    max.oninput = separator.onchange = () => {
      work.hidden = review.region.hidden = true;
      view.action('Review block', null);
      view.tell('Choose Prepare blocks to use these settings.');
    };
    view.content.append(field('Max block size (characters)', max), field('Line separator', separator), hint,
      group('div', 'command-actions', prepare), work, review.region);
    work.hidden = review.region.hidden = true;
    view.action('Review block', null);
    prepare.click();
    view.show(work.hidden ? max : source);
  }

  function captionCell(text) {
    const content = element('span', text);
    content.style.whiteSpace = 'pre-wrap';
    return content;
  }

  function* alignedCues(current, reference, roundMs) {
    const key = cue => [cue.text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase(), `${roundMs(cue.in)}:${roundMs(cue.out)}`];
    const left = current.map(key), right = reference.map(key);
    const matches = (a, b) => (a[0] !== '' && a[0] === b[0]) || a[1] === b[1];
    function anchors(keys) {
      const map = new Map();
      for (const [i, [text, timing]] of keys.entries()) {
        for (const id of text ? [`text:${text}`, timing] : [timing]) {
          if (!map.has(id)) map.set(id, []);
          map.get(id).push(i);
        }
      }
      return map;
    }
    function findAtOrAfter(indices, from) {
      let lo = 0, hi = indices?.length ?? 0;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (indices[mid] < from) lo = mid + 1;
        else hi = mid;
      }
      return indices?.[lo] ?? Infinity;
    }
    const rightAnchors = anchors(right);
    let i = 0, j = 0;
    while (i < left.length && j < right.length) {
      if (matches(left[i], right[j])) {
        yield [i++, j++];
        continue;
      }
      let cost = Infinity, targetI = left.length, targetJ = right.length;
      for (let k = i; k < left.length && k - i < cost; k++) {
        const [text, timing] = left[k];
        const q = Math.min(findAtOrAfter(rightAnchors.get(`text:${text}`), j), findAtOrAfter(rightAnchors.get(timing), j));
        const distance = k - i + q - j;
        if (distance < cost) { cost = distance; targetI = k; targetJ = q; }
      }
      while (i < targetI && j < targetJ) yield [i++, j++];
      while (i < targetI) yield [i++, -1];
      while (j < targetJ) yield [-1, j++];
    }
    while (i < left.length) yield [i++, -1];
    while (j < right.length) yield [-1, j++];
  }

  function compareFiles(api) {
    const view = openDialog(api, 'Compare files', 'Close');
    const picker = filePicker('compareFile');
    const filter = element('input', '', { id: 'compareDifferences', type: 'checkbox', checked: '' });
    const heading = element('p');
    const list = table('compareResults', [`Current · ${api.doc.name}`, 'Comparison file', 'Difference']);
    const otherHeading = list.region.tHead.rows[0].cells[1];
    const previous = button('Previous difference', () => visit(-1), 'comparePrevious');
    const next = button('Next difference', () => visit(1), 'compareNext');
    let differences = [];
    let position = -1;
    let other;
    let request = 0;
    const rounded = frame => Math.round(frame * 1000 / api.fps);
    function display(row, index, delta) {
      if (!row) return '—';
      return group('div', 'command-result', element('small', `#${index + 1} · ${api.time(row.in)} → ${api.time(row.out)}${delta}`), element('br'), captionCell(row.text));
    }
    function visit(direction) {
      if (!differences.length) return;
      const start = position === -1 && direction < 0 ? 0 : position;
      position = (start + direction + differences.length) % differences.length;
      const row = differences[position];
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: 'nearest' });
      view.tell(`Difference ${position + 1} of ${differences.length} · ${row.cells[2].textContent}`);
    }
    const signed = n => `${n > 0 ? '+' : ''}${n} ms`;
    function render() {
      list.body.replaceChildren();
      differences = [];
      position = -1;
      list.region.hidden = filter.disabled = previous.disabled = next.disabled = !other;
      if (!other) return;
      const current = api.doc.cues;
      for (const [i, j] of alignedCues(current, other.cues, rounded)) {
        const left = current[i], right = other.cues[j];
        let reason = '', delta = '';
        if (!left || !right) reason = left ? 'Current only' : 'Comparison only';
        else {
          const from = rounded(right.in) - rounded(left.in), to = rounded(right.out) - rounded(left.out);
          const timing = from !== 0 || to !== 0;
          const text = left.text !== right.text;
          reason = timing && text ? 'Timing and text' : timing ? 'Timing' : text ? 'Text' : '';
          if (timing) delta = ` · Δ ${signed(from)} → ${signed(to)}`;
        }
        if (reason || !filter.checked) {
          const row = list.row([display(left, i, ''), display(right, j, delta), reason || 'Match']);
          if (reason) {
            row.tabIndex = -1;
            row.dataset.difference = !left || !right ? 'unpaired' : 'changed';
            row.addEventListener('focus', () => { position = differences.indexOf(row); });
            differences.push(row);
          }
        }
      }
      heading.textContent = `${count(current.length, 'current cue')} · ${count(other.cues.length, 'comparison cue')}`;
      previous.disabled = next.disabled = !differences.length;
      view.tell(differences.length ? `${count(differences.length, 'difference')}.` : 'No differences.');
    }
    async function compare(file) {
      const id = ++request;
      other = null;
      heading.textContent = '';
      render();
      view.tell(`Reading ${file.name}…`);
      try {
        const reference = await files.read(file);
        if (id !== request || !view.current()) return;
        other = reference;
        otherHeading.textContent = `Comparison · ${other.name}`;
        render();
      } catch (error) {
        if (id === request && view.current()) view.tell(error.message);
      }
    }
    picker.onchange = () => {
      const file = picker.files[0];
      picker.value = '';
      if (file) void compare(file);
    };
    view.content.ondragover = event => {
      if (event.dataTransfer.types.includes('Files')) event.preventDefault();
    };
    view.content.ondrop = event => {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      if (event.dataTransfer.files.length !== 1) return view.tell('Drop one reference subtitle at a time.');
      void compare(event.dataTransfer.files[0]);
    };
    filter.onchange = render;
    view.form.onkeydown = event => {
      if (event.key !== 'F8' || !differences.length) return;
      event.preventDefault();
      event.stopPropagation();
      visit(event.shiftKey ? -1 : 1);
    };
    view.content.append(field('Open comparison subtitle', picker),
      element('p', 'Aligns matching text or timing in order, then pairs changed cues within those gaps. Extra cues stay on their own side. Timing differences are shown in milliseconds.'),
      group('label', 'command-check', filter, element('span', 'Show differences only')),
      group('div', 'command-actions', previous, next), heading, list.region);
    view.tell('Choose a local subtitle to compare. Neither document will be edited.');
    view.action('', null);
    render();
    view.show(picker);
  }

  function preferences(api) {
    const view = openDialog(api, 'Settings');
    const settings = api.settings;
    if (!settings || !api.applySettings) {
      view.tell('Settings are unavailable for this workspace.');
      view.action('', null);
      view.show();
      return;
    }
    function number(key, label, step) {
      return field(label, element('input', '', { id: key, type: 'number', min: step, step, value: settings[key], required: '' }));
    }
    function check(key, label) {
      const input = element('input', '', { id: key, type: 'checkbox' });
      input.checked = settings[key];
      return group('label', 'command-check', input, element('span', label));
    }
    function section(title, ...children) {
      return group('fieldset', 'command-settings', element('legend', title), ...children);
    }
    const cps = number('maxCps', 'Maximum characters per second', '.1');
    const line = number('maxLine', 'Maximum characters per line', '1');
    const spell = check('spellcheck', 'Underline spelling issues in the text editor');
    const auto = check('autoSelect', 'Select the subtitle at the playhead');
    const wave = check('showWave', 'Show waveform');
    const control = label => label.querySelector('input');
    view.content.append(section('Reading limits', cps, line), section('Text editor', spell), section('Video and audio visualizer', auto, wave));
    view.action('Apply', () => {
      if (!control(cps).reportValidity() || !control(line).reportValidity()) return;
      try {
        api.applySettings({
          maxCps: control(cps).valueAsNumber, maxLine: control(line).valueAsNumber,
          autoSelect: control(auto).checked, showWave: control(wave).checked, spellcheck: control(spell).checked,
        });
        view.close();
      } catch (error) { view.tell(error.message); }
    });
    view.show(control(cps));
  }

  const actions = {
    'source-view': sourceView, 'batch-convert': batchConvert, 'copy-paste-translate': translation,
    'compare-files': compareFiles, preferences,
  };
  return Object.freeze({ run(command, api) {
    if (!Object.hasOwn(actions, command)) return false;
    if (!api.dialog.open) actions[command](api);
    return true;
  } });
})();
