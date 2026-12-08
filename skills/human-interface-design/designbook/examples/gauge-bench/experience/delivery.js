globalThis.GaugeDelivery = (() => {
  const reportColumns = [
    ['id', 'Feature'], ['type', 'Type'], ['metric', 'Metric'], ['unit', 'Unit'],
    ['nominal', 'Nominal'], ['minus', 'Lower tol.'], ['plus', 'Upper tol.'],
    ['actual', 'Actual'], ['delta', 'Delta'], ['status', 'Status'],
    ['probe', 'Probe'], ['alignment', 'Alignment'],
    ['coordinates', 'Center X (mm)', 0], ['coordinates', 'Center Y (mm)', 1], ['coordinates', 'Center Z (mm)', 2]
  ];
  const contactHeader = [
    'Feature', 'Type', 'Fixture', 'Run', 'Probe', 'Alignment', 'Depth (mm)', 'Hit',
    'Surface X (mm)', 'Surface Y (mm)', 'Surface Z (mm)',
    'Tip center X (mm)', 'Tip center Y (mm)', 'Tip center Z (mm)'
  ].join(',');
  const csvRow = values => values.map(csvCell).join(',');
  const csvFile = lines => lines.join('\r\n') + '\r\n';
  const cellValue = (row, [key, , index]) => index == null ? row[key] : row[key]?.[index];

  function csvCell(value) {
    if (value == null) return '';
    if (typeof value === 'number') return String(value);
    let text = String(value);
    // CSV quoting does not prevent spreadsheet formula evaluation.
    if (/^[\t\r\n]|^[\s\p{Cc}]*[=+\-@＝＋－＠]/u.test(text)) text = "'" + text;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }

  function contacts(actual, runNumber, frame) {
    const { id, type = 'circle', fixture, probe, alignment, depth, hits, tipCenters } = actual;
    const provenance = csvRow([id, type, fixture, runNumber, probe, alignment, depth]);
    const lines = [contactHeader];
    for (let i = 0; i < hits.length; i++) {
      // Only resolved frames reach the export command.
      const surface = GaugeFrames.transform(frame, hits[i]);
      const tip = GaugeFrames.transform(frame, tipCenters[i]);
      lines.push(`${provenance},${i + 1},${surface.join(',')},${tip.join(',')}`);
    }
    return csvFile(lines);
  }

  function reportMetadata({ title, fixture, template, run }) {
    return [['Title', title], ['Fixture', fixture], ['Template', template], ['Run', run]];
  }

  function reportCSV(data) {
    const lines = reportMetadata(data).map(csvRow);
    lines.push('', reportColumns.map(([, label]) => label).join(','));
    for (const row of data.rows) lines.push(csvRow(reportColumns.map(column => cellValue(row, column))));
    return csvFile(lines);
  }

  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const htmlText = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);

  function reportHTML(data) {
    const { title, template, rows } = data;
    const metadata = reportMetadata(data).slice(1)
      .map(([label, value]) => `<dt>${label}</dt><dd>${htmlText(value ?? 'Not run')}</dd>`).join('');
    const headers = reportColumns.map(([, label]) => `<th scope="col">${label}</th>`).join('');
    const body = rows.map(row => `<tr>${reportColumns.map((column, i) => {
      const value = cellValue(row, column);
      if (i === 0) return `<th scope="row">${htmlText(value)}</th>`;
      return typeof value === 'number'
        ? `<td class="numeric">${value.toFixed(3)}</td>`
        : `<td>${htmlText(value ?? '—')}</td>`;
    }).join('')}</tr>`).join('\n');
    const results = rows.length ? `<div class="table-scroll">
<table><caption>Dimensional inspection results</caption>
<thead><tr>${headers}</tr></thead>
<tbody>${body}</tbody>
</table>
</div>` : `<p>${template === 'Exceptions Only' ? 'No exception rows to display.' : 'No dimensional features.'}</p>`;
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${htmlText(title)}</title>
<style>
body{color:#111;background:#fff;font:1rem/1.45 system-ui,sans-serif;margin:2rem auto;padding:0 1rem;max-width:75rem}
h1{line-height:1.15;overflow-wrap:anywhere}
dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.15rem .75rem}
dt{font-weight:600}dd{margin:0;overflow-wrap:anywhere}
.table-scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
caption{text-align:left;font-weight:600;margin-bottom:.45rem}
th,td{border-bottom:1px solid #888;padding:.45rem .55rem;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.numeric{text-align:right;white-space:nowrap}
@page{size:landscape;margin:12mm}
@media print{
  body{max-width:none;margin:0;padding:0;font-size:9pt}
  header{break-inside:avoid}thead{display:table-header-group}tr{break-inside:avoid}
  .table-scroll{overflow:visible}th,td{padding:2mm 1.5mm}
}
</style>
</head>
<body>
<header>
<h1>${htmlText(title)}</h1>
<dl>${metadata}</dl>
<p>Offline sample run. Results were computed from prepared sample contacts, not read from a CMM.</p>
</header>
<main>${results}</main>
</body>
</html>`;
  }

  return { contacts, reportCSV, reportHTML };
})();
