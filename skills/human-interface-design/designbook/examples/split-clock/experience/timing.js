(() => {
  'use strict';

  const app = window.SplitClock;
  const root = app.mounts.editor;
  const rateOptions = [0.25, 0.5, 0.75, 1, 1.5, 2];
  const colors = { yellow: '#ffdc6c', cyan: '#69dcfd', red: '#ff797e' };
  const wallTypes = new Set(['turn', 'finish']);
  const labels = { start: 'Start', stroke: 'Stroke', breakout: 'Breakout', turn: 'Turn', finish: 'Finish', approach: 'Flags in', exit: 'Flags out' };
  const originalRaces = ['maya-baseline', 'maya-recent', 'leo-meet'];
  const markTypes = ['turn', 'stroke', 'breakout', 'finish'];
  const planDefault = 30;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const clock = (value, digits = 2) => {
    if (!Number.isFinite(value)) return '—';
    const magnitude = Math.abs(value).toFixed(digits);
    const minutes = Math.floor(Number(magnitude) / 60);
    const seconds = (Number(magnitude) - minutes * 60).toFixed(digits);
    return `${value < 0 ? '−' : ''}${minutes}:${seconds.padStart(digits ? digits + 3 : 2, '0')}`;
  };
  const seconds = (value, digits = 2) => Number.isFinite(value) ? value.toFixed(digits) : '—';
  const unitFor = race => /yard|SCY/i.test(race.pool) ? 'yd' : 'm';
  const lengthFor = race => /50|LCM/i.test(race.pool) ? 50 : 25;
  const countFor = race => Math.ceil(race.length / lengthFor(race));
  const key = () => `${Date.now().toString(36)}-${(++sequence).toString(36)}`;
  const byTime = (a, b) => a.time - b.time;
  const allWalls = marks => marks.filter(mark => wallTypes.has(mark.type)).sort(byTime);
  let sequence = 0;

  function deriveLaps(race, marks, crossings) {
    const start = marks.find(mark => mark.type === 'start')?.time;
    if (start == null) return [];
    const walls = allWalls(marks).filter(mark => mark.time > start);
    return walls.map((wall, index) => {
      const previous = walls[index - 1];
      const lapStart = previous?.time ?? start;
      const next = walls[index + 1]?.time ?? Infinity;
      const distance = Math.min(race.length, (index + 1) * lengthFor(race));
      const length = distance - index * lengthFor(race);
      const inside = marks.filter(mark => mark.time > lapStart && mark.time < wall.time);
      const breakout = inside.find(mark => mark.type === 'breakout');
      const strokes = inside.filter(mark => mark.type === 'stroke').sort(byTime);
      const approach = inside.filter(mark => mark.type === 'approach').sort(byTime).at(-1);
      const exit = marks.filter(mark => mark.type === 'exit' && mark.time > wall.time && mark.time < next).sort(byTime)[0];
      const breakoutSplit = breakout ? breakout.time - lapStart : null;
      const breakoutDistance = breakout?.distance ?? null;
      const lapTime = wall.time - lapStart;
      const crossing15 = crossings[wall.id];
      const validCrossing = crossing15 > lapStart && crossing15 < wall.time ? crossing15 : null;
      const split15 = validCrossing == null ? null : validCrossing - lapStart;
      const fifteen = unitFor(race) === 'yd' ? 15 / 0.9144 : 15;
      const underwaterMeasured = validCrossing != null && breakout != null && validCrossing <= breakout.time;
      const underwaterVelocity = underwaterMeasured ? fifteen / split15 : breakoutDistance != null && breakoutSplit > 0 ? breakoutDistance / breakoutSplit : null;
      return {
        lap: index + 1, distance, start: lapStart, end: wall.time, wallId: wall.id, elapsed: wall.time - start, lapTime,
        breakoutSplit, breakoutDistance, underwaterVelocity, underwaterMeasured,
        cycles: strokes.length || null,
        tempo: strokes.length > 1 ? (strokes.at(-1).time - strokes[0].time) / (strokes.length - 1) : null,
        distancePerCycle: breakoutDistance != null && strokes.length ? (length - breakoutDistance) / strokes.length : null,
        swimVelocity: breakoutDistance != null && breakoutSplit > 0 ? (length - breakoutDistance) / (lapTime - breakoutSplit) : null,
        turnTime: approach && (exit || wall.type === 'finish') ? (wall.type === 'finish' ? wall.time : exit.time) - approach.time : null,
        crossing15: validCrossing, split15
      };
    });
  }

  function seedResult(race) {
    const splits = race.official.splits;
    const marks = [{ id: 'start', type: 'start', time: 0 }];
    const crossings = {};
    const breakoutTimes = [4.8, 4.5, 4.7, 4.3];
    const breakoutDistances = [9.5, 8.9, 8.6, 8];
    const cycleCounts = race.id === 'maya-recent' ? [15, 16, 19, 17] : [15, 16, 17, 16];
    const fifteenTimes = race.id === 'maya-recent' ? [8.0, 8.4, 9.3, 8.6] : [7.9, 8.3, 8.7, 8.1];
    splits.forEach((end, i) => {
      const begin = splits[i - 1] ?? 0;
      const at = n => begin + n * (end - begin);
      const id = `wall-${i + 1}`;
      const lapCycles = cycleCounts[i % 4];
      const breakout = Math.min(begin + breakoutTimes[i % 4], at(0.3));
      marks.push({ id: `breakout-${i + 1}`, type: 'breakout', time: breakout, distance: breakoutDistances[i % 4] });
      for (let n = 0; n < lapCycles; n += 1) {
        const time = breakout + (end - breakout) * (n + 1) / (lapCycles + 1);
        marks.push({ id: `stroke-${i + 1}-${n + 1}`, type: 'stroke', time });
      }
      marks.push({ id, type: i === splits.length - 1 ? 'finish' : 'turn', time: end });
      crossings[id] = Math.min(begin + fifteenTimes[i % 4], at(0.7));
    });
    const laps = deriveLaps(race, marks, crossings);
    return { start: 0, finish: splits.at(-1), marks, crossings, laps, mode: 'basic', notes: [], drawings: [] };
  }

  function seedAvailableResults() {
    for (const id of originalRaces) {
      const race = app.race(id);
      if (race && !app.result(id)) app.saveResult(id, seedResult(race));
    }
  }
  seedAvailableResults();
  app.on('settings', seedAvailableResults);

  root.classList.add('sc-timing');
  root.innerHTML = `
    <section class="sc-video-stage" aria-label="Race video">
      <div class="sc-picture" data-aspect="fit">
        <div class="sc-media-plane"><video playsinline preload="metadata" aria-label="Race footage"></video><svg class="sc-ink" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="Timed drawing surface"></svg></div>
      </div>
      <div class="sc-video-head">
        <button type="button" data-action="gallery" aria-label="Back to Gallery" class="sc-back">‹</button>
        <div class="sc-identity"><strong data-ref="title"></strong><small data-ref="metadata"></small></div>
        <div class="sc-mode" aria-label="Analysis mode"><button type="button" data-action="basic" aria-pressed="true">Basic</button><button type="button" data-action="pro" aria-pressed="false">Pro</button></div>
        <button type="button" data-action="finalize" class="sc-accent">Finalize</button>
      </div>
      <div class="sc-marks" aria-label="Race marks">${markTypes.map(type => `<button type="button" data-action="mark-${type}" class="sc-mark-${type}"><span aria-hidden="true">${{ turn: '↪', stroke: '∿', breakout: '↗', finish: '⚑' }[type]}</span>${labels[type]}</button>`).join('')}</div>
      <div class="sc-video-tools" aria-label="Video tools">
        <button type="button" data-action="settings"><span aria-hidden="true">▱</span> Setting</button>
        <button type="button" data-action="draw"><span aria-hidden="true">✎</span> Draw</button>
        <button type="button" data-action="notes"><span aria-hidden="true">●</span> Record</button>
        <button type="button" data-action="compare"><span aria-hidden="true">◧</span> Compare</button>
      </div>
      <button type="button" class="sc-start" data-action="start">⚑ Set Start</button>
      <p class="sc-media-error" role="status" hidden></p>
    </section>
    <section class="sc-transport" aria-label="Clip transport">
      <div class="sc-scrub-strip">
        <button type="button" class="sc-play" data-action="play" aria-label="Play">▶</button>
        <div class="sc-ruler"><div class="sc-ticks" aria-hidden="true"></div><div class="sc-marker-strip" aria-hidden="true"></div><input class="sc-scrub" data-focus="scrub" aria-label="Source video playhead" type="range" min="0" max="0" step="0.001" value="0"><span class="sc-needle" aria-hidden="true"></span></div>
        <div class="sc-time"><output data-ref="source" aria-label="Source time">0:00.00</output><small data-ref="elapsed"></small><small data-ref="reference"></small></div>
      </div>
      <div class="sc-transport-row">
        <label>Aspect <select data-focus="aspect" data-ref="aspect"><option value="fit">Fit</option><option value="fill">Fill</option><option value="zoom">Zoom</option></select></label>
        <label>Speed <select data-focus="speed" data-ref="speed">${rateOptions.map(rate => `<option value="${rate}">${rate}×</option>`).join('')}</select></label>
        <div class="sc-frames" aria-label="Frame step"><button type="button" data-action="previous" aria-label="Previous frame">◂│</button><button type="button" data-action="next" aria-label="Next frame">│▸</button></div>
        <button type="button" data-action="replay" aria-label="Smart Replay" aria-pressed="false">↺ Smart Replay</button>
        <form class="sc-seek-form" novalidate><label>Seek (s) <input type="number" step="any" min="0" data-ref="source-seconds" data-focus="source-seconds" aria-label="Source seconds"></label><button type="submit" data-focus="seek-exact">Go</button></form>
      </div>
    </section>
    <div class="sc-status" role="status" aria-live="polite"></div>
    <section class="sc-panel" data-ref="tool" aria-label="Video tool options" hidden></section>
    <section class="sc-results" aria-label="Lap Results" hidden>
      <header><div><strong>Lap Results</strong> <small data-ref="mode-title"></small></div><small data-ref="race-times"></small></header>
      <div class="sc-table-scroll" tabindex="0" data-focus="lap-table" aria-label="Lap measurements"><table></table></div>
      <footer class="sc-result-actions"><button class="sc-score" type="button" data-action="lesson" aria-label="Score and suggested videos"><span aria-hidden="true">↗</span> Score</button><div data-ref="lap-tools"></div><button type="button" data-action="save" class="sc-accent">Save</button></footer>
    </section>
    <section class="sc-mark-editor sc-panel" aria-label="Selected annotation">
      <div class="sc-annotation-row"><label>Annotation <select data-focus="annotation" data-ref="annotation"></select></label><div data-ref="mark-actions" hidden><button type="button" data-action="seek-mark">Go to mark</button><button type="button" data-action="update-mark">Update to playhead</button><button type="button" data-action="delete-mark">Delete</button></div><button type="button" data-action="undo" aria-label="Undo timing edit">↶ Undo</button></div>
      <div data-ref="mark-detail"></div>
    </section>
    <form class="sc-pace sc-panel" aria-label="Local 150 metre pace study" novalidate hidden>
      <div class="sc-pace-values"><strong>150 m · Even-pace study</strong><span data-ref="pace-readout"></span></div>
      <div class="sc-pace-controls"><label>Even plan <input type="text" inputmode="decimal" size="5" autocomplete="off" data-focus="pace" aria-describedby="sc-pace-unit sc-pace-error"></label><span id="sc-pace-unit">s / 50 m</span><button type="submit" data-focus="apply-pace">Apply</button><button type="button" data-action="cancel-pace">Cancel</button><button type="button" data-action="undo-pace" aria-label="Undo pace change">↶ Undo</button></div>
      <small id="sc-pace-error" role="alert" hidden>Enter 20.0–39.9 s, with at most one decimal place.</small>
    </form>`;

  const $ = selector => root.querySelector(selector);
  const ref = name => $(`[data-ref="${name}"]`);
  const button = action => $(`[data-action="${action}"]`);
  const video = $('video');
  const plane = $('.sc-media-plane');
  const ink = $('.sc-ink');
  const range = $('.sc-scrub');
  const paceForm = $('.sc-pace');
  const paceError = $('#sc-pace-error');
  const pace = $('[data-focus="pace"]');
  const play = button('play');
  const results = $('.sc-results');
  const timeline = $('.sc-marker-strip');
  const table = $('table');
  let race = null;
  let state;
  let position = 0;
  let pendingSeek = null;
  let lastFocus = '';
  let replay = null;
  let raf = 0;
  let activeInk = null;
  let drawnKey = null;
  let hasSavedResult = false;

  function persist() {
    if (!race) return;
    app.saveDraft(race.id, { ...state, clipId: race.clip.id, playhead: position, focus: lastFocus });
  }

  function status(message, warning = false) {
    const element = $('.sc-status');
    element.textContent = message;
    element.classList.toggle('sc-warning', warning);
  }

  function focusLast() {
    if (!lastFocus) return;
    const element = Array.from(root.querySelectorAll('[data-focus], [data-action]')).find(el => (el.dataset.focus ?? el.dataset.action) === lastFocus);
    if (element && !element.disabled && !element.closest('[hidden]')) element.focus({ preventScroll: true });
  }

  function revealPaceForm() {
    const form = paceForm.getBoundingClientRect();
    const view = root.getBoundingClientRect();
    if (form.bottom > view.bottom) root.scrollTop += form.bottom - view.bottom;
    else if (form.top < view.top) root.scrollTop += form.top - view.top;
  }

  function focusPace() {
    pace.focus({ preventScroll: true });
    revealPaceForm();
  }

  function initialize(next) {
    if (race) leave();
    race = next;
    const draft = app.draft(next.id);
    const stored = app.result(next.id);
    const saved = stored?.clipId === next.clip.id ? stored : null;
    hasSavedResult = Boolean(saved);
    state = {
      marks: draft.marks ?? saved?.marks ?? [], crossings: draft.crossings ?? saved?.crossings ?? {},
      drawings: draft.drawings ?? saved?.drawings ?? [], notes: draft.notes ?? saved?.notes ?? [], history: draft.history ?? [],
      lap: draft.lap ?? 1, selected: draft.selected ?? null, mode: draft.mode ?? saved?.mode ?? 'basic',
      finalized: draft.finalized ?? Boolean(saved), dirty: draft.dirty ?? false,
      pacePlan: draft.pacePlan ?? planDefault, paceHistory: draft.paceHistory ?? [], paceDraft: draft.paceDraft ?? null, paceInvalid: draft.paceInvalid ?? false,
      aspect: draft.aspect ?? 'fit', speed: draft.speed ?? 1,
      panel: draft.panel ?? '', inkColor: draft.inkColor ?? 'yellow', feedbackDraft: draft.feedbackDraft ?? '',
      breakoutDraft: draft.breakoutDraft ?? null
    };
    position = draft.playhead ?? 0;
    pendingSeek = position;
    lastFocus = typeof draft.focus === 'string' ? draft.focus : '';
    drawnKey = null;
    pace.value = state.paceDraft ?? state.pacePlan.toFixed(1);
    ref('title').textContent = next.title;
    const athlete = app.athletes().find(person => person.id === next.athleteId)?.name;
    ref('metadata').textContent = [athlete, `${next.length} ${unitFor(next)}`, next.stroke, next.pool, next.lane ? `Lane ${next.lane}` : ''].filter(Boolean).join(' · ');
    ref('reference').textContent = `${next.kind === 'Meet' ? 'Official' : 'Practice'} ${clock(next.official.finish, 1)}`;
    $('.sc-media-error').hidden = true;
    $('.sc-picture').dataset.aspect = state.aspect;
    ref('aspect').value = state.aspect;
    ref('speed').value = state.speed;
    if (next.clip.poster) video.poster = next.clip.poster;
    else video.removeAttribute('poster');
    if (next.clip.src) video.src = next.clip.src;
    else video.removeAttribute('src');
    video.load();
    if (!next.clip.src) showMediaError();
    $('[data-focus="source-seconds"]').value = seconds(position, 3);
    video.playbackRate = state.speed;
    range.max = String(duration());
    const start = state.marks.find(mark => mark.type === 'start');
    status(state.finalized ? '' : start
      ? `Start set at ${clock(start.time)} source. Continue marking or choose Finalize to check your marks.`
      : 'Find the starter’s strobe or first visible start, then set Start on that frame.');
    render();
    reflectPlayback();
    paintTime();
    requestAnimationFrame(() => {
      if (race !== next) return;
      focusLast();
      if (paceForm.contains(document.activeElement)) revealPaceForm();
      else if (root.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }

  function leave() {
    if (!race) return;
    stopReplay();
    if (!video.paused && pendingSeek == null) position = video.currentTime;
    video.pause();
    persist();
    cancelAnimationFrame(raf);
    race = null;
    activeInk = null;
  }

  function duration() {
    return Number.isFinite(video.duration) ? video.duration : Math.max(0, (race?.official.finish ?? 0) + 2, position);
  }

  function seek(time, options = {}) {
    if (!options.replaying) stopReplay();
    if (!options.playing) video.pause();
    position = Math.min(Math.max(0, time), duration());
    pendingSeek = position;
    if (video.readyState >= 1) {
      if (Math.abs(video.currentTime - position) > 0.0001) video.currentTime = position;
      else if (!video.seeking) pendingSeek = null;
    }
    paintTime();
    if (!options.replaying && !options.transient) persist();
  }

  function paintTime() {
    if (!race) return;
    const exact = ref('source-seconds');
    if (!exact.form.contains(document.activeElement)) exact.value = seconds(position, 3);
    const start = state.marks.find(mark => mark.type === 'start');
    range.value = String(position);
    range.setAttribute('aria-valuetext', clock(position));
    $('.sc-ruler').style.setProperty('--playhead', `${duration() ? position / duration() * 100 : 0}%`);
    ref('source').textContent = clock(position);
    ref('elapsed').textContent = start ? `Race ${clock(position - start.time)}` : 'Start not set';
    paintInk();
  }

  function playbackFrame() {
    if (!race || video.paused) return;
    if (pendingSeek == null) position = video.currentTime;
    if (replay && position >= replay.end - 0.008) {
      if (replay.passes > 1) {
        replay.passes -= 1;
        seek(replay.begin, { replaying: true, playing: true });
      } else {
        const end = replay.end;
        stopReplay();
        seek(end);
        status('Replay complete. Use the frame buttons to inspect the mark.');
        return;
      }
    }
    paintTime();
    raf = requestAnimationFrame(playbackFrame);
  }

  function reflectPlayback() {
    play.textContent = video.paused ? '▶' : '❚❚';
    play.setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
  }

  function playMedia() {
    video.play().catch(error => {
      if (!race || error.name === 'AbortError') return;
      stopReplay();
      status('This clip could not play. Reopen its source from Gallery or import a supported video.', true);
    });
  }

  function stopReplay() {
    if (!replay) return;
    replay = null;
    button('replay').setAttribute('aria-pressed', 'false');
  }

  function smartReplay() {
    if (replay) { stopReplay(); video.pause(); return; }
    if (!video.readyState || !duration()) return status('Wait for the source video before replaying.', true);
    const selected = state.marks.find(mark => mark.id === state.selected);
    const anchor = selected?.time ?? position;
    const lap = deriveLaps(race, state.marks, state.crossings).find(row => anchor >= row.start && anchor <= row.end);
    const lapBoundary = lap && selected && wallTypes.has(selected.type);
    const begin = Math.max(lapBoundary ? lap.start : 0, anchor - 3);
    const end = Math.min(duration(), anchor + 2);
    replay = { begin, end, passes: 2 };
    button('replay').setAttribute('aria-pressed', 'true');
    seek(begin, { replaying: true, playing: true });
    status(`Local Smart Replay · ${clock(begin)}–${clock(end)} · two passes`);
    playMedia();
  }

  function change(patch, message) {
    if (patch.marks && patch.marks !== state.marks) patch.marks.sort(byTime);
    const previous = { dirty: state.dirty };
    for (const field of Object.keys(patch)) previous[field] = state[field];
    state = { ...state, ...patch, dirty: true, history: [...state.history.slice(-29), previous] };
    persist();
    render();
    status(message);
  }

  function validate() {
    const marks = state.marks;
    const start = marks.find(mark => mark.type === 'start');
    if (!start) return 'Set the start on the starter’s strobe before finalizing.';
    const walls = allWalls(marks);
    const finish = walls.find(mark => mark.type === 'finish');
    const turns = walls.filter(mark => mark.type === 'turn');
    const expected = countFor(race) - 1;
    if (!finish || turns.length !== expected) return `Mark ${expected} ${expected === 1 ? 'turn' : 'turns'} and one finish. Found ${turns.length} ${turns.length === 1 ? 'turn' : 'turns'}${finish ? ' and a finish' : ', no finish'}.`;
    if (walls.at(-1) !== finish || walls.some((mark, i) => mark.time <= (walls[i - 1]?.time ?? start.time))) return 'Start, turns and finish must occupy separate frames in race order.';
    if (marks.some(mark => !wallTypes.has(mark.type) && mark.type !== 'start' && (mark.time <= start.time || mark.time >= finish.time))) return 'Move or delete annotations outside the race start and finish.';
    let previous = start.time;
    for (const wall of walls) {
      const lap = marks.filter(mark => mark.time > previous && mark.time < wall.time);
      const breakouts = lap.filter(mark => mark.type === 'breakout');
      const length = Math.min(lengthFor(race), race.length - walls.indexOf(wall) * lengthFor(race));
      if (breakouts.length > 1) return 'Keep one breakout per length. Move or delete the duplicate annotation.';
      if (breakouts[0]?.distance >= length) return 'Breakout distance must be shorter than its length.';
      if (breakouts[0] && lap.some(mark => mark.type === 'stroke' && mark.time < breakouts[0].time)) return 'A breakout must precede surface stroke cycles on the same length.';
      previous = wall.time;
    }
    if (marks.some(mark => !wallTypes.has(mark.type) && mark.type !== 'start' && walls.some(wall => wall.time === mark.time))) return 'Move annotations off wall-touch frames so each belongs to a length.';
    if (deriveLaps(race, marks, state.crossings).some(lap => state.crossings[lap.wallId] != null && lap.crossing15 == null)) return 'A saved 15 m crossing is now outside its length. Correct it in Pro Data or clear that crossing.';
    return '';
  }

  function stamp(type) {
    if (!video.readyState) return status('Wait for the source video before placing annotations.', true);
    if (!video.paused && !video.seeking) position = video.currentTime;
    const existing = state.marks.find(mark => mark.type === type);
    const start = state.marks.find(mark => mark.type === 'start');
    if (type !== 'start' && (!start || position <= start.time)) return status('Place that annotation after the synchronized start.', true);
    if (type !== 'start' && type !== 'finish' && state.marks.some(mark => mark.type === 'finish' && mark.time <= position)) return status('Select a frame before Finish to add this mark.', true);
    const mark = (type === 'start' || type === 'finish') && existing ? { ...existing, time: position } : { id: key(), type, time: position };
    if (state.marks.some(other => other.id !== mark.id && other.type === mark.type && Math.abs(other.time - mark.time) < 0.001)) return status('That annotation already exists on this frame.', true);
    change({ marks: [...state.marks.filter(other => other.id !== mark.id), mark], selected: mark.id }, `${labels[type]} · ${clock(position)} source${type === 'start' ? ' · race clock set to zero' : ''}`);
    paintTime();
  }

  function updateSelected() {
    const mark = state.marks.find(item => item.id === state.selected);
    if (!mark || !video.readyState) return;
    if (!video.paused && !video.seeking) position = video.currentTime;
    if (state.marks.some(other => other.id !== mark.id && other.type === mark.type && Math.abs(other.time - position) < 0.001)) return status('That annotation already exists on this frame.', true);
    change({ marks: state.marks.map(item => item.id === mark.id ? { ...item, time: position } : item) }, `${labels[mark.type]} moved to ${clock(position)} source.`);
    paintTime();
  }

  function deleteSelected() {
    const mark = state.marks.find(item => item.id === state.selected);
    if (!mark) return;
    const crossings = { ...state.crossings };
    delete crossings[mark.id];
    if (state.breakoutDraft?.id === mark.id) state.breakoutDraft = null;
    change({ marks: state.marks.filter(item => item.id !== mark.id), crossings, selected: null }, `${labels[mark.type]} deleted. Undo restores only that edit.`);
    ref('annotation').focus({ preventScroll: true });
    paintTime();
  }

  function undo() {
    const previous = state.history.at(-1);
    if (!previous) return;
    state = { ...state, ...previous, history: state.history.slice(0, -1) };
    persist();
    render();
    paintTime();
    status('Timing edit undone. The video playhead did not move.');
  }

  function updateCrossing(clear = false) {
    const lap = deriveLaps(race, state.marks, state.crossings).find(row => row.lap === state.lap);
    if (!lap) return;
    if (!clear && !(position > lap.start && position < lap.end)) return status(`Scrub between the walls of Lap ${state.lap}, with the swimmer’s head at 15 m.`, true);
    const crossings = { ...state.crossings };
    if (clear) delete crossings[lap.wallId];
    else crossings[lap.wallId] = position;
    change({ crossings }, clear ? `Lap ${lap.lap} 15 m crossing cleared.` : `Lap ${lap.lap} 15 m crossing · ${seconds(position - lap.start)} s after the wall.`);
    if (clear) button('crossing').focus({ preventScroll: true });
  }

  function revealResults(commit) {
    const error = validate();
    if (error) return status(error, true);
    const laps = deriveLaps(race, state.marks, state.crossings);
    state.finalized = true;
    if (commit) {
      const data = { clipId: race.clip.id, start: laps[0].start, finish: laps.at(-1).end, marks: state.marks, crossings: state.crossings, laps, mode: state.mode, notes: state.notes, drawings: state.drawings, savedAt: new Date().toISOString() };
      if (!app.saveResult(race.id, data)) return status('This clip is no longer active. Reopen it from Gallery before saving.', true);
      hasSavedResult = true;
      state.history = state.history.map(entry => ({ ...entry, dirty: true }));
      state.dirty = false;
    }
    persist();
    render();
    status(commit ? 'Analysis saved. The official time is unchanged.' : 'Lap Results ready. Inspect the lengths and Save to update Gallery.');
    if (!commit) {
      button('save').focus({ preventScroll: true });
      results.scrollIntoView({ block: 'nearest' });
    }
  }

  function renderMarks() {
    const marks = [...state.marks].sort(byTime);
    const start = marks.find(mark => mark.type === 'start');
    const selected = marks.find(mark => mark.id === state.selected);
    const walls = allWalls(marks);
    const percent = value => Math.min(100, value / (duration() || 1) * 100);
    timeline.innerHTML = marks.map(mark => `<i class="sc-tick-${mark.type}${mark.id === state.selected ? ' sc-selected' : ''}" style="left:${percent(mark.time)}%"></i>`).join('');
    $('.sc-ticks').innerHTML = Array.from({ length: 9 }, (_, i) => `<span>${clock(duration() * i / 8, 0)}</span>`).join('');
    button('start').textContent = start ? `⚑ Start ${clock(start.time)}` : '⚑ Set Start';
    button('start').setAttribute('aria-label', start ? 'Resync Start at playhead' : 'Set Start');
    button('undo').disabled = !state.history.length;
    ref('annotation').innerHTML = `<option value="">${marks.length ? 'Choose a mark' : 'No marks yet'}</option>` + marks.map(mark => {
      const i = walls.indexOf(mark);
      const lap = i >= 0 ? ` · Lap ${i + 1}` : '';
      return `<option value="${esc(mark.id)}">${labels[mark.type]}${lap} · ${clock(mark.time)}</option>`;
    }).join('');
    ref('annotation').value = state.selected ?? '';
    ref('mark-actions').hidden = !selected;
    ref('mark-detail').innerHTML = selected?.type === 'breakout'
      ? `<form class="sc-breakout-form" novalidate><label>Breakout distance <input type="number" step="0.1" min="0" max="${lengthFor(race)}" value="${esc(state.breakoutDraft?.id === selected.id ? state.breakoutDraft.text : selected.distance)}" data-focus="breakout-distance"> ${unitFor(race)}</label><button type="submit" data-focus="save-distance">Save distance</button></form>`
      : selected ? `<small>${labels[selected.type]} at ${clock(selected.time)} source${start ? ` · ${clock(selected.time - start.time)} race` : ''}</small>`
        : `<small>${/free|back/i.test(race.stroke) ? 'Tap when the same hand enters, once per cycle.' : 'Mark one hand entry per full stroke cycle.'}</small>`;
  }

  const columns = [
    ['breakoutSplit', 'Breakout Split', 's'], ['breakoutDistance', 'Breakout Distance', 'length'],
    ['underwaterVelocity', 'UW Velocity', 'velocity'], ['cycles', 'Cycles', 'cycles'], ['tempo', 'Tempo', 's/cycle'],
    ['distancePerCycle', 'DPC', 'dpc'], ['split15', '15M Split', 's'], ['swimVelocity', 'Swim Velocity', 'velocity'],
    ['turnTime', 'Turn/Finish Time', 's'], ['lapTime', 'Lap Time', 's']
  ];

  function labelWithDetail(label, detail) {
    const content = document.createDocumentFragment();
    const small = document.createElement('small');
    small.textContent = detail;
    content.append(label, small);
    return content;
  }

  function lapSelector(row) {
    const selector = document.createElement('button');
    selector.type = 'button';
    selector.dataset.action = 'lap';
    selector.dataset.focus = `lap-${row.lap}`;
    selector.dataset.lap = row.lap;
    selector.setAttribute('aria-pressed', String(row.lap === state.lap));
    selector.append(labelWithDetail(`${row.distance} ${unitFor(race)}`, `Lap ${row.lap}`));
    return selector;
  }

  function lapMeasurement(row, field) {
    const text = seconds(row[field], field === 'cycles' ? 0 : 2);
    const estimated = row[field] != null && (['distancePerCycle', 'swimVelocity'].includes(field) || (field === 'underwaterVelocity' && !row.underwaterMeasured));
    if (!estimated) return text;
    const content = document.createDocumentFragment();
    const mark = document.createElement('span');
    mark.title = 'Estimated from the marked breakout distance and elapsed time';
    mark.setAttribute('aria-label', 'Estimated');
    mark.textContent = '≈';
    content.append(mark, text);
    return content;
  }

  function renderResults() {
    results.hidden = !state.finalized;
    paceForm.hidden = !(state.finalized && race.id === 'maya-baseline' && state.lap === 3);
    if (!state.finalized) return;
    const laps = deriveLaps(race, state.marks, state.crossings);
    const units = { length: unitFor(race), velocity: `${unitFor(race)}/s`, dpc: `${unitFor(race)}/cycle` };
    const fields = columns.filter(([field]) => state.mode === 'pro' || field !== 'split15');
    ref('mode-title').textContent = state.mode === 'pro' ? 'Pro Data' : 'Basic Data';
    const finish = state.marks.find(mark => mark.type === 'finish');
    const start = state.marks.find(mark => mark.type === 'start');
    ref('race-times').textContent = `${race.kind === 'Meet' ? 'Official' : 'Practice'} ${clock(race.official.finish, 1)} · Analysis ${clock(start && finish ? finish.time - start.time : null, 1)}${state.dirty ? ' · Unsaved changes' : ''}`;
    const { body, createRow } = HID.records.recordTable(table, [
      { title: 'Lap', rowHeader: true, render: lapSelector },
      ...fields.map(([field, label, unit]) => ({
        title: labelWithDetail(label, units[unit] ?? unit),
        render: row => lapMeasurement(row, field),
      })),
    ]);
    body.replaceChildren(...laps.map(lap => {
      const row = createRow(lap);
      if (lap.lap === state.lap) row.className = 'sc-active-lap';
      return row;
    }));
    const lap = laps.find(row => row.lap === state.lap);
    const hasCrossing = lap && state.crossings[lap.wallId] != null;
    ref('lap-tools').innerHTML = state.mode === 'pro' && lap ? `<span>Lap ${lap.lap} · ${lap.split15 == null ? '15 m not marked' : `${seconds(lap.split15)} s at 15 m`}</span><button type="button" data-action="seek-crossing">${lap.crossing15 == null ? 'Go to lap start' : 'Go to 15 m'}</button><button type="button" data-action="crossing" title="Seek to the frame where the swimmer’s head reaches 15 metres from the starting wall, even in a yards pool.">Update Lap ${lap.lap}’s 15M Value</button>${hasCrossing ? '<button type="button" data-action="clear-crossing">Clear 15 m</button>' : ''}` : '';
    button('lesson').disabled = !hasSavedResult || !lap;
    renderPace(lap);
  }

  function renderPace(lap) {
    if (paceForm.hidden || !lap) return;
    const difference = value => {
      const rounded = Math.round(value * 10) / 10;
      return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(1)} s`;
    };
    ref('pace-readout').textContent = `Elapsed ${seconds(lap.elapsed, 1)} s · Section ${seconds(lap.lapTime, 1)} s · vs ${state.pacePlan.toFixed(1)}: section ${difference(lap.lapTime - state.pacePlan)}, elapsed ${difference(lap.elapsed - lap.lap * state.pacePlan)}`;
    pace.setAttribute('aria-invalid', String(state.paceInvalid));
    paceError.hidden = !state.paceInvalid;
    button('undo-pace').disabled = !state.paceHistory.length;
  }

  function paceCommand(action) {
    if (action === 'apply') {
      const text = pace.value.trim().replace(',', '.');
      const value = Number(text);
      if (!/^\d{2}(\.\d)?$/.test(text) || value < 20 || value > 39.9) {
        state.paceInvalid = true;
        state.paceDraft = pace.value;
        renderResults();
        focusPace();
        persist();
        return;
      }
      if (value !== state.pacePlan) {
        state.paceHistory = [...state.paceHistory.slice(-29), state.pacePlan];
        state.pacePlan = value;
      }
    }
    if (action === 'undo') {
      const previous = state.paceHistory.at(-1);
      if (previous == null) return;
      state.pacePlan = previous;
      state.paceHistory = state.paceHistory.slice(0, -1);
    }
    state.paceDraft = null;
    state.paceInvalid = false;
    pace.value = state.pacePlan.toFixed(1);
    status(action === 'apply' ? 'Study plan applied. Official time is unchanged.' : action === 'undo' ? 'Previous study plan restored.' : 'Study draft canceled.');
    renderResults();
    focusPace();
    persist();
  }

  function feedbackList(field) {
    const isDrawing = field === 'drawings';
    const name = isDrawing ? 'Drawing' : 'Frame note';
    return state[field].length ? `<ol class="sc-notes" aria-label="${name}s">${state[field].map(item => {
      const time = clock(item.time);
      const id = esc(item.id);
      const data = `data-feedback="${field}" data-item="${id}"`;
      return `<li><button type="button" data-action="feedback-seek" data-focus="feedback-${id}" ${data} aria-label="Go to ${name.toLowerCase()} at ${time}">${time}</button><span>${isDrawing ? `Drawing · ${item.color}` : esc(item.text)}</span><button type="button" data-action="feedback-delete" data-focus="delete-${id}" ${data} aria-label="Delete ${name.toLowerCase()} at ${time}">×</button></li>`;
    }).join('')}</ol>` : '';
  }

  function renderTool() {
    const tool = ref('tool');
    tool.hidden = !state.panel;
    ink.classList.toggle('sc-drawing', state.panel === 'draw');
    for (const action of ['settings', 'draw', 'notes']) button(action).setAttribute('aria-pressed', String(state.panel === action));
    if (state.panel === 'settings') {
      tool.innerHTML = `<header><strong>Timing Settings</strong><button type="button" data-action="close-tool">Done</button></header><p>Fit shows the full frame; Fill crops the edges; Zoom helps reveal the starter’s strobe. Bundled clips use 15 fps. Local imports step by 1/15 s because browsers do not expose source frame rate reliably.${originalRaces.includes(race.id) ? ' The original study footage includes sample annotations for practice, separate from the official time.' : ''}</p><div class="sc-tool-buttons"><button type="button" data-action="mark-approach">Mark flags in</button><button type="button" data-action="mark-exit">Mark flags out</button></div><small>Flags in → wall → flags out measures a turn. At the finish, flags in → touch measures the finish. Without those observations, that column stays empty.</small>`;
    } else if (state.panel === 'draw' || state.panel === 'notes') {
      const drawing = state.panel === 'draw';
      const palette = drawing ? `<div class="sc-tool-buttons" aria-label="Drawing color">${Object.keys(colors).map(color => `<button type="button" data-action="ink-${color}" aria-pressed="${state.inkColor === color}"><span style="--swatch:${colors[color]}" aria-hidden="true">●</span> ${color[0].toUpperCase() + color.slice(1)}</button>`).join('')}</div>` : '';
      const description = drawing
        ? 'Pause and draw on the video. Each line reappears at its source time, or attach a frame note without drawing.'
        : 'The browser study does not capture voiceover or record the annotated video. Leave timed feedback instead; it stays with this clip on this device.';
      tool.innerHTML = `<header><strong>${drawing ? 'Timed drawing' : 'Coaching feedback'}</strong><button type="button" data-action="close-tool">Done</button></header>
        <p>${description}</p>${palette}
        <form class="sc-feedback-form"><label>Frame note <textarea rows="2" maxlength="480" data-focus="feedback">${esc(state.feedbackDraft)}</textarea></label><button type="submit" data-focus="save-feedback">Save timed note</button></form>
        ${drawing ? feedbackList('drawings') : ''}${feedbackList('notes')}`;
    }
  }

  function render() {
    const focused = root.contains(document.activeElement);
    for (const mode of ['basic', 'pro']) button(mode).setAttribute('aria-pressed', String(state.mode === mode));
    button('finalize').hidden = state.finalized;
    button('compare').disabled = !hasSavedResult;
    button('compare').title = state.dirty ? 'Compare uses the last saved lap measurements.' : '';
    button('lesson').title = state.dirty ? 'Suggested videos use the last saved lap measurements.' : '';
    renderMarks();
    renderResults();
    renderTool();
    if (focused && !root.contains(document.activeElement)) focusLast();
  }

  function fitPlane() {
    if (!video.videoWidth || !video.videoHeight) return;
    const box = $('.sc-picture');
    const sourceRatio = video.videoWidth / video.videoHeight;
    const boxRatio = box.clientWidth / box.clientHeight;
    const cover = state.aspect !== 'fit';
    const wide = cover ? sourceRatio > boxRatio : sourceRatio < boxRatio;
    const scale = state.aspect === 'zoom' ? 1.4 : 1;
    plane.style.width = `${(wide ? box.clientHeight * sourceRatio : box.clientWidth) * scale}px`;
    plane.style.height = `${(wide ? box.clientHeight : box.clientWidth / sourceRatio) * scale}px`;
  }

  function paintInk() {
    const visible = state.drawings.filter(line => Math.abs(line.time - position) <= 0.65);
    const signature = visible.map(line => line.id).join(',');
    if (!activeInk && signature === drawnKey) return;
    drawnKey = activeInk ? null : signature;
    const lines = activeInk ? [...visible, activeInk] : visible;
    ink.innerHTML = lines.map(line => `<polyline points="${line.points.map(point => point.join(',')).join(' ')}" stroke="${colors[line.color]}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join('');
  }

  function point(event) {
    const bounds = ink.getBoundingClientRect();
    return [Math.round((event.clientX - bounds.left) / bounds.width * 1000), Math.round((event.clientY - bounds.top) / bounds.height * 1000)].map(value => Math.max(0, Math.min(1000, value)));
  }

  ink.addEventListener('pointerdown', event => {
    if (state.panel !== 'draw' || !video.readyState || !event.isPrimary || event.button !== 0) return;
    stopReplay();
    video.pause();
    ink.setPointerCapture(event.pointerId);
    activeInk = { id: key(), pointerId: event.pointerId, time: position, color: state.inkColor, points: [point(event)] };
  });
  ink.addEventListener('pointermove', event => {
    if (activeInk?.pointerId !== event.pointerId || activeInk.points.length >= 240) return;
    activeInk.points.push(point(event));
    paintInk();
  });
  ink.addEventListener('pointerup', event => {
    if (activeInk?.pointerId !== event.pointerId) return;
    const { id, time, color, points } = activeInk;
    activeInk = null;
    if (points.length > 1) change({ drawings: [...state.drawings, { id, time, color, points }] }, `Drawing saved at ${clock(time)} source.`);
    paintInk();
  });
  ink.addEventListener('pointercancel', () => { activeInk = null; if (race) paintInk(); });
  new ResizeObserver(() => { if (race) fitPlane(); }).observe($('.sc-picture'));

  video.addEventListener('loadedmetadata', () => {
    if (!race) return;
    range.max = String(duration());
    fitPlane();
    seek(pendingSeek ?? position, { transient: true });
    render();
  });
  video.addEventListener('seeked', () => {
    if (!race) return;
    pendingSeek = null;
    position = video.currentTime;
    paintTime();
  });
  video.addEventListener('play', () => {
    reflectPlayback();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(playbackFrame);
  });
  video.addEventListener('pause', () => {
    reflectPlayback();
    cancelAnimationFrame(raf);
    if (race && pendingSeek == null) {
      position = video.currentTime;
      persist();
      paintTime();
    }
  });
  video.addEventListener('ended', () => {
    if (!race || !replay) return;
    if (replay.passes > 1) {
      replay.passes -= 1;
      seek(replay.begin, { replaying: true, playing: true });
      playMedia();
    } else {
      stopReplay();
      status('Replay complete.');
    }
  });
  function showMediaError() {
    const mediaError = $('.sc-media-error');
    mediaError.textContent = 'Video unavailable. Return to Gallery to reopen or choose a playable source.';
    mediaError.hidden = false;
  }
  video.addEventListener('error', () => { if (race) showMediaError(); });
  range.addEventListener('input', () => seek(Number(range.value), { transient: true }));
  range.addEventListener('change', persist);
  timeline.addEventListener('click', event => {
    if (!race || !duration()) return;
    const bounds = timeline.getBoundingClientRect();
    const offset = event.clientX - bounds.left;
    let closest = 7;
    let selected;
    for (const mark of state.marks) {
      const distance = Math.abs(mark.time / duration() * bounds.width - offset);
      if (distance < closest || (distance === closest && wallTypes.has(mark.type))) {
        closest = distance;
        selected = mark;
      }
    }
    if (selected) selectMark(selected.id);
    else seek(offset / bounds.width * duration());
    ref('annotation').focus({ preventScroll: true });
  });
  root.addEventListener('focusin', event => {
    if (!race || event.target === button('gallery')) return;
    lastFocus = event.target.dataset.focus ?? event.target.dataset.action ?? lastFocus;
  });
  function selectMark(id) {
    state.selected = id || null;
    const selected = state.marks.find(mark => mark.id === state.selected);
    if (selected) {
      const lap = deriveLaps(race, state.marks, state.crossings).find(row => selected.time >= row.start && selected.time <= row.end);
      if (lap) state.lap = lap.lap;
      seek(selected.time);
    } else persist();
    renderMarks();
    renderResults();
  }
  root.addEventListener('change', event => {
    if (!race) return;
    if (event.target === ref('annotation')) { selectMark(event.target.value); return; }
    if (event.target === ref('aspect')) {
      state.aspect = event.target.value;
      $('.sc-picture').dataset.aspect = state.aspect;
      fitPlane();
    }
    if (event.target === ref('speed')) {
      state.speed = Number(event.target.value);
      video.playbackRate = state.speed;
    }
    persist();
  });
  root.addEventListener('input', event => {
    if (!race) return;
    if (event.target.dataset.focus === 'feedback') state.feedbackDraft = event.target.value;
    else if (event.target.dataset.focus === 'breakout-distance') state.breakoutDraft = { id: state.selected, text: event.target.value };
    else if (event.target === pace) {
      state.paceDraft = pace.value;
      state.paceInvalid = false;
      pace.setAttribute('aria-invalid', 'false');
      paceError.hidden = true;
    }
  });
  root.addEventListener('submit', event => {
    if (!race) return;
    event.preventDefault();
    if (event.target === paceForm) paceCommand('apply');
    if (event.target.matches('.sc-seek-form')) {
      const input = $('[data-focus="source-seconds"]');
      const time = input.valueAsNumber;
      if (!Number.isFinite(time) || time < 0 || time > duration()) return status(`Enter a source time from 0 to ${seconds(duration(), 3)} s.`, true);
      seek(time);
      input.value = seconds(position, 3);
    }
    if (event.target.matches('.sc-breakout-form')) {
      const input = $('[data-focus="breakout-distance"]');
      const distance = input.value === '' ? null : Number(input.value);
      if (input.validity.badInput || (distance != null && !(distance > 0 && distance < lengthFor(race)))) return status('Enter a positive breakout distance shorter than a length, or clear the field.', true);
      state.breakoutDraft = null;
      change({ marks: state.marks.map(mark => mark.id === state.selected ? { ...mark, distance } : mark) }, distance == null ? 'Breakout distance cleared.' : 'Breakout distance updated.');
    }
    if (event.target.matches('.sc-feedback-form')) {
      const text = state.feedbackDraft.trim();
      if (!text) return status('Enter a frame note before saving.', true);
      state.feedbackDraft = '';
      change({ notes: [...state.notes, { id: key(), time: position, text }] }, `Frame note saved at ${clock(position)} source.`);
      $('[data-focus="feedback"]').focus({ preventScroll: true });
    }
  });
  root.addEventListener('keydown', event => {
    if (event.target === pace && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      paceCommand('cancel');
    }
  });
  root.addEventListener('click', event => {
    const control = event.target.closest('[data-action]');
    if (!race || !control) return;
    const action = control.dataset.action;
    if (action.startsWith('mark-')) return stamp(action.slice(5));
    if (action.startsWith('ink-')) {
      state.inkColor = action.slice(4);
      persist();
      renderTool();
      focusLast();
      return;
    }
    switch (action) {
      case 'gallery': app.go('gallery'); break;
      case 'compare': app.openCompare(race.id); break;
      case 'lesson': app.openLesson(race.id, state.lap - 1); break;
      case 'play': if (video.paused) playMedia(); else { stopReplay(); video.pause(); } break;
      case 'previous': case 'next': {
        const frameSeconds = 1 / (race.clip.fps || 15);
        const frame = position / frameSeconds;
        const next = action === 'next' ? Math.floor(frame + 0.01) + 1 : Math.ceil(frame - 0.01) - 1;
        seek(next * frameSeconds);
        break;
      }
      case 'replay': smartReplay(); break;
      case 'start': stamp('start'); break;
      case 'basic': case 'pro': state.mode = action; persist(); render(); break;
      case 'finalize': revealResults(false); break;
      case 'save': revealResults(true); break;
      case 'settings': case 'draw': case 'notes':
        state.panel = state.panel === action ? '' : action;
        persist();
        renderTool();
        break;
      case 'close-tool': {
        const previous = state.panel;
        state.panel = '';
        renderTool();
        button(previous).focus({ preventScroll: true });
        persist();
        break;
      }
      case 'lap': {
        const lap = deriveLaps(race, state.marks, state.crossings).find(row => row.lap === Number(control.dataset.lap));
        state.lap = lap.lap;
        lastFocus = `lap-${lap.lap}`;
        state.selected = lap.wallId;
        seek(lap.end);
        renderMarks();
        renderResults();
        focusLast();
        break;
      }
      case 'seek-mark': {
        const selected = state.marks.find(item => item.id === state.selected);
        if (selected) seek(selected.time);
        break;
      }
      case 'update-mark': updateSelected(); break;
      case 'delete-mark': deleteSelected(); break;
      case 'undo': undo(); break;
      case 'seek-crossing': {
        const lap = deriveLaps(race, state.marks, state.crossings).find(row => row.lap === state.lap);
        if (lap) seek(lap.crossing15 ?? lap.start);
        break;
      }
      case 'crossing': updateCrossing(); break;
      case 'clear-crossing': updateCrossing(true); break;
      case 'cancel-pace': paceCommand('cancel'); break;
      case 'undo-pace': paceCommand('undo'); break;
      case 'feedback-seek': {
        const item = state[control.dataset.feedback].find(entry => entry.id === control.dataset.item);
        seek(item.time);
        break;
      }
      case 'feedback-delete': {
        const field = control.dataset.feedback;
        const name = field === 'drawings' ? 'Drawing' : 'Frame note';
        change({ [field]: state[field].filter(item => item.id !== control.dataset.item) }, `${name} deleted. Undo restores it.`);
        paintInk();
        $('[data-focus="feedback"]').focus({ preventScroll: true });
        break;
      }
    }
  });

  app.on('leaveRace', leaving => { if (race && race.id === leaving?.id) leave(); });
  app.on('race', initialize);
  app.on('suspendMedia', stopReplay);
  const initial = app.activeRace();
  if (initial) initialize(initial);
})();
