(() => {
  const chat = window.ChannelChat;
  const atlas = 'night-atlas';
  const lantern = 'lantern';
  const crew = 'lantern-crew-room';
  const observing = 'observing-log';
  const options = [
    { id: 'equipment', title: 'Try gear and compare setups', role: 'Gear Builder', description: 'Telescopes, mounts, and the cases we carry.' },
    { id: 'sky-sketches', title: 'Sketch what I see', role: 'Sky Sketcher', description: 'Sketches and notes straight from the eyepiece.' },
    { id: 'dark-sky-sites', title: 'Find a dark-sky site', role: 'Site Scout', description: 'Public observation sites and reports on conditions.' }
  ];
  const rules = [
    ['Be welcoming to new observers.', 'Explain abbreviations and give feedback on the observation, not the person.'],
    ['Share only public observing locations.', 'Keep home addresses and private access details out of the channel.'],
    ['Credit images and observing notes.', 'Name the observer or link to the original when sharing someone else’s work.']
  ];
  const owner = 'jules';
  const everyone = 'everyone';
  const managementPermissions = ['manageRoles', 'timeout', 'kick', 'viewAuditLog'];
  const roles = {
    crew: { name: 'Press Crew', color: 'amber', permissions: managementPermissions },
    member: { name: 'Studio Member', color: 'blue', permissions: [] },
    observer: { name: 'Print Observer', color: 'violet', permissions: [] },
    everyone: { name: '@everyone', color: 'neutral', permissions: [] }
  };
  const initialRoleOrder = ['crew', 'member', 'observer', everyone];
  const initialAssignments = [['jules', ['crew']], ['noor', ['crew', 'observer']]];
  const initialOverrides = {
    [everyone]: { view: 'deny', post: 'deny' },
    crew: { view: 'allow', post: 'allow' },
    member: { view: 'inherit', post: 'inherit' },
    observer: { view: 'deny', post: 'deny' }
  };
  let roleOrder = initialRoleOrder;
  const assignments = new Map(initialAssignments);
  const overrides = { ...initialOverrides };
  const atlasPrefs = { accepted: false, interests: new Set(), shown: new Set(), openedLog: false };
  const atlasRooms = new Map();
  const lanternRooms = new Set(chat.server(lantern).groups.flatMap(([, ids]) => ids));
  lanternRooms.add(crew);
  let preview = null;
  let memberSession = null;
  let refreshMembers;

  const app = document.getElementById('app');
  const roleBanner = document.createElement('section');
  roleBanner.className = 'community-role-banner';
  roleBanner.setAttribute('aria-label', 'View Server As Role');
  roleBanner.hidden = true;
  app.prepend(roleBanner);

  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = chat.icon;
  const selectedOptions = (state, key) => options.filter(({ id }) => state[key].has(id));
  const roleTag = (name, color = 'blue') => `<span class="community-role-tag ${color}">${esc(name)}</span>`;
  const button = (action, label, cls = '') => `<button type="button" class="community-button ${cls}" data-community="${action}">${label}</button>`;
  const actions = (root, handlers) => {
    for (const control of root.querySelectorAll('button[data-community]')) control.onclick = () => handlers[control.dataset.community](control);
  };
  const go = (destination, serverId, page) => chat.navigate({ destination, params: { serverId, page } });
  const channelName = id => `#${id}`;
  const assignment = person => assignments.get(person) ?? ['member'];
  const hasRoles = serverId => serverId === lantern;
  const isPreviewing = serverId => Boolean(preview && hasRoles(serverId));
  const activeActor = serverId => (hasRoles(serverId) && memberSession) || owner;
  const memberList = id => chat.membership.membersFor(chat.server(id))
    .filter(({ person }) => !chat.moderation?.isKicked(id, person));
  const isMember = person => memberList(lantern).some(member => member.person === person);

  function getAccessState(serverId) {
    if (!hasRoles(serverId)) return;
    return structuredClone({
      order: roleOrder, roles,
      assignments: Object.fromEntries(memberList(serverId).map(({ person }) => [person, [...assignment(person), everyone]])),
      overrides: { [crew]: overrides }
    });
  }

  function hasPermission(serverId, actor, permission) {
    return hasRoles(serverId) && managementPermissions.includes(permission) && isMember(actor)
      && (actor === owner || assignment(actor).some(id => roles[id].permissions.includes(permission)));
  }

  function canAct(serverId, actor, target, permission) {
    if (!hasPermission(serverId, actor, permission)) return { allowed: false, reason: 'This member does not have the required permission.' };
    if (!isMember(target)) return { allowed: false, reason: 'This person is not a member of Lantern Workshop.' };
    if (actor === target || target === owner) return { allowed: false, reason: target === owner ? 'The server owner cannot be managed.' : 'You cannot manage yourself.' };
    if (actor !== owner) {
      const highest = person => roleOrder.find(id => id === everyone || assignment(person).includes(id));
      if (roleOrder.indexOf(highest(actor)) >= roleOrder.indexOf(highest(target))) {
        return { allowed: false, reason: `${roles[highest(target)].name} is equal to or above the acting member’s highest role.` };
      }
    }
    return { allowed: true, reason: '' };
  }

  function applyAccessChange({ action, target, after }) {
    switch (action) {
      case 'role-order':
        if (Array.isArray(after) && after.length === initialRoleOrder.length && after.at(-1) === everyone &&
            initialRoleOrder.every(id => after.includes(id))) roleOrder = [...after];
        break;
      case 'channel-overwrite':
        if (target?.roomId === crew && Object.hasOwn(overrides, target.roleId) &&
            ['inherit', 'deny', 'allow'].includes(after?.view) && ['inherit', 'deny', 'allow'].includes(after?.post)) {
          overrides[target.roleId] = { view: after.view, post: after.post };
        }
        break;
      case 'member-roles':
        if (target !== owner && Object.hasOwn(chat.people, target) && Array.isArray(after) &&
            after.every(id => id !== everyone && Object.hasOwn(roles, id))) assignments.set(target, [...new Set(after)]);
        break;
    }
  }

  function accessCommit(action, target, before, after) {
    const detail = { serverId: lantern, actor: owner, action, target, before, after };
    applyAccessChange(detail);
    document.dispatchEvent(new CustomEvent('channelchat:access-commit', { detail }));
  }

  function restoreFromAudit(entries) {
    roleOrder = initialRoleOrder;
    assignments.clear();
    for (const [person, ids] of initialAssignments) assignments.set(person, ids);
    Object.assign(overrides, initialOverrides);
    for (const entry of entries) {
      if (entry.type === 'access') applyAccessChange(entry);
      else if (entry.type === 'rejoin') resetMemberRole(lantern, entry.person);
    }
    if (chat.current().destination !== 'community-members') chat.refresh();
  }

  function resetMemberRole(serverId, person) {
    if (hasRoles(serverId) && person !== owner) assignments.delete(person);
  }

  function channelValue(permission, roleIds) {
    const value = overrides[everyone][permission] !== 'deny';
    let denied = false;
    for (const id of roleIds) {
      if (id === everyone) continue;
      const override = overrides[id][permission];
      if (override === 'allow') return true;
      if (override === 'deny') denied = true;
    }
    return !denied && value;
  }

  function canLeaveRoles(root) {
    const reset = root?.querySelector('.community-role-save:not([hidden]) [data-community="reset"]');
    if (!reset) return true;
    reset.focus();
    return false;
  }
  function roomAccess(id) {
    const atlasChannel = atlasRooms.get(id);
    if (atlasChannel) return {
      view: true,
      listed: atlasChannel === observing || atlasPrefs.shown.has(atlasChannel),
      post: atlasPrefs.accepted,
      reason: 'Accept the community rules in Server Guide before posting.'
    };
    if (id === crew) {
      const actor = activeActor(lantern);
      const actorRoles = preview ? preview.roles : assignment(actor);
      const ownerBypass = !preview && actor === owner;
      const view = ownerBypass || channelValue('view', actorRoles);
      const post = view && (ownerBypass || channelValue('post', actorRoles));
      return { view, listed: view, post: post && !preview, reason: preview ?
        (post ? 'This role can send messages. Role preview is read-only.' : 'This role can view this channel but cannot send messages.') :
        'Your role can view this channel but cannot send messages.' };
    }
    if (preview && lanternRooms.has(id)) return { view: true, listed: true, post: false, reason: 'Role preview is read-only.' };
  }

  function syncPreview(serverId) {
    const visible = hasRoles(serverId) && Boolean(preview || memberSession);
    roleBanner.hidden = !visible;
    app.classList.toggle('community-previewing', visible);
  }

  function leaveMemberSession() {
    if (!memberSession) return;
    memberSession = null;
    chat.refresh();
    document.querySelector('#workspace h1, #workspace [role="heading"]')?.focus();
  }

  function useMemberSession(serverId, person) {
    if (!hasRoles(serverId) || !isMember(person) || person === owner || preview) return false;
    memberSession = person;
    roleBanner.innerHTML = `${button('exit', `${icon('left')} Back to ${esc(chat.people[owner].name)}`)}<strong role="status">Local member session: ${esc(chat.people[person].name)}</strong>`;
    actions(roleBanner, { exit: leaveMemberSession });
    if (chat.current().params?.serverId !== lantern && chat.room(chat.current().room)?.server !== lantern) chat.navigate({ room: chat.server(lantern).entry });
    chat.refresh();
    roleBanner.querySelector('button').focus();
    return true;
  }

  function finishPreview(back) {
    const reopen = preview.reopen;
    preview = null;
    chat.refresh();
    if (back) reopen();
    else document.querySelector('#workspace h1, #workspace [role="heading"]')?.focus();
  }

  function startPreview(key, { close, reopen }) {
    preview = { roles: new Set([key]), reopen };
    const optionsHTML = roleOrder.map(id => `<label><input type="checkbox" value="${id}" ${id === key ? 'checked' : ''}>${roleTag(roles[id].name, roles[id].color)}</label>`).join('');
    roleBanner.innerHTML = `${button('back', `${icon('left')}<span>Back to Roles Settings</span>`)}
      <div class="community-preview-controls"><strong role="status"></strong><details><summary>Select Roles ${icon('down')}</summary><div>${optionsHTML}</div></details></div>
      ${button('exit', 'Disable')}`;
    const inputs = [...roleBanner.querySelectorAll('input')];
    const title = roleBanner.querySelector('strong');
    function update() {
      title.textContent = `Viewing as ${[...preview.roles].map(id => roles[id].name).join(' + ')}`;
      for (const input of inputs) input.disabled = input.checked && preview.roles.size === 1;
    }
    for (const input of inputs) input.onchange = () => {
      if (input.checked) preview.roles.add(input.value);
      else preview.roles.delete(input.value);
      update();
      chat.refresh();
    };
    actions(roleBanner, { back: () => finishPreview(true), exit: () => finishPreview(false) });
    update();
    close();
    chat.refresh();
    roleBanner.querySelector('summary').focus();
  }

  function mountRoles({ root, serverId, close, reopen }) {
    function renderList(focus = false) {
      const draft = [...roleOrder];
      const members = memberList(serverId);
      let dragging = '';
      root.innerHTML = `<h2 id="community-roles-heading" tabindex="-1">Roles</h2>
        <p>Highest role first. Drag a grip, use the arrow buttons, or press Alt + ↑/↓ on a role. Channel overrides do not follow this order.</p>
        <div class="community-role-list"></div><p class="community-role-order-status" role="status"></p>
        <div class="community-role-save" hidden><strong>Review the order before saving.</strong>${button('reset', 'Cancel')}${button('save', 'Save Order', 'community-primary')}</div>
        <section class="community-member-session" aria-labelledby="community-member-session-title"><h3 id="community-member-session-title">Local member session</h3><p>Open Lantern Workshop as a fixture member to use their channel and moderation permissions.</p>
          <label for="community-session-member">Member</label><select id="community-session-member">${members.filter(({ person }) => person !== owner).map(({ person, name }) => `<option value="${person}">${esc(name)}</option>`).join('')}</select>${button('session', 'Use Member Session')}</section>`;
      const list = root.querySelector('.community-role-list');
      const status = root.querySelector('.community-role-order-status');
      const footer = root.querySelector('.community-role-save');
      function paint() {
        list.innerHTML = `<header><span>Role</span><span>Members</span><span>Move</span></header>${draft.map((id, index) => {
          const { name, color } = roles[id];
          const count = id === everyone ? members.length : members.filter(({ person }) => assignment(person).includes(id)).length;
          return `<div class="community-role-order-row" data-order-role="${id}"><div class="community-role-order-name">
            ${id === everyone ? '<span class="community-role-grip" aria-hidden="true">—</span>' : `<span class="community-role-grip" draggable="true" title="Drag ${name} to reorder" aria-hidden="true">⠿</span>`}
            <button type="button" data-edit-role="${id}" aria-label="Edit ${name}">${roleTag(name, color)}</button></div>
            <span>${count}</span>${id === everyone ? '<small>Fixed</small>' : `<div class="community-role-move">
              <button type="button" data-step="-1" aria-label="Move ${name} up" ${index === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" data-step="1" aria-label="Move ${name} down" ${index === draft.length - 2 ? 'disabled' : ''}>↓</button>
            </div>`}</div>`;
        }).join('')}`;
        footer.hidden = draft.every((id, i) => id === roleOrder[i]);
        for (const row of list.querySelectorAll('[data-order-role]')) {
          const id = row.dataset.orderRole;
          row.querySelector('[data-edit-role]').onclick = () => { if (canLeaveRoles(root)) renderEditor(id); };
          const grip = row.querySelector('[draggable]');
          if (grip) {
            grip.ondragstart = event => {
              dragging = id;
              event.dataTransfer.setData('text/plain', id);
              event.dataTransfer.effectAllowed = 'move';
            };
            grip.ondragend = () => { dragging = ''; list.querySelector('[data-drop-target]')?.removeAttribute('data-drop-target'); };
          }
          row.ondragover = event => {
            if (!dragging || dragging === id || id === everyone) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            row.setAttribute('data-drop-target', '');
          };
          row.ondragleave = event => { if (!row.contains(event.relatedTarget)) row.removeAttribute('data-drop-target'); };
          row.ondrop = event => {
            if (!dragging || id === everyone) return;
            event.preventDefault();
            move(dragging, draft.indexOf(id));
            dragging = '';
          };
          for (const control of row.querySelectorAll('[data-step]')) control.onclick = () => step(id, Number(control.dataset.step));
          row.onkeydown = event => {
            if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key) || id === everyone) return;
            event.preventDefault();
            step(id, event.key === 'ArrowUp' ? -1 : 1);
          };
        }
      }
      function step(id, amount) {
        if (!move(id, draft.indexOf(id) + amount)) return;
        const row = list.querySelector(`[data-order-role="${id}"]`);
        (row.querySelector(`[data-step="${amount}"]:not(:disabled)`) ?? row.querySelector('[data-edit-role]')).focus();
      }
      function move(id, to) {
        const from = draft.indexOf(id);
        if (id === everyone || from === to || to < 0 || to >= draft.length - 1) return false;
        draft.splice(from, 1);
        draft.splice(to, 0, id);
        paint();
        status.textContent = `${roles[id].name} moved to position ${to + 1} of ${draft.length}. ${footer.hidden ? 'Matches saved order.' : 'Not yet saved.'}`;
        return true;
      }
      actions(root, {
        reset: () => renderList(true),
        save: () => {
          if (footer.hidden) return;
          accessCommit('role-order', null, [...roleOrder], [...draft]);
          paint();
          status.textContent = 'Role order saved.';
          root.querySelector('h2').focus();
          chat.refresh();
        },
        session: () => {
          if (!canLeaveRoles(root)) return;
          const person = root.querySelector('select').value;
          close();
          useMemberSession(serverId, person);
        }
      });
      paint();
      if (focus) root.querySelector('h2').focus();
    }

    function renderEditor(id) {
      const role = roles[id];
      const saved = overrides[id];
      const states = ['inherit', 'deny', 'allow'];
      const field = (key, label) => `<fieldset><legend>${label}</legend>${states.map(state => `<label><input type="radio" name="${key}" value="${state}" ${state === saved[key] ? 'checked' : ''}>${state[0].toUpperCase() + state.slice(1)}</label>`).join('')}</fieldset>`;
      root.innerHTML = `<div class="community-role-path">${button('back', `${icon('left')} Roles`)}<span>${esc(role.name)}</span></div>
        <h2 id="community-roles-heading" tabindex="-1">Edit Role — ${esc(role.name)}</h2>
        <div class="community-role-subhead"><strong>Channel Permissions</strong>${button('preview', 'View Server As Role')}</div>
        <section class="community-role-perms" aria-label="Crew room permissions"><h3>${icon('hash')} crew-room <small>Private channel</small></h3>
          <p>Inherit leaves the permission unchanged. Among role overrides, Allow wins over Deny regardless of order. Without View Channel, members cannot post.</p>
          ${field('view', 'View Channel')}${field('post', 'Send Messages')}
        </section>
        <div class="community-role-save" hidden><strong>You have unsaved changes.</strong>${button('reset', 'Reset')}${button('save', 'Save Changes', 'community-primary')}</div>`;
      const footer = root.querySelector('.community-role-save');
      const previewButton = root.querySelector('[data-community="preview"]');
      const draft = () => Object.fromEntries([...root.querySelectorAll('input:checked')].map(input => [input.name, input.value]));
      const changed = values => values.view !== overrides[id].view || values.post !== overrides[id].post;
      function update() {
        footer.hidden = !changed(draft());
        previewButton.disabled = !footer.hidden;
      }
      for (const input of root.querySelectorAll('input')) input.onchange = update;
      actions(root, {
        back: () => { if (canLeaveRoles(root)) renderList(true); },
        preview: () => startPreview(id, { close, reopen }),
        reset: () => renderEditor(id),
        save: () => {
          const values = draft();
          if (!changed(values)) return;
          accessCommit('channel-overwrite', { roomId: crew, roleId: id }, { ...overrides[id] }, values);
          update();
          chat.refresh();
          previewButton.focus();
        }
      });
      root.querySelector('h2').focus();
    }
    renderList();
  }

  function atlasOnboarding() {
    const anchor = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'community-onboarding';
    dialog.setAttribute('aria-labelledby', 'community-onboarding-title');
    const draft = { accepted: atlasPrefs.accepted, interests: new Set(atlasPrefs.interests), shown: new Set(atlasPrefs.shown) };
    const steps = ['Interests', 'Channels', 'Rules', 'Preview'];
    const headings = ['What brings you to Night Atlas?', 'Which channels should you see?', 'Read the community rules', 'Preview your channel list'];
    let step = 0;
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (anchor.isConnected) anchor.focus();
    });
    function render() {
      const screen = [
        () => `<p>Choose all that apply. Your answers give you roles and suggest channels.</p>${onboardingChoices(draft, 'interests')}`,
        () => `<p>${channelName(observing)} is always shown. Pick which other channels to show in your sidebar.</p>${onboardingChoices(draft, 'shown')}`,
        () => `${rulesHTML()}<label class="community-consent"><input type="checkbox" ${draft.accepted ? 'checked' : ''}>I have read and agree to the rules</label>`,
        () => `<p>Here’s what will appear when you open Night Atlas. You can always make changes in Channels &amp; Roles.</p><div class="community-review"><section><h3>Channel list</h3><ul>${[observing, ...selectedOptions(draft, 'shown').map(item => item.id)].map(id => `<li>${icon('hash')}${id}</li>`).join('')}</ul></section><section><h3>Your roles</h3><p>${roleTag('Member')}${selectedOptions(draft, 'interests').map(item => roleTag(item.role, 'violet')).join('')}</p></section></div>`
      ][step];
      dialog.innerHTML = `<div class="community-onboarding-shell"><div class="community-sky-strip"></div><div class="community-onboarding-body">
        <header><span>Night Atlas</span>${button('close', `${icon('close')}<span class="sr-only">Close onboarding</span>`)}</header>
        <ol class="community-steps" aria-label="Onboarding steps">${steps.map((label, index) => `<li ${index === step ? 'aria-current="step"' : ''}>${label}</li>`).join('')}</ol>
        <h2 id="community-onboarding-title" tabindex="-1">${headings[step]}</h2>${screen()}</div>
        <footer>${step ? button('back', 'Back') : ''}<span class="community-onboarding-effect" aria-live="polite"></span>${button('next', step === 3 ? 'Confirm &amp; Open Server Guide' : `Next ${icon('arrow-back', 'icon next')}`, 'community-primary')}</footer></div>`;
      const next = dialog.querySelector('[data-community="next"]');
      function update() {
        next.disabled = step === 2 && !draft.accepted;
        if (step === 0) {
          const suggested = selectedOptions(draft, 'interests').map(item => channelName(item.id));
          dialog.querySelector('.community-onboarding-effect').textContent = suggested.length ? `Suggested: ${suggested.join(', ')}` : 'You can start with the observing log.';
        }
      }
      for (const input of dialog.querySelectorAll('input')) input.onchange = () => {
        if (step === 2) draft.accepted = input.checked;
        else {
          const group = step === 0 ? 'interests' : 'shown';
          if (input.checked) draft[group].add(input.value);
          else draft[group].delete(input.value);
          if (group === 'interests') {
            if (input.checked) draft.shown.add(input.value);
            else draft.shown.delete(input.value);
          }
        }
        update();
      };
      actions(dialog, {
        close: () => dialog.close(), back: () => { step--; render(); },
        next: () => {
          if (step < 3) { step++; render(); return; }
          Object.assign(atlasPrefs, draft);
          dialog.close();
          const route = chat.current();
          if (route.destination === 'server-guide' && route.params.serverId === atlas && !route.params.page) chat.refresh();
          else go('server-guide', atlas);
        }
      });
      update();
      dialog.querySelector('h2').focus();
    }
    app.append(dialog);
    dialog.showModal();
    render();
  }

  function onboardingChoices(state, key) {
    return `<div class="community-choices">${options.map(item => `<label>${icon(key === 'shown' ? 'hash' : 'compass')}<span><strong>${key === 'shown' ? channelName(item.id) : item.title}</strong><small>${key === 'shown' ? item.description : item.role}</small></span><input type="checkbox" value="${item.id}" ${state[key].has(item.id) ? 'checked' : ''}></label>`).join('')}</div>`;
  }

  function rulesHTML() {
    return `<ol class="community-rules">${rules.map(([title, detail]) => `<li><strong>${title}</strong><p>${detail}</p></li>`).join('')}</ol>`;
  }

  function afterJoin(id) {
    if (id !== atlas || atlasRooms.size) return;
    const server = chat.server(atlas);
    for (const [, ids] of server.groups) {
      for (const room of ids) atlasRooms.set(room, chat.room(room).title);
    }
    const samples = {
      'sky-sketches': ['bea', 'At 80× the terminator looked like a torn edge through Plato. I sketched just that stretch before the clouds came over.'],
      'dark-sky-sites': ['ro', 'The north end of the public reservoir lot still has an open view to the west. Please pack up before the gate closes at ten.']
    };
    for (const [id, [user, text]] of Object.entries(samples)) {
      const room = chat.addServerRoom(atlas, { id: `atlas-${id}`, title: id, group: 'Text Channels', topic: options.find(item => item.id === id).description, messages: [{ user, text }] });
      atlasRooms.set(room.id, id);
    }
    go('server-guide', atlas);
    atlasOnboarding();
  }

  function workspace(root, title, mark, contents) {
    root.innerHTML = `<section class="community-workspace" aria-labelledby="community-workspace-heading"><header class="bar">${icon(mark)}<h1 id="community-workspace-heading">${title}</h1></header><div class="community-work-scroll">${contents}</div></section>`;
  }

  function renderGuide(root, { params }) {
    if (params.page === 'rules' || params.page === 'observing') {
      const isRules = params.page === 'rules';
      workspace(root, 'Server Guide', 'pin', `<article class="community-resource">${button('back', `${icon('left')} Server Guide`)}<h2>${isRules ? 'Community Rules' : 'Keep an observing log'}</h2>${isRules ? rulesHTML() : '<p>Include the date, an approximate location, and sky conditions. Note the telescope or binoculars used and what you could see, not just what you expected to see.</p><p>For sketches, mark the orientation and list the eyepiece magnification. If the subject was faint, say whether it was visible with direct or averted vision.</p>'}</article>`);
      actions(root, { back: () => go('server-guide', atlas) });
      return;
    }
    const tasks = [
      ['rules', 'Read the community rules', 'Learn what to share before posting', 'pin', atlasPrefs.accepted],
      ['log', 'Visit the observing log', '#observing-log', 'hash', atlasPrefs.openedLog],
      ['customize', 'Make the server yours', 'Choose your roles and channels', 'compass', atlasPrefs.accepted]
    ];
    workspace(root, 'Server Guide', 'pin', `<div class="community-guide"><div class="community-sky"><span aria-hidden="true">✧</span></div>
      <div class="community-guide-title"><span aria-hidden="true">✦</span><h2>Night Atlas</h2></div>
      <div class="community-guide-grid"><div><article class="community-welcome"><header>${chat.avatar('ro')}<strong>Ro Vale</strong></header><p>Welcome, ${esc(chat.people.jules.name.split(' ')[0])}! Start with your last clear night—or the clouds that got in the way. If you’re new to observing, the log is a good place to see how we take notes.</p></article>
      <section class="community-tasks"><h3>Get Started <small>${tasks.filter(task => task[4]).length} of ${tasks.length}</small></h3>${tasks.map(([action, title, detail, iconName, done]) => button(action, `${icon(iconName)}<span><strong>${title}</strong><small>${detail}</small></span><i aria-hidden="true" class="${done ? 'done' : ''}">${done ? icon('check') : ''}</i><span class="sr-only">${done ? 'Completed' : 'Not completed'}</span>`, 'community-task')).join('')}</section></div>
      <aside><section><h3>About</h3><p>${esc(chat.server(atlas).description)}</p></section><section><h3>Resources</h3>${button('resource-rules', `${icon('pin')} Community Rules`)}${button('resource-log', `${icon('compass')} Observing field notes`)}</section></aside></div></div>`);
    actions(root, {
      rules: () => atlasPrefs.accepted ? go('server-guide', atlas, 'rules') : atlasOnboarding(),
      log: () => { atlasPrefs.openedLog = true; chat.navigate({ room: chat.server(atlas).entry }); },
      customize: () => atlasPrefs.accepted ? go('channels-and-roles', atlas, 'customize') : atlasOnboarding(),
      'resource-rules': () => go('server-guide', atlas, 'rules'),
      'resource-log': () => go('server-guide', atlas, 'observing')
    });
  }

  function renderChannels(root, { params }) {
    const customizing = params.page === 'customize';
    const draft = new Set(atlasPrefs.interests);
    const tabs = `<div class="community-browse-tabs" aria-label="Channels and Roles">${['Browse Channels', 'Customize'].map((title, index) => `<button type="button" data-community="${index ? 'customize' : 'browse'}" ${Boolean(index) === customizing ? 'aria-current="page"' : ''}>${title}</button>`).join('')}</div>`;
    const contents = customizing ? `<h2>What brings you to Night Atlas?</h2><p>Change the interests that give you roles and recommend channels.</p>${onboardingChoices({ interests: draft }, 'interests')}<div class="community-customize-footer"><span role="status" data-caa-feedback></span>${button('save', 'Save Interests', 'community-primary')}</div>` :
      `<h2>All Channels</h2><p>Check a channel to show it in your sidebar. Unchecked channels are still available here.</p><label class="community-search">${icon('search')}<span class="sr-only">Search channels</span><input type="search" data-caa-search placeholder="Search channels"></label><div class="community-browse-list">${[...atlasRooms].map(([room, id]) => `<article data-caa-channel="${id}">
        <button type="button" data-caa-room="${room}">${icon('hash')}<span><strong>${id}</strong><small>${esc(chat.room(room).topic)}</small></span></button>${id === observing ? '<span class="community-default">Always shown</span>' : `<label><span class="sr-only">Show ${id} in channel list</span><input type="checkbox" value="${id}" ${atlasPrefs.shown.has(id) ? 'checked' : ''}></label>`}</article>`).join('')}<p data-caa-empty hidden>No channels match this search.</p></div>`;
    workspace(root, 'Channels &amp; Roles', 'compass', `<section class="community-browse">${tabs}${contents}</section>`);
    const actionsForPage = {
      browse: () => { if (customizing) go('channels-and-roles', atlas); },
      customize: () => { if (!customizing) go('channels-and-roles', atlas, 'customize'); },
      save: () => {
        for (const { id } of options) {
          if (draft.has(id) && !atlasPrefs.interests.has(id)) atlasPrefs.shown.add(id);
          else if (!draft.has(id) && atlasPrefs.interests.has(id)) atlasPrefs.shown.delete(id);
        }
        atlasPrefs.interests = draft;
        chat.refresh();
        root.querySelector('[data-caa-feedback]').textContent = 'Interests saved.';
        root.querySelector('[data-community="save"]').focus();
      }
    };
    actions(root, actionsForPage);
    for (const input of root.querySelectorAll('input[type="checkbox"]')) input.onchange = () => {
      const set = customizing ? draft : atlasPrefs.shown;
      if (input.checked) set.add(input.value);
      else set.delete(input.value);
      if (!customizing) {
        const value = input.value;
        const query = root.querySelector('[data-caa-search]').value;
        chat.refresh();
        restoreChannelSearch(root, query);
        root.querySelector(`input[value="${value}"]`).focus();
      }
    };
    for (const open of root.querySelectorAll('[data-caa-room]')) open.onclick = () => chat.navigate({ room: open.dataset.caaRoom });
    const search = root.querySelector('[data-caa-search]');
    if (search) search.oninput = () => {
      const rows = [...root.querySelectorAll('[data-caa-channel]')];
      for (const row of rows) row.hidden = !row.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
      root.querySelector('[data-caa-empty]').hidden = rows.some(row => !row.hidden);
    };
  }

  function restoreChannelSearch(root, value) {
    const search = root.querySelector('[data-caa-search]');
    if (search && value != null) {
      search.value = value;
      search.oninput();
    }
  }

  function renderMembers(root, { params: { serverId, person: selectedPerson } }) {
    const editable = hasRoles(serverId) && !preview && activeActor(serverId) === owner;
    const moderation = serverId === lantern && !preview ? chat.moderation : null;
    const rolesFor = item => {
      if (serverId === lantern) return [
        ...(item.person === owner ? ['Owner'] : []),
        ...roleOrder.filter(id => assignment(item.person).includes(id)).map(id => roles[id].name)
      ];
      if (item.person !== 'jules') return [item.role];
      return [item.role, ...selectedOptions(atlasPrefs, 'interests').map(interest => interest.role)];
    };
    const roleNames = serverId === lantern ? ['Owner', ...roleOrder.filter(id => id !== everyone).map(id => roles[id].name)] : [...new Set(memberList(serverId).flatMap(rolesFor))];
    workspace(root, 'Members', 'people', `<section class="community-directory"><div class="community-directory-head"><h2>Members</h2><label class="community-search">${icon('search')}<span class="sr-only">Search members</span><input type="search" placeholder="Search by name or username"></label><label class="sr-only" for="community-filter-role">Filter by role</label><select id="community-filter-role"><option value="">All roles</option>${roleNames.map(role => `<option>${esc(role)}</option>`).join('')}</select></div>
      <div class="community-table-scroll"><table><thead><tr><th scope="col">Name</th><th scope="col">Roles</th>${serverId === atlas ? '<th scope="col">Rules screening</th>' : ''}${moderation ? '<th scope="col">Actions</th>' : ''}</tr></thead><tbody></tbody></table></div><p role="status" class="community-members-count"></p></section>`);
    const search = root.querySelector('input');
    const filter = root.querySelector('select');
    const table = root.querySelector('tbody');
    if (selectedPerson && chat.people[selectedPerson]) search.value = chat.people[selectedPerson].handle;
    function draw() {
      const roster = memberList(serverId);
      const list = roster.filter(item => `${item.name} ${item.handle}`.toLowerCase().includes(search.value.trim().toLowerCase()) && (!filter.value || rolesFor(item).includes(filter.value)));
      table.innerHTML = list.map(item => {
        const { person, name, handle } = item;
        const tags = rolesFor(item).map(name => roleTag(name, Object.values(roles).find(role => role.name === name)?.color ?? 'violet')).join('');
        const picker = editable && person !== owner ? `<details class="community-role-assignment" data-caa-person="${person}"><summary aria-label="Edit roles for ${esc(name)}">Edit roles</summary>${roleOrder.filter(id => id !== everyone).map(id => `<label><input type="checkbox" value="${id}" ${assignment(person).includes(id) ? 'checked' : ''}>${esc(roles[id].name)}</label>`).join('')}</details>` : '';
        return `<tr data-member-row="${person}" tabindex="-1"><td><span class="community-member-name">${chat.avatar(person)}<span><strong>${esc(name)}</strong><small>@${esc(handle)}</small></span></span></td><td>${tags || roleTag('@everyone', 'neutral')}${picker}</td>${serverId === atlas ? `<td>${person === owner && !atlasPrefs.accepted ? 'Awaiting agreement' : 'Agreed'}</td>` : ''}${moderation ? `<td>${moderation.memberAction(serverId, person)}</td>` : ''}</tr>`;
      }).join('');
      root.querySelector('.community-members-count').textContent = list.length ? `Showing ${list.length} of ${roster.length} members` : 'No matching members.';
      for (const picker of table.querySelectorAll('[data-caa-person]')) picker.onchange = () => {
        const person = picker.dataset.caaPerson;
        if (!canAct(serverId, owner, person, 'manageRoles').allowed) return;
        const before = assignment(person);
        const after = [...picker.querySelectorAll('input:checked')].map(input => input.value);
        accessCommit('member-roles', person, [...before], after);
        redraw();
      };
    }
    function redraw() {
      const openPickers = new Set([...table.querySelectorAll('details[open]')].map(details => details.dataset.caaPerson));
      const active = document.activeElement;
      const person = table.contains(active) ? active.closest('[data-member-row]')?.dataset.memberRow : null;
      const scroller = root.querySelector('.community-work-scroll');
      const top = scroller.scrollTop;
      draw();
      for (const picker of table.querySelectorAll('details')) picker.open = openPickers.has(picker.dataset.caaPerson);
      if (person) {
        const row = table.querySelector(`[data-member-row="${person}"]`);
        const control = active.matches('summary') ? row?.querySelector('summary') :
          active.matches('[data-mod-member]') ? row?.querySelector('[data-mod-member]') :
          active.matches('input') && row ? [...row.querySelectorAll('input')].find(input => input.value === active.value) : row;
        (control ?? row ?? search).focus({ preventScroll: true });
      }
      scroller.scrollTop = top;
    }
    refreshMembers = redraw;
    search.oninput = draw;
    filter.onchange = draw;
    draw();
    if (selectedPerson) queueMicrotask(() => root.querySelector(`[data-member-row="${selectedPerson}"]`)?.focus());
  }

  function restoreMemberFilters(root, state) {
    if (!state) return;
    const search = root.querySelector('input');
    const filter = root.querySelector('select');
    search.value = state.query;
    filter.value = state.role;
    search.oninput();
  }

  chat.communityAccess = {
    afterJoin, hasRoles, isPreviewing, canLeaveRoles, mountRoles, roomAccess, syncPreview,
    activeActor, useMemberSession, leaveMemberSession, getAccessState, hasPermission, canAct, resetMemberRole, restoreFromAudit
  };
  chat.addServerRoom(lantern, { id: crew, title: 'crew-room', group: 'Print studio', topic: 'Crew-only shift notes and studio access.', messages: [
    { user: 'noor', text: 'The key is back in the press drawer. Thursday crew: please count the clean blankets before locking up.' },
    { user: 'jules', text: 'I’ll mark the drawer count here after the evening run.' }
  ] });
  const forAtlas = ({ serverId }) => serverId === atlas;
  const sidebar = (id, label, mark, visible) => ({ area: 'server', scope: 'sidebar', label, icon: mark, visible, open: ({ serverId }) => go(id, serverId) });
  chat.register({ id: 'server-guide', title: 'Server Guide', icon: 'pin', render: renderGuide, actions: [sidebar('server-guide', 'Server Guide', 'pin', forAtlas)] });
  chat.register({ id: 'channels-and-roles', title: 'Channels & Roles', icon: 'compass', render: renderChannels, actions: [sidebar('channels-and-roles', 'Channels & Roles', 'compass', forAtlas)],
    capture(root) { return root.querySelector('[data-caa-search]')?.value; },
    restore: restoreChannelSearch
  });
  chat.register({ id: 'community-members', title: 'Members', icon: 'people', render: renderMembers, actions: [sidebar('community-members', 'Members', 'people', ({ serverId }) => serverId === atlas || serverId === lantern)],
    capture(root) { return { query: root.querySelector('input').value, role: root.querySelector('select').value }; }, restore: restoreMemberFilters
  });
  const memberChangeTypes = new Set(['timeout', 'release', 'expired', 'kick', 'rejoin', 'access']);
  document.addEventListener('channelchat:moderation', ({ detail }) => {
    const route = chat.current();
    if (route.destination !== 'community-members' || route.params.serverId !== lantern || !memberChangeTypes.has(detail.type)) return;
    if (detail.type === 'access') {
      chat.refreshNavigation();
      if (!detail.remote && detail.action === 'member-roles') return;
    }
    refreshMembers();
  });
  chat.refresh();
})();
