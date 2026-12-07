(() => {
  const {coordinateViewport, createInspectionView} = globalThis.HID.spatial;
  const byId = (id) => document.getElementById(id);
  const map = byId('roof-map');
  const world = byId('roof-world');
  const coordinate = coordinateViewport(world);
  const placeButton = byId('place-anchor');
  const form = byId('anchor-editor');
  const east = byId('anchor-east');
  const north = byId('anchor-north');
  const draftMark = byId('roof-draft');
  const save = byId('save-anchor');
  const discard = byId('discard-anchor');
  const undo = byId('undo-anchor');
  const zoomValue = byId('zoom-value');
  const status = byId('anchor-status');
  const anchors = new Map([
    ['A-04', {detail: 'West of the glazing · route side', east: 3.2, north: 2.65}],
    ['A-07', {detail: 'Between the glazing and service route', east: 8.1, north: 3.1}],
    ['A-09', {detail: 'West of the service hatch', east: 11.9, north: 1.45}]
  ]);
  const marks = [...map.querySelectorAll('[data-anchor]')];
  const drafts = new Map();
  const history = [];
  let selected = 'A-04';
  let placing = false;
  let zoom = 1;

  const translate = (position) => `translate(${100 + 40 * position.east} ${346 - 40 * position.north})`;
  const round = (position) => (Math.round(position * 20) / 20).toFixed(2);

  function paintPosition() {
    for (const mark of marks) {
      mark.setAttribute('transform', translate(anchors.get(mark.dataset.anchor)));
      mark.setAttribute('aria-pressed', String(mark.dataset.anchor === selected));
    }
    const existing = anchors.get(selected);
    const draft = drafts.get(selected);
    const valid = draft && form.checkValidity();
    draftMark.toggleAttribute('hidden', !valid);
    if (valid) draftMark.setAttribute('transform', translate(draft));
    save.disabled = !valid || (Number(draft.east) === existing.east && Number(draft.north) === existing.north);
    discard.disabled = !draft;
    undo.disabled = history.length === 0;
  }

  function showSelection() {
    const current = anchors.get(selected);
    const position = drafts.get(selected) ?? current;
    byId('anchor-name').textContent = marks.find((mark) => mark.dataset.anchor === selected).getAttribute('aria-label');
    byId('anchor-detail').textContent = current.detail;
    east.value = position.east;
    north.value = position.north;
    paintPosition();
  }

  function selectMark(mark) {
    selected = mark.dataset.anchor;
    showSelection();
    status.textContent = `${selected} selected.`;
  }

  function setPlacing(value) {
    placing = value;
    placeButton.setAttribute('aria-pressed', String(placing));
    map.toggleAttribute('data-placing', placing);
  }

  function setZoom(value) {
    zoom = Math.max(1, Math.min(2, value));
    world.setAttribute('transform', `translate(400 220) scale(${zoom}) translate(-400 -220)`);
    const length = 100 * zoom;
    byId('roof-scale-bg').setAttribute('width', length + 38);
    byId('roof-scale-line').setAttribute('d', `M25 400h${length}m-${length}-5v10m${length / 2}-10v10m${length / 2}-10v10`);
    byId('roof-scale-label').setAttribute('x', 25 + length);
    zoomValue.textContent = `${Math.round(zoom * 100)}%`;
  }

  const inspection = createInspectionView(map, {
    commands: {
      zoomIn: () => setZoom(zoom + 0.25),
      zoomOut: () => setZoom(zoom - 0.25),
      fit: () => setZoom(1)
    },
    keys: {'+': 'zoomIn', '=': 'zoomIn', '-': 'zoomOut', Home: 'fit'}
  });
  inspection.mountControls(byId('plan-zoom'), [
    {command: 'zoomOut', text: '−', label: 'Zoom out'},
    {command: 'zoomIn', text: '+', label: 'Zoom in'},
    {command: 'fit', text: 'Fit'}
  ], 'Plan zoom');

  map.addEventListener('click', (event) => {
    const mark = event.target.closest('[data-anchor]');
    if (!placing) {
      if (mark) selectMark(mark);
      return;
    }
    const [x, y] = coordinate.point(event);
    const e = (x - 100) / 40;
    const n = (346 - y) / 40;
    if (e < 0 || e > 14.25 || n < 0 || n > 6.75) {
      status.textContent = 'Choose a point inside the roof outline.';
      return;
    }
    drafts.set(selected, {east: round(e), north: round(n)});
    setPlacing(false);
    showSelection();
    status.textContent = `Draft position for ${selected}. Apply to move the anchor.`;
    save.focus();
  });

  map.addEventListener('keydown', (event) => {
    const mark = event.target.closest('[data-anchor]');
    if (event.key === 'Escape' && placing) {
      event.preventDefault();
      setPlacing(false);
      placeButton.focus();
      status.textContent = 'Placement cancelled.';
    } else if (mark && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      selectMark(mark);
    }
  });

  placeButton.addEventListener('click', () => {
    setPlacing(!placing);
    status.textContent = placing ? `Choose a point for ${selected}, or enter its coordinates.` : 'Placement cancelled.';
    if (placing) map.focus();
  });

  form.addEventListener('input', () => {
    drafts.set(selected, {east: east.value, north: north.value});
    paintPosition();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (save.disabled) return;
    const current = anchors.get(selected);
    history.push({id: selected, east: current.east, north: current.north});
    current.east = east.valueAsNumber;
    current.north = north.valueAsNumber;
    drafts.delete(selected);
    setPlacing(false);
    showSelection();
    status.textContent = `${selected} moved.`;
    undo.focus();
  });

  discard.addEventListener('click', () => {
    drafts.delete(selected);
    setPlacing(false);
    showSelection();
    status.textContent = `Draft for ${selected} discarded.`;
    east.focus();
  });

  undo.addEventListener('click', () => {
    const {id, east: previousEast, north: previousNorth} = history.pop();
    Object.assign(anchors.get(id), {east: previousEast, north: previousNorth});
    showSelection();
    status.textContent = `Restored the previous position of ${id}.`;
    if (undo.disabled) east.focus();
  });

  showSelection();
})();
