(() => {
  'use strict';

  const orbit = window.Orbit ??= {};
  const apps = {
    bracken: {title: 'Bracken', kind: 'tv', art: 'media/app-bracken.svg'},
    folio: {title: 'Folio', kind: 'tv', art: 'media/app-folio.svg'},
    local: {title: 'Local Video', kind: 'tv', art: 'media/app-local-video.svg'},
    album: {title: 'Album', kind: 'mobile', art: 'media/app-album.svg'},
    music: {title: 'Music', kind: 'mobile', art: 'media/app-music.svg'},
  };
  const film = (id, title, genre, description) => ({
    title, genre, description, duration: 36, art: `media/${id}.svg`, src: `media/${id}.mp4`,
  });
  const films = {
    harbour: film('harbour', 'Pelagic', 'Coastal short', 'Beyond the breakwater, a low sun traces the edge of a working harbour.'),
    'night-train': film('night-train', 'The Night Train', 'Night recording', 'One carriage crosses the valley after the stations have gone quiet.'),
    ridge: film('ridge', 'Above the Treeline', 'Landscape short', 'The last trees give way to exposed ridges and shifting banks of cloud.'),
    tidal: film('tidal', 'Low Tide', 'Coastal short', 'At the estuary’s lowest ebb, the channels of water redraw the shore.'),
    orbit: film('orbit', 'The Far Ring', 'Animation', 'A slow pass around a distant ringed world, lit by a single pale star.'),
    market: film('market', 'Market at Dusk', 'Street recording', 'Lights come on under the awnings as the stalls close for the night.'),
  };
  const providers = {
    'bracken-channel': {title: 'Bracken', appId: 'bracken', filmIds: ['harbour', 'ridge', 'tidal', 'market', 'night-train', 'orbit']},
    'local-channel': {title: 'Local Video', appId: 'local', filmIds: ['night-train', 'market', 'orbit', 'tidal', 'harbour']},
  };
  const inputs = {
    hdmi1: {title: 'HDMI 1', connected: true, filmId: 'ridge'},
    hdmi2: {title: 'HDMI 2', connected: false},
  };
  const category = (id, kind, title, itemIds = []) => ({
    id, kind, title, itemIds, visible: true, icon: true, showTitle: true,
    grid: false, sliding: false, size: 'medium', sort: 'custom',
  });
  function defaults() {
    return {
      categories: [
        category('tv', 'tv', 'TV Apps', ['bracken', 'folio', 'local']),
        category('mobile', 'mobile', 'Mobile Apps', ['album', 'music']),
        category('watch-next', 'watch-next', 'Watch Next'),
        category('bracken-channel', 'provider', 'Bracken'),
        category('local-channel', 'provider', 'Local Video'),
        category('now-playing', 'now-playing', 'Now Playing'),
        category('inputs', 'inputs', 'Inputs', Object.keys(inputs)),
      ],
      channels: {
        'bracken-channel': {visible: true, limit: providers['bracken-channel'].filmIds.length},
        'local-channel': {visible: true, limit: providers['local-channel'].filmIds.length},
        'watch-next': {visible: true},
      },
      appearance: {rememberFocus: true, fixedRow: false, hideAbove: false, showNotifications: true,
        spacing: 16, inactiveOpacity: .76, glow: 'soft', wallpaper: 'estuary'},
      defaultCategory: 'tv', appLabels: {}, inputLabels: {},
      access: {pin: '1234', lockedTargets: []}, remote: {action: 'inputs'}, wakeTarget: {kind: 'home'},
      watchNextPerApp: {},
    };
  }

  const storageKey = 'orbit-tv.full-app.v1';
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    // Standalone file origins can be denied storage by the browser.
  }
  const base = defaults();
  const prefs = {...base, ...saved?.prefs};
  for (const group of ['appearance', 'access', 'remote', 'wakeTarget']) {
    prefs[group] = {...base[group], ...saved?.prefs?.[group]};
  }
  for (const [id, entry] of Object.entries(base.channels)) {
    prefs.channels[id] = {...entry, ...saved?.prefs?.channels?.[id]};
  }
  const emptyFilm = {position: 0, providerId: null, completed: false, bookmarked: false, touched: 0};
  const ledger = saved?.ledger ?? {
    'night-train': {...emptyFilm, position: 7.5, providerId: 'local-channel', touched: 1},
    harbour: {...emptyFilm, position: 12, providerId: 'bracken-channel', touched: 2},
  };
  let sequence = Math.max(0, ...Object.values(ledger).map(entry => entry.touched));

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({prefs, ledger}));
    } catch {
      // The study still works for the current session without browser storage.
    }
  }
  function filmState(filmId) {
    return ledger[filmId] ?? emptyFilm;
  }
  function toggleBookmark(filmId) {
    const entry = ledger[filmId] ??= {...emptyFilm};
    entry.bookmarked = !entry.bookmarked;
    save();
    return entry.bookmarked;
  }
  function stopFilm(filmId, providerId, position, completed) {
    const entry = ledger[filmId] ??= {...emptyFilm};
    if (entry.providerId === providerId && entry.position === position && entry.completed === completed) return;
    Object.assign(entry, {providerId, position, completed, touched: ++sequence});
    save();
  }
  function watchNext() {
    const counts = {};
    const entries = [];
    for (const [filmId, {position, providerId, completed}] of Object.entries(ledger).sort((a, b) => b[1].touched - a[1].touched)) {
      if (completed || position <= 0) continue;
      const appId = providers[providerId].appId;
      const count = counts[appId] ?? 0;
      if (count >= (prefs.watchNextPerApp[appId] ?? Infinity)) continue;
      counts[appId] = count + 1;
      entries.push({filmId, position});
    }
    return entries;
  }

  orbit.model = {apps, films, providers, inputs, prefs, save, filmState, toggleBookmark, stopFilm, watchNext};
  orbit.commands ??= {};
})();
