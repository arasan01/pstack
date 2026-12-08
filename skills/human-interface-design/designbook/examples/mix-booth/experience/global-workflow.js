(() => {
  'use strict';

  const MB = window.MixBooth;
  const sizes = [4, 8, 16, 32];
  const effects = { delay: ['Delay', 'Feedback'], reverb: ['Reverb', 'Tone'], filter: ['Filter', 'Cutoff'], gate: ['Gater', 'Depth'] };
  const patternSteps = {
    'Four on floor': ['K.h.K.h.K.h.K.h.', '....C.......C...'],
    'Broken beat': ['K.h..Kh.K.hK.h.h', '....C.......C...'],
    'Offbeat': ['..h...h...h...h.', '....C.......C.C.'],
  };
  const option = (value, name) => `<option value="${value}">${name}</option>`;
  const fxModes = { single: 'Single FX', group: 'Group FX', pattern: 'Pattern Player' };
  const fxModeOptions = Object.entries(fxModes).map(([value, text]) => option(value, text)).join('');
  const fxTypeOptions = Object.entries(effects).map(([value, [text]]) => option(value, text)).join('');
  const fxUnits = [1, 2, 3, 4];
  const fxSlots = [1, 2, 3];
  const defaultPattern = 'Four on floor';
  const defaultPatternVolume = .65;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const percent = value => `${Math.round(value * 100)}%`;
  const signedDb = value => `${value > 0 ? '+' : ''}${value.toFixed(1)} dB`;
  const gainDb = value => value > 0 ? signedDb(20 * Math.log10(value)) : '−∞ dB';
  const elapsed = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  const sizeText = bytes => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MiB` : `${Math.floor(bytes / 1024)} KiB`;
  const clockOptions = MB.deckOptions = { snap: true, quant: false };
  const emit = (name, detail) => MB.events.dispatchEvent(new CustomEvent(name, { detail }));
  const record = { gain: 0, prefix: 'Mix Booth', pending: false, take: null, detach: null, files: [], peak: null };
  const loop = { source: 'master', beats: 4, wet: .5, pending: false, capture: null, buffer: null, undo: null, redo: null, player: null, origin: 0 };
  const knob = (label, key, accessible, min = 0, max = 1, step = .01) =>
    `<label class="mbg-knob"><span class="mbg-dial"><input type="range" data-${key} aria-label="${accessible}" min="${min}" max="${max}" step="${step}"></span><span>${label}</span></label>`;
  const pressed = (el, value) => el.setAttribute('aria-pressed', String(Boolean(value)));
  const fitValue = (el, value) => { if (el.value !== String(value)) el.value = value; };
  const setText = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const meterFill = peak => `${clamp((20 * Math.log10(peak) + 54) / 54, 0, 1) * 100}%`;
  const drawMeter = (meter, peaks) => {
    meter.style.setProperty('--l', meterFill(peaks[0]));
    meter.style.setProperty('--r', meterFill(peaks[1]));
  };
  let paintGlobal = () => {};
  const recordChanged = () => {
    paintGlobal();
    emit('recording', { recording: MB.isRecording() });
  };

  MB.isRecording = () => record.take !== null;
  MB.recordings = () => record.files.slice();

  function drawKnob(input, value, text) {
    fitValue(input, value);
    const angle = ((value - Number(input.min)) / (Number(input.max) - Number(input.min))) * 250;
    input.parentElement.style.setProperty('--mbg-turn', `${angle - 125}deg`);
    input.parentElement.style.setProperty('--mbg-sweep', `${angle}deg`);
    input.setAttribute('aria-valuetext', text);
    input.closest('.mbg-knob').title = `${input.getAttribute('aria-label')}: ${text}`;
  }

  function wireKnob(input, initial, set) {
    input.addEventListener('input', () => set(Number(input.value)));
    input.addEventListener('dblclick', () => set(initial));
    let drag;
    input.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      input.focus({ preventScroll: true });
      drag = { y: event.clientY, value: Number(input.value) };
      input.setPointerCapture(event.pointerId);
    });
    input.addEventListener('pointermove', event => {
      if (!drag || !input.hasPointerCapture(event.pointerId)) return;
      const min = Number(input.min), max = Number(input.max), step = Number(input.step);
      const value = drag.value + (drag.y - event.clientY) * (max - min) / (event.shiftKey ? 550 : 140);
      const rounded = clamp(min + Math.round((value - min) / step) * step, min, max);
      if (Number(input.value) !== rounded) set(Number(rounded.toFixed(3)));
    });
    input.addEventListener('lostpointercapture', () => { drag = null; });
  }

  function waveBlob(take) {
    const bytes = take.frames * 4;
    const header = new DataView(new ArrayBuffer(44));
    header.setUint32(0, 0x52494646);
    header.setUint32(4, bytes + 36, true);
    header.setUint32(8, 0x57415645);
    header.setUint32(12, 0x666d7420);
    header.setUint32(16, 16, true);
    header.setUint16(20, 1, true);
    header.setUint16(22, 2, true);
    header.setUint32(24, take.rate, true);
    header.setUint32(28, take.rate * 4, true);
    header.setUint16(32, 4, true);
    header.setUint16(34, 16, true);
    header.setUint32(36, 0x64617461);
    header.setUint32(40, bytes, true);
    return new Blob([header, ...take.parts], { type: 'audio/wav' });
  }

  function newTake(rate) {
    const prefix = record.prefix.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    return { name: `${prefix || 'Mix Booth'} ${stamp} ${String(record.files.length + 1).padStart(2, '0')}.wav`, rate, frames: 0, parts: [] };
  }

  function finishTake(continueRecording) {
    const take = record.take;
    if (!take) return;
    if (take.frames) {
      const blob = waveBlob(take);
      record.files.unshift({ name: take.name, seconds: take.frames / take.rate, url: URL.createObjectURL(blob) });
    }
    if (continueRecording) {
      record.take = newTake(take.rate);
      MB.announce(take.frames ? `Saved ${take.name}; recording the next take` : 'Waiting for the first audio block');
    } else {
      record.detach();
      record.detach = null;
      record.take = null;
      record.peak = null;
      MB.announce(take.frames ? `Saved ${take.name}` : 'Stopped before capturing any audio');
    }
    recordChanged();
  }

  async function toggleRecording() {
    if (record.take) { finishTake(false); return; }
    if (record.pending) return;
    record.pending = true;
    paintGlobal();
    try {
      const audio = MB.audio;
      await audio.resume();
      if (audio.context.state !== 'running') throw new Error('Audio is suspended. Enable sound and try again.');
      record.detach = audio.tapMaster((left, right, rate) => {
        const take = record.take;
        const gain = 10 ** (record.gain / 20);
        const samples = new DataView(new ArrayBuffer(left.length * 4));
        let lPeak = 0, rPeak = 0;
        for (let i = 0; i < left.length; i++) {
          const l = left[i] * gain, r = right[i] * gain;
          lPeak = Math.max(lPeak, Math.abs(l));
          rPeak = Math.max(rPeak, Math.abs(r));
          samples.setInt16(i * 4, Math.round(clamp(l, -1, 1) * (l < 0 ? 32768 : 32767)), true);
          samples.setInt16(i * 4 + 2, Math.round(clamp(r, -1, 1) * (r < 0 ? 32768 : 32767)), true);
        }
        take.frames += left.length;
        take.parts.push(samples);
        record.peak = [lPeak, rPeak];
        if (take.frames >= rate * 300) finishTake(true);
      });
      record.take = newTake(audio.context.sampleRate);
      MB.announce('Recording the master mix');
    } catch (error) {
      MB.announce(`Could not start recording: ${error.message}`);
    } finally {
      record.pending = false;
      recordChanged();
    }
  }

  function playLoop(origin) {
    const audio = MB.audio;
    const now = audio.context.currentTime;
    const source = audio.context.createBufferSource();
    source.buffer = loop.buffer;
    source.loop = true;
    source.connect(audio.loopInput());
    const offset = ((now - origin) % source.buffer.duration + source.buffer.duration) % source.buffer.duration;
    source.start(Math.max(now, origin), origin > now ? 0 : offset);
    if (loop.player) { loop.player.stop(); loop.player.disconnect(); }
    loop.player = source;
    loop.origin = origin;
    audio.setLoopMix(loop.wet);
  }

  function stopLoop() {
    if (!loop.player) return;
    MB.audio.setLoopMix(0);
    loop.player.stop();
    loop.player.disconnect();
    loop.player = null;
  }

  function finishLoop(commit) {
    const capture = loop.capture;
    capture.detach();
    loop.capture = null;
    if (commit) {
      loop.undo = loop.buffer;
      loop.redo = null;
      loop.buffer = capture.buffer;
      playLoop(capture.origin);
      MB.announce(loop.undo ? 'Overdub added' : `${loop.beats}-beat loop playing`);
    } else {
      MB.announce('Capture canceled; previous loop unchanged');
    }
    paintGlobal();
    emit('looprecorder');
  }

  async function toggleLoopRecord() {
    if (loop.capture) { finishLoop(false); return; }
    if (loop.pending) return;
    const audio = MB.audio;
    loop.pending = true;
    paintGlobal();
    try {
      await audio.resume();
      const ctx = audio.context;
      if (ctx.state !== 'running') throw new Error('Audio is suspended. Enable sound and try again.');
      const now = ctx.currentTime;
      const clock = audio.clock();
      const beatSeconds = 60 / clock.bpm;
      const overdub = loop.buffer;
      const duration = overdub?.duration ?? loop.beats * beatSeconds;
      const target = overdub && loop.player ? loop.origin + (Math.floor((now - loop.origin) / duration) + 1) * duration
        : now + (1 - clock.phase) * beatSeconds;
      const buffer = ctx.createBuffer(2, overdub?.length ?? Math.round(duration * ctx.sampleRate), ctx.sampleRate);
      const lOut = buffer.getChannelData(0), rOut = buffer.getChannelData(1);
      if (overdub) {
        lOut.set(overdub.getChannelData(0));
        rOut.set(overdub.getChannelData(1));
      }
      const capture = { buffer, frames: 0, origin: target, detach: null };
      capture.detach = audio.tapLoop(loop.source, (left, right, rate, startTime) => {
        const offset = capture.frames ? 0 : Math.max(0, Math.round((target - startTime) * rate));
        if (offset >= left.length) return;
        const count = Math.min(left.length - offset, buffer.length - capture.frames);
        for (let i = 0; i < count; i++) {
          lOut[capture.frames + i] += left[offset + i];
          rOut[capture.frames + i] += right[offset + i];
        }
        capture.frames += count;
        if (capture.frames === buffer.length) finishLoop(true);
      });
      loop.capture = capture;
      MB.announce(overdub ? 'Overdub starts on the next loop cycle' : 'Loop capture starts on the next beat');
    } catch (error) {
      MB.announce(`Could not capture loop: ${error.message}`);
    } finally {
      loop.pending = false;
      paintGlobal();
      emit('looprecorder');
    }
  }

  let drumKit;
  function drums(ctx) {
    if (drumKit) return drumKit;
    let seed = 157;
    const noise = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    };
    const sample = (duration, value) => {
      const buffer = ctx.createBuffer(1, Math.round(duration * ctx.sampleRate), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = value(i / ctx.sampleRate) * Math.min(1, i / 12, (data.length - i) / 24);
      return buffer;
    };
    let previous = 0;
    drumKit = {
      K: sample(.21, t => .65 * Math.sin(2 * Math.PI * (48 * t + 2.5 * (1 - Math.exp(-t * 56)))) * Math.exp(-t * 19)),
      C: sample(.14, t => .32 * noise() * Math.exp(-Math.max(0, t - .03) * 39) * (t < .03 ? .3 + .7 * Number(t % .011 < .0035) : 1)),
      h: sample(.075, t => {
        const current = noise(), high = (current - previous) * .18 * Math.exp(-t * 65);
        previous = current;
        return high;
      }),
    };
    return drumKit;
  }

  function patternPlayer(audio, unit, available, assigned, draw) {
    let name = defaultPattern, volume = defaultPatternVolume, gain = null, timer = null;
    let next = 0, step = 0, pending = false;
    const timeSteps = [];
    const connected = new Map();
    const context = () => audio.context;
    function route() {
      if (!gain) return;
      for (const deck of ['A', 'B', 'C', 'D']) {
        const active = assigned(deck);
        if (active === connected.has(deck)) continue;
        if (active) {
          const target = audio.patternInput(unit, deck);
          gain.connect(target);
          connected.set(deck, target);
        } else {
          gain.disconnect(connected.get(deck));
          connected.delete(deck);
        }
      }
    }
    function schedule() {
      const ctx = context(), now = ctx.currentTime, interval = 15 / audio.clock().bpm;
      if (next < now + .006) {
        const missed = Math.ceil((now + .006 - next) / interval);
        next += missed * interval;
        step += missed;
      }
      while (next < now + .09) {
        const index = step % 16;
        timeSteps.push({ index, time: next });
        for (const lane of patternSteps[name]) {
          const sample = drums(ctx)[lane[index]];
          if (!sample) continue;
          const source = ctx.createBufferSource();
          source.buffer = sample;
          source.connect(gain);
          source.start(next);
        }
        step++;
        next += interval;
      }
      while (timeSteps.length > 1 && timeSteps[1].time <= now) timeSteps.shift();
    }
    function stop() {
      if (!gain) return;
      clearInterval(timer);
      const stopped = gain;
      const now = context().currentTime;
      stopped.gain.cancelScheduledValues(now);
      stopped.gain.setTargetAtTime(0, now, .005);
      setTimeout(() => stopped.disconnect(), 35);
      connected.clear();
      timeSteps.length = 0;
      gain = timer = null;
    }
    return {
      get playing() { return gain !== null; },
      get pending() { return pending; },
      get name() { return name; },
      get volume() { return volume; },
      get step() { return timeSteps[0]?.time <= context()?.currentTime ? timeSteps[0].index : -1; },
      setName(value) { name = value; draw(); },
      setVolume(value) {
        volume = value;
        if (gain) gain.gain.setTargetAtTime(volume, context().currentTime, .01);
        draw();
      },
      route,
      stop,
      reset() { stop(); name = defaultPattern; volume = defaultPatternVolume; },
      async toggle() {
        if (gain) { stop(); draw(); return; }
        pending = true;
        draw();
        try {
          await audio.resume();
          if (!available()) return;
          const ctx = context();
          if (ctx.state !== 'running') throw new Error('Audio is suspended.');
          const clock = audio.clock();
          next = ctx.currentTime + Math.max(.012, (1 - clock.phase) * (60 / clock.bpm));
          step = 0;
          gain = ctx.createGain();
          gain.gain.value = volume;
          route();
          schedule();
          timer = setInterval(schedule, 25);
        } catch (error) {
          stop();
          MB.announce(`Could not start Pattern Player: ${error.message}`);
        } finally {
          pending = false;
          draw();
        }
      },
    };
  }

  const slotMarkup = (unit, slot) => `<div class="mbg-fx-slot" data-fx-slot="${slot}" role="group" aria-label="FX Unit ${unit} slot ${slot}">
    <input type="range" min="0" max="1" step=".01" data-slot-amount aria-label="FX Unit ${unit} slot ${slot} amount">
    <select data-slot-type aria-label="FX Unit ${unit} slot ${slot} effect">${fxTypeOptions}</select>
    <button type="button" data-slot-on aria-label="Enable FX Unit ${unit} slot ${slot}" aria-pressed="false">●</button>
    <button type="button" data-slot-reset title="Reset slot" aria-label="Reset FX Unit ${unit} slot ${slot}">↺</button>
  </div>`;

  const fxMarkup = unit => `<section class="mbg-panel mbg-fx" data-g-fx="${unit}" aria-label="FX Unit ${unit}">
    <div class="mbg-fx-menu"><div class="mbg-fx-mode"><span class="mbg-unit">${unit}<span data-fx-mode-mark>·</span></span><select data-fx-mode aria-label="FX Unit ${unit} mode" title="FX Unit ${unit} mode">${fxModeOptions}</select></div><button type="button" data-fx-unit-reset title="Reset FX Unit ${unit}" aria-label="Reset FX Unit ${unit}">↺</button></div>
    <div class="mbg-fx-mix">${knob('D/W', 'fx-wet', `FX Unit ${unit} dry/wet`)}<button type="button" data-fx-on aria-label="FX Unit ${unit} on" aria-pressed="false">ON</button></div>
    <div class="mbg-fx-select"><select data-fx-type aria-label="FX Unit ${unit} effect">${fxTypeOptions}</select>
      <label class="mbg-pattern-select" data-fx-pattern-control title="Generated 808 kit" hidden><select data-fx-pattern-name aria-label="FX Unit ${unit} pattern (808 kit)">${Object.keys(patternSteps).map(name => option(name, name)).join('')}</select></label>
      <div class="mbg-assign" data-fx-routing role="group" aria-label="Assign FX Unit ${unit} to a deck"></div></div>
    <div class="mbg-fx-param">${knob('AMT', 'fx-amount', `FX Unit ${unit} amount`)}<button type="button" data-fx-reset aria-label="Reset FX Unit ${unit} amount">RST</button></div>
    <div class="mbg-fx-group" data-fx-group hidden>${fxSlots.map(slot => slotMarkup(unit, slot)).join('')}</div>
    <div class="mbg-pattern-volume" data-fx-pattern-volume hidden>${knob('VOL', 'fx-pattern-vol', `FX Unit ${unit} pattern volume`)}<button type="button" data-fx-pattern-play aria-label="Play FX Unit ${unit} pattern" aria-pressed="false">▶</button></div>
    <div class="mbg-pattern-grid" data-fx-pattern-grid aria-hidden="true" hidden>${'<i></i>'.repeat(16)}</div>
  </section>`;
  const sourceOptions = '<option value="master">Main</option><option value="cue">Cue</option>';
  const tapeIcon = '<svg viewBox="0 0 18 24" aria-hidden="true"><circle cx="9" cy="6" r="3.5"/><circle cx="9" cy="18" r="3.5"/><path d="M12.5 6v12"/></svg>';
  const loopIcon = '<svg viewBox="0 0 18 24" aria-hidden="true"><path d="M5.5 7a3.5 3.5 0 0 1 7 0v11a3.5 3.5 0 0 1-7 0V9m-2 2 2-2 2 2"/></svg>';
  const fxButton = unit => `<button type="button" data-g-pane="fx${unit}" aria-controls="mbg-fx${unit}" aria-label="Show FX Unit ${unit}" aria-pressed="false">FX <span>${unit}</span></button>`;
  const fxPairButton = (first, second) => `<button type="button" class="mbg-pair-button" aria-controls="mbg-fx${first} mbg-fx${second}" aria-label="Show FX Units ${first} and ${second}" aria-pressed="true">FX</button>`;
  const fxPanel = unit => `<div class="mbg-fx-pane" id="mbg-fx${unit}">${fxMarkup(unit)}</div>`;

  MB.mountGlobal = container => {
    container.classList.add('mbg-global');
    container.innerHTML = `<div class="mbg-grid" aria-label="Global section">
      <section class="mbg-master" aria-label="Master Control">
        <div class="mbg-mode"><button type="button" data-clock-toggle="snap" aria-label="Snap cue and loop points" aria-pressed="true">SNAP</button><button type="button" data-clock-toggle="quant" aria-label="Quantize cue and loop jumps" aria-pressed="false">QUANT</button><button type="button" data-g-pref="External Sync" title="External synchronization is not connected" aria-label="Link connection settings">LINK</button></div>
        <div class="mbg-clock">
          <div class="mbg-clock-tools"><button type="button" data-clock-tap title="Tap successive beats to set the internal tempo">TAP</button><button type="button" data-clock-step="-.1" aria-label="Decrease Master tempo">−</button><button type="button" data-clock-step=".1" aria-label="Increase Master tempo">+</button></div>
          <input data-clock-bpm type="text" inputmode="decimal" aria-label="Master Clock tempo" title="Type a tempo from 40 to 240 BPM; Enter applies it">
          <div class="mbg-clock-modes"><button type="button" data-clock-mode="auto" aria-label="Auto Tempo Master" aria-pressed="false">AUTO</button><button type="button" data-clock-mode="internal" aria-label="Internal Tempo Master" aria-pressed="false">MASTER</button></div>
        </div>
        <div class="mbg-master-out">${knob('MAIN', 'master-level', 'Main output volume')}<button type="button" class="mbg-limiter" data-master-limit aria-pressed="false">LIMITER</button></div>
      </section>
      <div class="mbg-switch mbg-left" role="group" aria-label="Left Global panel">${fxPairButton(1, 3)}${fxButton(1)}${fxButton(3)}<button type="button" data-g-pane="loop" aria-controls="mbg-loop" title="Loop Recorder" aria-label="Show Loop Recorder" aria-pressed="false">${loopIcon}</button></div>
      <div class="mbg-left-well">${fxPanel(1)}${fxPanel(3)}
      <section class="mbg-panel mbg-recorder" id="mbg-loop" aria-label="Loop Recorder" hidden>
        <span class="mbg-caption">LOOP RECORDER</span>
        <div class="mbg-loop-strip">${knob('DRY/WET', 'loop-wet', 'Loop Recorder dry/wet')}
          <div class="mbg-loop-display"><div class="mbg-loop-progress"><progress data-loop-progress max="1" value="0" aria-label="Loop Recorder progress"></progress><span data-loop-readout>4</span></div>
          <label class="mbg-source">SOURCE: <select data-loop-source aria-label="Loop recording source">${sourceOptions}</select></label></div>
          <div class="mbg-button-bank"><button type="button" data-loop-size title="Cycle loop size" aria-label="Cycle loop size">SIZE</button><button type="button" data-loop-delete aria-label="Delete captured loop">DEL</button>
          <button type="button" class="mbg-red" data-loop-rec aria-label="Record loop" aria-pressed="false">●</button><button type="button" data-loop-play aria-label="Play captured loop" aria-pressed="false">▶</button></div>
          <div class="mbg-button-stack"><button type="button" data-loop-undo>Undo</button><button type="button" data-loop-redo>Redo</button></div>
        </div>
      </section></div>
      <div class="mbg-switch mbg-right" role="group" aria-label="Right Global panel">${fxPairButton(2, 4)}${fxButton(2)}${fxButton(4)}<button type="button" data-g-pane="tape" aria-controls="mbg-tape" title="Audio Recorder" aria-label="Show Audio Recorder" aria-pressed="false">${tapeIcon}</button></div>
      <div class="mbg-right-well">${fxPanel(2)}${fxPanel(4)}
      <section class="mbg-panel mbg-recorder" id="mbg-tape" aria-label="Audio Recorder" hidden>
        <span class="mbg-caption">AUDIO RECORDER</span>
        <div class="mbg-tape-strip"><div class="mbg-button-stack"><button type="button" data-g-pref="Broadcasting" title="Broadcasting is unavailable locally" aria-label="Broadcast settings">◉</button><button type="button" class="mbg-red" data-tape-rec aria-label="Record master mix" aria-pressed="false">●</button></div>
          ${knob('GAIN', 'record-gain', 'Audio Recorder gain', -18, 12, .5)}
          <div class="mbg-tape-display"><div class="mbg-tape-readout"><span data-tape-time>Not Rec.</span><a data-download hidden>WAV ↓</a></div><div class="mbg-meter hid-meter-bank" data-tape-meter aria-label="Stereo recording levels" role="img"><span>L</span><i class="hid-meter-lane hid-meter-horizontal hid-meter-stretch hid-meter-ticks"><span class="hid-meter-live"></span></i><span>R</span><i class="hid-meter-lane hid-meter-horizontal hid-meter-stretch hid-meter-ticks"><span class="hid-meter-live"></span></i></div></div>
          <button type="button" data-tape-cut aria-label="Cut to a new recording">CUT</button>
        </div>
      </section></div>
    </div>`;
    const q = selector => container.querySelector(selector);
    const audio = MB.audio;
    const paneBanks = ['left', 'right'].map(side => {
      const bank = q(`.mbg-${side}`);
      const pairButton = bank.querySelector('.mbg-pair-button');
      const buttons = [...bank.querySelectorAll('[data-g-pane]')];
      const panels = buttons.map(button => q(`#${button.getAttribute('aria-controls')}`));
      let active = 0, previousFx = 0;
      buttons.forEach((button, index) => { button.onclick = () => {
        active = index;
        if (index !== 2) previousFx = index;
        paintGlobal();
      }; });
      pairButton.onclick = () => { active = previousFx; paintGlobal(); };
      return count => {
        const four = count === 4;
        const visible = !four && active === 1 ? 0 : active;
        bank.classList.toggle('mbg-four-units', four);
        pressed(pairButton, visible !== 2);
        buttons[1].hidden = !four;
        panels[0].hidden = visible === 2;
        panels[1].hidden = !four || visible === 2;
        panels[2].hidden = visible !== 2;
        for (const [index, button] of buttons.entries()) {
          panels[index].toggleAttribute('data-secondary-pane', index !== visible);
          pressed(button, index === visible);
        }
      };
    });
    const bpm = q('[data-clock-bpm]');
    const main = q('[data-master-level]');
    const limit = q('[data-master-limit]');
    const mode = [...container.querySelectorAll('[data-clock-mode]')];
    const toggles = [...container.querySelectorAll('[data-clock-toggle]')];
    const rec = q('[data-tape-rec]'), cut = q('[data-tape-cut]'), readout = q('[data-tape-time]');
    const meter = q('[data-tape-meter]'), download = q('[data-download]');
    const loopPanel = q('#mbg-loop'), tapePanel = q('#mbg-tape'), recordGain = q('[data-record-gain]');
    const lq = selector => loopPanel.querySelector(`[data-loop-${selector}]`);
    const loopUi = Object.fromEntries(['wet', 'progress', 'readout', 'source', 'size', 'delete', 'rec', 'play', 'undo', 'redo'].map(key => [key, lq(key)]));
    const units = fxUnits.map(unit => {
      const root = q(`[data-g-fx="${unit}"]`);
      const get = key => root.querySelector(`[data-fx-${key}]`);
      const patch = values => audio.setFX(unit, values);
      const [on, type, reset, wet, amount, modeSelect, modeMark, group, unitReset, patternSet, patternVolume, patternName, patternVol, patternPlay, patternGrid] =
        ['on', 'type', 'reset', 'wet', 'amount', 'mode', 'mode-mark', 'group', 'unit-reset', 'pattern-control', 'pattern-volume', 'pattern-name', 'pattern-vol', 'pattern-play', 'pattern-grid'].map(get);
      const cells = [...patternGrid.children];
      const amountLabel = amount.closest('.mbg-knob').lastElementChild;
      const wetControl = wet.closest('.mbg-fx-mix'), amountControl = amount.closest('.mbg-fx-param');
      let lastStep = -1;
      on.onclick = () => patch({ enabled: !audio.getFX(unit).enabled });
      type.onchange = () => patch({ type: type.value });
      const { wet: initialWet, amount: initialAmount, slots: initialSlots } = audio.getFX(unit);
      reset.onclick = () => patch({ amount: initialAmount });
      wireKnob(wet, initialWet, value => patch({ wet: value }));
      wireKnob(amount, initialAmount, value => patch({ amount: value }));
      const slotControls = fxSlots.map(slot => {
        const item = group.querySelector(`[data-fx-slot="${slot}"]`);
        const slider = item.querySelector('[data-slot-amount]');
        const select = item.querySelector('[data-slot-type]');
        const toggle = item.querySelector('[data-slot-on]');
        const resetSlot = item.querySelector('[data-slot-reset]');
        const update = values => audio.setFXSlot(unit, slot, values);
        slider.oninput = () => update({ amount: Number(slider.value) });
        slider.ondblclick = () => update({ amount: initialSlots[slot - 1].amount });
        select.onchange = () => update({ type: select.value });
        toggle.onclick = () => update({ enabled: !audio.getFX(unit).slots[slot - 1].enabled });
        resetSlot.onclick = () => update(initialSlots[slot - 1]);
        return state => {
          fitValue(select, state.type);
          fitValue(slider, state.amount);
          slider.style.setProperty('--mbg-amount', percent(state.amount));
          slider.setAttribute('aria-valuetext', percent(state.amount));
          slider.title = `${effects[state.type][0]} amount: ${percent(state.amount)} · Double-click to reset`;
          pressed(toggle, state.enabled);
        };
      });
      const mask = 1 << (unit - 1);
      get('routing').innerHTML = ['A', 'B', 'C', 'D'].map(deck => `<button type="button" data-fx-deck="${deck}" aria-label="Assign FX Unit ${unit} to Deck ${deck}" aria-pressed="false">${deck}</button>`).join('');
      const assignments = [...root.querySelectorAll('[data-fx-deck]')];
      for (const button of assignments) button.onclick = () => {
        const deck = button.dataset.fxDeck;
        audio.setChannel(deck, { fx: audio.getDeck(deck).channel.fx ^ mask });
      };
      const assigned = deck => deck.charCodeAt(0) - 65 < MB.deckCount() && Boolean(audio.getDeck(deck).channel.fx & mask);
      const pattern = patternPlayer(
        audio, unit,
        () => unit <= audio.getFXUnitCount() && audio.getFX(unit).mode === 'pattern',
        assigned, () => paintGlobal()
      );
      unitReset.onclick = () => { pattern.reset(); audio.resetFX(unit); };
      modeSelect.onchange = () => patch({ mode: modeSelect.value });
      patternName.onchange = () => pattern.setName(patternName.value);
      wireKnob(patternVol, defaultPatternVolume, value => pattern.setVolume(value));
      patternPlay.onclick = () => pattern.toggle();
      function tick() {
        if (root.dataset.fxRenderer !== 'pattern' || root.parentElement.hidden) return;
        const step = pattern.step;
        if (step === lastStep) return;
        if (lastStep >= 0) cells[lastStep].removeAttribute('data-playhead');
        if (step >= 0) cells[step].setAttribute('data-playhead', '');
        lastStep = step;
      }
      return { tick, draw(count) {
        const state = audio.getFX(unit);
        const patternMode = state.mode === 'pattern';
        const groupMode = state.mode === 'group';
        if ((!patternMode || unit > count) && pattern.playing) pattern.stop();
        else if (patternMode && unit <= count) pattern.route();
        if (unit > count || root.parentElement.hidden) return;
        root.dataset.fxRenderer = state.mode;
        fitValue(modeSelect, state.mode);
        setText(modeMark, groupMode || patternMode ? '⋮' : '·');
        modeSelect.disabled = unitReset.disabled = pattern.pending;
        wetControl.hidden = patternMode;
        amountControl.hidden = type.hidden = state.mode !== 'single';
        group.hidden = !groupMode;
        patternSet.hidden = patternVolume.hidden = patternGrid.hidden = !patternMode;
        if (patternMode) {
          fitValue(patternName, pattern.name);
          drawKnob(patternVol, pattern.volume, percent(pattern.volume));
          const anyAssigned = assignments.some(button => assigned(button.dataset.fxDeck));
          patternPlay.disabled = pattern.pending || (!pattern.playing && !anyAssigned);
          patternPlay.title = anyAssigned ? 'Play or stop the 808 pattern' : 'Assign this unit to a deck first';
          setText(patternPlay, pattern.playing ? '■' : '▶');
          patternPlay.setAttribute('aria-label', `${pattern.playing ? 'Stop' : 'Play'} FX Unit ${unit} pattern`);
          pressed(patternPlay, pattern.playing);
          const lanes = patternSteps[pattern.name];
          cells.forEach((cell, i) => cell.toggleAttribute('data-note', lanes.some(lane => lane[i] !== '.')));
          tick();
        } else {
          pressed(on, state.enabled);
          setText(on, state.enabled ? 'ON' : 'OFF');
          drawKnob(wet, state.wet, percent(state.wet));
          if (groupMode) slotControls.forEach((drawSlot, index) => drawSlot(state.slots[index]));
          else {
            fitValue(type, state.type);
            const [, parameter] = effects[state.type];
            const parameterName = `FX Unit ${unit} ${parameter.toLowerCase()}`;
            setText(amountLabel, parameter);
            amount.setAttribute('aria-label', parameterName);
            reset.setAttribute('aria-label', `Reset ${parameterName}`);
            drawKnob(amount, state.amount, percent(state.amount));
          }
        }
        for (const [index, button] of assignments.entries()) {
          button.hidden = index >= MB.deckCount();
          pressed(button, assigned(button.dataset.fxDeck));
        }
      } };
    });
    container.querySelectorAll('[data-g-pref]').forEach(button => { button.onclick = () => MB.openPreferences(button.dataset.gPref); });
    for (const toggle of toggles) toggle.onclick = () => {
      const key = toggle.dataset.clockToggle;
      clockOptions[key] = !clockOptions[key];
      emit('transport');
    };
    for (const button of mode) button.onclick = () => audio.setClock({ source: button.dataset.clockMode });
    const changeTempo = value => {
      audio.setClock({ source: 'internal', bpm: clamp(Math.round(value * 100) / 100, 40, 240) });
      bpm.value = audio.clock().bpm.toFixed(2);
    };
    let tempoCanceled = false;
    bpm.onchange = () => {
      if (tempoCanceled) return;
      const value = Number(bpm.value.trim().replace(',', '.'));
      if (bpm.value.trim() && Number.isFinite(value)) changeTempo(value);
      else bpm.value = audio.clock().bpm.toFixed(2);
    };
    bpm.onkeydown = event => {
      if (event.key === 'Enter') { event.preventDefault(); bpm.blur(); }
      if (event.key === 'Escape') {
        event.stopPropagation();
        tempoCanceled = true;
        bpm.value = audio.clock().bpm.toFixed(2);
        bpm.blur();
        tempoCanceled = false;
      }
    };
    for (const button of container.querySelectorAll('[data-clock-step]')) {
      button.onclick = () => changeTempo(audio.clock().bpm + Number(button.dataset.clockStep));
    }
    let tapAt = -Infinity, intervals = [];
    q('[data-clock-tap]').onclick = () => {
      const now = performance.now(), delta = now - tapAt;
      tapAt = now;
      if (delta < 250 || delta > 1500) { intervals = []; return; }
      intervals.push(delta);
      if (intervals.length > 4) intervals.shift();
      changeTempo(60000 * intervals.length / intervals.reduce((sum, interval) => sum + interval, 0));
    };
    limit.onclick = () => audio.setMixer({ limiter: !audio.getMixer().limiter });
    wireKnob(main, audio.getMixer().master, master => audio.setMixer({ master }));
    rec.onclick = toggleRecording;
    cut.onclick = () => finishTake(true);
    wireKnob(recordGain, 0, gain => { record.gain = gain; paintGlobal(); });
    wireKnob(loopUi.wet, .5, wet => { loop.wet = wet; if (loop.player) audio.setLoopMix(wet); paintGlobal(); });
    loopUi.source.onchange = () => { loop.source = loopUi.source.value; paintGlobal(); };
    loopUi.size.onclick = () => { loop.beats = sizes[(sizes.indexOf(loop.beats) + 1) % sizes.length]; paintGlobal(); };
    loopUi.rec.onclick = toggleLoopRecord;
    loopUi.play.onclick = () => {
      if (loop.player) stopLoop();
      else playLoop(audio.context.currentTime);
      paintGlobal();
    };
    loopUi.delete.onclick = () => {
      stopLoop();
      loop.buffer = loop.undo = loop.redo = null;
      paintGlobal();
      MB.announce('Captured loop deleted');
    };
    const restoreLoop = direction => {
      const previous = loop.buffer;
      loop.buffer = loop[direction];
      loop[direction] = null;
      loop[direction === 'undo' ? 'redo' : 'undo'] = previous;
      if (loop.player) playLoop(loop.origin);
      paintGlobal();
      MB.announce(direction === 'undo' ? 'Overdub undone' : 'Overdub restored');
    };
    loopUi.undo.onclick = () => restoreLoop('undo');
    loopUi.redo.onclick = () => restoreLoop('redo');

    paintGlobal = () => {
      const mixer = audio.getMixer(), clock = audio.clock();
      if (document.activeElement !== bpm) fitValue(bpm, clock.bpm.toFixed(2));
      bpm.setAttribute('aria-description', clock.source === 'internal' ? 'Internal clock' : `Following Deck ${clock.source}`);
      for (const button of mode) pressed(button, clock.mode === button.dataset.clockMode);
      for (const toggle of toggles) pressed(toggle, clockOptions[toggle.dataset.clockToggle]);
      drawKnob(main, mixer.master, gainDb(mixer.master));
      pressed(limit, mixer.limiter);
      const count = audio.getFXUnitCount();
      for (const draw of paneBanks) draw(count);
      for (const unit of units) unit.draw(count);
      const last = record.files[0];
      rec.disabled = record.pending;
      cut.disabled = !(record.take && record.take.frames);
      pressed(rec, record.take);
      rec.setAttribute('aria-label', record.take ? 'Stop recording master mix' : 'Record master mix');
      drawKnob(recordGain, record.gain, signedDb(record.gain));
      download.hidden = !last;
      if (last) { download.href = last.url; download.download = last.name; download.title = last.name; }
      const loopBusy = Boolean(loop.capture || loop.pending);
      loopUi.rec.disabled = loop.pending;
      loopUi.rec.setAttribute('aria-label', loop.capture ? 'Cancel loop capture' : loop.buffer ? 'Record overdub' : 'Record loop');
      loopUi.play.setAttribute('aria-label', loop.player ? 'Stop captured loop' : 'Play captured loop');
      pressed(loopUi.rec, loop.capture);
      pressed(loopUi.play, loop.player);
      loopUi.source.disabled = loopBusy;
      fitValue(loopUi.source, loop.source);
      loopUi.size.disabled = loopBusy || Boolean(loop.buffer);
      loopUi.play.disabled = loopBusy || !loop.buffer;
      loopUi.delete.disabled = loopBusy || !loop.buffer;
      loopUi.undo.disabled = loopBusy || !loop.undo;
      loopUi.redo.disabled = loopBusy || !loop.redo;
      drawKnob(loopUi.wet, loop.wet, percent(loop.wet));
      paintTime();
    };
    const paintTime = () => {
      if (document.activeElement !== bpm) fitValue(bpm, audio.clock().bpm.toFixed(2));
      for (const unit of units) unit.tick();
      if (!tapePanel.hidden) {
        const live = record.take;
        setText(readout, record.pending ? 'Starting…' : live ? `${elapsed(live.frames / live.rate)}  ·  ${sizeText(live.frames * 4 + 44)}` : 'Not Rec.');
        const gain = 10 ** (record.gain / 20);
        drawMeter(meter, record.peak ?? audio.meters().master.map(peak => peak * gain));
        cut.disabled = !(live && live.frames);
      }
      if (!loopPanel.hidden) {
        const capture = loop.capture;
        const progress = capture ? capture.frames / capture.buffer.length : loop.player
          ? Math.max(0, (audio.context.currentTime - loop.origin) % loop.buffer.duration) / loop.buffer.duration : 0;
        loopUi.progress.value = progress;
        setText(loopUi.readout, capture ? capture.frames ? `${loop.beats} · REC` : `${loop.beats} · WAIT` : String(loop.beats));
      }
    };
    MB.events.addEventListener('tick', paintTime);
    MB.events.addEventListener('transport', paintGlobal);
    MB.events.addEventListener('layout', paintGlobal);
    paintGlobal();
  };

  function savedFiles(container) {
    if (!record.files.length) {
      const empty = document.createElement('li');
      empty.textContent = 'No takes yet. Open the Audio Recorder to record the master mix.';
      container.replaceChildren(empty);
      return;
    }
    container.replaceChildren(...record.files.map(file => {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.href = file.url;
      link.download = file.name;
      link.textContent = file.name;
      const duration = document.createElement('span');
      duration.textContent = elapsed(file.seconds);
      row.append(link, duration);
      return row;
    }));
  }

  MB.mountPreferences = dialog => {
    dialog.classList.add('mbg-preferences');
    dialog.setAttribute('aria-labelledby', 'mbg-pref-title');
    const audio = MB.audio;
    const section = (label, content) => `<section class="mbg-pref-section"><h3>${label}</h3>${content}</section>`;
    const row = (label, content) => `<label class="mbg-pref-row"><span>${label}</span>${content}</label>`;
    const note = text => `<p class="mbg-pref-note">${text}</p>`;
    const unavailable = (heading, text) => `${section(heading, `<p class="mbg-disconnected">Not connected</p>${note(text)}`)}`;
    const pages = {
      'Audio Setup': section('Audio Setup', `${row('Audio Device', '<output>This Device · System default</output>')}${row('Sample Rate', '<output data-pref-rate>Not initialized</output>')}${row('Output Latency', '<output data-pref-latency>Not reported</output>')}<button type="button" data-pref-resume>Enable audio</button>${note('Device and buffer settings follow the browser and the operating system.')}`),
      'Output Routing': section('Mixing Mode', row('Mixer', '<output>Internal · External unavailable</output>'))
        + section('Local Output', `${row('Listen to', '<select data-pref-mix="device"><option value="master">Master</option><option value="cue">Headphones Cue</option></select>')}${note('This Device listens to one stereo bus at a time. Preview follows Headphones Cue. Changing the listening bus does not change the output feeds.')}`)
        + section('Output Record', note('The Audio Recorder always records the stereo Master feed, including the Loop Recorder. Cue is never recorded as a direct output.')),
      'Input Routing': unavailable('Audio Interface Inputs', 'External line and microphone input are not available in this local session.'),
      'External Sync': unavailable('External Clock Source', 'Ableton Link and MIDI Clock are unavailable here. Use the internal Master Clock or select a deck as Tempo Master. Clock bend and the audible metronome are not implemented.'),
      'Timecode Setup': unavailable('Timecode Inputs', 'Timecode decks, calibration and DVS hardware are not available in this local session.'),
      'Transport': section('Play Count', `${row('Min. Playtime', `<select data-pref-mix="historySeconds">${[2, 5, 10, 15, 30, 60].map(value => option(value, `${value} seconds`)).join('')}</select>`)}${note('History counts time contributing to Master, not time spent pre-listening in Cue.')}`),
      'Decks Layout': section('Deck Layout', `${row('Visible Decks', '<select data-pref-deck-count aria-label="Visible Decks"><option value="2">2 · A / B</option><option value="4">4 · A / B / C / D</option></select>')}${note('Use each deck’s header menu to change its type. Stem Decks require supplied stems; Live Input is not available.')}`),
      'Mixer': section('Levels', `${row('Master level', '<input type="range" min="0" max="1" step=".01" data-pref-mix="master">')}${row('Headroom', '<select data-pref-mix="headroom">' + [0, -3, -5, -6, -9, -12, -15, -18, -21, -24].map(value => option(value, `${value} dB`)).join('') + '</select>')}${row('Master limiter', '<input type="checkbox" data-pref-mix="limiter">')}`)
        + section('Crossfader', row('Curve', '<select data-pref-mix="curve"><option value="linear">Linear</option><option value="power">Equal power</option><option value="cut">Cut</option></select>')),
      'Effects': section('FX Unit Routing', `${row('Number of FX units', '<select data-pref-fx-count aria-label="Number of FX units"><option value="2">2 FX Units</option><option value="4">4 FX Units</option></select>')}${note('Units 1 and 3 share the left panel; units 2 and 4 share the right panel. Each can be assigned to any visible Mixer channel.')}`)
        + section('FX Panel Mode', `${fxUnits.map(unit => row(`FX Unit ${unit}`, `<select data-pref-fx-mode="${unit}" aria-label="FX Unit ${unit} mode">${fxModeOptions}</select>`)).join('')}${note('Single and Group use local insert effects. Pattern Player offers a fixed 808 kit. External Send and post-fader FX are unavailable.')}`),
      'Mix Recorder': section('Recordings', `${row('Source', '<output>Master · stereo 16-bit WAV</output>')}${row('Filename prefix', '<input type="text" data-pref-prefix maxlength="60" aria-label="Recording filename prefix">')}${note('Click CUT to begin another file without stopping. A long take starts a new file every five minutes. Download takes before closing Mix Booth.')}<ul class="mbg-file-list" data-pref-files></ul>`),
      'Loop Recorder': section('Capture', `${row('Source', `<select data-pref-loop="source">${sourceOptions}</select>`)}${row('Size', `<select data-pref-loop="beats">${sizes.map(size => option(size, `${size} beats`)).join('')}</select>`)}${note('Main takes the deck mix before the loop return; Cue takes the selected pre-fader sends. The first pass starts near the next beat, and an overdub starts at the next loop pass. Timing is approximate at browser audio-block boundaries.')}`),
      'Broadcasting': unavailable('Broadcast Server', 'Network broadcast and streaming services are unavailable. Use the Audio Recorder for a local WAV copy.'),
      'Layout Manager': section('Current Layout', row('Workspace layout', '<select data-pref-layout aria-label="Workspace layout"></select>')),
      'Controller Manager': unavailable('Device', 'MIDI mapping and hardware control are not available. The Keyboard page lists the controls that are available here.'),
      'Keyboard': section('Keyboard Reference', '<table class="mbg-shortcuts" aria-label="Keyboard reference"><tbody data-pref-keys></tbody></table>'),
    };
    dialog.innerHTML = `<header class="mbg-pref-title"><strong id="mbg-pref-title">Preferences</strong></header><div class="mbg-pref-body"><nav aria-label="Preferences pages">${Object.keys(pages).map((page, index) => `<button type="button" data-pref-page="${page}" ${index === 0 ? 'aria-current="true"' : ''}>${page}</button>`).join('')}</nav><div class="mbg-pref-main">${Object.entries(pages).map(([page, content], index) => `<div data-pref-content="${page}" ${index ? 'hidden' : ''}>${content}</div>`).join('')}</div></div><footer class="mbg-pref-footer"><button type="button" data-pref-close>Close</button></footer>`;
    const pageButtons = [...dialog.querySelectorAll('[data-pref-page]')];
    const pageContents = [...dialog.querySelectorAll('[data-pref-content]')];
    const settings = [...dialog.querySelectorAll('[data-pref-mix]')];
    const layout = dialog.querySelector('[data-pref-layout]');
    layout.replaceChildren(...Array.from(MB.el('booth-layout').options, item => item.cloneNode(true)));
    const deckCount = dialog.querySelector('[data-pref-deck-count]');
    const fxCount = dialog.querySelector('[data-pref-fx-count]');
    const fxModesInPrefs = [...dialog.querySelectorAll('[data-pref-fx-mode]')];
    const loopControls = [...dialog.querySelectorAll('[data-pref-loop]')];
    const rate = dialog.querySelector('[data-pref-rate]');
    const latency = dialog.querySelector('[data-pref-latency]');
    const resume = dialog.querySelector('[data-pref-resume]');
    const prefix = dialog.querySelector('[data-pref-prefix]');
    const files = dialog.querySelector('[data-pref-files]');
    const shortcuts = dialog.querySelector('[data-pref-keys]');
    let current = 'Audio Setup';
    function refresh() {
      const mix = audio.getMixer();
      for (const input of settings) {
        const value = mix[input.dataset.prefMix];
        if (input.type === 'checkbox') input.checked = value;
        else fitValue(input, value);
      }
      fitValue(layout, MB.getLayout());
      fitValue(deckCount, MB.deckCount());
      const count = audio.getFXUnitCount();
      fitValue(fxCount, count);
      for (const select of fxModesInPrefs) {
        const unit = Number(select.dataset.prefFxMode);
        select.disabled = unit > count;
        fitValue(select, audio.getFX(unit).mode);
      }
      for (const input of loopControls) {
        const key = input.dataset.prefLoop;
        fitValue(input, loop[key]);
        input.disabled = Boolean(loop.capture || loop.pending || (key === 'beats' && loop.buffer));
      }
      const context = audio.context;
      if (context) {
        setText(rate, `${(context.sampleRate / 1000).toFixed(1)} kHz`);
        if (context.outputLatency > 0) setText(latency, `${(context.outputLatency * 1000).toFixed(1)} ms`);
      }
      resume.disabled = context?.state === 'running';
      setText(resume, resume.disabled ? 'Audio enabled' : 'Enable audio');
    }
    function show(page) {
      current = page;
      for (const button of pageButtons) {
        if (button.dataset.prefPage === page) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      }
      for (const content of pageContents) content.hidden = content.dataset.prefContent !== page;
      refresh();
      if (page === 'Mix Recorder') savedFiles(files);
      if (page === 'Keyboard') {
        shortcuts.replaceChildren(...[
          ...(MB.shortcuts ?? []),
          { key: 'Tab / ⇧ Tab', label: 'Move through controls' },
          { key: 'Space / Enter', label: 'Activate a focused button; hold to audition on CUE or CUP' },
          { key: '← / →', label: 'On the track stripe: seek by one beat' },
          { key: 'Page Up / Page Down', label: 'On the track stripe: seek by four beats' },
          { key: 'Home / End', label: 'On the stripe or crossfader: jump to either end' },
          { key: 'Arrow keys', label: 'On a slider or knob: make a step adjustment' },
          { key: 'Esc', label: 'Close Preferences' },
        ].map(({ key, label }) => {
          const tr = document.createElement('tr'), name = document.createElement('th'), action = document.createElement('td');
          name.scope = 'row';
          name.textContent = key;
          action.textContent = label;
          tr.append(name, action);
          return tr;
        }));
      }
    }
    for (const button of pageButtons) button.onclick = () => show(button.dataset.prefPage);
    for (const input of settings) {
      const update = () => {
        const key = input.dataset.prefMix;
        const value = input.type === 'checkbox' ? input.checked : ['master', 'headroom', 'historySeconds'].includes(key) ? Number(input.value) : input.value;
        audio.setMixer({ [key]: value });
      };
      input.addEventListener(input.type === 'range' ? 'input' : 'change', update);
    }
    layout.onchange = () => MB.setLayout(layout.value);
    deckCount.onchange = () => { MB.setDeckCount(Number(deckCount.value)); refresh(); };
    fxCount.onchange = () => audio.setFXUnitCount(Number(fxCount.value));
    for (const select of fxModesInPrefs) select.onchange = () => audio.setFX(Number(select.dataset.prefFxMode), { mode: select.value });
    for (const input of loopControls) input.onchange = () => {
      const key = input.dataset.prefLoop;
      loop[key] = key === 'beats' ? Number(input.value) : input.value;
      paintGlobal();
    };
    resume.onclick = async () => {
      resume.disabled = true;
      try { await audio.resume(); }
      catch (error) { MB.announce(`Could not enable audio: ${error.message}`); }
      refresh();
    };
    prefix.value = record.prefix;
    prefix.oninput = () => { record.prefix = prefix.value; };
    MB.openPreferences = (page = current) => {
      show(Object.hasOwn(pages, page) ? page : 'Audio Setup');
      if (!dialog.open) dialog.showModal();
      pageButtons.find(button => button.dataset.prefPage === current).focus();
    };
    MB.closePreferences = () => { if (dialog.open) dialog.close(); };
    dialog.querySelector('[data-pref-close]').onclick = MB.closePreferences;
    for (const name of ['transport', 'layout', 'looprecorder']) MB.events.addEventListener(name, () => { if (dialog.open) refresh(); });
    MB.events.addEventListener('recording', () => { if (dialog.open && current === 'Mix Recorder') savedFiles(files); });
  };
})();
