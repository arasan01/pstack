'use strict';

const TileOptimize = (() => {
  const categories = [['whole', 'Whole'], ['cut', 'Cut'], ['critical', 'Critical']];
  const defaultOrigin = [0, 0];
  const zoomLevels = [1, 1.45, 2.1];
  const cutTotal = ({ cut, critical }) => cut + critical;
  const tileTotal = counts => counts.whole + cutTotal(counts);
  const round = n => Math.round(n * 1000) / 1000;
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const coords = ([x, y]) => `X ${round(x)}, Y ${round(y)} cm`;
  const svgPoints = points => points.map(point => point.join(',')).join(' ');
  const phase = (n, pitch) => round(n % pitch) % pitch;
  const phaseKey = ([x, y], pitch) => `${phase(x, pitch)},${phase(y, pitch)}`;
  const countsKey = ({ whole, cut, critical }) => `${whole},${cut},${critical}`;
  const byCritical = (a, b) => a.counts.critical - b.counts.critical || cutTotal(a.counts) - cutTotal(b.counts) || b.counts.whole - a.counts.whole;
  const byCut = (a, b) => cutTotal(a.counts) - cutTotal(b.counts) || byCritical(a, b);
  let ctx, launcher, dialog, ui, comparison, selected, zoom;

  // A translation by a full pitch moves the marker without changing the grid.
  function placeMarker([x, y], pitch, points, project, { width, depth }) {
    let best = [x, y], clearance = -1;
    for (let row = 0; y + row * pitch <= depth; row++) {
      const z = y + row * pitch;
      for (let col = 0; x + col * pitch <= width; col++) {
        const u = x + col * pitch, point = [u, z];
        if (!Floor.inside(point, project)) continue;
        let distance = Math.min(u + 30, z + 30, width - u + 30, depth - z + 30);
        for (const { origin } of points) distance = Math.min(distance, Math.hypot(origin[0] - u, origin[1] - z));
        if (distance > clearance) { best = point; clearance = distance; }
      }
    }
    return best;
  }

  function compare(project, room) {
    const { origin, pitch } = project;
    const evaluate = point => ({ origin: point, counts: TileRegions.model({ ...project, origin: point }, 'Floor 1').counts });
    const atDefault = same(origin, defaultOrigin);
    const points = [{ ...evaluate(origin), saved: true, default: atDefault }];
    if (!atDefault) points.push({ ...evaluate(defaultOrigin), default: true });
    const explored = new Set(points.map(point => phaseKey(point.origin, pitch)));
    const samples = (outer, inner) => new Set([0, .2, .4, .6, .8].map(n => phase(pitch * n, pitch)).concat(phase(outer, pitch), phase(inner, pitch)));
    const candidates = [];
    for (const x of samples(room.width, room.returnX)) {
      for (const y of samples(room.depth, room.returnZ)) {
        const point = [x, y], key = phaseKey(point, pitch);
        if (explored.has(key) || !Floor.inside(point, project)) continue;
        explored.add(key);
        candidates.push(evaluate(point));
      }
    }
    const profiles = new Set(points.map(point => countsKey(point.counts)));
    // Show both useful orderings without filling the plan with near-identical profiles.
    candidates.sort(byCritical);
    const orderings = [candidates, [...candidates].sort(byCut), candidates, candidates, candidates];
    for (const ordered of orderings) {
      const next = ordered.find(point => !profiles.has(countsKey(point.counts)));
      if (!next) break;
      const marker = placeMarker(next.origin, pitch, points, project, room);
      const moved = same(marker, next.origin) ? next : evaluate(marker);
      const profile = countsKey(next.counts);
      profiles.add(profile);
      points.push(countsKey(moved.counts) === profile ? moved : next);
    }
    return { points };
  }

  const styles = `
    #optimize-dialog { color: #262626; background: #f4f4f3; border: 1px solid #8b8f86; padding: 0; width: min(1120px, calc(100vw - 28px)); height: min(720px, calc(100dvh - 28px)); max-width: none; max-height: none; box-shadow: 0 10px 38px #191d1a44; }
    #optimize-dialog::backdrop { background: #25282555 }
    #optimize-dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto }
    #optimize-dialog :is(header, footer) { display: flex; align-items: center; gap: 8px; margin: 0; padding: 5px 9px }
    #optimize-dialog header { border-bottom: 1px solid #c8d1c3; background: #eaf2e4 }
    #optimize-dialog h2 { margin: 0; font-weight: 600 }
    #optimize-dialog header span { margin-left: auto; color: #525950; font-size: 12px }
    #optimize-dialog button { min-height: 30px; border-color: #bfbfba; background: #f5f5f4 }
    #optimize-dialog button:not(:disabled):hover { background: #eef4e9; border-color: #8fa18a }
    #optimize-dialog .optimize-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(276px, 31%); min-height: 0 }
    #optimize-dialog .optimize-preview { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; min-height: 0; min-width: 0; background: white }
    #optimize-dialog .optimize-scroll { overflow: auto; min-height: 0; min-width: 0 }
    #optimize-dialog .optimize-plan { width: 100%; height: 100%; font-variant-numeric: tabular-nums }
    #optimize-dialog .optimize-zoom { position: absolute; top: 7px; right: 8px; display: grid; gap: 2px }
    #optimize-dialog .optimize-zoom button { min-width: 32px; padding: 1px 4px }
    #optimize-dialog .optimize-legend { display: flex; flex-wrap: wrap; gap: 3px 12px; margin: 0; padding: 6px 9px; border-top: 1px solid #dededb; font-size: 12px }
    #optimize-dialog .optimize-legend span { display: inline-flex; align-items: center; gap: 5px }
    #optimize-dialog .optimize-swatch { inline-size: 11px; block-size: 11px; border: 1px solid #555; background: var(--tone) }
    #optimize-dialog [data-cut=whole] { --tone: var(--whole, #8ebd80) }
    #optimize-dialog [data-cut=cut] { --tone: var(--cut, #e7cc76) }
    #optimize-dialog [data-cut=critical] { --tone: var(--critical, #e17872) }
    #optimize-dialog .optimize-piece { fill: var(--tone); stroke: #777358; stroke-width: .65; vector-effect: non-scaling-stroke }
    #optimize-dialog .optimize-outline { fill: none; stroke: #5d6259; stroke-width: 1.4; vector-effect: non-scaling-stroke; pointer-events: none }
    #optimize-dialog .optimize-door { fill: none; stroke: #596154; stroke-width: 1; stroke-dasharray: 3 2; vector-effect: non-scaling-stroke }
    #optimize-dialog .optimize-point { cursor: pointer }
    #optimize-dialog .optimize-point .optimize-dot { fill: #2b689e; stroke: white; stroke-width: 1.3 }
    #optimize-dialog .optimize-point[data-saved] .optimize-dot { fill: white; stroke: #2b689e; stroke-width: 2 }
    #optimize-dialog .optimize-point[data-selected] .optimize-dot { stroke: #803d08; stroke-width: 2.1 }
    #optimize-dialog .optimize-point:hover .optimize-dot { stroke: #173d63; stroke-width: 2.4 }
    #optimize-dialog .optimize-point text { font: 700 11px 'Segoe UI', Tahoma, sans-serif; fill: #26352d; stroke: white; stroke-width: 2.8; paint-order: stroke; pointer-events: none }
    #optimize-dialog .optimize-controls { overflow: auto; border-left: 1px solid #d6d6d2; background: #f8f8f7; min-height: 0; min-width: 0 }
    #optimize-dialog .optimize-controls section { padding: 9px 12px; border-bottom: 1px solid #d9d9d6 }
    #optimize-dialog h3 { margin: 0 0 5px }
    #optimize-dialog p { margin: 3px 0 }
    #optimize-dialog .optimize-step { display: grid; grid-template-columns: 34px minmax(0, 1fr) 34px; gap: 2px; align-items: center; margin: 6px 0 }
    #optimize-dialog .optimize-step output { text-align: center; font-variant-numeric: tabular-nums }
    #optimize-dialog .optimize-table th, #optimize-dialog .optimize-table td { padding: 2px 4px; text-align: right; white-space: nowrap }
    #optimize-dialog .optimize-table :first-child { text-align: left }
    #optimize-dialog .optimize-table button { width: 100%; text-align: left; padding-inline: 4px; min-height: 29px; white-space: normal }
    #optimize-dialog .optimize-table tr[data-selected] { background: #e4efdf }
    #optimize-dialog .optimize-table button[aria-pressed=true] { background: #e4efdf; border-color: #94a78c; font-weight: 600 }
    #optimize-dialog .optimize-chart { display: grid; grid-template-columns: max-content minmax(0, 1fr) max-content; align-items: center; gap: 2px 7px; margin: 7px 0; font-size: 12px; font-variant-numeric: tabular-nums }
    #optimize-dialog .optimize-chart span:last-child { text-align: right }
    #optimize-dialog .optimize-track { margin: 0; height: 15px; background: repeating-linear-gradient(90deg,#dededb 0 1px,white 1px 10%); border: 1px solid #d1d1ce }
    #optimize-dialog .optimize-track span { display: block; height: 100%; background: var(--tone) }
    #optimize-dialog footer { justify-content: flex-end; flex-wrap: wrap; border-top: 1px solid #cececa; background: #f4f4f3 }
    #optimize-dialog footer p { flex: 1 1 240px; margin: 0; color: #5c3928 }
    #optimize-dialog footer button { min-width: 67px }
    #optimize-dialog #optimize-apply:not(:disabled) { border-color: #859883; background: #e7f1e2 }
    @media (max-width: 655px) {
      #optimize-dialog .optimize-body { grid-template-columns: 1fr; grid-template-rows: minmax(165px, 44%) auto; overflow: auto }
      #optimize-dialog .optimize-controls { overflow: visible; border-left: 0; border-top: 1px solid #d6d6d2 }
    }
  `;

  function name(point, index) {
    return `${index + 1}${point.saved ? ' · Current' : ''}${point.default ? ' · Default' : ''}`;
  }

  function renderRows() {
    ui.rows.innerHTML = comparison.points.map((point, index) => `<tr>
      <th scope="row"><button type="button" data-point="${index}" aria-pressed="false" title="${coords(point.origin)}">${name(point, index)}</button></th>
      <td>${point.counts.whole}</td><td>${point.counts.cut}</td><td>${point.counts.critical}</td><td>${cutTotal(point.counts)}</td>
    </tr>`).join('');
  }

  function renderPlan(project, point) {
    const room = Floor.room(project);
    const { tiles } = TileRegions.model({ ...project, origin: point.origin }, 'Floor 1');
    const outline = svgPoints(room.outline);
    const apertures = Floor.openings(project).map(open => {
      const wall = Floor.wallByName(open.wall, project);
      const at = u => { const [x, , z] = Floor.wallPoint(wall, [u, 0]); return `${x} ${z}`; };
      const path = `M${at(open.start)} L${at(open.end)}`;
      return open.kind === 'door'
        ? `<path class="optimize-door" d="${path} A${open.width} ${open.width} 0 0 1 ${open.leafEnd.join(' ')} L${at(open.start)}"/>`
        : `<path class="optimize-door" d="${path}" stroke-width="4"/>`;
    });
    ui.plan.setAttribute('viewBox', `-25 -25 ${room.width + 54} ${room.depth + 50}`);
    const marks = comparison.points.map((item, i) => ({ item, i }));
    // Draw the chosen marker last so nearby points cannot cover its ring.
    marks.push(...marks.splice(selected, 1));
    ui.plan.innerHTML = `<polygon points="${outline}" fill="#f5f4ef"/>
      ${tiles.map(tile => `<polygon class="optimize-piece" data-cut="${tile.cut}" points="${svgPoints(tile.polygon)}"/>`).join('')}
      <polygon class="optimize-outline" points="${outline}"/>
      ${apertures.join('')}
      ${marks.map(({ item, i }) => `<g class="optimize-point" data-point="${i}" ${item.saved ? 'data-saved' : ''} ${i === selected ? 'data-selected' : ''} transform="translate(${item.origin.join(' ')})">
        <title>${name(item, i)} — ${coords(item.origin)}</title><circle r="11" fill="transparent"/><circle class="optimize-dot" r="${i === selected ? 5.5 : 4.3}"/><text x="7" y="4">${i + 1}</text>
      </g>`).join('')}`;
    ui.plan.setAttribute('aria-label', `Floor 1 tile preview, point ${name(point, selected)}. ${point.counts.whole} whole, ${point.counts.cut} cut, ${point.counts.critical} critical.`);
  }

  function render() {
    if (!dialog?.open) return;
    const project = ctx.project();
    if (comparison?.project !== project) {
      const room = Floor.room(project);
      const apertures = Floor.openings(project);
      const key = JSON.stringify([project.origin, project.pitch, project.room,
        project.regions?.map(({ x, z, width, depth }) => [x, z, width, depth])]);
      if (comparison?.key !== key) {
        comparison = { ...compare(project, room), key };
        selected = 0;
        renderRows();
      }
      const openingsKey = JSON.stringify(apertures);
      if (comparison.openingsKey !== openingsKey) comparison.shown = undefined;
      comparison.openingsKey = openingsKey;
      comparison.project = project;
    }
    const point = comparison.points[selected];
    const draft = ctx.hasDraft();
    ui.apply.disabled = draft || point.saved;
    ui.warning.hidden = !draft;
    if (draft) ui.apply.setAttribute('aria-describedby', ui.warning.id);
    else ui.apply.removeAttribute('aria-describedby');
    if (comparison.shown === selected) return;
    comparison.shown = selected;
    for (const button of ui.rows.querySelectorAll('button')) {
      const active = Number(button.dataset.point) === selected;
      button.setAttribute('aria-pressed', String(active));
      button.closest('tr').toggleAttribute('data-selected', active);
    }
    ui.previous.disabled = selected === 0;
    ui.next.disabled = selected === comparison.points.length - 1;
    ui.selection.textContent = `${name(point, selected)} · ${coords(point.origin)}`;
    const total = tileTotal(point.counts);
    ui.chart.innerHTML = categories.map(([type, label]) => {
      const count = point.counts[type], percent = total ? 100 * count / total : 0;
      return `<span>${label}</span><div class="optimize-track" aria-hidden="true"><span data-cut="${type}" style="width:${percent}%"></span></div><span>${count} · ${percent.toFixed(1)}%</span>`;
    }).join('');
    ui.total.textContent = `${total} tiles · ${cutTotal(point.counts)} cut including critical`;
    renderPlan(project, point);
  }

  function setZoom(level) {
    const frame = ui.plan.parentElement;
    const x = frame.scrollWidth ? (frame.scrollLeft + frame.clientWidth / 2) / frame.scrollWidth : .5;
    const y = frame.scrollHeight ? (frame.scrollTop + frame.clientHeight / 2) / frame.scrollHeight : .5;
    zoom = level;
    ui.plan.style.width = ui.plan.style.height = `${zoomLevels[zoom] * 100}%`;
    frame.scrollLeft = x * frame.scrollWidth - frame.clientWidth / 2;
    frame.scrollTop = y * frame.scrollHeight - frame.clientHeight / 2;
    ui.zoomOut.disabled = zoom === 0;
    ui.zoomIn.disabled = zoom === zoomLevels.length - 1;
    ui.zoomFit.disabled = zoom === 0;
  }

  function select(index) {
    if (index === selected) return;
    selected = index;
    const focus = document.activeElement;
    render();
    if (focus === ui.previous && focus.disabled) ui.next.focus();
    if (focus === ui.next && focus.disabled) ui.previous.focus();
  }

  function close() {
    dialog.close();
    comparison = null;
    launcher.focus();
  }

  function mount(context) {
    const host = document.querySelector('#tile-optimize');
    launcher = document.querySelector('#optimize-open');
    if (!host || !launcher) return;
    ctx = context;
    host.innerHTML = `<style>${styles}</style>
      <dialog id="optimize-dialog" aria-labelledby="optimize-title">
        <header><h2 id="optimize-title">Optimize Tiling · Starting Points</h2><span>Floor 1</span><button type="button" data-ref="close" aria-label="Close Optimize Tiling">×</button></header>
        <div class="optimize-body">
          <div class="optimize-preview">
            <div class="optimize-scroll" tabindex="0" role="region" aria-label="Floor plan preview"><svg class="optimize-plan" data-ref="plan" role="img"></svg></div>
            <div class="optimize-zoom" role="group" aria-label="Plan zoom">
              <button type="button" data-ref="zoomIn" aria-label="Zoom in" title="Zoom in">+</button>
              <button type="button" data-ref="zoomOut" aria-label="Zoom out" title="Zoom out">−</button>
              <button type="button" data-ref="zoomFit" aria-label="Fit plan" title="Fit plan">Fit</button>
            </div>
            <div class="optimize-legend" aria-label="Tile preview key">
              ${categories.map(([type, label]) => `<span><i class="optimize-swatch" data-cut="${type}" aria-hidden="true"></i>${label}${type === 'critical' ? ` &lt; ${Floor.minimum} cm` : ''}</span>`).join('')}
              <span>○ Current point</span>
            </div>
          </div>
          <aside class="optimize-controls" aria-label="Starting point comparison">
            <section aria-labelledby="optimize-points-heading">
              <h3 id="optimize-points-heading">Starting Point</h3>
              <div class="optimize-step">
                <button type="button" data-ref="previous" aria-label="Previous starting point">‹</button>
                <output data-ref="selection"></output>
                <button type="button" data-ref="next" aria-label="Next starting point">›</button>
              </div>
              <table class="optimize-table" aria-label="Compare floor tile counts by starting point">
                <thead><tr><th scope="col">Point</th><th scope="col">Whole</th><th scope="col">Cut</th><th scope="col">Critical</th><th scope="col" title="Cut including critical">All cuts</th></tr></thead>
                <tbody data-ref="rows"></tbody>
              </table>
            </section>
            <section aria-labelledby="optimize-details-heading">
              <h3 id="optimize-details-heading">Optimization Details · Floor Tiles</h3>
              <div class="optimize-chart" data-ref="chart" role="group" aria-label="Share of all tiles"></div>
              <p data-ref="total"></p>
              <p class="minor">Compare grid offsets for exposed Floor 1 at its current tile size. Overlaid regions, walls and offcut reuse are not optimized.</p>
            </section>
          </aside>
        </div>
        <footer>
          <p id="optimize-draft" data-ref="warning" role="status" hidden>Cancel this comparison and finish or discard the open edit first. For a starting point, return to its surface in Tile › Region and choose OK or Cancel.</p>
          <button type="button" data-ref="cancel">Cancel</button>
          <button type="button" data-ref="apply" id="optimize-apply">Apply</button>
        </footer>
      </dialog>`;
    dialog = host.querySelector('dialog');
    ui = Object.fromEntries(Array.from(dialog.querySelectorAll('[data-ref]'), node => [node.dataset.ref, node]));
    launcher.setAttribute('aria-haspopup', 'dialog');
    launcher.setAttribute('aria-controls', dialog.id);
    launcher.addEventListener('click', () => {
      dialog.showModal();
      render();
      setZoom(0);
      ui.rows.querySelector('button').focus();
    });
    ui.close.addEventListener('click', close);
    ui.cancel.addEventListener('click', close);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    ui.previous.addEventListener('click', () => select(selected - 1));
    ui.next.addEventListener('click', () => select(selected + 1));
    dialog.addEventListener('click', event => {
      const button = event.target.closest('[data-point]');
      if (button) select(Number(button.dataset.point));
    });
    ui.zoomIn.addEventListener('click', () => {
      setZoom(zoom + 1);
      if (ui.zoomIn.disabled) ui.zoomOut.focus();
    });
    ui.zoomOut.addEventListener('click', () => {
      setZoom(zoom - 1);
      if (ui.zoomOut.disabled) ui.zoomIn.focus();
    });
    ui.zoomFit.addEventListener('click', () => { setZoom(0); ui.zoomIn.focus(); });
    ui.apply.addEventListener('click', () => {
      if (ctx.hasDraft()) { render(); ui.cancel.focus(); return; }
      const point = comparison.points[selected];
      if (point.saved) return;
      close();
      ctx.commit('Optimize Floor 1 starting point', project => { project.origin = [...point.origin]; });
      ctx.announce(`Floor 1 starting point applied: ${coords(point.origin)}.`);
    });
  }

  return { mount, render };
})();
