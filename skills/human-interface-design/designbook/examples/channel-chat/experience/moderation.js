(() => {
  const chat = window.ChannelChat;
  const server = 'lantern';
  const destination = 'moderation-queue';
  const journalPrefix = 'channel-chat-moderation-v2:';
  const access = () => chat.communityAccess;
  const actor = () => chat.actorForServer(server);
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const personName = id => chat.people[id]?.name ?? id;
  const time = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const durations = { 60: '60 seconds', 300: '5 minutes', 600: '10 minutes', 3600: '1 hour', 86400: '1 day', 604800: '1 week' };
  const labels = {
    timeout: 'Time Out', release: 'Remove Timeout', expired: 'Timeout Expired', kick: 'Kick Member',
    invite: 'Create Rejoin Invite', rejoin: 'Accept Rejoin Invite', dismiss: 'Close Referral',
  };
  const categories = ['Harassment', 'Spam or disruption', 'Server rule violation', 'Other'];
  const records = [];
  const recordIds = new Set();
  let storageAvailable = true;

  function remember(entry) {
    if (recordIds.has(entry.id)) return false;
    recordIds.add(entry.id);
    records.push(entry);
    if (records.length > 1 && compare(records.at(-2), entry) > 0) records.sort(compare);
    return true;
  }
  function compare(a, b) {
    return a.at - b.at || a.id.localeCompare(b.id);
  }
  function readEntry(key, value) {
    if (!key?.startsWith(journalPrefix) || !value) return undefined;
    const entry = JSON.parse(value);
    return entry.id === key.slice(journalPrefix.length) ? entry : undefined;
  }
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key?.startsWith(journalPrefix)) continue;
      const entry = readEntry(key, localStorage.getItem(key));
      if (entry) remember(entry);
    }
  } catch { storageAvailable = false; }

  // Referrals and audit events are persisted together; current restrictions are derived from the journal.
  function lastEvent(person, types) {
    return records.findLast(entry => entry.person === person && types.includes(entry.type));
  }
  function isKicked(serverId, person) {
    return serverId === server && lastEvent(person, ['kick', 'rejoin'])?.type === 'kick';
  }
  function timeout(person) {
    const entry = lastEvent(person, ['timeout', 'kick', 'release']);
    return entry?.type === 'timeout' && entry.until > Date.now() ? entry : undefined;
  }
  function canParticipate(serverId, person) {
    return serverId !== server || (!isKicked(server, person) && !timeout(person));
  }
  function canPost(roomId, person) {
    return canParticipate(chat.serverForRoom(roomId), person);
  }
  function publish(entry, remote = false) {
    scheduleExpiry();
    document.dispatchEvent(new CustomEvent('channelchat:moderation', { detail: { ...entry, remote } }));
  }
  function commit(record, beforeNotify) {
    const entry = record.type === 'expired'
      ? { ...record, id: `expiry-${record.previous}` }
      : { ...record, at: Date.now(), id: Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('') };
    if (!remember(entry)) return entry;
    try { localStorage.setItem(journalPrefix + entry.id, JSON.stringify(entry)); }
    catch { storageAvailable = false; }
    beforeNotify?.();
    publish(entry);
    return entry;
  }
  let expiryTimer;
  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    const future = Object.keys(chat.people).map(timeout).filter(Boolean).map(entry => entry.until);
    if (!future.length) return;
    expiryTimer = setTimeout(expireTimeouts, Math.max(1, Math.min(...future) - Date.now()));
  }
  function expireTimeouts() {
    const now = Date.now();
    for (const person of Object.keys(chat.people)) {
      const entry = lastEvent(person, ['timeout', 'kick', 'release']);
      if (entry?.type !== 'timeout' || entry.until > now || recordIds.has(`expiry-${entry.id}`)) continue;
      commit({ type: 'expired', at: entry.until, person, actor: null, reason: 'Scheduled timeout ended.', previous: entry.id });
    }
    scheduleExpiry();
  }

  function hasPermission(permission) {
    return canParticipate(server, actor()) && !access().isPreviewing(server) && access().hasPermission(server, actor(), permission);
  }
  const canReview = () => hasPermission('timeout') || hasPermission('kick');
  function permissionFor(person, verb) {
    if (access().isPreviewing(server)) return { allowed: false, reason: 'Role preview is read-only.' };
    if (!canParticipate(server, actor())) return { allowed: false, reason: 'Your current session is restricted from managing members.' };
    return access().canAct(server, actor(), person, verb === 'release' ? 'timeout' : verb);
  }
  function canReport(message) {
    return !!message && chat.serverForRoom(message.room) === server && message.user !== actor() && !isKicked(server, actor()) && !access().isPreviewing(server);
  }
  function caseById(id) {
    return records.find(entry => entry.type === 'referral' && entry.id === id);
  }
  function resolution(id) {
    return records.findLast(entry => entry.caseId === id && ['timeout', 'kick', 'dismiss'].includes(entry.type));
  }
  const queueRoute = id => ({ destination, params: { serverId: server, ...(id ? { caseId: id } : {}) } });
  const caseCode = id => id.slice(0, 8).toUpperCase();
  const button = (label, attrs, style = '') => `<button type="button" class="mod-button ${style}" ${attrs}>${label}</button>`;
  const safeTime = value => `<time datetime="${new Date(value).toISOString()}">${time(value)}</time>`;
  const workspace = () => document.getElementById('workspace');
  const reportActions = new Set(['timeout', 'release', 'kick']);

  function updateRows(list, entries, render, empty, fallbackFocus) {
    const previous = new Map(Array.from(list.children, row => [row.dataset.modKey, row]));
    const focused = document.activeElement;
    let next = list.firstElementChild;
    const rows = entries.length ? entries : [{ id: '' }];
    for (const entry of rows) {
      const old = previous.get(entry.id);
      previous.delete(entry.id);
      const markup = entry.id ? render(entry) : `<p>${empty}</p>`;
      let row = old;
      if (!old || old.modMarkup !== markup) {
        const template = document.createElement('template');
        template.innerHTML = markup;
        row = template.content.firstElementChild;
        row.dataset.modKey = entry.id;
        row.modMarkup = markup;
        if (old) {
          if (old.open) row.open = true;
          if (old === next) next = row;
          old.replaceWith(row);
          if (old.contains(focused)) (row.querySelector('summary') ?? row).focus({ preventScroll: true });
        }
      }
      if (row !== next) list.insertBefore(row, next);
      next = row.nextElementSibling;
    }
    for (const row of previous.values()) {
      if (row.contains(focused)) fallbackFocus.focus({ preventScroll: true });
      row.remove();
    }
  }
  const storageNote = () => storageAvailable ? 'Saved in this browser.' : 'Saved in this tab only. Closing or reloading it will discard records that could not be saved to the browser.';

  function prompt(title, fields, confirm, trigger, submit, danger = false) {
    const dialog = document.createElement('dialog');
    dialog.className = 'mod-dialog';
    dialog.setAttribute('aria-labelledby', 'mod-dialog-title');
    dialog.innerHTML = `<form><h2 id="mod-dialog-title">${title}</h2>${fields}<p class="mod-error" role="alert"></p><footer>
      ${button('Cancel', 'data-mod-cancel')}<button type="submit" class="mod-button ${danger ? 'mod-danger' : 'mod-primary'}">${confirm}</button></footer></form>`;
    const form = dialog.querySelector('form');
    const error = dialog.querySelector('.mod-error');
    dialog.querySelector('[data-mod-cancel]').onclick = () => dialog.close();
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (trigger?.isConnected && !document.querySelector('.mod-dialog[open]')) trigger.focus({ preventScroll: true });
    });
    form.onsubmit = event => {
      event.preventDefault();
      const result = submit(new FormData(form));
      if (typeof result === 'string') { error.textContent = result; return; }
      dialog.close();
      result?.();
    };
    document.body.append(dialog);
    dialog.showModal();
    (dialog.querySelector('[autofocus]') ?? dialog.querySelector('[data-mod-cancel]')).focus();
    return form;
  }

  function evidence(entry) {
    return `<blockquote class="mod-evidence"><div><strong>${esc(entry.author ?? personName(entry.person))}</strong><span>${esc(entry.messageTime)}</span></div><p>${esc(entry.messageText || 'Attachment or non-text message')}</p></blockquote>`;
  }
  function openReport(id, trigger) {
    const message = chat.message(id);
    if (!canReport(message)) return;
    const existing = records.findLast(entry => entry.type === 'referral' && entry.messageId === id && entry.actor === actor());
    if (existing && !resolution(existing.id)) {
      prompt('Referral already exists', '<p>This message is already in the local server evidence queue.</p>', 'Done', trigger, () => undefined);
      return;
    }
    const room = chat.room(message.room);
    const reporter = actor();
    const snapshot = { person: message.user, actor: reporter, author: personName(message.user), roomId: room.id,
      channel: room.title, messageId: id, messageText: message.text, messageTime: `${message.day} · ${message.time}` };
    prompt('Refer message to server moderators', `<p>This example saves a copy for Lantern Workshop’s local moderators. It does not send a platform Trust &amp; Safety report, and no action is taken automatically.</p>
      ${evidence(snapshot)}<label>Reason<select name="category" required autofocus><option value="">Choose a reason</option>${categories.map(item => `<option>${item}</option>`).join('')}</select></label>
      <label>Context for moderators<textarea name="note" maxlength="512" rows="3" placeholder="What should the moderators know?"></textarea></label>`, 'Save Referral', trigger, data => {
      if (actor() !== reporter || !canReport(chat.message(id))) return 'This message is no longer available for referral.';
      const saved = commit({ type: 'referral', ...snapshot, category: data.get('category'), note: data.get('note').trim() });
      return () => prompt('Referral saved', `<p>Referral #${caseCode(saved.id)} is ready for local server moderators. ${storageNote()}</p>`,
        canReview() ? 'Open Evidence Queue' : 'Done', trigger, () => canReview() ? () => chat.navigate(queueRoute(saved.id)) : undefined);
    });
  }

  function memberAction(serverId, person) {
    if (serverId !== server) return '';
    const active = timeout(person);
    const status = active ? `<span class="mod-timeout">Timed out until ${safeTime(active.until)}</span>` : '';
    if (person === actor()) return status || '<span class="mod-muted">You</span>';
    if (!canReview()) return status;
    const canTimeout = permissionFor(person, active ? 'release' : 'timeout');
    const canKick = permissionFor(person, 'kick');
    if (!canTimeout.allowed && !canKick.allowed) return `${status}<span class="mod-muted">${esc(canTimeout.reason || canKick.reason || 'No moderation actions')}</span>`;
    return `<div class="mod-member-actions">${status}${button('Moderate', `data-mod-member="${esc(person)}" aria-label="Moderate ${esc(personName(person))}" aria-haspopup="dialog"`)}</div>`;
  }
  function caseForMember(person) {
    const current = chat.current();
    const selected = caseById(current.params?.caseId);
    if (selected?.person === person && !resolution(selected.id)) return selected;
    return records.findLast(entry => entry.type === 'referral' && entry.person === person && !resolution(entry.id));
  }
  function openMember(person, trigger) {
    const selected = caseForMember(person);
    const active = timeout(person);
    const verbs = [active ? 'release' : 'timeout', 'kick'];
    const target = esc(personName(person));
    const fields = `<p>Acting as <strong>${esc(personName(actor()))}</strong> in Lantern Workshop.</p>
      ${selected ? `<p>Evidence: referral #${caseCode(selected.id)} · ${esc(selected.category)} · #${esc(selected.channel)}</p>${evidence(selected)}` : ''}
      ${active ? `<p>Current timeout ends ${safeTime(active.until)}. Reason: ${esc(active.reason)}</p>` : ''}
      <fieldset><legend>Action</legend>${verbs.map(verb => {
        const { allowed, reason } = permissionFor(person, verb);
        return allowed ? `<label class="mod-choice"><input type="radio" name="verb" value="${verb}" required> ${labels[verb]}</label>` :
          `<p class="mod-muted">${labels[verb]} unavailable: ${esc(reason || 'Missing permission')}</p>`;
      }).join('')}</fieldset>
      <div data-mod-verb-fields hidden></div>`;
    const form = prompt(`Moderate ${target}`, fields, 'Confirm Action', trigger, data => {
      const verb = data.get('verb');
      if (!reportActions.has(verb)) return 'Choose an action.';
      const result = permissionFor(person, verb);
      if (!result.allowed) return result.reason || 'Your current role cannot perform this action.';
      if (!chat.membership.membersFor(chat.server(server)).some(member => member.person === person)) return 'This person is no longer a member.';
      if ((verb === 'release' && !timeout(person)) || (verb === 'timeout' && timeout(person))) return 'The timeout changed. Close and reopen this menu for the current state.';
      const reason = data.get('reason')?.trim() || '';
      if (verb !== 'release' && !reason) return 'Enter a reason for the audit log.';
      const seconds = Number(data.get('duration'));
      if (verb === 'timeout' && !Object.hasOwn(durations, seconds)) return 'Choose a timeout duration.';
      commit({ type: verb, actor: actor(), person, reason, ...(verb === 'timeout' ? { seconds, until: Date.now() + seconds * 1000 } : {}),
        ...(selected && verb !== 'release' ? { caseId: selected.id } : {}) });
      return () => {
        const summary = document.getElementById('status');
        summary.textContent = verb === 'kick' ? `${personName(person)} was removed from the server. Message history is unchanged.` :
          verb === 'release' ? `${personName(person)} can participate again where their role allows.` : `${personName(person)} timed out for ${durations[seconds]}.`;
        (workspace().querySelector(`[data-mod-member="${CSS.escape(person)}"]`) ?? workspace().querySelector('h1, input'))?.focus();
      };
    }, true);
    form.querySelector('[type=submit]').disabled = true;
    form.addEventListener('change', event => {
      if (event.target.name !== 'verb') return;
      const verb = event.target.value;
      const section = form.querySelector('[data-mod-verb-fields]');
      const reason = form.elements.reason?.value ?? '';
      section.hidden = false;
      section.innerHTML = verb === 'timeout' ? `<p>${target} can read accessible channels, but can’t send messages or join voice during timeout.</p><label>Duration<select name="duration">${Object.entries(durations).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>` :
        verb === 'kick' ? `<p>${target} will be removed from Lantern Workshop. Existing messages stay. They can return by accepting a new invite.</p>` :
          `<p>Allow ${target} to participate again wherever their server role permits.</p>`;
      section.insertAdjacentHTML('beforeend', `<label>Reason${verb === 'release' ? ' (optional)' : ''}<textarea name="reason" maxlength="512" rows="3" ${verb === 'release' ? '' : 'required'}>${esc(reason)}</textarea></label>`);
      const confirm = form.querySelector('[type=submit]');
      confirm.disabled = false;
      confirm.textContent = labels[verb];
    });
  }

  function renderQueue(root, route) {
    let id = route.params?.caseId;
    let filter = 'open';
    const layout = document.createElement('section');
    layout.className = 'mod-workspace';
    layout.innerHTML = `<header class="bar mod-bar">${chat.icon('flag')}<h1>Moderator Evidence Queue</h1></header><div class="mod-scroller">
      <div class="mod-intro"><h2>Lantern Workshop</h2><p>Local server referrals. This queue is a design inference, not the platform’s Trust &amp; Safety reporting system.</p><p class="mod-storage"></p>
      <label class="mod-filter">Status<select><option value="open">Open</option><option value="closed">Closed</option><option value="all">All</option></select></label></div>
      <div class="mod-grid"><nav aria-label="Referrals" class="mod-queue-list"></nav><section class="mod-case" aria-label="Selected referral"></section></div></div>`;
    root.append(layout);
    const list = layout.querySelector('.mod-queue-list');
    const panel = layout.querySelector('.mod-case');
    const select = layout.querySelector('select');
    let shownPanel = '';
    function showPanel(markup) {
      if (shownPanel === markup) return;
      shownPanel = markup;
      const focused = panel.contains(document.activeElement) ? document.activeElement : null;
      panel.innerHTML = markup;
      if (focused) {
        const replacement = [...panel.querySelectorAll('[data-mod-queue]')].find(button => button.dataset.modQueue === focused.dataset.modQueue);
        (replacement ?? list.querySelector('[aria-current]') ?? select).focus({ preventScroll: true });
      }
    }
    function draw() {
      layout.querySelector('.mod-storage').textContent = storageNote();
      if (!canReview()) {
        layout.querySelector('.mod-intro p').textContent = 'This moderator workspace is not available to your current role.';
        select.disabled = true;
        list.replaceChildren();
        showPanel('');
        return;
      }
      select.disabled = false;
      const cases = records.filter(entry => entry.type === 'referral' && (filter === 'all' || (filter === 'closed') === Boolean(resolution(entry.id)))).reverse();
      const selected = cases.find(entry => entry.id === id) ?? cases[0];
      id = selected?.id;
      updateRows(list, cases, entry => `<button type="button" data-mod-case="${entry.id}" ${id === entry.id ? 'aria-current="true"' : ''}>
        <span><strong>${esc(entry.category)}</strong><small>#${caseCode(entry.id)}</small></span><small>${esc(entry.author)} · #${esc(entry.channel)}</small></button>`, 'No referrals match this filter.', select);
      if (!selected) { showPanel('<p>There is no referral to review.</p>'); return; }
      const outcome = resolution(id);
      const live = chat.message(selected.messageId);
      const member = chat.membership.membersFor(chat.server(server)).some(({ person }) => person === selected.person);
      showPanel(`<h2>Referral #${caseCode(id)}</h2><p class="mod-muted">${esc(selected.category)} · #${esc(selected.channel)} · ${safeTime(selected.at)}</p>
        ${evidence(selected)}<p>${selected.note ? esc(selected.note) : 'No additional context was provided.'}</p>
        <p class="mod-muted">Referred by ${esc(personName(selected.actor))}. This is a snapshot from submission.</p>
        ${outcome ? `<p class="mod-outcome">Closed · ${labels[outcome.type]} by ${esc(personName(outcome.actor))} — ${safeTime(outcome.at)}</p>` : ''}
        <div class="mod-buttons">${live ? button('Jump to Message', 'data-mod-queue="jump"') : '<span class="mod-muted">Original message is unavailable.</span>'}
          ${member ? button('Open in Members', 'data-mod-queue="members"', 'mod-primary') : '<span class="mod-muted">Sender is no longer a member.</span>'}
          ${!outcome ? button('Close Without Action', 'data-mod-queue="dismiss"') : ''}</div>`);
    }
    select.onchange = () => { filter = select.value; draw(); };
    layout.onclick = event => {
      const control = event.target.closest('button');
      if (!control) return;
      if (control.dataset.modCase) { id = control.dataset.modCase; draw(); list.querySelector('[aria-current]').focus(); return; }
      const entry = caseById(id);
      if (!entry) return;
      if (control.dataset.modQueue === 'jump') chat.jump(entry.messageId);
      if (control.dataset.modQueue === 'members') chat.navigate({ destination: 'community-members', params: { serverId: server, person: entry.person, caseId: entry.id } });
      if (control.dataset.modQueue === 'dismiss') prompt('Close referral without action?', '<label>Review note<textarea name="reason" required maxlength="512" rows="3" autofocus></textarea></label>', 'Close Referral', control, data => {
        if (!canReview() || resolution(entry.id)) return 'This referral is no longer open for you.';
        const reason = data.get('reason').trim();
        if (!reason) return 'Enter a review note.';
        commit({ type: 'dismiss', actor: actor(), person: entry.person, reason, caseId: entry.id });
        return () => select.focus({ preventScroll: true });
      });
    };
    layout.modDraw = draw;
    layout.modCapture = () => ({ id, filter, scroll: layout.querySelector('.mod-scroller').scrollTop });
    layout.modRestore = saved => { if (!saved) return; ({ id, filter } = saved); select.value = filter; draw(); layout.querySelector('.mod-scroller').scrollTop = saved.scroll; };
    if (resolution(id)) { filter = 'closed'; select.value = filter; }
    draw();
  }

  function inviteFor(person) {
    const last = lastEvent(person, ['kick', 'invite', 'rejoin']);
    return last?.type === 'invite' ? last : undefined;
  }
  function openRecovery(person, trigger, invite) {
    const target = esc(personName(person));
    if (invite) {
      prompt('Rejoin Lantern Workshop', `<p>Recipient preview · <strong>${target}</strong></p><p>This local invitation was created by ${esc(personName(invite.actor))}. Accepting it restores membership with the default member role. The kick remains in the audit log.</p>`, `Accept Invite as ${target}`, trigger, () => {
        if (!isKicked(server, person) || inviteFor(person)?.id !== invite.id) return 'This invitation is no longer active.';
        commit({ type: 'rejoin', actor: person, person, invitation: invite.id, reason: 'Accepted the local rejoin invitation.' }, () => access().resetMemberRole(server, person));
        return () => {
          document.getElementById('status').textContent = `${personName(person)} rejoined Lantern Workshop. ${storageNote()}`;
          document.querySelector('.mod-audit h2')?.focus();
        };
      });
    } else {
      prompt(`Invite ${target} back?`, '<p>Creating an invitation does not restore membership. The recipient must accept it to rejoin.</p>', 'Create Rejoin Invite', trigger, () => {
        if (!hasPermission('kick') || !isKicked(server, person) || inviteFor(person)) return 'An invitation cannot be created for this member now.';
        commit({ type: 'invite', actor: actor(), person, reason: 'Created a local rejoin invitation.' });
        return () => document.querySelector(`.mod-audit [data-mod-recovery="${CSS.escape(person)}"]`)?.focus();
      });
    }
  }

  function auditChange(entry) {
    const { roles } = access().getAccessState(server);
    const roleName = id => roles[id]?.name ?? 'Unknown role';
    const roleList = (ids, separator) => ids.map(roleName).join(separator) || 'None';
    const comparison = (before, after) => `<dl><dt>Before</dt><dd>${esc(before)}</dd><dt>After</dt><dd>${esc(after)}</dd></dl>`;
    if (entry.action === 'role-order') {
      return ['Changed Role Order', 'Role hierarchy', comparison(roleList(entry.before, ' › '), roleList(entry.after, ' › '))];
    }
    if (entry.action === 'member-roles') {
      return ['Changed Member Roles', personName(entry.target), comparison(roleList(entry.before, ', '), roleList(entry.after, ', '))];
    }
    if (entry.action === 'channel-overwrite') {
      const channel = chat.room(entry.target.roomId)?.title;
      const target = `${channel ? `#${channel}` : 'Private channel'} · ${roleName(entry.target.roleId)}`;
      const names = { view: 'View Channel', post: 'Send Messages' };
      const states = { inherit: 'Inherit', allow: 'Allow', deny: 'Deny' };
      const rows = Object.entries(names).filter(([key]) => entry.before[key] !== entry.after[key]).map(([key, name]) =>
        `<tr><th scope="row">${name}</th><td>${states[entry.before[key]] ?? 'Not recorded'}</td><td>${states[entry.after[key]] ?? 'Not recorded'}</td></tr>`).join('');
      return ['Changed Channel Permissions', target, `<table class="mod-permission-changes" aria-label="Permission changes">
        <thead><tr><th scope="col">Permission</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>${rows}</tbody></table>`];
    }
    return ['Changed Server Access', 'Lantern Workshop', '<p>Change details are unavailable for this entry.</p>'];
  }

  function mountAudit(root, serverId) {
    if (serverId !== server) return false;
    root.innerHTML = `<section class="mod-audit"><h2 id="mod-audit-title" tabindex="-1">Audit Log</h2><p class="mod-muted mod-storage"></p>
      <label class="mod-filter">Action<select><option value="">All Actions</option><option value="timeouts">Timeouts</option><option value="membership">Membership</option><option value="access">Roles &amp; Access</option><option value="dismiss">Closed Referrals</option></select></label><div class="mod-audit-rows"></div></section>`;
    const audit = root.querySelector('.mod-audit');
    const filter = audit.querySelector('select');
    const list = audit.querySelector('.mod-audit-rows');
    function draw() {
      audit.querySelector('.mod-storage').textContent = storageNote();
      if (!hasPermission('viewAuditLog')) {
        filter.disabled = true;
        list.textContent = 'You do not have permission to view the audit log with your current role.';
        return;
      }
      filter.disabled = false;
      const groups = { timeouts: ['timeout', 'release', 'expired'], membership: ['kick', 'invite', 'rejoin'], access: ['access'], dismiss: ['dismiss'] };
      const rows = records.filter(entry => entry.type !== 'referral' && (!filter.value || groups[filter.value].includes(entry.type))).reverse();
      updateRows(list, rows, entry => {
        const [title, target, changeDetails] = entry.type === 'access' ? auditChange(entry) : [labels[entry.type], personName(entry.person), ''];
        const recovery = entry.type === 'kick' && isKicked(server, entry.person) && lastEvent(entry.person, ['kick'])?.id === entry.id && hasPermission('kick');
        const invite = recovery && inviteFor(entry.person);
        return `<details class="mod-entry" data-mod-entry="${entry.id}"><summary><span><strong>${esc(title)}</strong><small>${esc(entry.actor ? personName(entry.actor) : 'Local clock')} → ${esc(target)}</small></span>${safeTime(entry.at)}</summary>
          <div class="mod-entry-body">${changeDetails || `<p>${esc(entry.reason || 'No reason specified.')}</p>`}${entry.until ? `<p>Duration: ${durations[entry.seconds]} · Ends ${safeTime(entry.until)}</p>` : ''}
          ${entry.caseId ? button(`View Referral #${caseCode(entry.caseId)}`, `data-mod-audit-case="${entry.caseId}"`) : ''}
          ${entry.type === 'timeout' && timeout(entry.person)?.id === entry.id && permissionFor(entry.person, 'release').allowed ? button('Remove Timeout in Members', `data-mod-audit-member="${esc(entry.person)}"`) : ''}
          ${recovery ? button(invite ? 'Open Recipient Preview' : 'Create Rejoin Invite', `data-mod-recovery="${esc(entry.person)}"`) : ''}</div></details>`;
      }, 'No actions have been recorded for this filter.', filter);
    }
    filter.onchange = draw;
    audit.onclick = event => {
      const control = event.target.closest('button');
      if (!control) return;
      const { modAuditCase, modAuditMember, modRecovery } = control.dataset;
      if (modAuditCase || modAuditMember) {
        root.closest('dialog')?.close();
        if (modAuditCase) chat.navigate(queueRoute(modAuditCase));
        else chat.navigate({ destination: 'community-members', params: { serverId: server, person: modAuditMember } });
      }
      if (modRecovery) openRecovery(modRecovery, control, inviteFor(modRecovery));
    };
    audit.modDraw = draw;
    draw();
    return true;
  }

  chat.moderation = { canReport, openReport, canPost, canParticipate, isKicked, memberAction, mountAudit,
    canViewAudit: serverId => serverId === server && hasPermission('viewAuditLog'),
    canPreviewMember: person => !isKicked(server, person), timeoutUntil: person => timeout(person)?.until };
  access().restoreFromAudit(records);
  chat.register({ id: destination, title: 'Moderator Evidence Queue', icon: 'flag', render: renderQueue,
    actions: [{ area: 'server', scope: 'sidebar', label: 'Moderator Queue', icon: 'flag', visible: ({ serverId }) => serverId === server && canReview(), open: () => chat.navigate(queueRoute()) }],
    capture: root => root.querySelector('.mod-workspace')?.modCapture(),
    restore: (root, saved) => root.querySelector('.mod-workspace')?.modRestore(saved),
  });
  document.addEventListener('click', event => {
    const control = event.target.closest('[data-mod-member]');
    if (control) openMember(control.dataset.modMember, control);
  });
  document.addEventListener('channelchat:moderation', () => {
    workspace().querySelector('.mod-workspace')?.modDraw();
    document.querySelector('.mod-audit')?.modDraw();
  });
  document.addEventListener('channelchat:access-commit', ({ detail }) => {
    if (detail.serverId === server) commit({ type: 'access', actor: detail.actor, action: detail.action, target: detail.target, before: detail.before, after: detail.after });
  });
  window.addEventListener('storage', event => {
    if (!event.key?.startsWith(journalPrefix) || !event.newValue) return;
    const entry = readEntry(event.key, event.newValue);
    if (!entry || !remember(entry)) return;
    if (entry.type === 'access' || entry.type === 'rejoin') access().restoreFromAudit(records);
    publish(entry, true);
  });
  expireTimeouts();
})();
