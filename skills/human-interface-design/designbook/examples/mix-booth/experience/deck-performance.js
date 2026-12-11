(() => {
  'use strict';
  const MB = window.MixBooth;
  const ids = ['A', 'B', 'C', 'D'];
  const fxUnits = [1, 2, 3, 4];
  const slots = [1, 2, 3, 4, 5, 6, 7, 8];
  const sizes = [1/32, 1/16, 1/8, 1/4, 1/2, 1, 2, 4, 8, 16, 32];
  const cueTypes = {cue: 'Cue', loop: 'Loop', 'fade-in': 'Fade In', 'fade-out': 'Fade Out'};
  const cueColors = {cue: '#25c9ea', loop: '#8bd350', 'fade-in': '#ecb64e', 'fade-out': '#d890ab'};
  const fluxColor = '#9bdf53';
  const flavors = {track: 'Track Deck', stem: 'Stem Deck', remix: 'Remix Deck'};
  const sampleSlots = [1, 2, 3, 4];
  const stemColors = ['#d6a047', '#d65471', '#37bfca', '#a880e2'];
  const snapGrid = { offset: 0, bpm: 120 };
  const minLoop = .004;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const button = (action, text, name, extra = '') => `<button type="button" data-action="${action}" aria-label="${name}" title="${name}" ${extra}>${text}</button>`;
  const range = (control, name, min, max, step, value, extra = '') => `<input data-control="${control}" aria-label="${name}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" ${extra}>`;
  const label = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  const pressed = (e, value) => { const s = String(Boolean(value)); if (e.getAttribute('aria-pressed') !== s) e.setAttribute('aria-pressed', s); };
  const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  const formatSize = (size) => size < 1 ? `1/${1 / size}` : String(size);
  const signed = (n, digits = 1) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(digits)}`;
  const headphones = '<svg width="15" height="14" viewBox="0 0 18 16" aria-hidden="true"><path d="M2 10V8a7 7 0 0 1 14 0v2M2 9h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H3a2 2 0 0 1-2-2v-2a1 1 0 0 1 1-1Zm14 0h-2a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h1a2 2 0 0 0 2-2v-2a1 1 0 0 0-1-1Z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
  const knob = (key, text, name, min, max, step, value, neutral = value) => `<label class="mbp-knob"><span class="mbp-dial">${range(key, name, min, max, step, value)}</span><small>${text}</small><output hidden aria-hidden="true"></output><i hidden data-reset-value="${neutral}"></i></label>`;
  const meterLane = '<i class="hid-meter-lane hid-meter-ticks"><span class="hid-meter-live"></span></i>';
  const mq = (e, key) => e.querySelector(`[data-control="${key}"]`);
  const action = (e, key) => e.querySelector(`[data-action="${key}"]`);
  const part = (e, key) => e.querySelector(`[data-part="${key}"]`);
  const numberInput = (id, key, name, step, limits = '') => `<input type="number" data-field="${key}" aria-label="Deck ${id} ${name}" step="${step}" ${limits}>`;

  function deckMarkup(id) {
    const b = (key, text, name, extra) => button(key, text, `Deck ${id} ${name}`, extra);
    return `<section class="mbp-deck" data-mbp-deck="${id}" aria-label="Track Deck ${id}">
      <header class="mbp-track"><span class="mbp-cover" aria-hidden="true"></span><div class="mbp-metadata"><strong data-part="title"></strong><span data-part="artist"></span><small data-part="release"></small></div>
        <div class="mbp-time"><span data-part="remaining"></span><small data-part="elapsed"></small></div><div class="mbp-tempo"><strong data-part="bpm"></strong><small data-part="pitch"></small><small data-part="base"></small></div>
        ${b('focus', id, 'Deck options', 'aria-expanded="false"')}
        <div class="mbp-flavor" data-part="flavor" hidden><strong>Deck ${id} · Flavor</strong>${Object.entries(flavors).map(([type,name]) => b(`type-${type}`, name, `switch to ${name}`, 'aria-pressed="false"')).join('')}<p data-part="flavor-note"></p><p>Live Input requires an external audio source and isn’t available here.</p>${b('unload', 'Unload Track', 'unload track')}</div>
      </header>
      ${b('browser-play', '▶', 'Play / Pause', 'class="mbp-browser-play" aria-pressed="false"')}
      <div class="mbp-surface">
        <div class="mbp-sync">${b('sync', 'SYNC', 'Sync', 'aria-pressed="false"')}${b('master', 'MASTER', 'set Tempo Master', 'aria-pressed="false"')}<span class="mbp-phase" aria-hidden="true"><i></i></span>${b('bend-down', '◀ı', 'nudge backward one sixteenth of a beat')}${b('bend-up', 'ı▶', 'nudge forward one sixteenth of a beat')}</div>
        <div class="mbp-wave"><canvas data-part="wave" aria-hidden="true"></canvas></div>
        <div class="mbp-stems" data-part="stems" hidden>${sampleSlots.map((slot, i) => `<div class="mbp-stem" data-stem="${slot}" style="--stem-color:${stemColors[i]}"><button type="button"></button><canvas aria-hidden="true"></canvas>${range(`stem-${slot}`,`Deck ${id} stem ${slot} volume`,0,1,.01,1)}</div>`).join('')}</div>
        <div class="mbp-empty" data-part="empty" hidden>
          <button type="button" data-action="load-selected"><strong data-part="candidate"></strong><small data-part="candidate-info"></small><span>Load into Deck ${id}</span></button>
          <span data-part="drop">Drop a track to load</span>
        </div>
        <div class="mbp-zoom">${b('zoom-out', '−', 'zoom out waveform')}${b('zoom-in', '+', 'zoom in waveform')}</div>
        <div class="mbp-stripe">${b('start', 'ı◀', 'seek to start')}<div class="mbp-stripe-track"><canvas data-part="stripe" aria-hidden="true"></canvas><canvas data-part="stripe-overlay" aria-hidden="true"></canvas>${range('seek', `Deck ${id} track position`, 0, 1, .001, 0)}</div>${b('key-lock', 'KEY', 'Key Lock', `aria-pressed="false" aria-describedby="mbp-key-lock-${id}"`)}</div>
        <span id="mbp-key-lock-${id}" data-part="key-note" hidden></span>
        <label class="mbp-pitch"><span class="mbp-vrail hid-fader-layer hid-fader-slot">${range('pitch', `Deck ${id} tempo`, -16, 16, .01, 0, `class="hid-fader hid-fader-vertical hid-fader-hit" aria-describedby="mbp-key-lock-${id}"`)}</span></label>
      </div>
      <div class="mbp-controls"><div class="mbp-transport">${b('play','▶','Play / Pause','aria-pressed="false"')}${b('cue','CUE','transport CUE')}${b('cup','CUP','CUP cue play')}${b('flux','FLX','Flux','aria-pressed="false"')}${b('reverse','REV','Hold for Reverse','aria-pressed="false"')}</div>
        <div class="mbp-loopsize" role="group" aria-label="Deck ${id} loop length">${sizes.map((n, i) => b(`size-${i}`, formatSize(n), `loop ${formatSize(n)} beats`, 'aria-pressed="false"')).join('')}</div><div class="mbp-loopedges">${b('in','IN','set loop in')}${b('out','OUT','set loop out')}${b('active','ACTIVE','Loop Active','aria-pressed="false"')}</div>
        ${b('advanced','⌃','toggle advanced controls',`aria-expanded="true" aria-controls="mbp-advanced-${id}"`)}</div>
      <div class="mbp-advanced" id="mbp-advanced-${id}" data-part="advanced">
        <div class="mbp-cuebank" role="group" aria-label="Deck ${id} Hotcues">${slots.map(slot => b(`hot-${slot}`, slot, `Hotcue ${slot}`)).join('')}</div>
        <div class="mbp-editline"><button type="button" data-action="previous" aria-label="Deck ${id} previous stored cue" title="Previous stored cue">‹</button><button type="button" data-action="next" aria-label="Deck ${id} next stored cue" title="Next stored cue">›</button><output data-part="selected-cue"></output>
          ${b('edit','EDIT','edit selected Hotcue','aria-expanded="false"')}${b('delete','<svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path fill="currentColor" d="M2 4h6l-.5 7h-5zM1 2h8v1H1zm3-1h2v1H4z"/></svg>','delete selected Hotcue')}${b('store','STORE','store cue to next empty slot')}${b('grid','GRID','show Beatgrid editor','aria-expanded="false"')}
        </div>
        <form class="mbp-editor" data-part="cue-editor" hidden aria-label="Deck ${id} Hotcue editor">
          <label>Name <input data-field="name" aria-label="Deck ${id} Hotcue name" maxlength="48" required></label><label>Type <select data-field="type" aria-label="Deck ${id} Hotcue type">${Object.entries(cueTypes).map(([type, title]) => `<option value="${type}">${title}</option>`).join('')}</select></label>
          <label>Start (s) ${numberInput(id, 'time', 'Hotcue time', '.001', 'min="0" required')}</label><label data-part="cue-end">End (s) ${numberInput(id, 'end', 'Hotcue end', '.001', 'min="0"')}</label><button type="submit">Save</button>${b('cancel','Cancel','cancel Hotcue edit')}
        </form>
        <div class="mbp-editor" data-part="grid-editor" hidden aria-label="Deck ${id} Beatgrid editor">
          <label>BPM ${numberInput(id, 'grid-bpm', 'Beatgrid BPM', '.01', 'min="20" max="300"')}</label><label>Anchor (s) ${numberInput(id, 'grid-offset', 'Beatgrid anchor', '.001')}</label>
          ${b('grid-back', '‹', 'move Beatgrid 10 milliseconds earlier')}${b('grid-forward', '›', 'move Beatgrid 10 milliseconds later')}${b('grid-set', 'SET', 'anchor Beatgrid at playhead')}${b('grid-reset','RESET','reset Beatgrid to analyzed BPM and start')}
        </div>
      </div>
      <div class="mbp-remix" data-part="remix" hidden>${sampleSlots.map(slot => `<div class="mbp-sample" data-sample="${slot}"><button type="button"></button><canvas aria-hidden="true"></canvas><select aria-label="Deck ${id} slot ${slot} sample source"></select>${range(`sample-${slot}`, `Deck ${id} slot ${slot} volume`,0,1,.01,1)}</div>`).join('')}</div>
    </section>`;
  }

  function channelMarkup(id) {
    const k = (key, text, name, min, max, step, value) => knob(key, text, `Deck ${id} ${name}`, min, max, step, value);
    return `<section class="mbp-channel" data-mbp-channel="${id}" aria-label="Mixer Channel ${id}">
      <div class="mbp-aux">${k('gain','GAIN','input gain',-24,12,.1,0)}${k('filter','FLTR','filter',-1,1,.01,0)}<div class="mbp-fx" role="group" aria-label="Deck ${id} FX routing">${fxUnits.map(unit => button(`fx-${unit}`,unit,`Route Deck ${id} to FX Unit ${unit}`, `aria-pressed="false" ${unit > 2 ? 'hidden' : ''}`)).join('')}<small>FX</small></div>
      ${k('pan','PAN','pan',-1,1,.01,0)}${button('pfl',`${headphones}<span>CUE</span>`,`Deck ${id} Headphone CUE`,'aria-pressed="false"')}</div>
      <div class="mbp-eq">${k('hi','HI','high EQ',-26,12,.1,0)}${k('mid','MID','mid EQ',-26,12,.1,0)}${k('lo','LO','low EQ',-26,12,.1,0)}</div>
      <div class="mbp-chlevel hid-fader-overlap" data-part="chlevel"><div class="mbp-meter hid-meter-bank" aria-hidden="true">${meterLane}${meterLane}</div><label class="mbp-vrail hid-fader-layer hid-fader-slot">${range('fader',`Channel ${id} Master fader`,0,1,.01,1,'class="hid-fader hid-fader-vertical hid-fader-hit"')}</label><output data-part="peak" aria-label="Channel ${id} peak"></output></div>
    </section>`;
  }

  function footerMarkup() {
    const assign = (side) => `<div class="mbp-assign" role="group" aria-label="${side} crossfader assignments">${ids.map(id => `<button type="button" data-assign="${side}" data-deck-id="${id}" aria-label="Assign Deck ${id} to crossfader ${side}" title="Assign Deck ${id} to crossfader ${side}" aria-pressed="false">${id}</button>`).join('')}</div>`;
    return `<div class="mbp-fade" data-part="fade">
      <div class="mbp-output"><label class="mbp-device">This Device <select data-field="device" aria-label="This Device" aria-describedby="mbp-local-output"><option value="master">Master</option><option value="cue">Headphones Cue</option></select></label>
      <span id="mbp-local-output" hidden>This Device listens to one stereo bus at a time. Master and Headphones Cue feeds remain independent.</span>
      <dl class="mbp-feeds"><dt>Master</dt><dd data-part="master-feed"></dd><dt>Headphones Cue</dt><dd data-part="cue-feed"></dd></dl></div>
      <div class="mbp-crossfade">${button('fade-left','«','Auto fade left to A')}${button('step-left','‹','Fade one step left')}${assign('left')}<div class="mbp-xslot hid-fader-layer hid-fader-slot">${range('crossfader','Crossfader',0,1,.01,0,'class="hid-fader"')}</div>${assign('right')}${button('step-right','›','Fade one step right')}${button('fade-right','»','Auto fade right to B')}<div class="mbp-balance"><output data-part="balance"></output>${button('center','Center','Center crossfader')}</div></div>
      <div class="mbp-monitor" role="group" aria-label="Headphone controls">${knob('mix','MIX','Headphone MIX',0,1,.01,0)}${headphones}${knob('volume','VOL','Headphone VOL',0,1,.01,.8)}</div>
    </div>`;
  }

  function sizeCanvas(canvas) {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * scale);
    const h = Math.round(canvas.clientHeight * scale);
    if (!(w && h)) return false;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    return true;
  }

  function paintWave(ctx, wave, start, span, colors = bands) {
    const {width: w, height: h} = ctx.canvas;
    if (!wave) return;
    const half = h * .46;
    const [peak, low, mid, high] = colors;
    const {shape, hopSeconds, length} = wave;
    const step = span / w / hopSeconds;
    for (let x = 0; x < w; x += 2) {
      const from = Math.floor(start / hopSeconds + x * step);
      const to = Math.max(from + 1, Math.ceil(start / hopSeconds + (x + 2) * step));
      let a = 0, b = 0, c = 0, d = 0;
      for (let i = Math.max(0, from) * 4, end = Math.min(length, to) * 4; i < end; i += 4) {
        a = Math.max(a, shape[i]); b = Math.max(b, shape[i + 1]); c = Math.max(c, shape[i + 2]); d = Math.max(d, shape[i + 3]);
      }
      if (a === 0) continue;
      const p = Math.min(half, Math.pow(a, .65) * half * 2.1);
      const l = Math.min(p, Math.sqrt(b) * half * 1.1);
      const m = Math.min(p, Math.sqrt(c) * half * 1.05);
      const hi = Math.min(p, Math.sqrt(d) * half * .82);
      drawBand(ctx, peak, x, h, p); drawBand(ctx, low, x, h, l); drawBand(ctx, mid, x, h, m); drawBand(ctx, high, x, h, hi);
    }
  }
  const bands = ['#6c286e', '#c02d35', '#f08c36', '#85def2'];
  function drawBand(ctx, color, x, height, even) {
    if (!(even > .6)) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, height / 2 - even, 2, even * 2);
  }
  function paintMarkers(ctx, vm, start, span, grid, cues, beatLines) {
    const {width: w, height: h} = ctx.canvas;
    const scale = w / span;
    if (vm.loop) {
      ctx.fillStyle = '#69bf4a32';
      ctx.fillRect((vm.loop.start - start) * scale, 0, (vm.loop.end - vm.loop.start) * scale, h);
      ctx.fillStyle = '#93df63';
      ctx.fillRect((vm.loop.start - start) * scale, 0, 1, h);
      ctx.fillRect((vm.loop.end - start) * scale, 0, 1, h);
    }
    if (beatLines) {
      const beat = 60 / grid.bpm;
      const mark = Math.ceil((start - grid.offset) / beat);
      for (let i = mark, t = grid.offset + mark * beat; t <= start + span; t += beat, i++) {
        if (t < 0) continue;
        const bar = i % 4 === 0;
        const x = Math.round((t - start) * scale);
        ctx.fillStyle = bar ? '#dfdfdf78' : '#a7b1ba45';
        ctx.fillRect(x, bar ? 0 : h * .18, 1, bar ? h : h * .66);
        if (bar && h >= 45) {
          ctx.fillStyle = '#c9caca';
          ctx.font = `${Math.max(9, Math.round(h * .087))}px Arial`;
          ctx.fillText(`${Math.floor(i / 4) + 1}`, x + 3, h * .14);
        }
      }
    }
    for (const slot of slots) {
      const cue = cues[slot];
      if (!cue) continue;
      const x = (cue.time - start) * scale;
      if (x < -12 || x > w) continue;
      ctx.fillStyle = cueColors[cue.type] ?? cueColors.cue;
      ctx.fillRect(x, 0, 1, h);
      const bw = Math.round(h * .18) + 3;
      ctx.fillRect(x, 1, bw, bw);
      ctx.fillStyle = '#102023';
      ctx.font = `bold ${Math.max(8, bw - 2)}px Arial`;
      ctx.fillText(`${slot}`, x + 1, bw);
    }
  }
  function dbText(amplitude) {
    return amplitude > .0001 ? `${(20 * Math.log10(amplitude)).toFixed(1)} dBFS` : '−∞ dBFS';
  }
  function setMeter(e, values) {
    e.style.setProperty('--left', `${clamp(1 + 20 * Math.log10(Math.max(.001, values[0])) / 60, 0, 1) * 100}%`);
    e.style.setProperty('--right', `${clamp(1 + 20 * Math.log10(Math.max(.001, values[1])) / 60, 0, 1) * 100}%`);
  }

  MB.mountDecks = (container) => {
    const {audio, library, project, events} = MB;
    container.classList.add('mbp');
    container.innerHTML = `<div class="mbp-bank" data-part="bank">${ids.map(deckMarkup).join('')}${ids.map(channelMarkup).join('')}</div>${footerMarkup()}`;
    const bank = part(container, 'bank');
    const fade = part(container, 'fade');
    const binding = new Map();
    const controlAction = new Map();
    const shortcutHolds = new Map();
    const clock = () => audio.clock();
    let focused = 'A';
    let lastCrossfader = NaN;
    let lastClockSource;
    let lastFrame = -Infinity;
    const decks = Object.fromEntries(ids.map(id => {
      const node = bank.querySelector(`[data-mbp-deck="${id}"]`);
      const channel = bank.querySelector(`[data-mbp-channel="${id}"]`);
      const parts = Object.fromEntries([...node.querySelectorAll('[data-part]')].map(el => [el.dataset.part, el]));
      const actions = Object.fromEntries([...node.querySelectorAll('[data-action]')].map(el => [el.dataset.action, el]));
      const fields = Object.fromEntries([...node.querySelectorAll('[data-field]')].map(el => [el.dataset.field, el]));
      const wave = parts.wave.getContext('2d');
      const stripe = parts.stripe.getContext('2d');
      const overlay = parts['stripe-overlay'].getContext('2d');
      const stemRows = [...parts.stems.children].map((el, i) => ({el, button: el.firstElementChild, input: mq(el, `stem-${i+1}`), ctx: el.querySelector('canvas').getContext('2d'), palette: ['#3c3149', stemColors[i], stemColors[i], '#e4e8f2']}));
      const samples = [...parts.remix.children].map((el, i) => ({el, button: el.firstElementChild, select: el.querySelector('select'), input: mq(el, `sample-${i+1}`), ctx: el.querySelector('canvas').getContext('2d'), source: undefined}));
      return [id, {id, node, channel, parts, actions, fields, wave, stripe, overlay, stemRows, samples, trackId: undefined, type: undefined, track: null, cuePoints: {}, grid: snapGrid, floatCue: 0, selected: null, zoom: 1, beats: 4, bounds: null, entrance: null, hold: null, sync: false, masterBpm: 0, advanced: null, editor: null, dirty: true, stripeDirty: true, lastDraw: NaN, peak: 0, peakUntil: 0}];
    }));
    const state = (deck) => audio.getDeck(deck.id);
    let candidate = null;
    function showCandidate(deck) {
      const {id, actions, parts} = deck;
      const reason = candidate ? MB.trackLoadBlock(id, candidate.id) : '';
      actions['load-selected'].hidden = !candidate;
      actions['load-selected'].disabled = Boolean(reason);
      parts.drop.hidden = Boolean(candidate);
      label(parts.candidate, candidate?.title ?? '');
      const bpm = candidate && (project.beatgrid(candidate.id)?.bpm ?? candidate.bpm);
      label(parts['candidate-info'], candidate ? `${candidate.artist} · ${bpm.toFixed(2)} BPM` : '');
      actions['load-selected'].title = reason || (candidate ? `${candidate.artist} · ${candidate.title}` : '');
    }
    events.addEventListener('browser-selection', ({detail}) => {
      candidate = detail;
      for (const deck of Object.values(decks)) if (!deck.track) showCandidate(deck);
    });
    function focus(deck) {
      focused = deck.id;
      for (const id of ids) decks[id].node.classList.toggle('mbp-focused', id === focused);
    }
    function loadView(deck, trackId, position) {
      deck.trackId = trackId;
      deck.floatCue = position;
      deck.bounds = deck.entrance = deck.hold = deck.selected = deck.editor = null;
      deck.sync = false;
      deck.stripeDirty = deck.dirty = true;
      deck.lastDraw = NaN;
    }
    function readRecord(deck) {
      deck.track = library.get(deck.trackId) || null;
      deck.cuePoints = deck.track ? project.hotcues(deck.trackId) : {};
      deck.grid = deck.track ? (project.beatgrid(deck.trackId) || {offset: 0, bpm: deck.track.bpm}) : snapGrid;
      deck.dirty = true;
    }
    function refreshDeck(deck, readProject = false) {
      const vm = state(deck);
      const changedTrack = vm.trackId !== deck.trackId;
      const changedFlavor = vm.type !== deck.type;
      if (changedTrack || changedFlavor) {
        if (deck.hold) {
          shortcutHolds.delete(deck.hold.token);
          deck.actions[deck.hold.kind].classList.remove('mbp-held');
        }
        loadView(deck, vm.trackId, vm.position);
        deck.type = vm.type;
        deck.node.dataset.type = vm.type;
        deck.node.setAttribute('aria-label', `${flavors[vm.type]} ${deck.id}`);
      }
      if (changedTrack || readProject) readRecord(deck);
      const {track, parts, actions, fields, cuePoints} = deck;
      const empty = !track;
      label(parts.title, vm.type === 'remix' ? 'Remix Deck' : track?.title ?? 'No Track Loaded');
      label(parts.artist, vm.type === 'remix' ? 'Sample slots' : track?.artist ?? ''); label(parts.release, track?.release ?? '');
      deck.node.querySelector('.mbp-cover').style.setProperty('--hue', track?.color ?? 190);
      parts.title.title = parts.title.textContent;
      deck.node.classList.toggle('mbp-unloaded', empty);
      parts.empty.hidden = !empty;
      for (const [key, el] of Object.entries(actions)) if (key !== 'focus' && key !== 'advanced' && !key.startsWith('type-')) el.disabled = empty;
      if (empty) showCandidate(deck);
      renderKeyLock(deck, vm);
      for (const type of Object.keys(flavors)) {
        const el = actions[`type-${type}`];
        pressed(el, vm.type === type);
        el.disabled = vm.playing || (type === 'stem' && vm.trackId !== null && !audio.canStem(vm.trackId));
      }
      label(parts['flavor-note'], vm.playing ? 'Stop playback to change Deck flavor.' : vm.trackId !== null && !audio.canStem(vm.trackId) ? 'This sound file has no isolated stem parts. Load a fixture track for Stem Deck.' : 'Stem Deck uses the isolated parts of fixture tracks.');
      parts.stems.hidden = vm.type !== 'stem';
      parts.remix.hidden = vm.type !== 'remix';
      if (vm.type === 'stem') renderStems(deck, vm);
      if (vm.type === 'remix') renderSamples(deck, vm, readProject || changedFlavor);
      actions.unload.disabled = empty || vm.playing;
      actions.unload.hidden = vm.type === 'remix';
      mq(deck.node, 'pitch').disabled = mq(deck.node, 'seek').disabled = empty;
      pressed(actions.play, vm.playing);
      pressed(actions['browser-play'], vm.playing);
      pressed(actions.active, vm.loop);
      pressed(actions.flux, vm.flux);
      pressed(actions.reverse, vm.reverse);
      actions.reverse.disabled = empty || !vm.playing;
      deck.node.classList.toggle('mbp-flux-active', vm.fluxPosition != null);
      actions.flux.disabled = empty || vm.reverse;
      const isMaster = clock().source === deck.id;
      pressed(actions.master, isMaster);
      actions.sync.disabled = empty || isMaster;
      pressed(actions.sync, deck.sync);
      for (let i = 0; i < sizes.length; i++) pressed(actions[`size-${i}`], deck.beats === sizes[i]);
      actions.out.disabled = empty || deck.entrance == null;
      pressed(actions.in, deck.entrance != null);
      actions['zoom-in'].disabled = empty || deck.zoom >= 4;
      actions['zoom-out'].disabled = empty || deck.zoom <= .5;
      if (!cuePoints[deck.selected]) deck.selected = null;
      const anyCue = slots.some(i => cuePoints[i]);
      actions.previous.disabled = actions.next.disabled = !anyCue;
      actions.store.disabled = empty || slots.every(i => cuePoints[i]);
      actions.edit.disabled = actions.delete.disabled = !deck.selected;
      for (const slot of slots) {
        const existing = cuePoints[slot];
        const el = actions[`hot-${slot}`];
        const description = existing ? `${existing.name || 'Cue'} at ${formatTime(existing.time)}` : 'empty · press to store';
        el.dataset.kind = existing ? existing.type : '';
        el.title = `Deck ${deck.id} Hotcue ${slot}: ${description}`;
        el.setAttribute('aria-label', `Deck ${deck.id} Hotcue ${slot}: ${description}`);
        el.setAttribute('aria-current', String(slot === deck.selected));
      }
      label(parts['selected-cue'], deck.selected ? `${deck.selected}  ${cuePoints[deck.selected].name || 'Cue'}` : anyCue ? 'Select Hotcue' : 'No stored Hotcues');
      parts['cue-editor'].hidden = deck.editor !== 'cue' || !deck.selected;
      parts['grid-editor'].hidden = empty || deck.editor !== 'grid';
      actions.edit.setAttribute('aria-expanded', String(!parts['cue-editor'].hidden));
      actions.grid.setAttribute('aria-expanded', String(!parts['grid-editor'].hidden));
      if (document.activeElement !== fields['grid-bpm']) fields['grid-bpm'].value = String(deck.grid.bpm);
      if (document.activeElement !== fields['grid-offset']) fields['grid-offset'].value = String(deck.grid.offset);
      if (track) {
        fields['grid-offset'].min = String(-track.duration);
        fields['grid-offset'].max = String(track.duration);
      }
      updateInput(mq(deck.node, 'pitch'), (vm.rate - 1) * 100);
      renderChannels(deck, vm);
      deck.dirty = true;
    }
    function renderStems(deck, vm) {
      for (let i = 0; i < deck.stemRows.length; i++) {
        const row = deck.stemRows[i], stem = vm.stems[i];
        row.el.dataset.muted = String(stem.muted);
        label(row.button, stem.name);
        row.button.setAttribute('aria-label', `Deck ${deck.id} mute ${stem.name}`);
        row.input.setAttribute('aria-label', `Deck ${deck.id} ${stem.name} volume`);
        pressed(row.button, stem.muted);
        updateInput(row.input, stem.level);
      }
    }
    function renderSamples(deck, vm, rebuild) {
      for (let i = 0; i < deck.samples.length; i++) {
        const row = deck.samples[i], sample = vm.slots[i];
        label(row.button, sample.name || `Slot ${i + 1} · Empty`);
        row.button.disabled = !sample.trackId;
        const command = sample.playing ? 'stop' : 'play';
        row.button.setAttribute('aria-label', `Deck ${deck.id} ${command} slot ${i + 1}${sample.trackId ? `: ${sample.name}` : ''}`);
        row.button.title = row.button.getAttribute('aria-label');
        pressed(row.button, sample.playing);
        updateInput(row.input, sample.level);
        row.input.disabled = !sample.trackId;
        row.select.disabled = sample.playing;
        if (row.source !== sample.trackId || rebuild) {
          row.source = sample.trackId;
          const options = [new Option('Empty', '')];
          if (sample.trackId && !library.has(sample.trackId)) options.push(new Option(sample.name, sample.trackId));
          for (const record of library.values()) options.push(new Option(record.title, record.id));
          row.select.replaceChildren(...options);
          row.select.value = sample.trackId ?? '';
        }
      }
    }
    function renderKeyLock(deck, vm) {
      const toggle = deck.actions['key-lock'];
      const key = deck.track?.key?.trim();
      const openKey = /^(1[0-2]|[1-9])[md]$/i.exec(key ?? '');
      const note = !vm.keyLockAvailable ? 'Key Lock is unavailable. Tempo changes also change pitch.'
        : vm.keyLock ? 'Tempo changes preserve the original pitch.'
        : 'Tempo changes also change pitch.';
      const description = `${key ? `Original key: ${key}. ` : ''}${note}`;
      toggle.disabled = !vm.keyLockAvailable;
      pressed(toggle, vm.keyLock);
      label(toggle, openKey ? key : 'KEY');
      toggle.style.setProperty('--key-hue', openKey ? 202 + (Number(openKey[1]) - 4) * 30 : 202);
      toggle.title = `${deck.id} Key Lock · ${description}`;
      label(deck.parts['key-note'], description);
    }
    function updateInput(input, value) {
      if (Math.abs(Number(input.value) - value) > Number(input.step) / 2) input.value = String(value);
      const parent = input.closest('.mbp-knob');
      if (!parent) return;
      const min = Number(input.min), max = Number(input.max), neutral = Number(parent.querySelector('[data-reset-value]').dataset.resetValue);
      const angle = min < 0 && max > 0 ? (value / (value >= 0 ? max : -min)) * 135 : ((value - min) / (max - min) - .5) * 270;
      parent.style.setProperty('--turn', `${angle}deg`);
      parent.classList.toggle('mbp-offset', Math.abs(value - neutral) > Number(input.step) / 2);
      const formatted = ['gain','hi','mid','lo'].includes(input.dataset.control) ? `${signed(value)} dB` : input.dataset.control === 'mix' ? `${Math.round((1-value)*100)}% Cue / ${Math.round(value*100)}% Master` : `${Math.round(value * 100)}%`;
      input.setAttribute('aria-valuetext', formatted);
      label(parent.querySelector('output'), formatted);
    }
    function renderChannels(deck, vm) {
      const ch = vm.channel;
      for (const key of ['gain','filter','pan','hi','mid','lo','fader']) updateInput(mq(deck.channel, key), ch[key]);
      pressed(action(deck.channel, 'pfl'), ch.pfl);
      const count = audio.getFXUnitCount();
      for (const unit of fxUnits) {
        const el = action(deck.channel, `fx-${unit}`);
        el.hidden = unit > count;
        pressed(el, ch.fx & (1 << (unit - 1)));
      }
      for (const side of ['left', 'right']) pressed(fade.querySelector(`[data-deck-id="${deck.id}"][data-assign="${side}"]`), ch.assign === side);
    }
    function renderMixer() {
      const mix = audio.getMixer();
      updateInput(mq(fade,'mix'), mix.mix);
      updateInput(mq(fade,'volume'), mix.volume);
      renderCrossfade(mix.crossfader);
      fade.querySelector('[data-field="device"]').value = mix.device;
    }
    function renderCrossfade(crossfader) {
      if (crossfader === lastCrossfader) return;
      lastCrossfader = crossfader;
      updateInput(mq(fade,'crossfader'), crossfader);
      const left = Math.round((1-crossfader) * 100);
      label(part(fade,'balance'), `L ${left}% · R ${100-left}%`);
    }
    const masterFeed = part(fade, 'master-feed');
    const cueFeed = part(fade, 'cue-feed');
    function renderFeeds(levels) {
      const routes = audio.routes();
      const description = (names, pair) => `${names.length ? names.join(' + ') : '—'} · ${dbText(Math.max(pair[0], pair[1]))}`;
      const cue = routes.preview ? [...routes.cue, 'Preview'] : routes.cue;
      label(masterFeed, description(routes.master, levels.master));
      label(cueFeed, description(cue, levels.cue));
      setMeter(masterFeed, levels.master);
      setMeter(cueFeed, levels.cue);
    }
    function renderAdvanced(deck) {
      const compactMixer = container.dataset.layout === 'Mixer' && container.dataset.count === '4';
      const open = deck.advanced ?? !compactMixer;
      deck.parts.advanced.hidden = !open;
      deck.actions.advanced.setAttribute('aria-expanded', String(open));
      const name = `Deck ${deck.id} ${open ? 'hide' : 'show'} advanced controls`;
      deck.actions.advanced.setAttribute('aria-label', name);
      deck.actions.advanced.title = name;
      label(deck.actions.advanced, open ? '⌃' : '⌄');
    }
    function renderLayout() {
      const layout = MB.getLayout();
      const count = MB.deckCount();
      if (container.dataset.layout === layout && Number(container.dataset.count) === count) return;
      cancelHolds();
      container.dataset.layout = layout;
      container.dataset.count = count;
      for (const id of ids) {
        const deck = decks[id];
        renderAdvanced(deck);
        const off = layout === 'Preparation' ? id !== 'A' : count < 4 && (id === 'C' || id === 'D');
        deck.node.hidden = deck.channel.hidden = off;
        for (const btn of fade.querySelectorAll(`[data-deck-id="${id}"]`)) btn.hidden = off;
        if (!off) deck.dirty = deck.stripeDirty = true;
        else if (focused === id) focus(decks.A);
      }
    }
    function refresh(readProject = false) {
      renderLayout();
      for (const deck of Object.values(decks)) refreshDeck(deck, readProject);
      renderMixer();
    }

    function gridBeat(deck) { return 60 / deck.grid.bpm; }
    function safeTime(deck, t) { return clamp(t, 0, Math.max(0, deck.track.duration - .001)); }
    function snapped(deck, t) {
      if (!MB.deckOptions?.snap) return safeTime(deck, t);
      const beat = gridBeat(deck);
      const {offset} = deck.grid;
      return safeTime(deck, offset + Math.round((t - offset) / beat) * beat);
    }
    function cuePhase(deck, vm) {
      if (!vm.playing || !MB.deckOptions?.quant) return 0;
      const beat = gridBeat(deck);
      const phase = (vm.position - deck.grid.offset) / beat;
      return (phase - Math.floor(phase)) * beat;
    }
    function seek(deck, time) {
      audio.seek(deck.id, safeTime(deck, time));
      deck.dirty = true;
    }
    function applyLoop(deck, start, end) {
      const last = deck.track.duration;
      const from = clamp(start, 0, last);
      const to = clamp(end, from, last);
      if (to - from < minLoop || !audio.setLoop(deck.id, from, to)) {
        refreshDeck(deck);
        MB.announce(`Deck ${deck.id}: loop needs more audio before the track ends`);
        return false;
      }
      deck.bounds = {start: from, end: to};
      return true;
    }
    function saveCue(deck, slot, captured = state(deck)) {
      const {loop, position} = captured;
      deck.selected = slot;
      const entry = loop ? {time: loop.start, end: loop.end, name: `Loop ${slot}`, type: 'loop'} : {time: snapped(deck, position), name: `Cue ${slot}`, type: 'cue'};
      project.setHotcue(deck.trackId, slot, entry);
      MB.announce(`Deck ${deck.id}: stored ${entry.name}`);
    }
    function cueTarget(deck, cue, vm) {
      const offset = cuePhase(deck, vm);
      const loop = cue.type === 'loop' && cue.end - cue.time >= minLoop ? {start: cue.time, end: cue.end} : null;
      return {loop, position: safeTime(deck, cue.time + (loop ? offset % (loop.end - loop.start) : offset))};
    }
    function loopTarget(deck, length, from) {
      const span = length * gridBeat(deck);
      const end = Math.min(from + span, deck.track.duration);
      return {start: Math.max(0, Math.min(from, end - span)), end};
    }
    function selectCue(deck, slot, cue) {
      deck.selected = slot;
      if (deck.editor === 'cue') fillCueForm(deck);
      MB.announce(`Deck ${deck.id}: ${cue.name || `Hotcue ${slot}`}`);
      refreshDeck(deck);
    }
    function recallCue(deck, slot) {
      const cue = deck.cuePoints[slot];
      if (!cue) return;
      const {loop, position} = cueTarget(deck, cue, state(deck));
      if (!fluxPlaying(deck)) {
        if (loop) {
          seek(deck, position);
          applyLoop(deck, loop.start, loop.end);
        } else {
          audio.clearLoop(deck.id);
          seek(deck, position);
        }
        deck.floatCue = cue.time;
      }
      selectCue(deck, slot, cue);
      if (fluxPlaying(deck)) MB.announce(`Deck ${deck.id}: hold the Hotcue to audition with Flux`);
    }
    function fillCueForm(deck) {
      const cue = deck.cuePoints[deck.selected];
      const {fields} = deck;
      const loop = cue.type === 'loop';
      fields.name.value = cue.name || `Cue ${deck.selected}`;
      fields.type.value = Object.hasOwn(cueTypes, cue.type) ? cue.type : 'cue';
      fields.time.value = cue.time.toFixed(3);
      fields.time.max = String(deck.track.duration);
      fields.end.value = String(cue.end ?? Math.min(deck.track.duration, cue.time + deck.beats * gridBeat(deck)));
      fields.end.max = String(deck.track.duration);
      deck.parts['cue-end'].hidden = !loop;
      fields.end.disabled = !loop;
    }
    function fluxPlaying(deck, vm = state(deck)) {
      return vm.playing && vm.flux;
    }
    function beginEffect(deck, kind, token, target) {
      if (deck.hold) return false;
      if (!(kind === 'reverse' ? audio.beginReverse(deck.id) : audio.beginFlux(deck.id, target))) return false;
      deck.hold = {kind, token, effect: kind === 'reverse' ? 'reverse' : 'flux'};
      deck.actions[kind].classList.add('mbp-held');
      return true;
    }
    function cueStart(deck, kind, token) {
      if (!deck.track || deck.hold) return;
      const vm = state(deck);
      const hold = {kind, token, audition: false};
      deck.hold = hold;
      deck.actions[kind].classList.add('mbp-held');
      if (kind === 'cup' || vm.playing) {
        if (vm.playing) audio.pause(deck.id);
        seek(deck, deck.floatCue);
      } else if (Math.abs(vm.position - deck.floatCue) > .009) {
        deck.floatCue = snapped(deck, vm.position);
        seek(deck, deck.floatCue);
        MB.announce(`Deck ${deck.id}: cue at ${formatTime(deck.floatCue)}`);
      } else {
        hold.audition = true;
        audio.play(deck.id);
      }
      deck.dirty = true;
    }
    function cueEnd(deck, token, cancelled = false) {
      const hold = deck.hold;
      if (!hold || hold.token !== token) return;
      if (shortcutHolds.get(token) === deck) shortcutHolds.delete(token);
      deck.hold = null;
      deck.actions[hold.kind].classList.remove('mbp-held');
      if (hold.effect === 'reverse') { audio.endReverse(deck.id); return; }
      if (hold.effect === 'flux') { audio.endFlux(deck.id); return; }
      if (hold.audition) { audio.pause(deck.id); seek(deck, deck.floatCue); }
      if (hold.kind === 'cup' && !cancelled) audio.play(deck.id);
    }
    function wireHold(deck, kind, begin, always = false) {
      const el = deck.actions[kind];
      let ownedToken;
      let consumedPointer = false;
      const beginOn = token => {
        const began = begin(token);
        if (deck.hold?.token === token && deck.hold.kind === kind) ownedToken = token;
        return always || began;
      };
      el.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.isPrimary) return;
        consumedPointer = beginOn(e.pointerId);
        if (consumedPointer) el.setPointerCapture(e.pointerId);
      });
      el.addEventListener('click', e => {
        if (!e.detail || !consumedPointer) return;
        e.stopPropagation();
        consumedPointer = false;
      });
      const endOn = (token, cancelled) => {
        if (ownedToken === undefined || ownedToken !== token) return;
        ownedToken = undefined;
        cueEnd(deck, token, cancelled);
      };
      el.addEventListener('pointerup', e => endOn(e.pointerId, false));
      for (const type of ['pointercancel','lostpointercapture']) el.addEventListener(type, e => endOn(e.pointerId, true));
      const activationKey = e => e.key === ' ' || e.key === 'Enter';
      el.addEventListener('keydown', e => {
        if (!activationKey(e)) return;
        if ((!e.repeat && beginOn(e.key)) || ownedToken === e.key) e.preventDefault();
      });
      el.addEventListener('keyup', e => {
        if (!activationKey(e) || ownedToken !== e.key) return;
        e.preventDefault();
        endOn(e.key, false);
      });
      el.addEventListener('blur', () => endOn(ownedToken, true));
    }
    function cancelHolds() {
      let cancelled = false;
      for (const deck of Object.values(decks)) {
        if (!deck.hold) continue;
        cueEnd(deck, deck.hold.token, true);
        cancelled = true;
      }
      return cancelled;
    }
    function beginHotcueHold(deck, slot, token, vm = state(deck)) {
      const cue = deck.cuePoints[slot];
      if (!cue || !fluxPlaying(deck, vm) || !beginEffect(deck, `hot-${slot}`, token, cueTarget(deck, cue, vm))) return false;
      selectCue(deck, slot, cue);
      return true;
    }
    function setGrid(deck, bpm, offset) {
      if (!Number.isFinite(bpm) || bpm < 20 || bpm > 300 || !Number.isFinite(offset) || Math.abs(offset) > deck.track.duration) {
        MB.announce(`Deck ${deck.id}: enter 20–300 BPM and an anchor within the track length`);
        return;
      }
      project.setBeatgrid(deck.trackId, {bpm: Math.round(bpm * 100) / 100, offset: Math.round(offset * 1000) / 1000});
      if (deck.sync) syncDeck(deck);
    }
    function syncDeck(deck, timing = clock()) {
      if (timing.source === deck.id) return;
      deck.syncSource = timing.source;
      deck.masterBpm = timing.bpm;
      if (!audio.sync(deck.id)) rejectTempo(deck);
    }
    function rejectTempo(deck) {
      deck.sync = false;
      refreshDeck(deck);
      MB.announce(`Deck ${deck.id}: this tempo is unavailable with Key Lock`);
    }
    function setDeckRate(deck, rate) {
      if (!audio.setRate(deck.id, rate)) { rejectTempo(deck); return; }
      deck.sync = false;
      pressed(deck.actions.sync, false);
    }
    function bindDeck(deck) {
      const {id, node, actions, fields, parts} = deck;
      const cmds = {
        focus: () => {
          for (const other of Object.values(decks)) if (other !== deck) closeFlavor(other);
          const next = parts.flavor.hidden;
          parts.flavor.hidden = !next;
          actions.focus.setAttribute('aria-expanded', String(next));
        },
        'load-selected': () => {
          if (!candidate || deck.track || !MB.loadTrack(id, candidate.id)) return;
          focus(deck);
          actions.play.focus({preventScroll: true});
        },
        unload: () => {
          if (state(deck).playing) return;
          MB.loadTrack(id, null);
          closeFlavor(deck);
        },
        'type-track': () => changeFlavor('track'),
        'type-stem': () => changeFlavor('stem'),
        'type-remix': () => changeFlavor('remix'),
        play: () => {
          if (deck.hold?.audition) deck.hold.audition = false;
          else audio.togglePlay(id);
        },
        'browser-play': () => cmds.play(),
        'key-lock': () => {
          if (!audio.setKeyLock(id, !state(deck).keyLock)) {
            refreshDeck(deck);
            MB.announce(`Deck ${id}: Key Lock could not be changed at this tempo`);
          }
        },
        cue: () => { cueStart(deck, 'cue', 'activation'); cueEnd(deck, 'activation'); },
        cup: () => { cueStart(deck, 'cup', 'activation'); cueEnd(deck, 'activation'); },
        flux: () => {
          const vm = state(deck);
          if (!vm.reverse) audio.setFlux(id, !vm.flux);
        },
        start: () => seek(deck, 0),
        sync: () => {
          if (clock().source === id) return;
          deck.sync = !deck.sync;
          if (deck.sync) syncDeck(deck);
          refreshDeck(deck);
        },
        master: () => {
          const source = clock().mode === id ? 'internal' : id;
          deck.sync = false;
          audio.setClock({source});
        },
        'bend-down': () => seek(deck, state(deck).position - gridBeat(deck) / 16),
        'bend-up': () => seek(deck, state(deck).position + gridBeat(deck) / 16),
        'zoom-in': () => { deck.zoom = Math.min(4, deck.zoom * 2); refreshDeck(deck); },
        'zoom-out': () => { deck.zoom = Math.max(.5, deck.zoom / 2); refreshDeck(deck); },
        in: () => { deck.entrance = snapped(deck, state(deck).position); refreshDeck(deck); },
        out: () => {
          const end = snapped(deck, state(deck).position);
          if (end - deck.entrance < minLoop) { MB.announce('Move the playhead past Loop In before setting Loop Out'); return; }
          const start = deck.entrance;
          deck.entrance = null;
          applyLoop(deck, start, end);
        },
        active: () => {
          const vm = state(deck);
          if (vm.loop) audio.clearLoop(id);
          else if (!fluxPlaying(deck, vm)) {
            const loop = deck.bounds ?? loopTarget(deck, deck.beats, snapped(deck, vm.position));
            applyLoop(deck, loop.start, loop.end);
          }
        },
        advanced: () => { deck.advanced = parts.advanced.hidden; renderAdvanced(deck); },
        edit: () => {
          deck.editor = deck.editor === 'cue' ? null : 'cue';
          if (deck.editor) fillCueForm(deck);
          refreshDeck(deck);
          if (deck.editor) fields.name.focus();
        },
        cancel: () => { deck.editor = null; refreshDeck(deck); actions.edit.focus(); },
        delete: () => {
          const slot = deck.selected;
          project.clearHotcue(deck.trackId, slot);
          deck.editor = null;
          refreshDeck(deck);
          actions[`hot-${slot}`].focus();
          MB.announce(`Deck ${id}: Hotcue ${slot} deleted`);
        },
        store: () => saveCue(deck, slots.find(slot => !deck.cuePoints[slot])),
        previous: () => selectAdjacent(-1),
        next: () => selectAdjacent(1),
        grid: () => { deck.editor = deck.editor === 'grid' ? null : 'grid'; refreshDeck(deck); },
        'grid-back': () => setGrid(deck, deck.grid.bpm, deck.grid.offset - .01),
        'grid-forward': () => setGrid(deck, deck.grid.bpm, deck.grid.offset + .01),
        'grid-set': () => setGrid(deck, deck.grid.bpm, state(deck).position),
        'grid-reset': () => setGrid(deck, deck.track.bpm, 0)
      };
      function changeFlavor(type) {
        if (deck.type !== type) audio.setDeckType(id, type);
        closeFlavor(deck);
        actions.focus.focus();
      }
      function selectAdjacent(direction) {
        const existing = slots.filter(i => deck.cuePoints[i]).sort((a, b) => deck.cuePoints[a].time - deck.cuePoints[b].time);
        const index = deck.selected ? existing.indexOf(deck.selected) + direction : direction > 0 ? 0 : existing.length - 1;
        recallCue(deck, existing[(index + existing.length) % existing.length]);
      }
      sizes.forEach((length, i) => {
        const key = `size-${i}`;
        const target = vm => loopTarget(deck, length, vm.loop?.start ?? snapped(deck, vm.position));
        cmds[key] = () => {
          const vm = state(deck);
          if (fluxPlaying(deck, vm)) return;
          const {start, end} = target(vm);
          const previous = deck.beats;
          deck.beats = length;
          if (!applyLoop(deck, start, end)) {
            deck.beats = previous;
            refreshDeck(deck);
          }
        };
        wireHold(deck, key, token => {
          const vm = state(deck);
          if (!fluxPlaying(deck, vm)) return false;
          const loop = target(vm);
          if (!(loop.end - loop.start >= minLoop)) return false;
          if (!beginEffect(deck, key, token, {position: loop.start, loop})) return false;
          deck.beats = length;
          refreshDeck(deck);
          return true;
        });
      });
      slots.forEach(slot => {
        cmds[`hot-${slot}`] = () => deck.cuePoints[slot] ? recallCue(deck, slot) : saveCue(deck, slot);
        wireHold(deck, `hot-${slot}`, token => beginHotcueHold(deck, slot, token));
        actions[`hot-${slot}`].addEventListener('contextmenu', e => {
          if (!deck.cuePoints[slot]) return;
          e.preventDefault(); focus(deck); deck.selected = slot; deck.editor = 'cue'; fillCueForm(deck); refreshDeck(deck); fields.name.focus();
        });
      });
      for (const [key, run] of Object.entries(cmds)) controlAction.set(actions[key], run);
      for (const kind of ['cue','cup']) wireHold(deck, kind, token => cueStart(deck, kind, token), true);
      wireHold(deck, 'reverse', token => beginEffect(deck, 'reverse', token), true);
      wireHold(deck, 'active', token => {
        const vm = state(deck);
        if (!fluxPlaying(deck, vm) || vm.loop) return false;
        const loop = deck.bounds ?? loopTarget(deck, deck.beats, snapped(deck, vm.position));
        return loop.end - loop.start >= minLoop && beginEffect(deck, 'active', token, {position: loop.start, loop});
      });
      node.addEventListener('focusin', () => focus(deck));
      node.addEventListener('pointerdown', () => focus(deck));
      node.addEventListener('dragover', e => {
        if (deck.type !== 'remix' && dragTrackType(e.dataTransfer.types)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }
      });
      node.addEventListener('drop', e => {
        const type = dragTrackType(e.dataTransfer.types);
        if (!type) return;
        e.preventDefault();
        const trackId = e.dataTransfer.getData(type);
        if (library.has(trackId) && deck.type !== 'remix') { focus(deck); MB.loadTrack(id, trackId); }
      });
      binding.set(mq(node,'pitch'), value => setDeckRate(deck, 1 + value / 100));
      mq(node,'pitch').addEventListener('dblclick', () => setDeckRate(deck, 1));
      const stripe = mq(node,'seek');
      binding.set(stripe, value => seek(deck, deck.track.duration * value));
      stripe.addEventListener('keydown', e => {
        if (!deck.track) return;
        const at = state(deck).position;
        const beat = gridBeat(deck);
        const when = {ArrowLeft: at-beat, ArrowRight: at+beat, ArrowDown: at-beat, ArrowUp: at+beat, PageDown: at-4*beat, PageUp: at+4*beat, Home: 0, End: deck.track.duration}[e.key];
        if (when === undefined) return;
        e.preventDefault(); seek(deck, when);
      });
      parts.wave.addEventListener('click', e => {
        if (!deck.track) return;
        const rect = parts.wave.getBoundingClientRect();
        const span = 16 * gridBeat(deck) / deck.zoom;
        seek(deck, state(deck).position + ((e.clientX - rect.left) / rect.width - .5) * span);
      });
      fields.type.addEventListener('change', () => {
        deck.parts['cue-end'].hidden = fields.type.value !== 'loop';
        fields.end.disabled = fields.type.value !== 'loop';
      });
      parts['cue-editor'].addEventListener('submit', e => {
        e.preventDefault();
        const time = safeTime(deck, fields.time.valueAsNumber);
        const type = fields.type.value;
        const name = fields.name.value.trim();
        const end = fields.end.valueAsNumber;
        if (!name) { MB.announce('Enter a Hotcue name'); return; }
        if (type === 'loop' && (!(end - time >= minLoop) || end > deck.track.duration)) { MB.announce('Loop end must follow its start and stay within the track'); fields.end.focus(); return; }
        project.setHotcue(deck.trackId, deck.selected, type === 'loop' ? {name, time, type, end} : {name, time, type});
        deck.editor = null;
        refreshDeck(deck);
        actions.edit.focus();
        MB.announce(`Deck ${id}: Hotcue ${deck.selected} saved`);
      });
      fields['grid-bpm'].addEventListener('change', () => setGrid(deck, fields['grid-bpm'].valueAsNumber, deck.grid.offset));
      fields['grid-offset'].addEventListener('change', () => setGrid(deck, deck.grid.bpm, fields['grid-offset'].valueAsNumber));
      for (const [index, row] of deck.stemRows.entries()) {
        const slot = index + 1;
        controlAction.set(row.button, () => audio.setStem(id, slot, {muted: !state(deck).stems[index].muted}));
        binding.set(row.input, level => audio.setStem(id, slot, {level}));
        row.ctx.canvas.addEventListener('click', e => {
          const rect = row.ctx.canvas.getBoundingClientRect();
          const span = 16 * gridBeat(deck) / deck.zoom;
          seek(deck, state(deck).position + ((e.clientX - rect.left) / rect.width - .5) * span);
        });
      }
      for (const [index, row] of deck.samples.entries()) {
        const slot = index + 1;
        const load = trackId => {
          if (state(deck).slots[index].playing) { MB.announce(`Stop Deck ${id} slot ${slot} before loading a sample`); return; }
          audio.setRemixSlot(id, slot, {trackId});
        };
        controlAction.set(row.button, () => audio.setRemixSlot(id, slot, {playing: !state(deck).slots[index].playing}));
        binding.set(row.input, level => audio.setRemixSlot(id, slot, {level}));
        row.select.addEventListener('change', () => load(row.select.value || null));
        row.el.addEventListener('dragover', e => {
          if (dragTrackType(e.dataTransfer.types)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; row.el.dataset.over = 'true'; }
        });
        row.el.addEventListener('dragleave', e => { if (!row.el.contains(e.relatedTarget)) delete row.el.dataset.over; });
        row.el.addEventListener('drop', e => {
          const type = dragTrackType(e.dataTransfer.types);
          if (!type) return;
          e.preventDefault(); e.stopPropagation();
          delete row.el.dataset.over;
          const trackId = e.dataTransfer.getData(type);
          if (library.has(trackId)) { focus(deck); load(trackId); }
        });
      }
    }
    function closeFlavor(deck) {
      deck.parts.flavor.hidden = true;
      deck.actions.focus.setAttribute('aria-expanded', 'false');
    }
    function dragTrackType(types) { return Array.from(types).find(type => type === 'application/x-mixbooth-track'); }
    function bindChannel(deck) {
      const {id, channel} = deck;
      for (const key of ['gain','filter','pan','hi','mid','lo','fader']) binding.set(mq(channel,key), value => audio.setChannel(id,{[key]:value}));
      controlAction.set(action(channel,'pfl'), () => { audio.setChannel(id,{pfl:!state(deck).channel.pfl}); });
      for (const unit of fxUnits) controlAction.set(action(channel,`fx-${unit}`), () => {
        audio.setChannel(id,{fx:state(deck).channel.fx ^ (1 << (unit - 1))});
      });
      for (const el of fade.querySelectorAll(`[data-deck-id="${id}"]`)) {
        controlAction.set(el, () => {
          const side = el.dataset.assign;
          audio.setChannel(id, {assign:state(deck).channel.assign === side ? 'thru' : side});
        });
      }
      channel.addEventListener('focusin', () => focus(deck));
    }
    function bindMixer() {
      const mixerActions = {
        'fade-left': () => audio.fadeTo(0), 'fade-right': () => audio.fadeTo(1),
        'step-left': () => audio.setMixer({crossfader:clamp(audio.getMixer().crossfader - .1,0,1)}),
        'step-right': () => audio.setMixer({crossfader:clamp(audio.getMixer().crossfader + .1,0,1)}),
        center: () => audio.setMixer({crossfader:.5})
      };
      for (const [key, run] of Object.entries(mixerActions)) controlAction.set(action(fade,key),run);
      for (const key of ['crossfader','mix','volume']) binding.set(mq(fade,key), value => audio.setMixer({[key]:value}));
      fade.querySelector('[data-field="device"]').addEventListener('change', e => audio.setMixer({device:e.target.value}));
      for (const parent of container.querySelectorAll('.mbp-knob')) {
        const input = parent.querySelector('input');
        parent.addEventListener('dblclick', () => binding.get(input)(Number(parent.querySelector('[data-reset-value]').dataset.resetValue)));
      }
    }
    function draw(deck, vm, time, levels, clockInfo) {
      const {parts, track, grid, cuePoints, wave, stripe, overlay} = deck;
      const position = vm.position;
      const dur = track?.duration || 1;
      const level = Math.max(levels[0], levels[1]);
      if (level >= deck.peak || time >= deck.peakUntil) { deck.peak = level; deck.peakUntil = time + 800; }
      setMeter(deck.channel.querySelector('.mbp-meter'), levels);
      label(part(deck.channel,'peak'), dbText(deck.peak));
      if (track) {
        label(parts.remaining, `−${formatTime(Math.max(0, dur-position))}`);
        label(parts.elapsed, formatTime(position));
        label(parts.bpm, (grid.bpm * vm.rate).toFixed(2));
        label(parts.pitch, `${signed((vm.rate - 1) * 100, 2)}%`);
        label(parts.base, grid.bpm.toFixed(2));
      } else if (vm.type === 'remix') {
        label(parts.bpm, clockInfo.bpm.toFixed(2));
        for (const key of ['remaining','elapsed','pitch','base']) label(parts[key],'');
        for (const [i, row] of deck.samples.entries()) {
          const sample = vm.slots[i];
          const scheduled = String(sample.scheduled);
          if (row.el.dataset.scheduled !== scheduled) row.el.dataset.scheduled = scheduled;
          if (!(deck.dirty || sample.playing) || !sizeCanvas(row.ctx.canvas)) continue;
          const {ctx} = row;
          const trace = audio.remixWave(deck.id, i + 1);
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
          if (trace) {
            paintWave(ctx, trace, 0, trace.duration);
            if (sample.playing && !sample.scheduled) cursor(ctx, sample.position / sample.duration, '#ed9c45');
          }
        }
        deck.dirty = false;
        return;
      } else {
        for (const key of ['remaining','elapsed','bpm','pitch','base']) label(parts[key],'—');
      }
      const phase = (position - grid.offset) / gridBeat(deck);
      const delta = track ? phase - clockInfo.phase : 0;
      deck.node.querySelector('.mbp-phase').style.setProperty('--phase', `${50 + (delta - Math.round(delta)) * 90}%`);
      if (!deck.dirty && vm.fluxPosition == null && Math.abs(position - deck.lastDraw) <= .001) return;
      deck.dirty = false;
      deck.lastDraw = position;
      const overview = track && audio.wave(deck.trackId);
      const stripeWidth = stripe.canvas.width;
      if (sizeCanvas(stripe.canvas) && (deck.stripeDirty || stripeWidth !== stripe.canvas.width)) {
        stripe.clearRect(0, 0, stripe.canvas.width, stripe.canvas.height);
        paintWave(stripe, overview, 0, dur);
        deck.stripeDirty = false;
      }
      if (sizeCanvas(overlay.canvas)) {
        overlay.clearRect(0, 0, overlay.canvas.width, overlay.canvas.height);
        if (track) {
          paintMarkers(overlay, vm, 0, dur, grid, cuePoints, false);
          cursor(overlay, position / dur, '#f8f3db');
          if (vm.fluxPosition != null) cursor(overlay, vm.fluxPosition / dur, fluxColor);
          const input = mq(deck.node,'seek');
          input.value = String(position / dur);
          input.setAttribute('aria-valuetext', `${formatTime(position)} of ${formatTime(dur)}`);
        }
      }
      if (vm.type === 'stem') {
        const span = gridBeat(deck) * 16 / deck.zoom;
        const start = position - span / 2;
        for (const [i, row] of deck.stemRows.entries()) {
          const {ctx, palette} = row;
          if (!sizeCanvas(ctx.canvas)) continue;
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
          paintWave(ctx, audio.wave(deck.trackId, i), start, span, palette);
          paintMarkers(ctx, vm, start, span, grid, cuePoints, true);
          cursor(ctx, .5, '#ed9c45');
          if (vm.fluxPosition != null) cursor(ctx, (vm.fluxPosition - start) / span, fluxColor);
        }
      }
      if (!sizeCanvas(wave.canvas)) return;
      const span = gridBeat(deck) * 16 / deck.zoom;
      const start = position - span / 2;
      wave.clearRect(0, 0, wave.canvas.width, wave.canvas.height);
      paintWave(wave, overview, start, span);
      if (track) {
        paintMarkers(wave, vm, start, span, grid, cuePoints, true);
        const cue = (deck.floatCue - start) / span;
        if (cue > 0 && cue < 1) cursor(wave, cue, '#ffffff4d');
        cursor(wave,.5,'#ed9c45');
        if (vm.fluxPosition != null) cursor(wave, (vm.fluxPosition - start) / span, fluxColor);
      }
    }
    function cursor(ctx, fraction, color) {
      const x = clamp(Math.round(ctx.canvas.width * fraction), 0, ctx.canvas.width - 1);
      ctx.fillStyle = color;
      ctx.fillRect(x, 0, 1, ctx.canvas.height);
    }
    function tick() {
      const now = performance.now();
      if (now - lastFrame < 32) return;
      lastFrame = now;
      const levels = audio.meters();
      const timing = clock();
      const sourceChanged = lastClockSource !== timing.source;
      lastClockSource = timing.source;
      for (const deck of Object.values(decks)) {
        if (deck.sync && timing.source === deck.id) deck.sync = false;
        if (sourceChanged) refreshDeck(deck);
        if (deck.sync && deck.track) {
          if (timing.source !== deck.syncSource) syncDeck(deck, timing);
          else if (Math.abs(timing.bpm - deck.masterBpm) > .005) {
            deck.masterBpm = timing.bpm;
            if (!audio.setRate(deck.id, timing.bpm / deck.grid.bpm)) rejectTempo(deck);
          }
        }
        if (!deck.node.hidden) draw(deck, state(deck), now, levels[deck.id], timing);
      }
      if (container.dataset.layout === 'Mixer' || container.dataset.layout === 'Extended') {
        renderCrossfade(audio.getMixer().crossfader);
        renderFeeds(levels);
      }
    }
    for (const deck of Object.values(decks)) { bindDeck(deck); bindChannel(deck); }
    MB.performanceShortcut = (command, id = focused, gesture) => {
      const deck = decks[id];
      const el = deck?.actions[command];
      if (!el || el.disabled || deck.node.hidden || deck.type === 'remix') return false;
      const hot = /^hot-([1-8])$/.exec(command);
      if (!hot && !['play','cue','cup','start','sync','master','active'].includes(command)) return false;
      if (hot && gesture?.phase === 'down') {
        const {token} = gesture;
        if (shortcutHolds.has(token)) return true;
        if (deck.hold) return false;
        const slot = Number(hot[1]);
        const vm = state(deck);
        if (deck.cuePoints[slot] && fluxPlaying(deck, vm)) {
          if (!beginHotcueHold(deck, slot, token, vm)) return false;
          shortcutHolds.set(token, deck);
          focus(deck);
          return true;
        }
      }
      focus(deck);
      controlAction.get(el)();
      return true;
    };
    MB.releasePerformanceShortcut = token => {
      const deck = shortcutHolds.get(token);
      if (!deck) return false;
      cueEnd(deck, token);
      return true;
    };
    bindMixer();
    container.addEventListener('input', e => binding.get(e.target)?.(Number(e.target.value)));
    container.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button) return;
      controlAction.get(button)?.();
    });
    container.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const deck = decks[focused];
      if (!deck.parts.flavor.hidden) { closeFlavor(deck); deck.actions.focus.focus(); }
      else if (deck.editor) {
        const action = deck.editor === 'cue' ? 'edit' : 'grid';
        deck.editor = null; refreshDeck(deck); deck.actions[action].focus();
      }
    });
    document.addEventListener('pointerdown', e => {
      for (const deck of Object.values(decks)) if (!deck.parts.flavor.hidden && !deck.parts.flavor.contains(e.target) && e.target !== deck.actions.focus) closeFlavor(deck);
    });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && cancelHolds()) e.preventDefault();
    }, true);
    window.addEventListener('blur', cancelHolds);
    const resize = new ResizeObserver(() => { for (const deck of Object.values(decks)) deck.dirty = deck.stripeDirty = true; });
    for (const deck of Object.values(decks)) resize.observe(deck.node);
    events.addEventListener('project', () => refresh(true));
    events.addEventListener('transport', ({detail}) => {
      const id = detail?.deck;
      if (decks[id]) refreshDeck(decks[id]);
      else for (const deck of Object.values(decks)) refreshDeck(deck);
      if (!id) renderMixer();
    });
    events.addEventListener('layout', () => { renderLayout(); });
    events.addEventListener('tick', tick);
    focus(decks.A);
    refresh(true);
    tick();
  };
})();
