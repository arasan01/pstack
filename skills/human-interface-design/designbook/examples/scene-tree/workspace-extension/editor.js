(() => {
  'use strict';

  const data = window.SceneProjectData;
  const resources = window.SceneResources;
  const $ = (id) => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const viewNames = { perspective: 'Perspective', top: 'Top Orthogonal', front: 'Front Orthogonal', right: 'Right Orthogonal' };
  const axes = ['X', 'Y', 'Z'];
  const vectorNames = ['position', 'rotation', 'scale'];
  const defaults = { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] };
  const transformLimit = 999;
  const project = { title: 'Courtyard', mainScene: 'courtyard', speed: 2.4, playerRadius: .30, grid: true, scriptText: data.script.text, visibleCollisionShapes: false };
  const files = new Map(data.files.map((file) => [file.path, { ...file }]));
  const scenes = new Map();
  const openTabs = [];
  const installedPackages = new Set();
  const messages = [];
  const ui = { workspace: '3D', sceneDock: 'scene', filesDock: 'files', inspectorDock: 'inspector', bottom: '', debug: 'session', compact: '', file: null, fileTrail: [], fileCursor: -1 };
  let active, running, serial = 0;
  const animationPlayer = 'courtyard-animation';
  const firstClip = { name: 'Crate slide', length: 2, keys: [{ time: 0, value: 1.05 }, { time: 2, value: 2.05 }] };
  const firstMaterial = { tint: '#939da9', emission: 0 };
  const gateMaterialFile = 'res://materials/gate_stone.tres';
  let animatedX = null, shaderPreview = null;
  let hosted = false;

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function button(text, click, className, title) {
    const node = element('button', className, text);
    node.type = 'button';
    if (title) node.title = title;
    node.addEventListener('click', click);
    return node;
  }
  function announce(message) { $('status').textContent = message; }
  const format = (value) => String(Math.round(value * 1000) / 1000 || 0);
  const titleCase = (word) => word[0].toUpperCase() + word.slice(1);
  const byId = (scene, id) => scene.nodes.find((node) => node.id === id);
  const selected = () => active && byId(active, active.selected);
  const dimensions = () => ui.workspace === '2D' ? 2 : 3;
  const dirty = (scene) => scene.nodes !== scene.saved;
  const isNarrow = () => matchMedia('(max-width:760px)').matches;

  function makeScene(fixture) {
    const nodes = structuredClone(fixture.nodes);
    if (fixture.id === 'courtyard') {
      nodes.find((node) => node.id === 'gate').material = firstMaterial;
      nodes.push({
        id: animationPlayer, name: 'AnimationPlayer', type: 'AnimationPlayer', parent: 'courtyard',
        position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], boxes: [],
        color: [147, 157, 169], collidable: false, clip: firstClip,
      });
    }
    const scene = {
      ...fixture, nodes, saved: nodes, history: [], cursor: 0,
      selected: null, selections: [], selectionCursor: -1,
      collapsed: new Set(), draft: null, gesture: null, field: null, mode: 'select',
      workspace: fixture.dimension === '2d' ? '2D' : '3D',
      cameras: {
        3: { yaw: .62, pitch: .38, view: 'perspective', target: [0, .85, .2], zoom: 1 },
        2: { yaw: 0, pitch: 0, view: 'top', target: [0, 0, 0], zoom: 1 },
      },
    };
    scenes.set(scene.id, scene);
    return scene;
  }
  const sceneFor = (id) => scenes.get(id) ?? (data.scenes[id] && makeScene(data.scenes[id]));
  const camera = () => active.cameras[dimensions()];

  const dot = (row, vector) => row[0] * vector[0] + row[1] * vector[1] + row[2] * vector[2];
  const plus = (a, b) => a.map((value, i) => value + b[i]);
  const minus = (a, b) => a.map((value, i) => value - b[i]);
  const transform = (matrix, vector) => matrix.map((row) => dot(row, vector));
  const transpose = (matrix) => matrix[0].map((_, i) => matrix.map((row) => row[i]));
  const multiply = (a, b) => transpose(transpose(b).map((column) => transform(a, column)));
  const identity = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const zero = [0, 0, 0];
  function basis([x, y, z], scale) {
    const [a, b, c] = [x, y, z].map((v) => v * Math.PI / 180);
    const cx = Math.cos(a), sx = Math.sin(a), cy = Math.cos(b), sy = Math.sin(b), cz = Math.cos(c), sz = Math.sin(c);
    return [
      [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx],
      [cx * sz, cx * cz, -sx],
      [-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx],
    ].map((row) => row.map((value, i) => value * scale[i]));
  }
  function inverse([[a,b,c],[d,e,f],[g,h,i]]) {
    const det = a * (e*i-f*h) - b * (d*i-f*g) + c * (d*h-e*g);
    return [[e*i-f*h,c*h-b*i,b*f-c*e],[f*g-d*i,a*i-c*g,c*d-a*f],[d*h-e*g,b*g-a*h,a*e-b*d]].map((row) => row.map((v) => v / det));
  }

  function fieldValue(draft) {
    if (draft.property === 'text') return draft.text;
    const raw = draft.text.trim();
    const value = Number(raw);
    if (!raw || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(value)) return undefined;
    if (Math.abs(value) > transformLimit || (draft.property === 'scale' && value <= 0)) return undefined;
    return value;
  }
  function editedNode(node, edit) {
    const value = fieldValue(edit);
    if (value === undefined || (edit.axis === null ? node[edit.property] === value : node[edit.property][edit.axis] === value)) return node;
    if (edit.axis === null) return { ...node, [edit.property]: value };
    const vector = node[edit.property].slice();
    vector[edit.axis] = value;
    return { ...node, [edit.property]: vector };
  }
  function worldNodes(nodes, edit, materialDraft) {
    const source = new Map(nodes.map((node) => [node.id, node]));
    const result = new Map();
    function resolve(id) {
      if (result.has(id)) return result.get(id);
      const node = source.get(id);
      const n = edit?.id === id ? editedNode(node, edit) : node;
      const p = n.parent ? resolve(n.parent) : null;
      const parentBasis = p ? transpose(p.basis) : identity;
      const position = plus(p?.position ?? zero, transform(parentBasis, n.position));
      const worldBasis = multiply(parentBasis, basis(n.rotation, n.scale));
      const localVisible = n.visible !== false;
      const world = { ...n, position, basis: transpose(worldBasis), positionAxes: transpose(parentBasis), localVisible, visible: localVisible && p?.visible !== false };
      const material = n.id === 'gate' && (materialDraft ?? n.material);
      if (material) world.color = window.SceneShader.color(n.color, material);
      result.set(id, world);
      return world;
    }
    return nodes.map((node) => resolve(node.id));
  }
  function renderViewport() {
    if (!active || !['3D', '2D'].includes(ui.workspace)) return;
    const animationEdit = ui.bottom === 'animation' && active.id === 'courtyard' && animatedX !== null
      ? { id: 'crate', property: 'position', axis: 0, text: String(animatedX) }
      : null;
    const nodes = worldNodes(active.nodes, active.gesture ?? active.draft ?? animationEdit, ui.bottom === 'shader' ? shaderPreview : null);
    viewport.render({ camera: camera(), nodes: nodes.filter((node) => node.visible), selected: active.selected, mode: active.mode, grid: project.grid, dimension: dimensions() });
    syncCameraLabel();
    const n = selected();
    const world = nodes.find(({ id }) => id === active.selected);
    $('selection-overlay').hidden = !n;
    if (n && world) $('selection-overlay').textContent = `${n.name}   ·   World X ${format(world.position[0])}${dimensions() === 3 ? ' m' : ''}`;
  }
  function syncCameraLabel() {
    const canvas = $('viewport');
    canvas.dataset.scene = active.id;
    canvas.dataset.selected = active.selected ?? '';
    canvas.dataset.yaw = camera().yaw.toFixed(5);
    canvas.dataset.pitch = camera().pitch.toFixed(5);
    canvas.dataset.view = camera().view;
  }
  const viewport = window.SceneViewport($('viewport'), {
    pick: selectNode,
    camera: syncCameraLabel,
    pointer({ x, y }) { $('pointer-readout').textContent = `${Math.round(x)}, ${Math.round(y)}`; },
    preview(id, axis, delta) {
      const node = byId(active, id);
      if (!node || !Number.isFinite(delta)) return;
      const value = Math.max(-999, Math.min(999, node.position[axis] + delta));
      active.gesture = { id, axis, property: 'position', text: format(value) };
      renderViewport();
      syncGestureField();
    },
    commit() {
      const edit = active.gesture;
      active.gesture = null;
      if (edit) applyField(edit);
    },
    cancel() {
      if (!active?.gesture) return;
      active.gesture = null;
      renderViewport();
      syncGestureField();
    },
  });
  const game = window.SceneGame($('game-workspace'), {
    report(event) { log(event.message, event.level, event.kind); renderCommands(); if (active) renderSignals(); },
    stop: stopGame,
  });
  const toolDocks = {
    animation: window.SceneAnimation($('animation-dock'), {
      positionLimit: transformLimit,
      commit(clip, label) { updateDockNode(animationPlayer, 'clip', clip, label); },
      preview(value) { animatedX = value; renderViewport(); },
      report: reportDock,
    }),
    shader: window.SceneShader($('shader-dock'), {
      commit(material, label) { updateDockNode('gate', 'material', material, label); },
      preview(value) { shaderPreview = value; renderViewport(); },
      report: reportDock,
    }),
    audio: window.SceneAudio($('audio-dock'), { report: reportDock }),
  };
  function reportDock(event, level, kind) {
    if (typeof event === 'string') log(event, level, kind);
    else log(event.message, event.level, event.kind);
  }
  function updateDockNode(id, property, value, label) {
    const node = byId(active, id);
    if (active.id !== 'courtyard' || !node) return;
    commit(label, active.nodes.map((item) => item === node ? { ...item, [property]: value } : item));
  }
  function renderToolDock() {
    const { id } = active;
    if (ui.bottom === 'animation') toolDocks.animation.render({ clip: byId(active, animationPlayer)?.clip, target: byId(active, 'crate'), sceneId: id });
    if (ui.bottom === 'shader') toolDocks.shader.render({ material: byId(active, 'gate')?.material, target: byId(active, 'gate'), sceneId: id });
    if (ui.bottom === 'audio') toolDocks.audio.render();
  }

  function log(message, level = 'info', kind = 'editor') {
    if (!message) return;
    messages.push({ message, level, kind });
    if (ui.bottom) renderBottom();
    announce(message);
  }
  function updateProject(delta) {
    Object.assign(project, delta);
    if (delta.title) document.title = `${project.title} · Godot Editor study`;
    if (active) { renderCommands(); renderViewport(); }
    log('Project settings updated');
  }
  function rememberField() {
    const field = document.activeElement;
    if (active && field?.hasAttribute('data-transform-field')) active.field = field.id;
  }
  function showScene(id) {
    const next = sceneFor(id);
    if (!next) return;
    if (active && next !== active) {
      rememberField();
      viewport.cancel();
      toolDocks[ui.bottom]?.suspend();
    }
    active = next;
    if (!openTabs.includes(id)) openTabs.push(id);
    ui.workspace = next.workspace;
    if (next.field && next.draft) {
      pressDock('inspectorDock', 'inspector');
      if (isNarrow()) setCompact('inspector');
    }
    renderEditor();
    if (next.field && next.draft) $(next.field)?.focus({ preventScroll: true });
  }
  function selectNode(id) {
    if (active.selected === id) return;
    active.selected = id;
    active.selections.splice(active.selectionCursor + 1, Infinity, id);
    active.selectionCursor = active.selections.length - 1;
    expandParents(id);
    renderTree(); updateFileSelection(); renderImport(); renderInspector(); renderViewport(); renderCommands();
    if (id === animationPlayer) setBottom('animation');
  }
  function expandParents(id) {
    let node = byId(active, id);
    while (node?.parent) {
      active.collapsed.delete(node.parent);
      node = byId(active, node.parent);
    }
  }
  function trackSelection(step) {
    for (let i = active.selectionCursor + step; i >= 0 && i < active.selections.length; i += step) {
      const id = active.selections[i];
      if (id !== null && !byId(active, id)) continue;
      active.selectionCursor = i;
      active.selected = id;
      expandParents(id);
      renderEditor();
      return;
    }
  }
  function commit(label, nodes, id = active.selected) {
    const scene = active;
    scene.history.splice(scene.cursor, Infinity, { label, before: scene.nodes, after: nodes });
    scene.cursor++;
    scene.nodes = nodes;
    if (id && byId(scene, id)) {
      if (scene.selected !== id) {
        scene.selections.splice(scene.selectionCursor + 1, Infinity, id);
        scene.selectionCursor = scene.selections.length - 1;
      }
      scene.selected = id;
      expandParents(id);
    } else scene.selected = null;
    log(label);
    renderEditor();
  }
  function historyTo(target) {
    if (target === active.cursor) return;
    const step = target < active.cursor ? -1 : 1;
    while (active.cursor !== target) {
      const index = step < 0 ? active.cursor - 1 : active.cursor;
      const entry = active.history[index];
      active.nodes = entry[step < 0 ? 'before' : 'after'];
      active.cursor += step;
      log(`${step < 0 ? 'Undo' : 'Redo'}: ${entry.label}`);
    }
    if (!byId(active, active.selected)) active.selected = null;
    if (active.draft && !byId(active, active.draft.id)) active.draft = null;
    renderEditor();
  }
  function applyField(edit) {
    const node = byId(active, edit.id);
    if (!node || fieldValue(edit) === undefined) return false;
    const changed = editedNode(node, edit);
    if (active.draft === edit || (active.draft?.id === edit.id && active.draft.property === edit.property && active.draft.axis === edit.axis)) active.draft = null;
    if (changed !== node) {
      const label = `${node.name}: ${titleCase(edit.property)}${edit.axis === null ? '' : ` ${axes[edit.axis]}`}`;
      commit(label, active.nodes.map((item) => item === node ? changed : item));
    } else { renderInspector(); renderViewport(); }
    return true;
  }
  function cancelField() {
    if (!active.draft) return;
    active.draft = null;
    active.field = null;
    renderInspector(); renderViewport(); renderCommands();
  }
  function save(scene = active) {
    scene.saved = scene.nodes;
    log(`Saved ${scene.path}`);
    renderTabs();
  }
  function saveAll() { for (const scene of scenes.values()) if (dirty(scene)) save(scene); }
  const commandDisabled = {
    'add-node': () => !active, instantiate: () => !active, reparent: () => !selected()?.parent,
    undo: () => !active?.cursor, redo: () => !active || active.cursor >= active.history.length,
    'previous-node': () => !active || active.selectionCursor <= 0,
    'next-node': () => !active || active.selectionCursor + 1 >= active.selections.length,
    frame: () => !selected() || !['2D', '3D'].includes(ui.workspace), position: () => !selected(), 'reset-transform': () => !selected(),
    rotation: () => !selected(), scale: () => !selected(),
    pause: () => !running || game.getState()?.completed, step: () => !running || !game.getState()?.paused, stop: () => !running,
    'close-scene': () => openTabs.length <= 1,
    'run-scene': () => !active,
    'file-back': () => ui.fileCursor <= 0, 'file-forward': () => ui.fileCursor >= ui.fileTrail.length - 1,
  };
  function renderCommands() {
    for (const control of all('[data-command]')) control.disabled = Boolean(commandDisabled[control.dataset.command]?.());
    for (const control of all('[data-mode]')) control.setAttribute('aria-pressed', String(control.dataset.mode === active?.mode));
    for (const control of all('[data-command="grid"]')) control.setAttribute('aria-pressed', String(project.grid));
    for (const control of all('[data-command="collision"]')) control.setAttribute('aria-pressed', String(project.visibleCollisionShapes));
    for (const control of all('.run-buttons [data-command="run-project"]')) control.dataset.running = String(Boolean(running));
    for (const control of all('[data-command="pause"]')) control.setAttribute('aria-pressed', String(Boolean(game.getState()?.paused)));
  }

  function renderTabs() {
    const tabs = $('scene-tabs');
    const hadTabFocus = tabs.contains(document.activeElement);
    tabs.replaceChildren();
    for (const id of openTabs) {
      const scene = scenes.get(id);
      const tab = button(`${scene.dimension === '2d' ? '◌' : '◈'} ${scene.title}${dirty(scene) ? ' (*)' : ''}`, () => showScene(id));
      tab.dataset.sceneTab = id;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(scene === active));
      tab.tabIndex = scene === active ? 0 : -1;
      tabs.append(tab);
    }
    if (hadTabFocus) tabs.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
  }
  const nodeGlyphs = {
    Node3D: 'M8 2 14 5.5V11L8 14 2 11V5.5Z M2 5.5 8 9 14 5.5 M8 9V14',
    StaticBody3D: 'M2 4H14V12H2Z M2 8H14 M6 4V8 M10 8V12',
    MeshInstance3D: 'M8 1 15 8 8 15 1 8Z M1 8H15 M8 1 5 8 8 15 11 8Z',
    Marker3D: 'M1 8H15 M8 1V15 M3 8A5 5 0 1 0 13 8 5 5 0 1 0 3 8',
    Area3D: 'M2 6V2H6 M10 2H14V6 M14 10V14H10 M6 14H2V10 M6 6H10V10H6Z',
    AnimationPlayer: 'M2 8H14 M2 5V11 M6 11V5L11 8Z M14 5V11',
  };
  function iconFor(node) {
    const icon = element('span', `node-icon${active.dimension === '2d' ? ' blue' : node.role === 'beacon' ? ' green' : ''}`);
    const path = nodeGlyphs[node.type] ?? 'M2 3H14V13H2Z M2 6H14';
    icon.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"><path d="${path}"/></svg>`;
    return icon;
  }
  const isDescendant = (ancestor, nodeId) => {
    for (let node = byId(active, nodeId); node?.parent; node = byId(active, node.parent)) if (node.parent === ancestor) return true;
    return false;
  };
  function renderTree() {
    const root = $('tree');
    const focused = document.activeElement?.dataset.node;
    root.replaceChildren();
    const query = $('filter-nodes').value.trim().toLowerCase();
    const children = new Map();
    for (const node of active.nodes) {
      if (!children.has(node.parent)) children.set(node.parent, []);
      children.get(node.parent).push(node);
    }
    const matches = (node) => query.startsWith('t:') ? node.type.toLowerCase().includes(query.slice(2).trim()) : node.name.toLowerCase().includes(query);
    const containsMatch = (node) => matches(node) || (children.get(node.id) ?? []).some(containsMatch);
    function branch(parent, depth) {
      for (const node of children.get(parent) ?? []) {
        if (query && !containsMatch(node)) continue;
        const row = element('div', 'node-entry');
        row.style.setProperty('--depth', depth);
        const expanded = !active.collapsed.has(node.id);
        if (children.has(node.id)) {
          const fold = button(expanded ? '▾' : '▸', () => {
            if (expanded) active.collapsed.add(node.id); else active.collapsed.delete(node.id);
            renderTree();
            root.querySelector(`[data-fold="${node.id}"]`)?.focus();
          }, 'fold', `${expanded ? 'Collapse' : 'Expand'} ${node.name}`);
          fold.dataset.fold = node.id;
          fold.setAttribute('aria-label', `${expanded ? 'Collapse' : 'Expand'} ${node.name}`);
          fold.setAttribute('aria-expanded', String(expanded || Boolean(query)));
          row.append(fold);
        } else row.append(element('span', 'node-indent'));
        const item = button('', () => selectNode(node.id), 'node-row', `${node.name} · ${node.type}`);
        item.dataset.node = node.id;
        item.dataset.parent = node.parent ?? '';
        item.setAttribute('aria-pressed', String(node.id === active.selected));
        const glyph = iconFor(node);
        glyph.setAttribute('aria-hidden', 'true');
        item.append(glyph, element('span', '', node.name));
        item.draggable = Boolean(node.parent);
        item.addEventListener('dragstart', (event) => event.dataTransfer.setData('application/x-scene-node', node.id));
        item.addEventListener('dragover', (event) => {
          if (Array.from(event.dataTransfer.types).some((type) => type === 'application/x-scene-node' || type === 'application/x-scene-resource')) {
            event.preventDefault(); row.classList.add('drop-target');
          }
        });
        item.addEventListener('dragleave', () => row.classList.remove('drop-target'));
        item.addEventListener('drop', (event) => {
          event.preventDefault(); row.classList.remove('drop-target');
          const path = event.dataTransfer.getData('application/x-scene-resource');
          const id = event.dataTransfer.getData('application/x-scene-node');
          if (path && files.has(path)) addInstance(files.get(path), node.id);
          else if (id) moveParent(id, node.id, true);
        });
        row.append(item);
        if (node.link) {
          const link = button('▣', () => openResource(node.link), 'node-link', `Open source scene for ${node.name}`);
          link.setAttribute('aria-label', link.title); row.append(link);
        } else if (node.script) {
          const script = button('▤', () => openResource(node.script), 'node-link', `Open script for ${node.name}`);
          script.setAttribute('aria-label', script.title); row.append(script);
        }
        root.append(row);
        if (expanded || query) branch(node.id, depth + 1);
      }
    }
    branch(null, 0);
    if (!root.childElementCount) root.append(element('p', 'dock-note', 'No nodes match the filter.'));
    if (focused) root.querySelector(`[data-node="${focused}"]`)?.focus({ preventScroll: true });
  }

  function renderInspector() {
    const node = selected();
    const root = $('properties');
    root.replaceChildren();
    $('inspector-title').textContent = node?.name ?? '';
    if (!node) { root.append(element('p', 'dock-note', 'No object selected')); renderSignals(); return; }
    const filter = $('filter-properties').value.trim().toLowerCase();
    root.append(element('div', 'object-name', node.name));
    if (!filter || node.type.toLowerCase().includes(filter)) root.append(element('div', 'class-name', node.type));
    if (node.link && !filter) {
      root.append(button('▣ Open source scene', () => openResource(node.link), 'inspector-command'));
      root.append(element('p', 'dock-note', node.link));
    }
    if (node.script && !filter) root.append(button('▤ Open attached script', () => openResource(node.script), 'inspector-command'));
    if (!filter && node.id === animationPlayer) root.append(button('Open Animation', () => setBottom('animation'), 'inspector-command'));
    if ((!filter || 'shader material'.includes(filter)) && node.material) root.append(button('GateStone · Shader Parameters', () => setBottom('shader'), 'inspector-command'));
    const visibleProperties = vectorNames.filter((name) => 'transform'.includes(filter) || name.includes(filter));
    if (visibleProperties.length) {
      const transform = element('details', 'properties-group');
      transform.open = node.id === active.draft?.id || active.transformOpen !== false;
      transform.append(element('summary', '', 'Transform'));
      transform.addEventListener('toggle', () => { if (transform.isConnected) active.transformOpen = transform.open; });
      for (const property of visibleProperties) {
        const group = element('fieldset', 'vector');
        const unit = property === 'position' && active.dimension === '3d' ? 'm' : property === 'rotation' ? '°' : '';
        group.append(element('legend', '', unit ? `${titleCase(property)} (${unit})` : titleCase(property)));
        const components = element('div', 'components');
        const componentsFor = active.dimension === '2d' ? (property === 'rotation' ? [2] : [0, 1]) : [0,1,2];
        for (const index of componentsFor) {
          const axis = axes[index];
          const label = element('label', 'axis-field');
          label.append(element('span', `axis-${axis.toLowerCase()}`, axis.toLowerCase()));
          label.append(transformField(node, property, index, unit));
          components.append(label);
        }
        group.append(components); transform.append(group);
      }
      root.append(transform);
    }
    if (typeof node.text === 'string' && 'text'.includes(filter)) {
      const property = element('label', 'text-property');
      property.append(element('span', '', 'Text'), transformField(node, 'text', null, ''));
      root.append(property);
    }
    if (!filter || 'visibility'.includes(filter)) {
      const visibility = element('details', 'properties-group');
      visibility.append(element('summary', '', 'Visibility'));
      const label = element('label', 'dock-tools');
      const checkbox = element('input'); checkbox.type = 'checkbox'; checkbox.checked = node.visible !== false;
      checkbox.addEventListener('change', () => commit(`${node.name}: Visibility`, active.nodes.map((item) => item === node ? { ...node, visible: checkbox.checked } : item)));
      label.append(checkbox, element('span', '', 'Visible')); visibility.append(label); root.append(visibility);
    }
    if (node.parent && !filter) root.append(button('Reparent…', openReparent, 'inspector-command'));
    const draftNote = element('div', 'draft-note'); draftNote.id = 'draft-note'; root.append(draftNote);
    renderDraftNote(); renderSignals();
  }
  function transformField(node, property, axis, unit) {
    const input = element('input');
    const suffix = axis === null ? '' : `-${axes[axis].toLowerCase()}`;
    input.id = `${property}${suffix}`;
    input.dataset.transformField = '';
    input.dataset.property = property;
    input.dataset.axis = axis === null ? '' : axis;
    input.autocomplete = 'off'; input.spellcheck = false;
    if (axis !== null) input.inputMode = 'decimal';
    input.setAttribute('aria-label', `${titleCase(property)}${axis === null ? '' : ` ${axes[axis]}`}${unit === 'm' ? ' (meters)' : unit === '°' ? ' (degrees)' : ''}`);
    const edit = active.gesture ?? active.draft;
    const matching = edit?.id === node.id && edit.property === property && edit.axis === axis;
    input.value = matching ? edit.text : axis === null ? node[property] : format(node[property][axis]);
    if (matching && fieldValue(edit) === undefined) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'draft-note');
    }
    input.addEventListener('focus', () => { active.field = input.id; });
    input.addEventListener('input', () => {
      active.draft = { id: node.id, property, axis, text: input.value };
      if (hosted) setCompact('inspector');
      const invalid = fieldValue(active.draft) === undefined;
      if (invalid) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', 'draft-note'); }
      else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
      renderDraftNote(); renderViewport();
    });
    input.addEventListener('keydown', (event) => {
      if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
      event.preventDefault(); event.stopPropagation();
      const edit = active.draft;
      if (edit?.id !== node.id) return;
      if (event.key === 'Escape') cancelField();
      else if (!applyField(edit)) { announce('Enter a valid value before applying.'); return; }
      $(input.id)?.focus({ preventScroll: true });
    });
    return input;
  }
  function renderDraftNote() {
    const label = $('draft-note');
    if (!label) return;
    const draft = active.draft;
    label.hidden = draft?.id !== active.selected;
    label.textContent = !draft ? '' : fieldValue(draft) === undefined ? 'Enter a valid number. Escape cancels the draft.' : 'Preview only · Enter applies · Escape cancels';
  }
  function syncGestureField() {
    const node = selected();
    if (!node) return;
    const edit = active.gesture ?? active.draft;
    for (const input of all('[data-transform-field]')) {
      const axis = input.dataset.axis === '' ? null : Number(input.dataset.axis);
      const property = input.dataset.property;
      if (edit?.id === node.id && edit.axis === axis && edit.property === property) input.value = edit.text;
      else input.value = axis === null ? node[property] : format(node[property][axis]);
    }
  }
  function renderSignals() {
    const node = selected();
    const panel = $('signal-panel');
    panel.replaceChildren();
    if (!node) { panel.append(element('p', 'dock-note', 'Select a node to inspect its signals.')); return; }
    panel.append(element('div', 'dock-heading', node.name));
    const canConnectPressed = active.dimension === '2d' && node.type === 'Button';
    if (canConnectPressed) {
      const signal = element('div', 'signal-row signal-actions');
      signal.append(element('strong', '', 'pressed()'));
      const connect = button('Connect…', () => connectPressed(node), 'dock-command');
      connect.id = 'connect-pressed';
      connect.disabled = !active.nodes.some((target) => canReceivePressed(node, target));
      signal.append(connect);
      panel.append(signal);
      for (const connection of node.connections ?? []) {
        if (connection.signal !== 'pressed') continue;
        const target = byId(active, connection.target);
        if (!target) continue;
        const row = element('div', 'signal-row signal-actions');
        row.dataset.connectionTarget = target.id;
        row.dataset.connectionMethod = connection.method;
        const path = nodePath(target);
        const disconnect = button('Disconnect', () => {
          const current = byId(active, node.id);
          setConnections(current, current.connections.filter((item) => item !== connection), `Disconnect ${node.name}.pressed → ${path}.${connection.method}()`);
          $('connect-pressed')?.focus();
        }, 'dock-command');
        disconnect.setAttribute('aria-label', `Disconnect ${path}.${connection.method}()`);
        row.append(element('span', '', `${path}.${connection.method}()`), disconnect);
        panel.append(row);
      }
    }
    const signals = node.role === 'beacon' || node.role === 'goal' ? ['body_entered', 'body_exited', 'tree_entered', 'tree_exited'] : ['tree_entered', 'tree_exited', 'visibility_changed'];
    for (const name of signals) panel.append(element('div', 'signal-row', `${name}()`));
    panel.append(element('p', 'dock-note', canConnectPressed
      ? 'Connect pressed() to a HUD item to test it in Game.'
      : 'Signals are shown for inspection. Runtime contact and collection appear in Debugger during play.'));
    const events = messages.filter((event) => event.kind !== 'editor' && event.message.includes(node.name));
    for (const event of events.slice(-4)) panel.append(element('div', 'signal-row', event.message));
  }
  function nodePath(node) {
    const names = [node.name];
    for (let parent = byId(active, node.parent); parent; parent = byId(active, parent.parent)) names.unshift(parent.name);
    return names.join('/');
  }
  function canReceivePressed(source, target) {
    return target.id !== source.id && ['ColorRect', 'Label', 'Panel', 'Button'].includes(target.type) && !isDescendant(target.id, source.id);
  }
  function setConnections(node, connections, label) {
    commit(label, active.nodes.map((item) => item.id === node.id ? { ...item, connections } : item));
  }
  function connectPressed(node) {
    const eligible = active.nodes.filter((target) => canReceivePressed(node, target));
    const body = showDialog('Connect Signal · pressed()');
    const form = element('form', 'dialog-form');
    const target = element('select'); target.id = 'signal-target';
    for (const item of eligible) {
      const option = element('option', '', nodePath(item)); option.value = item.id; target.append(option);
    }
    const method = element('select'); method.id = 'signal-method';
    for (const name of ['hide', 'show']) {
      const option = element('option', '', `${name}()`); option.value = name; method.append(option);
    }
    const targetLabel = element('label', '', 'Receiver Node'); targetLabel.append(target);
    const methodLabel = element('label', '', 'Receiver Method'); methodLabel.append(method);
    const notice = element('p', 'dock-note'); notice.setAttribute('role', 'status');
    const submit = element('button', 'confirm-primary', 'Connect'); submit.id = 'signal-connect-apply';
    const actions = element('div', 'dialog-actions'); actions.append(button('Cancel', () => dialog.close()), submit);
    form.append(targetLabel, methodLabel, notice, actions); body.append(form);
    function refresh() {
      const duplicate = (node.connections ?? []).some((item) => item.signal === 'pressed' && item.target === target.value && item.method === method.value);
      notice.textContent = duplicate ? 'This connection already exists.' : '';
      notice.hidden = !duplicate;
      submit.disabled = !target.value || duplicate;
    }
    form.addEventListener('change', refresh);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const connection = { signal: 'pressed', target: target.value, method: method.value };
      dialog.close();
      setConnections(node, [...(node.connections ?? []), connection], `Connect ${node.name}.pressed → ${nodePath(byId(active, connection.target))}.${connection.method}()`);
      $('connect-pressed')?.focus();
    });
    refresh(); target.focus();
  }

  function selectFile(path, track = true) {
    if (track && ui.file !== path) {
      ui.fileTrail.splice(ui.fileCursor + 1, Infinity, path);
      ui.fileCursor = ui.fileTrail.length - 1;
    }
    ui.file = path;
    updateFileSelection(); renderImport(); renderCommands();
  }
  function fileBack(step) {
    ui.fileCursor += step;
    selectFile(ui.fileTrail[ui.fileCursor], false);
  }
  const fileSymbols = { scene: '▣', script: '▤', material: '◉' };
  function renderFiles() {
    const root = $('files');
    const focused = document.activeElement?.dataset.file;
    root.replaceChildren();
    const query = $('filter-files').value.trim().toLowerCase();
    const list = [...files.values()].filter((file) => file.path.toLowerCase().includes(query));
    const groups = new Map();
    for (const file of list) {
      const folder = file.path.slice(6, file.path.lastIndexOf('/') + 1);
      if (!groups.has(folder)) groups.set(folder, []);
      groups.get(folder).push(file);
    }
    root.append(element('div', 'file-group', '★ Favorites:'), element('div', 'file-group', '▾ ▰ res://'));
    for (const [folder, entries] of groups) {
      if (folder) root.append(element('div', 'file-group', `  ▰ ${folder.slice(0, -1)}`));
      for (const file of entries) {
        const item = button('', () => selectFile(file.path), 'list-row file-row', file.path);
        item.dataset.file = file.id;
        item.dataset.path = file.path;
        item.setAttribute('aria-pressed', String(file.path === ui.file));
        const glyph = element('span', 'file-icon', fileSymbols[file.type] ?? '▪'); glyph.setAttribute('aria-hidden', 'true');
        item.append(glyph, element('span', '', file.name));
        item.addEventListener('dblclick', () => openResource(file.path));
        if (file.type === 'scene') {
          item.draggable = true;
          item.addEventListener('dragstart', (event) => event.dataTransfer.setData('application/x-scene-resource', file.path));
        }
        root.append(item);
      }
    }
    if (!list.length) root.append(element('p', 'dock-note', 'No resources match the filter.'));
    if (focused) root.querySelector(`[data-file="${focused}"]`)?.focus({ preventScroll: true });
    updateFileSelection();
  }
  function updateFileSelection() {
    for (const item of all('[data-path]', $('files'))) item.setAttribute('aria-pressed', String(item.dataset.path === ui.file));
    const path = ui.file ?? 'res://';
    const pathOutput = $('file-path');
    pathOutput.textContent = path;
    pathOutput.title = path;
    pathOutput.setAttribute('aria-label', path);
    const actions = $('file-actions'); actions.replaceChildren();
    const file = files.get(ui.file);
    if (file) {
      actions.append(button(file.type === 'scene' ? 'Open Scene' : 'Open Resource', () => openResource(file.path)));
      if (file.type === 'scene' && canInstance(file)) actions.append(button('Instantiate in ' + (selected()?.name ?? active.nodes[0].name), () => addInstance(file)));
    }
  }
  function renderImport() {
    const root = $('import-panel'); root.replaceChildren();
    const file = files.get(ui.file);
    if (!file) { root.append(element('p', 'dock-note', 'Select a resource in FileSystem to inspect its import status.')); return; }
    root.append(element('div', 'dock-heading', file.name), element('p', 'dock-note', file.path));
    if (file.type === 'scene') {
      const scene = sceneFor(file.id);
      root.append(element('p', 'dock-description', `PackedScene · ${scene.dimension.toUpperCase()} · ${scene.saved.length} saved nodes`), button('Open Scene', () => openResource(file.path), 'dock-command'));
      if (canInstance(file)) root.append(button('Instantiate Child Scene…', () => addInstance(file), 'dock-command'));
    } else if (file.type === 'script') {
      root.append(element('p', 'dock-description', 'Local script resource. The runtime reads the supported exported parameters.'), button('Open Script', () => openResource(file.path), 'dock-command'));
    } else {
      root.append(element('p', 'dock-description', `Material · RGB ${file.color.join(', ')}`), button('Inspect Material', () => openResource(file.path), 'dock-command'));
    }
  }
  function renderHistory() {
    const root = $('history-panel'); root.replaceChildren();
    root.append(element('div', 'dock-heading', `${active.title} · Undo History`));
    for (const [i, label] of ['Scene opened', ...active.history.map((item) => item.label)].entries()) {
      const row = button(label, () => {
        const hadFocus = document.activeElement === row;
        historyTo(i);
        if (hadFocus && !row.isConnected) root.querySelector('.history-current')?.focus({ preventScroll: true });
      }, 'list-row history-row');
      row.setAttribute('aria-pressed', String(i === active.cursor));
      if (i === active.cursor) row.classList.add('history-current');
      root.append(row);
    }
  }

  function openResource(path) {
    const file = files.get(path);
    if (!file) return;
    if (file.type === 'scene') showScene(file.id);
    else if (file.type === 'script') setWorkspace('Script');
    else if (path === gateMaterialFile) {
      if (active.id !== 'courtyard' || ui.workspace !== '3D') showScene('courtyard');
      selectNode('gate');
      setBottom('shader');
    } else if (file.type === 'material') {
      const body = showDialog(file.name);
      body.append(element('p', 'dock-note', file.path), element('p', 'dock-description', `Color · RGB ${file.color.join(', ')}`));
    }
  }
  function sourceContains(scene, targetPath, visited = new Set()) {
    if (visited.has(scene.id)) return false;
    visited.add(scene.id);
    for (const node of scene.saved) {
      if (node.link === targetPath) return true;
      const linked = files.get(node.link);
      if (linked && sourceContains(sceneFor(linked.id), targetPath, visited)) return true;
    }
    return false;
  }
  function canInstance(file) {
    if (file.type !== 'scene' || file.id === active.id) return false;
    const source = sceneFor(file.id);
    return source.dimension === active.dimension && !sourceContains(source, active.path);
  }
  function uniqueName(base, parent) {
    const taken = new Set(active.nodes.filter((node) => node.parent === parent).map((node) => node.name));
    let name = base;
    for (let i = 2; taken.has(name); i++) name = `${base}${i}`;
    return name;
  }
  function addInstance(file, parent = active.selected ?? active.nodes[0].id) {
    if (!byId(active, parent) || !canInstance(file)) { log('This PackedScene cannot be instanced in the current scene.', 'warning'); return; }
    const source = sceneFor(file.id).saved;
    const ids = new Map(source.map((node) => [node.id, `instance-${++serial}`]));
    const nodes = source.map((node) => {
      const copy = { ...structuredClone(node), id: ids.get(node.id), parent: node.parent ? ids.get(node.parent) : parent };
      if (copy.connections) for (const connection of copy.connections) connection.target = ids.get(connection.target);
      if (!node.parent) { copy.link = file.path; copy.name = uniqueName(node.name, parent); }
      return copy;
    });
    commit(`Instantiate Child Scene: ${file.name}`, [...active.nodes, ...nodes], nodes[0].id);
    if (isNarrow()) setCompact('inspector');
  }
  function moveParent(id, parentId, keepWorld) {
    const target = byId(active, id), parent = byId(active, parentId);
    if (!target?.parent || !parent || target.id === parent.id || isDescendant(target.id, parent.id) || target.parent === parent.id) return;
    let position = target.position;
    if (keepWorld) {
      const world = worldNodes(active.nodes);
      const old = world.find((n) => n.id === id);
      const nextParent = world.find((n) => n.id === parentId);
      position = transform(inverse(transpose(nextParent.basis)), minus(old.position, nextParent.position));
    }
    commit(`Reparent ${target.name} to ${parent.name}`, active.nodes.map((node) => node === target ? { ...target, parent: parent.id, position, name: uniqueName(target.name, parent.id) } : node), id);
  }

  const dialog = $('editor-dialog');
  function showDialog(title) {
    $('dialog-title').textContent = title;
    const root = $('dialog-body'); root.replaceChildren();
    if (!dialog.open) dialog.showModal();
    return root;
  }
  $('dialog-close').addEventListener('click', () => dialog.close());
  function picker(title, entries, action) {
    const root = showDialog(title);
    const query = element('input', 'picker-search'); query.type = 'search'; query.placeholder = 'Search…'; query.setAttribute('aria-label', `Search ${title}`);
    const list = element('div', 'picker-list'); const footer = element('div', 'dialog-actions');
    let chosen = 0, filtered = [];
    function accept() { if (filtered[chosen]) { dialog.close(); action(filtered[chosen]); } }
    const confirm = button('Select', accept, 'confirm-primary');
    footer.append(button('Cancel', () => dialog.close()), confirm);
    const refresh = () => {
      const term = query.value.trim().toLowerCase();
      filtered = entries.filter(({ name, detail }) => `${name} ${detail ?? ''}`.toLowerCase().includes(term));
      chosen = Math.max(0, Math.min(chosen, filtered.length - 1));
      list.replaceChildren();
      for (const [index, entry] of filtered.entries()) {
        const row = button('', () => { chosen = index; markChoice(); }, 'picker-choice');
        row.append(element('strong', '', entry.name));
        if (entry.detail) row.append(element('small', '', entry.detail));
        row.addEventListener('dblclick', accept);
        list.append(row);
      }
      if (!filtered.length) list.append(element('p', 'dock-note', 'No matching items.'));
      confirm.disabled = !filtered.length;
      markChoice();
    };
    function markChoice() {
      all('.picker-choice', list).forEach((row, index) => row.setAttribute('aria-pressed', String(index === chosen)));
    }
    query.addEventListener('input', () => { chosen = 0; refresh(); });
    query.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); accept(); }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault(); chosen = Math.max(0, Math.min(filtered.length - 1, chosen + (event.key === 'ArrowDown' ? 1 : -1)));
        markChoice(); list.children[chosen]?.scrollIntoView({ block: 'nearest' });
      }
    });
    root.append(query, list, footer); refresh(); query.focus();
  }
  function scenePicker(instantiate) {
    const entries = [...files.values()].filter((file) => file.type === 'scene' && (!instantiate || canInstance(file))).map((file) => ({ ...file, detail: file.path }));
    picker(instantiate ? 'Instantiate Child Scene' : 'Open Scene', entries, (file) => {
      selectFile(file.path);
      if (instantiate) addInstance(file); else openResource(file.path);
    });
  }
  function openReparent() {
    const node = selected();
    if (!node?.parent) return;
    const available = active.nodes.filter((candidate) => candidate.id !== node.id && candidate.id !== node.parent && !isDescendant(node.id, candidate.id));
    const root = showDialog(`Reparent ${node.name}`);
    const form = element('form', 'dialog-form');
    const select = element('select'); select.id = 'new-parent';
    for (const candidate of available) { const choice = element('option', '', candidate.name); choice.value = candidate.id; select.append(choice); }
    const parentLabel = element('label', '', 'New parent'); parentLabel.append(select);
    const keep = element('input'); keep.type = 'checkbox'; keep.checked = true;
    const keepLabel = element('label', 'dock-tools', 'Keep world position'); keepLabel.prepend(keep);
    const footer = element('div', 'dialog-actions');
    const submit = element('button', 'confirm-primary', 'Reparent'); submit.disabled = !available.length;
    footer.append(button('Cancel', () => dialog.close()), submit);
    form.append(parentLabel, keepLabel, footer); root.append(form);
    form.addEventListener('submit', (event) => { event.preventDefault(); dialog.close(); moveParent(node.id, select.value, keep.checked); });
    select.focus();
  }
  function newNode(type, name, parent, id = `node-${++serial}`) {
    return { id, type, name, parent, position: [0,0,0], rotation: [0,0,0], scale: [1,1,1],
      boxes: type === 'MeshInstance3D' ? [[[0,0,0],[1,1,1]]] : type === 'Panel' ? [[[0,0,0],[3,1,.1]]] : [],
      color: [142,157,179], role: 'environment', collidable: type === 'MeshInstance3D' };
  }
  function addNode() {
    const types = active.dimension === '2d' ? ['Node2D', 'Panel'] : ['Node3D', 'MeshInstance3D', 'Marker3D'];
    picker('Create New Node', types.map((name) => ({ name, detail: 'Child of ' + (selected()?.name ?? active.nodes[0].name) })), ({ name: type }) => {
      const parent = active.selected ?? active.nodes[0].id;
      const node = newNode(type, uniqueName(type, parent), parent);
      commit(`Add ${node.name}`, [...active.nodes, node], node.id);
    });
  }
  function newScene() {
    const root = showDialog('New Scene'); const form = element('form', 'dialog-form');
    const name = element('input'); name.required = true; name.value = 'New Scene';
    const nameLabel = element('label', '', 'Scene name'); nameLabel.append(name);
    const type = element('select'); for (const [id, text] of [['3d', '3D Scene'], ['2d','2D Scene']]) { const option = element('option', '', text); option.value = id; type.append(option); }
    const typeLabel = element('label', '', 'Root type'); typeLabel.append(type);
    const footer = element('div', 'dialog-actions'); const create = element('button', 'confirm-primary', 'Create');
    footer.append(button('Cancel', () => dialog.close()), create); form.append(nameLabel, typeLabel, footer); root.append(form);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const title = name.value.trim(); if (!title) { name.focus(); return; }
      const id = `scene-${++serial}`;
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || id;
      const filename = `${slug}${files.has(`res://scenes/${slug}.tscn`) ? `_${serial}` : ''}.tscn`;
      const path = `res://scenes/${filename}`;
      makeScene({ id, title, path, dimension: type.value, nodes: [newNode(type.value === '3d' ? 'Node3D' : 'Node2D', title, null)] });
      files.set(path, { id, name: filename, path, type: 'scene' });
      dialog.close(); showScene(id); selectFile(path);
    });
    name.focus(); name.select();
  }
  function closeScene() {
    if (openTabs.length <= 1) return;
    const close = () => {
      const index = openTabs.indexOf(active.id);
      openTabs.splice(index, 1);
      showScene(openTabs[Math.max(0, index - 1)]);
    };
    if (active.draft || dirty(active)) {
      const root = showDialog('Close Scene');
      root.append(element('p', 'dock-description', 'Close this tab? Unsaved edits and the field draft stay in this project until it is reloaded.'));
      const footer = element('div', 'dialog-actions'); footer.append(button('Cancel', () => dialog.close()), button('Close Tab', () => { dialog.close(); close(); }, 'confirm-primary')); root.append(footer);
    } else close();
  }

  function renderBottom() {
    $('bottom-panel').hidden = !ui.bottom;
    for (const control of all('[data-bottom]')) control.setAttribute('aria-expanded', String(control.dataset.bottom === ui.bottom));
    const toolOpen = Object.hasOwn(toolDocks, ui.bottom);
    $('bottom-content').hidden = toolOpen;
    $('bottom-panel').querySelector('.bottom-tools').hidden = toolOpen;
    for (const name of Object.keys(toolDocks)) $(`${name}-dock`).hidden = name !== ui.bottom;
    if (toolOpen) { renderToolDock(); return; }
    if (!ui.bottom) return;
    const root = $('bottom-content');
    const debuggerOpen = ui.bottom === 'debugger';
    const focusedTab = root.contains(document.activeElement) ? document.activeElement.dataset.debug : undefined;
    const previousLog = root.querySelector('.debug-log');
    const logHadFocus = previousLog === document.activeElement;
    const scrollTop = previousLog?.dataset.channel === ui.debug ? previousLog.scrollTop : 0;
    root.classList.toggle('debugger-content', debuggerOpen);
    root.replaceChildren();
    let logRoot = root, list = messages;
    if (debuggerOpen) {
      const tabs = element('div', 'debug-tabs');
      for (const [id, label] of [['session','Session'], ['contacts','Contacts'], ['errors','Errors']]) {
        const b = button(label, () => { ui.debug = id; renderBottom(); });
        b.dataset.debug = id; b.setAttribute('aria-pressed', String(ui.debug === id)); tabs.append(b);
      }
      root.append(tabs);
      const session = game.getState();
      if (ui.debug === 'session') {
        const title = running ? `${running.title} · ${session?.completed ? 'Complete' : session?.paused ? 'Paused' : 'Running'}` : 'No active play session';
        root.append(element('div', 'dock-heading', title));
        if (running && session?.position) root.append(element('div', 'log-row', `Player position: ${session.position.map(format).join(', ')}`));
      }
      list = messages.filter((entry) => ui.debug === 'errors' ? entry.level === 'error' || entry.level === 'warning' : ui.debug === 'contacts' ? /contact|collect|collision|goal|arriv/i.test(entry.kind + ' ' + entry.message) : entry.kind !== 'editor');
      logRoot = element('div', 'debug-log');
      logRoot.dataset.channel = ui.debug;
      logRoot.tabIndex = 0;
      logRoot.setAttribute('role', 'region');
      logRoot.setAttribute('aria-label', 'Debugger messages');
      root.append(logRoot);
    }
    const query = $('log-filter').value.trim().toLowerCase();
    list = list.filter(({ message, kind }) => `${message} ${kind}`.toLowerCase().includes(query));
    $('log-count').textContent = `${list.length} message${list.length === 1 ? '' : 's'}`;
    if (!list.length) logRoot.append(element('p', 'dock-note', 'No matching messages.'));
    for (const { message, level, kind } of list) { const row = element('div', 'log-row', message); row.dataset.level = level; row.dataset.kind = kind; logRoot.append(row); }
    if (debuggerOpen) {
      root.scrollTop = 0;
      logRoot.scrollTop = scrollTop;
      if (focusedTab) root.querySelector(`[data-debug="${focusedTab}"]`)?.focus({ preventScroll: true });
      if (logHadFocus) logRoot.focus({ preventScroll: true });
    } else root.scrollTop = root.scrollHeight;
  }
  function setBottom(value, toggle = false) {
    const previous = ui.bottom;
    ui.bottom = toggle && previous === value ? '' : value;
    if (previous !== ui.bottom) toolDocks[previous]?.suspend();
    renderBottom();
  }
  function setCompact(value) {
    ui.compact = value;
    $('docks').dataset.compact = value;
    for (const control of all('button[data-compact]')) control.setAttribute('aria-pressed', String(control.dataset.compact === value));
  }
  function renderWorkspace() {
    const spatial = ['2D', '3D'].includes(ui.workspace);
    $('viewport-surface').hidden = !spatial; $('viewport-tools').hidden = !spatial;
    $('script-workspace').hidden = ui.workspace !== 'Script'; $('game-workspace').hidden = ui.workspace !== 'Game'; $('asset-workspace').hidden = ui.workspace !== 'AssetLib';
    for (const control of all('[data-workspace]')) control.setAttribute('aria-pressed', String(control.dataset.workspace === ui.workspace));
    if (ui.workspace === 'Script') resources.mountScript($('script-workspace'), { report: ({ message, level, kind }) => log(message, level, kind), selectedPath: data.script.path, project, save: updateProject });
    if (ui.workspace === 'AssetLib' && !$('asset-workspace').childElementCount) resources.mountAssets($('asset-workspace'), { install: installPackage, installed: installedPackages });
    if (spatial) renderViewport();
  }
  function setWorkspace(workspace) {
    if (workspace === ui.workspace) return;
    rememberField();
    if (Object.hasOwn(toolDocks, ui.bottom) && !['2D', '3D'].includes(workspace)) setBottom('');
    viewport.cancel();
    ui.workspace = workspace;
    if (['2D','3D'].includes(workspace)) active.workspace = workspace;
    renderWorkspace(); renderCommands();
  }
  function renderEditor() {
    if (!active) return;
    renderTabs(); renderTree(); renderFiles(); renderImport(); renderHistory(); renderInspector(); renderWorkspace(); renderBottom(); renderCommands();
  }
  function installPackage(pkg) {
    if (installedPackages.has(pkg.id)) return;
    for (const file of pkg.files) files.set(file.path, { ...file });
    installedPackages.add(pkg.id);
    log(`Installed ${pkg.name}: ${pkg.files.map((file) => file.name).join(', ')}`);
    renderFiles(); renderImport();
  }
  function settings(kind) {
    const root = showDialog(kind === 'project' ? 'Project Settings' : 'Editor Settings');
    const availableScenes = [];
    if (kind === 'project') {
      for (const file of files.values()) {
        if (file.type !== 'scene') continue;
        const scene = scenes.get(file.id) ?? data.scenes[file.id];
        if (scene) availableScenes.push({ id: scene.id, title: scene.title });
      }
    }
    resources.mountSettings(root, { project, save: updateProject, kind, availableScenes });
  }
  function enterProject() {
    $('project-manager').hidden = true; $('editor').hidden = false;
    if (!active) {
      showScene(project.mainScene);
      const node = document.querySelector('.sr-scene-preview select').value;
      if (node) selectNode(node);
    } else renderEditor();
    document.title = `${project.title} · Godot Editor study`;
  }
  let inspection;
  function inspectMainScene(manager) {
    const preview = manager.querySelector('.sr-scene-preview');
    const picker = preview.querySelector('select');
    const scene = sceneFor(project.mainScene);
    if (!scene) {
      preview.hidden = true;
      return;
    }
    const dimension = scene.dimension === '2d' ? 2 : 3;
    const nodes = worldNodes(scene.nodes).filter(node => node.visible);
    const view = {
      camera: structuredClone(scene.cameras[dimension]), dimension, nodes,
      selected: scene.selected, mode: 'inspect', grid: project.grid,
    };
    if (dimension===3 && !active) {
      view.camera.pitch=.54;
      view.camera.zoom=.82;
    }
    const caption = preview.querySelector('header span');
    caption.textContent = scene.path;
    picker.replaceChildren(new Option('Inspect node', ''));
    for (const node of nodes) {
      if (node.boxes.length || node.role === 'spawn') picker.add(new Option(node.name, node.id));
    }
    picker.value = view.selected ?? '';
    if (picker.selectedIndex < 0) picker.selectedIndex = 0;
    if (!inspection) {
      inspection = window.SceneViewport(preview.querySelector('canvas'), {
        pick(id) {
          picker.value = id ?? '';
          picker.dispatchEvent(new Event('change'));
        },
      });
    }
    picker.onchange = () => {
      view.selected = picker.value || null;
      inspection.render(view);
    };
    inspection.render(view);
  }
  function openManager() {
    if (Object.hasOwn(toolDocks, ui.bottom)) setBottom('');
    if (running) stopGame();
    const manager = $('project-manager'); $('editor').hidden = true; manager.hidden = false;
    resources.mountManager(manager, { title: project.title, open: enterProject, run: () => { enterProject(); runGame(project.mainScene); } });
    inspectMainScene(manager);
    document.title = 'Godot · Project Manager';
  }
  function runGame(id) {
    const scene = sceneFor(id);
    if (!scene) { log('Select a main scene in Project Settings before running.', 'warning'); return; }
    if (running) stopGame();
    if (dirty(scene)) save(scene);
    const nodes = structuredClone(worldNodes(scene.saved));
    running = { id: scene.id, title: scene.title, dimension: scene.dimension };
    setWorkspace('Game');
    game.start({ ...running, nodes, settings: { speed: project.speed, playerRadius: project.playerRadius, visibleCollisionShapes: project.visibleCollisionShapes } });
    renderWorkspace(); renderCommands(); setBottom('output');
    log(`Running ${scene.title} from saved scene${scene.draft ? ' (unapplied Inspector draft excluded)' : ''}`, 'info', 'run');
  }
  function stopGame() {
    if (!running) return;
    const { title } = running;
    running = null;
    game.stop();
    if (ui.workspace === 'Game') {
      setWorkspace(active.workspace);
      $('viewport').focus({ preventScroll: true });
    }
    renderCommands(); renderWorkspace();
    log(`Stopped ${title}`, 'info', 'run');
  }
  function pauseGame() {
    if (!running) return;
    if (game.getState()?.paused) game.resume(); else game.pause();
    renderCommands(); renderBottom();
  }

  function editProperty(property) {
    pressDock('inspectorDock', 'inspector');
    if (isNarrow()) setCompact('inspector');
    active.transformOpen = true;
    $('filter-properties').value = '';
    renderInspector();
    const axis = property === 'rotation' && active.dimension === '2d' ? 'z' : 'x';
    $(`${property}-${axis}`)?.focus();
  }
  function resetTransform() {
    const node = selected(); if (!node) return;
    if (active.draft?.id === node.id) active.draft = null;
    if (!vectorNames.some((name) => node[name].some((v, i) => defaults[name][i] !== v))) { renderInspector(); renderViewport(); return; }
    commit(`Reset ${node.name} transform`, active.nodes.map((item) => item === node ? { ...node, ...defaults } : item));
  }
  function frameSelection() {
    const node = worldNodes(active.nodes, active.draft).find((item) => item.id === active.selected);
    if (!node) return;
    viewport.frame(node.position); renderViewport();
  }
  function orbit(step) {
    if (dimensions() !== 3) return;
    camera().view = 'perspective'; camera().yaw += step; renderViewport();
  }
  function setMode(mode) {
    active.mode = mode;
    renderCommands();
    renderViewport();
  }
  function pressDock(key, value) {
    const [attribute, panels] = {
      sceneDock: ['scene-dock', { scene: 'scene-panel', import: 'import-panel' }],
      filesDock: ['files-dock', { files: 'files-panel', history: 'history-panel' }],
      inspectorDock: ['inspector-dock', { inspector: 'inspection-panel', signals: 'signal-panel' }],
    }[key];
    ui[key] = value;
    for (const b of all(`[data-${attribute}]`)) b.setAttribute('aria-pressed', String(b.dataset[key] === value));
    for (const [key, id] of Object.entries(panels)) $(id).hidden = key !== value;
  }
  const commands = {
    new: newScene, open: () => scenePicker(false), instantiate: () => scenePicker(true), 'add-node': addNode, reparent: openReparent,
    save: () => save(), 'save-all': saveAll, 'close-scene': closeScene, undo: () => historyTo(Math.max(0, active.cursor - 1)), redo: () => historyTo(Math.min(active.history.length, active.cursor + 1)),
    'project-settings': () => settings('project'), 'editor-settings': () => settings('editor'),
    assets: () => setWorkspace('AssetLib'),
    manager: () => {
      const root = showDialog('Quit to Project Manager?');
      root.append(element('p', 'dock-description', 'The local project remains open in this tab. A running game will stop.'));
      const footer = element('div', 'dialog-actions'); footer.append(button('Cancel', () => dialog.close()), button('Quit to Project Manager', () => { dialog.close(); openManager(); }, 'confirm-primary')); root.append(footer);
    },
    'focus-viewport': () => { setWorkspace(active.workspace); $('viewport').focus(); },
    'run-project': () => runGame(project.mainScene), 'run-scene': () => runGame(active.id), pause: pauseGame, step: () => game.step(), stop: stopGame,
    grid: () => { project.grid = !project.grid; renderViewport(); renderCommands(); },
    collision: () => { project.visibleCollisionShapes = !project.visibleCollisionShapes; renderCommands(); log(`Visible Collision Shapes ${project.visibleCollisionShapes ? 'enabled' : 'disabled'} for the next run.`, 'info', 'debug'); },
    frame: frameSelection, position: () => editProperty('position'), rotation: () => editProperty('rotation'), scale: () => editProperty('scale'), 'reset-transform': resetTransform,
    'orbit-left': () => orbit(-.38), 'orbit-right': () => orbit(.38),
    'previous-node': () => trackSelection(-1), 'next-node': () => trackSelection(1),
    'file-back': () => fileBack(-1), 'file-forward': () => fileBack(1),
    output: () => setBottom('output'), debugger: () => setBottom('debugger'), 'clear-output': () => { messages.length = 0; renderBottom(); },
  };
  $('editor').addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-scene-tab]')) rememberField();
  }, true);
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest('button');
    const command = target?.dataset.command;
    for (const opened of all('details[open]', $('editor'))) {
      if (opened.querySelector(':scope > .command-menu') && (!opened.contains(event.target) || command || target?.dataset.view)) opened.open = false;
    }
    if (!target || target.disabled || !$('editor').contains(target)) return;
    if (command) commands[command]();
    else if (target.dataset.workspace) setWorkspace(target.dataset.workspace);
    else if (target.dataset.mode) setMode(target.dataset.mode);
    else if (target.dataset.bottom) setBottom(target.dataset.bottom, true);
    else if (target.dataset.compact) setCompact(ui.compact === target.dataset.compact ? '' : target.dataset.compact);
    else if (target.dataset.view && dimensions() === 3) {
      camera().view = target.dataset.view; renderViewport(); announce(viewNames[target.dataset.view]); $('viewport').focus({ preventScroll: true });
    } else for (const key of ['sceneDock', 'filesDock', 'inspectorDock']) if (target.dataset[key]) pressDock(key, target.dataset[key]);
  });
  document.addEventListener('keydown', (event) => {
    if (!active || $('editor').hidden || dialog.open || event.isComposing) return;
    const cmd = event.ctrlKey || event.metaKey;
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    const key = event.key.toLowerCase();
    if (key === 'escape') {
      const menu = all('details[open]', $('editor')).find((item) => item.querySelector(':scope > .command-menu'));
      if (menu) {
        menu.open = false;
        menu.querySelector('summary').focus();
        event.preventDefault();
        return;
      }
    }
    let command = { f5: 'run-project', f6: 'run-scene', f8: 'stop' }[key];
    if (!command && cmd) command = { n: 'new', s: event.shiftKey ? 'save-all' : 'save', z: event.shiftKey ? 'redo' : 'undo', y: 'redo' }[key];
    const committedField = event.target.hasAttribute?.('data-transform-field') && !active.draft;
    if (typing && !committedField && ['undo','redo'].includes(command)) return;
    if (!command && event.target === $('viewport') && !cmd && !event.altKey) {
      const mode = { q: 'select', w: 'move' }[key];
      if (mode) { event.preventDefault(); setMode(mode); return; }
      command = { f: 'frame', e: 'rotation', r: 'scale' }[key];
    }
    if (command && !commandDisabled[command]?.()) {
      event.preventDefault();
      const field = committedField && ['undo', 'redo'].includes(command) ? event.target.id : null;
      commands[command]();
      if (field) $(field)?.focus({ preventScroll: true });
    }
  });
  $('scene-tabs').addEventListener('keydown', (event) => {
    const tabs = all('[role="tab"]', $('scene-tabs'));
    const current = tabs.indexOf(event.target);
    const count = tabs.length;
    if (current < 0) return;
    const index = { Home: 0, End: count - 1, ArrowLeft: (current + count - 1) % count, ArrowRight: (current + 1) % count }[event.key];
    if (index === undefined) return;
    event.preventDefault();
    tabs[index].focus();
  });
  $('filter-nodes').addEventListener('input', renderTree);
  $('filter-files').addEventListener('input', renderFiles);
  $('filter-properties').addEventListener('input', renderInspector);
  $('log-filter').addEventListener('input', renderBottom);
  openManager();
  window.StudioApp?.connect({
    id: 'scene-tree',
    onState({ active: foreground }) {
      hosted = true;
      if (foreground) return;
      if (running) {
        game.pause();
        renderCommands();
      }
      if (ui.bottom === 'animation') toolDocks.animation.pause();
      if (ui.bottom === 'audio') toolDocks.audio.suspend();
    },
  });
})();
