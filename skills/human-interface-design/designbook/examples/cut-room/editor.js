(() => {
  const app = window.resolve;
  const {fps, titleRange} = app;
  const edges = [
    ['roll', 'center', 'Roll both sides', '‹][›'],
    ['end', 'left', 'Ripple outgoing end', '›]'],
    ['start', 'right', 'Ripple incoming start', '[‹'],
  ];
  const trimNames = {roll:'Roll', start:'Ripple incoming', end:'Ripple outgoing', slip:'Slip', slide:'Slide'};
  const clipMode = mode => mode === 'slip' || mode === 'slide';
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const clock = frame => app.tc(frame, 0);
  const deltaLabel = delta => `${delta < 0 ? '−' : '+'}${clock(Math.abs(delta)).slice(-5)}`;
  const source = id => app.sources.find(item => item.id === id);
  const selectedSource = () => source(app.project.sourceId);
  const sourceView = () => app.project.sourceViews[app.project.sourceId];
  const $ = id => document.getElementById(id);

  const contexts = new WeakMap();
  function context(timeline = app.timeline) {
    if (!contexts.has(timeline)) contexts.set(timeline, {drafts:new Map(), focus:null, message:''});
    return contexts.get(timeline);
  }

  const assets = new Map(), tabs = new Map(), segments = new Map(), cuts = new Map();
  const stills = new Map();
  let root, activeTimeline, restoreFocus = false, poolVisible = true;
  let gesture = null, limited = false, playback = null, unit = 1;
  let titleClip, railBed, sourcePictureKey, audioContext, statusPreview;
  const pixel = frame => 8 + frame*unit;

  function reconcile(items, records, keyOf, create, remove, first = 0) {
    const keys = new Set();
    for (let index = first; index < records.length; index++) {
      const record = records[index];
      const key = keyOf(record);
      keys.add(key);
      if (!items.has(key)) items.set(key, create(record));
    }
    for (const [key, item] of items) {
      if (!keys.has(key)) { remove(item); items.delete(key); }
    }
  }

  function still(id, frame) {
    const key = `${id}/${frame}`;
    if (!stills.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 192; canvas.height = 108;
      paint(canvas, id, frame);
      stills.set(key, canvas);
      if (stills.size > 120) stills.delete(stills.keys().next().value);
    }
    return stills.get(key);
  }

  function segment(row, kind, title, activate) {
    const item = document.createElement(activate ? 'button' : 'div');
    item.className = `segment ${kind}`;
    let strip;
    if (kind !== 'title-clip') {
      strip = document.createElement('canvas'); strip.width = 512; strip.height = 58;
      strip.setAttribute('aria-hidden', 'true'); item.append(strip);
    }
    const name = document.createElement('span');
    name.className = 'name'; name.textContent = title;
    item.append(name); row.append(item);
    if (activate) item.addEventListener('click', activate);
    return {item, name, strip};
  }

  // Timeline thumbnails and waveforms describe the original material, not a graded monitor output.
  function wave(canvas, id, start, end, bed = false) {
    const c = canvas.getContext('2d'), w = canvas.width, y = canvas.height/2;
    const amp = x => {
      const n = start + (end-start)*x/w;
      return (.14+.48*Math.abs(Math.sin(n*.12+id)))*(.45+.55*Math.abs(Math.sin(n*3.994)*Math.sin(n*.31+id)))*y;
    };
    c.clearRect(0, 0, w, canvas.height); c.fillStyle = bed ? '#74a58b' : '#84c7a5';
    c.beginPath(); c.moveTo(0, y);
    for (let x = 0; x < w; x += 2) c.lineTo(x, y-amp(x));
    for (let x = w; x >= 0; x -= 2) c.lineTo(x, y+amp(x));
    c.closePath(); c.fill();
  }

  function filmstrip(part, clip, start, end, width) {
    const frames = clamp(Math.ceil(width/105), 1, 8);
    const key = `${start}/${end}/${frames}/${Math.round(width)}`;
    if (part.key === key) return;
    part.key = key;
    const tile = part.strip.width/frames, c = part.strip.getContext('2d');
    c.imageSmoothingQuality = 'high';
    for (let i = 0; i < frames; i++) {
      const f = Math.round(start+(end-1-start)*(frames === 1 ? .5 : i/(frames-1)));
      c.drawImage(still(clip.sourceId, f), 0, 10, 192, 88, i*tile, 0, Math.ceil(tile), part.strip.height);
    }
  }

  function boxTime(item, start, end) {
    item.style.left = `${pixel(start)}px`;
    item.style.width = `${Math.max(1, (end-start)*unit-1)}px`;
  }

  const monitorSizes = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      if (!contentRect.width) continue;
      const width = clamp(Math.round(contentRect.width * devicePixelRatio / 16) * 16, 16, 640);
      if (target.width === width) continue;
      target.width = width;
      target.height = width * 9 / 16;
      if (target === $('sourcePicture')) {
        sourcePictureKey = null;
        renderSourceMonitor();
      } else {
        const take = source(Number(target.dataset.source));
        paint(target, take.id, take.poster);
      }
    }
  });

  function makeAsset(id) {
    const take = source(id);
    const button = document.createElement('button');
    button.className = 'asset'; button.title = `Load ${take.name} in Source Viewer`;
    button.dataset.editFocus = `source:${id}`;
    const image = document.createElement('canvas');
    image.dataset.source = id;
    monitorSizes.observe(image);
    image.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span'); name.textContent = take.name;
    const duration = document.createElement('time');
    duration.textContent = clock(take.length);
    duration.title = 'Source duration';
    duration.setAttribute('aria-hidden', 'true');
    button.append(image, name, duration); $('assets').append(button);
    button.addEventListener('click', () => {
      stopPlayback(); app.project.sourceId = id; app.notify();
    });
    return button;
  }

  function makeTab(timeline) {
    const button = document.createElement('button');
    button.textContent = timeline.name;
    button.addEventListener('click', () => switchTimeline(timeline.id));
    $('timelineTabs').append(button);
    return button;
  }

  function switchTimeline(id) {
    if (id === app.timeline.id) return;
    finishGesture(false, false);
    stopPlayback(); app.openTimeline(id);
  }

  function selectClip(id) {
    if (gesture) return;
    const timeline = app.timeline, view = timeline.view;
    if (clipMode(view.mode) && view.clipId === id) return;
    stopPlayback();
    const index = timeline.clips.findIndex(clip => clip.id === id);
    const starts = app.starts(timeline);
    Object.assign(view, {clipId:id, cutKey:null, compare:false, titleSelected:false});
    if (view.mode === 'slide' && (index < 1 || index === timeline.clips.length-1)) view.mode = 'select';
    if (view.frame < starts[index] || view.frame >= starts[index+1]) view.frame = starts[index];
    limited = false; context().message = '';
    app.notify();
  }

  function makeSegments(clip) {
    const name = source(clip.sourceId).name;
    const video = segment($('video'), 'video', name, () => selectClip(clip.id));
    const audio = segment($('audio'), 'audio', name.replace(/\.mov$/i, ''), () => selectClip(clip.id));
    for (const [track, part] of [['V1', video], ['A1', audio]]) {
      part.item.dataset.clipId = clip.id;
      part.item.dataset.editFocus = `${track}:${clip.id}`;
      part.item.setAttribute('aria-label', `${track} ${name}`);
    }
    for (const part of [video, audio]) {
      bindTrimGesture(part.item, () => {
        const timeline = app.timeline, {view} = timeline;
        return clipMode(view.mode) && view.clipId === clip.id ? trimEdit(timeline, clip.id, view.mode) : null;
      });
    }
    return {video, audio};
  }

  function makeCut(right) {
    const key = right.id;
    const holder = document.createElement('div'); holder.className = 'cut-point';
    const buttons = {};
    for (const [side, css, , mark] of edges) {
      const button = document.createElement('button'); button.className = `edge ${css}`;
      button.dataset.editFocus = `cut:${key}:${side}`;
      button.innerHTML = `<span class="hint" aria-hidden="true">${mark}</span>`;
      holder.append(button); buttons[side] = button;
      button.addEventListener('click', event => { if (event.detail === 0) chooseCut(key, side); });
      bindTrimGesture(button, () => {
        const timeline = app.timeline, {view} = timeline;
        const before = {...view};
        return chooseCut(key, side) ? {...trimEdit(timeline, key, side), before} : null;
      });
    }
    const tint = [];
    for (const row of [$('video'), $('audio')]) {
      const left = document.createElement('div'), right = document.createElement('div');
      left.className = 'highlight'; right.className = 'highlight start';
      row.append(left, right); tint.push([left, right]);
    }
    const dissolve = document.createElement('span');
    dissolve.className = 'dissolve-span hid-timeline-band';
    dissolve.hidden = true;
    $('video').append(dissolve, holder);
    return {holder, buttons, tint, dissolve};
  }

  function bindTrimGesture(button, prepare) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || gesture) return;
      const timeline = app.timeline;
      const edit = prepare();
      if (!edit) return;
      event.preventDefault();
      stopPlayback();
      if (clipMode(edit.side)) {
        const starts = app.starts(timeline);
        edit.before = {...timeline.view};
        timeline.view.frame = clamp(timeline.view.frame, starts[edit.index], starts[edit.index+1]-1);
      }
      gesture = {timeline, before:{...timeline.view}, ...edit, button, id:event.pointerId, x:event.clientX, unit, delta:0};
      button.focus({preventScroll:true}); button.setPointerCapture(event.pointerId);
      render();
    });
    function move(event, commit = false) {
      if (gesture?.id !== event.pointerId) return;
      const requested = Math.round((event.clientX-gesture.x)/gesture.unit);
      const delta = clamp(requested, gesture.min, gesture.max), atLimit = requested !== delta;
      if (!commit && gesture.delta === delta && limited === atLimit) return;
      gesture.delta = delta; limited = atLimit;
      if (commit) finishGesture(true);
      else { renderTimeline(gesture.timeline); renderTimelineMonitor(gesture.timeline); }
    }
    button.addEventListener('pointermove', move);
    button.addEventListener('pointerup', event => move(event, true));
    for (const name of ['pointercancel', 'lostpointercapture']) {
      button.addEventListener(name, event => { if (gesture?.id === event.pointerId) finishGesture(false); });
    }
  }

  function cutIndex(timeline) {
    return timeline.clips.findIndex(clip => clip.id === timeline.view.cutKey);
  }

  function chooseCut(key, side) {
    if (gesture) return false;
    const timeline = app.timeline, view = timeline.view;
    const index = timeline.clips.findIndex(clip => clip.id === key);
    if (index < 1) return false;
    stopPlayback();
    if (clipMode(view.mode)) view.mode = 'select';
    Object.assign(view, {cutKey:key, side, clipId:null, titleSelected:false});
    view.frame = app.starts(timeline)[index]; limited = false; context().message = '';
    app.notify();
    return true;
  }

  function setMode(mode) {
    finishGesture(false, false);
    const timeline = app.timeline, view = timeline.view;
    if (clipMode(mode) && !trimEdit(timeline, view.clipId, mode)) return;
    stopPlayback();
    limited = false; context().message = '';
    view.mode = mode;
    if (clipMode(mode)) {
      view.cutKey = null; view.compare = false;
      const index = timeline.clips.findIndex(clip => clip.id === view.clipId);
      const starts = app.starts(timeline);
      view.frame = clamp(view.frame, starts[index], starts[index+1]-1);
    }
    if (mode === 'select') view.side = 'roll';
    app.notify();
  }

  function trimEdit(timeline, key, side) {
    const {clips} = timeline, index = clips.findIndex(clip => clip.id === key);
    if (index < 0 || (!clipMode(side) && index === 0) || (side === 'slide' && (index === 0 || index === clips.length-1))) return null;
    // Each affected clip gets a coefficient for moving its in and out points.
    const ranges = new Map();
    if (side === 'slip') ranges.set(index, [1,1]);
    else {
      if (side !== 'start') ranges.set(index-1, [0,1]);
      if (side !== 'end') ranges.set(side === 'slide' ? index+1 : index, [1,0]);
    }
    let min = -Infinity, max = Infinity, lengthChange = 0;
    for (const [i, [moveIn, moveOut]] of ranges) {
      const clip = clips[i], length = clip.outFrame-clip.inFrame;
      if (moveIn) min = Math.max(min, -clip.inFrame);
      if (moveOut) max = Math.min(max, source(clip.sourceId).length-clip.outFrame);
      if (moveOut > moveIn) min = Math.max(min, 1-length);
      else if (moveIn > moveOut) max = Math.min(max, length-1);
      lengthChange += moveOut-moveIn;
    }
    return {index, key, side, ranges, min, max, lengthChange, headMoves:side === 'slide' || side === 'roll' || side === 'end'};
  }

  function currentTrim(timeline) {
    const {view} = timeline;
    return clipMode(view.mode) ? trimEdit(timeline, view.clipId, view.mode) : trimEdit(timeline, view.cutKey, view.side);
  }

  function commitTrim(timeline, edit, delta) {
    const {key, side, index, ranges} = edit;
    const label = `${trimNames[side]} ${deltaLabel(delta)}`;
    context(timeline).message = label;
    app.change(timeline, label, target => {
      for (const [i, [moveIn, moveOut]] of ranges) {
        target.clips[i].inFrame += moveIn*delta;
        target.clips[i].outFrame += moveOut*delta;
      }
      const starts = app.starts(target);
      if (clipMode(side)) {
        const frame = target.view.frame + (edit.headMoves ? delta : 0);
        target.view.frame = clamp(frame, starts[index], starts[index+1]-1);
      } else Object.assign(target.view, {cutKey:key, side, clipId:null, titleSelected:false, frame:starts[index]});
    });
  }

  function stepTrim(requested) {
    const timeline = app.timeline, edit = currentTrim(timeline);
    if (!edit || gesture) return;
    stopPlayback();
    const delta = clamp(requested, edit.min, edit.max);
    limited = delta !== requested;
    if (delta) commitTrim(timeline, edit, delta);
    else render();
  }

  function finishGesture(commit, redraw = true) {
    if (!gesture) return false;
    const edit = gesture; gesture = null; limited = false;
    if (edit.button.hasPointerCapture(edit.id)) edit.button.releasePointerCapture(edit.id);
    if (commit && edit.delta) {
      Object.assign(edit.timeline.view, edit.before);
      commitTrim(edit.timeline, edit, edit.delta);
    } else {
      if (!commit) {
        if (clipMode(edit.side)) edit.timeline.view.frame = edit.before.frame;
        context(edit.timeline).message = 'Trim canceled';
      }
      if (redraw) render();
    }
    return true;
  }

  function mark(which) {
    const view = sourceView();
    if (!view) return;
    stopPlayback();
    if (which === 'clear') view.inMark = view.outMark = null;
    else {
      view[which] = view.frame;
      if (view.inMark !== null && view.outMark !== null && view.inMark > view.outMark) {
        view[which === 'inMark' ? 'outMark' : 'inMark'] = null;
      }
    }
    app.notify();
  }

  function insert() {
    const timeline = app.timeline, take = selectedSource();
    if (!take || gesture) return;
    stopPlayback(); limited = false;
    const [first, end] = app.markedRange(take.id);
    context().message = `Inserted ${take.name} · ${end-first} f`;
    app.insert({timeline, sourceId:take.id, frame:timeline.view.frame});
  }

  const titleSelected = timeline => timeline.showTitle && timeline.view.titleSelected && !timeline.view.clipId && !timeline.view.cutKey;

  function selectTitle() {
    if (gesture) return;
    stopPlayback();
    const {view} = app.timeline;
    Object.assign(view, {clipId:null, cutKey:null, compare:false, titleSelected:true, inspector:true, mode:'select'});
    if (view.frame < titleRange[0] || view.frame >= titleRange[1]) view.frame = titleRange[0];
    limited = false; context().message = '';
    app.notify();
  }

  function stageTitle() {
    const timeline = app.timeline, raw = $('titleField').value;
    context().titleDraft = raw === timeline.titleText ? undefined : raw;
    renderInspector(timeline, true);
    renderTimelineMonitor(timeline);
  }

  function discardTitle() {
    if (!titleSelected(app.timeline) || context().titleDraft === undefined) return false;
    context().titleDraft = undefined;
    render(); $('titleField').focus({preventScroll:true});
    return true;
  }

  function applyTitle(event) {
    event.preventDefault();
    const timeline = app.timeline, text = context().titleDraft?.trim();
    if (!titleSelected(timeline) || !text) return;
    stopPlayback(); context().titleDraft = undefined;
    if (text === timeline.titleText) render();
    else {
      context().message = 'Applied title text';
      app.change(timeline, 'Title text', target => { target.titleText = text; });
    }
    $('titleField').focus({preventScroll:true});
  }

  function toggleDissolve() {
    const timeline = app.timeline, index = cutIndex(timeline);
    if (index < 1 || gesture) return;
    const clip = timeline.clips[index], removing = clip.transitionFrames > 0;
    const frames = removing ? 0 : Math.min(8, app.transitionLimit(timeline, clip.id));
    if (!removing && !frames) return;
    stopPlayback(); limited = false;
    const label = removing ? 'Remove Video Cross Dissolve' : 'Add Video Cross Dissolve';
    context().message = removing ? 'Removed Cross Dissolve' : `Cross Dissolve · ${frames} f`;
    app.change(timeline, label, target => {
      target.clips[index].transitionFrames = frames;
      target.view.compare = false;
      target.view.frame = app.starts(target)[index];
    });
  }

  const previewHead = view => view.frame + (gesture?.headMoves ? gesture.delta : 0);
  const movePoint = (index, point) => (gesture?.ranges.get(index)?.[point] ?? 0)*(gesture?.delta ?? 0);

  function selectedClip(timeline) {
    return timeline.clips.find(clip => clip.id === timeline.view.clipId);
  }

  function zoomValue(raw) {
    const value = Number(raw);
    return value >= .5 && value <= 3 && Math.abs(value*100-Math.round(value*100)) < 1e-8 ? value : null;
  }

  function stageZoom() {
    const clip = selectedClip(app.timeline);
    if (!clip) return;
    const raw = $('zoomField').value;
    const drafts = context().drafts;
    if (zoomValue(raw) === clip.zoom) drafts.delete(clip.id);
    else drafts.set(clip.id, raw);
    renderInspector(app.timeline, true);
    renderTimelineMonitor(app.timeline);
  }

  function discardZoom() {
    const clip = selectedClip(app.timeline);
    if (!clip || !context().drafts.delete(clip.id)) return false;
    render(); $('zoomField').focus({preventScroll:true}); return true;
  }

  function applyZoom(event) {
    event.preventDefault();
    const timeline = app.timeline, clip = selectedClip(timeline), drafts = context().drafts;
    if (!clip || !drafts.has(clip.id)) return;
    const zoom = zoomValue(drafts.get(clip.id));
    if (zoom === null) return;
    stopPlayback(); drafts.delete(clip.id); context().message = 'Applied clip zoom';
    app.change(timeline, 'Clip zoom', target => { selectedClip(target).zoom = zoom; });
    $('zoomField').focus({preventScroll:true});
  }

  function undo() {
    if (finishGesture(false)) return;
    stopPlayback(); limited = false;
    const label = app.undo();
    if (!label) { render(); return; }
    context().message = `Undo · ${label}`;
    render();
    const view = app.timeline.view;
    if (cutIndex(app.timeline) > 0) cuts.get(view.cutKey)?.buttons[view.side]?.focus({preventScroll:true});
  }

  function drawClip(canvas, clip, frame) {
    app.drawClip(canvas, clip, frame);
    canvas.setAttribute('aria-label', `${source(clip.sourceId).name}, source ${clock(frame)}`);
  }

  function renderSourceMonitor() {
    const take = selectedSource(), src = sourceView();
    $('srcName').textContent = take?.name ?? 'No source';
    $('srcClock').textContent = src ? clock(src.frame) : '';
    const canvas = $('sourcePicture');
    const key = take && `${take.id}/${src.frame}`;
    if (key === sourcePictureKey) return;
    sourcePictureKey = key;
    if (take) {
      $('srcSeek').max = take.length-1; $('srcSeek').value = src.frame;
      paint(canvas, take.id, src.frame);
      canvas.setAttribute('aria-label', `${take.name}, source ${clock(src.frame)}`);
    } else {
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      canvas.setAttribute('aria-label', 'No source picture');
    }
  }

  function renderTimelineMonitor(timeline) {
    const view = timeline.view, index = cutIndex(timeline);
    const bodyTrim = gesture && clipMode(gesture.side);
    const comparing = index > 0 && !bodyTrim && (view.compare || gesture !== null) && playback?.target !== 'record';
    $('monitorRow').classList.toggle('trimming', comparing);
    $('record').classList.toggle('compare', comparing);
    $('incomingView').hidden = $('captionA').hidden = !comparing;
    const shownFrame = previewHead(view);
    if (comparing) {
      const left = timeline.clips[index-1], right = timeline.clips[index];
      const out = left.outFrame-1 + movePoint(index-1, 1);
      const incoming = right.inFrame + movePoint(index, 0);
      drawClip($('recordA'), left, out); drawClip($('recordB'), right, incoming);
      $('recordA').parentElement.dataset.take = source(left.sourceId).name;
      $('recordB').parentElement.dataset.take = source(right.sourceId).name;
      $('outTime').textContent = clock(out); $('inTime').textContent = clock(incoming);
    } else {
      const draft = context(timeline).drafts.get(view.clipId);
      const title = titleSelected(timeline) && view.inspector ? context(timeline).titleDraft?.trim() : '';
      let preview = timeline;
      if (bodyTrim && gesture.delta) {
        const clips = timeline.clips.slice();
        for (const i of gesture.ranges.keys()) {
          const clip = clips[i];
          clips[i] = {...clip, inFrame:clip.inFrame+movePoint(i, 0), outFrame:clip.outFrame+movePoint(i, 1)};
        }
        preview = {...timeline, clips};
      } else if (title) preview = {...timeline, titleText:title};
      const visible = app.clipAt(preview, shownFrame);
      const draftZoom = view.inspector && visible?.id === view.clipId ? zoomValue(draft) ?? undefined : undefined;
      const time = app.tc(shownFrame), picture = visible ? source(visible.sourceId).name : 'No picture';
      app.draw($('recordA'), preview, shownFrame, {draftZoom});
      $('recordA').setAttribute('aria-label', `${picture}, timeline ${time}${draftZoom === undefined ? '' : `, zoom preview ${draftZoom.toFixed(2)}`}`);
    }
    $('recordName').textContent = timeline.name;
    $('recordClock').textContent = app.tc(shownFrame);
    $('recSeek').max = Math.max(0, displayedLength(timeline)-1); $('recSeek').value = shownFrame;
  }

  function renderMonitors(timeline) {
    renderSourceMonitor(); renderTimelineMonitor(timeline);
    renderTransport();
  }

  function renderTransport() {
    for (const [id, target, noun] of [['srcPlay','source','source'], ['recPlay','record','timeline']]) {
      const playing = playback?.target === target;
      $(id).setAttribute('aria-label', `${playing ? 'Stop' : 'Play'} ${noun}`);
      $(id).querySelector('use').setAttribute('href', playing ? '#stop' : '#playIcon');
    }
  }

  function renderMarks() {
    const take = selectedSource(), view = sourceView();
    const available = Boolean(take && view);
    for (const id of ['srcSeek', 'srcPlay', 'srcBack', 'srcForward', 'markIn', 'markOut', 'insertBtn']) $(id).disabled = !available;
    const marked = available && (view.inMark !== null || view.outMark !== null);
    $('clearMarks').disabled = !marked;
    $('markedSpan').hidden = !marked;
    $('inMark').textContent = view?.inMark == null ? '—' : clock(view.inMark);
    $('outMark').textContent = view?.outMark == null ? '—' : clock(view.outMark);
    if (available) {
      const [first, end] = app.markedRange(take.id);
      $('markedSpan').style.left = `${100*first/take.length}%`;
      $('markedSpan').style.right = `${100*(take.length-end)/take.length}%`;
      $('markLength').textContent = `${end-first} f`;
    } else $('markLength').textContent = '';
  }

  function renderAxis() {
    const canvas = $('axis'), {clientWidth:w, clientHeight:h} = canvas;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, 2), key = `${w}/${h}/${unit}/${dpr}`;
    if (canvas.dataset.key === key) return;
    canvas.dataset.key = key; canvas.width = w*dpr; canvas.height = h*dpr;
    const c = canvas.getContext('2d'); c.scale(dpr, dpr); c.font = '9px monospace';
    const spacing = Math.max(48, Math.ceil(70/(24*unit))*24);
    for (let frame = 0; pixel(frame) < w; frame += Math.max(3, 3*Math.floor(.9/(3*unit)))) {
      const major = frame%spacing === 0, x = pixel(frame);
      c.fillStyle = major ? '#9b9ba5' : '#51515b';
      c.fillRect(Math.floor(x), 0, 1, major ? 10 : frame%24 === 0 ? 8 : 4);
    }
    c.fillStyle = '#adaeb7';
    for (let frame = 0; pixel(frame) < w; frame += spacing) c.fillText(app.tc(frame), pixel(frame)+3, 20);
    c.fillStyle = '#141417'; c.fillRect(0, h-1, w, 1);
  }

  function displayedLength(timeline) {
    if (!gesture) return app.length(timeline);
    const clipLength = app.starts(timeline).at(-1) + gesture.delta*gesture.lengthChange;
    return Math.max(clipLength, timeline.bedFrames, timeline.showTitle ? titleRange[1] : 0);
  }

  function renderTimeline(timeline) {
    const width = $('tracks').clientWidth;
    if (!width) return;
    const {view, clips} = timeline, starts = app.starts(timeline);
    const stripSpan = Math.max(460, app.length(timeline));
    unit = gesture?.unit ?? Math.max(1, width-18)/stripSpan;
    if (!gesture) {
      reconcile(segments, clips, clip => clip.id, makeSegments, pair => {
        pair.video.item.remove(); pair.audio.item.remove();
      });
      reconcile(cuts, clips, clip => clip.id, makeCut, cut => {
        cut.holder.remove(); cut.dissolve.remove();
        for (const [left, right] of cut.tint) { left.remove(); right.remove(); }
      }, 1);
    }
    let shift = 0;
    for (let index = 0; index < clips.length; index++) {
      const clip = clips[index];
      const inFrame = clip.inFrame + movePoint(index, 0);
      const outFrame = clip.outFrame + movePoint(index, 1);
      const start = starts[index]+shift, end = start+outFrame-inFrame;
      shift = end-starts[index+1];
      const {video, audio} = segments.get(clip.id);
      for (const part of [video, audio]) {
        boxTime(part.item, start, end);
        const picked = view.clipId === clip.id;
        part.item.setAttribute('aria-pressed', String(picked));
        part.item.classList.toggle('clip-trimmed', picked && clipMode(view.mode));
      }
      filmstrip(video, clip, inFrame, outFrame, (end-start)*unit);
      const audioKey = `${inFrame}/${outFrame}/${width}`;
      if (audio.key !== audioKey) {
        audio.key = audioKey; wave(audio.strip, clip.sourceId, inFrame, outFrame);
      }
      if (!index) continue;
      const {holder, buttons, tint, dissolve} = cuts.get(clip.id);
      const x = pixel(start), picked = view.cutKey === clip.id;
      const pair = `${source(clips[index-1].sourceId).name} → ${source(clip.sourceId).name}`;
      holder.style.left = `${x}px`;
      const frames = clip.transitionFrames ? Math.min(clip.transitionFrames, app.transitionLimit(timeline, clip.id)) : 0;
      dissolve.hidden = !frames;
      if (frames) {
        boxTime(dissolve, start-frames/2, start+frames/2);
        dissolve.textContent = frames*unit >= 37 ? 'Dissolve' : '';
        dissolve.title = `Video Cross Dissolve · ${frames} f`;
      }
      for (const [side, , label] of edges) {
        const button = buttons[side], title = `${label}: ${pair}`;
        button.title = title; button.setAttribute('aria-label', title);
        button.disabled = clipMode(view.mode) || (side !== 'roll' && view.mode !== 'trim');
        button.setAttribute('aria-pressed', String(picked && view.side === side));
      }
      for (const [left, right] of tint) {
        left.hidden = !picked || view.side === 'start'; right.hidden = !picked || view.side === 'end';
        left.style.left = `${x-13}px`; right.style.left = `${x}px`;
        left.classList.toggle('limit', limited); right.classList.toggle('limit', limited);
      }
    }
    titleClip.item.hidden = !timeline.showTitle;
    if (timeline.showTitle) {
      boxTime(titleClip.item, ...titleRange);
      titleClip.name.textContent = `Text · ${timeline.titleText}`;
      titleClip.item.setAttribute('aria-pressed', String(Boolean(titleSelected(timeline))));
    }
    railBed.item.hidden = !timeline.bedFrames;
    if (timeline.bedFrames) {
      boxTime(railBed.item, 0, timeline.bedFrames);
      const bedKey = `${timeline.bedFrames}/${width}`;
      if (railBed.key !== bedKey) {
        railBed.key = bedKey; wave(railBed.strip, 5, 0, timeline.bedFrames, true);
      }
    }
    const frame = previewHead(view);
    $('trimTip').hidden = !gesture;
    if (gesture) {
      const tip = $('trimTip'), bodyTrim = clipMode(gesture.side);
      tip.classList.toggle('clip-trim-tip', bodyTrim);
      const detail = bodyTrim ? ` · ${trimReadout(timeline, gesture, starts)}` : '';
      const readback = `${deltaLabel(gesture.delta)}${detail}${limited ? ' · Source limit' : ''}`;
      tip.textContent = readback;
      tip.style.left = `${bodyTrim ? 8 : clamp(pixel(frame)-20, tip.offsetWidth+4, width-4)}px`;
      statusPreview.value = `${trimNames[gesture.side]} ${readback}`;
    }
    $('playhead').style.left = `${pixel(frame)}px`;
    $('duration').textContent = `Length ${clock(displayedLength(timeline)).slice(3)}`;
    renderAxis();
  }

  function trimReadout(timeline, edit, starts = app.starts(timeline)) {
    if (edit.side === 'slip') {
      const clip = timeline.clips[edit.index];
      return `IN ${clock(clip.inFrame+movePoint(edit.index, 0))} · OUT ${clock(clip.outFrame-1+movePoint(edit.index, 1))}`;
    }
    const delta = gesture?.delta ?? 0;
    return `${app.tc(starts[edit.index]+delta)} – ${app.tc(starts[edit.index+1]-1+delta)}`;
  }

  function renderInspector(timeline, keepField = false) {
    const clip = selectedClip(timeline), open = Boolean(timeline.view.inspector);
    $('inspector').hidden = !open;
    $('monitorRow').classList.toggle('inspecting', open);
    $('insBtn').setAttribute('aria-pressed', String(open));
    const title = Boolean(titleSelected(timeline));
    $('titleForm').hidden = !title; $('transform').hidden = !clip;
    $('insEmpty').hidden = Boolean(clip) || title;
    $('insTrack').textContent = title ? 'V2' : clip ? 'V1 · A1' : '';
    if (title) {
      const raw = context(timeline).titleDraft, dirty = raw !== undefined;
      const value = raw ?? timeline.titleText;
      if (!keepField && $('titleField').value !== value) $('titleField').value = value;
      $('cancelTitle').disabled = !dirty;
      $('applyTitle').disabled = !dirty || !value.trim();
      $('titleDraftStatus').textContent = dirty ? (value.trim() ? 'Preview · not applied' : 'Enter title text') : '';
    }
    if (!clip) return;
    const raw = context(timeline).drafts.get(clip.id), dirty = raw !== undefined;
    const value = dirty ? raw : clip.zoom.toFixed(2);
    $('insName').textContent = source(clip.sourceId).name;
    if (!keepField && $('zoomField').value !== value) $('zoomField').value = value;
    $('cancelZoom').disabled = !dirty;
    $('applyZoom').disabled = !dirty || zoomValue(raw) === null;
    $('draftStatus').textContent = dirty ? ($('applyZoom').disabled ? 'Enter 0.50–3.00' : 'Preview · not applied') : '';
  }

  function signalCut(timeline) {
    return timeline.clips.find((clip, index) => index > 0 && source(clip.sourceId).name.startsWith('Platform') &&
      source(timeline.clips[index-1].sourceId).name.startsWith('Signal Deck'));
  }

  function recallFocus(timeline) {
    const key = context(timeline).focus;
    if (!key) return;
    const element = key.startsWith('#') ? $(key.slice(1)) : [...root.querySelectorAll('[data-edit-focus]')]
      .find(node => node.dataset.editFocus === key);
    if (element && !element.disabled && !element.closest('[hidden]')) element.focus({preventScroll:true});
    else if (key === '#applyZoom' || key === '#cancelZoom') {
      if (!$('transform').closest('[hidden]')) $('zoomField').focus({preventScroll:true});
    }
  }

  function render() {
    if (!root || app.page !== 'edit' || root.hidden) return;
    const timeline = app.timeline;
    if (activeTimeline !== timeline) {
      finishGesture(false, false); stopPlayback(); limited = false;
      activeTimeline = timeline; restoreFocus = true;
    }
    const view = timeline.view;
    if (view.mode === 'select' && view.side !== 'roll') view.side = 'roll';
    reconcile(assets, app.project.pool, id => id, makeAsset, button => {
      monitorSizes.unobserve(button.querySelector('canvas'));
      button.remove();
    });
    reconcile(tabs, app.project.timelines, item => item.id, makeTab, button => button.remove());
    for (const [id, button] of assets) button.setAttribute('aria-pressed', String(id === app.project.sourceId));
    for (const [id, button] of tabs) button.setAttribute('aria-pressed', String(id === timeline.id));
    $('editCount').textContent = `${app.project.pool.length} clips`;
    $('pool').hidden = !poolVisible; root.classList.toggle('no-pool', !poolVisible);
    $('poolBtn').setAttribute('aria-pressed', String(poolVisible));
    renderInspector(timeline);
    renderMarks(); renderTimeline(timeline); renderMonitors(timeline);
    $('selectBtn').setAttribute('aria-pressed', String(view.mode === 'select'));
    $('trimBtn').setAttribute('aria-pressed', String(view.mode === 'trim'));
    const pickedIndex = timeline.clips.findIndex(clip => clip.id === view.clipId);
    $('slipBtn').disabled = pickedIndex < 0;
    $('slideBtn').disabled = pickedIndex < 1 || pickedIndex === timeline.clips.length-1;
    $('slipBtn').setAttribute('aria-pressed', String(view.mode === 'slip'));
    $('slideBtn').setAttribute('aria-pressed', String(view.mode === 'slide'));
    $('undoBtn').disabled = !app.canUndo(timeline);
    $('cutBtn').disabled = !signalCut(timeline);
    const index = cutIndex(timeline), hasCut = index > 0, transition = hasCut && timeline.clips[index].transitionFrames;
    const activeTrim = currentTrim(timeline);
    $('dissolveBtn').hidden = !hasCut;
    $('dissolveBtn').disabled = hasCut && !transition && !app.transitionLimit(timeline, view.cutKey);
    $('dissolveBtn').textContent = transition ? 'Remove Cross Dissolve' : 'Add Cross Dissolve';
    $('dissolveBtn').title = $('dissolveBtn').disabled ? 'Not enough source frames at this cut' : `${transition ? 'Remove' : 'Add'} a Video Cross Dissolve`;
    $('compareBtn').disabled = !hasCut;
    $('compareBtn').setAttribute('aria-pressed', String(hasCut && view.compare));
    $('step').hidden = !activeTrim;
    const message = limited ? 'Source limit' : context(timeline).message;
    const detail = activeTrim && clipMode(activeTrim.side) ? trimReadout(timeline, activeTrim) : '';
    const text = detail ? `${message || trimNames[activeTrim.side]} · ${detail}` : message || (hasCut ? `${trimNames[view.side]} · , / .` : '');
    const status = $('status');
    statusPreview.hidden = !gesture;
    // Keep the live region mounted for commit/cancel; only the visual readback changes during drag.
    if (gesture) {
      status.style.position = 'absolute';
      status.style.clipPath = 'inset(50%)';
    } else {
      status.style.position = '';
      status.style.clipPath = '';
      if (status.value !== text) status.value = text;
    }
    if (restoreFocus) { restoreFocus = false; recallFocus(timeline); }
  }

  function playbackFrame(tick) {
    return Math.min(tick.length-1, tick.frame + Math.max(0, Math.floor((audioContext.currentTime-tick.startedAt)*fps)));
  }

  function stopPlayback(ended = false, updateFrame = true) {
    const tick = playback;
    if (!tick) return;
    playback = null;
    cancelAnimationFrame(tick.raf);
    if (tick.node) {
      tick.node.onended = null;
      if (tick.startedAt !== null) {
        if (updateFrame) tick.view.frame = ended ? tick.length-1 : playbackFrame(tick);
        if (!ended) tick.node.stop();
      }
      tick.node.disconnect();
    }
  }

  function originalAudio(take, from) {
    const rate = 24000;
    const buffer = audioContext.createBuffer(2, (take.length-from)*rate/fps, rate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel);
      for (let index = 0; index < samples.length; index++) {
        samples[index] = app.sampleSource(take.id, from/fps + index/rate, channel);
      }
    }
    return buffer;
  }

  function audioFailed(tick, reason) {
    if (playback !== tick) return;
    stopPlayback();
    context(tick.timeline).message = `Audio playback unavailable · ${reason}`;
    render();
  }

  function transport(target) {
    const timeline = app.timeline;
    return target === 'source' ? [sourceView(), selectedSource()?.length ?? 0] : [timeline.view, app.length(timeline)];
  }

  function seek(target, frame) {
    if (gesture) return;
    const [view, length] = transport(target);
    if (!length) return;
    stopPlayback();
    if (target === 'record') view.compare = false;
    view.frame = clamp(frame, 0, length-1);
    render();
  }

  function stepPosition(target, delta) {
    const [view] = transport(target);
    if (view) seek(target, view.frame+delta);
  }

  function togglePlayback(target) {
    if (gesture) return;
    const timeline = app.timeline, was = playback?.target;
    stopPlayback();
    if (was === target) { render(); return; }
    const [view, length] = transport(target);
    if (!length) return;
    if (view.frame >= length-1) view.frame = 0;
    if (target === 'record') view.compare = false;
    const tick = {target, timeline, view, length, frame:view.frame, startedAt:null, node:null, raf:0};
    playback = tick;
    context(timeline).message = '';
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('Web Audio is not supported');
      audioContext ??= new Audio();
      if (audioContext.state !== 'running') {
        audioContext.resume().catch(error => audioFailed(tick, error.message));
      }
      const buffer = target === 'source'
        ? originalAudio(selectedSource(), tick.frame)
        : app.audioBuffer(audioContext, timeline, {startFrame:tick.frame});
      const node = tick.node = audioContext.createBufferSource();
      node.buffer = buffer;
      node.connect(audioContext.destination);
      node.onended = () => {
        if (playback !== tick) return;
        if (audioContext.currentTime < tick.startedAt + buffer.duration - .05) {
          audioFailed(tick, 'the audio source ended early');
          return;
        }
        stopPlayback(true);
        render();
      };
      const epoch = audioContext.currentTime;
      node.start(epoch);
      tick.startedAt = epoch;
    } catch (error) {
      audioFailed(tick, error.message);
      return;
    }
    let lastTime = tick.startedAt, lastProgress = performance.now();
    const advance = now => {
      if (playback !== tick) return;
      if (audioContext.currentTime > lastTime) {
        lastTime = audioContext.currentTime; lastProgress = now;
      } else if (now-lastProgress > 1000) {
        audioFailed(tick, 'the browser audio clock is not advancing');
        return;
      }
      const frame = playbackFrame(tick);
      if (view.frame !== frame) {
        view.frame = frame;
        if (target === 'record') {
          $('playhead').style.left = `${pixel(frame)}px`;
          renderTimelineMonitor(timeline);
        } else renderSourceMonitor();
      }
      tick.raf = requestAnimationFrame(advance);
    };
    tick.raf = requestAnimationFrame(advance); render();
  }

  function keyboard(event) {
    if (app.page !== 'edit' || event.defaultPrevented) return;
    const key = event.key.toLowerCase(), target = event.target;
    if (target.closest?.('dialog, [role=dialog]')) return;
    const typing = target.matches?.('input:not([type=range]), textarea, [contenteditable=true]');
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && key === 'z') {
      if (typing && (context().drafts.has(app.timeline.view.clipId) || (target.id === 'titleField' && context().titleDraft !== undefined))) return;
      event.preventDefault(); undo(); return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const timeline = app.timeline, view = timeline.view, index = cutIndex(timeline);
    if (key === 'escape') {
      event.preventDefault();
      if (finishGesture(false) || discardTitle() || discardZoom()) return;
      if (clipMode(view.mode)) { setMode('select'); return; }
      if (index > 0) {
        view.cutKey = null; view.compare = false; limited = false; context().message = ''; app.notify();
      }
      return;
    }
    if (key === 'f9') { event.preventDefault(); insert(); return; }
    if (typing || target.matches?.('input')) return;
    if (key === 'a' || key === 't') {
      event.preventDefault(); setMode(key === 'a' ? 'select' : 'trim');
    } else if (key === 'i' || key === 'o') {
      event.preventDefault(); mark(key === 'i' ? 'inMark' : 'outMark');
    } else if ((event.code === 'Comma' || event.code === 'Period') && (index > 0 || clipMode(view.mode))) {
      event.preventDefault(); stepTrim((event.code === 'Comma' ? -1 : 1)*(event.shiftKey ? 5 : 1));
    } else if (target.classList?.contains('edge') && (key === 'arrowup' || key === 'arrowdown') && index > 0) {
      event.preventDefault();
      const next = timeline.clips[clamp(index+(key === 'arrowup' ? -1 : 1), 1, timeline.clips.length-1)];
      if (chooseCut(next.id, view.side)) cuts.get(next.id).buttons[view.side].focus({preventScroll:true});
    } else if (key === ' ' && !target.closest?.('button')) {
      event.preventDefault(); togglePlayback('record');
    }
  }

  function mount(element) {
    root = element;
    statusPreview = document.createElement('output');
    statusPreview.id = 'statusPreview';
    statusPreview.hidden = true;
    statusPreview.setAttribute('aria-hidden', 'true');
    $('status').after(statusPreview);
    // Keep trim comparison readbacks on one raster path from the first frame.
    for (const id of ['recordA', 'recordB']) $(id).getContext('2d', {willReadFrequently:true});
    titleClip = segment($('titles'), 'title-clip', 'Text', selectTitle);
    titleClip.item.dataset.editFocus = 'title:v2';
    railBed = segment($('bed'), 'audio music', 'Rail Bed.wav');
    $('poolBtn').addEventListener('click', () => { poolVisible = !poolVisible; render(); });
    $('insBtn').addEventListener('click', () => {
      const view = app.timeline.view; view.inspector = !view.inspector; app.notify();
    });
    $('undoBtn').addEventListener('click', undo);
    $('selectBtn').addEventListener('click', () => setMode('select'));
    $('trimBtn').addEventListener('click', () => setMode('trim'));
    $('slipBtn').addEventListener('click', () => setMode('slip'));
    $('slideBtn').addEventListener('click', () => setMode('slide'));
    $('dissolveBtn').addEventListener('click', toggleDissolve);
    $('cutBtn').addEventListener('click', () => {
      const key = signalCut(app.timeline)?.id;
      if (key != null && chooseCut(key, 'roll')) cuts.get(key).buttons.roll.focus({preventScroll:true});
    });
    $('compareBtn').addEventListener('click', () => {
      if (gesture) return;
      stopPlayback(); const view = app.timeline.view; view.compare = !view.compare; render();
    });
    $('insertBtn').addEventListener('click', insert);
    $('less').addEventListener('click', () => stepTrim(-1));
    $('more').addEventListener('click', () => stepTrim(1));
    $('markIn').addEventListener('click', () => mark('inMark'));
    $('markOut').addEventListener('click', () => mark('outMark'));
    $('clearMarks').addEventListener('click', () => mark('clear'));
    $('zoomField').addEventListener('input', stageZoom);
    $('transform').addEventListener('submit', applyZoom);
    $('cancelZoom').addEventListener('click', discardZoom);
    $('titleField').addEventListener('input', stageTitle);
    $('titleForm').addEventListener('submit', applyTitle);
    $('cancelTitle').addEventListener('click', discardTitle);
    for (const [prefix, target] of [['src', 'source'], ['rec', 'record']]) {
      $(`${prefix}Seek`).addEventListener('input', event => seek(target, Number(event.target.value)));
      $(`${prefix}Back`).addEventListener('click', () => stepPosition(target, -1));
      $(`${prefix}Forward`).addEventListener('click', () => stepPosition(target, 1));
      $(`${prefix}Play`).addEventListener('click', () => togglePlayback(target));
    }
    $('axis').addEventListener('pointerdown', event => {
      if (event.button === 0) seek('record', Math.round((event.offsetX-8)/unit));
    });
    document.addEventListener('focusin', ({target}) => {
      if (app.page !== 'edit' || $('timelineTabs').contains(target)) return;
      if (root.contains(target) || ['poolBtn', 'insBtn', 'undoBtn'].includes(target.id)) {
        const key = target.dataset.editFocus || (target.id && `#${target.id}`);
        if (key) context().focus = key;
      }
    });
    document.addEventListener('keydown', keyboard);
    monitorSizes.observe($('sourcePicture'));
    new ResizeObserver(() => {
      if (app.page === 'edit' && !root.hidden) {
        renderTimeline(app.timeline);
        renderTimelineMonitor(app.timeline);
      }
    }).observe($('tracks'));
  }

  app.register('edit', {
    mount, render,
    enter() { restoreFocus = true; },
    leave() { finishGesture(false, false); stopPlayback(); limited = false; },
    stopPrivatePlayback() {
      if (!playback) return;
      stopPlayback(false, false);
      renderTransport();
    },
  });
})();
