(() => {
  const hid = globalThis.HID ??= {};
  const records = hid.records ??= {};

  function recordTable(table, columns) {
    const definitions = Array.from(columns);
    const document = table.ownerDocument;
    const heading = document.createElement('tr');
    for (const { title, headerClass } of definitions) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      if (headerClass) cell.className = headerClass;
      cell.append(title);
      heading.append(cell);
    }
    table.createTHead().replaceChildren(heading);
    const body = table.tBodies[0] ?? table.createTBody();

    function createRow(record) {
      const row = document.createElement('tr');
      for (const { render, rowHeader, cellClass } of definitions) {
        const cell = document.createElement(rowHeader ? 'th' : 'td');
        if (rowHeader) cell.scope = 'row';
        if (cellClass) cell.className = cellClass;
        cell.append(render(record));
        row.append(cell);
      }
      return row;
    }

    return { body, createRow };
  }

  records.recordTable = recordTable;
})();
