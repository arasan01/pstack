(() => {
  'use strict';

  const tempo = 112;
  const pcmRate = 32000;
  const tau = Math.PI * 2;
  const rampTime = .012;
  const lookahead = .28;
  const quantum = .006;
  const wrap = (value, modulus) => ((value % modulus) + modulus) % modulus;
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  const secondsPerBeat = project => 60 / project.bpm;
  const ratio = pitch => 2 ** ((pitch - 60) / 12);
  const sine = (hz, t) => Math.sin(tau * hz * t);
  const fade = (t, duration, time = .006) => clamp(t / time, 0, 1) * clamp((duration - t) / time, 0, 1);
  const makeNoise = seed => () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return seed / 2147483648;
  };

  function makeSample(duration, sampleRate, voices) {
    const length = Math.round(duration * sampleRate);
    return { sampleRate, channels: voices.map(voice => {
      const pcm = new Float32Array(length);
      for (let i = 0; i < length; i++) pcm[i] = voice(i / sampleRate, i);
      return pcm;
    }) };
  }

  function loopSample(night) {
    const beat = 60 / tempo;
    const duration = beat * 8;
    const bass = night ? [45, 48, 52, 48, 41, 45, 48, 52] : [36, 36, 43, 46, 44, 44, 43, 39];
    const chords = night ? [[57, 60, 64, 71], [53, 57, 60, 67]] : [[55, 58, 63, 67], [55, 60, 63, 70]];
    const melody = night ? [0, 3, 2, 1, 3, 1, 2, 3] : [2, 1, 3, 2, 2, 0, 3, 1];
    const hz = midi => 440 * 2 ** ((midi - 69) / 12);
    const bassHz = bass.map(hz);
    const chordHz = chords.map(items => items.map(hz));
    const voice = side => {
      const noise = makeNoise(733 + side * 833);
      let last = 0;
      return t => {
        const b = t / beat;
        const whole = b | 0;
        const step = (b * 2) | 0;
        const hit = (b - whole) * beat;
        const off = (b * 2 - step) * beat / 2;
        const sample = noise();
        const highs = sample - last;
        last = sample;
        const kickOn = night ? whole % 2 === 0 : whole % 4 !== 3;
        const kick = kickOn ? .19 * Math.sin(tau * (48 * hit + 3.3 * (1 - Math.exp(-hit * 39)))) * Math.exp(-hit * 17) * Math.min(hit * 800, 1) : 0;
        const snare = whole % 2 === 1 ? (.062 * sample + .024 * sine(183, hit)) * Math.exp(-hit * 28) * Math.min(hit * 650, 1) : 0;
        const hat = (step % 2 ? .047 : .022) * highs * Math.exp(-off * 52) * Math.min(off * 1400, 1);
        const f = bassHz[whole % 8];
        const low = .15 * (sine(f, hit) + .18 * sine(f * 2, hit)) * fade(hit, beat * .86, .023);
        const chord = chordHz[whole < 4 ? 0 : 1];
        const bar = (b % 4) * beat;
        let harmony = 0;
        for (let n = 0; n < 4; n++) {
          const hz = chord[n] * (side ? 1.0015 : .9985);
          const weight = (n & 1) === side ? 1 : .56;
          harmony += weight * (.022 * sine(hz, bar) + .007 * sine(hz * 2.002, bar));
        }
        harmony *= fade(bar, beat * 4, .14) * (night ? .70 : 1);
        const note = chord[melody[step % 8]] * (night ? 2 : 1.5);
        const tail = .064 * (sine(note, off) + .14 * sine(note * 3.01, off)) * Math.exp(-off * (night ? 9 : 17)) * fade(off, beat / 2, .009);
        const lead = tail * ((step & 1) === side ? 1 : .57);
        return (kick + snare + hat + low + harmony + lead) * fade(t, duration);
      };
    };
    return makeSample(duration, pcmRate, [voice(0), voice(1)]);
  }

  function oneShot(id) {
    const noise = makeNoise(415);
    if (id === 'kick') return makeSample(.42, pcmRate, [t => .79 * Math.sin(tau * (48 * t + 2.8 * (1 - Math.exp(-t * 43)))) * Math.exp(-t * 13) * fade(t, .42)]);
    if (id === 'hat') {
      let previous = 0;
      return makeSample(.19, pcmRate, [t => {
        const current = noise();
        const bright = current - previous;
        previous = current;
        return .28 * bright * Math.exp(-t * 30) * fade(t, .19, .002);
      }]);
    }
    if (id === 'clap') return makeSample(.32, pcmRate, [t => {
      const burst = Math.exp(-t * 35) + (t > .013 ? .71 * Math.exp(-(t - .013) * 55) : 0) + (t > .027 ? .56 * Math.exp(-(t - .027) * 38) : 0);
      return .47 * (noise() + .21 * sine(411, t)) * burst * fade(t, .32, .003);
    }]);
    const keys = side => t => {
      const f = 261.625565 * (side ? 1.0012 : .9988);
      return (.56 * sine(f, t) * Math.exp(-t * 1.5) + .18 * sine(f * 2.004, t) * Math.exp(-t * 4) + .13 * sine(f * 3.006, t) * Math.exp(-t * 8) + .065 * sine(f * 7.015, t) * Math.exp(-t * 18)) * fade(t, 2.3, .02);
    };
    return makeSample(2.3, pcmRate, [keys(0), keys(1)]);
  }

  function speechSample() {
    const sampleRate = 12000;
    const length = Math.round(8 * 60 / tempo * sampleRate);
    return { sampleRate, channels: [window.monitorMixSpeech(sampleRate, length)] };
  }

  function waveform(channels) {
    const size = channels[0].length;
    const peaks = new Array(Math.min(256, size));
    for (let bucket = 0; bucket < peaks.length; bucket++) {
      let peak = 0;
      const end = Math.floor((bucket + 1) * size / peaks.length);
      for (const pcm of channels) {
        for (let i = Math.floor(bucket * size / peaks.length); i < end; i++) peak = Math.max(peak, Math.abs(pcm[i]));
      }
      peaks[bucket] = peak;
    }
    return peaks;
  }

  function sampleBank() {
    const sources = new Map();
    const samples = new Map();
    const buffers = new Map();
    const builtIns = [
      ['harbor', 'Harbor Lights', 'Loops', tempo, loopSample(false)],
      ['speech', 'Harbor Radio ID', 'Vocals', tempo, speechSample()],
      ['night', 'Night Drive', 'Loops', tempo, loopSample(true)],
      ['kick', 'Kick', 'Drums', null, oneShot('kick')],
      ['hat', 'Closed Hat', 'Drums', null, oneShot('hat')],
      ['keys', 'Electric Keys', 'Instruments', null, oneShot('keys')],
      ['clap', 'Clap', 'Drums', null, oneShot('clap')],
    ];
    function add(id, name, category, bpm, sample, decoded) {
      samples.set(id, sample);
      if (decoded) buffers.set(id, decoded);
      const source = { id, name, category, bpm, duration: sample.channels[0].length / sample.sampleRate, peaks: waveform(sample.channels) };
      sources.set(id, source);
      return source;
    }
    for (const entry of builtIns) add(...entry);
    return {
      sources,
      buffer(context, id) {
        if (!samples.has(id)) return null;
        if (!buffers.has(id)) {
          const { sampleRate, channels } = samples.get(id);
          const value = context.createBuffer(channels.length, channels[0].length, sampleRate);
          channels.forEach((pcm, index) => value.copyToChannel(pcm, index));
          buffers.set(id, value);
        }
        return buffers.get(id);
      },
      async decode(context, id, name, bytes) {
        const buffer = await context.decodeAudioData(bytes);
        return add(id, name, 'Imported', null, {
          sampleRate: buffer.sampleRate,
          channels: Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)),
        }, buffer);
      },
    };
  }

  function hold(param, at) {
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(at);
    else {
      const previous = param.value;
      param.cancelScheduledValues(at);
      param.setValueAtTime(previous, at);
    }
  }

  function levelControl(param, value, at) {
    hold(param, at);
    param.linearRampToValueAtTime(value, at + rampTime);
  }

  function meterTap(context, input, meterSink) {
    const split = context.createChannelSplitter(2);
    input.connect(split);
    const analyzers = [context.createAnalyser(), context.createAnalyser()];
    analyzers.forEach((node, channel) => {
      node.fftSize = 1024;
      split.connect(node, channel);
      node.connect(meterSink);
    });
    const samples = new Float32Array(1024);
    const levels = [0, 0];
    const held = [0, 0];
    const holdUntil = [0, 0];
    let last = 0;
    const reading = { levels, held };
    return {
      read(at) {
        const decay = 10 ** (-.9 * (at - last));
        for (let i = 0; i < 2; i++) {
          analyzers[i].getFloatTimeDomainData(samples);
          let peak = 0;
          for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
          levels[i] = peak;
          if (peak > held[i]) {
            held[i] = peak;
            holdUntil[i] = at + .85;
          } else if (at > holdUntil[i]) held[i] = Math.max(peak, held[i] * decay);
          if (held[i] < .0001) held[i] = 0;
        }
        last = at;
        return reading;
      },
      remove() {
        input.disconnect(split);
        split.disconnect();
        analyzers.forEach(node => node.disconnect());
      },
    };
  }

  const effectFactories = {
    'Low shelf': context => {
      const node = context.createBiquadFilter();
      node.type = 'lowshelf';
      node.frequency.value = 240;
      node.gain.value = 6;
      return node;
    },
    'High cut': context => {
      const node = context.createBiquadFilter();
      node.type = 'lowpass';
      node.frequency.value = 2350;
      node.Q.value = .707;
      return node;
    },
    'Compressor': context => {
      const node = context.createDynamicsCompressor();
      node.threshold.value = -20;
      node.knee.value = 12;
      node.ratio.value = 4;
      node.attack.value = .007;
      node.release.value = .17;
      return node;
    },
  };

  function mixGraph(context, live, monitorOutput = context.destination) {
    const inserts = new Map();
    const channels = new Map();
    const edges = new Map();
    const monitorPaths = new Map();
    const meterSink = live ? context.createGain() : null;
    if (meterSink) {
      meterSink.gain.value = 0;
      meterSink.connect(context.destination);
    }
    function set(node, param, target) {
      if (node[param] === target) return;
      node[param] = target;
      if (live) levelControl(node.node[param], target, context.currentTime);
      else node.node[param].value = target;
    }
    function setCommitted(node, param, value) {
      node.committed = value;
      set(node, param, node.preview ?? value);
    }
    const gain = value => {
      const node = context.createGain();
      node.gain.value = value;
      return { node, gain: value };
    };
    const pano = () => ({ node: context.createStereoPanner(), pan: 0 });
    const tap = node => meterSink ? meterTap(context, node, meterSink) : null;
    const cleanup = new Set();
    function afterFade(disconnect) {
      cleanup.add({ at: context.currentTime + rampTime * 1.5, disconnect });
    }
    function collect() {
      for (const item of cleanup) {
        if (item.at > context.currentTime) continue;
        item.disconnect();
        cleanup.delete(item);
      }
    }
    function addInsert(id) {
      const input = gain(1).node;
      const pan = pano(), automation = gain(1), fader = gain(1), output = gain(1);
      pan.node.connect(fader.node).connect(automation.node).connect(output.node);
      const insert = { input, pan, fader, automation: automation.node.gain, output, meter: tap(automation.node), chain: null };
      inserts.set(id, insert);
      return insert;
    }
    function updateFx(insert, fx) {
      const effects = fx.filter(slot => Object.hasOwn(effectFactories, slot.type));
      const key = effects.map(slot => slot.type).join('|');
      let chain = insert.chain;
      if (chain?.key !== key) {
        const previous = chain;
        const entry = gain(live && previous ? 0 : 1);
        insert.input.connect(entry.node);
        let next = entry.node;
        const stages = effects.map(slot => {
          const out = gain(1).node;
          const effect = effectFactories[slot.type](context);
          const wet = gain(slot.on ? 1 : 0), dry = gain(slot.on ? 0 : 1);
          next.connect(effect).connect(wet.node).connect(out);
          next.connect(dry.node).connect(out);
          next = out;
          return { effect, wet, dry, out };
        });
        next.connect(insert.pan.node);
        const remove = () => {
          insert.input.disconnect(entry.node);
          entry.node.disconnect();
          for (const { effect, wet, dry, out } of stages) {
            effect.disconnect(); wet.node.disconnect(); dry.node.disconnect(); out.disconnect();
          }
        };
        chain = insert.chain = { key, entry, stages, remove };
        if (previous) {
          set(entry, 'gain', 1);
          set(previous.entry, 'gain', 0);
          afterFade(previous.remove);
        }
      }
      chain.stages.forEach(({ wet, dry }, index) => {
        set(wet, 'gain', effects[index].on ? 1 : 0);
        set(dry, 'gain', effects[index].on ? 0 : 1);
      });
    }
    function routePath(input, output, value, measure) {
      const path = gain(value);
      input.connect(path.node).connect(output);
      const meter = measure ? tap(path.node) : null;
      let connected = true;
      return { path, meter, remove() {
        if (!connected) return;
        connected = false;
        meter?.remove();
        input.disconnect(path.node);
        path.node.disconnect();
      } };
    }
    function allowedRoutes(project) {
      const result = new Map();
      const downstream = new Map();
      function reaches(from, to, visited) {
        if (from === to) return true;
        if (visited.has(from) || !downstream.has(from)) return false;
        visited.add(from);
        return downstream.get(from).some(next => reaches(next, to, visited));
      }
      for (const insert of project.inserts) {
        for (const [target, amount] of Object.entries(insert.sends)) {
          const to = Number(target), from = insert.id;
          if (!(amount > 0) || !inserts.has(to) || reaches(to, from, new Set())) continue;
          if (!downstream.has(from)) downstream.set(from, []);
          downstream.get(from).push(to);
          result.set(`${from}:${to}`, { from, to, amount });
        }
      }
      return result;
    }
    function updateRoutes(project) {
      const routes = allowedRoutes(project);
      for (const [key, link] of edges) {
        if (routes.has(key)) continue;
        if (live && !link.retiring) {
          const retiring = {};
          link.retiring = retiring;
          link.path.preview = null;
          set(link.path, 'gain', 0);
          afterFade(() => {
            if (link.retiring !== retiring) return;
            link.remove();
            if (edges.get(key) === link) edges.delete(key);
          });
        }
      }
      const hasNew = [...routes.keys()].some(key => !edges.has(key));
      if (hasNew) {
        // Zero-gain Web Audio paths still form cycles. Retire old paths before wiring new ones.
        for (const [key, link] of edges) {
          if (routes.has(key)) continue;
          link.remove();
          edges.delete(key);
        }
      }
      for (const [key, { from, to, amount }] of routes) {
        let edge = edges.get(key);
        if (!edge) {
          const input = inserts.get(from).output.node;
          const output = inserts.get(to).input;
          edge = { from, to, ...routePath(input, output, live ? 0 : amount, true) };
          edges.set(key, edge);
        }
        edge.retiring = null;
        setCommitted(edge.path, 'gain', amount);
      }
    }
    function auditionMixer(id, parameter, value, destination) {
      const insert = inserts.get(id);
      if (!insert) return;
      const edge = parameter === 'send' ? edges.get(`${id}:${destination}`) : null;
      const node = parameter === 'gain' ? insert.fader : parameter === 'pan' ? insert.pan : edge && !edge.retiring ? edge.path : null;
      if (!node) return;
      node.preview = value;
      set(node, parameter === 'pan' ? 'pan' : 'gain', value ?? node.committed);
    }
    let monitoring = 'off';
    function monitor(bus) {
      monitoring = bus;
      for (const [id, path] of monitorPaths) set(path.path, 'gain', id === bus ? 1 : 0);
      if (inserts.has(bus) && !monitorPaths.has(bus)) {
        const output = inserts.get(bus).output.node;
        const route = routePath(output, monitorOutput, live ? 0 : 1, false);
        monitorPaths.set(bus, route);
        set(route.path, 'gain', 1);
      }
    }
    function update(project) {
      collect();
      const removed = new Set(inserts.keys());
      for (const i of project.inserts) {
        removed.delete(i.id);
        const insert = inserts.get(i.id) ?? addInsert(i.id);
        updateFx(insert, i.fx);
        setCommitted(insert.fader, 'gain', i.gain);
        setCommitted(insert.pan, 'pan', i.pan);
        set(insert.output, 'gain', i.muted ? 0 : 1);
      }
      for (const id of removed) {
        const insert = inserts.get(id);
        for (const [key, edge] of edges) {
          if (edge.from !== id && edge.to !== id) continue;
          edge.remove();
          edges.delete(key);
        }
        monitorPaths.get(id)?.remove();
        monitorPaths.delete(id);
        insert.meter?.remove();
        insert.chain.remove();
        insert.pan.node.disconnect();
        insert.fader.node.disconnect();
        insert.output.node.disconnect();
        inserts.delete(id);
      }
      updateRoutes(project);
      monitor(monitoring);
      const remaining = new Set(channels.keys());
      for (const ch of project.channels) {
        remaining.delete(ch.id);
        let channel = channels.get(ch.id);
        if (!channel) {
          const input = gain(ch.muted ? 0 : ch.gain), pan = pano();
          input.node.connect(pan.node);
          channel = { input, pan, route: null };
          channels.set(ch.id, channel);
        }
        set(channel.input, 'gain', ch.muted ? 0 : ch.gain);
        set(channel.pan, 'pan', ch.pan);
        const target = inserts.get(ch.insert) ?? inserts.get(0);
        if (channel.target !== target) {
          if (channel.route) {
            const previous = channel.route;
            set(previous.path, 'gain', 0);
            afterFade(previous.remove);
          }
          channel.route = target ? routePath(channel.pan.node, target.input, !live || !channel.target ? 1 : 0, false) : null;
          if (channel.route) set(channel.route.path, 'gain', 1);
          channel.target = target;
        }
      }
      for (const id of remaining) {
        const channel = channels.get(id);
        set(channel.input, 'gain', 0);
        afterFade(() => { channel.route?.remove(); channel.input.node.disconnect(); });
        channels.delete(id);
      }
    }
    function meters(at) {
      collect();
      const levels = {}, sends = {};
      for (const [id, insert] of inserts) levels[id] = insert.meter.read(at);
      for (const edge of edges.values()) {
        sends[edge.from] ??= {};
        sends[edge.from][edge.to] = edge.meter.read(at).levels;
      }
      return { inserts: levels, edges: sends };
    }
    return { inserts, channels, update, monitor, meters, tap, auditionMixer };
  }

  const stepBeat = .25;
  function patternBeats(pattern) {
    let steps = 16;
    if (pattern) {
      for (const notes of Object.values(pattern.notes)) {
        for (const note of notes) steps = Math.max(steps, note.step + note.length);
      }
    }
    return 4 * Math.ceil(steps / 16);
  }

  function arrangement(project, patternId, mode, sources) {
    const speed = secondsPerBeat(project);
    const patterns = new Map(project.patterns.map(p => [p.id, p]));
    const channels = new Map(project.channels.map(c => [c.id, c]));
    const tracks = new Map(project.tracks.map(t => [t.id, t]));
    const events = [];
    const envelopes = new Map();
    function noteEvents(pattern, key, origin, length, offset, volume, repeat) {
      if (!pattern) return;
      const period = patternBeats(pattern);
      const limit = offset + length;
      const until = repeat ? Math.ceil(limit / period) : 1;
      for (const channel of channels.values()) {
        if (channel.kind === 'audio') continue;
        const sample = sources.get(channel.source);
        if (!sample) continue;
        const notes = pattern.notes[channel.id] ?? [];
        const steps = pattern.steps[channel.id] ?? [];
        const noteSteps = new Set(notes.map(note => note.step));
        function add(cycle, id, step, pitch, length, velocity) {
          const rate = ratio(pitch);
          const start = period * cycle + step * stepBeat;
          const end = Math.min(limit, start + length, start + sample.duration / (rate * speed));
          if (start >= limit || end <= offset) return;
          const cut = Math.max(start, offset);
          events.push({ id: `${key}:${channel.id}:${cycle}:${id}`, channel: channel.id, source: channel.source,
            start: origin + cut - offset, end: origin + end - offset, offset: (cut - start) * speed * rate, rate,
            gain: volume * velocity });
        }
        const first = Math.max(0, Math.floor((offset - sample.duration / speed) / period));
        for (let cycle = first; cycle < until; cycle++) {
          for (const step of steps) {
            if (!noteSteps.has(step)) add(cycle, `step${step}`, step, 60, sample.duration / speed, .82);
          }
          for (const note of notes) add(cycle, note.id, note.step, note.pitch, note.length * stepBeat, note.velocity);
        }
      }
    }
    const active = patterns.get(patternId);
    const beats = mode === 'pattern' ? patternBeats(active) : Math.max(4, project.bars * 4, ...project.clips.map(c => c.start + c.length));
    if (mode === 'pattern') noteEvents(active, 'pattern', 0, beats, 0, 1, false);
    else for (const clip of project.clips) {
      if (clip.muted || tracks.get(clip.track)?.muted || clip.length <= 0) continue;
      if (clip.kind === 'pattern') {
        noteEvents(patterns.get(clip.ref), clip.id, clip.start, clip.length, clip.offset ?? 0, clip.gain ?? 1, true);
      } else if (clip.kind === 'automation') {
        const points = [...(clip.points ?? [])].sort((a, b) => a.beat - b.beat);
        if (points.length) {
          if (!envelopes.has(Number(clip.ref))) envelopes.set(Number(clip.ref), []);
          envelopes.get(Number(clip.ref)).push({ start: clip.start, end: clip.start + clip.length, offset: clip.offset ?? 0, points });
        }
      } else if (clip.kind === 'audio') {
        const channel = channels.get(clip.ref);
        const sample = channel && sources.get(channel.source);
        if (!sample) continue;
        const rate = sample.bpm ? project.bpm / sample.bpm : 1;
        const offset = (clip.offset ?? 0) * speed * rate;
        const duration = Math.min(clip.length * speed, (sample.duration - offset) / rate);
        if (duration <= 0) continue;
        events.push({ id: clip.id, channel: channel.id, source: channel.source, start: clip.start,
          end: clip.start + duration / speed, offset, rate, gain: clip.gain ?? 1 });
      }
    }
    events.sort((a, b) => a.start - b.start);
    const boundaries = new Map();
    for (const [id, clips] of envelopes) {
      const points = new Set([0, beats]);
      for (const clip of clips) {
        points.add(clip.start);
        points.add(clip.end);
        for (const point of clip.points) {
          const beat = clip.start + point.beat - clip.offset;
          if (beat > clip.start && beat < clip.end) points.add(beat);
        }
      }
      boundaries.set(id, [...points].sort((a, b) => a - b));
    }
    return { beats, speed, events, eventById: new Map(events.map(event => [event.id, event])), envelopes, boundaries };
  }

  function envelopeValue(clips, at, left) {
    const clip = clips.findLast(item => left ? item.start < at && at <= item.end : item.start <= at && at < item.end);
    if (!clip) return 1;
    const position = at - clip.start + clip.offset;
    const firstAfter = clip.points.findIndex(point => point.beat > position);
    if (firstAfter < 0) return clip.points.at(-1).value;
    if (firstAfter === 0) return clip.points[0].value;
    const a = clip.points[firstAfter - 1], b = clip.points[firstAfter];
    return a.value + (b.value - a.value) * (position - a.beat) / (b.beat - a.beat);
  }

  function rangeSegments(beats, from, to, run) {
    const first = Math.floor(from / beats);
    const last = Math.ceil(to / beats);
    for (let cycle = first; cycle < last; cycle++) {
      const base = cycle * beats;
      run(Math.max(0, from - base), Math.min(beats, to - base), base, cycle);
    }
  }

  function scheduleAutomation(graph, timeline, from, to, timeOf) {
    for (const [id, clips] of timeline.envelopes) {
      const param = graph.inserts.get(id)?.automation;
      if (!param) continue;
      const boundaries = timeline.boundaries.get(id);
      rangeSegments(timeline.beats, from, to, (start, end, base) => {
        let value = envelopeValue(clips, start, false);
        let cursor = start;
        for (const boundary of boundaries) {
          if (boundary <= start || boundary >= end) continue;
          const before = envelopeValue(clips, boundary, true);
          if (before !== value) {
            param.setValueAtTime(value, timeOf(base + cursor));
            param.linearRampToValueAtTime(before, timeOf(base + boundary));
          }
          cursor = boundary;
          value = envelopeValue(clips, boundary, false);
          param.setValueAtTime(value, timeOf(base + boundary));
        }
        const target = envelopeValue(clips, end, true);
        param.setValueAtTime(value, timeOf(base + cursor));
        if (target !== value) param.linearRampToValueAtTime(target, timeOf(base + end));
      });
    }
  }

  function makeVoice(context, bank, target, event, when, skip, duration) {
    const buffer = bank.buffer(context, event.source);
    if (!buffer) return null;
    const offset = event.offset + skip * event.rate;
    const length = Math.min(duration, (buffer.duration - offset) / event.rate);
    if (length <= 0) return null;
    const source = context.createBufferSource();
    const trim = context.createGain();
    const fadeTime = Math.min(.005, length / 3);
    source.buffer = buffer;
    source.playbackRate.value = event.rate;
    source.connect(trim).connect(target);
    trim.gain.setValueAtTime(0, when);
    trim.gain.linearRampToValueAtTime(event.gain, when + fadeTime);
    trim.gain.setValueAtTime(event.gain, when + length - fadeTime);
    trim.gain.linearRampToValueAtTime(0, when + length);
    source.start(when, offset);
    source.stop(when + length);
    const result = {
      event, when, end: when + length,
      stop(at) {
        if (at >= result.end) return;
        if (at <= when) result.end = when;
        else {
          levelControl(trim.gain, 0, at);
          result.end = Math.min(result.end, at + rampTime);
        }
        source.stop(result.end);
      },
      remove: null,
    };
    source.onended = () => {
      source.disconnect();
      trim.disconnect();
      result.remove?.();
    };
    return result;
  }

  function wavBlob(buffer) {
    const bytes = new ArrayBuffer(44 + buffer.length * 4);
    const view = new DataView(bytes);
    const tag = (offset, text) => { for (const [i, letter] of [...text].entries()) view.setUint8(offset + i, letter.charCodeAt(0)); };
    const word = (offset, value) => view.setUint16(offset, value, true);
    const integer = (offset, value) => view.setUint32(offset, value, true);
    tag(0, 'RIFF'); integer(4, bytes.byteLength - 8); tag(8, 'WAVE'); tag(12, 'fmt ');
    integer(16, 16); word(20, 1); word(22, 2); integer(24, buffer.sampleRate);
    integer(28, buffer.sampleRate * 4); word(32, 4); word(34, 16);
    tag(36, 'data'); integer(40, bytes.byteLength - 44);
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    for (let i = 0, offset = 44; i < buffer.length; i++, offset += 4) {
      view.setInt16(offset, Math.round(clamp(left[i], -1, 1) * (left[i] < 0 ? 32768 : 32767)), true);
      view.setInt16(offset + 2, Math.round(clamp(right[i], -1, 1) * (right[i] < 0 ? 32768 : 32767)), true);
    }
    return new Blob([bytes], { type: 'audio/wav' });
  }

  function base64(bytes) {
    if (bytes.toBase64) return bytes.toBase64();
    let raw = '';
    for (let i = 0; i < bytes.length; i += 16384) raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(raw);
  }

  window.createMonitorAudio = function createMonitorAudio(getProject, getPatternId, { guardedOutput = false } = {}) {
    const bank = sampleBank();
    const scheduled = new Map();
    const liveVoices = new Set();
    const activeChannels = new Set();
    const auditions = new Set();
    let context, graph, previewBus, previewMeter, samplePreview, localOutput, localMeter;
    let localMuted = guardedOutput;
    let playing = false, mode = 'song', monitorBus = 0, generation = 0;
    let timeline = arrangement(getProject(), getPatternId(), mode, bank.sources);
    // The clock is an affine mapping from AudioContext time to unwrapped beats; the timer only queues future audio nodes.
    let anchorBeat = 0, anchorTime = 0, queuedBeat = 0, timer;
    const currentBeat = () => playing ? anchorBeat + Math.max(0, context.currentTime - anchorTime) / timeline.speed : anchorBeat;
    const timeOf = beat => anchorTime + (beat - anchorBeat) * timeline.speed;
    function init() {
      if (context) return context;
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      context = new Audio();
      if (guardedOutput) {
        localOutput = context.createGain();
        localOutput.gain.value = localMuted ? 0 : 1;
        localOutput.connect(context.destination);
      }
      graph = mixGraph(context, true, localOutput ?? context.destination);
      if (localOutput) localMeter = graph.tap(localOutput);
      graph.update(getProject());
      graph.monitor(monitorBus);
      previewBus = context.createGain();
      previewBus.gain.value = .75;
      previewBus.connect(localOutput ?? context.destination);
      previewMeter = graph.tap(previewBus);
      return context;
    }
    function resume() {
      const audio = init();
      return audio.state === 'running' ? Promise.resolve() : audio.resume();
    }
    function queue(from, to, chase) {
      rangeSegments(timeline.beats, from, to, (start, end, base, cycle) => {
        for (const event of timeline.events) {
          if (event.start >= end) break;
          if (event.end <= start || (event.start < start && !chase)) continue;
          const key = `${cycle}:${event.id}`;
          if (scheduled.has(key)) continue;
          const target = graph.channels.get(event.channel)?.input.node;
          if (!target) continue;
          const offset = Math.max(start, event.start);
          const voice = makeVoice(context, bank, target, event, timeOf(base + offset), (offset - event.start) * timeline.speed, (event.end - offset) * timeline.speed);
          if (voice) {
            scheduled.set(key, voice);
            liveVoices.add(voice);
            voice.remove = () => {
              liveVoices.delete(voice);
              if (scheduled.get(key) === voice) scheduled.delete(key);
            };
          }
        }
      });
      scheduleAutomation(graph, timeline, from, to, timeOf);
    }
    function pump(chase = false) {
      if (!playing) return;
      const now = context.currentTime;
      const last = anchorBeat + (now + lookahead - anchorTime) / timeline.speed;
      const from = Math.max(queuedBeat, anchorBeat, anchorBeat + (now + quantum - anchorTime) / timeline.speed);
      if (last <= from) return;
      queue(from, last, chase || from > queuedBeat);
      queuedBeat = last;
    }
    function cancel(at, keep) {
      for (const [key, voice] of scheduled) {
        if (keep?.(voice)) continue;
        voice.stop(at);
        scheduled.delete(key);
      }
      for (const insert of graph.inserts.values()) {
        hold(insert.automation, at);
        insert.automation.setValueAtTime(1, at);
      }
    }
    function reanchor(beat, at) {
      anchorBeat = beat;
      anchorTime = at;
      queuedBeat = beat;
    }
    async function play(next = mode) {
      const started = resume();
      if (playing) { setMode(next); return started; }
      mode = next;
      graph.update(getProject());
      timeline = arrangement(getProject(), getPatternId(), mode, bank.sources);
      reanchor(wrap(anchorBeat, timeline.beats), context.currentTime + .04);
      playing = true;
      generation++;
      pump(true);
      const activeTimer = timer = setInterval(pump, 25);
      try {
        await started;
      } catch (error) {
        if (playing && timer === activeTimer) stop();
        throw error;
      }
    }
    function stop() {
      if (playing) {
        playing = false;
        clearInterval(timer);
        cancel(context.currentTime);
        generation++;
      }
      reanchor(0, context?.currentTime ?? 0);
    }
    function seek(beat) {
      const position = clamp(beat, 0, timeline.beats);
      const absolute = position === timeline.beats ? 0 : position;
      const at = (context?.currentTime ?? 0) + (playing ? quantum * 2 : 0);
      if (playing) cancel(at);
      generation++;
      reanchor(absolute, at);
      if (playing) pump(true);
    }
    function setMode(next) {
      if (mode === next) return;
      const old = wrap(currentBeat(), timeline.beats);
      mode = next;
      timeline = arrangement(getProject(), getPatternId(), mode, bank.sources);
      seek(wrap(old, timeline.beats));
    }
    function sync({ schedule = false } = {}) {
      const project = getProject();
      if (graph) graph.update(project);
      if (!schedule) return;
      const previous = timeline;
      const next = arrangement(project, getPatternId(), mode, bank.sources);
      const current = currentBeat();
      const dimensionsChanged = previous.beats !== next.beats || previous.speed !== next.speed;
      const cycle = Math.floor(current / previous.beats);
      const position = previous.beats === next.beats ? current : cycle * next.beats + wrap(current - cycle * previous.beats, next.beats);
      if (playing) {
        const now = context.currentTime;
        const at = Math.max(now + quantum * 2, anchorTime);
        cancel(at, voice => {
          if (dimensionsChanged || voice.when > at || voice.end <= at) return false;
          const replacement = next.eventById.get(voice.event.id);
          return replacement && Object.keys(replacement).every(prop => replacement[prop] === voice.event[prop]);
        });
        timeline = next;
        if (dimensionsChanged) reanchor(position + Math.max(0, at - Math.max(now, anchorTime)) / previous.speed, at);
        queuedBeat = anchorBeat + (at - anchorTime) / timeline.speed;
        pump(true);
      } else {
        timeline = next;
        anchorBeat = position;
      }
    }
    function readTransport() {
      const absoluteBeat = currentBeat();
      const beat = wrap(absoluteBeat, timeline.beats);
      return { playing, mode, beat, totalBeats: timeline.beats, seconds: beat * timeline.speed,
        cycle: Math.floor(absoluteBeat / timeline.beats), generation, absoluteBeat, audioTime: context?.currentTime ?? 0 };
    }
    function readMeters() {
      activeChannels.clear();
      if (!graph) return { inserts: {}, edges: {}, preview: [0, 0], activeChannels };
      const now = context.currentTime;
      for (const { event, when, end } of liveVoices) {
        if (now < when || now >= end || !event.gain) continue;
        if (graph.channels.get(event.channel)?.input.gain > 0) activeChannels.add(event.channel);
      }
      return { ...graph.meters(now), preview: previewMeter.read(now).levels, local: localMeter?.read(now).levels, activeChannels };
    }
    function monitor(bus) {
      monitorBus = bus === 'off' ? bus : Number(bus);
      graph?.monitor(monitorBus);
    }
    function muteLocalOutput(muted) {
      if (localMuted === muted) return;
      localMuted = muted;
      if (!localOutput) return;
      if (muted) {
        const now = context.currentTime;
        localOutput.gain.cancelScheduledValues(now);
        localOutput.gain.setValueAtTime(0, now);
      } else levelControl(localOutput.gain, 1, context.currentTime);
    }
    function auditionMixer(id, parameter, value, destination) {
      graph?.auditionMixer(id, parameter, value, destination);
    }
    async function captureInput(insertId) {
      const audio = init();
      if (typeof audio.createMediaStreamDestination !== 'function') {
        throw new Error('This browser does not support recording from the mixer.');
      }
      await resume();
      const output = graph.inserts.get(insertId)?.output.node;
      if (!output) throw new RangeError(`Mixer insert ${insertId} does not exist.`);
      const destination = audio.createMediaStreamDestination();
      output.connect(destination);
      const { stream } = destination;
      let released = false;
      return {
        stream,
        release() {
          if (released) return;
          released = true;
          if (graph.inserts.get(insertId)?.output.node === output) output.disconnect(destination);
          for (const track of stream.getTracks()) track.stop();
        },
      };
    }

    function audition(source, offset, rate, volume, length, pan = 0) {
      const descriptor = bank.sources.get(source);
      if (!descriptor || offset >= descriptor.duration) return null;
      const started = resume();
      const target = context.createStereoPanner();
      target.pan.value = pan;
      target.connect(previewBus);
      const when = context.currentTime + quantum;
      const voice = makeVoice(context, bank, target, { source, offset, rate, gain: volume }, when, 0, length);
      if (voice) {
        voice.started = started.catch(error => {
          voice.stop(context.currentTime);
          throw error;
        });
        auditions.add(voice);
        voice.remove = () => { target.disconnect(); auditions.delete(voice); if (samplePreview === voice) samplePreview = null; };
      } else target.disconnect();
      return voice;
    }
    function preview(source, offset = 0) {
      samplePreview?.stop(context.currentTime);
      samplePreview = audition(source, Math.max(0, offset), 1, 1, Infinity);
      return samplePreview?.started;
    }
    function previewNote(ch, pitch) {
      const channel = typeof ch === 'object' ? ch : getProject().channels.find(c => c.id === ch);
      if (!channel) return;
      return audition(channel.source, 0, ratio(pitch), channel.gain, .52, channel.pan)?.started.catch(console.error);
    }
    function stopPreview() {
      for (const voice of auditions) voice.stop(context.currentTime);
    }
    async function importAudio(file) {
      const audio = init();
      const bytes = new Uint8Array(await file.arrayBuffer());
      const id = `audio-${Array.from(crypto.getRandomValues(new Uint32Array(2)), n => n.toString(16).padStart(8, '0')).join('')}`;
      const data = base64(bytes);
      const source = await bank.decode(audio, id, file.name, bytes.buffer);
      return { ...source, data };
    }
    async function restoreMedia(media) {
      await Promise.all(Object.values(media).map(({ id, name, data }) => {
        if (bank.sources.has(id)) return;
        const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0));
        return bank.decode(init(), id, name, bytes.buffer);
      }));
    }
    async function exportWav(bus = 0) {
      const project = getProject();
      const song = arrangement(project, getPatternId(), 'song', bank.sources);
      const sampleRate = 44100;
      const Offline = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
      const offline = new Offline(2, Math.ceil(song.beats * song.speed * sampleRate), sampleRate);
      const render = mixGraph(offline, false);
      render.update(project);
      render.monitor(Number(bus));
      for (const event of song.events) {
        const target = render.channels.get(event.channel)?.input.node;
        if (target) makeVoice(offline, bank, target, event, event.start * song.speed, 0, (event.end - event.start) * song.speed);
      }
      scheduleAutomation(render, song, 0, song.beats, beat => beat * song.speed);
      return wavBlob(await offline.startRendering());
    }
    return { sources: bank.sources, play, stop, seek, setMode, sync, readTransport, readMeters, monitor, auditionMixer, captureInput,
      preview, stopPreview, previewNote, muteLocalOutput, importAudio, restoreMedia, exportWav };
  };
})();
