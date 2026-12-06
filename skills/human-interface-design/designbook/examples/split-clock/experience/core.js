(() => {
  'use strict';

  const { races: samples, athletes, groups, example } = window.SplitClockFixtures;
  const key = 'split-clock.experience.v1';
  const defaults = { role: 'coach', athleteId: athletes[0].id, facing: 'environment', pool: 'LCM' };
  const listeners = new Map();
  const entries = new Map();
  const media = new Map();
  const mounts = Object.fromEntries(['learn', 'record', 'gallery', 'settings', 'editor', 'compare'].map(name => [name, document.getElementById(name)]));
  const buttons = [...document.querySelectorAll('.sc-tabs [data-tab]')];
  let stored;
  const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16).padStart(8, '0')).join('');
  let metadataAvailable = true;
  let videoStore = 'opening';
  try { stored = JSON.parse(localStorage.getItem(key)); } catch { metadataAvailable = false; }
  const state = { imports: [], drafts: {}, results: {}, settings: defaults, ...stored };
  state.settings = { ...defaults, ...state.settings };
  let tab = '';
  let raceId = null;

  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  }
  freeze(athletes);
  freeze(groups);
  freeze(example);
  function register(race) {
    entries.set(race.id, freeze(race));
  }
  samples.forEach(register);

  function on(name, handler) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    const set = listeners.get(name);
    set.add(handler);
    return () => set.delete(handler);
  }
  function emit(name, ...values) {
    for (const handler of listeners.get(name) ?? []) handler(...values);
  }
  function persist() {
    try {
      const transient = new Set(state.imports.filter(entry => entry.clip.file && media.get(entry.clip.id)?.durable === false).map(entry => entry.id));
      const durable = map => Object.fromEntries(Object.entries(map).filter(([id]) => !transient.has(id)));
      localStorage.setItem(key, JSON.stringify(transient.size ? {
        ...state,
        imports: state.imports.filter(entry => !transient.has(entry.id)),
        drafts: durable(state.drafts),
        results: durable(state.results)
      } : state));
      metadataAvailable = true;
    } catch {
      metadataAvailable = false;
    }
    return metadataAvailable;
  }
  function settings() { return { ...state.settings }; }
  function scoped(race) {
    return race && (state.settings.role === 'coach' || race.athleteId === state.settings.athleteId);
  }
  function races() { return [...entries.values()].filter(scoped); }
  function race(id) {
    const entry = entries.get(id);
    return scoped(entry) ? entry : null;
  }
  function activeRace() { return race(raceId); }
  function draft(id) {
    const entry = race(id);
    if (!entry) return null;
    const saved = draftFor(entry);
    return saved ? structuredClone(saved) : { clipId: entry.clip.id, playhead: 0, focus: null };
  }
  function hasDraft(id) {
    return draftFor(race(id))?.dirty === true;
  }
  function draftFor(entry) {
    if (!entry) return null;
    const saved = state.drafts[entry.id];
    return saved?.clipId === entry.clip.id ? saved : null;
  }
  function saveDraft(id, patch) {
    const entry = race(id);
    if (!entry || (patch.clipId && patch.clipId !== entry.clip.id)) return false;
    const previous = draftFor(entry);
    const updated = { playhead: 0, focus: null, ...previous, ...structuredClone(patch), clipId: entry.clip.id };
    state.drafts[id] = updated;
    persist();
    if ((previous?.dirty === true) !== (updated.dirty === true)) emit('library');
    return true;
  }
  function result(id) { return race(id) && state.results[id] ? structuredClone(state.results[id]) : null; }
  function saveResult(id, analysis) {
    const entry = race(id);
    if (!entry || (analysis.clipId && analysis.clipId !== entry.clip.id)) return false;
    state.results[id] = { ...structuredClone(analysis), clipId: entry.clip.id };
    persist();
    emit('library');
    return true;
  }
  function show(name, id = raceId) {
    if (!mounts[name]) return;
    const previous = tab;
    if (previous === 'editor' && (name !== 'editor' || id !== raceId)) emit('leaveRace', activeRace());
    raceId = id;
    tab = name;
    for (const [key, mount] of Object.entries(mounts)) mount.hidden = key !== name;
    for (const button of buttons) {
      if (button.dataset.tab === (name === 'editor' || name === 'compare' ? 'gallery' : name)) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    if (name !== previous) emit('tab', name);
  }
  function go(name) {
    if (name === 'editor' || name === 'compare') return;
    show(name);
    mounts[name]?.querySelector('.sc-bar h1')?.focus({ preventScroll: true });
    if (name === 'gallery') emit('gallery', raceId);
  }
  function openRace(id) {
    const entry = race(id);
    if (!entry) return;
    show('editor', id);
    emit('race', entry);
  }
  function openCompare(id) {
    const entry = race(id);
    if (!entry) return;
    const origin = tab === 'editor' ? 'editor' : 'gallery';
    show('compare', id);
    emit('compare', entry, origin);
  }
  function openLesson(id, lapIndex) {
    const entry = race(id);
    if (!entry) return;
    show('learn', id);
    emit('lesson', entry, lapIndex);
  }
  function openGroup(id) {
    const group = groups.find(item => item.id === id);
    const allowed = state.settings.role === 'coach' || athletes.some(item => item.id === state.settings.athleteId && item.groupId === id);
    if (!group || !allowed) return;
    show('learn');
    emit('group', group);
  }
  function updateSettings(patch) {
    const previous = state.settings;
    state.settings = { ...state.settings, ...patch };
    persist();
    emit('settings', settings(), previous);
    emit('library');
  }

  function openStorage() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('split-clock-video-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('clips', { keyPath: 'id' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => reject(request.error);
    });
  }
  let db;
  function storageOp(mode, action) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('clips', mode);
      const request = action(transaction.objectStore('clips'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  }
  function keepMedia({ id, blob, name, date, marks = [] }) {
    const item = { id, name, date, marks, src: URL.createObjectURL(blob), durable: true };
    media.set(id, item);
    return item;
  }
  function restoreImports() {
    for (const saved of state.imports) {
      const src = saved.clip.file ? media.get(saved.clip.id)?.src : saved.clip.src;
      register({ ...saved, clip: { ...saved.clip, src: src ?? null } });
    }
  }
  const ready = openStorage().then(async opened => {
    db = opened;
    for (const item of await storageOp('readonly', table => table.getAll())) keepMedia(item);
    videoStore = 'available';
  }).catch(() => {
    db = null;
    videoStore = 'unavailable';
  }).finally(() => {
    restoreImports();
    emit('library');
  });

  async function storeClip(blob, name, marks = []) {
    await ready;
    const id = newId();
    const date = new Date().toISOString();
    const record = { id, blob, name, date, marks };
    const item = keepMedia(record);
    try {
      if (!db) throw new Error('Local video storage is unavailable');
      await storageOp('readwrite', table => table.put(record));
    } catch {
      item.durable = false;
    }
    emit('library');
    return item;
  }
  function pendingClips() {
    if (state.settings.role !== 'coach') return [];
    const used = new Set(state.imports.map(entry => entry.clip.id));
    return [...media.values()].filter(item => !used.has(item.id)).sort((a, b) => b.date.localeCompare(a.date));
  }
  async function discardClip(id) {
    const item = pendingClips().find(clip => clip.id === id);
    if (!item) return;
    if (item.durable) await storageOp('readwrite', table => table.delete(id));
    URL.revokeObjectURL(item.src);
    media.delete(id);
    emit('library');
  }
  function addRace(values, source) {
    const athlete = athletes.find(item => item.id === values.athleteId);
    const id = `local-${newId()}`;
    const clip = source.id ? { id: source.id, file: true, poster: source.poster, source: 'local-video' }
      : { id: `${id}-clip`, src: source.src, poster: source.poster, fps: source.fps, source: 'original-study' };
    const saved = { ...values, id, groupId: athlete.groupId, date: new Date().toISOString().slice(0, 10), clip };
    state.imports.push(saved);
    const durable = persist() && (!source.id || source.durable);
    register({ ...saved, clip: { ...clip, src: source.src } });
    emit('library');
    return { id, durable };
  }
  function storageStatus() {
    return { videoStore, metadataAvailable, clips: media.size, sessionOnly: [...media.values()].filter(item => !item.durable).length };
  }

  window.SplitClock = {
    mounts, on, go, openRace, openCompare, openLesson, openGroup, activeRace,
    races, race, draft, hasDraft, saveDraft, result, saveResult,
    athletes: () => athletes, groups: () => groups, settings, updateSettings,
    example, ready, storageStatus, storeClip, pendingClips, discardClip, addRace
  };
  for (const button of buttons) button.addEventListener('click', () => go(button.dataset.tab));
  document.addEventListener('DOMContentLoaded', () => {
    go('gallery');
    if (mounts.gallery.hidden || !document.getElementById('gallery-list').firstElementChild) return;

    let suspended = false;
    document.addEventListener('play', event => {
      if (suspended && event.target instanceof HTMLVideoElement && !event.target.srcObject) event.target.pause();
    }, true);
    window.StudioApp?.connect({
      id: 'split-clock',
      onState({ active, visible }) {
        suspended = !active || !visible;
        if (!suspended) return;
        emit('suspendMedia');
        for (const video of document.querySelectorAll('video')) {
          if (!video.srcObject) video.pause();
        }
      }
    });
  }, { once: true });
  window.addEventListener('pagehide', () => {
    if (tab === 'editor') emit('leaveRace', activeRace());
  });
})();
