(() => {
  const relationGraph = {
    'saved-walks': [['store', 'loadSnapshot', 'Loads the saved snapshot'], ['walk', 'Walk', 'Saved walk model'], ['tests', 'loadsSnapshotWithoutNetwork', 'Offline snapshot test'], ['tests', 'keepsSnapshotWhenRefreshFails', 'Failed refresh test']],
    store: [['saved-walks', 'loadSavedWalks', 'Loads the snapshot from the view'], ['tests', 'keepsSnapshotWhenRefreshFails', 'Covers refresh and persistence'], ['walk', 'Walk', 'Snapshot record type']],
    walk: [['store', 'loadSnapshot', 'Decodes saved walk records'], ['saved-walks', 'walkRow', 'Displays a walk']],
    tests: [['store', 'refresh', 'Implementation under test'], ['walk', 'pierLoop', 'Test walk fixture']],
    app: [['saved-walks', 'SavedWalksView', 'Root view'], ['store', 'live', 'App store configuration']]
  };
  const snapshot = ['North Pier Loop'];
  const appearanceOptions = [['light', 'Light'], ['dark', 'Dark']];
  const paths = {
    close: 'M5 5l10 10M5 15L15 5', prev: 'M5 12l5-5 5 5', next: 'M5 8l5 5 5-5',
    play: 'm7 4 9 6-9 6z', select: 'M3 7V3h4m6 0h4v4m0 6v4h-4m-6 0H3v-4M8 8h4v4H8z',
    refresh: 'M16 8a6 6 0 1 0 .2 4M16 4v4h-4', open: 'M11 3h6v6m0-6-8 8M7 4H4v12h12v-3',
    bookmark: 'M5 3h10v14l-5-3.5L5 17z', alert: 'M10 2.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4zM10 6v5m0 2.6h.01',
    walk: 'M11 4a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5ZM6 10l1.7-3 2.8-1 2.1 3.7 2.9.5M10.5 6l-1.3 5.1 3.8 2.3v4M9.2 11.1 8 14l-3 2'
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    return svg;
  }

  function button(label, action, glyph, visible = false) {
    const control = element('button', 'wc-button');
    control.type = 'button';
    control.setAttribute('aria-label', label);
    control.title = label;
    control.dataset.focus = label;
    if (glyph) control.append(icon(glyph));
    if (!glyph || visible) control.append(document.createTextNode(label));
    control.addEventListener('click', action);
    return control;
  }

  function select(label, options, value, change, className = '') {
    const control = element('select', `wc-select ${className}`);
    control.setAttribute('aria-label', label);
    control.title = label;
    control.dataset.focus = label;
    for (const [key, name] of options) control.add(new Option(name, key));
    control.value = value;
    control.addEventListener('change', () => change(control.value));
    return control;
  }

  function sourceLocation(text, token) {
    const lines = text.split('\n');
    if (/^\w+$/.test(token)) {
      const declaration = new RegExp(`\\b(?:func|struct|actor|var|let)\\s+${token}\\b`);
      const index = lines.findIndex(line => declaration.test(line));
      if (index >= 0) return index;
    }
    return lines.findIndex(line => line.includes(token));
  }

  function offsetAtLine(text, line) {
    let offset = 0;
    for (let index = 0; index < line; index += 1) offset = text.indexOf('\n', offset) + 1;
    return offset;
  }

  function lineDiff(original, draft) {
    const before = original.split('\n');
    const after = draft.split('\n');
    let prefix = 0;
    while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++;
    let endBefore = before.length;
    let endAfter = after.length;
    while (endBefore > prefix && endAfter > prefix && before[endBefore - 1] === after[endAfter - 1]) {
      endBefore--;
      endAfter--;
    }
    const height = endBefore - prefix + 1;
    const width = endAfter - prefix + 1;
    // Bound the edit matrix when a pasted replacement dwarfs the fixtures.
    const lengths = height * width <= 1_000_000 ? new Uint32Array(height * width) : null;
    if (lengths) {
      for (let row = height - 2; row >= 0; row--) {
        for (let column = width - 2; column >= 0; column--) {
          const index = row * width + column;
          lengths[index] = before[row + prefix] === after[column + prefix]
            ? lengths[index + width + 1] + 1
            : Math.max(lengths[index + width], lengths[index + 1]);
        }
      }
    }
    const rows = [];
    let oldLine = 0;
    let newLine = 0;
    const equal = () => rows.push({ type: 'equal', old: oldLine++, current: newLine++, text: before[oldLine - 1] });
    while (oldLine < prefix) equal();
    while (oldLine < endBefore || newLine < endAfter) {
      if (oldLine < endBefore && newLine < endAfter && before[oldLine] === after[newLine]) {
        equal();
        continue;
      }
      const index = (oldLine - prefix) * width + newLine - prefix;
      if (oldLine < endBefore && (newLine === endAfter || !lengths || lengths[index + width] >= lengths[index + 1])) {
        rows.push({ type: 'remove', old: oldLine, text: before[oldLine++] });
      } else {
        rows.push({ type: 'add', current: newLine, text: after[newLine++] });
      }
    }
    while (oldLine < before.length) equal();
    return rows;
  }

  function mount(host, { openDocument, getActiveDocument, getDocument, getDocumentText, onModeChange }) {
    let mode = 'editor';
    let revision = null;
    let rendered;
    const canvas = { scenario: 'saved', appearance: 'light', device: 'iphone', mode: 'live', feedback: '' };
    const relations = new Map();
    const review = { layout: 'inline', change: 0 };
    host.classList.add('wc');
    host.hidden = true;

    function close() {
      setMode('editor');
    }

    function header(title, ...controls) {
      host.setAttribute('aria-label', title);
      const top = element('header', 'wc-bar');
      top.append(element('strong', 'wc-title', title), ...controls, button(`Hide ${title}`, close, 'close'));
      return top;
    }

    function empty(title, message) {
      const view = element('div', 'wc-empty');
      view.append(element('strong', '', title), element('p', '', message));
      return view;
    }

    function scroller(label, classes = '') {
      const view = element('div', `wc-scroll ${classes}`);
      view.tabIndex = 0;
      view.setAttribute('role', 'region');
      view.setAttribute('aria-label', label);
      view.dataset.focus = label;
      return view;
    }

    function jump(file, line, text, newTab = false) {
      if (line < 0) {
        openDocument(file.id, { newTab });
        return;
      }
      const start = offsetAtLine(text, line);
      const end = text.indexOf('\n', start);
      openDocument(file.id, { newTab, start, end: end < 0 ? text.length : end });
    }

    function renderCanvas(file, draft) {
      const top = header('Canvas');
      const presets = [...draft.matchAll(/#Preview\("([^"\n]+)"\)\s*\{\s*SavedWalksView\(store:\s*\.preview\(with:\s*\[([^\]\n]*)\]/g)]
        .map(([, title, walks]) => [walks.trim() ? 'saved' : 'empty', title]);
      if (file?.id !== 'saved-walks' || !/\bstruct\s+SavedWalksView\s*:\s*View\b/.test(draft) || !presets.length) {
        const message = empty('No preview in this file', 'Open the SwiftUI view that has a local preview.');
        if (file?.id !== 'saved-walks') {
          message.append(button('Open SavedWalksView.swift', () => openDocument('saved-walks', { newTab: true }), 'open', true));
        } else {
          message.lastChild.textContent = 'The working copy has no supported SavedWalksView preview.';
        }
        host.append(top, message);
        return;
      }

      const choose = (key, value) => {
        canvas[key] = value;
        if (key === 'scenario') canvas.feedback = '';
        refresh(true);
      };
      presets.push(['unreadable', 'Unreadable snapshot']);
      if (!presets.some(([id]) => canvas.scenario === id)) canvas.scenario = presets[0][0];
      const scenario = select('Preview scenario', presets, canvas.scenario, value => choose('scenario', value));
      top.insertBefore(scenario, top.lastChild);
      const stage = scroller('SwiftUI preview', 'wc-stage');
      const device = element('div', 'wc-device');
      device.dataset.appearance = canvas.appearance;
      device.dataset.device = canvas.device;
      const screen = element('div', 'wc-screen');
      const status = element('div', 'wc-device-status');
      status.setAttribute('aria-hidden', 'true');
      status.append(element('span', '', '9:41'), element('i', 'wc-camera'), element('span', 'wc-battery'));
      screen.append(status);
      const title = draft.match(/\.navigationTitle\("([^"\n]*)"\)/)?.[1] ?? 'Saved Walks';
      function previewText(text, reference, className) {
        if (canvas.mode === 'live') return element('div', className, text);
        const line = sourceLocation(draft, reference);
        if (line < 0) return element('div', className, text);
        const pick = button(text, () => jump(file, line, draft));
        pick.classList.add(className, 'wc-preview-pick');
        pick.setAttribute('aria-label', `Reveal source for ${text}`);
        return pick;
      }
      screen.append(previewText(title, '.navigationTitle', 'wc-app-title'));
      if (canvas.scenario === 'saved') {
        const walks = element('div', 'wc-walks');
        for (const name of snapshot) {
          const row = previewText(name, 'Label(walk.name', 'wc-walk');
          row.prepend(icon('walk'));
          walks.append(row);
        }
        screen.append(walks);
      } else {
        const saved = canvas.scenario === 'empty';
        const state = element('div', 'wc-app-empty');
        const err = draft.match(/loadError\s*=\s*"([^"\n]*)"/)?.[1] ?? 'Your saved walks couldn’t be opened.';
        state.append(icon(saved ? 'bookmark' : 'alert'), previewText(saved ? 'No Saved Walks' : 'Can’t Load Saved Walks', saved ? 'No Saved Walks' : 'Can’t Load Saved Walks', 'wc-app-empty-title'), element('p', '', saved ? 'Save a walk to find it here offline.' : err));
        screen.append(state);
      }
      device.append(screen);
      stage.append(device);
      const tools = element('footer', 'wc-bar wc-canvas-tools');
      const live = button('Live', () => choose('mode', 'live'), 'play');
      const selectable = button('Selectable', () => choose('mode', 'selectable'), 'select');
      live.setAttribute('aria-pressed', String(canvas.mode === 'live'));
      selectable.setAttribute('aria-pressed', String(canvas.mode === 'selectable'));
      const feedback = element('div', 'wc-preview-status', canvas.feedback || 'Local preview · No network');
      feedback.setAttribute('role', 'status');
      const reload = button('Refresh preview offline', () => {
        canvas.feedback = canvas.scenario === 'saved' ? 'Refresh failed. Saved walks are still available.' : 'Refresh failed. No connection.';
        feedback.textContent = canvas.feedback;
      }, 'refresh');
      tools.append(live, selectable, reload, select('Preview appearance', appearanceOptions, canvas.appearance, value => choose('appearance', value)), select('Preview device', [['iphone', 'iPhone'], ['compact', 'Compact']], canvas.device, value => choose('device', value)));
      host.append(top, stage, feedback, tools);
    }

    function renderAssistant(file, text) {
      const presets = relationGraph[file?.id];
      if (!presets) {
        host.append(header('Assistant'), empty('No related files', 'This file has no related editor in Harbor.'));
        return;
      }
      const index = relations.get(file.id) ?? 0;
      const [id, symbol, reason] = presets[index];
      const related = getDocument(id);
      const current = sourceLocation(text, symbol);
      const choose = select('Related content', presets.map(([target, name], number) => [String(number), `${getDocument(target).name} › ${name}`]), String(index), value => {
        relations.set(file.id, Number(value));
        refresh(true);
      });
      const bar = header('Assistant', button('Open related file in New Tab', () => jump(related, current, text, true), 'open'));
      const summary = element('div', 'wc-assistant-head');
      const label = element('span', 'wc-note', reason);
      summary.append(choose, label);
      const content = scroller(related.name, 'wc-listing');
      const fragment = document.createDocumentFragment();
      text.split('\n').forEach((line, number) => {
        const row = element('div', 'wc-code-row');
        const code = element('code', '', line || ' ');
        if (number === current) row.classList.add('wc-current');
        row.append(element('span', 'wc-index', number + 1), code);
        fragment.append(row);
      });
      content.append(fragment);
      const footer = element('footer', 'wc-bar wc-assistant-foot');
      footer.append(element('span', 'wc-note', current >= 0 ? `Line ${current + 1}` : 'Symbol not found'), button(current >= 0 ? 'Open at Line' : 'Open File', () => jump(related, current, text)));
      host.append(bar, summary, content, footer);
      if (current >= 0) content.scrollTop = Math.max(0, content.children[current].offsetTop - content.offsetTop - 38);
    }

    function renderComparison(file, draft, commit) {
      if (!file || !['swift', 'file', 'config'].includes(file.kind)) {
        host.append(header('Comparison'), empty('No source to compare', 'Open an editable project file to review its changes.'));
        return;
      }
      const rows = lineDiff(commit?.before ?? file.text, draft);
      const groups = [];
      let additions = 0;
      let removals = 0;
      rows.forEach((row, index) => {
        if (row.type === 'equal') return;
        if (!index || rows[index - 1].type === 'equal') groups.push(index);
        if (row.type === 'add') additions++;
        else removals++;
      });
      review.change = Math.min(review.change, Math.max(0, groups.length - 1));
      const bar = header('Comparison', select('Comparison layout', [['inline', 'Inline'], ['side', 'Side by Side']], review.layout, value => {
        review.layout = value;
        refresh(true);
      }));
      const versions = element('div', 'wc-versions');
      versions.append(element('span', '', commit?.beforeLabel ?? 'Original'), element('span', '', commit?.afterLabel ?? 'Working Copy'));
      const content = scroller('Compared source', 'wc-listing wc-diff');
      content.dataset.layout = review.layout;
      const rowNodes = [];
      const status = element('span', 'wc-note');
      status.setAttribute('role', 'status');
      const summary = element('p', 'wc-sr', `${additions} lines added, ${removals} lines removed`);
      const footer = element('footer', 'wc-bar wc-review-foot');
      const previous = button('Previous Change', () => move(-1), 'prev');
      const next = button('Next Change', () => move(1), 'next');
      const reveal = button(commit ? 'Open Source at Change' : 'Open Working Copy at Change', () => {
        const start = groups[review.change];
        let target = start;
        while (target < rows.length && rows[target].current === undefined) target++;
        const line = rows[target]?.current ?? draft.split('\n').length - 1;
        if (!commit) { jump(file, line, draft); return; }
        const live = getDocumentText(file.id);
        const targetText = draft.split('\n')[line].trim();
        let match = -1;
        live.split('\n').forEach((text, index) => {
          if (text.trim() === targetText && (match === -1 || Math.abs(index - line) < Math.abs(match - line))) match = index;
        });
        if (match >= 0) jump(file, match, live);
        else openDocument(file.id, { symbol: commit.symbol, token: commit.token });
      }, 'open');
      function move(delta) {
        rowNodes[groups[review.change]].classList.remove('wc-diff-active');
        review.change = (review.change + delta + groups.length) % groups.length;
        showChange();
      }
      function showChange() {
        const node = rowNodes[groups[review.change]];
        node.classList.add('wc-diff-active');
        content.scrollTop = Math.max(0, node.offsetTop - content.offsetTop - 36);
        status.textContent = `Change ${review.change + 1} of ${groups.length}`;
      }
      if (groups.length) {
        const addRow = (left, right, indexes) => {
          const row = element('div', `wc-diff-row${left.type === 'equal' ? ' wc-unchanged' : ''}`);
          if (review.layout === 'inline') {
            const sign = left.type === 'add' ? '+' : left.type === 'remove' ? '−' : '';
            row.classList.add(`wc-${left.type}`);
            row.append(element('span', 'wc-index', left.old === undefined ? '' : left.old + 1), element('span', 'wc-index', left.current === undefined ? '' : left.current + 1), element('span', 'wc-sign', sign), element('code', '', left.text || ' '));
          } else {
            for (const [entry, key] of [[left, 'old'], [right, 'current']]) {
              const cell = element('div', `wc-diff-cell wc-${entry.type}`);
              cell.append(element('span', 'wc-index', entry[key] === undefined ? '' : entry[key] + 1), element('span', 'wc-sign', entry.type === 'add' ? '+' : entry.type === 'remove' ? '−' : ''), element('code', '', entry.text || ' '));
              row.append(cell);
            }
          }
          indexes.forEach(index => { rowNodes[index] = row; });
          content.append(row);
        };
        for (let index = 0; index < rows.length;) {
          if (review.layout === 'inline' || rows[index].type === 'equal') {
            addRow(rows[index], rows[index], [index]);
            index++;
            continue;
          }
          const added = [];
          const removed = [];
          while (index < rows.length && rows[index].type !== 'equal') {
            (rows[index].type === 'add' ? added : removed).push(index++);
          }
          const blank = { type: 'blank', text: '' };
          for (let row = 0; row < Math.max(added.length, removed.length); row++) {
            addRow(rows[removed[row]] ?? blank, rows[added[row]] ?? blank, [removed[row], added[row]].filter(value => value !== undefined));
          }
        }
        footer.append(element('span', 'wc-note wc-counts', `+${additions}  −${removals}`), status, previous, next, reveal);
        host.append(bar, versions, summary, content, footer);
        showChange();
      } else {
        const message = commit ? `${file.name} did not change in this revision.` : `${file.name} matches the original. Edit the working copy to compare.`;
        host.append(bar, versions, empty('No changes', message));
      }
    }

    const renderers = { canvas: renderCanvas, assistant: renderAssistant, comparison: renderComparison };
    function refresh(force = false) {
      if (mode === 'editor') return;
      const file = getActiveDocument()?.file;
      const related = mode === 'assistant' && relationGraph[file?.id]?.[relations.get(file.id) ?? 0];
      const commit = mode === 'comparison' && revision?.file === file?.id ? revision : null;
      const draft = commit?.after ?? (related ? getDocumentText(related[0]) : file ? getDocumentText(file.id) : '');
      const sameView = rendered?.mode === mode && rendered?.id === file?.id && rendered?.commit === commit;
      if (!force && sameView && rendered?.draft === draft) return;
      if (mode === 'comparison' && !sameView) review.change = 0;
      const key = host.contains(document.activeElement) ? document.activeElement.dataset.focus : undefined;
      const oldScroll = sameView && mode === 'canvas' ? host.querySelector('.wc-scroll') : null;
      const scrollTop = oldScroll?.scrollTop ?? 0;
      host.replaceChildren();
      rendered = { mode, id: file?.id, draft, commit };
      renderers[mode](file, draft, commit);
      const newScroll = oldScroll && host.querySelector('.wc-scroll');
      if (newScroll) newScroll.scrollTop = scrollTop;
      if (key) Array.from(host.querySelectorAll('[data-focus]')).find(node => node.dataset.focus === key)?.focus({ preventScroll: true });
    }

    function setMode(value, nextRevision = null) {
      if (value === mode && nextRevision === revision) return;
      revision = nextRevision;
      mode = value;
      host.hidden = mode === 'editor';
      host.dataset.mode = mode;
      if (host.hidden) {
        rendered = undefined;
        host.replaceChildren();
      } else {
        refresh();
      }
      onModeChange?.(mode);
    }

    return { setMode, refresh, get mode() { return mode; } };
  }

  window.WorkspaceCompanions = { mount };
})();
