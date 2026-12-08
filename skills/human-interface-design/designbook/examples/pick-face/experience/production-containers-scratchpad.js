(() => {
  'use strict';

  const app = window.PickFace;
  const {items, bins, plates, stock, resolveItem, apply, entries} = app.warehouse;
  const titles = {consumption: 'Consumption', output: 'Output', assembly: 'Assembly Order', plates: 'License Plating', scratch: 'Scratchpad'};
  const production = [
    {code: 'PRO00068', item: 'P-410', qty: 4, bin: 'PROD-01', operations: [['10', 'Prepare'], ['20', 'Assemble'], ['30', 'Pack']], components: [['F-310', 'PROD-01', 4], ['W-330', 'A-02-03', 4]]},
    {code: 'PRO00069', item: 'L-220', qty: 2, bin: 'PROD-01', operations: [['10', 'Assemble'], ['20', 'Inspect']], components: [['F-310', 'PROD-01', 2]]},
  ];
  const assembly = [
    {code: 'ASM0076', item: 'A-510', qty: 2, bin: 'ASSY-01', components: [['H-210', 'ASSY-01', 2], ['F-310', 'ASSY-01', 6]]},
    {code: 'ASM0077', item: 'A-510', qty: 1, bin: 'ASSY-01', source: 'SO10420', shipment: 'SH000004', components: [['H-210', 'ASSY-01', 2], ['W-330', 'A-02-03', 1]]},
  ];
  const staged = new Map([...production, ...assembly].map(order => [order.code, []]));
  const outputPlates = new Map();
  let nextLine = 0;
  let nextPost = 0;
  let nextPlate = 1001;

  function el(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, action) {
    const node = el('button', label);
    node.type = 'button';
    if (action) node.addEventListener('click', action);
    return node;
  }

  const command = (label, action, shortcut) => ({label, action, shortcut});
  const close = command('Close', () => app.back());
  const upper = value => value.trim().toUpperCase();
  const amount = value => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 0;
  const error = message => app.status(Object.assign(el('span', message), {className: 'adj-error'}));
  const sum = (rows, quantity = row => row.qty) => rows.reduce((total, row) => total + quantity(row), 0);
  const matchesStock = (left, right) => left.item === right.item && left.lot === right.lot;
  const ownedPlates = () => Object.values(plates).filter(plate => plate.kind === 'plate' && !plate.unbuilt);

  function quantityOnPlates(bin, stockRow) {
    let packed = 0;
    for (const record of Object.values(plates)) {
      if (record.unbuilt || record.bin !== bin || !record.contents) continue;
      for (const row of record.contents) if (matchesStock(row, stockRow)) packed += row.qty;
    }
    return packed;
  }

  function box(className, ...parts) {
    const node = el('div');
    node.className = className;
    node.append(...parts);
    return node;
  }

  function facts(className, ...pairs) {
    return box(`wh-facts ${className}`, ...pairs.map(([label, value]) => {
      const row = el('div');
      row.append(el('strong', `${label}: `), document.createTextNode(value));
      return row;
    }));
  }

  function screen(title, menu, status, ...parts) {
    const node = el('section');
    node.className = 'adj-work';
    node.append(...parts);
    app.show({title, menu, status}, node);
  }

  function scan(handler, placeholder = 'Scan barcode') {
    const form = el('form');
    form.className = 'wh-toolbar adj-scan';
    const input = el('input');
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);
    input.autocomplete = 'off';
    input.spellcheck = false;
    const submit = el('button', 'Scan');
    let composing = false;
    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.stopPropagation();
        if (composing || event.isComposing) event.preventDefault();
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!composing && input.value.trim() && handler(upper(input.value), input) !== false) input.value = '';
    });
    form.append(input, submit);
    return {form, input};
  }

  function grid(headers, onSelect) {
    const table = el('table');
    const head = table.createTHead().insertRow();
    for (const name of headers) {
      const cell = el('th', name);
      cell.scope = 'col';
      head.append(cell);
    }
    const body = table.createTBody();
    const shell = box('adj-table', table);
    let rowButtons = new Map();
    return {
      shell,
      render(rows, active, empty = 'No entries.') {
        const next = new Map();
        const contents = [];
        for (const [key, ...values] of rows) {
          let first = rowButtons.get(key);
          let row = first?.closest('tr');
          if (!row) {
            row = el('tr');
            first = button(values[0], () => onSelect(key, first));
            row.insertCell().append(first);
            row.addEventListener('click', event => { if (event.target !== first) first.click(); });
            for (const value of values.slice(1)) row.insertCell().textContent = value;
          } else {
            first.textContent = values[0];
            values.slice(1).forEach((value, index) => { row.cells[index + 1].textContent = value; });
          }
          first.setAttribute('aria-label', values.filter(value => value !== '').join(' · '));
          contents.push(row);
          next.set(key, first);
        }
        if (!rows.length) {
          const row = el('tr');
          const cell = row.insertCell();
          cell.colSpan = headers.length;
          cell.append(box('adj-hint', empty));
          contents.push(row);
        }
        body.replaceChildren(...contents);
        rowButtons = next;
        this.select(active);
      },
      select(active) {
        for (const [key, control] of rowButtons) {
          control.closest('tr').classList.toggle('adj-selected', key === active);
          if (key === active) control.setAttribute('aria-current', 'true');
          else control.removeAttribute('aria-current');
        }
      },
      focus(key) { rowButtons.get(key)?.focus(); },
    };
  }

  function browse({id, records, headers, cells, prompt, open, match, actions = [], menu = [], initialStatus}) {
    const filter = el('input');
    filter.type = 'search';
    filter.placeholder = 'Filter';
    filter.setAttribute('aria-label', 'Filter');
    const table = grid(headers, (code, focus) => open(code, focus, refresh));
    function refresh() {
      const query = upper(filter.value);
      table.render(records().filter(row => !query || match(row, query)).map(row => [row.code, ...cells(row)]), null, 'No matching records.');
    }
    const scanner = scan((code, focus) => {
      const record = records().find(row => row.code === code);
      if (!record) { error(`${code} was not found in this list.`); return false; }
      open(code, focus, refresh);
      return true;
    });
    filter.addEventListener('input', refresh);
    refresh();
    screen(titles[id], [close, ...menu], initialStatus || prompt,
      box('wh-toolbar', filter), box('adj-hint', prompt), table.shell,
      box('adj-detail', scanner.form, ...actions));
    return refresh;
  }

  function editor(id, title, focus, options) {
    app.open(id, {returnFocus: focus, editor: {title, ...options}});
  }

  function fieldsEditor({title, summary, controls, accept, submit = 'OK', secondary = ['Cancel', () => app.back()]}) {
    const form = el('form');
    form.className = 'adj-editor';
    if (summary) form.append(typeof summary === 'string' ? el('p', summary) : summary);
    for (const [label, control] of controls) {
      const field = el('label', label);
      field.append(control);
      form.append(field);
    }
    const notice = el('p');
    notice.setAttribute('role', 'alert');
    const confirm = el('button', submit);
    form.append(notice, box('wh-actions', confirm, button(...secondary)));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const failure = accept();
      if (failure) notice.textContent = failure;
    });
    screen(title, [close], '', form);
    (controls[0]?.[1] || confirm).focus();
  }

  function field(type, value = '') {
    const input = el('input');
    input.type = type;
    input.value = value;
    input.autocomplete = 'off';
    if (type === 'number') { input.min = '0'; input.step = '1'; }
    return input;
  }

  function choices(options) {
    const input = el('select');
    for (const [value, label] of options) {
      const option = el('option', label);
      option.value = value;
      input.append(option);
    }
    return input;
  }

  function posted(type, order) {
    return entries().filter(event => event.details.type === type && event.details.document === order.code);
  }

  function orderLookup(id, records, context) {
    browse({id, records: () => records,
      headers: ['No.', 'Item No.', id === 'assembly' ? 'Assembly Policy' : 'Line No.'],
      cells: order => [order.code, order.item, id === 'assembly' ? (order.source ? 'To Order' : 'To Stock') : '10000'],
      match: (order, query) => order.code.includes(query),
      prompt: `Select or scan the ${id === 'assembly' ? 'Assembly' : 'Production'} Order to open.`, initialStatus: context.message,
      open: (code, returnFocus) => app.open(id, {order: records.find(order => order.code === code), returnFocus}),
    });
  }

  function inquiry(scope, value, returnFocus) {
    app.open(scope, {[scope]: value, returnFocus});
  }

  function componentDocument(id, order) {
    const forAssembly = id === 'assembly';
    const draft = staged.get(order.code);
    let selected = 0;
    let activeBin = '';
    const alreadyPosted = ([item, bin]) => sum(posted('consumption', order).flatMap(event => event.changes).filter(change => change.item === item && change.bin === bin), change => -change.delta);
    const outputQty = () => assemblyCompleted(order);
    const required = line => forAssembly ? line[2] * (order.qty - outputQty()) / order.qty : line[2] - alreadyPosted(line);
    const reserved = (line, excluded) => sum(draft.filter(row => row.line === line && row !== excluded));

    function editQuantity(line, focus, existing, returnView = refresh) {
      const [item, bin] = order.components[line];
      const quantity = field('number', existing?.qty ?? 1);
      const availableLots = app.warehouse.rows({item, bin}).map(row => [row.lot, `${row.lot} · ${row.qty} ${items[item].uom}`]);
      const lot = choices([['', 'Select lot'], ...availableLots]);
      if (existing) lot.value = existing.lot;
      editor(id, existing ? 'Change Quantity' : 'Quantity to Consume', focus, {
        summary: `${item} · ${items[item].description} · ${bin} · ${items[item].uom}`,
        controls: [...(items[item].lotTracked ? [['Lot No.', lot]] : []), ['Quantity', quantity]],
        accept() {
          const qty = amount(quantity.value);
          const lotNo = items[item].lotTracked ? lot.value : '';
          if (!qty) return 'Enter a positive whole quantity. Use Delete in the usage list to remove a staged entry.';
          if (items[item].lotTracked && !lotNo) return `Select a lot for ${item}.`;
          if (qty + reserved(line, existing) > required(order.components[line])) return 'Quantity exceeds the open component requirement.';
          const stagedForLot = sum(draft.filter(row => row !== existing && row.bin === bin && matchesStock(row, {item, lot: lotNo})));
          if (qty + stagedForLot > stock(item, bin, lotNo)) return `Not enough ${item}${lotNo ? ` (${lotNo})` : ''} in ${bin}.`;
          if (existing) Object.assign(existing, {qty, lot: lotNo});
          else draft.push({id: ++nextLine, line, item, bin, lot: lotNo, qty});
          app.back();
          returnView();
          app.status(`${qty} ${items[item].uom} recorded for ${item}. ${returnView === refresh ? nextScan() : 'Stock unchanged until posting.'}`);
        },
      });
    }

    function showUsage(focus) {
      app.open(id, {returnFocus: focus, view: () => {
        let chosen = draft[0]?.id;
        const table = grid(['Item No.', 'Bin', 'Lot No.', 'Quantity', 'UOM'], key => { chosen = key; table.select(key); });
        const row = () => draft.find(entry => entry.id === chosen);
        function refreshUsage() {
          if (!row()) chosen = draft[0]?.id;
          table.render(draft.map(entry => [entry.id, entry.item, entry.bin, entry.lot, entry.qty, items[entry.item].uom]), chosen, 'No staged usage. Scan components on the BOM.');
          modify.disabled = remove.disabled = !row();
        }
        const change = focus => { if (row()) editQuantity(row().line, focus, row(), () => { refresh(); refreshUsage(); table.focus(chosen); }); };
        const deleteRow = focus => {
          const entry = row();
          if (!entry) return;
          editor(id, 'Delete Usage', focus, {summary: `Remove ${entry.qty} ${items[entry.item].uom} of ${entry.item} from ${order.code}?`, controls: [], submit: 'Delete', accept() {
            draft.splice(draft.indexOf(entry), 1);
            app.back();
            refresh();
            refreshUsage();
            table.focus(chosen);
            app.status('Staged entry deleted. Stock unchanged.');
          }});
        };
        const modify = button('Change Quantity', event => change(event.currentTarget));
        const remove = button('Delete', event => deleteRow(event.currentTarget));
        refreshUsage();
        screen(forAssembly ? 'Component Usage' : 'Consumption Usage', [close, command('Change Quantity', () => change(modify)), command('Delete', () => deleteRow(remove))], 'Staged usage · not posted',
          facts('adj-header', ['No.', order.code]), table.shell, box('wh-actions adj-detail', modify, remove));
      }});
    }

    function postConsumption(focus) {
      if (!draft.length) { error('No consumption is staged.'); return; }
      const preview = el('ul');
      for (const row of draft) preview.append(el('li', `${row.item} · ${row.bin}${row.lot ? ` · ${row.lot}` : ''} · −${row.qty} ${items[row.item].uom}`));
      const idForPost = `consumption:${order.code}:${++nextPost}`;
      editor(id, 'Post Consumption', focus, {summary: box('', el('p', `Post staged usage for ${order.code}? On-hand stock will decrease.`), preview), controls: [], submit: 'Post', accept() {
        const outcome = apply(idForPost, draft.map(({item, bin, lot, qty}) => ({item, bin, lot, delta: -qty})), {type: 'consumption', document: order.code, source: order.code});
        if (!outcome.ok) return outcome.error;
        draft.length = 0;
        app.back();
        app.back();
        app.status(`${order.code} consumption posted · journal ${outcome.sequence}.`);
      }});
    }

    function output(focus) {
      if (outputQty() === order.qty) return;
      const quantity = field('number', Math.min(1, order.qty - outputQty()));
      const lot = field('text');
      const idForPost = `assembly:${order.code}:${++nextPost}`;
      editor(id, 'Assembly Output', focus, {
        summary: `${order.code} · ${order.item} ${items[order.item].description} → ${order.bin}`,
        controls: [['Quantity', quantity], ...(items[order.item].lotTracked ? [['Lot No.', lot]] : [])], submit: 'Post Output',
        accept() {
          const qty = amount(quantity.value);
          if (!qty || qty > order.qty - outputQty()) return `Enter a quantity between 1 and ${order.qty - outputQty()}.`;
          const tracking = upper(lot.value);
          if (items[order.item].lotTracked && !tracking) return 'Enter a finished-item lot.';
          const allocation = allocateAssembly(order, qty);
          if (allocation.error) return allocation.error;
          const changes = [...allocation.componentChanges, {item: order.item, bin: order.bin, lot: tracking, delta: qty}];
          const outcome = apply(idForPost, changes, {type: 'assembly-output', document: order.code, source: order.code, item: order.item, qty, tracking});
          if (!outcome.ok) return outcome.error;
          takeAllocation(draft, allocation.lines);
          app.back();
          app.back();
          app.status(`${order.code}: posted ${qty} ${items[order.item].uom} of ${order.item} · journal ${outcome.sequence}.`);
        },
      });
    }

    function nextScan() { return activeBin ? `Scan Item. Bin: ${activeBin}` : 'Scan Bin'; }
    const scanner = scan((code, focus) => {
      const bin = code.replace(/^%B%/, '');
      if (Object.hasOwn(bins, bin)) {
        if (!order.components.some(part => part[1] === bin)) { error(`${bin} is not a component bin on ${order.code}. ${nextScan()}`); return false; }
        activeBin = bin;
        refresh();
        app.status(nextScan());
        return true;
      }
      if (!activeBin) { error('Scan the component bin first.'); return false; }
      const item = resolveItem(code)?.code;
      const line = order.components.findIndex(part => part[0] === item && part[1] === activeBin);
      if (line < 0) { error(`${code} is not a component in ${activeBin}. ${nextScan()}`); return false; }
      selected = line;
      refresh();
      editQuantity(line, focus);
      return true;
    });
    const table = grid(forAssembly ? ['Bin', 'Item No.', 'Open Qty.', 'UOM'] : ['Item No.', 'Bin', 'Open', 'Used', 'UOM'], key => {
      selected = key;
      table.select(key);
      updateDetail();
    });
    const header = box('');
    const detail = box('');
    const change = button('Change Quantity', () => {
      const recorded = draft.filter(row => row.line === selected);
      if (recorded.length > 1) showUsage(change);
      else editQuantity(selected, change, recorded[0]);
    });
    const usage = button(forAssembly ? 'Component Usage' : 'Show Usage', event => showUsage(event.currentTarget));
    const commit = button(forAssembly ? 'Output' : 'Post', event => (forAssembly ? output : postConsumption)(event.currentTarget));
    const print = button('Item Label', () => {
      const event = posted('assembly-output', order).at(-1);
      if (event) outputLabel(id, print, event.details);
    });
    function updateDetail() {
      const [item, bin] = order.components[selected];
      const tracking = draft.filter(row => row.line === selected && row.lot);
      detail.replaceChildren(facts('adj-header', ['Component', items[item].description], ['Source Bin', bin], ['Qty. to Consume', `${reserved(selected)} ${items[item].uom}`],
        ...(tracking.length ? [['Lot No.', tracking.map(row => `${row.lot} · ${row.qty}`).join(', ')]] : [])));
    }
    function refresh() {
      const state = order.source ? [['Policy', 'Assemble to Order'], ['Source', `${order.source} · ${order.shipment}`]] : [];
      if (order.source) state.push(['Shipment', order.shipped ? 'Posted' : allocateAssembly(order, order.qty).error ? 'Components required' : 'Ready · output at shipping']);
      header.replaceChildren(facts('adj-header', ['No.', order.code], ['Item No.', `${order.item} · ${items[order.item].description}`],
        ...(forAssembly ? [['Remaining', order.qty - outputQty()]] : [['BOM', 'Enforce Quantity']]), ...state));
      table.render(order.components.map((part, line) => {
        const [item, bin] = part;
        const used = reserved(line);
        const open = required(part) - used;
        return forAssembly ? [line, bin, item, open, items[item].uom] : [line, item, bin, open, used, items[item].uom];
      }), selected);
      updateDetail();
      change.disabled = forAssembly && outputQty() === order.qty;
      scanner.input.disabled = change.disabled;
      scanner.form.lastElementChild.disabled = change.disabled;
      commit.disabled = forAssembly ? !!order.source || outputQty() === order.qty : !draft.length;
      print.disabled = !forAssembly || !!order.source || outputQty() === 0;
    }
    refresh();
    const menu = [close];
    if (!forAssembly || !order.source) menu.push(command(forAssembly ? 'Output' : 'Post', () => commit.click(), forAssembly ? 'F11' : undefined));
    menu.push(command('Change Quantity', () => change.click(), 'Enter'));
    menu.push(command('Item Inquiry', () => inquiry('item', forAssembly ? order.item : order.components[selected][0], change)),
      command('Bin Inquiry', () => inquiry('bin', activeBin || order.components[selected][1], scanner.input)));
    menu.push(command(usage.textContent, () => usage.click()), command('Enter Bin / Item', () => scanner.input.focus()));
    if (forAssembly && !order.source) menu.push(command('Item Label', () => print.click()));
    screen(forAssembly ? titles[id] : 'Consumption BOM', menu, nextScan(), header, table.shell,
      box('adj-detail', detail, scanner.form, box('wh-actions', change, usage, ...(order.source ? [] : [commit]), ...(forAssembly && !order.source ? [print] : []))));
  }

  function assemblyCompleted(order) {
    return order.source ? (order.shipped ? order.qty : 0) : sum(posted('assembly-output', order), event => event.details.qty);
  }

  function allocateAssembly(order, quantity) {
    const draft = staged.get(order.code);
    const lines = [];
    for (const [line, [item, , total]] of order.components.entries()) {
      let need = total * quantity / order.qty;
      for (const row of draft) {
        if (row.line !== line || need === 0) continue;
        const qty = Math.min(need, row.qty);
        lines.push({row, qty});
        need -= qty;
      }
      if (need > 0) return {error: `${item}: record ${need} more ${items[item].uom} of consumption before ${order.source ? 'shipping' : 'output'}.`};
    }
    const componentChanges = lines.map(({row: {item, bin, lot}, qty}) => ({item, bin, lot, delta: -qty}));
    return {lines, componentChanges};
  }

  function takeAllocation(draft, lines) {
    for (const {row, qty} of lines) {
      row.qty -= qty;
      if (!row.qty) draft.splice(draft.indexOf(row), 1);
    }
  }

  app.assembleToOrder = source => {
    const order = assembly.find(candidate => candidate.source === source);
    if (!order) return undefined;
    if (order.shipped) return {error: `${order.code} was already shipped.`};
    const allocation = allocateAssembly(order, order.qty);
    if (allocation.error) return {error: `${order.code}: ${allocation.error}`};
    return {document: order.code, item: order.item, qty: order.qty, tracking: '', componentChanges: allocation.componentChanges,
      markShipped() {
        if (order.shipped) return;
        takeAllocation(staged.get(order.code), allocation.lines);
        order.shipped = true;
      },
    };
  };

  function outputDocument(order) {
    const id = 'output';
    const final = order.operations.at(-1)[0];
    let selected = order.operations[0][0];
    const processed = operation => sum(posted('production-output', order).filter(event => event.details.operation === operation), event => event.details.qty);
    const table = grid(['Operation No.', 'Remaining', 'Output', 'UOM'], key => { selected = key; table.select(key); updateOperation(); });
    const detail = box('');
    const action = button('Output', () => output(action));
    const plating = button('Start License Plate', () => togglePlate(plating));
    const plateCommand = command(plating.textContent, () => plating.click());
    const label = button('Item Label', () => {
      const event = posted('production-output', order).findLast(entry => entry.details.operation === final);
      if (event) outputLabel(id, label, event.details);
    });

    const scanPrompt = () => {
      const plate = outputPlates.get(order.code);
      return `Select the operation to output.${plate ? ` Add to LP: ${plate.code}` : ''}`;
    };
    function updateOperation() {
      const plate = outputPlates.get(order.code);
      plating.textContent = plate ? 'Stop License Plate' : 'Start License Plate';
      plateCommand.label = plating.textContent;
      const name = order.operations.find(([code]) => code === selected)[1];
      detail.replaceChildren(facts('adj-header', ['Operation', `${selected} · ${name}`],
        ['Records', selected === final ? `Finished goods → ${order.bin}` : 'Routing progress · no stock change']));
      action.disabled = processed(selected) === order.qty;
      label.disabled = processed(final) === 0;
    }
    function refresh() {
      table.render(order.operations.map(([code]) => [code, code, order.qty - processed(code), processed(code), items[order.item].uom]), selected);
      updateOperation();
    }

    function output(focus) {
      const operation = selected;
      const lastOperation = operation === final;
      const remaining = order.qty - processed(operation);
      const plate = lastOperation ? outputPlates.get(order.code) : undefined;
      const trackingNeeded = lastOperation && items[order.item].lotTracked;
      const quantity = field('number', 1);
      const lot = field('text', trackingNeeded ? `${order.code}-${processed(operation) + 1}` : '');
      const idForPost = `output:${order.code}:${++nextPost}`;
      editor(id, 'Output Quantity', focus, {
        summary: `${order.code} · Operation ${operation} · ${lastOperation ? `${order.item} → ${order.bin}${plate ? ` · ${plate.code}` : ''}` : 'Routing progress only'}`,
        controls: [['Quantity', quantity], ...(trackingNeeded ? [['Lot No.', lot]] : [])], submit: 'Post Output',
        accept() {
          const qty = amount(quantity.value);
          if (!qty || qty > remaining) return `Enter a quantity between 1 and ${remaining}.`;
          const tracking = upper(lot.value);
          if (trackingNeeded && !tracking) return 'Enter a lot number.';
          const changes = lastOperation ? [{item: order.item, bin: order.bin, lot: tracking, delta: qty}] : [];
          const outcome = apply(idForPost, changes, {type: 'production-output', document: order.code, source: order.code, item: order.item, operation, qty, tracking, plate: plate?.code});
          if (!outcome.ok) return outcome.error;
          if (plate) addPlateContents(plate, {item: order.item, lot: tracking, qty});
          app.back();
          refresh();
          (action.disabled ? plating : action).focus();
          const result = lastOperation ? `${qty} ${items[order.item].uom} received in ${order.bin} · journal ${outcome.sequence}.` : `Operation ${operation}: ${qty} recorded · no stock change.`;
          app.status(`${result} ${scanPrompt()}`);
        },
      });
    }

    function togglePlate(focus) {
      const current = outputPlates.get(order.code);
      if (current) {
        stopPlate(id, current, focus, () => { outputPlates.delete(order.code); refresh(); });
        return;
      }
      const eligible = ownedPlates().filter(plate => plate.bin === order.bin && !plate.building &&
        ((!plate.sourceNo && !plate.contents?.length) || plate.sourceNo === order.code));
      const selection = choices([['', 'Create new license plate'], ...eligible.map(plate => [plate.code, `Reopen ${plate.code}`])]);
      editor(id, 'Start License Plate', focus, {summary: `${order.code} · ${order.bin}`, controls: [['License Plate', selection]], accept() {
        const plate = selection.value ? plates[selection.value] : newPlate(order.bin, 'Production Output', order.code);
        Object.assign(plate, {building: true, sourceDocument: 'Production Output', sourceNo: order.code});
        outputPlates.set(order.code, plate);
        app.back();
        refresh();
        app.status(scanPrompt());
      }});
    }

    refresh();
    screen(titles[id], [close, command('Output', () => action.click(), 'Enter'), plateCommand,
      command('Item Label', () => label.click()), command('Item Inquiry', () => inquiry('item', order.item, action))], scanPrompt(),
      facts('adj-header', ['No.', order.code], ['Item No.', order.item], ['Description', items[order.item].description]), table.shell,
      box('adj-detail', detail, box('wh-actions', action, plating, label)));
  }

  function newPlate(bin, sourceDocument, sourceNo) {
    let code;
    do { code = `LP-${++nextPlate}`; } while (Object.hasOwn(plates, code));
    return plates[code] = {id: code, code, kind: 'plate', bin, sourceDocument, sourceNo, contents: [], building: false};
  }

  function addPlateContents(plate, addition) {
    const contents = plate.contents ??= [];
    const row = contents.find(entry => matchesStock(entry, addition));
    if (row) row.qty += addition.qty;
    else contents.push(addition);
  }

  function labelPreview(id, focus, code, rows, headers) {
    const list = el('ul');
    for (const row of rows) list.append(el('li', row.map((value, index) => `${headers[index]}: ${value}`).join(' · ')));
    editor(id, 'Label Preview', focus, {summary: box('', el('h2', code), list, el('p', 'Preview only · no printer connected.')), controls: [], submit: 'Done', accept() { app.back(); }});
  }

  function outputLabel(id, focus, {item, tracking, qty}) {
    labelPreview(id, focus, `${item} · ${items[item].description}`, [[tracking || '—', qty, items[item].uom]], ['Lot No.', 'Quantity', 'UOM']);
  }

  function plateLabel(plate, id, focus) {
    labelPreview(id, focus, plate.code, (plate.contents || []).map(row => [row.item, row.lot || '—', row.qty, items[row.item].uom]), ['Item No.', 'Lot No.', 'Quantity', 'UOM']);
  }

  function stopPlate(id, plate, focus, after) {
    function finish(print) {
      plate.building = false;
      app.back();
      after();
      app.status(`${plate.code} closed · ${sum(plate.contents || [])} PCS.`);
      if (print) plateLabel(plate, id, focus);
    }
    editor(id, 'Confirm', focus, {summary: `${plate.code} · ${plate.bin}. Do you want to print the LP Label?`, controls: [],
      submit: 'Yes', accept: () => finish(true), secondary: ['No', () => finish(false)]});
  }

  function plateLookup(context) {
    const id = 'plates';
    const list = () => Object.values(plates).filter(plate => !plate.unbuilt && (!context.bin || context.bin === plate.bin) &&
      (!context.item || plate.contents?.some(row => row.item === context.item)));
    const create = button('Start License Plate', () => {
      const bin = field('text', context.bin || '');
      editor(id, 'Start License Plate', create, {summary: 'Scan the bin where the items are already on hand.', controls: [['Bin Code', bin]], accept() {
        const code = upper(bin.value).replace(/^%B%/, '');
        if (!Object.hasOwn(bins, code) || bins[code].blocked) return 'Scan an available bin.';
        const plate = newPlate(code);
        plate.building = true;
        app.back();
        openNewPlate(plate);
      }});
    });
    function openNewPlate(plate) {
      refreshList();
      app.open(id, {record: plate, refreshList, returnFocus: create});
    }
    const refreshList = browse({id, records: list, headers: ['No.', 'Source Document', 'Source No.', 'Bin Code'],
      cells: plate => [plate.code, plate.sourceDocument || (plate.kind === 'tote' ? 'Tote' : ''), plate.sourceNo || plate.toteSource || '', plate.bin],
      match: (plate, query) => [plate.code, plate.sourceNo, plate.toteSource, plate.bin].some(value => value?.includes(query)),
      prompt: `Select or scan the License Plate to open.${context.bin ? ` Bin: ${context.bin}.` : ''}${context.item ? ` Item: ${context.item}.` : ''}`,
      open: (code, returnFocus, refresh) => app.open(id, {record: plates[code], refreshList: refresh, returnFocus}),
      actions: [create], menu: [command('Start License Plate', () => create.click())],
    });
  }

  function plateDocument(plate, refreshList) {
    const id = 'plates';
    const isTote = plate.kind === 'tote';
    const sourceWorkspace = isTote ? 'Pick and Ship'
      : plate.shipment ? `shipment ${plate.shipment}`
      : plate.sourceDocument === 'Receipt' && plate.bin === 'RECV-01' ? `Put-Away for ${plate.sourceNo}`
      : plate.building && plate.sourceDocument === 'Production Output' ? `Output for ${plate.sourceNo}`
      : '';
    let selected = 0;
    const rows = () => plate.contents || [];
    const header = box('');
    const detail = box('');
    const table = grid(['No.', 'Quantity', 'UOM', 'Lot No.'], key => { selected = key; table.select(key); refreshDetail(); });
    const build = button('Reopen License Plate', () => toggleBuild(build));
    const move = button('Move Plate', () => movePlate(move));
    const partial = button('Use Partial Plate', () => usePartial(partial));
    const scanner = scan((code, focus) => {
      if (Object.hasOwn(plates, code) && !plates[code].unbuilt) {
        if (code !== plate.code) app.open(id, {record: plates[code], refreshList, returnFocus: focus});
        else app.status(`${code} · ${plate.bin}`);
        return true;
      }
      if (sourceWorkspace || !plate.building) {
        error(sourceWorkspace ? `Manage this container in ${sourceWorkspace}.` : 'Scan a license plate label, or reopen this plate to add items.');
        return false;
      }
      const item = resolveItem(code);
      if (!item) { error(`${code} is not an item.`); return false; }
      packItem(item, focus);
      return true;
    });

    function refreshDetail() {
      const row = rows()[selected];
      detail.replaceChildren(facts('adj-header', ['Selected Item', row ? items[row.item].description : '—'],
        ['Contents', plate.unbuilt ? 'Unbuilt' : plate.building ? 'Building' : isTote ? 'Reusable tote' : 'Closed']));
    }

    function refresh() {
      selected = Math.max(0, Math.min(selected, rows().length - 1));
      header.replaceChildren(facts('adj-header', ['No.', plate.code], ['Source No.', plate.sourceNo || plate.toteSource || '—'], ['Bin', plate.bin]));
      table.render(rows().map((row, index) => [index, row.item, row.qty, items[row.item].uom, row.lot]), selected, 'No items assigned to this container.');
      build.textContent = plate.building ? 'Stop License Plate' : 'Reopen License Plate';
      build.disabled = plate.unbuilt || !!sourceWorkspace;
      move.disabled = partial.disabled = !!sourceWorkspace || plate.building || !rows().length || plate.unbuilt;
      scanner.input.placeholder = plate.building && !build.disabled ? 'Scan item or plate' : 'Scan license plate';
      scanner.input.setAttribute('aria-label', scanner.input.placeholder);
      refreshDetail();
    }

    function toggleBuild(focus) {
      if (build.disabled) return;
      if (plate.building) stopPlate(id, plate, focus, refresh);
      else {
        plate.building = true;
        refresh();
        scanner.input.focus();
        app.status(`Building ${plate.code}. Scan an item in ${plate.bin}.`);
      }
    }

    function packItem(item, focus) {
      if (build.disabled || isTote) { error('Manage this container in its source workspace.'); return; }
      const quantity = field('number', 1);
      const candidates = app.warehouse.rows({item: item.code, bin: plate.bin});
      const lot = choices([['', 'Select lot'], ...candidates.map(row => [row.lot, row.lot])]);
      editor(id, 'Add to License Plate', focus, {summary: `${plate.code} · ${plate.bin} · ${item.code} ${item.description}`, controls: [...(item.lotTracked ? [['Lot No.', lot]] : []), ['Quantity', quantity]], accept() {
        const qty = amount(quantity.value);
        if (!qty) return 'Enter a positive whole quantity.';
        if (item.lotTracked && !lot.value) return 'Select an on-hand lot.';
        const addition = {item: item.code, lot: item.lotTracked ? lot.value : '', qty};
        const free = Math.max(0, stock(addition.item, plate.bin, addition.lot) - quantityOnPlates(plate.bin, addition));
        if (qty > free) return `Only ${free} ${item.uom} are available to pack in ${plate.bin}.`;
        addPlateContents(plate, addition);
        app.back();
        selected = rows().findIndex(row => matchesStock(row, addition));
        refresh();
        refreshList?.();
        app.status(`${qty} ${item.uom} added to ${plate.code}. Stock unchanged.`);
      }});
    }

    function destination(value) {
      const bin = upper(value).replace(/^%B%/, '');
      if (!Object.hasOwn(bins, bin) || bins[bin].blocked) return {error: 'Scan an available destination bin.'};
      if (bin === plate.bin) return {error: `Scan a destination other than ${plate.bin}.`};
      return {bin};
    }

    function transfer(used, target, mode) {
      for (const row of used) {
        const packed = quantityOnPlates(plate.bin, row);
        if (stock(row.item, plate.bin, row.lot) < packed) {
          return {ok: false, error: `${row.item} no longer matches the packed stock in ${plate.bin}. Check License Plate and Bin Inquiry.`};
        }
      }
      return apply(`plate:${plate.code}:${++nextPost}`, used.flatMap(({item, lot, qty}) => [
        {item, lot, bin: plate.bin, delta: -qty}, {item, lot, bin: target, delta: qty},
      ]), {type: 'plate-move', document: plate.code, source: plate.sourceNo || plate.code, mode, from: plate.bin, to: target});
    }

    function movePlate(focus) {
      if (move.disabled) return;
      const input = field('text');
      editor(id, 'Move License Plate', focus, {summary: `${plate.code} · all ${sum(rows())} PCS from ${plate.bin}`, controls: [['Destination Bin', input]], submit: 'Move Plate', accept() {
        const target = destination(input.value);
        if (target.error) return target.error;
        const outcome = transfer(rows(), target.bin, 'whole');
        if (!outcome.ok) return outcome.error;
        plate.bin = target.bin;
        app.back();
        refresh();
        refreshList?.();
        app.status(`${plate.code} moved to ${plate.bin} · journal ${outcome.sequence}.`);
      }});
    }

    function usePartial(focus) {
      if (partial.disabled) return;
      const input = field('text');
      const mode = choices([['remove-used', 'Remove Used Portion'], ['new', 'Create New License Plate for remainder'],
        ['remove-excess', 'Remove Excess'], ['unbuild', 'Unbuild License Plate']]);
      const quantities = rows().map((row, index) => field('number', index === selected ? Math.min(1, row.qty) : 0));
      editor(id, 'Use Partial License Plate', focus, {
        summary: `${plate.code} · ${plate.bin}. Used items move to the destination. Unused items stay here.`,
        controls: [...rows().map((row, index) => [`${row.item}${row.lot ? ` · ${row.lot}` : ''} (${row.qty} ${items[row.item].uom} on plate)`, quantities[index]]), ['Handling', mode], ['Destination Bin', input]], submit: 'Move Used Quantity',
        accept() {
          const target = destination(input.value);
          if (target.error) return target.error;
          const used = [];
          const unused = [];
          for (const [index, row] of rows().entries()) {
            const qty = Number(quantities[index].value);
            if (!Number.isSafeInteger(qty) || qty < 0 || qty > row.qty) return `${row.item}: enter a quantity between 0 and ${row.qty}.`;
            if (qty) used.push({...row, qty});
            if (row.qty > qty) unused.push({...row, qty: row.qty - qty});
          }
          if (!used.length || !unused.length) return 'Select part of the plate. Use Move Plate to move all contents.';
          const outcome = transfer(used, target.bin, mode.value);
          if (!outcome.ok) return outcome.error;
          const origin = plate.bin;
          let result;
          switch (mode.value) {
            case 'remove-used': plate.contents = unused; result = `${plate.code} stays in ${origin} with the remainder`; break;
            case 'new': {
              const remainder = newPlate(origin, plate.sourceDocument, plate.sourceNo);
              remainder.contents = unused;
              plate.contents = used;
              plate.bin = target.bin;
              result = `Remainder on ${remainder.code} in ${origin}`;
              break;
            }
            case 'remove-excess': plate.contents = used; plate.bin = target.bin; result = `Remainder left loose in ${origin}`; break;
            case 'unbuild': plate.contents = []; plate.unbuilt = true; result = `${plate.code} unbuilt; remainder left loose in ${origin}`; break;
          }
          app.back();
          refresh();
          refreshList?.();
          app.status(`${sum(used)} PCS moved to ${target.bin}. ${result} · journal ${outcome.sequence}.`);
        },
      });
    }

    refresh();
    const menu = isTote ? [close] : [close, command('Reopen / Stop License Plate', () => build.click()),
      command('Move Plate', () => move.click()), command('Use Partial Plate', () => partial.click()),
      command('Print Label', () => { if (!plate.unbuilt) plateLabel(plate, id, scanner.input); })];
    const status = sourceWorkspace ? `Container custody is handled in ${sourceWorkspace}.`
      : plate.building ? `Building ${plate.code}. Scan an item in ${plate.bin}.`
      : `Scan a plate to read it. Current bin: ${plate.bin}.`;
    screen(titles[id], menu, status, header, table.shell,
      box('adj-detail', detail, scanner.form, ...(isTote ? [] : [box('wh-actions', build, move, partial)])));
  }

  const scratchKey = 'pick-face.scratchpad.v1';
  const categories = ['Receiving', 'Shipping', 'Consumption', 'Pick', 'Put', 'Move', 'Other', 'Inventory Count'];
  function loadScratchpad() {
    try {
      const stored = localStorage.getItem(scratchKey);
      if (stored) return JSON.parse(stored);
    } catch {
      // A file-based browser can deny persistent storage. The device queue still works for this session.
    }
    return {pending: [], sent: [], last: null, sequence: 0};
  }
  const scratchpad = loadScratchpad();
  function saveScratchpad() {
    try { localStorage.setItem(scratchKey, JSON.stringify(scratchpad)); }
    catch { return ' Kept for this session; device storage is unavailable.'; }
    return '';
  }

  function scratchDocument() {
    const id = 'scratch';
    let selected = scratchpad.pending[0]?.id;
    const row = () => scratchpad.pending.find(entry => entry.id === selected);
    const table = grid(['Category', 'Document', 'Bin', 'Item Barcode', 'Qty.'], key => {
      selected = key;
      table.select(key);
      updateDetail();
    });
    const add = button('Add', () => editEntry(add));
    const modify = button('Modify', () => { if (row()) editEntry(modify, row()); });
    const remove = button('Delete', () => deleteEntry(remove));
    const send = button('Send', () => sendEntries(send));
    const log = button('Sent Log', () => showSent(log));
    const detail = box('');

    function updateDetail() {
      detail.replaceChildren(facts('adj-header', ['On device', `${scratchpad.pending.length} unsent`], ['Sent Log', scratchpad.sent.length],
        ...(row() ? [['Comment', row().comment || '—']] : [])));
    }
    function refresh() {
      if (!row()) selected = scratchpad.pending[0]?.id;
      table.render(scratchpad.pending.map(entry => [entry.id, entry.category, entry.document, entry.bin, entry.item, entry.qty]), selected, 'No unsent entries.');
      modify.disabled = remove.disabled = !row();
      send.disabled = scratchpad.pending.length === 0;
      updateDetail();
    }

    function editEntry(focus, existing) {
      const sameJob = !existing && scratchpad.last;
      const category = choices(categories.map(name => [name, name]));
      category.value = existing?.category || scratchpad.last?.category || 'Other';
      const doc = field('text', existing?.document || scratchpad.last?.document || '');
      const bin = field('text', existing?.bin || '');
      const item = field('text', existing?.item || '');
      const quantity = field('number', existing?.qty ?? 1);
      const comment = el('textarea');
      comment.rows = 2;
      comment.value = existing?.comment || '';
      editor(id, existing ? 'Modify Entry' : 'Add Entry', focus, {
        summary: sameJob ? `${scratchpad.last.category} · ${scratchpad.last.document}` : 'Unsent entries remain on this device.',
        controls: [...(sameJob ? [] : [['Category', category], ['Document No.', doc]]), ['Bin Code', bin], ['Item Barcode', item], ['Quantity', quantity], ['Comment', comment]], submit: 'Save Entry',
        accept() {
          const document = upper(doc.value);
          const qty = Number(quantity.value);
          if (!document || !bin.value.trim() || !item.value.trim()) return 'Enter document, bin and item barcode.';
          if (quantity.value === '' || !Number.isSafeInteger(qty) || qty < 0) return 'Enter a whole quantity of zero or more.';
          const values = {category: category.value, document, bin: upper(bin.value), item: item.value.trim(), qty, comment: comment.value.trim()};
          if (existing) Object.assign(existing, values);
          else {
            scratchpad.pending.push({...values, id: ++scratchpad.sequence});
            scratchpad.last = {category: values.category, document};
          }
          selected = existing?.id ?? scratchpad.sequence;
          const storage = saveScratchpad();
          app.back();
          refresh();
          table.focus(selected);
          app.status(`Entry saved on this device.${storage}`);
        },
      });
    }

    function deleteEntry(focus) {
      const entry = row();
      if (!entry) return;
      editor(id, 'Delete Entry', focus, {summary: `Delete the unsent entry for ${entry.item} on ${entry.document}?`, controls: [], submit: 'Delete', accept() {
        scratchpad.pending.splice(scratchpad.pending.indexOf(entry), 1);
        const storage = saveScratchpad();
        app.back();
        refresh();
        if (row()) table.focus(selected);
        else add.focus();
        app.status(`Unsent entry deleted.${storage}`);
      }});
    }

    function sendEntries(focus) {
      if (send.disabled) return;
      const count = scratchpad.pending.length;
      editor(id, 'Send Scratchpad Entries', focus, {summary: `Move ${count} ${count === 1 ? 'entry' : 'entries'} to the local Sent Log? Nothing leaves this device or posts to inventory.`, controls: [], submit: 'Send', accept() {
        const batch = ++scratchpad.sequence;
        for (const entry of scratchpad.pending) scratchpad.sent.push({...entry, batch});
        scratchpad.pending.length = 0;
        scratchpad.last = null;
        const storage = saveScratchpad();
        app.back();
        refresh();
        log.focus();
        app.status(`${count} moved to Sent Log · batch ${batch}. No transmission or stock change.${storage}`);
      }});
    }

    function showSent(focus) {
      app.open(id, {returnFocus: focus, view: () => {
        const notes = box('adj-detail');
        const sent = grid(['Batch', 'Category', 'Document', 'Bin', 'Item', 'Qty.'], key => {
          sent.select(key);
          const entry = scratchpad.sent.find(item => item.id === key);
          notes.replaceChildren(facts('adj-header', ['Comment', entry.comment || '—']));
        });
        sent.render(scratchpad.sent.map(entry => [entry.id, `#${entry.batch}`, entry.category, entry.document, entry.bin, entry.item, entry.qty]), null, 'No sent entries.');
        screen('Scratchpad Sent Log', [close], 'Local handoff log · not processed in Business Central.', sent.shell, notes);
      }});
    }

    refresh();
    const newJob = button('New Entry Group', () => {
      scratchpad.last = null;
      const storage = saveScratchpad();
      app.status(`Next entry begins a new category and document.${storage}`);
      add.focus();
    });
    screen(titles[id], [close, command('Add', () => add.click()), command('Modify', () => modify.click()), command('Delete', () => remove.click()),
      command('Send', () => send.click()), command('Sent Log', () => log.click()), command('New Entry Group', () => newJob.click())], 'Offline capture · unsent entries stay on this device.',
      table.shell, box('adj-detail', detail, box('wh-actions', add, modify, remove, send, log)));
  }

  const routes = {
    consumption: context => context.order ? componentDocument('consumption', context.order) : orderLookup('consumption', production, context),
    output: context => context.order ? outputDocument(context.order) : orderLookup('output', production, context),
    assembly: context => context.order ? componentDocument('assembly', context.order) : orderLookup('assembly', assembly, context),
    plates: context => {
      const plate = context.record || (context.plate && Object.hasOwn(plates, context.plate) ? plates[context.plate] : undefined);
      if (plate) plateDocument(plate, context.refreshList);
      else plateLookup(context);
    },
    scratch: scratchDocument,
  };
  for (const [id, open] of Object.entries(routes)) {
    app.register(id, {open(context = {}) {
      if (context.editor) fieldsEditor(context.editor);
      else if (context.view) context.view();
      else open(context);
    }});
  }
})();
