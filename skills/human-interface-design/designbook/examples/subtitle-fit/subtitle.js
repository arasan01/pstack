'use strict';

(() => {
  const files = window.SubtitleFiles;
  const $ = id => document.getElementById(id);
  const bind = (id, event, action) => $(id)?.addEventListener(event, action);
  const fieldIds = ['show', 'duration', 'text'];
  const wave = $('waveform');
  const edges = [$('startEdge'), $('endEdge')];
  const fileVideo = $('fileVideo');
  const makePicture = makeFramePainter($('video'));
  const mediaPeaks = new WeakMap();
  let doc = files.active;
  let drag, playing, animation, displayedMedia, pictureFrame;
  let nativeView;
  let waveGesture, markedRange, suppressWaveClick = false;
  let draftMessage = '';
  let rowViews = new Map();
  let displayedCues;

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const seconds = ticks => ticks / fps;
  const millis = ticks => Math.round(seconds(ticks) * 1000);
  const duration = ticks => (millis(ticks) / 1000).toFixed(3).replace('.', ',');
  const digits = (n, width = 2) => String(n).padStart(width, '0');
  function time(ticks) {
    const ms = millis(ticks);
    const s = Math.floor(ms / 1000);
    return `${digits(Math.floor(s / 3600))}:${digits(Math.floor(s / 60) % 60)}:${digits(s % 60)},${digits(ms % 1000, 3)}`;
  }
  function parseTime(value) {
    const part = /^(\d+):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(value.trim());
    if (!part) return NaN;
    const [, h, m, s, ms] = part.map(Number);
    return (h * 3600 + m * 60 + s + ms / 1000) * fps;
  }
  const note = text => { $('note').textContent = text; };
  const activeCue = () => doc.cues[doc.selected];
  const maxFrame = () => (doc.media?.frames ?? timelineEnd()) - 1;
  function timelineEnd() {
    const minimum = doc.media?.frames ?? fps * 5;
    return doc.cues.reduce((largest, cue) => Math.max(largest, Math.ceil(cue.out) + (doc.media ? 0 : fps)), minimum);
  }
  function projected(cue) {
    if (cue.id === drag?.id) return {...cue, [drag.key]: drag.value};
    if (cue.id === waveGesture?.id && waveGesture.moved) {
      return {...cue, in: cue.in + waveGesture.delta, out: cue.out + waveGesture.delta};
    }
    return cue;
  }
  function cueAt(frame) {
    return doc.cues.findIndex(cue => {
      const q = projected(cue);
      return frame >= q.in && frame < q.out;
    });
  }
  function displayText(text) {
    return text.replace(/<\/?(?:i|b|u|s|font)\b[^>]*>|\{\\[^}]*\}/gi, '');
  }
  function renderCaption(text) {
    const node = $('caption');
    if (node.dataset.subtitle === text) return;
    node.dataset.subtitle = text;
    node.replaceChildren();
    const stack = [node];
    for (const token of text.replace(/\{\\[^}]*\}/g, '').split(/(<\/?(?:i|b|u|s|font)\b[^>]*>)/gi)) {
      const tag = /^<(\/?)(i|b|u|s|font)\b[^>]*>$/i.exec(token);
      if (!tag) { stack.at(-1).append(token); continue; }
      const name = tag[2].toLowerCase();
      if (tag[1]) { if (stack.at(-1).dataset.format === name) stack.pop(); continue; }
      const child = document.createElement(name === 'font' ? 'span' : name);
      child.dataset.format = name;
      const color = /\bcolor\s*=\s*["']?(#[0-9a-f]{6})\b/i.exec(token);
      if (name === 'font' && color) child.style.color = color[1];
      stack.at(-1).append(child);
      stack.push(child);
    }
  }

  function bounds(i, key) {
    const {cues, media} = doc;
    const cue = cues[i];
    if (key === 'in') return [Math.min(cue.in, cues[i - 1]?.out ?? 0), cue.out - Math.min(1, cue.out - cue.in)];
    return [cue.in + Math.min(1, cue.out - cue.in), Math.max(cue.out, cues[i + 1]?.in ?? media?.frames ?? timelineEnd())];
  }
  function editedCue(i, edits) {
    return doc.cues.map((q, j) => j === i ? {...q, ...edits} : q);
  }

  // Committed ranges are immutable snapshots. Held trims and drafts never enter the history or exporters.
  const snapshot = () => ({cues: doc.cues, selected: doc.selected, frame: doc.frame});
  function commit(cues, label, state = {}) {
    const selected = state.selected ?? (cues.some(q => q.id === activeCue()?.id)
      ? cues.findIndex(q => q.id === activeCue().id) : doc.selected);
    doc.history.push({label, focus: state.focus, before: snapshot()});
    doc.redo.length = 0;
    restore({cues: cues.map(q => q.id ? q : {...q, id: files.nextCueId()}), selected, frame: state.frame ?? doc.frame});
    doc.history.at(-1).after = snapshot();
    note(label);
  }
  function restore(state) {
    doc.cues = state.cues;
    doc.selected = clamp(state.selected, doc.cues.length ? 0 : -1, doc.cues.length - 1);
    doc.frame = clamp(state.frame, 0, maxFrame());
    draftMessage = '';
    syncVideoFrame();
    render();
    drawWave();
  }
  function navigateHistory(redo) {
    if (drag) { finishEdge(true); return; }
    if (waveGesture || markedRange) { cancelWave(); return; }
    const from = redo ? doc.redo : doc.history;
    const entry = from.pop();
    if (!entry) return;
    const focus = document.activeElement;
    stop();
    (redo ? doc.history : doc.redo).push(entry);
    restore(redo ? entry.after : entry.before);
    note(`${redo ? 'Redid' : 'Undid'} ${entry.label}`);
    if (entry.focus && activeCue() && doc.wave) $(entry.focus).focus();
    else if (focus.disabled || (document.querySelector('.menu')?.contains(focus) && !focus.matches('summary'))) {
      (rowViews.get(activeCue()?.id)?.button ?? $('seek')).focus();
    }
  }

  function rememberFocus(el = document.activeElement) {
    const id = activeCue()?.id;
    if (!id || !fieldIds.includes(el?.id)) return;
    doc.focus.set(id, {field: el.id, start: el.selectionStart, end: el.selectionEnd, direction: el.selectionDirection});
  }
  function focusField(defaultField, start, end) {
    const id = activeCue()?.id;
    if (!id) return;
    const saved = doc.focus.get(id);
    const field = defaultField ?? saved?.field;
    if (!field) return;
    const el = $(field);
    el.focus({preventScroll: true});
    if (start !== undefined) el.setSelectionRange(start, end ?? start);
    else if (saved?.field === field && saved.start !== null) el.setSelectionRange(saved.start, saved.end, saved.direction);
  }
  function choose(i, restoreFocus = false) {
    if (drag || !doc.cues[i]) return;
    if (i !== doc.selected) {
      rememberFocus();
      doc.selected = i;
      draftMessage = '';
      render();
    }
    if (restoreFocus && doc.drafts.has(activeCue().id)) focusField();
  }
  function fieldValues(cue) {
    return cue ? {show: time(cue.in), duration: duration(cue.out - cue.in), text: cue.text} : {show: '', duration: '', text: ''};
  }
  function updateDraft(el, value = el.value) {
    const q = activeCue();
    if (!q) return;
    const draft = doc.drafts.get(q.id) ?? {};
    if (value === fieldValues(q)[el.id]) delete draft[el.id];
    else draft[el.id] = value;
    if (Object.keys(draft).length) doc.drafts.set(q.id, draft);
    else doc.drafts.delete(q.id);
    draftMessage = '';
    rememberFocus(el);
    renderFields();
    renderRows();
  }
  function cancelDraft() {
    if (!doc.drafts.delete(activeCue()?.id)) return;
    const fromButton = document.activeElement === $('discard');
    draftMessage = '';
    note('Draft discarded.');
    render();
    if (fromButton) focusField(doc.focus.get(activeCue().id)?.field ?? 'text');
  }
  function applyDraft() {
    const q = activeCue();
    const draft = doc.drafts.get(q?.id);
    if (!draft || drag) return;
    const fromButton = document.activeElement === $('apply');
    const start = draft.show === undefined ? q.in : parseTime(draft.show);
    const text = draft.text ?? q.text;
    const length = draft.duration === undefined ? q.out - q.in : Number(draft.duration.replace(',', '.')) * fps;
    const out = draft.show === undefined && draft.duration === undefined ? q.out : start + length;
    const previous = doc.cues[doc.selected - 1];
    const next = doc.cues[doc.selected + 1];
    const reject = (field, message) => {
      draftMessage = message;
      renderFields();
      $(field).setAttribute('aria-invalid', 'true');
      $(field).focus();
    };
    if (!displayText(text).trim()) return reject('text', 'Text cannot be blank.');
    if (!Number.isFinite(start) || start < 0) return reject('show', 'Use hh:mm:ss,mmm for Show.');
    if (!Number.isFinite(length) || length <= 0) return reject('duration', 'Enter a duration greater than zero.');
    if (draft.show !== undefined && previous && start < Math.min(previous.out, q.in) - 1e-7) return reject('show', 'Show would overlap the previous subtitle.');
    const ceiling = Math.max(q.out, next?.in ?? doc.media?.frames ?? Infinity);
    if (out - ceiling > 1e-7) return reject('duration', 'The subtitle would extend beyond the next cue or the video.');
    stop();
    doc.drafts.delete(q.id);
    commit(editedCue(doc.selected, {in: start, out, text}), `Cue ${doc.selected + 1} edit`);
    if (fromButton) focusField(doc.focus.get(q.id)?.field ?? 'text');
  }
  for (const id of fieldIds) {
    const el = $(id);
    el.addEventListener('focus', stop);
    for (const event of ['blur', 'select', 'keyup', 'pointerup']) el.addEventListener(event, () => rememberFocus(el));
    el.addEventListener('input', () => updateDraft(el));
  }

  function control(id, enabled) { const el = $(id); if (el) el.disabled = !enabled; }
  function visible(id, show) { const el = $(id); if (el) el.hidden = !show; }
  function label(id, value) { const el = $(id); if (el) el.textContent = value; }
  function renderFields() {
    const q = activeCue();
    const draft = doc.drafts.get(q?.id);
    const fields = {...fieldValues(q && projected(q)), ...draft};
    for (const id of fieldIds) {
      const el = $(id);
      el.disabled = !q;
      el.removeAttribute('aria-invalid');
      if (el.value !== fields[id]) el.value = fields[id];
    }
    const {text} = fields;
    const length = Number(fields.duration.replace(',', '.'));
    const chars = displayText(text).length;
    const cps = q && length > 0 ? chars / length : null;
    const longest = text.split('\n').reduce((n, line) => Math.max(n, displayText(line).length), 0);
    label('cps', `Chars/second: ${cps?.toFixed(1) ?? '—'}${cps > (doc.maxCps ?? 20) ? ' · over limit' : ''}`);
    label('length', `Line length: ${longest}${longest > (doc.maxLine ?? 42) ? ' · over limit' : ''}`);
    label('total', `Total chars: ${chars}`);
    $('text').spellcheck = doc.spellcheck ?? false;
    label('draftStatus', draftMessage || (draft ? 'Unapplied changes' : ''));
    control('apply', Boolean(draft));
    control('discard', Boolean(draft));
    for (const button of document.querySelectorAll('[data-adjust]')) button.disabled = !q;
  }
  function rowView(q) {
    const row = document.createElement('tr');
    for (let n = 0; n < 5; n++) row.insertCell();
    const button = document.createElement('button');
    button.type = 'button';
    row.cells[4].append(button);
    const index = () => doc.cues.findIndex(c => c.id === q.id);
    row.onclick = () => choose(index(), true);
    row.ondblclick = () => { const i = index(); choose(i); jump(doc.cues[i].in, false); };
    button.onkeydown = event => {
      const step = {ArrowDown: 1, ArrowUp: -1}[event.key];
      if (!step) return;
      event.preventDefault();
      const next = clamp(index() + step, 0, doc.cues.length - 1);
      choose(next);
      rowViews.get(doc.cues[next].id).button.focus();
    };
    const bar = document.createElement('div');
    bar.className = 'cue';
    const footer = document.createElement('small');
    const number = document.createTextNode('');
    const length = document.createElement('span');
    length.className = 'cue-duration';
    footer.append(number, length);
    bar.append(document.createElement('span'), footer);
    return {row, button, bar, number, length};
  }
  function reconcileRows() {
    if (displayedCues === doc.cues) return;
    displayedCues = doc.cues;
    const views = new Map(doc.cues.map(q => [q.id, rowViews.get(q.id) ?? rowView(q)]));
    const rows = $('rows'), coverage = $('coverage');
    for (const [id, view] of rowViews) if (!views.has(id)) { view.row.remove(); view.bar.remove(); }
    let i = 0;
    for (const {row, bar} of views.values()) {
      if (rows.children[i] !== row) rows.insertBefore(row, rows.children[i] ?? null);
      if (coverage.children[i] !== bar) coverage.insertBefore(bar, coverage.children[i] ?? null);
      i++;
    }
    rowViews = views;
  }
  function renderRows(projection = cueAt(doc.frame)) {
    reconcileRows();
    doc.cues.forEach((q, i) => {
      const v = rowViews.get(q.id);
      const timing = projected(q);
      v.row.classList.toggle('selected', i === doc.selected);
      v.row.classList.toggle('on-frame', i === projection);
      v.row.classList.toggle('has-draft', doc.drafts.has(q.id));
      if (i === doc.selected) v.button.setAttribute('aria-current', 'true');
      else v.button.removeAttribute('aria-current');
      const values = [i + 1, time(timing.in), time(timing.out), duration(timing.out - timing.in)];
      for (const [j, value] of values.entries()) v.row.cells[j].textContent = value;
      v.button.textContent = displayText(q.text);
      v.button.setAttribute('aria-label', `Cue ${i + 1}: ${displayText(q.text)}${doc.drafts.has(q.id) ? ', draft' : ''}`);
      v.bar.classList.toggle('selected', i === doc.selected);
      v.bar.classList.toggle('on-frame', i === projection);
      v.bar.style.left = pct(timing.in);
      v.bar.style.width = `${100 * (timing.out - timing.in) / waveView().span}%`;
      v.bar.firstElementChild.textContent = displayText(q.text);
      v.number.nodeValue = `#${i + 1}`;
      v.length.textContent = `  ${values[3]}`;
      v.bar.title = `#${i + 1} · ${values[3]} s · ${v.bar.firstElementChild.textContent}`;
    });
  }
  function renderFrame(index = cueAt(doc.frame)) {
    const {frame, media} = doc;
    if (media?.procedural && pictureFrame !== frame) {
      makePicture(frame);
      pictureFrame = frame;
      $('video').setAttribute('aria-label', `${media.name}, frame ${frame}: ${frame < media.cut ? 'Ferry approaches' : frame < 185 ? 'Ferry cabin' : 'Ferry departs'}`);
    }
    updateCaption(index);
    $('playhead').style.left = pct(frame);
    $('seek').max = maxFrame();
    $('seek').value = frame;
    $('seek').setAttribute('aria-valuetext', `${time(frame)}, frame ${frame}`);
    label('clock', `${time(frame)} / ${time(media?.frames ?? timelineEnd())} · F${digits(frame, 3)}`);
  }
  function updateCaption(index = cueAt(doc.frame)) {
    if (doc.media?.source) {
      const presented = nativeView?.frame;
      index = nativeView?.wanted !== undefined || fileVideo.seeking || presented == null ? -1 : cueAt(presented);
    }
    renderCaption(index === -1 ? '' : doc.cues[index].text);
  }
  function render() {
    const index = cueAt(doc.frame);
    renderRows(index);
    renderFields();
    renderFrame(index);
    const q = activeCue();
    for (const edge of edges) {
      edge.hidden = !q;
      if (!q) continue;
      const key = edge.dataset.bound;
      const [min, max] = bounds(doc.selected, key);
      const val = projected(q)[key];
      edge.style.left = pct(val);
      for (const [attr, value] of Object.entries({min, max, now: val, text: `Cue ${doc.selected + 1}, ${time(val)}`})) edge.setAttribute(`aria-value${attr}`, value);
    }
    label('position', `${doc.selected + 1}/${doc.cues.length}`);
    for (const button of document.querySelectorAll('[data-undo]')) button.disabled = !doc.history.length;
    control('redo', Boolean(doc.redo.length));
    for (const button of document.querySelectorAll('[data-redo]')) button.disabled = !doc.redo.length;
    control('remove', Boolean(q));
    control('play', Boolean(doc.media));
    control('playCue', Boolean(doc.media && q && q.in < doc.media.frames));
    for (const id of ['waveFocus', 'setStart', 'setEnd']) control(id, Boolean(q));
    control('closeVideo', Boolean(doc.media));
    const hasShotChange = Number.isFinite(doc.media?.cut);
    control('locate', hasShotChange);
    visible('seam', hasShotChange);
  }

  function documentButtons(id, entries) {
    const box = $(id);
    if (!box) return;
    box.replaceChildren(...entries.map(item => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.name;
      if (item === doc) button.setAttribute('aria-current', 'page');
      button.addEventListener('click', () => openDocument(item, id));
      return button;
    }));
  }
  function renderDocument() {
    document.title = `${doc.name} — Subtitle Fit`;
    documentButtons('documents', files.documents);
    documentButtons('recent', files.recent);
    if ($('format')) $('format').value = doc.format;
    for (const id of ['volume', 'speed', 'amplitude']) $(id).value = doc[id];
    $('auto').checked = doc.auto;
    if ($('waveZoom')) $('waveZoom').value = doc.zoom ?? 1;
    wave.closest('.timing').hidden = !doc.wave;
    $('toggleWave')?.setAttribute('aria-pressed', String(doc.wave));
    syncMedia();
    render();
    drawWave();
  }
  function openDocument(item, source) {
    rememberFocus();
    closeWaveMenu();
    cancelWave();
    finishEdge(true);
    stop();
    doc = files.activate(item);
    draftMessage = '';
    renderDocument();
    if (doc.drafts.has(activeCue()?.id) && doc.focus.has(activeCue().id)) focusField();
    else if (source === 'documents') $('documents').querySelector('[aria-current=page]')?.focus();
    note(`Opened ${doc.name}`);
  }
  for (const id of ['newDocument', 'toolbarNew']) bind(id, 'click', () => openDocument(files.create()));
  if ($('subtitleFile')) $('subtitleFile').accept = files.accept;
  for (const id of ['openFile', 'toolbarOpen']) bind(id, 'click', () => $('subtitleFile').click());
  bind('subtitleFile', 'change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try { openDocument(await files.open(file)); } catch (error) { note(error.message); }
  });
  function save() {
    try { note(`Downloaded ${files.download(doc)}${doc.drafts.size ? ' · unapplied drafts not included' : ''}`); }
    catch (error) { note(error.message); }
  }
  for (const id of ['saveFile', 'toolbarSave']) bind(id, 'click', save);
  if ($('format')) {
    $('format').replaceChildren(...Object.entries(files.formats).map(([id, name]) => new Option(name, id)));
    $('format').onchange = () => {doc.format = $('format').value; note(`Export format: ${files.formats[doc.format]}`);};
  }

  function syncMedia() {
    const media = doc.media;
    if (displayedMedia !== media) {
      cancelVideoFrame();
      nativeView = media?.source ? {owner: doc, media, frame: null} : undefined;
      displayedMedia = media;
      pictureFrame = undefined;
      if (fileVideo) {
        fileVideo.pause();
        if (media?.source) fileVideo.src = media.source;
        else { fileVideo.removeAttribute('src'); fileVideo.load(); }
      }
    }
    visible('video', Boolean(media?.procedural));
    visible('fileVideo', Boolean(media?.source));
    visible('emptyVideo', !media);
    label('mediaName', media ? `${media.name} · ${fps} fps editor clock` : 'No video loaded');
    const shot = wave.querySelector('.shot');
    if (shot) shot.hidden = !Number.isFinite(media?.cut);
    doc.frame = clamp(doc.frame, 0, maxFrame());
    if (fileVideo) {
      fileVideo.volume = doc.volume;
      fileVideo.playbackRate = doc.speed;
      syncVideoFrame();
    }
  }
  function currentVideo(view) {
    return view && view === nativeView && view.owner === doc && view.media === doc.media &&
      fileVideo.currentSrc === fileVideo.src;
  }
  function cancelVideoFrame(view = nativeView) {
    if (view?.callback == null) return;
    fileVideo.cancelVideoFrameCallback(view.callback);
    view.callback = undefined;
  }
  function watchVideoPicture(view) {
    if (!currentVideo(view) || view.callback != null || !fileVideo.requestVideoFrameCallback) return;
    const flight = view.flight;
    const callback = fileVideo.requestVideoFrameCallback(() => {
      if (view.callback !== callback) return;
      view.callback = undefined;
      if (!currentVideo(view)) return;
      if (flight === view.flight && !fileVideo.seeking) {
        if (flight?.seeked) finishPresentedSeek(view, flight);
        else if (!flight && view.wanted === undefined) {
          view.frame = Math.floor(fileVideo.currentTime * fps + .0001);
          updateCaption();
        }
      }
      watchVideoPicture(view);
    });
    view.callback = callback;
  }
  function publishVideoPosition(view, frame) {
    view.settled = frame;
    view.wanted = undefined;
    view.frame = frame;
    updateCaption();
    playing?.onPositioned?.();
  }
  function startVideoSeek(view, target, phase, time) {
    view.flight = {target, phase, time};
    cancelVideoFrame(view);
    watchVideoPicture(view);
    fileVideo.currentTime = time;
  }
  function startVideoPrimer(view, target) {
    // Seeking to the already-reported clock may be a no-op even though its picture was never presented.
    const otherTime = fileVideo.currentTime < fileVideo.duration / 2 ? Math.max(0, fileVideo.duration - .001) : 0;
    startVideoSeek(view, target, 'primer', otherTime);
  }
  function videoSeekTime(frame) {
    return Math.min(Math.max(0, fileVideo.duration - .001), seconds(frame + .08));
  }
  function pumpVideoSeek(view) {
    if (!currentVideo(view) || !fileVideo.readyState || !Number.isFinite(fileVideo.duration) ||
        fileVideo.seeking || view.flight || view.wanted === undefined) return;
    const target = view.wanted;
    const time = videoSeekTime(target);
    if (Math.abs(fileVideo.currentTime - time) > .0001) {
      startVideoSeek(view, target, 'target', time);
    } else if (view.settled === target) {
      publishVideoPosition(view, target);
    } else {
      startVideoPrimer(view, target);
    }
  }
  function finishPresentedSeek(view, flight) {
    if (!currentVideo(view) || view.flight !== flight || !flight.seeked ||
        fileVideo.seeking || fileVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
        Math.abs(fileVideo.currentTime - flight.time) > .001) return;
    view.flight = undefined;
    const target = view.wanted;
    if (flight.phase === 'primer') {
      const time = videoSeekTime(target);
      if (Math.abs(fileVideo.currentTime - time) <= .0001) publishVideoPosition(view, target);
      else startVideoSeek(view, target, 'target', time);
      return;
    }
    if (target === flight.target) publishVideoPosition(view, target);
    else {
      view.settled = flight.target;
      view.frame = flight.target;
      pumpVideoSeek(view);
    }
  }
  function syncVideoFrame() {
    const view = nativeView;
    if (!view) return;
    view.wanted = doc.frame;
    updateCaption();
    pumpVideoSeek(view);
  }
  function afterVideoPaint(view) {
    const flight = view?.flight;
    if (!flight?.seeked || flight.paintQueued || !currentVideo(view)) return;
    flight.paintQueued = true;
    // The first callback runs before a paint; confirm on the next rendering turn.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      flight.paintQueued = false;
      finishPresentedSeek(view, flight);
    }));
  }
  function finishVideoSeek() {
    const view = nativeView;
    if (!currentVideo(view) || fileVideo.seeking) return;
    if (view.flight) {
      view.flight.seeked = true;
      afterVideoPaint(view);
      watchVideoPicture(view);
    } else pumpVideoSeek(view);
  }
  bind('fileVideo', 'loadedmetadata', syncVideoFrame);
  for (const event of ['loadeddata', 'canplay']) bind('fileVideo', event, () => {
    const view = nativeView;
    pumpVideoSeek(view);
    afterVideoPaint(view);
    watchVideoPicture(view);
  });
  bind('fileVideo', 'seeked', finishVideoSeek);
  bind('fileVideo', 'seeking', () => { if (currentVideo(nativeView)) renderCaption(''); });
  bind('fileVideo', 'error', () => { if (doc.media?.source) note(`Cannot play ${doc.media.name} in this browser.`); });
  bind('openVideo', 'click', () => $('videoFile').click());
  bind('videoFile', 'change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const target = doc;
    try {
      const media = await files.attachVideo(target, file);
      if (target === doc) { stop(); renderDocument(); note(`Opened ${media.name}`); }
      void decodeWave(target, media, file);
    } catch (error) { if (error.name !== 'AbortError' && target === doc) note(error.message); }
  });
  bind('closeVideo', 'click', () => {stop(); files.closeVideo(doc); renderDocument(); note('Video closed.');});

  let audio, buffer, gain;
  function audioOutput() {
    if (!audio) {
      audio = new AudioContext();
      gain = audio.createGain();
      gain.connect(audio.destination);
    }
    return audio;
  }
  async function decodeWave(target, media, file) {
    mediaPeaks.set(media, {status: 'Reading the local audio track…'});
    if (target === doc) drawWave();
    try {
      const data = await audioOutput().decodeAudioData(await file.arrayBuffer());
      const bins = new Float32Array(Math.min(16000, Math.ceil(data.duration * 120)));
      const channels = Array.from({length: data.numberOfChannels}, (_, ch) => data.getChannelData(ch));
      for (const pcm of channels) {
        for (let i = 0; i < pcm.length; i++) {
          const bin = Math.floor(i * bins.length / pcm.length);
          bins[bin] = Math.max(bins[bin], Math.abs(pcm[i]));
        }
      }
      mediaPeaks.set(media, {bins, duration: data.duration, channels, rate: data.sampleRate});
    } catch {
      mediaPeaks.set(media, {status: 'Audio analysis unavailable: this browser could not decode an audio track from the file.'});
    }
    if (target === doc && target.media === media) drawWave();
  }
  function pcmSegment(from, to, rate, volume) {
    const ctx = audioOutput();
    if (!buffer) {
      buffer = ctx.createBuffer(1, samples.length, sampleRate);
      buffer.copyToChannel(samples, 0);
    }
    gain.gain.value = volume;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(gain);
    source.start(0, seconds(from), seconds(to - from));
    return {source, ready: ctx.resume(), tick: () => ctx.currentTime};
  }
  function playIcon(active) {
    $('play').querySelector('use')?.setAttribute('href', active ? '#i-pause' : '#i-play');
    $('play').setAttribute('aria-label', active ? 'Pause video' : 'Play video');
  }
  function stop() {
    if (!playing) return;
    const state = playing;
    playing = undefined;
    state.source?.stop();
    state.onPositioned?.();
    if (state.native) fileVideo.pause();
    cancelAnimationFrame(animation);
    playIcon(false);
  }
  let studioForeground = true;
  const canPlay = () => studioForeground && !document.hidden;
  function followFrame(frame) {
    const before = cueAt(doc.frame);
    const oldStart = waveView().start;
    doc.frame = frame;
    const index = cueAt(frame);
    if (doc.auto && index >= 0 && index !== doc.selected) choose(index);
    if (oldStart !== waveView().start) { render(); drawWave(); }
    else { if (before !== index) renderRows(index); renderFrame(index); }
  }
  function jump(frame, follow = true) {
    if (drag || !Number.isFinite(frame)) return;
    stop();
    doc.frame = clamp(Math.floor(frame + 1e-7), 0, maxFrame());
    if (follow && doc.auto && cueAt(doc.frame) >= 0) choose(cueAt(doc.frame));
    syncVideoFrame();
    render();
    drawWave();
  }
  async function play(from, to) {
    const media = doc.media;
    if (!media || drag || !canPlay()) return;
    stop();
    from = clamp(Math.floor(from), 0, media.frames - 1);
    to = clamp(Math.ceil(to), from + 1, media.frames);
    const state = {to, native: Boolean(media.source)};
    playing = state;
    followFrame(from);
    playIcon(true);
    try {
      let position;
      if (media.procedural) {
        const pcm = pcmSegment(from, to, doc.speed, doc.volume);
        state.source = pcm.source;
        const start = pcm.tick();
        const rate = doc.speed;
        await pcm.ready;
        position = () => from + Math.floor((pcm.tick() - start) * fps * rate);
      } else {
        await new Promise(resolve => {
          state.onPositioned = resolve;
          syncVideoFrame();
        });
        state.onPositioned = undefined;
        if (playing !== state || !canPlay()) return;
        await fileVideo.play();
        if (playing !== state || !canPlay()) {
          if (!playing?.native) fileVideo.pause();
          return;
        }
        position = () => Math.floor(fileVideo.currentTime * fps + .00001);
      }
      if (playing !== state) return;
      const tick = () => {
        if (playing !== state) return;
        const now = position();
        if (state.native) {
          nativeView.settled = undefined;
          if (!fileVideo.requestVideoFrameCallback && !fileVideo.seeking &&
              fileVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) nativeView.frame = now;
        }
        followFrame(clamp(now, from, to - 1));
        if (now >= to || (state.native && fileVideo.ended)) {
          stop();
          syncVideoFrame();
        } else animation = requestAnimationFrame(tick);
      };
      tick();
    } catch (error) {
      if (playing === state) { stop(); note(`Could not play ${media.name}: ${error.message}`); }
    }
  }
  bind('play', 'click', () => playing ? stop() : play(doc.frame === maxFrame() ? 0 : doc.frame, doc.media.frames));
  bind('playCue', 'click', () => { const q = activeCue(); if (q) void play(q.in, q.out); });
  bind('stop', 'click', () => jump(0));
  bind('prev', 'click', () => jump(doc.frame - 1));
  bind('next', 'click', () => jump(doc.frame + 1));
  bind('seek', 'input', e => jump(Number(e.target.value)));
  bind('auto', 'change', e => {doc.auto = e.target.checked; if (doc.auto) choose(cueAt(doc.frame));});
  bind('volume', 'input', e => {
    doc.volume = Number(e.target.value);
    if (gain) gain.gain.value = doc.volume;
    if (fileVideo) fileVideo.volume = doc.volume;
  });
  bind('speed', 'change', e => {
    doc.speed = Number(e.target.value);
    if (fileVideo) fileVideo.playbackRate = doc.speed;
    if (playing) void play(doc.frame, playing.to);
  });
  function seam() {
    const point = doc.media?.cut;
    if (!Number.isFinite(point)) return;
    const i = doc.cues.findLastIndex(q => q.in < point);
    choose(i);
    jump(point - 1, false);
  }
  bind('locate', 'click', seam);
  bind('seam', 'click', seam);

  function waveView() {
    const entire = timelineEnd();
    const span = entire / Math.max(1, doc.zoom ?? 1);
    const start = clamp(Math.floor((doc.frame - span * .5) / (span / 4)) * (span / 4), 0, entire - span);
    return {start, span};
  }
  function pct(time) {const {start, span} = waveView(); return `${100 * (time - start) / span}%`;}
  function spectrum(media) {
    if (media?.procedural) {
      if (!mediaPeaks.has(media)) mediaPeaks.set(media, {bins: peaks, duration: seconds(media.frames), channels: [samples], rate: sampleRate});
      return mediaPeaks.get(media);
    }
    if (media?.silent) return {status: 'Silent media · no audio track'};
    return media ? mediaPeaks.get(media) ?? {status: 'Audio analysis unavailable for this media'} : {status: 'No video loaded'};
  }
  function paintWave(canvas, width, height, pixelRatio, media, view, amplitude, mode = 'waveform') {
    if (!width || height < 20) return;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    const context = canvas.getContext('2d');
    context.scale(pixelRatio, pixelRatio);
    const labels = canvas === $('audioWave');
    const top = labels ? 22 : 0;
    const bottom = height - (labels ? 34 : 16);
    context.fillStyle = '#24272b';
    context.fillRect(0, height - 16, width, 16);
    context.save();
    context.translate(0, top);
    const data = spectrum(media);
    const {bins, duration} = data;
    const hasWave = mode !== 'spectrogram';
    const plotHeight = bottom - top;
    const specTop = mode === 'both' ? Math.floor(plotHeight / 2) : 0;
    const waveHeight = mode === 'both' ? specTop : plotHeight;
    const middle = waveHeight / 2;
    if (mode !== 'waveform' && data.channels) {
      data.heatmap ??= SubtitleSpectrum.analyze(data.channels, data.rate);
      SubtitleSpectrum.paint(context, data.heatmap, seconds(view.start), seconds(view.span), width, specTop, plotHeight - specTop);
    }
    if (mode === 'both') {
      context.fillStyle = '#738496';
      context.fillRect(0, specTop, width, 1);
    }
    if (hasWave && bins) {
      const ramp = context.createLinearGradient(0, 0, 0, waveHeight);
      for (const [p, k] of [[0, '#ffdc97'], [.5, '#b99760'], [1, '#ffdc97']]) ramp.addColorStop(p, k);
      context.fillStyle = ramp;
      for (let x = 0; x < width; x++) {
        const offset = seconds(view.start + x * view.span / width) / duration;
        const next = seconds(view.start + (x + 1) * view.span / width) / duration;
        if (offset >= 1) break;
        let peak = 0;
        for (let p = Math.floor(offset * bins.length); p < Math.min(bins.length, Math.ceil(next * bins.length)); p++) peak = Math.max(peak, bins[p]);
        const h = Math.min(middle, peak * middle * amplitude * 1.37);
        context.fillRect(x, middle - h, 1, Math.max(1, h * 2));
      }
    } else if (hasWave && media?.silent) {
      context.fillStyle = '#b99760';
      context.fillRect(0, middle, width, 1);
    }
    context.restore();
    const step = Math.max(1, Math.ceil(seconds(view.span) / Math.max(1, width / 38)));
    for (let s = Math.ceil(seconds(view.start) / step) * step; s < seconds(view.start + view.span); s += step) {
      const x = (s * fps - view.start) / view.span * width;
      context.fillStyle = '#b7c2af32';
      context.fillRect(x, top, 1, plotHeight);
      context.fillRect(x, height - 16, 1, 6);
      context.fillStyle = '#dadad2';
      context.font = '10px system-ui';
      context.fillText(s, x + 2, height - 3);
    }
  }
  function drawWave() {
    const media = doc.media;
    const {status} = spectrum(media);
    label('waveStatus', status ?? '');
    visible('waveStatus', Boolean(status));
    if (!doc.wave) return;
    const mode = doc.waveMode ?? 'waveform';
    wave.setAttribute('aria-label', `${mode === 'both' ? 'Waveform and spectrogram' : mode === 'spectrogram' ? 'Spectrogram' : 'Audio waveform'} and subtitle ranges`);
    $('amplitude').disabled = mode === 'spectrogram';
    for (const item of waveModes) item.setAttribute('aria-pressed', String(item.dataset.waveMode === mode));
    paintWave($('audioWave'), wave.clientWidth, wave.clientHeight, devicePixelRatio || 1, media, waveView(), doc.amplitude, mode);
    const shot = wave.querySelector('.shot');
    if (shot && Number.isFinite(media?.cut)) shot.style.left = pct(media.cut);
  }
  new ResizeObserver(drawWave).observe(wave);
  bind('amplitude', 'input', e => {doc.amplitude = Number(e.target.value); drawWave();});
  bind('waveZoom', 'input', e => {doc.zoom = Number(e.target.value); render(); drawWave();});
  bind('toggleWave', 'click', () => {doc.wave = !doc.wave; renderDocument();});

  const waveMenu = $('waveDisplayMenu');
  const waveDisplay = $('waveDisplay');
  const waveModes = [...waveMenu.querySelectorAll('[data-wave-mode]')];
  let waveMenuOwner;
  function openWaveMenu(owner) {
    waveMenuOwner = owner;
    waveMenu.hidden = false;
    waveDisplay.setAttribute('aria-expanded', 'true');
    waveModes.find(item => item.dataset.waveMode === (doc.waveMode ?? 'waveform')).focus();
  }
  function closeWaveMenu(restoreFocus = false) {
    waveMenu.hidden = true;
    waveDisplay.setAttribute('aria-expanded', 'false');
    if (restoreFocus) waveMenuOwner?.focus({preventScroll: true});
    waveMenuOwner = undefined;
  }
  waveDisplay.onclick = () => waveMenu.hidden ? openWaveMenu(waveDisplay) : closeWaveMenu();
  wave.oncontextmenu = event => {
    event.preventDefault();
    if (!drag && !waveGesture) openWaveMenu(event.target.closest('.edge') ?? wave);
  };
  wave.addEventListener('keydown', event => {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    if (!drag && !waveGesture) openWaveMenu(event.target);
  });
  for (const [i, item] of waveModes.entries()) {
    item.onclick = () => {
      doc.waveMode = item.dataset.waveMode;
      drawWave();
      closeWaveMenu(true);
    };
    item.onkeydown = event => {
      const next = {ArrowDown: (i + 1) % waveModes.length, ArrowUp: (i + waveModes.length - 1) % waveModes.length,
        Home: 0, End: waveModes.length - 1}[event.key];
      if (next !== undefined) {event.preventDefault(); waveModes[next].focus();}
    };
  }
  document.addEventListener('click', event => {
    if (!waveMenu.hidden && !waveMenu.contains(event.target) && !waveDisplay.contains(event.target)) closeWaveMenu();
  });

  function setBoundary(key, value) {
    if (drag || !activeCue()) return;
    stop();
    const target = clamp(value, ...bounds(doc.selected, key));
    if (target === activeCue()[key]) return;
    const focus = key === 'out' ? 'endEdge' : 'startEdge';
    commit(editedCue(doc.selected, {[key]: target}), `Cue ${doc.selected + 1} ${key === 'out' ? 'Hide' : 'Show'} · ${time(target)}`, {focus});
  }
  function finishEdge(cancel) {
    if (!drag) return;
    const pending = drag;
    drag = undefined;
    $('dragValue').hidden = true;
    if (cancel) { note('Trim canceled.'); render(); }
    else if (pending.value !== pending.before) setBoundary(pending.key, pending.value);
    else render();
  }
  for (const edge of edges) {
    const key = edge.dataset.bound;
    edge.onpointerdown = event => {
      if (event.button || drag || !activeCue()) return;
      event.preventDefault();
      edge.focus();
      stop();
      const before = activeCue()[key];
      drag = {key, id: activeCue().id, before, value: before, x: event.clientX, pointer: event.pointerId};
      edge.setPointerCapture(event.pointerId);
    };
    edge.onpointermove = event => {
      if (drag?.pointer !== event.pointerId) return;
      const delta = (event.clientX - drag.x) * waveView().span / wave.getBoundingClientRect().width;
      drag.value = clamp(Math.round(drag.before + delta), ...bounds(doc.selected, key));
      const marker = $('dragValue');
      marker.hidden = false;
      marker.style.left = `clamp(110px,${pct(drag.value)},100%)`;
      marker.value = time(drag.value);
      render();
    };
    edge.onpointerup = event => { if (drag?.pointer === event.pointerId) finishEdge(false); };
    edge.onpointercancel = edge.onlostpointercapture = event => { if (drag?.pointer === event.pointerId) finishEdge(true); };
    edge.onkeydown = event => {
      const value = activeCue()[key], [min, max] = bounds(doc.selected, key);
      const candidate = {ArrowLeft: value - 1, ArrowDown: value - 1, ArrowRight: value + 1, ArrowUp: value + 1, Home: min, End: max}[event.key];
      if (candidate !== undefined) { event.preventDefault(); setBoundary(key, candidate); }
    };
  }
  function frameAt(clientX) {
    const rect = wave.getBoundingClientRect();
    const {start, span} = waveView();
    return clamp(Math.round(start + (clientX - rect.left) * span / rect.width), 0, timelineEnd());
  }
  const rangeBar = document.createElement('div');
  rangeBar.className = 'cue selected range-draft';
  rangeBar.setAttribute('aria-hidden', 'true');
  rangeBar.style.cssText = 'border:1px dashed #8bccff;pointer-events:none;display:none';
  wave.append(rangeBar);
  wave.tabIndex = 0;
  function showRange(range) {
    rangeBar.style.display = range ? '' : 'none';
    if (!range) return;
    rangeBar.style.left = pct(range.in);
    rangeBar.style.width = `${100 * (range.out - range.in) / waveView().span}%`;
    rangeBar.textContent = `${time(range.in)} → ${time(range.out)}`;
  }
  function cancelWave() {
    const prior = waveGesture?.previous;
    if (waveGesture?.moved) suppressWaveClick = true;
    if (!waveGesture && !markedRange) return;
    waveGesture = markedRange = undefined;
    if (prior !== undefined) doc.selected = prior;
    showRange();
    render();
  }
  wave.onpointerdown = event => {
    if (event.button || drag || event.target.closest('.edge')) return;
    cancelWave();
    suppressWaveClick = false;
    const at = frameAt(event.clientX);
    const cue = doc.cues[cueAt(at)];
    const lo = cue?.in ?? at, hi = cue?.out ?? at;
    const left = doc.cues.reduce((boundary, q) => q.out <= lo ? Math.max(boundary, q.out) : boundary, 0);
    const right = doc.cues.reduce((boundary, q) => q.in >= hi ? Math.min(boundary, q.in) : boundary, timelineEnd());
    waveGesture = {id: cue?.id, cue, from: at, left, right, pointer: event.pointerId, x: event.clientX, previous: doc.selected};
  };
  wave.onpointermove = event => {
    const gesture = waveGesture;
    if (gesture?.pointer !== event.pointerId) return;
    if (!gesture.moved) {
      if (Math.abs(event.clientX - gesture.x) < 4) return;
      if (gesture.id) choose(doc.cues.findIndex(q => q.id === gesture.id));
      stop();
      wave.setPointerCapture(event.pointerId);
      wave.focus({preventScroll: true});
      gesture.moved = true;
    }
    const current = frameAt(event.clientX);
    if (gesture.cue) {
      gesture.delta = clamp(current - gesture.from, gesture.left - gesture.cue.in, gesture.right - gesture.cue.out);
      render();
    } else {
      const boundary = clamp(current, gesture.left, gesture.right);
      markedRange = {in: Math.min(boundary, gesture.from), out: Math.max(boundary, gesture.from)};
      showRange(markedRange.in < markedRange.out ? markedRange : undefined);
    }
  };
  wave.onpointerup = event => {
    const gesture = waveGesture;
    if (gesture?.pointer !== event.pointerId) return;
    waveGesture = undefined;
    if (!gesture.moved) return;
    suppressWaveClick = true;
    if (gesture.cue && gesture.delta) {
      const {cue, delta} = gesture;
      commit(editedCue(doc.selected, {in: cue.in + delta, out: cue.out + delta}), `Move cue ${doc.selected + 1}`);
    } else if (markedRange && markedRange.out - markedRange.in >= 1) {
      note('Press Enter to insert this range or Escape to cancel.');
    } else { markedRange = undefined; showRange(); }
  };
  wave.onpointercancel = wave.onlostpointercapture = event => {
    if (waveGesture?.pointer === event.pointerId) cancelWave();
  };
  function insertRange() {
    const range = markedRange;
    markedRange = undefined;
    showRange();
    const next = doc.cues.slice();
    const following = next.findIndex(q => q.in > range.in);
    const selected = following < 0 ? next.length : following;
    next.splice(selected, 0, {id: files.nextCueId(), ...range, text: ''});
    commit(next, 'Insert subtitle from waveform', {selected});
    focusField('text');
  }
  wave.onclick = event => {
    if (event.target.closest('.edge') || drag || suppressWaveClick) return;
    const frame = frameAt(event.clientX);
    const i = cueAt(frame);
    if (i < 0) jump(frame);
    else { choose(i, true); if (event.detail > 1) jump(frame, false); }
  };
  bind('waveFocus', 'click', () => { if (!doc.wave) {doc.wave = true; renderDocument();} edges[1].focus(); });
  bind('setStart', 'click', () => setBoundary('in', doc.frame));
  bind('setEnd', 'click', () => setBoundary('out', doc.frame));
  for (const button of document.querySelectorAll('[data-adjust]')) {
    button.onclick = () => {
      const [key, direction] = button.dataset.adjust.split(',');
      const id = key === 'in' ? 'show' : 'duration';
      const el = $(id), value = key === 'in' ? parseTime(el.value) : Number(el.value.replace(',', '.')) * fps;
      if (Number.isFinite(value)) updateDraft(el, (key === 'in' ? time : duration)(Math.max(0, value + Number(direction))));
    };
  }
  bind('apply', 'click', applyDraft);
  bind('discard', 'click', cancelDraft);
  bind('redo', 'click', () => navigateHistory(true));
  for (const button of document.querySelectorAll('[data-redo]:not(#redo)')) button.onclick = () => navigateHistory(true);
  for (const button of document.querySelectorAll('[data-undo]')) button.onclick = () => navigateHistory(false);
  bind('insert', 'click', () => {
    const near = doc.selected + 1;
    const previousEnd = doc.cues[near - 1]?.out ?? 0;
    const end = doc.cues[near]?.in ?? doc.media?.frames ?? Infinity;
    const start = clamp(doc.frame, previousEnd, Math.max(previousEnd, end - 1));
    if (end - start < 1) {note('No space after the selected cue. Shorten it or choose a gap.'); return;}
    const next = doc.cues.slice();
    next.splice(near, 0, {id: files.nextCueId(), in: start, out: Math.min(start + fps, end), text: ''});
    commit(next, 'Insert subtitle', {selected: near});
    focusField('text');
  });
  bind('remove', 'click', () => {
    const q = activeCue();
    if (q) commit(doc.cues.filter(cue => cue.id !== q.id), `Remove cue ${doc.selected + 1}`);
  });

  function commandMedia(media) {
    if (!media) return undefined;
    const previews = new WeakMap();
    let procedural;
    let audition;
    const halt = () => {
      if (!audition) return;
      clearTimeout(audition.timer);
      audition.node.pause?.();
      audition.node.stop?.();
      audition = undefined;
    };
    const paint = async (canvas, frame) => {
      if (media.procedural) {
        if (!procedural) {
          const {width, height} = $('video');
          const source = new OffscreenCanvas(width, height);
          procedural = {source, draw: makeFramePainter(source)};
        }
        if (procedural.frame !== frame) {
          procedural.draw(frame);
          procedural.frame = frame;
        }
        canvas.getContext('2d').drawImage(procedural.source, 0, 0, canvas.width, canvas.height);
        return;
      }
      let preview = previews.get(canvas);
      if (!preview) {
        const video = document.createElement('video');
        video.muted = true;
        const ready = new Promise((resolve, reject) => {
          video.onloadeddata = resolve;
          video.onerror = () => reject(new Error('Unable to load preview video.'));
        });
        video.src = media.source;
        preview = {video, ready};
        previews.set(canvas, preview);
      }
      const {video, ready} = preview;
      await ready;
      const at = Math.min(video.duration - .001, seconds(frame + .08));
      if (Math.abs(video.currentTime - at) > .001) await new Promise(resolve => {video.onseeked = resolve; video.currentTime = at;});
      const scale = Math.min(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
      const w = video.videoWidth * scale, h = video.videoHeight * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(video, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    };
    return {
      frames: media.frames, paint,
      ...(spectrum(media).bins || media.silent ? {waveform(canvas, frame) {
        const span = Math.min(media.frames, fps * 5);
        const width = canvas.width, height = canvas.height;
        paintWave(canvas, width, height, 1, media, {start: clamp(frame - span / 2, 0, media.frames - span), span}, 1);
      }} : {}),
      async play(from, to) {
        if (!canPlay()) return;
        halt();
        if (media.procedural) {
          const pcm = pcmSegment(from, to, 1, doc.volume);
          audition = {node: pcm.source};
          await pcm.ready;
        } else {
          const video = new Audio(media.source);
          video.volume = doc.volume;
          video.currentTime = seconds(from);
          const state = {node: video};
          audition = state;
          await video.play();
          if (audition !== state || !canPlay()) {video.pause(); return;}
          state.timer = setTimeout(halt, seconds(to - from) * 1000);
        }
      }, stop: halt,
    };
  }
  let activeCommandMedia;
  function command(name) {
    const dialog = $('command');
    if (!dialog || dialog.open) return;
    stop();
    activeCommandMedia?.stop();
    activeCommandMedia = commandMedia(doc.media);
    const api = {
      doc, get selected() {return doc.selected;}, get frame() {return doc.frame;}, fps, time,
      jump, select: choose, apply: commit, note, dialog, focusText: (start, end) => focusField('text', start, end),
      media: activeCommandMedia,
      settings: {maxCps: doc.maxCps ?? 20, maxLine: doc.maxLine ?? 42, autoSelect: doc.auto, showWave: doc.wave, spellcheck: doc.spellcheck ?? false},
      applySettings(next) {
        const {maxCps, maxLine, autoSelect, showWave, spellcheck} = next;
        if (Number.isFinite(maxCps)) doc.maxCps = maxCps;
        if (Number.isFinite(maxLine)) doc.maxLine = maxLine;
        if (typeof autoSelect === 'boolean') doc.auto = autoSelect;
        if (typeof showWave === 'boolean') doc.wave = showWave;
        if (typeof spellcheck === 'boolean') doc.spellcheck = spellcheck;
        if (doc.auto) choose(cueAt(doc.frame));
        renderDocument();
        note('Preferences updated.');
      },
    };
    if (!(window.SubtitleWorkflow?.run(name, api) || window.SubtitleCommands.run(name, api))) note(`Command unavailable: ${name}`);
  }
  bind('command', 'close', () => { activeCommandMedia?.stop(); activeCommandMedia = undefined; });
  for (const button of document.querySelectorAll('[data-command]')) button.onclick = () => command(button.dataset.command);

  const menus = [...document.querySelectorAll('.menu details')];
  bind('helpButton', 'click', () => {
    const help = $('help');
    if (!help) return;
    help.open = !help.open;
    if (help.open) help.querySelector('summary').focus();
  });
  document.addEventListener('click', event => {
    if (event.target.closest('#helpButton')) return;
    for (const menu of menus) if (!menu.contains(event.target) || event.target.closest('.menu button')) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if ($('command')?.open || event.isComposing) return;
    const key = event.key.toLowerCase(), ctrl = event.ctrlKey || event.metaKey;
    const editing = event.target.matches('input,textarea,select');
    if (key === 'escape') {
      if (!waveMenu.hidden) {closeWaveMenu(true); event.preventDefault(); return;}
      if (drag) finishEdge(true);
      else if (waveGesture || markedRange) {cancelWave(); note('Waveform edit canceled.');}
      else if (menus.some(menu => menu.open)) for (const menu of menus) {if (menu.open) {menu.open = false; menu.querySelector('summary').focus();}}
      else cancelDraft();
      return;
    }
    if (key === 'enter' && markedRange && !waveGesture && event.target === wave) {event.preventDefault(); insertRange();}
    else if (ctrl && key === 's') {event.preventDefault(); save();}
    else if (ctrl && key === 'o' && $('subtitleFile')) {event.preventDefault(); $('subtitleFile').click();}
    else if (ctrl && key === 'enter') {event.preventDefault(); applyDraft();}
    else if (ctrl && key === 'f') {event.preventDefault(); command('find');}
    else if (key === 'f3') {event.preventDefault(); command(event.shiftKey ? 'find-previous' : 'find-next');}
    else if (key === 'f2') {event.preventDefault(); command('source-view');}
    else if (!editing && ctrl && (key === 'z' || key === 'y')) {event.preventDefault(); navigateHistory(key === 'y' || event.shiftKey);}
    else if (!editing && key === 'f12') {event.preventDefault(); setBoundary('out', doc.frame);}
  });
  function stopPlayback() {
    stop();
    activeCommandMedia?.stop();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopPlayback();
  });
  renderDocument();
  window.StudioApp?.connect({id: 'subtitle-fit', onState({active, visible}) {
    studioForeground = active && visible;
    if (!studioForeground) stopPlayback();
  }});
})();
