(() => {
  'use strict';
  const SQ = window.SQ;
  const {S} = SQ;
  const root = document.getElementById('sq-thread');
  const h = value => SQ.escape(String(value ?? ''));
  const icons = {
    more:'<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    clock:'<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2 2M3 6l3-3m15 3-3-3"/>',
    pause:'<path d="M9 6v12m6-12v12"/>',
    down:'<path d="m6 9 6 6 6-6"/>', left:'<path d="M19 12H5m6-6-6 6 6 6"/>',
    inbox:'<path d="M3 13 6 6h12l3 7v5H3zM3 13h5l2 2h4l2-2h5"/>',
    ticket:'<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zm11 1v2m0 2v2m0 2v2"/>',
    follow:'<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3"/>',
    plus:'<path d="M12 5v14M5 12h14"/>', check:'<path d="m5 12 4 4L19 6"/>',
    reply:'<path d="m9 6-6 6 6 6m-6-6h10a7 7 0 0 1 7 7"/>',
    all:'<path d="m7 6-5 6 5 6m6-12-5 6 5 6m-5-6h6a7 7 0 0 1 7 7"/>',
    forward:'<path d="m15 6 6 6-6 6m6-6H11a7 7 0 0 0-7 7"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    clip:'<path d="m9 15 7-7a2.1 2.1 0 0 1 3 3l-9 9a4 4 0 0 1-6-6l9-9a2.8 2.8 0 0 1 4 0"/>',
    at:'<circle cx="12" cy="12" r="3"/><path d="M15 9v5c0 3 5 2 5-2a8 8 0 1 0-3 6"/>',
    link:'<path d="m10 7 2-2a4 4 0 1 1 6 6l-2 2m-2 4-2 2a4 4 0 1 1-6-6l2-2m1 4 6-6"/>',
    note:'<path d="M4 5h16v11H9l-5 4z"/>', history:'<path d="M3 4v5h5M3 9a9 9 0 1 1 1 8m8-9v5l3 2"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>', book:'<path d="M3 5h6a3 3 0 0 1 3 3v12a4 4 0 0 0-4-2H3zm18 0h-6a3 3 0 0 0-3 3v12a4 4 0 0 1 4-2h5z"/>',
    template:'<path d="M4 4h16v16H4zm4 5h8m-8 4h8m-8 4h4"/>', trash:'<path d="M4 6h16m-14 0 1 14h10l1-14M9 6V3h6v3m-5 4v6m4-6v6"/>',
    smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0M9 9h.01M15 9h.01"/>', expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>'
  };
  const ico = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  const button = (action, label, body = h(label), cls = '', value = '') => `<button type="button" class="sq-c-btn ${cls}" data-c="${action}" data-value="${h(value)}" aria-label="${h(label)}">${body}</button>`;
  const iconButton = (action, label, icon, value) => button(action, label, ico(icon), 'sq-c-icon', value);
  const picker = (name, label, body, cls = '') => button('menu', label, body, cls, name).replace(' aria-label=', ` aria-expanded="${ui.menu?.name === name}" aria-controls="sq-c-popup" aria-label=`);
  const options = (action, label, value, active = false, icon = '', due) => `<button type="button" class="sq-c-option" data-c="${action}" data-value="${h(value)}"${active ? ' aria-current="true"' : ''}>${icon}<span>${h(label)}</span>${due ? `<time datetime="${h(due)}">${h(when(due))}</time>` : ''}${active ? ico('check') : ''}</button>`;
  const modes = {reply:'Reply', all:'Reply all', forward:'Forward', new:'New message'};
  const kinds = {email:'New message', discussion:'New discussion', task:'New task'};
  const statusIcon = status => `<i aria-hidden="true" class="sq-c-dot sq-c-${status}">${status === 'resolved' ? ico('check') : status === 'waiting' ? ico('pause') : ''}</i>`;
  function defaultSend(t) {
    const status = SQ.resolveTicketStatus(t.inbox,S.settings.defaultSend);
    return status && status.id === status.category ? status : SQ.resolveTicketStatus(t.inbox,'resolved');
  }
  const dateTime = new Intl.DateTimeFormat('en', {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const when = date => date ? dateTime.format(new Date(date)) : '';
  const deadlineTime = new Intl.DateTimeFormat('en', {year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const deadline = date => deadlineTime.format(new Date(date));
  const address = value => Array.isArray(value) ? value.join(', ') : String(value ?? '');
  const parts = value => address(value).split(/[,;]/).map(part => part.trim()).filter(Boolean);
  const now = () => new Date(SQ.now()).toISOString();
  const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const ticket = id => S.tickets.find(t => t.id === id);
  const contact = id => S.contacts.find(c => c.id === id);
  const teammate = id => S.teammates.find(t => t.id === id);
  const inboxes = () => SQ.inboxes ?? [];
  const inboxName = id => inboxes().find(i => i.id === id)?.name ?? id ?? 'Support';
  const sender = t => inboxes().find(i => i.id === t.inbox)?.email ?? `${inboxName(t.inbox).toLowerCase().replace(/[^a-z0-9]+/g, '.')}@example.com`;
  const find = () => ticket(S.selected);
  const working = () => ticket(ui.newId) ?? find();
  const editable = t => t && !t.trashed && !t.spam && !t.mergedInto;
  const outgoing = e => e.kind === 'incoming' || e.kind === 'outgoing';
  const activeMail = t => S.replies[t.id]?.active;
  const activeDraft = t => S.replies[t.id]?.modes[activeMail(t)];
  const hasDraft = d => d && (d.dirty || d.body.trim() || d.attachments?.length);
  const newNote = () => ({body:'',mentions:[],attachments:[]});
  const ui = {menu:null, dialog:null, newId:null, openNotes:new Set(), history:new Set(), scroll:new Map(), lastThread:null, mentionIndex:0, forceMention:false, noteLarge:false};

  function avatar(name) {
    const words = String(name || '?').trim().split(/\s+/);
    const initials = words.slice(0, 2).map(w => w[0]).join('').toUpperCase();
    return `<span class="sq-c-avatar" aria-hidden="true">${h(initials)}</span>`;
  }
  function text(value) {
    const str = String(value ?? '');
    const q = S.search?.active && String(S.search.query ?? '').trim().toLowerCase();
    if (!q) return h(str);
    const lower = str.toLowerCase();
    let result = '', offset = 0, match;
    while ((match = lower.indexOf(q, offset)) !== -1) {
      result += `${h(str.slice(offset, match))}<mark>${h(str.slice(match, match + q.length))}</mark>`;
      offset = match + q.length;
    }
    return result + h(str.slice(offset));
  }
  function href(fragment) {
    const link = new URL(location.href);
    link.hash = fragment;
    return link.href;
  }
  function publicArticle(a) {
    return a?.access === 'public' && a.status === 'published';
  }
  function renderBody(value, comment) {
    const token = /(https?:\/\/[^\s<>]+|file:\/\/[^\s<>]+|(?:\*\*[^*\n]+\*\*|_[^_\n]+_)|@[\p{L}\p{N}._-]+)/gu;
    return String(value ?? '').split(token).map((part, i) => {
      if (!(i % 2)) return text(part);
      if (/^https?:\/\//.test(part)) {
        const url = part.replace(/[),.!?]+$/, '');
        return `<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${text(url)}</a>${text(part.slice(url.length))}`;
      }
      if (part.startsWith('file://')) {
        const article = S.articles.find(a => href(`article=${encodeURIComponent(a.id)}`) === part && publicArticle(a));
        return article ? button('article-preview', article.title, h(article.title), 'sq-c-text-link', article.id) : text(part);
      }
      if (part[0] === '@') return comment ? `<span class="sq-c-mention">${text(part)}</span>` : text(part);
      if (part.startsWith('**')) return `<strong>${text(part.slice(2, -2))}</strong>`;
      return `<em>${text(part.slice(1, -1))}</em>`;
    }).join('');
  }
  function activity(t, body, author = 'me') {
    const e = {kind:'activity',author,body,date:now()};
    t.events.push(e);
    return e;
  }
  function show(action, value, cursor) {
    const scope = root.querySelector('.sq-c-new-overlay') ?? root;
    const el = [...scope.querySelectorAll(`[data-c="${action}"]`)].find(b => value === undefined || b.dataset.value === value);
    (el ?? scope.querySelector('.sq-c-subject'))?.focus({preventScroll:true});
    if (el?.closest('.sq-c-scroll, .sq-c-new-overlay')) el.scrollIntoView({block:'nearest'});
    if (cursor && el?.setSelectionRange) el.setSelectionRange(...cursor);
  }
  function currentCaret() {
    const el = document.activeElement;
    return root.contains(el) && el.dataset.c && typeof el.selectionStart === 'number'
      ? [el.dataset.c, el.dataset.value, [el.selectionStart, el.selectionEnd]] : null;
  }
  function commit(notice, focus, global = true) {
    ui.menu = null;
    SQ.save();
    if (global) SQ.render(); else SQ.thread();
    if (notice) SQ.notice(notice);
    if (focus && S.product === 'inbox' && root.getClientRects().length) show(...focus);
  }
  function assign(id, ownerId) {
    const t = ticket(id);
    if (!editable(t)) return;
    if (t.owner === ownerId || (!t.owner && !ownerId)) { closeMenu(true); return; }
    const previous = t.owner;
    t.owner = ownerId || null;
    if (previous === 'me' && t.owner !== 'me' && S.settings.unsubscribeOnUnassign) t.subscribed = false;
    const result = t.owner ? `Assigned to ${teammate(t.owner)?.name ?? t.owner}` : 'Unassigned';
    activity(t, result);
    commit(result, ['menu','assign']);
  }
  SQ.assign = assign;

  function storage(t) {
    return S.replies[t.id] ??= {active:null,modes:{}};
  }
  function draftDefaults(t, mode, source) {
    const person = contact(t.contact);
    const message = source ?? t.events.findLast(outgoing);
    const from = sender(t);
    const subject = mode === 'new' ? t.subject : mode === 'forward'
      ? `Fwd: ${t.subject.replace(/^Fwd:\s*/i, '')}` : `Re: ${t.subject.replace(/^Re:\s*/i,'')}`;
    const sourceAuthor = contact(message?.author) ?? (message?.kind === 'incoming' ? person : undefined);
    const primary = message?.kind === 'outgoing' ? address(message.to) : sourceAuthor?.email ?? '';
    const quoted = mode === 'forward' && message ? `\n\n---------- Forwarded message ---------\nFrom: ${sourceAuthor?.email ?? teammate(message.author)?.name ?? message.author}\nDate: ${when(message.date)}\nSubject: ${message.subject ?? t.subject}\nTo: ${address(message.to) || inboxName(t.inbox)}\n\n${message.body}` : '';
    return {
      from, to:mode === 'forward' ? '' : mode === 'new' ? person?.email ?? '' : primary,
      cc:mode === 'all' ? [...new Set([...parts(message?.to), ...parts(message?.cc)])].filter(v => !parts(primary).includes(v) && v !== from && v.includes('@')).join(', ') : '',
      bcc:'', showCc:mode === 'all', showBcc:false, showSubject:mode === 'new' || mode === 'forward', subject,
      body:quoted, attachments:mode === 'forward' ? [...(message?.attachments ?? [])] : [], dirty:false
    };
  }
  function startReply(t, mode, msg) {
    if (!editable(t)) return;
    const s = storage(t);
    if (s.scheduled) {
      SQ.notice('Edit or cancel the scheduled message before composing another reply.');
      return;
    }
    s.active = mode;
    s.modes[mode] ??= draftDefaults(t, mode, msg);
    commit(null, [mode === 'forward' || mode === 'new' && !s.modes[mode].to ? 'mail-to' : 'mail-body'], false);
  }
  SQ.compose = (kind = 'email', contactId) => {
    if (ui.newId) return show(ticket(ui.newId).kind === 'email' ? 'mail-body' : 'new-subject');
    const id = `SQ-${uid().slice(0, 8).toUpperCase()}`;
    const home = inboxes().find(i => i.name === 'Support')?.id ?? inboxes()[0]?.id ?? 'Support';
    const inbox = (kind === 'email' ? S.settings.defaultChannel : null) || find()?.inbox || home;
    const t = {id,kind,subject:'',contact:contactId ?? null,inbox,owner:null,status:'open',tags:[],events:[],unread:false,subscribed:false,date:now(),snooze:null,trashed:false,spam:false,fields:{},draftOnly:true};
    S.tickets.unshift(t);
    ui.newId = id;
    ui.composeOrigin = {pane:S.pane,panel:S.panel,selected:S.selected};
    S.panel = null;
    S.pane = 'thread';
    if (kind === 'email') {
      const entry = storage(t);
      entry.active = 'new';
      entry.modes.new = draftDefaults(t, 'new');
    }
    if (S.product !== 'inbox') SQ.product('inbox');
    commit(null, [kind === 'email' ? contactId ? 'mail-subject' : 'mail-to' : 'new-subject']);
  };
  function articleInsert(t, a) {
    if (!editable(t) || !['email','chat'].includes(t.kind) || !publicArticle(a)) {
      SQ.notice('Only published public articles can be inserted into customer messages.');
      return;
    }
    const s = storage(t);
    if (s.scheduled) { SQ.notice('Edit the scheduled message before inserting an article.'); return; }
    s.active ||= t.draftOnly ? 'new' : 'reply';
    const draft = s.modes[s.active] ??= draftDefaults(t, s.active);
    draft.body += `${draft.body ? '\n\n' : ''}${a.title}: ${/^https?:\/\//.test(a.url ?? '') ? a.url : href(`article=${encodeURIComponent(a.id)}`)}`;
    draft.dirty = true;
    commit('Article link inserted', ['mail-body','',[draft.body.length,draft.body.length]], false);
  }
  SQ.insertArticle = id => articleInsert(working(), S.articles.find(a => a.id === id));

  function sheetPreview(file) {
    const prefix = 'data:text/csv;charset=utf-8,';
    if (!file.data?.startsWith(prefix)) return '';
    const csv = decodeURIComponent(file.data.slice(prefix.length));
    if (csv.includes('"')) return '';
    const [columns, ...rows] = csv.trimEnd().split(/\r?\n/);
    const header = columns.split(',').map(value => `<th scope="col">${h(value)}</th>`).join('');
    const cells = row => row.split(',').map(value => value ? `<td>${h(value)}</td>` : '<td class="sq-c-blank" aria-label="Empty">—</td>').join('');
    return `<table aria-label="${h(file.name)}"><thead><tr>${header}</tr></thead><tbody>${rows.map(row => `<tr>${cells(row)}</tr>`).join('')}</tbody></table>`;
  }
  function attachmentMarkup(files, remove, eventIndex) {
    if (!files?.length) return '';
    return `<ul class="sq-c-files">${files.map((file, i) => {
      const name = typeof file === 'string' ? file : file.name;
      const sheet = remove ? '' : sheetPreview(file);
      return `<li${sheet ? ' class="sq-c-sheet"' : ''}>${sheet}${ico('clip')}${file.data ? `<a href="${h(file.data)}" download="${h(name)}">${h(name)}</a>` : remove ? h(name) : button('file-info', name, h(name), 'sq-c-text-link', `${eventIndex}:${i}`)}${remove ? iconButton(remove, `Remove ${name}`, 'close', i) : ''}</li>`;
    }).join('')}</ul>`;
  }
  function mailEvent(t, e, i, last) {
    const inbound = e.kind === 'incoming';
    const person = contact(e.author) ?? (inbound ? contact(t.contact) : null);
    const name = person?.name ?? teammate(e.author)?.name ?? e.author ?? inboxName(t.inbox);
    const email = inbound ? person?.email : e.from;
    const recipient = parts(e.to).join(', ') || (inbound ? inboxName(t.inbox) : contact(t.contact)?.email ?? '');
    const cc = parts(e.cc).join(', ');
    const bcc = inbound ? '' : parts(e.bcc).join(', ');
    return `<article class="sq-c-message"><header class="sq-c-message-head">${avatar(name)}<div class="sq-c-address"><strong class="sq-c-message-author">${text(name)}</strong>${email && name !== email ? ` <span class="sq-c-sender-address">&lt;${h(email)}&gt;</span>` : ''}<div class="sq-c-recipients">${recipient ? `<div>To: ${h(recipient)}</div>` : ''}${cc ? `<div>Cc: ${h(cc)}</div>` : ''}${bcc ? `<div>Bcc: ${h(bcc)}</div>` : ''}</div></div><div class="sq-c-message-actions"><time datetime="${h(e.date)}">${h(when(e.date))}</time>${editable(t) ? `${picker(`message:${i}`,'Message actions',ico('more'),'sq-c-icon')}${iconButton('reply', 'Reply to message','reply',i)}` : ''}</div></header><div class="sq-c-message-body">${renderBody(e.body, false)}</div>${attachmentMarkup(e.attachments, null, i)}${last && editable(t) && !activeMail(t) && !S.replies[t.id]?.scheduled ? `<div class="sq-c-card-foot">${button('reply','Reply',`${ico('reply')} Reply`,'sq-c-primary',i)}</div>` : ''}</article>`;
  }
  function commentEvent(e, i) {
    const name = teammate(e.author)?.name ?? e.author ?? 'Teammate';
    return `<article class="sq-c-comment">${avatar(name)}<div class="sq-c-comment-content"><header><strong>${h(name)}</strong><span>${ico('lock')}Internal comment</span><time datetime="${h(e.date)}">${h(when(e.date))}</time></header><div class="sq-c-bubble">${renderBody(e.body, true)}${attachmentMarkup(e.attachments,null,i)}</div></div></article>`;
  }
  function header(t) {
    const owner = teammate(t.owner);
    const assignee = owner?.name ?? t.owner ?? 'Assign';
    const tags = t.tags.map(tag => picker(`tag:${tag}`,`Tag ${tag}`,h(tag),`sq-c-tag${/urgent|vip/i.test(tag) ? ` sq-c-tag-${/urgent/i.test(tag) ? 'urgent' : 'vip'}` : ''}`)).join('');
    const linked = (t.links ?? []).filter(id => ticket(id));
    const isInternal = t.kind === 'discussion' || t.kind === 'task';
    const inbox = `${ico('inbox')} ${h(inboxName(t.inbox))}`;
    const status = SQ.ticketStatus(t);
    return `<header class="sq-c-header"><div class="sq-c-headline"><h2 tabindex="-1" class="sq-c-subject">${text(t.subject || kinds[t.kind])}</h2><div class="sq-c-head-actions">${picker('more','Conversation actions',ico('more'),'sq-c-icon')}${editable(t) && !t.draftOnly ? `${picker('snooze',t.snooze ? `Snoozed until ${when(t.snooze)}` : 'Snooze conversation',ico('clock'),`sq-c-icon${t.snooze ? ' sq-c-snoozed' : ''}`)}${picker('assign',t.owner ? `Assigned to ${assignee}` : 'Assign',`${owner ? avatar(owner.name) : ''}<span>${h(assignee)}</span>${ico('down')}`,'sq-c-control sq-c-owner')}${picker('status',`Status: ${status.label}`,`${statusIcon(status.category)} <span>${h(status.label)}</span> ${ico('down')}`,'sq-c-control sq-c-status')}` : ''}</div></div>
    <div class="sq-c-meta">${editable(t) ? picker('move',`Move from ${inboxName(t.inbox)}`,inbox,'sq-c-meta-inbox') : `<span class="sq-c-meta-inbox">${inbox}</span>`}<span class="sq-c-meta-sep"></span>${button('copy-ticket',`Copy link to ${t.id}`,`${ico('ticket')} ${h(t.id)}`,'sq-c-id')}${!t.draftOnly ? `<span class="sq-c-meta-sep"></span>${editable(t) ? picker('follow',t.subscribed ? 'Following conversation' : 'Follow conversation',`${ico('follow')} ${t.subscribed ? '1' : ''}`,t.subscribed ? 'sq-c-active' : '') : ''}${linked.length && editable(t) ? picker('links','Linked conversations',`${ico('link')} ${linked.length}`) : ''}${editable(t) ? `${tags}${picker('add','Tags, links and ticket fields',ico('plus'),'sq-c-icon')}` : t.tags.map(tag => `<span class="sq-c-tag">${h(tag)}</span>`).join('')}${t.fields.due ? `<span class="sq-c-due">Due ${h(t.fields.due)}</span>` : ''}` : ''}</div>
    ${t.summary && !isInternal ? `<p class="sq-c-summary">${text(t.summary)}</p>` : ''}</header>`;
  }
  function historyMarkup(t) {
    const entries = t.events.filter(e => e.kind === 'activity');
    if (!entries.length) return '';
    if (!ui.history.has(t.id)) return `<div class="sq-c-history">${button('history', 'Show activity', `${ico('history')} ${text(entries.at(-1).body)}${entries.length > 1 ? ` +${entries.length - 1} more` : ''}`)}</div>`;
    return `<div class="sq-c-history">${button('history','Hide activity','See less','sq-c-history-toggle')}<ol>${entries.map(e => `<li>${ico('history')} <span>${text(e.body)}</span><time datetime="${h(e.date)}">${h(when(e.date))}</time></li>`).join('')}</ol></div>`;
  }
  function noteEditor(t) {
    const d = S.notes[t.id] ?? newNote();
    const expanded = ui.openNotes.has(t.id) || ui.noteLarge || Boolean(d.body || d.attachments.length);
    return `<section class="sq-c-note${expanded ? ' sq-c-note-open' : ''}${ui.noteLarge ? ' sq-c-note-large' : ''}" aria-label="Internal comment"><div class="sq-c-note-box"><textarea data-c="note-body" data-value="" aria-label="Add internal comment" placeholder="Add internal comment" rows="${expanded ? 2 : 1}">${h(d.body)}</textarea>${attachmentMarkup(d.attachments,'note-remove')}<div class="sq-c-note-tools">${iconButton('note-attach','Attach to internal comment','clip')}${iconButton('mention','Mention a teammate','at')}${picker('emoji','Add emoji',ico('smile'),'sq-c-icon')}${iconButton('note-expand',ui.noteLarge ? 'Reduce internal comment' : 'Expand internal comment','expand')}<span class="sq-c-grow"></span>${button('note-discard','Discard internal comment',ico('trash'),'sq-c-icon sq-c-note-submit')}${button('post','Post comment','Post comment','sq-c-primary sq-c-note-submit')}</div></div><div class="sq-c-note-hint">${ico('lock')}Comment will be visible to teammates in <strong>${h(inboxName(t.inbox))}</strong></div><div class="sq-c-mentions" hidden></div><input type="file" hidden multiple data-c="note-files" aria-label="Internal comment attachments"></section>`;
  }
  const field = (name, label, value, required = false) => `<label class="sq-c-field"><span>${label}</span><input type="text"${['to','cc','bcc'].includes(name) ? ' inputmode="email" autocomplete="off"' : ''} data-c="mail-${name}" data-value="" value="${h(value)}"${required ? ' aria-required="true"' : ''}></label>`;
  function mailEditor(t, d) {
    const mode = activeMail(t);
    const primary = defaultSend(t);
    const sendLabel = `Send as ${primary.label}`;
    const isNew = mode === 'new';
    return `<section class="sq-c-editor" aria-label="Outgoing message"><div class="sq-c-editor-heading">${isNew ? `<strong>New message</strong>${iconButton('save-new','Save and close draft','close')}` : `<strong>Shared draft</strong><span>Editable by teammates in ${h(inboxName(t.inbox))}</span>${iconButton('close-reply','Close reply editor','close')}`}</div>
      <div class="sq-c-from">${isNew ? '<span>From:</span>' : picker('reply-mode','Reply options',`${ico(mode)} ${modes[mode]} ${ico('down')}`,'sq-c-mode')}${picker('from','Choose sending inbox',`${h(d.from)} ${ico('down')}`,'sq-c-from-address')}</div><div class="sq-c-to">${field('to','To:',d.to,true)}<div class="sq-c-field-actions">${!d.showCc ? button('show','Cc','Cc','','Cc') : ''}${!d.showBcc ? button('show','Bcc','Bcc','','Bcc') : ''}${!d.showSubject ? button('show','Subject','Subject','','Subject') : ''}</div></div>${d.showCc ? field('cc','Cc:',d.cc) : ''}${d.showBcc ? field('bcc','Bcc:',d.bcc) : ''}${d.showSubject ? field('subject','Subject:',d.subject,isNew) : ''}
      <textarea class="sq-c-mail-body" aria-label="Message body" data-c="mail-body" data-value="" rows="5" placeholder="Write a message…">${h(d.body)}</textarea>${attachmentMarkup(d.attachments,'mail-remove')}<input type="file" hidden multiple data-c="mail-files" aria-label="Message attachments"><div class="sq-c-editor-error" aria-live="polite"></div>
      <div class="sq-c-editor-tools">${picker('format','Text formatting','Aa','sq-c-icon')}${iconButton('mail-attach','Attach to message','clip')}${picker('templates','Message templates',ico('template'),'sq-c-icon')}${picker('articles','Insert knowledge article',ico('book'),'sq-c-icon')}${S.settings.signature ? button('signature','Insert signature','Signature','sq-c-signature') : ''}<span class="sq-c-grow"></span>${iconButton('discard','Discard outgoing draft','trash')}<div class="sq-c-send">${button('send',sendLabel,h(sendLabel),'sq-c-primary',primary.id)}${picker('send-options','Send options',ico('down'),'sq-c-primary sq-c-icon')}</div></div></section>`;
  }
  function newInternal(t) {
    const entry = S.notes[t.id] ?? newNote();
    return `<section class="sq-c-editor sq-c-new-internal"><div class="sq-c-editor-heading"><strong>${h(kinds[t.kind])}</strong><span>Internal · Teammates only</span>${iconButton('save-new','Save and close draft','close')}</div><label class="sq-c-field"><span>Subject:</span><input data-c="new-subject" data-value="" value="${h(t.subject)}" aria-required="true"></label>${t.kind === 'task' ? `<label class="sq-c-field"><span>Assign to:</span><select data-c="new-owner"><option value="">Unassigned</option>${S.teammates.map(p => `<option value="${h(p.id)}"${p.id === t.owner ? ' selected' : ''}>${h(p.name)}</option>`).join('')}</select></label><label class="sq-c-field"><span>Due date:</span><input type="date" data-c="new-due" value="${h(t.fields.due ?? '')}"></label>` : ''}<textarea class="sq-c-mail-body" data-c="note-body" data-value="" aria-label="${t.kind === 'task' ? 'Task details' : 'Discussion message'}" rows="5" placeholder="${t.kind === 'task' ? 'Task details' : 'Start a discussion or @mention teammates'}">${h(entry.body)}</textarea><div class="sq-c-mentions" hidden></div>${attachmentMarkup(entry.attachments,'note-remove')}<input type="file" hidden multiple data-c="note-files" aria-label="Internal attachments"><div class="sq-c-editor-error" aria-live="polite"></div><div class="sq-c-editor-tools">${iconButton('note-attach','Attach a file','clip')}${iconButton('mention','Mention a teammate','at')}<span class="sq-c-grow"></span>${iconButton('discard','Discard draft','trash')}${button('create-internal',t.kind === 'task' ? 'Create task' : 'Start discussion',h(t.kind === 'task' ? 'Create task' : 'Start discussion'),'sq-c-primary')}</div></section>`;
  }
  function scheduledBox(t, item, id = '') {
    const grace = item.type === 'grace';
    const status = exactStatus(t,item.statusId);
    const intent = item.snoozeUntil ? `Follow up ${deadline(item.snoozeUntil)}` : status ? `Send as ${status.label}` : 'Selected status unavailable in this inbox';
    return `<aside class="sq-c-banner" role="status">${ico('clock')}<div><strong>${grace ? 'Sending…' : `Scheduled for <time datetime="${h(item.due)}">${h(deadline(item.due))}</time>`}</strong><span>To: ${h(item.draft.to)} · ${h(intent)}</span></div>${!grace ? button('edit-scheduled','Edit scheduled message','Edit') : ''}${button('cancel-send',grace ? 'Undo send' : 'Cancel scheduled send',grace ? 'Undo' : 'Cancel send','sq-c-control',id)}</aside>`;
  }
  function renderBanner(t) {
    if (t.mergedInto) return `<div class="sq-c-banner">${ico('link')} <div><strong>Merged into ${h(ticket(t.mergedInto)?.subject ?? t.mergedInto)}</strong></div>${button('open-link','Open merged conversation','Open conversation','sq-c-control',t.mergedInto)}</div>`;
    if (t.trashed || t.spam) return `<div class="sq-c-banner">${ico('trash')} <div><strong>${t.trashed ? 'Conversation in Trash' : 'Conversation marked as spam'}</strong></div>${button('restore','Restore conversation','Restore','sq-c-control')}</div>`;
    if (t.snooze) return `<div class="sq-c-banner"><span class="sq-c-snoozed">${ico('clock')}</span><div><strong>Snoozed until <time datetime="${h(t.snooze)}">${h(deadline(t.snooze))}</time></strong></div>${button('unsnooze','Unsnooze conversation','Unsnooze','sq-c-control')}</div>`;
    return '';
  }
  function conversation(t) {
    const events = t.events;
    const last = events.findLastIndex(outgoing);
    const draft = activeDraft(t);
    const scheduled = S.replies[t.id]?.scheduled;
    const otherDraft = Object.entries(S.replies[t.id]?.modes ?? {}).find(([,d]) => hasDraft(d));
    return `${header(t)}<div class="sq-c-scroll" tabindex="-1"><div class="sq-c-timeline">${renderBanner(t)}${events.map((e,i) => outgoing(e) ? mailEvent(t,e,i,i===last) : e.kind === 'comment' ? commentEvent(e,i) : '').join('')}${historyMarkup(t)}${scheduled ? scheduledBox(t,scheduled) : draft && editable(t) ? mailEditor(t,draft) : otherDraft && editable(t) ? `<div class="sq-c-banner"><strong>Shared draft</strong>${button('resume','Resume outgoing draft',`Resume ${h(modes[otherDraft[0]].toLowerCase())}`,'sq-c-control',otherDraft[0])}</div>` : ''}</div></div>${editable(t) && !t.draftOnly ? noteEditor(t) : ''}`;
  }
  function renderNew(t) {
    if (!t.draftOnly || S.replies[t.id]?.scheduled) return conversation(t);
    return t.kind === 'email' ? mailEditor(t, activeDraft(t)) : newInternal(t);
  }
  function rememberScroll() {
    const scroller = root.querySelector('.sq-c-scroll');
    if (scroller && ui.lastThread) ui.scroll.set(ui.lastThread, scroller.scrollTop);
  }
  SQ.thread = () => {
    rememberScroll();
    const t = find();
    const fresh = ticket(ui.newId);
    if (ui.menu && ui.menu.ticket !== working()?.id) ui.menu = null;
    const caret = !ui.menu && ui.lastThread === t?.id && currentCaret();
    const pending = S.tickets.filter(x => x.id !== t?.id && x.id !== fresh?.id && S.replies[x.id]?.scheduled?.type === 'grace');
    root.classList.add('sq-conversation');
    const selected = t ? t.draftOnly && !S.replies[t.id]?.scheduled ? `<div class="sq-c-draft-shell">${renderNew(t)}</div>` : conversation(t) : '<div class="sq-c-empty">Select a conversation</div>';
    root.innerHTML = `<div class="sq-c-main"${fresh ? ' inert' : ''}>${selected}${!fresh && pending.length ? `<div class="sq-c-global-send">${pending.map(p => scheduledBox(p,S.replies[p.id].scheduled,p.id)).join('')}</div>` : ''}</div>${fresh ? `<dialog open aria-label="${h(kinds[fresh.kind])}" class="sq-c-new-overlay">${renderNew(fresh)}</dialog>` : ''}<div id="sq-c-popup" class="sq-c-popup" hidden></div>${ui.dialog ? dialogMarkup(ui.dialog) : ''}`;
    ui.lastThread = t?.id;
    const scroller = root.querySelector('.sq-c-scroll');
    if (scroller) {
      scroller.scrollTop = ui.bottom === t.id ? scroller.scrollHeight : ui.scroll.get(t.id) ?? 0;
      ui.bottom = null;
    }
    if (ui.menu) drawMenu();
    if (ui.dialog) {
      const dialog = root.querySelector('.sq-c-modal');
      dialog.showModal();
      (dialog.querySelector('[autofocus]') ?? dialog.querySelector('button'))?.focus();
    } else if (caret) show(...caret);
    planWake();
  };

  function menuList(name, t, msg) {
    const opt = options;
    switch (name) {
      case 'assign': return [opt('assign','Unassigned','',!t.owner),'<div class="sq-c-menu-caption">Teammates</div>',...S.teammates.map(p => opt('assign',`${p.name}${p.id === 'me' ? ' (me)' : ''}${/offline|away|out of office/i.test(p.availability) ? ` · ${p.availability}` : ''}`,p.id,t.owner === p.id,avatar(p.name)))].join('');
      case 'status': {
        const selected = SQ.ticketStatus(t).id;
        return (t.snooze ? '<p class="sq-c-menu-caption">Choosing a status clears the snooze.</p>' : '') +
          SQ.ticketStatuses(t.inbox).map(s => opt('status',s.label,s.id,selected === s.id,statusIcon(s.category))).join('');
      }
      case 'from': return inboxes().map(i => opt('from',`${i.name} · ${i.email}`,i.id,i.email === activeDraft(t).from,ico('inbox'))).join('');
      case 'more': return [opt('copy-ticket','Copy conversation link','',false,ico('link')),opt('history','Activity history','',ui.history.has(t.id),ico('history')),
        ...(t.mergedInto ? [opt('open-link','Open merged conversation',t.mergedInto)] : t.trashed || t.spam ? [opt('restore','Restore conversation','')] : t.draftOnly ? [opt('discard','Discard draft','',false,ico('trash'))] : [opt('read',t.unread ? 'Mark as read' : 'Mark as unread',''),opt('subscription',t.subscribed ? 'Unsubscribe' : 'Subscribe',''),opt('menu','Move to inbox','move'),opt('menu','Link conversation','link'),...(t.kind === 'email' ? [opt('merge-picker','Merge conversations…','')] : []),opt('spam','Mark as spam',''),opt('trash','Move to Trash','',false,ico('trash'))])].join('');
      case 'move': return inboxes().map(i => opt('move',i.name,i.id,i.id === t.inbox,ico('inbox'))).join('');
      case 'snooze': case 'send-later': case 'send-snooze': return [
        name === 'snooze' && t.snooze ? opt('unsnooze','Unsnooze','') : '',
        ...presets().map(([label,due]) => opt('time',label,`${name}:${due}`,false,ico('clock'),due)),
        opt('time','Day & Time…',name,false,ico('clock'))
      ].join('');
      case 'send-options': return [opt('menu','Send later','send-later',false,ico('clock')),opt('menu','Send & snooze','send-snooze',false,ico('clock')),'<div class="sq-c-menu-caption sq-c-send-caption">Send as</div>',...SQ.ticketStatuses(t.inbox).map(s => opt('send',`Send as ${s.label}`,s.id,false,statusIcon(s.category)))].join('');
      case 'message': case 'reply-mode': return ['reply','all','forward'].map(mode => opt(mode,modes[mode],msg ?? '',activeMail(t) === mode,ico(mode))).join('') + (name === 'message' ? opt('message-details','Message details',msg) : '');
      case 'follow': return opt('subscription',t.subscribed ? 'Unsubscribe' : 'Subscribe','',t.subscribed,ico('follow'));
      case 'add': return [opt('menu','Add tag','tags'),opt('menu','Link conversation','link'),opt('fields','Edit ticket fields…','')].join('');
      case 'tag': return opt('tag-remove',`Remove ${msg}`,msg);
      case 'tags': return [...new Set([...(Array.isArray(SQ.tags) ? SQ.tags.map(tag => tag.name ?? tag.id ?? tag) : []),...S.tickets.flatMap(x => x.tags)])].sort().map(tag => opt('tag-toggle',tag,tag,t.tags.includes(tag))).join('');
      case 'links': return (t.links ?? []).map(ticket).filter(Boolean).map(x => opt('open-link',`${x.subject} · ${x.id}`,x.id,false,ico('link')) + opt('unlink',`Remove link to ${x.id}`,x.id)).join('');
      case 'link': return S.tickets.filter(x => x.id !== t.id && editable(x) && !x.draftOnly).map(x => opt('link',`${x.subject} · ${x.id}`,x.id,t.links?.includes(x.id),ico('link'))).join('');
      case 'templates': return S.templates.map(tmp => opt('template',tmp.name,tmp.id,false,ico('template'))).join('');
      case 'articles': return S.articles.filter(publicArticle).map(a => opt('article',a.title,a.id,false,ico('book'))).join('');
      case 'emoji': return ['👍','✅','👀','🙏','🎉','🙂'].map(e => opt('emoji-add',e,e)).join('');
      case 'format': return [opt('format','Bold','**'),opt('format','Italic','_'),opt('format','Insert line break','\n')].join('');
      default: return '';
    }
  }
  const searchable = {assign:'Assign to…', move:'Find an inbox…', tags:'Find or add a tag…', link:'Find conversation…', templates:'Find a template…', articles:'Find a public article…'};
  function closeMenu(restore = false) {
    const menu = ui.menu;
    if (!menu) return;
    const popup = root.querySelector('.sq-c-popup');
    if (popup) popup.hidden = true;
    menu.anchor?.setAttribute('aria-expanded','false');
    ui.menu = null;
    if (restore) menu.anchor?.focus({preventScroll:true});
  }
  function drawMenu(focus = false) {
    const menu = ui.menu;
    const t = working();
    const popup = root.querySelector('.sq-c-popup');
    const [name,...suffix] = menu.name.split(':');
    const msg = suffix.length ? suffix.join(':') : undefined;
    if (!menu.anchor?.isConnected) menu.anchor = [...root.querySelectorAll('[data-c="menu"]')].find(el => el.dataset.value === menu.openerName);
    if (!t || !popup || !menu.anchor) { closeMenu(); return; }
    const label = searchable[name];
    popup.hidden = false;
    popup.innerHTML = `${label ? `<label class="sq-c-filter"><input aria-label="${label}" placeholder="${label}" data-c="menu-filter" value="${h(menu.query ?? '')}"></label>` : ''}<div class="sq-c-options">${menuList(name,t,msg) || '<p class="sq-c-menu-empty">No options available</p>'}</div>${name === 'tags' ? '<div class="sq-c-create-tag" hidden></div>' : ''}`;
    menu.anchor.setAttribute('aria-expanded','true');
    menu.anchor.setAttribute('aria-controls','sq-c-popup');
    filterMenu(menu.query ?? '');
    const anchor = menu.anchor.getBoundingClientRect();
    const outer = root.getBoundingClientRect();
    const width = popup.offsetWidth;
    const roomBelow = Math.min(outer.bottom, innerHeight) - anchor.bottom;
    const roomAbove = anchor.top - Math.max(outer.top,0);
    const above = roomBelow < Math.min(popup.offsetHeight, 245) && roomAbove > roomBelow;
    popup.style.left = `${Math.max(6, Math.min(anchor.right - outer.left - width, outer.width - width - 6))}px`;
    popup.style.maxHeight = `${Math.max(92, (above ? roomAbove : roomBelow) - 8)}px`;
    popup.style.top = `${above ? anchor.top - outer.top - popup.offsetHeight - 4 : anchor.bottom - outer.top + 4}px`;
    if (focus) popup.querySelector('input,button')?.focus();
  }
  function filterMenu(value) {
    const t = working();
    ui.menu.query = value;
    const popup = root.querySelector('.sq-c-popup');
    const query = value.trim().toLowerCase();
    popup.querySelectorAll('.sq-c-option').forEach(el => { el.hidden = !el.textContent.toLowerCase().includes(query); });
    const create = popup.querySelector('.sq-c-create-tag');
    if (create) {
      const exists = [...popup.querySelectorAll('.sq-c-option')].some(b => b.dataset.value.toLowerCase() === query);
      create.hidden = !query || exists || t.tags.some(tag => tag.toLowerCase() === query);
      if (!create.hidden) create.innerHTML = options('tag-toggle',`Create tag “${value.trim()}”`,value.trim(),false,ico('plus'));
    }
  }
  function openMenu(name, anchor) {
    if (ui.menu?.name === name) { closeMenu(true); return; }
    const parent = anchor.closest('.sq-c-popup') ? ui.menu : null;
    closeMenu();
    ui.menu = {name,anchor:parent?.anchor ?? anchor,openerName:parent?.openerName ?? name,ticket:working()?.id};
    drawMenu(true);
  }

  function beginDialog(data) {
    const opener = document.activeElement?.closest('[data-c]');
    data.focus = ui.menu ? ['menu',ui.menu.openerName] : currentCaret() || (opener ? [opener.dataset.c,opener.dataset.value] : null);
    closeMenu();
    ui.dialog = data;
    SQ.thread();
  }
  function dialogMarkup(d) {
    const t = ticket(d.id);
    const e = t?.events[d.index];
    let title, body, submit;
    switch (d.type) {
      case 'merge':
        title = 'Merge conversations';
        body = `<p>Merge <strong>${h(t.subject)} · ${h(t.id)}</strong> into the selected conversation. Its messages, internal comments, activity and tags move together. The destination keeps its owner and status.</p><p><strong>This action cannot be undone.</strong></p><label>Keep conversation<select name="target" required autofocus><option value="">Choose a conversation</option>${S.tickets.filter(x => x.id !== t.id && x.kind === 'email' && editable(x) && !x.draftOnly).map(x => `<option value="${h(x.id)}">${h(x.subject)} · ${h(contact(x.contact)?.name || x.inbox)} · ${h(x.id)}</option>`).join('')}</select></label><p class="sq-c-dialog-hint">Drafts and scheduled messages must be cleared before merging.</p>`;
        submit = 'Merge'; break;
      case 'fields':
        title = 'Ticket fields';
        body = `<label>Priority<select name="priority" autofocus>${['','Low','Normal','High','Urgent'].map(x => `<option value="${x}"${x === t.fields.priority ? ' selected' : ''}>${x || 'No priority'}</option>`).join('')}</select></label><label>Reference<input name="reference" value="${h(t.fields.reference ?? '')}"></label>${t.kind === 'task' ? `<label>Due date<input type="date" name="due" value="${h(t.fields.due ?? '')}"></label>` : ''}`;
        submit = 'Save fields'; break;
      case 'time': {
        title = d.purpose === 'snooze' ? 'Snooze conversation' : d.purpose === 'send-snooze' ? 'Send & snooze' : 'Send later';
        const time = SQ.now();
        const existing = d.purpose === 'snooze' && Date.parse(t.snooze) > time ? t.snooze : null;
        const date = existing ?? time + (Number(S.settings.snoozeHours) || 1) * 3_600_000;
        const hint = d.purpose === 'send-later' ? 'The message stays in Drafts until this time.' :
          d.purpose === 'send-snooze' ? 'Send the reply now and keep the ticket in Waiting until this time.' :
          'Move the ticket to Waiting until this time.';
        body = `<label>Date and time<input type="datetime-local" name="time" value="${localMinute(date)}" aria-describedby="sq-c-time-hint" autofocus required></label><p class="sq-c-dialog-hint" id="sq-c-time-hint">${hint} Times use your local time zone.</p>`;
        submit = title;
        break;
      }
      case 'discard':
        title = 'Discard draft?';
        body = `<p>${d.audience === 'note' ? 'Your internal comment draft will be removed. Any outgoing draft is kept.' : t.draftOnly ? 'This unsent draft will be removed from Drafts.' : 'This outgoing draft will be removed. Internal comments and drafts in other reply modes are kept.'}</p>`;
        submit = 'Discard draft'; break;
      case 'details': {
        title = 'Message details';
        const fields = [
          ['From',e.from || contact(e.author)?.email || teammate(e.author)?.name || e.author],
          ['To',parts(e.to).join(', ') || inboxName(t.inbox)],
          ['Cc',parts(e.cc).join(', ')],
          ['Bcc',e.kind === 'outgoing' ? parts(e.bcc).join(', ') : ''],
          ['Date',when(e.date)]
        ];
        body = `<dl>${fields.filter(([,value]) => value).map(([label,value]) => `<dt>${label}</dt><dd>${h(value)}</dd>`).join('')}</dl>`;
        break;
      }
      case 'file':
        title = typeof d.file === 'string' ? d.file : d.file.name;
        body = '<p>This attachment is listed in the example conversation. No file content was supplied.</p>'; break;
      case 'article':
        title = d.article.title;
        body = `<div class="sq-c-preview">${renderBody(d.article.body,false)}</div>`; break;
      case 'link':
        title = 'Conversation link';
        body = `<label>Copy this link<input readonly autofocus value="${h(d.link)}" aria-label="Conversation link"></label>`; break;
    }
    return `<dialog class="sq-c-modal" aria-labelledby="sq-c-modal-title"><form data-c="dialog-form"><header><h3 id="sq-c-modal-title">${h(title)}</h3>${iconButton('close-dialog','Close dialog','close')}</header><div class="sq-c-dialog-body">${body}<div class="sq-c-dialog-error" aria-live="polite"></div></div><footer>${button('close-dialog',submit ? 'Cancel' : 'Done',submit ? 'Cancel' : 'Done','sq-c-control')}${submit ? `<button type="submit" class="sq-c-btn sq-c-primary">${h(submit)}</button>` : ''}</footer></form></dialog>`;
  }
  function dismissDialog() {
    const focus = ui.dialog?.focus;
    ui.dialog = null;
    SQ.thread();
    if (focus) show(...focus);
  }
  function error(message, fieldName) {
    const scope = root.querySelector('.sq-c-new-overlay') ?? root;
    const err = scope.querySelector('.sq-c-editor-error');
    if (err) err.textContent = message;
    else SQ.notice(message);
    if (fieldName) scope.querySelector(`[data-c="${fieldName}"]`)?.focus();
  }
  function storeStatus(t, status) {
    t.status = status.category;
    if (status.id === status.category) delete t.statusId;
    else t.statusId = status.id;
  }
  function setStatus(t, status) {
    if (SQ.ticketStatus(t).id === status.id && !t.snooze) return;
    storeStatus(t,status);
    t.snooze = null;
    activity(t, `Status changed to ${status.label}`);
  }
  function exactStatus(t, statusId) {
    const status = SQ.resolveTicketStatus(t.inbox,statusId);
    return status && status.id === statusId ? status : null;
  }
  SQ.changeTicketStatus = (t,statusId) => {
    const status = editable(t) && exactStatus(t,statusId);
    if (!status) return null;
    setStatus(t,status);
    return status;
  };
  function reopen(t, reason) {
    storeStatus(t,SQ.resolveTicketStatus(t.inbox,'open'));
    t.snooze = null;
    activity(t, reason);
  }
  function snooze(t, due) {
    storeStatus(t,SQ.resolveTicketStatus(t.inbox,'waiting'));
    t.snooze = due;
    activity(t, `Snoozed until ${deadline(due)}`);
  }
  function localMinute(value) {
    const date = new Date(value);
    return new Date(+date - date.getTimezoneOffset() * 60_000).toISOString().slice(0,16);
  }
  function presets() {
    const time = SQ.now();
    const tomorrow = new Date(time);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9,0,0,0);
    const monday = new Date(time);
    monday.setDate(monday.getDate() + 7 - (monday.getDay() + 6) % 7);
    monday.setHours(9,0,0,0);
    return [
      ['In 15 minutes', new Date(time + 15 * 60_000).toISOString()],
      ['In 1 hour', new Date(time + 60 * 60_000).toISOString()],
      ['Tomorrow morning', tomorrow.toISOString()],
      ['Next week', monday.toISOString()]
    ];
  }
  function applyTime(t, purpose, due) {
    if (purpose === 'snooze') {
      snooze(t,due);
      commit(`Snoozed until ${deadline(due)}`,['menu','snooze']);
    } else if (purpose === 'send-later') {
      queueMail(t,'scheduled','open',due);
    } else {
      queueMail(t,'grace','waiting',null,due);
    }
  }
  function queueMail(t, type, statusId, due, snoozeUntil = null) {
    closeMenu();
    const status = exactStatus(t,statusId);
    if (!status) return error('Choose a status available in this inbox.');
    const entry = storage(t);
    const mode = entry.active;
    const d = entry.modes[mode];
    if (!d || entry.scheduled) return;
    const email = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
    if (!parts(d.to).length || !parts(d.to).every(x => email.test(x))) return error('Enter a valid email address for each recipient. Separate addresses with commas.','mail-to');
    for (const key of ['cc','bcc']) {
      if (!parts(d[key]).every(x => email.test(x))) return error(`Enter a valid ${key.toUpperCase()} address.` ,`mail-${key}`);
    }
    if (!d.subject.trim()) return error('Enter a subject.','mail-subject');
    if (!d.body.trim() && !d.attachments.length) return error('Write a message or add an attachment.','mail-body');
    const undoSeconds = Number(S.settings.undoSendSeconds ?? 5);
    entry.scheduled = {type,mode,draft:d,statusId:status.id,due:due ?? new Date(SQ.now() + Math.max(0,undoSeconds) * 1000).toISOString(),snoozeUntil};
    delete entry.modes[mode];
    entry.active = null;
    const opened = ui.newId === t.id;
    if (opened) { ui.newId = null; ui.composeOrigin = null; }
    if (t.draftOnly) t.subject = d.subject.trim();
    ui.bottom = t.id;
    commit(type === 'scheduled' ? `Scheduled for ${deadline(due)}` : 'Sending message. Undo is available briefly.');
    if (opened) SQ.open(t.id);
    show('cancel-send');
  }
  function reopenDraft(t) {
    const entry = S.replies[t.id];
    const pending = entry?.scheduled;
    if (!pending) return null;
    entry.active = pending.mode;
    entry.modes[pending.mode] = pending.draft;
    delete entry.scheduled;
    return pending;
  }
  function restoreMail(t, edit = false) {
    const pending = reopenDraft(t);
    if (!pending) return;
    ui.bottom = t.id;
    commit(pending.type === 'grace' ? 'Send undone; draft restored' : edit ? 'Schedule paused while you edit' : 'Scheduled send canceled; draft restored');
    if (S.selected !== t.id) SQ.open(t.id);
    show('mail-body');
  }
  function fulfill(t, item) {
    const {draft,statusId,snoozeUntil,due} = item;
    const status = exactStatus(t,statusId);
    if (!status) {
      reopenDraft(t);
      activity(t, 'Message not sent: selected status is unavailable in this inbox. Draft restored.');
      return false;
    }
    const external = parts(draft.to);
    if (t.draftOnly) {
      const first = external[0];
      let person = S.contacts.find(c => c.email?.toLowerCase() === first.toLowerCase());
      if (!person) {
        person = {id:`contact-${uid()}`,name:first,email:first,account:null,kind:'shared',notes:''};
        S.contacts.push(person);
      }
      t.contact = person.id;
      t.subject = draft.subject.trim();
      delete t.draftOnly;
    }
    t.events.push({kind:'outgoing',author:'me',from:draft.from,to:external,cc:parts(draft.cc),bcc:parts(draft.bcc),subject:draft.subject.trim(),body:draft.body,attachments:draft.attachments,date:due});
    t.date = due;
    if (S.settings.subscribeOnReply) t.subscribed = true;
    if (snoozeUntil) snooze(t,snoozeUntil);
    else setStatus(t,status);
    delete S.replies[t.id].scheduled;
    if (!Object.keys(S.replies[t.id].modes).length) delete S.replies[t.id];
    return true;
  }
  let timer;
  let passiveRender = false;
  const editing = () => document.activeElement?.matches('input,textarea,select,[contenteditable]') || ui.menu || ui.dialog;
  function flushPassive() {
    if (!passiveRender || editing()) return;
    passiveRender = false;
    SQ.render();
  }
  SQ.nextDeadline = () => {
    let soonest = Infinity;
    for (const t of S.tickets) {
      if (!editable(t)) continue;
      const sendDue = Date.parse(S.replies[t.id]?.scheduled?.due);
      const snoozeDue = Date.parse(t.snooze);
      if (sendDue < soonest) soonest = sendDue;
      if (snoozeDue < soonest) soonest = snoozeDue;
    }
    return Number.isFinite(soonest) ? soonest : null;
  };
  function planWake() {
    clearTimeout(timer);
    if (SQ.demoClock) return;
    const next = SQ.nextDeadline();
    if (next !== null) timer = setTimeout(wake,Math.min(Math.max(0,next-SQ.now()),2_147_483_647));
  }
  function wake() {
    let sent = 0, restored = 0, reopened = 0;
    const time = SQ.now();
    for (const t of S.tickets) {
      if (!editable(t)) continue;
      const schedule = S.replies[t.id]?.scheduled;
      if (schedule && Date.parse(schedule.due) <= time) {
        if (fulfill(t,schedule)) sent++;
        else restored++;
      }
      if (t.snooze && Date.parse(t.snooze) <= time) {
        reopen(t,'Snooze ended · Reopened as Open');
        reopened++;
      }
    }
    if (sent || restored || reopened) {
      SQ.save();
      passiveRender = true;
      flushPassive();
      SQ.notice([
        sent === 1 ? 'Message sent' : sent > 1 ? `${sent} messages sent` : '',
        restored === 1 ? 'Message not sent: selected status unavailable. Draft restored.' : restored > 1 ? 'Some messages could not be sent because their selected status was unavailable. Drafts restored.' : '',
        reopened === 1 ? 'Snoozed conversation reopened' : reopened > 1 ? `${reopened} snoozed conversations reopened` : ''
      ].filter(Boolean).join(' · '));
    }
    planWake();
  }
  SQ.wake = wake;
  function mentionName(p) {
    return `@${p.name.trim().replace(/\s+/g,'.')}`;
  }
  function noteMentions(body) {
    const words = new Set(body.toLowerCase().match(/@[\p{L}\p{N}._-]+/gu)?.map(s => s.replace(/[.]+$/,'')) ?? []);
    return S.teammates.filter(p => words.has('@all') || words.has(mentionName(p).toLowerCase()) || words.has(`@${p.name.split(/\s/)[0].toLowerCase()}`)).map(p => p.id);
  }
  function publishNote(t, newItem = false) {
    const d = S.notes[t.id] ?? newNote();
    if (newItem && !t.subject.trim()) return error('Enter a subject.','new-subject');
    if ((!newItem || t.kind === 'discussion') && !d.body.trim() && !d.attachments.length) return error('Write an internal comment or attach a file.','note-body');
    const date = now();
    if (d.body.trim() || d.attachments.length) t.events.push({kind:'comment',author:'me',body:d.body,mentions:noteMentions(d.body),attachments:d.attachments,date});
    if (newItem) {
      delete t.draftOnly;
      t.subject = t.subject.trim();
      activity(t,t.kind === 'task' ? 'Task created' : 'Discussion started');
      if (ui.newId === t.id) { ui.newId = null; ui.composeOrigin = null; }
    }
    t.date = date;
    if (S.settings.subscribeOnComment) t.subscribed = true;
    delete S.notes[t.id];
    ui.openNotes.delete(t.id);
    ui.noteLarge = false;
    ui.bottom = t.id;
    commit(newItem ? (t.kind === 'task' ? 'Task created' : 'Discussion started') : 'Internal comment posted', newItem ? null : ['note-body']);
    if (newItem) SQ.open(t.id);
  }
  function mentionState(el) {
    const caret = el.selectionStart;
    const match = el.value.slice(0,caret).match(/(?:^|\s)@([\p{L}\p{N}._-]*)$/u);
    if (!match && !ui.forceMention) return null;
    return {start:match ? caret - match[1].length - 1 : caret,end:caret,query:match?.[1].toLowerCase() ?? ''};
  }
  function noteField() {
    return (root.querySelector('.sq-c-new-overlay') ?? root).querySelector('[data-c=\"note-body\"]');
  }
  function showMentions(el, reset = true) {
    const pop = el.closest('section').querySelector('.sq-c-mentions');
    const state = mentionState(el);
    if (!state) { pop.hidden = true; return; }
    const items = [{id:'all',name:'Everyone in this inbox'},...S.teammates].filter(p => p.name.toLowerCase().includes(state.query.replaceAll('.',' ')) || p.id === 'all' && 'all'.startsWith(state.query)).slice(0,6);
    if (!items.length) { pop.hidden = true; return; }
    if (reset) ui.mentionIndex = 0;
    ui.mentionIndex = Math.min(ui.mentionIndex,items.length-1);
    pop.innerHTML = `<strong>Mention a teammate</strong>${items.map((p,i) => options('mention-select',p.name,p.id,ui.mentionIndex === i,p.id === 'all' ? ico('at') : avatar(p.name))).join('')}`;
    pop.hidden = false;
  }
  function insertText(el, value, start = el.selectionStart, end = el.selectionEnd) {
    el.setRangeText(value,start,end,'end');
    el.focus();
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function putMention(id) {
    const el = noteField();
    const state = mentionState(el);
    if (!state) return;
    ui.forceMention = false;
    insertText(el,`${id === 'all' ? '@all' : mentionName(teammate(id))} `,state.start,state.end);
  }
  function patchFileList(t, audience, list) {
    const draft = audience === 'mail' ? activeDraft(t) : S.notes[t.id] ??= newNote();
    const bytes = list.reduce((sum,f) => sum + f.size,0);
    let total = 0;
    for (const entry of Object.values(S.replies)) {
      for (const d of Object.values(entry.modes)) total += d.attachments.reduce((sum,f) => sum + (f.data ? f.size : 0),0);
      if (entry.scheduled) total += entry.scheduled.draft.attachments.reduce((sum,f) => sum + (f.data ? f.size : 0),0);
    }
    for (const note of Object.values(S.notes)) total += note.attachments.reduce((sum,f) => sum + (f.data ? f.size : 0),0);
    for (const record of S.tickets) for (const e of record.events) total += (e.attachments ?? []).reduce((sum,f) => sum + (f.data ? f.size : 0),0);
    if (total + bytes > 2_000_000) return error('Attachments exceed the 2 MB local workspace limit. Remove an attachment or choose a smaller file.');
    Promise.all(list.map(file => new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({name:file.name,size:file.size,type:file.type,data:reader.result});
      reader.onerror = reject;
      reader.readAsDataURL(file);
    }))).then(items => {
      if (audience === 'mail' ? !Object.values(S.replies[t.id]?.modes ?? {}).includes(draft) : S.notes[t.id] !== draft) return;
      draft.attachments.push(...items);
      if (audience === 'mail') draft.dirty = true;
      SQ.save();
      if (working()?.id === t.id) SQ.thread();
      SQ.notice(items.length === 1 ? `Attached ${items[0].name}` : `Attached ${items.length} files`);
    },() => error('The file could not be read. Choose the attachment again.'));
  }
  function closeNew(t) {
    if (ui.newId !== t.id) {
      if (S.selected === t.id) SQ.navBack();
      return;
    }
    ui.newId = null;
    const origin = ui.composeOrigin;
    ui.composeOrigin = null;
    if (origin && S.selected === origin.selected) {
      S.pane = origin.pane;
      S.panel = origin.panel;
    }
  }
  function discardDraft(t, audience) {
    if (t.draftOnly) {
      S.tickets.splice(S.tickets.indexOf(t),1);
      delete S.replies[t.id];
      delete S.notes[t.id];
      closeNew(t);
    } else if (audience === 'note') {
      delete S.notes[t.id];
    } else {
      const entry = S.replies[t.id];
      if (entry) {
        delete entry.modes[entry.active];
        entry.active = null;
        if (!Object.keys(entry.modes).length && !entry.scheduled) delete S.replies[t.id];
      }
    }
    commit(audience === 'note' ? 'Internal draft discarded' : 'Draft discarded', t.draftOnly ? null : [audience === 'note' ? 'note-body' : 'history']);
  }
  function saveNew(t) {
    const any = t.kind === 'email' ? hasDraft(activeDraft(t)) : t.subject.trim() || t.owner || t.fields.due || S.notes[t.id]?.body.trim() || S.notes[t.id]?.attachments.length;
    if (!any) return discardDraft(t);
    closeNew(t);
    commit('Saved in Drafts');
  }
  function copyTicket(t) {
    const link = href(`ticket=${encodeURIComponent(t.id)}`);
    const manual = () => {
      beginDialog({type:'link',id:t.id,link});
      root.querySelector('.sq-c-modal input').select();
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(link).then(() => {
      closeMenu(true);
      SQ.notice('Conversation link copied');
    },manual);
    else manual();
  }
  function setLink(t, other, remove) {
    if (!other) return;
    for (const [a,b] of [[t,other],[other,t]]) {
      a.links = remove ? (a.links ?? []).filter(id => id !== b.id) : [...new Set([...(a.links ?? []),b.id])];
    }
    const label = remove ? 'Removed link to' : 'Linked to';
    activity(t,`${label} ${other.id}`);
    commit(`${label} ${other.subject}`,['menu','add']);
  }
  function mergeBlocked(t) {
    const reply = S.replies[t.id];
    return reply?.scheduled || Object.values(reply?.modes ?? {}).some(hasDraft) || Boolean(S.notes[t.id]?.body.trim() || S.notes[t.id]?.attachments.length);
  }
  function mergeInto(t, target) {
    target.events.push(...t.events);
    target.events.sort((a,b) => String(a.date).localeCompare(String(b.date)));
    t.events.length = 0;
    activity(target,`Merged ${t.id} · ${t.subject}`);
    for (const tag of t.tags) {
      if (target.tags.includes(tag)) continue;
      target.tags.push(tag);
      activity(target,`Tagged ${tag}`);
    }
    t.tags.length = 0;
    t.mergedInto = target.id;
  }
  function applyDialog(form) {
    const data = ui.dialog;
    const t = ticket(data.id);
    const values = new FormData(form);
    const fail = message => { form.querySelector('.sq-c-dialog-error').textContent = message; };
    if (data.type === 'time') {
      const value = values.get('time');
      const date = new Date(value);
      if (!Number.isFinite(+date) || localMinute(date) !== value) return fail('Choose a valid local date and time.');
      if (+date <= SQ.now()) return fail('Choose a date and time in the future.');
      ui.dialog = null;
      SQ.thread();
      return applyTime(t,data.purpose,date.toISOString());
    }
    if (data.type === 'merge') {
      const target = ticket(values.get('target'));
      if (!editable(t) || !editable(target) || t.id === target.id || t.kind !== 'email' || target.kind !== 'email' || target.draftOnly) return fail('Choose another email conversation.');
      if (mergeBlocked(t) || mergeBlocked(target)) return fail('Clear any drafts or scheduled messages in both conversations.');
      if (t.events.length + target.events.length > 100) return fail('These conversations are too big to be merged.');
      mergeInto(t,target);
      ui.dialog = null;
      commit(`Merged into ${target.id}`);
      ui.history.add(target.id);
      SQ.open(target.id);
      show('history');
      return;
    }
    ui.dialog = null;
    if (data.type === 'discard') return discardDraft(t,data.audience);
    if (data.type === 'fields') {
      Object.assign(t.fields,Object.fromEntries(values));
      activity(t,'Ticket fields updated');
      commit('Ticket fields updated', ['menu','add']);
    }
  }

  const commands = {
    assign: (t,value) => assign(t.id,value || null),
    status(t,value) {
      const status = SQ.changeTicketStatus(t,value);
      if (!status) return closeMenu(true);
      commit(`Status: ${status.label}`,['menu','status']);
    },
    move(t,value) {
      const destination = inboxes().find(i => i.id === value);
      if (!destination || value === t.inbox || !editable(t)) return closeMenu(true);
      const previous = SQ.ticketStatus(t);
      t.inbox = value;
      for (const d of Object.values(S.replies[t.id]?.modes ?? {})) d.from = sender(t);
      activity(t,`Moved to ${destination.name}`);
      let notice = `Inbox: ${destination.name}`;
      const allowed = exactStatus(t,previous.id);
      if (!allowed || allowed.category !== previous.category) {
        const fallback = SQ.resolveTicketStatus(value,previous.category);
        storeStatus(t,fallback);
        const change = `${previous.label} is unavailable in ${destination.name}; status changed to ${fallback.label}`;
        activity(t,change);
        notice = change;
      }
      commit(notice,['menu','move']);
    },
    from(t,value) {
      const inbox = inboxes().find(i => i.id === value);
      activeDraft(t).from = inbox.email;
      activeDraft(t).dirty = true;
      if (t.draftOnly) t.inbox = inbox.id;
      commit(null,['menu','from'],false);
    },
    time(t,value) {
      const delimiter = value.indexOf(':');
      if (delimiter === -1) return beginDialog({type:'time',id:t.id,purpose:value});
      const due = value.slice(delimiter + 1);
      if (Date.parse(due) <= SQ.now()) {
        SQ.notice('That time has passed. Choose a date and time in the future.');
        return drawMenu(true);
      }
      applyTime(t,value.slice(0,delimiter),due);
    },
    unsnooze(t) {
      reopen(t,'Snooze canceled · Reopened as Open');
      commit('Conversation reopened',['menu','snooze']);
    },
    subscription(t) { t.subscribed = !t.subscribed; commit(t.subscribed ? 'Subscribed to conversation' : 'Unsubscribed from conversation',['menu','follow']); },
    read(t) { t.unread = !t.unread; commit(t.unread ? 'Marked as unread' : 'Marked as read',['menu','more']); },
    'copy-ticket': copyTicket,
    'tag-toggle'(t,value) {
      if (t.tags.includes(value)) return commands['tag-remove'](t,value);
      t.tags.push(value);
      activity(t,`Tagged ${value}`);
      commit(`Added tag ${value}`,['menu','add']);
    },
    'tag-remove'(t,value) {
      t.tags = t.tags.filter(x => x !== value);
      activity(t,`Removed tag ${value}`);
      commit(`Removed tag ${value}`,['menu','add']);
    },
    link: (t,value) => setLink(t,ticket(value),t.links?.includes(value)),
    unlink: (t,value) => setLink(t,ticket(value),true),
    'open-link'(t,value) { closeMenu(); SQ.open(value); },
    'merge-picker': t => beginDialog({type:'merge',id:t.id}),
    trash(t) {
      reopenDraft(t);
      t.trashed = true;
      activity(t,'Moved to Trash');
      commit('Moved to Trash',['restore']);
    },
    spam(t) {
      reopenDraft(t);
      t.spam = true;
      activity(t,'Marked as spam');
      commit('Marked as spam',['restore']);
    },
    restore(t) {
      t.trashed = t.spam = false;
      setStatus(t,SQ.resolveTicketStatus(t.inbox,'open'));
      activity(t,'Restored to Open');
      commit('Conversation restored to Open',['menu','more']);
    },
    fields: t => beginDialog({type:'fields',id:t.id}),
    history(t) {
      const expanded = !ui.history.has(t.id);
      if (expanded) ui.history.add(t.id); else ui.history.delete(t.id);
      commit(null, t.events.some(e => e.kind === 'activity') ? ['history'] : ['menu','more'],false);
    },
    reply: (t,value) => startReply(t,'reply',value ? t.events[Number(value)] : null),
    all: (t,value) => startReply(t,'all',value ? t.events[Number(value)] : null),
    forward: (t,value) => startReply(t,'forward',value ? t.events[Number(value)] : null),
    'message-details': (t,value) => beginDialog({type:'details',id:t.id,index:Number(value)}),
    'file-info'(t,value) {
      const [i,j] = value.split(':').map(Number);
      beginDialog({type:'file',id:t.id,file:t.events[i].attachments[j]});
    },
    resume: (t,value) => startReply(t,value),
    'close-reply'(t) { storage(t).active = null; commit('Draft kept',['resume']); },
    'save-new': saveNew,
    discard(t) {
      if (t.draftOnly || hasDraft(activeDraft(t))) beginDialog({type:'discard',id:t.id,audience:'mail'});
      else discardDraft(t);
    },
    'note-discard'(t) {
      if (S.notes[t.id]?.body || S.notes[t.id]?.attachments.length) beginDialog({type:'discard',id:t.id,audience:'note'});
      else { ui.openNotes.delete(t.id); ui.noteLarge = false; commit(null,null,false); }
    },
    'note-expand'(t) { ui.noteLarge = !ui.noteLarge; ui.openNotes.add(t.id); commit(null,['note-body'],false); },
    'mail-attach': () => (root.querySelector('.sq-c-new-overlay') ?? root).querySelector('[data-c=\"mail-files\"]').click(),
    'note-attach': () => (root.querySelector('.sq-c-new-overlay') ?? root).querySelector('[data-c=\"note-files\"]').click(),
    'mail-remove'(t,value) { const d = activeDraft(t); d.attachments.splice(Number(value),1); d.dirty = true; commit('Attachment removed',['mail-body'],false); },
    'note-remove'(t,value) { S.notes[t.id].attachments.splice(Number(value),1); commit('Attachment removed',['note-body'],false); },
    show(t,value) { activeDraft(t)[`show${value}`] = true; commit(null,[`mail-${value.toLowerCase()}`],false); },
    send: (t,value) => queueMail(t,'grace',value),
    'cancel-send': (t,value) => restoreMail(value ? ticket(value) : t),
    'edit-scheduled': t => restoreMail(t,true),
    post: t => publishNote(t),
    'create-internal': t => publishNote(t,true),
    template(t,value) {
      const template = S.templates.find(x => x.id === value);
      const d = activeDraft(t);
      if (!template || !d) return;
      if (template.subject && !d.subject.trim()) {
        d.subject = template.subject;
        if (t.draftOnly) t.subject = d.subject;
      }
      d.body += `${d.body && template.body ? '\\n\\n' : ''}${template.body}`;
      d.dirty = true;
      commit(`Inserted ${template.name}`,['mail-body','',[d.body.length,d.body.length]],false);
    },
    article: (t,value) => articleInsert(t,S.articles.find(a => a.id === value)),
    'article-preview': (t,value) => beginDialog({type:'article',id:t.id,article:S.articles.find(a => a.id === value)}),
    signature(t) {
      const d = activeDraft(t);
      d.body += `${d.body ? '\n\n' : ''}${S.settings.signature}`;
      d.dirty = true;
      commit('Signature inserted',['mail-body','',[d.body.length,d.body.length]],false);
    },
    format(t,value) {
      const el = (root.querySelector('.sq-c-new-overlay') ?? root).querySelector('[data-c=\"mail-body\"]');
      const {selectionStart:start,selectionEnd:end} = el;
      closeMenu();
      insertText(el,value === '\\n' ? '\\n' : `${value}${el.value.slice(start,end)}${value}`);
      if (start === end && value !== '\\n') el.setSelectionRange(start + value.length,start + value.length);
    },
    mention() {
      const el = noteField();
      ui.forceMention = true;
      el.focus();
      showMentions(el);
    },
    'mention-select': (t,value) => putMention(value),
    'emoji-add'(t,value) { closeMenu(); insertText(noteField(),value); },
    'close-dialog': dismissDialog
  };

  root.addEventListener('click', event => {
    const b = event.target.closest('button[data-c]');
    if (!b || !root.contains(b)) return;
    const action = b.dataset.c;
    const value = b.dataset.value;
    if (action === 'menu') {
      event.preventDefault();
      openMenu(value,b);
      return;
    }
    const t = working();
    if (t || action === 'cancel-send') commands[action]?.(t,value);
  });
  root.addEventListener('focusin', event => {
    if (event.target.dataset.c !== 'note-body') return;
    const t = working();
    if (!t) return;
    ui.openNotes.add(t.id);
    const note = event.target.closest('.sq-c-note');
    if (note) {
      note.classList.add('sq-c-note-open');
      event.target.rows = 2;
    }
  });
  root.addEventListener('input', event => {
    const el = event.target;
    const action = el.dataset.c;
    if (action === 'menu-filter') return filterMenu(el.value);
    const t = working();
    if (!t) return;
    if (action === 'note-body') {
      const d = S.notes[t.id] ??= newNote();
      d.body = el.value;
      d.mentions = noteMentions(el.value);
      ui.forceMention = false;
      showMentions(el);
    } else if (action === 'new-subject') t.subject = el.value;
    else if (action === 'new-owner') t.owner = el.value || null;
    else if (action === 'new-due') t.fields.due = el.value;
    else if (action?.startsWith('mail-') && el.type !== 'file') {
      const d = activeDraft(t);
      const key = action.slice(5);
      d[key] = el.value;
      d.dirty = true;
      if (t.draftOnly && key === 'subject') t.subject = el.value;
    } else return;
    const err = (root.querySelector('.sq-c-new-overlay') ?? root).querySelector('.sq-c-editor-error');
    if (err?.textContent) err.textContent = '';
    SQ.save();
  });
  root.addEventListener('change', event => {
    const files = event.target.files;
    if (files?.length) patchFileList(working(),event.target.dataset.c === 'mail-files' ? 'mail' : 'note',[...files]);
    if (files) event.target.value = '';
  });
  root.addEventListener('submit', event => {
    if (event.target.dataset.c !== 'dialog-form') return;
    event.preventDefault();
    applyDialog(event.target);
  });
  root.addEventListener('cancel', event => {
    if (!ui.dialog) return;
    event.preventDefault();
    dismissDialog();
  },true);
  root.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-c=\"mention-select\"]')) event.preventDefault();
  });
  root.addEventListener('keydown', event => {
    const el = event.target;
    const action = el.dataset.c;
    if (event.key === 'Escape') {
      if (ui.menu) {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      } else if (!ui.dialog) {
        const mentions = el.closest('section')?.querySelector('.sq-c-mentions:not([hidden])');
        if (mentions) { mentions.hidden = true; ui.forceMention = false; event.stopPropagation(); }
        else if (ui.newId) { event.stopPropagation(); saveNew(working()); }
      }
      return;
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      if (action === 'note-body') {
        event.preventDefault();
        const t = working();
        publishNote(t,t.draftOnly);
      } else if (action === 'mail-body') {
        event.preventDefault();
        const t = working();
        queueMail(t,'grace',defaultSend(t).id);
      }
      return;
    }
    const key = event.key;
    if (ui.menu && el.closest('.sq-c-popup') && ['ArrowDown','ArrowUp','Enter'].includes(key)) {
      if (key === 'Enter' && action !== 'menu-filter') return;
      const candidates = [...root.querySelectorAll('.sq-c-popup .sq-c-option')].filter(b => !b.hidden && !b.closest('[hidden]'));
      if (!candidates.length) return;
      const index = candidates.indexOf(el);
      event.preventDefault();
      if (key === 'Enter') candidates[0].click();
      else candidates[(index < 0 ? key === 'ArrowDown' ? 0 : candidates.length-1 : (index + (key === 'ArrowDown' ? 1 : -1) + candidates.length) % candidates.length)].focus();
    } else if (action === 'note-body' && ['ArrowDown','ArrowUp','Enter'].includes(key)) {
      const pop = el.closest('section').querySelector('.sq-c-mentions:not([hidden])');
      if (!pop) return;
      const items = [...pop.querySelectorAll('button')];
      event.preventDefault();
      if (key === 'Enter') putMention(items[ui.mentionIndex].dataset.value);
      else { ui.mentionIndex = (ui.mentionIndex + (key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; showMentions(el,false); }
    }
  });
  document.addEventListener('pointerdown', event => {
    if (ui.menu && !event.target.closest('#sq-c-popup, [data-c=\"menu\"]')) closeMenu();
    if (!event.target.closest('[data-c=\"note-body\"], .sq-c-mentions, [data-c=\"mention\"]')) {
      root.querySelectorAll('.sq-c-mentions').forEach(x => { x.hidden = true; });
      ui.forceMention = false;
    }
  });
  document.addEventListener('focusin', event => {
    if (ui.menu && event.target !== ui.menu.anchor && !event.target.closest('#sq-c-popup')) closeMenu();
  });
  document.addEventListener('focusout', () => {
    if (passiveRender) setTimeout(flushPassive,0);
  });
})();