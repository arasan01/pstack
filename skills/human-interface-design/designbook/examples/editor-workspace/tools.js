(() => {
  'use strict';

  const workspace = window.editorWorkspace;
  const workbench = document.querySelector('#workbench');
  const commandBar = workbench.querySelector('.command-bar');
  const svgNS = 'http://www.w3.org/2000/svg';
  const icons = {
    extensions: 'M3 7h5v5H3zm0 5h5v5H3zm5 0h5v5H8zm3-8 4-2 3 4-4 3z',
    settings: 'M8 3h4l.5 2 1.6.9 2-.6 2 3.4-1.5 1.5v1.7l1.5 1.5-2 3.4-2-.6-1.6.9-.5 2H8l-.5-2-1.6-.9-2 .6-2-3.4 1.5-1.5v-1.7L1.9 8.7l2-3.4 2 .6L7.5 5zM13 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    primary: 'M2.5 3.5h15v13h-15zM7 3.5v13',
    secondary: 'M2.5 3.5h15v13h-15zM13 3.5v13',
    panel: 'M2.5 3.5h15v13h-15zM2.5 12h15',
    centered: 'M2.5 3.5h15v13h-15zM6.5 3.5v13m7-13v13',
    layout: 'M3 3.5h7v13H3zM13 3.5h4v5h-4zm0 8h4v5h-4z',
    filter: 'M3 4h14l-5.5 6v5l-3 1v-6z',
    close: 'm5 5 10 10M15 5 5 15',
    bell: 'M3 14h14l-2-3V8a5 5 0 0 0-10 0v3zm5 2a2 2 0 0 0 4 0',
    clear: 'M3 5h14M3 9h11m-11 4h7m2-1 5 5m0-5-5 5',
    info: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-7 0v4m0-8h.01',
    reset: 'M4 8V3m0 5h5M4 8a6 6 0 1 1 .8 7.5',
    route: 'M5 5.5h3a3 3 0 0 1 3 3v3a3 3 0 0 0 3 3h1m-10-7A2 2 0 1 0 5 3.5a2 2 0 0 0 0 4Zm12 7a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z',
    harbor: 'M2.5 15.5h15M6 13l2-7h4l2 7M8 6V4h4v2M2.5 6l2 1.2m13-1.2-2 1.2M2.5 18c1.5-1 2.5-1 4 0 1.5-1 2.5-1 4 0 1.5-1 2.5-1 4 0 1.5-1 2.5-1 3 0',
  };
  const filledRegions = {
    primary: 'M3 4h4v12H3z',
    secondary: 'M13 4h4v12h-4z',
    panel: 'M3 12h14v4H3z',
  };

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function icon(name) {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', icons[name]);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.35');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-linecap', 'round');
    svg.append(path);
    if (filledRegions[name]) {
      const fill = document.createElementNS(svgNS, 'path');
      fill.setAttribute('class', 'ew-region-fill');
      fill.setAttribute('d', filledRegions[name]);
      fill.setAttribute('fill', 'currentColor');
      fill.setAttribute('stroke', 'none');
      svg.append(fill);
    }
    return svg;
  }

  function button(text, className, run) {
    const control = node('button', className, text);
    control.type = 'button';
    control.addEventListener('click', run);
    return control;
  }

  function iconButton(name, label, className, run) {
    const control = button(null, className, run);
    control.title = label;
    control.setAttribute('aria-label', label);
    control.append(icon(name));
    return control;
  }

  function addCommand(id, label, run, when) {
    workspace.registerCommand({ id, label, run, when });
  }

  function searchBox(label, placeholder = label) {
    const input = node('input');
    input.type = 'search';
    input.setAttribute('aria-label', label);
    input.placeholder = placeholder;
    input.autocomplete = 'off';
    input.spellcheck = false;
    return input;
  }

  function popover(anchor, className) {
    const surface = node('div', className);
    surface.popover = 'auto';
    anchor.setAttribute('aria-expanded', 'false');
    surface.addEventListener('toggle', () => {
      anchor.setAttribute('aria-expanded', String(surface.matches(':popover-open')));
    });
    return surface;
  }

  function placeMenu(menu, anchor) {
    const rect = anchor.getBoundingClientRect();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    menu.style.left = `${Math.max(5, Math.min(rect.right - width, innerWidth - width - 5))}px`;
    menu.style.top = `${rect.bottom + height < innerHeight - 5 ? rect.bottom : Math.max(5, rect.top - height)}px`;
  }

  const extensions = [
    {
      id: 'wayline.route-symbols', name: 'Route Symbols', version: '1.2.0', publisher: 'Wayline Tools',
      category: 'Visualization', icon: 'route', ink: '#65c2d4', enabled: true,
      description: 'Browse exported functions and declarations in Wayline.',
      details: 'Open the Route Symbols view to see exports grouped by source file. Select a symbol to jump to its declaration, or type a filename or symbol to narrow the list. The index reads the current workspace buffers.',
      command: 'Route Symbols: Open Symbol Index',
      notes: '1.2.0 · Search matches symbol names and source paths.',
      run: openSymbolIndex,
    },
    {
      id: 'wayline.harbor-contrast', name: 'Harbor Contrast', version: '1.0.0', publisher: 'Wayline Tools',
      category: 'Themes', icon: 'harbor', ink: '#e5b781', enabled: false,
      description: 'Increase contrast in the editor and workbench edges.',
      details: 'Strengthens dividers and marks the active editor group with an amber edge in light and dark modes. Disable Harbor Contrast to restore the standard colors without changing your files or editor settings.',
      command: 'Harbor Contrast: Toggle Contrast',
      notes: '1.0.0 · Includes the Harbor Contrast workbench appearance.',
      run: () => setContrast(!workbench.classList.contains('ew-harbor-contrast')),
    },
  ];
  const extensionEvents = new EventTarget();
  const extensionDetailUpdates = new Map();

  function setContrast(enabled) {
    workbench.classList.toggle('ew-harbor-contrast', enabled);
  }

  function setExtension(extension, enabled) {
    extension.enabled = enabled;
    if (extension.id === 'wayline.harbor-contrast') setContrast(enabled);
    extensionEvents.dispatchEvent(new Event('change'));
    notify(`${extension.name} ${enabled ? 'enabled' : 'disabled'}.`, 'Extensions');
  }

  function extensionArt(extension) {
    const artwork = node('span', 'ew-extension-icon');
    artwork.style.setProperty('--extension-ink', extension.ink);
    artwork.append(icon(extension.icon));
    return artwork;
  }

  function matchExtension(extension, query) {
    const text = `${extension.name} ${extension.publisher} ${extension.description} ${extension.category} ${extension.id}`.toLowerCase();
    return query.trim().toLowerCase().split(/\s+/).every(term => {
      if (term === '@installed') return true;
      if (term === '@enabled') return extension.enabled;
      if (term === '@disabled') return !extension.enabled;
      if (term.startsWith('@id:')) return extension.id === term.slice(4);
      if (term.startsWith('@category:')) return extension.category.toLowerCase() === term.slice(10);
      return text.includes(term);
    });
  }

  let catalogQuery = '';
  let selectCatalogQuery;
  let selectedExtension;

  function mountExtensions(host) {
    const catalog = node('section', 'ew-tools ew-catalog');
    catalog.setAttribute('aria-label', 'Local extensions');
    const bar = node('div', 'ew-catalog-bar');
    const search = searchBox('Search Local Extensions');
    search.value = catalogQuery;
    const filter = iconButton('filter', 'Filter Extensions', null, () => {
      menu.togglePopover();
      if (menu.matches(':popover-open')) {
        placeMenu(menu, filter);
        menu.querySelector('button').focus();
      }
    });
    const menu = popover(filter, 'ew-menu');
    const note = node('p', 'ew-note', 'Bundled with Wayline. Marketplace is not connected.');
    const results = node('div', 'ew-catalog-results');
    const groupStates = new Map();
    menu.append(...[
      ['Show Installed Extensions', '@installed'], ['Show Enabled Extensions', '@enabled'],
      ['Show Disabled Extensions', '@disabled'], ['Clear Search', ''],
    ].map(([label, query]) => button(label, null, () => {
      menu.hidePopover();
      selectCatalogQuery(query);
    })));

    function render() {
      const query = search.value.trim();
      const matches = extensions.filter(extension => matchExtension(extension, query));
      const groups = query ? [['Search Results', matches]] : [
        ['Enabled', matches.filter(extension => extension.enabled)],
        ['Disabled', matches.filter(extension => !extension.enabled)],
      ];
      results.replaceChildren();
      for (const [label, items] of groups) {
        if (!items.length) continue;
        const group = node('details', 'ew-catalog-group');
        group.open = groupStates.get(label) ?? true;
        const heading = node('summary', null, label);
        heading.append(node('span', 'ew-count', items.length));
        group.addEventListener('toggle', () => groupStates.set(label, group.open));
        group.append(heading, ...items.map(extension => extensionRow(extension, search)));
        results.append(group);
      }
      if (!matches.length) results.append(node('p', 'ew-note', 'No local extensions match this search.'));
    }

    selectCatalogQuery = query => {
      if (query != null) {
        catalogQuery = query;
        search.value = query;
        render();
      }
      requestAnimationFrame(() => search.focus());
    };
    search.addEventListener('input', () => {
      catalogQuery = search.value;
      render();
    });
    search.addEventListener('keydown', event => {
      if (event.isComposing || (event.key !== 'ArrowDown' && event.key !== 'Enter')) return;
      const row = results.querySelector('details[open] .ew-extension-select');
      if (!row) return;
      event.preventDefault();
      if (event.key === 'Enter') row.click();
      else row.focus();
    });
    extensionEvents.addEventListener('change', render);
    bar.append(search, filter, menu);
    catalog.append(bar, note, results);
    host.replaceChildren(catalog);
    render();
  }

  function extensionRow(extension, search) {
    const row = node('div', 'ew-extension-row');
    row.toggleAttribute('data-selected', selectedExtension === extension.id);
    row.toggleAttribute('data-disabled', !extension.enabled);
    const select = button(null, 'ew-extension-select', () => {
      selectedExtension = extension.id;
      row.parentElement.parentElement.querySelector('[data-selected]')?.removeAttribute('data-selected');
      row.setAttribute('data-selected', '');
      openExtension(extension);
    });
    select.title = `${extension.name} — ${extension.description}`;
    const copy = node('span', 'ew-extension-copy');
    copy.append(node('strong', null, extension.name), node('span', 'ew-extension-description', extension.description),
      node('small', null, extension.enabled ? extension.publisher : `${extension.publisher} · Disabled`));
    select.append(extensionArt(extension), copy);
    const manage = iconButton('settings', `Manage ${extension.name}`, 'ew-gear', () => {
      menu.togglePopover();
      if (menu.matches(':popover-open')) {
        placeMenu(menu, manage);
        action.focus();
      }
    });
    const menu = popover(manage, 'ew-menu');
    const action = button(extension.enabled ? 'Disable' : 'Enable', null, () => {
      menu.hidePopover();
      setExtension(extension, !extension.enabled);
      search.focus();
    });
    menu.append(action);
    row.append(select, manage, menu);
    return row;
  }

  function openExtension(extension) {
    workspace.openAux({ id: extension.id, label: `Extension: ${extension.name}`, mount(host) {
      const detail = node('section', 'ew-tools ew-detail');
      const header = node('header', 'ew-detail-header');
      const identity = node('div');
      const title = node('h2', null, extension.name);
      title.append(node('small', 'ew-detail-version', `v${extension.version}`));
      const label = node('p', null, `${extension.publisher} · ${extension.id}`);
      const actions = node('div', 'ew-detail-actions');
      const toggle = button(null, 'ew-action', () => setExtension(extension, !extension.enabled));
      const status = node('span', 'ew-note');
      status.setAttribute('role', 'status');
      const run = button(extension.id === 'wayline.route-symbols' ? 'Open Symbol Index' : 'Toggle Contrast',
        'ew-action ew-action-secondary', extension.run);
      function update() {
        toggle.textContent = extension.enabled ? 'Disable' : 'Enable';
        status.textContent = extension.enabled ? 'Enabled' : 'Disabled';
        run.hidden = !extension.enabled;
      }
      const group = host.closest('.group').getAttribute('aria-label');
      extensionDetailUpdates.set(`${group}:${extension.id}`, update);
      actions.append(toggle, run, status);
      identity.append(title, label, node('p', null, extension.description), actions);
      header.append(extensionArt(extension), identity);
      const tabs = node('div', 'ew-detail-tabs');
      tabs.setAttribute('role', 'tablist');
      tabs.setAttribute('aria-label', 'Extension information');
      const body = node('div', 'ew-detail-body');
      const page = node('section');
      page.id = `${group.replaceAll(' ', '-')}-${extension.id}-page`;
      page.setAttribute('role', 'tabpanel');
      page.tabIndex = 0;
      const metadata = node('aside');
      const attributes = node('dl');
      attributes.append(node('dt', null, 'Category'), node('dd', null, extension.category),
        node('dt', null, 'Source'), node('dd', null, 'Bundled local extension'));
      metadata.append(attributes);
      const pages = [
        ['Details', extension.name, extension.details],
        ['Feature Contributions', 'Commands', extension.command],
        ['Changelog', 'Release notes', extension.notes],
      ];
      function showPage(index) {
        for (const [i, item] of [...tabs.children].entries()) {
          item.setAttribute('aria-selected', String(i === index));
          item.tabIndex = i === index ? 0 : -1;
        }
        page.setAttribute('aria-labelledby', tabs.children[index].id);
        page.replaceChildren(node('h3', null, pages[index][1]), node('p', null, pages[index][2]));
      }
      for (const [index, [name]] of pages.entries()) {
        const tab = button(name, null, () => showPage(index));
        tab.id = `${page.id}-tab-${index}`;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', page.id);
        tab.addEventListener('keydown', event => {
          const next = { ArrowLeft: (index + pages.length - 1) % pages.length,
            ArrowRight: (index + 1) % pages.length, Home: 0, End: pages.length - 1 }[event.key];
          if (next == null) return;
          event.preventDefault();
          showPage(next);
          tabs.children[next].focus();
        });
        tabs.append(tab);
      }
      showPage(0);
      update();
      body.append(page, metadata);
      detail.append(header, tabs, body);
      host.replaceChildren(detail);
    } });
  }

  const symbolIndexes = new Map();
  const exportDeclaration = /^\s*export\s+(?:default\s+)?(?:async\s+)?(function|class|const|let|var)\s+([$\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*)/u;

  function openSymbolIndex() {
    if (!extensions[0].enabled) return;
    workspace.openAux({ id: 'wayline.symbol-index', label: 'Route Symbols', mount(host) {
      const view = node('section', 'ew-tools ew-symbols');
      const search = searchBox('Filter Symbols');
      const results = node('div');
      function render() {
        const enabled = extensions[0].enabled;
        search.disabled = !enabled;
        results.replaceChildren();
        if (!enabled) {
          results.append(node('p', null, 'Route Symbols is disabled.'),
            button('Open Extension', 'ew-action ew-action-secondary', () => openExtension(extensions[0])));
          return;
        }
        const query = search.value.trim().toLowerCase();
        for (const path of workspace.files()) {
          if (!path.endsWith('.js')) continue;
          const text = workspace.readFile(path);
          const group = node('details', 'ew-symbols-group');
          group.open = true;
          const heading = node('summary', null, path);
          group.append(heading);
          for (const [index, line] of text.split('\n').entries()) {
            const match = line.match(exportDeclaration);
            if (!match || !`${path} ${match[2]}`.toLowerCase().includes(query)) continue;
            const column = match[0].length - match[2].length + 1;
            const jump = button(null, null, () => workspace.jump(path, index + 1, column));
            jump.append(node('code', null, `${match[1]} ${match[2]}`), node('small', null, `Ln ${index + 1}`));
            group.append(jump);
          }
          if (group.childElementCount > 1) results.append(group);
        }
        if (!results.childElementCount) results.append(node('p', null, 'No exported symbols match.'));
      }
      symbolIndexes.set(host.closest('.group').getAttribute('aria-label'), render);
      search.addEventListener('input', render);
      view.append(node('h2', null, 'Route Symbols'), search, results);
      host.replaceChildren(view);
      render();
    } });
  }

  const settings = [
    { key: 'fontSize', id: 'editor.fontSize', name: 'Editor: Font Size', group: 'Text Editor', initial: 14,
      description: 'Controls the editor font size in pixels.' },
    { key: 'wordWrap', id: 'editor.wordWrap', name: 'Editor: Word Wrap', group: 'Text Editor', initial: 'off',
      description: 'Wrap long lines at the viewport width.', options: ['off', 'on'] },
    { key: 'enablePreview', id: 'workbench.editor.enablePreview', name: 'Workbench › Editor: Enable Preview', group: 'Workbench', initial: true,
      description: 'Open files in a reusable preview tab. Double-click a preview tab to keep it open.' },
  ];
  let settingsSearch;
  let settingsRefresh;
  let settingsQuery = '';
  let settingsGroup = 'Commonly Used';

  function settingsTerms(query) { return query.toLowerCase().trim().split(/\s+/); }

  function matchSetting(setting, terms, current) {
    const text = `${setting.name} ${setting.id} ${setting.description}`.toLowerCase();
    const compact = text.replaceAll(' ', '');
    return terms.every(term => {
      if (term === '@modified') return current[setting.key] !== setting.initial;
      if (term.startsWith('@id:')) return setting.id.toLowerCase() === term.slice(4);
      return text.includes(term) || compact.includes(term);
    });
  }

  function mountSettings(host) {
    const view = node('section', 'ew-tools ew-settings');
    view.setAttribute('aria-label', 'Settings');
    const searchBar = node('div', 'ew-settings-search');
    const search = searchBox('Search Settings');
    settingsSearch = search;
    search.value = settingsQuery;
    const matchesLabel = node('output');
    const filter = iconButton('filter', 'Filter Settings', null, () => {
      filterMenu.togglePopover();
      if (filterMenu.matches(':popover-open')) {
        placeMenu(filterMenu, filter);
        filterMenu.querySelector('button').focus();
      }
    });
    const filterMenu = popover(filter, 'ew-menu');
    for (const [label, query] of [['Show Modified Settings', '@modified'], ['Clear Search', '']]) {
      filterMenu.append(button(label, null, () => {
        filterMenu.hidePopover();
        search.value = query;
        settingsQuery = query;
        render();
        search.focus();
      }));
    }
    searchBar.append(search, matchesLabel, filter, filterMenu);
    const scope = node('div', 'ew-settings-scope');
    scope.append(node('strong', null, 'Workspace'), node('span', null, 'Applies only to this local workbench'));
    const index = node('div', 'ew-settings-index');
    const groups = node('nav');
    groups.setAttribute('aria-label', 'Settings groups');
    const list = node('div', 'ew-settings-list');
    const categories = ['Commonly Used', ...new Set(settings.map(item => item.group))];
    for (const name of categories) {
      groups.append(button(name, null, () => {
        settingsGroup = name;
        render();
      }));
    }
    function render() {
      for (const control of groups.children) control.setAttribute('aria-pressed', String(control.textContent === settingsGroup));
      const terms = settingsTerms(search.value);
      const current = workspace.getSettings();
      const matches = settings.filter(setting =>
        (settingsGroup === categories[0] || setting.group === settingsGroup) && matchSetting(setting, terms, current));
      matchesLabel.textContent = search.value ? `${matches.length} ${matches.length === 1 ? 'Setting' : 'Settings'} Found` : '';
      list.replaceChildren(node('h2', null, search.value.trim() ? 'Search Results' : settingsGroup),
        ...matches.map(setting => settingsRow(setting, render)));
      if (!matches.length) list.append(node('p', 'ew-note', 'No settings match. Try a different search or group.'));
    }
    settingsRefresh = render;
    search.addEventListener('input', () => {
      settingsQuery = search.value;
      render();
    });
    index.append(groups, list);
    view.append(searchBar, scope, index);
    host.replaceChildren(view);
    render();
  }

  function settingsRow(setting, render) {
    const value = () => workspace.getSettings()[setting.key];
    const row = node('div', 'ew-settings-row');
    const label = node('label', null, setting.name);
    const description = node('p', null, setting.description);
    description.id = `ew-${setting.key}-description`;
    const control = node(setting.options ? 'select' : 'input');
    control.id = `ew-${setting.key}`;
    control.setAttribute('aria-describedby', description.id);
    label.htmlFor = control.id;
    if (setting.options) {
      for (const option of setting.options) control.append(new Option(option, option));
    } else if (typeof setting.initial === 'number') {
      control.type = 'number';
      control.min = '8';
      control.max = '40';
      control.step = '1';
    } else control.type = 'checkbox';
    const reset = button('Reset', 'ew-reset', () => {
      apply(setting.initial);
      if (control.isConnected) control.focus();
    });
    reset.setAttribute('aria-label', `Reset ${setting.name}`);
    function update() {
      if (control.type === 'checkbox') control.checked = value();
      else control.value = value();
      const modified = value() !== setting.initial;
      row.toggleAttribute('data-modified', modified);
      reset.hidden = !modified;
    }
    function apply(next) {
      applySetting(setting, next);
      if (settingsTerms(settingsQuery).includes('@modified') && next === setting.initial) {
        render();
        settingsSearch.focus();
      } else update();
    }
    control.addEventListener('change', () => {
      if (!control.checkValidity() || control.value === '') {
        update();
        return;
      }
      apply(control.type === 'number' ? control.valueAsNumber : control.type === 'checkbox' ? control.checked : control.value);
    });
    if (control.type === 'number') control.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) control.blur();
      if (event.key === 'Escape') {
        event.stopPropagation();
        update();
      }
    });
    if (control.type === 'checkbox') {
      label.prepend(control);
      row.append(label, description, reset);
    } else row.append(label, description, control, reset);
    row.append(node('code', 'ew-settings-id', setting.id));
    update();
    return row;
  }

  const settingsDialog = node('dialog', 'ew-tools ew-settings-dialog');
  settingsDialog.setAttribute('aria-labelledby', 'ew-settings-title');
  const settingsHeader = node('header', 'ew-settings-heading');
  const settingsTitle = node('strong', null, 'Settings');
  settingsTitle.id = 'ew-settings-title';
  settingsHeader.append(icon('settings'), settingsTitle,
    iconButton('close', 'Close Settings', null, () => settingsDialog.close()));
  const settingsBody = node('div', 'ew-settings-body');
  settingsDialog.append(settingsHeader, settingsBody);
  workbench.append(settingsDialog);

  function openSettings() {
    if (!settingsSearch) mountSettings(settingsBody);
    else settingsRefresh();
    if (!settingsDialog.open) settingsDialog.showModal();
    settingsSearch.focus();
  }
  const titleTools = node('div', 'ew-layout-tools');
  const toggles = [
    ['primary', 'Primary Side Bar'], ['panel', 'Panel'], ['secondary', 'Secondary Side Bar'],
  ];
  const renderLayout = [];
  const changeLayout = patch => workspace.setLayout(patch);
  function refreshLayoutControls(layout = workspace.getLayout()) {
    for (const update of renderLayout) update(layout);
  }
  function toggleLayout(key) { changeLayout({ [key]: !workspace.getLayout()[key] }); }

  function layoutTitleToggle(key, label) {
    const control = iconButton(key, `Toggle ${label}`, 'ew-title-tool', () => toggleLayout(key));
    let drawing = key;
    renderLayout.push(layout => {
      control.setAttribute('aria-pressed', String(layout[key]));
      const newDrawing = key === 'panel' || layout.primaryPosition === 'left'
        ? key : key === 'primary' ? 'secondary' : 'primary';
      if (newDrawing !== drawing) {
        drawing = newDrawing;
        control.firstElementChild.replaceWith(icon(drawing));
      }
    });
    addCommand(`layout.toggle.${key}`, `View: Toggle ${label} Visibility`, () => toggleLayout(key));
    return control;
  }

  const layoutTrigger = iconButton('layout', 'Customize Layout', 'ew-title-tool', openLayout);
  const layoutMenu = popover(layoutTrigger, 'ew-tools ew-layout-popover');
  layoutMenu.setAttribute('role', 'region');
  layoutMenu.setAttribute('aria-label', 'Customize Layout');
  function openLayout() {
    if (layoutMenu.matches(':popover-open')) {
      layoutMenu.hidePopover();
      return;
    }
    refreshLayoutControls();
    layoutMenu.showPopover({ source: layoutTrigger });
    layoutMenu.querySelector('.ew-layout-row').focus();
  }
  const layoutHeading = node('header', 'ew-layout-heading');
  const resetLayout = () => changeLayout({ primary: true, secondary: false, panel: false,
    centered: false, primaryPosition: 'left', panelAlignment: 'center' });
  layoutHeading.append(node('strong', null, 'Customize Layout'),
    iconButton('reset', 'Restore Default Layout', null, resetLayout),
    iconButton('close', 'Close Customize Layout', null, () => {
      layoutMenu.hidePopover();
      layoutTrigger.focus();
    }));
  layoutMenu.append(layoutHeading);

  function layoutGroup(label, choices) {
    const section = node('div', 'ew-layout-group');
    section.setAttribute('role', 'group');
    section.setAttribute('aria-label', label);
    section.append(node('div', null, label));
    for (const [label, glyph, isActive, run] of choices) {
      const control = button(null, 'ew-layout-row', run);
      const mark = node('span');
      mark.setAttribute('aria-hidden', 'true');
      control.append(icon(glyph), node('span', null, label), mark);
      renderLayout.push(layout => {
        const active = isActive(layout);
        mark.textContent = active ? '✓' : '';
        control.setAttribute('aria-pressed', String(active));
      });
      section.append(control);
    }
    layoutMenu.append(section);
  }

  layoutGroup('Visibility', toggles.map(([key, name]) => [name, key, layout => layout[key], () => toggleLayout(key)]));
  layoutGroup('Primary Side Bar Position', ['Left', 'Right'].map(name => {
    const primaryPosition = name.toLowerCase();
    return [name, name === 'Left' ? 'primary' : 'secondary', layout => layout.primaryPosition === primaryPosition,
      () => changeLayout({ primaryPosition })];
  }));
  layoutGroup('Panel Alignment', ['Left', 'Right', 'Center', 'Justify'].map(name => {
    const panelAlignment = name.toLowerCase();
    addCommand(`layout.panel.${panelAlignment}`, `View: Set Panel Alignment to ${name}`, () => changeLayout({ panelAlignment }));
    return [name, 'panel', layout => layout.panelAlignment === panelAlignment, () => changeLayout({ panelAlignment })];
  }));
  layoutGroup('Modes', [['Centered Layout', 'centered', layout => layout.centered, () => toggleLayout('centered')]]);
  layoutMenu.addEventListener('keydown', event => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    const rows = [...layoutMenu.querySelectorAll('.ew-layout-row')];
    const current = rows.indexOf(document.activeElement);
    if (current < 0) return;
    event.preventDefault();
    rows[(current + rows.length + (event.key === 'ArrowUp' ? -1 : 1)) % rows.length].focus();
  });
  titleTools.append(layoutTrigger, ...toggles.map(([key, name]) => layoutTitleToggle(key, name)), layoutMenu);
  const layoutSlot = commandBar.querySelector('[data-layout-tools]') ?? commandBar;
  layoutSlot.append(titleTools);
  refreshLayoutControls();
  workspace.onLayoutChange(refreshLayoutControls);

  workspace.registerActivity({ id: 'extensions', label: 'Extensions', icon: '⊞', mount: mountExtensions });
  const extensionButton = workbench.querySelector('.activity [data-view=\"extensions\"]');
  if (extensionButton) {
    extensionButton.replaceChildren(icon('extensions'));
    extensionButton.title = 'Extensions (⌘⇧X / Ctrl+Shift+X)';
  }
  const settingsButton = iconButton('settings', 'Settings (⌘, / Ctrl+,)', 'ew-manage', openSettings);
  settingsButton.setAttribute('aria-haspopup', 'dialog');
  workbench.querySelector('.activity').append(settingsButton);
  extensionEvents.addEventListener('change', () => {
    for (const update of extensionDetailUpdates.values()) update();
    for (const render of symbolIndexes.values()) render();
  });
  workspace.onBufferChange(({ path }) => {
    if (extensions[0].enabled && path.endsWith('.js')) {
      for (const render of symbolIndexes.values()) render();
    }
  });
  workspace.onFilesChange(() => {
    if (extensions[0].enabled) for (const render of symbolIndexes.values()) render();
  });
  function showExtensions(query) {
    workspace.showActivity('extensions');
    selectCatalogQuery(query);
  }
  addCommand('view.extensions', 'View: Extensions', () => showExtensions());
  addCommand('extensions.installed', 'Extensions: Show Installed Extensions', () => showExtensions('@installed'));
  addCommand('extensions.enabled', 'Extensions: Show Enabled Extensions', () => showExtensions('@enabled'));
  addCommand('extensions.disabled', 'Extensions: Show Disabled Extensions', () => showExtensions('@disabled'));
  for (const extension of extensions) {
    addCommand(`${extension.id}.command`, extension.command, extension.run, () => extension.enabled);
  }
  setContrast(extensions[1].enabled);
  addCommand('settings.open', 'Preferences: Open Settings', openSettings);
  function applySetting(setting, value) {
    if (workspace.getSettings()[setting.key] === value) return;
    workspace.setSettings({ [setting.key]: value });
    const display = setting.key === 'fontSize' ? `${value} px` : value === true ? 'on' : value === false ? 'off' : value;
    notify(`${setting.name} → ${display}`, 'Workspace Settings');
  }
  function toggleWordWrap() {
    const setting = settings.find(item => item.key === 'wordWrap');
    applySetting(setting, workspace.getSettings().wordWrap === 'on' ? 'off' : 'on');
    settingsRefresh?.();
  }
  addCommand('editor.wordWrap', 'View: Toggle Word Wrap', toggleWordWrap);
  addCommand('layout.customize', 'View: Customize Layout', openLayout);
  addCommand('layout.position', 'View: Toggle Primary Side Bar Position', () => changeLayout({
    primaryPosition: workspace.getLayout().primaryPosition === 'right' ? 'left' : 'right',
  }));
  addCommand('layout.centered', 'View: Toggle Centered Layout', () => toggleLayout('centered'));
  addCommand('layout.reset', 'View: Restore Default Layout', resetLayout);
  addCommand('help.localServices', 'Help: Local Workbench Services', () => workspace.openAux({
    id: 'wayline.services', label: 'Local Workbench Services', mount(host) {
      const info = node('section', 'ew-tools ew-symbols');
      info.append(node('h2', null, 'Local Workbench Services'),
        node('p', null, 'This workbench runs from local files. Account sign-in, Settings Sync, the Extension Marketplace, remote workspaces, and external chat or agent services are not connected.'),
        node('p', null, 'The Extensions view manages Wayline’s bundled features only. It cannot download, install, or run external extensions.'));
      host.replaceChildren(info);
    },
  }));

  const notifications = [];
  const notificationTrigger = iconButton('bell', 'Notifications', 'ew-notification-trigger', toggleNotifications);
  const notificationCenter = popover(notificationTrigger, 'ew-tools ew-notifications');
  notificationCenter.setAttribute('role', 'region');
  notificationCenter.setAttribute('aria-label', 'Notifications');
  const notificationHeader = node('header', 'ew-notifications-header');
  const clearNotifications = iconButton('clear', 'Clear All Notifications', null, () => {
    notifications.length = 0;
    renderNotifications();
    closeNotifications.focus();
  });
  const closeNotifications = iconButton('close', 'Hide Notifications', null, () => {
    notificationCenter.hidePopover();
    notificationTrigger.focus();
  });
  const notificationList = node('ul');
  const notificationEmpty = node('p', 'ew-notification-empty', 'No notifications.');
  notificationHeader.append(node('strong', null, 'Notifications'), clearNotifications, closeNotifications);
  notificationCenter.append(notificationHeader, notificationList, notificationEmpty);
  workbench.querySelector('.status-bar').append(notificationTrigger, notificationCenter);
  addCommand('notifications.show', 'Notifications: Show Notifications', () => {
    if (!notificationCenter.matches(':popover-open')) toggleNotifications();
  });
  renderNotifications();

  function toggleNotifications() {
    if (notificationCenter.matches(':popover-open')) {
      notificationCenter.hidePopover();
      return;
    }
    notificationTrigger.removeAttribute('data-unread');
    notificationTrigger.setAttribute('aria-label', 'Notifications');
    notificationCenter.showPopover({ source: notificationTrigger });
    (notificationList.querySelector('button') ?? closeNotifications).focus();
  }

  function notify(message, scope) {
    notifications.unshift({ message, scope });
    if (notifications.length > 20) notifications.pop();
    if (!notificationCenter.matches(':popover-open')) {
      notificationTrigger.setAttribute('data-unread', '');
      notificationTrigger.setAttribute('aria-label', 'Notifications (new activity)');
    }
    renderNotifications();
  }

  function renderNotifications() {
    notificationEmpty.hidden = notifications.length > 0;
    clearNotifications.hidden = notifications.length === 0;
    notificationList.replaceChildren(...notifications.map(({ message, scope }, index) => {
      const row = node('li', 'ew-notification-row');
      const content = node('div', null, message);
      content.append(node('small', null, scope));
      const dismiss = iconButton('close', `Dismiss notification: ${message}`, null, () => {
        notifications.splice(index, 1);
        renderNotifications();
        const buttons = notificationList.querySelectorAll('button');
        (buttons[index] ?? buttons[buttons.length - 1] ?? closeNotifications).focus();
      });
      row.append(icon('info'), content, dismiss);
      return row;
    }));
  }

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing) return;
    const modifier = event.metaKey || event.ctrlKey;
    let run;
    if (modifier && !event.altKey && event.code === 'Comma' && !event.shiftKey) run = openSettings;
    else if (modifier && !event.altKey && event.code === 'KeyX' && event.shiftKey) run = showExtensions;
    else if (!settingsDialog.open && !event.shiftKey) {
      if (modifier && event.code === 'KeyB') run = () => toggleLayout(event.altKey ? 'secondary' : 'primary');
      else if (modifier && !event.altKey && event.code === 'KeyJ') run = () => toggleLayout('panel');
      else if (!modifier && event.altKey && event.code === 'KeyZ') run = toggleWordWrap;
    }
    if (run) {
      event.preventDefault();
      run();
    }
  });
})();
