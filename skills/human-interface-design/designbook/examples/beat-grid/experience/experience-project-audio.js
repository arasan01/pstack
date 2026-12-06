(() => {
  'use strict';

  const states = new WeakMap();
  const dragType = 'application/x-beat-project-audio';
  const wavePaths = new WeakMap();
  const previewKind = 'project-audio';
  const byId = id => document.getElementById(id);
  const sourceById = (project, id) => project.audioSources?.find(source => source.id === id);

  function waveFor(project, region) {
    return sourceById(project, region.sourceId)?.wave ?? region.wave;
  }

  function audioEntries(project) {
    const entries = [];
    const addRegion = (region, scope, location) => {
      if (region?.kind !== 'audio') return;
      entries.push({id:region.id, region, scope, location, length:region.length, trackId:region.trackId});
      for (const [index, take] of (region.takeFolder?.takes ?? []).entries()) {
        const id = `take-ref:${JSON.stringify([region.id, take.id])}`;
        entries.push({id, region:take, scope:'Take Folder', location:`Take ${index + 1} · ${location}`, length:take.length ?? region.length, trackId:region.trackId});
      }
    };
    for (const region of project.regions) addRegion(region, 'Tracks', `Tracks · Bar ${Math.floor(region.start / 16) + 1}`);
    const scenes = project.live?.scenes ?? [];
    for (const cell of project.live?.cells ?? []) {
      const scene = scenes.findIndex(scene => scene.id === cell.sceneId);
      addRegion(cell.region, 'Live Loops', scene < 0 ? 'Live' : `Live · Scene ${scene + 1}`);
    }
    return entries;
  }

  function references(project, sourceId) {
    return audioEntries(project).filter(({region}) => region.sourceId === sourceId);
  }

  function attach(project, region, options = {}) {
    const known = sourceById(project, region.sourceId);
    if (known) {
      region.wave = known.wave;
      return known;
    }
    const wave = region.wave;
    if (!wave) return undefined;
    const sources = project.audioSources ??= [];
    const name = options.name ?? region.name;
    const length = options.length ?? region.sourceDuration ?? region.sourceLength ?? ((region.offset ?? 0) + region.length);
    const equivalent = sources.find(source => source.wave === wave ||
      wave.pcm && wave.pcm === source.wave.pcm && wave.sampleRate === source.wave.sampleRate ||
      !wave.pcm && !source.wave.pcm && source.name === name && source.length === length && source.wave.kind === wave.kind && source.wave.seed === wave.seed);
    if (equivalent) {
      region.sourceId = equivalent.id;
      region.wave = equivalent.wave;
      return equivalent;
    }
    const stem = `audio-source-${region.id}`;
    let id = stem;
    for (let i = 2; sourceById(project, id); i++) id = `${stem}-${i}`;
    const source = {id, name, length, wave};
    if (options.bytes !== undefined) source.bytes = options.bytes;
    if (options.label) source.label = options.label;
    sources.push(source);
    region.sourceId = id;
    return source;
  }

  function resolve(project) {
    project.audioSources ??= [];
    for (const {region, length} of audioEntries(project)) {
      attach(project, region, {length:region.sourceDuration ?? region.sourceLength ?? ((region.offset ?? 0) + length)});
    }
  }

  function sourceLength(project, source) {
    return source.wave.pcm ? source.wave.pcm.length / source.wave.sampleRate * project.tempo / 15 : source.length;
  }

  function fullRegion(project, source) {
    const length = sourceLength(project, source);
    return {id:source.id, kind:'audio', sourceId:source.id, name:source.name, wave:source.wave, offset:0, start:0, length, sourceDuration:length};
  }

  function entryFor(project, id) {
    const source = sourceById(project, id);
    if (source) return {source, region:fullRegion(project, source)};
    for (const asset of project.audioSources ?? []) {
      const region = asset.regions?.find(region => region.id === id);
      if (region) return {source:asset, region:{...region, kind:'audio', sourceId:asset.id, wave:asset.wave, start:0, sourceDuration:sourceLength(project, asset)}};
    }
    const entry = audioEntries(project).find(entry => entry.id === id);
    const asset = entry && sourceById(project, entry.region.sourceId);
    if (!asset) return null;
    return {source:asset, region:{...entry.region, kind:'audio', wave:asset.wave, length:entry.length, sourceDuration:sourceLength(project, asset)}, entry};
  }

  function preview(app, id) {
    const state = states.get(app);
    const local = state?.local.find(item => item.id === id)?.source;
    const item = local ? {region:fullRegion(app.project, local)} : entryFor(app.project, id);
    if (!item) return null;
    const {region} = item;
    const length = region.length;
    const track = {id:'project-audio-preview', name:'Project Audio', kind:'audio', volume:previewVolume(app), pan:0};
    return {region:{...region, start:0, muted:false, trackId:track.id}, track, start:0, length, loop:state?.cycle ?? false};
  }

  function previewVolume(app) {
    return states.get(app)?.volume ?? .8;
  }

  function cloneTakeFolder(app, folder) {
    const takeIds = new Map(folder.takes.map(take => [take.id, app.id('take')]));
    const compIds = new Map(folder.saved.map(comp => [comp.id, app.id('comp')]));
    const remap = sections => sections.map(section => ({...section, takeId:takeIds.get(section.takeId)}));
    return {...folder,
      takes:folder.takes.map(take => ({...take, id:takeIds.get(take.id)})),
      saved:folder.saved.map(comp => ({...comp, id:compIds.get(comp.id), comp:remap(comp.comp)})),
      activeId:folder.activeId == null ? null : compIds.get(folder.activeId),
      activeTakeId:folder.activeTakeId == null ? null : takeIds.get(folder.activeTakeId),
      comp:remap(folder.comp),
    };
  }

  function place(app, id, destination = {}) {
    const item = entryFor(app.project, id);
    if (!item) return false;
    const track = destination.trackId ? app.project.tracks.find(track => track.id === destination.trackId) : app.track();
    if (track?.kind !== 'audio') {
      app.status('Select an audio track as the placement target.');
      return false;
    }
    const start = Math.max(0, Math.floor(destination.start ?? app.audio.songPosition()));
    const region = {...item.region, id:app.id('region'), trackId:track.id, start, muted:false};
    if (region.takeFolder) region.takeFolder = cloneTakeFolder(app, region.takeFolder);
    app.edit('Add Audio Region', project => {
      project.regions.push(region);
      project.bars = Math.max(project.bars, Math.ceil((start + region.length) / 16));
    });
    if (app.ui.main === 'live') app.setMain('tracks');
    app.selectRegion(region.id, {focus:false});
    app.status(`${region.name} placed on ${track.name} at bar ${Math.floor(start / 16) + 1}, beat ${Math.floor(start / 4) % 4 + 1}.`);
    return true;
  }

  function glyph(name) {
    const paths = {
      file:'<path d="M4 2h5l3 3v9H4zm5 0v4h3"/>',
      folder:'<path d="M2 5h5l2 2h5v7H2z"/>',
      flash:'<path d="m9 2-5 7h4l-1 5 5-7H8z"/>',
      play:'<path d="M2 6h3l3-3v10l-3-3H2z"/><path d="M11 6a3 3 0 0 1 0 4"/>',
      stop:'<rect x="4" y="4" width="8" height="8" rx="1" fill="currentColor" stroke="none"/>',
      cycle:'<path d="M2 7V4h11l-2-2m3 7v3H3l2 2m8-10-2 2m-8 6 2-2"/>',
      close:'<path d="m4 4 8 8m0-8-8 8"/>',
    };
    return `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  }

  function markup() {
    return `<div class="bpa-tabs" role="group" aria-label="Project Files views">
      <button data-action="project">Project</button><button data-action="local">All Files</button>
      <button class="bpa-close" data-action="close" aria-label="Hide Project Files">${glyph('close')}</button>
    </div>
    <div class="bpa-toolbar" data-part="project-tools">
      <details><summary>Audio File</summary><div class="bpa-popover">
        <button data-action="import">Add Audio File…</button><button data-action="new-region">Add Region</button><button data-action="place">Place at Playhead</button>
      </div></details><details><summary>Edit</summary><div class="bpa-popover">
        <button data-action="rename">Rename…</button><button data-action="remove">Delete</button>
      </div></details><details><summary>View</summary><div class="bpa-popover">
        <button data-action="scope" data-value="all">All Sources</button><button data-action="scope" data-value="used">Used Sources</button><button data-action="scope" data-value="unused">Unused Sources</button>
        <button data-action="show-wave">Show Waveforms</button>
        <button data-action="sort" data-value="project">Sort by Project Order</button><button data-action="sort" data-value="name">Sort by Name</button>
      </div></details>
    </div>
    <div class="bpa-toolbar" data-part="local-tools" hidden>
      <button data-action="files">Choose Files…</button><button data-action="folder">Choose Folder…</button>
      <input type="search" data-part="search" placeholder="Search files" aria-label="Search local audio files">
    </div>
    <div class="bpa-path" data-part="path"></div>
    <div class="bpa-scroll" data-part="scroll"><table><thead data-part="head"></thead><tbody data-part="rows"></tbody></table></div>
    <div class="bpa-message" role="status" data-part="message" hidden></div>
    <footer class="bpa-footer">
      <button data-action="preview" aria-label="Play audio preview" title="Play audio preview">${glyph('play')}</button>
      <button data-action="cycle" aria-label="Cycle audio preview" title="Cycle audio preview">${glyph('cycle')}</button>
      <input data-part="volume" aria-label="Project Audio preview volume" type="range" min="0" max="1" step="0.01" value="0.8">
      <button data-action="place" data-part="place">Place at Playhead</button><button data-action="add-local" hidden>Add to Project</button>
    </footer>
    <input type="file" data-part="direct" accept="audio/*,.wav,.aif,.aiff,.flac,.mp3,.m4a,.ogg,.caf" multiple hidden>
    <input type="file" data-part="files" accept="audio/*,.wav,.aif,.aiff,.flac,.mp3,.m4a,.ogg,.caf" multiple hidden>
    <input type="file" data-part="folder" webkitdirectory multiple hidden>`;
  }

  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function getSelected(state) {
    return state.tab === 'local' ? state.local.find(item => item.id === state.localId) : entryFor(state.app.project, state.selected);
  }

  function message(state, text) {
    state.parts.message.hidden = !text;
    state.parts.message.textContent = text || '';
  }

  function flushPreview(app) {
    if (app.audio.preview?.kind === previewKind) app.audio.stopPreview();
  }

  function toggle(app, visible = !states.get(app)?.visible) {
    const state = states.get(app);
    if (!state) return;
    state.visible = visible;
    if (!visible) flushPreview(app);
    render(app);
    if (visible) (state.root.querySelector('tr[aria-selected="true"] button, tr button') || state.root.querySelector('button[data-action="project"]')).focus();
    else state.toggle.focus();
  }

  function reset(app) {
    const state = states.get(app);
    if (!state) return;
    state.selected = state.localId = null;
    state.expanded.clear();
    state.scope = 'all';
    state.tab = 'project';
    state.rename?.close();
    message(state, '');
  }

  function mount(app) {
    const root = byId('project-audio');
    const button = byId('toggle-project-audio');
    const state = {app, root, toggle:button, visible:false, tab:'project', scope:'all', sort:'project', selected:null, localId:null, expanded:new Map(), local:[], cycle:false, volume:.8, showWave:true, lastProject:app.project};
    states.set(app, state);
    root.classList.add('bpa');
    root.innerHTML = markup();
    state.parts = Object.fromEntries(Array.from(root.querySelectorAll('[data-part]'), part => [part.dataset.part, part]));
    button.addEventListener('click', () => toggle(app));
    root.addEventListener('click', event => {
      const control = event.target.closest('[data-action]');
      if (!control) {
        const row = event.target.closest('tr[data-id]');
        if (row) select(state, row.dataset.id);
        return;
      }
      const menu = control.closest('details');
      if (menu) menu.open = false;
      chooseAction(state, control.dataset.action, control.dataset.value, control);
    });
    root.addEventListener('dblclick', event => {
      const row = event.target.closest('tr[data-id]');
      if (!row || event.target.closest('[data-action="expand"]')) return;
      if (state.tab === 'local') void addLocal(state, row.dataset.id);
      else if (!(event.target instanceof SVGElement)) place(app, row.dataset.id);
    });
    root.addEventListener('dragstart', event => {
      const row = event.target.closest('tr[data-id]');
      if (!row || state.tab !== 'project') return;
      event.dataTransfer.setData(dragType, row.dataset.id);
      event.dataTransfer.effectAllowed = 'copy';
    });
    root.addEventListener('keydown', event => key(state, event));
    root.addEventListener('dragover', event => {
      if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }
    });
    root.addEventListener('drop', event => {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      if (state.tab === 'local') listFiles(state, event.dataTransfer.files);
      else void importFiles(state, event.dataTransfer.files);
    });
    state.parts.search.oninput = () => render(app);
    state.parts.volume.oninput = () => { state.volume = state.parts.volume.valueAsNumber; };
    state.parts.direct.onchange = () => {
      void importFiles(state, state.parts.direct.files);
      state.parts.direct.value = '';
    };
    for (const name of ['files','folder']) state.parts[name].onchange = () => {
      listFiles(state, state.parts[name].files);
      state.parts[name].value = '';
    };
    document.addEventListener('keydown', event => {
      if (!(event.metaKey || event.ctrlKey) || event.code !== 'Digit8' || event.defaultPrevented) return;
      event.preventDefault();
      toggle(app);
    });
    document.addEventListener('pointerdown', event => {
      if (!state.visible) return;
      for (const menu of root.querySelectorAll('details[open]')) if (!menu.contains(event.target)) menu.open = false;
    });
    render(app);
  }

  function key(state, event) {
    if (event.target.matches('input,textarea')) return;
    if (event.key === 'Escape') {
      const menu = state.root.querySelector('details[open]');
      if (!menu) return;
      menu.open = false;
      menu.querySelector('summary').focus();
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const control = event.target.closest('tr[data-id]');
    if (event.key === ' ' && control) { select(state, control.dataset.id); void audition(state); }
    else if (event.key === 'Enter' && control && event.target.dataset.action !== 'expand') {
      if (state.tab === 'local') void addLocal(state, control.dataset.id);
      else place(state.app, control.dataset.id);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      if (control && !event.repeat && state.tab === 'project') {
        select(state, control.dataset.id);
        remove(state);
      }
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const rows = Array.from(state.parts.rows.querySelectorAll('tr[data-id]'));
      const index = rows.indexOf(control);
      const next = rows[Math.max(0, Math.min(rows.length - 1, index + (event.key === 'ArrowUp' ? -1 : 1)))];
      if (next) select(state, next.dataset.id, true);
    } else if (control && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && control.dataset.source === 'true') {
      select(state, control.dataset.id, true, event.key === 'ArrowRight');
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  function select(state, id, focus = false, expanded) {
    const old = state.tab === 'local' ? state.localId : state.selected;
    if (state.tab === 'local') state.localId = id;
    else state.selected = id;
    if (expanded !== undefined) state.expanded.set(id, expanded);
    if (old !== id) flushPreview(state.app);
    message(state, '');
    if (expanded !== undefined) render(state.app);
    else {
      for (const row of state.parts.rows.querySelectorAll('tr[data-id]')) row.setAttribute('aria-selected', String(row.dataset.id === id));
      renderSelection(state);
    }
    if (focus) state.parts.rows.querySelector(`tr[data-id="${CSS.escape(id)}"] .bpa-name`)?.focus();
  }

  function chooseAction(state, action, value, control) {
    const {app} = state;
    switch (action) {
      case 'project':
      case 'local': state.tab = action; flushPreview(app); message(state, ''); render(app); break;
      case 'close': toggle(app, false); break;
      case 'select': select(state, value, true); break;
      case 'expand': select(state, value, false, state.expanded.get(value) === false); state.parts.rows.querySelector(`[data-action="expand"][data-value="${CSS.escape(value)}"]`)?.focus(); break;
      case 'scope': state.scope = value; render(app); break;
      case 'sort': state.sort = value; render(app); break;
      case 'show-wave': state.showWave = !state.showWave; render(app); break;
      case 'preview': void audition(state); break;
      case 'cycle': state.cycle = !state.cycle; render(app); break;
      case 'place': if (state.selected) place(app, state.selected); break;
      case 'import': state.parts.direct.click(); break;
      case 'files':
      case 'folder': state.parts[action].click(); break;
      case 'add-local': if (state.localId) void addLocal(state, state.localId); break;
      case 'new-region': addRegion(state); break;
      case 'rename': rename(state); break;
      case 'remove': remove(state); break;
    }
    if (!control.isConnected && action !== 'select' && action !== 'expand') state.root.querySelector('tr[aria-selected="true"] .bpa-name')?.focus();
  }

  async function audition(state) {
    const {app} = state;
    const local = state.tab === 'local';
    const id = local ? state.localId : state.selected;
    if (!id) return;
    if (local) {
      const item = state.local.find(item => item.id === id);
      try { await decodeLocal(app, item); }
      catch (error) { message(state, `Cannot preview ${item.file.name}: ${error.message}`); return; }
      if (!state.visible || state.tab !== 'local' || state.localId !== id) return;
    }
    await app.audio.togglePreview(previewKind, id);
    frame(app);
  }

  function addRegion(state) {
    const {app} = state;
    const item = entryFor(app.project, state.selected);
    if (!item) return;
    const {source, region} = item;
    if (region.takeFolder) {
      message(state, 'Place the comp or select an individual take to make a source range.');
      return;
    }
    const id = app.id('audio-selection');
    const base = region.name.replace(/\.[a-z][a-z0-9]*$/i, '');
    let index = 1;
    while (source.regions?.some(region => region.name === `${base}.${index}`)) index++;
    const name = `${base}.${index}`;
    const reference = {id, name, offset:region.offset ?? 0, length:region.length};
    for (const field of ['sourceLength', 'loop', 'gainDb', 'fadeIn', 'fadeOut']) {
      if (region[field] !== undefined) reference[field] = region[field];
    }
    if (region.flex) reference.flex = structuredClone(region.flex);
    state.expanded.set(source.id, true);
    state.selected = id;
    app.edit('Add Audio Region Reference', project => {
      const target = sourceById(project, source.id);
      (target.regions ??= []).push(reference);
    });
  }

  function rename(state) {
    const {app} = state;
    const selected = entryFor(app.project, state.selected);
    if (!selected) return;
    const {source, region, entry} = selected;
    const object = state.selected === source.id ? source : entry?.region ?? source.regions.find(item => item.id === state.selected);
    const dialog = node('dialog', undefined, 'bpa-rename');
    dialog.innerHTML = '<form><label for="bpa-rename-input">Rename</label><input id="bpa-rename-input" required maxlength="100" autofocus><footer><button type="button">Cancel</button><button>OK</button></footer></form>';
    byId('dialogs').append(dialog);
    state.rename = dialog;
    dialog.addEventListener('close', () => { dialog.remove(); state.rename = null; }, {once:true});
    const input = dialog.querySelector('input');
    input.value = object.name;
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) return;
      app.edit(state.selected === source.id ? 'Rename Audio Source' : 'Rename Audio Reference', () => { object.name = value; });
      dialog.close();
    };
    dialog.showModal();
    input.select();
  }

  function remove(state) {
    const {app, selected:id} = state;
    if (state.tab !== 'project' || !id) return;
    const item = entryFor(app.project, id);
    if (!item) return;
    const {source, entry} = item;
    if (id === source.id) {
      const uses = references(app.project, source.id);
      if (uses.length) {
        const locations = [...new Set(uses.map(({scope}) => scope))].join(', ');
        message(state, `Cannot delete ${source.name}. Used in ${locations} (${uses.length}).`);
        return;
      }
      flushPreview(app);
      state.selected = null;
      app.edit('Remove Audio Source', project => {
        const index = project.audioSources.findIndex(item => item.id === id);
        project.audioSources.splice(index, 1);
      });
    } else {
      if (entry) { message(state, `Remove this reference in ${entry.scope} before deleting its source.`); return; }
      flushPreview(app);
      state.selected = source.id;
      app.edit('Remove Audio Region Reference', project => {
        const regions = sourceById(project, source.id).regions;
        regions.splice(regions.findIndex(region => region.id === id), 1);
      });
    }
    message(state, '');
  }

  const audioFile = file => file.type.startsWith('audio/') || /\.(aiff?|caf|flac|m4a|mp3|ogg|opus|wav|webm)$/i.test(file.name);

  function listFiles(state, files) {
    state.local = Array.from(files).filter(audioFile).map(file => ({id:state.app.id('local-audio'), file}));
    state.localId = state.local[0]?.id ?? null;
    state.tab = 'local';
    state.parts.search.value = '';
    flushPreview(state.app);
    render(state.app);
  }

  async function decodeLocal(app, item) {
    if (item.source) return item.source;
    const Decoder = window.AudioContext ?? window.webkitAudioContext;
    if (!Decoder) throw new Error('Web Audio is unavailable.');
    const context = new Decoder();
    try {
      const buffer = await context.decodeAudioData(await item.file.arrayBuffer());
      const pcm = new Float32Array(buffer.length);
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const samples = buffer.getChannelData(channel);
        for (let frame = 0; frame < samples.length; frame++) pcm[frame] += samples[frame] / buffer.numberOfChannels;
      }
      item.source = {id:item.id, name:item.file.name, length:buffer.duration * app.project.tempo / 15, bytes:item.file.size,
        label:item.file.webkitRelativePath || item.file.name, wave:{kind:'recording', pcm, sampleRate:buffer.sampleRate}};
      return item.source;
    } finally { await context.close(); }
  }

  async function importFiles(state, files) {
    const {app} = state;
    const project = app.project;
    const items = Array.from(files).map(file => ({id:app.id('imported-audio'), file}));
    if (!items.length) return;
    message(state, `Reading ${items.length} ${items.length === 1 ? 'file' : 'files'}…`);
    const imported = [];
    const failed = [];
    for (const item of items) {
      try { imported.push(await decodeLocal(app, item)); }
      catch (error) { failed.push(`${item.file.name}: ${error.message}`); }
    }
    if (app.project !== project) return;
    addSources(state, imported);
    if (failed.length) message(state, `Could not import ${failed.join('; ')}`);
  }

  async function addLocal(state, id) {
    const item = state.local.find(item => item.id === id);
    if (!item) return;
    const currentProject = state.app.project;
    try {
      const source = await decodeLocal(state.app, item);
      if (state.app.project === currentProject) addSources(state, [source]);
    } catch (error) { message(state, `Cannot import ${item.file.name}: ${error.message}`); }
  }

  function addSources(state, sources) {
    if (!sources.length) return;
    flushPreview(state.app);
    state.tab = 'project';
    state.scope = 'all';
    message(state, '');
    state.app.edit('Add Audio File', project => {
      for (const source of sources) {
        const asset = attach(project, {id:source.id, name:source.name, wave:source.wave, length:source.length}, source);
        state.selected = asset.id;
      }
    });
  }

  function sourceInfo(source) {
    const wave = source.wave;
    if (!wave.pcm) return 'Synthesized · Mono';
    return `${+(wave.sampleRate / 1000).toFixed(1)} kHz · 32-bit float · Mono`;
  }

  function waveformPath(app, source, length) {
    const key = source.wave.pcm ? 'pcm' : `${app.project.tempo}:${length}`;
    const cached = wavePaths.get(source.wave);
    if (cached?.key === key) return cached;
    const peaks = app.audio.waveform(fullRegion(app.project, source), 72);
    let path = '';
    for (let i = 0; i < peaks?.length; i++) {
      const h = Math.max(.6, Math.min(12, peaks[i] * 21));
      path += `M${i + .5} ${13 - h}v${2 * h}`;
    }
    const result = {key, path, bins:peaks?.length};
    wavePaths.set(source.wave, result);
    return result;
  }

  function waveNodes(state, source, region, trackId) {
    const {app} = state;
    if (!state.showWave) return String(sourceInfo(source));
    const length = sourceLength(app.project, source);
    const {path, bins} = waveformPath(app, source, length);
    if (!bins) return '';
    const span = node('span', undefined, 'bpa-wave');
    const start = Math.min(100, 100 * (region.offset ?? 0) / length);
    const width = Math.max(0, Math.min(100 - start, 100 * region.length / length));
    const track = app.project.tracks.find(track => track.id === trackId);
    span.style.setProperty('--start', `${start}%`);
    span.style.setProperty('--width', `${width}%`);
    if (track) span.style.setProperty('--region-color', track.color);
    span.innerHTML = `<i></i><svg viewBox="0 0 ${bins} 26" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" stroke="currentColor" stroke-width=".8"/></svg>`;
    return span;
  }

  function cell(row, value, className) {
    const td = node('td', undefined, className);
    if (value instanceof Node) td.append(value);
    else td.textContent = value;
    row.append(td);
    if (typeof value === 'string') td.title = value;
    return td;
  }

  function rowButton(action, id, name, className) {
    const button = node('button', name, className);
    button.type = 'button';
    button.dataset.action = action;
    button.dataset.value = id;
    return button;
  }

  function row(state, id, name, kind) {
    const tr = node('tr');
    tr.dataset.id = id;
    tr.dataset.source = String(kind === 'source');
    tr.setAttribute('aria-selected', String(id === (state.tab === 'local' ? state.localId : state.selected)));
    tr.draggable = state.tab === 'project';
    const header = cell(tr, '', 'bpa-row-name');
    const select = rowButton('select', id, name, 'bpa-name');
    select.title = name;
    header.append(select);
    if (kind === 'source') {
      const expanded = state.expanded.get(id) !== false;
      const expand = rowButton('expand', id, expanded ? '⌄' : '›', 'bpa-disclosure');
      expand.setAttribute('aria-expanded', String(expanded));
      expand.setAttribute('aria-label', `${expanded ? 'Collapse' : 'Expand'} ${name}`);
      header.prepend(expand);
    } else if (kind === 'reference') tr.classList.add('bpa-reference');
    return tr;
  }

  function projectRows(state) {
    const project = state.app.project;
    const entries = audioEntries(project);
    const rows = [];
    const catalog = project.audioSources ?? [];
    const sources = state.sort === 'name' ? catalog.toSorted((a,b) => a.name.localeCompare(b.name)) : catalog;
    for (const source of sources) {
      const uses = entries.filter(({region}) => region.sourceId === source.id);
      if (state.scope === 'used' && !uses.length || state.scope === 'unused' && uses.length) continue;
      const file = row(state, source.id, source.name, 'source');
      cell(file, sourceInfo(source), 'bpa-info');
      cell(file, source.bpm?.toFixed(1) ?? '–', 'bpa-bpm');
      cell(file, `${uses.length} ${uses.length === 1 ? 'use' : 'uses'}`, 'bpa-length');
      rows.push(file);
      if (state.expanded.get(source.id) === false) continue;
      const ranges = source.regions?.map(region => ({region, scope:'Unused'})) ?? [];
      for (const {region, id = region.id, scope, location = 'Unused', trackId, length = region.length} of uses.concat(ranges)) {
        const ref = row(state, id, region.name, 'reference');
        ref.dataset.scope = scope;
        const name = ref.querySelector('.bpa-name');
        name.title = `${region.name} · ${location}`;
        name.replaceChildren(node('span', region.name, 'bpa-reference-title'), node('small', location, 'bpa-location'));
        cell(ref, waveNodes(state, source, region.length === undefined ? {...region,length} : region, trackId), 'bpa-info');
        cell(ref, '', 'bpa-bpm');
        cell(ref, `${(length * 15 / project.tempo).toFixed(2)} s`, 'bpa-length');
        rows.push(ref);
      }
    }
    return rows;
  }

  function localRows(state) {
    const search = state.parts.search.value.trim().toLowerCase();
    const rows = [];
    for (const {id, file} of state.local) {
      const path = file.webkitRelativePath || file.name;
      if (search && !path.toLowerCase().includes(search)) continue;
      const result = row(state, id, file.name, 'file');
      cell(result, path, 'bpa-info');
      cell(result, `${Math.ceil(file.size / 1024)} KB`, 'bpa-length');
      rows.push(result);
    }
    return rows;
  }

  function render(app) {
    const state = states.get(app);
    if (!state) return;
    if (state.lastProject !== app.project) { reset(app); state.lastProject = app.project; }
    const {root, parts} = state;
    root.hidden = !state.visible;
    state.toggle.setAttribute('aria-pressed', String(state.visible));
    if (!state.visible) return;
    const local = state.tab === 'local';
    const active = document.activeElement.closest('tr[data-id]')?.dataset.id;
    root.dataset.tab = state.tab;
    root.querySelector('[data-action="project"]').setAttribute('aria-pressed', String(!local));
    root.querySelector('[data-action="local"]').setAttribute('aria-pressed', String(local));
    parts['project-tools'].hidden = local;
    parts['local-tools'].hidden = !local;
    const rows = local ? localRows(state) : projectRows(state);
    if (!rows.some(row => row.getAttribute('aria-selected') === 'true')) {
      flushPreview(app);
      if (local) state.localId = rows[0]?.dataset.id ?? null;
      else state.selected = rows[0]?.dataset.id ?? null;
      rows[0]?.setAttribute('aria-selected', 'true');
    }
    parts.head.innerHTML = local ? '<tr><th scope="col">Name</th><th scope="col">Path</th><th scope="col">Size</th></tr>' :
      '<tr><th scope="col">Name</th><th scope="col">Info</th><th scope="col" class="bpa-bpm">bpm</th><th scope="col">Region Length</th></tr>';
    if (!rows.length) {
      const empty = node('tr');
      cell(empty, local ? 'Choose local audio files or a folder.' : state.scope === 'unused' ? 'No unused audio sources.' : 'No project audio files.', 'bpa-empty').colSpan = local ? 3 : 4;
      rows.push(empty);
    }
    parts.rows.replaceChildren(...rows);
    if (active) parts.rows.querySelector(`tr[data-id="${CSS.escape(active)}"] .bpa-name`)?.focus({preventScroll:true});
    renderSelection(state);
  }

  function renderSelection(state) {
    const {app, root, parts} = state;
    const local = state.tab === 'local';
    const selected = getSelected(state);
    const path = local ? selected?.file.webkitRelativePath || selected?.file.name || 'Local file selection' : selected?.source.label || `Project Audio${selected ? ` › ${selected.source.name}` : ''}`;
    parts.path.textContent = path;
    parts.path.title = path;
    const add = root.querySelector('[data-action="add-local"]');
    add.hidden = !local;
    add.disabled = !selected;
    parts.place.hidden = local;
    const usable = !local && Boolean(selected);
    const canPlace = usable && app.track()?.kind === 'audio';
    for (const control of root.querySelectorAll('[data-action="place"]')) {
      control.disabled = !canPlace;
      control.title = canPlace ? `Place on ${app.track().name} at Playhead` : 'Select an audio track to place at the playhead';
    }
    for (const action of ['rename','remove','new-region']) root.querySelector(`[data-action="${action}"]`).disabled = !usable;
    for (const button of root.querySelectorAll('[data-action="scope"]')) button.setAttribute('aria-pressed', String(button.dataset.value === state.scope));
    for (const button of root.querySelectorAll('[data-action="sort"]')) button.setAttribute('aria-pressed', String(button.dataset.value === state.sort));
    root.querySelector('[data-action="show-wave"]').setAttribute('aria-pressed', String(state.showWave));
    root.querySelector('[data-action="cycle"]').setAttribute('aria-pressed', String(state.cycle));
    root.querySelector('[data-action="preview"]').disabled = !selected;
    frame(app);
  }

  function frame(app) {
    const state = states.get(app);
    if (!state?.visible) return;
    const id = state.tab === 'local' ? state.localId : state.selected;
    const active = app.audio.preview?.kind === previewKind && app.audio.preview.id === id;
    const button = state.root.querySelector('[data-action="preview"]');
    if (button.getAttribute('aria-pressed') === String(active)) return;
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', active ? 'Stop audio preview' : 'Play audio preview');
    button.innerHTML = glyph(active ? 'stop' : 'play');
  }

  window.BeatProjectAudio = {attach, resolve, waveFor, references, preview, previewVolume, mount, render, frame, reset, toggle, place, cloneTakeFolder};
})();
