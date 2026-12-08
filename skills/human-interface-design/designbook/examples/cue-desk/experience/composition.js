'use strict';

const Composer = (() => {
  const width = 640, height = 360;
  const schema = 'cue-desk.scene-collection';
  const MAX_IMAGE = 6 * 1024 * 1024;
  const MAX_COLLECTION = 40 * 1024 * 1024;
  const names = { text: 'Text (GDI+)', image: 'Image', color: 'Color Source', audio: 'Rehearsal Audio', scene: 'Scene' };
  const fonts = ['Arial', 'Segoe UI', 'Georgia', 'Courier New', 'Tahoma'];
  const safeImage = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  let sequence = 0;
  let clipboard = null;
  let importRunning = false;
  let propertiesKeyHandler = null;
  const clone = value => structuredClone(value);
  const selected = (Desk, scene) => Desk.state.selected[scene?.id];
  const byId = (collection, id) => collection?.scenes.find(scene => scene.id === id);
  const graph = (Desk, id) => Desk.state.collections[id];
  const artKeys = () => Object.keys(artwork);
  const hasArt = key => Object.hasOwn(artwork, key);
  const fontName = value => fonts.find(font => font === value) || 'Arial';
  const hex = (value, fallback = '#ffffff') => /^#[\da-f]{6}$/i.test(value || '') ? value : fallback;
  const flag = (value, fallback) => typeof value === 'boolean' ? value : fallback;
  const number = (value, fallback, min, max) => {
    const numeric = value === '' || value === null ? NaN : Number(value);
    return Number.isFinite(numeric) ? Math.max(min, Math.min(max, numeric)) : fallback;
  };
  const cleanName = value => String(value ?? '').trim().slice(0, 100);
  const sameName = (a, b) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
  const menu = (label, action, disabled = false) => ({ label, action, disabled });
  const newId = kind => `${kind}-${Date.now().toString(36)}-${(++sequence).toString(36)}`;
  const programId = collection => typeof collection.program === 'string' ? collection.program : collection.program?.sceneId;
  const labelInput = (Desk, label, id, html) => `<label for="${id}">${Desk.esc(label)}</label>${html}`;
  const labelOption = (Desk, label, value, current) => `<option value="${Desk.esc(value)}"${value === current ? ' selected' : ''}>${Desk.esc(label)}</option>`;
  const imageLabel = key => typeof artNames === 'object' ? artNames[key] ?? key : key;
  const frame = type => type === 'text' ? { x: 24, y: 270, w: 340, h: 62, rotation: 0 } : { x: 0, y: 0, w: width, h: height, rotation: 0 };
  const itemOf = (source, visible = true) => ({ id: newId('item'), source: source.id, visible, locked: false, ...frame(source.type) });
  const sourceDefaults = type => ({
    text: { text: '', font: 'Arial', fontSize: 24, color: '#ffffff', transform: 'none' },
    image: { art: artKeys()[0] || '', imageName: '', imageData: '' },
    color: { color: '#284260' },
    audio: { gain: 0, muted: false, global: false, level: -20 },
    scene: { target: '' }
  })[type];

  function ref(Desk, target) {
    const collection = Desk.collection();
    const data = target?.dataset || target;
    const scene = data?.sceneId ? byId(collection, data.sceneId) : Desk.scene();
    const targetId = typeof target === 'string' ? target : data?.itemId ?? data?.item ?? data?.id;
    const item = scene?.items.find(candidate => candidate.id === (targetId ?? selected(Desk, scene)));
    return { collectionId: Desk.state.collectionId, sceneId: scene?.id, itemId: item?.id, sourceId: item?.source };
  }

  function resolve(Desk, binding) {
    const collection = graph(Desk, binding.collectionId);
    const scene = byId(collection, binding.sceneId);
    const item = scene?.items.find(candidate => candidate.id === binding.itemId && candidate.source === binding.sourceId);
    return { collection, scene, item, source: item && Object.hasOwn(collection.sources, binding.sourceId) ? collection.sources[binding.sourceId] : undefined };
  }

  function apply(Desk, binding, label, mutate) {
    const context = resolve(Desk, binding);
    if (Desk.state.collectionId !== binding.collectionId || !context.scene || (binding.itemId && !context.item)) {
      Desk.status('The original target is no longer available.');
      return false;
    }
    Desk.edit(label, collection => mutate(resolve(Desk, binding), collection));
    return true;
  }

  function focusRow(Desk, kind, id) {
    if (!id) return;
    const list = Desk.$(kind === 'scene' ? 'scenes' : 'sources');
    const escaped = CSS.escape(id);
    const row = list.querySelector(`button[data-${kind}="${escaped}"],button[data-id="${escaped}"],button[data-target="${escaped}"],#${kind}-${escaped},[data-${kind}-id="${escaped}"]`);
    (row?.matches('button,[tabindex]') ? row : row?.querySelector('button,[tabindex]'))?.focus();
  }

  function error(node, message) {
    let messageNode = node.querySelector('.editor-error');
    if (!messageNode) {
      messageNode = document.createElement('p');
      messageNode.className = 'editor-error';
      messageNode.setAttribute('role', 'alert');
      node.append(messageNode);
    }
    messageNode.textContent = message;
    return false;
  }

  const genericError = (Desk, detail) => error(Desk.$('dialog-content'), detail);

  function nameDialog(Desk, title, value, submit) {
    const dialog = Desk.openDialog(title,
      `<div class="editor-fields"><label for="edit-name">Name</label><input id="edit-name" name="name" value="${Desk.esc(value)}" maxlength="100" required autofocus></div>`,
      fields => {
        const name = cleanName(fields.get('name'));
        return name ? submit(name) : genericError(Desk, 'Enter a name.');
      });
    const input = Desk.$('edit-name');
    if (input) { input.focus(); input.select(); }
    return dialog;
  }

  function duplicateName(base, taken) {
    for (let n = 1; ; n++) {
      const name = `${base.slice(0, 92)} ${n + 1}`;
      if (!taken(name)) return name;
    }
  }

  function uniqueInCollection(collection, name, except = '') {
    return !collection.scenes.some(scene => scene.id !== except && sameName(scene.name, name)) &&
      !Object.values(collection.sources).some(source => source.id !== except && sameName(source.name, name));
  }

  const collNameTaken = (Desk, value, except) => Object.entries(Desk.state.collections)
    .some(([id, collection]) => id !== except && sameName(collection.name, value));

  function newCollection(name) {
    const id = newId('scene');
    return { name, scenes: [{ id, name: 'Scene', items: [], showInMultiview: true }], sources: {}, preview: id, program: id };
  }

  function addCollection(Desk, collection) {
    const id = newId('collection');
    Desk.state.collections[id] = collection;
    Desk.switchCollection(id);
  }

  function duplicateCollection(collection, name) {
    const copy = clone(collection);
    const scenes = new Map(copy.scenes.map(scene => [scene.id, newId('scene')]));
    const sources = new Map(Object.keys(copy.sources).map(id => [id, newId('source')]));
    copy.name = name;
    copy.preview = scenes.get(copy.preview) || scenes.values().next().value;
    copy.program = scenes.get(programId(copy)) || copy.preview;
    for (const scene of copy.scenes) {
      scene.id = scenes.get(scene.id);
      for (const item of scene.items) {
        item.id = newId('item');
        item.source = sources.get(item.source) || item.source;
      }
    }
    copy.sources = Object.fromEntries(Object.entries(copy.sources).map(([id, source]) => {
      source.id = sources.get(id);
      if (source.type === 'scene') source.target = scenes.get(source.target) || source.target;
      return [source.id, source];
    }));
    return copy;
  }

  function collectionCommand(Desk, operation) {
    const id = Desk.state.collectionId;
    const collection = Desk.collection();
    if (operation === 'remove') {
      const next = Object.keys(Desk.state.collections).find(key => key !== id);
      if (!next) return Desk.status('At least one scene collection must remain.');
      Desk.openDialog('Remove Scene Collection', `<p>Remove “${Desk.esc(collection.name)}” and its scene and source settings?</p>`, () => {
        if (Desk.state.collectionId !== id || !graph(Desk, next)) return genericError(Desk, 'The collection changed. Close and try again.');
        Desk.switchCollection(next);
        delete Desk.state.collections[id];
        for (const scene of collection.scenes) delete Desk.state.selected[scene.id];
        Desk.render();
        Desk.status(`Removed scene collection ${collection.name}.`);
        return true;
      });
      return;
    }
    const name = operation === 'rename' ? collection.name : operation === 'duplicate'
      ? duplicateName(collection.name, candidate => collNameTaken(Desk, candidate)) : '';
    const title = { new: 'New Scene Collection', duplicate: 'Duplicate Scene Collection', rename: 'Rename Scene Collection' }[operation];
    nameDialog(Desk, title, name, value => {
      if (Desk.state.collectionId !== id) return genericError(Desk, 'The original collection changed.');
      if (collNameTaken(Desk, value, operation === 'rename' ? id : undefined)) return genericError(Desk, 'A scene collection already has this name.');
      if (operation === 'rename') {
        if (value !== collection.name) Desk.edit('Rename Scene Collection', current => { current.name = value; });
      } else addCollection(Desk, operation === 'duplicate' ? duplicateCollection(collection, value) : newCollection(value));
      return true;
    });
  }

  function sceneDependencies(collection, start) {
    const visited = new Set();
    const walk = id => {
      if (visited.has(id)) return;
      visited.add(id);
      for (const item of byId(collection, id)?.items ?? []) {
        const source = collection.sources[item.source];
        if (source?.type === 'scene') walk(source.target);
      }
    };
    walk(start);
    return visited;
  }

  function canNest(collection, owner, target) {
    return !!byId(collection, target) && !sceneDependencies(collection, target).has(owner);
  }

  function referencedBy(collection, sceneId) {
    return collection.scenes.filter(scene => scene.items.some(item => {
      const source = collection.sources[item.source];
      return source?.type === 'scene' && source.target === sceneId;
    }));
  }

  function sceneCommand(Desk, operation) {
    const binding = ref(Desk);
    delete binding.itemId;
    delete binding.sourceId;
    const collection = Desk.collection(), scene = Desk.scene();
    if (operation === 'remove') {
      if (collection.scenes.length === 1 || programId(collection) === scene.id) return Desk.status('The last scene or current Program cannot be removed.');
      const dependent = referencedBy(collection, scene.id);
      if (dependent.length) return Desk.status(`Remove the scene item from ${dependent.map(owner => owner.name).join(', ')} first.`);
      Desk.openDialog('Remove Scene', `<p>Remove scene “${Desk.esc(scene.name)}”?</p>`, () => apply(Desk, binding, 'Remove Scene', ({ collection: current, scene: target }) => {
        const index = current.scenes.indexOf(target);
        current.scenes.splice(index, 1);
        if (current.preview === target.id) current.preview = current.scenes[Math.min(index, current.scenes.length - 1)].id;
        delete Desk.state.selected[target.id];
        for (const source of Object.values(current.sources)) if (source.type === 'scene' && source.target === target.id) delete current.sources[source.id];
      }));
      return;
    }
    const name = operation === 'rename' ? scene.name : operation === 'duplicate'
      ? duplicateName(scene.name, candidate => !uniqueInCollection(collection, candidate)) : 'Scene';
    const title = { new: 'Add Scene', duplicate: 'Duplicate Scene', rename: 'Rename Scene' }[operation];
    nameDialog(Desk, title, name, value => {
      const context = resolve(Desk, binding);
      if (!context.scene) return genericError(Desk, 'The original scene is no longer available.');
      if (!uniqueInCollection(context.collection, value, operation === 'rename' ? binding.sceneId : undefined)) return genericError(Desk, 'A scene or source already has this name.');
      if (operation === 'rename' && value === context.scene.name) return true;
      return apply(Desk, binding, title, ({ collection: current, scene: original }) => {
        if (operation === 'rename') { original.name = value; return; }
        const next = { id: newId('scene'), name: value, showInMultiview: true,
          items: operation === 'duplicate' ? original.items.map(item => ({ ...item, id: newId('item') })) : [] };
        current.scenes.splice(current.scenes.indexOf(original) + 1, 0, next);
        current.preview = next.id;
      });
    });
  }

  function move(Desk, kind, direction, target) {
    const binding = ref(Desk, target);
    if (kind === 'scene') { delete binding.itemId; delete binding.sourceId; }
    const { collection, scene, item } = resolve(Desk, binding);
    const list = kind === 'scene' ? collection?.scenes : scene?.items;
    const node = kind === 'scene' ? scene : item;
    if (!list || !node) return;
    const from = list.indexOf(node);
    const to = direction === -Infinity ? 0 : direction === Infinity ? list.length - 1 : from + direction;
    if (to < 0 || to >= list.length || from === to) return;
    apply(Desk, binding, kind === 'scene' ? 'Reorder Scene' : 'Reorder Source', context => {
      const current = kind === 'scene' ? context.collection.scenes : context.scene.items;
      current.splice(to, 0, current.splice(from, 1)[0]);
    });
    focusRow(Desk, kind, node.id);
  }

  function backedReference(Desk) {
    if (clipboard?.collectionId !== Desk.state.collectionId) return null;
    return Desk.collection().sources[clipboard.item.source] || null;
  }

  function pasteSource(Desk) {
    const source = backedReference(Desk);
    const binding = ref(Desk);
    delete binding.itemId;
    delete binding.sourceId;
    const { collection, scene } = resolve(Desk, binding);
    if (!source || !scene) return Desk.status('Copy a source in the current collection first.');
    if (source.type === 'scene' && !canNest(collection, scene.id, source.target)) return Desk.status('This would create a nested scene cycle.');
    const item = { ...clipboard.item, id: newId('item') };
    apply(Desk, binding, 'Paste Source Reference', ({ scene: owner }) => {
      owner.items.unshift(item);
      Desk.state.selected[owner.id] = item.id;
    });
    focusRow(Desk, 'item', item.id);
  }

  function addSource(Desk) {
    const binding = ref(Desk);
    delete binding.itemId;
    delete binding.sourceId;
    const { collection, scene } = resolve(Desk, binding);
    if (!scene) return;
    const eligible = Object.values(collection.sources).filter(source => !source.global && (source.type !== 'scene' || canNest(collection, scene.id, source.target)));
    const sceneChoices = collection.scenes.filter(candidate => canNest(collection, scene.id, candidate.id));
    const opts = Object.entries(names).map(([key, name]) => labelOption(Desk, name, key, 'text')).join('');
    Desk.openDialog('Create/Select Source', `<div class="source-picker">
      <fieldset><legend>Source</legend><label><input type="radio" name="mode" value="new" checked> Create new</label>
      <div class="editor-fields"><label for="new-source-type">Type</label><select id="new-source-type" name="type">${opts}</select>
      <label for="new-source-name" id="new-source-name-label">Name</label><input id="new-source-name" name="name" maxlength="100" value="Text (GDI+)">
      <label for="new-source-scene" id="new-source-scene-label" hidden>Scene</label><select id="new-source-scene" name="scene" hidden disabled>${sceneChoices.map(choice => labelOption(Desk, choice.name, choice.id)).join('')}</select></div></fieldset>
      <fieldset><legend>Existing source</legend><label><input type="radio" name="mode" value="existing" ${eligible.length ? '' : 'disabled'}> Add existing</label>
      <label class="sr" for="existing-source">Existing source</label><select id="existing-source" name="existing" disabled>${eligible.map(source => labelOption(Desk, source.name, source.id)).join('')}</select></fieldset>
      <label><input type="checkbox" name="visible" checked> Make source visible</label></div>`, fields => {
      const { collection: current, scene: owner } = resolve(Desk, binding);
      if (!owner) return genericError(Desk, 'The original scene is no longer available.');
      const type = fields.get('type'), existing = fields.get('mode') === 'existing';
      let source = existing ? current.sources[fields.get('existing')] : null;
      if (existing && !source) return genericError(Desk, 'Choose an existing source.');
      if (!existing) {
        let name = cleanName(fields.get('name'));
        const nestedId = fields.get('scene');
        if (type === 'scene') {
          if (!canNest(current, owner.id, nestedId)) return genericError(Desk, 'Choose a scene that does not contain this scene.');
          source = Object.values(current.sources).find(candidate => candidate.type === 'scene' && candidate.target === nestedId);
          name = `Scene: ${byId(current, nestedId).name}`.slice(0, 100);
          if (!source && !uniqueInCollection(current, name)) name = duplicateName(name, candidate => !uniqueInCollection(current, candidate));
        }
        if (!source) {
          if (!name || !uniqueInCollection(current, name)) return genericError(Desk, 'Enter a unique scene or source name.');
          source = { id: newId('source'), name, type, ...sourceDefaults(type) };
          if (type === 'scene') source.target = nestedId;
        }
      }
      if (source.type === 'scene' && !canNest(current, owner.id, source.target)) return genericError(Desk, 'This would create a nested scene cycle.');
      const item = itemOf(source, fields.has('visible'));
      const complete = apply(Desk, binding, 'Add Source', ({ scene: target }, targetCollection) => {
        targetCollection.sources[source.id] = source;
        target.items.unshift(item);
        Desk.state.selected[target.id] = item.id;
      });
      return complete;
    });
    const typeSelect = Desk.$('new-source-type');
    const nameInput = Desk.$('new-source-name');
    const sceneSelect = Desk.$('new-source-scene');
    const existing = Desk.$('existing-source');
    const picker = Desk.$('dialog-content').querySelector('.source-picker');
    function sync() {
      const added = picker.querySelector('[name="mode"]:checked').value === 'new';
      const isScene = typeSelect.value === 'scene';
      typeSelect.disabled = !added;
      nameInput.disabled = !added || isScene;
      nameInput.hidden = Desk.$('new-source-name-label').hidden = isScene;
      sceneSelect.disabled = !added || !isScene;
      sceneSelect.hidden = Desk.$('new-source-scene-label').hidden = !isScene;
      existing.disabled = added;
    }
    typeSelect.addEventListener('change', () => {
      const base = names[typeSelect.value];
      nameInput.value = uniqueInCollection(collection, base) ? base : duplicateName(base, candidate => !uniqueInCollection(collection, candidate));
      sync();
    });
    nameInput.value = uniqueInCollection(collection, nameInput.value) ? nameInput.value : duplicateName(nameInput.value, candidate => !uniqueInCollection(collection, candidate));
    picker.querySelectorAll('[name="mode"]').forEach(radio => radio.addEventListener('change', sync));
    sync();
  }

  function renameSource(Desk, binding, source) {
    nameDialog(Desk, 'Rename Source', source.name, name => {
      const { collection } = resolve(Desk, binding);
      if (!collection || !uniqueInCollection(collection, name, source.id)) return genericError(Desk, 'A scene or source already has this name.');
      if (source.name === name) return true;
      return apply(Desk, binding, 'Rename Source', ({ source: original }) => { original.name = name; });
    });
  }

  function readImage(file) {
    if (file.size > MAX_IMAGE) return Promise.reject(new Error('Choose an image smaller than 6 MB.'));
    if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) return Promise.reject(new Error('Choose a PNG, JPEG, GIF or WebP image.'));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        const image = new Image();
        image.addEventListener('load', () => resolve(reader.result), { once: true });
        image.addEventListener('error', () => reject(new Error('The selected image could not be decoded.')), { once: true });
        image.src = reader.result;
      }, { once: true });
      reader.addEventListener('error', () => reject(new Error('Could not read the selected image.')), { once: true });
      reader.readAsDataURL(file);
    });
  }

  function propertyMarkup(Desk, draft) {
    const { values, type } = draft;
    const row = (label, id, html) => labelInput(Desk, label, id, html);
    const input = (name, type, value, bounds = '') => `<input id="property-${name}" name="${name}" type="${type}" value="${Desk.esc(value)}" ${bounds}>`;
    let fields = '';
    if (type === 'text') {
      fields = row('Font', 'property-font', `<select id="property-font" name="font">${fonts.map(font => labelOption(Desk, font, font, values.font)).join('')}</select>`) +
        row('Font Size', 'property-fontSize', input('fontSize', 'number', values.fontSize, 'min="8" max="144" required')) +
        row('Text', 'property-text', `<textarea name="text" id="property-text" rows="3" maxlength="1000" autofocus>${Desk.esc(values.text)}</textarea>`) +
        row('Text Transform', 'property-transform', `<select name="transform" id="property-transform">${[['None', 'none'], ['UPPER CASE', 'uppercase'], ['lower case', 'lowercase']].map(([shown, value]) => labelOption(Desk, shown, value, values.transform)).join('')}</select>`) +
        row('Color', 'property-color', input('color', 'color', values.color));
    } else if (type === 'image') {
      fields = row('Image File', 'property-image', '<input id="property-image" name="image" type="file" accept="image/png,image/jpeg,image/gif,image/webp">') +
        `<p id="property-file-name">${Desk.esc(values.imageName || 'No local image selected.')}</p>` +
        row('Rehearsal Artwork', 'property-art', `<select id="property-art" name="art"><option value="">None</option>${artKeys().map(key => labelOption(Desk, imageLabel(key), key, values.art)).join('')}</select>`);
    } else if (type === 'color') {
      fields = row('Color', 'property-color', input('color', 'color', values.color));
    } else if (type === 'audio') {
      fields = '<p>Rehearsal Audio uses a generated sample. Set gain and mute in the Audio Mixer.</p>';
    } else {
      const collection = graph(Desk, draft.collectionId);
      const candidates = collection.scenes.filter(candidate => canRetarget(collection, draft.sourceId, candidate.id));
      fields = row('Scene', 'property-target', `<select id="property-target" name="target" required>${byId(collection, values.target) ? '' : '<option value="">Missing Scene</option>'}${candidates.map(scene => labelOption(Desk, scene.name, scene.id, values.target)).join('')}</select>`) +
        '<p>A change applies to every item that uses this scene source.</p>';
    }
    return `<form class="properties-form" id="properties-form">
      <div class="properties-preview" aria-label="Source preview" id="property-preview"></div>
      <div class="properties-fields editor-fields">${fields}</div>
      <div class="properties-actions dialog-actions"><button id="property-defaults" type="button" ${type === 'audio' || type === 'scene' ? 'hidden' : ''}>Restore Defaults</button><button type="button" id="properties-multiview">Open Multiview</button><button type="submit" id="properties-ok">OK</button><button type="button" id="properties-cancel">Cancel</button></div>
    </form>`;
  }

  function drawProperty(Desk, draft, source, item) {
    const node = Desk.$('property-preview');
    if (!node) return;
    const local = { ...source, ...draft.values, id: item.id, source: source.id, ...frame(source.type), visible: true, locked: false };
    if (source.type === 'text') {
      local.x = 24; local.y = 96; local.w = 592; local.h = 168;
    }
    const layers = source.type === 'scene' ? (byId(graph(Desk, draft.collectionId), draft.values.target) ? Desk.snapshot(draft.values.target) : []) : source.type === 'audio' ? [] : [local];
    node.innerHTML = layers.length ? `<div class="picture">${Desk.picture(layers)}</div>` : '<p>No video preview for this source.</p>';
  }

  function finishProperties(Desk, note, focus = true) {
    const draft = Desk.state.pending;
    const dialog = Desk.$('properties-dialog');
    if (propertiesKeyHandler) {
      dialog.removeEventListener('keydown', propertiesKeyHandler);
      propertiesKeyHandler = null;
    }
    Desk.state.pending = null;
    if (dialog.open) dialog.close();
    Desk.$('properties-content').replaceChildren();
    if (focus && draft) {
      const invoker = draft.invoker;
      if (invoker?.isConnected) invoker.focus();
      else Desk.$('properties')?.focus();
    }
    if (note) Desk.status(note);
  }

  function showProperties(Desk, draft) {
    const { source, item, scene } = resolve(Desk, draft);
    if (!source) return finishProperties(Desk, 'The original Properties target is no longer available.');
    draft.suspended = false;
    const dialog = Desk.$('properties-dialog');
    Desk.$('properties-title').textContent = `Properties for '${source.name}'`;
    Desk.$('properties-content').innerHTML = propertyMarkup(Desk, draft, source);
    const form = Desk.$('properties-form');
    const redraw = () => drawProperty(Desk, draft, source, item);
    function captureFields() {
      for (const field of form.elements) {
        if (field.name && field.name !== 'image') draft.values[field.name] = field.type === 'number' ? field.valueAsNumber : field.value;
      }
      redraw();
    }
    form.addEventListener('input', event => {
      if (event.target.type === 'file') return;
      if (event.target.name === 'art') {
        draft.imageRequest = null;
        draft.values.imageData = '';
        draft.values.imageName = '';
        Desk.$('property-file-name').textContent = 'No local image selected.';
        Desk.$('property-image').value = '';
        Desk.$('properties-ok').disabled = false;
        Desk.$('properties-multiview').disabled = false;
        form.querySelector('.editor-error')?.remove();
      }
      captureFields();
    });
    if (draft.type === 'image') Desk.$('property-image').addEventListener('change', async event => {
      const file = event.target.files[0];
      if (!file) return;
      const request = {}; draft.imageRequest = request;
      Desk.$('properties-ok').disabled = true;
      Desk.$('properties-multiview').disabled = true;
      form.querySelector('.editor-error')?.remove();
      try {
        const data = await readImage(file);
        if (Desk.state.pending !== draft || draft.imageRequest !== request) return;
        draft.values.imageData = data;
        draft.values.imageName = file.name;
        Desk.$('property-file-name').textContent = file.name;
        redraw();
      } catch (failure) {
        if (Desk.state.pending === draft && draft.imageRequest === request) error(form, failure.message);
      } finally {
        if (Desk.state.pending === draft && draft.imageRequest === request) {
          draft.imageRequest = null;
          Desk.$('properties-ok').disabled = false;
          Desk.$('properties-multiview').disabled = false;
        }
      }
    });
    Desk.$('properties-cancel').addEventListener('click', () => finishProperties(Desk, 'Properties canceled.'));
    Desk.$('property-defaults').addEventListener('click', () => {
      draft.imageRequest = null;
      draft.values = sourceDefaults(source.type);
      showProperties(Desk, draft);
    });
    Desk.$('properties-multiview').addEventListener('pointerdown', () => rememberCaret(Desk, draft));
    Desk.$('properties-multiview').addEventListener('click', () => {
      rememberCaret(Desk, draft);
      suspend(Desk);
      Desk.go('projector');
    });
    form.addEventListener('focusin', event => {
      if (event.target.name && event.target.type !== 'file') draft.focus = event.target.id;
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (draft.imageRequest) return;
      const next = draft.values;
      const target = resolve(Desk, draft);
      if (!target.source || draft.collectionId !== Desk.state.collectionId) return error(form, 'The original source is no longer available.');
      if (draft.type === 'scene' && !canRetarget(target.collection, draft.sourceId, next.target)) return error(form, 'Choose a scene that does not create a nested scene cycle.');
      const keys = Object.keys(next).filter(key => next[key] !== draft.baseline[key]);
      if (keys.length) apply(Desk, draft, `Properties: ${source.name}`, ({ source: destination }) => {
        for (const key of keys) destination[key] = next[key];
      });
      finishProperties(Desk, `Properties saved for ${source.name} in ${scene.name}.`);
    });
    if (propertiesKeyHandler) dialog.removeEventListener('keydown', propertiesKeyHandler);
    propertiesKeyHandler = event => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation();
      finishProperties(Desk, 'Properties canceled.');
    };
    dialog.addEventListener('keydown', propertiesKeyHandler);
    redraw();
    if (!dialog.open) dialog.showModal();
    const focus = Desk.$(draft.focus) || Desk.$(draft.type === 'text' ? 'property-text' : 'properties-ok');
    focus.focus();
    if (draft.selection && typeof focus.setSelectionRange === 'function' && ['textarea', 'text'].includes(focus.type)) {
      focus.setSelectionRange(...draft.selection);
    }
  }

  function rememberCaret(Desk, draft) {
    const active = document.activeElement;
    const field = active?.closest('#properties-form') && active.name ? active : Desk.$(draft.focus || 'property-text');
    if (!field || field.type === 'file') return;
    draft.focus = field.id;
    if (typeof field.selectionStart === 'number') draft.selection = [field.selectionStart, field.selectionEnd, field.selectionDirection];
  }

  function beginProperties(Desk, binding, source) {
    if (Desk.state.pending) return resume(Desk);
    const values = { ...sourceDefaults(source.type) };
    for (const key of Object.keys(values)) if (Object.hasOwn(source, key)) values[key] = source[key];
    if (source.type === 'audio') for (const key of Object.keys(values)) delete values[key];
    if (source.type === 'text') {
      values.font = fontName(values.font);
      values.color = hex(values.color);
    }
    if (source.type === 'color') values.color = hex(values.color, '#284260');
    const draft = { ...binding, kind: 'properties', type: source.type, values, baseline: { ...values }, invoker: document.activeElement };
    Desk.state.pending = draft;
    showProperties(Desk, draft);
  }

  function suspend(Desk) {
    const draft = Desk.state.pending;
    if (draft?.kind !== 'properties' || draft.suspended) return;
    rememberCaret(Desk, draft);
    draft.suspended = true;
    const dialog = Desk.$('properties-dialog');
    if (dialog.open) dialog.close();
  }

  function resume(Desk) {
    const draft = Desk.state.pending;
    if (draft?.kind !== 'properties' || (draft.collectionId === Desk.state.collectionId && !draft.suspended && Desk.$('properties-dialog').open)) return;
    const { collection, scene, item } = resolve(Desk, draft);
    if (!item) return finishProperties(Desk, 'The original Properties target is no longer available.');
    if (Desk.state.collectionId !== draft.collectionId) Desk.switchCollection(draft.collectionId);
    collection.preview = scene.id;
    Desk.state.selected[scene.id] = item.id;
    Desk.render();
    showProperties(Desk, draft);
    Desk.status(`Resumed Properties for ${collection.sources[item.source].name}.`);
  }

  function filters(Desk, binding, source, item) {
    if (source.type === 'audio') {
      if (source.global) {
        Desk.openDialog(`Filters for '${source.name}'`, '<p>Global audio is shared by all scenes. Adjust this rehearsal input in the Audio Mixer.</p>', () => true);
        return;
      }
      const original = source.filterGain ?? 0;
      Desk.openDialog(`Filters for '${source.name}'`, `<fieldset><legend>Audio and Video Filters</legend><label><input id="gain-filter-enabled" name="enabled" type="checkbox" ${source.gainFilterEnabled || original !== 0 ? 'checked' : ''}> Gain</label></fieldset><div class="editor-fields"><label for="gain-filter-db">Gain (dB)</label><input type="number" id="gain-filter-db" name="gain" min="-30" max="30" step=".5" value="${original}" required></div>`, fields => {
        const gainFilterEnabled = fields.has('enabled');
        const filterGain = gainFilterEnabled ? number(fields.get('gain'), original, -30, 30) : 0;
        if (gainFilterEnabled === Boolean(source.gainFilterEnabled) && original === filterGain) return true;
        return apply(Desk, binding, `Filters: ${source.name}`, ({ source: destination }) => Object.assign(destination, { gainFilterEnabled, filterGain }));
      });
      const enabled = Desk.$('gain-filter-enabled'), input = Desk.$('gain-filter-db');
      const update = () => { input.disabled = !enabled.checked; };
      enabled.addEventListener('change', update);
      update();
      return;
    }
    const layers = source.type === 'scene' ? (byId(graph(Desk, binding.collectionId), source.target) ? Desk.snapshot(source.target) : []) : undefined;
    const original = { enabled: source.effectEnabled ?? (source.brightness !== undefined && source.brightness !== 100 || source.opacity !== undefined && source.opacity !== 100), brightness: source.brightness ?? 100, opacity: source.opacity ?? 100 };
    Desk.openDialog(`Filters for '${source.name}'`, `<div class="filter-layout">
      <div id="filter-preview" class="properties-preview" aria-label="Filtered source preview"></div>
      <fieldset><legend>Effect Filters</legend><label><input type="checkbox" name="enabled" id="filter-enabled" ${original.enabled ? 'checked' : ''}> Color Correction</label></fieldset>
      <div class="editor-fields"><label for="filter-brightness">Brightness (%)</label><input type="number" min="0" max="200" name="brightness" id="filter-brightness" value="${original.brightness}" required><label for="filter-opacity">Opacity (%)</label><input type="number" min="0" max="100" name="opacity" id="filter-opacity" value="${original.opacity}" required></div></div>`, form => {
      const effectEnabled = form.has('enabled');
      const brightness = effectEnabled ? number(form.get('brightness'), original.brightness, 0, 200) : 100;
      const opacity = effectEnabled ? number(form.get('opacity'), original.opacity, 0, 100) : 100;
      if (effectEnabled === original.enabled && brightness === original.brightness && opacity === original.opacity) return true;
      return apply(Desk, binding, `Filters: ${source.name}`, ({ source: destination }) => Object.assign(destination, { effectEnabled, brightness, opacity }));
    });
    const preview = Desk.$('filter-preview');
    const enable = Desk.$('filter-enabled');
    const brightness = Desk.$('filter-brightness');
    const opacity = Desk.$('filter-opacity');
    function update() {
      brightness.disabled = opacity.disabled = !enable.checked;
      const values = { brightness: enable.checked ? number(brightness.value, 100, 0, 200) : 100, opacity: enable.checked ? number(opacity.value, 100, 0, 100) : 100 };
      preview.innerHTML = `<div class="picture">${Desk.picture([{ ...source, ...values, ...frame(source.type), id: item.id, source: source.id, visible: true, layers }])}</div>`;
    }
    for (const field of [enable, brightness, opacity]) field.addEventListener('input', update);
    update();
  }

  const transformFields = [['x','Position X',-1920,1920,0], ['y','Position Y',-1080,1080,0], ['w','Width',1,1920,width], ['h','Height',1,1080,height], ['rotation','Rotation',-360,360,0]];
  function transform(Desk, binding, source, item) {
    if (item.locked) return Desk.status('Unlock this scene item before changing its transform.');
    if (source.type === 'audio') return Desk.status('Audio sources have no picture transform.');
    Desk.openDialog(`Edit Transform: ${source.name}`, `<div class="editor-fields transform-fields">${transformFields.map(([key, label, min, max, fallback]) => `<label for="transform-${key}">${label} ${key === 'rotation' ? '(°)' : '(px)'}</label><input type="number" id="transform-${key}" name="${key}" value="${item[key] ?? fallback}" min="${min}" max="${max}" step="any" required>`).join('')}</div><p>This transform applies to the item in this scene.</p>`, fields => {
      const next = Object.fromEntries(transformFields.map(([key, , min, max, fallback]) => [key, number(fields.get(key), item[key] ?? fallback, min, max)]));
      if (transformFields.every(([key, , , , fallback]) => next[key] === (item[key] ?? fallback))) return true;
      return apply(Desk, binding, `Transform: ${source.name}`, ({ item: target }) => Object.assign(target, next));
    });
  }

  function presetTransform(action, type, item) {
    if (action === 'transform-center') return { x: (width - item.w) / 2, y: (height - item.h) / 2 };
    if (action === 'transform-stretch') return frame('image');
    const native = frame(type);
    if (action === 'transform-reset') return { ...native, x: 0, y: 0 };
    const scale = Math.min(width / native.w, height / native.h);
    const w = native.w * scale, h = native.h * scale;
    return { x: (width - w) / 2, y: (height - h) / 2, w, h, rotation: 0 };
  }

  function canRetarget(collection, sourceId, target) {
    if (!byId(collection, target)) return false;
    const dependencies = sceneDependencies(collection, target);
    return !collection.scenes.some(scene => dependencies.has(scene.id) && scene.items.some(item => item.source === sourceId));
  }

  function missing(collection) {
    const results = new Set();
    for (const scene of collection.scenes) for (const item of scene.items) {
      if (!Object.hasOwn(collection.sources, item.source)) results.add(`${scene.name}: missing source ${item.source.replace(/^missing:/, '')}`);
    }
    for (const source of Object.values(collection.sources)) {
      if (source.type === 'image' && !(source.imageData && safeImage.test(source.imageData)) && !hasArt(source.art)) results.add(`${source.name}: missing local image`);
      if (source.type === 'scene' && !byId(collection, source.target)) results.add(`${source.name}: missing nested scene`);
    }
    return [...results];
  }

  function showMissing(Desk) {
    const issues = missing(Desk.collection());
    Desk.openDialog('Missing Files', issues.length ? `<p>These source or image references cannot be resolved. To replace a local image, open its Properties and choose an image file.</p><ul>${issues.map(issue => `<li>${Desk.esc(issue)}</li>`).join('')}</ul>` : '<p>No missing local images, nested scenes or source references.</p>', () => true);
  }

  function exportCollection(Desk) {
    const collection = Desk.collection();
    const { name, scenes, sources, preview } = collection;
    const content = JSON.stringify({ format: schema, version: 1, collection: { name, scenes, sources, preview, program: programId(collection) } }, null, 2);
    const uri = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = uri;
    link.download = `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'scenes'}.cue-desk.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(uri), 1000);
    Desk.status(`Exported ${name} as Cue Desk JSON.`);
  }

  function parseCollection(fileText) {
    const object = JSON.parse(fileText);
    if (object?.format !== schema || object.version !== 1) throw new Error('Choose a Cue Desk scene collection JSON export. Native OBS files are not supported.');
    const input = object.collection;
    if (!input || !cleanName(input.name) || !Array.isArray(input.scenes) || !input.scenes.length || input.scenes.length > 128 || !input.sources || Array.isArray(input.sources) || typeof input.sources !== 'object') throw new Error('The file does not contain a usable scene collection.');
    const rawSources = Object.entries(input.sources);
    if (rawSources.length > 512) throw new Error('The scene collection contains too many sources.');
    const ids = new Map(), sourceIds = new Map();
    const identifier = id => typeof id === 'string' && id.length && id.length <= 150;
    const scenes = input.scenes.map(scene => {
      if (!scene || !identifier(scene.id) || ids.has(scene.id) || !cleanName(scene.name) || !Array.isArray(scene.items) || scene.items.length > 512) throw new Error('A scene has an invalid name, ID or item list.');
      const id = newId('scene'); ids.set(scene.id, id);
      return { id, name: cleanName(scene.name), items: [], showInMultiview: flag(scene.showInMultiview, true) };
    });
    const sources = {};
    for (const [key, source] of rawSources) {
      if (!identifier(key) || !source || !Object.hasOwn(names, source.type) || !cleanName(source.name)) throw new Error('A source has an invalid type, ID or name.');
      const id = newId('source'); sourceIds.set(key, id);
      const next = { id, name: cleanName(source.name), type: source.type };
      if (source.type === 'text') Object.assign(next, { text: String(source.text ?? '').slice(0, 1000), color: hex(source.color), font: fontName(source.font), fontSize: number(source.fontSize, 24, 8, 144), transform: ['uppercase', 'lowercase'].includes(source.transform) ? source.transform : 'none' });
      if (source.type === 'image') Object.assign(next, { art: hasArt(source.art) ? source.art : '', imageData: typeof source.imageData === 'string' && source.imageData.length < MAX_IMAGE * 1.4 && safeImage.test(source.imageData) ? source.imageData : '', imageName: cleanName(source.imageName) });
      if (source.type === 'color') next.color = hex(source.color, '#284260');
      if (source.type === 'scene') next.target = ids.get(source.target) ?? '';
      if (source.type === 'audio') Object.assign(next, { gain: number(source.gain, 0, -60, 26), muted: flag(source.muted, false), global: flag(source.global, false), level: number(source.level, -20, -60, 0), filterGain: number(source.filterGain, 0, -30, 30), gainFilterEnabled: flag(source.gainFilterEnabled, false) });
      Object.assign(next, { brightness: number(source.brightness, 100, 0, 200), opacity: number(source.opacity, 100, 0, 100), effectEnabled: flag(source.effectEnabled, false) });
      sources[id] = next;
    }
    for (const [index, original] of input.scenes.entries()) {
      scenes[index].items = original.items.map(item => {
        if (!item || !identifier(item.source)) throw new Error('A scene item has an invalid source reference.');
        const sourceId = sourceIds.get(item.source) || `missing:${item.source.replace(/^missing:/, '')}`;
        const placement = frame(sources[sourceId]?.type);
        return { id: newId('item'), source: sourceId, visible: flag(item.visible, true), locked: flag(item.locked, false), ...Object.fromEntries(transformFields.map(([key, , min, max]) => [key, number(item[key], placement[key], min, max)])) };
      });
    }
    const collection = { name: cleanName(input.name), scenes, sources, preview: ids.get(input.preview) ?? scenes[0].id, program: ids.get(input.program) ?? scenes[0].id };
    for (const scene of scenes) for (const item of scene.items) {
      const source = sources[item.source];
      if (source?.type === 'scene' && byId(collection, source.target) && !canNest(collection, scene.id, source.target)) throw new Error('The file contains a nested scene cycle.');
    }
    const occupied = new Set();
    for (const node of [...scenes, ...Object.values(sources)]) {
      const lower = node.name.toLocaleLowerCase();
      if (occupied.has(lower)) throw new Error('A scene or source name occurs more than once.');
      occupied.add(lower);
    }
    return collection;
  }

  function importCollection(Desk) {
    if (importRunning) return;
    Desk.openDialog('Import Scene Collections', '<p>Choose a local Cue Desk JSON export. Native OBS scene collections are not supported.</p><label for="collection-file">Scene collection file</label> <input id="collection-file" name="file" type="file" accept="application/json,.json" required>', fields => {
      const file = fields.get('file');
      if (!file?.size) return genericError(Desk, 'Choose a scene collection file.');
      if (file.size > MAX_COLLECTION) return genericError(Desk, 'Choose a collection smaller than 40 MB.');
      if (importRunning) return false;
      const importField = Desk.$('collection-file');
      importRunning = true;
      file.text().then(text => {
        if (!importField.isConnected || !Desk.$('dialog').open) return;
        const collection = parseCollection(text);
        if (collNameTaken(Desk, collection.name)) collection.name = duplicateName(collection.name, name => collNameTaken(Desk, name));
        const issues = missing(collection);
        Desk.closeDialog();
        addCollection(Desk, collection);
        Desk.status(`Imported ${collection.name}.${issues.length ? ` ${issues.length} missing reference${issues.length === 1 ? '' : 's'}; open Check Missing Files.` : ''}`);
      }).catch(failure => {
        if (importField.isConnected && Desk.$('dialog').open) genericError(Desk, failure instanceof SyntaxError ? 'The selected file is not valid JSON.' : failure.message);
      }).finally(() => { importRunning = false; });
      return false;
    });
  }

  const order = { up: -1, down: 1, top: -Infinity, bottom: Infinity };
  const lifecycle = new Set(['new', 'duplicate', 'rename', 'remove']);
  const localActions = new Set(['properties','resume','cancel-properties','filters','transform','transform-reset','transform-fit','transform-stretch','transform-center','remove-source','rename-source','source-eye','source-lock','toggle-item','toggle-lock','add-source','show-multiview','copy-source','paste-source']);

  function handle(Desk, action, target) {
    if (typeof action !== 'string') return false;
    if (action.startsWith('collection-select:')) {
      const id = action.slice('collection-select:'.length);
      if (graph(Desk, id) && id !== Desk.state.collectionId) Desk.switchCollection(id);
      return true;
    }
    if (action.startsWith('collection-') && lifecycle.has(action.slice(11))) {
      collectionCommand(Desk, action.slice(11)); return true;
    }
    if (action === 'collection-import') { importCollection(Desk); return true; }
    if (action === 'collection-export') { exportCollection(Desk); return true; }
    if (action === 'check-missing') { showMissing(Desk); return true; }
    if (action === 'add-scene') { sceneCommand(Desk, 'new'); return true; }
    if (action === 'duplicate-scene' || action === 'rename-scene' || action === 'remove-scene') { sceneCommand(Desk, action.split('-')[0]); return true; }
    if (/^(scene|source)-(up|down|top|bottom)$/.test(action)) {
      const [kind, direction] = action.split('-'); move(Desk, kind, order[direction], target); return true;
    }
    if (!localActions.has(action)) return false;
    if (action === 'resume') { resume(Desk); return true; }
    if (action === 'cancel-properties') { finishProperties(Desk, 'Properties canceled.'); return true; }
    if (action === 'add-source') { addSource(Desk); return true; }
    if (action === 'paste-source') {
      pasteSource(Desk);
      return true;
    }
    const binding = ref(Desk, target);
    if (action === 'show-multiview') {
      delete binding.itemId; delete binding.sourceId;
      apply(Desk, binding, 'Show in Multiview', ({ scene }) => { scene.showInMultiview = scene.showInMultiview === false; });
      return true;
    }
    const { source, item, scene } = resolve(Desk, binding);
    if (!item || (!source && action !== 'remove-source')) { Desk.status('Select a source first.'); return true; }
    switch (action) {
      case 'properties': beginProperties(Desk, binding, source); break;
      case 'filters': filters(Desk, binding, source, item); break;
      case 'transform': transform(Desk, binding, source, item); break;
      case 'rename-source': renameSource(Desk, binding, source); break;
      case 'copy-source':
        clipboard = { collectionId: binding.collectionId, item: { ...item } };
        Desk.status(`Copied ${source.name}. Paste Reference adds another item using the same source.`);
        break;
      case 'remove-source':
        Desk.openDialog('Remove Source', `<p>Remove “${Desk.esc(source?.name ?? 'Missing Source')}” from ${Desk.esc(scene.name)}? Other scene items using this source are unchanged.</p>`, () => apply(Desk, binding, 'Remove Source Item', ({ scene: owner, item: targetItem }) => {
          const index = owner.items.indexOf(targetItem);
          owner.items.splice(index, 1);
          if (selected(Desk, owner) === targetItem.id) {
            const next = owner.items[Math.min(index, owner.items.length - 1)];
            if (next) Desk.state.selected[owner.id] = next.id;
            else delete Desk.state.selected[owner.id];
          }
        }));
        break;
      case 'toggle-item': case 'source-eye':
        apply(Desk, binding, 'Set Scene Item Visibility', ({ item: node }) => { node.visible = !node.visible; });
        focusRow(Desk, 'item', item.id);
        break;
      case 'toggle-lock': case 'source-lock':
        apply(Desk, binding, 'Set Scene Item Lock', ({ item: node }) => { node.locked = !node.locked; });
        focusRow(Desk, 'item', item.id);
        break;
      case 'transform-reset': case 'transform-fit': case 'transform-stretch': case 'transform-center':
        if (item.locked || source.type === 'audio') Desk.status('This item has no editable picture transform.');
        else {
          const placement = presetTransform(action, source.type, item);
          if (Object.entries(placement).some(([key, value]) => item[key] !== value)) apply(Desk, binding, 'Transform Source Item', ({ item: node }) => Object.assign(node, placement));
        }
        break;
    }
    return true;
  }

  function collectionMenu(Desk) {
    return [menu('New…', 'collection-new'), menu('Duplicate…', 'collection-duplicate'), menu('Rename…', 'collection-rename'),
      menu('Remove', 'collection-remove', Object.keys(Desk.state.collections).length <= 1),
      menu('Import…', 'collection-import'), menu('Export…', 'collection-export'), menu('Check Missing Files', 'check-missing'),
      ...Object.entries(Desk.state.collections).map(([id, collection]) => ({ ...menu(collection.name, `collection-select:${id}`), checked: id === Desk.state.collectionId }))];
  }

  function sceneMenu(Desk) {
    const collection = Desk.collection(), scene = Desk.scene();
    const position = collection.scenes.indexOf(scene);
    return [menu('Add Scene…', 'add-scene'), menu('Duplicate…', 'duplicate-scene', !scene), menu('Rename…', 'rename-scene', !scene),
      menu('Remove', 'remove-scene', !scene || collection.scenes.length <= 1 || programId(collection) === scene.id || referencedBy(collection, scene.id).length > 0),
      menu('Move Up', 'scene-up', position <= 0), menu('Move Down', 'scene-down', position < 0 || position === collection.scenes.length - 1),
      { ...menu('Show in Multiview', 'show-multiview', !scene), checked: scene?.showInMultiview !== false }];
  }

  function sourceMenu(Desk) {
    const { scene, item, source } = resolve(Desk, ref(Desk));
    const position = scene?.items.indexOf(item) ?? -1;
    const canTransform = !!source && source.type !== 'audio' && !item.locked;
    return [menu('Add…', 'add-source', !scene), menu('Rename…', 'rename-source', !source), menu('Remove', 'remove-source', !item),
      menu('Copy', 'copy-source', !source), menu('Paste (Reference)', 'paste-source', !backedReference(Desk)),
      { ...menu('Visible', 'source-eye', !item), checked: !!item?.visible }, { ...menu('Lock', 'source-lock', !item), checked: !!item?.locked },
      menu('Move Up', 'source-up', position <= 0), menu('Move Down', 'source-down', position < 0 || position === scene.items.length - 1),
      menu('Move to Top', 'source-top', position <= 0), menu('Move to Bottom', 'source-bottom', position < 0 || position === scene.items.length - 1),
      menu('Properties…', 'properties', !source), menu('Filters…', 'filters', !source), menu('Edit Transform…', 'transform', !canTransform),
      menu('Reset Transform', 'transform-reset', !canTransform), menu('Fit to Screen', 'transform-fit', !canTransform),
      menu('Stretch to Screen', 'transform-stretch', !canTransform), menu('Center to Screen', 'transform-center', !canTransform)];
  }

  function editMenu(Desk) {
    const { source, item } = resolve(Desk, ref(Desk));
    const noTransform = !source || source.type === 'audio' || item.locked;
    const undo = Desk.undoLabel?.(), redo = Desk.redoLabel?.();
    const transformMenu = { label: 'Transform', disabled: noTransform, children: [
      { ...menu('Edit Transform…', 'transform', noTransform), shortcut: 'Ctrl+E' },
      { ...menu('Reset Transform', 'transform-reset', noTransform), shortcut: 'Ctrl+R' },
      { ...menu('Fit to Screen', 'transform-fit', noTransform), shortcut: 'Ctrl+F' },
      { ...menu('Stretch to Screen', 'transform-stretch', noTransform), shortcut: 'Ctrl+S' },
      { ...menu('Center to Screen', 'transform-center', noTransform), shortcut: 'Ctrl+D' }
    ] };
    return [{ ...menu(undo ? `Undo ${undo}` : 'Undo', 'undo', typeof Desk.undoLabel === 'function' && !undo), shortcut: 'Ctrl+Z' },
      { ...menu(redo ? `Redo ${redo}` : 'Redo', 'redo', typeof Desk.redoLabel === 'function' && !redo), shortcut: 'Ctrl+Shift+Z' }, null,
      { ...menu('Copy', 'copy-source', !source), shortcut: 'Ctrl+C' }, { ...menu('Paste (Reference)', 'paste-source', !backedReference(Desk)), shortcut: 'Ctrl+V' },
      transformMenu, menu('Properties…', 'properties', !source), menu('Filters…', 'filters', !source)];
  }

  return { handle, editMenu, collectionMenu, sceneMenu, sourceMenu, suspend, resume };
})();
