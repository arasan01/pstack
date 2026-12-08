(() => {
  'use strict';

  const BAR = 16;
  const DIVISION = 240;
  const quantum = 1 / DIVISION;
  const params = {
    volume: { label: 'Volume', min: 0, max: 1, color: '#f2d34e' },
    pan: { label: 'Pan', min: -1, max: 1, color: '#86c46b' },
  };
  const modes = { off: 'Off', read: 'Read', touch: 'Touch', latch: 'Latch', write: 'Write' };
  const numbers = ['volume', 'pan'];
  const empty = [];
  const clients = new WeakMap();
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const precise = step => Math.round(step * DIVISION) / DIVISION;
  const limit = length => length > 0 ? precise(length - quantum) : 0;
  const html = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const findTrack = (project, id) => project.tracks.find(track => track.id === id);
  const modeOf = track => track.automationMode ?? 'read';
  const pointsOf = (owner, parameter) => owner.automation?.[parameter] ?? empty;

  function interpolate(points, tick, fallback) {
    if (!points.length) return fallback;
    if (tick <= points[0].tick) return points[0].value;
    if (tick >= points.at(-1).tick) return points.at(-1).value;
    let left = 0, right = points.length - 1;
    while (right - left > 1) {
      const mid = (left + right) >> 1;
      if (points[mid].tick <= tick) left = mid;
      else right = mid;
    }
    const a = points[left], b = points[right];
    return a.value + (b.value - a.value) * (tick - a.tick) / (b.tick - a.tick);
  }

  function activeRegion(project, track, step, parameter) {
    let result;
    for (const region of project.regions) {
      if (region.trackId !== track.id || region.muted || step < region.start || step >= region.start + region.length) continue;
      if (parameter && !pointsOf(region, parameter).length) continue;
      if (!result || region.start >= result.start) result = region;
    }
    return result;
  }

  function valueAt(project, track, parameter, step) {
    if (modeOf(track) === 'off') return track[parameter];
    const region = activeRegion(project, track, step, parameter);
    if (region) return interpolate(pointsOf(region, parameter), step - region.start, track[parameter]);
    return interpolate(pointsOf(track, parameter), step, track[parameter]);
  }

  function slice(table, offset, length) {
    const result = {};
    if (length <= 0) return result;
    for (const parameter of numbers) {
      const points = table[parameter];
      if (!points?.length) continue;
      const end = offset + length - quantum;
      const interior = points.filter(point => point.tick > offset && point.tick < end)
        .map(point => ({ tick: precise(point.tick - offset), value: point.value }));
      result[parameter] = [{ tick: 0, value: interpolate(points, offset) }, ...interior];
      if (end > offset) result[parameter].push({ tick: limit(length), value: interpolate(points, end) });
    }
    return result;
  }

  function store(owner, parameter, points) {
    if (points.length) (owner.automation ??= {})[parameter] = points;
    else if (owner.automation) {
      delete owner.automation[parameter];
      if (!Object.keys(owner.automation).length) delete owner.automation;
    }
  }

  function replacePoint(points, before, after) {
    const result = points.filter(point => point.tick !== before && point.tick !== after?.tick);
    if (after) result.push(after);
    return result.sort((a, b) => a.tick - b.tick);
  }

  function positionText(step) {
    const ticks = Math.round(step * DIVISION);
    const number = Math.floor(ticks / DIVISION);
    const fraction = ticks % DIVISION;
    return `${Math.floor(number / BAR) + 1}.${Math.floor(number % BAR / 4) + 1}.${number % 4 + 1}${fraction ? `.${fraction}` : ''}`;
  }

  function parsePosition(text) {
    const parts = /^(\d+)\.([1-4])\.([1-4])(?:\.(\d{1,3}))?$/.exec(text.trim());
    if (!parts || +parts[1] < 1 || +(parts[4] || 0) >= DIVISION) return NaN;
    return (+parts[1] - 1) * BAR + (+parts[2] - 1) * 4 + +parts[3] - 1 + +(parts[4] || 0) / DIVISION;
  }

  const db = gain => gain ? +(20 * Math.log10(gain)).toFixed(2) : null;
  const valueText = (parameter, value) => parameter === 'volume' ? (value ? `${db(value).toFixed(1)} dB` : '−∞ dB') : (value ? `${+(value * 100).toFixed(1)}` : '0');
  const fieldValue = (parameter, value) => parameter === 'volume' ? db(value) ?? '−∞' : +(value * 100).toFixed(2);
  function parseValue(parameter, text) {
    const raw = text.trim().replace(/^−/, '-');
    if (parameter === 'volume' && /^(?:-∞|-inf(?:inity)?)$/i.test(raw)) return 0;
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return NaN;
    const number = Number(raw);
    if (parameter === 'volume') return number >= -90 && number <= 0 ? 10 ** (number / 20) : NaN;
    return Math.abs(number) <= 100 ? number / 100 : NaN;
  }

  const visible = app => Boolean(clients.get(app)?.visible);
  function toggle(app) {
    const state = clients.get(app);
    state.visible = !state.visible;
    app.render();
  }

  function button(app) {
    return `<button type="button" data-ba="toggle" data-focus="automation" aria-label="${visible(app) ? 'Hide' : 'Show'} Automation" title="Show/Hide Automation (A)" aria-keyshortcuts="A" aria-pressed="${visible(app)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" aria-hidden="true"><path d="m5.7 17 5.2-4.7m3.2-2.2 4-3"/><circle cx="4" cy="18.5" r="1.9"/><circle cx="12.5" cy="11" r="1.9"/><circle cx="20" cy="5.7" r="1.9"/></svg></button>`;
  }

  function view(app, track) {
    const state = clients.get(app);
    let settings = state.views.get(track.id);
    if (!settings) state.views.set(track.id, settings = { scope: 'track', parameter: 'volume' });
    return settings;
  }

  function scopeButton(app, track) {
    if (!visible(app)) return '';
    const isTrack = view(app, track).scope === 'track';
    const title = isTrack ? 'Track Automation' : 'Region Automation';
    const next = isTrack ? 'Region' : 'Track';
    return `<button type="button" class="ba-scope" data-ba="scope" data-focus="ba-scope-${html(track.id)}" title="${title} · Switch to ${next} Automation" aria-label="${title}, ${html(track.name)} · Switch scope">${isTrack ? 'Trk' : 'Rgn'}</button>`;
  }

  function controls(app, track) {
    if (!visible(app)) return '';
    const { parameter } = view(app, track);
    const mode = modeOf(track);
    const id = html(track.id), name = html(track.name);
    const data = numbers.some(key => pointsOf(track, key).length) || app.project.regions.some(region => region.trackId === track.id && numbers.some(key => pointsOf(region, key).length));
    const options = (choices, selected) => Object.entries(choices).map(([key, label]) => `<option value="${key}"${key === selected ? ' selected' : ''}>${label}</option>`).join('');
    const step = app.audio.songPosition();
    return `<div class="ba-controls" style="--ba-color:${params[parameter].color}">
      <select data-ba="mode" class="ba-mode" data-mode="${mode}"${data ? ' data-has-automation' : ''} data-focus="ba-mode-${id}" aria-label="${name} Automation Mode" title="Automation Mode">${options(modes, mode)}</select>
      <select data-ba="parameter" class="ba-param" data-focus="ba-param-${id}" aria-label="${name} Automation Parameter" title="Automation Parameter">${options({ volume: 'Volume', pan: 'Pan' }, parameter)}</select>
      <output data-ba-value="${parameter}" aria-live="off">${valueText(parameter, monitorValue(app, track, parameter) ?? valueAt(app.project, track, parameter, step))}</output>
    </div>`;
  }

  const yAt = (parameter, value) => {
    const { min, max } = params[parameter];
    return 8 + 84 * (1 - (clamp(value, min, max) - min) / (max - min));
  };
  const baseValue = (app, track, region, parameter) => region ? interpolate(pointsOf(track, parameter), region.start, track[parameter]) : track[parameter];

  function curvePath(points, parameter, length, fallback) {
    const y = point => yAt(parameter, point.value);
    if (!points.length) return `M0 ${yAt(parameter, fallback)}H${length}`;
    let path = `M0 ${y(points[0])}`;
    for (const point of points) path += `L${point.tick} ${y(point)}`;
    return `${path}H${length}`;
  }

  function envelope(app, track, region, parameter, tool) {
    const owner = region ?? track;
    const from = region?.start ?? 0, length = region?.length ?? app.project.bars * BAR;
    const points = pointsOf(owner, parameter);
    const focus = `ba-${region ? 'region' : 'track'}-${owner.id}-${parameter}`;
    const name = html(`${owner.name} ${params[parameter].label} ${region ? 'Region' : 'Track'} Automation`);
    const path = curvePath(points, parameter, length, baseValue(app, track, region, parameter));
    return `<div class="ba-envelope${region ? ' ba-region' : ''}${modeOf(track) === 'off' ? ' is-off' : ''}" data-ba="graph" data-owner="${html(owner.id)}" data-scope="${region ? 'region' : 'track'}" data-parameter="${parameter}" data-tool="${html(tool ?? 'Pointer')}" data-focus="${html(focus)}" role="group" aria-label="${name}" tabindex="0" title="${name} · Enter adds or edits at playhead" style="--ba-start:${from};--ba-length:${length};--ba-color:${params[parameter].color}">
      <svg viewBox="0 0 ${length} 100" preserveAspectRatio="none" aria-hidden="true"><path class="ba-fill" d="${path}V100H0Z"/><path class="ba-line" d="${path}" vector-effect="non-scaling-stroke"/><path class="ba-writing" vector-effect="non-scaling-stroke"/></svg>
      ${points.filter(point => point.tick < length).map(point => {
        const label = html(`${params[parameter].label} point, ${positionText(from + point.tick)}, ${valueText(parameter, point.value)}`);
        return `<button type="button" class="ba-point" data-ba="point" data-tick="${point.tick}" data-focus="${html(focus)}-${point.tick}" style="--ba-x:${point.tick / length * 100}%;--ba-y:${yAt(parameter, point.value)}%" title="${label}" aria-label="${label}"></button>`;
      }).join('')}</div>`;
  }

  function lane(app, track, { regions, tool } = {}) {
    if (!visible(app)) return '';
    const { scope, parameter } = view(app, track);
    if (scope === 'track') return envelope(app, track, null, parameter, tool);
    return (regions ?? app.project.regions.filter(region => region.trackId === track.id)).map(region => envelope(app, track, region, parameter, tool)).join('');
  }

  function ownerOf(project, scope, id) {
    return scope === 'track' ? findTrack(project, id) : project.regions.find(region => region.id === id);
  }

  function graphData(app, graph) {
    const { scope, owner: id, parameter, tool } = graph.dataset;
    const owner = ownerOf(app.project, scope, id);
    if (!owner) return null;
    const track = scope === 'track' ? owner : findTrack(app.project, owner.trackId);
    if (!track) return null;
    return { graph, scope, id, tool, owner, track, parameter, points: pointsOf(owner, parameter), from: scope === 'track' ? 0 : owner.start, length: scope === 'track' ? app.project.bars * BAR : owner.length };
  }

  function restoreFocus(data, tick) {
    const id = data.graph.dataset.focus;
    const point = tick == null ? '' : `-${tick}`;
    (document.querySelector(`[data-focus="${CSS.escape(id + point)}"]`) || document.querySelector(`[data-focus="${CSS.escape(id)}"]`))?.focus({ preventScroll: true });
  }

  function editPoint(app, data, before, after, label) {
    if (app.project !== clients.get(app).project || (!after && before == null)) return;
    app.edit(label, project => {
      const owner = ownerOf(project, data.scope, data.id);
      if (owner) store(owner, data.parameter, replacePoint(pointsOf(owner, data.parameter), before, after));
    });
    restoreFocus(data, after?.tick);
  }

  function exact(app, data, point, before = point.tick) {
    const { parameter, from, length } = data;
    const currentProject = app.project;
    const dialog = document.createElement('dialog');
    dialog.className = 'ba-exact';
    dialog.setAttribute('aria-labelledby', 'ba-exact-title');
    dialog.innerHTML = `<form method="dialog"><h2 id="ba-exact-title">${before == null ? 'Add' : 'Edit'} Automation Point</h2><p>${html(data.owner.name)} · ${data.scope === 'track' ? 'Track' : 'Region'} Automation</p>
      <label>Position <input name="position" type="text" value="${positionText(from + point.tick)}" aria-describedby="ba-exact-position" required autofocus></label><small id="ba-exact-position">Bar.Beat.Division[.Tick]</small>
      <label>${parameter === 'volume' ? 'Volume (dB)' : 'Pan (−100 to +100)'} <input name="value" type="text" value="${fieldValue(parameter, point.value)}" required></label>
      <div class="ba-exact-actions"><button type="button" data-ba-cancel>Cancel</button><button type="submit">${before == null ? 'Add Point' : 'Apply'}</button></div></form>`;
    const form = dialog.querySelector('form');
    const position = form.elements.namedItem('position');
    const value = form.elements.namedItem('value');
    form.addEventListener('input', event => event.target.setCustomValidity(''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const tick = precise(parsePosition(position.value) - from);
      if (!Number.isFinite(tick) || tick < 0 || tick > limit(length)) {
        position.setCustomValidity(`Enter a position from ${positionText(from)} to ${positionText(from + limit(length))}.`);
        position.reportValidity();
        return;
      }
      const level = parseValue(parameter, value.value);
      if (!Number.isFinite(level)) {
        value.setCustomValidity(parameter === 'volume' ? 'Enter −∞ or a number from −90 to 0 dB.' : 'Enter a number from −100 to +100.');
        value.reportValidity();
        return;
      }
      dialog.close('apply');
      if (app.project === currentProject) editPoint(app, data, before, { tick, value: value.value === String(fieldValue(parameter, point.value)) ? point.value : level }, before == null ? 'Add Automation Point' : 'Edit Automation Point');
    });
    dialog.querySelector('[data-ba-cancel]').onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (dialog.returnValue !== 'apply') restoreFocus(data, before);
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    position.select();
  }

  function pointAtPlayhead(app, data) {
    const tick = clamp(precise(app.audio.songPosition() - data.from), 0, limit(data.length));
    const existing = data.points.find(point => point.tick === tick);
    exact(app, data, existing ?? { tick, value: interpolate(data.points, tick, baseValue(app, data.track, data.scope === 'region' ? data.owner : null, data.parameter)) }, existing?.tick ?? null);
  }

  function coords(data, event) {
    const box = data.graph.getBoundingClientRect();
    const { min, max } = params[data.parameter];
    const tick = (event.clientX - box.left) / box.width * data.length;
    const fraction = 1 - clamp(((event.clientY - box.top) / box.height * 100 - 8) / 84, 0, 1);
    return { tick: clamp(event.altKey ? precise(tick) : Math.round(tick), 0, limit(data.length)), value: +((max - min) * fraction + min).toFixed(4) };
  }

  function graphValue(app, data, tick) {
    return interpolate(data.points, tick, baseValue(app, data.track, data.scope === 'region' ? data.owner : null, data.parameter));
  }

  function startGesture(app, event, graph) {
    const data = graphData(app, graph);
    if (!data || event.button !== 0 || event.ctrlKey) return;
    const button = event.target.closest('.ba-point');
    const point = button && data.points.find(item => item.tick === +button.dataset.tick);
    const pencil = !point && (data.tool === 'Pencil' || event.metaKey);
    const state = clients.get(app);
    const next = coords(data, event);
    const datum = graphValue(app, data, next.tick);
    const curveY = graph.getBoundingClientRect().top + graph.clientHeight * yAt(data.parameter, datum) / 100;
    if (!point && !pencil && data.points.length && Math.abs(curveY - event.clientY) > 8) {
      graph.focus({ preventScroll: true });
      return;
    }
    event.preventDefault();
    const oldCurve = graph.querySelector('.ba-line').getAttribute('d');
    const capture = button || graph;
    capture.focus({ preventScroll: true });
    capture.setPointerCapture(event.pointerId);
    state.gesture = { data, point, button, capture, pencil, oldCurve, pointer: event.pointerId, x: event.clientX, y: event.clientY, draft: point ?? (pencil ? next : { tick: data.points.length ? next.tick : 0, value: datum }), stroke: pencil ? new Map([[next.tick, next]]) : null };
  }

  function paintGesture(gesture, path, point) {
    const { graph, parameter, length } = gesture.data;
    graph.querySelector('.ba-line').setAttribute('d', path);
    graph.querySelector('.ba-fill').setAttribute('d', path + 'V100H0Z');
    if (gesture.button) {
      gesture.button.style.setProperty('--ba-x', `${point.tick / length * 100}%`);
      gesture.button.style.setProperty('--ba-y', `${yAt(parameter, point.value)}%`);
    }
  }

  function moveGesture(app, event) {
    const gesture = clients.get(app).gesture;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    if (!gesture.moved && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 2) return;
    gesture.moved = true;
    event.stopPropagation();
    const { data } = gesture;
    const point = gesture.draft = coords(data, event);
    if (gesture.pencil) gesture.stroke.set(point.tick, point);
    const points = gesture.pencil ? mergeStroke(data.points, gesture.stroke) : replacePoint(data.points, gesture.point?.tick, point);
    paintGesture(gesture, curvePath(points, data.parameter, data.length, data.track[data.parameter]), point);
  }

  function mergeStroke(points, stroke) {
    const ticks = Array.from(stroke.keys());
    const start = Math.min(...ticks), end = Math.max(...ticks);
    return [...points.filter(point => point.tick < start || point.tick > end), ...stroke.values()].sort((a, b) => a.tick - b.tick);
  }

  function finishGesture(app, event, commit) {
    const state = clients.get(app);
    const gesture = state.gesture;
    if (!gesture || (event?.pointerId != null && event.pointerId !== gesture.pointer)) return;
    state.gesture = null;
    event?.stopPropagation();
    const { data, point, draft, capture, pointer } = gesture;
    if (capture.hasPointerCapture(pointer)) capture.releasePointerCapture(pointer);
    if (!commit) {
      paintGesture(gesture, gesture.oldCurve, point);
      return;
    }
    if (gesture.pencil) {
      app.edit('Draw Automation', project => {
        const owner = ownerOf(project, data.scope, data.id);
        if (owner) store(owner, data.parameter, mergeStroke(pointsOf(owner, data.parameter), gesture.stroke));
      });
      restoreFocus(data, draft.tick);
    } else if (!point || gesture.moved) editPoint(app, data, point?.tick, draft, point ? 'Move Automation Point' : 'Add Automation Point');
  }

  function handleKey(event, app) {
    const state = clients.get(app);
    if (event.key === 'Escape' && state.gesture) {
      finishGesture(app, null, false);
      return true;
    }
    const graph = event.target.closest('.ba-envelope');
    if (!graph || event.metaKey || event.ctrlKey) return false;
    const pointButton = event.target.closest('.ba-point');
    const data = graphData(app, graph);
    if (!data) return false;
    if (!pointButton) {
      if (event.key === 'Enter') { pointAtPlayhead(app, data); return true; }
      return false;
    }
    const point = data.points.find(item => item.tick === +pointButton.dataset.tick);
    if (!point) return false;
    switch (event.key) {
      case 'Enter': case ' ': case 'ContextMenu': exact(app, data, point); return true;
      case 'Backspace': case 'Delete': editPoint(app, data, point.tick, null, 'Delete Automation Point'); return true;
      case 'ArrowLeft': case 'ArrowRight': {
        const amount = event.shiftKey ? 4 : event.altKey ? quantum : 1;
        const tick = clamp(precise(point.tick + (event.key === 'ArrowLeft' ? -amount : amount)), 0, limit(data.length));
        if (tick !== point.tick) editPoint(app, data, point.tick, { tick, value: point.value }, 'Move Automation Point');
        return true;
      }
      case 'ArrowUp': case 'ArrowDown': {
        const { min, max } = params[data.parameter];
        const value = clamp(+(point.value + (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? .1 : .01)).toFixed(4), min, max);
        if (value !== point.value) editPoint(app, data, point.tick, { tick: point.tick, value }, 'Edit Automation Point');
        return true;
      }
      default: return false;
    }
  }

  function key(event, app) {
    if (app.ui.main === 'live' || event.target.closest('input,select,textarea,[contenteditable=true]') || document.querySelector('dialog[open]')) return false;
    if (event.key.toLowerCase() !== 'a' || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return false;
    toggle(app);
    return true;
  }

  function passFor(state, track, parameter) {
    const id = `${track.id}/${parameter}`;
    let pass = state.passes.get(id);
    if (!pass) {
      pass = { trackId: track.id, parameter, value: undefined, writing: false, segments: [], current: null };
      state.passes.set(id, pass);
    }
    return pass;
  }

  function samplePass(app, track, pass, step, { terminal = false } = {}) {
    const state = clients.get(app);
    const scope = view(app, track).scope;
    const owner = scope === 'region' ? activeRegion(app.project, track, step) : track;
    if (!owner) { pass.current = null; return; }
    const length = scope === 'region' ? owner.length : app.project.bars * BAR;
    const time = clamp(Math.floor((step - (scope === 'region' ? owner.start : 0)) * 4) / 4, 0, limit(length));
    let segment = pass.current;
    if (!segment || segment.owner !== owner || time < segment.end || scope !== segment.scope) {
      segment = { owner, scope, length, start: time, end: time, points: new Map() };
      pass.current = segment;
      pass.segments.push(segment);
    }
    segment.end = time;
    const last = segment.points.get(segment.last);
    if (pass.value !== undefined && (terminal || last?.value !== pass.value)) {
      if (last && !terminal && segment.last < time - .25 && pass.stillAt != null && pass.stillAt > segment.last) {
        segment.points.set(pass.stillAt, { tick: pass.stillAt, value: last.value });
      }
      segment.points.set(time, { tick: time, value: pass.value });
      segment.last = time;
    }
    pass.stillAt = time;
    state.recording = true;
  }

  function monitorValue(app, track, parameter) {
    const state = clients.get(app);
    if (!state || state.project !== app.project || !app.audio.song.playing) return undefined;
    const pass = state.passes.get(`${track.id}/${parameter}`);
    const mode = modeOf(track);
    if (!pass || (!pass.writing && mode === 'touch')) return undefined;
    if (view(app, track).scope === 'region' && !activeRegion(app.project, track, app.audio.songPosition())) return undefined;
    return pass.value ?? (mode === 'write' ? track[parameter] : undefined);
  }

  function writeControl(app, id, parameter, value, commit) {
    if (!Object.hasOwn(params, parameter) || app.ui.main === 'live') return false;
    const track = findTrack(app.project, id);
    if (!track || !app.audio.song.playing || modeOf(track) === 'off') return false;
    const { min, max } = params[parameter];
    const state = clients.get(app);
    if (!state) return false;
    const step = app.audio.songPosition();
    const mode = modeOf(track);
    const scope = view(app, track).scope;
    if (mode === 'read') return pointsOf(track, parameter).length > 0 || Boolean(activeRegion(app.project, track, step, parameter));
    if (scope === 'region' && !activeRegion(app.project, track, step)) return false;
    const pass = passFor(state, track, parameter);
    pass.value = clamp(value, min, max);
    pass.writing = true;
    samplePass(app, track, pass, step, { terminal: commit });
    if (commit && mode === 'touch') {
      pass.writing = false;
      pass.current = null;
    }
    return true;
  }

  function commitSegment(owner, track, parameter, segment) {
    const points = pointsOf(owner, parameter);
    const { start, end, length } = segment;
    if (!segment.points.size) {
      if (points.some(point => point.tick >= start && point.tick <= end)) store(owner, parameter, points.filter(point => point.tick < start || point.tick > end));
      return;
    }
    const inserted = new Map(segment.points);
    if (!inserted.has(end)) inserted.set(end, { tick: end, value: segment.points.get(segment.last).value });
    const fallback = track[parameter];
    for (const tick of [precise(start - quantum), precise(end + quantum)]) {
      if (tick >= 0 && tick <= limit(length)) inserted.set(tick, { tick, value: interpolate(points, tick, fallback) });
    }
    store(owner, parameter, mergeStroke(points, inserted));
  }

  function finish(app) {
    const state = clients.get(app);
    if (!state?.recording) return;
    const passes = [...state.passes.values()];
    const step = app.audio.song.playing ? app.audio.songPosition() : state.lastStep;
    for (const pass of passes) {
      if (!pass.current || pass.value == null) continue;
      const track = findTrack(app.project, pass.trackId);
      if (track && step >= 0 && step < app.project.bars * BAR) samplePass(app, track, pass, step, { terminal: true });
    }
    state.passes.clear();
    state.recording = false;
    if (state.project !== app.project) return;
    app.edit('Record Automation', project => {
      for (const pass of passes) {
        const track = findTrack(project, pass.trackId);
        if (!track) continue;
        for (const segment of pass.segments) {
          const owner = ownerOf(project, segment.scope, segment.owner.id);
          if (owner) commitSegment(owner, track, pass.parameter, segment);
        }
        if (modeOf(track) === 'write') track.automationMode = 'touch';
      }
    });
  }

  function paintRecording(app, state) {
    for (const head of state.root.querySelectorAll('.lp-arr-head:has(.ba-controls)')) {
      const trackId = head.dataset.trackId;
      const lane = head.nextElementSibling;
      let writing = false;
      for (const graph of lane.querySelectorAll('.ba-envelope')) {
        const { owner, parameter } = graph.dataset;
        const pass = state.passes.get(`${trackId}/${parameter}`);
        const draft = graph.querySelector('.ba-writing');
        let path = '';
        for (const segment of pass?.segments ?? empty) {
          if (segment.owner.id !== owner || !segment.points.size) continue;
          let command = 'M';
          for (const point of segment.points.values()) {
            path += `${command}${point.tick} ${yAt(parameter, point.value)}`;
            command = 'L';
          }
          if (segment.last < segment.end) path += `H${segment.end}`;
        }
        if (draft.getAttribute('d') !== path) draft.setAttribute('d', path);
        writing ||= Boolean(pass?.current && pass.current.owner.id === owner);
      }
      head.querySelector('.ba-mode').toggleAttribute('data-writing', writing && app.audio.song.playing);
    }
  }

  function frame(app) {
    const state = clients.get(app);
    if (state.project !== app.project) {
      state.project = app.project;
      state.passes.clear();
      state.touched.clear();
      state.recording = false;
      state.gesture = null;
    }
    const playing = app.audio.song.playing;
    const pos = app.audio.songPosition();
    if (playing && app.ui.main !== 'live') {
      if (pos + .25 < state.lastStep) {
        for (const pass of state.passes.values()) {
          const track = findTrack(app.project, pass.trackId);
          if (pass.current && pass.value != null && track) samplePass(app, track, pass, state.lastStep, { terminal: true });
          pass.current = null;
        }
      }
      for (const track of app.project.tracks) {
        const mode = modeOf(track);
        if (!['touch', 'latch', 'write'].includes(mode)) continue;
        for (const parameter of numbers) {
          const existing = state.passes.get(`${track.id}/${parameter}`);
          if (mode === 'write' || (existing && (mode === 'latch' || existing.writing))) samplePass(app, track, existing ?? passFor(state, track, parameter), pos);
        }
      }
      state.lastStep = pos;
    } else if (state.recording) finish(app);
    const now = performance.now();
    if (now - state.lastPaint < 45) return;
    state.lastPaint = now;
    if (app.ui.main === 'live') return;
    if (visible(app) && state.recording) paintRecording(app, state);
    for (const track of app.project.tracks) {
      if (modeOf(track) === 'off') continue;
      const head = document.querySelector(`.lp-arr-head[data-track-id="${CSS.escape(track.id)}"]`);
      if (!head) continue;
      for (const parameter of numbers) {
        const current = monitorValue(app, track, parameter) ?? valueAt(app.project, track, parameter, pos);
        const readout = head.querySelector(`[data-ba-value="${parameter}"]`);
        const slider = head.querySelector(`[data-level="${parameter}"]`);
        if (readout) {
          const text = valueText(parameter, current);
          if (readout.textContent !== text) readout.textContent = text;
        }
        if (slider && (playing || state.wasPlaying) && !state.touched.has(slider) && (state.wasPlaying || pointsOf(track, parameter).length || activeRegion(app.project, track, pos, parameter))) slider.value = current;
      }
    }
    state.wasPlaying = playing;
  }

  function mount(app) {
    const root = document.getElementById('tracks');
    const state = { project: app.project, root, visible: false, views: new Map(), passes: new Map(), gesture: null, touched: new Map(), lastStep: 0, lastPaint: 0 };
    clients.set(app, state);
    const listen = (type, handler) => root.addEventListener(type, handler, { capture: true });

    listen('pointerdown', event => {
      const target = event.target;
      const graph = target.closest('.ba-envelope');
      if (graph) {
        event.stopPropagation();
        startGesture(app, event, graph);
      } else if (target.matches('[data-level]')) state.touched.set(target, event.pointerId);
    });
    listen('pointermove', event => moveGesture(app, event));
    listen('lostpointercapture', event => finishGesture(app, event, false));
    for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, event => {
      finishGesture(app, event, type === 'pointerup');
      for (const [target, pointer] of state.touched) {
        if (pointer !== event.pointerId) continue;
        setTimeout(() => {
          if (state.touched.get(target) !== pointer) return;
          state.touched.delete(target);
          const id = target.closest('.lp-arr-head')?.dataset.trackId;
          const pass = id && state.passes.get(`${id}/${target.dataset.level}`);
          if (pass?.writing) writeControl(app, id, target.dataset.level, target.valueAsNumber, true);
        }, 0);
      }
    }, true);

    listen('click', event => {
      const target = event.target.closest('[data-ba]');
      if (!target) return;
      event.stopPropagation();
      if (target.dataset.ba === 'toggle') toggle(app);
      else if (target.dataset.ba === 'scope') {
        finish(app);
        const track = findTrack(app.project, target.closest('.lp-arr-head').dataset.trackId);
        const settings = view(app, track);
        settings.scope = settings.scope === 'track' ? 'region' : 'track';
        app.render();
      } else if (target.dataset.ba === 'point' && event.detail === 0) {
        const data = graphData(app, target.closest('.ba-envelope'));
        const point = data?.points.find(item => item.tick === +target.dataset.tick);
        if (point) exact(app, data, point);
      }
    });

    listen('change', event => {
      const { dataset, value } = event.target;
      if (dataset.level) {
        const id = event.target.closest('.lp-arr-head').dataset.trackId;
        if (writeControl(app, id, dataset.level, Number(value), true)) {
          state.touched.delete(event.target);
          event.stopPropagation();
        }
      } else if (dataset.ba === 'mode' || dataset.ba === 'parameter') {
        event.stopPropagation();
        const id = event.target.closest('.lp-arr-head').dataset.trackId;
        if (dataset.ba === 'mode') {
          finish(app);
          app.edit('Set Automation Mode', project => { findTrack(project, id).automationMode = value; });
        } else {
          view(app, findTrack(app.project, id)).parameter = value;
          app.render();
        }
      }
    });

    listen('input', event => {
      if (!event.target.matches('[data-level]')) return;
      const id = event.target.closest('.lp-arr-head').dataset.trackId;
      if (writeControl(app, id, event.target.dataset.level, event.target.valueAsNumber, false)) event.stopPropagation();
    });
    listen('keydown', event => {
      if (handleKey(event, app)) { event.preventDefault(); event.stopPropagation(); }
    });
    listen('contextmenu', event => {
      const graph = event.target.closest('.ba-envelope');
      if (!graph) return;
      event.stopPropagation();
      event.preventDefault();
      const data = graphData(app, graph);
      if (!data) return;
      const hit = event.target.closest('.ba-point');
      const click = coords(data, event);
      const point = data.points.find(item => item.tick === (hit ? +hit.dataset.tick : click.tick));
      exact(app, data, point ?? { tick: click.tick, value: graphValue(app, data, click.tick) }, point?.tick ?? null);
    });
    listen('dblclick', event => {
      const graph = event.target.closest('.ba-envelope');
      if (!graph) return;
      event.preventDefault();
      event.stopPropagation();
      const data = graphData(app, graph);
      if (!data) return;
      const button = event.target.closest('.ba-point');
      const point = button && data.points.find(item => item.tick === +button.dataset.tick);
      if (point) exact(app, data, point);
      else editPoint(app, data, undefined, coords(data, event), 'Add Automation Point');
    });
    window.addEventListener('blur', () => { finishGesture(app, null, false); state.touched.clear(); });
  }

  window.BeatAutomation = { mount, visible, toggle, button, controls, scopeButton, lane, key, frame, finish, writeControl, valueAt, monitorValue, slice };
})();
