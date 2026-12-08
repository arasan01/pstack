'use strict';

const DeliveryWorkspace = (() => {
  const floor = 'Floor 1';
  const basePlan = 'base-floor';
  const roomPlan = 'room-floor';
  const technical = 'technical-floor';
  const fixtureLabel = { washbasin: 'Washbasin', bath: 'Bath', wc: 'WC', radiator: 'Radiator' };
  const layers = Object.freeze({ grid: true, cuts: true, edges: true, outline: true, points: true });
  const sizes = [[960, 640], [1280, 720], [1600, 1200]];
  const viewTabs = [['camera', 'Camera'], ['light', 'Light'], ['advanced', 'Advanced']];
  const outputTabs = [['plan', 'Plan'], ['parts', 'Part list'], ['offcuts', 'Tile Offcuts'], ['install', 'Installation']];
  const number = n => String(Number(n.toFixed(3)));
  const vertices = polygon => polygon.map(point).join('; ');
  const holeVertices = ({ holes }) => holes?.map(vertices).join(' | ') ?? '';
  const outlinePath = polygon => `M${polygon.map(p => p.join(' ')).join('L')}Z`;
  const pieceId = index => `P${index + 1}`;
  const tileClasses = ['whole', 'cut', 'critical'];
  const counts = model => tileClasses.map(kind => `${model.counts[kind]} ${kind}`).join(' · ');
  const emptyFloor = { tiles: [] };
  const noFloorModels = new Map();
  const degrees = rad => Math.round(rad * 180 / Math.PI);
  const radians = deg => deg * Math.PI / 180;
  const point = p => p.map(number).join(', ');
  const poseLabel = pose => `${pose.projection} · ${degrees(pose.yaw)}° / ${degrees(pose.tilt)}° · ${Math.round(pose.zoom * 100)}% zoom`;
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const option = (value, text = value) => `<option value="${escape(value)}">${escape(text)}</option>`;
  const table = (headers, rows) => `<table><thead><tr>${headers.map(h => `<th scope="col">${escape(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([key, ...cells]) => `<tr><th scope="row">${escape(key)}</th>${cells.map(value => `<td>${escape(value)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const filename = name => name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-|-$/g, '') || 'tile-course';

  const sheetStyle = `
    .delivery-sheet .plan-tile{stroke:#7d7a70;stroke-width:.75}
    .delivery-sheet .plan-tile.no-grid{stroke:none}
    .delivery-sheet .plan-wall{fill:none;stroke:#414342;stroke-width:12;stroke-linejoin:miter}
    .delivery-sheet .door-leaf,.delivery-sheet .threshold,.delivery-sheet .door-swing{fill:none;stroke:#5c5550;stroke-width:2.5}
    .delivery-sheet .threshold{stroke-dasharray:4 4;stroke-width:1.6}
    .delivery-sheet .door-swing{stroke-width:1.5}
    .delivery-sheet .dimension{fill:none;stroke:#555552;stroke-width:1.25}
    .delivery-sheet .dim-label,.delivery-sheet .cut-label{fill:#373736;text-anchor:middle;font:13px system-ui;paint-order:stroke;stroke:white;stroke-width:3;stroke-linejoin:round}
    .delivery-sheet .cut-label{fill:#811f1a;font-weight:700;dominant-baseline:central}
    .delivery-sheet .cut-leader,.delivery-sheet .short-piece{stroke:#922924;stroke-width:1.1}
    .delivery-sheet .region-outline{fill:none;stroke:#d4692b;stroke-width:2.2;stroke-dasharray:6 3}
    .delivery-sheet .origin-mark{stroke:#5b345b;fill:#fff5fa;stroke-width:1.9}
  `;

  let ctx, $;
  let viewTab = 'camera', outputTab = 'plan';
  const viewpoints = new Map();
  let jobs = [], nextJob = 1, outputProject, outputModel, outputStamp, lightDraft;
  let planScope = floor, cutScope = floor, sourceSelection;

  function tabs(root, group, entries, active, change) {
    const strip = document.createElement('div');
    strip.className = 'delivery-tabs';
    strip.setAttribute('role', 'tablist');
    strip.setAttribute('aria-label', group === 'view' ? 'View tools' : 'Output sheets');
    strip.innerHTML = entries.map(([id, label]) => `<button type="button" id="delivery-${id}-tab" role="tab" aria-controls="delivery-${id}${group === 'output' ? ` delivery-${id}-stage` : ''}">${label}</button>`).join('');
    root.prepend(strip);
    const activate = id => {
      change(id);
      syncTabs(entries, id);
      $(`${id}-tab`).focus();
      render();
    };
    strip.addEventListener('click', event => {
      const button = event.target.closest('[role=tab]');
      if (button) activate(button.id.slice('delivery-'.length, -'-tab'.length));
    });
    strip.addEventListener('keydown', event => {
      const i = entries.findIndex(([id]) => $(`${id}-tab`) === event.target);
      if (i < 0) return;
      const step = { ArrowRight: (i + 1) % entries.length, ArrowLeft: (i + entries.length - 1) % entries.length, Home: 0, End: entries.length - 1 }[event.key];
      if (step === undefined) return;
      event.preventDefault();
      activate(entries[step][0]);
    });
    syncTabs(entries, active);
  }

  function syncTabs(entries, active) {
    for (const [id] of entries) {
      const tab = $(`${id}-tab`), selected = id === active;
      tab.setAttribute('aria-selected', selected);
      tab.tabIndex = selected ? 0 : -1;
      $(id).hidden = !selected;
      const result = $(`${id}-stage`);
      if (result) result.hidden = !selected;
    }
  }

  function pane(id, contents) {
    return `<section id="delivery-${id}" class="delivery-pane" role="tabpanel" aria-labelledby="delivery-${id}-tab" tabindex="0">${contents}</section>`;
  }

  function resultPane(id, title, contents) {
    return `<section id="delivery-${id}-stage" class="delivery-pane delivery-result" aria-labelledby="delivery-${id}-stage-title" tabindex="-1" hidden><h2 id="delivery-${id}-stage-title">${title}</h2>${contents}</section>`;
  }

  function mount(workspace) {
    ctx = workspace;
    $ = id => document.getElementById(`delivery-${id}`);
    const view = document.getElementById('view-workspace');
    const output = document.getElementById('output-workspace');
    const stage = document.getElementById('output-stage');
    view.innerHTML = `
      <style>
        .delivery-tabs{display:flex;flex-wrap:wrap;border-bottom:1px solid #c9c6c0;background:#ebeae7}
        .delivery-tabs button{flex:1 1 auto;min-height:32px;padding-inline:6px;white-space:nowrap}
        .delivery-tabs [aria-selected=true]{background:#fff6ed;box-shadow:inset 0 2px var(--accent,#c6531c);font-weight:650}
        .delivery-pane{padding:10px 12px 14px;min-width:0}
        .delivery-pane :is(p,dl){margin:6px 0 10px}
        .delivery-pane label{display:block;margin:6px 0}
        .delivery-pane :is(select,input[type=range]){width:100%;min-width:0;margin:3px 0}
        .delivery-pane :is(select,input[type=number]){min-height:29px;background:white;border:1px solid #aaa}
        .delivery-pane input[type=range]{accent-color:var(--accent,#c6531c)}
        .delivery-fields,.delivery-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0}
        .delivery-fields>*{flex:1 1 70px;min-width:0}
        .delivery-fields input{width:100%}
        .delivery-actions button{border-color:#aaa;background:#f9f8f6;min-height:30px;padding-inline:8px}
        .delivery-note{font-size:12px;color:#56534f}
        .delivery-draft{padding:5px 7px;background:#fff0db;border-left:2px solid #a26625}
        .delivery-section{margin-top:14px;padding-top:9px;border-top:1px solid #d5d1ca}
        .delivery-pane table{margin:5px 0 10px}
        .delivery-pane :is(th,td){padding:4px 3px;vertical-align:top;overflow-wrap:anywhere}
        #delivery-part-table :is(thead th:not(:first-child),tbody td){width:1%;min-width:5ch;white-space:nowrap;overflow-wrap:normal;text-align:right}
        #delivery-part-table :is(thead th:last-child,tbody td:last-child){min-width:8ch}
        .delivery-pane tbody th{font-weight:550;background:none}
        .delivery-pane td{font-variant-numeric:tabular-nums}
        #delivery-cut-table{max-height:280px;overflow:auto}
        #delivery-cut-table :is(th,td):first-child{white-space:nowrap}
        #delivery-cut-table tr[aria-current=true]>*{background:#fff0df;font-weight:650}
        #delivery-install-table th:first-child{min-width:5ch}
        .delivery-sheet,#delivery-piece-shape,#delivery-preview{display:block;width:100%;height:auto;background:white;border:1px solid #d5d1ca}
        .delivery-result{padding:clamp(10px,2vw,22px);max-width:950px;margin-inline:auto}
        .delivery-result h2{margin-bottom:9px}
        .delivery-result .delivery-sheet{width:min(100%,760px);margin-inline:auto}
        #delivery-piece-shape{width:min(100%,440px)}
        .delivery-result :is(th,td){padding:6px 8px}
        #delivery-placement-table{overflow-x:auto}
        #delivery-placement-table :is(th,td){padding-inline:4px}
        #delivery-placement-table thead th,#delivery-placement-table td{overflow-wrap:normal}
        #delivery-placement-table :is(thead th:nth-child(n+5),tbody td:nth-child(n+5)){width:1%;min-width:3ch;text-align:right;white-space:nowrap}
        :is(#delivery-opening-table,#delivery-sheet-openings){overflow-x:auto}
        :is(#delivery-opening-table,#delivery-sheet-openings) :is(th,td){padding-inline:4px}
        :is(#delivery-opening-table,#delivery-sheet-openings) :is(thead th,tbody td:nth-child(n+3)){overflow-wrap:normal}
        :is(#delivery-opening-table,#delivery-sheet-openings) :is(thead th,tbody td):nth-child(n+3){text-align:right}
        :is(#delivery-opening-table,#delivery-sheet-openings) tbody td:nth-child(n+3):not(:nth-child(4)){white-space:nowrap}
      </style>
      ${pane('camera', `
        <h2>3D camera</h2>
        <label>Projection <select id="delivery-projection"><option>Perspective</option><option>Parallel</option></select></label>
        <div class="delivery-fields">
          <label>Yaw (°) <input id="delivery-yaw" type="number" min="-180" max="180" step="1"></label>
          <label>Tilt (°) <input id="delivery-tilt" type="number" min="5" max="82" step="1"></label>
        </div>
        <div class="delivery-actions"><button type="button" id="delivery-show-three">Show 3D</button></div>
        <div class="delivery-section">
          <h2>Viewpoints</h2>
          <label>Camera position <select id="delivery-slot"></select></label>
          <div class="delivery-actions"><button type="button" id="delivery-save-pose">Save viewpoint</button><button type="button" id="delivery-recall-pose">Recall viewpoint</button></div>
          <p class="delivery-note">Positions are held until another project opens or this page closes. They are not part of project Undo.</p>
        </div>`)}
      ${pane('light', `
        <h2>Basic light</h2>
        <label>Room light <output id="delivery-light-value" for="delivery-intensity"></output><input id="delivery-intensity" type="range" min="0" max="200" step="1"></label>
        <p class="delivery-note">Release to apply room light to the project and its 3D view. Undo restores the previous level.</p>
        <div class="delivery-actions"><button type="button" id="delivery-light-three">Show 3D</button></div>
        <div class="delivery-section"><h2>Sun &amp; Sky</h2><p class="delivery-note">Native sun positions, HDR imports and individual lamp shadows are not connected. This study adjusts overall room light only.</p></div>`)}
      ${pane('advanced', `
        <h2>Photo-Tuning · Local capture</h2>
        <label>Render size <select id="delivery-size">${sizes.map(([w, h], i) => option(i, `${w} × ${h} px`)).join('')}</select></label>
        <div class="delivery-actions"><button type="button" id="delivery-enqueue">Enqueue local PNG</button></div>
        <p class="delivery-note">Uses the current 3D camera and committed project, even when a 2D view or a tile draft is open.</p>
        <div class="delivery-section">
          <h2>Rendering Queue</h2>
          <label>Local job <select id="delivery-job"></select></label>
          <p id="delivery-job-detail" class="delivery-note" aria-live="polite"></p>
          <img id="delivery-preview" alt="Processed local 3D capture" hidden>
          <div class="delivery-actions"><button type="button" id="delivery-process">Start selected</button><button type="button" id="delivery-download-png">Download PNG</button><button type="button" id="delivery-remove-job">Remove</button></div>
          <p class="delivery-note">Jobs and results are held in this page only. Download PNG to keep the image.</p>
        </div>
        <div class="delivery-section"><h2>Native rendering</h2><p class="delivery-note">V-Ray, cluster rendering and native post-processing are disconnected. A local capture is not a V-Ray render.</p></div>`)}
    `;
    output.innerHTML = `
      <button id="delivery-show-result" class="panel-action" type="button">Focus current sheet</button>
      ${pane('plan', `
        <h2>Plan output</h2>
        <label>Sheet <select id="delivery-sheet-kind"></select></label>
        <div class="delivery-actions"><button type="button" id="delivery-download-svg">Download SVG</button><button type="button" id="delivery-download-plan">Download plan CSV</button></div>
        <p class="delivery-note">Local SVG and CSV only. Native PDF, DXF, IFC and custom print settings are not connected.</p>
        <div class="delivery-section"><h2>Publishing</h2><p class="delivery-note">ViSoft 360 and AR are disconnected. This study cannot upload a project or create a ViSoft AR label.</p></div>`)}
      ${pane('parts', `
        <h2>Part list output</h2>
        <p class="delivery-note">These are installed pieces, not purchase quantities. No manufacturer order numbers, pricing or estimator. Critical pieces are counted separately from other cuts.</p>
        <div class="delivery-actions"><button type="button" id="delivery-open-offcuts">Inspect Tile Offcuts</button><button type="button" id="delivery-download-parts">Download part list CSV</button></div>`)}
      ${pane('offcuts', `
        <h2>Cut selection</h2>
        <label>Tiled surface <select id="delivery-cut-surface"></select></label>
        <label>Cut piece <select id="delivery-piece"></select></label>
        <div class="delivery-actions"><button type="button" id="delivery-download-cuts">Download cut CSV</button></div>
        <p class="delivery-note">These are measured installed pieces, not a reuse or nesting result. Saw kerf, grain, grout thickness and allowance are not calculated.</p>`)}
      ${pane('install', `
        <h2>Installation output</h2>
        <div class="delivery-actions"><button type="button" id="delivery-download-technical">Download technical SVG</button><button type="button" id="delivery-download-install">Download installation CSV</button></div>
        <p class="delivery-note">Fixture positions and opening X, Z coordinates use the northwest room corner. U runs from the start of each host wall; sill height is measured above the floor. Service routes and connection points are not included.</p>`)}
    `;
    stage.innerHTML = `
      <p id="delivery-draft" class="delivery-pane delivery-draft" hidden>A project preview is open. Sheets and downloads use committed room and tile data only.</p>
      ${resultPane('plan', 'Measured drawing', `
        <svg id="delivery-sheet" class="delivery-sheet" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="delivery-sheet-title"></svg>
        <p id="delivery-sheet-dimensions" class="delivery-note" aria-live="polite"></p>
        <div id="delivery-placement-table"></div>
        <div id="delivery-sheet-openings"></div>`)}
      ${resultPane('parts', 'Tile part list', `
        <div id="delivery-part-table"></div>
        <div id="delivery-trim-table"></div>`)}
      ${resultPane('offcuts', 'Tile Offcuts', `
        <p id="delivery-cut-counts"></p>
        <svg id="delivery-piece-shape" viewBox="0 0 240 190" role="img" aria-labelledby="delivery-piece-title" hidden></svg>
        <p id="delivery-piece-measures" class="delivery-note" aria-live="polite"></p>
        <div id="delivery-cut-table" role="region" aria-label="Cut pieces on the selected surface" tabindex="0" hidden></div>`)}
      ${resultPane('install', 'Floor (Technical)', `
        <svg id="delivery-technical" class="delivery-sheet" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="delivery-technical-title"></svg>
        <p id="delivery-install-opening" class="delivery-note"></p>
        <div id="delivery-opening-table"></div>
        <div id="delivery-install-table"></div>`)}
    `;
    $('show-result').onclick = () => $(`${outputTab}-stage`).focus();
    tabs(view, 'view', viewTabs, viewTab, id => { viewTab = id; });
    tabs(output, 'output', outputTabs, outputTab, id => { outputTab = id; });
    bindCamera();
    bindQueue();
    bindOutput();
    renderSlots();
    renderQueue();
  }

  function bindCamera() {
    const show3D = () => ctx.setView('three');
    $('show-three').onclick = show3D;
    $('light-three').onclick = show3D;
    $('projection').onchange = event => {
      ctx.setPose({ ...ctx.getPose(), projection: event.target.value });
      show3D();
    };
    for (const axis of ['yaw', 'tilt']) {
      $(axis).onchange = event => {
        const input = event.target, value = input.valueAsNumber;
        if (!input.checkValidity() || !Number.isFinite(value)) {
          input.value = degrees(ctx.getPose()[axis]);
          return;
        }
        ctx.setPose({ ...ctx.getPose(), [axis]: radians(value) });
        show3D();
      };
    }
    $('slot').onchange = event => { $('recall-pose').disabled = !viewpoints.has(event.target.value); };
    $('save-pose').onclick = () => {
      const slot = $('slot').value;
      viewpoints.set(slot, ctx.getPose());
      renderSlots();
      ctx.announce(`Saved viewpoint ${slot} for this session.`);
    };
    $('recall-pose').onclick = () => {
      const slot = $('slot').value;
      ctx.setPose(structuredClone(viewpoints.get(slot)));
      show3D();
      ctx.announce(`Recalled viewpoint ${slot}.`);
    };
    $('intensity').oninput = event => {
      lightDraft = event.target.valueAsNumber / 100;
      $('light-value').textContent = `${event.target.value}%`;
    };
    $('intensity').onchange = event => {
      const light = event.target.valueAsNumber / 100;
      lightDraft = undefined;
      if (light !== ctx.project().light) ctx.commit('Room light', project => { project.light = light; });
      show3D();
    };
  }

  function renderSlots() {
    const select = $('slot'), slot = select.value || '1';
    select.innerHTML = Array.from({ length: 10 }, (_, i) => {
      const key = String(i + 1), saved = viewpoints.get(key);
      return option(key, `${key} · ${saved ? poseLabel(saved) : 'Empty'}`);
    }).join('');
    select.value = slot;
    $('recall-pose').disabled = !viewpoints.has(slot);
  }

  function freezeSnapshot(value) {
    if (value && typeof value === 'object') {
      for (const child of Object.values(value)) freezeSnapshot(child);
      Object.freeze(value);
    }
    return value;
  }

  function selectedJob() {
    return jobs.find(job => job.id === $('job').value);
  }

  let previewBlob, previewURL;

  function renderQueue(id = $('job').value) {
    $('job').innerHTML = jobs.length ? jobs.map(job => option(job.id, `${job.id} · ${job.status} · ${job.snapshot.w}×${job.snapshot.h}`)).join('') : option('', 'No local jobs');
    if (jobs.some(job => job.id === id)) $('job').value = id;
    $('job').disabled = !jobs.length;
    const job = selectedJob();
    $('process').disabled = !job || !['Queued', 'Failed'].includes(job.status);
    $('download-png').disabled = !job?.blob;
    $('remove-job').disabled = !job || job.status === 'Rendering';
    $('job-detail').textContent = job ? [
      job.snapshot.project.name, poseLabel(job.snapshot.pose), `Room light ${Math.round(job.snapshot.project.light * 100)}%`,
      `Floor origin ${point(job.snapshot.project.origin)} cm`, job.error
    ].filter(Boolean).join(' · ') : 'Queue a capture to freeze its camera and project.';
    const preview = $('preview');
    if (job?.blob !== previewBlob) {
      if (previewURL) URL.revokeObjectURL(previewURL);
      previewBlob = job?.blob;
      previewURL = previewBlob ? URL.createObjectURL(previewBlob) : undefined;
      if (previewURL) preview.src = previewURL;
      else preview.removeAttribute('src');
      preview.hidden = !previewURL;
    }
  }

  async function process(job) {
    job.status = 'Rendering';
    job.error = '';
    renderQueue();
    try {
      const { project, pose, w, h } = job.snapshot;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const floorModels = TileRegions.models(project);
      Drawing.scene(canvas, Floor.camera(pose, w, h), floorModels.get(floor), {
        ...drawingState(project, floor), floorModels, selected: false, size: { w, h, scale: 1 }
      });
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG encoding failed.');
      job.blob = blob;
      job.status = 'Ready';
    } catch (error) {
      job.status = 'Failed';
      job.error = error.message;
    }
    if (!jobs.includes(job)) return;
    renderQueue();
    ctx.announce(job.status === 'Ready' ? `Capture ${job.id} ready to download.` : `Capture ${job.id} failed: ${job.error}`);
  }

  function bindQueue() {
    $('job').onchange = () => renderQueue();
    $('enqueue').onclick = () => {
      const [w, h] = sizes[Number($('size').value)];
      const id = String(nextJob++);
      const snapshot = freezeSnapshot({ w, h, project: structuredClone(ctx.project()), pose: structuredClone(ctx.getPose()) });
      jobs.push({ id, snapshot, status: 'Queued' });
      renderQueue(id);
      ctx.announce(`Local capture ${id} queued.`);
    };
    $('process').onclick = () => {
      const job = selectedJob();
      process(job);
      $('job').focus();
    };
    $('download-png').onclick = () => {
      const job = selectedJob();
      ctx.download(`${filename(job.snapshot.project.name)}-capture-${job.id}.png`, job.blob);
      job.downloadRequested = true;
    };
    $('remove-job').onclick = () => {
      const index = jobs.indexOf(selectedJob());
      jobs.splice(index, 1);
      renderQueue(jobs[Math.min(index, jobs.length - 1)]?.id);
      $(jobs.length ? 'job' : 'enqueue').focus();
    };
  }

  function modelFor(project) {
    if (project === outputProject) return outputModel;
    const room = Floor.room(project);
    const wallHeight = Floor.roomHeight(project);
    const walls = room.walls.map((wall, i) => {
      const { name: id, length } = wall, finish = project.wallFinishes[id];
      return { id, label: id, wall, span: length, depth: wallHeight, finish, origin: project.wallOrigins?.[id] ?? [0, 0], sheetId: `T–${String(i + 2).padStart(2, '0')}`, material: finish?.name ?? 'No finish' };
    });
    const surfaces = new Map([
      [floor, { id: floor, label: floor, span: room.width, depth: room.depth, origin: project.origin, material: `Floor tile ${project.floorColor}`, isFloor: true }],
      ...(project.regions ?? []).map(region => [region.id, {
        id: region.id, label: `${region.name} · ${region.id}`, span: region.width, depth: region.depth, origin: region.origin,
        material: `Floor tile ${region.color}`, sheetId: `T · ${region.id}`, isFloor: true, region
      }]),
      ...walls.map(surface => [surface.id, surface])
    ]);
    const openings = Floor.openings(project).map((opening, index) => {
      const wall = surfaces.get(opening.wall).wall;
      const [x, , z] = Floor.wallPoint(wall, [opening.start, 0]);
      const [endX, , endZ] = Floor.wallPoint(wall, [opening.end, 0]);
      return { ...opening, mark: `O${index + 1}`, label: opening.kind === 'door' ? 'Door opening' : 'Window opening',
        wall, x, z, endX, endZ };
    });
    const wallModels = new Map();
    let floors;
    const floorModels = () => floors ??= TileRegions.models(project);
    function pattern(surface) {
      if (surface.isFloor) return floorModels().get(surface.id);
      if (!wallModels.has(surface.id)) wallModels.set(surface.id, Floor.wallPattern(surface.id, surface.origin, surface.finish?.pitch ?? Floor.pitch, project));
      return wallModels.get(surface.id);
    }
    outputProject = project;
    outputModel = { room, wallHeight, surfaces, walls, openings, pattern, floorModels };
    outputModel.sheets = sheetList(outputModel);
    return outputModel;
  }

  function drawingState(project, id, origin = project.origin) {
    return { project, surfaceId: id, origin, wallOrigins: project.wallOrigins, draft: null, editing: false, selected: true, layers };
  }

  function sheetList(model) {
    const [base, ...regions] = [...model.surfaces.values()].filter(surface => surface.isFloor);
    const full = { id: floor, sheetId: 'T–01', title: regions.length ? 'Whole floor tiling plan' : 'Floor 1 tiling plan', tiling: [base, ...regions] };
    const individual = regions.length ? [{ ...base, sheetId: 'T · Floor 1' }, ...regions].map(surface => ({
      id: surface.id === floor ? basePlan : surface.id, sheetId: surface.sheetId, title: `${surface.label}${surface.id === floor ? ' base' : ''} tiling plan`,
      selected: surface, tiling: [surface]
    })) : [];
    return [
      { id: roomPlan, sheetId: 'P–01', title: 'Room floor plan' },
      full, ...individual,
      ...model.walls.map(surface => ({ id: surface.id, sheetId: surface.sheetId, title: `${surface.label} elevation`, wall: surface }))
    ];
  }

  function annotateTiles(svg, surfaces, pattern) {
    const nodes = svg.querySelectorAll('.plan-tile');
    let offset = 0;
    for (const surface of surfaces) {
      pattern(surface).tiles.forEach((tile, index) => {
        const node = nodes[offset++], id = pieceId(index);
        node.dataset.surfaceId = surface.id;
        node.dataset.pieceId = id;
        const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        title.textContent = `${surface.label} · ${id} · ${tile.cut}`;
        node.prepend(title);
      });
    }
  }

  function sheet(project, descriptor, svg = $('sheet')) {
    const { id, sheetId, title, wall, tiling, selected } = descriptor;
    const { room, openings, floorModels, pattern } = modelFor(project);
    const isTechnical = id === technical;
    const span = wall?.span ?? room.width, depth = wall?.depth ?? room.depth;
    const regionNoteSpace = selected?.region ? 26 : 0;
    const frame = wall ? [-55, -54, span + 108, depth + 133] : [-80, -67, span + 153, depth + 144 + regionNoteSpace];
    const surface = wall ?? selected;
    const tiledWall = Boolean(wall?.finish);
    const state = { ...drawingState(project, surface?.id ?? floor, surface?.origin), selected: Boolean(tiling) || tiledWall };
    if (wall) {
      const model = pattern(wall);
      Drawing.wall(svg, tiledWall ? model : { ...model, tiles: [] }, state);
      if (tiledWall) annotateTiles(svg, [wall], pattern);
    } else {
      state.floorModels = selected ? new Map([[selected.id, pattern(selected)]]) : tiling ? floorModels() : noFloorModels;
      Drawing.plan(svg, tiling ? pattern(selected ?? tiling[0]) : emptyFloor, state);
      if (tiling) annotateTiles(svg, tiling, pattern);
    }
    const marks = isTechnical ? installationMarks(project, openings, frame) : '';
    svg.setAttribute('viewBox', frame.join(' '));
    svg.setAttribute('width', `${frame[2] / 2}mm`);
    svg.setAttribute('height', `${frame[3] / 2}mm`);
    const paper = `<rect x="${frame[0]}" y="${frame[1]}" width="${frame[2]}" height="${frame[3]}" fill="white"/>`;
    const apertures = wall ? openings.filter(opening => opening.wall.name === wall.id) : openings;
    const placed = tiling ?? (tiledWall ? [wall] : []);
    const measures = [`${number(span)} × ${number(depth)} cm`];
    if (!wall) measures.push(`L return at X, Z ${point([room.returnX, room.returnZ])} cm`, `Room ${number(room.area)} m²`);
    const placement = placed.map(surface => {
      const model = pattern(surface);
      return [surface.label, point(surface.origin), number(model.pitch), number(model.area), ...tileClasses.map(kind => model.counts[kind])];
    });
    const details = [
      ...measures,
      ...placement.map(([label, origin, pitch, area, whole, cut, critical]) =>
        `${label}: set-out ${origin} cm, ${pitch} cm pitch, ${area} m² exposed, ${whole} whole, ${cut} cut, ${critical} critical`),
      ...apertures.map(o => `${o.label} ${o.id}: ${o.wall.name}, U ${number(o.start)} cm, ${number(o.width)} × ${number(o.height)} cm, sill ${number(o.bottom)} cm`)
    ];
    svg.setAttribute('aria-describedby', `${svg.id}-description`);
    svg.insertAdjacentHTML('afterbegin', `<title id="${svg.id}-title">${sheetId} · ${escape(title)} — ${escape(project.name)}</title><desc id="${svg.id}-description">${escape(details.join('. '))}</desc><style>${sheetStyle}</style>${paper}`);
    if (marks) svg.insertAdjacentHTML('beforeend', marks);
    svg.insertAdjacentHTML('beforeend', `<text x="${frame[0] + 12}" y="${frame[1] + frame[3] - 12}" font-family="system-ui" font-size="13" fill="#3d382f">${sheetId} · ${escape(title)} · 1:20</text>`);
    if (isTechnical) return;
    const footprint = selected ? ` · Scope ${number(selected.span)} × ${number(selected.depth)} cm${selected.region ? ` at X, Z ${point([selected.region.x, selected.region.z])} cm` : ''}` : '';
    const finish = wall && !tiledWall ? ' · No wall finish' : '';
    $('sheet-dimensions').textContent = `${title} · ${measures.join(' · ')}${footprint}${finish} · ${apertures.length} ${apertures.length === 1 ? 'opening' : 'openings'} · SVG 1:20 at original size`;
    $('placement-table').innerHTML = placement.length ? `<h3>Tile placement</h3>${table(['Surface', 'Set-out (cm)', 'Pitch (cm)', 'Exposed area (m²)', 'Whole', 'Cut', 'Critical'], placement)}` : '';
    $('sheet-openings').innerHTML = wall && apertures.length ? openingTable(apertures) : '';
  }

  function tileRows(project) {
    const { surfaces, pattern } = modelFor(project);
    return [...surfaces.values()].map(surface => ({ ...surface, model: pattern(surface), tiled: surface.isFloor || Boolean(surface.finish) }));
  }

  function trimRows(project, surfaces = modelFor(project).walls) {
    const rows = [];
    for (const { id: name, span, depth } of surfaces) {
      const border = project.wallBorders?.[name], edge = project.wallEdges?.[name];
      if (border) for (const { start, end, pieces } of Floor.borderRuns(name, project)) {
        rows.push({ name, part: 'Baseboard', finish: border.name, start, end, length: end - start, height: border.height, pitch: border.pitch, pieces });
      }
      if (edge) {
        const start = edge.side === 'start' ? 0 : span;
        rows.push({ name, part: 'Edge profile', finish: edge.name, start, end: start, length: depth, height: depth, pitch: '', pieces: 1, side: edge.side });
      }
    }
    return rows;
  }

  function renderParts(project) {
    $('part-table').innerHTML = table(['Surface / finish', 'Exposed area (m²)', 'Whole', 'Cut', 'Critical'], tileRows(project).map(({ label, material, model, tiled }) => [
      `${label} · ${material}${tiled ? ` · ${number(model.pitch)} cm` : ''}`, tiled ? number(model.area) : '—',
      ...tileClasses.map(kind => tiled ? model.counts[kind] : '—')
    ]));
    const trim = trimRows(project);
    $('trim-table').innerHTML = trim.length ? `<h2>Baseboards &amp; edge profiles</h2>${table(['Wall / part', 'Position (cm)', 'Length (cm)', 'Pieces'], trim.map(row => [
      `${row.name} · ${row.part} · ${row.finish}`, row.side ? `${row.side} · U ${number(row.start)}` : `${number(row.start)}–${number(row.end)}`, number(row.length), row.pieces
    ]))}` : '';
  }

  const cutsByModel = new WeakMap();

  const edgeLengths = polygon => polygon.map(([x, y], i) => {
    const next = polygon[(i + 1) % polygon.length];
    return Math.hypot(next[0] - x, next[1] - y);
  });

  function cutPieces(model) {
    if (cutsByModel.has(model)) return cutsByModel.get(model);
    const pieces = model.tiles.flatMap((tile, index) => {
      if (tile.cut === 'whole') return [];
      const { polygon, holes } = tile;
      const xs = polygon.map(([x]) => x), ys = polygon.map(([, y]) => y);
      const left = Math.min(...xs), bottom = Math.min(...ys);
      const width = Math.max(...xs) - left, height = Math.max(...ys) - bottom;
      return [{ id: pieceId(index), tile, left, bottom, width, height, edges: edgeLengths(polygon), holeEdges: holes?.map(edgeLengths) ?? [] }];
    });
    cutsByModel.set(model, pieces);
    return pieces;
  }

  function renderCuts(project) {
    const { surfaces, pattern } = modelFor(project);
    const tiled = [...surfaces.values()].filter(surface => surface.isFloor || surface.finish);
    const surface = tiled.find(surface => surface.id === cutScope) ?? surfaces.get(floor);
    cutScope = surface.id;
    const choice = $('cut-surface').value === surface.id ? $('piece').value : '';
    $('cut-surface').innerHTML = tiled.map(surface => option(surface.id, surface.label)).join('');
    $('cut-surface').value = surface.id;
    const model = pattern(surface), pieces = cutPieces(model);
    $('piece').innerHTML = pieces.length ? pieces.map(piece => option(piece.id, `${piece.id} · ${number(piece.width)} × ${number(piece.height)} cm${piece.tile.cut === 'critical' ? ' · Critical' : ''}`)).join('') : option('', 'No cuts');
    $('piece').disabled = !pieces.length;
    if (pieces.some(piece => piece.id === choice)) $('piece').value = choice;
    $('cut-counts').textContent = `${surface.label} · ${number(model.area)} m² exposed · ${counts(model)} · Set-out ${point(surface.origin)} cm`;
    const rows = $('cut-table');
    rows.hidden = !pieces.length;
    rows.innerHTML = pieces.length ? table(['Piece', 'Class', surface.isFloor ? 'X, Z (cm)' : 'U, Y (cm)', 'W × H (cm)', 'Holes'], pieces.map(piece => [
      piece.id, piece.tile.cut, point([piece.left, piece.bottom]), `${number(piece.width)} × ${number(piece.height)}`, piece.holeEdges.length
    ])) : '';
    renderPiece(surface, model, pieces.find(piece => piece.id === $('piece').value));
  }

  function renderPiece(surface, model, piece) {
    const { pitch } = model;
    const rows = $('cut-table');
    rows.querySelector('[aria-current]')?.removeAttribute('aria-current');
    for (const row of rows.querySelectorAll('tbody tr')) {
      if (row.cells[0].textContent !== piece?.id) continue;
      row.setAttribute('aria-current', 'true');
      break;
    }
    const svg = $('piece-shape');
    svg.toggleAttribute('hidden', !piece);
    if (!piece) {
      svg.replaceChildren();
      $('piece-measures').textContent = model.tiles.length ? 'Every installed piece on this surface is whole.' : 'No exposed pieces on this surface.';
      return;
    }
    const { tile, left, bottom, width, height, edges, holeEdges } = piece;
    const scale = 116 / pitch, w = width * scale, h = height * scale;
    const x0 = 49, y0 = 24;
    const x1 = x0 + w, y1 = y0 + h;
    const transform = ([x, y]) => [x0 + (x - left) * scale, y0 + (surface.isFloor ? y - bottom : bottom + height - y) * scale];
    const points = tile.polygon.map(transform), holes = tile.holes?.map(ring => ring.map(transform)) ?? [];
    const critical = tile.cut === 'critical';
    const winding = Math.sign(points.reduce((area, [x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      return area + x * ny - y * nx;
    }, 0));
    const labels = points.map(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      const length = Math.hypot(nx - x, ny - y);
      const cx = (x + nx) / 2 + 8 * winding * (ny - y) / length;
      const cy = (y + ny) / 2 - 8 * winding * (nx - x) / length;
      return `<text x="${cx}" y="${cy}" dominant-baseline="central" paint-order="stroke" stroke="white" stroke-width="3">${String.fromCharCode(65 + i)}</text>`;
    });
    svg.innerHTML = `<title id="delivery-piece-title">${escape(surface.label)} ${piece.id} · ${number(width)} × ${number(height)} cm</title>
      <rect x="${x0}" y="${y0}" width="116" height="116" fill="#f5f3ef" stroke="#a39a8e" stroke-dasharray="3 3"/>
      <path d="${outlinePath(points)}${holes.map(outlinePath).join('')}" fill-rule="evenodd" fill="${critical ? '#e6a29a' : '#e4cb80'}" stroke="${critical ? '#8c2b24' : '#76623a'}" stroke-width="1.2"/>
      <path d="M${x0} ${y1 + 10}v10m0 -3h${w}m0 -7v10M${x1 + 10} ${y0}h10m-3 0v${h}m-7 0h10" fill="none" stroke="#46413d"/>
      <g font-size="11" font-family="system-ui" text-anchor="middle" fill="#292623">
        ${labels.join('')}
        ${holes.map((ring, i) => `<text x="${ring[0][0] + 3}" y="${ring[0][1] - 3}" text-anchor="start" paint-order="stroke" stroke="white" stroke-width="3">H${i + 1}</text>`).join('')}
        <text x="${Math.max(29, x0 + w / 2)}" y="${y1 + 31}">${number(width)} cm</text>
        <text x="${x1 + 23}" y="${y0 + h / 2 + 4}" text-anchor="start">${number(height)} cm</text>
        <text x="107" y="180">Reference tile · ${number(pitch)} × ${number(pitch)} cm</text>
      </g>`;
    $('piece-measures').textContent = [
      critical ? 'Critical cut' : 'Cut', `${surface.isFloor ? 'X, Z' : 'Along wall, height'}: ${point([left, bottom])} cm`,
      ...edges.map((n, i) => `${String.fromCharCode(65 + i)} ${number(n)} cm`),
      ...holeEdges.map((lengths, i) => `H${i + 1} edges ${lengths.map(number).join(', ')} cm`)
    ].join(' · ');
  }

  function nearLeader({ x, z, radius }, { x: endX, z: endZ, fromX, fromZ }) {
    const dx = endX - fromX, dz = endZ - fromZ;
    const t = Math.max(0, Math.min(1, ((x - fromX) * dx + (z - fromZ) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - fromX - t * dx, z - fromZ - t * dz) < radius + 2;
  }

  function placeOpening(opening, radius, markers, frame) {
    const { wall, start, end } = opening;
    const [x, , z] = Floor.wallPoint(wall, [(start + end) / 2, 0]);
    const direction = Math.sign(wall.b[wall.tangent] - wall.a[wall.tangent]);
    const position = (along, inset) => {
      const u = Math.max(start + opening.width * 0.1, Math.min(end - opening.width * 0.1, (start + end) / 2 + along));
      const [fromX, , fromZ] = Floor.wallPoint(wall, [u, 0]);
      const mx = x + (wall.axis === 0 ? inset * wall.inward : along * direction);
      const mz = z + (wall.axis === 1 ? inset * wall.inward : along * direction);
      return { x: mx, z: mz, fromX, fromZ, radius };
    };
    let best, bestScore = Infinity;
    const [left, top, width, height] = frame;
    for (const along of [0, 32, -32, 64, -64, 96, -96]) {
      for (const inset of [20, 52, -22, 84, -54, 116]) {
        const candidate = position(along, inset);
        const { x, z, fromX, fromZ } = candidate;
        if (x < left + radius || x > left + width - radius || z < top + radius || z > top + height - radius - 23) continue;
        let interference = 0;
        for (const marker of markers) {
          if (Math.hypot(marker.x - x, marker.z - z) < marker.radius + radius + 4) {
            interference = Infinity;
            break;
          }
          if (nearLeader(marker, candidate)) interference++;
          if (marker.fromX === undefined) continue;
          if (nearLeader(candidate, marker)) interference++;
          if (Math.hypot(marker.fromX - fromX, marker.fromZ - fromZ) < 3) interference++;
        }
        if (!interference && along === 0 && inset === 20) return candidate;
        const score = interference * 200 + Math.abs(along) + Math.abs(inset) + (inset < 0 ? 20 : 0);
        if (score >= bestScore) continue;
        best = candidate;
        bestScore = score;
      }
    }
    if (best) return best;
    const overflow = radius * 2 + 8;
    frame[0] -= overflow;
    frame[2] += overflow;
    return { ...position(0, 20), x: frame[0] + radius + 4, z, radius };
  }

  function installationMarks(project, openings, frame) {
    const radius = (text, minimum) => Math.max(minimum, text.length * 3.7 + 2);
    const mark = ({ x, z, radius, fromX, fromZ }, text, title, id) => `<g data-install-id="${escape(id)}"><title>${escape(title)}</title>${fromX === undefined ? '' : `<path d="M${fromX} ${fromZ}L${x} ${z}" class="dimension"/>`}<circle cx="${x}" cy="${z}" r="${radius}" fill="#fff" stroke="#3d382f"/><text x="${x}" y="${z + 4}" text-anchor="middle" font-family="system-ui" font-size="12" fill="#342e26">${text}</text></g>`;
    const markers = project.objects.map(({ x, z }, i) => ({ x, z, radius: radius(String(i + 1), 10) }));
    const fixtures = project.objects.map((item, i) => mark(markers[i], String(i + 1), `${fixtureLabel[item.kind]} · X, Z ${point([item.x, item.z])} cm`, item.id));
    const apertures = openings.map(o => {
      const placed = placeOpening(o, radius(o.mark, 13), markers, frame);
      markers.push(placed);
      return mark(placed, o.mark, `${o.label} · ${o.id} · ${o.wall.name} · U ${number(o.start)} cm · X, Z ${point([o.x, o.z])} cm · ${number(o.width)} × ${number(o.height)} cm · Sill ${number(o.bottom)} cm`, o.id);
    });
    return apertures.join('') + fixtures.join('');
  }

  function openingTable(openings) {
    return `<h3>Wall openings</h3>${table(['Mark / opening', 'Host wall', 'Start U (cm)', 'Start X, Z (cm)', 'Width (cm)', 'Sill (cm)', 'Height (cm)'], openings.map(o => [
      `${o.mark} · ${o.label} · ${o.id}`, o.wall.name, number(o.start), point([o.x, o.z]), number(o.width), number(o.bottom), number(o.height)
    ]))}`;
  }

  function renderInstall(project) {
    const { room, wallHeight, openings } = modelFor(project);
    sheet(project, { id: technical, sheetId: 'I–01', title: 'Floor (Technical)' }, $('technical'));
    $('install-opening').textContent = `${number(room.width)} × ${number(room.depth)} cm · Wall height ${number(wallHeight)} cm · Room ${number(room.area)} m² · SVG 1:20 at original size`;
    $('opening-table').innerHTML = openings.length ? openingTable(openings) : '<p>No wall openings in the committed project.</p>';
    $('install-table').innerHTML = project.objects.length ? `<h3>Fixtures</h3>${table(['Mark / fixture', 'X, Z (cm)', 'W × D × H (cm)'], project.objects.map((item, i) => [
      `${i + 1} · ${fixtureLabel[item.kind]}`, point([item.x, item.z]), [item.width, item.depth, item.height].map(number).join(' × ')
    ]))}` : '<p>No sanitary or furniture footprints in the committed project.</p>';
  }

  function downloadCSV(project, name, headers, records) {
    const cell = value => {
      let text = String(value ?? '');
      if (typeof value === 'string' && /^[\s]*[=+@-]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const data = [headers, ...records].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
    ctx.download(`${filename(project.name)}-${name}.csv`, new Blob([data], { type: 'text/csv;charset=utf-8' }));
  }

  function downloadPlan(project, descriptor) {
    const { room, openings, pattern } = modelFor(project);
    const { id, wall, tiling, sheetId } = descriptor;
    const span = wall?.span ?? room.width, depth = wall?.depth ?? room.depth;
    const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const row = (record, x, y, width, height, polygon, data = {}) => [record, x, y, width, height, polygon ? vertices(polygon) : '',
      sheetId, data.surface ?? wall?.id ?? floor, data.id, data.holes, data.u, data.sill, data.area, data.pitch, data.whole, data.cut, data.critical, data.label];
    const apertures = wall ? openings.filter(o => o.wall.name === wall.id) : openings;
    const outline = wall ? rect(0, 0, span, depth) : room.outline;
    const sections = wall && apertures.length ? Floor.clipOrtho(outline, apertures.map(o => [o.start, o.bottom, o.end, o.bottom + o.height])) : [{ polygon: outline }];
    const records = sections.map((section, index) => row(index ? 'Surface section' : descriptor.selected ? 'Room context' : 'Surface',
      0, 0, span, depth, section.polygon, {
        label: descriptor.title, holes: holeVertices(section), area: index ? '' : number(wall ? pattern(wall).area : room.area)
      }));
    for (const o of apertures) records.push(row(o.label, wall ? o.start : o.x, wall ? o.bottom : o.z, o.width, o.height,
      wall ? rect(o.start, o.bottom, o.width, o.height) : [[o.x, o.z], [o.endX, o.endZ]],
      { surface: o.wall.name, id: o.id, u: o.start, sill: o.bottom }));
    for (const surface of tiling ?? (wall?.finish ? [wall] : [])) {
      const model = pattern(surface), { region } = surface;
      records.push(row('Tile placement', ...surface.origin, surface.span, surface.depth,
        region ? rect(region.x, region.z, region.width, region.depth) : wall ? null : room.outline, {
          surface: surface.id, label: surface.label, area: number(model.area), pitch: model.pitch, ...model.counts
        }));
      model.tiles.forEach((tile, index) => records.push(row(`${pieceId(index)} · ${tile.cut}`, '', '', '', '', tile.polygon, {
        surface: surface.id, label: surface.label, id: pieceId(index), holes: holeVertices(tile)
      })));
    }
    if (wall) {
      for (const trim of trimRows(project, [wall])) records.push(row(`${trim.part} · ${trim.finish}`,
        trim.side === 'end' ? trim.start - 2.4 : trim.start, 0, trim.end - trim.start || 2.4, trim.height));
    } else {
      for (const item of project.objects) records.push(row(fixtureLabel[item.kind], item.x, item.z, item.width, item.depth, null, { id: item.id }));
    }
    downloadCSV(project, filename(id), ['Record', 'Start X or U (cm)', 'Start Z or Y (cm)', 'Width (cm)', 'Depth or height (cm)', 'Vertices (cm)',
      'Sheet', 'Surface', 'ID', 'Hole vertices (cm)', 'Opening start U (cm)', 'Opening sill (cm)', 'Exposed area (m²)', 'Pitch (cm)', 'Whole', 'Cut', 'Critical', 'Label'], records);
  }

  function plan(project) {
    const { sheets } = modelFor(project);
    return sheets.find(sheet => sheet.id === planScope) ?? sheets[1];
  }

  function renderPlan(project) {
    const { sheets } = modelFor(project), current = plan(project);
    planScope = current.id;
    const select = $('sheet-kind');
    const choices = group => group.map(sheet => option(sheet.id, `${sheet.sheetId} · ${sheet.title}`)).join('');
    select.innerHTML = `<optgroup label="Room plans">${choices(sheets.slice(0, 1))}</optgroup>
      <optgroup label="Tiling plans">${choices(sheets.filter(sheet => sheet.tiling))}</optgroup>
      <optgroup label="Wall elevations">${choices(sheets.filter(sheet => sheet.wall))}</optgroup>`;
    select.value = current.id;
    sheet(project, current);
  }

  function bindOutput() {
    $('sheet-kind').onchange = () => {
      const project = ctx.project();
      planScope = $('sheet-kind').value;
      const descriptor = plan(project);
      cutScope = descriptor.selected?.id ?? (descriptor.wall?.finish ? descriptor.wall.id : floor);
      sheet(project, descriptor);
    };
    const downloadSheet = (kind, svg) => {
      const data = new XMLSerializer().serializeToString(svg);
      ctx.download(`${filename(ctx.project().name)}-${filename(kind)}.svg`, new Blob([data], { type: 'image/svg+xml;charset=utf-8' }));
    };
    $('download-svg').onclick = () => downloadSheet(planScope, $('sheet'));
    $('download-technical').onclick = () => downloadSheet(technical, $('technical'));
    $('download-plan').onclick = () => {
      const project = ctx.project();
      downloadPlan(project, plan(project));
    };
    $('open-offcuts').onclick = () => $('offcuts-tab').click();
    $('cut-surface').onchange = () => {
      cutScope = $('cut-surface').value;
      planScope = cutScope === floor && ctx.project().regions?.length ? basePlan : cutScope;
      $('piece').value = '';
      renderCuts(ctx.project());
    };
    $('piece').onchange = () => {
      const { surfaces, pattern } = modelFor(ctx.project());
      const surface = surfaces.get(cutScope), model = pattern(surface);
      renderPiece(surface, model, cutPieces(model).find(piece => piece.id === $('piece').value));
    };
    $('download-parts').onclick = () => {
      const project = ctx.project();
      const tile = tileRows(project).map(({ id, label, material, model, tiled }) => [
        id, 'Tile', material, tiled ? model.pitch : '', number(model.area), ...tileClasses.map(key => tiled ? model.counts[key] : ''), '', '', '', '', '', label
      ]);
      const trim = trimRows(project).map(({ name, part, finish, start, end, length, pitch, pieces, side }) => [
        name, part, finish, pitch, '', '', '', '', start, end, length, pieces, side ?? '', name
      ]);
      downloadCSV(project, 'part-list', ['Surface', 'Part', 'Finish', 'Pitch (cm)', 'Area (m²)', 'Whole', 'Cut', 'Critical', 'From U (cm)', 'To U (cm)', 'Length (cm)', 'Pieces', 'Edge', 'Label'], [...tile, ...trim]);
    };
    $('download-cuts').onclick = () => {
      const project = ctx.project(), { surfaces, pattern } = modelFor(project);
      const surface = surfaces.get(cutScope), model = pattern(surface);
      const pieces = cutPieces(model).map(piece => [
        surface.id, piece.id, piece.tile.cut, piece.left, piece.bottom, piece.width, piece.height, piece.edges.map(number).join('; '), vertices(piece.tile.polygon),
        holeVertices(piece.tile), piece.holeEdges.map(edges => edges.map(number).join('; ')).join(' | '), surface.label, '', '', '', ''
      ]);
      const summary = [surface.id, '', '', '', '', '', '', '', '', '', '', surface.label, number(model.area), ...tileClasses.map(kind => model.counts[kind])];
      downloadCSV(project, `${filename(surface.id)}-cuts`, ['Surface', 'Piece', 'Class', 'X or U (cm)', 'Z or Y (cm)', 'Width (cm)', 'Height (cm)', 'Edges A onward (cm)',
        'Vertices (cm)', 'Hole vertices (cm)', 'Hole edges (cm)', 'Label', 'Exposed area (m²)', 'Whole', 'Cut', 'Critical'], [summary, ...pieces]);
    };
    $('download-install').onclick = () => {
      const project = ctx.project(), { openings } = modelFor(project);
      downloadCSV(project, 'installation', ['Mark', 'Type', 'ID', 'Surface', 'X (cm)', 'Z (cm)', 'Width (cm)', 'Depth (cm)', 'Height (cm)', 'Start U (cm)', 'Sill (cm)', 'End X (cm)', 'End Z (cm)'], [
        ...openings.map(o => [o.mark, o.label, o.id, o.wall.name, o.x, o.z, o.width, '', o.height, o.start, o.bottom, o.endX, o.endZ]),
        ...project.objects.map((item, i) => [i + 1, fixtureLabel[item.kind], item.id, floor, item.x, item.z, item.width, item.depth, item.height, '', '', '', ''])
      ]);
    };
  }

  function render() {
    if (ctx.workspace() === 'view') {
      const pose = ctx.getPose();
      $('projection').value = pose.projection;
      $('yaw').value = degrees(pose.yaw);
      $('tilt').value = degrees(pose.tilt);
      $('intensity').value = Math.round((lightDraft ?? ctx.project().light) * 100);
      $('light-value').textContent = `${$('intensity').value}%`;
      return;
    }
    if (ctx.workspace() !== 'output') return;
    $('draft').hidden = !ctx.hasDraft();
    const project = ctx.project(), selection = ctx.surface();
    if (sourceSelection !== selection) {
      sourceSelection = selection;
      const surface = modelFor(project).surfaces.get(selection);
      planScope = surface?.id ?? floor;
      cutScope = surface?.isFloor || surface?.finish ? surface.id : floor;
      outputStamp = undefined;
    }
    if (outputStamp?.project === project && outputStamp.tab === outputTab) return;
    outputStamp = { project, tab: outputTab };
    if (outputTab === 'plan') renderPlan(project);
    else if (outputTab === 'parts') renderParts(project);
    else if (outputTab === 'offcuts') renderCuts(project);
    else renderInstall(project);
  }

  function hasQueuedCaptures() {
    return jobs.some(job => !job.downloadRequested);
  }

  function reset() {
    viewpoints.clear();
    jobs = [];
    nextJob = 1;
    lightDraft = undefined;
    viewTab = 'camera';
    outputTab = 'plan';
    outputProject = outputModel = outputStamp = sourceSelection = undefined;
    planScope = cutScope = floor;
    $('slot').value = '1';
    $('size').value = '0';
    $('sheet-kind').value = floor;
    $('cut-surface').value = '';
    $('piece').value = '';
    syncTabs(viewTabs, viewTab);
    syncTabs(outputTabs, outputTab);
    renderSlots();
    renderQueue();
  }

  return { mount, render, reset, hasQueuedCaptures };
})();