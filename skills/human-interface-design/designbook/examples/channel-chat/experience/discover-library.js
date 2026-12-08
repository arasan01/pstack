(() => {
  const chat = window.ChannelChat;
  const apps = [
    { id: 'swatch', title: 'Swatch Room', group: 'Activities', art: 'ink', author: 'Lantern Workshop', description: 'Build a three-ink palette together.', about: 'Choose a base ink, a contrast ink, and an accent. The solo preview runs right here without opening a voice channel.' },
    { id: 'press', title: 'Press Queue', group: 'Utilities', art: 'press', author: 'Lantern Workshop', description: 'Book time at the studio press from chat.', about: 'Use /press to request press time. The app reads the booking command and posts a confirmation in the channel.', targets: ['server'], permissions: ['Read the booking command you submit', 'Send a booking confirmation in the selected server'] },
    { id: 'poll', title: 'Pinboard Polls', group: 'Social', art: 'poll', author: 'Studio Tools', description: 'Collect votes without leaving the conversation.', about: 'Use /pinpoll to post a poll with up to four choices. Members vote directly on the poll card.', targets: ['account', 'server'], permissions: ['Read the choices you submit', 'Reply to your poll command'] },
    { id: 'trail', title: 'Trail Log', group: 'Utilities', art: 'trail', author: 'Field Station', description: 'Look up trail notes by route name.', about: 'Use /trail to look up a route note. The app replies when you use the command; it does not read other messages.', targets: ['account'], permissions: ['Read the route name you submit', 'Reply to your lookup command'] }
  ];
  const quests = [
    { id: 'film', art: 'ink', studio: 'Lantern Workshop', title: 'Ink on Paper', type: 'Video Quest', reward: 'Press Proof decoration', description: 'Watch the 12-second study reel from plate to proof.', condition: 'Open to the current study account.', extendedAccess: true },
    { id: 'palette', art: 'trail', studio: 'Swatch Room', title: 'Mix a Three-Ink Palette', type: 'Activity Quest', reward: 'Three-Ink palette badge', description: 'Save three different inks in the Swatch Room activity.', condition: 'Requires membership in Lantern Workshop in this study.', server: 'lantern' }
  ];
  const frames = [
    ['01 · Plate', 'Lock the plate in place. The registration crosses keep the color passes aligned.'],
    ['02 · Ink', 'Roll a thin film of ink over the raised surface before feeding the sheet.'],
    ['03 · Proof', 'Pull the sheet and compare the small crosses in the corners before the full run.']
  ];
  const inks = [['Ochre', '#eebd5c'], ['Brick', '#d97058'], ['Prussian Blue', '#243c68'], ['Parchment', '#ede0c2'], ['Forest', '#36665b']];
  const roles = ['Base ink', 'Contrast ink', 'Accent ink'];
  const paths = {
    apps: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 13v9m-4.5-4.5h9"/>',
    quests: '<path d="M8 20h8M12 16v4m-5-7H6a4 4 0 0 1-4-4V6h5m10 7h1a4 4 0 0 0 4-4V6h-5M7 4h10v7a5 5 0 0 1-10 0z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    ink: '<path d="M5 18 16 4l4 3-11 14H5zm8-10 4 3"/><circle cx="6" cy="8" r="2"/>',
    press: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M3 12h18M8 4h8M10 16h4"/>',
    poll: '<path d="M4 19h16M6 16v-4m6 4V5m6 11V9"/>',
    trail: '<path d="m3 19 6-11 4 6 3-4 5 9zM16 4h3m-1.5-1.5v3"/>',
    play: '<path d="m9 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
  const mark = art => `<span class="library-mark art-${art}">${icon(art)}</span>`;
  const action = (label, code, { primary = false, disabled = false } = {}) => `<button type="button" class="library-button${primary ? ' primary' : ''}" data-library-action="${code}"${disabled ? ' disabled' : ''}>${label}</button>`;
  const pill = (label, selected) => `<button type="button" aria-pressed="${selected}">${label}</button>`;
  function allowed(quest) {
    if (!quest.server) return true;
    const server = chat.server(quest.server);
    return server && chat.membership.membersFor(server).some(({ person }) => person === 'jules');
  }
  const filmDuration = frames.length * 4;
  const progress = new Map(quests.map(({ id }) => [id, { phase: 'new', elapsed: 0 }]));
  const selections = new Map();
  let savedInks = null;

  function artwork(theme, frame = 2) {
    const plate = '<rect x="559" y="43" width="184" height="161" rx="8" fill="#e3a17a"/><path d="M584 68h134v111H584z" stroke="#603750" stroke-width="2" fill="none"/><path d="M577 79h22m-11-11v22m111 78h22m-11-11v22" stroke="#603750" stroke-width="3"/>';
    const roller = '<path d="M577 125h139m-115 0v26h-38v23" fill="none" stroke="#f2d09e" stroke-width="8"/><rect x="620" y="109" width="78" height="31" rx="13" fill="#74375c"/>';
    const print = '<circle cx="679" cy="100" r="16" fill="#e76b59"/><path d="M598 163l34-49 24 29 21-20 36 40z" fill="#713451"/>';
    const landscape = '<circle cx="717" cy="71" r="47" fill="#91c5cd"/><path d="M357 197l117-114 83 76 92-94 154 132z" fill="#457890"/><path d="m460 96 14-13 17 16-19-6zm158 1 31-32 36 31-35-10z" fill="#a6cdd2"/><path d="M288 222l156-64 126 37 168-51 82 42v63H288z" fill="#23505e"/><path d="M367 239c152-75 260 4 368-63" fill="none" stroke="#67a1a4" stroke-width="3" opacity=".7"/>';
    const press = `<g transform="rotate(-11 651 123)">${plate}${frame >= 1 ? roller : ''}${frame >= 2 ? print : ''}</g>`;
    return `<svg class="library-art art-${theme}" viewBox="0 0 800 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${theme === 'trail' ? landscape : press}</svg>`;
  }

  function openDialog(root, title, anchor) {
    const dialog = document.createElement('dialog');
    dialog.className = 'library-dialog';
    dialog.innerHTML = `<header><h2 id="library-dialog-title" tabindex="-1">${title}</h2><button type="button" class="library-icon-button" aria-label="Close" autofocus>${icon('close')}</button></header><div class="library-dialog-content"></div>`;
    dialog.setAttribute('aria-labelledby', 'library-dialog-title');
    const close = dialog.querySelector('button');
    close.onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (anchor.isConnected) anchor.focus({ preventScroll: true });
    }, { once: true });
    root.append(dialog);
    dialog.showModal();
    return {
      dialog,
      show(heading, content) {
        const title = dialog.querySelector('h2');
        title.textContent = heading;
        const body = dialog.querySelector('.library-dialog-content');
        body.innerHTML = content;
        dialog.scrollTop = 0;
        title.focus({ preventScroll: true });
        return body;
      }
    };
  }

  function paletteActivity(modal, onSave, onBack) {
    const draft = savedInks?.slice() || ['', '', ''];
    const body = modal.show('Swatch Room', `<p>Solo activity · Choose three different inks. Only this study can see the palette.</p>
      <div class="library-palette" aria-hidden="true">${roles.map(() => '<span></span>').join('')}</div>
      <form><div class="library-fields">${roles.map((role, index) => `<label>${role}<select name="ink-${index}" required><option value="">Choose an ink</option>${inks.map(([name], ink) => `<option value="${ink}"${draft[index] === String(ink) ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`).join('')}</div>
      <p role="status" class="library-note"></p><footer>${action('Back', 'back')}<button class="library-button primary" type="submit" disabled>Save palette</button></footer></form>`);
    const form = body.querySelector('form');
    const strips = body.querySelector('.library-palette').children;
    function update() {
      for (const [index, strip] of Array.from(strips).entries()) {
        draft[index] = form.elements[`ink-${index}`].value;
        strip.style.backgroundColor = inks[draft[index]]?.[1] ?? '';
        strip.classList.toggle('empty', draft[index] === '');
      }
      const complete = draft.every(ink => ink !== '');
      const duplicate = complete && new Set(draft).size !== roles.length;
      body.querySelector('[role=status]').textContent = duplicate ? 'Choose a different ink for each role.' : '';
      form.querySelector('[type=submit]').disabled = !complete || duplicate;
    }
    form.onchange = update;
    form.onsubmit = event => {
      event.preventDefault();
      savedInks = draft;
      const quest = progress.get('palette');
      if (quest.phase === 'active') {
        quest.palette = draft;
        quest.phase = 'ready';
      }
      onSave(draft);
    };
    body.querySelector('[data-library-action=back]').onclick = onBack;
    update();
  }

  function appDetails(root, app, anchor) {
    const modal = openDialog(root, app.title, anchor);
    function overview() {
      const body = modal.show(app.title, `<div class="library-overview">${mark(app.art)}<div><b>${app.group === 'Activities' ? 'Activity' : 'App'}</b><p>By ${app.author}</p></div></div><h3>Overview</h3><p>${app.about}</p>
        ${selections.has(app.id) ? `<p class="library-note">Last local selection: ${escape(selections.get(app.id))}. Not installed.</p>` : ''}
        <footer>${action(app.targets ? 'Review permissions' : 'Try local activity', 'next', { primary: true })}</footer>`);
      body.querySelector('footer button').onclick = app.targets ? permissions : activity;
    }
    function activity() {
      paletteActivity(modal, palette => {
        const body = modal.show('Palette saved locally', `${paletteResult(palette)}<p>No voice session was started and nothing was shared.</p><footer>${action('Done', 'done', { primary: true })}</footer>`);
        body.querySelector('footer button').onclick = () => modal.dialog.close();
      }, overview);
    }
    function permissions() {
      const servers = Object.values(chat.servers).filter(server => server.manageable);
      const targets = [
        ...(app.targets.includes('account') ? [{ label: 'My study account' }] : []),
        ...(app.targets.includes('server') ? servers.map(({ title }) => ({ label: title })) : [])
      ];
      const body = modal.show('Review permissions', `<p><strong>${app.title}</strong> would request the following access. This preview does not grant it.</p>
        <label class="library-scope">Add to<select${targets.length ? '' : ' disabled'}>${targets.length ? targets.map(({ label }, index) => `<option value="${index}">${escape(label)}</option>`).join('') : '<option>No eligible servers</option>'}</select></label>
        ${app.targets.includes('server') ? '<p class="library-note">Manage Server permission is required to select a server.</p>' : ''}
        <ul class="library-permissions">${app.permissions.map(permission => `<li>${permission}</li>`).join('')}</ul>
        <footer>${action('Back', 'back')}${action('Save local selection', 'confirm', { primary: true, disabled: !targets.length })}</footer>`);
      body.querySelector('[data-library-action=back]').onclick = overview;
      body.querySelector('[data-library-action=confirm]').onclick = () => {
        const target = targets[body.querySelector('select').value].label;
        selections.set(app.id, target);
        const result = modal.show('Selection saved locally', `<p><strong>${app.title}</strong> → ${escape(target)}</p><p>No app was installed, no permissions were granted, and no purchase was made.</p><footer>${action('Done', 'done', { primary: true })}</footer>`);
        result.querySelector('footer button').onclick = () => modal.dialog.close();
      };
    }
    overview();
  }

  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const paletteResult = palette => `<div class="library-palette">${palette.map((index, role) => {
    const [name, hex] = inks[index];
    return `<span style="--ink:${hex}"><b>${roles[role]} · ${name}</b></span>`;
  }).join('')}</div>`;

  function mountApps(panel) {
    const input = panel.querySelector('input');
    const filters = panel.querySelector('.library-filters');
    const grid = panel.querySelector('.library-apps');
    const summary = panel.querySelector('.library-results');
    const cards = [...grid.children];
    function filter() {
      const category = filters.querySelector('[aria-pressed="true"]').textContent;
      const query = input.value.trim().toLowerCase();
      let count = 0;
      apps.forEach((app, index) => {
        const shown = (category === 'All' || category === app.group) &&
          `${app.title} ${app.group} ${app.author} ${app.description}`.toLowerCase().includes(query);
        cards[index].hidden = !shown;
        if (shown) count++;
      });
      summary.textContent = count ? query ? `${count} ${count === 1 ? 'result' : 'results'}` : category === 'All' ? 'Browse Apps' : category : 'No apps match this search.';
    }
    input.oninput = filter;
    filters.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      filters.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      filter();
    };
    for (const [index, card] of cards.entries()) {
      const button = card.firstElementChild;
      button.onclick = () => appDetails(panel, apps[index], button);
    }
    filter();
    return () => ({ query: input.value, category: filters.querySelector('[aria-pressed="true"]').textContent });
  }

  function phaseLabel(entry) {
    return { new: '', active: 'In progress', paused: 'Paused', ready: 'Ready to claim', claimed: 'Claimed locally' }[entry.phase];
  }

  function playFilm(modal, entry, onComplete, { preview = false, onBack } = {}) {
    const replay = !preview && ['ready', 'claimed'].includes(entry.phase);
    let elapsed = preview || replay ? 0 : entry.elapsed;
    let timer = 0;
    let last = 0;
    let frame = -1;
    const body = modal.show(preview ? 'Preview · Ink on Paper' : 'Ink on Paper', `<div class="library-player"></div>
      <progress aria-label="Reel progress" max="${filmDuration}" value="${elapsed}"></progress><div class="library-playback"><span></span><span></span></div>
      <p class="library-note">${preview ? 'Preview only. Watching here does not start the Quest or count toward it.' : replay ? 'Replay only. Your completed Quest is unchanged.' : 'Only playback here counts. Closing or leaving this window pauses your progress.'}</p>
      <footer>${onBack ? action('Back', 'back') : ''}${action('Pause', 'play', { primary: true })}</footer>`);
    const screen = body.querySelector('.library-player');
    const meter = body.querySelector('progress');
    const [status, time] = body.querySelector('.library-playback').children;
    const transport = body.querySelector('[data-library-action=play]');
    const tracks = !preview && !replay;
    function paint() {
      meter.value = elapsed;
      time.textContent = `0:${String(Math.floor(elapsed)).padStart(2, '0')} / 0:${filmDuration}`;
      const next = Math.min(frames.length - 1, Math.floor(elapsed / 4));
      if (next === frame) return;
      frame = next;
      screen.innerHTML = `${artwork('ink', frame)}<div><strong>${frames[frame][0]}</strong><p>${frames[frame][1]}</p></div>`;
    }
    function pause() {
      if (!timer) return;
      cancelAnimationFrame(timer);
      timer = 0;
      if (tracks && entry.phase === 'active') entry.phase = 'paused';
      status.textContent = 'Paused';
      transport.textContent = 'Resume';
    }
    function dispose() {
      pause();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', pause);
      modal.dialog.removeEventListener('close', dispose);
    }
    function tick(now) {
      if (!modal.dialog.isConnected || !modal.dialog.open) { dispose(); return; }
      elapsed = Math.min(filmDuration, elapsed + (now - last) / 1000);
      last = now;
      if (tracks) entry.elapsed = elapsed;
      paint();
      if (elapsed < filmDuration) {
        timer = requestAnimationFrame(tick);
        return;
      }
      timer = 0;
      if (tracks) {
        dispose();
        entry.phase = 'ready';
        onComplete();
      } else {
        status.textContent = 'Reel finished';
        transport.textContent = 'Watch again';
      }
    }
    function play() {
      if (elapsed === filmDuration) elapsed = 0;
      if (tracks) entry.phase = 'active';
      status.textContent = 'Playing';
      transport.textContent = 'Pause';
      last = performance.now();
      timer = requestAnimationFrame(tick);
    }
    function onVisibility() { if (document.hidden) pause(); }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', pause);
    modal.dialog.addEventListener('close', dispose, { once: true });
    transport.onclick = () => timer ? pause() : play();
    if (onBack) body.querySelector('[data-library-action=back]').onclick = () => { dispose(); onBack(); };
    paint();
    play();
  }

  function questDialog(panel, quest, anchor, intent, refresh) {
    const modal = openDialog(panel, quest.title, anchor);
    const entry = progress.get(quest.id);
    const video = quest.id === 'film';
    const permitted = allowed(quest);
    const close = () => modal.dialog.close();
    modal.dialog.addEventListener('close', () => queueMicrotask(refresh), { once: true });
    function details() {
      const done = entry.phase === 'ready' || entry.phase === 'claimed';
      const label = done ? entry.phase === 'ready' ? 'Claim local preview' : 'View local claim' : entry.phase === 'new' ? video ? 'Start Video Quest' : 'Accept Quest' : video ? 'Resume Video Quest' : 'Open Activity';
      const body = modal.show(quest.title, `<div class="library-overview">${mark(quest.art)}<div><b>${quest.type}</b><p>${phaseLabel(entry) || 'Not started'} · ${quest.studio}</p></div></div>
        <h3>How to complete</h3><p>${quest.description}</p><p>${quest.condition}${quest.server ? permitted ? ' Jules is a member.' : ' Jules is not a member.' : ''}</p>
        <h3>Preview reward</h3><p>${quest.reward}. Claims are recorded for this study session only.</p>
        ${quest.extendedAccess ? `<p class="library-note">Membership Plus extends access to eligible claimed decorations. ${chat.people.jules.nitro ? 'Jules has Plus in this study.' : 'The current study account does not have Plus.'} No decoration is delivered here.</p>` : ''}
        <footer>${video ? action(done ? 'Watch again' : 'Preview video', 'watch') : ''}${action(label, 'next', { primary: true, disabled: !permitted })}</footer>`);
      body.querySelector('[data-library-action=next]').onclick = proceed;
      if (video) body.querySelector('[data-library-action=watch]').onclick = () => playFilm(modal, entry, details, { preview: !done, onBack: details });
    }
    function receipt() {
      const body = modal.show('Local claim recorded', `<div class="library-overview">${mark(quest.art)}<div><b>${quest.reward}</b><p>${quest.title} · Claimed locally</p></div></div>${entry.palette ? paletteResult(entry.palette) : ''}<p>Find this record under Claimed Quests. No decoration, currency, code, email, or other reward was delivered.</p><footer>${action('Done', 'done', { primary: true })}</footer>`);
      body.querySelector('footer button').onclick = close;
    }
    function claim() {
      const body = modal.show('Claim local preview', `<div class="library-overview">${mark(quest.art)}<div><b>${quest.reward}</b><p>${quest.title} · Complete</p></div></div><p>This saves a completion record under Claimed Quests for this study session only. It does not deliver a reward.</p><footer>${action('Back', 'back')}${action('Claim local preview', 'claim', { primary: true })}</footer>`);
      body.querySelector('[data-library-action=back]').onclick = details;
      body.querySelector('[data-library-action=claim]').onclick = () => { entry.phase = 'claimed'; receipt(); };
    }
    function proceed() {
      if (!permitted) return details();
      if (entry.phase === 'ready') return claim();
      if (entry.phase === 'claimed') return receipt();
      if (video) return playFilm(modal, entry, details, { onBack: details });
      entry.phase = 'active';
      const body = modal.show(quest.title, `<div class="library-overview">${mark(quest.art)}<div><b>In progress</b><p>Three different inks required</p></div></div><p>Open Swatch Room and save a palette to complete this Quest.</p><footer>${action('Back', 'back')}${action('Open Activity', 'activity', { primary: true })}</footer>`);
      body.querySelector('[data-library-action=back]').onclick = details;
      body.querySelector('[data-library-action=activity]').onclick = () => paletteActivity(modal, details, proceed);
    }
    if (intent === 'primary') proceed();
    else if (intent === 'preview') playFilm(modal, entry, details, { preview: !['ready', 'claimed'].includes(entry.phase), onBack: details });
    else details();
  }

  function mountQuests(panel) {
    const filters = panel.querySelector('.library-filters');
    const cards = panel.querySelector('.library-quests');
    const empty = panel.querySelector('.library-results');
    for (const quest of quests) {
      const card = document.createElement('article');
      card.className = 'library-quest';
      card.innerHTML = `<div class="library-quest-banner art-${quest.art}">${artwork(quest.art)}<div class="library-quest-top"><span>PREVIEW</span><div>
        ${quest.id === 'film' ? `<button type="button" class="library-icon-button" data-library-action="preview" aria-label="Preview ${quest.title}">${icon('play')}</button>` : ''}
        <button type="button" class="library-icon-button" data-library-action="details" aria-label="Details for ${quest.title}">${icon('info')}</button></div></div>
        <div class="library-quest-caption"><strong>${quest.studio}</strong><small>Local study</small></div></div>
        <div class="library-quest-summary">${mark(quest.art)}<div><span class="library-quest-type">${quest.type}</span><h2>${quest.title}</h2><p>${quest.description}</p><p class="library-reward">Preview reward: ${quest.reward}</p><p class="library-quest-state" aria-live="polite"></p></div></div>
        <footer>${action('', 'primary', { primary: true })}</footer>`;
      card.onclick = event => {
        const trigger = event.target.closest('[data-library-action]');
        if (trigger) questDialog(panel, quest, trigger, trigger.dataset.libraryAction, update);
      };
      cards.append(card);
    }
    function update() {
      const claimed = filters.querySelector('[aria-pressed="true"]').textContent === 'Claimed Quests';
      let visible = 0;
      quests.forEach((quest, index) => {
        const entry = progress.get(quest.id);
        const card = cards.children[index];
        card.hidden = claimed && entry.phase !== 'claimed';
        if (!card.hidden) visible++;
        const permitted = allowed(quest);
        card.querySelector('.library-quest-state').textContent = permitted ? phaseLabel(entry) : 'Lantern Workshop members only';
        const trigger = card.querySelector('footer button');
        trigger.textContent = !permitted ? 'View eligibility' : {
          new: quest.id === 'film' ? 'Start Video Quest' : 'Accept Quest', active: 'Open Activity', paused: 'Resume Video Quest', ready: 'Claim local preview', claimed: 'View local claim'
        }[entry.phase];
        trigger.dataset.libraryAction = permitted ? 'primary' : 'details';
      });
      empty.hidden = visible !== 0;
      empty.textContent = 'No local claims yet.';
    }
    filters.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      filters.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      update();
    };
    update();
    return () => ({ category: filters.querySelector('[aria-pressed="true"]').textContent });
  }

  function mount(root, tab, state = {}) {
    const isApps = tab === 'apps';
    const title = isApps ? 'Apps' : 'Quests';
    const categories = isApps ? ['All', 'Activities', 'Utilities', 'Social'] : ['All Quests', 'Claimed Quests'];
    root.innerHTML = `<section class="discover-library" aria-labelledby="library-title"><header class="bar library-header"><h1 id="library-title" tabindex="-1">${icon(tab)} ${title}</h1></header>
      <div class="library-scroller"><div class="library-content">
      ${isApps ? `<label class="library-search">${icon('search')}<span class="sr-only">Search apps</span><input type="search" placeholder="Search apps" autocomplete="off" value="${escape(state.query ?? '')}"></label>` : ''}
      <nav class="library-filters" aria-label="${isApps ? 'App categories' : 'Quest views'}">${categories.map(category => pill(category, category === (state.category ?? categories[0]))).join('')}</nav>
      ${isApps ? `<h2 class="library-results" aria-live="polite"></h2><ul class="library-apps">${apps.map(app => `<li><button type="button" aria-labelledby="library-app-${app.id}" aria-describedby="library-app-description-${app.id}"><span class="library-app-band art-${app.art}"></span>${mark(app.art)}<span class="library-app-info"><strong id="library-app-${app.id}">${app.title}</strong><small>${app.group === 'Activities' ? 'Activity' : app.group} · ${app.author}</small><span id="library-app-description-${app.id}">${app.description}</span></span></button></li>`).join('')}</ul>` : '<p class="library-results" role="status" hidden></p><div class="library-quests"></div>'}
      </div></div></section>`;
    const panel = root.firstElementChild;
    const scroller = panel.querySelector('.library-scroller');
    const capture = isApps ? mountApps(panel) : mountQuests(panel);
    scroller.scrollTop = state.scroll ?? 0;
    return { capture: () => ({ ...capture(), scroll: scroller.scrollTop }) };
  }

  chat.discoverLibrary = { mount };
})();
