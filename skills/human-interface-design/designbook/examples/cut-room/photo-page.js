(() => {
  const app = window.resolve;
  const viewByProject = new WeakMap();
  const neutralCrop = { zoom: 1, x: 0, y: 0 };
  const neutralGrade = { offset: 0, saturation: 1 };
  const matchingRating = {
    all: () => true,
    unrated: photo => photo.rating === 0,
    three: photo => photo.rating >= 3,
    four: photo => photo.rating >= 4,
    five: photo => photo.rating === 5
  };
  const icon = name => `<svg aria-hidden="true" class="ico"><use href="#${name}"/></svg>`;
  const tool = (key, label, graphic, pressed = false) => `<button type="button" data-tool="${key}"${pressed ? ' aria-pressed="false"' : ''}>${graphic ? icon(graphic) : ''}${label}</button>`;
  const adjustment = (group, key, label, min, max, step) => `<label for="rp-${key}">${label}</label><input id="rp-${key}" data-group="${group}" data-field="${key}" type="range" min="${min}" max="${max}" step="${step}"><output id="rp-${key}-value" for="rp-${key}"></output>`;
  const photoGridKeys = new WeakMap();
  let root, ui, refs, owner, albumsRendered, pictureKey;

  function mount(section) {
    root = section;
    root.classList.add('resolve-photo');
    root.innerHTML = `<div class="rp-workspace">
      <header class="rp-toolbar">
        <div class="rp-tools" aria-label="Layout" role="group">
          ${tool('albums','Albums','folder',true)}${tool('lightbox','LightBox',null,true)}
        </div>
        <span id="rp-location"></span>
        <div class="rp-tools rp-tools-right" aria-label="Photo tools" role="group">
          ${tool('original','Original',null,true)}${tool('inspector','Inspector','ins',true)}${tool('undo','Undo','undo')}
        </div>
      </header>
      <div class="rp-stage">
        <nav class="rp-albums" id="rp-albums" aria-label="Photo Albums">
          <header class="rp-head">Albums</header>
          <div id="rp-album-items" class="rp-album-items"></div>
        </nav>
        <section class="rp-viewer" aria-label="Photo Viewer">
          <header class="rp-head rp-viewer-head"><b id="rp-title"></b><small id="rp-view-mode"></small></header>
          <div class="rp-picture" id="rp-picture">
            <canvas id="rp-canvas" width="640" height="360" role="img"></canvas>
          </div>
          <div class="rp-lightbox" id="rp-lightbox" aria-label="LightBox photos" hidden></div>
          <div class="rp-empty" id="rp-empty" hidden><p id="rp-empty-message"></p>${tool('clear-filter','Show all photos')}</div>
          <div class="rp-view-tools" id="rp-view-tools">
            <div class="rp-step">
              <button type="button" data-tool="prev" aria-label="Previous photo">‹</button>
              <span id="rp-position"></span>
              <button type="button" data-tool="next" aria-label="Next photo">›</button>
            </div>
            <div class="rp-stars" aria-label="Photo rating" role="group">
              ${[1, 2, 3, 4, 5].map(n => `<button type="button" data-rating="${n}" aria-label="Rate ${n} ${n === 1 ? 'star' : 'stars'}" aria-pressed="false" title="${n} ${n === 1 ? 'star' : 'stars'}">★</button>`).join('')}
              <button type="button" data-rating="0" title="Clear rating" aria-label="Clear rating">×</button>
            </div>
          </div>
        </section>
        <aside class="rp-inspector" id="rp-inspector" aria-label="Photo Inspector">
          <header class="rp-head">Inspector<span>Photo</span></header>
          <div class="rp-inspector-body" id="rp-inspector-body">
            <section aria-label="Transform">
              <h3>Transform</h3>
              <div class="rp-fields">${adjustment('crop','zoom','Crop zoom',1,2.5,.01)}</div>
            </section>
            <section aria-label="Primary adjustments">
              <h3>Primary Adjustments</h3>
              <div class="rp-fields">
                ${adjustment('grade','offset','Offset',-.3,.3,.01)}
                ${adjustment('grade','saturation','Saturation',0,2,.01)}
              </div>
            </section>
            <section class="rp-file" aria-label="Original media">
              <h3>Source</h3>
              <dl><dt>Original</dt><dd id="rp-original-name"></dd><dt>Resolution</dt><dd>640 × 360</dd><dt>Source frame</dt><dd id="rp-source-frame"></dd></dl>
            </section>
            <div class="rp-inspector-tools">${tool('reset','Reset Adjustments')}</div>
          </div>
          <p id="rp-inspector-empty" class="rp-inspector-empty" hidden>No photo selected.</p>
        </aside>
      </div>
      <section class="rp-browser" aria-label="Photo filmstrip">
        <header class="rp-head rp-browser-head">
          <b id="rp-filmstrip-title"></b><span id="rp-count"></span>
          <div class="rp-browser-actions">
            <label for="rp-filter">Rating</label><select id="rp-filter" aria-label="Filter photos by rating">
              <option value="all">All ratings</option><option value="unrated">Unrated</option><option value="three">3 stars or more</option><option value="four">4 stars or more</option><option value="five">5 stars</option>
            </select>
            ${tool('color','Open in Color','colorIcon')}${tool('deliver','Deliver Photo','deliverIcon')}
          </div>
        </header>
        <div class="rp-filmstrip" id="rp-filmstrip"></div>
      </section>
    </div>`;
    refs = Object.fromEntries(Array.from(root.querySelectorAll('[id]'), el => [el.id.slice(3), el]));
    root.addEventListener('click', click);
    root.addEventListener('keydown', keyboard);
    refs.filter.addEventListener('change', () => {
      ui.filter = refs.filter.value;
      ui.original = false;
      render();
    });
    for (const input of root.querySelectorAll('[data-field]')) {
      input.addEventListener('input', () => preview(input));
      input.addEventListener('change', () => commit(input));
    }
  }

  function projectView() {
    if (owner !== app.project) {
      owner = app.project;
      if (!viewByProject.has(owner)) viewByProject.set(owner, {
        albumId: owner.albums[0].id, picks: new Map(), filter: 'all', lightbox: false,
        albums: true, inspector: true, original: false
      });
      ui = viewByProject.get(owner);
      albumsRendered = false;
      pictureKey = null;
      photoGridKeys.delete(refs.filmstrip);
      photoGridKeys.delete(refs.lightbox);
    }
  }

  function enter() {
    projectView();
    const context = owner.photoContext;
    if (context) {
      ui.albumId = context.albumId;
      ui.picks.set(context.albumId, context.photoId);
      const photo = owner.albums.find(album => album.id === context.albumId)?.photos.find(item => item.id === context.photoId);
      if (photo && !matchingRating[ui.filter](photo)) ui.filter = 'all';
      owner.photoContext = null;
    }
  }

  function selection() {
    const album = owner.albums.find(item => item.id === ui.albumId);
    const visible = album.photos.filter(matchingRating[ui.filter]);
    const photo = visible.find(item => item.id === ui.picks.get(album.id)) ?? visible[0];
    return { album, visible, photo };
  }

  function getTool(key) {
    return root.querySelector(`[data-tool="${key}"]`);
  }

  function updatePanel(key, active) {
    refs[key].hidden = !active;
    getTool(key).setAttribute('aria-pressed', active);
  }

  function render() {
    projectView();
    const { album, photo, visible } = selection();
    const hasPhotos = album.photos.length > 0;
    const focused = document.activeElement;
    updatePanel('albums', ui.albums);
    updatePanel('inspector', ui.inspector);
    refs.location.textContent = album.name;
    refs.filter.value = ui.filter;
    refs.filter.disabled = !hasPhotos;
    refs.title.textContent = ui.lightbox ? album.name : photo?.name ?? album.name;
    refs['view-mode'].textContent = ui.lightbox ? 'LightBox' : ui.original && photo ? 'Original' : 'Photo Viewer';
    refs['filmstrip-title'].textContent = album.name;
    refs.count.textContent = ui.filter === 'all' ? `${album.photos.length} photos` : `${visible.length} of ${album.photos.length} photos`;
    refs.lightbox.hidden = !ui.lightbox || !visible.length;
    refs.picture.hidden = ui.lightbox || !photo;
    refs.empty.hidden = Boolean(photo);
    refs['empty-message'].textContent = hasPhotos ? 'No photos match this filter.' : 'This album has no photos.';
    getTool('clear-filter').hidden = !hasPhotos;
    refs['view-tools'].hidden = !photo;
    refs['inspector-body'].hidden = !photo;
    refs['inspector-empty'].hidden = Boolean(photo);
    getTool('lightbox').setAttribute('aria-pressed', ui.lightbox);
    getTool('lightbox').disabled = !hasPhotos;
    getTool('original').setAttribute('aria-pressed', ui.original && !ui.lightbox);
    getTool('original').disabled = !photo || ui.lightbox;
    getTool('undo').disabled = !app.canUndoPhotos();
    getTool('color').disabled = getTool('deliver').disabled = !photo;
    renderAlbums(album.id);
    renderPhotos(visible, photo?.id);
    if (!photo) {
      if (hasPhotos && (refs['view-tools'].contains(focused) || refs['inspector-body'].contains(focused))) refs.filter.focus();
      return;
    }
    const index = visible.indexOf(photo);
    refs.position.textContent = `${index + 1} / ${visible.length}`;
    getTool('prev').disabled = index === 0;
    getTool('next').disabled = index === visible.length - 1;
    refs['original-name'].textContent = app.sources[photo.sourceId].name;
    refs['source-frame'].textContent = app.tc(photo.frame, 0);
    for (const star of root.querySelectorAll('[data-rating]')) {
      const rating = Number(star.dataset.rating);
      if (rating === 0) star.disabled = photo.rating === 0;
      else {
        star.toggleAttribute('data-filled', rating <= photo.rating);
        star.setAttribute('aria-pressed', rating === photo.rating);
      }
    }
    for (const input of root.querySelectorAll('[data-field]')) {
      input.value = photo[input.dataset.group][input.dataset.field];
      displayValue(input);
    }
    getTool('reset').disabled = photo.crop.zoom === 1 && photo.crop.x === 0 && photo.crop.y === 0 && photo.grade.offset === 0 && photo.grade.saturation === 1;
    if (!refs.picture.hidden) drawPicture(photo);
  }

  function renderAlbums(activeId) {
    if (!albumsRendered) {
      albumsRendered = true;
      refs['album-items'].replaceChildren(...owner.albums.map(album => card('album', album.id, album.name, album.photos[0], `${album.photos.length} photos`)));
    }
    markCards(refs['album-items'], 'album', activeId);
  }

  function renderPhotos(visible, activeId) {
    const key = JSON.stringify(visible.map(photo => [photo.id, photo.rating, photo.grade, photo.crop]));
    const containers = ui.lightbox ? [refs.filmstrip, refs.lightbox] : [refs.filmstrip];
    for (const container of containers) {
      if (photoGridKeys.get(container) !== key) {
        photoGridKeys.set(container, key);
        const focused = container.contains(document.activeElement) ? document.activeElement.dataset.photo : null;
        container.replaceChildren(...visible.map((photo, index) => card(
          'photo', photo.id, photo.name, photo,
          '★'.repeat(photo.rating) + '☆'.repeat(5 - photo.rating), index + 1, photo.rating
        )));
        if (focused) (container.querySelector(`[data-photo="${focused}"]`) ?? refs.filter).focus({ preventScroll: true });
      }
      markCards(container, 'photo', activeId);
    }
  }

  function markCards(container, type, activeId) {
    for (const el of container.children) el.setAttribute('aria-pressed', el.dataset[type] === activeId);
  }

  function card(type, id, name, photo, info, index, rating) {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset[type] = id;
    el.className = `rp-card rp-${type}-card`;
    el.setAttribute('aria-label', type === 'photo' ? `${name}, ${rating ? `${rating} ${rating === 1 ? 'star' : 'stars'}` : 'unrated'}` : `${name}, ${info}`);
    if (index) {
      const bar = document.createElement('span');
      bar.className = 'rp-card-meta';
      const ordinal = document.createElement('small');
      ordinal.textContent = String(index).padStart(2, '0');
      const stars = document.createElement('span');
      stars.textContent = info;
      bar.append(ordinal, stars);
      el.append(bar);
    }
    if (photo) {
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 108;
      if (type === 'photo') app.drawPhoto(canvas, photo);
      else paint(canvas, photo.sourceId, photo.frame);
      canvas.setAttribute('aria-hidden', 'true');
      el.append(canvas);
    } else {
      const folder = document.createElement('span');
      folder.className = 'rp-empty-cover';
      folder.innerHTML = icon('folder');
      el.append(folder);
    }
    const label = document.createElement('span');
    label.className = 'rp-card-name';
    label.textContent = name;
    el.append(label);
    if (type === 'album') {
      const count = document.createElement('small');
      count.textContent = info;
      el.append(count);
    }
    return el;
  }

  function drawPicture(photo) {
    const key = JSON.stringify([photo.id, ui.original, photo.grade, photo.crop]);
    if (key === pictureKey) return;
    pictureKey = key;
    if (ui.original) {
      paint(refs.canvas, photo.sourceId, photo.frame);
      refs.canvas.setAttribute('aria-label', `${photo.name}, original`);
    } else app.drawPhoto(refs.canvas, photo);
  }

  function displayValue(input) {
    const value = Number(input.value);
    refs[`${input.dataset.field}-value`].textContent = `${value > 0 && input.dataset.field === 'offset' ? '+' : ''}${value.toFixed(2)}${input.dataset.field === 'zoom' ? '×' : ''}`;
  }

  function preview(input) {
    const { photo } = selection();
    const { group, field } = input.dataset;
    displayValue(input);
    ui.original = false;
    ui.lightbox = false;
    refs.lightbox.hidden = true;
    refs.picture.hidden = false;
    refs.title.textContent = photo.name;
    refs['view-mode'].textContent = 'Photo Viewer';
    getTool('original').disabled = false;
    getTool('original').setAttribute('aria-pressed', 'false');
    getTool('lightbox').setAttribute('aria-pressed', 'false');
    drawPicture({ ...photo, [group]: { ...photo[group], [field]: Number(input.value) } });
  }

  function changePhoto(label, mutate) {
    const { album, photo } = selection();
    app.changePhotos(label, project => {
      const target = project.albums.find(item => item.id === album.id).photos.find(item => item.id === photo.id);
      mutate(target);
    });
  }

  function commit(input) {
    const { group, field } = input.dataset;
    const { photo } = selection();
    const value = Number(input.value);
    if (value !== photo[group][field]) changePhoto(`Adjust ${field}`, target => { target[group][field] = value; });
  }

  function choose(id) {
    const { album } = selection();
    ui.picks.set(album.id, id);
    ui.original = false;
    render();
    if (!ui.lightbox) refs.filmstrip.querySelector(`[data-photo="${id}"]`).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function step(by) {
    const { visible, photo } = selection();
    const next = visible[visible.indexOf(photo) + by];
    if (next) choose(next.id);
  }

  function handoff(page) {
    const { album, photo } = selection();
    owner.photoContext = { albumId: album.id, photoId: photo.id };
    if (!app.go(page)) owner.photoContext = null;
  }

  function click(event) {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.album) {
      ui.albumId = el.dataset.album;
      ui.original = false;
      render();
      return;
    }
    if (el.dataset.photo) {
      choose(el.dataset.photo);
      if (ui.lightbox && el.closest('.rp-lightbox') && event.detail !== 1) {
        ui.lightbox = false;
        render();
        refs.filmstrip.querySelector(`[data-photo="${el.dataset.photo}"]`).focus();
      }
      return;
    }
    if (el.dataset.rating !== undefined) {
      const value = Number(el.dataset.rating);
      if (selection().photo.rating !== value) changePhoto('Rate Photo', photo => { photo.rating = value; });
      return;
    }
    switch (el.dataset.tool) {
      case 'albums': ui.albums = !ui.albums; break;
      case 'inspector': ui.inspector = !ui.inspector; break;
      case 'lightbox': ui.lightbox = !ui.lightbox; break;
      case 'original': ui.original = !ui.original; break;
      case 'clear-filter': ui.filter = 'all'; render(); refs.filter.focus(); return;
      case 'undo': return app.undoPhotos();
      case 'prev': return step(-1);
      case 'next': return step(1);
      case 'color': return handoff('color');
      case 'deliver': return handoff('deliver');
      case 'reset': return changePhoto('Reset Photo Adjustments', photo => {
        Object.assign(photo.crop, neutralCrop);
        Object.assign(photo.grade, neutralGrade);
      });
    }
    render();
  }

  function keyboard(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing ||
        event.target.closest('select, input')) return;
    const { photo } = selection();
    if (!photo) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowRight' ? 1 : -1);
      if (event.target.dataset.photo) {
        event.target.parentElement.querySelector('[aria-pressed="true"]')?.focus();
      }
    } else if (/^[0-5]$/.test(event.key)) {
      event.preventDefault();
      const value = Number(event.key);
      if (value !== photo.rating) changePhoto('Rate Photo', target => { target.rating = value; });
    }
  }

  app.register('photo', { mount, enter, render });
})();
