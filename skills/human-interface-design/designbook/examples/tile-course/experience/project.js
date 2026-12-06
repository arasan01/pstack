'use strict';

const ProjectWorkspace = (() => {
  const defaultName = 'L-return vestibule';
  const artifactType = 'tile-course-project';
  const extension = '.tile-course.json';
  const wallMin = 220, wallMax = 300;
  const catalog = new Map([
    ['washbasin', { name: 'Washbasin', width: 60, depth: 48, height: 85, x: 20, z: 25 }],
    ['bath', { name: 'Bath', width: 170, depth: 75, height: 55, x: 32, z: 222 }],
    ['wc', { name: 'WC', width: 38, depth: 66, height: 80, x: 345, z: 55 }],
    ['radiator', { name: 'Radiator', width: 60, depth: 12, height: 90, x: 288, z: 160 }]
  ]);

  function fresh(name = defaultName) {
    return {
      name, origin: [0, 0], pitch: 60, grout: '#716e60', floorColor: '#b7aa97',
      wallHeight: 248, wallFinishes: {}, wallOrigins: {}, wallBorders: {}, wallEdges: {}, objects: [], light: 0.75
    };
  }

  const fixtures = [
    { name: defaultName, detail: '84 cm doorway · stone floor', create: () => fresh() },
    { name: 'L-return bathroom', detail: '96 cm doorway · warm limestone · 2 sanitary objects', create() {
      return { ...fresh(this.name), floorColor: '#c8b497',
        openings: [{ id: 'door-1', kind: 'door', wall: 'North · door', start: 90, width: 96, bottom: 0, height: 211 }],
        objects: [catalogObject('bath', 'sanitary-1'), catalogObject('washbasin', 'sanitary-2')] };
    } }
  ];

  function catalogObject(kind, id) {
    const { x, z, width, depth, height } = catalog.get(kind);
    return { id, kind, x, z, width, depth, height };
  }

  const between = (value, low, high) => Number.isFinite(value) && value >= low && value <= high;
  const color = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  const nameValid = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 80 && !/[\u0000-\u001f\u007f]/u.test(value);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const identifier = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
  const point = value => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
  const roomDimensions = ['width', 'depth', 'returnX', 'returnZ'];
  const openingMeasures = ['start', 'width', 'bottom', 'height'];
  const openingLabel = opening => `${opening.kind === 'door' ? 'Door' : 'Window'} ${opening.id.replace(/^(door|window)-/, '')}`;
  const openingRecord = ({ id, kind, wall, start, width, bottom, height }) => ({ id, kind, wall, start, width, bottom, height });
  const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.z < b.z + b.depth && a.z + a.depth > b.z;

  function wallMap(value, label, project, parse) {
    if (!record(value)) throw new Error(`The saved ${label} list is invalid.`);
    const result = {};
    for (const [wall, entry] of Object.entries(value)) {
      if (!Floor.wallByName(wall, project)) throw new Error(`Unknown wall “${wall}” in the saved ${label} list.`);
      const parsed = parse(entry);
      if (!parsed) throw new Error(`The saved ${label} on ${wall} has invalid settings.`);
      result[wall] = parsed;
    }
    return result;
  }

  const namedMaterial = value => record(value) && nameValid(value.name) && color(value.color);

  function requireValid(message) {
    if (message) throw new Error(message);
  }

  function decode(text) {
    const artifact = JSON.parse(text);
    if (!record(artifact) || artifact.format !== artifactType || artifact.version !== 1 || !record(artifact.project)) {
      throw new Error('Choose a Tile Course project JSON (version 1), not a native ViSoft project.');
    }
    const { name, origin, pitch, grout, floorColor, doorWidth, wallHeight, wallFinishes, wallOrigins,
      wallBorders = {}, wallEdges = {}, objects, light, room, openings, regions } = artifact.project;
    if (!nameValid(name)) throw new Error('The project name must contain 1–80 characters.');
    if (!point(origin)) throw new Error('The saved floor starting point is invalid.');
    if (!between(pitch, 10, 150) || !color(grout) || !color(floorColor)) throw new Error('The saved floor tile settings are invalid.');
    if (!between(wallHeight, wallMin, wallMax)) throw new Error(`The shared wall height must be ${wallMin}–${wallMax} cm.`);
    if (!between(light, 0, 2)) throw new Error('The saved light value is invalid.');

    const project = { name, origin, pitch, grout, floorColor, wallHeight, light };
    if (room !== undefined) {
      if (!record(room) || !roomDimensions.every(key => Number.isFinite(room[key]))) {
        throw new Error('The saved room must define four numeric L dimensions.');
      }
      project.room = Object.fromEntries(roomDimensions.map(key => [key, room[key]]));
    }
    if (openings !== undefined) {
      if (!Array.isArray(openings)) throw new Error('The saved opening list is invalid.');
      const ids = new Set();
      project.openings = openings.map(opening => {
        if (!record(opening) || !identifier(opening.id) || ids.has(opening.id) ||
            (opening.kind !== 'door' && opening.kind !== 'window') || typeof opening.wall !== 'string' ||
            !openingMeasures.every(key => Number.isFinite(opening[key]))) {
          throw new Error('A saved opening has an invalid or repeated ID, kind, wall or measurement.');
        }
        ids.add(opening.id);
        return openingRecord(opening);
      });
    } else if (doorWidth !== undefined) {
      if (!between(doorWidth, 60, 120)) throw new Error('The legacy door width must be 60–120 cm.');
      project.doorWidth = doorWidth;
    }

    project.wallFinishes = wallMap(wallFinishes, 'wall finish', project, finish =>
      namedMaterial(finish) && between(finish.pitch, 10, 150) ?
        { name: finish.name, color: finish.color, pitch: finish.pitch } : null);
    project.wallOrigins = wallMap(wallOrigins, 'wall starting point', project, value => point(value) ? value : null);
    project.wallBorders = wallMap(wallBorders, 'wall border', project, border =>
      namedMaterial(border) && Number.isFinite(border.height) && border.height >= 1 && between(border.pitch, 1, 150) ?
        { name: border.name, color: border.color, height: border.height, pitch: border.pitch } : null);
    project.wallEdges = wallMap(wallEdges, 'wall edge profile', project, edge =>
      namedMaterial(edge) && (edge.side === 'start' || edge.side === 'end') ?
        { name: edge.name, color: edge.color, side: edge.side } : null);

    if (!Array.isArray(objects)) throw new Error('The saved sanitary list is invalid.');
    const ids = new Set();
    const placed = [];
    for (const object of objects) {
      if (!record(object) || !identifier(object.id) || ids.has(object.id) || !catalog.has(object.kind)) {
        throw new Error('A sanitary object has an invalid or repeated ID or an unknown kind.');
      }
      const { id, kind, x, z, width, depth, height } = object;
      const part = { id, kind, x, z, width, depth, height };
      if (![x, z].every(Number.isFinite) || ![width, depth, height].every(value => Number.isFinite(value) && value >= 1)) {
        throw new Error(`${catalog.get(kind).name} (${id}) has invalid dimensions or coordinates.`);
      }
      if (placed.some(other => overlaps(part, other))) throw new Error(`${catalog.get(kind).name} (${id}) overlaps another object.`);
      ids.add(id);
      placed.push(part);
    }
    project.objects = placed;
    requireValid(Floor.validateRoom(project));
    if (regions !== undefined) {
      requireValid(TileRegions.validate({ ...project, regions }));
      project.regions = regions.map(({ id, name, x, z, width, depth, origin, pitch, color }) =>
        ({ id, name, x, z, width, depth, origin, pitch, color }));
    }
    return project;
  }

  const snapshot = project => JSON.stringify(project);
  const artifactName = name => `${name.replace(/[<>:"/\\|?*]/g, '-').replace(/[ .]+$/g, '') || 'Tile Course'}${extension}`;
  let ctx, projectPanel, roomPanel, objectPanel, saved, lastProject, currentSnapshot;

  function snapshotFor(project) {
    if (project !== lastProject) {
      lastProject = project;
      currentSnapshot = snapshot(project);
    }
    return currentSnapshot;
  }

  function refs(root) {
    return Object.fromEntries(Array.from(root.querySelectorAll('[id]'), node => [node.id, node]));
  }

  function option(value, text) {
    const item = document.createElement('option');
    item.value = value;
    item.textContent = text;
    return item;
  }

  function mountProject(root) {
    root.innerHTML = `
      <section class="properties" aria-labelledby="project-current-heading">
        <h2 id="project-current-heading">Current project</h2>
        <p id="project-current-name"></p>
        <p id="project-save-state" class="minor"></p>
        <div class="form-actions">
          <button id="project-new" type="button">New</button>
          <button id="project-save" type="button">Save</button>
          <button id="project-save-as" type="button" aria-expanded="false" aria-controls="project-save-form">Save As…</button>
        </div>
        <form id="project-save-form" novalidate hidden>
          <label for="project-copy-name">New project name</label>
          <input id="project-copy-name" type="text" maxlength="80" autocomplete="off" aria-describedby="project-name-error">
          <p id="project-name-error" class="field-message" role="alert" hidden></p>
          <div class="form-actions"><button id="project-save-cancel" type="button">Cancel</button><button type="submit">Download JSON</button></div>
        </form>
      </section>
      <section class="properties" aria-labelledby="project-browser-heading">
        <h2 id="project-browser-heading">Local project browser</h2>
        <label for="project-fixture">Sample project</label>
        <select id="project-fixture"></select>
        <p id="project-fixture-details" class="minor"></p>
        <button id="project-open" class="panel-action" type="button">Open sample project</button>
        <button id="project-import" class="panel-action" type="button">Open project JSON…</button>
        <input id="project-file" type="file" accept=".json,application/json" hidden>
        <p class="minor">Save downloads a Tile Course project JSON. Open that copy here to continue. This is not a native ViSoft project file.</p>
        <p id="project-message" class="field-message" role="status" hidden></p>
      </section>
      <section id="project-confirm" class="properties" aria-labelledby="project-confirm-heading" hidden>
        <h2 id="project-confirm-heading">Replace the current project?</h2>
        <p id="project-confirm-details"></p>
        <p class="minor">Save keeps applied changes only. Unapplied edits and local captures are not included in the project JSON.</p>
        <div class="form-actions">
          <button id="project-keep" type="button">Keep editing</button>
          <button id="project-replace" type="button">Discard and continue</button>
        </div>
      </section>`;
    const el = refs(root);
    const at = id => el[`project-${id}`];
    let pending = null, fileRequest = 0;
    const form = at('save-form'), name = at('copy-name');
    const picker = at('fixture'), file = at('file');
    picker.append(...fixtures.map((fixture, index) => option(index, fixture.name)));
    const showSample = () => { at('fixture-details').textContent = fixtures[picker.value].detail; };
    picker.addEventListener('change', showSample);
    showSample();

    function status(text) {
      at('message').textContent = text;
      at('message').hidden = !text;
    }

    function dismissConfirmation() {
      pending = null;
      at('confirm').hidden = true;
    }

    function copyError(text = '') {
      at('name-error').textContent = text;
      at('name-error').hidden = !text;
      name.setAttribute('aria-invalid', String(Boolean(text)));
    }

    function showCopy(show) {
      form.hidden = !show;
      at('save-as').setAttribute('aria-expanded', String(show));
      copyError();
    }

    function applyReplacement(next, message, focus) {
      ctx.replace(next);
      status(message);
      ctx.announce(message);
      if (ctx.workspace() === 'project') focus.focus();
    }

    function replacementDetails() {
      const losses = [];
      if (snapshotFor(ctx.project()) !== saved) losses.push('unsaved project changes');
      if (ctx.hasDraft()) losses.push('unapplied edits');
      if (ctx.hasPendingArtifacts()) losses.push('local captures not yet downloaded');
      return losses;
    }

    function renderConfirmation(losses) {
      const action = losses.length ? ` Discard ${losses.join(', ')}.` : '';
      const captures = losses.includes('local captures not yet downloaded') ?
        ' Download PNG in View > Advanced to keep those captures.' : '';
      at('confirm-details').textContent = `Open “${pending.next.name}” in place of “${ctx.project().name}”? This clears Undo history.${action}${captures}`;
    }

    function requestReplacement(next, message, focus) {
      dismissConfirmation();
      status('');
      const losses = replacementDetails();
      if (!losses.length) {
        applyReplacement(next, message, focus);
        return;
      }
      pending = { next, message, focus };
      renderConfirmation(losses);
      at('confirm').hidden = false;
      if (ctx.workspace() === 'project') at('keep').focus();
    }

    function save() {
      const project = ctx.project();
      const filename = artifactName(project.name);
      const content = JSON.stringify({ format: artifactType, version: 1, project }, null, 2);
      ctx.download(filename, new Blob([`${content}\n`], { type: 'application/json' }));
      saved = snapshotFor(project);
      status(`Download requested: ${filename}`);
      ctx.announce(`Project JSON download requested: ${filename}`);
      render();
    }

    at('new').addEventListener('click', () => {
      fileRequest++;
      requestReplacement(fresh('Untitled project'), 'New project · L-return room template', at('new'));
    });
    at('open').addEventListener('click', () => {
      fileRequest++;
      const fixture = fixtures[picker.value];
      requestReplacement(fixture.create(), `Opened sample: ${fixture.name}`, at('open'));
    });
    at('import').addEventListener('click', () => {
      fileRequest++;
      dismissConfirmation();
      status('');
      file.click();
    });
    file.addEventListener('change', async () => {
      const selected = file.files[0];
      file.value = '';
      if (!selected) return;
      const request = ++fileRequest;
      dismissConfirmation();
      status(`Reading ${selected.name}…`);
      try {
        if (selected.size > 1_048_576) throw new Error('The project JSON must be 1 MB or smaller.');
        const text = await selected.text();
        if (request !== fileRequest) return;
        const next = decode(text);
        requestReplacement(next, `Opened project JSON: ${selected.name}`, at('import'));
      } catch (error) {
        if (request !== fileRequest) return;
        const reason = error instanceof SyntaxError ? 'This file is not valid JSON.' : error.message;
        status(`Could not open ${selected.name}. ${reason} The current project is unchanged.`);
        if (ctx.workspace() === 'project') at('import').focus();
      }
    });
    at('keep').addEventListener('click', () => {
      const focus = pending.focus;
      dismissConfirmation();
      focus.focus();
    });
    at('confirm').addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      at('keep').click();
    });
    at('replace').addEventListener('click', () => {
      const { next, message, focus } = pending;
      applyReplacement(next, message, focus);
    });
    at('save').addEventListener('click', save);
    at('save-as').addEventListener('click', () => {
      if (!form.hidden) { name.focus(); return; }
      name.value = `${ctx.project().name.slice(0, 75)} copy`;
      showCopy(true);
      ctx.refresh();
      name.focus();
      name.select();
    });
    at('save-cancel').addEventListener('click', () => {
      showCopy(false);
      ctx.refresh();
      at('save-as').focus();
    });
    form.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      at('save-cancel').click();
    });
    name.addEventListener('input', () => copyError());
    form.addEventListener('submit', event => {
      event.preventDefault();
      const nextName = name.value.trim();
      if (!nameValid(nextName)) {
        copyError('Enter a project name of 1–80 characters.');
        name.focus();
        return;
      }
      if (artifactName(nextName).toLowerCase() === artifactName(ctx.project().name).toLowerCase()) {
        copyError('Use a different name for this copy, or choose Save.');
        name.focus();
        return;
      }
      showCopy(false);
      ctx.commit('Save project as', draft => { draft.name = nextName; });
      save();
      at('save-as').focus();
    });
    return {
      hasDraft: () => !form.hidden,
      render(project, dirty, unapplied) {
        at('current-name').textContent = project.name;
        const state = dirty ? 'Unsaved project changes' : 'No unsaved project changes';
        at('save-state').textContent = unapplied ? `${state} · Unapplied edits are not saved` : state;
        if (pending) renderConfirmation(replacementDetails());
      },
      reset() {
        fileRequest++;
        showCopy(false);
        dismissConfirmation();
        status('');
      }
    };
  }

  function measurement(id, label, errorId, labelId = '') {
    return `<label><span${labelId ? ` id="${labelId}"` : ''}>${label}</span>
      <span class="sized-field"><input id="${id}" type="number" step="any" inputmode="decimal"
      aria-describedby="${errorId}"><span aria-hidden="true">cm</span></span></label>`;
  }

  function draftFields(fields, message) {
    const changed = new Set();
    let applied;
    const value = field => field.type === 'number' ? field.valueAsNumber : field.value;
    function clearError() {
      message.hidden = true;
      message.textContent = '';
      for (const field of Object.values(fields)) field.removeAttribute('aria-invalid');
    }
    function inputChanged(key) {
      if (value(fields[key]) === applied[key]) changed.delete(key);
      else changed.add(key);
      clearError();
      ctx.refresh();
    }
    for (const [key, field] of Object.entries(fields)) {
      field.addEventListener(field.tagName === 'SELECT' ? 'change' : 'input', () => inputChanged(key));
    }
    return {
      get dirty() { return changed.size > 0; },
      get firstChange() { return fields[changed.values().next().value]; },
      bind(values) {
        applied = values;
        for (const [key, field] of Object.entries(fields)) {
          if (!changed.has(key) && value(field) !== values[key]) field.value = values[key];
        }
      },
      read: () => Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, value(field)])),
      reset() { changed.clear(); clearError(); },
      error(text, field) {
        clearError();
        message.textContent = text;
        message.hidden = false;
        field.setAttribute('aria-invalid', 'true');
        field.focus();
      }
    };
  }

  function outlineMarkup({ width, depth, returnX, returnZ, outline }) {
    const scale = Math.min(165 / width, 79 / depth);
    const left = 45, top = 22, right = left + width * scale, bottom = top + depth * scale;
    const points = outline.map(([x, z]) => `${left + x * scale},${top + z * scale}`).join(' ');
    const trace = (letter, x1, y1, x2, y2, x, y) => `
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#786254"/>
      <text x="${x}" y="${y}" fill="#63371e" text-anchor="middle" font-size="11">${letter}</text>`;
    return `<polygon points="${points}" fill="#e1d7c7" stroke="#685f53" stroke-width="1.2"/>
      ${trace('A', left, top - 5, right, top - 5, (left + right) / 2, top - 8)}
      ${trace('B', left - 5, top, left - 5, bottom, left - 13, (top + bottom) / 2 + 3)}
      ${trace('C', left, bottom + 5, left + returnX * scale, bottom + 5, left + returnX * scale / 2, bottom + 17)}
      ${trace('D', right + 5, top, right + 5, top + returnZ * scale, right + 13, top + returnZ * scale / 2 + 3)}`;
  }

  function mountRoom(root) {
    const dimensionIds = ['width', 'depth', 'return-x', 'return-z'];
    const dimensionLabels = ['A · North width', 'B · West depth', 'C · South width', 'D · East depth'];
    const wallMeasure = (id, label) => measurement(`room-${id}`, label, 'room-wall-error');
    const apertureMeasure = (id, label, labelId) => measurement(`room-${id}`, label, 'room-door-error', labelId);
    root.innerHTML = `
      <div class="tool-tabs" role="group" aria-label="Room tools">
        <button id="room-wall-tool" type="button" aria-pressed="true" aria-controls="room-wall">Wall</button>
        <button id="room-openings-tool" type="button" aria-pressed="false" aria-controls="room-openings" aria-label="Door/Win · Openings">Door/Win</button>
      </div>
      <section id="room-wall" class="properties" aria-labelledby="room-wall-heading">
        <h2 id="room-wall-heading">Wall properties</h2>
        <label for="room-wall-select">Inspect wall</label>
        <select id="room-wall-select"></select>
        <dl class="property-table">
          <dt>Length</dt><dd id="room-wall-length"></dd>
          <dt>Applied wall height</dt><dd id="room-wall-applied"></dd>
        </dl>
        <h3>Room outline</h3>
        <svg id="room-outline" viewBox="0 0 235 123" width="100%" height="123" aria-hidden="true"></svg>
        <form id="room-wall-form" novalidate>
          <div class="placement-fields">
            ${dimensionIds.map((id, i) => wallMeasure(id, dimensionLabels[i])).join('')}
            ${wallMeasure('wall-height', 'Shared wall height')}
          </div>
          <p class="minor">The drawing uses measurements to the nearest 0.001 cm.</p>
          <p id="room-wall-error" class="field-message" role="alert" hidden></p>
          <div class="form-actions"><button id="room-wall-reset" type="button">Reset fields</button><button id="room-wall-apply" type="submit">Apply room</button></div>
        </form>
      </section>
      <section id="room-openings" class="properties" aria-labelledby="room-openings-heading" hidden>
        <h2 id="room-openings-heading">Door/Window Properties</h2>
        <label for="room-opening-list">Opening</label>
        <select id="room-opening-list" aria-describedby="room-opening-detail"></select>
        <p id="room-opening-detail" class="minor"></p>
        <div class="form-actions">
          <button id="room-add-door" type="button">Add door…</button><button id="room-add-window" type="button">Add window…</button>
          <button id="room-opening-remove" type="button">Remove</button>
        </div>
        <form id="room-door-form" novalidate hidden>
          <dl id="room-opening-applied" class="property-table">
            <dt>Applied width</dt><dd id="room-door-applied"></dd>
            <dt>Opening height</dt><dd id="room-door-height"></dd>
          </dl>
          <div class="placement-fields">
            <label for="room-opening-wall"><span>Host wall</span><select id="room-opening-wall" aria-describedby="room-door-error"></select></label>
            ${apertureMeasure('opening-start', 'Offset from start')}
            ${apertureMeasure('door-width', 'Door width', 'room-opening-width-label')}
            ${apertureMeasure('opening-bottom', 'Sill height')}
            ${apertureMeasure('opening-height', 'Height')}
          </div>
          <p id="room-opening-axis" class="minor"></p>
          <p class="minor">Door sill height is fixed at 0 cm.</p>
          <p id="room-door-error" class="field-message" role="alert" hidden></p>
          <div class="form-actions">
            <button id="room-door-reset" type="button">Reset fields</button>
            <button id="room-door-apply" type="submit">Apply opening</button>
          </div>
        </form>
      </section>`;
    const el = refs(root);
    const at = id => el[`room-${id}`];
    const wallPicker = at('wall-select'), list = at('opening-list'), host = at('opening-wall');
    const wallFields = Object.fromEntries(roomDimensions.map((key, i) => [key, at(dimensionIds[i])]));
    wallFields.wallHeight = at('wall-height');
    wallFields.wallHeight.min = wallMin;
    wallFields.wallHeight.max = wallMax;
    const apertureFields = {
      wall: host, start: at('opening-start'), width: at('door-width'), bottom: at('opening-bottom'), height: at('opening-height')
    };
    const dimensions = draftFields(wallFields, at('wall-error'));
    const aperture = draftFields(apertureFields, at('door-error'));
    let selectedWall, selectedOpening = '', adding, previousOpening, nextOpening;
    let openingProject, installed, listed, listDraft, outlineSource, outlineKey;

    function section(id) {
      for (const key of ['wall', 'openings']) {
        at(key).hidden = key !== id;
        at(`${key}-tool`).setAttribute('aria-pressed', String(key === id));
      }
    }

    function openings(project = ctx.project()) {
      if (openingProject !== project) {
        openingProject = project;
        installed = Floor.openings(project);
      }
      return installed;
    }

    function followWall(name) {
      if (name) ctx.selectSurface(name);
    }

    function inspectWall() {
      selectedWall = wallPicker.value;
      followWall(selectedWall);
      ctx.setView('wall');
      render(ctx.project());
    }

    function openingCandidate(kind) {
      const project = ctx.project();
      const walls = Floor.room(project).walls;
      const surface = ctx.surface();
      const hostWall = walls.find(wall => wall.name === surface) ?? walls.find(wall => wall.name === selectedWall) ?? walls[0];
      const length = hostWall.length;
      const width = Math.min(kind === 'door' ? 84 : 90, length);
      const bottom = kind === 'door' ? 0 : 90;
      const height = kind === 'door' ? 211 : 100;
      const occupants = openings().filter(opening => opening.wall === hostWall.name &&
        opening.bottom < bottom + height && opening.bottom + opening.height > bottom);
      const center = (length - width) / 2;
      const positions = [center, 0, length - width, ...occupants.flatMap(opening => [opening.start - width, opening.end])];
      let start = center, nearest = Infinity;
      for (const position of positions) {
        const distance = Math.abs(position - center);
        if (position < 0 || position + width > length || distance >= nearest ||
            occupants.some(opening => position < opening.end && position + width > opening.start)) continue;
        start = position;
        nearest = distance;
      }
      return { kind, wall: hostWall.name, start, width, bottom, height };
    }

    function beginOpening(kind) {
      adding = openingCandidate(kind);
      aperture.reset();
      render(ctx.project());
      followWall(adding.wall);
      host.focus();
    }

    function resetDimensions() {
      const field = dimensions.firstChange;
      dimensions.reset();
      ctx.refresh();
      field.focus();
    }

    function resetOpening() {
      const cancelled = adding?.kind;
      const field = aperture.firstChange ?? apertureFields.width;
      adding = null;
      aperture.reset();
      ctx.refresh();
      followWall(previousOpening?.wall);
      (cancelled ? at(`add-${cancelled}`) : at('door-form').hidden ? at('add-door') : field).focus();
    }

    function bindReset(form, button, dirty, reset) {
      button.addEventListener('click', reset);
      form.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !dirty()) return;
        event.preventDefault();
        event.stopPropagation();
        reset();
      });
    }

    function openingDraft() { return Boolean(adding) || aperture.dirty; }
    bindReset(at('wall-form'), at('wall-reset'), () => dimensions.dirty, resetDimensions);
    bindReset(at('door-form'), at('door-reset'), openingDraft, resetOpening);

    at('wall-form').addEventListener('submit', event => {
      event.preventDefault();
      if (!dimensions.dirty) return;
      const project = ctx.project(), current = Floor.room(project);
      const { wallHeight, ...room } = dimensions.read();
      const invalid = roomDimensions.find(key => !Number.isFinite(room[key]));
      if (invalid) { dimensions.error('Enter all four L dimensions in centimetres.', wallFields[invalid]); return; }
      if (!between(wallHeight, wallMin, wallMax)) {
        dimensions.error(`Enter a shared wall height of ${wallMin}–${wallMax} cm.`, wallFields.wallHeight);
        return;
      }
      const next = { ...project, room, wallHeight };
      const proposed = Floor.room(next);
      const outlineChanged = roomDimensions.some(key => current[key] !== proposed[key]);
      const appliedHeight = Floor.roomHeight(next);
      const heightChanged = Floor.roomHeight(project) !== appliedHeight;
      const issue = Floor.validateRoom(next) || (outlineChanged && TileRegions.validate(next));
      const field = dimensions.firstChange;
      if (issue) { dimensions.error(issue, field); return; }
      dimensions.reset();
      if (!outlineChanged && !heightChanged) {
        ctx.refresh();
        ctx.announce('No change at 0.001 cm resolution.');
        field.focus();
        return;
      }
      ctx.commit(outlineChanged ? 'Change room dimensions' : 'Change shared wall height', draft => {
        if (outlineChanged) draft.room = room;
        if (heightChanged) draft.wallHeight = wallHeight;
      });
      ctx.announce(outlineChanged ? 'Room dimensions applied.' : `Shared wall height: ${appliedHeight} cm.`);
      field.focus();
    });

    function writeOpenings(label, records) {
      return ctx.commit(label, draft => {
        draft.openings = records;
        delete draft.doorWidth;
      });
    }

    function openingSpecs(project) {
      return project.openings ?? openings(project).map(openingRecord);
    }

    at('door-form').addEventListener('submit', event => {
      event.preventDefault();
      if (!openingDraft()) return;
      const project = ctx.project(), records = openings();
      const current = records.find(opening => opening.id === selectedOpening);
      if (!adding && !current) {
        aperture.error('Undo removed this opening. Redo to restore it, or reset the fields.', aperture.firstChange);
        return;
      }
      const part = { ...aperture.read(), kind: (adding ?? current).kind };
      const invalid = openingMeasures.find(key => !Number.isFinite(part[key]));
      if (invalid) { aperture.error('Enter all opening measurements in centimetres.', apertureFields[invalid]); return; }
      let serial = nextOpening[part.kind];
      const creating = Boolean(adding);
      part.id = current?.id;
      if (creating) {
        do { part.id = `${part.kind}-${serial++}`; } while (records.some(opening => opening.id === part.id));
      }
      const focus = aperture.firstChange ?? apertureFields.width;
      const stored = openingSpecs(project).map(opening => opening.id === part.id && !creating ? openingRecord(part) : opening);
      if (creating) stored.push(openingRecord(part));
      const next = { ...project, openings: stored };
      const issue = Floor.validateRoom(next);
      if (issue) { aperture.error(issue, focus); return; }
      if (!creating) {
        const applied = Floor.openings(next, part.wall).find(opening => opening.id === part.id);
        if (['wall', ...openingMeasures].every(key => applied[key] === current[key])) {
          resetOpening();
          ctx.announce('No change at 0.001 cm resolution.');
          return;
        }
      }
      if (creating) nextOpening[part.kind] = serial;
      selectedOpening = part.id;
      adding = null;
      aperture.reset();
      writeOpenings(`${creating ? 'Add' : 'Edit'} ${openingLabel(part)}`, stored);
      followWall(part.wall);
      ctx.announce(`${openingLabel(part)} ${creating ? 'added to' : 'updated on'} ${part.wall}.`);
      focus.focus();
    });

    at('opening-remove').addEventListener('click', () => {
      const records = openings();
      const index = records.findIndex(opening => opening.id === selectedOpening);
      const removed = records[index], remaining = records.filter(opening => opening.id !== selectedOpening);
      selectedOpening = (remaining[index] ?? remaining[index - 1])?.id ?? '';
      writeOpenings(`Remove ${openingLabel(removed)}`, openingSpecs(ctx.project()).filter(opening => opening.id !== removed.id));
      followWall(previousOpening?.wall);
      ctx.announce(`${openingLabel(removed)} removed. Undo to restore it.`);
      (list.disabled ? at('add-door') : list).focus();
    });

    at('wall-tool').addEventListener('click', () => { section('wall'); inspectWall(); });
    at('openings-tool').addEventListener('click', () => {
      section('openings');
      followWall(openingDraft() ? host.value : previousOpening?.wall);
      ctx.setView('floor');
    });
    wallPicker.addEventListener('change', inspectWall);
    at('add-door').addEventListener('click', () => beginOpening('door'));
    at('add-window').addEventListener('click', () => beginOpening('window'));
    list.addEventListener('change', () => {
      selectedOpening = list.value;
      aperture.reset();
      render(ctx.project());
      followWall(previousOpening?.wall);
    });
    host.addEventListener('change', () => followWall(host.value));

    function renderOpenings(project, walls) {
      const records = openings(project);
      let current = records.find(opening => opening.id === selectedOpening);
      if (!current && !aperture.dirty) current = records[0];
      if (current || !aperture.dirty) {
        selectedOpening = current?.id ?? '';
        previousOpening = current;
      }
      const special = adding ? adding.kind === 'door' ? 'New door' : 'New window' :
        !current && aperture.dirty ? `${openingLabel(previousOpening)} · not in this revision` : '';
      if (records !== listed || special !== listDraft) {
        const rows = records.map(opening => option(opening.id, `${openingLabel(opening)} · ${opening.wall}`));
        if (special) rows.push(option(adding ? '' : selectedOpening, special));
        else if (!rows.length) rows.push(option('', 'No openings placed'));
        list.replaceChildren(...rows);
        listed = records;
        listDraft = special;
      }
      list.value = adding ? '' : selectedOpening;
      const editing = openingDraft(), base = adding ?? previousOpening;
      list.disabled = editing || records.length === 0;
      at('add-door').disabled = at('add-window').disabled = editing;
      at('opening-remove').disabled = editing || !current;
      at('door-form').hidden = !base;
      at('opening-applied').hidden = !current || Boolean(adding);
      at('opening-detail').textContent = editing ? 'Apply or reset these fields before selecting another opening.' :
        current ? `Offset ${current.start} cm · sill ${current.bottom} cm` : 'Add a door or window to a wall.';
      if (!base) return;
      aperture.bind(base);
      const wall = walls.find(wall => wall.name === host.value);
      at('opening-axis').textContent = wall ?
        `Offset follows the wall from (${wall.a.join(', ')}) to (${wall.b.join(', ')}) cm in plan.` : '';
      const door = base.kind === 'door';
      apertureFields.bottom.readOnly = door;
      at('opening-width-label').textContent = door ? 'Door width' : 'Window width';
      at('door-applied').textContent = current ? `${current.width} cm` : '';
      at('door-height').textContent = current ? `${current.height} cm` : '';
      at('door-reset').disabled = at('door-apply').disabled = !editing;
      at('door-reset').textContent = adding ? 'Cancel' : 'Reset fields';
      at('door-apply').textContent = adding ? `Add ${adding.kind}` : 'Apply opening';
    }

    function render(project) {
      if (!outlineSource || outlineSource.spec !== project.room) outlineSource = { spec: project.room, room: Floor.room(project) };
      const { room } = outlineSource;
      if (!wallPicker.options.length) {
        wallPicker.append(...room.walls.map(wall => option(wall.name, wall.name)));
        host.append(...room.walls.map(wall => option(wall.name, wall.name)));
      }
      const surface = ctx.surface();
      const activeWall = room.walls.find(wall => wall.name === surface);
      if (ctx.workspace() === 'room' && !at('wall').hidden && activeWall) selectedWall = activeWall.name;
      const wall = room.walls.find(wall => wall.name === selectedWall) ?? room.walls[0];
      wallPicker.value = wall.name;
      at('wall-length').textContent = `${wall.length} cm`;
      const wallHeight = Floor.roomHeight(project);
      at('wall-applied').textContent = `${wallHeight} cm`;
      const key = roomDimensions.map(dimension => room[dimension]).join('/');
      if (key !== outlineKey) {
        at('outline').innerHTML = outlineMarkup(room);
        outlineKey = key;
      }
      dimensions.bind({ ...room, wallHeight });
      at('wall-reset').disabled = at('wall-apply').disabled = !dimensions.dirty;
      at('wall-apply').textContent = roomDimensions.some(dimension => wallFields[dimension].valueAsNumber !== room[dimension]) ?
        'Apply room' : 'Apply height';
      at('wall-tool').toggleAttribute('data-draft', dimensions.dirty);
      at('openings-tool').toggleAttribute('data-draft', openingDraft());
      renderOpenings(project, room.walls);
    }

    return {
      hasDraft: () => dimensions.dirty || openingDraft(),
      render,
      reset() {
        section('wall');
        selectedWall = undefined;
        selectedOpening = '';
        adding = previousOpening = openingProject = null;
        nextOpening = { door: 1, window: 1 };
        dimensions.reset();
        aperture.reset();
      }
    };
  }

  function placementAtCenter(object, project) {
    const { width, depth, returnX, returnZ } = Floor.room(project);
    const centered = { ...object, x: (width - object.width) / 2, z: (depth - object.depth) / 2 };
    const free = part => Floor.fitRect(part, project) && !project.objects.some(other => overlaps(part, other));
    if (free(centered)) return centered;
    let best, nearest = Infinity;
    for (const [w, d] of [[width, returnZ], [returnX, depth]]) {
      const limitX = w - object.width, limitZ = d - object.depth;
      if (limitX < 0 || limitZ < 0) continue;
      const x = Math.max(0, Math.min(centered.x, limitX)), z = Math.max(0, Math.min(centered.z, limitZ));
      for (const [left, top] of [[x, z], [limitX / 2, limitZ / 2], [0, 0], [0, limitZ], [limitX, 0], [limitX, limitZ]]) {
        const distance = (left - centered.x) ** 2 + (top - centered.z) ** 2;
        if (distance >= nearest) continue;
        const candidate = { ...object, x: left, z: top };
        if (!free(candidate)) continue;
        best = candidate;
        nearest = distance;
      }
    }
    return best ?? (free(object) ? object : centered);
  }

  function mountObjects(root) {
    root.innerHTML = `
      <section class="properties" aria-labelledby="sanitary-catalog-heading">
        <h2 id="sanitary-catalog-heading">Side Browser · Sanitary</h2>
        <label for="sanitary-filter">Filter catalog</label>
        <input id="sanitary-filter" type="search" autocomplete="off">
        <label for="sanitary-catalog">Catalog item</label>
        <select id="sanitary-catalog"></select>
        <p id="sanitary-catalog-detail" class="minor"></p>
        <button id="sanitary-add" class="panel-action" type="button">Place object…</button>
        <p class="minor">Simplified geometry only. Not connected to ViSoft’s manufacturer database or native SKUs.</p>
      </section>
      <section class="properties" aria-labelledby="sanitary-placed-heading">
        <h2 id="sanitary-placed-heading">Placed sanitary objects</h2>
        <label for="sanitary-placed">Placed object</label>
        <select id="sanitary-placed"></select>
        <p id="sanitary-placed-detail" class="minor"></p>
        <div class="form-actions"><button id="sanitary-move" type="button">Move…</button><button id="sanitary-remove" type="button">Remove</button></div>
      </section>
      <form id="sanitary-position" class="properties" novalidate hidden>
        <h2 id="sanitary-position-title"></h2>
        <p class="minor">Position of the footprint’s upper-left corner, measured from Floor 1’s upper-left corner.</p>
        <div class="coordinates">
          <label><span>X</span><input id="sanitary-x" type="number" step="any" inputmode="decimal" aria-describedby="sanitary-position-error"><span>cm</span></label>
          <label><span>Y</span><input id="sanitary-z" type="number" step="any" inputmode="decimal" aria-describedby="sanitary-position-error"><span>cm</span></label>
        </div>
        <p id="sanitary-position-error" class="field-message" role="alert" hidden></p>
        <div class="form-actions"><button id="sanitary-cancel" type="button">Cancel</button><button id="sanitary-apply" type="submit">Place</button></div>
      </form>`;
    const el = refs(root);
    const at = id => el[`sanitary-${id}`];
    const filter = at('filter'), items = at('catalog'), placed = at('placed');
    const x = at('x'), z = at('z'), form = at('position');
    let editor = null, previousObjects, selectedId = '', nextId = 1;

    function renderCatalog() {
      const prior = items.value;
      const query = filter.value.trim().toLowerCase();
      const matches = Array.from(catalog).filter(([, item]) => item.name.toLowerCase().includes(query));
      items.replaceChildren(...matches.map(([kind, item]) => option(kind, item.name)));
      if (matches.some(([kind]) => kind === prior)) items.value = prior;
      render();
    }

    function positionError(text = '') {
      at('position-error').textContent = text;
      at('position-error').hidden = !text;
      for (const field of [x, z]) field.setAttribute('aria-invalid', String(Boolean(text)));
    }

    function openEditor(mode, object) {
      editor = { mode, object };
      const verb = mode === 'move' ? 'Move' : 'Place';
      at('position-title').textContent = `${verb} ${catalog.get(object.kind).name}`;
      at('apply').textContent = verb;
      x.value = object.x;
      z.value = object.z;
      positionError();
      form.hidden = false;
      if (ctx.getView() === 'wall') ctx.setView('floor');
      else ctx.refresh();
      x.focus();
    }

    function closeEditor() {
      editor = null;
      form.hidden = true;
      positionError();
    }

    function cancel() {
      const mode = editor.mode;
      closeEditor();
      ctx.refresh();
      const opener = mode === 'move' ? at('move') : at('add');
      (opener.disabled ? (placed.disabled ? filter : placed) : opener).focus();
    }

    const selected = () => ctx.project().objects.find(object => object.id === selectedId);
    filter.addEventListener('input', renderCatalog);
    items.addEventListener('change', render);
    placed.addEventListener('change', () => { selectedId = placed.value; render(); });
    at('add').addEventListener('click', () => openEditor('place', placementAtCenter(catalogObject(items.value, ''), ctx.project())));
    at('move').addEventListener('click', () => openEditor('move', selected()));
    at('remove').addEventListener('click', () => {
      const { id, kind } = selected();
      ctx.commit(`Remove ${catalog.get(kind).name}`, draft => {
        draft.objects.splice(draft.objects.findIndex(part => part.id === id), 1);
      });
      ctx.announce(`${catalog.get(kind).name} removed. Undo to restore it.`);
      (placed.disabled ? at('add') : placed).focus();
    });
    at('cancel').addEventListener('click', cancel);
    form.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      cancel();
    });
    x.addEventListener('input', () => positionError());
    z.addEventListener('input', () => positionError());
    form.addEventListener('submit', event => {
      event.preventDefault();
      const { mode, object } = editor;
      const current = ctx.project();
      const part = { ...object, x: x.valueAsNumber, z: z.valueAsNumber };
      const invalid = !Number.isFinite(part.x) ? x : !Number.isFinite(part.z) ? z : null;
      if (invalid) { positionError('Enter both coordinates in centimetres.'); invalid.focus(); return; }
      if (!Floor.fitRect(part, current)) {
        positionError('The entire footprint must fit inside Floor 1, outside the L-shaped cutout.');
        x.focus();
        return;
      }
      const obstruction = current.objects.find(other => other.id !== part.id && overlaps(part, other));
      if (obstruction) { positionError(`This footprint overlaps ${catalog.get(obstruction.kind).name} (${obstruction.id}).`); x.focus(); return; }
      const label = catalog.get(part.kind).name;
      if (mode === 'move') {
        const currentPart = current.objects.find(other => other.id === part.id);
        if (!currentPart) { positionError('Undo removed this object. Redo to restore it, or cancel this move.'); x.focus(); return; }
        if (part.x === currentPart.x && part.z === currentPart.z) { cancel(); return; }
      } else {
        do { part.id = `sanitary-${nextId++}`; } while (current.objects.some(other => other.id === part.id));
      }
      selectedId = part.id;
      closeEditor();
      ctx.commit(`${mode === 'place' ? 'Place' : 'Move'} ${label}`, draft => {
        if (mode === 'place') draft.objects.push(part);
        else Object.assign(draft.objects.find(other => other.id === part.id), { x: part.x, z: part.z });
      });
      ctx.announce(`${label} ${mode === 'place' ? 'placed' : 'moved'} at ${part.x}, ${part.z} cm.`);
      placed.focus();
    });

    function renderObjects(project) {
      if (previousObjects !== project.objects) {
        const list = project.objects;
        if (!list.some(object => object.id === selectedId)) selectedId = list[0]?.id ?? '';
        placed.replaceChildren(...list.map(object => option(object.id, `${catalog.get(object.kind).name} · ${object.id}`)));
        if (list.length === 0) placed.append(option('', 'No objects placed'));
        placed.value = selectedId;
        previousObjects = list;
      }
      const busy = editor !== null;
      const sample = catalog.get(items.value), object = selected();
      at('catalog-detail').textContent = sample ? `${sample.width} × ${sample.depth} × ${sample.height} cm (W × D × H)` : 'No matches. Clear the filter or try a different name.';
      at('placed-detail').textContent = object ? `X ${object.x}, Y ${object.z} cm · ${object.width} × ${object.depth} × ${object.height} cm` : 'Placed objects appear in the plan, 3D view and parts output.';
      filter.disabled = busy;
      items.disabled = busy || !sample;
      placed.disabled = busy || !object;
      at('add').disabled = busy || !sample;
      at('move').disabled = busy || !object;
      at('remove').disabled = busy || !object;
    }

    items.append(...Array.from(catalog, ([kind, item]) => option(kind, item.name)));
    return {
      hasDraft: () => editor !== null,
      render: renderObjects,
      reset() {
        closeEditor();
        filter.value = '';
        selectedId = '';
        nextId = 1;
        previousObjects = null;
        items.replaceChildren(...Array.from(catalog, ([kind, item]) => option(kind, item.name)));
      }
    };
  }

  function hasDraft() {
    return projectPanel.hasDraft() || roomPanel.hasDraft() || objectPanel.hasDraft();
  }

  function mount(context) {
    ctx = context;
    projectPanel = mountProject(document.querySelector('#project-workspace'));
    roomPanel = mountRoom(document.querySelector('#room-workspace'));
    objectPanel = mountObjects(document.querySelector('#object-workspace'));
    reset();
    render();
  }

  function render() {
    const project = ctx.project();
    projectPanel.render(project, snapshotFor(project) !== saved, ctx.hasDraft());
    roomPanel.render(project);
    objectPanel.render(project);
  }

  function reset() {
    saved = snapshotFor(ctx.project());
    projectPanel.reset();
    roomPanel.reset();
    objectPanel.reset();
  }

  return { fresh, mount, render, reset, hasDraft };
})();
