'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const { fmt } = Drawing;
  const floor = 'Floor 1', north = Floor.walls[0].name;
  const views = ['floor', 'wall', 'three'];
  const areas = ['project', 'room', 'tile', 'object', 'view', 'output'];
  const tabs = { fast: 'tile-fast-tab', region: 'tile-region', place: 'tile-place', borders: 'tile-borders-tab', edges: 'tile-edges-tab' };
  const panels = Object.fromEntries(areas.map(id => [id, $(`${id}-workspace`)]));
  const modules = [ProjectWorkspace, DeliveryWorkspace, TileOptimize, TileFinishTools];
  const firstPose = { yaw: -14 * Math.PI / 180, tilt: 49 * Math.PI / 180, projection: 'Perspective', zoom: 1 };
  const defaultLayers = { grid: true, points: true, cuts: true, edges: true, outline: true };
  const layers = { ...defaultLayers };
  const cameraKeys = { ArrowLeft: [-0.35, 0], ArrowRight: [0.35, 0], ArrowUp: [0, 0.14], ArrowDown: [0, -0.14] };
  const canvas = $('scene'), plan = $('layout-plan'), elevation = $('wall-plan');
  const threePanel = $('three-panel'), floorPanel = $('floor-panel'), wallPanel = $('wall-panel');
  const workview = document.querySelector('.workview'), taskbar = document.querySelector('.taskbar'), outputStage = $('output-stage');
  const originEditor = $('origin-editor');
  const shapeEditor = $('region-editor');
  const shapeFields = Array.from(shapeEditor.elements).filter(field => field.name);
  const newShape = Symbol('new floor region');
  const layerOptions = $('layer-options'), surfacePicker = $('tile-surface');
  const fields = [$('x'), $('y')], material = $('material'), pitchField = $('pitch'), groutField = $('grout');
  const undo = $('undo'), redo = $('redo'), apply = $('apply');
  const zero = [0, 0];
  const history = [], future = [];
  const origins = new Map(), finishes = new Map(), shapes = new Map(), lastFocus = new Map();
  const bookmarks = new Map(), floorCache = new Map(), wallCache = new Map();
  const usedRegionIds = new Set();
  let project = ProjectWorkspace.fresh('Entry vestibule');
  let workspace = 'project', tool = 'region', view = 'three', lastPlan = 'floor';
  let pose = fittedPose(project), selection = null, selectionEnabled = true, addingRegion = false;
  let frame = 0, size, camera, cameraPose, gesture, sceneState, sceneModel;
  let cutModel, pickerKey;
  let needsStudioConnect = false, hostState;

  function fittedPose(doc, projection = firstPose.projection) {
    const { width, depth } = Floor.room(doc);
    const fitted = { ...firstPose, projection };
    if (width === Floor.width && depth === Floor.depth) return fitted;
    fitted.target = [201 + (width - Floor.width) / 2, 47, 151 + (depth - Floor.depth) / 2];
    fitted.distance = 680 * Math.max(1, width / Floor.width, depth / Floor.depth);
    return fitted;
  }

  function announce(text) { $('status').textContent = text; }
  const phase = ([x, y]) => `${fmt(x)}, ${fmt(y)} cm`;
  const equalPoint = (a, b) => a === b || Boolean(a && b && a[0] === b[0] && a[1] === b[1]);
  const degrees = angle => Math.round(angle * 180 / Math.PI);
  const minTilt = 5 * Math.PI / 180, maxTilt = 82 * Math.PI / 180;
  const clampTilt = tilt => Math.max(minTilt, Math.min(maxTilt, tilt));
  const regionFor = (id, doc = project) => TileRegions.get(doc, id);
  const labelFor = id => regionFor(id)?.name ?? id;
  const isFloor = id => id === floor || Boolean(regionFor(id));
  const wallFor = id => id ? Floor.wallByName(id, project) : null;
  const knownSurface = id => id === floor || regionFor(id) || wallFor(id);
  const canEditOrigin = id => isFloor(id) || Boolean(id && project.wallFinishes[id]);
  const savedOrigin = (id, doc = project) => id === floor ? doc.origin : regionFor(id, doc)?.origin ?? doc.wallOrigins?.[id] ?? zero;
  const shapeKey = () => addingRegion ? newShape : selection;
  const activeShape = () => workspace === 'tile' && tool === 'region' ? shapes.get(shapeKey()) : null;
  const activeOrigin = () => workspace === 'tile' && tool === 'region' && canEditOrigin(selection) && !activeShape() ? origins.get(selection) : null;
  const activeFinish = () => workspace === 'tile' && tool === 'place' ? finishes.get(selection) : null;
  const tileHasDraft = () => Boolean(origins.size || finishes.size || shapes.size || TileFinishTools.hasDraft?.());
  const decimal = text => /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text.trim()) ? Number(text.replace(',', '.')) : NaN;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const replaceRegion = (doc, record) => {
    doc.regions = regionFor(record.id, doc)
      ? doc.regions.map(region => region.id === record.id ? record : region)
      : [...(doc.regions ?? []), record];
    return doc;
  };

  function commit(label, update) {
    const next = structuredClone(project);
    update(next);
    if (JSON.stringify(next) === JSON.stringify(project)) return false;
    history.push({ label, doc: project });
    future.length = 0;
    project = next;
    refreshProject();
    return true;
  }

  function changeHistory(from, to, verb, button) {
    const step = from.pop();
    if (!step) return;
    const wasFocused = document.activeElement === button;
    to.push({ label: step.label, doc: project });
    project = step.doc;
    const discarded = refreshProject();
    if (wasFocused && button.disabled) (verb === 'Undo' ? redo : undo).focus();
    announce(`${verb} · ${step.label}${discarded ? ' · Preview removed because its surface is no longer available' : ''}`);
  }

  function refreshProject() {
    let discarded = false;
    const focused = document.activeElement;
    for (const [drafts, keep] of [[origins, canEditOrigin], [finishes, knownSurface], [shapes, id => id === newShape || regionFor(id)]]) {
      for (const id of drafts.keys()) {
        if (keep(id)) continue;
        drafts.delete(id);
        discarded = true;
      }
    }
    const lostSelection = selection && !knownSurface(selection);
    if (lostSelection) selection = floor;
    for (const bookmark of bookmarks.values()) {
      if (bookmark.selection && !knownSurface(bookmark.selection)) {
        bookmark.selection = floor;
        if (bookmark !== bookmarks.get('tile')) continue;
        lastFocus.delete('tile');
      }
    }
    if (discarded || lostSelection) clearHit();
    refresh();
    if ((discarded || lostSelection) && workspace === 'tile' && focused.closest('#origin-editor, #region-editor, #finish-editor, #remove-region, #edit-region')?.hidden) surfacePicker.focus();
    return discarded;
  }

  function replace(next) {
    project = structuredClone(next);
    history.length = future.length = 0;
    origins.clear();
    finishes.clear();
    shapes.clear();
    bookmarks.clear();
    usedRegionIds.clear();
    for (const { id } of project.regions ?? []) usedRegionIds.add(id);
    addingRegion = false;
    lastFocus.clear();
    selection = null;
    selectionEnabled = true;
    tool = 'region';
    view = 'three';
    lastPlan = 'floor';
    pose = fittedPose(project);
    Object.assign(layers, defaultLayers);
    for (const key of Object.keys(layers)) $(`show-${key}`).checked = layers[key];
    showLayers(false);
    for (const module of modules) module.reset?.();
    refresh();
  }

  // Record the control as focus leaves it, before a new work-area button receives focus.
  function rememberFocus(target) {
    if (!panels[workspace].contains(target) && !target.closest('.working')) return;
    lastFocus.set(workspace, {
      target,
      range: typeof target.selectionStart === 'number' ? [target.selectionStart, target.selectionEnd, target.selectionDirection] : null
    });
  }
  document.addEventListener('focusin', e => rememberFocus(e.target));
  document.addEventListener('focusout', e => rememberFocus(e.target));

  function restoreFocus(id) {
    const previous = lastFocus.get(id);
    const target = previous?.target;
    if (!target?.isConnected || target.disabled || target.closest('[hidden]')) {
      $(id === 'output' ? 'output-stage' : `${id}-tab`).focus();
      return;
    }
    target.focus();
    if (previous.range) target.setSelectionRange(...previous.range);
  }

  function setWorkspace(next) {
    if (workspace === next || !areas.includes(next)) return;
    if (workspace === 'room' || (workspace === 'tile' && tileHasDraft())) {
      bookmarks.set(workspace, { selection, view, lastPlan, pose, tool, addingRegion });
    }
    workspace = next;
    const bookmark = bookmarks.get(next);
    if (bookmark) {
      ({ selection, view, lastPlan, pose } = bookmark);
      if (next === 'tile') ({ tool, addingRegion } = bookmark);
      bookmarks.delete(next);
    }
    gesture = null;
    showLayers(false);
    clearHit();
    refresh();
    restoreFocus(next);
    if (activeOrigin() || activeFinish() || activeShape()) announce(`${addingRegion ? 'New region' : labelFor(selection)} · Preview resumed`);
  }

  function setView(next) {
    if (view === next || !views.includes(next)) return;
    view = next;
    if (next !== 'three') lastPlan = next;
    clearHit();
    refresh();
  }

  function setPose(next) {
    pose = { ...next, tilt: clampTilt(next.tilt) };
    syncPose();
    if (view === 'three') schedule();
    DeliveryWorkspace.render();
  }

  function selectSurface(id) {
    if (id && !knownSurface(id)) return;
    if (id === selection && !(workspace === 'tile' && addingRegion)) return;
    selection = id;
    if (workspace === 'tile') addingRegion = false;
    clearHit();
    refresh();
    announce(id ? `${labelFor(id)} selected` : 'No surface selected');
  }

  function download(filename, blob) {
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  const context = {
    project: () => project, commit, replace, refresh, setWorkspace, workspace: () => workspace,
    selectSurface, surface: () => selection ?? floor, setView, getView: () => view,
    getPose: () => ({ ...pose }), setPose, announce, download,
    activeTileTool: () => tool,
    hasTileDraft: tileHasDraft,
    hasDraft: () => tileHasDraft() || ProjectWorkspace.hasDraft(),
    hasPendingArtifacts: () => DeliveryWorkspace.hasQueuedCaptures()
  };

  function cached(cache, key, build) {
    if (!cache.has(key)) {
      if (cache.size >= 8) cache.delete(cache.keys().next().value);
      cache.set(key, build());
    }
    return cache.get(key);
  }

  function floorModelsFor(doc) {
    const key = JSON.stringify([doc.room, doc.origin, doc.pitch, doc.regions?.map(({ id, x, z, width, depth, origin, pitch }) => [id, x, z, width, depth, origin, pitch])]);
    return cached(floorCache, key, () => TileRegions.models(doc));
  }

  function modelForWall(id, origin, pitch, doc) {
    const openings = Floor.openings(doc, id).map(({ id, kind, start, width, bottom, height }) => [id, kind, start, width, bottom, height]);
    const key = JSON.stringify([id, Floor.wallByName(id, doc).length, origin, pitch, Floor.roomHeight(doc), openings]);
    return cached(wallCache, key, () => Floor.wallPattern(id, origin, pitch, doc));
  }

  function paint() {
    frame = 0;
    if (view !== 'three') return;
    const w = canvas.clientWidth, h = canvas.clientHeight, scale = devicePixelRatio || 1;
    if (!w || !h) return;
    if (!size || size.w !== w || size.h !== h || size.scale !== scale) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      size = { w, h, scale };
    }
    Drawing.scene(canvas, cameraForCanvas(), sceneModel, { ...sceneState, size });
    $('view-mode').textContent = `${pose.projection} · ${degrees(pose.yaw)}° / ${degrees(pose.tilt)}°`;
    if (needsStudioConnect) {
      needsStudioConnect = false;
      window.StudioApp.connect({ id: 'tile-course', onState: acceptStudioState });
    }
  }

  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }

  function cameraForCanvas() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    if (!cameraPose || cameraPose.pose !== pose || cameraPose.w !== w || cameraPose.h !== h) {
      camera = Floor.camera(pose, w, h);
      cameraPose = { pose, w, h };
    }
    return camera;
  }

  function draw() {
    const originDraft = activeOrigin(), finishDraft = activeFinish(), shapeDraft = activeShape();
    const finish = finishDraft && finishValue(finishDraft);
    const shape = shapeDraft && shapeValue(shapeDraft);
    const candidate = originDraft ? candidateFor(selection, originDraft) : null;
    const selectedWall = wallFor(selection);
    const wallId = selectedWall?.name ?? north;
    const activeWall = view === 'wall' || Boolean(selectedWall);
    let visibleProject = finish ? applyFinish({ ...project }, finish) : shape?.doc ?? project;
    if (candidate && isFloor(selection)) {
      visibleProject = selection === floor ? { ...visibleProject, origin: candidate }
        : replaceRegion({ ...visibleProject }, { ...regionFor(selection, visibleProject), origin: candidate });
    }
    const floorModels = floorModelsFor(visibleProject);
    const floorModel = floorModels.get(floor);
    const target = shape?.doc && addingRegion ? shape.record.id : selection;
    const id = view === 'wall' ? wallId : target ?? floor;
    const state = {
      project: visibleProject, floorModels, surfaceId: id, selected: id === target,
      origin: savedOrigin(id, shape?.doc ?? project), draft: id === selection ? candidate : null,
      editing: Boolean(originDraft && id === selection), layers, wallOrigins: visibleProject.wallOrigins
    };
    const wallModel = activeWall ? modelForWall(wallId, selection === wallId && candidate ? candidate : savedOrigin(wallId), visibleProject.wallFinishes[wallId]?.pitch ?? Floor.pitch, visibleProject) : null;
    if (view === 'floor') Drawing.plan(plan, floorModel, state);
    if (view === 'wall') {
      elevation.setAttribute('aria-label', `${wallId} elevation`);
      Drawing.wall(elevation, wallModel, state);
    }
    sceneState = state;
    sceneModel = floorModel;
    if (view === 'three') schedule();
    if (workspace === 'tile') renderTile(floorModels, wallModel, originDraft, candidate, finishDraft, finish, shapeDraft, shape);
    const preview = $('working-preview');
    const showsTarget = view === 'three' || (view === 'floor' ? isFloor(selection) : id === selection);
    const previewVisible = Boolean(finish || (originDraft && showsTarget) || (shape?.doc && view !== 'wall'));
    preview.hidden = !previewVisible;
    if (previewVisible) preview.textContent = `${shape?.doc ? shape.record.name : labelFor(selection)} · ${originDraft ? 'Starting point' : shape?.doc ? 'Shape' : 'Finish'} preview`;
    renderHints(originDraft);
  }

  function refresh() {
    const showingOutput = workspace === 'output';
    workview.hidden = taskbar.hidden = showingOutput;
    outputStage.hidden = !showingOutput;
    for (const id of areas) {
      const active = id === workspace;
      panels[id].hidden = !active;
      $(`${id}-tab`).setAttribute('aria-pressed', active);
    }
    for (const id of views) {
      const active = id === view, tab = $(`${id}-tab`);
      $(`${id}-panel`).hidden = !active;
      tab.setAttribute('aria-selected', active);
      tab.tabIndex = active ? 0 : -1;
    }
    $('camera-tools').hidden = view !== 'three';
    syncPose();
    $('project-name').textContent = project.name;
    undo.disabled = !history.length;
    redo.disabled = !future.length;
    if (showingOutput) renderHints(null);
    else draw();
    for (const module of modules) module.render();
  }

  function syncPose() {
    $('projection').value = pose.projection;
    $('zoom').value = Math.round((pose.zoom ?? 1) * 100);
    $('zoom-value').value = `${$('zoom').value}%`;
  }

  function renderHints(originDraft) {
    const editing = Boolean(originDraft);
    threePanel.dataset.mode = floorPanel.dataset.mode = wallPanel.dataset.mode = editing ? 'place' : 'select';
    $('view-hint').textContent = editing
      ? `Pick on ${labelFor(selection)} · Click to set · Shift-drag to orbit · Esc to cancel`
      : selectionEnabled ? `Drag to orbit · ${selection ? `${labelFor(selection)} selected` : 'Click a visible floor region or wall to select'}` : 'Drag to orbit · Surface picking off';
    $('snap-status').textContent = editing ? `${Floor.snapStep} cm study snap · cm` : 'cm';
    $('selection').setAttribute('aria-pressed', selectionEnabled);
    $('tile-tab').toggleAttribute('data-draft', tileHasDraft());
  }

  function renderSurfacePicker() {
    const regions = project.regions ?? [];
    const marked = id => origins.has(id) || finishes.has(id) || shapes.has(id);
    const floors = [[floor, floor, marked(floor)], ...regions.map(({ id, name }) => [id, name, marked(id)])];
    const walls = Floor.room(project).walls.map(({ name }) => [name, name, marked(name)]);
    const key = JSON.stringify([floors, walls]);
    if (pickerKey !== key) {
      pickerKey = key;
      const group = (label, options) => {
        const node = document.createElement('optgroup');
        node.label = label;
        for (const [id, name, draft] of options) {
          const duplicate = options.some(([otherId, otherName]) => otherId !== id && otherName === name);
          const option = new Option(duplicate ? `${name} (${id})` : name, id);
          if (draft) option.setAttribute('aria-description', 'Unapplied preview');
          node.append(option);
        }
        return node;
      };
      surfacePicker.replaceChildren(surfacePicker.options[0], group('Floor regions · bottom to top', floors), group('Walls', walls));
    }
    surfacePicker.value = (addingRegion && tool === 'region') ? '' : selection ?? '';
  }

  function shapeValue(draft) {
    const old = regionFor(draft.id) ?? draft.seed;
    const { raw } = draft;
    const record = {
      id: draft.id, name: raw.name.trim(), x: decimal(raw.x), z: decimal(raw.z),
      width: decimal(raw.width), depth: decimal(raw.depth), pitch: decimal(raw.pitch), color: raw.color
    };
    const [left, top, right, bottom] = TileRegions.bounds(record, Floor.room(project));
    record.origin = [clamp(old.origin[0], left, right), clamp(old.origin[1], top, bottom)];
    const doc = replaceRegion({ ...project }, record);
    const error = TileRegions.validate(doc);
    const changed = addingRegion || shapeFields.some(({ name }) => old[name] !== record[name]);
    return { doc: error ? null : doc, error, record, changed, movedOrigin: !equalPoint(old.origin, record.origin) };
  }

  function renderShape(draft, shape) {
    const selectedRegion = regionFor(selection);
    $('add-region').setAttribute('aria-pressed', Boolean(draft && addingRegion));
    $('edit-region').hidden = $('remove-region').hidden = !selectedRegion || addingRegion;
    $('edit-region').setAttribute('aria-pressed', Boolean(draft && !addingRegion));
    const layers = project.regions ?? [];
    const stack = !layers.length ? 'Add a region over Floor 1.'
      : selectedRegion ? `Layer ${layers.indexOf(selectedRegion) + 1} of ${layers.length} above Floor 1 · ${selectedRegion.id}`
      : `${layers.length} ${layers.length === 1 ? 'region' : 'regions'} above Floor 1. Select in the plan or Surface list.`;
    $('region-stack').textContent = stack;
    shapeEditor.hidden = !draft;
    if (!draft) return;
    $('shape-heading').textContent = addingRegion ? 'New floor region' : `${selectedRegion.name} · Region shape`;
    for (const field of shapeFields) {
      if (field.value !== draft.raw[field.name]) field.value = draft.raw[field.name];
    }
    const note = shape.error || (shape.movedOrigin && !addingRegion
      ? 'Preview · the saved starting point moves to the nearest boundary.'
      : 'Preview only · output uses saved geometry.');
    const state = $('shape-state');
    if (state.textContent !== note) state.textContent = note;
    state.classList.toggle('field-message', Boolean(shape.error));
    $('apply-region').disabled = !shape.doc || !shape.changed;
  }

  function startShape(create) {
    const id = create ? newShape : selection;
    if (!shapes.has(id)) {
      const seed = create ? TileRegions.create(project) : regionFor(id);
      if (!seed) { announce('No more floor regions can be added.'); return; }
      if (create) {
        if (usedRegionIds.has(seed.id)) {
          let number = Number(seed.id.slice(7));
          do { number = number < Number.MAX_SAFE_INTEGER ? number + 1 : 1; }
          while (usedRegionIds.has(`region-${number}`));
          seed.id = `region-${number}`;
          seed.name = `Region ${number}`;
        }
        usedRegionIds.add(seed.id);
      }
      const raw = Object.fromEntries(shapeFields.map(({ name }) => [name, String(seed[name])]));
      shapes.set(id, { id: seed.id, seed, raw });
    }
    addingRegion = create;
    clearHit();
    if (view === 'wall') setView('floor');
    else draw();
    const name = shapeEditor.elements.namedItem('name');
    name.focus();
    name.select();
  }

  function closeShape(applyDraft) {
    const draft = activeShape();
    if (!draft) return;
    const value = applyDraft && shapeValue(draft);
    if (applyDraft && (!value.doc || !value.changed)) return;
    const create = addingRegion;
    shapes.delete(shapeKey());
    addingRegion = false;
    if (value) {
      selection = value.record.id;
      commit(`${create ? 'Add' : 'Edit'} region · ${value.record.name}`, next => replaceRegion(next, value.record));
    } else draw();
    clearHit();
    const focus = !create ? $('edit-region') : value ? surfacePicker : $('add-region');
    focus.focus();
    announce(value ? `${value.record.name} · Region ${create ? 'added' : 'updated'}` : 'Region shape preview cancelled');
  }

  function removeRegion() {
    const region = regionFor(selection);
    if (!region) return;
    const focus = document.activeElement === $('remove-region') || shapeEditor.contains(document.activeElement);
    addingRegion = false;
    commit(`Remove region · ${region.name}`, next => { next.regions = next.regions.filter(({ id }) => id !== region.id); });
    if (focus) surfacePicker.focus();
    announce(`${region.name} · Region removed · Undo to restore`);
  }

  function renderTile(floorModels, wallModel, originDraft, candidate, finishDraft, finish, shapeDraft, shape) {
    for (const [id, tabId] of Object.entries(tabs)) {
      const button = $(tabId), active = tool === id;
      button.setAttribute('aria-pressed', active);
      $(button.getAttribute('aria-controls')).hidden = !active;
      button.toggleAttribute('data-draft', (id === 'region' && (origins.size > 0 || shapes.size > 0)) || (id === 'place' && finishes.size > 0));
    }
    renderSurfacePicker();
    surfacePicker.closest('label').hidden = tool !== 'place' && tool !== 'region';
    if (tool === 'place') {
      renderFinish(finishDraft, finish);
      return;
    }
    if (tool !== 'region') return;
    renderShape(shapeDraft, shape);
    const doc = shape?.doc ?? project;
    const region = shape?.doc ? shape.record : regionFor(selection);
    const wall = wallFor(selection);
    const model = wall && !region ? wallModel : floorModels.get(region?.id ?? floor);
    const hasTiling = Boolean(region || selection === floor || (wall && project.wallFinishes[selection]));
    const color = region?.color ?? (wall ? project.wallFinishes[selection]?.color ?? '#ddd8cb' : project.floorColor);
    const room = Floor.room(doc);
    $('region-kind').textContent = wall && !region ? 'Wall region' : 'Floor region';
    $('region-name').textContent = region?.name ?? selection ?? '—';
    $('region-material').style.setProperty('--material-color', color);
    $('region-material').setAttribute('aria-label', wall && !hasTiling ? 'Unfinished wall' : `${materialName(color)} tile preview`);
    $('region-width').textContent = `${fmt(region?.width ?? wall?.length ?? room.width)} cm`;
    $('region-height-label').textContent = region ? 'Depth' : 'Height';
    $('region-height').textContent = `${fmt(region?.depth ?? (wall ? Floor.roomHeight(doc) : room.depth))} cm`;
    $('region-x').textContent = `${fmt(region?.x ?? wall?.a[0] ?? 0)} cm`;
    $('region-y-label').textContent = region ? 'Distance Z' : 'Distance Y';
    $('region-y').textContent = `${fmt(region?.z ?? wall?.a[1] ?? 0)} cm`;
    $('area').textContent = `${(region ? region.width * region.depth / 10000 : model.area).toFixed(2)} m²`;
    $('region-format').textContent = wall && !hasTiling ? 'Not placed' : `${fmt(model.pitch)} × ${fmt(model.pitch)} cm`;
    $('saved-origin').textContent = wall && !hasTiling ? '—' : phase(region?.origin ?? savedOrigin(selection ?? floor));
    $('region-relations').hidden = !region;
    if (region) {
      const { visibleArea, overlapArea, adjacentLength } = TileRegions.relation(doc, region.id);
      $('region-visible').textContent = `${fmt(visibleArea / 10000)} m²`;
      $('region-overlap').textContent = overlapArea > 0 ? `${fmt(overlapArea)} cm²` : '—';
      $('region-adjacent').textContent = adjacentLength > 0 ? `${fmt(adjacentLength)} cm` : '—';
    }
    $('region-actions').hidden = !hasTiling || Boolean(shapeDraft);
    $('optimize-open').hidden = selection !== floor;
    $('modify').setAttribute('aria-pressed', Boolean(originDraft));
    originEditor.hidden = !originDraft;
    if (originDraft) {
      $('origin-heading').textContent = `${labelFor(selection)} · Starting point preview`;
      fields.forEach((field, i) => {
        if (field.value !== originDraft.raw[i]) field.value = originDraft.raw[i];
        field.setAttribute('aria-invalid', !candidate);
      });
      $('input-error').textContent = wall ? 'Enter a point on this wall outside its openings.'
        : region ? `Enter X and Y within ${region.name}.` : 'Enter X and Y within the L-shaped Floor 1.';
      $('input-error').hidden = Boolean(candidate);
      apply.disabled = !candidate || equalPoint(candidate, savedOrigin(selection));
    }
    $('measurements').hidden = !hasTiling || !layers.cuts;
    if (hasTiling && layers.cuts) {
      $('cut-surface').textContent = wall && !region ? 'Wall edge' : 'Floor edge';
      $('measurement-mode').textContent = originDraft || shapeDraft ? (candidate || shape?.doc ? 'Preview · not saved' : 'Current · invalid preview') : 'Current';
      const { whole, cut, critical } = model.counts;
      $('piece-counts').textContent = `${whole} whole · ${cut} cut · ${critical} critical`;
      if (model !== cutModel) {
        cutModel = model;
        const tbody = $('cuts');
        tbody.replaceChildren();
        for (const { name, width } of model.cuts) {
          const row = tbody.insertRow();
          row.insertCell().textContent = name;
          const value = row.insertCell();
          if (width !== null && width < Floor.minimum) {
            row.classList.add('warning');
            const marker = document.createElement('span');
            marker.setAttribute('aria-label', 'Critical cut');
            marker.textContent = '▵ ';
            value.append(marker);
          }
          value.append(width === null ? 'Whole tile' : `${fmt(width)} cm`);
        }
      }
    }
  }

  function startOrigin(useKeyboard) {
    if (!canEditOrigin(selection)) return;
    origins.set(selection, { raw: savedOrigin(selection).map(String), typed: false });
    if (isFloor(selection) && view === 'wall') setView('three');
    else if (!isFloor(selection) && view === 'floor') setView('wall');
    else draw();
    announce(`${labelFor(selection)} · Pick a starting point or enter X and Y`);
    if (useKeyboard) { fields[0].focus(); fields[0].select(); }
  }

  function validOrigin(id, point) {
    const region = regionFor(id);
    if (!region) return Floor.validPoint(id, point, project);
    const [x, z] = point;
    const [left, top, right, bottom] = TileRegions.bounds(region, Floor.room(project));
    return x >= left && x <= right && z >= top && z <= bottom;
  }

  function candidateFor(id, { raw }) {
    const point = raw.map(decimal);
    return validOrigin(id, point) ? point : null;
  }

  function finishOrigin(point) {
    if (!activeOrigin()) return;
    const id = selection;
    const name = labelFor(id);
    const focusEditor = originEditor.contains(document.activeElement);
    origins.delete(id);
    clearHit();
    if (point && !equalPoint(point, savedOrigin(id))) {
      commit(`Move ${name} starting point`, next => {
        if (id === floor) next.origin = point;
        else if (regionFor(id, next)) regionFor(id, next).origin = point;
        else next.wallOrigins[id] = point;
      });
      announce(`${name} · Starting point ${phase(point)}`);
    } else {
      draw();
      announce(point ? `${name} · Starting point unchanged · ${phase(point)}` : `Preview cancelled · ${name} starting point ${phase(savedOrigin(id))}`);
    }
    if (focusEditor) $('modify').focus();
  }

  function materialName(color) {
    return Array.from(material.options).find(option => option.value === color)?.textContent ?? color;
  }

  function finishFor(id) {
    return id === floor ? { color: project.floorColor, pitch: project.pitch } : regionFor(id) ?? project.wallFinishes[id];
  }

  function renderFinish(draft, value) {
    $('place-empty').hidden = Boolean(selection);
    $('finish-editor').hidden = !selection;
    if (!selection) return;
    const current = finishFor(selection);
    const name = regionFor(selection) ? materialName(current.color) : current?.name ?? materialName(current?.color);
    $('finish-current').textContent = current ? `${labelFor(selection)} · ${name} · ${fmt(current.pitch)} × ${fmt(current.pitch)} cm` : `${selection} · No tile finish`;
    const color = draft?.color ?? current?.color ?? '#b7aa97';
    if (!Array.from(material.options).some(option => option.value === color)) material.append(new Option(color, color));
    material.value = color;
    const pitch = draft?.pitch ?? String(current?.pitch ?? Floor.pitch);
    if (pitchField.value !== pitch) pitchField.value = pitch;
    groutField.value = draft?.grout ?? project.grout;
    $('cancel-finish').disabled = !draft;
    $('apply-finish').disabled = draft ? !value : Boolean(current);
    $('finish-state').textContent = draft ? (value ? 'Preview · output uses the committed finish.' : 'Enter a tile format from 10 to 150 cm.') : 'Grout applies to the whole project.';
  }

  function finishValue(draft) {
    const pitch = Number(draft.pitch);
    return pitch >= 10 && pitch <= 150 ? { ...draft, pitch } : null;
  }

  function applyFinish(doc, value) {
    doc.grout = value.grout;
    if (selection === floor) {
      doc.floorColor = value.color;
      doc.pitch = value.pitch;
    } else if (regionFor(selection, doc)) {
      replaceRegion(doc, { ...regionFor(selection, doc), color: value.color, pitch: value.pitch });
    } else {
      doc.wallFinishes = { ...doc.wallFinishes, [selection]: { ...doc.wallFinishes[selection], name: materialName(value.color), color: value.color, pitch: value.pitch } };
    }
    return doc;
  }


  function updateFinish() {
    if (!selection) return;
    const current = finishFor(selection);
    const draft = { color: material.value, pitch: pitchField.value, grout: groutField.value };
    if (current && current.color === draft.color && String(current.pitch) === draft.pitch && project.grout === draft.grout) finishes.delete(selection);
    else finishes.set(selection, draft);
    draw();
  }

  function closeFinish(useValue) {
    const draft = activeFinish(), id = selection;
    const value = draft ? finishValue(draft) : id && !finishFor(id) ? { color: material.value, pitch: pitchField.valueAsNumber, grout: groutField.value } : null;
    if (useValue ? !value : !draft) return;
    const wasFocused = [$('apply-finish'), $('cancel-finish')].includes(document.activeElement);
    finishes.delete(id);
    const changed = useValue && commit(`Place tile finish · ${labelFor(id)}`, next => applyFinish(next, value));
    if (!changed) draw();
    if (wasFocused) material.focus();
    announce(`${labelFor(id)} · ${useValue ? 'Finish applied' : 'Finish preview cancelled'}`);
  }

  function updateShape(event) {
    activeShape().raw[event.target.name] = event.target.value;
    draw();
  }

  function clearHit() {
    for (const panel of [threePanel, floorPanel, wallPanel]) delete panel.dataset.floor;
  }

  function surfaceAt(event) {
    const doc = activeShape() ? sceneState.project : project;
    if (view === 'three') {
      const camera = cameraForCanvas(), bounds = canvas.getBoundingClientRect();
      if (!camera || !bounds.width || !bounds.height) return null;
      const hit = Floor.hit(camera, (event.clientX - bounds.left) * canvas.clientWidth / bounds.width,
        (event.clientY - bounds.top) * canvas.clientHeight / bounds.height, doc);
      return hit?.surfaceId === floor ? { surfaceId: TileRegions.at(hit.point, doc), point: hit.point } : hit;
    }
    const svg = view === 'floor' ? plan : elevation;
    const transform = svg.getScreenCTM();
    if (!transform) return null;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    const point = [x, view === 'floor' ? y : Floor.roomHeight(project) - y];
    if (view === 'floor') return Floor.inside(point, doc) ? { surfaceId: TileRegions.at(point, doc), point } : null;
    const surfaceId = wallFor(selection)?.name ?? north;
    return Floor.validPoint(surfaceId, point, project) ? { surfaceId, point } : null;
  }

  function snapped(hit) {
    const origin = savedOrigin(selection), pitch = finishFor(selection).pitch, region = regionFor(selection);
    let point;
    if (region) {
      const snapAxis = (n, base, start, end) => {
        const joint = base + Math.round((n - base) / pitch) * pitch;
        const nearest = Math.abs(n - joint) < 1.7 ? joint : Math.round(n / Floor.snapStep) * Floor.snapStep;
        return clamp(nearest, start, end);
      };
      const [left, top, right, bottom] = TileRegions.bounds(region, Floor.room(project));
      point = [snapAxis(hit.point[0], origin[0], left, right), snapAxis(hit.point[1], origin[1], top, bottom)];
    } else point = Floor.snap(hit.point, origin, pitch, project, selection);
    return isFloor(selection) && TileRegions.at(point, project) !== selection ? hit.point : point;
  }

  function hoverOrigin(event) {
    const draft = activeOrigin();
    if (!draft || !event.isPrimary) return;
    const hit = surfaceAt(event), valid = hit?.surfaceId === selection;
    $(`${view}-panel`).dataset.floor = valid ? 'hit' : 'miss';
    if (!valid || draft.typed) return;
    const point = snapped(hit);
    if (equalPoint(point, candidateFor(selection, draft))) return;
    draft.raw = point.map(String);
    draw();
  }

  function clickSurface(event) {
    const draft = activeOrigin();
    if (!draft && !selectionEnabled) return;
    const hit = surfaceAt(event);
    if (draft) {
      if (hit?.surfaceId !== selection) { announce(`No point set · Pick on ${labelFor(selection)}`); return; }
      finishOrigin(snapped(hit));
    } else if (hit) selectSurface(hit.surfaceId);
  }

  function orbit(yaw, tilt) {
    pose = { ...pose, yaw: Math.atan2(Math.sin(pose.yaw + yaw), Math.cos(pose.yaw + yaw)), tilt: clampTilt(pose.tilt + tilt) };
    schedule();
  }

  function showLayers(open) {
    layerOptions.hidden = !open;
    $('layers').setAttribute('aria-expanded', open);
  }

  function openTouchedSurface() {
    const draft = activeOrigin();
    if (draft) {
      const point = candidateFor(selection, draft);
      if (point && !equalPoint(point, savedOrigin(selection))) finishOrigin(point);
      else fields[0].focus();
    } else if (selectionEnabled) {
      const id = view === 'wall' ? wallFor(selection)?.name ?? north : isFloor(selection) ? selection : floor;
      selectSurface(id);
      if (workspace === 'tile' && tool === 'region' && !$('region-actions').hidden) $('modify').focus();
    }
  }

  for (const id of areas) $(`${id}-tab`).onclick = () => setWorkspace(id);
  for (const [id, button] of Object.entries(tabs)) $(button).onclick = () => { tool = id; clearHit(); refresh(); };
  surfacePicker.onchange = () => {
    const id = surfacePicker.value || null;
    selectSurface(id);
    if (wallFor(id) && view !== 'wall') setView('wall');
    else if (isFloor(id) && view === 'wall') setView('floor');
  };
  $('add-region').onclick = () => startShape(true);
  $('edit-region').onclick = () => startShape(false);
  $('remove-region').onclick = removeRegion;
  $('cancel-region').onclick = () => closeShape(false);
  shapeEditor.addEventListener('input', updateShape);
  shapeEditor.onsubmit = event => { event.preventDefault(); closeShape(true); };

  for (const id of views) {
    const tab = $(`${id}-tab`);
    tab.onclick = () => setView(id);
    tab.onkeydown = event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const i = views.indexOf(view);
      const next = event.key === 'Home' ? views[0] : event.key === 'End' ? views.at(-1) : views[(i + (event.key === 'ArrowRight' ? 1 : 2)) % views.length];
      setView(next);
      $(`${next}-tab`).focus();
    };
  }
  $('fit').onclick = () => setPose(fittedPose(project, pose.projection));
  $('top').onclick = () => setPose({ ...pose, yaw: 0, tilt: maxTilt });
  $('projection').onchange = e => setPose({ ...pose, projection: e.target.value });
  $('zoom').oninput = e => {
    pose = { ...pose, zoom: e.target.valueAsNumber / 100 };
    $('zoom-value').value = `${e.target.value}%`;
    schedule();
  };
  for (const [i, id] of ['orbit-left', 'orbit-right', 'tilt-up', 'tilt-down'].entries()) {
    $(id).onclick = () => { orbit(...Object.values(cameraKeys)[i]); DeliveryWorkspace.render(); };
  }
  $('selection').onclick = () => {
    selectionEnabled = !selectionEnabled;
    renderHints(activeOrigin());
    announce(`Surface picking ${selectionEnabled ? 'on' : 'off'}${selection ? ` · ${labelFor(selection)} remains selected` : ''}`);
  };
  $('modify').onclick = e => activeOrigin() ? finishOrigin(null) : startOrigin(e.detail === 0);
  $('cancel').onclick = () => finishOrigin(null);
  undo.onclick = () => changeHistory(history, future, 'Undo', undo);
  redo.onclick = () => changeHistory(future, history, 'Redo', redo);
  originEditor.onsubmit = event => {
    event.preventDefault();
    const draft = activeOrigin(), point = draft && candidateFor(selection, draft);
    if (point && !equalPoint(point, savedOrigin(selection))) finishOrigin(point);
  };
  fields.forEach((field, i) => field.addEventListener('input', () => {
    const draft = activeOrigin();
    draft.raw[i] = field.value;
    draft.typed = true;
    draw();
  }));
  for (const field of [material, pitchField, groutField]) field.addEventListener('input', updateFinish);
  $('finish-editor').onsubmit = event => { event.preventDefault(); closeFinish(true); };
  $('cancel-finish').onclick = () => closeFinish(false);

  $('layers').onclick = () => showLayers(layerOptions.hidden);
  for (const key of Object.keys(layers)) $(`show-${key}`).onchange = e => { layers[key] = e.target.checked; draw(); };

  for (const surface of [canvas, plan, elevation]) surface.addEventListener('keydown', e => {
    if (surface === canvas && Object.hasOwn(cameraKeys, e.key)) {
      e.preventDefault();
      orbit(...cameraKeys[e.key]);
      DeliveryWorkspace.render();
    } else if (e.key === 'Enter') { e.preventDefault(); openTouchedSurface(); }
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: pose.yaw, tilt: pose.tilt, orbit: !activeOrigin() || e.shiftKey, moved: false, viewOnly: e.shiftKey };
  });
  canvas.addEventListener('pointermove', e => {
    if (gesture?.id === e.pointerId) {
      const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
      gesture.moved ||= Math.hypot(dx, dy) > 4;
      if (gesture.orbit) {
        if (gesture.moved) orbit(gesture.yaw - pose.yaw + dx * .008, gesture.tilt - pose.tilt + dy * .007);
        return;
      }
    }
    hoverOrigin(e);
  });
  canvas.addEventListener('pointerup', e => {
    if (gesture?.id !== e.pointerId) return;
    const previous = gesture;
    gesture = null;
    if (!previous.moved && !previous.viewOnly) clickSurface(e);
    else if (previous.orbit) DeliveryWorkspace.render();
  });
  canvas.addEventListener('lostpointercapture', () => { gesture = null; });
  for (const svg of [plan, elevation]) {
    svg.addEventListener('pointermove', hoverOrigin);
    svg.addEventListener('click', clickSurface);
  }
  for (const surface of [canvas, plan, elevation]) surface.addEventListener('pointerleave', clearHit);

  document.addEventListener('pointerdown', e => {
    if (!layerOptions.hidden && !e.target.closest('.drawing')) showLayers(false);
  }, true);
  const editsText = target => target.isContentEditable || target.matches('textarea,input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=range],[type=color],[type=file])');

  function acceptStudioState(state) {
    hostState = state;
    document.documentElement.toggleAttribute('data-studio-host', true);
    if ((state.active && state.visible) || !gesture) return;
    const { id } = gesture;
    gesture = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    clearHit();
  }

  const compact = matchMedia('(max-width: 740px)');
  window.addEventListener('resize', () => {
    if (!hostState?.active || !hostState.visible || !compact.matches || !document.hasFocus()) return;
    const target = document.activeElement;
    if (!target || !editsText(target)) return;
    const { top, bottom } = target.getBoundingClientRect();
    const height = document.documentElement.clientHeight;
    const offset = top < 0 ? top : bottom > height ? bottom - height : 0;
    if (offset) window.scrollBy(0, offset);
  });

  document.addEventListener('change', event => {
    // Losing the frame is not a confirmation of an unfinished camera number.
    if (hostState && (!hostState.active || !document.hasFocus()) &&
        event.target.matches('#delivery-yaw, #delivery-tilt')) event.stopPropagation();
  }, true);

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.target.closest('dialog[open]')) return;
    if (event.key === 'Escape') {
      if (!layerOptions.hidden) { showLayers(false); $('layers').focus(); }
      else if (activeOrigin()) finishOrigin(null);
      else if (activeShape()) closeShape(false);
      else if (activeFinish()) closeFinish(false);
      else return;
      event.preventDefault();
      return;
    }
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && !event.altKey && (key === 'z' || key === 'y') && !editsText(event.target)) {
      event.preventDefault();
      if (key === 'y' || event.shiftKey) redo.onclick();
      else undo.onclick();
    }
    if (event.key === 'F12' && workspace !== 'output') {
      event.preventDefault();
      setView(view === 'three' ? lastPlan : 'three');
      $(`${view}-tab`).focus();
    }
  });

  $('study-info').onclick = () => $('study-dialog').showModal();
  for (const module of modules) module.mount(context);
  new ResizeObserver(() => {
    if (needsStudioConnect) paint();
    else schedule();
  }).observe(threePanel);
  refresh();
  if (window.StudioApp && window.parent !== window) {
    needsStudioConnect = true;
    // Paint without waiting for a frame tick from the not-yet-revealed iframe.
    cancelAnimationFrame(frame);
    paint();
  }
})();
