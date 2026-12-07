(() => {
  'use strict';
  const app = window.CohortLens;
  const h = app.text;
  const examples = [
    'Where do users drop off in checkout?',
    'Compare checkout completion for Email and Organic',
    'Show sessions with checkout errors',
  ];
  const supported = 'Ask about checkout conversion, drop-off, checkout errors or replays. Compare channels, platforms or browsers, or compare against the previous period. Use “last N days” (1–95). This study reads only local fixture data. It does not call a model, infer causes or edit saved analyses.';
  const steps = ['Product Viewed', 'Add to Cart', 'Checkout Started', 'Purchase Completed'];
  const dimensions = {
    channel: ['UTM Medium', ['Email', 'Organic', 'Paid Search', 'Direct']],
    platform: ['Platform', ['iOS Native', 'Android Native', 'Web']],
    browser: ['Browser', ['Safari', 'Chrome Mobile', 'Chrome', 'Firefox']],
  };
  const percent = (numerator, denominator) => denominator ? `${(100 * numerator / denominator).toFixed(1)}%` : '—';
  const range = (from, to) => `${app.formatDate(to)}–${app.formatDate(from)}, UTC`;
  const stamp = event => -event.day * 1440 + event.time;
  const order = (a, b) => stamp(a) - stamp(b);
  const unique = rows => [...new Set(rows.map(event => event.userId))];
  const links = {
    users: (ids, title) => ({ label: 'View users', view: 'users', params: { ids, title, source: 'Agent analysis' } }),
    cohort: (ids, title) => ({ label: 'Create cohort…', view: 'cohorts', params: { create: true, ids, title, source: 'Agent analysis' } }),
    replays: (events, title) => ({ label: 'View matching replays', view: 'replay', params: { ids: unique(events), sessionIds: [...new Set(events.map(event => event.sessionId))], eventIds: events.map(event => event.id), title, source: 'Agent analysis' } }),
  };
  const store = () => app.project().agentWorkspaces ??= { chats: {}, active: {}, composers: {}, incoming: {}, intelligence: {} };
  const icon = (kind, className = '') => {
    const paths = {
      spark: '<path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z"/>',
      panel: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/>',
      pen: '<path d="M11 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M13 7l4 4m-7 3 1-4 8-8 4 4-8 8-5 1Z"/>',
      chat: '<path d="M15 15H8l-4 4V5h16v10h-2m-7 0v5h7l3 2v-7M7 9h8"/>',
      arrow: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
      collapse: '<path d="M12 3v6m-3-3 3 3 3-3m-3 15v-6m-3 3 3-3 3 3"/>',
    };
    return `<svg class="${className}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]}</svg>`;
  };
  const action = (name, label, body = h(label), extra = '') => `<button type="button" aria-label="${h(label)}" data-aw="${name}" data-focus="agent-${name}" ${extra}>${body}</button>`;
  const buttonIcon = (name, label, glyph, extra = '') => action(name, label, icon(glyph), `class="icon-button" title="${h(label)}" ${extra}`);
  const table = (headers, rows, title = '') => `<div class="hid-data-scroll"><table class="hid-data-table"${title ? ` aria-label="${h(title)}"` : ''}><thead><tr>${headers.map(label => `<th scope="col">${h(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr><th scope="row">${h(row[0])}</th>${row.slice(1).map(value => `<td>${h(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  function vocabulary(question, previous) {
    const value = question.toLowerCase().replace(/[’']/g, '');
    const follow = /^(what about|what changed|how about|compare (?:it |that )?(?:with|to)|now|same|and|by|for|last|past|vs\.?)\b/.test(value);
    const daysMention = value.match(/\b(?:last|past|previous)\s+(\d+)\s*(?:days?|weeks?)\b/);
    const days = daysMention ? Number(daysMention[1]) * (daysMention[0].includes('week') ? 7 : 1)
      : /\b(yesterday|today)\b/.test(value) ? 1 : /\b(?:last|past) week\b/.test(value) ? 7 : follow ? previous?.days ?? 30 : 30;
    const from = /\byesterday\b/.test(value) ? 1 : 0;
    const prior = /\b(?:previous|prior|preceding) period\b|\b(?:changed?|recent change|unusual|anomaly|spike|trend|week over week)\b|\b(?:vs\.?|versus|compared (?:with|to))\s+(?:the\s+)?(?:previous|prior|last)\b|\bthis week\b.*\blast week\b/.test(value);
    if (days < 1 || from + days > 95) return { error: 'The local date range is 1–95 days through Dec 6. Try a shorter range.' };
    const matches = Object.entries(dimensions).map(([key, [property, values]]) => {
      const candidates = values.filter(item => {
        if (item === 'iOS Native') return /\bios\b|\biphone\b/.test(value);
        if (item === 'Android Native') return /\bandroid\b/.test(value);
        if (item === 'Chrome') return /\bchrome\b(?! mobile)/.test(value);
        return new RegExp(`\\b${item.toLowerCase()}\\b`).test(value);
      });
      return { key, property, candidates };
    });
    const explicit = matches.filter(group => group.candidates.length || new RegExp(`\\b${group.key}s?\\b`).test(value));
    if (explicit.length > 1) return { error: 'I can compare only one breakdown at a time. Try channels, platforms or browsers separately.' };
    const dimension = explicit[0] ?? (follow ? previous?.dimension : undefined);
    if (/\b(?:predict|forecast|correlation|correlate|revenue|order value|retention|churn|personal data|experiment|feature flag|deploy|deploying)\b/.test(value)) return { error: 'That analysis is outside this local study.' };
    if (/\b(?:desktop|device|mobile)\b/.test(value.replace(/\bchrome mobile\b/g, ''))) return { error: 'I can split checkout by its recorded platforms. Try “Compare iOS, Android and Web checkout” or switch the project to Mobile.' };
    if (/\b(?:[12]\d{3}-\d{2}-\d{2}|this month|last month|last year|today and yesterday|excluding|except)\b|\b(?:only|where|from)\s+(?:the\s+)?(?:uk|us|japan|germany|united states|plus users|standard users)\b/.test(value)) return { error: 'That filter is not supported. Try a relative date range and one checkout breakdown.' };
    if (/\b(?:what can you|how can you|help me with|supported questions|examples|capabilities)\b/.test(value)) return { help: true };
    const checkout = /\b(checkout|cart|purchase|conversion|funnel|payment|orders?|drop.?off)\b/.test(value);
    const detail = /\b(errors?|fail(?:ed|ures?)?|replays?|(?:timed? out|timeout))\b/.test(value);
    const funnel = /\b(?:drop.?off|where.*(?:losing|leaving|abandon)|steps?|funnel|abandon(?:ed|ment)?)\b/.test(value);
    const kind = checkout ? detail && !funnel ? 'errors' : funnel ? 'funnel' : 'conversion'
      : follow && previous && (explicit.length || daysMention || prior || detail || /\b(?:today|yesterday|last week)\b/.test(value)) ? detail ? 'errors' : previous.kind
      : /\b(?:payment_state_expired|checkout errors?)\b/.test(value) ? 'errors' : null;
    return kind ? { kind, days, from, dimension, prior, causal: /\b(?:why|root cause|caused?)\b/.test(value) } : { error: 'I couldn’t match that question to a supported checkout analysis.' };
  }

  function summarize(events) {
    const sessions = new Map();
    for (const event of events) {
      if (!steps.includes(event.name) && event.name !== 'Checkout Error') continue;
      if (!sessions.has(event.sessionId)) sessions.set(event.sessionId, []);
      sessions.get(event.sessionId).push(event);
    }
    const reached = steps.map(() => new Set());
    const failures = [];
    for (const session of sessions.values()) {
      let next = 0;
      for (const event of session.sort(order)) {
        if (event.name === steps[next]) reached[next++].add(event.userId);
        if (event.name === 'Checkout Error') failures.push(event);
      }
    }
    return { reached, counts: reached.map(set => set.size), failures, failedUsers: unique(failures).length };
  }

  function checkoutReport(criteria, type, filters) {
    const checkoutSteps = criteria.kind === 'funnel' ? steps : steps.slice(2);
    const events = type === 'insights' ? ['Checkout Error'] : checkoutSteps;
    return { label: type === 'insights' ? 'Open in Insights' : 'Open in Funnels', view: 'report', params: { type, query: {
      events, days: criteria.days, fixed: criteria.from ? [criteria.from + criteria.days - 1, criteria.from] : undefined, filters, breakdown: criteria.dimension?.property ?? '',
      aggregation: 'unique', compare: criteria.prior, chart: type === 'insights' ? 'Line' : 'Funnel Steps', window: 1,
    } } };
  }

  function analyze(question, previous) {
    const criteria = vocabulary(question, previous);
    if (criteria.help) return { title: 'What you can ask', body: supported, recovery: true };
    if (criteria.error) return { title: 'Try a different question', body: `${criteria.error} ${supported}`, recovery: true };
    const { kind, days, from, dimension, prior } = criteria;
    if (prior && from + days * 2 > 95) return { criteria, title: 'The previous period is outside the fixture', body: 'Choose a shorter range to compare two complete, equal-length periods.', recovery: true };
    const periods = prior ? [from, from + days] : [from];
    const events = app.events().filter(event => event.day >= from && event.day < from + periods.length * days);
    const groups = dimension ? dimension.candidates.length ? dimension.candidates : dimensionValues(dimension, events) : ['All users'];
    const summaries = periods.flatMap(start => groups.map(group => ({
      label: prior && dimension ? `${group} · ${range(start, start + days - 1)}` : prior ? range(start, start + days - 1) : group,
      ...summarize(events.filter(event => event.day >= start && event.day < start + days && (!dimension || event.properties[dimension.property] === group))),
    })));
    const current = summaries.slice(0, groups.length);
    if (!summaries.some(group => group.counts[2])) return { criteria, title: 'No checkout starts in this selection', body: 'Widen the time range, remove the breakdown or switch data views, then ask again.', recovery: true };
    const failureEvents = current.flatMap(group => group.failures).sort(order).reverse();
    const dropoff = new Set();
    for (const group of current) for (const id of group.reached[2]) if (!group.reached[3].has(id)) dropoff.add(id);
    const ids = kind === 'errors' ? unique(failureEvents) : [...dropoff];
    const data = kind === 'errors'
      ? { headers: ['Segment', 'Checkout users', 'Users with errors', 'Error rate', 'Error events'], rows: summaries.map(({ label, counts, failedUsers, failures }) => [label, counts[2], failedUsers, percent(failedUsers, counts[2]), failures.length]) }
      : kind === 'funnel' && !dimension && !prior
        ? { headers: ['Step', 'Users', 'Lost from previous step', 'Step conversion'], rows: steps.map((step, idx) => [step, current[0].counts[idx], idx ? current[0].counts[idx - 1] - current[0].counts[idx] : '—', idx ? percent(current[0].counts[idx], current[0].counts[idx - 1]) : '—']) }
        : kind === 'funnel'
          ? { headers: ['Segment', 'Viewed', 'Added to cart', 'Started checkout', 'Purchased', 'View → purchase'], rows: summaries.map(({ label, counts }) => [label, ...counts, percent(counts[3], counts[0])]) }
          : { headers: ['Segment', 'Started checkout', 'Purchased', 'Checkout → purchase'], rows: summaries.map(({ label, counts }) => [label, counts[2], counts[3], percent(counts[3], counts[2])]) };
    const title = kind === 'errors' ? 'Checkout errors' : kind === 'funnel' ? 'Checkout funnel' : 'Checkout completion';
    const result = { criteria, title, ...data, body: `${range(from, from + days - 1)}${prior ? ` vs ${range(from + days, from + days * 2 - 1)}` : ''} · ${app.project().title}${app.state.viewId === 'mobile' ? ' · Mobile' : ' · All Project Data'}.`, links: [] };
    const explained = kind === 'errors' ? 'Error rate is the share of checkout users with a recorded Checkout Error.' : 'A user counts once per step. Steps must occur in order in the same session; a later successful session counts as completion for that user.';
    const intentNote = criteria.causal ? ' These records show where and for whom the change occurred; they do not establish its cause.' : '';
    const exposed = kind === 'errors' ? failureEvents : events.filter(event => event.name === 'Checkout Started' && event.day < from + days && dropoff.has(event.userId) && (!dimension || groups.includes(event.properties[dimension.property])));
    result.note = `${explained}${intentNote}${ids.length ? ` Evidence links use the current period only (${ids.length} ${kind === 'errors' ? 'affected' : 'non-completing'} users).` : ` No ${kind === 'errors' ? 'checkout errors' : 'non-completing checkout users'} in the current selection.`}`;
    if (prior) {
      const rate = ({ counts, failedUsers }) => {
        const denominator = counts[kind === 'funnel' ? 0 : 2];
        return denominator ? 100 * (kind === 'errors' ? failedUsers : counts[3]) / denominator : null;
      };
      const changes = current.flatMap((group, i) => {
        const now = rate(group);
        const then = rate(summaries[i + current.length]);
        if (now === null || then === null) return [];
        const delta = now - then;
        return [`${groups[i]} ${delta > 0 ? '+' : ''}${delta.toFixed(1)} pp`];
      });
      if (changes.length) result.note = `Change from previous period: ${changes.join(' · ')}. ${result.note}`;
    }
    if (kind === 'funnel' && !dimension && !prior) {
      const counts = current[0].counts;
      const worst = counts.slice(1).reduce((index, count, offset) => counts[offset] - count > counts[index - 1] - counts[index] ? offset + 1 : index, 1);
      if (counts[worst - 1] > counts[worst]) result.note = `Largest absolute drop: ${steps[worst - 1]} → ${steps[worst]} (${counts[worst - 1] - counts[worst]} users). ${result.note}`;
    }
    const filters = dimension?.candidates.map((value, index) => ({ property: dimension.property, operator: 'is', value, ...(index ? { join: 'OR' } : {}) })) ?? [];
    result.links.push(checkoutReport(criteria, kind === 'errors' ? 'insights' : 'funnels', filters));
    const related = app.project().reports[kind === 'errors' ? 'daily-activity' : 'funnel-checkout'];
    if (related) result.links.push({ label: `Related report: ${related.title}`, view: 'report', id: related.id });
    if (ids.length) result.links.push(links.replays(exposed, title), links.users(ids, title), links.cohort(ids, title));
    if (kind === 'errors' && failureEvents.length) result.evidence = failureEvents.slice(0, 3).map(event => ({
      label: `${app.formatDate(event.day)} · ${app.formatTime(event.time)} · ${event.properties['Error Code']}`, view: 'replay',
      params: links.replays([event], 'Checkout error').params,
    }));
    return result;
  }

  function dimensionValues(dimension, events) {
    const values = new Set(events.map(event => event.properties[dimension.property]));
    return dimensions[dimension.key][1].filter(value => values.has(value));
  }

  function submitChat(state, scope, chat, question) {
    if (!chat) {
      const id = app.id('chat');
      chat = state.chats[id] = { id, scope, title: question.length > 62 ? `${question.slice(0, 61).trimEnd()}…` : question, turns: [] };
    }
    const previous = chat.turns.findLast(turn => turn.result.criteria && !turn.result.recovery)?.result.criteria;
    chat.turns.push({ question, result: analyze(question, previous) });
    chat.updated = Date.now();
    state.active[scope] = chat.id;
    return chat;
  }

  const converse = text => `<span class="aw-spark">${icon('spark')}</span>${h(text)}`;
  const promptButtons = (prompts, key) => `<div class="aw-prompts">${prompts.map((question, idx) => `<button type="button" data-prompt="${h(question)}" data-focus="agent-prompt-${key}-${idx}">${icon('chat')}${h(question)}</button>`).join('')}</div>`;
  const replyMarkup = (result, index) => `<article class="aw-answer"><h3>${converse(result.title)}</h3><p>${h(result.body)}</p>
    ${result.rows ? table(result.headers, result.rows, result.title) : ''}${result.note ? `<p class="aw-note">${h(result.note)}</p>` : ''}
    ${result.evidence?.length ? `<div class="aw-evidence"><small>Recent matching moments · UTC</small>${result.evidence.map((link, idx) => `<button type="button" data-citation="${index}:evidence:${idx}" data-focus="agent-evidence-${index}-${idx}">${h(link.label)} ↗</button>`).join('')}</div>` : ''}
    ${result.links?.length ? `<div class="aw-actions">${result.links.map((link, idx) => `<button type="button" data-citation="${index}:links:${idx}" data-focus="agent-link-${index}-${idx}">${h(link.label)} ↗</button>`).join('')}</div>` : ''}
    ${result.recovery ? promptButtons(examples, index) : ''}</article>`;

  app.views.agent = (root, route) => {
    const state = store();
    const scope = route.scope;
    const incoming = state.incoming[route.visit];
    const linkedChat = state.chats[incoming];
    const id = route.id || (linkedChat?.scope === scope ? incoming : null) || (route.params?.fresh ? null : state.active[scope]);
    let chat = state.chats[id];
    const inaccessible = route.id && chat?.scope !== scope;
    if (chat?.scope !== scope) chat = undefined;
    if (!incoming && typeof route.params?.question === 'string' && route.params.question.trim()) {
      chat = submitChat(state, scope, null, route.params.question.trim().slice(0, 800));
      state.incoming[route.visit] = chat.id;
      app.save();
    }
    const ui = state.composers[scope] ??= { history: true, compact: false, drafts: {} };
    let draftKey = chat?.id ?? '';
    const chats = Object.values(state.chats).filter(item => item.scope === scope).sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id));
    root.innerHTML = `<section class="aw-agent" aria-label="Mixpanel Agent" ${ui.compact ? 'data-compact' : ''}>
      <aside class="aw-history ${ui.history ? '' : 'aw-history-closed'}" aria-label="Chat history">
        <div class="aw-history-bar">${buttonIcon('history', ui.history ? 'Collapse chat history' : 'Show chat history', 'panel', `aria-expanded="${ui.history}" aria-controls="aw-chat-history"`)}${ui.history ? buttonIcon('new', 'New chat', 'pen') : ''}</div>
        <div id="aw-chat-history" ${ui.history ? '' : 'hidden'}><h2>Recent chats</h2>${chats.length ? chats.map(item => `<button type="button" ${item.id === chat?.id ? 'aria-current="page"' : ''} data-chat="${h(item.id)}" data-focus="agent-chat-${h(item.id)}" title="${h(item.title)}">${icon('chat')}<span>${h(item.title)}</span></button>`).join('') : '<p>No saved chats in this data view.</p>'}</div>
      </aside>
      <div class="aw-agent-main">
        <header class="aw-agent-bar"><div class="aw-chat-identity">${chat ? `<h1>${h(chat.title)}</h1><details class="aw-chat-menu"><summary data-focus="agent-menu" title="Chat options" aria-label="Chat options">•••</summary><div>${action('rename', 'Rename chat')}${action('link', 'Share link')}${action('export', 'Export transcript')}</div></details>` : '<span class="aw-agent-caption">Mixpanel Agent</span>'}</div>
          <div class="aw-agent-tools">${ui.history ? '' : buttonIcon('new', 'New chat', 'pen')}${buttonIcon('compact', ui.compact ? 'Expand agent workspace' : 'Condense agent workspace', 'collapse', `aria-pressed="${ui.compact}"`)}${buttonIcon('close', 'Close Mixpanel Agent', 'close')}</div>
        </header>
        <div class="aw-chat ${chat ? 'aw-chat-existing' : 'aw-chat-welcome'}">
          ${chat ? `<div class="aw-transcript" aria-label="Chat transcript">${chat.turns.map(({ question, result }, index) => `<div class="aw-turn"><p class="aw-question">${h(question)}</p>${replyMarkup(result, index)}</div>`).join('')}</div>` : `<div class="aw-welcome"><h1>${converse('Welcome back')}</h1><p>${inaccessible ? 'This chat is not available in this project and data view.' : 'What should we build today?'}</p></div>`}
          <form class="aw-compose"><div class="aw-compose-field"><textarea name="question" placeholder="Search or ask anything…" data-focus="agent-question" aria-label="Ask Mixpanel Agent" rows="2" maxlength="800">${h(ui.drafts[draftKey] ?? '')}</textarea><button type="submit" class="icon-button" aria-label="Send question" title="Send question (Enter)">${icon('arrow')}</button></div><p class="aw-boundary"><span>Local analysis · ${h(app.project().title)} · ${scope === 'mobile' ? 'Mobile' : 'All Project Data'}</span><span>Enter to send · Shift+Enter for a new line</span></p><p class="aw-form-error" role="status" hidden></p></form>
          ${chat ? '' : promptButtons(examples, 'welcome')}
          <details class="aw-capability"><summary>What can I ask?</summary><p>${h(supported)}</p></details>
        </div>
      </div></section>`;
    const form = root.querySelector('.aw-compose');
    const input = form.elements.question;
    const showBottom = () => requestAnimationFrame(() => {
      if (input.isConnected) root.scrollTo({ top: root.scrollHeight });
    });
    form.onsubmit = event => {
      event.preventDefault();
      const question = input.value.trim();
      if (!question) {
        const error = form.querySelector('.aw-form-error');
        error.textContent = 'Enter a question or choose an example.';
        error.hidden = false;
        input.focus();
        return;
      }
      const existing = Boolean(chat);
      chat = submitChat(state, scope, chat, question);
      delete ui.drafts[draftKey];
      input.value = '';
      if (!existing) {
        draftKey = chat.id;
        app.go('agent', chat.id);
        root.querySelector('.aw-compose textarea').focus({ preventScroll: true });
      } else {
        app.save();
        app.refresh('agent-question');
      }
      requestAnimationFrame(() => {
        if (app.route().view === 'agent') root.scrollTo({ top: root.scrollHeight });
      });
    };
    input.onkeydown = event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    };
    input.oninput = () => { form.querySelector('.aw-form-error').hidden = true; };
    root.querySelector('.aw-agent').onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.prompt) {
        input.value = button.dataset.prompt;
        form.querySelector('.aw-form-error').hidden = true;
        input.focus();
        return;
      }
      if (button.dataset.chat) {
        state.active[scope] = button.dataset.chat;
        app.go('agent', button.dataset.chat);
        return;
      }
      if (button.dataset.citation) {
        const [turn, field, link] = button.dataset.citation.split(':');
        const target = chat.turns[turn].result[field][link];
        if (target.view === 'report' && target.params?.type) app.newReport(target.params.type, target.params);
        else app.go(target.view, target.id, target.params);
        return;
      }
      switch (button.dataset.aw) {
        case 'history': ui.history = !ui.history; app.save(); app.refresh('agent-history'); break;
        case 'compact': ui.compact = !ui.compact; app.save(); app.refresh('agent-compact'); break;
        case 'new': app.go('agent', undefined, { fresh: true }); root.querySelector('.aw-compose textarea').focus(); break;
        case 'close': app.back(); break;
        case 'rename':
          app.dialog('Rename chat', `<label>Chat name<input required name="title" maxlength="100" value="${h(chat.title)}"></label>`, data => {
            const title = String(data.get('title')).trim();
            if (!title) return 'Enter a chat name.';
            chat.title = title;
            const label = root.querySelector(`[data-chat="${CSS.escape(chat.id)}"]`);
            if (label) {
              label.title = title;
              label.querySelector('span').textContent = title;
            }
            root.querySelector('.aw-chat-identity h1').textContent = title;
            app.save();
          });
          break;
        case 'link': {
          const url = new URL(location.href);
          url.hash = new URLSearchParams({ view: 'agent', project: route.project, scope, id: chat.id });
          app.dialog('Share link', `<p>This link opens the chat on the same browser and local study. It does not publish it or grant access. To send the contents, export the transcript.</p><label>Local chat link<input autofocus readonly name="link" value="${h(url.href)}"></label>`, (_data, dialogForm) => {
            dialogForm.elements.link.select();
            if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url.href).then(() => app.notify('Local chat link copied.')).catch(() => app.notify('Link selected. Use your keyboard to copy it.'));
            else app.notify('Link selected. Use your keyboard to copy it.');
            return false;
          }, 'Copy link');
          break;
        }
        case 'export': {
          const cell = text => /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
          app.csv(`${chat.id}.csv`, [['Chat', 'Turn', 'Role', 'Text'], ...chat.turns.flatMap(({ question, result }, index) => {
            const answer = [result.title, result.body, result.headers?.join(' · '), ...(result.rows ?? []).map(row => row.join(' · ')), result.note, ...(result.evidence ?? []).map(link => link.label)].filter(Boolean).join('\n');
            return [[cell(chat.title), index + 1, 'You', cell(question)], [cell(chat.title), index + 1, 'Local analysis', cell(answer)]];
          })]);
          app.notify('Chat transcript exported.');
          break;
        }
      }
    };
    if (chat && route.params?.question && !incoming) showBottom();
    return () => {
      if ((ui.drafts[draftKey] ?? '') === input.value) return;
      if (input.value) ui.drafts[draftKey] = input.value;
      else delete ui.drafts[draftKey];
      app.save();
    };
  };
  const traceAgents = ['checkout-assistant', 'order-support'];
  const traceModels = ['support-small', 'support-standard'];
  const traceTools = ['refresh_payment', 'read_cart', 'lookup_delivery', 'lookup_order'];
  const traceScenarios = {
    payment: {
      agent: traceAgents[0], tool: traceTools[0], page: '/checkout', error: 'PAYMENT_STATE_EXPIRED',
      lines: [['The payment screen won’t let me continue.', 'This checkout attempt expired. Return to your cart and start a new attempt.'], ['Will I lose the bag from my cart?', 'Your cart still has the bag. Only the expired payment attempt needs to be replaced.']],
    },
    delivery: {
      agent: traceAgents[0], tool: traceTools[2], page: '/checkout', error: 'DELIVERY_LOOKUP_TIMEOUT',
      lines: [['Can I see when this order would arrive?', 'The delivery lookup timed out. I could not confirm a delivery date.'], ['Can I keep checking out?', 'Yes. Your cart is still available. Delivery estimates can be checked again before payment.']],
    },
    cart: {
      agent: traceAgents[0], tool: traceTools[1], page: '/checkout',
      lines: [['Is the bag still in my cart?', 'Yes, the canvas bag is in your cart. You can continue to payment.'], ['Where is the order total?', 'Look below your shipping details, before Continue to payment.']],
    },
    order: {
      agent: traceAgents[1], tool: traceTools[3], page: '/checkout',
      lines: [['How do I get my receipt?', 'When the order is complete, a receipt is sent to the email address used for checkout.'], ['Where can I check the order number?', 'After payment, it appears on your confirmation page and receipt.']],
    },
  };

  function fixtureTrace(anchor, kind, seed) {
    const story = traceScenarios[kind];
    const model = traceModels[seed % traceModels.length];
    const turns = story.lines.slice(0, seed % 3 === 1 ? 1 : 2).map(([input, output], index) => {
      const base = index * 24_000;
      const error = index === 0 ? story.error : undefined;
      const tool = index === 0 ? story.tool : kind === 'order' ? story.tool : traceTools[1];
      const inputTokens = 170 + seed * 9 + index * 31;
      const outputTokens = 48 + seed * 3 + index * 17;
      const toolDuration = error === 'DELIVERY_LOOKUP_TIMEOUT' ? 4200 : 190 + seed * 23;
      const modelDuration = 520 + seed * 58 + index * 43;
      const duration = 225 + toolDuration + modelDuration;
      return { id: index + 1, input, output, duration, offset: base, spans: [
        { name: 'invoke_agent', start: base, duration, status: 'STATUS_CODE_OK' },
        { name: 'execute_tool', tool, start: base + 105, duration: toolDuration, status: error ? 'STATUS_CODE_ERROR' : 'STATUS_CODE_OK', error },
        { name: 'chat', model, start: base + 145 + toolDuration, duration: modelDuration, inputTokens, outputTokens, cost: inputTokens + outputTokens * (model === traceModels[0] ? 3 : 7), status: 'STATUS_CODE_OK' },
      ] };
    });
    return { id: `conv-${anchor.id}`, anchor, agent: story.agent, page: story.page, turns };
  }

  function traces() {
    const events = app.fixture.events;
    const storeUsers = new Set(app.fixture.users.filter(user => user.projectId === 'store').map(user => user.id));
    const failed = events.filter(event => event.name === 'Checkout Error' && storeUsers.has(event.userId)).sort((a, b) => order(b, a));
    const purchases = new Set(events.filter(event => event.name === 'Purchase Completed').map(event => event.sessionId));
    const paid = events.filter(event => event.name === 'Checkout Started' && purchases.has(event.sessionId) && storeUsers.has(event.userId)).sort((a, b) => order(b, a));
    const seeded = [];
    const used = new Set();
    for (const [idx, [start, end]] of [[0, 3], [4, 8], [9, 13], [14, 20], [21, 29], [30, 48], [49, 76]].entries()) {
      for (const [pool, kind] of [[failed, idx % 3 === 1 ? 'delivery' : 'payment'], [paid, idx % 2 ? 'cart' : 'order'], [paid, idx % 2 ? 'order' : 'cart']]) {
        const anchor = pool.find(event => event.day >= start && event.day <= end && !used.has(event.userId));
        if (!anchor) continue;
        seeded.push(fixtureTrace(anchor, kind, seeded.length));
        used.add(anchor.userId);
      }
    }
    return seeded;
  }

  let allTraces;
  const statusValues = ['STATUS_CODE_OK', 'STATUS_CODE_ERROR'];
  const traceFilters = [
    ['agent', 'Agent', traceAgents],
    ['status', 'AI status code', statusValues],
    ['tool', 'Tool name', traceTools],
    ['model', 'Model', traceModels],
  ];
  const initialFilters = () => ({ days: 30, agent: '', status: '', tool: '', model: '', sort: 'recent' });
  const scopeLabel = scope => scope === 'mobile' ? 'Mobile' : 'All Project Data';
  const elapsed = value => `${(value / 1000).toFixed(2)} s`;
  const dollars = value => `$${(value / 1_000_000).toFixed(4)}`;
  const sum = (items, field) => items.reduce((total, item) => total + (item[field] ?? 0), 0);
  const tokens = spans => sum(spans, 'inputTokens') + sum(spans, 'outputTokens');
  const traceTime = anchor => `${app.formatDate(anchor.day)} · ${app.formatTime(anchor.time)}`;
  const spanMatches = (scope, span, trace) => (!scope.agent || trace.agent === scope.agent)
    && (!scope.status || span.status === scope.status) && (!scope.tool || span.tool === scope.tool) && (!scope.model || span.model === scope.model);
  const traceSpans = trace => trace.turns.flatMap(turn => turn.spans);
  const traceMetrics = trace => {
    const spans = traceSpans(trace);
    return { cost: sum(spans, 'cost'), tokens: tokens(spans), tools: spans.filter(span => span.tool).length, turns: trace.turns.length };
  };
  const traceSort = [
    ['recent', 'Most recent'], ['oldest', 'Oldest first'], ['cost', 'Highest cost'],
    ['turns', 'Most turns'], ['tools', 'Most tools called'], ['tokens', 'Most tokens'],
  ];
  const selects = (key, items, value, label) => `<select data-aw-filter=\"${key}\" data-focus=\"intelligence-${key}\" aria-label=\"${h(label)}\">${items.map(([id, text]) => `<option value=\"${h(id)}\" ${String(id) === String(value) ? 'selected' : ''}>${h(text)}</option>`).join('')}</select>`;
  const metric = (label, value, detail) => `<div class=\"aw-metric\"><dt>${h(label)}</dt><dd>${h(value)}</dd><small>${h(detail)}</small></div>`;
  const section = (title, body) => `<section class=\"aw-usage-section\"><h2>${h(title)}</h2>${body}</section>`;
  function groupBy(items, key) {
    const groups = new Map();
    for (const item of items) {
      const value = key(item);
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(item);
    }
    return groups;
  }

  function renderUsage(rows, filters) {
    const turns = rows.flatMap(({ trace }) => trace.turns.filter(turn => turn.spans.some(span => spanMatches(filters, span, trace))).map(turn => ({ ...turn, day: trace.anchor.day })));
    const failedTurns = turns.filter(turn => turn.spans.some(span => span.error));
    const spans = turns.flatMap(turn => turn.spans);
    const failedTools = groupBy(spans.filter(span => span.tool && span.error), span => span.tool);
    const byModel = groupBy(spans.filter(span => span.model), span => span.model);
    const byDay = groupBy(turns, turn => turn.day);
    const quantile = (values, p) => values[Math.max(0, Math.ceil(values.length * p) - 1)];
    const daily = [...byDay].sort(([a], [b]) => b - a).map(([day, items]) => {
      const duration = items.map(turn => turn.duration).sort((a, b) => a - b);
      return [app.formatDate(day), items.length, elapsed(quantile(duration, .5)), elapsed(quantile(duration, .9)), dollars(items.reduce((cost, turn) => cost + sum(turn.spans, 'cost'), 0))];
    });
    return `<div class=\"aw-usage\">
      <dl class=\"aw-metrics\">
        ${metric('Conversations', rows.length, `${turns.length} matching turns`)}
        ${metric('Agent turns with errors', percent(failedTurns.length, turns.length), `${failedTurns.length} of ${turns.length} turns`)}
        ${metric('LLM spend', dollars(sum(spans, 'cost')), `${tokens(spans).toLocaleString('en-US')} tokens`)}
      </dl>
      <div class=\"aw-actions\">${action('conversations', 'View conversations')}${failedTurns.length ? action('errors', 'Inspect error conversations') : ''}${action('outcomes', 'Open checkout outcomes in Funnels')}</div>
      <p class=\"aw-note\">Usage summarizes full turns where a span matches the filters. Costs and transcripts are synthetic. No usage data is collected by this study.</p>
      <div class=\"aw-usage-grid\">
        ${section('Errors by tool', failedTools.size ? table(['Tool', 'Failed calls'], [...failedTools].sort(([, a], [, b]) => b.length - a.length).map(([tool, items]) => [tool, items.length]), 'Errors by tool') : '<p class=\"aw-note\">No failed tool calls in these turns.</p>')}
        ${section('LLM spend per model', table(['Model', 'Input tokens', 'Output tokens', 'Cost'], [...byModel].map(([model, items]) => [model, sum(items, 'inputTokens'), sum(items, 'outputTokens'), dollars(sum(items, 'cost'))]), 'Spend per model'))}
      </div>
      ${section('Agent run duration and spend over time', table(['Day (UTC)', 'Turns', 'Median duration', 'P90 duration', 'LLM spend'], daily, 'Daily turn duration and spend'))}
    </div>`;
  }

  function traceDetail(trace, ui, user, spanMatch) {
    const key = trace.id;
    const selected = ui.replay ? 'replay' : 'trace';
    return `<aside class=\"aw-trace-detail\" aria-label=\"Conversation details\">
      <header><div><small>${traceTime(trace.anchor)} UTC · ${h(trace.agent)}</small><h2 tabindex=\"-1\" data-focus=\"intelligence-detail\">${h(trace.turns[0].input)}</h2><p>${h(user.name)} · <code>${h(user.id)}</code> · <code>${h(key)}</code></p></div>${buttonIcon('close-trace', 'Close conversation details', 'close')}</header>
      <nav class=\"aw-tabs\" aria-label=\"Conversation view\">${action('trace', 'Trace', 'Trace', `aria-pressed=\"${selected === 'trace'}\"`)}${action('replay-tab', 'Replay', 'Replay', `aria-pressed=\"${selected === 'replay'}\"`)}</nav>
      ${ui.replay ? `<div class=\"aw-detail-body\"><h3>Recording at conversation start</h3><p>${h(trace.page)} · ${traceTime(trace.anchor)} UTC</p><p>Replay is matched to this user and this session, at the event recorded closest to the conversation’s start.</p><code>${h(trace.anchor.sessionId)}</code><div class=\"aw-actions\">${action('open-replay', 'Open in Session Replay')}${action('profile', 'Open user profile')}</div></div>` : `
        <div class=\"aw-detail-body\"><p class=\"aw-note\">All spans are shown in start order. <strong>Matches filters</strong> identifies the spans that qualified this conversation.</p>
        ${trace.turns.map(turn => `<section class=\"aw-trace-turn\"><div class=\"aw-turn-label\"><h3>Turn ${turn.id}</h3><small>+${elapsed(turn.offset)} · ${elapsed(turn.duration)}${turn.spans.some(span => span.error) ? ' · Error' : ''}</small></div>
          <dl class=\"aw-messages\"><dt>User</dt><dd>${h(turn.input)}</dd><dt>Agent</dt><dd>${h(turn.output)}</dd></dl>
          <ol class=\"aw-spans\" aria-label=\"Spans in start order\">${turn.spans.map((span, index) => {
            const spanKey = `${turn.id}-${index}`;
            const expanded = ui.span === spanKey;
            return `<li class=\"${span.error ? 'aw-span-error' : ''}\"><button type=\"button\" data-span=\"${spanKey}\" data-focus=\"intelligence-span-${spanKey}\" aria-expanded=\"${expanded}\"><span><code>${h(span.name)}</code>${span.tool || span.model ? ` · ${h(span.tool || span.model)}` : ''}${span.error ? ' · Error' : ''}</span><small>+${elapsed(span.start)} · ${elapsed(span.duration)}</small></button>
              ${expanded ? `<dl class=\"aw-span-properties\">
                <dt>AI status code</dt><dd><code>${h(span.status)}</code></dd>
                ${span.error ? `<dt>Error</dt><dd><code>${h(span.error)}</code></dd><dt>Recorded detail</dt><dd>${span.error === 'PAYMENT_STATE_EXPIRED' ? 'Payment could not resume because checkout state had expired.' : 'Delivery lookup exceeded its 4-second limit.'}</dd>` : ''}
                ${span.tool ? `<dt>gen_ai.tool.name</dt><dd><code>${h(span.tool)}</code></dd>` : ''}
                ${span.model ? `<dt>Model</dt><dd>${h(span.model)}</dd><dt>Input / output tokens</dt><dd>${span.inputTokens} / ${span.outputTokens}</dd><dt>Cost</dt><dd>${dollars(span.cost)}</dd>` : ''}
                ${spanMatch(span) ? '<dt>Filter</dt><dd>Matches filters</dd>' : ''}
              </dl>` : ''}</li>`;
          }).join('')}</ol></section>`).join('')}
          <div class=\"aw-actions\">${action('outcomes', 'Open user checkout in Funnels')}${action('profile', 'Open user profile')}</div></div>`}
    </aside>`;
  }

  function renderConversations(rows, ui, users) {
    return `<div class=\"aw-conversation-list\"><div class=\"hid-data-scroll\"><table class=\"hid-data-table\" aria-label=\"Agent conversations\"><thead><tr><th scope=\"col\">Conversation</th><th scope=\"col\">Started (UTC)</th><th scope=\"col\" class=\"hid-data-number\">Turns</th><th scope=\"col\" class=\"hid-data-number\">Tools called</th><th scope=\"col\" class=\"hid-data-number\">Tokens</th><th scope=\"col\" class=\"hid-data-number\">Cost</th></tr></thead>
      <tbody>${rows.map(({ trace, metrics }) => `<tr class=\"${trace.id === ui.selected ? 'aw-selected-row' : ''}\"><th scope=\"row\"><button type=\"button\" data-trace=\"${h(trace.id)}\" data-focus=\"intelligence-${h(trace.id)}\" aria-expanded=\"${trace.id === ui.selected}\">${h(trace.turns[0].input)}</button><small>${h(users.get(trace.anchor.userId).name)} · ${h(trace.agent)}</small></th><td>${traceTime(trace.anchor)}</td><td class=\"hid-data-number\">${metrics.turns}</td><td class=\"hid-data-number\">${metrics.tools}</td><td class=\"hid-data-number\">${metrics.tokens.toLocaleString('en-US')}</td><td class=\"hid-data-number\">${dollars(metrics.cost)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  app.views['agent-intelligence'] = (root, route) => {
    const state = store();
    const ui = state.intelligence[route.scope] ??= { tab: 'usage', filters: initialFilters(), selected: null, span: null, replay: false };
    const users = new Map(app.users().map(user => [user.id, user]));
    const scoped = (allTraces ??= traces()).filter(trace => users.has(trace.anchor.userId));
    const filters = ui.filters;
    const rows = scoped.filter(trace => trace.anchor.day < filters.days && trace.turns.some(turn => turn.spans.some(span => spanMatches(filters, span, trace)))).map(trace => ({ trace, metrics: traceMetrics(trace) }));
    rows.sort((a, b) => {
      const sort = filters.sort;
      const dateOrder = order(b.trace.anchor, a.trace.anchor);
      return (sort === 'oldest' ? -dateOrder : sort === 'recent' ? dateOrder : b.metrics[sort] - a.metrics[sort] || dateOrder) || a.trace.id.localeCompare(b.trace.id);
    });
    const active = rows.find(({ trace }) => trace.id === ui.selected)?.trace;
    root.innerHTML = `<section class=\"aw-intelligence\" aria-label=\"Agent Intelligence\">
      <header class=\"work-header\"><div class=\"aw-intel-title\">${icon('spark')}<h1>Agent Intelligence</h1></div><small>${h(app.project().title)} · ${scopeLabel(route.scope)}</small></header>
      <nav class=\"aw-tabs aw-intel-tabs\" aria-label=\"Agent Intelligence views\">${action('usage', 'Usage', 'Usage', `aria-pressed=\"${ui.tab === 'usage'}\"`)}${action('conversations', 'Conversations', 'Conversations', `aria-pressed=\"${ui.tab === 'conversations'}\"`)}</nav>
      <div class=\"aw-filterbar\" aria-label=\"Filter agent data\">
        <label>Date range ${selects('days', [1, 7, 14, 30, 60, 95].map(days => [days, days === 1 ? 'Dec 6' : `Last ${days} days`]), filters.days, 'Date range')}</label>
        ${traceFilters.map(([key, label, values]) => `<label>${h(label)} ${selects(key, [['', 'Any'], ...values.map(value => [value, value])], filters[key], label)}</label>`).join('')}
        ${ui.tab === 'conversations' ? `<label>Sort by ${selects('sort', traceSort, filters.sort, 'Sort conversations')}</label>` : ''}
        ${action('reset', 'Reset filters')}
      </div>
      <div class=\"aw-intel-caption\" role=\"status\"><span>${range(0, filters.days - 1)} · ${rows.length} ${rows.length === 1 ? 'conversation' : 'conversations'}</span>${ui.selected && !active && scoped.some(trace => trace.id === ui.selected) ? '<span>Selected conversation is outside these filters.</span>' : ''}</div>
      ${rows.length ? ui.tab === 'usage' ? renderUsage(rows, filters) : `<div class=\"aw-conversation-work ${active ? 'aw-with-detail' : ''}\">${renderConversations(rows, ui, users)}${active ? traceDetail(active, ui, users.get(active.anchor.userId), span => spanMatches(filters, span, active)) : ''}</div>` :
        `<div class=\"aw-intel-empty\">${icon('chat')}<h2>${scoped.length ? 'No conversations match these filters' : 'No agent traces in this data view'}</h2><p>${scoped.length ? 'Widen the date range or reset the span filters. Your selected conversation will be available again when it matches.' : 'The local trace fixture is connected to Northstar Store users only. Switch to Northstar Store to inspect trace data.'}</p>${scoped.length ? action('clear-empty', 'Reset date and filters') : ''}</div>`}
    </section>`;
    const section = root.querySelector('.aw-intelligence');
    function refresh(key) { app.save(); app.refresh(key); }
    section.onchange = event => {
      const key = event.target.dataset.awFilter;
      if (!key) return;
      filters[key] = key === 'days' ? Number(event.target.value) : event.target.value;
      refresh(`intelligence-${key}`);
    };
    section.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.trace) {
        if (ui.selected !== button.dataset.trace) {
          ui.selected = button.dataset.trace;
          ui.span = null;
          ui.replay = false;
        }
        refresh('intelligence-detail');
        root.querySelector('.aw-trace-detail')?.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (button.dataset.span) {
        ui.span = ui.span === button.dataset.span ? null : button.dataset.span;
        refresh(`intelligence-span-${button.dataset.span}`);
        return;
      }
      switch (button.dataset.aw) {
        case 'usage': ui.tab = 'usage'; refresh('agent-usage'); break;
        case 'conversations': ui.tab = 'conversations'; refresh('agent-conversations'); break;
        case 'errors':
          ui.tab = 'conversations';
          filters.status = 'STATUS_CODE_ERROR';
          filters.model = '';
          refresh('intelligence-status');
          break;
        case 'reset':
        case 'clear-empty': ui.filters = initialFilters(); refresh('intelligence-days'); break;
        case 'close-trace': {
          const key = ui.selected;
          ui.selected = null;
          refresh(`intelligence-${key}`);
          break;
        }
        case 'trace': ui.replay = false; refresh('agent-trace'); break;
        case 'replay-tab': ui.replay = true; refresh('agent-replay-tab'); break;
        case 'open-replay': {
          const link = links.replays([active.anchor], 'Agent conversation');
          app.go(link.view, link.id, { ...link.params, source: 'Agent Intelligence' });
          break;
        }
        case 'profile':
          app.go('profile', active.anchor.userId, { title: active.turns[0].input, source: 'Agent Intelligence', sessionIds: [active.anchor.sessionId] });
          break;
        case 'outcomes': {
          const selected = ui.tab === 'conversations' && active;
          const anchors = selected ? [active.anchor] : rows.map(({ trace }) => trace.anchor);
          const { type, query } = checkoutReport({ kind: 'conversion', days: filters.days, from: 0 }, 'funnels', []).params;
          app.newReport(type, { query: { ...query, candidateSessions: anchors.map(anchor => anchor.sessionId) }, ids: unique(anchors),
            title: selected ? 'Checkout activity for this conversation’s session' : 'Checkout activity for sessions with matching conversations',
            source: 'Agent Intelligence' });
          break;
        }
      }
    };
  };
})();