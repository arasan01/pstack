'use strict';

const Operations = (() => {
  const format = 'cue-desk.profile';
  const tabs = ['General', 'Appearance', 'Stream', 'Output', 'Audio', 'Video', 'Hotkeys', 'Accessibility', 'Advanced'];
  const layouts = {
    'horizontal-top': 'Horizontal, Top (8 Scenes)', 'horizontal-bottom': 'Horizontal, Bottom (8 Scenes)',
    'vertical-left': 'Vertical, Left (8 Scenes)', 'vertical-right': 'Vertical, Right (8 Scenes)',
    'horizontal-top-18': 'Horizontal, Top (18 Scenes)', 'horizontal-top-24': 'Horizontal, Top (24 Scenes)',
    'scenes-only-4': 'Scenes Only (4 Scenes)', 'scenes-only-9': 'Scenes Only (9 Scenes)',
    'scenes-only-16': 'Scenes Only (16 Scenes)', 'scenes-only-25': 'Scenes Only (25 Scenes)'
  };
  const resolutions = ['1920x1080', '1280x720', '960x540', '640x360'];
  const fpsChoices = ['24', '25', '30', '50', '60'];
  const services = ['Unassigned', 'Twitch', 'YouTube', 'Custom'];
  const videoModes = ['Streaming', 'Recording', 'Virtual Camera'];
  const cameraModes = ['Program', 'Preview', 'Scene', 'Source'];
  const hotkeyActions = { transition: 'Transition', studio: 'Studio Mode', project: 'Switch Cue Desk / Multiview', record: 'Start / Stop Recording', marker: 'Save Replay' };
  const MAX_MEDIA_BYTES = 128 * 1024 * 1024;
  const MIN_REPLAY_MS = 700;
  const recordingTypes = ['video/mp4;codecs="avc1.42001f,mp4a.40.2"', 'video/mp4', 'video/webm;codecs="vp8,opus"', 'video/webm;codecs="vp9,opus"', 'video/webm'];
  const bitrates = { Balanced: 2_500_000, High: 6_000_000 };
  let sequence = 0;
  let profileRead = false;
  let localReviewAvailable = true;
  let updateLocalReview = null;

  const command = (label, action, disabled = false, checked) => ({ label, action, disabled, ...(checked === undefined ? {} : { checked }) });
  const config = Desk => Desk.state.profiles[Desk.state.profileId];
  const outputs = Desk => Desk.state.outputs;
  const name = value => typeof value === 'string' ? value.trim().slice(0, 80) : '';
  const choose = (value, choices, fallback) => choices.includes(value) ? value : fallback;
  const clamp = (value, min, max, fallback) => {
    const parsed = Number(value);
    return value !== '' && value != null && Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
  };
  const bool = (value, fallback = false) => typeof value === 'boolean' ? value : fallback;
  const blankKeys = () => Object.fromEntries(Object.keys(hotkeyActions).map(action => [action, '']));
  const fresh = title => ({
    name: title,
    stream: { service: 'Unassigned', confirmStart: true, confirmStop: false },
    video: { base: '1920x1080', scaled: '1280x720', fps: '30', outputWidth: 1280 / 3 },
    output: { mode: 'Simple', replayEnabled: false, replaySeconds: 20 },
    audio: { sampleRate: '48 kHz', channels: 'Stereo' },
    advanced: { prefix: 'Cue Desk', recordingQuality: 'Balanced' }, camera: { type: 'Program', target: '', collection: '' }
  });
  const activeOutput = Desk => ['stream', 'record', 'replay', 'camera'].some(key => !!outputs(Desk)[key]);
  const escape = (Desk, value) => Desk.esc(value ?? '');

  function initialize(Desk) {
    const studio = fresh('Studio 02');
    const mobile = fresh('Remote Rehearsal');
    Object.assign(mobile.video, { scaled: '960x540', fps: '24', outputWidth: 320 });
    mobile.output.replayEnabled = true;
    Desk.state.profiles = { studio, remote: mobile };
    Desk.state.profileId = 'studio';
    Object.assign(Desk.state.settings, { theme: 'dark', density: 'normal', fontScale: 100, accessibility: 'default', hotkeys: blankKeys() });
    Desk.state.outputs = { stream: null, record: null, replay: null, camera: null, lastRecording: null, lastReplay: null };
    setInterval(() => {
      if (document.hidden) return;
      const now = performance.now();
      const replay = outputs(Desk).replay;
      if (replay?.recent && now - replay.recent.started > replay.window) replay.recent = null;
      refresh(Desk, now);
    }, 250);
    window.addEventListener('pagehide', () => {
      const out = outputs(Desk);
      if (out.record) {
        const session = out.record;
        out.record = null;
        releaseRecording(session);
      }
      if (out.replay) stopReplayBuffer(Desk);
    });
  }

  const outputText = ms => {
    const seconds = Math.floor(Math.max(0, ms) / 1000);
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
  };
  const recordElapsed = (session, now) => session.start ? Math.max(0, (session.stoppedAt ?? session.pausedAt ?? now) - session.start - session.pausedFor) : 0;
  const recordText = (session, now) => ({
    preparing: 'Preparing Program recording', finalizing: 'Finalizing Program recording',
    recording: `REC ${outputText(recordElapsed(session, now))}`,
    paused: `REC ${outputText(recordElapsed(session, now))} · Paused`
  })[session.phase];
  function replayText(buffer, now) {
    const segment = buffer.segment;
    if (segment?.phase === 'recording') return `REPLAY ${outputText(recordElapsed(segment, now))}`;
    return segment?.phase === 'finalizing' ? 'Finalizing replay clip' : 'Preparing Replay Buffer';
  }

  function refresh(Desk, now = performance.now()) {
    const out = outputs(Desk);
    const text = [];
    if (out.stream?.phase === 'running') text.push(`REHEARSAL STREAM ${outputText(now - out.stream.start)}`);
    else if (out.stream) text.push(`${out.stream.phase === 'starting' ? 'Preparing' : 'Stopping'} rehearsal stream`);
    else text.push('Offline');
    if (out.record) text.push(recordText(out.record, now));
    if (out.replay) text.push(replayText(out.replay, now));
    if (out.camera) text.push('CAMERA PREVIEW');
    const status = Desk.$('output-status');
    const shown = text.join('  |  ');
    if (status.textContent !== shown) status.textContent = shown;
    const stats = Desk.$('operations-stats');
    if (Desk.$('dialog').open && stats) paintStats(Desk, stats, now);
  }

  function render(Desk) {
    if (!config(Desk)) return;
    const { settings } = Desk.state;
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.density = settings.density;
    root.dataset.accessibility = settings.accessibility;
    root.style.setProperty('--ui-font-scale', String(settings.fontScale / 100));
    const out = outputs(Desk);
    const setButton = (id, title, pressed, disabled = false) => {
      const button = Desk.$(id);
      button.textContent = title;
      button.setAttribute('aria-pressed', String(!!pressed));
      button.disabled = disabled;
    };
    const streamLabel = { starting: 'Cancel Stream Rehearsal', running: 'Stop Stream Rehearsal', stopping: 'Stopping Rehearsal…' };
    setButton('stream', out.stream ? streamLabel[out.stream.phase] : 'Start Streaming', out.stream, out.stream?.phase === 'stopping');
    Desk.$('stream').title = 'Local rehearsal only. No network connection.';
    const phase = out.record?.phase;
    const recordingLabel = { preparing: 'Cancel Recording Setup', recording: 'Stop Recording', paused: 'Stop Recording', finalizing: 'Finalizing Recording…' };
    setButton('record', recordingLabel[phase] ?? 'Start Recording', out.record, phase === 'finalizing');
    Desk.$('record').title = 'Record the local Program picture and audio mix.';
    setButton('record-pause', phase === 'paused' ? 'Resume' : 'Pause', phase === 'paused');
    Desk.$('record-pause').hidden = phase !== 'recording' && phase !== 'paused';
    setButton('replay', out.replay ? 'Stop Replay Buffer' : 'Start Replay Buffer', out.replay);
    Desk.$('replay').hidden = !config(Desk).output.replayEnabled && !out.replay;
    Desk.$('save-replay').hidden = !out.replay;
    Desk.$('save-replay').disabled = !out.replay?.segment || out.replay.segment.phase === 'preparing' || out.replay.save;
    setButton('camera', out.camera ? 'Stop Virtual Camera' : 'Start Virtual Camera', out.camera);
    Desk.$('camera').title = 'In-app preview only. No system camera is registered.';
    const view = Desk.$('camera-review-picture');
    if (Desk.$('dialog').open && view) paintCamera(Desk, view);
    refresh(Desk);
  }

  function dialogError(Desk, message) {
    const body = Desk.$('dialog-content').querySelector('.dialog-body');
    let node = body.querySelector('.editor-error');
    if (!node) {
      node = document.createElement('p');
      node.className = 'editor-error';
      node.setAttribute('role', 'alert');
      body.append(node);
    }
    node.textContent = message;
    return false;
  }

  function profileNameTaken(Desk, title, except) {
    return Object.entries(Desk.state.profiles).some(([id, profile]) => id !== except && profile.name.toLocaleLowerCase() === title.toLocaleLowerCase());
  }
  function suggestedName(Desk, base) {
    let candidate = base, n = 1;
    while (profileNameTaken(Desk, candidate)) candidate = `${base.slice(0, 72)} ${++n}`;
    return candidate;
  }
  function switchProfile(Desk, id) {
    const profile = Desk.state.profiles[id];
    if (!profile || Desk.state.profileId === id) return;
    if (activeOutput(Desk)) return Desk.status('Stop rehearsal outputs before switching profiles.');
    Desk.state.profileId = id;
    Desk.render();
    Desk.status(`Profile: ${profile.name}. Scene collection unchanged.`);
  }
  function insertProfile(Desk, profile) {
    const id = `profile-${Date.now().toString(36)}-${++sequence}`;
    Desk.state.profiles[id] = profile;
    switchProfile(Desk, id);
  }
  function profileCommand(Desk, operation) {
    const current = config(Desk), id = Desk.state.profileId;
    if (activeOutput(Desk)) return Desk.status('Stop rehearsal outputs before changing profiles.');
    if (operation === 'remove') {
      const next = Object.keys(Desk.state.profiles).find(key => key !== id);
      if (!next) return;
      Desk.openDialog('Remove Profile', `<p>Remove “${escape(Desk, current.name)}” and its output settings? Scene collections are not affected.</p>`, () => {
        if (Desk.state.profileId !== id || activeOutput(Desk)) return dialogError(Desk, 'The active profile or output changed.');
        delete Desk.state.profiles[id];
        switchProfile(Desk, next);
        return true;
      });
      return;
    }
    const verb = { new: 'New', duplicate: 'Duplicate', rename: 'Rename' }[operation];
    const initial = operation === 'rename' ? current.name : operation === 'duplicate' ? suggestedName(Desk, current.name) : '';
    Desk.openDialog(`${verb} Profile`, `<div class="editor-fields"><label for="profile-name">Name</label><input id="profile-name" name="name" value="${escape(Desk, initial)}" maxlength="80" required></div>`, fields => {
      const title = name(fields.get('name'));
      if (!title || profileNameTaken(Desk, title, operation === 'rename' ? id : undefined)) return dialogError(Desk, 'Enter a unique profile name.');
      if (Desk.state.profileId !== id || activeOutput(Desk)) return dialogError(Desk, 'The active profile or output changed.');
      if (operation === 'rename') {
        current.name = title;
        Desk.render();
        Desk.status(`Profile renamed to ${title}.`);
      } else insertProfile(Desk, operation === 'duplicate' ? { ...structuredClone(current), name: title } : fresh(title));
      return true;
    }, { initialFocus: '#profile-name' });
    Desk.$('profile-name').select();
  }

  function logicalWidth(video) {
    return 640 * Number(video.scaled.split('x')[0]) / Number(video.base.split('x')[0]);
  }
  function safeProfile(data) {
    if (data?.format !== format || data.version !== 1 || !name(data.profile?.name)) throw new Error('Choose a Cue Desk profile JSON export. Native OBS profiles are not supported.');
    const input = data.profile, profile = fresh(name(input.name));
    const v = input.video;
    if (v) {
      profile.video.base = choose(v.base, resolutions, profile.video.base);
      profile.video.scaled = choose(v.scaled, resolutions.filter(size => Number(size.split('x')[0]) <= Number(profile.video.base.split('x')[0])), profile.video.base);
      profile.video.fps = choose(v.fps, fpsChoices, profile.video.fps);
      profile.video.outputWidth = logicalWidth(profile.video);
    }
    const s = input.stream;
    if (s) profile.stream = { service: choose(s.service, services, 'Unassigned'), confirmStart: bool(s.confirmStart, true), confirmStop: bool(s.confirmStop) };
    const o = input.output;
    if (o) profile.output = { mode: choose(o.mode, ['Simple', 'Advanced'], 'Simple'), replayEnabled: bool(o.replayEnabled), replaySeconds: clamp(o.replaySeconds, 5, 120, 20) };
    const a = input.audio;
    if (a) profile.audio = { sampleRate: choose(a.sampleRate, ['44.1 kHz', '48 kHz'], '48 kHz'), channels: choose(a.channels, ['Mono', 'Stereo'], 'Stereo') };
    const advanced = input.advanced;
    if (advanced) profile.advanced = { prefix: name(advanced.prefix) || 'Cue Desk', recordingQuality: choose(advanced.recordingQuality, Object.keys(bitrates), 'Balanced') };
    profile.camera.type = choose(input.camera?.type, ['Program', 'Preview'], 'Program');
    return profile;
  }
  function exportProfile(Desk) {
    const profile = structuredClone(config(Desk));
    if (!['Program', 'Preview'].includes(profile.camera.type)) profile.camera = { type: 'Program', target: '', collection: '' };
    const file = URL.createObjectURL(new Blob([JSON.stringify({ format, version: 1, profile }, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = file;
    anchor.download = `${profile.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'profile'}.cue-desk.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(file), 1000);
    Desk.status(`Exported ${profile.name} as Cue Desk profile JSON.`);
  }
  function importProfile(Desk) {
    if (activeOutput(Desk)) return Desk.status('Stop rehearsal outputs before importing a profile.');
    Desk.openDialog('Import Profile', '<p>Choose a Cue Desk profile JSON export. Native OBS profiles, credentials, and scenes are not imported.</p><label for="profile-file">Profile file</label> <input id="profile-file" name="file" type="file" accept="application/json,.json" required>', fields => {
      const file = fields.get('file'), control = Desk.$('profile-file');
      if (profileRead) return false;
      if (!file?.size || file.size > 128 * 1024) return dialogError(Desk, 'Choose a profile JSON smaller than 128 KB.');
      profileRead = true;
      file.text().then(text => {
        if (!control.isConnected || !Desk.$('dialog').open) return;
        const profile = safeProfile(JSON.parse(text));
        profile.name = suggestedName(Desk, profile.name);
        Desk.closeDialog();
        insertProfile(Desk, profile);
        Desk.status(`Imported profile ${profile.name}. Scene collection unchanged.`);
      }).catch(error => {
        if (control.isConnected && Desk.$('dialog').open) dialogError(Desk, error instanceof SyntaxError ? 'Invalid JSON.' : error.message);
      }).finally(() => { profileRead = false; });
      return false;
    });
  }

  function options(Desk, available, selected) {
    return (Array.isArray(available) ? available.map(value => [value, value]) : Object.entries(available))
      .map(([value, label]) => `<option value="${escape(Desk, value)}"${value === selected ? ' selected' : ''}>${escape(Desk, label)}</option>`).join('');
  }
  const group = (title, body) => `<fieldset class="settings-group"><legend>${title}</legend>${body}</fieldset>`;
  const field = (label, id, html) => `<label for="${id}">${label}</label>${html}`;
  const grid = body => `<div class="editor-fields">${body}</div>`;
  const check = (label, key, value) => `<label class="settings-check"><input type="checkbox" id="setting-${key}" name="${key}"${value ? ' checked' : ''}> ${label}</label>`;
  const select = (Desk, label, key, available, value) => field(label, `setting-${key}`, `<select id="setting-${key}" name="${key}">${options(Desk, available, value)}</select>`);
  const range = (label, key, value, min, max, unit) => field(label, `setting-${key}`, `<span><input id="setting-${key}" name="${key}" type="number" value="${value}" min="${min}" max="${max}" step="1" required> ${unit}</span>`);

  function settingsPages(Desk, profile, app) {
    const globals = Object.values(Desk.collection().sources).filter(source => source.type === 'audio' && source.global);
    const panels = {
      General: group('General', '<p>English · Windows desktop controls</p>')
        + group('Multiview', grid(select(Desk, 'Multiview Layout', 'layout', layouts, app.layout))
          + check('Click to switch scenes', 'click', app.click) + check('Double-click to transition', 'doubleClick', app.doubleClick)
          + check('Show scene names', 'labels', app.labels) + check('Draw safe areas', 'safe', app.safe)),
      Appearance: group('Appearance', grid(select(Desk, 'Theme', 'theme', { dark: 'Dark', light: 'Light', system: 'System' }, app.theme)
        + select(Desk, 'Density', 'density', { compact: 'Compact', normal: 'Normal', comfortable: 'Comfortable' }, app.density)
        + range('Font Scale', 'fontScale', app.fontScale, 85, 125, '%'))),
      Stream: group('Stream', grid(select(Desk, 'Service (rehearsal)', 'service', services, profile.stream.service))
        + '<p>This label is used in the local readiness confirmation. There is no account sign-in, stream key, server connection, or transmitted output.</p>')
        + group('Confirmation', check('Confirm before starting a stream rehearsal', 'confirmStart', profile.stream.confirmStart)
          + check('Confirm before stopping a stream rehearsal', 'confirmStop', profile.stream.confirmStop)),
      Output: group('Output', grid(select(Desk, 'Output Mode', 'mode', ['Simple', 'Advanced'], profile.output.mode))
        + '<p id="output-mode-note"></p>')
        + group('Recording', '<p>Records the local Program picture and audio mix using the browser encoder. Download the result after stopping.</p>')
        + group('Replay Buffer', '<p>Retains recent Program video and audio as separate clips. Save Replay finishes the current clip; it does not join clips across a rotation.</p>' + check('Enable Replay Buffer', 'replayEnabled', profile.output.replayEnabled) + grid(range('Maximum Replay Time', 'replaySeconds', profile.output.replaySeconds, 5, 120, 's'))),
      Audio: group('General', grid(select(Desk, 'Sample Rate', 'sampleRate', ['44.1 kHz', '48 kHz'], profile.audio.sampleRate)
        + select(Desk, 'Channels', 'channels', ['Mono', 'Stereo'], profile.audio.channels))
        + '<p>These settings describe the profile. The browser sets the actual sample rate of the generated Program mix.</p>')
        + group('Global Audio Devices', `<p>${escape(Desk, Desk.collection().name)} · Scene Collection</p>${globals.length ? `<ul class="global-audio-settings">${globals.map(source => `<li>${escape(Desk, source.name)} <span>${source.enabled === false ? 'Disabled' : 'Generated audio'}</span></li>`).join('')}</ul>` : '<p>No Global Audio sources in this scene collection.</p>'}<p>Use the Audio Mixer for source gain and mute. Changing profiles does not change these inputs.</p>`),
      Video: group('Video', grid(select(Desk, 'Base (Canvas) Resolution', 'base', resolutions, profile.video.base)
        + select(Desk, 'Output (Scaled) Resolution', 'scaled', resolutions, profile.video.scaled)
        + select(Desk, 'Common FPS Values', 'fps', fpsChoices, profile.video.fps))
        + '<p>Output resolution affects Preview’s Output zoom and the next local recording. FPS sets the next recording’s capture target. The rehearsal uses one 16:9 logical canvas.</p>'),
      Hotkeys: group('Hotkeys', '<p>Focus a field and press a key or chord. Backspace clears it. Browser and app shortcuts already in use cannot be reassigned here.</p>'
        + grid(Object.entries(hotkeyActions).map(([key, label]) => field(label, `key-${key}`, `<input id="key-${key}" name="hotkey-${key}" class="hotkey-field" readonly value="${escape(Desk, app.hotkeys[key])}" placeholder="Not set">`)).join(''))),
      Accessibility: group('Color Overrides', grid(select(Desk, 'Preset', 'accessibility', { default: 'Default', contrast: 'High Contrast' }, app.accessibility))
        + '<p>Preview, Program and Audio Mixer keep text and shape cues alongside color.</p>'),
      Advanced: group('Recording', grid(field('Recording Name Prefix', 'setting-prefix', `<input id="setting-prefix" name="prefix" value="${escape(Desk, profile.advanced.prefix)}" maxlength="80" required>`)
        + select(Desk, 'Video Quality', 'recordingQuality', Object.keys(bitrates), profile.advanced.recordingQuality))
        + '<p>Advanced Output Mode uses this video quality for the next recording. Codec selection depends on the browser.</p>')
    };
    return `<div class="operations-settings"><nav class="settings-tabs" role="tablist" aria-label="Settings categories" aria-orientation="vertical">${tabs.map((tab, index) => `<button type="button" id="tab-${tab.toLowerCase()}" role="tab" aria-controls="settings-page-${tab.toLowerCase()}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${tab}</button>`).join('')}</nav><div class="settings-pages">${tabs.map((tab, index) => `<section class="settings-page" id="settings-page-${tab.toLowerCase()}" role="tabpanel" aria-labelledby="tab-${tab.toLowerCase()}"${index ? ' hidden' : ''}>${panels[tab]}</section>`).join('')}</div></div>`;
  }

  function hotkey(event) {
    if (['Alt','Control','Meta','Shift','Tab','Escape','Backspace','Delete'].includes(event.key)) return '';
    const root = event.key === ' ' ? 'Space' : event.key.length === 1 ? event.key.toUpperCase() : event.key;
    if (!/^(?:[A-Z0-9]|F[1-9]|F1[0-2]|Space)$/.test(root)) return '';
    if (!event.altKey && !event.ctrlKey && !event.metaKey && !/^F\d/.test(root)) return '';
    return [event.ctrlKey && 'Ctrl', event.metaKey && 'Meta', event.altKey && 'Alt', event.shiftKey && 'Shift', root].filter(Boolean).join('+');
  }
  const reserved = /^(?:(?:Ctrl|Meta)\+(?:A|C|D|E|F|L|N|O|P|Q|R|S|T|V|W|Y|Z|Shift\+Z|Shift\+M)|Alt\+M|F[1-9]|F1[0-2])$/;

  function openSettings(Desk, initial = 'General') {
    const profile = config(Desk), profileId = Desk.state.profileId;
    const app = Desk.state.settings;
    const box = Desk.openDialog('Settings', settingsPages(Desk, profile, app), data => save(data), {
      footerHTML: '<button type="button" id="settings-apply" disabled>Apply</button>'
    });
    const form = box.querySelector('form');
    const tabButtons = [...box.querySelectorAll('[role="tab"]')];
    const apply = Desk.$('settings-apply');
    const dirty = () => { apply.disabled = false; };
    let tabIndex = 0;
    function show(index, focus = false) {
      tabIndex = index;
      tabButtons.forEach((button, position) => {
        const active = index === position;
        button.setAttribute('aria-selected', String(active));
        button.tabIndex = active ? 0 : -1;
        Desk.$(button.getAttribute('aria-controls')).hidden = !active;
      });
      if (focus) tabButtons[index].focus();
    }
    function syncOutput() {
      const advanced = Desk.$('setting-mode').value === 'Advanced';
      Desk.$('output-mode-note').textContent = advanced ? 'Advanced uses Video Quality from Advanced settings.' : 'Simple uses balanced video quality. Replay remains separate.';
      Desk.$('setting-replaySeconds').disabled = !Desk.$('setting-replayEnabled').checked;
      if (outputs(Desk).replay) Desk.$('setting-replayEnabled').disabled = Desk.$('setting-replaySeconds').disabled = true;
      const maximum = Number(Desk.$('setting-base').value.split('x')[0]);
      const field = Desk.$('setting-scaled');
      for (const entry of field.options) entry.disabled = Number(entry.value.split('x')[0]) > maximum;
      if (field.selectedOptions[0]?.disabled) field.value = Desk.$('setting-base').value;
    }
    function save(data) {
      if (Desk.state.profileId !== profileId) return dialogError(Desk, 'The active profile changed. Close Settings and reopen it.');
      const keys = Object.fromEntries(Object.keys(hotkeyActions).map(key => [key, data.get(`hotkey-${key}`)]));
      const used = Object.values(keys).filter(Boolean);
      if (new Set(used).size !== used.length) {
        show(tabs.indexOf('Hotkeys'));
        return dialogError(Desk, 'One chord can trigger only one action. Assign a different hotkey.');
      }
      for (const key of ['click','doubleClick','labels','safe']) app[key] = data.has(key);
      Object.assign(app, { layout: data.get('layout'), theme: data.get('theme'), density: data.get('density'), fontScale: Number(data.get('fontScale')), accessibility: data.get('accessibility'), hotkeys: keys });
      Object.assign(profile.stream, { service: data.get('service'), confirmStart: data.has('confirmStart'), confirmStop: data.has('confirmStop') });
      Object.assign(profile.output, { mode: data.get('mode'), replayEnabled: outputs(Desk).replay ? profile.output.replayEnabled : data.has('replayEnabled'), replaySeconds: Number(data.get('replaySeconds') ?? profile.output.replaySeconds) });
      Object.assign(profile.audio, { sampleRate: data.get('sampleRate'), channels: data.get('channels') });
      Object.assign(profile.video, { base: data.get('base'), scaled: data.get('scaled'), fps: data.get('fps') });
      profile.video.outputWidth = logicalWidth(profile.video);
      Object.assign(profile.advanced, { prefix: name(data.get('prefix')) || 'Cue Desk', recordingQuality: data.get('recordingQuality') });
      form.querySelector('.editor-error')?.remove();
      apply.disabled = true;
      Desk.render();
      Desk.status(`Settings applied to ${profile.name}.`);
      return true;
    }
    tabButtons.forEach((button, index) => button.addEventListener('click', () => show(index)));
    box.querySelector('.settings-tabs').addEventListener('keydown', event => {
      const offset = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (offset === undefined && !['Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      show(event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (tabIndex + offset + tabs.length) % tabs.length, true);
    });
    form.addEventListener('invalid', event => {
      const panel = event.target.closest('[role="tabpanel"]');
      if (panel?.hidden) show(tabButtons.findIndex(button => button.getAttribute('aria-controls') === panel.id));
    }, true);
    form.addEventListener('input', dirty);
    form.addEventListener('change', syncOutput);
    form.querySelectorAll('.hotkey-field').forEach(input => input.addEventListener('keydown', event => {
      if (event.key === 'Tab' || event.key === 'Escape') return;
      event.preventDefault(); event.stopPropagation();
      if (event.key === 'Backspace' || event.key === 'Delete') { input.value = ''; dirty(); return; }
      const chord = hotkey(event);
      if (!chord) return;
      if (reserved.test(chord)) { dialogError(Desk, `${chord} is already reserved.`); return; }
      input.value = chord;
      form.querySelector('.editor-error')?.remove();
      dirty();
    }));
    apply.addEventListener('click', () => { if (form.reportValidity()) save(new FormData(form)); });
    syncOutput();
    show(Math.max(0, tabs.indexOf(initial)), true);
  }

  function autoWizard(Desk) {
    if (activeOutput(Desk)) return Desk.status('Stop rehearsal outputs before running Auto-Configuration.');
    const profile = config(Desk), profileId = Desk.state.profileId;
    const plan = { usage: 'Recording', base: profile.video.base, fps: profile.video.fps };
    let step = 0;
    const steps = ['Usage Information', 'Video Settings', 'Final Results'];
    Desk.openDialog('Auto-Configuration Wizard', '<div id="operations-wizard" class="operations-wizard"></div>', fields => {
      if (step === 0) plan.usage = fields.get('usage');
      if (step === 1) { plan.base = fields.get('base'); plan.fps = fields.get('fps'); }
      if (step < 2) { step++; show(); return false; }
      if (Desk.state.profileId !== profileId || activeOutput(Desk)) return dialogError(Desk, 'The original profile or output state changed.');
      const result = recommendation();
      profile.video = { base: plan.base, scaled: result.scaled, fps: result.fps, outputWidth: logicalWidth({ base: plan.base, scaled: result.scaled }) };
      if (plan.usage === 'Recording') profile.output.replayEnabled = true;
      if (plan.usage === 'Virtual Camera') profile.camera = { type: 'Program', target: '', collection: '' };
      Desk.render(); Desk.status(`Applied ${plan.usage.toLowerCase()} rehearsal settings to ${profile.name}.`);
      return true;
    }, { submitLabel: 'Next', footerHTML: '<button type="button" id="wizard-back">Back</button>' });
    const root = Desk.$('operations-wizard'), back = Desk.$('wizard-back');
    const next = Desk.$('dialog-content').querySelector('[type="submit"]');
    function recommendation() {
      const baseIndex = resolutions.indexOf(plan.base);
      const limit = plan.usage === 'Recording' ? baseIndex : Math.max(1, baseIndex);
      return { scaled: resolutions[limit], fps: plan.usage === 'Virtual Camera' && Number(plan.fps) > 30 ? '30' : plan.fps };
    }
    function show() {
      const heading = `<ol class="wizard-steps">${steps.map((title, i) => `<li${step === i ? ' aria-current="step"' : ''}>${title}</li>`).join('')}</ol><h3>${steps[step]}</h3>`;
      let body;
      if (step === 0) {
        const intent = { Streaming: 'Optimize for streaming, recording is secondary', Recording: 'Optimize just for recording', 'Virtual Camera': 'I will only be using the virtual camera' };
        body = `<p>Choose the intended use for this profile.</p>${videoModes.map(mode => `<label class="settings-check"><input type="radio" name="usage" value="${mode}"${mode === plan.usage ? ' checked' : ''}> ${intent[mode]}</label>`).join('')}`;
      } else if (step === 1) {
        body = grid(select(Desk, 'Base (Canvas) Resolution', 'base', resolutions, plan.base) + select(Desk, 'FPS', 'fps', fpsChoices, plan.fps));
      } else {
        const outcome = recommendation();
        body = `<p>A local preset based on your choices. No bandwidth, encoder, or device test was run.</p><dl><dt>Usage</dt><dd>${plan.usage}</dd><dt>Canvas</dt><dd>${plan.base}</dd><dt>Output</dt><dd>${outcome.scaled}</dd><dt>FPS</dt><dd>${outcome.fps}</dd>${plan.usage === 'Recording' ? '<dt>Replay Buffer</dt><dd>Enabled</dd>' : ''}</dl>`;
      }
      root.innerHTML = `${heading}<div class="wizard-page">${body}</div>`;
      back.disabled = step === 0;
      next.textContent = step === 2 ? 'Apply Settings' : 'Next';
      (root.querySelector(':checked,select') || next).focus();
    }
    back.addEventListener('click', () => {
      if (step === 1) { plan.base = Desk.$('setting-base').value; plan.fps = Desk.$('setting-fps').value; }
      if (step > 0) { step--; show(); }
    });
    show();
  }

  function stream(Desk) {
    const out = outputs(Desk), current = out.stream;
    const policy = config(Desk).stream;
    if (current?.phase === 'stopping') return;
    if (current?.phase === 'starting') {
      clearTimeout(current.timer);
      out.stream = null;
      Desk.render(); Desk.status('Stream rehearsal canceled. No connection was made.');
      return;
    }
    const stop = () => {
      if (out.stream !== current) return;
      current.phase = 'stopping'; Desk.render();
      current.timer = setTimeout(() => {
        if (out.stream !== current) return;
        out.stream = null;
        Desk.render(); Desk.status('Stream rehearsal stopped. No data was sent.');
      }, 350);
    };
    const start = () => {
      if (out.stream) return;
      const session = out.stream = { phase: 'starting', start: performance.now() };
      Desk.render(); Desk.status('Preparing local stream rehearsal. No server connection.');
      session.timer = setTimeout(() => {
        if (out.stream !== session) return;
        session.phase = 'running'; session.start = performance.now();
        Desk.render(); Desk.status('Local stream rehearsal running. No data is being sent.');
      }, 650);
    };
    if (current && policy.confirmStop) Desk.openDialog('Stop Stream Rehearsal?', '<p>Stop the local rehearsal timer. There is no connected stream.</p>', () => { stop(); return true; }, { submitLabel: 'Stop' });
    else if (current) stop();
    else if (policy.confirmStart) Desk.openDialog('Start Streaming', `<p>Service: ${escape(Desk, policy.service)}</p><p>This starts only a local rehearsal timer. Cue Desk cannot connect to a service or transmit Program.</p>`, () => { start(); return true; }, { submitLabel: 'Start Local Rehearsal' });
    else start();
  }

  function releaseCapture(session) {
    session.inputs?.abort();
    for (const track of session.stream?.getTracks() ?? []) track.stop();
    session.canvas?.close();
    session.audio?.close();
    session.canvas = session.audio = session.stream = null;
  }

  function releaseRecording(session) {
    clearTimeout(session.deadline);
    clearTimeout(session.rotation);
    session.abort.abort();
    try {
      if (session.encoder && session.encoder.state !== 'inactive') session.encoder.stop();
    } catch { /* An encoder can shut down before its error callback. */ }
    releaseCapture(session);
    session.chunks.length = 0;
  }

  function failSegment(session, message) {
    if (session.abort.signal.aborted) return;
    releaseRecording(session);
    session.finish(null, message);
  }

  async function audioLease(Desk) {
    if (typeof MediaRecorder !== 'function' || typeof MediaRecorder.isTypeSupported !== 'function' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
      throw new Error('This browser cannot record a canvas with Program audio.');
    }
    return Desk.openProgramAudio();
  }

  function captureSettings(Desk) {
    const settings = config(Desk);
    const [width, height] = settings.video.scaled.split('x').map(Number);
    const quality = settings.output.mode === 'Advanced' ? settings.advanced.recordingQuality : 'Balanced';
    return { canvas: { width, height, fps: Number(settings.video.fps) }, bitrate: bitrates[quality], prefix: settings.advanced.prefix };
  }

  function newSegment(settings, start, finish) {
    return { phase: 'preparing', settings, chunks: [], bytes: 0, pausedFor: 0, abort: new AbortController(), startCapture: start, finish };
  }

  async function startSegment(Desk, session, pendingAudio) {
    session.deadline = setTimeout(() => failSegment(session, 'Could not start the media encoder.'), 8000);
    try {
      const audio = await pendingAudio;
      if (session.abort.signal.aborted) { audio.close(); return; }
      session.audio = audio;
      const feed = await Desk.openProgramCanvas(session.settings.canvas);
      if (session.abort.signal.aborted) { feed.close(); return; }
      session.canvas = feed;
      session.inputs = new AbortController();
      const inputOptions = { signal: session.inputs.signal };
      feed.canvas.addEventListener('error', event => failSegment(session, event.message || 'Could not render Program for capture.'), inputOptions);
      session.stream = feed.canvas.captureStream(session.settings.canvas.fps);
      const [video] = session.stream.getVideoTracks();
      if (video?.readyState !== 'live' || audio.track.kind !== 'audio' || audio.track.readyState !== 'live') throw new Error('Both Program picture and audio tracks must be live.');
      session.stream.addTrack(audio.track);
      for (const track of session.stream.getTracks()) track.addEventListener('ended', () => failSegment(session, 'A Program track ended unexpectedly.'), inputOptions);
      const playable = document.createElement('video');
      for (const mimeType of recordingTypes) {
        if (!MediaRecorder.isTypeSupported(mimeType) || !playable.canPlayType(mimeType)) continue;
        try {
          session.encoder = new MediaRecorder(session.stream, { mimeType, videoBitsPerSecond: session.settings.bitrate });
          break;
        } catch { /* An advertised codec can refuse this size or rate. */ }
      }
      if (!session.encoder) throw new Error('No shared recording and playback codec is available for Program video and audio.');
      const recorder = session.encoder, options = { signal: session.abort.signal };
      recorder.addEventListener('error', () => failSegment(session, 'The browser could not encode Program picture and audio.'), options);
      recorder.addEventListener('start', () => {
        clearTimeout(session.deadline);
        session.start = performance.now();
        session.phase = 'recording';
        session.startCapture();
      }, options);
      recorder.addEventListener('dataavailable', event => {
        if (!event.data.size) return;
        session.chunks.push(event.data);
        session.bytes += event.data.size;
        if (session.bytes >= MAX_MEDIA_BYTES) sealSegment(session);
      }, options);
      recorder.addEventListener('stop', () => void finishSegment(session), options);
      recorder.start(1000);
    } catch (error) { failSegment(session, error.message); }
  }

  function sealSegment(session) {
    if (session.phase === 'finalizing') return;
    session.stoppedAt = session.pausedAt ?? performance.now();
    session.phase = 'finalizing';
    clearTimeout(session.rotation);
    session.deadline = setTimeout(() => failSegment(session, 'The media encoder did not finish.'), 8000);
    try { session.encoder.stop(); }
    catch { failSegment(session, 'The media encoder could not stop cleanly.'); }
  }

  function previousOutcome(previous) {
    return previous ? 'The last valid result was kept.' : 'No new file was created.';
  }

  function completeReview(Desk, type, result, detail) {
    const out = outputs(Desk);
    out[type === 'Replay' ? 'lastReplay' : 'lastRecording'] = result;
    Desk.status(detail);
    if (localReviewAvailable && Desk.state.workspace === 'studio' && !document.querySelector('dialog[open]')) openRecording(Desk, result, type);
  }

  function record(Desk) {
    const out = outputs(Desk), current = out.record;
    if (current?.phase === 'preparing') {
      out.record = null;
      releaseRecording(current);
      Desk.render(); Desk.status('Recording setup canceled.');
      return;
    }
    if (current) {
      if (current.phase === 'finalizing') return;
      sealSegment(current);
      if (out.record === current) { Desk.render(); Desk.status('Finalizing local Program recording.'); }
      return;
    }
    const audio = audioLease(Desk);
    const settings = captureSettings(Desk);
    const session = out.record = newSegment(settings, () => {
      Desk.render(); Desk.status('Recording local Program picture and audio.');
    }, (result, reason) => {
      if (out.record !== session) return;
      out.record = null;
      if (result) completeReview(Desk, 'Recording', result, 'Local Program recording ready in File → Show Recording Review.');
      else Desk.status(`Recording failed: ${reason} ${previousOutcome(out.lastRecording)}`);
      Desk.render();
    });
    Desk.render(); Desk.status('Preparing local Program picture and audio.');
    void startSegment(Desk, session, audio);
  }

  function pauseRecord(Desk) {
    const session = outputs(Desk).record;
    if (!session || !['recording', 'paused'].includes(session.phase)) return;
    const now = performance.now();
    try {
      if (session.phase === 'recording') {
        session.encoder.pause();
        session.phase = 'paused';
        session.pausedAt = now;
        Desk.status('Recording paused.');
      } else {
        session.encoder.resume();
        session.pausedFor += now - session.pausedAt;
        session.pausedAt = null;
        session.phase = 'recording';
        Desk.status('Recording resumed.');
      }
      Desk.render();
    } catch { failSegment(session, 'The browser could not pause or resume recording.'); }
  }

  function mediaDuration(duration, elapsed) {
    // Allow encoder startup and the final frame without accepting an unrelated container timebase.
    const allowance = Math.max(1, elapsed * 0.02);
    return Number.isFinite(duration) && duration > 0 && Math.abs(duration - elapsed) <= allowance ? duration : null;
  }

  function inspectVideo(blob, elapsed, signal) {
    return new Promise(resolve => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(blob);
      let timer, finished = false;
      function done(result) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
        resolve(result);
      }
      const abort = () => done(null);
      function inspect() {
        if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) return;
        if (video.audioTracks && video.audioTracks.length === 0) return abort();
        const duration = mediaDuration(video.duration, elapsed);
        if (duration !== null) done(duration);
      }
      signal.addEventListener('abort', abort, { once: true });
      video.addEventListener('error', abort);
      video.addEventListener('loadeddata', inspect);
      video.addEventListener('durationchange', inspect);
      timer = setTimeout(abort, 3500);
      video.preload = 'auto';
      video.muted = true;
      video.src = url;
    });
  }

  async function finishSegment(session) {
    if (session.phase !== 'finalizing') return failSegment(session, 'Capture ended unexpectedly.');
    const type = session.encoder.mimeType || session.chunks.find(chunk => chunk.type)?.type;
    const extension = { 'video/mp4': 'mp4', 'video/webm': 'webm' }[type?.toLowerCase().split(';')[0]];
    if (!extension || !session.bytes) return failSegment(session, 'The browser did not produce supported media data.');
    if (session.bytes > MAX_MEDIA_BYTES) return failSegment(session, 'The clip exceeded the local memory limit.');
    const blob = new Blob(session.chunks, { type });
    session.chunks.length = 0;
    const elapsed = recordElapsed(session, performance.now()) / 1000;
    releaseCapture(session);
    const duration = await inspectVideo(blob, elapsed, session.abort.signal);
    if (session.abort.signal.aborted) return;
    if (duration === null) return failSegment(session, 'Could not verify a reliable playback range for this encoder’s video.');
    releaseRecording(session);
    const prefix = session.settings.prefix.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    session.finish({ blob, elapsed, duration, prefix, timestamp, extension, started: session.start });
  }

  function setLocalReviewAvailable(available) {
    if (localReviewAvailable === available) return;
    localReviewAvailable = available;
    updateLocalReview?.();
  }

  function openRecording(Desk, review, type = 'Recording') {
    if (!review) return;
    const filename = `${review.prefix}${type === 'Replay' ? ' Replay' : ''} ${review.timestamp}.${review.extension}`;
    const detail = type === 'Replay' ? `<p>${review.previous ? 'Previous completed clip. ' : ''}Captured in one segment starting at ${escape(Desk, new Date(performance.timeOrigin + review.started).toLocaleTimeString())}. Clips are not joined across a rotation.</p>` : '';
    Desk.openDialog(`${type} Review`, `<section class="output-player" aria-label="Program ${type.toLowerCase()} review"><video id="recording-video" playsinline preload="auto" aria-label="Program picture and audio"></video><div class="output-transport"><label for="recording-position">Seek</label> <input type="range" id="recording-position" min="0" max="${review.duration}" step="any" value="0" disabled></div><p id="recording-time"></p><p>Local Program picture and audio mix.</p>${detail}<a id="recording-download" download="${escape(Desk, filename)}" hidden>Download ${escape(Desk, filename)}</a></section>`, null);
    const dialog = Desk.$('dialog'), video = Desk.$('recording-video'), seek = Desk.$('recording-position'), time = Desk.$('recording-time'), download = Desk.$('recording-download');
    const url = URL.createObjectURL(review.blob);
    download.href = url;
    let savedMute;
    function blockPlayback() {
      if (localReviewAvailable) return;
      if (savedMute === undefined) savedMute = video.muted;
      if (!video.muted) video.muted = true;
      if (!video.paused) video.pause();
    }
    function syncAvailability() {
      if (!localReviewAvailable) blockPlayback();
      else if (savedMute !== undefined) {
        video.pause();
        video.muted = savedMute;
        savedMute = undefined;
      }
      update();
    }
    updateLocalReview = syncAvailability;
    const cleanup = () => {
      window.removeEventListener('pagehide', cleanup);
      dialog.removeEventListener('close', cleanup);
      if (updateLocalReview === syncAvailability) updateLocalReview = null;
      video.removeEventListener('play', blockPlayback);
      video.removeEventListener('volumechange', blockPlayback);
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };
    window.addEventListener('pagehide', cleanup, { once: true });
    dialog.addEventListener('close', cleanup, { once: true });
    function update() {
      const duration = mediaDuration(video.duration, review.elapsed);
      const ready = video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
      const valid = ready && duration !== null;
      video.controls = valid && localReviewAvailable;
      seek.disabled = !valid || !localReviewAvailable;
      download.hidden = !valid;
      if (!valid) {
        if (!video.paused) video.pause();
        time.textContent = ready ? 'Could not verify a reliable playback range for this encoder’s video.' : 'Loading video…';
        return;
      }
      const position = Math.min(video.currentTime, duration);
      seek.max = duration;
      seek.value = position;
      time.textContent = `${outputText(position * 1000)} / ${outputText(duration * 1000)}`;
      seek.setAttribute('aria-valuetext', `${outputText(position * 1000)} of ${outputText(duration * 1000)}`);
    }
    seek.addEventListener('input', () => {
      if (!localReviewAvailable) return;
      const target = Number(seek.value);
      try { video.currentTime = target; }
      catch { time.textContent = 'The browser cannot seek to that position.'; }
    });
    for (const type of ['loadeddata', 'durationchange', 'timeupdate', 'seeked', 'ended']) video.addEventListener(type, update);
    video.addEventListener('error', () => {
      video.controls = false;
      seek.disabled = download.hidden = true;
      time.textContent = 'This browser could not play the video.';
    });
    video.addEventListener('play', blockPlayback);
    video.addEventListener('volumechange', blockPlayback);
    video.src = url;
    syncAvailability();
  }
  function stopReplayBuffer(Desk) {
    const out = outputs(Desk), buffer = out.replay;
    out.replay = null;
    if (buffer.segment) releaseRecording(buffer.segment);
    buffer.audio?.close();
  }

  function beginReplaySegment(Desk, buffer, pendingAudio) {
    const out = outputs(Desk);
    const segment = buffer.segment = newSegment(buffer.settings, () => {
      segment.rotation = setTimeout(() => {
        sealSegment(segment);
        Desk.render();
      }, buffer.window / 2);
      Desk.render();
      if (!buffer.armed) {
        buffer.armed = true;
        Desk.status('Replay Buffer is capturing Program picture and audio.');
      }
    }, (result, reason) => {
      if (out.replay !== buffer) return;
      const saved = buffer.save;
      const now = performance.now();
      const recent = clip => clip && now - clip.started <= buffer.window;
      if (result && !recent(result)) { result = null; reason = 'The clip is outside the configured replay window.'; }
      const previous = recent(buffer.recent) ? buffer.recent : null;
      if (saved && (result || previous)) {
        completeReview(Desk, 'Replay', result || { ...previous, previous: true }, result ?
          'Saved current Program clip in File → Show Replay Review.' : 'The current clip could not be saved. The previous completed clip is available in Show Replay Review.');
      } else if (saved) Desk.status(`Replay was not saved: ${reason} ${previousOutcome(out.lastReplay)}`);
      if (!result && !saved) {
        stopReplayBuffer(Desk);
        Desk.render();
        Desk.status(`Replay Buffer stopped: ${reason} ${previousOutcome(out.lastReplay)}`);
        return;
      }
      buffer.recent = result || previous;
      buffer.save = false;
      beginReplaySegment(Desk, buffer);
    });
    const audio = (async () => {
      if (pendingAudio) {
        const lease = await pendingAudio;
        if (out.replay !== buffer) { lease.close(); throw new Error('Replay setup canceled.'); }
        buffer.audio = lease;
      }
      const track = buffer.audio.track.clone();
      return { track, close: () => track.stop() };
    })();
    Desk.render();
    void startSegment(Desk, segment, audio);
  }

  function toggleReplay(Desk) {
    const out = outputs(Desk);
    if (out.replay) {
      stopReplayBuffer(Desk);
      Desk.render(); Desk.status('Replay Buffer stopped. Previously saved clips remain available.');
    } else if (config(Desk).output.replayEnabled) {
      const audio = audioLease(Desk);
      const buffer = out.replay = { settings: captureSettings(Desk), window: config(Desk).output.replaySeconds * 1000 };
      Desk.status('Preparing Replay Buffer.');
      beginReplaySegment(Desk, buffer, audio);
    }
  }

  function saveReplay(Desk) {
    const buffer = outputs(Desk).replay;
    if (!buffer || buffer.save || buffer.segment.phase === 'preparing') return;
    const now = performance.now();
    if (buffer.segment.phase === 'recording' && recordElapsed(buffer.segment, now) < MIN_REPLAY_MS) {
      if (buffer.recent && now - buffer.recent.started <= buffer.window) {
        completeReview(Desk, 'Replay', { ...buffer.recent, previous: true }, 'Saved the previous completed Program clip. The current clip is still collecting.');
        Desk.render();
      } else Desk.status('The current replay clip is too short. Let it capture more Program and try Save Replay again.');
      return;
    }
    buffer.save = true;
    sealSegment(buffer.segment);
    Desk.render();
  }

  function cameraChoices(Desk, type) {
    const graph = Desk.collection();
    if (type === 'Scene') return Object.fromEntries(graph.scenes.map(scene => [scene.id, scene.name]));
    if (type === 'Source') return Object.fromEntries(Object.values(graph.sources).filter(source => source.type !== 'audio').map(source => [source.id, source.name]));
    return {};
  }
  function cameraView(Desk, setting) {
    if (setting.type === 'Program') return Desk.programView();
    if (setting.type === 'Preview') return { name: Desk.scene()?.name ?? 'Preview', layers: Desk.snapshot() };
    const graph = Desk.collection();
    if (setting.collection !== Desk.state.collectionId) return null;
    if (setting.type === 'Scene') {
      const scene = graph.scenes.find(node => node.id === setting.target);
      return scene ? { name: scene.name, layers: Desk.snapshot(scene.id) } : null;
    }
    const source = graph.sources[setting.target];
    if (!source || source.type === 'audio') return null;
    const layer = { ...source, source: source.id, x: 0, y: 0, w: 640, h: 360, visible: true };
    if (source.type === 'scene') layer.layers = graph.scenes.some(scene => scene.id === source.target) ? Desk.snapshot(source.target) : [];
    return { name: source.name, layers: [layer] };
  }
  function cameraConfig(Desk) {
    const profile = config(Desk), prior = profile.camera;
    const active = !!outputs(Desk).camera;
    Desk.openDialog('Virtual Camera', `<div class="editor-fields">${select(Desk, 'Output Type', 'cameraType', cameraModes, prior.type)}<label id="camera-target-label" for="camera-target">Output Selection</label><select id="camera-target" name="cameraTarget"></select></div><p>Preview is available only inside Cue Desk. A system camera is not installed or registered.</p>${active ? '<p>Changes take effect in the open local camera preview.</p>' : ''}`, fields => {
      const type = fields.get('cameraType'), target = fields.get('cameraTarget') ?? '';
      if ((type === 'Scene' || type === 'Source') && !Object.hasOwn(cameraChoices(Desk, type), target)) return dialogError(Desk, 'Choose a scene or visual source.');
      profile.camera = { type, target, collection: Desk.state.collectionId };
      if (outputs(Desk).camera) outputs(Desk).camera.setting = { ...profile.camera };
      Desk.render(); Desk.status(`Virtual Camera preview source: ${type}.`);
      return true;
    });
    const type = Desk.$('setting-cameraType'), target = Desk.$('camera-target');
    function update() {
      const needsTarget = ['Scene','Source'].includes(type.value);
      target.disabled = !needsTarget; target.hidden = !needsTarget; target.required = needsTarget;
      Desk.$('camera-target-label').hidden = !needsTarget;
      target.innerHTML = needsTarget ? options(Desk, cameraChoices(Desk, type.value), prior.collection === Desk.state.collectionId ? prior.target : '') : '';
    }
    type.addEventListener('change', update);
    update();
  }
  function paintCamera(Desk, node) {
    const out = outputs(Desk).camera;
    const frame = out ? cameraView(Desk, out.setting) : null;
    const html = frame ? Desk.picture(frame.layers) : '';
    if (node.innerHTML !== html) node.innerHTML = html;
    const state = frame ? `${out.setting.type}: ${frame.name}` : out ? 'The configured source no longer exists in this scene collection.' : 'Virtual Camera preview is stopped.';
    const description = Desk.$('camera-review-label');
    if (description.textContent !== state) description.textContent = state;
  }
  function openCamera(Desk) {
    Desk.openDialog('Virtual Camera Preview', '<div class="output-picture"><div class="picture" id="camera-review-picture"></div></div><p id="camera-review-label"></p><p>In-app preview only. Other apps cannot see this feed.</p>', null);
    paintCamera(Desk, Desk.$('camera-review-picture'));
  }
  function toggleCamera(Desk) {
    const out = outputs(Desk);
    if (out.camera) {
      out.camera = null;
      Desk.render(); Desk.status('Virtual Camera preview stopped.');
    } else {
      const setting = { ...config(Desk).camera };
      if (!cameraView(Desk, setting)) { Desk.status('Choose a camera source in this scene collection.'); cameraConfig(Desk); return; }
      out.camera = { setting, start: performance.now() };
      Desk.render(); Desk.status('Local Virtual Camera preview active. No system camera was registered.');
      openCamera(Desk);
    }
  }

  function paintStats(Desk, stats, now) {
    const profile = config(Desk), out = outputs(Desk);
    const values = {
      takes: Desk.state.takes,
      program: Desk.programView().name,
      profile: profile.name,
      video: `${profile.video.scaled.replace('x', ' × ')} · ${profile.video.fps} fps configured`,
      audio: `${profile.audio.sampleRate} · ${profile.audio.channels} configured`,
      stream: out.stream?.phase === 'running' ? `Local rehearsal ${outputText(now - out.stream.start)}` : 'Offline',
      recording: out.record ? recordText(out.record, now) : 'Stopped',
      replay: out.replay ? replayText(out.replay, now) : 'Stopped',
      camera: out.camera ? `${out.camera.setting.type} preview` : 'Stopped'
    };
    for (const [key, value] of Object.entries(values)) {
      const node = stats.querySelector(`[data-stat="${key}"]`);
      if (node.textContent !== String(value)) node.textContent = value;
    }
  }
  function showStats(Desk) {
    const rows = { takes: 'Completed transitions', program: 'Program', profile: 'Profile', video: 'Video', audio: 'Audio', stream: 'Stream', recording: 'Recording', replay: 'Replay Buffer', camera: 'Virtual Camera' };
    Desk.openDialog('Stats', `<dl class="operations-stats" id="operations-stats">${Object.entries(rows).map(([id, label]) => `<dt>${label}</dt><dd data-stat="${id}"></dd>`).join('')}</dl><p>Only local rehearsal values are measured. Network bitrate, dropped encoding frames and hardware utilization are not available.</p>`, null);
    paintStats(Desk, Desk.$('operations-stats'), performance.now());
  }

  function fileMenu(Desk) {
    const out = outputs(Desk);
    return [command('Show Recording Review', 'recording-review', !out.lastRecording), command('Show Replay Review', 'replay-review', !out.lastReplay), command('Show Virtual Camera Preview', 'camera-review', !out.camera), null, command('Settings…', 'settings')];
  }
  function profileMenu(Desk) {
    const active = activeOutput(Desk), pairs = Object.entries(Desk.state.profiles);
    return [command('New…', 'profile-new', active), command('Duplicate…', 'profile-duplicate', active), command('Rename…', 'profile-rename', active),
      command('Remove', 'profile-remove', active || pairs.length < 2), null,
      command('Import…', 'profile-import', active), command('Export…', 'profile-export'), null,
      ...pairs.map(([id, entry]) => command(entry.name, `profile-select:${id}`, active && id !== Desk.state.profileId, id === Desk.state.profileId))];
  }
  const toolsMenu = Desk => [command('Auto-Configuration Wizard', 'auto-configure', activeOutput(Desk)), command('Stats', 'operation-stats')];
  const helpMenu = () => [command('About Cue Desk', 'operation-about')];

  function handle(Desk, action, target) {
    if (action?.startsWith('profile-select:')) { switchProfile(Desk, action.slice(15)); return true; }
    if (['profile-new','profile-duplicate','profile-rename','profile-remove'].includes(action)) { profileCommand(Desk, action.slice(8)); return true; }
    switch (action) {
      case 'settings': openSettings(Desk, target?.dataset?.category); break;
      case 'profile-import': importProfile(Desk); break;
      case 'profile-export': exportProfile(Desk); break;
      case 'auto-configure': autoWizard(Desk); break;
      case 'operation-stats': case 'stats': showStats(Desk); break;
      case 'stream': stream(Desk); break;
      case 'record': record(Desk); break;
      case 'record-pause': pauseRecord(Desk); break;
      case 'replay': toggleReplay(Desk); break;
      case 'save-replay': saveReplay(Desk); break;
      case 'camera': toggleCamera(Desk); break;
      case 'camera-settings': cameraConfig(Desk); break;
      case 'camera-review': if (outputs(Desk).camera) openCamera(Desk); break;
      case 'recording-review': openRecording(Desk, outputs(Desk).lastRecording); break;
      case 'replay-review': openRecording(Desk, outputs(Desk).lastReplay, 'Replay'); break;
      case 'operation-about':
        Desk.openDialog('About Cue Desk', '<p>Local rehearsal study of OBS Studio 33.0.3 for Windows. Work with scene collections, studio transitions, a separate Multiview window and shared audio.</p><p>Recording and Replay capture the Program picture and generated audio mix. No device capture, native OBS profiles, network streaming, or system virtual camera. Profile and scene backups use Cue Desk JSON.</p>', null);
        break;
      default: return false;
    }
    return true;
  }

  function keydown(Desk, event) {
    if (event.repeat || document.querySelector('dialog[open]')) return false;
    const chord = hotkey(event);
    const action = chord && Object.keys(hotkeyActions).find(key => Desk.state.settings.hotkeys[key] === chord);
    if (!action) return false;
    switch (action) {
      case 'transition': if (Desk.state.studio) Desk.take(); break;
      case 'studio': if (Desk.state.workspace === 'studio') Desk.$('studio-mode').click(); break;
      case 'project': Desk.go(Desk.state.workspace === 'studio' ? 'projector' : 'studio'); break;
      case 'record': record(Desk); break;
      case 'marker': saveReplay(Desk); break;
    }
    return true;
  }

  return { initialize, render, handle, keydown, fileMenu, profileMenu, toolsMenu, helpMenu, setLocalReviewAvailable };
})();
