(() => {
  'use strict';

  const patternSources = ['User', 'Melodic', 'Experimental', 'Drums', 'Bass', 'Templates', 'Chords'];
  const factory = [
    ['glass-arpeggio', 'Glass Arpeggio', 'Melodic', 2],
    ['night-buoys', 'Night Buoys', 'Melodic', 3],
    ['over-the-water', 'Over the Water', 'Melodic', 4],
    ['broken-transmission', 'Broken Transmission', 'Experimental', 3],
    ['phase-counter', 'Phase Counter', 'Experimental', 4],
    ['relay-ticks', 'Relay Ticks', 'Experimental', 2],
    ['harbour-break', 'Harbour Break', 'Drums', 0],
    ['dockside-shuffle', 'Dockside Shuffle', 'Drums', 1],
    ['ferry-steps', 'Ferry Steps', 'Drums', 2],
    ['room-service', 'Room Service', 'Drums', 3],
    ['tape-machine', 'Tape Machine', 'Drums', 4],
    ['breakwater-sub', 'Breakwater Sub', 'Bass', 1],
    ['slow-current', 'Slow Current', 'Bass', 3],
    ['shoreline-bass', 'Shoreline Bass', 'Bass', 4],
    ['empty-drums', 'Drum Kit', 'Templates', 0],
    ['empty-bass', 'Bass Sequence', 'Templates', 1, 'Bass'],
    ['empty-keys', 'Keys Sequence', 'Templates', 2, 'Melodic'],
    ['after-hours', 'After Hours', 'Chords', 2],
    ['outside-lights', 'Outside Lights', 'Chords', 3],
  ].map(([id, name, source, variant, voices = source]) => ({id, name, source, variant, voices}));

  const sounds = [
    ['pier-percussion', 'Pier Percussion', 'loop', 118, 32, 'Drums', 'Breakbeat', 'Percussive', 'percussion'],
    ['late-ferry', 'Late Ferry Break', 'loop', 112, 32, 'Drums', 'Breakbeat', 'Dark', 'percussion'],
    ['room-shuffle', 'Room Shuffle', 'loop', 104, 32, 'Drums', 'Hip Hop', 'Warm', 'percussion'],
    ['pulley', 'Pulley Rhythm', 'loop', 126, 32, 'Percussion', 'Electronic', 'Percussive', 'percussion'],
    ['night-signal', 'Night Signal', 'loop', 114, 64, 'Synth', 'Electronic', 'Dark', 'texture', 'Amin'],
    ['shoreline-pulse', 'Shoreline Pulse', 'loop', 118, 32, 'Synth', 'Electronic', 'Bright', 'texture', 'Cmaj'],
    ['foghorn-bed', 'Foghorn Bed', 'loop', 96, 32, 'Soundscapes', 'Ambient', 'Dark', 'ambience', 'Dmin'],
    ['harbour-air', 'Harbour Air', 'loop', 118, 64, 'Soundscapes', 'Ambient', 'Warm', 'ambience', 'Amin'],
    ['quay-clack', 'Quay Clack', 'one-shot', 118, 4, 'Percussion', 'Electronic', 'Percussive', 'percussion'],
    ['steel-swell', 'Steel Swell', 'one-shot', 118, 8, 'Soundscapes', 'Ambient', 'Dark', 'ambience', 'Amin'],
    ['dockside-loop', 'Dockside Shuffle', 'pattern', 118, 32, 'Drums', 'Hip Hop', 'Warm', 'dockside-shuffle'],
    ['harbour-loop', 'Harbour Break', 'pattern', 118, 32, 'Drums', 'Breakbeat', 'Percussive', 'harbour-break'],
    ['tape-loop', 'Tape Machine', 'pattern', 115, 32, 'Drums', 'Electronic', 'Dark', 'tape-machine'],
    ['warehouse', 'Warehouse Kit', 'patch', 0, 0, 'Drums', 'Hip Hop', 'Percussive'],
    ['cr-78', 'CR-78 Kit', 'patch', 0, 0, 'Drums', 'Electronic', 'Warm'],
    ['sub', 'Low Tide Sub', 'patch', 0, 0, 'Bass', 'Electronic', 'Dark'],
    ['pulse', 'Pulse Bass', 'patch', 0, 0, 'Bass', 'Electronic', 'Bright'],
    ['glass', 'Glass Pads', 'patch', 0, 0, 'Synth', 'Ambient', 'Bright'],
    ['keys', 'Room Keys', 'patch', 0, 0, 'Keyboard', 'Hip Hop', 'Warm'],
  ].map(([id, name, kind, bpm, length, instrument, genre, descriptor, content, key]) => ({
    id, name, kind, bpm, length, instrument, genre, descriptor, key,
    trackKind: kind === 'pattern' || kind === 'patch' && instrument === 'Drums' ? 'drums' : kind === 'patch' ? 'instrument' : 'audio',
    ...(kind === 'patch' ? {patch:id} : kind === 'pattern' ? {patternId:content, patch:'warehouse'} : {wave:{kind:content}}),
  }));
  const soundById = new Map(sounds.map(item => [item.id, item]));
  const factoryById = new Map(factory.map(item => [item.id, item]));
  const views = [
    ['all', 'All', 'grid'], ['loops', 'Loops & One-Shots', 'wave'], ['patches', 'Instruments', 'keys'],
  ];
  const filters = [
    ['Type', 'kind', [['Pattern Loop', 'pattern'], ['Audio Loop', 'loop'], ['One-Shot', 'one-shot'], ['Patch', 'patch']]],
    ['Instruments', 'instrument', ['Drums', 'Percussion', 'Bass', 'Synth', 'Keyboard', 'Soundscapes']],
    ['Genre', 'genre', ['Breakbeat', 'Electronic', 'Hip Hop', 'Ambient']],
    ['Descriptors', 'descriptor', ['Percussive', 'Warm', 'Dark', 'Bright']],
  ];
  const sortNames = {relevance:'Relevance', name:'Name', tempo:'Tempo'};
  const glyphs = {
    search:'<circle cx="7" cy="7" r="4.4"/><path d="m10.3 10.3 3.8 3.8"/>',
    more:'<path d="M3 8h.4m4.4 0h.4m4.4 0h.4" stroke-width="2.8"/>',
    chevron:'<path d="m6 3 5 5-5 5"/>',
    play:'<path d="m5 3 8 5-8 5z" fill="currentColor" stroke="none"/>',
    stop:'<rect x="4" y="4" width="8" height="8" rx="1" fill="currentColor" stroke="none"/>',
    speaker:'<path d="M2 6h3l3-3v10l-3-3H2zm9-1q4 3 0 6m2-8q6 5 0 10"/>',
    link:'<path d="m6 10 4-4m-5 5-.5.5a2.7 2.7 0 0 1-3.8-3.8l4-4a2.7 2.7 0 0 1 3.8 0m2.5 1 .5-.5a2.7 2.7 0 0 1 3.8 3.8l-4 4a2.7 2.7 0 0 1-3.8 0"/>',
    replace:'<path d="M7 3h6v8H7m2 2h6V7M1 7h9M7 4l3 3-3 3"/>',
    grid:'<path d="M2 2h4v4H2zm8 0h4v4h-4zm0 8h4v4h-4zm-8 0h4v4H2z"/>',
    pattern:'<rect x="1.8" y="1.8" width="12.4" height="12.4" rx="1.4"/><path d="M6 2v12m4-12v12M2 6h12M2 10h12"/>',
    filters:'<path d="M2 4h12M4 8h8m-6 4h4"/>',
    wave:'<path d="M2 6v4m3-7v10m3-12v14m3-10v6m3-4v2"/>',
    keys:'<rect x="1.5" y="3.5" width="13" height="9" rx="1"/><path d="M5 4v8m3-8v8m3-8v8"/>',
    shot:'<path d="m9 1-6 8h5l-1 6 6-8H8z"/>',
    plus:'<path d="M2 8h12M8 2v12"/>',
    x:'<path d="m4 4 8 8m0-8-8 8"/>',
    gear:'<circle cx="8" cy="8" r="2"/><path d="m6 1-.6 2-1.4.8-2-.4-1.6 2.8L4 7.6v.8l-1.6 1.4L4 12.6l2-.4 1.4.8.6 2h3l.6-2 1.4-.8 2 .4 1.6-2.8L15 8.4v-.8l1.6-1.4L15 3.4l-2 .4-1.4-.8-.6-2z" transform="translate(-.5) scale(.91 1)"/>',
  };
  const icon = name => `<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
  const searchField = (label, action) => `<label class="bg-browser-find">${icon('search')}<input type="search" autocomplete="off" spellcheck="false" aria-label="${label}" placeholder="${label}" data-input="${action}"></label>`;
  const toolbarButton = (label, action, content, extra = '') => `<button type="button" class="bg-browser-button ${extra}" aria-label="${label}" title="${label}" data-action="${action}">${content}</button>`;
  const soundDragType = 'application/x-beat-sound';
  const surfaces = new WeakMap();
  let activeApp;

  function button(action, label, className = 'bg-browser-button', text = label) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.dataset.action = action;
    el.textContent = text;
    el.setAttribute('aria-label', label);
    return el;
  }

  function row(action, label, value, group, picked, options = {}) {
    const el = button(action, label, 'bg-browser-row', '');
    el.title = label;
    el.dataset.value = value;
    el.dataset.group = group;
    el.setAttribute('aria-pressed', String(picked));
    if (options.kind) {
      const badge = document.createElement('span');
      badge.className = 'bg-browser-kind';
      badge.dataset.kind = options.kind;
      badge.innerHTML = icon({patch:'keys', pattern:'pattern', loop:'wave', 'one-shot':'shot'}[options.kind]);
      el.append(badge);
    } else if (options.icon) {
      el.insertAdjacentHTML('beforeend', icon(options.icon));
    }
    const caption = document.createElement('span');
    caption.textContent = label;
    el.append(caption);
    if (options.branch) el.insertAdjacentHTML('beforeend', icon('chevron'));
    if (options.preview) el.insertAdjacentHTML('beforeend', '<span class="bg-browser-row-state" hidden></span>');
    return el;
  }

  function empty(text) {
    const el = document.createElement('p');
    el.className = 'bg-browser-empty';
    el.textContent = text;
    return el;
  }

  function promptMarkup(prefix) {
    return `<form class="bg-browser-prompt" data-form="${prefix}" hidden>
      <label for="${prefix}-browser-name" data-part="prompt-label"></label>
      <input id="${prefix}-browser-name" name="name" maxlength="64" required>
      <button class="bg-browser-button" type="submit">Save</button>
      ${toolbarButton('Cancel', 'cancel-prompt', 'Cancel')}
      <output hidden></output>
    </form>`;
  }

  function patternMarkup() {
    return `<div class="bg-browser-searchbar">${searchField('Search Patterns', 'query')}
      <details class="bg-browser-menu"><summary aria-label="Pattern Browser Actions" title="Actions">${icon('more')}</summary>
        <div class="bg-browser-popover">
          ${toolbarButton('Use Project Key', 'project-key', 'Use Project Key')}
          ${toolbarButton('Save Pattern', 'save-pattern', 'Save Pattern')}
          ${toolbarButton('Save Template', 'save-template', 'Save Template')}
          ${toolbarButton('New Folder', 'new-folder', 'New Folder')}
          ${toolbarButton('Delete Folder', 'delete-folder', 'Delete Folder')}
        </div>
      </details>
    </div>
    <div class="bg-pattern-columns" data-part="columns">
      <div role="group" aria-label="Pattern sources" data-part="sources"></div>
      <div role="group" aria-label="User folders" data-part="folders" hidden></div>
      <div role="group" aria-label="Patterns" data-part="results"></div>
    </div>
    ${promptMarkup('pattern')}
    <div class="bg-browser-footer">
      ${toolbarButton('Preview candidate', 'audition', icon('speaker'), 'bg-browser-audition')}
      <span class="bg-browser-target" data-part="target"></span>
      ${toolbarButton('Apply Pattern', 'apply', 'Apply')}
    </div>`;
  }

  function soundMarkup() {
    return `<div class="bg-browser-header"><strong>Browser</strong>
      ${toolbarButton('Link to Selection', 'link', icon('link'))}${toolbarButton('Replace Mode', 'replace', icon('replace'))}
    </div>
    <div class="bg-browser-searchbar">${searchField('Search', 'query')}${toolbarButton('All Filters', 'filter-box', icon('filters'))}</div>
    <div class="bg-sound-main" data-part="main">
      <nav class="bg-sound-nav" aria-label="Browser navigation"><div data-part="views"></div>
        <details class="bg-browser-menu"><summary aria-label="Add Smart Search" title="Add Smart Search">${icon('plus')}</summary>
          <div class="bg-browser-popover">${toolbarButton('Add Smart Search', 'save-search', 'Add Smart Search')}</div>
        </details>
      </nav>
      <div class="bg-sound-results">
        <div class="bg-sound-tags" data-part="tags"></div>
        <div class="bg-sound-types" aria-label="Choose sound types" data-part="types">
          ${toolbarButton('Loops', 'loops', 'Loops')}${toolbarButton('One-Shots', 'one-shots', 'One-Shots')}
        </div>
        <div class="bg-sound-results-list" role="group" aria-label="Sound results" data-part="results"></div>
        ${promptMarkup('sound')}
        <div class="bg-sound-preview" data-part="preview">
          ${toolbarButton('Preview sound', 'audition', icon('play'), 'bg-browser-audition')}
          <div class="bg-sound-wave" data-part="wave" aria-hidden="true"></div>
          <div class="bg-sound-meta" data-part="meta"></div>
        </div>
        <div class="bg-browser-footer">
          <span class="bg-sound-result-count" data-part="count"></span>
          ${toolbarButton('Add to Project', 'apply', 'Add')}
          <details class="bg-browser-menu"><summary aria-label="More Browser options" title="More">${icon('more')}</summary>
            <div class="bg-browser-popover">
              ${toolbarButton('Sort by Relevance', 'sort-relevance', 'Sort by Relevance')}
              ${toolbarButton('Sort by Name', 'sort-name', 'Sort by Name')}
              ${toolbarButton('Sort by Tempo', 'sort-tempo', 'Sort by Tempo')}
              ${toolbarButton('Use Compact Navigation', 'compact', 'Use Compact Navigation')}
              ${toolbarButton('New Track with Sound', 'new-track', 'New Track with Sound')}
              ${toolbarButton('Add Smart Search', 'save-search', 'Add Smart Search')}
            </div>
          </details>
        </div>
      </div>
    </div>
    <div class="bg-browser-popover bg-sound-context" data-part="context" hidden></div>
    <div class="bg-sound-filter-box" data-part="filters" hidden></div>`;
  }

  function initPane(root, markup, dispatch) {
    root.classList.add('bg-browser');
    root.innerHTML = markup;
    const parts = Object.fromEntries(Array.from(root.querySelectorAll('[data-part]'), el => [el.dataset.part, el]));
    const query = root.querySelector('input[data-input="query"]');
    const form = root.querySelector('form');
    root.addEventListener('click', event => {
      const control = event.target.closest('button[data-action]');
      if (!control) return;
      const menu = control.closest('details');
      if (menu) menu.open = false;
      dispatch(control.dataset.action, control.dataset.value, control);
      if (parts.context?.contains(control)) closeContext(parts.context, true);
      if (menu && form.hidden && root.contains(control)) menu.querySelector('summary').focus();
    });
    root.addEventListener('dblclick', event => {
      const control = event.target.closest('[data-action="pick"]');
      if (control) dispatch('apply', control.dataset.value, control);
    });
    query.addEventListener('input', () => dispatch('query', query.value, query));
    root.addEventListener('keydown', event => {
      const target = event.target;
      if (event.key === 'Escape') {
        if (parts.context && !parts.context.hidden) closeContext(parts.context, true);
        else if (!form.hidden) dispatch('cancel-prompt');
        else if (parts.filters && !parts.filters.hidden) dispatch('filter-box');
        else if (root.querySelector('details[open]')) {
          const menu = root.querySelector('details[open]');
          menu.open = false;
          menu.querySelector('summary').focus();
        } else if (target === query && query.value) {
          query.value = '';
          dispatch('query', '');
        } else return;
        event.stopPropagation();
        event.preventDefault();
      } else if (event.key === 'Enter' && target === query) {
        parts.results.querySelector('[data-action="pick"]')?.focus();
        event.preventDefault();
        event.stopPropagation();
      } else if (event.key === 'Enter' && target.dataset.action === 'pick') {
        const activate = parts.context || target.getAttribute('aria-pressed') === 'true';
        dispatch(activate ? (event.metaKey || event.ctrlKey ? 'apply' : 'activate') : 'pick', target.dataset.value, target);
        event.preventDefault();
        event.stopPropagation();
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) && target.dataset.group) {
        const rows = Array.from(root.querySelectorAll('[data-group]')).filter(el => el.dataset.group === target.dataset.group);
        const index = rows.indexOf(target);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
        rows[next]?.focus();
        event.preventDefault();
        event.stopPropagation();
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      dispatch('submit-prompt', form.elements.namedItem('name').value.trim());
    });
    return {root, parts, query, form, control: action => root.querySelector(`button[data-action="${action}"]`)};
  }

  function showPrompt(pane, label, value = '', origin = document.activeElement) {
    pane.promptOrigin = origin.closest('details')?.querySelector('summary') || origin;
    pane.parts['prompt-label'].textContent = label;
    const input = pane.form.elements.namedItem('name');
    input.value = value;
    pane.form.querySelector('output').hidden = true;
    pane.form.hidden = false;
    input.select();
    input.focus();
  }

  function promptError(pane, message) {
    const output = pane.form.querySelector('output');
    output.textContent = message;
    output.hidden = false;
    pane.form.elements.namedItem('name').focus();
  }

  function closePrompt(pane) {
    if (pane.form.hidden) return;
    pane.form.hidden = true;
    if (pane.promptOrigin?.isConnected) pane.promptOrigin.focus();
    else pane.query.focus();
    delete pane.promptOrigin;
  }

  function replaceRows(container, rows) {
    const old = document.activeElement;
    const restore = container.contains(old) ? old.dataset : null;
    const scroll = container.scrollTop;
    container.replaceChildren(...rows);
    container.scrollTop = scroll;
    if (restore) {
      const buttons = Array.from(container.querySelectorAll('button'));
      const same = buttons.find(el => el.dataset.action === restore.action && el.dataset.value === restore.value);
      (same || buttons[0])?.focus({preventScroll:true});
    }
  }

  function getState(app) {
    let state = surfaces.get(app);
    if (state) return state;
    state = {
      app,
      pattern:{source:'Drums', folder:null, query:'', selected:'dockside-shuffle', target:null, saved:new Map(), folders:new Map(), formMode:null},
      sound:{view:'all', query:'', selected:null, linked:true, linkedTrack:null, replace:false, compact:false, sort:'relevance', filterOpen:false,
        tags:new Map(), favorites:new Set(['pier-percussion', 'dockside-loop']), type:'all', searches:new Map(), searchId:null},
    };
    state.pattern.pane = initPane(document.getElementById('pattern-browser'), patternMarkup(), (...args) => patternAction(state, ...args));
    state.pattern.pane.root.classList.add('bg-pattern-browser');
    state.sound.pane = initPane(document.getElementById('sound-browser'), soundMarkup(), (...args) => soundAction(state, ...args));
    state.sound.pane.root.classList.add('bg-sound-browser');
    state.sound.pane.root.addEventListener('dragstart', event => {
      const id = event.target.closest('[data-action="pick"]')?.dataset.value;
      if (!id) return;
      event.dataTransfer.setData(soundDragType, id);
      event.dataTransfer.effectAllowed = 'copy';
    });
    const {root, parts} = state.sound.pane;
    root.addEventListener('contextmenu', event => {
      const control = event.target.closest('[data-action="pick"]');
      if (!control) return;
      event.preventDefault();
      soundContext(state, control, event.clientX, event.clientY);
    });
    root.addEventListener('keydown', event => {
      const control = event.target.closest('[data-action="pick"]');
      if (!control || (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10'))) return;
      event.preventDefault();
      const rect = control.getBoundingClientRect();
      soundContext(state, control, rect.left + 6, rect.bottom);
    });
    document.addEventListener('pointerdown', event => {
      if (parts.context.hidden || parts.context.contains(event.target)) return;
      closeContext(parts.context, false);
    });
    surfaces.set(app, state);
    return state;
  }

  function template(pattern) {
    for (const row of pattern.rows) for (const step of row.steps) step.on = false;
    return pattern;
  }

  function findPattern(id, app = activeApp) {
    const saved = app && surfaces.get(app)?.pattern.saved.get(id);
    if (saved) return structuredClone(saved.pattern);
    const entry = factoryById.get(id);
    if (!entry || !app) return undefined;
    const pattern = app.makePattern(entry.name, entry.variant);
    if (entry.voices === 'Melodic' || entry.voices === 'Bass' || entry.voices === 'Chords') {
      const notes = entry.voices === 'Bass' ? [45, 48, 52] : entry.voices === 'Chords' ? [57, 60, 64, 67] : [69, 72, 76, 79];
      pattern.rows = notes.map((note, index) => ({
        ...pattern.rows[index], id:`note-${note}`, name:noteName(note), voice:'note', note,
        steps:pattern.rows[index].steps.map((step, n) => ({...step, on:(n + (entry.voices === 'Chords' ? 0 : index * 3) + entry.variant) % (entry.voices === 'Chords' ? 8 : 5 + index) === 0, gate:80})),
      }));
    }
    return entry.source === 'Templates' ? template(pattern) : pattern;
  }

  function noteName(note) {
    return `${['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][note % 12]}${Math.floor(note / 12) - 1}`;
  }

  function transposePattern(pattern, key) {
    const tonic = {Amin:9, Cmaj:0, Dmin:2, Gmaj:7};
    const shift = (tonic[key] - tonic[pattern.key || 'Amin'] + 18) % 12 - 6;
    for (const row of pattern.rows) {
      if (row.voice !== 'note') continue;
      row.note = Math.max(0, Math.min(127, row.note + shift));
      row.name = noteName(row.note);
    }
    pattern.key = key;
    return pattern;
  }

  function patternItems(model) {
    const terms = words(model.query);
    const all = [...factory, ...model.saved.values()];
    return all.filter(item => terms.length ? matches(terms, item.name) : item.source === model.source && (model.source !== 'User' || item.folder === model.folder));
  }

  function optionsForFolder(model) {
    return [...model.folders].filter(([, folder]) => folder.parent === model.userKind);
  }

  function selectedPattern(model, id = model.selected) {
    return patternItems(model).find(item => item.id === id);
  }

  function showPattern(state) {
    const {app, pattern:model} = state;
    const {pane} = model;
    pane.root.hidden = !app.ui.patternBrowser;
    if (pane.root.hidden) {
      if (app.audio.preview?.kind === 'candidate') app.audio.stopPreview();
      closePrompt(pane);
      return;
    }
    const target = app.region();
    pane.playingId = undefined;
    const targetId = target?.kind === 'pattern' ? target.id : null;
    if (targetId !== model.target) {
      if (model.target && app.audio.preview?.kind === 'candidate') app.audio.stopPreview();
      model.target = targetId;
      if (model.formMode === 'save-pattern' || model.formMode === 'save-template') closePrompt(pane);
    }
    const searching = Boolean(model.query.trim());
    pane.parts.columns.classList.toggle('bg-pattern-nested', model.source === 'User' && !searching);
    pane.parts.folders.hidden = model.source !== 'User' || searching;
    replaceRows(pane.parts.sources, patternSources.map(source => row('source', source, source, 'pattern-source', !searching && model.source === source, {branch:true})));
    if (!pane.parts.folders.hidden) {
      replaceRows(pane.parts.folders, [
        row('folder', 'Patterns', 'patterns', 'pattern-folder', model.folder === 'patterns', {branch:true}),
        row('folder', 'Templates', 'templates', 'pattern-folder', model.folder === 'templates', {branch:true}),
        ...optionsForFolder(model).map(([id, folder]) => row('folder', folder.name, id, 'pattern-folder', model.folder === id, {branch:true})),
      ]);
    }
    const items = patternItems(model);
    if (!items.some(entry => entry.id === model.selected)) model.selected = null;
    replaceRows(pane.parts.results, items.length ? items.map(item => row('pick', item.name, item.id, 'pattern-result', model.selected === item.id, {preview:true})) : [empty(searching ? 'No matching patterns.' : 'No saved patterns here.')]);
    updatePatternChoice(state, items.find(item => item.id === model.selected));
    const scope = pane.parts.target;
    scope.textContent = targetId ? target.name : 'Select a pattern region';
    scope.title = targetId ? `Replace pattern in ${target.name}` : scope.textContent;
    pane.control('save-pattern').disabled = !targetId;
    pane.control('save-template').disabled = !targetId;
    pane.control('new-folder').disabled = model.source !== 'User' || searching;
    pane.control('delete-folder').disabled = !model.folders.has(model.folder) || searching;
  }

  function updatePatternChoice({app, pattern:model}, picked) {
    const {pane} = model;
    paintChoice(pane, model.selected);
    pane.control('apply').disabled = !picked || !model.target;
    pane.control('audition').disabled = !picked || picked.source === 'Templates' || picked.template === true;
    const transpose = pane.control('project-key');
    transpose.disabled = !model.target || !picked || !(
      ['Melodic', 'Bass', 'Chords'].includes(picked.voices) || picked.pattern?.rows.some(row => row.voice === 'note')
    );
    paintAudition(pane, app.audio.preview, 'candidate', model.selected);
  }

  function patternAction(state, action, value, control) {
    const {app, pattern:model} = state;
    const {pane} = model;
    const stop = () => { if (app.audio.preview?.kind === 'candidate') app.audio.stopPreview(); };
    if (action === 'query') {
      model.query = value;
    } else if (action === 'source') {
      model.source = value;
      model.query = pane.query.value = '';
      model.folder = value === 'User' ? 'patterns' : null;
      model.userKind = 'patterns';
    } else if (action === 'folder') {
      model.folder = value;
      model.userKind = model.folders.get(value)?.parent || value;
    } else if (action === 'pick') {
      model.selected = value;
      updatePatternChoice(state, selectedPattern(model));
      return;
    } else if (action === 'audition') {
      const item = selectedPattern(model);
      if (item && item.source !== 'Templates' && !item.template) app.audio.togglePreview('candidate', item.id);
      return;
    } else if (action === 'apply' || action === 'activate' || action === 'project-key') {
      const item = selectedPattern(model, value || model.selected);
      const target = app.region();
      if (!item || target?.kind !== 'pattern' || target.id !== model.target) return;
      stop();
      const pattern = findPattern(item.id, app);
      app.replacePattern(model.target, action === 'project-key' ? transposePattern(pattern, app.project.key) : pattern);
      return;
    } else if (action === 'save-pattern' || action === 'save-template' || action === 'new-folder' || action === 'delete-folder') {
      model.formMode = action;
      const folder = model.folders.get(model.folder);
      const initial = action === 'new-folder' ? '' : action === 'delete-folder' ? folder.name : app.region().pattern.name;
      const label = action === 'new-folder' ? 'New Folder Name' : action === 'delete-folder' ? 'Type the folder name to delete it' : action === 'save-template' ? 'Template Name' : 'Pattern Name';
      pane.form.querySelector('[type="submit"]').textContent = action === 'delete-folder' ? 'Delete' : 'Save';
      showPrompt(pane, label, initial, control);
      return;
    } else if (action === 'cancel-prompt') {
      closePrompt(pane);
      return;
    } else if (action === 'submit-prompt') {
      if (!value) return promptError(pane, 'Enter a name.');
      if (model.formMode === 'delete-folder') {
        const folder = model.folders.get(model.folder);
        if (value !== folder.name) return promptError(pane, 'The folder name does not match.');
        for (const [id, item] of model.saved) if (item.folder === model.folder) model.saved.delete(id);
        model.folders.delete(model.folder);
        model.folder = model.userKind;
      } else if (model.formMode === 'new-folder') {
        if (optionsForFolder(model).some(([, folder]) => folder.name.toLowerCase() === value.toLowerCase())) return promptError(pane, 'A folder with that name already exists.');
        const id = app.id('pattern-folder');
        model.folders.set(id, {name:value, parent:model.userKind});
        model.folder = id;
      } else {
        const target = app.region();
        if (target?.id !== model.target || target?.kind !== 'pattern') return closePrompt(pane);
        const saveTemplate = model.formMode === 'save-template';
        const kind = saveTemplate ? 'templates' : 'patterns';
        const folder = model.source === 'User' && model.userKind === kind ? model.folder : kind;
        if ([...model.saved.values()].some(item => item.folder === folder && item.name.toLowerCase() === value.toLowerCase())) return promptError(pane, 'An item with that name already exists in this folder.');
        const pattern = structuredClone(target.pattern);
        pattern.name = value;
        const id = app.id('saved-pattern');
        model.saved.set(id, {id, name:value, source:'User', folder, template:saveTemplate, pattern:saveTemplate ? template(pattern) : pattern});
        model.source = 'User';
        model.userKind = kind;
        model.folder = folder;
        model.selected = id;
      }
      model.query = pane.query.value = '';
      closePrompt(pane);
    }
    if (!selectedPattern(model, app.audio.preview?.id)) stop();
    showPattern(state);
  }

  const words = text => text.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = (terms, ...pieces) => {
    if (!terms.length) return true;
    const content = pieces.join(' ').toLowerCase();
    return terms.every(term => content.includes(term));
  };

  function soundItems(app, model) {
    const terms = words(model.query);
    const result = sounds.filter(item => {
      if (model.view === 'patches' && item.kind !== 'patch') return false;
      if (model.view === 'loops' && (item.kind === 'patch' || (model.type !== 'all' && (model.type === 'one-shot') !== (item.kind === 'one-shot')))) return false;
      if (!matches(terms, item.name, item.instrument, item.genre, item.descriptor, item.kind)) return false;
      for (const {field, value} of model.tags.values()) {
        if (field === 'favorite' ? !model.favorites.has(item.id) : item[field] !== value) return false;
      }
      return true;
    });
    if (model.sort === 'name') result.sort((a,b) => a.name.localeCompare(b.name));
    else if (model.sort === 'tempo') result.sort((a,b) => (a.bpm || Infinity) - (b.bpm || Infinity) || a.name.localeCompare(b.name));
    else if (model.linked && model.view === 'patches' && app.track()?.patch) {
      const applied = app.track().patch;
      const index = result.findIndex(item => item.id === applied);
      if (index > 0) result.unshift(result.splice(index, 1)[0]);
    }
    return result;
  }

  function fillSoundViews(model) {
    const {pane} = model;
    const content = views.map(([id, label, glyph]) => row('view', label, id, 'sound-view', model.view === id && !model.searchId, {icon:glyph}));
    if (model.searches.size) {
      const group = document.createElement('div');
      group.className = 'bg-sound-nav-title';
      group.textContent = 'Smart Searches';
      content.push(group);
      for (const [id, search] of model.searches) content.push(row('recall-search', search.name, id, 'sound-view', model.searchId === id, {icon:'gear'}));
    }
    replaceRows(pane.parts.views, content);
  }

  function fillSoundFilters(model) {
    const {pane} = model;
    const groups = [];
    const add = (parent, field, label, value) => {
      const id = `${field}:${value}`;
      const el = button('filter', label);
      el.dataset.value = id;
      el.setAttribute('aria-pressed', String(model.tags.has(id)));
      parent.append(el);
    };
    const header = document.createElement('div');
    header.innerHTML = `<strong>All Filters</strong>${toolbarButton('Close All Filters', 'filter-box', icon('x'))}`;
    groups.push(header);
    const quick = document.createElement('div');
    add(quick, 'favorite', 'Favorites', 'true');
    groups.push(quick);
    for (const [heading, field, values] of filters) {
      const group = document.createElement('div');
      const label = document.createElement('b');
      label.textContent = heading;
      group.append(label);
      for (const entry of values) {
        const [name, value] = typeof entry === 'string' ? [entry, entry] : entry;
        add(group, field, name, value);
      }
      groups.push(group);
    }
    replaceRows(pane.parts.filters, groups);
  }

  function renderSoundResult(item, model) {
    const entry = document.createElement('div');
    entry.className = 'bg-sound-entry';
    const pick = row('pick', item.name, item.id, 'sound-result', model.selected === item.id, {kind:item.kind, preview:true});
    pick.draggable = true;
    const favorite = model.favorites.has(item.id);
    const heart = button('favorite', `Favorite ${item.name}`, 'bg-sound-heart', favorite ? '♥' : '♡');
    heart.dataset.value = item.id;
    heart.setAttribute('aria-pressed', String(favorite));
    entry.append(pick, heart);
    return entry;
  }

  function soundMeta(item) {
    if (!item) return 'Select a sound';
    if (item.kind === 'patch') return `${item.instrument} · Instrument Patch`;
    if (item.kind === 'one-shot') return `${item.instrument} · One-Shot${item.key ? ` · ${item.key}` : ''}`;
    return `${item.bpm} bpm · ${item.length / 16} Bars${item.key ? ` · ${item.key}` : ''}`;
  }

  function renderWave(target, item, app) {
    if (target.dataset.for === item?.id) return;
    target.dataset.for = item?.id || '';
    target.innerHTML = '';
    delete target.dataset.kind;
    if (!item) return;
    target.dataset.kind = item.kind;
    const pattern = item.patternId && findPattern(item.patternId, app);
    const peaks = item.wave?.peaks || (pattern && Array.from({length:pattern.length}, (_, i) => {
      let max = 0;
      for (const row of pattern.rows) if (row.steps[i]?.on) max = Math.max(max, row.steps[i].velocity / 127);
      return max;
    }));
    if (!peaks) return;
    const segments = peaks.map((peak, index) => `M${index + .5} ${10 - peak * 9}v${Math.max(1, peak * 18)}`).join('');
    target.innerHTML = `<svg viewBox="0 0 ${peaks.length} 20" preserveAspectRatio="none"><path d="${segments}" stroke="currentColor" stroke-width=".8"/><path class="bg-sound-playmark" d="M0 0v20" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function showSound(state) {
    const {app, sound:model} = state;
    const {pane} = model;
    pane.root.hidden = !app.ui.browser;
    if (pane.root.hidden) {
      if (app.audio.preview?.kind === 'sound') app.audio.stopPreview();
      closePrompt(pane);
      model.filterOpen = false;
      return;
    }
    const track = app.track();
    if (model.linked && model.linkedTrack !== track?.id) {
      model.linkedTrack = track?.id;
      if (track?.kind === 'instrument' || track?.kind === 'drums') model.view = 'patches';
      else if (track?.kind === 'audio') model.view = 'loops';
      for (const tag of model.tags.values()) if (tag.field === 'kind') model.tags.delete(tag.id);
      model.searchId = null;
    }
    pane.parts.main.classList.toggle('bg-browser-compact', model.compact);
    pane.control('link').setAttribute('aria-pressed', String(model.linked));
    pane.control('replace').setAttribute('aria-pressed', String(model.replace));
    const filterButton = pane.control('filter-box');
    filterButton.setAttribute('aria-expanded', String(model.filterOpen));
    filterButton.setAttribute('aria-pressed', String(model.filterOpen));
    pane.parts.filters.hidden = !model.filterOpen;
    if (model.filterOpen) fillSoundFilters(model);
    fillSoundViews(model);
    replaceRows(pane.parts.tags, [...model.tags.values()].map(({id, label}) => {
      const el = button('filter', `Remove ${label} filter`, 'bg-browser-button', `${label} ×`);
      el.dataset.value = id;
      return el;
    }));
    pane.parts.types.hidden = model.view !== 'loops';
    pane.control('loops').setAttribute('aria-pressed', String(model.type !== 'one-shot'));
    pane.control('one-shots').setAttribute('aria-pressed', String(model.type !== 'loops'));
    pane.control('compact').textContent = model.compact ? 'Use Sidebar Navigation' : 'Use Compact Navigation';
    const items = soundItems(app, model);
    const picked = items.find(item => item.id === model.selected);
    if (!picked) model.selected = null;
    pane.playingId = undefined;
    replaceRows(pane.parts.results, items.length ? items.map(item => renderSoundResult(item, model)) : [empty('No matching sounds.')]);
    pane.parts.count.innerHTML = `<b>${sortNames[model.sort]}</b>${items.length} ${items.length === 1 ? 'Item' : 'Items'}`;
    updateSoundChoice(state, picked);
  }

  function updateSoundChoice({app, sound:model}, picked) {
    const {pane} = model;
    paintChoice(pane, model.selected);
    pane.parts.meta.textContent = soundMeta(picked);
    renderWave(pane.parts.wave, picked && findSound(picked.id), app);
    pane.control('audition').disabled = !picked;
    const apply = pane.control('apply');
    const patch = picked?.kind === 'patch';
    const compatible = picked && acceptsSound(app.track(), picked);
    const label = compatible ? (patch ? 'Load Patch' : 'Place at Playhead') : 'Add to New Track';
    apply.disabled = !picked;
    apply.textContent = picked && !compatible ? 'New Track' : patch ? 'Load' : 'Add';
    apply.setAttribute('aria-label', label);
    apply.title = compatible ? `${label} · ${app.track().name}` : label;
    const newTrack = pane.control('new-track');
    newTrack.disabled = !picked;
    newTrack.textContent = patch ? 'New Track with Patch' : 'New Track with Sound';
    newTrack.setAttribute('aria-label', newTrack.textContent);
    paintSoundAudition(app, pane, model.selected);
  }

  function paintChoice(pane, selected) {
    for (const row of pane.parts.results.querySelectorAll('[data-action="pick"]')) {
      row.setAttribute('aria-pressed', String(row.dataset.value === selected));
    }
  }

  function soundContext(state, control, x, y) {
    const {app, sound:model} = state;
    const {pane} = model;
    const item = soundById.get(control.dataset.value);
    const menu = pane.parts.context;
    model.selected = item.id;
    updateSoundChoice(state, item);
    const patch = item.kind === 'patch';
    const type = patch ? 'Patch' : item.kind === 'one-shot' ? 'One-Shot' : 'Loop';
    const actions = [
      ['new-track', `New Track with ${type}`],
      ['apply', patch ? 'Replace Patch' : `Place ${type} at Playhead`],
      ['similar', 'Find Similar'],
      ['favorite', model.favorites.has(item.id) ? 'Remove from Favorites' : 'Add to Favorites'],
    ];
    const nodes = actions.map(([action, label]) => {
      const el = button(action, label);
      el.dataset.value = item.id;
      if (action === 'apply') el.disabled = !acceptsSound(app.track(), item);
      return el;
    });
    menu.replaceChildren(...nodes);
    menu.dataset.returnTo = item.id;
    menu.hidden = false;
    const rect = pane.root.getBoundingClientRect();
    menu.style.left = `${Math.max(0, Math.min(x - rect.left, rect.width - menu.offsetWidth))}px`;
    menu.style.top = `${Math.max(0, Math.min(y - rect.top, rect.height - menu.offsetHeight))}px`;
    nodes[0].focus();
  }

  function closeContext(menu, restoreFocus) {
    menu.hidden = true;
    if (restoreFocus) menu.closest('.bg-browser').querySelector(`[data-action="pick"][data-value="${menu.dataset.returnTo}"]`)?.focus();
  }

  function selectFilter(model, id, label) {
    if (model.tags.delete(id)) return;
    const [field, value] = id.split(':');
    for (const tag of model.tags.values()) if (tag.field === field) model.tags.delete(tag.id);
    if (field === 'kind') {
      model.view = value === 'patch' ? 'patches' : 'loops';
      model.type = 'all';
    }
    model.tags.set(id, {id, field, value, label});
  }

  function soundAction(state, action, value, control) {
    const {app, sound:model} = state;
    const {pane} = model;
    if (action === 'query') model.query = value;
    else if (action === 'view') {
      model.view = value;
      model.type = 'all';
      for (const tag of model.tags.values()) if (tag.field === 'kind') model.tags.delete(tag.id);
    } else if (action === 'link') {
      model.linked = !model.linked;
      if (model.linked) model.linkedTrack = null;
    } else if (action === 'replace') model.replace = !model.replace;
    else if (action === 'compact') model.compact = !model.compact;
    else if (action === 'filter-box') {
      model.filterOpen = !model.filterOpen;
      showSound(state);
      if (model.filterOpen) pane.parts.filters.querySelector('button').focus();
      else pane.control('filter-box').focus();
      return;
    } else if (action === 'filter') selectFilter(model, value, control.textContent);
    else if (action === 'loops' || action === 'one-shots') {
      const next = action === 'loops' ? 'loops' : 'one-shot';
      model.type = next === model.type ? 'all' : next;
      for (const tag of model.tags.values()) if (tag.field === 'kind') model.tags.delete(tag.id);
    } else if (action.startsWith('sort-')) model.sort = action.slice(5);
    else if (action === 'pick') {
      model.selected = value;
      const picked = soundById.get(value);
      updateSoundChoice(state, picked);
      if (model.replace && picked.kind === 'patch' && acceptsSound(app.track(), picked)) applySound(app, value);
      return;
    } else if (action === 'favorite') {
      if (!model.favorites.delete(value)) model.favorites.add(value);
    } else if (action === 'similar') {
      const picked = soundById.get(value);
      model.query = pane.query.value = '';
      model.searchId = null;
      model.tags.clear();
      selectFilter(model, `instrument:${picked.instrument}`, picked.instrument);
    } else if (action === 'audition') {
      if (model.selected) app.audio.togglePreview('sound', model.selected);
      return;
    } else if (action === 'apply' || action === 'activate' || action === 'new-track') {
      const id = value || model.selected;
      const item = soundById.get(id);
      if (!item) return;
      const newTrack = action === 'new-track' || action === 'activate' && item.kind === 'patch' || !acceptsSound(app.track(), item);
      applySound(app, id, {newTrack});
      return;
    } else if (action === 'save-search') {
      pane.form.querySelector('[type="submit"]').textContent = 'Save';
      showPrompt(pane, 'Smart Search Name', model.query, control);
      return;
    } else if (action === 'cancel-prompt') {
      closePrompt(pane);
      return;
    } else if (action === 'submit-prompt') {
      if (!value) return promptError(pane, 'Enter a name.');
      if ([...model.searches.values()].some(search => search.name.toLowerCase() === value.toLowerCase())) return promptError(pane, 'A Smart Search with that name already exists.');
      const id = app.id('sound-search');
      model.searches.set(id, {name:value, view:model.view, type:model.type, query:model.query, tags:new Map(model.tags)});
      model.searchId = id;
      closePrompt(pane);
    } else if (action === 'recall-search') {
      const search = model.searches.get(value);
      model.view = search.view;
      model.type = search.type;
      model.query = pane.query.value = search.query;
      model.tags = new Map(search.tags);
      model.searchId = value;
    }
    if (['query', 'view', 'filter', 'loops', 'one-shots'].includes(action)) model.searchId = null;
    if (app.audio.preview?.kind === 'sound' && !soundItems(app, model).some(item => item.id === app.audio.preview.id)) app.audio.stopPreview();
    showSound(state);
  }

  function makeLocalWave(item) {
    const sampleRate = 16000;
    const stepTime = 60 / item.bpm / 4;
    const frames = Math.ceil(sampleRate * item.length * stepTime);
    const pcm = new Float32Array(frames);
    const peaks = new Array(96).fill(0);
    const notes = item.key === 'Cmaj' ? [130.81, 164.81, 196, 220] : item.key === 'Dmin' ? [146.83, 174.61, 220, 261.63] : [110, 130.81, 164.81, 196];
    const seed = [...item.id].reduce((acc, char) => Math.imul(acc, 31) + char.charCodeAt(0), 0);
    let random = seed;
    let previous = 0;
    const timbre = 1 + (seed >>> 0) % 5;
    const tau = 2 * Math.PI;
    for (let frame = 0; frame < frames; frame++) {
      random = (Math.imul(random, 1664525) + 1013904223) | 0;
      const raw = random / 2147483648;
      const noise = raw - previous;
      previous = raw;
      const seconds = frame / sampleRate;
      const step = Math.floor(seconds / stepTime);
      const elapsed = seconds - step * stepTime;
      const beat = step % 16;
      const fade = Math.min(1, frame / 44, (frames - frame) / 180);
      const attack = Math.min(1, elapsed * 650);
      let wave;
      if (item.wave.kind === 'percussion') {
        const kick = beat === 0 || beat === 8 || (beat === 6 + timbre && beat !== 8);
        const snare = beat === 4 || beat === 12;
        wave = kick ? .58 * Math.sin(tau * (51 * elapsed + .66 * (1 - Math.exp(-elapsed * 83)))) * Math.exp(-elapsed * 21) : 0;
        if (snare || item.kind === 'one-shot' && step === 0) wave += (.21 * noise + .13 * Math.sin(tau * (140 + 25 * timbre) * elapsed)) * Math.exp(-elapsed * 46);
        if (item.kind !== 'one-shot' && beat % 2 === 0) wave += .12 * noise * Math.exp(-elapsed * (78 + timbre * 7));
      } else if (item.wave.kind === 'texture') {
        const pitch = notes[Math.floor((beat + timbre) / 2) % notes.length];
        wave = (.28 * Math.sin(tau * pitch * elapsed) + .11 * Math.sin(tau * pitch * 2.007 * elapsed)) * Math.exp(-elapsed * (11 + timbre)) * (beat % 4 === 3 ? .4 : 1);
      } else {
        const swell = Math.sin(Math.PI * frame / frames) * .75 + .25;
        wave = (.16 * Math.sin(tau * notes[0] * .5 * seconds) + .1 * Math.sin(tau * notes[2] * .5 * seconds + .5 * Math.sin(seconds * 2)) + .018 * raw) * swell;
      }
      const amplitude = wave * fade * (item.wave.kind === 'ambience' ? 1 : attack);
      pcm[frame] = amplitude;
      const bin = Math.floor(frame * peaks.length / frames);
      peaks[bin] = Math.max(peaks[bin], Math.abs(amplitude));
    }
    const max = Math.max(...peaks) || 1;
    return {...item.wave, pcm, sampleRate, peaks:peaks.map(value => Math.round(value / max * 100) / 100)};
  }

  function findSound(id) {
    const item = soundById.get(id);
    if (item?.wave && !item.wave.pcm) item.wave = makeLocalWave(item);
    return item;
  }

  function acceptsSound(track, item) {
    return track && (track.kind === item.trackKind || item.kind === 'pattern' && track.kind === 'instrument');
  }

  function applySound(app, id, destination) {
    const item = findSound(id);
    if (!item) return;
    const trackId = destination?.trackId ?? app.track()?.id;
    const create = destination?.newTrack;
    const track = create ? {
      id:app.id('track'), name:item.name, kind:item.trackKind, patch:item.patch || (item.kind === 'pattern' ? 'warehouse' : ''),
      color:{drums:'#a860da', instrument:'#42a868', audio:'#42a5b5'}[item.trackKind],
      volume:.75, pan:0, mute:false, solo:false,
    } : app.project.tracks.find(entry => entry.id === trackId);
    if (!acceptsSound(track, item)) {
      const type = {audio:'an audio track', instrument:'a software instrument track', drums:item.kind === 'pattern' ? 'a software instrument track' : 'a drum kit track'}[item.trackKind];
      app.status(`Drop ${item.name} on ${type}.`);
      return;
    }
    if (app.audio.preview?.kind === 'sound') app.audio.stopPreview();
    const patch = item.kind === 'patch';
    if (patch && !create && track.patch === item.patch) return;
    const start = Math.max(0, Math.floor(destination?.start ?? app.audio.songPosition()));
    const region = patch ? null : app.newRegion(item.kind === 'pattern' ? 'pattern' : 'audio', track.id, start);
    if (region) {
      region.name = item.name;
      region.length = item.length;
      if (item.kind === 'pattern') region.pattern = findPattern(item.patternId, app);
      else region.wave = item.wave;
    }
    app.edit(patch ? 'Load Patch' : 'Add Sound', project => {
      if (create) {
        project.tracks.push(track);
        app.ui.track = track.id;
        app.ui.region = null;
      }
      if (patch) track.patch = item.patch;
      else {
        project.regions.push(region);
        project.bars = Math.max(project.bars, Math.ceil((start + region.length) / 16));
        app.ui.track = track.id;
        app.ui.region = region.id;
      }
      if ((create || region) && app.ui.lower === 'step' && region?.kind !== 'pattern') app.ui.lower = null;
    });
    app.status(`${item.name} ${patch ? 'loaded on' : 'added to'} ${track.name}.`);
  }

  function paintAudition(pane, preview, kind, selected) {
    const active = preview?.kind === kind ? preview.id : null;
    const playing = Boolean(active && active === selected);
    const button = pane.control('audition');
    const label = `${playing ? 'Stop' : 'Preview'} ${kind === 'candidate' ? 'candidate' : 'sound'}`;
    if (button.getAttribute('aria-label') !== label) {
      button.setAttribute('aria-label', label);
      button.title = label;
      button.innerHTML = icon(playing ? 'stop' : kind === 'candidate' ? 'speaker' : 'play');
      button.setAttribute('aria-pressed', String(playing));
    }
    if (pane.playingId !== active) {
      pane.playingId = active;
      for (const row of pane.parts.results.querySelectorAll('[data-action="pick"]')) {
        const marker = row.querySelector('.bg-browser-row-state');
        const current = row.dataset.value === active;
        marker.hidden = !current;
        if (current && !marker.firstChild) marker.innerHTML = icon('speaker');
        if (current) row.setAttribute('aria-description', 'Now previewing');
        else row.removeAttribute('aria-description');
      }
    }
  }

  function paintSoundAudition(app, pane, selected) {
    paintAudition(pane, app.audio.preview, 'sound', selected);
    const wave = pane.parts.wave;
    const svg = wave.firstElementChild;
    const playing = pane.playingId && pane.playingId === selected && svg;
    if (wave.hasAttribute('data-playing') !== Boolean(playing)) wave.toggleAttribute('data-playing', Boolean(playing));
    if (playing) {
      const length = soundById.get(selected).length;
      const position = Math.max(0, Math.min(length, app.audio.previewPosition()));
      svg.querySelector('.bg-sound-playmark').setAttribute('transform', `translate(${position / length * svg.viewBox.baseVal.width} 0)`);
    }
  }

  window.BeatBrowser = {
    render(app) { activeApp = app; showSound(getState(app)); },
    renderPattern(app) { activeApp = app; showPattern(getState(app)); },
    frame(app) {
      const state = surfaces.get(app);
      if (!state) return;
      if (app.ui.browser) paintSoundAudition(app, state.sound.pane, state.sound.selected);
      if (app.ui.patternBrowser && app.ui.lower === 'step') paintAudition(state.pattern.pane, app.audio.preview, 'candidate', state.pattern.selected);
    },
    catalog:factory,
    findPattern,
    findSound,
    applySound,
  };
})();
