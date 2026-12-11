const Desk = (() => {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const clone = value => structuredClone(value);
  const canvasWidth = 640;
  const canvasHeight = 360;
  const transitionTypes = ['Fade', 'Cut', 'Fade to Black'];
  const dockNames = { scenes: 'Scenes', sources: 'Sources', mixer: 'Audio Mixer', transitions: 'Scene Transitions', controls: 'Controls' };
  const layouts = {
    'horizontal-top': [4, 4, 8, [1, 1, 2, 2], [3, 1, 2, 2], 3, 1],
    'horizontal-bottom': [4, 4, 8, [1, 3, 2, 2], [3, 3, 2, 2], 1, 1],
    'vertical-left': [4, 4, 8, [1, 1, 2, 2], [1, 3, 2, 2], 1, 3],
    'vertical-right': [4, 4, 8, [3, 1, 2, 2], [3, 3, 2, 2], 1, 1],
    'horizontal-top-18': [6, 6, 18, [1, 1, 3, 3], [4, 1, 3, 3], 4, 1],
    'horizontal-top-24': [6, 6, 24, [2, 1, 2, 2], [4, 1, 2, 2], 3, 1],
    'scenes-only-4': [2, 2, 4], 'scenes-only-9': [3, 3, 9],
    'scenes-only-16': [4, 4, 16], 'scenes-only-25': [5, 5, 25]
  };
  const state = {
    ...createShow(), profileId: null, profiles: {}, studio: true, workspace: 'studio',
    settings: { swap: true, duplicate: true, isolate: true, click: true, doubleClick: false, safe: false, labels: true, layout: 'horizontal-top' },
    selected: {}, pending: null, transition: { type: 'Fade', duration: 300 }, outputs: {},
    projectorOpen: false, takes: 0, zoom: 1, fit: 'window', previewEnabled: true,
    quick: [{ id: 'cut', type: 'Cut', duration: 0 }, { id: 'fade', type: 'Fade', duration: 300 }, { id: 'black', type: 'Fade to Black', duration: 300 }],
    docks: { side: false, locked: false, hidden: {}, floating: {} }
  };
  const collection = () => state.collections[state.collectionId];
  const findScene = (graph, id) => graph.scenes.find(candidate => candidate.id === id);
  const scene = (id = collection().preview) => findScene(collection(), id);
  const histories = new Map();
  const frames = new WeakMap();
  const blackout = new WeakSet();
  const meterHolds = new WeakMap();
  const markup = new WeakMap();
  let audio = [];
  let projectorGrid = null;
  let flight = null;
  let drag = null;
  let popup = null;
  let dialogSubmit = null;
  let dialogCancel = null;
  let dialogFocus = null;
  let studioFocus = null;
  let projectorFocus = null;
  let quickId = 0;
  let revision = 0;
  const params = new URLSearchParams(location.search);
  const embedded = window.parent !== window && params.get('studio') === '1' && Boolean(params.get('instance'));
  let speakerPhase = embedded ? 'waiting' : 'ready';
  let hostForeground = false;

  function status(message) {
    $(state.workspace === 'studio' ? 'status' : 'monitor-status').textContent = message;
  }

  function hasMonitorMode() {
    return Object.values(collection().sources).some(source =>
      source.type === 'audio' && source.monitor && source.monitor !== 'Monitor Off');
  }

  function updateResumeMonitoring() {
    const button = $('resume-monitoring');
    button.hidden = !localPlaybackAvailable() || !hasMonitorMode() ||
      (speakerPhase !== 'paused' && speakerPhase !== 'resuming' && speakerPhase !== 'resumed');
    const label = speakerPhase === 'resumed' ? 'Speaker Monitoring Resumed' : 'Resume Speaker Monitoring';
    if (button.textContent !== label) button.textContent = label;
    button.setAttribute('aria-disabled', speakerPhase !== 'paused');
  }

  function onHostState({ active, visible }) {
    hostForeground = active && visible;
    updateLocalPlayback();
  }

  function localPlaybackAvailable() {
    return hostForeground && !document.hidden;
  }

  function updateLocalPlayback() {
    const available = localPlaybackAvailable();
    if (!available) {
      speakerPhase = 'paused';
      ProgramAudio.allowSpeakers(false);
    } else if (speakerPhase === 'waiting') {
      // The initial active state may arm future monitoring, but never turn on an already selected route.
      speakerPhase = hasMonitorMode() ? 'paused' : 'ready';
      ProgramAudio.allowSpeakers(speakerPhase === 'ready');
    }
    Operations.setLocalReviewAvailable(available);
    updateResumeMonitoring();
  }

  function resumeSpeakerMonitoring(button) {
    if (!localPlaybackAvailable() || speakerPhase !== 'paused' || !button.getClientRects().length) return;
    speakerPhase = 'resuming';
    updateResumeMonitoring();
    void ProgramAudio.start().then(() => {
      if (speakerPhase !== 'resuming') return;
      if (!localPlaybackAvailable()) {
        updateLocalPlayback();
        return;
      }
      syncAudio();
      speakerPhase = 'resumed';
      ProgramAudio.allowSpeakers(true);
      updateResumeMonitoring();
      status('Speaker monitoring resumed.');
    }, error => {
      if (speakerPhase !== 'resuming') return;
      speakerPhase = 'paused';
      updateResumeMonitoring();
      status(`Speaker monitoring unavailable: ${error.message}`);
    });
  }

  function content(node, html) {
    if (markup.get(node) === html) return;
    markup.set(node, html);
    node.innerHTML = html;
  }

  function graphLayers(graph, sceneId, ancestors = []) {
    const current = findScene(graph, sceneId);
    if (!current || ancestors.includes(sceneId)) return [];
    return current.items.flatMap(item => {
      const source = graph.sources[item.source];
      if (!source) return [];
      const { id, ...appearance } = source;
      return [{ ...appearance, ...item, ...(source.type === 'scene' && {
        layers: graphLayers(graph, source.target, [...ancestors, sceneId])
      }) }];
    });
  }

  function snapshot(sceneId = collection().preview) {
    return clone(graphLayers(collection(), sceneId));
  }

  function frameFor(graph, sceneId, studio = state.studio) {
    const layers = clone(graphLayers(graph, sceneId));
    const frame = { sceneId, layers };
    frames.set(frame, { duplicate: studio && state.settings.duplicate, isolate: studio && state.settings.isolate, name: findScene(graph, sceneId)?.name });
    return frame;
  }

  function programLayers(graph, frame = graph.program) {
    const meta = frames.get(frame);
    if (!meta.duplicate) return findScene(graph, frame.sceneId) ? graphLayers(graph, frame.sceneId) : frame.layers;
    if (meta.isolate) return frame.layers;
    return frame.layers.map(layer => {
      const source = graph.sources[layer.source];
      if (!source) return layer;
      const { id, ...appearance } = source;
      return { ...layer, ...appearance, ...(source.type === 'scene' && {
        layers: graphLayers(graph, source.target, [frame.sceneId])
      }) };
    });
  }

  function programName(graph) {
    return findScene(graph, graph.program.sceneId)?.name ?? frames.get(graph.program).name ?? 'No Scene';
  }

  function commitProgram(graph, frame, { black, swap = false, count = false } = {}) {
    const outgoing = graph.program?.sceneId;
    graph.program = frame;
    if (black !== undefined) (black ? blackout.add(graph) : blackout.delete(graph));
    if (swap && outgoing !== frame.sceneId && findScene(graph, outgoing)) graph.preview = outgoing;
    if (count) state.takes++;
  }

  function initializeProgram(graph) {
    if (typeof graph.program === 'object' && graph.program && frames.has(graph.program)) return;
    const id = typeof graph.program === 'string' ? graph.program : graph.program?.sceneId;
    commitProgram(graph, frameFor(graph, findScene(graph, id) ? id : graph.preview));
  }

  function history() {
    if (!histories.has(state.collectionId)) histories.set(state.collectionId, { undo: [], redo: [] });
    return histories.get(state.collectionId);
  }

  function edit(label, operation) {
    const graph = collection();
    const scenesBefore = clone(graph.scenes);
    const sourcesBefore = Object.fromEntries(Object.entries(graph.sources).map(([id, source]) => [id, { ...source }]));
    const result = operation(graph);
    if (result === false) return false;
    const changes = [];
    if (JSON.stringify(scenesBefore) !== JSON.stringify(graph.scenes)) changes.push(['scenes', scenesBefore, clone(graph.scenes)]);
    for (const id of new Set([...Object.keys(sourcesBefore), ...Object.keys(graph.sources)])) {
      const old = sourcesBefore[id];
      const next = graph.sources[id];
      if (!old || !next) {
        if (old || next) changes.push(['source', id, old, next && clone(next)]);
      } else {
        for (const key of new Set([...Object.keys(old), ...Object.keys(next)])) {
          if (!Object.is(old[key], next[key])) changes.push(['field', id, key, old[key], clone(next[key])]);
        }
      }
    }
    if (changes.length) {
      const stack = history();
      stack.undo.push({ label, changes });
      if (stack.undo.length > 100) stack.undo.shift();
      stack.redo.length = 0;
    }
    reconcile(graph);
    render();
    return result;
  }

  function reconcile(graph) {
    if (!findScene(graph, graph.preview)) graph.preview = graph.scenes[0]?.id;
    if (!state.studio && !flight && graph.program.sceneId !== graph.preview) commitProgram(graph, frameFor(graph, graph.preview));
  }

  function restore(from, to) {
    const graph = collection();
    const stack = history();
    const entry = stack[from].pop();
    if (!entry) return;
    const undoing = from === 'undo';
    for (const [kind, ...args] of entry.changes) {
      if (kind === 'scenes') graph.scenes = clone(args[undoing ? 0 : 1]);
      if (kind === 'source') {
        const value = args[undoing ? 1 : 2];
        if (value === undefined) delete graph.sources[args[0]];
        else graph.sources[args[0]] = clone(value);
      }
      if (kind === 'field') {
        const value = args[undoing ? 2 : 3];
        if (value === undefined) delete graph.sources[args[0]][args[1]];
        else graph.sources[args[0]][args[1]] = clone(value);
      }
    }
    stack[to].push(entry);
    reconcile(graph);
    render();
    status(`${undoing ? 'Undo' : 'Redo'} ${entry.label}`);
  }

  function switchCollection(id) {
    if (!state.collections[id]) return;
    abandonFlight();
    state.collectionId = id;
    const graph = collection();
    initializeProgram(graph);
    if (!state.studio && findScene(graph, graph.program.sceneId)) graph.preview = graph.program.sceneId;
    reconcile(graph);
    render();
    status(`Scene Collection: ${collection().name}`);
  }

  function selectScene(id, fromProjector = false) {
    const graph = collection();
    if (!findScene(graph, id)) return;
    graph.preview = id;
    if (!state.studio && (id !== graph.program.sceneId || blackout.has(graph))) {
      const type = state.transition.type === 'Fade to Black' ? 'Fade' : state.transition.type;
      if (!(flight?.graph === graph && flight.target.sceneId === id)) beginTake(type, state.transition.duration, { single: true });
    } else {
      if (!state.studio) abandonFlight();
      render();
      status(fromProjector ? projectorStatus() : `${state.studio ? 'Preview: ' : ''}${scene().name}`);
    }
  }

  function toggleStudio() {
    const graph = collection();
    abandonFlight();
    if (findScene(graph, graph.program.sceneId)) graph.preview = graph.program.sceneId;
    state.studio = !state.studio;
    if (state.studio) state.previewEnabled = true;
    commitProgram(graph, frameFor(graph, graph.preview), { black: false });
    render();
    status(state.studio ? 'Studio Mode enabled' : 'Studio Mode disabled');
  }

  function controlFocus(node = document.activeElement) {
    if (!node || node === document.body) return null;
    if (node.id) return node;
    if (node.dataset.gain) return { gain: node.dataset.gain };
    const action = node.dataset.action;
    const key = node.dataset.id;
    if (!action) return node;
    return { action, key, root: node.closest('[id]')?.id };
  }

  function restoreFocus(saved, fallback) {
    if (!saved) return fallback?.focus({ preventScroll: true });
    const node = saved instanceof HTMLElement ? (saved.isConnected ? saved : $(saved.id)) : saved.gain ?
      $('mixer').querySelector(`[data-gain="${CSS.escape(saved.gain)}"]`) :
      [...($(saved.root) ?? document).querySelectorAll('[data-action]')].find(item =>
        item.dataset.action === saved.action && item.dataset.id === saved.key);
    if (node?.getClientRects().length && !node.disabled) node.focus({ preventScroll: true });
    else fallback?.focus({ preventScroll: true });
  }

  function go(workspace) {
    if (workspace === state.workspace) return;
    endDrag(false);
    if (workspace === 'projector') {
      studioFocus = controlFocus();
      Composer.suspend(Desk);
      state.projectorOpen = true;
    }
    closeDialog();
    closeMenu();
    state.workspace = workspace;
    render();
    if (workspace === 'studio') {
      restoreFocus(studioFocus, $('menu-view'));
      Composer.resume(Desk);
    } else {
      restoreFocus(projectorFocus, $('show-studio'));
    }
  }

  function beginTake(type, duration, { manual = false, single = false } = {}) {
    if (flight) {
      if (!single) return;
      abandonFlight();
    }
    const graph = collection();
    if (!scene()) return;
    const toBlack = type === 'Fade to Black';
    const outgoingBlack = blackout.has(graph);
    const target = toBlack ? graph.program : frameFor(graph, graph.preview);
    const next = { graph, target, manual, toBlack, outgoingBlack, progress: 0, timer: 0 };
    flight = next;
    if (type === 'Cut' || duration === 0) {
      finishTake(next);
      return;
    }
    render();
    const caption = `${type}: ${toBlack ? (outgoingBlack ? 'return from black' : 'to black') : scene().name}`;
    status(state.workspace === 'projector' ? `${projectorStatus()}   ·   ${caption}` : caption);
    if (manual) return;
    const start = performance.now();
    function step(now) {
      if (flight !== next) return;
      next.progress = clamp((now - start) / duration, 0, 1);
      if (next.progress >= 1) finishTake(next);
      else {
        showProgress();
        next.timer = requestAnimationFrame(step);
      }
    }
    next.timer = requestAnimationFrame(step);
  }

  function abandonFlight() {
    if (!flight) return;
    cancelAnimationFrame(flight.timer);
    flight = null;
    showBlend(0);
  }

  function finishTake(current) {
    if (flight !== current) return;
    abandonFlight();
    const black = current.toBlack && !current.outgoingBlack;
    commitProgram(current.graph, current.target, { black, swap: state.studio && state.settings.swap && !current.toBlack, count: true });
    render();
    status(state.workspace === 'projector' ? projectorStatus() : `Program: ${black ? 'Black' : programName(current.graph)}`);
  }

  function manual(value) {
    if (!state.studio || (flight && !flight.manual)) return;
    if (value === 0) {
      if (!flight) return;
      abandonFlight();
      render();
      status('Manual transition canceled');
      return;
    }
    if (!flight) beginTake('Fade', state.transition.duration, { manual: true });
    if (!flight) return;
    flight.progress = value / 100;
    if (value === 100) finishTake(flight);
    else showProgress();
  }

  function showBlend(progress) {
    const tbar = $('tbar');
    const percent = Math.round(progress * 100);
    tbar.value = percent;
    tbar.parentElement.style.setProperty('--blend', `${percent}%`);
    $('blend-position').textContent = `${percent}%`;
  }

  function showProgress() {
    if (!flight) return;
    for (const layer of document.querySelectorAll('.transition-layer')) layer.style.opacity = flight.progress;
    showBlend(flight.progress);
    ProgramAudio.sync(audio, flight.progress);
  }

  function placement(item) {
    return { left: `${item.x / canvasWidth * 100}%`, top: `${item.y / canvasHeight * 100}%`,
      width: `${item.w / canvasWidth * 100}%`, height: `${item.h / canvasHeight * 100}%` };
  }

  function bounds(item) {
    return Object.entries(placement(item)).map(([key, value]) => `${key}:${value}`).join(';');
  }

  function validColor(value, fallback) {
    return typeof value === 'string' && !/[;{}]/.test(value) && CSS.supports('color', value) ? value : fallback;
  }

  function appearance(layer) {
    const visual = {
      brightness: Number(layer.brightness ?? 100) / 100,
      opacity: clamp(Number(layer.opacity ?? 100) / 100, 0, 1),
      rotation: Number(layer.rotation ?? 0)
    };
    if (layer.type === 'color') visual.fill = validColor(layer.color, 'white');
    if (layer.type === 'image') {
      if (typeof layer.imageData === 'string' &&
          /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|svg\+xml);base64,[\w+/=]+$/i.test(layer.imageData)) {
        visual.url = layer.imageData;
      } else if (Object.hasOwn(artwork, layer.art)) visual.svg = artwork[layer.art];
    }
    if (layer.type === 'text') {
      const font = layer.font ?? 'sans-serif';
      visual.label = {
        family: CSS.supports('font-family', font) && !/[;{}]/.test(font) ? font : 'sans-serif',
        size: clamp(Number(layer.fontSize ?? 20), 1, canvasHeight),
        fill: validColor(layer.color, 'white'),
        textCase: ['uppercase', 'lowercase'].includes(layer.transform) ? layer.transform : 'none',
        text: String(layer.text ?? '')
      };
    }
    return visual;
  }

  function picture(layers, editable = false) {
    const items = [];
    // OBS lists the topmost source first; paint it last.
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      if (!layer.visible || layer.type === 'audio') continue;
      const visual = appearance(layer);
      const style = `${bounds(layer)};filter:brightness(${visual.brightness});opacity:${visual.opacity};transform:rotate(${visual.rotation}deg)`;
      let html;
      switch (layer.type) {
        case 'scene': html = picture(layer.layers ?? []); break;
        case 'image': html = visual.url ? `<img src="${esc(visual.url)}" alt="" draggable="false">` : visual.svg ?? ''; break;
        case 'color': html = `<span class="fill" style="position:absolute;inset:0;background:${esc(visual.fill)}"></span>`; break;
        case 'text': {
          const { family, size, fill, textCase, text } = visual.label;
          html = `<span class="layer-text" style="color:${esc(fill)};font:600 ${size / canvasWidth * 100}cqw/1.1 ${esc(family)};text-transform:${textCase}">${esc(text)}</span>`;
          break;
        }
        default: continue;
      }
      items.push(`<span class="layer layer-${layer.type}" style="position:absolute;${style}"${editable ? ` data-layer="${esc(layer.id)}"` : ''}>${html}</span>`);
    }
    return items.join('');
  }

  function programComposition(graph) {
    const outgoing = blackout.has(graph) ? [] : programLayers(graph);
    const current = flight?.graph === graph ? flight : null;
    const incoming = !current ? null : current.toBlack && !current.outgoingBlack ? [] : programLayers(graph, current.target);
    return { outgoing, incoming };
  }

  function programPicture(graph) {
    const composition = programComposition(graph);
    const base = picture(composition.outgoing);
    if (!composition.incoming) return base;
    return `${base}<span class="transition-layer" style="position:absolute;inset:0;background:#000;opacity:${flight.progress}">${picture(composition.incoming)}</span>`;
  }

  function openProgramCanvas(options) {
    let preparedRevision = -1;
    const frame = { composition: null, progress: 0 };
    return ProgramCanvas.open(options, { width: canvasWidth, height: canvasHeight }, () => {
      const graph = collection();
      if (preparedRevision !== revision) {
        preparedRevision = revision;
        frame.composition = programComposition(graph);
      }
      frame.progress = flight?.graph === graph ? flight.progress : 0;
      return frame;
    }, appearance);
  }

  function renderStage() {
    const graph = collection();
    const preview = $('preview-picture');
    const target = scene();
    const layers = graphLayers(graph, graph.preview);
    const item = target?.items.find(candidate => candidate.id === state.selected[target.id]);
    const visualSelection = item?.visible && graph.sources[item.source] && graph.sources[item.source].type !== 'audio';
    const selected = visualSelection ? `<div class="selection-box${item.locked ? ' locked' : ''}" data-layer="${esc(item.id)}" style="position:absolute;${bounds(item)};transform:rotate(${Number(item.rotation ?? 0)}deg)">${item.locked ? '' : ['nw', 'ne', 'sw', 'se'].map(corner => `<span class="handle ${corner}" data-corner="${corner}"></span>`).join('')}</div>` : '';
    const single = !state.studio && (flight || blackout.has(graph));
    preview.innerHTML = state.previewEnabled ? (single ? programPicture(graph) : picture(layers, true) + selected) : '';
    $('program-picture').innerHTML = state.studio ? programPicture(graph) : '';
    $('preview-label').textContent = state.studio ? `Preview: ${target?.name ?? 'No Scene'}` : programName(graph);
    $('program-label').textContent = `Program: ${blackout.has(graph) ? 'Black' : programName(graph)}`;
    $('rail').hidden = !state.studio;
    $('program-monitor').hidden = !state.studio;
    $('switcher').classList.toggle('single', !state.studio);
    $('studio-mode').setAttribute('aria-pressed', state.studio);
    $('preview-fit').value = state.fit;
    scalePreview();
  }

  function scalePreview() {
    const preview = $('preview-picture');
    const canvas = preview.parentElement;
    const width = Math.min(canvas.clientWidth, canvas.clientHeight * 16 / 9);
    const base = state.fit === 'window' ? width : state.fit === 'canvas' ? canvasWidth : outputWidth();
    preview.style.width = base ? `${Math.round(base * state.zoom)}px` : '';
    preview.style.height = base ? `${Math.round(base * state.zoom * 9 / 16)}px` : '';
    $('preview-zoom').textContent = `${Math.round(state.zoom * 100)}%`;
  }

  function outputWidth() {
    const profile = state.profiles[state.profileId];
    return Number(profile?.video?.outputWidth ?? profile?.outputWidth) || canvasWidth / 2;
  }

  function zoomBy(factor, reset = false) {
    state.zoom = reset ? 1 : clamp(state.zoom * factor, 0.125, 4);
    scalePreview();
  }

  function itemButton(action, id, title, content, attrs = '') {
    return `<button type="button" data-action="${action}" data-id="${esc(id)}" ${attrs} aria-label="${esc(title)}">${content}</button>`;
  }

  function renderScenes() {
    const graph = collection();
    const current = scene();
    content($('scenes'), graph.scenes.map(candidate => {
      const active = candidate.id === graph.preview;
      const live = candidate.id === graph.program.sceneId && !blackout.has(graph);
      const thumbnail = `<span class="picture scene-shot" aria-hidden="true">${picture(graphLayers(graph, candidate.id))}</span>`;
      const key = itemButton('select-scene', candidate.id, candidate.name, `${thumbnail}<span class="scene-title">${esc(candidate.name)}</span>`, `aria-pressed="${active}"${live ? ' aria-description="On Program"' : ''}`);
      return `<li class="scene-row${active ? ' selected' : ''}${active && state.studio ? ' prepared' : ''}${live ? ' live' : ''}">${key}</li>`;
    }).join(''));
    const icons = { image: '▧', text: 'T', scene: '▤', color: '■', audio: '♪' };
    content($('sources'), (current?.items ?? []).map(item => {
      const source = graph.sources[item.source];
      const name = source?.name ?? 'Missing Source';
      const unavailable = source ? '' : ' disabled';
      return `<li class="source-row" data-id="${esc(item.id)}">${itemButton('select-item', item.id, name, `<span class="source-icon" aria-hidden="true">${icons[source?.type] ?? '?'}</span><span>${esc(name)}</span>`)}${itemButton('source-eye', item.id, `Show ${name}`, item.visible ? '◉' : '◌', `aria-pressed="${item.visible}" title="Visibility"${unavailable}`)}${itemButton('source-lock', item.id, `Lock ${name}`, item.locked ? '🔒' : '♙', `aria-pressed="${item.locked}" title="Lock"${unavailable}`)}</li>`;
    }).join(''));
    for (const row of $('sources').children) {
      const selected = state.selected[current.id] === row.dataset.id;
      row.classList.toggle('selected', selected);
      row.firstElementChild.setAttribute('aria-pressed', selected);
    }
    const item = current?.items.find(candidate => candidate.id === state.selected[current.id]);
    const source = item && graph.sources[item.source];
    $('source-context').textContent = source?.name ?? (item ? 'Missing Source' : 'No source selected');
    for (const button of document.querySelectorAll('#source-bar [data-action="properties"], #source-bar [data-action="filters"], #dock-sources .dock-footer button:not([data-action="add-source"])')) {
      button.disabled = button.dataset.action === 'properties' || button.dataset.action === 'filters' ? !source : !item;
    }
    for (const button of document.querySelectorAll('#dock-scenes .dock-footer button:not([data-action="add-scene"])')) button.disabled = !current;
    $('resume-properties').hidden = !state.pending;
  }

  function renderTransitions() {
    $('transition-type').value = state.transition.type;
    const timed = state.transition.type !== 'Cut';
    $('duration-wrap').hidden = !timed;
    if (document.activeElement !== $('duration')) $('duration').value = state.transition.duration;
    $('transition').disabled = Boolean(flight) || !scene();
    $('tbar').disabled = Boolean(flight && !flight.manual);
    showBlend(flight?.progress ?? 0);
    $('quick-buttons').innerHTML = state.quick.map(item => itemButton('quick', item.id, `${item.type}${item.duration ? ` (${item.duration}ms)` : ''}`, `${esc(item.type)}${item.duration ? ` <small>(${item.duration}ms)</small>` : ''}`, flight || !scene() ? 'disabled' : '')).join('');
  }

  function audioIds(layers, ids = new Set()) {
    for (const layer of layers) {
      if (!layer.visible) continue;
      if (layer.type === 'audio') ids.add(layer.source);
      if (layer.layers) audioIds(layer.layers, ids);
    }
    return ids;
  }

  function mixerInputs() {
    const graph = collection();
    const composition = programComposition(graph);
    const live = audioIds(composition.outgoing);
    const incoming = composition.incoming ? audioIds(composition.incoming) : live;
    const preview = audioIds(graphLayers(graph, graph.preview));
    return Object.values(graph.sources).filter(source => source.type === 'audio').map(source => {
      const enabled = source.enabled !== false;
      return { source, live: enabled && Boolean(source.global || live.has(source.id)),
        nextLive: enabled && Boolean(source.global || incoming.has(source.id)),
        preview: enabled && preview.has(source.id) };
    });
  }

  const db = value => Number.isFinite(value) ? String(Number(value.toFixed(1))) : '−∞';
  const gainText = value => `${db(Number(value ?? 0))} dB`;
  const meterAt = value => clamp((value + 60) / 60 * 100, 0, 100);
  const routes = source => source.tracks ?? 1;
  const signalLabel = { off: 'No pre-fader input signal', green: 'Pre-fader input signal', yellow: 'Pre-fader input above alignment level',
    red: 'Pre-fader input approaching clip', clip: 'Pre-fader input near full scale', unavailable: 'Audio is not running' };
  const levels = { input: -Infinity, left: -Infinity, right: -Infinity };
  const audioProgress = () => flight?.graph === collection() ? flight.progress : null;

  function syncAudio() {
    ProgramAudio.sync(audio, audioProgress());
  }

  function openProgramAudio() {
    return ProgramAudio.open(mixerInputs, audioProgress);
  }

  function enableAudio(notify) {
    if (ProgramAudio.active()) return;
    void ProgramAudio.start().then(() => {
      syncAudio();
      paintMeters(performance.now());
      if (notify) status('Rehearsal audio enabled. Speakers are off unless you select a Monitor mode.');
    }, error => {
      if (notify) status(`Rehearsal audio unavailable: ${error.message}`);
    });
  }

  function renderMixer() {
    const graph = collection();
    audio = mixerInputs();
    syncAudio();
    content($('mixer'), audio.map(({ source, live, preview }) => {
      const scope = source.global ? 'Global' : live || preview ? 'Active' : 'Inactive';
      const name = esc(source.name);
      const id = esc(source.id);
      return `<section class="channel-strip" data-audio="${id}" data-scope="${scope}" aria-label="${name} · ${scope}">
        <h3>${name}</h3><span class="channel-scope" title="${live ? 'On Program' : preview ? 'In Preview only' : 'No active route'}">${scope}</span>
        <div class="meter-fader hid-fader-layer"><div class="meter-pair hid-meter-bank">
          <i class="meter-l hid-meter-lane" aria-hidden="true"><span class="hid-meter-live"></span></i><i class="meter-r hid-meter-lane" aria-hidden="true"><span class="hid-meter-live"></span></i><b class="hid-meter-peak" aria-hidden="true"></b>
          <span class="input-signal" role="img" aria-label="No pre-fader input signal"></span>
        </div><input class="channel-fader hid-fader hid-fader-vertical hid-fader-hit hid-fader-track" type="range" min="-60" max="12" step="0.1" value="${Number(source.gain ?? 0)}" data-gain="${id}" aria-label="${name} level" aria-valuetext="${gainText(source.gain)}">
        </div>
        <button class="channel-gain" type="button" data-action="exact-gain" data-id="${id}" aria-label="Set ${name} gain">${gainText(source.gain)}</button>
        <output class="channel-peak" aria-live="off" title="Measured Program peak, track 1"></output>
        ${itemButton('mute-audio', source.id, `Mute ${source.name}`, source.muted ? 'Muted' : 'Mute', `aria-pressed="${Boolean(source.muted)}"`)}
        ${itemButton('audio-menu', source.id, `${source.name} options`, '⋮')}
      </section>`;
    }).join('') || 'No audio sources');
    $('audio-scope').textContent = `Program: ${blackout.has(graph) ? 'Black' : programName(graph)}`;
    paintMeters(performance.now());
  }

  function paintMeters(now) {
    if (state.workspace === 'projector') {
      const output = audio.flatMap(({ source, live, nextLive }) => {
        if (!live && !nextLive) return [];
        const peak = ProgramAudio.sample(source, levels) ? Math.max(levels.left, levels.right) : null;
        const value = peak === null ? 'Audio not started' : `${db(peak < -90 ? -Infinity : peak)} dBFS`;
        return [`${source.name} ${gainText(source.gain)} · ${value}`];
      }).join('  |  ');
      if ($('monitor-scope').textContent !== output) $('monitor-scope').textContent = output;
      return;
    }
    const enable = $('enable-audio');
    const active = Boolean(ProgramAudio.active());
    if (enable.disabled !== active) {
      enable.disabled = active;
      enable.textContent = active ? 'Audio enabled' : 'Enable Audio';
    }
    if (state.docks.hidden.mixer) return;
    const strips = $('mixer').children;
    for (let index = 0; index < strips.length; index++) {
      const strip = strips[index];
      const input = audio[index];
      const { source } = input;
      const measured = ProgramAudio.sample(source, levels);
      const left = measured ? levels.left : -Infinity;
      const right = measured ? levels.right : -Infinity;
      const peak = Math.max(left, right);
      const signal = !measured ? 'unavailable' : levels.input < -90 ? 'off' : levels.input >= -0.5 ? 'clip'
        : levels.input >= -9 ? 'red' : levels.input >= -20 ? 'yellow' : 'green';
      if (strip.dataset.input !== signal) {
        strip.dataset.input = signal;
        strip.querySelector('.input-signal').setAttribute('aria-label', signalLabel[signal]);
      }
      let held = meterHolds.get(source);
      if (!held || !measured || source.muted || peak < -90 || held.gain !== source.gain || peak > held.peak || now >= held.until) {
        held = { peak, gain: source.gain, until: now + 1000 };
        meterHolds.set(source, held);
      }
      strip.style.setProperty('--meter-l', `${meterAt(left)}%`);
      strip.style.setProperty('--meter-r', `${meterAt(right)}%`);
      strip.style.setProperty('--hid-meter-held', `${meterAt(held.peak)}%`);
      const output = strip.querySelector('.channel-peak');
      const text = !measured ? 'Not started' : `${db(peak < -90 ? -Infinity : peak)} dBFS`;
      strip.classList.toggle('clipping', peak >= 0);
      if (output.textContent !== text) output.textContent = text;
    }
  }

  function adjustGain(id, value) {
    const source = collection().sources[id];
    source.gain = Number(clamp(Number(value), -60, 12).toFixed(1));
    markup.delete($('mixer'));
    for (const strip of $('mixer').children) {
      if (strip.dataset.audio !== id) continue;
      const fader = strip.querySelector('.channel-fader');
      fader.value = source.gain;
      fader.setAttribute('aria-valuetext', gainText(source.gain));
      strip.querySelector('.channel-gain').textContent = gainText(source.gain);
    }
    syncAudio();
    paintMeters(performance.now());
  }

  function advancedAudio() {
    const inputs = mixerInputs();
    const monitoring = ['Monitor Off', 'Monitor Only (mute output)', 'Monitor and Output'];
    const rows = inputs.map(({ source, live, preview }, index) => {
      const name = esc(source.name);
      const trackLabels = Array.from({ length: 6 }, (_, n) => `<label><input type="checkbox" name="track-${index}-${n}"${routes(source) & (1 << n) ? ' checked' : ''} aria-label="${name} track ${n + 1}">${n + 1}</label>`).join(' ');
      return `<tr><th scope="row">${name}</th><td>${source.global ? 'Global' : live || preview ? 'Active' : 'Inactive'}</td><td><input type="number" name="gain-${index}" min="-60" max="12" step="0.1" value="${Number(source.gain ?? 0)}" aria-label="${name} volume in dB" required> dB</td><td><input type="checkbox" name="mute-${index}" ${source.muted ? 'checked' : ''} aria-label="Mute ${name}"></td><td><input type="checkbox" name="mono-${index}" ${source.mono ? 'checked' : ''} aria-label="${name} mono"></td><td><input type="range" name="balance-${index}" min="-1" max="1" step="0.1" value="${Number(source.balance ?? 0)}" aria-label="${name} stereo balance"></td><td><select name="monitor-${index}" aria-label="${name} audio monitoring">${monitoring.map(mode => `<option${(source.monitor ?? monitoring[0]) === mode ? ' selected' : ''}>${mode}</option>`).join('')}</select></td><td class="audio-tracks">${trackLabels}</td></tr>`;
    }).join('');
    openDialog('Advanced Audio Properties', `<div class="audio-table"><table><thead><tr><th>Name</th><th>Status</th><th>Volume</th><th>Mute</th><th>Mono</th><th>Balance</th><th>Audio Monitoring</th><th>Tracks</th></tr></thead><tbody>${rows}</tbody></table></div><p>Program and recording use track 1. Monitoring can play the generated rehearsal sources through your speakers; it does not use a microphone or other capture device.</p>`, data => {
      inputs.forEach(({ source }, index) => {
        source.gain = Number(data.get(`gain-${index}`));
        source.muted = data.has(`mute-${index}`);
        source.monitor = data.get(`monitor-${index}`);
        source.mono = data.has(`mono-${index}`);
        source.balance = Number(data.get(`balance-${index}`));
        source.tracks = 0;
        for (let track = 0; track < 6; track++) {
          if (data.has(`track-${index}-${track}`)) source.tracks |= 1 << track;
        }
      });
      if (inputs.some(({ source }) => source.monitor !== 'Monitor Off')) enableAudio(true);
      render();
    });
  }

  function gridArea(box) {
    const [column, row, w = 1, h = 1] = box;
    return `grid-area:${row} / ${column} / span ${h} / span ${w};`;
  }

  function projectorStatus() {
    const graph = collection();
    const name = blackout.has(graph) ? 'Black' : programName(graph);
    return `Preview: ${scene()?.name ?? 'No Scene'}   ·   Program: ${name}`;
  }

  function renderProjector() {
    const graph = collection();
    const settings = state.settings;
    const [columns, rows, count, previewBox, programBox, startRow = 1, startColumn = 1] = layouts[settings.layout] ?? layouts['horizontal-top'];
    const multiview = $('multiview');
    const name = blackout.has(graph) ? 'Black' : programName(graph);
    const previewName = scene()?.name ?? 'No Scene';
    const safe = settings.safe ? '<span class="safe-area action-safe"></span><span class="safe-area graphics-safe"></span><span class="safe-area four-three-safe"></span>' : '';
    const image = (label, layers) => `${layers}${safe}${settings.labels ? `<span class="tile-label">${esc(label)}</span>` : ''}`;
    const shownScenes = graph.scenes.filter(candidate => candidate.showInMultiview !== false).slice(0, count);
    const gridKey = JSON.stringify([settings.layout, shownScenes.map(candidate => candidate.id)]);
    if (gridKey !== projectorGrid) {
      projectorGrid = gridKey;
      multiview.dataset.layout = settings.layout;
      multiview.style.gridTemplate = `repeat(${rows},minmax(0,1fr)) / repeat(${columns},minmax(0,1fr))`;
      const monitor = (id, box, tally) => `<figure id="${id}" class="multiview-tile primary ${tally}" style="${gridArea(box)}"><span class="picture"></span></figure>`;
      const monitors = previewBox ? monitor('tile-preview', previewBox, 'preview') + monitor('tile-program', programBox, 'program') : '';
      const perRow = settings.layout === 'vertical-left' || settings.layout === 'vertical-right' ? 2 : columns;
      const tiles = Array.from({ length: count }, (_, index) => {
        const grid = gridArea([startColumn + index % perRow, startRow + Math.floor(index / perRow)]);
        const candidate = shownScenes[index];
        return candidate ? `<button type="button" class="multiview-tile scene-tile" style="${grid}" data-action="cue" data-id="${esc(candidate.id)}"><span class="picture"></span></button>`
          : `<div class="multiview-tile empty" style="${grid}" aria-hidden="true"></div>`;
      }).join('');
      multiview.innerHTML = monitors + tiles;
    }
    if (previewBox) {
      const preview = $('tile-preview');
      const program = $('tile-program');
      const previewLabel = `Preview: ${previewName}`;
      const programLabel = `Program: ${name}`;
      preview.setAttribute('aria-label', previewLabel);
      program.setAttribute('aria-label', programLabel);
      content(preview.firstElementChild, image(previewLabel, picture(graphLayers(graph, graph.preview))));
      content(program.firstElementChild, image(programLabel, programPicture(graph)));
    }
    const buttons = multiview.querySelectorAll('.scene-tile');
    shownScenes.forEach((candidate, index) => {
      const button = buttons[index];
      const live = candidate.id === graph.program.sceneId && !blackout.has(graph);
      const cue = candidate.id === graph.preview && state.studio;
      button.classList.toggle('program', live);
      button.classList.toggle('preview', cue);
      button.setAttribute('aria-label', candidate.name);
      button.setAttribute('aria-description', live ? 'On Program' : cue ? 'In Preview' : 'Scene candidate');
      button.setAttribute('aria-pressed', cue || live);
      button.disabled = !settings.click && !settings.doubleClick;
      content(button.firstElementChild, image(candidate.name, picture(graphLayers(graph, candidate.id))));
    });
    $('monitor-status').textContent = projectorStatus();
    audio = mixerInputs();
    syncAudio();
    paintMeters(performance.now());
  }

  function renderDocks() {
    $('docks').classList.toggle('side-docks', state.docks.side);
    $('studio-body').classList.toggle('side-docks', state.docks.side);
    $('docks').classList.toggle('docks-locked', state.docks.locked);
    for (const id of Object.keys(dockNames)) {
      const dock = $(`dock-${id}`);
      const floating = state.docks.floating[id];
      dock.hidden = Boolean(state.docks.hidden[id]);
      dock.classList.toggle('floating', Boolean(floating));
      dock.style.left = floating ? `${floating.x}px` : '';
      dock.style.top = floating ? `${floating.y}px` : '';
      const header = dock.querySelector('h2');
      if (!header.querySelector('button')) header.insertAdjacentHTML('beforeend', `<span class="dock-window-actions">${itemButton('float-dock', id, `Float ${dockNames[id]}`, '◇')}${itemButton('hide-dock', id, `Hide ${dockNames[id]}`, '×')}</span>`);
      const float = header.querySelector('[data-action="float-dock"]');
      float.disabled = state.docks.locked;
      float.setAttribute('aria-label', `${floating ? 'Dock' : 'Float'} ${dockNames[id]}`);
    }
  }

  function render() {
    revision++;
    const saved = controlFocus();
    $('studio').hidden = state.workspace !== 'studio';
    $('projector').hidden = state.workspace !== 'projector';
    if (state.workspace === 'studio') {
      $('active-profile').textContent = `Profile: ${state.profiles[state.profileId]?.name ?? state.profileId ?? 'Untitled'}`;
      $('active-collection').textContent = `Scenes: ${collection().name}`;
      renderMenus();
      renderDocks();
      renderStage();
      renderScenes();
      renderTransitions();
      renderMixer();
    } else renderProjector();
    if (embedded) updateResumeMonitoring();
    Operations.render(Desk);
    if (!document.activeElement?.getClientRects().length || document.activeElement === document.body) {
      const fallback = state.workspace === 'studio' ? $('menu-view') : $('show-studio');
      restoreFocus(saved, saved ? fallback : undefined);
    }
  }

  function openDialog(title, bodyHTML, onSubmit, options = {}) {
    const box = $('dialog');
    if (box.open) closeDialog();
    $('dialog-title').textContent = title;
    dialogFocus = controlFocus();
    dialogSubmit = onSubmit;
    dialogCancel = options.onCancel;
    $('dialog-content').innerHTML = `<form class="dialog-form"><div class="dialog-body">${bodyHTML}</div><footer class="dialog-footer">${options.footerHTML ?? ''}${onSubmit ? `<button type="submit">${esc(options.submitLabel ?? 'OK')}</button>` : ''}<button type="button" data-action="cancel-dialog">${esc(options.cancelLabel ?? (onSubmit ? 'Cancel' : 'Close'))}</button></footer></form>`;
    box.showModal();
    if (options.initialFocus) box.querySelector(options.initialFocus)?.focus();
    return box;
  }

  function closeDialog() {
    const box = $('dialog');
    if (!box.open) return;
    dialogSubmit = null;
    dialogCancel = null;
    const saved = dialogFocus;
    dialogFocus = null;
    box.close();
    if (saved) restoreFocus(saved, state.workspace === 'studio' ? $('menu-view') : $('show-studio'));
  }

  function cancelDialog() {
    if (dialogCancel?.() !== false) closeDialog();
  }

  const command = (label, action, options) => ({ label, action, ...options });
  const flag = (label, key, disabled = false) => command(label, `setting:${key}`, { checked: state.settings[key], disabled });
  const menuSources = {
    file: ['File', () => Operations.fileMenu(Desk)],
    edit: ['Edit', () => Composer.editMenu(Desk)],
    view: ['View', () => [
      command('Enable Preview', 'enable-preview', { checked: state.previewEnabled, disabled: state.studio }),
      command('Preview Scaling', '', { children: [command('Scale to Window', 'fit:window', { checked: state.fit === 'window' }), command('Canvas', 'fit:canvas', { checked: state.fit === 'canvas' }), command('Output', 'fit:output', { checked: state.fit === 'output' })] }),
      command('Studio Mode', 'studio-mode', { checked: state.studio }), null,
      command('Open Multiview', '', { children: [command('New window', 'projector', { shortcut: 'Ctrl+Shift+M' })] }),
      ...(state.projectorOpen ? [command('Projector - Multiview', 'projector')] : [])
    ]],
    docks: ['Docks', () => [
      ...Object.entries(dockNames).map(([id, label]) => command(label, `dock:${id}`, { checked: !state.docks.hidden[id] })),
      command('Stats', 'stats'), null,
      command('Side Docks', 'side-docks', { checked: state.docks.side }),
      command('Lock Docks', 'lock-docks', { checked: state.docks.locked }),
      command('Reset Docks', 'reset-docks')
    ]],
    profile: ['Profile', () => Operations.profileMenu(Desk)],
    collection: ['Scene Collection', () => Composer.collectionMenu(Desk)],
    tools: ['Tools', () => Operations.toolsMenu(Desk)],
    help: ['Help', () => Operations.helpMenu(Desk)]
  };

  function renderMenus() {
    const nav = $('menu-bar');
    if (!nav.childElementCount) {
      nav.setAttribute('role', 'menubar');
      nav.innerHTML = Object.entries(menuSources).map(([key, [label]], index) => `<button id="menu-${key}" type="button" role="menuitem" aria-haspopup="menu" aria-expanded="false" tabindex="${index ? -1 : 0}" data-menu="${key}">${label}</button>`).join('');
    }
  }

  function menuRows(element, entries) {
    for (const entry of entries) {
      if (!entry || entry.separator) {
        const line = document.createElement('hr');
        line.setAttribute('role', 'separator');
        element.append(line);
        continue;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.setAttribute('role', entry.checked === undefined ? 'menuitem' : 'menuitemcheckbox');
      if (entry.checked !== undefined) button.setAttribute('aria-checked', entry.checked);
      button.disabled = Boolean(entry.disabled);
      button.innerHTML = `<span class="menu-check" aria-hidden="true">${entry.checked ? '✓' : ''}</span><span>${esc(entry.label)}</span><span class="menu-shortcut" aria-hidden="true">${entry.children ? '▸' : esc(entry.shortcut)}</span>`;
      if (entry.children) {
        button.setAttribute('aria-haspopup', 'menu');
        button.setAttribute('aria-expanded', 'false');
        button.addEventListener('click', () => openSubmenu(button, entry.children));
        button.addEventListener('pointerenter', () => {
          if (!button.disabled) openSubmenu(button, entry.children, false);
        });
        button.addEventListener('keydown', event => {
          if (event.key !== 'ArrowRight') return;
          event.preventDefault();
          event.stopPropagation();
          openSubmenu(button, entry.children);
        });
      } else {
        button.dataset.action = entry.action;
        for (const key of ['id', 'value', 'key', 'source', 'scene', 'profile', 'collection']) {
          if (entry[key] !== undefined) button.dataset[key] = entry[key];
        }
        for (const [key, value] of Object.entries(entry.data ?? {})) button.dataset[key] = value;
      }
      element.append(button);
    }
  }

  function makeMenu(entries, x, y, parent = document.body) {
    const element = document.createElement('div');
    element.className = 'native-menu';
    element.setAttribute('role', 'menu');
    element.style.position = 'fixed';
    element.style.zIndex = '100';
    menuRows(element, entries);
    parent.append(element);
    const rect = element.getBoundingClientRect();
    element.style.left = `${clamp(x, 0, Math.max(0, innerWidth - rect.width))}px`;
    element.style.top = `${clamp(y, 0, Math.max(0, innerHeight - rect.height))}px`;
    return element;
  }

  function openSubmenu(button, entries, focus = true) {
    if (popup.subOrigin !== button) {
      popup.sub?.remove();
      popup.subOrigin?.setAttribute('aria-expanded', 'false');
      const rect = button.getBoundingClientRect();
      popup.sub = makeMenu(entries, rect.right - 1, rect.top, popup.parent);
      if (popup.sub.getBoundingClientRect().left < rect.right - 1) popup.sub.style.left = `${Math.max(0, rect.left - popup.sub.offsetWidth)}px`;
      popup.subOrigin = button;
      button.setAttribute('aria-expanded', 'true');
    }
    if (focus) popup.sub.querySelector('button:not(:disabled)')?.focus();
  }

  function openMenu(origin, entries, x, y, focus = true) {
    closeMenu();
    const rect = origin.getBoundingClientRect();
    const parent = origin.closest('dialog[open]') ?? document.body;
    const element = makeMenu(entries, x ?? rect.left, y ?? rect.bottom, parent);
    popup = { origin, element, parent };
    if (origin.hasAttribute('aria-expanded')) origin.setAttribute('aria-expanded', 'true');
    if (focus) element.querySelector('button:not(:disabled)')?.focus();
  }

  function closeMenu(focus = false) {
    if (!popup) return;
    const { element, sub, origin } = popup;
    popup = null;
    element.remove();
    sub?.remove();
    if (origin.hasAttribute('aria-expanded')) origin.setAttribute('aria-expanded', 'false');
    if (focus) origin.focus({ preventScroll: true });
  }

  function openBarMenu(node, toggle = true) {
    if (toggle && popup?.origin === node) return closeMenu(true);
    openMenu(node, menuSources[node.dataset.menu][1]());
  }

  function openProjectorSettings() {
    const options = [['click', 'Click to switch scenes'], ['doubleClick', 'Double-click to transition'], ['labels', 'Show scene names'], ['safe', 'Draw safe areas']];
    const choices = {
      'horizontal-top': 'Horizontal, Top (8 Scenes)', 'horizontal-bottom': 'Horizontal, Bottom (8 Scenes)',
      'vertical-left': 'Vertical, Left (8 Scenes)', 'vertical-right': 'Vertical, Right (8 Scenes)',
      'horizontal-top-18': 'Horizontal, Top (18 Scenes)', 'horizontal-top-24': 'Horizontal, Top (24 Scenes)',
      'scenes-only-4': 'Scenes Only (4 Scenes)', 'scenes-only-9': 'Scenes Only (9 Scenes)',
      'scenes-only-16': 'Scenes Only (16 Scenes)', 'scenes-only-25': 'Scenes Only (25 Scenes)'
    };
    openDialog('Multiview', `<label>Layout <select name="layout">${Object.entries(choices).map(([value, label]) => `<option value="${value}"${value === state.settings.layout ? ' selected' : ''}>${label}</option>`).join('')}</select></label>${options.map(([name, label]) => `<label><input type="checkbox" name="${name}"${state.settings[name] ? ' checked' : ''}> ${label}</label>`).join('')}`, data => {
      for (const [name] of options) state.settings[name] = data.has(name);
      state.settings.layout = data.get('layout');
      render();
    });
  }

  function openQuickSettings(id) {
    const existing = state.quick.find(item => item.id === id);
    const quick = existing ?? { type: state.transition.type, duration: state.transition.duration };
    openDialog(existing ? 'Edit Quick Transition' : 'Add Quick Transition', `<label>Transition <select name="type">${transitionTypes.map(type => `<option${type === quick.type ? ' selected' : ''}>${type}</option>`).join('')}</select></label><label>Duration <input type="number" name="duration" min="50" max="3000" step="1" value="${quick.duration || 300}" required> ms</label>`, data => {
      const type = data.get('type');
      const duration = type === 'Cut' ? 0 : Number(data.get('duration'));
      if (existing) Object.assign(existing, { type, duration });
      else state.quick.push({ id: `quick-${++quickId}`, type, duration });
      render();
    });
  }

  function selectItem(id) {
    const current = scene();
    if (!current) return;
    if (id) state.selected[current.id] = id;
    else delete state.selected[current.id];
    render();
  }

  function coreAction(action, target) {
    const [key, value] = action.split(':');
    const id = target.dataset.id;
    switch (key) {
      case 'projector': go('projector'); break;
      case 'studio': go('studio'); break;
      case 'close-projector':
        go('studio');
        state.projectorOpen = false;
        projectorFocus = null;
        break;
      case 'cancel-dialog': cancelDialog(); break;
      case 'select-scene': selectScene(id); break;
      case 'select-item': selectItem(id); break;
      case 'cue': if (state.settings.click) selectScene(id, true); break;
      case 'studio-mode': toggleStudio(); break;
      case 'transition': beginTake(state.transition.type, state.transition.duration); break;
      case 'quick': {
        const quick = state.quick.find(item => item.id === id);
        beginTake(quick.type, quick.duration);
        break;
      }
      case 'add-quick': openQuickSettings(); break;
      case 'edit-quick': openQuickSettings(id); break;
      case 'remove-quick': state.quick = state.quick.filter(item => item.id !== id); render(); break;
      case 'transition-options': openMenu(target, [flag('Duplicate Scene', 'duplicate'), flag('Duplicate Sources', 'isolate', !state.settings.duplicate), flag('Swap Preview/Program Scenes After Transitioning', 'swap')]); break;
      case 'setting': {
        state.settings[value] = !state.settings[value];
        if (value === 'duplicate' || value === 'isolate') {
          const graph = collection();
          if (findScene(graph, graph.program.sceneId)) commitProgram(graph, frameFor(graph, graph.program.sceneId));
        }
        render();
        break;
      }
      case 'multiview-settings': openProjectorSettings(); break;
      case 'enable-preview': state.previewEnabled = !state.previewEnabled; render(); break;
      case 'fit': state.fit = value; zoomBy(1, true); $('preview-fit').value = value; break;
      case 'zoom-in': zoomBy(1.25); break;
      case 'zoom-out': zoomBy(0.8); break;
      case 'undo': restore('undo', 'redo'); break;
      case 'redo': restore('redo', 'undo'); break;
      case 'dock': state.docks.hidden[value] = !state.docks.hidden[value]; render(); break;
      case 'hide-dock': state.docks.hidden[id] = true; render(); $('menu-docks').focus(); break;
      case 'float-dock': {
        if (!state.docks.locked) {
          const rect = $(`dock-${id}`).getBoundingClientRect();
          state.docks.floating[id] = state.docks.floating[id] ? null : { x: rect.left, y: Math.max(48, rect.top - 30) };
          render();
        }
        break;
      }
      case 'side-docks': state.docks.side = !state.docks.side; render(); break;
      case 'lock-docks': state.docks.locked = !state.docks.locked; render(); break;
      case 'reset-docks': state.docks = { side: false, locked: false, hidden: {}, floating: {} }; render(); break;
      case 'mute-audio': {
        const source = collection().sources[id];
        source.muted = !source.muted;
        render();
        status(`${source.name}: ${source.muted ? 'muted' : 'unmuted'}`);
        break;
      }
      case 'exact-gain': {
        const source = collection().sources[id];
        openDialog(source.name, `<label>Volume <input type="number" name="gain" value="${Number(source.gain ?? 0)}" step="0.1" min="-60" max="12" required autofocus> dB</label>`, data => adjustGain(id, data.get('gain')));
        break;
      }
      case 'audio-menu': {
        const source = collection().sources[id];
        const monitoring = source.monitor && source.monitor !== 'Monitor Off';
        openMenu(target, [command(`Monitor ${source.name}`, 'monitor-audio', { id, checked: Boolean(monitoring) }),
          command('Advanced Audio Properties', 'advanced-audio'), command('Set Volume…', 'exact-gain', { id })]);
        break;
      }
      case 'enable-audio': enableAudio(true); break;
      case 'resume-monitoring': resumeSpeakerMonitoring(target); break;
      case 'monitor-audio': {
        const source = collection().sources[id];
        source.monitor = !source.monitor || source.monitor === 'Monitor Off' ? 'Monitor and Output' : 'Monitor Off';
        if (source.monitor !== 'Monitor Off') enableAudio(true);
        render();
        const mode = source.monitor === 'Monitor Off' ? 'speaker monitoring off'
          : speakerPhase === 'paused' || speakerPhase === 'waiting' ? 'monitor mode set; speakers paused' : 'speaker monitoring on';
        status(`${source.name}: ${mode}`);
        break;
      }
      case 'advanced-audio': advancedAudio(); break;
      default: return false;
    }
    return true;
  }

  function dispatch(action, target) {
    return coreAction(action, target) || Composer.handle(Desk, action, target) || Operations.handle(Desk, action, target);
  }

  function beginSelectionDrag(event, target) {
    if (flight && !state.studio) return;
    const current = scene();
    if (!current) return;
    const preview = $('preview-picture');
    const item = current.items.find(candidate => candidate.id === target?.dataset.layer);
    preview.focus({ preventScroll: true });
    selectItem(item?.id);
    if (!item || item.locked) return;
    const rect = preview.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const origin = { x: item.x, y: item.y, w: item.w, h: item.h };
    const angle = Number(item.rotation ?? 0) * Math.PI / 180;
    const corner = event.target.dataset.corner;
    preview.setPointerCapture(event.pointerId);
    drag = { kind: 'item', pointer: event.pointerId, target: preview, sceneId: current.id, id: item.id, origin, next: origin, corner, angle, x: event.clientX, y: event.clientY, width: rect.width, height: rect.height };
    event.preventDefault();
  }

  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (drag.kind === 'dock') {
      const position = state.docks.floating[drag.id];
      position.x = clamp(drag.origin.x + dx, 0, Math.max(0, innerWidth - 60));
      position.y = clamp(drag.origin.y + dy, 0, Math.max(0, innerHeight - 40));
      renderDocks();
      return;
    }
    const x = dx / drag.width * canvasWidth;
    const y = dy / drag.height * canvasHeight;
    const old = drag.origin;
    if (!drag.corner) drag.next = { ...old, x: old.x + x, y: old.y + y };
    else {
      const west = drag.corner.includes('w');
      const north = drag.corner.includes('n');
      const cos = Math.cos(drag.angle);
      const sin = Math.sin(drag.angle);
      const localX = x * cos + y * sin;
      const localY = y * cos - x * sin;
      const w = Math.max(1, old.w + (west ? -localX : localX));
      const h = Math.max(1, old.h + (north ? -localY : localY));
      const centerX = (w - old.w) * (west ? -0.5 : 0.5);
      const centerY = (h - old.h) * (north ? -0.5 : 0.5);
      drag.next = { x: old.x + (old.w - w) / 2 + centerX * cos - centerY * sin,
        y: old.y + (old.h - h) / 2 + centerX * sin + centerY * cos, w, h };
    }
    for (const layer of drag.target.querySelectorAll('[data-layer]')) {
      if (layer.dataset.layer !== drag.id) continue;
      Object.assign(layer.style, placement(drag.next));
    }
  }

  function endDrag(commit) {
    if (!drag) return;
    const gesture = drag;
    drag = null;
    if (gesture.target.hasPointerCapture(gesture.pointer)) gesture.target.releasePointerCapture(gesture.pointer);
    if (gesture.kind === 'dock') {
      if (!commit) state.docks.floating[gesture.id] = gesture.origin;
      renderDocks();
    } else if (commit && gesture.next !== gesture.origin) {
      edit(gesture.corner ? 'Resize Source' : 'Move Source', graph => {
        const item = findScene(graph, gesture.sceneId).items.find(candidate => candidate.id === gesture.id);
        Object.assign(item, gesture.next);
      });
    } else renderStage();
  }

  function contextMenu(event) {
    const target = event.target;
    const projector = target.closest('#projector');
    const inSources = target.closest('#dock-sources');
    const inScenes = target.closest('#dock-scenes');
    const preview = target.closest('#preview-picture');
    const quick = target.closest('[data-action="quick"]');
    if (!projector && !inSources && !inScenes && !preview && !quick && !target.closest('#program-picture')) return;
    event.preventDefault();
    let entries;
    let origin = target.closest('button') ?? target.closest('[tabindex]') ?? target;
    if (projector) {
      origin = target.closest('button') ?? $('show-studio');
      entries = [command('Multiview Settings…', 'multiview-settings'), flag('Show Scene Names', 'labels'), flag('Draw Safe Areas', 'safe'), null, command('Close', 'close-projector')];
    } else if (quick) {
      entries = [command('Edit Quick Transition…', 'edit-quick', { id: quick.dataset.id }), command('Remove Quick Transition', 'remove-quick', { id: quick.dataset.id })];
    } else if (inScenes) {
      const row = target.closest('.scene-row')?.querySelector('button');
      if (row && state.studio && collection().preview !== row.dataset.id) {
        selectScene(row.dataset.id);
        origin = [...$('scenes').querySelectorAll('button')].find(node => node.dataset.id === row.dataset.id);
      }
      entries = Composer.sceneMenu(Desk);
    } else if (inSources || preview) {
      const id = target.closest('[data-layer]')?.dataset.layer ?? target.closest('.source-row')?.dataset.id;
      if (id && state.selected[scene().id] !== id) {
        selectItem(id);
        origin = preview ?? [...$('sources').querySelectorAll('[data-action="select-item"]')].find(node => node.dataset.id === id);
      }
      entries = Composer.sourceMenu(Desk);
      if (preview) entries = [...entries, null, command('Scale to Window', 'fit:window'), command('Enable Preview', 'enable-preview', { checked: state.previewEnabled, disabled: state.studio })];
    } else entries = [command('Open Multiview', 'projector')];
    const point = event.clientX || event.clientY ? [event.clientX, event.clientY] : [];
    openMenu(origin ?? target, entries, ...point);
  }

  function moveMenuFocus(event) {
    const at = event.target;
    const menu = at.closest('.native-menu');
    const bar = at.closest('[data-menu]');
    if (!menu && !bar) return false;
    if (menu && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      const all = [...menu.querySelectorAll('button:not(:disabled)')];
      const index = all.indexOf(at);
      const next = event.key === 'Home' ? all[0] : event.key === 'End' ? all.at(-1) : all[(index + (event.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length];
      next?.focus();
      return true;
    }
    if (bar && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      openBarMenu(bar, false);
      if (event.key === 'ArrowUp') [...popup.element.querySelectorAll('button:not(:disabled)')].at(-1)?.focus();
      return true;
    }
    if (menu && popup?.sub === menu && event.key === 'ArrowLeft') {
      popup.sub.remove();
      popup.sub = null;
      popup.subOrigin.setAttribute('aria-expanded', 'false');
      popup.subOrigin.focus();
      popup.subOrigin = null;
      return true;
    }
    const barItem = bar ?? popup?.origin;
    if (barItem?.dataset.menu && ['ArrowRight', 'ArrowLeft'].includes(event.key)) {
      const all = [...$('menu-bar').querySelectorAll('button')];
      const next = all[(all.indexOf(barItem) + (event.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
      for (const node of all) node.tabIndex = node === next ? 0 : -1;
      if (popup) openBarMenu(next, false);
      else next.focus();
      return true;
    }
    return false;
  }

  function shortcutAction(entries, shortcut) {
    for (const entry of entries) {
      if (!entry || entry.disabled) continue;
      if (entry.shortcut === shortcut) return entry.action;
      if (entry.children) {
        const action = shortcutAction(entry.children, shortcut);
        if (action) return action;
      }
    }
  }

  function keyboard(event) {
    const { key, target } = event;
    const modified = event.ctrlKey || event.metaKey;
    if ((modified && event.shiftKey && key.toLowerCase() === 'm') || (event.altKey && key.toLowerCase() === 'm')) {
      event.preventDefault();
      go(state.workspace === 'studio' ? 'projector' : 'studio');
      return;
    }
    if (key === 'Escape') {
      if (popup) closeMenu(true);
      else if (drag) endDrag(false);
      else if (document.querySelector('dialog[open]')) return;
      else if (flight?.manual) manual(0);
      else if (state.workspace === 'projector') coreAction('close-projector', target);
      else return;
      event.preventDefault();
      return;
    }
    if (key === 'Tab' && popup) closeMenu(true);
    if (moveMenuFocus(event)) {
      event.preventDefault();
      return;
    }
    if ((key === 'ContextMenu' || (key === 'F10' && event.shiftKey)) &&
      target.closest('#projector,#scenes,#sources,#preview-picture,#program-picture,#quick-buttons')) {
      event.preventDefault();
      contextMenu(event);
      return;
    }
    if (target.dataset.action === 'cue' && moveTileFocus(target, key)) {
      event.preventDefault();
      return;
    }
    if (target.dataset.action === 'cue' && key === 'Enter' && state.settings.doubleClick && (modified || !state.settings.click)) {
      event.preventDefault();
      selectScene(target.dataset.id, true);
      if (state.studio) Desk.take();
      return;
    }
    if (target.dataset.gain && key.startsWith('Arrow')) {
      const direction = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[key];
      if (direction) {
        event.preventDefault();
        adjustGain(target.dataset.gain, target.valueAsNumber + direction * (event.shiftKey ? 0.1 : 1));
        return;
      }
    }
    if (target.closest('input,textarea,select,[contenteditable="true"],dialog')) return;
    if (Operations.keydown(Desk, event)) {
      event.preventDefault();
      return;
    }
    if (state.workspace === 'studio' && modified && !event.altKey) {
      const shortcut = `Ctrl+${event.shiftKey ? 'Shift+' : ''}${key.toUpperCase()}`;
      const action = shortcut === 'Ctrl+Y' ? 'redo' : shortcutAction(Composer.editMenu(Desk), shortcut);
      if (action && dispatch(action, $('preview-picture'))) {
        event.preventDefault();
        return;
      }
    }
    if (target === $('preview-picture') && key.startsWith('Arrow')) {
      const current = scene();
      const item = current?.items.find(candidate => candidate.id === state.selected[current.id]);
      if (!item || item.locked) return;
      const step = event.shiftKey ? 10 : 1;
      const movement = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[key];
      if (!movement) return;
      event.preventDefault();
      edit('Move Source', () => {
        item.x += movement[0];
        item.y += movement[1];
      });
    }
  }

  function moveTileFocus(tile, key) {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    if (!direction) return false;
    const origin = tile.getBoundingClientRect();
    const [dx, dy] = direction;
    let candidate = null;
    let distance = Infinity;
    for (const other of $('multiview').querySelectorAll('.scene-tile:not(:disabled)')) {
      const rect = other.getBoundingClientRect();
      const x = rect.left - origin.left;
      const y = rect.top - origin.top;
      const forward = x * dx + y * dy;
      if (forward <= 1) continue;
      const weight = forward + 4 * Math.abs(y * dx - x * dy);
      if (weight >= distance) continue;
      candidate = other;
      distance = weight;
    }
    candidate?.focus();
    return true;
  }

  function initialize() {
    for (const graph of Object.values(state.collections)) initializeProgram(graph);
    if (embedded) ProgramAudio.allowSpeakers(false);
    Operations.initialize(Desk);
    const preview = $('preview-picture');
    preview.tabIndex = 0;
    preview.setAttribute('aria-label', 'Preview canvas');
    preview.parentElement.tabIndex = 0;
    preview.parentElement.setAttribute('aria-label', 'Preview viewport');
    $('preview-fit').title = 'Zoomed views can be scrolled';
    $('projector-title').insertAdjacentHTML('afterend', '<button type="button" data-action="multiview-settings" aria-label="Multiview Settings" title="Multiview Settings">⚙</button>');
    $('audio-scope').insertAdjacentHTML('afterend', '<button id="enable-audio" type="button" data-action="enable-audio" title="Start synthetic rehearsal inputs without turning on speakers">Enable Audio</button>');
    if (embedded) $('enable-audio').insertAdjacentHTML('afterend', '<button id="resume-monitoring" type="button" data-action="resume-monitoring" hidden>Resume Speaker Monitoring</button>');
    document.addEventListener('click', event => {
      if (event.isTrusted && !event.target.closest('[data-action="enable-audio"]')) enableAudio(false);
    }, { capture: true, once: true });
    new ResizeObserver(scalePreview).observe(preview.parentElement);
    document.addEventListener('click', event => {
      const at = event.target;
      const menu = at.closest('[data-menu]');
      if (menu) return openBarMenu(menu);
      const target = at.closest('[data-action]');
      if (!target || target.disabled) {
        if (!at.closest('.native-menu')) closeMenu();
        return;
      }
      if (target.id === 'resume-monitoring' && !event.isTrusted) return;
      if (target.closest('.native-menu')) closeMenu(true);
      else closeMenu();
      dispatch(target.dataset.action, target);
    });
    document.addEventListener('pointerover', event => {
      const item = event.target.closest('[data-menu]');
      if (item && popup?.origin.dataset.menu && popup.origin !== item) openBarMenu(item, false);
    });
    document.addEventListener('contextmenu', contextMenu);
    document.addEventListener('dblclick', event => {
      const candidate = event.target.closest('[data-action="cue"]');
      if (candidate && !candidate.disabled && state.settings.doubleClick) {
        selectScene(candidate.dataset.id, true);
        if (state.studio) Desk.take();
      }
      if (event.target.closest('[data-action="select-item"]')) dispatch('properties', $('properties'));
    });
    document.addEventListener('keydown', keyboard);
    $('multiview').addEventListener('focusin', event => {
      if (event.target.dataset.action === 'cue') projectorFocus = controlFocus(event.target);
    });
    document.addEventListener('input', event => {
      const input = event.target;
      if (input.id === 'tbar') manual(input.valueAsNumber);
      if (input.dataset.gain) adjustGain(input.dataset.gain, input.valueAsNumber);
    });
    document.addEventListener('change', event => {
      const input = event.target;
      if (input.id === 'transition-type') {
        state.transition.type = input.value;
        renderTransitions();
      } else if (input.id === 'duration') {
        state.transition.duration = clamp(input.valueAsNumber || state.transition.duration, 50, 3000);
        input.value = state.transition.duration;
      } else if (input.id === 'preview-fit') coreAction(`fit:${input.value}`, input);
    });
    $('dialog').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.target;
      if (dialogSubmit?.(new FormData(form)) !== false && form.isConnected && $('dialog').open && $('dialog').contains(form)) closeDialog();
    });
    $('dialog').addEventListener('cancel', event => {
      event.preventDefault();
      cancelDialog();
    });
    preview.addEventListener('pointerdown', event => {
      if (event.button === 0 && state.previewEnabled) beginSelectionDrag(event, event.target.closest('[data-layer]'));
    });
    $('docks').addEventListener('pointerdown', event => {
      const title = event.target.closest('.dock.floating h2');
      if (!title || event.button !== 0 || state.docks.locked || event.target.closest('button')) return;
      const id = title.closest('.dock').id.slice(5);
      title.setPointerCapture(event.pointerId);
      drag = { kind: 'dock', id, target: title, pointer: event.pointerId, x: event.clientX, y: event.clientY, origin: { ...state.docks.floating[id] } };
    });
    document.addEventListener('pointermove', moveDrag);
    document.addEventListener('pointerup', event => { if (event.pointerId === drag?.pointer) endDrag(true); });
    document.addEventListener('pointercancel', event => { if (event.pointerId === drag?.pointer) endDrag(false); });
    window.addEventListener('blur', () => endDrag(false));
    render();
    status(`Scene Collection: ${collection().name}`);
    if (embedded) {
      Operations.setLocalReviewAvailable(false);
      document.addEventListener('visibilitychange', updateLocalPlayback);
      window.StudioApp.connect({ id: 'cue-desk', onState: onHostState });
    }
    setInterval(() => {
      if (!document.hidden) paintMeters(performance.now());
    }, 120);
  }

  return { state, $, esc, render, status, openDialog, closeDialog, collection, scene, edit, snapshot, picture, switchCollection, go, selectScene,
    programView: () => {
      const graph = collection();
      return blackout.has(graph) ? { name: 'Black', layers: [] } : { name: programName(graph), layers: programLayers(graph) };
    },
    openProgramCanvas,
    openProgramAudio,
    take: () => state.studio && beginTake(state.transition.type, state.transition.duration),
    undo: () => restore('undo', 'redo'), redo: () => restore('redo', 'undo'),
    undoLabel: () => history().undo.at(-1)?.label, redoLabel: () => history().redo.at(-1)?.label, initialize };
})();

Desk.initialize();
