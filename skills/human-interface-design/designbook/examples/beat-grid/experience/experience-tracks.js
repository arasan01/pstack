(() => {
  'use strict';

  const BAR = 16;
  const tools = new WeakMap();
  const soundType = 'application/x-beat-sound';
  const projectAudioType = 'application/x-beat-project-audio';
  const TAKE_ROW = 44;
  const html = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const endOf = r => r.start + r.length;
  const spanOf = r => r.loop ? r.sourceLength || r.length : r.length;
  const format = step => `${Math.floor(step / BAR) + 1}.${Math.floor(step % BAR / 4) + 1}.${Math.floor(step % 4) + 1}`;
  const byPosition = (a, b) => a.start - b.start;
  const compatible = (track, region) => !!track && (track.kind === 'audio') === (region.kind === 'audio');
  const gestureOwner = '[data-ba],[data-bt]';
  const projectEnd = app => app.project.bars * BAR;
  const regionIn = (project, id) => project.regions.find(region => region.id === id);
  const trackIn = (project, id) => project.tracks.find(track => track.id === id);
  const svg = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const icons = {
    plus: svg('M12 5v14M5 12h14'),
    duplicate: svg('M8 8h12v12H8zM16 8V4H4v12h4m3-2h6m-3-3v6'),
    marker: svg('M4 17V7h16v10h-6l-2 3-2-3H4zM8 11h8'),
    catch: svg('M3 5v14m18-14v14M8 8l4 4-4 4m5-4h5'),
    waveform: svg('M4 10v4m3-7v10m3-14v18m4-16v14m3-11v8m3-6v4'),
    horizontal: svg('M3 6v12m18-12v12M8 9l-3 3 3 3m8-6 3 3-3 3M5 12h14'),
    vertical: svg('M6 3h12M6 21h12M9 8l3-3 3 3m-6 8 3 3 3-3M12 5v14'),
    drums: svg('M5 8c0-4 14-4 14 0v8c0 4-14 4-14 0zm0 0c0 4 14 4 14 0M7 11l3 6 3-6 3 6 2-6'),
    instrument: svg('M3 6h18v12H3zm4 0v12m5-12v12m5-12v12M8 6v6m5-6v6m5-6v6'),
    audio: svg('M12 3a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zm-6 9v1a6 6 0 0 0 12 0v-1m-6 7v3m-4 0h8'),
  };

  function selected(app) {
    const selection = tools.get(app).selection;
    return app.project.regions.filter(region => region.id === app.ui.region || (selection.primary === app.ui.region && selection.extra.has(region.id)));
  }

  function pick(app, id, { extend = false, extra = new Set(), open = false, focus = false } = {}) {
    const ui = tools.get(app);
    if (extend) {
      extra = new Set(selected(app).map(region => region.id));
      if (extra.has(id)) {
        extra.delete(id);
        id = extra.values().next().value;
      }
    }
    extra.delete(id);
    ui.selection = { primary: id, extra };
    if (!id) app.selectRegion(null, { focus: false });
    else {
      const previous = app.ui.region;
      app.selectRegion(id, { open, focus });
      if (open && focus && id === previous && app.ui.lower === 'step') window.BeatStep?.restoreFocus?.(app);
      return focus && app.ui.lower === 'step' && (open || id !== previous);
    }
    return false;
  }

  function px(panel, step) { return step * panel.bar / BAR; }
  function rulerPosition(panel, clientX) {
    return (clientX - panel.ruler.getBoundingClientRect().left) * BAR / panel.bar;
  }
  function resolution(panel) { return panel.snap === 'off' ? 1 : Number(panel.snap) || (panel.bar < 64 ? BAR : panel.bar < 145 ? 4 : 1); }
  function snap(panel, value, bypass = false) {
    const grid = bypass ? 1 : resolution(panel);
    return Math.round(value / grid) * grid;
  }

  function spansOverlap(a, b) { return a.trackId === b.trackId && a.start < endOf(b) && b.start < endOf(a); }
  function withinProject(app, drafts) {
    return !drafts.some(r => r.start < 0 || endOf(r) > projectEnd(app) || !compatible(trackIn(app.project, r.trackId), r));
  }

  function validPlacement(app, panel, drafts) {
    return withinProject(app, drafts) && (panel.dragMode === 'Overlap' ||
      !drafts.some(draft => app.project.regions.some(other => spansOverlap(draft, other))));
  }

  function planPlacement(app, panel, drafts, copy) {
    if (!withinProject(app, drafts)) return null;
    if (panel.dragMode === 'Overlap') return { placed: drafts, trimmed: [], removed: [] };
    const targets = new Set(drafts.map(draft => draft.trackId));
    const moved = new Set(copy ? [] : drafts.map(draft => draft.id));
    const placed = [], trimmed = [], removed = [];
    for (const trackId of targets) {
      const entries = app.project.regions.filter(r => r.trackId === trackId && !moved.has(r.id))
        .map(region => ({ region, incoming: false }));
      for (const region of drafts) if (region.trackId === trackId) entries.push({ region, incoming: true });
      entries.sort((a, b) => byPosition(a.region, b.region));
      if (entries.some(({ region, incoming }, i) => region.takeFolder && entries[i + 1] &&
        (incoming || entries[i + 1].incoming) && endOf(region) > entries[i + 1].region.start)) return null;
      entries.forEach(({ region, incoming }, i) => {
        const after = entries[i + 1];
        if (after && (incoming || after.incoming) && endOf(region) > after.region.start) {
          const length = after.region.start - region.start;
          if (!length) { if (!incoming) removed.push(region.id); return; }
          const shortened = resizeWindow(region, 0, length);
          if (shortened.loop && length <= spanOf(region)) {
            shortened.loop = false;
            delete shortened.sourceLength;
          }
          (incoming ? placed : trimmed).push(shortened);
        } else if (incoming) placed.push(region);
      });
    }
    return { placed, trimmed, removed };
  }

  function nextBoundary(app, region) {
    let end = projectEnd(app);
    for (const next of app.project.regions) {
      if (next.trackId === region.trackId && next.start >= region.start + spanOf(region)) end = Math.min(end, next.start);
    }
    return end;
  }

  function resizeWindow(region, offset, duration) {
    const resized = { ...region, start: region.start + offset, length: duration };
    if (region.automation && (offset || duration !== region.length) && window.BeatAutomation?.slice) {
      resized.automation = window.BeatAutomation.slice(region.automation, offset, duration);
    }
    if (region.wave) {
      resized.offset = (region.offset ?? 0) + offset;
      if (!region.wave.pcm) resized.sourceDuration = region.sourceDuration ?? spanOf(region);
    }
    if (offset && region.notes) {
      resized.notes = region.notes.flatMap(note => {
        const start = Math.max(0, note.start - offset);
        const end = Math.min(duration, note.start + note.length - offset);
        return start < end ? [{ ...note, start, length: end - start }] : [];
      });
    }
    if (offset && region.pattern) {
      const steps = Math.floor(offset / (region.pattern.rate || 1));
      resized.pattern = { ...region.pattern, rows: region.pattern.rows.map(row => ({
        ...row, steps: row.steps.map((_, i) => row.steps[i + steps] || { on: false, velocity: 100, gate: 70 }),
      })) };
    }
    if (offset && region.session) window.BeatSession?.trimChords?.(resized, region, offset);
    return resized;
  }

  function art(app, region, zoomWave) {
    const duration = spanOf(region);
    if (region.pattern) {
      const units = region.pattern.rate || 1;
      const rows = region.pattern.rows;
      let lines = '';
      rows.forEach((row, y) => row.steps.forEach((event, index) => {
        const start = index * units;
        if (event.on && start < duration) lines += `M${start} ${y + .5}h${Math.min(.78 * units, duration - start)}`;
      }));
      return `<svg class="lp-arr-art" viewBox="0 0 ${duration} ${Math.max(1, rows.length)}" preserveAspectRatio="none" aria-hidden="true"><path d="${lines}" fill="none" stroke="currentColor" stroke-width=".9" vector-effect="non-scaling-stroke"/></svg>`;
    }
    if (region.kind === 'midi') {
      const notes = (region.notes || []).filter(note => note.start < duration);
      if (!notes.length) return '';
      const pitches = notes.map(note => note.pitch);
      const low = Math.min(...pitches) - 1;
      const high = Math.max(...pitches) + 1;
      const path = notes.map(note => `M${note.start} ${high - note.pitch}h${Math.min(note.length, duration - note.start)}`).join('');
      return `<svg class="lp-arr-art" viewBox="0 0 ${duration} ${high - low}" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg>`;
    }
    if (!region.wave) return '';
    const n = Math.min(384, Math.max(24, Math.ceil(duration * 4)));
    const peaks = app.audio.waveform(region.loop ? { ...region, length: duration, loop: false } : region, n);
    let path = `M0 8h${n}`;
    for (let i = 0; i < n; i++) {
      const h = Math.min(8, (peaks[i] || 0) * (zoomWave ? 25 : 12));
      if (h >= .15) path += `M${i + .5} ${(8 - h).toFixed(2)}V${(8 + h).toFixed(2)}`;
    }
    return `<svg class="lp-arr-art" viewBox="0 0 ${n} 16" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.05"/></svg>`;
  }

  function regionMarkup(app, panel, region, track, active, inaudible) {
    const source = spanOf(region);
    const id = html(region.id);
    const color = html(track.color);
    const placement = (start, length) => `--region-color:${color};left:${px(panel, start)}px;width:${px(panel, length)}px`;
    const label = html(region.name);
    const folder = region.takeFolder && window.BeatTakes;
    const content = folder ? '' : art(app, region, panel.waveZoom);
    const faded = inaudible || region.muted ? ' is-muted' : '';
    const leftHandle = region.flex ? '' : '<span class="lp-arr-handle" data-handle="resize-left" title="Resize region start"></span>';
    const body = folder ? folder.header(app, region) : `<span class="lp-arr-region-name">${label}</span>${content}${leftHandle}<span class="lp-arr-handle" data-handle="resize-right" title="Resize region end"></span><span class="lp-arr-handle" data-handle="loop" title="Loop region"></span>`;
    let markup = `<div ${folder ? 'role="group"' : 'role="button"'} tabindex="0" data-focus="region-${id}" data-region="${id}" class="lp-arr-region${folder ? ' bt-folder' : ''}${active ? ' is-selected' : ''}${faded}" ${folder ? '' : `aria-pressed="${active}"`} aria-label="${label}, ${html(track.name)}, at ${format(region.start)}" title="${label} · ${format(region.start)}–${format(endOf(region))}" style="${placement(region.start, source)}">${body}</div>`;
    for (let start = region.start + source; start < endOf(region); start += source) {
      const length = Math.min(source, endOf(region) - start);
      markup += `<div aria-hidden="true" class="lp-arr-loop${faded}" data-region="${id}" style="${placement(start, length)}">${length === source ? content : `<div class="lp-arr-loop-crop" style="width:${px(panel, source)}px">${content}</div>`}<span class="lp-arr-loop-name">${label}</span></div>`;
    }
    return markup;
  }

  function trackMarkup(app, panel, track, index, regions, active, anySolo) {
    const id = html(track.id);
    const name = html(track.name);
    const highlighted = app.ui.track === track.id;
    const automation = window.BeatAutomation;
    const takeLanes = window.BeatTakes?.lanes(app, track, regions, { unit:px(panel, 1) }) ?? '';
    const envelope = automation?.lane(app, track, { regions, tool:panel.tool });
    const extra = takeRows(app, regions);
    const sizing = extra ? `--take-rows:${extra};` : '';
    const switchButton = (text, key, action) => `<button type="button" data-track-key="${key}" data-focus="${key}-${id}" aria-pressed="${!!track[key]}" aria-label="${action} ${name}" title="${action} ${name}">${text}</button>`;
    const slider = (key, label, min) => `<input type="range" min="${min}" max="1" step=".01" value="${track[key]}" data-level="${key}" data-focus="${key}-${id}" aria-label="${name} ${label}" title="${label}">`;
    return `<div class="hid-timeline-sticky-head lp-arr-head${highlighted ? ' is-selected' : ''}${extra ? ' has-takes' : ''}" data-track-id="${id}" style="${sizing}--track-color:${html(track.color)}">
      <span class="lp-arr-track-number" title="Drag to reorder track">${index + 1}</span>
      <span class="lp-arr-track-icon">${icons[track.kind]}</span>
      <button type="button" class="lp-arr-track-name" data-focus="track-${id}" aria-pressed="${highlighted}" title="${name}">${name}</button>
      <div class="lp-arr-head-controls">${switchButton('M', 'mute', 'Mute')}${switchButton('S', 'solo', 'Solo')}${track.kind !== 'audio' && window.BeatProject?.toggleRecord ? switchButton('R', 'armed', 'Record enable') : ''}${automation?.scopeButton?.(app, track) ?? ''}</div>
      ${automation?.controls(app, track) ?? ''}
      <div class="lp-arr-levels"><span class="lp-arr-level-meter" data-meter="${id}" aria-hidden="true"></span>${slider('volume', 'Volume', 0)}${slider('pan', 'Pan', -1)}</div>
    </div><div class="hid-timeline-time-grid lp-arr-lane${highlighted ? ' is-selected' : ''}${extra ? ' has-takes' : ''}${panel.tool === 'Pencil' ? ' is-pencil' : ''}${panel.tool === 'Marquee' ? ' is-marquee' : ''}" data-track-id="${id}" aria-label="${name} arrangement" tabindex="0" data-focus="lane-${id}"${sizing ? ` style="${sizing}"` : ''}>
      ${regions.map(region => regionMarkup(app, panel, region, track, active.has(region.id), track.mute || (anySolo && !track.solo))).join('')}
      ${envelope ? `<div class="lp-arr-envelope">${envelope}</div>` : ''}
      ${takeLanes}
    </div>`;
  }

  function takeRows(app, regions) {
    return window.BeatTakes?.rows(app, regions) ?? 0;
  }

  function baseLane(app, panel = tools.get(app)) {
    const height = panel?.lane ?? 34;
    return window.BeatAutomation?.visible(app) ? Math.max(height, 58) : height;
  }

  function rowHeights(app) {
    const height = baseLane(app);
    return app.project.tracks.map(track => height + TAKE_ROW * takeRows(app, app.project.regions.filter(region => region.trackId === track.id)));
  }

  function optionList(values, selected) {
    return values.map(([value, name]) => `<option value="${value}"${value === selected ? ' selected' : ''}>${name}</option>`).join('');
  }

  function toolbar(app, panel) {
    const menu = name => `<button type="button" data-menu="${name}" data-focus="menu-${name}" aria-haspopup="menu">${name} ⌄</button>`;
    const toggle = (action, label, image, pressed) => `<button type="button" data-action="${action}" data-focus="${action}" aria-label="${label}" title="${label}" aria-pressed="${pressed}">${image}</button>`;
    const toolbox = (label, key) => `<select data-setting="${key}" data-focus="${key}" aria-label="${label}" title="${label}">${optionList([['Pointer', '↖ Pointer'], ['Pencil', '✎ Pencil'], ['Marquee', '▧ Marquee'], ['Scissors', '✂ Scissors']], panel[key])}</select>`;
    return `<div class="lp-arr-toolbar" aria-label="Tracks controls"><div class="lp-arr-group">${menu('Edit')}${menu('Functions')}${menu('View')}${toggle('markers', 'Show Global Tracks', icons.marker, panel.markers)}${toggle('catch', 'Catch Playhead', icons.catch, panel.catch)}${window.BeatAutomation?.button(app) ?? ''}</div><div class="lp-arr-group">${toolbox('Left-click Tool', 'tool')}${toolbox('Command-click Tool', 'commandTool')}</div><div class="lp-arr-group"><label>Snap: <select data-setting="snap" data-focus="snap" aria-label="Snap">${optionList([['smart','Smart'],['16','Bar'],['4','Beat'],['1','Division'],['off','Off']], panel.snap)}</select></label><label>Drag: <select data-setting="dragMode" data-focus="drag-mode" aria-label="Drag mode">${optionList([['No Overlap','No Overlap'],['Overlap','Overlap']], panel.dragMode)}</select></label>${toggle('waveZoom','Waveform Zoom',icons.waveform,panel.waveZoom)}<label title="Vertical Zoom">${icons.vertical}<input type="range" min="25" max="76" value="${panel.lane}" data-setting="lane" data-focus="vertical-zoom" aria-label="Vertical Zoom"></label><label title="Horizontal Zoom">${icons.horizontal}<input type="range" min="24" max="256" value="${Math.round(panel.bar)}" data-setting="bar" data-focus="horizontal-zoom" aria-label="Horizontal Zoom"></label></div></div>`;
  }

  function paintCycle(app, panel, range = app.project.cycle, enabled = app.ui.cycle) {
    const [start, end] = range;
    panel.cycle.classList.toggle('is-on', !!enabled);
    panel.cycle.style.left = `${px(panel, start)}px`;
    panel.cycle.style.width = `${px(panel, end - start)}px`;
    panel.cycle.title = `Cycle · ${format(start)}–${format(end)}`;
  }

  function render(app) {
    let panel = tools.get(app);
    if (!panel) {
      const root = document.getElementById('tracks');
      panel = { root, bar: 105, lane: 34, snap: 'smart', dragMode: 'No Overlap', tool: 'Pointer', commandTool: 'Pencil', markers: true, catch: false, waveZoom: false, selection: { primary: null, extra: new Set() } };
      tools.set(app, panel);
      root.classList.add('lp-tracks');
      bind(app, panel);
    }
    const { root } = panel;
    root.classList.toggle('shows-automation', !!window.BeatAutomation?.visible(app));
    const activeElement = document.activeElement;
    const focus = root.contains(activeElement) ? activeElement.dataset.focus : null;
    const left = panel.scroll?.scrollLeft || 0;
    const top = panel.scroll?.scrollTop || 0;
    const project = app.project;
    const selectedIds = new Set(selected(app).map(r => r.id));
    const inLane = new Map(project.tracks.map(track => [track.id, []]));
    for (const region of project.regions) inLane.get(region.trackId)?.push(region);
    const anySolo = project.tracks.some(track => track.solo);
    const width = px(panel, project.bars * BAR);
    root.style.setProperty('--bar', `${panel.bar}px`);
    root.style.setProperty('--lane', `${baseLane(app, panel)}px`);
    if (app.ui.main === 'both') root.parentElement.style.setProperty('--dual-row', `${baseLane(app, panel)}px`);
    root.style.setProperty('--arr-width', `${width}px`);
    const numbering = Array.from({ length: project.bars }, (_, i) => panel.bar >= 38 || i % 2 === 0 ? `<span style="left:${i * panel.bar}px">${i + 1}</span>` : '').join('');
    const markers = (project.markers || []).slice().sort(byPosition);
    const markerMarkup = panel.markers ? `
      <div class="hid-timeline-sticky-head lp-arr-marker-head">Marker <button type="button" data-action="marker-add" data-focus="marker-add" aria-label="Create Marker at Playhead" title="Create Marker at Playhead">＋</button></div>
      <div class="hid-timeline-time-grid lp-arr-markers">${markers.map((marker, i) => {
        const length = (markers[i + 1]?.start ?? projectEnd(app)) - marker.start;
        return `<button type="button" class="lp-arr-marker" data-marker="${marker.start}" data-focus="marker-${marker.start}" style="left:${px(panel, marker.start)}px;width:${px(panel, length)}px;--marker-color:${html(marker.color || '#82857d')}" title="${html(marker.name)} · ${format(marker.start)}">${html(marker.name)}</button>`;
      }).join('')}</div>` : '';
    const showChords = panel.markers && (panel.chords ?? project.tracks.some(track => track.sessionType));
    const chordMarkup = showChords ? window.BeatSession?.chordRow(app, {unit:px(panel, 1)}) ?? '' : '';
    root.innerHTML = `${toolbar(app, panel)}
      <div class="lp-arr-scroll"><div class="hid-timeline-row lp-arr-plane${panel.markers ? ' has-markers' : ''}${chordMarkup ? ' has-chords' : ''}">
        <div class="hid-timeline-ruler hid-timeline-sticky-ruler hid-timeline-sticky-head lp-arr-corner">
          <button type="button" data-menu="New Track" data-focus="new-track" aria-haspopup="menu" aria-label="New Tracks" title="New Tracks">${icons.plus}</button>
          <button type="button" data-action="duplicate-track" data-focus="duplicate-track" aria-label="Duplicate Track Settings" title="Duplicate Track Settings">${icons.duplicate}</button>
          <button type="button" data-action="markers" data-focus="global-tracks" aria-pressed="${panel.markers}" aria-label="Toggle Global Tracks" title="Toggle Global Tracks">${icons.marker}</button>
        </div>
        <div class="hid-timeline-ruler hid-timeline-sticky-ruler lp-arr-ruler" tabindex="0" data-focus="ruler" aria-label="Bars ruler">
          <div class="hid-timeline-time-grid lp-arr-cycle-lane"><div class="hid-timeline-band lp-arr-cycle"><i data-cycle="left"></i><i data-cycle="right"></i></div></div>
          <div class="hid-timeline-time-grid lp-arr-scale">${numbering}</div><div class="hid-timeline-playhead lp-arr-position"></div>
        </div>
        ${markerMarkup}${chordMarkup}${project.tracks.map((track, i) => trackMarkup(app, panel, track, i, inLane.get(track.id).sort(byPosition), selectedIds, anySolo)).join('')}
        <div class="lp-arr-bg"></div><div class="hid-timeline-playhead lp-arr-position lp-arr-main-position"></div>
      </div></div>
      <div class="lp-arr-menu" role="menu" hidden></div>
      <input class="lp-arr-file" type="file" accept="audio/*,.wav,.aif,.aiff,.caf,.mp3,.m4a" hidden>`;
    if (chordMarkup) window.BeatSession.bindChordRow(root, app);
    if (window.BeatLive) {
      root.querySelector('[data-menu="View"]').insertAdjacentHTML('afterend', window.BeatLive.modeControls(app));
      root.querySelector('[data-act="view-live"]').onclick = () => app.setMain(app.ui.main === 'both' ? 'tracks' : 'both');
      root.querySelector('[data-act="view-tracks"]').onclick = () => app.setMain('live');
    }
    panel.scroll = root.querySelector('.lp-arr-scroll');
    panel.plane = root.querySelector('.lp-arr-plane');
    panel.ruler = root.querySelector('.lp-arr-ruler');
    panel.cycle = root.querySelector('.lp-arr-cycle');
    panel.menu = root.querySelector('.lp-arr-menu');
    panel.positions = root.querySelectorAll('.lp-arr-position');
    panel.meters = Array.from(root.querySelectorAll('[data-meter]'), node => ({ node, id: node.dataset.meter, level: 0 }));
    panel.routes = Array.from(root.querySelectorAll('.lp-arr-lane'), node => ({ node, id: node.dataset.trackId, live: false }));
    panel.frameX = NaN;
    panel.frameMode = null;
    panel.scroll.scrollTo(left, top);
    if (focus) root.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    paintCycle(app, panel);
    frame(app);
  }

  function frame(app) {
    const panel = tools.get(app);
    if (!panel?.positions || panel.root.hidden) return;
    const x = px(panel, app.audio.songPosition());
    const playing = app.audio.song.playing;
    const mode = app.isRecording() ? 'is-recording' : playing ? 'is-playing' : '';
    if (panel.frameX !== x) {
      for (const line of panel.positions) line.style.transform = `translateX(${x}px)`;
      panel.frameX = x;
    }
    if (panel.frameMode !== mode) {
      for (const line of panel.positions) {
        line.classList.toggle('is-playing', mode === 'is-playing');
        line.classList.toggle('is-recording', mode === 'is-recording');
      }
      panel.frameMode = mode;
    }
    for (const route of panel.routes) {
      const live = app.ui.live?.ownership?.[route.id] === 'live';
      if (route.live === live) continue;
      route.live = live;
      route.node.classList.toggle('is-live-owned', live);
      if (live) route.node.setAttribute('aria-description', 'Live Loops is the active source for this track.');
      else route.node.removeAttribute('aria-description');
    }
    for (const meter of panel.meters) {
      const level = Math.round(Math.min(1, app.audio.meter(meter.id) * 2) * 100);
      if (meter.level === level) continue;
      meter.level = level;
      meter.node.style.setProperty('--meter', `${level}%`);
    }
    if (panel.gesture?.edgeEvent) scrollDuringDrag(app, panel);
    paintRecording(app, panel);
    if (panel.catch && !panel.gesture && playing) {
      const head = panel.ruler.offsetLeft;
      const view = panel.scroll.clientWidth - head;
      if (view > 0 && (x < panel.scroll.scrollLeft || x >= panel.scroll.scrollLeft + view - 6)) panel.scroll.scrollLeft = Math.max(0, x - view * .1);
    }
  }

  function paintRecording(app, panel) {
    const draft = window.BeatProject?.recordingRegion?.(app);
    if (!draft) {
      panel.recording?.node.remove();
      panel.recording = null;
      return;
    }
    if (!panel.recording || !panel.recording.node.isConnected || panel.recording.id !== draft.id) {
      panel.recording?.node.remove();
      const lane = panel.plane.querySelector(`.lp-arr-lane[data-track-id="${CSS.escape(draft.trackId)}"]`);
      if (!lane) return;
      const node = document.createElement('div');
      node.className = 'lp-arr-region is-recording';
      node.style.left = `${px(panel, draft.start)}px`;
      node.setAttribute('aria-label', `Recording ${draft.name}`);
      const name = document.createElement('span');
      name.className = 'lp-arr-region-name';
      name.textContent = draft.name;
      node.append(name);
      lane.append(node);
      panel.recording = { id: draft.id, node, length: -1, notes: '', art: null };
    }
    const record = panel.recording;
    const length = Math.max(1, draft.length);
    const notes = draft.notes.map(note => `${note.start}/${note.length}/${note.pitch}`).join(',');
    if (record.length === length && record.notes === notes) return;
    record.node.style.width = `${px(panel, length)}px`;
    record.art?.remove();
    record.node.insertAdjacentHTML('beforeend', art(app, { ...draft, length }, false));
    record.art = record.node.querySelector('.lp-arr-art');
    record.length = length;
    record.notes = notes;
  }

  function editTracks(app, id, label, change) {
    app.edit(label, project => Object.assign(trackIn(project, id), change));
  }

  function updateRegions(app, label, drafts, removed = []) {
    app.edit(label, project => {
      if (removed.length) project.regions = project.regions.filter(region => !removed.includes(region.id));
      for (const draft of drafts) {
        const index = project.regions.findIndex(region => region.id === draft.id);
        if (index === -1) project.regions.push(draft);
        else project.regions[index] = draft;
      }
    });
  }

  function selectAndFocus(app, regions) {
    if (!regions.length) return;
    const panel = tools.get(app);
    pick(app, regions[0].id, { extra: new Set(regions.slice(1).map(region => region.id)) });
    panel.root.querySelector(`[data-focus="${CSS.escape(`region-${regions[0].id}`)}"]`)?.focus({ preventScroll: true });
  }

  function createRegion(app, context) {
    const { trackId, start, kind } = context;
    const track = trackIn(app.project, trackId);
    if (!track || start >= projectEnd(app)) return;
    if (track.kind === 'audio') {
      tools.get(app).importTarget = { trackId, start };
      tools.get(app).root.querySelector('.lp-arr-file').click();
      return;
    }
    if (kind === 'session' || !kind && track.sessionType) { window.BeatSession?.addRegion(app, trackId, start); return; }
    const next = app.project.regions.filter(r => r.trackId === trackId && r.start > start).sort(byPosition)[0];
    const region = app.newRegion(kind || (track.kind === 'drums' ? 'pattern' : 'midi'), trackId, start);
    region.length = Math.min(region.length, (next?.start ?? projectEnd(app)) - start);
    if (!validPlacement(app, tools.get(app), [region])) return app.status('Choose an empty position on this track.');
    updateRegions(app, `Create ${region.kind === 'midi' ? 'MIDI' : 'Pattern'} Region`, [region]);
    selectAndFocus(app, [region]);
  }

  async function importAudio(app, file, { trackId, start }) {
    const importedProject = app.project;
    const decoder = new AudioContext();
    try {
      const buffer = await decoder.decodeAudioData(await file.arrayBuffer());
      if (app.project !== importedProject) return;
      if (trackIn(importedProject, trackId)?.kind !== 'audio' || start >= projectEnd(app)) {
        app.status('Choose an audio track and a position inside the project.');
        return;
      }
      const sourceLength = Math.max(1, Math.ceil(buffer.duration * app.project.tempo / 15));
      const steps = Math.min(projectEnd(app) - start, sourceLength);
      const samples = buffer.length;
      const pcm = new Array(samples).fill(0);
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const source = buffer.getChannelData(channel);
        for (let i = 0; i < samples; i++) pcm[i] += source[i] / buffer.numberOfChannels;
      }
      const region = { ...app.newRegion('audio', trackId, start), name: file.name.replace(/\.[^.]+$/, ''), length: steps, wave: { kind: 'recording', pcm, sampleRate: buffer.sampleRate } };
      if (!validPlacement(app, tools.get(app), [region])) return app.status('The audio file does not fit at this position. Choose an empty space.');
      app.edit('Add Audio File', project => {
        window.BeatProjectAudio?.attach(project, region, { name:file.name, length:sourceLength });
        project.regions.push(region);
      });
      selectAndFocus(app, [region]);
    } catch (error) {
      app.status(`Unable to add audio: ${error.message}`);
    } finally { await decoder.close(); }
  }

  function addTrack(app, kind, duplicate = null) {
    const setup = {
      drums: ['Drum Machine Designer', '#a83b78', 'kit'],
      instrument: ['Software Instrument', '#4a9463', 'keys'],
      audio: ['Audio', '#357fac', ''],
    };
    const [name, color, patch] = setup[kind];
    const track = duplicate ? structuredClone(duplicate) : { kind, color, patch, volume: .75, pan: 0, mute: false, solo: false };
    Object.assign(track, { id: app.id('track'), name: duplicate ? `${duplicate.name} copy` : `${name} ${app.project.tracks.length + 1}`, armed: false });
    app.edit(duplicate ? 'Duplicate Track Settings' : 'New Track', project => {
      const index = project.tracks.findIndex(item => item.id === (duplicate?.id ?? app.ui.track));
      project.tracks.splice(index < 0 ? project.tracks.length : index + 1, 0, track);
    });
    app.selectTrack(track.id);
    reveal(app, track.id, Math.floor(app.audio.songPosition()));
  }

  function beginRename(app, kind, item) {
    const panel = tools.get(app);
    const label = kind === 'region' ? 'Rename Region' : kind === 'marker' ? 'Rename Marker' : 'Rename Track';
    const key = kind === 'marker' ? item.start : item.id;
    const target = panel.root.querySelector(`[data-focus="${CSS.escape(`${kind}-${key}`)}"]`);
    if (!target) return;
    const input = document.createElement('input');
    input.className = 'lp-arr-rename';
    input.value = item.name;
    input.setAttribute('aria-label', label);
    const parent = kind === 'track' ? target.closest('.lp-arr-head') : target.parentElement;
    if (kind === 'track') parent.append(input);
    else if (kind === 'region') target.append(input);
    else {
      input.style.left = target.style.left;
      input.style.width = target.style.width;
      parent.append(input);
    }
    const finish = save => {
      if (!input.isConnected) return;
      const name = input.value.trim();
      input.remove();
      target.focus({ preventScroll: true });
      if (!save || !name || name === item.name) return;
      app.edit(label, project => {
        const objects = kind === 'region' ? project.regions : kind === 'marker' ? project.markers : project.tracks;
        const original = objects.find(object => kind === 'marker' ? object.start === key : object.id === key);
        original.name = name;
      });
    };
    input.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        finish(event.key === 'Enter');
      }
    });
    input.addEventListener('blur', () => finish(true));
    input.focus({ preventScroll: true });
    input.select();
  }

  function reveal(app, trackId, start) {
    const panel = tools.get(app);
    const head = panel.ruler.offsetLeft;
    const x = px(panel, start);
    if (x < panel.scroll.scrollLeft || x > panel.scroll.scrollLeft + panel.scroll.clientWidth - head - 12) panel.scroll.scrollLeft = Math.max(0, x - 10);
    const lane = panel.root.querySelector(`.lp-arr-lane[data-track-id="${CSS.escape(trackId || '')}"]`);
    if (lane) {
      const top = lane.offsetTop;
      if (top < panel.scroll.scrollTop + panel.ruler.offsetHeight) panel.scroll.scrollTop = top - panel.ruler.offsetHeight;
      if (top + lane.offsetHeight > panel.scroll.scrollTop + panel.scroll.clientHeight) panel.scroll.scrollTop = top + lane.offsetHeight - panel.scroll.clientHeight;
    }
  }

  function moveGroup(app, regions, delta, laneDelta) {
    if (!regions.length) return [];
    const tracks = app.project.tracks;
    return regions.map(region => ({ ...region, start: region.start + delta, trackId: tracks[tracks.findIndex(t => t.id === region.trackId) + laneDelta]?.id }));
  }

  function paste(app, panel, source, start, trackId, label) {
    if (!source?.length) return;
    const anchor = source[0];
    const tracks = app.project.tracks;
    const lane = tracks.findIndex(t => t.id === trackId) - tracks.findIndex(t => t.id === anchor.trackId);
    const drafts = moveGroup(app, source, start - anchor.start, lane);
    const plan = planPlacement(app, panel, drafts, true);
    if (!plan?.placed.length) return app.status('Regions do not fit on these tracks at the playhead.');
    applyPlacement(app, label, plan, true);
  }

  function copyRegion(region) {
    const { wave, takeFolder, ...editable } = region;
    const copy = structuredClone(editable);
    if (wave) copy.wave = wave;
    if (takeFolder) {
      const { takes, ...comp } = takeFolder;
      copy.takeFolder = { ...structuredClone(comp), takes: takes.map(copyRegion) };
    }
    return copy;
  }

  function applyPlacement(app, label, plan, copy) {
    const placed = copy ? plan.placed.map(region => ({ ...copyRegion(region), id: app.id('region') })) : plan.placed;
    updateRegions(app, label, placed.concat(plan.trimmed), plan.removed);
    selectAndFocus(app, placed);
    reveal(app, placed[0].trackId, placed[0].start);
  }

  function removeRegions(app, regions, label = 'Delete Regions') {
    if (!regions.length) return;
    const ids = new Set(regions.map(region => region.id));
    app.edit(label, project => { project.regions = project.regions.filter(region => !ids.has(region.id)); });
    app.selectTrack(app.ui.track);
  }

  function split(app, regions, position) {
    const drafts = [];
    for (const region of regions) {
      const offset = position - region.start;
      if (offset <= 0 || position >= endOf(region) || region.loop || region.takeFolder || region.flex) continue;
      drafts.push(resizeWindow(region, 0, offset), { ...resizeWindow(region, offset, region.length - offset), id: app.id('region') });
    }
    if (!drafts.length) return app.status(regions.some(region => region.flex) ? 'Clear Flex edits before splitting.' : 'Place the playhead inside a non-looped region. Flatten Take Folders before splitting.');
    updateRegions(app, 'Split Regions', drafts);
    selectAndFocus(app, drafts);
  }

  function join(app, regions) {
    const first = regions[0];
    if (regions.length < 2 || regions.some(r => r.kind !== 'midi' || r.loop || r.trackId !== first.trackId)) return app.status('Select two or more non-looped MIDI regions on one track to join.');
    const start = Math.min(...regions.map(region => region.start));
    const end = Math.max(...regions.map(endOf));
    const notes = regions.flatMap(region => (region.notes || []).filter(note => note.start < region.length).map(note => ({ ...note, start: note.start + region.start - start, length: Math.min(note.length, region.length - note.start) }))).sort(byPosition);
    const combined = { ...first, start, length: end - start, notes };
    delete combined.session;
    const ids = new Set(regions.map(region => region.id));
    app.edit('Join Regions', project => { project.regions = project.regions.filter(region => !ids.has(region.id)); project.regions.push(combined); });
    selectAndFocus(app, [combined]);
  }

  function command(app, name, context = {}) {
    const panel = tools.get(app);
    if (!panel) return false;
    const regions = selected(app).sort(byPosition);
    const region = regions[0];
    const trackId = context.trackId ?? app.ui.track ?? app.project.tracks[0]?.id;
    const track = trackIn(app.project, trackId);
    const playhead = Math.floor(app.audio.songPosition());
    const start = clamp(context.start ?? snap(panel, playhead, panel.snap === 'off'), 0, projectEnd(app) - 1);
    switch (name) {
      case 'undo': app.undo?.(); break;
      case 'redo': app.redo?.(); break;
      case 'undo-history': app.showHistory(); break;
      case 'newTrack': showMenu(app, panel.root.querySelector('[data-focus="new-track"]'), 'New Track'); break;
      case 'new-audio': case 'new-drums': case 'new-instrument': addTrack(app, name.slice(4)); break;
      case 'new-bass-player': window.BeatSession.newTrack(app, 'bass'); break;
      case 'new-keyboard-player': window.BeatSession.newTrack(app, 'keyboard'); break;
      case 'new-drummer': window.BeatSession.newTrack(app, 'drummer'); break;
      case 'session': createRegion(app, {trackId, start, kind:'session'}); break;
      case 'chord-lane':
        panel.chords=!(panel.markers && (panel.chords ?? app.project.tracks.some(item=>item.sessionType)));
        if(panel.chords)panel.markers=true;
        render(app);
        break;
      case 'duplicate-track': if (track) addTrack(app, track.kind, track); break;
      case 'delete-track':
        if (!track || app.project.tracks.length < 2) return true;
        app.edit('Delete Track', project => {
          project.tracks = project.tracks.filter(item => item.id !== trackId);
          project.regions = project.regions.filter(item => item.trackId !== trackId);
          if (project.live) project.live.cells = project.live.cells.filter(cell => cell.region.trackId !== trackId);
        });
        app.selectTrack(app.project.tracks[0].id);
        break;
      case 'rename-track': if (track) beginRename(app, 'track', track); break;
      case 'create': createRegion(app, { trackId, start, kind: context.kind }); break;
      case 'midi': createRegion(app, { trackId, start, kind: 'midi' }); break;
      case 'pattern': createRegion(app, { trackId, start, kind: 'pattern' }); break;
      case 'copy': case 'cut':
        if (regions.length) panel.clipboard = regions.map(copyRegion);
        if (name === 'cut') removeRegions(app, regions, 'Cut Regions');
        break;
      case 'paste': paste(app, panel, panel.clipboard, context.start ?? playhead, trackId, 'Paste Regions'); break;
      case 'duplicate':
        if (region) paste(app, panel, regions, Math.max(...regions.map(endOf)), region.trackId, 'Repeat Regions');
        break;
      case 'delete': removeRegions(app, regions); break;
      case 'rename': if (region) beginRename(app, 'region', region); break;
      case 'pack-takes':
        if (window.BeatTakes?.canPack(regions)) window.BeatTakes.pack(app, regions);
        break;
      case 'create-takes':
        window.BeatTakes?.createLocal(app, { trackId, start });
        break;
      case 'loop':
        if (regions.some(item => item.takeFolder)) return app.status('Flatten Take Folders before looping.');
        if (region) {
          const looping = regions.some(item => !item.loop);
          updateRegions(app, looping ? 'Loop Regions' : 'Unloop Regions', regions.map(item => ({ ...item, loop: looping, sourceLength: looping ? spanOf(item) : undefined, length: looping ? Math.max(spanOf(item), nextBoundary(app, item) - item.start) : spanOf(item) })));
        }
        break;
      case 'mute': if (region) updateRegions(app, 'Mute Regions', regions.map(item => ({ ...item, muted: regions.some(r => !r.muted) }))); break;
      case 'split': split(app, regions, context.start ?? playhead); break;
      case 'join': join(app, regions); break;
      case 'moveToPlayhead': case 'moveEarlier': case 'moveLater': case 'moveUp': case 'moveDown':
        if (region) {
          const delta = name === 'moveToPlayhead' ? (context.start ?? playhead) - region.start : name === 'moveEarlier' ? -resolution(panel) : name === 'moveLater' ? resolution(panel) : 0;
          if (name === 'moveToPlayhead' && !delta) break;
          const lane = name === 'moveUp' ? -1 : name === 'moveDown' ? 1 : 0;
          const drafts = moveGroup(app, regions, delta, lane);
          const plan = planPlacement(app, panel, drafts, false);
          if (plan?.placed.length) applyPlacement(app, 'Move Regions', plan, false);
          else app.status('Regions do not fit there.');
        }
        break;
      case 'trimStart': case 'trimEnd':
        if (region?.takeFolder) return app.status('Flatten the Take Folder before trimming.');
        if (region?.flex && name === 'trimStart') return app.status('Clear Flex edits before trimming the start.');
        if (region && playhead > region.start && playhead < endOf(region) && !region.loop) {
          const offset = playhead - region.start;
          updateRegions(app, 'Trim Region at Playhead', [name === 'trimStart' ? resizeWindow(region, offset, region.length - offset) : resizeWindow(region, 0, offset)]);
        }
        break;
      case 'zoomFit': {
        const last = app.project.regions.reduce((end, item) => Math.max(end, endOf(item)), BAR);
        panel.bar = clamp((panel.scroll.clientWidth - panel.ruler.offsetLeft - 3) / (last / BAR), 24, 256);
        render(app);
        panel.scroll.scrollLeft = 0;
        break;
      }
      case 'gotoSelection':
        if (region) { app.locate(region.start); reveal(app, region.trackId, region.start); frame(app); }
        break;
      case 'gotoPlayhead': reveal(app, trackId, playhead); break;
      case 'selectAll': selectAndFocus(app, app.project.regions); break;
      case 'selectTrackRegions': selectAndFocus(app, app.project.regions.filter(item => item.trackId === trackId).sort(byPosition)); break;
      case 'markers': case 'catch': case 'waveZoom': panel[name] = !panel[name]; render(app); break;
      case 'automation': window.BeatAutomation?.toggle(app); break;
      case 'marker-add':
        if ((app.project.markers || []).some(marker => marker.start === playhead)) return true;
        app.edit('Create Marker', project => {
          project.markers ??= [];
          project.markers.push({ start: playhead, name: `Marker ${project.markers.length + 1}` });
        });
        break;
      case 'marker-rename': if (context.marker) beginRename(app, 'marker', context.marker); break;
      case 'marker-delete': if (context.marker) app.edit('Delete Marker', project => { project.markers = project.markers.filter(marker => marker.start !== context.marker.start); }); break;
      default: return false;
    }
    return true;
  }

  function menuItems(app, kind, context) {
    const panel = tools.get(app);
    const current = selected(app);
    const has = current.length > 0;
    const edits = [['Cut', 'cut', '⌘X', has], ['Copy', 'copy', '⌘C', has], ['Paste', 'paste', '⌘V', !!panel.clipboard], ['Delete', 'delete', '⌫', has]];
    const editable = has && current.every(region => !region.takeFolder);
    const canSplit = editable && current.every(region => !region.flex);
    const canTrimStart = editable && !current[0]?.flex;
    const takes = window.BeatTakes ? [['Pack Take Folder', 'pack-takes', '', window.BeatTakes.canPack(current)], ['Create Shaker Take Folder', 'create-takes']] : [];
    const functions = [['Loop On/Off', 'loop', 'L', editable], ['Mute On/Off', 'mute', '⌃M', has], ['Repeat Regions', 'duplicate', '⌘R', has], ['Split at Playhead', 'split', '⌘T', canSplit], ['Join MIDI Regions', 'join', '⌘J', current.length > 1 && current.every(region => region.kind === 'midi')], ...takes, null, ['Move to Playhead', 'moveToPlayhead', ';', has], ['Nudge Left', 'moveEarlier', '⌥←', has], ['Nudge Right', 'moveLater', '⌥→', has], ['Move to Track Above', 'moveUp', '⌥↑', has], ['Move to Track Below', 'moveDown', '⌥↓', has], null, ['Trim Start to Playhead', 'trimStart', '', canTrimStart], ['Trim End to Playhead', 'trimEnd', '', editable]];
    switch (kind) {
      case 'Edit': return [['Undo', 'undo', '⌘Z', app.history().length > 0], ['Redo', 'redo', '⇧⌘Z', app.redoHistory().length > 0], ['Undo History', 'undo-history', '⌥⌘Z', true], null, ...edits, null, ['Select All Regions', 'selectAll', '⌘A', app.project.regions.length > 0]];
      case 'Functions': return functions;
      case 'View': return [
        ['Go to Selection', 'gotoSelection', '', has], ['Go to Playhead', 'gotoPlayhead'], ['Zoom to Fit', 'zoomFit', 'Z'], null,
        ...(window.BeatAutomation ? [[window.BeatAutomation.visible(app) ? 'Hide Automation' : 'Show Automation', 'automation', 'A']] : []),
        [panel.markers ? 'Hide Global Tracks' : 'Show Global Tracks', 'markers'],
        ...(window.BeatSession ? [[panel.markers && (panel.chords ?? app.project.tracks.some(item=>item.sessionType)) ? 'Hide Chord Track' : 'Show Chord Track', 'chord-lane']] : []),
        [panel.catch ? 'Disable Catch Playhead' : 'Enable Catch Playhead', 'catch'],
        [panel.waveZoom ? 'Reset Waveform Zoom' : 'Enlarge Waveforms', 'waveZoom'],
      ];
      case 'New Track': return [['New Software Instrument Track', 'new-instrument'], ['New Drum Machine Designer Track', 'new-drums'], ['New Audio Track', 'new-audio'], ...(window.BeatSession ? [null, ['New Drummer Track', 'new-drummer'], ['New Bass Player Track', 'new-bass-player'], ['New Keyboard Player Track', 'new-keyboard-player']] : [])];
      case 'track': return [['Rename Track', 'rename-track'], ['Select All Regions on Track', 'selectTrackRegions'], ['Duplicate Track Settings', 'duplicate-track'], ['Delete Track', 'delete-track', '', app.project.tracks.length > 1]];
      case 'region': return [['Rename Region', 'rename', '⇧N'], ...edits, null, ...functions];
      case 'lane': {
        const laneTrack=trackIn(app.project, context.trackId);
        const paste=['Paste', 'paste', '⌘V', !!panel.clipboard];
        return laneTrack.kind === 'audio' ? [['Add Audio File…', 'create'], ...(window.BeatTakes ? [['Create Shaker Take Folder', 'create-takes']] : []), paste] : [...(laneTrack.sessionType ? [['Create Session Player Region', 'session']] : []), ['Create MIDI Region', 'midi'], ['Create Pattern Region', 'pattern'], paste];
      }
      case 'marker': return [['Rename Marker', 'marker-rename'], ['Delete Marker', 'marker-delete']];
      default: return [];
    }
  }

  function closeMenu(panel, restore = false) {
    panel.menu.hidden = true;
    if (restore) panel.menuAnchor?.focus({ preventScroll: true });
  }

  function showMenu(app, anchor, kind, context = {}, point = null) {
    const panel = tools.get(app);
    if (!point && !panel.menu.hidden && panel.menuAnchor === anchor) return closeMenu(panel, true);
    panel.menuContext = context;
    panel.menuAnchor = anchor;
    panel.menu.innerHTML = menuItems(app, kind, context).map(item => item ? `<button type="button" role="menuitem" data-choice="${item[1]}"${item[3] === false ? ' disabled' : ''}>${item[0]}${item[2] ? `<kbd>${item[2]}</kbd>` : ''}</button>` : '<hr role="separator">').join('');
    panel.menu.hidden = false;
    const root = panel.root.getBoundingClientRect();
    const origin = anchor.getBoundingClientRect();
    panel.menu.style.maxHeight = `${Math.max(38, root.height - 8)}px`;
    panel.menu.style.left = `${clamp((point?.x ?? origin.left) - root.left, 0, Math.max(0, root.width - panel.menu.offsetWidth - 3))}px`;
    panel.menu.style.top = `${clamp((point?.y ?? origin.bottom) - root.top, 0, Math.max(0, root.height - panel.menu.offsetHeight - 3))}px`;
    panel.menu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  function zoom(app, panel, bar, lane, screenX = null) {
    const viewport = panel.ruler.getBoundingClientRect();
    const x = screenX == null ? panel.ruler.offsetLeft : screenX - viewport.left - panel.scroll.scrollLeft + panel.ruler.offsetLeft;
    const step = (panel.scroll.scrollLeft + x - panel.ruler.offsetLeft) * BAR / panel.bar;
    panel.bar = clamp(bar, 24, 256);
    panel.lane = clamp(lane, 25, 76);
    render(app);
    panel.scroll.scrollLeft = Math.max(0, px(panel, step) - x + panel.ruler.offsetLeft);
  }

  function ghost(panel, drafts, copy, valid) {
    panel.plane.querySelectorAll('.lp-arr-ghost').forEach(node => node.remove());
    for (const region of drafts) {
      const lane = panel.plane.querySelector(`.lp-arr-lane[data-track-id="${CSS.escape(region.trackId || '')}"]`);
      if (!lane) continue;
      const token = document.createElement('span');
      token.className = `lp-arr-ghost${copy ? ' is-copy' : ''}${valid ? '' : ' is-invalid'}`;
      token.style.setProperty('--region-color', lane.previousElementSibling.style.getPropertyValue('--track-color'));
      token.style.left = `${px(panel, region.start)}px`;
      token.style.width = `${px(panel, region.length)}px`;
      token.textContent = `${region.name} · ${format(region.start)}`;
      lane.append(token);
    }
  }

  function startGesture(app, panel, event) {
    if (event.button !== 0 || event.ctrlKey || event.target.closest(`button,input,select,.lp-arr-menu,${gestureOwner}`)) return;
    const target = event.target;
    const ruler = target.closest('.lp-arr-ruler');
    const lane = target.closest('.lp-arr-lane');
    const handle = target.closest('[data-handle]');
    const trackNumber = target.closest('.lp-arr-track-number');
    const regionElement = target.closest('[data-region]');
    const region = regionElement && regionIn(app.project, regionElement.dataset.region);
    const tool = event.metaKey ? panel.commandTool : panel.tool;
    if (!(ruler || lane || trackNumber)) return;
    const pos = clamp(rulerPosition(panel, event.clientX), 0, projectEnd(app));
    const gesture = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, planeY: event.clientY - panel.plane.getBoundingClientRect().top, pos, moved: false, laneId: lane?.dataset.trackId, region, focus: (regionElement || lane || ruler)?.dataset.focus };
    if (ruler) {
      const inCycleLane = target.closest('.lp-arr-cycle-lane');
      const inCycle = target.closest('.lp-arr-cycle');
      gesture.action = inCycleLane ? target.dataset.cycle || (inCycle ? 'cycle-move' : 'cycle-new') : 'seek';
      if (gesture.action === 'seek') { app.locate(Math.floor(Math.min(projectEnd(app) - 1, pos))); frame(app); }
    } else if (trackNumber) {
      gesture.action = 'reorder';
      gesture.trackId = trackNumber.closest('.lp-arr-head').dataset.trackId;
    } else if (region) {
      gesture.action = handle?.dataset.handle || (tool === 'Scissors' ? 'split' : tool === 'Marquee' ? 'marquee' : 'move');
      const current = selected(app);
      gesture.regions = current.some(item => item.id === region.id) ? current : [region];
      gesture.startIndex = app.project.tracks.findIndex(track => track.id === region.trackId);
    } else gesture.action = tool === 'Pencil' ? 'create' : 'marquee';
    panel.gesture = gesture;
    panel.root.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function moveGesture(app, panel, event) {
    const g = panel.gesture;
    if (!g || g.pointerId !== event.pointerId) return;
    if (!g.moved && Math.hypot(g.x - event.clientX, g.y - event.clientY) < 3) return;
    g.moved = true;
    if (['move', 'resize-left', 'resize-right', 'loop', 'marquee', 'reorder'].includes(g.action)) g.edgeEvent = event;
    const pos = clamp(rulerPosition(panel, event.clientX), 0, projectEnd(app));
    const step = snap(panel, pos, panel.snap === 'off' || event.ctrlKey);
    const delta = snap(panel, pos - g.pos, panel.snap === 'off' || event.ctrlKey);
    const minimum = panel.snap === 'off' ? 1 : resolution(panel);
    const pointerElement = document.elementFromPoint(event.clientX, event.clientY);
    const lane = pointerElement?.closest('.lp-arr-lane, .lp-arr-head');
    const trackId = lane?.dataset.trackId;
    const original = g.region;
    switch (g.action) {
      case 'seek': app.locate(Math.min(projectEnd(app) - 1, Math.floor(pos))); frame(app); return;
      case 'cycle-new': case 'cycle-move': case 'left': case 'right': {
        let [start, end] = app.project.cycle;
        if (g.action === 'cycle-new') {
          const origin = clamp(snap(panel, g.pos, panel.snap === 'off'), 0, projectEnd(app) - minimum);
          start = Math.min(origin, step);
          end = Math.max(origin + minimum, step);
        } else if (g.action === 'cycle-move') {
          const move = clamp(delta, -start, projectEnd(app) - end);
          start += move; end += move;
        } else if (g.action === 'left') start = clamp(step, 0, end - minimum);
        else end = clamp(step, start + minimum, projectEnd(app));
        g.range = [start, end];
        paintCycle(app, panel, g.range, true);
        return;
      }
      case 'reorder':
        panel.plane.querySelector('.is-reorder')?.classList.remove('is-reorder');
        g.destination = trackId;
        if (trackId && trackId !== g.trackId) lane.classList.add('is-reorder');
        return;
      case 'move': {
        g.copy = event.altKey;
        const to = app.project.tracks.findIndex(track => track.id === trackId);
        const vertical = to < 0 ? 0 : to - g.startIndex;
        g.drafts = moveGroup(app, g.regions, delta, vertical);
        break;
      }
      case 'resize-left': {
        const audioStart = original.start - (original.offset || 0);
        const minimumStart = original.kind === 'audio' ? Math.max(0, audioStart) : 0;
        const start = clamp(original.start + delta, minimumStart, original.start + spanOf(original) - 1);
        g.resizeOffset = start - original.start;
        g.drafts = [{ ...original, start, length: original.length - g.resizeOffset, sourceLength: original.loop ? spanOf(original) - g.resizeOffset : undefined }];
        break;
      }
      case 'resize-right': {
        const length = clamp(spanOf(original) + delta, 1, projectEnd(app) - original.start);
        g.drafts = [{ ...original, length, sourceLength: undefined, loop: false }];
        break;
      }
      case 'loop': {
        const length = clamp(spanOf(original) + delta, spanOf(original), nextBoundary(app, original) - original.start);
        g.drafts = [{ ...original, length, sourceLength: spanOf(original), loop: length > spanOf(original) }];
        break;
      }
      case 'marquee': {
        const found = g.marquee || document.createElement('div');
        if (!g.marquee) {
          found.className = 'lp-arr-marquee';
          panel.plane.append(found);
          g.marquee = found;
        }
        const rect = panel.plane.getBoundingClientRect();
        const startX = panel.ruler.offsetLeft + px(panel, Math.min(g.pos, pos));
        const cursorY = event.clientY - rect.top;
        const y = clamp(Math.min(g.planeY, cursorY), panel.ruler.offsetHeight, panel.plane.offsetHeight);
        const bottom = clamp(Math.max(g.planeY, cursorY), y, panel.plane.offsetHeight);
        Object.assign(found.style, { left: `${startX}px`, top: `${y}px`, width: `${Math.abs(px(panel, pos - g.pos))}px`, height: `${bottom - y}px` });
        g.match = app.project.regions.filter(region => {
          const row = panel.root.querySelector(`.lp-arr-lane[data-track-id="${CSS.escape(region.trackId)}"]`);
          return row && row.offsetTop < bottom && row.offsetTop + row.offsetHeight > y && region.start < Math.max(g.pos, pos) && endOf(region) > Math.min(g.pos, pos);
        });
        return;
      }
      default: return;
    }
    g.plan = planPlacement(app, panel, g.drafts, g.copy);
    ghost(panel, g.plan ? g.plan.placed.concat(g.plan.trimmed) : g.drafts, g.copy, !!g.plan?.placed.length);
  }

  function scrollDuringDrag(app, panel) {
    const event = panel.gesture.edgeEvent;
    const box = panel.scroll.getBoundingClientRect();
    const contentLeft = box.left + panel.ruler.offsetLeft;
    const contentTop = box.top + panel.ruler.offsetHeight;
    const edge = 24;
    const speed = (p, begin, end) => p < begin ? 0 : p < begin + edge ? -4 : p > end - edge ? 4 : 0;
    const dx = speed(event.clientX, contentLeft, box.right);
    const dy = speed(event.clientY, contentTop, box.bottom);
    if (!dx && !dy) return;
    const x = panel.scroll.scrollLeft;
    const y = panel.scroll.scrollTop;
    panel.scroll.scrollBy(dx, dy);
    if (x !== panel.scroll.scrollLeft || y !== panel.scroll.scrollTop) moveGesture(app, panel, event);
  }

  function finishGesture(app, panel, event, commit) {
    const g = panel.gesture;
    if (!g || (event?.pointerId != null && event.pointerId !== g.pointerId)) return;
    panel.gesture = null;
    if (panel.root.hasPointerCapture(g.pointerId)) panel.root.releasePointerCapture(g.pointerId);
    g.marquee?.remove();
    panel.plane.querySelectorAll('.lp-arr-ghost, .is-reorder').forEach(node => {
      if (node.classList.contains('lp-arr-ghost')) node.remove();
      else node.classList.remove('is-reorder');
    });
    paintCycle(app, panel);
    if (!commit) return;
    const followFocus = () => {
      if (g.focus) panel.root.querySelector(`[data-focus="${CSS.escape(g.focus)}"]`)?.focus({ preventScroll: true });
    };
    const clickedStep = clamp(snap(panel, g.pos, panel.snap === 'off'), 0, projectEnd(app) - 1);
    if (g.range) {
      app.edit('Set Cycle Range', project => { project.cycle = g.range; });
      if (!app.ui.cycle) app.toggleCycle();
      followFocus();
    } else if (g.action.startsWith('cycle-') && !g.moved) {
      app.toggleCycle();
      followFocus();
    } else if (g.action === 'reorder' && g.destination && g.destination !== g.trackId) {
      app.edit('Reorder Track', project => {
        const from = project.tracks.findIndex(track => track.id === g.trackId);
        const to = project.tracks.findIndex(track => track.id === g.destination);
        project.tracks.splice(to, 0, project.tracks.splice(from, 1)[0]);
      });
    } else if (g.action === 'create') command(app, 'create', { start: clickedStep, trackId: g.laneId });
    else if (g.action === 'split') split(app, [g.region], clickedStep);
    else if (g.action === 'marquee' && g.moved) {
      const matches = new Map((event.shiftKey ? selected(app) : []).map(region => [region.id, region]));
      for (const region of g.match || []) matches.set(region.id, region);
      if (matches.size) selectAndFocus(app, [...matches.values()]);
      else { app.selectTrack(g.laneId); followFocus(); }
    } else if (g.drafts) {
      if (!g.plan?.placed.length) { app.status('Regions do not fit there.'); return; }
      if (g.drafts.every(draft => {
        const original = regionIn(app.project, draft.id);
        return ['start', 'length', 'trackId', 'loop'].every(key => draft[key] === original[key]);
      })) return;
      if (g.action.startsWith('resize-')) {
        const placed = g.plan.placed[0];
        const resized = resizeWindow(g.region, g.resizeOffset ?? 0, placed.length);
        g.plan.placed[0] = { ...resized, loop: placed.loop, sourceLength: placed.sourceLength };
      }
      const label = g.copy ? 'Copy Regions' : g.action === 'move' ? 'Move Regions' : g.action === 'loop' ? 'Extend Region Loop' : 'Resize Region';
      applyPlacement(app, label, g.plan, g.copy);
    } else if (g.region) {
      const previous = panel.lastRegionClick;
      const open = !event.shiftKey && previous?.id === g.region.id && performance.now() - previous.time < 360 && Math.hypot(g.x - previous.x, g.y - previous.y) < 6;
      panel.lastRegionClick = open ? null : { id: g.region.id, time: performance.now(), x: g.x, y: g.y };
      const restored = pick(app, g.region.id, { extend: event.shiftKey, open, focus: true });
      if (!restored && !open) followFocus();
    } else if (g.laneId) {
      if (g.laneId === app.ui.track) pick(app, null);
      else app.selectTrack(g.laneId);
      followFocus();
    } else followFocus();
  }

  function contextMenu(app, panel, event) {
    const target = event.target;
    if (target.closest(gestureOwner)) return;
    const regionElement = target.closest('[data-region]');
    const track = target.closest('.lp-arr-head');
    const lane = target.closest('.lp-arr-lane');
    const marker = target.closest('[data-marker]');
    if (!regionElement && !track && !lane && !marker) return;
    event.preventDefault();
    const point = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : null;
    if (regionElement) {
      if (!selected(app).some(region => region.id === regionElement.dataset.region)) pick(app, regionElement.dataset.region);
      const anchor = panel.root.querySelector(`[data-focus="${CSS.escape(`region-${regionElement.dataset.region}`)}"]`);
      showMenu(app, anchor, 'region', { trackId: lane.dataset.trackId }, point);
    } else if (track) showMenu(app, track.querySelector('.lp-arr-track-name'), 'track', { trackId: track.dataset.trackId }, point);
    else if (marker) showMenu(app, marker, 'marker', { marker: app.project.markers.find(item => item.start === Number(marker.dataset.marker)) }, point);
    else {
      const x = point ? rulerPosition(panel, event.clientX) : app.audio.songPosition();
      showMenu(app, lane, 'lane', { trackId: lane.dataset.trackId, start: clamp(snap(panel, x, panel.snap === 'off'), 0, projectEnd(app) - 1) }, point);
    }
  }

  function onKey(app, panel, event) {
    const target = event.target;
    if (target.closest(gestureOwner)) return;
    if (!panel.menu.hidden) {
      const items = [...panel.menu.querySelectorAll('button:not(:disabled)')];
      if (event.key === 'Escape') closeMenu(panel, true);
      else if (event.key === 'Tab') { closeMenu(panel, true); return; }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') items[(items.indexOf(target) + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
      else return;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (target.matches('input,select,textarea')) return;
    const key = event.key.toLowerCase();
    const chord = event.metaKey || event.ctrlKey;
    let action;
    if (key === 'escape' && panel.gesture) finishGesture(app, panel, event, false);
    else if (key === 'contextmenu' || event.shiftKey && key === 'f10') contextMenu(app, panel, event);
    else if (target.classList.contains('lp-arr-ruler') && ['arrowleft', 'arrowright', 'home', 'end'].includes(key)) {
      const next = key === 'home' ? 0 : key === 'end' ? projectEnd(app) - 1 : Math.floor(app.audio.songPosition()) + (key === 'arrowleft' ? -1 : 1) * (event.shiftKey ? BAR : 4);
      const step = clamp(next, 0, projectEnd(app) - 1);
      app.locate(step);
      reveal(app, null, step);
      frame(app);
    } else if (chord && !event.altKey && ['x','c','v','a','r','t','j'].includes(key)) action = { x: 'cut', c: 'copy', v: 'paste', a: 'selectAll', r: 'duplicate', t: 'split', j: 'join' }[key];
    else if (event.metaKey && event.shiftKey && key === 'n') action = 'newTrack';
    else if (event.ctrlKey && key === 'm') action = 'mute';
    else if (!chord && event.altKey && ['arrowleft','arrowright','arrowup','arrowdown'].includes(key)) action = { arrowleft: 'moveEarlier', arrowright: 'moveLater', arrowup: 'moveUp', arrowdown: 'moveDown' }[key];
    else if (!chord && (event.shiftKey && key === 'n' || key === 'f2')) action = target.closest('.lp-arr-head') ? 'rename-track' : 'rename';
    else if (!chord && ['delete','backspace','l','z',';'].includes(key)) action = { delete: 'delete', backspace: 'delete', l: 'loop', z: 'zoomFit', ';': 'moveToPlayhead' }[key];
    else if (!chord && target.matches('.lp-arr-region') && key === 'enter') pick(app, target.dataset.region, { extend: event.shiftKey, open: true });
    else if (!chord && ['arrowleft','arrowright','arrowup','arrowdown'].includes(key) && target.matches('.lp-arr-track-name,.lp-arr-region,.lp-arr-lane')) {
      const trackId = target.closest('[data-track-id]').dataset.trackId;
      const tracks = app.project.tracks;
      const vertical = key === 'arrowup' || key === 'arrowdown';
      if (vertical) {
        const track = tracks[tracks.findIndex(item => item.id === trackId) + (key === 'arrowup' ? -1 : 1)];
        if (track) {
          app.selectTrack(track.id);
          reveal(app, track.id, app.audio.songPosition());
          panel.root.querySelector(`[data-focus="${CSS.escape(`track-${track.id}`)}"]`)?.focus({ preventScroll: true });
        }
      } else {
        const ordered = app.project.regions.filter(item => item.trackId === trackId).sort(byPosition);
        const index = ordered.findIndex(item => item.id === target.dataset.region);
        const candidate = index < 0 ? (key === 'arrowleft' ? ordered.at(-1) : ordered[0]) : ordered[index + (key === 'arrowleft' ? -1 : 1)];
        if (candidate) { selectAndFocus(app, [candidate]); reveal(app, trackId, candidate.start); }
      }
    } else return;
    if (action) command(app, action, { trackId: target.closest('[data-track-id]')?.dataset.trackId });
    event.preventDefault();
    event.stopPropagation();
  }

  function bind(app, panel) {
    const { root } = panel;
    window.BeatTakes?.bind(app, root);
    root.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target) {
        const region = event.target.closest('.lp-arr-region');
        if (region && event.detail === 0 && !event.target.closest('input')) {
          pick(app, region.dataset.region, { focus: true });
          return;
        }
        const head = event.target.closest('.lp-arr-head');
        if (head && !event.target.closest('input')) {
          const id = head.dataset.trackId;
          if (app.ui.track === id) pick(app, null);
          else app.selectTrack(id);
        }
        return;
      }
      const data = target.dataset;
      if (data.menu) { showMenu(app, target, data.menu); return; }
      if (data.choice) {
        const context = panel.menuContext;
        closeMenu(panel, true);
        command(app, data.choice, context);
      } else if (data.action) command(app, data.action);
      else if (data.marker != null) {
        app.locate(Number(data.marker));
        frame(app);
      } else {
        const head = target.closest('.lp-arr-head');
        if (!head) return;
        const id = head.dataset.trackId;
        if (data.trackKey) {
          const track = trackIn(app.project, id);
          editTracks(app, id, `Set ${data.trackKey === 'armed' ? 'Record Enable' : target.getAttribute('aria-label')}`, { [data.trackKey]: !track[data.trackKey] });
        } else if (target.classList.contains('lp-arr-track-name')) {
          const previous = panel.lastTrackClick;
          const rename = event.detail > 0 && (event.detail > 1 || previous?.id === id && performance.now() - previous.time < 360);
          panel.lastTrackClick = rename || event.detail === 0 ? null : { id, time: performance.now() };
          if (rename) beginRename(app, 'track', trackIn(app.project, id));
          else if (app.ui.track === id) pick(app, null);
          else app.selectTrack(id);
        }
      }
    });
    root.addEventListener('change', event => {
      const { dataset, value } = event.target;
      if (dataset.level) editTracks(app, event.target.closest('.lp-arr-head').dataset.trackId, `Set Track ${dataset.level}`, { [dataset.level]: Number(value) });
      else if (dataset.setting === 'lane') zoom(app, panel, panel.bar, Number(value));
      else if (dataset.setting === 'bar') zoom(app, panel, Number(value), panel.lane);
      else if (dataset.setting) { panel[dataset.setting] = value; render(app); }
      else if (event.target.classList.contains('lp-arr-file') && event.target.files.length) importAudio(app, event.target.files[0], panel.importTarget);
    });
    root.addEventListener('pointerdown', event => startGesture(app, panel, event));
    root.addEventListener('pointermove', event => moveGesture(app, panel, event));
    root.addEventListener('pointerup', event => finishGesture(app, panel, event, true));
    root.addEventListener('pointercancel', event => finishGesture(app, panel, event, false));
    root.addEventListener('lostpointercapture', event => finishGesture(app, panel, event, false));
    root.addEventListener('contextmenu', event => contextMenu(app, panel, event));
    root.addEventListener('keydown', event => onKey(app, panel, event));
    root.addEventListener('wheel', event => {
      if (!(event.altKey || event.metaKey) || !event.target.closest('.lp-arr-scroll')) return;
      event.preventDefault();
      const amount = Math.exp(clamp(-event.deltaY, -55, 55) * .006);
      zoom(app, panel, event.shiftKey ? panel.bar : panel.bar * amount, event.shiftKey ? panel.lane * amount : panel.lane, event.clientX);
    }, { passive: false });
    root.addEventListener('dragover', event => {
      const lane = event.target.closest('.lp-arr-lane');
      if (!lane || !event.dataTransfer.types.some(type => type === soundType || type === projectAudioType)) return;
      if (event.dataTransfer.types.includes(projectAudioType) && trackIn(app.project, lane.dataset.trackId)?.kind !== 'audio') return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      panel.root.querySelector('.is-drop')?.classList.remove('is-drop');
      lane.classList.add('is-drop');
    });
    root.addEventListener('dragleave', event => {
      const lane = event.target.closest('.lp-arr-lane');
      if (lane && !lane.contains(event.relatedTarget)) lane.classList.remove('is-drop');
    });
    root.addEventListener('drop', event => {
      const lane = event.target.closest('.lp-arr-lane');
      const source = event.dataTransfer.getData(projectAudioType);
      const sound = event.dataTransfer.getData(soundType);
      if (!lane || !(source || sound)) return;
      event.preventDefault();
      lane.classList.remove('is-drop');
      const start = clamp(snap(panel, rulerPosition(panel, event.clientX), panel.snap === 'off'), 0, projectEnd(app) - 1);
      const destination = { trackId:lane.dataset.trackId, start };
      if (source) window.BeatProjectAudio.place(app, source, destination);
      else window.BeatBrowser.applySound(app, sound, destination);
    });
    document.addEventListener('pointerdown', event => {
      if (panel.menu && !panel.menu.hidden && !panel.menu.contains(event.target) && !event.target.closest('[data-menu]')) closeMenu(panel);
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && panel.gesture) {
        event.preventDefault();
        event.stopPropagation();
        finishGesture(app, panel, event, false);
      }
    }, true);
    window.addEventListener('blur', () => finishGesture(app, panel, null, false));
  }

  function key(event, app) {
    const panel = tools.get(app);
    if (!panel || event.target.closest('#lower,#sound-browser,#inspector,#dialogs')) return false;
    if (event.key === ' ' && event.target.matches('.lp-arr-region') && !event.metaKey && !event.ctrlKey && !event.altKey) {
      app.audio.toggleSong();
      return true;
    }
    if (event.target === document.body || panel.root.contains(event.target)) onKey(app, panel, event);
    return event.defaultPrevented;
  }

  window.BeatTracks = { render, frame, command, key, rowHeights };
})();
