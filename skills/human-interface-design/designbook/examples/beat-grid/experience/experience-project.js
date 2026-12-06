(() => {
  'use strict';

  const states = new WeakMap();
  const format = 'beat-grid-study';
  const fileSuffix = '.beat-grid.json';
  const keys = new Map(Object.entries({KeyA:0,KeyW:1,KeyS:2,KeyE:3,KeyD:4,KeyF:5,KeyT:6,KeyG:7,KeyY:8,KeyH:9,KeyU:10,KeyJ:11,KeyK:12,KeyO:13,KeyL:14,KeyP:15}));
  const keyNames = {Amin:'A Minor',Cmaj:'C Major',Dmin:'D Minor',Gmaj:'G Major'};
  const nav = [['new','New Project','document'],['recent','Recent','clock'],['grids','Live Loops Grids','grid'],['demo','Demo Projects','documents'],['templates','Project Templates','folder'],['mine','My Templates','folder']];
  const options = {
    quick:{id:'quick',name:'Quick Start',icon:'steps',detail:'A beat-ready setup with a drum kit, bass and an open audio track.'},
    empty:{id:'empty',name:'Empty Project',icon:'tracks',detail:'Start without any regions. Choose the type of your first track.'},
    live:{id:'live',name:'Live Loops',icon:'grid',detail:'Open a Live Loops grid with a drum kit, keys and an audio track.'},
    demo:{id:'demo',name:'Breakwater',icon:'demo',detail:'An eight-bar arrangement with drum patterns, MIDI instruments and audio regions.'},
    studio:{id:'studio',name:'Beat Production',icon:'steps',detail:'An empty arrangement with a drum kit, bass, keys, pad and audio tracks.'},
  };
  const trackPresets = {
    drums:{name:'Drum Machine Designer',color:'#a83b78',patch:'warehouse'},
    instrument:{name:'Software Instrument',color:'#4a9463',patch:'keys'},
    audio:{name:'Audio',color:'#357fac',patch:''},
  };
  const iconPaths = {
    document:'<path d="M5 2h7l4 4v12H5zM12 2v5h4"/>',
    documents:'<path d="M6 2h7l4 4v11H6zM13 2v5h4M3 5v14h11"/>',
    clock:'<circle cx="10" cy="10" r="8"/><path d="M10 4v6H6"/>',
    grid:'<path d="M2 2h4v4H2zm6 0h4v4H8zm6 0h4v4h-4zM2 8h4v4H2zm6 0h4v4H8zm6 0h4v4h-4zM2 14h4v4H2zm6 0h4v4H8zm6 0h4v4h-4z"/>',
    folder:'<path d="M2 5h6l2 2h8v10H2z"/>',
    notes:'<path d="M4 3h9v14H4zM7 7h3m-3 3h3m-3 3h2M13 3h3v11"/>',
    record:'<circle cx="10" cy="10" r="5" fill="currentColor" stroke="none"/>',
  };
  const svg = name => `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${iconPaths[name]}</svg>`;
  const el = (tag, className, text) => Object.assign(document.createElement(tag), {className, textContent:text ?? ''});
  const find = (root, name) => root.querySelector(`[data-part="${name}"]`);
  const actionButton = (root, name) => root.querySelector(`button[data-action="${name}"]`);
  function encodeProject(project) {
    return JSON.stringify(project, function (key, value) {
      if (key === 'wave' && typeof this.sourceId === 'string') return undefined;
      return ArrayBuffer.isView(value) ? Array.from(value) : value;
    });
  }
  const scrubFilename = value => value.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');

  function actionNode(action, text, className = '') {
    const node = el('button', className, text);
    node.type = 'button';
    node.dataset.action = action;
    return node;
  }

  function modal(state, className, title, markup) {
    state.modal?.close();
    const dialog = el('dialog', `bp-dialog ${className}`);
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = markup;
    state.overlays.append(dialog);
    state.modal = dialog;
    dialog.addEventListener('close', () => {
      if (state.modal === dialog) state.modal = null;
      dialog.remove();
    }, {once:true});
    dialog.showModal();
    return dialog;
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = el('a', '');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function projectView(app) {
    const {main, lower, track, region} = app.ui;
    return {main, lower, track, region};
  }

  function stageProject(state, project, view, recentId) {
    const {app} = state;
    if (state.record) endRecord(app);
    state.noteDraft = null;
    state.notesOpen = false;
    state.pianoOpen = false;
    releaseLocal(state);
    state.modal?.close();
    app.loadProject(project, view);
    state.snapshot = {json:encodeProject(app.project), view:projectView(app), id:recentId};
    remember(state);
    render(app);
  }

  function remember(state) {
    const {snapshot, app} = state;
    if (!snapshot.id) snapshot.id = app.id('recent');
    state.recent.delete(snapshot.id);
    state.recent.set(snapshot.id, {id:snapshot.id, name:app.project.name, icon:'document', detail:'Project snapshot', ...snapshot});
  }

  function saveProject(state, name = state.app.project.name) {
    const {app} = state;
    finishCapture(app);
    if (state.noteDraft) finishNote(state);
    const safeName = scrubFilename(name);
    if (!safeName) throw new Error('Enter a project name.');
    if (name !== app.project.name) app.edit('Rename Project', project => { project.name = name; });
    const json = encodeProject(app.project);
    const view = projectView(app);
    download(new Blob([`{"format":"${format}","version":1,"view":${JSON.stringify(view)},"project":${json}}\n`], {type:'application/json'}), `${safeName}${fileSuffix}`);
    state.snapshot = {json, view, id:state.snapshot.id};
    remember(state);
    app.status(`Download requested: ${safeName}${fileSuffix}`);
  }

  function showSaveAs(state) {
    const dialog = modal(state, 'bp-sheet', 'Save Project As', `<form>
      <header><h2>Save Project As</h2></header>
      <div class="bp-fields"><label for="bp-save-name">Save As</label><input id="bp-save-name" name="filename" maxlength="80" required autofocus><p>Downloads a Beat Grid study document (.beat-grid.json).</p><output></output></div>
      <footer><button type="button" data-action="cancel">Cancel</button><button class="bp-primary">Save</button></footer>
    </form>`);
    const form = dialog.querySelector('form');
    form.elements.filename.value = state.app.project.name;
    form.elements.filename.select();
    actionButton(dialog, 'cancel').onclick = () => dialog.close();
    form.onsubmit = event => {
      event.preventDefault();
      try { saveProject(state, form.elements.filename.value.trim()); dialog.close(); }
      catch (error) { form.querySelector('output').textContent = error.message; }
    };
  }

  function confirmSwitch(state, perform, reverting = false) {
    const {app} = state;
    finishCapture(app);
    const dirty = state.noteDraft && state.noteDraft.value !== noteText(state) || encodeProject(app.project) !== state.snapshot.json;
    if (!dirty && !reverting) { perform(); return; }
    const dialog = modal(state, 'bp-sheet bp-confirm', reverting ? 'Revert Project' : 'Save Changes', `<header><h2></h2></header><div class="bp-fields"><p></p></div>
      <footer><button data-action="discard">${reverting ? 'Revert' : 'Don’t Save'}</button><span></span><button data-action="cancel" autofocus>Cancel</button>${reverting ? '' : '<button data-action="save" class="bp-primary">Save</button>'}</footer>`);
    dialog.querySelector('h2').textContent = reverting ? `Revert “${app.project.name}”?` : `Save changes to “${app.project.name}”?`;
    dialog.querySelector('p').textContent = reverting ? 'Edits made since the last saved or opened copy will be lost.' : 'Download a study document before switching projects if you want to keep your changes.';
    actionButton(dialog, 'cancel').onclick = () => dialog.close();
    actionButton(dialog, 'discard').onclick = perform;
    const save = actionButton(dialog, 'save');
    if (save) save.onclick = () => { saveProject(state); perform(); };
  }

  function finishCapture(app) {
    window.BeatAutomation?.finish?.(app);
    if (!app.isRecording()) return;
    if (!endRecord(app)) window.BeatLive?.finishPerformance?.(app);
    app.audio.stopSong();
  }

  function bounded(value, min, max) { return Number.isFinite(value) && value >= min && value <= max; }

  function checkedWave(wave) {
    if (!wave || !['texture', 'percussion', 'ambience', 'recording'].includes(wave.kind) ||
      (wave.pcm !== undefined && (!Array.isArray(wave.pcm) || !wave.pcm.length || !bounded(wave.sampleRate, 3000, 192000) || !wave.pcm.every(Number.isFinite)))) {
      throw new Error('The document contains invalid audio data.');
    }
    if (wave.pcm) wave.pcm = new Float32Array(wave.pcm);
    return wave;
  }

  function checkAudioReference(item, sources) {
    if (item.sourceId === undefined) checkedWave(item.wave);
    else if (!sources.has(item.sourceId)) throw new Error('An audio region or take refers to a missing project source.');
  }

  function checkTakeFolder(folder, length, sources) {
    if (!Array.isArray(folder.takes) || !folder.takes.length || !Array.isArray(folder.saved)) throw new Error('The document contains an invalid take folder.');
    const ids = new Set();
    for (const take of folder.takes) {
      if (!take || typeof take.id !== 'string' || ids.has(take.id) || typeof take.name !== 'string') throw new Error('The document contains an invalid take.');
      ids.add(take.id);
      checkAudioReference(take, sources);
    }
    function checkComp(comp) {
      if (!Array.isArray(comp)) throw new Error('The document contains an invalid comp.');
      let end = 0;
      for (const part of comp) {
        if (!part || Math.abs(part.start - end) > .001 || !Number.isFinite(part.start) || !bounded(part.end, part.start, length + .001) ||
          part.end <= part.start || !ids.has(part.takeId)) throw new Error('The document contains an invalid comp range.');
        end = part.end;
      }
      if (Math.abs(end - length) > .001) throw new Error('A comp does not cover its take folder.');
    }
    checkComp(folder.comp);
    if (folder.activeTakeId != null && !ids.has(folder.activeTakeId)) throw new Error('The active take is missing.');
    if (!folder.saved.some(item => item?.id === folder.activeId)) throw new Error('The active comp is missing.');
    for (const item of folder.saved) {
      if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') throw new Error('The document contains an invalid saved comp.');
      checkComp(item.comp);
    }
  }

  function checkFlex(flex) {
    if (!flex || typeof flex.follow !== 'boolean' || !['detected','manual'].includes(flex.tempoSource) ||
      ((flex.sourceTempo !== null || flex.follow) && !bounded(flex.sourceTempo, 20, 400)) ||
      !bounded(flex.sourceStart, 0, 4096) || !(flex.sourceDuration > 0) || !bounded(flex.bufferDuration, flex.sourceStart + flex.sourceDuration - .001, 4096) ||
      !bounded(flex.originalDuration, .001, 4096) || !Array.isArray(flex.markers)) {
      throw new Error('The document contains an invalid Flex Time map.');
    }
    let source = 0, target = 0;
    for (const marker of flex.markers) {
      if (![marker?.source, marker?.target].every(Number.isFinite) || marker.source <= source || marker.target <= target ||
        marker.source >= flex.sourceDuration || marker.target >= flex.sourceDuration) throw new Error('The document contains an invalid Flex Time marker.');
      source = marker.source; target = marker.target;
    }
  }

  function checkAutomation(owner) {
    if (owner.automation === undefined) return;
    for (const [field, minimum] of [['volume', 0], ['pan', -1]]) {
      const points = owner.automation?.[field];
      if (points === undefined) continue;
      let previous = -1;
      if (!Array.isArray(points) || points.some(point => {
        if (!point || !bounded(point.tick, 0, 4096) || point.tick <= previous || !bounded(point.value, minimum, 1)) return true;
        previous = point.tick;
        return false;
      })) throw new Error('The document contains an invalid automation lane.');
    }
  }

  function parseStudy(text) {
    const data = JSON.parse(text);
    const project = data?.project;
    if (data?.format !== format || data.version !== 1 || !project || typeof project.name !== 'string' || !project.name.trim() ||
      !bounded(project.tempo, 30, 300) || !Object.hasOwn(keyNames, project.key) || !bounded(project.bars, 1, 256) ||
      !Array.isArray(project.tracks) || !project.tracks.length || !Array.isArray(project.regions) || !Array.isArray(project.markers) ||
      !Array.isArray(project.cycle) || project.cycle.length !== 2 || !project.cycle.every(Number.isFinite) || !bounded(project.master, 0, 1)) {
      throw new Error('This file is not a supported Beat Grid study document.');
    }
    const seen = new Set();
    for (const track of project.tracks) {
      if (!track || typeof track.id !== 'string' || seen.has(track.id) || typeof track.name !== 'string' || !Object.hasOwn(trackPresets, track.kind) ||
        !bounded(track.volume, 0, 1.5) || !bounded(track.pan, -1, 1) || typeof track.color !== 'string') throw new Error('The document contains an invalid track.');
      if (track.automationMode !== undefined && !['off','read','touch','latch','write'].includes(track.automationMode)) throw new Error('The document contains an unsupported automation mode.');
      checkAutomation(track);
      seen.add(track.id);
    }
    const trackIds = new Set(seen);
    const sources = new Set();
    if (project.audioSources !== undefined && !Array.isArray(project.audioSources)) throw new Error('The document contains an invalid project audio library.');
    for (const source of project.audioSources ?? []) {
      if (!source || typeof source.id !== 'string' || seen.has(source.id) || typeof source.name !== 'string' ||
        !bounded(source.length, .001, 4096)) throw new Error('The document contains an invalid project audio source.');
      sources.add(source.id);
      seen.add(source.id);
      checkedWave(source.wave);
      if (source.regions !== undefined && !Array.isArray(source.regions)) throw new Error('The document contains invalid project audio ranges.');
      for (const range of source.regions ?? []) {
        if (!range || typeof range.id !== 'string' || seen.has(range.id) || typeof range.name !== 'string' ||
          !bounded(range.offset, 0, 4096) || !bounded(range.length, .001, 4096)) throw new Error('The document contains an invalid or duplicate project audio range.');
        seen.add(range.id);
        if (range.flex !== undefined) checkFlex(range.flex);
      }
    }
    const grid = project.live;
    if (grid && (!Array.isArray(grid.cells) || grid.cells.some(cell => !cell?.region))) throw new Error('The document contains an invalid Live Loops grid.');
    const regions = grid ? project.regions.concat(grid.cells.map(cell => cell.region)) : project.regions;
    for (const region of regions) {
      if (!region || typeof region.id !== 'string' || seen.has(region.id) || !trackIds.has(region.trackId) || typeof region.name !== 'string' ||
        !bounded(region.start, 0, 4096) || !bounded(region.length, .0625, 4096)) throw new Error('The document contains an invalid region.');
      seen.add(region.id);
      checkAutomation(region);
      if (region.kind === 'midi') {
        if (!Array.isArray(region.notes) || region.notes.some(note => !note || !bounded(note.start, 0, 4096) || !bounded(note.length, .001, 4096) ||
          !bounded(note.pitch, 0, 127) || !bounded(note.velocity, 0, 127))) throw new Error('The document contains invalid MIDI notes.');
      } else if (region.kind === 'audio') {
        checkAudioReference(region, sources);
        if (region.flex !== undefined) checkFlex(region.flex);
        if (region.takeFolder) checkTakeFolder(region.takeFolder, region.length, sources);
      } else if (region.kind === 'pattern') {
        const pattern = region.pattern;
        if (!pattern || typeof pattern.name !== 'string' || !bounded(pattern.length, 1, 64) || !bounded(pattern.rate, .0625, 16) || !Array.isArray(pattern.rows) ||
          pattern.rows.some(row => !row || typeof row.id !== 'string' || typeof row.name !== 'string' || typeof row.color !== 'string' || !Array.isArray(row.steps) || row.steps.length < pattern.length ||
            row.steps.some(step => !step || typeof step.on !== 'boolean' || !bounded(step.velocity, 0, 127) || !bounded(step.gate, 0, 1000)))) throw new Error('The document contains an invalid step pattern.');
      } else throw new Error('The document contains an unsupported region type.');
    }
    const saved = data.view;
    const region = regions.find(item => item.id === saved?.region);
    const supported = {step:'pattern', piano:'midi', audio:'audio'};
    const lower = ['mixer','smart','events'].includes(saved?.lower) || saved?.lower === 'session' && region?.session || supported[saved?.lower] === region?.kind ? saved?.lower : undefined;
    const track = region?.trackId ?? (trackIds.has(saved?.track) ? saved.track : undefined);
    return {project, view:{main:saved?.main === 'live' ? 'live' : 'tracks', lower, track, region:region?.id}};
  }

  function openFile(state) {
    state.picker.click();
  }

  async function readFile(state) {
    const file = state.picker.files[0];
    state.picker.value = '';
    if (!file) return;
    try {
      const {project, view} = parseStudy(await file.text());
      confirmSwitch(state, () => stageProject(state, project, view));
    } catch (error) {
      const message = `Unable to open ${file.name}: ${error.message}`;
      const output = state.modal && find(state.modal, 'open-error');
      if (output) output.textContent = message;
      else state.app.status(message);
    }
  }

  function tileGraphic(kind) {
    if (kind === 'document') return svg('document');
    if (kind === 'grid' || kind === 'steps') {
      const steps = kind === 'steps';
      return `<span class="bp-tile-grid ${steps ? 'bp-tile-steps' : ''}">${Array.from({length:steps ? 40 : 12}, (_, index) => `<i${steps && (index * 7 % 13 < 5) ? ' class="on"' : ''}></i>`).join('')}</span>`;
    }
    return `<span class="bp-tile-tracks ${kind === 'demo' ? 'bp-tile-demo' : ''}"><i></i><i></i><i></i><i></i><i></i></span>`;
  }

  function choices(state, category) {
    if (category === 'recent') return [...state.recent.values()].reverse();
    if (category === 'mine') return [...state.templates.values()];
    if (category === 'grids') return [options.live];
    if (category === 'demo') return [options.demo];
    if (category === 'templates') return [options.studio];
    return [options.quick, options.empty, options.live];
  }

  function showChooser(state, category = 'new') {
    const dialog = modal(state, 'bp-chooser', 'Choose a Project', `<div class="bp-chooser-shell">
      <aside><div class="bp-lights" aria-hidden="true"><i></i><i></i><i></i></div><nav aria-label="Project sources" data-part="sources"></nav></aside>
      <header><h2>Choose a Project</h2></header>
      <div class="bp-tiles" data-part="tiles" role="group" aria-label="Projects"></div>
      <details class="bp-details"><summary>Details <span data-part="description"></span></summary><div class="bp-fields bp-start-options" data-part="setup">
        <label for="bp-start-name">Name</label><input id="bp-start-name" maxlength="80" value="Untitled">
        <label for="bp-start-tempo">Tempo</label><div class="bp-tap-tempo"><input id="bp-start-tempo" type="number" min="30" max="300" value="120" required><button data-action="tap">Tap Tempo</button></div>
        <label for="bp-start-key">Key Signature</label><select id="bp-start-key">${Object.entries(keyNames).map(([key,name])=>`<option value="${key}"${key==='Cmaj'?' selected':''}>${name}</option>`).join('')}</select>
      </div></details>
      <footer><button data-action="open">Open an Existing Project…</button><output data-part="open-error" role="status"></output><span></span><button data-action="cancel">Cancel</button><button data-action="choose" class="bp-primary">Choose</button></footer>
    </div>`);
    const sources = find(dialog, 'sources');
    const tiles = find(dialog, 'tiles');
    const description = find(dialog, 'description');
    const choose = actionButton(dialog, 'choose');
    let item;

    function select(next) {
      item = next;
      choose.disabled = !next;
      description.textContent = next?.detail || '';
      find(dialog, 'setup').hidden = !next || Boolean(next.json) || next.id === 'demo';
      for (const tile of tiles.querySelectorAll('button')) tile.setAttribute('aria-pressed', String(tile.dataset.id === next?.id));
    }
    function switchSource(next) {
      category = next;
      for (const node of sources.querySelectorAll('button')) node.setAttribute('aria-pressed', String(node.dataset.action === category));
      const entries = choices(state, category);
      tiles.replaceChildren(...entries.map(entry => {
        const tile = actionNode('select', '', 'bp-tile');
        tile.dataset.id = entry.id;
        const graphic = el('span', 'bp-tile-image');
        graphic.innerHTML = tileGraphic(entry.icon);
        if (!entry.json && entry.id !== 'demo') graphic.append(el('i', 'bp-tile-add', '+'));
        tile.append(graphic, el('span', 'bp-tile-caption', entry.name));
        tile.onclick = () => select(entry);
        tile.ondblclick = () => create();
        return tile;
      }));
      if (!entries.length) tiles.append(el('p', 'bp-tile-empty', category === 'mine' ? 'No templates saved in this session.' : 'No recent projects.'));
      select(entries[0]);
    }
    function create() {
      if (!item) return;
      if (item.json) {
        const project = restoreJson(item.json);
        confirmSwitch(state, () => stageProject(state, project, item.view, category === 'recent' ? item.id : undefined));
      } else if (item.id === 'demo') {
        confirmSwitch(state, () => stageProject(state, state.app.freshProject(), {main:'tracks'}));
      } else {
        const tempo = dialog.querySelector('#bp-start-tempo');
        if (!tempo.reportValidity()) return;
        const settings = {name:dialog.querySelector('#bp-start-name').value.trim() || 'Untitled', tempo:tempo.valueAsNumber, key:dialog.querySelector('#bp-start-key').value};
        const selected = item.id;
        if (selected === 'empty') showTrackDialog(state, (kind, count) => confirmSwitch(state, () => createProject(state, selected, settings, kind, count)));
        else confirmSwitch(state, () => createProject(state, selected, settings));
      }
    }
    for (const [id, name, glyph] of nav) {
      const node = actionNode(id, '');
      node.innerHTML = svg(glyph);
      node.append(el('span', '', name));
      node.onclick = () => switchSource(id);
      sources.append(node);
    }
    switchSource(category);
    choose.onclick = create;
    actionButton(dialog, 'cancel').onclick = () => dialog.close();
    actionButton(dialog, 'open').onclick = () => openFile(state);
    let lastTap;
    actionButton(dialog, 'tap').onclick = () => {
      const now = performance.now();
      const elapsed = now - (lastTap ?? -Infinity);
      lastTap = now;
      if (elapsed >= 200 && elapsed <= 2000) dialog.querySelector('#bp-start-tempo').value = Math.round(60000 / elapsed);
    };
    dialog.addEventListener('keydown', event => {
      const tiles = Array.from(dialog.querySelectorAll('.bp-tile'));
      const index = tiles.indexOf(event.target);
      if (index < 0) return;
      if (event.key === 'Enter') { event.preventDefault(); tiles[index].click(); create(); return; }
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const next = tiles[Math.max(0, Math.min(tiles.length - 1, index + (event.key === 'ArrowLeft' ? -1 : 1)))];
      next.focus();
      next.click();
      event.preventDefault();
    });
  }

  function restoreJson(json) {
    return JSON.parse(json, (key, value) => key === 'pcm' && Array.isArray(value) ? new Float32Array(value) : value);
  }

  function createTrack(app, kind, index) {
    const preset = trackPresets[kind];
    return {...preset, name:`${preset.name} ${index}`, id:app.id('track'), kind, volume:.75, pan:0, mute:false, solo:false, armed:false, monitor:false};
  }

  function createProject(state, template, settings, kind, count) {
    const {app} = state;
    const project = app.freshProject({withLive:false});
    Object.assign(project, settings, {regions:[], markers:[], notes:''});
    if (template === 'empty') project.tracks = Array.from({length:count}, (_, index) => createTrack(app, kind, index + 1));
    else if (template === 'quick') {
      project.tracks = project.tracks.filter(track => ['kit','bass','texture'].includes(track.id));
      const region = app.newRegion('pattern', 'kit', 0);
      region.name = 'Drum Pattern';
      region.pattern.name = region.name;
      project.regions.push(region);
      stageProject(state, project, {main:'tracks', lower:'step', track:'kit', region:region.id});
      return;
    } else if (template === 'live') {
      project.tracks = project.tracks.filter(track => ['kit','keys','texture'].includes(track.id));
    }
    stageProject(state, project, {main:template === 'live' ? 'live' : 'tracks'});
  }

  function showTrackDialog(state, onCreate) {
    const dialog = modal(state, 'bp-sheet', 'New Tracks', `<form><header><h2>Choose a track type</h2></header>
      <div class="bp-track-options" data-part="track-options"></div><div class="bp-fields"><label for="bp-count">Number of tracks</label><input id="bp-count" type="number" min="1" max="12" value="1" required></div>
      <footer><span></span><button type="button" data-action="cancel">Cancel</button><button class="bp-primary">Create</button></footer></form>`);
    const choices = find(dialog, 'track-options');
    let kind = 'instrument';
    for (const [id, preset] of Object.entries(trackPresets)) {
      const choice = actionNode(id, preset.name);
      choice.setAttribute('aria-pressed', String(id === kind));
      choice.onclick = () => {
        kind = id;
        for (const node of choices.querySelectorAll('button')) node.setAttribute('aria-pressed', String(node.dataset.action === id));
      };
      choices.append(choice);
    }
    actionButton(dialog, 'cancel').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const count = dialog.querySelector('#bp-count').valueAsNumber;
      dialog.close();
      onCreate(kind, count);
    };
  }

  function showSaveTemplate(state) {
    const dialog = modal(state, 'bp-sheet', 'Save as Template', `<form><header><h2>Save as Template</h2></header>
      <div class="bp-fields"><label for="bp-template-name">Name</label><input id="bp-template-name" required maxlength="80" autofocus><p>Available in My Templates during this session.</p><output></output></div>
      <footer><span></span><button type="button" data-action="cancel">Cancel</button><button class="bp-primary">Save</button></footer></form>`);
    dialog.querySelector('input').value = state.app.project.name;
    actionButton(dialog, 'cancel').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const name = dialog.querySelector('input').value.trim();
      if (!name) return;
      const id = state.app.id('template');
      state.templates.set(id, {id, name, icon:'document', detail:'Saved project template', json:encodeProject({...state.app.project, name}), view:{main:state.app.ui.main}});
      dialog.close();
      state.app.status(`Saved ${name} to My Templates.`);
    };
  }

  function noteTarget(state) {
    if (state.noteTab === 'project') return state.app.project;
    return state.noteDraft ? state.app.project.tracks.find(track => track.id === state.noteDraft.trackId) : state.app.track();
  }
  function noteText(state) { return noteTarget(state)?.notes ?? ''; }
  function finishNote(state) {
    const draft = state.noteDraft;
    if (!draft) return;
    const target = noteTarget(state);
    state.noteDraft = null;
    if (target && (target.notes ?? '') !== draft.value) state.app.edit(draft.trackId ? 'Edit Track Notes' : 'Edit Project Notes', () => { target.notes = draft.value; });
    else render(state.app);
  }

  function toggleNotes(state) {
    state.notesOpen = !state.notesOpen;
    if (!state.notesOpen && state.noteDraft) finishNote(state);
    render(state.app);
  }

  function drawNotes(state) {
    const pane = state.notes;
    pane.hidden = !state.notesOpen;
    state.notesToggle.setAttribute('aria-pressed', String(state.notesOpen));
    if (pane.hidden) return;
    for (const scope of ['project', 'track']) actionButton(pane, scope).setAttribute('aria-pressed', String(scope === state.noteTab));
    const target = noteTarget(state);
    const edit = actionButton(pane, 'edit');
    const cancel = actionButton(pane, 'cancel');
    const text = find(pane, 'text');
    const editor = find(pane, 'editor');
    const editing = Boolean(state.noteDraft && target);
    find(pane, 'target').textContent = target?.name ?? 'No track selected';
    edit.textContent = editing ? 'Done' : 'Edit';
    edit.disabled = !target;
    cancel.hidden = !editing;
    editor.hidden = !editing;
    text.hidden = editing;
    if (editing) {
      if (editor.value !== state.noteDraft.value) editor.value = state.noteDraft.value;
    } else text.textContent = noteText(state) || (target ? 'No notes yet.' : 'Select a track to view its notes.');
  }

  function makeNotes(state) {
    const pane = el('aside', 'bp-notes');
    pane.setAttribute('aria-label', 'Note Pads');
    pane.innerHTML = `<header><strong>Note Pads</strong><div role="group" aria-label="Notes scope"><button data-action="project">Project</button><button data-action="track">Track</button></div></header>
      <h3 data-part="target"></h3><pre data-part="text" tabindex="0"></pre><textarea data-part="editor" aria-label="Edit notes" hidden></textarea>
      <footer><button data-action="cancel" hidden>Cancel</button><button data-action="edit">Edit</button></footer>`;
    pane.querySelector('textarea').oninput = event => { state.noteDraft.value = event.target.value; };
    const edit = () => {
      if (state.noteDraft) { finishNote(state); return; }
      const target = noteTarget(state);
      if (!target) return;
      state.noteDraft = {trackId:state.noteTab === 'track' ? target.id : null, value:noteText(state)};
      drawNotes(state);
      find(pane, 'editor').focus();
    };
    find(pane, 'text').ondblclick = edit;
    actionButton(pane, 'edit').onclick = edit;
    actionButton(pane, 'cancel').onclick = () => { state.noteDraft = null; drawNotes(state); actionButton(pane, 'edit').focus(); };
    for (const scope of ['project', 'track']) actionButton(pane, scope).onclick = () => {
      if (state.noteDraft) finishNote(state);
      state.noteTab = scope;
      drawNotes(state);
    };
    return pane;
  }

  function positionText(step) { return `${Math.floor(step / 16) + 1}.${Math.floor(step / 4) % 4 + 1}.${step % 4 + 1}`; }
  function parsePosition(text) {
    const [bar, beat, division] = text.trim().split('.').map(Number);
    if (!Number.isInteger(bar) || bar < 1 || !Number.isInteger(beat) || beat < 1 || beat > 4 || !Number.isInteger(division) || division < 1 || division > 4 || text.trim().split('.').length !== 3) return NaN;
    return (bar - 1) * 16 + (beat - 1) * 4 + division - 1;
  }

  function showBounce(state) {
    const {app} = state;
    const [from, to] = app.ui.cycle ? app.project.cycle : [0, app.project.bars * 16];
    const dialog = modal(state, 'bp-sheet bp-bounce', 'Bounce Project or Section', `<form><header><h2>Bounce</h2></header>
      <div class="bp-bounce-settings"><div class="bp-bounce-type"><b>Destination</b><span>PCM</span></div>
      <div class="bp-fields"><span>File Format</span><b>WAVE</b><span>Mode</span><b>Offline</b>
      <label for="bp-start">Start</label><input id="bp-start" value="${positionText(from)}" required>
      <label for="bp-end">End</label><input id="bp-end" value="${positionText(to)}" required><p>Positions use bar.beat.division.</p><output></output></div></div>
      <footer><span></span><button data-action="cancel" type="button">Cancel</button><button class="bp-primary">Continue</button></footer>
    </form>`);
    actionButton(dialog, 'cancel').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const start = parsePosition(dialog.querySelector('#bp-start').value);
      const end = parsePosition(dialog.querySelector('#bp-end').value);
      if (!bounded(start, 0, app.project.bars * 16) || !bounded(end, start + 1, app.project.bars * 16)) {
        dialog.querySelector('output').textContent = `Enter a range within 1.1.1–${positionText(app.project.bars * 16)}.`;
        return;
      }
      bounceDestination(state, start, end);
    };
  }

  function bounceDestination(state, start, end) {
    const {app} = state;
    const dialog = modal(state, 'bp-sheet', 'Bounce File', `<form><header><h2></h2></header>
      <div class="bp-fields"><label for="bp-bounce-name">Save As</label><input id="bp-bounce-name" required maxlength="80" autofocus>
      <span>Where</span><b>Browser Downloads</b><output></output></div><footer><span></span><button type="button" data-action="cancel">Cancel</button><button class="bp-primary">Bounce</button></footer>
    </form>`);
    dialog.querySelector('h2').textContent = `Bounce “${app.project.name}”`;
    const input = dialog.querySelector('input');
    input.value = app.project.name;
    input.select();
    actionButton(dialog, 'cancel').onclick = () => dialog.close();
    const form = dialog.querySelector('form');
    form.onsubmit = async event => {
      event.preventDefault();
      const output = form.querySelector('output');
      const submit = form.querySelector('.bp-primary');
      const name = scrubFilename(input.value).replace(/\.wav$/i, '');
      if (!name) { output.textContent = 'Enter a filename.'; return; }
      submit.disabled = true;
      output.textContent = 'Bouncing…';
      try {
        const wav = await app.audio.bounce(start, end);
        if (!dialog.open) return;
        download(wav, `${name}.wav`);
        dialog.close();
        app.status(`Bounce complete: ${name}.wav`);
      } catch (error) {
        output.textContent = error.message;
        submit.disabled = false;
      }
    };
  }

  function recordingTrack(app) {
    const selected = app.track();
    if (selected?.armed && selected.kind !== 'audio') return selected;
    return app.project.tracks.find(track => track.armed && track.kind !== 'audio');
  }

  function currentStep(run) {
    run.position = Math.max(run.position, run.app.audio.songPosition());
    return run.position;
  }

  function renderKeys(state) {
    const piano = state.piano;
    piano.hidden = !state.pianoOpen;
    if (piano.hidden) return;
    const run = state.record;
    const pressed = new Set(run?.held.keys());
    for (const input of state.inputs.values()) pressed.add(input.pitch);
    find(piano, 'record-state').textContent = run ? `Recording · ${run.trackName}` : 'Musical Typing';
    for (const key of piano.querySelectorAll('[data-pitch]')) {
      const pitch = +key.dataset.pitch + state.octave * 12;
      key.setAttribute('aria-pressed', String(pressed.has(pitch)));
    }
  }

  function makePiano(state) {
    const piano = el('section', 'bp-typing');
    piano.setAttribute('aria-label', 'Musical Typing');
    piano.innerHTML = `<header><strong data-part="record-state">Musical Typing</strong><button data-action="close" aria-label="Close Musical Typing">×</button></header>
      <div class="bp-key-actions"><button data-action="down">Octave Down</button><span data-part="octave">C4</span><button data-action="up">Octave Up</button></div>
      <div class="bp-keybed" data-part="keys"></div>`;
    const bed = find(piano, 'keys');
    const black = [1,3,6,8,10,13,15];
    let whites = 0;
    for (const [code, semitone] of keys) {
      const note = actionNode('note', code.slice(3));
      note.dataset.pitch = String(60 + semitone);
      note.title = code.slice(3);
      note.setAttribute('aria-label', `Play ${['C','C sharp','D','D sharp','E','F','F sharp','G','G sharp','A','A sharp','B'][semitone % 12]}`);
      if (black.includes(semitone)) {
        note.className = 'bp-black-key';
        note.style.setProperty('--octave-key', String(whites));
      } else {
        note.className = 'bp-white-key';
        whites++;
      }
      const soundPitch = () => +note.dataset.pitch + state.octave * 12;
      note.onpointerdown = event => {
        if (!state.localActive || event.button !== 0) return;
        const id = event.pointerId;
        note.setPointerCapture(id);
        pressInput(state, id, soundPitch(), () => {
          if (note.hasPointerCapture(id)) note.releasePointerCapture(id);
        });
      };
      const release = event => releaseInput(state, event.pointerId);
      note.onpointerup = note.onpointercancel = note.onlostpointercapture = release;
      note.onclick = event => {
        if (event.detail !== 0 || !state.localActive) return;
        const id = Symbol();
        const timer = setTimeout(() => releaseInput(state, id), 140);
        pressInput(state, id, soundPitch(), () => clearTimeout(timer));
      };
      bed.append(note);
    }
    bed.style.setProperty('--white-count', whites);
    actionButton(piano, 'close').onclick = () => toggleTyping(state);
    actionButton(piano, 'down').onclick = () => octave(state, -1);
    actionButton(piano, 'up').onclick = () => octave(state, 1);
    return piano;
  }

  function octave(state, delta) {
    state.octave = Math.min(3, Math.max(-3, state.octave + delta));
    find(state.piano, 'octave').textContent = `C${state.octave + 4}`;
    renderKeys(state);
  }

  function toggleTyping(state) {
    state.pianoOpen = !state.pianoOpen;
    if (state.pianoOpen) renderKeys(state);
    else releaseLocal(state);
  }

  function pressInput(state, id, pitch, cleanup) {
    if (state.inputs.has(id)) return;
    const {app, record} = state;
    const held = record?.held.get(pitch);
    let take;
    let stop;
    if (!held && noteOn(app, pitch)) take = record.held.get(pitch);
    else if (!held) {
      const track = app.track();
      if (track && track.kind !== 'audio') stop = app.audio.startLocalNote(track.id, pitch, 100);
    }
    state.inputs.set(id, {pitch, take, stop, cleanup});
    renderKeys(state);
  }

  function releaseInput(state, id) {
    const input = state.inputs.get(id);
    if (!input) return;
    state.inputs.delete(id);
    input.stop?.();
    input.cleanup?.();
    if (input.take && state.record?.held.get(input.pitch) === input.take) closeNote(state.record, input.pitch);
    renderKeys(state);
  }

  function releaseLocal(state) {
    const run = state.record;
    if (run?.held.size) {
      const end = currentStep(run);
      for (const pitch of run.held.keys()) closeNote(run, pitch, end, .001);
    }
    for (const [id, input] of state.inputs) {
      state.inputs.delete(id);
      input.stop?.();
      input.cleanup?.();
    }
    renderKeys(state);
  }

  function setLocalActive(app, active) {
    const state = states.get(app);
    if (!state || state.localActive === active) return;
    state.localActive = active;
    if (!active) releaseLocal(state);
  }

  function noteOn(app, pitch, velocity = 100) {
    const state = states.get(app);
    const run = state?.record;
    if (!state?.localActive || !run?.running || window.BeatLive?.performanceArmed?.(app) || !bounded(pitch, 0, 127)) return false;
    if (run.held.has(pitch)) return true;
    const start = currentStep(run) - run.start;
    const stop = app.audio.startLocalNote(run.trackId, pitch, velocity);
    run.held.set(pitch, {start, pitch, velocity, stop});
    renderKeys(state);
    return true;
  }

  function closeNote(run, pitch, end = currentStep(run), minimum = .125) {
    const note = run.held.get(pitch);
    if (!note) return;
    run.held.delete(pitch);
    const {stop, ...midi} = note;
    stop();
    run.notes.push({...midi, length:Math.max(minimum, end - run.start - midi.start)});
  }

  function noteOff(app, pitch) {
    const state = states.get(app);
    if (!state?.record || !state.record.held.has(pitch)) return false;
    closeNote(state.record, pitch);
    renderKeys(state);
    return true;
  }

  function recordingRegion(app) {
    const run = states.get(app)?.record;
    if (!run?.running) return null;
    const length = Math.max(.25, currentStep(run) - run.start);
    const notes = [...run.notes, ...Array.from(run.held.values(), ({start, pitch, velocity}) => ({start, pitch, velocity, length:Math.max(.125, length - start)}))];
    return {id:run.id, trackId:run.trackId, name:run.trackName, start:run.start, length, kind:'midi', notes, recording:true};
  }

  function endRecord(app) {
    const state = states.get(app);
    const run = state?.record;
    if (!run) return false;
    releaseLocal(state);
    state.record = null;
    app.ui.recording = false;
    app.ui.cycle = run.cycle;
    if (run.notes.length && app.project.tracks.some(track => track.id === run.trackId)) {
      const region = app.newRegion('midi', run.trackId, run.start);
      region.name = `${run.trackName} Recording`;
      region.notes = run.notes.sort((left,right) => left.start - right.start || left.pitch - right.pitch);
      region.length = Math.max(1, Math.ceil(region.notes.reduce((end, note) => Math.max(end, note.start + note.length), 0)));
      app.edit('Record MIDI', project => {
        project.regions.push(region);
        project.bars = Math.max(project.bars, Math.ceil((region.start + region.length) / 16));
        app.ui.track = run.trackId;
        app.ui.region = region.id;
        if (['step','piano','audio'].includes(app.ui.lower)) app.ui.lower = 'piano';
      });
      app.status(`Recorded ${run.notes.length} ${run.notes.length === 1 ? 'note' : 'notes'} on ${run.trackName}.`);
    } else {
      app.render();
      app.status('No MIDI notes recorded.');
    }
    return true;
  }

  async function toggleRecord(app) {
    const state = states.get(app);
    if (state.record) { endRecord(app); app.audio.stopSong(); return; }
    if (window.BeatLive?.performanceArmed?.(app)) { window.BeatLive.togglePerformance(app); return; }
    const track = recordingTrack(app);
    if (!track) { app.status('Record-enable a software instrument track first.'); return; }
    if (app.ui.main === 'live') { app.status('Switch to Tracks to record a MIDI region.'); return; }
    const run = {app, id:app.id('recording'), trackId:track.id, trackName:track.name, cycle:app.ui.cycle, start:0, position:0, notes:[], held:new Map(), running:false};
    state.record = run;
    state.pianoOpen = true;
    octave(state, (track.kind === 'drums' ? -2 : 0) - state.octave);
    app.ui.cycle = false;
    app.ui.recording = true;
    app.render();
    if (!app.audio.song.playing && !await app.audio.toggleSong()) {
      if (state.record === run) { endRecord(app); app.status('Unable to start the project audio clock.'); }
      return;
    }
    if (state.record !== run) return;
    run.start = Math.floor(app.audio.songPosition());
    run.position = run.start;
    run.running = true;
    app.status(`Recording ${track.name}. Play with Musical Typing or click the keys.`);
    requestAnimationFrame(function watch() {
      if (state.record !== run) return;
      if (!app.audio.song.playing) endRecord(app);
      else requestAnimationFrame(watch);
    });
  }

  function key(event, app) {
    const state = states.get(app);
    if (!state?.localActive || event.defaultPrevented || event.isComposing) return false;
    const input = event.target.matches('input, textarea, select, [contenteditable=true]');
    if (input || state.modal?.open) return false;
    const command = event.metaKey || event.ctrlKey;
    const name = event.key.toLowerCase();
    if (command && !event.altKey) {
      if (name === 'n') { if (event.shiftKey) newEmptyProject(state); else showChooser(state); return true; }
      if (name === 'o') { openFile(state); return true; }
      if (name === 's') { if (event.shiftKey) showSaveAs(state); else saveProject(state); return true; }
      if (name === 'b') { showBounce(state); return true; }
      if (name === 'k') { toggleTyping(state); return true; }
      return false;
    }
    if (event.altKey) return false;
    if (state.pianoOpen || state.record) {
      const offset = keys.get(event.code);
      if (offset !== undefined) {
        if (!event.repeat) pressInput(state, event.code, 60 + offset + state.octave * 12);
        return true;
      }
      if (name === 'z' || name === 'x') { octave(state, name === 'z' ? -1 : 1); return true; }
    }
    if (name === 'r' && !event.repeat) { void toggleRecord(app); return true; }
    return false;
  }

  function newTrack(app) {
    const state = states.get(app);
    showTrackDialog(state, (kind, count) => {
      const tracks = Array.from({length:count}, (_, index) => createTrack(app, kind, app.project.tracks.length + index + 1));
      app.edit('New Tracks', project => {
        const index = project.tracks.findIndex(track => track.id === app.ui.track) + 1;
        project.tracks.splice(index, 0, ...tracks);
        app.ui.track = tracks[0].id;
        app.ui.region = null;
        if (['step','piano','audio'].includes(app.ui.lower)) app.ui.lower = null;
      });
    });
  }

  function newEmptyProject(state) {
    showTrackDialog(state, (kind, count) => confirmSwitch(state, () => createProject(state, 'empty', {name:'Untitled', tempo:120, key:'Cmaj'}, kind, count)));
  }

  function mount(app) {
    const overlays = el('div', 'bp-overlays');
    document.getElementById('dialogs').append(overlays);
    const state = {app, overlays, notesOpen:false, noteTab:'project', noteDraft:null, modal:null, record:null, octave:0, pianoOpen:false,
      snapshot:{json:encodeProject(app.project), view:projectView(app)}, recent:new Map(), templates:new Map(), inputs:new Map(), localActive:true};
    states.set(app, state);
    remember(state);
    state.picker = el('input', '');
    state.picker.type = 'file';
    state.picker.accept = '.json,application/json';
    state.picker.hidden = true;
    state.picker.onchange = () => { void readFile(state); };
    overlays.append(state.picker);

    const file = el('details', 'bp-file');
    file.innerHTML = `<summary>File</summary><div class="bp-file-menu" role="group" aria-label="File commands"></div>`;
    const commands = [
      ['New from Template…','⌘N', () => showChooser(state)], ['New…','⇧⌘N', () => newEmptyProject(state)],
      ['Open…','⌘O', () => openFile(state)], ['Open Recent…','', () => showChooser(state, 'recent')],
      ['Save','⌘S', () => saveProject(state)], ['Save As…','⇧⌘S', () => showSaveAs(state)], ['Save as Template…','', () => showSaveTemplate(state)],
      ['Revert to Saved…','', () => confirmSwitch(state, () => stageProject(state, restoreJson(state.snapshot.json), state.snapshot.view, state.snapshot.id), true)],
      ['Bounce Project or Section…','⌘B', () => showBounce(state)], ['Musical Typing','⌘K', () => toggleTyping(state)],
    ];
    const menu = file.querySelector('.bp-file-menu');
    for (const [label, shortcut, apply] of commands) {
      const item = actionNode('file', label);
      if (shortcut) item.append(el('kbd', '', shortcut));
      item.onclick = () => { file.open = false; apply(); };
      menu.append(item);
    }
    file.addEventListener('keydown', event => {
      if (event.key === 'Escape' && file.open) { file.open = false; file.querySelector('summary').focus(); event.preventDefault(); }
    });
    document.addEventListener('pointerdown', event => { if (file.open && !file.contains(event.target)) file.open = false; });
    document.addEventListener('keyup', event => releaseInput(state, event.code));
    window.addEventListener('blur', () => releaseLocal(state));
    const views = document.getElementById('views');
    views.prepend(file);
    state.notesToggle = actionNode('notes', '');
    state.notesToggle.innerHTML = svg('notes');
    state.notesToggle.title = 'Show Note Pads';
    state.notesToggle.setAttribute('aria-label', 'Note Pads');
    state.notesToggle.onclick = () => toggleNotes(state);
    views.append(state.notesToggle);
    state.notes = makeNotes(state);
    document.getElementById('app-body').append(state.notes);
    state.piano = makePiano(state);
    overlays.append(state.piano);
    const record = actionNode('record', '', 'bp-record');
    record.id = 'record';
    record.innerHTML = svg('record');
    record.title = 'Record (R)';
    record.onclick = () => { void toggleRecord(app); };
    document.getElementById('play').after(record);
    state.recordButton = record;
    render(app);
  }

  function render(app) {
    const state = states.get(app);
    if (!state) return;
    drawNotes(state);
    renderKeys(state);
    renderTransport(app);
  }

  function renderTransport(app) {
    const state = states.get(app);
    if (!state) return;
    const performance = window.BeatLive?.performanceArmed?.(app);
    const active = Boolean(state.record || app.isRecording());
    const label = active ? 'Stop Recording' : performance ? 'Record Live Loops Performance' : 'Record';
    if (state.recordLabel === label) return;
    state.recordLabel = label;
    state.recordButton.setAttribute('aria-pressed', String(active));
    state.recordButton.setAttribute('aria-label', label);
    state.recordButton.title = `${label} (R)`;
  }

  window.BeatProject = {mount, render, renderTransport, key, toggleRecord, stopRecord:endRecord, recordingRegion, noteOn, noteOff, newTrack, setLocalActive};
})();
