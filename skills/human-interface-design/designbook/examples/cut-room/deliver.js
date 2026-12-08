(() => {
  'use strict';

  const app = window.resolve;
  const formats = [
    {extension: 'webm', label: 'WebM', types: ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm']},
    {extension: 'mp4', label: 'MP4', types: ['video/mp4;codecs=avc1.42001f,mp4a.40.2', 'video/mp4']},
  ].flatMap(format => {
    const mimeType = format.types.find(type => window.MediaRecorder?.isTypeSupported(type));
    return mimeType && HTMLCanvasElement.prototype.captureStream && window.AudioContext ? [{...format, mimeType}] : [];
  });
  const png = {extension: 'png', label: 'PNG', mimeType: 'image/png'};
  const drafts = new Map();
  const queues = new Map();
  let ui, target, draft, nextId = 1, running, preview;

  function mount(root) {
    root.innerHTML = `
      <form class="dl-settings" aria-labelledby="dl-settings-title">
        <header class="dl-heading"><h2 id="dl-settings-title">Render Settings</h2></header>
        <div class="dl-fields">
          <p class="dl-preset">Custom Export</p>
          <label>File Name <input name="filename" type="text" required maxlength="100"></label>
          <p class="dl-location">Location <span>Browser downloads</span></p>
          <fieldset><legend>Export</legend>
            <label>Format <select name="format"></select></label>
            <label>Resolution <select name="resolution"></select></label>
            <p class="dl-output-note"></p>
          </fieldset>
          <fieldset class="dl-range-fields"><legend>Frame Range</legend>
            <label>Render <select name="range"><option value="entire">Entire Timeline</option><option value="marked">In/Out Range</option></select></label>
            <div class="dl-marks" hidden>
              <label>In frame <input name="inFrame" type="number" min="0" step="1" required></label>
              <label>Out frame <input name="outFrame" type="number" min="0" step="1" required></label>
            </div>
            <p class="dl-range-hint">In and Out include both endpoint frames.</p>
          </fieldset>
          <p class="dl-error" role="status"></p>
        </div>
        <footer class="dl-settings-end"><button type="submit" class="dl-key">Add to Render Queue</button></footer>
      </form>
      <div class="dl-viewer">
        <header class="dl-heading"><h2 class="dl-source"></h2><span class="dl-duration"></span></header>
        <div class="dl-matte"><canvas width="640" height="360"></canvas></div>
        <div class="dl-transport">
          <time class="dl-time"></time>
          <div class="dl-transport-keys">
            <button type="button" class="dl-key" data-step="-1" aria-label="Previous frame">‹</button>
            <button type="button" class="dl-key dl-play" aria-label="Play preview">▶</button>
            <button type="button" class="dl-key" data-step="1" aria-label="Next frame">›</button>
          </div>
        </div>
        <p class="dl-preview-error" role="status" hidden></p>
      </div>
      <section class="dl-queue" aria-labelledby="dl-queue-title">
        <header class="dl-heading"><h2 id="dl-queue-title">Render Queue</h2></header>
        <p class="dl-empty">No jobs in queue</p>
        <ol class="dl-jobs"></ol>
        <p class="dl-status" role="status"></p>
        <footer class="dl-queue-end"><button type="button" class="dl-key dl-render-all">Render All</button></footer>
      </section>
      <section class="dl-timeline" aria-label="Render timeline">
        <div class="dl-filmstrip" aria-label="Timeline shots"></div>
        <div class="dl-axis">
          <div class="dl-track-labels" aria-hidden="true"><span></span><span>V2</span><span>V1</span><span>A1</span><span>A2</span></div>
          <div class="dl-axis-body">
            <div class="dl-ruler"><input type="range" min="0" step="1" aria-label="Viewer frame"></div>
            <div class="dl-tracks" aria-hidden="true"></div>
            <div class="dl-range-band" aria-hidden="true"></div>
            <div class="dl-head" aria-hidden="true"></div>
          </div>
        </div>
        <p class="dl-range-readout"></p>
      </section>`;
    const find = selector => root.querySelector(selector);
    const form = find('form');
    ui = {
      form, fields: form.elements, add: find('[type="submit"]'),
      marks: find('.dl-marks'), rangeFields: find('.dl-range-fields'), formError: find('.dl-error'), note: find('.dl-output-note'),
      source: find('.dl-source'), duration: find('.dl-duration'), canvas: find('canvas'), time: find('time'),
      transport: find('.dl-transport'), play: find('.dl-play'), previewError: find('.dl-preview-error'),
      empty: find('.dl-empty'), jobs: find('.dl-jobs'), status: find('.dl-status'), renderAll: find('.dl-render-all'),
      timeline: find('.dl-timeline'), strip: find('.dl-filmstrip'), tracks: find('.dl-tracks'),
      slider: find('.dl-ruler input'), band: find('.dl-range-band'), head: find('.dl-head'), rangeText: find('.dl-range-readout'),
    };
    form.addEventListener('input', event => {
      const {name, value} = event.target;
      draft[name] = value;
      updateSettings();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      addJob();
    });
    ui.transport.addEventListener('click', event => {
      const step = event.target.closest('[data-step]');
      if (step) seek(target.timeline.view.frame + Number(step.dataset.step));
    });
    ui.play.addEventListener('click', () => preview ? stopPreview() : playPreview());
    ui.slider.addEventListener('input', () => seek(ui.slider.valueAsNumber));
    ui.renderAll.addEventListener('click', () => run(queueFor(app.project.id).filter(job => job.state === 'Queued')));
  }

  function outputTarget() {
    const project = app.project;
    const selection = project.photoContext;
    const album = selection && project.albums.find(item => item.id === selection.albumId);
    const photo = album?.photos.find(item => item.id === selection.photoId);
    if (photo) return {project, photo, key: `${project.id}/photo/${photo.id}`, name: photo.name};
    const timeline = app.timeline;
    return {project, timeline, key: `${project.id}/timeline/${timeline.id}`, name: timeline.name};
  }

  function render() {
    const next = outputTarget();
    const switched = next.key !== target?.key;
    if (next.project !== target?.project) ui.status.textContent = '';
    if (switched) stopPreview();
    target = next;
    const {project, photo, timeline, key, name} = target;
    target.end = photo ? 1 : app.length(timeline);
    if (!drafts.has(key)) drafts.set(key, {
      filename: name, format: (photo ? png : formats[0])?.extension ?? '', resolution: 'project', range: 'entire',
      inFrame: '0', outFrame: String(Math.max(0, target.end - 1)),
    });
    draft = drafts.get(key);
    const choices = photo ? [png] : formats;
    ui.fields.format.replaceChildren(...(choices.length
      ? choices.map(format => new Option(format.label, format.extension)) : [new Option('Unavailable', '')]));
    ui.fields.format.disabled = !choices.length;
    const {width, height} = project.settings;
    ui.fields.resolution.replaceChildren(new Option(`${width} × ${height} (${photo ? 'Project' : 'Timeline'})`, 'project'),
      ...[[1280, 720], [640, 360]].filter(([w, h]) => w !== width || h !== height).map(([w, h]) => new Option(`${w} × ${h}`, `${w}x${h}`)));
    if (![...ui.fields.resolution.options].some(option => option.value === draft.resolution)) draft.resolution = 'project';
    for (const [name, value] of Object.entries(draft)) ui.fields[name].value = value;
    ui.fields.inFrame.max = ui.fields.outFrame.max = String(Math.max(0, target.end - 1));
    ui.rangeFields.hidden = ui.transport.hidden = ui.timeline.hidden = Boolean(photo) || !target.end;
    ui.source.textContent = photo ? `${name} · Photo` : name;
    ui.note.textContent = photo ? 'Single still image' : `${app.fps} fps · Stereo mix`;
    if (switched) showPreviewError('');
    updateSettings();
    if (timeline) buildTimeline(timeline);
    drawViewer();
    renderQueue();
  }

  function getRange() {
    if (!target.end) return null;
    if (target.photo || draft.range === 'entire') return [0, target.end];
    const first = ui.fields.inFrame.valueAsNumber;
    const last = ui.fields.outFrame.valueAsNumber;
    return Number.isInteger(first) && Number.isInteger(last) && first >= 0 && first <= last && last < target.end
      ? [first, last + 1] : null;
  }

  function updateSettings() {
    const marked = !target.photo && draft.range === 'marked';
    ui.marks.hidden = !marked;
    ui.fields.inFrame.disabled = ui.fields.outFrame.disabled = !marked;
    const range = getRange();
    let problem = '';
    if (!target.end) problem = 'Add a clip to this timeline before rendering.';
    else if (!target.photo && !formats.length) problem = 'This browser cannot record the timeline. Still PNG export is available from Photo.';
    else if (!draft.filename.trim()) problem = 'Enter a file name.';
    else if (!range) problem = 'Choose In and Out within the timeline, with In no later than Out.';
    ui.formError.textContent = problem;
    ui.add.disabled = Boolean(problem);
    ui.duration.textContent = target.photo ? 'Still image' : range ? `Duration ${app.tc(range[1] - range[0], 0)}` : '';
    ui.band.hidden = !range;
    if (range) {
      ui.band.style.left = percent(range[0], target.end);
      ui.band.style.width = percent(range[1] - range[0], target.end);
    }
    ui.rangeText.textContent = range ? `In ${app.tc(range[0])}   Out ${app.tc(range[1] - 1)}   ·   ${range[1] - range[0]} frames` : 'Set a valid output range.';
  }

  const percent = (frame, end) => `${100 * frame / end}%`;

  function buildTimeline(timeline) {
    const offsets = app.starts(timeline);
    const end = target.end;
    const lanes = Array.from({length: 4}, () => Object.assign(document.createElement('div'), {className: 'dl-lane'}));
    function segment(lane, from, to, name) {
      const block = document.createElement('span');
      block.style.left = percent(from, end);
      block.style.width = percent(to - from, end);
      block.textContent = name;
      lanes[lane].append(block);
    }
    if (timeline.showTitle) segment(0, ...app.titleRange, timeline.titleText ?? timeline.name);
    const tiles = timeline.clips.map((clip, i) => {
      const source = app.sources[clip.sourceId];
      const name = source.name;
      segment(1, offsets[i], offsets[i + 1], name);
      segment(2, offsets[i], offsets[i + 1], name);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.title = `${name} · ${app.tc(offsets[i])}`;
      tile.setAttribute('aria-label', `Show ${name} at ${app.tc(offsets[i])}`);
      const thumbnail = document.createElement('canvas');
      thumbnail.width = 112;
      thumbnail.height = 63;
      app.drawClip(thumbnail, clip, Math.floor((clip.inFrame + clip.outFrame - 1) / 2));
      thumbnail.setAttribute('aria-hidden', 'true');
      const caption = document.createElement('span');
      caption.textContent = name;
      tile.append(thumbnail, caption);
      tile.addEventListener('click', () => seek(offsets[i]));
      return tile;
    });
    if (timeline.bedFrames) segment(3, 0, timeline.bedFrames, 'Atmosphere');
    ui.slider.max = String(end - 1);
    ui.strip.replaceChildren(...tiles);
    ui.tracks.replaceChildren(...lanes);
  }

  function drawViewer() {
    if (target.photo) {
      app.drawPhoto(ui.canvas, target.photo);
      return;
    }
    const frame = target.timeline.view.frame;
    app.draw(ui.canvas, target.timeline, frame);
    ui.slider.value = String(frame);
    ui.slider.setAttribute('aria-valuetext', app.tc(frame));
    ui.time.textContent = app.tc(frame);
    ui.head.style.left = percent(frame, Math.max(1, target.end));
  }

  function seek(frame) {
    stopPreview();
    target.timeline.view.frame = Math.max(0, Math.min(frame, target.end - 1));
    drawViewer();
  }

  function showPreviewError(message) {
    ui.previewError.textContent = message;
    ui.previewError.hidden = !message;
  }

  function stopPreview() {
    if (!preview) return;
    cancelAnimationFrame(preview.tick);
    void preview.audio?.close();
    preview = null;
    ui.play.textContent = '▶';
    ui.play.setAttribute('aria-label', 'Play preview');
  }

  async function playPreview() {
    const session = {audio: null, tick: 0};
    preview = session;
    ui.play.textContent = '■';
    ui.play.setAttribute('aria-label', 'Stop preview');
    showPreviewError('');
    try {
      const audio = session.audio = new AudioContext();
      await audio.resume();
      if (preview !== session) return;
      const timeline = target.timeline;
      const from = timeline.view.frame >= target.end - 1 ? 0 : timeline.view.frame;
      const source = audio.createBufferSource();
      source.buffer = app.audioBuffer(audio, timeline, {startFrame: from, endFrame: target.end});
      source.connect(audio.destination);
      const start = audio.currentTime;
      source.start(start);
      const advance = () => {
        const frame = from + Math.floor((audio.currentTime - start) * app.fps);
        if (frame >= target.end) { stopPreview(); return; }
        if (frame !== timeline.view.frame) {
          timeline.view.frame = frame;
          drawViewer();
        }
        session.tick = requestAnimationFrame(advance);
      };
      advance();
    } catch (error) {
      if (preview !== session) return;
      stopPreview();
      showPreviewError(`Preview could not play: ${error.message}`);
    }
  }

  function queueFor(projectId) {
    if (!queues.has(projectId)) queues.set(projectId, []);
    return queues.get(projectId);
  }

  function addJob() {
    const range = getRange();
    const format = (target.photo ? [png] : formats).find(item => item.extension === draft.format);
    if (!range || !format || !draft.filename.trim()) return;
    const [width, height] = draft.resolution === 'project'
      ? [target.project.settings.width, target.project.settings.height] : draft.resolution.split('x').map(Number);
    const stem = draft.filename.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/\.(webm|mp4|png)$/i, '').replace(/[. ]+$/, '');
    if (!stem) {
      ui.formError.textContent = 'Enter a file name before the extension.';
      ui.fields.filename.focus();
      return;
    }
    const {timeline, photo, project, name} = target;
    const picture = photo ? {photo: structuredClone(photo)} : {
      timeline: structuredClone({
        id: timeline.id, name, clips: timeline.clips, showTitle: timeline.showTitle,
        titleText: timeline.titleText, bedFrames: timeline.bedFrames, mix: timeline.mix,
      }),
    };
    const job = {
      id: nextId++, snapshot: {name, filename: `${stem}.${format.extension}`, width, height, range, format, ...picture},
      projectId: project.id, state: 'Queued', detail: '', progress: 0, url: '',
    };
    queueFor(project.id).push(job);
    ui.status.textContent = `${job.snapshot.filename} added to the render queue.`;
    renderQueue();
  }

  function makeJobRow(job) {
    const row = document.createElement('li');
    row.dataset.job = String(job.id);
    const title = document.createElement('strong');
    title.textContent = job.snapshot.filename;
    const meta = document.createElement('p');
    const {name, width, height, format, timeline, range} = job.snapshot;
    meta.textContent = `${name} · ${width} × ${height} · ${format.label}`;
    const status = document.createElement('p');
    status.textContent = job.detail ? `${job.state} · ${job.detail}` : job.state;
    row.append(title, meta);
    if (timeline) {
      const span = document.createElement('p');
      span.className = 'dl-job-range';
      span.textContent = `${app.tc(range[0])} – ${app.tc(range[1] - 1)}`;
      row.append(span);
    }
    row.append(status);
    if (job.state === 'Rendering') {
      const progress = document.createElement('progress');
      progress.max = 100;
      progress.value = job.progress;
      progress.setAttribute('aria-label', `Rendering ${job.snapshot.filename}`);
      row.append(progress);
    }
    const actions = document.createElement('div');
    actions.className = 'dl-job-actions';
    function button(name, action, onClick) {
      const el = Object.assign(document.createElement('button'), {type: 'button', className: 'dl-key', textContent: name});
      el.dataset.action = action;
      el.addEventListener('click', onClick);
      actions.append(el);
      return el;
    }
    if (job.state === 'Rendering') {
      button('Cancel', 'cancel', () => running?.controller.abort());
    } else {
      if (job.url) {
        const link = Object.assign(document.createElement('a'), {className: 'dl-key', href: job.url, download: job.snapshot.filename, textContent: 'Download'});
        link.dataset.action = 'download';
        actions.append(link);
      }
      if (job.state === 'Queued' || job.state === 'Canceled' || job.state === 'Failed') {
        const retry = job.state !== 'Queued';
        const render = button(retry ? 'Retry' : 'Render', retry ? 'retry' : 'render', () => run([job]));
        render.disabled = Boolean(running);
      }
      button('Remove', 'remove', () => {
        if (job.url) URL.revokeObjectURL(job.url);
        const queue = queueFor(job.projectId);
        queue.splice(queue.indexOf(job), 1);
        renderQueue();
        ui.add.focus();
      });
    }
    row.append(actions);
    return row;
  }

  function renderQueue() {
    if (app.page !== 'deliver') return;
    const queue = queueFor(app.project.id);
    const active = document.activeElement;
    const focusId = active?.closest('.dl-jobs [data-job]')?.dataset.job;
    const focusAction = focusId && active.dataset.action;
    const moveFromRenderAll = active === ui.renderAll && Boolean(running);
    ui.empty.hidden = queue.length > 0;
    ui.jobs.replaceChildren(...queue.map(makeJobRow));
    ui.renderAll.disabled = Boolean(running) || !queue.some(job => job.state === 'Queued');
    if (moveFromRenderAll) ui.jobs.querySelector('[data-action="cancel"]')?.focus();
    if (focusAction) {
      const row = ui.jobs.querySelector(`[data-job="${focusId}"]`);
      const next = row?.querySelector(`[data-action="${focusAction}"]:not(:disabled), [data-action="cancel"], [data-action="download"], [data-action="retry"]:not(:disabled)`);
      (next ?? row?.querySelector('[data-action="remove"]') ?? ui.add).focus();
    }
  }

  function updateProgress(job, progress) {
    const value = Math.floor(progress * 100);
    if (job.progress === value) return;
    job.progress = value;
    if (app.page !== 'deliver' || app.project.id !== job.projectId) return;
    const bar = ui.jobs.querySelector(`[data-job="${job.id}"] progress`);
    if (bar) bar.value = value;
  }

  async function waitForAudio(ready, signal) {
    signal.throwIfAborted();
    let timeout, abort;
    const interruption = new Promise((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, {once: true});
      timeout = setTimeout(() => reject(new Error('The browser did not start audio. Retry this render.')), 3000);
    });
    try {
      const error = await Promise.race([ready, interruption]);
      if (error) throw error;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
    }
  }

  async function run(jobs) {
    if (running || !jobs.length) return;
    stopPreview();
    const batch = running = {controller: new AbortController(), audio: null};
    const {signal} = batch.controller;
    let audioReady;
    if (jobs.some(job => job.snapshot.timeline)) {
      try {
        batch.audio = new AudioContext();
        audioReady = batch.audio.resume().then(() => null, error => error);
      } catch (error) {
        audioReady = Promise.resolve(error);
      }
    }
    try {
      for (const job of jobs) {
        if (signal.aborted) break;
        if (!queueFor(job.projectId).includes(job)) continue;
        job.state = 'Rendering';
        job.detail = '';
        job.progress = 0;
        if (app.page === 'deliver' && app.project.id === job.projectId) ui.status.textContent = `Rendering ${job.snapshot.filename}…`;
        renderQueue();
        try {
          const {photo, width, height} = job.snapshot;
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          let blob;
          if (photo) {
            app.drawPhoto(canvas, photo);
            blob = await new Promise(resolve => canvas.toBlob(resolve, png.mimeType));
          } else {
            await waitForAudio(audioReady, signal);
            signal.throwIfAborted();
            blob = await recordTimeline(canvas, batch.audio, job, signal);
          }
          signal.throwIfAborted();
          if (!blob?.size) throw new Error('The browser returned no media data.');
          job.url = URL.createObjectURL(blob);
          job.state = 'Complete';
        } catch (error) {
          job.state = signal.aborted ? 'Canceled' : 'Failed';
          job.detail = signal.aborted ? 'No file produced' : error.message;
        }
        if (app.page === 'deliver' && app.project.id === job.projectId) ui.status.textContent = `${job.snapshot.filename}: ${job.state}.`;
        if (jobs.at(-1) !== job && !signal.aborted) renderQueue();
      }
    } finally {
      if (batch.audio) void batch.audio.close();
      running = null;
      renderQueue();
    }
  }

  function recordTimeline(canvas, audio, job, signal) {
    const {timeline, range: [from, to], format} = job.snapshot;
    const seconds = (to - from) / app.fps;
    const destination = audio.createMediaStreamDestination();
    const source = audio.createBufferSource();
    source.buffer = app.audioBuffer(audio, timeline, {startFrame: from, endFrame: to});
    source.connect(destination);
    const picture = canvas.captureStream();
    const video = picture.getVideoTracks()[0];
    const mix = destination.stream.getAudioTracks()[0];
    const stream = new MediaStream([video, mix]);

    return new Promise((resolve, reject) => {
      const chunks = [];
      let recorder, timer = 0, watchdog = 0, audioStart, deadline, frame = from;
      let settled = false, stopping = false;
      function finish(error, blob) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(watchdog);
        signal.removeEventListener('abort', cancel);
        audio.removeEventListener('statechange', audioStateChanged);
        if (recorder && recorder.state !== 'inactive') recorder.stop();
        if (audioStart !== undefined) source.stop();
        source.disconnect();
        for (const track of stream.getTracks()) track.stop();
        if (error) reject(error);
        else resolve(blob);
      }
      function cancel() { finish(signal.reason); }
      function stop() {
        stopping = true;
        clearTimeout(timer);
        clearTimeout(watchdog);
        watchdog = setTimeout(() => finish(new Error('The browser did not finish encoding. Retry this render.')), 3000);
        recorder.stop();
      }
      function audioStateChanged() {
        if (audio.state !== 'running') finish(new Error('Audio recording was interrupted. Retry to render the same queued job.'));
      }
      function nextFrame() {
        try {
          if (performance.now() > deadline) {
            finish(new Error('The recording clock stopped advancing. Retry this render.'));
            return;
          }
          const elapsed = audio.currentTime - audioStart;
          if (elapsed > (frame + 1 - from) / app.fps + .15) {
            finish(new Error('The browser could not keep up. Keep this tab visible or retry at a lower resolution.'));
            return;
          }
          if (elapsed >= seconds && frame === to - 1) {
            stop();
            return;
          }
          if (frame < to - 1 && elapsed >= (frame + 1 - from) / app.fps) {
            app.draw(canvas, timeline, ++frame);
          }
          updateProgress(job, Math.min(elapsed / seconds, .99));
          timer = setTimeout(nextFrame, Math.max(4, ((frame + 1 - from) / app.fps - (audio.currentTime - audioStart)) * 1000));
        } catch (error) {
          finish(error);
        }
      }
      try {
        recorder = new MediaRecorder(stream, {mimeType: format.mimeType, videoBitsPerSecond: 8_000_000});
        recorder.addEventListener('start', () => {
          if (!settled && !stopping) clearTimeout(watchdog);
        }, {once: true});
        recorder.addEventListener('dataavailable', event => {
          if (!settled && event.data.size) chunks.push(event.data);
        });
        recorder.addEventListener('error', event => finish(event.error));
        recorder.addEventListener('stop', () => {
          if (settled) return;
          const type = chunks[0]?.type || recorder.mimeType;
          if (!type.toLowerCase().startsWith(`video/${format.extension}`)) {
            finish(new Error('The browser returned a different format than the one requested.'));
            return;
          }
          finish(null, new Blob(chunks, {type}));
        }, {once: true});
        signal.addEventListener('abort', cancel, {once: true});
        audio.addEventListener('statechange', audioStateChanged);
        recorder.start();
        watchdog = setTimeout(() => finish(new Error('The browser did not start recording. Retry this render.')), 3000);
        // Submit both tracks before waiting for recorder events. Some browsers emit
        // \"start\" only after the encoder receives its first samples.
        const start = audio.currentTime;
        source.start(start);
        audioStart = start;
        deadline = performance.now() + (seconds + 3) * 1000;
        app.draw(canvas, timeline, from);
        nextFrame();
      } catch (error) {
        finish(error);
      }
    });
  }

  app.register('deliver', {mount, render, leave: stopPreview, stopPrivatePlayback: stopPreview});
})();
