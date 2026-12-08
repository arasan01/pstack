(() => {
  const {coordinateViewport, createInspectionView, mountReveal, mountDrag, numberedMarks} = globalThis.HID.spatial;
  const byId = (id) => document.getElementById(id);
  const constrain = (value, max) => Math.min(max, Math.max(0, value));

  const picker = byId('coordinate-sample');
  const point = picker.querySelector('circle');
  const pointValue = byId('coordinate-value');
  const coordinate = coordinateViewport(picker);
  function setPoint(x, y) {
    x = Math.round(constrain(x, 240));
    y = Math.round(constrain(y, 100));
    point.setAttribute('cx', x);
    point.setAttribute('cy', y);
    pointValue.value = `${x} × ${y}`;
  }
  picker.addEventListener('click', (event) => setPoint(...coordinate.point(event)));
  picker.addEventListener('keydown', (event) => {
    const delta = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[event.key];
    if (!delta) return;
    event.preventDefault();
    setPoint(Number(point.getAttribute('cx')) + delta[0], Number(point.getAttribute('cy')) + delta[1]);
  });

  const drawing = byId('inspection-sample');
  const directionLabel = byId('inspection-sample-label');
  const ctx = drawing.getContext('2d');
  const viewer = createInspectionView(drawing, {
    commands: {front: () => showDirection('front'), end: () => showDirection('end')},
    keys: {'1': 'front', '2': 'end'}
  });
  const buttons = viewer.mountControls(byId('inspection-sample-tools'), [
    {command: 'front', text: 'Front'}, {command: 'end', text: 'End'}
  ], 'View direction');
  function showDirection(direction) {
    const front = direction === 'front';
    const width = front ? 190 : 77;
    const left = (330 - width) / 2;
    ctx.clearRect(0, 0, 330, 116);
    ctx.fillStyle = '#d4dce5';
    ctx.strokeStyle = '#354b61';
    ctx.lineWidth = 2;
    ctx.fillRect(left, 36, width, 45);
    ctx.strokeRect(left, 36, width, 45);
    ctx.beginPath();
    if (front) {
      ctx.arc(119, 59, 9, 0, 2 * Math.PI);
      ctx.moveTo(220, 59);
      ctx.arc(211, 59, 9, 0, 2 * Math.PI);
    } else {
      ctx.moveTo(165, 36);
      ctx.lineTo(165, 81);
    }
    ctx.stroke();
    for (const [name, button] of buttons) button.setAttribute('aria-pressed', String(name === direction));
    directionLabel.value = `B-17 · ${front ? 'Front' : 'End'}`;
  }
  showDirection('front');

  const revealStage = byId('reveal-sample');
  let value = 50;
  const paintReveal = () => reveal.render({value});
  const reveal = mountReveal(revealStage, {
    clip: byId('reveal-sample-rect'), label: 'Compare layouts',
    change(next) { value = next; paintReveal(); }
  });
  new ResizeObserver(paintReveal).observe(revealStage);
  paintReveal();

  const rail = byId('drag-sample');
  const track = rail.querySelector('.catalog-track');
  const stop = track.querySelector('.catalog-stop');
  const railValue = byId('drag-sample-position');
  let saved = 50;
  let draft = saved;
  function paintRail() {
    stop.style.left = `${draft}%`;
    railValue.value = `${draft} cm`;
  }
  const drag = mountDrag(track, {
    start(event) {
      if (!event.isPrimary || event.button !== 0 || event.target !== stop) return null;
      track.focus({preventScroll: true});
      return track.clientWidth;
    },
    move(_event, length, {dx, moved}) {
      if (!moved) return;
      draft = Math.round(constrain(saved + 100 * dx / length, 100));
      paintRail();
    },
    end() { saved = draft; },
    cancel() { draft = saved; paintRail(); }
  });
  function stepRail(delta) {
    drag.cancel();
    saved = draft = constrain(saved + delta, 100);
    paintRail();
  }
  track.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') drag.cancel();
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      stepRail(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  for (const button of rail.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => stepRail(Number(button.dataset.step)));
  }
  paintRail();

  const specimen = byId('mark-sample');
  const markControls = byId('mark-sample-tools');
  const markLegend = byId('mark-sample-legend');
  const chip = {tool: 'ellipse', strokes: [[{x: 330, y: 335}, {x: 535, y: 620}]]};
  const fracture = {tool: 'line', strokes: [[{x: 579, y: 507}, {x: 669, y: 627}, {x: 611, y: 751}]]};
  function showMarks(both) {
    specimen.querySelector('.hid-numbered-marks')?.remove();
    specimen.insertAdjacentHTML('beforeend', numberedMarks(both ? [chip, fracture] : [chip]));
    markLegend.children[1].hidden = !both;
    for (const button of markControls.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String((button.dataset.marks === 'both') === both));
    }
  }
  for (const button of markControls.querySelectorAll('button')) {
    button.addEventListener('click', () => showMarks(button.dataset.marks === 'both'));
  }
  showMarks(true);
})();
