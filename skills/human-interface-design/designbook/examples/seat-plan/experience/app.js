(() => {
  'use strict';

  const names = ['performance', 'venue', 'order'];
  const roots = Object.fromEntries(names.map(name => [name, document.getElementById(`${name}-workspace`)]));
  const controls = [...document.querySelectorAll('.cedar-nav [data-open]')];
  const backButton = document.getElementById('workspace-back');
  const skip = document.querySelector('.cedar-skip');
  const cartCount = document.getElementById('cart-count');
  const announcement = document.getElementById('booking-announcement');
  const holdStrip = document.getElementById('rehearsal-hold');
  const holdTime = document.getElementById('rehearsal-hold-time');
  const holdState = document.getElementById('rehearsal-hold-state');
  const advanceMinute = document.getElementById('advance-rehearsal-minute');
  const expireHold = document.getElementById('advance-rehearsal-clock');
  const releaseSeats = document.getElementById('release-rehearsal-seats');
  const browseReleased = document.getElementById('browse-released-seats');
  const history = [];
  const lastFocus = new Map();
  const positions = new Map();
  let active = 'performance';
  let venuePerformance;
  let pendingUpdate = false;
  let messageVersion = 0;
  let clickOrigin;

  function viewKey(name) {
    return name === 'venue' ? `venue/${venuePerformance}` : name;
  }

  function focusedItem(root, element = document.activeElement) {
    if (!root.contains(element) || !usable(element)) return null;
    return {element, key:element.dataset.focusKey, id:element.id};
  }

  function usable(element) {
    return element?.isConnected && !element.matches(':disabled') && !element.closest('[hidden], [inert]') && element.getClientRects().length > 0;
  }

  function resolveFocus(root, remembered) {
    if (!remembered) return null;
    if (remembered.key) {
      return [...root.querySelectorAll('[data-focus-key]')].find(element =>
        element.dataset.focusKey === remembered.key && usable(element)) ?? null;
    }
    const target = remembered.id ? document.getElementById(remembered.id) : remembered.element;
    return target && root.contains(target) && usable(target) ? target : null;
  }

  function heading(root) {
    const target = [...root.querySelectorAll('h1, h2, [role="heading"]')].find(usable) ?? root;
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    return target;
  }

  function updateHeader() {
    const count = booking.total().count;
    cartCount.textContent = count;
    for (const button of controls) {
      const name = button.dataset.open;
      if (name === active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
      if (name === 'venue') {
        if (venuePerformance) {
          button.removeAttribute('aria-disabled');
          button.removeAttribute('aria-describedby');
        } else {
          button.setAttribute('aria-disabled', 'true');
          button.setAttribute('aria-describedby', 'choose-date-hint');
        }
      }
      if (name === 'order') button.setAttribute('aria-label', `Cart, ${count} ${count === 1 ? 'seat' : 'seats'}`);
    }
    backButton.disabled = history.length === 0;
    updateHold();
  }

  function updateHold() {
    const {remainingSeconds, reason, lastPerformanceId} = booking.rehearsalHold();
    holdStrip.hidden = !remainingSeconds && !reason;
    holdTime.hidden = !remainingSeconds;
    advanceMinute.hidden = expireHold.hidden = releaseSeats.hidden = !remainingSeconds;
    browseReleased.hidden = !reason;
    if (remainingSeconds) {
      const minutes = Math.floor(remainingSeconds / 60);
      const seconds = remainingSeconds % 60;
      holdTime.dateTime = `PT${remainingSeconds}S`;
      holdTime.textContent = `${minutes}:${String(seconds).padStart(2, '0')}`;
      holdTime.setAttribute('aria-label', `${minutes} minutes and ${seconds} seconds`);
      holdState.textContent = 'left on the rehearsal clock.';
    } else if (reason) {
      const event = booking.eventFor(lastPerformanceId);
      const performance = booking.performance(lastPerformanceId);
      const result = reason === 'expired' ? 'Hold expired.' : 'Seats released.';
      holdState.textContent = `${result} Browse ${event.title} · ${performance.dateLabel}, ${performance.time}.`;
    }
  }

  function announce(message) {
    if (!message) return;
    const version = ++messageVersion;
    if (announcement.textContent !== message) {
      announcement.textContent = message;
      return;
    }
    announcement.textContent = '';
    requestAnimationFrame(() => {
      if (messageVersion === version) announcement.textContent = message;
    });
  }

  const booking = window.createBookingState(message => {
    announce(message);
    updateHeader();
    if (pendingUpdate) return;
    pendingUpdate = true;
    queueMicrotask(() => {
      pendingUpdate = false;
      const root = roots[active];
      const remembered = focusedItem(root);
      workspaces[active].update();
      if (remembered && (document.activeElement === document.body || !usable(document.activeElement))) {
        const target = resolveFocus(root, remembered) ?? heading(root);
        target.focus();
      }
    });
  });

  function departure() {
    const root = roots[active];
    const key = viewKey(active);
    const position = {
      target: (clickOrigin?.eventPhase ? focusedItem(root, clickOrigin.target.closest('button, a[href], summary, [data-focus-key]')) : null)
        ?? focusedItem(root) ?? lastFocus.get(key),
      width: window.innerWidth,
      height: window.innerHeight,
      left: window.scrollX,
      top: window.scrollY,
      panelLeft: root.scrollLeft,
      panelTop: root.scrollTop,
    };
    positions.set(key, position);
    return position;
  }

  function show(name, options, position, revealFocus = false) {
    const previous = roots[active];
    if (name === 'venue' && options?.performanceId) venuePerformance = options.performanceId;
    const root = roots[name];
    if (previous !== root) previous.hidden = true;
    active = name;
    root.hidden = false;
    updateHeader();

    const sameViewport = position?.width === window.innerWidth && position.height === window.innerHeight;
    if (!sameViewport) {
      root.scrollTo({left: 0, top: 0, behavior: 'instant'});
      window.scrollTo({left: 0, top: 0, behavior: 'instant'});
    }
    const before = document.activeElement;
    workspaces[name].activate(options);
    const after = document.activeElement;
    const focusedByWorkspace = after !== before && root.contains(after) && usable(after);
    const target = resolveFocus(root, position?.target) ?? (focusedByWorkspace ? after : heading(root));
    target.focus({preventScroll: true});

    if (sameViewport) {
      root.scrollTo({left: position.panelLeft, top: position.panelTop, behavior: 'instant'});
      window.scrollTo({left: position.left, top: position.top, behavior: 'instant'});
    }
    if (revealFocus || (position && !sameViewport)) {
      target.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
    }
  }

  const navigation = Object.freeze({
    open(name, options, {revealFocus = false} = {}) {
      const performanceId = name === 'venue' ? options?.performanceId ?? venuePerformance : undefined;
      if (name === 'venue' && !performanceId) {
        announce('Choose a performance date before opening the seat map.');
        return false;
      }
      if (performanceId && !booking.performance(performanceId)) return false;
      if (name === active && !options) return true;
      const key = name === 'venue' ? `venue/${performanceId}` : name;
      const fresh = Boolean(options?.panel || options?.mode);
      const different = key !== viewKey(active);
      const position = departure();
      if (different || fresh) {
        history.push({
          name: active,
          performanceId: active === 'venue' ? venuePerformance : undefined,
          restore: workspaces[active].captureNavigation?.(),
          position,
        });
      }
      show(name, options, fresh ? undefined : positions.get(key), revealFocus);
      return true;
    },
    back() {
      const entry = history.pop();
      if (!entry) return false;
      departure();
      show(entry.name, {performanceId: entry.performanceId, restore: entry.restore}, entry.position);
      return true;
    },
    announce,
  });

  const workspaces = {
    performance:window.createPerformanceWorkspace(roots.performance, booking, navigation),
    venue:window.createVenueWorkspace(roots.venue, booking, navigation),
    order:window.createOrderWorkspace(roots.order, booking, navigation),
  };
  for (const button of controls) button.addEventListener('click', () => navigation.open(button.dataset.open));
  backButton.addEventListener('click', () => navigation.back());
  function advanceRehearsal(seconds) {
    if (booking.advanceRehearsalClock(seconds).ok && booking.rehearsalHold().reason === 'expired') {
      browseReleased.focus();
    }
  }
  advanceMinute.addEventListener('click', () => advanceRehearsal(60));
  expireHold.addEventListener('click', () => advanceRehearsal(booking.rehearsalHold().remainingSeconds));
  releaseSeats.addEventListener('click', () => {
    if (booking.releaseRehearsalHold().ok) browseReleased.focus();
  });
  browseReleased.addEventListener('click', () => {
    const {lastPerformanceId} = booking.rehearsalHold();
    navigation.open('venue', {performanceId:lastPerformanceId}, {revealFocus:true});
  });
  skip.addEventListener('click', event => {
    event.preventDefault();
    heading(roots[active]).focus();
  });
  document.addEventListener('click', event => { clickOrigin = event; }, true);
  for (const root of Object.values(roots)) root.addEventListener('focusin', () => {
    if (root !== roots[active]) return;
    lastFocus.set(viewKey(active), focusedItem(root));
  });
  workspaces.performance.activate();
  updateHeader();
  window.StudioApp?.connect({id:'seat-plan'});
})();
