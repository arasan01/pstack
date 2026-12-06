const photoPeople = (() => {
  const scopes = [['all', 'All Skin'], ['face', 'Face Skin'], ['body', 'Body Skin']];
  const controls = [
    ['amount', 'Amount', 0, 100], ['temperature', 'Temperature', -100, 100],
    ['tint', 'Tint', -100, 100], ['saturation', 'Saturation', -100, 100], ['lightness', 'Lightness', -100, 100],
  ];
  const bound = (value, min, max) => Math.max(min, Math.min(max, value));
  const luma = (r, g, b) => r * .2126 + g * .7152 + b * .0722;

  function paintEllipses(ctx, width, height, ellipses, color) {
    for (const { x, y, rx, ry } of ellipses) {
      ctx.save();
      ctx.translate(x * width, y * height);
      ctx.scale(rx * width, ry * height);
      const edge = ctx.createRadialGradient(0, 0, .69, 0, 0, 1);
      edge.addColorStop(0, color);
      edge.addColorStop(1, '#0000');
      ctx.fillStyle = edge;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function paintRegion(ctx, width, height, person, scope, color) {
    if (scope !== 'face') paintEllipses(ctx, width, height, person.body, color);
    if (scope !== 'body') paintEllipses(ctx, width, height, person.face, color);
    if (scope === 'body') {
      ctx.globalCompositeOperation = 'destination-out';
      paintEllipses(ctx, width, height, person.face, '#000');
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function combine(all, scoped) {
    return controls.map(([key, , min, max]) => bound((all?.[key] ?? 0) + (scoped?.[key] ?? 0), min, max));
  }

  function apply(imageData, crop, settings, shot) {
    if (!shot?.people?.length || !settings.people) return;
    const { width, height, data } = imageData;
    for (const [index, personEdit] of Object.entries(settings.people)) {
      const person = shot.people[index];
      if (!person) continue;
      const [rt, gt, bt] = person.target;
      const targetLuma = luma(rt, gt, bt);
      for (const scope of ['face', 'body']) {
        const values = combine(personEdit.all, personEdit[scope]);
        if (!person[scope].length || !values.some(Boolean)) continue;
        const [amount, temperature, tint, saturation, lightness] = values;
        const mask = photoLayers.maskCanvas(width, height, crop, (ctx, w, h) => paintRegion(ctx, w, h, person, scope, '#fff'));
        const coverage = mask.getContext('2d').getImageData(0, 0, width, height).data;
        const uniformity = amount / 100;
        const chroma = 1 + saturation / 100;
        const warm = temperature * .54;
        const magenta = tint * .39;
        const light = lightness * .92;
        for (let i = 0; i < data.length; i += 4) {
          if (!coverage[i + 3] || !data[i + 3]) continue;
          const opacity = coverage[i + 3] / 255;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const luminance = luma(r, g, b);
          const red = luminance + ((r - luminance) * (1 - uniformity) + (rt - targetLuma) * uniformity) * chroma + warm + magenta * .42 + light;
          const green = luminance + ((g - luminance) * (1 - uniformity) + (gt - targetLuma) * uniformity) * chroma - magenta + light;
          const blue = luminance + ((b - luminance) * (1 - uniformity) + (bt - targetLuma) * uniformity) * chroma - warm + magenta * .42 + light;
          data[i] += (red - r) * opacity;
          data[i + 1] += (green - g) * opacity;
          data[i + 2] += (blue - b) * opacity;
        }
      }
    }
  }

  function mount(bridge) {
    const { mount, picture } = bridge;
    mount.innerHTML = `
      <section class="people-selector" aria-labelledby="people-selector-title">
        <h2 id="people-selector-title">Retouch People Selector</h2>
        <p class="editor-note" id="people-empty" role="status"></p>
        <div id="people-selector-controls" hidden>
          <div class="people-faces" id="people-faces" role="group" aria-label="People in this portrait"></div>
          <label class="people-option"><input type="checkbox" id="people-show-faces"> Show Face Outlines</label>
        </div>
      </section>
      <section class="people-tone" id="people-tone" aria-labelledby="people-tone-title" hidden>
        <h2 id="people-tone-title">Skin Tone Retouching</h2>
        <div class="people-scope" role="radiogroup" aria-label="Skin region">
          ${scopes.map(([id, label]) => `<label><input type="radio" name="people-scope" value="${id}"><span>${label}</span></label>`).join('')}
        </div>
        <label class="people-option"><input type="checkbox" id="people-show-mask"> Show Skin Mask</label>
        <div class="people-uniformity"><strong>Skin Uniformity</strong><span id="people-target" role="img"></span></div>
        ${controls.map(([id, label, min, max]) => `<div class="adjustment people-adjustment">
          <label for="people-${id}">${label}</label><input type="range" id="people-${id}" min="${min}" max="${max}" value="0">
          <output for="people-${id}">0</output>
        </div>`).join('')}
        <p class="editor-note people-note">Uses authored skin regions for this portrait.</p>
      </section>`;
    const get = id => mount.querySelector(`#people-${id}`);
    const faces = get('faces');
    const empty = get('empty');
    const selector = get('selector-controls');
    const tone = get('tone');
    const showFaces = get('show-faces');
    const showMask = get('show-mask');
    const target = get('target');
    const scopeInputs = mount.querySelectorAll('input[name="people-scope"]');
    const sliders = controls.map(([key]) => [key, get(key)]);
    const overlay = document.createElement('canvas');
    overlay.className = 'people-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.dataset.adjustedOverlay = '';
    overlay.style.position = 'absolute';
    overlay.style.pointerEvents = 'none';
    overlay.style.zIndex = '1';
    overlay.hidden = true;
    picture.append(overlay);
    let lastShot, frame, overlayCache, gesture;
    const thumbnailButtons = [];
    const current = () => bridge.variant()?.shot;
    const viewState = () => bridge.view().people ??= { active: 0, scope: 'all', faces: false, mask: false };
    const activeState = () => {
      const shot = current();
      if (!shot?.people?.length) return null;
      return { shot, view: viewState() };
    };

    function addFaceButton() {
      const index = thumbnailButtons.length;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'people-face';
      const crop = document.createElement('canvas');
      crop.width = crop.height = 58;
      crop.setAttribute('aria-hidden', 'true');
      const number = document.createElement('span');
      number.textContent = index + 1;
      number.setAttribute('aria-hidden', 'true');
      button.append(crop, number);
      button.addEventListener('click', () => {
        viewState().active = index;
        update();
      });
      faces.append(button);
      thumbnailButtons.push({ button, crop });
    }

    function loadFaces(shot) {
      const people = shot?.people ?? [];
      while (thumbnailButtons.length > people.length) thumbnailButtons.pop().button.remove();
      while (thumbnailButtons.length < people.length) addFaceButton();
      if (!people.length) return;
      for (const [index, { button, crop }] of thumbnailButtons.entries()) {
        button.setAttribute('aria-label', `${index + 1} · ${people[index].name}`);
        crop.getContext('2d').clearRect(0, 0, crop.width, crop.height);
      }
      const image = new Image();
      image.addEventListener('load', () => {
        if (lastShot !== shot) return;
        const { naturalWidth: w, naturalHeight: h } = image;
        for (const [index, { crop }] of thumbnailButtons.entries()) {
          const { x, y, width, height } = people[index].faceBounds;
          const side = Math.min(w, h, Math.max(width * w, height * h) * 1.1);
          const left = bound((x + width / 2) * w - side / 2, 0, w - side);
          const top = bound((y + height / 2) * h - side / 2, 0, h - side);
          crop.getContext('2d').drawImage(image, left, top, side, side, 0, 0, crop.width, crop.height);
        }
      }, { once: true });
      image.src = shot.src;
    }

    function drawFaceOutlines(ctx, w, h, people, active, line) {
      for (const [index, person] of people.entries()) {
        const { x, y, width, height } = person.faceBounds;
        const left = x * w, top = y * h;
        const right = (x + width) * w, bottom = (y + height) * h;
        const corner = Math.min(right - left, bottom - top) * .25;
        const points = [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]];
        ctx.beginPath();
        for (const [a, b, sx, sy] of points) {
          ctx.moveTo(a, b + corner * sy);
          ctx.lineTo(a, b);
          ctx.lineTo(a + corner * sx, b);
        }
        ctx.lineWidth = line * 2.4;
        ctx.strokeStyle = '#272425';
        ctx.stroke();
        ctx.lineWidth = line;
        ctx.strokeStyle = index === active ? '#ffb35d' : '#f4f2ed';
        ctx.stroke();
      }
    }

    function updateOverlay() {
      const state = activeState();
      const crop = bridge.geometry();
      const view = bridge.view();
      overlay.hidden = !frame || !crop || !bridge.editable() || !state || Boolean(mount.closest('[hidden]'))
        || (!state.view.faces && !state.view.mask) || (view.comparing && view.mode === 'full');
      if (overlay.hidden) return;
      const { shot, view: { active, scope, faces, mask } } = state;
      const { left, top, width, height } = frame;
      overlay.style.left = `${left}px`;
      overlay.style.top = `${top}px`;
      overlay.style.width = `${width}px`;
      overlay.style.height = `${height}px`;
      const pixelScale = Math.min(1, 880 / Math.max(crop.width, crop.height));
      const w = Math.max(1, Math.round(crop.width * pixelScale));
      const h = Math.max(1, Math.round(crop.height * pixelScale));
      const signature = [active, scope, faces, mask, crop.turn, crop.x, crop.y, crop.cw, crop.ch, w, h].join('/');
      if (overlayCache?.shot === shot && overlayCache.signature === signature) return;
      const rendered = photoLayers.maskCanvas(w, h, crop, (ctx, sourceW, sourceH) => {
        if (mask) paintRegion(ctx, sourceW, sourceH, shot.people[active], scope, 'rgb(57 151 223 / .58)');
        if (faces) drawFaceOutlines(ctx, sourceW, sourceH, shot.people, active, 1.5 / pixelScale);
      });
      overlay.width = w;
      overlay.height = h;
      overlay.getContext('2d').drawImage(rendered, 0, 0);
      overlayCache = { shot, signature };
    }

    function update() {
      const shot = current();
      if (shot !== lastShot) {
        lastShot = shot;
        loadFaces(shot);
      }
      const state = activeState();
      selector.hidden = tone.hidden = !state;
      empty.hidden = Boolean(state);
      const message = shot ? 'No authored people in this image.' : 'Select a portrait to retouch.';
      if (empty.textContent !== message) empty.textContent = message;
      if (state) {
        const { active, scope, faces, mask } = state.view;
        for (const [index, { button }] of thumbnailButtons.entries()) button.setAttribute('aria-pressed', index === active);
        for (const input of scopeInputs) input.checked = input.value === scope;
        showFaces.checked = faces;
        showMask.checked = mask;
        const rgb = state.shot.people[active].target;
        target.style.background = `rgb(${rgb.join(' ')})`;
        target.setAttribute('aria-label', `Target skin tone RGB ${rgb.join(', ')}`);
        const values = bridge.edit().people?.[active]?.[scope];
        for (const [key, slider] of sliders) {
          slider.value = values?.[key] ?? 0;
          slider.nextElementSibling.value = slider.value;
        }
      }
      updateOverlay();
    }

    function setView(key, value) {
      viewState()[key] = value;
      update();
    }

    for (const input of scopeInputs) input.addEventListener('change', () => setView('scope', input.value));
    showFaces.addEventListener('change', () => setView('faces', showFaces.checked));
    showMask.addEventListener('change', () => setView('mask', showMask.checked));

    function changeSlider(key, slider) {
      if (!gesture) {
        const { active, scope } = viewState();
        const before = bridge.edit().people ?? {};
        gesture = { slider, before, active, scope };
      }
      const { before, active, scope } = gesture;
      const person = before[active];
      const value = slider.valueAsNumber;
      if (value === (person?.[scope]?.[key] ?? 0)) return null;
      return { people: { ...before, [active]: { ...person, [scope]: { ...person?.[scope], [key]: value } } } };
    }

    for (const [key, slider] of sliders) {
      slider.addEventListener('input', () => {
        if (!bridge.editable()) return;
        const patch = changeSlider(key, slider);
        gesture.patch = patch;
        slider.nextElementSibling.value = slider.value;
        bridge.preview(patch);
      });
      slider.addEventListener('change', () => {
        if (gesture?.slider !== slider) return;
        const { patch } = gesture;
        gesture = undefined;
        if (patch) bridge.commit(patch);
      });
      slider.addEventListener('pointercancel', () => {
        if (gesture?.slider !== slider) return;
        gesture = undefined;
        bridge.preview(null);
        update();
      });
    }

    return {
      update,
      layout(next) { frame = next; updateOverlay(); },
      stop() {
        overlay.hidden = true;
        if (!gesture) return;
        gesture = undefined;
        bridge.preview(null);
      },
    };
  }

  return { mount, apply };
})();
