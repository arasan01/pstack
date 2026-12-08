(() => {
  'use strict';
  const app = window.resolve;
  const sourceName = id => app.sources[id].name;
  const clamp = (value, start, end) => Math.max(start, Math.min(end, value));
  const viewer = (id, title) => `<section class="picture-viewer" aria-label="${title}">
    <div class="pane-head">${title}<span class="spacer"></span><span data-${id}-name></span></div>
    <div class="picture-image"><canvas data-${id} width="640" height="360" role="img"></canvas></div>
  </section>`;
  const tool = (action, text, attributes = '') => `<button type="button" class="tool" data-action="${action}" ${attributes}>${text}</button>`;
  const channel = role => `<div class="picture-panel-title">${role}</div>`;

  function currentShot(timeline = app.timeline) {
    const {clips, view} = timeline;
    const active = clips.find(clip => clip.id === view.clipId) ?? app.clipAt(timeline, view.frame);
    if (!active) return null;
    const index = clips.indexOf(active), start = app.starts(timeline)[index];
    const length = active.outFrame - active.inFrame;
    const offset = clamp(view.frame - start, 0, length - 1);
    return {id:active.id, clip:active, index, start, length, offset, frame:active.inFrame + offset};
  }

  function currentPhoto(project = app.project) {
    const context = project.photoContext;
    return context && project.albums.find(album => album.id === context.albumId)?.photos.find(photo => photo.id === context.photoId);
  }

  function emptyPicture(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#101014'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    canvas.setAttribute('aria-label', 'No picture');
  }

  function updateShot(label, shot, update) {
    app.change(app.timeline, label, timeline => update(timeline.clips.find(clip => clip.id === shot.id)));
  }

  let nextBlur = 0;
  function fusionWorkspace() {
    let root, refs, graphKey, inputKey;
    const nodeSelections = new Map();

    function selectedNode(shot) {
      if (!shot) return null;
      const key = nodeSelections.get(shot.id);
      return shot.clip.fusion.find(node => node.id === key) ?? (key === 'in' ? 'in' : 'out');
    }

    function addBlur() {
      const shot = currentShot();
      if (!shot) return;
      const selected = selectedNode(shot), chain = shot.clip.fusion;
      const index = selected === 'in' ? 0 : selected === 'out' ? chain.length : chain.indexOf(selected) + 1;
      const node = {id:`blur-${++nextBlur}`, type:'blur', value:10};
      nodeSelections.set(shot.id, node.id);
      updateShot('Connect Blur', shot, clip => { clip.fusion.splice(index, 0, node); });
      root.querySelector('[data-action="blur-size"]').focus();
    }

    function removeBlur() {
      const shot = currentShot(), selected = selectedNode(shot);
      if (!selected || typeof selected === 'string') return;
      const index = shot.clip.fusion.indexOf(selected);
      nodeSelections.set(shot.id, shot.clip.fusion[index-1]?.id ?? 'out');
      updateShot('Remove Blur', shot, clip => { clip.fusion.splice(index, 1); });
      refs.graph.querySelector('[aria-pressed="true"]').focus();
    }

    function showPicture(shot, previewNode, radius) {
      const {input, output} = refs;
      if (!shot) { inputKey = null; emptyPicture(input); emptyPicture(output); return; }
      const clip = shot.clip, key = `${clip.sourceId}/${shot.frame}`;
      if (key !== inputKey) {
        inputKey = key;
        paint(input, clip.sourceId, shot.frame);
        input.setAttribute('aria-label', `${sourceName(clip.sourceId)} unmodified source, ${app.tc(shot.frame, 0)}`);
      }
      // Preview a parameter change with a candidate, never by editing the document during a drag.
      const candidate = previewNode ? {...clip, fusion:clip.fusion.map(node => node === previewNode ? {...node, value:radius} : node)} : clip;
      app.drawClip(output, candidate, shot.frame, {bypass:{grade:true}});
    }

    function drawGraph(shot, selected) {
      const chain = shot?.clip.fusion ?? [];
      const hadFocus = refs.graph.contains(document.activeElement);
      const key = shot && `${shot.id}/${chain.map(node => node.id).join('/')}`;
      if (key !== graphKey) {
        graphKey = key;
        refs.graph.replaceChildren();
        if (shot) {
          const entries = [['in', 'MediaIn1', 'Input'], ...chain.map((node, index) => [node.id, `Blur${index+1}`, 'Filter']), ['out', 'MediaOut1', 'Output']];
          for (const [id, label, role] of entries) {
            const node = document.createElement('button');
            node.type = 'button'; node.className = 'picture-node'; node.dataset.node = id;
            node.setAttribute('aria-label', `${label}, ${role}`);
            node.innerHTML = `<b>${label}</b><small>${role}</small>`;
            refs.graph.append(node);
          }
        }
      }
      for (const node of refs.graph.children) node.setAttribute('aria-pressed', String(node.dataset.node === (selected?.id ?? selected)));
      if (hadFocus && !refs.graph.contains(document.activeElement)) refs.graph.querySelector('[aria-pressed="true"]')?.focus();
    }

    function render() {
      const shot = currentShot(), selected = selectedNode(shot);
      const blur = selected !== null && typeof selected === 'object';
      const name = shot ? sourceName(shot.clip.sourceId) : 'No clip at playhead';
      refs.title.textContent = name;
      refs.inputName.textContent = shot ? app.tc(shot.frame, 0) : '';
      refs.outputName.textContent = refs.inputName.textContent;
      refs.seek.disabled = !shot;
      if (shot) { refs.seek.max = shot.length-1; refs.seek.value = shot.offset; }
      refs.add.disabled = !shot;
      refs.undo.disabled = !app.canUndo();
      refs.settings.hidden = !blur;
      refs.detail.hidden = blur;
      refs.detail.textContent = !shot ? 'Select a timeline clip in Edit.' : selected === 'in'
        ? 'Reads the original clip frame.' : 'Sends the connected chain to the timeline.';
      if (blur) {
        refs.radius.value = selected.value;
        refs.readout.textContent = `${selected.value} px`;
      }
      drawGraph(shot, selected);
      showPicture(shot);
    }

    function mount(element) {
      root = element;
      root.innerHTML = `
        <div class="picture-toolbar"><span class="picture-heading">Fusion</span><span data-title></span><span class="spacer"></span>${tool('undo','Undo')}</div>
        <div class="fusion-workbench">
          <section class="fusion-effects" aria-label="Effects">${channel('Effects')}<div class="fusion-effect-row"><small>Blur</small>${tool('add-blur','Add Blur','title="Connect a Blur node in the selected pipeline"')}</div></section>
          <div class="fusion-viewers">${viewer('in','MediaIn1')}${viewer('out','MediaOut1')}</div>
          <div class="fusion-transport"><label>Clip position <input type="range" data-action="seek" min="0" step="1" value="0"></label></div>
          <section class="fusion-flow" aria-label="Nodes">${channel('Nodes')}<div class="picture-graph" data-graph aria-label="Connected processing chain"></div></section>
          <aside class="fusion-settings" aria-label="Inspector">${channel('Inspector')}
            <p class="fusion-detail" data-detail></p>
            <div class="fusion-parameters" data-settings hidden>
              <h3>Blur</h3><label class="picture-parameter">Blur Size <input type="range" min="0" max="40" step="1" data-action="blur-size" aria-label="Blur Size"><output data-radius></output></label>
              ${tool('remove-blur','Remove Blur')}
            </div>
          </aside>
        </div>`;
      const get = selector => root.querySelector(selector);
      refs = {
        title:get('[data-title]'), input:get('[data-in]'), inputName:get('[data-in-name]'),
        output:get('[data-out]'), outputName:get('[data-out-name]'), graph:get('[data-graph]'),
        add:get('[data-action="add-blur"]'), undo:get('[data-action="undo"]'), seek:get('[data-action="seek"]'),
        detail:get('[data-detail]'), settings:get('[data-settings]'), radius:get('[data-action="blur-size"]'), readout:get('[data-radius]'),
      };
      root.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.node) {
          const shot = currentShot();
          if (shot) { nodeSelections.set(shot.id, button.dataset.node); render(); }
        } else if (button.dataset.action === 'add-blur') addBlur();
        else if (button.dataset.action === 'remove-blur') removeBlur();
        else if (button.dataset.action === 'undo') app.undo();
      });
      refs.seek.addEventListener('input', () => {
        const shot = currentShot();
        if (!shot) return;
        const view = app.timeline.view;
        view.frame = shot.start + Number(refs.seek.value);
        view.clipId = shot.id; view.cutKey = null; view.compare = false;
        render();
      });
      refs.radius.addEventListener('input', () => {
        const shot = currentShot(), node = selectedNode(shot), radius = Number(refs.radius.value);
        refs.readout.textContent = `${radius} px`;
        showPicture(shot, node, radius);
      });
      refs.radius.addEventListener('change', () => {
        const shot = currentShot(), node = selectedNode(shot), radius = Number(refs.radius.value);
        if (node && typeof node === 'object' && node.value !== radius) {
          updateShot('Blur Size', shot, clip => { clip.fusion.find(item => item.id === node.id).value = radius; });
        }
      });
    }
    return {mount, render};
  }

  function waveform(canvas) {
    const columns = 160, levels = 91;
    const sample = document.createElement('canvas');
    sample.width = columns; sample.height = 90;
    const read = sample.getContext('2d', {willReadFrequently:true});
    const trace = document.createElement('canvas');
    trace.width = columns; trace.height = levels;
    const density = new Uint8Array(columns*levels);
    const traceCtx = trace.getContext('2d'), raster = traceCtx.createImageData(columns, levels);
    const ctx = canvas.getContext('2d');
    const labelWidth = 31, top = 8, bottom = canvas.height - 12, right = canvas.width - 8;
    return picture => {
      ctx.fillStyle = '#0d0f12'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = '11px monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (let level = 0; level <= 100; level += 25) {
        const y = Math.round(bottom - level/100*(bottom-top));
        ctx.fillStyle = '#31353c'; ctx.fillRect(labelWidth, y, right-labelWidth, 1);
        ctx.fillStyle = '#b5bbc7'; ctx.fillText(level, labelWidth-5, y);
      }
      if (!picture) return;
      read.drawImage(picture, 0, 0, columns, sample.height);
      const data = read.getImageData(0, 0, columns, sample.height).data;
      density.fill(0);
      for (let i = 0, x = 0; i < data.length; i += 4, x = (x+1)%columns) {
        const luma = .2126*data[i] + .7152*data[i+1] + .0722*data[i+2];
        const level = levels-1-Math.round(luma*(levels-1)/255);
        density[level*columns+x]++;
      }
      for (let i = 0, p = 0; i < density.length; i++, p += 4) {
        raster.data[p] = 163; raster.data[p+1] = 232; raster.data[p+2] = 201;
        raster.data[p+3] = Math.min(255, density[i]*24);
      }
      traceCtx.putImageData(raster, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(trace, labelWidth, top, right-labelWidth, bottom-top+1);
    };
  }

  function colorWorkspace() {
    let root, refs, drawScope, stripKey, cancelDial;
    const bypassed = new WeakSet();
    const controls = [
      ['offset','Offset',-.3,.3,.01],
      ['saturation','Saturation',0,2,.01],
    ];

    function target() { return currentPhoto() ?? currentShot()?.clip; }

    function showPicture(grade) {
      const photo = currentPhoto(), shot = photo ? null : currentShot();
      const bypass = bypassed.has(app.project), canvas = refs.picture;
      if (photo) app.drawPhoto(canvas, grade ? {...photo, grade} : photo, {bypass});
      else if (shot) app.drawClip(canvas, grade ? {...shot.clip, grade} : shot.clip, shot.frame, {bypass:{grade:bypass}});
      else emptyPicture(canvas);
      const node = refs.node.getContext('2d');
      node.drawImage(canvas, 0, 0, refs.node.width, refs.node.height);
      drawScope(photo || shot ? canvas : null);
    }

    function updateGrade(key, value) {
      const photo = currentPhoto(), shot = photo ? null : currentShot(), item = photo ?? shot?.clip;
      if (!item || item.grade[key] === value) return;
      const label = `Primaries ${controls.find(control => control[0] === key)[1]}`;
      if (photo) app.changePhotos(label, project => { currentPhoto(project).grade[key] = value; });
      else updateShot(label, shot, clip => { clip.grade[key] = value; });
    }

    function drawStrip(shot, photo) {
      refs.strip.hidden = Boolean(photo);
      if (photo) return;
      const {clips} = app.timeline;
      const key = clips.map(clip => `${clip.id}:${clip.inFrame}:${clip.outFrame}`).join('/');
      if (stripKey !== key) {
        stripKey = key;
        refs.shots.replaceChildren();
        for (const [index, clip] of clips.entries()) {
          const button = document.createElement('button');
          button.type = 'button'; button.className = 'color-shot'; button.dataset.clip = clip.id;
          const id = document.createElement('span'); id.className = 'color-shot-id'; id.textContent = String(index+1).padStart(2, '0');
          const name = document.createElement('span'); name.className = 'color-shot-name'; name.textContent = sourceName(clip.sourceId);
          const image = document.createElement('canvas'); image.width = 160; image.height = 90; image.setAttribute('aria-hidden', 'true');
          paint(image, clip.sourceId, Math.floor((clip.inFrame+clip.outFrame-1)/2));
          button.append(id, image, name); refs.shots.append(button);
        }
      }
      for (const button of refs.shots.children) button.setAttribute('aria-pressed', String(button.dataset.clip === shot?.id));
    }

    function readout(key, value) { return key === 'offset' ? `${value > 0 ? '+' : ''}${value.toFixed(2)}` : `${Math.round(value*100)}%`; }

    function setReadout(key, value) {
      const input = refs[key], text = readout(key, value);
      input.nextElementSibling.textContent = text;
      input.setAttribute('aria-valuetext', text);
      if (key === 'offset') refs.dial.style.setProperty('--dial-angle', `${value/Number(input.max)*135}deg`);
    }

    function previewGrade(key, value) {
      const item = target();
      if (!item) return;
      setReadout(key, value);
      showPicture({...item.grade, [key]:value});
    }

    function bindOffsetDial(dial, input) {
      let gesture = null;
      const angleAt = event => {
        const {x, y, width, height} = dial.getBoundingClientRect();
        const dx = event.clientX-x-width/2, dy = event.clientY-y-height/2;
        return Math.hypot(dx,dy) < 4 ? null : Math.atan2(dx,-dy)*180/Math.PI;
      };
      const preview = angle => {
        gesture.angle = clamp(angle, -135, 135);
        const value = Math.round(gesture.angle/135*Number(input.max)/Number(input.step))*Number(input.step);
        if (Number(input.value) === value) return;
        input.value = value;
        previewGrade('offset', value);
      };
      const finish = commit => {
        if (!gesture) return;
        const {id} = gesture; gesture = null;
        if (dial.hasPointerCapture(id)) dial.releasePointerCapture(id);
        if (commit) updateGrade('offset', Number(input.value));
        else if (app.page === 'color') render();
      };
      dial.addEventListener('pointerdown', event => {
        if (input.disabled || gesture || event.button !== 0) return;
        event.preventDefault();
        input.focus({preventScroll:true});
        const angle = angleAt(event);
        gesture = {id:event.pointerId, last:angle, angle:Number(input.value)/Number(input.max)*135};
        dial.setPointerCapture(event.pointerId);
        if (angle !== null) preview(angle);
      });
      dial.addEventListener('pointermove', event => {
        if (gesture?.id !== event.pointerId) return;
        const angle = angleAt(event);
        if (angle === null) return;
        const delta = gesture.last === null ? 0 : (angle-gesture.last+540)%360-180;
        gesture.last = angle;
        preview(gesture.angle+delta);
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        dial.addEventListener(name, event => { if (gesture?.id === event.pointerId) finish(name === 'pointerup'); });
      }
      input.addEventListener('keydown', event => {
        if (gesture && event.key === 'Escape') { event.preventDefault(); finish(false); }
      });
      return () => finish(false);
    }

    function render() {
      const photo = currentPhoto(), shot = photo ? null : currentShot();
      const item = photo ?? shot?.clip, bypass = bypassed.has(app.project);
      refs.title.textContent = photo ? photo.name : app.timeline.name;
      refs.pictureName.textContent = photo ? 'Photo' : shot ? `${sourceName(shot.clip.sourceId)} · ${app.tc(shot.start+shot.offset)}` : '';
      refs.bypass.disabled = !item;
      refs.bypass.setAttribute('aria-pressed', String(bypass));
      refs.undo.disabled = !(photo ? app.canUndoPhotos() : app.canUndo());
      refs.photo.hidden = refs.timeline.hidden = !photo;
      refs.nodeScreen.classList.toggle('grade-bypassed', bypass);
      refs.scopeMode.textContent = bypass ? 'Grade bypassed' : 'Graded output';
      for (const [key] of controls) {
        const input = refs[key], neutral = key === 'offset' ? 0 : 1;
        const value = item?.grade[key] ?? neutral;
        input.disabled = !item;
        input.value = value; setReadout(key, value);
      }
      drawStrip(shot, photo);
      showPicture();
    }

    function selectShot(button) {
      const timeline = app.timeline, index = timeline.clips.findIndex(clip => clip.id === button.dataset.clip);
      if (index < 0) return;
      const view = timeline.view, starts = app.starts(timeline);
      view.frame = clamp(view.frame, starts[index], starts[index+1]-1);
      view.clipId = button.dataset.clip; view.cutKey = null; view.compare = false;
      app.notify();
    }

    function mount(element) {
      root = element;
      const fields = controls.map(([key,label,min,max,step]) => {
        const input = `<input type="range" min="${min}" max="${max}" step="${step}" data-grade="${key}" aria-label="${label}"><output></output>`;
        if (key !== 'offset') return `<label class="picture-parameter">${label}${input}</label>`;
        return `<label class="offset-control"><span>${label}</span>
          <span class="offset-dial" data-offset-dial aria-hidden="true"><i></i></span>${input}</label>`;
      }).join('');
      root.innerHTML = `
        <div class="picture-toolbar"><span class="picture-heading">Color</span><span data-title></span><span class="spacer"></span>
          ${tool('photo','Back to Photo','hidden')}${tool('timeline','Timeline','hidden')}${tool('bypass','Bypass Grade','aria-pressed="false"')}${tool('undo','Undo')}
        </div>
        <div class="color-top">${viewer('grade','Viewer')}
          <section class="color-nodes" aria-label="Color nodes">${channel('Nodes')}
            <div class="picture-graph"><span class="color-terminal" aria-label="Input"></span><div class="picture-node" data-node-screen>
              <canvas data-node width="160" height="90" aria-hidden="true"></canvas><b>01 Primaries</b>
            </div><span class="color-terminal" aria-label="Output"></span></div>
          </section>
        </div>
        <section class="color-strip" data-strip aria-label="Timeline clips">${channel('Clips')}<div class="color-shots" data-shots></div></section>
        <div class="color-tools">
          <section class="color-primaries" aria-label="Primaries">${channel('Primaries')}<div class="color-values">${fields}</div></section>
          <section class="color-scope" aria-label="Luma Waveform"><div class="picture-panel-title">Waveform <small data-scope-mode></small></div>
            <div class="color-scope-plot"><canvas data-scope width="470" height="170" role="img" aria-label="Luma waveform, zero to one hundred"></canvas></div>
          </section>
        </div>`;
      const get = selector => root.querySelector(selector);
      refs = {
        title:get('[data-title]'), picture:get('canvas[data-grade]'), pictureName:get('[data-grade-name]'),
        bypass:get('[data-action="bypass"]'), undo:get('[data-action="undo"]'), photo:get('[data-action="photo"]'),
        timeline:get('[data-action="timeline"]'), strip:get('[data-strip]'), shots:get('[data-shots]'),
        node:get('[data-node]'), nodeScreen:get('[data-node-screen]'), scopeMode:get('[data-scope-mode]'),
        dial:get('[data-offset-dial]'),
      };
      drawScope = waveform(get('[data-scope]'));
      for (const [key] of controls) {
        const input = refs[key] = get(`[data-grade="${key}"]`);
        input.addEventListener('input', () => previewGrade(key, Number(input.value)));
        input.addEventListener('change', () => updateGrade(key, Number(input.value)));
      }
      cancelDial = bindOffsetDial(refs.dial, refs.offset);
      root.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.clip) { selectShot(button); return; }
        switch (button.dataset.action) {
          case 'bypass':
            if (bypassed.has(app.project)) bypassed.delete(app.project);
            else bypassed.add(app.project);
            render();
            break;
          case 'undo':
            if (currentPhoto()) app.undoPhotos();
            else app.undo();
            break;
          case 'photo': app.go('photo'); break;
          case 'timeline': app.project.photoContext = null; app.notify(); break;
        }
      });
    }
    return {mount, render, leave() { cancelDial(); }};
  }

  app.register('fusion', fusionWorkspace());
  app.register('color', colorWorkspace());
})();
