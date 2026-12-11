(() => {
  'use strict';

  const app = document.getElementById('app');
  const modes = {
    online: ['Online', ''],
    idle: ['Idle', ''],
    dnd: ['Do Not Disturb', 'You won’t receive desktop notifications.'],
    invisible: ['Invisible', 'You’ll appear offline, but can still use the app.'],
  };
  const themes = { pearl: 'Pearl', light: 'Light', ash: 'Ash', dark: 'Dark', onyx: 'Onyx', system: 'Sync with computer' };
  const density = { compact: 'Compact', default: 'Default', spacious: 'Spacious' };
  const profileDefaults = { name: 'Jules Rowan', pronouns: '', about: 'Making things at Lantern Workshop.' };
  const defaults = {
    profile: profileDefaults, mode: 'online', customStatus: '', expires: 0,
    theme: 'pearl', density: 'default', compactChat: false, fontSize: 16, groupSpacing: 12,
    highContrast: false, saturation: 100, reducedMotion: false,
    desktopNotifications: true, unreadBadge: true, messageSound: true, voiceSound: true,
    inputMode: 'activity', inputVolume: 100, outputVolume: 100,
    cosmetics: {}, requestScope: 'all',
  };
  const key = 'channel-chat-user-settings-v1';
  const state = { ...defaults };
  try { Object.assign(state, JSON.parse(localStorage.getItem(key))); } catch { /* File storage can be unavailable. */ }

  const groups = {
    'User Settings': {
      account: ['My Account', 'user', 'security standing username email phone password'],
      profiles: ['Profiles', 'profile', 'display name pronouns about me bio'],
      content: ['Content & Social', 'profile', 'direct messages messaging permissions message requests'], privacy: ['Data & Privacy', 'lock', 'download export request data package'],
      family: ['Family Center', 'group'], authorized: ['Authorized Apps', 'apps'],
      devices: ['Devices', 'device'], connections: ['Connections', 'link'], clips: ['Clips', 'video'],
    },
    'Billing Settings': {
      nitro: ['Membership', 'sparkles'], boost: ['Server Boost', 'boost'], subscriptions: ['Subscriptions', 'ring', 'membership plus basic plan renewal cancellation'],
      gifts: ['Gift Inventory', 'gift'], billing: ['Billing', 'card'],
    },
    'App Settings': {
      appearance: ['Appearance', 'palette', 'theme light dark onyx ash density compact spacing font'],
      accessibility: ['Accessibility', 'access', 'contrast color saturation motion animation'],
      voice: ['Voice & Video', 'voice', 'microphone input output volume push to talk'],
      notifications: ['Notifications', 'bell', 'desktop unread badge sound messages voice'],
    },
  };
  const pages = Object.assign({}, ...Object.values(groups));
  const paths = {
    search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12 4 4L19 6"/>',
    user: '<circle cx="12" cy="7" r="3.5"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    profile: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M6 16c0-4 6-4 6 0m2-6h4m-4 4h4"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/>',
    group: '<circle cx="9" cy="7" r="3"/><path d="M2 21v-2a7 7 0 1 1 14 0v2m0-17a3 3 0 0 1 0 6m2 3a6 6 0 0 1 4 6v2"/>',
    apps: '<path d="M3 3h7v7H3zm11 0h7v7h-7zm-11 11h7v7H3zm11 0h7v7h-7z"/>',
    device: '<rect x="2" y="4" width="14" height="12" rx="2"/><path d="M6 20h6m-3-4v4"/><rect x="17" y="9" width="5" height="12" rx="1"/>',
    link: '<path d="m9 15 6-6M8 17l-2 2a3 3 0 0 1-4-4l5-5a3 3 0 0 1 4 0m5-3 2-2a3 3 0 0 1 4 4l-5 5a3 3 0 0 1-4 0"/>',
    video: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="m10 10 5 3-5 3zM3 6l15-4"/>',
    sparkles: '<path d="M9 3v12m-6-6h12m-10-4 8 8m0-8-8 8m13 1v6m-3-3h6"/>',
    boost: '<path d="m12 2 7 10-7 10-7-10zm0 5 3 5-3 5-3-5z"/>',
    ring: '<path d="M19 8a8 8 0 0 0-14 0m0 8a8 8 0 0 0 14 0M5 3v5H1m18 13v-5h4M11 8h3l-4 4h4l-4 4"/>',
    gift: '<path d="M3 8h18v4H3zm2 4v9h14v-9m-7-4v13m0-13C5 8 5 3 8 3c2 0 4 5 4 5zm0 0c7 0 7-5 4-5-2 0-4 5-4 5z"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20m-16 5h4"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18h1c3 0 0-5 3-5h2a3 3 0 0 0 3-3 10 10 0 0 0-9-10z"/><path d="M7 10h.01M10 7h.01M14 7h.01M17 10h.01"/>',
    access: '<circle cx="12" cy="4" r="2"/><path d="m3 8 9 2 9-2m-9 2v4m0 0-4 7m4-7 4 7"/>',
    voice: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 1 0 14 0v-2m-7 9v3m-4 0h8"/>',
    bell: '<path d="M18 9a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9zm-8 12h4"/>',
    edit: '<path d="m4 16 12-12 4 4L8 20H4zm10-10 4 4"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    sync: '<path d="M19 8a8 8 0 0 0-14 0m0 8a8 8 0 0 0 14 0M5 3v5H1m18 13v-5h4"/>',
  };
  const icon = name => `<svg class="prefs-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
  const button = (label, action, kind = '') => `<button type="button" class="prefs-button ${kind}" data-prefs-action="${action}">${label}</button>`;
  const text = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const dot = mode => `<span class="prefs-dot" data-mode="${mode}" aria-hidden="true"></span>`;
  const cosmeticKinds = { decoration: 'Avatar Decoration', nameplate: 'Nameplate', effect: 'Profile Effect', frame: 'Profile Frame' };
  const cosmetic = id => id == null ? undefined : window.ChannelChatPersonalCatalog?.cosmetic(id);
  function paintCosmetics(element) {
    for (const kind of Object.keys(cosmeticKinds)) {
      const accent = cosmetic(state.cosmetics[kind])?.accent;
      if (typeof accent === 'string' && /^#[0-9a-f]{6}$/i.test(accent)) element.style.setProperty(`--prefs-${kind}`, accent);
      else element.style.removeProperty(`--prefs-${kind}`);
    }
  }

  function applyCosmetic(kind, id) {
    if (!Object.hasOwn(cosmeticKinds, kind)) return false;
    if (id == null) delete state.cosmetics[kind];
    else {
      const owned = window.ChannelChatPersonalCatalog?.collection().some(item => item.id === id && item.kind === kind);
      if (!owned) return false;
      state.cosmetics[kind] = id;
    }
    save();
    if (settings.open && page === 'profiles') {
      body.querySelector('.prefs-cosmetics').innerHTML = cosmeticFields();
    }
    if (!popup.hidden) paintCosmetics(popup);
    return true;
  }
  const avatar = (mode = state.mode) => `<span class="prefs-avatar" aria-hidden="true">JR${dot(mode)}</span>`;
  const banner = `<svg class="prefs-banner" viewBox="0 0 650 115" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path fill="#7262b0" d="m0 105 58-40 42 35 22-19 49 34H0zm438 10 62-52 34 25 67-69 49 47v49z"/>
    <path fill="#4a75ad" d="m45 115 61-31 26 24 54-54 58 61zm325 0 57-36 26 17 29-14 56 33z"/>
    <path fill="#89bfcb" d="M274 115V68a23 23 0 0 1 46 0v47zm-8-38a8 8 0 0 1 8 8v21h-16V85a8 8 0 0 1 8-8zm62-5a8 8 0 0 1 8 8v19h-16V80a8 8 0 0 1 8-8z"/>
    <rect x="281" y="61" width="32" height="20" rx="8" fill="#353768"/><rect x="286" y="68" width="6" height="5" rx="2" fill="#eddfad"/><rect x="302" y="68" width="6" height="5" rx="2" fill="#eddfad"/>
    <path fill="#e8c3fc" d="m67 20 2 7 7 2-7 2-2 7-2-7-7-2 7-2zm328 5 3 11 11 3-11 3-3 11-3-11-11-3 11-3zm165 0 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><circle cx="221" cy="32" r="3" fill="#b0c2fb"/><circle cx="458" cy="55" r="3" fill="#b0c2fb"/>
  </svg>`;

  const settings = document.createElement('dialog');
  settings.className = 'prefs-settings';
  settings.setAttribute('aria-labelledby', 'prefs-title');
  settings.innerHTML = `<aside class="prefs-sidebar">
      <button class="prefs-self" type="button" data-prefs-action="edit-profile" aria-label="Edit Profiles"><span class="prefs-self-avatar"></span><span><strong class="prefs-self-name"></strong><small>Edit Profiles ${icon('edit')}</small></span></button>
      <label class="prefs-search">${icon('search')}<input type="search" aria-label="Search Settings" placeholder="Search"></label>
      <nav class="prefs-nav" aria-label="User Settings"></nav>
    </aside>
    <header class="prefs-header"><h1 id="prefs-title">My Account</h1><button type="button" class="prefs-close" data-prefs-action="close" aria-label="Close User Settings" title="Close (Esc)">${icon('close')}</button></header>
    <div class="prefs-scroll"><div class="prefs-body"></div></div>
    <div class="prefs-unsaved" hidden><strong>Careful — you have unsaved changes!</strong>${button('Reset', 'reset-profile')}${button('Save Changes', 'save-profile', 'prefs-primary')}</div>`;
  const sidebar = settings.querySelector('.prefs-nav');
  const search = settings.querySelector('input[type=search]');
  const body = settings.querySelector('.prefs-body');
  const scroll = settings.querySelector('.prefs-scroll');
  const unsaved = settings.querySelector('.prefs-unsaved');

  const confirmation = document.createElement('dialog');
  confirmation.className = 'prefs-small';
  confirmation.setAttribute('aria-labelledby', 'prefs-discard-title');
  confirmation.innerHTML = `<h2 id="prefs-discard-title">Unsaved changes</h2><p>Discard your profile changes?</p><footer>${button('Keep Editing', 'keep-editing')}${button('Discard', 'discard', 'prefs-danger')}</footer>`;
  const popup = document.createElement('div');
  popup.className = 'prefs-popup';
  popup.id = 'prefs-profile-controls';
  popup.setAttribute('role', 'region');
  popup.setAttribute('aria-label', 'Your profile');
  popup.hidden = true;
  const custom = document.createElement('dialog');
  custom.className = 'prefs-small';
  custom.setAttribute('aria-labelledby', 'prefs-custom-title');
  custom.innerHTML = `<form><h2 id="prefs-custom-title">Set a custom status</h2>
    <label>What’s happening?<input name="statusText" maxlength="128" placeholder="What are you up to?" required></label>
    <label>Clear After<select name="duration"><option value="" hidden>Keep current expiration</option><option value="0">Don’t clear</option><option value="86400000" selected>Today</option><option value="14400000">4 hours</option><option value="3600000">1 hour</option><option value="1800000">30 minutes</option></select></label>
    <label>Status<select name="presence">${Object.entries(modes).map(([id, [label]]) => `<option value="${id}">${label}</option>`).join('')}</select></label>
    <footer>${button('Cancel', 'close-custom')}<button class="prefs-button prefs-primary" type="submit">Save</button></footer></form>`;
  const notice = document.createElement('aside');
  notice.className = 'prefs-notice';
  notice.hidden = true;
  notice.setAttribute('role', 'status');
  app.after(settings, confirmation, popup, custom, notice);

  let page = 'account';
  let accountTab = 'security';
  let draft = { ...state.profile };
  let settingsOrigin;
  let popOrigin;
  let pendingDiscard;
  let expiryTimer;
  let noticeTimer;
  const systemTheme = matchMedia('(prefers-color-scheme: light)');

  function apply() {
    const root = document.documentElement;
    if (state.theme === 'pearl') delete root.dataset.channelTheme;
    else root.dataset.channelTheme = state.theme === 'system' ? (systemTheme.matches ? 'light' : 'dark') : state.theme;
    root.dataset.channelDensity = state.density;
    root.toggleAttribute('data-channel-compact-chat', state.compactChat);
    root.toggleAttribute('data-channel-contrast', state.highContrast);
    root.toggleAttribute('data-channel-reduced-motion', state.reducedMotion);
    root.toggleAttribute('data-channel-hide-unread', !state.unreadBadge);
    root.style.setProperty('--channel-saturation', `${state.saturation}%`);
    root.style.setProperty('--channel-chat-size', `${state.fontSize}px`);
    root.style.setProperty('--channel-group-space', `${state.groupSpacing}px`);
    const profileButton = app.querySelector('[data-preferences-profile]');
    profileButton.dataset.mode = state.mode;
    profileButton.setAttribute('aria-controls', popup.id);
    profileButton.setAttribute('aria-label', [state.profile.name, modes[state.mode][0], state.customStatus].filter(Boolean).join(' — '));
    app.querySelector('[data-preferences-name]').textContent = state.profile.name;
    app.querySelector('[data-preferences-status]').textContent = state.customStatus || modes[state.mode][0];
    settings.querySelector('.prefs-self-avatar').innerHTML = avatar();
    settings.querySelector('.prefs-self-name').textContent = state.profile.name;
    paintCosmetics(profileButton);
    paintCosmetics(settings);
    if (state.mode === 'dnd' || !state.desktopNotifications) notice.hidden = true;
  }

  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* Keep current-session settings. */ }
    apply();
    document.dispatchEvent(new CustomEvent('channelchat:preferences'));
  }

  function expireStatus() {
    clearTimeout(expiryTimer);
    if (!state.expires) return;
    const remaining = state.expires - Date.now();
    if (remaining > 0) {
      expiryTimer = setTimeout(expireStatus, remaining);
      return;
    }
    state.customStatus = '';
    state.expires = 0;
    save();
    if (!popup.hidden) {
      popup.querySelector('[data-prefs-action=edit-custom]').textContent = '⊕ Add Status';
      const clear = popup.querySelector('[data-prefs-action=clear-custom]');
      if (clear === document.activeElement) popup.querySelector('[data-prefs-action=edit-custom]').focus();
      clear?.remove();
    }
  }

  function dirty() {
    return Object.keys(draft).some(field => draft[field] !== state.profile[field]);
  }

  function ifClean(next) {
    if (!dirty()) { next(); return; }
    pendingDiscard = next;
    confirmation.showModal();
    confirmation.querySelector('[data-prefs-action=keep-editing]').focus();
  }

  function renderNav() {
    const query = search.value.trim().toLowerCase();
    sidebar.innerHTML = Object.entries(groups).map(([group, entries]) => {
      const choices = Object.entries(entries).filter(([, [label, , keywords]]) => !query || (keywords && `${group} ${label} ${keywords}`.toLowerCase().includes(query)));
      if (!choices.length) return '';
      return `<section><h2>${group}</h2>${choices.map(([id, [label, glyph, keywords]]) =>
        `<button type="button" data-prefs-page="${id}" ${id === page ? 'aria-current="page"' : ''} ${keywords ? '' : 'aria-disabled="true" tabindex="-1" title="Not available in the local app"'}>${icon(glyph)}${label}</button>`).join('')}</section>`;
    }).join('') || '<p class="prefs-empty">No matching settings.</p>';
  }

  function account() {
    return `<div class="prefs-tabs" aria-label="My Account sections"><button type="button" data-prefs-account="security" aria-pressed="${accountTab === 'security'}">Security</button><button type="button" data-prefs-account="standing" aria-pressed="${accountTab === 'standing'}">Standing</button></div>` + (accountTab === 'security' ? `
      <section class="prefs-account-card">
        ${banner}
        <div class="prefs-account-person">${avatar()}<h2>${text(state.profile.name)}</h2>${button('Edit User Profile', 'edit-profile', 'prefs-primary')}</div>
        <dl class="prefs-account-data">
          <div><dt>Display Name</dt><dd>${text(state.profile.name)}</dd>${button('Edit', 'edit-name')}</div>
          <div><dt>Username</dt><dd>jules</dd></div>
          <div><dt>Email</dt><dd>No email is stored in this example.</dd></div>
          <div><dt>Phone Number</dt><dd>No phone number is linked.</dd></div>
        </dl>
      </section>
      <section class="prefs-section"><h2>Password and Authentication</h2><p>This example has no sign-in or connected account. Password and multi-factor authentication are unavailable.</p></section>` : `
      <section class="prefs-section"><h2>Account Standing</h2><p>This local profile has no moderation history or account standing data.</p></section>`);
  }

  function profiles() {
    return `<div class="prefs-tabs"><span aria-current="page">Main Profile</span><span title="Not available in this local example">Per-server Profiles</span></div>
      <div class="prefs-profile-work">
        <form class="prefs-fields">
          <label>Display Name<input name="name" maxlength="32" required value="${text(draft.name)}"></label>
          <label>Pronouns<input name="pronouns" maxlength="40" value="${text(draft.pronouns)}" placeholder="Add your pronouns"></label>
          <label>About Me<textarea name="about" maxlength="190" rows="5" placeholder="Tell people a little about yourself"></textarea><output class="prefs-counter"></output></label>
        </form>
        <section class="prefs-preview"><h2>Preview</h2><div class="prefs-preview-card">${banner}${avatar()}<div><strong class="prefs-preview-name"></strong><p>jules</p><p class="prefs-preview-pronouns"></p><p class="prefs-preview-about"></p></div></div></section>
      </div><section class="prefs-section prefs-cosmetics">${cosmeticFields()}</section>`;
  }

  function cosmeticFields() {
    return '<h2>Profile Cosmetics</h2>' + Object.entries(cosmeticKinds).map(([kind, label]) => {
      const item = cosmetic(state.cosmetics[kind]);
      return `<div class="prefs-cosmetic-row"><div><strong>${label}</strong><br><small>${item ? text(item.name) : 'None equipped'}</small></div>${item ? button(`Remove ${label}`, `remove-${kind}`) : ''}</div>`;
    }).join('') + button('Go to Shop', 'open-shop');
  }

  function paintProfileDraft() {
    body.querySelector('.prefs-preview-name').textContent = draft.name.trim() || 'jules';
    body.querySelector('.prefs-preview-pronouns').textContent = draft.pronouns;
    body.querySelector('.prefs-preview-about').textContent = draft.about;
    body.querySelector('.prefs-counter').textContent = `${draft.about.length} / 190`;
    unsaved.hidden = !dirty();
  }

  function options(name, label, choices, className = '') {
    return `<fieldset class="prefs-options ${className}"><legend>${label}</legend>${Object.entries(choices).map(([id, title]) => `<label><input type="radio" name="${name}" value="${id}" ${String(state[name]) === id ? 'checked' : ''}>${name === 'theme' ? `<span class="prefs-theme-swatch" data-theme="${id}" aria-hidden="true">${id === 'system' ? icon('sync') : ''}</span>` : ''}<span>${title}</span></label>`).join('')}</fieldset>`;
  }
  function toggle(name, label, description) {
    return `<label class="prefs-toggle"><span><strong>${label}</strong><small>${description}</small></span><input role="switch" type="checkbox" name="${name}" ${state[name] ? 'checked' : ''}></label>`;
  }
  function slider(name, label, min, max, unit, description = '') {
    return `<label class="prefs-range"><strong>${label}</strong><output>${state[name]}${unit}</output>${description ? `<small>${description}</small>` : ''}<input type="range" name="${name}" min="${min}" max="${max}" data-unit="${unit}" value="${state[name]}" aria-valuetext="${state[name]}${unit}"></label>`;
  }

  function appearance() {
    return `<h2>Appearance</h2>
      <div class="prefs-chat-sample"><div class="prefs-demo-message">${avatar()}<div><strong>${text(state.profile.name)}</strong> <time>4:20 PM</time><p>That looks good to me!</p></div></div><div class="prefs-demo-message"><span class="prefs-demo-other">SL</span><div><strong>Sam Lee</strong> <time>4:22 PM</time><p>Great — I’ll bring it to the next review.</p></div></div></div>
      <section class="prefs-section"><h2>Theme</h2><p>Adjust the color of the interface for better visibility.</p>${options('theme', 'Default Themes', themes, 'prefs-themes')}</section>
      <section class="prefs-section">${options('density', 'UI Density', density)}<p>Adjust the spacing around content and navigation. Message spacing is set separately.</p></section>
      <section class="prefs-section"><h2>Message Spacing</h2>${options('compactChat', 'Chat Message Display', { false: 'Default', true: 'Compact' })}
      ${slider('fontSize', 'Chat Font Scaling', 12, 24, ' px')}${slider('groupSpacing', 'Message Group Spacing', 0, 32, ' px')}</section>`;
  }

  function accessibility() {
    return `<h2>Accessibility</h2>
      <section class="prefs-section">${toggle('highContrast', 'High Contrast Mode', 'Make borders and secondary text easier to see.')}
      ${slider('saturation', 'Saturation', 0, 100, '%', 'Adjust the richness of colors in the app.')}
      ${toggle('reducedMotion', 'Enable Reduced Motion', 'Reduce non-essential transitions and animations.')}</section>`;
  }

  function voice() {
    return `<h2>Voice &amp; Video</h2>
      <section class="prefs-section"><h2>Voice Settings</h2><p>No microphone or camera is accessed and no audio is transmitted.</p>
        ${slider('inputVolume', 'Input Volume', 0, 100, '%', 'Adjust the gain of a fixed example signal below.')}
        <label class="prefs-test-level">Example input level<meter min="0" max="100" value="${state.inputVolume * 0.72}"></meter></label>
        ${slider('outputVolume', 'Output Volume', 0, 100, '%', 'Adjust playback level for the local voice preview.')}
        ${button('Test Output', 'test-output')}
      </section><section class="prefs-section">${options('inputMode', 'Input Mode', { activity: 'Voice Activity', push: 'Push to Talk' })}</section>`;
  }

  function notifications() {
    return `<h2>Notifications</h2>
      <section class="prefs-section">${toggle('desktopNotifications', 'Enable Desktop Notifications', 'Show notification banners. Do Not Disturb silences them.')}
      ${toggle('unreadBadge', 'Enable Unread Message Badge', 'Show the unread indicator in the app without changing what’s unread.')}</section>
      <section class="prefs-section"><h2>Sounds</h2>
      ${toggle('messageSound', 'Message', 'Play a sound when a message notification arrives.')}
      ${toggle('voiceSound', 'Voice Activity', 'Play a sound for voice notifications.')}
      <div class="prefs-button-row">${button('Preview Message Notification', 'preview-message')}${button('Preview Voice Notification', 'preview-voice')}</div>
      <p>Previews use this window. The example does not register OS notifications or connect to a message service.</p><p class="prefs-preview-result" role="status"></p></section>`;
  }

  function content() {
    return `<h2>Content &amp; Social</h2>
      <section class="prefs-section"><h2>Message Requests</h2><p>Choose which pending requests from people you don’t know are shown in the local requests inbox. Hidden requests are not deleted.</p>
        <form class="prefs-request-form">
          ${options('requestScope', 'Show requests from', { all: 'All senders', shared: 'People who share a server', none: 'No unknown senders' })}
          <div class="prefs-button-row"><button class="prefs-button prefs-primary" type="submit" disabled>Save Changes</button>${button('View Message Requests', 'view-requests')}</div>
          <p role="status"></p>
        </form></section>`;
  }

  function privacy() {
    return `<h2>Data &amp; Privacy</h2>
      <section class="prefs-section"><h2>Request Your Data</h2><p>Download this example’s saved profile and preferences as a JSON file. Unsaved edits, other people’s messages, and data held by the live service are not included.</p>
      ${button('Download Local Settings', 'export-settings', 'prefs-primary')}</section>`;
  }

  function subscriptions() {
    const nitro = window.ChannelChat.people.jules.nitro;
    return `<h2>Subscriptions</h2>
      <section class="prefs-section"><h2>${nitro ? 'Membership Plus' : 'No active subscriptions'}</h2><p>${nitro ? 'This sample account has the Plus plan enabled to show member features.' : 'This sample account has no subscription.'} Payment, renewal, and cancellation require a live account and aren’t available here.</p></section>`;
  }

  const views = { account, profiles, content, privacy, subscriptions, appearance, accessibility, voice, notifications };

  function allowsMessageRequest(request) {
    return state.requestScope === 'all' || (state.requestScope === 'shared' && request.sharedServers.length > 0);
  }

  function exportSettings() {
    const file = new Blob([JSON.stringify({ username: 'jules', ...state }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const download = document.createElement('a');
    download.href = url;
    download.download = 'channel-chat-settings.json';
    settings.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function selectPage(id, focusHeading = false) {
    page = id;
    settings.querySelector('#prefs-title').textContent = pages[id][0];
    body.innerHTML = views[id]();
    settings.classList.toggle('prefs-editing-profile', id === 'profiles');
    unsaved.hidden = true;
    if (id === 'profiles') {
      body.querySelector('[name=about]').value = draft.about;
      paintProfileDraft();
    }
    scroll.scrollTop = 0;
    renderNav();
    if (focusHeading) {
      const title = settings.querySelector('#prefs-title');
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }

  function openSettings(origin, id = 'account') {
    settingsOrigin = origin;
    draft = { ...state.profile };
    accountTab = 'security';
    search.value = '';
    selectPage(id);
    settings.showModal();
    settings.querySelector('.prefs-close').focus();
  }

  function open(id = 'account') {
    if (!Object.hasOwn(views, id)) return false;
    if (settings.open) {
      if (id !== page) ifClean(() => selectPage(id, true));
    } else {
      closePopup(false);
      openSettings(document.activeElement, id);
    }
    return true;
  }

  function requestClose(afterClose) {
    ifClean(() => {
      if (notice.parentNode === settings) {
        notice.hidden = true;
        app.after(notice);
      }
      settings.close();
      settingsOrigin?.focus({ preventScroll: true });
      afterClose?.();
    });
  }

  function closePopup(restoreFocus) {
    popup.hidden = true;
    popOrigin?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) popOrigin?.focus({ preventScroll: true });
  }

  function paintPopup(choose = false) {
    paintCosmetics(popup);
    popup.innerHTML = `<header>${banner}${avatar()}<button class="prefs-status-bubble" type="button" data-prefs-action="edit-custom">${text(state.customStatus || '⊕ Add Status')}</button></header>
      <div class="prefs-popup-body"><strong>${text(state.profile.name)}</strong><p>jules${state.profile.pronouns ? ` · ${text(state.profile.pronouns)}` : ''}</p>
      ${state.profile.about ? `<p class="prefs-popup-about">${text(state.profile.about)}</p>` : ''}
      <div class="prefs-popup-actions">
      <button type="button" data-prefs-action="edit-profile">${icon('edit')}Edit Profile</button>
      <button type="button" data-prefs-action="choose-mode" aria-expanded="${choose}">${dot(state.mode)}<span>${modes[state.mode][0]}</span>${icon('next')}</button>
      ${choose ? `<div class="prefs-mode-options" role="group" aria-label="Online status">${Object.entries(modes).map(([id, [label, description]]) => `<button type="button" data-prefs-mode="${id}" aria-pressed="${state.mode === id}">${dot(id)}<span>${label}${description ? `<small>${description}</small>` : ''}</span>${state.mode === id ? icon('check') : ''}</button>`).join('')}</div>` : ''}
      ${state.customStatus ? '<button type="button" data-prefs-action="clear-custom">✕ <span>Clear Custom Status</span></button>' : ''}
      </div></div>`;
  }

  function positionPopup() {
    if (popup.hidden) return;
    const bounds = popOrigin.getBoundingClientRect();
    popup.style.left = `${Math.max(8, Math.min(innerWidth - popup.offsetWidth - 8, bounds.left))}px`;
    popup.style.bottom = `${Math.max(8, innerHeight - bounds.top + 8)}px`;
    popup.style.maxHeight = `${Math.max(120, bounds.top - 16)}px`;
  }

  function openCustom() {
    closePopup(false);
    const form = custom.querySelector('form');
    form.elements.statusText.value = state.customStatus;
    form.elements.statusText.setCustomValidity('');
    form.elements.presence.value = state.mode;
    form.elements.duration.value = state.customStatus ? '' : '86400000';
    custom.showModal();
    form.elements.statusText.focus();
  }

  let audio;
  function playSound(kind) {
    const volume = kind === 'voice' ? state.outputVolume / 100 : 1;
    if (!window.AudioContext || !volume) return;
    audio ??= new AudioContext();
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = kind === 'voice' ? 659 : 523;
    gain.gain.value = 0.055 * volume;
    tone.connect(gain).connect(audio.destination);
    const start = audio.currentTime;
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
    tone.start(start);
    tone.stop(start + 0.15);
  }

  function notify(kind, title, detail) {
    if (state.mode === 'dnd') return false;
    if (kind === 'voice' ? state.voiceSound : state.messageSound) playSound(kind);
    if (!state.desktopNotifications) return false;
    (settings.open ? settings : document.body).append(notice);
    const heading = document.createElement('strong');
    heading.textContent = title;
    notice.replaceChildren(heading, document.createTextNode(detail));
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 4200);
    return true;
  }

  function voiceSettings() {
    return { inputMode: state.inputMode, inputVolume: state.inputVolume, outputVolume: state.outputVolume };
  }

  function saveProfile() {
    const name = body.querySelector('[name=name]');
    name.setCustomValidity(draft.name.trim() ? '' : 'Enter a display name.');
    if (!body.querySelector('form').reportValidity()) return;
    state.profile = { name: draft.name.trim(), pronouns: draft.pronouns.trim(), about: draft.about };
    draft = { ...state.profile };
    save();
    selectPage('profiles', true);
  }

  settings.addEventListener('click', event => {
    const source = event.target.closest('button');
    if (!source) return;
    const { prefsPage: id, prefsAccount: tab, prefsAction: action } = source.dataset;
    if (id && views[id] && id !== page) ifClean(() => selectPage(id, true));
    if (tab && tab !== accountTab) { accountTab = tab; selectPage('account'); body.querySelector(`[data-prefs-account=${tab}]`).focus(); }
    if (action === 'close') requestClose();
    if (action === 'edit-profile' || action === 'edit-name') {
      if (page !== 'profiles') selectPage('profiles');
      body.querySelector('[name=name]').focus();
    }
    if (action === 'reset-profile') { draft = { ...state.profile }; selectPage('profiles', true); }
    if (action === 'save-profile') saveProfile();
    if (action === 'test-output') playSound('voice');
    if (action === 'export-settings') exportSettings();
    if (action === 'view-requests') requestClose(() => window.ChannelChat.navigate({ destination: 'message-requests' }));
    if (action === 'open-shop') requestClose(() => window.ChannelChatPersonalCatalog.openShop());
    if (action?.startsWith('remove-')) {
      applyCosmetic(action.slice(7), null);
      const group = body.querySelector('.prefs-cosmetics h2');
      group.tabIndex = -1;
      group.focus();
    }
    if (action === 'preview-message' || action === 'preview-voice') {
      const kind = action === 'preview-voice' ? 'voice' : 'message';
      const shown = notify(kind, kind === 'voice' ? 'Voice Notification Preview' : 'Message Notification Preview', kind === 'voice' ? 'Voice channel activity' : 'A new message');
      body.querySelector('.prefs-preview-result').textContent = state.mode === 'dnd' ? 'Silenced by Do Not Disturb.' : shown ? '' : 'Desktop notification banners are turned off.';
    }
  });

  search.addEventListener('input', renderNav);
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    const first = sidebar.querySelector('button:not([aria-disabled])');
    if (first) first.click();
  });
  settings.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
  settings.addEventListener('cancel', event => { event.preventDefault(); requestClose(); });
  settings.addEventListener('submit', event => {
    event.preventDefault();
    if (page === 'profiles') saveProfile();
    if (page === 'content') {
      const form = event.target;
      state.requestScope = form.elements.requestScope.value;
      save();
      form.querySelector('[name=requestScope]:checked').focus({ preventScroll: true });
      form.querySelector('[type=submit]').disabled = true;
      form.querySelector('[role=status]').textContent = 'Message request preferences saved.';
    }
  });
  settings.addEventListener('input', event => {
    const field = event.target;
    if (page === 'profiles' && Object.hasOwn(draft, field.name)) {
      field.setCustomValidity('');
      draft[field.name] = field.value;
      paintProfileDraft();
    } else if (field.type === 'range') {
      const result = field.value + field.dataset.unit;
      field.labels[0].querySelector('output').textContent = result;
      field.setAttribute('aria-valuetext', result);
      state[field.name] = field.valueAsNumber;
      if (field.name === 'inputVolume') body.querySelector('meter').value = state.inputVolume * 0.72;
      apply();
    }
  });
  settings.addEventListener('change', event => {
    const field = event.target;
    if (field.name === 'requestScope') {
      field.form.querySelector('[type=submit]').disabled = field.value === state.requestScope;
      field.form.querySelector('[role=status]').textContent = '';
      return;
    }
    if (field.type === 'checkbox' || field.name === 'compactChat') state[field.name] = field.type === 'checkbox' ? field.checked : field.value === 'true';
    else if (field.type === 'radio') state[field.name] = field.value;
    else if (field.type !== 'range') return;
    save();
  });
  confirmation.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.prefsAction;
    if (!action) return;
    const next = pendingDiscard;
    pendingDiscard = undefined;
    confirmation.close();
    if (action === 'discard') {
      draft = { ...state.profile };
      next();
    }
  });
  confirmation.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
  confirmation.addEventListener('cancel', () => { pendingDiscard = undefined; });

  document.addEventListener('click', event => {
    const profileButton = event.target.closest('[data-preferences-profile]');
    const settingsButton = event.target.closest('[data-preferences-settings]');
    if (profileButton) {
      if (!popup.hidden) { closePopup(true); return; }
      popOrigin = profileButton;
      paintPopup();
      popup.hidden = false;
      positionPopup();
      profileButton.setAttribute('aria-expanded', 'true');
      popup.querySelector('button').focus();
    } else if (settingsButton) {
      closePopup(false);
      openSettings(settingsButton);
    } else if (!popup.hidden && !event.composedPath().includes(popup)) closePopup(false);
  });
  popup.addEventListener('focusout', event => {
    if (event.relatedTarget && event.relatedTarget !== popOrigin && !popup.contains(event.relatedTarget)) closePopup(false);
  });
  popup.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    closePopup(true);
  });
  popup.addEventListener('click', event => {
    const source = event.target.closest('button');
    if (!source) return;
    const { prefsMode: mode, prefsAction: action } = source.dataset;
    if (mode) { state.mode = mode; save(); closePopup(true); }
    if (action === 'edit-profile') { closePopup(false); openSettings(popOrigin, 'profiles'); }
    if (action === 'choose-mode') {
      const expanded = source.getAttribute('aria-expanded') === 'true';
      paintPopup(!expanded);
      popup.querySelector(expanded ? '[data-prefs-action=choose-mode]' : '[data-prefs-mode][aria-pressed=true]').focus();
    }
    if (action === 'edit-custom') openCustom();
    if (action === 'clear-custom') {
      state.customStatus = '';
      state.expires = 0;
      clearTimeout(expiryTimer);
      save();
      paintPopup();
      popup.querySelector('[data-prefs-action=edit-custom]').focus();
    }
  });
  custom.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const { statusText, presence, duration } = event.currentTarget.elements;
    const value = statusText.value.trim();
    statusText.setCustomValidity(value ? '' : 'Enter a status.');
    if (!statusText.reportValidity()) return;
    state.customStatus = value;
    state.mode = presence.value;
    if (duration.value !== '') state.expires = Number(duration.value) ? Date.now() + Number(duration.value) : 0;
    save();
    expireStatus();
    custom.close();
  });
  custom.addEventListener('input', event => { if (event.target.name === 'statusText') event.target.setCustomValidity(''); });
  custom.addEventListener('click', event => { if (event.target.closest('[data-prefs-action=close-custom]')) custom.close(); });
  custom.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
  custom.addEventListener('close', () => popOrigin?.focus({ preventScroll: true }));
  window.addEventListener('resize', positionPopup);
  systemTheme.addEventListener('change', () => { if (state.theme === 'system') apply(); });

  window.ChannelChatPreferences = {
    open, voice: voiceSettings, notify, allowsMessageRequest, applyCosmetic,
    profile: () => ({ ...state.profile, mode: state.mode, customStatus: state.customStatus, cosmetics: { ...state.cosmetics } }),
  };
  apply();
  document.dispatchEvent(new CustomEvent('channelchat:preferences'));
  expireStatus();
})();
