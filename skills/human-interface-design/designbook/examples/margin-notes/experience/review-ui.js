'use strict';

const PagesReview = (() => {
  const displays = [['markup', 'Markup'], ['without-deletions', 'Markup Without Deletions'], ['final', 'Final']];
  const modeOf = source => source?.tracking ?? 'off';
  const overlaps = (range, start, end) => range.start === range.end
    ? start <= range.start && range.start <= end
    : range.start < end && start < range.end;

  function textConflict(source, blockId, start, end) {
    return modeOf(source) !== 'on' && source.changes.find(({anchor}) =>
      anchor.blockId === blockId && (anchor.start === anchor.end
        ? start < anchor.start && anchor.start < end
        : overlaps(anchor, start, end)));
  }

  function splitConflict(source, blockId, offset) {
    return source.changes.find(({anchor}) => anchor.blockId === blockId && anchor.start < offset && offset < anchor.end);
  }

  const canReplaceText = (source, blockId, start, end) => !textConflict(source, blockId, start, end);
  const canSplitBody = (source, blockId, offset) => !splitConflict(source, blockId, offset);

  function blockedEditMessage(source, blockId, start, end, {split = false} = {}) {
    const change = split ? splitConflict(source, blockId, start) : textConflict(source, blockId, start, end);
    if (!change) return '';
    const target = (change.after || change.before).trim();
    const quote = target ? ` “${target.length > 42 ? `${target.slice(0, 42)}…` : target}”` : ' (whitespace)';
    return `This ${split ? 'break would split' : 'edit overlaps'} a pending change${quote} by ${change.author}. Accept or reject it in Changes, then try again.`;
  }

  // applyText is the store's untracked primitive; it still moves comments, bookmarks and objects.
  function replaceText(source, block, start, end, value, applyText, {projection = false, reverting} = {}) {
    if (projection) return applyText(source, block, start, end, value);
    const text = block.text;
    if (text.slice(start, end) === value) return false;
    const tracking = !reverting && modeOf(source) === 'on';
    if (!reverting && !canReplaceText(source, block.id, start, end)) return false;

    const changes = source.changes;
    if (!tracking && !changes.length) return applyText(source, block, start, end, value);
    let consumed;
    let left = start, right = end, oldest;
    if (tracking) {
      for (const change of changes) {
        const {anchor} = change;
        if (anchor.blockId !== block.id || !overlaps(anchor, start, end)) continue;
        (consumed ??= new Set()).add(change.id);
        left = Math.min(left, anchor.start);
        right = Math.max(right, anchor.end);
        if (!oldest || change.time < oldest.time) oldest = change;
      }
    }
    let before = tracking ? text.slice(start, end) : undefined;
    if (consumed) {
      // These ranges are disjoint and kept in source order within a block, including tied deletions.
      before = '';
      let cursor = left;
      for (const change of changes) {
        if (!consumed.has(change.id)) continue;
        before += text.slice(cursor, change.anchor.start) + change.before;
        cursor = change.anchor.end;
      }
      before += text.slice(cursor, right);
    }

    applyText(source, block, start, end, value);
    const delta = value.length - (end - start);
    let pastReverted = false;
    for (const change of changes) {
      if (change.id === reverting) { pastReverted = true; continue; }
      const {anchor} = change;
      if (anchor.blockId !== block.id || consumed?.has(change.id) || anchor.start < end) continue;
      if (start === end && anchor.start === start &&
          (reverting ? !pastReverted : anchor.end === start)) continue;
      anchor.start += delta;
      anchor.end += delta;
    }
    if (reverting || consumed) source.changes = changes.filter(change => change.id !== reverting && !consumed?.has(change.id));
    if (tracking) {
      const after = block.text.slice(left, right + delta);
      if (before !== after) {
        const anchor = {blockId: block.id, start: left, end: right + delta};
        const change = oldest ? {...oldest, anchor, before, after} : {
          id: PagesDocuments.id(), anchor, before, after, author: source.settings.author || 'Local Author', time: Date.now()
        };
        const at = source.changes.findIndex(item => item.anchor.blockId === block.id &&
          (item.anchor.start > anchor.start || item.anchor.start === anchor.start && item.anchor.end > anchor.end));
        source.changes.splice(at < 0 ? source.changes.length : at, 0, change);
      }
    }
    return true;
  }

  function resolveChanges(source, action, target, replace) {
    const ids = Array.isArray(target) ? new Set(target) : null;
    const matches = source.changes.filter(change => target === 'all' || change.id === target || ids?.has(change.id) ||
      (target?.blockId === change.anchor.blockId && overlaps(change.anchor, target.start, target.end)));
    if (!matches.length) return false;
    if (action === 'accept') {
      const resolved = new Set(matches.map(change => change.id));
      source.changes = source.changes.filter(change => !resolved.has(change.id));
      return true;
    }
    if (action !== 'reject') return false;
    const blocks = new Map(source.blocks.map(block => [block.id, block]));
    if (matches.some(({anchor, after}) => blocks.get(anchor.blockId)?.text?.slice(anchor.start, anchor.end) !== after)) return false;
    // Right to left preserves anchors, including consecutive deletions at a shared insertion point.
    for (let i = matches.length - 1; i >= 0; i--) {
      const {id, anchor, before} = matches[i];
      if (!replace(source, blocks.get(anchor.blockId), anchor.start, anchor.end, before, {reverting: id})) return false;
    }
    return true;
  }

  function setTracking(source, mode, pending, replace) {
    if (source.kind !== 'word-processing' || mode === modeOf(source)) return false;
    if (mode === 'off' && source.changes.length && !resolveChanges(source, pending, 'all', replace)) return false;
    source.tracking = mode;
    return true;
  }

  const node = (tag, cls, text = '') => Object.assign(document.createElement(tag), {className: cls, textContent: text});
  const button = (text, action, id = '') => Object.assign(node('button', '', text), {type: 'button', onclick: action, id});
  function picker(label, options) {
    const select = document.createElement('select');
    select.setAttribute('aria-label', label);
    for (const [value, text] of options) select.add(new Option(text, value));
    return select;
  }
  function mark(tag, change, cls, content) {
    const item = node(tag, cls);
    item.dataset.reviewChange = change.id;
    if (content != null) item.append(content);
    return item;
  }

  // Deleted text is a CSS projection: no text nodes for DOM selections, Find or editor drafts to count.
  function paragraphMarkup(source, block, start, end, mode, {editable = true} = {}) {
    if (mode === 'final' || !source.changes.length) return null;
    const changes = source.changes.filter(({anchor}) => anchor.blockId === block.id);
    const inserts = changes.filter(({anchor}) => anchor.start < anchor.end && start < anchor.end && anchor.start < end);
    const deletions = changes.filter(({anchor, before}) => before && (mode === 'markup' || anchor.start === anchor.end) &&
      anchor.start >= start && (anchor.start < end || anchor.start === end && end === block.text.length));
    if (!inserts.length && !deletions.length) return null;
    return {
      boundaries: [...inserts.flatMap(({anchor}) => [anchor.start, anchor.end]), ...deletions.map(({anchor}) => anchor.start)],
      appendDeletions(parent, at) {
        for (const change of deletions) {
          if (change.anchor.start !== at) continue;
          const item = mark(editable ? 'span' : 'del', change, 'review-deletion', editable ? null : change.before);
          if (editable) {
            if (mode === 'markup') item.dataset.deleted = change.before;
            item.setAttribute('aria-hidden', 'true');
            item.contentEditable = 'false';
          }
          item.title = `Deleted by ${change.author}`;
          parent.append(item);
        }
      },
      wrap(from, to, content) {
        const change = inserts.find(({anchor}) => anchor.start <= from && to <= anchor.end);
        if (!change) return content;
        const item = mark('ins', change, 'review-insertion', content);
        item.title = `Inserted by ${change.author}`;
        return item;
      }
    };
  }

  function mount({strip, pane, pages, sharePlacement, workspace, revealChange, openReview, refreshMarkup, duplicate, openExport, announce}) {
    const stateByDocument = new Map();
    const stateFor = source => {
      if (!stateByDocument.has(source.id)) stateByDocument.set(source.id, {mode: 'markup', selected: null, shareMode: 'copy', access: 'invited', permission: 'edit', allowInvites: false});
      return stateByDocument.get(source.id);
    };
    const active = () => workspace.active();
    const orderedChanges = (source, projection) => source.changes.slice().sort((a, b) =>
      projection.paragraph(a.anchor.blockId).order - projection.paragraph(b.anchor.blockId).order ||
      a.anchor.start - b.anchor.start);
    const toolbar = node('div', 'change-toolbar');
    toolbar.setAttribute('role', 'group');
    toolbar.setAttribute('aria-label', 'Track Changes');
    const toggle = button('Track Changes', toggleTracking, 'track-changes');
    const tracking = node('div', 'review-segments');
    tracking.setAttribute('role', 'group');
    tracking.setAttribute('aria-label', 'Tracking state');
    const on = button('On', () => updateTracking('on'), 'tracking-on');
    const paused = button('Paused', () => updateTracking('paused'), 'tracking-paused');
    tracking.append(paused, on);
    const display = picker('Change display', displays);
    display.id = 'change-display';
    display.onchange = () => {
      stateFor(active()).mode = display.value;
      refreshMarkup();
      paintSelection();
    };
    const steps = node('div', 'review-segments');
    const previous = button('‹', () => step(-1), 'previous-change');
    const next = button('›', () => step(1), 'next-change');
    previous.setAttribute('aria-label', 'Previous change');
    next.setAttribute('aria-label', 'Next change');
    steps.append(previous, next);
    const actions = node('div', 'review-segments');
    const accept = button('Accept', () => resolve('accept', selected()?.id), 'accept-change');
    const reject = button('Reject', () => resolve('reject', selected()?.id), 'reject-change');
    actions.append(accept, reject);
    const bulk = picker('Change actions', [['', 'Actions'], ['range-accept', 'Accept Changes in Selection'],
      ['range-reject', 'Reject Changes in Selection'], ['accept', 'Accept All Changes'], ['reject', 'Reject All Changes']]);
    bulk.id = 'change-actions';
    bulk.onchange = () => {
      const value = bulk.value;
      bulk.value = '';
      if (value.startsWith('range-')) {
        const target = workspace.selection();
        if (target?.kind === 'text' && target.end > target.start) resolve(value.slice(6), target);
        else announce('Select text containing the changes to review.');
      } else if (value) resolve(value, 'all');
    };
    toolbar.append(toggle, tracking, steps, actions, display, bulk);
    strip.append(toolbar);
    const trackingLabel = source => modeOf(source) === 'off' ? 'Track Changes' : 'Turn Off Track Changes…';
    workspace.registerEditCommand('edit-track-changes', {
      label: trackingLabel, enabled: source => source?.kind === 'word-processing', separator: true,
      run() {
        toggleTracking();
        if (!turnOff.open) toggle.focus({preventScroll: true});
      }
    });

    const section = node('section', 'revision-panel');
    section.setAttribute('aria-label', 'Tracked Changes');
    const summary = node('h3', '', 'Changes');
    const list = node('ol', 'revision-list');
    section.append(summary, list);
    pane.before(section);

    const turnOff = node('dialog', 'review-dialog review-confirm');
    turnOff.setAttribute('aria-labelledby', 'review-off-title');
    const offTitle = node('h2', '', 'Turn Off Track Changes?');
    offTitle.id = 'review-off-title';
    const offFooter = node('footer', 'review-dialog-actions');
    offFooter.append(button('Cancel', () => turnOff.close()), button('Reject All', () => finishTracking('reject')),
      button('Accept All', () => finishTracking('accept')));
    turnOff.append(offTitle, node('p', '', 'Accept or reject the remaining changes before turning tracking off.'), offFooter);
    document.body.append(turnOff);
    let offOwner;
    turnOff.addEventListener('close', () => { if (active()?.id === offOwner) toggle.focus({preventScroll: true}); });

    function finishTracking(action) {
      const owner = offOwner;
      turnOff.close();
      if (active()?.id === owner) updateTracking('off', action);
    }
    function updateTracking(mode, pending) {
      const owner = active()?.id;
      if (!owner) return;
      workspace.flushText();
      if (active()?.id !== owner) return;
      if (mode === 'off' && !pending && active().changes.length) {
        offOwner = owner;
        workspace.showLibraryDialog(turnOff);
        return;
      }
      if (workspace.transact(draft => setTracking(draft, mode, pending, workspace.replaceText))) {
        announce(mode === 'on' ? 'Track Changes is on.' : mode === 'paused' ? 'Track Changes is paused.' : 'Track Changes is off.');
      }
    }
    function toggleTracking() { updateTracking(modeOf(active()) === 'off' ? 'on' : 'off'); }
    function selected() {
      const source = active();
      return source?.changes.find(change => change.id === stateFor(source).selected);
    }
    function paintSelection() {
      const id = selected()?.id;
      for (const highlight of pages.querySelectorAll('[data-review-change]')) highlight.classList.toggle('review-selected', highlight.dataset.reviewChange === id);
      for (const row of list.querySelectorAll('button')) row.setAttribute('aria-current', String(row.dataset.change === id));
      accept.disabled = reject.disabled = !id;
    }
    function selectChange(id, {focus = false} = {}) {
      const source = active();
      const change = source?.changes.find(change => change.id === id);
      if (!change) return;
      stateFor(source).selected = id;
      openReview();
      render();
      revealChange(change.anchor, id);
      const row = document.getElementById(`revision-${id}`);
      if (!row) return;
      const target = row.getBoundingClientRect(), frame = list.getBoundingClientRect();
      if (target.top < frame.top) list.scrollTop += target.top - frame.top;
      else if (target.bottom > frame.bottom) list.scrollTop += target.bottom - frame.bottom;
      if (focus) row.focus({preventScroll: true});
    }
    function step(delta) {
      const changes = orderedChanges(active(), workspace.views());
      const at = changes.findIndex(change => change.id === selected()?.id);
      const index = at === -1 ? (delta > 0 ? 0 : changes.length - 1) : (at + delta + changes.length) % changes.length;
      if (changes[index]) selectChange(changes[index].id);
    }
    function resolve(action, target) {
      if (!target) return;
      const owner = active()?.id;
      const focus = document.activeElement;
      workspace.flushText();
      if (owner !== active()?.id) return;
      if (workspace.transact(draft => resolveChanges(draft, action, target, workspace.replaceText))) {
        if (focus === accept || focus === reject || focus === bulk && bulk.disabled) {
          const choice = active().changes.length ? next : toggle;
          choice.focus({preventScroll: true});
        }
        announce(action === 'accept' ? 'Changes accepted. Undo restores the review state.' : 'Changes rejected. Undo restores the revision.');
      } else announce('No changes could be resolved at that target.');
    }
    pages.addEventListener('click', event => {
      const target = event.target.closest('[data-review-change]');
      if (target && getSelection()?.isCollapsed) selectChange(target.dataset.reviewChange);
    });

    const shareButton = button('', openShare, 'share');
    shareButton.className = 'tool review-share';
    shareButton.title = 'Share';
    shareButton.setAttribute('aria-label', 'Share');
    shareButton.setAttribute('aria-haspopup', 'dialog');
    shareButton.setAttribute('aria-controls', 'review-share-dialog');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 20 20');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(icon.namespaceURI, 'path');
    path.setAttribute('d', 'M6 7H4v10h12V7h-2M10 12V2M7 5l3-3 3 3');
    icon.append(path);
    shareButton.append(icon, node('span', '', 'Share'));
    sharePlacement.replaceWith(shareButton);

    const share = node('dialog', 'review-dialog review-share-dialog');
    share.id = 'review-share-dialog';
    share.setAttribute('aria-labelledby', 'review-share-title');
    const shareTitle = node('h2', '', 'Share');
    shareTitle.id = 'review-share-title';
    const intent = picker('Share method', [['copy', 'Send Copy'], ['collaborate', 'Collaborate']]);
    const shareBody = node('section', 'review-share-options');
    const shareFooter = node('footer', 'review-dialog-actions');
    const closeShare = button('Done', () => share.close());
    shareFooter.append(closeShare);
    share.append(shareTitle, intent, shareBody, shareFooter);
    document.body.append(share);
    let shareOwner, handingOff = false;
    share.addEventListener('close', () => {
      if (!handingOff && active()?.id === shareOwner) shareButton.focus({preventScroll: true});
      handingOff = false;
    });
    intent.onchange = () => {
      stateFor(active()).shareMode = intent.value;
      renderShare();
    };
    function openShare() {
      const source = active();
      if (!source || share.open) return;
      shareOwner = source.id;
      renderShare();
      const edge = shareButton.getBoundingClientRect();
      share.style.setProperty('--share-top', `${edge.bottom + 5}px`);
      share.style.setProperty('--share-right', `${Math.max(8, innerWidth - edge.right)}px`);
      workspace.showLibraryDialog(share);
      intent.focus({preventScroll: true});
    }
    function handOff(action) {
      if (active()?.id !== shareOwner) return;
      handingOff = true;
      share.close();
      action();
    }
    function renderShare() {
      const source = active(), state = stateFor(source);
      intent.value = state.shareMode;
      if (state.shareMode === 'copy') {
        shareBody.replaceChildren(node('p', '', 'Make a separate copy. Nothing is sent from this app.'),
          button('Duplicate in Local Library', () => handOff(duplicate)), button('Export a File…', () => handOff(openExport)));
        return;
      }
      const access = picker('Who has access', [['invited', 'Only invited people'], ['anyone', 'Anyone with the link']]);
      const permission = picker('Permission', [['edit', 'Can make changes'], ['view', 'View only']]);
      const invites = document.createElement('input');
      invites.type = 'checkbox';
      const label = (text, field) => {
        const row = node('label', 'review-option', text);
        row.append(field);
        return row;
      };
      const inviteRule = label('Allow others to invite', invites);
      const summary = node('p', 'review-scope');
      summary.setAttribute('role', 'status');
      access.value = state.access;
      permission.value = state.permission;
      invites.checked = state.allowInvites;
      function updateScope() {
        state.access = access.value;
        state.permission = permission.value;
        inviteRule.hidden = state.access !== 'invited' || state.permission !== 'edit';
        invites.disabled = inviteRule.hidden;
        state.allowInvites = invites.checked;
        summary.textContent = `${state.access === 'invited' ? 'Invited people' : 'Anyone with the link'} ${state.permission === 'edit' ? 'could make changes' : 'could view only'}${!invites.disabled && invites.checked ? ' and invite others' : ''}.`;
      }
      access.onchange = permission.onchange = invites.onchange = updateScope;
      updateScope();
      shareBody.replaceChildren(node('p', '', 'Local permission preview only. No link, invitations or shared access are created.'),
        label('Who has access', access), label('Permission', permission), inviteRule, summary);
    }

    function render() {
      const source = active();
      toolbar.hidden = !source || source.kind !== 'word-processing';
      section.hidden = !source?.changes.length;
      shareButton.disabled = !source;
      if (share.open && shareOwner !== source?.id) share.close();
      if (turnOff.open && offOwner !== source?.id) turnOff.close();
      if (!source) return;
      const state = stateFor(source), mode = modeOf(source);
      const enabled = mode !== 'off';
      toggle.textContent = trackingLabel(source);
      toggle.setAttribute('aria-pressed', String(enabled));
      tracking.hidden = !enabled;
      on.setAttribute('aria-pressed', String(mode === 'on'));
      paused.setAttribute('aria-pressed', String(mode === 'paused'));
      steps.hidden = actions.hidden = display.hidden = bulk.hidden = !enabled;
      display.value = state.mode;
      previous.disabled = next.disabled = bulk.disabled = !source.changes.length;
      const focused = list.contains(document.activeElement) ? document.activeElement.id : null;
      const projection = workspace.views();
      const rows = orderedChanges(source, projection);
      summary.textContent = `${rows.length} ${rows.length === 1 ? 'Change' : 'Changes'}`;
      list.replaceChildren(...rows.map(change => {
        const row = button('', () => selectChange(change.id, {focus: true}), `revision-${change.id}`);
        row.className = 'revision-row';
        row.dataset.change = change.id;
        const page = projection.pageAt(change.anchor.blockId, change.anchor.start);
        row.setAttribute('aria-label', [
          `${change.author}, page ${page.number}`,
          change.before && `Deleted: ${change.before}`,
          change.after && `Inserted: ${change.after}`
        ].filter(Boolean).join('. '));
        row.title = new Date(change.time).toLocaleString();
        row.append(node('strong', '', change.author), node('small', '', `Page ${page.number}`));
        const quote = node('span', 'revision-quote');
        if (change.before) quote.append(node('del', '', change.before));
        if (change.after) quote.append(node('ins', '', change.after));
        row.append(quote);
        const item = document.createElement('li');
        item.append(row);
        return item;
      }));
      paintSelection();
      if (focused) (document.getElementById(focused) ?? (rows.length ? next : toggle)).focus({preventScroll: true});
    }

    render();
    return {render, paintSelection, markup: (source, block, start, end) => paragraphMarkup(source, block, start, end, stateFor(source).mode)};
  }

  return Object.freeze({canReplaceText, canSplitBody, blockedEditMessage, replaceText, resolveChanges, setTracking, paragraphMarkup, mount});
})();

window.PagesWorkspace.mountReview();

(() => {
  if (window.parent === window) return;
  const params = new URLSearchParams(location.search);
  if (params.get('studio') !== '1' || !params.get('instance')?.trim()) return;

  const bridge = document.createElement('script');
  bridge.src = '../../studio/app-bridge.js';
  bridge.addEventListener('load', () => window.StudioApp?.connect({id: 'margin-notes', onState() {}}), {once: true});
  document.head.append(bridge);
})();
