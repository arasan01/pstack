(() => {
  'use strict';

  const sourceMime = 'text/x-fl-source';
  const kinds = { audio: 'Audio Clip', sampler: 'Sampler', synth: 'Instrument' };
  const iconPaths = {
    folder: 'M1.5 4h5l1.5 2h6.5v7h-13z',
    audio: 'M2 3h12v10H2z M4 8h1l1-2 1 4 2-5 1 5 1-2h1',
    pattern: 'M3 4h3v3H3z M10 4h3v3h-3z M3 9h3v3H3z M10 9h3v3h-3z',
    mixer: 'M4 2v5m0 3v4M8 2v2m0 3v7m4-12v7m0 3v2M2.5 7h3v3h-3zm4-3h3v3h-3zm4 5h3v3h-3z',
    search: 'M7 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10m3.5 8.5 4 4',
    import: 'M2 10v4h12v-4M8 2v8m-3-3 3 3 3-3',
    star: 'm8 1.8 2 4 4.4.7-3.2 3.1.8 4.4-4-2.1L4 14l.8-4.4-3.2-3.1L6 5.8z',
    play: 'M5 3.5 12.5 8 5 12.5Z',
    stop: 'M4 4h8v8H4z',
    menu: 'M4 7l4 4 4-4',
    collapse: 'm4 9 4-4 4 4m-8 4 4-4 4 4',
    close: 'm4 4 8 8m0-8-8 8',
    more: 'M3 8h.1m4.9 0h.1m4.9 0h.1',
    plus: 'M8 3v10M3 8h10',
    keyboard: 'M1 3h14v10H1z M5 3v10m6-10v10M3 3v5m5-5v5m5-5v5'
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', `lib-icon lib-icon-${name}`);
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', iconPaths[name]);
    svg.append(path);
    return svg;
  }

  function button(label, action, { className, glyph, text, id } = {}) {
    const node = element('button', className);
    node.type = 'button';
    node.setAttribute('aria-label', label);
    if (id) node.id = id;
    if (glyph) node.append(icon(glyph));
    if (text !== undefined) node.append(document.createTextNode(text));
    else node.title = label;
    node.addEventListener('click', action);
    return node;
  }

  function select(label, options, value, action) {
    const node = element('select');
    node.setAttribute('aria-label', label);
    for (const [val, name] of options) node.add(new Option(name, val));
    node.value = value;
    node.addEventListener('change', () => action(node.value));
    return node;
  }

  function menuTarget(node, open) {
    node.addEventListener('contextmenu', event => {
      event.preventDefault();
      node.focus();
      open(node);
    });
    node.addEventListener('keydown', event => {
      if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
      event.preventDefault();
      event.stopPropagation();
      open(node);
    });
  }

  function sourceDrag(node, id) {
    node.draggable = true;
    node.addEventListener('dragstart', event => {
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData(sourceMime, id);
    });
  }

  function restoreContent(root, children) {
    const focus = root.contains(document.activeElement) ? document.activeElement.id : '';
    const scrollTop = root.scrollTop;
    const scrollLeft = root.scrollLeft;
    root.replaceChildren(...children);
    root.scrollTop = scrollTop;
    root.scrollLeft = scrollLeft;
    const target = focus && document.getElementById(focus);
    if (target && root.contains(target)) target.focus({ preventScroll: true });
  }

  const durationText = seconds => Number.isFinite(seconds) && seconds > 0 ? `${seconds.toFixed(2)} s` : '';
  const descriptorText = source => [durationText(source.duration), source.bpm ? `${source.bpm} BPM` : ''].filter(Boolean).join(' · ');
  const previews = new WeakMap();

  function previewFor(app) {
    let preview = previews.get(app);
    if (preview) return preview;
    let revision = 0;
    preview = {
      stop() {
        revision++;
        app.stopPreview();
        app.status('Sample preview stopped');
      },
      async play(source, offset = 0) {
        const request = ++revision;
        app.status(`Preview: ${source.name}`);
        try {
          await app.preview(source.id, offset);
        } catch (error) {
          if (request !== revision) return;
          app.status(`Could not preview ${source.name}: ${error.message}`);
        }
      }
    };
    previews.set(app, preview);
    return preview;
  }

  function waveform(source) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    const peaks = source.peaks;
    if (peaks?.length) {
      let marks = '';
      for (let x = 0; x < 360; x += 2) {
        const start = Math.floor(x * peaks.length / 360);
        const end = Math.max(start + 1, Math.floor((x + 2) * peaks.length / 360));
        let peak = 0;
        for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(peaks[i]));
        const height = Math.max(.45, Math.min(1, peak) * 47);
        marks += `M${x + 1},${(50 - height).toFixed(1)}v${(2 * height).toFixed(1)}`;
      }
      path.setAttribute('d', marks);
    }
    svg.append(path);
    return svg;
  }

  function player(app, source, context) {
    const preview = previewFor(app);
    const frame = element('section', 'lib-player');
    frame.setAttribute('aria-label', `${context} preview player`);
    const seek = button(`Audition ${source.name} waveform`, event => {
      const rect = seek.getBoundingClientRect();
      const fraction = event.detail && event.shiftKey ? Math.max(0, Math.min(.99, (event.clientX - rect.left) / rect.width)) : 0;
      preview.play(source, fraction * (source.duration || 0));
    }, { className: 'lib-wave', id: `${context}-wave` });
    seek.title = 'Audition · Shift-click to start at pointer';
    seek.append(waveform(source));
    if (!source.peaks?.length) seek.append(element('span', 'lib-no-peaks', 'No waveform available'));
    sourceDrag(seek, source.id);
    const controls = element('div', 'lib-preview-controls');
    const play = button(`Preview ${source.name}`, () => preview.play(source), { glyph: 'play', id: `${context}-preview-play` });
    const stop = button('Stop sample preview', () => preview.stop(), { glyph: 'stop', id: `${context}-preview-stop` });
    controls.append(play, stop, element('span', 'lib-preview-meta', descriptorText(source)));
    frame.append(seek, controls);
    return frame;
  }

  function audioPicker(app, imported, capture) {
    const input = element('input');
    input.type = 'file';
    input.accept = 'audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aac,.aif,.aiff,.opus';
    input.hidden = true;
    input.addEventListener('change', async () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      const session = app.ui.projectSession;
      const target = capture?.();
      app.status(`Reading ${file.name}…`);
      try {
        const id = await app.importAudio(file);
        if (id && session === app.ui.projectSession) imported(id, target);
      } catch (error) {
        app.status(`Could not import ${file.name}: ${error.message}`);
      }
    });
    return input;
  }

  const browserTabs = [['all', 'All'], ['project', 'Current Project'], ['starred', 'Starred']];
  const libraryFolders = [
    ['loops', 'Loops', ['harbor', 'night']],
    ['voices', 'Vocals', ['speech']],
    ['drums', 'Drums', ['kick', 'clap', 'hat']],
    ['instruments', 'Instruments', ['keys']]
  ];
  const bundled = new Set(libraryFolders.flatMap(([, , ids]) => ids));
  const sourceItem = id => ({ type: 'source', id });
  const folder = (id, name, children) => ({ id, name, children });
  const actionItem = (type, id, name, glyph, action) => ({ type, id, name, glyph, action });
  const browserControls = new WeakMap();
  const rackSampler = new WeakMap();
  const openFolders = ['packs', 'loops', 'project', 'patterns', 'channels', 'imports', 'favorites'];
  const isAvailable = (app, id) => app.sources.has(id) && (bundled.has(id) || Object.hasOwn(app.project.media, id));

  window.createBrowser = (app, root) => {
    let tab = 'all';
    let sourceId = null;
    const starred = new Set();
    const expanded = new Set(openFolders);
    const collapsedSearch = new Set();
    let session = app.ui.projectSession;
    let focusRow;
    const preview = previewFor(app);
    root.classList.add('lib-browser');

    const header = element('header', 'lib-browser-cap');
    const menu = button('Browser options', () => app.commandMenu(menu, [
      { label: 'Import local audio…', action: () => picker.click() },
      { label: 'Collapse structure', action: collapse },
      { label: 'Search Browser', action: () => search.focus() }
    ]), { glyph: 'menu', id: 'library-options' });
    const collapseButton = button('Collapse structure', collapse, { glyph: 'collapse' });
    const close = button('Close Browser', () => app.toggleBrowser(), { glyph: 'close' });
    header.append(menu, collapseButton, element('b', '', 'Browser'), close);

    const tabs = element('div', 'lib-browser-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Browser locations');
    const tree = element('div', 'lib-browser-tree');
    tree.setAttribute('role', 'tabpanel');
    tree.id = 'library-tree';
    const details = element('footer', 'lib-browser-details');
    const searchBar = element('div', 'lib-browser-search');
    const search = element('input');
    search.type = 'search';
    search.id = 'library-search';
    search.placeholder = 'Search';
    search.setAttribute('aria-label', 'Search Browser');
    search.addEventListener('input', () => { collapsedSearch.clear(); renderTree(); });
    search.addEventListener('keydown', event => {
      if (event.key === 'Escape' && search.value) {
        event.stopPropagation();
        search.value = '';
        collapsedSearch.clear();
        renderTree();
      } else if (event.key === 'ArrowDown' || event.key === 'Enter') {
        event.preventDefault();
        tree.querySelector('.lib-tree-row')?.focus();
      }
    });
    const picker = audioPicker(app, id => reveal(id));
    searchBar.append(icon('search'), search, button('Import local audio…', () => picker.click(), { glyph: 'import', id: 'library-import' }), picker);
    root.replaceChildren(header, tabs, tree, details, searchBar);
    root.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        search.focus();
        search.select();
      } else if (event.key === 'F3' && search.value.trim()) {
        event.preventDefault();
        const matches = [...tree.querySelectorAll('.lib-tree-row:not(.lib-folder-row)')];
        const index = matches.indexOf(document.activeElement);
        const next = index < 0 ? (event.shiftKey ? matches.length - 1 : 0) : (index + (event.shiftKey ? matches.length - 1 : 1)) % matches.length;
        matches[next]?.focus();
      }
    });

    const tabButtons = browserTabs.map(([id, name], index) => {
      const node = button(name, () => selectTab(id), { id: `library-tab-${id}`, text: name });
      node.setAttribute('role', 'tab');
      node.setAttribute('aria-controls', tree.id);
      node.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % browserTabs.length;
        else if (event.key === 'ArrowLeft') next = (index + browserTabs.length - 1) % browserTabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = browserTabs.length - 1;
        else return;
        event.preventDefault();
        selectTab(browserTabs[next][0]);
        tabButtons[next].focus();
      });
      tabs.append(node);
      return node;
    });

    function selectTab(id) {
      if (id === tab) return;
      tab = id;
      collapsedSearch.clear();
      tree.scrollTop = 0;
      render();
    }

    function collapse() {
      expanded.clear();
      if (search.value.trim()) for (const row of tree.querySelectorAll('[data-folder-id]')) collapsedSearch.add(row.dataset.folderId);
      renderTree();
    }

    function projectTree() {
      const project = app.project;
      const findClip = clip => clip.kind === 'audio' ? project.channels.find(channel => channel.id === clip.ref)?.name
        : clip.kind === 'pattern' ? project.patterns.find(pattern => pattern.id === clip.ref)?.name
          : project.inserts.find(insert => insert.id === clip.ref)?.name;
      return folder('project', project.name, [
        folder('patterns', 'Patterns', project.patterns.map(pattern => actionItem('pattern', pattern.id, pattern.name, 'pattern', () => {
          app.selectPattern(pattern.id);
          app.open('rack');
        }))),
        folder('channels', 'Channels', project.channels.map(channel => actionItem('channel', channel.id, channel.name, channel.kind === 'audio' ? 'audio' : 'keyboard', () => {
          app.selectChannel(channel.id);
          app.open('sample');
        }))),
        folder('arrangement', 'Arrangement', project.tracks.map(track => folder(`track-${track.id}`, track.name, project.clips.filter(clip => clip.track === track.id).map(clip => {
          const name = `${findClip(clip) || 'Clip'} · Bar ${Math.floor(clip.start / 4) + 1}`;
          return actionItem('clip', clip.id, name, clip.kind === 'pattern' ? 'pattern' : 'audio', () => {
            app.selectClip(clip.id);
            app.open('playlist');
          });
        })))),
        folder('mixer', 'Mixer', project.inserts.map(insert => actionItem('insert', insert.id, `${insert.id} · ${insert.name}`, 'mixer', () => {
          app.ui.insert = insert.id;
          app.open('mixer');
        })))
      ]);
    }

    function treeData() {
      if (tab === 'project') return [projectTree()];
      if (tab === 'starred') {
        const favorites = Array.from(starred).filter(id => isAvailable(app, id)).map(sourceItem);
        return favorites.length ? [folder('favorites', 'Favorites', favorites)] : [];
      }
      const packs = libraryFolders.map(([id, name, ids]) => folder(id, name, ids.filter(id => app.sources.has(id)).map(sourceItem)));
      const imports = Object.keys(app.project.media).filter(id => app.sources.has(id)).map(sourceItem);
      return [folder('packs', 'Packs', packs), folder('imports', 'Imported Audio', imports), projectTree()];
    }

    function reveal(id) {
      tab = 'all';
      search.value = '';
      collapsedSearch.clear();
      sourceId = id;
      expanded.add('packs');
      expanded.add(libraryFolders.find(([, , ids]) => ids.includes(id))?.[0] || 'imports');
      render();
      const target = document.getElementById(`library-source-${id}`);
      target?.focus();
    }
    browserControls.set(app, { reveal });

    function toggleStar(id) {
      if (starred.has(id)) starred.delete(id);
      else starred.add(id);
      renderTree();
      if (tab === 'starred' && document.activeElement === document.body) tabButtons[2].focus();
      renderPreview();
    }

    function sourceMenu(anchor, source) {
      app.commandMenu(anchor, [
        { label: 'Preview sample', action: () => preview.play(source) },
        { label: 'Stop sample preview', action: () => preview.stop() },
        { label: 'Place as Audio Clip in Playlist', action: () => app.armSource(source.id) },
        { label: 'Open in new sampler channel', action: () => rackSampler.get(app)(source.id, 'sample') },
        { label: starred.has(source.id) ? 'Remove from Starred' : 'Add to Starred', action: () => toggleStar(source.id) }
      ]);
    }

    function renderTree() {
      const query = search.value.trim().toLowerCase();
      const rows = [];
      const lists = treeData();

      function visible(item, parentMatch) {
        const source = item.type === 'source' && app.sources.get(item.id);
        const name = source?.name || item.name;
        if (!name) return null;
        const matches = parentMatch || !query || `${name} ${source ? `${source.category || ''} ${source.bpm || ''}` : ''}`.toLowerCase().includes(query);
        if (!item.children) return matches ? { item, source, name } : null;
        const children = item.children.map(child => visible(child, matches)).filter(Boolean);
        return matches || children.length ? { item, name, children } : null;
      }

      function populate(list, items, depth) {
        for (const { item, source, name, children } of items) {
          const li = element('li');
          const isFolder = !!children;
          const open = isFolder && (query ? !collapsedSearch.has(item.id) : expanded.has(item.id));
          const key = `${isFolder ? 'folder' : item.type}-${item.id}`;
          const label = !isFolder && !source ? `${name} (${item.type} ${item.id})` : name;
          const row = button(label, () => {
            if (isFolder) {
              if (query) {
                if (open) collapsedSearch.add(item.id);
                else collapsedSearch.delete(item.id);
              } else if (open) expanded.delete(item.id);
              else expanded.add(item.id);
              renderTree();
            } else if (source) {
              sourceId = source.id;
              renderTree();
              renderPreview();
              preview.play(source);
            } else item.action();
          }, { className: `lib-tree-row ${isFolder ? 'lib-folder-row' : ''}`, id: `library-${key}` });
          row.style.setProperty('--depth', depth);
          row.title = isFolder ? name : source ? `${name} · Drag to Playlist or Channel rack` : name;
          row.tabIndex = -1;
          row.addEventListener('focus', () => {
            const previous = focusRow && document.getElementById(focusRow);
            if (previous) previous.tabIndex = -1;
            row.tabIndex = 0;
            focusRow = row.id;
          });
          row.dataset[`${isFolder ? 'folder' : item.type}Id`] = item.id;
          row.append(element('span', 'lib-tree-arrow', isFolder ? (open ? '▾' : '▸') : ''), icon(isFolder ? 'folder' : source ? 'audio' : item.glyph), element('span', 'lib-tree-name', name));
          rows.push(row);
          li.append(row);
          list.append(li);
          if (isFolder) {
            row.setAttribute('aria-expanded', String(open));
            if (open && children.length) {
              const branch = element('ul');
              populate(branch, children, depth + 1);
              li.append(branch);
            } else if (open) {
              li.append(element('span', 'lib-tree-empty', 'Empty'));
              li.lastChild.style.setProperty('--depth', depth + 1);
            }
          } else if (source) {
            row.setAttribute('aria-current', String(source.id === sourceId));
            if (starred.has(source.id)) row.append(icon('star'));
            menuTarget(row, anchor => {
              if (sourceId !== source.id) {
                sourceId = source.id;
                renderTree();
                renderPreview();
              }
              sourceMenu(document.getElementById(anchor.id), source);
            });
            sourceDrag(row, source.id);
          }
        }
      }

      const list = element('ul');
      populate(list, lists.map(item => visible(item, false)).filter(Boolean), 0);
      restoreContent(tree, rows.length ? [list] : [element('p', 'lib-tree-message', query ? 'No matches' : 'Star a sample to keep it here.')]);
      const current = rows.find(row => row.id === focusRow) || rows[0];
      if (current) current.tabIndex = 0;
    }

    tree.addEventListener('keydown', event => {
      const row = event.target.closest('.lib-tree-row');
      if (!row) return;
      let target;
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        const rows = [...tree.querySelectorAll('.lib-tree-row')];
        const index = rows.indexOf(row);
        target = event.key === 'Home' ? rows[0] : event.key === 'End' ? rows.at(-1) : rows[index + (event.key === 'ArrowUp' ? -1 : 1)];
      } else if (event.key === 'ArrowRight') {
        if (row.getAttribute('aria-expanded') === 'false') row.click();
        else target = row.parentElement.querySelector('ul .lib-tree-row');
      } else if (event.key === 'ArrowLeft') {
        if (row.getAttribute('aria-expanded') === 'true') row.click();
        else target = row.parentElement.parentElement.closest('li')?.firstElementChild;
      } else return;
      event.preventDefault();
      event.stopPropagation();
      target?.focus();
    });

    function renderPreview() {
      const source = isAvailable(app, sourceId) && app.sources.get(sourceId);
      if (!source) {
        details.replaceChildren();
        return;
      }
      const heading = element('div', 'lib-preview-heading');
      const isStarred = starred.has(source.id);
      const star = button(isStarred ? 'Remove from Starred' : 'Add to Starred', () => toggleStar(source.id), { glyph: 'star', id: 'library-star' });
      star.setAttribute('aria-pressed', String(isStarred));
      const actions = button(`Actions for ${source.name}`, () => sourceMenu(actions, source), { glyph: 'more', id: 'library-source-actions' });
      actions.setAttribute('aria-haspopup', 'menu');
      heading.append(element('b', '', source.name), star, actions);
      const shortcuts = element('div', 'lib-browser-shortcuts');
      shortcuts.append(
        button('Place as Audio Clip in Playlist', () => app.armSource(source.id), { glyph: 'audio', text: 'Audio Clip', id: 'library-place' }),
        button('Add Sampler to Channel Rack', () => rackSampler.get(app)(source.id), { glyph: 'keyboard', text: 'Sampler', id: 'library-sampler' })
      );
      restoreContent(details, [heading, player(app, source, 'browser'), shortcuts]);
    }

    function render() {
      if (session !== app.ui.projectSession) {
        session = app.ui.projectSession;
        focusRow = undefined;
        sourceId = null;
        search.value = '';
        collapsedSearch.clear();
        expanded.clear();
        for (const id of openFolders) expanded.add(id);
      }
      browserTabs.forEach(([id], index) => {
        tabButtons[index].setAttribute('aria-selected', String(id === tab));
        tabButtons[index].tabIndex = id === tab ? 0 : -1;
      });
      tree.setAttribute('aria-labelledby', `library-tab-${tab}`);
      renderTree();
      renderPreview();
    }

    return { render, focus() { search.focus(); } };
  };

  function changeChannel(app, id, key, value, label) {
    if (app.project.channels.find(channel => channel.id === id)?.[key] === value) return;
    app.edit(label, project => { project.channels.find(channel => channel.id === id)[key] = value; }, { schedule: key === 'source' });
  }

  function insertRoute(app, channel, context) {
    const destination = app.project.inserts.find(insert => insert.id === channel.insert);
    const route = select(`Mixer track for ${channel.name} (${channel.id}): ${destination?.name || 'Master'}`, app.project.inserts.map(insert => [insert.id, insert.id === 0 ? 'Master' : `Insert ${insert.id} · ${insert.name}`]), channel.insert, value => {
      const target = app.project.inserts.find(insert => insert.id === Number(value));
      changeChannel(app, channel.id, 'insert', target.id, `Route ${channel.name} to ${target.name}`);
      app.status(`${channel.name} → ${target.id ? `Insert ${target.id} · ` : ''}${target.name}`);
    });
    route.id = `${context}-route-${channel.id}`;
    route.className = 'lib-route-native';
    const field = element('span', `lib-route lib-route-${context}`);
    const caption = context === 'rack' ? (channel.insert ? String(channel.insert) : '—') : (channel.insert ? `${channel.insert} · ${destination?.name || ''}` : destination?.name || 'Master');
    const value = element('span', '', caption);
    value.setAttribute('aria-hidden', 'true');
    field.title = route.getAttribute('aria-label');
    field.append(value, icon('menu'), route);
    if (context === 'rack' && destination) menuTarget(route, anchor => app.commandMenu(anchor, [
      { label: `Open Mixer · ${destination.name}`, action: () => { app.ui.insert = destination.id; app.open('mixer'); } }
    ]));
    return field;
  }

  function muteButton(app, channel, context) {
    const toggle = button(`Mute ${channel.name} (${channel.id})`, () => changeChannel(app, channel.id, 'muted', !channel.muted, `${channel.muted ? 'Unmute' : 'Mute'} ${channel.name}`), { className: 'lib-mute', id: `${context}-mute-${channel.id}` });
    toggle.setAttribute('aria-pressed', String(channel.muted));
    toggle.title = channel.muted ? `Unmute ${channel.name}` : `Mute ${channel.name}`;
    return toggle;
  }

  const levelParams = {
    pan: { label: 'Pan', min: -1, max: 1, initial: 0, format: value => value === 0 ? 'Center' : `${Math.round(Math.abs(value) * 100)}% ${value < 0 ? 'left' : 'right'}` },
    gain: { label: 'Volume', min: 0, max: 1.25, initial: 1, format: value => value === 0 ? '−∞ dB' : `${(20 * Math.log10(value)).toFixed(1)} dB` }
  };

  function levelControl(app, channel, parameter, context) {
    const { label, min, max, initial, format } = levelParams[parameter];
    const node = element('label', 'lib-level');
    const input = element('input');
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = .01;
    input.value = channel[parameter];
    input.id = `${context}-${parameter}-${channel.id}`;
    input.setAttribute('aria-label', `${channel.name} (${channel.id}) ${label}`);
    const face = element('span', 'lib-knob');
    face.setAttribute('aria-hidden', 'true');
    const display = context === 'sample' ? element('output', 'lib-level-value') : null;
    const commit = () => changeChannel(app, channel.id, parameter, Number(input.value), `${label}: ${channel.name}`);
    function draw() {
      const value = Number(input.value);
      const formatted = format(value);
      face.style.setProperty('--angle', `${-136 + 272 * (value - min) / (max - min)}deg`);
      input.setAttribute('aria-valuetext', formatted);
      if (display) display.value = formatted;
      node.title = `${label}: ${formatted} · Drag up/down`;
    }
    let drag;
    input.addEventListener('input', draw);
    input.addEventListener('change', commit);
    input.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      input.focus();
      input.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, y: event.clientY, value: Number(input.value) };
    });
    input.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const delta = (drag.y - event.clientY) / (event.shiftKey ? 450 : 105);
      input.value = String(drag.value + delta * (max - min));
      draw();
    });
    input.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      commit();
    });
    input.addEventListener('lostpointercapture', () => {
      if (!drag) return;
      input.value = drag.value;
      drag = null;
      draw();
    });
    menuTarget(input, anchor => app.commandMenu(anchor, [{ label: `Reset ${label.toLowerCase()} to ${format(initial)}`, action: () => changeChannel(app, channel.id, parameter, initial, `Reset ${label.toLowerCase()}: ${channel.name}`) }]));
    draw();
    node.append(face, input);
    if (display) node.append(element('span', 'lib-level-label', label), display);
    return node;
  }

  function adjustSteps(app, patternId, channel, action, transform) {
    app.edit(`${action}: ${channel.name}`, project => {
      const pattern = project.patterns.find(item => item.id === patternId);
      pattern.steps[channel.id] = transform(pattern.steps[channel.id] || []);
    }, { schedule: true });
  }

  const rackFilters = [ ['all', 'All'], ['audio', 'Audio'], ['sampler', 'Samplers'], ['synth', 'Instruments'] ];
  const stepCount = 16;
  const pitchLabel = pitch => `${['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][pitch % 12]}${Math.floor(pitch / 12) - 1}`;

  window.createRack = (app, root) => {
    let filter = 'all';
    let showNotes = false;
    let session = app.ui.projectSession;
    let dots = [];
    let ruler = [];
    let activeStep = -1;
    const stepFocus = new Map();
    root.classList.add('lib-rack');

    function acceptDrop(event) {
      if (!event.dataTransfer.types.includes(sourceMime)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      root.classList.add('lib-rack-drop');
    }
    root.addEventListener('dragover', acceptDrop);
    root.addEventListener('dragleave', event => { if (!root.contains(event.relatedTarget)) root.classList.remove('lib-rack-drop'); });
    root.addEventListener('drop', event => {
      root.classList.remove('lib-rack-drop');
      const id = event.dataTransfer.getData(sourceMime);
      if (!id || !isAvailable(app, id)) return;
      event.preventDefault();
      loadSampler(id);
    });

    function loadSampler(sourceId, destination = 'rack') {
      const id = app.addSource(sourceId, 'sampler');
      if (!id) return;
      if (filter !== 'all') filter = 'sampler';
      app.selectChannel(id);
      app.open(destination, destination === 'rack' ? `#${CSS.escape(`rack-channel-${id}`)}` : undefined);
      app.status(`${app.sources.get(sourceId).name} · Sampler channel`);
    }
    rackSampler.set(app, loadSampler);

    const channelSettings = channel => { app.selectChannel(channel.id); app.open('sample'); };
    const piano = channel => { app.selectChannel(channel.id); app.open('piano'); };
    function rackMenu(anchor) {
      const entries = [...app.sources.values()].filter(source => isAvailable(app, source.id)).map(source => ({ label: `Sampler · ${source.name}`, action: () => loadSampler(source.id) }));
      app.commandMenu(anchor, entries);
    }

    function channelMenu(anchor, channel, pattern) {
      const entries = [{ label: 'Channel settings', action: () => channelSettings(channel) }];
      if (channel.kind !== 'audio') {
        entries.push({ label: 'Piano roll', action: () => piano(channel) });
        if (pattern) {
          for (const interval of [2, 4, 8]) entries.push({ label: `Fill each ${interval} steps`, action: () => adjustSteps(app, pattern.id, channel, 'Fill steps', () => Array.from({ length: stepCount / interval }, (_, index) => index * interval)) });
          entries.push({ label: 'Clear steps', disabled: !pattern.steps[channel.id]?.length, action: () => adjustSteps(app, pattern.id, channel, 'Clear steps', () => []) });
        }
      }
      app.commandMenu(anchor, entries);
    }

    function stepRow(channel, pattern) {
      const sequence = element('div', 'lib-steps');
      sequence.setAttribute('role', 'group');
      sequence.setAttribute('aria-label', `${channel.name} (${channel.id}) steps in ${pattern.name}`);
      const enabled = pattern.steps[channel.id] || [];
      for (let step = 0; step < stepCount; step++) {
        const on = enabled.includes(step);
        const pad = button(`${channel.name} (${channel.id}) · Step ${step + 1}`, () => {
          adjustSteps(app, pattern.id, channel, on ? `Disable step ${step + 1}` : `Enable step ${step + 1}`, values => on ? values.filter(value => value !== step) : [...values, step].sort((a, b) => a - b));
          if (!on && !app.transport.playing && !channel.muted) app.previewNote(channel.id, 60);
        }, { className: `lib-step${Math.floor(step / 4) % 2 ? ' lib-step-alt' : ''}`, id: `rack-step-${channel.id}-${step}` });
        pad.tabIndex = (stepFocus.get(channel.id) ?? 0) === step ? 0 : -1;
        pad.dataset.step = step;
        pad.setAttribute('aria-pressed', String(on));
        pad.addEventListener('focus', () => {
          const previous = stepFocus.get(channel.id) ?? 0;
          if (previous === step) return;
          sequence.children[previous].tabIndex = -1;
          pad.tabIndex = 0;
          stepFocus.set(channel.id, step);
        });
        sequence.append(pad);
      }
      sequence.addEventListener('keydown', event => {
        const current = Number(event.target.dataset.step);
        if (!Number.isInteger(current)) return;
        const next = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: stepCount - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        sequence.children[Math.max(0, Math.min(stepCount - 1, next))].focus();
      });
      return sequence;
    }

    function noteStrip(channel, pattern) {
      const notes = pattern?.notes[channel.id] || [];
      const steps = pattern?.steps[channel.id] || [];
      const strip = button(`Open Piano roll for ${channel.name} (${channel.id})`, () => piano(channel), { className: 'lib-note-strip', id: `rack-notes-${channel.id}` });
      let low = 59;
      let high = 63;
      let length = 16;
      for (const note of notes) {
        low = Math.min(low, note.pitch);
        high = Math.max(high, note.pitch);
        length = Math.max(length, note.step + note.length);
      }
      for (const step of steps) {
        const hit = element('span', 'lib-mini-hit');
        hit.style.left = `${step / length * 100}%`;
        strip.append(hit);
      }
      for (const note of notes) {
        const hit = element('span', 'lib-mini-note');
        hit.style.left = `${note.step / length * 100}%`;
        hit.style.width = `${note.length / length * 100}%`;
        hit.style.top = `${12 + (high - note.pitch) / (high - low) * 70}%`;
        strip.append(hit);
      }
      return strip;
    }

    function render() {
      if (session !== app.ui.projectSession) {
        session = app.ui.projectSession;
        filter = 'all';
        showNotes = false;
        stepFocus.clear();
      }
      const pattern = app.project.patterns.find(item => item.id === app.ui.pattern) || app.project.patterns[0];
      const tools = element('div', 'lib-rack-tools');
      const group = select('Channel display filter', rackFilters, filter, value => { filter = value; render(); });
      group.id = 'rack-filter';
      const add = button('Add sampler channel', () => rackMenu(add), { glyph: 'menu', id: 'rack-options' });
      const view = button('Piano roll preview mode', () => { showNotes = !showNotes; render(); }, { glyph: 'pattern', id: 'rack-note-view' });
      view.setAttribute('aria-pressed', String(showNotes));
      tools.append(add, group, element('span', 'lib-rack-pattern', pattern?.name || 'No pattern'), view);

      const bank = element('div', 'lib-rack-bank');
      const timing = element('div', 'lib-rack-row lib-rack-ruler');
      const counts = element('div', 'lib-step-timing');
      ruler = [];
      activeStep = -1;
      for (let step = 0; step < stepCount; step++) {
        const tick = element('span', '', step % 4 === 0 ? String(step / 4 + 1) : '');
        counts.append(tick);
        ruler.push(tick);
      }
      timing.append(element('span', 'lib-rack-track-label', 'FX'), counts);
      bank.append(timing);
      dots = [];
      for (const channel of app.project.channels) {
        if (filter !== 'all' && channel.kind !== filter) continue;
        const row = element('div', 'lib-rack-row');
        row.dataset.channelId = channel.id;
        row.dataset.channelKind = channel.kind;
        const name = button(`${channel.name} (${channel.id}) · ${kinds[channel.kind]} settings`, () => channelSettings(channel), { className: 'lib-channel-name', glyph: channel.kind === 'audio' ? 'audio' : 'keyboard', id: `rack-channel-${channel.id}` });
        name.append(element('span', '', channel.name));
        name.title = `${channel.name} · ${kinds[channel.kind]}`;
        menuTarget(name, anchor => channelMenu(anchor, channel, pattern));
        const activity = button(`Select ${channel.name} (${channel.id})`, () => app.selectChannel(channel.id), { className: 'lib-channel-select', id: `rack-select-${channel.id}` });
        activity.setAttribute('aria-pressed', String(app.ui.channel === channel.id));
        dots.push({ activity, id: channel.id, playing: false });
        let sequence;
        if (channel.kind === 'audio') {
          const source = app.sources.get(channel.source);
          sequence = element('div', 'lib-rack-wave');
          if (source) sequence.append(waveform(source));
          sequence.append(element('span', '', 'Audio Clip'));
        } else if (!pattern || showNotes || pattern.notes[channel.id]?.length) {
          sequence = noteStrip(channel, pattern);
        } else sequence = stepRow(channel, pattern);
        row.append(muteButton(app, channel, 'rack'), levelControl(app, channel, 'pan', 'rack'), levelControl(app, channel, 'gain', 'rack'), insertRoute(app, channel, 'rack'), name, activity, sequence);
        bank.append(row);
      }
      if (dots.length === 0) bank.append(element('p', 'lib-rack-empty', 'No channels in this group'));
      const drop = element('div', 'lib-rack-footer');
      const addSampler = button('Add Sampler to Channel Rack', () => rackMenu(addSampler), { glyph: 'plus', id: 'rack-add-sampler' });
      drop.append(addSampler, element('span', '', 'Drop a sample to add a Sampler'));
      restoreContent(root, [tools, bank, drop]);
      tick(app.transport);
    }

    function tick(transport, meters) {
      const step = Math.floor(transport.beat * 4);
      const current = transport.playing && transport.mode === 'pattern' && step < stepCount ? step : -1;
      if (current !== activeStep) {
        ruler[activeStep]?.classList.remove('is-playing');
        ruler[current]?.classList.add('is-playing');
        activeStep = current;
      }
      const channels = meters?.activeChannels;
      for (const dot of dots) {
        const playing = channels?.has(dot.id) ?? false;
        if (dot.playing === playing) continue;
        dot.playing = playing;
        dot.activity.classList.toggle('is-playing', playing);
      }
    }

    return { render, tick, focus() { (document.getElementById(`rack-channel-${app.ui.channel}`) || root.querySelector('#rack-filter'))?.focus(); } };
  };

  window.createSample = (app, root) => {
    root.classList.add('lib-sample');
    let loadingChannel;
    const picker = audioPicker(app, (id, channelId) => {
      if (!app.project.channels.some(channel => channel.id === channelId)) return;
      const source = app.sources.get(id);
      changeChannel(app, channelId, 'source', id, `Load sample: ${source.name}`);
      app.status(`Loaded ${source.name}`);
    }, () => loadingChannel);

    function render() {
      const channel = app.project.channels.find(item => item.id === app.ui.channel);
      if (!channel) {
        restoreContent(root, [element('p', 'lib-rack-empty', 'Select a channel from the Channel rack.')]);
        return;
      }
      const source = app.sources.get(channel.source);
      const info = element('div', 'lib-sample-info');
      info.dataset.channelId = channel.id;
      info.append(icon(channel.kind === 'audio' ? 'audio' : 'keyboard'), element('strong', '', channel.name), element('span', 'lib-sample-kind', kinds[channel.kind]));
      const settings = element('div', 'lib-sample-settings');
      const mute = element('div', 'lib-sample-setting');
      mute.append(muteButton(app, channel, 'sample'), element('span', 'lib-level-label', 'Mute'));
      const target = element('div', 'lib-sample-setting');
      target.append(insertRoute(app, channel, 'sample'), element('span', 'lib-level-label', 'Mixer track'));
      settings.append(mute, levelControl(app, channel, 'pan', 'sample'), levelControl(app, channel, 'gain', 'sample'), target);
      const file = element('div', 'lib-sample-file');
      const fileTitle = element('span', 'lib-sample-filename', source?.name || 'No sample loaded');
      fileTitle.title = source?.name || '';
      file.append(icon('audio'), fileTitle);
      if (channel.kind !== 'synth') file.append(button('Load sample file…', () => { loadingChannel = channel.id; picker.click(); }, { glyph: 'folder', id: 'sample-load-file' }));
      if (source) file.append(button(`Locate ${source.name} in Browser`, () => {
        if (document.getElementById('browser-dock')?.hidden) app.toggleBrowser();
        browserControls.get(app)?.reveal(source.id);
      }, { glyph: 'search', id: 'sample-locate-file' }));
      const content = [info, settings, file, picker];
      if (source) content.push(player(app, source, 'sample'));
      if (channel.kind !== 'audio') {
        const keyboard = element('div', 'lib-sample-keys');
        keyboard.setAttribute('role', 'group');
        keyboard.setAttribute('aria-label', `Audition notes on ${channel.name}`);
        for (let note = 60; note <= 72; note++) {
          const pitch = pitchLabel(note);
          keyboard.append(button(`Play ${pitch} on ${channel.name}`, () => app.previewNote(channel.id, note), { className: pitch.includes('♯') ? 'lib-key-black' : 'lib-key-white', id: `sample-key-${note}`, text: pitch.startsWith('C') && !pitch.includes('♯') ? pitch : undefined }));
        }
        content.push(keyboard);
      }
      restoreContent(root, content);
    }

    return { render, focus() { (root.querySelector('#sample-wave') || root.querySelector('button'))?.focus(); } };
  };
})();
