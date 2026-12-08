(() => {
  const chat = window.ChannelChat;
  const { people, icon, avatar } = chat;
  const groupLimit = 10;
  const requestPage = 'message-requests';
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const iconButton = (label, glyph, action) => `<button type="button" class="icon-button" ${action} aria-label="${label}" title="${label}">${icon(glyph)}</button>`;

  const defs = document.querySelector('#symbols defs');
  defs.insertAdjacentHTML('beforeend', `
    <symbol id="i-add-friends" viewBox="0 0 24 24"><circle cx="8" cy="7" r="3"/><path d="M2.5 20v-2a5.5 5.5 0 0 1 11 0v2zm12-16a3 3 0 0 1 0 6m4 3v8m-4-4h8"/></symbol>
    <symbol id="i-dm-request" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></symbol>
    <symbol id="i-mara" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#4e7773"/><path d="m3 24 10-13m17 19 7-9" stroke="#81a89f" stroke-width="1.2"/><path d="M5 40q2-10 11-12h8q9 2 11 12" fill="#d8a88e"/><path d="M10 24V15a10 10 0 0 1 20 0v9l-5 5H15Z" fill="#2e353c"/><path d="M13 17q5 0 10-5l4 5v6q-1 7-7 7t-7-7Z" fill="#b77a5c"/><path d="M16 21h2m5 0h2m-8 5q3 2 6-1" stroke="#54372d" stroke-width="1.2" fill="none"/></symbol>`);

  people.mara = { name: 'Mara Sen', handle: 'mara.sen' };
  chat.addMessageRequest({ person: 'tess', sharedServers: ['lantern'], messages: [
    { day: 'November 20, 2026', time: '10:48 AM', text: 'Hi Jules, I’m Tess from the open-house crew. We have two late arrivals for the Saturday press demo. Is there room to add them to the afternoon tour?' },
    { day: 'November 20, 2026', time: '10:49 AM', text: 'If that tour is full, I can put their names on the standby sheet at the front desk.' }
  ] });
  chat.addMessageRequest({ person: 'mara', sharedServers: [], messages: [
    { day: 'November 20, 2026', time: '10:43 AM', text: 'Hi Jules, I found a gray field notebook at the bus stop. It has your first name and “south gate” inside the cover. Is it yours?' }
  ] });

  function openDialog(content, opener, className, anchor) {
    const dialog = document.createElement('dialog');
    dialog.className = `gd-dialog ${className}`;
    dialog.setAttribute('aria-labelledby', 'gd-dialog-title');
    dialog.innerHTML = content;
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    });
    dialog.addEventListener('click', event => {
      if (event.target.closest('[data-gd-cancel]')) { dialog.close(); return; }
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
    if (anchor) {
      const { bottom, right, left } = anchor.getBoundingClientRect();
      dialog.style.setProperty('--gd-anchor-bottom', `${bottom}px`);
      dialog.style.setProperty('--gd-anchor-right', `${right}px`);
      dialog.style.setProperty('--gd-anchor-left', `${left}px`);
    }
    dialog.showModal();
    return dialog;
  }

  function openPicker({ anchor, person, sidebar = false }) {
    const selected = new Set(person ? [person] : []);
    const friends = chat.peopleSearch.friendIds().filter(id => id !== person).sort((a, b) => people[a].name.localeCompare(people[b].name));
    const candidate = id => `${people[id].name} @${people[id].handle}`.toLowerCase();
    const dialog = openDialog(`<form class="gd-picker">
      <header class="gd-dialog-head"><div><h2 id="gd-dialog-title">Select Friends</h2><p>${person ? `Start a separate group with ${esc(people[person].name)} and more friends.` : 'Choose at least two friends to start a group DM.'}</p></div>
      ${iconButton('Close', 'close', 'data-gd-cancel')}</header>
      <label class="gd-filter">${icon('search')}<input type="search" placeholder="Search friends" aria-label="Search friends" autocomplete="off" autofocus></label>
      <div class="gd-selection" hidden></div>
      <fieldset class="gd-friend-list"><legend class="sr-only">Friends to include</legend>
        ${friends.map(id => `<label class="gd-friend" data-person="${esc(id)}">${avatar(id)}<span class="gd-identity"><strong>${esc(people[id].name)}</strong><small>@${esc(people[id].handle)}</small></span><input type="checkbox" value="${esc(id)}"></label>`).join('')}
        <p class="gd-no-match" hidden></p>
      </fieldset>
      <footer class="gd-dialog-foot"><span role="status" class="gd-slot-count"></span><button type="submit" class="gd-button gd-primary" disabled>Create Group DM</button></footer>
    </form>`, anchor, `gd-picker-dialog${sidebar ? ' gd-picker-sidebar' : ''}`, anchor);
    const query = dialog.querySelector('input[type="search"]');
    const selections = dialog.querySelector('.gd-selection');
    const count = dialog.querySelector('.gd-slot-count');
    const submit = dialog.querySelector('[type="submit"]');
    const empty = dialog.querySelector('.gd-no-match');
    const rows = [...dialog.querySelectorAll('.gd-friend')];

    function filter() {
      const term = query.value.trim().toLowerCase();
      let visible = 0;
      for (const row of rows) {
        row.hidden = !candidate(row.dataset.person).includes(term);
        if (!row.hidden) visible++;
      }
      empty.hidden = visible > 0;
      empty.textContent = term ? 'No friends match your search.' : 'No more friends to add.';
    }

    function updateSelection() {
      selections.hidden = !selected.size;
      selections.innerHTML = [...selected].map(id => {
        const name = esc(people[id].name);
        return id === person
          ? `<span class="gd-chip">${avatar(id)} ${name} <small>Included</small></span>`
          : `<button type="button" class="gd-chip" data-remove="${esc(id)}" aria-label="Remove ${name} from group">${avatar(id)} ${name} ${icon('close')}</button>`;
      }).join('');
      const remaining = groupLimit - selected.size - 1;
      for (const input of dialog.querySelectorAll('[type="checkbox"]')) input.disabled = !input.checked && remaining === 0;
      count.textContent = `${selected.size + 1} of ${groupLimit} members · including you`;
      submit.disabled = selected.size < 2;
    }

    query.addEventListener('input', filter);
    selections.addEventListener('click', event => {
      const id = event.target.closest('[data-remove]')?.dataset.remove;
      if (!id) return;
      selected.delete(id);
      const row = rows.find(item => item.dataset.person === id);
      const checkbox = row.querySelector('input');
      checkbox.checked = false;
      updateSelection();
      (row.hidden ? query : checkbox).focus();
    });
    dialog.addEventListener('change', event => {
      const input = event.target;
      if (input.type !== 'checkbox') return;
      if (input.checked) selected.add(input.value);
      else selected.delete(input.value);
      updateSelection();
    });
    dialog.addEventListener('submit', event => {
      event.preventDefault();
      if (submit.disabled) return;
      const group = chat.createGroupDM([...selected]);
      dialog.close();
      chat.navigate({ room: group.id });
      document.getElementById(`compose-${group.id}`)?.focus();
    });
    filter();
    updateSelection();
  }

  function openRequests() {
    chat.navigate({ destination: requestPage });
  }

  const visibleRequests = (requests = chat.messageRequests()) =>
    requests.filter(request => window.ChannelChatPreferences?.allowsMessageRequest?.(request) ?? true);

  function renderRequests(root) {
    const layout = document.createElement('section');
    layout.className = 'gd-requests';
    layout.setAttribute('aria-labelledby', 'gd-requests-title');
    layout.innerHTML = `<header class="bar gd-requests-bar"><h1 id="gd-requests-title">${icon('dm-request')} Message Requests</h1></header>
      <div class="gd-request-grid"><section class="gd-request-list" tabindex="0" aria-label="Pending message requests"></section><aside class="gd-request-detail" aria-labelledby="gd-preview-title" hidden></aside></div>
      <p class="sr-only" role="status" data-gd-status></p>`;
    root.append(layout);
    const list = layout.querySelector('.gd-request-list');
    const detail = layout.querySelector('.gd-request-detail');
    const grid = layout.querySelector('.gd-request-grid');
    let selection = '';
    let painted = [];

    function serverLabel(request) {
      const names = request.sharedServers.map(id => chat.servers[id].title);
      return names.length ? `Shared ${names.length === 1 ? 'server' : 'servers'}: ${names.join(', ')}` : 'No shared servers';
    }

    function requestRow(request) {
      const { person, messages } = request;
      const { name, handle } = people[person];
      return `<li class="gd-request-row${person === selection ? ' gd-current' : ''}" data-person="${esc(person)}">
        <button type="button" class="gd-request-open" data-gd-action="inspect" aria-label="Inspect request from ${esc(name)}" aria-controls="gd-preview" aria-expanded="${person === selection}">
          ${avatar(person)}<span class="gd-identity"><span class="gd-request-byline"><strong>${esc(name)}</strong><small>@${esc(handle)}</small></span><small>${esc(serverLabel(request))} · ${esc(messages.at(-1).time)}</small></span>
        </button><div class="gd-row-actions" role="group" aria-label="Actions for ${esc(name)}">
          <button type="button" class="gd-button" data-gd-action="ignore" aria-label="Ignore request from ${esc(name)}">Ignore</button>
          <button type="button" class="gd-button gd-primary" data-gd-action="accept" aria-label="Accept DM from ${esc(name)}">Accept DM</button>
        </div></li>`;
    }

    function paint(allRequests = chat.messageRequests(), pending = visibleRequests(allRequests)) {
      painted = pending;
      const request = pending.find(item => item.person === selection);
      if (!request) selection = '';
      list.innerHTML = pending.length
        ? `<h2 class="gd-request-count">Pending Requests — ${pending.length}</h2><ul>${pending.map(requestRow).join('')}</ul>`
        : `<div class="gd-request-empty">${icon('dm-request')}${allRequests.length
          ? '<h2 tabindex="-1">No requests match your settings</h2><p>To show more requests, change Message Requests in Content &amp; Social.</p>'
          : '<h2 tabindex="-1">No pending requests</h2><p>New messages from people you don’t know will appear here for review.</p>'}</div>`;
      grid.classList.toggle('gd-has-preview', Boolean(request));
      detail.hidden = !request;
      detail.id = 'gd-preview';
      if (!request) { detail.replaceChildren(); return; }
      const { person, messages } = request;
      const { name, handle } = people[person];
      detail.innerHTML = `<header class="gd-preview-bar" data-person="${esc(person)}"><h2 id="gd-preview-title" tabindex="-1">${icon('at')} ${esc(name)}</h2>${iconButton('Close request preview', 'close', 'data-gd-action="close"')}</header>
        <div class="gd-preview-scroll"><div class="gd-sender">${avatar(person)}<div class="gd-identity"><strong>${esc(name)}</strong><small>@${esc(handle)}</small><small>${esc(serverLabel(request))}</small></div></div>
        ${messages.map(message => `<article class="gd-request-message"><time>${esc(message.day)} · ${esc(message.time)}</time><p>${esc(message.text)}</p></article>`).join('')}</div>
        <footer class="gd-preview-foot" data-person="${esc(person)}"><p>Accept this request to reply.</p><div class="gd-row-actions"><button type="button" class="gd-button gd-primary" data-gd-action="accept">Accept DM</button><button type="button" class="gd-button" data-gd-action="ignore">Ignore</button></div></footer>`;
    }

    function focusRow(person) {
      const row = [...list.querySelectorAll('[data-person]')].find(element => element.dataset.person === person);
      (row?.querySelector('[data-gd-action="inspect"]') || list.querySelector('[data-gd-action="inspect"], h2[tabindex]'))?.focus();
    }

    layout.addEventListener('click', event => {
      const button = event.target.closest('[data-gd-action]');
      if (!button) return;
      const person = button.closest('[data-person]').dataset.person;
      const name = people[person].name;
      switch (button.dataset.gdAction) {
        case 'inspect':
          selection = person;
          paint();
          detail.querySelector('h2').focus();
          break;
        case 'close':
          selection = '';
          paint();
          focusRow(person);
          break;
        case 'accept': {
          const room = chat.acceptMessageRequest(person);
          if (!room) break;
          if (selection === person) selection = '';
          paint();
          chat.navigate({ room: room.id });
          break;
        }
        case 'ignore': {
          const dialog = openDialog(`<form class="gd-ignore"><header class="gd-dialog-head"><div><h2 id="gd-dialog-title">Ignore message request?</h2><p>The request from ${esc(name)} will be removed without opening a DM.</p></div></header>
            <footer class="gd-dialog-foot"><button type="button" class="gd-button" data-gd-cancel autofocus>Cancel</button><button type="submit" class="gd-button gd-danger">Ignore request</button></footer></form>`, button, 'gd-confirm-dialog');
          dialog.addEventListener('submit', e => {
            e.preventDefault();
            dialog.close();
            chat.ignoreMessageRequest(person);
            if (selection === person) selection = '';
            paint();
            layout.querySelector('[data-gd-status]').textContent = `Request from ${name} ignored.`;
            if (selection) detail.querySelector('h2').focus();
            else focusRow(person);
          });
          break;
        }
      }
    });

    layout.capture = () => ({ selection, scroll: list.scrollTop, previewScroll: detail.querySelector('.gd-preview-scroll')?.scrollTop });
    function restore(snapshot, allRequests, pending) {
      selection = snapshot.selection;
      paint(allRequests, pending);
      list.scrollTop = snapshot.scroll;
      const preview = detail.querySelector('.gd-preview-scroll');
      if (preview) preview.scrollTop = snapshot.previewScroll;
    }
    layout.restore = restore;
    layout.applyPreferences = () => {
      const allRequests = chat.messageRequests();
      const pending = visibleRequests(allRequests);
      if (painted.length === pending.length && painted.every((request, index) => request === pending[index])) return;
      const snapshot = layout.capture();
      const hadFocus = layout.contains(document.activeElement);
      restore(snapshot, allRequests, pending);
      if (hadFocus) {
        if (selection) detail.querySelector('h2').focus();
        else focusRow(snapshot.selection);
      }
    };
    paint();
  }

  chat.register({ id: requestPage, title: 'Message Requests', icon: 'dm-request', home: true, render: renderRequests,
    capture: root => root.querySelector('.gd-requests').capture(),
    restore: (root, snapshot) => { if (snapshot) root.querySelector('.gd-requests').restore(snapshot); },
    actions: [
      { area: 'home', label: 'Message Requests', icon: 'dm-request', badge: () => visibleRequests().length, open: openRequests },
      { area: 'home', scope: 'dm-header', label: 'New Group DM', icon: 'plus', open: context => openPicker({ anchor: context.anchor, sidebar: true }) },
      { area: 'titlebar', label: 'New Group DM', icon: 'add-friends', visible: ({ route }) => route.destination === 'friends', open: openPicker },
      { area: 'titlebar', label: 'Add Friends to DM', icon: 'add-friends', visible: ({ room }) => room?.type === 'dm' && Boolean(room.person),
        open: ({ anchor, room }) => openPicker({ anchor, person: room.person }) }
    ]
  });
  document.addEventListener('channelchat:preferences', () => {
    document.querySelector('.gd-requests')?.applyPreferences();
  });
})();
