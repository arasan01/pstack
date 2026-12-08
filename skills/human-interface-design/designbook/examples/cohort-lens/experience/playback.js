(() => {
  'use strict';
  const app = window.CohortLens;
  const { text } = app;
  const pageOf = event => event.properties['Page URL'];
  const targetOf = event => event.properties.Element;
  const timecode = ms => app.formatTime(Math.floor(ms / 1000));
  const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const listCount = (n, noun) => `${n.toLocaleString()} ${noun}${n === 1 ? '' : 's'}`;
  const sourceKeys = ['ids', 'sessionIds', 'eventIds'];
  const defaults = { days: 30, event: '', browser: '', search: '' };
  const speeds = [.5, 1, 2, 4, 8];
  const stateNames = { product: 'Product detail', cart: 'Shopping bag', checkout: 'Payment', error: 'Payment error', help: 'Checkout help', receipt: 'Order confirmation' };
  const statesByEvent = { 'Session Start': 'product', 'Product Viewed': 'product', 'Add to Cart': 'cart', 'Checkout Started': 'checkout', 'Checkout Error': 'error', 'Help Opened': 'help', 'Purchase Completed': 'receipt' };
  const roleCanSave = () => app.actor().role !== 'Consumer';
  const options = (values, selected) => values.map(([value, label]) => `<option value="${text(value)}"${String(selected) === String(value) ? ' selected' : ''}>${text(label)}</option>`).join('');
  const choices = values => values.map(value => [value, value]);
  const sourceOf = params => Object.fromEntries(sourceKeys.filter(key => params[key] != null).map(key => [key, params[key]]));
  const scoped = source => sourceKeys.some(key => source[key] != null);
  let hostVisible = true;
  document.addEventListener('cohort:visibility', ({ detail }) => { hostVisible = detail.active !== false && detail.visible !== false; });

  function recordings() {
    const bySession = new Map();
    const users = new Map(app.users().map(user => [user.id, user]));
    for (const event of app.events()) {
      if (!event.sessionId) continue;
      if (!bySession.has(event.sessionId)) bySession.set(event.sessionId, []);
      bySession.get(event.sessionId).push(event);
    }
    return [...bySession].map(([id, events]) => {
      events.sort((a, b) => b.day - a.day || a.time - b.time);
      const start = events[0];
      const user = users.get(start.userId);
      let previousOffset = -360;
      let page = pageOf(start);
      let uiState = 'product';
      let errorCode;
      let amount;
      const frames = events.map(event => {
        const at = Math.max(((start.day - event.day) * 1440 + event.time - start.time) * 60000, previousOffset + 360);
        previousOffset = at;
        page = pageOf(event) ?? page;
        uiState = statesByEvent[event.name] ?? uiState;
        if (event.name === 'Checkout Error') errorCode = event.properties['Error Code'];
        if (event.name === 'Purchase Completed') amount = event.properties['Order Value'];
        const target = event.name === 'Element Clicked' ? targetOf(event) : undefined;
        return { at, page, uiState, target, event, errorCode, amount, pending: uiState === 'checkout' && target === 'Continue to payment' };
      });
      return { id, user, start, frames, duration: frames.at(-1).at + 2000 };
    });
  }

  function matchingSessions(list, source) {
    const users = source.ids == null ? null : new Set(source.ids);
    const sessions = source.sessionIds == null ? null : new Set(source.sessionIds);
    const events = source.eventIds == null ? null : new Set(source.eventIds);
    return list.filter(recording => (!users || users.has(recording.user.id)) && (!sessions || sessions.has(recording.id)) &&
      (!events || recording.frames.some(frame => events.has(frame.event.id))));
  }

  function remember(route, key, value) {
    (route.params ??= {})[key] = value;
    if (app.route() === route) history.replaceState({ ...history.state, route }, '');
  }

  function bag() {
    return '<span class="rec-bag" aria-hidden="true"><svg viewBox="0 0 160 130"><path d="M51 47C51 3 109 3 109 47" fill="none" stroke="#65503e" stroke-width="6"/><path d="M38 42h84l10 72H28z" fill="#ac8767" stroke="#765840" stroke-width="2"/><path d="M54 43v69m52-69v69" stroke="#886547" stroke-width="4"/><path d="M64 62h32v22H64z" fill="#c5a17f"/><path d="M76 73h8" stroke="#765840" stroke-width="2"/></svg></span>';
  }

  function storefront(frame, geometry, adorn = target => target === frame.target ? '<i class="rec-pointer"></i>' : '') {
    const button = (label, secondary = false) => `<span class="rec-action${secondary ? ' rec-secondary' : ''}">${text(label)}${adorn(label)}</span>`;
    const item = `<div class="rec-item">${bag()}<span><strong>Canvas Field Bag</strong><small>Natural · One size</small></span></div>`;
    const summary = `<div class="rec-summary">${item}<div><span>Subtotal</span><strong>$28.00</strong></div></div>`;
    let content;
    if (frame.uiState === 'product') {
      content = `<div class="rec-product">${bag()}<div><small>Everyday carry</small><h3>Canvas Field Bag</h3><p>Natural canvas · $28.00</p>${button('Add to Cart')}</div></div>`;
    } else if (frame.uiState === 'cart') {
      content = `<h3>Shopping bag</h3>${summary}${button('Continue to checkout')}`;
    } else if (frame.uiState === 'receipt') {
      content = `<div class="rec-receipt"><span aria-hidden="true">✓</span><h3>Order confirmed</h3><p>Thank you for your order.</p>${item}<strong>${typeof frame.amount === 'number' ? currency.format(frame.amount) : 'Amount not recorded'}</strong></div>`;
    } else {
      const declined = frame.uiState === 'error' || frame.uiState === 'help';
      content = `<h3>Checkout</h3><div class="rec-checkout"><div class="rec-payment"><h4>Payment</h4><div class="rec-mask">Card number <b>•••• •••• •••• ••••</b></div>${declined ? '<div class="rec-warning"><strong>Payment session expired</strong><br>Try again or contact support.</div>' : ''}${button(declined ? 'Retry payment' : 'Continue to payment')}${button('Need help?', true)}${frame.pending ? '<small class="rec-pending">Submitting payment…</small>' : ''}</div>${summary}</div>${frame.uiState === 'help' ? '<div class="rec-help"><h4>Checkout help</h4><p>Your cart is still here. Return to payment to try again.</p></div>' : ''}`;
    }
    return `<div class="rec-store${geometry === 'app' ? ' rec-store-app' : ''}"><div class="rec-store-top"><strong>NORTHSTAR</strong><small>${geometry === 'app' ? 'App' : 'Store'} <span>Bag ${frame.uiState === 'product' || frame.uiState === 'receipt' ? '0' : '1'}</span></small></div><div class="rec-store-content">${content}</div></div>`;
  }

  function replay(root, route) {
    const params = route.params ?? {};
    const all = recordings();
    const playlists = app.project().playlists;
    const playlist = playlists[route.id];
    const [linkedSession, linkedTime, linkedEvent] = !playlist && route.id ? route.id.split('@') : [];
    const baseSource = playlist?.criteria?.source ?? (linkedSession ? { sessionIds: [linkedSession] } : {});
    const entrySource = sourceOf(params);
    const pool = matchingSessions(matchingSessions(all, baseSource), entrySource);
    const sourceTitle = params.title ?? playlist?.criteria?.sourceTitle ?? (linkedSession ? 'Linked recording' : '');
    const sessionState = params.playback ?? {};
    let criteria = { ...defaults, days: scoped(baseSource) || scoped(entrySource) ? 95 : defaults.days, ...playlist?.criteria?.filters, ...sessionState.criteria };
    let sort = sessionState.sort ?? playlist?.sort ?? 'Recent';
    let bookmarksOnly = sessionState.bookmarksOnly ?? false;
    let selectedId = sessionState.selectedId ?? linkedSession;
    let selectedEventId = sessionState.selectedEventId ?? linkedEvent;
    let at = sessionState.at ?? Number(linkedTime || 0);
    let speed = sessionState.speed ?? 1;
    let skipIdle = sessionState.skipIdle ?? true;
    let panel = sessionState.panel ?? 'Activity';
    let activityQuery = sessionState.activityQuery ?? '';
    let feedExpanded = sessionState.feedExpanded ?? false;
    let playerExpanded = sessionState.playerExpanded ?? false;
    let active;
    let visible = [];
    let frameIndex = -1;
    let timer = 0;
    let lastTick = 0;
    let anchor = 0;
    let drawnEventId;
    const pinned = () => playlist?.pinnedRecordingIds ?? [];
    const get = name => root.querySelector(`[data-rec="${name}"]`);
    function rememberPlayer() {
      remember(route, 'playback', { criteria, sort, bookmarksOnly, selectedId, selectedEventId, at, speed, skipIdle, panel, activityQuery, feedExpanded, playerExpanded });
    }
    const nameOptions = choices(app.eventNames);
    const browserOptions = choices([...new Set(pool.map(row => row.user.browser))].sort());
    const editable = roleCanSave();
    root.innerHTML = `<section class="rec-work${playerExpanded ? ' rec-expanded' : ''}">
      <header class="work-header"><div><div class="rec-trail">${scoped(baseSource) || scoped(entrySource) ? '<button type="button" class="icon-button" data-rec="back" aria-label="Back to source">‹</button>' : ''}Session Replay${sourceTitle ? ` / ${text(sourceTitle)}` : ''}</div><h1>${text(playlist?.title ?? params.title ?? 'Session Replay')}</h1></div>
      <div class="tool-row"><button type="button" data-rec="maps" data-focus="replay-maps">Heat Maps</button>${editable ? `<button type="button" data-rec="save" class="primary" data-focus="replay-save">${playlist ? 'Save changes' : 'Save Playlist'}</button>${playlist ? '<button type="button" data-rec="save-new" data-focus="replay-save-new">Save as New</button><button type="button" data-rec="discard" data-focus="replay-discard">Discard changes</button>' : ''}` : ''}</div></header>
      <button type="button" class="rec-feed-toggle" data-rec="feed-toggle" aria-controls="rec-feed" aria-expanded="${feedExpanded}">${feedExpanded ? 'Hide journeys' : 'Journeys'}</button>
      <div class="rec-panes">
        <aside class="rec-feed${feedExpanded ? ' rec-feed-open' : ''}" id="rec-feed" aria-label="Replay journeys">
          <div class="rec-filters"><label class="rec-search"><span>Search journeys</span><input type="search" placeholder="Name, email, or ID" data-rec="search" data-focus="replay-search" value="${text(criteria.search)}"></label>
            <label>Time<select data-rec="days">${options([[7, 'Last 7 days'], [30, 'Last 30 days'], [95, 'All recorded days']], criteria.days)}</select></label>
            <label>Sort<select data-rec="sort">${options(choices(['Recent', 'Most active', 'Longest']), sort)}</select></label>
            <label>Event<select data-rec="event">${options([['', 'Any event'], ...nameOptions], criteria.event)}</select></label>
            <label>Browser<select data-rec="browser">${options([['', 'Any browser'], ...browserOptions], criteria.browser)}</select></label>
            ${playlist ? `<label class="rec-check"><input type="checkbox" data-rec="bookmarks" ${bookmarksOnly ? 'checked' : ''}> Bookmarked only</label>` : ''}
          </div><div class="rec-count" data-rec="count" role="status"></div><div class="rec-rows" data-rec="feed"></div>
        </aside>
        <div class="rec-player" data-rec="player"></div>
        <aside class="rec-inspector" data-rec="inspector" aria-label="Recording inspector"></aside>
      </div></section>`;

    function dirty() {
      const original = playlist.criteria.filters;
      return ['days', 'event', 'browser', 'search'].some(key => original[key] !== criteria[key]) || playlist.sort !== sort;
    }
    function updateHeader() {
      if (playlist && editable) {
        get('save').disabled = !dirty();
        get('save').textContent = dirty() ? 'Save changes' : 'Playlist saved';
        get('discard').disabled = !dirty();
      }
    }
    function syncFilters() {
      for (const key of Object.keys(defaults)) {
        get(key).value = criteria[key];
        get(key).disabled = bookmarksOnly;
      }
      get('sort').value = sort;
      get('sort').disabled = bookmarksOnly;
      if (playlist) get('bookmarks').checked = bookmarksOnly;
      updateHeader();
    }

    function matches(recording) {
      if (bookmarksOnly) return pinned().includes(recording.id);
      if (recording.start.day >= criteria.days || (criteria.browser && recording.user.browser !== criteria.browser)) return false;
      if (criteria.event && !recording.frames.some(frame => frame.event.name === criteria.event)) return false;
      const { name, email, id } = recording.user;
      return `${name} ${email} ${id} ${recording.id}`.toLowerCase().includes(criteria.search.trim().toLowerCase());
    }
    function journeyFeed() {
      const groups = [];
      const latest = new Map();
      for (const row of visible) {
        const minute = row.start.time - row.start.day * 1440;
        const previous = latest.get(row.user.id);
        if (previous && previous.minute - minute <= 30 + row.duration / 60000) {
          previous.rows.push(row);
          previous.minute = minute;
        } else {
          const group = { minute, rows: [row] };
          groups.push(group);
          latest.set(row.user.id, group);
        }
      }
      const activity = rows => rows.reduce((sum, row) => sum + row.frames.length, 0);
      const duration = rows => rows.reduce((sum, row) => sum + row.duration, 0);
      if (sort === 'Most active') groups.sort((a, b) => activity(b.rows) - activity(a.rows));
      if (sort === 'Longest') groups.sort((a, b) => duration(b.rows) - duration(a.rows));
      const rowHTML = row => `<button type="button" class="rec-row" data-recording="${text(row.id)}" data-focus="replay-row-${text(row.id)}" aria-current="${row.id === selectedId}"><strong>${text(row.user.name)}${pinned().includes(row.id) ? ' <span aria-label="Bookmarked">★</span>' : ''}</strong><small>${text(row.user.browser)} · ${app.formatDate(row.start.day)}, ${app.formatTime(row.start.time)}</small><span>${timecode(row.duration)} · ${listCount(row.frames.length, 'event')}</span></button>`;
      const inaccessible = bookmarksOnly ? pinned().filter(id => !pool.some(row => row.id === id)) : [];
      get('count').textContent = `${listCount(groups.length, 'journey')} · ${listCount(visible.length, 'recording')}`;
      get('feed').innerHTML = groups.map(({ rows }) => rows.length === 1 ? rowHTML(rows[0]) :
        `<details ${rows.some(row => row.id === selectedId) ? 'open' : ''}><summary>${text(rows[0].user.name)} · ${listCount(rows.length, 'recording')}</summary>${rows.map(rowHTML).join('')}</details>`).join('') +
        (visible.length ? '' : `<div class="empty-state">${!all.length ? 'No recordings in this data view.' : bookmarksOnly ? 'No available bookmarked recordings.' : !pool.length ? 'No recordings match the source.' : 'No recordings match these filters.'}${pool.length && !bookmarksOnly ? '<button type="button" data-reset-rec>Clear filters</button>' : ''}</div>`) +
        inaccessible.map(id => `<div class="rec-unavailable"><small>${text(id)} · Unavailable in this scope</small>${editable ? `<button type="button" data-remove-pin="${text(id)}">Remove</button>` : ''}</div>`).join('');
      return groups[0]?.rows[0];
    }

    const initialEventIds = params.eventIds ?? playlist?.criteria?.source?.eventIds;
    function choose(row) {
      pause(false);
      active = row;
      selectedId = row?.id;
      const match = row?.frames.find(frame => initialEventIds?.includes(frame.event.id)) ?? row?.frames.find(frame => frame.event.name === criteria.event);
      at = match?.at ?? 0;
      selectedEventId = match?.event.id;
      drawPlayer();
      rememberPlayer();
    }
    function filterFeed() {
      visible = pool.filter(matches).sort((a, b) => a.start.day - b.start.day || b.start.time - a.start.time);
      const first = journeyFeed();
      if (!visible.some(row => row.id === selectedId)) {
        if (active || first) choose(first);
        journeyFeed();
      }
      updateHeader();
    }

    function drawInspector() {
      if (!active) {
        get('inspector').innerHTML = '';
        return;
      }
      const { user, start, id, frames, duration } = active;
      const event = frames[frameIndex]?.event;
      const activity = panel === 'Activity';
      const summary = panel === 'Summary';
      get('inspector').innerHTML = `<div class="rec-inspector-tabs" role="group" aria-label="Inspector view">${['Details', 'Activity', 'Summary'].map(name => `<button type="button" data-panel="${name}" data-focus="replay-${name}" aria-pressed="${name === panel}">${name}</button>`).join('')}</div>${activity ?
        `<div class="rec-activity-search"><input type="search" data-rec="activity-search" data-focus="replay-activity-search" aria-label="Search activity" placeholder="Search activity" value="${text(activityQuery)}"></div><ol class="rec-activity" data-rec="activity"></ol><div class="rec-event-info" data-rec="event-info"></div>` : summary ?
        `<div class="rec-details"><h2>Recording summary</h2><p>Key moments from this recording's fixture events.</p></div><ol class="rec-activity" data-rec="summary">${frames.filter(frame => statesByEvent[frame.event.name] && (frames.length === 1 || frame.event.name !== 'Session Start')).map(frame => momentRow(frame, 'summary', frame.event.properties['Error Code'])).join('')}</ol>` :
        `<div class="rec-details"><h2>${text(user.name)}</h2><p>${text(user.email)}</p><button type="button" data-profile data-focus="replay-profile">View User Profile</button><dl><dt>Recording ID</dt><dd>${text(id)}</dd><dt>Distinct ID</dt><dd>${text(user.id)}</dd><dt>Started (UTC)</dt><dd>${app.date(start.day)} · ${app.formatTime(start.time)}</dd><dt>Duration</dt><dd>${timecode(duration)}</dd><dt>Platform</dt><dd>${text(user.platform)}</dd><dt>Browser</dt><dd>${text(user.browser)}</dd><dt>UTM Medium</dt><dd>${text(user.channel)}</dd><dt>Country</dt><dd>${text(user.country)}</dd></dl></div>`}`;
      if (activity) {
        drawActivity();
        drawEventInfo(event);
      }
    }
    function momentRow({ event, at: moment }, area, detail) {
      const activeMoment = event.id === active.frames[frameIndex]?.event.id;
      return `<li><button type="button" class="rec-activity-row" data-moment="${text(event.id)}" data-focus="replay-${area}-${text(event.id)}" aria-current="${activeMoment ? 'step' : 'false'}"><time>${timecode(moment)}</time><span>${text(event.name)}${detail ? `<small>${text(detail)}</small>` : ''}</span></button></li>`;
    }
    function drawActivity() {
      const query = activityQuery.trim().toLowerCase();
      const rows = active.frames.filter(({ event }) => `${event.name} ${targetOf(event) ?? ''} ${pageOf(event) ?? ''} ${event.properties['Error Code'] ?? ''}`.toLowerCase().includes(query));
      get('activity').innerHTML = rows.map(frame => momentRow(frame, 'activity', targetOf(frame.event))).join('') || '<li class="empty-state">No matching activity.</li>';
    }
    function drawEventInfo(event) {
      const container = get('event-info');
      if (!container || !event) return;
      container.innerHTML = `<h3>${text(event.name)}</h3><dl>${Object.entries(event.properties).map(([key, value]) => `<dt>${text(key)}</dt><dd>${text(value)}</dd>`).join('')}</dl><button type="button" data-open-event data-focus="replay-event-${text(event.id)}">View Event</button>`;
    }

    function drawPlayer() {
      drawnEventId = undefined;
      frameIndex = -1;
      const player = get('player');
      if (!active) {
        player.innerHTML = '<div class="empty-state">Select a journey to view its recording.</div>';
        drawInspector();
        return;
      }
      const { duration, frames } = active;
      at = Math.min(duration, Math.max(0, Number.isFinite(at) ? at : 0));
      player.innerHTML = `<div class="rec-player-bar"><span data-rec="location"></span><button type="button" data-open-map data-focus="replay-map" ${active.user.platform !== 'Web' ? 'disabled title="Heatmaps use web recordings"' : ''}>View Heatmap</button></div>
        <div class="rec-stage" data-rec="stage" aria-label="Recorded storefront"></div>
        <div class="rec-transport"><div class="rec-track"><div class="rec-ticks" aria-hidden="true">${frames.map(frame => `<i style="left:${frame.at * 100 / duration}%"${frame.event.name === 'Checkout Error' ? ' class="rec-error-tick"' : ''}></i>`).join('')}</div><input type="range" data-rec="seek" data-focus="replay-seek" min="0" max="${duration}" step="1" aria-label="Recording position"></div>
          <div class="tool-row"><button type="button" data-prev-event aria-label="Previous event" title="Previous event">‹|</button><button type="button" class="primary" data-rec="run" data-run data-focus="replay-play">Play</button><button type="button" data-next-event aria-label="Next event" title="Next event">|›</button>
          <select data-speed data-focus="replay-speed" aria-label="Playback speed">${options(speeds.map(value => [value, `${value}×`]), speed)}</select><output class="rec-time" data-rec="clock"></output>
          <label class="rec-check"><input type="checkbox" data-idle ${skipIdle ? 'checked' : ''}> Skip inactivity</label>
          <button type="button" data-pin data-focus="replay-pin" aria-pressed="${pinned().includes(active.id)}" ${playlist && editable ? '' : 'disabled'}>${pinned().includes(active.id) ? '★ Bookmarked' : '☆ Bookmark'}</button><button type="button" data-link data-focus="replay-link">Link</button><button type="button" data-enlarge aria-pressed="${playerExpanded}">${playerExpanded ? 'Restore layout' : 'Expand player'}</button></div>
          <small>${!playlist ? 'Save a playlist to bookmark recordings. ' : ''}Reconstructed from recorded fixture events · payment details masked</small></div>`;
      updateFrame();
      drawInspector();
    }

    function updateFrame() {
      if (!active) return;
      const frames = active.frames;
      const exact = selectedEventId && frames.findIndex(({ event, at: moment }) => event.id === selectedEventId && moment === at);
      frameIndex = Number.isInteger(exact) && exact >= 0 ? exact : frames.findLastIndex(frame => frame.at <= at);
      const frame = frames[frameIndex];
      get('seek').value = at;
      get('seek').setAttribute('aria-valuetext', `${timecode(at)} of ${timecode(active.duration)}`);
      get('clock').textContent = `${timecode(at)} / ${timecode(active.duration)}`;
      if (frame.event.id === drawnEventId) return;
      drawnEventId = frame.event.id;
      get('stage').innerHTML = storefront(frame, active.user.platform === 'Web' ? 'web' : 'app');
      get('location').textContent = frame.page;
      const moments = panel === 'Activity' ? get('activity') : panel === 'Summary' ? get('summary') : null;
      moments?.querySelector('[aria-current="step"]')?.setAttribute('aria-current', 'false');
      moments?.querySelector(`[data-moment="${CSS.escape(frame.event.id)}"]`)?.setAttribute('aria-current', 'step');
      if (panel === 'Activity') drawEventInfo(frame.event);
    }

    function pause(keep = true) {
      if (timer) cancelAnimationFrame(timer);
      timer = 0;
      if (get('run')) get('run').textContent = 'Play';
      if (keep) rememberPlayer();
    }
    function tick(now) {
      const next = active.frames[frameIndex + 1]?.at;
      const elapsed = (now - lastTick) * speed;
      let cursor = at + elapsed;
      if (skipIdle && next != null) {
        if (next - at > 3000 && now - anchor >= 1000) cursor = next;
        else cursor = Math.min(cursor, next);
      }
      if (next != null && cursor >= next) anchor = now;
      lastTick = now;
      at = Math.min(cursor, active.duration);
      updateFrame();
      if (at < active.duration) timer = requestAnimationFrame(tick);
      else pause();
    }
    function seek(moment, eventId) {
      pause(false);
      at = moment;
      selectedEventId = eventId;
      updateFrame();
      rememberPlayer();
    }

    function savePlaylist(copy) {
      pause();
      const boards = Object.values(app.project().boards);
      if (!boards.length) return app.notify('Create a board before saving a playlist.');
      const title = copy && playlist ? `${playlist.title} copy` : playlist?.title ?? 'Checkout replays';
      const fields = `<label>Playlist name<input name="title" value="${text(title)}" required maxlength="100" autofocus></label><label>Board<select name="board" required>${options(boards.map(board => [board.id, board.title]), playlist?.boardId)}</select></label>${scoped(baseSource) || scoped(entrySource) ? `<small>Source: ${text(sourceTitle || 'Matched recordings')}. Saving keeps the same source restriction.</small>` : ''}`;
      app.dialog(copy && playlist ? 'Save Playlist as New' : 'Save Playlist', fields, data => {
        if (!roleCanSave()) return 'This role cannot save playlists.';
        const title = String(data.get('title')).trim();
        const board = app.project().boards[data.get('board')];
        if (!title || !board) return 'Enter a name and select a board.';
        const id = !copy && playlist ? playlist.id : app.id('playlist');
        const source = scoped(baseSource) && scoped(entrySource) ? { sessionIds: pool.map(row => row.id), ...(initialEventIds ? { eventIds: initialEventIds } : {}) } : scoped(entrySource) ? entrySource : baseSource;
        const saved = { id, title, boardId: board.id, criteria: { filters: { ...criteria }, source, sourceTitle }, sort, pinnedRecordingIds: copy ? [] : [...pinned()] };
        if (playlist && !copy && playlist.boardId !== board.id) {
          const previous = app.project().boards[playlist.boardId];
          if (previous) previous.items = previous.items.filter(item => item.kind !== 'playlist' || item.id !== id);
        }
        if (!board.items.some(item => item.kind === 'playlist' && item.id === id)) board.items.push({ kind: 'playlist', id, span: 1 });
        playlists[id] = saved;
        if (playlist && !copy) {
          Object.assign(playlist, saved);
          app.save();
          root.querySelector('h1').textContent = saved.title;
          updateHeader();
        } else app.go('replay', id, { playback: { ...route.params.playback, bookmarksOnly: false } });
        app.notify(`Playlist saved to ${board.title}.`);
      });
    }
    function toggleBookmark(id) {
      if (!playlist || !roleCanSave()) return;
      const removing = pinned().includes(id);
      playlist.pinnedRecordingIds = removing ? pinned().filter(item => item !== id) : [...pinned(), id];
      app.save();
      const pin = get('player').querySelector('[data-pin]');
      if (pin && active?.id === id) {
        pin.setAttribute('aria-pressed', String(!removing));
        pin.textContent = removing ? '☆ Bookmark' : '★ Bookmarked';
      }
      filterFeed();
      if (!root.contains(document.activeElement)) (get('bookmarks') ?? get('search')).focus();
      app.notify(removing ? 'Bookmark removed.' : 'Recording bookmarked.');
    }

    const section = root.firstElementChild;
    get('back')?.addEventListener('click', app.back);
    get('maps').addEventListener('click', () => {
      pause();
      const context = scoped(baseSource) || scoped(entrySource);
      app.go('heatmap', null, context ? { sessionIds: visible.map(row => row.id), title: sourceTitle || 'Replay feed' } : undefined);
    });
    get('save')?.addEventListener('click', () => savePlaylist(!playlist));
    get('save-new')?.addEventListener('click', () => savePlaylist(true));
    get('discard')?.addEventListener('click', () => {
      criteria = { ...playlist.criteria.filters };
      sort = playlist.sort;
      syncFilters();
      filterFeed();
      rememberPlayer();
      get('save-new').focus();
    });
    get('feed-toggle').addEventListener('click', () => {
      feedExpanded = !feedExpanded;
      get('feed-toggle').setAttribute('aria-expanded', String(feedExpanded));
      get('feed-toggle').textContent = feedExpanded ? 'Hide journeys' : 'Journeys';
      get('feed').closest('aside').classList.toggle('rec-feed-open', feedExpanded);
      rememberPlayer();
    });
    section.addEventListener('keydown', event => {
      if (event.target.dataset.rec !== 'seek') return;
      const delta = { ArrowLeft: -1000, ArrowDown: -1000, ArrowRight: 1000, ArrowUp: 1000 }[event.key];
      if (delta == null) return;
      event.preventDefault();
      seek(Math.max(0, Math.min(active.duration, at + delta * (event.shiftKey ? 5 : 1))));
    });
    section.addEventListener('focusin', ({ target }) => {
      if (timer && target.matches('[data-open-event]')) pause();
    });
    section.addEventListener('input', ({ target }) => {
      const key = target.dataset.rec;
      if (key === 'seek') seek(Number(target.value));
      else if (key === 'activity-search') {
        activityQuery = target.value;
        drawActivity();
        rememberPlayer();
      } else if (key === 'search') {
        criteria.search = target.value;
        filterFeed();
        rememberPlayer();
      }
    });
    section.addEventListener('change', ({ target }) => {
      const key = target.dataset.rec;
      if (target.matches('[data-speed]')) { speed = Number(target.value); lastTick = performance.now(); }
      else if (target.matches('[data-idle]')) { skipIdle = target.checked; anchor = performance.now(); }
      else if (key === 'bookmarks') { bookmarksOnly = target.checked; syncFilters(); filterFeed(); }
      else if (key === 'sort') { sort = target.value; filterFeed(); }
      else if (key === 'days' || key === 'event' || key === 'browser') {
        criteria[key] = key === 'days' ? Number(target.value) : target.value;
        filterFeed();
      } else return;
      rememberPlayer();
    });
    section.addEventListener('click', ({ target }) => {
      const button = target.closest('button');
      if (!button) return;
      if (button.matches('[data-reset-rec]')) {
        criteria = { ...defaults, days: 95 };
        syncFilters();
        filterFeed();
        rememberPlayer();
        get('search').focus();
      } else if (button.dataset.removePin) toggleBookmark(button.dataset.removePin);
      else if (button.dataset.recording) {
        choose(visible.find(row => row.id === button.dataset.recording));
        get('feed').querySelector('[aria-current="true"]')?.setAttribute('aria-current', 'false');
        button.setAttribute('aria-current', 'true');
      } else if (button.dataset.panel) {
        panel = button.dataset.panel;
        drawInspector();
        rememberPlayer();
        get('inspector').querySelector(`[data-panel="${panel}"]`).focus();
      } else if (button.dataset.moment) {
        const frame = active.frames.find(({ event }) => event.id === button.dataset.moment);
        seek(frame.at, frame.event.id);
        if (matchMedia('(max-width: 760px)').matches) get('stage').scrollIntoView({ block: 'nearest' });
      } else if (button.matches('[data-run]')) {
        if (timer) pause();
        else if (hostVisible && !document.hidden) {
          if (at >= active.duration) seek(0);
          lastTick = anchor = performance.now();
          get('run').textContent = 'Pause';
          timer = requestAnimationFrame(tick);
        }
      } else if (button.matches('[data-prev-event], [data-next-event]')) {
        const index = button.hasAttribute('data-next-event') ? frameIndex + 1 : active.frames[frameIndex].at < at ? frameIndex : frameIndex - 1;
        const frame = active.frames[Math.max(0, Math.min(index, active.frames.length - 1))];
        seek(frame.at, frame.event.id);
      } else if (button.matches('[data-open-map]')) {
        pause();
        const frame = active.frames[frameIndex];
        app.go('heatmap', frame.page, { sessionIds: visible.map(row => row.id), title: sourceTitle || 'Replay feed', uiState: frame.uiState });
      } else if (button.matches('[data-profile]')) {
        pause();
        app.go('profile', active.user.id);
      } else if (button.matches('[data-open-event]')) {
        pause();
        const event = active.frames[frameIndex].event;
        app.go('events', null, { ids: [event.id], title: event.name });
      } else if (button.matches('[data-pin]')) toggleBookmark(active.id);
      else if (button.matches('[data-link]')) {
        pause();
        const url = new URL(location.href);
        url.hash = new URLSearchParams({ view: 'replay', project: route.project, scope: route.scope, id: `${active.id}@${Math.round(at)}@${active.frames[frameIndex].event.id}` }).toString();
        app.dialog('Recording link', `<label>Link to ${timecode(at)}<input value="${text(url.href)}" readonly autofocus></label>`, () => {}, 'Done');
        document.querySelector('#dialog-fields input').select();
      } else if (button.matches('[data-enlarge]')) {
        playerExpanded = !playerExpanded;
        section.classList.toggle('rec-expanded', playerExpanded);
        button.setAttribute('aria-pressed', String(playerExpanded));
        button.textContent = playerExpanded ? 'Restore layout' : 'Expand player';
        rememberPlayer();
      }
    });

    syncFilters();
    visible = pool.filter(matches).sort((a, b) => a.start.day - b.start.day || b.start.time - a.start.time);
    active = visible.find(row => row.id === selectedId) ?? (initialEventIds?.length ? visible.find(row => row.frames.some(frame => initialEventIds.includes(frame.event.id))) : null) ?? journeyFeed();
    if (active && (sessionState.selectedId !== active.id || sessionState.at == null) && linkedSession !== active.id) choose(active);
    else { selectedId = active?.id; drawPlayer(); }
    journeyFeed();
    const onVisibility = () => { if (document.hidden || !hostVisible) pause(); };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('cohort:visibility', onVisibility);
    return () => {
      pause(false);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('cohort:visibility', onVisibility);
    };
  }

  function heatmap(root, route) {
    const params = route.params ?? {};
    const maps = app.project().heatmaps;
    const saved = maps[route.id];
    const routeSource = sourceOf(params);
    const savedSource = saved?.source ?? {};
    const web = matchingSessions(matchingSessions(recordings().filter(row => row.user.platform === 'Web'), savedSource), routeSource);
    const source = scoped(savedSource) && scoped(routeSource) ? { sessionIds: web.map(row => row.id) } : scoped(savedSource) ? savedSource : routeSource;
    const sourceTitle = params.title ?? saved?.sourceTitle;
    const pageCounts = new Map();
    for (const row of web) {
      for (const page of new Set(row.frames.map(frame => frame.page))) {
        if (page) pageCounts.set(page, (pageCounts.get(page) ?? 0) + 1);
      }
    }
    const catalog = [...pageCounts.keys()].sort();
    const current = { pattern: saved?.urlPattern ?? params.urlPattern ?? params.url ?? params.path ?? (route.id?.startsWith('/') ? route.id : ''), backdrop: params.uiState ?? '', clickMap: true, density: false, goal: '', weight: '', mode: 'Clicks', target: '', ...params.heatmap };
    let lastValid = current.lastValid ?? current.pattern;
    const get = name => root.querySelector(`[data-map="${name}"]`);
    let workspace;
    let backdrops = [];
    let hits = new Map();
    let selectedBackdrop;
    let title = saved?.title ?? 'Heat Maps';

    function matchesURL(page) {
      if (!current.pattern) return false;
      const literal = current.pattern.split('*').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*');
      return new RegExp(`^${literal}$`).test(page);
    }
    function aggregate() {
      const byBackdrop = new Map();
      for (const row of web) {
        for (const frame of row.frames) {
          if (!workspace.paths.has(frame.page)) continue;
          const key = `${frame.page}:${frame.uiState}`;
          if (!byBackdrop.has(key)) byBackdrop.set(key, { key, frame, sessions: new Set(), clicks: [] });
          const backdrop = byBackdrop.get(key);
          backdrop.sessions.add(row.id);
          if (frame.target) backdrop.clicks.push({ row, frame });
        }
      }
      backdrops = [...byBackdrop.values()].sort((a, b) => a.frame.page.localeCompare(b.frame.page) || Object.keys(stateNames).indexOf(a.frame.uiState) - Object.keys(stateNames).indexOf(b.frame.uiState));
      selectedBackdrop = byBackdrop.get(current.backdrop) ?? backdrops.find(backdrop => backdrop.frame.uiState === current.backdrop) ?? backdrops[0];
      current.backdrop = selectedBackdrop?.key ?? '';
      assignHits(selectedBackdrop?.clicks ?? []);
    }
    function assignHits(clicks) {
      hits = new Map();
      const clicksBySession = new Map();
      for (const click of clicks) {
        const { row, frame } = click;
        if (!hits.has(frame.target)) hits.set(frame.target, { clicks: [], goals: 0, weight: 0, weighted: 0 });
        hits.get(frame.target).clicks.push(click);
        if (!current.goal) continue;
        if (!clicksBySession.has(row)) clicksBySession.set(row, []);
        clicksBySession.get(row).push(frame);
      }
      for (const [row, frames] of clicksBySession) {
        for (const goal of row.frames) {
          if (goal.event.name !== current.goal) continue;
          const click = frames.findLast(frame => frame.at < goal.at);
          if (!click) continue;
          const hit = hits.get(click.target);
          hit.goals++;
          const weight = goal.event.properties[current.weight];
          if (typeof weight === 'number') { hit.weight += weight; hit.weighted++; }
        }
      }
      if (!hits.has(current.target)) current.target = '';
    }
    function updateURL(pattern) {
      current.pattern = pattern.trim();
      current.backdrop = '';
      current.target = '';
      draw();
      remember(route, 'heatmap', current);
    }
    function draw() {
      workspace = { paths: new Set(catalog.filter(matchesURL)) };
      if (workspace.paths.size) current.lastValid = lastValid = current.pattern;
      aggregate();
      const label = selectedBackdrop ? `${selectedBackdrop.frame.page} · ${stateNames[selectedBackdrop.frame.uiState]}` : '';
      const index = backdrops.indexOf(selectedBackdrop);
      get('title').textContent = title;
      get('url').value = current.pattern;
      get('status').textContent = selectedBackdrop ? `${listCount(selectedBackdrop.sessions.size, 'recorded session')} · ${listCount(selectedBackdrop.clicks.length, 'click')} on this UI state` : !web.length ? 'No web recordings in this scope.' : current.pattern ? 'No recorded URL matches this pattern.' : 'Choose a recorded URL to see its click data.';
      get('reset').hidden = !!selectedBackdrop || !lastValid || lastValid === current.pattern;
      get('controls').hidden = !selectedBackdrop;
      get('save').hidden = !selectedBackdrop || !roleCanSave();
      if (selectedBackdrop) {
        get('states').innerHTML = options(backdrops.map((backdrop, i) => [backdrop.key, `${i + 1} / ${backdrops.length} · ${backdrop.frame.page} · ${stateNames[backdrop.frame.uiState]}`]), current.backdrop);
        get('previous').disabled = index <= 0;
        get('next').disabled = index >= backdrops.length - 1;
      }
      get('view').innerHTML = selectedBackdrop ? `<div class="rec-map-stage" data-map="stage" aria-label="${text(label)}"></div><aside class="rec-map-results" data-map="results" aria-label="Element results"></aside>` :
        `<div class="rec-map-catalog"><h2>Recorded URLs</h2>${catalog.length ? catalog.map(path => `<button type="button" class="rec-url-row" data-map-url="${text(path)}" data-focus="heatmap-url-${text(path)}">${text(path)}<small>${listCount(pageCounts.get(path), 'session')}</small></button>`).join('') : '<p>No web pages were recorded in this scope.</p>'}${!scoped(source) && Object.keys(maps).length ? `<h2>Saved heatmaps</h2>${Object.values(maps).map(map => `<button type="button" class="rec-url-row" data-saved-map="${text(map.id)}" data-focus="heatmap-saved-${text(map.id)}"><strong>${text(map.title)}</strong><small>${text(map.urlPattern)}</small></button>`).join('')}` : ''}</div>`;
      if (selectedBackdrop) drawLayers();
    }

    function drawLayers() {
      const { frame, clicks } = selectedBackdrop;
      const count = clicks.length;
      const goalMode = current.mode === 'Goal' && current.goal;
      const score = value => goalMode ? (current.weight ? value.weighted ? currency.format(value.weight) : '—' : value.goals) : value.clicks.length;
      const magnitude = value => goalMode ? (current.weight ? value.weight : value.goals) : value.clicks.length;
      const peak = Math.max(1, ...[...hits.values()].map(magnitude));
      const adorn = target => {
        const hit = hits.get(target);
        if (!hit || current.mode === 'Scroll') return '';
        const strength = magnitude(hit) / peak;
        return `${current.density && strength ? `<i class="rec-density" aria-hidden="true" style="--heat:${.22 + strength * .56}"></i>` : ''}${current.clickMap ? `<button type="button" class="rec-mark" data-target="${text(target)}" data-focus="heatmap-mark-${text(target)}" aria-pressed="${current.target === target}" aria-label="${text(target)}: ${text(score(hit))} ${goalMode ? current.weight ? 'in goal weight' : 'conversions' : 'clicks'}">${text(score(hit))}</button>` : ''}`;
      };
      get('stage').innerHTML = storefront({ ...frame, pending: false }, 'web', adorn);
      if (current.mode === 'Scroll') {
        get('results').innerHTML = '<h2>Scroll depth</h2><p>No Page Leave observations. Scroll coverage is unavailable.</p>';
        return;
      }
      const ranked = [...hits].sort(([, a], [, b]) => magnitude(b) - magnitude(a) || b.clicks.length - a.clicks.length);
      const selected = hits.get(current.target);
      const share = hit => `${Math.round(hit.clicks.length * 100 / count)}%`;
      const users = hit => new Set(hit.clicks.map(click => click.row.user.id)).size;
      get('results').innerHTML = `<h2>${goalMode ? 'Goal results' : 'Clicked elements'}</h2><p>${goalMode ? `A later ${text(current.goal)} is attributed to the last preceding click in this URL and UI state within its session. ${current.weight ? 'Missing weights are not counted.' : ''}` : 'Recorded web clicks on this URL and UI state. Density spots use reconstructed element positions.'}</p>${ranked.length ? `<table class="hid-data-table"><thead><tr><th>Element</th><th class="hid-data-number">${goalMode ? current.weight ? 'Goal weight' : 'Goals' : 'Clicks'}</th><th class="hid-data-number">${goalMode ? 'Clicks' : 'Share'}</th></tr></thead><tbody>${ranked.map(([target, hit]) => `<tr><th><button type="button" class="rec-element" data-target="${text(target)}" data-focus="heatmap-element-${text(target)}" aria-pressed="${target === current.target}">${text(target)}</button></th><td class="hid-data-number">${text(score(hit))}</td><td class="hid-data-number">${goalMode ? hit.clicks.length : share(hit)}</td></tr>`).join('')}</tbody></table>` : '<p>No clicks were recorded on this UI state.</p>'}
        ${selected ? `<div class="rec-selection"><div class="tool-row"><h3>${text(current.target)}</h3><button type="button" class="icon-button" data-clear-target aria-label="Clear element selection">×</button></div><p>${listCount(selected.clicks.length, 'click')} · ${share(selected)} of ${count.toLocaleString()} recorded clicks · ${listCount(users(selected), 'user')}</p>${goalMode ? `<p>${listCount(selected.goals, 'attributed goal')}${current.weight ? ` · ${selected.weighted} with a recorded weight` : ''}</p>` : ''}<div class="tool-row"><button type="button" data-drill="events" data-focus="heatmap-events">View Events</button><button type="button" data-drill="users" data-focus="heatmap-users">View Users</button><button type="button" class="primary" data-drill="replay" data-focus="heatmap-replays">Review Replays</button></div></div>` : ''}`;
    }

    root.innerHTML = `<section class="rec-work rec-map"><header class="work-header"><div><div class="rec-trail">${sourceTitle ? `<button type="button" class="icon-button" data-map="back" aria-label="Back to source">‹</button>${text(sourceTitle)} / ` : ''}Heat Maps</div><h1 data-map="title">${text(title)}</h1></div><div class="tool-row"><button type="button" data-map="catalog" data-focus="heatmap-catalog">All URLs</button><button type="button" data-map="replay" data-focus="heatmap-replay">Replays</button><button type="button" class="primary" data-map="save" data-focus="heatmap-save">${saved ? 'Edit heatmap' : 'Save heatmap'}</button></div></header>
      <div class="rec-map-tools"><form data-map="form" class="tool-row"><label for="rec-map-url">Recorded URL</label><input id="rec-map-url" type="search" name="url" placeholder="/checkout or /products/*" list="rec-urls" data-map="url" data-focus="heatmap-url"><datalist id="rec-urls">${catalog.map(path => `<option value="${text(path)}"></option>`).join('')}</datalist><button type="submit">Open URL</button><button type="button" data-map="reset" hidden>Restore recorded URL</button></form><p data-map="status" role="status"></p></div>
      <div class="rec-map-controls" data-map="controls"><div class="tool-row"><button type="button" data-map="previous" aria-label="Previous UI state">‹</button><select data-map="states" data-focus="heatmap-states" aria-label="UI state"></select><button type="button" data-map="next" aria-label="Next UI state">›</button></div><div class="tool-row"><label class="rec-check"><input type="checkbox" data-map="clickMap" ${current.clickMap ? 'checked' : ''}> Click Map</label><label class="rec-check"><input type="checkbox" data-map="density" ${current.density ? 'checked' : ''}> Heatmap</label><select data-map="mode" aria-label="Map measurement">${options(choices(['Clicks', 'Goal', 'Scroll']), current.mode)}</select></div>
      <div class="tool-row rec-map-goal" data-map="goal-tools" ${current.mode !== 'Goal' ? 'hidden' : ''}><label>Goal <select data-map="goal">${options([['', 'Choose event'], ...choices(app.eventNames)], current.goal)}</select></label><label>Weight <select data-map="weight">${options([['', 'Each occurrence'], ...choices(app.properties.filter(property => app.project().lexicon.properties[property]?.type === 'Number'))], current.weight)}</select></label></div></div>
      <div class="rec-map-view" data-map="view"></div></section>`;
    get('back')?.addEventListener('click', app.back);
    get('replay').addEventListener('click', () => app.go('replay', null, scoped(source) ? { ...source, title: sourceTitle } : undefined));
    get('catalog').addEventListener('click', () => { updateURL(''); get('url').focus(); });
    get('form').addEventListener('submit', event => { event.preventDefault(); updateURL(get('url').value); });
    get('reset').addEventListener('click', () => { updateURL(lastValid); get('url').focus(); });
    get('save').addEventListener('click', () => {
      app.dialog(saved ? 'Edit heatmap' : 'Save heatmap', `<label>Name<input name="title" value="${text(saved?.title ?? current.pattern)}" required maxlength="100" autofocus></label>`, data => {
        const name = String(data.get('title')).trim();
        if (!name) return 'Enter a map name.';
        if (!roleCanSave()) return 'This role cannot save heatmaps.';
        const id = saved?.id ?? app.id('heatmap');
        maps[id] = { id, title: name, urlPattern: current.pattern, source, sourceTitle };
        app.save();
        if (!saved) app.go('heatmap', id, { heatmap: current });
        else { title = name; get('title').textContent = title; }
        app.notify('Heatmap saved.');
      });
    });
    function setBackdrop(key) {
      current.backdrop = key;
      current.target = '';
      draw();
      remember(route, 'heatmap', current);
    }
    get('previous').addEventListener('click', () => setBackdrop(backdrops[backdrops.indexOf(selectedBackdrop) - 1].key));
    get('next').addEventListener('click', () => setBackdrop(backdrops[backdrops.indexOf(selectedBackdrop) + 1].key));
    root.firstElementChild.addEventListener('change', ({ target }) => {
      const key = target.dataset.map;
      if (key === 'states') return setBackdrop(target.value);
      if (key === 'clickMap' || key === 'density') current[key] = target.checked;
      else if (['mode', 'weight', 'goal'].includes(key)) {
        current[key] = target.value;
        get('goal-tools').hidden = current.mode !== 'Goal';
        assignHits(selectedBackdrop.clicks);
      } else return;
      drawLayers();
      remember(route, 'heatmap', current);
    });
    get('view').addEventListener('click', ({ target }) => {
      const button = target.closest('button');
      if (!button) return;
      if (button.dataset.mapUrl) { updateURL(button.dataset.mapUrl); get('states').focus(); }
      else if (button.dataset.savedMap) {
        const map = maps[button.dataset.savedMap];
        app.go('heatmap', map.id, { ...map.source, title: map.sourceTitle });
      } else if (button.dataset.target || button.hasAttribute('data-clear-target')) {
        const focus = button.dataset.focus ?? `heatmap-element-${current.target}`;
        current.target = button.dataset.target === current.target ? '' : button.dataset.target ?? '';
        drawLayers();
        get('view').querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus();
        remember(route, 'heatmap', current);
      } else if (button.dataset.drill) {
        const { clicks } = hits.get(current.target);
        const eventIds = clicks.map(click => click.frame.event.id);
        const ids = [...new Set(clicks.map(click => click.row.user.id))];
        const sessionIds = [...new Set(clicks.map(click => click.row.id))];
        const title = `${current.target} · ${selectedBackdrop.frame.page}`;
        const source = { view: 'heatmap', title, path: selectedBackdrop.frame.page, uiState: selectedBackdrop.frame.uiState, sessionIds, eventIds };
        if (button.dataset.drill === 'events') app.go('events', null, { ids: eventIds, title, source });
        else if (button.dataset.drill === 'users') app.go('users', null, { ids, title, source });
        else app.go('replay', null, { ids, title, source, sessionIds, eventIds });
      }
    });
    draw();
  }

  app.views.replay = replay;
  app.views.heatmap = heatmap;
})();
