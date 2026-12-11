(() => {
  const { people, servers, rooms, messages, unreads, mentions, artwork } = window.Community;
  const $ = id => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = (name, cls = 'icon') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const portraits = new Set(['jules', 'noor', 'ro', 'bea', 'inez', 'tess']);
  const avatar = (person, cls = 'avatar') => portraits.has(person) ? icon(person, cls) : `<span class="${cls} initials" aria-hidden="true">${esc(people[person]?.name.slice(0, 1))}</span>`;
  const dmAvatar = (room, cls = 'avatar') => room.kind === 'group' ? icon('people', `${cls} group-avatar`) : avatar(room.person, cls);
  const clickable = (label, name, action, attrs = '') => `<button type="button" class="icon-button" data-action="${action}" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${icon(name)}</button>`;
  const drafts = new Map();
  const requests = new Map();
  const bookmarks = new Set();
  const reminders = new Map();
  const pins = new Set();
  const reactions = new Map();
  const collapsed = new Set();
  const extensions = new Map();
  const lastRooms = { lantern: 'workbench', field: 'dispatch', home: 'dm-noor' };
  const history = [{ route: { room: 'workbench' }, scroll: {}, focus: '' }];
  const media = matchMedia('(max-width: 740px)');
  const tabs = ['For You', 'Unreads', 'Mentions', 'Bookmarks'];
  let position = 0;
  let inboxTab = 'Unreads';
  let navOpen = false;
  let membersOpen = false;
  let overlay = null;
  let menu = null;
  let sequence = 0;
  let serverMenuOpen = false;

  const current = () => history[position].route;
  const roomAccess = id => window.ChannelChat?.communityAccess?.roomAccess(id);
  const permits = (id, mode) => {
    const room = rooms[id];
    if (!room) return false;
    const server = room.server || (room.parent && rooms[room.parent].server);
    const moderation = window.ChannelChat?.moderation;
    if (mode === 'post' && moderation?.canPost(id, activeActor(room)) === false) return false;
    if (server && moderation?.isKicked(server, activeActor(room))) return false;
    const access = roomAccess(id);
    if (access?.view === false || access?.[mode] === false) return false;
    return !room.parent || permits(room.parent, mode);
  };
  const visibleMessage = id => permits(messages.get(id)?.room, 'view');
  const visibleUnreads = () => [...unreads].filter(visibleMessage);
  const byRoom = id => permits(id, 'view') ? rooms[id].ids.map(key => messages.get(key)) : [];
  const threads = id => Object.values(rooms).filter(room => room.parent === id && permits(room.id, 'view'));
  const here = () => rooms[current().room];
  const extension = () => extensions.get(current().destination);
  const navServer = () => current().favorites || current().destination === 'favorites' ? 'favorites' : here()?.server || current().params?.serverId || extension()?.channel?.server || (extension()?.home || current().destination === 'friends' || here()?.type === 'dm' ? 'home' : null);
  const workspaceTitle = () => servers[navServer()]?.title || ({ home: 'Direct Messages', favorites: 'Favorites' })[navServer()] || extension()?.title || 'Channel Chat';
  const roomLabel = room => room.type === 'channel' ? `#${room.title}` : room.type === 'dm' && room.kind !== 'group' ? `@${room.title}` : room.title;
  const activeHeading = () => current().destination ? $('workspace').querySelector('h1, [role="heading"]') : $((current().thread || current().room) + '-heading');
  const notify = text => { $('status').textContent = text; };
  const draftKey = id => `${activeActor(rooms[id])}:${id}`;
  const currentDraft = id => drafts.get(draftKey(id)) || { text: '', start: 0, end: 0 };
  const composerExtras = id => activeActor(rooms[id]) === 'jules' ? window.ChannelChatComposer : undefined;
  const unreadIn = ids => ids.filter(id => unreads.has(id));
  const describeCount = (count, label) => `${count} ${label}${count === 1 ? '' : 's'}`;
  const describeUnreads = count => count ? describeCount(count, 'unread message') : 'No unread messages';

  function serverArt(server, cls = 'server-logo') {
    if (!server) return icon('home', cls);
    if (server.icon?.startsWith('data:image/')) return `<img class="${cls}" src="${esc(server.icon)}" alt="">`;
    if (server.icon) return icon(server.icon, cls);
    const initials = server.title.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
    return `<span class="${cls} initials" aria-hidden="true">${esc(initials)}</span>`;
  }

  function serverGroups(id) {
    const groups = servers[id].groups;
    const additions = [...new Set([...extensions.values()].filter(ext => ext.channel?.server === id).map(ext => ext.channel.group))];
    return [...groups, ...additions.filter(name => !groups.some(([key]) => key === name)).map(name => [name, []])];
  }

  function extensionAction(place, context = {}) {
    return [...extensions.values()].flatMap(ext => (ext.actions || []).map((action, i) => ({ action, index: i, ext })))
      .filter(({ action }) => action.area === place
        && (place !== 'server' || (action.scope || 'menu') === (context.scope || (context.group ? 'group' : 'menu')))
        && (place !== 'home' || (action.scope || 'main') === (context.scope || 'main'))
        && (place !== 'rail' || (action.scope || 'main') === (context.scope || 'main'))
        && (!action.visible || action.visible(context)));
  }

  function actionAttributes(ext, index, group) {
    return `data-extension="${esc(ext.id)}" data-index="${index}"${group ? ` data-group="${esc(group)}"` : ''}`;
  }

  function extensionButtons(place, layout, context = {}) {
    return extensionAction(place, context).map(({ ext, index, action }) => {
      const attrs = actionAttributes(ext, index, context.group);
      const selected = (current().destination === ext.id || context.serverId === ext.id) && action.label === ext.title;
      const state = selected ? 'aria-current="page"' : '';
      if (layout === 'icon') return clickable(action.label, action.icon || 'more', 'extension', attrs);
      if (layout === 'rail') return `<button class="rail-button rail-action${selected ? ' selected' : ''}" type="button" title="${esc(action.label)}" aria-label="${esc(action.label)}" data-action="extension" ${attrs} ${state}>${icon(action.icon || 'compass')}</button>`;
      const badge = typeof action.badge === 'function' ? action.badge(context) : action.badge;
      return `<button class="hid-nav-row location${selected ? ' selected' : ''}" type="button" data-action="extension" ${attrs} ${state}>${action.icon ? icon(action.icon) : ''}<span>${esc(action.label)}</span>${badge ? `<span class="badge">${esc(badge)}</span>` : ''}</button>`;
    }).join('');
  }

  const isPinned = id => api.navigationControls?.isPinned(id) || false;

  function channelLocation(id, route) {
    const item = rooms[id];
    const selected = route.room === id;
    const pending = unreadIn(item.ids);
    const count = pending.filter(mid => messages.get(mid).mention).length;
    return `<button type="button" class="hid-nav-row location channel-row${selected ? ' selected' : ''}${pending.length ? ' unread' : ''}" data-action="room" data-room="${id}" data-unread-count="${pending.length}" ${selected ? 'aria-current="page"' : ''}>${icon(item.kind === 'announcement' ? 'bell' : 'hash')}<span>${esc(item.title)}</span>${count ? `<span class="badge" aria-label="${count} new mention${count === 1 ? '' : 's'}">${count}</span>` : ''}</button>` +
      threads(id).filter(thread => permits(thread.id, 'listed')).map(thread => `<button type="button" class="hid-nav-row location thread-row${route.thread === thread.id ? ' selected' : ''}" data-action="thread" data-thread="${thread.id}" data-mode="solo" ${route.thread === thread.id ? 'aria-current="page"' : ''}>${icon('thread')}<span>${esc(thread.title)}</span></button>`).join('');
  }

  function dmLocation(room, route) {
    const selected = route.room === room.id;
    return `<button type="button" class="hid-nav-row location dm-row${selected ? ' selected' : ''}" data-action="room" data-room="${room.id}" ${selected ? 'aria-current="page"' : ''}><span class="dm-avatar">${dmAvatar(room)}${people[room.person]?.online ? '<i class="presence"></i>' : ''}</span><span>${esc(room.title)}</span>${isPinned(room.id) ? `<span class="dm-pin" aria-label="Pinned">${icon('pin')}</span>` : ''}</button>`;
  }

  function updateDraftMark(id) {
    const key = CSS.escape(id);
    for (const row of all(`.location[data-room="${key}"], .location[data-thread="${key}"]`, $('locations'))) showDraft(row);
  }

  function showDraft(row) {
    const id = row.dataset.thread || row.dataset.room;
    const draft = currentDraft(id);
    const pending = draft.text.trim() || composerExtras(id)?.has(id);
    const mark = row.querySelector('.draft-mark');
    if (!pending) {
      mark?.remove();
      return;
    }
    const label = mark || document.createElement('small');
    label.className = 'draft-mark';
    label.textContent = draft.edit ? 'Editing' : 'Draft';
    if (!mark) row.append(label);
  }

  function renderNav() {
    const selected = navServer();
    const route = current();
    const room = here();
    const personal = ['shop', 'nitro'].includes(route.destination) ? extension() : null;
    const mark = personal ? icon(personal.icon, 'title-mark') : servers[selected] ? serverArt(servers[selected], 'title-mark') : icon(selected === 'home' ? 'home' : selected === 'favorites' ? 'star' : extension()?.icon || 'home', 'title-mark');
    $('window-title').innerHTML = `${mark}<span>${esc(personal?.title || workspaceTitle())}</span>`;
    const unreadIds = visibleUnreads();
    $('servers').innerHTML = `<button id="home-button" class="rail-button home-button${selected === 'home' ? ' selected' : ''}" type="button" aria-label="Home" title="Home" ${selected === 'home' ? 'aria-current="true"' : ''} data-action="home">${icon('home')}</button>${extensionButtons('rail', 'rail', { serverId: selected, route, room, scope: 'top' })}<div class="rail-rule"></div>` + Object.entries(servers).map(([id, server]) => {
      const pending = unreadIds.filter(mid => rooms[messages.get(mid).room].server === id);
      const count = pending.filter(mid => messages.get(mid).mention).length;
      const description = pending.length ? `aria-description="${describeUnreads(pending.length)}, ${describeCount(count, 'unread mention')}"` : '';
      return `<button class="rail-button${selected === id ? ' selected' : ''}${pending.length ? ' unread' : ''}" type="button" data-action="server" data-server="${id}" data-unread-count="${pending.length}" aria-label="${esc(server.title)}" ${description} title="${esc(server.title)}" ${selected === id ? 'aria-current="true"' : ''}>${serverArt(server)}${count ? `<span class="badge" aria-hidden="true">${count}</span>` : ''}</button>`;
    }).join('') + extensionButtons('rail', 'rail', { serverId: selected, route, room });
    const context = { serverId: selected, route, room };
    const serverActions = extensionAction('server', context).length;
    $('sidebar-title').innerHTML = selected === 'home' ? 'Direct Messages' : servers[selected] ? (serverActions ? `<button data-action="server-menu" class="server-menu-trigger" aria-expanded="${serverMenuOpen}">${esc(workspaceTitle())}${icon('down')}</button>` : esc(workspaceTitle())) : esc(workspaceTitle());
    if (selected === 'home') {
      const dms = Object.values(rooms).filter(item => item.type === 'dm' && permits(item.id, 'listed'));
      dms.sort((a, b) => Number(isPinned(b.id)) - Number(isPinned(a.id)));
      $('locations').innerHTML = extensionButtons('home', 'row', context) + `<div class="location-group dm-group"><header><h3>Direct Messages</h3>${extensionButtons('home', 'icon', { ...context, scope: 'dm-header' })}</header>${dms.map(item => dmLocation(item, route)).join('')}</div>`;
    } else if (selected === 'favorites') {
      api.navigationControls?.renderSidebar({ route, root: $('locations') });
    } else if (servers[selected]) {
      const groups = serverGroups(selected);
      const pinned = groups.flatMap(([, ids]) => ids.filter(id => isPinned(id) && permits(id, 'listed')));
      const top = pinned.length ? `<section class="location-group pinned-channels"><h3>Pinned Channels</h3>${pinned.map(id => channelLocation(id, route)).join('')}</section>` : '';
      $('locations').innerHTML = (serverMenuOpen ? `<div class="server-menu">${extensionButtons('server', 'row', context)}</div>` : '') + extensionButtons('server', 'row', { ...context, scope: 'sidebar' }) + top + groups.map(([group, ids]) => {
        const key = `${selected}/${group}`;
        const hide = collapsed.has(key);
        const groupContext = { ...context, group };
        const special = [...extensions.values()].filter(ext => ext.channel?.server === selected && ext.channel.group === group);
        const rows = hide ? '' : ids.filter(id => !isPinned(id) && permits(id, 'listed')).map(id => channelLocation(id, route)).join('');
        const extraRows = hide ? '' : special.map(ext => `<button type="button" class="hid-nav-row location channel-row${route.destination === ext.id ? ' selected' : ''}" data-action="destination" data-destination="${esc(ext.id)}" ${route.destination === ext.id ? 'aria-current="page"' : ''}>${icon(ext.icon)}<span>${esc(ext.channel.label || ext.title)}</span></button>${ext.id === 'voice' ? '<div id="voice-roster"></div>' : ext.id === 'forum' ? '<div id="forum-posts"></div>' : ''}`).join('');
        return `<section class="location-group"><header><button class="group-toggle" type="button" data-action="group" data-key="${esc(key)}" aria-expanded="${!hide}">${icon('down')}<span>${esc(group)}</span></button>${extensionButtons('server', 'icon', groupContext)}</header>${rows}${extraRows}</section>`;
      }).join('');
    } else if (route.destination === 'discover') {
      const pages = [['apps', 'Apps', 'plus'], ['servers', 'Servers', 'compass'], ['quests', 'Quests', 'bookmark']];
      $('locations').innerHTML = `<div class="location-group">${pages.map(([tab, label, glyph]) => {
        const active = (route.params?.tab || 'servers') === tab;
        return `<button type="button" class="hid-nav-row location${active ? ' selected' : ''}" data-action="destination" data-destination="discover" data-tab="${tab}" ${active ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span></button>`;
      }).join('')}</div>`;
    } else {
      $('locations').innerHTML = '';
    }
    for (const row of all('.location[data-room], .location[data-thread]', $('locations'))) showDraft(row);
    api.voice?.sync?.();
    api.forum?.sync?.();
    $('history-back').disabled = historyIndex(-1) < 0;
    $('history-forward').disabled = historyIndex(1) < 0;
    const inboxButton = $('inbox-button');
    inboxButton.classList.toggle('has-unreads', unreadIds.length > 0);
    inboxButton.setAttribute('aria-description', describeUnreads(unreadIds.length));
    $('navigation-scrim').hidden = !navOpen;
    for (const toggle of all('[data-action="nav"]')) toggle.setAttribute('aria-expanded', String(navOpen));
    $('app').classList.toggle('nav-open', navOpen);
    api.communityAccess?.syncPreview?.(here()?.server || selected);
  }

  function richText(body) {
    return esc(body).replace(/(^|\s)@([\w]+)/g, (_, space, handle) => `${space}<span class="mention">@${handle}</span>`).replace(/(^|\s)#([\w-]+)/g, (text, space, id) => rooms[id]?.type === 'channel' ? `${space}<button type="button" class="text-link" data-action="room" data-room="${id}">#${id}</button>` : text);
  }

  function threadLink(thread) {
    const count = thread.ids.length;
    const latest = messages.get(thread.ids.at(-1));
    const summary = latest && (latest.text || latest.poll?.title || 'Attachment');
    return `<button id="open-${thread.id}" type="button" class="thread-link" data-action="thread" data-thread="${thread.id}" data-mode="split">
      <span class="thread-summary">
        <span class="thread-subject">${icon('thread')}<strong>${esc(thread.title)}</strong><small>${count} ${count === 1 ? 'reply' : 'replies'}</small></span>
        ${latest ? `<span class="thread-latest">${avatar(latest.user)}<b data-message-author="${latest.user}">${esc(people[latest.user].name)}</b><span>${esc(summary)}</span></span>` : ''}
      </span>${icon('left', 'icon next')}</button>`;
  }

  function linkedMessage(id, origin) {
    if (!visibleMessage(id)) return '';
    const msg = messages.get(id);
    return `<button type="button" id="link-${origin}" class="linked-message" data-action="jump" data-message="${msg.id}">
      ${msg.attachment ? artwork[msg.attachment] : ''}
      <span><strong>${esc(roomLabel(rooms[msg.room]))}</strong><time>${esc(msg.time)}</time>
      <span>${esc(msg.text)}</span></span>${icon('left', 'icon next')}</button>`;
  }

  function messageHTML(msg, compact = false, source = false) {
    const person = people[msg.user];
    const thread = permits(msg.thread, 'view') ? rooms[msg.thread] : undefined;
    const key = source ? `source-${msg.id}` : msg.id;
    const quote = visibleMessage(msg.reply) ? messages.get(msg.reply) : undefined;
    const selected = !source && current().target === msg.id;
    const reacted = reactions.get(msg.id);
    return `<article id="${key}" class="message${compact ? ' compact-message' : ''}${selected ? ' jumped' : ''}${msg.mention ? ' tagged' : ''}" data-message="${msg.id}" tabindex="-1">
      ${quote ? `<button class="reply-reference" type="button" data-action="jump" data-message="${quote.id}"><span data-message-author="${quote.user}">${esc(people[quote.user].name)}</span> ${esc(quote.text)}</button>` : ''}
      ${!compact ? `<div class="message-avatar">${avatar(msg.user)}</div>` : ''}
      <div class="message-content">${compact ? `<span class="sr-only" data-message-author="${msg.user}">${esc(person.name)}</span>` : `<header><strong data-message-author="${msg.user}">${esc(person.name)}</strong><time>${esc(msg.time)}</time>${pins.has(msg.id) ? `<span class="meta-indicator" title="Pinned">${icon('pin')}</span>` : ''}</header>`}
      <p class="message-text">${richText(msg.text)}${msg.edited ? '<small class="edited"> (edited)</small>' : ''}</p>
      ${msg.linkedMessage ? linkedMessage(msg.linkedMessage, key) : ''}
      ${msg.attachment ? `<button type="button" class="attachment" data-action="attachment" data-attachment="${esc(msg.attachment)}" aria-label="Open registration proof">${artwork[msg.attachment]}</button>` : ''}
      ${msg.attachments?.length || msg.poll ? `<div class="message-extra" data-message-extra="${msg.id}"></div>` : ''}
      ${thread && !source ? threadLink(thread) : ''}
      ${reacted ? `<button type="button" class="reaction" data-action="reaction" data-message="${msg.id}" aria-label="Remove your thumbs-up reaction" aria-pressed="true">👍 1</button>` : ''}</div>
      ${source ? '' : `<div class="message-actions">${clickable('More message actions', 'more', 'message-menu', `id="menu-${key}" data-message="${msg.id}" aria-haspopup="menu"`)}</div>`}
    </article>`;
  }

  function timeline(id) {
    const room = rooms[id];
    let prior;
    let foundUnread = false;
    const start = room.type === 'thread'
      ? `<div class="thread-starter-label">Thread started from</div>${messageHTML(messages.get(room.source), false, true)}<div class="thread-divider"><span>Replies</span></div>`
      : room.type === 'dm' ? `<div class="dm-intro">${dmAvatar(room)}<strong>${esc(room.title)}</strong>${room.kind === 'group' ? `<p>This is the beginning of your group conversation.</p>` : `<div>@${esc(people[room.person].handle)}</div><p>This is the beginning of your direct message history with <b>${esc(room.title)}</b>.</p>`}</div>` : '';
    return `<div class="timeline" data-timeline="${id}" role="region" aria-label="${esc(roomLabel(room))} messages" tabindex="0"><div class="log">${start}${byRoom(id).map(msg => {
      const date = msg.day !== prior?.day;
      const boundary = !foundUnread && unreads.has(msg.id);
      foundUnread ||= boundary;
      const packed = !date && !boundary && msg.user === prior?.user && !msg.reply;
      prior = msg;
      return `${date && room.type !== 'thread' ? `<div class="date-divider"><span>${esc(msg.day)}</span></div>` : ''}${boundary ? '<div class="unread-divider"><span>NEW</span></div>' : ''}${messageHTML(msg, packed)}`;
    }).join('') || (room.type === 'channel' ? `<div class="channel-intro">${icon('hash')}<strong>Welcome to ${esc(roomLabel(room))}!</strong><p>This is the start of the channel.</p></div>` : '')}</div></div>`;
  }

  function composer(id) {
    const room = rooms[id];
    if (!permits(id, 'post')) {
      const timeout = window.ChannelChat?.moderation?.canPost(id, activeActor(room)) === false;
      return `<div class="compose compose-read-only">${esc(timeout ? 'You are timed out and cannot send messages in this server.' : roomAccess(id)?.reason || (room.parent && roomAccess(room.parent)?.reason) || 'You do not have permission to send messages here.')}</div>`;
    }
    const draft = currentDraft(id);
    const context = messages.get(draft.reply || draft.edit);
    const label = `Message ${roomLabel(room)}`;
    const extras = composerExtras(id);
    const trigger = !draft.edit && extras ? `<button type="button" class="icon-button compose-more" aria-label="Add to message" title="Add to message" aria-haspopup="menu">${icon('plus')}</button>` : '';
    return `<form class="compose" data-compose="${id}">${context ? `<div class="compose-context"><span>${draft.edit ? 'Editing message' : `Replying to ${esc(people[context.user].name)}`}</span>${clickable('Cancel', 'close', 'cancel-compose', `data-room="${id}"`)}</div>` : ''}<div class="compose-row">${trigger}<textarea id="compose-${id}" rows="1" aria-label="${esc(label)}" placeholder="${esc(label)}" data-draft="${id}">${esc(draft.text)}</textarea><button type="submit" class="icon-button send" aria-label="${esc(`Send to ${roomLabel(room)}`)}" title="${esc(`Send to ${roomLabel(room)}`)}" ${draft.text.trim() || (!draft.edit && extras?.has(id)) ? '' : 'disabled'}>${icon('send')}</button></div></form>`;
  }

  function conversation(id) {
    const room = rooms[id];
    const hasThreads = threads(id).length > 0;
    const route = current();
    return `<section class="conversation primary" aria-labelledby="${id}-heading"><header class="bar room-bar">
      ${clickable('Conversations', 'left', 'nav', `id="nav-toggle" aria-expanded="${navOpen}" aria-controls="locations"`)}
      ${room.type === 'dm' ? dmAvatar(room, 'header-avatar') : icon('hash', 'icon channel-icon')}
      <h1 tabindex="-1" id="${id}-heading">${esc(room.title)}</h1><p class="topic">${esc(room.type === 'channel' ? room.topic : '')}</p>
      <div class="room-tools">${hasThreads ? clickable('Threads', 'thread', 'threads', 'id="threads-button"') : ''}${pinsFor(id).length ? clickable('Pinned Messages', 'bookmark', 'pins', 'id="pins-button"') : ''}${room.type === 'channel' && api.membership ? clickable(membersOpen ? 'Hide Member List' : 'Show Member List', 'members', 'members', `aria-pressed="${membersOpen}" id="member-toggle"`) : ''}${extensionButtons('titlebar', 'icon', { serverId: room.server, room, route })}</div></header>
      ${room.type === 'dm' && api.voice?.mountDirect ? '<div id="dm-call"></div>' : ''}
      <div class="room-body"><div class="timeline-column">${timeline(id)}${composer(id)}</div><aside id="members-panel" class="members-panel" aria-label="Members" ${!membersOpen || room.type !== 'channel' ? 'hidden' : ''}></aside></div>
      <div class="room-overlay" id="room-overlay" hidden></div></section>`;
  }

  function threadPane(id) {
    const room = rooms[id];
    const parent = rooms[room.parent];
    return `<section class="conversation thread-pane" aria-labelledby="${id}-heading"><header class="bar thread-bar">
      ${icon('thread', 'icon channel-icon')}<div class="thread-heading"><h2 tabindex="-1" id="${id}-heading">${esc(room.title)}</h2><span>#${esc(parent.title)}</span></div>
      <div class="room-tools thread-tools"></div>${clickable('Close Thread', 'close', 'close-thread', 'id="close-thread"')}</header><div class="room-body thread-body"><div class="timeline-column">${timeline(id)}${composer(id)}</div></div></section>`;
  }

  function renderWorkspace() {
    const route = current();
    const extra = extension();
    const root = $('workspace');
    root.className = `workspace${route.thread ? ` with-thread ${route.mode || 'split'}` : ''}${extra ? ` destination destination-${extra.id}` : ''}`;
    root.innerHTML = '';
    if (extra) {
      extra.render(root, route);
      const actions = root.querySelector('[data-chat-actions="titlebar"]');
      if (actions) actions.innerHTML = extensionButtons('titlebar', 'icon', { route, room: here(), serverId: navServer() });
      root.querySelector('h1, [role="heading"]')?.setAttribute('tabindex', '-1');
      return;
    }
    root.innerHTML = conversation(route.room) + (route.thread ? threadPane(route.thread) : '');
    const memberPanel = $('members-panel');
    if (!memberPanel.hidden) api.membership?.mount?.({ room: here(), server: servers[here().server], root: memberPanel });
    const call = $('dm-call');
    if (call) api.voice.mountDirect(here(), call);
    mountSearch();
    const extras = window.ChannelChatComposer;
    for (const slot of all('[data-message-extra]', root)) {
      const extraContent = extras?.render(messages.get(slot.dataset.messageExtra));
      if (extraContent) slot.append(extraContent);
    }
    for (const form of all('[data-compose]', root)) {
      const input = form.querySelector('textarea');
      const trigger = form.querySelector('.compose-more');
      if (trigger) extras.mount({ form, trigger, input, roomId: form.dataset.compose, onFilesChange: updateDraftMark });
      sizeInput(input);
    }
  }

  function mountSearch() {
    const route = current();
    if (!here()) return;
    const pane = route.thread && (route.mode === 'solo' || media.matches) ? '.thread-pane' : '.primary';
    const root = $('workspace').querySelector(pane);
    if (root) api.peopleSearch?.mount?.({ route, toolbar: root.querySelector('.room-tools'), body: root.querySelector('.room-body'), members: root.querySelector('.members-panel') });
  }

  function resizeAnchors(entry) {
    for (const log of all('[data-timeline]')) {
      const previous = entry.scroll[log.dataset.timeline];
      if (previous === undefined || previous.bottom) log.scrollTop = log.scrollHeight;
      else if (previous.id) {
        const item = $(previous.id);
        log.scrollTop = item && log.contains(item) ? log.scrollTop + item.getBoundingClientRect().top - log.getBoundingClientRect().top - previous.y : previous.top;
      } else log.scrollTop = previous.top;
    }
  }

  function capture() {
    const entry = history[position];
    const root = $('workspace');
    const scroll = { ...entry.scroll };
    for (const log of all('[data-timeline]', root)) {
      if (!log.getClientRects().length) continue;
      const top = log.getBoundingClientRect().top;
      const item = all('article', log).find(node => node.getBoundingClientRect().bottom > top);
      scroll[log.dataset.timeline] = { top: log.scrollTop, bottom: log.scrollHeight - log.clientHeight - log.scrollTop < 4, id: item?.id, y: item ? item.getBoundingClientRect().top - top : 0 };
    }
    entry.scroll = scroll;
    if (!entry.focus) entry.focus = routeFocus();
    entry.extra = extension()?.capture?.(root);
    return entry;
  }

  function routeFocus() {
    const route = current();
    return route.thread ? `compose-${route.thread}` : activeHeading()?.id || '';
  }

  function focusId(id, otherwise = activeHeading()) {
    const wanted = $(id);
    const element = wanted?.getClientRects().length ? wanted : otherwise;
    if (!element?.getClientRects().length) return;
    element.focus({ preventScroll: true });
    if (element.dataset.draft) {
      const draft = currentDraft(element.dataset.draft);
      element.setSelectionRange(draft.start, draft.end);
    }
  }

  function render({ restore = false, initial = false } = {}) {
    const entry = history[position];
    renderNav();
    renderWorkspace();
    resizeAnchors(entry);
    extension()?.restore?.($('workspace'), entry.extra);
    const target = $(entry.route.target);
    if (!restore && target) target.scrollIntoView({ block: 'center' });
    if (!restore && entry.route.thread && entry.route.mode !== 'solo' && !media.matches) $(`open-${entry.route.thread}`)?.scrollIntoView({ block: 'nearest' });
    if (!initial) focusId((restore && entry.focus) || target?.id || routeFocus());
  }

  function sameRoute(a, b) {
    const aParams = a.params || {};
    const bParams = b.params || {};
    return a.room === b.room && a.thread === b.thread && a.mode === b.mode && a.target === b.target && a.destination === b.destination && a.favorites === b.favorites
      && Object.keys(aParams).length === Object.keys(bParams).length && Object.keys(aParams).every(key => aParams[key] === bParams[key]);
  }

  function routeAllowed(route) {
    if (!route.destination) return permits(route.room, 'view') && (!route.thread || permits(route.thread, 'view'));
    const destination = extensions.get(route.destination);
    const server = route.params?.serverId || destination?.channel?.server;
    return Boolean(destination) && (!server || !window.ChannelChat?.moderation?.isKicked(server, activeActor({ server })));
  }

  function historyIndex(step) {
    for (let index = position + step; history[index]; index += step) if (routeAllowed(history[index].route)) return index;
    return -1;
  }

  function navigate(route) {
    if (!routeAllowed(route)) return;
    if (route.destination === 'discover' && !route.params?.tab) route = { ...route, params: { ...route.params, tab: 'servers' } };
    if (!route.destination) {
      const scope = rooms[route.room].server || 'home';
      lastRooms[scope] = route.room;
    }
    const wasNav = navOpen;
    navOpen = false;
    serverMenuOpen = false;
    setInbox(false, false);
    closeMenu(false);
    if (sameRoute(route, current())) {
      if (wasNav) { renderNav(); focusId(routeFocus()); }
      return;
    }
    const previous = capture();
    overlay = null;
    const entry = { route, scroll: {}, focus: '' };
    if (previous.route.room === route.room && !route.target) entry.scroll = { ...previous.scroll };
    history.splice(position + 1, Infinity, entry);
    position++;
    render();
  }

  function traverse(step) {
    const next = historyIndex(step);
    if (next < 0) return;
    capture();
    overlay = null;
    serverMenuOpen = navOpen = false;
    setInbox(false, false);
    closeMenu(false);
    position = next;
    render({ restore: true });
  }

  function dismissThread() {
    const route = current();
    const prior = history[position - 1];
    if (prior?.route.room === route.room && !prior.route.thread) traverse(-1);
    else navigate({ room: route.room, favorites: route.favorites });
    focusId(`open-${route.thread}`);
  }

  function jump(id) {
    const msg = messages.get(id);
    if (!visibleMessage(id)) return;
    closeMenu(false);
    setInbox(false, false);
    const room = rooms[msg.room];
    navigate(room.type === 'thread' ? { room: room.parent, thread: room.id, mode: 'split', target: id } : { room: room.id, target: id });
    const target = $(id);
    target?.scrollIntoView({ block: 'center' });
    focusId(id);
  }

  function openThread(id, mode) {
    const thread = rooms[id];
    if (thread) navigate({ room: thread.parent, thread: id, mode, favorites: current().favorites });
  }

  function openServer(id) {
    const room = [lastRooms[id], servers[id]?.entry, ...(servers[id]?.groups.flatMap(([, ids]) => ids) || [])].find(candidate => permits(candidate, 'view'));
    if (room) navigate({ room });
  }

  function sizeInput(input) {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 132)}px`;
  }
  document.addEventListener('channelchat:navigation-resize', () => all('textarea[data-draft]').forEach(sizeInput));


  function rememberInput(input) {
    const id = input.dataset.draft;
    const draft = currentDraft(id);
    drafts.set(draftKey(id), { ...draft, text: input.value, start: input.selectionStart, end: input.selectionEnd });
    if (Boolean(input.value.trim()) !== Boolean(draft.text.trim())) updateDraftMark(id);
    input.form.querySelector('.send').disabled = !input.value.trim() && (draft.edit || !composerExtras(id)?.has(id));
    sizeInput(input);
  }

  function writeMessage(room, user, text, details = {}) {
    const stamp = new Date();
    const id = `local-message-${++sequence}`;
    const message = { id, room: room.id, user, text, time: stamp.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), day: stamp.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), ...details };
    messages.set(id, message);
    room.ids.push(id);
    return message;
  }

  function activeActor(room) {
    const server = room.server || (room.parent && rooms[room.parent].server);
    return server === 'lantern' ? api.communityAccess?.activeActor?.(server) ?? 'jules' : 'jules';
  }

  function postMessage(id, text, details) {
    const room = rooms[id];
    const message = writeMessage(room, activeActor(room), text, details);
    document.dispatchEvent(new CustomEvent('channelchat:send', { detail: { room, message } }));
    return message;
  }

  function alterRoom(id, { bottom = false, focus } = {}) {
    const entry = capture();
    const restoreFocus = focus ?? ($('workspace').contains(document.activeElement) ? entry.focus : '');
    if (bottom) entry.scroll[id] = { bottom: true };
    renderNav();
    renderWorkspace();
    resizeAnchors(entry);
    if (restoreFocus) focusId(restoreFocus);
    if (!$('inbox').hidden) renderInbox();
  }

  function send(form) {
    const id = form.dataset.compose;
    if (!permits(id, 'post')) return;
    const input = form.querySelector('textarea');
    const text = input.value.trim();
    const draft = currentDraft(id);
    const extras = composerExtras(id);
    if (!text && (draft.edit || !extras?.has(id))) return;
    if (draft.edit) {
      const message = messages.get(draft.edit);
      if (message.user !== activeActor(rooms[id])) return;
      Object.assign(message, { text, edited: true });
    }
    else postMessage(id, text, { ...extras?.take(id), ...(draft.reply ? { reply: draft.reply } : {}) });
    drafts.delete(draftKey(id));
    alterRoom(id, { bottom: !draft.edit, focus: `compose-${id}` });
    notify(draft.edit ? 'Message edited' : `Message sent to ${roomLabel(rooms[id])}`);
  }

  function setInbox(open, focus = true) {
    const panel = $('inbox');
    if (!open && panel.hidden) return;
    panel.hidden = !open;
    $('inbox-button').setAttribute('aria-expanded', String(open));
    if (open) {
      renderInbox();
      if (focus) $('inbox-tabs').querySelector('[aria-selected="true"]').focus();
    } else if (focus) $('inbox-button').focus();
  }

  function roomPath(room) {
    if (room.type === 'thread') return `${roomPath(rooms[room.parent])} › ${room.title}`;
    return room.server ? `${servers[room.server].title} › #${room.title}` : `Direct Messages › ${room.title}`;
  }

  function inboxIds() {
    if (inboxTab === 'For You') return [...mentions].filter(id => unreads.has(id) && visibleMessage(id));
    if (inboxTab === 'Mentions') return [...mentions].filter(visibleMessage);
    if (inboxTab === 'Bookmarks') return [...new Set([...reminders.keys(), ...bookmarks])].filter(visibleMessage).reverse();
    return visibleUnreads();
  }

  function renderInbox() {
    const ids = inboxIds();
    const tabId = label => `inbox-tab-${label.toLowerCase().replace(' ', '-')}`;
    const unreadCount = inboxTab === 'Unreads' ? ids.length : visibleUnreads().length;
    $('inbox-tabs').innerHTML = tabs.map(label => {
      const isUnreads = label === 'Unreads';
      return `<button id="${tabId(label)}" class="inbox-tab" type="button" role="tab" aria-label="${label}" ${isUnreads ? `aria-description="${describeUnreads(unreadCount)}"` : ''} aria-selected="${label === inboxTab}" aria-controls="inbox-items" tabindex="${label === inboxTab ? '0' : '-1'}" data-action="inbox-tab" data-tab="${label}">${label}${isUnreads && unreadCount ? `<span aria-hidden="true">${unreadCount}</span>` : ''}</button>`;
    }).join('');
    const panel = $('inbox-items');
    panel.setAttribute('aria-labelledby', tabId(inboxTab));
    const booked = inboxTab === 'Bookmarks';
    const empty = { 'For You': ['You’re caught up', 'New mentions that need your attention will appear here.'], Unreads: ['No unread messages', 'You’re caught up across your conversations.'], Mentions: ['No mentions', 'Messages that mention you appear here.'], Bookmarks: ['No bookmarks or reminders', 'Use a message’s menu to save it privately or set a reminder.'] }[inboxTab];
    panel.innerHTML = ids.length ? ids.map(id => {
      const msg = messages.get(id);
      const room = rooms[msg.room];
      const serverId = room.server || (room.type === 'thread' ? rooms[room.parent].server : null);
      const reminder = reminders.get(id);
      const preview = msg.text || msg.poll?.title || (msg.attachments?.length ? 'Attachment' : '');
      return `<section class="inbox-item" data-inbox-message="${id}"><header>${serverArt(servers[serverId], 'inbox-source-icon')}<strong title="${esc(roomPath(room))}">${esc(roomPath(room))}</strong><div class="inbox-tools"><button type="button" class="jump-button" data-action="jump" data-message="${id}">Jump</button>${inboxTab === 'Mentions' ? clickable('Dismiss mention', 'close', 'dismiss-mention', `data-message="${id}"`) : ''}${!booked && unreads.has(id) ? clickable('Mark as read', 'check', 'read', `data-message="${id}"`) : ''}${booked && bookmarks.has(id) ? clickable('Remove Bookmark', 'bookmark', 'bookmark', `data-message="${id}"`) : ''}${booked && reminder ? clickable('Remove Reminder', 'close', 'remove-reminder', `data-message="${id}"`) : ''}</div></header>
        <div class="inbox-preview">${avatar(msg.user)}<div><strong data-message-author="${msg.user}">${esc(people[msg.user].name)}</strong><time>${esc(msg.time)}</time><p>${richText(preview)}</p>${booked && reminder ? `<small>${Date.now() >= reminder ? 'Reminder due' : `Reminder · ${esc(new Date(reminder).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))}`}</small>` : ''}</div></div></section>`;
    }).join('') : `<div class="inbox-empty">${icon(booked ? 'bookmark' : inboxTab === 'Mentions' ? 'at' : 'inbox')}<strong>${empty[0]}</strong><p>${empty[1]}</p></div>`;
  }

  const pinsFor = id => rooms[id].ids.filter(mid => pins.has(mid));

  function showOverlay(kind, opener) {
    const panel = $('room-overlay');
    if (!panel) return;
    if (kind === overlay) { hideOverlay(true); return; }
    overlay = kind;
    panel.hidden = false;
    panel.dataset.opener = opener.id;
    if (kind === 'threads') panel.innerHTML = `<header><strong>Threads</strong></header>${threads(current().room).map(room => `<button type="button" class="overlay-row" data-action="thread" data-mode="split" data-thread="${room.id}">${icon('thread')}<span>${esc(room.title)}</span><small>${room.ids.length} replies</small></button>`).join('')}`;
    else panel.innerHTML = `<header><strong>Pinned Messages</strong></header>${pinsFor(current().room).map(id => `<button type="button" class="overlay-row" data-action="jump" data-message="${id}">${icon('bookmark')}<span>${esc(messages.get(id).text)}</span></button>`).join('')}`;
    panel.querySelector('button')?.focus();
  }

  function hideOverlay(focus = false) {
    const panel = $('room-overlay');
    overlay = null;
    if (panel) { panel.hidden = true; if (focus) focusId(panel.dataset.opener); }
  }

  function closeMenu(focus) {
    if (!menu) return;
    const id = menu;
    $('message-menu').hidden = true;
    menu = null;
    if (focus) focusId(`menu-${id}`);
  }

  function openMenu(id, point) {
    if (menu === id && !point) { closeMenu(true); return; }
    const button = $(`menu-${id}`);
    const msg = messages.get(id);
    const room = rooms[msg.room];
    const el = $('message-menu');
    menu = id;
    const canPost = permits(room.id, 'post');
    const options = [
      ['reply', 'Reply', 'arrow-back'], ['reaction', reactions.has(id) ? 'Remove Reaction' : 'Add 👍 Reaction', 'plus'],
      ...(room.type === 'channel' && !msg.thread ? [['new-thread', 'Create Thread', 'thread']] : []),
      ['bookmark', bookmarks.has(id) ? 'Remove Bookmark' : 'Bookmark', 'bookmark'],
      [reminders.has(id) ? 'remove-reminder' : 'reminder', reminders.has(id) ? 'Remove Reminder' : 'Remind Me in 15 Minutes', 'bell'],
      ['pin', pins.has(id) ? 'Unpin Message' : 'Pin Message', 'bookmark'],
      [unreads.has(id) ? 'read' : 'unread', unreads.has(id) ? 'Mark as Read' : 'Mark Unread', 'check'],
      ...(api.moderation?.canReport(msg) ? [['refer', 'Refer to server moderators', 'flag']] : []),
      ...(msg.user === activeActor(room) ? [['edit', 'Edit Message', 'more'], ['delete', 'Delete Message', 'close']] : [])
    ].filter(([action]) => canPost || !sharedMessageAction(action));
    el.innerHTML = options.map(([action, label, glyph]) => `<button type="button" role="menuitem" data-action="${action}" data-message="${id}"><span>${label}</span>${icon(glyph)}</button>`).join('');
    el.hidden = false;
    const anchor = button.getBoundingClientRect();
    const x = point ? point.x : anchor.right - el.offsetWidth;
    const y = point ? point.y : anchor.bottom + 4;
    el.style.left = `${Math.max(8, Math.min(x, innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${Math.max(8, Math.min(y, innerHeight - el.offsetHeight - 8))}px`;
    el.firstElementChild.focus();
  }

  function showDialog(title, body, onSubmit) {
    const dialog = document.createElement('dialog');
    const focused = document.activeElement;
    dialog.className = 'app-dialog';
    dialog.innerHTML = `<form method="dialog"><header><h2>${title}</h2><button type="submit" value="cancel" formnovalidate class="icon-button" aria-label="Close">${icon('close')}</button></header>${body}</form>`;
    $('app').append(dialog);
    let submitted;
    dialog.addEventListener('submit', e => {
      if (e.submitter?.value !== 'cancel') submitted = new FormData(e.target);
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (focused?.isConnected) focused.focus();
      if (submitted && onSubmit) onSubmit(submitted);
    }, { once: true });
    dialog.showModal();
  }

  const sharedMessageAction = action => ['reply', 'reaction', 'new-thread', 'pin', 'edit', 'delete'].includes(action);

  function messageAction(action, id, fromInbox) {
    const msg = messages.get(id);
    if (!visibleMessage(id) || (sharedMessageAction(action) && !permits(msg.room, 'post'))) return;
    if ((action === 'edit' || action === 'delete') && msg.user !== activeActor(rooms[msg.room])) return;
    const room = rooms[msg.room];
    closeMenu(!fromInbox);
    if (action === 'refer') { api.moderation?.openReport(id, $(`menu-${id}`)); return; }
    if (action === 'jump') { jump(id); return; }
    if (action === 'read' || action === 'unread') { unreads[action === 'read' ? 'delete' : 'add'](id); }
    if (action === 'dismiss-mention') mentions.delete(id);
    if (action === 'bookmark') {
      if (bookmarks.delete(id)) notify('Bookmark removed');
      else { bookmarks.add(id); notify('Bookmarked. Only you can see this in Inbox.'); }
    }
    if (action === 'reminder') {
      const due = Date.now() + 15 * 60000;
      reminders.set(id, due);
      notify('Reminder set for 15 minutes from now');
      setTimeout(() => {
        if (reminders.get(id) !== due || !visibleMessage(id)) return;
        $('reminder-nudge').innerHTML = `<strong>Message reminder</strong><span>${esc(roomPath(room))}</span><button type="button" data-action="reminder-inbox">Show in Inbox</button>${clickable('Dismiss reminder notification', 'close', 'dismiss-reminder-nudge')}`;
        $('reminder-nudge').hidden = false;
        notify('A message reminder is due');
        if (!$('inbox').hidden && inboxTab === 'Bookmarks') renderInbox();
      }, due - Date.now());
    }
    if (action === 'remove-reminder') reminders.delete(id);
    if (action === 'pin') { if (!pins.delete(id)) pins.add(id); }
    if (action === 'reaction') { if (!reactions.delete(id)) reactions.set(id, true); }
    if (action === 'reply' || action === 'edit') {
      const draft = currentDraft(room.id);
      const text = action === 'edit' ? msg.text : draft.text;
      drafts.set(draftKey(room.id), { text, start: text.length, end: text.length, [action]: id, before: draft });
      alterRoom(room.id, { focus: `compose-${room.id}` });
      return;
    }
    if (action === 'new-thread') {
      showDialog('Create Thread', '<label>Thread name<input name="title" required maxlength="80" placeholder="New thread name" autofocus></label><footer><button value="cancel" formnovalidate>Cancel</button><button class="primary-action" value="create">Create Thread</button></footer>', data => {
        const title = data.get('title').trim();
        if (!title) return;
        const thread = `thread-${++sequence}`;
        rooms[thread] = { id: thread, title, parent: room.id, source: msg.id, type: 'thread', ids: [] };
        msg.thread = thread;
        openThread(thread, 'split');
      });
      return;
    }
    if (action === 'delete') {
      showDialog('Delete Message', '<p>Delete this message from the conversation?</p><footer><button value="cancel">Cancel</button><button class="danger-action" value="delete">Delete Message</button></footer>', () => {
        if (msg.thread) { notify('A thread still refers to this message.'); return; }
        room.ids.splice(room.ids.indexOf(id), 1);
        for (const store of [messages, unreads, mentions, bookmarks, reminders, pins, reactions]) store.delete(id);
        alterRoom(room.id, { focus: `compose-${room.id}` });
      });
      return;
    }
    if (fromInbox && action === 'read' && (current().room === room.id || current().thread === room.id)) {
      alterRoom(room.id, { focus: '' });
    } else if (fromInbox || action === 'bookmark' || action === 'reminder' || action === 'remove-reminder') {
      renderNav();
      if (!$('inbox').hidden) renderInbox();
    } else alterRoom(room.id, { focus: `menu-${id}` });
    if (fromInbox && !$('inbox').hidden) $('inbox-tabs').querySelector('[aria-selected="true"]').focus();
  }

  function updateTabs(tab) {
    inboxTab = tab;
    renderInbox();
    $('inbox-items').scrollTop = 0;
    $('inbox-tabs').querySelector('[aria-selected="true"]').focus();
  }

  document.addEventListener('focusin', e => {
    if (e.target.id && !e.target.matches('[data-action="nav"]') && $('workspace').contains(e.target)) history[position].focus = e.target.id;
  });

  document.addEventListener('click', e => {
    if (e.defaultPrevented) return;
    const button = e.target.closest('[data-action]');
    if (menu && !$('message-menu').contains(e.target) && button?.dataset.action !== 'message-menu') closeMenu(false);
    if (!$('inbox').hidden && !$('inbox').contains(e.target) && !$('inbox-button').contains(e.target)) setInbox(false, false);
    if (overlay && !$('room-overlay')?.contains(e.target) && !['threads', 'pins'].includes(button?.dataset.action)) hideOverlay();
    if (!button) return;
    const data = button.dataset;
    switch (data.action) {
      case 'back': traverse(-1); break;
      case 'forward': traverse(1); break;
      case 'home': navigate({ room: lastRooms.home }); break;
      case 'server': openServer(data.server); break;
      case 'room': navigate({ room: data.room }); break;
      case 'thread': openThread(data.thread, data.mode); break;
      case 'close-thread': dismissThread(); break;
      case 'nav':
        if (!navOpen) capture();
        navOpen = !navOpen;
        renderNav();
        if (navOpen) ($('locations').querySelector('[aria-current]') || $('locations').querySelector('button') || $('home-button')).focus();
        else focusId(history[position].focus || routeFocus());
        break;
      case 'dismiss-nav': navOpen = false; renderNav(); focusId(history[position].focus || routeFocus()); break;
      case 'inbox': setInbox($('inbox').hidden); break;
      case 'inbox-close': setInbox(false); break;
      case 'reminder-inbox': $('reminder-nudge').hidden = true; inboxTab = 'Bookmarks'; setInbox(true); break;
      case 'dismiss-reminder-nudge': $('reminder-nudge').hidden = true; break;
      case 'inbox-tab': updateTabs(data.tab); break;
      case 'message-menu': openMenu(data.message); break;
      case 'threads': case 'pins': showOverlay(data.action, button); break;
      case 'members': membersOpen = !membersOpen; alterRoom(current().room, { focus: 'member-toggle' }); break;
      case 'group': collapsed.has(data.key) ? collapsed.delete(data.key) : collapsed.add(data.key); renderNav(); all('[data-key]').find(el => el.dataset.key === data.key)?.focus(); break;
      case 'server-menu': serverMenuOpen = !serverMenuOpen; renderNav(); $('sidebar-title').querySelector('button')?.focus(); break;
      case 'destination':
        if (data.destination === 'voice') api.voice?.join?.();
        if (data.destination === 'stage') api.voice?.joinStage?.();
        navigate({ destination: data.destination, ...(data.tab ? { params: { tab: data.tab } } : {}) }); break;
      case 'extension': extensions.get(data.extension).actions[Number(data.index)].open({ serverId: navServer(), group: data.group, room: here(), route: current(), anchor: button }); break;
      case 'attachment': showDialog('Registration proof', artwork[data.attachment]); break;
      case 'cancel-compose': {
        const draft = currentDraft(data.room);
        if (draft.before) drafts.set(draftKey(data.room), draft.edit ? draft.before : { text: draft.text, start: draft.start, end: draft.end });
        alterRoom(data.room, { focus: `compose-${data.room}` }); break;
      }
      default: if (data.message) messageAction(data.action, data.message, $('inbox').contains(button));
    }
  });

  document.addEventListener('contextmenu', e => {
    const item = e.target.closest('.message');
    if (!item || !item.querySelector('.message-actions')) return;
    e.preventDefault();
    openMenu(item.dataset.message, { x: e.clientX, y: e.clientY });
  });

  document.addEventListener('input', e => { if (e.target.matches('[data-draft]')) rememberInput(e.target); });
  document.addEventListener('selectionchange', () => {
    const input = document.activeElement;
    if (input?.dataset.draft) {
      const draft = currentDraft(input.dataset.draft);
      drafts.set(draftKey(input.dataset.draft), { ...draft, start: input.selectionStart, end: input.selectionEnd });
    }
  });
  document.addEventListener('submit', e => {
    if (e.target.dataset.compose) { e.preventDefault(); send(e.target); }
  });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.target.closest('dialog')) return;
    if (e.key === 'Enter' && e.target.dataset.draft && !e.shiftKey && !e.isComposing) {
      e.preventDefault(); send(e.target.form); return;
    }
    if (e.key === 'Escape') {
      if (menu) closeMenu(true);
      else if (!$('inbox').hidden) setInbox(false);
      else if (overlay) hideOverlay(true);
      else if (navOpen) { navOpen = false; renderNav(); focusId(routeFocus()); }
      else if (current().thread) dismissThread();
      else return;
      e.preventDefault();
    }
    if (e.target.getAttribute('role') === 'tab' && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) && $('inbox-tabs').contains(e.target)) {
      const index = tabs.indexOf(inboxTab);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      e.preventDefault(); updateTabs(tabs[next]);
    }
    if (menu && e.target.getAttribute('role') === 'menuitem' && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      const items = all('[role="menuitem"]', $('message-menu'));
      const index = items.indexOf(e.target);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      e.preventDefault(); items[next].focus();
    }
  });

  media.addEventListener('change', () => {
    navOpen = false;
    renderNav();
    mountSearch();
    if ($('workspace').contains(document.activeElement) && !document.activeElement.getClientRects().length) focusId(routeFocus());
  });

  function newChannel(server, title, topic, kind, id = rooms[title] ? `room-${++sequence}` : title) {
    return (rooms[id] = { id, title, server, topic: topic || '', type: 'channel', kind, ids: [] });
  }

  function ensureDM(person) {
    const id = `dm-${person}`;
    return rooms[id] ||= { id, title: people[person].name, person, type: 'dm', ids: [] };
  }

  const api = window.ChannelChat = {
    people, servers, icon, avatar, current, navigate, jump, openServer,
    room: id => permits(id, 'view') ? rooms[id] : undefined,
    actorForServer: id => activeActor({ server: id }),
    serverForRoom: id => rooms[id]?.server || rooms[rooms[id]?.parent]?.server,
    message: id => visibleMessage(id) ? messages.get(id) : undefined,
    rooms: () => Object.values(rooms).filter(room => permits(room.id, 'listed')),
    messages: byRoom,
    canPost: id => permits(id, 'post'),
    postPoll(id, poll) {
      if (!permits(id, 'post')) return;
      const message = postMessage(id, '', { poll });
      alterRoom(id, { bottom: true, focus: `compose-${id}` });
      notify(`Poll posted to ${roomLabel(rooms[id])}`);
      return message;
    },
    register(ext) { extensions.set(ext.id, ext); renderNav(); },
    refreshNavigation: renderNav,
    refresh() {
      if (!routeAllowed(current())) {
        const server = here()?.server;
        const channel = servers[server]?.groups.flatMap(([, ids]) => ids).find(id => permits(id, 'view'));
        navigate({ room: channel || lastRooms.home });
        return;
      }
      if (extension()) render({ restore: true });
      else alterRoom(current().room);
    },
    openDM(person) {
      if (!people[person]) return;
      navigate({ room: ensureDM(person).id });
    },
    createGroupDM(memberIds) {
      const invitees = [...new Set(memberIds)].filter(id => id !== 'jules' && people[id]);
      const id = `group-dm-${++sequence}`;
      const title = invitees.map(person => people[person].name.split(' ')[0]).join(', ');
      return (rooms[id] = { id, title, type: 'dm', kind: 'group', members: ['jules', ...invitees], ids: [] });
    },
    addMessageRequest(request) {
      requests.set(request.person, request);
    },
    messageRequests: () => [...requests.values()],
    acceptMessageRequest(person) {
      const request = requests.get(person);
      if (!request) return;
      const room = ensureDM(person);
      requests.delete(person);
      for (const { user, text, ...metadata } of request.messages) writeMessage(room, user || person, text, metadata);
      renderNav();
      return room;
    },
    ignoreMessageRequest(person) { requests.delete(person); renderNav(); },
    server: id => servers[id],
    createServer(spec) {
      const id = spec.id || `server-${++sequence}`;
      const groups = spec.groups.map(({ title, rooms: items }) => [title, items.map(item => {
        const room = newChannel(id, item.title, item.topic, item.kind);
        for (const msg of item.messages || []) writeMessage(room, msg.user, msg.text, { ...(msg.day ? { day: msg.day } : {}), ...(msg.time ? { time: msg.time } : {}) });
        return room.id;
      })]);
      const server = servers[id] = { ...spec, id, groups, entry: groups.find(([, ids]) => ids.length)?.[1][0] };
      renderNav();
      return server;
    },
    updateServer(id, changes) {
      for (const key of ['title', 'description', 'icon']) if (key in changes) servers[id][key] = changes[key];
      renderNav();
      return servers[id];
    },
    createChannel(serverId, { title, kind, group }) {
      const room = api.addServerRoom(serverId, { title, kind, group });
      renderNav();
      return room;
    },
    addServerRoom(serverId, { id, title, topic, kind, group, messages: seed = [] }) {
      if (id && rooms[id]) return rooms[id];
      const server = servers[serverId];
      let target = server.groups.find(([name]) => name === group);
      if (!target) server.groups.push(target = [group || 'Text Channels', []]);
      const room = newChannel(serverId, title, topic, kind, id);
      target[1].push(room.id);
      server.entry ||= room.id;
      for (const { user, text, ...metadata } of seed) writeMessage(room, user, text, metadata);
      return room;
    }
  };

  document.addEventListener('channelchat:moderation', ({ detail }) => {
    const route = current();
    if (!route.room || api.serverForRoom(route.room) !== 'lantern') return;
    if (!routeAllowed(route)) { api.refresh(); return; }
    const changed = [route.room, route.thread].filter(Boolean)
      .some(id => $(`compose-${id}`) ? !permits(id, 'post') : permits(id, 'post') && document.querySelector(`[data-timeline="${CSS.escape(id)}"]`));
    if (changed) api.refresh();
    const panel = $('members-panel');
    if (panel && !panel.hidden && ['kick', 'rejoin'].includes(detail.type)) {
      api.membership.mount({ room: here(), server: servers[here().server], root: panel });
    }
  });

  document.addEventListener('channelchat:preferences', () => {
    const profile = window.ChannelChatPreferences?.profile();
    if (!profile) return;
    renderNav();
    const name = profile.displayName || profile.name || people.jules.name;
    if (name === people.jules.name) return;
    people.jules.name = name;
    all('[data-message-author="jules"]').forEach(node => { node.textContent = name; });
    const memberPanel = $('members-panel');
    if (memberPanel && !memberPanel.hidden) api.membership?.mount?.({ room: here(), server: servers[here().server], root: memberPanel });
  });

  $('history-back').innerHTML = icon('arrow-back');
  $('history-forward').innerHTML = icon('arrow-back', 'icon next');
  $('compact-navigation').innerHTML = icon('more');
  $('inbox-button').innerHTML = icon('inbox');
  $('inbox-close').innerHTML = icon('close');
  $('account').innerHTML = `<div id="voice-status"></div><div class="account-row"><button class="account-user" type="button" data-preferences-profile aria-expanded="false" aria-label="Your profile"><span class="account-avatar">${avatar('jules')}<i class="presence"></i></span><span><strong data-preferences-name>Jules Rowan</strong><small data-preferences-status>Online</small></span></button><button class="icon-button" type="button" data-ss-voice-control="mic" aria-label="Mute microphone" title="Mute microphone">${icon('mic')}</button><button class="icon-button" type="button" data-ss-voice-control="deafen" aria-label="Deafen" title="Deafen">${icon('headphones')}</button><button class="icon-button" type="button" data-preferences-settings aria-label="User Settings" title="User Settings">${icon('gear')}</button></div>`;
  render({ initial: true });
})();
