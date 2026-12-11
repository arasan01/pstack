(() => {
const get = id => document.getElementById(id);
const original = get('original');
const adjusted = get('adjusted');
const histogram = get('hist');
const probe = get('pixel-probe');
const sampleBefore = get('sample-before');
const sampleAfter = get('sample-after');
const viewport = get('viewport');
const picture = get('picture');
const divider = get('divider');
const compareButton = get('compare');
const zoomControl = get('zoom');
const workspace = get('workspace');
const menu = document.querySelector('.view-menu');
const extra = get('editor-extra');
const adjustPanel = get('adjust-panel');
const modeChoices = document.querySelectorAll('input[name="mode"]');
const sourceContext = original.getContext('2d', { willReadFrequently: true });
const adjustedContext = adjusted.getContext('2d', { willReadFrequently: true });
const histogramContext = histogram.getContext('2d', { willReadFrequently: true });
const defaultEdit = {
  exposure: 0, contrast: 0, brightness: 0, saturation: 0, temperature: 0, tint: 0,
  turn: 0, ratio: 'original', trim: 0, horizontal: 0, vertical: 0, spots: [], sharpness: 0,
  colorRange: null,
  layers: [], people: {},
};
const states = new WeakMap();
const emptyView = { comparing: false, mode: 'split', split: .5, zoom: 'fit', panX: 0, panY: 0 };
let variant, state, view = { ...emptyView }, activePanel = 'adjust';
let decoded, image, imageSrc, source, result, geometry, currentFrame, frameRequest = 0;
let scale, drawWidth = 0, drawHeight = 0, offsetX = 0, offsetY = 0;
let gesture, helperPreview, request = 0;
let spotMode = false, sample, cursor, radius = 2;
let colorAim, colorPointer;
let pan, dividerPointer;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const hueWrap = value => ((value % 360) + 360) % 360;
const hueDelta = (target, source) => {
  const forward = hueWrap(target - source);
  if (Math.abs(forward - 180) < 1e-9) return 180;
  return forward > 180 ? forward - 360 : forward;
};
const hueStep = delta => {
  const rounded = Math.round(delta);
  return rounded === -180 ? 180 : rounded;
};
const targetPresets = new Map();
const pixelSample = new Uint8ClampedArray(4);
let colorInput;
const toLinear = Array.from({ length: 256 }, (_, index) => {
  const value = index / 255;
  return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
});
const histColors = ['#ed8681', '#8bca9c', '#7eade8'];
const bins = histColors.map(() => new Uint32Array(96));
const tone = new Float32Array(256);

function formatExposure(value) {
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
}

function drawHistogram() {
  const { width, height } = histogram;
  const ctx = histogramContext;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#393939';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = width / 4; x < width; x += width / 4) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = height / 3; y < height; y += height / 3) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  const peak = Math.max(1, ...bins.map(channel => Math.max(...channel)));
  for (const [index, channel] of bins.entries()) {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let i = 0; i < channel.length; i++) {
      ctx.lineTo(i * width / (channel.length - 1), height - Math.sqrt(channel[i] / peak) * (height - 9));
    }
    ctx.strokeStyle = histColors[index];
    ctx.stroke();
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = `${histColors[index]}38`;
    ctx.fill();
  }
}

function loadImage(src) {
  if (decoded?.src === src) return decoded.promise;
  const next = new Image();
  const promise = new Promise((resolve, reject) => {
    next.onload = () => resolve(next);
    next.onerror = () => reject(new Error('This image could not be opened.'));
    next.src = src;
  });
  decoded = { src, promise };
  promise.catch(() => { if (decoded?.promise === promise) decoded = undefined; });
  return promise;
}

function committed(item = variant) {
  return item.edit ?? (item.initialExposure ? { ...defaultEdit, exposure: item.initialExposure } : defaultEdit);
}
const edit = () => helperPreview ?? gesture?.value ?? state?.draft?.value ?? (variant ? committed() : defaultEdit);

function cropFor(image, settings) {
  const { naturalWidth: w, naturalHeight: h } = image;
  const { turn, ratio, trim, horizontal, vertical } = settings;
  const sideways = turn % 2;
  let cw = w, ch = h;
  if (ratio !== 'original') {
    const [rw, rh] = ratio.split(':').map(Number);
    const target = sideways ? rh / rw : rw / rh;
    cw = Math.min(w, h * target);
    ch = Math.min(h, w / target);
  }
  cw = Math.max(1, Math.round(cw * (1 - trim / 100)));
  ch = Math.max(1, Math.round(ch * (1 - trim / 100)));
  // The center controls follow the image axes after rotation.
  const shift = [[horizontal, vertical], [vertical, -horizontal], [-horizontal, -vertical], [-vertical, horizontal]][turn];
  return {
    w, h, cw, ch, turn,
    x: Math.round((w - cw) * (.5 + shift[0] / 200)),
    y: Math.round((h - ch) * (.5 + shift[1] / 200)),
    width: sideways ? ch : cw, height: sideways ? cw : ch,
  };
}

function drawCrop(ctx, image, crop, width, height) {
  ctx.clearRect(0, 0, width, height);
  if (!crop.turn) {
    if (width === crop.w && height === crop.h && crop.cw === crop.w && crop.ch === crop.h) ctx.drawImage(image, 0, 0);
    else ctx.drawImage(image, crop.x, crop.y, crop.cw, crop.ch, 0, 0, width, height);
    return;
  }
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(width / crop.width, height / crop.height);
  ctx.rotate(crop.turn * Math.PI / 2);
  ctx.drawImage(image, crop.x, crop.y, crop.cw, crop.ch, -crop.cw / 2, -crop.ch / 2, crop.cw, crop.ch);
  ctx.restore();
}

function displayPoint(point, crop) {
  const x = (point.x * crop.w - crop.x) / crop.cw;
  const y = (point.y * crop.h - crop.y) / crop.ch;
  switch (crop.turn) {
    case 1: return { x: 1 - y, y: x };
    case 2: return { x: 1 - x, y: 1 - y };
    case 3: return { x: y, y: 1 - x };
    default: return { x, y };
  }
}

function sourcePoint(point, crop) {
  let { x, y } = point;
  switch (crop.turn) {
    case 1: [x, y] = [y, 1 - x]; break;
    case 2: [x, y] = [1 - x, 1 - y]; break;
    case 3: [x, y] = [1 - y, x]; break;
  }
  return { x: (crop.x + x * crop.cw) / crop.w, y: (crop.y + y * crop.ch) / crop.h };
}

function applySpots(ctx, image, crop, spots, width, height) {
  const patch = document.createElement('canvas');
  const patchContext = patch.getContext('2d');
  const sx = width / crop.width, sy = height / crop.height;
  for (const spot of spots) {
    const center = displayPoint(spot.target, crop);
    const r = spot.radius * Math.min(crop.w, crop.h);
    const rx = r * sx, ry = r * sy;
    if (center.x * width + rx < 0 || center.x * width - rx > width ||
        center.y * height + ry < 0 || center.y * height - ry > height) continue;
    const side = Math.max(2, Math.ceil(2 * r));
    const half = side / 2;
    patch.width = patch.height = side;
    patchContext.translate(half, half);
    patchContext.rotate(crop.turn * Math.PI / 2);
    patchContext.drawImage(image, -spot.sample.x * crop.w, -spot.sample.y * crop.h);
    patchContext.resetTransform();
    patchContext.globalCompositeOperation = 'destination-in';
    const mask = patchContext.createRadialGradient(half, half, half * .35, half, half, half);
    mask.addColorStop(0, '#000');
    mask.addColorStop(1, '#0000');
    patchContext.fillStyle = mask;
    patchContext.fillRect(0, 0, side, side);
    ctx.drawImage(patch, center.x * width - rx, center.y * height - ry, 2 * rx, 2 * ry);
  }
}

function adjustPixels(src, dst, settings) {
  const { exposure, contrast, brightness, saturation, temperature, tint } = settings;
  const gain = 2 ** exposure;
  const slope = 1 + contrast / 100;
  const lift = brightness * 1.12;
  const chroma = saturation / 50;
  for (let i = 0; i < tone.length; i++) {
    const linear = toLinear[i] * gain;
    const srgb = linear <= .0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - .055;
    tone[i] = (srgb * 255 - 127.5) * slope + 127.5 + lift;
  }
  for (let i = 0; i < src.length; i += 4) {
    const red = tone[src[i]] + temperature * .42 + tint * .15;
    const green = tone[src[i + 1]] - tint * .36;
    const blue = tone[src[i + 2]] - temperature * .42 + tint * .15;
    const luminance = red * .2126 + green * .7152 + blue * .0722;
    dst[i] = red + (red - luminance) * chroma;
    dst[i + 1] = green + (green - luminance) * chroma;
    dst[i + 2] = blue + (blue - luminance) * chroma;
    dst[i + 3] = src[i + 3];
  }
}

function rgbHue(r, g, b, high, span) {
  const sector = high === r ? (g - b) / span
    : high === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return sector < 0 ? sector * 60 + 360 : sector * 60;
}

function sampleHsl(r, g, b) {
  const high = Math.max(r, g, b), low = Math.min(r, g, b), span = high - low;
  const light = (high + low) / 510;
  return [
    span ? rgbHue(r, g, b, high, span) : 0,
    span ? span / (255 - Math.abs(high + low - 255)) : 0,
    light,
  ];
}

function hslChannel(hue, light, amplitude, offset) {
  const phase = (offset + hue / 30) % 12;
  return 255 * (light - amplitude * Math.max(-1, Math.min(phase - 3, 9 - phase, 1)));
}

function recolorPixels(data, { source, target, width, softness }) {
  const shift = hueDelta(target[0], source[0]);
  const saturate = target[1] - source[1], lighten = target[2] - source[2];
  if (!shift && !saturate && !lighten) return;
  const inner = width * (1 - softness / 100);
  const feather = width - inner;
  const sourceHue = source[0];
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const high = Math.max(r, g, b), low = Math.min(r, g, b), span = high - low;
    if (span < 4) continue;
    const hue = rgbHue(r, g, b, high, span);
    const distance = Math.abs(hue - sourceHue);
    const arc = Math.min(distance, 360 - distance);
    if (arc > width) continue;
    const t = arc <= inner ? 1 : (width - arc) / feather;
    const weight = t * t * (3 - 2 * t) * Math.min(1, (span - 3) / 20);
    const light = clamp((high + low) / 510 + lighten * weight, 0, 1);
    const sat = clamp(span / (255 - Math.abs(high + low - 255)) + saturate * weight, 0, 1);
    const outHue = hueWrap(hue + shift * weight);
    const amplitude = sat * Math.min(light, 1 - light);
    data[i] = hslChannel(outHue, light, amplitude, 0);
    data[i + 1] = hslChannel(outHue, light, amplitude, 8);
    data[i + 2] = hslChannel(outHue, light, amplitude, 4);
  }
}

function pixelOffset(x, y, {width, height}) {
  const column = clamp(Math.floor((x - offsetX) / scale), 0, width - 1);
  const row = clamp(Math.floor((y - offsetY) / scale), 0, height - 1);
  return (row * width + column) * 4;
}

function showSample(label, data, index) {
  const rgb = `${data[index]} ${data[index + 1]} ${data[index + 2]}`;
  if (label.textContent === rgb) return;
  label.textContent = rgb;
  label.style.setProperty('--sample', `rgb(${rgb})`);
}

function samplePair(x, y) {
  if (!source || !scale || divider.hidden) {
    probe.hidden = true;
    return;
  }
  const index = pixelOffset(x, y, source);
  probe.hidden = !source.data[index + 3] || !result.data[index + 3];
  if (probe.hidden) return;
  showSample(sampleBefore, source.data, index);
  showSample(sampleAfter, result.data, index);
}

function sampleDivider() {
  samplePair(Math.min(viewport.clientWidth, drawWidth) * view.split, Math.min(viewport.clientHeight, drawHeight) / 2);
}

picture.addEventListener('pointermove', event => {
  if (divider.hidden || event.buttons || divider.contains(event.target)) return;
  const bounds = picture.getBoundingClientRect();
  samplePair(event.clientX - bounds.left, event.clientY - bounds.top);
});
picture.addEventListener('pointerleave', sampleDivider);
divider.addEventListener('pointerenter', sampleDivider);
divider.addEventListener('focus', sampleDivider);

function colorAt(x, y, settings) {
  const { data } = colorInput;
  const index = pixelOffset(x, y, colorInput);
  if (!data[index + 3]) return null;
  adjustPixels(data.subarray(index, index + 4), pixelSample, settings);
  const [r, g, b] = pixelSample;
  return Math.max(r, g, b) - Math.min(r, g, b) >= 4 ? sampleHsl(r, g, b) : null;
}

function sharpen({ data, width, height }, amount) {
  const src = data.slice();
  const stride = width * 4;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * stride + x * 4;
      if (src[i + 3] !== 255 || src[i - 1] !== 255 || src[i + 7] !== 255 ||
          src[i - stride + 3] !== 255 || src[i + stride + 3] !== 255) continue;
      for (let c = i; c < i + 3; c++) {
        data[c] = src[c] + amount * (src[c] - (src[c - 4] + src[c + 4] + src[c - stride] + src[c + stride]) / 4);
      }
    }
  }
}

function renderPixels(ctx, base, destination, image, crop, settings, shot) {
  let input = base;
  if (settings.spots.length) {
    ctx.putImageData(base, 0, 0);
    applySpots(ctx, image, crop, settings.spots, base.width, base.height);
    input = ctx.getImageData(0, 0, base.width, base.height);
  }
  finishPixels(ctx, input, destination, settings, crop, shot);
  return input;
}

function finishPixels(ctx, input, destination, settings, crop, shot) {
  // The Viewer and output use the same stack. Masks never touch the Before canvas.
  adjustPixels(input.data, destination.data, settings);
  if (settings.colorRange) recolorPixels(destination.data, settings.colorRange);
  if (shot.people?.length) photoPeople.apply(destination, crop, settings, shot);
  if (settings.sharpness) sharpen(destination, settings.sharpness / 50);
  if (settings.layers.length) photoLayers.apply(destination, crop, settings, shot);
  ctx.putImageData(destination, 0, 0);
}

function drawAdjustment() {
  cancelAnimationFrame(frameRequest);
  frameRequest = 0;
  if (!image) return;
  const settings = edit();
  const crop = cropFor(image, settings);
  const frame = `${crop.turn}/${crop.x}/${crop.y}/${crop.cw}/${crop.ch}`;
  if (frame !== currentFrame) {
    geometry = crop;
    currentFrame = frame;
    for (const canvas of [original, adjusted]) {
      canvas.width = crop.width;
      canvas.height = crop.height;
    }
    drawCrop(sourceContext, image, crop, crop.width, crop.height);
    source = sourceContext.getImageData(0, 0, crop.width, crop.height);
    result = adjustedContext.createImageData(crop.width, crop.height);
  }
  colorInput = renderPixels(adjustedContext, source, result, image, crop, settings, variant.shot);
  for (const channel of bins) channel.fill(0);
  const pixels = result.data;
  for (let i = 0; i < pixels.length; i += 32) {
    if (!pixels[i + 3]) continue;
    bins[0][pixels[i] * 96 >> 8]++;
    bins[1][pixels[i + 1] * 96 >> 8]++;
    bins[2][pixels[i + 2] * 96 >> 8]++;
  }
  drawHistogram();
  get('viewer-size').textContent = `${crop.width} × ${crop.height}`;
  picture.hidden = false;
  layoutPhoto();
}

function updateClip() {
  const width = Math.min(viewport.clientWidth, drawWidth);
  picture.style.setProperty('--hid-compare-position', `${view.split * 100}%`);
  const boundary = width * view.split - offsetX;
  picture.style.setProperty('--hid-compare-start', `${Math.max(0, boundary)}px`);
  picture.style.setProperty('--hid-compare-end', `${Math.max(0, drawWidth - boundary)}px`);
  picture.dataset.comparison = view.comparing ? view.mode : 'after';
  sampleDivider();
  if (!geometry) return;
  const layout = { left: offsetX, top: offsetY, width: drawWidth, height: drawHeight };
  layersController.layout?.(layout);
  peopleController.layout?.(layout);
}

function updateCompare() {
  const comparing = Boolean(variant) && view.comparing;
  const showSplit = comparing && view.mode === 'split';
  original.hidden = !comparing;
  adjusted.hidden = comparing && !showSplit;
  get('tag-before').hidden = !comparing;
  get('tag-after').hidden = !showSplit;
  if (!showSplit && document.activeElement === divider) compareButton.focus();
  divider.hidden = !showSplit;
  compareButton.setAttribute('aria-pressed', comparing);
  updateReadout();
  for (const choice of modeChoices) choice.checked = choice.value === view.mode;
  updateClip();
}

function updateReadout() {
  if (!image) return;
  const mode = !view.comparing ? 'After' : view.mode === 'split' ? 'Split View Slider' : 'Full View · Before';
  const text = state.draft ? `${mode} · Preview` : mode;
  const readout = get('readout');
  if (readout.textContent !== text) readout.textContent = text;
}

function closeMenu() {
  menu.open = false;
  menu.querySelector('summary').focus();
}

function setMode(next) {
  view.mode = next;
  view.comparing = true;
  stopEditingTools();
  updateCompare();
}

function setDivider(next) {
  view.split = clamp(next, 0, 1);
  const percent = Math.round(view.split * 100);
  divider.setAttribute('aria-valuenow', percent);
  divider.setAttribute('aria-valuetext', `${percent}% Before, ${100 - percent}% After`);
  updateClip();
}

function layoutPhoto() {
  if (!geometry) return;
  const vw = viewport.clientWidth, vh = viewport.clientHeight;
  scale = view.zoom === 'fit' ? Math.min(vw / geometry.width, vh / geometry.height, 1) : Number(view.zoom);
  drawWidth = scale * geometry.width;
  drawHeight = scale * geometry.height;
  const visibleW = Math.min(vw, drawWidth), visibleH = Math.min(vh, drawHeight);
  const edgeX = (drawWidth - visibleW) / 2, edgeY = (drawHeight - visibleH) / 2;
  view.panX = clamp(view.panX, -edgeX, edgeX);
  view.panY = clamp(view.panY, -edgeY, edgeY);
  offsetX = view.panX - edgeX;
  offsetY = view.panY - edgeY;
  picture.style.width = `${visibleW}px`;
  picture.style.height = `${visibleH}px`;
  const canPan = edgeX > 0 || edgeY > 0;
  const helperBrush = Boolean(currentController()?.brushing?.());
  picture.classList.toggle('pannable', canPan);
  if (canPan || spotMode || colorAim || helperBrush) {
    picture.tabIndex = 0;
    picture.setAttribute('aria-label', colorAim
      ? 'Pick source color; arrow keys aim, Enter samples, Escape cancels. Shift and arrows pan.'
      : spotMode
        ? 'Clone spot; arrow keys aim, Enter sets sample or target, Shift and arrows pan'
        : 'Pannable photo; use arrow keys to move the view');
  } else {
    picture.removeAttribute('tabindex');
    picture.removeAttribute('aria-label');
    if (document.activeElement === picture) zoomControl.focus({ preventScroll: true });
  }
  picture.style.setProperty('--hid-compare-layer-width', `${drawWidth}px`);
  picture.style.setProperty('--hid-compare-layer-height', `${drawHeight}px`);
  picture.style.setProperty('--hid-compare-layer-x', `${offsetX}px`);
  picture.style.setProperty('--hid-compare-layer-y', `${offsetY}px`);
  get('zoom-level').textContent = view.zoom === 'fit' ? `Fit · ${Math.round(scale * 100)}%` : `${Math.round(scale * 100)}%`;
  updateClip();
  updateSpotMarkers();
  updateColorMarker();
}

const editorPanels = new Set(['shape', 'style', 'adjust', 'retouch', 'refine']);
const styles = {
  'Warm still life': { contrast: 12, brightness: 1, saturation: 8, temperature: 24, tint: 4 },
  'Cool contrast': { contrast: 19, brightness: -5, saturation: -12, temperature: -20, tint: 8 },
  'Soft monochrome': { contrast: -9, brightness: 6, saturation: -50, temperature: 0, tint: 0 },
};
const range = (label, key, min, max) => `<div class="adjustment">
  <label for="${key}">${label}</label><input id="${key}" type="range" min="${min}" max="${max}" value="0">
  <output for="${key}">0</output>
</div>`;
adjustPanel.insertAdjacentHTML('beforebegin', `
  <div class="editor-transaction" id="editor-transaction">
    <button type="button" id="preview-changes">Preview changes</button>
    <div id="preview-actions" hidden>
      <span role="status" id="preview-status"></span>
      <button type="button" id="apply-changes">Apply</button>
      <button type="button" id="revert-changes">Revert</button>
    </div>
  </div>`);
extra.innerHTML = `
  <section data-editor-panel="adjust" aria-labelledby="white-balance-title">
    <h2 id="white-balance-title">White Balance</h2>
    ${range('Temperature', 'temperature', -50, 50)}
    ${range('Tint', 'tint', -50, 50)}
  </section>
  <section class="color-editor" data-editor-panel="adjust" aria-label="Color Editor">
    <details id="color-tool">
      <summary>Color Editor</summary>
      <div class="color-editor-tabs"><span>Advanced</span></div>
      <div class="color-editor-commands">
        <button type="button" id="color-pick" aria-pressed="false"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m13 4 3 3m-4 1 3 3m-2-2-6 6-4 2 2-4 6-6m0 0 3-4a2 2 0 0 1 3 3l-3 4"/></svg>Pick Source</button>
        <details id="color-preset-menu">
          <summary aria-label="Target Color Presets" title="Target Color Presets">☰</summary>
          <div class="color-preset-popover">
            <div id="color-preset-list" aria-label="Saved target colors"></div>
            <form id="color-save-form">
              <label for="color-preset-name">Save Current Target Color</label>
              <div><input id="color-preset-name" type="text" maxlength="32" autocomplete="off" placeholder="Preset name" required><button id="color-save" type="submit">Save</button></div>
            </form>
            <div class="color-delete-row">
              <select id="color-delete-choice" aria-label="Saved target color to delete"></select>
              <button type="button" id="color-delete">Delete</button>
            </div>
            <p id="color-preset-status" role="status" class="editor-note"></p>
          </div>
        </details>
      </div>
      <div class="color-wheel" id="color-wheel" title="Drag to set target hue and saturation; keyboard controls below">
        <svg viewBox="0 0 180 180" aria-hidden="true">
          <path id="color-target-wedge"/><path id="color-source-wedge"/>
          <circle id="color-source-dot" r="3"/><circle id="color-target-dot" r="3.5"/>
        </svg>
      </div>
      <div class="color-readouts">
        <span><i id="color-source-chip" role="img"></i>Source</span>
        <span><i id="color-target-chip" role="img"></i>Target</span>
        <button type="button" id="color-clear">Clear range</button>
      </div>
      ${range('Range', 'color-width', 8, 80)}
      ${range('Smoothness', 'color-softness', 0, 100)}
      <div class="color-amount">Amount</div>
      ${range('Hue', 'color-hue', -179, 180)}
      ${range('Saturation', 'color-saturation', -100, 100)}
      ${range('Lightness', 'color-lightness', -100, 100)}
      <p id="color-status" class="editor-note" role="status"></p>
    </details>
  </section>
  <section data-editor-panel="shape" aria-labelledby="crop-title" hidden>
    <h2 id="crop-title">Crop &amp; Rotation</h2>
    <label class="editor-row" for="crop-ratio">Aspect
      <select id="crop-ratio">
        <option value="original">Original</option><option value="1:1">1 : 1</option>
        <option value="4:5">4 : 5</option><option value="3:2">3 : 2</option>
        <option value="16:9">16 : 9</option><option value="9:16">9 : 16</option>
      </select>
    </label>
    ${range('Trim', 'trim', 0, 65)}
    ${range('Horizontal', 'horizontal', -100, 100)}
    ${range('Vertical', 'vertical', -100, 100)}
    <div class="editor-buttons">
      <button type="button" id="rotate-left" aria-label="Rotate 90 degrees left">↶ 90°</button>
      <button type="button" id="rotate-right" aria-label="Rotate 90 degrees right">↷ 90°</button>
      <button type="button" id="reset-shape">Reset crop &amp; rotation</button>
    </div>
  </section>
  <section data-editor-panel="style" aria-labelledby="styles-title" hidden>
    <h2 id="styles-title">Styles</h2>
    <div class="editor-styles">
      ${Object.keys(styles).map(name => `<button type="button" data-editor-style="${name}" aria-pressed="false">${name}</button>`).join('')}
      <button type="button" id="reset-style">Reset style controls</button>
    </div>
  </section>
  <div id="retouch-people" data-editor-panel="retouch" hidden></div>
  <section data-editor-panel="retouch" aria-labelledby="spot-title" hidden>
    <h2 id="spot-title">Spot Clone</h2>
    <p class="editor-note">Sample pixels from the image to replace a local spot.</p>
    <div class="editor-buttons">
      <button type="button" id="clone-spot" aria-pressed="false">Clone spot</button>
      <button type="button" id="remove-spot">Remove last spot</button>
    </div>
    ${range('Radius', 'spot-radius', 1, 8)}
    <p class="editor-note" id="spot-status" role="status"></p>
    <p class="editor-note">Click to sample, then click the spot to replace. With the photo focused, use the arrows to aim and Enter to place.</p>
  </section>
  <section data-editor-panel="refine" aria-labelledby="sharpen-title" hidden>
    <h2 id="sharpen-title">Sharpening</h2>
    ${range('Amount', 'sharpness', 0, 100)}
    <div class="editor-buttons"><button type="button" id="reset-sharpness">Reset sharpening</button></div>
  </section>`;

const rangeKeys = [
  'exposure', 'contrast', 'brightness', 'saturation', 'temperature', 'tint',
  'trim', 'horizontal', 'vertical', 'sharpness',
];
const percentRanges = new Set(['trim', 'horizontal', 'vertical', 'spot-radius']);
const controls = rangeKeys.map(key => get(key));
const exposureSlider = get('exposure');
const exposureEntry = get('exposure-value');
const exposureError = get('exposure-entry-error');
let studioConnected = false;
const panelSections = extra.querySelectorAll('[data-editor-panel]');
const styleButtons = extra.querySelectorAll('[data-editor-style]');
const previewButton = get('preview-changes');
const applyButton = get('apply-changes');
const revertButton = get('revert-changes');
const cropRatio = get('crop-ratio');
const spotButton = get('clone-spot');
const spotStatus = get('spot-status');
const radiusControl = get('spot-radius');
const removeSpotButton = get('remove-spot');
const undoButton = get('undo');
const redoButton = get('redo');
const fitButton = get('fit');
const actualButton = get('actual');
const compareActions = document.querySelectorAll('[data-compare]');
const sampleMarker = document.createElement('span');
const cursorMarker = document.createElement('span');
for (const [mark, name] of [[sampleMarker, 'sample'], [cursorMarker, 'cursor']]) {
  mark.className = `spot-marker spot-marker-${name}`;
  mark.setAttribute('aria-hidden', 'true');
  mark.hidden = true;
  picture.append(mark);
}
const colorTool = get('color-tool');
const colorMenu = get('color-preset-menu');
const colorWheel = get('color-wheel');
const colorPick = get('color-pick');
const colorClear = get('color-clear');
const colorSave = get('color-save');
const colorName = get('color-preset-name');
const colorDelete = get('color-delete');
const colorDeleteChoice = get('color-delete-choice');
const colorPresetList = get('color-preset-list');
const colorControls = ['width', 'softness', 'hue', 'saturation', 'lightness'].map(key => [key, get(`color-${key}`)]);
const colorMarker = document.createElement('span');
colorMarker.className = 'spot-marker spot-marker-cursor color-marker';
colorMarker.setAttribute('aria-hidden', 'true');
colorMarker.hidden = true;
picture.append(colorMarker);

function mountBridge(owner, mount) {
  return {
    mount, picture, variant: () => variant, edit: () => edit(), view: () => view,
    commit: changeEdit, preview: previewLocal, refresh: updateTools,
    redraw() {
      updateTools();
      layoutPhoto();
    },
    sourceAt(clientX, clientY) {
      const box = picture.getBoundingClientRect();
      return aimAt(clientX - box.left, clientY - box.top);
    },
    geometry: () => geometry,
    editable: () => viewerIsInteractive() && Boolean(geometry) && activePanel === owner,
    activateTool() {
      stopEditingTools(owner);
      if (view.comparing) {
        view.comparing = false;
        updateCompare();
      }
    },
  };
}

const layersController = photoLayers.mount(mountBridge('adjust', get('adjust-layers')));
const peopleController = photoPeople.mount(mountBridge('retouch', get('retouch-people')));

function currentController() {
  if (activePanel === 'adjust') return layersController;
  if (activePanel === 'retouch') return peopleController;
}

function stopEditingTools(except) {
  if (except !== 'adjust') layersController.stop?.();
  if (except !== 'retouch') peopleController.stop?.();
  if (except !== 'spot') stopSpot();
  if (except !== 'color') stopColorPick(false);
}

function previewLocal(patch) {
  helperPreview = patch ? { ...(state.draft?.value ?? committed()), ...patch } : undefined;
  if (patch) revealAdjustment();
  requestDraw();
}

function sameLocalEdit(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && sameLocalEdit(a[key], b[key]));
}

function updateRange(control, value) {
  control.value = value;
  const text = control.id === 'exposure' ? formatExposure(value) : `${value}${percentRanges.has(control.id) ? '%' : ''}`;
  control.nextElementSibling.value = text;
  control.setAttribute('aria-valuetext', control.id === 'exposure' ? `${text} EV` : text);
}

function exposurePatch(settings, value) {
  const layer = layersController.selectedLayer(settings);
  return layer ? layersController.patchLayer(layer, { exposure: value }) : { exposure: value };
}

function updateExposureEntry(settings, layer, editable) {
  const value = layer?.exposure ?? settings.exposure;
  let entry = state?.exposureEntry;
  if (entry && (entry.layerId !== layer?.id || entry.value !== value)) {
    state.exposureEntry = entry = undefined;
  }
  const text = entry?.text ?? formatExposure(value);
  // A host window switch must not normalize the text or move its selection.
  if (exposureEntry.value !== text) exposureEntry.value = text;
  exposureEntry.disabled = !editable;
  const invalid = entry?.valid === false;
  exposureError.hidden = !invalid;
  if (invalid) exposureEntry.setAttribute('aria-invalid', 'true');
  else exposureEntry.removeAttribute('aria-invalid');
  const description = [layer && 'layer-exposure-scope', invalid && exposureError.id].filter(Boolean).join(' ');
  if (description) exposureEntry.setAttribute('aria-describedby', description);
  else exposureEntry.removeAttribute('aria-describedby');
  return invalid;
}

function previewExposureEntry() {
  if (exposureEntry.disabled) return;
  const settings = edit();
  const layer = layersController.selectedLayer(settings);
  const text = exposureEntry.value;
  const decimal = text.trim().replace(',', '.').replace('−', '-');
  const value = Number(decimal);
  const valid = /^[+-]?(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(decimal) &&
    value >= Number(exposureSlider.min) && value <= Number(exposureSlider.max);
  state.exposureEntry = { text, layerId: layer?.id, value: valid ? value : layer?.exposure ?? settings.exposure, valid };
  if (!valid) {
    updateTools();
    return;
  }
  state.draft ??= { value: committed(), past: [], future: [] };
  changeEdit(exposurePatch(settings, value));
}

function sameColorRange(a, b) {
  return a === b || (!a || !b ? !a && !b
    : a.width === b.width && a.softness === b.softness
      && a.source.every((value, i) => value === b.source[i])
      && a.target.every((value, i) => value === b.target[i]));
}

const sameEdit = (one, other) => Object.keys(defaultEdit).every(key => {
  if (key === 'spots') return one.spots.length === other.spots.length && one.spots.every((spot, i) => spot === other.spots[i]);
  if (key === 'colorRange') return sameColorRange(one.colorRange, other.colorRange);
  if (key === 'layers' || key === 'people') return sameLocalEdit(one[key], other[key]);
  return one[key] === other[key];
});

function updateTools() {
  const settings = edit();
  const draft = state?.draft;
  updateReadout();
  const interactive = viewerIsInteractive();
  const editable = Boolean(image) && interactive && editorPanels.has(activePanel);
  adjustPanel.inert = extra.inert = !interactive;
  picture.dataset.toolPanel = activePanel;
  adjustPanel.hidden = activePanel !== 'adjust';
  get('editor-transaction').hidden = !editable;
  for (const section of panelSections) section.hidden = section.dataset.editorPanel !== activePanel;
  layersController.update?.();
  peopleController.update?.();
  const layer = layersController.selectedLayer(settings);
  const scope = get('layer-exposure-scope');
  scope.hidden = !layer;
  const scopeText = layer ? `Exposure: ${layer.name} · Other controls: Image Layer` : '';
  if (scope.textContent !== scopeText) scope.textContent = scopeText;
  if (layer) exposureSlider.setAttribute('aria-describedby', scope.id);
  else exposureSlider.removeAttribute('aria-describedby');
  const viewerLayerName = get('viewer-layer-name');
  const name = activePanel === 'adjust' ? layer?.name ?? 'Image Layer' : 'Image Layer';
  if (viewerLayerName.textContent !== name) viewerLayerName.textContent = name;
  for (const control of controls) {
    control.disabled = !image;
    updateRange(control, control.id === 'exposure' && layer ? layer.exposure : settings[control.id]);
  }
  const invalidExposure = updateExposureEntry(settings, layer, editable && activePanel === 'adjust');
  const editorButtons = extra.querySelectorAll('[data-editor-panel]:not(#retouch-people) button, [data-editor-panel]:not(#retouch-people) select');
  for (const button of editorButtons) button.disabled = !image;
  cropRatio.value = settings.ratio;
  for (const button of styleButtons) {
    const preset = styles[button.dataset.editorStyle];
    button.setAttribute('aria-pressed', Object.entries(preset).every(([key, value]) => settings[key] === value));
  }
  previewButton.hidden = Boolean(draft);
  get('preview-actions').hidden = !draft;
  get('preview-status').textContent = draft ? 'Preview · not applied' : '';
  applyButton.disabled = !draft || invalidExposure || sameEdit(draft.value, committed());
  undoButton.disabled = !image || !interactive || !(draft ?? state)?.past.length;
  redoButton.disabled = !image || !interactive || !(draft ?? state)?.future.length;
  zoomControl.disabled = fitButton.disabled = actualButton.disabled = !image || !interactive;
  for (const button of compareActions) button.disabled = !image || !interactive;
  for (const choice of modeChoices) choice.disabled = !image || !interactive;
  spotButton.setAttribute('aria-pressed', spotMode);
  spotButton.disabled = !geometry;
  removeSpotButton.disabled = !image || !settings.spots.length;
  radiusControl.disabled = !image;
  updateRange(radiusControl, radius);
  const count = `${settings.spots.length} ${settings.spots.length === 1 ? 'spot' : 'spots'}`;
  const status = spotMode ? `${count} · ${sample ? 'Choose the target spot.' : 'Choose a clean sample.'}` : count;
  if (spotStatus.textContent !== status) spotStatus.textContent = status;
  updateColorTool(settings.colorRange);
  if (!studioConnected && geometry && !picture.hidden && !exposureEntry.disabled) {
    studioConnected = true;
    window.StudioApp?.connect({ id: 'image-light', onState() {} });
  }
}

const colorStatus = get('color-status');
const presetStatus = get('color-preset-status');
const presetSummary = colorMenu.querySelector('summary');
const colorWedges = [
  [get('color-source-wedge'), get('color-source-dot'), get('color-source-chip')],
  [get('color-target-wedge'), get('color-target-dot'), get('color-target-chip')],
];
const wheelPoint = (hue, radius) => {
  const angle = hue * Math.PI / 180;
  return [90 + radius * Math.cos(angle), 90 - radius * Math.sin(angle)];
};
const hsl = ([hue, sat, light]) => `hsl(${hue} ${sat * 100}% ${light * 100}%)`;

function updateWedge([path, dot, chip], color, width) {
  path.toggleAttribute('hidden', !color);
  dot.toggleAttribute('hidden', !color);
  chip.style.background = color ? hsl(color) : '';
  chip.title = color ? `${Math.round(color[0])}° / ${Math.round(color[1] * 100)}% / ${Math.round(color[2] * 100)}%` : 'No selection';
  chip.setAttribute('aria-label', color ? `HSL ${chip.title}` : chip.title);
  if (!color) return;
  const [hue, sat] = color;
  const radius = 18 + sat * 62;
  const near = Math.max(8, radius - 20), far = Math.min(82, radius + 12);
  const start = hue + width, end = hue - width;
  path.setAttribute('d', `M${wheelPoint(start, near)}L${wheelPoint(start, far)}A${far} ${far} 0 0 1 ${wheelPoint(end, far)}L${wheelPoint(end, near)}A${near} ${near} 0 0 0 ${wheelPoint(start, near)}Z`);
  path.style.setProperty('--wedge-color', hsl(color));
  const [x, y] = wheelPoint(hue, radius);
  dot.setAttribute('cx', x);
  dot.setAttribute('cy', y);
  dot.setAttribute('fill', hsl(color));
}

function colorValue(key, range) {
  switch (key) {
    case 'hue': return hueStep(hueDelta(range.target[0], range.source[0]));
    case 'saturation': return (range.target[1] - range.source[1]) * 100;
    case 'lightness': return (range.target[2] - range.source[2]) * 100;
    default: return range[key];
  }
}

function updateColorTool(range, moving) {
  const editable = Boolean(image && range);
  const focused = document.activeElement;
  colorPick.setAttribute('aria-pressed', Boolean(colorAim));
  colorWheel.classList.toggle('has-range', editable);
  colorClear.disabled = colorSave.disabled = colorName.disabled = !editable;
  colorDeleteChoice.disabled = colorDelete.disabled = !image || !targetPresets.size;
  for (const button of colorPresetList.querySelectorAll('button')) button.disabled = !editable;
  const moveFocus = !editable && (focused === colorClear || colorControls.some(([, control]) => control === focused));
  for (const [key, control] of colorControls) {
    control.disabled = !editable;
    const value = editable ? Math.round(colorValue(key, range)) : 0;
    if (control !== moving) control.value = value;
    const text = !editable ? '—' : `${value}${key === 'width' || key === 'hue' ? '°' : '%'}`;
    control.nextElementSibling.value = text;
    control.setAttribute('aria-valuetext', editable ? text : 'Pick a source color first');
  }
  if (moveFocus && image && activePanel === 'adjust' && colorTool.open) colorPick.focus({ preventScroll: true });
  updateWedge(colorWedges[0], range?.source, range?.width);
  updateWedge(colorWedges[1], range?.target, range?.width);
  const instruction = colorAim ? 'Click a color, or aim with arrows and press Enter.'
    : range ? 'Target applies only to the selected hue range.' : 'Pick a source color in the Viewer.';
  if (colorStatus.textContent !== instruction) colorStatus.textContent = instruction;
}

function updateColorMarker() {
  picture.classList.toggle('color-picking', Boolean(colorAim));
  colorMarker.hidden = !colorAim;
  if (!colorAim) return;
  colorAim.x = clamp(colorAim.x, 0, picture.clientWidth);
  colorAim.y = clamp(colorAim.y, 0, picture.clientHeight);
  colorMarker.style.left = `${colorAim.x}px`;
  colorMarker.style.top = `${colorAim.y}px`;
}

function stopColorPick(focus = true) {
  if (!colorAim) return;
  colorAim = undefined;
  if (colorPointer !== undefined && picture.hasPointerCapture(colorPointer)) picture.releasePointerCapture(colorPointer);
  colorPointer = undefined;
  if (document.activeElement === picture) (focus ? colorPick : zoomControl).focus({ preventScroll: true });
  updateColorTool(edit().colorRange);
  layoutPhoto();
}

function selectSourceColor() {
  if (frameRequest) drawAdjustment();
  const sampled = colorAt(colorAim.x, colorAim.y, edit());
  if (!sampled) {
    colorStatus.textContent = 'That pixel has no distinct hue; pick a more colorful area.';
    return;
  }
  const previous = edit().colorRange;
  stopColorPick();
  changeEdit({ colorRange: { source: sampled, target: sampled, width: previous?.width ?? 29, softness: previous?.softness ?? 40 } });
}

function setColorGesture(control, colorRange) {
  gesture = { control, value: { ...edit(), colorRange } };
  if (!sameColorRange(colorRange, (state.draft?.value ?? committed()).colorRange)) revealAdjustment();
  updateColorTool(colorRange, control);
  requestDraw();
}

function cancelColorGesture(control) {
  if (gesture?.control !== control) return;
  gesture = undefined;
  updateTools();
  requestDraw();
}

for (const [key, control] of colorControls) {
  control.addEventListener('input', () => {
    const range = edit().colorRange;
    if (key === 'width' || key === 'softness') {
      setColorGesture(control, { ...range, [key]: control.valueAsNumber });
      return;
    }
    const target = [...range.target];
    const value = control.valueAsNumber;
    if (key === 'hue') target[0] = hueWrap(range.source[0] + value);
    if (key === 'saturation') target[1] = clamp(range.source[1] + value / 100, 0, 1);
    if (key === 'lightness') target[2] = clamp(range.source[2] + value / 100, 0, 1);
    setColorGesture(control, { ...range, target });
  });
  control.addEventListener('change', () => {
    if (gesture?.control === control) finishEdit(gesture.value);
  });
  control.addEventListener('pointercancel', () => cancelColorGesture(control));
}

function updateWheelTarget(event) {
  const range = edit().colorRange;
  const box = colorWheel.getBoundingClientRect();
  const x = event.clientX - box.left - box.width / 2;
  const y = box.top + box.height / 2 - event.clientY;
  const radius = Math.hypot(x, y) * 180 / box.width;
  const hue = radius > 4 ? hueWrap(Math.atan2(y, x) * 180 / Math.PI) : range.target[0];
  setColorGesture(colorWheel, { ...range, target: [hue, clamp((radius - 18) / 62, 0, 1), range.target[2]] });
}

colorWheel.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || !edit().colorRange || !viewerIsInteractive()) return;
  colorWheel.setPointerCapture(event.pointerId);
  updateWheelTarget(event);
});
colorWheel.addEventListener('pointermove', event => {
  if (gesture?.control === colorWheel && colorWheel.hasPointerCapture(event.pointerId)) updateWheelTarget(event);
});
colorWheel.addEventListener('pointerup', event => {
  if (gesture?.control === colorWheel && colorWheel.hasPointerCapture(event.pointerId)) finishEdit(gesture.value);
});
colorWheel.addEventListener('lostpointercapture', () => cancelColorGesture(colorWheel));

colorPick.addEventListener('click', () => {
  if (colorAim) { stopColorPick(); return; }
  if (!colorInput || !viewerIsInteractive()) return;
  stopEditingTools('color');
  colorAim = { x: picture.clientWidth / 2, y: picture.clientHeight / 2 };
  updateColorTool(edit().colorRange);
  layoutPhoto();
  picture.focus({ preventScroll: true });
});
colorClear.addEventListener('click', () => {
  stopColorPick();
  changeEdit({ colorRange: null });
  colorPick.focus({ preventScroll: true });
});
colorTool.addEventListener('toggle', () => {
  if (colorTool.open) return;
  colorMenu.open = false;
  stopColorPick(false);
});

function closeColorMenu() {
  colorMenu.open = false;
  presetSummary.focus({ preventScroll: true });
}

function refreshPresetMenu() {
  const deleteValue = colorDeleteChoice.value;
  colorPresetList.replaceChildren();
  colorDeleteChoice.replaceChildren();
  for (const [name, target] of targetPresets) {
    const button = document.createElement('button');
    button.type = 'button';
    const swatch = document.createElement('i');
    swatch.style.background = hsl(target);
    swatch.setAttribute('aria-hidden', 'true');
    button.append(swatch, document.createTextNode(name));
    button.addEventListener('click', () => {
      stopColorPick();
      changeEdit({ colorRange: { ...edit().colorRange, target } });
      closeColorMenu();
    });
    colorPresetList.append(button);
    colorDeleteChoice.add(new Option(name, name));
  }
  if (targetPresets.has(deleteValue)) colorDeleteChoice.value = deleteValue;
  if (!targetPresets.size) colorPresetList.textContent = 'No saved target colors';
  updateColorTool(edit().colorRange);
}

get('color-save-form').addEventListener('submit', event => {
  event.preventDefault();
  const range = edit().colorRange;
  if (!range) return;
  const name = colorName.value.trim();
  if (!name || targetPresets.has(name)) {
    presetStatus.textContent = name ? 'That preset name is already in use.' : 'Enter a preset name.';
    return;
  }
  targetPresets.set(name, [...range.target]);
  colorName.value = '';
  refreshPresetMenu();
  colorDeleteChoice.value = name;
  presetStatus.textContent = `Saved ${name}.`;
});
colorDelete.addEventListener('click', () => {
  const name = colorDeleteChoice.value;
  targetPresets.delete(name);
  refreshPresetMenu();
  presetStatus.textContent = `Deleted ${name}.`;
  if (colorDelete.disabled) presetSummary.focus({ preventScroll: true });
});
refreshPresetMenu();

function requestDraw() {
  if (!frameRequest) frameRequest = requestAnimationFrame(drawAdjustment);
}

function announceEdit() {
  document.dispatchEvent(new CustomEvent('vieweredit', { detail: variant }));
}

function changeEdit(patch) {
  helperPreview = undefined;
  finishEdit({ ...edit(), ...patch });
}

function finishEdit(next) {
  gesture = undefined;
  const owner = state.draft ?? state;
  const previous = state.draft ? owner.value : committed();
  if (!sameEdit(next, previous)) {
    owner.past.push(state.draft ? previous : variant.edit);
    owner.future.length = 0;
    if (state.draft) owner.value = next;
    else {
      variant.edit = next;
      announceEdit();
    }
  }
  revealAdjustment();
  updateTools();
  requestDraw();
}

function revealAdjustment() {
  if (!view.comparing || view.mode !== 'full') return;
  view.comparing = false;
  updateCompare();
}

function restore(redo) {
  if (!image) return;
  const draft = state.draft;
  const owner = draft ?? state;
  const from = redo ? owner.future : owner.past;
  const to = redo ? owner.past : owner.future;
  if (!from.length) return;
  stopEditingTools();
  gesture = helperPreview = undefined;
  state.exposureEntry = undefined;
  if (draft) {
    to.push(draft.value);
    draft.value = from.pop();
  } else {
    to.push(variant.edit);
    variant.edit = from.pop();
    announceEdit();
  }
  revealAdjustment();
  updateTools();
  requestDraw();
}

previewButton.addEventListener('click', () => {
  state.draft = { value: committed(), past: [], future: [] };
  stopEditingTools();
  updateTools();
  revertButton.focus();
});
applyButton.addEventListener('click', () => {
  const { value } = state.draft;
  stopEditingTools();
  state.exposureEntry = undefined;
  state.draft = undefined;
  finishEdit(value);
  previewButton.focus();
});
revertButton.addEventListener('click', () => {
  state.draft = gesture = helperPreview = undefined;
  state.exposureEntry = undefined;
  stopEditingTools();
  updateTools();
  requestDraw();
  previewButton.focus();
});
exposureEntry.addEventListener('input', event => {
  if (!event.isComposing) previewExposureEntry();
});
exposureEntry.addEventListener('compositionend', previewExposureEntry);
exposureEntry.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.isComposing || !state.exposureEntry) return;
  state.exposureEntry = undefined;
  updateTools();
  event.preventDefault();
});

exposureSlider.addEventListener('keydown', event => {
  const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
  if (!direction || event.altKey || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  state.exposureEntry = undefined;
  const settings = edit();
  const value = clamp(Math.round(exposureSlider.valueAsNumber * 100 + direction * 5) / 100, -2, 2);
  changeEdit(exposurePatch(settings, value));
});

for (const control of controls) {
  control.addEventListener('input', () => {
    if (!image) return;
    const settings = edit();
    const value = control.valueAsNumber;
    const isExposure = control === exposureSlider;
    if (isExposure) state.exposureEntry = undefined;
    const patch = isExposure ? exposurePatch(settings, value) : { [control.id]: value };
    gesture = { control, value: { ...settings, ...patch } };
    revealAdjustment();
    updateRange(control, control.valueAsNumber);
    if (isExposure) updateExposureEntry(gesture.value, layersController.selectedLayer(gesture.value), true);
    requestDraw();
  });
  control.addEventListener('change', () => {
    if (gesture?.control === control) finishEdit(gesture.value);
  });
  control.addEventListener('pointercancel', () => {
    if (gesture?.control !== control) return;
    gesture = undefined;
    updateTools();
    requestDraw();
  });
}
cropRatio.addEventListener('change', () => changeEdit({ ratio: cropRatio.value }));
get('rotate-left').addEventListener('click', () => changeEdit({ turn: (edit().turn + 3) % 4 }));
get('rotate-right').addEventListener('click', () => changeEdit({ turn: (edit().turn + 1) % 4 }));
get('reset-shape').addEventListener('click', () => changeEdit({ turn: 0, ratio: 'original', trim: 0, horizontal: 0, vertical: 0 }));
for (const button of styleButtons) button.addEventListener('click', () => changeEdit(styles[button.dataset.editorStyle]));
get('reset-style').addEventListener('click', () => changeEdit({ contrast: 0, brightness: 0, saturation: 0, temperature: 0, tint: 0 }));
get('reset-sharpness').addEventListener('click', () => changeEdit({ sharpness: 0 }));
radiusControl.addEventListener('input', () => {
  radius = radiusControl.valueAsNumber;
  updateRange(radiusControl, radius);
  updateSpotMarkers();
});
removeSpotButton.addEventListener('click', () => {
  changeEdit({ spots: edit().spots.slice(0, -1) });
  if (removeSpotButton.disabled) spotButton.focus();
});
spotButton.addEventListener('click', () => {
  if (spotMode) {
    stopSpot();
    return;
  }
  stopEditingTools('spot');
  if (view.comparing) {
    view.comparing = false;
    updateCompare();
  }
  spotMode = true;
  cursor = aimAt(picture.clientWidth / 2, picture.clientHeight / 2);
  updateTools();
  layoutPhoto();
  picture.focus();
});

function stopSpot() {
  if (!spotMode) return;
  spotMode = false;
  sample = cursor = undefined;
  if (document.activeElement === picture) (spotButton.hidden || activePanel !== 'retouch' ? zoomControl : spotButton).focus();
  updateTools();
  layoutPhoto();
}

function aimAt(x, y) {
  return sourcePoint({
    x: clamp((x - offsetX) / drawWidth, 0, 1),
    y: clamp((y - offsetY) / drawHeight, 0, 1),
  }, geometry);
}

function updateSpotMarkers() {
  picture.classList.toggle('spot-cloning', spotMode);
  for (const [mark, point] of [[sampleMarker, sample], [cursorMarker, cursor]]) {
    mark.hidden = !point;
    if (!point) continue;
    const at = displayPoint(point, geometry);
    const size = radius / 50 * Math.min(geometry.w, geometry.h) * scale;
    mark.style.left = `${offsetX + at.x * drawWidth}px`;
    mark.style.top = `${offsetY + at.y * drawHeight}px`;
    mark.style.width = mark.style.height = `${size}px`;
  }
}

function placeSpot() {
  if (!sample) {
    sample = cursor;
    updateTools();
    updateSpotMarkers();
    return;
  }
  const spot = { sample, target: cursor, radius: radius / 100 };
  sample = undefined;
  changeEdit({ spots: [...edit().spots, spot] });
}

function toggleCompare() {
  view.comparing = !view.comparing;
  if (view.comparing) stopEditingTools();
  updateCompare();
}

for (const button of compareActions) {
  button.addEventListener('click', () => {
    toggleCompare();
    if (menu.contains(button)) closeMenu();
  });
}
for (const choice of modeChoices) {
  choice.addEventListener('click', () => { setMode(choice.value); closeMenu(); });
}
document.addEventListener('pointerdown', event => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
  if (colorMenu.open && !colorMenu.contains(event.target)) colorMenu.open = false;
});
undoButton.addEventListener('click', () => restore(false));
redoButton.addEventListener('click', () => restore(true));

function changeZoom(value) {
  zoomControl.value = view.zoom = value;
  view.panX = view.panY = 0;
  layoutPhoto();
}

zoomControl.addEventListener('change', () => changeZoom(zoomControl.value));
fitButton.addEventListener('click', () => changeZoom('fit'));
actualButton.addEventListener('click', () => changeZoom('1'));
new ResizeObserver(layoutPhoto).observe(viewport);

divider.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  event.stopPropagation();
  divider.setPointerCapture(event.pointerId);
  dividerPointer = event.pointerId;
  divider.focus();
});
divider.addEventListener('pointermove', event => {
  if (!divider.hasPointerCapture(event.pointerId)) return;
  const box = picture.getBoundingClientRect();
  setDivider((event.clientX - box.left) / box.width);
});
divider.addEventListener('lostpointercapture', event => {
  if (event.pointerId === dividerPointer) dividerPointer = undefined;
});
divider.addEventListener('keydown', event => {
  const next = {
    ArrowRight: view.split + (event.shiftKey ? .1 : .02),
    ArrowLeft: view.split - (event.shiftKey ? .1 : .02),
    Home: 0, End: 1,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  event.stopPropagation();
  setDivider(next);
});

picture.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  if (!viewerIsInteractive()) return;
  if (currentController()?.pointerDown?.(event)) return;
  if (colorAim && !event.shiftKey) {
    colorPointer = event.pointerId;
    picture.setPointerCapture(colorPointer);
    picture.focus({ preventScroll: true });
    return;
  }
  if (spotMode && !event.shiftKey) {
    const box = picture.getBoundingClientRect();
    cursor = aimAt(event.clientX - box.left, event.clientY - box.top);
    picture.focus();
    placeSpot();
    return;
  }
  if (!picture.classList.contains('pannable')) return;
  picture.setPointerCapture(event.pointerId);
  picture.classList.add('panning');
  pan = { pointer: event.pointerId, x: event.clientX - view.panX, y: event.clientY - view.panY };
});
picture.addEventListener('pointermove', event => {
  if (currentController()?.pointerMove?.(event)) return;
  if (pan && picture.hasPointerCapture(event.pointerId)) {
    view.panX = event.clientX - pan.x;
    view.panY = event.clientY - pan.y;
  } else if (colorAim && (event.pointerType === 'mouse' || colorPointer === event.pointerId)) {
    const box = picture.getBoundingClientRect();
    colorAim = { x: event.clientX - box.left, y: event.clientY - box.top };
    updateColorMarker();
    return;
  } else if (spotMode && event.pointerType === 'mouse') {
    const box = picture.getBoundingClientRect();
    cursor = aimAt(event.clientX - box.left, event.clientY - box.top);
    updateSpotMarkers();
    return;
  } else return;
  layoutPhoto();
});
picture.addEventListener('pointerup', event => {
  if (currentController()?.pointerUp?.(event)) return;
  if (!colorAim || colorPointer !== event.pointerId) return;
  colorPointer = undefined;
  const box = picture.getBoundingClientRect();
  const x = event.clientX - box.left, y = event.clientY - box.top;
  if (x < 0 || y < 0 || x >= box.width || y >= box.height) return;
  colorAim = { x, y };
  updateColorMarker();
  selectSourceColor();
});
picture.addEventListener('pointercancel', event => currentController()?.pointerCancel?.(event));
picture.addEventListener('lostpointercapture', event => {
  currentController()?.pointerCancel?.(event);
  if (colorPointer === event.pointerId) colorPointer = undefined;
  pan = undefined;
  picture.classList.remove('panning');
});
picture.addEventListener('keydown', event => {
  if (event.target !== picture || !viewerIsInteractive()) return;
  if (currentController()?.keyDown?.(event)) {
    event.preventDefault();
    return;
  }
  if (colorAim && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    if (!event.repeat) selectSourceColor();
    return;
  }
  if (spotMode && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    if (!event.repeat) placeSpot();
    return;
  }
  const delta = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[event.key];
  if (!delta) return;
  event.preventDefault();
  if (colorAim && !event.shiftKey) {
    colorAim.x += delta[0] / 3;
    colorAim.y += delta[1] / 3;
    updateColorMarker();
    return;
  }
  if (spotMode && !event.shiftKey) {
    const at = displayPoint(cursor, geometry);
    cursor = aimAt(
      clamp(offsetX + at.x * drawWidth + delta[0] / 3, 0, picture.clientWidth),
      clamp(offsetY + at.y * drawHeight + delta[1] / 3, 0, picture.clientHeight),
    );
    updateSpotMarkers();
    return;
  }
  view.panX += delta[0];
  view.panY += delta[1];
  layoutPhoto();
});

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing) return;
  if (!viewerIsInteractive()) return;
  if (event.key === 'Escape' && menu.open) { closeMenu(); return; }
  if (event.key === 'Escape' && colorMenu.open) { event.preventDefault(); closeColorMenu(); return; }
  if (event.key === 'Escape' && colorAim) { event.preventDefault(); stopColorPick(); return; }
  if (event.key === 'Escape' && spotMode) { event.preventDefault(); stopSpot(); return; }
  if (event.key === 'Escape' && currentController()?.brushing?.()) {
    event.preventDefault();
    currentController().stop();
    updateTools();
    layoutPhoto();
    return;
  }
  if (!image || event.target.closest?.('input:not([type=range]), textarea, select, [contenteditable]')) return;
  if (event.target !== picture && currentController()?.keyDown?.(event)) {
    event.preventDefault();
    return;
  }
  const key = event.key.toLowerCase();
  if (key === 'y' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    if (event.repeat) return;
    if (event.shiftKey) setMode(view.mode === 'split' ? 'full' : 'split');
    else toggleCompare();
  } else if (key === 'z' && (event.metaKey || event.ctrlKey) && !event.altKey) {
    event.preventDefault();
    restore(event.shiftKey);
  }
});

function viewerIsInteractive() {
  return workspace.dataset.mode === 'edit' && workspace.dataset.preview !== 'proof' && !document.querySelector('dialog[open]');
}

const focusTargets = new Set([picture, divider, zoomControl, compareButton, exposureEntry, presetSummary, colorTool.querySelector('summary'), ...controls, ...extra.querySelectorAll('button, input, select')]);
document.addEventListener('focusin', event => {
  if (state && (focusTargets.has(event.target) || event.target.closest('#adjust-layers, #retouch-people'))) state.focus = event.target;
});

function focusSaved({ onlySaved = false } = {}) {
  if (!image || !viewerIsInteractive() || (onlySaved && !state.draft)) return false;
  const saved = state.focus;
  const exposed = saved && !saved.disabled && !saved.closest('[hidden]') && saved.offsetWidth &&
    getComputedStyle(saved).visibility === 'visible' && (saved !== picture || picture.tabIndex >= 0);
  const target = exposed ? saved : onlySaved ? null : zoomControl;
  if (!target) return false;
  target.focus({ preventScroll: true });
  return document.activeElement === target;
}

function panel(name) {
  if (name !== activePanel) {
    activePanel = name;
    stopEditingTools();
    if (name !== 'adjust') colorMenu.open = false;
  }
  updateTools();
}

let interactiveSurface = viewerIsInteractive();
new MutationObserver(() => {
  const next = viewerIsInteractive();
  if (next === interactiveSurface) return;
  interactiveSurface = next;
  if (!next) stopEditingTools();
  updateTools();
}).observe(workspace, { attributes: true, attributeFilter: ['data-mode', 'data-preview'] });

async function select(next) {
  if (next === variant) return;
  const version = ++request;
  stopEditingTools();
  colorMenu.open = false;
  if (pan && picture.hasPointerCapture(pan.pointer)) picture.releasePointerCapture(pan.pointer);
  if (dividerPointer !== undefined && divider.hasPointerCapture(dividerPointer)) divider.releasePointerCapture(dividerPointer);
  dividerPointer = undefined;
  gesture = helperPreview = pan = undefined;
  picture.classList.remove('panning');
  variant = next;
  state = next ? states.get(next) : undefined;
  if (next && !state) {
    state = { past: [], future: [] };
    states.set(next, state);
  }
  view = next ? next.view ??= { ...emptyView, comparing: Boolean(next.initialExposure) } : { ...emptyView };
  zoomControl.value = view.zoom;
  if (next && image && imageSrc === next.shot.src) {
    get('image-plane').setAttribute('aria-label', next.shot.alt || next.shot.title);
    drawAdjustment();
    updateTools();
    updateCompare();
    setDivider(view.split);
    return;
  }
  image = imageSrc = geometry = currentFrame = source = result = colorInput = undefined;
  picture.hidden = true;
  histogramContext.clearRect(0, 0, histogram.width, histogram.height);
  updateTools();
  updateCompare();
  setDivider(view.split);
  if (!next) return;
  get('readout').textContent = 'Opening image…';
  get('viewer-size').textContent = '';
  try {
    const loaded = await loadImage(next.shot.src);
    if (version !== request) return;
    image = loaded;
    imageSrc = next.shot.src;
    get('image-plane').setAttribute('aria-label', next.shot.alt || next.shot.title);
    drawAdjustment();
    updateTools();
    updateCompare();
  } catch (error) {
    if (version === request) get('readout').textContent = error.message;
  }
}

async function renderForExport(item, { width, mime, quality }) {
  const settings = committed(item);
  const image = await loadImage(item.shot.src);
  const crop = cropFor(image, settings);
  const output = document.createElement('canvas');
  output.width = width ? Math.max(1, Math.round(width)) : crop.width;
  output.height = Math.max(1, Math.round(output.width * crop.height / crop.width));
  const ctx = output.getContext('2d', { willReadFrequently: true });
  drawCrop(ctx, image, crop, output.width, output.height);
  if (settings.spots.length) applySpots(ctx, image, crop, settings.spots, output.width, output.height);
  const pixels = ctx.getImageData(0, 0, output.width, output.height);
  finishPixels(ctx, pixels, pixels, settings, crop, item.shot);
  return new Promise((resolve, reject) => {
    output.toBlob(blob => {
      if (blob && (!mime || blob.type === mime)) resolve(blob);
      else reject(new Error('This image format could not be exported.'));
    }, mime, quality);
  });
}

window.imageViewer = { select, panel, renderForExport, focusSaved };
picture.hidden = true;
updateTools();
updateCompare();
})();
