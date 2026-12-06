(() => {
  'use strict';
  const {store, html, reportIcon: icon, go, notify, reportDialog} = CM;
  const roles = new Map();
  const groupRoles = new Map();
  const keyFor = (reportId, versionId) => `${reportId}:${versionId}`;
  const previewFor = (reportId, versionId) => roles.get(keyFor(reportId, versionId));
  const groupHasReport = (groupId, report) => Boolean(report && !report.archived && report.groups.includes(groupId) && report.versions.length);
  const roleFor = (reportId, versionId, groupId) => groupId
    ? versionId && groupHasReport(groupId, store.getReport(reportId)) && store.getVersion(reportId, versionId) && groupRoles.get(groupId)
    : previewFor(reportId, versionId)?.role;
  const isPreview = (reportId, versionId, groupId) => Boolean(roleFor(reportId, versionId, groupId));
  const canExport = (reportId, versionId, groupId) => roleFor(reportId, versionId, groupId) === 'export';
  const versionLabel = version => `${version.id.toUpperCase()}${version.name ? ` · ${version.name}` : ''}`;
  const displayDate = date => date ? new Intl.DateTimeFormat('en-GB', {dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC'}).format(new Date(date)) + ' UTC' : '—';
  const closeButton = '<button type="button" class="cm-r-button cm-r-secondary" data-close>Close</button>';
  const roleLabel = role => role === 'export' ? 'Read and export' : 'Read only';
  const rolePicker = role => `<label class="cm-r-field"><span>Preview role</span><select name="role"><option value="read">Read only</option><option value="export" ${role === 'export' ? 'selected' : ''}>Read and export</option></select></label>`;

  function openShare(reportId, versionId) {
    const version = store.getVersion(reportId, versionId);
    if (!version || !store.canEdit(store.getReport(reportId))) return;
    const key = keyFor(reportId, versionId);
    const modal = reportDialog('Share report', '<div class="cm-h-share" data-share></div>');
    const body = modal.querySelector('[data-share]');
    const render = focus => {
      const role = roles.get(key)?.role;
      body.innerHTML = `<header class="cm-h-identity"><strong>${html(version.details.title)}</strong><span>${html(version.details.accession || reportId)} · ${html(versionLabel(version))}</span></header>
        <p>Preview access to this submitted version on this device. No invitation is sent and no public link is created.</p>
        <div class="cm-h-access"><div>${icon('users')}<span><strong>Local role preview</strong><small>${role ? `Active · ${roleLabel(role)}` : 'No active preview'}</small></span></div>
        ${role ? '<button type="button" class="cm-r-button cm-r-text" data-action="revoke">Revoke access</button>' : ''}</div>
        ${rolePicker(role)}
        <footer>${closeButton}<button type="button" class="cm-r-button cm-r-primary" data-action="preview">Open preview</button></footer>`;
      if (focus) body.querySelector(focus).focus();
    };
    render();
    body.onclick = event => {
      const act = event.target.closest('button');
      if (!act) return;
      if ('close' in act.dataset) modal.close();
      if (act.dataset.action === 'revoke') {
        roles.delete(key);
        render('[name="role"]');
        notify('Local preview access revoked for this version.');
      }
      if (act.dataset.action === 'preview') {
        const {mode, section, versionId: returnVersion} = CM.route;
        roles.set(key, {role: body.querySelector('[name="role"]').value, origin: {mode, section, versionId: returnVersion}});
        modal.close();
        go({screen: 'report', reportId, section: 'summary', mode: 'handoff', versionId, accessGroup: null});
      }
    };
  }

  function openGroupAccess(groupId, previousReport, previousVersion) {
    const group = store.listGroups().find(item => item.id === groupId);
    if (!group) return;
    const opener = document.querySelector('[data-focus="share-group"]') || document.activeElement;
    const modal = reportDialog('Group access preview', '<div data-group-access></div>', opener);
    const body = modal.querySelector('[data-group-access]');
    const openPreference = () => body.querySelector('[name="role"]').focus();
    const render = (inspecting, selectedReport, selectedVersion) => {
      const role = groupRoles.get(groupId);
      const reports = store.listReports().filter(report => groupHasReport(groupId, report))
        .sort((a, b) => a.versions.at(-1).details.title.localeCompare(b.versions.at(-1).details.title));
      body.innerHTML = `<header class="cm-h-identity"><strong>${html(group.name)}</strong><span>${reports.length} published ${reports.length === 1 ? 'report' : 'reports'} · ${role ? roleLabel(role) : 'No active preview'}</span></header>
        ${inspecting && role ? `<p>Only published versions from this group appear here.</p>
          ${reports.length ? `<ul class="cm-h-group-reports">${reports.map(report => {
            const latest = report.versions.at(-1);
            return `<li><strong>${html(latest.details.title)}</strong><small>${html(latest.details.accession || report.id)}</small>
              <div>${[...report.versions].reverse().map(version => `<button type="button" class="cm-r-button cm-r-secondary" data-action="open-group-version" data-report="${html(report.id)}" data-version="${html(version.id)}">${html(versionLabel(version))}</button>`).join('')}</div></li>`;
          }).join('')}</ul>` : '<p class="cm-r-muted">This group has no published reports.</p>'}
          <footer><button type="button" class="cm-r-button cm-r-secondary" data-action="group-settings">Access settings</button>${closeButton}</footer>`
        : `<p>Preview the published reports in this group in this window. No one is invited and no public link is created.</p>
          ${role ? `<div class="cm-h-access"><strong>Local preview active</strong><button type="button" class="cm-r-button cm-r-text" data-action="revoke-group">Revoke access</button></div>` : ''}
          ${rolePicker(role)}
          <footer>${closeButton}<button type="button" class="cm-r-button cm-r-primary" data-action="inspect-group">Open group preview</button></footer>`}`;
      if (inspecting && role) {
        const choices = [...body.querySelectorAll('[data-action="open-group-version"]')];
        (choices.find(button => button.dataset.report === selectedReport && button.dataset.version === selectedVersion) || choices[0] || body.querySelector('[data-action="group-settings"]')).focus();
      }
    };
    render(Boolean(previousReport), previousReport, previousVersion);
    body.onclick = event => {
      const action = event.target.closest('button');
      if (!action) return;
      if ('close' in action.dataset) modal.close();
      switch (action.dataset.action) {
        case 'inspect-group':
          groupRoles.set(groupId, body.querySelector('[name="role"]').value);
          render(true);
          break;
        case 'group-settings':
          render(false);
          openPreference();
          break;
        case 'revoke-group':
          groupRoles.delete(groupId);
          render(false);
          openPreference();
          notify('Local preview access revoked for this group.');
          break;
        case 'open-group-version': {
          const {report: reportId, version: versionId} = action.dataset;
          if (!isPreview(reportId, versionId, groupId)) {
            render(true);
            break;
          }
          modal.close();
          go({screen: 'report', reportId, section: 'summary', mode: 'handoff', versionId, accessGroup: groupId});
          document.querySelector('.cm-r-title h1')?.focus();
          break;
        }
      }
    };
  }

  function exitPreview(reportId, versionId, groupId) {
    if (groupId) {
      CM.backToCollection();
      openGroupAccess(groupId, reportId, versionId);
      return;
    }
    const origin = previewFor(reportId, versionId)?.origin || {mode: 'version', versionId, section: 'summary'};
    go({screen: 'report', reportId, ...origin});
    document.querySelector('.cm-report [data-command="share"]')?.focus();
  }

  function markShape(mark) {
    const first = mark.strokes[0];
    if (mark.tool === 'rect' || mark.tool === 'ellipse') {
      const [a, b] = first;
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), width = Math.abs(a.x - b.x), height = Math.abs(a.y - b.y);
      return mark.tool === 'rect' ? `<rect x="${x}" y="${y}" width="${width}" height="${height}"/>` : `<ellipse cx="${x + width / 2}" cy="${y + height / 2}" rx="${width / 2}" ry="${height / 2}"/>`;
    }
    return mark.strokes.map(stroke => `<${mark.tool === 'shape' ? 'polygon' : 'polyline'} points="${stroke.map(({x, y}) => `${x},${y}`).join(' ')}"/>`).join('');
  }

  function evidence(image) {
    return `<div class="cm-h-photo"><img src="${html(image.src)}" alt="${html(image.label)}">
      ${image.marks.length ? `<svg aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">${image.marks.map((mark, index) => {
        if (!mark.strokes?.[0]?.length) return '';
        const {x, y} = mark.strokes[0][0];
        const cx = Math.min(965, Math.max(35, x)), cy = Math.min(965, Math.max(35, y));
        return `<g class="cm-h-mark">${markShape(mark)}</g><g class="cm-h-mark-label"><circle cx="${cx}" cy="${cy}" r="30"/><text x="${cx}" y="${cy}">${index + 1}</text></g>`;
      }).join('')}</svg>` : ''}</div>`;
  }

  function noteList(marks) {
    return marks.length ? `<ol class="cm-h-marks">${marks.map(mark => `<li><strong>${html(mark.category)}${mark.level ? ` · Level ${html(mark.level)}` : ''}</strong>${mark.notes ? `<p>${html(mark.notes)}</p>` : ''}
      ${mark.details?.length ? `<div class="cm-h-detail-photos">${mark.details.map(detail => `<figure><img src="${html(detail.src)}" alt="${html(detail.label)}"><figcaption>${html(detail.label)}</figcaption></figure>`).join('')}</div>` : ''}</li>`).join('')}</ol>` : '<p class="cm-r-muted">No annotations.</p>';
  }

  function comparedFields(before, after, onlyChanges) {
    return CM.reportFields.map(([group, heading, fields]) => {
      const rows = fields.map(([key, label]) => [label, before[group]?.[key] || '', after[group]?.[key] || ''])
        .filter(([, a, b]) => !onlyChanges || a !== b);
      if (!rows.length) return '';
      return `<tr class="cm-h-compare-section"><th scope="rowgroup" colspan="3">${html(heading)}</th></tr>${rows.map(([label, a, b]) => `<tr ${a !== b ? 'class="cm-h-changed"' : ''}><th scope="row">${html(label)}${a !== b ? '<small>Changed</small>' : ''}</th><td>${html(a || '—')}</td><td>${html(b || '—')}</td></tr>`).join('')}`;
    }).join('');
  }

  function compareImages(before, after, onlyChanges) {
    const a = new Map(before.images.map(image => [image.id, image]));
    const b = new Map(after.images.map(image => [image.id, image]));
    const ids = new Set([...a.keys(), ...b.keys()]);
    const side = image => image ? `${evidence(image)}<strong>${html(image.label)}</strong>${noteList(image.marks)}` : '<p class="cm-r-muted">Not in this version.</p>';
    return Array.from(ids, id => {
      const oldImage = a.get(id), newImage = b.get(id);
      const same = oldImage && newImage && oldImage.label === newImage.label && oldImage.src === newImage.src && JSON.stringify(oldImage.marks) === JSON.stringify(newImage.marks);
      if (onlyChanges && same) return '';
      return `<section class="cm-h-image-difference"><h4>${html((newImage || oldImage).label)} <small>${same ? 'Unchanged' : !oldImage ? 'Added' : !newImage ? 'Removed' : 'Changed'}</small></h4><div>
        <figure><figcaption>${html(versionLabel(before))}</figcaption>${side(oldImage)}</figure>
        <figure><figcaption>${html(versionLabel(after))}</figcaption>${side(newImage)}</figure></div></section>`;
    }).join('');
  }

  function openComparison(reportId, selectedId) {
    const versions = store.listVersions(reportId);
    const older = versions.findLast(version => version.id !== selectedId);
    const latest = versions.at(-1);
    const start = selectedId === latest.id ? older.id : selectedId;
    const options = selected => versions.map(v => `<option value="${v.id}" ${v.id === selected ? 'selected' : ''}>${html(versionLabel(v))}</option>`).join('');
    const modal = reportDialog('Compare versions', `<p class="cm-r-muted">Compare two submitted reports. This does not change either version.</p>
      <form class="cm-h-compare-picker">
        <label class="cm-r-field"><span>Left version</span><select name="left">${options(start)}</select></label>
        <label class="cm-r-field"><span>Right version</span><select name="right">${options(latest.id)}</select></label>
        <label><input name="changes" type="checkbox" checked> Changes only</label>
      </form><div data-differences></div><footer>${closeButton}<button type="button" class="cm-r-button cm-r-secondary" data-open="left">Open left version</button><button type="button" class="cm-r-button cm-r-primary" data-open="right">Open right version</button></footer>`);
    modal.classList.add('cm-h-wide');
    const form = modal.querySelector('form');
    const render = () => {
      const left = store.getVersion(reportId, form.elements.left.value);
      const right = store.getVersion(reportId, form.elements.right.value);
      const onlyChanges = form.elements.changes.checked;
      const rows = comparedFields(left, right, onlyChanges);
      const files = compareImages(left, right, onlyChanges);
      modal.querySelector('[data-differences]').innerHTML = `<h3>Report details and examination</h3>${rows ? `<table class="cm-h-compare-table"><thead><tr><th scope="col">Field</th><th scope="col">${html(versionLabel(left))}</th><th scope="col">${html(versionLabel(right))}</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="cm-r-muted">No field changes.</p>'}
        <h3>Image evidence</h3>${files || '<p class="cm-r-muted">No image or annotation changes.</p>'}`;
    };
    form.onchange = render;
    modal.querySelector('[data-close]').onclick = () => modal.close();
    for (const action of modal.querySelectorAll('[data-open]')) action.onclick = () => {
      const versionId = form.elements[action.dataset.open].value;
      modal.close();
      go({screen: 'report', reportId, section: 'summary', mode: 'version', versionId});
    };
    render();
  }

  function outputMarkup(reportId, version) {
    const attachments = [...version.documents, ...version.videos];
    const overview = version.images.find(image => image.id === version.overviewId);
    const images = overview ? [overview, ...version.images.filter(image => image !== overview)] : version.images;
    return `<article class="cm-h-sheet"><header><p>Condition report · ${html(versionLabel(version))}</p><h2>${html(version.details.title)}</h2><p>${html(version.details.accession || reportId)}</p></header>
      <dl class="cm-h-output-fields"><div><dt>Template</dt><dd>${html(version.template)}</dd></div><div><dt>Saved at</dt><dd>${html(displayDate(version.savedAt))}</dd></div><div><dt>Author</dt><dd>${html(version.author || '—')}</dd></div></dl>
      ${CM.reportFields.map(([group, heading, fields]) => {
        const filled = fields.filter(([key]) => version[group]?.[key]);
        return filled.length ? `<section><h3>${html(heading)}</h3><dl class="cm-h-output-fields">${filled.map(([key, label]) => `<div><dt>${html(label)}</dt><dd>${html(version[group][key])}</dd></div>`).join('')}</dl></section>` : '';
      }).join('')}
      ${version.checks.length ? `<section><h3>Checks</h3><ul class="cm-h-output-list">${version.checks.map(check => `<li><strong>${html(check.name)} · ${html(check.result)}</strong><div>${html([check.date, check.examiner].filter(Boolean).join(' · '))}</div>${check.notes ? `<p>${html(check.notes)}</p>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${images.length ? `<section><h3>Image evidence</h3>${images.map(image => `<section class="cm-h-output-evidence"><h4>${html(image.label)}</h4>${evidence(image)}${noteList(image.marks)}</section>`).join('')}</section>` : ''}
      ${attachments.length ? `<section><h3>Attached files</h3><ul>${attachments.map(item => `<li>${html(item.title || item.name)}${item.kind ? ` · ${html(item.kind)}` : ''}</li>`).join('')}</ul></section>` : ''}</article>`;
  }

  async function printOutput(content, title, button) {
    const sheet = document.createElement('div');
    sheet.className = 'cm-h-print';
    sheet.innerHTML = content;
    document.body.append(sheet);
    button.disabled = true;
    const previous = document.title;
    const cleanup = () => {
      window.removeEventListener('afterprint', cleanup);
      document.title = previous;
      sheet.remove();
      button.disabled = false;
    };
    try {
      await Promise.all([...sheet.querySelectorAll('img')].map(image => image.decode()));
      if (!button.isConnected || !button.closest('dialog').open) {
        cleanup();
        return;
      }
      document.title = title;
      window.addEventListener('afterprint', cleanup, {once: true});
      window.print();
    } catch (error) {
      cleanup();
      notify(`Could not prepare print output: ${error.message}`);
    }
  }

  function openReportOutput(reportId, versionId) {
    if (CM.route.mode === 'handoff' && !canExport(reportId, versionId, CM.route.accessGroup)) return;
    const version = store.getVersion(reportId, versionId);
    if (!version) return;
    const content = outputMarkup(reportId, version);
    const modal = reportDialog('PDF preview', `<p class="cm-r-muted">Print this version or choose Save as PDF in the print dialog.</p><div class="cm-h-preview">${content}</div>
      <footer>${closeButton}<button type="button" class="cm-r-button cm-r-primary" data-print>${icon('print')} Print / Save as PDF</button></footer>`);
    modal.classList.add('cm-h-wide');
    const print = modal.querySelector('[data-print]');
    print.onclick = () => printOutput(content, `${version.details.accession || reportId} ${versionLabel(version)}`, print);
    modal.querySelector('[data-close]').onclick = () => modal.close();
  }

  // QR Model 2, version 4-L: one block of 80 data and 20 error-correction codewords.
  function qrCode(payload) {
    const bytes = new TextEncoder().encode(payload);
    const bits = [];
    const push = (value, count) => { for (let i = count - 1; i >= 0; i--) bits.push((value >> i) & 1); };
    const unicode = bytes.some(byte => byte > 127);
    if (unicode) { push(7, 4); push(26, 8); }
    push(4, 4);
    push(bytes.length, 8);
    for (const byte of bytes) push(byte, 8);
    push(0, 4);
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let value = 0;
      for (let j = 0; j < 8; j++) value = value * 2 + bits[i + j];
      data.push(value);
    }
    for (let i = 0; data.length < 80; i++) data.push(i % 2 ? 17 : 236);

    const gfMultiply = (a, b) => {
      let product = 0;
      while (b) {
        if (b & 1) product ^= a;
        b >>= 1;
        a <<= 1;
        if (a & 256) a ^= 285;
      }
      return product;
    };
    const generator = new Uint8Array(20);
    generator[19] = 1;
    let root = 1;
    for (let i = 0; i < 20; i++) {
      for (let j = 0; j < 20; j++) generator[j] = gfMultiply(generator[j], root) ^ (generator[j + 1] || 0);
      root = gfMultiply(root, 2);
    }
    const remainder = new Uint8Array(20);
    for (const value of data) {
      const factor = value ^ remainder[0];
      for (let i = 0; i < 20; i++) remainder[i] = (remainder[i + 1] || 0) ^ gfMultiply(generator[i], factor);
    }
    const codewords = [...data, ...remainder];
    const size = 33;
    const modules = Array.from({length: size}, () => Array(size).fill(null));
    for (const [cx, cy] of [[3, 3], [29, 3], [3, 29], [26, 26]]) {
      const finder = cx !== 26;
      const radius = finder ? 4 : 2;
      for (let y = Math.max(0, cy - radius); y <= Math.min(size - 1, cy + radius); y++) {
        for (let x = Math.max(0, cx - radius); x <= Math.min(size - 1, cx + radius); x++) {
          const d = Math.max(Math.abs(cx - x), Math.abs(cy - y));
          modules[y][x] = finder ? d !== 2 && d !== 4 : d !== 1;
        }
      }
    }
    for (let i = 8; i < 25; i++) { modules[6][i] = i % 2 === 0; modules[i][6] = i % 2 === 0; }
    const format = 0x77c4; // Level L, mask 0, BCH and format mask applied.
    const formatBit = i => (format >> i & 1) === 1;
    for (let i = 0; i <= 5; i++) modules[i][8] = formatBit(i);
    modules[7][8] = formatBit(6);
    modules[8][8] = formatBit(7);
    modules[8][7] = formatBit(8);
    for (let i = 9; i < 15; i++) modules[8][14 - i] = formatBit(i);
    for (let i = 0; i < 8; i++) modules[8][size - i - 1] = formatBit(i);
    for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = formatBit(i);
    modules[size - 8][8] = true;
    let offset = 0, upward = true;
    for (let right = size - 1; right > 0; right -= 2) {
      if (right === 6) right--;
      for (let j = 0; j < size; j++) {
        const y = upward ? size - j - 1 : j;
        for (let x = right; x >= right - 1; x--) {
          if (modules[y][x] !== null) continue;
          const bit = ((codewords[offset >> 3] || 0) >> (7 - (offset & 7))) & 1;
          modules[y][x] = bit !== ((x + y) % 2 === 0 ? 1 : 0);
          offset++;
        }
      }
      upward = !upward;
    }
    const path = modules.map((row, y) => row.map((on, x) => on ? `M${x + 4},${y + 4}h1v1h-1z` : '').join('')).join('');
    return `<svg role="img" aria-label="QR code for ${html(payload)}" viewBox="0 0 41 41" shape-rendering="crispEdges"><rect width="41" height="41" fill="white"/><path d="${path}" fill="black"/></svg>`;
  }

  function openIdentityLabel(reportId, snapshot) {
    const {accession, title, maker} = snapshot.details;
    const payload = accession && new TextEncoder().encode(accession).length <= 76 ? accession : reportId;
    const qr = qrCode(payload);
    const modal = reportDialog('QR Code', `<div class="cm-h-qr">${qr}<output>${html(payload)}</output></div><p class="cm-r-muted">Scanning returns this object’s identifier, not a link or access to the report.</p>
      <fieldset class="cm-h-label-options"><legend>Print options</legend>
        <label><input type="checkbox" value="title" checked> Title</label>
        <label><input type="checkbox" value="id" checked> ID</label>
        <label><input type="checkbox" value="artist" checked> Artist</label>
      </fieldset><footer>${closeButton}<button type="button" class="cm-r-button cm-r-primary" data-print>${icon('print')} Print</button></footer>`);
    const button = modal.querySelector('[data-print]');
    button.onclick = () => {
      const visible = new Set([...modal.querySelectorAll('input:checked')].map(input => input.value));
      const text = [['title', title], ['id', accession || reportId], ['artist', maker]].filter(([key, value]) => visible.has(key) && value)
        .map(([key, value]) => key === 'title' ? `<strong>${html(value)}</strong>` : `<span>${html(value)}</span>`).join('');
      printOutput(`<article class="cm-h-label"><div class="cm-h-qr">${qr}</div><div>${text}</div></article>`, `${payload} · Object label`, button);
    };
    modal.querySelector('[data-close]').onclick = () => modal.close();
  }

  Object.assign(CM, {openShare, openGroupAccess, exitPreview, openComparison, openReportOutput, openIdentityLabel, canExportPreview: canExport, isPreview});
})();
