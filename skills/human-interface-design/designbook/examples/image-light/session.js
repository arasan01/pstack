(() => {
  const session = new EventTarget();
  const folders = [
    { id: 'capture', name: 'Capture', kind: 'folder' },
    { id: 'selects', name: 'Selects', kind: 'folder' },
    { id: 'output', name: 'Output', kind: 'folder' },
    { id: 'trash', name: 'Trash', kind: 'folder' },
  ];
  const smartAlbums = [
    { id: 'all', name: 'All Images', kind: 'smart' },
    { id: 'five-stars', name: 'Five Stars', kind: 'smart' },
  ];
  const catalogFolders = folders.filter(folder => folder.id !== 'capture' && folder.id !== 'selects');
  const catalogAlbums = [smartAlbums[0], { id: 'recent-imports', name: 'Recent Imports', kind: 'smart' }, smartAlbums[1]];
  const documentStates = new Map();
  let active;
  let serial = 0;
  const change = () => session.dispatchEvent(new Event('change'));
  const extensionOf = name => name.match(/(?<=.)\.[^.]+$/)?.[0] ?? '';

  function makeDocument(id, kind, name) {
    const info = { id, kind, name, collectionId: kind === 'catalog' ? 'all' : 'capture' };
    const state = { info, originals: new Map(), albums: new Map(), recentImport: new Set() };
    documentStates.set(id, state);
    return state;
  }

  function documents() {
    return Array.from(documentStates.values(), state => state.info).reverse();
  }

  function openDocument(id) {
    const state = documentStates.get(id);
    if (!state) return null;
    if (active !== state) {
      documentStates.delete(id);
      documentStates.set(id, state);
      active = state;
      change();
    }
    return state.info;
  }

  function createDocument(kind, name) {
    name = name.trim();
    if (kind !== 'session' && kind !== 'catalog') return null;
    if (!name || documents().some(doc => doc.kind === kind && doc.name.toLowerCase() === name.toLowerCase())) return null;
    const { info } = makeDocument(`document-${++serial}`, kind, name);
    return openDocument(info.id);
  }

  function recordFor(variantId) {
    return active.originals.get(variantId.slice(0, variantId.lastIndexOf(':')));
  }

  function get(variantId) {
    if (typeof variantId !== 'string') return undefined;
    const number = Number(variantId.slice(variantId.lastIndexOf(':') + 1));
    const variant = recordFor(variantId)?.variants[number - 1];
    return variant?.id === variantId ? variant : undefined;
  }

  function addVariant(record, { rating = 0, tag = '', edit = null, initialExposure } = {}) {
    const number = record.variants.length + 1;
    const variant = {
      id: `${record.shot.id}:${number}`, number, shot: record.shot,
      get folderId() { return record.folderId; },
      get blob() { return record.blob; },
      rating, tag, edit, view: null,
    };
    if (initialExposure !== undefined) variant.initialExposure = initialExposure;
    record.variants.push(variant);
    return variant;
  }

  function addOriginal(state, shot, folderId, { rating, blob, initialExposure } = {}) {
    const record = { shot, folderId, blob, variants: [] };
    state.originals.set(shot.id, record);
    return addVariant(record, { rating, initialExposure });
  }

  function collections() {
    const { albums, originals, info } = active;
    const catalog = info.kind === 'catalog';
    const groups = new Map();
    for (const { shot, folderId } of originals.values()) {
      if (shot.group && folderId !== 'trash' && !groups.has(shot.group)) {
        groups.set(shot.group, { id: `group:${shot.group}`, name: shot.group, kind: 'group' });
      }
    }
    return [
      ...(catalog ? catalogAlbums : folders),
      ...(catalog ? catalogFolders : smartAlbums),
      ...Array.from(albums.values(), album => album.collection),
      ...groups.values(),
    ];
  }

  function entries(collectionId = active.info.collectionId) {
    const { originals, albums, recentImport } = active;
    const album = albums.get(collectionId);
    const group = collectionId.startsWith('group:') ? collectionId.slice(6) : null;
    const result = [];
    for (const { shot, folderId, variants } of originals.values()) {
      if (folderId === collectionId) {
        result.push(...variants);
      } else if (folderId === 'capture' || folderId === 'selects') {
        if (collectionId === 'all' || (group !== null && group === shot.group) ||
          (collectionId === 'recent-imports' && recentImport.has(shot.id))) {
          result.push(...variants);
        } else if (collectionId === 'five-stars' || album) {
          for (const variant of variants) {
            if (album ? album.members.has(variant.id) : variant.rating === 5) result.push(variant);
          }
        }
      }
    }
    return result;
  }

  function makeVariant(variantId, useAdjustments) {
    const source = get(variantId);
    if (!source || source.folderId === 'trash' || source.shot.kind === 'output') return null;
    const variant = addVariant(recordFor(variantId), {
      rating: source.rating,
      tag: source.tag,
      edit: useAdjustments ? structuredClone(source.edit) : null,
      initialExposure: useAdjustments && source.edit === null ? source.initialExposure : undefined,
    });
    change();
    return variant;
  }

  function createAlbum(name) {
    const { albums } = active;
    name = name.trim();
    if (!name || [...albums.values()].some(({ collection }) => collection.name.toLowerCase() === name.toLowerCase())) return null;
    const collection = { id: `album-${++serial}`, name, kind: 'album' };
    albums.set(collection.id, { collection, members: new Set() });
    change();
    return collection;
  }

  function addToAlbum(collectionId, variantId) {
    const album = active.albums.get(collectionId);
    const variant = get(variantId);
    if (!album || !variant || !['capture', 'selects'].includes(variant.folderId)) return false;
    if (!album.members.has(variantId)) {
      album.members.add(variantId);
      change();
    }
    return true;
  }

  function move(variantId, folderId) {
    const variant = get(variantId);
    if (!variant || !folders.some(folder => folder.id === folderId)) return false;
    if (active.info.kind === 'catalog' && folderId === 'selects') return false;
    const isOutput = variant.shot.kind === 'output';
    if (folderId !== 'trash' && isOutput !== (folderId === 'output')) return false;
    const record = recordFor(variantId);
    if (record.folderId === folderId) return true;
    record.restoreFolderId = folderId === 'trash' ? record.folderId : undefined;
    record.folderId = folderId;
    change();
    return true;
  }

  function restore(variantId) {
    const variant = get(variantId);
    return variant?.folderId === 'trash' && move(variantId, recordFor(variantId).restoreFolderId);
  }

  function rename(variantId, name) {
    const variant = get(variantId);
    if (!variant || variant.folderId === 'trash') return false;
    const { shot } = variant;
    const extension = extensionOf(shot.fileName);
    let title = name.trim();
    if (extension && title.toLowerCase().endsWith(extension.toLowerCase())) title = title.slice(0, -extension.length).trimEnd();
    if (!title || title === '.' || title === '..' || /[\\/\x00-\x1f]/.test(title)) return false;
    if (title === shot.title) return true;
    shot.title = title;
    shot.fileName = title + extension;
    if (shot.kind === 'import' || shot.kind === 'output') shot.alt = title;
    change();
    return true;
  }

  async function decodeLocalImage(blob, fileName, kind, group) {
    const src = URL.createObjectURL(blob);
    const image = new Image();
    image.src = src;
    try {
      await image.decode();
    } catch (error) {
      URL.revokeObjectURL(src);
      throw error;
    }
    const title = fileName.slice(0, fileName.length - extensionOf(fileName).length);
    // Validated originals and archived outputs keep their URLs for this page's lifetime, including in Trash.
    return {
      id: `local-${++serial}`, title, fileName, src, alt: title, kind, group,
      width: image.naturalWidth, height: image.naturalHeight, iso: null, shutter: null, aperture: null,
    };
  }

  async function importFiles(files, folderId = 'capture', documentId = active.info.id) {
    const batch = Array.from(files);
    const state = documentStates.get(documentId);
    if (!state || (folderId !== 'capture' && (folderId !== 'selects' || state.info.kind === 'catalog'))) {
      return { imported: [], rejected: batch.map(file => file.name) };
    }
    const decoded = [];
    const rejected = [];
    for (const file of batch) {
      try {
        decoded.push(await decodeLocalImage(file, file.name, 'import', 'Imported'));
      } catch {
        rejected.push(file.name);
      }
    }
    const imported = decoded.map(shot => addOriginal(state, shot, folderId));
    if (imported.length) {
      state.recentImport = new Set(decoded.map(shot => shot.id));
      if (active === state) change();
    }
    return { imported, rejected };
  }

  async function addOutput(blob, name, documentId = active.info.id) {
    const state = documentStates.get(documentId);
    if (!state) throw new Error('The destination document is not open.');
    const shot = await decodeLocalImage(blob, name, 'output', '');
    const variant = addOriginal(state, shot, 'output', { blob });
    if (active === state) change();
    return variant;
  }

  function download(blob, name) {
    const path = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = path;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    // Keep the temporary link valid while the browser starts its download.
    setTimeout(() => URL.revokeObjectURL(path), 30_000);
  }

  active = makeDocument('still-life', 'session', 'Still Life');
  active.albums.set('shortlist', {
    collection: { id: 'shortlist', name: 'Client Shortlist', kind: 'album' },
    members: new Set(['whole-oranges:1']),
  });
  for (const { rating, initialExposure, ...shot } of captureFixtures) {
    addOriginal(active, shot, 'capture', { rating, initialExposure });
  }

  Object.assign(session, {
    currentDocument: () => active.info, documents, createDocument, openDocument,
    collections, entries, get, createAlbum, addToAlbum, move, restore, rename, importFiles, addOutput, download,
    newVariant: variantId => makeVariant(variantId, false),
    clone: variantId => makeVariant(variantId, true),
  });
  window.captureSession = session;
})();
