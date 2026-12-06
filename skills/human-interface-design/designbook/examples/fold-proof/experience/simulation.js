(() => {
  'use strict';

  const FP = window.FoldProof;
  const titles = {fold: 'Folding Sheet Animation', reader: "3D Reader’s Spread Visualization"};
  const spreads = [[null, 1], [2, 3], [4, null]];
  const spreadOf = number => spreads.findIndex(pair => pair.includes(number));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const defaultCamera = {yaw: 0, pitch: -13, x: 0, y: 0, zoom: 1};
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const foldGeometry = `
    .sim-camera {
      position: relative;
      width: min(84cqw, calc(154cqh * var(--sim-page-ratio)));
      aspect-ratio: calc(2 * var(--sim-page-ratio));
      transform-style: preserve-3d;
      pointer-events: none;
    }
    .sim-leaf, .sim-hinge { position: absolute; inset-block: 0; }
    .sim-leaf { width: 50%; transform-style: preserve-3d; background: #dcd5c4; }
    .sim-fixed { left: 0; }
    .sim-moving { left: 50%; transform-origin: 0 center .5px; transform: rotateY(var(--sim-angle)); }
    .sim-hinge { left: 50%; z-index: 1; width: 1px; background: #504b41; transform: translateZ(.6px); }
    .sim-leaf .sim-art { position: absolute; inset: 0; backface-visibility: hidden; transform: translateZ(.16px); }
    .sim-leaf .sim-reverse-face { transform: rotateY(180deg) translateZ(.16px); }`;

  function facingSide(index, yaw, angle) {
    const radians = Math.PI / 180;
    const normal = Math.cos((yaw - (index ? angle : 0)) * radians);
    if (Math.abs(normal) < .004) return -1;
    const side = normal > 0 ? 0 : 1;
    if (angle === 180 && side === 0) return -1;
    return side;
  }

  function projectFold(camera, facesByLeaf, angle, heading, pose, focusTarget) {
    const yaw = heading + pose.yaw;
    camera.style.transform = `translate(${pose.x}px, ${pose.y}px) scale(${pose.zoom}) rotateX(${pose.pitch}deg) rotateY(${yaw}deg)`;
    camera.style.setProperty('--sim-angle', `${-angle}deg`);
    const shown = [];
    facesByLeaf.forEach((faces, index) => {
      const side = facingSide(index, yaw, angle);
      faces.forEach((face, i) => {
        const showing = i === side;
        if (!showing && focusTarget && face === document.activeElement) focusTarget.focus({preventScroll: true});
        if (face.hidden === showing) face.hidden = !showing;
        if (showing) shown.push(face.dataset.page);
      });
    });
    return shown.length ? `Visible pages: ${shown.join(' · ')}` : 'Edge-on';
  }

  function foldPlayer(read, write, shouldLoop, playButton, motion) {
    let frame = 0, last, direction;
    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      playButton.textContent = '▶ Play';
    }
    function advance(now) {
      const angle = Math.min(180, Math.max(0, read() + direction * Math.min(now - last, 80) / 16));
      last = now;
      write(angle);
      if (angle === 0 || angle === 180) {
        if (!shouldLoop()) return stop();
        direction *= -1;
      }
      frame = requestAnimationFrame(advance);
    }
    function toggle() {
      if (frame) return stop();
      if (motion.matches) return write(read() === 180 ? 0 : 180);
      if (read() === 180) write(0);
      last = performance.now();
      direction = 1;
      frame = requestAnimationFrame(advance);
      playButton.textContent = 'Ⅱ Pause';
    }
    return {stop, toggle};
  }

  function renderAngle(input, output, angle) {
    const rounded = Math.round(angle);
    input.value = rounded;
    input.setAttribute('aria-valuetext', `${rounded} degrees`);
    output.value = `${rounded}°`;
  }

  function startSavedFold(snapshot) {
    const camera = document.querySelector('.sim-camera');
    const stage = camera.parentElement;
    const faces = [...camera.querySelectorAll('.sim-leaf')].map(leaf => [...leaf.children]);
    const input = document.querySelector('#angle');
    const output = document.querySelector('#degrees');
    const loop = document.querySelector('#loop');
    const folios = document.querySelector('#folios');
    const play = document.querySelector('#play');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    loop.checked = snapshot.loop;
    let angle = snapshot.angle;
    function render() {
      const pose = {...snapshot.pose,
        x: snapshot.pose.x * stage.clientWidth / snapshot.width,
        y: snapshot.pose.y * stage.clientHeight / snapshot.height};
      folios.textContent = projectFold(camera, faces, angle, snapshot.heading, pose);
      renderAngle(input, output, angle);
    }
    const player = foldPlayer(() => angle, value => { angle = value; render(); }, () => loop.checked, play, motion);
    play.addEventListener('click', player.toggle);
    input.addEventListener('input', () => { player.stop(); angle = input.valueAsNumber; render(); });
    motion.addEventListener('change', () => { if (motion.matches) player.stop(); });
    new ResizeObserver(render).observe(stage);
    render();
  }

  function savedFold(camera, snapshot, title, relation, showFolios) {
    const htmlText = value => {
      const span = document.createElement('span');
      span.textContent = value;
      return span.innerHTML;
    };
    const model = camera.cloneNode(true);
    for (const button of model.querySelectorAll('.sim-art')) {
      const face = document.createElement('div');
      face.className = button.className;
      face.dataset.page = button.dataset.page;
      face.hidden = button.hidden;
      face.toggleAttribute('data-selected', button.getAttribute('aria-pressed') === 'true');
      face.setAttribute('role', 'img');
      face.setAttribute('aria-label', button.getAttribute('aria-label').replace(/^Select /, ''));
      face.append(...button.childNodes);
      button.replaceWith(face);
    }
    const script = [facingSide, projectFold, foldPlayer, renderAngle, startSavedFold].map(fn => fn.toString()).join('\n\n');
    return `<!doctype html>
<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">
<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'\">
<title>${htmlText(title)} — Folding Sheet Animation</title>
<style>
  :root { color-scheme: dark; font: 14px/1.4 'Segoe UI', system-ui, sans-serif; background: #34373e; color: #f5f5f6; }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  main { width: min(100% - 24px, ${Math.max(snapshot.width, 310)}px); margin: 22px auto; }
  h1 { font-size: 18px; margin: 0 0 2px; } p { margin: 0 0 10px; }
  .stage { display: grid; place-items: center; overflow: hidden; container-type: size; background: #484950; outline: 1px solid #70737b; aspect-ratio: ${snapshot.width} / ${snapshot.height}; max-height: calc(100dvh - 132px); min-height: 142px; }
  .controls { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-block: 10px; }
  #angle { flex: 1; min-width: 80px; accent-color: #b7d9e7; }
  #degrees { min-width: 4ch; text-align: end; }
  button { min-width: 80px; min-height: 32px; }
  button:focus-visible, input:focus-visible { outline: 2px solid #b7e8ff; outline-offset: 2px; }
  .sim-art { background: #fcfaf2; color: #585449; }
  .sim-art[data-selected]::after { content: ''; position: absolute; inset: 0; border: 2px solid #306079; }
  .sim-art img { display: block; width: 100%; height: 100%; object-fit: fill; }
  .sim-empty { display: grid; height: 100%; place-items: center; }
  ${foldGeometry}
</style></head><body>
<main style=\"--sim-page-ratio:${snapshot.ratio}\">
  <h1>Folding Sheet Animation</h1>
  <p>${htmlText(title)} · Offline HTML</p>
  <div class=\"stage\">${model.outerHTML}</div>
  <div class=\"controls\"><button type=\"button\" id=\"play\">▶ Play</button>
    <label><input type=\"checkbox\" id=\"loop\"> Loop</label>
    <label for=\"angle\">Fold progress</label><input id=\"angle\" type=\"range\" min=\"0\" max=\"180\" step=\"1\">
    <output id=\"degrees\" for=\"angle\"></output>
  </div>
  <p>${htmlText(relation)} <span id=\"folios\"${showFolios ? '' : ' hidden'}></span></p>
</main>
<script>
${script}

startSavedFold(${JSON.stringify(snapshot)});
</script></body></html>`;
  }

  function pageContent(container, slot) {
    container.replaceChildren();
    if (!slot.page) {
      const empty = document.createElement('span');
      empty.className = 'sim-empty';
      empty.textContent = 'Unassigned';
      container.append(empty);
      return;
    }
    const image = new Image();
    image.src = slot.page.art;
    image.alt = '';
    image.draggable = false;
    container.append(image);
  }

  function faceButton(slot, command) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sim-art';
    button.dataset.command = command;
    button.dataset.page = slot.number;
    button.setAttribute('aria-label', `Select page ${slot.number} — ${slot.page?.title ?? 'unassigned'}`);
    pageContent(button, slot);
    return button;
  }

  function mount({overlay}) {
    overlay.innerHTML = `<style>${foldGeometry}</style>
      <dialog class="sim-window" aria-labelledby="sim-title" aria-describedby="sim-part">
        <div class="sim-caption"><h2 id="sim-title"></h2><span id="sim-part"></span><button type="button" class="sim-close" data-command="close" aria-label="Close visualization">×</button></div>
        <section class="sim-work sim-fold" aria-label="Folding sheet" hidden>
          <div class="sim-tools">
            <div class="sim-group" role="group" aria-label="Fold playback">
              <button type="button" data-command="play">▶ Play</button>
              <label><input type="checkbox" data-setting="loop"> Loop</label>
              <label><input type="checkbox" data-setting="fold-folios"> Page numbers</label>
            </div>
            <div class="sim-group" role="group" aria-label="Rotate and pan folding sheet">
              <label class="sim-tool-select">Drag <select data-setting="tool"><option value="select">Select</option><option value="orbit">Rotate</option><option value="pan">Pan</option><option value="zoom">Zoom</option></select></label>
              <div class="sim-camera-buttons">
                <button type="button" data-command="orbit-left" aria-label="Rotate left" title="Rotate left">↶</button>
                <button type="button" data-command="orbit-right" aria-label="Rotate right" title="Rotate right">↷</button>
                <button type="button" data-command="orbit-up" aria-label="Rotate up" title="Rotate up">↥</button>
                <button type="button" data-command="orbit-down" aria-label="Rotate down" title="Rotate down">↧</button>
                <button type="button" data-command="pan-left" aria-label="Pan left" title="Pan left">←</button>
                <button type="button" data-command="pan-right" aria-label="Pan right" title="Pan right">→</button>
                <button type="button" data-command="pan-up" aria-label="Pan up" title="Pan up">↑</button>
                <button type="button" data-command="pan-down" aria-label="Pan down" title="Pan down">↓</button>
              </div>
            </div>
            <div class="sim-group" role="group" aria-label="Camera view">
              <button type="button" data-command="zoom-out" aria-label="Zoom out" title="Zoom out">−</button>
              <button type="button" data-command="zoom-in" aria-label="Zoom in" title="Zoom in">+</button>
              <button type="button" data-command="reset">Reset camera</button>
              <button type="button" data-command="flip">Flip sheet</button>
            </div>
            <div class="sim-group"><button type="button" data-command="save-animation">Save animation HTML…</button></div>
          </div>
          <div class="sim-stage sim-fold-stage" tabindex="0" role="group" aria-label="Folding sheet viewport. Arrow keys rotate; Shift and arrow keys pan.">
            <div class="sim-camera"><div class="sim-hinge" aria-hidden="true"></div></div>
          </div>
          <div class="sim-transport">
            <div class="sim-range"><label for="sim-angle">Fold progress</label><input id="sim-angle" type="range" min="0" max="180" step="1"><output id="sim-degrees" for="sim-angle"></output><button type="button" data-command="right-angle" aria-label="Set fold to 90 degrees">90°</button></div>
            <div class="sim-relation"><span class="sim-fold-relation"></span><span class="sim-visible-folios" aria-hidden="true"></span><button type="button" data-command="to-reader">Reader’s spread</button></div>
          </div>
        </section>
        <section class="sim-work sim-reader" aria-label="Reader’s spread" hidden>
          <div class="sim-tools">
            <div class="sim-group" role="group" aria-label="Reader display">
              <label><input type="checkbox" data-setting="reader-folios"> Page numbers</label>
              <label><input type="checkbox" data-setting="animation"> Animation</label>
            </div>
            <div class="sim-group sim-reader-nav" role="group" aria-label="Navigate pages">
              <button type="button" data-command="first" aria-label="First page" title="First page">|◀</button>
              <button type="button" data-command="previous" aria-label="Previous spread" title="Previous spread">◀</button>
              <button type="button" data-command="next" aria-label="Next spread" title="Next spread">▶</button>
              <button type="button" data-command="last" aria-label="Last page" title="Last page">▶|</button>
            </div>
          </div>
          <div class="sim-stage sim-reader-stage">
            <button type="button" class="sim-margin" data-command="previous" aria-label="Turn left margin to previous spread" title="Previous spread">‹</button>
            <div class="sim-book"></div>
            <button type="button" class="sim-margin" data-command="next" aria-label="Turn right margin to next spread" title="Next spread">›</button>
          </div>
          <div class="sim-transport">
            <div class="sim-range"><label for="sim-reader-page">Go to page</label><input id="sim-reader-page" type="range" min="1" max="4" step="1"><output id="sim-reader-count" for="sim-reader-page"></output></div>
            <div class="sim-relation"><span class="sim-reader-relation" aria-live="polite"></span><button type="button" data-command="to-fold"></button></div>
          </div>
        </section>
      </dialog>`;

    const get = selector => overlay.querySelector(selector);
    const dialog = get('dialog');
    const fold = get('.sim-fold');
    const reader = get('.sim-reader');
    const foldStage = get('.sim-fold-stage');
    const camera = get('.sim-camera');
    const book = get('.sim-book');
    const angleInput = get('#sim-angle');
    const pageInput = get('#sim-reader-page');
    const degrees = get('#sim-degrees');
    const count = get('#sim-reader-count');
    const foldRelation = get('.sim-fold-relation');
    const folioReadout = get('.sim-visible-folios');
    const readerRelation = get('.sim-reader-relation');
    const reverseButton = get('[data-command="to-fold"]');
    const readerLink = get('[data-command="to-reader"]');
    const playButton = get('[data-command="play"]');
    const settings = Object.fromEntries([...dialog.querySelectorAll('[data-setting]')].map(el => [el.dataset.setting, el]));
    const readerNav = [...reader.querySelectorAll('.sim-reader-nav button, .sim-margin')];
    const sessions = new Map();
    let active, sheet, pages, foldFaces, trackedLeaf, turn, drag;

    function session(partId) {
      if (!sessions.has(partId)) {
        sessions.set(partId, {
          fold: {page: 1, heading: 22, angle: 0, loop: false, folios: true, tool: 'orbit', camera: {...defaultCamera}},
          reader: {page: 1, animation: true, folios: true},
        });
      }
      return sessions.get(partId);
    }

    const foldState = () => active.session.fold;
    const readerState = () => active.session.reader;
    const foldTarget = () => active.reverse ?? foldState();
    const reverseOf = number => pages.find(page => page.leafId === pages[number - 1].leafId && page.number !== number).number;

    function readJobPart(part) {
      pages = [1, 2, 3, 4].map(number => FP.slot(part.id, number));
      sheet = FP.sheet(part.id);
      dialog.style.setProperty('--sim-page-ratio', part.trim.width / part.trim.height);
      get('#sim-part').textContent = active.mode === 'fold'
        ? `${part.name} · ${FP.resources.schemes.find(scheme => scheme.id === part.schemeId)?.label ?? 'Folding Sheet 1'}`
        : `${part.name} · ${part.trim.width} × ${part.trim.height} mm`;
    }

    function buildFold() {
      camera.querySelectorAll('.sim-leaf').forEach(leaf => leaf.remove());
      foldFaces = sheet.front.map((front, index) => {
        const back = sheet.back.find(page => page.leafId === front.leafId);
        const node = document.createElement('div');
        node.className = `sim-leaf ${index ? 'sim-moving' : 'sim-fixed'}`;
        const faces = [front, back].map(slot => faceButton(slot, 'fold-page'));
        faces[1].classList.add('sim-reverse-face');
        node.append(...faces);
        camera.append(node);
        return faces;
      });
      trackedLeaf = undefined;
    }

    function revealFoldPage() {
      const state = foldState();
      const target = foldTarget();
      const slot = pages[target.page - 1];
      const index = Number(sheet.front[1].leafId === slot.leafId);
      const side = slot.side === 'front' ? 0 : 1;
      if (facingSide(index, target.heading + state.camera.yaw, state.angle) !== side) {
        target.heading = (index ? state.angle : 0) + side * 180 + 22 - state.camera.yaw;
      }
    }

    function renderFold() {
      const {angle, camera: pose, folios, tool} = foldState();
      const {page, heading} = foldTarget();
      const visible = projectFold(camera, foldFaces, angle, heading, pose, foldStage);
      foldStage.dataset.tool = tool;
      const selectedLeaf = pages[page - 1].leafId;
      if (trackedLeaf !== selectedLeaf) {
        trackedLeaf = selectedLeaf;
        foldFaces.forEach(faces => faces.forEach(face => {
          face.setAttribute('aria-pressed', String(pages[Number(face.dataset.page) - 1].leafId === selectedLeaf));
        }));
      }
      if (folioReadout.textContent !== visible) folioReadout.textContent = visible;
      folioReadout.hidden = !folios;
      renderAngle(angleInput, degrees, angle);
      const relation = `Leaf ${sheet.front[1].leafId === pages[page - 1].leafId ? 'A' : 'B'} · Page ${page} ↔ ${reverseOf(page)}`;
      if (foldRelation.textContent !== relation) foldRelation.textContent = relation;
    }

    function renderReader() {
      const state = readerState();
      const spread = spreadOf(state.page);
      const displayed = spreads[spread];
      const focus = document.activeElement;
      const focusPage = book.contains(focus) ? focus.dataset.page : null;
      book.replaceChildren(...displayed.map((number, index) => {
        const leaf = document.createElement('div');
        leaf.className = `sim-book-leaf sim-book-${index ? 'right' : 'left'}`;
        if (!number) return leaf;
        const button = faceButton(pages[number - 1], 'reader-page');
        button.setAttribute('aria-pressed', String(number === state.page));
        const folio = document.createElement('span');
        folio.className = 'sim-book-folio';
        folio.setAttribute('aria-hidden', 'true');
        folio.textContent = number;
        leaf.append(button, folio);
        return leaf;
      }));
      reader.dataset.folios = String(state.folios);
      pageInput.value = state.page;
      const label = spread === 0 ? 'Front cover' : spread === spreads.length - 1 ? 'Back cover' : 'Pages 2–3';
      pageInput.setAttribute('aria-valuetext', `Page ${state.page}, ${label.toLowerCase()}`);
      count.value = `${state.page} / ${pages.length}`;
      const facing = displayed.find(number => number && number !== state.page);
      readerRelation.textContent = `${label}${facing ? ` · Page ${state.page} faces ${facing}` : ''}`;
      reverseButton.textContent = `Inspect reverse · page ${reverseOf(state.page)}`;
      for (const button of readerNav) {
        const backward = ['first', 'previous'].includes(button.dataset.command);
        button.disabled = backward ? spread === 0 : spread === spreads.length - 1;
      }
      if (focusPage) focusReaderPage(displayed.includes(Number(focusPage)) ? Number(focusPage) : state.page);
      else if (readerNav.includes(focus) && focus.disabled) focusReaderPage(state.page);
    }

    function focusReaderPage(number) {
      book.querySelector(`[data-page="${number}"]`)?.focus({preventScroll: true});
    }

    function stopTurn() {
      if (!turn) return;
      const previous = turn;
      turn = undefined;
      previous.animation.cancel();
      previous.leaf.remove();
      previous.destination.classList.remove('sim-turn-destination');
    }

    function turnTo(number, animate) {
      const state = readerState();
      if (number === state.page) return;
      stopTurn();
      const before = spreadOf(state.page);
      const after = spreadOf(number);
      state.page = number;
      renderReader();
      if (!animate || !state.animation || reducedMotion.matches || Math.abs(before - after) !== 1) return;
      const forward = after > before;
      const sourceIndex = forward ? 1 : 0;
      const moving = spreads[before][sourceIndex];
      const landing = spreads[after][1 - sourceIndex];
      if (!moving || reverseOf(moving) !== landing) return;
      const destination = book.querySelector(`.sim-book-leaf:has([data-page="${landing}"])`);
      destination.classList.add('sim-turn-destination');
      const leaf = document.createElement('div');
      leaf.className = `sim-turn ${forward ? 'sim-forward' : 'sim-backward'}`;
      leaf.setAttribute('aria-hidden', 'true');
      for (const [index, page] of [moving, landing].entries()) {
        const face = document.createElement('div');
        face.className = index ? 'sim-turn-face sim-reverse-face' : 'sim-turn-face';
        pageContent(face, pages[page - 1]);
        leaf.append(face);
      }
      book.append(leaf);
      const direction = forward ? -1 : 1;
      const animation = leaf.animate([{transform: 'rotateY(0deg)'}, {transform: `rotateY(${direction * 180}deg)`}],
        {duration: 360, easing: 'cubic-bezier(.4,.06,.5,1)', fill: 'both'});
      turn = {leaf, animation, destination};
      animation.onfinish = stopTurn;
    }

    function showMode(mode, reveal = false) {
      stopFold();
      stopTurn();
      finishDrag();
      active.mode = mode;
      dialog.dataset.mode = mode;
      fold.hidden = mode !== 'fold';
      reader.hidden = mode !== 'reader';
      get('#sim-title').textContent = titles[mode];
      readJobPart(FP.part(active.partId));
      if (mode === 'fold') {
        const state = foldState();
        settings.loop.checked = state.loop;
        settings['fold-folios'].checked = state.folios;
        settings.tool.value = state.tool;
        readerLink.textContent = active.reverse ? 'Return to Reader' : 'Reader’s spread';
        buildFold();
        if (reveal) revealFoldPage();
        renderFold();
      } else {
        const state = readerState();
        settings['reader-folios'].checked = state.folios;
        settings.animation.checked = state.animation;
        renderReader();
      }
    }

    function focusReturn(invoker) {
      if (invoker?.isConnected && invoker.getClientRects().length) return invoker;
      if (invoker?.id) {
        const replacement = document.getElementById(invoker.id);
        if (replacement?.getClientRects().length) return replacement;
      }
      for (const name of ['data-focus', 'data-pf-key']) {
        const key = invoker?.getAttribute(name);
        if (!key) continue;
        const replacement = document.querySelector(`[${name}="${CSS.escape(key)}"]`);
        if (replacement?.getClientRects().length) return replacement;
      }
      return document.getElementById('wb-active-job');
    }

    function open(mode, {partId = FP.context().partId, slot, invoker = document.activeElement} = {}) {
      const part = FP.part(partId);
      if (part?.kind !== 'imposition' || !part.schemeId) return false;
      const state = session(partId);
      const view = state[mode];
      const contextualPage = typeof slot === 'number' ? slot : slot?.number;
      const newTarget = [1, 2, 3, 4].includes(contextualPage) && contextualPage !== view.invokedPage;
      if (newTarget) view.page = view.invokedPage = contextualPage;
      active = {partId, mode, session: state, invoker: dialog.open ? active.invoker : invoker};
      showMode(mode, mode === 'fold' && newTarget);
      if (!dialog.open) dialog.showModal();
      if (mode === 'reader') focusReaderPage(view.page);
      else angleInput.focus({preventScroll: true});
      return true;
    }

    const {stop: stopFold, toggle: playFold} = foldPlayer(
      () => foldState().angle,
      value => { foldState().angle = value; renderFold(); },
      () => foldState().loop,
      playButton,
      reducedMotion,
    );

    function saveAnimation() {
      const {angle, camera: pose, loop, folios} = foldState();
      const {heading} = foldTarget();
      const part = FP.part(active.partId);
      const job = FP.job();
      const title = [job.number, job.name, part.name].filter(Boolean).join(' · ');
      const filename = title.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'Fold-Proof';
      const snapshot = {angle, heading, pose, loop, ratio: part.trim.width / part.trim.height,
        width: foldStage.clientWidth, height: foldStage.clientHeight};
      FP.download(`${filename}.fold-animation.html`, savedFold(camera, snapshot, title, foldRelation.textContent, folios));
    }

    function moveCamera(operation, dx, dy = 0) {
      const pose = foldState().camera;
      if (operation === 'orbit') {
        pose.yaw = (pose.yaw + dx) % 360;
        pose.pitch = clamp(pose.pitch + dy, -65, 65);
      } else if (operation === 'pan') {
        pose.x = clamp(pose.x + dx, -foldStage.clientWidth * .45, foldStage.clientWidth * .45);
        pose.y = clamp(pose.y + dy, -foldStage.clientHeight * .45, foldStage.clientHeight * .45);
      } else if (operation === 'zoom') pose.zoom = clamp(pose.zoom * dx, .5, 3);
      renderFold();
    }

    const directions = {left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1]};
    function nudge(operation, direction) {
      const [x, y] = directions[direction];
      const step = operation === 'orbit' ? 15 : 24;
      moveCamera(operation, x * step, y * step);
    }

    function finishDrag() {
      if (!drag) return;
      const {pointer} = drag;
      drag = undefined;
      foldStage.removeAttribute('data-dragging');
      if (foldStage.hasPointerCapture(pointer)) foldStage.releasePointerCapture(pointer);
    }

    let completedDrag = false;
    foldStage.addEventListener('pointerdown', event => {
      if (!event.isPrimary || (event.button !== 0 && event.button !== 2)) return;
      completedDrag = false;
      const tool = event.button === 2 ? 'pan' : foldState().tool;
      if (tool === 'select') return;
      drag = {pointer: event.pointerId, x: event.clientX, y: event.clientY, tool, moved: false};
    });
    foldStage.addEventListener('pointermove', event => {
      if (drag?.pointer !== event.pointerId) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (!drag.moved) {
        drag.moved = true;
        foldStage.setPointerCapture(event.pointerId);
        foldStage.setAttribute('data-dragging', '');
      }
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (drag.tool === 'orbit') moveCamera('orbit', dx * .65, dy * .5);
      if (drag.tool === 'pan') moveCamera('pan', dx, dy);
      if (drag.tool === 'zoom') moveCamera('zoom', Math.exp(-dy / 150));
    });
    foldStage.addEventListener('pointerup', () => {
      completedDrag = Boolean(drag?.moved);
      finishDrag();
    });
    for (const event of ['pointercancel', 'lostpointercapture']) foldStage.addEventListener(event, finishDrag);
    foldStage.addEventListener('click', event => {
      if (!event.detail) return;
      if (completedDrag) event.stopPropagation();
      else if (foldState().tool === 'zoom') {
        event.stopPropagation();
        moveCamera('zoom', event.altKey ? 1 / 1.2 : 1.2);
      }
    });
    foldStage.addEventListener('pointerleave', () => { if (!drag?.moved) finishDrag(); });
    foldStage.addEventListener('contextmenu', event => event.preventDefault());
    foldStage.addEventListener('wheel', event => {
      event.preventDefault();
      moveCamera('zoom', event.deltaY < 0 ? 1.1 : 1 / 1.1);
    }, {passive: false});
    foldStage.addEventListener('keydown', event => {
      const direction = event.key.startsWith('Arrow') && event.key.slice(5).toLowerCase();
      if (!directions[direction]) return;
      event.preventDefault();
      nudge(event.shiftKey ? 'pan' : 'orbit', direction);
    });

    angleInput.addEventListener('input', () => {
      stopFold();
      foldState().angle = angleInput.valueAsNumber;
      renderFold();
    });
    pageInput.addEventListener('input', () => turnTo(pageInput.valueAsNumber, false));
    settings.loop.addEventListener('change', () => { foldState().loop = settings.loop.checked; });
    settings.tool.addEventListener('change', () => { foldState().tool = settings.tool.value; renderFold(); });
    settings['fold-folios'].addEventListener('change', () => { foldState().folios = settings['fold-folios'].checked; renderFold(); });
    settings['reader-folios'].addEventListener('change', () => {
      readerState().folios = settings['reader-folios'].checked;
      reader.dataset.folios = String(readerState().folios);
    });
    settings.animation.addEventListener('change', () => { readerState().animation = settings.animation.checked; stopTurn(); });
    reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) { stopFold(); stopTurn(); } });

    dialog.addEventListener('click', event => {
      const button = event.target.closest('button[data-command]');
      if (!button) return;
      const {command, page} = button.dataset;
      const [operation, direction] = command.split('-');
      if (operation === 'orbit' || operation === 'pan') return nudge(operation, direction);
      if (operation === 'zoom') return moveCamera('zoom', direction === 'in' ? 1.2 : 1 / 1.2);
      switch (command) {
        case 'close': dialog.close(); break;
        case 'play': playFold(); break;
        case 'right-angle':
          stopFold();
          foldState().angle = 90;
          renderFold();
          break;
        case 'reset': Object.assign(foldState().camera, defaultCamera); renderFold(); break;
        case 'flip':
          foldTarget().page = reverseOf(foldTarget().page);
          foldTarget().heading += 180;
          revealFoldPage();
          renderFold();
          break;
        case 'save-animation': saveAnimation(); break;
        case 'fold-page': foldTarget().page = Number(page); renderFold(); break;
        case 'reader-page': turnTo(Number(page), false); focusReaderPage(Number(page)); break;
        case 'first': turnTo(1, true); break;
        case 'last': turnTo(pages.length, true); break;
        case 'previous':
        case 'next': {
          const target = spreadOf(readerState().page) + (command === 'next' ? 1 : -1);
          const next = spreads[target]?.find(Boolean);
          if (next) turnTo(next, true);
          break;
        }
        case 'to-fold':
          active.reverse = {page: reverseOf(readerState().page), heading: foldState().heading};
          showMode('fold', true);
          angleInput.focus({preventScroll: true});
          break;
        case 'to-reader':
          if (!active.reverse) readerState().page = foldTarget().page;
          active.reverse = undefined;
          showMode('reader');
          focusReaderPage(readerState().page);
          break;
      }
    });

    dialog.addEventListener('close', () => {
      stopFold();
      stopTurn();
      finishDrag();
      const invoker = active?.invoker;
      active = undefined;
      focusReturn(invoker)?.focus({preventScroll: true});
    });
    FP.subscribe(({kind}) => {
      if (kind === 'open' || kind === 'new') {
        sessions.clear();
        if (dialog.open) dialog.close();
        return;
      }
      if (!dialog.open || !['commit', 'undo', 'redo'].includes(kind)) return;
      const part = FP.part(active.partId);
      if (part?.kind !== 'imposition' || !part.schemeId) dialog.close();
      else {
        const focusedPage = document.activeElement.dataset.page;
        const mode = active.mode;
        showMode(mode);
        if (focusedPage) {
          const replacement = dialog.querySelector(`.sim-${mode} [data-page="${focusedPage}"]:not([hidden])`);
          (replacement ?? (mode === 'fold' ? angleInput : pageInput)).focus({preventScroll: true});
        }
      }
    });

    return {openFold: options => open('fold', options), openReader: options => open('reader', options)};
  }

  FP.simulation = {mount};
})();
