'use strict';

const SubtitleSpectrum = (() => {
  const windowSize = 512;
  const bins = windowSize / 2;
  const hann = Float32Array.from({length: windowSize}, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / windowSize));
  const cos = Float32Array.from({length: bins}, (_, i) => Math.cos(-2 * Math.PI * i / windowSize));
  const sin = Float32Array.from({length: bins}, (_, i) => Math.sin(-2 * Math.PI * i / windowSize));
  const reverse = new Uint16Array(windowSize);
  for (let i = 1; i < windowSize; i++) reverse[i] = (reverse[i >> 1] >> 1) | ((i & 1) * bins);
  const colors = [[8, 11, 27], [24, 49, 124], [15, 116, 159], [26, 163, 109], [189, 175, 56], [241, 137, 55], [253, 218, 126]];
  const palette = Array.from({length: 256}, (_, i) => {
    const at = i * (colors.length - 1) / 255;
    const segment = Math.min(colors.length - 2, Math.floor(at));
    return colors[segment].map((value, channel) => Math.round(value + (colors[segment + 1][channel] - value) * (at - segment)));
  });

  function transform(real, imaginary) {
    for (let width = 2; width <= windowSize; width *= 2) {
      const half = width / 2, stride = windowSize / width;
      for (let offset = 0; offset < windowSize; offset += width) {
        for (let j = 0, k = 0; j < half; j++, k += stride) {
          const a = offset + j, b = a + half;
          const re = real[b] * cos[k] - imaginary[b] * sin[k];
          const im = real[b] * sin[k] + imaginary[b] * cos[k];
          real[b] = real[a] - re; imaginary[b] = imaginary[a] - im;
          real[a] += re; imaginary[a] += im;
        }
      }
    }
  }

  function analyze(channels, rate) {
    const length = channels[0].length;
    const columns = Math.min(2400, Math.max(1, Math.ceil(length / (rate * .012))));
    const duration = length / rate;
    const canvas = document.createElement('canvas');
    canvas.width = columns;
    canvas.height = bins;
    const context = canvas.getContext('2d');
    const image = context.createImageData(columns, bins);
    const real = new Float32Array(windowSize), imaginary = new Float32Array(windowSize);
    const power = new Float32Array(bins);
    const rows = Uint16Array.from({length: bins}, (_, y) => {
      const fraction = 1 - y / (bins - 1);
      return Math.round(Math.expm1(fraction * Math.log1p(bins - 1)));
    });
    for (let x = 0; x < columns; x++) {
      const start = Math.floor((x + .5) * length / columns) - bins;
      power.fill(0);
      for (const pcm of channels) {
        imaginary.fill(0);
        for (let i = 0; i < windowSize; i++) real[reverse[i]] = (pcm[start + i] ?? 0) * hann[i];
        transform(real, imaginary);
        for (let i = 0; i < bins; i++) power[i] += real[i] ** 2 + imaginary[i] ** 2;
      }
      for (let y = 0; y < bins; y++) {
        const decibels = 10 * Math.log10(power[rows[y]] / (bins ** 2 * channels.length));
        const color = palette[Math.round(255 * Math.max(0, Math.min(1, (decibels + 74) / 68)))];
        const offset = (y * columns + x) * 4;
        image.data[offset] = color[0]; image.data[offset + 1] = color[1];
        image.data[offset + 2] = color[2]; image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return {canvas, duration};
  }

  function paint(context, analysis, start, span, width, top, height) {
    const {canvas, duration} = analysis;
    const shown = Math.min(span, duration - start);
    if (shown <= 0 || height <= 0) return;
    context.drawImage(canvas, start / duration * canvas.width, 0, shown / duration * canvas.width, canvas.height,
      0, top, shown / span * width, height);
  }
  return {analyze, paint};
})();
