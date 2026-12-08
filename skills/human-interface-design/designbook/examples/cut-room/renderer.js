(() => {
  'use strict';

  const app = window.resolve;
  const width = 640, height = 360;
  const sourceCanvas = document.createElement('canvas');
  const workCanvas = document.createElement('canvas');
  sourceCanvas.width = workCanvas.width = width;
  sourceCanvas.height = workCanvas.height = height;
  const work = workCanvas.getContext('2d', {willReadFrequently: true});
  let blurScratch;

  function black(ctx, canvas) {
    ctx.fillStyle = '#101012';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function blurPass(input, output, lines, count, lineStep, pixelStep, radius) {
    const divisor = radius * 2 + 1;
    for (let line = 0; line < lines; line++) {
      const start = line * lineStep;
      for (let channel = 0; channel < 3; channel++) {
        const base = start + channel;
        let sum = input[base] * (radius + 1);
        for (let k = 1; k <= radius; k++) sum += input[base + Math.min(k, count - 1) * pixelStep];
        for (let index = 0; index < count; index++) {
          output[base + index * pixelStep] = sum / divisor;
          sum += input[base + Math.min(index + radius + 1, count - 1) * pixelStep]
            - input[base + Math.max(index - radius, 0) * pixelStep];
        }
      }
    }
  }

  function blur(data, radius) {
    blurScratch ??= new Uint8ClampedArray(data.length);
    blurPass(data, blurScratch, height, width, width * 4, 4, radius);
    blurPass(blurScratch, data, width, height, 4, width * 4, radius);
  }

  function gradePixels(data, {offset, saturation}) {
    const delta = offset * 255;
    for (let p = 0; p < data.length; p += 4) {
      const r = data[p], g = data[p + 1], b = data[p + 2];
      const luma = r * .2126 + g * .7152 + b * .0722;
      const base = luma * (1 - saturation) + delta;
      data[p] = base + r * saturation;
      data[p + 1] = base + g * saturation;
      data[p + 2] = base + b * saturation;
    }
  }

  function processedPicture(sourceId, frame, zoom, x, y, fusion, grade) {
    paint(sourceCanvas, sourceId, frame);
    let result = sourceCanvas;
    const reframed = zoom !== 1 || x !== 0 || y !== 0;
    if (reframed || fusion?.length || grade) {
      if (reframed) black(work, workCanvas);
      work.drawImage(sourceCanvas, width * ((1 - zoom) / 2 + x), height * ((1 - zoom) / 2 + y), width * zoom, height * zoom);
      if (fusion?.length || grade) {
        const image = work.getImageData(0, 0, width, height);
        for (const node of fusion ?? []) {
          if (node.type === 'blur' && node.value > 0) blur(image.data, Math.min(40, Math.max(1, Math.round(node.value))));
        }
        if (grade) gradePixels(image.data, grade);
        work.putImageData(image, 0, 0);
      }
      result = workCanvas;
    }
    return result;
  }

  function copyPicture(canvas, image) {
    const output = canvas.getContext('2d');
    output.save();
    output.globalCompositeOperation = 'copy';
    output.drawImage(image, 0, 0, canvas.width, canvas.height);
    output.restore();
  }

  function clipPicture(clip, sourceFrame, draftZoom, bypass) {
    const zoom = bypass?.zoom ? 1 : draftZoom ?? clip.zoom;
    const fusion = bypass === true || bypass?.fusion ? null : clip.fusion;
    const grade = bypass === true || bypass?.grade ? null : activeGrade(clip.grade);
    return processedPicture(clip.sourceId, sourceFrame, zoom, 0, 0, fusion, grade);
  }

  function drawClip(canvas, clip, sourceFrame, {draftZoom, bypass = false} = {}) {
    copyPicture(canvas, clipPicture(clip, sourceFrame, draftZoom, bypass));
    canvas.setAttribute('aria-label', `${app.sources[clip.sourceId].name}, source ${app.tc(sourceFrame, 0)}`);
  }

  function activeGrade(grade) {
    return grade && (grade.offset !== 0 || grade.saturation !== 1) ? grade : null;
  }

  function drawDissolve(canvas, timeline, rightIndex, cut, frame, activeClip, options) {
    const right = timeline.clips[rightIndex];
    if (!right?.transitionFrames || rightIndex < 1 || Math.abs(frame + .5 - cut) >= right.transitionFrames / 2) return false;
    const frames = Math.min(2 * Math.floor(right.transitionFrames / 2), app.transitionLimit(timeline, right.id));
    const first = cut - frames / 2;
    if (frame < first || frame >= first + frames) return false;

    const left = timeline.clips[rightIndex - 1];
    const leftFrame = left.outFrame + frame - cut;
    const rightFrame = right.inFrame + frame - cut;
    const {draftZoom, bypass} = options ?? {};
    copyPicture(canvas, clipPicture(left, leftFrame, left === activeClip ? draftZoom : undefined, bypass));
    const incoming = clipPicture(right, rightFrame, right === activeClip ? draftZoom : undefined, bypass);
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = (frame - first + .5) / frames;
    ctx.drawImage(incoming, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    canvas.setAttribute('aria-label', `Cross Dissolve: ${app.sources[left.sourceId].name} → ${app.sources[right.sourceId].name}`);
    return true;
  }

  function draw(canvas, timeline, frame, options) {
    let offset = 0, found = false;
    for (let index = 0; index < timeline.clips.length; index++) {
      const clip = timeline.clips[index];
      const end = offset + clip.outFrame - clip.inFrame;
      if (frame >= offset && frame < end) {
        if (!drawDissolve(canvas, timeline, index, offset, frame, clip, options) &&
            !drawDissolve(canvas, timeline, index + 1, end, frame, clip, options)) {
          drawClip(canvas, clip, clip.inFrame + frame - offset, options);
        }
        found = true;
        break;
      }
      offset = end;
    }
    if (!found) {
      black(canvas.getContext('2d'), canvas);
      canvas.setAttribute('aria-label', 'No picture at playhead');
    }
    const [titleIn, titleOut] = app.titleRange;
    if (!timeline.showTitle || frame < titleIn || frame >= titleOut) return;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(canvas.width / width, canvas.height / height);
    ctx.fillStyle = '#f5e8cf';
    ctx.textAlign = 'center';
    ctx.font = '600 37px Georgia, serif';
    ctx.fillText(timeline.titleText, 320, 253, 560);
    ctx.font = '12px sans-serif';
    ctx.letterSpacing = '4px';
    ctx.fillText('EVENING LINE', 320, 276);
    ctx.restore();
  }

  function drawPhoto(canvas, photo, {bypass = false} = {}) {
    const {zoom = 1, x = 0, y = 0} = photo.crop ?? {};
    copyPicture(canvas, processedPicture(photo.sourceId, photo.frame, zoom, x, y, null, bypass ? null : activeGrade(photo.grade)));
    canvas.setAttribute('aria-label', photo.name);
  }

  const tau = 2 * Math.PI;
  const voices = [73, 118, 92, 57, 81];
  const dbGain = db => 10 ** (db / 20);
  const limit = sample => Math.max(-1, Math.min(1, sample));

  function sampleSource(sourceId, sourceTime, channel = 0) {
    if (sourceTime < 0 || sourceTime >= app.sources[sourceId].length / app.fps) return 0;
    const hz = voices[sourceId], phase = channel * .65;
    const rhythm = .64 + .36 * Math.sin(tau * .85 * sourceTime + sourceId);
    const motor = .20 * Math.sin(tau * hz * sourceTime + phase) + .061 * Math.sin(tau * hz * 2.07 * sourceTime - phase);
    const air = .025 * Math.sin(tau * 431 * sourceTime + 2 * Math.sin(tau * 31 * sourceTime + phase));
    return rhythm * motor + air;
  }

  function location(clip, sourceTime, edgeTime, channel, gain) {
    return gain * Math.min(1, edgeTime * 250) * sampleSource(clip.sourceId, sourceTime, channel);
  }

  function rail(seconds, channel, gain) {
    const phase = channel * .45;
    const chord = .125 * Math.sin(tau * 48 * seconds + phase) + .073 * Math.sin(tau * 72 * seconds - phase)
      + .043 * Math.sin(tau * 96 * seconds + phase * 2);
    return gain * chord * (.71 + .29 * Math.sin(tau * .32 * seconds));
  }

  function mixGain(timeline, track) {
    const {A1, A2} = timeline.mix;
    const strip = timeline.mix[track];
    return strip.mute || ((A1.solo || A2.solo) && !strip.solo) ? 0 : dbGain(strip.db);
  }

  function locationAt(timeline, seconds, channel, gain) {
    let remaining = seconds * app.fps;
    for (const clip of timeline.clips) {
      const size = clip.outFrame - clip.inFrame;
      if (remaining < size) {
        return location(clip, (clip.inFrame + remaining) / app.fps,
          Math.min(remaining, size - remaining) / app.fps, channel, gain * dbGain(clip.gain));
      }
      remaining -= size;
    }
    return 0;
  }

  function bedAt(seconds, end, channel, gain) {
    return seconds < end ? rail(seconds, channel, gain * Math.min(1, seconds * 250, (end - seconds) * 250)) : 0;
  }

  // Post-fader, after the timeline's mute and solo routing, before summing into Main.
  function sampleTrack(timeline, seconds, channel, track) {
    const gain = mixGain(timeline, track);
    if (!gain || seconds < 0) return 0;
    return track === 'A1' ? locationAt(timeline, seconds, channel, gain)
      : bedAt(seconds, timeline.bedFrames / app.fps, channel, gain);
  }

  function sampleAudio(timeline, seconds, channel = 0) {
    return limit(sampleTrack(timeline, seconds, channel, 'A1') + sampleTrack(timeline, seconds, channel, 'A2'));
  }

  function audioBuffer(context, timeline, {startFrame = 0, endFrame = app.length(timeline)} = {}) {
    const rate = context.sampleRate;
    const count = Math.max(1, Math.round((endFrame - startFrame) * rate / app.fps));
    const buffer = context.createBuffer(2, count, rate);
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    const locationGain = mixGain(timeline, 'A1');
    const bedGain = mixGain(timeline, 'A2');
    const bedEnd = timeline.bedFrames / app.fps;
    const offsets = app.starts(timeline);
    const gains = timeline.clips.map(clip => locationGain * dbGain(clip.gain));
    let index = 0;
    for (let i = 0; i < count; i++) {
      const seconds = startFrame / app.fps + i / rate;
      const frame = seconds * app.fps;
      while (index < timeline.clips.length && frame >= offsets[index + 1]) index++;
      const gain = gains[index];
      let l = bedGain ? bedAt(seconds, bedEnd, 0, bedGain) : 0;
      let r = bedGain ? bedAt(seconds, bedEnd, 1, bedGain) : 0;
      if (gain) {
        const clip = timeline.clips[index];
        const sourceTime = (clip.inFrame + frame - offsets[index]) / app.fps;
        const edgeTime = Math.min(frame - offsets[index], offsets[index + 1] - frame) / app.fps;
        l += location(clip, sourceTime, edgeTime, 0, gain);
        r += location(clip, sourceTime, edgeTime, 1, gain);
      }
      left[i] = limit(l);
      right[i] = limit(r);
    }
    return buffer;
  }

  Object.assign(app, {draw, drawClip, drawPhoto, sampleSource, sampleAudio, sampleTrack, audioBuffer});
})();
