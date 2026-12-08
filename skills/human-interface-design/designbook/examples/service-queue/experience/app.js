(() => {
  'use strict';

  const SQ = window.SQ;
  const { S } = SQ;
  const storageKey = SQ.demoClock ? 'service-queue.front.v1.demo-clock' : 'service-queue.front.v1';
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) Object.assign(S, saved);
  } catch (error) {
    if (!(error instanceof SyntaxError || error instanceof DOMException)) throw error;
  }
  const legacySnooze = S.tickets.find(ticket => ticket.id === 'SU-4144');
  if (legacySnooze?.status === 'open' && Date.parse(legacySnooze.snooze) > SQ.now()) legacySnooze.status = 'waiting';
  for (const { scheduled } of Object.values(S.replies)) {
    if (!scheduled || !Object.hasOwn(scheduled, 'status')) continue;
    scheduled.statusId ??= scheduled.status;
    delete scheduled.status;
  }

  let savedDemoTime = S.demoTime;
  let refreshDemoClock;

  const get = id => document.getElementById(`sq-${id}`);
  const shell = get('shell');
  const back = get('back');
  const label = get('compact-label');
  const notice = get('notice');
  const products = {
    inbox: 'Inbox', calendar: 'Calendar', relationships: 'Relationships', contacts: 'Contacts',
    accounts: 'Accounts', analytics: 'Analytics', knowledge: 'Help Center', 'help-center': 'Help Center',
    content: 'Content', sequences: 'Sequences', settings: 'Settings'
  };
  let noticeTimer;

  const escapeCharacters = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  SQ.escape = value => String(value ?? '').replace(/[&<>"']/g, character => escapeCharacters[character]);
  SQ.inboxName = id => SQ.inboxes.find(inbox => inbox.id === id)?.name ?? id ?? '';
  SQ.notice = text => {
    clearTimeout(noticeTimer);
    notice.textContent = text;
    noticeTimer = setTimeout(() => { notice.textContent = ''; }, 4500);
  };
  SQ.save = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(S));
      savedDemoTime = S.demoTime;
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      SQ.notice('Changes are kept for this window. Browser storage is not available.');
    }
    refreshDemoClock?.();
  };

  function layout() {
    const inbox = S.product === 'inbox';
    const panel = inbox && S.panel;
    shell.dataset.product = S.product;
    shell.dataset.pane = S.pane;
    shell.dataset.screen = !inbox ? 'destination' : panel ? 'panel' : S.pane;
    shell.toggleAttribute('data-search', inbox && !!S.search.active);
    shell.toggleAttribute('data-panel', !!panel);
    shell.toggleAttribute('data-sidebar-collapsed', !!S.settings.sidebarCollapsed);
    get('sidebar').hidden = !inbox;
    get('workspace').hidden = !inbox;
    get('panel').hidden = !inbox;
    get('destination').hidden = inbox;
    const linked = linkedTicketId();
    if (linked && (!inbox || S.pane !== 'thread' || S.selected !== linked)) {
      const url = new URL(location.href);
      url.hash = '';
      history.replaceState(history.state, '', url);
    }
  }

  function labelPane() {
    const inbox = S.product === 'inbox';
    const search = inbox && !!S.search.active;
    const panel = inbox && S.panel;
    const selected = S.pane === 'thread' ? S.tickets.find(ticket => ticket.id === S.selected) : null;
    const contact = selected?.contact ? S.contacts.find(person => person.id === selected.contact) : null;
    const conversation = contact?.account ? S.accounts.find(account => account.id === contact.account)?.name : contact?.name;
    const view = get('list').querySelector('h1, h2, [data-view-label]')?.textContent?.trim() || 'Conversations';
    const queue = search ? 'Search results' : view;
    const previous = !inbox ? 'Inbox' : panel ? (S.pane === 'thread' ? 'Conversation' : 'Inbox') :
      S.pane === 'list' ? 'Inbox' : queue;
    const current = !inbox ? products[S.product] : panel ? (panel === 'knowledge' ? 'Knowledge base' : products[panel]) :
      S.pane === 'thread' ? conversation ?? selected?.id : S.pane === 'sidebar' ? 'Inbox' : queue;
    back.lastElementChild.textContent = previous;
    back.setAttribute('aria-label', `Back to ${previous}`);
    label.textContent = previous === current ? '' : current ?? '';
    document.title = `Front · ${products[S.product] ?? 'Inbox'}`;
  }

  SQ.render = () => {
    layout();
    SQ.nav();
    SQ.thread();
    SQ.context();
    labelPane();
  };

  function openTicket(id, moveFocus) {
    const ticket = S.tickets.find(item => item.id === id);
    if (!ticket) return;
    ticket.unread = false;
    S.selected = id;
    S.pane = 'thread';
    SQ.save();
    SQ.render();
    if (moveFocus && !get('list').getClientRects().length && get('thread').getClientRects().length) {
      back.focus({ preventScroll: true });
    }
  }

  SQ.open = id => openTicket(id, true);

  function focusPane() {
    const screen = shell.dataset.screen;
    if (screen !== 'sidebar') get(screen).focus({ preventScroll: true });
    else get('sidebar').querySelector('button')?.focus({ preventScroll: true });
  }

  SQ.product = name => {
    if (!Object.hasOwn(products, name) || name === S.product) return;
    S.product = name;
    SQ.save();
    SQ.render();
    focusPane();
  };

  SQ.back = () => {
    if (S.product !== 'inbox') {
      SQ.product('inbox');
      return;
    } else if (S.panel) {
      S.panel = null;
      SQ.save();
      SQ.render();
    } else if (S.pane !== 'list') {
      const fromSidebar = S.pane === 'sidebar';
      SQ.navBack();
      SQ.save();
      if (fromSidebar) focusPane();
      return;
    } else if (S.search.active) {
      SQ.navBack();
      return;
    } else {
      SQ.navSidebar();
      SQ.save();
    }
    focusPane();
  };

  function linkedTicketId() {
    const fragment = location.hash;
    return fragment.startsWith('#ticket=') ? new URLSearchParams(fragment.slice(1)).get('ticket') : null;
  }

  function openLinkedTicket() {
    const id = linkedTicketId();
    if (!id || !S.tickets.some(ticket => ticket.id === id)) return false;
    S.product = 'inbox';
    S.panel = null;
    openTicket(id, false);
    return true;
  }

  function mountDemoClock() {
    const footer = document.createElement('footer');
    footer.id = 'sq-demo-clock';
    footer.setAttribute('aria-label', 'Demo clock');
    footer.innerHTML = `<strong>Demo clock</strong>
      <span role="status">Now: <time></time> · Next deadline: <time></time></span>
      <button type="button">1 second before deadline</button>
      <button type="button">Advance to next deadline</button>`;
    const [now, next] = footer.querySelectorAll('time');
    const [before, advance] = footer.querySelectorAll('button');
    const format = new Intl.DateTimeFormat('en', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short'
    });
    function showTime(element, instant) {
      if (Number.isFinite(instant)) {
        const date = new Date(instant);
        const iso = date.toISOString();
        if (element.dateTime === iso) return;
        element.dateTime = iso;
        element.textContent = format.format(date);
      } else if (element.textContent !== 'None') {
        element.removeAttribute('datetime');
        element.textContent = 'None';
      }
    }
    refreshDemoClock = () => {
      const time = SQ.now();
      const deadline = SQ.nextDeadline();
      showTime(now, time);
      showTime(next, deadline);
      before.disabled = !Number.isFinite(deadline) || deadline - 1_000 <= time;
      advance.disabled = !Number.isFinite(deadline) || deadline < time;
    };
    function step(back = 0) {
      const deadline = SQ.nextDeadline();
      if (!Number.isFinite(deadline) || deadline - back < SQ.now()) return;
      S.demoTime = deadline - back;
      SQ.wake();
      if (savedDemoTime !== S.demoTime) SQ.save();
    }
    before.addEventListener('click', () => step(1_000));
    advance.addEventListener('click', () => step());
    document.body.append(footer);
    SQ.wake();
    refreshDemoClock();
  }

  back.addEventListener('click', SQ.back);
  window.addEventListener('hashchange', openLinkedTicket);
  document.addEventListener('DOMContentLoaded', () => {
    if (!openLinkedTicket()) SQ.render();
    if (SQ.demoClock) mountDemoClock();

    const hostRequest = new URLSearchParams(location.search);
    if (window.parent !== window && hostRequest.get('studio') === '1' && hostRequest.get('instance')) {
      const script = document.createElement('script');
      script.src = '../../studio/app-bridge.js';
      script.addEventListener('load', () => {
        window.StudioApp.connect({
          id: 'service-queue',
          onState({ active, visible }) {
            document.documentElement.toggleAttribute('data-window-inactive', !active);
            document.documentElement.toggleAttribute('data-window-hidden', !visible);
          },
        });
      }, { once: true });
      document.head.append(script);
    }
  });
})();
