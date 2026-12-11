(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const toolbar = $('#toolbar');
  const workspace = $('#window-area');
  const time = $('#time');
  const playButton = $('#play');
  const playGlyph = playButton.querySelector('path');
  const locationOptions = new URLSearchParams(location.search);
  const embeddedInPearl = window.parent !== window && locationOptions.get('studio') === '1' && Boolean(locationOptions.get('instance'));
  const localAudioBar = $('#local-audio');
  const localAudioButton = $('#local-audio-toggle');
  const localAudioStatus = $('#local-audio-status');
  let foreground = false;
  let localMuted = embeddedInPearl;
  const windows = new Map($$('[data-window]').map(node => [node.dataset.window, node]));
  const controllers = new Map();
  const rememberedFocus = new Map();
  const undo = [];
  const redo = [];
  let project = newProject();
  let serial = 0;
  let zOrder = 1;
  let saved = project;
  let menuAnchor;
  let lastTransport;
  const compactWorkspace = matchMedia('(max-width: 535px)');
  let browserOpen = !compactWorkspace.matches;
  let exportPending = false;
  let recorder;
  let audioPreferences = { source: 1, recordStart: 'auto' };

  const ui = { active: 'playlist', pattern: project.patterns[0].id, channel: 'ch-keys', clip: null, insert: 1, monitor: 0, projectSession: 0 };
  const engine = createMonitorAudio(() => project, () => ui.pattern, { guardedOutput: embeddedInPearl });
  const app = {
    get project() { return project; },
    get transport() { return engine.readTransport(); },
    get history() { return undo.map(entry => entry.label); },
    get audioPreferences() { return audioPreferences; },
    setAudioPreferences(update) {
      audioPreferences = { ...audioPreferences, ...update };
      recorder.render();
      audioSettings.render();
    },
    ui, sources: engine.sources, id, edit, open, refresh, status, commandMenu, toggleBrowser,
    selectPattern, selectChannel, selectClip, addSource, placeSource, makeChannel, addPattern, importAudio,
    exportWav, armSource, commitTake,
    captureInput(insertId) { return engine.captureInput(insertId); },
    play, stop, switchMode, seek(beat) { engine.seek(beat); paint(); },
    monitor(bus) { ui.monitor = bus; engine.monitor(bus); refresh(); status(`Monitor: ${bus === 'off' ? 'Off' : insertName(bus)}`); },
    preview(source, offset = 0) {
      if (localMuted) { status('Resume local audio before previewing a sample'); return; }
      return engine.preview(source, offset);
    },
    stopPreview() { return engine.stopPreview(); },
    previewNote(channel, pitch) { if (!localMuted) return engine.previewNote(channel, pitch); },
    auditionMixer: (...args) => engine.auditionMixer?.(...args),
    undo: () => moveHistory(undo, redo, 'Undo'), redo: () => moveHistory(redo, undo, 'Redo'),
  };

  function id(prefix) { return `${prefix}-${Date.now().toString(36)}-${(++serial).toString(36)}`; }
  function status(text) { $('#hint').textContent = text; }
  function insertName(id) { return project.inserts.find(insert => insert.id === id)?.name ?? `Insert ${id}`; }

  function showLocalAudioState() {
    localAudioBar.dataset.output = localMuted ? 'muted' : 'enabled';
    localAudioButton.textContent = localMuted ? 'Resume local audio' : 'Mute local audio';
    localAudioButton.disabled = !foreground;
    localAudioStatus.textContent = localMuted
      ? 'Local audio muted. Transport and recording are independent.'
      : 'Local audio on. Leaving this window mutes it and stops previews.';
  }

  function muteLocalAudio(muted) {
    if (localMuted === muted) return;
    localMuted = muted;
    engine.muteLocalOutput(muted);
    if (muted) {
      engine.stopPreview();
      status('Local audio muted. Previews stopped.');
    }
  }

  function applyPearlState({ active, visible }) {
    const next = active && visible;
    localAudioBar.dataset.hostActive = active;
    localAudioBar.dataset.hostVisible = visible;
    if (next === foreground) return;
    foreground = next;
    if (!foreground) muteLocalAudio(true);
    showLocalAudioState();
  }
  function editingTarget(target) { return target instanceof HTMLElement && (target.matches('input, select, textarea') || target.isContentEditable); }

  function edit(label, change, { schedule = false } = {}) {
    const next = structuredClone(project);
    if (change(next) === false) return false;
    undo.push({ project, label, schedule });
    if (undo.length > 60) undo.shift();
    redo.length = 0;
    project = next;
    normalizeSelection();
    engine.sync({ schedule });
    refresh();
    status(label);
    return true;
  }

  function moveHistory(from, to, verb) {
    const entry = from.pop();
    if (!entry) return;
    to.push({ ...entry, project });
    project = entry.project;
    normalizeSelection();
    engine.sync({ schedule: entry.schedule });
    refresh();
    status(`${verb}: ${entry.label}`);
  }

  function normalizeSelection() {
    if (!project.patterns.some(item => item.id === ui.pattern)) ui.pattern = project.patterns[0]?.id;
    if (!project.channels.some(item => item.id === ui.channel)) ui.channel = project.channels.find(item => item.kind !== 'audio')?.id ?? project.channels[0]?.id;
    if (!project.clips.some(item => item.id === ui.clip)) ui.clip = null;
    if (!project.inserts.some(item => item.id === ui.insert)) ui.insert = 0;
  }

  function selectPattern(patternId) {
    if (ui.pattern === patternId) return;
    ui.pattern = patternId;
    if (app.transport.mode === 'pattern') engine.sync({ schedule: true });
    refresh();
  }
  function selectChannel(channelId) { if (ui.channel !== channelId) { ui.channel = channelId; refresh(); } }
  function selectClip(clipId) { if (ui.clip !== clipId) { ui.clip = clipId; refresh(); } }

  function updateHeading() {
    const name = project.channels.find(channel => channel.id === ui.channel)?.name;
    $('#sample-target').textContent = $('#piano-target').textContent = name ? `– ${name}` : '';
    $('#mixer-target').textContent = `– ${insertName(ui.insert)}`;
    $('#project-title').textContent = `${project.name}${project === saved ? '' : ' *'}`;
    document.title = `${project.name} · FL Studio`;
    if (document.activeElement !== $('#tempo')) $('#tempo').value = project.bpm;
    const select = $('#pattern-select');
    const consistent = select.options.length === project.patterns.length && project.patterns.every((pattern, i) => select.options[i].value === pattern.id && select.options[i].text === pattern.name);
    if (!consistent) select.replaceChildren(...project.patterns.map(pattern => new Option(pattern.name, pattern.id)));
    select.value = ui.pattern ?? '';
    $$('.views button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.open === 'browser' ? browserOpen : ui.active === button.dataset.open)));
    windows.forEach((node, name) => node.classList.toggle('active', ui.active === name));
  }

  function restoreFocus(name, explicit) {
    const win = windows.get(name);
    if (explicit) {
      const target = win.querySelector(explicit);
      if (target) { target.focus(); return; }
    }
    controllers.get(name)?.focus?.();
    if (win.contains(document.activeElement)) return;
    const previous = rememberedFocus.get(name);
    const target = previous?.element?.isConnected ? previous.element : (previous?.id ? document.getElementById(previous.id) : null);
    (target && win.contains(target) && !target.matches(':disabled') ? target : win.querySelector('.window-title')).focus({ preventScroll: true });
  }

  function raise(name) {
    ui.active = name;
    const win = windows.get(name);
    win.style.zIndex = ++zOrder;
    updateHeading();
  }

  function open(name, focusSelector) {
    if (name === 'browser') { toggleBrowser(true); return; }
    const win = windows.get(name);
    if (!win) return;
    win.hidden = false;
    if (browserOpen && compactWorkspace.matches) toggleBrowser(false);
    raise(name);
    controllers.get(name)?.render();
    restoreFocus(name, focusSelector);
    paint();
  }

  function refresh() {
    const original = document.activeElement;
    const name = original.closest?.('[data-window]')?.dataset.window;
    const id = original.id;
    for (const controller of controllers.values()) controller.render();
    recorder?.render();
    audioSettings.render();
    updateHeading();
    if (!original.isConnected && document.activeElement === document.body) {
      if (id && document.getElementById(id)) document.getElementById(id).focus({ preventScroll: true });
      else if (name) restoreFocus(name);
    }
    paint();
  }

  function toggleBrowser(force) {
    browserOpen = force ?? !browserOpen;
    $('#browser-dock').hidden = !browserOpen;
    updateHeading();
    if (browserOpen) controllers.get('browser')?.render();
  }

  function closeWindow(name) {
    windows.get(name).hidden = true;
    if (ui.active !== name) return;
    const top = [...windows.entries()].filter(([, node]) => !node.hidden).sort((a, b) => Number(b[1].style.zIndex) - Number(a[1].style.zIndex))[0];
    if (top) open(top[0]);
    else {
      ui.active = null;
      updateHeading();
      $(`.views [data-open="${name === 'sample' ? 'rack' : name}"]`).focus();
    }
  }

  function armSource(sourceId) {
    open('playlist');
    controllers.get('playlist').armSource(sourceId);
  }

  function makeChannel(project, sourceId, kind) {
    const known = project.channels.find(channel => channel.source === sourceId && channel.kind === kind);
    if (known) return known;
    const source = engine.sources.get(sourceId);
    const channel = {
      id: id('ch'), source: sourceId, kind, insert: 0, gain: kind === 'sampler' ? .72 : 1, pan: 0, muted: false,
      name: source.name.replace(/\.[^.]+$/, ''),
    };
    project.channels.push(channel);
    return channel;
  }

  function addSource(sourceId, kind) {
    if (!engine.sources.has(sourceId)) return;
    const existing = project.channels.find(channel => channel.source === sourceId && channel.kind === kind);
    if (existing) { selectChannel(existing.id); return existing.id; }
    edit(`Add ${engine.sources.get(sourceId).name} as ${kind === 'audio' ? 'Audio Clip' : kind === 'sampler' ? 'Sampler' : 'instrument'}`, next => {
      ui.channel = makeChannel(next, sourceId, kind).id;
    });
    return ui.channel;
  }

  function placeSource(sourceId, track, start) {
    const source = engine.sources.get(sourceId);
    if (!source || !project.tracks.some(item => item.id === track) || start >= project.bars * 4) return;
    const length = Math.min(project.bars * 4 - start, Math.round(source.duration * (source.bpm ?? project.bpm) / 60 * 1000) / 1000);
    if (length <= 0) return;
    const clipId = id('clip');
    edit(`Place ${source.name} at ${Math.floor(start / 4) + 1}:${Math.floor(start % 4) + 1}`, next => {
      const channel = makeChannel(next, sourceId, 'audio');
      ui.channel = channel.id;
      next.clips.push({ id: clipId, kind: 'audio', ref: channel.id, track, start, length, muted: false });
      ui.clip = clipId;
    }, { schedule: true });
    return clipId;
  }

  function addPattern(name) {
    const patternId = id('pattern');
    edit(`Add ${name}`, next => {
      next.patterns.push({ id: patternId, name, color: '#86a88b', steps: {}, notes: {} });
      ui.pattern = patternId;
    }, { schedule: app.transport.mode === 'pattern' });
    return patternId;
  }

  async function importAudio(file) {
    const session = ui.projectSession;
    try {
      const source = await engine.importAudio(file);
      if (session !== ui.projectSession) return;
      edit(`Import ${source.name}`, next => { next.media[source.id] = source; });
      return source.id;
    } catch (error) {
      status(`Could not import ${file.name}: ${error.message}`);
    }
  }

  async function commitTake(file, capturedBeat) {
    const session = ui.projectSession;
    const source = await engine.importAudio(file);
    if (session !== ui.projectSession) return null;
    const start = Math.max(0, Math.round(capturedBeat * 96) / 96);
    const track = id('take-track');
    const clipId = id('take');
    edit(`Place recorded take: ${source.name}`, next => {
      const length = Math.max(1 / 96, source.duration * next.bpm / 60);
      next.media[source.id] = source;
      const channel = makeChannel(next, source.id, 'audio');
      next.tracks.push({ id: track, name: channel.name, color: '#986e6c', muted: true });
      next.clips.push({ id: clipId, kind: 'audio', ref: channel.id, track, start, length, muted: false });
      next.bars = Math.max(next.bars, Math.ceil((start + length) / 4));
      ui.channel = channel.id;
      ui.clip = clipId;
    }, { schedule: true });
    open('playlist');
    return clipId;
  }

  async function play(mode) {
    try {
      await engine.play(mode ?? app.transport.mode);
      paint();
    } catch (error) { status(`Audio could not start: ${error.message}`); }
  }
  function stop() {
    recorder?.transportStopped();
    engine.stop();
    engine.stopPreview();
    paint();
  }
  function switchMode(mode) {
    engine.setMode(mode);
    paint();
    status(mode === 'song' ? 'Play the Playlist arrangement' : 'Play the current pattern');
  }
  function togglePlay() { if (app.transport.playing) stop(); else play(); }

  function paint() {
    const transport = engine.readTransport();
    const meters = engine.readMeters();
    const position = Math.max(0, transport.beat);
    const beat = 1 + Math.floor(position % 4);
    const tick = Math.floor((position % 1) * 96);
    const formatted = `${1 + Math.floor(position / 4)}:${String(beat).padStart(2, '0')}:${String(tick).padStart(2, '0')}`;
    if (time.value !== formatted) time.value = formatted;
    if (lastTransport?.playing !== transport.playing || lastTransport?.mode !== transport.mode) {
      $('[data-mode="song"]').setAttribute('aria-pressed', String(transport.mode === 'song'));
      $('[data-mode="pattern"]').setAttribute('aria-pressed', String(transport.mode === 'pattern'));
      playButton.setAttribute('aria-label', transport.playing ? 'Stop and rewind' : 'Play');
      playButton.setAttribute('aria-pressed', String(transport.playing));
      playGlyph.setAttribute('d', transport.playing ? 'M3 3h3v8H3zm5 0h3v8H8z' : 'M4 2 12 7 4 12Z');
      recorder?.render();
    }
    time.dataset.generation = transport.generation;
    time.dataset.cycle = transport.cycle;
    time.dataset.playing = transport.playing;
    time.dataset.beat = Number(transport.absoluteBeat).toFixed(4);
    time.dataset.audioTime = Number(transport.audioTime).toFixed(4);
    lastTransport = transport;
    if (embeddedInPearl) {
      localAudioBar.dataset.localPeak = Math.max(0, ...(meters.local ?? [])).toFixed(5);
      localAudioBar.dataset.previewPeak = Math.max(...meters.preview).toFixed(5);
    }
    const master = meters.inserts[0]?.levels ?? [0, 0];
    for (const [index, rail] of toolMeter.entries()) {
      rail.style.setProperty('--hid-meter-level', `${Math.max(0, Math.min(1, (20 * Math.log10(master[index] || 1e-8) + 60) / 60)) * 100}%`);
    }
    for (const [name, controller] of controllers) {
      if (!(name === 'browser' ? !browserOpen : windows.get(name).hidden)) controller.tick?.(transport, meters);
    }
    audioSettings.tick(transport, meters);
  }

  function commandMenu(anchor, items) {
    dismissMenu();
    if (!items.length) return;
    const menu = $('#menu');
    menuAnchor = anchor instanceof HTMLElement ? anchor : null;
    const origin = menuAnchor?.getBoundingClientRect() ?? { left: anchor.x ?? anchor.clientX, bottom: anchor.y ?? anchor.clientY };
    menu.replaceChildren(...items.map(({ label, action, disabled, heading, shortcut }) => {
      if (heading) {
        const group = document.createElement('div');
        group.className = 'command-heading';
        group.textContent = label;
        return group;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      if (shortcut) {
        const key = document.createElement('kbd');
        key.textContent = shortcut;
        button.append(key);
      }
      button.disabled = Boolean(disabled);
      button.addEventListener('click', () => { dismissMenu(true); action(); });
      return button;
    }));
    menu.hidden = false;
    menu.style.left = `${Math.max(3, Math.min(origin.left, innerWidth - menu.offsetWidth - 3))}px`;
    menu.style.top = `${Math.max(3, Math.min(origin.bottom, innerHeight - menu.offsetHeight - 3))}px`;
    menuAnchor?.setAttribute('aria-expanded', 'true');
    menu.querySelector('button:not(:disabled)')?.focus();
  }

  function dismissMenu(returnFocus = false) {
    $('#menu').hidden = true;
    if (menuAnchor) {
      menuAnchor.setAttribute('aria-expanded', 'false');
      if (returnFocus && menuAnchor.isConnected) menuAnchor.focus({ preventScroll: true });
    }
    menuAnchor = null;
  }

  function dialog(title, fields, verb, accept) {
    const shell = $('#project-dialog');
    const form = $('#project-form');
    const heading = document.createElement('strong');
    heading.id = 'dialog-title';
    heading.textContent = title;
    shell.setAttribute('aria-labelledby', heading.id);
    form.replaceChildren(heading, ...fields.map(field => {
      const label = document.createElement('label');
      label.textContent = field.label;
      const input = document.createElement(field.options ? 'select' : 'input');
      if (field.options) input.replaceChildren(...field.options.map(([value, text]) => new Option(text, value)));
      else Object.assign(input, { type: field.type ?? 'text', required: true, ...(field.min === undefined ? {} : { min: field.min, max: field.max }) });
      input.name = field.name;
      input.value = field.value ?? '';
      label.append(input);
      return label;
    }));
    const actions = document.createElement('div');
    actions.className = 'dialog-buttons';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.onclick = () => shell.close();
    const submit = document.createElement('button');
    submit.textContent = verb;
    actions.append(cancel, submit);
    form.append(actions);
    form.onsubmit = event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      shell.close();
      accept(values);
    };
    shell.showModal();
  }

  function replaceProject(next) {
    recorder?.reset();
    stop();
    project = next;
    saved = project;
    undo.length = redo.length = 0;
    ui.pattern = project.patterns[0]?.id;
    ui.channel = project.channels.find(channel => channel.kind !== 'audio')?.id;
    ui.insert = project.inserts.some(insert => insert.id === 1) ? 1 : 0;
    ui.clip = null;
    ui.projectSession++;
    for (const controller of controllers.values()) controller.reset?.();
    engine.sync({ schedule: true });
    switchMode('song');
    refresh();
    for (const [name, win] of windows) if (name !== 'playlist') win.hidden = true;
    open('playlist');
    status(`Opened ${project.name}`);
  }

  function replaceWithConfirmation(label, action) {
    if (project !== saved) dialog('Discard unsaved changes?', [], label, action);
    else action();
  }

  async function openCopy(text, fileName) {
    const session = ui.projectSession;
    try {
      const next = projectFromFile(text);
      await engine.restoreMedia(next.media);
      if (session !== ui.projectSession) return;
      replaceWithConfirmation('Open project', () => {
        replaceProject(next);
        projectFiles.remember({ name: next.name, fileName, text });
      });
    } catch (error) { status(`Could not open ${fileName}: ${error.message}`); }
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function saveProject() {
    const text = JSON.stringify({ format: PROJECT_FORMAT, project });
    const fileName = `${project.name}.fl-study.json`;
    download(new Blob([text], { type: 'application/json' }), fileName);
    projectFiles.remember({ name: project.name, fileName, text });
    saved = project;
    updateHeading();
    status('Saved a local study project copy');
  }

  async function exportWav(bus) {
    if (exportPending) return;
    exportPending = true;
    const name = `${project.name} - ${insertName(bus)}.wav`;
    try {
      status(`Rendering ${insertName(bus)} to WAV`);
      download(await engine.exportWav(bus), name);
      status(`Rendered ${name}`);
    } catch (error) { status(`WAV export failed: ${error.message}`); }
    finally { exportPending = false; }
  }

  function renderDialog() {
    dialog('Rendering project to WAV', [{ name: 'bus', label: 'Output', options: [['0', 'Master'], ['3', 'Broadcast']], value: String(ui.monitor === 3 ? 3 : 0) }], 'Start', values => exportWav(Number(values.bus)));
  }

  function patternDialog() {
    dialog('New pattern', [{ name: 'name', label: 'Pattern name', value: `Pattern ${project.patterns.length + 1}` }], 'Add', values => {
      if (values.name.trim()) { addPattern(values.name.trim()); open('rack'); }
    });
  }

  function settingsDialog() {
    dialog('Project settings', [
      { name: 'name', label: 'Title', value: project.name },
      { name: 'bpm', label: 'Tempo (BPM)', type: 'number', min: 60, max: 180, value: project.bpm },
      { name: 'bars', label: 'Song length (bars)', type: 'number', min: Math.max(1, Math.ceil(Math.max(0, ...project.clips.map(clip => clip.start + clip.length)) / 4)), max: 64, value: project.bars },
    ], 'Apply', values => edit('Set project properties', next => {
      next.name = values.name.trim() || next.name;
      next.bpm = Number(values.bpm);
      next.bars = Number(values.bars);
    }, { schedule: true }));
  }

  function resetWindows() {
    for (const win of windows.values()) {
      win.classList.remove('maximized', 'moved');
      for (const name of ['left', 'top', 'width', 'height']) win.style.removeProperty(name);
    }
    open('playlist');
    if (!compactWorkspace.matches) toggleBrowser(true);
  }

  function openTemplate(harbor) {
    replaceWithConfirmation('Open template', () => replaceProject(newProject(harbor)));
  }

  function templateMenu(choices) {
    const anchor = $('[data-menu="file"]');
    if (choices) {
      commandMenu(anchor, [
        { label: '‹ New from template', action: () => templateMenu() },
        ...choices,
      ]);
      return;
    }
    commandMenu(anchor, [
      { label: 'New from template', heading: true },
      { label: 'Minimal ›', action: () => templateMenu([{ label: 'Empty project', action: () => openTemplate(false) }]) },
      { label: 'Utility ›', action: () => templateMenu([{ label: 'Harbor Relay', action: () => openTemplate(true) }]) },
    ]);
  }

  function showProjectFiles() { projectFiles.show(); }
  function showAudioSettings() { audioSettings.show(); }

  const actions = {
    file: () => [
      ['New', () => replaceWithConfirmation('New project', () => replaceProject(newProject(false)))],
      ['New from template ›', () => templateMenu()],
      ['Open study project…', showProjectFiles],
      ['Save project copy…', saveProject], ['Export WAV…', renderDialog],
      { label: 'Recent projects', heading: true },
      ...projectFiles.recent().map(({ id, name, fileName }, index) => ({
        label: name === fileName ? name : `${name} · ${fileName}`, shortcut: `Alt+${(index + 1) % 10}`,
        action: () => projectFiles.openRecent(id),
      })),
    ],
    edit: () => [['Undo', app.undo, !undo.length], ['Redo', app.redo, !redo.length]],
    add: () => [['Sampler channels…', () => { open('rack'); toggleBrowser(true); status('Drag a sample from Browser to Channel Rack'); }], ['Audio clips…', () => { open('playlist'); toggleBrowser(true); status('Drag audio from Browser to the Playlist grid'); }], ['New pattern…', patternDialog]],
    patterns: () => [
      ['Add pattern…', patternDialog],
      ...project.patterns.map(pattern => [pattern.name, () => selectPattern(pattern.id)]),
    ],
    view: () => [
      ['Playlist    F5', () => open('playlist')], ['Channel Rack    F6', () => open('rack')], ['Piano roll    F7', () => open('piano')],
      ['Mixer    F9', () => open('mixer')], ['Browser    Alt+F8', () => toggleBrowser()], ['Reset window positions', resetWindows],
    ],
    options: () => [['Audio settings…    F10', showAudioSettings], ['Project settings…    F11', settingsDialog]],
    tools: () => [['Return to song start', () => app.seek(0)], ['Stop sample preview', () => app.stopPreview()], ['Render local mix…', renderDialog]],
    help: () => [['Shortcuts', () => status('Space: Play/Stop · F5: Playlist · F6: Channel Rack · F7: Piano roll · F9: Mixer · Alt+F8: Browser')], ['About this study…', () => dialog('FL Studio 26.2.1 workflow study', [], 'OK', () => status('Local project and browser audio. No external audio or publishing.'))]],
  };

  $$('[data-menu]').forEach(button => button.addEventListener('click', () => {
    if (menuAnchor === button) { dismissMenu(true); return; }
    commandMenu(button, actions[button.dataset.menu]().map(item => {
      if (!Array.isArray(item)) return item;
      const [label, action, disabled] = item;
      return { label, action, disabled };
    }));
  }));
  $$('.views [data-open]').forEach(button => button.addEventListener('click', () => button.dataset.open === 'browser' ? toggleBrowser() : open(button.dataset.open)));
  $$('[data-mode]').forEach(button => {
    button.addEventListener('click', () => switchMode(button.dataset.mode));
    button.addEventListener('contextmenu', event => { event.preventDefault(); open(button.dataset.mode === 'song' ? 'playlist' : 'rack'); });
  });
  $('#play').addEventListener('click', togglePlay);
  $('#stop').addEventListener('click', stop);
  $('#new-pattern').addEventListener('click', patternDialog);
  $('#pattern-select').addEventListener('change', event => selectPattern(event.target.value));
  $('#tempo').addEventListener('change', event => {
    const bpm = Number(event.target.value);
    if (!event.target.checkValidity() || !bpm) { event.target.value = project.bpm; return; }
    if (bpm !== project.bpm) edit(`Tempo: ${bpm} BPM`, next => { next.bpm = bpm; }, { schedule: true });
  });
  $('#open-project').addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const session = ui.projectSession;
    try {
      const text = await file.text();
      if (session === ui.projectSession) await openCopy(text, file.name);
    } catch (error) { status(`Could not read ${file.name}: ${error.message}`); }
  });

  window.addEventListener('pointerdown', event => {
    if (!event.target.closest('#menu') && !menuAnchor?.contains(event.target)) dismissMenu();
  });
  document.addEventListener('focusin', event => {
    const win = event.target.closest('[data-window]');
    if (win) rememberedFocus.set(win.dataset.window, { element: event.target, id: event.target.id });
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || $('dialog[open]')) return;
    const menu = $('#menu');
    if (!menu.hidden && ['ArrowDown', 'ArrowUp', 'Escape'].includes(event.key)) {
      event.preventDefault();
      if (event.key === 'Escape') dismissMenu(true);
      else {
        const choices = [...menu.querySelectorAll('button:not(:disabled)')];
        const index = Math.max(0, choices.indexOf(document.activeElement));
        choices[(index + (event.key === 'ArrowDown' ? 1 : choices.length - 1)) % choices.length]?.focus();
      }
      return;
    }
    const shortcut = { F5: 'playlist', F6: 'rack', F7: 'piano', F9: 'mixer' }[event.key];
    if (shortcut) { event.preventDefault(); open(shortcut); return; }
    if (event.altKey && event.key === 'F8') { event.preventDefault(); toggleBrowser(); return; }
    if (event.key === 'F3') { event.preventDefault(); $('[data-menu="file"]').click(); return; }
    if (event.key === 'F10') { event.preventDefault(); showAudioSettings(); return; }
    if (event.key === 'F11') { event.preventDefault(); settingsDialog(); return; }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'h') { event.preventDefault(); resetWindows(); return; }
    if (editingTarget(event.target)) return;
    if (event.altKey && /^Digit\d$/.test(event.code)) {
      const index = (Number(event.code.at(-1)) + 9) % 10;
      const entry = projectFiles.recent()[index];
      if (entry) { event.preventDefault(); dismissMenu(); projectFiles.openRecent(entry.id); }
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) app.redo(); else app.undo();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault(); saveProject();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
      event.preventDefault(); dismissMenu(); showProjectFiles();
    } else if (event.code === 'Space' && !event.target.closest('button, a')) {
      event.preventDefault(); togglePlay();
    } else if (!event.metaKey && !event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'l') {
      switchMode(app.transport.mode === 'song' ? 'pattern' : 'song');
    }
  });

  for (const [name, win] of windows) {
    const cap = win.querySelector('.window-cap');
    win.addEventListener('pointerdown', () => { if (ui.active !== name) raise(name); });
    win.querySelector('[data-close]').addEventListener('click', () => closeWindow(name));
    const maximize = win.querySelector('[data-max]');
    const toggleMax = () => maximize.setAttribute('aria-pressed', String(win.classList.toggle('maximized')));
    maximize.addEventListener('click', toggleMax);
    cap.addEventListener('dblclick', event => { if (!event.target.closest('button')) toggleMax(); });
    cap.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('button') || win.classList.contains('maximized')) return;
      const startX = event.clientX;
      const startY = event.clientY;
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = win;
      const pid = event.pointerId;
      cap.setPointerCapture(pid);
      const move = next => {
        if (next.pointerId !== pid) return;
        const delta = Math.abs(next.clientX - startX) + Math.abs(next.clientY - startY);
        if (delta < 4 && !win.classList.contains('moved')) return;
        win.classList.add('moved');
        win.style.width = `${Math.min(offsetWidth, workspace.clientWidth - 4)}px`;
        win.style.height = `${Math.min(offsetHeight, workspace.clientHeight - 4)}px`;
        win.style.left = `${Math.max(0, Math.min(workspace.clientWidth - 150, offsetLeft + next.clientX - startX))}px`;
        win.style.top = `${Math.max(0, Math.min(workspace.clientHeight - 30, offsetTop + next.clientY - startY))}px`;
      };
      cap.addEventListener('pointermove', move);
      cap.addEventListener('lostpointercapture', () => cap.removeEventListener('pointermove', move), { once: true });
    });
  }

  const toolMeter = $$('.tool-meter > .hid-meter-lane');
  for (const [name, create] of [['browser', createBrowser], ['rack', createRack], ['sample', createSample], ['playlist', createPlaylist], ['piano', createPiano], ['mixer', createMixer]]) {
    controllers.set(name, create(app, $(`#${name}-content`)));
  }
  if (window.createTakeRecorder) {
    const button = $('#record');
    button.hidden = false;
    recorder = window.createTakeRecorder(app, button, $('#record-panel'));
    recorder.render();
  }
  const projectFiles = createProjectFiles($('#project-files'), {
    chooseFile: () => $('#open-project').click(), openCopy,
  });
  const audioSettings = createAudioSettings(app, $('#audio-settings-panel'));
  toolbar.addEventListener('dragenter', event => {
    const target = event.target.closest('.views [data-open]');
    if (target && ['playlist', 'rack'].includes(target.dataset.open)) open(target.dataset.open);
  });
  compactWorkspace.addEventListener('change', ({matches}) => {
    if (matches && browserOpen && !$('#browser-dock').contains(document.activeElement)) toggleBrowser(false);
  });
  toggleBrowser(browserOpen);
  engine.setMode('song');
  raise('playlist');
  windows.get('mixer').hidden = false;
  raise('mixer');
  refresh();
  if (embeddedInPearl) {
    localAudioBar.hidden = false;
    showLocalAudioState();
    localAudioButton.addEventListener('click', () => {
      if (!foreground) return;
      muteLocalAudio(!localMuted);
      showLocalAudioState();
    });
    window.StudioApp.connect({ id: 'monitor-mix', onState: applyPearlState });
  }
  function frame() { paint(); requestAnimationFrame(frame); }
  requestAnimationFrame(frame);
})();
