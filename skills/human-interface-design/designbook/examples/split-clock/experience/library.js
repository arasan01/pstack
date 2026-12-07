(() => {
  'use strict';

  const app = window.SplitClock;
  const $ = id => document.getElementById(id);
  const sheet = $('library-sheet');
  const content = $('sheet-content');
  const file = $('video-file');
  const search = $('gallery-search');
  const filters = { group: '', athlete: '', kind: '', stroke: '', sort: 'modified' };
  const sortOptions = { modified: 'Date modified', newest: 'Newest race', oldest: 'Oldest race', name: 'Swimmer', finish: 'Fastest finish' };
  const strokes = ['Freestyle', 'Backstroke', 'Breaststroke', 'Butterfly', 'Individual medley'];
  const kindOptions = ['Practice', 'Meet'];
  const pools = { LCM: '50 m · Long course', SCM: '25 m · Short course', SCY: '25 yd · Short course' };
  const swimmer = id => app.athletes().find(item => item.id === id);
  const group = id => app.groups().find(item => item.id === id);
  const clock = seconds => Number.isFinite(seconds) ? `${Math.floor(Math.round(seconds * 10) / 600)}:${(Math.round(seconds * 10) % 600 / 10).toFixed(1).padStart(4, '0')}` : '—';
  const sec = seconds => Number.isFinite(seconds) ? seconds.toFixed(1) : '—';
  const courseUnit = pool => pool === 'SCY' ? 'yd' : 'm';
  const latest = race => new Date(app.result(race.id)?.savedAt ?? race.date).getTime();
  let activeTab = 'gallery';
  let sheetStage = '';
  let previewURL;
  let busy = false;

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }
  function button(label, action, className = 'sc-link') {
    const el = node('button', className, label);
    el.type = 'button';
    el.addEventListener('click', action);
    return el;
  }
  function optionSelect(options, value, label) {
    const select = node('select');
    if (label) select.setAttribute('aria-label', label);
    for (const [id, name] of Object.entries(options)) select.add(new Option(name, id));
    select.value = value;
    return select;
  }
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', `#icon-${name}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }
  function describe(race) {
    return `${race.length} ${courseUnit(race.pool)} · ${race.pool} · ${race.stroke} · ${race.kind}`;
  }
  function matchingRaces() {
    const query = search.value.toLowerCase().trim().split(/\s+/);
    return app.races().filter(race => {
      const text = `${race.title} ${swimmer(race.athleteId).name} ${describe(race)} ${race.date} ${group(race.groupId).name}`.toLowerCase();
      return (!filters.group || race.groupId === filters.group) && (!filters.athlete || race.athleteId === filters.athlete)
        && (!filters.kind || race.kind === filters.kind) && (!filters.stroke || race.stroke === filters.stroke)
        && query.every(word => text.includes(word));
    }).sort((a, b) => {
      if (filters.sort === 'oldest') return a.date.localeCompare(b.date);
      if (filters.sort === 'newest') return b.date.localeCompare(a.date);
      if (filters.sort === 'name') return swimmer(a.athleteId).name.localeCompare(swimmer(b.athleteId).name) || b.date.localeCompare(a.date);
      if (filters.sort === 'finish') return a.length - b.length || a.pool.localeCompare(b.pool) || (a.official.finish ?? Infinity) - (b.official.finish ?? Infinity);
      return latest(b) - latest(a);
    });
  }

  function lapTable(race, result) {
    const splits = race.official.splits;
    const laps = result?.laps ?? [];
    const size = race.pool === 'LCM' ? 50 : 25;
    const count = Math.max(splits.length, laps.length);
    const box = node('div', 'sc-lap-scroll');
    if (!count) {
      box.append(node('span', 'sc-no-splits', 'No splits yet'));
      return box;
    }
    const table = node('table', 'sc-laps');
    table.setAttribute('aria-label', `${race.title} splits`);
    const header = table.createTHead().insertRow();
    const corner = node('th', null, 'Lap');
    corner.scope = 'col';
    header.append(corner);
    for (let i = 0; i < count; i++) {
      const cell = node('th', 'hid-evidence-value', `${laps[i]?.distance ?? ((i + 1) * size)} ${courseUnit(race.pool)}`);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    const rows = [
      [race.kind === 'Meet' ? 'Official' : 'Recorded', i => clock(splits[i]), true],
      ['Lap time', i => sec(laps[i]?.lapTime ?? (Number.isFinite(splits[i]) ? splits[i] - (splits[i - 1] ?? 0) : null))],
      ['Breakout', i => sec(laps[i]?.breakoutSplit)],
      ['Cycles', i => laps[i]?.cycles ?? '—']
    ];
    for (const [label, value, recorded] of rows) {
      const row = body.insertRow();
      if (recorded) row.className = 'hid-evidence-result';
      const caption = node('th', null, label);
      caption.scope = 'row';
      row.append(caption);
      for (let i = 0; i < count; i++) row.append(node('td', 'hid-evidence-value', value(i)));
    }
    box.tabIndex = 0;
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', `${race.title} lap measurements`);
    box.append(table);
    return box;
  }
  function raceRow(race) {
    const result = app.result(race.id);
    const wrapper = node('article', 'sc-race');
    const identity = node('div', 'sc-race-identity');
    const hasDraft = app.hasDraft(race.id);
    const open = () => app.openRace(race.id);
    const thumb = button('', open, 'sc-thumb');
    thumb.setAttribute('aria-label', `Open video: ${race.title}`);
    const thumbnail = race.clip.galleryThumb ?? race.clip.poster;
    if (thumbnail) {
      const img = node('img');
      if (race.clip.galleryThumb) {
        img.width = 240;
        img.height = 168;
        img.decoding = 'sync';
      }
      img.src = thumbnail;
      img.alt = '';
      thumb.append(img);
    } else {
      thumb.append(icon('gallery'));
    }
    const play = node('span', 'sc-thumb-play');
    play.append(icon('play'));
    thumb.append(play);
    const details = node('div', 'sc-race-details');
    const name = button(swimmer(race.athleteId).name, () => {
      setSwimmer(race.athleteId);
      $('gallery-swimmers').focus();
    }, 'sc-link sc-race-swimmer');
    const title = button(race.title, open, 'sc-race-title');
    title.dataset.raceId = race.id;
    const meta = node('span', 'sc-race-meta', describe(race));
    const resultLine = node('div', 'sc-result-line hid-evidence-line');
    const time = race.official.finish;
    if (Number.isFinite(time)) {
      resultLine.append(node('strong', 'sc-clock hid-evidence-value hid-evidence-result', clock(time)), node('span', 'sc-muted', race.kind === 'Meet' ? 'Official finish' : 'Practice time'));
    } else {
      resultLine.append(node('span', 'sc-muted', race.kind === 'Meet' ? 'No official time' : 'No practice time'));
    }
    details.append(name, title, meta, resultLine);
    const foot = node('div', 'sc-race-links');
    foot.append(node('time', 'sc-muted', race.date), button(hasDraft ? 'Resume draft' : result ? 'Review' : 'Time video', open));
    if (result) foot.append(button('Recommended videos', () => app.openLesson(race.id)));
    if (!race.clip.src) foot.append(node('span', 'sc-warning', 'Clip unavailable on this device'));
    details.append(foot);
    identity.append(thumb, details);
    wrapper.append(identity, lapTable(race, result));
    return wrapper;
  }
  function renderGallery() {
    const target = $('gallery-list');
    const list = matchingRaces();
    const fragment = document.createDocumentFragment();
    if (!list.length) {
      const empty = node('div', 'sc-empty');
      empty.append(node('strong', null, 'No matching videos'), node('p', null, 'Try another search or clear the gallery filters.'), button('Clear search and filters', clearFilters));
      fragment.append(empty);
    } else {
      for (const race of list) fragment.append(raceRow(race));
    }
    target.replaceChildren(fragment);
    $('gallery-count').textContent = `${list.length} ${list.length === 1 ? 'video' : 'videos'}`;
    $('gallery-groups').textContent = group(filters.group)?.name ?? 'Groups';
    $('gallery-swimmers').textContent = swimmer(filters.athlete)?.name ?? 'Swimmers';
    const scope = $('gallery-scope');
    scope.replaceChildren();
    if (filters.group) scope.append(button('Training group ›', () => app.openGroup(filters.group)));
    else if (app.settings().role !== 'coach') scope.append(node('span', 'sc-muted', swimmer(app.settings().athleteId).name));
    const parts = [filters.kind, filters.stroke].filter(Boolean);
    if (parts.length) scope.append(node('span', 'sc-muted', parts.join(' · ')));
    $('gallery-filter').textContent = parts.length ? `Filter · ${parts.length}` : 'Filter';
  }
  function clearFilters() {
    search.value = '';
    Object.assign(filters, { group: '', athlete: '', kind: '', stroke: '' });
    renderGallery();
    search.focus();
  }
  function setSwimmer(id) {
    filters.athlete = id;
    if (id && filters.group !== swimmer(id).groupId) filters.group = '';
    renderGallery();
  }
  function setGroup(id) {
    filters.group = id;
    if (id && filters.athlete && swimmer(filters.athlete).groupId !== id) filters.athlete = '';
    renderGallery();
  }

  function dropPreviewURL() {
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = null;
  }
  function openSheet(title, nodes, stage = '') {
    $('sheet-title').textContent = title;
    for (const video of content.querySelectorAll('video')) video.pause();
    content.replaceChildren(...nodes);
    sheetStage = stage;
    sheet.classList.toggle('sc-media-sheet', stage === 'preview');
    if (!sheet.open) sheet.showModal();
    else $('sheet-close').focus({ preventScroll: true });
    content.scrollTop = 0;
  }
  function closeSheet() { if (!busy) sheet.close(); }
  $('sheet-close').addEventListener('click', closeSheet);
  sheet.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  sheet.addEventListener('close', () => {
    if (sheet.open) return;
    for (const video of content.querySelectorAll('video')) video.pause();
    content.replaceChildren();
    dropPreviewURL();
    sheetStage = '';
  });
  function menuRow(label, description, action) {
    const row = button('', action, 'sc-menu-row');
    const copy = node('span');
    copy.append(node('strong', null, label));
    if (description) copy.append(node('small', null, description));
    row.append(copy, node('span', 'sc-chevron', '›'));
    return row;
  }
  function actionMenu() {
    const rows = [
      menuRow('Group', group(filters.group)?.name ?? 'All groups', showGroups),
      menuRow('Sort by', sortOptions[filters.sort], showSort),
      menuRow('Filter', filters.kind || filters.stroke ? 'Filters are active' : 'All videos', showFilters)
    ];
    if (app.settings().role === 'coach') rows.push(menuRow('Import video', null, showPick), menuRow('Queue', 'Local camera and recovery clips', showQueue));
    rows.push(menuRow('Compare swims', null, showComparePicker));
    openSheet('Actions', rows);
  }
  function showGroups() {
    const profile = app.settings();
    const list = profile.role === 'coach' ? app.groups() : [group(swimmer(profile.athleteId).groupId)];
    const rows = [menuRow('All videos', !filters.group ? 'Currently selected' : null, () => { setGroup(''); closeSheet(); })];
    for (const entry of list) {
      const count = app.races().filter(race => race.groupId === entry.id).length;
      const item = node('div', 'sc-group-option');
      item.append(menuRow(entry.name, `${count} ${count === 1 ? 'video' : 'videos'}${filters.group === entry.id ? ' · Selected' : ''}`, () => {
        setGroup(entry.id);
        closeSheet();
      }), button('Training group', () => {
        setGroup(entry.id);
        closeSheet();
        app.openGroup(entry.id);
      }));
      rows.push(item);
    }
    openSheet('Groups', rows);
  }
  function showSwimmers() {
    const profile = app.settings();
    const list = app.athletes().filter(item => profile.role === 'coach' || profile.athleteId === item.id);
    const rows = [menuRow('All swimmers', !filters.athlete ? 'Currently selected' : null, () => { setSwimmer(''); closeSheet(); })];
    for (const entry of list) {
      rows.push(menuRow(entry.name, `${group(entry.groupId).name}${filters.athlete === entry.id ? ' · Selected' : ''}`, () => {
        setSwimmer(entry.id);
        closeSheet();
      }));
    }
    openSheet('Swimmers', rows);
  }
  function showSort() {
    const rows = Object.entries(sortOptions).map(([value, label]) => menuRow(label, filters.sort === value ? 'Currently selected' : null, () => {
      filters.sort = value;
      renderGallery();
      closeSheet();
    }));
    openSheet('Sort videos', rows);
  }
  function field(label, input) {
    const row = node('label', 'sc-form-row');
    row.append(node('span', null, label), input);
    return row;
  }
  function showFilters() {
    const kinds = optionSelect({ '': 'All', Practice: 'Practice', Meet: 'Meet' }, filters.kind);
    const stroke = optionSelect({ '': 'All', ...Object.fromEntries(strokes.map(name => [name, name])) }, filters.stroke);
    const form = node('div', 'sc-form');
    const footer = node('div', 'sc-dialog-actions');
    footer.append(button('Reset', () => { kinds.value = ''; stroke.value = ''; }), button('Apply filters', () => {
      filters.kind = kinds.value;
      filters.stroke = stroke.value;
      renderGallery();
      closeSheet();
    }, 'sc-primary'));
    form.append(field('Session', kinds), field('Stroke', stroke), footer);
    openSheet('Filter videos', [form]);
  }
  function showComparePicker() {
    const eligible = race => Number.isFinite(race.official.finish) || app.result(race.id);
    const list = app.races().filter(eligible);
    const visible = new Set(matchingRaces().map(race => race.id));
    list.sort((a, b) => Number(visible.has(b.id)) - Number(visible.has(a.id)) || b.date.localeCompare(a.date));
    const rows = [node('p', 'sc-sheet-copy', 'Choose a saved swim. The next screen pairs it with another swim by the same swimmer, stroke and course.')];
    for (const race of list) rows.push(menuRow(`${swimmer(race.athleteId).name} · ${race.title}`, `${describe(race)} · ${clock(race.official.finish)}`, () => {
      closeSheet();
      app.openCompare(race.id);
    }));
    if (!list.length) rows.push(node('p', 'sc-sheet-copy', 'No timed swims are available for this profile.'));
    openSheet('Compare swims', rows);
  }

  function showPick(message = '') {
    if (app.settings().role !== 'coach') {
      openSheet('Import video', [node('p', 'sc-sheet-copy', 'Switch to the Coach view in Settings to add video.')]);
      return;
    }
    dropPreviewURL();
    const rows = [];
    if (message) rows.push(node('p', 'sc-warning sc-sheet-copy', message));
    rows.push(menuRow('Choose video file…', 'Pick a clip from this device', () => {
      file.value = '';
      file.click();
    }));
    rows.push(menuRow('Deck start · 200 m freestyle', 'Bundled original · includes the start signal', () => {
      showPreview({ ...app.example, sample: true });
    }));
    openSheet('Import video', rows, 'picker');
  }
  function showPreview(source, values) {
    const player = node('video', 'sc-import-video');
    player.controls = true;
    player.playsInline = true;
    player.preload = 'auto';
    player.setAttribute('aria-label', source.name);
    if (source.poster) player.poster = source.poster;
    const info = node('p', 'sc-sheet-copy', 'Opening video…');
    info.setAttribute('role', 'status');
    const actions = node('div', 'sc-dialog-actions');
    const back = source.id ? showQueue : showPick;
    const select = button('Select', () => showSetup(source, values), 'sc-primary');
    select.disabled = true;
    actions.append(button('Back', () => back(), 'sc-secondary'), select);
    player.addEventListener('loadeddata', () => {
      select.disabled = false;
      info.textContent = source.marks?.length ? `${source.name} · ${liveMarkCount(source.marks.length)}` : source.name;
      if (!source.poster && player.videoWidth && player.videoHeight) {
        const thumbnail = node('canvas');
        thumbnail.width = Math.min(256, player.videoWidth);
        thumbnail.height = Math.max(1, Math.round(thumbnail.width * player.videoHeight / player.videoWidth));
        const context = thumbnail.getContext('2d');
        if (context) {
          context.drawImage(player, 0, 0, thumbnail.width, thumbnail.height);
          source.poster = thumbnail.toDataURL('image/webp', .7);
        }
      }
    });
    player.addEventListener('error', () => {
      info.textContent = 'This browser cannot open the video. Go back and choose another file.';
      info.classList.add('sc-warning');
    });
    player.src = source.src;
    openSheet('Preview video', [player, info, actions], 'preview');
  }
  function number(name, min, max, step, value) {
    const el = node('input');
    el.type = 'number';
    el.name = name;
    el.min = min;
    el.max = max;
    el.step = step;
    if (value != null) el.value = value;
    return el;
  }
  function showSetup(source, previous) {
    const values = previous ?? { ...source, kind: source.id ? 'Practice' : 'Meet', title: source.sample ? 'Deck start review' : source.name.replace(/\.[^.]+$/, '') };
    const form = node('form', 'sc-form');
    const title = node('input');
    title.name = 'title';
    title.required = true;
    title.maxLength = 80;
    title.value = values.title;
    const athlete = optionSelect(Object.fromEntries(app.athletes().map(item => [item.id, item.name])), values.athleteId ?? app.settings().athleteId);
    const stroke = optionSelect(Object.fromEntries(strokes.map(name => [name, name])), values.stroke ?? strokes[0]);
    const pool = optionSelect(pools, values.pool ?? app.settings().pool);
    const length = optionSelect(Object.fromEntries([25, 50, 100, 150, 200, 400, 800, 1500, 1650].map(distance => [distance, distance])), String(values.length ?? 200));
    const session = optionSelect(Object.fromEntries(kindOptions.map(name => [name, name])), values.kind);
    const lane = number('lane', 1, 10, 1, values.lane);
    const finish = number('finish', 0.1, 3600, 0.1, values.finish);
    const finishLabel = node('span', null, 'Official time (s), optional');
    const finishRow = node('label', 'sc-form-row');
    finishRow.append(finishLabel, finish);
    const updateLabels = () => {
      finishLabel.textContent = `${session.value === 'Meet' ? 'Official' : 'Practice'} time (s), optional`;
      for (const opt of length.options) {
        opt.textContent = `${opt.value} ${courseUnit(pool.value)}`;
        opt.disabled = Number(opt.value) % (pool.value === 'LCM' ? 50 : 25) !== 0;
      }
      if (length.selectedOptions[0]?.disabled) length.value = '50';
    };
    pool.addEventListener('change', updateLabels);
    session.addEventListener('change', updateLabels);
    updateLabels();
    function readValues() {
      return { title: title.value.trim(), athleteId: athlete.value, stroke: stroke.value, pool: pool.value, length: Number(length.value), kind: session.value, lane: lane.valueAsNumber || null, finish: finish.valueAsNumber || null };
    }
    const msg = node('p', 'sc-footnote', 'This time stays separate from measurements you mark on the video.');
    msg.setAttribute('role', 'status');
    const footer = node('div', 'sc-dialog-actions');
    const save = node('button', 'sc-primary', 'Save and open editor');
    save.type = 'submit';
    footer.append(button('Back to preview', () => showPreview(source, readValues()), 'sc-secondary'), save);
    form.append(field('Video name', title), field('Swimmer name', athlete), field('Stroke type', stroke), field('Pool type', pool), field('Event length', length), field('Session', session), field('Lane, optional', lane), finishRow, msg, footer);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const { finish: enteredTime, ...record } = readValues();
      if (busy) return;
      if (!record.title) {
        msg.textContent = 'Enter a name for the video.';
        title.focus();
        return;
      }
      const useSplits = source.sample && enteredTime === source.finish && record.length === source.length && record.pool === source.pool;
      const splits = useSplits ? [...source.splits] : [];
      busy = true;
      save.disabled = true;
      msg.textContent = 'Saving video…';
      try {
        const stored = source.file ? { ...await app.storeClip(source.file, source.name), poster: source.poster } : source;
        const result = app.addRace({ ...record, official: { finish: enteredTime, splits } }, stored);
        if (stored.marks?.length) app.saveDraft(result.id, { marks: stored.marks, dirty: true, finalized: false });
        busy = false;
        const kept = result.durable && app.storageStatus().metadataAvailable;
        if (kept) closeSheet();
        app.openRace(result.id);
        if (!kept) reportSessionOnly(stored);
      } catch {
        msg.textContent = 'The clip could not be saved. The preview is still available; try again.';
      } finally {
        busy = false;
        save.disabled = false;
      }
    });
    openSheet('Edit', [form], 'setup');
  }
  function reportSessionOnly(clip) {
    const actions = node('div', 'sc-dialog-actions');
    if (clip.id) actions.append(downloadLink(clip));
    actions.append(button('Continue editing', closeSheet, 'sc-primary'));
    openSheet('Saved for this session', [node('p', 'sc-sheet-copy', 'Browser storage did not keep this video and its details together. You can finish this edit while the page stays open. Keep your original video or download a copy.'), actions]);
  }
  function downloadLink(clip) {
    const link = node('a', 'sc-link', 'Download video');
    link.href = clip.src;
    link.download = clip.name;
    return link;
  }
  function liveMarkCount(count) {
    return `${count} live ${count === 1 ? 'mark' : 'marks'}`;
  }
  function showQueue() {
    const rows = [node('p', 'sc-sheet-copy', 'Stopped recordings and their live marks wait here until you add details. Downloads contain the video only. Nothing uploads.')];
    for (const clip of app.pendingClips()) {
      const line = node('div', 'sc-queue-row');
      const storage = clip.durable ? 'Stored on this device' : 'This session only · download before leaving';
      const main = menuRow(clip.name, clip.marks.length ? `${storage} · ${liveMarkCount(clip.marks.length)}` : storage, () => showPreview(clip));
      line.append(main, downloadLink(clip), button('Remove', () => confirmRemoval(clip)));
      rows.push(line);
    }
    if (!app.pendingClips().length) rows.push(node('p', 'sc-empty', 'No recordings waiting for details.'));
    openSheet('Queue', rows, 'queue');
  }
  function confirmRemoval(clip) {
    const msg = node('p', 'sc-sheet-copy', `Remove “${clip.name}” from this browser? This cannot be undone.`);
    const actions = node('div', 'sc-dialog-actions');
    actions.append(button('Keep clip', showQueue, 'sc-secondary'), button('Remove clip', async () => {
      try { await app.discardClip(clip.id); showQueue(); }
      catch { msg.textContent = 'The browser could not remove this clip. It is still in the queue.'; }
    }, 'sc-danger'));
    openSheet('Remove recording', [msg, actions]);
  }
  file.addEventListener('change', () => {
    const selected = file.files[0];
    if (!selected) return;
    if (!selected.size || (selected.type && !selected.type.startsWith('video/') && !/\.(mp4|mov|m4v|webm)$/i.test(selected.name))) {
      showPick('Choose a nonempty video file such as MP4, MOV or WebM.');
      return;
    }
    dropPreviewURL();
    previewURL = URL.createObjectURL(selected);
    showPreview({ src: previewURL, name: selected.name, file: selected });
  });

  const camera = $('camera-preview');
  const cameraStatus = $('camera-status');
  const livePanel = $('camera-marks');
  const liveStatus = $('camera-mark-status');
  const liveButtons = [...livePanel.querySelectorAll('[data-live-mark]')];
  let cameraState = 'off';
  let stream;
  let recorder;
  let cameraRequest = 0;
  let started;
  let timer;
  let liveMarks = [];
  function refreshLiveButtons() {
    const first = liveMarks[0];
    const finished = liveMarks.at(-1)?.type === 'finish';
    for (const control of liveButtons) {
      control.disabled = finished || (control.dataset.liveMark === 'start' ? Boolean(first) : !first);
    }
  }
  function addLiveMark(control) {
    if (cameraState !== 'recording' || recorder?.state !== 'recording' || control.disabled) return;
    const type = control.dataset.liveMark;
    const time = (performance.now() - started) / 1000;
    if (time <= (liveMarks.at(-1)?.time ?? -1)) return;
    liveMarks.push({ id: `live-${liveMarks.length + 1}`, type, time });
    liveStatus.textContent = `${control.textContent} · ${clock(time)} into this video. ${liveMarkCount(liveMarks.length)}.`;
    refreshLiveButtons();
    if (type === 'start') livePanel.querySelector('[data-live-mark="stroke"]').focus();
    if (type === 'finish') $('camera-stop').focus();
  }
  for (const control of liveButtons) control.addEventListener('click', () => addLiveMark(control));
  function setCamera(state, message) {
    cameraState = state;
    const coach = app.settings().role === 'coach';
    const live = ['preview', 'recording', 'saving'].includes(state) && !!stream;
    cameraStatus.textContent = message;
    camera.hidden = !live;
    $('camera-frame-guide').hidden = !live;
    $('camera-guide').hidden = live;
    $('camera-open').hidden = !coach || live || state === 'saving';
    $('camera-open').disabled = state === 'requesting';
    $('camera-close').hidden = state !== 'preview';
    $('camera-start').hidden = state !== 'preview';
    $('camera-stop').hidden = state !== 'recording';
    $('camera-clock').hidden = state !== 'recording';
    livePanel.hidden = state !== 'recording';
    liveStatus.hidden = livePanel.hidden;
    $('record-import').hidden = !coach || state === 'recording';
    $('record-queue').hidden = !coach || state === 'recording';
  }
  function releaseCamera() {
    cameraRequest++;
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    camera.srcObject = null;
  }
  async function openCamera() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setCamera('off', 'Camera recording is unavailable in this browser or host. Import a video instead.');
      return;
    }
    const request = ++cameraRequest;
    setCamera('requesting', 'Waiting for the browser’s camera decision…');
    let granted;
    try {
      granted = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: app.settings().facing } }, audio: false });
      if (request !== cameraRequest) {
        for (const track of granted.getTracks()) track.stop();
        return;
      }
      stream = granted;
      for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => {
        if (stream !== granted) return;
        if (cameraState === 'recording') stopRecording();
        else if (cameraState === 'preview') {
          releaseCamera();
          setCamera('off', 'The camera disconnected. Open it again or import a video.');
        }
      });
      camera.srcObject = stream;
      camera.hidden = false;
      await camera.play();
      if (request === cameraRequest) setCamera('preview', 'Live preview · start recording before the signal. Video only.');
    } catch (error) {
      if (request !== cameraRequest) return;
      releaseCamera();
      const detail = error.name === 'NotAllowedError' ? 'Camera access was not granted.' : error.name === 'NotFoundError' ? 'No camera was found.' : 'The camera could not be started.';
      setCamera('off', `${detail} Check your browser or device settings, or import a video.`);
    }
  }
  function updateCameraClock() {
    const seconds = Math.floor((performance.now() - started) / 1000);
    $('camera-clock').value = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
  function startRecording() {
    if (cameraState !== 'preview') return;
    const chunks = [];
    let recordingError = false;
    try {
      const mimeType = ['video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
      recorder.addEventListener('error', () => { recordingError = true; });
      recorder.addEventListener('stop', async () => {
        clearInterval(timer);
        const type = recorder.mimeType || chunks[0]?.type;
        recorder = null;
        releaseCamera();
        if (!chunks.length) {
          setCamera('off', 'No video was captured. Open the camera to try again or import a video.');
          return;
        }
        setCamera('saving', 'Keeping the captured video in the local queue…');
        const extension = type?.includes('mp4') ? 'mp4' : 'webm';
        const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
        const clip = await app.storeClip(new Blob(chunks, { type }), `Poolside ${stamp}.${extension}`, liveMarks);
        const status = recordingError ? 'The recording was interrupted. The captured portion is in Queue.' : 'Recording stopped. The clip is in Queue until you add details.';
        setCamera('off', clip.durable ? status : `${status} Storage was unavailable; download it before closing this page.`);
        if (activeTab === 'record' && !sheet.open) showPreview(clip);
      }, { once: true });
      started = performance.now();
      recorder.start(1000);
      liveMarks = [];
      refreshLiveButtons();
      liveStatus.textContent = 'Tap Start at the race signal. Live timings are approximate; adjust them frame by frame after recording.';
      updateCameraClock();
      timer = setInterval(updateCameraClock, 200);
      setCamera('recording', 'Recording video locally. Mark one stroke per cycle, each turn at the wall, then Finish. Stop recording to keep the clip.');
      livePanel.querySelector('[data-live-mark="start"]').focus();
    } catch {
      releaseCamera();
      setCamera('off', 'This camera stream could not be recorded. Import a video instead.');
    }
  }
  function stopRecording() {
    if (recorder?.state !== 'recording') return;
    setCamera('saving', 'Stopping the recording…');
    recorder.stop();
  }
  function closeCamera() {
    releaseCamera();
    setCamera('off', 'Camera off. Open it again or import a video.');
  }
  function renderSettings() {
    const { role, athleteId, facing, pool } = app.settings();
    $('settings-role').value = role;
    $('settings-athlete-row').hidden = role === 'coach';
    $('settings-athlete').value = athleteId;
    $('settings-facing').value = facing;
    $('settings-pool').value = pool;
    $('settings-training').textContent = role === 'coach' ? 'Training group' : 'Athlete training';
    $('settings-queue').hidden = role !== 'coach';
    const { videoStore, metadataAvailable, clips, sessionOnly } = app.storageStatus();
    $('settings-storage').value = videoStore === 'opening' ? 'Opening local storage…'
      : videoStore !== 'available' || !metadataAvailable ? 'Limited to this session'
        : `${clips} ${clips === 1 ? 'local clip' : 'local clips'}${sessionOnly ? ` · ${sessionOnly} session only` : ''}`;
  }
  for (const item of app.athletes()) $('settings-athlete').add(new Option(item.name, item.id));
  $('settings-role').addEventListener('change', event => app.updateSettings({ role: event.target.value }));
  $('settings-athlete').addEventListener('change', event => app.updateSettings({ athleteId: event.target.value }));
  $('settings-facing').addEventListener('change', event => app.updateSettings({ facing: event.target.value }));
  $('settings-pool').addEventListener('change', event => app.updateSettings({ pool: event.target.value }));
  $('settings-training').addEventListener('click', () => app.settings().role === 'coach' ? showGroups() : app.openGroup(swimmer(app.settings().athleteId).groupId));
  $('settings-queue').addEventListener('click', showQueue);
  $('gallery-groups').addEventListener('click', showGroups);
  $('gallery-swimmers').addEventListener('click', showSwimmers);
  $('gallery-filter').addEventListener('click', showFilters);
  $('gallery-actions').addEventListener('click', actionMenu);
  search.addEventListener('input', renderGallery);
  $('camera-open').addEventListener('click', openCamera);
  $('camera-start').addEventListener('click', startRecording);
  $('camera-stop').addEventListener('click', stopRecording);
  $('camera-close').addEventListener('click', closeCamera);
  $('record-import').addEventListener('click', () => showPick());
  $('record-queue').addEventListener('click', showQueue);
  app.on('gallery', id => {
    if (!id) return;
    const target = [...document.querySelectorAll('[data-race-id]')].find(el => el.dataset.raceId === id);
    target?.focus();
  });
  app.on('tab', tab => {
    activeTab = tab;
    if (tab !== 'record') {
      if (cameraState === 'recording') stopRecording();
      else if (cameraState === 'requesting' || cameraState === 'preview') closeCamera();
    }
  });
  app.on('settings', ({ role, athleteId }, previous) => {
    if (role !== previous.role || athleteId !== previous.athleteId) {
      filters.athlete = '';
      filters.group = '';
    }
    if (role !== 'coach') setCamera('off', 'Switch to the Coach view in Settings to record or import video.');
    else if (cameraState === 'off' && previous.role !== 'coach') setCamera('off', 'The camera is off. Open it to start a live preview. Video only.');
  });
  app.on('library', () => {
    renderGallery();
    renderSettings();
    if (sheetStage === 'queue' && sheet.open) showQueue();
  });
  renderGallery();
  renderSettings();
  if (app.settings().role !== 'coach') setCamera('off', 'Switch to the Coach view in Settings to record or import video.');
})();
