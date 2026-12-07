(() => {
  const form = document.querySelector('#inspection');
  const target = document.querySelector('#target');
  const feedback = document.querySelector('#feedback');
  const record = form.querySelector('button[type="submit"]');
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
    const permitted = proof === 'P-218B';
    record.disabled = !permitted || released;
    target.textContent = released ? `${proof} already released` : permitted ? `Release ${proof} only` : `${proof} exceeds the fold limit`;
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
