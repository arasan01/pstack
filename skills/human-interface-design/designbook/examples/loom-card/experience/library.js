(() => {
  'use strict';

  const Loom = globalThis.Loom ||= {};
  const sources = [
    { key: 'diamond-repeat', name: 'DIAMOND REPEAT', closed: true,
      points: [[-19, 0], [0, 12], [19, 0], [13, -5], [8, -5], [0, -12], [-8, -5], [-13, -5]] },
    { key: 'selvedge-chevron', name: 'SELVEDGE CHEVRON', closed: false,
      points: [[0, 8], [8, 0], [16, 8], [24, 0], [32, 8]] },
    { key: 'registration-notch', name: 'REGISTRATION NOTCH', closed: true,
      points: [[-12, -7], [12, -7], [12, 7], [4, 7], [0, 2], [-4, 7], [-12, 7]] },
  ];
  const folded = name => name.trim().toUpperCase();
  const size = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
  const prefix = source => `palette-${source.key}`;
  const fromSource = (block, source) => {
    const stem = `${prefix(source)}-`;
    return block.id.startsWith(stem) && /^\d+$/.test(block.id.slice(stem.length));
  };
  const samePath = (a, b) => a.closed === b.closed && a.points.length === b.points.length &&
    a.points.every(([x, y], i) => b.points[i][0] === x && b.points[i][1] === y);

  function extent({ points }) {
    let [[left, bottom]] = points;
    let right = left;
    let top = bottom;
    for (const [x, y] of points) {
      left = Math.min(left, x);
      bottom = Math.min(bottom, y);
      right = Math.max(right, x);
      top = Math.max(top, y);
    }
    return { left, bottom, right, top };
  }

  function dimensions(bounds) {
    const { left, bottom, right, top } = bounds;
    return `${size.format(right - left)} × ${size.format(top - bottom)} mm`;
  }

  function preview(source, { left, bottom, right, top }) {
    // Every tile uses the same metric scale. The cross marks the INSERT origin, not the bounds center.
    const cx = 36 - (left + right) / 2;
    const cy = 23 + (bottom + top) / 2;
    const path = source.points.map(([x, y], i) => `${i ? 'L' : 'M'}${cx + x} ${cy - y}`).join('');
    return `<svg class="loom-library-preview" viewBox="0 0 72 46" width="72" height="46" aria-hidden="true">
      <path d="${path}${source.closed ? 'Z' : ''}" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/>
      <path class="loom-library-origin" d="M${cx - 3} ${cy}h6M${cx} ${cy - 3}v6" fill="none" stroke="currentColor" opacity=".48"/>
    </svg>`;
  }

  function definition(blocks, source) {
    const imported = blocks.filter(block => fromSource(block, source));
    const sameName = blocks.filter(block => folded(block.name) === folded(source.name));
    const matches = [...imported, ...sameName.filter(block => !fromSource(block, source))];
    const exact = matches.find(block => samePath(block, source));
    return { block: exact ?? imported.at(-1), exact, conflicts: sameName };
  }

  function availableCopyName(blocks, source) {
    const names = new Set(blocks.map(block => folded(block.name)));
    const base = `${source.name} - LIBRARY`;
    let name = base;
    for (let serial = 2; names.has(name); serial++) name = `${base} ${serial}`;
    return name;
  }

  const labels = { import: 'Import Definition', place: 'Insert…', edit: 'Edit Definition',
    keep: 'Insert Drawing Definition…', copy: 'Import Source Copy…', confirm: 'Import Copy', cancel: 'Cancel',
    'cancel-placement': 'Cancel Placement' };
  const libraryButton = key => `<button type="button" data-library-action="${key}" data-focus-key="library-${key}" hidden>${labels[key]}</button>`;

  function mount(root, { store, command, focus }) {
    const owner = root.ownerDocument;
    root.classList.add('loom-library');
    root.setAttribute('aria-label', 'Tool Palettes');
    root.innerHTML = `<div class="loom-library-header">
        <h2>Tool Palettes</h2>
        <button type="button" data-library-action="close" data-focus-key="library-close" aria-label="Close Tool Palettes" title="Close Tool Palettes">×</button>
      </div>
      <div class="loom-library-source">Textile Drafting <small>Local blocks · mm</small></div>
      <ul class="loom-library-items" aria-label="Textile Drafting blocks">${sources.map(source => {
        const bounds = extent(source);
        return `<li><button type="button" class="loom-library-item" aria-pressed="false" data-library-item="${source.key}" data-focus-key="library-item-${source.key}">
          ${preview(source, bounds)}<span><strong>${source.name}</strong><small>${dimensions(bounds)}</small></span>
        </button></li>`;
      }).join('')}</ul>
      <div class="loom-library-detail">
        <small>Cross = insertion origin (0,0)</small>
        <p class="loom-library-status" role="status"></p>
        <div class="loom-library-conflict" hidden>
          <label>Drawing definition <select data-focus-key="library-existing"></select></label>
        </div>
        <div class="loom-library-conflict" data-library-copy hidden>
          <span>Import as <strong></strong>?</span>
          <div class="loom-library-actions">${libraryButton('confirm')}${libraryButton('cancel')}</div>
        </div>
        <div class="loom-library-actions">${['import', 'place', 'edit', 'keep', 'copy', 'cancel-placement'].map(libraryButton).join('')}</div>
      </div>`;
    const itemButtons = [...root.querySelectorAll('[data-library-item]')];
    const actions = new Map([...root.querySelectorAll('[data-library-action]')].map(button => [button.dataset.libraryAction, button]));
    const status = root.querySelector('[role="status"]');
    const existing = root.querySelector('select');
    const copyBox = root.querySelector('[data-library-copy]');
    const proposedName = copyBox.querySelector('strong');
    const ui = new AbortController();
    let open = false;
    let source = sources[0];
    let copying = null;
    let shownDrawing;
    let shownBlocks;
    let shownSource;
    let known;
    let error = '';

    function drawing() {
      const state = store.snapshot();
      return state.drawings[state.activeId];
    }

    function render() {
      const doc = drawing();
      const visible = open && Boolean(doc);
      root.hidden = !visible;
      root.dataset.state = visible ? 'active' : 'closed';
      if (doc?.id !== shownDrawing || doc?.content.blocks !== shownBlocks || source !== shownSource) {
        copying = null;
        error = '';
        shownDrawing = doc?.id;
        shownBlocks = doc?.content.blocks;
        shownSource = source;
        known = shownBlocks ? definition(shownBlocks, source) : null;
        const conflicts = known && !known.block ? known.conflicts : [];
        existing.replaceChildren(...conflicts.map(block => {
          const option = owner.createElement('option');
          option.value = block.id;
          option.textContent = `${block.name} · ${dimensions(extent(block))}${conflicts.length > 1 ? ` · ${block.id}` : ''}`;
          return option;
        }));
        existing.parentElement.parentElement.hidden = !conflicts.length;
        for (const button of itemButtons) button.setAttribute('aria-pressed', String(button.dataset.libraryItem === source.key));
      }
      if (!visible) return;

      const { block, exact, conflicts } = known;
      const conflict = !block && conflicts.length > 0;
      const { draft, pending, workspace } = doc.work;
      const model = workspace === 'model';
      const inserting = model && pending?.command === 'INSERT';
      const insertingBlock = inserting && doc.content.blocks.find(block => block.id === pending.blockId);
      const busy = Boolean(pending || draft.array || draft.pan);
      const layer = doc.content.layers.find(layer => layer.id === doc.work.currentLayerId) ?? doc.content.layers[0];
      const blocked = !model || busy;
      const cannotPlace = blocked || !layer.visible || layer.locked;
      copyBox.hidden = !copying;
      if (copying) proposedName.textContent = copying.name;

      function show(key, visible, disabled = false) {
        const button = actions.get(key);
        button.hidden = !visible;
        button.disabled = disabled;
      }
      show('import', !block && !conflict, blocked);
      show('place', Boolean(block), cannotPlace || Boolean(copying));
      show('edit', Boolean(block), blocked || Boolean(copying));
      show('keep', conflict, cannotPlace || Boolean(copying));
      show('copy', (conflict || Boolean(block && !exact)) && !copying, blocked);
      show('confirm', Boolean(copying), blocked);
      show('cancel', Boolean(copying));
      show('cancel-placement', Boolean(inserting));

      const message = error || (inserting ? `Placing ${insertingBlock?.name ?? 'block'} · pick a point or enter x,y in the command line.` :
        !model ? `Switch to Model to import or place blocks in ${doc.name}.` :
        busy ? 'Finish or cancel the current command before using the library.' :
        conflict ? 'A drawing definition has this name but a different path. Use it or import the library source under a new name.' :
        block ? `${block.name} · ${dimensions(extent(block))}${exact ? ' · In this drawing' : ' · Edited in this drawing'}` +
          (cannotPlace ? ' · Choose a visible, unlocked layer to insert.' : '') :
        `Not in ${doc.name}. Import to make an editable definition.`);
      if (status.textContent !== message) status.textContent = message;
    }

    function importDefinition(doc, name) {
      const block = { id: store.nextId(prefix(source)), name, points: source.points, closed: source.closed };
      const result = store.commit(doc.id, `Import block ${name}`, content => { content.blocks.push(block); });
      if (!result.ok) {
        error = result.error;
        render();
        return;
      }
      render();
      focus(actions.get('place').disabled ? 'library-edit' : 'library-place');
    }

    function close() {
      open = false;
      copying = null;
      error = '';
      render();
      focus('ribbon-toolpalettes');
    }

    function run(name, args = []) {
      if (!['TOOLPALETTES', 'TOOLPALETTE'].includes(name.trim().replace(/^[_.]+/, '').toUpperCase())) return false;
      const option = args.join(' ').trim().toUpperCase();
      if (option === 'CLOSE' || (!option && open)) close();
      else {
        open = true;
        render();
        focus(`library-item-${source.key}`);
      }
      return true;
    }

    root.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!open || root.hidden || !button || button.hidden || button.disabled) return;
      const doc = drawing();
      if (!doc || doc.id !== shownDrawing || doc.content.blocks !== shownBlocks) { render(); return; }
      const key = button.dataset.libraryItem;
      if (key) {
        source = sources.find(entry => entry.key === key);
        render();
        return;
      }
      error = '';
      switch (button.dataset.libraryAction) {
        case 'close': command('TOOLPALETTES', ['CLOSE']); break;
        case 'import': importDefinition(doc, source.name); break;
        case 'place': command('INSERT', [], known.block.id); break;
        case 'edit': command('BEDIT', [], known.block.id); break;
        case 'keep': command('INSERT', [], existing.value); break;
        case 'copy':
          copying = { name: availableCopyName(doc.content.blocks, source) };
          render();
          focus('library-confirm');
          break;
        case 'confirm':
          if (copying) importDefinition(doc, copying.name);
          break;
        case 'cancel':
          copying = null;
          render();
          focus('library-copy');
          break;
        case 'cancel-placement':
          command('CANCEL', []);
          focus(`library-item-${source.key}`);
          break;
      }
    }, { signal: ui.signal });

    root.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const at = itemButtons.indexOf(event.target);
      const direction = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
      if (at !== -1 && (direction || event.key === 'Home' || event.key === 'End')) {
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? itemButtons.length - 1 : at + direction;
        event.preventDefault();
        itemButtons[Math.max(0, Math.min(itemButtons.length - 1, next))].focus();
      } else if (event.key === 'Escape') {
        const action = copying ? 'cancel' : actions.get('cancel-placement').hidden ? 'close' : 'cancel-placement';
        event.preventDefault();
        actions.get(action).click();
      }
    }, { signal: ui.signal });

    render();
    return {
      render, run,
      dispose() {
        ui.abort();
        root.replaceChildren();
        open = false;
        root.hidden = true;
        root.dataset.state = 'closed';
      },
    };
  }

  Loom.library = Object.freeze({ mount });
})();
