(() => {
  'use strict';

  const screen = document.querySelector('#screen');
  const embedded = document.documentElement.hasAttribute('data-studio');
  const media = 'studio/media/';
  const apps = {
    bracken: { name: 'Bracken', icon: 'M8 42 28 10 48 42ZM19 42l9-15 9 15', first: 'film:rain' },
    folio: { name: 'Folio', icon: 'M8 13h17l7 5 7-5h17v31H40l-8 4-8-4H8Zm24 5v30', first: 'next' },
    interval: { name: 'Interval', icon: 'M15 9h32M15 48h32M18 10c0 12 11 14 13 19-2 5-13 8-13 18m26-37c0 12-11 14-13 19 2 5 13 8 13 18', first: 'timer' },
    raster: { name: 'Raster', icon: 'M6 16h7v28H6Zm14 0h7v28h-7Zm14 0h7v28h-7Zm14 0h7v28h-7Z', first: 'pattern' },
  };
  const films = {
    rain: { title: 'After closing', note: 'London at night', poster: `${media}subtitle-fit-north-gate.webp`, src: `${media}subtitle-fit-sequence.mp4`, duration: 24 },
    tide: { title: 'Pelagic', note: 'Animated ocean study', poster: 'orbit-tv/pelagic.svg', src: 'orbit-tv/pelagic.mp4', duration: 45 },
    ridge: { title: 'High country', note: 'Animated mountain study', poster: 'orbit-tv/high-country.svg', src: 'orbit-tv/high-country.mp4', duration: 36 },
  };
  const photos = [
    { title: 'East River ferry', file: 'type-proof-east-river.webp', credit: 'Fletcher6 · CC BY 3.0' },
    { title: 'After the rain', file: 'subtitle-fit-north-gate.webp', credit: 'George Morina · Pexels' },
    { title: 'Piriform jar', file: 'condition-map-piriform.webp', credit: 'The Metropolitan Museum of Art · Public domain' },
  ];
  const resume = new Map([['rain', 7], ['ridge', 20]]);
  const stack = [{ view: 'home', key: 'apps' }];
  const current = () => stack.at(-1);
  let enabled = !embedded;
  let heldKey;
  let heldPointer;
  let player;
  let photoIndex = 0;
  let zoom = false;
  let monochrome = false;
  let remaining = 300;
  let deadline = 0;
  let ticker;

  const icon = path => `<svg class="mark" aria-hidden="true" viewBox="0 0 64 58"><path d="${path}"/></svg>`;
  const dots = `<svg aria-hidden="true" viewBox="0 0 26 26" fill="currentColor">${Array.from({ length: 9 }, (_, i) => `<rect x="${2 + i % 3 * 8}" y="${2 + Math.floor(i / 3) * 8}" width="5" height="5"/>`).join('')}</svg>`;
  const play = '<svg aria-hidden="true" viewBox="0 0 26 26"><path fill="currentColor" d="M6 3v20l16-10z"/></svg>';
  const lead = (name, symbol, style = '') => `<div class="lead ${style}"><span class="badge">${symbol}</span><h2 class="caption">${name}</h2></div>`;
  const command = (key, text) => `<button type="button" class="cmd" data-key="${key}" tabindex="-1">${text}</button>`;
  const appTile = id => `<button type="button" class="tile" data-key="app:${id}" aria-label="${apps[id].name}" tabindex="-1"><span class="face ${id}">${icon(apps[id].icon)}<span class="word">${apps[id].name}</span></span><span class="cap" aria-hidden="true">${apps[id].name}</span></button>`;
  const clock = time => `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

  function workTile(id, source) {
    const film = films[id];
    const seconds = resume.get(id);
    const continuing = source === 'resume';
    const left = `${Math.ceil(film.duration - (seconds ?? 0))} seconds left`;
    return `<button type="button" class="tile work" data-key="${source}:${id}" aria-label="${continuing ? `Resume ${film.title}, ${left}` : `Play ${film.title}`}" tabindex="-1"><span class="face"><img alt="" src="${film.poster}">${continuing ? `<span class="bar" aria-hidden="true"><b style="width:${100 * seconds / film.duration}%"></b></span>` : ''}</span><span class="cap" aria-hidden="true">${film.title}<span class="sub">${continuing ? left : film.note}</span></span></button>`;
  }

  screen.innerHTML = `<section class="home" aria-label="Home" aria-describedby="home-keys">
    <header class="strip"><h1>Orbit TV</h1><time></time></header>
    <div class="shelf"><button type="button" class="lead apps-entry" data-key="apps" aria-haspopup="dialog" aria-expanded="false"><span class="badge face">${dots}</span><span class="caption">Apps</span></button><div class="track" aria-label="Favourite apps">${['bracken', 'folio', 'interval'].map(appTile).join('')}</div></div>
    <section class="shelf" id="play-next" aria-label="Play Next">${lead('Play Next', play, 'play-lead')}<div class="track"></div></section>
    <section class="shelf" aria-label="Bracken films">${lead('Bracken', icon(apps.bracken.icon))}<div class="track">${Object.keys(films).map(id => workTile(id, 'film')).join('')}</div></section>
    <p class="hints" id="home-keys"><span><span aria-hidden="true">← ↑ ↓ →</span><span class="sr-only">Arrow keys</span> Move</span><span>Enter · Open</span><span>Escape · Back</span></p>
  </section><div class="veil" aria-hidden="true"></div>
  <section class="apps" role="dialog" aria-modal="true" aria-label="Installed apps" inert><h2>Apps</h2><div class="appgrid">${Object.keys(apps).map(appTile).join('')}</div>${command('back', '← Back')}</section>`;
  const home = screen.querySelector('.home');
  const appsEntry = home.querySelector('.apps-entry');
  const drawer = screen.querySelector('.apps');
  const playNext = screen.querySelector('#play-next');
  const resumeTrack = playNext.querySelector('.track');
  let destination;
  home.querySelector('time').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  function refreshResume() {
    const left = resumeTrack.scrollLeft;
    resumeTrack.innerHTML = [...resume.keys()].map(id => workTile(id, 'resume')).join('');
    playNext.hidden = resume.size === 0;
    resumeTrack.scrollLeft = left;
  }

  function region() {
    if (current().view === 'home') return home;
    if (current().view === 'apps') return drawer;
    return destination;
  }

  function buttons() {
    return [...region().querySelectorAll('button[data-key]:not(:disabled)')].filter(button => button.getClientRects().length);
  }

  function select(button, focus = false) {
    if (!button) return;
    const previous = region().querySelector('.chosen');
    if (previous !== button && previous) {
      previous.classList.remove('chosen');
      previous.tabIndex = -1;
    }
    current().key = button.dataset.key;
    button.classList.add('chosen');
    button.tabIndex = 0;
    if (focus) button.focus({ preventScroll: true });
    if (focus || document.activeElement === button) reveal(button);
  }

  function reveal(button) {
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function heading(label, title) {
    return `<header class="dest-head"><div><p class="eyebrow">${label}</p><h2>${title}</h2></div>${command('back', '← Back')}</header>`;
  }

  function mount(frame) {
    const { view, film } = frame;
    if (view === 'home' || view === 'apps') return;
    destination = document.createElement('section');
    destination.className = `destination ${view === 'folio' ? 'gallery' : view === 'player' ? 'player' : ''}`;
    destination.setAttribute('aria-label', view === 'player' ? 'Film player' : apps[view].name);
    switch (view) {
      case 'bracken':
        destination.innerHTML = `${heading('Bracken', 'Screening room')}<div class="library">${Object.keys(films).map(id => workTile(id, 'film')).join('')}</div>`;
        break;
      case 'player':
        destination.innerHTML = `${heading('Bracken', films[film].title)}<video muted playsinline preload="metadata" poster="${films[film].poster}" aria-label="${films[film].title}"></video><div class="controls">${command('play', 'Play')}${command('seek', 'Skip 5 s')}<output aria-label="Playback position" aria-live="off">${clock(frame.start)} / ${clock(films[film].duration)}</output></div><p class="media-status" role="status" hidden></p>`;
        break;
      case 'folio':
        destination.innerHTML = `${heading('Folio', '')}<figure><img alt=""><figcaption class="sr-only"></figcaption></figure><div class="controls">${command('prev', '← Previous')}${command('zoom', 'Look closer')}${command('next', 'Next image →')}</div>`;
        showPhoto();
        break;
      case 'interval':
        destination.innerHTML = `${heading('Interval', 'Countdown')}<output class="timer-face" aria-label="Time remaining" aria-live="off"></output><div class="controls">${command('timer', 'Start')}${command('reset', 'Reset to 5 min')}</div>`;
        updateTimer();
        break;
      case 'raster':
        destination.innerHTML = `${heading('Raster', 'Display check')}<div class="bars" role="img"></div><div class="controls">${command('pattern', 'Show grayscale')}</div>`;
        updatePattern();
        break;
    }
    screen.append(destination);
    if (frame.offset) destination.scrollTo(...frame.offset);
    if (frame.libraryOffset !== undefined) destination.querySelector('.library').scrollLeft = frame.libraryOffset;
  }

  function showPhoto() {
    const photo = photos[photoIndex];
    const image = destination.querySelector('img');
    destination.querySelector('h2').textContent = photo.title;
    destination.querySelector('.eyebrow').textContent = `Folio · ${photoIndex + 1} of ${photos.length}`;
    image.src = media + photo.file;
    image.alt = photo.title;
    destination.querySelector('figcaption').textContent = photo.credit;
    destination.querySelector('figure').classList.toggle('zoom', zoom);
    destination.querySelector('[data-key="zoom"]').textContent = zoom ? 'Fit to screen' : 'Look closer';
  }

  function updateTimer() {
    if (deadline) {
      remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (!remaining) stopTimer();
    }
    if (current().view !== 'interval') return;
    destination.querySelector('.timer-face').textContent = clock(remaining);
    destination.querySelector('[data-key="timer"]').textContent = deadline ? 'Pause' : remaining ? 'Start' : 'Restart';
  }

  function stopTimer() {
    deadline = 0;
    clearInterval(ticker);
  }

  function updatePattern() {
    const bars = destination.querySelector('.bars');
    const colors = monochrome ? ['#eee', '#ccc', '#aaa', '#888', '#666', '#444', '#222'] : ['#ddd', '#c6c63d', '#4dbec6', '#73b461', '#af59b1', '#ad4746', '#4c55aa'];
    bars.innerHTML = colors.map(color => `<i style="background:${color}"></i>`).join('');
    bars.setAttribute('aria-label', monochrome ? 'Grayscale step pattern' : 'Colour bar pattern');
    destination.querySelector('[data-key="pattern"]').textContent = monochrome ? 'Show colour bars' : 'Show grayscale';
  }

  function startPlayer(frame) {
    const video = destination.querySelector('video');
    const playButton = destination.querySelector('[data-key="play"]');
    const output = destination.querySelector('output');
    const status = destination.querySelector('.media-status');
    player = { video, film: frame.film, pending: true, ready: false, request: 0 };
    const session = player;
    const initial = frame.start;
    const error = message => { status.textContent = message; status.hidden = false; };
    const refresh = () => {
      playButton.textContent = video.ended ? 'Replay' : video.paused ? 'Play' : 'Pause';
      output.textContent = `${clock(video.currentTime)} / ${clock(video.duration || films[frame.film].duration)}`;
    };
    video.addEventListener('loadedmetadata', () => {
      if (player !== session) return;
      video.currentTime = Math.min(initial, video.duration);
      session.ready = true;
      refresh();
      if (session.pending && enabled) requestPlayback();
    }, { once: true });
    for (const event of ['timeupdate', 'play', 'pause', 'ended']) video.addEventListener(event, refresh);
    video.addEventListener('error', () => error('This film could not be loaded.'));
    session.report = error;
    video.src = films[frame.film].src;
  }

  function requestPlayback() {
    const session = player;
    if (!enabled || !session) return;
    if (!session.ready) { session.pending = true; return; }
    session.pending = false;
    if (session.video.ended) session.video.currentTime = 0;
    const request = ++session.request;
    session.video.play().catch(error => {
      if (player === session && session.request === request && error.name !== 'AbortError') {
        session.report('Playback did not start. Select Play to try again.');
      }
    });
  }

  function pausePlayer() {
    if (!player) return;
    player.pending = false;
    player.request++;
    const { video, film, ready } = player;
    video.pause();
    if (!ready) return;
    if (video.ended || video.currentTime >= video.duration) resume.delete(film);
    else if (video.currentTime > 0) {
      if (!resume.has(film)) {
        const previous = [...resume];
        resume.clear();
        resume.set(film, video.currentTime);
        for (const [id, time] of previous) resume.set(id, time);
      } else resume.set(film, video.currentTime);
    }
  }

  function render() {
    const frame = current();
    cancelPress();
    destination?.remove();
    destination = undefined;
    const inApps = frame.view === 'apps';
    home.inert = frame.view !== 'home';
    drawer.inert = !inApps;
    screen.toggleAttribute('data-drawer', stack.some(entry => entry.view === 'apps'));
    appsEntry.setAttribute('aria-expanded', String(inApps));
    mount(frame);
    const candidates = buttons();
    const selected = candidates.find(button => button.dataset.key === frame.key);
    const neighbor = frame.resumeIndex === undefined ? null : resumeTrack.children[Math.min(frame.resumeIndex, resumeTrack.children.length - 1)];
    select(selected ?? neighbor ?? candidates[0], enabled);
    if (inApps) requestAnimationFrame(() => {
      if (current() === frame && drawer.contains(document.activeElement)) reveal(document.activeElement);
    });
    if (frame.view === 'player') startPlayer(frame);
  }

  function open(view, key, playback) {
    const frame = current();
    if (destination) {
      frame.offset = [destination.scrollLeft, destination.scrollTop];
      frame.libraryOffset = destination.querySelector('.library')?.scrollLeft;
    }
    frame.resumeIndex = frame.key.startsWith('resume:') ? [...resume.keys()].indexOf(frame.key.slice(7)) : undefined;
    if (view === 'apps') drawer.scrollTop = 0;
    stack.push({ view, key, ...playback });
    render();
  }

  function back() {
    if (stack.length === 1) return;
    if (player) {
      pausePlayer();
      player.video.removeAttribute('src');
      player.video.load();
      player = undefined;
      refreshResume();
    }
    stack.pop();
    render();
  }

  function activate(key) {
    const [kind, id] = key.split(':');
    switch (kind) {
      case 'back': back(); break;
      case 'apps': open('apps', 'app:bracken'); break;
      case 'app': open(id, apps[id].first); break;
      case 'film': case 'resume': open('player', 'play', { film: id, start: kind === 'resume' ? resume.get(id) : 0 }); break;
      case 'play': if (player.video.paused) requestPlayback(); else pausePlayer(); break;
      case 'seek': if (player.ready) player.video.currentTime = Math.min(player.video.duration, player.video.currentTime + 5); break;
      case 'prev': case 'next':
        photoIndex = (photoIndex + photos.length + (kind === 'next' ? 1 : -1)) % photos.length;
        zoom = false;
        showPhoto();
        break;
      case 'zoom': zoom = !zoom; showPhoto(); break;
      case 'pattern': monochrome = !monochrome; updatePattern(); break;
      case 'timer':
        if (deadline) { updateTimer(); stopTimer(); }
        else {
          if (!remaining) remaining = 300;
          deadline = Date.now() + remaining * 1000;
          ticker = setInterval(updateTimer, 250);
        }
        updateTimer();
        break;
      case 'reset': stopTimer(); remaining = 300; updateTimer(); break;
    }
  }

  function move(key, source) {
    const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
    const sign = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
    const start = source.getBoundingClientRect();
    const x = start.left + start.width / 2;
    const y = start.top + start.height / 2;
    let best;
    let distance = Infinity;
    for (const button of buttons()) {
      if (button === source) continue;
      const box = button.getBoundingClientRect();
      const dx = box.left + box.width / 2 - x;
      const dy = box.top + box.height / 2 - y;
      const advance = (horizontal ? dx : dy) * sign;
      const lateral = Math.abs(horizontal ? dy : dx);
      if (advance < 6 || (horizontal && lateral > Math.max(28, start.height * .38))) continue;
      const score = advance + 2 * lateral;
      if (score < distance) { best = button; distance = score; }
    }
    select(best, true);
  }

  function cancelPress() {
    heldKey?.button.removeAttribute('data-held');
    heldKey = undefined;
    heldPointer?.button.removeAttribute('data-held');
    heldPointer = undefined;
  }

  function suspend() {
    cancelPress();
    pausePlayer();
  }

  screen.addEventListener('focusin', event => {
    const button = event.target.closest('button[data-key]');
    if (enabled && button && region().contains(button)) select(button);
  });
  screen.addEventListener('focusout', event => {
    if (heldKey?.button === event.target) cancelPress();
  });
  screen.addEventListener('pointerdown', event => {
    cancelPress();
    const button = event.target.closest('button[data-key]');
    if (enabled && event.isPrimary && event.button === 0 && button && region().contains(button)) {
      button.setAttribute('data-held', '');
      heldPointer = { button, id: event.pointerId, frame: current(), released: false };
    }
  });
  screen.addEventListener('pointerup', event => {
    if (heldPointer?.id !== event.pointerId) return;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    heldPointer.button.removeAttribute('data-held');
    heldPointer.released = heldPointer.button.contains(hit);
  });
  screen.addEventListener('pointercancel', cancelPress);
  screen.addEventListener('click', event => {
    const button = event.target.closest('button[data-key]');
    const press = heldPointer;
    cancelPress();
    if (!enabled || !button || !region().contains(button)) return;
    if (event.detail && (!press?.released || press.button !== button || press.frame !== current())) return;
    select(button, true);
    activate(button.dataset.key);
  });

  document.addEventListener('keydown', event => {
    if (!enabled || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const button = event.target.closest?.('button[data-key]') ??
      (event.target === document.body ? region().querySelector('.chosen') : null);
    if (!button || !region().contains(button)) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        if (document.activeElement !== button) select(button, true);
        cancelPress();
        heldKey = { code: event.code, button, frame: current() };
        button.setAttribute('data-held', '');
      }
      return;
    }
    cancelPress();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      move(event.key, button);
    } else if (event.key === 'Escape' || event.key === 'Backspace') {
      event.preventDefault();
      if (!event.repeat) back();
    }
  });
  document.addEventListener('keyup', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const press = heldKey;
    if (!press || press.code !== event.code) return;
    event.preventDefault();
    cancelPress();
    if (enabled && press.frame === current() && press.button === document.activeElement) activate(press.button.dataset.key);
  });
  window.addEventListener('resize', () => {
    const target = region().querySelector('.chosen');
    if (enabled && target) reveal(target);
  });
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
  refreshResume();
  render();
  if (embedded) StudioApp.connect({ id: 'orbit-tv', onState({ active, visible }) {
    enabled = active && visible;
    if (!enabled) suspend();
  } });
})();
