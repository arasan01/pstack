(() => {
  'use strict';
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const spacing = .01;
  const durationOf = segments => segments.length ? segments.at(-1).start + segments.at(-1).duration : 0;
  const followScale = (flex, tempo) => flex.follow && flex.sourceTempo > 0 ? flex.sourceTempo / tempo : 1;

  // Marker coordinates are seconds before tempo follow. Region positions are in sixteenth notes.
  function flexPlaybackSegments(region, sourceDuration, projectTempo) {
    if (!(sourceDuration > 0)) return [];
    const flex = region.flex;
    const scale = flex ? followScale(flex, projectTempo) : 1;
    const parts = [];
    let source = 0, target = 0;
    function push(nextSource, nextTarget) {
      const duration = (nextTarget - target) * scale;
      parts.push({source, start: target * scale, duration, rate: (nextSource - source) / duration});
      source = nextSource;
      target = nextTarget;
    }
    for (const marker of flex?.markers ?? []) {
      if (marker.source > source && marker.source < sourceDuration && marker.target > target && marker.target < sourceDuration) {
        push(marker.source, marker.target);
      }
    }
    push(sourceDuration, sourceDuration);
    return parts;
  }

  function outputAt(segments, source) {
    const segment = segments.find((part, index) => index + 1 === segments.length || segments[index + 1].source > source);
    return segment.start + (source - segment.source) / segment.rate;
  }

  function sourceAt(segments, target) {
    const segment = segments.find((part, index) => index + 1 === segments.length || segments[index + 1].start > target);
    return segment.source + (target - segment.start) * segment.rate;
  }

  function analyzeAudio(pcm, rate, start, duration) {
    const origin = Math.round(start * rate);
    const end = Math.min(pcm.length, Math.round((start + duration) * rate));
    const hop = Math.max(1, Math.round(rate * .005));
    const envelope = new Float32Array(Math.ceil(Math.max(0, end - origin) / hop));
    const peaks = new Float32Array(envelope.length);
    let loudest = 0;
    for (let frame = 0; frame < envelope.length; frame++) {
      const first = origin + frame * hop, last = Math.min(end, first + hop);
      let power = 0;
      for (let i = first; i < last; i++) {
        const sample = pcm[i];
        power += sample * sample;
        peaks[frame] = Math.max(peaks[frame], Math.abs(sample));
      }
      envelope[frame] = Math.sqrt(power / (last - first));
      loudest = Math.max(loudest, envelope[frame]);
    }
    const transients = [];
    const refractory = Math.ceil(.095 * rate / hop);
    let previous = -refractory;
    for (let f = 0; f < envelope.length; f++) {
      const level = envelope[f];
      const preceding = Math.max(envelope[f - 1] ?? 0, envelope[f - 2] ?? 0);
      if (f - previous < refractory || level < Math.max(.001, loudest * .065) || level - preceding < loudest * .052 || level < 1.35 * preceding) continue;
      // Refine the envelope frame to the first sample above the local attack threshold.
      let i = origin + f * hop;
      const stop = Math.min(i + hop, end);
      while (i + 1 < stop && Math.abs(pcm[i]) < Math.max(preceding * 1.5, level * .35)) i++;
      transients.push((i - origin) / rate);
      previous = f;
    }
    // Deliberately conservative: only a steady succession of attacks yields a tempo.
    const intervals = transients.slice(1).map((time, i) => time - transients[i]);
    const sorted = intervals.slice().sort((a, b) => a - b);
    const period = sorted[Math.floor(sorted.length / 2)];
    const stable = intervals.filter(gap => Math.abs(gap - period) <= period * .06);
    const tempo = stable.length >= 3 && stable.length / intervals.length >= .85 && period >= .25 && period <= 1.5
      ? Math.round((60 * stable.length / stable.reduce((sum, value) => sum + value, 0)) * 100) / 100 : null;
    return {transients, tempo, peaks, frameRate: rate / hop};
  }

  const node = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), {className: cls, textContent: text});
  function button(text, onClick, id) {
    return Object.assign(node('button', '', text), {type: 'button', onclick: onClick, id: id ?? ''});
  }
  function svg(tag, attributes) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }
  function labeled(text, control, unit = '') {
    const label = node('label', 'fx-field');
    label.append(node('span', '', text), control);
    if (unit) label.append(node('span', 'fx-unit', unit));
    return label;
  }
  function number(id, options) {
    return Object.assign(node('input'), {type: 'number', id, ...options});
  }
  const seconds = value => `${value.toFixed(3)} s`;

  function peakAt(peaks, rate, start, end) {
    let peak = 0;
    const last = Math.min(peaks.length, Math.ceil(end * rate));
    for (let i = Math.max(0, Math.floor(start * rate)); i < last; i++) peak = Math.max(peak, peaks[i]);
    return peak;
  }

  // Scan the PCM once, then warp the source peak envelope during gestures.
  function wavePath({peaks, frameRate}, segments, viewport, bins) {
    const values = new Float32Array(bins);
    let i = 0;
    for (const part of segments) {
      const end = part.start + part.duration;
      for (; i < bins && (i / bins) * viewport < end; ++i) {
        const left = (i / bins) * viewport, right = ((i + 1) / bins) * viewport;
        const first = part.source + (Math.max(left, part.start) - part.start) * part.rate;
        const last = part.source + (Math.min(right, end) - part.start) * part.rate;
        values[i] = Math.max(values[i], peakAt(peaks, frameRate, first, last));
        if (right > end) break;
      }
    }
    let path = '';
    for (let x = 0; x < bins; x++) {
      const height = Math.min(48, values[x] * 49).toFixed(2);
      path += `M${(x + .5) * (1000 / bins)} ${50 - height}v${height * 2}`;
    }
    return path;
  }

  function createFlexEditor({store, audio}) {
    let current;
    let preview;
    const analyses = new WeakMap();
    const stopPreview = () => {
      if (preview && (preview.pending || audio.preview?.kind === 'flex')) audio.stopPreview();
      preview = null;
    };
    function close() {
      stopPreview();
      current = null;
    }

    function render(region, mode) {
      const panel = node('section', 'fx-panel');
      panel.setAttribute('aria-label', mode === 'tempo' ? 'Smart Tempo Editor' : 'Flex Time Editor');
      if (region.takeFolder) {
        close();
        panel.append(node('p', 'fx-empty', 'Flatten the comp in Tracks before editing its timing.'));
        return panel;
      }
      const {pcm, sampleRate: rate, duration: generatedDuration} = audio.sourcePCM(region) ?? {};
      const tempo = store.project.tempo, step = 15 / tempo;
      const sourceStart = Math.max(0, region.flex?.sourceStart ?? (region.offset ?? 0) * step);
      const bufferDuration = generatedDuration ?? pcm?.length / rate;
      const playableSteps = region.loop ? region.sourceLength ?? Infinity : Math.min(region.length, region.sourceLength ?? Infinity);
      const sourceDuration = Math.min(bufferDuration - sourceStart, region.flex?.sourceDuration ?? playableSteps * step);
      if (!(sourceDuration > 0)) {
        close();
        panel.append(node('p', 'fx-empty', 'This region has no retained audio to analyze.'));
        return panel;
      }
      const version = JSON.stringify([region.id, region.flex, region.offset, region.sourceLength, region.length, region.loop, sourceStart, sourceDuration]);
      if (current?.version !== version || current.pcm !== pcm) {
        stopPreview();
        const flex = region.flex ?? {sourceTempo: null, tempoSource: 'manual', follow: false, markers: [], sourceStart, sourceDuration, bufferDuration};
        current = {version, pcm, flex: structuredClone(flex), selected: null};
      }
      const draft = current;
      const key = `${sourceStart}:${sourceDuration}:${rate}`;
      let analysis = analyses.get(pcm);
      if (analysis?.key !== key) {
        analysis = {...analyzeAudio(pcm, rate, sourceStart, sourceDuration), key};
        analyses.set(pcm, analysis);
      }
      const isTempo = mode === 'tempo';
      const head = node('div', 'fx-toolbar');
      const controls = node('div', 'fx-controls');
      const footer = node('div', 'fx-footer');
      const status = node('output', 'fx-status');
      status.setAttribute('aria-live', 'polite');
      const sourceName = store.project.audioSources?.find(source => source.id === region.sourceId)?.name ?? region.name;
      const identity = node('div', 'fx-source', sourceName);
      identity.title = sourceName;
      head.append(node('strong', 'fx-mode', isTempo ? 'Smart Tempo' : 'Flex Time'), identity);
      const analyze = button('Analyze', () => {
        const bpm = analysis.tempo;
        if (bpm !== null) {
          draft.flex.sourceTempo = bpm;
          draft.flex.tempoSource = 'detected';
          sourceTempo.value = bpm;
        }
        draft.message = bpm === null ? 'No steady pulse found. Enter the source BPM manually.' : `Estimated ${bpm} BPM from source attacks. Confirm or enter the source BPM.`;
        update();
      }, 'fx-analyze');
      const compareSource = button('Preview Source', () => audition(true), 'fx-preview-source');
      const compareResult = button('Preview Result', () => audition(false), 'fx-preview-result');
      if (isTempo) head.append(analyze);
      const algorithm = node('span', 'fx-algorithm', 'Speed (FX)');
      algorithm.title = 'Speed and pitch change together.';
      head.append(algorithm, compareSource, compareResult);
      const sourceTempo = number('fx-source-tempo', {min: '20', max: '400', step: 'any', value: draft.flex.sourceTempo ?? '', placeholder: '—'});
      const follow = node('select');
      follow.id = 'fx-follow';
      follow.setAttribute('aria-label', 'Follow Project Tempo');
      follow.add(new Option('Off', 'off'));
      follow.add(new Option('On', 'on'));
      follow.value = draft.flex.follow ? 'on' : 'off';
      sourceTempo.oninput = () => {
        const bpm = sourceTempo.valueAsNumber;
        draft.flex.sourceTempo = sourceTempo.value && sourceTempo.validity.valid && Number.isFinite(bpm) ? bpm : null;
        draft.flex.tempoSource = 'manual';
        draft.message = null;
        update();
      };
      follow.onchange = () => { draft.flex.follow = follow.value === 'on'; draft.message = null; update(); };
      controls.append(labeled('Source BPM', sourceTempo));
      const changeOctave = factor => {
        sourceTempo.value = Number((draft.flex.sourceTempo * factor).toFixed(6));
        sourceTempo.oninput();
      };
      const slower = button('÷2', () => changeOctave(.5));
      slower.setAttribute('aria-label', 'Halve Source Tempo');
      const faster = button('×2', () => changeOctave(2));
      faster.setAttribute('aria-label', 'Double Source Tempo');
      if (isTempo) controls.append(slower, faster);
      controls.append(labeled('Follow Project Tempo', follow), node('span', 'fx-project-tempo', `Project ${tempo} BPM`));
      const markerSource = number('fx-add-time', {min: spacing, max: Math.max(spacing, sourceDuration - spacing), step: 'any', placeholder: 's'});
      const insert = button('Add Marker', () => {
        const time = markerSource.valueAsNumber;
        if (!Number.isFinite(time)) return;
        selectMarker(time);
        update();
        markers.querySelector('[aria-pressed=true]')?.focus();
      }, 'fx-add-marker');
      markerSource.oninput = () => { insert.disabled = !markerSource.validity.valid || !markerSource.value; };
      markerSource.onkeydown = event => {
        if (event.key === 'Enter') { event.preventDefault(); insert.click(); }
      };
      const target = number('fx-marker-time', {min: '0', step: 'any'});
      const markerLabel = node('span', 'fx-marker-source');
      const remove = button('Delete Marker', () => removeMarker(draft.selected), 'fx-delete-marker');
      const reset = button('Reset Markers', () => { draft.flex.markers.length = 0; draft.selected = null; update(); }, 'fx-reset-markers');
      target.onchange = () => {
        if (Number.isFinite(target.valueAsNumber)) moveMarker(draft.selected, target.valueAsNumber);
        update();
      };
      target.onkeydown = event => {
        if (event.key === 'Enter') { event.preventDefault(); target.blur(); }
      };
      if (!isTempo) controls.append(labeled('Add at', markerSource, 's'), insert, markerLabel, labeled('Marker at', target, 's'), remove, reset);
      const apply = button('Apply Changes', commit, 'fx-apply');
      const resetTiming = button('Reset Timing', () => {
        Object.assign(draft.flex, {follow: false, sourceTempo: null, tempoSource: 'manual', markers: []});
        draft.selected = null;
        draft.message = null;
        follow.value = 'off';
        sourceTempo.value = '';
        update();
      }, 'fx-reset-timing');
      resetTiming.title = 'Clear markers and source tempo; apply to restore unwarped region editing.';
      const cancel = button('Cancel', () => {
        close();
        store.render();
      }, 'fx-cancel');
      apply.className = 'fx-primary';
      footer.append(status, resetTiming, cancel, apply);
      const overview = node('div', 'fx-overview');
      const ruler = node('div', 'fx-ruler');
      const viewport = node('div', 'fx-viewport');
      const title = node('div', 'fx-strip', region.name);
      const canvas = node('div', 'fx-canvas');
      const waveform = svg('svg', {viewBox: '0 0 1000 100', preserveAspectRatio: 'none', 'aria-hidden': 'true'});
      const display = svg('path', {class: 'fx-wave'});
      waveform.append(svg('path', {class: 'fx-axis', d: 'M0 50H1000'}), display);
      const grid = node('div', 'fx-grid');
      const markers = node('div', 'fx-markers');
      canvas.setAttribute('aria-label', isTempo ? 'Fitted waveform' : 'Flex waveform');
      canvas.classList.toggle('fx-editable', !isTempo);
      const sourceCursor = node('i', 'fx-cursor');
      const resultCursor = node('i', 'fx-cursor');
      sourceCursor.hidden = resultCursor.hidden = true;
      canvas.append(grid, waveform, markers, resultCursor);
      viewport.append(ruler, title, canvas);
      panel.append(head, controls, overview, viewport, footer);
      const baseWave = flexPlaybackSegments({}, sourceDuration, tempo);
      const sourceImage = svg('svg', {viewBox: '0 0 1000 100', preserveAspectRatio: 'none', 'aria-hidden': 'true'});
      const sourceDisplay = svg('path', {class: 'fx-wave'});
      sourceImage.append(sourceDisplay);
      overview.append(sourceImage, node('span', '', `Source · ${seconds(sourceDuration)}`), sourceCursor);

      function draftRegion(original = false) {
        const flex = original ? {...draft.flex, follow: false, markers: []} : draft.flex;
        const result = {...region, flex};
        if (original) {
          result.length = sourceDuration / step;
          result.loop = false;
          result.fadeIn = result.fadeOut = 0;
        } else if (!region.loop) {
          // Retain later end trims: scale the current destination window, not the full source.
          const previousFit = region.flex ? followScale(region.flex, tempo) : 1;
          result.length *= followScale(flex, tempo) / previousFit;
        }
        return result;
      }

      function problem() {
        if (!sourceTempo.validity.valid) return 'Enter a source tempo from 20 to 400 BPM.';
        if (draft.flex.follow && !draft.flex.sourceTempo) return 'Enter the source BPM, or analyze a steady pulse, before turning on Smart Tempo.';
        const result = draftRegion();
        if (store.project.regions.includes(region) && result.length > region.length + 1e-7) {
          const finish = result.start + result.length;
          if (finish > store.project.bars * 16 + 1e-7 || store.project.regions.some(other =>
            other.id !== region.id && other.trackId === region.trackId && other.start >= region.start && other.start < finish - 1e-7)) {
            return 'The fitted region would cross the next clip or project end. Make room in Tracks or turn Smart Tempo off.';
          }
        }
        return '';
      }

      function commit() {
        const result = draftRegion();
        if (problem()) return;
        const targetRegion = store.regionById(region.id);
        if (targetRegion !== region) return;
        // An unapplied map never reaches the project or transport; history sees one region edit.
        const accepted = structuredClone(draft.flex);
        const length = result.length;
        close();
        store.edit(isTempo ? 'Apply Smart Tempo' : 'Edit Flex Time', project => {
          const target = store.regionById(region.id, project);
          if (hasTimingEdits(accepted)) target.flex = accepted;
          else delete target.flex;
          target.length = length;
        });
      }

      function audition(original) {
        if (preview?.mode === original && (preview.pending || audio.preview?.kind === 'flex')) {
          stopPreview();
          update(false);
          return;
        }
        const result = draftRegion(original);
        result.flex = structuredClone(result.flex);
        const taking = {mode: original, pending: true, model: JSON.stringify(draft.flex)};
        preview = taking;
        audio.previewFlex(result).then(started => {
          if (preview !== taking) return;
          taking.pending = false;
          if (!started) {
            preview = null;
            draft.message = 'Audio preview could not start.';
          }
          if (panel.isConnected) update(false);
        }).catch(error => {
          if (preview !== taking) return;
          preview = null;
          draft.message = error.message;
          if (panel.isConnected) update(false);
        });
        update(false);
      }

      let segments, extent, scale;
      let activeDrag;
      function moveMarker(index, outputTime) {
        if (index === null) return;
        const all = draft.flex.markers;
        const low = (all[index - 1]?.target ?? 0) + spacing;
        const high = (all[index + 1]?.target ?? sourceDuration) - spacing;
        if (low <= high) all[index].target = clamp(outputTime / scale, low, high);
      }
      function selectMarker(source) {
        const items = draft.flex.markers;
        const at = items.findIndex(item => item.source > source);
        const index = at === -1 ? items.length : at;
        for (const neighbor of [index - 1, index]) {
          if (items[neighbor] && Math.abs(items[neighbor].source - source) < spacing) {
            draft.selected = neighbor;
            return;
          }
        }
        const targetTime = outputAt(segments, source) / scale;
        if (source < spacing || source > sourceDuration - spacing ||
            targetTime < (items[index - 1]?.target ?? 0) + spacing || targetTime > (items[index]?.target ?? sourceDuration) - spacing) return;
        items.splice(index, 0, {source, target: targetTime});
        draft.selected = index;
      }
      function removeMarker(index) {
        draft.flex.markers.splice(index, 1);
        draft.selected = null;
        update();
      }

      function hasTimingEdits(flex) {
        return flex.sourceTempo !== null || flex.follow || flex.markers.length > 0;
      }
      function drawMarkers() {
        const position = time => `${time / extent * 100}%`;
        markers.replaceChildren();
        for (const source of analysis.transients) {
          if (source < spacing || source > sourceDuration - spacing) continue;
          const time = outputAt(segments, source);
          const tick = isTempo ? node('span', 'fx-transient') : button('', event => {
            if (event.detail) return;
            selectMarker(source);
            update();
            markers.querySelector('[aria-pressed=true]')?.focus();
          });
          tick.className = 'fx-transient';
          tick.style.left = position(time);
          if (!isTempo) {
            tick.dataset.source = source;
            tick.setAttribute('aria-label', `Add Flex marker at transient ${seconds(source)}`);
          }
          markers.append(tick);
        }
        draft.flex.markers.forEach((marker, index) => {
          const time = marker.target * scale;
          const handle = isTempo ? node('span', 'fx-anchor') : button('', () => focusMarker(index));
          handle.className = 'fx-anchor';
          handle.style.left = position(time);
          if (!isTempo) {
            handle.dataset.index = index;
            handle.setAttribute('aria-label', `Flex marker ${index + 1}: ${seconds(marker.source)} source to ${seconds(time)} output`);
            handle.setAttribute('aria-pressed', draft.selected === index);
            handle.onkeydown = event => {
              if (!['ArrowLeft', 'ArrowRight', 'Delete', 'Backspace'].includes(event.key)) return;
              event.preventDefault(); event.stopPropagation();
              if (event.key === 'Delete' || event.key === 'Backspace') {
                removeMarker(index);
                markerSource.focus();
                return;
              }
              moveMarker(index, time + (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? step : .01));
              focusMarker(index);
            };
          }
          markers.append(handle);
        });
      }

      function focusMarker(index) {
        draft.selected = index;
        update();
        markers.querySelector(`[data-index="${index}"]`)?.focus({preventScroll: true});
      }

      function drawRuler() {
        ruler.replaceChildren();
        grid.replaceChildren();
        const units = 4 * step;
        const stride = units * Math.max(1, Math.ceil(extent / units / 24));
        const barSteps = (store.project.signature?.numerator ?? 4) * 4;
        for (let t = 0; t < extent - .0001; t += stride) {
          const pos = `${100 * t / extent}%`;
          const absolute = (region.start + t / step) / barSteps;
          const label = isTempo && !draft.flex.follow ? `${t.toFixed(1)} s`
            : `${Math.floor(absolute + 1e-8) + 1}.${Math.floor((absolute % 1) * (barSteps / 4) + 1e-8) % (barSteps / 4) + 1}`;
          const tick = node('span', 'fx-tick', label);
          const line = node('span', 'fx-gridline');
          tick.style.left = line.style.left = pos;
          ruler.append(tick);
          grid.append(line);
        }
      }

      let drawnExtent, rulerTime, frame;
      function previewFrame() {
        frame = null;
        if (!panel.isConnected) return;
        const playing = audio.preview?.kind === 'flex';
        const cursor = preview?.mode ? sourceCursor : resultCursor;
        sourceCursor.hidden = !playing || cursor !== sourceCursor;
        resultCursor.hidden = !playing || cursor !== resultCursor;
        if (playing) {
          const time = audio.previewPosition() * step;
          const period = durationOf(segments);
          cursor.style.left = `${100 * (!preview?.mode && region.loop ? time % period : time) / extent}%`;
        }
        for (const [control, mode] of [[compareSource, true], [compareResult, false]]) {
          const pressed = String(preview?.mode === mode && (preview.pending || playing));
          if (control.getAttribute('aria-pressed') !== pressed) control.setAttribute('aria-pressed', pressed);
        }
        if (playing || preview?.pending) frame = requestAnimationFrame(previewFrame);
      }

      function update(redraw = true) {
        if (redraw && preview?.mode === false && preview.model !== JSON.stringify(draft.flex)) stopPreview();
        segments = flexPlaybackSegments(draft, sourceDuration, tempo);
        const output = durationOf(segments);
        const length = draftRegion().length * step;
        const audible = Math.min(output, length);
        extent = Math.max(sourceDuration, output, region.loop ? 0 : length);
        scale = followScale(draft.flex, tempo);
        canvas.style.setProperty('--fx-end', `${audible / extent * 100}%`);
        if (redraw) {
          if (drawnExtent !== extent) {
            sourceDisplay.setAttribute('d', wavePath(analysis, baseWave, extent, 420));
            rulerTime = null;
            drawnExtent = extent;
          }
          if (rulerTime !== draft.flex.follow) {
            drawRuler();
            rulerTime = draft.flex.follow;
          }
          display.setAttribute('d', wavePath(analysis, segments, extent, 640));
          drawMarkers();
        }
        const marker = draft.flex.markers[draft.selected];
        markerLabel.textContent = marker ? `Source ${seconds(marker.source)}` : '';
        target.disabled = remove.disabled = !marker;
        target.value = marker ? (marker.target * scale).toFixed(3) : '';
        reset.disabled = !draft.flex.markers.length;
        insert.disabled = !markerSource.validity.valid || !markerSource.value;
        faster.disabled = !draft.flex.sourceTempo || draft.flex.sourceTempo > 200;
        slower.disabled = !draft.flex.sourceTempo || draft.flex.sourceTempo < 40;
        resetTiming.disabled = !hasTimingEdits(draft.flex);
        const error = problem();
        const original = region.flex;
        const unchanged = original ? JSON.stringify(original) === JSON.stringify(draft.flex)
          : !hasTimingEdits(draft.flex);
        apply.disabled = unchanged || Boolean(error);
        compareResult.disabled = !sourceTempo.validity.valid || (draft.flex.follow && !draft.flex.sourceTempo);
        if (frame === undefined) frame = requestAnimationFrame(previewFrame);
        else if (panel.isConnected && frame === null) previewFrame();
        status.textContent = error || draft.message || (isTempo
          ? `${draft.flex.sourceTempo ? (draft.flex.tempoSource === 'detected' ? 'Estimated pulse' : 'Manual tempo') : 'Source tempo not set'} · ${seconds(sourceDuration)} → ${seconds(audible)}${region.loop ? ' per pass' : ''}`
          : draft.selected === null ? `${analysis.transients.length} transients · Click the waveform to place a marker.` : 'Drag or use ← / → to move the marker.');
      }

      function timeAt(event) {
        const bounds = canvas.getBoundingClientRect();
        return (event.clientX - bounds.left) / bounds.width * extent;
      }
      if (!isTempo) {
        canvas.onpointerdown = event => {
          if (event.button !== 0 || activeDrag) return;
          const time = timeAt(event);
          if (time < 0 || time >= durationOf(segments)) return;
          event.preventDefault();
          activeDrag = {pointer: event.pointerId, downX: event.clientX, before: structuredClone(draft.flex.markers), selected: draft.selected};
          const handle = event.target.closest('.fx-anchor');
          if (handle) {
            draft.selected = Number(handle.dataset.index);
          } else {
            draft.selected = null;
            const at = sourceAt(segments, time);
            const hit = event.target.closest('.fx-transient');
            const tolerance = 9 * extent / canvas.clientWidth;
            let source = hit ? Number(hit.dataset.source) : at;
            if (!hit) {
              let nearest = tolerance;
              for (const transient of analysis.transients) {
                const distance = Math.abs(outputAt(segments, transient) - time);
                if (distance < nearest) { source = transient; nearest = distance; }
              }
            }
            selectMarker(source);
          }
          if (draft.selected === null) { activeDrag = null; update(); return; }
          activeDrag.origin = draft.flex.markers[draft.selected].target * scale;
          activeDrag.width = canvas.clientWidth;
          canvas.setPointerCapture(event.pointerId);
          update();
        };
        canvas.onpointermove = event => {
          if (activeDrag?.pointer !== event.pointerId) return;
          const delta = (event.clientX - activeDrag.downX) * extent / activeDrag.width;
          if (Math.abs(event.clientX - activeDrag.downX) < 2 && !activeDrag.moved) return;
          activeDrag.moved = true;
          moveMarker(draft.selected, activeDrag.origin + delta);
          update();
        };
        canvas.onpointerup = event => {
          if (activeDrag?.pointer !== event.pointerId) return;
          activeDrag = null;
          markers.querySelector('[aria-pressed=true]')?.focus({preventScroll: true});
        };
        canvas.onlostpointercapture = () => {
          if (!activeDrag) return;
          draft.flex.markers = activeDrag.before;
          draft.selected = activeDrag.selected;
          activeDrag = null;
          update();
        };
      }
      panel.onkeydown = event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        if (activeDrag) canvas.releasePointerCapture(activeDrag.pointer);
        else cancel.click();
      };
      update();
      return panel;
    }
    return {render, close};
  }

  window.BeatFlex = {createFlexEditor, flexPlaybackSegments};
})();
