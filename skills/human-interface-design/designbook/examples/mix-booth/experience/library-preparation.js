(() => {
  'use strict';
  const MB = window.MixBooth;
  const mime = 'application/x-mix-booth-track';
  const fields = [
    ['title', 'Title', 235], ['artist', 'Artist', 170], ['bpm', 'BPM', 62],
    ['key', 'Key', 55], ['rating', 'Rating', 70], ['duration', 'Time', 53], ['genre', 'Genre', 113],
    ['release', 'Release', 154], ['label', 'Label', 128], ['comment', 'Comment', 185]
  ];
  const historyFields = [['startedAt', 'Start-Time', 106], ['seconds', 'Duration', 66], ['deck', 'Deck', 51]];
  const facets = [['artist', 'Artists'], ['release', 'Releases'], ['label', 'Labels'], ['genre', 'Genres']];
  const editFields = fields.filter(([key]) => key !== 'duration');
  const glyphs = {
    collection: '<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="1.3"/><path d="M5.3 4.8a4 4 0 0 1 3.4-.8M10.7 11.2a4 4 0 0 1-3.4.8"/>',
    folder: '<path d="M1.5 4h5l1.5 1.5h6.5v7H1.5z"/>',
    tracks: '<path d="M2.5 4h11m-11 4h11m-11 4h11"/>',
    playlist: '<path d="M1.5 4h9m-9 3h9m-9 3h5m7-5v7m0-7 2 1"/><ellipse cx="11.3" cy="12.3" rx="2.2" ry="1.2"/>',
    smart: '<circle cx="8" cy="8" r="4"/><circle cx="8" cy="8" r="1.4"/><path d="M8 1.7v2.2m4.5-.3-1.5 1.5m3.3 2.9h-2.2m.4 4.5L11 11m-3 3.3v-2.2m-4.5.4L5 11m-3.3-3h2.2m-.4-4.5L5 5"/>',
    preparation: '<path d="m8 2.2 5.8 5.8L8 13.8 2.2 8z"/>',
    history: '<circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.6 1.7"/>',
    explorer: '<path d="M2 3h12v8H2zM0 13h16"/>',
    headphones: '<path d="M2.5 9V7a5.5 5.5 0 0 1 11 0v2M2.5 8h3v5h-3zM10.5 8h3v5h-3z"/>',
    record: '<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2" fill="currentColor"/>',
    search: '<circle cx="6.5" cy="6.5" r="4.2"/><path d="m9.7 9.7 4.4 4.4"/>',
    plus: '<path d="M8 3v10M3 8h10"/>',
    close: '<path d="m4 4 8 8m0-8-8 8"/>'
  };
  const icon = name => `<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.15">${glyphs[name]}</svg>`;
  const time = seconds => {
    const total = Math.floor(Math.max(0, seconds || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  };
  const clock = new Intl.DateTimeFormat(undefined, {hour: '2-digit', minute: '2-digit', second: '2-digit'});
  const collator = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
  const playlistSource = id => `p:${id}`;
  const safeHue = value => Number.isFinite(Number(value)) ? Number(value) : 197;
  const numericRules = new Set(['bpm', 'rating', 'duration']);
  const ruleFields = fields.filter(([key]) => key !== 'duration').concat([['duration', 'Time (seconds)']]);
  const textOps = [['contains', 'contains'], ['is', 'is'], ['is-not', 'is not'], ['starts', 'starts with']];
  const numberOps = [['eq', 'is'], ['at-least', 'is at least'], ['at-most', 'is at most']];
  const operators = field => field === 'bpm' ? [...numberOps, ['around', 'is around (±1 BPM)']] : numericRules.has(field) ? numberOps : textOps;
  const normalized = value => String(value ?? '').trim().normalize('NFC').toLocaleLowerCase();

  function ruleMatches(track, {field, operator, value}) {
    if (numericRules.has(field)) {
      const actual = track[field] ?? (field === 'rating' ? 0 : NaN);
      if (operator === 'eq') return actual === value;
      if (operator === 'around') return Math.abs(actual - value) <= 1;
      if (operator === 'at-least') return actual >= value;
      return operator === 'at-most' && actual <= value;
    }
    const actual = normalized(track[field]);
    const expected = normalized(value);
    if (operator === 'contains') return actual.includes(expected);
    if (operator === 'starts') return actual.startsWith(expected);
    if (operator === 'is') return actual === expected;
    return operator === 'is-not' && actual !== expected;
  }

  function smartMatches(track, smart) {
    return smart.match === 'any'
      ? smart.rules.some(rule => ruleMatches(track, rule))
      : smart.rules.every(rule => ruleMatches(track, rule));
  }

  function download(name, data, type) {
    const href = URL.createObjectURL(new Blob([data], {type}));
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
  }

  MB.mountBrowser = container => {
    const {audio, project, library, events} = MB;
    const bySource = new Map();
    const expanded = new Set(['collection', 'playlists', 'explorer']);
    let source = 'collection';
    let operation = null;
    let draft = null;
    let dialogBusy = false;
    let importBusy = false;
    let menuAnchor = null;
    let rows = [];
    let previewId;
    let previewStatus = false;
    let dragId = '';
    let dragMark = null;
    let treeChange = false;
    let lastBrowserFocus = null;
    let menuCommands = [];

    container.classList.add('mb-lib');
    container.setAttribute('aria-label', 'Track Browser');
    container.innerHTML = `
      <div class="ml-side">
        <div class="ml-preview" role="group" aria-label="Preview Player">
          <button class="ml-play" type="button" aria-label="Play preview" title="Play preview">▶</button>
          <div class="ml-stripe"><canvas aria-hidden="true"></canvas><i aria-hidden="true"></i><input aria-label="Preview position" type="range" min="0" max="0" step="0.01" value="0"></div>
          <button class="ml-device" type="button" aria-label="Listen to Headphones Cue" aria-pressed="false" title="Listen to Headphones Cue">${icon('headphones')}</button>
          <div class="ml-preview-caption"><span></span><output>0:00</output></div>
        </div>
        <div class="ml-search" role="search">
          <label title="Search field">${icon('search')}<select aria-label="Search field"><option value="">All fields</option>${editFields.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>
          <input id="mb-browser-search" type="search" aria-label="Search tracks" spellcheck="false" placeholder="Search collection">
          <button class="ml-clear" type="button" aria-label="Clear search" title="Clear search">${icon('close')}</button>
        </div>
        <nav class="ml-tree" aria-label="Browser Tree"></nav>
        <div class="ml-art" aria-label="Selected cover artwork"><div class="ml-cover"><strong></strong></div></div>
      </div>
      <div class="ml-main">
        <nav class="ml-favorites" aria-label="Favorites"></nav>
        <div class="ml-scroll" role="region" aria-label="Track List">
          <table aria-label="Tracks"><colgroup></colgroup><thead></thead><tbody></tbody></table>
          <div class="ml-empty" hidden></div>
        </div>
        <div class="ml-draft-bar" hidden><span></span><button type="button" data-resume-draft>Resume edit</button><button type="button" data-discard-draft>Discard</button></div>
        <section class="ml-editor" aria-labelledby="ml-editor-title" hidden>
          <form>
            <header><div><h2 id="ml-editor-title">Edit Track</h2><p></p></div><span>Unsaved changes</span></header>
            <div class="ml-editor-fields"></div>
            <footer><button type="button" data-suspend-draft>Keep draft</button><button type="button" data-cancel-draft>Cancel</button><button type="submit">Save</button></footer>
          </form>
        </section>
        <footer class="ml-status"><span role="status"></span><span class="ml-count"></span><button class="ml-actions" type="button" aria-haspopup="menu" aria-label="Browser actions" title="Browser actions">···</button></footer>
      </div>
      <input class="ml-files" type="file" accept="audio/*,.flac,.wav,.aif,.aiff,.mp3,.m4a,.aac,.ogg,.opus" multiple hidden>
      <div class="ml-menu" role="menu" hidden></div>
      <dialog class="ml-dialog"><form><header><h2></h2></header><div class="ml-form"></div><footer><button type="button" data-cancel>Cancel</button><button type="submit" data-save></button></footer></form></dialog>`;

    const $ = selector => container.querySelector(selector);
    const tree = $('.ml-tree');
    const favorites = $('.ml-favorites');
    const list = $('.ml-scroll');
    const cols = $('colgroup');
    const head = $('thead');
    const body = $('tbody');
    const search = $('input[type=search]');
    const field = $('.ml-search select');
    const clear = $('.ml-clear');
    const messageNode = $('.ml-status [role=status]');
    const count = $('.ml-count');
    const actions = $('.ml-actions');
    const art = $('.ml-art');
    const empty = $('.ml-empty');
    const menu = $('.ml-menu');
    const dialog = $('.ml-dialog');
    const form = $('.ml-dialog form');
    const formBody = $('.ml-form');
    const picker = $('.ml-files');
    const editor = $('.ml-editor');
    const editorForm = editor.querySelector('form');
    const editorFields = $('.ml-editor-fields');
    const draftBar = $('.ml-draft-bar');
    const resumeDraftButton = $('[data-resume-draft]');
    const preview = $('.ml-preview');
    const canvas = $('.ml-stripe canvas');
    const canvasContext = canvas.getContext('2d');
    const cursor = $('.ml-stripe i');
    const seek = $('.ml-stripe input');
    const play = $('.ml-play');
    const device = $('.ml-device');
    const previewTitle = $('.ml-preview-caption span');
    const previewTime = $('.ml-preview-caption output');

    function view() {
      if (!bySource.has(source)) bySource.set(source, {query: '', field: '', sort: '', direction: 1, selected: '', scroll: 0, left: 0});
      return bySource.get(source);
    }

    function notify(text, isPreview = false) {
      previewStatus = isPreview;
      messageNode.textContent = text;
    }

    function loadedDecks() {
      const loaded = new Map();
      for (const deck of ['A', 'B', 'C', 'D']) {
        const id = audio.getDeck(deck).trackId;
        if (id) loaded.set(id, (loaded.get(id) || '') + deck);
      }
      return loaded;
    }

    function playlist() {
      return source.startsWith('p:') ? project.playlists().find(item => playlistSource(item.id) === source) : undefined;
    }

    function staticPlaylist() {
      const item = playlist();
      return item?.smart ? undefined : item;
    }
    function describeSource() {
      if (source === 'collection') return 'Track Collection';
      if (source === 'all') return 'All Tracks';
      if (source === 'local') return 'Local Files';
      if (source === 'history') return 'History';
      if (source === 'archive') return 'Archive';
      if (source === 'recordings') return 'Audio Recordings';
      if (source.startsWith('h:')) return project.archivedHistory().find(item => `h:${item.id}` === source)?.name || 'Archive';
      if (source.startsWith('f:')) return source.split(':').slice(2).join(':');
      return playlist()?.name || 'Track Collection';
    }

    function buildRows(loaded) {
      const listSource = playlist();
      const isHistory = source === 'history' || source === 'archive' || source.startsWith('h:');
      const history = project.history();
      const played = new Set(history.map(item => item.id));
      const prepared = new Set(project.playlists().find(item => item.id === 'preparation').tracks);
      const result = [];
      const state = view();
      const terms = state.query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
      const matchKeys = state.field ? [state.field] : editFields.map(([key]) => key);
      const facetKey = source.startsWith('f:') ? source.split(':')[1] : '';
      const facetValue = facetKey ? source.slice(facetKey.length + 3) : '';
      let number = 0;
      function add(track, entry) {
        if (!track || (facetKey && (track[facetKey] || 'Unknown') !== facetValue)) return;
        number++;
        if (terms.length) {
          const haystack = matchKeys.map(key => track[key]).join(' ').toLocaleLowerCase();
          if (!terms.every(term => haystack.includes(term))) return;
        }
        const rowKey = entry ? `${entry.startedAt}/${entry.deck}/${entry.id}` : track.id;
        const decks = loaded.get(track.id) || '';
        result.push({key: rowKey, track, number, entry, decks, prepared: prepared.has(track.id), played: played.has(track.id)});
      }
      if (isHistory) {
        const archive = source === 'history' ? [] : project.archivedHistory();
        const entries = source === 'history' ? history : source === 'archive' ? archive.flatMap(item => item.entries)
          : archive.find(item => `h:${item.id}` === source)?.entries || [];
        for (const entry of entries) add(library.get(entry.id), entry);
      } else if (listSource?.smart) {
        for (const track of library.values()) if (smartMatches(track, listSource.smart)) add(track);
      } else if (listSource) {
        for (const id of listSource.tracks) add(library.get(id));
      } else if (source === 'local') {
        for (const track of library.values()) if (track.imported) add(track);
      } else {
        for (const track of library.values()) add(track);
      }
      const {sort, direction} = state;
      if (sort) {
        const value = row => sort === 'status'
          ? row.decks ? 1 : row.played ? 0 : 2
          : (row.entry?.[sort] ?? row.track[sort] ?? '');
        result.sort((a, b) => {
          const left = value(a);
          const right = value(b);
          return direction * (typeof left === 'number' && typeof right === 'number' ? left - right : collator.compare(left, right)) || a.number - b.number;
        });
      }
      return {result, isHistory};
    }

    function makeButton(label, name) {
      const button = document.createElement('button');
      button.type = 'button';
      if (name) button.innerHTML = icon(name);
      const text = document.createElement('span');
      text.textContent = label;
      button.append(text);
      return button;
    }

    function treeRow(parent, label, name, depth, destination, branch, command) {
      const row = document.createElement('div');
      row.className = 'ml-node';
      row.style.setProperty('--depth', depth);
      if (branch) {
        const open = expanded.has(branch);
        const toggle = makeButton('', null);
        toggle.className = 'ml-expander';
        toggle.dataset.branch = branch;
        toggle.setAttribute('aria-label', `${open ? 'Collapse' : 'Expand'} ${label}`);
        toggle.setAttribute('aria-expanded', String(open));
        row.append(toggle);
      }
      const button = makeButton(label, name);
      button.className = 'ml-node-label';
      if (destination) button.dataset.source = destination;
      if (!destination && branch) button.dataset.branch = branch;
      if (command) button.dataset.command = command;
      if (destination === source) row.dataset.selected = 'true';
      if (name === 'smart') row.dataset.smart = '';
      if (destination?.startsWith('p:') && name !== 'smart') row.dataset.drop = destination;
      if (branch === 'playlists') row.dataset.drop = 'new-playlist';
      row.append(button);
      parent.append(row);
      return row;
    }

    function renderTree() {
      const fragment = document.createDocumentFragment();
      const lists = project.playlists();
      const navTop = tree.scrollTop;
      treeRow(fragment, 'Track Collection', 'collection', 0, 'collection', 'collection');
      if (expanded.has('collection')) {
        for (const [key, label] of facets) {
          const values = [...new Set(Array.from(library.values(), record => record[key] || 'Unknown'))].sort(collator.compare);
          treeRow(fragment, `${label} (${values.length})`, 'folder', 1, null, key);
          if (expanded.has(key)) for (const value of values) treeRow(fragment, value, 'tracks', 2, `f:${key}:${value}`);
        }
        treeRow(fragment, 'All Tracks', 'tracks', 1, 'all');
      }
      const playlists = treeRow(fragment, 'Playlists', 'playlist', 0, null, 'playlists');
      const add = makeButton('', 'plus');
      add.className = 'ml-new';
      add.dataset.command = 'new-playlist';
      add.setAttribute('aria-label', 'Create Playlist');
      add.title = 'Create Playlist';
      playlists.append(add);
      if (expanded.has('playlists')) for (const item of lists) treeRow(fragment, item.name, item.id === 'preparation' ? 'preparation' : item.smart ? 'smart' : 'playlist', 1, playlistSource(item.id));
      treeRow(fragment, 'Explorer', 'explorer', 0, null, 'explorer');
      if (expanded.has('explorer')) {
        treeRow(fragment, 'Local Files', 'folder', 1, 'local');
        treeRow(fragment, 'Import Music Files…', 'plus', 2, null, null, 'import');
        const archive = project.archivedHistory();
        treeRow(fragment, 'Archive', 'folder', 1, 'archive', archive.length ? 'archive' : null);
        if (expanded.has('archive')) for (const {id, name} of archive) treeRow(fragment, name, 'history', 2, `h:${id}`);
      }
      treeRow(fragment, 'Audio Recordings', 'record', 0, 'recordings');
      treeRow(fragment, 'History', 'history', 0, 'history');
      tree.replaceChildren(fragment);
      tree.scrollTop = navTop;

      const favoriteNodes = document.createDocumentFragment();
      const pinned = [
        ['Preparation', 'preparation', 'p:preparation'], ['History', 'history', 'history'],
        ['Track Collection', 'collection', 'collection'], ['All Tracks', 'tracks', 'all'],
        ...lists.filter(item => item.id !== 'preparation').slice(0, 4).map(item => [item.name, item.smart ? 'smart' : 'playlist', playlistSource(item.id)]),
        ['Audio Recordings', 'record', 'recordings'], ['Local Files', 'explorer', 'local']
      ];
      for (const [label, name, destination] of pinned) {
        const button = makeButton(label, name);
        button.dataset.source = destination;
        if (name === 'smart') button.dataset.smart = '';
        if (destination.startsWith('p:') && name !== 'smart') button.dataset.drop = destination;
        favoriteNodes.append(button);
      }
      favorites.replaceChildren(favoriteNodes);
    }

    function accentSource() {
      for (const button of container.querySelectorAll('[data-source]')) {
        const current = button.dataset.source === source;
        if (current) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
        if (tree.contains(button)) button.parentElement.toggleAttribute('data-selected', current);
      }
    }

    function renderHeader(columns) {
      const row = document.createElement('tr');
      const tracks = document.createDocumentFragment();
      for (const [key, title, width] of columns) {
        const col = document.createElement('col');
        col.style.width = `${width}px`;
        tracks.append(col);
        const cell = document.createElement('th');
        cell.scope = 'col';
        if (key == null || key === 'cover') cell.textContent = title;
        else {
          cell.setAttribute('aria-sort', view().sort === key ? key ? view().direction === 1 ? 'ascending' : 'descending' : 'ascending' : 'none');
          const button = makeButton(title);
          button.dataset.sort = key;
          if (key === 'status' || !key) button.setAttribute('aria-label', key ? 'Sort by Track Status' : 'Sort by Original Order');
          if (key && view().sort === key) button.dataset.direction = String(view().direction);
          cell.append(button);
        }
        row.append(cell);
      }
      cols.replaceChildren(tracks);
      head.replaceChildren(row);
    }

    function cellValue(key, row) {
      const value = row.entry?.[key] ?? row.track[key];
      if (key === 'startedAt') return clock.format(new Date(value));
      if (key === 'seconds' || key === 'duration') return value == null ? '—' : time(value);
      if (key === 'bpm') return Number(value) > 0 ? Number(value).toFixed(2) : '—';
      if (key === 'rating') {
        const stars = Math.max(0, Math.min(5, Math.trunc(value || 0)));
        return '★'.repeat(stars) + '☆'.repeat(5 - stars);
      }
      return value ?? '';
    }

    function renderRecordings(newHeader) {
      rows = [];
      const {query, sort, direction} = view();
      const recordings = MB.recordings()
        .filter(item => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
      if (sort) recordings.sort((a, b) => direction * (sort === 'seconds' ? a.seconds - b.seconds : collator.compare(a.name, b.name)));
      if (newHeader) renderHeader([['name', 'File', 240], ['seconds', 'Time', 61], [null, 'Playback', 260], [null, '', 82]]);
      const existing = new Map([...body.rows].filter(row => row.dataset.recording).map(row => [row.dataset.recording, row]));
      const ordered = recordings.map(item => {
        const previous = existing.get(item.url);
        if (previous) return previous;
        const row = document.createElement('tr');
        row.dataset.recording = item.url;
        row.insertCell().textContent = item.name;
        row.insertCell().textContent = time(item.seconds);
        const player = document.createElement('audio');
        player.className = 'ml-recording-player';
        player.controls = true;
        player.preload = 'none';
        player.src = item.url;
        player.setAttribute('aria-label', `Play recording ${item.name} on this device`);
        row.insertCell().append(player);
        const download = document.createElement('a');
        download.href = item.url;
        download.download = item.name;
        download.textContent = 'Download';
        row.insertCell().append(download);
        return row;
      });
      const visible = new Set(ordered);
      for (const row of [...body.rows]) if (!visible.has(row)) row.remove();
      ordered.forEach((row, index) => {
        if (body.rows[index] !== row) body.insertBefore(row, body.rows[index] || null);
      });
      art.classList.add('ml-no-art');
      empty.hidden = !!recordings.length;
      empty.textContent = query ? 'No recordings match this search.' : 'Completed takes from the Audio Recorder appear here.';
      count.textContent = `${recordings.length} ${recordings.length === 1 ? 'recording' : 'recordings'}`;
    }

    function renderList({newHeader = false, restoreScroll = false} = {}) {
      const focused = document.activeElement;
      const focusedKey = body.contains(focused) ? focused.closest('[data-row]')?.dataset.row : null;
      const focusedSort = head.contains(focused) ? focused.dataset.sort : undefined;
      const state = view();
      const top = restoreScroll ? state.scroll : list.scrollTop;
      const left = restoreScroll ? state.left : list.scrollLeft;
      container.dataset.source = source;
      if (source === 'recordings') {
        renderRecordings(newHeader);
        list.scrollTop = top;
        list.scrollLeft = left;
        if (focusedSort !== undefined) head.querySelector(`[data-sort="${CSS.escape(focusedSort)}"]`)?.focus({preventScroll: true});
        return;
      }
      const loaded = loadedDecks();
      const {result, isHistory} = buildRows(loaded);
      rows = result;
      if (!state.selected || (!state.query && !rows.some(row => row.key === state.selected))) state.selected = rows[0]?.key || '';
      const columns = isHistory ? [...historyFields, ...fields] : fields;
      if (newHeader || !head.firstChild) renderHeader([['status', '◌', 44], ['', '#', 28], ['cover', 'Cover Art', 63], ...columns]);
      const fragment = document.createDocumentFragment();
      for (const row of rows) {
        const tr = document.createElement('tr');
        tr.dataset.row = row.key;
        tr.dataset.track = row.track.id;
        tr.draggable = true;
        const status = tr.insertCell();
        status.className = 'ml-marks';
        const statusText = [];
        if (row.prepared) statusText.push('In Preparation');
        if (row.decks) statusText.push(`Loaded in Deck ${row.decks.split('').join(', ')}`);
        else if (row.played) statusText.push('Played');
        status.innerHTML = `${row.prepared ? '<span class="ml-diamond">◇</span>' : ''}<strong>${row.decks || (row.played ? isHistory ? '▸' : '✓' : '')}</strong>`;
        status.title = statusText.join(' · ');
        status.setAttribute('aria-label', status.title || 'Not played');
        tr.insertCell().textContent = row.number;
        const cover = tr.insertCell();
        const artwork = document.createElement('span');
        paintCover(artwork, row.track);
        artwork.setAttribute('aria-hidden', 'true');
        cover.append(artwork);
        for (const [key] of columns) {
          const cell = tr.insertCell();
          const text = cellValue(key, row);
          cell.dataset.field = key;
          if (key === 'title') {
            const button = makeButton(text);
            button.dataset.trackFocus = '';
            button.setAttribute('aria-haspopup', 'menu');
            cell.append(button);
          } else cell.textContent = text;
          if (text !== '') cell.title = text;
        }
        fragment.append(tr);
      }
      body.replaceChildren(fragment);
      empty.hidden = !!rows.length;
      if (!rows.length) {
        empty.textContent = state.query ? 'No tracks match this search.'
          : source === 'history' ? 'Tracks you play on a Deck will appear here.'
          : source === 'archive' || source.startsWith('h:') ? 'No previous sessions in the Archive.'
          : playlist()?.smart ? 'No tracks match these Smartlist rules. Edit Smartlist to change the conditions.'
          : source === 'local' ? 'Drop audio files here, or import from Explorer.' : 'Drag tracks here to add them to this Playlist.';
      }
      syncSelection();
      const total = rows.reduce((sum, row) => sum + (isHistory ? row.entry.seconds || 0 : row.track.duration || 0), 0);
      count.textContent = `${rows.length} ${rows.length === 1 ? 'track' : 'tracks'} · ${time(total)}`;
      list.scrollTop = top;
      list.scrollLeft = left;
      if (focusedKey) (rowButton(focusedKey) || rowButton(selectedRow()?.key) || search).focus({preventScroll: true});
      else if (focusedSort !== undefined) head.querySelector(`[data-sort="${CSS.escape(focusedSort)}"]`)?.focus({preventScroll: true});
    }

    function selectedRow() {
      return rows.find(row => row.key === view().selected);
    }

    function rowButton(key) {
      return key ? body.querySelector(`[data-row="${CSS.escape(key)}"] [data-track-focus]`) : null;
    }

    function paintCover(node, track) {
      node.classList.add('ml-cover');
      node.style.setProperty('--hue', safeHue(track.color));
    }

    function syncSelection() {
      const selected = selectedRow();
      events.dispatchEvent(new CustomEvent('browser-selection', {detail: selected?.track}));
      const fallback = selected?.key ?? rows[0]?.key;
      for (const tr of body.rows) {
        const active = tr.dataset.row === selected?.key;
        tr.toggleAttribute('data-selected', active);
        const button = tr.querySelector('[data-track-focus]');
        button.tabIndex = tr.dataset.row === fallback ? 0 : -1;
        if (active) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      }
      art.classList.toggle('ml-no-art', !selected);
      const artwork = art.firstElementChild;
      if (selected) paintCover(artwork, selected.track);
      artwork.firstElementChild.textContent = selected ? selected.track.release || selected.track.title : '';
    }

    MB.browserOrder = () => source === 'recordings' || source === 'history' || source === 'archive' || source.startsWith('h:')
      ? [] : rows.map(row => row.track.id);

    function select(key) {
      if (key === view().selected) return;
      suspendDraft();
      view().selected = key;
      syncSelection();
    }

    function navigate(next) {
      if (next !== source) suspendDraft();
      if (next === source) return;
      view().scroll = list.scrollTop;
      view().left = list.scrollLeft;
      source = next;
      const state = view();
      search.value = state.query;
      field.value = state.field;
      field.disabled = next === 'recordings';
      search.placeholder = `Search ${describeSource()}`;
      clear.disabled = !state.query;
      accentSource();
      renderList({newHeader: true, restoreScroll: true});
      notify(`Ready… ${describeSource()}`);
    }

    function toggleBranch(branch) {
      const isOpen = expanded.has(branch);
      if (isOpen) expanded.delete(branch);
      else expanded.add(branch);
      const focused = document.activeElement;
      const className = focused.classList.contains('ml-expander') ? '.ml-expander' : '.ml-node-label';
      renderTree();
      accentSource();
      tree.querySelector(`${className}[data-branch="${CSS.escape(branch)}"]`)?.focus({preventScroll: true});
    }

    function renderWave() {
      const wave = previewId && audio.wave(previewId);
      const width = Math.round(canvas.clientWidth * devicePixelRatio);
      const height = Math.round(canvas.clientHeight * devicePixelRatio);
      if (!width || !height) return;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      const ctx = canvasContext;
      ctx.clearRect(0, 0, width, height);
      if (!wave?.length) return;
      const span = width / wave.length;
      for (let x = 0; x < width; x++) {
        const start = Math.floor(x / span);
        const end = Math.min(wave.length, Math.max(start + 1, Math.floor((x + 1) / span)));
        let peak = 0;
        let low = 0;
        let mid = 0;
        let high = 0;
        for (let i = start; i < end; i++) {
          const j = i * 4;
          peak = Math.max(peak, wave.shape[j]);
          low = Math.max(low, wave.shape[j + 1]);
          mid = Math.max(mid, wave.shape[j + 2]);
          high = Math.max(high, wave.shape[j + 3]);
        }
        const sum = low + mid + high || 1;
        ctx.fillStyle = `rgb(${Math.round(55 + 200 * (low + mid * .7) / sum)} ${Math.round(68 + 140 * high / sum)} ${Math.round(75 + 180 * (mid + high) / sum)})`;
        const amplitude = Math.min(height / 2, Math.max(.5, peak * height * 1.3));
        ctx.fillRect(x, height / 2 - amplitude, 1, amplitude * 2);
      }
    }

    function updatePreview() {
      const state = audio.getPreview();
      const playing = state.playing;
      if (!playing && previewStatus) notify('Preview paused');
      if (previewId !== state.trackId) {
        previewId = state.trackId;
        const track = library.get(previewId);
        seek.max = track?.duration || 0;
        seek.disabled = !track;
        preview.toggleAttribute('data-loaded', !!track);
        previewTitle.textContent = track ? [track.artist, track.title].filter(Boolean).join(' · ') : 'Preview Player';
        previewTitle.title = previewTitle.textContent;
        renderWave();
      }
      const fraction = Number(seek.max) ? Math.min(1, state.position / Number(seek.max)) : 0;
      cursor.style.transform = `translateX(${fraction * 100}%)`;
      if (document.activeElement !== seek || !seek.matches(':active')) seek.value = state.position || 0;
      const elapsed = time(state.position);
      if (previewTime.textContent !== elapsed) {
        previewTime.textContent = elapsed;
        seek.setAttribute('aria-valuetext', `${elapsed} of ${time(Number(seek.max))}`);
      }
      if (play.dataset.playing !== String(playing)) {
        play.dataset.playing = String(playing);
        play.textContent = playing ? 'Ⅱ' : '▶';
        play.setAttribute('aria-label', playing ? 'Pause preview' : 'Play preview');
        play.title = play.getAttribute('aria-label');
      }
      play.disabled = !(previewId || selectedRow());
    }

    function loadPreview(id) {
      const track = library.get(id);
      if (!track) return;
      audio.previewLoad(id);
      updatePreview();
      notify(`Loaded ${track.title} in Preview Player`);
    }

    function playPreview() {
      const id = previewId || pickedTrack()?.id;
      if (!id) return;
      const track = library.get(id);
      try {
        audio.previewPlay(id);
        const {playing, trackId} = audio.getPreview();
        if (playing && trackId === id) {
          notify(audio.getMixer().device === 'cue'
            ? `Previewing ${track.title} · Output Monitor`
            : `Previewing ${track.title} · Select Headphones Cue to listen on this device`, true);
        }
      } catch (error) {
        notify(`Could not preview ${track.title}: ${error.message}`);
      }
    }

    function pickedTrack() {
      return selectedRow()?.track;
    }

    function openMenu(commands, anchor, pointer) {
      closeMenu(false);
      menuAnchor = anchor;
      menuCommands = commands;
      const fragment = document.createDocumentFragment();
      commands.forEach((command, index) => {
        if (!command) {
          const separator = document.createElement('hr');
          separator.setAttribute('role', 'separator');
          fragment.append(separator);
          return;
        }
        const button = makeButton(command[0]);
        button.setAttribute('role', 'menuitem');
        button.tabIndex = -1;
        button.disabled = !!command[2];
        if (typeof command[2] === 'string' && command[2]) {
          const reason = document.createElement('small');
          reason.textContent = command[2];
          reason.style.display = 'block';
          button.append(reason);
        }
        button.dataset.menuIndex = index;
        fragment.append(button);
      });
      menu.replaceChildren(fragment);
      menu.hidden = false;
      anchor?.setAttribute('aria-expanded', 'true');
      const rect = anchor?.getBoundingClientRect();
      const x = pointer?.clientX ?? rect?.left ?? 0;
      const y = pointer?.clientY ?? rect?.bottom ?? 0;
      menu.style.left = `${Math.max(2, Math.min(innerWidth - menu.offsetWidth - 3, x))}px`;
      menu.style.top = `${Math.max(2, Math.min(innerHeight - menu.offsetHeight - 3, y))}px`;
      menu.querySelector('button:not(:disabled)')?.focus({preventScroll: true});
    }

    function closeMenu(restore) {
      if (menu.hidden) return;
      menu.hidden = true;
      menuAnchor?.removeAttribute('aria-expanded');
      if (restore) {
        const destination = menuAnchor?.isConnected ? menuAnchor : rowButton(view().selected) || actions;
        destination.focus({preventScroll: true});
      }
      menuAnchor = null;
      menuCommands = [];
    }

    function changePlaylist(id, track, afterId) {
      if (!project.addTrack(id, track.id, afterId)) return;
      const name = project.playlists().find(item => item.id === id)?.name;
      notify(`Added ${track.title} to ${name}`);
    }

    function movePlaylistTrack(listItem, track, index) {
      if (!project.moveTrack(listItem.id, track.id, index)) return;
      notify(`Moved ${track.title} in ${listItem.name}`);
    }

    function trackCommands(track) {
      const result = [];
      if (!track) return result;
      const targets = MB.getLayout() === 'Preparation' ? ['A'] : MB.deckCount() === 4 ? ['A', 'B', 'C', 'D'] : ['A', 'B'];
      for (const deck of targets) {
        const current = audio.getDeck(deck);
        if (current.type === 'remix') continue;
        result.push([`Load into Deck ${deck}`, () => MB.loadTrack(deck, track.id), MB.trackLoadBlock(deck, track.id)]);
      }
      result.push(['Load in Preview Player', () => loadPreview(track.id)], null, ['Edit…', () => metadataDialog(track)]);
      const lists = project.playlists();
      const prep = lists.find(item => item.id === 'preparation');
      const ready = prep.tracks.includes(track.id);
      result.push(null, ['Append to Preparation Playlist', () => changePlaylist(prep.id, track), ready]);
      const loaded = loadedDecks();
      const after = prep.tracks.findLast(id => loaded.has(id)) ?? null;
      result.push(['Add as Next to Preparation Playlist', () => changePlaylist(prep.id, track, after), ready]);
      for (const item of lists) if (item !== prep && !item.smart) result.push([`Add to ${item.name}`, () => changePlaylist(item.id, track), item.tracks.includes(track.id)]);
      result.push(['Create Playlist from Track…', () => playlistDialog('create', null, track.id)]);
      const item = staticPlaylist();
      const index = item?.tracks.indexOf(track.id) ?? -1;
      if (index !== -1) {
        result.push(null, ['Move Up', () => movePlaylistTrack(item, track, index - 1), index === 0 || !!view().sort],
          ['Move Down', () => movePlaylistTrack(item, track, index + 1), index === item.tracks.length - 1 || !!view().sort],
          [`Remove from ${item.name}`, () => {
            project.removeTrack(item.id, track.id);
            notify(`Removed ${track.title} from ${item.name}`);
          }]);
      }
      return result;
    }

    function sourceCommands(button) {
      const destination = button.dataset.source;
      const item = project.playlists().find(listItem => playlistSource(listItem.id) === destination);
      if (item?.smart) return [
        ['Edit Smartlist…', () => smartlistDialog(item)],
        ['Delete Smartlist…', () => playlistDialog('delete', item)]
      ];
      if (item) return [
        ...(item.id === 'preparation' ? [] : [['Rename Playlist…', () => playlistDialog('rename', item)]]),
        ['Export Playlist…', () => exportDialog(item)],
        ...(item.id === 'preparation' ? [] : [['Delete Playlist…', () => playlistDialog('delete', item)]])
      ];
      if (destination === 'local' || destination === 'all' || destination === 'collection' || button.dataset.branch === 'explorer') return [['Import Music Files…', openPicker]];
      if (button.dataset.branch === 'playlists') return playlistCommands();
      return [];
    }
    function playlistCommands() {
      return [
        ['Create Playlist…', () => playlistDialog('create')],
        ['Create Smartlist…', () => smartlistDialog()],
        ['Import Playlist…', () => importDialog()]
      ];
    }

    function formField(key, labelText, current = '', options = {}, target = formBody) {
      const label = document.createElement('label');
      label.textContent = labelText;
      const input = document.createElement(options.multiline ? 'textarea' : 'input');
      input.name = key;
      input.value = current ?? '';
      if (options.required) input.required = true;
      if (options.range) {
        input.type = 'number';
        [input.min, input.max, input.step] = options.range;
      }
      label.append(input);
      target.append(label);
      return input;
    }

    function showDialog(title, action, complete) {
      dialog.querySelector('h2').textContent = title;
      dialog.setAttribute('aria-label', title);
      dialog.querySelector('[data-save]').textContent = action;
      operation = complete;
      dialog.showModal();
      (formBody.querySelector('input, select') || dialog.querySelector('[data-cancel]')).focus();
    }

    function reflectDraft() {
      const suspended = draft?.suspended;
      editor.hidden = !draft || suspended;
      draftBar.hidden = !suspended;
      if (suspended) draftBar.firstElementChild.textContent = `Unsaved edit: ${draft.track.title}`;
    }

    function rememberCaret(field) {
      if (!draft || !editorFields.contains(field)) return;
      draft.focus = {field, start: field.selectionStart, end: field.selectionEnd, direction: field.selectionDirection};
    }

    function saveDraftContext() {
      draft.view = {...view(), scroll: list.scrollTop, left: list.scrollLeft};
      draft.preview = audio.getPreview();
      if (draft.preview.playing) {
        audio.previewPause();
        draft.preview = audio.getPreview();
      }
    }

    function suspendDraft() {
      if (!draft || draft.suspended) return;
      rememberCaret(document.activeElement);
      saveDraftContext();
      draft.suspended = true;
      reflectDraft();
    }

    function resumeDraft() {
      if (!draft?.suspended) return;
      const {origin, track, preview: saved, focus} = draft;
      if (MB.getLayout() !== origin.layout) MB.setLayout(origin.layout);
      let destination = origin.source;
      if (destination.startsWith('p:') && !project.playlists().some(item => playlistSource(item.id) === destination)) destination = 'collection';
      bySource.set(destination, {...draft.view});
      navigate(destination);
      search.value = view().query;
      field.value = view().field;
      clear.disabled = !search.value;
      renderList({newHeader: true, restoreScroll: true});
      if (!selectedRow()) {
        const row = rows.find(row => row.track.id === track.id);
        if (row) select(row.key);
      }
      if (audio.getPreview().playing) audio.previewPause();
      audio.previewLoad(saved.trackId);
      if (saved.trackId) audio.previewSeek(saved.position);
      updatePreview();
      draft.suspended = false;
      reflectDraft();
      const input = focus?.field || editorForm.elements.title;
      input.focus();
      if (focus?.start != null) input.setSelectionRange(focus.start, focus.end, focus.direction);
      notify(`Resumed edit for ${track.title}`);
    }

    function finishDraft(saved) {
      if (!draft) return;
      const {track, origin} = draft;
      draft = null;
      reflectDraft();
      notify(saved ? `Saved ${track.title}` : `Discarded edit for ${track.title}`);
      (source === origin.source ? rowButton(origin.row) || rowButton(view().selected) || search : rowButton(view().selected) || search).focus({preventScroll: true});
    }

    function metadataDialog(track) {
      if (draft) {
        if (draft.track === track) {
          if (draft.suspended) resumeDraft();
          else (draft.focus?.field || editorForm.elements.title).focus();
        } else {
          notify(`Finish the unsaved edit for ${draft.track.title} before editing ${track.title}.`);
          (draft.suspended ? resumeDraftButton : editorForm.elements.title).focus();
        }
        return;
      }
      editorFields.replaceChildren();
      editor.querySelector('header p').textContent = `${track.title} · ${track.artist || 'Unknown artist'}`;
      draft = {track, before: {}, origin: {source, row: selectedRow()?.key, layout: MB.getLayout()}, suspended: false};
      for (const [key, label] of editFields) {
        const range = key === 'bpm' ? ['1', '400', '0.01'] : key === 'rating' ? ['0', '5', '1'] : null;
        const input = formField(key, label, track[key], {required: key === 'title', range, multiline: key === 'comment'}, editorFields);
        draft.before[key] = input.value;
      }
      reflectDraft();
      editorForm.elements.title.focus();
    }

    const editorWorkspace = container.closest('#booth-workspace');
    const compactEditor = matchMedia('(max-width: 650px)');

    function revealEditorField() {
      const input = document.activeElement;
      if (!input?.matches('input, textarea') || !editorFields.contains(input)) return;
      const pane = compactEditor.matches ? editorWorkspace : editorFields;
      if (!pane?.clientHeight || !input.getClientRects().length) return;
      const top = pane.getBoundingClientRect().top + pane.clientTop;
      const bottom = top + pane.clientHeight;
      const rect = input.getBoundingClientRect();
      if (rect.bottom > bottom && rect.top >= top) {
        pane.scrollTop += Math.ceil(Math.min(rect.top - top, rect.bottom - bottom));
      } else if (rect.top < top && rect.bottom <= bottom) {
        pane.scrollTop -= Math.ceil(Math.min(top - rect.top, bottom - rect.bottom));
      }
    }

    editorFields.addEventListener('focusin', revealEditorField);
    let editorResizeFrame = 0;
    function revealAfterEditorResize() {
      if (editorResizeFrame) return;
      editorResizeFrame = requestAnimationFrame(() => {
        editorResizeFrame = 0;
        revealEditorField();
      });
    }
    const editorResizeObserver = new ResizeObserver(revealAfterEditorResize);
    editorResizeObserver.observe(editorFields);
    if (editorWorkspace) editorResizeObserver.observe(editorWorkspace);
    compactEditor.addEventListener('change', revealAfterEditorResize);
    editorForm.addEventListener('focusout', event => rememberCaret(event.target));
    editorForm.addEventListener('input', event => event.target.setCustomValidity?.(''));
    editorForm.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        finishDraft(false);
      }
    });
    editorForm.addEventListener('submit', event => {
      event.preventDefault();
      if (!draft || draft.suspended) return;
      const data = new FormData(editorForm);
      const title = editorForm.elements.title;
      if (!title.value.trim()) {
        title.setCustomValidity('Enter a track title.');
        title.reportValidity();
        return;
      }
      const {track, before} = draft;
      const patch = {};
      for (const [key] of editFields) {
        if (data.get(key) === before[key]) continue;
        const raw = data.get(key).trim();
        if (key === 'bpm' && !raw) continue;
        patch[key] = numericRules.has(key) ? Number(raw) : raw;
      }
      if (Object.keys(patch).length) project.updateMetadata(track.id, patch);
      finishDraft(true);
    });
    resumeDraftButton.addEventListener('click', resumeDraft);
    $('[data-discard-draft]').addEventListener('click', () => finishDraft(false));
    $('[data-cancel-draft]').addEventListener('click', () => finishDraft(false));
    $('[data-suspend-draft]').addEventListener('click', () => {
      suspendDraft();
      resumeDraftButton.focus();
    });

    function playlistDialog(mode, item, id) {
      formBody.replaceChildren();
      if (mode === 'delete') {
        const text = document.createElement('p');
        const kind = item.smart ? 'Smartlist' : 'Playlist';
        text.textContent = `Delete the ${kind} “${item.name}”? Its tracks stay in Track Collection.`;
        formBody.append(text);
        showDialog(`Delete ${kind}`, 'Delete', () => {
          if (source === playlistSource(item.id)) navigate('collection');
          project.removePlaylist(item.id);
          notify(`Deleted ${item.name}`);
          return true;
        });
        return;
      }
      formField('name', 'Playlist Name', item?.name || '', {required: true});
      showDialog(mode === 'create' ? 'Create Playlist' : 'Rename Playlist', mode === 'create' ? 'Create' : 'Save', data => {
        const name = validListName(form.elements.name, data.get('name'), item?.id);
        if (!name) return false;
        if (mode === 'rename') project.renamePlaylist(item.id, name);
        else {
          expanded.add('playlists');
          const newId = project.createPlaylist(name, id ? [id] : []);
          navigate(playlistSource(newId));
        }
        notify(mode === 'create' ? `Created ${name}` : `Renamed Playlist to ${name}`);
        return true;
      });
    }

    function validListName(input, value, except) {
      const name = value.trim();
      const duplicate = project.playlists().some(item => item.id !== except && normalized(item.name) === normalized(name));
      if (name && !duplicate) return name;
      input.setCustomValidity(name ? 'A Playlist or Smartlist with this name already exists.' : 'Enter a name.');
      input.reportValidity();
      return null;
    }

    function choose(labelText, values) {
      const select = document.createElement('select');
      select.setAttribute('aria-label', labelText);
      for (const [value, label] of values) select.add(new Option(label, value));
      return select;
    }

    function dialogNote(text, className = 'ml-format-note') {
      const note = document.createElement('p');
      note.className = className;
      note.textContent = text;
      formBody.append(note);
      return note;
    }

    function smartlistDialog(item) {
      formBody.replaceChildren();
      const nameField = formField('name', 'Smartlist Name', item?.name || '', {required: true});
      const match = document.createElement('input');
      match.type = 'checkbox';
      match.checked = item?.smart.match !== 'any';
      const matchLabel = document.createElement('label');
      matchLabel.className = 'ml-match';
      matchLabel.append(match, 'Match all conditions');
      formBody.append(matchLabel);
      const list = document.createElement('fieldset');
      list.className = 'ml-rules';
      const legend = document.createElement('legend');
      legend.textContent = 'Rules';
      list.append(legend);
      formBody.append(list);
      const toolbar = document.createElement('div');
      toolbar.className = 'ml-rule-actions';
      const add = makeButton('Add rule', 'plus');
      const tally = document.createElement('output');
      tally.setAttribute('aria-live', 'polite');
      toolbar.append(add, tally);
      formBody.append(toolbar);
      dialogNote('Clear “Match all conditions” to match any rule. Smartlists update as tracks or tags change. You cannot manually add or reorder tracks.');
      const controls = [];
      function config() {
        return {
          match: match.checked ? 'all' : 'any',
          rules: controls.map(({field, operator, value}) => ({
            field: field.value,
            operator: operator.value,
            value: numericRules.has(field.value) ? value.valueAsNumber : value.value.trim()
          }))
        };
      }
      function updateRules() {
        const smart = config();
        for (const [i, row] of controls.entries()) {
          row.field.setAttribute('aria-label', `Rule ${i + 1} field`);
          row.operator.setAttribute('aria-label', `Rule ${i + 1} operator`);
          row.value.setAttribute('aria-label', `Rule ${i + 1} value`);
          row.remove.setAttribute('aria-label', `Remove rule ${i + 1}`);
          row.remove.disabled = controls.length === 1;
        }
        if (smart.rules.some(rule => rule.value === '' || Number.isNaN(rule.value))) {
          tally.value = 'Enter each rule value';
          return;
        }
        let count = 0;
        for (const track of library.values()) if (smartMatches(track, smart)) count++;
        tally.value = `Matches: ${count}`;
      }
      function appendRule(rule = {field: 'genre', operator: 'contains', value: ''}) {
        const row = document.createElement('div');
        row.className = 'ml-rule';
        const field = choose('Rule field', ruleFields.map(([key, label]) => [key, label]));
        field.value = rule.field;
        const operator = choose('Rule operator', []);
        const value = document.createElement('input');
        value.required = true;
        const remove = makeButton('', 'close');
        const entry = {field, operator, value, remove};
        function updateField(chosen, initial) {
          operator.replaceChildren(...operators(field.value).map(([key, label]) => new Option(label, key)));
          if (chosen) operator.value = chosen;
          value.type = numericRules.has(field.value) ? 'number' : 'text';
          if (value.type === 'number') {
            value.step = field.value === 'rating' ? '1' : 'any';
            value.min = '0';
            if (field.value === 'rating') value.max = '5';
            else value.removeAttribute('max');
          }
          value.value = initial;
          value.setCustomValidity('');
        }
        updateField(rule.operator, rule.value);
        field.addEventListener('change', () => { updateField(null, ''); updateRules(); });
        operator.addEventListener('change', updateRules);
        value.addEventListener('input', updateRules);
        remove.addEventListener('click', () => {
          const at = controls.indexOf(entry);
          controls.splice(at, 1);
          row.remove();
          updateRules();
          controls[Math.min(at, controls.length - 1)].field.focus();
        });
        row.append(field, operator, value, remove);
        controls.push(entry);
        list.append(row);
        updateRules();
        return field;
      }
      if (item) for (const rule of item.smart.rules) appendRule(rule);
      else appendRule();
      add.addEventListener('click', () => appendRule().focus());
      match.addEventListener('change', updateRules);
      showDialog(item ? 'Edit Smartlist' : 'Create Smartlist', item ? 'Save' : 'Create', data => {
        const name = validListName(nameField, data.get('name'), item?.id);
        if (!name) return false;
        const smart = config();
        const blank = smart.rules.findIndex(rule => rule.value === '');
        if (blank !== -1) {
          const field = controls[blank].value;
          field.setCustomValidity('Enter a rule value.');
          field.reportValidity();
          return false;
        }
        if (item) project.updateSmartlist(item.id, name, smart);
        else {
          const id = project.createSmartlist(name, smart);
          if (!id) return false;
          expanded.add('playlists');
          navigate(playlistSource(id));
        }
        notify(item ? `Saved ${name}` : `Created ${name}`);
        return true;
      });
    }

    function exportDialog(item) {
      formBody.replaceChildren();
      const format = choose('Playlist file format', [['json', 'Mix Booth playlist (.mixbooth.json)'], ['html', 'Readable track list (.html)']]);
      const label = document.createElement('label');
      label.append('File format', format);
      formBody.append(label);
      const note = dialogNote('');
      function reflect() {
        note.textContent = format.value === 'json'
          ? 'Keeps playlist order and refers to tracks by their IDs in this collection. No audio is included. Import this file into the same library. Traktor NML and M3U are not supported.'
          : 'Creates a standalone table of titles, artists, tempo, key and track lengths. This page does not contain playable audio and cannot be imported.';
      }
      format.addEventListener('change', reflect);
      reflect();
      showDialog('Export Playlist', 'Export', () => {
        const {name, data, type} = MB.playlistFile.encode(item, library, format.value);
        download(name, data, type);
        notify(`Exported ${item.name}`);
        return true;
      });
    }

    function importDialog(dropped) {
      formBody.replaceChildren();
      const input = formField('playlist', 'Playlist File');
      input.type = 'file';
      input.accept = `${MB.playlistFile.extension},application/json`;
      input.required = !dropped;
      if (dropped) dialogNote(`Dropped file: ${dropped.name}`);
      dialogNote('Select a Mix Booth playlist exported from this library. All referenced tracks must already be in Track Collection. NML, M3U and audio files cannot be imported here.');
      const error = dialogNote('', 'ml-format-error');
      error.setAttribute('role', 'alert');
      showDialog('Import Playlist', 'Import', async () => {
        error.textContent = '';
        let playlist;
        try {
          playlist = await MB.playlistFile.read(input.files[0] || dropped, library);
        } catch (failure) {
          error.textContent = failure.message;
          return false;
        }
        const {name: original, ids} = playlist;
        const names = new Set(project.playlists().map(item => normalized(item.name)));
        let name = original;
        for (let n = 1; names.has(normalized(name)); n++) name = `${original} (imported${n === 1 ? '' : ` ${n}`})`;
        const id = project.createPlaylist(name, ids);
        if (!id) return false;
        expanded.add('playlists');
        navigate(playlistSource(id));
        notify(`Imported ${name} · ${ids.length} ${ids.length === 1 ? 'track' : 'tracks'}`);
        return true;
      });
    }

    function openPicker() {
      if (!importBusy) picker.click();
    }

    async function importFiles(files, destination) {
      if (importBusy || !files.length) return;
      importBusy = true;
      const added = [];
      const failed = [];
      try {
        for (const file of files) {
          notify(`Importing ${file.name}…`);
          try {
            const record = await audio.importFile(file);
            if (destination?.startsWith('p:')) project.addTrack(destination.slice(2), record.id);
            added.push(record);
          } catch {
            failed.push(file.name);
          }
        }
        if (added.length) {
          navigate(destination || 'local');
          renderList();
          if (rows.some(row => row.key === added[0].id)) {
            select(added[0].id);
            rowButton(added[0].id).scrollIntoView({block: 'nearest', inline: 'nearest'});
          }
        }
        notify(`${added.length ? `Imported ${added.length} ${added.length === 1 ? 'track' : 'tracks'}` : 'No tracks imported'}${failed.length ? ` · Could not read ${failed.join(', ')}` : ''}`);
      } finally {
        importBusy = false;
      }
    }

    function markDrop(node, side = '') {
      if (dragMark && dragMark !== node) {
        dragMark.removeAttribute('data-drag-over');
        dragMark.removeAttribute('data-insert');
      }
      dragMark = node;
      if (!node) return;
      node.setAttribute('data-drag-over', '');
      if (side) node.dataset.insert = side;
      else node.removeAttribute('data-insert');
    }

    function dropTarget(event) {
      const target = event.target;
      if (event.dataTransfer.types.includes('Files')) return target.closest('[data-smart], [data-drop], .ml-scroll, .ml-tree');
      if (!event.dataTransfer.types.includes(mime) && !dragId) return null;
      const item = staticPlaylist();
      return target.closest('.ml-preview, [data-drop]') || (item && !view().sort ? target.closest('[data-row]') || target.closest('.ml-scroll') : null);
    }

    function rowSide(event, tr) {
      const rect = tr.getBoundingClientRect();
      return event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    }

    container.addEventListener('dragover', event => {
      const target = dropTarget(event);
      if (!target) return markDrop(null);
      event.preventDefault();
      if (target.hasAttribute('data-smart') || (target === list && playlist()?.smart)) {
        event.dataTransfer.dropEffect = 'none';
        return markDrop(null);
      }
      const isRow = !!target.dataset.row;
      event.dataTransfer.dropEffect = isRow && staticPlaylist()?.tracks.includes(dragId) ? 'move' : 'copy';
      markDrop(target, isRow ? rowSide(event, target) : '');
    });
    container.addEventListener('dragleave', event => {
      if (!container.contains(event.relatedTarget)) markDrop(null);
    });
    container.addEventListener('drop', event => {
      const target = dropTarget(event);
      markDrop(null);
      if (!target) return;
      event.preventDefault();
      if (target.hasAttribute('data-smart') || (target === list && playlist()?.smart)) {
        notify('Smartlist rules determine which tracks appear. Import audio into Track Collection instead.');
        return;
      }
      const destination = target.dataset.drop;
      if (event.dataTransfer.files.length) {
        const files = [...event.dataTransfer.files];
        const manifests = files.filter(file => /[.](json|m3u8?|nml)$/i.test(file.name));
        if (manifests.length) {
          if (files.length !== 1 || destination !== 'new-playlist') notify('Drop one Mix Booth playlist file on the Playlists folder.');
          else importDialog(manifests[0]);
        } else {
          void importFiles(files, destination?.startsWith('p:') ? destination : null);
        }
        return;
      }
      const id = event.dataTransfer.getData(mime) || event.dataTransfer.getData('text/plain');
      const track = library.get(id);
      if (!track) return;
      if (target === preview) loadPreview(id);
      else if (destination === 'new-playlist') playlistDialog('create', null, id);
      else if (destination) {
        const listItem = project.playlists().find(item => playlistSource(item.id) === destination);
        if (listItem?.tracks && !listItem.tracks.includes(id)) changePlaylist(listItem.id, track);
      } else {
        const item = staticPlaylist();
        const from = item.tracks.indexOf(id);
        const over = target.dataset.track;
        if (id === over) return;
        const at = over ? item.tracks.indexOf(over) + (rowSide(event, target) === 'after' ? 1 : 0) : item.tracks.length;
        if (from === -1) changePlaylist(item.id, track, at > 0 ? item.tracks[at - 1] : null);
        else {
          const next = at > from ? at - 1 : at;
          if (next !== from) movePlaylistTrack(item, track, next);
        }
      }
    });
    body.addEventListener('dragstart', event => {
      const row = event.target.closest('[data-track]');
      if (!row) return;
      select(row.dataset.row);
      dragId = row.dataset.track;
      event.dataTransfer.effectAllowed = 'copyMove';
      event.dataTransfer.setData(mime, dragId);
      event.dataTransfer.setData('text/plain', dragId);
    });
    body.addEventListener('dragend', () => {
      dragId = '';
      markDrop(null);
    });

    container.addEventListener('click', event => {
      const button = event.target.closest('button');
      const tr = event.target.closest('[data-row]');
      if (tr) {
        select(tr.dataset.row);
        rowButton(tr.dataset.row)?.focus({preventScroll: true});
      }
      if (!button) return;
      if (button.dataset.source) navigate(button.dataset.source);
      if (button.dataset.branch) toggleBranch(button.dataset.branch);
      if (button.dataset.command === 'new-playlist') playlistDialog('create');
      if (button.dataset.command === 'import') openPicker();
      if ('sort' in button.dataset) {
        suspendDraft();
        const state = view();
        const key = button.dataset.sort;
        state.direction = key && key === state.sort ? -state.direction : 1;
        state.sort = key;
        renderList({newHeader: true});
      }
      if (button === clear) {
        search.value = '';
        search.dispatchEvent(new Event('input'));
        search.focus();
      }
      if (button === play) {
        if (audio.getPreview().playing) audio.previewPause();
        else playPreview();
      }
      if (button === device) {
        const listening = audio.getMixer().device === 'cue';
        audio.setMixer({device: listening ? 'master' : 'cue'});
        notify(listening ? 'This Device · Master' : 'This Device · Headphones Cue');
      }
      if (button === actions) {
        const commands = trackCommands(pickedTrack());
        if (commands.length) commands.push(null);
        commands.push(['Import Music Files…', openPicker, importBusy], ...playlistCommands());
        const item = playlist();
        if (item) commands.push(null, ...sourceCommands({dataset: {source}}));
        openMenu(commands, actions);
      }
      if (button.dataset.menuIndex !== undefined) {
        const command = menuCommands[Number(button.dataset.menuIndex)];
        closeMenu(true);
        command[1]();
      }
    });
    container.addEventListener('contextmenu', event => {
      const tr = event.target.closest('[data-row]');
      const button = event.target.closest('.ml-node button, .ml-favorites button');
      if (tr) {
        event.preventDefault();
        select(tr.dataset.row);
        openMenu(trackCommands(library.get(tr.dataset.track)), rowButton(tr.dataset.row), event);
      } else if (button) {
        const commands = sourceCommands(button);
        if (!commands.length) return;
        event.preventDefault();
        openMenu(commands, button, event);
      }
    });
    body.addEventListener('dblclick', event => {
      const tr = event.target.closest('[data-row]');
      if (!tr) return;
      if (event.target.closest('[data-field]:not([data-field="title"])')) metadataDialog(library.get(tr.dataset.track));
      else loadPreview(tr.dataset.track);
    });
    container.addEventListener('keydown', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (menu.contains(button)) {
        const items = [...menu.querySelectorAll('button:not(:disabled)')];
        const index = items.indexOf(button);
        if (event.key === 'Escape' || event.key === 'Tab') {
          if (event.key === 'Escape') event.preventDefault();
          closeMenu(true);
        } else if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + items.length + (event.key === 'ArrowUp' ? -1 : 1)) % items.length]?.focus();
        }
        return;
      }
      if (button.dataset.trackFocus !== undefined) {
        const at = rows.findIndex(row => row.key === button.closest('[data-row]').dataset.row);
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10') || event.key === 'Enter') {
          event.preventDefault();
          openMenu(trackCommands(rows[at].track), button);
          return;
        }
        const offset = {ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10}[event.key];
        if (offset || event.key === 'Home' || event.key === 'End') {
          event.preventDefault();
          const next = rows[event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, at + offset))];
          select(next.key);
          rowButton(next.key)?.focus();
        }
      } else if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
        const commands = sourceCommands(button);
        if (commands.length) {
          event.preventDefault();
          openMenu(commands, button);
        }
      }
    });
    document.addEventListener('pointerdown', event => {
      if (!menu.hidden && !menu.contains(event.target)) closeMenu(false);
    });
    container.addEventListener('focusin', event => {
      if (event.target.closest('.ml-menu, dialog, .ml-editor, .ml-draft-bar')) return;
      const target = event.target;
      lastBrowserFocus = target.dataset.trackFocus !== undefined ? {row: target.closest('[data-row]').dataset.row} : {target};
    });
    search.addEventListener('input', () => {
      suspendDraft();
      view().query = search.value;
      clear.disabled = !search.value;
      list.scrollTop = 0;
      renderList();
    });
    search.addEventListener('keydown', event => {
      if (event.key === 'Enter' && source !== 'collection' && source !== 'recordings') {
        event.preventDefault();
        const {query, field: tag} = view();
        navigate('collection');
        view().field = field.value = tag;
        search.value = query;
        search.dispatchEvent(new Event('input'));
        return;
      }
      if (event.key === 'ArrowDown' && rows.length) {
        event.preventDefault();
        const next = selectedRow() || rows[0];
        select(next.key);
        rowButton(next.key)?.focus();
      }
    });
    field.addEventListener('change', () => {
      view().field = field.value;
      list.scrollTop = 0;
      renderList();
    });
    seek.addEventListener('input', () => {
      audio.previewSeek(Number(seek.value));
      updatePreview();
    });
    picker.addEventListener('change', () => {
      const files = [...picker.files];
      picker.value = '';
      void importFiles(files);
    });
    form.addEventListener('input', event => event.target.setCustomValidity?.(''));
    dialog.querySelector('[data-cancel]').addEventListener('click', () => { if (!dialogBusy) dialog.close(); });
    dialog.addEventListener('cancel', event => { if (dialogBusy) event.preventDefault(); });
    dialog.addEventListener('close', () => {
      operation = null;
      if (!container.contains(document.activeElement)) (rowButton(view().selected) || search).focus({preventScroll: true});
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!operation || dialogBusy) return;
      const outcome = operation(new FormData(form));
      if (typeof outcome === 'boolean') {
        if (outcome) dialog.close();
        return;
      }
      const save = dialog.querySelector('[data-save]');
      dialogBusy = true;
      save.disabled = true;
      dialog.setAttribute('aria-busy', 'true');
      try {
        if (await outcome) dialog.close();
      } finally {
        dialogBusy = false;
        save.disabled = false;
        dialog.removeAttribute('aria-busy');
        if (dialog.open) formBody.querySelector('input[type=file]')?.focus();
      }
    });

    function refreshProjectViews() {
      if (treeChange) return;
      treeChange = true;
      queueMicrotask(() => {
        treeChange = false;
        const focused = document.activeElement;
        const nav = tree.contains(focused) ? tree : favorites.contains(focused) ? favorites : null;
        const id = focused.dataset?.source;
        const branch = focused.dataset?.branch;
        const command = focused.dataset?.command;
        if (source.startsWith('p:') && !playlist()) navigate('collection');
        renderTree();
        accentSource();
        renderList();
        if (nav) {
          let replacement;
          if (id) replacement = nav.querySelector(`[data-source="${CSS.escape(id)}"]`);
          else if (branch) replacement = nav.querySelector(`.${focused.className}[data-branch="${CSS.escape(branch)}"]`);
          else if (command) replacement = nav.querySelector(`[data-command="${CSS.escape(command)}"]`);
          replacement?.focus({preventScroll: true});
        }
        const track = library.get(previewId);
        if (track) previewTitle.textContent = [track.artist, track.title].filter(Boolean).join(' · ');
        search.placeholder = `Search ${describeSource()}`;
      });
    }
    events.addEventListener('project', refreshProjectViews);
    function updateDevice() {
      const listening = audio.getMixer().device === 'cue';
      const label = listening ? 'Listen to Master' : 'Listen to Headphones Cue';
      device.setAttribute('aria-pressed', String(listening));
      device.setAttribute('aria-label', label);
      device.title = label;
    }

    events.addEventListener('transport', event => {
      const {reason} = event.detail;
      updatePreview();
      if (reason === 'mixer') updateDevice();
      if ((reason === 'load' || reason === 'deck-type') && source !== 'recordings') renderList();
    });
    events.addEventListener('tick', updatePreview);
    events.addEventListener('history', ({detail}) => {
      if (detail === null) refreshProjectViews();
      else if (source !== 'recordings') renderList();
    });
    events.addEventListener('recording', () => {
      if (source === 'recordings') renderList();
    });
    events.addEventListener('layout', () => {
      if (MB.getLayout() !== draft?.origin.layout) suspendDraft();
      closeMenu(false);
      container.dataset.browserLayout = MB.getLayout();
      const focus = lastBrowserFocus;
      if (document.activeElement === document.body && focus) {
        (focus.row ? rowButton(focus.row) : focus.target?.isConnected ? focus.target : null)?.focus({preventScroll: true});
      }
    });
    new ResizeObserver(renderWave).observe(canvas);

    view().selected = library.has('glass-circuit') ? 'glass-circuit' : '';
    previewId = Symbol();
    container.dataset.browserLayout = MB.getLayout();
    notify('Ready…');
    clear.disabled = true;
    renderTree();
    accentSource();
    renderList();
    updatePreview();
    updateDevice();
  };
})();
