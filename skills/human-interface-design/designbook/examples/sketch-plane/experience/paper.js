(() => {
  'use strict';
  const geometry = window.SketchGeometry;
  const model = window.SketchModel;
  const margin = 10;
  const viewportInset = 4;
  const mmToPt = 72 / 25.4;
  const formats = {A4:[210,297], A3:[297,420]};
  const views = ['front','top','right','se','sw'];
  const inks = {SOLID:'#253746', FIXTURE:'#525f72', PROFILE:'#2c765b', DIMENSIONS:'#205e86', SURFACE:'#11736d', EXTRACTED:'#69428d'};
  const n = value => +value.toFixed(3);
  const rect = ([x,y,w,h]) => `x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`;
  const inset = ([x,y,w,h], d) => [x+d,y+d,w-2*d,h-2*d];
  const viewName = preset => geometry.views[preset]?.[2] ?? 'Custom view';
  const scopeName = layout => layout ? 'Layout1' : 'Model';
  const textWidth = (text, size) => size * [...text].reduce((width, ch) =>
    width + (ch === 'm' ? .833 : ch === ' ' || ch === '.' ? .278 : .556), 0);

  // Coordinates and pen weights stay in paper millimetres until either writer consumes them.
  function sheet(drawing, page, layout) {
    const {data, kind} = drawing;
    const [short,long] = formats[page.size];
    const [width,height] = page.orientation === 'landscape' ? [long,short] : [short,long];
    const printable = inset([0,0,width,height], margin);
    const clip = layout ? inset(printable, viewportInset) : printable;
    const camera = drawing.view;
    const [yaw,pitch] = layout ? geometry.views[page.view] : [camera.yaw,camera.pitch];
    const name = viewName(layout ? page.view : camera.preset);
    const scale = model.scale(page.scale);
    const basis = geometry.camera(yaw, pitch);
    const project = geometry.projection(basis, width/2, height/2, scale, [0,0,18]);
    const ink = layer => page.mono ? '#171717' : inks[layer];
    const marks = [];
    const path = (contours, layer, weight, {closed = false, fill = false, dash = []} = {}) => {
      marks.push({contours, closed, fill, dash, color:ink(layer), weight});
    };
    const faces = geometry.visible(model.solids(data,kind),basis);
    const depth = ({vertices}) => vertices.reduce((total, point) => total + geometry.dot(point,basis.eye), 0) / vertices.length;
    faces.sort((a,b) => depth(a)-depth(b));
    for (const face of faces) {
      const contours = [face.vertices.map(project)];
      if (face.id === 'plate') {
        for (const ring of model.rings(data,kind)) contours.push(ring.map(project));
      }
      path(contours, face.layer, .24, {closed:true, fill:true});
    }
    if (data.layers.PROFILE.visible) {
      path([geometry.footprint(0).map(project)], 'PROFILE', .18, {closed:true, dash:[1.7,1.1]});
    }
    if (data.planarSurface) path([geometry.footprint(0).map(project)], 'SURFACE', .22, {closed:true});
    if (data.extractedVertices) {
      const copies = [data.extractedVertices, ...(data.extractedContours ?? [])];
      path(copies.map(points=>points.map(project)), 'EXTRACTED', .27, {closed:true});
    }
    if (kind === 'assembly' && data.layers.FIXTURE.visible && basis.eye[2] > .001) {
      for (const point of model.dimension(data,'pitch').endpoints) {
        const [x,y] = project(point), r = 2.2 * scale;
        path([[[x-r,y],[x+r,y]],[[x,y-r],[x,y+r]]], 'FIXTURE', .15);
      }
    }
    if (data.layers.DIMENSIONS.visible) for (const {type,placement} of data.dimensions) {
      if (type === 'pitch' ? kind !== 'assembly' || !data.layers.FIXTURE.visible : !data.solid || !data.layers.SOLID.visible) continue;
      const {value,a,b,p,q} = model.dimensionPoints(data,type,placement*scale,project);
      const length = Math.hypot(q[0]-p[0],q[1]-p[1]);
      if (length < .01) continue;
      const dx = (q[0]-p[0])/length, dy = (q[1]-p[1])/length;
      const tick = ([x,y]) => [[x-1,y+1],[x+1,y-1]];
      path([[a,p],[b,q],[[p[0]-dx,p[1]-dy],[q[0]+dx,q[1]+dy]],tick(p),tick(q)], 'DIMENSIONS', .19);
      const text = `${n(value)} mm`, size = 3;
      const span = textWidth(text, size);
      const x = (p[0]+q[0])/2 + (type === 'height' ? span/2 + 1.5 : 0);
      const y = (p[1]+q[1])/2 + (type === 'height' ? .9 : -1.4);
      marks.push({type, value, text, size, x, y, span, color:ink('DIMENSIONS')});
    }
    const outside = ([x,y]) => x < clip[0] || y < clip[1] || x > clip[0]+clip[2] || y > clip[1]+clip[3];
    const clipped = marks.some(mark => mark.text
      ? outside([mark.x-mark.span/2, mark.y-mark.size]) || outside([mark.x+mark.span/2, mark.y])
      : mark.contours.some(contour => contour.some(outside)));
    return {width,height,printable,clip,marks,name,clipped};
  }

  function drawSvg(svg, scene, id, editor = false) {
    const {width,height,printable,clip,marks} = scene;
    const edge = editor ? 10 : 0;
    svg.setAttribute('viewBox', `${-edge} ${-edge} ${width+edge*2} ${height+edge*2}`);
    const dimensions = marks.flatMap(mark => mark.text ? [`${mark.type} ${mark.text}`] : []);
    svg.setAttribute('aria-label', `${editor ? 'Sheet and viewport boundaries' : 'Plotted sheet'}, ${scene.name}${dimensions.length ? `; dimensions: ${dimensions.join(', ')}` : ''}`);
    svg.innerHTML = `<defs><clipPath id="${id}"><rect ${rect(clip)}/></clipPath></defs>
      <rect class="sp-sheet" width="${width}" height="${height}" fill="#fff"/>
      ${editor ? `<rect class="sp-printable" ${rect(printable)}/>` : ''}
      <g clip-path="url(#${id})" stroke-linejoin="round" stroke-linecap="round">${marks.map(mark => {
        if (mark.text) return `<text data-dimension="${mark.type}" data-value="${mark.value}" x="${n(mark.x)}" y="${n(mark.y)}" fill="${mark.color}" font-family="Helvetica,Arial,sans-serif" font-size="${mark.size}" text-anchor="middle">${mark.text}</text>`;
        const d = mark.contours.map(points => `M${points.map(point => point.map(n).join(' ')).join('L')}${mark.closed ? 'Z' : ''}`).join('');
        return `<path d="${d}" fill="${mark.fill ? '#fff' : 'none'}" fill-rule="evenodd" stroke="${mark.color}" stroke-width="${mark.weight}"${mark.dash.length ? ` stroke-dasharray="${mark.dash.join(' ')}"` : ''}/>`;
      }).join('')}</g>
      ${editor ? `<rect class="sp-viewport-boundary" ${rect(clip)}/>` : ''}`;
  }

  function makePdf({width,height,clip,marks}) {
    const pt = value => n(value * mmToPt);
    const point = ([x,y]) => `${pt(x)} ${pt(height-y)}`;
    const rgb = color => color.slice(1).match(/../g).map(hex => +(parseInt(hex,16)/255).toFixed(4)).join(' ');
    const [x,y,w,h] = clip;
    const contents = ['q', '1 J 1 j', `${point([x,y+h])} ${pt(w)} ${pt(h)} re W n`];
    for (const mark of marks) {
      const ink = rgb(mark.color);
      if (mark.text) {
        contents.push(`${ink} rg BT /F1 ${pt(mark.size)} Tf ${point([mark.x-mark.span/2,mark.y])} Td (${mark.text}) Tj ET`);
        continue;
      }
      contents.push(`${ink} RG ${pt(mark.weight)} w [${mark.dash.map(pt).join(' ')}] 0 d`);
      for (const [start,...rest] of mark.contours) {
        contents.push(`${point(start)} m`, ...rest.map(p => `${point(p)} l`));
        if (mark.closed) contents.push('h');
      }
      contents.push(mark.fill ? '1 1 1 rg B*' : 'S');
    }
    contents.push('Q');
    const stream = contents.join('\n') + '\n';
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(width)} ${pt(height)}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    ];
    // The stream, including dimension labels, is ASCII; byte and string offsets agree.
    let pdf = '%PDF-1.4\n';
    const offsets = ['0000000000 65535 f \n'];
    objects.forEach((object, index) => {
      offsets.push(`${String(pdf.length).padStart(10,'0')} 00000 n \n`);
      pdf += `${index+1} 0 obj\n${object}\nendobj\n`;
    });
    return `${pdf}xref\n0 ${offsets.length}\n${offsets.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
  }

  function mount({element,getDrawing,onEdit,onNotice,dialog}) {
    element.innerHTML = `
      <div class="sp-layout-bar">
        <div class="sp-layout-readout">
          <strong>Layout1</strong><span class="sp-paper-format"></span><span class="sp-paper-view"></span>
        </div>
        <div class="sp-layout-actions">
          <button type="button" data-paper="viewport">Viewport Properties</button>
          <button type="button" data-paper="pagesetup">Page Setup</button>
          <button type="button" data-paper="plot">Plot…</button>
        </div>
      </div>
      <div class="sp-layout-canvas">
        <svg role="img" aria-label="Layout1 paper and viewport boundaries" xmlns="http://www.w3.org/2000/svg"></svg>
      </div>`;
    const paperSvg = element.querySelector('svg');
    const formatReadout = element.querySelector('.sp-paper-format');
    const viewReadout = element.querySelector('.sp-paper-view');
    const panel = dialog.querySelector('section');
    let layoutData;
    let dialogOwner;
    let returnFocus;
    let dialogContent;

    function render() {
      const drawing = getDrawing();
      if (dialog.open && dialog.contains(dialogContent) && drawing !== dialogOwner) closeDialog();
      if (!drawing || drawing.view.space !== 'layout' || layoutData === drawing.data) return;
      layoutData = drawing.data;
      const {page} = layoutData;
      const scene = sheet(drawing,page,true);
      drawSvg(paperSvg,scene,'sp-layout-clip',true);
      paperSvg.insertAdjacentHTML('beforeend', `<rect class="sp-viewport-target" ${rect(scene.clip)} aria-hidden="true"/>`);
      formatReadout.textContent = `${page.size} · ${scene.width} × ${scene.height} mm`;
      viewReadout.textContent = `${scene.name} · ${page.scale}${page.locked ? ' · Locked' : ''}`;
    }

    function closeDialog() {
      dialog.close();
      dialog.removeAttribute('data-paper-dialog');
      dialog.removeAttribute('aria-labelledby');
      dialogOwner = null;
      dialogContent = null;
      returnFocus?.focus();
      returnFocus = null;
    }

    dialog.addEventListener('cancel',event => {
      if (!dialog.contains(dialogContent)) return;
      event.preventDefault();
      closeDialog();
    });

    function showDialog(drawing, title, content, mode) {
      if (!dialog.open) returnFocus = document.activeElement;
      dialogOwner = drawing;
      dialog.setAttribute('data-paper-dialog',mode);
      panel.innerHTML = `<header class="dialog-head sp-dialog-head"><span id="sp-dialog-title"></span><button type="button" aria-label="Close dialog" class="sp-dialog-close">×</button></header>${content}`;
      dialogContent = panel.firstElementChild;
      dialog.setAttribute('aria-labelledby','sp-dialog-title');
      panel.querySelector('#sp-dialog-title').textContent = title;
      panel.querySelector('.sp-dialog-close').onclick = closeDialog;
      if (!dialog.open) dialog.showModal();
    }

    function download(drawing,scene,layout) {
      const name = `${drawing.name.replace(/[\\/:*?"<>|]/g,'-')}-${scopeName(layout)}.pdf`;
      window.SketchDrawings.download(makePdf(scene),name,'application/pdf');
      closeDialog();
      onNotice(`PDF export started: ${name}`);
    }

    function showPreview(drawing, page, layout, back) {
      const scene = sheet(drawing,page,layout);
      showDialog(drawing,`Plot Preview — ${scopeName(layout)}`,`
        <div class="sp-preview-canvas"><svg role="img" tabindex="0" aria-label="Plotted sheet" aria-describedby="plot-preview-help"></svg></div>
        <div class="sp-preview-info">
          <span>${page.size} · ${scene.width} × ${scene.height} mm</span>
          <span>${scene.name} · ${layout ? 'Viewport ' : ''}${page.scale}</span>
          <span id="plot-preview-help">Zoom in, then drag or use arrow keys to pan.</span>
          ${scene.clipped ? '<span class="sp-clip-warning">Marks outside the print boundary will be clipped.</span>' : ''}
          <div class="sp-preview-tools" aria-label="Preview zoom">
            <button type="button" data-preview-zoom="out" aria-label="Zoom out">−</button>
            <button type="button" data-preview-zoom="fit">Fit page</button>
            <button type="button" data-preview-zoom="in" aria-label="Zoom in">+</button>
          </div>
        </div>
        <div class="dialog-actions">
          <button type="button" class="sp-preview-back">${back ? 'Back' : 'Close'}</button>
          <button type="button" class="sp-primary sp-preview-download">Download PDF</button>
        </div>`,'preview');
      const svg = panel.querySelector('svg');
      drawSvg(svg,scene,'sp-preview-clip');
      const camera = panel.querySelector('.sp-preview-tools');
      const zoomSteps = [1, 2, 4, 8];
      let zoomIndex = 0, x = scene.width/2, y = scene.height/2, drag = null;
      function magnify(step) {
        zoomIndex = Math.max(0,Math.min(zoomSteps.length-1,step));
        const zoom = zoomSteps[zoomIndex], w = scene.width/zoom, h = scene.height/zoom;
        x = Math.max(w/2,Math.min(scene.width-w/2,x));
        y = Math.max(h/2,Math.min(scene.height-h/2,y));
        svg.setAttribute('viewBox',`${x-w/2} ${y-h/2} ${w} ${h}`);
        svg.classList.toggle('sp-zoomed',zoomIndex > 0);
        camera.querySelector('[data-preview-zoom=out]').disabled = zoomIndex === 0;
        camera.querySelector('[data-preview-zoom=in]').disabled = zoomIndex === zoomSteps.length-1;
      }
      camera.onclick = event => {
        const action = event.target.closest('[data-preview-zoom]')?.dataset.previewZoom;
        if (action) magnify(action === 'fit' ? 0 : zoomIndex+(action === 'in' ? 1 : -1));
      };
      svg.onpointerdown = event => {
        if (!zoomIndex || event.button !== 0) return;
        drag = {id:event.pointerId,x:event.clientX,y:event.clientY};
        svg.setPointerCapture(event.pointerId);
      };
      svg.onpointermove = event => {
        if (drag?.id !== event.pointerId) return;
        const scale = svg.getScreenCTM().a;
        x -= (event.clientX-drag.x)/scale;
        y -= (event.clientY-drag.y)/scale;
        Object.assign(drag,{x:event.clientX,y:event.clientY});
        magnify(zoomIndex);
      };
      svg.onlostpointercapture = () => { drag = null; };
      svg.onkeydown = event => {
        if (!zoomIndex) return;
        const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
        if (!direction) return;
        event.preventDefault();
        x += direction[0]*scene.width/(5*zoomSteps[zoomIndex]);
        y += direction[1]*scene.height/(5*zoomSteps[zoomIndex]);
        magnify(zoomIndex);
      };
      magnify(0);
      const button = panel.querySelector('.sp-preview-back');
      button.onclick = back ?? closeDialog;
      button.focus();
      panel.querySelector('.sp-preview-download').onclick = () => download(drawing,scene,layout);
    }

    function select(name, label, options) {
      return `<label>${label}<select name="${name}">${options.map(([value,title]) => `<option value="${value}">${title}</option>`).join('')}</select></label>`;
    }

    function showSettings(action, drawing, page, layout) {
      const viewport = action === 'viewport';
      const plotting = action === 'plot';
      const title = viewport ? 'Viewport Properties — Layout1' : `${plotting ? 'Plot' : 'Page Setup'} — ${scopeName(layout)}`;
      showDialog(drawing,title,`
        <form class="sp-settings">
          <div class="dialog-body sp-settings-body">
            <div class="sp-setting-groups">
              ${!viewport ? `<fieldset><legend>Plot destination</legend><dl class="sp-setting-summary"><dt>Output</dt><dd>Vector PDF</dd><dt>Plot area</dt><dd>${layout ? 'Layout' : 'Current view orientation'}</dd></dl></fieldset>
                <fieldset><legend>Paper size and orientation</legend>
                  ${select('size','Paper size', Object.keys(formats).map(size => [size,size]))}
                  ${select('orientation','Drawing orientation',[['landscape','Landscape'],['portrait','Portrait']])}
                  ${select('ink','Plot style',[['mono','Monochrome'],['color','Layer colors']])}
                </fieldset>` : ''}
              ${viewport ? `<fieldset><legend>Layout viewport</legend>
                ${select('view','View',views.map(preset => [preset,viewName(preset)]))}
                ${select('scale','Standard scale',[['1:2','1:2'],['1:1','1:1'],['2:1','2:1']])}
                <label class="sp-lock"><input type="checkbox" name="locked"> Display locked</label>
                <output class="sp-viewport-size"></output>
              </fieldset>` : `<fieldset><legend>Plot scale</legend>
                ${layout ? '<p class="sp-scale-note">1:1 paper output. The viewport sets the model scale.</p>' : select('scale','Scale',[['1:2','1:2'],['1:1','1:1'],['2:1','2:1']]) + '<p class="sp-scale-note">Uses the Model view’s direction, not its screen zoom or pan.</p>'}
              </fieldset>`}
            </div>
            <figure class="sp-settings-preview">
              <svg role="img" aria-label="Sheet thumbnail"></svg>
              <figcaption class="sp-setting-caption"></figcaption>
              <output class="sp-clip-warning" hidden>Marks outside the print boundary will be clipped.</output>
            </figure>
          </div>
          <div class="dialog-actions">
            <button type="button" class="sp-settings-preview-button">Preview</button>
            <button type="submit" class="sp-primary">${plotting ? 'Download PDF' : 'OK'}</button>
            <button type="button" class="sp-settings-cancel">Cancel</button>
          </div>
        </form>`,'settings');
      const form = panel.querySelector('form');
      const fields = form.elements;
      const svg = form.querySelector('svg');
      const caption = form.querySelector('figcaption');
      const warning = form.querySelector('.sp-clip-warning');
      const viewportSize = form.querySelector('.sp-viewport-size');
      const previewButton = form.querySelector('.sp-settings-preview-button');
      const draft = {...page};
      if (viewport) fields.locked.checked = draft.locked;
      for (const key of ['size','orientation','view','scale']) {
        if (fields[key]) fields[key].value = draft[key];
      }
      if (fields.ink) fields.ink.value = draft.mono ? 'mono' : 'color';
      let scene;
      function updateSheet() {
        for (const key of ['size','orientation','view','scale']) {
          if (fields[key]) draft[key] = fields[key].value;
        }
        if (fields.ink) draft.mono = fields.ink.value === 'mono';
        if (viewport) {
          draft.locked = fields.locked.checked;
          fields.view.disabled = draft.locked;
          fields.scale.disabled = draft.locked;
        }
        scene = sheet(drawing,draft,layout);
        drawSvg(svg,scene,'sp-settings-clip',viewport);
        caption.textContent = `${scene.name} · ${draft.scale}`;
        warning.hidden = !scene.clipped;
        if (viewport) viewportSize.textContent = `Bounds: ${scene.clip[2]} × ${scene.clip[3]} mm`;
      }
      updateSheet();
      form.oninput = updateSheet;
      form.querySelector('.sp-settings-cancel').onclick = closeDialog;
      previewButton.onclick = () => showPreview(drawing,draft,layout,() => {
        showSettings(action,drawing,draft,layout);
        panel.querySelector('.sp-settings-preview-button').focus();
      });
      form.onsubmit = event => {
        event.preventDefault();
        if (plotting) download(drawing,scene,layout);
        else {
          closeDialog();
          onEdit(viewport ? 'Viewport Properties' : 'Page Setup',data => {
            const keys = viewport ? ['view','scale','locked'] : ['size','orientation','mono'];
            for (const key of keys) data.page[key] = draft[key];
          });
        }
      };
      (viewport && draft.locked ? fields.locked : form.querySelector('select')).focus();
    }

    function command(action) {
      if (!['plot','pagesetup','viewport','preview'].includes(action)) return false;
      const drawing = getDrawing();
      if (!drawing || (dialog.open && !dialog.contains(dialogContent))) return false;
      const layout = action === 'pagesetup' || action === 'viewport' || drawing.view.space === 'layout';
      const page = layout ? drawing.data.page : {...drawing.data.page, scale:'1:1'};
      if (action === 'preview') showPreview(drawing,page,layout);
      else showSettings(action,drawing,page,layout);
      return true;
    }

    element.addEventListener('click',event => {
      const action = event.target.closest('[data-paper]')?.dataset.paper;
      if (action) command(action);
      else if (event.target.closest('.sp-viewport-target')) command('viewport');
    });
    return {render,command};
  }

  window.SketchPaper = {mount};
})();
