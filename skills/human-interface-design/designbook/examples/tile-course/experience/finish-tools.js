'use strict';

const TileFinishTools = (() => {
  const floorId = 'Floor 1';
  const boards = {
    Wall: [
      { board: 'Chalk field', name: 'Chalk stone', color: '#d8d0bd', pitch: 30, grout: '#bdb9ad' },
      { board: 'Sage field', name: 'Sage ceramic', color: '#829790', pitch: 20, grout: '#716e60' },
      { board: 'Slate field', name: 'Slate blue', color: '#617385', pitch: 45, grout: '#3b3d3a' }
    ],
    Floor: [
      { board: 'Limestone grid', name: 'Warm limestone', color: '#b7aa97', pitch: 60, grout: '#716e60' },
      { board: 'Chalk grid', name: 'Chalk stone', color: '#d8d0bd', pitch: 80, grout: '#bdb9ad' },
      { board: 'Slate grid', name: 'Slate blue', color: '#617385', pitch: 45, grout: '#3b3d3a' }
    ]
  };
  const groutNames = { '#716e60': 'Warm grey', '#bdb9ad': 'Sand', '#3b3d3a': 'Graphite' };
  const baseBorder = { name: 'Slate skirting', color: '#485763', height: 10, pitch: 30 };
  const edgeProfile = { name: 'Brushed nickel', color: '#d9bf8d' };
  const profileWidth = 2.4;
  const format = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
  const cm = n => `${format.format(n)} cm`;
  const svgNS = 'http://www.w3.org/2000/svg';
  let ctx, panels;

  function svgPart(svg, name, attributes) {
    const node = document.createElementNS(svgNS, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    svg.append(node);
    return node;
  }

  function prepareDrawing(svg, width, height, label) {
    svg.replaceChildren();
    svg.setAttribute('viewBox', `-1 -1 ${width + 2} ${height + 2}`);
    svg.setAttribute('aria-label', label);
  }

  function activeWall() {
    return Floor.wallByName(ctx.surface(), ctx.project());
  }

  function boardPicker(root, kind, list, onBrowse, onApply) {
    const isFloor = kind === 'Floor';
    root.innerHTML = `<h3>${kind} board</h3>
      <label>Local board <select aria-label="${kind} board"></select></label>
      <svg class="tile-finish-preview" width="100%" height="94" role="img"></svg>
      <dl class="property-table"><dt>Preview</dt><dd data-field="surface"></dd><dt>Material</dt><dd data-field="material"></dd>
        <dt>Format</dt><dd data-field="format"></dd><dt>Grout</dt><dd data-field="grout"></dd><dt>Tile pieces</dt><dd data-field="pieces"></dd></dl>
      <div class="form-actions"><button type="button">Apply ${kind.toLowerCase()} board</button></div>`;
    const select = root.querySelector('select');
    const button = root.querySelector('button');
    const svg = root.querySelector('svg');
    const fields = Object.fromEntries(Array.from(root.querySelectorAll('[data-field]'), node => [node.dataset.field, node]));
    select.replaceChildren(...list.map((board, index) => new Option(board.board, index)));
    const pick = () => list[Number(select.value)];
    let previousProject, previousName, previousBoard;
    select.addEventListener('change', onBrowse);
    button.addEventListener('click', onApply);
    return {
      pick,
      reset() {
        select.selectedIndex = 0;
        previousProject = undefined;
      },
      render(project, locked, changed) {
        const room = Floor.room(project);
        const name = isFloor ? floorId : (activeWall() ?? room.walls[0]).name;
        const board = pick();
        button.disabled = locked || !changed;
        if (project === previousProject && name === previousName && board === previousBoard) return;
        previousProject = project;
        previousName = name;
        previousBoard = board;
        const wall = isFloor ? null : Floor.wallByName(name, project);
        const width = isFloor ? room.width : wall.length;
        const height = isFloor ? room.depth : Floor.roomHeight(project);
        const model = isFloor ? TileRegions.model({ ...project, pitch: board.pitch }, floorId)
          : Floor.wallPattern(name, project.wallOrigins?.[name] ?? [0, 0], board.pitch, project);
        prepareDrawing(svg, width, height, `${board.board} on ${name}`);
        for (const { polygon } of model.tiles) {
          const points = polygon.map(([x, y]) => `${x},${isFloor ? y : height - y}`).join(' ');
          svgPart(svg, 'polygon', { points, fill: board.color, stroke: board.grout, 'stroke-width': 0.75, 'vector-effect': 'non-scaling-stroke' });
        }
        const { whole, cut, critical } = model.counts;
        fields.surface.textContent = `${name} · ${cm(width)} × ${cm(height)}`;
        fields.material.textContent = board.name;
        fields.format.textContent = `${board.pitch} × ${cm(board.pitch)}`;
        fields.grout.textContent = groutNames[board.grout];
        fields.pieces.textContent = `${whole} whole · ${cut + critical} cut`;
      }
    };
  }

  function mountFast(root) {
    root.innerHTML = `<div class="properties"><h2>Fast tiling</h2><p class="minor">Wall boards cover all six walls. Floor boards cover exposed Floor 1; custom regions keep their finish. Browsing does not edit the project.</p></div>
      <section class="properties placement-fields" data-board="Wall"></section>
      <section class="properties placement-fields" data-board="Floor"></section>
      <form class="properties"><p class="minor" data-grout></p><div class="form-actions"><button type="submit">Apply selected boards</button></div></form>`;
    const jointNote = root.querySelector('[data-grout]');
    const form = root.querySelector('form');
    const applyBoth = form.querySelector('button');
    const matchesWall = (project, board) => Floor.room(project).walls.every(({ name }) => {
      const finish = project.wallFinishes[name];
      return finish?.name === board.name && finish.color === board.color && finish.pitch === board.pitch;
    });
    const matchesFloor = (project, board) => project.floorColor === board.color && project.pitch === board.pitch;
    const browsed = () => paint(ctx.project(), ctx.hasDraft());
    const wall = boardPicker(root.querySelector('[data-board="Wall"]'), 'Wall', boards.Wall, browsed, () => apply(wall.pick(), null));
    const floor = boardPicker(root.querySelector('[data-board="Floor"]'), 'Floor', boards.Floor, browsed, () => apply(null, floor.pick()));

    function apply(wallBoard, floorBoard) {
      if (ctx.hasDraft()) return;
      const project = ctx.project();
      const grout = (floorBoard ?? wallBoard).grout;
      const changeWalls = wallBoard && !matchesWall(project, wallBoard);
      const changeFloor = floorBoard && !matchesFloor(project, floorBoard);
      if (!changeWalls && !changeFloor && grout === project.grout) return;
      const label = wallBoard && floorBoard ? 'Apply selected boards' : `Apply ${wallBoard ? wallBoard.board : floorBoard.board}`;
      ctx.commit(label, draft => {
        if (changeWalls) for (const { name } of Floor.room(draft).walls) {
          draft.wallFinishes[name] = { name: wallBoard.name, color: wallBoard.color, pitch: wallBoard.pitch };
        }
        if (changeFloor) {
          draft.floorColor = floorBoard.color;
          draft.pitch = floorBoard.pitch;
        }
        draft.grout = grout;
      });
      ctx.announce(`${wallBoard && floorBoard ? 'Wall and floor boards' : (wallBoard ?? floorBoard).board} applied · Project grout: ${groutNames[grout]}`);
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      apply(wall.pick(), floor.pick());
    });

    function paint(project, locked) {
      const wallBoard = wall.pick();
      const floorBoard = floor.pick();
      const wallChanged = !matchesWall(project, wallBoard);
      const floorChanged = !matchesFloor(project, floorBoard);
      wall.render(project, locked, wallChanged || project.grout !== wallBoard.grout);
      floor.render(project, locked, floorChanged || project.grout !== floorBoard.grout);
      applyBoth.disabled = locked || (!wallChanged && !floorChanged && project.grout === floorBoard.grout);
      jointNote.textContent = locked ? 'Apply or cancel the open edit first.' : `Current grout: ${groutNames[project.grout] ?? project.grout}. All surfaces share one grout. Apply selected boards uses ${groutNames[floorBoard.grout]} from the floor board.`;
    }
    return { paint, reset() { wall.reset(); floor.reset(); } };
  }

  function drawDetail(svg, wall, project, border, runs, edge, label) {
    const height = Floor.roomHeight(project);
    prepareDrawing(svg, wall.length, height, `${label} on ${wall.name}`);
    let wallOutline = `M0 0H${wall.length}V${height}H0Z`;
    for (const { start, end, bottom, height: span } of Floor.openings(project, wall.name)) {
      wallOutline += ` M${start} ${height - bottom - span}H${end}v${span}H${start}Z`;
    }
    svgPart(svg, 'path', {
      d: wallOutline, 'fill-rule': 'evenodd', fill: project.wallFinishes[wall.name]?.color ?? '#ece8e0',
      stroke: '#6f6a61', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke'
    });
    if (border) {
      const bandHeight = Math.min(height, border.height);
      for (const { start, end, pieces } of runs) for (let i = 0; i < pieces; i++) {
        const left = start + i * border.pitch;
        svgPart(svg, 'rect', {
          x: left, y: height - bandHeight, width: Math.min(end - left, border.pitch), height: bandHeight,
          fill: border.color, stroke: project.grout, 'stroke-width': 0.7, 'vector-effect': 'non-scaling-stroke'
        });
      }
    }
    if (edge) {
      const x = edge.side === 'start' ? 0 : wall.length - profileWidth;
      svgPart(svg, 'rect', { x, y: 0, width: profileWidth, height, fill: edge.color, stroke: '#4b4337', 'stroke-width': 0.7, 'vector-effect': 'non-scaling-stroke' });
    }
  }

  function mountDetail(root, isBorder) {
    const kind = isBorder ? 'border' : 'edge';
    const key = isBorder ? 'wallBorders' : 'wallEdges';
    const stock = isBorder ? baseBorder : edgeProfile;
    root.innerHTML = `<div class="properties placement-fields"><h2>${isBorder ? 'Borders' : 'Edges'}</h2>
      <label>Target wall <select aria-label="${isBorder ? 'Border' : 'Edge'} wall"><option value="">Choose a wall</option></select></label></div>
      <p class="minor properties" data-empty>Choose a wall to preview the ${kind}.</p>
      <form class="properties placement-fields" hidden>
        <h3>${stock.name}</h3>
        ${isBorder ? '' : '<label>Wall end <select aria-label="Wall end"><option value="start"></option><option value="end"></option></select></label>'}
        <svg class="tile-finish-preview" width="100%" height="110" role="img"></svg>
        <dl class="property-table"><dt>Placement</dt><dd data-location></dd><dt>Dimensions</dt><dd data-size></dd><dt>Pieces</dt><dd data-count></dd><dt>On wall</dt><dd data-current></dd></dl>
        <p class="minor" data-note></p>
        <div class="form-actions"><button type="button" data-remove>Remove ${kind}</button><button type="submit">Apply ${kind}</button></div>
      </form>`;
    const wallSelect = root.querySelector('select');
    for (const { name } of Floor.walls) wallSelect.add(new Option(name, name));
    const form = root.querySelector('form');
    const side = form.querySelector('select');
    wallSelect.options[0].disabled = true;
    const svg = form.querySelector('svg');
    const empty = root.querySelector('[data-empty]');
    const place = form.querySelector('[data-location]');
    const size = form.querySelector('[data-size]');
    const count = form.querySelector('[data-count]');
    const current = form.querySelector('[data-current]');
    const note = form.querySelector('[data-note]');
    const remove = form.querySelector('[data-remove]');
    const apply = form.querySelector('button[type="submit"]');
    let previousWall, previousSide, previewProject, previewWall, previewSide;
    const candidate = () => isBorder ? stock : { ...stock, side: side.value };
    const equal = (installed, next) => installed && Object.keys(next).every(field => installed[field] === next[field]);

    wallSelect.addEventListener('change', () => {
      if (!wallSelect.value) return;
      ctx.selectSurface(wallSelect.value);
      if (ctx.surface() === wallSelect.value && ctx.getView() === 'floor') ctx.setView('wall');
      paint(ctx.project(), ctx.hasDraft());
    });
    side?.addEventListener('change', () => paint(ctx.project(), ctx.hasDraft()));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const wall = activeWall();
      const next = candidate();
      if (!wall || ctx.hasDraft() || equal(ctx.project()[key]?.[wall.name], next)) return;
      ctx.commit(`Apply ${kind} to ${wall.name}`, draft => { (draft[key] ??= {})[wall.name] = { ...next }; });
      ctx.announce(`${next.name} applied to ${wall.name}`);
    });
    remove.addEventListener('click', () => {
      const wall = activeWall();
      if (!wall || ctx.hasDraft() || !ctx.project()[key]?.[wall.name]) return;
      ctx.commit(`Remove ${kind} from ${wall.name}`, draft => { delete draft[key][wall.name]; });
      ctx.announce(`${isBorder ? 'Border' : 'Edge profile'} removed from ${wall.name}`);
    });

    function paint(project, locked) {
      const wall = activeWall();
      const installed = wall && project[key]?.[wall.name];
      wallSelect.value = wall?.name ?? '';
      wallSelect.disabled = locked;
      form.hidden = !wall;
      empty.hidden = Boolean(wall);
      if (!wall) {
        previousWall = null;
        empty.textContent = locked ? 'Apply or cancel the open edit first.' : `Choose a wall to preview the ${kind}.`;
        return;
      }
      if (side) {
        if (wall.name !== previousWall || installed?.side !== previousSide) side.value = installed?.side ?? 'start';
        side.options[0].textContent = 'Start · 0 cm';
        side.options[1].textContent = `End · ${cm(wall.length)}`;
      }
      previousWall = wall.name;
      previousSide = installed?.side;
      const next = candidate();
      const matches = equal(installed, next);
      apply.disabled = locked || matches;
      remove.disabled = locked || !installed;
      current.textContent = installed ? `${installed.name}${isBorder ? '' : ` · ${installed.side}`}` : 'Not installed';
      note.textContent = locked ? 'Apply or cancel the open edit first.' : matches ? 'Installed on this wall.' : 'Preview only. Apply to place on the wall.';
      if (project === previewProject && wall.name === previewWall && next.side === previewSide) return;
      previewProject = project;
      previewWall = wall.name;
      previewSide = next.side;
      const border = isBorder ? next : project.wallBorders?.[wall.name];
      const borderProject = isBorder && !matches ? { ...project, wallBorders: { ...project.wallBorders, [wall.name]: next } } : project;
      const runs = Floor.borderRuns(wall.name, borderProject);
      if (isBorder) {
        const run = runs.reduce((length, { start, end }) => length + end - start, 0);
        const pieces = runs.reduce((total, run) => total + run.pieces, 0);
        place.textContent = Floor.openings(project, wall.name).some(opening => opening.bottom < stock.height) ? 'Wall base · stops at openings' : 'Wall base';
        size.textContent = `${cm(run)} run · ${cm(Math.min(Floor.roomHeight(project), stock.height))} high · ${cm(stock.pitch)} pitch`;
        count.textContent = `${pieces} skirting ${pieces === 1 ? 'piece' : 'pieces'}`;
      } else {
        place.textContent = `${next.side === 'start' ? 'Start' : 'End'} · ${cm(next.side === 'start' ? 0 : wall.length)}`;
        size.textContent = `${cm(Floor.roomHeight(project))} vertical run · ${cm(profileWidth)} wide`;
        count.textContent = '1 profile';
      }
      drawDetail(svg, wall, project, border, runs, isBorder ? project.wallEdges?.[wall.name] : next, stock.name);
    }
    return {
      paint,
      reset() {
        wallSelect.selectedIndex = 0;
        if (side) side.value = 'start';
        previousWall = previewProject = undefined;
      }
    };
  }

  function mount(context) {
    ctx = context;
    panels = [
      ['tile-fast', mountFast],
      ['tile-borders', root => mountDetail(root, true)],
      ['tile-edges', root => mountDetail(root, false)]
    ].map(([id, bind]) => {
      const root = document.getElementById(id);
      return { root, ...bind(root) };
    });
  }

  function render() {
    const panel = panels.find(({ root }) => !root.closest('[hidden]'));
    if (panel) panel.paint(ctx.project(), ctx.hasDraft());
  }

  function reset() {
    for (const panel of panels) panel.reset();
  }

  return { mount, render, reset };
})();
