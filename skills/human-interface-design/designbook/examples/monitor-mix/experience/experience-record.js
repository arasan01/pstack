(() => {
  'use strict';

  const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  const extensions = { 'audio/webm': 'webm', 'audio/mp4': 'm4a' };
  const sourceIds = [1, 2, 0, 3];
  const maxMillis = 3 * 60 * 1000;

  window.createTakeRecorder = function createTakeRecorder(app, button, root) {
    let take = null;
    let chosenSource;
    let notice = '';
    let timer;
    const mimeType = typeof MediaRecorder === 'function' && mimeTypes.find(type => MediaRecorder.isTypeSupported(type));
    const unavailable = 'This browser cannot record local WebM or M4A audio.';

    button.type = 'button';
    button.classList.add('take-trigger');
    button.setAttribute('aria-label', 'Record audio');
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', root.id);
    const toolbar = button.closest('#toolbar');
    button.title = 'Record audio';
    button.replaceChildren(Object.assign(document.createElement('span'), { className: 'take-lamp' }));
    button.firstElementChild.setAttribute('aria-hidden', 'true');
    root.hidden = true;
    root.classList.add('take-panel');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-labelledby', 'take-recorder-title');
    root.innerHTML = `
      <header class="take-caption">
        <strong id="take-recorder-title">Audio recording</strong>
        <button class="take-close" type="button" aria-label="Close recording setup">×</button>
      </header>
      <div class="take-setup">
        <label for="take-source">Mixer track</label>
        <select id="take-source"></select>
        <span>Pickup</span><span class="take-pickup" title="After effects, fader, pan and track mute">POST · After fader and mute</span>
      </div>
      <div class="take-timeline">
        <div class="take-position"><span class="take-state" role="status"></span><span class="take-elapsed" aria-label="Take duration"></span></div>
        <div class="take-file" hidden></div>
        <p class="take-notice" role="status"></p>
      </div>
      <footer class="take-actions">
        <button class="take-secondary" type="button" hidden></button>
        <button class="take-primary" type="button"></button>
      </footer>`;

    const source = root.querySelector('#take-source');
    const stage = root.querySelector('.take-state');
    const elapsed = root.querySelector('.take-elapsed');
    const file = root.querySelector('.take-file');
    const message = root.querySelector('.take-notice');
    const primary = root.querySelector('.take-primary');
    const secondary = root.querySelector('.take-secondary');
    const phaseView = {
      idle: ['Not armed', 'Arm'],
      armed: ['Armed', 'Begin recording', 'Disarm'],
      starting: ['Starting…', 'Begin recording', 'Cancel'],
      recording: ['Recording', 'Stop recording', 'Discard'],
      finishing: ['Preparing take…', 'Stop recording', 'Discard'],
      ready: ['Take ready', 'Place in Playlist', 'Discard'],
      placing: ['Placing take…', 'Place in Playlist'],
    };

    function text(node, value) {
      if (node.textContent !== value) node.textContent = value;
    }

    function position() {
      if (root.hidden) return;
      const anchor = button.getBoundingClientRect();
      const width = root.offsetWidth;
      const left = Math.max(6, Math.min(anchor.left, document.documentElement.clientWidth - width - 6));
      const top = Math.max(anchor.bottom, toolbar?.getBoundingClientRect().bottom ?? 0) + 2;
      root.style.left = `${left}px`;
      root.style.top = `${top}px`;
      root.style.maxHeight = `${Math.max(0, window.innerHeight - top - 6)}px`;
    }

    function refreshSources() {
      const tracks = sourceIds.map(id => app.project.inserts.find(insert => insert.id === id)).filter(Boolean);
      const selected = take?.sourceId ?? chosenSource ?? app.audioPreferences.source;
      if (tracks.length !== source.options.length || tracks.some((track, i) => source.options[i].value !== String(track.id) || source.options[i].text !== track.name)) {
        source.replaceChildren(...tracks.map(track => new Option(track.name, String(track.id))));
      }
      const id = tracks.some(track => track.id === selected) ? selected : tracks[0]?.id;
      if (id !== undefined && source.value !== String(id)) source.value = String(id);
    }

    function showElapsed(now = performance.now()) {
      const millis = take?.startedAt === undefined ? 0 : (take.stoppedAt ?? now) - take.startedAt;
      const tenths = Math.floor(millis / 100);
      const minutes = String(Math.floor(tenths / 600)).padStart(2, '0');
      const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
      text(elapsed, `${minutes}:${seconds}.${tenths % 10}`);
    }

    function recordBlock(transport, start) {
      if (transport.playing && transport.mode === 'song') return '';
      if (transport.playing) return 'Switch transport from Pattern to Song before recording.';
      return start === 'live' ? 'Start Song playback before recording (Audio settings → Recording start).' : '';
    }

    function render() {
      const phase = take?.phase ?? 'idle';
      const [stateLabel, action, alternative] = phaseView[phase];
      button.dataset.takeState = root.dataset.takeState = phase;
      button.title = `Record audio · ${stateLabel}`;
      button.setAttribute('aria-description', stateLabel);
      button.setAttribute('aria-expanded', String(!root.hidden));
      if (root.hidden) return;
      refreshSources();
      source.disabled = !mimeType || !!take;
      text(stage, stateLabel);
      text(primary, action);
      text(secondary, alternative ?? '');
      let guidance = '';
      if (phase === 'idle') guidance = 'Records internal audio only. Mixer routing stays live.';
      else if (phase === 'armed') {
        const transport = app.transport;
        guidance = recordBlock(transport, app.audioPreferences.recordStart)
          || (transport.playing ? 'Capture from the current Song position.' : 'Begin recording starts Song playback.');
      } else if (phase === 'ready') guidance = 'Places the take on a new muted Playlist lane.';
      text(message, !mimeType ? unavailable : notice || guidance);
      primary.disabled = !mimeType || !source.options.length;
      primary.setAttribute('aria-disabled', String(['starting', 'finishing', 'placing'].includes(phase)));
      secondary.hidden = !alternative;
      file.hidden = !take?.file;
      text(file, take?.file ? `${take.file.name} · beat ${(take.startBeat + 1).toFixed(2)}` : '');
      showElapsed();
      position();
    }

    function showPanel(open) {
      root.hidden = !open;
      render();
      if (open) {
        const first = [take ? primary : source, secondary, root.querySelector('.take-close')].find(control => !control.disabled && !control.hidden && control.getAttribute('aria-disabled') !== 'true');
        first.focus();
      } else {
        button.focus();
      }
    }

    function releaseActive(current) {
      clearInterval(timer);
      current.listeners?.abort();
      if (current.recorder && current.recorder.state !== 'inactive') current.recorder.stop();
      current.capture?.release();
      current.capture = undefined;
    }

    function discard(label = '') {
      if (take) releaseActive(take);
      take = null;
      notice = label;
      render();
    }

    function isCurrent(current) {
      return take === current && current.session === app.ui.projectSession;
    }

    function finish(current, reason = '') {
      if (!isCurrent(current) || current.phase !== 'recording') return;
      current.stoppedAt = performance.now();
      current.phase = 'finishing';
      notice = reason;
      clearInterval(timer);
      if (current.recorder.state !== 'inactive') current.recorder.stop();
      render();
    }

    function prepareFile(current) {
      if (!isCurrent(current)) return;
      if (current.stoppedAt === undefined) current.stoppedAt = performance.now();
      releaseActive(current);
      const actual = current.chunks.find(chunk => chunk.type)?.type || current.recorder.mimeType;
      const extension = extensions[actual.split(';')[0].trim().toLowerCase()];
      if (!current.chunks.length || !extension) {
        discard(current.chunks.length ? 'The browser returned an unsupported recording format.' : 'No audio data was recorded. Arm the track and try a longer take.');
        return;
      }
      const name = current.sourceName.trim().replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'Track';
      const timestamp = new Date().toISOString().slice(0, 23).replace(/[:.]/g, '-');
      current.file = new File(current.chunks, `${name}-${timestamp}.${extension}`, { type: actual });
      current.chunks = [];
      current.recorder = undefined;
      current.phase = 'ready';
      render();
    }

    async function begin(current) {
      const policy = app.audioPreferences.recordStart;
      notice = '';
      if (recordBlock(app.transport, policy)) { render(); return; }
      current.phase = 'starting';
      render();
      try {
        const capture = await app.captureInput(current.sourceId);
        if (!isCurrent(current)) { capture.release(); return; }
        if (recordBlock(app.transport, policy)) {
          capture.release();
          current.phase = 'armed';
          render();
          return;
        }
        current.capture = capture;
        const recorder = new MediaRecorder(capture.stream, { mimeType, audioBitsPerSecond: 128000 });
        current.recorder = recorder;
        current.chunks = [];
        current.listeners = new AbortController();
        const options = { signal: current.listeners.signal };
        recorder.addEventListener('dataavailable', event => { if (event.data.size) current.chunks.push(event.data); }, options);
        recorder.addEventListener('stop', () => prepareFile(current), options);
        recorder.addEventListener('error', event => {
          if (isCurrent(current)) discard(`Recording stopped: ${event.error?.message || 'the encoder failed'}.`);
        }, options);
        if (!app.transport.playing) await app.play('song');
        if (!isCurrent(current)) return;
        if (!app.transport.playing || app.transport.mode !== 'song') throw new Error('Song playback did not start.');
        recorder.start(1000);
        current.startedAt = performance.now();
        current.startBeat = app.transport.beat;
        current.phase = 'recording';
        timer = setInterval(() => {
          if (!isCurrent(current)) return;
          const now = performance.now();
          if (now - current.startedAt >= maxMillis) finish(current, 'Local take limit reached (3 minutes).');
          else if (!root.hidden) showElapsed(now);
        }, 100);
        render();
      } catch (error) {
        if (isCurrent(current)) discard(`Could not start recording: ${error.message}`);
      }
    }

    async function place(current) {
      current.phase = 'placing';
      notice = '';
      render();
      try {
        const placed = await app.commitTake(current.file, current.startBeat);
        if (!isCurrent(current)) return;
        if (placed === false) throw new Error('The host rejected the take.');
        discard('Take placed on a new muted Playlist lane.');
      } catch (error) {
        if (!isCurrent(current)) return;
        current.phase = 'ready';
        notice = `Could not place take: ${error.message}`;
        render();
      }
    }

    source.addEventListener('change', () => { chosenSource = Number(source.value); });
    primary.addEventListener('click', () => {
      switch (take?.phase ?? 'idle') {
        case 'idle':
          take = { phase: 'armed', sourceId: Number(source.value), sourceName: source.selectedOptions[0].text, session: app.ui.projectSession };
          notice = '';
          render();
          break;
        case 'armed': void begin(take); break;
        case 'recording': finish(take); break;
        case 'ready': void place(take); break;
      }
    });
    secondary.addEventListener('click', () => {
      discard(take.phase === 'armed' ? 'Track disarmed.' : 'Take discarded. Playlist unchanged.');
      (source.disabled ? root.querySelector('.take-close') : source).focus();
    });
    root.querySelector('.take-close').addEventListener('click', () => showPanel(false));
    button.addEventListener('click', () => showPanel(root.hidden));
    button.addEventListener('contextmenu', event => { event.preventDefault(); showPanel(true); });
    function escape(event) {
      if (event.key === 'Escape' && !root.hidden) {
        event.preventDefault();
        showPanel(false);
      }
    }
    root.addEventListener('keydown', escape);
    button.addEventListener('keydown', escape);
    window.addEventListener('resize', position);
    new ResizeObserver(position).observe(toolbar ?? button);
    render();
    return {
      render,
      reset() { root.hidden = true; chosenSource = undefined; source.replaceChildren(); discard(); },
      transportStopped() {
        if (take?.phase === 'recording') finish(take, 'Transport stopped.');
        else if (take?.phase === 'starting') {
          const pending = take;
          const { sourceId, sourceName, session } = pending;
          take = { phase: 'armed', sourceId, sourceName, session };
          releaseActive(pending);
          notice = 'Recording start canceled. Track remains armed.';
          render();
        }
      },
    };
  };
})();
