(() => {
  'use strict';

  const chat = window.ChannelChat;
  const me = 'jules';
  const studyNow = '2026-12-06T12:00';
  const formatDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const formatTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
  const dateTime = value => {
    const date = new Date(value);
    return `${formatDay.format(date)} at ${formatTime.format(date)}`;
  };
  const esc = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

  const rooms = {
    voice: { route: { destination: 'voice' }, title: 'Lounge', icon: 'speaker' },
    stage: { route: { destination: 'stage' }, title: 'Open Studio Stage', icon: 'speaker' },
    forum: { route: { destination: 'forum' }, title: 'project-notes', icon: 'forum' },
  };
  function location(id) {
    return rooms[id] || { route: { room: id }, title: `#${chat.room(id).title}`, icon: 'hash' };
  }
  const events = [
    { id: 'proof-review', server: 'lantern', title: 'Two-color proof review', host: 'ro', start: '2026-12-09T18:30', end: '', room: 'voice', place: '', description: 'Bring the ochre and keyline pulls. We’ll compare the lower registration crosses and decide whether to shim the feed board before the next run.' },
    { id: 'open-studio-qa', server: 'lantern', title: 'Open studio: printmaking Q&A', host: me, start: '2026-12-10T17:00', end: '2026-12-10T18:00', room: 'stage', place: '', description: 'Bring your questions about ink, paper, and registration. We’ll start with the two-color proof, then take questions from the audience.' },
    { id: 'stock-sort', server: 'lantern', title: 'Winter paper swap', host: me, start: '2026-12-12T11:00', end: '2026-12-12T12:00', room: 'paper-stock', place: '', description: 'Post the weight and dimensions of the offcuts you’re bringing. We’ll sort the leftovers into classroom and edition stock.' },
    { id: 'reed-count', server: 'field', title: 'South gate winter bird count', host: 'inez', start: '2026-12-10T08:00', end: '2026-12-10T10:00', room: 'species-notes', place: 'South gate boardwalk', description: 'Meet at the first pool and take the boardwalk loop in pairs. Log a separate tally for each numbered stake in #species-notes.' },
    { id: 'weather-brief', server: 'field', title: 'Weekend weather briefing', host: me, start: '2026-12-11T16:00', end: '2026-12-11T16:30', room: 'weather-desk', place: '', description: 'Compare the ridge and lower transect wind readings before assigning the Saturday check-in shifts.' },
  ].map(event => ({ ...event, interested: false, status: 'scheduled' }));
  let sequence = 0;
  let activeDialog;

  document.querySelector('#symbols defs').insertAdjacentHTML('beforeend', `<symbol id="i-events-calendar" viewBox="0 0 24 24">
    <path d="M4 6h16v15H4zM4 10h16M8 3v4m8-4v4"/><path d="M8 14h3v3H8z" fill="currentColor" stroke="none"/>
  </symbol><symbol id="i-events-place" viewBox="0 0 24 24">
    <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>
  </symbol>`);
  const calendar = () => chat.icon('events-calendar');
  const button = (action, label, classes = '', attrs = '') => `<button type="button" class="ce-button ${classes}" data-ce="${action}" ${attrs}>${label}</button>`;
  const iconButton = (action, icon, label) => button(action, chat.icon(icon), 'ce-icon-button', `aria-label="${label}" title="${label}"`);
  const submit = label => `<button type="submit" class="ce-button ce-primary">${label}</button>`;
  const count = event => Number(event.interested);
  const eventDay = event => event.status === 'live' ? `${calendar()}<span>Happening Now</span>` : `${calendar()}<time datetime="${event.start}">${dateTime(event.start)}</time>`;

  function card(event, { detail = false, preview = false } = {}) {
    const channel = location(event.room);
    const own = event.host === me;
    const live = event.status === 'live';
    const title = esc(event.title);
    const attendance = `<span class="ce-count" role="img" aria-label="${count(event)} interested" title="${count(event)} interested">${chat.icon('people')}<span aria-hidden="true">${count(event)}</span></span>`;
    const more = own && `<details class="ce-more"><summary class="ce-button ce-icon-button" aria-label="More actions for ${title}" title="More actions">${chat.icon('more')}</summary>
      <div class="ce-menu" aria-label="Event actions">${live ? button('end', 'End Event', 'ce-danger-text') : `${button('start', 'Start Event')}${button('edit', 'Edit Event')}${button('cancel-event', 'Cancel Event', 'ce-danger-text')}`}</div></details>`;
    const channelName = `${chat.icon(channel.icon)}<span>${esc(channel.title)}</span>`;
    const venue = event.place ? `<span class="ce-place">${chat.icon('events-place')}<span>${esc(event.place)}</span></span>` : '';
    const summary = event.description ? `<p class="ce-description">${esc(event.description)}</p>` : '';
    return `<article class="ce-card${live ? ' ce-live' : ''}" data-event="${event.id}">
      <div class="ce-card-content">
        <div class="ce-card-top"><span class="ce-time">${eventDay(event)}</span>${attendance}</div>
        ${detail || preview ? `<h3>${title}</h3>` : `<h3>${button('detail', title, 'ce-event-link')}</h3>`}
        ${summary}${detail || preview ? `${event.end ? `<p class="ce-end">Ends <time datetime="${event.end}">${dateTime(event.end)}</time></p>` : ''}${venue}<p class="ce-host">${chat.avatar(event.host)}Hosted by ${esc(chat.people[event.host].name)}</p>` : venue}
      </div>
      <footer class="ce-card-actions">
        ${preview ? `<span class="ce-channel">${channelName}</span>` : button('channel', channelName, 'ce-channel', `aria-label="Go to ${esc(channel.title)}"`)}
        ${preview ? '' : `<div class="ce-actions">${more || ''}${live ? button('join', 'Join', 'ce-green') : button('interest', `${chat.icon(event.interested ? 'check' : 'bell')}Interested`, 'ce-secondary ce-interest', `aria-pressed="${event.interested}"`)}</div>`}
      </footer>
    </article>`;
  }

  function open({ serverId, anchor }, create = false) {
    if (activeDialog) return;
    const dialog = activeDialog = document.createElement('dialog');
    dialog.className = 'ce-dialog';
    dialog.setAttribute('aria-labelledby', 'ce-heading');
    const serverTitle = chat.server(serverId).title;
    const voiceAvailable = serverId === 'lantern';
    const textRooms = chat.rooms().filter(room => room.server === serverId && room.type === 'channel').map(room => room.id);
    if (serverId === 'lantern' && chat.forum) textRooms.push('forum');
    const openingRoute = chat.current();
    const textOptions = textRooms.map(id => `<option value="${esc(id)}">${esc(location(id).title)}</option>`).join('');
    const blank = () => ({ id: '', server: serverId, title: '', host: me, status: 'scheduled', interested: false, room: voiceAvailable ? 'voice' : textRooms[0], place: '', start: '2026-12-07T18:00', end: '', description: '' });
    const list = { kind: 'list' };
    let view = list;
    let listScroll = 0;
    let backdropDown = false;
    let routed = false;
    let feedback = '';

    const heading = title => `<h2 id="ce-heading" tabindex="-1">${title}</h2>`;
    const closeButton = () => iconButton('dismiss', 'close', 'Close');
    const foot = (back, cancel, confirm) => `<footer class="ce-form-footer">${back ? button('wizard-back', 'Back', 'ce-back') : ''}<div>${button('return', cancel, 'ce-secondary', 'data-ce-safe')}${confirm}</div></footer>`;
    const focus = (action, id) => {
      const scope = id ? [...dialog.querySelectorAll('[data-event]')].find(item => item.dataset.event === id) : dialog;
      const selector = action === 'more' ? '.ce-more summary' : `[data-ce="${action}"]`;
      (scope?.querySelector(selector) || dialog.querySelector('#ce-heading')).focus({ preventScroll: !id });
    };

    function show(next, action, id) {
      if (view === list) listScroll = dialog.querySelector('.ce-list')?.scrollTop ?? listScroll;
      view = next;
      dialog.dataset.view = view.kind;
      if (view === list) {
        const available = events.filter(event => event.server === serverId && ['live', 'scheduled'].includes(event.status));
        available.sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || new Date(a.start) - new Date(b.start));
        dialog.innerHTML = `<header class="ce-header"><span class="ce-header-icon">${calendar()}</span>${heading(`${available.length} Event${available.length === 1 ? '' : 's'}`)}${button('create', 'Create Event', 'ce-primary')}${closeButton()}</header>
          <div class="ce-list" role="region" aria-label="Events in ${esc(serverTitle)}" tabindex="0"><p class="ce-feedback" role="status" ${feedback ? '' : 'hidden'}>${esc(feedback)}</p>${available.length ? available.map(event => card(event)).join('') : '<div class="ce-empty">No scheduled events</div>'}</div>`;
        dialog.querySelector('.ce-list').scrollTop = listScroll;
      } else if (view.kind === 'detail') {
        dialog.innerHTML = `<header class="ce-header">${iconButton('return', 'arrow-back', 'Back to events')}${heading('Event Info')}${closeButton()}</header><div class="ce-list ce-detail">${card(view.event, { detail: true })}</div>`;
      } else if (view.kind === 'wizard') {
        drawWizard(view);
      } else {
        const { action: change, event } = view;
        const titles = { start: 'Start Event', end: 'End Event', 'cancel-event': 'Cancel Event' };
        const copy = {
          start: `Start <strong>${esc(event.title)}</strong> now? You’ll open ${esc(location(event.room).title)}.`,
          end: `End <strong>${esc(event.title)}</strong>? It will no longer appear in the server’s events.`,
          'cancel-event': `Cancel <strong>${esc(event.title)}</strong>? This removes it from the server’s schedule.`,
        };
        dialog.innerHTML = `<header class="ce-header">${heading(titles[change])}${closeButton()}</header><p class="ce-confirm-copy">${copy[change]}</p>
          ${foot(false, change === 'start' ? 'Cancel' : 'Keep Event', button('commit', titles[change], change === 'start' ? 'ce-green' : 'ce-danger'))}`;
      }
      if (!dialog.open) dialog.showModal();
      if (action) focus(action, id);
      else (view.kind === 'confirm' ? dialog.querySelector('[data-ce-safe]') : dialog.querySelector('#ce-heading')).focus({ preventScroll: true });
    }

    function drawWizard({ draft, step, editing }) {
      const kind = ['voice', 'stage'].includes(draft.room) ? draft.room : 'other';
      const placeName = 'Where is your event?';
      const infoTitle = 'What’s your event about?';
      const choice = (id, icon, label, hint) => `<label class="ce-choice"><input type="radio" name="kind" value="${id}" ${kind === id ? 'checked' : ''}>${chat.icon(icon)}<span><strong>${label}</strong><small>${hint}</small></span></label>`;
      const choices = (voiceAvailable ? choice('stage', 'speaker', 'Stage Channel', 'Host a live conversation for an audience.') +
        choice('voice', 'speaker', 'Voice Channel', 'Hang out with voice, video, and screen sharing.') : '') +
        choice('other', 'events-place', 'Somewhere Else', 'Text channel, external link, or in-person location.');
      const places = `<fieldset class="ce-fieldset"><legend class="ce-sr-only">Event location type</legend>${choices}</fieldset>
        ${voiceAvailable ? ['stage', 'voice'].map(id => `<div class="ce-location-fields" data-place="${id}" ${kind !== id ? 'hidden' : ''}><label>Select a Channel<select name="${id}"><option value="${id}">${rooms[id].title}</option></select></label></div>`).join('') : ''}
        <div class="ce-location-fields" data-place="other" ${kind !== 'other' ? 'hidden' : ''}><label>Channel<select name="channel" aria-describedby="ce-channel-hint">${textOptions}</select><small id="ce-channel-hint">Members can open this channel from the event.</small></label>
        <label>Location <small>(optional)</small><input type="text" name="place" maxlength="100" placeholder="Add a place name or link" value="${esc(draft.place)}"></label></div>`;
      const times = (name, required) => {
        const key = name.toLowerCase();
        const [date = '', time = ''] = draft[key].split('T');
        const marker = required ? ' <span aria-hidden="true">*</span>' : '';
        return `<div class="ce-time-fields"><label>${name} Date${marker}<input type="date" name="${key}Date" value="${date}" ${required ? 'required' : ''}></label><label>${name} Time${marker}<input type="time" name="${key}Time" value="${time}" ${required ? 'required' : ''}></label></div>`;
      };
      const info = `<label>Event Topic <span>*</span><input type="text" name="title" maxlength="100" required placeholder="What is the event called?" value="${esc(draft.title)}"></label>
        ${times('Start', true)}${times('End', Boolean(draft.place))}<label>Description <small>(optional)</small><textarea name="description" maxlength="1000" rows="4" placeholder="Tell people a little more about your event.">${esc(draft.description)}</textarea></label>`;
      const steps = `<ol class="ce-steps">${['Location', 'Event Info', 'Review'].map((label, i) => `<li ${step === i ? 'aria-current="step"' : ''} class="${step > i ? 'ce-step-done' : ''}">${label}</li>`).join('')}</ol>`;
      const title = step === 0 ? placeName : step === 1 ? infoTitle : 'Here’s a preview of your event.';
      dialog.innerHTML = `<form class="ce-wizard">${steps}<div class="ce-wizard-body"><header>${heading(title)}${closeButton()}${step < 2 ? `<p>${step === 0 ? 'Choose where members should go.' : 'Fill out the details of your event.'}</p>` : ''}</header>
        ${step === 0 ? places : step === 1 ? info : card(draft, { preview: true })}<p class="ce-error" role="alert" hidden></p></div>
        ${foot(step > 0, 'Cancel', submit(step < 2 ? 'Next' : editing ? 'Save Changes' : 'Create Event'))}</form>`;
      const select = dialog.querySelector('[name="channel"]');
      if (select && textRooms.includes(draft.room)) select.value = draft.room;
    }

    function readDraft(validate = false) {
      const { step, draft } = view;
      const fields = dialog.querySelector('form').elements;
      const error = (field, message) => {
        const note = dialog.querySelector('.ce-error');
        note.hidden = false;
        note.textContent = message;
        field.setAttribute('aria-invalid', 'true');
        note.id = 'ce-wizard-error';
        field.setAttribute('aria-describedby', note.id);
        field.focus();
        return false;
      };
      if (step === 0) {
        const kind = fields.kind.value;
        draft.room = kind === 'other' ? fields.channel.value : fields[kind].value;
        draft.place = kind === 'other' ? fields.place.value.trim() : '';
      } else if (step === 1) {
        draft.title = fields.title.value.trim();
        draft.description = fields.description.value.trim();
        const startDate = fields.startDate.value;
        const startTime = fields.startTime.value;
        const endDate = fields.endDate.value;
        const endTime = fields.endTime.value;
        draft.start = `${startDate}T${startTime}`;
        draft.end = endDate || endTime ? `${endDate}T${endTime}` : '';
        if (validate) {
          if (!draft.title) return error(fields.title, 'Enter an event topic.');
          if (!(new Date(draft.start) > new Date(studyNow))) return error(startDate === studyNow.slice(0, 10) ? fields.startTime : fields.startDate, 'Choose a start after December 6, 2026 at noon (the study clock).');
          if (endDate && !endTime) return error(fields.endTime, 'Enter an end time, or clear the end date.');
          if (endTime && !endDate) return error(fields.endDate, 'Enter an end date, or clear the end time.');
          if (draft.end && !(new Date(draft.end) > new Date(draft.start))) return error(endDate === startDate ? fields.endTime : fields.endDate, 'The event must end after it starts.');
        }
      }
      return true;
    }

    function wizard(parent, event) {
      const draft = event ? { ...event } : blank();
      show({ kind: 'wizard', parent, draft, step: 0, editing: event });
    }

    function previous() {
      const { kind, parent, event, editing } = view;
      if (!parent) { dialog.close(); return; }
      if (kind === 'detail') show(list, 'detail', event.id);
      else if (kind === 'confirm') show(parent, 'more', event.id);
      else if (editing) show(parent, 'more', editing.id);
      else show(parent, 'create');
    }

    function routeTo(event, action) {
      routed = true;
      dialog.close();
      if (action !== 'channel' && event.room === 'voice') chat.voice.join();
      if (action !== 'channel' && event.room === 'stage') {
        if (action === 'start') chat.voice.joinStage({ speaker: true, topic: event.title });
        else chat.voice.joinStage();
      }
      const route = location(event.room).route;
      const same = route.room ? openingRoute.room === route.room && !openingRoute.thread && !openingRoute.target : openingRoute.destination === route.destination;
      chat.navigate(route);
      if (same) document.querySelector('#workspace h1')?.focus({ preventScroll: true });
    }

    dialog.addEventListener('change', ({ target }) => {
      if (target.name !== 'kind') return;
      for (const group of dialog.querySelectorAll('[data-place]')) group.hidden = group.dataset.place !== target.value;
    });
    dialog.addEventListener('input', () => {
      const note = dialog.querySelector('.ce-error:not([hidden])');
      if (!note) return;
      note.hidden = true;
      const field = dialog.querySelector('[aria-invalid="true"]');
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    });
    dialog.addEventListener('submit', event => {
      event.preventDefault();
      if (!readDraft(true)) return;
      if (view.step < 2) show({ ...view, step: view.step + 1 });
      else {
        const { draft, editing } = view;
        if (editing) Object.assign(editing, draft);
        else { draft.id = `created-${++sequence}`; events.push(draft); }
        feedback = `${draft.title} ${editing ? 'updated' : 'scheduled'}.`;
        show(list, 'detail', draft.id);
      }
    });
    dialog.addEventListener('pointerdown', event => { backdropDown = event.target === dialog; });
    dialog.addEventListener('click', event => {
      if (event.target === dialog && backdropDown) { dialog.close(); return; }
      const trigger = event.target.closest('[data-ce]');
      for (const menu of dialog.querySelectorAll('.ce-more[open]')) if (!event.target.closest('.ce-more')?.isSameNode(menu)) menu.open = false;
      if (!trigger) return;
      const action = trigger.dataset.ce;
      const item = events.find(entry => entry.id === trigger.closest('[data-event]')?.dataset.event);
      switch (action) {
        case 'dismiss': dialog.close(); break;
        case 'return': previous(); break;
        case 'detail': show({ kind: 'detail', event: item, parent: list }); break;
        case 'interest': {
          item.interested = !item.interested;
          trigger.setAttribute('aria-pressed', String(item.interested));
          trigger.innerHTML = `${chat.icon(item.interested ? 'check' : 'bell')}Interested`;
          const total = trigger.closest('.ce-card').querySelector('.ce-count');
          total.setAttribute('aria-label', `${count(item)} interested`);
          total.title = `${count(item)} interested`;
          total.lastElementChild.textContent = count(item);
          break;
        }
        case 'channel': case 'join': routeTo(item, action); break;
        case 'create': wizard(view); break;
        case 'edit': wizard(view, item); break;
        case 'wizard-back': readDraft(); show({ ...view, step: view.step - 1 }); break;
        case 'start': case 'end': case 'cancel-event':
          show({ kind: 'confirm', action, event: item, parent: view });
          break;
        case 'commit': {
          const { action: change, event: selected } = view;
          if (change === 'start') {
            selected.status = 'live';
            routeTo(selected, 'start');
            chat.register(extension);
          } else {
            selected.status = change === 'end' ? 'ended' : 'canceled';
            if (change === 'end') {
              if (selected.room === 'stage') chat.voice.clearStageTopic(selected.title);
              chat.register(extension);
            }
            feedback = `${selected.title} ${selected.status}.`;
            show(list, 'create');
          }
          break;
        }
      }
    });
    dialog.addEventListener('toggle', ({ target }) => {
      if (target.matches('.ce-more[open]')) target.querySelector('.ce-menu').scrollIntoView({ block: 'nearest' });
    }, true);
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') event.stopPropagation();
    });
    dialog.addEventListener('cancel', event => {
      const menu = dialog.querySelector('.ce-more[open]');
      if (menu) { event.preventDefault(); menu.open = false; menu.querySelector('summary').focus(); }
      else if (view.parent) { event.preventDefault(); previous(); }
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      activeDialog = null;
      if (routed || chat.current() !== openingRoute) return;
      if (anchor.isConnected && anchor.getClientRects().length) anchor.focus({ preventScroll: true });
      else (document.querySelector(`[data-extension="events"][data-index="${anchor.dataset.index}"]`) || document.querySelector('.server-menu-trigger'))?.focus({ preventScroll: true });
    });
    document.body.append(dialog);
    if (create) wizard(null);
    else show(list);
  }

  const supportsEvents = ({ serverId }) => serverId === 'lantern' || serverId === 'field';
  const extension = { id: 'events', title: 'Events', icon: 'events-calendar', actions: [
    { area: 'server', scope: 'sidebar', label: 'Events', icon: 'events-calendar', visible: supportsEvents, open,
      badge: ({ serverId }) => events.some(event => event.server === serverId && event.status === 'live') ? 'LIVE' : '' },
    { area: 'server', label: 'Create Event', icon: 'events-calendar', visible: supportsEvents, open: context => open(context, true) },
  ] };
  chat.register(extension);
})();
