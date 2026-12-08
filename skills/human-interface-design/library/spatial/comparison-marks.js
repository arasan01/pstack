(() => {
  'use strict';
  const hid = globalThis.HID ??= {};
  const spatial = hid.spatial ??= {};

  function markBounds(strokes) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const stroke of strokes) for (const {x, y} of stroke) {
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
    return {left, top, width: right - left, height: bottom - top};
  }

  const pathOf = stroke => stroke.map(({x, y}, index) => `${index ? 'L' : 'M'}${x} ${y}`).join(' ');
  const pathMarkup = (path, closed) => `<path d="${path}${closed ? 'Z' : ''}"/>`;

  function markGeometry(tool, strokes) {
    if (!strokes[0]?.length) return '';
    if (tool === 'line' || tool === 'shape') {
      return pathMarkup(strokes.map(pathOf).join(' '), tool === 'shape');
    }
    const {left, top, width, height} = markBounds(strokes);
    return tool === 'rect' ? `<rect x="${left}" y="${top}" width="${width}" height="${height}"/>`
      : `<ellipse cx="${left + width / 2}" cy="${top + height / 2}" rx="${width / 2}" ry="${height / 2}"/>`;
  }

  function numberedMarks(marks) {
    if (!marks.length) return '';
    return `<svg class="hid-numbered-marks" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">${marks.map(({tool, strokes}, index) => {
      if (!strokes[0]?.length) return '';
      const {x, y} = strokes[0][0];
      const cx = Math.min(965, Math.max(35, x)), cy = Math.min(965, Math.max(35, y));
      const geometry = tool === 'shape' || tool === 'line'
        ? strokes.map(stroke => pathMarkup(pathOf(stroke), tool === 'shape')).join('')
        : markGeometry(tool, strokes);
      return `<g class="hid-mark-geometry${tool === 'line' ? ' hid-mark-line' : ''}">${geometry}</g><g class="hid-mark-number"><circle cx="${cx}" cy="${cy}" r="30"/><text x="${cx}" y="${cy}">${index + 1}</text></g>`;
    }).join('')}</svg>`;
  }

  Object.assign(spatial, {markBounds, markGeometry, numberedMarks});
})();
