(() => {
  const form = document.querySelector('#inspection');
  const target = document.querySelector('#target');
  const feedback = document.querySelector('#feedback');
  const record = form.querySelector('button[type="submit"]');
  const proofs = [
    { id: 'P-218A', trim: 148.2, fold: 0.8, weight: 250 },
    { id: 'P-218B', trim: 148.2, fold: 0.3, weight: 250 },
  ];
  const trim = { min: 148.0, max: 148.5 };
  const foldLimit = 0.5;
  const weight = 250;
  const decimal = (value) => Number.isInteger(value) ? value.toFixed(1) : String(value);
  const measures = [
    { key: 'trim', label: 'Trim (mm)', limit: `${decimal(trim.min)}–${decimal(trim.max)}`, format: decimal,
      accepts: (value) => value >= trim.min && value <= trim.max, warning: 'Outside limits', reason: 'is outside the trim limit' },
    { key: 'fold', label: 'Fold offset (mm)', limit: `≤ ${decimal(foldLimit)}`, format: decimal,
      accepts: (value) => value <= foldLimit, warning: 'Over limit', reason: 'exceeds the fold limit' },
    { key: 'weight', label: 'Paper (g/m²)', limit: String(weight), format: String,
      accepts: (value) => value === weight, warning: 'Wrong weight', reason: 'uses the wrong paper weight' },
  ];
  const table = form.querySelector('table');
  for (const [index, proof] of proofs.entries()) {
    const th = document.createElement('th');
    th.scope = 'col';
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'proof';
    radio.value = proof.id;
    radio.checked = index === 0;
    label.append(radio, ` ${proof.id}`);
    th.append(label);
    table.tHead.rows[0].append(th);
  }
  for (const measure of measures) {
    const tr = table.tBodies[0].insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = measure.label;
    tr.append(th);
    const limit = tr.insertCell();
    limit.className = 'hid-data-number';
    limit.textContent = measure.limit;
    for (const proof of proofs) {
      const value = proof[measure.key];
      const cell = tr.insertCell();
      cell.className = 'hid-data-number';
      cell.textContent = measure.format(value);
      if (!measure.accepts(value)) {
        const warning = document.createElement('small');
        warning.textContent = measure.warning;
        cell.classList.add('mismatch');
        cell.append(' ', warning);
      }
    }
  }
  let next = 43;
  const timestamp = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
  const { body: releases, createRow } = HID.records.recordTable(document.querySelector('#release-table'), [
    { title: 'Proof', rowHeader: true, render: ({ proof }) => proof },
    { title: 'Record', render: ({ id }) => id },
    {
      title: 'Time', headerClass: 'hid-worklist-number',
      cellClass: 'hid-worklist-number hid-evidence-value', render: ({ time }) => time,
    },
    { title: 'Action', render: ({ id, proof }) => {
      const undo = document.createElement('button');
      undo.type = 'button';
      undo.textContent = 'Undo';
      undo.setAttribute('aria-label', `Undo release ${id} for ${proof}`);
      return undo;
    } },
  ]);

  function releaseRow(details) {
    const row = createRow(details);
    row.className = 'hid-worklist-table-row hid-evidence-result';
    row.dataset.release = details.id;
    row.dataset.proof = details.proof;
    return row;
  }

  releases.append(
    releaseRow({ id: 'R-041', proof: 'P-212B', time: '09:10' }),
    releaseRow({ id: 'R-042', proof: 'P-216A', time: '09:10' }),
  );

  function selection() {
    return new FormData(form).get('proof');
  }

  function refresh() {
    const proof = selection();
    const released = Boolean(releases.querySelector(`tr[data-proof="${proof}"]:not([data-undone])`));
    const sample = proofs.find(({ id }) => id === proof);
    const failed = measures.find((measure) => !measure.accepts(sample[measure.key]));
    record.disabled = Boolean(failed || released);
    target.textContent = released ? `${proof} already released` : failed ? `${proof} ${failed.reason}` : `Release ${proof} only`;
  }

  form.addEventListener('change', refresh);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (record.disabled) return;
    const proof = selection();
    const id = `R-${String(next++).padStart(3, '0')}`;
    const row = releaseRow({ id, proof, time: timestamp.format(new Date()) });
    releases.prepend(row);
    feedback.textContent = `${id} released for ${proof}.`;
    refresh();
    row.querySelector('button').focus();
  });

  releases.addEventListener('click', (event) => {
    const undo = event.target.closest('button');
    if (!undo) return;
    const row = undo.closest('tr[data-release]');
    row.dataset.undone = '';
    row.classList.replace('hid-evidence-result', 'hid-evidence-reversal');
    const cell = undo.parentElement;
    cell.textContent = 'Undone';
    cell.tabIndex = -1;
    cell.focus();
    feedback.textContent = `${row.dataset.release} left the release queue.`;
    refresh();
  });

  refresh();
})();
