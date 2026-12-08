(() => {
  'use strict';

  const {commands, model, shell, host} = window.Orbit;
  const {apps, films, providers} = model;
  const appProviders = {bracken: 'bracken-channel', local: 'local-channel'};
  const recordings = ['night-train', 'market'];
  const shots = {
    breakwater: {title: 'Last light at the breakwater', art: 'media/folio-breakwater.svg'},
    estuary: {title: 'The estuary', art: 'media/estuary.svg'},
    harbour: {title: 'Harbour mouth', art: films.harbour.art},
    window: {title: 'The west window', art: 'media/folio-window.svg'},
    market: {title: 'Under the awnings', art: films.market.art},
    train: {title: 'Valley crossing', art: films['night-train'].art},
  };
  const photoAlbums = {
    coast: {title: 'Along the Coast', date: '18 June', photos: ['breakwater', 'estuary', 'harbour']},
    light: {title: 'After the Light', date: '24 October', photos: ['window', 'market', 'train']},
  };
  const releases = {
    shorelines: {title: 'Shorelines', artist: 'Lark Signal', art: 'media/shorelines-cover.svg', tracks: ['afterimage', 'glass-jetty']},
    switchyard: {title: 'Switchyard', artist: 'Mica Terminal', art: 'media/switchyard-cover.svg', tracks: ['switchyard']},
  };
  const tracks = {
    afterimage: {title: 'Afterimage', releaseId: 'shorelines'},
    'glass-jetty': {title: 'Glass Jetty', releaseId: 'shorelines'},
    switchyard: {title: 'Switchyard', releaseId: 'switchyard'},
  };
  const suspended = new Map();
  const sessions = new Set();
  const time = value => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
  const key = item => `app:${item}`;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function image(src, alt = '') {
    const node = el('img');
    node.src = src;
    node.alt = alt;
    node.draggable = false;
    return node;
  }
  function button(id, text, action, className = 'app-button') {
    const node = el('button', className, text);
    node.type = 'button';
    node.dataset.focusKey = key(id);
    node.addEventListener('click', () => {
      shell.focus(node);
      action();
    });
    return node;
  }
  function tile(id, title, art, action, note) {
    const node = button(id, undefined, action, 'app-tile');
    node.append(image(art), el('span', 'app-tile-title', title));
    if (note) node.append(el('span', 'app-tile-note', note));
    return node;
  }
  function screen(theme, title) {
    const root = el('section', `orbit-app orbit-app--${theme}`);
    root.setAttribute('aria-label', title);
    return root;
  }
  function header(appId, title, caption) {
    const bar = el('header', 'app-header');
    const label = el('div');
    label.append(el('span', 'app-brand', model.prefs.appLabels[appId] ?? apps[appId].title), el('h1', '', title));
    if (caption) label.append(el('p', 'app-meta', caption));
    bar.append(label, button('back', '‹  Back', shell.back, 'app-button app-back'));
    return bar;
  }

  function library(session, route) {
    const {appId} = session;
    const appName = apps[appId].title;
    const root = screen(appId, appName);
    root.append(header(appId, appId === 'bracken' ? 'Film library' : 'Video library'));
    const providerId = appProviders[appId];
    const collection = providers[providerId].filmIds;
    const categories = appId === 'bracken'
      ? [['collection', 'Collection', collection], ['saved', 'Saved titles']]
      : [['recordings', 'Recordings', recordings], ['saved', 'Saved titles'], ['collection', 'All videos', collection]];
    route.tab ??= categories[0][0];
    const tabs = el('div', 'app-tabs');
    const content = el('div', 'app-library-body');
    const tabsById = {};
    for (const [id, title] of categories) {
      tabsById[id] = button(`library:${id}`, title, () => { route.tab = id; refresh(); });
      tabs.append(tabsById[id]);
    }
    function refresh() {
      const [, title, ids] = categories.find(([id]) => id === route.tab);
      const visible = ids ?? collection.filter(id => model.filmState(id).bookmarked);
      for (const [id, tab] of Object.entries(tabsById)) tab.setAttribute('aria-pressed', String(id === route.tab));
      const shelf = el('section', 'app-film-shelf');
      shelf.setAttribute('aria-label', title);
      const rail = el('div', 'app-film-rail');
      for (const filmId of visible) {
        const {title, art, duration, genre} = films[filmId];
        const node = tile(`film:${filmId}`, title, art, () => push(session, {kind: 'detail', filmId, providerId}), `${genre} · ${time(duration)}`);
        rail.append(node);
      }
      if (!visible.length) rail.append(el('p', 'app-empty', 'Save a title from its film details to find it here.'));
      shelf.append(rail);
      content.replaceChildren(shelf);
    }
    root.append(tabs, content);
    refresh();
    const first = content.querySelector('button');
    return {root, initial: first ? shell.keyOf(first) : key(`library:${route.tab}`), refresh() {
      if (route.tab === 'saved') refresh();
    }};
  }

  function detail(session, {filmId, providerId}) {
    const film = films[filmId];
    const root = screen(`${session.appId} app-detail`, film.title);
    root.style.setProperty('--app-hero', `url("${film.art}")`);
    root.append(header(session.appId, film.title, `${film.genre}  ·  ${time(film.duration)}  ·  Silent`));
    const body = el('div', 'app-film-story');
    body.append(el('p', '', film.description));
    const actions = el('div', 'app-actions');
    const pending = () => {
      const {position, completed} = model.filmState(filmId);
      return completed ? 0 : position;
    };
    const open = position => push(session, {kind: 'player', filmId, providerId, position, autoplay: host.canPlay()});
    const play = button('play-film', '', () => open(pending()), 'app-button app-primary');
    const restart = button('restart-film', 'Play from start', () => open(0));
    const bookmark = button('bookmark', '', () => mark(model.toggleBookmark(filmId)));
    function mark(saved) {
      bookmark.textContent = saved ? '✓  Saved · Remove' : '+  Save title';
      bookmark.setAttribute('aria-pressed', String(saved));
    }
    function refresh() {
      const position = pending();
      play.textContent = position ? `▶  Resume at ${time(position)}` : '▶  Play';
      restart.hidden = position === 0;
      mark(model.filmState(filmId).bookmarked);
    }
    refresh();
    actions.append(play, restart, bookmark);
    body.append(actions);
    root.append(body);
    return {root, initial: shell.keyOf(play), refresh};
  }

  function player(_, route) {
    const {filmId, providerId} = route;
    const film = films[filmId];
    const root = screen('player', film.title);
    const video = el('video', 'app-video');
    video.id = 'player-video';
    video.poster = film.art;
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('aria-label', film.title);
    const head = el('header', 'app-player-heading');
    head.append(button('back', '‹  Back', shell.back), el('h1', '', film.title));
    const transport = el('div', 'app-transport');
    const progress = el('progress');
    progress.setAttribute('aria-label', 'Playback position');
    const row = el('div', 'app-actions');
    const toggle = button('video-toggle', 'Play', () => video.paused ? play() : video.pause(), 'app-button app-primary');
    const clock = el('output', 'app-time');
    const message = el('p', 'app-playback-message');
    message.setAttribute('role', 'status');
    const skip = (id, delta, title) => {
      const control = button(id, `${delta < 0 ? '−' : '+'}5s`, () => seek(delta));
      control.setAttribute('aria-label', title);
      return control;
    };
    row.append(skip('video-backward', -5, 'Back 5 seconds'), toggle, skip('video-forward', 5, 'Forward 5 seconds'), clock);
    transport.append(progress, row, message);
    root.append(video, head, transport);
    let ready = false;
    let closed = false;
    let changed = false;
    let finished = Boolean(route.finished);
    const duration = () => ready ? video.duration : film.duration;
    const position = () => ready ? video.currentTime : route.position;
    function update() {
      if (closed) return;
      const total = duration();
      const current = position();
      progress.max = total;
      progress.value = current;
      clock.value = `${time(current)} / ${time(total)}`;
      const label = finished ? 'Replay' : video.paused ? 'Play' : 'Pause';
      if (toggle.textContent !== label) toggle.textContent = label;
    }
    function remember() {
      if (!ready || video.error || !changed) return;
      model.stopFilm(filmId, providerId, video.currentTime, finished);
    }
    function play() {
      if (!host.canPlay()) return;
      if (host.embedded && !ready) {
        route.autoplay = true;
        return;
      }
      route.autoplay = false;
      if (finished) {
        finished = false;
        route.finished = false;
        video.currentTime = 0;
        changed = true;
        remember();
      }
      message.textContent = '';
      video.play().catch(error => {
        if (host.embedded && (error.name === 'AbortError' || !host.canPlay())) return;
        if (!closed && !video.error && video.paused) message.textContent = 'Select Play to start the video.';
      });
    }
    function seek(delta) {
      if (!ready || video.error) return;
      const next = Math.max(0, Math.min(video.duration, video.currentTime + delta));
      if (next === video.currentTime) return;
      finished = false;
      video.currentTime = next;
      changed = true;
      remember();
      update();
    }
    function suspend() {
      route.autoplay = false;
      video.pause();
      if (ready) {
        route.position = video.currentTime;
        if (changed && video.ended) finished = true;
        route.finished = finished;
        remember();
      }
    }
    video.addEventListener('loadedmetadata', () => {
      if (closed) return;
      video.currentTime = Math.min(route.position, video.duration);
      ready = true;
      update();
      if (route.autoplay && host.canPlay()) play();
      else {
        route.autoplay = false;
        video.removeAttribute('poster');
      }
    }, {once: true});
    video.addEventListener('timeupdate', update);
    video.addEventListener('playing', () => { changed = true; update(); });
    video.addEventListener('pause', () => { if (!closed && !video.ended) remember(); update(); });
    video.addEventListener('seeked', () => { if (!closed && !video.ended) remember(); update(); });
    video.addEventListener('ended', () => {
      if (closed || !changed) return;
      finished = route.finished = true;
      remember();
      update();
    });
    video.addEventListener('error', () => { message.textContent = 'This local video could not be opened.'; });
    if (!host.embedded) video.addEventListener('click', () => toggle.click());
    video.src = film.src;
    update();
    return {root, initial: shell.keyOf(toggle), suspend, close() {
      suspend();
      closed = true;
      video.removeAttribute('src');
      video.load();
    }};
  }

  function albums(session) {
    const root = screen('folio', 'Folio photo albums');
    const gallery = el('div', 'app-photo-albums');
    for (const [albumId, {title, date, photos}] of Object.entries(photoAlbums)) {
      gallery.append(tile(`photos:${albumId}`, title, shots[photos[0]].art, () => push(session, {kind: 'sheet', albumId}), `${photos.length} photos  ·  ${date}`));
    }
    root.append(header('folio', 'Photo albums'), gallery);
    return {root, initial: shell.keyOf(gallery.firstElementChild)};
  }

  function sheet(session, {albumId}) {
    const {title, date, photos} = photoAlbums[albumId];
    const root = screen('folio', title);
    const grid = el('div', 'app-contact-sheet');
    for (const photoId of photos) {
      const {title, art} = shots[photoId];
      grid.append(tile(`photo:${photoId}`, title, art, () => push(session, {kind: 'photo', albumId, photoId})));
    }
    root.append(header('folio', title, `${date}  ·  ${photos.length} photos`), grid);
    return {root, initial: shell.keyOf(grid.firstElementChild)};
  }

  function photo(_, route) {
    const {title, photos} = photoAlbums[route.albumId];
    const root = screen('photo', title);
    const frame = el('div', 'app-photo-frame');
    const picture = image(shots[route.photoId].art, shots[route.photoId].title);
    const caption = el('p');
    caption.setAttribute('aria-live', 'polite');
    const controls = el('div', 'app-photo-navigation');
    function step(delta) {
      const current = photos.indexOf(route.photoId);
      route.photoId = photos[(current + delta + photos.length) % photos.length];
      const next = shots[route.photoId];
      picture.src = next.art;
      picture.alt = next.title;
      describe();
    }
    function describe() {
      caption.textContent = `${shots[route.photoId].title}  ·  ${photos.indexOf(route.photoId) + 1} / ${photos.length}`;
    }
    const next = button('photo-next', 'Next ›', () => step(1));
    controls.append(button('photo-previous', '‹ Previous', () => step(-1)), caption, next);
    frame.append(picture);
    root.append(frame, button('back', '‹  Back', shell.back, 'app-button app-photo-back'), controls);
    describe();
    return {root, initial: shell.keyOf(next), close: () => key(`photo:${route.photoId}`)};
  }

  const audio = new Audio();
  audio.preload = 'metadata';
  const audioViews = new Set();
  let queue;
  let continueQueue = false;
  let soundMessage = '';
  const trackId = () => queue?.ids[queue.index];
  const notifyAudio = () => { for (const update of audioViews) update(); };
  function playAudio() {
    if (!host.canPlay()) return;
    continueQueue = true;
    const source = audio.src;
    soundMessage = '';
    audio.play().catch(error => {
      if (host.embedded && (error.name === 'AbortError' || !host.canPlay())) return;
      if (source === audio.src && audio.paused && !audio.error) {
        soundMessage = 'Select Play to start the audio.';
        notifyAudio();
      }
    });
    notifyAudio();
  }
  function selectTrack(id, ids, appId) {
    if (!host.canPlay()) return false;
    queue = {ids, index: ids.indexOf(id), appId};
    audio.src = `media/${id}.wav`;
    playAudio();
    return true;
  }
  function stepTrack(delta) {
    const index = queue.index + delta;
    if (index < 0 || index >= queue.ids.length) return false;
    return selectTrack(queue.ids[index], queue.ids, queue.appId);
  }
  function nowPlaying() {
    if (!queue || audio.error || audio.ended) return undefined;
    const id = trackId();
    const {title, releaseId} = tracks[id];
    return {id, title, art: releases[releaseId].art};
  }
  function refreshAudioCard() {
    const layer = shell.activeLayer();
    if (!layer || layer.kind === 'now-playing-context') window.Orbit.home.render();
  }
  for (const event of ['loadedmetadata', 'timeupdate', 'playing', 'pause']) audio.addEventListener(event, notifyAudio);
  audio.addEventListener('error', () => {
    soundMessage = 'This local track could not be opened.';
    notifyAudio();
    refreshAudioCard();
  });
  audio.addEventListener('ended', () => {
    if (!host.embedded || (host.canPlay() && continueQueue && audio.ended)) stepTrack(1);
    notifyAudio();
    refreshAudioCard();
  });

  function records(session) {
    const root = screen('album', 'Album collection');
    const sleeves = el('div', 'app-record-covers');
    for (const [releaseId, {title, artist, art, tracks}] of Object.entries(releases)) {
      sleeves.append(tile(`release:${releaseId}`, title, art, () => push(session, {kind: 'release', releaseId}), `${artist}  ·  ${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`));
    }
    root.append(header('album', 'Album collection'), sleeves);
    return {root, initial: shell.keyOf(sleeves.firstElementChild)};
  }

  function audioLibrary(session, route) {
    const {appId} = session;
    const release = releases[route.releaseId];
    const ids = release ? release.tracks : Object.keys(tracks);
    const title = release?.title ?? 'Play queue';
    const root = screen(appId, title);
    const body = el('div', 'app-audio-library');
    const list = el('ol', 'app-track-list');
    const buttons = [];
    for (const [index, id] of ids.entries()) {
      const record = tracks[id];
      const item = el('li');
      const node = button(`track:${id}`, undefined, () => {
        if (selectTrack(id, ids, appId)) push(session, {kind: 'now-playing'});
      }, 'app-track');
      node.append(el('span', 'app-track-index', String(index + 1).padStart(2, '0')), el('strong', '', record.title), el('span', 'app-track-artist', releases[record.releaseId].artist));
      item.append(node);
      list.append(item);
      buttons.push(node);
    }
    const current = button('current-track', 'Now Playing ›', () => push(session, {kind: 'now-playing'}));
    current.hidden = true;
    let marked;
    function update() {
      const active = !audio.ended && !audio.error ? trackId() : undefined;
      if (active === marked) return;
      marked = active;
      for (const [index, node] of buttons.entries()) {
        const selected = active === ids[index];
        node.toggleAttribute('data-playing', selected);
        if (selected) node.setAttribute('aria-current', 'true');
        else node.removeAttribute('aria-current');
      }
      if (!active && document.activeElement === current) shell.focus(buttons[0]);
      current.hidden = !active;
    }
    const songPane = el('div', 'app-song-pane');
    songPane.append(list, current);
    if (release) body.append(image(release.art, `${release.title} cover`));
    body.append(songPane);
    root.append(header(appId, title, release?.artist ?? `${ids.length} local tracks`), body);
    audioViews.add(update);
    update();
    return {root, initial: shell.keyOf(buttons[0]), close: () => { audioViews.delete(update); }};
  }

  function audioTransport(root) {
    const art = el('img');
    art.alt = '';
    art.draggable = false;
    const title = el('h2');
    const artist = el('p', 'app-meta');
    const progress = el('progress');
    progress.setAttribute('aria-label', 'Track position');
    const clock = el('output', 'app-time');
    const message = el('p', 'app-playback-message');
    message.setAttribute('role', 'status');
    const skip = delta => { if (stepTrack(delta)) refreshAudioCard(); };
    const previous = button('audio-previous', '‹ Previous', () => skip(-1));
    const toggle = button('audio-toggle', '', () => {
      if (!audio.paused) return audio.pause();
      const replay = audio.ended;
      playAudio();
      if (replay) refreshAudioCard();
    }, 'app-button app-primary');
    const next = button('audio-next', 'Next ›', () => skip(1));
    const controls = el('div', 'app-actions');
    controls.append(previous, toggle, next);
    const caption = el('div', 'app-audio-caption');
    caption.append(title, artist, progress, clock, controls, message);
    const composition = el('div', 'app-audio-composition');
    composition.append(art, caption);
    root.append(composition);
    let shownTrack;
    function update() {
      const id = trackId();
      if (shownTrack !== id) {
        const track = tracks[id];
        const release = releases[track.releaseId];
        if (art.getAttribute('src') !== release.art) art.src = release.art;
        title.textContent = track.title;
        artist.textContent = `${release.artist}  ·  ${release.title}`;
        shownTrack = id;
      }
      progress.max = audio.duration || 1;
      progress.value = audio.currentTime;
      clock.value = `${time(audio.currentTime)} / ${time(audio.duration || 0)}`;
      const label = audio.ended ? 'Replay' : audio.paused ? 'Play' : 'Pause';
      if (toggle.textContent !== label) toggle.textContent = label;
      if (message.textContent !== soundMessage) message.textContent = soundMessage;
      const active = document.activeElement;
      previous.disabled = queue.index <= 0;
      next.disabled = queue.index >= queue.ids.length - 1;
      if ((active === previous || active === next) && active.disabled) shell.focus(toggle);
    }
    audioViews.add(update);
    update();
    return {root, initial: shell.keyOf(toggle), close: () => { audioViews.delete(update); }};
  }
  function audioPlayer(session) {
    const root = screen('now-playing', 'Now Playing');
    root.append(header(session.appId, 'Now Playing'));
    return audioTransport(root);
  }

  function launchAudioApp(origin) {
    const {appId} = queue;
    return commands.withTargetAccess(appId, origin, () => launch(appId, [{kind: 'now-playing'}], origin));
  }

  function openNowPlayingContext(origin) {
    if (!nowPlaying()) return false;
    const backdrop = el('div', 'app-audio-context-backdrop');
    const panel = screen('now-playing', 'Now Playing controls');
    panel.classList.add('app-audio-context');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    const heading = el('header', 'app-header');
    heading.append(el('h1', '', 'Now Playing'), button('back', '‹ Back', shell.back));
    panel.append(heading);
    const {initial, close} = audioTransport(panel);
    const {appId} = queue;
    const appName = model.prefs.appLabels[appId] ?? apps[appId].title;
    panel.append(button('audio-open', `Open ${appName} ›`, () => {
      shell.back();
      launchAudioApp(origin);
    }, 'app-button app-audio-open'));
    backdrop.append(panel);
    shell.push({root: backdrop, kind: 'now-playing-context', originKey: origin, initialKey: initial, onClose: close});
  }

  const scenes = {library, detail, player, albums, sheet, photo, records, release: audioLibrary, queue: audioLibrary, 'now-playing': audioPlayer};
  const entry = {bracken: 'library', local: 'library', folio: 'albums', album: 'records', music: 'queue'};
  function push(session, route, origin) {
    const view = scenes[route.kind](session, route);
    const {root} = view;
    session.stack.push({route, view});
    root.addEventListener('focusin', event => { route.focus = shell.keyOf(event.target); });
    shell.push({root, kind: `app-${route.kind}`, originKey: origin, initialKey: route.focus ?? view.initial,
      onClose(reason) {
        const replacement = view.close?.();
        session.stack.pop();
        const parent = session.stack.at(-1);
        if (!parent) sessions.delete(session);
        else if (reason === 'back') parent.view.refresh?.();
        return replacement;
      }});
  }
  function launch(appId, routes, origin) {
    const session = {appId, stack: []};
    sessions.add(session);
    for (const [index, route] of routes.entries()) {
      if (route.kind === 'player' && route.ledgerVersion !== undefined) {
        const state = model.filmState(route.filmId);
        if (state.touched !== route.ledgerVersion) {
          route.position = state.position;
          route.finished = state.completed;
        }
      }
      push(session, route, index === 0 ? origin : undefined);
    }
  }
  function suspendApps() {
    for (const session of sessions) {
      for (const {view} of session.stack) view.suspend?.();
      suspended.set(session.appId, session.stack.map(({route}) => route.kind === 'player'
        ? {...route, ledgerVersion: model.filmState(route.filmId).touched}
        : {...route}));
    }
  }

  function suspendMedia() {
    continueQueue = false;
    audio.pause();
    for (const session of sessions) {
      for (const {view} of session.stack) view.suspend?.();
    }
  }

  Object.assign(commands, {
    suspendApps, suspendMedia, nowPlaying, openNowPlayingContext,
    openApp(appId, origin) {
      if (!Object.hasOwn(apps, appId)) return false;
      return commands.withTargetAccess(appId, origin, () => {
        const routes = suspended.get(appId) ?? [{kind: entry[appId]}];
        suspended.delete(appId);
        launch(appId, routes, origin);
      });
    },
    openProgram(filmId, providerId, origin) {
      const provider = providers[providerId];
      if (!provider?.filmIds.includes(filmId)) return false;
      return commands.withTargetAccess(provider.appId, origin, () => {
        launch(provider.appId, [{kind: 'detail', filmId, providerId}], origin);
      });
    },
    resumeFilm(filmId, origin, {play = false} = {}) {
      const {providerId, completed, position} = model.filmState(filmId);
      if (!providerId || completed || position <= 0) return false;
      const {appId} = providers[providerId];
      return commands.withTargetAccess(appId, origin, () => {
        const current = model.filmState(filmId);
        if (!current.completed && current.position > 0) {
          const autoplay = (!host.embedded || play) && host.canPlay();
          launch(appId, [{kind: 'player', filmId, providerId, position: current.position, autoplay}], origin);
        }
      });
    },
    openNowPlaying(origin) {
      if (!nowPlaying()) return false;
      return launchAudioApp(origin);
    },
  });
})();
