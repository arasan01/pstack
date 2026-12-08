'use strict';

(() => {
  const chat = window.ChannelChat;
  const shapes = {
    friends: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    chat: '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H4l1.5-4A7.5 7.5 0 1 1 20 11.5Z"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    channel: '<path d="m10 3-3 18M17 3l-3 18M4 9h17M3 15h17"/>',
    thread: '<path d="M20 15a3 3 0 0 1-3 3h-4l-4 3v-3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Zm-12-5h8m-8 4h6"/>',
    voice: '<path d="M3 9h4l5-4v14l-5-4H3zm13 0a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/>',
    server: '<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M8 12h8m-4-4v8"/>',
    sort: '<path d="M7 4v16m-3-3 3 3 3-3M17 20V4m-3 3 3-3 3 3"/>',
    filter: '<path d="M4 6h16M4 12h16M4 18h16m-11-9V3m6 12V9m-5 12v-6"/>',
    trash: '<path d="M4 6h16M9 6V4h6v2m-9 0 1 14h10l1-14m-8 4v6m4-6v6"/>',
  };
  const icon = name => `<svg class="ps-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name]}</svg>`;
  const marks = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => marks[char]);
  const lower = value => String(value ?? '').toLowerCase();
  const button = (label, graphic, attrs = '') => `<button type="button" class="ps-icon-button" title="${esc(label)}" aria-label="${esc(label)}" ${attrs}>${icon(graphic)}</button>`;
  const person = id => chat.people[id];
  const name = id => person(id)?.name ?? id;
  const handle = id => person(id)?.handle ?? id;
  const serverName = id => chat.servers[id]?.title ?? id;
  const avatar = (id, presence) => `<span class="ps-avatar" aria-hidden="true">${chat.avatar(id, 'ps-avatar-art')}${presence ? `<i data-presence="${presence}"></i>` : ''}</span>`;
  const prefix = room => room.type === 'dm' ? '@' : '#';
  const quote = value => /\s/.test(value) ? `"${value}"` : value;
  const presenceFor = id => id === 'ro' ? 'Idle' : person(id).online ? 'Online' : 'Offline';
  const friends = new Map([['noor', 'friend'], ['inez', 'friend'], ['bea', 'incoming'], ['ro', 'outgoing']]);
  const friendView = { tab: 'Online', query: '', scroll: 0, add: '', notice: '' };

  function renderFriends(root) {
    const structure = document.createElement('section');
    structure.className = 'ps-friends';
    structure.innerHTML = `<header class="ps-friends-bar"><h1>${icon('friends')} Friends</h1><nav class="ps-friend-tabs" aria-label="Friend lists"></nav><div class="ps-friends-actions" data-chat-actions="titlebar"></div></header>
      <section class="ps-friend-main" aria-label="Friends list">
        <label class="ps-friend-field">${icon('search')}<input type="search" placeholder="Search" aria-label="Search friends"></label>
        <div class="ps-friend-content"></div>
        <p class="ps-sr-only" role="status"></p>
      </section>`;
    root.replaceChildren(structure);
    const tabs = structure.querySelector('.ps-friend-tabs');
    const field = structure.querySelector('.ps-friend-field');
    const input = field.querySelector('input');
    const content = structure.querySelector('.ps-friend-content');
    const live = structure.querySelector('[role=status]');
    function paintTabs() {
      const pending = [...friends.values()].filter(value => value === 'incoming').length;
      tabs.innerHTML = ['Online', 'All', 'Pending', 'Blocked', 'Add Friend'].map(tab => `<button type="button" data-tab="${tab}" aria-pressed="${tab === friendView.tab}">${tab}${tab === 'Pending' && pending ? ` <span class="ps-pending-count" aria-label="${pending} incoming">${pending}</span>` : ''}</button>`).join('');
    }
    function row(id, relation) {
      const label = name(id);
      const presence = presenceFor(id);
      const descriptions = { friend: presence, incoming: 'Incoming Friend Request', outgoing: 'Outgoing Friend Request', blocked: 'Blocked' };
      const detail = `<span class="ps-friend-identity">${avatar(id, lower(presence))}<span><strong>${esc(label)}</strong><small>${descriptions[relation]}</small></span></span>`;
      const primary = relation === 'friend' ? `<button type="button" class="ps-friend-open" data-friend="dm" aria-label="Message ${esc(label)}">${detail}<span class="ps-friend-message">${icon('chat')}</span></button>` : detail;
      const actions = {
        friend: `<details class="ps-friend-menu"><summary class="ps-icon-button" aria-label="More actions for ${esc(label)}" title="More actions">${icon('more')}</summary><div><button type="button" data-friend="remove">Remove Friend</button><button type="button" data-friend="block">Block</button></div></details>`,
        incoming: button(`Accept ${label}’s friend request`, 'check', 'data-friend="accept"') + button(`Decline ${label}’s friend request`, 'close', 'data-friend="decline"'),
        outgoing: button(`Cancel request to ${label}`, 'close', 'data-friend="decline"'),
        blocked: `<button type="button" class="ps-plain-button" data-friend="decline">Unblock<span class="ps-sr-only"> ${esc(label)}</span></button>`,
      };
      return `<li class="ps-friend-row" data-person="${esc(id)}">${primary}<div class="ps-friend-actions">${actions[relation]}</div></li>`;
    }
    function paintContent() {
      const tab = friendView.tab;
      field.hidden = tab === 'Add Friend';
      if (field.hidden) {
        content.innerHTML = `<section class="ps-add-friend"><h2>Add Friend</h2><p>You can add friends with their username.</p><form class="ps-add-form"><input aria-label="Username" placeholder="Enter a username" autocomplete="off" required value="${esc(friendView.add)}"><button type="submit">Send Friend Request</button></form><p class="ps-add-notice" role="status">${esc(friendView.notice)}</p></section>`;
        return;
      }
      const query = lower(friendView.query).trim();
      const entries = [...friends].filter(([id, relation]) => {
        const qualifies = tab === 'Pending' ? relation === 'incoming' || relation === 'outgoing' : tab === 'Blocked' ? relation === 'blocked' : relation === 'friend' && (tab === 'All' || presenceFor(id) !== 'Offline');
        return qualifies && (lower(name(id)).includes(query) || lower(handle(id)).includes(query));
      }).sort(([a], [b]) => name(a).localeCompare(name(b)));
      content.innerHTML = `<h2 class="ps-list-label">${tab === 'All' ? 'All Friends' : tab} — ${entries.length}</h2>${entries.length ? `<ul class="ps-friend-rows">${entries.map(([id, relation]) => row(id, relation)).join('')}</ul>` : `<p class="ps-empty">${query ? 'No matching friends.' : { Online: 'No friends online.', All: 'No friends yet.', Pending: 'No pending friend requests.', Blocked: 'No blocked users.' }[tab]}</p>`}`;
    }
    function repaint() {
      paintTabs();
      paintContent();
    }
    input.value = friendView.query;
    input.addEventListener('input', () => {
      friendView.query = input.value;
      paintContent();
      content.scrollTop = 0;
    });
    content.addEventListener('scroll', () => { friendView.scroll = content.scrollTop; });
    structure.addEventListener('click', event => {
      const tab = event.target.closest('button[data-tab]')?.dataset.tab;
      if (tab && tab !== friendView.tab) {
        friendView.tab = tab;
        friendView.query = input.value = '';
        friendView.scroll = 0;
        repaint();
        content.scrollTop = 0;
        tabs.querySelector('[aria-pressed=true]').focus();
      }
      const action = event.target.closest('button[data-friend]')?.dataset.friend;
      if (!action) return;
      const id = event.target.closest('[data-person]').dataset.person;
      if (action === 'dm') return chat.openDM(id);
      if (action === 'accept') {
        friends.set(id, 'friend');
        live.textContent = `You and ${name(id)} are now friends.`;
      } else if (action === 'block') {
        friends.set(id, 'blocked');
        live.textContent = `Blocked ${name(id)}.`;
      } else {
        friends.delete(id);
        live.textContent = 'Friend list updated.';
      }
      const scroll = content.scrollTop;
      repaint();
      content.scrollTop = scroll;
      (content.querySelector('button[data-friend], summary') ?? tabs.querySelector('[aria-pressed=true]')).focus();
    });
    structure.addEventListener('keydown', event => {
      const menu = event.target.closest('.ps-friend-menu[open]');
      if (event.key !== 'Escape' || !menu) return;
      event.stopPropagation();
      menu.open = false;
      menu.querySelector('summary').focus();
    });
    structure.addEventListener('focusout', event => {
      const menu = event.target.closest('.ps-friend-menu[open]');
      if (menu && !menu.contains(event.relatedTarget)) menu.open = false;
    });
    structure.addEventListener('input', event => {
      if (event.target.closest('.ps-add-form')) friendView.add = event.target.value;
    });
    structure.addEventListener('submit', event => {
      event.preventDefault();
      const username = lower(friendView.add).trim().replace(/^@/, '');
      const id = Object.keys(chat.people).find(key => lower(handle(key)) === username && key !== 'jules');
      const relation = friends.get(id);
      friendView.notice = !id ? 'That username wasn’t found.' : relation === 'friend' ? 'You’re already friends.' : relation === 'blocked' ? 'Unblock this user before sending a friend request.' : relation === 'incoming' ? 'This person is waiting for you in Pending.' : relation === 'outgoing' ? 'A friend request is already pending.' : `Friend request sent to ${name(id)}.`;
      if (id && !relation) {
        friends.set(id, 'outgoing');
        friendView.add = '';
        content.querySelector('input').value = '';
      }
      content.querySelector('.ps-add-notice').textContent = friendView.notice;
    });
    repaint();
    content.scrollTop = friendView.scroll;
  }

  const recent = [];
  const specialRooms = [
    { id: 'voice', title: 'Lounge', server: 'lantern', type: 'voice' },
    { id: 'forum', title: 'project-notes', server: 'lantern', type: 'forum' },
  ];
  const forumRoom = specialRooms[1];
  const scopeStates = new Map();
  let searchEntry;
  let switcher;
  const entryKey = entry => entry.route.destination ?? entry.route.thread ?? entry.route.room;
  function remember(entry) {
    const index = recent.findIndex(item => entryKey(item) === entryKey(entry));
    if (index !== -1) recent.splice(index, 1);
    recent.unshift(entry);
    if (recent.length > 8) recent.pop();
  }
  function roomEntry(room) {
    const type = room.type;
    const parent = type === 'thread' ? chat.room(room.parent) : null;
    return {
      title: room.title, type, graphic: type === 'dm' ? 'chat' : type === 'forum' ? 'thread' : type,
      context: type === 'dm' ? (room.kind === 'group' ? 'Group DM' : 'Direct Messages') : serverName(room.server ?? parent?.server),
      route: type === 'thread' ? { room: room.parent, thread: room.id, mode: 'split' } : type === 'forum' || type === 'voice' ? { destination: room.id } : { room: room.id },
      person: room.person,
    };
  }
  function switcherResults(text) {
    const all = chat.rooms();
    const kind = { '*': 'server', '@': 'dm', '#': 'channel', '!': 'voice' }[text[0]];
    const query = lower(kind ? text.slice(1) : text).trim();
    const rooms = [...all, ...specialRooms.filter(item => chat[item.id])].map(roomEntry);
    const servers = Object.keys(chat.servers).filter(id => chat.servers[id].entry).map(id => ({
      id, title: serverName(id), type: 'server', graphic: 'server', context: 'Server',
    }));
    if (!query && !kind) {
      const active = chat.current();
      const activeId = active.thread ?? active.room ?? active.destination;
      return [...recent.filter(item => entryKey(item) !== activeId), ...rooms.filter(item => entryKey(item) !== activeId && !recent.some(visited => entryKey(visited) === entryKey(item)))].slice(0, 8);
    }
    return [...rooms, ...servers].map(item => {
      if (kind && kind !== item.type && !(kind === 'channel' && ['thread', 'forum'].includes(item.type))) return null;
      const title = lower(item.title);
      const alias = item.person ? lower(handle(item.person)) : '';
      const score = title === query || alias === query ? 0 : title.startsWith(query) || alias.startsWith(query) ? 1 : title.includes(query) || alias.includes(query) ? 2 : lower(item.context).includes(query) && item.type !== 'channel' && item.type !== 'thread' ? 3 : -1;
      return score < 0 ? null : { item, score };
    }).filter(Boolean).sort((a, b) => a.score - b.score).map(({ item }) => item);
  }
  function openSwitcher() {
    if (switcher?.open) return;
    const origin = document.activeElement;
    const dialog = document.createElement('dialog');
    switcher = dialog;
    dialog.className = 'ps-switcher';
    dialog.setAttribute('aria-label', 'Quick Switcher');
    dialog.innerHTML = `<input type="text" role="combobox" aria-label="Where would you like to go?" aria-autocomplete="list" aria-expanded="true" aria-controls="ps-switcher-list" placeholder="Where would you like to go?" autocomplete="off" spellcheck="false"><p class="ps-switch-hint"></p><div id="ps-switcher-list" role="listbox" aria-label="Destinations"></div><footer><strong>PROTIP:</strong> Start searches with <kbd>@</kbd> <kbd>#</kbd> <kbd>!</kbd> <kbd>*</kbd> to narrow results.</footer>`;
    const input = dialog.querySelector('input');
    const list = dialog.querySelector('[role=listbox]');
    const hint = dialog.querySelector('.ps-switch-hint');
    let results;
    let selected;
    let next;
    function select(index, reveal = false) {
      if (index < 0 || index >= results.length) return;
      if (selected >= 0) list.children[selected].setAttribute('aria-selected', 'false');
      selected = index;
      const row = list.children[index];
      row.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', row.id);
      if (reveal) row.scrollIntoView({ block: 'nearest' });
    }
    function paint() {
      results = switcherResults(input.value.trim());
      selected = -1;
      input.removeAttribute('aria-activedescendant');
      hint.textContent = results.length ? (input.value.trim() ? '' : 'RECENT AND SUGGESTED') : 'No matching destinations';
      hint.hidden = !hint.textContent;
      list.innerHTML = results.map((entry, index) => `<div role="option" aria-selected="false" id="ps-option-${index}" data-index="${index}">${entry.person ? avatar(entry.person) : icon(entry.graphic)}<strong>${esc(entry.title)}</strong><small>${esc(entry.context)}</small></div>`).join('');
      list.scrollTop = 0;
      select(0);
    }
    function choose(index) {
      if (!results[index]) return;
      const entry = results[index];
      if (entry.type !== 'server') remember(entry);
      next = entry;
      dialog.close();
    }
    input.addEventListener('input', paint);
    input.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (results.length) select((selected + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length, true);
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        choose(selected);
      }
    });
    list.addEventListener('click', event => {
      const row = event.target.closest('[data-index]');
      if (row) choose(Number(row.dataset.index));
    });
    list.addEventListener('pointermove', event => {
      const row = event.target.closest('[data-index]');
      if (row) select(Number(row.dataset.index));
    });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      switcher = null;
      if (next?.type === 'server') chat.openServer(next.id);
      else if (next) {
        if (next.type === 'voice') chat.voice.join();
        chat.navigate(next.route);
      } else if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true });
    });
    document.body.append(dialog);
    paint();
    dialog.showModal();
    input.focus();
  }

  const searchFilters = {
    from: ['From a specific user', 'friends', 'from: user'],
    in: ['Sent in a specific channel', 'channel', 'in: channel'],
    mentions: ['Mentions a specific user', 'friends', 'mentions: user'],
    has: ['Includes a specific type of data', 'chat', 'has: link or file'],
    before: ['Sent before a date', 'filter', 'before: YYYY-MM-DD'],
    after: ['Sent after a date', 'filter', 'after: YYYY-MM-DD'],
    on: ['Sent on a date', 'filter', 'on: YYYY-MM-DD'],
  };
  const searchToken = /(?:^|\s)(from|in|mentions|has|before|after|on):\s*(?:"([^"]+)"|([^\s"]+))/gi;
  function parseQuery(query) {
    const filters = [];
    const text = query.replace(searchToken, (_, key, quoted, raw) => {
      filters.push([lower(key), lower(quoted ?? raw).replace(/^[@#]/, '')]);
      return ' ';
    }).trim();
    return { filters, terms: [...text.matchAll(/"([^"]+)"|(\S+)/g)].map(match => lower(match[1] ?? match[2])) };
  }
  function messageMoment(message) {
    const time = message.at ?? new Date(`${message.day} ${message.time}`).getTime();
    return Number.isFinite(time) ? time : 0;
  }
  function matchesName(id, value) {
    return [id, name(id), handle(id)].some(part => lower(part) === value);
  }
  function relevance(body, terms) {
    let count = 0;
    for (const term of terms) {
      for (let at = body.indexOf(term); at !== -1; at = body.indexOf(term, at + term.length)) count++;
    }
    return count;
  }
  function highlighter(terms) {
    if (!terms.length) return esc;
    const pattern = [...new Set(terms)].sort((a, b) => b.length - a.length).map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const expression = new RegExp(pattern, 'gi');
    return text => {
      let preview = '';
      let position = 0;
      for (const match of text.matchAll(expression)) {
        preview += esc(text.slice(position, match.index)) + `<mark>${esc(match[0])}</mark>`;
        position = match.index + match[0].length;
      }
      return preview + esc(text.slice(position));
    };
  }
  function indexScope(room) {
    if (room.type === 'dm') return [room];
    const rooms = chat.rooms().filter(item => item.server === room.server || (item.type === 'thread' && chat.room(item.parent)?.server === room.server));
    if (room.server === forumRoom.server && chat.forum) rooms.push(forumRoom);
    return rooms;
  }
  const forumDay = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
  const forumTime = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' });
  function sourceMessages(room) {
    if (room.type !== 'forum') return chat.messages(room.id);
    return chat.forum.entries().map(entry => ({
      user: entry.authorId,
      text: entry.text, searchable: entry.replyId ? entry.text : `${entry.title}\n${entry.text}`,
      topic: entry.title, at: entry.at, day: forumDay.format(entry.at), time: forumTime.format(entry.at),
      route: { destination: 'forum', params: { post: entry.postId, ...(entry.replyId ? { reply: entry.replyId } : {}) } },
    }));
  }
  function findMatches(rooms, parsed, order) {
    const matches = [];
    for (const room of rooms) {
      const parent = room.type === 'thread' ? chat.room(room.parent) : null;
      const source = `${prefix(room)}${parent?.title ? `${parent.title} › ` : ''}${room.title}`;
      for (const message of sourceMessages(room)) {
        const text = message.searchable ?? message.text ?? '';
        const body = lower(text);
        if (!parsed.terms.every(term => body.includes(term))) continue;
        const at = messageMoment(message);
        const passes = parsed.filters.every(([key, value]) => {
          switch (key) {
            case 'from': return matchesName(message.user, value);
            case 'in': return [room.id, room.title, parent?.id, parent?.title].some(item => lower(item) === value);
            case 'mentions': return [...body.matchAll(/(?:^|[^\w@])@([\w.-]+)/g)].some(([, mentioned]) =>
              mentioned === value || Object.keys(chat.people).some(id => matchesName(id, value) && [lower(id), lower(handle(id))].includes(mentioned.replace(/[.-]+$/, ''))));
            case 'has': return value === 'link' ? /https?:\/\//i.test(text) : value === 'file' && Boolean(message.attachment);
            default: {
              const day = new Date(`${value}T00:00:00`);
              const start = day.getTime();
              const end = day.setDate(day.getDate() + 1);
              return at > 0 && (key === 'before' ? at < start : key === 'after' ? at >= end : at >= start && at < end);
            }
          }
        });
        if (!passes) continue;
        const rank = order === 'relevant' ? relevance(body, parsed.terms) : 0;
        matches.push({ room, source, message, rank, at });
      }
    }
    return matches.sort((a, b) => {
      const time = b.at - a.at;
      return order === 'oldest' ? -time : order === 'relevant' ? b.rank - a.rank || time : time;
    });
  }

  function mountSearch({ route, toolbar, body, members, scope }) {
    const room = scope ?? chat.room(route.room);
    if (!room || !toolbar || !body) return;
    const restoreField = searchEntry?.form.contains(document.activeElement);
    searchEntry?.dispose();
    remember(roomEntry(chat.room(route.thread) ?? room));
    const key = room.type === 'dm' ? room.id : room.server;
    if (!scopeStates.has(key)) scopeStates.set(key, { draft: '', applied: '', open: false, order: 'relevant', history: [], scroll: 0 });
    const state = scopeStates.get(key);
    const currentRoom = chat.room(route.thread) ?? room;
    const scopeName = room.type === 'dm' ? room.title : serverName(room.server);
    const form = document.createElement('form');
    form.className = 'ps-search';
    form.setAttribute('role', 'search');
    form.innerHTML = `<div class="ps-search-field"><input id="ps-search-query" type="text" placeholder="Search ${esc(scopeName)}" aria-label="Search ${esc(scopeName)}" aria-controls="ps-search-suggestions" autocomplete="off" spellcheck="false">${button('Clear search', 'close', 'data-clear')}${button('Run search', 'search', 'data-run')}</div><div class="ps-suggestions" id="ps-search-suggestions" hidden></div>`;
    const panel = document.createElement('aside');
    panel.className = 'ps-results';
    panel.setAttribute('aria-label', 'Search results');
    panel.innerHTML = `<header class="ps-results-bar"><strong role="status"></strong><button type="button" class="ps-plain-button" data-filters>${icon('filter')} <span>Filters</span></button><div class="ps-sort"><button type="button" class="ps-icon-button" data-sort aria-label="Sort search results" aria-expanded="false" title="Sort search results">${icon('sort')}</button><div class="ps-sort-menu" role="group" aria-label="Sort by" hidden></div></div>${button('Close search results', 'close', 'data-dismiss')}</header><div class="ps-result-list"></div>`;
    const suggestions = form.querySelector('.ps-suggestions');
    const input = form.querySelector('input');
    const clear = form.querySelector('[data-clear]');
    const run = form.querySelector('[data-run]');
    const list = panel.querySelector('.ps-result-list');
    const sortMenu = panel.querySelector('.ps-sort-menu');
    const sort = panel.querySelector('[data-sort]');
    const filters = panel.querySelector('[data-filters]');
    const count = panel.querySelector('[role=status]');
    const orders = [['newest', 'Newest'], ['oldest', 'Oldest'], ['relevant', 'Most Relevant']];
    const underlying = members?.hidden;
    let actions;
    let hits;
    let showMore = false;
    let suggestionIndex = -1;
    input.value = state.draft;
    toolbar.append(form);
    body.append(panel);
    searchEntry = {
      form,
      focus: findHere,
      dispose() {
        body.classList.remove('ps-results-open');
        if (members) members.hidden = underlying;
        form.remove();
        panel.remove();
      },
    };
    function rooms() { return indexScope(room); }
    function clearSuggestions() {
      suggestions.hidden = true;
      showMore = false;
      suggestionIndex = -1;
    }
    function syncField() {
      clear.hidden = input.value.length === 0;
      run.hidden = !clear.hidden;
      state.draft = input.value;
    }
    function search(value = input.value) {
      if (!value.trim()) return;
      input.value = state.applied = value.trim();
      state.open = true;
      state.scroll = 0;
      state.history = [state.applied, ...state.history.filter(item => item !== state.applied)].slice(0, 6);
      syncField();
      clearSuggestions();
      paintResults();
    }
    function insert(value) {
      input.focus();
      input.value = value;
      syncField();
      paintSuggestions();
    }
    function findHere() {
      input.focus();
      if (room.type === 'dm') return paintSuggestions();
      const rest = input.value.replace(searchToken, (token, filter) => lower(filter) === 'in' ? ' ' : token).trim();
      insert(`in:${quote(currentRoom.title)} ${rest}`);
    }
    function paintSuggestions() {
      suggestions.hidden = false;
      suggestionIndex = -1;
      actions = [];
      const current = input.value.trimEnd();
      const match = current.match(/(?:^|\s)(from|in|mentions|has):\s*("[^"\n]*|\S*)$/i);
      const label = (text, secondary, graphic, action) => {
        const index = actions.push(action) - 1;
        return `<button type="button" data-suggestion="${index}">${graphic}<span><strong>${esc(text)}</strong>${secondary ? `<small>${esc(secondary)}</small>` : ''}</span></button>`;
      };
      if (match && !input.value.endsWith(' ')) {
        const mode = lower(match[1]);
        const query = lower(match[2]).replace(/^[@#"]/, '');
        const lead = current.slice(0, current.lastIndexOf(match[1] + ':'));
        const select = value => () => insert(`${lead}${mode}:${quote(value)} `);
        const authors = room.type === 'dm' ? room.members ?? ['jules', room.person] : Object.keys(chat.people);
        const options = mode === 'in'
          ? rooms().map(item => [item.title, '', icon(item.type === 'thread' || item.type === 'forum' ? 'thread' : 'channel'), item.title])
          : mode === 'has'
            ? ['link', 'file'].map(kind => [kind, '', icon('chat'), kind])
            : Array.from(authors, id => [name(id), handle(id), avatar(id), handle(id)]);
        const visible = options.filter(([title, secondary]) => lower(title).includes(query) || lower(secondary).includes(query));
        suggestions.innerHTML = `<div class="ps-suggestion-label">${searchFilters[mode][0]}</div>${visible.map(([title, secondary, graphic, value]) => label(title, secondary, graphic, select(value))).join('') || '<p class="ps-suggestion-label">No matching options</p>'}`;
        return;
      }
      const start = current ? label(`Search for ${current}`, '', icon('search'), () => search()) : room.type !== 'dm' ? label(`Find in #${currentRoom.title}`, '', icon('search'), findHere) : '';
      const primary = ['from', ...(room.type === 'dm' ? [] : ['in']), 'mentions', 'has'];
      const extra = ['before', 'after', 'on'];
      const filterRows = [...primary, ...(showMore ? extra : [])].map(kind => {
        const [title, graphic, example] = searchFilters[kind];
        return label(title, example, icon(graphic), () => insert(`${current ? `${current} ` : ''}${kind}:`));
      }).join('');
      const more = showMore ? '' : label('More filters', '', icon('filter'), () => { input.focus(); showMore = true; paintSuggestions(); });
      const history = state.history.map(value => label(value, '', icon('search'), () => search(value))).join('');
      suggestions.innerHTML = `${start ? `<div class="ps-suggestion-group">${start}</div>` : ''}<div class="ps-suggestion-group"><div class="ps-suggestion-label">Filters</div>${filterRows}${more}</div>${history ? `<div class="ps-suggestion-group"><div class="ps-suggestion-label ps-history-label">History${button('Clear search history', 'trash', 'data-history-clear')}</div>${history}</div>` : ''}`;
    }
    function paintResults() {
      panel.hidden = !state.open;
      body.classList.toggle('ps-results-open', state.open);
      if (members) members.hidden = state.open || underlying;
      if (!state.open) return;
      const parsed = parseQuery(state.applied);
      const highlight = highlighter(parsed.terms);
      hits = findMatches(rooms(), parsed, state.order);
      count.textContent = `${hits.length} ${hits.length === 1 ? 'Result' : 'Results'}`;
      filters.querySelector('span').textContent = parsed.filters.length ? `Filters (${parsed.filters.length})` : 'Filters';
      sortMenu.innerHTML = orders.map(([value, label]) => `<button type="button" data-order="${value}" aria-pressed="${state.order === value}">${label}<span></span></button>`).join('');
      let sourceId;
      list.innerHTML = hits.length ? hits.map(({ room: sourceRoom, source, message }, index) => {
        const header = sourceId === sourceRoom.id ? '' : `<h3>${esc(source)}</h3>`;
        sourceId = sourceRoom.id;
        const attachment = message.attachment;
        const fileName = attachment === 'proof' ? 'Registration proof' : typeof attachment === 'string' ? attachment : attachment?.name;
        return `${header}<button type="button" class="ps-result" data-hit="${index}"><span class="ps-result-jump" aria-hidden="true">Jump</span>${avatar(message.user)}<span class="ps-result-message"><span class="ps-result-by"><strong>${esc(name(message.user))}</strong><small>${esc(message.day)} · ${esc(message.time)}</small></span>${message.topic ? `<small class="ps-result-topic">${esc(message.topic)}</small>` : ''}<span class="ps-result-text">${highlight(message.text ?? '')}</span>${fileName ? `<span class="ps-result-file">${esc(fileName)}</span>` : ''}</span></button>`;
      }).join('') : '<p class="ps-empty">No results found. Try a different search or fewer filters.</p>';
      list.scrollTop = state.scroll;
    }
    function dismiss() {
      state.open = false;
      clearSuggestions();
      paintResults();
    }
    form.addEventListener('focusout', event => { if (!form.contains(event.relatedTarget)) clearSuggestions(); });
    input.addEventListener('focus', paintSuggestions);
    input.addEventListener('click', paintSuggestions);
    input.addEventListener('input', () => { syncField(); paintSuggestions(); });
    form.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (event.target !== input) {
          input.focus();
          clearSuggestions();
        } else if (!suggestions.hidden) clearSuggestions();
        else if (state.open) dismiss();
        else input.blur();
        return;
      }
      if (event.target !== input) return;
      if (!suggestions.hidden && (event.key === 'ArrowDown' || event.key === 'ArrowUp') && actions.length) {
        event.preventDefault();
        const buttons = suggestions.querySelectorAll('[data-suggestion]');
        if (suggestionIndex >= 0) buttons[suggestionIndex].classList.remove('ps-suggestion-current');
        suggestionIndex = (suggestionIndex === -1 && event.key === 'ArrowUp' ? actions.length - 1 : (suggestionIndex + (event.key === 'ArrowDown' ? 1 : -1) + actions.length) % actions.length);
        buttons[suggestionIndex].classList.add('ps-suggestion-current');
        buttons[suggestionIndex].scrollIntoView({ block: 'nearest' });
      } else if (!suggestions.hidden && event.key === 'Enter' && suggestionIndex >= 0) {
        event.preventDefault();
        actions[suggestionIndex]();
      }
    });
    form.addEventListener('submit', event => { event.preventDefault(); search(); });
    form.addEventListener('click', event => {
      const clicked = event.target.closest('button');
      if (!clicked) return;
      if (clicked.hasAttribute('data-run')) { if (input.value.trim()) search(); else input.focus(); }
      if (clicked.hasAttribute('data-clear')) { input.value = state.applied = ''; syncField(); dismiss(); input.focus(); }
      if (clicked.hasAttribute('data-history-clear')) { state.history = []; paintSuggestions(); input.focus(); }
      if (clicked.dataset.suggestion !== undefined) actions[Number(clicked.dataset.suggestion)]();
    });
    list.addEventListener('scroll', () => { if (panel.isConnected && !panel.hidden) state.scroll = list.scrollTop; });
    sort.parentElement.addEventListener('focusout', event => {
      if (!sort.parentElement.contains(event.relatedTarget)) {
        sortMenu.hidden = true;
        sort.setAttribute('aria-expanded', 'false');
      }
    });
    panel.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      if (!sortMenu.hidden) {
        sortMenu.hidden = true;
        sort.setAttribute('aria-expanded', 'false');
        sort.focus();
      } else {
        dismiss();
        input.focus();
        clearSuggestions();
      }
    });
    panel.addEventListener('click', event => {
      const clicked = event.target.closest('button');
      if (!clicked) return;
      if (clicked === filters) { input.focus(); paintSuggestions(); }
      if (clicked === sort) {
        sortMenu.hidden = !sortMenu.hidden;
        sort.setAttribute('aria-expanded', String(!sortMenu.hidden));
      }
      if (clicked.dataset.order) {
        state.order = clicked.dataset.order;
        state.scroll = 0;
        sortMenu.hidden = true;
        sort.setAttribute('aria-expanded', 'false');
        paintResults();
        sort.focus();
      }
      if (clicked.hasAttribute('data-dismiss')) { dismiss(); input.focus(); clearSuggestions(); }
      if (clicked.dataset.hit !== undefined) {
        const hit = hits[Number(clicked.dataset.hit)];
        state.scroll = list.scrollTop;
        if (getComputedStyle(panel).position === 'absolute' || (hit.message.route?.destination === 'forum' && body.clientWidth <= 645)) dismiss();
        if (hit.message.route) chat.navigate(hit.message.route);
        else chat.jump(hit.message.id);
      }
    });
    syncField();
    paintResults();
    if (restoreField) input.focus({ preventScroll: true });
  }

  chat.peopleSearch = {
    mount: mountSearch,
    friendIds: () => Array.from(friends.keys()).filter(id => friends.get(id) === 'friend'),
  };
  const toolbar = document.querySelector('.room-tools');
  if (toolbar) mountSearch({ route: chat.current(), toolbar, body: document.querySelector('.room-body'), members: document.querySelector('.members-panel') });
  chat.register({ id: 'friends', title: 'Friends', icon: 'people', render: renderFriends, actions: [
    { area: 'home', label: 'Find or start a conversation', icon: 'search', open: openSwitcher },
    { area: 'home', label: 'Friends', icon: 'people', open: () => chat.navigate({ destination: 'friends' }) },
  ] });
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey) || event.target.closest('dialog[open]') && !switcher?.open) return;
    const key = event.key.toLowerCase();
    if (key === 'k') {
      event.preventDefault();
      event.stopImmediatePropagation();
      openSwitcher();
    } else if (key === 'f' && !switcher?.open && searchEntry?.form.getClientRects().length) {
      event.preventDefault();
      event.stopImmediatePropagation();
      searchEntry.focus();
    }
  }, true);
})();
