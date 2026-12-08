(() => {
  const {state} = Board;
  const prefs = state.preferences;
  state.sampleCompanionSaved = false;

  const pageTitles = {
    home:'Profile', account:'SwissPass login', personal:'Personal details', login:'Change login information',
    companion:'Co-passenger', payment:'Payment method', notifications:'Notifications', offers:'Offers & Advertising',
    purchase:'Settings for ticket purchase', permissions:'Location access', plates:'Number plates',
    travelcards:'Travelcards', appearance:'Appearance & accessibility', help:'Help and Feedback',
    feedback:'Feedback', legal:'Legal', privacy:'Privacy', clear:'Clear sample data', logout:'Log out'
  };
  const icons = {
    account:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="3"/><path d="M5 18a8 8 0 0 1 14 0"/>',
    personal:'<circle cx="12" cy="7" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3z"/>',
    companion:'<circle cx="10" cy="7" r="3"/><path d="M3 21v-3a7 7 0 0 1 14 0v3zM17 5a3 3 0 0 1 0 6m2 3c2 1 3 3 3 6"/>',
    payment:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M5 15h5"/>',
    notifications:'<path d="M9 20a3 3 0 0 0 6 0M4 17h16c-1-2-2-3-2-7a6 6 0 0 0-12 0c0 4-1 5-2 7z"/>',
    offers:'<path d="M2 8v8a2 2 0 0 1 2 2h16a2 2 0 0 1 2-2V8a2 2 0 0 1-2-2H4a2 2 0 0 1-2 2zm13 0v2m0 4v2"/>',
    purchase:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10m-10 4h10m-10 4h10m-7-9v2m4 2v2m-4 2v2"/>',
    permissions:'<path d="M12 22S5 15 5 10a7 7 0 0 1 14 0c0 5-7 12-7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    plates:'<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 12h1m3 0h4m3 0h1"/>',
    travelcards:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 9v6m-3-3h6m4-2h5m-5 4h4"/>',
    appearance:'<circle cx="12" cy="12" r="8"/><path d="M12 4v16m0-4 5-5m-5 1 4-4"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.8-1.1 1.8m0 3v.2"/>',
    legal:'<path d="M15 5c-2-2-6-2-6 1 0 2 2 2 4 3 4 2 3 5 1 6m-5-6c-3 2-2 4 2 6 2 1 4 2 4 4 0 3-4 3-7 1"/>'
  };
  const icon = key => `<svg class="profile-icon" viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>`;
  const chevron = '<svg class="profile-chevron" viewBox="0 0 12 16" aria-hidden="true"><path d="m4 3 5 5-5 5"/></svg>';
  const row = (label, action, summary = '', glyph = '') => `<button type="button" class="profile-row" data-profile-action="${action}">${glyph ? icon(glyph) : ''}<span class="profile-row-text">${label}${summary ? `<small>${summary}</small>` : ''}</span>${chevron}</button>`;
  const link = (key, summary, glyph) => row(pageTitles[key], `open:${key}`, summary, glyph);
  const button = (label, action, kind = '') => `<button type="button" class="profile-button${kind ? ` profile-button-${kind}` : ''}" data-profile-action="${action}">${label}</button>`;
  const group = (content, heading = '') => `${heading ? `<h2 class="profile-group-title">${heading}</h2>` : ''}<div class="profile-group">${content}</div>`;
  const actions = content => `<div class="profile-actions">${content}</div>`;
  const copy = text => `<p class="profile-copy">${text}</p>`;
  const detail = (label, value) => `<div class="profile-detail"><dt>${label}</dt><dd>${value}</dd></div>`;
  const facts = content => group(`<dl class="profile-facts">${content}</dl>`);
  const toggle = (label, key, checked, explanation) => `<button type="button" class="profile-row" role="switch" aria-checked="${checked}" aria-labelledby="profile-label-${key}" aria-describedby="profile-hint-${key}" data-profile-action="toggle:${key}"><span class="profile-row-text"><span id="profile-label-${key}">${label}</span><small id="profile-hint-${key}">${explanation}</small></span><span class="profile-switch" aria-hidden="true"></span></button>`;
  const faq = (question, answer) => `<details class="profile-faq"><summary>${question}${chevron}</summary><p>${answer}</p></details>`;

  const freshLocal = () => ({offers:false, contrast:false, motion:false, plates:new Set(), feedback:null});
  let local = freshLocal();
  const frame = (key, focus = '') => ({key, focus, scroll:0, issue:''});
  let stack = [frame('home')];
  let painted;
  const current = () => stack[stack.length - 1];
  const dependencies = () => `${Object.values(prefs).join(':')}:${Boolean(state.ride)}:${state.sampleCompanionSaved}`;
  const profile = Board.register('profile', (intent, first) => {
    const key = intent?.section;
    if (key === 'permissions' || key === 'payment' || key === 'account') {
      stack = [stack[0], frame(key, key === 'account' ? 'identity' : `open:${key}`)];
      render();
      profile.top();
    } else if (first || painted !== dependencies()) {
      if (!state.ride) for (const entry of stack) entry.issue = '';
      render();
    }
  });
  profile.el.classList.add('edge', 'profile-pane');
  const scroll = profile.el.parentElement;

  function home() {
    const identity = `<div class="profile-identity-band"><button type="button" class="profile-identity" data-profile-action="identity">${icon('account')}<span><strong>${prefs.account ? 'Sample traveller' : 'Log in with SwissPass'}</strong><small>${prefs.account ? 'SwissPass · Sample account' : 'Use a sample account in this preview'}</small></span>${chevron}</button></div>`;
    return `${identity}<div class="profile-body profile-home">
      ${group(link('personal', '', 'personal') + link('companion', '', 'companion') + link('payment', '', 'payment') + link('notifications', '', 'notifications') + link('offers', '', 'offers') + link('purchase', '', 'purchase') + link('help', '', 'help') + link('legal', '', 'legal'))}
      ${prefs.account ? actions(button('Log out', 'open:logout')) : ''}
      ${group(link('plates', '', 'plates') + link('travelcards', '', 'travelcards') + link('permissions', '', 'permissions') + link('appearance', '', 'appearance'))}
    </div>`;
  }

  const goEasy = () => actions(button('Open EasyRide', 'easy'));
  const goTickets = () => actions(button('Open Tickets & Travelcards', 'tickets', 'primary'));
  const goPlan = () => actions(button('Open Plan', 'plan'));
  const pages = {
    home,
    account:() => prefs.account
      ? facts(detail('Traveller', 'Sample traveller') + detail('Login', 'Sample SwissPass account')) + group(link('personal') + link('travelcards')) + goEasy()
      : copy('Use the preset SwissPass account to explore EasyRide and linked travelcards. No SwissPass account is created or contacted.') + actions(button('Link sample account', 'sign-in', 'primary')),
    personal:() => (prefs.account
      ? facts(detail('Name', 'Sample traveller') + detail('Account type', 'SwissPass · Sample account')) + group(link('login') + link('travelcards'))
      : copy('You are using the app as a guest. Link the preset account to see its sample details.') + actions(button('Open SwissPass login', 'open:account', 'primary'))),
    login:() => copy('Changing your login email or password requires a real SwissPass account. This preview does not connect to SwissPass or accept credentials.'),
    companion:() => `${state.sampleCompanionSaved
      ? facts(detail('Traveller', 'Sample co-passenger') + detail('Fare category', 'Adult · No travelcard')) + actions(button('Remove co-passenger', 'remove-companion'))
      : copy('No co-passenger saved. This preview offers one preset adult and does not accept names or dates of birth.') + actions(button('Add sample co-passenger', 'add-companion', 'primary'))}
      ${copy('Add the sample co-passenger to a fare in Plan. EasyRide is for the signed-in traveller only.')}${goPlan()}`,
    payment:() => prefs.payment === 'demo-card'
      ? facts(detail('Payment method', 'Sample card') + detail('Status', 'Available for sample purchases and EasyRide')) + copy('No card number or payment authorisation is stored. No money moves.') + actions(button('Remove sample card', 'remove-payment')) + goEasy()
      : copy('No payment method set. Add the preset card for local checkout and EasyRide. This does not collect payment details.') + actions(button('Add sample card', 'add-payment', 'primary')),
    notifications:() => group(toggle('Trip notifications', 'notifications', prefs.notifications, 'Show sample delay and platform alerts in Trips. This does not enable device push notifications.')) + copy('Turning alerts off leaves your saved trips and commuter routes in place.') + actions(button('Open Trips', 'trips')),
    offers:() => group(toggle('Show sample offers', 'offers', local.offers, 'Show the sample offer below. No ads are downloaded or personalised.')) + (local.offers
      ? group(row('Saver Day Pass', 'shop', 'Find the sample offer in Shop & Services', 'offers'), 'Offer preview')
      : copy('Sample offers are hidden. Ordinary fares are still available in Shop & Services.')),
    purchase:() => group(
      toggle('Confirm purchases under CHF 40', 'confirm', prefs.confirm, 'This simulates the native shortcut setting. A separate confirmation is required for every sample fare.') +
      toggle('Touch ID or Face ID', 'biometric', prefs.biometric, 'Save this sample preference only. No biometric scans or device prompts are used.') +
      `<div class="profile-row profile-static"><span class="profile-row-text">Always add ticket to Wallet<small>Available in the native iOS app for eligible tickets. This preview does not issue Wallet passes.</small></span></div>`),
    permissions:() => group(toggle('Sample location access', 'location', prefs.location, 'Lets Plan show nearby stops and lets EasyRide use the preset location. Your actual location is never requested.')) + goPlan() + goEasy(),
    plates:() => copy('Select a preset to save it in Profile. P+Rail offers the same sample vehicles; its checkout selection is separate. No registration numbers are entered or sent.') +
      group(['Sample car A', 'Sample car B'].map((name, i) => toggle(name, `vehicle-${i}`, local.plates.has(i), local.plates.has(i) ? 'Saved in Profile · No registration number' : 'Not saved')).join(''), 'Preset vehicles') +
      actions(button('Open P+Rail Thun', 'parking')),
    travelcards:() => (prefs.account
      ? group(toggle('Sample Half Fare Travelcard', 'halfFare', prefs.halfFare, 'Link the preset discount for eligible sample fares. It is not valid for travel.'))
      : copy('Link the sample SwissPass account to add the preset Half Fare Travelcard.') + actions(button('Open SwissPass login', 'open:account'))) +
      copy('View linked travelcards in Tickets & Travelcards. This preview never displays a travel credential.') + goTickets(),
    appearance:() => group(toggle('Dark appearance', 'theme', prefs.theme === 'dark', 'Use the dark palette throughout the preview.') +
      toggle('Increase contrast in Profile', 'contrast', local.contrast, 'Increase the contrast of text, dividers and switches on these screens.') +
      toggle('Reduce motion in Profile', 'motion', local.motion, 'Remove the transition on switches. The browser’s reduced-motion setting also applies.'), 'Display') +
      group(toggle('Prefer step-free transfers', 'stepFree', prefs.stepFree, 'Use step-free directions when opening a new journey in Trips.'), 'Travel preferences'),
    help:() => group(
      faq('What do I need for EasyRide?', 'Link the sample account, enable sample location and add the sample card. Use EasyRide to check in before the sample journey and check out when it ends.') +
      faq('Can I buy as a guest?', 'Yes. Start in Plan. The preview uses a preset traveller and asks for confirmation before recording a sample fare.') +
      faq('Where are my travelcards?', 'Open Tickets &amp; Travelcards to see travelcards linked to the sample SwissPass account. Nothing there is valid for inspection.'), 'Frequently asked questions') + group(link('feedback')),
    feedback:() => local.feedback
      ? facts(detail('Sample feedback', local.feedback)) + copy('Saved locally in the preview. Nothing was sent to SBB.') + actions(button('Remove sample feedback', 'remove-feedback'))
      : copy('Choose a preset topic to rehearse feedback. This preview cannot send a report.') + group(row('Report a timetable issue', 'feedback:timetable') + row('Report a ticketing issue', 'feedback:ticketing')),
    legal:() => copy('This is an independent reference preview, not a railway service. Its timetables, tickets and travelcards must not be used for travel or inspection.') + group(link('privacy')),
    privacy:() => copy('Sample settings, saved journeys and receipts exist only in this open preview. It reads no device location, identity, credentials, biometrics or payment information.') + group(link('permissions') + link('notifications') + link('clear', 'Reset preferences, journeys and receipts in this preview')),
    clear:() => copy('Reset sample preferences and remove saved trips, receipts and EasyRide history from this preview? This cannot be undone.') + actions(button('Cancel', 'back') + button('Clear sample data', 'clear', 'danger')),
    logout:() => copy('Unlink the sample account and its Half Fare Travelcard? Your local trips and receipts will remain. EasyRide will need the sample account linked again.') + actions(button('Cancel', 'back') + button('Log out', 'logout', 'danger'))
  };

  function focusAction(action) {
    profile.el.querySelector(`[data-profile-action="${action}"]`)?.focus({preventScroll:true});
  }

  function render(focus = '') {
    const {key, issue} = current();
    painted = dependencies();
    profile.title(pageTitles[key], stack.length > 1 ? back : null);
    profile.el.dataset.profileContrast = local.contrast;
    profile.el.dataset.profileMotion = local.motion;
    const notice = issue ? `<div class="profile-issue" tabindex="-1"><p>${issue}</p>${button('Return to EasyRide', 'easy', 'primary')}</div>` : '';
    const body = pages[key]();
    profile.el.innerHTML = key === 'home' ? body : `<div class="profile-body">${notice}${body}</div>`;
    if (focus) focusAction(focus);
  }

  function open(key, focus = `open:${key}`) {
    current().scroll = scroll.scrollTop;
    stack.push(frame(key, focus));
    render();
    profile.top();
  }

  function back() {
    const {focus} = stack.pop();
    render();
    scroll.scrollTop = current().scroll;
    profile.el.querySelector(`[data-profile-action="${focus}"]`)?.focus();
  }

  function refuseWhileRiding(message) {
    if (!state.ride) return false;
    current().issue = `${message} Check out or cancel the ride in EasyRide, then return to try again.`;
    render();
    profile.el.querySelector('.profile-issue').focus();
    return true;
  }

  function applyToggle(key, control) {
    if (key === 'location' && prefs.location && refuseWhileRiding('Location is still needed for the active sample ride.')) return;
    const checked = control.getAttribute('aria-checked') !== 'true';
    if (key === 'offers') {
      local.offers = checked;
      return render(control.dataset.profileAction);
    }
    if (key === 'vehicle-0' || key === 'vehicle-1') {
      const index = Number(key.at(-1));
      if (checked) local.plates.add(index); else local.plates.delete(index);
      return render(control.dataset.profileAction);
    }
    if (key === 'contrast' || key === 'motion') {
      local[key] = checked;
      profile.el.dataset[key === 'contrast' ? 'profileContrast' : 'profileMotion'] = checked;
    } else {
      Board.setPreference(key, key === 'theme' ? (checked ? 'dark' : 'light') : checked);
      painted = dependencies();
    }
    control.setAttribute('aria-checked', String(checked));
  }

  profile.el.addEventListener('click', event => {
    const control = event.target.closest('[data-profile-action]');
    const action = control?.dataset.profileAction;
    if (!action) return;
    const [command, arg] = action.split(':');
    switch (command) {
      case 'open': return open(arg, action);
      case 'identity': return open(prefs.account ? 'personal' : 'account', action);
      case 'toggle': return applyToggle(arg, control);
      case 'back': return back();
      case 'easy': return Board.go('easy');
      case 'trips': return Board.go('trips');
      case 'plan': return Board.go('plan');
      case 'shop': return Board.go('shop');
      case 'parking': return Board.go('shop', {parkingId:'thun'});
      case 'tickets': return Board.go('tickets', {travelcards:true});
      case 'sign-in':
        Board.setPreference('account', true);
        render('open:personal');
        return Board.note('Sample SwissPass account linked.');
      case 'add-payment':
        Board.setPreference('payment', 'demo-card');
        render('remove-payment');
        return Board.note('Sample card added.');
      case 'remove-payment':
        if (refuseWhileRiding('The sample card cannot be removed during an active ride.')) return;
        current().issue = '';
        Board.setPreference('payment', 'none');
        render('add-payment');
        return Board.note('Sample card removed.');
      case 'add-companion':
      case 'remove-companion': {
        const saved = command === 'add-companion';
        state.sampleCompanionSaved = saved;
        render(saved ? 'remove-companion' : 'add-companion');
        return Board.note(saved ? 'Sample co-passenger saved.' : 'Sample co-passenger removed.');
      }
      case 'feedback':
        local.feedback = arg === 'timetable' ? 'Timetable' : 'Ticketing';
        render('remove-feedback');
        return Board.note('Sample feedback saved locally.');
      case 'remove-feedback': {
        const topic = local.feedback.toLowerCase();
        local.feedback = null;
        return render(`feedback:${topic}`);
      }
      case 'logout':
        if (refuseWhileRiding('You cannot log out during an active sample ride.')) return;
        Board.setPreference('account', false);
        Board.setPreference('halfFare', false);
        back();
        focusAction('identity');
        return Board.note('Logged out of the sample account. Local trips and receipts were kept.');
      case 'clear':
        if (!Board.clearData()) refuseWhileRiding('Sample data cannot be cleared during an active ride.');
        return;
    }
  });

  profile.el.addEventListener('keydown', event => {
    const {key} = current();
    if (event.key === 'Escape' && (key === 'clear' || key === 'logout')) back();
  });

  profile.el.addEventListener('board:clear', () => {
    local = freshLocal();
    state.sampleCompanionSaved = false;
    stack = [frame('home')];
    render();
    profile.top();
  });
})();
