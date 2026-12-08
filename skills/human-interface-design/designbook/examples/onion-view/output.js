(() => {
  'use strict';

  const { H } = window;
  const toolbar = document.getElementById('h-transport');
  const output = document.getElementById('h-output');
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const icon = {
    play: '<path d="M5 3l10 5-10 5z" fill="currentColor"/>',
    stop: '<path d="M4 4h8v8H4z" fill="currentColor"/>',
    render: '<path d="M2 4h12v8H2z M5 4v8m6-8v8m-4-6 2 2-2 2z"/>',
    loop: '<path d="M12 5a5 5 0 1 0 0 6m0-9v3H9"/>',
    first: '<path d="M3 3v10m9-9L6 8l6 4z"/>',
    previous: '<path d="M5 3v10m7-9L7 8l5 4z"/>',
    next: '<path d="M11 3v10M4 4l5 4-5 4z"/>',
    last: '<path d="M13 3v10m-9-9 6 4-6 4z"/>',
  };
  const symbol = name => `<svg class="icon" viewBox="0 0 16 16" aria-hidden="true">${icon[name]}</svg>`;
  const tool = (name, label) => `<button type="button" data-transport="${name}" aria-label="${label}" title="${label}">${symbol(name)}</button>`;
  const steps = `${tool('first', 'First Frame')}${tool('previous', 'Previous Frame')}${tool('next', 'Next Frame')}${tool('last', 'Last Frame')}`;
  const number = (name, label) => `<input type="number" name="${name}" aria-label="${label}" min="1" step="1" required>`;

  toolbar.setAttribute('role', 'group');
  toolbar.innerHTML = `
    <div class="ho-tools">${tool('play', 'Play')}${tool('render', 'Render and Play')}${tool('loop', 'Loop')}</div>
    <div class="ho-tools ho-steps">${steps}</div>
    <label class="ho-jog" title="Jog Frames — release to stop"><input aria-label="Jog Frames" type="range" min="-100" max="100" value="0" step="25"></label>
    <div class="ho-fields">
      <label>Frame ${number('frame', 'Frame')}</label>
      <span><button type="button" data-set="start" aria-label="Set Start to current frame" title="Set Start to current frame">Start</button>${number('start', 'Start')}</span>
      <span><button type="button" data-set="stop" aria-label="Set Stop to current frame" title="Set Stop to current frame">Stop</button>${number('stop', 'Stop')}</span>
      <label>FPS ${number('fps', 'FPS')}</label>
    </div>`;
  const transport = name => toolbar.querySelector(`[data-transport="${name}"]`);
  const field = name => toolbar.querySelector(`[name="${name}"]`);
  let start = 1, end = null, fpsOverride = null, loop = false;
  let editorTimer, expectedFrame, jogTimer;
  let pausePreview;
  const committedFields = new Map();
  const playbackRange = () => ({ first: start, last: end ?? H.scene.length, fps: fpsOverride ?? H.scene.fps });

  function setPlayButton(button, playing) {
    const label = playing ? 'Stop' : 'Play';
    if (button.title === label) return;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = symbol(playing ? 'stop' : 'play');
  }

  function syncTransport() {
    const { length } = H.scene;
    end = end === null ? null : Math.min(end, length);
    start = Math.min(start, end ?? length);
    const { last, fps } = playbackRange();
    for (const [name, value] of Object.entries({ frame: H.view.frame, start, stop: last, fps })) {
      const input = field(name);
      const max = name === 'fps' ? 120 : length;
      if (input.max !== String(max)) input.max = max;
      if (committedFields.get(name) !== value) {
        committedFields.set(name, value);
        input.value = value;
      }
    }
    setPlayButton(transport('play'), H.view.playing);
    transport('loop').setAttribute('aria-pressed', loop);
  }

  function stop() {
    clearTimeout(editorTimer);
    if (H.view.playing) H.patch({ playing: false });
  }

  function seek(frame) {
    stop();
    const at = clamp(frame, 1, H.scene.length);
    if (at !== H.view.frame) H.patch({ frame: at });
  }

  function play() {
    if (H.view.playing || document.querySelector('dialog[open]')) return;
    const { first, last, fps } = playbackRange();
    expectedFrame = H.view.frame < first || H.view.frame >= last ? first : H.view.frame;
    const initial = expectedFrame;
    const started = performance.now();
    const interval = 1000 / fps;
    const count = last - first + 1;
    H.patch({ playing: true, frame: initial });
    function tick() {
      if (!H.view.playing) return;
      const elapsed = performance.now() - started;
      const steps = Math.floor(elapsed / interval);
      const next = initial + steps;
      expectedFrame = loop ? first + (next - first) % count : Math.min(next, last);
      if (expectedFrame !== H.view.frame) H.patch({ frame: expectedFrame });
      if (!loop && next > last) stop();
      else if (H.view.playing) editorTimer = setTimeout(tick, Math.max(1, interval * (steps + 1) - elapsed));
    }
    if (H.view.playing) editorTimer = setTimeout(tick, interval);
  }

  H.register('play', play);
  H.register('stop', stop);
  H.register('first-frame', () => seek(1));
  H.register('previous-frame', () => seek(H.view.frame - 1));
  H.register('next-frame', () => seek(H.view.frame + 1));
  H.register('last-frame', () => seek(H.scene.length));

  function configure(name, value) {
    stop();
    const { length } = H.scene;
    if (Number.isInteger(value)) {
      if (name === 'frame') seek(value);
      if (name === 'start') start = clamp(value, 1, end ?? length);
      if (name === 'stop') end = clamp(value, start, length);
      if (name === 'fps') fpsOverride = clamp(value, 1, 120);
    }
    syncTransport();
    field(name).value = committedFields.get(name);
  }

  toolbar.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.set) {
      configure(button.dataset.set, H.view.frame);
      return;
    }
    const name = button.dataset.transport;
    if (name === 'play') H.command(H.view.playing ? 'stop' : 'play');
    else if (name === 'render') H.command('render-preview');
    else if (name === 'loop') {
      loop = !loop;
      syncTransport();
    } else H.command(`${name}-frame`);
  });
  toolbar.addEventListener('focusin', event => {
    if (event.target.type === 'number') stop();
  });
  toolbar.addEventListener('change', event => {
    const input = event.target;
    if ('studioHosted' in document.documentElement.dataset) return;
    if (input.type === 'number') configure(input.name, input.valueAsNumber);
  });
  toolbar.addEventListener('keydown', event => {
    if (event.target.type !== 'number') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.target.value = committedFields.get(event.target.name);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      configure(event.target.name, event.target.valueAsNumber);
    }
  });
  const jog = toolbar.querySelector('.ho-jog input');
  function finishJog() {
    clearTimeout(jogTimer);
    jog.value = 0;
  }
  jog.addEventListener('input', () => {
    clearTimeout(jogTimer);
    function step() {
      const rate = jog.valueAsNumber / 100;
      if (!rate) return;
      seek(H.view.frame + Math.sign(rate));
      jogTimer = setTimeout(step, 1000 / (playbackRange().fps * Math.abs(rate)));
    }
    step();
  });
  for (const type of ['pointerup', 'pointercancel', 'keyup']) window.addEventListener(type, finishJog);
  jog.addEventListener('blur', finishJog);

  const timing = document.getElementById('h-timing');
  function stopForScrub(event) {
    if (event.target.closest('.ht-frame, .ht-cell')) stop();
  }
  timing.addEventListener('pointerdown', stopForScrub, true);
  timing.addEventListener('click', stopForScrub, true);
  timing.addEventListener('keydown', event => {
    if (/^(Arrow(Up|Down|Left|Right)|Home|End|Enter| )$/.test(event.key)) stopForScrub(event);
  }, true);
  let scene = H.scene;
  H.subscribe(() => {
    const changed = scene !== H.scene;
    scene = H.scene;
    if (H.view.playing && (changed || H.view.frame !== expectedFrame)) stop();
    else if (!H.view.playing) clearTimeout(editorTimer);
    syncTransport();
  });
  syncTransport();

  function makeWindow(title, className, contents, opener = document.activeElement) {
    stop();
    const dialog = document.createElement('dialog');
    dialog.className = `ho-dialog ${className}`;
    dialog.setAttribute('aria-labelledby', 'ho-window-title');
    dialog.innerHTML = `<header><h2 id="ho-window-title">${title}</h2><button type="button" class="ho-close" aria-label="Close" title="Close">×</button></header>${contents}`;
    const lifetime = new AbortController();
    const closeButton = dialog.querySelector('.ho-close');
    closeButton.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      lifetime.abort();
      dialog.remove();
      if (!document.querySelector('dialog[open]') && opener?.isConnected) opener.focus({ preventScroll: true });
    }, { once: true });
    output.append(dialog);
    return { dialog, opener, signal: lifetime.signal };
  }

  function renderFrame(frame, dimensions) {
    const svg = H.command('render-frame', { frame, ...dimensions });
    if (!svg) throw new Error('The scene renderer is unavailable.');
    return svg;
  }

  function renderPreview() {
    if (document.querySelector('dialog[open]')) return;
    const { first, last, fps } = playbackRange();
    const { width, height, length } = H.scene;
    const { dialog, signal } = makeWindow('Render and Play', 'ho-preview', `
      <div class="ho-picture" aria-label="Rendered scene frame"></div>
      <div class="ho-player">
        <input type="range" name="scrub" aria-label="Rendered frame" min="${first}" max="${last}" value="${first}">
        <div class="ho-player-row">
          <div class="ho-tools">${tool('play', 'Play')}${steps}${tool('loop', 'Loop')}</div>
          <span class="ho-frame-count" aria-label="Current rendered frame"></span>
          <div class="ho-fields">
            <label>Start ${number('first', 'Render Start')}</label><label>Stop ${number('last', 'Render Stop')}</label>
            <label>FPS ${number('fps', 'Render FPS')}</label>
          </div>
        </div>
      </div>`);
    const picture = dialog.querySelector('.ho-picture');
    const scrub = dialog.querySelector('[name="scrub"]');
    const counter = dialog.querySelector('.ho-frame-count');
    const playButton = dialog.querySelector('[data-transport="play"]');
    const loopButton = dialog.querySelector('[data-transport="loop"]');
    const fields = { first: dialog.querySelector('[name="first"]'), last: dialog.querySelector('[name="last"]'), fps: dialog.querySelector('[name="fps"]') };
    const range = { first, last, fps };
    let frame = first, rendered, run, repeat = loop;
    fields.first.max = fields.last.max = length;
    fields.fps.max = 120;
    loopButton.setAttribute('aria-pressed', repeat);
    picture.style.setProperty('--ho-picture-ratio', `${width} / ${height}`);
    function paint() {
      counter.textContent = `${frame} / ${range.last}`;
      scrub.value = frame;
      if (rendered === frame) return;
      picture.replaceChildren(renderFrame(frame, { width, height }));
      rendered = frame;
    }
    function pause() {
      if (run === undefined) return;
      cancelAnimationFrame(run);
      run = undefined;
      setPlayButton(playButton, false);
    }
    function jump(value) {
      pause();
      frame = clamp(value, range.first, range.last);
      paint();
    }
    function playRendered() {
      if (frame === range.last) frame = range.first;
      const initial = frame;
      const started = performance.now();
      const count = range.last - range.first + 1;
      function update(now) {
        const next = initial + Math.floor((now - started) * range.fps / 1000);
        frame = repeat ? range.first + (next - range.first) % count : Math.min(next, range.last);
        paint();
        if (next > range.last && !repeat) pause();
        else run = requestAnimationFrame(update);
      }
      paint();
      setPlayButton(playButton, true);
      run = requestAnimationFrame(update);
    }
    function setRange(name) {
      const input = fields[name];
      const value = input.valueAsNumber;
      if (Number.isInteger(value)) {
        if (name === 'first') {
          range.first = clamp(value, 1, length);
          if (range.last < range.first) fields.last.value = range.last = range.first;
        } else if (name === 'last') range.last = clamp(value, range.first, length);
        else range.fps = clamp(value, 1, 120);
      }
      input.value = range[name];
      scrub.min = range.first;
      scrub.max = range.last;
      jump(frame);
    }
    for (const [name, input] of Object.entries(fields)) {
      input.value = range[name];
      input.addEventListener('focus', pause);
      input.addEventListener('change', () => {
        if (!('studioHosted' in document.documentElement.dataset)) setRange(name);
      });
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') setRange(name);
        else if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          input.value = range[name];
        }
      });
    }
    scrub.addEventListener('pointerdown', pause);
    scrub.addEventListener('input', () => jump(scrub.valueAsNumber));
    dialog.addEventListener('click', event => {
      const name = event.target.closest('[data-transport]')?.dataset.transport;
      if (name === 'play') run === undefined ? playRendered() : pause();
      if (name === 'first') jump(range.first);
      if (name === 'previous') jump(frame - 1);
      if (name === 'next') jump(frame + 1);
      if (name === 'last') jump(range.last);
      if (name === 'loop') {
        repeat = !repeat;
        loopButton.setAttribute('aria-pressed', repeat);
      }
    });
    pausePreview = pause;
    signal.addEventListener('abort', () => {
      pause();
      if (pausePreview === pause) pausePreview = undefined;
    }, { once: true });
    dialog.showModal();
    try {
      paint();
      playButton.focus();
    } catch (error) {
      picture.textContent = error.message;
      playButton.disabled = true;
    }
  }

  async function loadFrame(frame, settings) {
    const data = new XMLSerializer().serializeToString(renderFrame(frame, settings));
    const url = URL.createObjectURL(new Blob([data], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error(`Frame ${frame} could not be rasterized.`));
        image.src = url;
      });
      return image;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function drawFrame(context, image) {
    const { width, height } = context.canvas;
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
  }

  async function exportImages(context, settings, signal, setProgress, fileReady) {
    const { first, last, name } = settings;
    const numberWidth = Math.max(4, String(last).length);
    for (let frame = first; frame <= last; frame += 1) {
      signal.throwIfAborted();
      setProgress(`Rendering frame ${frame} of ${last}…`);
      const image = await loadFrame(frame, settings);
      signal.throwIfAborted();
      drawFrame(context, image);
      const blob = await new Promise(resolve => context.canvas.toBlob(resolve, 'image/png'));
      signal.throwIfAborted();
      if (!blob?.size) throw new Error(`The browser did not encode PNG frame ${frame}.`);
      fileReady(blob, `${name}${String(frame).padStart(numberWidth, '0')}.png`);
    }
    return `${last - first + 1} PNG ${last === first ? 'frame is' : 'frames are'} ready to download.`;
  }

  function browserFormats() {
    if (!window.MediaRecorder?.isTypeSupported || !HTMLCanvasElement.prototype.captureStream) return [];
    return [
      { label: 'WebM (.webm)', extension: 'webm', mime: 'video/webm' },
      { label: 'MPEG-4 (.mp4)', extension: 'mp4', mime: 'video/mp4' },
    ].filter(format => MediaRecorder.isTypeSupported(format.mime));
  }

  function waitUntil(time, signal) {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const cancel = () => {
        clearTimeout(timer);
        reject(signal.reason);
      };
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', cancel);
        resolve();
      }, Math.max(0, time - performance.now()));
      signal.addEventListener('abort', cancel, { once: true });
    });
  }

  function awaitVideoFrame(video, signal, presented = false) {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const canObserve = presented && typeof video.requestVideoFrameCallback === 'function';
      const frameCallback = canObserve ? video.requestVideoFrameCallback(ready) : null;
      if (!canObserve) video.addEventListener('loadeddata', ready);
      video.addEventListener('error', failed);
      signal.addEventListener('abort', canceled, { once: true });
      const timer = setTimeout(failed, 4000);
      if (!canObserve && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) ready();

      function finish(error) {
        clearTimeout(timer);
        if (canObserve) video.cancelVideoFrameCallback(frameCallback);
        video.removeEventListener('loadeddata', ready);
        video.removeEventListener('error', failed);
        signal.removeEventListener('abort', canceled);
        if (error) reject(error);
        else resolve();
      }
      function ready() { finish(); }
      function failed() { finish(new Error('The browser did not decode a video frame.')); }
      function canceled() { finish(signal.reason); }
    });
  }

  async function validateMovie(blob, signal) {
    const video = document.createElement('video');
    const url = URL.createObjectURL(blob);
    try {
      video.preload = 'auto';
      video.src = url;
      await awaitVideoFrame(video, signal);
      if (!video.videoWidth || !video.videoHeight) throw new Error('The recording contains no video.');
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }

  async function exportMovie(context, settings, signal, setProgress, fileReady) {
    const { first, last, name, fps, format } = settings;
    let image = await loadFrame(first, settings);
    signal.throwIfAborted();
    drawFrame(context, image);
    const manual = typeof window.CanvasCaptureMediaStreamTrack?.prototype.requestFrame === 'function';
    const stream = manual ? context.canvas.captureStream(0) : context.canvas.captureStream();
    const track = stream.getVideoTracks()[0];
    const live = document.createElement('video');
    live.muted = true;
    live.playsInline = true;
    live.srcObject = stream;
    let recorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType: format.mime });
      const chunks = [];
      let recordingError;
      recorder.addEventListener('dataavailable', event => {
        if (event.data.size) chunks.push(event.data);
      });
      recorder.addEventListener('error', event => {
        recordingError = event.error;
      });
      const recorded = new Promise(resolve => recorder.addEventListener('stop', resolve, { once: true }));
      recorder.start();
      const interval = 1000 / fps;
      for (let frame = first; frame <= last; frame += 1) {
        signal.throwIfAborted();
        if (recordingError) throw recordingError;
        setProgress(`Recording frame ${frame} of ${last}…`);
        const captured = awaitVideoFrame(live, signal, true);
        if (manual) track.requestFrame();
        drawFrame(context, image);
        const nextFrameAt = performance.now() + interval;
        if (frame === first) await Promise.all([captured, live.play()]);
        else await captured;
        if (frame < last) image = await loadFrame(frame + 1, settings);
        await waitUntil(nextFrameAt, signal);
      }
      if (recorder.state !== 'inactive') recorder.stop();
      await recorded;
      signal.throwIfAborted();
      if (recordingError) throw recordingError;
      const blob = new Blob(chunks, { type: recorder.mimeType });
      if (!blob.size || blob.type.split(';')[0] !== format.mime) throw new Error('The browser did not produce a movie in the selected format.');
      await validateMovie(blob, signal);
      fileReady(blob, `${name}.${format.extension}`);
      return 'The movie is ready to download.';
    } finally {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      live.pause();
      live.srcObject = null;
      track.stop();
    }
  }

  function exportWindow(kind, inherited) {
    if (document.querySelector('dialog[open]')) return;
    const movie = kind === 'movie';
    const { length, width, height, name, fps } = H.scene;
    const formats = movie ? browserFormats() : [];
    const title = movie ? 'Export Movie' : 'Export Images';
    const { dialog, opener, signal } = makeWindow(title, 'ho-export', `
      <form class="ho-export-form">
        <fieldset><legend>Output</legend>
          <label>${movie ? 'File name' : 'Prefix'} <input type="text" name="filename" required maxlength="96" autofocus></label>
          <label>${movie ? 'Video format' : 'Image format'} <select name="format">
            ${movie ? `<option value="quicktime">QuickTime Movie (.mov)</option>${formats.map(format => `<option value="${format.extension}">${format.label}</option>`).join('')}` : '<option value="png">PNG (.png) · 8 bits/channel</option>'}
          </select></label>
          ${movie ? '<p class="ho-format-note"></p><button type="button" class="ho-image-alternative">Export PNG sequence…</button>' : '<label>Colours <select name="colours"><option value="colour">Colour</option><option value="alpha">Colour with Transparency</option></select></label>'}
        </fieldset>
        <fieldset class="ho-range"><legend>Export Range</legend>
          <label><input name="range" type="radio" value="all" checked> All Frames (1–${length})</label>
          <div class="ho-range-row">
            <label><input name="range" type="radio" value="selected"> Selected Frames</label>
            <label>From ${number('first', 'From frame')}</label><label>To ${number('last', 'To frame')}</label>
          </div>
        </fieldset>
        <fieldset><legend>Resolution</legend>
          <label>Size <select name="resolution">
            <option value="1">Same as Scene</option><option value="0.75">3/4 of Scene</option><option value="0.5">1/2 of Scene</option><option value="0.25">1/4 of Scene</option><option value="custom">Custom</option>
          </select></label>
          <div class="ho-size">
            <label>Width ${number('width', 'Width (pixels)')}</label><label>Height ${number('height', 'Height (pixels)')}</label>
          </div>
        </fieldset>
        <div class="ho-result">
          <p role="status"></p>
          <ul aria-label="Exported files" hidden></ul>
        </div>
        <footer><button type="button" class="ho-dismiss">Close</button><button type="submit" class="ho-primary">${movie ? 'Export Movie' : 'Render PNG Sequence'}</button></footer>
      </form>`, inherited?.opener);
    const form = dialog.querySelector('form');
    const inputs = form.elements;
    const { filename, format, first, last, resolution } = inputs;
    const w = inputs.namedItem('width'), h = inputs.namedItem('height');
    const note = form.querySelector('.ho-format-note');
    const status = form.querySelector('[role="status"]');
    const files = form.querySelector('ul');
    const dismiss = form.querySelector('.ho-dismiss');
    const submit = form.querySelector('.ho-primary');
    const groups = form.querySelectorAll('fieldset');
    let running = false;
    filename.value = inherited?.name ?? (movie ? name : `${name}_`);
    first.value = inherited?.first ?? 1;
    last.value = inherited?.last ?? length;
    first.max = last.max = length;
    w.max = h.max = 8192;
    w.value = inherited?.width ?? width;
    h.value = inherited?.height ?? height;
    if (inherited) {
      resolution.value = inherited.resolution;
      inputs.range.value = inherited.range;
    }
    const links = new Set();
    function clearResults() {
      for (const url of links) URL.revokeObjectURL(url);
      links.clear();
      files.replaceChildren();
      files.hidden = true;
      status.textContent = '';
    }
    function showResult(blob, name) {
      const row = document.createElement('li');
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      links.add(url);
      a.href = url;
      a.download = name;
      a.setAttribute('aria-label', `Download ${name}`);
      a.textContent = name;
      row.append(a);
      files.append(row);
    }
    function sync() {
      const all = inputs.range.value === 'all';
      first.disabled = last.disabled = all;
      const custom = resolution.value === 'custom';
      w.disabled = h.disabled = !custom;
      if (!custom) {
        w.value = Math.max(1, Math.round(width * Number(resolution.value)));
        h.value = Math.max(1, Math.round(height * Number(resolution.value)));
      }
      last.setCustomValidity(!all && first.valueAsNumber > last.valueAsNumber ? 'The last frame must be at or after the first frame.' : '');
      submit.disabled = running || (movie && format.value === 'quicktime');
      if (note) note.textContent = format.value !== 'quicktime'
        ? `Records the scene at ${fps} FPS in real time. Video only; no audio or alpha channel.`
        : formats.length
          ? 'QuickTime (.mov) and Apple ProRes require native encoders not available in this preview. Choose a browser format above, or export PNG frames.'
          : 'This browser cannot record the rendered canvas in WebM or MPEG-4. QuickTime (.mov) and Apple ProRes require native encoders. Export PNG frames instead.';
    }
    function settings() {
      const all = inputs.range.value === 'all';
      return {
        first: all ? 1 : first.valueAsNumber, last: all ? length : last.valueAsNumber, fps,
        width: w.valueAsNumber, height: h.valueAsNumber, transparent: !movie && inputs.colours.value === 'alpha',
        name: filename.value.trim().replace(movie ? /\.(mov|mp4|webm)$/i : /\.png$/i, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_') || name,
        format: formats.find(option => option.extension === format.value),
      };
    }
    form.addEventListener('input', () => {
      clearResults();
      sync();
    });
    dismiss.addEventListener('click', () => dialog.close());
    form.querySelector('.ho-image-alternative')?.addEventListener('click', () => {
      const previous = { ...settings(), opener, resolution: resolution.value, range: inputs.range.value };
      dialog.close();
      exportWindow('images', previous);
    });
    signal.addEventListener('abort', clearResults, { once: true });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      clearResults();
      running = true;
      const config = settings();
      for (const group of groups) group.disabled = true;
      dismiss.textContent = 'Cancel export';
      sync();
      dismiss.focus();
      status.textContent = movie ? 'Preparing recording…' : 'Preparing PNG frames…';
      try {
        const canvas = document.createElement('canvas');
        canvas.width = config.width;
        canvas.height = config.height;
        const context = canvas.getContext('2d', { alpha: config.transparent });
        if (!context) throw new Error('The browser could not create a canvas at this resolution.');
        const run = movie ? exportMovie : exportImages;
        status.textContent = await run(context, config, signal, text => { status.textContent = text; }, showResult);
        files.hidden = false;
        if (dialog.open && document.hasFocus() && document.activeElement === dismiss) {
          files.querySelector('a')?.focus({ preventScroll: true });
        }
      } catch (error) {
        if (!signal.aborted) {
          clearResults();
          status.textContent = `${error.message}${movie ? ' Try a smaller resolution or export PNG frames.' : ' Try a smaller resolution or frame range.'}`;
        }
      } finally {
        running = false;
        for (const group of groups) group.disabled = false;
        dismiss.textContent = 'Close';
        sync();
      }
    });
    sync();
    dialog.showModal();
  }

  H.register('pause-output-playback', () => {
    finishJog();
    stop();
    pausePreview?.();
  });
  H.register('render-preview', renderPreview);
  H.register('export-images', () => exportWindow('images'));
  H.register('export-movie', () => exportWindow('movie'));
})();
