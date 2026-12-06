(() => {
  const Loom = globalThis.Loom ??= {};
  const SVG = 'http://www.w3.org/2000/svg';
  const paperSizes = { A4: [210, 297], A3: [297, 420] };
  const scales = [2, 1, 0.5, 0.25, 0.2, 0.1, 0.05];
  const ink = '#20252b';
  let dialogId = 0;

  function svg(tag, attrs, text) {
    const node = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const decimal = value => Number(value.toFixed(6));
  const ratio = scale => scale >= 1 ? `${decimal(scale)}:1` : `1:${decimal(1 / scale)}`;
  const button = (label, action, key) => {
    const node = element('button', '', label);
    node.type = 'button';
    if (key) node.dataset.focusKey = key;
    node.addEventListener('click', action);
    return node;
  };

  function pageFor(size, orientation, previous) {
    if (size === previous.size && orientation === previous.orientation) return previous;
    const [short, long] = Object.hasOwn(paperSizes, size)
      ? paperSizes[size]
      : [Math.min(previous.width, previous.height), Math.max(previous.width, previous.height)];
    const [width, height] = orientation === 'landscape' ? [long, short] : [short, long];
    return { size, orientation, width, height };
  }

  function resizeViewport(viewport, previous, next) {
    const { x, y, width, height } = viewport;
    const right = previous.width - x - width;
    const top = previous.height - y - height;
    const fit = (near, far, previousSpan, nextSpan) => {
      const available = nextSpan - near - far;
      if (available > 0) return [near, available];
      const fraction = nextSpan / previousSpan;
      return [near * fraction, (previousSpan - near - far) * fraction];
    };
    const [newX, newWidth] = fit(x, right, previous.width, next.width);
    const [newY, newHeight] = fit(y, top, previous.height, next.height);
    return { ...viewport, x: newX, y: newY, width: newWidth, height: newHeight };
  }

  function sceneFor(drawing, layout, { geometry, bounds }) {
    const { page, viewport } = layout;
    const [x, y] = viewport.center;
    const halfX = viewport.width / viewport.scale / 2;
    const halfY = viewport.height / viewport.scale / 2;
    const clipped = bounds && (bounds.minX < x - halfX || bounds.maxX > x + halfX ||
      bounds.minY < y - halfY || bounds.maxY > y + halfY);
    return {
      name: `${drawing.name} — ${layout.name}`,
      layoutName: layout.name,
      page,
      scale: viewport.scale,
      center: viewport.center,
      frame: { x: viewport.x, y: decimal(page.height - viewport.y - viewport.height), width: viewport.width, height: viewport.height },
      geometry, clipped,
    };
  }

  function dimension(node, item, point, scale) {
    const [ax, ay] = item.a;
    const [bx, by] = item.b;
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy);
    if (!length) return;
    const normal = [-dy / length, dx / length];
    const offset = ([x, y]) => [x + normal[0] * item.offset, y + normal[1] * item.offset];
    const [originA, originB] = item.extensionOrigins ?? [item.a, item.b];
    const start = point(offset(item.a)), end = point(offset(item.b));
    const line = (p, q) => svg('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1] });
    node.append(line(point(originA), start), line(point(originB), end), line(start, end));
    const ux = dx / length, uy = -dy / length;
    const tick = Math.min(1.1, length * scale / 4);
    for (const [x, y] of [start, end]) {
      const tx = (ux - uy) * tick / 2;
      const ty = (ux + uy) * tick / 2;
      node.append(line([x - tx, y - ty], [x + tx, y + ty]));
    }
    const text = svg('text', {
      x: decimal((start[0] + end[0]) / 2), y: decimal((start[1] + end[1]) / 2 - 0.9),
      'font-size': 2.7, 'text-anchor': 'middle', fill: ink, stroke: '#fff',
      'stroke-width': 0.65, 'paint-order': 'stroke',
    }, `${decimal(length)} mm`);
    node.append(text);
  }

  function paperSvg(scene) {
    const { page, frame, center, scale, geometry, name } = scene;
    const sheet = svg('svg', {
      version: '1.1', width: `${page.width}mm`, height: `${page.height}mm`,
      viewBox: `0 0 ${page.width} ${page.height}`, role: 'img', 'aria-label': name,
      'data-paper-size': page.size, 'data-orientation': page.orientation, 'data-viewport-scale': scale,
    });
    sheet.append(svg('title', {}, name), svg('desc', {}, `${page.size} ${page.orientation}, ${page.width} × ${page.height} mm; model viewport ${ratio(scale)}; plot at 1:1.`));
    sheet.append(svg('rect', { width: page.width, height: page.height, fill: '#fff' }));
    const clip = svg('svg', { ...frame, viewBox: `${frame.x} ${frame.y} ${frame.width} ${frame.height}`, overflow: 'hidden' });
    const drawing = svg('g', {
      'data-viewport-content': '', fill: 'none', stroke: ink, 'stroke-width': 0.21,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'font-family': 'Arial, sans-serif',
    });
    const x0 = frame.x + frame.width / 2 - center[0] * scale;
    const y0 = frame.y + frame.height / 2 + center[1] * scale;
    const point = ([x, y]) => [decimal(x0 + x * scale), decimal(y0 - y * scale)];
    for (const item of geometry) {
      const identity = { 'data-source-id': item.sourceId };
      if (item.instanceId) identity['data-instance-id'] = item.instanceId;
      if (item.blockId) identity['data-block-id'] = item.blockId;
      if (item.arrayId) {
        identity['data-array-id'] = item.arrayId;
        identity['data-column'] = item.column;
        identity['data-row'] = item.row;
      }
      let node;
      switch (item.type) {
        case 'segment': {
          const [x1, y1] = point(item.a), [x2, y2] = point(item.b);
          node = svg('line', { ...identity, x1, y1, x2, y2 });
          break;
        }
        case 'polyline':
          node = svg(item.closed ? 'polygon' : 'polyline', { ...identity, points: item.points.map(p => point(p).join(',')).join(' ') });
          break;
        case 'circle': {
          const [cx, cy] = point(item.center);
          node = svg('circle', { ...identity, cx, cy, r: decimal(item.radius * scale) });
          break;
        }
        case 'text': {
          const [x, y] = point(item.at);
          node = svg('text', { ...identity, x, y, 'font-size': decimal(item.height * scale), fill: ink, stroke: 'none' }, item.text);
          break;
        }
        case 'dimension':
          node = svg('g', identity);
          dimension(node, item, point, scale);
          break;
      }
      if (node) drawing.append(node);
    }
    clip.append(drawing);
    sheet.append(clip);
    return sheet;
  }

  function fileStem(name) {
    return name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim().replace(/[.]+$/, '') || 'Drawing';
  }

  function download(content, type, filename, host) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = element('a');
    link.href = url;
    link.download = filename;
    host.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  function downloadSvg(scene, host) {
    const xml = new XMLSerializer().serializeToString(paperSvg(scene));
    const filename = `${scene.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim()}.svg`;
    download(xml, 'image/svg+xml;charset=utf-8', filename, host);
  }

  function downloadBatch(name, scenes, host) {
    const output = document.implementation.createHTMLDocument(`${name} — Published sheets`);
    output.documentElement.lang = 'en';
    const charset = output.createElement('meta');
    charset.setAttribute('charset', 'utf-8');
    output.head.prepend(charset);
    const rules = [
      'body { margin: 0; padding: 16px; background: #e5e9ed; color: #20252b; font: 14px system-ui, sans-serif; }',
      '.plot-sheet { margin: 0 0 24px; }',
      '.plot-sheet > svg { display: block; max-width: 100%; height: auto; }',
      '@media print { html, body { margin: 0; padding: 0; background: white; } .plot-label { display: none; } .plot-sheet { margin: 0; break-inside: avoid; } .plot-sheet:not(:last-child) { break-after: page; } .plot-sheet > svg { max-width: none; } }',
    ];
    output.body.append(element('h1', 'plot-label', name),
      element('p', 'plot-label', 'Print at 100% scale with no browser headers or footers. The browser or printer may override the requested paper sizes.'));
    for (const [index, scene] of scenes.entries()) {
      const { width, height } = scene.page;
      const page = `loom-sheet-${index + 1}`;
      rules.push(`@page ${page} { size: ${width}mm ${height}mm; margin: 0; }`,
        `@media print { #${page} { page: ${page}; } #${page}, #${page} > svg { width: ${width}mm; height: ${height}mm; } }`);
      const sheet = element('section', 'plot-sheet');
      sheet.id = page;
      sheet.append(element('h2', 'plot-label', `${index + 1}. ${sheetLabel(scene)}`), paperSvg(scene));
      output.body.append(sheet);
    }
    output.head.append(element('style', '', rules.join('\n')));
    download(`<!doctype html>\n${output.documentElement.outerHTML}`, 'text/html;charset=utf-8', `${fileStem(name)}.loom-plot.html`, host);
  }

  function sheetLabel({ layoutName, page, scale }) {
    return `${layoutName} · ${page.size} ${page.orientation} · ${page.width} × ${page.height} mm · ${ratio(scale)} viewport`;
  }

  function sheetPreview(scene) {
    const page = paperSvg(scene);
    page.classList.add('loom-paper-sheet');
    page.style.setProperty('--paper-ratio', `${scene.page.width} / ${scene.page.height}`);
    return page;
  }

  function publishPanel(drawing, initialId, { scene, close, host }) {
    const layouts = drawing.content.layouts;
    const selected = new Set(layouts.map(layout => layout.id));
    const rows = new Map();
    const order = layouts.map(layout => layout.id);
    let previewId = initialId;
    const body = element('div');
    const content = element('div', 'loom-publish-body');
    const sheets = element('section');
    sheets.setAttribute('aria-label', 'Layouts in this drawing');
    const list = element('ol', 'loom-publish-list');
    const controls = element('div', 'loom-publish-controls');
    const preview = element('section', 'loom-paper-preview');
    preview.setAttribute('aria-label', 'Sheet preview');
    const label = element('p', 'loom-paper-summary');
    const crop = element('p', 'loom-paper-note', 'The viewport crops part of the model extents.');
    const stage = element('div', 'loom-paper-preview-stage loom-publish-stage');
    preview.append(label, stage, crop);
    const status = element('p', 'loom-paper-note');
    status.setAttribute('role', 'status');

    const exportButton = button('Download Plot Batch', () => {
      const included = order.filter(id => selected.has(id));
      if (!included.length) return;
      downloadBatch(drawing.name, included.map(scene), host);
      close();
    }, 'publish-download');
    const selectAll = button('Select All', () => {
      for (const id of order) selected.add(id);
      sync();
    }, 'publish-select-all');
    const clear = button('Clear All', () => {
      selected.clear();
      sync();
    }, 'publish-clear-all');
    const up = button('Move Up', () => move(-1), 'publish-up');
    const down = button('Move Down', () => move(1), 'publish-down');
    controls.append(selectAll, clear, up, down);
    sheets.append(list, controls, status);
    content.append(sheets, preview);
    const actions = element('div', 'loom-paper-actions');
    actions.append(button('Cancel', close, 'publish-cancel'), exportButton);
    body.append(content, element('p', 'loom-paper-note', 'Downloads one printable HTML file in the order shown. Open it and print at 100% scale; the browser or printer may override paper sizes.'), actions);

    for (const layout of layouts) {
      const { id, name, page } = layout;
      const row = element('li', 'loom-publish-row');
      row.dataset.layoutId = id;
      const ordinal = element('span', 'loom-publish-order');
      const checkbox = element('input');
      checkbox.type = 'checkbox';
      checkbox.setAttribute('aria-label', `Include ${name}`);
      checkbox.dataset.focusKey = `publish-include-${id}`;
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(id);
        else selected.delete(id);
        sync();
      });
      const pick = button(name, () => {
        if (previewId === id) return;
        previewId = id;
        updatePreview();
        sync();
      }, `publish-preview-${id}`);
      pick.setAttribute('aria-label', `Preview ${name}`);
      row.append(ordinal, checkbox, pick, element('span', 'loom-paper-summary', `${page.size} ${page.orientation}`));
      rows.set(id, { row, ordinal, checkbox, pick });
      list.append(row);
    }

    function updatePreview() {
      const current = scene(previewId);
      label.textContent = sheetLabel(current);
      stage.replaceChildren(sheetPreview(current));
      crop.hidden = !current.clipped;
    }

    function sync() {
      let number = 0;
      const activeIndex = order.indexOf(previewId);
      for (const id of order) {
        const { row, ordinal, checkbox, pick } = rows.get(id);
        const included = selected.has(id);
        const active = id === previewId;
        checkbox.checked = included;
        ordinal.textContent = included ? String(++number) : '—';
        ordinal.setAttribute('aria-label', included ? `Output page ${number}` : 'Not in batch');
        pick.setAttribute('aria-pressed', active);
        row.toggleAttribute('data-preview', active);
      }
      exportButton.disabled = !selected.size;
      up.disabled = activeIndex === 0;
      down.disabled = activeIndex === order.length - 1;
      status.textContent = selected.size
        ? `${selected.size} of ${layouts.length} sheets will be published.`
        : 'No sheets selected. Include a layout to download the batch.';
    }

    function move(delta) {
      const from = order.indexOf(previewId);
      const to = from + delta;
      const neighborId = order[to];
      if (!neighborId) return;
      const { row } = rows.get(previewId);
      const neighbor = rows.get(neighborId).row;
      const trigger = delta < 0 ? up : down;
      const hadFocus = document.activeElement === trigger;
      if (delta < 0) neighbor.before(row);
      else neighbor.after(row);
      [order[from], order[to]] = [order[to], order[from]];
      sync();
      if (hadFocus && trigger.disabled) (delta < 0 ? down : up).focus();
    }

    updatePreview();
    sync();
    return { body, initialFocus: rows.get(initialId).pick };
  }

  function printSheet(scene) {
    const { width, height } = scene.page;
    const page = element('div', 'loom-paper-print');
    const styles = element('style', '', `
      .loom-paper-print { display: none; }
      @page { size: ${width}mm ${height}mm; margin: 0; }
      @media print {
        html, body { margin: 0 !important; padding: 0 !important; height: auto !important; overflow: visible !important; }
        body > :not(.loom-paper-print) { display: none !important; }
        dialog, dialog::backdrop { display: none !important; }
        body > .loom-paper-print { display: block !important; position: absolute; left: 0; top: 0; width: ${width}mm; height: ${height}mm; }
        .loom-paper-print svg { display: block; max-width: none; max-height: none; }
      }
    `);
    page.append(paperSvg(scene));
    const cleanup = () => {
      window.removeEventListener('afterprint', cleanup);
      styles.remove();
      page.remove();
    };
    document.head.append(styles);
    document.body.append(page);
    window.addEventListener('afterprint', cleanup, { once: true });
    try {
      window.print();
    } catch (error) {
      cleanup();
      throw error;
    }
    return cleanup;
  }

  function mount(root, { store, command, focus, dialogRoot = root }) {
    const panel = element('section', 'loom-paper');
    panel.setAttribute('aria-label', 'Paper space');
    const toolbar = element('div', 'loom-paper-toolbar');
    const stage = element('div', 'loom-paper-stage');
    stage.addEventListener('dblclick', event => {
      if (event.target !== stage) return;
      const ctx = context();
      if (ctx?.state.modelSpace) setMode(ctx, false);
    });
    const status = element('p', 'loom-paper-status');
    status.setAttribute('role', 'status');
    const summary = element('span', 'loom-paper-summary');
    const mode = button('PAPER', () => command(context()?.state.modelSpace ? 'PSPACE' : 'MSPACE', []), 'paper-mode');
    const scale = element('select');
    scale.dataset.focusKey = 'paper-scale';
    scale.addEventListener('change', () => command('VPSCALE', [scale.value]));
    const scaleLabel = element('label', '', 'Viewport scale ');
    scaleLabel.append(scale);
    toolbar.append(mode, scaleLabel,
      button('Page Setup…', () => command('PAGESETUP', []), 'paper-setup'),
      button('Plot…', () => command('PLOT', []), 'paper-plot'),
      button('Publish…', () => command('PUBLISH', []), 'paper-publish'), summary);
    panel.append(toolbar, stage, status);

    const modal = element('dialog', 'loom-paper-dialog');
    const titleId = `loom-paper-title-${++dialogId}`;
    modal.setAttribute('aria-labelledby', titleId);
    root.replaceChildren(panel, modal);
    let rendered, modalKey, previewScene, renderedScene;
    const sharedDialog = element('dialog', 'loom-paper-dialog');
    const sharedTitleId = `${titleId}-shared`;
    sharedDialog.setAttribute('aria-labelledby', sharedTitleId);
    dialogRoot.append(sharedDialog);
    let sharedScope;
    let projectedModel;
    let drag;
    let cleanupPrint;

    function activeDrawing() {
      const { activeId, drawings } = store.snapshot();
      return drawings[activeId];
    }

    const activeLayout = ({ content, work }) =>
      content.layouts.find(item => item.id === work.layoutId) ?? content.layouts[0];

    function context() {
      const drawing = activeDrawing();
      if (drawing?.work.workspace !== 'paper') return null;
      const { work } = drawing;
      const layout = activeLayout(drawing);
      return { drawing, layout, state: work.paper?.[layout.id] ?? {} };
    }

    function setState(ctx, patch) {
      const { drawing, layout, state } = ctx;
      store.updateWork(drawing.id, { paper: { ...drawing.work.paper, [layout.id]: { ...state, ...patch } } });
    }

    function commitLayout(ctx, label, change) {
      return store.commit(ctx.drawing.id, label, content => change(content.layouts.find(item => item.id === ctx.layout.id)));
    }

    function modelFor(content) {
      if (projectedModel?.content !== content) {
        const geometry = Loom.documents.project(content);
        projectedModel = { content, geometry, bounds: Loom.documents.bounds(geometry) };
      }
      return projectedModel;
    }

    function paperScene(ctx) {
      if (!renderedScene || renderedScene.drawing.content !== ctx.drawing.content ||
        renderedScene.drawing.name !== ctx.drawing.name || renderedScene.layout !== ctx.layout) {
        renderedScene = { drawing: ctx.drawing, layout: ctx.layout, scene: sceneFor(ctx.drawing, ctx.layout, modelFor(ctx.drawing.content)) };
      }
      return renderedScene.scene;
    }

    function setMode(ctx, modelSpace) {
      if (modelSpace === Boolean(ctx.state.modelSpace)) return;
      setState(ctx, { modelSpace, selected: modelSpace, notice: '' });
    }

    function selectViewport(ctx, selected) {
      if (Boolean(ctx.state.selected) !== selected) setState(ctx, { selected, notice: '' });
    }

    function commitCenter(ctx, next) {
      const [x, y] = ctx.layout.viewport.center;
      if (x === next[0] && y === next[1]) return;
      commitLayout(ctx, 'Pan layout viewport', layout => { layout.viewport.center = next; });
    }

    function drawStage(ctx, scene) {
      const sheet = paperSvg(scene);
      const { frame, scale: factor, center } = scene;
      sheet.classList.add('loom-paper-sheet');
      sheet.setAttribute('role', 'group');
      sheet.style.setProperty('--paper-ratio', `${scene.page.width} / ${scene.page.height}`);
      const inModel = Boolean(ctx.state.modelSpace);
      const outline = svg('rect', {
        ...frame, class: 'loom-paper-viewport', fill: 'transparent',
        'stroke-width': inModel ? 2 : 1, 'vector-effect': 'non-scaling-stroke',
        tabindex: 0, role: 'button', 'aria-label': 'Layout viewport',
        'data-focus-key': 'paper-viewport', 'data-mode': inModel ? 'model' : 'paper',
      });
      sheet.append(outline);
      outline.addEventListener('click', () => {
        const current = context();
        if (current) {
          selectViewport(current, true);
          focus('paper-viewport');
        }
      });
      sheet.addEventListener('dblclick', event => {
        const current = context();
        if (!current) return;
        setMode(current, event.target === outline);
        if (event.target === outline) focus('paper-viewport');
      });
      sheet.addEventListener('click', event => {
        const current = context();
        if (current && event.target !== outline && !current.state.modelSpace) selectViewport(current, false);
      });
      outline.addEventListener('keydown', event => {
        const current = context();
        if (!current) return;
        if (event.key === 'Escape' && drag?.outline === outline) {
          event.preventDefault();
          event.stopPropagation();
          outline.releasePointerCapture(drag.id);
          return;
        }
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          if (event.key === ' ' && !current.state.modelSpace) selectViewport(current, !current.state.selected);
          else setMode(current, !current.state.modelSpace);
          focus('paper-viewport');
          return;
        }
        const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
        if (!current.state.modelSpace || !direction) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
        const step = event.shiftKey ? 10 : 1;
        commitCenter(current, center.map((value, i) => decimal(value + direction[i] * step / factor)));
        focus('paper-viewport');
      });
      if (inModel) {
        outline.style.touchAction = 'none';
        const projected = sheet.querySelector('[data-viewport-content]');
        outline.addEventListener('pointerdown', event => {
          if (event.button !== 0 || !event.isPrimary) return;
          const inverse = sheet.getScreenCTM().inverse();
          drag = { outline, id: event.pointerId, clientX: event.clientX, clientY: event.clientY,
            start: new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse), inverse };
          outline.setPointerCapture(event.pointerId);
        });
        outline.addEventListener('pointermove', event => {
          if (drag?.outline !== outline || drag.id !== event.pointerId) return;
          if (Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < 3) {
            projected.removeAttribute('transform');
            return;
          }
          const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(drag.inverse);
          const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
          projected.setAttribute('transform', `translate(${dx} ${dy})`);
        });
        function endPan(event) {
          if (drag?.outline !== outline || drag.id !== event.pointerId) return;
          const { start, inverse, clientX, clientY } = drag;
          drag = undefined;
          projected.removeAttribute('transform');
          if (event.type !== 'pointerup' || Math.hypot(event.clientX - clientX, event.clientY - clientY) < 3) return;
          const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
          const current = context();
          if (!current || current.layout !== ctx.layout || current.drawing.id !== ctx.drawing.id) return;
          const next = [decimal(center[0] - (p.x - start.x) / factor), decimal(center[1] + (p.y - start.y) / factor)];
          commitCenter(current, next);
          focus('paper-viewport');
        }
        for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) outline.addEventListener(name, endPan);
      }
      stage.replaceChildren(sheet);
      return outline;
    }

    function refreshSurface(ctx, scene) {
      const { layout, state } = ctx;
      if (rendered?.scene !== scene || rendered.modelSpace !== state.modelSpace) {
        drag = undefined;
        rendered = { scene, modelSpace: state.modelSpace, outline: drawStage(ctx, scene) };
      }
      if (rendered.selected !== Boolean(state.selected)) {
        const selected = rendered.selected = Boolean(state.selected);
        const { outline } = rendered;
        outline.toggleAttribute('data-selected', selected);
        outline.setAttribute('stroke', state.modelSpace ? '#16639b' : selected ? '#236d99' : '#72818e');
        outline.setAttribute('stroke-dasharray', state.modelSpace || selected ? 'none' : '4 3');
        outline.setAttribute('aria-pressed', selected);
      }
      panel.dataset.space = state.modelSpace ? 'model' : 'paper';
      mode.textContent = state.modelSpace ? 'MODEL' : 'PAPER';
      mode.title = state.modelSpace ? 'PSPACE — return to paper space' : 'MSPACE — activate the model viewport';
      mode.setAttribute('aria-label', mode.title);
      mode.setAttribute('aria-pressed', Boolean(state.modelSpace));
      if (scale.dataset.current !== String(scene.scale)) {
        const choices = scales.includes(scene.scale) ? scales : [...scales, scene.scale].sort((a, b) => b - a);
        scale.replaceChildren(...choices.map(factor => new Option(ratio(factor), String(factor))));
        scale.value = scene.scale;
        scale.dataset.current = scene.scale;
      } else if (Number(scale.value) !== scene.scale) {
        scale.value = scene.scale;
      }
      summary.textContent = `${layout.name} · ${scene.page.size} ${scene.page.orientation}`;
      const notice = state.notice || (state.modelSpace
        ? 'Model viewport active. Drag or use arrow keys to pan. PSPACE returns to paper.'
        : state.selected ? 'Viewport selected. Choose a viewport scale or enter MSPACE.' : 'Select the viewport, or double-click it to activate model space.');
      if (status.textContent !== notice) status.textContent = notice;
    }

    function field(label, options, value, key) {
      const wrapper = element('label', '', label);
      const control = element('select');
      control.dataset.focusKey = key;
      for (const [name, id] of options) control.add(new Option(name, id));
      control.value = value;
      wrapper.append(control);
      return [wrapper, control];
    }

    function facts(entries) {
      const list = element('dl', 'loom-paper-fields');
      for (const [key, value] of entries) list.append(element('dt', '', key), element('dd', '', value));
      return list;
    }

    function closeDialog(ctx) {
      const restore = ctx.state.returnFocus;
      setState(ctx, { dialog: null, returnFocus: null });
      focus(restore ?? 'paper-viewport');
    }

    function closeShared(restore = true) {
      const previous = sharedScope;
      sharedScope = null;
      if (sharedDialog.open) sharedDialog.close();
      sharedDialog.replaceChildren();
      if (restore && previous?.returnKey) focus(previous.returnKey);
    }

    function showShared(drawing, screen, headingText, build) {
      if (sharedScope) return;
      const returnKey = document.activeElement?.dataset.focusKey;
      const { id, name, content, work: { workspace } } = drawing;
      sharedScope = { id, name, content, workspace, returnKey };
      const { body, initialFocus } = build();
      const heading = element('h2', '', `${headingText} — ${name}`);
      heading.id = sharedTitleId;
      sharedDialog.dataset.screen = screen;
      sharedDialog.replaceChildren(heading, body);
      sharedDialog.showModal();
      initialFocus.focus();
    }

    function openPublish(drawing) {
      const layouts = new Map(drawing.content.layouts.map(layout => [layout.id, layout]));
      const scenes = new Map();
      showShared(drawing, 'publish', 'Publish', () => publishPanel(drawing, activeLayout(drawing).id, {
        scene: id => {
          if (!scenes.has(id)) scenes.set(id, sceneFor(drawing, layouts.get(id), modelFor(drawing.content)));
          return scenes.get(id);
        },
        close: closeShared,
        host: sharedDialog,
      }));
    }

    function selectLayout(drawing, layoutId) {
      store.updateWork(drawing.id, { workspace: 'paper', layoutId, paperRibbon: 'Layout' });
      focus('paper-viewport');
    }

    function newLayout(drawing, id, name) {
      const page = { size: 'A4', orientation: 'landscape', width: 297, height: 210 };
      const viewport = { x: 14, y: 12, width: 269, height: 186, center: [0, 0], scale: 1 };
      const { bounds } = modelFor(drawing.content);
      if (bounds) {
        const { minX, minY, maxX, maxY } = bounds;
        viewport.center = [(minX + maxX) / 2, (minY + maxY) / 2];
        const fit = 0.92 * Math.min(viewport.width / (maxX - minX), viewport.height / (maxY - minY));
        viewport.scale = scales.find(value => value <= Math.min(1, fit)) ?? fit;
      }
      return { id, name, page, viewport };
    }

    function layoutForm(drawing, operation, initialError) {
      const { layouts } = drawing.content;
      const operations = [['New layout', 'new'], ['Rename layout', 'rename'], ['Duplicate layout', 'copy']];
      const [operationLabel, action] = field('Operation', operations, operation, 'layout-operation');
      const [sourceLabel, source] = field('Layout', layouts.map(({ id, name }) => [name, id]), activeLayout(drawing).id, 'layout-source');
      const nameLabel = element('label', '', 'Layout name');
      const name = element('input');
      name.type = 'text';
      name.required = true;
      name.dataset.focusKey = 'layout-name';
      nameLabel.append(name);
      const form = element('form', 'loom-paper-fields');
      const error = element('p', 'loom-paper-note', initialError);
      error.setAttribute('role', 'alert');
      error.hidden = !initialError;
      const done = element('button');
      done.type = 'submit';
      const actions = element('div', 'loom-paper-actions');
      actions.append(button('Cancel', () => closeShared(), 'layout-cancel'), done);
      form.append(operationLabel, sourceLabel, nameLabel, error, actions);

      const labelByOperation = { new: 'Create Layout', rename: 'Rename Layout', copy: 'Duplicate Layout' };
      const available = candidate => !layouts.some(layout => layout.name.toLowerCase() === candidate.toLowerCase());
      function resetName() {
        const original = layouts.find(layout => layout.id === source.value);
        sourceLabel.hidden = action.value === 'new';
        source.disabled = sourceLabel.hidden;
        if (action.value === 'rename') {
          name.value = original.name;
        } else {
          const prefix = action.value === 'new' ? 'Layout' : `${original.name} Copy`;
          for (let index = action.value === 'new' ? 1 : 0; ; index++) {
            const proposal = index ? `${prefix}${action.value === 'new' ? '' : ' '}${index}` : prefix;
            if (!available(proposal)) continue;
            name.value = proposal;
            break;
          }
        }
        done.textContent = labelByOperation[action.value];
      }
      resetName();
      for (const control of [action, source]) control.addEventListener('change', () => {
        error.hidden = true;
        resetName();
      });
      name.addEventListener('input', () => { error.hidden = true; });
      form.addEventListener('submit', event => {
        event.preventDefault();
        const value = name.value.trim();
        const rename = action.value === 'rename';
        const target = source.value;
        const problem = !value ? 'Enter a layout name.'
          : value.toLowerCase() === 'model' || layouts.some(layout =>
            (!rename || layout.id !== target) && layout.name.toLowerCase() === value.toLowerCase())
          ? 'Choose a name not already in use.' : null;
        if (problem) {
          error.textContent = problem;
          error.hidden = false;
          name.select();
          return;
        }
        const id = rename ? target : store.nextId('layout');
        const result = store.commit(drawing.id, done.textContent, content => {
          if (rename) content.layouts.find(layout => layout.id === id).name = value;
          else if (action.value === 'copy') {
            const original = structuredClone(content.layouts.find(layout => layout.id === target));
            content.layouts.push({ ...original, id, name: value });
          } else content.layouts.push(newLayout(drawing, id, value));
        });
        if (!result.ok) {
          error.textContent = result.error;
          error.hidden = false;
          return;
        }
        closeShared(rename);
        if (!rename) selectLayout(drawing, id);
      });
      return { body: form, initialFocus: name };
    }

    function back(ctx) {
      if (ctx.state.dialog.screen === 'preview') {
        if (ctx.state.dialog.fromPlot) setState(ctx, { dialog: { screen: 'plot' } });
        else closeDialog(ctx);
      } else {
        closeDialog(ctx);
      }
    }

    function openDialog(ctx, screen, fromPlot = false) {
      if (ctx.state.dialog?.screen === screen) return;
      const active = document.activeElement;
      const returnFocus = active?.dataset.focusKey;
      const state = screen === 'setup'
        ? { screen, size: ctx.layout.page.size, orientation: ctx.layout.page.orientation, center: ctx.layout.viewport.center.map(String) }
        : { screen, fromPlot };
      setState(ctx, { dialog: state, returnFocus: ctx.state.dialog ? ctx.state.returnFocus : (returnFocus ?? '') });
    }

    function print(ctx) {
      cleanupPrint?.();
      cleanupPrint = printSheet(paperScene(ctx));
    }

    function pageSetup(ctx) {
      const draft = ctx.state.dialog;
      const form = element('form', 'loom-paper-fields');
      const presets = [['ISO A4 (210 × 297 mm)', 'A4'], ['ISO A3 (297 × 420 mm)', 'A3']];
      const { page: savedPage } = ctx.layout;
      if (!Object.hasOwn(paperSizes, savedPage.size)) presets.unshift([`${savedPage.size} (current sheet)`, savedPage.size]);
      const [paperLabel, paper] = field('Paper size', presets, draft.size, 'paper-size');
      const [orientationLabel, orientation] = field('Drawing orientation', [['Portrait', 'portrait'], ['Landscape', 'landscape']], draft.orientation, 'paper-orientation');
      const dimensions = element('output', 'loom-paper-summary');
      const centerFields = (draft.center ?? ctx.layout.viewport.center).map((value, index) => {
        const axis = index === 0 ? 'X' : 'Y';
        const label = element('label', '', `Viewport center ${axis} (mm)`);
        const input = element('input');
        input.type = 'number';
        input.step = 'any';
        input.required = true;
        input.value = value;
        input.dataset.focusKey = `paper-center-${axis.toLowerCase()}`;
        label.append(input);
        return { label, input };
      });
      const updateDimensions = () => {
        const page = pageFor(paper.value, orientation.value, savedPage);
        dimensions.textContent = `${page.width} × ${page.height} mm`;
      };
      updateDimensions();
      const updateDraft = () => {
        updateDimensions();
        const current = context();
        setState(current, { dialog: { ...current.state.dialog, size: paper.value, orientation: orientation.value,
          center: centerFields.map(({ input }) => input.value) } });
      };
      paper.addEventListener('change', updateDraft);
      orientation.addEventListener('change', updateDraft);
      for (const { input } of centerFields) input.addEventListener('input', updateDraft);
      const actions = element('div', 'loom-paper-actions');
      const apply = element('button', '', 'Apply to Layout');
      apply.type = 'submit';
      apply.dataset.focusKey = 'paper-apply';
      actions.append(apply, button('Cancel', () => closeDialog(context()), 'paper-cancel'));
      const error = element('p', 'loom-paper-note');
      error.setAttribute('role', 'alert');
      error.hidden = true;
      form.append(paperLabel, orientationLabel, dimensions, ...centerFields.map(({ label }) => label),
        element('p', 'loom-paper-note', 'Changing the sheet resizes the viewport frame, not its model scale. Cancel leaves the layout unchanged.'), error, actions);
      form.addEventListener('submit', event => {
        event.preventDefault();
        const current = context();
        const next = pageFor(paper.value, orientation.value, current.layout.page);
        const center = centerFields.map(({ input }) => input.valueAsNumber);
        if (next !== current.layout.page || center.some((value, index) => value !== current.layout.viewport.center[index])) {
          const result = commitLayout(current, 'Page Setup', layout => {
            layout.viewport = resizeViewport(layout.viewport, layout.page, next);
            layout.page = next;
            layout.viewport.center = center;
          });
          if (!result.ok) {
            error.textContent = result.error;
            error.hidden = false;
            return;
          }
        }
        closeDialog(context());
      });
      return form;
    }

    function plotDialog(ctx, scene) {
      const body = element('div', 'loom-paper-plot');
      body.append(facts([
        ['Printer / output', 'Browser print or SVG file'],
        ['Paper size', `${scene.page.size} · ${scene.page.width} × ${scene.page.height} mm`],
        ['Drawing orientation', scene.page.orientation === 'landscape' ? 'Landscape' : 'Portrait'],
        ['Plot area', ctx.layout.name], ['Plot scale', '1:1 (paper mm)'], ['Viewport scale', ratio(scene.scale)],
        ['Plot style', 'Monochrome'],
      ]));
      if (scene.clipped) body.append(element('p', 'loom-paper-note', 'Some model extents are outside the viewport. Preview the crop, or return to Layout to reduce the scale or pan.'));
      body.append(element('p', 'loom-paper-note', 'For exact scale, use matching paper, 100% scale and no headers or footers in the browser dialog. The browser and printer can override the requested sheet. Save as PDF, if offered, belongs to the browser; this study does not write a PDF.'));
      const limitations = element('details', 'loom-paper-note');
      limitations.append(element('summary', '', 'AutoCAD output not available here'), element('p', '', 'This study plots one viewport per sheet. To edit model entities, return to Model. Creating or locking viewports, placing a title block, paper-space drafting, imported page setups, PC3 plotters and CTB/STB tables require AutoCAD. Use Publish for a printable HTML batch. This study does not write native DWG or PDF.'));
      body.append(limitations);
      const actions = element('div', 'loom-paper-actions');
      actions.append(button('Preview', () => command('PREVIEW', []), 'paper-preview'),
        button('Print…', () => command('PRINT', []), 'paper-print'),
        button('Export SVG', () => command('SVGOUT', []), 'paper-export'),
        button('Cancel', () => closeDialog(context()), 'paper-cancel'));
      body.append(actions);
      return body;
    }

    function preview(ctx, scene) {
      const body = element('div', 'loom-paper-preview');
      const actions = element('div', 'loom-paper-actions');
      actions.append(button(ctx.state.dialog.fromPlot ? 'Back to Plot' : 'Return to Layout', () => back(context()), 'paper-preview-back'),
        button('Print…', () => command('PRINT', []), 'paper-print'),
        button('Export SVG', () => command('SVGOUT', []), 'paper-export'),
        button('Close Preview', () => closeDialog(context()), 'paper-preview-close'));
      const previewStage = element('div', 'loom-paper-preview-stage');
      previewStage.append(sheetPreview(scene));
      body.append(element('p', 'loom-paper-summary', sheetLabel(scene)), previewStage);
      if (scene.clipped) body.append(element('p', 'loom-paper-note', 'The viewport crops part of the model extents.'));
      body.append(actions);
      return body;
    }

    function render() {
      if (sharedScope) {
        const drawing = activeDrawing();
        if (drawing?.id !== sharedScope.id || drawing.work.workspace !== sharedScope.workspace ||
          drawing.content !== sharedScope.content || drawing.name !== sharedScope.name) closeShared(false);
      }
      const ctx = context();
      if (!ctx) {
        if (modal.open) modal.close();
        modalKey = undefined;
        if (drag) {
          rendered.outline.parentNode.querySelector('[data-viewport-content]').removeAttribute('transform');
          drag = undefined;
        }
        return;
      }
      const scene = paperScene(ctx);
      refreshSurface(ctx, scene);
      const screen = ctx.state.dialog?.screen;
      if (!screen) {
        if (modal.open) modal.close();
        modalKey = undefined;
        return;
      }
      const nextKey = `${ctx.drawing.id}/${ctx.layout.id}/${screen}`;
      if (nextKey === modalKey && (screen === 'setup' || previewScene === scene)) return;
      const previousKey = modalKey;
      modalKey = nextKey;
      previewScene = scene;
      const heading = element('h2', '', `${{ setup: 'Page Setup', plot: 'Plot', preview: 'Plot Preview' }[screen]} — ${ctx.layout.name}`);
      heading.id = titleId;
      modal.dataset.screen = screen;
      const content = screen === 'setup' ? pageSetup(ctx) : screen === 'plot' ? plotDialog(ctx, scene) : preview(ctx, scene);
      modal.replaceChildren(heading, content);
      if (!modal.open) modal.showModal();
      const target = screen === 'setup' ? 'paper-size' : screen === 'preview' ? 'paper-preview-back' : 'paper-preview';
      if (previousKey !== nextKey) modal.querySelector(`[data-focus-key="${target}"]`).focus();
    }

    modal.addEventListener('cancel', event => {
      event.preventDefault();
      const ctx = context();
      if (ctx?.state.dialog) back(ctx);
    });
    modal.addEventListener('keydown', event => event.stopPropagation());
    sharedDialog.addEventListener('cancel', event => {
      event.preventDefault();
      closeShared();
    });
    sharedDialog.addEventListener('keydown', event => event.stopPropagation());

    function run(name, args = []) {
      if (name === 'CANCEL' && sharedScope) {
        closeShared();
        return true;
      }
      if (name === 'PUBLISH' || name === 'LAYOUT') {
        const drawing = activeDrawing();
        if (!drawing || drawing.work.workspace === 'block') return false;
        if (name === 'PUBLISH') openPublish(drawing);
        else {
          const [option, id] = args;
          const verb = option?.toUpperCase();
          if (verb === 'SELECT' && drawing.content.layouts.some(item => item.id === id)) {
            selectLayout(drawing, id);
          } else {
            const operation = verb === 'RENAME' ? 'rename' : ['COPY', 'DUPLICATE'].includes(verb) ? 'copy' : 'new';
            const error = verb === 'SELECT' ? 'That layout ID is not in this drawing.' : undefined;
            showShared(drawing, 'layout', 'Manage Layouts', () => layoutForm(drawing, operation, error));
          }
        }
        return true;
      }
      const ctx = context();
      if (!ctx) return false;
      switch (name) {
        case 'CANCEL':
          if (ctx.state.dialog) back(ctx);
          else setState(ctx, { selected: false, notice: '' });
          return true;
        case 'MSPACE':
        case 'PSPACE':
          setMode(ctx, name === 'MSPACE');
          return true;
        case 'VPSCALE': {
          if (!args.length) {
            selectViewport(ctx, true);
            focus('paper-scale');
            return true;
          }
          const input = args.join('');
          const values = input.split(':');
          const scale = values.length === 2 ? Number(values[0]) / Number(values[1]) : Number(input);
          if (!values.every(value => /^\d+(?:\.\d+)?$|^\.\d+$/.test(value) && Number(value) > 0) || !Number.isFinite(scale) || scale < 0.001 || scale > 1000) {
            setState(ctx, { notice: 'Viewport scale must be a positive ratio (for example 1:2) or a factor from 0.001 to 1000.' });
            return true;
          }
          if (scale !== ctx.layout.viewport.scale) commitLayout(ctx, 'Viewport scale', layout => { layout.viewport.scale = scale; });
          setState(context(), { selected: true, notice: '' });
          return true;
        }
        case 'PAGESETUP':
          openDialog(ctx, 'setup');
          return true;
        case 'PLOT':
          openDialog(ctx, 'plot');
          return true;
        case 'PREVIEW':
          openDialog(ctx, 'preview', ctx.state.dialog?.screen === 'plot');
          return true;
        case 'SVGOUT':
          downloadSvg(paperScene(ctx), modal.open ? modal : panel);
          return true;
        case 'PRINT':
          print(ctx);
          return true;
        default:
          return false;
      }
    }

    function dispose() {
      cleanupPrint?.();
      if (modal.open) modal.close();
      closeShared(false);
      sharedDialog.remove();
      root.replaceChildren();
    }

    return { render, run, dispose };
  }

  Loom.paper = { mount };
})();
