(() => {
  'use strict';
  const session = window.captureSession;
  const viewer = window.imageViewer;
  const byId = id => document.getElementById(id);
  const all = selector => document.querySelectorAll(selector);
  const workspace = byId('workspace');
  const filmstrip = byId('filmstrip');
  const grid = byId('cull-grid');
  const proxy = byId('proxy-image');
  const tags = new Map([['', 'None'], ['red', 'Red'], ['orange', 'Orange'], ['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['pink', 'Pink'], ['purple', 'Purple']]);
  const shortcutIcons = { capture: 'camera', selects: 'selects', output: 'output', trash: 'trash' };
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const documentViews = new Map();
  let activeDocument = session.currentDocument();
  let view = documentView(activeDocument);
  let selected = null;
  let presented;
  let loaded = Promise.resolve();
  let visible = [];
  let proofing = false;
  let cullMode = '';
  let cullGroup = '';
  let panel = 'adjust';
  let advance = 'off';

  function documentView(doc) {
    if (!documentViews.has(doc.id)) documentViews.set(doc.id, {
      collection: doc.collectionId, last: new Map(), filters: new Map(), sort: 'sequence', descending: false,
      captureTo: 'capture', followCapture: true, compare: null
    });
    return documentViews.get(doc.id);
  }

  function filters() {
    if (!view.filters.has(view.collection)) view.filters.set(view.collection, { query: '', rating: '', tag: '' });
    return view.filters.get(view.collection);
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  }

  function options(control, items, value) {
    control.replaceChildren(...items.map(([id, name]) => new Option(name, id)));
    control.value = value ?? items[0]?.[0] ?? '';
  }

  function report(text) { byId('status').textContent = text; }
  function isOutput(variant) { return variant?.shot.kind === 'output'; }
  function isEditable(variant) { return variant && !isOutput(variant) && variant.folderId !== 'trash'; }
  function collectionName(id) {
    const collection = session.collections().find(item => item.id === id);
    return shortcutIcons[id] ? `${collection?.name ?? 'Capture'} Folder` : collection?.name ?? 'All Images';
  }
  function variantName(variant) { return `${variant.shot.title} · Variant ${variant.number}`; }
  function ingestDestinations() {
    if (activeDocument.kind === 'catalog') return [['capture', 'Catalog · All Images']];
    return ['capture', 'selects'].map(id => [id, collectionName(id)]);
  }
  function collectionRow(collection, iconName, label = collection.name) {
    const row = element('button', 'tree-row');
    row.type = 'button';
    row.dataset.collection = collection.id;
    row.setAttribute('aria-current', String(view.collection === collection.id));
    row.append(icon(iconName), element('span', '', label), element('span', 'count', session.entries(collection.id).length));
    return row;
  }

  function renderLibrary() {
    const collections = session.collections();
    const folders = collections.filter(item => item.kind === 'folder');
    const albums = collections.filter(item => item.kind === 'album' || item.kind === 'smart');
    byId('session-title').textContent = `${activeDocument.name} — ${activeDocument.kind === 'session' ? 'Session' : 'Catalog'}`;
    byId('session-name').textContent = `Session: ${activeDocument.name}`;
    byId('catalog-name').textContent = `Catalog: ${activeDocument.name}`;
    if (activeDocument.kind === 'session') {
      byId('shortcut-list').replaceChildren(...Object.keys(shortcutIcons).flatMap(id => {
        const folder = folders.find(item => item.id === id);
        return folder ? [collectionRow(folder, shortcutIcons[id], collectionName(id))] : [];
      }));
      byId('album-list').replaceChildren(...albums.map(item => collectionRow(item, 'album')));
      byId('folder-list').replaceChildren(...folders.map(item => collectionRow(item, 'folder')));
    } else {
      byId('catalog-list').replaceChildren(...albums.filter(item => item.kind === 'smart').concat(folders).map(item => collectionRow(item, shortcutIcons[item.id] || 'album', shortcutIcons[item.id] ? collectionName(item.id) : item.name)));
      byId('catalog-albums').replaceChildren(...albums.filter(item => item.kind === 'album').map(item => collectionRow(item, 'album')));
    }
    byId('recent-documents').replaceChildren(...session.documents().map(doc => {
      const button = element('button', '', `${doc.name} (${doc.kind === 'session' ? 'Session' : 'Catalog'})`);
      button.type = 'button';
      button.dataset.document = doc.id;
      button.disabled = doc.id === activeDocument.id;
      return button;
    }));
    options(byId('capture-destination'), ingestDestinations(), view.captureTo);
    byId('follow-capture').checked = view.followCapture;
  }

  const filterPanels = ['library-filters', 'catalog-filters', 'cull-filters'].map(id => {
    const rating = element('select');
    const tag = element('select');
    options(rating, [['', 'All ratings'], ['0', 'Unrated'], ...[1, 2, 3, 4, 5].map(n => [String(n), `${n} ${n === 1 ? 'star' : 'stars'} and up`])]);
    options(tag, [['', 'All color tags'], ['untagged', 'Untagged'], ...[...tags].slice(1)]);
    const mounts = [rating, tag].map((control, index) => {
      const label = element('label', '', index ? 'Color Tag' : 'Rating');
      label.append(control);
      const field = index ? 'tag' : 'rating';
      control.addEventListener('change', () => {
        filters()[field] = control.value;
        refresh();
      });
      return label;
    });
    const reset = element('button', '', 'Clear Filters');
    reset.type = 'button';
    reset.dataset.action = 'clear-filters';
    byId(id).append(...mounts, reset);
    return { rating, tag, reset };
  });
  options(byId('color-tag'), [...tags]);

  function renderFilters() {
    const filter = filters();
    byId('search').value = filter.query;
    byId('sort').value = view.sort;
    byId('sort-direction').setAttribute('aria-pressed', String(view.descending));
    const activeFilters = Number(Boolean(filter.rating)) + Number(Boolean(filter.tag));
    byId('browser-filter').classList.toggle('is-filtered', activeFilters > 0);
    byId('browser-filter').textContent = activeFilters ? `Filters (${activeFilters})` : 'Filters';
    byId('sort-direction').textContent = view.descending ? '↓' : '↑';
    for (const { rating, tag, reset } of filterPanels) {
      rating.value = filter.rating;
      tag.value = filter.tag;
      reset.disabled = !filter.query && !filter.rating && !filter.tag;
    }
  }

  function renderClassification() {
    byId('classification').hidden = !isEditable(selected);
    for (const button of byId('rating').children) {
      const value = Number(button.dataset.rating);
      const filled = Boolean(value && value <= selected?.rating);
      button.classList.toggle('is-lit', filled);
      button.textContent = value ? (filled ? '★' : '☆') : '×';
      button.setAttribute('aria-pressed', String(value === selected?.rating));
    }
    byId('color-tag').value = selected?.tag ?? '';
  }

  const thumbPreviews = new WeakMap();
  function setThumbSource(image, variant, adjusted) {
    const source = variant.shot.src;
    image.src = source;
    if (!adjusted || isOutput(variant) || (!variant.edit && !variant.initialExposure)) return;
    let preview = thumbPreviews.get(variant);
    if (preview?.url) {
      image.src = preview.url;
      return;
    }
    if (!preview) {
      preview = {};
      thumbPreviews.set(variant, preview);
      preview.job = viewer.renderForExport(variant, { width: 160, mime: 'image/jpeg', quality: .72 }).then(blob => {
        if (thumbPreviews.get(variant) === preview) preview.url = URL.createObjectURL(blob);
      }).catch(() => {});
    }
    preview.job.then(() => {
      if (image.isConnected && preview.url && thumbPreviews.get(variant) === preview) image.src = preview.url;
    });
  }

  function thumbnail(variant, adjusted = false) {
    const button = element('button', 'thumbnail');
    button.type = 'button';
    button.dataset.variant = variant.id;
    const label = isOutput(variant) ? variant.shot.fileName : variantName(variant);
    button.title = label;
    button.setAttribute('aria-label', `${label}${variant.rating ? `, ${variant.rating} ${variant.rating === 1 ? 'star' : 'stars'}` : ''}${variant.tag ? `, ${tags.get(variant.tag)} tag` : ''}`);
    button.setAttribute('aria-pressed', String(variant === selected));
    const preview = element('span', 'thumbnail-preview');
    const image = element('img');
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    setThumbSource(image, variant, adjusted);
    preview.append(image);
    if (!isOutput(variant)) preview.append(element('span', 'variant-number', variant.number));
    const info = element('span', 'thumbnail-info');
    const marks = element('span', 'thumbnail-marks', '★'.repeat(variant.rating));
    marks.setAttribute('aria-hidden', 'true');
    if (variant.tag) {
      const chip = element('span', 'tag-chip');
      chip.style.setProperty('--tag', variant.tag);
      marks.append(chip);
    }
    if (variant.edit && adjusted && !isOutput(variant)) marks.append(element('span', 'edited-mark', '≋'));
    info.append(element('span', 'thumbnail-name', variant.shot.fileName), marks);
    button.append(preview, info);
    return button;
  }

  function stepGroups(entries) {
    const groups = new Map();
    for (const variant of entries) {
      const name = variant.shot.group || 'Ungrouped';
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(variant);
    }
    return groups;
  }

  function renderBrowser() {
    const entries = session.entries(view.collection);
    const { query, rating, tag } = filters();
    const search = query.trim().toLowerCase();
    const allowed = entries.filter(variant => {
      const shot = variant.shot;
      return (!search || `${shot.title} ${shot.fileName} ${shot.group || ''}`.toLowerCase().includes(search)) &&
        (!rating || (rating === '0' ? !variant.rating : variant.rating >= Number(rating))) &&
        (!tag || (tag === 'untagged' ? !variant.tag : variant.tag === tag));
    });
    const comparators = {
      name: (a, b) => collator.compare(a.shot.fileName, b.shot.fileName) || a.number - b.number,
      rating: (a, b) => a.rating - b.rating,
      tag: (a, b) => collator.compare(tags.get(a.tag) ?? '', tags.get(b.tag) ?? '')
    };
    if (view.sort !== 'sequence') allowed.sort(comparators[view.sort]);
    if (view.descending) allowed.reverse();
    const grouped = Boolean(cullMode && byId('group-shots').checked);
    const groups = grouped ? stepGroups(allowed) : new Map();
    if (cullGroup && !groups.has(cullGroup)) cullGroup = '';
    visible = cullGroup ? groups.get(cullGroup) : grouped ? [...groups.values()].flat() : allowed;
    const remembered = view.last.get(view.collection);
    selected = visible.find(variant => variant.id === remembered) ?? visible[0] ?? null;
    if (selected && !remembered) view.last.set(view.collection, selected.id);
    byId('browser-collection').textContent = collectionName(view.collection);
    byId('browser-count').textContent = visible.length === entries.length ? String(entries.length) : `${visible.length} / ${entries.length}`;
    filmstrip.replaceChildren(...visible.map(variant => thumbnail(variant, !cullMode)));
    if (!cullMode) {
      grid.replaceChildren();
      return;
    }
    byId('cull-groups').replaceChildren(...[...groups].map(([name, members]) => {
      const button = element('button', 'tree-row');
      button.type = 'button';
      button.dataset.group = name;
      button.setAttribute('aria-current', String(cullGroup === name));
      button.append(icon('album'), element('span', '', name), element('span', 'count', members.length));
      return button;
    }));
    if (groups.size) {
      const button = element('button', 'tree-row');
      button.type = 'button';
      button.dataset.group = '';
      button.setAttribute('aria-current', String(!cullGroup));
      button.append(icon('grid'), element('span', '', 'All Groups'), element('span', 'count', allowed.length));
      byId('cull-groups').prepend(button);
    }
    if (cullMode !== 'grid') {
      grid.replaceChildren();
      return;
    }
    const sections = grouped ? (cullGroup ? new Map([[cullGroup, visible]]) : groups) : new Map([['', visible]]);
    grid.replaceChildren(...[...sections].map(([name, members]) => {
      const section = element('section', 'grid-group');
      if (name) {
        const title = element('h3', '', name);
        title.append(element('span', '', members.length));
        section.append(title);
      }
      const shots = element('div', 'grid-shots');
      shots.append(...members.map(variant => thumbnail(variant)));
      section.append(shots);
      return section;
    }));
  }

  function renderPanel() {
    const isLibrary = panel === 'library';
    const isCatalog = activeDocument.kind === 'catalog';
    byId('library-panel').hidden = !isLibrary || isCatalog;
    byId('catalog-panel').hidden = !isLibrary || !isCatalog;
    byId('tether-panel').hidden = panel !== 'tether';
    byId('tools').hidden = Boolean(cullMode);
    byId('cull-tools').hidden = !cullMode;
    for (const button of all('[data-panel]')) button.setAttribute('aria-pressed', String(button.dataset.panel === panel));
    viewer.panel(panel);
  }

  function setPanel(name, restore = false) {
    panel = name;
    renderPanel();
    if (!restore || name === 'library' || name === 'tether' || !isEditable(selected) || proofing) return;
    const target = selected;
    const origin = document.activeElement;
    if (!viewer.focusSaved()) loaded.then(() => {
      if (selected === target && panel === name && document.activeElement === origin) viewer.focusSaved();
    });
  }

  // The Viewer owns adjustments. The shell only swaps which surface is visible.
  const surfaces = new WeakMap();
  function clearPreview(image) {
    const request = surfaces.get(image);
    if (request?.url) URL.revokeObjectURL(request.url);
    surfaces.delete(image);
    image.hidden = true;
  }

  function encodedPreview(image, key, getBlob, alt, onError) {
    if (surfaces.get(image)?.key === key) return;
    clearPreview(image);
    const request = { key, url: null };
    surfaces.set(image, request);
    getBlob().then(blob => {
      if (surfaces.get(image) !== request) return;
      request.url = URL.createObjectURL(blob);
      image.src = request.url;
      image.alt = alt;
      image.hidden = false;
    }).catch(() => {
      if (surfaces.get(image) !== request) return;
      surfaces.delete(image);
      onError();
    });
  }

  const version = new WeakMap();
  const pixelVersion = variant => version.get(variant) ?? 0;
  function readRecipe() {
    const format = byId('export-form').elements.recipe.value;
    const width = Number(byId('export-width').value) || undefined;
    const quality = format === 'jpeg' ? Number(byId('export-quality').value) / 100 : undefined;
    return { width, mime: `image/${format}`, quality };
  }

  function recipeLabel(recipe) { return `${recipe.mime === 'image/jpeg' ? 'JPEG' : 'PNG'} · ${recipe.width ? `${recipe.width} px` : 'Original size'}`; }
  function previewKey(variant, recipe) { return JSON.stringify([activeDocument.id, variant.id, pixelVersion(variant), recipe]); }

  function renderReference(show) {
    const frame = byId('compare-reference');
    const image = byId('compare-reference-image');
    const pinned = view.compare && session.get(view.compare);
    frame.hidden = !(show && pinned);
    byId('unpin-compare').hidden = !pinned;
    if (frame.hidden) {
      clearPreview(image);
      return;
    }
    const recipe = { width: 1200, mime: 'image/png' };
    byId('compare-reference-label').textContent = `Compare · ${variantName(pinned)}`;
    encodedPreview(image, previewKey(pinned, recipe), () => viewer.renderForExport(pinned, recipe), `Compare variant: ${pinned.shot.alt}`, () => {
      byId('compare-reference-label').textContent = 'Compare preview could not be rendered';
    });
  }

  function showSurface() {
    const editable = isEditable(selected);
    const output = isOutput(selected);
    const culling = Boolean(cullMode);
    const showingProof = Boolean(proofing && editable && !culling);
    const plainPreview = selected && (cullMode === 'viewer' || (!culling && !editable));
    const stage = byId('viewport');
    workspace.dataset.mode = culling ? `cull-${cullMode}` : 'edit';
    workspace.dataset.preview = showingProof ? 'proof' : '';
    stage.dataset.surface = plainPreview || showingProof ? 'proxy' : culling ? 'grid' : selected ? 'edit' : 'empty';
    byId('edit-strip').hidden = culling;
    byId('cull-strip').hidden = !culling;
    byId('cull').setAttribute('aria-pressed', String(culling));
    byId('cull-grid-button').setAttribute('aria-pressed', String(cullMode === 'grid'));
    byId('cull-viewer-button').setAttribute('aria-pressed', String(cullMode === 'viewer'));
    byId('cull-size').disabled = cullMode !== 'grid';
    grid.hidden = cullMode !== 'grid' || !selected;
    byId('editing-tools').hidden = culling || !editable || showingProof;
    byId('compare').hidden = culling || !editable || showingProof;
    byId('proof').hidden = culling;
    byId('proof').setAttribute('aria-pressed', String(showingProof));
    for (const control of all('input[name="mode"], .view-menu button[data-compare]')) control.disabled = culling || !editable || showingProof;
    byId('viewer-layer').hidden = !editable || showingProof;
    byId('readout').hidden = !editable || showingProof;
    byId('zoom').hidden = !editable || showingProof;
    byId('zoom').labels[0].hidden = !editable || showingProof;
    byId('download-output').hidden = !output || culling;
    byId('proof-label').hidden = !showingProof && (editable || !selected);
    byId('proof-label').textContent = output ? 'Output' : 'Trash';
    byId('empty-viewer').hidden = Boolean(selected);
    byId('empty-viewer').textContent = session.entries(view.collection).length ? 'No images match the current filters.' : `No images in ${collectionName(view.collection)}.`;
    byId('viewer-file').textContent = selected ? isOutput(selected) ? selected.shot.fileName : `${selected.shot.fileName} · ${selected.number}` : '';
    byId('viewer-iso').textContent = selected?.shot.iso || '—';
    byId('viewer-shutter').textContent = selected?.shot.shutter || '—';
    byId('viewer-aperture').textContent = selected?.shot.aperture || '—';

    if (showingProof) {
      const target = selected;
      const recipe = readRecipe();
      byId('proof-label').textContent = `Proof · ${recipeLabel(recipe)}`;
      encodedPreview(proxy, previewKey(target, recipe), () => viewer.renderForExport(target, recipe), `Recipe proof: ${target.shot.alt}`, () => {
        proofing = false;
        showSurface();
        report('Recipe proof could not be rendered. The variant is unchanged.');
      });
    } else {
      if (surfaces.has(proxy)) clearPreview(proxy);
      proxy.hidden = !plainPreview;
      if (plainPreview && proxy.getAttribute('src') !== selected.shot.src) proxy.src = selected.shot.src;
      if (plainPreview) proxy.alt = selected.shot.alt;
    }
    const next = editable ? selected : null;
    if (next !== presented) {
      presented = next;
      loaded = Promise.resolve(viewer.select(next));
    }
    const showSourceSize = culling || !editable || showingProof;
    byId('viewer-size').hidden = showSourceSize;
    byId('proxy-size').hidden = !showSourceSize;
    byId('zoom-level').hidden = showSourceSize;
    if (showSourceSize) {
      const { width, height } = selected?.shot ?? {};
      byId('proxy-size').textContent = showingProof
        ? (proxy.hidden ? '' : `${proxy.naturalWidth} × ${proxy.naturalHeight}`)
        : (width && height ? `${width} × ${height}` : '');
    }
    renderReference(!culling && editable && !showingProof);
  }

  function renderSelection() {
    for (const button of all('[data-variant]')) button.setAttribute('aria-pressed', String(button.dataset.variant === selected?.id));
    for (const control of all('[data-editable]')) control.disabled = !isEditable(selected);
    const canMove = isEditable(selected) && activeDocument.kind === 'session';
    for (const control of all('[data-action="move-selects"], [data-action="organize"]')) control.hidden = !canMove;
    const canOrganize = canMove && selected.folderId !== 'selects';
    for (const control of all('[data-action="move-selects"]')) control.disabled = !canOrganize;
    byId('restore').hidden = selected?.folderId !== 'trash';
    byId('trash').hidden = selected?.folderId === 'trash';
    byId('cull').disabled = view.collection === 'output';
    renderClassification();
    showSurface();
  }

  function focusThumbnail(container = filmstrip) {
    const button = container.querySelector('[data-variant][aria-pressed="true"]');
    (button ?? filmstrip).focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function refresh({ library = false } = {}) {
    const focused = document.activeElement;
    const collectionId = focused?.dataset.collection;
    const collectionList = focused?.parentElement;
    const thumbnailRoot = focused?.dataset.variant ? (grid.contains(focused) ? grid : filmstrip) : null;
    const group = focused?.dataset.group;
    if (library) renderLibrary();
    else for (const row of all('[data-collection]')) row.setAttribute('aria-current', String(row.dataset.collection === view.collection));
    renderFilters();
    renderBrowser();
    renderSelection();
    if (collectionId && library) {
      const rows = [...all('[data-collection]')];
      const target = rows.find(node => node.dataset.collection === collectionId && node.parentElement === collectionList) ??
        rows.find(node => node.dataset.collection === collectionId && node.offsetParent);
      target?.focus({ preventScroll: true });
    } else if (thumbnailRoot) {
      focusThumbnail(thumbnailRoot.hidden ? filmstrip : thumbnailRoot);
    } else if (group != null) {
      [...byId('cull-groups').children].find(node => node.dataset.group === group)?.focus();
    }
  }

  function visit(id, variant = null, clear = false) {
    if (id === 'output') cullMode = '';
    if (view.collection !== id) cullGroup = '';
    view.collection = id;
    if (clear) view.filters.delete(id);
    if (variant) view.last.set(id, variant.id);
    renderPanel();
    refresh();
    report(`${collectionName(id)} · ${visible.length} ${visible.length === 1 ? 'image' : 'images'}`);
    filmstrip.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function choose(variant, origin, restore = true) {
    selected = variant;
    view.last.set(view.collection, variant.id);
    renderSelection();
    const stripItem = [...filmstrip.children].find(node => node.dataset.variant === variant.id);
    stripItem?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (!restore || cullMode || proofing || !isEditable(variant)) return;
    loaded.then(() => {
      if (selected === variant && document.activeElement === origin && !cullMode && !proofing) viewer.focusSaved({ onlySaved: true });
    });
  }

  function setCull(mode) {
    const wasCulling = Boolean(cullMode);
    cullMode = mode;
    if (!mode) cullGroup = '';
    renderPanel();
    refresh();
    if (!mode && wasCulling) {
      report('Returned from Cull');
      focusThumbnail();
    } else if (mode && !wasCulling) {
      byId('cull-grid-button').focus();
      report('Cull · Source previews');
    }
  }

  function classify(field, value) {
    if (!isEditable(selected) || selected[field] === value) return;
    const target = selected;
    const next = visible[visible.indexOf(target) + 1];
    target[field] = value;
    if (advance === field && next) view.last.set(view.collection, next.id);
    session.dispatchEvent(new Event('change'));
    report(field === 'rating' ? `${target.shot.title} · ${value ? `${value} ${value === 1 ? 'star' : 'stars'}` : 'Unrated'}` : `${target.shot.title} · ${value ? `${tags.get(value)} tag` : 'No color tag'}`);
  }

  session.addEventListener('change', () => {
    const doc = session.currentDocument();
    if (doc.id !== activeDocument.id) {
      activeDocument = doc;
      view = documentView(doc);
      cullMode = cullGroup = '';
      proofing = false;
      setPanel('library');
    }
    refresh({ library: true });
  });

  document.addEventListener('vieweredit', event => {
    const variant = event.detail;
    version.set(variant, pixelVersion(variant) + 1);
    const previous = thumbPreviews.get(variant);
    if (previous?.url) URL.revokeObjectURL(previous.url);
    thumbPreviews.delete(variant);
    const tile = [...filmstrip.children].find(node => node.dataset.variant === variant.id);
    if (tile && !cullMode) tile.replaceChildren(...thumbnail(variant, true).children);
    if (view.compare === variant.id || proofing) showSurface();
  });

  // Import and local capture share the same file chooser; they differ only in destination defaults.
  const importDialog = byId('import-dialog');
  const importInput = byId('import-files');
  let staged = [];
  let importContext;
  function clearStaged() {
    for (const { url } of staged) URL.revokeObjectURL(url);
    staged = [];
    importInput.value = '';
    byId('import-list').replaceChildren();
    byId('import-list').hidden = true;
    byId('import-submit').disabled = true;
  }
  function startImport(handoff) {
    importContext = { docId: activeDocument.id, follow: !handoff || view.followCapture };
    clearStaged();
    byId('import-title').textContent = handoff ? 'Receive Local Captures' : 'Import Images';
    byId('import-submit').textContent = handoff ? 'Receive' : 'Import';
    byId('import-feedback').textContent = '';
    const destinations = ingestDestinations();
    const preferred = handoff ? view.captureTo : view.collection;
    options(byId('import-destination'), destinations, destinations.some(([id]) => id === preferred) ? preferred : 'capture');
    importDialog.showModal();
    importInput.focus();
  }
  importDialog.addEventListener('close', clearStaged);
  importInput.addEventListener('change', () => {
    for (const { url } of staged) URL.revokeObjectURL(url);
    staged = Array.from(importInput.files, file => ({ file, url: URL.createObjectURL(file) }));
    const rows = staged.map(item => {
      const row = element('li');
      const label = element('label');
      const image = element('img');
      image.src = item.url;
      image.alt = '';
      item.checkbox = element('input');
      item.checkbox.type = 'checkbox';
      item.checkbox.checked = true;
      label.append(item.checkbox, image, element('span', '', item.file.name));
      row.append(label);
      return row;
    });
    byId('import-list').replaceChildren(...rows);
    byId('import-list').hidden = !rows.length;
    byId('import-submit').disabled = !rows.length;
    byId('import-feedback').textContent = '';
  });
  byId('import-list').addEventListener('change', () => { byId('import-submit').disabled = !staged.some(item => item.checkbox.checked); });
  byId('import-form').addEventListener('submit', async event => {
    event.preventDefault();
    const files = staged.filter(item => item.checkbox.checked).map(item => item.file);
    if (!files.length || importDialog.dataset.busy) return;
    const target = byId('import-destination').value;
    const { docId, follow } = importContext;
    busy(importDialog, true);
    byId('import-feedback').textContent = `Reading ${files.length} ${files.length === 1 ? 'image' : 'images'}…`;
    let result;
    try {
      result = await session.importFiles(files, target, docId);
    } catch (error) {
      byId('import-feedback').textContent = `Import failed: ${error.message}`;
    } finally {
      busy(importDialog, false);
    }
    if (!result) return;
    const { imported, rejected } = result;
    const message = `${imported.length} imported${rejected.length ? ` · Cannot open: ${rejected.join(', ')}` : ''}`;
    if (imported.length && activeDocument.id === docId && follow) {
      const collection = activeDocument.kind === 'catalog' ? 'recent-imports' : target;
      visit(collection, imported[0], true);
    }
    report(message);
    if (rejected.length) {
      clearStaged();
      byId('import-feedback').textContent = message;
      importInput.focus();
    } else {
      importDialog.close();
      if (activeDocument.id === docId && follow) focusThumbnail();
    }
  });

  function busy(dialog, value) {
    if (value) {
      dialog.dataset.busy = 'true';
      for (const control of dialog.querySelectorAll('button, input, select')) {
        if (!control.disabled) {
          control.disabled = true;
          control.dataset.locked = 'true';
        }
      }
    } else {
      delete dialog.dataset.busy;
      for (const control of dialog.querySelectorAll('[data-locked]')) {
        control.disabled = false;
        delete control.dataset.locked;
      }
    }
  }
  for (const dialog of all('dialog')) dialog.addEventListener('cancel', event => {
    if (dialog.dataset.busy) event.preventDefault();
  });

  const albumDialog = byId('album-dialog');
  let pendingAlbumVariant = null;
  function startAlbum(variant = null) {
    pendingAlbumVariant = variant;
    byId('album-title').textContent = activeDocument.kind === 'session' ? 'New Session Album' : 'New Catalog Album';
    byId('album-name').value = '';
    byId('album-feedback').textContent = '';
    albumDialog.showModal();
    byId('album-name').focus();
  }
  byId('album-form').addEventListener('submit', event => {
    event.preventDefault();
    const album = session.createAlbum(byId('album-name').value);
    if (!album) {
      byId('album-feedback').textContent = 'Enter a unique album name.';
      return;
    }
    if (pendingAlbumVariant) session.addToAlbum(album.id, pendingAlbumVariant.id);
    albumDialog.close();
    byId('album-tree').open = true;
    setPanel('library');
    visit(album.id, pendingAlbumVariant);
    focusCollection(album.id);
  });

  const organizeDialog = byId('organize-dialog');
  let organization;
  function startOrganization(type) {
    if (!isEditable(selected)) return;
    const variant = selected;
    const album = type === 'album';
    const destinations = album ? session.collections().filter(item => item.kind === 'album') :
      session.collections().filter(item => ['capture', 'selects'].includes(item.id) && item.id !== variant.folderId);
    if (album && !destinations.length) {
      startAlbum(variant);
      return;
    }
    organization = { type, variant };
    byId('organize-title').textContent = album ? 'Add to Album' : 'Move to Folder';
    byId('organize-submit').textContent = album ? 'Add' : 'Move';
    byId('organize-source').textContent = album ? variantName(variant) : `${variant.shot.fileName} and its variants`;
    options(byId('organize-destination'), destinations.map(item => [item.id, album ? item.name : collectionName(item.id)]));
    organizeDialog.showModal();
    byId('organize-destination').focus();
  }
  byId('organize-form').addEventListener('submit', event => {
    event.preventDefault();
    const target = byId('organize-destination').value;
    const { type, variant } = organization;
    organizeDialog.close();
    if (type === 'album') {
      if (session.addToAlbum(target, variant.id)) report(`Added ${variant.shot.title} to ${collectionName(target)}`);
      else report(`${variant.shot.title} is already in ${collectionName(target)}`);
    } else move(variant, target);
  });

  const documentDialog = byId('document-dialog');
  let newDocumentKind;
  function startDocument(kind) {
    newDocumentKind = kind;
    byId('document-title').textContent = kind === 'session' ? 'New Session' : 'New Catalog';
    byId('document-name').value = '';
    byId('document-feedback').textContent = '';
    documentDialog.showModal();
    byId('document-name').focus();
  }
  byId('document-form').addEventListener('submit', event => {
    event.preventDefault();
    const doc = session.createDocument(newDocumentKind, byId('document-name').value);
    if (!doc) {
      byId('document-feedback').textContent = 'Enter a unique document name.';
      return;
    }
    documentDialog.close();
    report(`Opened ${doc.name}`);
    focusCollection(view.collection);
  });

  // Export uses the actual committed recipe render. The proof and the downloaded file share the same Blob.
  const exportDialog = byId('export-dialog');
  const exportPreview = byId('export-preview');
  let exportContext;
  function startExport() {
    if (!isEditable(selected)) return;
    exportContext = { variant: selected, docId: activeDocument.id, job: null };
    byId('export-source').textContent = variantName(selected);
    byId('export-name').value = `${selected.shot.fileName.replace(/\.[^.]+$/, '')}-v${selected.number}`;
    byId('export-feedback').textContent = '';
    exportDialog.showModal();
    updateExportProof();
  }
  function updateExportProof() {
    const target = exportContext.variant;
    const recipe = readRecipe();
    const key = previewKey(target, recipe);
    byId('quality-control').hidden = recipe.mime !== 'image/jpeg';
    byId('quality-value').value = `${byId('export-quality').value}%`;
    byId('export-preview-label').textContent = `Recipe Proof · ${recipeLabel(recipe)}`;
    if (exportContext.job?.key !== key) {
      const job = { key, promise: viewer.renderForExport(target, recipe) };
      exportContext.job = job;
      encodedPreview(exportPreview, key, () => job.promise, `Recipe proof: ${target.shot.alt}`, () => {
        if (exportContext?.job === job) exportContext.job = null;
        byId('export-preview-label').textContent = 'Proof could not be rendered';
      });
    }
  }
  exportPreview.addEventListener('load', () => {
    if (exportDialog.open && exportContext) byId('export-preview-label').textContent = `Recipe Proof · ${recipeLabel(readRecipe())} · ${exportPreview.naturalWidth} × ${exportPreview.naturalHeight}`;
  });
  exportDialog.addEventListener('close', () => {
    clearPreview(exportPreview);
    exportContext = null;
    if (proofing) showSurface();
  });
  for (const control of all('[name="recipe"], #export-width, #export-quality')) control.addEventListener('change', updateExportProof);
  byId('export-quality').addEventListener('input', () => { byId('quality-value').value = `${byId('export-quality').value}%`; });
  byId('export-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (exportDialog.dataset.busy) return;
    const recipe = readRecipe();
    const { variant, docId, job } = exportContext;
    const name = byId('export-name').value.trim().replace(/\.(jpe?g|png)$/i, '').replace(/[/\\]/g, '-');
    if (!name) {
      byId('export-feedback').textContent = 'Enter a file name.';
      byId('export-name').focus();
      return;
    }
    const fileName = `${name}.${recipe.mime === 'image/png' ? 'png' : 'jpg'}`;
    busy(exportDialog, true);
    byId('export-feedback').textContent = `Rendering ${fileName}…`;
    try {
      const blob = await (job?.promise ?? viewer.renderForExport(variant, recipe));
      const output = await session.addOutput(blob, fileName, docId);
      session.download(blob, output.shot.fileName);
      exportDialog.close();
      if (activeDocument.id === docId && selected === variant) {
        proofing = false;
        setPanel('library');
        visit('output', output, true);
        report(`Exported ${output.shot.fileName} (${Math.ceil(blob.size / 1024)} KB)`);
        focusThumbnail();
      }
    } catch (error) {
      byId('export-feedback').textContent = `Export failed: ${error.message}`;
    } finally {
      busy(exportDialog, false);
    }
  });

  function focusCollection(id) {
    const row = [...all('[data-collection]')].find(node => node.dataset.collection === id && node.offsetParent);
    if (row) row.focus();
    else focusThumbnail();
  }

  function move(variant, folder) {
    if (!isEditable(variant) || !session.move(variant.id, folder)) return;
    if (folder !== 'trash') {
      visit(folder, variant, true);
      focusThumbnail();
    }
    report(`Moved ${variant.shot.fileName} to ${collectionName(folder)}`);
  }

  function makeVariant(clone) {
    if (!isEditable(selected)) return;
    const variant = clone ? session.clone(selected.id) : session.newVariant(selected.id);
    if (!variant) return;
    const target = session.entries(view.collection).includes(variant) ? view.collection : variant.folderId;
    visit(target, variant, true);
    report(`${clone ? 'Cloned adjustments to' : 'Created'} Variant ${variant.number} · ${variant.shot.title}`);
    focusThumbnail();
  }

  const actions = {
    import: () => startImport(false),
    handoff: () => startImport(true),
    'open-capture-destination': () => { visit(activeDocument.kind === 'catalog' ? 'all' : view.captureTo); focusThumbnail(); },
    export: startExport,
    proof: () => { proofing = !proofing; showSurface(); },
    cull: () => setCull(cullMode ? '' : 'grid'),
    'cull-grid': () => setCull('grid'),
    'cull-viewer': () => setCull('viewer'),
    'new-variant': () => makeVariant(false),
    'clone-variant': () => makeVariant(true),
    'pin-compare': () => { view.compare = selected.id; showSurface(); report(`Compare reference: ${variantName(selected)}`); },
    'unpin-compare': () => { view.compare = null; showSurface(); report('Compare reference cleared'); focusThumbnail(); },
    'move-selects': () => move(selected, 'selects'),
    'organize': () => startOrganization('move'),
    'add-to-album': () => startOrganization('album'),
    trash: () => move(selected, 'trash'),
    restore: () => {
      const variant = selected;
      if (variant && session.restore(variant.id)) report(`Restored ${variant.shot.fileName} to ${collectionName(variant.folderId)}`);
    },
    album: () => startAlbum(),
    'new-session': () => startDocument('session'),
    'new-catalog': () => startDocument('catalog'),
    'download-output': () => session.download(selected.blob, selected.shot.fileName),
    reverse: () => { view.descending = !view.descending; refresh(); },
    filters: () => {
      if (!cullMode) setPanel('library');
      const filterId = cullMode ? 'cull-filters' : activeDocument.kind === 'catalog' ? 'catalog-filters' : 'library-filters';
      byId(filterId).querySelector('select').focus();
    },
    'clear-filters': () => {
      view.filters.delete(view.collection);
      refresh();
      byId('search').focus();
    }
  };

  document.addEventListener('click', event => {
    const target = event.target.closest('button');
    for (const menu of all('.command-menu[open]')) {
      if (!menu.contains(event.target)) menu.open = false;
      else if (target && !target.disabled) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    }
    if (!target || target.disabled) return;
    const data = target.dataset;
    if (data.close != null) target.closest('dialog').close();
    else if (data.action) actions[data.action]();
    else if (data.panel) setPanel(data.panel, true);
    else if (data.collection) visit(data.collection);
    else if (data.document) {
      const doc = session.openDocument(data.document);
      if (doc) {
        report(`Opened ${doc.name}`);
        focusCollection(view.collection);
      }
    } else if (data.group != null) {
      cullGroup = data.group;
      refresh();
    } else if (data.variant) {
      const variant = visible.find(item => item.id === data.variant);
      if (variant) {
        target.focus({ preventScroll: true });
        choose(variant, target);
      }
    } else if (data.rating != null) classify('rating', Number(data.rating));
  });
  grid.addEventListener('dblclick', event => {
    if (event.target.closest('[data-variant]')) {
      setCull('viewer');
      byId('cull-viewer-button').focus();
    }
  });
  byId('search').addEventListener('input', event => { filters().query = event.target.value; refresh(); });
  byId('sort').addEventListener('change', event => { view.sort = event.target.value; refresh(); });
  byId('group-shots').addEventListener('change', () => { cullGroup = ''; refresh(); });
  byId('color-tag').addEventListener('change', event => classify('tag', event.target.value));
  byId('capture-destination').addEventListener('change', event => { view.captureTo = event.target.value; });
  byId('follow-capture').addEventListener('change', event => { view.followCapture = event.target.checked; });
  byId('cull-size').addEventListener('input', event => { grid.style.setProperty('--cull-size', `${event.target.value}px`); });
  proxy.addEventListener('load', () => {
    if (workspace.dataset.preview === 'proof' && !proxy.hidden) byId('proxy-size').textContent = `${proxy.naturalWidth} × ${proxy.naturalHeight}`;
  });
  const placements = [...all('[name="placement"]')];
  const narrow = matchMedia('(max-width: 760px)');
  let placement = 'below';
  function renderPlacement() {
    const active = narrow.matches ? 'below' : placement;
    workspace.dataset.placement = active;
    for (const choice of placements) {
      choice.checked = choice.value === active;
      choice.disabled = narrow.matches && choice.value === 'right';
      choice.parentElement.title = choice.disabled ? 'Requires a wider window' : '';
    }
  }
  for (const choice of placements) choice.addEventListener('change', () => {
    placement = choice.value;
    renderPlacement();
  });
  narrow.addEventListener('change', renderPlacement);
  renderPlacement();
  for (const choice of all('[name="advance"]')) choice.addEventListener('change', () => { advance = choice.value; });
  document.addEventListener('keydown', event => {
    const menu = document.querySelector('.command-menu[open]');
    if (event.key === 'Escape' && menu) {
      menu.open = false;
      menu.querySelector('summary').focus();
      return;
    }
    if (document.querySelector('dialog[open]') || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, select, textarea, [contenteditable]')) return;
    if (event.key === 'Escape' && cullMode) {
      event.preventDefault();
      setCull('');
    } else if (/^[0-5]$/.test(event.key) && isEditable(selected)) {
      event.preventDefault();
      classify('rating', Number(event.key));
    } else if ((cullMode || filmstrip.contains(event.target)) && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const index = visible.indexOf(selected) + (event.key === 'ArrowRight' ? 1 : -1);
      if (visible[index]) {
        event.preventDefault();
        choose(visible[index], event.target, false);
        focusThumbnail(grid.contains(event.target) && !grid.hidden ? grid : filmstrip);
      }
    }
  });

  refresh({ library: true });
  renderPanel();
  report(`${visible.length} images · Capture Folder`);
})();
