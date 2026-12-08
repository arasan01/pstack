(() => {
  'use strict';

  const names = ['Master', 'FX', 'Preview'];
  const minDb = -48;
  const maxDb = 6;
  const duration = 3.2;
  const meterWindow = 2048;
  const silent = -Infinity;
  const clampDb = (db) => Math.min(maxDb, Math.max(minDb, db));
  const meterHeight = (db) => (clampDb(db) - minDb) / (maxDb - minDb);
  const labelDb = (db) => db === silent ? '−∞' : db.toFixed(1);

  function makeSample(context) {
    const { sampleRate } = context;
    const buffer = context.createBuffer(2, Math.round(duration * sampleRate), sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    for (let i = 0; i < buffer.length; i++) {
      const t = i / sampleRate;
      const envelope = Math.min(1, t / .025, (duration - t) / .06) * (.84 + .16 * Math.cos(2 * Math.PI * 1.5 * t));
      const phase = 2 * Math.PI * 440 * t;
      const tone = .14 * Math.sin(phase) + .06 * Math.sin(4 * phase) + .035 * Math.sin(9 * phase);
      left[i] = tone * envelope;
      right[i] = tone * envelope * .68 + .025 * Math.sin(1.5 * phase) * envelope;
    }
    return buffer;
  }

  function makeBus(context, index) {
    const input = context.createGain();
    const volume = context.createGain();
    const gate = context.createGain();
    let effect = null;
    if (index === 1) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      filter.Q.value = .1;
      const dry = context.createGain();
      const wet = context.createGain();
      input.connect(dry).connect(volume);
      input.connect(filter).connect(wet).connect(volume);
      effect = { dry, wet };
    } else {
      input.connect(volume);
    }

    const split = context.createChannelSplitter(2);
    const stereo = context.createChannelMerger(2);
    const meters = [0, 1].map((channel) => {
      const meter = context.createAnalyser();
      meter.fftSize = meterWindow;
      split.connect(meter, channel);
      meter.connect(stereo, 0, channel);
      return meter;
    });
    if (index === 0) {
      volume.connect(gate).connect(split);
      stereo.connect(context.destination);
    } else {
      volume.connect(split);
      stereo.connect(gate);
    }
    return { input, volume, gate, effect, meters };
  }

  function peakDb(meter, samples) {
    meter.getFloatTimeDomainData(samples);
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    return peak === 0 ? silent : 20 * Math.log10(peak);
  }

  function makeView() {
    const view = document.createElement('section');
    view.className = 'scene-audio';
    view.setAttribute('aria-label', 'Audio buses');
    const options = (indices) => indices.map((index) => `<option value="${index}">${names[index]}</option>`).join('');
    const scale = [maxDb, 0, -12, -24, -36, minDb].map((db) =>
      `<span style="--tick:${meterHeight(db) * 100}%">${db > 0 ? '+' : ''}${db}</span>`).join('');
    view.innerHTML = `
      <div class="scene-audio-toolbar">
        <span><strong>AudioStreamPlayer</strong> <span class="scene-audio-resource">Beacon · ${duration.toFixed(1)} s</span></span>
        <label>Bus <select data-audio-source-bus aria-label="AudioStreamPlayer bus">${options([1, 2])}</select></label>
        <span class="scene-audio-transport">
          <button type="button" data-audio-play>Play sample</button>
          <button type="button" data-audio-stop aria-disabled="true">Stop sample</button>
        </span>
        <span data-audio-status role="status">Stopped</span>
      </div>
      <div class="scene-audio-bank" role="region" aria-label="Mixer strips" tabindex="0">
        <div class="scene-audio-strips">${names.map((name, index) => `
          <section class="scene-audio-strip" data-audio-bus="${name.toLowerCase()}" data-live-dbfs="-Infinity" aria-label="${name} bus">
            <h3>${name}</h3>
            <div class="scene-audio-switches">
              <button type="button" data-audio-solo title="Solo ${name}" aria-label="Solo ${name}" aria-pressed="false">S</button>
              <button type="button" data-audio-mute title="Mute ${name}" aria-label="Mute ${name}" aria-pressed="false">M</button>
              ${index === 1 ? '<button type="button" data-audio-bypass title="Bypass FX effects" aria-label="Bypass FX effects" aria-pressed="false">B</button>' : ''}
            </div>
            <div class="scene-audio-instrument">
              <input type="range" min="${minDb}" max="${maxDb}" step="0.5" value="0" data-audio-fader aria-label="${name} fader" aria-orientation="vertical" aria-valuetext="0.0 dB">
              <div class="scene-audio-meters" aria-hidden="true">
                ${['L', 'R'].map((side) => `<span class="scene-audio-rail" data-audio-channel="${side}"><i></i><b></b></span>`).join('')}
              </div>
              <div class="scene-audio-scale" aria-hidden="true">${scale}</div>
            </div>
            <div class="scene-audio-readouts">
              <label><input type="number" min="${minDb}" max="${maxDb}" step="0.5" value="0.0" data-audio-gain aria-label="${name} gain (dB)"> <small>dB</small></label>
              <span class="scene-audio-peak" title="${index ? 'Peak before mute' : 'Output peak'} for this audition">
                <span data-audio-peak data-peak-dbfs="-Infinity">−∞</span> <small>dBFS</small>
              </span>
            </div>
            <div class="scene-audio-effects">${index === 1 ? '<span title="1100 Hz low-pass filter">Low-pass</span>' : ''}</div>
            <div class="scene-audio-send">${index
              ? `<label><span aria-hidden="true">↤</span> <select data-audio-send aria-label="${name} send">${options(Array.from({ length: index }, (_, send) => send))}</select></label>`
              : '<span title="Browser default output; this meter does not measure physical speakers">Speakers</span>'}</div>
          </section>`).join('')}</div>
      </div>
      <p class="scene-audio-legend">Bus meters before mute · Master at browser output</p>`;
    return view;
  }

  window.SceneAudio = (root, { report } = {}) => {
    const buses = names.map(() => ({ send: 0, db: 0, mute: false, solo: false, bypass: false }));
    const view = makeView();
    const by = (selector) => view.querySelector(selector);
    const sourceBus = by('[data-audio-source-bus]');
    const playButton = by('[data-audio-play]');
    const stopButton = by('[data-audio-stop]');
    const status = by('[data-audio-status]');
    let selected = 1;
    let context, graph, buffer, samples, voice, frame;
    let audition = 0;

    const strips = [...view.querySelectorAll('[data-audio-bus]')].map((strip, index) => {
      const bus = buses[index];
      const fader = strip.querySelector('[data-audio-fader]');
      const gain = strip.querySelector('[data-audio-gain]');
      const peak = strip.querySelector('[data-audio-peak]');
      const rails = [...strip.querySelectorAll('[data-audio-channel]')];
      const held = [silent, silent];

      function setGain(db) {
        if (Number.isFinite(db)) bus.db = clampDb(Math.round(db * 2) / 2);
        fader.value = bus.db;
        fader.setAttribute('aria-valuetext', `${labelDb(bus.db)} dB`);
        gain.value = labelDb(bus.db);
        if (graph) setLevel(graph[index].volume.gain, 10 ** (bus.db / 20));
      }
      fader.addEventListener('input', () => setGain(fader.valueAsNumber));
      gain.addEventListener('change', () => setGain(gain.valueAsNumber));
      gain.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setGain(event.key === 'Enter' ? gain.valueAsNumber : bus.db);
        }
      });
      for (const flag of ['solo', 'mute', 'bypass']) {
        strip.querySelector(`[data-audio-${flag}]`)?.addEventListener('click', (event) => {
          bus[flag] = !bus[flag];
          event.currentTarget.setAttribute('aria-pressed', String(bus[flag]));
          if (flag === 'bypass') syncEffect();
          else syncGates();
        });
      }
      const send = strip.querySelector('[data-audio-send]');
      send?.addEventListener('change', () => {
        bus.send = Number(send.value);
        if (graph) connectSend(index);
        syncGates();
      });
      return { strip, peak, rails, held };
    });
    sourceBus.value = selected;
    sourceBus.addEventListener('change', () => {
      selected = Number(sourceBus.value);
      if (voice) connectVoice(voice);
    });
    playButton.addEventListener('click', play);
    stopButton.addEventListener('click', () => { if (stopButton.getAttribute('aria-disabled') === 'false') stop(); });
    syncGates();

    function setLevel(param, value, immediate = false) {
      const at = context.currentTime;
      const current = param.value;
      param.cancelScheduledValues(at);
      param.setValueAtTime(immediate ? value : current, at);
      if (!immediate) param.linearRampToValueAtTime(value, at + .012);
    }

    function syncGates(immediate = false) {
      const soloing = buses.some(({ solo }) => solo);
      const audible = new Set();
      for (let index = 0; index < buses.length; index++) {
        if (!buses[index].solo) continue;
        for (let link = index; ; link = buses[link].send) {
          audible.add(link);
          if (link === 0) break;
        }
      }
      buses.forEach((bus, index) => {
        const blocked = bus.mute || (soloing && !audible.has(index));
        const { strip } = strips[index];
        strip.dataset.sendState = bus.mute ? 'muted' : blocked ? 'solo-excluded' : 'open';
        if (graph) setLevel(graph[index].gate.gain, blocked ? 0 : 1, immediate);
      });
    }

    function syncEffect(immediate = false) {
      if (!graph) return;
      const { dry, wet } = graph[1].effect;
      setLevel(dry.gain, buses[1].bypass ? 1 : 0, immediate);
      setLevel(wet.gain, buses[1].bypass ? 0 : 1, immediate);
    }

    function connectSend(index) {
      const { gate } = graph[index];
      gate.disconnect();
      gate.connect(graph[buses[index].send].input);
    }

    function connectVoice(source) {
      source.disconnect();
      source.connect(graph[selected].input);
    }

    function prepare() {
      context = new AudioContext();
      buffer = makeSample(context);
      samples = new Float32Array(meterWindow);
      graph = buses.map((bus, index) => {
        const channel = makeBus(context, index);
        channel.volume.gain.value = 10 ** (bus.db / 20);
        return channel;
      });
      for (let index = 1; index < buses.length; index++) connectSend(index);
      syncGates(true);
      syncEffect(true);
    }

    function setTransport(message, active = false) {
      status.textContent = message;
      stopButton.setAttribute('aria-disabled', String(!active));
    }

    function paintMeters(read, reset = false) {
      strips.forEach(({ strip, peak, rails, held }, index) => {
        let liveMax = silent;
        rails.forEach((rail, channel) => {
          const live = read ? peakDb(graph[index].meters[channel], samples) : silent;
          liveMax = Math.max(liveMax, live);
          held[channel] = reset ? silent : Math.max(held[channel], live);
          rail.style.setProperty('--live', meterHeight(live));
          rail.style.setProperty('--hold', `${meterHeight(held[channel]) * 100}%`);
          rail.dataset.holding = String(held[channel] > minDb);
        });
        const max = Math.max(held[0], held[1]);
        strip.dataset.liveDbfs = String(liveMax);
        if (Number(peak.dataset.peakDbfs) !== max) {
          peak.dataset.peakDbfs = String(max);
          peak.textContent = labelDb(max);
        }
      });
    }

    function meterFrame() {
      paintMeters(true);
      frame = requestAnimationFrame(meterFrame);
    }

    function stop() {
      audition++;
      if (voice) {
        voice.onended = null;
        voice.stop();
        voice.disconnect();
        voice = null;
      }
      cancelAnimationFrame(frame);
      paintMeters(false);
      setTransport('Stopped');
    }

    async function play() {
      stop();
      const attempt = audition;
      setTransport('Starting audio…', true);
      try {
        if (!graph) prepare();
        await context.resume();
        if (attempt !== audition) return;
        paintMeters(false, true);
        const source = context.createBufferSource();
        source.buffer = buffer;
        connectVoice(source);
        source.onended = () => {
          source.disconnect();
          voice = null;
          cancelAnimationFrame(frame);
          paintMeters(false);
          setTransport('Finished');
        };
        // Let analyzer history from an interrupted audition clear before the next sample.
        const start = context.currentTime + meterWindow / context.sampleRate;
        source.start(start);
        voice = source;
        setTransport('Playing', true);
        function waitForSamples() {
          if (context.currentTime >= start) meterFrame();
          else frame = requestAnimationFrame(waitForSamples);
        }
        frame = requestAnimationFrame(waitForSamples);
      } catch {
        if (attempt !== audition) return;
        setTransport('Browser could not start audio.');
        report?.({ message: 'Audio: Browser could not start sample playback.', level: 'warning', kind: 'audio' });
      }
    }

    return {
      render() { if (view.parentNode !== root) root.replaceChildren(view); },
      suspend() {
        stop();
        if (context) void context.suspend();
      },
    };
  };
})();
