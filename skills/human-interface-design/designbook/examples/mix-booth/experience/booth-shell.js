(() => {
  const MB = window.MixBooth;
  const { el, events } = MB;
  const layoutSelect = el('booth-layout');
  const browserButton = el('booth-max-browser');
  const preferences = el('preferences');
  const prefButton = el('booth-preferences');
  const about = el('booth-about-dialog');
  const layouts = Array.from(layoutSelect.options, option => option.value);
  const workspace = MB.restoreWorkspace();
  let layout = layouts.includes(workspace.layout) ? workspace.layout : 'Mixer';
  let beforeBrowser = layouts.includes(workspace.beforeBrowser) && workspace.beforeBrowser !== 'Browser' ? workspace.beforeBrowser : 'Mixer';
  let deckCount = workspace.deckCount === 4 ? 4 : 2;
  let preferenceReturn;
  const focusByLayout = new Map();
  const isVisible = element => element?.isConnected && element.getClientRects().length > 0 && !element.closest('[hidden], [inert]');
  const undoEdit = () => { if (MB.project.undo()) MB.announce('Project edit undone.'); };
  const shortcut = (key, label, action, matches) => ({ key, label, action, matches });
  const shortcuts = [
    shortcut('F8', 'Maximize or restore Browser', toggleBrowser, event => event.key === 'F8'),
    shortcut('Ctrl/⌘ + F', 'Focus Browser search', () => el('mb-browser-search')?.focus(), event => event.key.toLowerCase() === 'f' && (event.ctrlKey || event.metaKey)),
    shortcut('Ctrl/⌘ + ,', 'Open Preferences', () => showPreferences(), event => event.key === ',' && (event.ctrlKey || event.metaKey)),
    shortcut('Ctrl/⌘ + Z', 'Undo last project edit', undoEdit, event => event.key.toLowerCase() === 'z' && (event.ctrlKey || event.metaKey)),
    shortcut('Space', 'Play or pause focused Deck', () => MB.performanceShortcut('play'), event => event.code === 'Space'),
    shortcut('1–8', 'Recall or store a Hotcue on the focused Deck; hold to audition with FLX', event => {
      MB.performanceShortcut(`hot-${event.key}`, undefined, { phase: 'down', token: event.code });
    }, event => /^[1-8]$/.test(event.key))
  ];
  MB.shortcuts = shortcuts.map(({ key, label }) => ({ key, label }));

  function renderWorkspace() {
    document.body.dataset.layout = layout.toLowerCase();
    document.body.dataset.deckCount = deckCount;
    layoutSelect.value = layout;
    const maximized = layout === 'Browser';
    const browserLabel = maximized ? 'Restore previous layout' : 'Maximize Browser';
    browserButton.setAttribute('aria-pressed', String(maximized));
    browserButton.setAttribute('aria-label', browserLabel);
    browserButton.title = `${browserLabel} (F8)`;
  }
  function activateLayout(previous, previousDeckCount) {
    const focused = document.activeElement;
    if (el('booth-workspace').contains(focused)) focusByLayout.set(previous, focused);
    renderWorkspace();
    const detail = { name: layout, previous, deckCount };
    if (previousDeckCount !== deckCount) events.dispatchEvent(new CustomEvent('deckcount', { detail: { count: deckCount, previous: previousDeckCount } }));
    events.dispatchEvent(new CustomEvent('layout', { detail }));

    // A view change may hide a control, but shouldn't take focus from one that remains usable.
    if (!preferences.open && focusByLayout.get(previous) === focused && !isVisible(focused)) {
      const prior = focusByLayout.get(layout);
      const next = isVisible(prior) ? prior : el('mb-browser-search') ?? layoutSelect;
      next.focus({ preventScroll: true });
    }
  }
  Object.assign(MB, {
    getLayout: () => layout,
    setLayout(name) {
      if (!layouts.includes(name)) return false;
      if (name === layout) return true;
      const previous = layout;
      if (name === 'Browser') beforeBrowser = layout;
      layout = name;
      MB.saveWorkspace({ layout, beforeBrowser });
      activateLayout(previous, deckCount);
      return true;
    },
    activateLayout: (name = layout) => name === layout ? activateLayout(layout, deckCount) : MB.setLayout(name),
    deckCount: () => deckCount,
    setDeckCount(count) {
      if (count !== 2 && count !== 4) return false;
      if (count !== deckCount) {
        const previousCount = deckCount;
        deckCount = count;
        MB.saveWorkspace({ deckCount });
        activateLayout(layout, previousCount);
      }
      return true;
    }
  });

  function toggleBrowser() {
    return MB.setLayout(layout === 'Browser' ? beforeBrowser : 'Browser');
  }
  function showPreferences(page) {
    preferenceReturn = document.activeElement;
    MB.openPreferences(page);
  }
  function renderStorage() {
    const node = el('booth-storage');
    const messages = MB.storageProblems();
    node.textContent = messages.join(' ');
    node.hidden = messages.length === 0;
  }
  function renderRecording() {
    const node = el('booth-recording');
    const recording = MB.isRecording();
    node.dataset.recording = recording;
    node.title = recording ? 'Audio Recorder recording' : 'Audio Recorder idle';
    node.setAttribute('aria-label', node.title);
  }
  function renderClock() {
    const clock = el('booth-clock');
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  function renderAudio() {
    const node = el('booth-audio');
    const state = MB.audio.context?.state ?? 'idle';
    if (state === node.dataset.state) return;
    node.dataset.state = state;
    node.title = state === 'running' ? 'Audio Setup · browser output running' : 'Audio Setup · no active browser output';
  }

  function connectStudio() {
    const params = new URLSearchParams(location.search);
    if (window.parent === window || params.get('studio') !== '1' || !params.get('instance')) return;
    const { audio } = MB;
    const panel = el('booth-local-audio');
    const button = el('booth-resume-local-audio');
    const audioSetup = el('booth-audio');
    let active = false, visible = false, resuming = false;

    function renderLocalOutput() {
      const { hosted, canResume, muted } = audio.getLocalOutput();
      const showPanel = hosted && muted;
      const showButton = showPanel && active && visible;
      const focusAudioSetup = resuming && active && visible && !muted && document.activeElement === button;
      panel.hidden = !showPanel;
      button.hidden = !showButton;
      button.setAttribute('aria-disabled', String(resuming || !canResume));
      if (focusAudioSetup) audioSetup.focus({ preventScroll: true });
    }

    button.addEventListener('click', async () => {
      if (button.hidden || resuming || !active || !visible || !audio.getLocalOutput().canResume) return;
      resuming = true;
      renderLocalOutput();
      try {
        await audio.resumeLocalOutput();
      } catch {
        if (active && visible) MB.announce('Could not resume local audio. Try again.');
      } finally {
        resuming = false;
        renderLocalOutput();
      }
    });
    audio.enableHostedOutput();
    events.addEventListener('transport', event => {
      if (event.detail?.reason === 'host-output') renderLocalOutput();
    });
    renderLocalOutput();
    window.StudioApp.connect({
      id: 'mix-booth',
      onState(state) {
        ({ active, visible } = state);
        audio.setHostWindowState(state);
        renderLocalOutput();
      },
    });
  }

  function mountCruise(button) {
    const audio = MB.audio;
    const fadeSeconds = 4;
    let run = null;
    const other = deck => deck === 'A' ? 'B' : 'A';
    const marker = (id, type, after = 0) => {
      let time = Infinity;
      for (const cue of Object.values(MB.project.hotcues(id))) {
        if (cue.type === type && cue.time >= after) time = Math.min(cue.time, time);
      }
      return time;
    };
    function stop(message) {
      run = null;
      button.setAttribute('aria-pressed', 'false');
      MB.announce(message);
    }
    function prepareNext() {
      const nextId = run.order[run.index + 1];
      if (nextId === undefined) return true;
      const next = other(run.deck);
      const fadeIn = marker(nextId, 'fade-in');
      if (audio.getDeck(next).playing || !MB.loadTrack(next, nextId)) return false;
      audio.seek(next, Number.isFinite(fadeIn) ? fadeIn : 0);
      audio.setChannel(next, { fader: 0 });
      return true;
    }
    button.addEventListener('click', () => {
      if (run) return stop('Cruise Mode off. Decks remain under manual control.');
      const playing = ['A', 'B', 'C', 'D'].filter(deck => audio.getDeck(deck).playing);
      const deck = playing[0];
      if (playing.length !== 1 || (deck !== 'A' && deck !== 'B')) {
        MB.announce('Start one track on Deck A or B, with the other decks paused, before enabling Cruise Mode.');
        return;
      }
      const source = audio.getDeck(deck);
      const order = MB.browserOrder();
      const index = order.indexOf(source.trackId);
      if (index < 0 || index + 1 === order.length) {
        MB.announce('Cruise Mode needs a next track after the playing track in this Browser list.');
        return;
      }
      run = { deck, order, index, fadeOut: marker(source.trackId, 'fade-out', source.position), transition: null };
      if (!prepareNext()) return stop('Cruise Mode could not load the next track in the other deck.');
      audio.setMixer({ crossfader: 0.5 });
      audio.setChannel(deck, { fader: 1 });
      button.setAttribute('aria-pressed', 'true');
      MB.announce('Cruise Mode on. The next track is loaded in the other deck.');
    });
    let lastTick = -Infinity;
    events.addEventListener('transport', ({ detail: { deck, reason } }) => {
      if (!run) return;
      if (((reason === 'mixer' || reason === 'fade-end') && audio.getMixer().crossfader !== 0.5)
        || (reason === 'play' && (deck === 'C' || deck === 'D'))) {
        stop('Cruise Mode off: mixer returned to manual control.');
      }
    });
    events.addEventListener('tick', ({ detail: now }) => {
      if (!run) return;
      if (now - lastTick < 32) return;
      lastTick = now;
      const deck = run.deck;
      const next = other(deck);
      const id = run.order[run.index];
      const nextId = run.order[run.index + 1];
      const source = audio.getDeck(deck);
      const incoming = audio.getDeck(next);
      if (source.trackId !== id || (nextId !== undefined && incoming.trackId !== nextId)) return stop('Cruise Mode off: deck load changed.');
      if (run.transition) {
        if (!incoming.playing) return stop('Cruise Mode off: incoming deck stopped.');
        const { time, seconds, outgoing, incoming: level } = run.transition;
        const mix = source.playing ? Math.max(0, Math.min(1, (now - time) / (seconds * 1000))) : 1;
        audio.setChannel(deck, { fader: outgoing * (1 - mix) });
        audio.setChannel(next, { fader: level + (1 - level) * mix });
        if (mix === 1) {
          if (source.playing) audio.pause(deck);
          run.deck = next;
          run.index++;
          run.fadeOut = marker(nextId, 'fade-out', incoming.position);
          run.transition = null;
          if (!prepareNext()) stop('Cruise Mode could not load the next track.');
        }
        return;
      }
      if (nextId === undefined) {
        if (!source.playing) stop('Cruise Mode finished the Browser list.');
        return;
      }
      if (incoming.playing) return stop('Cruise Mode off: the next deck was started manually.');
      const track = MB.library.get(id);
      const remaining = (track.duration - source.position) / source.rate;
      const faderTransition = source.channel.fader < 0.1;
      if (source.playing && !faderTransition && (source.loop || (remaining > fadeSeconds && source.position < run.fadeOut))) return;
      if (!source.playing && remaining > 0.25) return stop('Cruise Mode off: the playing deck was paused.');
      const incomingRemaining = (MB.library.get(nextId).duration - incoming.position) / incoming.rate;
      run.transition = {
        time: now,
        seconds: faderTransition ? 0.25 : Math.max(0.1, Math.min(fadeSeconds, remaining, incomingRemaining * 0.75)),
        outgoing: source.channel.fader,
        incoming: incoming.channel.fader
      };
      if (!audio.play(next)) stop('Cruise Mode could not start the incoming deck.');
    });
  }

  renderWorkspace();
  events.addEventListener('storage', renderStorage);
  renderStorage();

  const modules = ['audio', 'mountDecks', 'mountBrowser', 'mountGlobal', 'mountPreferences'];
  const unavailable = modules.filter(name => !MB[name]);
  if (unavailable.length) {
    MB.announce(`Workspace could not open. Missing modules: ${unavailable.join(', ')}.`);
    return;
  }
  MB.restoreProjectMetadata();
  MB.mountGlobal(el('global'));
  MB.mountDecks(el('decks'));
  MB.mountBrowser(el('browser'));
  MB.mountPreferences(preferences);
  MB.activateLayout();
  MB.restoreImportedAudio();

  layoutSelect.addEventListener('change', () => MB.setLayout(layoutSelect.value));
  browserButton.addEventListener('click', toggleBrowser);
  prefButton.addEventListener('click', () => showPreferences());
  el('booth-audio').addEventListener('click', () => showPreferences('Audio Setup'));
  el('booth-about').addEventListener('click', () => about.showModal());
  preferences.addEventListener('close', () => {
    if (document.activeElement === document.body) (isVisible(preferenceReturn) ? preferenceReturn : prefButton).focus({ preventScroll: true });
    preferenceReturn = null;
  });
  const meter = document.querySelectorAll('.booth-meter i');
  const lastMeter = [-48, -48];
  events.addEventListener('tick', () => {
    const peaks = MB.audio.meters().master;
    for (let channel = 0; channel < meter.length; channel++) {
      const dB = peaks[channel] > 0 ? Math.max(-48, Math.min(0, Math.round(20 * Math.log10(peaks[channel])))) : -48;
      if (dB === lastMeter[channel]) continue;
      const bar = meter[channel];
      bar.style.setProperty('--hid-meter-level', `${(dB + 48) * 100 / 48}%`);
      bar.setAttribute('aria-valuenow', dB);
      bar.setAttribute('aria-valuetext', dB === -48 ? 'At or below −48 dBFS' : `${dB} dBFS`);
      lastMeter[channel] = dB;
    }
  });
  events.addEventListener('recording', renderRecording);
  events.addEventListener('transport', renderAudio);
  renderRecording();
  renderAudio();
  renderClock();
  setTimeout(() => {
    renderClock();
    setInterval(renderClock, 60_000);
  }, 60_000 - Date.now() % 60_000);
  mountCruise(el('booth-cruise'));

  document.addEventListener('keydown', event => {
    if (event.repeat || event.defaultPrevented || event.isComposing || event.altKey || (event.shiftKey && event.key !== 'F8') || preferences.open || about.open) return;
    const target = event.target;
    const editing = target instanceof Element && target.closest('input, select, textarea, [contenteditable]');
    const command = shortcuts.find(item => item.matches(event));
    if (!command || (editing && command.key !== 'Ctrl/⌘ + F' && command.key !== 'F8')) return;
    if (!(event.ctrlKey || event.metaKey) && command.key !== 'F8' && target instanceof Element) {
      if (target.closest('[role="menu"], #browser')) return;
      if (command.key === 'Space' && target.closest('button, a, [role="button"]')) return;
    }
    if ((event.ctrlKey || event.metaKey) && !command.key.startsWith('Ctrl')) return;
    event.preventDefault();
    command.action(event);
  });
  window.addEventListener('keyup', event => {
    if (MB.releasePerformanceShortcut(event.code)) event.preventDefault();
  }, { capture: true });
  connectStudio();
})();
