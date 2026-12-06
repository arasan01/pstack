(() => {
  const clamp = (value, end) => Math.max(0, Math.min(end, value));
  const seconds = (value) => `${value} s`;
  const round = (value, places) => Number(value.toFixed(places));

  function sample(keys, time) {
    if (!keys.length) return null;
    let before = keys[0];
    if (time <= before.time) return before.value;
    for (let i = 1; i < keys.length; i++) {
      const after = keys[i];
      if (time <= after.time) {
        const fraction = (time - before.time) / (after.time - before.time);
        return before.value * (1 - fraction) + after.value * fraction;
      }
      before = after;
    }
    return before.value;
  }

  function sameClip(before, after) {
    return before === after || (before.name === after.name && before.length === after.length &&
      before.keys.length === after.keys.length && before.keys.every((key, index) =>
        key.time === after.keys[index].time && key.value === after.keys[index].value));
  }

  window.SceneAnimation = function (root, { commit, preview, report, positionLimit }) {
    root.classList.add('scene-animation');
    root.innerHTML = `
      <div class="sa-empty">No AnimationPlayer clip in this scene.</div>
      <section class="sa-editor" aria-label="AnimationPlayer" hidden>
        <div class="sa-toolbar">
          <div class="sa-transport" role="group" aria-label="Animation playback">
            <button type="button" data-animation-action="play" aria-label="Play animation" title="Play animation"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2.5 13.5 8 5 13.5Z"/></svg></button>
            <button type="button" data-animation-action="pause" aria-label="Pause animation" title="Pause animation"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zm5 0h3v10H9z"/></svg></button>
            <button type="button" data-animation-action="stop" aria-label="Stop animation" title="Stop animation and restore the scene pose"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h10v10H3z"/></svg></button>
          </div>
          <label class="sa-number sa-scrub"><input type="number" aria-label="Playhead time" data-animation-field="scrub" min="0" step="0.01" value="0"><span aria-hidden="true">s</span></label>
          <div class="sa-clip"><span>AnimationPlayer</span><strong class="sa-clip-name"></strong></div>
          <span class="sa-duration" title="Animation length"></span>
        </div>
        <div class="sa-work">
          <div class="sa-timeline" role="group" aria-label="Animation timeline">
            <div class="sa-track-labels">
              <div class="sa-track-heading"><button type="button" data-animation-action="insert" title="Insert a key at the playhead"><span aria-hidden="true">◆</span> Insert Key</button></div>
              <div class="sa-target"><span aria-hidden="true">◈</span><strong class="sa-target-name"></strong></div>
              <div class="sa-property">Position X</div>
            </div>
            <div class="sa-time-area">
              <div class="sa-time-axis">
                <div class="sa-ruler" data-animation-ruler tabindex="0" role="slider" aria-label="Timeline ruler" aria-valuemin="0" aria-valuenow="0"><div class="sa-ticks" aria-hidden="true"></div></div>
                <div class="sa-object-lane" aria-hidden="true"></div>
                <div class="sa-keys" role="group" aria-label="Position X keyframes"></div>
                <div class="sa-playhead" aria-hidden="true"></div>
              </div>
            </div>
          </div>
          <form class="sa-key-edit" aria-label="Keyframe Inspector" novalidate>
            <div class="sa-key-heading">Keyframe <span>Inspector</span></div>
            <div class="sa-key-fields" hidden>
              <label><span>Time</span><span class="sa-number"><input type="number" aria-label="Key time" aria-describedby="animation-key-error" data-animation-field="key-time" min="0" step="0.01"><span aria-hidden="true">s</span></span></label>
              <label><span>Value · X</span><span class="sa-number"><input type="number" aria-label="Key value" aria-describedby="animation-key-error" data-animation-field="key-value" min="${-positionLimit}" max="${positionLimit}" step="0.01"><span aria-hidden="true">m</span></span></label>
              <button type="submit" data-animation-action="apply">Apply Key</button>
            </div>
            <div class="sa-key-hint">Select a diamond to edit its time or value.</div>
            <div class="sa-key-error" id="animation-key-error" role="status"></div>
          </form>
        </div>
        <div class="sa-status"><span>Linear interpolation</span><output data-animation-preview aria-live="off"></output></div>
      </section>`;

    const $ = (selector) => root.querySelector(selector);
    const empty = $('.sa-empty');
    const editor = $('.sa-editor');
    const clipName = $('.sa-clip-name');
    const targetName = $('.sa-target-name');
    const duration = $('.sa-duration');
    const axis = $('.sa-time-axis');
    const ruler = $('[data-animation-ruler]');
    const ticks = $('.sa-ticks');
    const keys = $('.sa-keys');
    const form = $('.sa-key-edit');
    const fields = $('.sa-key-fields');
    const hint = $('.sa-key-hint');
    const error = $('.sa-key-error');
    const output = $('[data-animation-preview]');
    const [scrub, keyTime, keyValue] = root.querySelectorAll('[data-animation-field]');
    const [play, pause, stop, insert] = root.querySelectorAll('[data-animation-action]');
    let clip = null;
    let target = null;
    let sceneId = null;
    let selectedTime = null;
    let cursor = 0;
    let previewing = false;
    let playing = false;
    let frame = null;
    let scrubPointer = null;
    let enabled = false;

    function stopClock() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      playing = false;
    }

    function renderTransport() {
      play.setAttribute('aria-pressed', String(playing));
      pause.setAttribute('aria-disabled', String(!playing));
      stop.setAttribute('aria-disabled', String(!previewing));
      editor.dataset.animationState = playing ? 'playing' : previewing ? 'previewing' : 'stopped';
    }

    function drawCursor(updateNumber = true) {
      axis.style.setProperty('--sa-playhead', `${clip.length ? 100 * cursor / clip.length : 0}%`);
      if (updateNumber) scrub.value = cursor;
      ruler.setAttribute('aria-valuenow', String(cursor));
      ruler.setAttribute('aria-valuetext', seconds(cursor));
      const value = previewing ? sample(clip.keys, cursor) : null;
      const x = value ?? target.position[0];
      output.value = `${value === null ? 'Scene pose' : 'Preview'} · X ${Number(x.toFixed(3))} m`;
      output.dataset.value = x;
      return value;
    }

    function seek(time, updateNumber = true) {
      stopClock();
      cursor = clamp(time, clip.length);
      previewing = true;
      renderTransport();
      preview(drawCursor(updateNumber));
    }

    function drawTicks() {
      ticks.replaceChildren();
      const segments = 4;
      for (let i = 0; i <= segments; i++) {
        const tick = document.createElement('span');
        tick.textContent = seconds(clip.length * i / segments);
        tick.style.left = `${i / segments * 100}%`;
        ticks.append(tick);
      }
      duration.textContent = `Length ${seconds(clip.length)}`;
      scrub.max = keyTime.max = clip.length;
      ruler.setAttribute('aria-valuemax', String(clip.length));
    }

    function keyButton(time) {
      return keys.querySelector(`[data-animation-key="${time}"]`);
    }

    function drawKeys() {
      const focused = document.activeElement;
      const focusedKey = keys.contains(focused);
      const existing = new Map([...keys.children].map((button) => [Number(button.dataset.animationKey), button]));
      let next = keys.firstElementChild;
      for (const key of clip.keys) {
        const button = existing.get(key.time) ?? document.createElement('button');
        existing.delete(key.time);
        button.type = 'button';
        button.dataset.animationKey = key.time;
        button.style.left = `${clip.length ? 100 * key.time / clip.length : 0}%`;
        button.title = `Key at ${seconds(key.time)} · X ${key.value} m`;
        button.setAttribute('aria-label', `Key at ${seconds(key.time)}`);
        button.setAttribute('aria-pressed', String(key.time === selectedTime));
        if (button !== next) keys.insertBefore(button, next);
        next = button.nextElementSibling;
      }
      for (const button of existing.values()) button.remove();
      if (focusedKey && document.activeElement !== focused) {
        (keys.contains(focused) ? focused : keyButton(selectedTime) ?? ruler).focus({ preventScroll: true });
      }
    }

    function showError(message, input) {
      error.textContent = message;
      keyTime.removeAttribute('aria-invalid');
      keyValue.removeAttribute('aria-invalid');
      if (input) {
        input.setAttribute('aria-invalid', 'true');
        input.focus();
      }
    }

    function drawKeyEditor() {
      const key = clip.keys.find(({ time }) => time === selectedTime);
      const fieldFocused = fields.contains(document.activeElement);
      fields.hidden = !key;
      hint.hidden = Boolean(key);
      keyTime.value = key?.time ?? '';
      keyValue.value = key?.value ?? '';
      showError('');
      if (!key && fieldFocused) ruler.focus({ preventScroll: true });
    }

    function selectKey(time) {
      if (selectedTime !== time) {
        keyButton(selectedTime)?.setAttribute('aria-pressed', 'false');
        selectedTime = time;
        keyButton(time)?.setAttribute('aria-pressed', 'true');
        drawKeyEditor();
      }
      seek(time);
    }

    function endScrub() {
      const pointer = scrubPointer;
      scrubPointer = null;
      if (pointer !== null && ruler.hasPointerCapture(pointer)) ruler.releasePointerCapture(pointer);
    }

    function pausePlayback() {
      if (!playing) return;
      stopClock();
      renderTransport();
    }

    function suspend() {
      endScrub();
      stopClock();
      const clear = previewing;
      previewing = false;
      enabled = false;
      if (clip) {
        renderTransport();
        drawCursor();
      }
      if (clear) preview(null);
    }

    function render(next) {
      if (!next.clip || !next.target) {
        const hadFocus = editor.contains(document.activeElement);
        suspend();
        clip = target = selectedTime = null;
        empty.textContent = next.clip ? 'The Position X track target is not in this scene.' : 'No AnimationPlayer clip in this scene.';
        editor.hidden = true;
        empty.hidden = false;
        if (hadFocus) {
          empty.tabIndex = -1;
          empty.focus({ preventScroll: true });
        }
        return;
      }
      const sameTrack = clip && next.sceneId === sceneId && next.target.id === target.id;
      const clipChanged = !sameTrack || !sameClip(clip, next.clip);
      if (!sameTrack) {
        suspend();
        cursor = 0;
        selectedTime = null;
      }
      if (clipChanged && sameTrack && selectedTime !== null && !next.clip.keys.some(({ time }) => time === selectedTime)) {
        // Keys are addressed by time. History may move the selected key or remove an insertion.
        let replacement;
        if (clip.keys.length === next.clip.keys.length) {
          const previousTimes = new Set(clip.keys.map(({ time }) => time));
          const newKeys = next.clip.keys.filter(({ time }) => !previousTimes.has(time));
          if (newKeys.length === 1) replacement = newKeys[0];
        }
        replacement ??= next.clip.keys.reduce((best, key) =>
          !best || Math.abs(key.time - selectedTime) < Math.abs(best.time - selectedTime) ? key : best, null);
        if (cursor === selectedTime && replacement) cursor = replacement.time;
        selectedTime = replacement?.time ?? null;
      }
      clip = next.clip;
      target = next.target;
      targetName.textContent = target.name;
      sceneId = next.sceneId;
      enabled = true;
      empty.hidden = true;
      editor.hidden = false;
      if (clipChanged) {
        stopClock();
        cursor = clamp(cursor, clip.length);
        clipName.textContent = clip.name;
        clipName.title = clip.name;
        drawTicks();
        drawKeys();
        drawKeyEditor();
      }
      renderTransport();
      const value = drawCursor(clipChanged || document.activeElement !== scrub);
      if (clipChanged && previewing) preview(value);
    }

    function setKeys(nextKeys, time, label) {
      stopClock();
      selectedTime = time;
      cursor = time;
      previewing = true;
      nextKeys.sort((a, b) => a.time - b.time);
      commit({ ...clip, keys: nextKeys }, label);
    }

    play.addEventListener('click', () => {
      if (!enabled || playing) return;
      if (cursor >= clip.length) cursor = 0;
      playing = previewing = true;
      const start = performance.now() - cursor * 1000;
      function advance(now) {
        cursor = clamp(Math.round(now - start) / 1000, clip.length);
        if (cursor < clip.length) frame = requestAnimationFrame(advance);
        else { stopClock(); renderTransport(); }
        preview(drawCursor());
      }
      renderTransport();
      frame = requestAnimationFrame(advance);
      preview(drawCursor());
    });
    pause.addEventListener('click', pausePlayback);
    stop.addEventListener('click', () => {
      if (!previewing) return;
      stopClock();
      previewing = false;
      cursor = 0;
      renderTransport();
      drawCursor();
      preview(null);
    });

    scrub.addEventListener('input', () => {
      if (Number.isFinite(scrub.valueAsNumber)) seek(scrub.valueAsNumber, false);
    });
    scrub.addEventListener('change', () => drawCursor());
    scrub.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (Number.isFinite(scrub.valueAsNumber)) seek(scrub.valueAsNumber);
      else drawCursor();
    });

    function scrubAt(event) {
      const bounds = ruler.getBoundingClientRect();
      const time = clamp((event.clientX - bounds.left) / bounds.width * clip.length, clip.length);
      seek(Math.abs(clip.length - time) < 0.005 ? clip.length : Math.round(time * 100) / 100);
    }
    ruler.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || scrubPointer !== null) return;
      scrubPointer = event.pointerId;
      ruler.focus({ preventScroll: true });
      ruler.setPointerCapture(event.pointerId);
      scrubAt(event);
    });
    ruler.addEventListener('pointermove', (event) => {
      if (scrubPointer === event.pointerId) scrubAt(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      ruler.addEventListener(type, (event) => { if (scrubPointer === event.pointerId) endScrub(); });
    }
    ruler.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const step = event.shiftKey ? .1 : .01;
      let time;
      switch (event.key) {
        case 'Home': time = 0; break;
        case 'End': time = clip.length; break;
        case 'ArrowLeft': case 'ArrowDown': time = round(cursor - step, 10); break;
        case 'ArrowRight': case 'ArrowUp': time = round(cursor + step, 10); break;
        default: return;
      }
      event.preventDefault();
      seek(time);
    });

    keys.addEventListener('click', (event) => {
      const button = event.target.closest('[data-animation-key]');
      if (button) selectKey(Number(button.dataset.animationKey));
    });
    keys.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = event.key === 'ArrowLeft' ? 'previousElementSibling' : event.key === 'ArrowRight' ? 'nextElementSibling' : null;
      if (!direction) return;
      event.preventDefault();
      const next = event.target[direction];
      if (!next) return;
      next.focus();
      selectKey(Number(next.dataset.animationKey));
    });
    insert.addEventListener('click', () => {
      const time = cursor;
      const existing = clip.keys.find((key) => key.time === time);
      if (existing) {
        selectKey(existing.time);
        showError(`A key already exists at ${seconds(cursor)}.`);
        return;
      }
      const value = sample(clip.keys, time) ?? target.position[0];
      setKeys([...clip.keys, { time, value: round(value, 10) }], time, `Insert animation key at ${seconds(time)}`);
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!enabled || selectedTime === null) return;
      const time = keyTime.valueAsNumber;
      const value = keyValue.valueAsNumber;
      if (!Number.isFinite(time) || time < 0 || time > clip.length) {
        showError(`Enter a time from 0 to ${seconds(clip.length)}.`, keyTime);
        return;
      }
      if (!Number.isFinite(value) || Math.abs(value) > positionLimit) {
        showError(`Enter a Position X value from ${-positionLimit} to ${positionLimit} m.`, keyValue);
        return;
      }
      if (time !== selectedTime && clip.keys.some((key) => key.time === time)) {
        showError(`A key already exists at ${seconds(time)}.`, keyTime);
        return;
      }
      const selected = clip.keys.find((key) => key.time === selectedTime);
      if (time === selected.time && value === selected.value) {
        drawKeyEditor();
        return;
      }
      setKeys(clip.keys.map((key) => key === selected ? { time, value } : key), time, `Edit animation key at ${seconds(time)}`);
    });
    form.addEventListener('input', () => showError(''));
    form.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || selectedTime === null) return;
      event.preventDefault();
      event.stopPropagation();
      drawKeyEditor();
      report('Key edit discarded.');
    });

    return { render, suspend, pause: pausePlayback };
  };
})();
