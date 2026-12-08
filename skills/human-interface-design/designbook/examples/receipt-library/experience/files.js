(() => {
  'use strict';

  const encoder = new TextEncoder();
  // Latin-1 gives PDF syntax a 1:1 byte offset even in the presence of binary streams.
  const latin = new TextDecoder('windows-1252', { ignoreBOM: true });
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  const encode = text => encoder.encode(text);
  const mime = { CSV: 'text/csv;charset=utf-8', PDF: 'application/pdf', ZIP: 'application/zip' };
  const safeName = name => String(name || 'document').split(/[\\/]/).at(-1).replace(/[\u0000-\u001f\u007f:]/g, '_') || 'document';
  const suffix = (name, ext) => name.toLowerCase().endsWith(`.${ext}`) ? name : `${name}.${ext}`;

  function originalBytes(file) {
    const match = /^data:([^;,]+);base64,([\s\S]+)$/i.exec(file.dataUrl || '');
    if (match) {
      const decoded = atob(match[2]), bytes = new Uint8Array(decoded.length);
      for (let index = 0; index < decoded.length; index++) bytes[index] = decoded.charCodeAt(index);
      return { type: match[1].toLowerCase(), bytes };
    }
    if (file.dataUrl || file.mime || (file.fingerprint && !file.sample) || !file.lines?.length) {
      throw new Error('The original file is not available.');
    }
    return { type: 'application/pdf', bytes: receiptPdf(file.lines) };
  }

  async function originalData(bytes, type) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Could not read the original file.'));
      reader.readAsDataURL(new Blob([bytes], { type }));
    });
  }

  const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
    for (let bit = 0; bit < 8; bit++) index = index & 1 ? 0xEDB88320 ^ index >>> 1 : index >>> 1;
    return index;
  });
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ crc >>> 8;
    return (crc ^ 0xffffffff) >>> 0;
  }

  function zip(entries) {
    const contents = [], directory = [], names = new Set();
    let offset = 0, directorySize = 0;
    if (entries.length > 65534) throw new Error('Export fewer files at a time.');
    for (const entry of entries) {
      let name = safeName(entry.name), counter = 1;
      while (names.has(name.toLowerCase())) name = safeName(entry.name).replace(/(\.[^.]+)?$/, ` (${++counter})$1`);
      names.add(name.toLowerCase());
      const label = encode(name), size = entry.bytes.length, crc = crc32(entry.bytes);
      if (label.length > 65535 || offset + size > 1024 ** 3) throw new Error('Export a smaller selection.');
      const local = new Uint8Array(30), central = new Uint8Array(46);
      const a = new DataView(local.buffer), b = new DataView(central.buffer);
      a.setUint32(0, 0x04034b50, true); a.setUint16(4, 20, true); a.setUint16(6, 0x800, true);
      a.setUint16(12, 33, true); a.setUint32(14, crc, true); a.setUint32(18, size, true);
      a.setUint32(22, size, true); a.setUint16(26, label.length, true);
      b.setUint32(0, 0x02014b50, true); b.setUint16(4, 20, true); b.setUint16(6, 20, true);
      b.setUint16(8, 0x800, true); b.setUint16(14, 33, true); b.setUint32(16, crc, true);
      b.setUint32(20, size, true); b.setUint32(24, size, true); b.setUint16(28, label.length, true);
      b.setUint32(42, offset, true);
      contents.push(local, label, entry.bytes); directory.push(central, label);
      offset += local.length + label.length + size; directorySize += central.length + label.length;
    }
    const footer = new Uint8Array(22), end = new DataView(footer.buffer);
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, directorySize, true); end.setUint32(16, offset, true);
    return new Blob([...contents, ...directory, footer], { type: mime.ZIP });
  }

  async function inflate(compressed, length) {
    const reader = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const output = new Uint8Array(length);
    let offset = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (offset + value.length > length) throw new Error('A ZIP member is larger than declared.');
        output.set(value, offset); offset += value.length;
      }
    } finally { await reader.cancel(); }
    if (offset !== length) throw new Error('A ZIP member is shorter than declared.');
    return output;
  }

  async function unzip(file, { maxFiles, maxFileBytes, maxBytes }) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const view = new DataView(bytes.buffer), u16 = at => view.getUint16(at, true), u32 = at => view.getUint32(at, true);
    let end = bytes.length - 22;
    const first = Math.max(0, end - 65535);
    while (end >= first && !(u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length)) end--;
    if (end < first) throw new Error('Not a complete ZIP archive.');
    const count = u16(end + 10), directory = u32(end + 16);
    if (u16(end + 4) || u16(end + 6) || count === 65535 || u16(end + 8) !== count || directory + u32(end + 12) !== end) {
      throw new Error('Split and ZIP64 archives are not supported.');
    }
    const members = [];
    let at = directory, expanded = 0;
    for (let i = 0; i < count; i++) {
      if (at + 46 > end || u32(at) !== 0x02014b50) throw new Error('Invalid ZIP directory.');
      const flags = u16(at + 8), method = u16(at + 10), crc = u32(at + 16), packed = u32(at + 20), size = u32(at + 24);
      const nameLength = u16(at + 28), next = at + 46 + nameLength + u16(at + 30) + u16(at + 32), local = u32(at + 42);
      if (next > end || u16(at + 34)) throw new Error('Invalid ZIP directory entry.');
      const path = (flags & 0x800 ? utf8 : latin).decode(bytes.subarray(at + 46, at + 46 + nameLength));
      at = next;
      const name = safeName(path);
      if (path.endsWith('/') || path.startsWith('__MACOSX/') || name === '.DS_Store' || name.startsWith('._')) continue;
      if ((flags & 0x2041) || ![0, 8].includes(method)) throw new Error(`${name}: encrypted or unsupported ZIP compression.`);
      if (local + 30 > directory || u32(local) !== 0x04034b50 || u16(local + 8) !== method || u16(local + 6) !== flags) throw new Error(`${name}: invalid ZIP member.`);
      const start = local + 30 + u16(local + 26) + u16(local + 28);
      if (start + packed > directory || method === 0 && packed !== size) throw new Error(`${name}: invalid ZIP member size.`);
      expanded += size;
      if (size > maxFileBytes || expanded > maxBytes || members.length >= maxFiles) throw new Error('The ZIP contains too many files or exceeds the local expanded-size limit.');
      members.push({ name, method, start, packed, size, crc });
    }
    if (at !== end) throw new Error('Invalid ZIP directory size.');
    if (!members.length) throw new Error('The ZIP has no documents.');
    const output = [];
    for (const { name, method, start, packed, size, crc } of members) {
      const compressed = bytes.subarray(start, start + packed);
      const content = method === 0 ? compressed : await inflate(compressed, size);
      if (crc32(content) !== crc) throw new Error(`${name}: the ZIP member failed its CRC check.`);
      output.push(new File([content], name));
    }
    return output;
  }

  function pdfWriter() {
    const objects = ['', ''], pages = [];
    const reserve = () => objects.push(null);
    const set = (id, ...parts) => { objects[id - 1] = parts; return id; };
    const add = (...parts) => set(reserve(), ...parts);
    const stream = (dictionary, bytes) => add(`<< ${dictionary} /Length ${bytes.length} >>\nstream\n`, bytes, '\nendstream');
    function page(width, height, resources, contents) {
      pages.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources ${resources} /Contents ${contents} 0 R >>`));
    }
    function finish() {
      if (!pages.length) throw new Error('The PDF has no pages.');
      set(1, '<< /Type /Catalog /Pages 2 0 R >>');
      set(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map(page => `${page} 0 R`).join(' ')}] >>`);
      const output = [encode('%PDF-1.7\n'), new Uint8Array([37, 226, 227, 207, 211, 10])], offsets = [];
      let offset = 15;
      function append(value) {
        const bytes = typeof value === 'string' ? encode(value) : value;
        output.push(bytes); offset += bytes.length;
      }
      for (const [index, parts] of objects.entries()) {
        if (!parts) throw new Error('A referenced PDF object is missing.');
        offsets.push(offset); append(`${index + 1} 0 obj\n`);
        for (const part of parts) append(part);
        append('\nendobj\n');
      }
      append(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(at => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`);
      return { output, length: offset };
    }
    return { reserve, set, add, stream, pages, page, finish };
  }

  function pdfString(value) {
    // The built-in PDF fonts use WinAnsi; keep fixture currency characters as PDF octal escapes.
    const special = { '€': 128, '’': 146, '“': 147, '”': 148, '–': 150, '—': 151 };
    return `(${[...String(value)].map(char => {
      const point = special[char] || char.codePointAt(0);
      if (point >= 128 && point <= 255) return `\\${point.toString(8).padStart(3, '0')}`;
      if (/[()\\]/.test(char)) return `\\${char}`;
      return point >= 32 && point < 127 ? char : '?';
    }).join('')})`;
  }
  function receiptPages(pdf, lines) {
    const font = pdf.add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
    for (let i = 0; i < lines.length; i += 40) {
      const text = lines.slice(i, i + 40).map(line => `${pdfString(line)} Tj T*`).join('\n');
      const content = pdf.stream('', encode(`BT /F1 10 Tf 15 TL 26 682 Td\n${text}\nET`));
      pdf.page(500, 720, `<< /Font << /F1 ${font} 0 R >> >>`, content);
    }
  }
  function receiptPdf(lines) {
    const pdf = pdfWriter();
    receiptPages(pdf, lines);
    const { output, length } = pdf.finish(), bytes = new Uint8Array(length);
    let at = 0;
    for (const part of output) { bytes.set(part, at); at += part.length; }
    return bytes;
  }

  // Copy ordinary xref-table PDFs without interpreting their drawing commands or stream filters.
  // Encrypted, signed/incremental, and compressed-xref PDFs can still be exported as original ZIP members.
  const whitespace = /[\x00\t\n\f\r ]/;
  function tokens(text, stopAtStream = false) {
    const output = [];
    for (let at = 0; at < text.length;) {
      const start = at, char = text[at++];
      if (whitespace.test(char)) continue;
      if (char === '%') { while (at < text.length && !/[\r\n]/.test(text[at])) at++; continue; }
      if (char === '(') {
        let depth = 1;
        while (at < text.length && depth) {
          const c = text[at++];
          if (c === '\\') at++;
          else if (c === '(') depth++;
          else if (c === ')') depth--;
        }
        if (depth) throw new Error('Unterminated PDF string.');
      } else if (char === '<' && text[at] !== '<') {
        const end = text.indexOf('>', at);
        if (end === -1) throw new Error('Unterminated PDF hex string.');
        at = end + 1;
      } else if ((char === '<' || char === '>') && text[at] === char) at++;
      else if (!'[]<>(){}'.includes(char)) {
        while (at < text.length && !/[\x00\t\n\f\r <>()[\]{}%/]/.test(text[at])) at++;
      }
      const value = text.slice(start, at);
      if (stopAtStream && value === 'stream') break;
      output.push({ value, start, end: at });
    }
    return output;
  }
  const keyOf = (number, generation) => `${number} ${generation}`;
  const isNumber = token => /^\d+$/.test(token?.value || '');
  const isReference = (list, index) => isNumber(list[index]) && isNumber(list[index + 1]) && list[index + 2]?.value === 'R';
  function dictionary(list) {
    if (list[0]?.value !== '<<') throw new Error('Expected a PDF dictionary.');
    const entries = new Map();
    let i = 1;
    while (i < list.length && list[i].value !== '>>') {
      const key = list[i++], start = i;
      if (!key.value.startsWith('/') || !list[i]) throw new Error('Invalid PDF dictionary.');
      if (['<<', '['].includes(list[i].value)) {
        const balance = [];
        do {
          const value = list[i++]?.value;
          if (!value || (['>>', ']'].includes(value) && balance.pop() !== value)) throw new Error('Invalid PDF dictionary value.');
          if (value === '<<' || value === '[') balance.push(value === '<<' ? '>>' : ']');
        } while (balance.length);
      } else i += isReference(list, i) ? 3 : 1;
      entries.set(key.value, list.slice(start, i));
    }
    if (list[i]?.value !== '>>') throw new Error('Incomplete PDF dictionary.');
    return entries;
  }
  function reference(list) {
    if (!list || !isReference(list, 0)) throw new Error('Expected an indirect PDF object.');
    return keyOf(list[0].value, list[1].value);
  }
  function readPdf(bytes) {
    const text = latin.decode(bytes), footer = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(text);
    const xref = Number(footer?.[1]);
    if (!text.startsWith('%PDF-') || !footer || !text.startsWith('xref', xref)) throw new Error('Unsupported PDF cross-reference format; use ZIP to retain the original.');
    const trailerAt = text.indexOf('trailer', xref + 4);
    if (trailerAt === -1) throw new Error('The PDF trailer is missing.');
    const trailer = dictionary(tokens(text.slice(trailerAt + 7, footer.index)));
    if (['/Encrypt', '/Prev', '/XRefStm'].some(key => trailer.has(key))) throw new Error('Encrypted, revised, or hybrid PDFs cannot be split or combined locally.');
    const entries = text.slice(xref + 4, trailerAt).trim().split(/\s+/), offsets = new Map();
    for (let i = 0; i < entries.length;) {
      const first = Number(entries[i++]), count = Number(entries[i++]);
      if (!Number.isSafeInteger(first) || !Number.isSafeInteger(count) || count < 0 || count > (entries.length - i) / 3) throw new Error('Invalid PDF cross-reference table.');
      for (let k = 0; k < count; k++) {
        const offset = Number(entries[i++]), generation = Number(entries[i++]), kind = entries[i++];
        if (kind === 'n') {
          if (!Number.isSafeInteger(offset) || offset < 0 || offset >= xref || !Number.isSafeInteger(generation)) throw new Error('Invalid PDF object offset.');
          offsets.set(keyOf(first + k, generation), offset);
        } else if (kind !== 'f') throw new Error('Invalid PDF cross-reference entry.');
      }
    }
    const order = [...offsets].sort((a, b) => a[1] - b[1]), objects = new Map();
    for (const [index, [key, offset]] of order.entries()) {
      const end = order[index + 1]?.[1] ?? xref;
      const slice = text.slice(offset, end), head = /^(\d+)\s+(\d+)\s+obj\b/.exec(slice), tail = slice.lastIndexOf('endobj');
      if (!head || keyOf(head[1], head[2]) !== key || tail < head[0].length) throw new Error('Invalid PDF indirect object.');
      objects.set(key, { start: offset + head[0].length, end: offset + tail });
    }
    function object(key) {
      const info = objects.get(key);
      if (!info) throw new Error(`PDF object ${key} is missing.`);
      info.tokens ??= tokens(text.slice(info.start, info.end), true);
      return info;
    }
    const pages = [], visited = new Set(), inheritable = ['/Resources', '/MediaBox', '/CropBox', '/Rotate'];
    function visit(key, inherited, depth) {
      if (depth > 64 || visited.has(key)) throw new Error('Invalid PDF page tree.');
      visited.add(key);
      const { tokens: list, start } = object(key), entries = dictionary(list);
      for (const name of inheritable) if (entries.has(name)) inherited.set(name, { list: entries.get(name), start });
      if (entries.get('/Type')?.[0].value === '/Page') {
        if (!inherited.has('/MediaBox')) throw new Error('A PDF page has no dimensions.');
        pages.push({ key, entries, start, inherited });
        return;
      }
      const children = entries.get('/Kids');
      if (entries.get('/Type')?.[0].value !== '/Pages' || children?.[0].value !== '[' || children.at(-1).value !== ']') throw new Error('Invalid PDF page tree.');
      for (let i = 1; i < children.length - 1; i += 3) visit(reference(children.slice(i, i + 3)), new Map(inherited), depth + 1);
    }
    const root = dictionary(object(reference(trailer.get('/Root'))).tokens);
    visit(reference(root.get('/Pages')), new Map(), 0);
    if (!pages.length) throw new Error('The PDF has no pages.');
    return { bytes, object, pages, root };
  }

  function importPages(writer, source, pages) {
    const id = new Map(), pending = [];
    for (const page of pages) {
      const target = writer.reserve();
      id.set(page.key, target); writer.pages.push(target);
    }
    function mapped(key) {
      if (!id.has(key)) { id.set(key, writer.reserve()); pending.push(key); }
      return id.get(key);
    }
    function rewrite(list, base, start, end, output) {
      let cursor = start;
      for (let i = 0; i < list.length; i++) {
        if (!isReference(list, i)) continue;
        const at = base + list[i].start;
        output.push(source.bytes.subarray(cursor, at), `${mapped(reference(list.slice(i, i + 3)))} 0 R`);
        cursor = base + list[i + 2].end;
        i += 2;
      }
      output.push(source.bytes.subarray(cursor, end));
    }
    for (const { key, entries, start, inherited } of pages) {
      const output = ['<< /Parent 2 0 R'];
      for (const [name, list] of entries) {
        if (name === '/Parent') continue;
        output.push(` ${name} `);
        rewrite(list, start, start + list[0].start, start + list.at(-1).end, output);
      }
      for (const [name, field] of inherited) {
        if (entries.has(name)) continue;
        output.push(` ${name} `);
        rewrite(field.list, field.start, field.start + field.list[0].start, field.start + field.list.at(-1).end, output);
      }
      writer.set(id.get(key), ...output, ' >>');
    }
    for (const key of pending) {
      const item = source.object(key), output = [];
      rewrite(item.tokens, item.start, item.start, item.end, output);
      writer.set(id.get(key), ...output);
    }
  }

  function splitPdf(bytes, { maxPages, maxBytes, byBookmark = false }) {
    const source = readPdf(bytes);
    if (source.pages.length > maxPages) throw new Error(`Choose a PDF with no more than ${maxPages} pages.`);
    if (source.pages.length === 1) {
      if (bytes.length > maxBytes) throw new Error('The PDF exceeds the local staging limit.');
      return [new Blob([bytes], { type: mime.PDF })];
    }
    let starts = source.pages.map((_, index) => index);
    if (byBookmark) {
      const outlines = source.root.get('/Outlines');
      const pageIndex = new Map(source.pages.map((page, index) => [page.key, index]));
      const cuts = new Set([0]), seen = new Set();
      let next = outlines && dictionary(source.object(reference(outlines)).tokens).get('/First');
      while (next) {
        const key = reference(next);
        if (seen.has(key) || seen.size >= 1000) throw new Error('Invalid PDF bookmark list.');
        seen.add(key);
        const bookmark = dictionary(source.object(key).tokens);
        let destination = bookmark.get('/Dest');
        const action = bookmark.get('/A');
        if (!destination && action) {
          const fields = dictionary(isReference(action, 0) ? source.object(reference(action)).tokens : action);
          if (fields.get('/S')?.[0].value === '/GoTo') destination = fields.get('/D');
        }
        if (destination?.[0].value === '[' && isReference(destination, 1)) {
          const index = pageIndex.get(reference(destination.slice(1, 4)));
          if (index !== undefined) cuts.add(index);
        }
        next = bookmark.get('/Next');
      }
      if (cuts.size === 1) throw new Error('No document boundaries were found in the top-level PDF bookmarks. Use One document per page or One document per file.');
      starts = [...cuts].sort((a, b) => a - b);
    }
    return starts.map((start, index) => {
      const pdf = pdfWriter();
      importPages(pdf, source, source.pages.slice(start, starts[index + 1]));
      const { output, length } = pdf.finish();
      maxBytes -= length;
      if (maxBytes < 0) throw new Error('The split pages exceed the local staging limit.');
      return new Blob(output, { type: mime.PDF });
    });
  }

  async function imagePage(pdf, bytes, type) {
    let image;
    try { image = await createImageBitmap(new Blob([bytes], { type })); }
    catch { throw new Error('This image could not be decoded.'); }
    let jpg, width, height;
    try {
      const ratio = Math.min(1, 4096 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      width = canvas.width = Math.max(1, Math.round(image.width * ratio));
      height = canvas.height = Math.max(1, Math.round(image.height * ratio));
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); ctx.drawImage(image, 0, 0, width, height);
      jpg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.96));
    } finally { image.close(); }
    if (!jpg) throw new Error('This image could not be rendered for PDF.');
    const xobject = pdf.stream(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, new Uint8Array(await jpg.arrayBuffer()));
    const scale = 550 / Math.max(width, height), w = (width * scale).toFixed(3), h = (height * scale).toFixed(3);
    const content = pdf.stream('', encode(`q ${w} 0 0 ${h} 0 0 cm /Photo Do Q`));
    pdf.page(w, h, `<< /XObject << /Photo ${xobject} 0 R >> >>`, content);
  }

  async function generate(entry) {
    const format = String(entry.format || 'CSV').toUpperCase();
    if (format === 'CSV') {
      if (!entry.rows?.length) throw new Error('This export has no saved CSV rows.');
      const rows = entry.rows.map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','));
      return new Blob([rows.join('\r\n'), '\r\n'], { type: mime.CSV });
    }
    if (!['PDF', 'ZIP'].includes(format)) throw new Error('Unknown export format.');
    if (!entry.documents?.length) throw new Error('This export has no saved original files.');
    if (format === 'PDF' && entry.documents.length > 250) throw new Error('Choose at most 250 documents for PDF or export as ZIP.');
    const lone = entry.documents.length === 1 && entry.documents[0].files?.length === 1 ? entry.documents[0].files[0] : null;
    if (format === 'PDF' && !entry.pdfHeaders && lone && (!lone.dataUrl || lone.mime === mime.PDF)) {
      const { bytes } = originalBytes(lone);
      if (latin.decode(bytes.subarray(0, 5)) !== '%PDF-' || !latin.decode(bytes.subarray(-1024)).includes('%%EOF')) {
        throw new Error(`${lone.name}: not a complete PDF.`);
      }
      return new Blob([bytes], { type: mime.PDF });
    }
    const archive = [], pdf = format === 'PDF' ? pdfWriter() : null;
    for (const doc of entry.documents) {
      if (!doc.files?.length) throw new Error(`${doc.filename || doc.id}: no original files were saved.`);
      if (pdf && entry.pdfHeaders) receiptPages(pdf, [`Item ID: ${doc.id}`, doc.filename || '']);
      for (const file of doc.files) {
        try {
          const { type, bytes } = originalBytes(file);
          if (!pdf) {
            let name = safeName(file.name || doc.filename);
            if (!file.dataUrl) name = `${name.replace(/\.[^.]+$/, '')}.pdf`;
            archive.push({ name: entry.zipNaming === 'Item ID and filename' ? `${doc.id}-${name}` : name, bytes });
          } else if (type === mime.PDF) {
            const source = readPdf(bytes);
            importPages(pdf, source, source.pages);
          } else if (['image/jpeg', 'image/png'].includes(type)) await imagePage(pdf, bytes, type);
          else throw new Error('This file format cannot be included in a combined PDF. Use ZIP for the original.');
        } catch (error) { throw new Error(`${file.name || doc.filename || doc.id}: ${error.message}`); }
      }
    }
    return pdf ? new Blob(pdf.finish().output, { type: mime.PDF }) : zip(archive);
  }

  async function download(entry) {
    const blob = await generate(entry);
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = suffix(safeName(entry.name), String(entry.format || 'CSV').toLowerCase());
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.DextFiles = Object.freeze({ download, generate, unzip, splitPdf, originalData });
})();