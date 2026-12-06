(() => {
  'use strict';

  const workspace = window.editorWorkspace;
  const provider = 'Wayline Workspace (offline fixture)';
  const examples = ['Freshness at 90 seconds?', 'Find references to freshnessLabel'];
  const icons = {
    chat: 'M3 4h14v10H8l-4 3v-3H3z',
    plus: 'M4 10h12m-6-6v12',
    history: 'M3 3h14v14H3zm3 4h8M6 10h8m-8 3h5',
    back: 'm9 5-5 5 5 5m-5-5h12',
    send: 'M10 16V4m-5 5 5-5 5 5',
    close: 'm5 5 10 10M15 5 5 15',
    file: 'M5 2.5h6l4 4v11H5zm6 0v4h4',
  };
  const sessions = [];
  let nextSession = 0;
  let openChat;
  let createChat;

  function node(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value != null) element.textContent = value;
    return element;
  }

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', icons[name]);
    svg.append(path);
    return svg;
  }

  function button(label, run, glyph) {
    const control = node('button', glyph ? 'ew-chat-icon' : null, glyph ? null : label);
    control.type = 'button';
    if (glyph) {
      control.setAttribute('aria-label', label);
      control.title = label;
      control.append(icon(glyph));
    }
    control.addEventListener('click', run);
    return control;
  }

  const basename = path => path.split('/').at(-1);
  const number = text => Number(text.replaceAll('_', ''));

  function freshnessAnswer(age, unit) {
    const path = 'src/ui/status.js';
    const text = workspace.readFile(path);
    if (text === undefined) {
      return { message: `The freshness rule file ${path} is not in the current workspace.`, references: [] };
    }
    const limit = /^const STALE_AFTER[ \t]*=[ \t]*(\d+(?:_\d+)*)([ \t]*\*[ \t]*SECOND)?[ \t]*;[ \t]*$/m.exec(text);
    const second = /^const SECOND[ \t]*=[ \t]*(\d+(?:_\d+)*)[ \t]*;[ \t]*$/m.exec(text);
    const rule = /^export function freshnessLabel\(updatedAt, now\)\s*\{\s*if\s*\(!Number\.isFinite\(updatedAt\)\) return (?<mq>['"])(?<missing>[^'"\\\n]+)\k<mq>;\s*if\s*\(now - updatedAt\s*(?<comparison>>=|>)\s*STALE_AFTER\) return (?<sq>['"])(?<stale>[^'"\\\n]+)\k<sq>;\s*return (?<lq>['"])(?<live>[^'"\\\n]+)\k<lq>;\s*\}/m.exec(text);
    const thresholdMs = limit && number(limit[1]) * (limit[2] ? number(second?.[1] ?? '') : 1);
    if (!rule || !Number.isSafeInteger(thresholdMs) || thresholdMs <= 0) {
      return { message: 'The freshness code no longer matches the local rule reader. No JavaScript was run.', references: [] };
    }
    const { missing, comparison, stale, live } = rule.groups;
    const ageMs = age == null ? null : Number(age) * (unit?.startsWith('m') ? 1 : 1000);
    const boundary = comparison === '>=' ? 'at or above' : 'above';
    const evidence = `The current threshold is ${thresholdMs / 1000} s (${thresholdMs} ms). Ages ${boundary} it are “${stale}”; earlier ages are “${live}”. Missing timestamps are “${missing}”.`;
    if (ageMs !== null && !Number.isFinite(ageMs)) return { message: 'Enter a finite age in seconds or milliseconds.', references: [] };
    const isStale = comparison === '>=' ? ageMs >= thresholdMs : ageMs > thresholdMs;
    const lines = text.split('\n');
    const references = [limit.index, rule.index + rule[0].indexOf('STALE_AFTER')].map(offset => {
      const line = text.slice(0, offset).split('\n').length;
      return { path, line, column: offset - text.lastIndexOf('\n', offset - 1), excerpt: lines[line - 1] };
    });
    return { message: ageMs === null ? evidence : `At ${ageMs / 1000} s: “${isStale ? stale : live}”.\n\n${evidence}`, references };
  }

  function referenceAnswer(symbol, attached) {
    const paths = attached.length ? attached : workspace.files();
    const references = [];
    const identifiers = /[$\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*/gu;
    for (const path of paths) {
      const lines = workspace.readFile(path).split('\n');
      for (const [index, excerpt] of lines.entries()) {
        for (const match of excerpt.matchAll(identifiers)) {
          if (match[0] === symbol) references.push({ path, line: index + 1, column: match.index + 1, excerpt });
        }
      }
    }
    const matches = references.length;
    const scope = attached.length ? `${attached.length} attached ${attached.length === 1 ? 'file' : 'files'}` : 'the workspace';
    return { message: `${matches} ${matches === 1 ? 'text match' : 'text matches'} for ${symbol} in ${scope}. This includes declarations and uses.`, references };
  }

  function answer(prompt, attached) {
    const freshness = /^(?:\/freshness|(?:check )?freshness)(?:\s+(?:at\s+)?(\d+(?:\.\d+)?)\s*(milliseconds?|ms|seconds?|secs?|s)?)?[?.!]?$/i.exec(prompt);
    if (freshness) return freshnessAnswer(freshness[1], freshness[2]?.toLowerCase());
    if (/^(?:what is (?:the )?freshness (?:threshold|cutoff|rule)|how is freshness determined)[?.!]?$/i.test(prompt)) {
      return freshnessAnswer();
    }
    const references = /^(?:\/references\s+|(?:find |show |list )?references (?:to|for)\s+)[`'”"]?([$\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*)[`'”"]?[?.!]?$/iu.exec(prompt);
    if (references) return referenceAnswer(references[1], attached);
    return { message: 'This request is not supported by the offline fixture. Try “Freshness at 90 seconds?” or “Find references to freshnessLabel”. No model, terminal, or account was contacted.', references: [] };
  }

  function mount(host) {
    const view = node('section', 'ew-chat');
    view.setAttribute('aria-label', 'Chat');
    const header = node('header', 'ew-chat-header');
    const heading = node('strong', null, 'Chat');
    let active;
    let showingHistory = false;
    const back = button('Back to Chat', () => setHistory(false), 'back');
    const historyToggle = button('Show Sessions', () => setHistory(!showingHistory), 'history');
    const newChat = button('New Chat', () => startSession(), 'plus');
    header.append(back, heading, newChat, historyToggle);
    const context = node('div', 'ew-chat-context');
    const title = node('strong');
    context.append(node('span', null, provider), title);
    const transcript = node('div', 'ew-chat-transcript');
    transcript.setAttribute('aria-label', 'Conversation');
    transcript.tabIndex = 0;
    const history = node('section', 'ew-chat-history');
    history.setAttribute('aria-label', 'Sessions');
    const composer = node('form', 'ew-chat-composer');
    const chips = node('div', 'ew-chat-chips');
    const field = node('textarea');
    field.rows = 2;
    field.placeholder = 'Ask about Wayline';
    field.title = 'Enter to send · Shift+Enter for a new line';
    field.setAttribute('aria-label', 'Chat prompt');
    const composerBar = node('div', 'ew-chat-composer-bar');
    const addContext = button('Add Context', showContextPicker, 'plus');
    addContext.setAttribute('aria-expanded', 'false');
    const contextPicker = node('div', 'ew-chat-picker');
    const composerError = node('p', 'ew-chat-composer-error');
    composerError.setAttribute('role', 'status');
    contextPicker.popover = 'auto';
    contextPicker.setAttribute('aria-label', 'Add Context choices');
    contextPicker.addEventListener('toggle', () => addContext.setAttribute('aria-expanded', String(contextPicker.matches(':popover-open'))));
    const send = button('Send', sendPrompt, 'send');
    send.type = 'submit';
    const announce = node('div', 'sr-only');
    announce.setAttribute('role', 'status');
    composerBar.append(addContext, node('span', null, 'Read-only'), send);
    composer.append(chips, composerError, field, composerBar, contextPicker);
    view.append(header, context, transcript, history, composer, announce);
    host.replaceChildren(view);

    function renderAttachments() {
      chips.replaceChildren(...active.attached.map(path => {
        const attachment = node('span', 'ew-chat-attachment');
        attachment.title = path;
        const missing = workspace.readFile(path) === undefined;
        attachment.toggleAttribute('data-missing', missing);
        attachment.append(icon('file'), node('span', null, missing ? `${basename(path)} · Missing` : basename(path)), button(`Remove ${path}`, () => {
          active.attached = active.attached.filter(item => item !== path);
          renderAttachments();
          addContext.focus();
        }, 'close'));
        return attachment;
      }));
      chips.hidden = active.attached.length === 0;
      const missing = active.attached.filter(path => workspace.readFile(path) === undefined);
      composerError.textContent = missing.length ? `Not in the workspace: ${missing.join(', ')}. Remove the attachment or add its replacement.` : '';
    }

    function restoreReference({ path, line, column, excerpt }, hint) {
      const text = workspace.readFile(path);
      if (text === undefined) {
        hint.textContent = `${path} is no longer in the workspace. Run the request again for current references.`;
        return;
      }
      const lines = text.split('\n');
      hint.textContent = '';
      if (lines[line - 1] === excerpt) {
        workspace.jump(path, line, column);
        return;
      }
      const candidates = lines.flatMap((text, index) => text === excerpt ? [index + 1] : []);
      if (candidates.length === 1) workspace.jump(path, candidates[0], column);
      else hint.textContent = 'This reference has changed. Run the request again for its current location.';
    }

    function renderTurn({ prompt, attached, response }) {
      const turn = node('article', 'ew-chat-turn');
      const request = node('div', 'ew-chat-request');
      for (const path of attached) request.append(node('small', null, path));
      request.append(node('p', null, prompt));
      const reply = node('div', 'ew-chat-reply');
      reply.append(node('strong', null, 'Wayline Workspace'), node('p', null, response.message));
      if (response.references.length) {
        const links = node('details', 'ew-chat-references');
        links.open = true;
        links.append(node('summary', null, `${response.references.length} ${response.references.length === 1 ? 'reference' : 'references'}`));
        const hint = node('p', 'ew-chat-reference-hint');
        hint.setAttribute('role', 'status');
        for (const reference of response.references) {
          const link = button(`${reference.path}:${reference.line}`, () => restoreReference(reference, hint));
          link.title = reference.excerpt.trim();
          links.append(link);
        }
        reply.append(links, hint);
      }
      turn.append(request, reply);
      return turn;
    }

    function renderConversation() {
      const oldScroll = active.scroll;
      title.textContent = active.title;
      field.value = active.draft;
      send.disabled = !active.draft.trim();
      renderAttachments();
      if (active.turns.length) transcript.replaceChildren(...active.turns.map(renderTurn));
      else {
        const welcome = node('div', 'ew-chat-welcome');
        welcome.append(icon('chat'), node('h3', null, 'Ask about Wayline'),
          node('p', null, 'Read current buffers or check the freshness rule. No AI service, account, or network connection.'));
        for (const example of examples) welcome.append(button(example, () => {
          field.value = example;
          updateDraft();
          field.focus();
        }));
        transcript.replaceChildren(welcome);
      }
      updateDraft();
      transcript.scrollTop = oldScroll;
    }

    function renderHistory() {
      const label = node('h3', null, 'Sessions');
      const list = node('ul');
      for (const session of sessions) {
        const entry = node('li');
        const select = button(session.title, () => {
          active = session;
          setHistory(false);
        });
        select.setAttribute('aria-current', String(session === active));
        if (session.draft.trim()) select.append(node('small', null, 'Draft'));
        entry.append(select);
        list.append(entry);
      }
      history.replaceChildren(label, list);
    }

    function setHistory(next) {
      if (next && !showingHistory) active.scroll = transcript.scrollTop;
      showingHistory = next;
      back.hidden = !next;
      historyToggle.setAttribute('aria-pressed', String(next));
      context.hidden = next;
      transcript.hidden = next;
      composer.hidden = next;
      history.hidden = !next;
      if (next) {
        renderHistory();
        history.querySelector('[aria-current="true"]').focus();
      } else {
        renderConversation();
        field.focus();
      }
    }

    function startSession() {
      if (active && !showingHistory) active.scroll = transcript.scrollTop;
      const id = ++nextSession;
      active = { title: id === 1 ? 'New Chat' : `New Chat ${id}`, draft: '', attached: [], turns: [], scroll: 0 };
      sessions.unshift(active);
      setHistory(false);
    }

    function showContextPicker() {
      if (contextPicker.matches(':popover-open')) {
        contextPicker.hidePopover();
        return;
      }
      const current = workspace.getActiveLocation()?.path;
      const options = [];
      function addOption(path, label) {
        const item = button(label, () => {
          active.attached.push(path);
          renderAttachments();
          contextPicker.hidePopover();
          field.focus();
        });
        item.title = path;
        item.disabled = active.attached.includes(path);
        options.push(item);
      }
      if (current) addOption(current, `Active File · ${basename(current)}`);
      for (const path of workspace.files()) if (path !== current) addOption(path, path);
      const done = button('Close Add Context', () => {
        contextPicker.hidePopover();
        addContext.focus();
      }, 'close');
      const pickerHeader = node('header');
      pickerHeader.append(node('strong', null, 'Add Context'), done);
      contextPicker.replaceChildren(pickerHeader, ...options);
      const rect = composer.getBoundingClientRect();
      const width = Math.min(Math.max(rect.width, 170), innerWidth - 12);
      contextPicker.style.setProperty('--chat-picker-width', `${width}px`);
      contextPicker.style.setProperty('--chat-picker-left', `${Math.max(6, Math.min(rect.left, innerWidth - width - 6))}px`);
      contextPicker.style.setProperty('--chat-picker-bottom', `${Math.max(6, innerHeight - rect.top + 2)}px`);
      contextPicker.showPopover({ source: addContext });
      (options.find(option => !option.disabled) ?? done).focus();
    }

    function sendPrompt(event) {
      event?.preventDefault();
      const prompt = active.draft.trim();
      if (!prompt) return;
      const attached = active.attached.slice();
      if (attached.some(path => workspace.readFile(path) === undefined)) {
        renderAttachments();
        field.focus();
        return;
      }
      const response = answer(prompt, attached);
      if (!active.turns.length) active.title = prompt.replace(/\s+/g, ' ');
      const turn = { prompt, attached, response };
      if (!active.turns.length) transcript.replaceChildren();
      active.turns.push(turn);
      active.draft = '';
      active.attached = [];
      title.textContent = active.title;
      field.value = '';
      send.disabled = true;
      renderAttachments();
      transcript.append(renderTurn(turn));
      transcript.scrollTop = transcript.lastElementChild.offsetTop;
      announce.textContent = response.message.split('\n')[0];
      field.focus({ preventScroll: true });
    }

    function updateDraft() {
      active.draft = field.value;
      send.disabled = !active.draft.trim();
      for (const example of transcript.querySelectorAll('.ew-chat-welcome button')) {
        example.disabled = !send.disabled;
        example.title = example.disabled ? 'Clear the draft to use this example' : '';
      }
    }
    field.addEventListener('input', updateDraft);
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) sendPrompt(event);
    });
    composer.addEventListener('submit', sendPrompt);
    workspace.onFilesChange(renderAttachments);
    openChat = () => (showingHistory ? history.querySelector('[aria-current="true"]') : field).focus();
    createChat = startSession;
    startSession();
  }

  const viewId = 'chat';
  workspace.registerSecondary({ id: viewId, label: 'Chat', mount });
  function showChat() {
    workspace.showSecondary(viewId);
    openChat?.();
  }
  workspace.registerCommand({ id: 'chat.open', label: 'Chat: Open Chat', run: showChat });
  workspace.registerCommand({ id: 'chat.new', label: 'Chat: New Chat', run: () => {
    workspace.showSecondary(viewId);
    createChat?.();
  } });
  document.addEventListener('keydown', event => {
    if (!event.defaultPrevented && !event.isComposing && event.ctrlKey && (event.altKey || event.metaKey) &&
        event.code === 'KeyI' && !event.shiftKey) {
      event.preventDefault();
      showChat();
    }
  });
})();
