(() => {
  'use strict';

  const clipTypes = {pattern: 'Pattern', audio: 'Audio', automation: 'Automation'};
  const colors = {pattern: '#827b9c', audio: '#987087', automation: '#a27663'};
  const tools = {draw: ['Draw', 'P'], paint: ['Paint', 'B'], erase: ['Delete', 'D'], mute: ['Mute', 'T'], slice: ['Slice', 'C'], select: ['Select', 'E']};
  const icons = {
    menu: 'M5 2l5 5-5 5z', snap: 'M3 11V6a4 4 0 018 0v5H9V6a2 2 0 00-4 0v5z',
    draw: 'M2 10l8-8 2 2-8 8-3 1zM8 4l2 2', paint: 'M7 1l5 5-4 4-5-5zM4 7l-3 4 2 2 4-3',
    erase: 'M12 7a5 5 0 11-10 0 5 5 0 0110 0zM3 11l8-8', mute: 'M1 5h3l3-3v10L4 9H1zM9 5l4 4m0-4L9 9',
    slice: 'M2 2h10v10zM8 3v5', select: 'M2 5V2h3m4 0h3v3m0 4v3H9m-4 0H2V9',
    play: 'M4 2l7 5-7 5z', stop: 'M3 3h8v8H3z', pattern: 'M1 3h12v8H1zM4 3v4m3-4v4m3-4v4',
    audio: 'M1 7h2l1-4 2 8 2-10 2 12 2-6h1', automation: 'M3 10l7-6M5 10a2 2 0 11-4 0 2 2 0 014 0zM13 3a2 2 0 11-4 0 2 2 0 014 0z',
    plus: 'M7 2v10M2 7h10', minus: 'M2 7h10', ghost: 'M1 9h5m2 3h5M3 5h5m1-3h4',
    marker: 'M3 13V2h8l-2 3 2 3H3', close: 'M3 3l8 8m0-8l-8 8'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 14 14"><path d="${icons[name]}"/></svg>`;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const round = n => Math.round(n * 1000) / 1000;
  const snapTo = (n, unit, truncate = false) => round((truncate ? Math.floor(n / unit + 1e-7) : Math.round(n / unit)) * unit);
  const onGrid = e => !e.altKey;
  const selectedAttr = (a, b) => a === b ? ' selected' : '';
  const checkedAttr = value => value ? 'true' : 'false';
  const tone = value => /^#[0-9a-f]{3,8}$/i.test(value || '') ? value : '';
  const control = (action, label, symbol, pressed) => `<button type="button" data-action="${action}" data-focus="${action}" aria-label="${label}" title="${label}"${pressed === undefined ? '' : ` aria-pressed="${checkedAttr(pressed)}"`}>${icon(symbol)}</button>`;
  const toolButtons = (list, active) => list.map(name => control(`tool:${name}`, `${tools[name][0]} (${tools[name][1]})`, name, active === name)).join('');
  const playButton = (transport, mode) => transport.playing && transport.mode === mode
    ? control('play', 'Stop playback', 'stop') : control('play', mode === 'song' ? 'Play Playlist' : 'Play Pattern', 'play');
  const toolFromKey = (event, allowed) => allowed.find(tool => tools[tool][1] === event.key.toUpperCase());
  const isField = e => e.target.matches('input, select, textarea');
  const press = (e, action) => { e.preventDefault(); e.stopPropagation(); action(); };
  const unique = (items, key) => [...new Map(items.map(item => [key(item), item])).values()];
  const patternBeats = pattern => Math.max(4, Math.ceil(Object.values(pattern?.notes || {}).reduce((end, list) => list.reduce((last, note) => Math.max(last, (note.step + note.length) / 4), end), 0) / 4) * 4);
  const sourceBeats = (source, bpm) => source ? source.duration * (source.bpm ?? bpm) / 60 : 0;
  const pitchName = pitch => `${['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][pitch % 12]}${Math.floor(pitch / 12)}`;
  const isBlack = p => [1, 3, 6, 8, 10].includes(p % 12);
  const beatLocation = beat => `${Math.floor(beat / 4) + 1}:${round(beat % 4 + 1)}`;
  const patternNoteEntries = pattern => Object.entries(pattern?.notes || {});

  function focusKey(root, key) {
    if (!key) return false;
    const item = [...root.querySelectorAll('[data-focus]')].find(node => node.dataset.focus === key);
    item?.focus({preventScroll: true});
    return Boolean(item);
  }

  function updateContent(node, markup) {
    const active = node.contains(document.activeElement) ? document.activeElement.dataset.focus : '';
    const scroll = node.querySelector('[data-scroll]');
    const [x, y] = scroll ? [scroll.scrollLeft, scroll.scrollTop] : [0, 0];
    node.innerHTML = markup;
    const replacement = node.querySelector('[data-scroll]');
    if (replacement) { replacement.scrollLeft = x; replacement.scrollTop = y; }
    focusKey(node, active);
  }

  function gesture(root, event, move, commit, clear) {
    const pointer = event.pointerId;
    root.setPointerCapture(pointer);
    function update(next) { if (next.pointerId === pointer) move(next); }
    function finish(next) {
      if (next.pointerId !== pointer) return;
      root.removeEventListener('pointermove', update);
      root.removeEventListener('pointerup', finish);
      root.removeEventListener('lostpointercapture', finish);
      root.removeEventListener('pointercancel', finish);
      clear();
      if (next.type === 'pointerup') commit(next);
    }
    root.addEventListener('pointermove', update);
    root.addEventListener('pointerup', finish);
    root.addEventListener('lostpointercapture', finish);
    root.addEventListener('pointercancel', finish);
  }

  function ruler(bars) {
    return Array.from({length: bars}, (_, i) => `<span class="fa-bar" style="--bar:${i}">${i + 1}</span>`).join('');
  }

  function waveShape(peaks, start = 0, width = 1) {
    if (!peaks?.length) return '';
    let path = 'M0 50H1000';
    for (let i = 0; i < 164; i++) {
      const x = i * 1000 / 163;
      const t = start + i * width / 163;
      if (t < 0 || t > 1) continue;
      const a = Math.min(peaks.length - 1, Math.floor(t * peaks.length));
      const b = Math.min(peaks.length, Math.ceil((t + width / 163) * peaks.length));
      let peak = 0;
      for (let j = a; j < b; j++) peak = Math.max(peak, peaks[j]);
      const amplitude = clamp(peak, 0, 1) * 47;
      path += `M${x.toFixed(1)} ${(50 - amplitude).toFixed(1)}v${(amplitude * 2).toFixed(1)}`;
    }
    return `<svg class="fa-preview fa-wave" aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none"><path d="${path}"/></svg>`;
  }

  function patternShape(pattern, offset, length) {
    const entries = [];
    for (const [, notes] of patternNoteEntries(pattern)) {
      for (const note of notes) entries.push({from: note.step / 4, to: (note.step + note.length) / 4, row: note.pitch});
    }
    Object.entries(pattern?.steps || {}).forEach(([channel, steps], row) => {
      const notes = new Set(pattern.notes[channel]?.map(note => note.step));
      for (const step of steps) if (!notes.has(step)) entries.push({from: step / 4, to: step / 4 + 0.18, row: 42 - row * 2});
    });
    if (!entries.length) return '';
    let low = Infinity;
    let high = -Infinity;
    for (const entry of entries) { low = Math.min(low, entry.row); high = Math.max(high, entry.row); }
    let path = '';
    const period = patternBeats(pattern);
    for (let base = Math.floor(offset / period) * period; base < offset + length; base += period) {
      for (const {from, to, row} of entries) {
        const a = Math.max(offset, base + from), b = Math.min(offset + length, base + to);
        if (b <= a) continue;
        const y = high === low ? 50 : 14 + (high - row) * 72 / (high - low);
        path += `M${(1000 * (a - offset) / length).toFixed(1)} ${y.toFixed(1)}h${(1000 * (b - a) / length).toFixed(1)}`;
      }
    }
    return `<svg class="fa-preview fa-notes-mini" aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none"><path d="${path}"/></svg>`;
  }

  function pointValue(points, beat) {
    if (!points.length) return 1;
    const i = points.findIndex(point => point.beat >= beat);
    if (i === 0) return points[0].value;
    if (i < 0) return points.at(-1).value;
    const a = points[i - 1], b = points[i];
    return a.value + (b.value - a.value) * (beat - a.beat) / (b.beat - a.beat);
  }

  function fitPoints(points, from, length) {
    const end = round(from + length);
    return [{beat: 0, value: pointValue(points, from)}, ...points.filter(p => p.beat > from && p.beat < end).map(p => ({beat: round(p.beat - from), value: p.value})), {beat: length, value: pointValue(points, end)}];
  }

  function automationShape(points, length) {
    const line = fitPoints(points, 0, length).map(({beat, value}) => `${+(1000 * beat / length).toFixed(2)},${+(91 - 82 * value).toFixed(2)}`).join(' ');
    return `<svg class="fa-preview fa-envelope" aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none"><polygon points="0,100 ${line} 1000,100"/><polyline points="${line}"/></svg>`;
  }

  window.createPlaylist = function createPlaylist(app, host) {
    const toolsHere = ['draw', 'paint', 'erase', 'mute', 'slice', 'select'];
    const local = {tool: 'draw', kind: 'pattern', sources: {}, snap: 1, px: 24, cursor: {track: null, beat: 0}, draft: null};
    const root = document.createElement('div');
    root.className = 'fl-arrange fl-playlist';
    root.innerHTML = '<div class="fa-work" data-work></div><div class="fa-dialog-layer" data-editor></div>';
    host.append(root);
    const work = root.querySelector('[data-work]');
    const editor = root.querySelector('[data-editor]');
    let playhead, rulerHead, transportControl, lastTap;
    const clips = () => app.project.clips;
    const findClip = id => clips().find(item => String(item.id) === String(id));
    const findTrack = id => app.project.tracks.find(item => String(item.id) === String(id));
    const getPattern = id => app.project.patterns.find(item => String(item.id) === String(id));
    const channelSource = id => app.sources.get(app.project.channels.find(channel => String(channel.id) === String(id))?.source);
    const gridSize = () => Math.max(8, app.project.bars, ...clips().map(c => Math.ceil((c.start + c.length) / 4))) * 4;
    const limit = () => gridSize() + 4;
    const change = (label, action) => app.edit(label, action, {schedule: true});

    function sourceItems(kind) {
      if (kind === 'pattern') return app.project.patterns.map(p => ({ref: p.id, name: p.name, color: p.color}));
      if (kind === 'audio') {
        const channels = app.project.channels.filter(channel => channel.kind === 'audio');
        const armed = app.sources.get(local.armed);
        return [...channels.map(channel => ({ref: channel.id, name: channel.name})), ...(!armed || channels.some(channel => channel.source === armed.id) ? [] : [{ref: armed.id, source: armed.id, name: armed.name}])];
      }
      return app.project.inserts.map(insert => ({ref: insert.id, name: `${insert.name} - Volume`, color: tone(insert.color), template: clips().find(clip => clip.kind === 'automation' && Number(clip.ref) === insert.id)}));
    }

    function currentSource(kind = local.kind) {
      const items = sourceItems(kind);
      const desired = kind === 'pattern' ? app.ui.pattern : local.sources[kind];
      return items.find(item => String(item.ref) === String(desired)) || items[0];
    }

    function choose(kind, ref) {
      local.kind = kind;
      if (kind === 'pattern' && ref != null) app.selectPattern(getPattern(ref).id);
      else if (ref != null) local.sources[kind] = ref;
      render();
    }

    function appearance(kind, ref) {
      return sourceItems(kind).find(item => String(item.ref) === String(ref));
    }

    function preview(kind, ref, length, offset, points, externalSource) {
      if (kind === 'pattern') return patternShape(getPattern(ref), offset, length);
      if (kind === 'audio') {
        const source = externalSource ? app.sources.get(externalSource) : channelSource(ref);
        const full = sourceBeats(source, app.project.bpm);
        return full > 0 ? waveShape(source.peaks, offset / full, length / full) : '';
      }
      return automationShape(points || [], length);
    }

    function clipMarkup(clip) {
      const info = appearance(clip.kind, clip.ref);
      const title = info?.name || clipTypes[clip.kind];
      const color = tone(info?.color) || colors[clip.kind];
      const active = String(app.ui.clip) === String(clip.id);
      const label = `${title} ${clipTypes[clip.kind]} clip, ${findTrack(clip.track)?.name}, ${beatLocation(clip.start)}${clip.muted ? ', muted' : ''}`;
      return `<div class="fa-clip fa-${clip.kind}${active ? ' fa-selected' : ''}${clip.muted ? ' fa-muted' : ''}" data-clip="${esc(clip.id)}" style="--at:${clip.start};--length:${clip.length};--clip:${color}">
        <button class="fa-clip-main" data-clip-main="${esc(clip.id)}" data-focus="clip:${esc(clip.id)}" aria-label="${esc(label)}, ID ${esc(clip.id)}" aria-pressed="${checkedAttr(active)}" title="${esc(label)}"></button>
        <div class="fa-clip-title"><button class="fa-clip-menu" data-action="clip-menu" aria-label="${esc(title)} clip menu" title="Clip menu">${icon(clip.kind)}</button><span>${esc(title)}</span></div>
        <div class="fa-clip-body" data-envelope="${clip.kind === 'automation' && active && local.kind === 'automation' ? esc(clip.id) : ''}">${preview(clip.kind, clip.ref, clip.length, clip.offset || 0, clip.points)}${clip.kind === 'automation' && active && local.kind === 'automation' ? (clip.points || []).map((p, i) => `<button class="fa-point" data-point="${i}" data-focus="point:${esc(clip.id)}:${i}" style="--point-x:${100 * p.beat / clip.length}%;--point-y:${91 - 82 * p.value}%" aria-label="${esc(title)} point ${i + 1}: ${round(p.beat)} beats, ${Math.round(p.value * 100)}%" title="${round(p.beat)} beats · ${Math.round(p.value * 100)}%"></button>`).join('') : ''}</div>
        <span class="fa-trim fa-trim-start" data-trim="start" aria-hidden="true"></span><span class="fa-trim fa-trim-end" data-trim="end" aria-hidden="true"></span>
      </div>`;
    }

    function pickerItem(item) {
      const current = currentSource();
      const active = current && String(current.ref) === String(item.ref);
      const length = local.kind === 'pattern' ? patternBeats(getPattern(item.ref)) : local.kind === 'audio' ? sourceBeats(item.source ? app.sources.get(item.source) : channelSource(item.ref), app.project.bpm) : item.template?.length || 4;
      return `<button class="fa-picker-item" data-source="${esc(item.ref)}" data-focus="source:${local.kind}:${esc(item.ref)}" draggable="true" title="${esc(item.name)}" aria-pressed="${checkedAttr(active)}" style="--clip:${tone(item.color) || colors[local.kind]}">${preview(local.kind, item.ref, length, 0, item.template?.points, item.source)}<span>${icon(local.kind)}${esc(item.name)}</span></button>`;
    }

    function render() {
      const project = app.project;
      const draftClip = local.draft?.kind === 'clip' ? findClip(local.draft.id) : null;
      if (local.draft?.kind === 'clip' && !draftClip) closeEditor(false);
      if (draftClip) showCommittedStart(draftClip);
      if (!findTrack(local.cursor.track)) local.cursor.track = project.tracks[0]?.id;
      const bars = gridSize() / 4;
      const selected = findClip(app.ui.clip);
      const source = currentSource();
      updateContent(work, `<div class="fa-toolbar">
        ${control('menu', 'Playlist menu', 'menu')}
        <label class="fa-snap">${icon('snap')}<select aria-label="Playlist snap" data-action="snap" data-focus="snap">
          <option value="4"${selectedAttr(local.snap, 4)}>Bar</option><option value="1"${selectedAttr(local.snap, 1)}>Beat</option><option value="0.5"${selectedAttr(local.snap, 0.5)}>½ beat</option><option value="0.25"${selectedAttr(local.snap, 0.25)}>Step</option><option value="0.001"${selectedAttr(local.snap, 0.001)}>None</option></select></label>
        <span class="fa-toolbank">${toolButtons(toolsHere, local.tool)}</span>${playButton(app.transport, 'song')}
        <span class="fa-caption">Arrangement</span><select class="fa-title-select" aria-label="Playlist clip source" data-action="source" data-focus="source-select">${sourceItems(local.kind).map(item => `<option value="${esc(item.ref)}"${String(item.ref) === String(source?.ref) ? ' selected' : ''}>${esc(item.name)}</option>`).join('')}</select>
        <span class="fa-spacer"></span>${control('zoom-out', 'Zoom out', 'minus')}${control('zoom-in', 'Zoom in', 'plus')}
      </div><div class="fa-playlist-body">
        <aside class="fa-picker" aria-label="Picker panel"><div class="fa-picker-tabs">${Object.entries(clipTypes).map(([type, label]) => control(`kind:${type}`, `${label} clips`, type, local.kind === type)).join('')}</div><div class="fa-picker-items">${sourceItems(local.kind).map(pickerItem).join('')}</div></aside>
        <div class="fa-view" data-scroll style="--beat:${local.px}px;--bars:${bars}">
          <div class="fa-play-grid">
            <div class="fa-ruler-line"><div class="fa-ruler-corner">${control('add-track', 'Add Playlist track', 'plus')}${control('marker', 'Add time marker at playhead', 'marker')}</div>
            <div class="fa-ruler" data-ruler aria-label="Playlist time ruler"><button class="fa-ruler-hit" data-action="seek" data-focus="ruler" aria-label="Playlist ruler; left or right arrow to seek"></button>${ruler(bars)}${(project.markers || []).map(marker => `<button class="fa-marker" data-marker="${esc(marker.id)}" data-focus="marker:${esc(marker.id)}" style="--at:${marker.beat}" title="${esc(marker.name)} · ${beatLocation(marker.beat)}" aria-label="${esc(marker.name)}, time marker at ${beatLocation(marker.beat)}">${esc(marker.name)}</button>`).join('')}<div class="fa-playhead fa-ruler-head" data-ruler-head aria-hidden="true"></div></div></div>
            <div class="fa-lanes" data-lanes>${project.tracks.map((track, i) => `<div class="fa-row" data-row="${esc(track.id)}"><div class="fa-track" style="--track:${tone(track.color) || '#586772'}"${track.muted ? ' data-muted' : ''}><button class="fa-track-name" data-action="track-menu" data-track="${esc(track.id)}" data-focus="track:${esc(track.id)}" aria-label="${esc(track.name)}, lane ${esc(track.id)} options"><span>${String(i + 1).padStart(2, '0')}</span>${esc(track.name)}</button><button class="fa-lamp" data-action="track-mute" data-track="${esc(track.id)}" data-focus="mute:${esc(track.id)}" aria-label="Mute ${esc(track.name)} lane" aria-pressed="${checkedAttr(track.muted)}" title="${track.muted ? 'Unmute' : 'Mute'} ${esc(track.name)}"></button></div><div class="fa-lane fa-time-grid" data-lane="${esc(track.id)}" data-focus="lane:${esc(track.id)}" aria-label="${esc(track.name)} lane ${esc(track.id)}; arrows move cursor, Enter places source" tabindex="0">${project.clips.filter(c => String(c.track) === String(track.id)).sort((a, b) => Number(a.kind === local.kind) - Number(b.kind === local.kind) || Number(a === selected) - Number(b === selected)).map(clipMarkup).join('')}${String(local.cursor.track) === String(track.id) ? `<div class="fa-place-cursor" style="--at:${local.cursor.beat}"></div>` : ''}</div></div>`).join('')}
            <div class="fa-filler fa-time-grid"></div></div>
            <div class="fa-playhead" data-playhead aria-hidden="true"></div>
          </div>
        </div>
      </div>`);
      playhead = work.querySelector('[data-playhead]');
      rulerHead = work.querySelector('[data-ruler-head]');
      transportControl = work.querySelector('[data-action="play"]');
      if (local.draft?.kind === 'clip' && String(app.ui.clip) !== String(local.draft.id)) editor.hidden = true;
      else editor.hidden = false;
      tick(app.transport);
    }

    function tick(state) {
      if (!playhead) return;
      for (const head of [playhead, rulerHead]) {
        head.hidden = state.mode !== 'song';
        if (!head.hidden) head.style.setProperty('--at', state.beat);
      }
      markPlayButton(transportControl, state, 'song', 'Play Playlist');
    }

    function setTool(tool) {
      local.tool = tool;
      render();
      app.status(`Playlist — ${tools[tool][0]}`);
    }

    function armSource(sourceId) {
      const descriptor = app.sources.get(sourceId);
      if (!descriptor) return;
      local.armed = descriptor.id;
      const channel = app.project.channels.find(item => item.source === descriptor.id && item.kind === 'audio');
      local.kind = 'audio';
      local.sources.audio = channel?.id ?? descriptor.id;
      if (local.tool !== 'draw' && local.tool !== 'paint') local.tool = 'draw';
      render();
      app.status(`${descriptor.name} — click a Playlist lane to place`);
    }

    function placement(source, kind, track, beat) {
      if (kind === 'pattern') return {kind, ref: source.ref, track, start: beat, length: patternBeats(getPattern(source.ref)), muted: false};
      if (kind === 'audio') return {kind, ref: source.ref, source: source.source, track, start: beat, length: Math.max(.001, round(sourceBeats(source.source ? app.sources.get(source.source) : channelSource(source.ref), app.project.bpm))), muted: false};
      const length = source.template?.length || 4;
      return {kind, ref: source.ref, track, start: beat, length, muted: false, points: fitPoints(source.template?.points || [], 0, length)};
    }

    function addPlacements(source, kind, cells) {
      if (!cells.length || !source) return;
      const drafts = cells.map(({track, beat}) => placement(source, kind, track, beat));
      const isFree = item => !clips().some(c => c.track === item.track && c.kind === kind && String(c.ref) === String(item.ref) && c.start === item.start);
      const free = drafts.filter(isFree);
      if (!free.length) return;
      let latest;
      change(free.length === 1 ? `Place ${clipTypes[kind].toLowerCase()} clip` : 'Paint clips', project => {
        for (const item of free) {
          const {source: sourceId, ...clip} = item;
          if (sourceId) {
            const channel = app.makeChannel(project, sourceId, 'audio');
            clip.ref = channel.id;
            local.sources.audio = channel.id;
          }
          latest = {...clip, id: app.id('clip')};
          project.clips.push(latest);
          project.bars = Math.max(project.bars, Math.ceil((clip.start + clip.length) / 4));
        }
      });
      app.selectClip(latest.id);
      focusKey(root, `clip:${latest.id}`);
    }

    function editClip(id, label, update) {
      if (!findClip(id)) return;
      change(label, project => {
        const clip = project.clips.find(item => item.id === id);
        update(clip, project);
        project.bars = Math.max(project.bars, Math.ceil((clip.start + clip.length) / 4));
      });
    }

    function removeClip(clip) {
      if (local.draft?.id === clip.id) closeEditor(false);
      change('Delete clip', project => { project.clips = project.clips.filter(c => c.id !== clip.id); });
      if (app.ui.clip === clip.id) app.selectClip(null);
      focusKey(root, `lane:${clip.track}`);
    }

    function sliceClips(items, beat) {
      const cuts = items.flatMap(clip => {
        const left = round(beat - clip.start), right = round(clip.length - left);
        return left >= .001 && right >= .001 ? [{clip, left, right, id: app.id('clip')}] : [];
      });
      if (!cuts.length) return;
      change(cuts.length === 1 ? 'Slice clip' : 'Slice clips', project => {
        for (const {clip, left, right, id} of cuts) {
          const original = project.clips.find(item => item.id === clip.id);
          const tail = {...original, id, start: beat, length: right};
          if (original.kind === 'automation') {
            tail.points = fitPoints(original.points || [], left, right);
            original.points = fitPoints(original.points || [], 0, left);
          } else tail.offset = round((original.offset || 0) + left);
          original.length = left;
          project.clips.push(tail);
        }
      });
      const id = cuts[0].id;
      app.selectClip(id);
      focusKey(root, `clip:${id}`);
    }

    function toCell(event) {
      const lane = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-lane]');
      if (!lane || !work.contains(lane)) return null;
      const beat = Math.max(0, (event.clientX - lane.getBoundingClientRect().left) / local.px);
      return {track: findTrack(lane.dataset.lane).id, beat};
    }

    function clippedLength(clip, length, offset) {
      const sample = clip.kind === 'audio' ? channelSource(clip.ref) : null;
      const ceiling = sample ? Math.max(clip.length, sourceBeats(sample, app.project.bpm) - offset) : limit() - clip.start;
      return round(clamp(length, .001, ceiling));
    }

    function updateTiming(clip, next) {
      if (clip.kind === 'automation' && (next.length !== clip.length || next.from)) clip.points = fitPoints(clip.points || [], next.from || 0, next.length);
      const {from, ...timing} = next;
      Object.assign(clip, timing);
    }

    function showGhost(track, beat, length, cut = false) {
      const lane = [...work.querySelectorAll('[data-lane]')].find(node => node.dataset.lane === String(track));
      if (!lane) return;
      const node = document.createElement('div');
      node.className = `fa-ghost-block${cut ? ' fa-cut-line' : ''}`;
      node.style.setProperty('--at', beat);
      node.style.setProperty('--length', length);
      lane.append(node);
    }
    const clearGhosts = () => work.querySelectorAll('.fa-ghost-block').forEach(node => node.remove());

    function gridPointer(event) {
      const lane = event.target.closest('[data-lane]');
      if (!lane || event.button !== 0 || event.target.closest('[data-action]')) return;
      const cell = toCell(event);
      if (!cell) return;
      const clip = findClip(event.target.closest('[data-clip]')?.dataset.clip);
      const trim = event.target.closest('[data-trim]')?.dataset.trim;
      const unit = onGrid(event) ? local.snap : .001;
      if (local.tool === 'slice') {
        event.preventDefault();
        const tracks = app.project.tracks;
        const first = tracks.findIndex(track => track.id === cell.track);
        let last = first;
        let beat = snapTo(cell.beat, unit);
        const span = () => tracks.slice(Math.min(first, last), Math.max(first, last) + 1);
        const show = () => {
          clearGhosts();
          for (const track of span()) showGhost(track.id, beat, .001, true);
        };
        show();
        gesture(root, event, moved => {
          const dest = toCell(moved);
          if (!dest) return;
          last = tracks.findIndex(track => track.id === dest.track);
          beat = snapTo(dest.beat, moved.altKey ? .001 : local.snap);
          show();
        }, () => {
          const lanes = new Set(span().map(track => track.id));
          sliceClips(clip && first === last ? [clip] : clips().filter(item => lanes.has(item.track)), beat);
        }, clearGhosts);
        return;
      }
      if (clip) {
        const envelope = event.target.closest('[data-envelope]');
        if (envelope?.dataset.envelope && ['draw', 'paint', 'select'].includes(local.tool)) {
          const point = event.target.closest('[data-point]');
          editPointPointer(event, clip, envelope, point);
          return;
        }
        event.preventDefault();
        if (local.tool === 'erase') { removeClip(clip); return; }
        if (local.tool === 'mute') { editClip(clip.id, 'Toggle clip mute', item => { item.muted = !item.muted; }); return; }
        const time = event.timeStamp;
        const tap = lastTap;
        lastTap = null;
        if (!trim && tap?.id === clip.id && time - tap.time < 450 && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 6) {
          openClipContents(clip, true);
          return;
        }
        app.selectClip(clip.id);
        focusKey(root, `clip:${clip.id}`);
        if (local.tool === 'select') {
          lastTap = {id: clip.id, time, x: event.clientX, y: event.clientY};
          return;
        }
        const offset = clip.offset || 0;
        let next = null;
        gesture(root, event, moved => {
          const dest = toCell(moved);
          if (!dest) return;
          const delta = snapTo(dest.beat - cell.beat, onGrid(moved) ? local.snap : .001);
          if (trim === 'end') next = {start: clip.start, track: clip.track, length: clippedLength(clip, clip.length + delta, offset)};
          else if (trim === 'start') {
            const from = round(clamp(delta, -Math.min(clip.start, clip.kind === 'automation' ? clip.start : offset), clip.length - .001));
            next = {start: round(clip.start + from), track: clip.track, length: round(clip.length - from), ...(clip.kind === 'automation' ? {from} : {offset: round(offset + from)})};
          } else next = {start: round(clamp(clip.start + delta, 0, limit())), track: dest.track, length: clip.length};
          clearGhosts();
          showGhost(next.track, next.start, next.length);
        }, () => {
          if (next && (next.start !== clip.start || next.track !== clip.track || next.length !== clip.length)) editClip(clip.id, trim ? 'Trim clip' : 'Move clip', item => updateTiming(item, next));
          else if (!trim) lastTap = {id: clip.id, time, x: event.clientX, y: event.clientY};
        }, clearGhosts);
        return;
      }
      lastTap = null;
      focusKey(root, `lane:${cell.track}`);
      local.cursor = {track: cell.track, beat: snapTo(cell.beat, unit, true)};
      if (!['draw', 'paint'].includes(local.tool)) { app.selectClip(null); render(); return; }
      const source = currentSource();
      if (!source) return;
      event.preventDefault();
      const length = placement(source, local.kind, cell.track, 0).length;
      const stride = Math.max(.25, Math.ceil(length / unit) * unit);
      let cells = [local.cursor];
      let last = local.cursor;
      const paint = local.tool === 'paint' || event.shiftKey;
      showGhost(last.track, last.beat, length);
      gesture(root, event, moved => {
        const dest = toCell(moved);
        if (!dest) return;
        if (!paint) {
          cells = [{track: dest.track, beat: snapTo(dest.beat, unit, true)}];
        } else {
          const beat = round(local.cursor.beat + Math.floor((dest.beat - local.cursor.beat + .0001) / stride) * stride);
          const next = {track: dest.track, beat: Math.max(0, beat)};
          if (last.track === next.track) {
            const dir = Math.sign(next.beat - last.beat);
            if (dir) for (let at = last.beat + dir * stride; dir * (next.beat - at) >= -.0001; at += dir * stride) cells.push({track: next.track, beat: Math.max(0, round(at))});
          } else cells.push(next);
          last = next;
        }
        cells = unique(cells, item => `${item.track}:${item.beat}`);
        clearGhosts();
        for (const item of cells) showGhost(item.track, item.beat, length);
      }, () => addPlacements(source, local.kind, cells), clearGhosts);
    }

    function showCommittedStart(clip) {
      const [bar, beat] = beatLocation(clip.start).split(':');
      const readout = editor.querySelector('[data-committed-start]');
      const text = `Committed start: ${round(clip.start)} ${clip.start === 1 ? 'beat' : 'beats'} · bar ${bar}, beat ${beat}`;
      if (readout.textContent !== text) readout.textContent = text;
    }

    function openClipEditor(clip) {
      if (!clip) return;
      app.selectClip(clip.id);
      if (local.draft?.kind === 'clip' && local.draft.id === clip.id) { focus(); return; }
      const fields = {start: clip.start, length: clip.length, track: clip.track};
      if (clip.kind !== 'automation') fields.offset = clip.offset || 0;
      if (clip.kind === 'audio') fields.gain = Math.round(100 * (clip.gain ?? 1));
      local.draft = {kind: 'clip', id: clip.id, focus: 'start'};
      const title = appearance(clip.kind, clip.ref)?.name || clipTypes[clip.kind];
      editor.innerHTML = `<form class="fa-dialog" role="dialog" aria-labelledby="fa-clip-properties"><div class="fa-dialog-title"><b id="fa-clip-properties">Clip Properties</b>${control('cancel-draft', 'Close Clip Properties', 'close')}</div><div class="fa-dialog-fields"><div class="fa-dialog-name">${icon(clip.kind)}${esc(title)}</div>
        ${numberField('start', 'Start', fields.start, 'beats')}${numberField('length', 'Length', fields.length, 'beats', .001)}${fields.offset === undefined ? '' : numberField('offset', 'Source offset', fields.offset, 'beats')}${fields.gain === undefined ? '' : numberField('gain', 'Clip gain', fields.gain, '%', 0, 200)}
        <label>Track<select name="track" data-field="track">${app.project.tracks.map(track => `<option value="${esc(track.id)}"${selectedAttr(track.id, fields.track)}>${esc(track.name)}</option>`).join('')}</select></label>
        <small data-committed-start></small></div><div class="fa-dialog-actions"><button type="button" data-action="cancel-draft">Cancel</button><button type="submit">Apply</button></div></form>`;
      showCommittedStart(findClip(clip.id));
      editor.hidden = false;
      focus();
    }

    function openMarkerEditor(beat, marker) {
      local.draft = {kind: 'marker', id: marker?.id, focus: 'name'};
      editor.innerHTML = `<form class="fa-dialog" role="dialog" aria-labelledby="fa-time-marker"><div class="fa-dialog-title"><b id="fa-time-marker">Time Marker</b>${control('cancel-draft', 'Close Time Marker', 'close')}</div><div class="fa-dialog-fields"><label>Name<input name="name" data-field="name" required maxlength="48" value="${esc(marker?.name || 'Marker')}"></label>${numberField('beat', 'Position', beat, 'beats')}</div><div class="fa-dialog-actions"><button type="button" data-action="cancel-draft">Cancel</button><button type="submit">Apply</button></div></form>`;
      editor.hidden = false;
      focus();
      editor.querySelector('[data-field="name"]').select();
    }

    function closeEditor(restore = true) {
      const draft = local.draft;
      local.draft = null;
      editor.replaceChildren();
      if (!restore || !draft) return;
      if (draft.kind === 'clip') focusKey(root, `clip:${draft.id}`);
      else focusKey(root, `marker:${draft.id}`) || focusKey(root, 'ruler');
    }

    function focus() {
      if (local.draft?.kind === 'clip' && editor.hidden) app.selectClip(local.draft.id);
      if (local.draft && !editor.hidden) {
        const field = [...editor.querySelectorAll('[data-field]')].find(input => input.dataset.field === local.draft.focus);
        field?.focus({preventScroll: true});
      } else if (!focusKey(root, `clip:${app.ui.clip}`)) focusKey(root, `lane:${local.cursor.track}`);
    }

    function setPoint(clip, index, beat, value) {
      if (clip.points?.[index]?.beat === beat && clip.points[index].value === value) return;
      const rest = (clip.points || []).filter((_, i) => i !== index);
      const points = unique([...rest, {beat, value}], point => point.beat).sort((a, b) => a.beat - b.beat);
      editClip(clip.id, index < 0 ? 'Add automation point' : 'Edit automation point', item => { item.points = points; });
      focusKey(root, `point:${clip.id}:${points.findIndex(point => point.beat === beat)}`);
    }

    function editPointPointer(event, clip, envelope, point) {
      event.preventDefault();
      const bounds = envelope.getBoundingClientRect();
      const index = point ? Number(point.dataset.point) : -1;
      const original = clip.points?.[index];
      const fixed = original && (original.beat === 0 || original.beat === clip.length);
      const earliest = original ? (clip.points[index - 1]?.beat ?? 0) + .001 : 0;
      const latest = original ? (clip.points[index + 1]?.beat ?? clip.length) - .001 : clip.length;
      const read = e => ({beat: fixed ? original.beat : round(clamp(snapTo((e.clientX - bounds.left) / bounds.width * clip.length, e.altKey ? .001 : Math.min(.25, local.snap)), earliest, latest)), value: round(clamp((.91 - (e.clientY - bounds.top) / bounds.height) / .82, 0, 1))});
      const ghost = document.createElement('span');
      ghost.className = 'fa-point fa-point-ghost';
      envelope.append(ghost);
      const show = e => {
        const next = read(e);
        ghost.style.setProperty('--point-x', `${100 * next.beat / clip.length}%`);
        ghost.style.setProperty('--point-y', `${91 - 82 * next.value}%`);
      };
      show(event);
      gesture(root, event, show, e => { const next = read(e); setPoint(clip, index, next.beat, next.value); }, () => ghost.remove());
    }

    function menuClip(target, clip) {
      app.commandMenu(target, [
        {label: 'Clip Properties…  (Enter)', action: () => openClipEditor(clip)},
        {label: clip.muted ? 'Unmute' : 'Mute', action: () => editClip(clip.id, 'Toggle clip mute', item => { item.muted = !item.muted; })},
        {label: 'Slice at playhead', disabled: app.transport.mode !== 'song' || !(app.transport.beat > clip.start && app.transport.beat < clip.start + clip.length), action: () => sliceClips([clip], round(app.transport.beat))},
        ...(clip.kind === 'pattern'
          ? [{label: 'Open in Piano roll', action: () => openClipContents(clip)}]
          : clip.kind === 'audio'
            ? [{label: 'Open sample settings', action: () => openClipContents(clip)}]
            : [
              {label: 'Edit automation points', action: () => openClipContents(clip)},
              {label: 'Add automation point at playhead', disabled: app.transport.mode !== 'song' || app.transport.beat <= clip.start || app.transport.beat >= clip.start + clip.length, action: () => {
                const beat = round(app.transport.beat - clip.start);
                openClipContents(clip);
                setPoint(clip, -1, beat, pointValue(clip.points || [], beat));
              }}
            ]),
        {label: 'Delete clip', action: () => removeClip(clip)}
      ]);
    }

    function openClipContents(clip, preferRackForSteps = false) {
      app.selectClip(clip.id);
      if (clip.kind === 'pattern') {
        const pattern = getPattern(clip.ref);
        app.selectPattern(pattern.id);
        const noteChannel = app.project.channels.find(c => pattern.notes[c.id]?.length);
        const stepChannel = app.project.channels.find(c => pattern.steps[c.id]?.length);
        const channel = noteChannel || stepChannel;
        if (channel) app.selectChannel(channel.id);
        app.open(preferRackForSteps && !noteChannel && stepChannel ? 'rack' : 'piano');
      } else if (clip.kind === 'audio') {
        const channel = app.project.channels.find(c => String(c.id) === String(clip.ref));
        if (channel) { app.selectChannel(channel.id); app.open('sample'); }
      } else {
        choose('automation', clip.ref);
        setTool('draw');
        focusKey(root, `point:${clip.id}:0`);
        app.status('Automation — click to add a point; drag to change time and value');
      }
    }

    function addTrack() {
      const id = app.id('track');
      app.edit('Add Playlist track', project => { project.tracks.push({id, name: `Track ${project.tracks.length + 1}`, color: '#586772', muted: false}); });
      focusKey(root, `lane:${id}`);
    }

    function markerMenu(target, marker) {
      app.commandMenu(target, [
        {label: 'Add time marker…', action: () => openMarkerEditor(round(app.transport.beat))},
        {label: 'Rename / move marker…', action: () => openMarkerEditor(marker.beat, marker)},
        {label: 'Delete marker', action: () => app.edit('Delete time marker', project => { project.markers = project.markers.filter(item => item.id !== marker.id); })}
      ]);
    }

    function seekSong(beat) {
      if (app.transport.mode !== 'song') app.switchMode('song');
      app.seek(beat);
    }

    root.addEventListener('focusin', event => {
      if (local.draft && event.target.dataset.field) local.draft.focus = event.target.dataset.field;
    });
    root.addEventListener('pointerdown', gridPointer);
    root.addEventListener('change', event => {
      if (event.target.dataset.action === 'snap') { local.snap = Number(event.target.value); render(); }
      if (event.target.dataset.action === 'source') choose(local.kind, event.target.value);
    });
    root.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target) return;
      const action = target.dataset.action;
      if (target.dataset.source !== undefined) { choose(local.kind, target.dataset.source); return; }
      if (target.dataset.marker) { seekSong((app.project.markers || []).find(m => m.id === target.dataset.marker).beat); return; }
      if (target.dataset.clipMain) { if (event.detail === 0) openClipEditor(findClip(target.dataset.clipMain)); return; }
      if (action?.startsWith('tool:')) { setTool(action.slice(5)); return; }
      if (action?.startsWith('kind:')) { choose(action.slice(5)); return; }
      if (action === 'play') togglePlay(app, 'song');
      else if (action === 'marker') openMarkerEditor(app.transport.mode === 'song' ? round(app.transport.beat) : 0);
      else if (action === 'add-track') addTrack();
      else if (action === 'cancel-draft') closeEditor();
      else if (action === 'clip-menu') menuClip(target, findClip(target.closest('[data-clip]').dataset.clip));
      else if (action === 'track-mute') {
        const track = findTrack(target.dataset.track);
        change(track.muted ? 'Unmute lane' : 'Mute lane', project => { project.tracks.find(t => t.id === track.id).muted = !track.muted; });
      } else if (action === 'track-menu') {
        const track = findTrack(target.dataset.track);
        app.commandMenu(target, [
          {label: track.muted ? 'Unmute track' : 'Mute track', action: () => change('Toggle track mute', project => { project.tracks.find(t => t.id === track.id).muted = !track.muted; })},
          {label: 'Add Playlist track', action: addTrack}
        ]);
      } else if (action === 'zoom-out' || action === 'zoom-in') { local.px = clamp(local.px + (action === 'zoom-out' ? -6 : 6), 12, 72); render(); }
      else if (action === 'seek' && event.detail !== 0) {
        const bounds = target.getBoundingClientRect();
        seekSong(clamp(snapTo((event.clientX - bounds.left) / local.px, event.altKey ? .001 : local.snap), 0, gridSize() - .001));
      } else if (action === 'menu') app.commandMenu(target, [
        {label: 'Clip Properties…', disabled: !findClip(app.ui.clip), action: () => openClipEditor(findClip(app.ui.clip))},
        {label: 'Add time marker…', action: () => openMarkerEditor(round(app.transport.beat))},
        {label: 'Add Playlist track', action: addTrack},
        {label: 'Go to start', action: () => seekSong(0)}
      ]);
    });
    root.addEventListener('contextmenu', event => {
      const marker = (app.project.markers || []).find(m => m.id === event.target.dataset.marker);
      if (marker) { event.preventDefault(); markerMenu(event.target, marker); return; }
      const node = event.target.closest('[data-clip]');
      const clip = findClip(node?.dataset.clip);
      if (clip) {
        event.preventDefault();
        const point = event.target.closest('[data-point]');
        if (point) menuPoint(event.target, clip, Number(point.dataset.point));
        else if (event.shiftKey || event.target.closest('[data-action="clip-menu"]')) menuClip(node, clip);
        else removeClip(clip);
      } else if (event.target.closest('[data-ruler]')) {
        event.preventDefault();
        const bounds = event.target.closest('[data-ruler]').getBoundingClientRect();
        openMarkerEditor(Math.max(0, snapTo((event.clientX - bounds.left) / local.px, local.snap)));
      }
    });
    root.addEventListener('submit', event => {
      event.preventDefault();
      const draft = local.draft;
      const values = new FormData(event.target);
      if (draft.kind === 'marker') {
        const name = String(values.get('name')).trim();
        if (!name) { const field = event.target.elements.name; field.setCustomValidity('Enter a marker name.'); field.reportValidity(); return; }
        const id = draft.id || app.id('marker');
        const beat = Number(values.get('beat'));
        app.edit(draft.id ? 'Edit time marker' : 'Add time marker', project => {
          project.markers ??= [];
          const existing = project.markers.find(marker => marker.id === id);
          if (existing) Object.assign(existing, {name, beat});
          else project.markers.push({id, name, beat});
        });
        closeEditor(false);
        focusKey(root, `marker:${id}`);
        return;
      }
      const clip = findClip(draft.id);
      if (!clip) { closeEditor(false); return; }
      const next = {start: Number(values.get('start')), length: Number(values.get('length')), track: findTrack(values.get('track'))?.id ?? clip.track};
      if (values.has('offset')) next.offset = Number(values.get('offset'));
      if (values.has('gain')) next.gain = Number(values.get('gain')) / 100;
      const sample = clip.kind === 'audio' ? channelSource(clip.ref) : null;
      if (sample && next.length + next.offset > sourceBeats(sample, app.project.bpm) + .001 && next.length + next.offset > clip.length + (clip.offset || 0) + .001) {
        const field = event.target.elements.namedItem('length');
        field.setCustomValidity(`Length and offset exceed the source (${round(sourceBeats(sample, app.project.bpm))} beats).`);
        field.reportValidity();
        return;
      }
      closeEditor(false);
      if (Object.keys(next).some(key => next[key] !== (key === 'offset' ? clip.offset ?? 0 : key === 'gain' ? clip.gain ?? 1 : clip[key]))) editClip(clip.id, 'Apply clip timing', item => updateTiming(item, next));
      focusKey(root, `clip:${clip.id}`);
    });
    root.addEventListener('input', event => {
      const form = event.target.closest('.fa-dialog');
      if (form) for (const field of form.querySelectorAll('input')) field.setCustomValidity('');
    });

    function menuPoint(target, clip, index) {
      const point = clip.points[index];
      app.commandMenu(target, [{label: 'Delete automation point', disabled: point.beat === 0 || point.beat === clip.length, action: () => deletePoint(clip, index)}]);
    }
    function deletePoint(clip, index) {
      const point = clip.points[index];
      if (point.beat !== 0 && point.beat !== clip.length) editClip(clip.id, 'Delete automation point', item => { item.points.splice(index, 1); });
      focusKey(root, `clip:${clip.id}`);
    }

    root.addEventListener('keydown', event => {
      if (editor.contains(event.target) && event.key === 'Escape') { press(event, closeEditor); return; }
      if (isField(event) || editor.contains(event.target)) return;
      const pointNode = event.target.closest('[data-point]');
      const clip = findClip(event.target.closest('[data-clip]')?.dataset.clip);
      if (clip && (event.key === 'ContextMenu' || event.key === 'F10' && event.shiftKey)) {
        press(event, () => pointNode ? menuPoint(pointNode, clip, Number(pointNode.dataset.point)) : menuClip(event.target, clip)); return;
      }
      if (pointNode) {
        const i = Number(pointNode.dataset.point), point = clip.points[i];
        if (event.key === 'Delete' || event.key === 'Backspace') press(event, () => deletePoint(clip, i));
        else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') press(event, () => setPoint(clip, i, point.beat, round(clamp(point.value + (event.key === 'ArrowUp' ? .05 : -.05), 0, 1))));
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') press(event, () => {
          if (point.beat === 0 || point.beat === clip.length) return;
          const beat = round(clamp(point.beat + (event.key === 'ArrowRight' ? .25 : -.25), (clip.points[i - 1]?.beat ?? 0) + .001, (clip.points[i + 1]?.beat ?? clip.length) - .001));
          setPoint(clip, i, beat, point.value);
        });
        return;
      }
      if (event.key === 'Escape' && local.draft && !editor.hidden) { press(event, closeEditor); return; }
      if (event.altKey && event.key.toLowerCase() === 't') { press(event, () => openMarkerEditor(round(app.transport.beat))); return; }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const lane = event.target.closest('[data-lane]');
      if (clip && event.target.matches('[data-clip-main]')) {
        if (event.key === 'Enter' || event.key === 'F2') { press(event, () => openClipEditor(clip)); return; }
        if (event.key === 'Delete' || event.key === 'Backspace') { press(event, () => removeClip(clip)); return; }
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          const delta = (event.key === 'ArrowRight' ? 1 : -1) * local.snap;
          press(event, () => editClip(clip.id, event.shiftKey ? 'Trim clip' : 'Nudge clip', item => updateTiming(item, event.shiftKey ? {length: clippedLength(clip, clip.length + delta, clip.offset || 0)} : {start: round(Math.max(0, clip.start + delta))})));
          return;
        }
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          const tracks = app.project.tracks;
          const i = tracks.findIndex(t => t.id === clip.track);
          const track = tracks[i + (event.key === 'ArrowDown' ? 1 : -1)];
          if (track) press(event, () => editClip(clip.id, 'Move clip to track', item => { item.track = track.id; }));
          return;
        }
      }
      if (event.target.matches('[data-lane]')) {
        const track = findTrack(lane.dataset.lane);
        if (event.key === 'Enter') { press(event, () => addPlacements(currentSource(), local.kind, [{track: track.id, beat: local.cursor.beat}])); return; }
        if (event.key.startsWith('Arrow')) {
          press(event, () => {
            const tracks = app.project.tracks, i = tracks.indexOf(track);
            const nextTrack = tracks[clamp(i + (event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0), 0, tracks.length - 1)];
            const delta = event.key === 'ArrowRight' ? local.snap : event.key === 'ArrowLeft' ? -local.snap : 0;
            local.cursor = {track: nextTrack.id, beat: round(clamp(local.cursor.beat + delta, 0, gridSize() - local.snap))};
            render();
            focusKey(root, `lane:${nextTrack.id}`);
            root.querySelector('.fa-place-cursor')?.scrollIntoView({block: 'nearest', inline: 'nearest'});
            app.status(`${nextTrack.name} — ${beatLocation(local.cursor.beat)}`);
          });
          return;
        }
      }
      if (event.key === 'Home' || event.target.dataset.focus === 'ruler' && ['ArrowRight', 'ArrowLeft'].includes(event.key)) {
        press(event, () => seekSong(event.key === 'Home' ? 0 : clamp((app.transport.mode === 'song' ? app.transport.beat : 0) + (event.key === 'ArrowRight' ? local.snap : -local.snap), 0, gridSize() - .001)));
        return;
      }
      const tool = toolFromKey(event, toolsHere);
      if (tool) press(event, () => setTool(tool));
    });

    const pickerType = 'text/x-fl-picker';
    function canDrop(event) { return ['text/x-fl-source', pickerType, 'Files'].some(type => event.dataTransfer.types.includes(type)); }
    root.addEventListener('dragstart', event => {
      const target = event.target.closest('[data-source]');
      if (!target) return;
      event.dataTransfer.setData(pickerType, JSON.stringify({kind: local.kind, ref: target.dataset.source}));
      event.dataTransfer.effectAllowed = 'copy';
    });
    root.addEventListener('dragover', event => {
      if (!canDrop(event)) return;
      const cell = toCell(event);
      if (!cell) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      clearGhosts();
      showGhost(cell.track, snapTo(cell.beat, local.snap, true), Math.max(1, local.snap));
    });
    root.addEventListener('dragleave', event => { if (!root.contains(event.relatedTarget)) clearGhosts(); });
    root.addEventListener('drop', async event => {
      clearGhosts();
      const cell = toCell(event);
      if (!cell || !canDrop(event)) return;
      event.preventDefault();
      const beat = snapTo(cell.beat, local.snap, true);
      const data = event.dataTransfer.getData(pickerType);
      if (data) {
        let item;
        try { item = JSON.parse(data); } catch { return; }
        if (!item || !Object.hasOwn(clipTypes, item.kind)) return;
        const {kind, ref} = item;
        const source = appearance(kind, ref);
        if (source) { choose(kind, ref); addPlacements(source, kind, [{track: cell.track, beat}]); }
        return;
      }
      const sourceId = event.dataTransfer.getData('text/x-fl-source');
      if (sourceId && app.sources.has(sourceId)) { armSource(sourceId); addPlacements(currentSource('audio'), 'audio', [{track: cell.track, beat}]); return; }
      let at = beat;
      const session = app.ui.projectSession;
      for (const file of [...event.dataTransfer.files]) {
        const id = await app.importAudio(file);
        if (session !== app.ui.projectSession) return;
        if (!id) continue;
        armSource(id);
        addPlacements(currentSource('audio'), 'audio', [{track: cell.track, beat: at}]);
        at = round(at + sourceBeats(app.sources.get(id), app.project.bpm));
      }
    });
    function reset() {
      closeEditor(false);
      work.querySelector('[data-scroll]')?.scrollTo(0, 0);
      local.kind = 'pattern';
      local.sources = {};
      local.armed = null;
      local.cursor = {track: null, beat: 0};
      local.tool = 'draw';
      lastTap = null;
    }
    return {render, tick, focus, armSource, reset};
  };

  function numberField(name, label, value, unit, min = 0, max) {
    return `<label for="fa-${name}">${label}<span><input id="fa-${name}" name="${name}" data-field="${name}" type="number" required step="any" min="${min}"${max === undefined ? '' : ` max="${max}"`} value="${round(value)}"><small>${unit}</small></span></label>`;
  }

  function togglePlay(app, mode) {
    if (app.transport.playing && app.transport.mode === mode) app.stop();
    else app.play(mode);
  }

  function markPlayButton(button, state, mode, playLabel) {
    const playing = state.mode === mode && state.playing;
    if (button.dataset.playing === String(playing)) return;
    button.dataset.playing = playing;
    button.innerHTML = icon(playing ? 'stop' : 'play');
    button.title = playing ? 'Stop playback' : playLabel;
    button.setAttribute('aria-label', button.title);
  }

  window.createPiano = function createPiano(app, host) {
    const toolsHere = ['draw', 'paint', 'erase', 'slice', 'select'];
    const local = {tool: 'draw', snap: 1, px: 23, pitchHeight: 19, ghosts: true, cursor: {step: 0, pitch: 60}, selected: new Set(), noteLength: 4, velocity: .8, context: '', viewport: null};
    const high = 127, rowCount = 128;
    const root = document.createElement('div');
    root.className = 'fl-arrange fl-piano';
    root.innerHTML = '<div class="fa-work" data-work></div>';
    host.append(root);
    const work = root.querySelector('[data-work]');
    let playhead, velocityHead, pianoRulerHead, transportControl;
    const activePattern = () => app.project.patterns.find(p => p.id === app.ui.pattern) || app.project.patterns[0];
    const availableChannels = () => app.project.channels.filter(c => c.kind !== 'audio');
    const activeChannel = () => availableChannels().find(c => c.id === app.ui.channel) || availableChannels().find(c => activePattern()?.notes[c.id]?.length) || availableChannels()[0];
    const notes = () => activePattern()?.notes[activeChannel()?.id] || [];
    const findNote = id => notes().find(n => String(n.id) === String(id));
    const gridSteps = () => Math.max(4, patternBeats(activePattern())) * 4;
    const dirtyNotes = (label, update) => {
      const patternId = activePattern()?.id, channelId = activeChannel()?.id;
      if (patternId == null || channelId == null) return;
      app.edit(label, project => {
        const pattern = project.patterns.find(p => p.id === patternId);
        update(pattern.notes[channelId] ??= []);
      }, {schedule: true});
    };

    function convertSteps() {
      const channel = activeChannel(), pattern = activePattern();
      if (!channel || !pattern.steps[channel.id]?.length) return;
      const source = app.sources.get(channel.source);
      if (!source) return;
      const length = Math.max(.001, round(source.duration * app.project.bpm / 15));
      app.edit('Convert steps to notes', project => {
        const target = project.patterns.find(item => item.id === pattern.id);
        const lane = target.notes[channel.id] ??= [];
        const existing = new Set(lane.map(note => note.step));
        for (const step of target.steps[channel.id]) {
          if (!existing.has(step)) lane.push({id: app.id('note'), step, pitch: 60, length, velocity: .82});
        }
        delete target.steps[channel.id];
      }, {schedule: true});
    }

    function render() {
      const channel = activeChannel();
      const pattern = activePattern();
      const context = `${pattern?.id}:${channel?.id}`;
      const contextChanged = local.context !== context;
      if (contextChanged) {
        local.context = context;
        local.selected.clear();
        local.cursor = {step: 0, pitch: notes()[0]?.pitch ?? 60};
      }
      const bars = gridSteps() / 16;
      const lane = notes();
      for (const id of local.selected) if (!findNote(id)) local.selected.delete(id);
      updateContent(work, `<div class="fa-toolbar">${control('menu', 'Piano roll menu', 'menu')}
        <label class="fa-snap">${icon('snap')}<select data-action="snap" data-focus="snap" aria-label="Piano roll snap"><option value="16"${selectedAttr(local.snap, 16)}>Bar</option><option value="4"${selectedAttr(local.snap, 4)}>Beat</option><option value="2"${selectedAttr(local.snap, 2)}>½ beat</option><option value="1"${selectedAttr(local.snap, 1)}>Step</option><option value="0.25"${selectedAttr(local.snap, .25)}>¼ step</option></select></label>
        <span class="fa-toolbank">${toolButtons(toolsHere, local.tool)}</span>${playButton(app.transport, 'pattern')}<span class="fa-caption">${esc(pattern?.name || 'Pattern')}</span><select class="fa-title-select" data-action="channel" data-focus="channel" aria-label="Piano roll target channel">${availableChannels().map(item => `<option value="${esc(item.id)}"${selectedAttr(item, channel)}>${esc(item.name)}${pattern?.notes[item.id]?.length ? ' •' : ''}</option>`).join('')}</select>
        <span class="fa-spacer"></span>${control('ghosts', 'Ghost notes from other channels', 'ghost', local.ghosts)}${control('zoom-out', 'Zoom out', 'minus')}${control('zoom-in', 'Zoom in', 'plus')}
      </div><div class="fa-piano-body" style="--step:${local.px}px;--pitch:${local.pitchHeight}px;--bars:${bars}">
        <div class="fa-piano-time" data-piano-time><div class="fa-piano-corner"><span class="fa-note-color" title="Active note color"></span></div><div class="fa-ruler" data-ruler><button class="fa-ruler-hit" data-action="seek" data-focus="ruler" aria-label="Piano roll ruler; left or right arrow to seek"></button>${ruler(bars)}<div class="fa-playhead fa-ruler-head" aria-hidden="true" data-piano-ruler-head></div></div></div>
        <div class="fa-piano-view" data-scroll><div class="fa-score">
          <div class="fa-keyboard">${Array.from({length: rowCount}, (_, i) => { const p = high - i; return `<button data-pitch="${p}" data-focus="key:${p}" aria-label="Audition ${pitchName(p)}" class="fa-key${isBlack(p) ? ' fa-black' : ''}" tabindex="${p === local.cursor.pitch ? 0 : -1}">${p % 12 === 0 ? pitchName(p) : ''}</button>`; }).join('')}</div>
          <div class="fa-score-grid fa-time-grid" data-score data-focus="score" tabindex="0" aria-label="${esc(channel?.name || 'No instrument')} piano roll. Arrow keys move cursor, Enter draws a note." style="--rows:${rowCount}">${Array.from({length: rowCount}, (_, i) => `<div class="fa-pitch-row${isBlack(high - i) ? ' fa-black' : ''}${(high - i) % 12 === 0 ? ' fa-c-row' : ''}"></div>`).join('')}
            ${local.ghosts ? patternNoteEntries(pattern).filter(([id]) => id !== channel?.id).flatMap(([, list]) => list.map(n => noteMarkup(n, true))).join('') : ''}
            ${channel ? (pattern?.steps[channel.id] || []).filter(step => !lane.some(note => note.step === step)).map(step => noteMarkup({step, pitch: 60, length: .75}, true)).join('') : ''}
            ${lane.map(note => noteMarkup(note, false)).join('')}
            <span class="fa-note-cursor" style="--at:${local.cursor.step};--row:${high - local.cursor.pitch}"></span>
            <div class="fa-playhead" data-playhead aria-hidden="true"></div>
          </div></div></div>
        <div class="fa-piano-split" aria-hidden="true"></div>
        <div class="fa-event-view" data-event-view><div class="fa-event-caption">Control <span>›</span></div><div class="fa-velocity fa-time-grid" data-velocity><span class="fa-velocity-label">Velocity</span>${lane.map(note => `<button class="fa-velocity-stick${local.selected.has(note.id) ? ' fa-selected' : ''}" data-velocity-note="${esc(note.id)}" data-focus="velocity:${esc(note.id)}" role="slider" aria-label="${pitchName(note.pitch)} velocity at ${beatLocation(note.step / 4)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(100 * note.velocity)}" title="${pitchName(note.pitch)} · ${Math.round(100 * note.velocity)}%" style="--at:${note.step};--velocity:${note.velocity}"></button>`).join('')}<div class="fa-playhead" data-velocity-head aria-hidden="true"></div></div></div>
      </div>`);
      local.viewport = work.querySelector('[data-scroll]');
      if (contextChanged && channel) {
        local.viewport.scrollLeft = 0;
        scrollToPitch(local.cursor.pitch, true);
      }
      work.querySelector('.fa-piano-body').style.setProperty('--fa-scrollbar', `${local.viewport.offsetWidth - local.viewport.clientWidth}px`);
      local.viewport.addEventListener('scroll', syncScroll, {passive: true});
      syncScroll();
      playhead = work.querySelector('[data-playhead]');
      velocityHead = work.querySelector('[data-velocity-head]');
      pianoRulerHead = work.querySelector('[data-piano-ruler-head]');
      transportControl = work.querySelector('[data-action="play"]');
      tick(app.transport);
    }

    function noteMarkup(note, ghost) {
      const style = `--at:${note.step};--length:${note.length};--row:${high - note.pitch}`;
      if (ghost) return `<span class="fa-note fa-ghost-note" aria-hidden="true" style="${style}"></span>`;
      return `<button class="fa-note${local.selected.has(note.id) ? ' fa-selected' : ''}" data-note="${esc(note.id)}" data-focus="note:${esc(note.id)}" aria-label="${pitchName(note.pitch)} note at ${beatLocation(note.step / 4)}, length ${round(note.length / 4)} beats" aria-pressed="${checkedAttr(local.selected.has(note.id))}" style="${style}">${pitchName(note.pitch)}<span class="fa-note-resize" data-resize-note aria-hidden="true"></span></button>`;
    }

    function scrollToPitch(pitch, center = false) {
      if (!local.viewport.clientHeight) return;
      const at = (high - pitch) * local.pitchHeight;
      if (center) local.viewport.scrollTop = at - local.viewport.clientHeight / 2;
      else if (at < local.viewport.scrollTop) local.viewport.scrollTop = at;
      else if (at + local.pitchHeight > local.viewport.scrollTop + local.viewport.clientHeight) local.viewport.scrollTop = at + local.pitchHeight - local.viewport.clientHeight;
    }

    function syncScroll() {
      const x = local.viewport.scrollLeft;
      work.querySelector('[data-piano-time]').scrollLeft = x;
      work.querySelector('[data-event-view]').scrollLeft = x;
    }

    function tick(state) {
      if (!playhead) return;
      let step = state.beat * 4;
      let visible = state.mode === 'pattern';
      if (!visible) {
        const current = app.project.clips.find(c => c.id === app.ui.clip && c.kind === 'pattern' && c.ref === app.ui.pattern);
        if (current && state.beat >= current.start && state.beat < current.start + current.length) {
          visible = true;
          step = (state.beat - current.start + (current.offset || 0)) * 4;
        }
      }
      for (const head of [playhead, velocityHead, pianoRulerHead]) { head.hidden = !visible; if (visible) head.style.setProperty('--at', step); }
      markPlayButton(transportControl, state, 'pattern', 'Play Pattern');
    }

    function focus() {
      if (local.viewport && (local.viewport.scrollTop === 0 && local.cursor.pitch < high - 8)) scrollToPitch(local.cursor.pitch, true);
      const id = local.selected.values().next().value;
      if (!focusKey(root, `note:${id}`)) focusKey(root, 'score');
    }

    function selectNote(note, extend = false) {
      if (!extend && !local.selected.has(note.id)) local.selected.clear();
      if (extend && local.selected.has(note.id)) local.selected.delete(note.id);
      else local.selected.add(note.id);
      local.cursor = {step: note.step, pitch: note.pitch};
      local.noteLength = note.length;
      local.velocity = note.velocity;
    }

    function moveVelocity(note, velocity) {
      velocity = round(clamp(velocity, 0, 1));
      if (velocity === note.velocity) return;
      dirtyNotes('Edit note velocity', all => { all.find(n => n.id === note.id).velocity = velocity; });
    }

    function addNotes(cells) {
      const additions = unique(cells, c => `${c.pitch}:${c.step}`).filter(c => !notes().some(n => n.pitch === c.pitch && n.step === c.step));
      if (!additions.length) return;
      const created = additions.map(c => ({...c, id: app.id('note'), length: local.noteLength, velocity: local.velocity}));
      local.selected = new Set(created.map(n => n.id));
      dirtyNotes(created.length === 1 ? 'Draw note' : 'Paint notes', all => { all.push(...created); });
      const last = created.at(-1);
      app.previewNote(activeChannel().id, last.pitch);
      focusKey(root, `note:${last.id}`);
    }

    function deleteNotes(ids) {
      dirtyNotes(ids.size === 1 ? 'Delete note' : 'Delete notes', all => { for (let i = all.length - 1; i >= 0; i--) if (ids.has(all[i].id)) all.splice(i, 1); });
      local.selected.clear();
      render();
      focusKey(root, 'score');
    }

    function scoreCell(event) {
      const bounds = work.querySelector('[data-score]').getBoundingClientRect();
      return {step: clamp((event.clientX - bounds.left) / local.px, 0, gridSteps() - .001), pitch: clamp(high - Math.floor((event.clientY - bounds.top) / local.pitchHeight), 0, 127)};
    }

    function drawNoteGhost(notesToDraw) {
      const grid = work.querySelector('[data-score]');
      grid.querySelectorAll('.fa-ghost-edit').forEach(node => node.remove());
      for (const n of notesToDraw) {
        const node = document.createElement('span');
        node.className = 'fa-note fa-ghost-edit';
        node.style.setProperty('--at', n.step);
        node.style.setProperty('--length', n.length);
        node.style.setProperty('--row', high - n.pitch);
        grid.append(node);
      }
    }

    function slice(note, step) {
      const from = round(step - note.step);
      if (from < .001 || note.length - from < .001) return;
      const id = app.id('note');
      dirtyNotes('Slice note', all => {
        const original = all.find(n => n.id === note.id);
        all.push({...original, id, step, length: round(original.length - from)});
        original.length = from;
      });
    }

    function moveNotes(baseline, time, pitch, resize) {
      if (!baseline.length) return [];
      const lows = Math.min(...baseline.map(n => n.pitch));
      const highs = Math.max(...baseline.map(n => n.pitch));
      const pitchDelta = clamp(pitch, -lows, 127 - highs);
      const minimum = resize ? Math.min(...baseline.map(n => n.length)) : Math.min(...baseline.map(n => n.step));
      const latest = Math.max(...baseline.map(n => n.step));
      const timeDelta = resize ? Math.max(.001 - minimum, time) : clamp(time, -minimum, gridSteps() - .001 - latest);
      return baseline.map(n => resize ? {...n, length: round(n.length + timeDelta)} : {...n, step: round(n.step + timeDelta), pitch: n.pitch + pitchDelta});
    }

    function storeNotes(next, label) {
      const byId = new Map(next.map(n => [n.id, n]));
      dirtyNotes(label, all => { for (const n of all) if (byId.has(n.id)) Object.assign(n, byId.get(n.id)); });
    }

    root.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !activeChannel()) return;
      const velNode = event.target.closest('[data-velocity-note]');
      if (velNode) {
        event.preventDefault();
        const note = findNote(velNode.dataset.velocityNote);
        const bounds = velNode.closest('[data-velocity]').getBoundingClientRect();
        const y = e => clamp((bounds.bottom - e.clientY) / bounds.height, 0, 1);
        velNode.focus({preventScroll: true});
        gesture(root, event, e => velNode.style.setProperty('--velocity', y(e)), e => moveVelocity(note, y(e)), () => velNode.style.setProperty('--velocity', note.velocity));
        return;
      }
      if (!event.target.closest('[data-score]')) return;
      event.preventDefault();
      const cell = scoreCell(event);
      const note = findNote(event.target.closest('[data-note]')?.dataset.note);
      const unit = event.altKey ? .001 : local.snap;
      if (note) {
        if (local.tool === 'erase') { deleteNotes(new Set([note.id])); return; }
        if (local.tool === 'slice') { slice(note, snapTo(cell.step, unit)); return; }
        const resize = Boolean(event.target.closest('[data-resize-note]'));
        selectNote(note, event.shiftKey);
        render();
        focusKey(root, `note:${note.id}`);
        if (!local.selected.has(note.id)) return;
        app.previewNote(activeChannel().id, note.pitch);
        const baseline = notes().filter(n => local.selected.has(n.id));
        let next = [];
        gesture(root, event, moved => {
          const at = scoreCell(moved);
          next = moveNotes(baseline, snapTo(at.step - cell.step, moved.altKey ? .001 : local.snap), at.pitch - cell.pitch, resize);
          drawNoteGhost(next);
        }, () => {
          if (next.some((n, i) => n.step !== baseline[i].step || n.pitch !== baseline[i].pitch || n.length !== baseline[i].length)) storeNotes(next, resize ? 'Resize notes' : 'Move notes');
        }, () => drawNoteGhost([]));
        return;
      }
      focusKey(root, 'score');
      if (local.tool === 'select' || event.ctrlKey || event.metaKey) {
        let latest = cell;
        const baseline = event.shiftKey ? new Set(local.selected) : new Set();
        const box = document.createElement('div');
        box.className = 'fa-marquee';
        work.querySelector('[data-score]').append(box);
        gesture(root, event, moved => {
          latest = scoreCell(moved);
          box.style.setProperty('--at', Math.min(cell.step, latest.step));
          box.style.setProperty('--length', Math.max(.001, Math.abs(cell.step - latest.step)));
          box.style.setProperty('--row', high - Math.max(cell.pitch, latest.pitch));
          box.style.setProperty('--rows', Math.abs(latest.pitch - cell.pitch) + 1);
        }, () => {
          local.selected = baseline;
          if (cell !== latest) for (const n of notes()) if (n.pitch >= Math.min(cell.pitch, latest.pitch) && n.pitch <= Math.max(cell.pitch, latest.pitch) && n.step < Math.max(cell.step, latest.step) && n.step + n.length > Math.min(cell.step, latest.step)) local.selected.add(n.id);
          render();
        }, () => box.remove());
        return;
      }
      if (!['draw', 'paint'].includes(local.tool)) return;
      local.cursor = {...cell, step: snapTo(cell.step, unit, true)};
      let cells = [local.cursor];
      let last = local.cursor;
      const paint = local.tool === 'paint';
      const stride = Math.max(unit, Math.ceil(local.noteLength / unit) * unit);
      const draw = () => drawNoteGhost(cells.map(c => ({...c, length: local.noteLength})));
      draw();
      gesture(root, event, moved => {
        const at = scoreCell(moved);
        if (!paint) cells = [{...at, step: snapTo(at.step, unit, true)}];
        else {
          const step = Math.max(0, round(local.cursor.step + Math.floor((at.step - local.cursor.step + .0001) / stride) * stride));
          const dir = Math.sign(step - last.step);
          if (dir) for (let s = last.step + dir * stride; dir * (step - s) >= -.0001; s += dir * stride) cells.push({step: round(s), pitch: at.pitch});
          else if (at.pitch !== last.pitch) cells.push({step, pitch: at.pitch});
          last = {step, pitch: at.pitch};
        }
        cells = unique(cells, c => `${c.step}:${c.pitch}`);
        draw();
      }, () => addNotes(cells), () => drawNoteGhost([]));
    });

    root.addEventListener('change', event => {
      if (event.target.dataset.action === 'snap') { local.snap = Number(event.target.value); render(); }
      if (event.target.dataset.action === 'channel') {
        const channel = availableChannels().find(c => String(c.id) === event.target.value);
        app.selectChannel(channel.id);
      }
    });
    root.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target) return;
      const action = target.dataset.action;
      if (target.dataset.pitch !== undefined) {
        const channel = activeChannel();
        if (channel) app.previewNote(channel.id, Number(target.dataset.pitch));
      } else if (action?.startsWith('tool:')) { local.tool = action.slice(5); render(); }
      else if (action === 'play') togglePlay(app, 'pattern');
      else if (action === 'ghosts') { local.ghosts = !local.ghosts; render(); }
      else if (action === 'zoom-in' || action === 'zoom-out') { local.px = clamp(local.px + (action === 'zoom-in' ? 4 : -4), 8, 54); render(); }
      else if (action === 'seek' && event.detail !== 0) {
        const at = clamp((event.clientX - target.getBoundingClientRect().left) / local.px, 0, gridSteps() - .001);
        seekPattern(snapTo(at, event.altKey ? .001 : local.snap) / 4);
      } else if (action === 'menu') app.commandMenu(target, [
        {label: 'Convert steps to notes', disabled: !activePattern()?.steps[activeChannel()?.id]?.length, action: convertSteps},
        {label: 'Select all notes', action: () => { local.selected = new Set(notes().map(n => n.id)); render(); }},
        {label: 'Delete selected notes', disabled: !local.selected.size, action: () => deleteNotes(local.selected)},
        {label: 'Return to Playlist', action: () => app.open('playlist')}
      ]);
    });
    root.addEventListener('contextmenu', event => {
      const note = findNote(event.target.closest('[data-note]')?.dataset.note);
      if (note) { event.preventDefault(); deleteNotes(new Set([note.id])); }
    });
    root.addEventListener('wheel', event => {
      const note = findNote(event.target.closest('[data-note]')?.dataset.note);
      if (note && event.altKey) { event.preventDefault(); moveVelocity(note, note.velocity + (event.deltaY < 0 ? .05 : -.05)); }
    }, {passive: false});

    function seekPattern(beat) {
      if (app.transport.mode === 'pattern') app.seek(beat);
      else {
        const clip = app.project.clips.find(c => c.id === app.ui.clip && c.kind === 'pattern' && c.ref === app.ui.pattern);
        app.seek(clip ? clamp(clip.start + beat - (clip.offset || 0), clip.start, clip.start + clip.length - .001) : beat);
      }
    }

    root.addEventListener('keydown', event => {
      if (isField(event)) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a' && event.target.closest('.fa-piano-body')) {
        press(event, () => { local.selected = new Set(notes().map(n => n.id)); render(); }); return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key;
      if (event.target.dataset.pitch !== undefined && ['ArrowUp', 'ArrowDown'].includes(key)) {
        press(event, () => {
          const previous = Number(event.target.dataset.pitch);
          const pitch = clamp(previous + (key === 'ArrowUp' ? 1 : -1), 0, 127);
          local.cursor.pitch = pitch;
          render();
          scrollToPitch(pitch);
          focusKey(root, `key:${pitch}`);
          const channel = activeChannel();
          if (channel) app.previewNote(channel.id, pitch);
        });
        return;
      }
      const vel = findNote(event.target.dataset.velocityNote);
      if (vel && ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'Home', 'End'].includes(key)) {
        press(event, () => moveVelocity(vel, key === 'Home' ? 0 : key === 'End' ? 1 : vel.velocity + (['ArrowUp', 'ArrowRight'].includes(key) ? .05 : -.05)));
        return;
      }
      const note = findNote(event.target.dataset.note);
      const inScore = event.target.matches('[data-score]');
      if (note && (key === 'Enter' || key === ' ')) {
        press(event, () => { selectNote(note); render(); app.previewNote(activeChannel().id, note.pitch); }); return;
      }
      if ((note || inScore) && (key === 'Delete' || key === 'Backspace')) {
        if (note && !local.selected.has(note.id)) local.selected = new Set([note.id]);
        if (local.selected.size) press(event, () => deleteNotes(local.selected));
        return;
      }
      if ((note || inScore) && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) {
        const time = key === 'ArrowRight' ? local.snap : key === 'ArrowLeft' ? -local.snap : 0;
        const pitch = key === 'ArrowUp' ? 1 : key === 'ArrowDown' ? -1 : 0;
        press(event, () => {
          if (note) {
            if (!local.selected.has(note.id)) selectNote(note);
            const resize = event.shiftKey && time !== 0;
            storeNotes(moveNotes(notes().filter(n => local.selected.has(n.id)), time, pitch, resize), resize ? 'Resize notes' : 'Nudge notes');
            const moved = findNote(note.id);
            scrollToPitch(moved.pitch);
            if (pitch) app.previewNote(activeChannel().id, moved.pitch);
          } else {
            local.cursor = {step: round(clamp(local.cursor.step + time, 0, gridSteps() - local.snap)), pitch: clamp(local.cursor.pitch + pitch, 0, 127)};
            render();
            scrollToPitch(local.cursor.pitch);
            root.querySelector('.fa-note-cursor').scrollIntoView({block: 'nearest', inline: 'nearest'});
            const channel = activeChannel();
            if (pitch && channel) app.previewNote(channel.id, local.cursor.pitch);
            app.status(`${pitchName(local.cursor.pitch)} — ${beatLocation(local.cursor.step / 4)}`);
          }
        });
        return;
      }
      if (inScore && key === 'Enter' && activeChannel()) { press(event, () => addNotes([local.cursor])); return; }
      if (event.target.dataset.focus === 'ruler' && ['ArrowLeft', 'ArrowRight', 'Home'].includes(key)) {
        press(event, () => {
          const current = app.project.clips.find(c => c.id === app.ui.clip && c.kind === 'pattern' && c.ref === app.ui.pattern);
          const pos = app.transport.beat - (app.transport.mode === 'song' && current ? current.start - (current.offset || 0) : 0);
          seekPattern(key === 'Home' ? 0 : clamp(pos + (key === 'ArrowRight' ? local.snap : -local.snap) / 4, 0, gridSteps() / 4 - .001));
        }); return;
      }
      const tool = toolFromKey(event, toolsHere);
      if (tool) press(event, () => { local.tool = tool; render(); app.status(`Piano roll — ${tools[tool][0]}`); });
    });

    function reset() {
      local.context = '';
      local.selected.clear();
      local.tool = 'draw';
      local.noteLength = 4;
      local.velocity = .8;
    }
    return {render, tick, focus, reset};
  };
})();
