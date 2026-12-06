(() => {
  const MB = window.MixBooth = {
    events: new EventTarget(),
    el: id => document.getElementById(id),
    announce(message) {
      MB.el('booth-status').textContent = message;
    }
  };
  const prefix = 'mix-booth-study/v1/';
  const historyPrefix = 'history/';
  const problems = new Map();
  const emit = (type, detail) => MB.events.dispatchEvent(new CustomEvent(type, { detail }));

  function storageProblem(key, text) {
    if (problems.get(key) === text) return;
    problems.set(key, text);
    emit('storage', text);
  }
  function read(key, fallback) {
    try {
      const saved = localStorage.getItem(prefix + key);
      return saved === null ? fallback : JSON.parse(saved);
    } catch {
      storageProblem(key, 'Saved local data could not be opened. This window can still be used.');
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(prefix + key, JSON.stringify(value));
    } catch {
      storageProblem(key, 'Local storage is unavailable. Changes may not survive closing this window.');
    }
  }

  const initial = {
    metadata: {},
    cues: { 'glass-circuit': { 3: { time: 8 * 4 * 60 / 125, name: 'Breakdown', type: 'cue' } } },
    grids: {},
    playlists: [{ id: 'preparation', name: 'Preparation', tracks: [] }]
  };
  const project = read('project', initial) ?? initial;
  const workspace = read('workspace', {}) ?? {};
  const undo = [];
  const openedAt = Date.now();
  const session = { id: crypto.randomUUID(), name: new Date(openedAt).toLocaleString(), openedAt, entries: [] };
  const sessionKey = historyPrefix + session.id;

  function archivedHistory() {
    const saved = [];
    try {
      const storage = localStorage;
      const keyPrefix = prefix + historyPrefix;
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key?.startsWith(keyPrefix) || key === prefix + sessionKey) continue;
        const archive = read(key.slice(prefix.length), null);
        if (archive) saved.push(archive);
      }
    } catch {
      storageProblem('history', 'Saved local data could not be opened. This window can still be used.');
    }
    saved.sort((a, b) => b.openedAt - a.openedAt || a.id.localeCompare(b.id));
    const counts = new Map();
    for (const { name } of saved) counts.set(name, (counts.get(name) ?? 0) + 1);
    const ordinals = new Map();
    for (let i = saved.length - 1; i >= 0; i--) {
      const archive = saved[i];
      const { name } = archive;
      if (counts.get(name) < 2) continue;
      const ordinal = (ordinals.get(name) ?? 0) + 1;
      ordinals.set(name, ordinal);
      archive.name = `${name} (${ordinal})`;
    }
    return saved;
  }
  window.addEventListener('storage', event => {
    if (event.key === null || (event.key?.startsWith(prefix + historyPrefix) && event.key !== prefix + sessionKey)) {
      emit('history', null);
    }
  });

  function edit(action, id, apply, restore) {
    apply();
    undo.push(() => {
      restore();
      write('project', project);
      emit('project', { action: 'undo', undone: action, id });
    });
    write('project', project);
    emit('project', { action, id });
    return true;
  }
  function editRecord(section, action, id, value) {
    const records = project[section];
    const previous = records[id];
    return edit(action, id, () => { records[id] = value; }, () => {
      if (previous === undefined) delete records[id];
      else records[id] = previous;
    });
  }
  function changeTracks(playlist, tracks) {
    if (playlist.tracks.length === tracks.length && tracks.every((id, index) => id === playlist.tracks[index])) return false;
    const previous = playlist.tracks;
    return edit('playlist', playlist.id, () => { playlist.tracks = tracks; }, () => { playlist.tracks = previous; });
  }
  function insertPlaylist(name, contents) {
    const id = `playlist-${crypto.randomUUID()}`;
    const playlist = { id, name, ...contents };
    edit('playlist', id, () => { project.playlists.push(playlist); }, () => {
      project.playlists.splice(project.playlists.indexOf(playlist), 1);
    });
    return id;
  }
  const copyRules = (match, rules) => ({ match, rules: rules.map(({ field, operator, value }) => ({ field, operator, value })) });
  const playlistById = id => project.playlists.find(playlist => playlist.id === id);
  const emptyCues = Object.freeze({});
  const editableTags = ['title', 'artist', 'release', 'genre', 'label', 'key', 'bpm', 'comment', 'rating', 'color'];

  function trackLoadBlock(deck, id, source = MB.audio.getDeck(deck)) {
    if (!source) return `Deck ${deck} is not available.`;
    if (source.type === 'remix') return `Deck ${deck} is a Remix Deck. Load a sample into one of its slots or change the deck type.`;
    if (source.trackId === id) return '';
    if (source.playing) return `Deck ${deck} is playing. Pause it to change the track.`;
    if (id === null) return '';
    if (!MB.library.has(id)) return 'This track is not available in the Collection.';
    if (source.type === 'stem' && !MB.audio.canStem(id)) return `This track has no Stem parts. Switch Deck ${deck} to Track Deck to load it.`;
    return '';
  }

  Object.assign(MB, {
    storageProblems: () => [...new Set(problems.values())],
    restoreWorkspace: () => ({ ...workspace }),
    saveWorkspace(patch) {
      Object.assign(workspace, patch);
      write('workspace', workspace);
    },
    trackLoadBlock,
    loadTrack(deck, id) {
      const source = MB.audio.getDeck(deck);
      const reason = trackLoadBlock(deck, id, source);
      if (reason) {
        MB.announce(reason);
        return false;
      }
      if (source.trackId === id) return true;
      return MB.audio.load(deck, id);
    },
    restoreProjectMetadata() {
      for (const [id, patch] of Object.entries(project.metadata)) {
        if (MB.library.has(id)) Object.assign(MB.library.get(id), patch);
      }
    }
  });

  const edits = MB.project = {
    undo() {
      if (!undo.length) return false;
      undo.pop()();
      return true;
    },
    canUndo: () => undo.length > 0,
    notes: id => MB.library.get(id)?.comment ?? '',
    saveNotes: (id, notes) => edits.updateMetadata(id, { comment: notes }),
    hotcues: id => project.cues[id] ?? emptyCues,
    setHotcue(id, slot, cue) {
      if (!MB.library.has(id) || !Number.isInteger(+slot) || slot < 1 || slot > 8) return false;
      const { time, name, type, end } = cue;
      return editRecord('cues', 'hotcue', id, {
        ...edits.hotcues(id), [slot]: end === undefined ? { time, name, type } : { time, name, type, end }
      });
    },
    clearHotcue(id, slot) {
      if (!edits.hotcues(id)[slot]) return false;
      const { [slot]: removed, ...remaining } = edits.hotcues(id);
      return editRecord('cues', 'hotcue', id, remaining);
    },
    beatgrid(id) {
      return project.grids[id] ?? { offset: 0, bpm: MB.library.get(id)?.bpm ?? 0 };
    },
    setBeatgrid(id, { offset, bpm }) {
      if (!MB.library.has(id)) return false;
      const before = edits.beatgrid(id);
      if (before.offset === offset && before.bpm === bpm) return false;
      return editRecord('grids', 'beatgrid', id, { offset, bpm });
    },
    updateMetadata(id, patch) {
      const track = MB.library.get(id);
      if (!track) return false;
      const changes = editableTags.filter(field => Object.hasOwn(patch, field) && patch[field] !== track[field]);
      if (!changes.length) return false;
      const previousTags = project.metadata[id];
      const tags = { ...previousTags };
      const previousValues = {};
      for (const field of changes) {
        tags[field] = patch[field];
        previousValues[field] = track[field];
      }
      return edit('metadata', id, () => {
        project.metadata[id] = tags;
        Object.assign(track, tags);
      }, () => {
        if (previousTags) project.metadata[id] = previousTags;
        else delete project.metadata[id];
        for (const field of changes) {
          if (previousValues[field] === undefined) delete track[field];
          else track[field] = previousValues[field];
        }
      });
    },
    playlists: () => project.playlists,
    addTrack(playlistId, id, afterId) {
      const playlist = playlistById(playlistId);
      if (!playlist || playlist.smart || !MB.library.has(id) || playlist.tracks.includes(id)) return false;
      const previous = playlist.tracks.indexOf(afterId);
      const index = afterId === null ? 0 : previous < 0 ? playlist.tracks.length : previous + 1;
      const tracks = playlist.tracks.slice();
      tracks.splice(index, 0, id);
      return changeTracks(playlist, tracks);
    },
    removeTrack(playlistId, id) {
      const playlist = playlistById(playlistId);
      if (!playlist || playlist.smart || !playlist.tracks.includes(id)) return false;
      return changeTracks(playlist, playlist.tracks.filter(trackId => trackId !== id));
    },
    moveTrack(playlistId, id, index) {
      const playlist = playlistById(playlistId);
      if (!playlist || playlist.smart) return false;
      const from = playlist.tracks.indexOf(id);
      if (from < 0 || !Number.isInteger(index)) return false;
      const tracks = playlist.tracks.slice();
      tracks.splice(from, 1);
      tracks.splice(Math.max(0, index), 0, id);
      return changeTracks(playlist, tracks);
    },
    createSmartlist(name, { match, rules }) {
      name = name.trim();
      if (!name || !rules.length) return null;
      return insertPlaylist(name, { smart: copyRules(match, rules) });
    },
    createPlaylist(name, trackIds = []) {
      name = name.trim();
      if (!name) return null;
      return insertPlaylist(name, {
        tracks: trackIds.length ? [...new Set(trackIds.filter(id => MB.library.has(id)))] : []
      });
    },
    updateSmartlist(id, name, { match, rules }) {
      const playlist = playlistById(id);
      name = name.trim();
      if (!playlist?.smart || !name || !rules.length) return false;
      const previous = { name: playlist.name, smart: playlist.smart };
      if (previous.name === name && previous.smart.match === match && previous.smart.rules.length === rules.length
        && previous.smart.rules.every(({ field, operator, value }, index) => {
          const rule = rules[index];
          return field === rule.field && operator === rule.operator && value === rule.value;
        })) return false;
      const smart = copyRules(match, rules);
      return edit('playlist', id, () => Object.assign(playlist, { name, smart }), () => Object.assign(playlist, previous));
    },
    renamePlaylist(id, name) {
      const playlist = playlistById(id);
      name = name.trim();
      if (!playlist || playlist.smart || id === 'preparation' || !name || playlist.name === name) return false;
      const previous = playlist.name;
      return edit('playlist', id, () => { playlist.name = name; }, () => { playlist.name = previous; });
    },
    removePlaylist(id) {
      const playlist = playlistById(id);
      if (!playlist || id === 'preparation') return false;
      const index = project.playlists.indexOf(playlist);
      return edit('playlist', id, () => { project.playlists.splice(index, 1); }, () => {
        project.playlists.splice(index, 0, playlist);
      });
    },
    history: () => session.entries,
    archivedHistory,
    bookPlayed(id, deck, startedAt, seconds) {
      if (session.entries.some(entry => entry.id === id && entry.deck === deck && entry.startedAt === startedAt)) return false;
      const entry = { id, deck, startedAt, seconds };
      const index = session.entries.findIndex(played => played.startedAt < startedAt);
      session.entries.splice(index < 0 ? session.entries.length : index, 0, entry);
      write(sessionKey, session);
      emit('history', entry);
      return true;
    }
  };

  MB.events.addEventListener('historyeligible', ({ detail }) => {
    const { trackId, deck, startedAt, seconds } = detail;
    edits.bookPlayed(trackId, deck, startedAt, seconds);
  });

  let importDatabase;
  function openImportDatabase() {
    return importDatabase ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(prefix + 'imports', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('tracks', { keyPath: 'metadata.id' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Import storage is busy'));
    });
  }
  async function importTransaction(mode, action) {
    const db = await openImportDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('tracks', mode);
      const request = action(tx.objectStore('tracks'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  MB.events.addEventListener('project', async ({ detail }) => {
    if (detail.action !== 'import' || !detail.file) return;
    const { id, title, artist, release, genre, label, bpm, key, color, comment, rating } = MB.library.get(detail.id);
    try {
      await importTransaction('readwrite', store => store.put({
        file: detail.file,
        metadata: { id, title, artist, release, genre, label, bpm, key, color, comment, rating }
      }));
    } catch {
      storageProblem('imports', 'Imported audio is available in this window only. Keep the original file to reimport it.');
    }
  });
  MB.restoreImportedAudio = async () => {
    try {
      const imports = await importTransaction('readonly', store => store.getAll());
      for (const { file, metadata } of imports) {
        if (MB.library.has(metadata.id)) continue;
        try {
          await MB.audio.restoreImport(file, metadata);
          const track = MB.library.get(metadata.id);
          Object.assign(track, project.metadata[metadata.id]);
          emit('project', { action: 'import', id: metadata.id });
        } catch {
          storageProblem('restore', 'Some saved audio could not be reopened. Reimport the original files to play them.');
        }
      }
    } catch {
      storageProblem('imports', 'Imported audio cannot be saved by this browser. Keep the original files to reimport them.');
    }
  };
})();
