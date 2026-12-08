(() => {
  const chat = window.ChannelChat;
  const inviteCode = 'reed-room-26';
  const inviteLink = `https://channelchat.example/invite/${inviteCode}`;
  const owner = { person: 'jules', role: 'Owner' };
  const fixtures = [
    { id: 'reed-room', title: 'Reed Room', art: 'reeds', category: 'Music', description: 'A listening room for field recordings, tape loops, and quiet instruments.', host: 'inez', welcome: 'Welcome to Reed Room. Drop a short note about what you’ve been listening to.', channels: ['listening-room', 'tape-trades'], members: [{ person: 'inez', role: 'Owner' }, { person: 'noor', role: 'Resident' }] },
    { id: 'night-atlas', title: 'Night Atlas', art: 'stars', category: 'Science & Tech', description: 'Compare night-sky notes, observing sites, and sketches from the eyepiece.', host: 'ro', welcome: 'Welcome to the Atlas. Start with your last clear night—or the clouds that got in the way.', channels: ['observing-log', 'equipment'], members: [{ person: 'ro', role: 'Owner' }, { person: 'noor', role: 'Guide' }, { person: 'bea', role: 'Member' }] },
    { id: 'save-point', title: 'Save Point Club', art: 'game', category: 'Gaming', description: 'A small club for co-op runs, old handhelds, and games worth finishing together.', host: 'bea', welcome: 'Welcome! If you’re looking for a co-op partner, post your time zone and the game here.', channels: ['lobby', 'co-op'], members: [{ person: 'bea', role: 'Owner' }, { person: 'inez', role: 'Member' }] },
    { id: 'margin-school', title: 'Margin School', art: 'book', category: 'Education', description: 'Trade reading notes and bring a question to a weekly study table.', host: 'noor', welcome: 'Welcome to the study table. What are you reading this week?', channels: ['study-table', 'reading-notes'], members: [{ person: 'noor', role: 'Owner' }, { person: 'ro', role: 'Member' }] }
  ];
  const templates = [
    ['Create My Own', 'stars', [['Text Channels', ['general']]]],
    ['Gaming', 'game', [['Text Channels', ['general', 'clips-and-highlights']], ['Game Night', ['looking-for-group']]]],
    ['School Club', 'flag', [['Information', ['announcements']], ['Text Channels', ['general', 'club-events']]]],
    ['Study Group', 'book', [['Text Channels', ['general', 'resources', 'study-room']]]],
    ['Friends', 'people', [['Text Channels', ['general', 'photos', 'plans']]]],
    ['Artists & Creators', 'spark', [['Text Channels', ['general', 'showcase', 'feedback']]]],
    ['Local Community', 'reeds', [['Information', ['announcements']], ['Text Channels', ['general', 'local-events']]]]
  ];
  const glyphs = {
    stars: 'm12 3 1.9 6.1L20 11l-6.1 1.9L12 19l-1.9-6.1L4 11l6.1-1.9L12 3ZM19 15v5m-2.5-2.5h5',
    game: 'M7 7h10c2 0 3 1 3.5 3l1 5c.4 2-1.7 3.3-3 1.8L16 14H8l-2.5 2.8c-1.3 1.5-3.4.2-3-1.8l1-5C4 8 5 7 7 7Zm1 2v4m-2-2h4m5-1h.01m2.5 2h.01',
    flag: 'M5 21V4m0 1c4-4 8 4 14 0v10c-6 4-10-4-14 0',
    book: 'M12 6v14M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2V5Z',
    people: 'M15 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m18 0v-1a4 4 0 0 0-3-4M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-8a4 4 0 0 1 0 8',
    spark: 'M4 20 14 10l3 3L7 23m10-20v4m-2-2h4M5 3v6M2 6h6m13 11v4m-2-2h4',
    reeds: 'M8 21 6 8m5 13 1-18m2 18 4-12M5 11 4 6m13 9 3-5M3 21h18',
    close: 'm6 6 12 12M6 18 18 6', next: 'm9 5 7 7-7 7', hash: 'M10 3 6 21M18 3l-4 18M4 9h17M2 15h17',
    search: 'M19 19l-4-4m2-4a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z', crown: 'm3 7 4 5 5-7 5 7 4-5-2 12H5L3 7Z'
  };
  const colors = { stars: '#7773ca', game: '#8c519f', flag: '#b96079', book: '#3b66b2', people: '#ae7140', spark: '#7859a1', reeds: '#3f8075' };
  const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const initials = (text) => Array.from(text.trim().split(/\s+/).slice(0, 2), (word) => Array.from(word)[0]).join('').toUpperCase();
  const glyph = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`;
  const mark = (art) => `<span class="membership-mark" style="--mark:${colors[art]}" aria-hidden="true">${glyph(art)}</span>`;
  const choice = (text, art, id) => `<button type="button" class="membership-choice" data-choice="${id}">${mark(art)}<span>${text}</span>${glyph('next')}</button>`;
  const fixtureIcon = (art) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="${colors[art]}"/><path d="${glyphs[art]}" transform="translate(8 8)" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`)}`;
  const iconPicker = '<input class="sr-only membership-icon-input" id="membership-icon-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="Upload server icon" aria-describedby="membership-icon-error"><label class="membership-icon-picker" for="membership-icon-file">Upload</label><p class="membership-error" id="membership-icon-error" role="alert" hidden></p>';

  function readIcon(input, onChange) {
    const error = input.parentElement.querySelector('.membership-error');
    input.onchange = () => {
      const [file] = input.files;
      error.hidden = true;
      if (!file) return;
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 2 * 1024 * 1024) {
        error.textContent = 'Choose a PNG, JPEG, WEBP, or GIF up to 2 MB.';
        error.hidden = false;
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const image = new Image();
        image.onload = () => {
          if (input.isConnected && input.files[0] === file) onChange(reader.result);
        };
        image.onerror = reader.onerror;
        image.src = reader.result;
      };
      reader.onerror = () => {
        if (!input.isConnected || input.files[0] !== file) return;
        error.textContent = 'This image could not be opened.';
        error.hidden = false;
      };
      reader.readAsDataURL(file);
    };
  }

  function showIcon(slot, icon, title) {
    if (!icon) {
      slot.textContent = initials(title);
      return;
    }
    if (!icon.startsWith('data:image/')) {
      slot.innerHTML = chat.icon(icon);
      return;
    }
    let image = slot.querySelector('img');
    if (!image) {
      image = document.createElement('img');
      image.alt = '';
      slot.replaceChildren(image);
    }
    if (image.getAttribute('src') !== icon) image.src = icon;
  }
  const primary = (label, disabled = false) => `<button class="membership-button primary"${disabled ? ' disabled' : ''}>${label}</button>`;

  function openDialog(anchor, settings = false) {
    const dialog = document.createElement('dialog');
    dialog.className = settings ? 'membership-dialog membership-settings' : 'membership-dialog';
    dialog.setAttribute('aria-labelledby', 'membership-title');
    document.body.append(dialog);
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') event.stopPropagation();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (anchor?.isConnected && document.activeElement === document.body) anchor.focus();
    });
    return dialog;
  }

  function display(dialog, contents) {
    dialog.innerHTML = contents;
    dialog.querySelector('[data-dismiss]').onclick = () => dialog.close();
    if (!dialog.open) dialog.showModal();
    (dialog.querySelector('[data-focus]') || dialog.querySelector('#membership-title')).focus();
  }

  function formDialog(dialog, title, introduction, body, footer, compact = false) {
    display(dialog, `<form class="membership-form${compact ? ' compact' : ''}">
      <header><button class="membership-dismiss" type="button" data-dismiss aria-label="Close">${glyph('close')}</button>
        <h2 id="membership-title" tabindex="-1">${title}</h2>${introduction ? `<p>${introduction}</p>` : ''}</header>
      <div class="membership-body">${body}</div><footer>${footer}</footer>
    </form>`);
    return dialog.querySelector('form');
  }

  function openServer(server, dialog) {
    dialog.close();
    chat.navigate({ room: server.entry });
  }

  function showPreview(dialog, fixture, back) {
    const joined = chat.server(fixture.id);
    const people = joined ? joined.members : fixture.members;
    const form = formDialog(dialog, joined ? 'You’re already a member' : 'You’ve been invited to join a server', '', `
      <article class="membership-preview">
        ${mark(fixture.art)}<h3>${escape(fixture.title)}</h3>
        <p class="membership-count"><span class="membership-presence" aria-hidden="true"></span>${people.filter(({ person }) => chat.people[person].online).length} Online · ${people.length} Members</p>
        <p>${escape(fixture.description)}</p>
        <ul aria-label="Preview channels">${fixture.channels.map((channel) => `<li>${glyph('hash')}${escape(channel)}</li>`).join('')}</ul>
      </article>`, `<button type="button" class="membership-back">Back</button>${primary(joined ? 'Open Server' : 'Join Server')}`);
    form.querySelector('.membership-back').onclick = back;
    form.onsubmit = (event) => {
      event.preventDefault();
      const server = joined || chat.createServer({
        id: fixture.id, title: fixture.title, icon: fixtureIcon(fixture.art), description: fixture.description, manageable: false,
        members: [...fixture.members, { person: 'jules', role: 'Member' }],
        groups: [{ title: 'Text Channels', rooms: fixture.channels.map((title, index) => ({
          title, topic: index === 0 ? fixture.description : '', kind: 'text',
          messages: index === 0 ? [{ user: fixture.host, text: fixture.welcome, time: '9:30 AM' }] : []
        })) }]
      });
      openServer(server, dialog);
      if (!joined) chat.communityAccess?.afterJoin(fixture.id);
    };
  }

  function addServer({ anchor }) {
    const dialog = openDialog(anchor);
    let invite = '';
    let name = 'Jules’s server';
    let icon;
    function chooseTemplate() {
      const form = formDialog(dialog, 'Create Your Server', 'Your server is where you and your friends hang out. Make yours and start talking.',
        `${choice(...templates[0].slice(0, 2), 0)}
        <p class="membership-label template-label">Start from a template</p>
        ${templates.slice(1).map(([text, art], index) => choice(text, art, index + 1)).join('')}`,
        '<div class="membership-join-entry"><h3>Have an invite already?</h3><button type="button" class="membership-button secondary">Join a Server</button></div>');
      for (const button of form.querySelectorAll('[data-choice]')) button.onclick = () => audience(templates[Number(button.dataset.choice)]);
      form.querySelector('.membership-join-entry button').onclick = join;
    }
    function audience(template) {
      const form = formDialog(dialog, 'Tell Us More About Your Server', 'In order to help you with your setup, is your new server for just a few friends or a larger community?',
        `${choice('For a club or community', 'flag', 'club')}${choice('For me and my friends', 'people', 'friends')}
        <p class="membership-skip">Not sure? You can <button type="button">skip this question</button> for now.</p>`,
        '<button type="button" class="membership-back">Back</button>');
      for (const button of form.querySelectorAll('[data-choice]')) button.onclick = () => customize(template, button.dataset.choice);
      form.querySelector('.membership-skip button').onclick = () => customize(template);
      form.querySelector('.membership-back').onclick = chooseTemplate;
    }
    function customize(template, audienceChoice) {
      const [label, , groups] = template;
      const form = formDialog(dialog, 'Customize Your Server', 'Give your new server a personality with a name and an icon. You can always change them later.', `
        <div class="membership-new-mark"><div class="membership-mark" aria-hidden="true"></div>${iconPicker}</div>
        <label class="membership-label" for="membership-server-name">Server Name</label>
        <input id="membership-server-name" name="title" type="text" value="${escape(name)}" maxlength="100" required data-focus>
        <p class="membership-help">${escape(label)}${audienceChoice === 'club' ? ' · Club or community setup' : ''}</p>`,
        `<button type="button" class="membership-back">Back</button>${primary('Create')}`);
      const submit = form.querySelector('.primary');
      const slot = form.querySelector('.membership-mark');
      showIcon(slot, icon, name);
      readIcon(form.querySelector('.membership-icon-input'), (image) => { icon = image; showIcon(slot, icon, name); });
      form.elements.title.oninput = () => { name = form.elements.title.value; submit.disabled = !name.trim(); if (!icon) showIcon(slot, icon, name); };
      submit.disabled = !name.trim();
      form.querySelector('.membership-back').onclick = () => audience(template);
      form.onsubmit = (event) => {
        event.preventDefault();
        if (!name.trim()) return;
        const setup = groups.map(([title, channels]) => ({ title, rooms: channels.map((title) => ({ title, kind: 'text' })) }));
        if (audienceChoice === 'club' && !setup.some(({ title }) => title === 'Information')) {
          setup.push({ title: 'Information', rooms: [{ title: 'announcements', kind: 'text' }] });
        }
        openServer(chat.createServer({ title: name.trim(), icon, manageable: true, members: [owner], groups: setup }), dialog);
      };
    }
    function join() {
      const form = formDialog(dialog, 'Join a Server', 'Enter an invite below to join an existing server.', `
        <label class="membership-label" for="membership-invite">Invite Link</label>
        <input id="membership-invite" name="invite" value="${escape(invite)}" placeholder="${inviteCode}" autocomplete="off" spellcheck="false" required data-focus aria-describedby="membership-invite-example membership-invite-error">
        <p class="membership-error" id="membership-invite-error" role="alert" hidden></p>
        <p class="membership-help" id="membership-invite-example">Local invite: <code>${inviteLink}</code></p>`,
        `<button type="button" class="membership-back">Back</button>${primary('Join Server')}`);
      const input = form.elements.invite;
      const error = form.querySelector('.membership-error');
      input.oninput = () => { invite = input.value; input.removeAttribute('aria-invalid'); error.hidden = true; };
      form.querySelector('.membership-back').onclick = chooseTemplate;
      form.onsubmit = (event) => {
        event.preventDefault();
        if ([inviteCode, inviteLink].includes(invite.trim().replace(/\/$/, ''))) {
          showPreview(dialog, fixtures[0], join);
          return;
        }
        input.setAttribute('aria-invalid', 'true');
        error.textContent = 'This invite is not available. Check the link or use the local invite shown below.';
        error.hidden = false;
        input.focus();
      };
    }
    chooseTemplate();
  }

  function createChannel({ serverId, group, anchor }) {
    const server = chat.server(serverId);
    const dialog = openDialog(anchor);
    const form = formDialog(dialog, 'Create Channel', `in ${escape(group ?? server.title)}`, `
      <p class="membership-label">Channel Type</p><div class="membership-channel-type">${glyph('hash')}<div><strong>Text</strong><p>Send messages, share links, and start threads.</p></div><span aria-hidden="true">●</span></div>
      <label class="membership-label" for="membership-channel-name">Channel Name</label>
      <div class="membership-channel-name">${glyph('hash')}<input id="membership-channel-name" name="title" placeholder="new-channel" maxlength="100" required data-focus></div>`,
      `<button type="button" class="membership-back">Cancel</button>${primary('Create Channel', true)}`, true);
    const input = form.elements.title;
    const submit = form.querySelector('.primary');
    const channelName = () => input.value.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{M}\p{N}_-]/gu, '');
    input.oninput = () => {
      submit.disabled = !/[\p{L}\p{N}]/u.test(channelName());
    };
    form.querySelector('.membership-back').onclick = () => dialog.close();
    form.onsubmit = (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      const room = chat.createChannel(serverId, { title: channelName(), kind: 'text', group: group ?? server.groups[0][0] });
      dialog.close();
      chat.navigate({ room: room.id });
    };
  }

  function serverSettings({ serverId, anchor }, initialPage = 'profile') {
    const server = chat.server(serverId);
    const dialog = openDialog(anchor, true);
    const hasRoles = chat.communityAccess?.hasRoles(serverId);
    const hasAudit = chat.moderation?.canViewAudit(serverId);
    display(dialog, `<div class="membership-settings-layout">
      <aside aria-label="Server settings"><span class="membership-label">${escape(server.title)}</span>
        <button type="button" aria-current="page" data-settings-page="profile">Server Profile</button>
        <button type="button" data-settings-page="members">Members</button>
        ${hasRoles ? '<button type="button" data-settings-page="roles">Roles</button>' : ''}
        ${hasAudit ? '<button type="button" data-settings-page="audit">Audit Log</button>' : ''}
      </aside>
      <form class="membership-settings-form">
        <header><h2 id="membership-title" tabindex="-1">Server Profile</h2><p>Customize how your server appears in invite and discovery previews.</p></header>
        <div class="membership-settings-fields"><div>
          <label class="membership-label" for="settings-server-name">Name</label>
          <input id="settings-server-name" name="title" value="${escape(server.title)}" maxlength="100" required>
          <div class="membership-profile-picker"><span class="membership-label">Icon</span>${iconPicker}</div>
          <label class="membership-label" for="settings-server-description">Description</label>
          <textarea id="settings-server-description" name="description" maxlength="300" rows="5" placeholder="Tell people about your server">${escape(server.description ?? '')}</textarea>
        </div><article class="membership-profile-preview" aria-label="Server profile preview"><div class="membership-profile-banner"></div>
          <div class="membership-profile-identity"><span class="membership-mark">${escape(initials(server.title))}</span><h3></h3><p></p></div>
        </article></div>
        <div class="membership-save" hidden><strong>Careful — you have unsaved changes!</strong><button type="reset" class="membership-back">Reset</button>${primary('Save Changes')}</div>
      </form>
      <section class="membership-settings-members" hidden>
        <h2 tabindex="-1" id="membership-members-title">Members</h2>
        <p>Local member records for ${escape(server.title)}.</p>
        <label for="membership-member-search" class="sr-only">Search members</label>
        <input id="membership-member-search" type="search" placeholder="Search Members">
        <table><thead><tr><th scope="col">Member</th><th scope="col">Role</th></tr></thead>
          <tbody>${membersFor(server).map(({ name, handle, role }) => `<tr><td><strong>${escape(name)}</strong><small>${escape(handle)}</small></td><td>${escape(role)}</td></tr>`).join('')}</tbody>
        </table>
        <p role="status" hidden>No matching members.</p>
      </section>
      ${hasRoles ? '<section class="membership-settings-roles" hidden></section>' : ''}
      ${hasAudit ? '<section class="membership-settings-roles" data-settings-audit hidden></section>' : ''}
      <button class="membership-settings-close" data-dismiss aria-label="Close Server Settings">${glyph('close')}<span>ESC</span></button>
    </div>`);
    const form = dialog.querySelector('form');
    const { title, description } = form.elements;
    const preview = form.querySelector('.membership-profile-identity');
    const save = form.querySelector('.membership-save');
    const initial = { title: server.title, description: server.description ?? '', icon: server.icon };
    let icon = server.icon;
    function updatePreview() {
      showIcon(preview.querySelector('.membership-mark'), icon, title.value);
      preview.querySelector('h3').textContent = title.value || initial.title;
      preview.querySelector('p').textContent = description.value;
      save.hidden = title.value === initial.title && description.value === initial.description && icon === initial.icon;
      save.querySelector('.primary').disabled = !title.value.trim();
    }
    readIcon(form.querySelector('.membership-icon-input'), (image) => { icon = image; updatePreview(); });
    form.oninput = updatePreview;
    form.onreset = () => {
      icon = initial.icon;
      form.querySelector('.membership-error').hidden = true;
      queueMicrotask(updatePreview);
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      if (save.hidden || !title.value.trim()) return;
      const saved = chat.updateServer(serverId, { title: title.value.trim(), description: description.value.trim(), icon });
      initial.title = title.defaultValue = title.value = saved.title;
      initial.description = description.defaultValue = description.value = saved.description ?? '';
      initial.icon = icon = saved.icon;
      dialog.querySelector('aside .membership-label').textContent = saved.title;
      form.querySelector('h2').focus();
      updatePreview();
    };
    const membersPage = dialog.querySelector('.membership-settings-members');
    const rolesPage = dialog.querySelector('.membership-settings-roles:not([data-settings-audit])');
    const auditPage = dialog.querySelector('[data-settings-audit]');
    const pages = [...dialog.querySelectorAll('[data-settings-page]')];
    for (const button of pages) button.onclick = () => {
      const page = button.dataset.settingsPage;
      if (page !== 'roles' && !canLeaveRoles()) return;
      if (page !== 'profile' && !save.hidden) {
        save.querySelector('.membership-back').focus();
        return;
      }
      form.hidden = page !== 'profile';
      membersPage.hidden = page !== 'members';
      if (rolesPage) rolesPage.hidden = page !== 'roles';
      if (auditPage) auditPage.hidden = page !== 'audit';
      if (page === 'audit') chat.moderation.mountAudit(auditPage, serverId);
      if (page === 'roles' && !rolesPage.hasChildNodes()) {
        chat.communityAccess.mountRoles({
          root: rolesPage, serverId,
          close: () => dialog.close(),
          reopen: () => serverSettings({ serverId, anchor }, 'roles')
        });
      }
      for (const item of pages) item.removeAttribute('aria-current');
      button.setAttribute('aria-current', 'page');
      const target = { profile: form, members: membersPage, roles: rolesPage, audit: auditPage }[page];
      const heading = target.querySelector(page === 'roles' ? '#community-roles-heading' : 'h2');
      if (heading) {
        dialog.setAttribute('aria-labelledby', heading.id);
        heading.setAttribute('tabindex', '-1');
        heading.focus();
      }
    };
    const filter = membersPage.querySelector('input');
    const rows = [...membersPage.querySelectorAll('tbody tr')];
    filter.oninput = () => {
      const query = filter.value.trim().toLowerCase();
      for (const row of rows) row.hidden = !row.cells[0].textContent.toLowerCase().includes(query);
      membersPage.querySelector('[role="status"]').hidden = rows.some((row) => !row.hidden);
    };
    function canLeaveRoles() {
      return !rolesPage || rolesPage.hidden || chat.communityAccess.canLeaveRoles(rolesPage);
    }
    function preventDirtyClose(event) {
      if (!canLeaveRoles()) {
        event.preventDefault();
        return true;
      }
      if (save.hidden) return false;
      event.preventDefault();
      save.querySelector('.membership-back').focus();
      return true;
    }
    dialog.oncancel = preventDirtyClose;
    dialog.querySelector('[data-dismiss]').onclick = (event) => {
      if (!preventDirtyClose(event)) dialog.close();
    };
    updatePreview();
    if (initialPage !== 'profile') pages.find((button) => button.dataset.settingsPage === initialPage).click();
  }

  function renderDiscover(root) {
    const publicServers = fixtures.slice(1);
    root.innerHTML = `<section class="membership-discover" aria-labelledby="membership-discover-title">
      <header class="bar"><h1 id="membership-discover-title">Servers</h1></header>
      <div class="membership-directory"><div class="membership-discover-banner"><div><h2>Find your community</h2><p>Find a place to talk, learn, and hang out.</p></div>
        <label class="membership-discover-search">${glyph('search')}<span class="sr-only">Search servers</span><input type="search" placeholder="Explore communities" autocomplete="off"></label>
      </div><nav class="membership-discover-filters" aria-label="Server categories">${['All', ...new Set(publicServers.map(({ category }) => category))].map((category) => `<button type="button" aria-pressed="${category === 'All'}">${category}</button>`).join('')}</nav>
      <h3 class="membership-discover-results">Featured Communities</h3><p class="membership-discover-empty" role="status" hidden>No servers match this search.</p>
      <ul class="membership-catalog">${publicServers.map(({ id, title, description, category, art }) => `<li>
        <button type="button" data-preview="${id}"><span class="membership-catalog-art" style="--mark:${colors[art]}">${glyph(art)}</span>
          ${mark(art)}<strong>${escape(title)}</strong><span>${escape(description)}</span><small>${escape(category)}</small></button>
      </li>`).join('')}</ul></div>
    </section>`;
    const input = root.querySelector('input');
    const filters = root.querySelector('.membership-discover-filters');
    const cards = [...root.querySelectorAll('[data-preview]')];
    function filter() {
      const category = filters.querySelector('[aria-pressed="true"]').textContent;
      const query = input.value.trim().toLowerCase();
      publicServers.forEach((server, index) => {
        cards[index].parentElement.hidden = (category !== 'All' && category !== server.category) ||
          !`${server.title} ${server.category} ${server.description}`.toLowerCase().includes(query);
      });
      root.querySelector('.membership-discover-empty').hidden = cards.some((card) => !card.parentElement.hidden);
      root.querySelector('.membership-discover-results').textContent = query ? 'Search Results' : category === 'All' ? 'Featured Communities' : category;
    }
    input.oninput = filter;
    for (const button of filters.querySelectorAll('button')) button.onclick = () => {
      filters.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      filter();
    };
    for (const [index, card] of cards.entries()) card.onclick = () => {
      const dialog = openDialog(card);
      showPreview(dialog, publicServers[index], () => dialog.close());
    };
  }

  const rosters = {
    lantern: [owner, { person: 'noor', role: 'Studio Lead' }, { person: 'ro', role: 'Member' }, { person: 'bea', role: 'Member' }, { person: 'inez', role: 'Member' }],
    field: [{ person: 'ro', role: 'Owner' }, { person: 'noor', role: 'Coordinator' }, { person: 'jules', role: 'Member' }, { person: 'inez', role: 'Member' }]
  };
  function membersFor(server) {
    return (server.members ?? rosters[server.id] ?? []).filter(({ person }) => !chat.moderation?.isKicked(server.id, person)).map(({ person, role }) => ({ ...chat.people[person], person, role }));
  }
  function mountMembers({ server, root }) {
    const members = membersFor(server);
    const groups = [['Online', members.filter((person) => person.online)], ['Offline', members.filter((person) => !person.online)]];
    root.innerHTML = `<div class="membership-members">${groups.filter(([, people]) => people.length).map(([name, people]) => `
      <section aria-label="${name} members"><h2>${name} — ${people.length}</h2><ul>${people.map(({ person, name, role, online }) => `
        <li><span class="membership-member-avatar ${online ? 'online' : ''}" aria-hidden="true">${chat.avatar(person)}</span>
        <span class="membership-member-name">${escape(name)}</span><span class="membership-member-role">${role === 'Owner' ? glyph('crown') : ''}${escape(role)}</span></li>`).join('')}</ul></section>`).join('')}</div>`;
  }

  chat.membership = { mount: mountMembers, membersFor };
  let discoverLibrary;
  const manageable = ({ serverId }) => chat.server(serverId)?.manageable === true &&
    !chat.communityAccess?.isPreviewing(serverId) &&
    (serverId !== 'lantern' || (chat.communityAccess?.activeActor?.(serverId) ?? 'jules') === 'jules');
  chat.register({
    id: 'discover', title: 'Discover', icon: 'compass',
    render(root, route) {
      const tab = route.params?.tab;
      discoverLibrary = null;
      if ((tab === 'apps' || tab === 'quests') && chat.discoverLibrary) {
        discoverLibrary = chat.discoverLibrary.mount(root, tab);
      } else {
        renderDiscover(root);
      }
    },
    capture(root) {
      if (discoverLibrary) return { library: discoverLibrary.capture() };
      return { query: root.querySelector('input').value, category: root.querySelector('[aria-pressed="true"]').textContent, scroll: root.querySelector('.membership-directory').scrollTop };
    },
    restore(root, state) {
      if (!state) return;
      if (discoverLibrary) {
        discoverLibrary = chat.discoverLibrary.mount(root, chat.current().params.tab, state.library);
        return;
      }
      root.querySelector('input').value = state.query;
      [...root.querySelectorAll('.membership-discover-filters button')].find((button) => button.textContent === state.category)?.click();
      root.querySelector('.membership-directory').scrollTop = state.scroll;
    },
    actions: [
      { area: 'rail', label: 'Add a Server', icon: 'plus', open: addServer },
      { area: 'rail', label: 'Discover', icon: 'compass', open: () => chat.navigate({ destination: 'discover' }) },
      { area: 'server', label: 'Server Settings', icon: 'gear', visible: manageable, open: serverSettings },
      { area: 'server', label: 'Create Channel', icon: 'plus', visible: manageable, open: createChannel },
      { area: 'server', scope: 'group', label: 'Create Channel', icon: 'plus', visible: manageable, open: createChannel }
    ]
  });
  chat.refresh();
})();
