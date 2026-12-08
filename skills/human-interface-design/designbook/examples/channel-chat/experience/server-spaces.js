(() => {
  'use strict';

  const chat = window.ChannelChat;
  const voiceTitle = 'Lounge';
  const stageTitle = 'Open Studio Stage';
  const stageTopic = 'Workshop questions';
  const forumTitle = 'project-notes';
  const serverId = 'lantern';
  const communityActor = () => chat.actorForServer(serverId);
  const participantAllowed = person => chat.moderation?.canParticipate(serverId, person) !== false;
  const mayParticipate = () => participantAllowed(communityActor());
  const participationRestriction = '<small role="status">You cannot participate in this server while timed out or removed.</small>';
  const self = { id: 'jules', tone: 'rust' };
  const members = [
    { id: 'noor', tone: 'pine' },
    { id: 'ro', tone: 'iris' },
    { id: 'bea', tone: 'rose', muted: true },
  ];
  const name = id => (id === self.id && window.ChannelChatPreferences?.profile().name) || chat.people[id].name;
  const paths = {
    speaker: '<path d="M11 4 5 9H2v6h3l6 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    forum: '<path d="M13 13a6 6 0 0 1 6-6 5 5 0 0 1 2 9l1 4-5-2a6 6 0 0 1-4-5ZM11 13a6 6 0 0 1-4 1l-5 2 1-4a6 6 0 0 1 10-6"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1m-7 8v4m-3 0h6"/>',
    ear: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="12" width="5" height="8" rx="2"/><rect x="16" y="12" width="5" height="8" rx="2"/>',
    camera: '<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 7-4v12l-7-4"/>',
    screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4m0-15v8m-3-5 3-3 3 3"/>',
    phone: '<path d="M2 14c1-6 19-6 20 0v3c0 1-1 1-2 1l-4-1c-1 0-1-1-1-2v-2a12 12 0 0 0-6 0v2c0 1 0 2-1 2l-4 1c-1 0-2 0-2-1v-3Z"/>',
    handset: '<path d="m5 4 4 1 1 4-3 2a13 13 0 0 0 6 6l2-3 4 1 1 4c0 5-9 2-14-3C1 11 0 4 5 4Zm9-1a7 7 0 0 1 7 7m-7-3a3 3 0 0 1 3 3"/>',
    stage: '<circle cx="12" cy="11" r="2"/><path d="M8 19a7 7 0 1 1 8 0M5 21a11 11 0 1 1 14 0m-7-6v7"/>',
    hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7h-1c-3 0-4-2-6-4l-3-4a1.5 1.5 0 0 1 2-2l3 3"/>',
    people: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3m1-16a3 3 0 1 1 0 6m1 3a4 4 0 0 1 4 4v3"/>',
    signal: '<path d="M4 20v-4m5 4v-7m5 7V9m5 11V4"/>',
    grid: '<rect x="3" y="4" width="8" height="7" rx="1"/><rect x="13" y="4" width="8" height="7" rx="1"/><rect x="3" y="13" width="8" height="7" rx="1"/><rect x="13" y="13" width="8" height="7" rx="1"/>',
    focus: '<rect x="3" y="4" width="18" height="11" rx="1"/><path d="M6 20h3m2 0h3m2 0h3"/>',
    expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
    collapse: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
    post: '<path d="M20 11a8 8 0 0 1-8 8c-1 0-2 0-3-.5L4 20l1.5-5A8 8 0 1 1 20 11Z" fill="currentColor" stroke="none"/>',
    sort: '<path d="M8 4v16m-4-4 4 4 4-4m4 4V4m-4 4 4-4 4 4"/>',
    chevron: '<path d="m6 10 6 6 6-6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    arrow: '<path d="m10 5-7 7 7 7M3 12h18"/>',
    guide: '<rect x="4" y="4" width="14" height="14" rx="2"/><path d="m8 10 3 3 4-5m-7 13h13V8"/>',
    pin: '<path d="m10 14-6 6m4-8 8-8 4 4-8 8m-6-4 6 6m3-14 5 5"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8m-8 12a2 2 0 0 0 4 0"/>',
    pencil: '<path d="m15 4 5 5m1-4-2-2a1 1 0 0 0-2 0L5 15l-2 6 6-2L21 7a1 1 0 0 0 0-2Z"/>',
    send: '<path d="m3 3 18 9-18 9 3-9-3-9zm3 9h15"/>',
  };
  const svg = (name, off = false) => `<svg class="ss-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}${off ? '<path class="ss-slash-cut" d="m3 3 18 18"/><path class="ss-slash" d="m3 3 18 18"/>' : ''}</svg>`;
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const button = (action, label, glyph, pressed) => `<button type="button" class="ss-tool" data-ss-action="${action}" aria-label="${label}" title="${label}"${pressed == null ? '' : ` aria-pressed="${pressed}"`}>${svg(glyph, (action === 'mic' || action === 'deafen') && pressed)}</button>`;
  const avatar = id => chat.avatar(id, 'ss-avatar');
  const home = id => chat.navigate({ destination: id });
  const notice = message => {
    const status = document.querySelector('#status');
    if (status) status.textContent = message;
  };
  const focusAction = (root, action) => root?.querySelector(`[data-ss-action="${action}"]`)?.focus({ preventScroll: true });

  const sources = [
    { id: 'proof', name: 'Proof board', kind: 'Applications' },
    { id: 'schedule', name: 'Workshop schedule', kind: 'Applications' },
    { id: 'desktop', name: 'Sample desktop', kind: 'Screens' },
  ];
  const voice = { session: null, muted: false, deafened: false, camera: false, source: '', focus: '', expanded: false, status: '' };
  let hostVisible = true;
  let hostAudioPaused = false;
  const resumeLocalAudio = () => isConnected() && hostVisible && hostAudioPaused
    ? '<button type="button" class="ss-secondary ss-resume-audio" data-ss-action="resume-audio">Resume local audio</button>' : '';
  const isLounge = () => voice.session?.kind === 'lounge';
  const isListening = () => voice.session?.kind === 'stage' && voice.session.role !== 'speaker';
  const isMuted = () => voice.muted || voice.deafened || isListening();
  function syncPlayout() {
    const audio = window.ChannelChatLocalAudio;
    if (!audio) return;
    const session = isConnected() && hostVisible && !hostAudioPaused ? voice.session : null;
    const settings = window.ChannelChatPreferences?.voice();
    const pushToTalk = settings?.inputMode === 'push';
    audio.set({
      session: session?.kind ?? null,
      key: session ? (session.room?.id ?? session.kind) : '',
      deafened: voice.deafened,
      localMuted: isMuted() || (pushToTalk && !voice.talking),
      inputVolume: (settings?.inputVolume ?? 100) / 100,
      outputVolume: (settings?.outputVolume ?? 100) / 100
    });
  }

  function setShare(id) {
    voice.source = id;
    if (id) window.ChannelChatLocalShare?.start(id);
    else window.ChannelChatLocalShare?.stop();
  }

  function syncSharePreview() {
    const pane = document.getElementById('connected-preview');
    if (!pane) return;
    const session = voice.session;
    const id = isConnected() && !isCallView(session) ? voice.source : '';
    pane.hidden = !id;
    if (pane.dataset.source === id) return;
    pane.dataset.source = id;
    pane.innerHTML = id ? `<button type="button" class="ss-pip-return" data-ss-action="return-call" aria-label="Return to screen share preview">${sourceImage(id)}<span>Local screen share preview</span></button>${button('share', 'Stop screen share preview', 'close')}` : '';
  }

  function isCallView(session) {
    const route = chat.current();
    return session?.kind === 'direct' ? route.room === session.room.id : route.destination === (session?.kind === 'stage' ? 'stage' : 'voice');
  }

  function audioTranscript() {
    const text = window.ChannelChatLocalAudio?.transcript[voice.session?.kind];
    return text ? `<details class="ss-audio-transcript"><summary>Local audio transcript</summary><p>${esc(text)}</p></details>` : '';
  }

  new ResizeObserver(([entry]) => {
    const height = entry.target.getBoundingClientRect().height;
    document.getElementById('app').style.setProperty('--compact-account-height', `${Math.ceil(height)}px`);
  }).observe(document.getElementById('account'));
  const isConnected = () => !!voice.session && voice.session.phase !== 'ringing';
  const availableMembers = () => members.filter(({ id }) => participantAllowed(id));
  const callPeople = () => isLounge() ? [...availableMembers(), self] : availableMembers();
  const dmRoom = room => room?.type === 'dm';
  const peersOf = room => room.kind === 'group' ? room.members.filter(id => id !== self.id) : [room.person];
  const directTitle = room => room.kind === 'group' ? room.title : name(room.person);
  const demoCallers = { 'dm-inez': 'inez', 'gdm-studio': 'noor' };
  const shownInvites = new Set();
  const invites = new Map();
  const callResults = new Map();
  let directMount;
  let directRoom;
  let stageRoot;
  let voiceRoot;
  let previewDialog;

  function voiceSync() {
    syncPlayout();
    syncSharePreview();
    const roster = document.querySelector('#voice-roster');
    if (roster) {
      const statusLabel = voice.status ? esc(voice.status) : 'Set a channel status';
      roster.innerHTML = `${isLounge() ? `<button type="button" class="ss-channel-status" data-ss-action="channel-status">${statusLabel}${svg('pencil')}</button>` : ''}
        <ul class="ss-roster" aria-label="${voiceTitle} participants">${callPeople().map(person => `<li>${avatar(person.id)}<span>${esc(name(person.id).split(' ')[0])}</span>${memberMarks(person)}</li>`).join('')}</ul>`;
    }
    const status = document.querySelector('#voice-status');
    if (status) {
      const session = voice.session;
      const incoming = [...invites.values()].find(invite => invite.room.id !== chat.current().room);
      status.hidden = !session && !incoming;
      const title = session?.phase === 'ringing' ? 'Calling…' : isListening() ? 'Listening on Stage' : 'Voice Connected';
      status.innerHTML = `${session ? `<div class="ss-connection"><button type="button" class="ss-connected" data-ss-action="return-call">${svg('signal')}<span><strong>${title}</strong><small>${esc(sessionLabel())}</small></span></button>${button('leave', session.phase === 'ringing' ? 'Cancel call' : 'Disconnect', 'phone')}</div>
        ${isConnected() && !isListening() ? `<div class="ss-connection-media">${mediaButtons()}</div>` : ''}` : ''}
        ${isCallView(session) ? '' : resumeLocalAudio()}
        ${incoming ? `<button type="button" class="ss-connected ss-pending-call" data-ss-action="show-incoming" data-id="${incoming.room.id}">${svg('handset')}<span><strong>Incoming call</strong><small>${esc(name(incoming.by))}</small></span></button>` : ''}`;
    }
    document.querySelectorAll('[data-ss-voice-control]').forEach(control => {
      const mic = control.dataset.ssVoiceControl === 'mic';
      const active = mic ? isMuted() : voice.deafened;
      const label = mic ? (isListening() ? 'Audience microphones are muted' : active ? 'Unmute' : 'Mute') : (active ? 'Undeafen' : 'Deafen');
      control.setAttribute('aria-pressed', String(active));
      control.disabled = mic && isListening();
      control.setAttribute('aria-label', label);
      control.title = label;
      control.innerHTML = svg(mic ? 'mic' : 'ear', active);
    });
  }

  function setHostVisible(visible) {
    if (hostVisible === visible) return;
    hostVisible = visible;
    if (!voice.session) return;
    if (!visible) {
      hostAudioPaused = Boolean(voice.session);
      voice.talking = false;
      voice.camera = false;
      setShare('');
      if (voice.focus === 'screen') voice.focus = '';
      if (previewDialog?.getAttribute('aria-label') === 'Screen Share') previewDialog.close();
    }
    refreshCall();
  }

  function memberMarks(person) {
    const own = person === self;
    const muteMark = own && voice.deafened ? `<span class="ss-member-mark" aria-label="Deafened" role="img">${svg('ear', true)}</span>` :
      (own ? isMuted() : person.muted) ? `<span class="ss-member-mark" aria-label="Muted" role="img">${svg('mic', true)}</span>` : '';
    return `${own && voice.source ? '<span class="ss-roster-preview">Preview</span>' : ''}${muteMark}`;
  }

  function sourceImage(id, mode = 'live') {
    if (id === 'camera') return '<div class="ss-source-picture ss-camera-scene" aria-hidden="true"><i></i><i></i><i></i><b></b></div>';
    return window.ChannelChatLocalShare?.markup(id, mode) ?? '';
  }

  function callTile(person) {
    const isShare = person.id === 'screen';
    const camera = person === self && voice.camera;
    const label = esc(isShare ? person.name : name(person.id));
    return `<button type="button" class="ss-tile ss-tone-${person.tone}" data-ss-action="tile" data-id="${person.id}" aria-label="Focus ${label}" aria-pressed="${voice.focus === person.id}">
      ${isShare ? sourceImage(voice.source) : camera ? sourceImage('camera') : avatar(person.id)}
      <span class="ss-tile-name">${label}${person === self ? ' (you)' : ''}${memberMarks(person)}</span>
      ${isShare || camera ? '<span class="ss-preview-label">LOCAL PREVIEW</span>' : ''}</button>`;
  }

  function renderVoice(root) {
    voiceRoot = root;
    const participants = callPeople();
    if (isLounge() && voice.source) participants.push(shareTile());
    const featured = participants.find(person => person.id === voice.focus);
    root.innerHTML = `<section class="ss-space ss-voice${isLounge() && voice.expanded ? ' ss-call-expanded' : ''}" aria-label="${voiceTitle} voice channel">
      <header class="ss-bar">${svg('speaker')}<h1 id="ss-voice-heading" tabindex="-1">${voiceTitle}</h1><span class="ss-spacer"></span>
        ${isLounge() ? `${button('grid', 'Grid View', 'grid', !featured)}${button('focus', 'Focus View', 'focus', !!featured)}${button('expand', voice.expanded ? 'Exit expanded call' : 'Expand call', voice.expanded ? 'collapse' : 'expand')}` : ''}</header>
      ${isLounge() ? `<div class="ss-call-stage${featured ? ' ss-featured' : ''}">
        ${featured ? `<div class="ss-feature">${callTile(featured)}</div>` : ''}
        <div class="ss-call-tiles" aria-label="Call participants">${participants.filter(person => person !== featured).map(callTile).join('')}</div></div>
        <footer class="ss-call-footer"><div class="ss-call-controls">
          ${audioButtons()}${mediaButtons()}
          ${button('leave', 'Disconnect', 'phone')}</div><div class="ss-push-to-talk"></div>${audioTranscript()}<small>Local sample audio · no microphone or transmission</small></footer>` :
        `<div class="ss-call-lobby"><div class="ss-lobby-icon">${svg('speaker')}</div><h2>${voiceTitle}</h2><p>${participants.length} ${participants.length === 1 ? 'person' : 'people'} in voice</p><div class="ss-lobby-people" role="img" aria-label="${esc(participants.map(person => name(person.id)).join(', '))}">${participants.map(person => avatar(person.id)).join('')}</div>${mayParticipate() ? '<button type="button" class="ss-primary ss-join" data-ss-action="join">Join Voice</button>' : participationRestriction}<small>Local voice session · no microphone access</small></div>`}
    </section>`;
    renderPushToTalk();
    voiceSync();
  }

  function renderPushToTalk() {
    const region = document.querySelector('.ss-push-to-talk');
    if (!region) return;
    const audio = window.ChannelChatLocalAudio;
    const push = window.ChannelChatPreferences?.voice().inputMode === 'push';
    if (!audio) return;
    if (hostAudioPaused) { region.innerHTML = resumeLocalAudio(); return; }
    if (!push) {
      region.innerHTML = `<button type="button" class="ss-secondary ss-ptt" data-ss-action="audio-test"${isMuted() ? ' disabled' : ''}>Test outgoing audio</button><small>Plays a local voice sample. No microphone is used.</small>`;
      return;
    }
    if (isMuted()) { region.textContent = 'Push to Talk requires an unmuted mic'; return; }
    if (region.querySelector('button')) return;
    region.innerHTML = '<button type="button" class="ss-secondary ss-ptt" aria-pressed="false" aria-describedby="ss-ptt-hint">Hold to Talk</button><small id="ss-ptt-hint">Hold Space or press and hold to hear a local sample</small>';
    const hold = region.querySelector('button');
    const set = active => {
      if (voice.talking === active) return;
      voice.talking = active;
      if (active) audio.unlock();
      hold.setAttribute('aria-pressed', String(active));
      syncPlayout();
      if (active) audio.testSend();
    };
    hold.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      hold.setPointerCapture(event.pointerId);
      set(true);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) hold.addEventListener(event, () => set(false));
    for (const event of ['keydown', 'keyup']) hold.addEventListener(event, key => {
      if (key.key !== ' ') return;
      key.preventDefault();
      set(key.type === 'keydown');
    });
  }

  const shareTile = () => ({ id: 'screen', tone: 'screen', name: sources.find(source => source.id === voice.source).name });
  const audioButtons = () => `${button('mic', isMuted() ? 'Unmute' : 'Mute', 'mic', isMuted())}${button('deafen', voice.deafened ? 'Undeafen' : 'Deafen', 'ear', voice.deafened)}`;
  const mediaButtons = () => `${button('camera', voice.camera ? 'Turn off camera preview' : 'Turn on camera preview', 'camera', voice.camera)}${button('share', voice.source ? 'Stop screen share preview' : 'Share Your Screen', 'screen', !!voice.source)}${voice.source ? button('change-share', 'Change shared source', 'pencil') : ''}`;

  function sessionLabel() {
    if (voice.session.kind === 'direct') return directTitle(voice.session.room);
    const label = isLounge() ? voiceTitle : stageTitle;
    return `${label} / ${chat.server(serverId).title}`;
  }

  function setSession(session) {
    if (voice.session?.kind === 'direct') callResults.set(voice.session.room.id, voice.session.phase === 'ringing' ? 'Call canceled' : 'Call ended');
    previewDialog?.close();
    if (session && session.kind !== 'direct') session.actor = communityActor();
    voice.session = session;
    if (hostVisible) hostAudioPaused = false;
    voice.camera = false;
    voice.talking = false;
    setShare('');
    voice.focus = '';
    voice.expanded = false;
  }

  function stageSpeaker(person, moderator = false) {
    const localCamera = person === self && voice.camera;
    return `<article class="ss-stage-speaker ss-tone-${person.tone}">${localCamera ? sourceImage('camera') : avatar(person.id)}
      <span class="ss-tile-name">${esc(name(person.id))}${person === self ? ' (you)' : ''}${memberMarks(person)}</span>
      ${moderator || localCamera ? `<span class="ss-preview-label">${moderator ? 'MODERATOR' : 'LOCAL PREVIEW'}</span>` : ''}</article>`;
  }

  function renderStage(root) {
    stageRoot = root;
    const scrollTop = root.querySelector('.ss-stage-body')?.scrollTop ?? 0;
    const stage = voice.session?.kind === 'stage' ? voice.session : null;
    const speakers = members.slice(0, 2).filter(({ id }) => participantAllowed(id));
    const moderator = speakers[0];
    const onMic = stage?.role === 'speaker';
    const speakerCount = speakers.length + Number(onMic);
    const audience = ['bea', 'inez'].filter(participantAllowed);
    if (stage && !onMic) audience.push(self.id);
    root.innerHTML = `<section class="ss-space ss-broadcast" aria-label="${stageTitle}">
      <header class="ss-bar">${svg('stage')}<h1 id="ss-stage-heading" tabindex="-1">${stageTitle}</h1><span class="ss-spacer"></span><span class="ss-stage-count">${svg('people')} ${audience.length + speakerCount}</span></header>
      ${stage?.role === 'invited' && moderator ? `<div class="ss-stage-invite"><p><strong>${esc(name(moderator.id))} invited you to speak.</strong> Your microphone stays off until you accept.</p><button type="button" class="ss-secondary" data-ss-action="decline-speaker">Decline</button><button type="button" class="ss-primary" data-ss-action="accept-speaker">Accept</button></div>` : ''}
      <div class="ss-stage-body">
        <h2>${esc(stage?.topic || stageTopic)}</h2><p class="ss-stage-count">${svg('people')}${speakerCount} speaking</p>
        <div class="ss-stage-speakers" aria-label="Speakers">${speakers.map((person, index) => stageSpeaker(person, index === 0)).join('')}${onMic ? stageSpeaker(self) : ''}</div>
        ${onMic && voice.source ? `<div class="ss-stage-share">${sourceImage(voice.source)}<span class="ss-preview-label">LOCAL PREVIEW · ${esc(shareTile().name)}</span></div>` : ''}
        <h3>Audience — ${audience.length}</h3><ul class="ss-stage-audience">${audience.map(id => `<li>${avatar(id)}<span>${esc(name(id))}${id === self.id ? ' (you)' : ''}</span>${id === self.id && stage.role === 'requested' ? svg('hand') : ''}</li>`).join('')}</ul>
        ${stage?.requests ? `<aside class="ss-stage-requests" aria-label="Requests to Speak"><h3 tabindex="-1">Requests to Speak</h3><p>${moderator ? `Local moderator view · ${esc(name(moderator.id))}` : 'No moderator is available.'}</p>
          ${stage.role === 'requested' && moderator ? `<div>${avatar(self.id)}<strong>${esc(name(self.id))}</strong><button type="button" class="ss-secondary" data-ss-action="dismiss-request">Dismiss</button><button type="button" class="ss-primary" data-ss-action="invite-speaker">Invite to Speak</button></div>` : ''}</aside>` : ''}
      </div>
      <footer class="ss-call-footer"><div class="ss-call-controls">${stage ? `
        ${onMic ? `${audioButtons()}${mediaButtons()}<button type="button" class="ss-secondary" data-ss-action="move-audience">Move to Audience</button>` : stage.role !== 'invited' ? `<button type="button" class="ss-secondary" data-ss-action="raise" aria-pressed="${stage.role === 'requested'}">${svg('hand')} ${stage.role === 'requested' ? 'Lower Hand' : 'Raise Hand'}</button>` : ''}
        ${onMic ? '' : button('deafen', voice.deafened ? 'Undeafen' : 'Deafen', 'ear', voice.deafened)}
        <button type="button" class="ss-secondary" data-ss-action="requests" aria-expanded="${stage.requests}">${stage.requests ? 'Hide Requests' : 'Show Requests'}${stage.role === 'requested' ? ' (1)' : ''}</button>
        <button type="button" class="ss-secondary ss-leave-stage" data-ss-action="leave">Exit Quietly</button>` :
        mayParticipate() ? '<button type="button" class="ss-primary ss-join" data-ss-action="join-stage">Join Stage</button>' : participationRestriction}</div>
        ${onMic ? '<div class="ss-push-to-talk"></div>' : resumeLocalAudio()}${stage ? audioTranscript() : ''}<small>${stage?.role === 'requested' ? 'Hand raised · waiting for a moderator' : onMic ? 'On stage · local sample audio' : stage ? 'Listening · audience microphones are muted' : 'Join as a listener · local session'}</small>
      </footer></section>`;
    root.querySelector('.ss-stage-body').scrollTop = scrollTop;
    renderPushToTalk();
    voiceSync();
  }

  function mountDirect(room, mount) {
    if (!mount || !dmRoom(room)) return;
    directMount = mount;
    directRoom = room;
    const from = demoCallers[room.id];
    if (from && !shownInvites.has(room.id)) {
      shownInvites.add(room.id);
      invites.set(room.id, { room, by: from, video: room.kind === 'group' });
      notice(`Incoming local call from ${name(from)}.`);
    }
    renderDirect();
    voiceSync();
  }

  function startDirect(room, video) {
    window.ChannelChatLocalAudio?.unlock();
    if (invites.has(room.id)) { focusAction(directMount, 'accept-call'); return; }
    if (voice.session?.kind === 'direct' && voice.session.room.id === room.id) {
      focusAction(directMount, voice.session.phase === 'ringing' ? 'leave' : 'mic');
      return;
    }
    const ringing = { kind: 'direct', room, phase: 'ringing', video };
    setSession(ringing);
    refreshCall();
    focusAction(directMount, 'leave');
    notice(`Calling ${directTitle(room)}.`);
    setTimeout(() => {
      if (voice.session !== ringing) return;
      ringing.phase = 'connected';
      voice.camera = video;
      const waiting = directMount?.contains(document.activeElement);
      refreshCall();
      if (waiting) focusAction(directMount, 'mic');
      notice(`Local call with ${directTitle(room)} connected.`);
    }, 2300);
  }

  function answerDirect(room) {
    invites.delete(room.id);
    setSession({ kind: 'direct', room, phase: 'connected' });
    notice(`Local call with ${directTitle(room)} connected.`);
  }

  function renderDirect() {
    const room = directRoom;
    const label = esc(directTitle(room));
    const invite = invites.get(room.id);
    const session = voice.session?.kind === 'direct' && voice.session.room.id === room.id ? voice.session : null;
    const peers = peersOf(room);
    const profiles = peers.map(id => members.find(person => person.id === id) ?? { id, tone: 'pine' });
    const result = callResults.get(room.id);
    directMount.hidden = !invite && !session && !result;
    directMount.innerHTML = invite ? `<section class="ss-direct-call ss-direct-invite" aria-label="Incoming call">
      ${avatar(invite.by)}<div><strong>${esc(name(invite.by))}</strong><p>Incoming ${invite.video ? 'video' : 'voice'} call${room.kind === 'group' ? ` · ${label}` : ''} · local sample</p></div><span class="ss-spacer"></span>
      <button type="button" class="ss-secondary" data-ss-action="decline-call">Decline</button><button type="button" class="ss-primary ss-answer" data-ss-action="accept-call">Answer</button></section>` :
      session?.phase === 'ringing' ? `<section class="ss-direct-call ss-direct-ringing" aria-label="Outgoing call"><div class="ss-direct-portraits">${peers.map(avatar).join('')}</div>
      <div><strong>Calling ${label}…</strong><p>${esc(peers.map(name).join(', '))} · local ${session.video ? 'video' : 'voice'} call</p></div><span class="ss-spacer"></span><button type="button" class="ss-secondary" data-ss-action="leave">Cancel Call</button></section>` :
      session ? `<section class="ss-direct-call ss-direct-connected" aria-label="Call with ${label}">
      <header><strong>${label}</strong><small>Voice Connected · local session</small></header>
      <div class="ss-direct-tiles">${[...profiles, self].map(person => stageSpeaker(person)).join('')}${voice.source ? `<div class="ss-stage-share">${sourceImage(voice.source)}<span class="ss-preview-label">LOCAL PREVIEW · ${esc(shareTile().name)}</span></div>` : ''}</div>
      <footer class="ss-call-footer"><div class="ss-call-controls">${audioButtons()}${mediaButtons()}${button('leave', 'End Call', 'phone')}</div><div class="ss-push-to-talk"></div>${audioTranscript()}</footer></section>` :
      result ? `<p class="ss-call-result">${svg('handset')}${result}</p>` : '';
    renderPushToTalk();
  }

  function refreshCall() {
    const route = chat.current();
    if (route.destination === 'voice' && voiceRoot?.querySelector('.ss-voice')) { renderVoice(voiceRoot); return; }
    if (route.destination === 'stage' && stageRoot?.querySelector('.ss-broadcast')) { renderStage(stageRoot); return; }
    else if (directMount?.isConnected && route.room === directRoom?.id) renderDirect();
    voiceSync();
  }

  function updateVoice(action, sourceButton) {
    const fromStatus = !!sourceButton?.closest('#voice-status');
    const fromCall = !!sourceButton?.closest('.ss-voice, .ss-broadcast, .ss-direct-call');
    const fromPreview = !!sourceButton?.closest('#connected-preview');
    if (['join', 'join-stage'].includes(action) && !mayParticipate()) return;
    if (['join', 'join-stage', 'accept-call', 'accept-speaker'].includes(action)) window.ChannelChatLocalAudio?.unlock();
    switch (action) {
      case 'join':
        if (!isLounge()) setSession({ kind: 'lounge' });
        notice(`Voice connected in ${voiceTitle}.`);
        break;
      case 'join-stage':
        if (voice.session?.kind !== 'stage') setSession({ kind: 'stage', role: 'audience', requests: false });
        notice(`Listening on ${stageTitle}.`);
        break;
      case 'leave':
        notice(voice.session.phase === 'ringing' ? 'Call canceled.' : `Disconnected from ${sessionLabel()}.`);
        setSession(null);
        break;
      case 'show-incoming': chat.navigate({ room: sourceButton.dataset.id }); return;
      case 'accept-call': answerDirect(directRoom); break;
      case 'decline-call':
        invites.delete(directRoom.id);
        callResults.set(directRoom.id, 'Call declined');
        notice('Call declined.');
        break;
      case 'raise':
        voice.session.role = voice.session.role === 'requested' ? 'audience' : 'requested';
        notice(voice.session.role === 'requested' ? 'Hand raised. Waiting for a moderator.' : 'Speak request canceled.');
        break;
      case 'requests': voice.session.requests = !voice.session.requests; break;
      case 'invite-speaker': voice.session.role = 'invited'; voice.session.requests = false; break;
      case 'dismiss-request':
      case 'decline-speaker': voice.session.role = 'audience'; break;
      case 'accept-speaker': voice.session.role = 'speaker'; break;
      case 'move-audience':
        voice.session.role = 'audience';
        voice.camera = false;
        setShare('');
        break;
      case 'mic':
        if (isListening()) return;
        voice.muted = !isMuted();
        if (voice.deafened) voice.deafened = false;
        break;
      case 'deafen': voice.deafened = !voice.deafened; break;
      case 'audio-test':
        if (!hostVisible || hostAudioPaused) return;
        window.ChannelChatLocalAudio?.unlock();
        syncPlayout();
        window.ChannelChatLocalAudio?.testSend();
        return;
      case 'resume-audio':
        if (!isConnected() || !hostVisible) return;
        hostAudioPaused = false;
        window.ChannelChatLocalAudio?.unlock();
        refreshCall();
        if (fromCall) focusAction(document.querySelector('.ss-voice, .ss-broadcast, .ss-direct-call'), isListening() ? 'deafen' : 'mic');
        else focusAction(document.getElementById('voice-status'), 'return-call');
        return;
      case 'change-share': openVoiceDialog('share', sourceButton); return;
      case 'camera': voice.camera = !voice.camera; break;
      case 'share':
        if (!voice.source) {
          openVoiceDialog('share', sourceButton);
          return;
        }
        setShare('');
        if (voice.focus === 'screen') voice.focus = '';
        break;
      case 'return-call':
        if (voice.session.kind === 'direct') chat.navigate({ room: voice.session.room.id });
        else home(isLounge() ? 'voice' : 'stage');
        return;
      case 'channel-status': openVoiceDialog(action, sourceButton); return;
      case 'grid': voice.focus = ''; break;
      case 'focus': voice.focus ||= callPeople()[0]?.id; break;
      case 'tile': voice.focus = sourceButton.dataset.id; break;
      case 'expand': voice.expanded = !voice.expanded; break;
    }
    refreshCall();
    const view = document.querySelector('.ss-voice, .ss-broadcast, .ss-direct-call');
    if (action === 'tile') view?.querySelector(`.ss-feature [data-id="${voice.focus}"]`)?.focus({ preventScroll: true });
    else if (action === 'requests' && voice.session.requests) view.querySelector('.ss-stage-requests h3').focus();
    else if (fromCall) {
      const next = { join: 'mic', 'join-stage': 'raise', 'accept-call': 'mic', 'invite-speaker': 'accept-speaker', 'dismiss-request': 'requests', 'accept-speaker': 'mic', 'decline-speaker': 'raise', 'move-audience': 'raise', leave: chat.current().destination === 'stage' ? 'join-stage' : 'join' };
      focusAction(view, next[action] ?? action);
      if ((action === 'leave' || action === 'decline-call') && !view) document.querySelector('.room-tools [data-extension="voice"]')?.focus({ preventScroll: true });
    }
    if (action !== 'leave' && fromStatus) focusAction(document.querySelector('#voice-status'), action);
    if (action === 'leave' && fromStatus) document.querySelector('[data-ss-voice-control="mic"]')?.focus({ preventScroll: true });
    if (action === 'share' && fromPreview) {
      const composer = [...document.querySelectorAll('#workspace textarea[data-draft]')].find(input => input.getClientRects().length);
      (composer ?? document.querySelector('#workspace h1'))?.focus({ preventScroll: true });
    }
  }

  function openVoiceDialog(kind, trigger) {
    const dialog = makeDialog(kind === 'share' ? 'Screen Share' : 'Set a channel status');
    previewDialog = dialog;
    const prior = voice.source;
    const chosen = { tab: sources.find(source => source.id === prior)?.kind ?? sources[0].kind, source: prior };
    function draw() {
      if (kind !== 'share') {
        dialog.querySelector('.ss-dialog-body').innerHTML = `<label>Channel status<input maxlength="75" name="status" value="${esc(voice.status)}" placeholder="What’s happening in ${voiceTitle}?"></label>`;
        dialog.querySelector('.ss-dialog-apply').textContent = 'Save';
        return;
      }
      const source = sources.find(item => item.id === chosen.source);
      dialog.querySelector('.ss-dialog-body').innerHTML = `<p>Select a built-in application or screen and preview what would be shared in <strong>${esc(sessionLabel())}</strong>. Nothing leaves this app.</p>
        <div class="ss-source-tabs" role="group" aria-label="Source type">${['Applications', 'Screens'].map(tab => `<button type="button" data-tab="${tab}" aria-pressed="${chosen.tab === tab}">${tab}</button>`).join('')}</div>
        <div class="ss-sources" role="group" aria-label="Share sources">${sources.filter(item => item.kind === chosen.tab).map(item => `<button type="button" data-source="${item.id}" aria-pressed="${item.id === chosen.source}">${sourceImage(item.id, 'picker')}<span>${item.name}</span></button>`).join('')}</div>
        ${source ? `<small>Selected: ${source.name}${prior && source.id !== prior ? ' · current stream keeps playing until you switch' : ''}</small>` : ''}`;
      const apply = dialog.querySelector('.ss-dialog-apply');
      apply.textContent = prior ? 'Switch local source' : 'Start local preview';
      apply.disabled = !source || source.id === prior;
    }
    draw();
    dialog.addEventListener('click', event => {
      const tab = event.target.closest('[data-tab]');
      const source = event.target.closest('button[data-source]');
      if (tab) { chosen.tab = tab.dataset.tab; chosen.source = ''; draw(); dialog.querySelector(`[data-tab="${chosen.tab}"]`).focus(); }
      if (source) { chosen.source = source.dataset.source; draw(); dialog.querySelector(`[data-source="${chosen.source}"]`).focus(); }
    });
    dialog.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      if (kind === 'share') {
        if (!chosen.source || !isConnected() || chosen.source === prior) return;
        setShare(chosen.source);
        refreshCall();
        notice(prior ? 'Local shared source changed.' : 'Screen share preview started.');
      } else {
        voice.status = dialog.querySelector('[name="status"]').value.trim();
        voiceSync();
        notice(voice.status ? 'Voice channel status saved.' : 'Voice channel status cleared.');
      }
      dialog.close();
    });
    dialog.addEventListener('close', () => {
      previewDialog = null;
      if (trigger?.isConnected) trigger.focus();
      else if (kind === 'share') focusAction(document.querySelector('.ss-voice, .ss-broadcast, .ss-direct-call') ?? document.querySelector('#voice-status'), prior ? 'change-share' : 'share');
      else document.querySelector('.ss-channel-status')?.focus();
    });
    dialog.showModal();
    dialog.querySelector(kind === 'share' ? '[data-tab]' : '[name="status"]').focus();
  }

  function makeDialog(title) {
    const dialog = document.createElement('dialog');
    dialog.className = 'ss-dialog';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `<form><header><h2>${title}</h2>${button('cancel', 'Close', 'close')}</header><div class="ss-dialog-body"></div><footer><button type="button" class="ss-secondary" data-ss-action="cancel">Cancel</button><button class="ss-primary ss-dialog-apply" type="submit">Save</button></footer></form>`;
    dialog.addEventListener('click', event => { if (event.target.closest('[data-ss-action="cancel"]')) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    return dialog;
  }

  const tags = { technique: ['Technique', '◆'], materials: ['Materials', '●'], events: ['Events', '✦'], questions: ['Questions', '?'] };
  const epoch = Date.now();
  const date = minutes => epoch - minutes * 60000;
  const examples = [
    { id: 'proofs', author: 'noor', title: 'Proof checklist before a two-color run', text: 'Before the first pull, check the pin bar, trim a registration window, and mark which proof is dry. Add anything that has caught you out.', tags: ['technique', 'questions'], at: date(48), pinned: true, replies: [{ author: 'ro', text: 'Mark the side of the sheet before it gets turned over. I lost five minutes to that last week.', at: date(42) }, { author: 'bea', text: 'Leave one known-good proof at the top of the stack so we can compare it after lunch.', at: date(19) }] },
    { id: 'cotton', author: 'bea', title: 'Cotton stock for the fold-out map', text: 'The light cream roll takes a clean score on the long grain. I’ve left two offcuts by the flat files. Has anyone tried the warm grey?', tags: ['materials', 'questions'], at: date(82), art: 'paper', replies: [{ author: 'noor', text: 'I tried it with one score at 1 mm. Fine for a single fold, but the gatefold cracked.', at: date(29) }] },
    { id: 'doors', author: 'ro', title: 'Open studio: set-up and queue', text: 'Doors at six on Thursday. The long bench is for the press queue; please leave the small table clear for visitors trying paper folding.', tags: ['events'], at: date(125), art: 'window', replies: [] },
    { id: 'black', author: 'noor', title: 'A cooler black on recycled paper', text: 'The first drawdown dried more blue than expected. The strip marked B is the one to compare against the lantern proof.', tags: ['materials', 'technique'], at: date(985), art: 'ink', replies: [] },
    { id: 'brayers', author: 'bea', title: 'Clean brayers without rounding the edge', text: 'A cedar shim works well for lifting dry ink from the metal collars without touching the roller face.', tags: ['technique'], at: date(5800), older: true, replies: [{ author: 'ro', text: 'I cut two spare shims and left them by the sink.', at: date(5520) }] },
  ];
  const newDraft = () => ({ title: '', text: '', tags: [] });
  const forum = { posts: examples, query: '', filters: [], sort: 'activity', view: 'list', selected: '', open: false, composing: false, draft: newDraft(), replies: {}, listScroll: 0, postScroll: {} };
  const forumKey = 'channel-chat:project-notes';
  try {
    const saved = JSON.parse(localStorage.getItem(forumKey));
    if (saved) Object.assign(forum, saved);
  } catch { /* State stays in the current session when local storage is unavailable. */ }

  function saveForum() {
    try { localStorage.setItem(forumKey, JSON.stringify(forum)); } catch { /* State remains available until this window closes. */ }
  }

  function chip(id, scope, selected = false) {
    const [label, mark] = tags[id];
    const body = `<span aria-hidden="true">${mark}</span> ${label}`;
    return scope ? `<button type="button" class="ss-chip ss-tag-${id}" data-ss-action="${scope}" data-id="${id}" aria-pressed="${selected}">${body}</button>` : `<span class="ss-chip ss-tag-${id}">${body}</span>`;
  }
  function relativeTime(at) {
    const delta = Math.max(0, Math.floor((Date.now() - at) / 60000));
    return delta < 1 ? 'Just now' : delta < 60 ? `${delta}m ago` : delta < 1440 ? `${Math.floor(delta / 60)}h ago` : `${Math.floor(delta / 1440)}d ago`;
  }
  const time = at => `<time datetime="${new Date(at).toISOString()}" title="${esc(new Date(at).toLocaleString())}">${relativeTime(at)}</time>`;
  const lastActive = post => post.replies.at(-1)?.at ?? post.at;
  const summaries = root => root.querySelector('.ss-post-list');

  function topicCard(post) {
    return `<button type="button" class="ss-post-card${post.art ? ' ss-has-art' : ''}" data-ss-action="post" data-id="${post.id}"${post.id === forum.selected && forum.open ? ' aria-current="true"' : ''}>
      <span class="ss-post-info"><span class="ss-card-tags">${post.pinned ? `<span class="ss-pin" title="Pinned post">${svg('pin')}<span class="ss-visually-hidden">Pinned post</span></span>` : ''}${post.tags.map(id => chip(id)).join('')}</span>
      <strong>${esc(post.title)}</strong><span class="ss-post-excerpt">${esc(name(post.author).split(' ')[0])}: ${esc(post.text)}</span>
      <span class="ss-post-meta">${svg('post')}<span aria-label="${post.replies.length} replies">${post.replies.length}</span><span aria-hidden="true">·</span>${time(lastActive(post))}</span></span>
      ${post.art ? `<span class="ss-post-art ss-art-${post.art}" aria-hidden="true"></span>` : ''}</button>`;
  }

  function drawCards(root) {
    const query = forum.query.trim().toLowerCase();
    const results = forum.posts.filter(post => post.title.toLowerCase().includes(query) && forum.filters.every(id => post.tags.includes(id)));
    const sortAt = forum.sort === 'creation' ? post => post.at : lastActive;
    results.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || sortAt(b) - sortAt(a));
    const older = results.filter(post => post.older);
    const current = results.filter(post => !post.older);
    const list = group => `<div class="ss-card-list${forum.view === 'gallery' ? ' ss-gallery' : ''}">${group.map(topicCard).join('')}</div>`;
    summaries(root).innerHTML = results.length ? `${current.length ? list(current) : ''}${older.length ? `<h2 class="ss-older">Older Posts</h2>${list(older)}` : ''}` : `<div class="ss-no-posts">${svg('search')}<h2>No posts found</h2><p>Try another search or clear the filters.</p><button type="button" class="ss-secondary" data-ss-action="clear">Clear filters</button></div>`;
  }

  function forumMessage(message) {
    return `<article${message.replyId ? ` id="${message.replyId}" tabindex="-1"` : ''} class="ss-forum-message">${avatar(message.author)}<div><header><strong>${esc(name(message.author))}</strong> ${time(message.at)}</header><p>${esc(message.text)}</p></div></article>`;
  }

  function postPane(post) {
    const draft = forum.replies[post.id] ?? '';
    return `<aside class="ss-post-pane" aria-label="Post: ${esc(post.title)}">
      <header class="ss-bar">${svg('forum')}<h2>${esc(post.title)}</h2><span class="ss-spacer"></span>${button('follow', post.following ? 'Unfollow post' : 'Follow post', 'bell', !!post.following)}${button('close-post', 'Close post', 'close')}</header>
      <div class="ss-post-conversation" aria-label="Post and replies" tabindex="0"><div class="ss-post-heading"><div class="ss-card-tags">${post.tags.map(id => chip(id)).join('')}</div><h2 tabindex="-1">${esc(post.title)}</h2></div>
      ${forumMessage(post)}${post.art ? `<div class="ss-post-art ss-art-${post.art}" role="img" aria-label="${post.art === 'paper' ? 'Three shades of workshop paper' : post.art === 'window' ? 'Open studio worktable' : 'Ink swatches on a proof sheet'}"></div>` : ''}
      ${post.replies.length ? `<h3 class="ss-reply-rule">${post.replies.length} ${post.replies.length === 1 ? 'reply' : 'replies'}</h3>${post.replies.map((reply, index) => forumMessage({ ...reply, replyId: replyId(post, index) })).join('')}` : ''}</div>
      ${mayParticipate() ? `<form class="ss-reply" data-ss-form="reply"><textarea id="ss-reply-${post.id}" rows="1" maxlength="2000" name="reply" placeholder="Message in ${esc(post.title)}" aria-label="Reply to ${esc(post.title)}">${esc(draft)}</textarea><button type="submit" class="ss-tool" aria-label="Send reply" title="Send reply"${draft.trim() ? '' : ' disabled'}>${svg('send')}</button></form>` : `<div class="ss-reply">${participationRestriction}</div>`}</aside>`;
  }

  function draftForm() {
    return `<form class="ss-post-draft" data-ss-form="post"><div class="ss-draft-title">${button('close-draft', 'Close composer and keep draft', 'close')}<input id="ss-draft-title" name="title" aria-label="Post title" maxlength="100" placeholder="Post title" required value="${esc(forum.draft.title)}"></div>
      <textarea id="ss-draft-message" name="text" aria-label="Post message" maxlength="2000" rows="4" placeholder="Write a message" required>${esc(forum.draft.text)}</textarea>
      <div class="ss-draft-tags" role="group" aria-label="Post tags">${Object.keys(tags).map(id => chip(id, 'draft-tag', forum.draft.tags.includes(id))).join('')}</div>
      <footer>${button('guidelines', 'Post Guidelines', 'guide')}<span class="ss-spacer"></span>${forum.draft.title || forum.draft.text || forum.draft.tags.length ? '<button type="button" class="ss-secondary" data-ss-action="discard">Discard Draft</button>' : ''}<button class="ss-primary" type="submit">${svg('post')} Post</button></footer></form>`;
  }

  const forumCarets = new Map();

  function syncForumPosts() {
    const mount = document.querySelector('#forum-posts');
    if (!mount) return;
    mount.innerHTML = forum.posts.filter(post => post.following || (forum.open && post.id === forum.selected)).map(post => {
      const selected = chat.current().destination === 'forum' && forum.open && post.id === forum.selected;
      return `<button type="button" class="ss-forum-branch" data-ss-action="open-forum-post" data-id="${post.id}" ${selected ? 'aria-current="page"' : ''} title="${esc(post.title)}">${esc(post.title)}</button>`;
    }).join('');
  }

  function renderForum(root, route = {}) {
    const asked = route.params?.post;
    if (asked && forum.posts.some(post => post.id === asked)) {
      forum.selected = asked;
      forum.open = true;
    }
    const selected = forum.open && forum.posts.find(post => post.id === forum.selected);
    const canCompose = mayParticipate();
    root.innerHTML = `<section class="ss-space ss-forum${selected ? ' ss-post-open' : ''}" data-can-compose="${canCompose}" aria-label="${forumTitle} forum">
      <div class="ss-forum-index"><header class="ss-bar">${svg('forum')}<h1 id="ss-forum-heading" tabindex="-1">${forumTitle}</h1><span class="ss-spacer"></span>${button('guidelines', 'Post Guidelines', 'guide')}</header>
      <div class="ss-forum-scroll"><div class="ss-forum-search">${svg('search')}<input id="ss-query" type="search" name="query" aria-label="Search forum posts" placeholder="Search or create a post…" value="${esc(forum.query)}">
      ${canCompose ? `<button type="button" class="ss-primary" data-ss-action="${forum.composing ? 'close-draft' : 'new-post'}">${svg('post')} ${forum.composing ? 'Close Composer' : (forum.draft.title || forum.draft.text || forum.draft.tags.length) ? 'Resume Draft' : 'New Post'}</button>` : participationRestriction}</div>
      ${canCompose && forum.composing ? draftForm() : ''}
      <div class="ss-filters" aria-label="Filter and sort posts"><details class="ss-filter-dropdown"><summary class="ss-chip">${svg('sort')} Sort &amp; View ${svg('chevron')}</summary><div class="ss-sort-menu">
      <label>Sort by<select name="sort"><option value="activity" ${forum.sort === 'activity' ? 'selected' : ''}>Recent Activity</option><option value="creation" ${forum.sort === 'creation' ? 'selected' : ''}>Creation Date</option></select></label>
      <label>View As<select name="layout"><option value="list" ${forum.view === 'list' ? 'selected' : ''}>List View</option><option value="gallery" ${forum.view === 'gallery' ? 'selected' : ''}>Gallery View</option></select></label></div></details>
      ${Object.keys(tags).slice(0, 2).map(id => chip(id, 'filter', forum.filters.includes(id))).join('')}
      <details class="ss-filter-dropdown"><summary class="ss-chip" data-ss-tag-summary>${forum.filters.length ? `<b>${forum.filters.length}</b>` : 'All'} ${svg('chevron')}</summary><div class="ss-tag-menu">${Object.keys(tags).map(id => chip(id, 'filter', forum.filters.includes(id))).join('')}<button type="button" class="ss-secondary" data-ss-action="clear-tags">Clear tags</button></div></details></div>
      <div class="ss-post-list"></div></div></div>${selected ? postPane(selected) : ''}</section>`;
    chat.peopleSearch?.mount?.({
      route: chat.current(), toolbar: root.querySelector(selected ? '.ss-post-pane .ss-bar' : '.ss-forum-index .ss-bar'), body: root.querySelector('.ss-forum'),
      scope: { id: 'forum', title: forumTitle, server: serverId, type: 'forum' },
    });
    drawCards(root);
    root.querySelector('.ss-forum-scroll').scrollTop = forum.listScroll;
    if (selected) root.querySelector('.ss-post-conversation').scrollTop = forum.postScroll[selected.id] ?? 0;
    for (const input of root.querySelectorAll('.ss-forum [name="title"], .ss-forum textarea')) {
      const caret = forumCarets.get(input.id);
      if (caret) input.setSelectionRange(...caret);
    }
    syncForumPosts();
    if (asked && selected) {
      const reply = route.params.reply && document.getElementById(route.params.reply);
      const result = reply && root.contains(reply) ? reply : root.querySelector('.ss-post-heading h2');
      queueMicrotask(() => {
        if (!result.isConnected || chat.current() !== route) return;
        result.scrollIntoView({ block: 'nearest' });
        result.focus({ preventScroll: true });
        if (result === reply) result.classList.add('ss-jump-target');
      });
    }
  }

  function captureForum(root) {
    const index = root.querySelector('.ss-forum-scroll');
    const discussion = root.querySelector('.ss-post-conversation');
    if (index) forum.listScroll = index.scrollTop;
    if (discussion && forum.selected) forum.postScroll[forum.selected] = discussion.scrollTop;
    const input = document.activeElement;
    if (root.contains(input) && typeof input.selectionStart === 'number') forumCarets.set(input.id, [input.selectionStart, input.selectionEnd, input.selectionDirection]);
    saveForum();
  }

  const toggle = (ids, id) => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id];
  function refreshFilters(root) {
    root.querySelectorAll('[data-ss-action="filter"]').forEach(item => item.setAttribute('aria-pressed', String(forum.filters.includes(item.dataset.id))));
    root.querySelector('[data-ss-tag-summary]').innerHTML = `${forum.filters.length ? `<b>${forum.filters.length}</b>` : 'All'} ${svg('chevron')}`;
    drawCards(root);
  }

  function forumAction(action, control, root) {
    captureForum(root);
    switch (action) {
      case 'post':
        forum.selected = control.dataset.id;
        forum.open = true;
        renderForum(root);
        root.querySelector('.ss-post-heading h2').focus({ preventScroll: true });
        break;
      case 'close-post':
        forum.open = false;
        renderForum(root);
        (root.querySelector(`[data-ss-action="post"][data-id="${forum.selected}"]`) ?? root.querySelector('[name="query"]')).focus({ preventScroll: true });
        break;
      case 'new-post':
        forum.composing = true;
        forum.open = false;
        forum.listScroll = 0;
        renderForum(root);
        root.querySelector('[name="title"]').focus();
        break;
      case 'close-draft':
        forum.composing = false;
        renderForum(root);
        focusAction(root, 'new-post');
        break;
      case 'discard': {
        const dialog = makeDialog('Discard draft?');
        dialog.querySelector('.ss-dialog-body').textContent = 'The draft title, message, and tags will be removed.';
        dialog.querySelector('.ss-dialog-apply').textContent = 'Discard Draft';
        dialog.querySelector('form').addEventListener('submit', event => {
          event.preventDefault();
          forum.draft = newDraft();
          forum.composing = false;
          forumCarets.delete('ss-draft-title');
          forumCarets.delete('ss-draft-message');
          saveForum();
          renderForum(root);
          dialog.close();
        });
        dialog.addEventListener('close', () => { if (control.isConnected) control.focus(); else focusAction(root, 'new-post'); });
        dialog.showModal();
        dialog.querySelector('footer [data-ss-action="cancel"]').focus();
        break;
      }
      case 'draft-tag':
        forum.draft.tags = toggle(forum.draft.tags, control.dataset.id);
        control.setAttribute('aria-pressed', String(forum.draft.tags.includes(control.dataset.id)));
        refreshDiscard(root.querySelector('.ss-post-draft'));
        break;
      case 'clear':
        forum.query = '';
        root.querySelector('[name="query"]').value = '';
        root.querySelector('[name="query"]').focus();
        // fall through
      case 'clear-tags': forum.filters = []; refreshFilters(root); break;
      case 'filter': forum.filters = toggle(forum.filters, control.dataset.id); refreshFilters(root); break;
      case 'follow': {
        const post = forum.posts.find(item => item.id === forum.selected);
        post.following = !post.following;
        const label = post.following ? 'Unfollow post' : 'Follow post';
        control.setAttribute('aria-pressed', String(post.following));
        control.setAttribute('aria-label', label);
        control.title = label;
        notice(post.following ? 'Following this post.' : 'Unfollowed this post.');
        syncForumPosts();
        break;
      }
      case 'guidelines': {
        const dialog = makeDialog('Post Guidelines');
        dialog.querySelector('.ss-dialog-body').innerHTML = '<p>One topic per post. Use the title to name a technique, material, or event so another maker can find it later.</p><p>Choose tags that fit. Keep follow-up questions and results in the original post.</p>';
        dialog.querySelector('.ss-dialog-apply').textContent = 'Got it';
        dialog.querySelector('form').addEventListener('submit', event => { event.preventDefault(); dialog.close(); });
        dialog.addEventListener('close', () => control.focus());
        dialog.showModal();
        break;
      }
    }
    saveForum();
  }

  function refreshDiscard(form) {
    const discard = form.querySelector('[data-ss-action="discard"]');
    const hasDraft = !!(forum.draft.title || forum.draft.text || forum.draft.tags.length);
    if (hasDraft && !discard) form.querySelector('[type="submit"]').insertAdjacentHTML('beforebegin', '<button type="button" class="ss-secondary" data-ss-action="discard">Discard Draft</button>');
    else if (!hasDraft) discard?.remove();
  }

  document.addEventListener('click', event => {
    const accountControl = event.target.closest('[data-ss-voice-control]');
    if (accountControl) { updateVoice(accountControl.dataset.ssVoiceControl, accountControl); return; }
    const control = event.target.closest('[data-ss-action]');
    if (!control) return;
    const action = control.dataset.ssAction;
    if (action === 'open-forum-post') {
      chat.navigate({ destination: 'forum', params: { post: control.dataset.id } });
      return;
    }
    if (control.closest('.ss-voice, .ss-broadcast, .ss-direct-call, #voice-status, #voice-roster, #connected-preview')) updateVoice(action, control);
    const forumRoot = control.closest('.ss-forum')?.parentElement;
    if (forumRoot) forumAction(action, control, forumRoot);
  });
  document.addEventListener('input', event => {
    const input = event.target;
    const root = input.closest('.ss-forum')?.parentElement;
    if (!root) return;
    if (input.name === 'query') {
      forum.query = input.value;
      drawCards(root);
    } else if (input.name === 'reply') {
      forum.replies[forum.selected] = input.value;
      input.form.querySelector('button').disabled = !input.value.trim();
    } else if (input.name === 'title' || input.name === 'text') {
      forum.draft[input.name] = input.value;
      refreshDiscard(input.form);
    }
    saveForum();
  });
  document.addEventListener('selectionchange', () => {
    const input = document.activeElement;
    if (input?.closest('.ss-forum') && typeof input.selectionStart === 'number') forumCarets.set(input.id, [input.selectionStart, input.selectionEnd, input.selectionDirection]);
  });
  document.addEventListener('change', event => {
    const select = event.target;
    const root = select.closest('.ss-forum')?.parentElement;
    if (!root || (select.name !== 'sort' && select.name !== 'layout')) return;
    if (select.name === 'sort') forum.sort = select.value; else forum.view = select.value;
    drawCards(root);
    saveForum();
  });
  document.addEventListener('submit', event => {
    const form = event.target;
    const root = form.closest('.ss-forum')?.parentElement;
    if (!root) return;
    event.preventDefault();
    if (!mayParticipate()) { notice('You cannot post while timed out or removed.'); return; }
    captureForum(root);
    if (form.dataset.ssForm === 'reply') {
      const text = form.elements.reply.value.trim();
      if (!text) return;
      const post = forum.posts.find(item => item.id === forum.selected);
      post.replies.push({ author: communityActor(), text, at: Date.now() });
      delete post.older;
      delete forum.replies[post.id];
      forumCarets.delete(`ss-reply-${post.id}`);
      renderForum(root);
      const conversation = root.querySelector('.ss-post-conversation');
      conversation.scrollTop = conversation.scrollHeight;
      forum.postScroll[post.id] = conversation.scrollTop;
      root.querySelector('[name="reply"]').focus({ preventScroll: true });
      notice('Reply sent.');
    } else if (form.dataset.ssForm === 'post') {
      const title = form.elements.title.value.trim();
      const text = form.elements.text.value.trim();
      if (!title || !text) { form.elements[title ? 'text' : 'title'].focus(); notice('Enter a post title and message.'); return; }
      const post = { id: `post-${forum.posts.length + 1}`, author: communityActor(), title, text, tags: forum.draft.tags, at: Date.now(), replies: [] };
      forum.posts.push(post);
      forum.selected = post.id;
      forum.open = true;
      forum.composing = false;
      forum.draft = newDraft();
      forumCarets.delete('ss-draft-title');
      forumCarets.delete('ss-draft-message');
      forum.query = '';
      forum.filters = [];
      forum.listScroll = 0;
      renderForum(root);
      root.querySelector('.ss-post-heading h2').focus({ preventScroll: true });
      notice('Post created.');
    }
    saveForum();
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const reply = event.target.closest('.ss-reply textarea');
    if (reply && event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      if (reply.value.trim()) reply.form.requestSubmit();
    }
    if (event.key !== 'Escape' || previewDialog || document.querySelector('.ss-dialog[open]')) return;
    const forumRoot = event.target.closest('.ss-forum')?.parentElement;
    if (forumRoot) {
      const menu = event.target.closest('details[open]');
      if (menu) { menu.open = false; menu.querySelector('summary').focus(); }
      else if (event.target.closest('.ss-post-pane')) forumAction('close-post', null, forumRoot);
      else if (event.target.closest('.ss-post-draft')) forumAction('close-draft', null, forumRoot);
    }
    if (voice.expanded && event.target.closest('.ss-voice')) updateVoice('expand', event.target);
  });

  chat.voice = {
    sync: voiceSync,
    setHostVisible,
    get connected() { return isConnected(); },
    join() { if (!isLounge()) updateVoice('join'); },
    joinStage({ speaker = false, topic = stageTopic } = {}) {
      if (!mayParticipate()) return;
      window.ChannelChatLocalAudio?.unlock();
      if (speaker) {
        if (voice.session?.kind !== 'stage') setSession({ kind: 'stage', role: 'speaker', requests: false, topic });
        else Object.assign(voice.session, { role: 'speaker', requests: false, topic });
        refreshCall();
      } else if (voice.session?.kind !== 'stage') updateVoice('join-stage');
    },
    clearStageTopic(topic) {
      if (voice.session?.kind !== 'stage' || voice.session.topic !== topic) return;
      delete voice.session.topic;
      refreshCall();
    },
    mountDirect,
  };
  const replyId = (post, index) => `ss-forum-${post.id}-reply-${index + 1}`;
  chat.forum = {
    sync: syncForumPosts,
    entries() {
      return forum.posts.flatMap(post => [
        { postId: post.id, title: post.title, text: post.text, author: name(post.author), authorId: post.author, at: post.at },
        ...post.replies.map((reply, index) => ({ postId: post.id, replyId: replyId(post, index), title: post.title, text: reply.text, author: name(reply.author), authorId: reply.author, at: reply.at })),
      ]);
    },
  };
  let selfName = name(self.id);
  document.addEventListener('channelchat:moderation', ({ detail }) => {
    if (!['timeout', 'release', 'expired', 'kick', 'rejoin', 'clock'].includes(detail.type)) return;
    if (voice.session?.actor && !participantAllowed(voice.session.actor)) {
      setSession(null);
      notice('The local voice session ended because participation is restricted.');
    }
    const openForum = document.querySelector('.ss-forum');
    if (openForum && openForum.dataset.canCompose !== String(mayParticipate())) {
      captureForum(openForum.parentElement);
      renderForum(openForum.parentElement, chat.current());
    }
    if (detail.type === 'clock' || detail.person === communityActor() || ['noor', 'ro', 'bea', 'inez'].includes(detail.person)) refreshCall();
  });
  document.addEventListener('channelchat:preferences', () => {
    syncPlayout();
    const nextName = name(self.id);
    if (selfName === nextName) {
      renderPushToTalk();
      return;
    }
    selfName = nextName;
    refreshCall();
    const forumRoot = document.querySelector('.ss-forum')?.parentElement;
    if (forumRoot) {
      captureForum(forumRoot);
      renderForum(forumRoot);
    }
  });
  chat.register({ id: 'voice', title: voiceTitle, icon: 'speaker', channel: { server: serverId, group: 'Voice Channels', label: voiceTitle }, render: renderVoice, actions: [
    { area: 'titlebar', label: 'Start Voice Call', icon: 'phone', visible: ({ room }) => dmRoom(room), open: ({ room }) => startDirect(room, false) },
    { area: 'titlebar', label: 'Start Video Call', icon: 'camera', visible: ({ room }) => dmRoom(room), open: ({ room }) => startDirect(room, true) },
  ] });
  chat.register({ id: 'stage', title: stageTitle, icon: 'stage', channel: { server: serverId, group: 'Voice Channels', label: stageTitle }, render: renderStage });
  chat.register({ id: 'forum', title: forumTitle, icon: 'forum', channel: { server: serverId, group: 'Workshop', label: forumTitle }, render: renderForum, capture: captureForum });
})();
