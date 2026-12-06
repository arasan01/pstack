(() => {
  'use strict';

  const STEP_SECONDS = 15;
  const LOOKAHEAD = .075;
  const START_LEAD = .028;
  const EPSILON = 1e-7;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const stepSeconds = project => STEP_SECONDS / project.tempo;
  const PCM_RATE = 44100;
  const patches = {
    sub: ['sawtooth', .23, .006, .46, 370],
    glass: ['triangle', .12, .11, .75, 1900],
    pulse: ['square', .11, .012, .42, 1800],
    keys: ['triangle', .14, .005, .24, 3200]
  };
  const hz = pitch => 440 * 2 ** ((pitch - 69) / 12);
  const percussion = {
    kick: [.42, .21, 49, 0], snare: [.30, .17, 175, 2100],
    hat: [.22, .06, 0, 7000], open: [.20, .26, 0, 6100],
    clap: [.24, .13, 0, 1500], tom: [.27, .20, 104, 0],
    perc: [.18, .091, 390, 3800], shaker: [.15, .13, 0, 4300],
    rim: [.16, .055, 580, 4200], crash: [.14, .38, 0, 5100]
  };
  const gm = {35: 'kick', 36: 'kick', 37: 'rim', 38: 'snare', 39: 'clap', 40: 'snare', 41: 'tom', 42: 'hat', 43: 'tom', 44: 'hat', 45: 'tom', 46: 'open', 47: 'tom', 48: 'tom', 49: 'crash', 50: 'tom', 51: 'crash'};
  const effects = {
    eq: {name: 'Channel EQ', params: {low: 0, mid: 0, frequency: 1000, high: 0, q: 1}},
    compressor: {name: 'Compressor', params: {threshold: -24, ratio: 4, attack: 12, release: 120, makeup: 0}},
    delay: {name: 'Stereo Delay', params: {time: 290, feedback: 32, mix: 30}},
    reverb: {name: 'Room Reverb', params: {mix: 28}},
    gain: {name: 'Gain', params: {gain: 0}}
  };
  const returns = {bus1: {name: 'Room', type: 'reverb'}, bus2: {name: 'Delay', type: 'delay'}};
  const decibels = db => 10 ** (db / 20);
  window.BeatMixModel = {effects, returns};

  function hash(...parts) {
    let bits = 2166136261;
    for (const part of parts) {
      const text = String(part);
      for (let i = 0; i < text.length; ++i) bits = Math.imul(bits ^ text.charCodeAt(i), 16777619);
      bits = Math.imul(bits ^ 255, 16777619);
    }
    bits = Math.imul(bits ^ (bits >>> 16), 0x85ebca6b);
    bits = Math.imul(bits ^ (bits >>> 13), 0xc2b2ae35);
    bits ^= bits >>> 16;
    return (bits >>> 0) / 4294967296;
  }

  function decayEnvelope(ctx, destination, at, duration, peak, attack = .002, sustain) {
    const env = ctx.createGain();
    const gain = env.gain;
    const apex = at + Math.min(attack, duration * .3);
    gain.setValueAtTime(0, at);
    gain.linearRampToValueAtTime(peak, apex);
    if (sustain) {
      const steady = at + duration * .8;
      gain.exponentialRampToValueAtTime(Math.max(.00001, peak * sustain), steady);
    }
    gain.exponentialRampToValueAtTime(.00001, at + duration);
    env.connect(destination);
    return env;
  }

  function startSource(source, env, at, end, filter) {
    source.connect(filter ?? env);
    if (filter) filter.connect(env);
    source.onended = () => { source.disconnect(); filter?.disconnect(); env.disconnect(); };
    source.start(at);
    if (end !== undefined) source.stop(end);
  }

  function noiseBuffer(ctx) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .45), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 239805;
    for (let i = 0; i < samples.length; ++i) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      samples[i] = seed / 2147483648 - 1;
    }
    return buffer;
  }

  function drum(sound, voice, destination, at, maximum, velocity, vintage, tune = 0) {
    const {ctx} = sound;
    const [level, decay, pitch, cutoff] = percussion[voice] ?? percussion.perc;
    const duration = Math.min(maximum, decay * (vintage ? .78 : 1));
    const peak = level * (velocity / 127) ** 1.6;
    if (pitch) {
      const oscillator = ctx.createOscillator();
      oscillator.type = vintage && voice !== 'kick' ? 'triangle' : 'sine';
      const fundamental = pitch * (vintage ? 1.24 : 1) * 2 ** (tune / 12);
      oscillator.frequency.setValueAtTime(fundamental * (voice === 'kick' ? 3.2 : 1.65), at);
      oscillator.frequency.exponentialRampToValueAtTime(fundamental, at + Math.min(.045, duration * .48));
      const body = decayEnvelope(ctx, destination, at, duration, peak * (cutoff ? .44 : 1));
      startSource(oscillator, body, at, at + duration);
    }
    if (cutoff || voice === 'kick') {
      sound.noise ??= noiseBuffer(ctx);
      const bright = Math.min(ctx.sampleRate * .44, (voice === 'kick' ? 2800 : cutoff) * (vintage ? .63 : 1) * 2 ** (tune / 24));
      const bursts = voice === 'clap' ? 3 : 1;
      for (let i = 0; i < bursts; ++i) {
        const offset = i * .011;
        if (offset >= duration * .75) break;
        const when = at + offset;
        const tail = voice === 'kick' ? Math.min(.013, duration) : i < bursts - 1 ? Math.min(.019, duration - offset) : duration - offset;
        const accent = voice === 'kick' ? .32 : i < bursts - 1 ? .7 : 1;
        const source = ctx.createBufferSource();
        source.buffer = sound.noise;
        const filter = ctx.createBiquadFilter();
        filter.type = bright >= 5000 ? 'highpass' : 'bandpass';
        filter.frequency.value = bright;
        filter.Q.value = voice === 'snare' ? .55 : .9;
        const env = decayEnvelope(ctx, destination, when, tail, peak * accent, .001);
        startSource(source, env, when, when + tail, filter);
      }
    }
    return {voicePeak: peak, duration};
  }

  function synth({ctx}, track, pitch, destination, at, duration, velocity, heldSources) {
    const patch = patches[track?.patch] ? track.patch : 'keys';
    const [form, peakScale, attack, sustain, cutoff] = patches[patch];
    const peak = peakScale * (velocity / 127) ** 1.4;
    const frequency = hz(pitch);
    for (const [type, interval, amplitude, detune] of [[form, 0, 1, 0], [patch === 'glass' ? 'sawtooth' : 'sine', patch === 'keys' ? 12 : 0, .26, patch === 'glass' ? 9 : -5]]) {
      const oscillator = ctx.createOscillator();
      oscillator.type = amplitude === 1 ? track?.instrument?.wave ?? type : type;
      oscillator.frequency.value = frequency * 2 ** (interval / 12);
      oscillator.detune.value = detune + (track?.instrument?.detune ?? 0);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = track?.instrument?.resonance ?? (patch === 'sub' ? 2.4 : .7);
      const level = Math.min(ctx.sampleRate * .42, Math.max(frequency * 1.3, track?.instrument?.cutoff ?? cutoff));
      filter.frequency.setValueAtTime(level * (1 + velocity / 310), at);
      filter.frequency.exponentialRampToValueAtTime(level * .62, at + Math.min(.16, duration * .7));
      const rise = (track?.instrument?.attack ?? attack * 1000) / 1000;
      if (heldSources) {
        const env = ctx.createGain();
        env.gain.setValueAtTime(0,at);
        env.gain.linearRampToValueAtTime(peak*amplitude,at+rise);
        env.gain.setTargetAtTime(peak*amplitude*sustain,at+rise,.07);
        env.connect(destination);
        startSource(oscillator,env,at,undefined,filter);
        heldSources.push(oscillator);
      } else {
        const env = decayEnvelope(ctx,destination,at,duration,peak*amplitude,rise,sustain);
        startSource(oscillator,env,at,at+duration,filter);
      }
    }
    return {voicePeak: peak, duration};
  }

  function renderNote(sound, event, destination, at, duration, heldSources) {
    const voice = event.voice ?? (event.track?.kind === 'drums' || event.track?.kind === 'kit' || /kit|drum/i.test(event.track?.patch) ? gm[event.pitch] ?? 'perc' : null);
    if (voice === 'click') {
      const note = sound.ctx.createOscillator();
      note.frequency.value = event.pitch;
      const time = Math.min(duration, .036);
      const env = decayEnvelope(sound.ctx, destination, at, time, .12, .001);
      startSource(note, env, at, at + time);
      return null;
    }
    return voice && percussion[voice]
      ? drum(sound, voice, destination, at, duration, event.velocity, event.track?.patch === 'cr-78', (event.tune ?? 0) + (event.track?.instrument?.tune ?? 0))
      : synth(sound, event.track, event.pitch ?? 60, destination, at, duration, event.velocity, heldSources);
  }

  function generatedAudio(kind, length, sampleRate, seed) {
    const samples = new Float32Array(Math.max(1, Math.ceil(length * sampleRate)));
    let random = Math.floor(hash(seed) * 4294967296);
    let lowNoise = 0;
    for (let i = 0; i < samples.length; ++i) {
      const time = i / sampleRate;
      const phase = time / length;
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      const white = random / 2147483648 - 1;
      lowNoise += .024 * (white - lowNoise);
      const fade = Math.min(1, time / .012, (length - time) / .020);
      if (kind === 'percussion') {
        const hit = (phase * 8) % 1;
        samples[i] = fade * Math.exp(-hit * 10) * (.16 * Math.sin(time * 2 * Math.PI * 174) + .22 * (white - lowNoise));
      } else {
        const pulse = .76 + .24 * Math.sin(phase * Math.PI * 4);
        const tone = .08 * Math.sin(time * 2 * Math.PI * 110) + .047 * Math.sin(time * 2 * Math.PI * 164.814);
        samples[i] = fade * pulse * (kind === 'ambience' ? .4 * tone + .47 * lowNoise : tone + .24 * lowNoise);
      }
    }
    return samples;
  }

  const generatedSources = new WeakMap();

  function audioDuration(region, seconds) {
    const wave = region.wave;
    if (wave.pcm) return wave.pcm.length / (wave.sampleRate ?? PCM_RATE);
    return region.flex?.bufferDuration ?? (region.sourceDuration ?? region.sourceLength ?? region.length) * seconds;
  }

  function readPCM(region, seconds) {
    const wave = region?.wave;
    if (!wave) return null;
    const sampleRate = wave.sampleRate ?? PCM_RATE;
    if (wave.pcm) return {pcm:wave.pcm, sampleRate};
    const duration = audioDuration(region, seconds);
    const old = generatedSources.get(wave);
    if (old?.duration === duration) return old;
    const source = {pcm:generatedAudio(wave.kind,duration,sampleRate,wave.seed ?? wave.kind),sampleRate,duration};
    generatedSources.set(wave,source);
    return source;
  }

  function audioSlices(region, seconds) {
    const folder = region.takeFolder;
    if (folder) {
      return folder.comp.flatMap(({start,end,takeId}) => {
        const take = folder.takes.find(item => item.id === takeId);
        if (!take?.wave) return [];
        const source = {...take,length:region.length};
        const bufferDuration = audioDuration(source,seconds);
        const offset = ((take.offset ?? 0) + start) * seconds;
        const limit = Math.min(bufferDuration,((take.offset ?? 0) + (take.sourceLength ?? region.length)) * seconds);
        const duration = Math.min((end-start)*seconds,limit-offset);
        return duration > 0 ? [{source,start:start*seconds,duration,offset,rate:1,bufferDuration}] : [];
      });
    }
    if (!region.wave) return [];
    const bufferDuration = audioDuration(region,seconds);
    const offset = Math.max(0,region.flex?.sourceStart ?? (region.offset ?? 0)*seconds);
    const span = Math.min(bufferDuration-offset,region.flex?.sourceDuration ?? (region.sourceLength ?? Infinity)*seconds);
    if (span <= 0) return [];
    const segments = (region.flex ? window.BeatFlex?.flexPlaybackSegments(region,span,STEP_SECONDS/seconds) : null) ??
      [{source:0,start:0,duration:span,rate:1}];
    return segments.map(segment=>({source:region,start:segment.start,duration:segment.duration,
      offset:offset+segment.source,rate:segment.rate,bufferDuration}));
  }

  function audioPassLength(region, slices, seconds) {
    if (region.takeFolder && region.loop) return region.sourceLength ?? region.length;
    return slices.reduce((end,slice) => Math.max(end,slice.start+slice.duration),0) / seconds;
  }

  function regionBuffer(sound, region, duration, seconds) {
    const wave = region.wave;
    const key = wave.pcm ?? duration;
    const previous = sound.buffers.get(wave);
    if (previous?.key === key) return previous.buffer;
    const {pcm,sampleRate} = readPCM(region,seconds);
    const buffer = sound.ctx.createBuffer(1,pcm.length,sampleRate);
    buffer.getChannelData(0).set(pcm);
    sound.buffers.set(wave,{key,buffer});
    return buffer;
  }

  function playBuffer(sound, event, destination, at, duration) {
    const buffer = regionBuffer(sound,event.audioSource,event.bufferDuration,event.seconds);
    const playable = Math.min(duration,(buffer.duration-event.offset)/event.rate);
    if (!(playable > EPSILON)) return null;
    duration = playable;
    const source = sound.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = event.rate;
    const regionGain = bufferEnvelope(sound.ctx,event.region,event.localStep,at,duration,event.seconds,
      Math.min(event.region.flex ? .0018 : .007,duration/3));
    let takeGain;
    if (event.region.takeFolder) {
      takeGain = bufferEnvelope(sound.ctx,event.audioSource,event.passStep,at,duration,event.seconds,0);
      source.connect(takeGain).connect(regionGain);
    } else source.connect(regionGain);
    regionGain.connect(destination);
    source.onended = () => {source.disconnect();takeGain?.disconnect();regionGain.disconnect();};
    source.start(at,event.offset,playable*event.rate);
    return {duration:playable};
  }

  function bufferEnvelope(ctx,region,local,at,duration,seconds,edge) {
    const node = ctx.createGain();
    const {fadeIn=0,fadeOut=0,length} = region;
    const end = local + duration/seconds;
    const amplitude = decibels(region.gainDb ?? 0);
    const factor = step => amplitude*clamp(Math.min(fadeIn?step/fadeIn:1,fadeOut?(length-step)/fadeOut:1),0,1);
    const left = local+edge/seconds;
    const right = end-edge/seconds;
    const gain = node.gain;
    gain.setValueAtTime(edge?0:factor(local),at);
    if (edge) gain.linearRampToValueAtTime(factor(left),at+edge);
    if (fadeIn || fadeOut) {
      const turns = fadeIn+fadeOut>length ? [length*fadeIn/(fadeIn+fadeOut)] : [fadeIn,length-fadeOut];
      for (const step of turns) {
        if (step>left && step<right) gain.linearRampToValueAtTime(factor(step),at+(step-local)*seconds);
      }
    }
    gain.linearRampToValueAtTime(factor(right),at+duration-edge);
    if (edge) gain.linearRampToValueAtTime(0,at+duration);
    return node;
  }

  function rowCycle(pattern, row) {
    const first = row.loopStart ?? 0;
    const end = Math.min(row.loopEnd ?? pattern.length - 1, pattern.length - 1);
    const width = row.rate ?? pattern.rate;
    const slots = [];
    let span = 0;
    let widest = 0;
    for (let index = first; index <= end; ++index) {
      const cell = row.steps[index];
      if (cell?.skip) continue;
      const rate = cell?.rate ?? width;
      slots.push({index, cell, width: rate});
      span += rate;
      widest = Math.max(widest, rate);
    }
    return {slots, span, widest, direction: row.direction ?? pattern.direction};
  }

  function orderedSlots(cycle, seed, lap) {
    const {direction, slots} = cycle;
    if (direction === 'reverse' || (direction === 'pingpong' && lap % 2)) return slots.toReversed();
    if (direction === 'random') return slots.toSorted((a, b) => hash(seed, lap, a.index) - hash(seed, lap, b.index));
    return slots;
  }

  function patternEvents(pattern, regionId, track, start, end, from, to, iteration, emit, regionStart = start) {
    const solo = pattern.rows.some(row => row.solo);
    for (const row of pattern.rows) {
      if (row.mute || (solo && !row.solo)) continue;
      const cycle = rowCycle(pattern, row);
      const {span, widest} = cycle;
      if (!span) continue;
      const seed = `${regionId}:${row.id}`;
      const first = Math.max(0, Math.floor((from - start - widest * 2) / span));
      const stop = Math.ceil((Math.min(to, end) - start + widest / 2) / span);
      for (let lap = first; lap < stop; ++lap) {
        const slots = orderedSlots(cycle, seed, iteration + lap);
        let edge = start + lap * span;
        let held = false;
        for (let ordinal = 0; ordinal < slots.length; ++ordinal) {
          const {index, cell, width} = slots[ordinal];
          const base = edge;
          edge += width;
          if (base - width / 2 >= to) break;
          if (held) { held = Boolean(cell?.tie); continue; }
          if (!cell?.on || cell.velocity <= 0 || cell.gate <= 0) continue;
          if ((cell.chance ?? 100) < 100 && hash(seed, iteration, lap, ordinal) * 100 >= cell.chance) continue;
          const swing = (lap * slots.length + ordinal) % 2 ? (row.swing ?? pattern.swing) / 100 : 0;
          const onset = Math.max(start, base + (swing + (cell.offset ?? 0) / 100) * width);
          const count = Math.max(1, cell.repeat ?? 1);
          const tune = (cell.note ?? 0) + 12 * (cell.octave ?? 0);
          const pitch = clamp((row.note ?? 60) + tune, 0, 127);
          let heldBeats = 0;
          if (cell.tie && count === 1) {
            held = true;
            for (let next = ordinal + 1; next < slots.length; ++next) {
              heldBeats += slots[next].width;
              if (!slots[next].cell?.tie) break;
            }
          }
          const duration = width * cell.gate / 100 / count + heldBeats;
          for (let repeat = 0; repeat < count; ++repeat) {
            const pos = onset + repeat * width / count;
            if (pos < from - EPSILON || pos >= to - EPSILON || pos >= end - EPSILON) continue;
            emit({pos, length: Math.min(duration, end - pos), regionId, track, rowId: row.id,
              step: index, localStep: pos - regionStart, voice: row.voice, pitch, tune, velocity: cell.velocity, gate: cell.gate});
          }
        }
      }
    }
  }

  function regionEvents(region, track, from, to, boundary, seconds, iteration, emit, chase) {
    const start = region.start + (track.delayMs ?? 0) / 1000 / seconds;
    const end = start + region.length;
    if (region.muted || start >= to - EPSILON || end <= from + EPSILON) return;
    const transpose = (region.transpose ?? 0) + (track.transpose ?? 0);
    const velocityOffset = (region.velocityOffset ?? 0) + (track.velocityOffset ?? 0);
    const render = transpose || velocityOffset ? event => {
      emit({...event, pitch: clamp(event.pitch + transpose, 0, 127),
        tune: (event.tune ?? 0) + transpose, velocity: clamp(event.velocity + velocityOffset, 1, 127)});
    } : emit;
    if (region.kind === 'pattern' && region.pattern) {
      const span = region.sourceLength ?? region.pattern.length * region.pattern.rate;
      if (span <= 0) return;
      const first = region.loop ? Math.max(0, Math.floor((from - start) / span)) : 0;
      for (let pass = first; region.loop || pass === 0; ++pass) {
        const base = start + pass * span;
        if (base >= Math.min(end, to) - EPSILON) break;
        patternEvents(region.pattern, region.id, track, base, Math.min(end, base + span), from, to, iteration + pass, render, start);
      }
    } else if (region.kind === 'midi' && region.notes?.length) {
      const span = region.sourceLength ?? region.notes.reduce((maximum, note) => Math.max(maximum, note.start + note.length), 0);
      if (span <= 0) return;
      const first = region.loop ? Math.max(0, Math.floor((from - start) / span)) : 0;
      for (let pass = first; region.loop || pass === 0; ++pass) {
        const base = start + pass * span;
        if (base >= Math.min(end, to) - EPSILON) break;
        for (const note of region.notes) {
          const origin = base + (region.quantize ? Math.round(note.start / region.quantize) * region.quantize : note.start);
          const finish = Math.min(end, base + span, origin + note.length);
          const pos = chase ? Math.max(origin, from) : origin;
          if (pos < from - EPSILON || pos >= to - EPSILON || finish <= pos + EPSILON || note.velocity <= 0) continue;
          render({pos, length: finish - pos, regionId: region.id, track, step: Math.floor(note.start), localStep: origin - start,
            pitch: note.pitch, velocity: note.velocity});
        }
      }
    } else if (region.kind === 'audio') {
      const slices = audioSlices(region,seconds);
      const span = audioPassLength(region,slices,seconds);
      if (!(span > 0)) return;
      const first = region.loop ? Math.max(0,Math.floor((from-start+EPSILON)/span)) : 0;
      for (let pass=first; region.loop || pass===0; ++pass) {
        const origin = start+pass*span;
        if (origin >= Math.min(end,to)-EPSILON) break;
        for (const slice of slices) {
          const entry = origin+slice.start/seconds;
          const pos = chase ? Math.max(entry,from) : entry;
          const finish = Math.min(end,boundary,origin+span,entry+slice.duration/seconds);
          if (pos < from-EPSILON || pos >= to-EPSILON || finish <= pos+EPSILON) continue;
          emit({pos,length:finish-pos,region,regionId:region.id,track,localStep:pos-start,
            step:Math.floor(pos-start),passStep:pos-origin,audioSource:slice.source,bufferDuration:slice.bufferDuration,
            offset:slice.offset+(pos-entry)*seconds*slice.rate,rate:slice.rate,seconds});
        }
      }
    }
  }

  function liveCellEvents(cell, track, origin, from, to, boundary, seconds, iteration, emit, chase) {
    const region = cell.region;
    const sourceLength = region.sourceLength ?? region.length;
    const loop = region.loop !== false;
    const length = loop ? boundary - origin : Math.min(region.flex ? region.length : sourceLength,boundary-origin);
    regionEvents({...region, start: origin, length, sourceLength, loop}, track,
      from, to, boundary, seconds, iteration, event => emit({...event, cell}), chase);
  }

  function projectEvents(project, from, to, boundary, seconds, iteration, emit, chase, live, cycleSpan = 0, launchLaps, tracksEnd = boundary) {
    const solo = project.tracks.some(track => track.solo);
    for (const track of project.tracks) {
      if (track.mute || (solo && !track.solo)) continue;
      if (live?.ownership?.[track.id] === 'live') {
        const cell = live.running?.[track.id];
        if (!cell) continue;
        const origin = cell.origin - (iteration - launchLaps.get(cell)) * cycleSpan;
        liveCellEvents(cell, track, origin, from, to, boundary, seconds, iteration, emit, chase);
      } else {
        for (const region of project.regions) {
          if (region.trackId === track.id && from < tracksEnd - EPSILON) {
            regionEvents(region, track, from, Math.min(to, tracksEnd), tracksEnd, seconds, iteration, emit, chase);
          }
        }
      }
    }
    if (project.metronome) {
      for (let beat = Math.ceil((from - EPSILON) / 4) * 4; beat < Math.min(to, tracksEnd) - EPSILON; beat += 4) {
        emit({pos: beat, length: .5, voice: 'click', pitch: beat % 16 ? 920 : 1510, velocity: 100});
      }
    }
  }

  function limitOutput(ctx) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 7;
    limiter.ratio.value = 8;
    limiter.attack.value = .003;
    limiter.release.value = .09;
    return limiter;
  }

  function soundGraph(ctx, localMonitorMuted) {
    const master = ctx.createGain();
    master.gain.value = .86;
    const limiter = limitOutput(ctx);
    let monitor;
    if (localMonitorMuted === undefined) {
      master.connect(limiter).connect(ctx.destination);
    } else {
      monitor = ctx.createGain();
      monitor.gain.value = localMonitorMuted ? 0 : 1;
      limiter.connect(monitor).connect(ctx.destination);
      master.connect(ctx.destination);
    }
    return {ctx, master, limiter, monitor, buffers: new WeakMap(), noise: null};
  }

  function meterTap(ctx, source) {
    const split = ctx.createChannelSplitter(2);
    source.connect(split);
    const analysers = [ctx.createAnalyser(), ctx.createAnalyser()];
    analysers.forEach((analyser, channel) => {
      analyser.fftSize = 512;
      split.connect(analyser, channel);
    });
    return {analysers, samples: new Float32Array(512), peak: [0, 0]};
  }

  function createStrip(ctx, output, withMeter, mix) {
    const input = ctx.createGain();
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();
    input.connect(gain).connect(pan);
    const direct = ctx.createGain();
    pan.connect(direct).connect(output);
    return {ctx, input, gain, pan, direct, meter: withMeter ? meterTap(ctx, pan) : null,
      mix, level: undefined, balance: undefined, sends: new Map(), effectKey: '', effectNodes: []};
  }

  function roomImpulse(ctx) {
    const frames = Math.floor(ctx.sampleRate * 1.4);
    const impulse = ctx.createBuffer(2, frames, ctx.sampleRate);
    let seed = 91;
    for (let channel = 0; channel < 2; ++channel) {
      const samples = impulse.getChannelData(channel);
      for (let index = 0; index < frames; ++index) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const phase = index / frames;
        samples[index] = (seed / 2147483648 - 1) * Math.min(1, phase * 100) * (1 - phase) ** 3.1;
      }
    }
    return impulse;
  }

  function eqBands(ctx, params) {
    const nodes = ['lowshelf', 'peaking', 'highshelf'].map(type => {
      const node = ctx.createBiquadFilter();
      node.type = type;
      return node;
    });
    nodes[0].frequency.value = 140;
    nodes[0].gain.value = params.low;
    nodes[1].frequency.value = params.frequency;
    nodes[1].gain.value = params.mid;
    nodes[1].Q.value = params.q;
    nodes[2].frequency.value = 5000;
    nodes[2].gain.value = params.high;
    return nodes;
  }

  function buildEffect(ctx, spec, mix, wetOnly = false) {
    const params = {...effects[spec.type].params, ...spec.params};
    if (spec.type === 'eq') {
      const nodes = eqBands(ctx, params);
      nodes[0].connect(nodes[1]).connect(nodes[2]);
      return effectUnit(nodes[0], nodes[2], nodes, spec, {
        low:[nodes[0].gain], frequency:[nodes[1].frequency], mid:[nodes[1].gain], q:[nodes[1].Q], high:[nodes[2].gain]
      });
    }
    if (spec.type === 'compressor') {
      const input = ctx.createDynamicsCompressor();
      const output = ctx.createGain();
      input.threshold.value = params.threshold;
      input.ratio.value = params.ratio;
      input.attack.value = params.attack / 1000;
      input.release.value = params.release / 1000;
      output.gain.value = decibels(params.makeup);
      input.connect(output);
      return effectUnit(input, output, [input, output], spec, {threshold:[input.threshold], ratio:[input.ratio],
        attack:[input.attack, milliseconds], release:[input.release, milliseconds], makeup:[output.gain, decibels]});
    }
    if (spec.type === 'gain') {
      const gain = ctx.createGain();
      gain.gain.value = decibels(params.gain);
      return effectUnit(gain, gain, [gain], spec, {gain:[gain.gain, decibels]});
    }
    const input = ctx.createGain();
    const wet = ctx.createGain();
    const output = ctx.createGain();
    const processor = spec.type === 'reverb' ? ctx.createConvolver() : ctx.createDelay(2);
    const nodes = [input, wet, output, processor];
    const parameters = {};
    if (spec.type === 'reverb') processor.buffer = mix.impulse ??= roomImpulse(ctx);
    else {
      processor.delayTime.value = params.time / 1000;
      const feedback = ctx.createGain();
      feedback.gain.value = params.feedback / 100;
      processor.connect(feedback).connect(processor);
      parameters.time = [processor.delayTime, milliseconds];
      parameters.feedback = [feedback.gain, percent];
      nodes.push(feedback);
    }
    if (!wetOnly) {
      const dry = ctx.createGain();
      dry.gain.value = 1 - params.mix / 100;
      input.connect(dry).connect(output);
      parameters.mix = [wet.gain, percent, dry.gain];
      nodes.push(dry);
    }
    wet.gain.value = wetOnly ? 1 : params.mix / 100;
    input.connect(processor).connect(wet).connect(output);
    return effectUnit(input, output, nodes, spec, parameters);
  }

  const percent = value => value / 100;
  const milliseconds = value => value / 1000;
  function effectUnit(input, output, nodes, spec, parameters) {
    let previous = {...effects[spec.type].params, ...spec.params};
    function sync(config, now) {
      const values = {...effects[spec.type].params, ...config};
      for (const [key, [parameter, convert, complement]] of Object.entries(parameters)) {
        if (previous[key] === values[key]) continue;
        const gain = convert ? convert(values[key]) : values[key];
        changeParam(parameter, gain, now);
        if (complement) changeParam(complement, 1 - gain, now);
      }
      previous = values;
    }
    return {input, output, nodes, sync};
  }

  function createMix(ctx, output, withMeter, cache) {
    return {ctx, output, withMeter, buses: new Map(), cache};
  }

  function auxBus(mix, id) {
    let bus = mix.buses.get(id);
    if (!bus) {
      const {ctx} = mix;
      const strip = createStrip(ctx, mix.output, mix.withMeter);
      const processor = buildEffect(ctx, {type: returns[id].type}, mix.cache, true);
      processor.output.connect(strip.input);
      bus = {input: processor.input, strip};
      mix.buses.set(id, bus);
    }
    return bus;
  }

  function applyInserts(strip, inserts = [], cache, now) {
    const key = inserts.map(effect => effect.bypass ? '' : effect.type).join(':');
    if (strip.effectKey === key) {
      let index = 0;
      for (const spec of inserts) if (!spec.bypass && effects[spec.type]) strip.units[index++].sync(spec.params, now);
      return;
    }
    strip.effectKey = key;
    strip.input.disconnect();
    for (const node of strip.effectNodes) node.disconnect();
    strip.effectNodes.length = 0;
    strip.units = [];
    let tail = strip.input;
    for (const effect of inserts) {
      if (effect.bypass || !effects[effect.type]) continue;
      const plugin = buildEffect(strip.ctx, effect, cache);
      tail.connect(plugin.input);
      tail = plugin.output;
      strip.units.push(plugin);
      strip.effectNodes.push(...plugin.nodes);
    }
    tail.connect(strip.gain);
  }

  function changeParam(param, value, time) {
    if (time > 0) param.setTargetAtTime(value, time, .008);
    else param.value = value;
  }

  function mixStrip(strip, track, solo, now, cache) {
    const level = track.mute || (solo && !track.solo) ? 0 : track.volume;
    if (level !== strip.level) {
      changeParam(strip.gain.gain, level, strip.level === undefined ? 0 : now);
      strip.level = level;
    }
    if (track.pan !== strip.balance) {
      changeParam(strip.pan.pan, track.pan, strip.balance === undefined ? 0 : now);
      strip.balance = track.pan;
    }
    applyInserts(strip, track.inserts, cache ?? strip.mix?.cache, now);
    if (!strip.mix) return;
    const output = track.output ?? 'stereo';
    if (output !== strip.output) {
      changeParam(strip.direct.gain, output === 'stereo' ? 1 : 0, strip.output === undefined ? 0 : now);
      strip.output = output;
    }
    for (const id of Object.keys(returns)) {
      const level = (track.sends?.[id] ?? 0) + (output === id ? 1 : 0);
      let send = strip.sends.get(id);
      if (!send && level > 0) {
        const gain = strip.ctx.createGain();
        gain.gain.value = level;
        strip.pan.connect(gain).connect(auxBus(strip.mix, id).input);
        send = {gain, level};
        strip.sends.set(id, send);
      }
      if (send && level !== send.level) {
        changeParam(send.gain.gain, level, now);
        send.level = level;
      }
    }
  }

  function mixReturns(mix, project, now) {
    for (const [id, bus] of mix.buses) {
      mixStrip(bus.strip, {volume: .72, pan: 0, ...project.auxes?.[id]}, false, now, mix.cache);
    }
  }

  function projectBounds(project, cycle) {
    const end = project.bars * 16;
    if (!cycle) return {start: 0, end, loop: false};
    const start = clamp(project.cycle[0], 0, end);
    const right = clamp(project.cycle[1], start, end);
    return right > start ? {start, end: right, loop: true} : {start: 0, end, loop: false};
  }

  function cursorAt(run, elapsed) {
    const first = run.end - run.origin;
    // The project marker stops arrangement playback, not the Live Loops clock.
    if (!run.loop && run.source === 'song') return {pos: run.origin + elapsed, lap: 0, edge: Infinity};
    if (!run.loop || elapsed < first - EPSILON) return {pos: Math.min(run.end, run.origin + elapsed), lap: 0, edge: first};
    const span = run.end - run.start;
    const n = Math.max(0, elapsed - first);
    const lap = Math.floor((n + EPSILON) / span);
    return {pos: run.start + Math.max(0, n - lap * span), lap: lap + 1, edge: first + (lap + 1) * span};
  }

  function previewPlan(app, kind, id) {
    const seconds = stepSeconds(app.project);
    if (kind === 'project-audio') {
      const item = window.BeatProjectAudio?.preview(app,id);
      return item ? audioPreviewPlan(item.region,item.track,app.project.tempo,item.length,item.loop) : null;
    }
    if (kind === 'take-folder') {
      const region = app.regionById(id);
      if (!region?.takeFolder) return null;
      const track = {id:region.trackId,name:region.name,kind:'audio',volume:1,pan:0};
      return audioPreviewPlan(region,track,app.project.tempo);
    }
    const item = kind === 'sound' ? app.soundForPreview?.(id) : null;
    const pattern = item ? item.patternId && app.patternForPreview('candidate', item.patternId) : app.patternForPreview(kind, id);
    if (pattern) {
      const track = item ? {kind: item.trackKind, patch: item.patch} :
        kind === 'region' ? app.project.tracks.find(track => track.id === app.project.regions.find(region => region.id === id)?.trackId) : null;
      return {pattern, track, seconds, end: pattern.length * pattern.rate, loop: true};
    }
    if (!item || (!item.wave && item.kind !== 'patch' && item.kind !== 'one-shot')) return null;
    const tempo = item.bpm || app.project.tempo;
    const end = item.length || (item.kind === 'one-shot' ? 4 : 16);
    const track = {id, name: item.name, volume: .84, pan: 0, kind: item.trackKind, patch: item.patch};
    const drum = item.trackKind === 'drums';
    const notes = item.kind === 'one-shot' ? [{start: 0, length: end, pitch: drum ? 36 : 60, velocity: 100}] :
      (drum ? [[0, 36], [2, 42], [4, 38], [6, 42], [8, 36], [11, 36], [12, 38], [14, 46]] :
        item.patch === 'sub' ? [[0, 36], [4, 43], [8, 34], [12, 41]] :
          [[0, 60], [0, 63], [0, 67], [4, 70], [6, 67], [8, 58], [8, 62], [8, 65], [12, 67], [14, 63]])
        .map(([start, pitch], index) => ({start: start * end / 16, pitch, length: drum ? 1.7 : end * .23, velocity: index % 2 ? 79 : 104}));
    const region = {id, name: item.name, trackId: id, kind: item.wave ? 'audio' : 'midi',
      start: 0, length: end, sourceLength: end, wave: item.wave, notes};
    return {project: {tempo, tracks: [track], regions: [region]}, seconds: STEP_SECONDS / tempo,
      end, loop: item.kind !== 'one-shot'};
  }

  function audioPreviewPlan(region, track, tempo, length = region.length, loop = false) {
    const source = {...region,trackId:track.id,start:0,length,muted:false};
    return {project:{tempo,tracks:[track],regions:[source]},seconds:STEP_SECONDS/tempo,end:length,loop:Boolean(loop)};
  }

  function automationCurve(project, track, name, from, to, parameter, time, seconds, hold) {
    const automation = window.BeatAutomation;
    if (!automation || track.automationMode === 'off') return false;
    const points = track.automation?.[name];
    const regions = project.regions.filter(region => region.trackId === track.id && !region.muted &&
      region.automation?.[name]?.length && region.start < to && region.start + region.length > from);
    if (!points?.length && !regions.length && hold === undefined) return false;
    const boundaries = new Set([from,to]);
    const breaks = new Set();
    const add = step => { if (step > from && step < to) boundaries.add(step); };
    for (const point of points ?? []) add(point.tick);
    for (const region of regions) {
      for (const step of [region.start,region.start+region.length]) {
        add(step);
        if (step > from && step <= to) breaks.add(step);
      }
      for (const point of region.automation[name]) add(region.start+point.tick);
    }
    const value = step => hold ?? automation.valueAt(project,track,name,step) ?? track[name];
    parameter.cancelScheduledValues(time);
    parameter.setValueAtTime(value(from),time);
    for (const step of Array.from(boundaries).sort((a,b)=>a-b)) {
      if (step === from) continue;
      const at = time + (step-from)*seconds;
      parameter.linearRampToValueAtTime(value(breaks.has(step) ? step-EPSILON : step),at);
      if (breaks.has(step)) parameter.setValueAtTime(value(step),at);
    }
    return true;
  }

  function waveFile(buffer) {
    const bytes = buffer.length * buffer.numberOfChannels * 2;
    const file = new ArrayBuffer(44 + bytes);
    const view = new DataView(file);
    const label = (offset, text) => {
      for (let i = 0; i < text.length; ++i) view.setUint8(offset + i, text.charCodeAt(i));
    };
    label(0, 'RIFF');
    view.setUint32(4, bytes + 36, true);
    label(8, 'WAVE');
    label(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, buffer.numberOfChannels, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * buffer.numberOfChannels * 2, true);
    view.setUint16(32, buffer.numberOfChannels * 2, true);
    view.setUint16(34, 16, true);
    label(36, 'data');
    view.setUint32(40, bytes, true);
    for (let channel = 0; channel < buffer.numberOfChannels; ++channel) {
      const samples = buffer.getChannelData(channel);
      for (let i = 0, byte = 44 + channel * 2; i < samples.length; ++i, byte += buffer.numberOfChannels * 2) {
        const sample = clamp(samples[i], -1, 1);
        view.setInt16(byte, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
      }
    }
    return new Blob([file], {type: 'audio/wav'});
  }

  window.createBeatAudio = function createBeatAudio(app) {
    let sound;
    let timer;
    let songRun;
    let previewRun;
    let stoppedStep = 0;
    let songToken = 0;
    let previewToken = 0;
    let songPending = false;
    let previewPending = null;
    let preview = null;
    let localActive = true;
    let localMonitorMuted = false;
    let localGeneration = 0;
    let localBus;
    const localVoices = new Set();
    const song = {playing: false};
    const dueEvents = new Map();
    const pendingEvents = [];
    const waveformCache = new WeakMap();
    let mixDraft = null;
    let responseContext;
    function listening(id, item) {
      return mixDraft?.id === id ? {...item, ...mixDraft.values} : item;
    }

    function draftMix(id, values) {
      mixDraft = values ? {id, values} : null;
    }
    const eventKey = (source, regionId, rowId, step) => JSON.stringify([source, regionId ?? null, rowId ?? null, step]);

    async function ready() {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return false;
      try {
        sound ??= soundGraph(new Audio(),localMonitorMuted);
        if (sound.ctx.state !== 'running') await sound.ctx.resume();
        return sound.ctx.state === 'running';
      } catch (error) {
        app.audioError?.(error);
        return false;
      }
    }

    function setMaster(now) {
      if (!sound.songOutput) return;
      const volume = listening('master', {volume: app.project.master}).volume;
      mixStrip(sound.songOutput, {volume: volume * .86, pan: 0}, false, now);
      mixStrip(sound.stereoOut, listening('stereo', {volume: 1, pan: 0, ...app.project.output}), false, now, sound);
    }

    function workingRun(source, bounds, position, seconds) {
      const bus = sound.ctx.createGain();
      if (source === 'song') {
        if (!sound.songOutput) {
          sound.songOutput = createStrip(sound.ctx, sound.limiter, true);
          sound.stereoOut = createStrip(sound.ctx, sound.songOutput.input, true);
        }
        bus.connect(sound.stereoOut.input);
      } else bus.connect(privateOutput());
      const anchor = sound.ctx.currentTime + START_LEAD;
      return {source, ...bounds, origin: position, anchor, seconds, bus, strips: new Map(), launchLaps: new WeakMap(), scheduled: 0,
        mix: source === 'song' ? createMix(sound.ctx, bus, true, sound) : null, livePlans: new Map()};
    }

    function releaseRun(run) {
      if (!run) return;
      const now = sound.ctx.currentTime;
      run.bus.gain.setTargetAtTime(0, now, .003);
      setTimeout(() => run.bus.disconnect(), 35);
      for (let i = pendingEvents.length - 1; i >= 0; --i) {
        if (pendingEvents[i].run === run) pendingEvents.splice(i, 1);
      }
    }

    function drain(now) {
      let live = 0;
      for (const pending of pendingEvents) {
        if (pending.event.at > now) pendingEvents[live++] = pending;
        else {
          if (pending.route !== pending.strip?.route) {
            if (pending.run.livePlans.get(pending.event.trackId)?.route === pending.route) pendingEvents[live++] = pending;
            continue;
          }
          const event = pending.event;
          const key = eventKey(event.source, event.regionId, event.rowId, event.step);
          // A repeat or a simultaneous event may have been enqueued out of order.
          if ((dueEvents.get(key)?.at ?? -1) > event.at) continue;
          dueEvents.delete(key);
          dueEvents.set(key, event);
          if (dueEvents.size > 2048) dueEvents.delete(dueEvents.keys().next().value);
        }
      }
      pendingEvents.length = live;
    }

    function liveStrip(run, track) {
      let strip = run.strips.get(track.id);
      if (!strip) {
        strip = createStrip(sound.ctx, run.bus, run.source === 'song', run.mix);
        run.strips.set(track.id, strip);
      }
      return strip;
    }

    function route(run, strip, trackId, cell, now) {
      if (run.source !== 'song') return strip.input;
      const live = app.ui.live;
      const wantsLive = live?.ownership?.[trackId] === 'live';
      const selected = wantsLive ? live.running?.[trackId] : null;
      if (!strip.route || strip.route.wantsLive !== wantsLive || strip.route.cell !== selected) {
        const old = strip.route?.gain;
        if (old) {
          old.gain.setTargetAtTime(0, now, .003);
          setTimeout(() => old.disconnect(), 35);
        }
        const gain = sound.ctx.createGain();
        gain.connect(strip.input);
        strip.route = {gain, wantsLive, cell: selected};
      }
      return wantsLive === Boolean(cell) && (!cell || selected === cell) ? strip.route.gain : null;
    }

    function scheduleEvent(run, event, at, boundary, now, solo, futureRoute) {
      const duration = Math.min(event.length, boundary - event.pos) * run.seconds;
      if (duration <= .0001) return;
      const strip = event.track && (run.source === 'song' || run.plan?.project) ? liveStrip(run, event.track) : null;
      if (strip) mixStrip(strip, listening(event.track.id, event.track), solo, now, sound);
      const output = futureRoute?.gain ?? (strip ? route(run, strip, event.track.id, event.cell, now) : run.bus);
      if (!output) return;
      const voiced = event.track ? {...event, track: listening(event.track.id, event.track)} : event;
      const rendered = event.region ? playBuffer(sound, event, output, at, duration) : renderNote(sound, voiced, output, at, duration);
      if (!rendered) return;
      pendingEvents.push({run, route: futureRoute ?? strip?.route, strip, event: {...rendered, source: run.source, regionId: event.regionId, trackId: event.track?.id,
        rowId: event.rowId, step: event.step, localStep: event.localStep, projectStep: run.source === 'song' ? event.pos : undefined,
        velocity: event.velocity, gate: event.gate, pitch: event.pitch, at}});
    }

    function planLane(run, plan, track, stop, now, solo) {
      const span = run.loop ? run.end - run.start : 0;
      for (let cursor = plan.queued; cursor < stop - EPSILON;) {
        const {pos, lap, edge} = cursorAt(run, cursor);
        const next = Math.min(stop, edge);
        if (next <= cursor + EPSILON) break;
        const to = pos + next - cursor;
        const time = run.anchor + cursor * run.seconds;
        const limit = plan.route.cell && !run.loop ? Infinity : run.end;
        const emit = event => scheduleEvent(run, event, Math.max(now, time + (event.pos - pos) * run.seconds), limit, now, solo, plan.route);
        const chase = cursor === plan.elapsed || pos === run.start;
        if (!track.mute && (!solo || track.solo)) {
          if (plan.route.cell) {
            const origin = plan.route.cell.origin - (lap - plan.lap) * span;
            liveCellEvents(plan.route.cell, track, origin, pos, to, limit, run.seconds, lap, emit, chase);
          } else if (!plan.route.wantsLive) {
            for (const region of app.project.regions) {
              if (region.trackId === track.id && pos < run.end - EPSILON) {
                regionEvents(region, track, pos, Math.min(to, run.end), run.end, run.seconds, lap, emit, chase);
              }
            }
          }
        }
        cursor = next;
      }
      plan.queued = Math.max(plan.queued, stop);
    }

    function syncLiveQueue(run, live, now, elapsed, until, solo) {
      if (!live?.pending) return;
      for (const [id, plan] of run.livePlans) {
        if (live.pending[id] === plan.entry) continue;
        plan.old?.gain.gain.cancelScheduledValues(now);
        plan.old?.gain.gain.setTargetAtTime(1, now, .003);
        plan.route.gain.gain.cancelScheduledValues(now);
        plan.route.gain.gain.setTargetAtTime(0, now, .003);
        setTimeout(() => plan.route.gain.disconnect(), 35);
        run.livePlans.delete(id);
      }

      const clock = cursorAt(run, Math.max(0, elapsed));
      const span = run.loop ? run.end - run.start : 0;
      for (const [id, entry] of Object.entries(live.pending)) {
        if (entry.stage) continue;
        const track = app.project.tracks.find(item => item.id === id);
        if (!track) continue;
        let plan = run.livePlans.get(id);
        if (!plan) {
          const lap = clock.lap + Number(run.loop && entry.wrap && (clock.lap === 0 || clock.pos > run.start + LOOKAHEAD / run.seconds));
          const step = clamp(entry.step, run.start, run.loop ? run.end : Infinity);
          const boundary = lap === 0 ? step - run.origin : run.end - run.origin + (lap - 1) * span + step - run.start;
          const switchAt = Math.max(0, boundary);
          if (switchAt > until) continue;
          const at = Math.max(now, run.anchor + switchAt * run.seconds);
          const strip = liveStrip(run, track);
          route(run, strip, id, live.running[id], now);
          const old = strip.route;
          old?.gain.gain.setTargetAtTime(0, at, .0015);
          const gain = sound.ctx.createGain();
          gain.gain.value = 0;
          gain.gain.setValueAtTime(1, at);
          gain.connect(strip.input);
          const cell = entry.region ? {region:entry.region, origin:step - (entry.phase ?? 0)} : null;
          if (cell) run.launchLaps.set(cell, lap);
          const next = {gain, cell, wantsLive:entry.ownership === 'live'};
          plan = {entry, route:next, old, strip, lap, step, elapsed:switchAt, queued:switchAt};
          run.livePlans.set(id, plan);
        }
        if (elapsed + EPSILON < plan.elapsed) continue;
        planLane(run, plan, track, run.scheduled, now, solo);
        run.livePlans.delete(id);
        delete live.pending[id];
        const old = live.running[id];
        if (entry.pause && old) {
          const length = old.region.sourceLength ?? old.region.length;
          const relative = plan.step - old.origin + (plan.lap - (run.launchLaps.get(old) ?? plan.lap)) * span;
          live.paused[id] = {region:old.region, phase:((relative % length) + length) % length};
        } else delete live.paused[id];
        live.ownership[id] = entry.ownership;
        if (plan.route.cell) live.running[id] = plan.route.cell;
        else delete live.running[id];
        plan.route.cell ??= plan.route.wantsLive ? undefined : null;
        plan.strip.route = plan.route;
        if (plan.old) setTimeout(() => plan.old.gain.disconnect(), 35);
        app.liveCommitted?.(id, {...entry, step:plan.step});
      }
    }

    function schedule(run, now, plan) {
      const project = plan ? plan.project : app.project;
      const solo = project?.tracks.some(track => track.solo);
      for (const [id, strip] of run.strips) {
        const track = project?.tracks.find(channel => channel.id === id);
        if (track) {
          mixStrip(strip, listening(id, track), solo, now, sound);
          route(run, strip, id, null, now);
        }
        else if (strip.level !== 0) {
          strip.gain.gain.setTargetAtTime(0, now, .008);
          strip.level = 0;
        }
      }
      const elapsed = (now - run.anchor) / run.seconds;
      const live = run.source === 'song' ? app.ui.live : null;
      const until = (now + LOOKAHEAD - run.anchor) / run.seconds;
      if (live) syncLiveQueue(run, live, now, elapsed, until, solo);
      if (live?.running) {
        const clock = cursorAt(run, Math.max(0, elapsed));
        for (const track of project.tracks) {
          const cell = live.running[track.id];
          if (!cell || run.launchLaps.has(cell) || live.ownership?.[track.id] !== 'live') continue;
          run.launchLaps.set(cell, clock.lap);
          if (track.mute || (solo && !track.solo)) continue;
          // A launch committed by the UI can fall inside the window already queued for the previous lane.
          const from = Math.max(cell.origin, clock.pos - LOOKAHEAD / run.seconds);
          const limit = run.loop ? run.end : Infinity;
          const to = Math.min(limit, clock.pos + run.scheduled - Math.max(0, elapsed));
          if (to <= from + EPSILON) continue;
          liveCellEvents(cell, track, cell.origin, from, to, limit, run.seconds, clock.lap, event => {
            const at = Math.max(now + .004, run.anchor + (Math.max(0, elapsed) + event.pos - clock.pos) * run.seconds);
            scheduleEvent(run, event, at, limit, now, solo);
          }, true);
        }
      }
      const skipped = elapsed > run.scheduled + EPSILON;
      let cursor = Math.max(run.scheduled, skipped ? elapsed + .005 / run.seconds : 0);
      for (let chase = skipped || cursor < EPSILON; cursor < until - EPSILON;) {
        const {pos, lap, edge} = cursorAt(run, cursor);
        if (cursor >= edge - EPSILON) break;
        const next = Math.min(edge, until);
        const to = pos + next - cursor;
        const at = run.anchor + cursor * run.seconds;
        const liveEnd = run.source === 'song' && !run.loop ? Infinity : run.end;
        const emit = event => scheduleEvent(run, event, Math.max(now, at + (event.pos - pos) * run.seconds),
          event.cell ? liveEnd : run.end, now, solo);
        if (plan?.pattern) patternEvents(plan.pattern, preview.id, plan.track, 0, run.end, pos, to, lap, emit);
        else projectEvents(project, pos, to, liveEnd, run.seconds, lap, emit, chase,
          live, run.loop ? run.end - run.start : 0, run.launchLaps, run.end);
        chase = next === edge;
        cursor = next;
      }
      run.scheduled = cursor;
      for (const [id, queued] of run.livePlans) {
        const track = project.tracks.find(item => item.id === id);
        if (track) planLane(run, queued, track, cursor, now, solo);
      }
      if (run.mix) {
        const clock = cursorAt(run,Math.max(0,elapsed));
        const at = Math.max(now,run.anchor);
        const to = Math.min(clock.pos+.033/run.seconds,run.loop ? run.end : Infinity);
        const trackOnly = live?.ownership ? {...project,regions:[]} : project;
        for (const track of project.tracks) {
          const strip = run.strips.get(track.id);
          if (!strip) continue;
          strip.automated ??= {};
          for (const [name,parameter] of [['volume',strip.gain.gain],['pan',strip.pan.pan]]) {
            const active = !track.mute && (!solo || track.solo) && to > clock.pos &&
              automationCurve(live?.ownership?.[track.id] === 'live' ? trackOnly : project,track,name,clock.pos,to,parameter,at,run.seconds,
                window.BeatAutomation?.monitorValue?.(app,track,name) ??
                  (mixDraft?.id === track.id ? mixDraft.values[name] : undefined));
            if (!active && strip.automated[name]) {
              parameter.cancelScheduledValues(now);
              parameter.setTargetAtTime(name==='volume'?strip.level:strip.balance,now,.008);
            }
            strip.automated[name] = active;
          }
        }
        const auxes = app.project.auxes;
        mixReturns(run.mix, {auxes: mixDraft && Object.hasOwn(returns, mixDraft.id) ?
          {...auxes, [mixDraft.id]: listening(mixDraft.id, auxes?.[mixDraft.id])} : auxes}, now);
      }
    }

    function runPosition(run, now) {
      return cursorAt(run, Math.max(0, (now - run.anchor) / run.seconds)).pos;
    }

    function livePosition() {
      return songRun ? runPosition(songRun, sound.ctx.currentTime) : stoppedStep;
    }

    function songPosition() {
      return songRun ? Math.min(songRun.end, livePosition()) : stoppedStep;
    }

    function hasLivePlayback(live, position) {
      return app.project.tracks.some(({id}) => {
        const cell = live?.running?.[id];
        const entry = live?.pending?.[id];
        return (live?.ownership?.[id] === 'live' && cell &&
          (cell.region.loop !== false || position < cell.origin + (cell.region.sourceLength ?? cell.region.length) - EPSILON)) ||
          entry?.region;
      });
    }

    function sameBounds(run, bounds, seconds) {
      return run.start === bounds.start && run.end === bounds.end && run.loop === bounds.loop && run.seconds === seconds;
    }

    function keepTimer() {
      if (songRun || previewRun) timer ??= setInterval(tick, 22);
      else if (timer !== undefined) { clearInterval(timer); timer = undefined; }
    }

    function tick() {
      const now = sound.ctx.currentTime;
      setMaster(now);
      if (songRun) {
        const bounds = projectBounds(app.project, app.ui.cycle);
        const seconds = stepSeconds(app.project);
        const pos = runPosition(songRun, now);
        if (!sameBounds(songRun, bounds, seconds)) {
          releaseRun(songRun);
          const origin = bounds.loop && (pos < bounds.start || pos >= bounds.end) ? bounds.start : pos;
          songRun = workingRun('song', bounds, origin, seconds);
        }
        schedule(songRun, now);
        if (!bounds.loop && pos >= bounds.end - EPSILON && !hasLivePlayback(app.ui.live, pos)) stopSong();
      }
      if (previewRun) {
        const plan = preview.kind==='project-audio' ? previewPlan(app,preview.kind,preview.id) :
          previewRun.plan?.project ? previewRun.plan : previewPlan(app,preview.kind,preview.id);
        if (!plan || (!plan.loop && runPosition(previewRun, now) >= plan.end - EPSILON)) stopPreview();
        else {
          const {seconds} = plan;
          const bounds = {start: 0, end: plan.end, loop: plan.loop};
          if (!sameBounds(previewRun, bounds, seconds)) {
            const pos = runPosition(previewRun, now) % bounds.end;
            releaseRun(previewRun);
            previewRun = workingRun('preview', bounds, pos, seconds);
          }
          previewRun.plan = plan;
          schedule(previewRun, now, plan);
        }
      }
      drain(now);
      keepTimer();
    }

    function seek(step) {
      stoppedStep = clamp(step, 0, app.project.bars * 16);
      if (songRun) {
        const bounds = projectBounds(app.project, app.ui.cycle);
        if (bounds.loop && stoppedStep >= bounds.end) stoppedStep = bounds.start;
        drain(sound.ctx.currentTime);
        releaseRun(songRun);
        songRun = workingRun('song', bounds, stoppedStep, stepSeconds(app.project));
        tick();
      }
    }

    function stopSong() {
      ++songToken;
      songPending = false;
      if (songRun) {
        stoppedStep = songPosition();
        drain(sound.ctx.currentTime);
        releaseRun(songRun);
        songRun = undefined;
      }
      song.playing = false;
      keepTimer();
      app.renderTransport();
    }

    async function toggleSong() {
      if (song.playing || songPending) { stopSong(); return false; }
      const token = ++songToken;
      songPending = true;
      const usable = await ready();
      if (token !== songToken) return false;
      songPending = false;
      if (!usable) return false;
      const bounds = projectBounds(app.project, app.ui.cycle);
      const start = bounds.loop || stoppedStep >= bounds.end ? bounds.start : stoppedStep;
      songRun = workingRun('song', bounds, start, stepSeconds(app.project));
      song.playing = true;
      tick();
      return true;
    }

    function stopPreview() {
      ++previewToken;
      previewPending = null;
      if (previewRun) {
        drain(sound.ctx.currentTime);
        releaseRun(previewRun);
        previewRun = undefined;
      }
      preview = null;
      keepTimer();
      app.renderTransport();
    }

    function privateOutput() {
      if (!localBus) {
        localBus = limitOutput(sound.ctx);
        localBus.connect(sound.master);
      }
      return localBus;
    }

    function setLocalActive(active) {
      if (active === localActive) return;
      localActive = active;
      if (active) return;
      ++localGeneration;
      localMonitorMuted = true;
      const monitor = sound?.monitor;
      if (monitor) {
        const now = sound.ctx.currentTime;
        monitor.gain.cancelScheduledValues(now);
        monitor.gain.setValueAtTime(0,now);
      }
      // Retire this bus rather than reopening it: old scheduled audio must never leak on refocus.
      if (localBus) {
        localBus.disconnect();
        localBus = undefined;
      }
      for (const voice of localVoices) voice();
      if (previewRun || previewPending) stopPreview();
    }

    function resumeLocalMonitor() {
      if (!localActive) return false;
      localMonitorMuted = false;
      const monitor = sound?.monitor;
      if (monitor) monitor.gain.setTargetAtTime(1,sound.ctx.currentTime,.008);
      return true;
    }

    async function localReady() {
      if (!localActive) return false;
      const generation = localGeneration;
      return await ready() && localActive && generation === localGeneration;
    }

    async function togglePreview(kind, id) {
      if ((preview?.kind === kind && preview.id === id) ||
          (previewPending?.kind === kind && previewPending.id === id)) { stopPreview(); return false; }
      return beginPreview(kind,id,()=>previewPlan(app,kind,id));
    }

    function previewFlex(region) {
      if (!localActive) return Promise.resolve(false);
      const track = {id:`flex:${region.id}`,name:region.name,kind:'audio',volume:1,pan:0};
      const snapshot = {...region,flex:structuredClone(region.flex)};
      return beginPreview('flex',region.id,()=>audioPreviewPlan(snapshot,track,app.project.tempo));
    }

    async function beginPreview(kind,id,makePlan) {
      if (!localActive || !makePlan()?.end) return false;
      if (previewRun) stopPreview();
      const token = ++previewToken;
      previewPending = {kind, id};
      const usable = await localReady();
      if (token !== previewToken) return false;
      previewPending = null;
      if (!usable) return false;
      const plan = makePlan();
      if (!plan?.end) return false;
      preview = {kind, id};
      previewRun = workingRun('preview', {start: 0, end: plan.end, loop: plan.loop}, 0, plan.seconds);
      previewRun.plan = plan;
      tick();
      return true;
    }

    async function cueVoice(voice, pitch = 60) {
      const generation = localGeneration;
      if (!await localReady() || generation !== localGeneration) return false;
      const track = app.track?.();
      audition({voice, track, pitch, velocity: 94}, .28);
      return true;
    }

    async function cueNote(trackId, pitch, velocity = 100) {
      const track = app.project.tracks.find(item => item.id === trackId);
      const generation = localGeneration;
      if (!track || !await localReady() || generation !== localGeneration) return false;
      audition({track, pitch, velocity}, .35);
      return true;
    }

    function startLocalNote(trackId,pitch,velocity=100) {
      const track = app.project.tracks.find(item=>item.id===trackId);
      let released = false;
      let releaseVoice;
      const generation = localGeneration;
      if (track && localActive) {
        void localReady().then(usable=>{
          if (usable && !released && generation === localGeneration) releaseVoice = audition({track,pitch,velocity},.35,true);
        });
      }
      return () => {
        released = true;
        releaseVoice?.();
      };
    }

    function audition(event,duration,held=false) {
      const ctx = sound.ctx;
      const gate = ctx.createGain();
      gate.connect(privateOutput());
      let destination = gate;
      let track = event.track;
      let strip;
      let mix;
      if (track) {
        track = listening(track.id,track);
        mix = createMix(ctx,gate,false,sound);
        strip = createStrip(ctx,gate,false,mix);
        mixStrip(strip,{...track,mute:false,output:'stereo',volume:Math.max(.35,track.volume)},false,ctx.currentTime);
        mixReturns(mix,app.project,ctx.currentTime);
        destination = strip.input;
      }
      const sources = held ? [] : undefined;
      renderNote(sound,{...event,track},destination,ctx.currentTime+.009,duration,sources);
      let timer;
      const close = () => {
        if (!localVoices.delete(release)) return;
        clearTimeout(timer);
        gate.disconnect();
        strip?.input.disconnect();
        for (const node of strip?.effectNodes ?? []) node.disconnect();
        for (const bus of mix?.buses.values() ?? []) bus.input.disconnect();
      };
      let stopping = false;
      const release = () => {
        if (stopping || !localVoices.has(release)) return;
        if (sources && !sources.length && localActive) return;
        stopping = true;
        const at = ctx.currentTime;
        gate.gain.setTargetAtTime(0,at,.004);
        for (const source of sources ?? []) source.stop(at+.026);
        clearTimeout(timer);
        timer = setTimeout(close,35);
      };
      localVoices.add(release);
      if (!sources?.length) timer = setTimeout(close,3000);
      return release;
    }

    const silentPeak = [0, 0];
    function stereoMeter(trackId) {
      if (!songRun) return silentPeak;
      const strip = trackId === 'master' ? sound.songOutput : trackId === 'stereo' ? sound.stereoOut :
        songRun.mix.buses.get(trackId)?.strip ?? songRun.strips.get(trackId);
      const tap = strip?.meter;
      if (!tap) return silentPeak;
      const now = sound.ctx.currentTime;
      if (tap.lastTime === now) return tap.peak;
      tap.lastTime = now;
      for (let channel = 0; channel < 2; ++channel) {
        tap.analysers[channel].getFloatTimeDomainData(tap.samples);
        let peak = 0;
        for (const sample of tap.samples) peak = Math.max(peak, Math.abs(sample));
        tap.peak[channel] = peak;
      }
      return tap.peak;
    }

    function meter(trackId) {
      const [left, right] = stereoMeter(trackId);
      return Math.max(left, right);
    }

    function eqResponse(settings, frequencies) {
      const Offline = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
      const result = new Float32Array(frequencies.length);
      if (!sound && !Offline) return result;
      const ctx = sound?.ctx ?? (responseContext ??= new Offline(1, 128, PCM_RATE));
      const magnitude = new Float32Array(frequencies.length);
      const phase = new Float32Array(frequencies.length);
      for (const band of eqBands(ctx, {...effects.eq.params, ...settings})) {
        band.getFrequencyResponse(frequencies, magnitude, phase);
        for (let i = 0; i < result.length; ++i) result[i] += 20 * Math.log10(Math.max(.00001, magnitude[i]));
      }
      return result;
    }

    function lastEvent(source, regionId, rowId, step) {
      if (sound) drain(sound.ctx.currentTime);
      return dueEvents.get(eventKey(source, regionId, rowId, step)) ?? null;
    }

    function patternPlayhead(regionId) {
      const region = app.project.regions.find(item => item.id === regionId);
      const pattern = region?.pattern;
      if (!pattern) return null;
      let local;
      let pass;
      if (preview?.kind === 'region' && preview.id === regionId) {
        const clock = cursorAt(previewRun, Math.max(0, (sound.ctx.currentTime - previewRun.anchor) / previewRun.seconds));
        local = clock.pos;
        pass = clock.lap;
      } else if (songRun && app.ui.live?.ownership?.[region.trackId] !== 'live') {
        const clock = cursorAt(songRun, Math.max(0, (sound.ctx.currentTime - songRun.anchor) / songRun.seconds));
        if (clock.pos >= songRun.end) return null;
        const relative = clock.pos - region.start;
        const span = region.sourceLength ?? pattern.length * pattern.rate;
        if (relative < 0 || relative >= region.length || (!region.loop && relative >= span)) return null;
        local = relative % span;
        pass = clock.lap + Math.floor(relative / span);
      } else return null;
      const positions = Object.create(null);
      for (const row of pattern.rows) {
        const cycle = rowCycle(pattern, row);
        if (!cycle.span) continue;
        const lap = Math.floor(local / cycle.span);
        let remaining = local - lap * cycle.span;
        for (const slot of orderedSlots(cycle, `${regionId}:${row.id}`, pass + lap)) {
          if (remaining < slot.width) { positions[row.id] = slot.index; break; }
          remaining -= slot.width;
        }
      }
      return positions;
    }

    function sourcePCM(region) {
      return readPCM(region,stepSeconds(app.project));
    }

    function waveform(region,bins=96) {
      if (!region.wave && !region.takeFolder) return null;
      const seconds = stepSeconds(app.project);
      const mapping = region.flex ? JSON.stringify(region.flex) : '';
      const comp = region.takeFolder?.comp;
      const takes = region.takeFolder?.takes;
      const slicesKey = comp?.map(({start,end,takeId})=>`${start}:${end}:${takeId}`).join(',');
      const key = `${region.length}:${Boolean(region.loop)}:${region.sourceLength}:${region.sourceDuration}:${region.offset}:${seconds}:${bins}:${mapping}:${slicesKey}`;
      const cached = waveformCache.get(region);
      if (cached?.key===key && cached.wave===region.wave && cached.takes===takes) return cached.peaks;
      const slices = audioSlices(region,seconds);
      const passSeconds = audioPassLength(region,slices,seconds)*seconds;
      const fullSeconds = region.length*seconds;
      const peaks = new Float32Array(bins);
      if (passSeconds>0 && fullSeconds>0) {
        for (const slice of slices) {
          const {pcm,sampleRate} = readPCM(slice.source,seconds);
          for (let pass=0; region.loop || pass===0; ++pass) {
            const start = pass*passSeconds+slice.start;
            if (start>=fullSeconds) break;
            const limit = Math.min(slice.duration,fullSeconds-start);
            const stride = sampleRate*slice.rate;
            const first = Math.max(0,Math.floor(slice.offset*sampleRate));
            const end = Math.min(pcm.length,Math.ceil(first+limit*stride));
            for (let i=first; i<end; ++i) {
              const bin = Math.floor((start+(i-first)/stride)*bins/fullSeconds);
              if (bin<bins) peaks[bin] = Math.max(peaks[bin],Math.abs(pcm[i]));
            }
          }
        }
      }
      waveformCache.set(region,{key,peaks,wave:region.wave,takes});
      return peaks;
    }

    async function bounce(start, end) {
      const project = app.project;
      const right = project.bars * 16;
      start = clamp(start, 0, right);
      end = clamp(end, start, right);
      if (end <= start) throw new RangeError('Bounce range is empty.');
      const Offline = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
      if (!Offline) throw new Error('Offline Web Audio is unavailable.');
      const seconds = stepSeconds(project);
      const ctx = new Offline(2, Math.ceil((end - start) * seconds * PCM_RATE), PCM_RATE);
      const offline = soundGraph(ctx);
      offline.master.gain.value = 1;
      const master = createStrip(ctx, offline.master, false);
      mixStrip(master, {volume: project.master * .86, pan: 0}, false, 0);
      const stereo = createStrip(ctx, master.input, false);
      mixStrip(stereo, {volume: 1, pan: 0, ...project.output}, false, 0, offline);
      const mix = createMix(ctx, stereo.input, false, offline);
      const strips = new Map();
      projectEvents({...project, metronome: false}, start, end, end, seconds, 0, event => {
        let strip = strips.get(event.track.id);
        if (!strip) {
          strip = createStrip(ctx, stereo.input, false, mix);
          mixStrip(strip, event.track, false, 0);
          strips.set(event.track.id, strip);
        }
        const at = (event.pos - start) * seconds;
        const duration = Math.min(event.length, end - event.pos) * seconds;
        if (duration <= .0001) return;
        if (event.region) playBuffer(offline, event, strip.input, at, duration);
        else renderNote(offline, event, strip.input, at, duration);
      }, true);
      for (const track of project.tracks) {
        const strip = strips.get(track.id);
        if (!strip) continue;
        automationCurve(project,track,'volume',start,end,strip.gain.gain,0,seconds);
        automationCurve(project,track,'pan',start,end,strip.pan.pan,0,seconds);
      }
      mixReturns(mix, project, 0);
      return waveFile(await ctx.startRendering());
    }

    return {seek, toggleSong, stopSong, songPosition, livePosition,
      togglePreview, stopPreview, previewPosition: () => previewRun ? runPosition(previewRun, sound.ctx.currentTime) / (previewRun.plan.pattern?.rate ?? 1) : -1,
      cueVoice, cueNote, startLocalNote, setLocalActive, lastEvent, patternPlayhead, meter, stereoMeter, eqResponse, draftMix, waveform, sourcePCM, previewFlex, bounce, song,
      resumeLocalMonitor, liveQueue:true, get preview() { return preview; }, get localMonitorMuted() { return localMonitorMuted; },
      get localMonitorGain() { return sound?.monitor.gain.value ?? null; }};
  };
})();
