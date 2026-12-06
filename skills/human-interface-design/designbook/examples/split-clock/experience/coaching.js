(() => {
  'use strict';

  const app = window.SplitClock;
  const { learn, compare } = app.mounts;
  const lessons = [
    ['streamline', 'Straight off the wall', 'Turns & walls', 'Foundation', 'Stack your hands before your feet leave the wall.', 'Try 6 push-offs at an easy effort. Ask a coach to mark whether you leave with hands already stacked; aim for 5 of 6.', 'Plant · feet shoulder-width', 'Push · hands lock before feet release', 'Hold · squeeze ears between arms'],
    ['breakout', 'Carry speed into the breakout', 'Underwater', 'Race skills', 'Start the first catch as you rise; keep your chin neutral.', 'Try 6 × 25 at repeatable effort. Film the first stroke and record where the cap first breaks the surface. Compare the last three attempts.', 'Push · hold a narrow line', 'Rise · keep the chin neutral', 'Catch · start before the head lifts'],
    ['fifteen', 'Check the first 15 metres', 'Underwater', 'Race skills', 'Time wall-to-15 m separately from the full length.', 'Time 6 wall-to-15 m efforts with equal rest. Keep effort similar and compare the median of the first and last three. End the underwater phase where you can surface comfortably.', 'Push · start the clock at the wall', 'Build · match the first three strokes', 'Cross · stop as the cap passes 15 m'],
    ['catch', 'Hold water through the catch', 'Freestyle', 'Race skills', 'Tilt the forearm before pressing water back.', 'Swim 4 × 25 freestyle at the same effort. Count full cycles and record the time for each length. Look for the same time with fewer cycles, not fewer cycles at any cost.', 'Extend · reach on the shoulder line', 'Set · tip the forearm down first', 'Press · send water toward your feet'],
    ['tempo', 'Keep a repeatable tempo', 'Freestyle', 'Race skills', 'Measure the gap between entries of the same hand.', 'Swim 6 × 25 at goal effort. Time three complete cycles in the middle of each length and divide by three. Compare the first and last repeats.', 'Count · use the same hand each time', 'Match · hear the gap between entries', 'Repeat · keep the rate under effort'],
    ['finish', 'Finish through the wall', 'Turns & walls', 'Race skills', 'Keep swimming beyond the flags rather than gliding in.', 'Try 6 finishes from the flags. Record flag-to-touch time and note any glide before the touch. Find a repeatable last stroke.', 'Approach · hold speed at the flags', 'Commit · choose the final stroke', 'Touch · reach without a glide'],
    ['cycles', 'Count complete cycles', 'Freestyle', 'Foundation', 'Count from one left-hand entry to the next.', 'Swim 4 × 25. Count complete cycles with the same hand each time. Have a partner check the count from video and compare it with yours.', 'Start · choose the left-hand entry', 'Track · wait for the same hand', 'Count · one full cycle per repeat']
  ].map(([id, title, focus, level, cue, exercise, ...chapters]) => ({ id, title, focus, level, cue, exercise, chapters }));
  const collections = [
    { id: 'walls', title: 'Turns and breakouts', category: 'Courses', description: 'From foot plant to the first split.', items: ['streamline', 'breakout', 'fifteen', 'finish'] },
    { id: 'freestyle', title: 'Freestyle rhythm', category: 'Courses', description: 'Find a repeatable count, catch, and tempo.', items: ['cycles', 'catch', 'tempo'] },
    { id: 'week', title: 'Race skills through the week', category: 'Themes', description: 'Seven short demonstrations, one point to practice each day.', items: ['streamline', 'breakout', 'fifteen', 'catch', 'tempo', 'finish', 'cycles'] }
  ];
  const lessonById = id => lessons.find(lesson => lesson.id === id);
  const media = (id, type) => `media/technique-${id}.${type}`;
  const storage = 'split-clock.coaching.v1';
  function readState() {
    try { return JSON.parse(localStorage.getItem(storage)) ?? { athletes: {}, assignments: [] }; }
    catch { return { athletes: {}, assignments: [] }; }
  }
  let state = readState();
  function save(next) {
    try { localStorage.setItem(storage, JSON.stringify(next)); }
    catch { return false; }
    state = next;
    return true;
  }
  const records = id => state.athletes[id] ?? {};
  const record = (id, key) => records(id)[key] ?? {};
  function writeRecord(id, key, patch) {
    const affected = records(id);
    return save({ ...state, athletes: { ...state.athletes, [id]: { ...affected, [key]: { ...affected[key], ...patch } } } });
  }
  const profile = () => app.settings();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const athlete = id => app.athletes().find(item => item.id === id);
  const isCoach = () => profile().role === 'coach';
  let coachAthlete = '';
  const studying = () => isCoach() ? athlete(coachAthlete) ?? athlete(profile().athleteId) ?? app.athletes()[0] : athlete(profile().athleteId);
  const one = (mount, selector) => mount.querySelector(selector);
  function header(title, left = '', right = '') {
    return `<header class="sc-bar cw-bar">${left || '<span></span>'}<h1 tabindex="-1">${esc(title)}</h1>${right || '<span></span>'}</header>`;
  }
  const button = (action, label, cls = '') => `<button type="button" data-cw="${action}" class="${cls}">${esc(label)}</button>`;
  const option = (value, label, selected) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
  const status = (mount, text) => { one(mount, '.cw-status').textContent = text; };
  const focusTitle = mount => one(mount, 'h1')?.focus({ preventScroll: true });
  const stopVideos = mount => mount.querySelectorAll('video').forEach(video => video.pause());
  const fmt = (value, digits = 2) => Number.isFinite(value) ? value.toFixed(digits) : '—';
  function clock(value) {
    if (!Number.isFinite(value)) return '—';
    const hundredths = Math.round(value * 100);
    return hundredths < 6000 ? `${fmt(value)} s` : `${Math.floor(hundredths / 6000)}:${(hundredths % 6000 / 100).toFixed(2).padStart(5, '0')}`;
  }
  const diff = (a, b) => Number.isFinite(a) && Number.isFinite(b) ? a - b : null;
  const signed = (value, digits = 2) => Number.isFinite(value) ? `${value > 0 ? '+' : value < 0 ? '−' : ''}${fmt(Math.abs(value), digits)}` : '—';
  const courseUnit = race => race.pool.toLowerCase().includes('y') ? 'yd' : 'm';
  const lapLength = race => /short|sc[m-y]|25/i.test(race.pool) ? 25 : 50;
  const sameEvent = (a, b) => a.athleteId === b.athleteId && a.stroke === b.stroke && a.pool === b.pool && a.length === b.length;
  const comparators = race => app.races()
    .filter(other => other.id !== race.id && sameEvent(race, other) && app.result(other.id))
    .sort((a, b) => (a.official?.finish ?? Infinity) - (b.official?.finish ?? Infinity) || b.date.localeCompare(a.date));
  const raceMeta = race => `${race.length} ${courseUnit(race)} ${race.stroke} · ${race.pool} · ${race.kind}`;
  const raceTimeLabel = race => race.kind.toLowerCase() === 'meet' ? 'Official' : 'Recorded';
  const lapRow = (race, lap) => app.result(race.id)?.laps.find(item => item.lap === lap);
  const split = (race, lap) => race.official?.splits?.[lap - 1];
  const segment = (race, lap) => diff(split(race, lap), lap === 1 ? 0 : split(race, lap - 1));
  const metrics = [
    ['lapTime', 'Video lap', 's', 2], ['breakoutSplit', 'Breakout split', 's', 2], ['breakoutDistance', 'Breakout distance', '@', 2], ['underwaterVelocity', 'Underwater velocity', '@/s', 2], ['cycles', 'Cycles', 'cycles', 0], ['tempo', 'Tempo', 's/cycle', 2], ['distancePerCycle', 'Distance per cycle', '@/cycle', 2], ['swimVelocity', 'Swim velocity', '@/s', 2], ['turnTime', 'Turn / finish time', 's', 2], ['split15', '15 m split', 's', 2]
  ];
  let pairing = null;

  function mediaPane(race) {
    return `<figure class="cw-replay"><figcaption><strong>${esc(race.title)}</strong><span>${esc(race.date)} · ${raceTimeLabel(race)} finish ${clock(race.official?.finish)}</span></figcaption>${race.clip?.src ? `<video controls playsinline preload="metadata" src="${esc(race.clip.src)}" poster="${esc(race.clip.poster)}" aria-label="${esc(race.title)} race video"></video><p class="cw-media-error" hidden>Clip unavailable. Reopen or restore the local clip in Gallery.</p>` : '<p class="cw-empty">No local clip attached.</p>'}</figure>`;
  }
  function phaseRange(row, phase) {
    if (!row) return null;
    const breakout = Number.isFinite(row.breakoutSplit) ? row.start + row.breakoutSplit : null;
    const [from, to] = phase === 'underwater' ? [row.start, breakout] : phase === 'surface' ? [breakout, row.end] : phase === '15m' ? [row.start, row.crossing15] : [row.start, row.end];
    return Number.isFinite(from) && Number.isFinite(to) && to > from ? [from, to] : null;
  }
  function playHead(video, time) {
    const seek = () => { video.currentTime = Math.min(time, video.duration); };
    if (Number.isFinite(video.duration)) seek();
    else video.onloadedmetadata = seek;
  }
  function updateCompare() {
    const { a, b, lap, phase } = pairing;
    const ra = lapRow(a, lap), rb = lapRow(b, lap);
    const media = Array.from(compare.querySelectorAll('video'));
    pairing.ranges = [phaseRange(ra, phase), phaseRange(rb, phase)];
    const available = media.length === 2 && pairing.ranges.every(Boolean);
    const slider = one(compare, '.cw-sync input');
    slider.value = 0;
    slider.disabled = !available;
    one(compare, '.cw-sync output').textContent = available ? '0%' : '—';
    one(compare, '.cw-sync-note').textContent = available
      ? 'The slider seeks both clips to the same fraction of the selected phase. Each clip can also play at its own speed.'
      : 'This phase needs saved timing on both clips. Use the individual video controls, or save the missing marks in the race editor.';
    stopVideos(compare);
    if (available) media.forEach((video, index) => playHead(video, pairing.ranges[index][0]));
    compare.querySelectorAll('[data-lap]').forEach(control => control.setAttribute('aria-pressed', String(Number(control.dataset.lap) === lap)));
    compare.querySelectorAll('[data-phase]').forEach(control => control.setAttribute('aria-pressed', String(control.dataset.phase === phase)));
    function row(label, unit, x, y, digits = 2) {
      return `<tr><th scope="row">${label} <small>${unit}</small></th><td>${fmt(x, digits)}</td><td>${fmt(y, digits)}</td><td>${signed(diff(x, y), digits)}</td></tr>`;
    }
    one(compare, '.cw-detail tbody').innerHTML = row('Length split', 's', segment(a, lap), segment(b, lap)) + row('Cumulative split', 's', split(a, lap), split(b, lap)) + metrics.map(([key, label, unit, digits]) => row(label, unit.replace('@', courseUnit(a)), ra?.[key], rb?.[key], digits)).join('');
    one(compare, '.cw-detail h2').textContent = `${Math.min(a.length, lap * lapLength(a))} ${courseUnit(a)} · Lap ${lap}`;
  }
  function renderCompare() {
    const { a, b, back } = pairing;
    const choices = comparators(a);
    compare.innerHTML = header('Compare swims', button('compare-back', back === 'editor' ? '‹ Race' : '‹ Gallery', 'cw-link')) + `<div class="cw-work"><div class="cw-compare-head"><div><h2>${esc(athlete(a.athleteId)?.name ?? 'Swimmer')}</h2><p>${esc(raceMeta(a))}</p></div>${choices.length ? `<label>Compare with<select class="cw-comparator">${option('', 'Choose another saved race', b?.id ?? '')}${choices.map(race => option(race.id, `${race.title} · ${clock(race.official?.finish)}`, b?.id ?? '')).join('')}</select></label>` : ''}</div>${b ? `
      <div class="cw-replays">${mediaPane(a)}${mediaPane(b)}</div>
      <div class="cw-table-wrap cw-overview" tabindex="0" aria-label="All race splits"><table>
        <caption>Lap splits · Δ = first race minus comparator</caption>
        <thead><tr><th scope="col">Race</th>${Array.from({ length: Math.ceil(a.length / lapLength(a)) }, (_, index) => `<th scope="col"><button type="button" data-lap="${index + 1}">${Math.min(a.length, (index + 1) * lapLength(a))} ${courseUnit(a)}</button></th>`).join('')}<th scope="col">Finish</th></tr></thead>
        <tbody>${[a, b].map(race => `<tr><th scope="row">${esc(race.title)} <small>${raceTimeLabel(race)}</small></th>${Array.from({ length: Math.ceil(a.length / lapLength(a)) }, (_, index) => `<td>${clock(segment(race, index + 1))}</td>`).join('')}<td>${clock(race.official?.finish)}</td></tr>`).join('')}
        <tr><th scope="row">Lap Δ <small>s</small></th>${Array.from({ length: Math.ceil(a.length / lapLength(a)) }, (_, index) => `<td>${signed(diff(segment(a, index + 1), segment(b, index + 1)))}</td>`).join('')}<td>—</td></tr></tbody>
        <tfoot><tr><th scope="row">Total Δ <small>s</small></th>${Array.from({ length: Math.ceil(a.length / lapLength(a)) }, (_, index) => `<td>${signed(diff(split(a, index + 1), split(b, index + 1)))}</td>`).join('')}<td>${signed(diff(a.official?.finish, b.official?.finish))}</td></tr></tfoot>
      </table></div>
      <div class="cw-detail"><h2></h2><div class="cw-phases" role="group" aria-label="Replay phase">${[['lap','Full lap'], ['underwater','Underwater'], ['surface','Surface'], ['15m','First 15 m']].map(([key, label]) => `<button type="button" data-phase="${key}">${label}</button>`).join('')}</div>
        <label class="cw-sync">Aligned phase position <input type="range" min="0" max="100" value="0" aria-label="Aligned phase position"><output>0%</output></label><p class="cw-sync-note cw-hint"></p>
        <div class="cw-table-wrap" tabindex="0" aria-label="Selected lap metrics"><table><caption>Selected lap · video measurements are separate from recorded times</caption><thead><tr><th scope="col">Measure</th><th scope="col">First race</th><th scope="col">Comparator</th><th scope="col">Δ</th></tr></thead><tbody></tbody></table></div>
        ${button('compare-score', 'Score & suggested video', 'cw-primary')}</div>` : `<p class="cw-empty">${choices.length ? 'Choose a saved race of the same stroke, distance, and pool course to align the splits.' : 'No other saved race matches this swimmer, stroke, distance, and pool course.'}</p>${mediaPane(a)}`}</div>`;
    compare.querySelectorAll('video').forEach(video => video.addEventListener('error', () => { video.nextElementSibling.hidden = false; }));
    if (!b) return;
    updateCompare();
    one(compare, '.cw-sync input').addEventListener('input', event => {
      const fraction = Number(event.target.value) / 100;
      one(compare, '.cw-sync output').textContent = `${event.target.value}%`;
      stopVideos(compare);
      compare.querySelectorAll('video').forEach((video, index) => {
        const [start, end] = pairing.ranges[index];
        playHead(video, start + fraction * (end - start));
      });
    });
  }
  compare.addEventListener('change', event => {
    if (!event.target.matches('.cw-comparator')) return;
    pairing.b = app.race(event.target.value);
    renderCompare();
    one(compare, '.cw-comparator')?.focus();
  });
  compare.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.dataset.lap) { pairing.lap = Number(control.dataset.lap); updateCompare(); }
    if (control.dataset.phase) { pairing.phase = control.dataset.phase; updateCompare(); }
    switch (control.dataset.cw) {
      case 'compare-back': pairing.back === 'editor' ? app.openRace(pairing.a.id) : app.go('gallery'); break;
      case 'compare-score':
        pendingComparator = pairing.b.id;
        app.openLesson(pairing.a.id, pairing.lap - 1);
        break;
    }
  });
  app.on('compare', (race, back = 'gallery') => {
    if (!race) return;
    const options = comparators(race);
    const previous = pairing?.a.id === race.id ? pairing : null;
    pairing = { a: race, b: options.find(item => item.id === previous?.b?.id), lap: previous?.lap ?? app.draft(race.id).lap ?? 1, phase: previous?.phase ?? 'lap', back: returningFromScore && previous ? previous.back : back };
    returningFromScore = false;
    renderCompare();
    focusTitle(compare);
  });

  const sections = ['Daily', 'Courses', 'Lessons', 'Themes'];
  const filters = ['Underwater', 'Freestyle', 'Turns & walls', 'Foundation', 'Race skills'];
  const dateToday = () => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const browser = { section: 'Daily', query: '', favorites: false, filter: '' };
  let view = { kind: 'browse' };
  let pendingComparator = '';
  const progressKey = id => `lesson:${id}`;
  const scoreKey = (race, lap) => `score:${race.id}:${lap}`;
  const receiptKey = id => `assignment:${id}`;
  let returningFromScore = false;
  const titled = (title, html, left, right) => { learn.innerHTML = header(title, left, right) + `<div class="cw-work">${html}</div>`; };
  const message = '<p class="cw-status" role="status"></p>';
  function catalogCard(id, title, description, image, tag) {
    return `<button type="button" data-cw="${id}" class="cw-card"><span class="cw-card-image"><img src="${media(image, 'webp')}" alt=""><span class="cw-card-caption"><small>${esc(tag)}</small><strong>${esc(title)}</strong></span></span><span class="cw-card-description">${esc(description)}</span></button>`;
  }
  function browseResults() {
    const swimmer = studying();
    const matches = lesson => (!browser.filter || [lesson.focus, lesson.level].includes(browser.filter)) && (!browser.favorites || record(swimmer?.id, progressKey(lesson.id)).favorite);
    const includes = (...values) => values.join(' ').toLowerCase().includes(browser.query.trim().toLowerCase());
    const lessonMatches = lesson => matches(lesson) && includes(lesson.title, lesson.focus, lesson.level, lesson.cue);
    let html, title = browser.section;
    if (browser.section === 'Courses' || browser.section === 'Themes') {
      html = collections.filter(item => item.category === browser.section && (includes(item.title, item.description) ? item.items.some(id => matches(lessonById(id))) : item.items.some(id => lessonMatches(lessonById(id)))))
        .map(item => {
          const count = item.items.filter(id => record(swimmer?.id, progressKey(id)).ready).length;
          return catalogCard(`collection:${item.id}`, item.title, item.description, item.items[0], `${count}/${item.items.length} ready`);
        }).join('');
    } else {
      const day = Math.floor(Date.parse(`${dateToday()}T12:00:00Z`) / 86400000) % lessons.length;
      const shelf = browser.section === 'Daily' ? [...lessons.slice(day), ...lessons.slice(0, day)] : lessons;
      if (browser.section === 'Daily') title = new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });
      html = shelf.filter(lessonMatches).map((lesson, index) => catalogCard(`lesson:${lesson.id}`, lesson.title, lesson.cue, lesson.id, browser.section === 'Daily' && index === 0 && !browser.query && !browser.filter && !browser.favorites ? 'Today’s focus' : lesson.focus)).join('');
    }
    one(learn, '.cw-results').innerHTML = `<h2>${esc(title)}</h2>${html ? `<div class="cw-catalog">${html}</div>` : '<p class="cw-empty">No lessons match. Clear your search or try another filter.</p>'}`;
  }
  function renderBrowse() {
    const swimmer = studying();
    titled('Learn', `<div class="cw-search"><input type="search" aria-label="Search lessons, courses and themes" placeholder="Search" value="${esc(browser.query)}"></div>
      <div class="cw-segments" role="group" aria-label="Browse learning library">${sections.map(section => `<button type="button" data-cw="section:${section}" aria-pressed="${section === browser.section}">${section}</button>`).join('')}</div>
      <div class="cw-browse-tools"><label>Filter <select class="cw-filter">${option('', 'All topics and levels', browser.filter)}${filters.map(filter => option(filter, filter, browser.filter)).join('')}</select></label><button type="button" data-cw="training" class="cw-link">Training groups</button>${isCoach() ? `<label>Progress for <select class="cw-studying">${app.athletes().map(item => option(item.id, item.name, swimmer?.id)).join('')}</select></label>` : `<span>${esc(swimmer?.name)}</span>`}</div>
      <div class="cw-results"></div>`, button('clear', 'Clear', 'cw-link'), `<button type="button" data-cw="favorites" class="cw-link" aria-pressed="${browser.favorites}">Favorites</button>`);
    browseResults();
  }
  function evidence(race, lap, comparator, requested) {
    const row = lapRow(race, lap);
    const other = comparator && lapRow(comparator, lap);
    const candidates = [
      { id: 'fifteen', label: '15 m split', value: row?.split15, reference: other?.split15, unit: 's', adverse: 1, scale: .2 },
      { id: lap * lapLength(race) < race.length ? 'streamline' : 'finish', label: 'Turn / finish time', value: row?.turnTime, reference: other?.turnTime, unit: 's', adverse: 1, scale: .2 },
      { id: 'breakout', label: 'Underwater velocity', value: row?.underwaterVelocity, reference: other?.underwaterVelocity, unit: `${courseUnit(race)}/s`, adverse: -1, scale: .1 }
    ];
    if (/freestyle|front crawl/i.test(race.stroke)) candidates.push(
      { id: 'catch', label: 'Distance per cycle', value: row?.distancePerCycle, reference: other?.distancePerCycle, unit: `${courseUnit(race)}/cycle`, adverse: -1, scale: .1 },
      { id: 'tempo', label: 'Tempo', value: row?.tempo, reference: other?.tempo, unit: 's/cycle', adverse: 1, scale: .1 },
      { id: 'cycles', label: 'Cycles', value: row?.cycles, reference: other?.cycles, unit: 'cycles', adverse: 1, scale: 1 }
    );
    const measured = candidates.filter(item => Number.isFinite(item.value));
    const ranked = measured.filter(item => Number.isFinite(item.reference) && (item.value - item.reference) * item.adverse > 0);
    ranked.sort((a, b) => (b.value - b.reference) * b.adverse / b.scale - (a.value - a.reference) * a.adverse / a.scale);
    const selected = measured.find(item => item.id === requested) ?? ranked[0] ?? measured[0];
    const value = segment(race, lap), earlier = comparator && segment(comparator, lap);
    const summary = Number.isFinite(value) ? `${raceTimeLabel(race)} length split: ${fmt(value)} s${Number.isFinite(earlier) ? ` vs ${fmt(earlier)} s (${signed(value - earlier)} s)` : ''}.` : 'No recorded length split.';
    const detail = selected ? `${selected.label}: ${fmt(selected.value)} ${selected.unit}${Number.isFinite(selected.reference) ? ` vs ${fmt(selected.reference)} ${selected.unit} (${signed(selected.value - selected.reference)} ${selected.unit})` : ' from this clip'}.` : Number.isFinite(value) ? 'The split alone does not identify where the time changed. Measure the wall-to-15 m portion separately.' : 'Save a video lap or add a recorded split before scoring this length.';
    return { id: selected?.id ?? 'fifteen', summary, detail, measured, available: Number.isFinite(value) || measured.length > 0 };
  }
  function renderScore() {
    const { race, lap, comparator } = view;
    const saved = record(race.athleteId, scoreKey(race, lap));
    const found = evidence(race, lap, comparator, saved.focus);
    const distance = Math.min(race.length, lap * lapLength(race));
    const suggestion = lessonById(found.id);
    titled('Recommended videos', `<div class="cw-score-head"><h2>${esc(athlete(race.athleteId)?.name ?? 'Swimmer')} · ${distance} ${courseUnit(race)}</h2><p>${esc(race.title)}${comparator ? ` vs ${esc(comparator.title)}` : ''} · Lap ${lap}</p></div>
      <div class="cw-evidence"><strong>${esc(found.summary)}</strong><p>${esc(found.detail)}</p></div>
      ${isCoach() && found.available ? `<form class="cw-form" data-form="score"><h2>Coach’s execution score</h2><label>Practice score<select name="score" required>${option('', 'Choose a score', saved.score ?? '')}${[['1','1 · Rebuild the skill'],['2','2 · Needs practice'],['3','3 · Inconsistent'],['4','4 · Usually repeatable'],['5','5 · Repeatable under effort']].map(([value, label]) => option(value, label, saved.score ?? '')).join('')}</select></label>
      <label>Focus to review<select name="focus">${option('', 'Use the recorded evidence', saved.focus ?? '')}${found.measured.map(item => option(item.id, item.label, saved.focus ?? '')).join('')}</select></label>
      <label>Feedback for ${esc(athlete(race.athleteId)?.name ?? 'this swimmer')}<textarea name="note" rows="2" maxlength="500" placeholder="What should the swimmer measure next?">${esc(saved.note)}</textarea></label>
      <button class="cw-primary" type="submit">Save score & show suggestion</button></form>` : saved.score ? `<p class="cw-hint">Coach score ${esc(saved.score)}/5${saved.note ? ` · ${esc(saved.note)}` : ''}</p>` : ''}
      ${found.available ? `<section class="cw-suggestion"><h2>Suggested video</h2><p>${saved.score ? `Coach score ${esc(saved.score)}/5. ${Number(saved.score) <= 2 ? 'Start at easy effort and establish a repeatable baseline.' : Number(saved.score) <= 4 ? 'Repeat at the same effort to check consistency.' : 'Recheck the cue under race effort after a warm-up.'} ` : ''}Use this as a practice option, not a diagnosis from the split.</p>${catalogCard(`suggested:${suggestion.id}`, suggestion.title, suggestion.exercise, suggestion.id, 'Technique demonstration')}</section>` : ''}${message}`,
      button('score-back', view.returnCompare ? '‹ Compare' : '‹ Race', 'cw-link'), button('browse', 'Learn Library', 'cw-link'));
  }

  function renderCollection() {
    const collection = view.collection, swimmer = studying();
    const count = collection.items.filter(id => record(swimmer?.id, progressKey(id)).ready).length;
    titled(collection.title, `<div class="cw-course-progress"><label>${esc(swimmer?.name ?? 'Swimmer')} · ${count} of ${collection.items.length} ready <progress max="${collection.items.length}" value="${count}"></progress></label><p>${esc(collection.description)}</p></div>
      <ol class="cw-course-list">${collection.items.map((id, index) => {
        const lesson = lessonById(id), ready = record(swimmer?.id, progressKey(id)).ready;
        return `<li>${button(`course-lesson:${id}`, `${index + 1}. ${lesson.title}`)}<span>${ready ? 'Ready ✓' : 'To practice'}</span></li>`;
      }).join('')}</ol>`, button('browse', `‹ ${collection.category}`, 'cw-link'));
  }
  function renderLesson() {
    const { lesson, collection, lap, assignment } = view;
    const swimmer = studying();
    const data = record(swimmer?.id, progressKey(lesson.id));
    const sharedRace = assignment?.source?.athleteId === swimmer?.id ? assignment.source : null;
    const race = view.race ?? sharedRace;
    const sourceLap = lap ?? sharedRace?.lap;
    const score = race && record(race.athleteId, scoreKey(race, sourceLap));
    const received = assignment && record(swimmer?.id, receiptKey(assignment.id)).receivedAt;
    const groupOptions = app.groups().filter(group => app.athletes().some(item => item.groupId === group.id));
    titled(lesson.title, `<div class="cw-lesson-layout"><section><video class="cw-lesson-video" controls playsinline preload="metadata" src="${media(lesson.id, 'mp4')}" poster="${media(lesson.id, 'webp')}" aria-label="${esc(lesson.title)} demonstration"></video><p class="cw-media-error" hidden>Local technique video could not be played.</p>
      <div class="cw-chapters" role="group" aria-label="Seek technique demonstration">${lesson.chapters.map((text, index) => `<button type="button" data-cw="seek:${index}" aria-pressed="${index === 0}">${esc(text.split(' · ')[0])}</button>`).join('')}</div>
      <details class="cw-technique-notes"><summary>Technique steps</summary><ol>${lesson.chapters.map(text => `<li>${esc(text)}</li>`).join('')}</ol></details>
      <p class="cw-hint">Original silent technique animation · ${esc(lesson.focus)} · ${esc(lesson.level)}</p></section>
      <div class="cw-lesson-body"><h2>On deck</h2><p>${esc(lesson.cue)}</p><p>${esc(lesson.exercise)}</p>
      ${race && swimmer?.id === race.athleteId ? `<div class="cw-evidence"><strong>${esc(race.title)} · Lap ${sourceLap}</strong>${score?.note ? `<p>${esc(score.note)}</p>` : ''}</div>` : ''}
      ${assignment ? `<div class="cw-evidence"><strong>Training group · ${esc(assignment.due)}</strong>${assignment.note ? `<p>${esc(assignment.note)}</p>` : ''}${received ? '<p>Received on this device.</p>' : ''}</div>` : ''}
      ${swimmer ? `<form data-form="feedback" class="cw-form"><label>${isCoach() ? 'Coach note for' : 'Practice notes ·'} ${esc(swimmer.name)}<textarea name="feedback" rows="2" maxlength="500" placeholder="Record what happened in the pool.">${esc(profile().role === 'coach' ? data.coachNote : data.practiceNote)}</textarea></label>
      ${isCoach() && data.practiceNote ? `<p class="cw-hint">Swimmer practice notes: ${esc(data.practiceNote)}</p>` : !isCoach() && data.coachNote ? `<p class="cw-hint">Coach note: ${esc(data.coachNote)}</p>` : ''}<button type="submit">Save feedback</button></form><div class="cw-ready">${button('ready', data.ready ? 'Ready ✓ · Mark for more practice' : 'I own it. Ready to move on.', 'cw-primary')}${collection && data.ready ? button('next-lesson', 'Next lesson ›', 'cw-link') : ''}</div>` : ''}
      ${isCoach() && groupOptions.length ? `<details class="cw-share"><summary>Schedule & share with training group</summary><form data-form="schedule" class="cw-form"><label>Training group<select name="group">${groupOptions.map(group => option(group.id, group.name, swimmer?.groupId)).join('')}</select></label><label>Practice date<input type="date" name="due" value="${dateToday()}" min="${dateToday()}" required></label><label>Group instruction<textarea name="note" rows="2" maxlength="500" placeholder="Add a note for the group"></textarea></label><button type="submit" class="cw-primary">Share on this device</button><p class="cw-hint">Only local swimmers in the chosen group receive the assignment.</p></form></details>` : ''}${message}</div></div>`, button('lesson-back', collection ? '‹ Course' : assignment ? '‹ Training group' : race ? '‹ Suggested' : '‹ Learn', 'cw-link'), swimmer ? button('favorite-lesson', data.favorite ? '★ Favorite' : '☆ Favorite', 'cw-link') : '');
    const video = one(learn, 'video');
    video.addEventListener('error', () => { video.nextElementSibling.hidden = false; });
    if (Number.isFinite(data.position) && data.position > 0) playHead(video, data.position);
    function remember() {
      const position = video.ended ? 0 : video.currentTime;
      if (swimmer && Number.isFinite(video.duration) && record(swimmer.id, progressKey(lesson.id)).position !== position) {
        writeRecord(swimmer.id, progressKey(lesson.id), { position });
      }
    }
    video.addEventListener('pause', remember);
    video.addEventListener('seeked', remember);
    const chapters = learn.querySelectorAll('.cw-chapters button');
    let chapter = 0;
    video.addEventListener('timeupdate', () => {
      const active = Math.min(chapters.length - 1, Math.floor(video.currentTime / 2.67));
      if (active === chapter) return;
      chapters[chapter].setAttribute('aria-pressed', 'false');
      chapters[active].setAttribute('aria-pressed', 'true');
      chapter = active;
    });
    video.addEventListener('ended', remember);
  }

  function renderTraining() {
    const swimmer = studying();
    const group = view.group;
    const coach = isCoach();
    const groups = coach ? app.groups() : app.groups().filter(item => item.id === swimmer?.groupId);
    if (!group) {
      titled('Training groups', `<ul class="cw-course-list">${groups.map(item => `<li>${button(`group:${esc(item.id)}`, item.name)}<span>${app.athletes().filter(member => member.groupId === item.id).length} swimmers</span></li>`).join('')}</ul>${groups.length ? '' : '<p class="cw-empty">This swimmer has no local training group.</p>'}`, button('browse', '‹ Learn', 'cw-link'));
      return;
    }
    const roster = app.athletes().filter(item => item.groupId === group.id);
    const assignments = state.assignments.filter(item => item.groupId === group.id && (coach || (item.recipients.includes(swimmer?.id) && item.due <= dateToday()))).sort((a, b) => a.due.localeCompare(b.due));
    titled(group.name, `<div class="cw-course-progress"><h2>${coach ? 'Scheduled lessons' : 'Your assignments'}</h2><p>${coach ? esc(roster.map(item => item.name).join(', ')) : esc(swimmer?.name)} · On this device</p></div>
      ${assignments.length ? `<ul class="cw-assignments">${assignments.map(item => {
        const lesson = lessonById(item.lessonId);
        const opened = item.recipients.filter(id => record(id, receiptKey(item.id)).receivedAt).length;
        const received = swimmer && record(swimmer.id, receiptKey(item.id)).receivedAt;
        return `<li><img src="${media(lesson.id, 'webp')}" alt=""><div><strong>${esc(lesson.title)}</strong><p>${esc(item.due)} · ${coach ? `${opened}/${item.recipients.length} opened${item.due > dateToday() ? ' · Scheduled' : ''}` : received ? 'Received' : 'New lesson'}</p>${item.note ? `<p>${esc(item.note)}</p>` : ''}</div>${button(`assignment:${item.id}`, coach || received ? 'Open lesson' : 'Receive & open', 'cw-link')}</li>`;
      }).join('')}</ul>` : '<p class="cw-empty">No lessons to show. A future assignment appears in the swimmer view on its practice date.</p>'}${message}`, button('training', '‹ Groups', 'cw-link'), button('browse', 'Learn Library', 'cw-link'));
  }
  function renderLearn() {
    stopVideos(learn);
    switch (view.kind) {
      case 'browse': renderBrowse(); break;
      case 'score': renderScore(); break;
      case 'collection': renderCollection(); break;
      case 'lesson': renderLesson(); break;
      case 'training': renderTraining(); break;
    }
  }
  function show(next) {
    view = next;
    renderLearn();
    learn.scrollTop = 0;
    focusTitle(learn);
  }
  const browse = () => show({ kind: 'browse' });
  const training = group => show({ kind: 'training', group });
  const lesson = (id, context = {}) => show({ ...context, kind: 'lesson', lesson: lessonById(id) });
  const scoreContext = () => ({ kind: 'score', race: view.race, lap: view.lap, comparator: view.comparator, returnCompare: view.returnCompare });
  function saveLesson(patch) {
    const swimmer = studying();
    return swimmer && writeRecord(swimmer.id, progressKey(view.lesson.id), patch);
  }
  function reportSaved(ok, success) {
    status(learn, ok ? success : 'Could not write to local storage. Keep this view open and try again.');
  }
  learn.addEventListener('input', event => {
    if (event.target.type !== 'search') return;
    browser.query = event.target.value;
    browseResults();
  });
  learn.addEventListener('change', event => {
    if (event.target.matches('.cw-filter')) { browser.filter = event.target.value; browseResults(); }
    if (event.target.matches('.cw-studying')) { coachAthlete = event.target.value; browseResults(); }
  });
  learn.addEventListener('click', event => {
    const control = event.target.closest('button[data-cw]');
    if (!control) return;
    const [action, id] = control.dataset.cw.split(':');
    switch (action) {
      case 'browse': browse(); break;
      case 'training': training(); break;
      case 'group': training(app.groups().find(group => group.id === id)); break;
      case 'clear':
        browser.query = ''; browser.filter = ''; browser.favorites = false; browse(); one(learn, 'input[type="search"]').focus(); break;
      case 'favorites':
        browser.favorites = !browser.favorites; control.setAttribute('aria-pressed', String(browser.favorites)); browseResults(); break;
      case 'section':
        browser.section = id; learn.querySelectorAll('.cw-segments button').forEach(tab => tab.setAttribute('aria-pressed', String(tab === control))); browseResults(); break;
      case 'collection': show({ kind: 'collection', collection: collections.find(item => item.id === id) }); break;
      case 'lesson': lesson(id); break;
      case 'course-lesson': lesson(id, { collection: view.collection }); break;
      case 'suggested': lesson(id, scoreContext()); break;
      case 'seek': playHead(one(learn, 'video'), [0, 2.72, 5.39][Number(id)]); break;
      case 'favorite-lesson': {
        const favorite = !record(studying().id, progressKey(view.lesson.id)).favorite;
        const ok = saveLesson({ favorite });
        if (ok) control.textContent = favorite ? '★ Favorite' : '☆ Favorite';
        reportSaved(ok, favorite ? 'Added to Favorites.' : 'Removed from Favorites.');
        break;
      }
      case 'ready': {
        const ready = !record(studying().id, progressKey(view.lesson.id)).ready;
        const video = one(learn, 'video');
        const position = video.ended ? 0 : video.currentTime;
        const ok = saveLesson({ ready, ...(Number.isFinite(video.duration) ? { position } : {}) });
        if (ok) { renderLearn(); one(learn, '[data-cw="ready"]').focus(); }
        reportSaved(ok, ready ? 'Readiness recorded for this swimmer.' : 'Marked for more practice.');
        break;
      }
      case 'next-lesson': {
        const { collection } = view;
        const next = collection.items[collection.items.indexOf(view.lesson.id) + 1];
        if (next) lesson(next, { collection });
        else show({ kind: 'collection', collection });
        break;
      }
      case 'lesson-back':
        if (view.collection) show({ kind: 'collection', collection: view.collection });
        else if (view.race) show(scoreContext());
        else if (view.assignment) training(app.groups().find(group => group.id === view.assignment.groupId));
        else browse();
        break;
      case 'score-back':
        if (view.returnCompare) {
          returningFromScore = true;
          app.openCompare(view.race.id);
        } else app.openRace(view.race.id);
        break;
      case 'assignment': {
        const assignment = state.assignments.find(item => item.id === id);
        if (!isCoach()) {
          const swimmer = studying();
          if (!assignment.recipients.includes(swimmer?.id) || assignment.due > dateToday()) return;
          if (!record(swimmer.id, receiptKey(id)).receivedAt && !writeRecord(swimmer.id, receiptKey(id), { receivedAt: new Date().toISOString() })) {
            reportSaved(false); return;
          }
        }
        lesson(assignment.lessonId, { assignment });
        break;
      }
    }
  });
  learn.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.target;
    const fields = new FormData(form);
    switch (form.dataset.form) {
      case 'score': {
        if (!isCoach()) return;
        const { race, lap } = view;
        const ok = writeRecord(race.athleteId, scoreKey(race, lap), { score: fields.get('score'), focus: fields.get('focus'), note: fields.get('note').trim() });
        if (ok) { renderScore(); one(learn, '.cw-suggestion button')?.focus(); }
        reportSaved(ok, 'Score and feedback saved for this race length.');
        break;
      }
      case 'feedback': reportSaved(saveLesson({ [isCoach() ? 'coachNote' : 'practiceNote']: fields.get('feedback').trim() }), 'Feedback saved for this swimmer.'); break;
      case 'schedule': {
        if (!isCoach()) return;
        const groupId = fields.get('group'), due = fields.get('due');
        const recipients = app.athletes().filter(item => item.groupId === groupId).map(item => item.id);
        const note = fields.get('note').trim();
        if (!recipients.length || due < dateToday()) return;
        const lessonId = view.lesson.id;
        if (state.assignments.some(item => item.groupId === groupId && item.due === due && item.lessonId === lessonId)) {
          status(learn, 'This lesson is already scheduled for that group and date.');
          return;
        }
        const race = view.race;
        const source = race && recipients.includes(race.athleteId) ? { id: race.id, athleteId: race.athleteId, title: race.title, lap: view.lap } : null;
        const assignment = { id: `lesson-${Date.now()}`, groupId, due, recipients, note, lessonId, source };
        const ok = save({ ...state, assignments: [...state.assignments, assignment] });
        if (ok) training(app.groups().find(group => group.id === groupId));
        reportSaved(ok, due > dateToday() ? 'Scheduled on this device.' : 'Shared on this device.');
        break;
      }
    }
  });
  app.on('lesson', (race, lapIndex) => {
    if (!race || (!isCoach() && race.athleteId !== profile().athleteId)) { browse(); return; }
    if (isCoach()) coachAthlete = race.athleteId;
    const lap = Math.max(1, Math.min(Math.ceil(race.length / lapLength(race)), Number.isInteger(lapIndex) ? lapIndex + 1 : app.draft(race.id).lap ?? 1));
    const comparator = comparators(race).find(item => item.id === pendingComparator) ?? comparators(race)[0];
    const returnCompare = Boolean(pendingComparator);
    pendingComparator = '';
    show({ kind: 'score', race, lap, comparator, returnCompare });
  });
  app.on('group', group => { training(isCoach() || group?.id === studying()?.groupId ? group : undefined); });
  app.on('settings', () => { view = { kind: 'browse' }; renderLearn(); });
  app.on('tab', () => {
    if (learn.hidden) stopVideos(learn);
    if (compare.hidden) stopVideos(compare);
  });
  renderBrowse();
})();
