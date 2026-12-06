(() => {
  'use strict';

  const BAR = 16;
  const BEAT = 4;
  const GOLD = '#c6a43b';
  const ROOTS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const CHORDS = {
    major: ['Major', '', [0, 4, 7]], minor: ['Minor', 'm', [0, 3, 7]], seven: ['Dominant 7', '7', [0, 4, 7, 10]],
    maj7: ['Major 7', 'maj7', [0, 4, 7, 11]], min7: ['Minor 7', 'm7', [0, 3, 7, 10]], sus2: ['Suspended 2', 'sus2', [0, 2, 7]],
    sus4: ['Suspended 4', 'sus4', [0, 5, 7]], dim: ['Diminished', 'dim', [0, 3, 6]],
  };
  const PLAYERS = {
    drummer: { label: 'Drummer', kind: 'drums', styles: {
      'Indie Rock': ['warehouse', [0, 6, 8, 10], [4, 12], 2],
      'Electronic': ['cr-78', [0, 4, 8, 12], [4, 12], 2],
      'Modern R&B': ['warehouse', [0, 3, 10], [6, 12], 2],
    } },
    bass: { label: 'Bass Player', kind: 'instrument', styles: {
      'Pop Songwriter': ['sub', [0, 6, 10, 12], [4, 7, 14], 4],
      'Melodic': ['sub', [0, 4, 7, 10, 14], [2, 12, 15], 3],
      'Synth Bass': ['pulse', [0, 2, 4, 8, 10, 12], [6, 11, 14], 2],
    } },
    keyboard: { label: 'Keyboard Player', kind: 'instrument', styles: {
      'Freely': ['keys', [0, 5, 10], [3, 8, 14], 5],
      'Block Chords': ['keys', [0, 8], [4, 12], 7],
      'Arpeggiated': ['keys', [0, 2, 4, 6, 8, 10, 12, 14], [3, 7, 11, 15], 2],
      'Simple Pad': ['glass', [0], [8], 16],
    } },
  };
  const PRESETS = {
    'Default': { complexity: 48, intensity: 61, fills: 36, fillComplexity: 45, swing: 0, swingBase: 2, feel: 18, length: 75, variation: 1 },
    'Inner Strength': { complexity: 33, intensity: 68, fills: 18, fillComplexity: 30, swing: 0, swingBase: 2, feel: 12, length: 84, variation: 2 },
    'Tight Pocket': { complexity: 58, intensity: 78, fills: 32, fillComplexity: 60, swing: 24, swingBase: 1, feel: 8, length: 63, variation: 3 },
    'After Hours': { complexity: 76, intensity: 44, fills: 77, fillComplexity: 74, swing: 34, swingBase: 2, feel: 34, length: 85, variation: 4 },
  };
  const PROGRESSIONS = {
    'Tonic, VI, III, VII': [[0, 'minor'], [8, 'major'], [3, 'major'], [10, 'major']],
    'I, V, vi, IV': [[0, 'major'], [7, 'major'], [9, 'minor'], [5, 'major']],
    'ii, V, I': [[2, 'min7'], [7, 'seven'], [0, 'maj7'], [0, 'maj7']],
  };
  const ICONS = {
    drummer: '<circle cx="35" cy="48" r="17"/><path d="M21 62L15 72m34-9 7 9M37 14l4 15m-20-9 8 11M4 29h23m-11 0v27M49 19h30m-13 0v49M49 36q17-6 27 0v14q-13 6-27 0ZM8 41l15 3v10L8 51Z"/>',
    bass: '<path d="M28 36q-12-1-11 10-9 1-12 9-6 17 10 21 16 6 22-11l7-13-7-10 25-23 6-1 7-11-5-5-12 7-3 6-25 23Zm-8 29 8-8m-5 11 6-6m1-9 26-27m-24 31 28-28"/>',
    keyboard: '<path d="M3 32 71 9m1-1 3 2M4 32h69v30H4Zm2 14h65m-66 8h67M8 63v12m3-12v12m55-12v12m3-12v12M13 46v8m7-8v8m7-8v8m7-8v8m7-8v8m7-8v8m7-8v8m7-8v8"/>',
  };

  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
  const sorted = chords => [...chords].sort((a, b) => a.start - b.start);
  const defaultStyle = type => Object.keys(PLAYERS[type].styles)[0];
  const chordName = chord => `${ROOTS[chord.root]}${CHORDS[chord.quality][1]}${chord.bass != null && chord.bass !== chord.root ? `/${ROOTS[chord.bass]}` : ''}`;
  const localChords = region => region.session.chords ?? [];
  const usesRegion = region => region.session.source !== 'global' && localChords(region).length > 0;
  const icon = type => `<svg viewBox="0 0 82 82" aria-hidden="true">${ICONS[type]}</svg>`;
  const beatName = step => `${Math.floor(step / BAR) + 1}.${Math.floor(mod(step, BAR) / BEAT) + 1}`;
  const gear = new WeakMap();
  const boundChordRoots = new WeakSet();
  let dialog;
  let chordClipboard = [];

  function projectTonic(project) {
    const [, note = 'C', accidental = ''] = /^([A-G])([#♯b♭]?)/i.exec(project.key ?? '') ?? [];
    const root = mod({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[note.toUpperCase()] + ('#♯'.includes(accidental) && accidental ? 1 : 'b♭'.includes(accidental) && accidental ? -1 : 0), 12);
    return { root, quality: /min/i.test(project.key ?? '') ? 'minor' : 'major', start: 0 };
  }

  function chordContexts(project, region, length) {
    const local = usesRegion(region);
    const chords = sorted(local ? localChords(region) : project.chords ?? []);
    const base = local ? 0 : region.start;
    const tonic = projectTonic(project);
    const contexts = [];
    let index = 0;
    let chord = tonic;
    for (let step = 0; step < length; step++) {
      while (index < chords.length && chords[index].start <= base + step) chord = chords[index++];
      const end = Math.min(length, (chords[index]?.start ?? base + length) - base);
      contexts.push({ chord, end, change: step === 0 || chord !== contexts[step - 1].chord });
    }
    return contexts;
  }

  function dice(seed, ordinal, salt) {
    const hash = Math.imul(seed + 17, 1664525) ^ Math.imul(ordinal + 31, 2246822519) ^ Math.imul(salt + 59, 3266489917);
    return ((Math.imul(hash ^ hash >>> 13, 1274126177) ^ hash >>> 16) >>> 0) / 2 ** 32;
  }

  function generateNotes(project, region, length) {
    const player = region.session;
    const [, pulse, accents, nominalLength] = PLAYERS[player.type].styles[player.style];
    const harmony = player.type === 'drummer' ? null : chordContexts(project, region, length);
    const complexity = player.complexity / 100;
    const fill = player.fills / 100;
    const seed = player.seed + player.variation * 19;
    const out = [];
    const play = (step, pitch, duration, accent, ceiling = length) => {
      const swing = Math.floor(step / player.swingBase) % 2 ? player.swingBase * player.swing / 100 : 0;
      const loosen = (dice(seed, step, pitch) - .5) * player.feel / 110;
      const lower = step === 0 || harmony?.[step].change ? step : step - .25;
      const start = +clamp(step + swing + loosen, lower, step + .9).toFixed(3);
      const end = Math.min(ceiling, start + duration);
      if (end <= start + .04) return;
      const velocity = Math.round(clamp(34 + player.intensity * .74 + accent + (dice(seed, step, pitch + 9) - .5) * player.feel * .18, 1, 127));
      out.push({ start, length: +(end - start).toFixed(3), pitch, velocity });
    };
    for (let step = 0; step < length; step++) {
      const phraseStep = step + (player.phraseOffset ?? 0);
      const slot = mod(phraseStep, BAR);
      const bar = Math.floor(phraseStep / BAR);
      const filling = slot >= 11 && ((bar + 1) % 4 === 0 || step >= length - BAR || fill > .78) && dice(seed, bar, 8) < fill;
      const extra = filling && (slot === 14 || dice(seed, step, 11) < player.fillComplexity / 100);
      const main = player.manual ? player.manual.includes(slot) : pulse.includes(slot) || (!harmony && slot === 0);
      const detail = !player.manual && dice(seed, step, 2) < complexity && accents.includes(slot);
      if (player.type === 'drummer') {
        const gate = Math.max(.3, player.length / 100);
        if (main) play(step, 36, 1.7 * gate, 10);
        if (accents.includes(slot)) play(step, 38, 1.5 * gate, 8);
        else if (player.ghost && nominalLength > 1 && slot % 4 === 3 && dice(seed, step, 7) < complexity) play(step, 37, .8 * gate, -24);
        if (player.hats && (slot % nominalLength === 0 || detail)) play(step, slot === 14 && complexity > .6 ? 46 : 42, .9 * gate, slot % BEAT ? -17 : -5);
        if (extra) play(step, [45, 47, 50][(step + seed) % 3], 1.15 * gate, 7);
        continue;
      }
      const { chord, end, change } = harmony[step];
      if (!main && !detail && !extra && !(player.follow && change)) continue;
      const intervals = CHORDS[chord.quality][2];
      const root = player.type === 'bass' ? player.lowest + mod((chord.bass ?? chord.root) - player.lowest, 12) : 48 + chord.root;
      const duration = Math.max(.12, nominalLength * player.length / 100);
      const accent = slot % BEAT === 0 ? 9 : -6;
      if (player.type === 'bass') {
        const tone = (detail || extra) && player.melody ? intervals[(1 + step + seed) % intervals.length] : 0;
        const octave = player.octaves && slot >= 8 && dice(seed, step, 5) < complexity ? 12 : 0;
        play(step, root + tone + octave, duration, accent, end);
      } else {
        const voicing = (player.inversion ? [...intervals.slice(1), 12] : intervals).slice(0, player.extensions ? undefined : 3);
        const notes = player.style === 'Arpeggiated' || (extra && player.melody) ? [voicing[(step / 2 | 0) % voicing.length]] : voicing;
        for (const interval of notes) play(step, root + interval + 12, duration, accent, end);
        if (player.left && (change || slot % 8 === 0)) play(step, 36 + (chord.bass ?? chord.root), duration * 1.35, 2, end);
      }
    }
    return out.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
  }

  function trimChords(target, source, localStart) {
    if (!source.session || !localStart) return target;
    const chords = sorted(localChords(source));
    const inEffect = chords.filter(chord => chord.start <= localStart).at(-1);
    const after = chords.filter(chord => chord.start > localStart).map(chord => ({ ...chord, start: chord.start - localStart }));
    target.session = {
      ...source.session,
      phraseOffset: (source.session.phraseOffset ?? 0) + localStart,
      chords: inEffect ? [{ ...inEffect, start: 0 }, ...after] : after,
    };
    return target;
  }

  function resolve(project) {
    for (const region of project.regions) resolveRegion(project, region);
    for (const { region } of project.live?.cells ?? []) resolveRegion(project, region);
  }

  function resolveRegion(project, region) {
    if (!region.session) return;
    const length = Math.ceil(region.loop ? region.sourceLength ?? region.length : region.length);
    const key = region.session.type === 'drummer' ? JSON.stringify([region.session, length]) :
      JSON.stringify([region.session, project.key, usesRegion(region) ? localChords(region) : project.chords ?? [], region.start, length]);
    if (gear.get(region)?.key === key && gear.get(region).notes === region.notes) return;
    region.notes = generateNotes(project, region, length);
    gear.set(region, { key, notes: region.notes });
  }

  function settings(type) {
    return { type, style: defaultStyle(type), preset: 'Default', ...PRESETS.Default, seed: 1, source: 'auto', chords: [], locks: {}, follow: true, melody: true,
      octaves: false, left: true, hats: true, ghost: true, inversion: false, extensions: false, lowest: 28, manual: null, changePatch: true };
  }

  function makeRegion(id, track, start, length) {
    return { id, trackId: track.id, kind: 'midi', name: track.name, start, length, color: GOLD, session: settings(track.sessionType), notes: [] };
  }

  function makeTrack(id, type) {
    const player = PLAYERS[type];
    return { id, name: player.label, kind: player.kind, patch: player.styles[defaultStyle(type)][0], color: GOLD,
      volume: type === 'drummer' ? .63 : .52, pan: 0, mute: false, solo: false, sessionType: type };
  }

  function newTrack(app, type) {
    const start = Math.floor((app.audio.songPosition() ?? 0) / BAR) * BAR;
    const track = makeTrack(app.id('player'), type);
    const region = makeRegion(app.id('session'), track, start, 8 * BAR);
    const currentTrack = app.track()?.id;
    app.edit(`Create ${track.name} Track`, project => {
      project.tracks.splice(project.tracks.findIndex(item => item.id === currentTrack) + 1, 0, track);
      project.regions.push(region);
      project.bars = Math.max(project.bars, Math.ceil((start + region.length) / BAR));
    });
    if (app.ui.main === 'live') app.setMain('tracks');
    app.selectRegion(region.id, { open: true });
    return region;
  }

  function addRegion(app, trackId, start) {
    const track = app.project.tracks.find(item => item.id === trackId);
    if (!track?.sessionType) return null;
    const next = app.project.regions.reduce((end, region) => region.trackId === trackId && region.start > start ? Math.min(end, region.start) : end, start + 8 * BAR);
    const region = makeRegion(app.id('session'), track, start, Math.max(1, next - start));
    app.edit(`Create ${track.name} Region`, project => {
      project.regions.push(region);
      project.bars = Math.max(project.bars, Math.ceil((start + region.length) / BAR));
    });
    app.selectRegion(region.id, { open: true });
    return region;
  }

  function seed(project) {
    if (project.tracks.some(track => track.sessionType)) return;
    const tonic = projectTonic(project);
    project.chords ??= PROGRESSIONS['Tonic, VI, III, VII'].flatMap(([offset, quality], index) => {
      const chord = { start: index * BAR, root: mod(tonic.root + offset, 12), quality };
      return [chord, { ...chord, start: chord.start + 4 * BAR }];
    }).sort((a, b) => a.start - b.start);
    for (const [index, type] of ['bass', 'keyboard', 'drummer'].entries()) {
      const track = makeTrack(`player-${type}`, type);
      const region = makeRegion(`session-${type}`, track, index === 2 ? 2 * BAR : 0, (index === 2 ? 6 : 8) * BAR);
      track.mute = type === 'drummer';
      if (type === 'keyboard') {
        region.session.source = 'region';
        region.session.extensions = true;
        region.session.chords = project.chords.map(chord => ({ ...chord, quality: chord.quality === 'minor' ? 'min7' : 'maj7' }));
      }
      project.tracks.push(track);
      project.regions.push(region);
    }
    resolve(project);
  }

  function editSession(app, regionId, label, change) {
    app.edit(label, project => {
      const region = app.regionById(regionId, project);
      if (region?.session) change(region.session, region, project);
    });
  }

  function opts(choices, value) {
    return choices.map(([key, name]) => `<option value="${esc(key)}"${key === value ? ' selected' : ''}>${esc(name)}</option>`).join('');
  }

  const select = (name, label, choices, value) => `<select data-sp-option="${name}" data-sp-focus="${name}" aria-label="${esc(label)}">${opts(choices, value)}</select>`;
  const control = (action, label, pressed) => `<button type="button" data-sp-action="${action}" data-sp-focus="${action}"${pressed == null ? '' : ` aria-pressed="${pressed}"`}>${label}</button>`;
  const setting = (label, content) => `<label class="sp-setting"><span>${label}</span>${content}</label>`;
  function percent(key, label, value, kind = 'horizontal') {
    const className = kind === 'vertical' ? 'sp-level' : kind === 'dial' ? 'sp-dial' : 'sp-percent';
    return `<label class="${className}" style="--sp-value:${value}">
      <span>${label}</span>
      ${kind === 'dial' ? '<b aria-hidden="true"></b>' : ''}
      <input type="range" min="0" max="100" value="${value}" aria-label="${label}" data-sp-option="${key}" data-sp-focus="${key}">
      <output>${value}%</output>
    </label>`;
  }
  const lockControl = (key, label, locks) => `<button type="button" class="sp-lock" data-sp-action="lock-${key}" data-sp-focus="lock-${key}" aria-label="Lock ${label} when changing presets" title="Lock ${label} when changing presets" aria-pressed="${Boolean(locks[key])}">${locks[key] ? '▣' : '▫'}</button>`;
  const grooveLabel = (slot, value) => `<button type="button" data-sp-action="slot-${slot}" data-sp-focus="slot-${slot}" aria-pressed="${value}" title="Step ${slot + 1}">${slot + 1}</button>`;
  const binary = (key, label, value) => setting(label, select(key, label, [['on', 'On'], ['off', 'Off']], value ? 'on' : 'off'));

  function toolbar(region, ui) {
    const player = region.session;
    const chords = player.type === 'drummer' ? '' : `<details class="sp-menu"><summary data-sp-focus="chords">Chords</summary><div class="sp-menu-content">
      ${control('follow-global', 'Follow Global Chord Track', !usesRegion(region))}
      ${control('follow-region', 'Follow Region Chords', usesRegion(region))}
      ${control('copy-global', 'Copy Global Chords to Region')}${control('copy-chords', 'Copy Region Chords')}${control('paste-chords', 'Paste as Region Chords')}${control('clear-chords', 'Clear Region Chords')}
    </div></details>`;
    return `<div class="sp-toolbar">${chords}
      <label class="sp-inline">Preset ${select('preset', 'Session Player preset', [...(player.preset === 'Custom' ? [['Custom', 'Custom']] : []), ...Object.keys(PRESETS).map(name => [name, name])], player.preset)}</label>
      <span class="sp-space"></span>${control('play-region', '▶ Play from Region')}
      ${setting('Snap', select('snap', 'Chord snap', [['4', 'Beat'], ['16', 'Bar']], String(ui.snap)))}
      ${setting('Zoom', select('zoom', 'Region zoom', [['1', 'Fit'], ['2', '2×'], ['4', '4×']], String(ui.zoom)))}</div>`;
  }

  function noteStrip(app, region, ui) {
    const player = region.session;
    const hasRegion = usesRegion(region);
    const chords = player.type === 'drummer' ? [] : chordContexts(app.project, region, Math.ceil(region.length)).flatMap((context, start) => context.change ? [{ ...context.chord, start }] : []);
    const clipNotes = region.notes.filter(note => note.start < region.length);
    const low = clipNotes.reduce((value, note) => Math.min(value, note.pitch), clipNotes[0]?.pitch ?? 0);
    const high = clipNotes.reduce((value, note) => Math.max(value, note.pitch), low + 12);
    const bars = Math.ceil(region.length / BAR);
    const noteMarks = clipNotes.map(note => `<i style="left:${100 * note.start / region.length}%;width:${100 * Math.min(note.length, region.length - note.start) / region.length}%;top:${8 + 81 * (high - note.pitch) / Math.max(1, high - low)}%;opacity:${.36 + note.velocity / 210}" title="${esc(`${pitchName(note.pitch)} · velocity ${note.velocity}`)}"></i>`).join('');
    return `<div class="sp-timeline"><div class="sp-timeline-inner" style="width:${ui.zoom * 100}%;min-width:${Math.max(300, bars * 45)}px;--sp-bars:${bars}"><div class="sp-ruler" data-sp-ruler aria-label="Region bars" tabindex="0">${Array.from({ length: bars }, (_, index) => `<span style="left:${100 * index * BAR / region.length}%">${Math.floor(region.start / BAR) + index + 1}</span>`).join('')}</div>
      <div class="sp-gold-region" aria-label="${esc(region.name)} generated performance"><div class="sp-gold-title">${esc(region.name)} <small>— ${esc(player.style)}</small></div><div class="sp-notes" aria-label="${clipNotes.length} generated notes">${noteMarks}</div><div class="sp-playhead" hidden></div>
      ${player.type === 'drummer' ? '' : `<div class="sp-region-chords${hasRegion ? '' : ' is-global'}" data-sp-region-chords aria-label="${hasRegion ? 'Region chords' : 'Follow Global Chord Track'}">${chords.map((chord, index) => {
        const width = (chords[index + 1]?.start ?? region.length) - chord.start;
        const editable = hasRegion && localChords(region).some(item => item.start === chord.start);
        return `<button type="button" style="left:${100 * chord.start / region.length}%;width:${100 * width / region.length}%" data-sp-chord="${chord.start}"${editable ? ' data-sp-local-edit' : ''} data-sp-focus="chord-${chord.start}" title="${esc(`${chordName(chord)} · ${hasRegion ? 'Region' : 'Chord Track'}`)}">${esc(chordName(chord))}</button>`;
      }).join('')}${control('add-local', '+')}</div>`}</div></div></div>`;
  }

  function pitchName(pitch) { return `${ROOTS[pitch % 12]}${Math.floor(pitch / 12) - 2}`; }

  function performanceControls(player, ui) {
    const rhythm = PLAYERS[player.type].styles[player.style][1];
    const patternChoice = setting('Variation', select('variation', 'Performance variation', [1, 2, 3, 4].map(value => [String(value), `Pattern ${value}`]), String(player.variation)));
    const pulseDisplay = `<div class="sp-pulse" aria-hidden="true">${Array.from({ length: BAR }, (_, i) => `<i class="${(player.manual ?? rhythm).includes(i) ? 'is-on' : ''}"></i>`).join('')}</div>`;
    const playDetails = player.type === 'drummer' ? binary('hats', 'Hi-Hat', player.hats) + binary('ghost', 'Ghost Notes', player.ghost) :
      player.type === 'bass' ? binary('melody', 'Melody', player.melody) + binary('octaves', 'Octaves', player.octaves) :
        binary('left', 'Left Hand', player.left) + binary('inversion', 'Inversions', player.inversion) + binary('extensions', 'Chord Extensions', player.extensions);
    const notes = player.type === 'bass' ? setting('Lowest Note', select('lowest', 'Lowest note', [24, 26, 28, 31, 33, 36].map(value => [String(value), pitchName(value)]), String(player.lowest))) : '';
    const follow = player.type === 'drummer' ? '' : binary('follow', 'Follow Chord Rhythm', player.follow);
    if (ui.tab === 'details') return `<div class="sp-parameters sp-detail-grid">${percent('feel', 'Humanize', player.feel)}${percent('length', 'Note Length', player.length)}${follow}${playDetails}${notes}</div>`;
    if (ui.tab === 'manual') return `<div class="sp-parameters sp-manual"><p>Manual Rhythm</p><div class="sp-rhythm" aria-label="One-bar rhythm">${Array.from({ length: BAR }, (_, index) => grooveLabel(index, (player.manual ?? rhythm).includes(index))).join('')}</div>${control('reset-manual', 'Use Style Rhythm', player.manual == null)}</div>`;
    return `<div class="sp-parameters"><div class="sp-rhythm-preview">${patternChoice}${pulseDisplay}${follow}</div><div class="sp-detail-grid">${playDetails}</div>${notes ? `<div class="sp-detail-grid">${notes}</div>` : ''}</div>`;
  }

  function deck(region, ui) {
    const player = region.session;
    const pickPlayer = `<details class="sp-player-choice"><summary data-sp-focus="player-choice"><span>${PLAYERS[player.type].label}</span><strong>${esc(player.style)}</strong><b>${icon(player.type)}</b></summary><div class="sp-player-menu">
      ${setting('Type', select('type', 'Session Player type', Object.entries(PLAYERS).map(([key, item]) => [key, item.label]), player.type))}
      ${setting('Style', select('style', 'Session Player style', Object.keys(PLAYERS[player.type].styles).map(name => [name, name]), player.style))}
      ${binary('changePatch', 'Change Patch', player.changePatch)}</div></details>`;
    return `<div class="sp-deck"><div class="sp-player">${pickPlayer}${control('regenerate', 'Regenerate')}</div>
      <div class="sp-levels">${percent('complexity', 'Complexity', player.complexity, 'vertical')}${percent('intensity', 'Intensity', player.intensity, 'vertical')}</div>
      <div class="sp-performance"><div class="sp-tabs" aria-label="Performance pages">${['Main', 'Details', 'Manual'].map(name => control(`tab-${name.toLowerCase()}`, name, ui.tab === name.toLowerCase())).join('')}</div>
      <div class="sp-performance-box">${performanceControls(player, ui)}<div class="sp-feel"><div>${percent('fills', 'Fill Amount', player.fills, 'dial')}${lockControl('fills', 'Fill Amount', player.locks)}</div>
        <div>${percent('fillComplexity', 'Fill Complexity', player.fillComplexity, 'dial')}${lockControl('fillComplexity', 'Fill Complexity', player.locks)}</div>
        <div>${percent('swing', 'Swing', player.swing, 'dial')}${lockControl('swing', 'Swing', player.locks)}${select('swingBase', 'Swing division', [['1', '16th'], ['2', '8th']], String(player.swingBase))}</div></div></div></div></div>`;
  }

  let dialGesture = null;

  function finishDial(commit) {
    const { face, input, id, value } = dialGesture;
    dialGesture = null;
    if (face.hasPointerCapture(id)) face.releasePointerCapture(id);
    if (commit && Number(input.value) !== value) input.dispatchEvent(new Event('change', { bubbles: true }));
    else if (!commit) {
      input.value = String(value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function render(app) {
    const root = document.getElementById('session');
    if (dialGesture) finishDial(false);
    const region = app.region();
    if (!region?.session) {
      root.innerHTML = '<p class="sp-empty">Select a Session Player region to edit its performance.</p>';
      return;
    }
    const views = app.ui.tools.session ??= new Map();
    if (!views.has(region.id)) views.set(region.id, { tab: 'main', snap: BEAT, zoom: 1, left: 0 });
    const ui = views.get(region.id);
    const focus = root.contains(document.activeElement) ? document.activeElement.dataset.spFocus : null;
    const styleOpen = root.dataset.region === region.id && root.querySelector('.sp-player-choice')?.open;
    const previous = views.get(root.dataset.region);
    if (previous) previous.left = root.querySelector('.sp-timeline')?.scrollLeft ?? 0;
    root.dataset.region = region.id;
    root.innerHTML = toolbar(region, ui) + noteStrip(app, region, ui) + deck(region, ui);
    root.querySelector('.sp-timeline').scrollLeft = ui.left;
    root.querySelector('.sp-player-choice').open = Boolean(styleOpen);
    if (focus) root.querySelector(`[data-sp-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    root.onclick = event => editorClick(app, region, ui, event);
    root.onchange = event => editorChange(app, region, ui, event);
    root.oninput = event => {
      if (!event.target.matches('input[type=range]')) return;
      event.target.closest('label').style.setProperty('--sp-value', event.target.value);
      event.target.nextElementSibling.value = `${event.target.value}%`;
    };
    root.onpointerdown = event => {
      const face = event.target.closest('.sp-dial b');
      if (!face || event.button !== 0 || dialGesture) return;
      event.preventDefault();
      face.setPointerCapture(event.pointerId);
      const input = face.nextElementSibling;
      input.focus({ preventScroll: true });
      dialGesture = { face, input, y: event.clientY, x: event.clientX, value: Number(input.value), id: event.pointerId };
    };
    root.onpointermove = event => {
      if (event.pointerId !== dialGesture?.id) return;
      const { input, value, x, y } = dialGesture;
      input.value = String(clamp(Math.round(value + (event.clientX - x + y - event.clientY) * .7), 0, 100));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    root.onpointerup = event => {
      if (event.pointerId === dialGesture?.id) finishDial(true);
    };
    root.onpointercancel = root.onlostpointercapture = event => {
      if (event.pointerId === dialGesture?.id) finishDial(false);
    };
    root.onkeydown = event => {
      if (event.key === 'Escape' && dialGesture) {
        event.preventDefault();
        finishDial(false);
        return;
      }
      if (event.key === 'Escape') for (const menu of root.querySelectorAll('details[open]')) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
      if (event.key === 'Enter' && event.target.matches('[data-sp-ruler]')) app.audio.seek(region.start);
    };
    frame(app);
  }

  function frame(app) {
    const region = app.region();
    const line = document.getElementById('session')?.querySelector('.sp-playhead');
    if (!line || !region?.session) return;
    const step = app.audio.songPosition() - region.start;
    const active = app.audio.song.playing && step >= 0 && step < region.length;
    line.hidden = !active;
    if (active) line.style.left = `${100 * step / region.length}%`;
  }

  function regionPoint(app, region, unit) {
    return clamp(Math.floor((app.audio.songPosition() - region.start) / unit) * unit, 0, Math.max(0, Math.floor((region.length - 1) / unit) * unit));
  }

  function editorClick(app, region, ui, event) {
    const button = event.target.closest('[data-sp-action]');
    const chord = event.target.closest('[data-sp-chord]');
    const ruler = event.target.closest('[data-sp-ruler]');
    if (chord) {
      const start = Number(chord.dataset.spChord);
      showChord(app, region.id, start, chord.hasAttribute('data-sp-local-edit') ? start : null, chord);
      return;
    }
    if (ruler) {
      const rect = ruler.getBoundingClientRect();
      const step = Math.min(region.length - 1, Math.floor((event.clientX - rect.left) / rect.width * region.length / ui.snap) * ui.snap);
      app.audio.seek(region.start + Math.max(0, step));
      return;
    }
    if (!button) return;
    const action = button.dataset.spAction;
    if (action.startsWith('tab-')) { ui.tab = action.slice(4); render(app); return; }
    if (action === 'play-region') {
      app.audio.seek(region.start);
      if (!app.audio.song.playing) app.audio.toggleSong();
      return;
    }
    const menu = button.closest('.sp-menu');
    if (menu) { menu.open = false; menu.querySelector('summary').focus(); }
    if (action === 'add-local') { showChord(app, region.id, regionPoint(app, region, ui.snap), null, button); return; }
    if (action === 'copy-chords') { copyChords(app, localChords(region)); return; }
    if (action === 'paste-chords' && !chordClipboard.length) { app.status('No chords on the clipboard'); return; }
    editSession(app, region.id, {
      'follow-global': 'Follow Global Chord Track', 'follow-region': 'Follow Region Chords', 'copy-global': 'Copy Global Chords to Region',
      'paste-chords': 'Paste Region Chords', 'clear-chords': 'Clear Region Chords', regenerate: 'Regenerate Session Player', 'reset-manual': 'Use Style Rhythm',
    }[action] ?? (action.startsWith('slot-') ? 'Edit Manual Rhythm' : 'Lock Performance Control'), player => {
      if (action === 'regenerate') player.seed++;
      else if (action === 'reset-manual') player.manual = null;
      else if (action === 'follow-global') player.source = 'global';
      else if (action === 'follow-region') player.source = 'region';
      else if (action === 'clear-chords') { player.source = 'auto'; player.chords = []; }
      else if (action === 'paste-chords' || action === 'copy-global') {
        player.chords = action === 'paste-chords' ? chordClipboard.filter(chord => chord.start < region.length).map(chord => ({ ...chord }))
          : chordContexts(app.project, { ...region, session: { ...player, source: 'global' } }, Math.ceil(region.length)).flatMap((context, start) => context.change ? [{ ...context.chord, start }] : []);
        player.source = 'region';
      } else if (action.startsWith('lock-')) {
        const key = action.slice(5);
        player.locks[key] = !player.locks[key];
      } else if (action.startsWith('slot-')) {
        const slot = +action.slice(5);
        const rhythm = player.manual ?? PLAYERS[player.type].styles[player.style][1];
        player.manual = rhythm.includes(slot) ? rhythm.filter(value => value !== slot) : [...rhythm, slot].sort((a, b) => a - b);
      }
    });
  }

  function editorChange(app, region, ui, event) {
    const key = event.target.dataset.spOption;
    if (!key) return;
    const value = event.target.value;
    if (key === 'snap' || key === 'zoom') { ui[key] = +value; render(app); return; }
    const names = { type: 'Change Session Player', style: 'Change Player Style', preset: 'Choose Player Preset', changePatch: 'Keep or Change Patch',
      complexity: 'Change Complexity', intensity: 'Change Intensity', fills: 'Change Fill Amount', fillComplexity: 'Change Fill Complexity', swing: 'Change Swing',
      swingBase: 'Change Swing Division', variation: 'Change Pattern Variation', length: 'Change Note Length', feel: 'Change Humanize', lowest: 'Change Lowest Note',
      follow: 'Follow Chord Rhythm', melody: 'Change Melody', octaves: 'Change Octaves', hats: 'Change Hi-Hat', ghost: 'Change Ghost Notes', left: 'Change Left Hand',
      inversion: 'Change Inversions', extensions: 'Change Chord Extensions' };
    editSession(app, region.id, names[key], (player, target, project) => {
      if (key === 'preset') {
        if (PRESETS[value]) for (const [name, amount] of Object.entries(PRESETS[value])) if (!player.locks[name]) player[name] = amount;
        player.manual = null;
        player.preset = value;
      } else if (key === 'type' || key === 'style') {
        if (key === 'type') { player.type = value; player.style = defaultStyle(value); target.name = PLAYERS[value].label; }
        else player.style = value;
        player.preset = 'Custom';
        player.manual = null;
        const track = project.tracks.find(item => item.id === target.trackId);
        if (key === 'type') track.sessionType = value;
        if (player.changePatch || key === 'type') {
          track.kind = PLAYERS[player.type].kind;
          track.patch = PLAYERS[player.type].styles[player.style][0];
        }
      } else {
        player[key] = value === 'on' || value === 'off' ? value === 'on' : +value;
        if (key in PRESETS.Default) player.preset = 'Custom';
      }
    });
  }

  function chordRow(app, { unit }) {
    const end = app.project.bars * BAR;
    const chords = sorted(app.project.chords ?? []).filter(chord => chord.start < end);
    return `<div class="lp-arr-marker-head sp-chord-head">Chord<button type="button" data-sp-global="add" data-focus="global-chord-add" aria-label="Add Chord at Playhead" title="Add Chord at Playhead">＋</button></div><div class="lp-arr-markers sp-chord-lane" data-sp-chord-lane="${unit}" data-focus="global-chord-lane" aria-label="Global Chord Track" tabindex="0">${chords.map((chord, index) => `<button type="button" class="sp-chord-block" data-sp-global="edit" data-sp-chord="${chord.start}" data-focus="global-chord-${chord.start}" style="left:${chord.start * unit}px;width:${((chords[index + 1]?.start ?? end) - chord.start) * unit}px" title="${esc(`${chordName(chord)} · ${beatName(chord.start)}`)}">${esc(chordName(chord))}</button>`).join('') || '<span class="sp-chord-empty">Double-click to add a chord</span>'}</div>`;
  }

  function bindChordRow(root, app) {
    if (boundChordRoots.has(root)) return;
    boundChordRoots.add(root);
    const playhead = () => clamp(Math.floor(app.audio.songPosition() / BEAT) * BEAT, 0, app.project.bars * BAR - BEAT);
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-sp-global]');
      if (!button) return;
      const start = button.dataset.spGlobal === 'edit' ? +button.dataset.spChord : playhead();
      showChord(app, null, start, button.dataset.spGlobal === 'edit' ? start : null, button);
    });
    root.addEventListener('dblclick', event => {
      const lane = event.target.closest('[data-sp-chord-lane]');
      if (!lane || event.target.closest('[data-sp-global]')) return;
      const unit = +lane.dataset.spChordLane;
      const start = clamp(Math.floor((event.clientX - lane.getBoundingClientRect().left) / unit / BEAT) * BEAT, 0, app.project.bars * BAR - BEAT);
      showChord(app, null, start, null, lane);
    });
    root.addEventListener('keydown', event => {
      if (!event.target.matches('[data-sp-chord-lane], [data-sp-global]')) return;
      if (event.key === 'Enter' && event.target.matches('[data-sp-chord-lane]')) {
        event.preventDefault();
        showChord(app, null, playhead(), null, event.target);
      }
    });
  }

  function changeChords(app, regionId, label, update) {
    if (regionId) editSession(app, regionId, label, player => {
      player.chords = update(player.chords);
      player.source = player.chords.length ? 'region' : 'auto';
    });
    else app.edit(label, project => { project.chords = update(project.chords ?? []); });
  }

  function copyChords(app, chords) {
    chordClipboard = chords.map(chord => ({ ...chord }));
    app.status(chords.length ? `Copied ${chords.length} ${chords.length === 1 ? 'chord' : 'chords'}` : 'No chords to copy');
  }

  function showChord(app, regionId, start, replacing, anchor) {
    const region = regionId ? app.regionById(regionId) : null;
    const chords = region ? localChords(region) : app.project.chords ?? [];
    const end = region ? Math.ceil(region.length) : app.project.bars * BAR;
    const existing = chords.find(chord => chord.start === replacing);
    const activeChord = sorted(chords).filter(chord => chord.start <= start).at(-1) ?? projectTonic(app.project);
    const value = existing ?? activeChord;
    if (dialog?.open) return;
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'sp-chord-dialog';
      dialog.setAttribute('aria-labelledby', 'sp-chord-title');
      document.body.append(dialog);
    }
    const roots = ROOTS.map((name, index) => [String(index), name]);
    dialog.innerHTML = `<form><h2 id="sp-chord-title">${existing ? 'Edit' : 'Add'} ${region ? 'Region' : 'Global'} Chord</h2><p>${esc(region?.name ?? 'Chord Track')} · ${beatName((region?.start ?? 0) + start)}</p>
      <div class="sp-chord-fields"><label>Root <select name="root">${opts(roots, String(value.root))}</select></label>
      <label>Quality <select name="quality">${opts(Object.entries(CHORDS).map(([key, [name]]) => [key, name]), value.quality)}</select></label>
      <label>Bass <select name="bass">${opts([['', 'Root'], ...roots], value.bass == null ? '' : String(value.bass))}</select></label>
      <label>Start (beats) <input name="beat" type="number" min="1" max="${(end - 1) / BEAT + 1}" step="0.25" value="${start / BEAT + 1}" required></label></div>
      <div class="sp-chord-extra"><label>Progression <select name="progression">${opts([['', 'Choose…'], ...Object.keys(PROGRESSIONS).map(name => [name, name])], '')}</select></label><button type="button" data-choice="progression">Insert</button></div>
      <div class="sp-chord-footer">${existing ? '<button type="button" data-choice="delete">Delete</button>' : ''}
      <button type="button" data-choice="copy">Copy Chords</button><button type="button" data-choice="paste"${chordClipboard.length ? '' : ' disabled'}>Paste</button><span></span><button type="button" data-choice="cancel">Cancel</button><button class="sp-chord-apply" type="submit">${existing ? 'Apply' : 'Add Chord'}</button></div></form>`;
    const form = dialog.querySelector('form');
    const save = (label, additions = [], replace = null) => {
      dialog.close();
      changeChords(app, regionId, label, prior => {
        const next = new Map(prior.filter(chord => chord.start !== replace).map(chord => [chord.start, chord]));
        for (const chord of additions) if (chord.start < end) next.set(chord.start, chord);
        return sorted(next.values());
      });
      if (anchor.isConnected) anchor.focus({ preventScroll: true });
      else if (regionId) document.querySelector('[data-sp-region-chords] button')?.focus({ preventScroll: true });
      else document.querySelector('[data-sp-chord-lane]')?.focus({ preventScroll: true });
    };
    const startStep = () => Math.round((Number(form.elements.beat.value) - 1) * BEAT);
    const readChord = () => ({ start: startStep(), root: +form.elements.root.value, quality: form.elements.quality.value,
      ...(form.elements.bass.value === '' ? {} : { bass: +form.elements.bass.value }) });
    form.onsubmit = event => {
      event.preventDefault();
      save(existing ? 'Edit Chord' : 'Add Chord', [readChord()], replacing);
    };
    form.onclick = event => {
      switch (event.target.dataset.choice) {
        case 'delete': save('Delete Chord', [], replacing); break;
        case 'cancel': dialog.close(); break;
        case 'copy': copyChords(app, chords); form.querySelector('[data-choice=paste]').disabled = !chordClipboard.length; break;
        case 'paste':
          if (form.reportValidity()) {
            const offset = startStep() - chordClipboard[0].start;
            save('Paste Chords', chordClipboard.map(chord => ({ ...chord, start: chord.start + offset })));
          }
          break;
        case 'progression': {
          const progression = PROGRESSIONS[form.elements.progression.value];
          if (!progression || !form.reportValidity()) break;
          save('Insert Chord Progression', progression.map(([offset, quality], index) => ({ root: mod(+form.elements.root.value + offset, 12), quality, start: startStep() + index * BAR })));
          break;
        }
      }
    };
    dialog.showModal();
  }

  window.BeatSession = { render, frame, newTrack, addRegion, chordRow, bindChordRow, resolve, trimChords, seed };
})();
