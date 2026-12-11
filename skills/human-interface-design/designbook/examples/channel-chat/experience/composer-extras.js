(() => {
  const { icon, refresh } = window.ChannelChat;
  const drafts = new Map();
  const pollViews = new WeakMap();
  const timedPolls = new WeakSet();
  const durations = [[1, '1 hour'], [4, '4 hours'], [8, '8 hours'], [24, '24 hours'], [72, '3 days'], [168, '1 week']];
  const maxFiles = 10;
  const maxAnswers = 10;
  const sampleName = 'wayfinding-sketch.svg';
  let openMenu;

  const glyphs = {
    file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h4"/>',
    poll: '<path d="M4 4v16h16M8 16v-4m5 4V8m5 8V5"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M5 16v5h14v-5"/>',
    clip: '<path d="m8 13 6.5-6.5a2 2 0 0 1 2.8 2.8l-8 8a3.8 3.8 0 1 1-5.4-5.4l8-8a5.3 5.3 0 0 1 7.5 7.5l-8 8"/>'
  };
  const glyph = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${glyphs[name]}</svg>`;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, className = '') {
    const node = element('button', className, label);
    node.type = 'button';
    return node;
  }

  function iconButton(label, markup) {
    const node = button('', 'icon-button');
    node.setAttribute('aria-label', label);
    node.title = label;
    node.innerHTML = markup;
    return node;
  }

  function has(roomId) {
    return drafts.has(roomId);
  }

  function take(roomId) {
    const attachments = drafts.get(roomId);
    if (!attachments) return {};
    drafts.delete(roomId);
    return { attachments };
  }

  function sampleFile() {
    return new File([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 256">
      <rect width="400" height="256" fill="#e9ddc2"/>
      <path d="M24 54h352M24 199h352" stroke="#6f8e83" stroke-width="2"/>
      <path d="M48 165h81v-59h89v39h120" fill="none" stroke="#214d52" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="m327 134 11 11-11 11" fill="none" stroke="#214d52" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="48" cy="165" r="8" fill="#bb624d"/><circle cx="218" cy="145" r="7" fill="#bb624d"/>
      <g font-family="system-ui,sans-serif" fill="#214d52"><text x="24" y="37" font-size="17" font-weight="700" letter-spacing="3">FIELD NOTES / 04</text><text x="24" y="227" font-size="15">North entrance · route sketch</text><text x="90" y="94" font-size="13">Lobby</text><text x="224" y="128" font-size="13">Check-in</text></g>
    </svg>`], sampleName, { type: 'image/svg+xml' });
  }

  function sizeLabel(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }

  function thumbnail(file) {
    const frame = element('span', 'cx-thumbnail');
    frame.innerHTML = glyph('file');
    if (file.type.startsWith('image/')) {
      const image = element('img');
      image.alt = '';
      const url = URL.createObjectURL(file);
      image.onload = () => { URL.revokeObjectURL(url); frame.replaceChildren(image); };
      image.onerror = () => URL.revokeObjectURL(url);
      image.src = url;
    }
    return frame;
  }

  function download(file) {
    const url = URL.createObjectURL(file);
    const link = element('a');
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function attachmentCard(file, remove) {
    const item = element('div', 'cx-file');
    const content = remove ? element('div', 'cx-file-content') : button('', 'cx-file-content cx-download');
    const name = element('strong', '', file.name);
    name.title = file.name;
    content.append(thumbnail(file), name, element('small', '', sizeLabel(file.size)));
    if (!remove) {
      content.setAttribute('aria-label', `Download ${file.name}`);
      content.insertAdjacentHTML('beforeend', `<span class="cx-download-icon">${glyph('download')}</span>`);
      content.addEventListener('click', () => download(file));
    }
    item.append(content);
    if (remove) {
      const control = iconButton(`Remove ${file.name}`, icon('close'));
      control.classList.add('cx-remove-file');
      control.addEventListener('click', remove);
      item.append(control);
    }
    return item;
  }

  function createPoll({ roomId, form, trigger }) {
    const dialog = element('dialog', 'app-dialog cx-poll-dialog');
    dialog.setAttribute('aria-label', 'Create Poll');
    dialog.innerHTML = `<form novalidate>
      <header><h2>Create Poll</h2></header>
      <label>Question <input name="question" maxlength="300" placeholder="Ask a question" autofocus></label>
      <fieldset><legend>Answers</legend><div class="cx-answer-fields"></div><button type="button" class="cx-add-answer">${icon('plus')} Add another answer</button></fieldset>
      <label>Duration <select name="hours">${durations.map(([hours, label]) => `<option value="${hours}"${hours === 24 ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
      <label class="cx-multiple"><input type="checkbox" name="multiple"> Allow multiple answers</label>
      <p class="cx-form-error" role="alert"></p>
      <footer><button type="button" class="cx-poll-cancel">Cancel</button><button type="submit" class="primary-action">Post</button></footer>
    </form>`;
    const editor = dialog.querySelector('form');
    const { question, hours, multiple } = editor.elements;
    const fields = dialog.querySelector('.cx-answer-fields');
    const add = dialog.querySelector('.cx-add-answer');
    const error = dialog.querySelector('.cx-form-error');
    error.id = 'cx-poll-error';
    let invalidField;

    function clearError() {
      invalidField?.removeAttribute('aria-invalid');
      invalidField?.removeAttribute('aria-describedby');
      invalidField = null;
      error.textContent = '';
    }

    function fail(field, notice) {
      clearError();
      invalidField = field;
      error.textContent = notice;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', error.id);
      field.focus();
    }

    function labelAnswers() {
      Array.from(fields.children).forEach((row, index) => {
        const name = `Answer ${index + 1}`;
        row.querySelector('input').setAttribute('aria-label', name);
        row.querySelector('input').placeholder = name;
        const remove = row.querySelector('button');
        remove.title = `Remove ${name.toLowerCase()}`;
        remove.setAttribute('aria-label', remove.title);
        remove.hidden = fields.children.length <= 2;
      });
      add.disabled = fields.children.length >= maxAnswers;
    }

    function addAnswer() {
      const row = element('div', 'cx-answer-field');
      const answer = element('input');
      answer.name = 'answer';
      answer.maxLength = 80;
      const remove = iconButton('Remove answer', icon('close'));
      remove.addEventListener('click', () => {
        const next = row.nextElementSibling || row.previousElementSibling;
        row.remove();
        clearError();
        labelAnswers();
        next.querySelector('input').focus();
      });
      row.append(answer, remove);
      fields.append(row);
      labelAnswers();
      return answer;
    }

    addAnswer();
    addAnswer();
    add.addEventListener('click', () => addAnswer().focus());
    editor.addEventListener('input', clearError);
    dialog.querySelector('.cx-poll-cancel').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (trigger.isConnected) trigger.focus();
    }, { once: true });
    editor.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.isConnected) { dialog.close(); return; }
      const title = question.value.trim();
      if (!title) { fail(question, 'Enter a question.'); return; }
      const answers = [];
      const labels = new Set();
      for (const field of fields.querySelectorAll('input')) {
        const answer = field.value.trim();
        if (!answer) { fail(field, 'Enter an answer or remove the empty row.'); return; }
        const label = answer.toLowerCase();
        if (labels.has(label)) { fail(field, 'Each answer must be different.'); return; }
        labels.add(label);
        answers.push(answer);
      }
      const endsAt = Date.now() + Number(hours.value) * 3600000;
      dialog.close();
      window.ChannelChat.postPoll(roomId, { title, answers, multiple: multiple.checked, endsAt, ballot: [] });
    });
    document.getElementById('app').append(dialog);
    dialog.showModal();
  }

  function mount({ form, trigger, input, roomId, onFilesChange }) {
    const staging = element('div', 'cx-staging');
    staging.hidden = true;
    staging.setAttribute('role', 'group');
    staging.setAttribute('aria-label', 'Staged attachments');
    const status = element('p', 'cx-stage-status');
    const live = element('p', 'sr-only');
    live.setAttribute('role', 'status');
    const fileInput = element('input');
    fileInput.type = 'file';
    fileInput.multiple = true;
    fileInput.hidden = true;
    const row = trigger.closest('.compose-row');
    form.insertBefore(staging, row);
    form.insertBefore(status, row);
    form.append(live, fileInput);

    function drawFiles() {
      const files = drafts.get(roomId) || [];
      staging.replaceChildren(...files.map((file, index) => attachmentCard(file, () => {
        files.splice(index, 1);
        if (!files.length) {
          drafts.delete(roomId);
          onFilesChange(roomId);
        }
        status.hidden = true;
        drawFiles();
        const next = staging.children[Math.min(index, files.length - 1)]?.querySelector('button');
        (next || trigger).focus();
        live.textContent = `${file.name} removed.`;
      })));
      staging.hidden = !files.length;
      form.querySelector('[type="submit"]').disabled = !input.value.trim() && !has(roomId);
    }

    function addFiles(files) {
      const staged = drafts.get(roomId) || [];
      const remaining = maxFiles - staged.length;
      const accepted = files.slice(0, remaining);
      staged.push(...accepted);
      drafts.set(roomId, staged);
      onFilesChange(roomId);
      const excess = files.length > remaining;
      status.hidden = !excess;
      status.textContent = excess ? `A message can have up to ${maxFiles} attachments.` : '';
      live.textContent = [accepted.length ? `${accepted.length} ${accepted.length === 1 ? 'file' : 'files'} staged.` : '', status.textContent].filter(Boolean).join(' ');
      drawFiles();
    }

    status.hidden = true;
    drawFiles();
    fileInput.addEventListener('change', () => {
      if (fileInput.files.length) addFiles(Array.from(fileInput.files));
      fileInput.value = '';
      input.focus();
    });
    trigger.classList.add('cx-trigger');
    trigger.title = 'Add to Message';
    trigger.setAttribute('aria-label', trigger.title);
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    const commands = [
      ['Attach Files', glyph('clip'), () => { trigger.focus(); fileInput.click(); }],
      ['Attach Sample Sketch', glyph('file'), () => { addFiles([sampleFile()]); input.focus(); }],
      ['Create Poll', glyph('poll'), () => createPoll({ roomId, form, trigger })]
    ];
    trigger.addEventListener('click', () => {
      if (openMenu?.trigger === trigger) { closeMenu(true); return; }
      showMenu(trigger, commands);
    });
    trigger.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      showMenu(trigger, commands, event.key === 'ArrowUp');
    });
  }

  function closeMenu(restoreFocus = false) {
    if (!openMenu) return;
    const { trigger, menu } = openMenu;
    openMenu = undefined;
    menu.remove();
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus();
  }

  function showMenu(trigger, commands, startAtEnd = false) {
    closeMenu();
    const menu = element('div', 'cx-menu');
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Add to Message');
    const items = commands.map(([label, symbol, action]) => {
      const item = button('');
      item.tabIndex = -1;
      item.setAttribute('role', 'menuitem');
      item.innerHTML = symbol;
      item.append(label);
      item.addEventListener('click', () => { closeMenu(); action(); });
      menu.append(item);
      return item;
    });
    menu.addEventListener('keydown', event => {
      const index = items.indexOf(document.activeElement);
      switch (event.key) {
        case 'Tab': closeMenu(true); return;
        case 'Escape': closeMenu(true); break;
        case 'ArrowDown': items[(index + 1) % items.length].focus(); break;
        case 'ArrowUp': items[(index + items.length - 1) % items.length].focus(); break;
        case 'Home': items[0].focus(); break;
        case 'End': items.at(-1).focus(); break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
    });
    trigger.closest('.compose-row').append(menu);
    openMenu = { trigger, menu };
    trigger.setAttribute('aria-expanded', 'true');
    (startAtEnd ? items.at(-1) : items[0]).focus();
  }

  document.addEventListener('click', event => {
    if (openMenu && !openMenu.trigger.contains(event.target) && !openMenu.menu.contains(event.target)) closeMenu();
  }, true);
  document.addEventListener('focusin', event => {
    if (openMenu && !openMenu.trigger.contains(event.target) && !openMenu.menu.contains(event.target)) closeMenu();
  });

  function syncPollViews(id, active, focusKey, announcement) {
    for (const view of document.querySelectorAll(`[data-cx-poll="${CSS.escape(id)}"]`)) {
      const update = pollViews.get(view);
      update(view === active ? focusKey : undefined, view === active ? announcement : undefined, view !== active);
    }
  }

  function renderPoll(message) {
    const { poll, id } = message;
    const panel = element('section', 'cx-poll');
    panel.dataset.cxPoll = id;
    panel.setAttribute('aria-label', `Poll: ${poll.title}`);
    const heading = element('h3', 'cx-poll-question', poll.title);
    const subtitle = element('p', 'cx-poll-instructions');
    const deadline = new Date(poll.endsAt);
    const closingTime = element('time', 'cx-poll-deadline', deadline.toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
    }));
    closingTime.dateTime = deadline.toISOString();
    const answers = element('div', 'cx-poll-options');
    const footer = element('div', 'cx-poll-footer');
    const summary = element('p', 'cx-poll-summary');
    const actions = element('div', 'cx-poll-actions');
    const live = element('p', 'sr-only');
    live.setAttribute('role', 'status');
    footer.append(summary, actions);
    panel.append(heading, subtitle, answers, footer, live);
    let picking = new Set();
    let changing = false;

    function draw(focusKey, announcement, external = false) {
      const closed = Date.now() >= poll.endsAt;
      const voted = poll.ballot.length > 0;
      if (external) { changing = false; picking.clear(); }
      const choosing = !closed && (!voted || changing);
      const selection = choosing ? picking : new Set(poll.ballot);
      const instructions = choosing ? (poll.multiple ? 'Select one or more answers.' : 'Select one answer.') : '';
      subtitle.replaceChildren();
      if (instructions) subtitle.append(`${instructions} `);
      subtitle.append(closed ? 'Ended ' : 'Ends ', closingTime);
      const options = poll.answers.map((label, index) => {
        const selected = selection.has(index);
        const counted = poll.ballot.includes(index);
        const option = choosing ? button('', 'cx-poll-option') : element('div', 'cx-poll-option');
        option.dataset.cxFocus = `answer-${index}`;
        if (choosing) option.setAttribute('aria-pressed', String(selected));
        option.classList.toggle('cx-chosen', selected);
        const marker = element('span', 'cx-option-marker');
        marker.setAttribute('aria-hidden', 'true');
        marker.classList.toggle('cx-multi-marker', poll.multiple);
        if (selected) marker.innerHTML = icon('check');
        option.append(marker, element('span', 'cx-option-label', label));
        if ((!choosing && voted) || closed) {
          const percent = counted ? 100 : 0;
          option.style.setProperty('--cx-share', `${percent}%`);
          const result = element('span', 'cx-option-result', `${percent}%`);
          result.title = counted ? '1 vote' : '0 votes';
          option.append(result);
        }
        if (!choosing && selected) option.append(element('span', 'sr-only', 'Your selection'));
        if (choosing) option.addEventListener('click', () => {
          if (Date.now() >= poll.endsAt) { draw('summary', 'Poll ended.'); return; }
          if (picking.has(index)) picking.delete(index);
          else {
            if (!poll.multiple) picking.clear();
            picking.add(index);
          }
          draw(`answer-${index}`);
        });
        return option;
      });
      answers.replaceChildren(...options);
      summary.textContent = `${voted ? '1 voter' : '0 votes'}${closed ? ' · Final results' : ''}`;
      summary.tabIndex = -1;
      summary.dataset.cxFocus = 'summary';

      function action(key, label, callback, primary = false) {
        const control = button(label, primary ? 'primary-action' : '');
        control.dataset.cxFocus = key;
        control.addEventListener('click', () => {
          if (Date.now() >= poll.endsAt) { draw('summary', 'Poll ended.'); return; }
          callback();
        });
        actions.append(control);
        return control;
      }

      actions.replaceChildren();
      if (choosing) {
        if (changing) action('cancel', 'Cancel', () => { changing = false; picking.clear(); draw('change'); });
        action('vote', changing ? 'Save Vote' : 'Vote', () => {
          poll.ballot = [...picking];
          picking.clear();
          const updated = changing;
          changing = false;
          syncPollViews(id, panel, 'change', updated ? 'Vote updated. Results shown.' : 'Vote recorded. Results shown.');
        }, true).disabled = !picking.size;
      } else if (!closed) {
        action('change', 'Change Vote', () => { changing = true; picking = new Set(poll.ballot); draw(`answer-${poll.ballot[0]}`); });
        action('withdraw', 'Remove Vote', () => {
          poll.ballot = [];
          syncPollViews(id, panel, 'answer-0', 'Vote removed.');
        });
      }
      if (focusKey) panel.querySelector(`[data-cx-focus="${focusKey}"]`)?.focus();
      if (announcement) live.textContent = announcement;
    }

    pollViews.set(panel, draw);
    if (!timedPolls.has(poll) && poll.endsAt > Date.now()) {
      timedPolls.add(poll);
      function finish() {
        const remaining = poll.endsAt - Date.now();
        if (remaining > 0) { setTimeout(finish, remaining); return; }
        const active = document.activeElement?.closest('[data-cx-poll]');
        syncPollViews(id, active, 'summary', 'Poll ended. Final results shown.');
      }
      setTimeout(finish, poll.endsAt - Date.now());
    }
    draw();
    return panel;
  }

  function render(message) {
    if (!message.attachments?.length && !message.poll) return null;
    const content = element('div', 'cx-message-extras');
    if (message.attachments?.length) {
      const files = element('div', 'cx-files');
      files.setAttribute('role', 'group');
      files.setAttribute('aria-label', 'Attachments');
      files.append(...message.attachments.map(file => attachmentCard(file)));
      content.append(files);
    }
    if (message.poll) content.append(renderPoll(message));
    return content;
  }

  window.ChannelChatComposer = { mount, has, take, render };
  refresh();
})();