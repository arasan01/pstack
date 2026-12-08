const ProgramAudio = (() => {
  const toGain = db => 10 ** (db / 20);
  const toDb = sample => sample > 0 ? 20 * Math.log10(sample) : -Infinity;
  const tau = 2 * Math.PI;
  let engine;
  let starting;
  const speakerLevel = 0.3;
  let speakerAllowed = true;

  function makeLoop(context, mic) {
    const rate = context.sampleRate;
    const seconds = mic ? 2.4 : 4;
    const buffer = context.createBuffer(2, Math.round(seconds * rate), rate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    for (let i = 0; i < left.length; i++) {
      const t = i / rate;
      const edge = Math.min(1, t / 0.02, (seconds - t) / 0.02);
      if (mic) {
        // A voiced rehearsal marker, not recorded or generated speech from an external service.
        const beat = Math.floor(t * 5);
        const phase = t * 5 - beat;
        const envelope = (beat % 4 === 3 ? 0.38 : 0.84) * Math.sin(Math.PI * phase) ** 2 + 0.14;
        const vowel = Math.sin(tau * 1.25 * t);
        const voice = 0.59 * Math.sin(tau * 220 * t) + 0.29 * Math.sin(tau * 440 * t)
          + (0.06 + 0.04 * vowel) * Math.sin(tau * 660 * t) + 0.03 * Math.sin(tau * 1100 * t);
        left[i] = right[i] = voice * envelope * edge;
      } else {
        // Soft C-major bed, recognizably separate from the voiced input.
        const beat = t % 0.5;
        const pulse = 0.42 + 0.58 * Math.min(1, beat / 0.015) * Math.exp(-3 * beat);
        const bass = 0.6 * Math.sin(tau * 130.8128 * t);
        const third = Math.sin(tau * 164.8138 * t);
        const fifth = Math.sin(tau * 195.9977 * t);
        left[i] = (bass + 0.24 * third + 0.10 * fifth) * pulse * edge;
        right[i] = (bass + 0.13 * third + 0.21 * fifth) * pulse * edge;
      }
    }
    return buffer;
  }

  function analyser(context, source, index) {
    const node = context.createAnalyser();
    node.fftSize = 1024;
    source.connect(node, index);
    const samples = new Float32Array(node.fftSize);
    return { node, read() {
      node.getFloatTimeDomainData(samples);
      let peak = 0;
      for (const value of samples) peak = Math.max(peak, Math.abs(value));
      return toDb(peak);
    } };
  }

  function createEngine() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) throw new Error('Web Audio is unavailable in this browser.');
    const context = new Audio();
    const output = context.createMediaStreamDestination();
    const monitor = context.createGain();
    monitor.gain.value = speakerAllowed ? speakerLevel : 0;
    monitor.connect(context.destination);
    const strips = new Map();
    const loops = new Map();

    function createStrip(isMic) {
      if (!loops.has(isMic)) loops.set(isMic, makeLoop(context, isMic));
      const generator = context.createBufferSource();
      generator.buffer = loops.get(isMic);
      generator.loop = true;
      const input = context.createGain();
      const stereo = context.createGain();
      const mono = context.createGain();
      mono.channelCount = 1;
      mono.channelCountMode = 'explicit';
      const fader = context.createGain();
      const pan = context.createStereoPanner();
      const mute = context.createGain();
      const send = context.createGain();
      const listen = context.createGain();
      const pre = analyser(context, input, 0);
      const split = context.createChannelSplitter(2);
      const left = analyser(context, split, 0);
      const right = analyser(context, split, 1);
      const merge = context.createChannelMerger(2);
      generator.connect(input);
      pre.node.connect(stereo).connect(fader);
      pre.node.connect(mono).connect(fader);
      fader.connect(pan).connect(mute);
      mute.connect(send).connect(split);
      mute.connect(listen).connect(monitor);
      left.node.connect(merge, 0, 0);
      right.node.connect(merge, 0, 1);
      merge.connect(output);
      for (const node of [input, mono, send, listen]) node.gain.value = 0;
      generator.start();
      return { generator, input, stereo, mono, fader, pan, mute, send, listen, split, merge, pre, left, right };
    }

    function sync(inputs, progress) {
      const now = context.currentTime;
      const set = (parameter, value) => parameter.setTargetAtTime(value, now, 0.005);
      const change = (strip, name, parameter, value) => {
        if (strip[name] === value) return;
        strip[name] = value;
        set(parameter, value);
      };
      for (const entry of inputs) {
        const { source, live, nextLive, preview } = entry;
        let strip = strips.get(source);
        if (!strip) {
          strip = createStrip(Boolean(source.global));
          strips.set(source, strip);
        }
        const sceneGain = live === nextLive || progress === null ? Number(live) : nextLive ? progress : 1 - progress;
        const mode = source.monitor ?? 'Monitor Off';
        const outputGain = mode !== 'Monitor Only (mute output)' && ((source.tracks ?? 1) & 1) ? sceneGain : 0;
        const locallyAudible = mode !== 'Monitor Off' && (preview || live || nextLive);
        const active = source.enabled !== false && (live || nextLive || preview);
        change(strip, 'inputLevel', strip.input.gain, active ? toGain(Number(source.level ?? -20) + Number(source.filterGain ?? 0)) : 0);
        change(strip, 'stereoLevel', strip.stereo.gain, source.mono ? 0 : 1);
        change(strip, 'monoLevel', strip.mono.gain, source.mono ? 1 : 0);
        change(strip, 'faderLevel', strip.fader.gain, toGain(Number(source.gain ?? 0)));
        change(strip, 'panLevel', strip.pan.pan, Number(source.balance ?? 0));
        change(strip, 'muteLevel', strip.mute.gain, source.muted ? 0 : 1);
        change(strip, 'sendLevel', strip.send.gain, outputGain);
        change(strip, 'listenLevel', strip.listen.gain, locallyAudible ? 1 : 0);
      }
      for (const [source, strip] of strips) {
        if (inputs.some(entry => entry.source === source)) continue;
        strip.generator.stop();
        for (const node of [strip.generator, strip.input, strip.stereo, strip.mono, strip.fader, strip.pan, strip.mute, strip.send, strip.listen, strip.split, strip.merge,
          strip.pre.node, strip.left.node, strip.right.node]) node.disconnect();
        strips.delete(source);
      }
    }

    const sample = (source, result) => {
      const strip = strips.get(source);
      if (!strip || context.state !== 'running') return false;
      result.input = strip.pre.read();
      result.left = strip.left.read();
      result.right = strip.right.read();
      return true;
    };
    return { context, output, sync, sample, monitor };
  }

  function start() {
    if (engine?.context.state === 'running') return Promise.resolve();
    if (starting) return starting;
    try {
      engine ??= createEngine();
    } catch (cause) {
      return Promise.reject(cause);
    }
    starting = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Audio did not start. Use Enable Audio in the mixer and try again.')), 2000);
      engine.context.resume().then(() => {
        clearTimeout(timeout);
        if (engine.context.state === 'running') resolve();
        else reject(new Error('The browser did not start the rehearsal audio context.'));
      }, error => { clearTimeout(timeout); reject(error); });
    }).finally(() => { starting = null; });
    return starting;
  }

  async function open(inputs, progress) {
    await start();
    engine.sync(inputs(), progress());
    const [output] = engine.output.stream.getAudioTracks();
    if (!output || output.readyState !== 'live') throw new Error('No live Program audio track.');
    const track = output.clone();
    return { track, close: () => { if (track.readyState !== 'ended') track.stop(); } };
  }

  function allowSpeakers(allowed) {
    if (speakerAllowed === allowed) return;
    speakerAllowed = allowed;
    if (engine) engine.monitor.gain.setValueAtTime(allowed ? speakerLevel : 0, engine.context.currentTime);
  }

  return {
    start, open, allowSpeakers,
    active: () => engine?.context.state === 'running',
    sync: (inputs, progress) => engine?.sync(inputs, progress),
    sample: (source, result) => engine?.sample(source, result) ?? false
  };
})();
