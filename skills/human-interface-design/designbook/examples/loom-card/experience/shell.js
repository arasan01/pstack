(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const create = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const iconPaths = {
    file: 'M5 2h8l5 5v13H5zm8 0v5h5', open: 'M3 17V5h7l2 3h7m-16 9 4-8h14l-4 8z',
    save: 'M4 2h13l3 3v15H4zM8 2v6h8V2m-8 18v-7h8v7', plot: 'M7 7V2h8v5M7 16H3V7h16v9h-4M7 12h8v8H7zM16 10h1',
    undo: 'M7 4 3 8l4 4M3 8h10a5 5 0 0 1 0 10', redo: 'm15 4 4 4-4 4m4-4H9a5 5 0 0 0 0 10',
    recover: 'M3 10a8 8 0 1 1 3 7m-3-12v5h5m3-4v5l3 2', help: 'M21 11a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 8a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v1',
    settings: 'M11 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM9 2h4l1 3 3 1 3-1 2 4-3 2v2l2 2-2 4-3-1-3 1-1 3H8l-1-3-3-1-2 1-2-4 2-2v-2L0 9l2-4 3 1 3-1z',
    block: 'm3 7 8-5 8 5v9l-8 5-8-5zm0 0 8 5 8-5m-8 5v9', note: 'M3 5h16M3 5v12m16-12v12M6 12h10m-8 3h6',
    palette: 'M3 3h16v16H3zm0 5h16M9 8v11m3-8h4m-4 4h4',
    layer: 'm2 8 9-5 9 5-9 5zm0 4 9 5 9-5M2 16l9 5 9-5', view: 'M2 11s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM14 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    output: 'M4 14v5h14v-5M11 2v12m-4-4 4 4 4-4', limit: 'M3 3h16v16H3zM7 11h8',
  };
  const svgNS = 'http://www.w3.org/2000/svg';
  function decorate(button, key) {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 22 22');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', iconPaths[key]);
    svg.append(path);
    button.prepend(svg);
  }
  function button(label, data = {}, icon) {
    const el = create('button', label);
    el.type = 'button';
    Object.assign(el.dataset, data);
    if (icon) decorate(el, icon);
    return el;
  }

  const aliases = {
    L: 'LINE', PL: 'PLINE', C: 'CIRCLE', E: 'ERASE', M: 'MOVE', CO: 'COPY', O: 'OFFSET', RO: 'ROTATE',
    AR: 'ARRAYRECT', B: 'BLOCK', I: 'INSERT', BE: 'BEDIT', LA: 'LAYER', T: 'TEXT', Z: 'ZOOM', U: 'UNDO', REC: 'RECTANG',
    QSAVE: 'SAVE', DRAWINGRECOVERY: 'RECOVER', ESCAPE: 'CANCEL',
    TOOLPALETTE: 'TOOLPALETTES',
  };
  const paperCommands = new Set(['PAGESETUP', 'PLOT', 'PREVIEW', 'MSPACE', 'PSPACE', 'VPSCALE', 'SVGOUT', 'PRINT']);
  const documentPaperCommands = new Set(['LAYOUT', 'PUBLISH']);
  const libraryCommands = new Set(['TOOLPALETTES']);
  const directCommands = new Set('LINE PLINE CIRCLE RECTANG MOVE COPY ROTATE OFFSET ERASE ARRAYRECT ARRAYEDIT BLOCK INSERT BEDIT BCLOSE BSAVE TEXT DIM DIMLINEAR LAYER PAN ZOOM EXTENTS GRID SNAP OSNAP ORTHO DSETTINGS PROPERTIES SELECT CYCLE BVERTEX APPLYVERTEX APPLYARRAY CLOSEARRAY OSMODE LIMITS RIBBON CANCEL RISE PREVIEWRISE SETRISE REMOVERISE DIMRISE'.split(' '));
  const fileCommands = { NEW: 'new', OPEN: 'open', SAVE: 'save', SAVEAS: 'saveas', CLOSE: 'close', RECOVER: 'recovery', UNDO: 'undo', REDO: 'redo' };
  const limits = {
    constraints: ['Native parametric constraints', 'The local Rise controls drive the height of the repeat’s shared definition; they are not a general geometric or dimensional solver.', 'Use the Parametric ribbon in AutoCAD for native geometric and dimensional constraints.'],
    references: ['External References and Sheet Set', 'Tool Palettes places local reusable blocks. Linking external DWG files or managing a native sheet set requires AutoCAD.', 'Use AutoCAD’s External References palette or Sheet Set Manager. For local sheets, use Layout and Publish.'],
    cloud: ['Collaborate', 'No Autodesk account, project service, activity feed or web connection is used here.', 'Open Collaborate or Activity Insights in a signed-in AutoCAD session.'],
    automate: ['Manage and Automate', 'This study does not run AutoLISP, VBA, ObjectARX or third-party plug-ins, or change installation settings.', 'Use AutoCAD’s Manage ribbon or APPLOAD in a native installation.'],
    workspace: ['Workspace Switching', 'Drafting & Annotation uses Top and 2D Wireframe in this study. The local drawing uses a planar geometry model, not the AutoCAD 3D engine.', 'Use Workspace Switching in AutoCAD to open 3D Basics or 3D Modeling.'],
    publishing: ['Native page setups and plot drivers', 'Imported page setups, native plotter configurations and automatic PDF creation require AutoCAD.', 'Use AutoCAD for PSETUPIN or native plot drivers. Here, Publish prepares a printable HTML batch from selected local layouts; Plot Preview exports a single sheet as SVG.'],
    native: ['Native drawing files', 'The study imports and exports versioned .loom.json drawings; it never reads or writes DWG or DXF.', 'Use Open or SAVEAS in AutoCAD for native drawings.'],
    library: ['Express Tools and apps', 'Extensions, Autodesk App Store and native content libraries are unavailable offline.', 'Use AutoCAD’s Express Tools ribbon or Autodesk App Store in the native workspace.'],
  };
  const ribbonNames = ['Home', 'Insert', 'Annotate', 'Parametric', 'View', 'Manage', 'Output', 'Collaborate', 'Express Tools', 'Featured Apps'];
  const ribbonTools = {
    Insert: [['Content', [['Tool Palettes', 'TOOLPALETTES', 'palette']]], ['Reference', [['External References', 'XREF', 'open']]]],
    View: [['Palettes', [['Tool Palettes', 'TOOLPALETTES', 'palette'], ['Command History', '@history', 'note']]]],
    Manage: [['Customization', [['Workspaces', '#workspace', 'view']]]],
    Output: [
      ['Plot', [['Page Setup', 'PAGESETUP', 'plot'], ['Plot', 'PLOT', 'plot'], ['Plot Preview', 'PREVIEW', 'view'], ['Export SVG (study)', 'SVGOUT', 'output']]],
      ['Publish', [['Publish', 'PUBLISH', 'output'], ['Import Page Setups', 'PSETUPIN', 'limit']]],
    ],
    Layout: [['Layout', [['Manage Layouts', 'LAYOUT', 'file']]]],
    Collaborate: [['Autodesk services', [['Share and Activity Insights', '#cloud', 'limit']]]],
    'Express Tools': [['Extensions', [['About Express Tools', '#library', 'limit']]]],
    'Featured Apps': [['Extensions', [['About Autodesk App Store', '#library', 'limit']]]],
  };
  const unsupported = { PSETUPIN: 'publishing', XREF: 'references', SHEETSET: 'references', GEOMCONSTRAINT: 'constraints', DIMCONSTRAINT: 'constraints', APPLOAD: 'automate', WORKSPACE: 'workspace', DWG: 'native', DXFOUT: 'native' };
  const commandName = (name) => {
    const key = name.toUpperCase().replace(/^[_\.]+/, '');
    return Object.hasOwn(aliases, key) ? aliases[key] : key;
  };

  function mount(store, host) {
    const root = $('loom');
    const dialog = $('loom-dialog');
    const input = $('command-input');
    const file = $('loom-file');
    const libraryPanel = $('library');
    const layoutRail = $('layout-tabs');
    const events = new AbortController();
    const on = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal: events.signal });
    let ribbonOpen = true;
    let historyOpen = false;
    let modalReturn;
    let shownDrawing;
    let shownLayout;
    let shownLayouts;
    let shownHistory;
    let rendering = false;
    let scheduled = false;
    let disposed = false;
    let focusVersion = 0;
    let startFocus = null;
    let previousCaret = null;
    let oldCommandText;
    let importing = false;
    let fileReturn;
    let noticeReturn;
    const compact = new ResizeObserver(() => syncProperties());
    compact.observe(root);

    const drawing = () => {
      const state = store.snapshot();
      return state.drawings[state.activeId];
    };
    const toolElements = new Map();
    const drawTabs = new Map();
    const ribbonTabs = new Map();
    const tabSurfaces = new Map();
    root.querySelectorAll('[data-icon]').forEach((el) => {
      if (!el.firstElementChild) decorate(el, el.dataset.icon);
    });
    const drafting = Loom.drafting.mount(root, { store, command, focus });
    const paper = Loom.paper.mount($('paper'), { store, command, focus, dialogRoot: root });
    const library = Loom.library.mount(libraryPanel, { store, command, focus });
    const unsubscribe = store.subscribe(queueRender);
    const libraryVisibility = new MutationObserver(() => {
      root.querySelector('[data-focus-key="ribbon-toolpalettes"]')?.setAttribute('aria-expanded', String(!libraryPanel.hidden));
    });
    libraryVisibility.observe(libraryPanel, { attributes: true, attributeFilter: ['hidden'] });

    function focus(key, saved) {
      const version = ++focusVersion;
      const id = drawing()?.id;
      requestAnimationFrame(() => {
        const active = drawing();
        if (disposed || version !== focusVersion || id !== active?.id || host.hidden || host.inert) return;
        let target = key ? root.querySelector(`[data-focus-key="${CSS.escape(key)}"]`) : input;
        if (!target || target.closest('[hidden]')) {
          if (!active) target = drawTabs.get('')?.firstElementChild;
          else if (key !== 'ribbon-toolpalettes' && !$('command-area').hidden) target = input;
          else target = root.querySelector(`[data-focus-key="${active.work.workspace === 'paper' ? 'paper-viewport' : 'model-canvas'}"]`);
        }
        const openDialog = root.querySelector('dialog[open]');
        if (!target || (openDialog && !openDialog.contains(target))) return;
        if ($('ribbon-body').contains(target)) keepVisible($('ribbon-body'), target);
        if (layoutRail.contains(target)) keepVisible(layoutRail, target);
        target.focus({ preventScroll: !libraryPanel.contains(target) });
        const caret = target === input && (key !== 'command-input' || saved?.selectionStart == null)
          ? active?.work.draft.shellCommandCaret : saved;
        if (caret?.selectionStart != null && target.setSelectionRange) {
          target.setSelectionRange(caret.selectionStart, caret.selectionEnd ?? caret.selectionStart);
        }
        if (target === document.activeElement) remember(target);
      });
    }

    function remember(target = document.activeElement) {
      if (rendering) return;
      const doc = drawing();
      if (!doc) {
        if ($('start').contains(target)) startFocus = target;
        return;
      }
      if (shownDrawing !== doc.id) return;
      if (!target?.matches?.('[data-focus-key]') || !root.contains(target)) return;
      const patch = {
        focusKey: target.dataset.focusKey,
        selectionStart: target.selectionStart ?? null,
        selectionEnd: target.selectionEnd ?? null,
      };
      if (target === input) {
        const old = doc.work.draft.shellCommandCaret;
        if (input.value !== (doc.work.draft.shellCommandInput ?? '') || old?.selectionStart !== patch.selectionStart || old?.selectionEnd !== patch.selectionEnd) {
          patch.draft = {
            ...doc.work.draft, shellCommandInput: input.value,
            shellCommandCaret: { selectionStart: patch.selectionStart, selectionEnd: patch.selectionEnd },
          };
        }
      }
      if (patch.draft || Object.entries(patch).some(([key, value]) => doc.work[key] !== value)) store.updateWork(doc.id, patch);
    }

    function queueRender() {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!disposed) render();
      });
    }

    function returnAnchor(preferDrawingField = false) {
      const doc = drawing();
      const target = document.activeElement;
      const work = doc?.work;
      const focusKey = preferDrawingField && (work?.focusKey === 'command-input' || target === input)
        ? 'command-input' : target?.dataset.focusKey;
      return {
        target, drawingId: doc?.id, focusKey,
        selectionStart: target === input ? input.selectionStart : focusKey === 'command-input' ? work.selectionStart : null,
        selectionEnd: target === input ? input.selectionEnd : focusKey === 'command-input' ? work.selectionEnd : null,
      };
    }

    function note(message, isError = false, retry = false, anchor) {
      const output = $('file-notice');
      const wasFocused = output.contains(document.activeElement);
      noticeReturn = message ? anchor ?? (wasFocused ? noticeReturn : returnAnchor()) : null;
      output.hidden = !message;
      output.dataset.error = String(isError);
      output.replaceChildren();
      if (!message) return;
      output.append(create('span', message));
      if (retry) output.append(button('Try another file…', { action: 'open' }));
      output.append(button('Dismiss', { action: 'dismiss' }));
      if (wasFocused) output.querySelector('button').focus({ preventScroll: true });
    }

    function dismissNotice() {
      const anchor = noticeReturn;
      const doc = drawing();
      note('');
      if (anchor && anchor.drawingId === doc?.id) {
        if (anchor.focusKey) { focus(anchor.focusKey, anchor); return; }
        if (anchor.target?.isConnected && !anchor.target.closest('[hidden]') && anchor.target !== document.body) {
          anchor.target.focus({ preventScroll: true });
          return;
        }
      }
      if (doc) focus(doc.work.focusKey, doc.work);
      else $('start').querySelector('[data-action="open"]').focus({ preventScroll: true });
    }

    function append(id, message) {
      const doc = store.snapshot().drawings[id];
      if (doc) store.updateWork(id, { commandHistory: [...doc.work.commandHistory.slice(-199), message] });
    }

    function syncProperties() {
      const doc = drawing();
      const draft = doc?.work.draft;
      const open = Boolean(doc && doc.work.workspace !== 'paper' &&
        (draft.panel || doc.work.workspace === 'block' || (draft.properties ?? (root.clientWidth > 710 || Boolean(doc.work.selection?.arrayId)))));
      $('drafting-properties').hidden = !open;
      $('properties-toggle').hidden = !doc || doc.work.workspace !== 'model';
      $('properties-toggle').setAttribute('aria-expanded', String(open));
    }

    function reconcile(container, records, cache, make, update) {
      const current = new Set(records.map((record) => record.id));
      for (const [id, el] of cache) {
        if (!current.has(id)) {
          el.remove();
          cache.delete(id);
        }
      }
      let cursor = container.firstChild;
      for (const record of records) {
        let el = cache.get(record.id);
        if (!el) {
          el = make(record);
          cache.set(record.id, el);
        }
        update(el, record);
        if (el !== cursor) container.insertBefore(el, cursor);
        cursor = el.nextSibling;
      }
    }

    function fileTabs(state) {
      const files = [{ id: '', name: 'Start' }, ...Object.values(state.drawings)];
      reconcile($('drawing-tabs'), files, drawTabs, ({ id }) => {
        const item = create('div', null, 'loom-file-tab');
        const tab = button(null, { action: 'drawingTab', id });
        tab.role = 'tab';
        tab.setAttribute('aria-controls', id ? 'drawing' : 'start');
        item.append(tab);
        if (id) item.append(button('×', { action: 'close', id }));
        return item;
      }, (item, record) => {
        const active = (state.activeId ?? '') === record.id;
        item.dataset.selected = String(active);
        const tab = item.firstElementChild;
        const text = record.name + (record.dirty ? ' *' : '');
        if (tab.textContent !== text) tab.textContent = text;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        tab.title = record.dirty ? `${record.name} · Unsaved changes` : record.name;
        if (record.id) {
          item.lastElementChild.title = `Close ${record.name}`;
          item.lastElementChild.setAttribute('aria-label', `Close ${record.name}`);
        }
      });
      if (state.activeId) return;
      reconcile($('recent-drawings'), state.recent, toolElements, ({ id }) => {
        const el = button(null, { action: 'recent', id });
        el.append(create('span'), create('strong'), create('small'));
        return el;
      }, (el, record) => {
        const open = state.drawings[record.id];
        const content = open?.content ?? record.content;
        if (el.previewContent !== content) {
          el.firstElementChild.replaceChildren(drafting.thumbnail(content));
          el.previewContent = content;
        }
        el.children[1].textContent = record.name;
        const status = open ? (open.dirty ? 'Unsaved changes' : 'Open drawing') : record.kind === 'sample' ? 'Sample drawing' : `Saved drawing · revision ${record.revision}`;
        el.children[2].textContent = `${status} · ${content.layouts.length} ${content.layouts.length === 1 ? 'layout' : 'layouts'}`;
      });
    }

    function layoutTabs(doc) {
      $('layout-add').disabled = doc.work.workspace === 'block';
      const activeId = doc.work.workspace === 'paper' ? (doc.work.layoutId || doc.content.layouts[0].id) : '';
      const signature = `${doc.id}/${activeId}`;
      if (signature === shownLayout && doc.content.layouts === shownLayouts) return;
      shownLayout = signature;
      shownLayouts = doc.content.layouts;
      const layouts = [{ id: '', name: 'Model' }, ...shownLayouts];
      const focusedTab = layoutRail.contains(document.activeElement) ? document.activeElement : null;
      reconcile(layoutRail, layouts, tabSurfaces, ({ id }) => {
        const el = button(null, { action: 'layout', id, focusKey: `layout:${id}` });
        el.role = 'tab';
        el.id = id ? `paper-tab-${id}` : 'model-tab';
        el.setAttribute('aria-controls', id ? 'paper' : 'drafting');
        return el;
      }, (el, layout) => {
        if (el.textContent !== layout.name) el.textContent = layout.name;
        const active = layout.id === activeId;
        el.setAttribute('aria-selected', String(active));
        el.tabIndex = active ? 0 : -1;
      });
      const active = tabSurfaces.get(activeId);
      if (activeId) $('paper').setAttribute('aria-labelledby', active.id);
      keepVisible(layoutRail, active);
      if (focusedTab && focusedTab !== document.activeElement) {
        focus(focusedTab.isConnected ? focusedTab.dataset.focusKey : active.dataset.focusKey);
      }
    }

    function renderRibbon(doc) {
      const workspace = doc.work.workspace;
      const paperMode = workspace === 'paper';
      const arrayContext = workspace === 'model' && doc.work.selection?.arrayId;
      const names = workspace === 'block' ? ['Block Editor'] : [...ribbonNames];
      if (paperMode) names.push('Layout');
      if (arrayContext) names.push('Array');
      const preference = paperMode ? doc.work.paperRibbon : doc.work.draft.ribbon;
      const fallback = paperMode ? 'Layout' : arrayContext ? 'Array' : names[0];
      const ribbonTab = names.includes(preference) ? preference : fallback;
      reconcile($('ribbon-tabs'), names.map((id) => ({ id })), ribbonTabs, ({ id }) => {
        const el = button(id, { action: 'ribbonTab', id });
        el.role = 'tab';
        el.id = `ribbon-${id.toLowerCase().replaceAll(' ', '-')}`;
        el.setAttribute('aria-controls', 'ribbon-body');
        el.classList.toggle('loom-contextual', !ribbonNames.includes(id));
        return el;
      }, (el, { id }) => {
        el.setAttribute('aria-selected', String(id === ribbonTab));
        el.tabIndex = id === ribbonTab ? 0 : -1;
      });
      keepVisible($('ribbon-tabs'), ribbonTabs.get(ribbonTab));
      $('ribbon-body').setAttribute('aria-labelledby', ribbonTabs.get(ribbonTab).id);
      const useDrafting = !paperMode && ['Home', 'Insert', 'Annotate', 'Parametric', 'View', 'Manage', 'Array', 'Block Editor'].includes(ribbonTab);
      $('drafting-ribbon').hidden = !useDrafting;
      const groups = ribbonTab === 'Layout' ? [...ribbonTools.Layout, ...ribbonTools.Output]
        : (ribbonTab === 'Home' && paperMode) ? ribbonTools.Output : ribbonTools[ribbonTab] ?? [];
      const modelOnly = paperMode && ['Annotate', 'Parametric'].includes(ribbonTab);
      $('shell-ribbon').hidden = !groups.length && !modelOnly;
      const signature = `${ribbonTab}:${paperMode}`;
      if ($('shell-ribbon').dataset.tab === signature) return;
      $('shell-ribbon').dataset.tab = signature;
      $('ribbon-body').scrollLeft = 0;
      if (modelOnly) {
        $('shell-ribbon').replaceChildren(create('p', 'Open Model to use drafting tools.', 'loom-ribbon-advice'));
        return;
      }
      $('shell-ribbon').replaceChildren(...groups.map(([label, tools]) => {
        const group = create('section', null, 'loom-ribbon-group');
        const row = create('div', null, 'loom-ribbon-tools');
        for (const [title, recipe, icon] of tools) {
          const data = recipe.startsWith('#') ? { action: 'limit', id: recipe.slice(1) }
            : recipe.startsWith('@') ? { action: recipe.slice(1) } : { action: 'command', id: recipe };
          if (paperCommands.has(recipe) || documentPaperCommands.has(recipe) || libraryCommands.has(recipe)) {
            data.focusKey = `ribbon-${recipe.toLowerCase()}`;
          }
          const control = button(title, data, icon);
          if (libraryCommands.has(recipe)) {
            control.setAttribute('aria-controls', libraryPanel.id);
            control.setAttribute('aria-expanded', String(!libraryPanel.hidden));
            control.setAttribute('aria-keyshortcuts', 'Control+3 Meta+3');
          }
          row.append(control);
        }
        group.append(row, create('div', label, 'loom-ribbon-label'));
        return group;
      }));
    }

    function render() {
      rendering = true;
      const state = store.snapshot();
      const doc = state.drawings[state.activeId];
      const switching = shownDrawing !== state.activeId;
      shownDrawing = state.activeId;
      $('start').hidden = Boolean(doc);
      $('drawing').hidden = !doc;
      $('ribbon').hidden = !doc;
      $('drafting').hidden = doc?.work.workspace === 'paper';
      $('drafting-status').hidden = doc?.work.workspace === 'paper';
      $('paper').hidden = doc?.work.workspace !== 'paper';
      const title = $('drawing-title');
      title.hidden = !doc;
      title.textContent = doc ? doc.name + (doc.dirty ? ' *' : '') : '';
      fileTabs(state);
      root.querySelectorAll('.loom-quick-tools button, #application-menu button').forEach((el) => {
        const action = el.dataset.action;
        el.disabled = ['save', 'saveas', 'plot', 'close', 'undo', 'redo'].includes(action) && !doc;
        if (doc && (action === 'undo' || action === 'redo')) {
          const edit = store.history(doc.id)[action];
          const inBlock = doc.work.workspace === 'block';
          el.disabled = inBlock || !edit;
          el.title = inBlock ? 'Save changes or discard them in Block Editor before using drawing history.'
            : edit ? `${action === 'undo' ? 'Undo' : 'Redo'} ${edit}` : `Nothing to ${action}`;
        }
      });
      drafting.render();
      paper.render();
      library.render();
      if (!doc) {
        rendering = false;
        if (switching) {
          keepVisible($('drawing-tabs'), drawTabs.get(''));
          if (startFocus?.isConnected) startFocus.focus({ preventScroll: true });
        }
        return;
      }
      renderRibbon(doc);
      layoutTabs(doc);
      syncProperties();
      const history = doc.work.commandHistory;
      if (history !== shownHistory) {
        shownHistory = history;
        $('command-history').replaceChildren(...history.map((line) => create('div', line)));
        $('command-history').scrollTop = $('command-history').scrollHeight;
      }
      $('command-prompt').textContent = doc.work.workspace === 'paper' ? 'Command:' : (doc.work.pending?.prompt ?? 'Command:');
      $('command-result').textContent = history.at(-1) ?? '';
      const commandText = doc.work.draft.shellCommandInput ?? '';
      if (switching || (commandText !== oldCommandText && input !== document.activeElement)) input.value = commandText;
      oldCommandText = commandText;
      rendering = false;
      if (switching) {
        const item = drawTabs.get(doc.id);
        if (item) keepVisible($('drawing-tabs'), item);
        if (!dialog.open) focus(doc.work.focusKey, doc.work);
      }
    }

    function keepVisible(rail, item) {
      const tab = item.getBoundingClientRect();
      const bounds = rail.getBoundingClientRect();
      if (tab.left < bounds.left) rail.scrollLeft += tab.left - bounds.left;
      else if (tab.right > bounds.right) rail.scrollLeft += tab.right - bounds.right;
    }

    function chooseDrawing(id) {
      remember();
      note('');
      const result = store.switchTo(id || null);
      if (!result.ok) note(result.error, true);
    }

    function cycleDrawing(reverse) {
      const ids = Object.keys(store.snapshot().drawings);
      const current = drawing();
      if (!ids.length || (ids.length < 2 && current)) return;
      const index = current ? ids.indexOf(current.id) : reverse ? 0 : -1;
      chooseDrawing(ids[(index + ids.length + (reverse ? -1 : 1)) % ids.length]);
    }

    function chooseLayout(id, moveFocus) {
      const doc = drawing();
      if (!doc) return;
      if (doc.work.workspace === 'block') {
        command('BCLOSE', []);
        if (drawing().work.workspace === 'block') return;
      }
      const active = drawing();
      if (id && !active.content.layouts.some((layout) => layout.id === id)) return;
      remember();
      store.updateWork(active.id, id ? { workspace: 'paper', layoutId: id } : { workspace: 'model' });
      if (moveFocus) focus(id ? 'paper-viewport' : 'model-canvas');
    }

    function command(name, args = [], blockId) {
      const doc = drawing();
      if (!doc) return false;
      name = commandName(name);
      if (name !== 'CANCEL') append(doc.id, name === 'INPUT' ? `> ${args.join(' ')}` :
        `Command: ${[name, ...(blockId ? [doc.content.blocks.find(block => block.id === blockId)?.name ?? blockId] : args)].join(' ')}`);
      if (Object.hasOwn(fileCommands, name)) {
        action(fileCommands[name]);
        return true;
      }
      if (libraryCommands.has(name)) return library.run(name, args);
      if (documentPaperCommands.has(name)) {
        if (doc.work.workspace === 'block') {
          append(doc.id, `${name}: Close Block Editor first.`);
          return true;
        }
        return paper.run(name, args);
      }
      if (paperCommands.has(name) && doc.work.workspace !== 'paper') {
        append(doc.id, `${name}: Open a paper layout first.`);
        return true;
      }
      if (name === 'PROPERTIES' && doc.work.workspace === 'model') {
        action('properties');
        return true;
      }
      const surface = doc.work.workspace === 'paper' ? paper : drafting;
      if (surface.run(name, args, blockId)) return true;
      if (Object.hasOwn(unsupported, name)) {
        append(doc.id, `${name}: Not available in the local drawing study.`);
        limit(unsupported[name]);
      } else if (name !== 'CANCEL') {
        append(doc.id, `${name}: No command in ${doc.work.workspace === 'paper' ? 'Layout' : 'this drafting surface'}. Open Study Help for available commands.`);
      }
      return false;
    }

    function applicationMenu(open) {
      const toggle = root.querySelector('[data-action="menu"]');
      $('application-menu').hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) $('application-menu').querySelector('button:not([disabled])').focus();
    }

    function modal(title, body, buttons, submit) {
      if (dialog.open) return;
      modalReturn = { target: document.activeElement, drawingId: drawing()?.id };
      const form = create('form');
      const heading = create('h2', title);
      heading.id = 'loom-dialog-title';
      const actions = create('footer', null, 'loom-dialog-actions');
      for (const [label, handle, preferred] of buttons) {
        const el = button(label);
        if (preferred) el.classList.add('loom-primary');
        if (handle === submit && submit) el.type = 'submit';
        else el.addEventListener('click', handle ?? (() => dialog.close()));
        actions.append(el);
      }
      form.addEventListener('submit', (event) => { event.preventDefault(); submit?.(); });
      form.append(heading, ...body, actions);
      dialog.replaceChildren(form);
      dialog.showModal();
      (form.querySelector('input') ?? actions.lastElementChild)?.focus();
    }
    const paragraph = (text) => create('p', text);
    const closeModal = () => dialog.close();

    function namedDialog(title, value, submitText, callback) {
      const label = create('label', 'Drawing name');
      const field = create('input');
      const error = create('output');
      field.required = true;
      field.value = value;
      field.maxLength = 90;
      field.type = 'text';
      error.setAttribute('role', 'alert');
      label.append(field);
      const apply = () => {
        const name = field.value.trim();
        if (!name) {
          error.textContent = 'Enter a drawing name.';
          field.focus();
          return;
        }
        const result = callback(name);
        if (result?.ok === false) error.textContent = result.error;
        else closeModal();
      };
      modal(title, [label, error], [['Cancel'], [submitText, apply, true]], apply);
      field.select();
    }

    function download(result) {
      const url = URL.createObjectURL(result.blob);
      const link = create('a');
      link.href = url;
      link.download = result.filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function save(id, name) {
      const result = store.save(id, name == null ? {} : { name });
      if (result.ok === false) note(result.error, true);
      else {
        download(result);
        note(`Download requested: ${result.filename}`);
      }
      return result;
    }

    function closeDrawing(id) {
      const doc = store.snapshot().drawings[id];
      if (!doc) return;
      const tryClose = store.close(id);
      if (tryClose.ok) return;
      const finish = (keepRecovery, saveFirst = false) => {
        if (saveFirst && save(id).ok === false) return;
        const result = store.close(id, { discard: true, keepRecovery });
        if (!result.ok) { note(result.error, true); return; }
        closeModal();
        if (keepRecovery) note(`${doc.name} is in Drawing Recovery.`);
      };
      modal(`Close ${doc.name}?`, [paragraph(doc.dirty ? 'This drawing has unsaved edits. Save & Close downloads committed geometry and discards any unfinished edit.' : 'There is an unfinished edit in this drawing.'), paragraph('Keep a recovery copy to reopen this revision and its unfinished work.')], [
        ...(doc.dirty ? [['Save & Close', () => finish(false, true), true]] : []),
        ['Keep Recovery Copy', () => finish(true)], ['Discard', () => finish(false)], ['Cancel'],
      ]);
    }

    function recovery() {
      const state = store.snapshot();
      const list = create('div', null, 'loom-recovery-list');
      for (const record of state.recovery) {
        const entry = button(`${record.name} · revision ${record.revision}`);
        entry.addEventListener('click', () => {
          const result = store.recover(record.id);
          if (!result.ok) { note(result.error, true); return; }
          closeModal();
          note(`Recovered ${record.name} at revision ${record.revision}.`);
        });
        list.append(entry);
      }
      modal('Drawing Recovery Manager', [paragraph(state.recoveryMode === 'window'
        ? 'Recovery copies are available until this page closes. Save a drawing file to keep it outside this session.'
        : 'Restore a drawing revision from browser session recovery. Save a drawing file to keep it outside this session.'),
      paragraph('These are study checkpoints, not AutoCAD .sv$, .bak or DWG repair files.'),
      ...(state.recovery.length ? [list] : [paragraph('No drawings are available to recover.')])], [['Done']]);
    }

    function limit(key) {
      const [title, reason, path] = limits[key];
      modal(title, [paragraph(reason), paragraph(path)], [['Done']]);
    }

    function help() {
      modal('Drafting & Annotation · Study Help', [
        paragraph('Open Meridian Specimen or Selvedge Notes from Start. Select a stroke to inspect its object; select an array instance to open Array. Use Insert → Block Editor to edit a named definition.'),
        paragraph('Type LINE, CIRCLE, PLINE, DIM, LAYER, ARRAYRECT, ARRAYEDIT, INSERT, BEDIT or ZOOM EXTENTS in the command line. Open Tool Palettes from Insert or View to work with local blocks. Use Parametric to preview and apply the repeat’s shared Rise.'),
        paragraph('Use Add Layout or LAYOUT to manage sheets, and Output → Publish to choose, order and preview local layouts. SVGOUT (SVG export) and VPSCALE (viewport scale) are local study aliases, not AutoCAD commands.'),
        paragraph('F2 command history · F3 object snap · F7 grid · F8 ortho · F9 grid snap · Ctrl+3 Tool Palettes · Ctrl+9 command line · Alt+Page Up/Down switch drawings · Ctrl+S save · Ctrl+Z/Ctrl+Y drawing undo/redo outside text fields · Esc cancel.'),
        paragraph('The native reference is AutoCAD 2027.1 for Windows. The exact-build chrome is not established. Native DWG/DWT/DXF, general constraint solving, dynamic block authoring, DesignCenter, Xref, Sheet Set, Trace, cloud collaboration, native plot drivers, 3D and plug-ins require AutoCAD.'),
      ], [['Done']]);
    }

    function showHistory() {
      historyOpen = !historyOpen;
      const panel = $('command-history');
      panel.hidden = !historyOpen;
      const toggle = root.querySelector('[data-action="history"]');
      toggle.setAttribute('aria-expanded', String(historyOpen));
      toggle.textContent = historyOpen ? '⌄' : '⌃';
      if (historyOpen) { panel.scrollTop = panel.scrollHeight; panel.focus(); }
      else focus('command-input');
    }

    function repeatCommand() {
      const doc = drawing();
      if (doc?.work.workspace !== 'model') return false;
      const echo = doc.work.commandHistory.findLast((line) => /^Command: (LINE|PLINE|CIRCLE|RECTANG|MOVE|COPY|ROTATE|OFFSET|ERASE|DIM|TEXT|ARRAYRECT)(?: |$)/.test(line));
      return echo ? command(echo.split(' ')[1]) : false;
    }

    function action(type, id, pointer = false) {
      const doc = drawing();
      switch (type) {
        case 'menu': applicationMenu($('application-menu').hidden); break;
        case 'new': namedDialog('New Drawing', 'Drawing', 'Create', (name) => store.newDrawing(name)); break;
        case 'open':
          if (!importing) {
            remember();
            fileReturn = $('file-notice').contains(document.activeElement) ? noticeReturn : returnAnchor(true);
            file.click();
          }
          break;
        case 'save': if (doc) save(doc.id); break;
        case 'saveas': if (doc) namedDialog('Save Drawing As', doc.name, 'Download', (name) => save(doc.id, name)); break;
        case 'recent': {
          remember();
          note('');
          const result = store.openRecent(id);
          if (!result.ok) note(result.error, true);
          break;
        }
        case 'drawingTab': chooseDrawing(id); break;
        case 'close': closeDrawing(id || doc?.id); break;
        case 'undo': case 'redo':
          if (doc?.work.workspace === 'block') {
            append(doc.id, 'Save changes or discard them in Block Editor before using drawing history.');
            break;
          }
          if (doc && store.history(doc.id)[type]) {
            const edit = store.history(doc.id)[type];
            store[type](doc.id);
            append(doc.id, `${type === 'undo' ? 'Undid' : 'Redid'} ${edit}`);
          }
          break;
        case 'layout': chooseLayout(id, pointer); break;
        case 'addLayout': command('LAYOUT', ['NEW']); break;
        case 'plot': command('PLOT'); break;
        case 'help': help(); break;
        case 'recovery': recovery(); break;
        case 'limit': limit(id); break;
        case 'workspace': limit('workspace'); break;
        case 'command': {
          const [name, ...args] = id.split(' ');
          command(name, args);
          break;
        }
        case 'history': showHistory(); break;
        case 'properties':
          if (doc) store.updateWork(doc.id, { draft: { ...doc.work.draft, properties: $('drafting-properties').hidden } });
          break;
        case 'ribbon': {
          ribbonOpen = !ribbonOpen;
          $('ribbon-body').hidden = !ribbonOpen;
          const toggle = root.querySelector('[data-action="ribbon"]');
          toggle.setAttribute('aria-expanded', String(ribbonOpen));
          toggle.setAttribute('aria-label', ribbonOpen ? 'Collapse ribbon' : 'Expand ribbon');
          toggle.textContent = ribbonOpen ? '⌃' : '⌄';
          break;
        }
        case 'ribbonTab':
          if (doc?.work.workspace === 'paper') store.updateWork(doc.id, { paperRibbon: id });
          else if (doc) store.updateWork(doc.id, { draft: { ...doc.work.draft, ribbon: id } });
          if (!ribbonOpen) action('ribbon');
          break;
        case 'dismiss': dismissNotice(); break;
      }
    }

    on(root, 'click', (event) => {
      const control = event.target.closest('button[data-action]');
      if (!control || control.disabled) return;
      if (control.dataset.action !== 'menu') {
        const fromMenu = $('application-menu').contains(control);
        applicationMenu(false);
        if (fromMenu) root.querySelector('[data-action="menu"]').focus({ preventScroll: true });
      }
      action(control.dataset.action, control.dataset.id, event.detail > 0);
    });
    on(document, 'pointerdown', (event) => {
      if (host.hidden) return;
      if (!event.target.closest('#application-menu, [data-action="menu"]')) applicationMenu(false);
      if (event.target.closest('[data-action], [data-host]')) remember();
    }, { capture: true });
    on(root, 'focusout', (event) => remember(event.target));
    on(root, 'focusin', (event) => {
      if (event.target === input) previousCaret = null;
      remember(event.target);
    });
    on(input, 'input', () => { previousCaret = null; remember(input); });
    on($('command-form'), 'submit', (event) => {
      event.preventDefault();
      const doc = drawing();
      if (!doc) return;
      const text = input.value.trim();
      const tokens = (text.match(/"[^"]*"|\S+/g) ?? []).map((token) => token.startsWith('"') && token.endsWith('"') ? token.slice(1, -1) : token);
      const active = doc.work.workspace === 'model' ? doc.work.pending : null;
      const name = tokens.length ? commandName(tokens[0]) : '';
      if (!tokens.length && !active) { repeatCommand(); return; }
      input.value = '';
      previousCaret = null;
      remember(input);
      if (active && !directCommands.has(name) && !Object.hasOwn(fileCommands, name) && !paperCommands.has(name)
        && !documentPaperCommands.has(name) && !libraryCommands.has(name) && !Object.hasOwn(unsupported, name)) command('INPUT', tokens);
      else if (tokens.length) command(tokens[0], tokens.slice(1));
    });
    on(input, 'keydown', (event) => {
      if (event.key === ' ' && !input.value && !drawing()?.work.pending && repeatCommand()) {
        event.preventDefault();
        return;
      }
      if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const lines = drawing()?.work.commandHistory.filter((line) => line.startsWith('Command: ')) ?? [];
      if (!lines.length) return;
      event.preventDefault();
      previousCaret = Math.max(0, Math.min(lines.length, (previousCaret ?? lines.length) + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = previousCaret === lines.length ? '' : lines[previousCaret].slice('Command: '.length);
      remember(input);
    });
    on(file, 'change', async () => {
      const selected = file.files[0];
      file.value = '';
      if (!selected) return;
      importing = true;
      const result = await store.openFile(selected);
      importing = false;
      if (disposed) return;
      if (!result.ok) note(result.error, true, true, fileReturn);
      else note(`Opened ${selected.name}`);
    });
    on(dialog, 'close', () => {
      if (host.hidden) return;
      if (modalReturn?.drawingId !== drawing()?.id) return;
      const target = modalReturn?.target;
      if (target?.isConnected && !target.closest('[hidden]')) target.focus({ preventScroll: true });
      else if (drawing()) focus(drawing().work.focusKey, drawing().work);
      else drawTabs.get('')?.firstElementChild.focus();
    });
    on(root, 'keydown', (event) => {
      if (dialog.open) return;
      const key = event.key.toLowerCase();
      if (((event.ctrlKey || event.metaKey) && key === 'tab') || (event.altKey && ['pageup', 'pagedown'].includes(key))) {
        event.preventDefault();
        cycleDrawing(event.shiftKey || key === 'pageup');
      }
    }, { capture: true });
    on(root, 'keydown', (event) => {
      if (event.defaultPrevented || dialog.open || root.querySelector('dialog[open]')) return;
      const doc = drawing();
      const target = event.target;
      const modified = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const textField = target.matches('input, textarea, [contenteditable]:not([contenteditable="false"])');
      const tablist = target.closest('[role="tablist"]');
      let run;
      if (tablist && target.role === 'tab' && !modified && ['arrowleft', 'arrowright', 'home', 'end'].includes(key)) {
        const tabs = [...tablist.querySelectorAll('[role="tab"]')];
        const at = tabs.indexOf(target);
        const next = tabs[key === 'home' ? 0 : key === 'end' ? tabs.length - 1 : (at + tabs.length + (key === 'arrowleft' ? -1 : 1)) % tabs.length];
        if (next) run = () => { next.click(); if (tablist !== $('drawing-tabs')) next.focus(); };
      } else if (modified && key === 'o') run = () => action('open');
      else if (modified && key === 'n') run = () => action('new');
      else if (modified && doc && key === 's') run = () => action(event.shiftKey ? 'saveas' : 'save');
      else if (modified && doc && key === 'p') run = () => action('plot');
      else if (modified && doc && key === '3') run = () => command('TOOLPALETTES');
      else if (modified && doc && key === '9') run = () => {
        $('command-area').hidden = !$('command-area').hidden;
        focus($('command-area').hidden && doc.work.workspace === 'paper' ? 'paper-viewport' : 'command-input');
      };
      else if (modified && doc && !textField && (key === 'z' || key === 'y')) run = () => action(key === 'y' || event.shiftKey ? 'redo' : 'undo');
      else if (doc && key === 'f2') run = () => { $('command-area').hidden = false; showHistory(); };
      else if (doc && key === 'f3') run = () => command('OSNAP');
      else if (doc && key === 'f7') run = () => command('GRID');
      else if (doc && key === 'f8') run = () => command('ORTHO');
      else if (doc && key === 'f9') run = () => command('SNAP');
      else if (key === 'escape') {
        if (!$('application-menu').hidden) run = () => { applicationMenu(false); root.querySelector('[data-action="menu"]').focus(); };
        else if (historyOpen) run = showHistory;
        else if (target.closest('#drafting-properties') && root.clientWidth <= 710 && !doc?.work.pending && !textField) run = () => { action('properties'); $('properties-toggle').focus(); };
        else if (doc) run = () => command('CANCEL');
      } else if (key === 'f1') run = help;
      if (run) { event.preventDefault(); run(); }
    });

    $('command-area').hidden = false;
    $('command-history').hidden = true;
    $('ribbon-body').hidden = false;
    applicationMenu(false);
    note('');
    render();
    return {
      remember,
      resume() {
        const doc = drawing();
        if (doc) focus(doc.work.focusKey, doc.work);
        else if (startFocus?.isConnected) startFocus.focus();
        else drawTabs.get('')?.firstElementChild.focus();
      },
      requestClose(complete) {
        if (importing) { note('The selected drawing is still opening. Close the window after it finishes.'); return; }
        remember();
        const documents = Object.values(store.snapshot().drawings);
        const unfinished = documents.filter((doc) => doc.dirty || Loom.documents.hasUnfinishedWork(doc));
        const finish = (keepRecovery) => {
          for (const doc of documents) store.close(doc.id, { discard: true, keepRecovery: keepRecovery && unfinished.includes(doc) });
          complete();
        };
        if (!unfinished.length) finish(false);
        else modal('Close the Loom Card window?', [paragraph(`Unfinished work: ${unfinished.map(({ name }) => name).join(', ')}.`), paragraph('Keep recovery copies to reopen these revisions, or cancel and save individual drawings before closing.')], [
          ['Keep Recovery Copies', () => finish(true), true], ['Discard', () => finish(false)], ['Cancel'],
        ]);
      },
      dispose() {
        disposed = true;
        events.abort();
        compact.disconnect();
        unsubscribe();
        drafting.dispose();
        paper.dispose();
        libraryVisibility.disconnect();
        library.dispose();
        if (dialog.open) dialog.close();
        for (const id of ['drawing-tabs', 'ribbon-tabs', 'recent-drawings', 'layout-tabs', 'shell-ribbon', 'command-history']) $(id).replaceChildren();
        delete $('shell-ribbon').dataset.tab;
        input.value = '';
        const toggle = root.querySelector('[data-action="ribbon"]');
        toggle.setAttribute('aria-expanded', 'true');
        toggle.setAttribute('aria-label', 'Collapse ribbon');
        toggle.textContent = '⌃';
        root.querySelector('[data-action="history"]').setAttribute('aria-expanded', 'false');
        root.querySelector('[data-action="history"]').textContent = '⌃';
      },
    };
  }

  function mountPearl() {
    const window = $('pearl-window');
    const desktop = window.parentElement;
    const launcher = $('pearl-launcher');
    const titlebar = $('pearl-titlebar');
    const maximize = window.querySelector('[data-host="maximize"]');
    const params = new URLSearchParams(location.search);
    const embedded = self !== parent && params.get('studio') === '1' && Boolean(params.get('instance')) && Boolean(globalThis.StudioApp?.connect);
    const store = Loom.documents.create();
    let app;
    let maximized = true;
    let offset = null;
    let drag;
    function setMaximized(value) {
      maximized = value;
      window.dataset.maximized = String(value);
      maximize.setAttribute('aria-label', value ? 'Restore Loom Card window size' : 'Maximize Loom Card');
      maximize.title = value ? 'Restore window size' : 'Maximize';
      maximize.textContent = value ? '❐' : '□';
    }
    function open() {
      window.hidden = false;
      launcher.hidden = true;
      if (!app) app = mount(store, window);
      if (!desktop.hasAttribute('data-studio-embedded') && (!embedded || document.hasFocus())) app.resume();
    }
    function park(closed) {
      window.hidden = true;
      launcher.hidden = false;
      $('pearl-launcher-state').textContent = closed ? 'Open drafting study' : 'Restore minimized window';
      launcher.focus();
    }
    function position(x, y) {
      offset = [Math.max(0, Math.min(desktop.clientWidth - window.offsetWidth, x)), Math.max(0, Math.min(desktop.clientHeight - window.offsetHeight, y))];
      window.style.setProperty('--pearl-x', `${offset[0]}px`);
      window.style.setProperty('--pearl-y', `${offset[1]}px`);
    }
    launcher.addEventListener('click', open);
    window.addEventListener('click', (event) => {
      switch (event.target.closest('[data-host]')?.dataset.host) {
        case 'minimize': app.remember(); park(false); break;
        case 'maximize':
          setMaximized(!maximized);
          if (!maximized && offset) position(...offset);
          break;
        case 'close': app.requestClose(() => { app.dispose(); app = null; park(true); }); break;
      }
    });
    titlebar.addEventListener('dblclick', (event) => {
      if (!event.target.closest('button')) maximize.click();
    });
    titlebar.addEventListener('pointerdown', (event) => {
      if (maximized || event.button !== 0 || event.target.closest('button')) return;
      const { left, top } = window.getBoundingClientRect();
      drag = [event.pointerId, event.clientX - left, event.clientY - top];
      titlebar.setPointerCapture(event.pointerId);
    });
    titlebar.addEventListener('pointermove', (event) => {
      if (drag?.[0] !== event.pointerId) return;
      const { left, top } = desktop.getBoundingClientRect();
      position(event.clientX - left - drag[1], event.clientY - top - drag[2]);
    });
    titlebar.addEventListener('lostpointercapture', () => { drag = null; });
    new ResizeObserver(() => { if (!maximized && offset && !window.hidden) position(...offset); }).observe(desktop);
    setMaximized(true);
    open();
    if (embedded) {
      StudioApp.connect({
        id: 'loom-card',
        onState({ active, visible }) {
          desktop.setAttribute('data-studio-embedded', '');
          desktop.removeAttribute('aria-label');
          if (!active || !visible) app?.remember();
          window.inert = !active || !visible;
        },
      });
    }
  }

  mountPearl();
})();
