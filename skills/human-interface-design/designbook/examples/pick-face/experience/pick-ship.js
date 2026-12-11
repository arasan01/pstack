(() => {
  'use strict';

  const app = window.PickFace;
  const wh = app.warehouse;
  const dock = 'SHIP-01';
  const sources = {
    SO10419: {shipment: 'SH000003', customer: 'Northline Office', reference: 'NLO-291'},
    SO10420: {shipment: 'SH000004', customer: 'Westgate Furnishings', reference: 'WF-632', assembly: 'A-510'},
    SO10421: {shipment: 'SH000006', customer: 'Beacon Electrical', reference: 'BE-087'},
  };
  const picks = [
    {id: 'P00442', user: '', lines: [
      {id: '10', source: 'SO10419', item: 'C-100', bin: 'A-01-01', lot: '', qty: 3},
      {id: '20', source: 'SO10419', item: 'C-110', bin: 'A-01-02', lot: '', qty: 2},
      {id: '30', source: 'SO10420', item: 'L-220', bin: 'B-02-01', lot: 'L220-2412', qty: 1},
    ]},
    {id: 'P00443', user: '', lines: [
      {id: '10', source: 'SO10421', item: 'W-330', bin: 'A-02-03', lot: 'W330-01', qty: 2},
    ]},
  ];
  const shipments = Object.entries(sources).map(([source, entry]) => ({id: entry.shipment, source, user: '', unpacked: new Map()}));
  const toteOwners = new Map([['TOTE-17', 'SO10419'], ['TOTE-18', 'SO10420']]);
  const preferences = Object.fromEntries(['pick', 'ship'].map(kind => [kind, {
    hide: false,
    queue: {visibility: {}, widths: {}},
    detail: {visibility: {}, widths: {}},
  }]));
  const routeTitle = {pick: 'Picking', ship: 'Shipping'};
  const stages = {
    pick: {type: 'pick', noun: 'Pick', quantity: 'Qty. Entered'},
    ship: {type: 'ship', noun: 'Shipment', quantity: 'Qty. to Ship'},
  };

  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  function button(label, run, cls) {
    const el = node('button', label, cls);
    el.type = 'button';
    el.addEventListener('click', run);
    return el;
  }
  function field(label, input) {
    const el = node('label');
    el.append(node('span', label), input);
    return el;
  }
  function formAction(form, run) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      run();
    });
    form.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
    });
  }
  function scanner(label, submit) {
    const form = node('form', undefined, 'out-scanner');
    const input = node('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    const go = node('button', 'Scan');
    go.type = 'submit';
    form.append(field(label, input), go);
    form.addEventListener('focusin', event => revealScanControl(event.target));
    formAction(form, () => {
      const value = input.value.trim().toUpperCase();
      if (value && submit(value) !== false) input.value = '';
    });
    return {form, input};
  }
  function revealScanControl(control) {
    control.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }
  function facts(entries) {
    const dl = node('dl', undefined, 'out-facts');
    for (const [label, value] of entries) dl.append(node('dt', label), node('dd', value));
    return dl;
  }
  function frame() {
    const view = node('section', undefined, 'out-work');
    const error = node('p', undefined, 'out-error');
    error.setAttribute('role', 'alert');
    error.hidden = true;
    const report = text => {
      error.textContent = text;
      error.hidden = !text;
      const active = document.activeElement;
      if (text && view.contains(active) && active.closest('.out-scanner')) revealScanControl(active);
      return false;
    };
    return {view, error, report};
  }
  function table(columns, rows, lineCells, choose, selected, sort, setSort, widths, numberColumn) {
    const grid = node('table', undefined, 'hid-worklist-table out-grid');
    const head = grid.createTHead().insertRow();
    columns.forEach(([key, name]) => {
      const th = node('th');
      th.scope = 'col';
      th.dataset.column = key;
      if (widths?.[key]) th.style.width = `${widths[key]}ch`;
      if (sort?.key === key) th.setAttribute('aria-sort', sort.direction === 1 ? 'ascending' : 'descending');
      if (setSort) th.append(button(name + (sort?.key === key ? (sort.direction === 1 ? ' ↑' : ' ↓') : ''), () => setSort(key), 'hid-worklist-action hid-worklist-action-cell'));
      else th.textContent = name;
      head.append(th);
    });
    const body = grid.createTBody();
    for (const line of rows) {
      const cells = lineCells(line);
      const tr = body.insertRow();
      tr.className = line.id === selected ? 'hid-worklist-table-row hid-worklist-selected' : 'hid-worklist-table-row';
      tr.addEventListener('click', () => choose(line));
      for (const [index, value] of cells.entries()) {
        const td = tr.insertCell();
        if (index === numberColumn) td.className = 'hid-worklist-number';
        if (index === 0) {
          const control = button(value || '—', event => {
            event.stopPropagation();
            choose(line);
          }, 'hid-worklist-action hid-worklist-action-cell');
          control.setAttribute('aria-label', `${value || 'Unassigned bin'}, ${cells.slice(1).join(', ')}`);
          if (line.id === selected) control.setAttribute('aria-current', 'true');
          td.append(control);
        } else td.textContent = value;
      }
    }
    return grid;
  }

  function shownColumns(columns, settings) {
    return columns.filter(({key, required, optional}) => required || (settings.visibility[key] ?? !optional));
  }
  function chooseColumns(kind, columns, settings, apply) {
    const form = node('form', undefined, 'out-editor');
    const list = node('div', undefined, 'out-editor-panel out-column-options');
    const controls = node('div', undefined, 'out-pair');
    const ok = node('button', 'OK', 'out-primary');
    ok.type = 'submit';
    controls.append(ok, button('Cancel', () => app.back(), 'out-primary'));
    const available = columns();
    const shown = new Set(shownColumns(available, settings).map(column => column.key));
    const fields = available.map(({key, label, required}) => {
      const visible = node('input');
      visible.type = 'checkbox';
      visible.checked = shown.has(key);
      visible.disabled = !!required;
      const width = node('select');
      width.setAttribute('aria-label', `${label} column width`);
      for (const [value, text] of [[0, 'Default'], [8, 'Narrow'], [14, 'Medium'], [24, 'Wide']]) {
        const option = node('option', text);
        option.value = value;
        width.append(option);
      }
      width.value = settings.widths[key] ?? 0;
      list.append(field(label, visible), width);
      return {key, visible, width};
    });
    form.append(list, controls);
    formAction(form, () => {
      for (const {key, visible, width} of fields) {
        settings.visibility[key] = visible.checked;
        settings.widths[key] = Number(width.value);
      }
      app.back();
      apply();
    });
    app.open(kind, {subview() {
      app.show({title: 'Choose Columns'}, form);
      ok.focus();
    }});
  }

  function records(type, document) {
    return wh.entries().filter(e => e.details.type === type && (!document || e.details.document === document));
  }
  function registered(document, lineId) {
    return records('pick', document).reduce((sum, entry) => sum + entry.details.lines
      .reduce((count, line) => count + (line.id === lineId ? line.qty : 0), 0), 0);
  }
  function available(doc) {
    const lines = new Map();
    for (const event of records('pick')) {
      for (const row of event.details.lines) {
        if (row.shipment !== doc.id) continue;
        const id = `${row.item}/${row.lot}/${row.plate || ''}`;
        const line = lines.get(id);
        if (line) line.qty += row.qty;
        else lines.set(id, {id, item: row.item, lot: row.lot, qty: row.qty, bin: dock, source: doc.source, plate: row.plate});
      }
    }
    for (const entry of records('ship', doc.id)) {
      for (const row of entry.details.lines) {
        const line = lines.get(row.id);
        if (line) {
          line.qty -= row.qty;
          line.shipped = (line.shipped || 0) + row.qty;
        }
      }
    }
    const assembly = sources[doc.source].assembly;
    if (assembly) {
      const done = records('ship', doc.id).some(event => event.details.assembly);
      lines.set(assembly, {id: assembly, item: assembly, lot: '', qty: done ? 0 : 1, bin: dock, source: doc.source, assembly: true, shipped: done ? 1 : 0});
    }
    return [...lines.values()];
  }
  function shipmentComplete(doc) {
    const lines = available(doc);
    return lines.length > 0 && lines.every(line => line.qty === 0) && !picks.some(pick => pick.lines.some(line =>
      line.source === doc.source && registered(pick.id, line.id) < line.qty));
  }
  function totesFor(doc, source) {
    if (!doc.lines.some(line => line.source === source)) return [];
    return [...toteOwners].flatMap(([code, owner]) => owner === source ? [code] : []);
  }
  function updateContents(container, line) {
    const contents = container.contents ||= [];
    const match = contents.find(row => row.item === line.item && row.lot === line.lot);
    if (match) match.qty += line.qty;
    else contents.push({item: line.item, lot: line.lot, qty: line.qty});
  }
  const user = () => app.profile.user || app.profile.userId || 'ADMIN';
  const cleanBin = value => value.replace(/^%B%/, '');
  const lineDescription = line => {
    const {description, variant} = wh.items[line.item];
    return variant ? `${description}, ${variant.toLowerCase()}` : description;
  };

  function openQueue(kind) {
    const {view, error, report} = frame();
    const cover = node('div', undefined, 'hid-worklist-scroll out-list');
    const filter = node('input');
    filter.type = 'search';
    filter.placeholder = 'filter';
    const lookup = scanner('Document barcode', find);
    const docs = kind === 'pick' ? picks : shipments;
    let selected = docs[0].id;
    let result = '';
    const title = routeTitle[kind];
    view.classList.add('out-queue');
    view.append(field('Search Filter', filter), node('p', `Select or Scan the ${kind === 'pick' ? 'Pick' : 'Shipping'} Document to open`, 'out-prompt'), cover, error, lookup.form);
    filter.addEventListener('input', refresh);
    app.show({title, status: 'Scan Document', menu: [
      {label: 'Close', action: () => app.back()},
      {label: 'Choose Columns', action: () => chooseColumns(kind, queueColumns, preferences[kind].queue, refresh)},
    ]}, view);
    refresh();
    filter.focus();

    function queueColumns() {
      return [
        {key: 'id', label: 'No.', required: true, value: doc => doc.id},
        {key: 'source', label: 'Source No.', value: doc => linked(doc).join(' / ')},
        {key: 'user', label: 'Assigned User ID', value: doc => doc.user},
        {key: 'reference', label: 'Reference No.', optional: true, value: doc => linked(doc).map(source => sources[source].reference).join(' / ')},
        {key: 'customer', label: 'Customer Name', optional: true, value: doc => linked(doc).map(source => sources[source].customer).join(' / ')},
      ];
    }

    function pending(doc) {
      return kind === 'pick' ? doc.lines.some(line => registered(doc.id, line.id) < line.qty) : !shipmentComplete(doc);
    }
    function linked(doc) {
      return kind === 'pick' ? [...new Set(doc.lines.map(line => line.source))] : [doc.source];
    }
    function searchValues(doc) {
      return [doc.id, ...linked(doc).flatMap(source => [source, sources[source].reference, sources[source].shipment])];
    }
    function refresh() {
      const query = filter.value.trim().toUpperCase();
      const visible = docs.filter(doc => pending(doc) && searchValues(doc).some(value => value.includes(query)));
      const settings = preferences[kind].queue;
      const columns = shownColumns(queueColumns(), settings);
      cover.replaceChildren(visible.length ? table(
        columns.map(({key, label}) => [key, label]), visible,
        doc => columns.map(column => column.value(doc)), doc => open(doc), selected, undefined, undefined, settings.widths,
      ) : node('p', 'No matching open documents.', 'out-prompt'));
    }
    function find(value) {
      const plate = wh.plates[value];
      if (kind === 'ship' && plate?.kind === 'tote') {
        const doc = docs.find(entry => entry.id === plate.shipment);
        if (!doc) return report(`${value} has no staged shipment. Scan a loaded tote or a shipment number.`);
        return open(doc, plate.code);
      }
      const candidates = docs.filter(doc => searchValues(doc).includes(value));
      if (candidates.length === 1) {
        const [doc] = candidates;
        if (!pending(doc)) return report(`${doc.id} is already ${kind === 'pick' ? 'registered' : 'posted'}.`);
        return open(doc);
      }
      if (candidates.length > 1) {
        filter.value = value;
        refresh();
        return report(`Select a matching document for ${value}.`);
      }
      return report(`No open document matches ${value}.`);
    }
    function open(doc, tote) {
      result = '';
      selected = doc.id;
      report('');
      app.open(kind, {document: doc, tote, returnFocus: lookup.input, finish(message) {
        result = message;
        refresh();
      }, returnStatus: () => result || 'Scan Document'});
    }
  }

  function openDocument(kind, {document: doc, tote, finish, returnStatus}) {
    const pick = kind === 'pick';
    const {noun, quantity, type} = stages[kind];
    const pref = preferences[kind];
    const {view, error, report} = frame();
    const header = node('div', undefined, 'out-doc-head');
    const stage = node('div', undefined, 'hid-worklist-scroll out-stage');
    const detail = node('div', undefined, 'out-detail');
    const dockNotice = node('div', undefined, 'out-dock');
    dockNotice.hidden = true;
    const draft = new Map();
    const lines = pick ? doc.lines.map(line => ({...line})) : available(doc);
    let splitNo = 0;
    let selected = lines.find(line => remaining(line) > 0)?.id || lines[0]?.id;
    let activeBin = '';
    let place = false;
    let buildingPlate = '';
    const scan = scanner('Bin, item, or container barcode', receiveScan);
    const foot = node('div', undefined, 'out-footer');
    const target = node('div', undefined, 'out-target');
    const post = button('Post', review, 'out-primary');
    const postHint = node('p', undefined, 'out-post-hint');
    postHint.setAttribute('role', 'status');
    foot.append(detail, postHint, target, error, scan.form, post);
    view.append(header, dockNotice, stage, foot);
    const mode = app.profile.displayMode || 'grid';
    view.dataset.display = mode;
    render();
    if (tote) unload(wh.plates[tote]);
    else if (!pick) showUnpackedTotes();
    scan.input.focus();

    function title() { return pick ? `Picking (${place ? 'Place' : 'Take'})` : 'Shipping'; }
    function remaining(line) { return pick ? line.qty - registered(doc.id, line.id) : line.qty; }
    function count(line) { return draft.get(line.id)?.qty || 0; }
    function outstanding(line) { return remaining(line) - count(line); }
    function binOf(line) { return place ? dock : line.bin; }
    function current() { return lines.find(line => line.id === selected); }
    function loadedTotes() {
      return Object.values(wh.plates).filter(container => container.kind === 'tote' && container.shipment === doc.id && container.contents?.length);
    }
    function status() {
      if (place) return `Place in ${dock}`;
      if (!pick && loadedTotes().length) return `Scan Tote · ${loadedTotes().map(container => container.code).join(', ')}`;
      if (!pick && lines.every(line => !remaining(line))) return 'No registered quantities to ship.';
      const next = activeBin ? `Scan Item in ${activeBin}` : 'Scan Bin';
      return buildingPlate ? `${next} · Packing ${buildingPlate}` : next;
    }
    function showTarget() {
      const line = current();
      target.hidden = !pick || !line || !outstanding(line);
      if (target.hidden) return;
      const inBin = activeBin && activeBin === line.bin && !place;
      const prompt = place ? 'Place in' : !inBin ? 'Bin' : line.plate ? 'License plate' : 'Item';
      const code = inBin ? line.plate || line.item : binOf(line);
      target.replaceChildren(node('span', prompt), node('strong', code || 'Unassigned'),
        node('span', `${outstanding(line)} ${wh.items[line.item].uom}`));
    }
    function postBlocker() {
      if (pick) return draft.size ? '' : 'Confirm at least one pick quantity before posting.';
      if (!lines.some(line => !line.assembly && remaining(line) > 0)) {
        return 'No registered quantities to ship. Register the linked pick first.';
      }
      if (loadedTotes().length) return 'Empty the staged totes before counting.';
      if (!draft.size) return 'Count the staged shipment lines before posting.';
      const unverified = lines.filter(line => outstanding(line) > 0).length;
      return unverified ? `Verify ${unverified} remaining shipment ${unverified === 1 ? 'line' : 'lines'} before posting.` : '';
    }
    function commands(canPost) {
      const cmd = (label, action, shortcut) => ({label, action, shortcut});
      return [cmd('Close', close), ...(canPost ? [cmd('Post', review)] : []),
        cmd('Change Quantity', () => current() ? quantityEditor(current()) : report('Select a line.')),
        ...(pick ? [cmd('Split Line', split), cmd('Change Bin', changeBin), cmd('Switch Take/Place', switchPlace)] : []),
        cmd('Enter Bin', () => manual('Enter Bin', handleBin)),
        cmd('Enter Item', () => manual('Enter Item', handleItem)),
        cmd('Enter License Plate', () => manual('Enter License Plate', useContainer)),
        ...(pick ? [buildingPlate ? cmd('Stop License Plate', () => {
          buildingPlate = '';
          remount();
        }) : cmd('Start License Plate', startLicensePlate)] : []),
        cmd(pref.hide ? 'Show Completed' : 'Hide Completed', () => {
          pref.hide = !pref.hide;
          if (!visibleLines().some(line => line.id === selected)) {
            selected = visibleLines()[0]?.id;
          }
          render();
        }),
        cmd('Item Inquiry', () => inquiry('item'), 'F8'), cmd('Bin Inquiry', () => inquiry('bin')),
        ...(pick ? [cmd('Assign Totes', assign), cmd('Assign to Me', () => {
          doc.user = user();
          report('');
          render();
        })] : []),
        ...(mode === 'grid' ? [cmd('Customize Page', () => chooseColumns(kind, lineColumns, pref.detail, render))] : []),
      ];
    }
    function remount() {
      const reason = postBlocker();
      const canPost = !reason;
      const partial = canPost && pick && lines.some(line => outstanding(line) > 0);
      post.disabled = !canPost;
      const hint = reason || (partial ? 'Ready to post confirmed quantities. Unconfirmed quantities remain open.' : 'Confirmed quantities are ready to post.');
      if (postHint.textContent !== hint) postHint.textContent = hint;
      app.show({title: title(), status: status(), menu: commands(canPost)}, view);
    }
    function switchPlace() {
      place = !place;
      activeBin = '';
      report('');
      render();
      scan.input.focus();
    }
    function visibleLines() {
      const result = lines.filter(line => !pref.hide || outstanding(line) > 0);
      if (!pref.sort) return result;
      const {key, direction} = pref.sort;
      const column = lineColumns().find(entry => entry.key === key);
      return result.sort((a, b) => String(column.value(a)).localeCompare(String(column.value(b))) * direction);
    }
    function lineColumns() {
      return [
        {key: 'bin', label: 'Bin', required: true, value: binOf},
        {key: 'item', label: 'Item No.', required: true, value: line => line.item},
        {key: 'open', label: 'Open Qty.', required: true, value: line => outstanding(line)},
        {key: 'uom', label: 'UOM', value: line => wh.items[line.item].uom},
        {key: 'source', label: 'Source No.', optional: true, value: line => line.source},
        {key: 'lot', label: 'Lot No.', optional: true, value: line => line.lot},
      ];
    }
    function select(line, focusRow = false) {
      selected = line.id;
      report('');
      render();
      if (focusRow) (stage.querySelector('[aria-current="true"]') || scan.input).focus();
    }
    function changeSort(key) {
      const prior = pref.sort;
      pref.sort = prior?.key === key && prior.direction < 0 ? undefined : {key, direction: prior?.key === key ? -1 : 1};
      render();
      stage.querySelector(`th[data-column="${key}"] button`)?.focus();
    }
    function render(updateStatus = true) {
      const open = lines.reduce((sum, line) => sum + (pick ? Number(outstanding(line) > 0) : outstanding(line)), 0);
      header.replaceChildren(node('strong', pick ? doc.id : `No.: ${doc.id}`), node('span', `${pick ? 'Open Lines' : 'Open Qty'}: ${open}`));
      if (!pick) header.append(node('span', `Status: ${records('ship', doc.id).length ? 'Partially Shipped' : 'Released'}`, 'out-doc-sub'));
      if (doc.user) header.append(node('span', `Assigned User ID: ${doc.user}`, 'out-doc-sub'));
      const rows = visibleLines();
      const line = current();
      if (pick && line?.bin !== activeBin) activeBin = '';
      const columns = shownColumns(lineColumns(), pref.detail);
      if (!rows.length) stage.replaceChildren(node('p', lines.length ? 'No open lines.' : 'Register the linked pick to stage goods for this shipment.', 'out-prompt'));
      else if (mode === 'card' && line) renderCard(line, rows);
      else if (mode === 'tile') stage.replaceChildren(...rows.map(renderTile));
      else stage.replaceChildren(table(columns.map(({key, label}) => [key, label]), rows,
        row => columns.map(column => String(column.value(row))), row => select(row, true), selected, pref.sort, changeSort, pref.detail.widths, 2));
      detail.replaceChildren();
      if (line) {
        const data = [
          ['Source No.', line.source], [quantity, `${count(line)} ${wh.items[line.item].uom}`],
          ...(pick ? [['Over Picked Quantity', '0']] : []),
        ];
        const totes = pick ? totesFor(doc, line.source) : [];
        if (totes.length) data.push(['Assigned Totes', totes.join(', ')]);
        if (line.lot) data.push(['Lot No.', line.lot]);
        if (line.plate) data.push(['License Plate', line.plate]);
        detail.append(node('div', lineDescription(line)), facts(data));
      }
      detail.hidden = !line;
      showTarget();
      if (updateStatus) remount();
    }
    function renderCard(line, rows) {
      const index = rows.indexOf(line);
      const card = node('div', undefined, 'out-card');
      const primary = node('div', undefined, 'out-card-primary');
      const controls = node('div', undefined, 'out-pair');
      const prev = button('Previous', () => { select(rows[index - 1]); stage.querySelector('.out-pair button:not(:disabled)')?.focus(); }, 'out-primary');
      const next = button('Next', () => { select(rows[index + 1]); [...stage.querySelectorAll('.out-pair button:not(:disabled)')].at(-1)?.focus(); }, 'out-primary');
      prev.disabled = index <= 0;
      next.disabled = index >= rows.length - 1;
      controls.append(prev, next);
      primary.append(facts([['Bin', binOf(line) || 'Unassigned'], ['Item No.', line.item], ['Open Qty.', outstanding(line)],
        ['UOM', wh.items[line.item].uom], ['Lot No.', line.lot || '—'], ['Source No.', line.source],
        ...(line.assembly ? [['Assembly', 'Assemble to order']] : [])]), node('p', lineDescription(line)), controls);
      const supporting = node('aside', undefined, 'out-card-support');
      supporting.append(node('h2', pick ? 'Pick Instructions' : 'Dock Instructions'),
        node('p', line.assembly ? 'Confirm the finished item against the linked assembly order.' : pick
          ? 'Keep each sales order in its assigned tote.' : 'Count staged goods before posting.'),
        node('h2', 'Item Image'), itemImage(line));
      card.append(primary, supporting);
      stage.replaceChildren(card);
    }
    function renderTile(line) {
      const tile = button('', () => select(line, true), 'out-rich-tile');
      if (line.id === selected) tile.setAttribute('aria-current', 'true');
      const text = node('span', undefined, 'out-rich-text');
      text.append(node('strong', binOf(line) || 'Unassigned bin'), node('span', line.item), node('span', lineDescription(line)),
        node('span', `${outstanding(line)} ${wh.items[line.item].uom} open`), node('span', `Lot No.: ${line.lot || '—'}`), node('span', line.source));
      tile.append(itemImage(line), text);
      return tile;
    }
    function receiveScan(code) {
      if (wh.plates[code]) return useContainer(code);
      if (code.startsWith('%B%') || wh.bins[code] || !activeBin) return handleBin(code);
      return handleItem(code);
    }
    function handleBin(value) {
      const code = cleanBin(value);
      const bin = wh.bins[code];
      if (!bin || bin.blocked) return report(`${code} is not an available bin.`);
      if (place) return code === dock ? (report(''), true) : report(`The placement bin is ${dock}.`);
      const line = current();
      if (pick && mode === 'card' && line?.bin !== code) return report(`Bin ${code} does not match the current line. Scan ${line?.bin || 'the assigned bin'}.`);
      if (!lines.some(row => row.bin === code && remaining(row) > 0)) return report(`No open line uses bin ${code}.`);
      activeBin = code;
      if (pick && line?.bin !== activeBin) {
        const match = visibleLines().find(row => row.bin === activeBin && outstanding(row) > 0);
        if (match) select(match);
      }
      showTarget();
      report('');
      app.status(status());
      return true;
    }
    function handleItem(code) {
      if (place) return report('Place lines are handled by registration. Switch to Take to record quantities.');
      if (!activeBin) return report('Scan a bin before scanning an item.');
      const item = wh.resolveItem(code);
      const matches = line => line && line.item === item?.code && line.bin === activeBin && remaining(line) > 0 && !line.plate;
      const intended = current();
      const line = pick && mode === 'card'
        ? (matches(intended) ? intended : undefined)
        : (matches(intended) && outstanding(intended) > 0 ? intended : visibleLines().find(candidate => matches(candidate) && outstanding(candidate) > 0) || (matches(intended) ? intended : undefined));
      if (!line) return report(pick && mode === 'card'
        ? `Item ${code} does not match the current line. Scan ${intended?.item || 'the current item'}.`
        : `No open line matches ${code} in ${activeBin}.`);
      select(line);
      quantityEditor(line);
      return true;
    }
    function inquiry(route) {
      const line = current();
      app.open(route, {item: line?.item, bin: activeBin || (line && binOf(line)), lineId: line?.id, returnFocus: scan.input});
    }
    function sub(titleText, content, menu, focus) {
      app.open(kind, {subview() {
        app.show({title: titleText, status: '', menu}, content);
        focus?.focus();
      }});
    }
    function editor(titleText, body, accept, initial, menu = [], initialError = '') {
      const form = node('form', undefined, 'out-editor');
      const panel = node('div', undefined, 'out-editor-panel');
      const alert = node('p', undefined, 'out-error');
      alert.setAttribute('role', 'alert');
      alert.textContent = initialError;
      alert.hidden = !initialError;
      panel.append(body, alert);
      const controls = node('div', undefined, 'out-pair');
      const ok = node('button', 'OK', 'out-primary');
      ok.type = 'submit';
      controls.append(ok, button('Cancel', () => app.back(), 'out-primary'));
      form.append(panel, controls);
      formAction(form, () => {
        const message = accept();
        alert.textContent = message || '';
        alert.hidden = !message;
      });
      sub(titleText, form, menu, initial || ok);
    }
    function quantityEditor(line, retry = '') {
      if (place) return report('Switch to Take to record quantities.');
      if (!pick) {
        const loaded = loadedTotes();
        if (loaded.length) return report(`Scan ${loaded.map(container => container.code).join(', ')} to empty the staged totes before counting.`);
        if (line.assembly) {
          if (!lines.some(row => !row.assembly && remaining(row))) return report(`Register the linked pick for ${doc.source} before verifying the assembly.`);
          const order = app.assembleToOrder?.(doc.source);
          if (!order || order.error) return report(order?.error || `The assembly for ${doc.source} is not ready.`);
        }
      }
      if (!remaining(line)) return report('This line is already posted.');
      const prior = draft.get(line.id);
      if (line.plate || prior?.takenPlate) return report('Scan the license plate to confirm its full contents.');
      if (!activeBin || activeBin !== line.bin) return report(`Scan ${line.bin || 'the take bin'} before changing quantity.`);
      const item = wh.items[line.item];
      const box = node('div', undefined, 'out-fields');
      const qty = node('input');
      qty.inputMode = 'numeric';
      qty.required = true;
      qty.value = retry ? '' : String(count(line) || (pick ? remaining(line) : ''));
      const lot = node('input');
      lot.required = item.lotTracked;
      lot.value = item.lotTracked ? line.lot : '';
      const toteCodes = pick ? totesFor(doc, line.source) : [];
      if (pick && lines.some(row => remaining(row) > 0 && totesFor(doc, row.source).length) && !toteCodes.length) {
        return report(`No tote is assigned to ${line.source}. Register the tote lines first, or assign a tote.`);
      }
      box.append(facts([['Item', line.item], ['Description', lineDescription(line)], ['Source No.', line.source], ['Bin', line.bin],
        [pick ? 'Remaining' : 'Staged to verify', `${remaining(line)} ${item.uom}`]]));
      if (item.lotTracked) box.append(field('Lot Number', lot));
      box.append(field('Quantity', qty), facts([['Unit of Measure', item.uom]]));
      const actions = [
        {label: 'Item Inquiry', shortcut: 'F8', action: () => app.open('item', {item: line.item, bin: line.bin, lineId: line.id, returnFocus: qty})},
        {label: 'Bin Inquiry', action: () => app.open('bin', {item: line.item, bin: line.bin, lineId: line.id, returnFocus: qty})},
      ];
      editor(pick ? 'Change Quantity' : 'Verify Shipment Count', box, () => {
        const value = Number(qty.value.trim());
        const tracking = item.lotTracked ? lot.value.trim().toUpperCase() : '';
        if (!/^\d+$/.test(qty.value.trim()) || !Number.isSafeInteger(value) || value < 1) return 'Enter a whole quantity greater than zero.';
        if (item.lotTracked && line.lot && line.lot !== tracking) return `Lot ${tracking} does not match ${line.lot}.`;
        if (!pick && value !== remaining(line)) return `Count ${value} does not match ${remaining(line)} ${item.uom} staged. Recount and enter the corrected quantity.`;
        const proposed = {...line, qty: value, lot: tracking};
        if (pick) {
          if (value > remaining(line)) return `Only ${remaining(line)} ${item.uom} remain on this line.`;
          let reserved = 0;
          for (const row of draft.values()) {
            if (row.id !== line.id && !row.takenPlate && row.item === line.item && row.bin === line.bin && row.lot === tracking) reserved += row.qty;
          }
          for (const container of Object.values(wh.plates)) {
            if (container.bin !== line.bin || container.unbuilt) continue;
            for (const row of container.contents || []) {
              if (row.item === line.item && (row.lot || '') === tracking) reserved += row.qty;
            }
          }
          if (value + reserved > wh.stock(line.item, line.bin, tracking)) return `Not enough loose ${line.item} in ${line.bin}${tracking ? ` for lot ${tracking}` : ''}.`;
        }
        app.back();
        if (toteCodes.length) confirmTote(line, proposed, toteCodes);
        else record({...proposed, packPlate: prior?.packPlate || buildingPlate || undefined});
      }, qty, actions, retry);
    }
    function record(line) {
      draft.set(line.id, line);
      const next = visibleLines().find(candidate => candidate.id !== line.id && outstanding(candidate) > 0);
      if (!outstanding(line) && next) selected = next.id;
      report('');
      render();
    }
    function confirmTote(line, proposed, toteCodes) {
      const box = node('div', undefined, 'out-fields');
      const barcode = node('input');
      barcode.required = true;
      box.append(facts([['Item', line.item], ['Quantity', `${proposed.qty} ${wh.items[line.item].uom}`],
        ['Order', line.source], ['Assigned Totes', toteCodes.join(', ')]]), field('Scan the tote to place these items into', barcode));
      editor('Confirm Tote', box, () => {
        const code = barcode.value.trim().toUpperCase();
        const tote = wh.plates[code];
        app.back();
        if (tote?.kind !== 'tote' || !toteCodes.includes(code) || (tote.shipment && tote.shipment !== sources[line.source].shipment)) {
          quantityEditor(line, `${code} is not available for ${line.source}. Enter the quantity again, then scan ${toteCodes.join(' or ')}. No placement was recorded.`);
        } else record({...proposed, tote: code});
      }, barcode);
    }
    function manual(label, scanCode) {
      const input = node('input');
      input.required = true;
      editor(label, field('Barcode', input), () => {
        const value = input.value.trim().toUpperCase();
        if (!value) return 'Enter a barcode.';
        app.back();
        scanCode(value);
      }, input);
    }
    function changeBin() {
      const line = current();
      if (!line || !outstanding(line) || place) return report('Select an open Take line.');
      if (count(line) || registered(doc.id, line.id)) return report('Split the remaining quantity before changing its bin.');
      const input = node('input');
      input.required = true;
      input.value = line.bin;
      editor('Change Bin', field('Take Bin', input), () => {
        const code = cleanBin(input.value.trim().toUpperCase());
        const bin = wh.bins[code];
        if (!bin || bin.blocked || bin.zone !== 'STOCK') return `${code} is not an available stock bin.`;
        line.bin = code;
        if (wh.items[line.item].lotTracked && !wh.stock(line.item, code, line.lot)) line.lot = '';
        activeBin = '';
        app.back();
        report('');
        render();
      }, input);
    }
    function split() {
      const line = current();
      const open = line && outstanding(line);
      if (!open || place) return report('Select an open Take line.');
      let splitId;
      do splitId = `${line.id}.${++splitNo}`;
      while (lines.some(row => row.id === splitId) || registered(doc.id, splitId));
      line.qty -= open;
      const newLine = {...line, id: splitId, qty: open, bin: '', lot: ''};
      const position = lines.indexOf(line) + 1;
      if (line.qty) lines.splice(position, 0, newLine);
      else lines.splice(position - 1, 1, newLine);
      activeBin = '';
      select(newLine);
      report('The split line has no take bin. Choose Change Bin before scanning.');
    }
    function startLicensePlate() {
      if (place) return report('Switch to Take to build a license plate.');
      if (lines.some(line => remaining(line) > 0 && totesFor(doc, line.source).length)) {
        return report('Reusable totes are assigned to this pick. Finish the tote lines before building a license plate.');
      }
      const input = node('input');
      input.required = true;
      editor('Start License Plate', field('New or existing license plate barcode', input), () => {
        const code = input.value.trim().toUpperCase();
        if (!/^[A-Z0-9-]+$/.test(code) || wh.resolveItem(code) || wh.bins[code]) return 'Enter a unique license plate barcode.';
        const plate = wh.plates[code];
        if (plate && (plate.kind !== 'plate' || plate.unbuilt || plate.shipped || plate.building ||
          (plate.sourceDocument !== doc.id && (plate.sourceNo || plate.contents?.length)))) {
          return `${code} is not available to build on ${doc.id}.`;
        }
        app.back();
        buildingPlate = code;
        report('');
        remount();
      }, input);
    }
    function assign() {
      const assignment = frame();
      assignment.view.classList.add('out-queue');
      const content = node('div', undefined, 'hid-worklist-scroll out-list');
      const selectedTotes = node('div', undefined, 'out-detail');
      const sourceRows = [...new Set(lines.map(line => line.source))].map(source => ({id: source}));
      let source = current()?.source || sourceRows[0].id;
      const code = scanner('Tote barcode', value => {
        const plate = wh.plates[value];
        if (plate?.kind !== 'tote') return assignment.report(`${value} is not a reusable tote.`);
        if (toteOwners.get(value) === source) return assignment.report(`${value} is already assigned to ${source}.`);
        if (plate.contents?.length || plate.shipment || [...draft.values()].some(row => row.tote === value)) return assignment.report(`${value} holds picked goods. Empty it before reassigning.`);
        toteOwners.set(value, source);
        assignment.report('');
        render(false);
        renderAssignment();
        return true;
      });
      assignment.view.append(node('p', 'Select the line and scan a tote to assign', 'out-prompt'), content, selectedTotes, assignment.error, code.form);
      sub('Tote Assignment', assignment.view, [{label: 'Close', action: () => { app.back(); render(); }}], code.input);
      renderAssignment();
      function renderAssignment() {
        content.replaceChildren(table([['type', 'Source'], ['source', 'Source No.'], ['customer', 'Customer Name']], sourceRows,
          row => ['Sales Order', row.id, sources[row.id].customer], row => {
            source = row.id;
            assignment.report('');
            renderAssignment();
            code.input.focus();
          }, source));
        selectedTotes.textContent = `Tote(s): ${totesFor(doc, source).join(', ') || 'None assigned'}`;
      }
    }
    function unload(plate) {
      if (plate.shipment !== doc.id || !plate.contents?.length) return report(`${plate.code} is not loaded for ${doc.id}.`);
      const unpacked = doc.unpacked.get(plate.code);
      if (unpacked) {
        for (const row of plate.contents) updateContents(unpacked, row);
      } else doc.unpacked.set(plate.code, {contents: plate.contents});
      plate.contents = [];
      delete plate.shipment;
      delete plate.toteSource;
      delete plate.sourceNo;
      delete plate.sourceDocument;
      showUnpackedTotes();
      remount();
      report('');
      return true;
    }
    function showUnpackedTotes() {
      dockNotice.hidden = !doc.unpacked.size;
      dockNotice.replaceChildren();
      for (const [code, {contents}] of doc.unpacked) {
        const text = contents.map(row => `${row.item}: ${row.qty} ${wh.items[row.item].uom}${row.lot ? ` (${row.lot})` : ''}`).join('; ');
        const note = node('div');
        note.append(node('strong', `${code} emptied at ${dock}`), node('span', `${text}. Count these items before posting.`));
        dockNotice.append(note);
      }
    }
    function useContainer(code) {
      const plate = wh.plates[code];
      if (!plate) return report(`No container matches ${code}.`);
      if (plate.kind === 'tote') return pick ? report('Confirm totes after Change Quantity; assign reusable totes under Assign Totes.') : unload(plate);
      if (!activeBin || activeBin !== plate.bin || place) return report(`Scan the license plate bin (${plate.bin}) before scanning ${code}.`);
      if (!plate.contents?.length) return report(`${code} has no contents.`);
      if (pick && buildingPlate) return report('Stop building the active license plate before scanning a pre-built plate.');
      const used = new Map();
      for (const item of plate.contents) {
        const candidates = lines.filter(line => line.bin === plate.bin && line.item === item.item && line.lot === (item.lot || '') &&
          (pick ? !totesFor(doc, line.source).length : line.plate === code) && outstanding(line) > 0);
        const line = pick && mode === 'card' ? candidates.find(row => row.id === selected) : candidates[0];
        if (!line || count(line) || used.has(line.id) || (pick ? outstanding(line) < item.qty : outstanding(line) !== item.qty)) {
          return report(`${code} cannot be confirmed in full against the open lines. Count loose goods individually.`);
        }
        used.set(line.id, {...line, qty: item.qty, ...(pick ? {takenPlate: code} : {})});
      }
      if (new Set([...used.values()].map(line => line.source)).size > 1) return report(`${code} cannot cover multiple source orders.`);
      const box = node('div', undefined, 'out-fields');
      box.append(node('p', `Confirm all contents of ${code} in ${plate.bin}.`), facts([...used.values()].map(row => [row.item, `${row.qty} ${wh.items[row.item].uom}`])));
      editor('Confirm License Plate', box, () => {
        app.back();
        for (const row of used.values()) record(row);
      });
      return true;
    }
    function review() {
      const reason = postBlocker();
      if (reason) return report(reason);
      const box = node('div', undefined, 'out-fields');
      const list = node('ul', undefined, 'out-review');
      let assemblyItem;
      for (const row of draft.values()) {
        const unit = `${row.qty} ${wh.items[row.item].uom}`;
        const container = row.tote || row.packPlate || row.plate || row.takenPlate;
        let handling = pick ? '' : ` · Staged at ${dock}`;
        if (row.assembly) {
          assemblyItem = row.item;
          const order = app.assembleToOrder?.(row.source)?.document;
          handling = ` · Assemble to order${order ? ` (${order})` : ''}`;
        }
        list.append(node('li', `${row.item} · ${unit} · ${row.source}${row.lot ? ` · ${row.lot}` : ''}${container ? ` · ${container}` : ''}${handling}`));
      }
      box.append(node('p', `${pick ? 'Register pick' : 'Post shipment'} ${doc.id}?`), list, node('p', pick
        ? `Move the confirmed quantities to ${dock}. Warehouse on-hand totals stay the same.`
        : `Ship the staged goods and deduct their quantities from ${dock}.`));
      if (assemblyItem) box.append(node('p', `The same posting consumes components, assembles ${assemblyItem}, and ships it without adding finished stock.`));
      editor(`Post ${noun}`, box, commit);
    }
    function commit() {
      const changes = [];
      const journalLines = [];
      let assembly;
      const plateSources = new Map();
      for (const row of draft.values()) {
        const {id, item, bin, lot, qty, source, tote, takenPlate, packPlate, plate} = row;
        const shipment = sources[source].shipment;
        const container = tote && wh.plates[tote];
        if (container && (toteOwners.get(tote) !== source || (container.shipment && container.shipment !== shipment))) return `${tote} is not available for ${source}.`;
        if (packPlate) {
          const owner = plateSources.get(packPlate) || wh.plates[packPlate]?.sourceNo;
          if (owner && owner !== source) return `${packPlate} cannot cover multiple source orders.`;
          plateSources.set(packPlate, source);
        }
        const common = {item, lot};
        if (row.assembly) {
          assembly = app.assembleToOrder?.(doc.source);
          if (!assembly || assembly.error) return assembly?.error || `The assembly for ${doc.source} is not ready.`;
          changes.push(...assembly.componentChanges);
        } else changes.push({...common, bin, delta: -qty});
        if (pick) changes.push({...common, bin: dock, delta: qty});
        journalLines.push({id, item, bin, lot, qty, source, shipment, tote, plate: packPlate || takenPlate || plate, packPlate});
      }
      const linkedSources = [...new Set(journalLines.map(row => row.source))];
      const previous = records(type, doc.id);
      if (!pick && loadedTotes().length) return 'Empty all staged totes before posting.';
      const result = wh.apply(`${type}:${doc.id}:${previous.length + 1}`, changes, {
        type, document: doc.id, source: pick && linkedSources.length > 1 ? linkedSources : linkedSources[0],
        shipment: pick ? [...new Set(journalLines.map(row => row.shipment))] : doc.id,
        lines: journalLines, tote: [...new Set(pick ? journalLines.flatMap(row => row.tote ? [row.tote] : []) : doc.unpacked.keys())],
        ...(assembly ? {assembly: {document: assembly.document, item: assembly.item, qty: assembly.qty, tracking: assembly.tracking}} : {}),
      });
      if (!result.ok) return result.error;
      if (pick) {
        doc.lines = lines;
        for (const row of journalLines) {
          if (row.tote) {
            const container = wh.plates[row.tote];
            Object.assign(container, {bin: dock, shipment: row.shipment, sourceDocument: doc.id, sourceNo: row.source, toteSource: row.source});
            updateContents(container, row);
          }
          if (row.plate) {
            const container = wh.plates[row.plate] ||= {id: row.plate, code: row.plate, kind: 'plate'};
            Object.assign(container, {bin: dock, shipment: row.shipment, sourceDocument: doc.id, sourceNo: row.source});
            if (row.packPlate) updateContents(container, row);
          }
        }
      } else {
        doc.unpacked.clear();
        for (const row of journalLines) if (row.plate) {
          const container = wh.plates[row.plate];
          Object.assign(container, {contents: [], shipment: doc.id, shipped: true});
        }
        assembly?.markShipped();
      }
      finish(`${doc.id} ${pick ? 'registered' : 'posted'} · Journal ${result.sequence}`);
      app.back();
      app.back();
      app.status(returnStatus());
    }
    function close() {
      if (!draft.size) return app.back();
      const box = node('p', `Discard unposted quantities for ${doc.id}? No stock will change.`);
      editor(`Close ${noun}`, box, () => {
        app.back();
        app.back();
      });
    }
  }

  function itemImage(line) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 96 72');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('out-item-image');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    const code = line.item;
    if (code === 'C-100') {
      path.setAttribute('fill', '#2c628d');
      path.setAttribute('d', 'M29 12q0-4 4-4h28q5 0 5 5l-2 24H30zm-2 27h40l3 10H24zm18 10h5v12l15 4v3H30v-3l15-4zM21 35h4v11h-4zm47 0h5v11h-5z');
    } else if (code === 'C-110') {
      path.setAttribute('fill', '#3b3b40');
      path.setAttribute('fill-rule', 'evenodd');
      path.setAttribute('d', 'M37 5h19l7 7-4 28H36l-6-28zm1 9 3 20h14l3-20zm-6 30q-1-4 6-4h20q8 0 8 4v5H32zm12 5h7v10l17 4v3h-6v-1l-11-2v5h-7v-5l-12 2v1h-6v-3l18-4z');
    } else if (code.startsWith('L-')) path.setAttribute('d', 'M35 11h25l12 28H23zm11 31h5v19h16v5H30v-5h16z');
    else if (code.startsWith('W-')) path.setAttribute('d', 'M15 22h17v15H15zm18 4h15q9 0 9 8v8q0 5 6 5h12v5H62q-10 0-10-10v-8q0-3-4-3H33zm43 16h10v16H76z');
    else path.setAttribute('d', 'M23 25l24-11 26 11v27L47 64 23 52zm25-7-17 8 16 6 17-6zm1 19v21l19-9V30z');
    svg.append(path);
    return svg;
  }

  for (const kind of ['pick', 'ship']) app.register(kind, {open(context = {}) {
    if (context.subview) context.subview();
    else if (context.document) openDocument(kind, context);
    else openQueue(kind);
  }});
})();
