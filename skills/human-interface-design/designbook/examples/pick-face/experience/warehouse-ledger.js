(() => {
  'use strict';

  const items = Object.freeze(Object.fromEntries([
    ['C-100', 'Office chair', 'Blue', 'PCS'],
    ['C-110', 'Task chair', 'Graphite', 'PCS'],
    ['L-220', 'Desk lamp', 'White', 'PCS', true, 'L220-WH'],
    ['F-310', 'Lamp shade', 'White', 'PCS'],
    ['C-115', 'Chair assembly kit', 'Blue', 'PCS'],
    ['H-210', 'Fastener pack', '', 'PCS'],
    ['P-410', 'Lamp assembly', 'White', 'PCS'],
    ['A-510', 'Desk accessory set', '', 'PCS'],
    ['W-330', 'Wiring harness', 'Black', 'PCS', true],
  ].map(([code, description, variant, uom, lotTracked = false, barcode = code]) => [
    code, Object.freeze({id: code, code, description, variant, uom, lotTracked, barcode}),
  ])));

  const bins = Object.freeze(Object.fromEntries([
    ['A-01-01', 'Aisle A · Bay 01 · Level 01', 'STOCK'],
    ['A-01-02', 'Aisle A · Bay 01 · Level 02', 'STOCK'],
    ['A-02-03', 'Aisle A · Bay 02 · Level 03', 'STOCK'],
    ['B-02-01', 'Aisle B · Bay 02 · Level 01', 'STOCK'],
    ['RECV-01', 'Receiving staging', 'RECEIVE'],
    ['SHIP-01', 'Shipping staging', 'SHIP'],
    ['PROD-01', 'Production floor', 'PROD'],
    ['ASSY-01', 'Assembly station', 'ASSY'],
    ['BLOCK-01', 'Quarantine · blocked for posting', 'STOCK'],
  ].map(([code, description, zone]) => [
    code, Object.freeze({id: code, code, description, location: 'MAIN', zone, blocked: code === 'BLOCK-01'}),
  ])));
  const plates = Object.fromEntries([
    ['TOTE-17', 'tote', 'SHIP-01'], ['TOTE-18', 'tote', 'SHIP-01'],
    ['TOTE-19', 'tote', 'SHIP-01'],
    ['LP-1001', 'plate', 'B-02-01', [
      {item: 'C-100', lot: '', qty: 2},
      {item: 'W-330', lot: 'W330-02', qty: 2},
    ]],
  ].map(([code, kind, bin, contents = []]) => [code, {id: code, code, kind, bin, contents}]));

  const balances = new Map();
  const journal = new Map();
  const keyFor = (item, bin, lot) => JSON.stringify([item, bin, lot]);
  const barcodes = new Map(Object.values(items).map(item => [item.barcode, item]));
  for (const [item, bin, qty, lot = ''] of [
    ['C-100', 'A-01-01', 14], ['C-110', 'A-01-02', 8],
    ['C-110', 'A-01-01', 4], ['L-220', 'B-02-01', 9, 'L220-2412'],
    ['W-330', 'A-02-03', 7, 'W330-01'], ['W-330', 'B-02-01', 5, 'W330-02'], ['F-310', 'A-02-03', 12],
    ['H-210', 'A-02-03', 20], ['F-310', 'PROD-01', 12], ['H-210', 'ASSY-01', 18],
    ['F-310', 'ASSY-01', 6], ['C-100', 'B-02-01', 3],
  ]) balances.set(keyFor(item, bin, lot), {item, bin, lot, qty});

  function stock(item, bin, lot = '') {
    return balances.get(keyFor(item, bin, lot))?.qty ?? 0;
  }

  function rows({item, bin, lot} = {}) {
    const result = [];
    for (const row of balances.values()) {
      if (item !== undefined && item !== row.item) continue;
      if (bin !== undefined && bin !== row.bin) continue;
      if (lot !== undefined && lot !== row.lot) continue;
      result.push({...row});
    }
    return result;
  }

  function total(item, lot) {
    let sum = 0;
    for (const row of balances.values()) {
      if (row.item === item && (lot === undefined || row.lot === lot)) sum += row.qty;
    }
    return sum;
  }

  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.freeze(value);
      for (const child of Object.values(value)) freeze(child);
    }
    return value;
  }

  function resolveItem(barcode) {
    const code = String(barcode).trim().toUpperCase();
    return Object.hasOwn(items, code) ? items[code] : barcodes.get(code);
  }

  function assignBarcode(barcode, item) {
    const code = String(barcode).trim().toUpperCase();
    if (!code || !Object.hasOwn(items, item)) return false;
    const existing = resolveItem(code);
    if (existing) return existing.code === item;
    barcodes.set(code, items[item]);
    return true;
  }

  function apply(id, changes, details = {}) {
    if (journal.has(id)) return journal.get(id);
    const fail = error => ({ok: false, error});
    if (typeof id !== 'string' || !id.trim() || !Array.isArray(changes)) return fail('A posting ID and stock changes are required.');
    const deltas = new Map();
    const recorded = [];
    for (const change of changes) {
      if (!change) return fail('A stock change is missing.');
      const {item, bin, lot = '', delta} = change;
      if (!Object.hasOwn(items, item)) return fail(`Unknown item: ${item}.`);
      if (!Object.hasOwn(bins, bin)) return fail(`Unknown bin: ${bin}.`);
      if (bins[bin].blocked) return fail(`Bin ${bin} is blocked for posting.`);
      if (typeof lot !== 'string' || (items[item].lotTracked && !lot.trim())) return fail(`Enter a lot for ${item}.`);
      if (!Number.isFinite(delta)) return fail(`Enter a valid quantity for ${item}.`);
      const key = keyFor(item, bin, lot);
      const combined = deltas.get(key);
      if (combined) combined.delta += delta;
      else deltas.set(key, {item, bin, lot, delta});
      recorded.push({item, bin, lot, delta});
    }
    for (const [key, change] of deltas) {
      const {item, bin, lot, delta} = change;
      const qty = (balances.get(key)?.qty ?? 0) + delta;
      if (!Number.isFinite(qty) || qty < 0) {
        return fail(`Insufficient stock for ${item}${lot ? ` (${lot})` : ''} in ${bin}.`);
      }
      deltas.set(key, {item, bin, lot, qty});
    }
    let journalDetails;
    try {
      journalDetails = JSON.parse(JSON.stringify(details));
    } catch {
      return fail('Posting details must be serializable.');
    }
    const event = freeze({ok: true, id, changes: recorded, details: journalDetails, sequence: journal.size + 1});
    for (const [key, row] of deltas) {
      if (row.qty) balances.set(key, row);
      else balances.delete(key);
    }
    journal.set(id, event);
    return event;
  }

  window.PickFace = {
    warehouse: Object.freeze({items, bins, plates, stock, rows, total, apply, resolveItem, assignBarcode, entries: () => [...journal.values()]}),
  };
})();
