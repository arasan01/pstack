(() => {
  const records = {
    'offline-plan': {
      title: 'Saved walks without a connection', status: 'Plan ready', date: 'Today',
      prompt: '/plan Confirm saved walks open on launch without a connection. Keep the last snapshot when a refresh fails. Show where the store and its tests cover each case.',
      result: [
        'The view reads the local snapshot when it opens. The store fetches new data before writing it to disk, so a failed fetch leaves the previous snapshot intact.',
        'Review the two existing store tests before changing the view. The plan also separates an empty snapshot from a disk read failure.'
      ],
      artifacts: [
        { id: 'plan', title: 'Offline snapshot plan', kind: 'Plan', file: 'offline-doc', token: '## Read from disk first', sections: [
          ['Load from disk on launch', 'Keep the first read independent of the network. Treat a missing snapshot as an empty saved list.'],
          ['Keep the last successful refresh', 'Replace the snapshot only after fetch and decode succeed. On failure, keep the saved rows visible.'],
          ['Check both failure paths', 'Exercise launch without a connection and a failed refresh after a successful save. Neither check needs a live server.']
        ] },
        { id: 'test-cases', title: 'Snapshot test cases', kind: 'Checklist', file: 'tests', symbol: 'loadsSnapshotWithoutNetwork', sections: [
          ['Launch offline', 'Seed North Pier Loop. Return Not Connected to Internet from the fetch closure. Expect the walk to load from the saved snapshot.'],
          ['Refresh offline', 'Verify refresh throws. Read the snapshot again and check that North Pier Loop is still on disk.']
        ] }
      ]
    },
    'snapshot-review': {
      title: 'Clear the snapshot read error', status: 'Review available', date: 'Today',
      prompt: 'Review the warning in SavedWalksView.swift. When the disk read succeeds again, can we clear the old error without changing refresh behavior?',
      result: [
        'A successful local read updates the list but leaves an earlier load error in state. The stale message can reappear when the successful read returns an empty snapshot.',
        'The suggested change clears the error only after loadSnapshot succeeds. The failed read and network refresh paths stay unchanged. This patch has not been applied.'
      ],
      artifacts: [
        { id: 'view-diff', title: 'SavedWalksView.swift', kind: 'Proposed change', file: 'saved-walks', symbol: 'loadSavedWalks', token: 'walks = try await store.loadSnapshot()', after: '            loadError = nil' },
        { id: 'recovery-check', title: 'Local recovery check', kind: 'Checklist', file: 'store', symbol: 'loadSnapshot', sections: [
          ['Start with a disk read failure', 'Keep the list empty. The view should show the read error instead of the empty-list message.'],
          ['Recover with an empty snapshot', 'Let the next local read return an empty array. Expect No Saved Walks, not the earlier error.'],
          ['Confirm refresh is unchanged', 'A failed network refresh must leave previously saved walks visible. No Swift tests were run by this transcript.']
        ] }
      ]
    }
  };
  const entries = Object.entries(records).map(([id, { title }]) => ({ id, title }));
  const glyphs = {
    bubble: 'M4.1 3.8h11.8c1 0 1.8.8 1.8 1.8v6.3c0 1-.8 1.8-1.8 1.8H9.2l-4 3.1v-3.1H4.1c-1 0-1.8-.8-1.8-1.8V5.6c0-1 .8-1.8 1.8-1.8Z',
    lane: 'M3 3.5h14v13H3zM12.5 3.5v13M14.5 7h.5m-.5 3h.5m-.5 3h.5',
    check: 'm4.5 10 3.6 3.6 7.4-8', file: 'M5 2.8h6.4L15 6.4v10.8H5zM11 3v3.5h4M7.4 10h5.2m-5.2 3h5.2',
    open: 'M11 3h6v6m0-6-8 8M7 4H4v12h12v-3'
  };
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', glyphs[name]);
    svg.append(path);
    return svg;
  }
  function action(title, run, glyph, iconOnly = false) {
    const button = el('button', 'wcon-action');
    button.type = 'button';
    button.title = title;
    if (glyph) button.append(icon(glyph));
    if (iconOnly) button.setAttribute('aria-label', title);
    else button.append(document.createTextNode(title));
    button.addEventListener('click', run);
    return button;
  }
  function region(label, className) {
    const node = el('section', className);
    node.setAttribute('aria-label', label);
    node.tabIndex = 0;
    return node;
  }

  function mount(_host, { openDocument, openConversation, project, selectNavigator }) {
    const views = new Map(entries.map(({ id }) => [id, { artifact: records[id].artifacts[0].id, reviewed: new Set(), showArtifacts: true, transcriptScroll: 0 }]));
    let latest = entries[0].id;
    let navigator;
    let navigatorId;

    function renderNavigator(container, activeConversationId) {
      navigator = container;
      navigatorId = activeConversationId;
      const list = el('div', 'wcon-navigation');
      list.append(el('h2', 'wcon-nav-heading', 'Conversations'));
      for (const { id, title } of entries) {
        const view = views.get(id);
        const record = records[id];
        const row = action(title, () => openConversation(id, { reuse: true }), 'bubble');
        row.replaceChildren(icon('bubble'));
        const copy = el('span', 'wcon-nav-text');
        const reviewed = view.reviewed.size;
        copy.append(el('strong', '', title), el('span', 'wcon-muted', reviewed ? `${reviewed} of ${record.artifacts.length} reviewed` : record.status));
        row.append(copy);
        if (id === activeConversationId) row.setAttribute('aria-current', 'true');
        list.append(row);
      }
      container.replaceChildren(list);
    }

    function open() {
      openConversation(latest, { reuse: true });
      selectNavigator?.('coding');
    }

    function renderConversation(id, container) {
      const record = records[id];
      if (!record) return;
      const view = views.get(id);
      latest = id;
      const root = el('article', 'wcon');
      const bar = el('header', 'wcon-header');
      const heading = el('div', 'wcon-heading');
      const title = el('h2', '', record.title);
      heading.append(title, el('span', 'wcon-muted', `${record.date} · ${record.status}`));
      const body = el('div', 'wcon-body');
      const transcript = region('Transcript', 'wcon-transcript');
      const lane = region('Artifacts', 'wcon-lane');
      const contact = el('p', 'wcon-archive', 'Recorded conversation · No agent connected');
      const laneToggle = action('Artifacts', () => {
        view.showArtifacts = !view.showArtifacts;
        updateVisibility();
        if (view.showArtifacts) lane.focus({ preventScroll: true });
      }, 'lane');
      bar.append(heading, laneToggle);
      root.append(bar, body);
      body.append(transcript, lane);
      const thread = el('div', 'wcon-thread');
      thread.append(el('p', 'wcon-date wcon-muted', record.date), el('p', 'wcon-prompt', record.prompt));
      const reply = el('div', 'wcon-reply');
      reply.append(el('strong', 'wcon-reply-label', 'Recorded response'));
      for (const text of record.result) reply.append(el('p', '', text));
      const links = el('div', 'wcon-thread-links');
      for (const item of record.artifacts) {
        links.append(action(item.title, () => {
          view.artifact = item.id;
          view.showArtifacts = true;
          updateVisibility();
          renderLane();
          lane.focus({ preventScroll: true });
        }, 'file'));
      }
      reply.append(links);
      thread.append(reply, contact);
      transcript.append(thread);
      transcript.addEventListener('scroll', () => { view.transcriptScroll = transcript.scrollTop; }, { passive: true });

      function updateVisibility() {
        lane.hidden = !view.showArtifacts;
        body.classList.toggle('wcon-with-artifacts', view.showArtifacts);
        laneToggle.setAttribute('aria-expanded', String(view.showArtifacts));
      }

      function renderLane(focusKey) {
        const bar = el('header', 'wcon-lane-bar');
        const tally = el('span', 'wcon-muted', `${view.reviewed.size} of ${record.artifacts.length} reviewed`);
        tally.setAttribute('role', 'status');
        bar.append(el('strong', '', 'Artifacts'), tally);
        const list = el('div', 'wcon-artifact-list');
        const selected = record.artifacts.find(item => item.id === view.artifact);
        for (const item of record.artifacts) {
          const row = action(item.title, () => {
            view.artifact = item.id;
            renderLane(item.id);
          }, view.reviewed.has(item.id) ? 'check' : 'file');
          row.dataset.wconFocus = item.id;
          row.setAttribute('aria-pressed', String(item === selected));
          row.setAttribute('aria-label', `${item.title}, ${view.reviewed.has(item.id) ? 'reviewed' : 'not reviewed'}`);
          row.append(el('small', 'wcon-muted', item.kind));
          list.append(row);
        }
        const detail = el('div', 'wcon-artifact-detail');
        detail.append(el('h3', '', selected.title));
        if (selected.after) {
          const lines = project.files[selected.file].text.split('\n');
          const at = lines.findIndex(line => line.includes(selected.token));
          const patch = el('div', 'wcon-patch');
          for (const line of lines.slice(Math.max(0, at - 1), at + 1)) patch.append(el('code', '', `  ${line}`));
          patch.append(el('code', 'wcon-added', `+ ${selected.after}`));
          for (const line of lines.slice(at + 1, at + 3)) patch.append(el('code', '', `  ${line}`));
          detail.append(el('p', 'wcon-muted', 'Recorded proposal · Not applied'), patch);
        } else {
          for (const [section, explanation] of selected.sections) {
            detail.append(el('h4', '', section), el('p', '', explanation));
          }
        }
        const tools = el('div', 'wcon-artifact-tools');
        tools.append(action('Open Source', () => openDocument(selected.file, { newTab: true, symbol: selected.symbol, token: selected.token }), 'open'));
        const review = action(view.reviewed.has(selected.id) ? 'Mark Unreviewed' : 'Mark Reviewed', () => {
          if (!view.reviewed.delete(selected.id)) view.reviewed.add(selected.id);
          renderLane('review');
          if (navigator) renderNavigator(navigator, navigatorId);
        }, 'check');
        review.dataset.wconFocus = 'review';
        tools.append(review);
        detail.append(tools);
        const scroll = lane.scrollTop;
        lane.replaceChildren(bar, list, detail);
        lane.scrollTop = focusKey ? scroll : 0;
        if (focusKey) lane.querySelector(`[data-wcon-focus="${focusKey}"]`)?.focus();
      }

      updateVisibility();
      renderLane();
      container.replaceChildren(root);
      transcript.scrollTop = view.transcriptScroll;
    }

    return { entries, open, renderNavigator, renderConversation };
  }

  window.WorkspaceConversation = { mount };
})();
