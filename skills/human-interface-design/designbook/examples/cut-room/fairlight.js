(() => {
  'use strict';

  const app = window.resolve;
  const tracks = ['A1', 'A2'];
  const names = {A1: 'Location', A2: 'Rail bed', Main: 'Stereo out'};
  const fps = app.fps;
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const dbText = db => db > 0 ? `+${db.toFixed(1)}` : db.toFixed(1);
  const emptyMix = Object.fromEntries(tracks.map(track => [track, {db: 0, mute: false, solo: false}]));
  const audioTimeout = 1800;
  let root, ui, strips, timeline, waveKey;
  let context, run, animation;

  function stripMarkup(track) {
    const main = track === 'Main';
    return `<section class="fl-strip" data-strip="${track}" aria-label="${track} ${names[track]}">
      <button class="fl-strip-select" data-track="${track}" aria-pressed="false"><strong>${track}</strong><span>${names[track]}</span></button>
      <div class="fl-pair" aria-hidden="true"><span>L</span><span>R</span></div>
      <div class="fl-levels">
        <div class="fl-scale" aria-hidden="true"><span>0</span><span>−12</span><span>−24</span><span>−36</span><span>−48</span></div>
        <div class="fl-meter" aria-hidden="true"><i></i><i></i></div>
        ${main ? '' : `<input class="fl-fader" type="range" orient="vertical" min="-48" max="12" step="0.5" aria-label="${track} gain">`}
      </div>
      <span class="fl-peak" aria-label="${track} stereo peak in dBFS">−∞ / −∞</span>
      ${main ? '<span class="fl-strip-note">Summed mix</span>' : `<label class="fl-db"><input type="number" min="-48" max="12" step="0.5" required aria-label="${track} gain in dB"><span>dB</span></label>
      <div class="fl-routing"><button data-toggle="mute" aria-label="Mute ${track}" aria-pressed="false">M</button><button data-toggle="solo" aria-label="Solo ${track}" aria-pressed="false">S</button></div>`}
    </section>`;
  }

  function mount(section) {
    root = section;
    root.innerHTML = `<div class="fl-work">
      <div class="fl-top">
        <div class="fl-cue">
          <label>Timeline <select aria-label="Timeline"></select></label>
          <samp class="fl-clock"></samp>
          <div class="fl-transport">
            <button data-action="start" aria-label="Go to start" title="Go to start">|◀</button>
            <button data-action="play" aria-label="Play timeline" title="Play timeline">▶</button>
            <button data-action="stop" aria-label="Stop playback" title="Stop playback">■</button>
            <button data-action="undo">Undo</button>
          </div>
          <span class="fl-status" role="status"></span>
        </div>
        <figure class="fl-viewer"><canvas width="640" height="360" aria-label="Program picture"></canvas><figcaption>Program</figcaption></figure>
      </div>
      <div class="fl-timeline" role="group" aria-label="Audio timeline">
        <span class="fl-track-head fl-ruler-label">24 fps</span>
        <div class="fl-ruler"><div class="fl-ticks" aria-hidden="true"></div><input type="range" min="0" aria-label="Timeline playhead"></div>
        <button class="fl-track-head" data-track="A1" aria-pressed="false"><b>A1</b> Location</button>
        <div class="fl-lane" data-lane="A1"></div>
        <button class="fl-track-head" data-track="A2" aria-pressed="false"><b>A2</b> Rail bed</button>
        <div class="fl-lane" data-lane="A2"></div>
        <div class="fl-head-field" aria-hidden="true"><i></i></div>
      </div>
      <div class="fl-selection" aria-label="Selection">
        <span class="fl-selection-name"></span>
        <label class="fl-clip-gain">Clip gain <input type="number" min="-48" max="12" step="0.5" required aria-label="Selected clip gain in dB"> dB</label>
      </div>
    </div>
    <aside class="fl-mixer" aria-label="Mixer"><h2>Mixer</h2><div class="fl-bank">${[...tracks, 'Main'].map(stripMarkup).join('')}</div></aside>`;
    const query = selector => root.querySelector(selector);
    ui = {
      select: query('select'), picture: query('canvas'), status: query('.fl-status'), clock: query('.fl-clock'),
      play: query('[data-action="play"]'), stop: query('[data-action="stop"]'), start: query('[data-action="start"]'),
      undo: query('[data-action="undo"]'), scrub: query('.fl-ruler input'), ticks: query('.fl-ticks'),
      head: query('.fl-head-field'), location: query('[data-lane="A1"]'), bed: query('[data-lane="A2"]'),
      selected: query('.fl-selection-name'), clipGain: query('.fl-clip-gain input'),
    };
    strips = [...root.querySelectorAll('[data-strip]')].map(node => ({
      track: node.dataset.strip, bars: node.querySelectorAll('.fl-meter i'), peak: node.querySelector('.fl-peak'),
      fader: node.querySelector('.fl-fader'), db: node.querySelector('.fl-db input'),
    }));
    ui.select.addEventListener('change', () => app.openTimeline(ui.select.value));
    ui.play.addEventListener('click', play);
    ui.stop.addEventListener('click', () => stop());
    ui.start.addEventListener('click', () => seek(0));
    ui.undo.addEventListener('click', undo);
    ui.scrub.addEventListener('input', () => seek(ui.scrub.valueAsNumber));
    ui.ruler = ui.scrub.parentElement;
    ui.scrub.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      ui.scrub.focus();
      ui.scrub.setPointerCapture(event.pointerId);
      seekAt(event.clientX);
    });
    ui.scrub.addEventListener('pointermove', event => {
      if (ui.scrub.hasPointerCapture(event.pointerId)) seekAt(event.clientX);
    });
    ui.clipGain.addEventListener('change', () => changeClipGain(ui.clipGain));
    for (const strip of strips) {
      if (!strip.fader) continue;
      strip.fader.addEventListener('input', () => {
        const value = strip.fader.valueAsNumber;
        strip.db.value = value;
        strip.fader.setAttribute('aria-valuetext', `${dbText(value)} dB`);
      });
      strip.fader.addEventListener('change', () => changeGain(strip, strip.fader));
      strip.db.addEventListener('change', () => changeGain(strip, strip.db));
    }
    root.addEventListener('click', event => {
      const toggle = event.target.closest('[data-toggle]');
      const clip = event.target.closest('.fl-region');
      const track = event.target.closest('[data-track]');
      if (toggle) toggleRoute(toggle.closest('[data-strip]').dataset.strip, toggle.dataset.toggle);
      else if (clip) {
        selectTrack(clip.dataset.lane);
        timeline.view.clipId = clip.dataset.clip ?? null;
        seek(Number(clip.dataset.start));
        renderSelection();
      } else if (track) {
        selectTrack(track.dataset.track);
        renderSelection();
      }
    });
    root.addEventListener('keydown', event => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z' &&
          !event.target.matches('input[type="number"]')) {
        event.preventDefault();
        undo();
      } else if (event.code === 'Space' && !event.repeat && !event.target.closest('button, input, select')) {
        event.preventDefault();
        if (run) stop();
        else play();
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && run) stop(); });
  }

  function selectTrack(track) {
    timeline.view.audioTrack = track;
    if (track === 'A1' && !selectedClip()) timeline.view.clipId = app.clipAt(timeline, timeline.view.frame)?.id ?? null;
  }

  function selectedClip() {
    return timeline.clips.find(clip => clip.id === timeline.view.clipId);
  }

  function gainFrom(field, fallback) {
    return field.validity.valid ? field.valueAsNumber : fallback;
  }

  function changeGain({track}, field) {
    const current = timeline.mix[track].db;
    const db = gainFrom(field, current);
    if (db === current) return renderMix();
    app.change(timeline, `${track} Gain`, target => { target.mix[track].db = db; });
  }

  function changeClipGain(field) {
    const clip = selectedClip();
    if (!clip) return;
    const gain = gainFrom(field, clip.gain);
    if (gain === clip.gain) return renderSelection();
    app.change(timeline, 'Clip Gain', target => { target.clips.find(item => item.id === clip.id).gain = gain; });
  }

  function toggleRoute(track, key) {
    const mute = key === 'mute';
    const on = !timeline.mix[track][key];
    app.change(timeline, `${on ? (mute ? 'Mute' : 'Solo') : (mute ? 'Unmute' : 'Unsolo')} ${track}`, target => {
      target.mix[track][key] = on;
    });
  }

  function undo() {
    if (run) stop();
    const label = app.undo();
    if (label) ui.status.textContent = `Undid ${label}.`;
  }

  function renderSelection() {
    const track = timeline.view.audioTrack ?? 'A1';
    const clip = track === 'A1' ? selectedClip() : null;
    for (const button of root.querySelectorAll('[data-track]')) {
      button.setAttribute('aria-pressed', String(button.dataset.track === track));
    }
    for (const region of root.querySelectorAll('.fl-region')) {
      region.setAttribute('aria-pressed', String(region.dataset.lane === track && (track === 'A2' || region.dataset.clip === clip?.id)));
    }
    ui.selected.textContent = clip ? app.sources[clip.sourceId].name : `${track} · ${names[track]}`;
    ui.clipGain.parentElement.hidden = !clip;
    if (clip) ui.clipGain.value = clip.gain;
  }

  function renderMix() {
    const {mix} = timeline;
    const soloing = tracks.some(track => mix[track].solo);
    for (const {track, fader, db} of strips) {
      if (!fader) continue;
      const state = mix[track];
      fader.value = state.db;
      fader.setAttribute('aria-valuetext', `${dbText(state.db)} dB`);
      db.value = state.db;
      const node = fader.closest('[data-strip]');
      node.querySelector('[data-toggle="mute"]').setAttribute('aria-pressed', String(state.mute));
      node.querySelector('[data-toggle="solo"]').setAttribute('aria-pressed', String(state.solo));
      root.querySelector(`[data-lane="${track}"]`).classList.toggle('fl-suppressed', state.mute || (soloing && !state.solo));
    }
  }

  function waveform(seconds, sample) {
    const bins = 144;
    const segments = [];
    for (let x = 0; x < bins; x++) {
      let lo = 0, hi = 0;
      for (let i = 0; i < 23; i++) {
        const t = seconds * (x + (i + .5) / 23) / bins;
        const value = sample(t);
        lo = Math.min(lo, value);
        hi = Math.max(hi, value);
      }
      segments.push(`M${x + .5} ${(24 - hi * 80).toFixed(1)}V${(24 - lo * 80).toFixed(1)}`);
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${bins} 48`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', segments.join(''));
    svg.append(path);
    return svg;
  }

  function region(track, clip, start, end, total, name, sample) {
    const button = document.createElement('button');
    button.className = 'fl-region';
    button.dataset.lane = track;
    button.dataset.start = start;
    if (clip) button.dataset.clip = clip.id;
    button.style.left = `${100 * start / total}%`;
    button.style.width = `${100 * (end - start) / total}%`;
    button.setAttribute('aria-label', `${track} ${name}, ${app.tc(start)}`);
    button.title = `${name} · ${app.tc(start)}`;
    const caption = document.createElement('span');
    caption.textContent = name;
    button.append(caption, waveform((end - start) / fps, sample));
    return button;
  }

  function renderWaves() {
    const total = app.length(timeline);
    const key = JSON.stringify([timeline.id, timeline.bedFrames, total, timeline.clips.map(c => [c.id, c.sourceId, c.inFrame, c.outFrame])]);
    if (key === waveKey) return;
    waveKey = key;
    const starts = app.starts(timeline);
    ui.location.replaceChildren(...timeline.clips.map((clip, i) => region('A1', clip,
      starts[i], starts[i + 1], total, app.sources[clip.sourceId].name,
      t => app.sampleSource(clip.sourceId, clip.inFrame / fps + t, 0))));
    if (timeline.bedFrames) {
      const dry = {mix: emptyMix, bedFrames: timeline.bedFrames};
      ui.bed.replaceChildren(region('A2', null, 0, timeline.bedFrames, total, names.A2,
        t => app.sampleTrack(dry, t, 0, 'A2')));
    } else ui.bed.replaceChildren();
    const ticks = total ? Math.min(4, total) : 0;
    ui.ticks.replaceChildren(...Array.from({length: ticks + 1}, (_, i) => {
      const tick = document.createElement('span');
      tick.style.left = `${ticks ? i * 100 / ticks : 0}%`;
      tick.textContent = app.tc(ticks ? Math.round(i * total / ticks) : 0).slice(3);
      return tick;
    }));
  }

  function showFrame() {
    const total = app.length(timeline);
    const frame = timeline.view.frame;
    const timecode = app.tc(frame);
    ui.clock.textContent = timecode;
    ui.scrub.value = frame;
    ui.scrub.setAttribute('aria-valuetext', timecode);
    ui.head.style.setProperty('--fl-frame', `${100 * frame / (total || 1)}%`);
    app.draw(ui.picture, timeline, frame);
  }

  function seekAt(clientX) {
    const bounds = ui.ruler.getBoundingClientRect();
    const frame = Math.floor((clientX - bounds.left) / bounds.width * app.length(timeline));
    if (frame !== timeline.view.frame || run) seek(frame);
  }

  function seek(frame) {
    if (run) stop(false);
    timeline.view.frame = clamp(frame, 0, Math.max(0, app.length(timeline) - 1));
    showFrame();
  }

  function renderTransport() {
    const total = app.length(timeline);
    ui.play.disabled = !total || Boolean(run);
    ui.stop.disabled = !run;
    ui.start.disabled = !total;
    ui.scrub.disabled = !total;
    ui.scrub.max = Math.max(0, total - 1);
    ui.undo.disabled = !app.canUndo(timeline);
  }

  function measure(seconds) {
    for (const {track, bars, peak} of strips) {
      let text = '';
      for (let channel = 0; channel < 2; channel++) {
        let amplitude = 0;
        if (seconds !== null) {
          for (let i = 0; i < 112; i++) {
            const time = seconds + i / 4096;
            const sample = track === 'Main' ? app.sampleAudio(timeline, time, channel)
              : app.sampleTrack(timeline, time, channel, track);
            amplitude = Math.max(amplitude, Math.abs(sample));
          }
        }
        const db = amplitude > 0 ? 20 * Math.log10(amplitude) : -Infinity;
        bars[channel].style.setProperty('--fl-peak', `${clamp(100 * (db + 48) / 48, 0, 100)}%`);
        text += `${channel ? ' / ' : ''}${db < -48 ? '−∞' : Math.round(db)}`;
      }
      if (peak.textContent !== text) peak.textContent = text;
    }
  }

  function dispose(node) {
    if (!node) return;
    node.onended = null;
    try {
      node.stop();
    } catch (error) {
      if (error.name !== 'InvalidStateError') ui.status.textContent = `Could not stop audio: ${error.message}`;
    } finally {
      try {
        node.disconnect();
      } catch (error) {
        ui.status.textContent = `Could not disconnect audio: ${error.message}`;
      }
    }
  }

  function stop(updateFrame = true, restoreFocus = true) {
    const stopped = run;
    if (!stopped) return;
    const focusTransport = restoreFocus && updateFrame && document.activeElement === ui.stop;
    run = null;
    clearTimeout(stopped.watch);
    cancelAnimationFrame(animation);
    if (stopped.node && stopped.started && updateFrame) {
      timeline.view.frame = clamp(Math.floor(audioFrame(stopped)), 0, app.length(timeline) - 1);
    }
    dispose(stopped.node);
    measure(null);
    renderTransport();
    if (focusTransport && !ui.play.disabled) ui.play.focus({preventScroll: true});
    if (updateFrame) showFrame();
  }

  function audioFrame(request = run) {
    return request.startFrame + (context.currentTime - request.startedAt) * fps;
  }

  function failPlayback(request, reason) {
    if (run !== request) return;
    stop();
    ui.status.textContent = `Audio playback unavailable: ${reason}`;
  }

  function scheduleSound(frame) {
    const request = run;
    const buffer = app.audioBuffer(context, timeline, {startFrame: frame});
    dispose(request.node);
    request.node = null;
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(context.destination);
    const start = context.currentTime;
    node.onended = () => {
      if (run !== request || request.node !== node) return;
      if (context.currentTime < start + buffer.duration - .05 || context.currentTime <= start) {
        failPlayback(request, 'the audio source ended before the output clock reached its end.');
        return;
      }
      node.disconnect();
      request.node = null;
      timeline.view.frame = app.length(timeline) - 1;
      stop();
    };
    request.startFrame = frame;
    request.startedAt = start;
    request.node = node;
    node.start(0);
  }

  function watchAudio(request) {
    const time = context.currentTime;
    request.watch = setTimeout(() => {
      if (run !== request) return;
      if (context.state !== 'running') {
        failPlayback(request, `the audio context is ${context.state}; the browser has not enabled audio output.`);
      } else if (context.currentTime <= time) {
        failPlayback(request, 'the audio context is running but its output clock is not advancing.');
      } else {
        watchAudio(request);
      }
    }, audioTimeout);
  }

  function advance() {
    const request = run;
    if (!request?.node) return;
    try {
      const position = audioFrame(request);
      if (context.state === 'running' && position > request.startFrame) {
        request.started = true;
        const frame = Math.min(app.length(timeline) - 1, Math.floor(position));
        if (frame !== timeline.view.frame) {
          timeline.view.frame = frame;
          showFrame();
        }
        measure(position / fps);
      }
      animation = requestAnimationFrame(advance);
    } catch (error) {
      failPlayback(request, error.message);
    }
  }

  function play() {
    const total = app.length(timeline);
    if (!total || run) return;
    const request = {node: null, started: false};
    run = request;
    ui.status.textContent = '';
    const focusTransport = document.activeElement === ui.play;
    renderTransport();
    if (focusTransport) ui.stop.focus({preventScroll: true});
    try {
      context ??= new AudioContext();
      const resume = context.resume();
      resume.catch(error => failPlayback(request, error.message));
      // Queue the source in the user activation, even if resume has not settled.
      scheduleSound(timeline.view.frame >= total - 1 ? 0 : timeline.view.frame);
      watchAudio(request);
      advance();
    } catch (error) {
      failPlayback(request, error.message);
    }
  }

  function render() {
    const target = app.timeline;
    if (target !== timeline) {
      if (run) stop();
      timeline = target;
      waveKey = null;
      ui.status.textContent = '';
    }
    const options = app.project.timelines;
    if (ui.select.options.length !== options.length || options.some((item, i) => ui.select.options[i].value !== item.id)) {
      ui.select.replaceChildren(...options.map(item => new Option(item.name, item.id)));
    }
    ui.select.value = timeline.id;
    if (run?.node) {
      try {
        scheduleSound(timeline.view.frame);
      } catch (error) {
        failPlayback(run, error.message);
      }
    }
    renderWaves();
    renderMix();
    renderSelection();
    renderTransport();
    showFrame();
  }

  app.register('fairlight', {
    mount, render,
    leave() { stop(true, false); },
    stopPrivatePlayback() { stop(false, false); },
  });
})();
