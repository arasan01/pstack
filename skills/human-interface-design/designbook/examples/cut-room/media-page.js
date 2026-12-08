(() => {
  const app = window.resolve;
  const { fps } = app;
  const clock = frame => app.tc(frame, 0);
  const projectUI = new WeakMap();
  const storagePath = 'Camera originals';
  const iconPaths = {
    drive: '<rect x="2.5" y="5" width="15" height="10" rx="1.5"/><path d="M2.5 11.5h15m-4 1.7h1"/>',
    folder: '<path d="M2.5 5.5H8l1.5 2h8v8h-15z"/>',
    import: '<path d="M2.5 12v4h15v-4M10 3v9m-3-3 3 3 3-3"/>',
    grid: '<rect x="3.5" y="4" width="5" height="4.5"/><rect x="11.5" y="4" width="5" height="4.5"/><rect x="3.5" y="11.5" width="5" height="4.5"/><rect x="11.5" y="11.5" width="5" height="4.5"/>',
    list: '<path d="M4 5h12M4 10h12M4 15h12"/>',
    first: '<path d="M5 4v12m10-11-7 5 7 5z"/>',
    previous: '<path d="M6 5v10m8-9-5 4 5 4z"/>',
    next: '<path d="M14 5v10m-8-9 5 4-5 4z"/>',
    last: '<path d="M15 4v12M5 5l7 5-7 5z"/>',
    play: '<path fill="currentColor" stroke="none" d="m7 4 9 6-9 6z"/>',
    pause: '<path stroke-width="2.5" d="M7 5v10m6-10v10"/>',
    in: '<path d="M12 4H8v12h4"/>',
    out: '<path d="M8 4h4v12H8"/>',
    clear: '<path d="m6 6 8 8m-8 0 8-8"/>'
  };
  const icon = name => `<svg viewBox="0 0 20 20" aria-hidden="true">${iconPaths[name]}</svg>`;
  const button = (action, label, graphic, keys = '') => `<button type="button" data-action="${action}" aria-label="${label}" title="${label}${keys ? ` (${keys})` : ''}"${keys ? ` aria-keyshortcuts="${keys}"` : ''}>${icon(graphic)}</button>`;
  const viewButtons = scope => `<div class="mp-modes" aria-label="${scope} layout">${button(`${scope}-grid`, `${scope} thumbnails`, 'grid')}${button(`${scope}-list`, `${scope} list`, 'list')}</div>`;
  let root, ui, refs, project, frameRequest = 0, drawnSource, drawnFrame, poolKey;
  const sourceAudio = new Map();
  let audioContext, audioNode;

  function mount(section) {
    root = section;
    root.classList.add('resolve-media');
    root.innerHTML = `<div class="mp-workspace">
      <section class="mp-storage mp-pane" aria-label="Media Storage">
        <header class="mp-head"><b>Media Storage</b><span id="mp-storage-count"></span></header>
        <div class="mp-browser">
          <nav id="mp-storage-tree" class="mp-tree" aria-label="Storage locations"></nav>
          <div class="mp-browser-content">
            <header class="mp-path"><span id="mp-storage-path"></span>${viewButtons('Storage')}</header>
            <div id="mp-originals" class="mp-assets" aria-label="Camera clips"></div>
          </div>
        </div>
        <footer class="mp-storage-foot"><button type="button" data-action="import">${icon('import')}Import to Media Pool</button></footer>
      </section>
      <section class="mp-viewer mp-pane" aria-label="Source Viewer">
        <header class="mp-head mp-view-head"><span id="mp-viewer-origin"></span><b id="mp-source-name"></b><time id="mp-clock"></time></header>
        <div class="mp-screen"><canvas id="mp-picture" width="640" height="360" role="img"></canvas></div>
        <div class="mp-transport">
          <div class="mp-scrub">
            <div class="mp-track" aria-hidden="true"><span id="mp-range"></span><i id="mp-in-tick"></i><i id="mp-out-tick"></i></div>
            <input id="mp-seek" type="range" min="0" step="1" aria-label="Source position">
          </div>
          <div class="mp-controls">
            <div class="mp-shuttle">
              ${button('first','First source frame','first')}${button('previous','Previous source frame','previous')}${button('play','Play source','play','Space')}${button('next','Next source frame','next')}${button('last','Last source frame','last')}
            </div>
            <div class="mp-mark-tools" aria-label="Source marks">
              ${button('in','Mark In','in','I')}${button('out','Mark Out','out','O')}${button('clear','Clear source marks','clear','Alt+x')}
            </div>
          </div>
        </div>
        <footer class="mp-readouts"><span>In <time id="mp-in"></time></span><span>Out <time id="mp-out"></time></span><span>Duration <time id="mp-duration"></time></span></footer>
      </section>
      <aside class="mp-metadata mp-pane" aria-label="Metadata">
        <header class="mp-head"><b>Metadata</b><span id="mp-metadata-origin"></span></header>
        <div class="mp-meta-body">
          <b id="mp-metadata-name"></b>
          <div class="mp-meta-path" id="mp-metadata-path"></div>
          <div class="mp-technical"><span>Video</span><span>${fps} fps</span><span>640 × 360</span></div>
          <dl><dt>Reel</dt><dd id="mp-reel"></dd><dt>Start TC</dt><dd><time>00:00:00:00</time></dd><dt>End TC</dt><dd><time id="mp-end"></time></dd><dt>Duration</dt><dd><time id="mp-length"></time></dd><dt>Format</dt><dd>Illustrated frames</dd><dt>Audio</dt><dd>Stereo</dd><dt>Reference</dt><dd id="mp-reference"></dd></dl>
        </div>
      </aside>
      <section class="mp-pool mp-pane" aria-label="Media Pool">
        <header class="mp-head"><b>Media Pool</b><span id="mp-pool-count"></span></header>
        <div id="mp-pool-browser" class="mp-browser">
          <nav id="mp-pool-tree" class="mp-tree" aria-label="Bins"></nav>
          <div class="mp-browser-content">
            <header class="mp-path"><span id="mp-pool-path"></span>${viewButtons('Pool')}</header>
            <div id="mp-assets" class="mp-assets" aria-label="Pooled clips"></div>
          </div>
        </div>
        <footer class="mp-pool-foot"><output id="mp-status" role="status"></output></footer>
      </section>
    </div>`;
    refs = Object.fromEntries(Array.from(root.querySelectorAll('[id]'), el => [el.id.slice(3), el]));
    root.addEventListener('click', click);
    root.addEventListener('dragstart', dragStart);
    refs['pool-browser'].addEventListener('dragover', dragOver);
    refs['pool-browser'].addEventListener('dragleave', event => {
      if (!event.currentTarget.contains(event.relatedTarget)) delete refs['pool-browser'].dataset.drop;
    });
    refs['pool-browser'].addEventListener('drop', drop);
    root.addEventListener('dragend', () => delete refs['pool-browser'].dataset.drop);
    refs.seek.addEventListener('input', () => seek(+refs.seek.value));
    document.addEventListener('keydown', keydown);
  }

  function current() {
    const storage = ui.storageId !== null;
    const id = storage ? ui.storageId : project.sourceId;
    const source = app.sources[id];
    const view = storage
      ? (ui.previews[id] ??= { frame: source.poster, inMark: null, outMark: null })
      : project.sourceViews[id];
    return { source, storage, view };
  }

  function syncProject() {
    if (project === app.project) return;
    stop();
    project = app.project;
    if (!projectUI.has(project)) projectUI.set(project, {
      storageId: project.sourceId === null ? app.sources[0].id : null,
      previews: {}, storageReel: '', poolReel: '', storageLayout: 'grid', poolLayout: 'grid', status: ''
    });
    ui = projectUI.get(project);
    poolKey = null;
  }

  function render() {
    syncProject();
    const { source, storage, view } = current();
    const pooled = project.pool.includes(source.id);
    const origin = storage ? 'Media Storage' : 'Media Pool';
    refs['source-name'].textContent = source.name;
    refs['viewer-origin'].textContent = refs['metadata-origin'].textContent = origin;
    refs.picture.setAttribute('aria-label', `${source.name} source frame`);
    refs.seek.max = source.length - 1;
    refs['metadata-name'].textContent = source.name;
    refs['metadata-path'].textContent = `${storagePath} / ${source.reel}`;
    refs.reel.textContent = source.reel;
    refs.end.textContent = clock(source.length - 1);
    refs.length.textContent = clock(source.length);
    refs.reference.textContent = pooled ? 'In Media Pool' : 'Not imported';
    const importButton = root.querySelector('[data-action="import"]');
    importButton.disabled = !storage || pooled;
    importButton.title = !storage ? 'Select a clip in Media Storage' : pooled ? 'Already in Media Pool' : 'Add a project reference without copying the original';
    root.querySelector('[data-action="clear"]').disabled = view.inMark === null && view.outMark === null;
    refs.status.textContent = ui.status;
    renderBrowsers();
    renderPosition(source, view.frame);
    renderRange(source, view, storage);
  }

  function renderBrowsers() {
    const key = `${project.pool.join(',')}|${ui.storageReel}|${ui.poolReel}|${ui.storageLayout}|${ui.poolLayout}`;
    if (key !== poolKey) {
      poolKey = key;
      const pooled = project.pool.map(id => app.sources[id]);
      renderBrowser('storage', app.sources, ui.storageReel, ui.storageLayout);
      renderBrowser('pool', pooled, ui.poolReel, ui.poolLayout);
    }
    for (const el of refs.originals.querySelectorAll('button[data-id]')) el.setAttribute('aria-pressed', +el.dataset.id === ui.storageId);
    for (const el of refs.assets.querySelectorAll('button[data-id]')) el.setAttribute('aria-pressed', ui.storageId === null && +el.dataset.id === project.sourceId);
  }

  function renderBrowser(scope, sources, reel, layout) {
    const storage = scope === 'storage';
    const tree = refs[`${scope}-tree`];
    const bucket = storage ? refs.originals : refs.assets;
    const path = storage ? storagePath : 'Master';
    const visible = reel ? sources.filter(source => source.reel === reel) : sources;
    const reels = [...new Set(sources.map(source => source.reel))];
    const focus = root.contains(document.activeElement) ? document.activeElement : null;
    const restore = (parent, dataKey) => {
      if (focus && parent.contains(focus)) {
        const value = focus.dataset[dataKey];
        return () => Array.from(parent.querySelectorAll('button')).find(el => el.dataset[dataKey] === value)?.focus({ preventScroll: true });
      }
    };
    const restoreReel = restore(tree, 'reel');
    const restoreClip = restore(bucket, 'id');
    tree.replaceChildren(...['', ...reels].map(value => {
      const el = document.createElement('button');
      el.type = 'button';
      el.dataset.reel = value;
      el.dataset.scope = scope;
      el.setAttribute('aria-current', value === reel ? 'true' : 'false');
      el.innerHTML = icon(storage && !value ? 'drive' : 'folder');
      el.append(value || path);
      return el;
    }));
    restoreReel?.();
    refs[`${scope}-path`].textContent = reel ? `${path} / ${reel}` : path;
    refs[`${scope}-count`].textContent = `${visible.length} ${visible.length === 1 ? 'clip' : 'clips'}`;
    bucket.dataset.layout = layout;
    for (const name of ['grid', 'list']) {
      const label = storage ? 'Storage' : 'Pool';
      root.querySelector(`[data-action="${label}-${name}"]`).setAttribute('aria-pressed', name === layout);
    }
    if (visible.length) bucket.replaceChildren(...visible.map(source => asset(source, storage, layout)));
    else {
      const empty = document.createElement('p');
      empty.textContent = 'No clips in this bin';
      bucket.replaceChildren(empty);
    }
    restoreClip?.();
  }

  function asset(source, storage, layout) {
    const el = document.createElement('button');
    const pooled = project.pool.includes(source.id);
    el.type = 'button';
    el.className = 'mp-asset';
    el.dataset.id = source.id;
    el.dataset.scope = storage ? 'storage' : 'pool';
    el.draggable = storage && !pooled;
    el.setAttribute('aria-label', `${source.name}, ${storage ? (pooled ? 'storage, in Media Pool' : 'storage, not imported') : 'Media Pool'}`);
    el.title = `${source.name} · ${clock(source.length)} · ${source.reel}`;
    const poster = document.createElement('canvas');
    poster.width = 192;
    poster.height = 108;
    poster.setAttribute('aria-hidden', 'true');
    paint(poster, source.id, source.poster);
    const label = document.createElement('span');
    label.className = 'mp-asset-name';
    label.textContent = source.name;
    const info = document.createElement('small');
    info.textContent = layout === 'list' ? `${source.reel} · ${clock(source.length)}` : (storage && !pooled ? 'Not imported' : '');
    el.append(poster, label, info);
    return el;
  }

  function renderPosition(source, frame) {
    if (source.id !== drawnSource || frame !== drawnFrame) {
      paint(refs.picture, source.id, frame);
      drawnSource = source.id;
      drawnFrame = frame;
    }
    refs.seek.value = frame;
    const position = clock(frame);
    refs.clock.textContent = position;
    refs.seek.setAttribute('aria-valuetext', position);
  }

  function renderRange(source, { inMark, outMark }, storage) {
    refs.in.textContent = inMark === null ? '—' : clock(inMark);
    refs.out.textContent = outMark === null ? '—' : clock(outMark);
    const [start, end] = storage ? [inMark ?? 0, (outMark ?? source.length - 1) + 1] : app.markedRange(source.id);
    refs.duration.textContent = clock(end - start);
    refs.range.hidden = inMark === null && outMark === null;
    refs.range.style.left = `${100 * start / source.length}%`;
    refs.range.style.right = `${100 * (source.length - end) / source.length}%`;
    for (const [tick, mark] of [[refs['in-tick'], inMark], [refs['out-tick'], outMark]]) {
      tick.hidden = mark === null;
      if (mark !== null) tick.style.left = `${100 * mark / (source.length - 1)}%`;
    }
  }

  function showPlaying(playing) {
    const el = root.querySelector('[data-action="play"]');
    const label = playing ? 'Pause source' : 'Play source';
    el.innerHTML = icon(playing ? 'pause' : 'play');
    el.setAttribute('aria-label', label);
    el.title = `${label} (Space)`;
  }

  function playAudio(source, from) {
    audioContext ??= new AudioContext();
    if (audioContext.state !== 'running') void audioContext.resume();
    let buffer = sourceAudio.get(source.id);
    if (!buffer) {
      const rate = 24000;
      buffer = audioContext.createBuffer(2, source.length * rate / fps, rate);
      for (let channel = 0; channel < 2; channel++) {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < data.length; i++) data[i] = app.sampleSource(source.id, i / rate, channel);
      }
      sourceAudio.set(source.id, buffer);
    }
    const node = audioContext.createBufferSource();
    node.buffer = buffer;
    node.connect(audioContext.destination);
    node.onended = () => {
      node.disconnect();
      if (audioNode === node) audioNode = null;
    };
    const start = audioContext.currentTime;
    node.start(start, from / fps);
    audioNode = node;
    return start;
  }

  function stop() {
    if (audioNode) {
      audioNode.stop();
      audioNode = null;
    }
    if (!frameRequest) return;
    cancelAnimationFrame(frameRequest);
    frameRequest = 0;
    showPlaying(false);
  }

  function seek(frame) {
    stop();
    const { source, view } = current();
    view.frame = Math.max(0, Math.min(source.length - 1, frame));
    renderPosition(source, view.frame);
  }

  function togglePlayback() {
    if (frameRequest) return stop();
    const { source, view } = current();
    const last = source.length - 1;
    const from = view.frame === last ? 0 : view.frame;
    const start = playAudio(source, from);
    view.frame = from;
    renderPosition(source, from);
    showPlaying(true);
    const advance = () => {
      const elapsedFrame = from + Math.max(0, Math.floor((audioContext.currentTime - start) * fps));
      const frame = Math.min(last, elapsedFrame);
      if (frame !== view.frame) {
        view.frame = frame;
        renderPosition(source, frame);
      }
      if (elapsedFrame < source.length) frameRequest = requestAnimationFrame(advance);
      else {
        frameRequest = 0;
        showPlaying(false);
      }
    };
    frameRequest = requestAnimationFrame(advance);
  }

  function mark(which) {
    const { storage, view } = current();
    if (which === 'clear') view.inMark = view.outMark = null;
    else if (which === 'in') {
      view.inMark = view.frame;
      if (view.outMark !== null && view.outMark < view.frame) view.outMark = null;
    } else {
      view.outMark = view.frame;
      if (view.inMark !== null && view.inMark > view.frame) view.inMark = null;
    }
    if (storage) render();
    else app.notify();
  }

  function selectClip(scope, id) {
    stop();
    ui.status = '';
    ui.storageId = scope === 'storage' ? id : null;
    if (scope === 'pool') project.sourceId = id;
    app.notify();
  }

  function importClip(id) {
    if (project.pool.includes(id)) return;
    stop();
    const source = app.sources[id];
    if (ui.poolReel) ui.poolReel = source.reel;
    ui.storageId = null;
    ui.status = `Added ${source.name} to Media Pool as a reference.`;
    const preview = ui.previews[id];
    if (preview) Object.assign(project.sourceViews[id], preview);
    app.importSource(id);
    refs.assets.querySelector(`[data-id="${id}"]`)?.focus();
  }

  const dragType = 'application/x-resolve-media-source';
  function dragStart(event) {
    const clip = event.target.closest('button[data-id][draggable="true"]');
    if (!clip) return;
    event.dataTransfer.effectAllowed = 'link';
    event.dataTransfer.setData(dragType, clip.dataset.id);
  }

  function dragOver(event) {
    if (!event.dataTransfer.types.includes(dragType)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'link';
    refs['pool-browser'].dataset.drop = '';
  }

  function drop(event) {
    delete refs['pool-browser'].dataset.drop;
    if (!event.dataTransfer.types.includes(dragType)) return;
    event.preventDefault();
    const id = Number(event.dataTransfer.getData(dragType));
    if (Number.isInteger(id) && app.sources[id]) importClip(id);
  }

  function click(event) {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.id !== undefined) return selectClip(el.dataset.scope, +el.dataset.id);
    if (el.dataset.reel !== undefined) {
      ui[`${el.dataset.scope}Reel`] = el.dataset.reel;
      return render();
    }
    const action = el.dataset.action;
    if (action.includes('-')) {
      const [scope, layout] = action.split('-');
      ui[`${scope.toLowerCase()}Layout`] = layout;
      return render();
    }
    const { source, view } = current();
    switch (action) {
      case 'import': return importClip(source.id);
      case 'first': return seek(0);
      case 'last': return seek(source.length - 1);
      case 'previous': return seek(view.frame - 1);
      case 'next': return seek(view.frame + 1);
      case 'play': return togglePlayback();
      case 'in': case 'out': case 'clear': return mark(action);
    }
  }

  function keydown(event) {
    if (app.page !== 'media' || event.defaultPrevented || event.ctrlKey || event.metaKey || event.isComposing ||
        (event.target instanceof Element && event.target.closest('dialog, input:not([type="range"]), select, textarea, [contenteditable]'))) return;
    const key = event.key.toLowerCase();
    if (key === ' ' && !event.altKey && !(event.target instanceof Element && event.target.closest('button, a'))) {
      event.preventDefault();
      if (!event.repeat) togglePlayback();
    } else if ((key === 'i' || key === 'o') && !event.altKey) {
      event.preventDefault();
      mark(key === 'i' ? 'in' : 'out');
    } else if (key === 'x' && event.altKey) {
      event.preventDefault();
      mark('clear');
    } else if ((key === 'arrowleft' || key === 'arrowright') && !event.altKey &&
        !(event.target instanceof Element && event.target.closest('input'))) {
      event.preventDefault();
      seek(current().view.frame + (key === 'arrowleft' ? -1 : 1));
    }
  }

  app.register('media', { mount, enter: render, leave: stop, render, stopPrivatePlayback: stop });
})();
