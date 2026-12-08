(() => {
  'use strict';

  const app = window.PickFace;
  const {items, bins, plates, resolveItem, assignBarcode, stock, apply} = app.warehouse;
  const staging = 'RECV-01';
  const orders = [
    {no: 'PO10052', receipt: 'RE000102', firstPutaway: 'PU000003', vendor: 'Northline Lighting', reference: 'VS-5142', due: 'Dec 06', released: true, lines: [['L-220', 6, 'A-02-03', 'L220-2501', 6]]},
    {no: 'PO10053', vendor: 'Northline Lighting', reference: 'VS-5160', due: 'Dec 07', released: true, lines: [['F-310', 8, 'A-02-03'], ['W-330', 4, 'B-02-01', 'W330-03']]},
    {no: 'TO10014', vendor: '', reference: 'WEST-422', due: 'Dec 07', released: true, lines: [['H-210', 10, 'A-01-01']]},
    {no: 'PO10054', vendor: 'Harbor Office Supply', reference: 'VS-818', due: 'Dec 09', released: false, lines: [['C-100', 4, 'A-01-01']]},
  ];
  const receipts = new Map();
  const putaways = new Map();
  const hideCompleted = {receive: false, putaway: false};
  let nextReceipt = 103;
  let nextPutaway = 4;
  let nextPlacement = 1;

  function receiptFor(order) {
    if (receipts.has(order.no)) return receipts.get(order.no);
    const id = order.receipt ?? `RE${String(nextReceipt++).padStart(6, '0')}`;
    const record = {id, order, posts: 0, damageReports: [], lines: order.lines.map(([item, ordered, bin, expectedLot, carton], index) => (
      {id: `${id}/${index + 1}`, item, ordered, bin, expectedLot, carton, received: 0, draft: []}
    ))};
    receipts.set(order.no, record);
    return record;
  }

  receiptFor(orders[0]);

  function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(label, action, className = '') {
    const node = element('button', label, className);
    node.type = 'button';
    node.addEventListener('click', () => action(node));
    return node;
  }

  function input(name, type = 'text', value = '') {
    const node = element('input');
    node.setAttribute('aria-label', name);
    node.type = type;
    node.value = value;
    node.autocomplete = 'off';
    return node;
  }

  function field(label, control) {
    const node = element('label', '', 'ib-field');
    node.append(element('span', label), control);
    return node;
  }

  function focus(node) {
    if (node?.isConnected) node.focus({preventScroll: true});
  }

  function scanner(placeholder, scan) {
    const form = element('form', '', 'wh-toolbar ib-scan');
    const target = input(placeholder);
    target.placeholder = placeholder;
    target.spellcheck = false;
    target.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
    });
    const submit = element('button', 'Scan');
    submit.type = 'submit';
    form.append(target, submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const code = target.value.trim().toUpperCase();
      if (!code) return focus(target);
      target.value = '';
      focus(target);
      scan(code);
    });
    return {form, target};
  }

  function makeTable(columns) {
    const view = element('div', '', 'ib-grid-scroll');
    const table = element('table', '', 'wh-grid ib-grid');
    const header = element('thead');
    const row = element('tr');
    for (const [label, width] of columns) {
      const heading = element('th', label);
      heading.scope = 'col';
      if (width) heading.style.width = width;
      row.append(heading);
    }
    header.append(row);
    const body = element('tbody');
    table.append(header, body);
    view.append(table);
    return {view, body};
  }

  function tableRow(values, activate, selected) {
    const row = element('tr');
    if (selected !== undefined) row.classList.toggle('ib-selected', selected);
    for (const [index, value] of values.entries()) {
      const cell = element('td');
      if (index === 0) {
        const control = button(value || '—', activate, 'ib-row-button');
        if (selected !== undefined) {
          control.setAttribute('aria-pressed', selected);
          control.setAttribute('aria-label', values.filter(Boolean).join(' · '));
        }
        cell.append(control);
        row.addEventListener('click', event => {
          if (!control.contains(event.target)) control.click();
        });
      } else cell.textContent = value;
      row.append(cell);
    }
    return row;
  }

  function actions(...controls) {
    const row = element('div', '', 'wh-actions ib-actions');
    row.append(...controls);
    return row;
  }

  function message(className = 'ib-message') {
    const node = element('p', '', className);
    node.setAttribute('role', 'status');
    return node;
  }

  function dialog(parent, title, populate) {
    const returnFocus = document.activeElement;
    const node = element('dialog', '', 'ib-dialog');
    node.setAttribute('aria-label', title);
    const content = element('div', '', 'ib-dialog-content');
    const feedback = message();
    const close = () => node.close();
    populate(content, close, feedback);
    node.append(element('h2', title), content, feedback);
    node.addEventListener('close', () => {
      node.remove();
      focus(returnFocus);
    }, {once: true});
    parent.append(node);
    node.showModal();
    focus(node.querySelector('[autofocus]'));
    return node;
  }

  function saveForm(content, close, feedback, label, save) {
    const form = element('form', '', 'ib-editor');
    const submit = element('button', label, 'ib-primary');
    submit.type = 'submit';
    form.append(...content, actions(submit, button('Cancel', close)));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const error = save();
      if (error) feedback.textContent = error;
      else close();
    });
    return form;
  }

  function confirmation(parent, title, summary, confirmLabel, commit) {
    dialog(parent, title, (content, close, feedback) => {
      const list = element('ul', '', 'ib-review');
      for (const detail of summary) list.append(element('li', detail));
      const cancel = button('Cancel', close);
      cancel.autofocus = true;
      content.append(list, actions(button(confirmLabel, () => {
        const error = commit(close);
        if (error) feedback.textContent = error;
      }, 'ib-primary'), cancel));
    });
  }

  const sum = (rows, getQty = row => row.qty) => rows.reduce((total, row) => total + getQty(row), 0);
  const matches = (filter, ...values) => values.some(value => String(value ?? '').toUpperCase().includes(filter));
  const receiptOpen = line => line.ordered - line.received - sum(line.draft);
  const goodOpen = line => receiptOpen(line) - (line.damage?.qty ?? 0);
  const onOrder = order => !receipts.has(order.no) || receipts.get(order.no).lines.some(line => line.received < line.ordered);
  const remaining = line => line.qty - line.posted;
  const itemLabel = code => items[code].description + (items[code].variant ? ` · ${items[code].variant}` : '');
  const destinations = Object.values(bins).filter(bin => bin.zone === 'STOCK' && !bin.blocked && bin.location === bins[staging].location);
  const isDestination = code => destinations.some(bin => bin.code === code);
  const qtyInput = (name, qty, min, max) => {
    const node = input(name, 'number', qty);
    node.inputMode = 'numeric';
    node.min = min;
    node.max = max;
    node.required = true;
    return node;
  };

  const columns = {
    receive: [
      {key: 'id', label: 'No.', shown: true, width: '28%'},
      {key: 'source', label: 'Source No.', shown: true, width: '28%'},
      {key: 'vendor', label: 'Vendor Name', shown: true},
      {key: 'reference', label: 'Reference No.'},
      {key: 'due', label: 'Due Date'},
      {key: 'status', label: 'Status'},
    ],
    putaway: [
      {key: 'id', label: 'No.', shown: true, width: '31%'},
      {key: 'source', label: 'Source No.', shown: true, width: '33%'},
      {key: 'receipt', label: 'Document No.', shown: true},
      {key: 'reference', label: 'Reference No.'},
      {key: 'vendor', label: 'Vendor Name'},
    ],
  };

  function chooseColumns(root, mode, rerender) {
    dialog(root, 'Choose Columns', (content, close, feedback) => {
      const fields = columns[mode].map((column, index) => {
        const row = element('div', '', 'ib-column-choice');
        const shown = input(column.label, 'checkbox');
        shown.checked = Boolean(column.shown);
        shown.disabled = index === 0;
        const width = element('select');
        width.setAttribute('aria-label', `${column.label} width`);
        for (const [label, value] of [['Fit', ''], ['Narrow', '20%'], ['Standard', '28%'], ['Wide', '36%']]) {
          const option = element('option', label);
          option.value = value;
          width.append(option);
        }
        width.value = column.customWidth ?? '';
        row.append(field(column.label, shown), width);
        return {row, shown, width, column};
      });
      content.append(saveForm(fields.map(entry => entry.row), close, feedback, 'OK', () => {
        for (const {shown, width, column} of fields) {
          column.shown = shown.checked;
          column.customWidth = width.value || undefined;
        }
        rerender();
      }));
    });
  }

  function queue(mode, context) {
    const receiving = mode === 'receive';
    const title = receiving ? 'Receiving' : 'Put-away';
    const root = element('section', '', 'ib-workspace');
    const feedback = message('ib-result');
    const tableSlot = element('div', '', 'ib-table-slot');
    const resultActions = actions();
    resultActions.hidden = true;
    const filter = input('Filter documents', 'search', context?.filter ?? '');
    filter.placeholder = 'Filter';
    const toolbar = element('div', '', 'wh-toolbar ib-filter');
    toolbar.append(filter);
    let releasedOnly = true;
    let scannedItem;
    let lastResult;
    let createdReceipt = false;

    function records() {
      if (!receiving) return Array.from(putaways.values()).filter(doc => doc.lines.some(line => remaining(line) > 0)).map(doc => ({
        id: doc.id, source: doc.order.no, vendor: doc.order.vendor, reference: doc.order.reference, receipt: doc.receipt, codes: doc.lines.map(line => line.item), doc,
      }));
      return orders.filter(order => onOrder(order) && (!releasedOnly || order.released)).map(order => ({
        id: receipts.get(order.no)?.id ?? order.no, source: order.no, vendor: order.vendor, reference: order.reference,
        due: order.due, status: order.released ? 'Released' : 'Open', codes: order.lines.map(([code]) => code), order,
      }));
    }

    function openRecord(entry, returnFocus) {
      if (receiving && !entry.order.released) {
        feedback.textContent = `${entry.source} is open. Release the source order before receiving.`;
        return;
      }
      if (receiving && !receipts.has(entry.order.no)) createdReceipt = true;
      app.open(mode, {doc: entry.doc ?? receiptFor(entry.order), returnFocus, result: result => { lastResult = result; }});
    }

    function updateRows() {
      const query = filter.value.trim().toUpperCase();
      const visible = columns[mode].filter(column => column.shown);
      const table = makeTable(visible.map(column => [column.label, column.customWidth ?? column.width]));
      const rows = records().filter(entry => scannedItem ? entry.codes.includes(scannedItem) :
        matches(query, entry.id, entry.source, entry.vendor, entry.reference, entry.receipt, entry.due, ...entry.codes));
      for (const entry of rows) {
        table.body.append(tableRow(visible.map(column => entry[column.key] ?? ''), node => openRecord(entry, node)));
      }
      tableSlot.replaceChildren(table.view);
      if (!rows.length) tableSlot.append(element('p', query ? 'No matching documents.' : receiving ? 'No receipts to receive.' : 'No documents ready to put away.', 'ib-empty'));
    }

    function scan(code) {
      const matches = records().filter(entry => [entry.id, entry.source, entry.reference, entry.receipt].includes(code));
      if (matches.length === 1) return openRecord(matches[0], reader.target);
      const knownOrder = receiving && orders.find(order => [order.no, order.reference, receipts.get(order.no)?.id].includes(code));
      if (knownOrder) {
        feedback.textContent = onOrder(knownOrder) ? `${knownOrder.no} has not been released.` : `${code} has already been received.`;
        return;
      }
      if (!receiving && putaways.has(code) && !matches.length) {
        feedback.textContent = `${code} has already been posted.`;
        return;
      }
      scannedItem = resolveItem(code)?.code;
      filter.value = scannedItem ?? code;
      updateRows();
      feedback.textContent = '';
    }

    const reader = scanner(receiving ? 'Scan receipt or source' : 'Scan put-away or receipt', scan);
    filter.addEventListener('input', () => {
      scannedItem = undefined;
      updateRows();
    });
    toolbar.append(button('Clear', () => {
      filter.value = '';
      scannedItem = undefined;
      updateRows();
      focus(filter);
    }));
    const menu = [
      {label: 'Close', action: () => app.back()},
      {label: 'Choose Columns', action: () => chooseColumns(root, mode, updateRows)},
    ];
    if (receiving) menu.push({label: 'Show All / Released Receipts', action: () => {
      releasedOnly = !releasedOnly;
      feedback.textContent = releasedOnly ? 'Showing released receipts.' : 'Showing open and released receipts.';
      updateRows();
    }});
    if (receiving) menu.push({label: 'Damage Reports', action: () => {
      dialog(root, 'Damage Reports', (content, close) => {
        const reports = [...receipts.values()].filter(receipt => receipt.damageReports.length || receipt.lines.some(line => line.damage));
        if (!reports.length) content.append(element('p', 'No damage recorded.'));
        for (const receipt of reports) content.append(button(`${receipt.order.no} · ${receipt.id}`, () => {
          close();
          showDamageReports(root, receipt);
        }));
        content.append(actions(button('Close', close)));
      });
    }});
    root.append(toolbar, element('p', receiving ? 'Select or scan a receiving document' : 'Select or scan a put-away document', 'ib-prompt'), tableSlot, feedback, resultActions, reader.form);
    updateRows();
    app.show({title, status: 'Select or scan document', menu}, root);
    return () => {
      if (lastResult || createdReceipt) {
        updateRows();
        createdReceipt = false;
        focus(reader.target);
      }
      if (!lastResult) return;
      feedback.textContent = lastResult.text;
      if (lastResult.putaway) {
        const id = lastResult.putaway;
        resultActions.replaceChildren(button(`Put-away ${id}`, node => app.open('putaway', {filter: id, returnFocus: node})));
        resultActions.hidden = false;
      }
      if (lastResult.report) {
        const report = lastResult.report;
        resultActions.append(button('Damage Report', () => showDamageReports(root, report)));
        resultActions.hidden = false;
      }
      lastResult = undefined;
    };
  }

  function documentGrid(root, records, rowFor, {selected, pick}) {
    const layout = app.profile.displayMode;
    if (layout === 'grid') {
      const table = makeTable([['Bin', '28%'], ['Item No.', '32%'], ['Open Qty.', '24%'], ['UOM', '16%']]);
      for (const record of records) {
        table.body.append(tableRow(rowFor(record), () => pick(record), record === selected));
      }
      root.append(table.view);
    } else {
      const list = element('div', '', `ib-${layout}-lines`);
      const entries = layout === 'card' ? records.filter(record => record === selected) : records;
      for (const record of entries) {
        const values = rowFor(record);
        const tile = button(values.filter(Boolean).join(' · '), () => pick(record), 'ib-line-tile');
        tile.setAttribute('aria-pressed', record === selected);
        list.append(tile, element('p', itemLabel(record.item)));
      }
      root.append(list);
      if (layout === 'card' && selected) {
        const index = records.indexOf(selected);
        const prev = button('Prev', () => pick(records[index - 1]));
        const next = button('Next', () => pick(records[index + 1]));
        prev.disabled = index <= 0;
        next.disabled = index >= records.length - 1;
        root.append(actions(prev, element('span', `${index + 1} / ${records.length}`), next));
      }
    }
    if (!records.length) root.append(element('p', 'No open lines in this view.', 'ib-empty'));
  }

  function documentHeader(id, count, subtitle) {
    const header = element('div', '', 'ib-doc-header');
    const key = element('div', '', 'ib-doc-key');
    key.append(element('strong', id), element('span', `Open Lines: ${count}`));
    header.append(key, element('p', subtitle));
    return header;
  }

  function manualScan(parent, label, handle) {
    dialog(parent, label, (content, close, feedback) => {
      const code = input(label.replace('Enter ', ''));
      code.autofocus = true;
      code.required = true;
      content.append(saveForm([field(label, code)], close, feedback, 'OK', () => {
        const value = code.value.trim().toUpperCase();
        if (!value) return 'Enter a code.';
        close();
        handle(value);
      }));
    });
  }

  function previewLabel(parent, line, doc, bin) {
    dialog(parent, 'Label Preview', (content, close) => {
      const code = items[line.item].barcode;
      const label = element('div', '', 'ib-label');
      label.append(element('strong', code), element('p', itemLabel(line.item)), element('p', `${doc.id} · ${bin || 'Bin not assigned'}`));
      content.append(label, actions(button('Close', close)));
    });
  }

  function showDamagePhoto(parent, photo, item) {
    parent.append(element('p', `Photo: ${photo.name}`));
    const preview = element('img', '', 'ib-damage-photo');
    preview.alt = `Damage on ${item}`;
    parent.append(preview);
    return preview;
  }

  function loadDamagePhotos(dialogNode, photos) {
    for (const [preview, photo] of photos) {
      const url = URL.createObjectURL(photo);
      dialogNode.addEventListener('close', () => URL.revokeObjectURL(url), {once: true});
      preview.src = url;
    }
  }

  function showDamageReports(parent, receipt) {
    const photos = [];
    const sheet = dialog(parent, 'Damage Report', (content, close) => {
      content.append(element('p', `${receipt.order.no} · ${receipt.id}`));
      for (const {item, qty, note, photo} of receipt.damageReports) {
        content.append(element('p', `${item} · ${qty} ${items[item].uom} · ${note}`));
        if (photo) photos.push([showDamagePhoto(content, photo, item), photo]);
      }
      for (const line of receipt.lines) {
        if (!line.damage) continue;
        content.append(element('p', `Unposted · ${line.item} · ${line.damage.qty} ${items[line.item].uom} · ${line.damage.note}`));
        if (line.damage.photo) photos.push([showDamagePhoto(content, line.damage.photo, line.item), line.damage.photo]);
      }
      content.append(actions(button('Close', close)));
    });
    loadDamagePhotos(sheet, photos);
  }

  function inquiryMenu(line, bin, returnFocus, shortcut = 'F8') {
    return [
      {label: 'Item Inquiry', shortcut, action: () => app.open('item', {item: line?.item, bin, lineId: line?.id, returnFocus})},
      {label: 'Bin Inquiry', action: () => app.open('bin', {item: line?.item, bin, lineId: line?.id, returnFocus})},
    ];
  }

  function receiveDocument(doc, onResult) {
    const {order} = doc;
    let selected = doc.lines.find(line => receiptOpen(line) > 0) ?? doc.lines[0];
    let status = '';
    let plateCode = doc.plate;
    let root;
    let reader;

    function setStatus(text) {
      status = text;
      app.status(text || 'Scan Item');
    }

    function select(line, text = '') {
      selected = line;
      status = text;
      render();
    }

    function quantity(line, {edit, lot, uom} = {}) {
      const item = items[line.item];
      const max = goodOpen(line) + (edit?.qty ?? 0);
      if (!max && !edit) return setStatus('No uncounted good units on this line. Check the damage report or select another line.');
      dialog(root, edit ? 'Change Quantity' : 'Qty. to Receive', (content, close, feedback) => {
        const units = element('select');
        units.setAttribute('aria-label', 'UOM');
        for (const value of line.carton ? [item.uom, 'CTN'] : [item.uom]) {
          const option = element('option', value);
          option.value = value;
          units.append(option);
        }
        const factor = () => units.value === 'CTN' ? line.carton : 1;
        units.value = edit?.uom ?? uom ?? item.uom;
        const limit = () => Math.floor(max / factor());
        const qty = qtyInput('Quantity to Receive', edit ? edit.qty / factor() : limit(), edit ? 0 : 1, limit());
        qty.autofocus = true;
        const tracking = input('Lot No.', 'text', edit?.lot ?? lot ?? '');
        if (line.expectedLot) tracking.placeholder = `Expected: ${line.expectedLot}`;
        const basis = element('p', '', 'ib-prompt');
        const showBasis = () => {
          qty.max = limit();
          basis.textContent = `${max} ${item.uom} available on this line${line.carton ? ` · 1 CTN = ${line.carton} ${item.uom}` : ''}`;
        };
        units.addEventListener('change', () => {
          showBasis();
          qty.value = limit();
        });
        showBasis();
        const fields = [element('p', `${line.item} · ${itemLabel(line.item)} · ${staging}`), basis, field('Quantity', qty), field('UOM', units)];
        if (item.lotTracked) fields.push(field('Lot No.', tracking));
        content.append(saveForm(fields, close, feedback, 'OK', () => {
          const count = qty.valueAsNumber * factor();
          const tracked = tracking.value.trim().toUpperCase();
          if (!Number.isInteger(count) || count < 0 || count > max) return `Enter no more than ${max} ${item.uom}.`;
          if (count && item.lotTracked && !tracked) {
            focus(tracking);
            return `Enter the lot printed on ${line.item}.`;
          }
          if (count && line.expectedLot && tracked !== line.expectedLot) {
            focus(tracking);
            return `Lot ${tracked} is not on this receipt. Check the carton against ${line.expectedLot}.`;
          }
          if (edit) line.draft.splice(line.draft.indexOf(edit), 1);
          if (count) line.draft.push({qty: count, lot: tracked, uom: units.value});
          select(line, `${line.item} · ${sum(line.draft)} ${item.uom} entered · ${receiptOpen(line)} open`);
        }));
      });
    }

    function amend(line) {
      if (line.draft.length <= 1) return quantity(line, {edit: line.draft[0]});
      dialog(root, 'Change Quantity', (content, close) => {
        content.append(element('p', `Select a counted batch of ${line.item}.`));
        for (const batch of line.draft) content.append(button(`${batch.qty} ${items[line.item].uom}${batch.lot ? ` · Lot ${batch.lot}` : ''}`, () => {
          close();
          quantity(line, {edit: batch});
        }));
        content.append(actions(button('Cancel', close)));
      });
    }

    function chooseItem(barcode) {
      const available = doc.lines.filter(line => line.received === 0 && line.draft.length === 0);
      if (!available.length) return setStatus('No uncounted lines are available for a new barcode cross-reference.');
      dialog(root, 'Choose Item', (content, close, feedback) => {
        let candidate = available[0];
        const filter = input('Filter items', 'search');
        filter.placeholder = 'Filter';
        filter.autofocus = true;
        const stage = element('div', '', 'ib-chooser-table');
        const accept = button('OK', () => {
          if (!candidate) return;
          if (!assignBarcode(barcode, candidate.item)) {
            feedback.textContent = `Barcode ${barcode} is already assigned.`;
            return;
          }
          close();
          select(candidate, `${barcode} linked to ${candidate.item} · Change Quantity or scan the item`);
        }, 'ib-primary');
        function refresh(focusLine) {
          const matchesFilter = available.filter(line => matches(filter.value.trim().toUpperCase(), line.item, itemLabel(line.item)));
          if (!matchesFilter.includes(candidate)) candidate = matchesFilter[0];
          accept.disabled = !candidate;
          const table = makeTable([['Item No.', '35%'], ['Variant Code', '43%'], ['UOM', '22%']]);
          for (const line of matchesFilter) {
            const row = tableRow([line.item, items[line.item].variant, items[line.item].uom], () => {
              candidate = line;
              refresh(true);
            }, candidate === line);
            table.body.append(row);
          }
          stage.replaceChildren(table.view);
          if (focusLine) focus(table.body.querySelector('[aria-pressed=true]'));
        }
        filter.addEventListener('input', () => refresh(false));
        content.append(element('p', `Choose the item that ${barcode} is a cross-reference for.`), filter, stage, actions(accept, button('Cancel', close)));
        refresh(false);
      });
    }

    function damage(line) {
      const photos = [];
      const sheet = dialog(root, 'Record Damage', (content, close, feedback) => {
        const count = qtyInput('Damaged quantity', line.damage?.qty ?? (receiptOpen(line) > 0 ? 1 : 0), 0, line.ordered - line.received);
        count.autofocus = true;
        const note = element('textarea');
        note.value = line.damage?.note ?? '';
        note.rows = 3;
        const photo = input('Damage photo', 'file');
        photo.accept = 'image/*';
        const fields = [element('p', `${order.no} · ${line.item}. Damaged goods are not added to stock.`), field('Damaged quantity', count), field('Condition / note', note), field('Damage photo (optional)', photo)];
        if (line.damage?.photo) {
          const current = element('div');
          photos.push([showDamagePhoto(current, line.damage.photo, line.item), line.damage.photo]);
          fields.push(current);
        }
        content.append(saveForm(fields, close, feedback, 'Save', () => {
          if (!count.valueAsNumber) line.damage = undefined;
          else if (count.valueAsNumber + sum(line.draft) > line.ordered - line.received) return 'Reduce the good quantity before recording these damaged units.';
          else if (!note.value.trim()) return 'Describe the damage before saving.';
          else line.damage = {qty: count.valueAsNumber, note: note.value.trim(), photo: photo.files[0] ?? line.damage?.photo};
          select(line, line.damage ? `${line.damage.qty} damaged · saved to ${order.no}, outside sellable inventory` : 'Damage report cleared.');
        }));
      });
      loadDamagePhotos(sheet, photos);
    }

    function reservePlate(code) {
      const current = plates[code];
      if (current) return setStatus(`${code} already exists. Enter an unused license plate code.`);
      if (!/^LP[-A-Z0-9]+$/.test(code)) return setStatus('Enter an unused license plate code beginning with LP.');
      plateCode = code;
      doc.plate = code;
      select(selected, `${code} will be built when this receipt posts.`);
    }

    function scanItem(code) {
      const [barcode, lot, uom] = code.split('|');
      const record = resolveItem(barcode);
      if (!record) {
        if (plates[barcode]) return setStatus(`${barcode} is already a license plate. View its contents in License Plate.`);
        return chooseItem(barcode);
      }
      const line = doc.lines.find(line => line.item === record.code && goodOpen(line) > 0);
      if (!line) return setStatus(doc.lines.some(line => line.item === record.code) ? `${record.code} is already counted. Use Change Quantity to correct it.` : `${record.code} is not on receipt ${doc.id}.`);
      if (uom && ![items[line.item].uom, ...(line.carton ? ['CTN'] : [])].includes(uom)) return setStatus(`${uom} is not a receiving unit for ${line.item}.`);
      select(line);
      quantity(line, {lot, uom});
    }

    function scanBin(code) {
      if (code === staging) setStatus(`${staging} confirmed · Scan Item`);
      else setStatus(`Receive into ${staging}, not ${code}. Scan the receiving bin or item.`);
    }

    function scan(code) {
      if (Object.hasOwn(bins, code)) return scanBin(code);
      if (code.startsWith('LP-') && !resolveItem(code) && !plates[code]) return reservePlate(code);
      scanItem(code);
    }

    function post() {
      const accepted = doc.lines.flatMap(line => line.draft.map(batch => ({line, ...batch})));
      if (!accepted.length) return setStatus('Enter quantities to receive before posting.');
      if (doc.lines.some(line => sum(line.draft) + (line.damage?.qty ?? 0) > line.ordered - line.received)) {
        return setStatus('Good and damaged counts exceed the order. Correct the affected line before posting.');
      }
      const summary = accepted.map(({line, qty, lot}) => `${line.item}${lot ? ` · ${lot}` : ''} · ${qty} ${items[line.item].uom} → ${staging}`);
      for (const line of doc.lines) if (line.damage) summary.push(`${line.item} · ${line.damage.qty} damaged (not received)`);
      const after = sum(doc.lines, line => receiptOpen(line));
      if (after) summary.push(`${after} units remain open on ${doc.id}.`);
      if (plateCode) summary.push(`Build license plate ${plateCode}.`);
      confirmation(root, `Post Receipt ${doc.id}?`, summary, 'Post Receipt', close => {
        if (plateCode && plates[plateCode]) return `${plateCode} is already in use. Cancel and choose another plate.`;
        const first = !doc.posts && order.firstPutaway;
        const number = first || `PU${String(nextPutaway).padStart(6, '0')}`;
        const changes = accepted.map(({line, qty, lot}) => ({item: line.item, bin: staging, lot, delta: qty}));
        const reports = doc.lines.flatMap(line => line.damage ? [{item: line.item, ...line.damage}] : []);
        const damage = reports.map(({photo, ...report}) => ({...report, photo: photo?.name}));
        const event = apply(`receive:${doc.id}:${doc.posts + 1}`, changes, {
          type: 'Receive', document: doc.id, source: order.no, putaway: number, plate: plateCode, damage,
          counts: accepted.map(({line, qty, lot, uom}) => ({item: line.item, qty, lot, uom})),
        });
        if (!event.ok) return event.error;
        if (!first) nextPutaway++;
        doc.posts++;
        const grouped = new Map();
        for (const {line, qty, lot} of accepted) {
          line.received += qty;
          const key = JSON.stringify([line.item, lot, line.bin]);
          const entry = grouped.get(key);
          if (entry) entry.qty += qty;
          else grouped.set(key, {id: `place-${nextPlacement++}`, item: line.item, lot, qty, bin: line.bin, posted: 0, taken: 0, placed: 0});
        }
        doc.damageReports.push(...reports);
        for (const line of doc.lines) {
          line.draft.length = 0;
          line.damage = undefined;
        }
        const lines = [...grouped.values()];
        putaways.set(number, {id: number, order, receipt: doc.id, plate: plateCode, lines, posts: 0, manualTake: false});
        if (plateCode) {
          plates[plateCode] = {id: plateCode, code: plateCode, kind: 'plate', bin: staging, sourceDocument: 'Receipt', sourceNo: doc.id,
            contents: lines.map(({item, lot, qty}) => ({item, lot, qty}))};
        }
        doc.plate = undefined;
        onResult?.({text: `${doc.id} posted · ${sum(accepted)} units staged in ${staging}${plateCode ? ` on ${plateCode}` : ''}.`, putaway: number, report: reports.length ? doc : undefined});
        close();
        app.back();
      });
    }

    function render() {
      const open = doc.lines.filter(line => receiptOpen(line) > 0);
      const visible = hideCompleted.receive ? open : doc.lines;
      if (!visible.includes(selected)) selected = visible[0];
      root = element('section', '', 'ib-workspace ib-document');
      reader = scanner('Scan item or receiving bin', scan);
      const editor = element('div', '', 'ib-work-area');
      editor.append(documentHeader(doc.id, open.length, `${order.no} · ${order.vendor || 'Transfer order'} · ${staging}`));
      const lines = element('div', '', 'ib-lines');
      documentGrid(lines, visible, line => [staging, line.item, String(receiptOpen(line)), items[line.item].uom], {selected, pick: select});
      editor.append(lines);
      const facts = element('div', '', 'wh-facts ib-facts');
      if (selected) {
        const line = selected;
        facts.append(element('strong', itemLabel(line.item)), element('p', `Qty. to Receive: ${sum(line.draft)} ${items[line.item].uom} · Open: ${receiptOpen(line)}`));
        if (line.expectedLot) facts.append(element('p', `Expected Lot: ${line.expectedLot}`));
        if (line.draft.length) facts.append(element('p', line.draft.map(batch => `${batch.qty} ${items[line.item].uom}${batch.lot ? ` · ${batch.lot}` : ''}`).join(' / ')));
        if (line.damage) facts.append(element('p', `Damaged: ${line.damage.qty} ${items[line.item].uom} · ${line.damage.note}`));
        facts.append(actions(button('Change Quantity', () => amend(line)), button(line.damage ? 'Edit Damage' : 'Damage', () => damage(line))));
      }
      if (plateCode) facts.append(element('p', `License Plate: ${plateCode} · to build`));
      editor.append(facts);
      root.append(editor, reader.form);
      const menu = [
        {label: 'Close', action: () => app.back()},
        {label: 'Post', shortcut: 'F9', action: post},
        {label: 'Enter Bin', action: () => manualScan(root, 'Enter Bin', scanBin)},
        {label: 'Enter Item', action: () => manualScan(root, 'Enter Item', scanItem)},
        {label: plateCode ? 'Stop License Plating' : 'Start License Plate', action: () => {
          if (plateCode) {
            plateCode = undefined;
            doc.plate = undefined;
            select(selected, 'License plate removed from the unposted receipt.');
          } else manualScan(root, 'Enter License Plate', reservePlate);
        }},
        {label: `${hideCompleted.receive ? 'Show' : 'Hide'} Completed`, action: () => { hideCompleted.receive = !hideCompleted.receive; render(); }},
        ...inquiryMenu(selected, staging, reader.target, 'F3'),
        {label: 'Bin License Plates', action: () => app.open('plates', {bin: staging, returnFocus: reader.target})},
      ];
      if (doc.damageReports.length) menu.push({label: 'Damage Report', action: () => showDamageReports(root, doc)});
      if (selected) menu.splice(2, 0,
        {label: 'Change Quantity', action: () => amend(selected)},
        {label: 'Record Damage', action: () => damage(selected)},
        {label: 'Print', action: () => previewLabel(root, selected, doc, staging)},
      );
      app.show({title: 'Receiving', status: status || `Scan Item${plateCode ? ` · Add to LP: ${plateCode}` : ''}`, menu}, root);
      focus(reader.target);
    }

    render();
  }

  function putDocument(doc, onResult) {
    let direction = 'Place';
    let selected;
    let scannedBin;
    let verifiedLine;
    let status = '';
    let root;
    let reader;
    const binFor = line => direction === 'Take' ? staging : line.bin;
    const entered = line => direction === 'Take' ? (doc.manualTake ? line.taken : remaining(line)) : line.placed;
    const openQty = line => remaining(line) - entered(line);
    const next = () => direction === 'Take' && !doc.manualTake ? 'Take lines are handled automatically · Switch to Place' :
      scannedBin ? `Scan Item in ${scannedBin}` : `Scan Bin${selected && binFor(selected) ? ` · ${binFor(selected)}` : ''}`;

    function setStatus(text) {
      status = text;
      app.status(text);
    }

    function select(line) {
      selected = line;
      if (line && binFor(line) !== scannedBin) scannedBin = undefined;
      verifiedLine = undefined;
      status = '';
      render();
    }

    function scanBin(code) {
      if (direction === 'Take' && !doc.manualTake) return setStatus(next());
      scannedBin = undefined;
      verifiedLine = undefined;
      const eligible = doc.lines.filter(line => remaining(line) > 0 && binFor(line) === code);
      if (direction === 'Place' && !isDestination(code)) return setStatus(`${code} is not an available storage bin.`);
      if (!eligible.length || (app.profile.displayMode === 'card' && selected && binFor(selected) !== code)) {
        return setStatus(`Scan ${selected && binFor(selected) ? binFor(selected) : direction === 'Take' ? staging : 'an assigned storage bin'}. ${code} was not accepted.`);
      }
      scannedBin = code;
      if (!eligible.includes(selected) || (openQty(selected) === 0 && app.profile.displayMode !== 'card')) selected = eligible.find(line => openQty(line) > 0) ?? eligible[0];
      status = '';
      render();
    }

    function changeQuantity(line, scannedLot) {
      if (doc.plate) return setStatus(`Scan ${doc.plate} after the bin to handle the whole license plate.`);
      if (direction === 'Take' && !doc.manualTake) return setStatus(next());
      const verified = scannedBin && scannedBin === binFor(line) && verifiedLine === line;
      const current = entered(line);
      if (!verified && !current) return setStatus(`Scan ${binFor(line) || 'the assigned bin'} and ${line.item} before entering quantity.`);
      const item = items[line.item];
      const upper = direction === 'Take' ? remaining(line) : doc.manualTake ? line.taken : remaining(line);
      const allowed = verified ? upper : current;
      const min = direction === 'Take' ? line.placed : 0;
      if (!upper && !current) return setStatus('No quantity has been taken for this line. Switch to Take before placing.');
      dialog(root, direction === 'Take' ? 'Qty. to Take' : 'Qty. to Handle', (content, close, feedback) => {
        const count = qtyInput('Quantity to Handle', current || allowed, min, allowed);
        count.autofocus = true;
        const tracking = input('Lot No.', 'text', scannedLot ?? (current ? line.lot : ''));
        if (line.lot) tracking.placeholder = `Scan or enter ${line.lot}`;
        const fields = [element('p', `${line.item} · ${binFor(line)} · ${allowed} ${item.uom} available`), field(`Quantity (${item.uom})`, count)];
        if (line.lot) fields.push(field('Lot No.', tracking));
        content.append(saveForm(fields, close, feedback, 'OK', () => {
          const qty = count.valueAsNumber;
          if (!Number.isInteger(qty) || qty < min || qty > allowed) return `Enter ${min}–${allowed} ${item.uom}.`;
          if (qty && line.lot && tracking.value.trim().toUpperCase() !== line.lot) {
            focus(tracking);
            return `This line is for lot ${line.lot}. No quantity was changed.`;
          }
          if (direction === 'Take') line.taken = qty;
          else line.placed = qty;
          status = `${line.item} · ${qty} ${item.uom} entered${qty < remaining(line) && direction === 'Place' ? ' · Split Line to assign the remainder elsewhere' : ''}`;
          render();
        }));
      });
    }

    function usePlate(code) {
      const plate = plates[code];
      if (code !== doc.plate || !plate || plate.bin !== staging || plate.sourceNo !== doc.receipt) return setStatus(`${code} is not the staged license plate for ${doc.id}.`);
      if (!scannedBin) return setStatus(next());
      const active = doc.lines.filter(line => remaining(line) > 0);
      if (direction === 'Place' && active.some(line => line.bin !== scannedBin)) return setStatus('All lines on a license plate must use the same place bin. Use Change Bin.');
      if (direction === 'Place' && doc.manualTake && active.some(line => line.taken !== remaining(line))) return setStatus(`Confirm ${code} in Take before placing it.`);
      for (const line of active) {
        if (direction === 'Take') line.taken = remaining(line);
        else line.placed = remaining(line);
      }
      status = `${code} · ${sum(active, remaining)} units entered · Post to save placement`;
      render();
    }

    function scanItem(code) {
      if (!scannedBin) return setStatus(next());
      verifiedLine = undefined;
      const [sku, lot] = code.split('|');
      const item = resolveItem(sku);
      const eligible = doc.lines.filter(line => line.item === item?.code && binFor(line) === scannedBin && remaining(line) > 0 && (!lot || line.lot === lot));
      let row = eligible.includes(selected) ? selected : eligible[0];
      if (app.profile.displayMode !== 'card' && eligible.length > 1 && (!row || !openQty(row))) row = eligible.find(line => openQty(line) > 0) ?? row;
      if (!row || (app.profile.displayMode === 'card' && row !== selected)) return setStatus(`${code} is not an open item for this step in ${scannedBin}.`);
      selected = row;
      verifiedLine = row;
      status = '';
      render();
      changeQuantity(row, lot);
    }

    function scan(code) {
      if (Object.hasOwn(bins, code)) return scanBin(code);
      if (Object.hasOwn(plates, code)) return usePlate(code);
      if (!scannedBin) return setStatus(next());
      scanItem(code);
    }

    function changeBin(line) {
      if (direction === 'Take') return setStatus(`Take from ${staging}. Switch to Place to change the destination.`);
      if (line.placed) return setStatus('Clear the entered placement or split the remaining quantity before changing bins.');
      dialog(root, 'Change Bin', (content, close, feedback) => {
        const fieldset = element('select');
        fieldset.setAttribute('aria-label', 'Place Bin');
        fieldset.autofocus = true;
        for (const bin of destinations) {
          const option = element('option', `${bin.code} · ${bin.description}`);
          option.value = bin.code;
          fieldset.append(option);
        }
        fieldset.value = line.bin || destinations[0].code;
        content.append(saveForm([element('p', doc.plate ? `Set one place bin for all lines on ${doc.plate}.` : `${line.item} · ${remaining(line)} ${items[line.item].uom} to place`), field('Place Bin', fieldset)], close, feedback, 'OK', () => {
          const affected = doc.plate ? doc.lines.filter(row => remaining(row) > 0) : [line];
          if (affected.some(row => row.placed)) return 'Clear the confirmed placement before changing its bin.';
          for (const row of affected) row.bin = fieldset.value;
          select(line);
        }));
      });
    }

    function split(line) {
      if (doc.plate) return setStatus(`${doc.plate} cannot be placed across different bins.`);
      if (direction === 'Take') return setStatus('Switch to Place to split unhandled quantity.');
      const leftover = openQty(line);
      if (!line.placed || !leftover) return setStatus('Enter a partial placement before splitting its unhandled quantity.');
      confirmation(root, 'Split Line?', [
        `${line.placed} ${items[line.item].uom} stay on ${line.bin}.`,
        `${leftover} ${items[line.item].uom} move to a new line without a place bin.`,
      ], 'Split Line', close => {
        const newLine = {id: `place-${nextPlacement++}`, item: line.item, lot: line.lot, qty: leftover, bin: '', posted: 0, taken: Math.max(0, line.taken - line.placed), placed: 0};
        line.qty -= leftover;
        line.taken -= newLine.taken;
        doc.lines.splice(doc.lines.indexOf(line) + 1, 0, newLine);
        close();
        select(newLine);
        setStatus('Remaining quantity has no place bin · Choose Change Bin');
      });
    }

    function post() {
      const handled = doc.lines.filter(line => line.placed > 0);
      if (!handled.length) return setStatus('Confirm a Place quantity before posting.');
      const summary = handled.map(line => `${line.item}${line.lot ? ` · ${line.lot}` : ''} · ${line.placed} ${items[line.item].uom} · ${staging} → ${line.bin}`);
      const leftover = sum(doc.lines, line => remaining(line) - line.placed);
      if (leftover) summary.push(`${leftover} units remain at ${staging}.`);
      confirmation(root, `Post Put-away ${doc.id}?`, summary, 'Post Put-away', close => {
        const plate = doc.plate && plates[doc.plate];
        if (doc.plate && (!plate?.contents || plate.bin !== staging || plate.sourceNo !== doc.receipt || leftover ||
            handled.some(line => line.bin !== handled[0].bin || sum(plate.contents.filter(entry => entry.item === line.item && entry.lot === line.lot)) !== line.placed) ||
            sum(plate.contents) !== sum(handled, line => line.placed))) return 'The staged plate no longer matches this put-away. Check its contents in License Plate.';
        const changes = handled.flatMap(({item, lot, placed, bin}) => [
          {item, lot, bin: staging, delta: -placed}, {item, lot, bin, delta: placed},
        ]);
        const total = sum(handled, line => line.placed);
        const destinations = [...new Set(handled.map(line => line.bin))];
        const event = apply(`putaway:${doc.id}:${doc.posts + 1}`, changes, {type: 'Put-away', document: doc.id, source: doc.order.no, receipt: doc.receipt, plate: doc.plate});
        if (!event.ok) return event.error;
        doc.posts++;
        if (plate) plate.bin = destinations[0];
        for (const line of handled) {
          line.posted += line.placed;
          line.taken = Math.max(0, line.taken - line.placed);
          line.placed = 0;
        }
        onResult?.({text: `${doc.id} posted · ${total} units placed in ${destinations.join(', ')}${leftover ? ` · ${leftover} remain staged` : ''}.`});
        close();
        app.back();
      });
    }

    function switchDirection() {
      direction = direction === 'Place' ? 'Take' : 'Place';
      scannedBin = undefined;
      verifiedLine = undefined;
      status = '';
      render();
    }

    function render() {
      const open = doc.lines.filter(line => openQty(line) > 0);
      const visible = hideCompleted.putaway ? open : doc.lines;
      if (!visible.includes(selected)) selected = visible[0];
      root = element('section', '', 'ib-workspace ib-document');
      reader = scanner('Scan bin, item or plate', scan);
      const editor = element('div', '', 'ib-work-area');
      editor.append(documentHeader(doc.id, open.length, `${doc.receipt} · ${doc.order.no}${doc.plate ? ` · ${doc.plate}` : ''}`));
      const lines = element('div', '', 'ib-lines');
      documentGrid(lines, visible, line => [binFor(line) || 'No bin', line.item, String(openQty(line)), items[line.item].uom], {selected, pick: select});
      editor.append(lines);
      const facts = element('div', '', 'wh-facts ib-facts');
      if (selected) {
        const line = selected;
        facts.append(element('strong', itemLabel(line.item)), element('p', `Qty. Entered: ${entered(line)} ${items[line.item].uom} · ${direction === 'Place' ? 'Place' : 'Take'}: ${binFor(line) || '—'}`));
        facts.append(element('p', `${line.lot ? `Lot: ${line.lot} · ` : ''}Staged: ${stock(line.item, staging, line.lot)} ${items[line.item].uom} in ${staging}`));
        facts.append(actions(button('Change Quantity', () => changeQuantity(line)), button(direction === 'Place' ? 'Take Lines' : 'Place Lines', switchDirection)));
      } else facts.append(actions(button(direction === 'Place' ? 'Take Lines' : 'Place Lines', switchDirection)));
      editor.append(facts);
      root.append(editor, reader.form);
      const menu = [
        {label: 'Close', action: () => app.back()},
        {label: 'Post', action: post},
        {label: 'Enter Bin', action: () => manualScan(root, 'Enter Bin', scanBin)},
        {label: 'Enter Item', action: () => manualScan(root, 'Enter Item', scanItem)},
        {label: 'Enter License Plate', action: () => manualScan(root, 'Enter License Plate', usePlate)},
        {label: 'Switch Take/Place', action: switchDirection},
        {label: `${doc.manualTake ? 'Auto Handle' : 'Require Manual'} Take`, action: () => {
          doc.manualTake = !doc.manualTake;
          if (doc.manualTake) for (const line of doc.lines) line.taken = Math.max(line.taken, line.placed);
          scannedBin = undefined;
          verifiedLine = undefined;
          status = doc.manualTake ? 'Manual Take enabled · Confirm quantity in Take before Place' : 'Take is handled automatically.';
          render();
        }},
        {label: `${hideCompleted.putaway ? 'Show' : 'Hide'} Completed`, action: () => { hideCompleted.putaway = !hideCompleted.putaway; render(); }},
        ...inquiryMenu(selected, scannedBin || (selected && binFor(selected)), reader.target),
        {label: 'License Plate', action: () => app.open('plates', {plate: doc.plate, bin: staging, returnFocus: reader.target})},
      ];
      if (doc.plate && doc.lines.some(line => line.placed)) menu.push({label: 'Clear Plate Placement', action: () => {
        confirmation(root, 'Clear Plate Placement?', [`${doc.plate} will still be staged in ${staging}.`], 'Clear Placement', close => {
          for (const line of doc.lines) line.placed = 0;
          close();
          select(selected);
        });
      }});
      if (selected) menu.splice(2, 0,
        {label: 'Change Quantity', action: () => changeQuantity(selected)},
        {label: 'Split Line', action: () => split(selected)},
        {label: 'Change Bin', action: () => changeBin(selected)},
        {label: 'Print', action: () => previewLabel(root, selected, doc, binFor(selected))},
      );
      app.show({title: `Put-away (${direction})`, status: status || next(), menu}, root);
      focus(reader.target);
    }

    render();
  }

  function register(mode, documentView) {
    const queues = new WeakMap();
    app.register(mode, {
      open(context) {
        if (context?.doc) documentView(context.doc, context.result);
        else queues.set(context, queue(mode, context));
      },
      resume(context) { queues.get(context)?.(); },
    });
  }

  register('receive', receiveDocument);
  register('putaway', putDocument);
})();
