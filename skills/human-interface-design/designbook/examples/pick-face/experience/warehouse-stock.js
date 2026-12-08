(() => {
  'use strict';

  const face = window.PickFace;
  const {warehouse: w} = face;
  const close = () => face.back();
  const command = (label, action, shortcut) => ({label, action, shortcut});
  const code = value => value.trim().toUpperCase();
  const binFor = value => Object.hasOwn(w.bins, value) ? w.bins[value] : undefined;
  const stockKey = ({item, bin, lot = ''}) => `${bin}/${item}/${lot}`;
  const itemName = item => [w.items[item].description, w.items[item].variant].filter(Boolean).join(', ');
  const signed = qty => qty > 0 ? `+${qty}` : String(qty);
  let nextJournal = 1;

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, action) {
    const node = el('button', label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function mount(title, status, menu, ...content) {
    const view = el('section', undefined, 'wh-stock');
    view.append(...content.filter(Boolean));
    face.show({title, status, menu: [command('Close', close), ...menu]}, view);
    return view;
  }

  function facts(entries) {
    const list = el('dl', undefined, 'wh-facts ws-facts');
    for (const [name, value] of entries) list.append(el('dt', name), el('dd', value));
    return list;
  }

  function actions(...buttons) {
    const bar = el('div', undefined, 'wh-actions ws-actions');
    bar.append(...buttons);
    return bar;
  }

  function scan(label, accept, {type = 'text', value = '', min = 0, autofocus = true} = {}) {
    const form = el('form', undefined, 'wh-toolbar ws-scan');
    const caption = el('label', label);
    const input = el('input');
    Object.assign(input, {type, value, required: true, autocomplete: 'off', spellcheck: false, autofocus});
    if (type === 'number') Object.assign(input, {min, step: 1, inputMode: 'numeric'});
    caption.append(input);
    const submit = el('button', type === 'number' ? 'OK' : 'Enter');
    submit.type = 'submit';
    form.append(caption, submit);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.isConnected || !input.value.trim()) return;
      const error = accept(type === 'number' ? input.valueAsNumber : code(input.value));
      if (typeof error === 'string') {
        face.status(error);
        input.focus();
        input.select();
      }
    });
    return {form, input};
  }

  function grid(columns, records, cells, {selected, key, onSelect, empty = 'No records'} = {}) {
    const region = el('div', undefined, 'ws-grid');
    const table = el('table', undefined, 'wh-grid');
    const heading = table.createTHead().insertRow();
    for (const label of columns) {
      const th = el('th', label);
      th.scope = 'col';
      heading.append(th);
    }
    const body = table.createTBody();
    for (const record of records) {
      const row = body.insertRow();
      const active = key && key(record) === selected;
      row.classList.toggle('ws-selected', Boolean(active));
      cells(record).forEach((value, index) => {
        const cell = row.insertCell();
        if (index === 0 && onSelect) {
          const choose = button(value, () => onSelect(record));
          if (key) choose.setAttribute('aria-pressed', String(Boolean(active)));
          cell.append(choose);
        } else cell.textContent = value;
      });
      if (onSelect) row.addEventListener('click', event => {
        if (!event.target.closest('button')) onSelect(record);
      });
    }
    region.append(table);
    if (!records.length) region.append(el('p', empty, 'ws-empty'));
    return region;
  }

  function dialog(view, title, fields, confirm) {
    const panel = el('dialog', undefined, 'ws-dialog');
    panel.setAttribute('aria-label', title);
    const form = el('form');
    const origin = document.activeElement;
    const error = el('p', undefined, 'ws-error');
    error.setAttribute('role', 'alert');
    const controls = actions();
    if (confirm) {
      const okay = el('button', confirm.label);
      okay.type = 'submit';
      controls.append(okay);
    }
    controls.append(button(confirm ? 'Cancel' : 'Close', () => panel.close()));
    form.append(el('h2', title), ...fields, error, controls);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!confirm) return;
      const result = confirm.run();
      if (typeof result === 'string') error.textContent = result;
      else if (panel.open) panel.close();
    });
    panel.addEventListener('close', () => {
      panel.remove();
      if (origin?.isConnected) origin.focus();
    }, {once: true});
    panel.append(form);
    view.append(panel);
    panel.showModal();
    return panel;
  }

  function filterList(title, prompt, records, fields, openRecord, extra = []) {
    const columns = fields.map(([name]) => name);
    const values = record => fields.map(([, get]) => String(get(record) ?? ''));
    const matches = (record, term) => values(record).some(value => value.toUpperCase().includes(term));
    const scanning = scan(prompt, term => {
      const record = records().find(entry => values(entry).some(value => value.toUpperCase() === term));
      if (record) openRecord(record, scanning.input);
      else return `No exact match for ${term}. Select a matching row or scan its code.`;
    });
    const results = el('div', undefined, 'ws-list');
    const update = () => results.replaceChildren(grid(columns,
      records().filter(record => matches(record, code(scanning.input.value))), values,
      {onSelect: record => openRecord(record, scanning.input), empty: 'No matching records'}));
    scanning.input.addEventListener('input', update);
    update();
    mount(title, prompt, extra, scanning.form, results,
      extra.length ? actions(...extra.map(({label, action}) => button(label, action))) : null);
    scanning.input.focus();
    return update;
  }

  // November Item/Bin Inquiry guides; October tablet item and handheld lot-grouped bin specimens.
  // Sources: insight-works.com/kb/warehouse-insight/{item-inquiry-2,bin-inquiry-2}/
  const recentLookups = {item: new Set(), bin: new Set()};

  function showInquiry(kind, context = {}) {
    const byItem = kind === 'item';
    const title = byItem ? 'Item Inquiry' : 'Bin Inquiry';
    const lookup = value => byItem ? w.resolveItem(value) : binFor(value);
    let record = lookup(context[kind]);
    let lot = '';
    let groupLots = true;
    let selected = '';
    const preferBin = context.bin;
    const seen = recentLookups[kind];

    function find(value) {
      const match = lookup(value);
      if (match) return {record: match, lot: ''};
      if (byItem) {
        const row = w.rows({lot: value})[0];
        if (row) return {record: w.items[row.item], lot: value};
      }
      return null;
    }

    function openRecord(next, nextLot = '') {
      record = next;
      lot = nextLot;
      selected = '';
      remember();
      detail();
    }

    function remember() {
      seen.delete(record.code);
      seen.add(record.code);
    }

    function enter(value) {
      const match = find(value);
      if (match) openRecord(match.record, match.lot);
      else return `No ${byItem ? 'item or lot' : 'bin'} matches ${value}. Scan again.`;
    }

    function detail() {
      const scope = {[kind]: record.code};
      const lines = w.rows(lot ? {...scope, lot} : scope);
      const combined = new Map();
      if (!byItem && !groupLots) {
        for (const row of lines) {
          const existing = combined.get(row.item);
          if (existing) existing.qty += row.qty;
          else combined.set(row.item, {...row, lot: ''});
        }
      }
      const rows = combined.size ? [...combined.values()] : lines;
      const row = rows.find(entry => stockKey(entry) === selected)
        ?? (byItem && preferBin ? rows.find(entry => entry.bin === preferBin) : undefined) ?? rows[0];
      selected = row ? stockKey(row) : '';
      const header = byItem
        ? [['No.', record.code], ['Description', itemName(record.code)], ['Quantity (Location)', `${w.total(record.code)} ${record.uom}`], ['LN/SN', lot || 'All lots']]
        : [['Code', record.code], ['Description', record.description], ['Block Movement', record.blocked ? 'All movements' : '—']];
      const scanning = scan(byItem ? 'Scan another item or lot' : 'Scan another bin', enter);
      const item = byItem ? record.code : row?.item;
      const bin = byItem ? row?.bin : record.code;
      const journal = () => {
        const changes = w.entries().flatMap(event => event.changes.filter(change => change.item === item
          && (byItem || change.bin === bin) && (!lot || change.lot === lot)
          && (byItem || !groupLots || !row?.lot || change.lot === row.lot))
          .map(change => ({...change, event})));
        dialog(view, byItem ? 'Recent Transactions' : 'Whse. Entries', [
          facts([['Item No.', item], ...(!byItem ? [['Bin', bin]] : [])]),
          grid(['Document', 'Bin', 'Lot No.', 'Change'], changes.reverse(), entry => [
            entry.event.details.document ?? entry.event.id, entry.bin, entry.lot || '—', signed(entry.delta),
          ], {empty: 'No postings for this selection'}),
        ]);
      };
      const label = () => dialog(view, 'Label preview', [
        facts([['Item No.', item], ['Description', itemName(item)], ['Barcode value', w.items[item].barcode],
          ['Bin', bin ?? '—'], ['Lot No.', row?.lot || lot || '—'], ['UOM', w.items[item].uom]]),
        el('p', 'Preview only · no printer connected', 'ws-empty'),
      ]);
      const menu = [command(byItem ? 'Enter Item' : 'Enter Bin', () => scanning.input.focus())];
      if (item) menu.push(command(byItem ? 'Recent Transactions' : 'Whse. Entries', journal), command('Print', label));
      if (byItem) {
        menu.push(command('Choose LN/SN', () => {
          const select = el('select');
          select.setAttribute('aria-label', 'Lot or serial number');
          for (const value of ['', ...new Set(w.rows(scope).map(entry => entry.lot).filter(Boolean))]) {
            const option = el('option', value || 'All lots');
            option.value = value;
            option.selected = value === lot;
            select.append(option);
          }
          dialog(view, 'Choose LN/SN', [select], {label: 'Apply', run: () => { lot = select.value; detail(); }});
        }));
        if (bin) menu.push(command('Bin Inquiry', () => face.open('bin', {bin, returnFocus: scanning.input})));
      } else {
        menu.push(command(groupLots ? 'Group by item' : 'Group by lot', () => { groupLots = !groupLots; detail(); }));
        if (item) menu.push(command('Item Inquiry', () => face.open('item', {item, bin, returnFocus: scanning.input})));
        menu.push(command('License Plates', () => {
          const plate = Object.values(w.plates).find(entry => entry.bin === bin
            && (!item || entry.contents?.some(content => content.item === item && (!row.lot || row.lot === content.lot))));
          face.open('plates', {plate: plate?.code, bin, item, returnFocus: scanning.input});
        }));
      }
      const columns = byItem ? ['Bin', 'Quantity', 'UOM', 'Lot No.'] : ['Item No.', 'Quantity', 'UOM', ...(groupLots ? ['Lot No.'] : [])];
      const table = grid(columns, rows, entry => [byItem ? entry.bin : entry.item,
        entry.qty, w.items[entry.item].uom, ...(byItem || groupLots ? [entry.lot || '—'] : [])], {
        selected, key: stockKey, onSelect: entry => { selected = stockKey(entry); detail(); }, empty: 'No on-hand stock',
      });
      const view = mount(title, `${record.code} · ${byItem ? 'Scan item or lot' : 'Scan bin'}`, menu,
        facts(header), table, row && facts([['Selected', byItem ? row.bin : itemName(row.item)],
          ['On hand', `${row.qty} ${w.items[row.item].uom}`]]), scanning.form);
      scanning.input.focus();
    }

    if (record) {
      remember();
      detail();
      return;
    }
    const scanning = scan(byItem ? 'Scan Item / Lot or filter' : 'Scan Bin or filter', enter);
    const list = el('div', undefined, 'ws-list');
    const showList = () => {
      const term = code(scanning.input.value);
      const lots = byItem && term ? new Set(w.rows().filter(row => row.lot.includes(term)).map(row => row.item)) : null;
      const records = Object.values(byItem ? w.items : w.bins).filter(entry => {
        const match = find(term)?.record.code === entry.code || lots?.has(entry.code);
        return match || [entry.code, entry.description, entry.variant, entry.barcode].some(value => value?.toUpperCase().includes(term));
      });
      list.replaceChildren(grid([byItem ? 'No.' : 'Code', 'Description', byItem ? 'UOM' : 'Zone'], records,
        entry => [entry.code, entry.description, byItem ? entry.uom : entry.zone], {onSelect: entry => openRecord(entry), empty: 'No matches'}));
    };
    scanning.input.addEventListener('input', showList);
    showList();
    const menu = [command('Recent Lookups', () => dialog(view, 'Recent Lookups', [grid(['Code', 'Description'],
      [...seen].reverse().map(lookup), entry => [entry.code, entry.description],
      {onSelect: entry => openRecord(entry), empty: 'No recent lookups'})]))];
    const view = mount(title, byItem ? 'Select or scan item' : 'Select or scan bin', menu, scanning.form, list);
    scanning.input.focus();
  }

  function moveChanges(lines) {
    return lines.flatMap(({item, bin, lot, qty, to}) => [
      {item, bin, lot, delta: -qty}, {item, bin: to, lot, delta: qty},
    ]);
  }

  function allowedBin(value) {
    const bin = binFor(value);
    if (!bin) return `Unknown bin ${value}. Scan a bin code.`;
    if (bin.blocked) return `Bin ${value} is blocked for movement.`;
    return null;
  }

  function linkedInquiries(row, bin, input) {
    return [row && command('Item Inquiry', () => face.open('item', {item: row.item, bin, returnFocus: input}), 'F8'),
      bin && command('Bin Inquiry', () => face.open('bin', {bin, returnFocus: input}))].filter(Boolean);
  }

  function quantityField(value, min = 0) {
    const label = el('label', 'Quantity');
    const input = el('input');
    Object.assign(input, {type: 'number', value, min, step: 1, required: true, inputMode: 'numeric', autofocus: true});
    label.append(input);
    return {label, input};
  }

  function chooseLot(item, lots, value) {
    const label = el('label', 'Lot No.');
    const input = el('input');
    const list = el('datalist');
    list.id = 'ws-lots';
    Object.assign(input, {value, required: true, autocomplete: 'off'});
    input.setAttribute('list', list.id);
    for (const lot of lots) list.append(el('option', lot));
    label.append(input, list);
    label.hidden = !w.items[item].lotTracked;
    input.required = !label.hidden;
    return {label, input};
  }

  function postMove(view, lines, meta, committed) {
    const changes = moveChanges(lines);
    const plates = new Map();
    for (const line of lines) if (line.plate) {
      if (!plates.has(line.plate)) plates.set(line.plate, []);
      plates.get(line.plate).push(line);
    }
    const panel = dialog(view, 'Confirm Post', [
      facts([['Document', meta.document], ['Lines', lines.length], ['Warehouse quantity', 'No change']]),
      grid(['From', 'Item No.', 'Qty.', 'To'], lines, row => [row.bin, row.item, row.qty, row.to]),
    ], {label: 'Post', run: () => {
      for (const [code, planned] of plates) {
        const {bin, contents} = w.plates[code];
        if (bin !== planned[0].bin) return `License Plate ${code} is no longer in ${planned[0].bin}.`;
        if (contents.length !== planned.length || contents.some(({item, lot = '', qty}, index) => {
          const line = planned[index];
          return item !== line.item || lot !== line.lot || qty !== line.qty;
        })) return `Contents of ${code} changed. Delete its lines and scan it again.`;
      }
      const result = w.apply(meta.id, changes, {
        type: meta.type, document: meta.document, source: meta.source,
        plates: [...plates.keys()],
      });
      if (!result.ok) return result.error;
      for (const [code, planned] of plates) w.plates[code].bin = planned[0].to;
      panel.close();
      committed();
    }});
  }

  // November Ad-Hoc Movements: Place only stages a new bin; confirmed Post returns Home.
  // Source: insight-works.com/kb/warehouse-insight/ad-hoc-movements/
  function openAdHoc() {
    const documentId = `ADHOC-${nextJournal++}`;
    let mode = 'Take';
    let source = '';
    let location = '';
    let nextLine = 1;
    let selected = 0;
    const lines = [];

    function render(message) {
      const row = lines.find(entry => entry.id === selected);
      const allPlaced = lines.length > 0 && lines.every(entry => entry.qty && entry.to);
      const prompt = mode === 'Place' ? 'Scan Bin to Place into' : source ? `Scan Item in ${source}` : 'Scan source Bin';
      const scanning = scan(prompt, value => {
        if (mode === 'Place') return place(value);
        if (binFor(value)) {
          const error = allowedBin(value);
          if (error) return error;
          source = value;
          render();
          return;
        }
        if (!source) return 'Scan the source bin first.';
        const plate = Object.hasOwn(w.plates, value) ? w.plates[value] : undefined;
        if (plate) {
          if (plate.kind.toLowerCase() !== 'plate' && plate.kind !== 'License Plate') return 'Reusable pick totes are not moved by this journal.';
          if (plate.bin !== source || !plate.contents?.length) return `No movable contents for ${value} in ${source}.`;
          if (lines.some(entry => entry.plate === plate.code)) return `${value} is already in the journal.`;
          const id = nextLine++;
          lines.push(...plate.contents.map(({item, lot = '', qty}) => ({id, item, lot, qty, bin: source, to: '', plate: plate.code})));
          selected = id;
          render(`${value} taken · Switch Take/Place to select its destination`);
          return;
        }
        const item = w.resolveItem(value);
        if (!item) return `Unknown item ${value}. Scan Item or License Plate.`;
        enterQty(item.code);
      });

      function place(value) {
        if (!row?.qty) return 'Enter the quantity in Take before placing.';
        const target = binFor(value);
        if (!target && Object.values(w.bins).some(bin => bin.location === value)) {
          location = value;
          render(`Location ${value} · Scan destination Bin`);
          return;
        }
        const error = allowedBin(value);
        if (error) return error;
        if (target.location !== location) return `Scan Location ${target.location} before placing into ${value}.`;
        if (row.bin === value) return 'Choose a destination different from the source bin.';
        for (const line of lines) if (line.id === selected) line.to = value;
        render(`${value} staged · Post when all lines have a destination`);
      }

      function enterQty(item, existing) {
        const stored = w.rows({item, bin: source});
        if (!existing && !stored.length) {
          face.status(`No ${item} on hand in ${source}.`);
          return;
        }
        const origin = existing?.bin ?? source;
        const lot = chooseLot(item, w.rows({item, bin: origin}).map(entry => entry.lot), existing?.lot ?? (stored.length === 1 ? stored[0].lot : ''));
        const qty = quantityField(existing?.qty ?? '', 1);
        dialog(view, 'Change Quantity', [facts([['Bin', origin], ['Item No.', item], ['Description', itemName(item)], ['UOM', w.items[item].uom]]),
          lot.label, qty.label], {label: 'OK', run: () => {
          const newLot = lot.label.hidden ? '' : code(lot.input.value);
          const amount = qty.input.valueAsNumber;
          const onHand = w.stock(item, origin, newLot);
          const staged = lines.reduce((sum, entry) => entry !== existing && entry.item === item
            && entry.bin === origin && entry.lot === newLot ? sum + entry.qty : sum, 0);
          if (amount > onHand - staged) return `${Math.max(0, onHand - staged)} ${w.items[item].uom} available in ${origin} after staged lines.`;
          if (existing) Object.assign(existing, {lot: newLot, qty: amount});
          else lines.push({id: nextLine++, item, bin: origin, lot: newLot, qty: amount, to: ''});
          selected = existing?.id ?? lines.at(-1).id;
          render('Take staged · Switch Take/Place to select destination');
        }});
      }

      const toggle = () => {
        if (mode === 'Take' && !row?.qty) {
          face.status('Take an item before placing.');
          return;
        }
        mode = mode === 'Take' ? 'Place' : 'Take';
        if (mode === 'Place') location = w.bins[row.bin].location;
        render();
      };
      const post = () => {
        if (!allPlaced) {
          face.status('Place every journal line before posting.');
          return;
        }
        postMove(view, lines, {id: documentId, type: 'Ad-hoc Move', document: 'DEFAULT', source: 'Reclassification journal'}, () => {
          close();
          face.status(`${documentId} posted · Stock moved; warehouse total unchanged`);
        });
      };
      const menu = [command('Post', post), command('Switch Take/Place', toggle), command('Enter Bin', () => scanning.input.focus())];
      if (mode === 'Take') menu.push(command('Enter Item', () => scanning.input.focus()));
      if (row && !row.plate) {
        menu.push(command('Change Quantity', () => enterQty(row.item, row)), command('Copy Line', () => {
          const copy = {...row, id: nextLine++, to: '', qty: 0};
          lines.push(copy);
          selected = copy.id;
          mode = 'Take';
          render('Copied reference · Enter quantity for the new line');
          return;
        }));
      }
      if (row) menu.push(command('Delete Line', () => {
        dialog(view, 'Delete Line', [el('p', `Remove ${row.plate || row.item} from the journal?`)], {label: 'Delete', run: () => {
          for (let index = lines.length - 1; index >= 0; index--) if (lines[index].id === row.id) lines.splice(index, 1);
          selected = lines[0]?.id ?? 0;
          if (!lines.length) mode = 'Take';
          render();
        }});
      }));
      menu.push(...linkedInquiries(row, mode === 'Place' ? row?.to || row?.bin : source, scanning.input));
      const view = mount(`Ad-Hoc Move (${mode})`, message ?? prompt, menu, facts([['Name', 'DEFAULT']]),
        grid(['Bin', 'Item No.', 'Quantity', 'UOM', 'New Bin'], lines, line => [
          line.bin, line.item, line.qty || '—', w.items[line.item].uom, line.to || '—',
        ], {selected, key: line => line.id, onSelect: line => {
          selected = line.id;
          if (mode === 'Place') location = w.bins[line.bin].location;
          render();
        }, empty: 'No lines in the movement journal'}),
        row && facts([['Description', itemName(row.item)], ['Lot No.', row.lot || '—'], ['State', row.to ? 'Placed · not posted' : 'Take staged']]),
        scanning.form, actions(button(mode === 'Take' ? 'Place' : 'Take', toggle), button('Post', post)));
      scanning.input.focus();
    }
    render();
  }

  // November Directed Movements: a warehouse worksheet owns the assigned Take and Place lines.
  // Source: insight-works.com/kb/warehouse-insight/directed-movements/
  const movements = [
    {id: 'MV000003', source: 'RE000102', external: 'MOVE-1052', lines: [
      {id: '10', item: 'W-330', bin: 'A-02-03', to: 'B-02-01', lot: 'W330-01', requested: 2, posted: 0},
      {id: '20', item: 'F-310', bin: 'A-02-03', to: 'B-02-01', lot: '', requested: 2, posted: 0},
    ]},
    {id: 'MV000004', source: 'RE000103', external: 'MOVE-1053', lines: [
      {id: '10', item: 'L-220', bin: 'B-02-01', to: 'A-02-03', lot: 'L220-2412', requested: 2, posted: 0},
    ]},
  ];
  let hideCompleted = false;

  function openMovement(context = {}) {
    const doc = context.movement;
    if (!doc) {
      context.refreshStockList = filterList('Movement', 'Scan Movement or filter',
        () => movements.filter(entry => entry.lines.some(line => line.posted < line.requested)), [
        ['No.', entry => entry.id], ['Source No.', entry => entry.source], ['External No.', entry => entry.external],
      ], (entry, returnFocus) => face.open('move', {movement: entry, returnFocus}));
      return;
    }
    const lines = doc.lines.map(line => ({...line, qty: 0, placed: false}));
    let selected = lines.find(line => line.posted < line.requested).id;
    let mode = 'Take';
    let binConfirmed = false;
    let itemConfirmed = false;
    const journalId = `movement-${doc.id}-${nextJournal++}`;

    function render(message) {
      const row = lines.find(line => line.id === selected);
      const remaining = row.requested - row.posted;
      const target = mode === 'Take' ? row.bin : row.to;
      const canHandle = remaining > 0;
      const prompt = !canHandle ? 'Select an open line' : mode === 'Place' ? `Scan Bin to Place into · ${target}`
        : !binConfirmed ? `Scan source Bin · ${target}` : !itemConfirmed ? `Scan Item · ${row.item}` : 'Enter Quantity';
      const scanning = scan(prompt, value => {
        if (!canHandle) return 'Select an open line before scanning.';
        if (mode === 'Place' && !row.qty) return 'Take a quantity on this line before placing.';
        if (mode === 'Place' || !binConfirmed) {
          const error = allowedBin(value);
          if (error) return error;
          if (value !== target) return `Scan ${target} for the selected ${mode} line.`;
          if (mode === 'Take') binConfirmed = true;
          else row.placed = true;
          render(mode === 'Place' ? 'Place staged · Post to update inventory' : undefined);
          return;
        }
        if (w.resolveItem(value)?.code !== row.item) return `Scan ${row.item} for this line.`;
        itemConfirmed = true;
        render();
      });
      const saveQty = value => {
        if (value > remaining) return `${remaining} ${w.items[row.item].uom} still open.`;
        if (value > w.stock(row.item, row.bin, row.lot)) return `Insufficient stock in ${row.bin}.`;
        row.qty = value;
        row.placed = false;
        itemConfirmed = false;
        mode = 'Place';
        render();
      };
      const quantity = mode === 'Take' && itemConfirmed && canHandle
        ? scan('Enter Quantity', saveQty, {type: 'number', min: 1, value: row.qty || remaining}) : null;
      const input = quantity?.input ?? scanning.input;
      const toggle = () => {
        mode = mode === 'Take' ? 'Place' : 'Take';
        binConfirmed = false;
        itemConfirmed = false;
        render();
      };
      const post = () => {
        const staged = lines.filter(line => line.qty);
        if (!staged.length || staged.some(line => !line.placed)) {
          face.status('Take and place every staged quantity before posting.');
          return;
        }
        postMove(view, staged, {id: journalId, type: 'Movement', document: doc.id, source: doc.source}, () => {
          for (const line of staged) {
            const original = doc.lines.find(entry => entry.id === line.id);
            original.posted += line.qty;
            original.to = line.to;
          }
          close();
          face.status(`${doc.id} posted · ${staged.length} movement line(s) registered`);
        });
      };
      const changeBin = () => {
        if (!canHandle) return face.status('Select an open line.');
        const next = el('input');
        next.setAttribute('aria-label', 'Destination Bin');
        Object.assign(next, {value: row.to, required: true, autofocus: true});
        dialog(view, 'Change Bin', [facts([['Source Bin', row.bin], ['Item No.', row.item]]), next], {label: 'OK', run: () => {
          const value = code(next.value);
          const error = allowedBin(value);
          if (error) return error;
          if (value === row.bin) return 'Destination must differ from the source bin.';
          row.to = value;
          row.placed = false;
          render();
        }});
      };
      const menu = [command('Post', post), command('Switch Take/Place', toggle), command('Change Bin', changeBin),
        command('Change Quantity', () => {
          if (!canHandle || !row.qty) return face.status('Scan the assigned source bin and item first.');
          const field = quantityField(row.qty, 1);
          dialog(view, 'Change Quantity', [facts([['Item No.', row.item], ['UOM', w.items[row.item].uom]]), field.label],
            {label: 'OK', run: () => saveQty(field.input.valueAsNumber)});
        }),
        command(hideCompleted ? 'Show Completed' : 'Hide Completed', () => {
          hideCompleted = !hideCompleted;
          const next = lines.find(line => line.posted < line.requested && !line.placed);
          if (hideCompleted && (row.placed || !canHandle) && next) {
            selected = next.id;
            binConfirmed = false;
            itemConfirmed = false;
          }
          render();
        }), ...linkedInquiries(row, target, input)];
      const visible = lines.filter(line => !hideCompleted || (line.posted < line.requested && !line.placed));
      const view = mount(`Movement (${mode})`, message ?? prompt, menu,
        facts([['No.', doc.id], ['Source No.', doc.source]]),
        grid(['Bin', 'Item No.', 'Open Qty.', 'UOM'], visible, line => [
          mode === 'Take' ? line.bin : line.to, line.item, line.requested - line.posted, w.items[line.item].uom,
        ], {selected, key: line => line.id, onSelect: line => {
          selected = line.id;
          mode = line.qty ? 'Place' : 'Take';
          binConfirmed = false;
          itemConfirmed = false;
          render();
        }, empty: 'Completed lines are hidden'}),
        facts([['Description', itemName(row.item)], ['Lot No.', row.lot || '—'], ['Take → Place', `${row.bin} → ${row.to}`],
          ['Qty. staged', `${row.qty} ${w.items[row.item].uom}${row.placed ? ' · placed, not posted' : ''}`]]),
        (quantity ?? scanning).form, actions(button(mode === 'Take' ? 'Place' : 'Take', toggle), button('Post', post)));
      input.focus();
      if (quantity) input.select();
    }
    render();
  }

  // Advanced Inventory Count records a count sheet; Basic Count edits a Physical Inventory Journal batch.
  // Neither handheld editor posts. Unplanned Inventory Count (October guide) can post its reviewed differences.
  // Guides: insight-works.com/kb/warehouse-insight/{advanced-inventory-count-2,basic-count}/
  // Spot-count review: insight-works.com/apps/warehouse-insight/unplanned-inventory-count-business-central/
  const advanced = {
    id: 'SHEET 1', name: 'Main stock · listed', state: 'Counting', rows: new Map(), recount: null,
  };
  const basicBatches = [
    {id: 'TEAMA', name: 'Team A · Physical Inventory', rows: new Map()},
    {id: 'TEAMB', name: 'Team B · Physical Inventory', rows: new Map()},
  ];

  function seededSheet() {
    if (!advanced.rows.size && !advanced.started) {
      advanced.started = true;
      for (const row of w.rows({bin: 'B-02-01'})) {
        const line = {...row, expected: row.qty, qty: null, comment: ''};
        advanced.rows.set(stockKey(line), line);
      }
    }
    return advanced;
  }

  function openBasic(context = {}) {
    if (context.countRecord) return editCount(context.countRecord, 'basic');
    filterList('Basic Inventory Count', 'Scan Batch or filter', () => basicBatches,
      [['Name', entry => entry.id], ['Description', entry => entry.name]],
      (entry, returnFocus) => face.open('basic', {countRecord: entry, returnFocus}));
  }

  function openAdvanced(context = {}) {
    if (context.unplanned) {
      return editCount({id: `SPOT-${nextJournal++}`, rows: new Map()}, 'unplanned');
    }
    const sheet = seededSheet();
    if (context.supervisor) return reconcile(sheet);
    if (context.countRecord) return editCount(context.countRecord, 'advanced');
    const records = () => [sheet, sheet.recount].filter(entry => entry?.state === 'Counting');
    context.refreshStockList = filterList('Inventory Count', 'Scan Count Sheet or filter', records,
      [['Sheet Name', entry => entry.id], ['Description', entry => entry.name]],
      (entry, returnFocus) => face.open('count', {countRecord: entry, returnFocus}), [
        command('Unplanned Count', () => face.open('count', {unplanned: true})),
        command('Supervisor reconciliation', () => face.open('count', {supervisor: true})),
      ]);
  }

  function countSnapshot(record, currentStock) {
    return [...record.rows.values()].filter(row => row.qty !== null).map(row => {
      const expected = currentStock ? w.stock(row.item, row.bin, row.lot) : row.expected;
      return {...row, expected, difference: row.qty - expected};
    });
  }

  function discrepancyTable(rows) {
    return grid(['Bin / Item', 'Lot No.', 'Expected', 'Counted', 'Variance'], rows,
      row => [`${row.bin} / ${row.item}`, row.lot || '—', row.expected, row.qty, signed(row.difference)]);
  }

  function postVariance(view, id, rows, meta, committed) {
    const changed = rows.filter(row => row.difference);
    const panel = dialog(view, 'Confirm Variance Post', [
      facts([['Document', meta.document], ['Adjustments', changed.length]]), discrepancyTable(changed),
    ], {label: 'Post', run: () => {
      const stale = changed.find(row => w.stock(row.item, row.bin, row.lot) !== row.expected);
      if (stale) return `On-hand changed for ${stale.item} in ${stale.bin}. Review a fresh count before posting.`;
      const result = w.apply(id, changed.map(({item, bin, lot, difference}) => ({item, bin, lot, delta: difference})), meta);
      if (!result.ok) return result.error;
      panel.close();
      committed(changed.length);
    }});
  }

  function editCount(record, kind) {
    const basic = kind === 'basic';
    const spot = kind === 'unplanned';
    const title = basic ? 'Basic Inventory Count' : spot ? 'Unplanned Inventory Count' : 'Inventory Count';
    let activeBin = '';
    let selected = record.rows.keys().next().value;

    function render(message) {
      const row = record.rows.get(selected);
      const prompt = activeBin ? `Scan Item in ${activeBin}` : 'Scan Bin';
      const setBin = value => {
        if (!binFor(value)) return `Unknown bin ${value}.`;
        activeBin = value;
        render();
      };
      const setItem = value => {
        if (!activeBin) return 'Scan the bin before entering an item.';
        const item = w.resolveItem(value);
        if (!item) return `Unknown item ${value}.`;
        if (basic && item.lotTracked) return 'Basic Count does not capture lot tracking. Use a count sheet or Unplanned Count.';
        enterCount(item.code, activeBin);
      };
      const scanning = scan(prompt, value => binFor(value) || !activeBin ? setBin(value) : setItem(value));

      function enterCount(item, bin, existing) {
        const options = w.rows({item, bin}).map(entry => entry.lot);
        const autoLot = options.length === 1 ? options[0] : '';
        const tracking = chooseLot(item, options, existing?.lot ?? autoLot);
        const current = record.rows.get(stockKey({item, bin, lot: tracking.input.value}));
        const qty = quantityField(existing?.qty ?? (current?.qty ?? ''));
        if (existing && !tracking.label.hidden) tracking.input.readOnly = true;
        dialog(view, 'Enter Quantity', [facts([['Item No.', item], ['Description', itemName(item)],
          ['Bin', bin], ['UOM', w.items[item].uom]]), tracking.label, qty.label], {label: 'OK', run: () => {
          const lot = tracking.label.hidden ? '' : code(tracking.input.value);
          if (w.items[item].lotTracked && !lot) return 'Enter or scan the lot number.';
          const key = stockKey({item, bin, lot});
          const previous = record.rows.get(key);
          if (record.isRecount && !previous) return 'This lot and bin are not assigned to the recount.';
          const next = previous ?? {item, bin, lot, expected: w.stock(item, bin, lot), comment: ''};
          next.qty = qty.input.valueAsNumber;
          record.rows.set(key, next);
          selected = key;
          render(basic ? 'Journal line saved · No stock posted' : 'Count saved · No stock posted');
        }});
      }

      const enterManual = (label, accept) => {
        const value = el('input');
        Object.assign(value, {required: true, autofocus: true});
        value.setAttribute('aria-label', label);
        dialog(view, label, [value], {label: 'OK', run: () => accept(code(value.value))});
      };
      const submit = () => {
        const open = [...record.rows.values()].filter(line => line.qty === null);
        if (open.length) return face.status(`${open.length} line(s) uncounted. Record 0 if none are present.`);
        if (!record.rows.size) return face.status('Record at least one count before handing off.');
        const panel = dialog(view, record.isRecount ? 'Submit Recount' : 'Submit Count Sheet', [
          el('p', 'Send the recorded quantities to supervisor reconciliation. Inventory remains unchanged.'),
        ], {label: 'Submit', run: () => {
          record.state = 'Submitted';
          panel.close();
          close();
          face.status(`${record.id} submitted for reconciliation · No stock posted`);
        }});
      };
      const review = () => {
        const reviewed = countSnapshot(record, true);
        if (!reviewed.length) return face.status('Record at least one count before checking discrepancies.');
        const screen = mount(title, 'Review counted quantities before posting', [],
          facts([['Count', record.id], ['Discrepancies', reviewed.filter(line => line.difference).length]]),
          discrepancyTable(reviewed), actions(button('Continue Counting', () => render()),
            button('Post', () => {
              if (!reviewed.some(line => line.difference)) return face.status('No discrepancies to post. Continue counting or close.');
              postVariance(screen, record.id, reviewed, {type: 'Unplanned Count', document: record.id, source: 'Handheld spot count'}, count => {
                close();
                face.status(`${record.id} posted · ${count} stock adjustment(s)`);
              });
            })));
        screen.querySelector('button')?.focus();
      };
      const menu = [command('Enter Bin', () => enterManual('Enter Bin', setBin)), command('Enter Item', () => enterManual('Enter Item', setItem))];
      if (row) {
        menu.push(command('Change Quantity', () => enterCount(row.item, row.bin, row)));
        menu.push(command('Delete Line', () => dialog(view, 'Delete Line', [el('p', `Clear the count of ${row.item} in ${row.bin}?`)], {
          label: 'Delete', run: () => {
            if (!basic && !spot) {
              row.qty = null;
              row.comment = '';
            } else {
              record.rows.delete(selected);
              selected = record.rows.keys().next().value;
            }
            render();
          },
        })));
        if (!basic && !spot) menu.push(command('Comments', () => {
          const text = el('textarea');
          text.setAttribute('aria-label', 'Count comment');
          text.value = row.comment;
          dialog(view, 'Comments', [text], {label: 'Save', run: () => {
            row.comment = text.value.trim();
            render('Comment recorded on count sheet');
          }});
        }));
      }
      menu.push(...linkedInquiries(row, row?.bin ?? activeBin, scanning.input));
      if (spot) menu.push(command('Review Discrepancies', review));
      else if (!basic) menu.push(command('Submit Count Sheet', submit));
      const view = mount(title, message ?? prompt, menu, facts([
        [basic ? 'Name' : spot ? 'Count' : 'Sheet Name', record.id],
        ['Record', basic ? 'Physical Inventory Journal · not posted on handheld' : spot ? 'No assigned sheet' : record.name],
      ]), grid(['Bin', 'Item No.', 'Quantity', 'UOM'], [...record.rows.values()], line => [
        line.bin, line.item, line.qty ?? '—', w.items[line.item].uom,
      ], {selected, key: stockKey, onSelect: line => { selected = stockKey(line); render(); }, empty: 'No count lines yet'}),
      row && facts([['Description', itemName(row.item)], ...(!basic ? [['Lot No.', row.lot || '—']] : []),
        ...(row.comment ? [['Comment', row.comment]] : [])]),
      scanning.form, spot ? actions(button('Review Discrepancies', review)) : !basic ? actions(button('Submit Count Sheet', submit)) : null);
      scanning.input.focus();
    }
    render();
  }

  // Distinct local supervisor workspace, not part of the Advanced handheld sheet editor.
  function reconcile(sheet) {
    const recount = sheet.recount;
    const latest = recount ?? sheet;
    const original = countSnapshot(sheet, false);
    const latestRows = recount ? countSnapshot(recount, false) : original;
    const effective = recount ? original.map(row => !row.difference ? row
      : latestRows.find(line => stockKey(line) === stockKey(row)) ?? row) : original;
    const pending = latest.state !== 'Submitted' && latest.state !== 'Posted';
    const posted = sheet.state === 'Posted';
    const canRequest = !posted && !pending && !recount && original.some(row => row.difference);
    const startRecount = () => {
      const dialogPanel = dialog(view, 'Issue Recount Sheet', [
        el('p', 'Assign the discrepant lines to a new handheld sheet. The original count stays on record.'),
        discrepancyTable(original.filter(row => row.difference)),
      ], {label: 'Issue Recount', run: () => {
        sheet.recount = {id: 'SHEET 1-R1', name: 'Main stock · recount', state: 'Counting', isRecount: true, rows: new Map()};
        for (const line of original) if (line.difference) {
          const row = {...line, qty: null, expected: w.stock(line.item, line.bin, line.lot), comment: ''};
          sheet.recount.rows.set(stockKey(row), row);
        }
        dialogPanel.close();
        reconcile(sheet);
      }});
    };
    const post = () => postVariance(view, 'advanced-SHEET-1', effective,
      {type: 'Advanced Inventory Count', document: sheet.id, source: 'Supervisor reconciliation', recount: recount?.id},
      count => {
        sheet.state = 'Posted';
        if (recount) recount.state = 'Posted';
        reconcile(sheet);
        face.status(`${sheet.id} posted · ${count} stock adjustment(s)`);
      });
    const menu = [];
    if (canRequest) menu.push(command('Issue Recount', startRecount));
    if (!pending && !posted) menu.push(command('Post Variance', post));
    const view = mount('Advanced Count Reconciliation', posted ? 'Variance posted' : pending
      ? `Waiting for ${latest.id} from handheld` : 'Review count variance', menu,
      facts([['Count Sheet', sheet.id], ['State', latest.state], ['Workspace', 'Supervisor · local Business Central study'],
        ...(recount ? [['Recount Sheet', recount.id]] : [])]),
      discrepancyTable(original),
      recount && el('h2', `Recount · ${recount.id}`),
      recount && discrepancyTable(latestRows),
      menu.length ? actions(...menu.map(({label, action}) => button(label, action))) : null);
    view.querySelector('button')?.focus();
  }

  const refreshLookup = context => context.refreshStockList?.();
  face.register('item', {open: context => showInquiry('item', context)});
  face.register('bin', {open: context => showInquiry('bin', context)});
  face.register('adhoc', {open: openAdHoc});
  face.register('move', {open: openMovement, resume: refreshLookup});
  face.register('count', {open: openAdvanced, resume: refreshLookup});
  face.register('basic', {open: openBasic});
})();