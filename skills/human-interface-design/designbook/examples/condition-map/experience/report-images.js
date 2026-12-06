(() => {
  'use strict';
  const CM = window.CM;
  const {store} = CM;
  const categories = Object.entries({
    Abrasion:'#af7720', Scuff:'#aa4060', Dent:'#167ca4', 'Handling dent':'#247fa7', Knock:'#6553ad',
    Crease:'#a43164', Scratch:'#8a4098', Delamination:'#597e30', Chip:'#8a5519', Loss:'#ac5723',
    Crack:'#a93943', Discolouration:'#8a6138', Stain:'#67683a', Tear:'#784b9b', 'Previous repair':'#307a68',
  });
  const tools = {rect:'Rectangle', ellipse:'Ellipse', shape:'Freehand shape', line:'Freehand line'};
  const icons = {
    back:'M10 3 4 9l6 6M4 9h11', rect:'M3 4h12v10H3z', ellipse:'M15 9a6 5 0 1 1-12 0 6 5 0 1 1 12 0',
    shape:'M3 10c-2-5 5-9 8-5 1 2 6 1 4 5-2 6-9 5-12 0z', line:'M3 13c0-3 10-2 10-5 0-2-5-1-5-4m5 9 2-2',
    search:'M11 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0m-1 3 5 5', add:'M9 3v12M3 9h12', remove:'M4 4l10 10M14 4 4 14',
    in:'M12 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0m-2 4 5 5M4.5 7h5M7 4.5v5',
    out:'M12 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0m-2 4 5 5M4.5 7h5', fit:'M3 7V3h4m4 0h4v4m0 4v4h-4m-4 0H3v-4',
    undo:'M7 4 3 8l4 4M3 8h8a4 4 0 0 1 4 4v2', rotate:'M4 6A6 6 0 1 1 3 11M4 2v4h4',
    pan:'M6 9V5a1.5 1.5 0 1 1 3 0v3-4a1.5 1.5 0 1 1 3 0v4-2a1.5 1.5 0 1 1 3 0v5a5 5 0 0 1-5 5H9a4 4 0 0 1-3-1l-3-4a1.4 1.4 0 0 1 2-2l1 1',
    select:'M4 2l10 9-5 1-2 4z', trash:'M3 5h12m-10 0 1 10h6l1-10M7 5V3h4v2m-3 2v5m2-5v5',
    category:'M2 4h7l6 6-5 5-8-8zM6 6h.1', edit:'M4 11 12 3l3 3-8 8-4 1zM10 5l3 3',
    photo:'M2 4h14v10H2zM2 12l4-4 3 3 2-2 5 4m-4-7h.1', grip:'M6 4h.1m0 5h-.1m0 5h.1m6-10h.1m0 5h-.1m0 5h.1',
    up:'M4 11l5-5 5 5', down:'M4 7l5 5 5-5', more:'M3 9h.1m6 0h.1m6 0h.1',
  };
  const icon = name => `<svg class="cmi-icon" viewBox="0 0 18 18" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  const escape = value => CM.html(String(value ?? ''));
  const q = (root, selector) => root.querySelector(selector);
  const focusKey = (root, key) => key && q(root, `[data-cmi-focus="${CSS.escape(key)}"]`);
  const keyAttr = key => `data-cmi-focus="${escape(key)}"`;
  const button = (key, label, attrs = '', glyph = '') => `<button type="button" ${keyAttr(key)} ${attrs}>${glyph ? icon(glyph) : ''}${escape(label)}</button>`;
  const iconButton = (key, label, glyph, attrs = '') => button(key, '', `class="cmi-icon-button" aria-label="${escape(label)}" title="${escape(label)}" ${attrs}`, glyph);
  const uploadInput = id => `<input type="file" id="${id}" accept="image/jpeg,image/png,image/tiff,image/webp,image/gif,.tif,.tiff" multiple hidden>`;
  const freshId = () => globalThis.crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const colorOf = category => categories.find(([name]) => name === category)?.[1] || '#167ca4';
  const dateFormat = new Intl.DateTimeFormat('en', {dateStyle:'medium', timeZone:'UTC'});
  const dateLabel = value => value ? dateFormat.format(new Date(value)) : '—';
  const changeSet = new WeakMap();
  const viewSet = new Map();
  const listSet = new Map();
  let observer;

  function cached(map, key, create) {
    if (!map.has(key)) map.set(key, create());
    return map.get(key);
  }

  function focusMemory(root, state) {
    function remember(target) {
      if (!target.dataset?.cmiFocus) return;
      state.focus = {
        key: target.dataset.cmiFocus,
        selection: typeof target.selectionStart === 'number' ? [target.selectionStart, target.selectionEnd, target.selectionDirection] : null,
      };
    }
    for (const type of ['focusin', 'input', 'select', 'keyup', 'pointerup']) {
      root.addEventListener(type, event => remember(event.target));
    }
  }

  function restoreFocus(root, saved, fallback, preventScroll = false) {
    const preferred = focusKey(root, saved?.key);
    const target = preferred && !preferred.disabled ? preferred : focusKey(root, fallback);
    if (!target || target.disabled) return;
    target.focus({preventScroll});
    if (saved?.selection && target.dataset.cmiFocus === saved.key) target.setSelectionRange?.(...saved.selection);
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        const image = new Image();
        image.onload = () => resolve({id:freshId(), label:file.name, src:reader.result});
        image.onerror = () => reject(file.name);
        image.src = reader.result;
      });
      reader.addEventListener('error', () => reject(file.name));
      reader.readAsDataURL(file);
    });
  }

  async function loadFiles(files) {
    const results = await Promise.allSettled(Array.from(files, readFile));
    const rejected = results.filter(result => result.status === 'rejected');
    if (rejected.length) CM.notify(`Could not open ${rejected.map(result => result.reason).join(', ')} as an image.`);
    return results.filter(result => result.status === 'fulfilled').map(result => result.value);
  }

  function hasDraft(reportId, draftId) {
    return store.getDraft(reportId)?.id === draftId;
  }

  CM.renderImages = function renderImages(host, {reportId, snapshot, editable, wizard, versionId, returnSection = 'images', direct, reportMode, accessGroup}) {
    if (!editable) {
      renderCommittedImages(host, {reportId, snapshot, versionId, returnSection, direct, reportMode, accessGroup});
      return;
    }
    const list = document.createElement('div');
    list.className = 'cmi-list';
    host.replaceChildren(list);
    const memory = cached(listSet, JSON.stringify([reportId, wizard, editable, versionId]), () => ({}));
    const draftId = store.getDraft(reportId)?.id;
    let images = snapshot.images;
    let drag;
    let rename;
    let removing;
    let menu;
    focusMemory(list, memory);

    function draw(focus) {
      list.innerHTML = `${editable ? `<div class="cmi-list-tools"><p>Accepted file types: jpg, png and tiff</p>${button('upload', 'Add new image', 'class="cmi-primary"', 'add')}${uploadInput('cmi-list-upload')}</div>` : ''}
        ${images.length ? `<div class="cmi-table-wrap"><table class="cmi-table"><thead><tr><th scope="col" colspan="2">Image Name</th><th scope="col">Number of annotations</th><th scope="col">Number of detail images</th>${editable ? '<th scope="col"><span class="cmi-sr">Actions</span></th>' : ''}</tr></thead><tbody>
        ${images.map((image, index) => {
          const id = escape(image.id);
          const actions = editable ? `<td class="cmi-row-actions"><div class="cmi-actions">
            ${iconButton(`menu:${image.id}`, `Actions for ${image.label}`, 'more', `data-menu="${id}" aria-expanded="${menu === image.id}"`)}
            ${iconButton(`remove:${image.id}`, `Remove ${image.label}`, 'remove', `data-remove="${id}"`)}
          </div>
          ${menu === image.id ? `<div class="cmi-row-menu">${button(`rename:${image.id}`, 'Rename', `data-rename="${id}"`)}${button(`up:${image.id}`, 'Move up', `data-move="${id}" data-by="-1" ${index === 0 ? 'disabled' : ''}`, 'up')}${button(`down:${image.id}`, 'Move down', `data-move="${id}" data-by="1" ${index === images.length - 1 ? 'disabled' : ''}`, 'down')}</div>` : ''}
          ${removing === image.id ? `<div class="cmi-remove-confirm"><span>Remove this image and its annotations from this draft?</span><div>${button(`confirm:${image.id}`, 'Remove image', `data-confirm="${id}"`)}${button(`cancel:${image.id}`, 'Cancel', `data-cancel="${id}"`)}</div></div>` : ''}</td>` : '';
          return `<tr data-image-row="${id}"><td class="cmi-thumbnail-cell"><div class="cmi-thumbnail-group">${editable ? `<span class="cmi-grip" data-grip="${id}" draggable="true" aria-hidden="true">${icon('grip')}</span>` : ''}<button type="button" class="cmi-thumbnail" data-open="${id}" ${keyAttr(`open:${image.id}`)} aria-label="${editable ? 'Edit' : 'View'} ${escape(image.label)}"><img src="${escape(image.src)}" alt=""></button></div></td>
          <td class="cmi-name-cell">${rename === image.id ? `<form class="cmi-rename" data-rename-form="${id}"><input type="text" required maxlength="100" aria-label="Image name" value="${escape(image.label)}" ${keyAttr(`name:${image.id}`)}><button type="submit" class="cmi-primary">Rename</button>${button(`cancel:${image.id}`, 'Cancel', `data-cancel="${id}"`)}</form>` : button(`label:${image.id}`, image.label, `class="cmi-image-name" data-open="${id}"`)}</td>
          <td class="cmi-count">${image.marks.length}</td><td class="cmi-count">${image.marks.reduce((n, mark) => n + mark.details.length, 0)}</td>${actions}</tr>`;
        }).join('')}</tbody></table></div>` : `<p class="cmi-muted">${editable ? 'Add an overview or close-up to document this examination.' : 'No images in this version.'}</p>`}`;
      if (focus) restoreFocus(list, {key:focus}, 'upload');
    }

    function update(mutator) {
      store.updateDraft(reportId, work => {
        mutator(work);
        images = work.images;
      });
    }

    function reorder(id, targetIndex) {
      const sourceIndex = images.findIndex(image => image.id === id);
      if (targetIndex < 0 || targetIndex >= images.length || targetIndex === sourceIndex) return;
      update(work => work.images.splice(targetIndex, 0, work.images.splice(sourceIndex, 1)[0]));
      menu = undefined;
      draw(`menu:${id}`);
    }

    list.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target) return;
      const action = target.dataset;
      if (action.open) {
        memory.focus = {key:target.dataset.cmiFocus};
        if (editable && !store.getDraft(reportId)) store.startDraft(reportId, versionId);
        CM.go({screen:'image', section:'images', reportId, imageId:action.open, versionId,
          mode:editable ? 'draft' : 'readonly', returnTo:wizard ? 'wizard' : 'report', returnSection, direct, reportMode});
      } else if (target.dataset.cmiFocus === 'upload') q(list, '#cmi-list-upload').click();
      else if (action.menu) {
        menu = menu === action.menu ? undefined : action.menu;
        removing = undefined;
        draw(`menu:${action.menu}`);
      } else if (action.rename) {
        rename = action.rename;
        menu = undefined;
        draw(`name:${rename}`);
        focusKey(list, `name:${rename}`).select();
      } else if (action.move) reorder(action.move, images.findIndex(image => image.id === action.move) + Number(action.by));
      else if (action.remove) {
        removing = action.remove;
        menu = undefined;
        draw(`confirm:${action.remove}`);
      } else if (action.cancel) {
        const focus = removing ? `remove:${action.cancel}` : `menu:${action.cancel}`;
        removing = rename = undefined;
        draw(focus);
      } else if (action.confirm) {
        const index = images.findIndex(image => image.id === action.confirm);
        update(work => {
          work.images.splice(index, 1);
          if (work.overviewId === action.confirm) work.overviewId = work.images[0]?.id ?? '';
        });
        removing = undefined;
        const next = images[Math.min(index, images.length - 1)];
        draw(next ? `open:${next.id}` : 'upload');
      }
    });
    list.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !(menu || rename || removing)) return;
      event.preventDefault();
      event.stopPropagation();
      const focus = removing ? `remove:${removing}` : `menu:${menu || rename}`;
      menu = rename = removing = undefined;
      draw(focus);
    });
    list.addEventListener('submit', event => {
      event.preventDefault();
      const id = event.target.dataset.renameForm;
      const input = q(event.target, 'input');
      const value = input.value.trim();
      if (!value) {
        input.value = '';
        input.reportValidity();
        return;
      }
      update(work => { work.images.find(image => image.id === id).label = value; });
      rename = undefined;
      draw(`label:${id}`);
    });
    list.addEventListener('change', async event => {
      if (event.target.id !== 'cmi-list-upload') return;
      const items = await loadFiles(event.target.files);
      if (!items.length || !hasDraft(reportId, draftId)) return;
      update(work => {
        work.images.push(...items.map(item => ({...item, marks:[]})));
        work.overviewId ||= work.images[0].id;
      });
      if (list.isConnected) draw(`open:${items[0].id}`);
      CM.notify(`${items.length} ${items.length === 1 ? 'image' : 'images'} added to the draft.`);
    });
    list.addEventListener('dragstart', event => {
      drag = event.target.closest('[data-grip]')?.dataset.grip;
      if (!drag) return;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', drag);
    });
    list.addEventListener('dragover', event => {
      const row = event.target.closest('[data-image-row]');
      if (!row || !drag) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      q(list, '.cmi-drop')?.classList.remove('cmi-drop');
      row.classList.add('cmi-drop');
    });
    list.addEventListener('dragend', () => {
      q(list, '.cmi-drop')?.classList.remove('cmi-drop');
      drag = undefined;
    });
    list.addEventListener('drop', event => {
      const row = event.target.closest('[data-image-row]');
      if (!row || !drag) return;
      event.preventDefault();
      row.classList.remove('cmi-drop');
      reorder(drag, images.findIndex(image => image.id === row.dataset.imageRow));
      drag = undefined;
    });
    draw();
    if (CM.route.restoreImageFocus) restoreFocus(list, memory.focus, 'upload');
  };

  function renderCommittedImages(host, {reportId, snapshot, versionId, returnSection, direct, reportMode, accessGroup}) {
    const gallery = document.createElement('section');
    gallery.className = 'cmi-gallery';
    gallery.setAttribute('aria-label', 'Report images');
    host.replaceChildren(gallery);
    const images = snapshot.images;
    if (!images.length) {
      gallery.innerHTML = '<p class="cmi-muted">No images in this version.</p>';
      return;
    }
    const state = cached(listSet, JSON.stringify([reportId, snapshot.id, reportMode, accessGroup]), () =>
      ({imageId:images[0].id, markId:null}));
    focusMemory(gallery, state);

    function draw(focus) {
      const image = images.find(item => item.id === state.imageId);
      const mark = image.marks.find(item => item.id === state.markId);
      const badge = index => index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
      gallery.innerHTML = `<ul class="cmi-gallery-thumbs">${images.map(item => `<li><button type="button" data-gallery-image="${escape(item.id)}" aria-pressed="${item.id === image.id}" ${keyAttr(`gallery-image:${item.id}`)}><img src="${escape(item.src)}" alt=""><span>${escape(item.label)}</span><small>Updated ${dateLabel(snapshot.savedAt)}</small></button></li>`).join('')}</ul>
        <figure class="cmi-gallery-figure"><div class="cmi-gallery-stage">
        <div class="cmi-gallery-plane"><img src="${escape(image.src)}" alt="${escape(image.label)}">
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${image.marks.map(item => `<g class="cmi-marker ${item.id === state.markId ? 'cmi-selected' : ''}" data-gallery-mark="${escape(item.id)}" style="--mark-color:${colorOf(item.category)}"><g class="cmi-geometry cmi-${item.tool}">${geometry(item.tool, item.strokes)}</g></g>`).join('')}</svg>
        ${image.marks.map((item, index) => {
          const {left,top} = extents(item.strokes);
          return `<button type="button" class="cmi-gallery-pin" style="--x:${left/10}%;--y:${top/10}%" data-gallery-mark="${escape(item.id)}" ${keyAttr(`gallery-pin:${item.id}`)} aria-label="${escape(`${badge(index)}. ${item.category}`)}" aria-pressed="${item.id === state.markId}">${badge(index)}</button>`;
        }).join('')}</div></div>
        <figcaption><div><strong>${escape(image.label)}</strong><small>Updated ${dateLabel(snapshot.savedAt)}</small></div>${button('gallery-open','View image','', 'photo')}</figcaption></figure>
        ${image.marks.length ? `<div class="cmi-gallery-notes"><table><thead><tr><th scope="col"><span class="cmi-sr">Mark</span></th><th scope="col">Type</th><th scope="col">Date</th><th scope="col">Notes</th></tr></thead><tbody>${image.marks.map((item,index) => `<tr ${item.id === state.markId ? 'class="cmi-current"' : ''}><td>${button(`gallery-mark:${item.id}`,badge(index),`class="cmi-gallery-id" data-gallery-mark="${escape(item.id)}" aria-pressed="${item.id === state.markId}" aria-label="${escape(`${badge(index)}. ${item.category}`)}"`)}</td><td><span class="cmi-dot" style="--mark-color:${colorOf(item.category)}"></span>${escape(item.category)}</td><td>${dateLabel(item.date || snapshot.exam.date)}</td><td>${escape(item.notes || '—')}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="cmi-muted">No annotations on this image.</p>'}
        ${mark ? `<div class="cmi-gallery-evidence"><p>Defect level <strong>${mark.level}</strong> · ${mark.details.length} detail ${mark.details.length === 1 ? 'image' : 'images'}</p><ul class="cmi-details">${mark.details.map(photo => `<li><button type="button" class="cmi-detail-photo" data-gallery-photo="${escape(photo.id)}" ${keyAttr(`gallery-photo:${photo.id}`)}><img src="${escape(photo.src)}" alt=""><span>${escape(photo.label)}</span></button></li>`).join('')}</ul></div>` : ''}`;
      if (focus) restoreFocus(gallery, typeof focus === 'string' ? {key:focus} : focus);
    }

    gallery.addEventListener('click', event => {
      const target = event.target.closest('button, [data-gallery-mark]');
      if (!target) return;
      const {galleryImage, galleryMark, galleryPhoto, cmiFocus} = target.dataset;
      if (galleryImage) {
        state.imageId = galleryImage;
        state.markId = null;
        draw(cmiFocus);
      } else if (galleryMark) {
        state.markId = galleryMark;
        draw(cmiFocus || `gallery-pin:${galleryMark}`);
      } else if (galleryPhoto) {
        const mark = images.find(item => item.id === state.imageId).marks.find(item => item.id === state.markId);
        openPhoto(gallery, mark.details.find(photo => photo.id === galleryPhoto), target);
      } else if (cmiFocus === 'gallery-open') {
        CM.go({screen:'image',section:'images',reportId,imageId:state.imageId,versionId:versionId || snapshot.id,
          mode:'readonly',returnTo:'report',returnSection,direct,reportMode,accessGroup,selectedMarkId:state.markId});
      }
    });
    draw(CM.route.restoreImageFocus && (state.focus || {key:'gallery-open'}));
  }

  function extents(strokes) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const stroke of strokes) for (const {x,y} of stroke) {
      left = Math.min(left,x); top = Math.min(top,y); right = Math.max(right,x); bottom = Math.max(bottom,y);
    }
    return {left, top, width:right-left, height:bottom-top};
  }

  function geometry(tool, strokes) {
    if (!strokes[0]?.length) return '';
    if (tool === 'line' || tool === 'shape') {
      const path = strokes.map(stroke => stroke.map(({x,y}, index) => `${index ? 'L' : 'M'}${x} ${y}`).join(' ')).join(' ');
      return `<path d="${path}${tool === 'shape' ? 'Z' : ''}"/>`;
    }
    const {left,top,width,height} = extents(strokes);
    return tool === 'rect' ? `<rect x="${left}" y="${top}" width="${width}" height="${height}"/>`
      : `<ellipse cx="${left+width/2}" cy="${top+height/2}" rx="${width/2}" ry="${height/2}"/>`;
  }

  function closedEnough(tool, stroke) {
    if (stroke.length < (tool === 'shape' ? 3 : 2)) return false;
    const {width,height} = extents([stroke]);
    return tool === 'line' ? Math.max(width,height) >= 5 : Math.min(width,height) >= 5;
  }

  function replaceMark(marks, id, mark, at = marks.length) {
    const index = marks.findIndex(item => item.id === id);
    if (index >= 0 && mark) marks[index] = mark;
    else if (index >= 0) marks.splice(index, 1);
    else if (mark) marks.splice(at, 0, mark);
  }

  function imageSession(snapshot, image) {
    const draftImages = cached(changeSet, snapshot, () => new Map());
    return cached(draftImages, image.id, () => ({marks:structuredClone(image.marks), edits:[], pending:null, uploading:null}));
  }

  function openPhoto(editor, photo, trigger) {
    const dialog = document.createElement('dialog');
    dialog.className = 'cmi-photo-dialog';
    dialog.setAttribute('aria-label', photo.label);
    dialog.innerHTML = `<div class="cmi-photo-title"><strong>${escape(photo.label)}</strong>${button('photo-close','Close')}</div><img src="${escape(photo.src)}" alt="${escape(photo.label)}">`;
    editor.append(dialog);
    q(dialog,'button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      trigger.focus();
    }, {once:true});
    dialog.showModal();
  }

  CM.renderImage = function renderImage(root, route) {
    observer?.disconnect();
    const {reportId, imageId, versionId, returnTo, returnSection = 'images', direct, reportMode, accessGroup} = route;
    const handoff = reportMode === 'handoff';
    const editable = !handoff && route.mode !== 'readonly';
    const hasAccess = () => !handoff || Boolean(versionId && CM.isPreview(reportId, versionId, accessGroup));
    const snapshot = hasAccess() ? (editable ? store.getDraft(reportId) : store.getVersion(reportId, versionId)) : null;
    const image = snapshot?.images.find(item => item.id === imageId);
    function leave(section) {
      if (!hasAccess()) {
        CM.notify('Local preview access is not active for this version.');
        CM.backToCollection();
        return;
      }
      CM.go({screen:returnTo || 'report', section, reportId, versionId, direct, accessGroup,
        mode:returnTo === 'wizard' ? (store.listVersions(reportId).length ? 'update' : 'create') : (reportMode || 'view'),
        restoreImageFocus:true});
    }
    const closeRoute = () => leave(returnSection);
    const editor = document.createElement('section');
    editor.className = 'cmi-editor';
    editor.setAttribute('aria-label', 'Image editor');
    root.replaceChildren(editor);
    if (!image) {
      editor.innerHTML = `<p>${hasAccess() ? 'This image is no longer available.' : 'Local preview access is not active for this version.'}</p>${button('close','Close')}`;
      q(editor,'button').addEventListener('click', closeRoute);
      return;
    }
    const scope = JSON.stringify([reportId, snapshot.id, imageId, editable, handoff, accessGroup]);
    const session = editable ? imageSession(snapshot, image) : {marks:image.marks, edits:[], pending:null};
    const view = cached(viewSet, scope, () => ({zoom:1, x:0, y:0, turn:0, selected:route.selectedMarkId || null, panel:editable ? 'categories' : 'notes', filter:'', cameraTool:'select', cursor:{x:500,y:500}, keyboardAnchor:null, keyboardVisible:false}));
    if (view.selected && !session.marks.some(mark => mark.id === view.selected)) view.selected = null;
    if (!editable && route.selectedMarkId) view.selected = route.selectedMarkId;
    const focusAtEntry = view.focus;
    let gesture;
    let {keyboardAnchor, keyboardVisible} = view;
    let width = 1;
    let height = 1;
    let panKey = false;
    let previewFrame = 0;
    const rememberGeometry = () => Object.assign(view, {keyboardAnchor, keyboardVisible});

    editor.innerHTML = `<header class="cmi-editor-bar">${button('close','Close','', 'back')}${editable ? button('save','Save','class="cmi-primary"') : ''}
      <label class="cmi-image-switch"><span class="cmi-sr">Image</span><select ${keyAttr('image-switch')}>${snapshot.images.map(item => `<option value="${escape(item.id)}" ${item.id === imageId ? 'selected' : ''}>${escape(item.label)}</option>`).join('')}</select></label><span class="cmi-editor-state">${editable ? 'Image editor' : 'Read only'}</span></header>
      <div class="cmi-working"><aside class="cmi-rail" aria-label="Annotations and details"></aside>
      <div class="cmi-view"><div class="cmi-stage" tabindex="0" role="region" aria-label="Image canvas: ${escape(image.label)}" aria-describedby="cmi-canvas-help" ${keyAttr('canvas')}>
      <div class="cmi-plane"><img class="cmi-source" src="${escape(image.src)}" alt="${escape(image.label)}" draggable="false"><svg class="cmi-overlay" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="Image annotations"></svg></div></div>
      <div class="cmi-camera" aria-label="Image controls">${iconButton('zoom-out','Zoom out','out')}<output class="cmi-scale" aria-label="Image zoom">100%</output>${iconButton('zoom-in','Zoom in','in')}
      <span class="cmi-camera-divider"></span>${iconButton('fit','Fit image','fit')}${iconButton('rotate','Rotate image clockwise','rotate')}
      <span class="cmi-camera-divider"></span>${iconButton('select','Select annotation','select','aria-pressed="true"')}${iconButton('pan','Pan image','pan','aria-pressed="false"')}${editable ? `${iconButton('undo','Undo','undo','disabled')}${iconButton('delete','Delete annotation','trash','disabled')}` : ''}</div>
      <p class="cmi-canvas-help" id="cmi-canvas-help"></p><p class="cmi-status" role="status"></p></div></div>`;
    const rail = q(editor, '.cmi-rail');
    const stage = q(editor, '.cmi-stage');
    const source = q(editor, '.cmi-source');
    const plane = q(editor, '.cmi-plane');
    const overlay = q(editor, '.cmi-overlay');
    const help = q(editor, '#cmi-canvas-help');
    const status = q(editor, '.cmi-status');
    focusMemory(editor, view);

    const selection = () => session.marks.find(mark => mark.id === view.selected);
    const pendingDirty = () => {
      const pending = session.pending;
      return pending && (pending.drawing || !pending.before || pending.mark.notes !== pending.before.notes || pending.mark.level !== pending.before.level || pending.mark.tool !== pending.before.tool || pending.mark.strokes !== pending.before.strokes);
    };
    const isDrawing = () => Boolean(session.pending?.drawing);
    const canSave = () => session.pending?.mark.strokes.length && !isDrawing() && pendingDirty();
    const hasGeometryToUndo = () => Boolean(keyboardAnchor || (gesture && gesture.kind !== 'pan') || session.pending?.geometryUndo?.length);
    const editingGeometry = () => ({tool:session.pending.mark.tool, strokes:session.pending.mark.strokes, drawing:session.pending.drawing});

    function rememberEditGeometry() {
      (session.pending.geometryUndo ??= []).push(editingGeometry());
    }

    function say(text) {
      status.textContent = text;
    }

    function commit(id, next) {
      const index = session.marks.findIndex(mark => mark.id === id);
      session.edits.push({id, before:session.marks[index], index});
      replaceMark(session.marks, id, next);
    }

    function select(id) {
      if (id === view.selected && session.pending) {
        view.panel = 'notes';
        return true;
      }
      if (pendingDirty()) {
        say('Save note or discard it before selecting a different annotation.');
        return false;
      }
      view.selected = id;
      session.pending = null;
      const existing = selection();
      if (editable && existing) session.pending = {before:existing, mark:{...existing}, drawing:null};
      if (existing) view.panel = 'notes';
      return true;
    }

    function section(id, label, glyph, content, disabled = false) {
      const heading = `section-${id}`;
      return `<section class="cmi-rail-section"><h2>${button(heading,label,`aria-expanded="${view.panel === id}" aria-controls="cmi-panel-${id}" ${disabled ? 'disabled' : ''}`,glyph)}</h2><div class="cmi-rail-body" id="cmi-panel-${id}" ${view.panel === id ? '' : 'hidden'}>${content}</div></section>`;
    }

    function categoryButtons() {
      const query = view.filter.trim().toLowerCase();
      const matches = categories.filter(([name]) => name.toLowerCase().includes(query));
      return matches.map(([name,color]) => `<li><button type="button" data-category="${escape(name)}" ${keyAttr(`category:${name}`)}><span class="cmi-dot" style="--mark-color:${color}"></span>${escape(name)}</button></li>`).join('') || '<li class="cmi-muted">No matching types</li>';
    }

    function drawRail(focus) {
      const pending = session.pending;
      const selected = selection();
      const mark = pending?.mark || selected;
      const saved = view.focus;
      const all = session.marks.length ? `<ul class="cmi-marks" aria-label="Annotations on ${escape(image.label)}">${session.marks.map((item, index) => `<li><button type="button" data-mark="${escape(item.id)}" aria-pressed="${item.id === view.selected}" ${keyAttr(`rail-mark:${item.id}`)}><span class="cmi-dot" style="--mark-color:${colorOf(item.category)}"></span>${index + 1}. ${escape(item.category)}</button></li>`).join('')}</ul>` : '';
      rail.innerHTML = `${editable ? section('categories','Choose annotation type','category',`<label class="cmi-search">${icon('search')}<span class="cmi-sr">Search annotation types</span><input type="search" placeholder="Search" ${keyAttr('category-search')} value="${escape(view.filter)}"></label><ul class="cmi-categories">${categoryButtons()}</ul>`) : ''}
        ${section('notes',editable ? 'Add / Edit annotations' : 'Annotations', 'edit', `${all}${mark ? `<p class="cmi-editing">${editable ? 'Editing:' : 'Selected:'} <strong>${escape(mark.category)}</strong></p>` : `<p class="cmi-muted">${editable ? 'Choose an annotation type or select a mark on the image.' : 'No annotation selected.'}</p>`}
        ${editable && pending ? `<div class="cmi-shape-tools" aria-label="Drawing tools">${Object.entries(tools).map(([tool,label]) => iconButton(`tool:${tool}`,label,tool,`data-tool="${tool}" aria-pressed="${pending.mark.tool === tool}"`)).join('')}</div>
        ${pending.drawing && pending.mark.tool === 'line' ? button('finish','Finish drawing',`class="cmi-primary cmi-finish" ${pending.mark.strokes.length ? '' : 'disabled'}`) : ''}
        <label class="cmi-notes-label">Notes<textarea rows="4" ${keyAttr('notes')}>
${escape(mark.notes)}</textarea></label>
        <label class="cmi-level-label">Defect level <output>${mark.level}</output><input type="range" aria-label="Defect level" min="1" max="5" step="1" value="${mark.level}" ${keyAttr('level')}></label>
        <div class="cmi-note-actions">${button('save-note','Save note',`class="cmi-primary" ${canSave() ? '' : 'disabled'}`)}${button('discard-note','Discard',`${pendingDirty() ? '' : 'disabled'}`)}</div>` : mark ? `<p class="cmi-read-note">${escape(mark.notes || 'No notes')}</p><p>Defect level <strong>${mark.level}</strong></p>` : ''}`)}
        ${section('details',editable ? 'Add detail images' : 'Detail images','photo',selected ? `<p class="cmi-editing">Detail images: <strong>${escape(selected.category)}</strong></p>
        ${editable ? `<p class="cmi-muted">${pendingDirty() ? 'Save note or discard changes before attaching detail images.' : 'Detail images will be added to the selected annotation.'} ${selected.details.length} of 3.</p>${button('detail-upload','Upload photo',`class="cmi-primary cmi-finish" ${pendingDirty() || selected.details.length >= 3 || session.uploading ? 'disabled' : ''}`)}${uploadInput('cmi-detail-upload')}
          ${!pendingDirty() && selected.details.length < 3 ? `<label class="cmi-evidence-list"><span>Or attach a report image</span><select ${keyAttr('evidence-select')}><option value="">Choose image…</option>${snapshot.images.filter(item => item.id !== imageId && !selected.details.some(photo => photo.src === item.src)).map(item => `<option value="${escape(item.id)}">${escape(item.label)}</option>`).join('')}</select></label>` : ''}` : ''}
        <ul class="cmi-details">${selected.details.map(photo => `<li><button type="button" class="cmi-detail-photo" data-photo="${escape(photo.id)}" ${keyAttr(`detail:${photo.id}`)} aria-label="View ${escape(photo.label)}"><img src="${escape(photo.src)}" alt=""><span>${escape(photo.label)}</span></button>${editable ? iconButton(`detail-remove:${photo.id}`,`Remove ${photo.label}`,'remove',`data-remove-photo="${escape(photo.id)}" ${pendingDirty() ? 'disabled' : ''}`) : ''}</li>`).join('')}</ul>` : '',!selected)}`;
      if (focus) restoreFocus(rail, focus === true ? saved : {key:focus});
    }

    function drawOverlay() {
      if (previewFrame) {
        cancelAnimationFrame(previewFrame);
        previewFrame = 0;
      }
      const pending = session.pending;
      const current = pending?.mark;
      const preview = gesture?.kind === 'draw' ? gesture.stroke : keyboardAnchor ? (
        current.tool === 'rect' || current.tool === 'ellipse' ? [keyboardAnchor[0], view.cursor] : [...keyboardAnchor, view.cursor]
      ) : null;
      const resized = gesture?.kind === 'resize' && gesture.resized;
      const layers = pending && !pending.before ? [...session.marks, current] : session.marks;
      overlay.innerHTML = layers.map(saved => {
        const mark = saved.id === current?.id ? current : saved;
        const active = mark.id === view.selected || mark.id === current?.id;
        const draw = mark.id !== current?.id ? mark.strokes : resized || (preview ? [...mark.strokes, preview] : mark.strokes);
        if (!draw[0]?.length) return '';
        const {left,top,width,height} = extents(draw);
        const live = active && isDrawing();
        const handles = active && editable && !live && current?.id === mark.id && width >= 5 && height >= 5
          ? [[left,top],[left+width,top],[left,top+height],[left+width,top+height]].map(([x,y],index) => `<rect class="cmi-resize-handle" x="${x-11}" y="${y-11}" width="22" height="22" data-corner="${index}"/>`).join('') : '';
        return `<g class="cmi-marker ${active ? 'cmi-selected' : ''}" style="--mark-color:${colorOf(mark.category)}" data-overlay-mark="${escape(mark.id)}" ${!isDrawing() ? `role="button" tabindex="0" aria-label="${escape(mark.category)} annotation" aria-pressed="${active}" ${keyAttr(`mark:${mark.id}`)}` : ''}>
          <g class="cmi-geometry cmi-${mark.tool}">${geometry(mark.tool, draw)}</g>
          ${active && !live ? `<rect class="cmi-selection-box" x="${left}" y="${top}" width="${width}" height="${height}"/>` : ''}
          <circle class="cmi-mark-dot" cx="${left}" cy="${top}" r="10"/>${handles}
          ${!isDrawing() ? `<g class="cmi-marker-focus" aria-hidden="true" style="--left:${left}px;--top:${top}px;--width:${width}px;--height:${height}px">
            <rect/><rect/>
          </g>` : ''}</g>`;
      }).join('') + (isDrawing() && keyboardVisible ? `<path class="cmi-crosshair" d="M${view.cursor.x-14} ${view.cursor.y}h28m-14-14v28"/>` : '');
    }

    function scheduleOverlay() {
      if (!previewFrame) previewFrame = requestAnimationFrame(drawOverlay);
    }

    function sizePlane() {
      const turned = view.turn % 2;
      const fit = Math.min(stage.clientWidth / (turned ? height : width), stage.clientHeight / (turned ? width : height));
      if (fit > 0) {
        plane.style.width = `${width * fit}px`;
        plane.style.height = `${height * fit}px`;
        overlay.style.setProperty('--cmi-focus-pad-x', `${5000 / (width * fit)}px`);
        overlay.style.setProperty('--cmi-focus-pad-y', `${5000 / (height * fit)}px`);
      }
    }

    function transformPlane() {
      plane.style.transform = `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) rotate(${view.turn * 90}deg) scale(${view.zoom})`;
    }

    function camera() {
      transformPlane();
      overlay.style.setProperty('--cmi-inverse-zoom', 1 / view.zoom);
      q(editor, '.cmi-scale').value = `${Math.round(view.zoom * 100)}%`;
      stage.dataset.interaction = panKey || view.cameraTool === 'pan' ? 'pan' : isDrawing() ? 'draw' : 'select';
      for (const key of ['pan','select']) focusKey(editor,key).setAttribute('aria-pressed',String(view.cameraTool === key));
      if (editable) {
        focusKey(editor,'undo').disabled = !session.edits.length && !hasGeometryToUndo();
        focusKey(editor,'delete').disabled = !selection() || Boolean(pendingDirty());
        q(editor,'.cmi-editor-state').textContent = session.edits.length || pendingDirty() ? 'Unsaved image edits' : 'Image editor';
      }
      help.textContent = isDrawing() ? 'Drag on the image to draw, or focus it and use arrows to position the crosshair. Enter starts or ends a stroke; Space records a freehand point.' :
        'Drag the image to pan. Use arrow keys on the canvas to pan, + or − to zoom, and 0 to fit.';
    }

    function display(focus) {
      rememberGeometry();
      drawRail(); drawOverlay(); camera();
      if (focus) restoreFocus(editor, typeof focus === 'string' ? {key:focus} : focus, 'canvas');
    }

    function zoomBy(factor, anchor) {
      const previous = view.zoom;
      view.zoom = Math.max(0.4, Math.min(8, previous * factor));
      if (anchor && previous !== view.zoom) {
        const box = stage.getBoundingClientRect();
        const dx = anchor.clientX - box.left - box.width/2;
        const dy = anchor.clientY - box.top - box.height/2;
        const ratio = view.zoom / previous;
        view.x = dx + (view.x - dx) * ratio;
        view.y = dy + (view.y - dy) * ratio;
      }
      camera();
    }

    function labelAssets(photo) {
      return {id:freshId(), label:photo.label, src:photo.src};
    }

    function attach(id, photos) {
      const mark = session.marks.find(item => item.id === id);
      if (!mark || !photos.length || !hasDraft(reportId, snapshot.id)) return;
      const details = [...mark.details, ...photos.slice(0, 3 - mark.details.length)];
      if (details.length === mark.details.length) return;
      commit(mark.id, {...mark, details});
      if (session.pending?.before?.id === id) {
        session.pending.before = session.marks.find(item => item.id === id);
        session.pending.mark.details = details;
      }
      if (editor.isConnected) {
        if (view.selected === id && view.panel === 'details') display(`detail:${details.at(-1).id}`);
        else camera();
        say(`${details.length} of 3 detail images attached.`);
      }
    }

    function startTool(tool) {
      const pending = session.pending;
      if (pending.mark.strokes.length) rememberEditGeometry();
      pending.mark.tool = tool;
      pending.mark.strokes = [];
      pending.drawing = true;
      keyboardAnchor = null;
      keyboardVisible = false;
      view.cameraTool = 'select';
      display('canvas');
    }

    function addStroke(stroke) {
      const pending = session.pending;
      if (!closedEnough(pending.mark.tool, stroke)) return false;
      rememberEditGeometry();
      pending.mark.strokes = [...pending.mark.strokes, stroke];
      if (pending.mark.tool !== 'line') pending.drawing = null;
      keyboardAnchor = null;
      display();
      return true;
    }

    function saveNote() {
      if (!canSave()) return;
      const mark = session.pending.mark;
      commit(mark.id, mark);
      view.selected = mark.id;
      session.pending = {before:mark, mark:{...mark}, drawing:null};
      display('notes');
      say(`${mark.category} note saved to this image.`);
    }

    function discardNote() {
      session.pending = null;
      keyboardAnchor = null;
      if (!selection()) view.panel = 'categories';
      else select(view.selected);
      display(view.panel === 'categories' ? 'category-search' : 'notes');
      say('Annotation edits discarded.');
    }

    function undo() {
      if (hasGeometryToUndo()) {
        if (keyboardAnchor) keyboardAnchor = null;
        else if (gesture && gesture.kind !== 'pan') gesture = null;
        else {
          const {tool,strokes,drawing} = session.pending.geometryUndo.pop();
          Object.assign(session.pending.mark, {tool,strokes});
          session.pending.drawing = drawing;
          view.panel = 'notes';
        }
        display('undo');
        say('Last drawing action undone.');
        return;
      }
      const edit = session.edits.pop();
      if (!edit) return;
      replaceMark(session.marks, edit.id, edit.before, edit.index);
      if (session.pending?.mark.id === edit.id) {
        const previous = session.pending;
        session.pending = null;
        if (pendingChangesBeyond(previous, edit.before)) {
          session.pending = {...previous, before:edit.before};
        }
      }
      if (view.selected === edit.id) {
        if (!edit.before) {
          view.selected = null;
          if (!session.pending && view.panel === 'details') view.panel = 'notes';
        } else if (!session.pending) select(edit.id);
      }
      display(session.edits.length ? 'undo' : 'canvas');
      say('Last image edit undone.');
    }

    function pendingChangesBeyond(pending, restored) {
      const before = pending.before;
      if (!before || !restored) return false;
      const {mark} = pending;
      if (mark.notes === before.notes && mark.level === before.level && mark.strokes === before.strokes && mark.tool === before.tool) return false;
      pending.mark = {...restored,
        notes:mark.notes === before.notes ? restored.notes : mark.notes,
        level:mark.level === before.level ? restored.level : mark.level,
        strokes:mark.strokes === before.strokes ? restored.strokes : mark.strokes,
        tool:mark.tool === before.tool ? restored.tool : mark.tool};
      return true;
    }

    function removeMark() {
      const mark = selection();
      if (!mark || pendingDirty()) return;
      commit(mark.id, undefined);
      view.selected = null;
      session.pending = null;
      view.panel = 'notes';
      display('undo');
      say(`${mark.category} removed from this image. Undo restores it.`);
    }

    const commands = {
      close:closeRoute,
      save() {
        if (session.uploading) { say('Wait for the detail images to finish loading.'); return; }
        if (pendingDirty()) {
          view.panel = 'notes';
          drawRail();
          say('Save note or discard it before saving this image.');
          restoreFocus(editor, {key:canSave() ? 'save-note' : 'discard-note'});
          return;
        }
        if (!hasDraft(reportId, snapshot.id)) return;
        if (session.edits.length) {
          store.updateDraft(reportId, work => { work.images.find(item => item.id === imageId).marks = structuredClone(session.marks); });
          session.edits.length = 0;
        }
        CM.notify('Image saved to the report draft.');
        leave('images');
      },
      'zoom-in':() => zoomBy(1.25), 'zoom-out':() => zoomBy(0.8),
      fit() { view.zoom = 1; view.x = view.y = 0; camera(); },
      rotate() { view.turn = (view.turn+1)%4; sizePlane(); camera(); },
      select() { view.cameraTool = 'select'; camera(); }, pan() { view.cameraTool = 'pan'; camera(); },
      undo, delete:removeMark, 'save-note':saveNote, 'discard-note':discardNote,
      finish() {
        if (!session.pending.mark.strokes.length) return;
        session.pending.drawing = null;
        keyboardAnchor = null;
        display('notes');
      },
      'detail-upload':() => q(rail,'#cmi-detail-upload').click(),
    };

    editor.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target) return;
      const key = target.dataset.cmiFocus;
      if (Object.hasOwn(commands,key)) commands[key]();
      else if (key?.startsWith('section-')) {
        const next = key.slice(8);
        view.panel = view.panel === next ? null : next;
        drawRail(key);
      } else if (target.dataset.category) {
        if (pendingDirty()) { say('Save note or discard it before adding an annotation.'); return; }
        view.selected = null;
        const mark = {id:freshId(), category:target.dataset.category, tool:'rect', strokes:[], notes:'', level:1, details:[], date:new Date().toISOString()};
        session.pending = {mark, before:null, drawing:true};
        view.panel = 'notes';
        startTool(mark.tool);
        say(`Draw a ${mark.category.toLowerCase()} annotation.`);
      } else if (target.dataset.tool) startTool(target.dataset.tool);
      else if (target.dataset.mark) {
        if (select(target.dataset.mark)) display(key);
      } else if (target.dataset.photo) {
        openPhoto(editor, selection().details.find(photo => photo.id === target.dataset.photo), target);
      } else if (target.dataset.removePhoto) {
        const mark = selection();
        const details = mark.details.filter(photo => photo.id !== target.dataset.removePhoto);
        commit(mark.id, {...mark, details});
        if (session.pending?.mark.id === mark.id) {
          session.pending.before = selection();
          session.pending.mark.details = details;
        }
        display('detail-upload');
        say('Detail image removed. Undo restores it.');
      }
    });
    editor.addEventListener('input', event => {
      const target = event.target;
      const key = target.dataset.cmiFocus;
      if (key === 'category-search') {
        view.filter = target.value;
        q(rail,'.cmi-categories').innerHTML = categoryButtons();
      } else if (key === 'notes' || key === 'level') {
        const mark = session.pending.mark;
        if (key === 'notes') mark.notes = target.value;
        else {
          mark.level = Number(target.value);
          q(rail,'.cmi-level-label output').value = mark.level;
        }
        focusKey(rail,'save-note').disabled = !canSave();
        focusKey(rail,'discard-note').disabled = !pendingDirty();
        camera();
      }
    });
    editor.addEventListener('change', async event => {
      const key = event.target.dataset.cmiFocus;
      if (key === 'image-switch') {
        view.focus = focusBeforeSwitch ?? {key:'image-switch'};
        rememberGeometry();
        CM.go({...route, imageId:event.target.value, selectedMarkId:null});
      } else if (key === 'evidence-select' && event.target.value) {
        const item = snapshot.images.find(candidate => candidate.id === event.target.value);
        attach(selection().id, [labelAssets(item)]);
      } else if (event.target.id === 'cmi-detail-upload') {
        const mark = selection();
        const files = Array.from(event.target.files);
        if (!files.length) return;
        const room = 3 - mark.details.length;
        if (files.length > room) say(`Only ${room} more ${room === 1 ? 'detail image can' : 'detail images can'} be attached.`);
        session.uploading = loadFiles(files.slice(0, room));
        event.target.value = '';
        focusKey(rail,'detail-upload').disabled = true;
        const photos = await session.uploading;
        session.uploading = null;
        attach(mark.id, photos);
        if (!photos.length && editor.isConnected) drawRail('detail-upload');
      }
    });

    let focusBeforeSwitch;
    const switcher = focusKey(editor,'image-switch');
    function rememberSwitch() {
      if (view.focus?.key !== 'image-switch') focusBeforeSwitch = view.focus;
    }
    editor.addEventListener('focusout', event => {
      if (event.relatedTarget === switcher) rememberSwitch();
    });
    switcher.addEventListener('pointerdown', rememberSwitch);

    function sourcePoint(event) {
      const matrix = overlay.getScreenCTM();
      const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      return {x:Math.round(Math.min(1000, Math.max(0, pt.x))), y:Math.round(Math.min(1000, Math.max(0, pt.y)))};
    }

    function resizeGeometry(resize, point) {
      const {left,top,width,height} = resize.bounds;
      const offX = point.x - resize.origin.x;
      const offY = point.y - resize.origin.y;
      if (Math.hypot(offX,offY) < 4) return null;
      const right = resize.corner % 2 !== 0;
      const bottom = resize.corner >= 2;
      const x = right ? left + width : left;
      const y = bottom ? top + height : top;
      const limit = (n, min, max) => Math.max(min, Math.min(max, n));
      const nextLeft = right ? left : limit(x+offX,0,left+width-5);
      const nextTop = bottom ? top : limit(y+offY,0,top+height-5);
      const nextRight = right ? limit(x+offX,left+5,1000) : left+width;
      const nextBottom = bottom ? limit(y+offY,top+5,1000) : top+height;
      return session.pending.mark.strokes.map(stroke => stroke.map(pt => ({
        x:Math.round(nextLeft+(pt.x-left)*(nextRight-nextLeft)/width),
        y:Math.round(nextTop+(pt.y-top)*(nextBottom-nextTop)/height),
      })));
    }

    stage.addEventListener('pointerdown', event => {
      if (gesture || ![0,1].includes(event.button)) return;
      const hit = event.target.closest('[data-overlay-mark]');
      const draw = isDrawing() && stage.dataset.interaction === 'draw' && event.button === 0;
      if (draw && !plane.contains(event.target)) return;
      const corner = event.target.dataset.corner;
      if (draw) gesture = {kind:'draw', id:event.pointerId, stroke:[sourcePoint(event)]};
      else if (corner !== undefined && event.button === 0 && stage.dataset.interaction === 'select') {
        gesture = {kind:'resize', id:event.pointerId, corner:Number(corner), origin:sourcePoint(event), bounds:extents(session.pending.mark.strokes)};
      } else gesture = {kind:'pan', id:event.pointerId, x:event.clientX, y:event.clientY, baseX:view.x, baseY:view.y, hit, moved:false};
      stage.focus({preventScroll:true});
      stage.setPointerCapture(event.pointerId);
      if (draw) {
        keyboardAnchor = null;
        keyboardVisible = false;
        drawOverlay(); camera();
      }
      event.preventDefault();
    });
    stage.addEventListener('pointermove', event => {
      if (!gesture || gesture.id !== event.pointerId) return;
      if (gesture.kind === 'pan') {
        const dx = event.clientX - gesture.x;
        const dy = event.clientY - gesture.y;
        if (gesture.moved || Math.hypot(dx,dy) >= 4) {
          gesture.moved = true;
          view.x = gesture.baseX + dx;
          view.y = gesture.baseY + dy;
          transformPlane();
        }
      } else if (gesture.kind === 'resize') {
        gesture.resized = resizeGeometry(gesture,sourcePoint(event));
        scheduleOverlay();
      } else {
        const point = sourcePoint(event);
        const stroke = gesture.stroke;
        if (session.pending.mark.tool === 'rect' || session.pending.mark.tool === 'ellipse') stroke[1] = point;
        else if (Math.hypot(point.x-stroke.at(-1).x,point.y-stroke.at(-1).y) >= 2) stroke.push(point);
        scheduleOverlay();
      }
    });
    stage.addEventListener('pointerup', event => {
      if (!gesture || gesture.id !== event.pointerId) return;
      const ended = gesture;
      gesture = null;
      if (ended.kind === 'draw') {
        const point = sourcePoint(event);
        if (session.pending.mark.tool === 'rect' || session.pending.mark.tool === 'ellipse') ended.stroke[1] = point;
        else ended.stroke.push(point);
        if (!addStroke(ended.stroke)) { drawOverlay(); camera(); }
      } else if (ended.kind === 'resize') {
        const resized = resizeGeometry(ended,sourcePoint(event));
        if (resized) {
          rememberEditGeometry();
          session.pending.mark.strokes = resized;
          view.panel = 'notes';
        }
        display('canvas');
      } else if (ended.hit && !ended.moved && view.cameraTool === 'select' && !panKey && event.button === 0) {
        const id = ended.hit.dataset.overlayMark;
        if (select(id)) display(`mark:${id}`);
      }
    });
    function cancelImageInput() {
      if (!stage.isConnected || (!gesture && !panKey)) return;
      const interrupted = gesture;
      gesture = null;
      panKey = false;
      if (interrupted && stage.hasPointerCapture(interrupted.id)) stage.releasePointerCapture(interrupted.id);
      if (interrupted && interrupted.kind !== 'pan') drawOverlay();
      camera();
    }

    stage.addEventListener('pointercancel', event => {
      if (gesture?.id === event.pointerId) cancelImageInput();
    });
    CM.cancelImageInput = cancelImageInput;
    stage.addEventListener('wheel', event => {
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 1.15 : 1/1.15,event);
    }, {passive:false});
    stage.addEventListener('keyup', event => {
      if (event.code === 'Space' && panKey) { panKey = false; camera(); }
    });
    stage.addEventListener('blur', () => { if (panKey) { panKey = false; camera(); } });
    editor.addEventListener('keydown', event => {
      const key = event.key;
      const target = event.target;
      if (target.closest('dialog') || target.matches('input, textarea, select')) return;
      let command;
      const markId = target.dataset.overlayMark;
      if (markId && (key === 'Enter' || key === ' ')) {
        if (select(markId)) display(`mark:${markId}`);
      } else if (editable && (event.metaKey || event.ctrlKey) && key.toLowerCase() === 'z' && !event.shiftKey) command = 'undo';
      else if (editable && (key === 'Delete' || (key === 'Backspace' && markId))) command = 'delete';
      else if (key === 'Escape') {
        if (gesture || keyboardAnchor) { gesture = keyboardAnchor = null; rememberGeometry(); drawOverlay(); camera(); }
        else if (pendingDirty()) discardNote();
        else closeRoute();
      } else if (target === stage) {
        const dx = Number(key === 'ArrowRight') - Number(key === 'ArrowLeft');
        const dy = Number(key === 'ArrowDown') - Number(key === 'ArrowUp');
        const drawing = stage.dataset.interaction === 'draw';
        if (dx || dy) {
          if (drawing) {
            const step = event.shiftKey ? 40 : 10;
            const [sourceX, sourceY] = [[dx,dy],[dy,-dx],[-dx,-dy],[-dy,dx]][view.turn];
            view.cursor = {x:Math.max(0,Math.min(1000,view.cursor.x+sourceX*step)), y:Math.max(0,Math.min(1000,view.cursor.y+sourceY*step))};
            keyboardVisible = true;
            drawOverlay();
          } else { view.x += dx*28; view.y += dy*28; camera(); }
        } else if (drawing && key === 'Enter') {
          if (keyboardAnchor) addStroke([...keyboardAnchor, view.cursor]);
          else { keyboardVisible = true; keyboardAnchor = [view.cursor]; }
          rememberGeometry();
          drawOverlay(); camera();
        } else if (drawing && event.code === 'Space') {
          if (keyboardAnchor && ['line','shape'].includes(session.pending.mark.tool)) keyboardAnchor.push(view.cursor);
          drawOverlay();
        } else if (!drawing && event.code === 'Space') { panKey = true; camera(); }
        else if (key === '+' || key === '=') command = 'zoom-in';
        else if (key === '-' || key === '−') command = 'zoom-out';
        else if (key === '0') command = 'fit';
        else return;
      } else return;
      if (command) commands[command]();
      event.preventDefault();
      event.stopPropagation();
    });

    function measureSource() {
      if (!source.naturalWidth) return;
      width = source.naturalWidth;
      height = source.naturalHeight;
      sizePlane();
    }
    source.addEventListener('load', measureSource);
    observer = new ResizeObserver(sizePlane);
    observer.observe(stage);
    display(focusAtEntry || 'canvas');
    session.uploading?.then(() => {
      if (editor.isConnected && view.panel === 'details') drawRail(rail.contains(document.activeElement));
    });
    measureSource();
  };
})();
