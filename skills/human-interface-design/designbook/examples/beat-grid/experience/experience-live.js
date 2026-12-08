(() => {
  'use strict';

  const BAR = 16;
  const views = new WeakMap();
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const mod = (value, size) => ((value % size) + size) % size;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const span = region => Math.max(1, region.sourceLength ?? region.length);
  const end = region => region.start + region.length;
  const tick = value => Math.round(value * 1000) / 1000;
  const quadrature = [['32','2 Bars'],['16','1 Bar'],['8','1/2 Note'],['4','1/4 Note'],['2','1/8 Note'],['1','1/16 Note'],['0','Off']];
  const svg = path => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const soundType = 'application/x-beat-sound';
  const icons = {
    loop: svg('M3 3h4v4H3zM10 3h4v4h-4zM17 3h4v4h-4zM3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4zM3 17h4v4H3zM10 17h4v4h-4zM17 17h4v4h-4z'),
    tracks: svg('M3 4h18v3H3zM3 10h15v3H3zM3 16h18v3H3z'),
    drums: svg('M4 5h16v14H4zM7 8h3m4 0h3M7 12h3m4 0h3M7 16h3m4 0h3'),
    instrument: svg('M3 6h18v12H3zm4 0v12m5-12v12m5-12v12M8 6v6m5-6v6m5-6v6'),
    audio: svg('M12 3a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zm-6 9v1a6 6 0 0 0 12 0v-1m-6 7v3m-4 0h8'),
    arm: svg('M3 4h6m-6 4h6m-6 4h6m3-8h8v8m0-4h-5l-3 3m-6 8h12m-9-3-3 3 3 3'),
    trigger: svg('m7 15 5-5 5 5'),
    failover: svg('m8 7-5 5 5 5m8-10 5 5-5 5'),
    plus: svg('M12 5v14M5 12h14'),
  };
  const symbols = { play: '▶', stop: '■', queue: '◌', tracks: '▸', live: '◂', pause: 'Ⅱ' };
  const keyFor = (sceneId, trackId) => `${sceneId}/${trackId}`;
  const trackOf = (project, id) => project.tracks.find(track => track.id === id);
  const sceneOf = (project, id) => project.live.scenes.find(scene => scene.id === id);
  const cellAt = (project, sceneId, trackId) => project.live.cells.find(cell => cell.sceneId === sceneId && cell.region.trackId === trackId);
  const locate = (project, regionId) => project.live.cells.find(cell => cell.region.id === regionId);
  const takeCopy = (region, id, trackId = region.trackId) => ({ ...structuredClone(region), id, trackId, start: 0 });
  const friendlyKind = kind => ({ pattern:'Pattern', midi:'MIDI', audio:'Audio' })[kind];
  const isCompatible = (track, region) => !!track && (track.kind === 'audio') === (region.kind === 'audio');
  const control = (act, content, label, extra = '') => `<button type="button" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${content}</button>`;

  function initialize(project) {
    if (project.live) { project.live.quantum ??= BAR; return project.live; }
    const markers = project.markers || [];
    const used = markers.length > 0 && project.regions.length > 0;
    const sections = used ? markers.map(marker => ({ name: marker.name, start: marker.start })) : [];
    const scenes = [...sections.map((section, i) => ({ id: `scene-${i + 1}`, name: section.name })), ...Array.from({ length: Math.max(2, 6 - sections.length) }, (_, i) => ({ id: `scene-${sections.length + i + 1}`, name: `${sections.length + i + 1}` }))];
    const cells = [];
    sections.forEach((section, i) => {
      const next = sections[i + 1]?.start ?? project.bars * BAR;
      const available = project.regions.filter(region => region.start >= section.start && region.start < next);
      for (const track of project.tracks) {
        const region = available.find(item => item.trackId === track.id);
        if (region) cells.push({ sceneId: scenes[i].id, region: takeCopy(region, `cell-${i + 1}-${region.id}`) });
      }
    });
    project.live = { scenes, cells, quantum: 16 };
    return project.live;
  }

  function getView(app) {
    let view = views.get(app);
    if (!view) {
      view = { root: document.getElementById('live'), scenes: new Set(), scene: null, slot: null, armed: false, edit: false };
      views.set(app, view);
      view.root.classList.add('lp-live');
      bind(app, view);
    }
    app.ui.live ??= { running: {}, ownership: {}, pending: {}, paused: {} };
    app.ui.live.pending ??= {};
    app.ui.live.paused ??= {};
    app.liveCommitted ??= (trackId, entry) => onCommitted(app, trackId, entry);
    if (view.document !== app.project) {
      if (view.document) {
        app.ui.live = { running: {}, ownership: {}, pending: {}, paused: {} };
        view.scenes.clear();
        view.scene = null;
        view.slot = null;
        view.armed = false;
        view.take = null;
        view.wasPlaying = false;
        view.position = 0;
      }
      view.document = app.project;
    }
    return view;
  }

  function radial(app, region) {
    const n = 48;
    let levels = new Float32Array(n);
    if (region.kind === 'audio' && region.wave) levels = app.audio.waveform(region, n);
    else if (region.kind === 'midi') {
      for (const note of region.notes || []) {
        const from = clamp(Math.floor(note.start / span(region) * n), 0, n - 1);
        const to = clamp(Math.ceil((note.start + note.length) / span(region) * n), from + 1, n);
        for (let i = from; i < to; i++) levels[i] = Math.max(levels[i], note.velocity / 127);
      }
    } else if (region.pattern) {
      for (const row of region.pattern.rows) row.steps.forEach((step, i) => {
        if (!step.on || row.mute || i >= region.pattern.length || i * region.pattern.rate >= span(region)) return;
        const index = Math.floor(i * region.pattern.rate / span(region) * n);
        levels[index] = Math.max(levels[index], step.velocity / 127);
      });
    }
    let lines = '';
    for (let i = 0; i < n; i++) {
      const power = Math.min(1, levels[i] * (region.kind === 'audio' ? 2.3 : 1));
      if (power < .04) continue;
      const angle = i / n * 2 * Math.PI - Math.PI / 2;
      const point = radius => `${(24 + Math.cos(angle) * radius).toFixed(1)} ${(24 + Math.sin(angle) * radius).toFixed(1)}`;
      lines += `M${point(14 - power * 2)}L${point(14 + power * 7)}`;
    }
    return `<span class="ll-circle" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="14" fill="none" stroke="currentColor" stroke-width=".9" opacity=".9" stroke-dasharray="1 1"/><path d="${lines}" stroke="currentColor" fill="none" stroke-width="1.1"/><circle cx="24" cy="24" r="19" pathLength="100" fill="none" stroke="#fff" stroke-width="2" class="ll-progress"/></svg></span>`;
  }

  function modeControls(app) {
    const main = app.ui.main;
    return control('view-live', icons.loop, 'Show Live Loops Grid (⌥V)', `aria-pressed="${main !== 'tracks'}"`) +
      control('view-tracks', icons.tracks, 'Show Tracks Area (⌥B for both)', `aria-pressed="${main !== 'live'}"`);
  }

  function trackHeader(app, track, index) {
    const id = esc(track.id), name = esc(track.name);
    const toggles = ['mute','solo'].map(act => control(act, act[0].toUpperCase(), `${act === 'mute' ? 'Mute' : 'Solo'} ${track.name}`, `data-track="${id}" aria-pressed="${!!track[act]}"`));
    return `<div class="ll-track${app.ui.track === track.id ? ' is-selected' : ''}" style="--track-color:${esc(track.color)}">
      <span class="ll-track-no">${index + 1}</span><span class="ll-track-icon">${icons[track.kind]}</span>
      <button type="button" class="ll-track-name" data-track="${id}" data-act="track" data-focus="track-${id}" title="${name}">${name}</button>
      <div class="ll-track-switches">${toggles.join('')}</div><span class="ll-track-level" aria-hidden="true" data-meter="${id}" style="--ll-volume:${track.volume * 100}%"><i></i></span>
    </div>`;
  }

  function render(app) {
    const view = getView(app);
    const { root } = view;
    const old = { x: view.scroll?.scrollLeft || 0, y: view.scroll?.scrollTop || 0, focus: root.contains(document.activeElement) ? document.activeElement.dataset.focus : null };
    const project = app.project;
    const { scenes, cells, quantum } = project.live;
    const lookup = new Map(cells.map(cell => [keyFor(cell.sceneId, cell.region.trackId), cell.region]));
    const hasSolo = project.tracks.some(track => track.solo);
    view.scene = scenes.some(scene => scene.id === view.scene) ? view.scene : scenes[0]?.id;
    root.classList.toggle('is-split', app.ui.main === 'both');
    const slot = (scene, track) => {
      const key = keyFor(scene.id, track.id);
      const region = lookup.get(key);
      const trackId = esc(track.id), sceneId = esc(scene.id);
      const selected = !!region && app.ui.region === region.id;
      const focused = !region && view.slot === key;
      const aria = esc(region?.name ?? `Empty cell on ${track.name}, scene ${scene.name}`);
      const color = esc(track.color);
      return `<div class="ll-slot${focused ? ' is-empty-selected' : ''}" data-slot="${esc(key)}" data-track="${trackId}" data-scene="${sceneId}">
        <div class="${region ? `ll-cell${selected ? ' is-selected' : ''}${track.mute || hasSolo && !track.solo || region.muted ? ' is-inactive' : ''}` : 'll-empty'}" role="button" tabindex="0" data-act="select" data-focus="slot-${esc(key)}" aria-label="${aria}" aria-pressed="${selected || focused}" ${region ? `draggable="true" data-region="${esc(region.id)}" style="--cell-color:${color}"` : ''}>${region ? `<span class="ll-cell-name">${esc(region.name)}</span>${radial(app, region)}` : ''}</div>
        ${control(region ? 'cell' : 'empty', region ? symbols.play : '', region ? `Play ${region.name}` : `Create cell or stop ${track.name}`, `class="ll-launch"`)}
      </div>`;
    };
    const divider = (track, i) => `<div class="ll-divider">${control('divider', symbols.tracks, `Activate Live Loops or Tracks on ${track.name}`, `data-track="${esc(track.id)}" data-track-index="${i}" data-focus="divider-${esc(track.id)}"`)}</div>`;
    const sceneFooter = scene => `<div class="ll-scene${view.scenes.has(scene.id) ? ' is-selected' : ''}" data-scene="${esc(scene.id)}">${control('fire', icons.trigger, `Trigger scene ${scene.name}`, `class="ll-scene-fire" data-focus="fire-${esc(scene.id)}"`)}${control('scene', esc(scene.name), `Select scene ${scene.name}`, `class="ll-scene-name" draggable="true" data-focus="scene-${esc(scene.id)}"`)}</div>`;
    const menus = ['Edit','Functions','View'].map(name => control('menu', `${name} ⌄`, `${name} menu`, `data-menu="${name}" aria-haspopup="menu" data-focus="menu-${name}"`));
    root.innerHTML = `<div class="ll-toolbar">${menus.join('')}${modeControls(app)}
      <div class="ll-right"><label>Quantize Start: <select aria-label="Quantize Start" data-act="quantum" data-focus="quantum">${quadrature.map(([value, name]) => `<option value="${value}"${Number(value) === quantum ? ' selected' : ''}>${name}</option>`).join('')}</select></label>
      ${control('play-mode', '↻', 'Toggle Cell Looping for Selection', locate(project,app.ui.region) ? `aria-pressed="${app.region().loop !== false}" data-focus="loop"` : 'disabled data-focus="loop"')}
      ${control('edit-mode', svg('m4 17 1-4L16 2l4 4L9 17zM14 4l4 4M5 21h15'), 'Cell Edit Mode', `aria-pressed="${view.edit}" data-focus="edit-mode"`)}</div>
    </div><div class="ll-scroll"><div class="ll-grid" style="--scene-count:${scenes.length};--track-count:${project.tracks.length}${app.ui.main === 'both' && window.BeatTracks?.rowHeights ? `;--live-track-rows:${window.BeatTracks.rowHeights(app).map(value=>`${value}px`).join(' ')}` : ''}">
      <div class="ll-stage-head">${control('add-track', icons.plus, 'New Track', 'aria-haspopup="menu" data-focus="add-track"')}</div>
      <div class="ll-stage-space">${control('arm', icons.arm, 'Enable Performance Recording', `aria-pressed="${view.armed}" data-focus="arm"`)}</div>
      <div class="ll-divider-top">${control('return-all', icons.failover, 'Activate Tracks on All Rows', 'data-focus="return-all"')}</div>
      ${project.tracks.map((track, i) => `${trackHeader(app, track, i)}${scenes.map(scene => slot(scene, track)).join('')}${divider(track, i)}`).join('')}
      <div class="ll-grid-gap"></div><div class="ll-corner">${control('insert', icons.plus, 'Insert Empty Scene', 'data-focus="insert"')}</div>
      ${scenes.map(sceneFooter).join('')}<div class="ll-grid-stop">${control('stop-all', symbols.stop, 'Stop All Cells', 'data-focus="stop-all"')}</div>
    </div></div><div class="ll-menu" role="menu" hidden></div><input type="file" class="ll-file" accept="audio/*,.aif,.aiff,.wav,.mp3,.m4a" hidden>`;
    view.scroll = root.querySelector('.ll-scroll');
    view.menu = root.querySelector('.ll-menu');
    view.slots = Array.from(root.querySelectorAll('[data-slot]'), node => ({ node, key: node.dataset.slot, trackId: node.dataset.track, sceneId: node.dataset.scene, face: node.firstElementChild, button: node.lastElementChild, progress: node.querySelector('.ll-progress') }));
    view.dividers = [...root.querySelectorAll('[data-act=divider]')];
    view.footers = [...root.querySelectorAll('.ll-scene')];
    view.meters = [...root.querySelectorAll('[data-meter]')];
    view.scroll.scrollTo(old.x, old.y);
    if (old.focus) focusControl(view, old.focus);
    paint(app, view);
  }

  function focusControl(view, id, reveal = false) {
    const node = view.root.querySelector(`[data-focus="${CSS.escape(id)}"]`);
    if (!node) return;
    node.focus({ preventScroll: !reveal });
    if (reveal) node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function selectSlot(app, view, sceneId, trackId, open = false) {
    const cell = cellAt(app.project, sceneId, trackId);
    view.slot = keyFor(sceneId, trackId);
    view.scene = sceneId;
    view.scenes.clear();
    if (cell) {
      const same = app.ui.region === cell.region.id;
      app.selectRegion(cell.region.id, { open, focus: open });
      if (open && same && app.ui.lower === 'step') window.BeatStep?.restoreFocus?.(app);
    } else {
      app.ui.track = trackId;
      app.selectRegion(null, { focus: false });
    }
    if (!open) focusControl(view, `slot-${view.slot}`);
  }

  function selectScene(app, view, id, extend) {
    if (!extend) view.scenes.clear();
    if (extend && view.scenes.has(id)) view.scenes.delete(id);
    else view.scenes.add(id);
    view.scene = id;
    view.slot = null;
    app.selectRegion(null, { focus:false });
    focusControl(view, `scene-${id}`);
  }

  function queueBoundary(app, quantum, current = app.audio.livePosition()) {
    if (!quantum) return { step: current, wrap: false };
    const boundary = Math.ceil((current - .0001) / quantum) * quantum;
    if (app.ui.cycle && current < app.project.cycle[1] && boundary >= app.project.cycle[1]) return { step: app.project.cycle[0], wrap: true };
    return { step: boundary, wrap: false };
  }

  function submit(app, entries, quantum, staged = false) {
    const view = getView(app);
    const live = app.ui.live;
    const playing = app.audio.song.playing;
    const startsTransport = !playing && !staged && entries.some(([, entry]) => entry.region);
    if (startsTransport && app.audio.songPosition() >= app.project.bars * BAR) app.audio.seek(app.ui.cycle ? app.project.cycle[0] : 0);
    const position = app.audio.livePosition();
    const boundary = queueBoundary(app, quantum, position);
    for (const [trackId, next] of entries) {
      const previous = live.pending[trackId];
      const queueOnly = staged && !playing;
      if (previous && previous.region?.id === next.region?.id && previous.ownership === next.ownership && previous.stage === queueOnly) {
        delete live.pending[trackId];
        continue;
      }
      const entry = { ...next, ...boundary, stage: queueOnly, quantum };
      if (!playing && !next.region) {
        delete live.pending[trackId];
        commit(app, trackId, { ...entry, step: position });
      } else if (!queueOnly && !boundary.wrap && boundary.step <= position + .002) {
        delete live.pending[trackId];
        commit(app, trackId, entry);
      } else live.pending[trackId] = entry;
    }
    if (startsTransport && !view.starting) {
      view.starting = true;
      Promise.resolve(app.audio.toggleSong()).finally(() => { view.starting = false; });
    }
    if (!view.root.hidden) paint(app, view);
  }

  function commit(app, trackId, entry) {
    const live = app.ui.live;
    if (live.pending[trackId] === entry) delete live.pending[trackId];
    const old = live.running[trackId];
    if (entry.pause && old) live.paused[trackId] = { region: old.region, phase: mod(entry.step - old.origin, span(old.region)) };
    else delete live.paused[trackId];
    live.ownership[trackId] = entry.ownership;
    if (entry.region) live.running[trackId] = { region: entry.region, origin: entry.step - (entry.phase || 0) };
    else delete live.running[trackId];
    onCommitted(app, trackId, entry);
  }

  function triggerCell(app, cell, staged = false) {
    const { region } = cell;
    const live = app.ui.live;
    const playing = live.running[region.trackId]?.region.id === region.id;
    const paused = live.paused[region.trackId];
    const trigger = region.triggerMode === 'retrigger' || !playing;
    const phase = trigger && paused?.region.id === region.id ? paused.phase : 0;
    submit(app, [[region.trackId, { region: trigger ? region : null, ownership: 'live', phase }]], region.quantum ?? app.project.live.quantum, staged);
  }

  function triggerScene(app, sceneId, staged = false, pause = false) {
    const scene = sceneOf(app.project, sceneId);
    if (!scene) return;
    const live = app.ui.live;
    const cells = app.project.live.cells.filter(cell => cell.sceneId === sceneId);
    const toggleStop = !staged && scene.triggerMode !== 'retrigger' && cells.every(({ region }) => live.running[region.trackId]?.region.id === region.id);
    let entries = cells.map(({ region }) => {
      const playing = live.running[region.trackId]?.region.id === region.id;
      const pendingPause = pause && playing;
      const paused = live.paused[region.trackId];
      return [region.trackId, { region: pendingPause || toggleStop ? null : region, ownership: pendingPause ? 'tracks' : 'live', pause: pendingPause, phase: paused?.region.id === region.id ? paused.phase : 0 }];
    });
    if (pause) entries = entries.filter(([, entry]) => entry.pause);
    if (!cells.length) return stopAll(app, false);
    submit(app, entries, scene.quantum ?? app.project.live.quantum, staged);
  }

  function switchTrack(app, trackId, alternate) {
    const live = app.ui.live;
    if (live.pending[trackId] && !alternate) {
      delete live.pending[trackId];
      paint(app, getView(app));
      return;
    }
    const running = live.running[trackId], paused = live.paused[trackId];
    let entry;
    if (running) entry = { region: null, ownership: alternate ? 'tracks' : 'live', pause: alternate };
    else if (paused && alternate) entry = { region: paused.region, ownership:'live', phase: paused.phase };
    else entry = { region: null, ownership: live.ownership[trackId] === 'live' ? 'tracks' : 'live' };
    submit(app, [[trackId, entry]], running || entry.region ? app.project.live.quantum : 0);
  }

  function stopAll(app, returnToTracks, pause = false) {
    const live = app.ui.live;
    const ids = returnToTracks ? app.project.tracks.map(track => track.id) : [...new Set(Object.keys(live.running).concat(Object.keys(live.pending)))];
    const entries = ids.map(id => [id, { region: null, ownership: returnToTracks ? 'tracks' : 'live', pause: pause && !!live.running[id] }]);
    submit(app, entries, Object.keys(live.running).length ? app.project.live.quantum : 0);
  }

  function stopSlot(app, trackId) {
    const live = app.ui.live;
    if (live.pending[trackId] || live.running[trackId]) submit(app, [[trackId, { region: null, ownership: 'live' }]], app.project.live.quantum);
  }

  function frame(app) {
    if (!views.has(app)) return;
    const view = getView(app);
    const live = app.ui.live;
    const playing = app.audio.song.playing;
    const position = app.audio.livePosition();
    const wrapped = playing && view.wasPlaying && position < view.position - .3;
    if (playing && !view.wasPlaying) {
      const start = view.position ?? position;
      for (const entry of Object.values(live.pending)) if (entry.stage) {
        const next = view.take || !entry.quantum || Math.abs(start - Math.round(start / entry.quantum) * entry.quantum) < .01 ? { step:start, wrap:false } : queueBoundary(app, entry.quantum);
        Object.assign(entry, next, { stage: false });
      }
    }
    if (!playing && view.wasPlaying) {
      if (view.take) finishPerformance(app);
      for (const [trackId, playingCell] of Object.entries(live.running)) {
        if (!live.pending[trackId]) live.pending[trackId] = { region: playingCell.region, ownership: 'live', stage: true, quantum: app.project.live.quantum, step: position, phase: 0 };
        delete live.running[trackId];
      }
    }
    for (const [trackId, entry] of Object.entries(live.pending)) {
      const current = entry.region && locate(app.project, entry.region.id)?.region;
      if (!trackOf(app.project, trackId) || entry.region && current?.trackId !== trackId) {
        delete live.pending[trackId];
        continue;
      }
      if (current) entry.region = current;
      if (playing && !app.audio.liveQueue && !entry.stage && (!entry.wrap || wrapped) && position >= entry.step - .001) commit(app, trackId, entry);
    }
    for (const [trackId, running] of Object.entries(live.running)) {
      const current = locate(app.project, running.region.id)?.region;
      if (!current || current.trackId !== trackId || !trackOf(app.project, trackId)) commit(app, trackId, { region: null, ownership: 'live', step: position });
      else if (running.region !== current) running.region = current;
      else if (current.loop === false && position >= running.origin + span(current)) commit(app, trackId, { region: null, ownership: 'live', step: running.origin + span(current) });
    }
    if (view.take && playing) view.take.end = position;
    view.position = position;
    view.wasPlaying = playing;
    if (!view.root.hidden && view.slots) paint(app, view);
  }

  function paint(app, view) {
    const live = app.ui.live;
    const position = app.audio.livePosition();
    const stateByScene = view.sceneStates ??= new Map();
    stateByScene.clear();
    for (const slot of view.slots || []) {
      const id = slot.face.dataset.region;
      const running = live.running[slot.trackId];
      const queued = live.pending[slot.trackId];
      const paused = live.paused[slot.trackId];
      const active = !!id && running?.region.id === id;
      const waiting = !!id && (queued?.region?.id === id || active && queued && !queued.region);
      const held = !!id && paused?.region.id === id;
      if (active || waiting) {
        if (waiting || !stateByScene.has(slot.sceneId)) stateByScene.set(slot.sceneId, waiting ? 'queued' : 'playing');
      }
      const phase = active ? mod(position - running.origin, span(running.region)) / span(running.region) : held ? paused.phase / span(paused.region) : 0;
      if (slot.progress && (active || held)) {
        const progress = Math.round(phase * 1000) / 10;
        if (progress !== slot.lastPhase) {
          slot.lastPhase = progress;
          slot.progress.style.strokeDasharray = `${progress} 100`;
        }
      }
      const state = `${active}${waiting}${held}${!!running}${!!queued}${view.edit}`;
      if (state === slot.state) continue;
      slot.state = state;
      slot.face.classList.toggle('is-playing', active);
      slot.face.classList.toggle('is-queued', waiting);
      slot.face.classList.toggle('is-paused', held);
      const text = id ? (view.edit ? '✎' : waiting ? symbols.queue : active ? symbols.stop : symbols.play) : running || queued ? symbols.stop : '+';
      slot.button.textContent = text;
      slot.button.setAttribute('aria-label', id ? `${view.edit ? 'Edit' : waiting ? 'Cancel queued' : active ? 'Stop' : held ? 'Resume' : 'Play'} ${slot.face.getAttribute('aria-label')}` : running || queued ? 'Stop cells on this track' : 'Create a cell');
    }
    for (const button of view.dividers || []) {
      const id = button.dataset.track;
      const running = live.running[id];
      const pending = live.pending[id];
      const state = pending ? 'queued' : running ? 'playing' : live.ownership[id] === 'live' ? 'live' : 'tracks';
      if (button.dataset.state !== state) {
        button.dataset.state = state;
        const name = trackOf(app.project, id)?.name || id;
        const label = state === 'playing' ? `Stop ${name} Cells (Option: switch to Tracks)` : state === 'queued' ? `Cancel queued switch on ${name}` : state === 'live' ? `Activate Tracks on ${name}` : `Activate Live Loops on ${name}`;
        button.setAttribute('aria-label', label);
        button.title = label;
      }
      const text = running && !pending ? ['◔','◑','◕','●'][Math.floor(mod(position - running.origin, span(running.region)) / span(running.region) * 4)] : symbols[state === 'queued' ? 'queue' : state];
      if (button.textContent !== text) button.textContent = text;
    }
    for (const item of view.footers || []) item.dataset.state = stateByScene.get(item.dataset.scene) || '';
    for (const item of view.meters || []) {
      const level = Math.round(Math.min(1, app.audio.meter(item.dataset.meter) * 2) * 100);
      if (item.dataset.level !== String(level)) {
        item.dataset.level = level;
        item.style.setProperty('--ll-meter', `${level}%`);
      }
    }
    view.root.classList.toggle('is-recording', !!view.take);
  }

  function replaceCell(project, sceneId, region) {
    const index = project.live.cells.findIndex(cell => cell.sceneId === sceneId && cell.region.trackId === region.trackId);
    const cell = { sceneId, region };
    if (index < 0) project.live.cells.push(cell);
    else project.live.cells[index] = cell;
  }

  function makeCell(app, view, sceneId, trackId, kind) {
    const track = trackOf(app.project, trackId);
    if (!track) return;
    if (track.kind === 'audio' && kind !== 'audio') {
      view.importTarget = { sceneId, trackId };
      view.root.querySelector('.ll-file').click();
      return;
    }
    const region = app.newRegion(kind || (track.kind === 'drums' ? 'pattern' : 'midi'), trackId, 0);
    region.loop = true;
    app.edit(`Create ${friendlyKind(region.kind)} Cell`, project => replaceCell(project, sceneId, region));
    selectSlot(app, view, sceneId, trackId);
  }

  async function importFile(app, view, file) {
    const { sceneId, trackId } = view.importTarget;
    const audio = new AudioContext();
    try {
      const buffer = await audio.decodeAudioData(await file.arrayBuffer());
      if (!sceneOf(app.project, sceneId) || !trackOf(app.project, trackId)) return;
      const duration = Math.min(buffer.duration, app.project.bars * BAR * 15 / app.project.tempo);
      const pcm = new Array(Math.min(buffer.length, Math.floor(duration * buffer.sampleRate))).fill(0);
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const samples = buffer.getChannelData(c);
        for (let i = 0; i < pcm.length; i++) pcm[i] += samples[i] / buffer.numberOfChannels;
      }
      const region = { ...app.newRegion('audio', trackId, 0), name: file.name.replace(/\.[^.]+$/, ''), length: Math.max(1, Math.ceil(duration * app.project.tempo / 15)), loop:true, wave:{ kind:'recording', pcm, sampleRate:buffer.sampleRate } };
      app.edit('Add Audio File to Cell', project => replaceCell(project, sceneId, region));
      selectSlot(app, view, sceneId, trackId);
    } catch (error) { app.status(`Unable to add audio: ${error.message}`); }
    finally { await audio.close(); }
  }

  function dropSound(app, view, id, sceneId, trackId) {
    const item = window.BeatBrowser?.findSound(id);
    const track = trackOf(app.project, trackId);
    if (!item || !track) return;
    if (track.kind !== item.trackKind && !(item.kind === 'pattern' && track.kind === 'instrument')) {
      app.status('Drop this sound on a compatible track.');
      return;
    }
    if (app.audio.preview?.kind === 'sound') app.audio.stopPreview();
    if (item.kind === 'patch') {
      app.edit('Load Patch', project => { trackOf(project, trackId).patch = item.patch; });
      return;
    }
    const kind = item.kind === 'pattern' ? 'pattern' : 'audio';
    const region = { ...app.newRegion(kind, trackId, 0), name:item.name, length:item.length, loop:true };
    if (kind === 'pattern') region.pattern = structuredClone(window.BeatBrowser.findPattern(item.patternId, app));
    else region.wave = item.wave;
    app.edit('Add Sound to Cell', project => replaceCell(project, sceneId, region));
    selectSlot(app, view, sceneId, trackId);
  }

  function moveCell(app, view, from, sceneId, trackId, copy) {
    if (from.sceneId === sceneId && from.region.trackId === trackId) return;
    const track = trackOf(app.project, trackId);
    if (!isCompatible(track, from.region)) return app.status('Move the cell to a track of the same media type.');
    if (cellAt(app.project, sceneId, trackId)) return app.status('Choose an empty destination cell.');
    const ids = from.region.id;
    const region = copy ? takeCopy(from.region, app.id('cell'), trackId) : { ...from.region, trackId };
    app.edit(copy ? 'Copy Cell' : 'Move Cell', project => {
      if (!copy) project.live.cells = project.live.cells.filter(cell => cell.region.id !== ids);
      replaceCell(project, sceneId, region);
    });
    selectSlot(app, view, sceneId, trackId);
  }

  function insertScene(app, view, anchor, duplicate) {
    const source = duplicate ? app.project.live.cells.filter(cell => cell.sceneId === anchor.id) : [];
    const scene = { id: app.id('scene'), name: duplicate ? `${anchor.name} copy` : String(app.project.live.scenes.length + 1) };
    app.edit(duplicate ? 'Duplicate Scene' : 'Insert Empty Scene', project => {
      const index = anchor ? project.live.scenes.findIndex(item => item.id === anchor.id) + 1 : project.live.scenes.length;
      project.live.scenes.splice(index, 0, scene);
      for (const cell of source) replaceCell(project, scene.id, takeCopy(cell.region, app.id('cell')));
    });
    selectScene(app, view, scene.id, false);
  }

  function reorderScene(app, from, to) {
    if (from === to || to < 0 || to >= app.project.live.scenes.length) return;
    app.edit('Move Scene', project => { project.live.scenes.splice(to, 0, project.live.scenes.splice(from, 1)[0]); });
  }

  function trimSource(region, offset, length) {
    const result = { ...region, length, ...(region.kind === 'audio' ? { offset: (region.offset ?? 0) + offset, ...(region.wave?.pcm ? {} : { sourceDuration: region.sourceDuration ?? span(region) }) } : {}) };
    if (offset && region.notes) result.notes = region.notes.flatMap(note => {
      const start = Math.max(0, note.start - offset), stop = Math.min(length, note.start + note.length - offset);
      return stop > start ? [{ ...note, start, length: stop - start }] : [];
    });
    if (offset && region.pattern) result.pattern = { ...region.pattern, rows: region.pattern.rows.map(row => ({ ...row, steps: row.steps.map((_, i) => row.steps[i + Math.floor(offset / (region.pattern.rate || 1))] || { on:false, velocity:100, gate:70 }) })) };
    return result;
  }

  function fragments(app, source, start, length, phase = 0) {
    if (!(length > 0)) return [];
    const result = [];
    const unit = span(source);
    let offset = mod(phase, unit);
    if (offset) {
      const cut = Math.min(length, unit - offset);
      result.push({ ...trimSource(source, offset, cut), start, loop:false, sourceLength: undefined, id: app.id('region') });
      start += cut; length -= cut;
      if (source.loop === false) return result;
    }
    if (length > 0) {
      const clip = source.loop === false ? Math.min(length, unit) : length;
      result.push({ ...trimSource(source, 0, clip), start, loop:clip > unit, sourceLength: clip > unit ? unit : undefined, id: app.id('region') });
    }
    return result;
  }

  function arrangementEdit(app, label, additions) {
    if (!additions.length) return;
    app.edit(label, project => {
      let regions = project.regions;
      for (const added of additions) {
        regions = regions.flatMap(region => {
          if (region.trackId !== added.trackId || end(region) <= added.start || end(added) <= region.start) return [region];
          const kept = added.start - region.start;
          const before = kept > 0 ? [{ ...trimSource(region, 0, kept), loop:!!region.loop && kept > span(region), sourceLength:kept > span(region) ? span(region) : undefined }] : [];
          const right = end(added);
          const after = end(region) > right ? fragments(app, region, right, end(region) - right, right - region.start) : [];
          return before.concat(after);
        });
        regions.push(added);
      }
      project.regions = regions;
      for (const region of additions) project.bars = Math.max(project.bars, Math.ceil(end(region) / BAR));
    });
  }

  function copyToPlayhead(app, cells, label, start = Math.floor(app.audio.songPosition())) {
    const last = app.project.bars * BAR;
    const parts = cells.flatMap(({ region }) => fragments(app, region, start, Math.min(region.length, last - start)));
    if (!parts.length) return app.status('Place the playhead before the end of the arrangement.');
    arrangementEdit(app, label, parts);
    app.status(`${parts.length} ${parts.length === 1 ? 'region' : 'regions'} copied to Tracks.`);
  }

  function performanceArmed(app) { return !!views.get(app)?.armed; }
  function performanceRecording(app) { return !!views.get(app)?.take; }

  function togglePerformance(app) {
    const view = getView(app);
    if (view.take) return finishPerformance(app);
    if (!view.armed) return false;
    if (app.ui.recording) { app.status('Stop track recording before recording the grid.'); return true; }
    if (app.ui.cycle) { app.status('Turn off Cycle before recording a Live Loops performance.'); return true; }
    const start = Math.floor(app.audio.livePosition());
    view.take = { parts:[], open:new Map(), end:start };
    for (const [id, cell] of Object.entries(app.ui.live.running)) view.take.open.set(id, { region: structuredClone(cell.region), start, phase: mod(start - cell.origin, span(cell.region)) });
    if (!app.audio.song.playing) app.audio.toggleSong();
    app.status('Recording Live Loops to Tracks.');
    paint(app, view);
    return true;
  }

  function onCommitted(app, trackId, entry) {
    const take = views.get(app)?.take;
    if (!take) return;
    const stop = Math.round(entry.step);
    closeSegment(app, take, trackId, stop);
    if (entry.region) take.open.set(trackId, { region: structuredClone(entry.region), start: stop, phase: entry.phase || 0 });
  }

  function closeSegment(app, take, trackId, stop) {
    const last = take.open.get(trackId);
    if (!last) return;
    take.open.delete(trackId);
    const duration = stop - last.start;
    take.parts.push(...fragments(app, last.region, last.start, duration, last.phase));
  }

  function finishPerformance(app) {
    const view = views.get(app);
    if (!view?.take) return false;
    const take = view.take;
    view.take = null;
    const stop = Math.round(Math.max(take.end, app.audio.livePosition()));
    for (const trackId of take.open.keys()) closeSegment(app, take, trackId, stop);
    arrangementEdit(app, 'Record Live Loops Performance', take.parts);
    app.status(take.parts.length ? `${take.parts.length} recorded ${take.parts.length === 1 ? 'region in' : 'regions in'} Tracks.` : 'No cells were played during recording.');
    paint(app, view);
    return true;
  }

  function rename(app, view, target, sceneId, trackId) {
    const scene = !trackId && sceneOf(app.project, sceneId);
    const cell = trackId && cellAt(app.project, sceneId, trackId);
    const item = scene || cell?.region;
    if (!item) return;
    const input = document.createElement('input');
    input.className = 'll-rename';
    input.value = item.name;
    input.setAttribute('aria-label', scene ? 'Rename Scene' : 'Rename Cell');
    target.append(input);
    const finish = save => {
      if (!input.isConnected) return;
      const name = input.value.trim();
      input.remove();
      if (save && name && name !== item.name) app.edit(scene ? 'Rename Scene' : 'Rename Cell', project => {
        const dest = scene ? sceneOf(project, sceneId) : cellAt(project, sceneId, trackId)?.region;
        if (dest) dest.name = name;
      });
      focusControl(view, scene ? `scene-${sceneId}` : `slot-${keyFor(sceneId, trackId)}`);
    };
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape' || event.key === 'Enter') { event.preventDefault(); finish(event.key === 'Enter'); }
    });
    input.focus(); input.select();
  }

  function slotFor(app, view) {
    const active = locate(app.project, app.ui.region);
    if (active) return { sceneId: active.sceneId, trackId: active.region.trackId };
    if (!view.slot) return {};
    const [sceneId, trackId] = view.slot.split('/');
    return { sceneId, trackId };
  }

  function act(app, view, action, context = {}) {
    const { sceneId, trackId } = context;
    const scene = sceneOf(app.project, sceneId);
    const track = trackOf(app.project, trackId);
    const cell = scene && track && cellAt(app.project, sceneId, trackId);
    const live = app.ui.live;
    if (action.startsWith('quantize-')) {
      const quantum = Number(action.slice(9));
      app.edit('Set Quantize Start', project => { const item = track ? cellAt(project, sceneId, trackId)?.region : sceneOf(project, sceneId); if (item) item.quantum = quantum === -1 ? undefined : quantum; });
      return true;
    }
    switch (action) {
      case 'view-live': app.setMain(app.ui.main === 'tracks' ? 'both' : 'tracks'); break;
      case 'view-tracks': app.setMain(app.ui.main === 'live' ? 'both' : 'live'); break;
      case 'both': app.setMain?.('both'); break;
      case 'track': app.selectTrack(trackId); break;
      case 'mute': case 'solo':
        if (track) app.edit(`${action === 'mute' ? 'Mute' : 'Solo'} ${track.name}`, project => { const channel = trackOf(project, trackId); channel[action] = !channel[action]; });
        break;
      case 'new-audio': case 'new-drums': case 'new-instrument': {
        const kind = action.slice(4);
        const styles = { audio:['Audio','#427cb4',''], drums:['Drum Machine Designer','#ba9c31','kit'], instrument:['Software Instrument','#368f66','keys'] };
        const [name, color, patch] = styles[kind];
        const channel = { id:app.id('track'), name, color, patch, kind, volume:.75, pan:0, mute:false, solo:false };
        app.edit('New Track', project => project.tracks.push(channel));
        app.selectTrack(channel.id);
        focusControl(view, `track-${channel.id}`, true);
        break;
      }
      case 'select': selectSlot(app, view, sceneId, trackId); break;
      case 'open': if (cell) selectSlot(app, view, sceneId, trackId, true); break;
      case 'scene': selectScene(app, view, sceneId, context.shift); break;
      case 'cell': if (cell) { if (view.edit && !context.alt) selectSlot(app, view, sceneId, trackId, true); else triggerCell(app, cell, context.alt); } break;
      case 'queue-cell': if (cell) triggerCell(app, cell, true); break;
      case 'fire': {
        const playing = app.project.live.cells.some(cell => cell.sceneId === sceneId && live.running[cell.region.trackId]?.region.id === cell.region.id);
        triggerScene(app, sceneId, context.alt && !playing, context.alt && playing);
        break;
      }
      case 'queue-scene': triggerScene(app, sceneId, true); break;
      case 'divider': switchTrack(app, trackId, context.alt); break;
      case 'return-all': stopAll(app, true, context.alt); break;
      case 'stop-all': stopAll(app, context.alt, context.alt); break;
      case 'empty': if (live.running[trackId] || live.pending[trackId]) stopSlot(app, trackId); else makeCell(app, view, sceneId, trackId); break;
      case 'create': makeCell(app, view, sceneId, trackId); break;
      case 'create-midi': if (!cell) makeCell(app, view, sceneId, trackId, 'midi'); break;
      case 'create-pattern': if (!cell) makeCell(app, view, sceneId, trackId, 'pattern'); break;
      case 'play-mode': {
        const picked = cell || locate(app.project, app.ui.region);
        if (!picked) break;
        app.edit('Set Cell Looping', project => { const region = locate(project, picked.region.id).region; region.loop = region.loop === false; });
        break;
      }
      case 'edit-mode': view.edit = !view.edit; render(app); break;
      case 'arm': if (view.take) finishPerformance(app); view.armed = !view.armed; render(app); break;
      case 'record': togglePerformance(app); break;
      case 'insert': insertScene(app, view, scene || sceneOf(app.project, view.scene), false); break;
      case 'duplicate-scene': if (scene) insertScene(app, view, scene, true); break;
      case 'scene-left': case 'scene-right': if (scene) { const i = app.project.live.scenes.indexOf(scene); reorderScene(app, i, i + (action === 'scene-left' ? -1 : 1)); } break;
      case 'delete-scene':
        if (scene && app.project.live.scenes.length > 1) {
          const selected = view.scenes.has(sceneId) ? view.scenes : new Set([sceneId]);
          const keep = app.project.live.scenes.filter(item => !selected.has(item.id));
          if (!keep.length) return true;
          app.edit('Delete Scenes', project => { project.live.scenes = keep; project.live.cells = project.live.cells.filter(item => !selected.has(item.sceneId)); });
          selectScene(app, view, keep[0].id, false);
        }
        break;
      case 'rename': {
        const slot = scene && track ? `[data-slot="${CSS.escape(keyFor(sceneId, trackId))}"]` : `.ll-scene[data-scene="${CSS.escape(sceneId || '')}"]`;
        const element = view.root.querySelector(slot);
        if (element) rename(app, view, element, sceneId, trackId);
        break;
      }
      case 'copy': case 'cut': case 'delete':
        if (cell) {
          if (action !== 'delete') view.clipboard = structuredClone(cell.region);
          if (action !== 'copy') {
            if (live.pending[trackId]?.region?.id === cell.region.id) delete live.pending[trackId];
            if (live.running[trackId]?.region.id === cell.region.id) commit(app, trackId, { region:null, ownership:'live', step:app.audio.livePosition() });
            app.edit(action === 'cut' ? 'Cut Cell' : 'Delete Cell', project => { project.live.cells = project.live.cells.filter(item => item.region.id !== cell.region.id); });
            selectSlot(app, view, sceneId, trackId);
          }
        }
        break;
      case 'paste':
        if (scene && track && view.clipboard && isCompatible(track, view.clipboard)) {
          app.edit('Paste Cell', project => replaceCell(project, sceneId, takeCopy(view.clipboard, app.id('cell'), trackId)));
          selectSlot(app, view, sceneId, trackId);
        }
        break;
      case 'copy-playing':
        if (scene) app.edit('Copy Playing Cells Here', project => { for (const entry of Object.values(live.running)) replaceCell(project, sceneId, takeCopy(entry.region, app.id('cell'))); });
        break;
      case 'cell-to-tracks': if (cell) copyToPlayhead(app, [cell], 'Copy Cell to Tracks'); break;
      case 'scene-to-tracks': if (scene) copyToPlayhead(app, app.project.live.cells.filter(item => item.sceneId === sceneId), 'Copy Scene to Tracks'); break;
      case 'track-to-cell': {
        const region = app.region();
        if (region && !locate(app.project, region.id) && scene && isCompatible(track, region)) {
          app.edit('Copy Region to Cell', project => replaceCell(project, sceneId, takeCopy(region, app.id('cell'), trackId)));
          selectSlot(app, view, sceneId, trackId);
        }
        break;
      }
      case 'trigger-toggle': case 'trigger-retrigger':
        if (cell || scene) app.edit('Set Trigger Mode', project => { const target = cell ? cellAt(project, sceneId, trackId).region : sceneOf(project, sceneId); target.triggerMode = action.slice(8); });
        break;
      case 'undo': app.undo(); break;
      case 'redo': app.redo(); break;
      default: return false;
    }
    return true;
  }

  function itemsFor(app, view, kind, context) {
    const { sceneId, trackId } = context;
    const cell = cellAt(app.project, sceneId, trackId);
    const track = trackOf(app.project, trackId);
    const media = app.region();
    const quantize = [['Global Quantize Start','quantize--1'], ...quadrature.map(([value,name]) => [`Quantize Start: ${name}`,`quantize-${value}`])];
    const clip = [['Cut Cell','cut',!!cell],['Copy Cell','copy',!!cell],['Paste Cell','paste',!!view.clipboard && !!track && isCompatible(track, view.clipboard)],['Delete Cell','delete',!!cell]];
    switch (kind) {
      case 'Edit': return [['Undo','undo',app.history().length > 0],['Redo','redo',app.redoHistory().length > 0],null,...clip,null,['Rename','rename',!!sceneId],['Delete Scene','delete-scene',!!sceneId && !trackId && app.project.live.scenes.length > 1]];
      case 'Functions': return [['Copy Playing Cells Here','copy-playing',!!sceneId && !!Object.keys(app.ui.live.running).length],['Copy Scene to Playhead','scene-to-tracks',!!sceneId],['Copy Cell to Playhead','cell-to-tracks',!!cell],null,['Enable Performance Recording','arm'],[view.take ? 'Finish Performance Recording' : 'Record Performance','record',view.armed]];
      case 'View': return [['Show Live Loops Grid','view-live'],['Show Tracks Area','view-tracks'],['Show Both','both'],null,[view.edit ? 'Exit Cell Edit Mode' : 'Cell Edit Mode','edit-mode']];
      case 'add-track': return [['New Software Instrument Track','new-instrument'],['New Drum Machine Designer Track','new-drums'],['New Audio Track','new-audio']];
      case 'scene': return [['Trigger Scene','fire'],['Queue Scene','queue-scene'],null,['Rename Scene','rename'],['Insert Empty Scene','insert'],['Duplicate Scene','duplicate-scene'],['Move Scene Left','scene-left',app.project.live.scenes[0]?.id !== sceneId],['Move Scene Right','scene-right',app.project.live.scenes.at(-1)?.id !== sceneId],['Delete Scene','delete-scene',app.project.live.scenes.length > 1],null,['Copy Playing Cells Here','copy-playing',Object.keys(app.ui.live.running).length > 0],['Copy Scene to Playhead','scene-to-tracks'],null,['Trigger Mode: Toggle','trigger-toggle'],['Trigger Mode: Retrigger','trigger-retrigger'],...quantize];
      case 'slot':
        if (!cell) return [...(track?.kind === 'audio' ? [['Add Audio File…','create']] : [['Create MIDI Cell','create-midi'],['Create Pattern Cell','create-pattern']]), ['Paste Cell','paste',!!view.clipboard && isCompatible(track, view.clipboard)],['Copy Selected Region Here','track-to-cell',!!media && !locate(app.project, media.id) && isCompatible(track, media)]];
        return [['Play / Stop Cell','cell'],['Queue Cell','queue-cell'],['Open Cell Editor','open'],['Rename Cell','rename'],null,...clip,null,['Copy Cell to Playhead','cell-to-tracks'],['Loop On/Off','play-mode'],['Trigger Mode: Toggle','trigger-toggle'],['Trigger Mode: Retrigger','trigger-retrigger'],...quantize];
      default: return [];
    }
  }

  function showMenu(app, view, kind, anchor, context, point) {
    view.menuAnchor = anchor;
    view.menuContext = context;
    view.menu.innerHTML = itemsFor(app, view, kind, context).map(item => item ? `<button role="menuitem" type="button" data-choice="${item[1]}" ${item[2] === false ? 'disabled' : ''}>${item[0]}</button>` : '<hr role="separator">').join('');
    view.menu.hidden = false;
    const bounds = view.root.getBoundingClientRect(), rect = anchor.getBoundingClientRect();
    view.menu.style.left = `${clamp((point?.x ?? rect.left) - bounds.left, 0, Math.max(0, bounds.width - view.menu.offsetWidth - 2))}px`;
    view.menu.style.top = `${clamp((point?.y ?? rect.bottom) - bounds.top, 0, Math.max(0, bounds.height - view.menu.offsetHeight - 2))}px`;
    view.menu.querySelector('button:not(:disabled)')?.focus({ preventScroll:true });
  }

  function closeMenu(view, focus = false) {
    if (view.menu) view.menu.hidden = true;
    if (focus) view.menuAnchor?.focus({ preventScroll:true });
  }

  function key(event, app) {
    const view = views.get(app);
    if (!view || !view.root.contains(event.target) || event.target.matches('input,select,textarea')) return false;
    const target = event.target;
    const pressed = event.key.toLowerCase();
    if (!view.menu.hidden) {
      const items = [...view.menu.querySelectorAll('button:not(:disabled)')];
      if (pressed === 'escape') closeMenu(view, true);
      else if (pressed === 'tab') { closeMenu(view, true); return false; }
      else if (pressed === 'arrowup' || pressed === 'arrowdown') items[mod(items.indexOf(target) + (pressed === 'arrowup' ? -1 : 1), items.length)]?.focus();
      else return false;
      return true;
    }
    const slot = target.closest('[data-slot]');
    const footer = target.closest('.ll-scene');
    const context = slot ? slot.dataset : footer ? footer.dataset : slotFor(app, view);
    const current = context.scene || context.sceneId || view.scene;
    const trackId = context.track || context.trackId;
    const scene = app.project.live.scenes.findIndex(item => item.id === current);
    const track = app.project.tracks.findIndex(item => item.id === trackId);
    const action = name => act(app, view, name, { sceneId:current, trackId, alt:event.altKey, shift:event.shiftKey });
    if (event.metaKey || event.ctrlKey) {
      const commands = { x:'cut', c:'copy', v:'paste' };
      return !!commands[pressed] && action(commands[pressed]);
    }
    if (pressed === 'contextmenu' || pressed === 'f10' && event.shiftKey) {
      if (!slot && !footer) return false;
      showMenu(app, view, slot ? 'slot' : 'scene', target, { sceneId:current, trackId });
      return true;
    }
    if (pressed === 'f2') return action('rename');
    if (pressed === 'delete' || pressed === 'backspace') return action(trackId ? 'delete' : 'delete-scene');
    if (pressed === 'enter' && (slot || !target.matches('button'))) {
      const has = !!cellAt(app.project, current, trackId);
      return action(slot ? has ? event.altKey ? 'queue-cell' : 'cell' : 'empty' : event.altKey ? 'queue-scene' : 'fire');
    }
    if (pressed === ' ' && slot && target.matches('[role=button]')) {
      finishPerformance(app);
      app.audio.toggleSong();
      return true;
    }
    if (!['arrowup','arrowdown','arrowleft','arrowright'].includes(pressed) || (!slot && !footer)) return false;
    const dx = pressed === 'arrowleft' ? -1 : pressed === 'arrowright' ? 1 : 0;
    const dy = pressed === 'arrowup' ? -1 : pressed === 'arrowdown' ? 1 : 0;
    const sceneId = app.project.live.scenes[clamp(scene + dx, 0, app.project.live.scenes.length - 1)].id;
    if (footer && !dy) selectScene(app, view, sceneId, event.shiftKey);
    else {
      const item = app.project.tracks[clamp(track + dy, 0, app.project.tracks.length - 1)];
      if (item) { selectSlot(app, view, sceneId, item.id); focusControl(view, `slot-${keyFor(sceneId, item.id)}`, true); }
    }
    return true;
  }

  function bind(app, view) {
    const { root } = view;
    root.addEventListener('click', event => {
      const target = event.target.closest('[data-act],[data-choice]');
      if (!target || target.matches('select')) return;
      if (target.dataset.choice) {
        const context = view.menuContext;
        closeMenu(view, true);
        act(app, view, target.dataset.choice, context);
        return;
      }
      const slot = target.closest('[data-slot]');
      const sceneId = slot?.dataset.scene ?? target.closest('.ll-scene')?.dataset.scene;
      const trackId = slot?.dataset.track ?? target.dataset.track;
      const action = target.dataset.act;
      if (action === 'menu' || action === 'add-track') {
        const selection = slotFor(app, view);
        showMenu(app, view, target.dataset.menu ?? action, target, { sceneId:selection.sceneId ?? view.scene, trackId:selection.trackId });
      } else if (event.detail > 0 && (action === 'select' || action === 'scene')) {
        const last = view.lastClick;
        const id = keyFor(sceneId, trackId);
        const double = last?.id === id && performance.now() - last.at < 360;
        view.lastClick = double ? null : { id, at:performance.now() };
        act(app, view, double ? action === 'scene' ? 'rename' : cellAt(app.project, sceneId, trackId) ? 'open' : 'create' : action, { sceneId, trackId, alt:event.altKey, shift:event.shiftKey });
      } else if (action === 'play-mode') act(app, view, action, slotFor(app, view));
      else act(app, view, action, { sceneId, trackId, alt:event.altKey, shift:event.shiftKey });
    });
    root.addEventListener('contextmenu', event => {
      const slot = event.target.closest('[data-slot]');
      const footer = event.target.closest('.ll-scene');
      if (!slot && !footer) return;
      event.preventDefault();
      const anchor = slot ?? footer;
      showMenu(app, view, slot ? 'slot' : 'scene', anchor, { sceneId:anchor.dataset.scene, trackId:anchor.dataset.track }, { x:event.clientX, y:event.clientY });
    });
    root.addEventListener('change', event => {
      if (event.target.dataset.act === 'quantum') app.edit('Set Grid Quantize Start', project => { project.live.quantum = Number(event.target.value); });
      if (event.target.matches('.ll-file') && event.target.files.length) importFile(app, view, event.target.files[0]);
    });
    root.addEventListener('keydown', event => {
      if (key(event, app)) { event.preventDefault(); event.stopPropagation(); }
    });
    root.addEventListener('dragstart', event => {
      const region = event.target.dataset.region;
      const scene = event.target.closest('.ll-scene')?.dataset.scene;
      if (!region && !scene) return;
      event.dataTransfer.setData(region ? 'application/x-live-cell' : 'application/x-live-scene', region || scene);
      event.dataTransfer.effectAllowed = region ? 'copyMove' : 'move';
    });
    root.addEventListener('dragover', event => {
      const slot = event.target.closest('[data-slot]');
      const scene = event.target.closest('.ll-scene');
      const types = event.dataTransfer.types;
      if (slot && (types.includes('application/x-live-cell') || types.includes(soundType)) || scene && types.includes('application/x-live-scene')) {
        event.preventDefault();
        event.dataTransfer.dropEffect = types.includes(soundType) || event.altKey && slot ? 'copy' : 'move';
        (slot ?? scene).classList.add('is-drop');
      }
    });
    root.addEventListener('dragleave', event => {
      const item = event.target.closest('[data-slot],.ll-scene');
      if (item && !item.contains(event.relatedTarget)) item.classList.remove('is-drop');
    });
    root.addEventListener('drop', event => {
      const slot = event.target.closest('[data-slot]'), footer = event.target.closest('.ll-scene');
      root.querySelectorAll('.is-drop').forEach(node => node.classList.remove('is-drop'));
      if (slot) {
        const cell = locate(app.project, event.dataTransfer.getData('application/x-live-cell'));
        if (cell) { event.preventDefault(); moveCell(app, view, cell, slot.dataset.scene, slot.dataset.track, event.altKey); }
        else {
          const sound = event.dataTransfer.getData(soundType);
          if (sound) { event.preventDefault(); dropSound(app, view, sound, slot.dataset.scene, slot.dataset.track); }
        }
      } else if (footer) {
        const id = event.dataTransfer.getData('application/x-live-scene');
        const from = app.project.live.scenes.findIndex(scene => scene.id === id);
        if (from >= 0) { event.preventDefault(); reorderScene(app, from, app.project.live.scenes.findIndex(scene => scene.id === footer.dataset.scene)); }
      }
    });
    document.addEventListener('dragover', event => {
      if (!event.target.closest('.lp-arr-lane') || !event.dataTransfer.types.includes('application/x-live-cell')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    });
    document.addEventListener('drop', event => {
      const lane = event.target.closest('.lp-arr-lane');
      if (!lane || !event.dataTransfer.types.includes('application/x-live-cell')) return;
      const cell = locate(app.project, event.dataTransfer.getData('application/x-live-cell'));
      if (!cell) return;
      event.preventDefault();
      const trackId = lane.dataset.trackId;
      if (!isCompatible(trackOf(app.project, trackId), cell.region)) {
        app.status('Drop the cell on a track of the same media type.');
        return;
      }
      const tracks = lane.closest('#tracks');
      const ruler = tracks.querySelector('.lp-arr-ruler');
      const width = parseFloat(getComputedStyle(tracks).getPropertyValue('--bar'));
      const setting = tracks.querySelector('[data-setting=snap]').value;
      const step = Number(setting) || (setting === 'off' ? 1 : width < 64 ? 16 : width < 145 ? 4 : 1);
      const start = Math.max(0, Math.round((event.clientX - ruler.getBoundingClientRect().left) / width * BAR / step) * step);
      copyToPlayhead(app, [{ region: { ...cell.region, trackId } }], 'Copy Cell to Tracks', start);
    });
    document.addEventListener('pointerdown', event => {
      if (view.menu && !view.menu.hidden && !view.menu.contains(event.target) && !event.target.closest('[data-act=menu],[data-act=add-track]')) closeMenu(view);
    }, true);
  }

  window.BeatLive = { render, frame, key, initialize, modeControls, performanceArmed, performanceRecording, togglePerformance, finishPerformance };
})();
