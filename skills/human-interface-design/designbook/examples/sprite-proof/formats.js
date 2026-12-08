/* Offline file formats for Sprite Proof. The editable ASE subset follows
 * Aseprite v1.3.18.6 docs/ase-file-specs.md; no application state lives here. */
window.SpriteFormats = (() => {
  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder('utf-8', { fatal: true });
  const directions = ['forward', 'reverse', 'pingpong', 'pingpong_reverse'];
  const maxSide = 512;
  const maxCells = 8_388_608;
  const hex = byte => byte.toString(16).padStart(2, '0');
  const color = (r, g, b) => '#' + hex(r) + hex(g) + hex(b);
  const rgb = value => {
    const number = Number.parseInt(value.slice(1), 16);
    return [number >> 16, number >> 8 & 255, number & 255];
  };
  function requireFormat(ok, message = 'Invalid or incomplete Aseprite file.') {
    if (!ok) throw new Error(message);
  }

  function writer() {
    let buffer = new Uint8Array(128), length = 0;
    let view = new DataView(buffer.buffer);
    function reserve(size) {
      const offset = length;
      length += size;
      if (length > buffer.length) {
        const next = new Uint8Array(Math.max(length, buffer.length * 2));
        next.set(buffer);
        buffer = next;
        view = new DataView(buffer.buffer);
      }
      return offset;
    }
    return {
      get offset() { return length; },
      byte(value) { const offset = reserve(1); buffer[offset] = value; },
      word(value) { const offset = reserve(2); view.setUint16(offset, value, true); },
      dword(value) { const offset = reserve(4); this.patch(offset, value); },
      patch(offset, value) { view.setUint32(offset, value, true); },
      patchWord(offset, value) { view.setUint16(offset, value, true); },
      skip: reserve,
      bytes(value) { const offset = reserve(value.length); buffer.set(value, offset); },
      pixel(value) {
        const offset = reserve(4);
        if (value !== null) view.setUint32(offset, (Number.parseInt(value.slice(1), 16) << 8) | 255);
      },
      string(value) {
        const bytes = textEncoder.encode(value);
        requireFormat(bytes.length <= 65535, 'An Aseprite name is too long.');
        this.word(bytes.length);
        this.bytes(bytes);
      },
      finish() { return buffer.subarray(0, length); }
    };
  }

  function reader(bytes) {
    let offset = 0;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    function take(size) {
      requireFormat(size >= 0 && offset + size <= bytes.length);
      const start = offset;
      offset += size;
      return start;
    }
    return {
      get remaining() { return bytes.length - offset; },
      byte() { return view.getUint8(take(1)); },
      word() { return view.getUint16(take(2), true); },
      short() { return view.getInt16(take(2), true); },
      dword() { return view.getUint32(take(4), true); },
      skip: take,
      bytes(size) { const start = take(size); return bytes.subarray(start, offset); },
      string() { return textDecoder.decode(this.bytes(this.word())); }
    };
  }

  function chunk(out, type, fill) {
    const start = out.skip(4);
    out.word(type);
    fill();
    out.patch(start, out.offset - start);
  }

  function nativeLayers(doc) {
    const byParent = new Map();
    for (const layer of doc.layers) {
      requireFormat(layer.kind === 'image' || layer.kind === 'group', 'Tilemap layers cannot be saved as editable Aseprite files here.');
      if (!byParent.has(layer.parentId)) byParent.set(layer.parentId, []);
      byParent.get(layer.parentId).push(layer);
    }
    const ordered = [];
    function visit(parentId, depth) {
      const siblings = byParent.get(parentId) || [];
      for (let i = siblings.length - 1; i >= 0; i--) {
        const layer = siblings[i];
        ordered.push({ layer, depth, links: new Map() });
        if (layer.kind === 'group') visit(layer.id, depth + 1);
      }
    }
    visit(null, 0);
    requireFormat(ordered.length === doc.layers.length, 'The sprite contains an invalid layer hierarchy.');
    return ordered;
  }

  function aseprite(doc) {
    const layers = nativeLayers(doc);
    const out = writer();
    requireFormat(doc.width <= maxSide && doc.height <= maxSide && layers.length <= 256 && doc.frames.length <= 1024 &&
      doc.palette.length <= 4096 && doc.tags.length <= 65535 &&
      doc.frames.every(frame => Number.isInteger(frame.duration) && frame.duration > 0 && frame.duration <= 65535),
      'This sprite exceeds the editable Aseprite subset limits.');
    let imageCells = 0;
    out.skip(4);
    out.word(0xa5e0);
    out.word(doc.frames.length);
    out.word(doc.width);
    out.word(doc.height);
    out.word(32);
    out.dword(3); // Layer opacity is valid for normal layers and groups.
    out.word(doc.frames[0].duration);
    out.skip(12);
    out.word(doc.palette.length);
    out.byte(1); out.byte(1);
    out.skip(92);

    doc.frames.forEach(({ duration }, frame) => {
      const start = out.skip(4);
      out.word(0xf1fa);
      const oldCountOffset = out.skip(2);
      out.word(duration); out.skip(2);
      const countOffset = out.skip(4);
      let count = 0;
      function append(type, fill) { chunk(out, type, fill); count++; }
      if (frame === 0) {
        for (const { layer, depth } of layers) append(0x2004, () => {
          out.word((layer.visible ? 1 : 0) | (layer.locked ? 0 : 2) | (layer.continuous ? 16 : 0));
          out.word(layer.kind === 'group' ? 1 : 0);
          out.word(depth); out.skip(6);
          out.byte(layer.opacity); out.skip(3); out.string(layer.name);
        });
        if (doc.palette.length) append(0x2019, () => {
          out.dword(doc.palette.length); out.dword(0); out.dword(doc.palette.length - 1); out.skip(8);
          for (const value of doc.palette) { out.word(0); out.bytes(rgb(value)); out.byte(255); }
        });
        if (doc.tags.length) {
          append(0x2018, () => {
            out.word(doc.tags.length); out.skip(8);
            for (const tag of doc.tags) {
              out.word(tag.from); out.word(tag.to); out.byte(directionIndex(tag.direction)); out.skip(8);
              out.bytes(rgb(tag.color)); out.byte(0); out.string(tag.name);
            }
          });
          for (const tag of doc.tags) append(0x2020, () => {
            out.dword(2); out.bytes(rgb(tag.color)); out.byte(255);
          });
        }
      }
      layers.forEach(({ layer, links }, index) => {
        const cel = layer.kind === 'image' && layer.cels[frame];
        if (!cel) return;
        const link = links.get(cel);
        if (link === undefined) {
          imageCells += doc.width * doc.height;
          requireFormat(imageCells <= maxCells, 'The sprite contains more cel pixels than this editor supports.');
        }
        append(0x2005, () => {
          out.word(index); out.skip(4); out.byte(layer.celOpacity?.[frame] ?? 255);
          out.word(link === undefined ? 0 : 1); out.skip(7);
          if (link !== undefined) { out.word(link); return; }
          links.set(cel, frame);
          out.word(doc.width); out.word(doc.height);
          for (const pixel of cel) out.pixel(pixel);
        });
      });
      out.patchWord(oldCountOffset, Math.min(count, 0xffff));
      out.patch(countOffset, count);
      out.patch(start, out.offset - start);
    });
    out.patch(0, out.offset);
    return new Blob([out.finish()], { type: 'application/octet-stream' });
  }

  function directionIndex(value) {
    const index = directions.indexOf(value);
    requireFormat(index >= 0, 'The sprite has an unknown tag direction.');
    return index;
  }

  async function inflate(bytes, length) {
    requireFormat(typeof DecompressionStream === 'function', 'This browser cannot read compressed Aseprite cels.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const result = new Uint8Array(length);
    let offset = 0;
    try {
      while (true) {
        const { value, done } = await stream.read();
        if (done) break;
        requireFormat(offset + value.length <= length);
        result.set(value, offset);
        offset += value.length;
      }
      requireFormat(offset === length);
      return result;
    } finally {
      await stream.cancel().catch(() => {});
    }
  }

  function makeCells(bytes, width, height, sourceWidth, sourceHeight, x, y) {
    const pixels = Array(width * height).fill(null);
    for (let row = 0; row < sourceHeight; row++) {
      for (let col = 0; col < sourceWidth; col++) {
        const offset = 4 * (row * sourceWidth + col);
        if (col + x < 0 || col + x >= width || row + y < 0 || row + y >= height) {
          requireFormat(!bytes[offset + 3], 'This file has cel pixels outside the editable canvas.');
          continue;
        }
        const alpha = bytes[offset + 3];
        requireFormat(alpha === 0 || alpha === 255, 'This editor supports transparent or opaque pixels; partial pixel alpha cannot be preserved.');
        if (alpha) pixels[(row + y) * width + col + x] = color(bytes[offset], bytes[offset + 1], bytes[offset + 2]);
      }
    }
    return pixels;
  }

  async function readAseprite(file) {
    requireFormat(file.size <= 64 * 1024 * 1024, 'This editor can open Aseprite files up to 64 MB.');
    const data = reader(new Uint8Array(await file.arrayBuffer()));
    requireFormat(data.dword() === file.size && data.word() === 0xa5e0);
    const frameCount = data.word(), width = data.word(), height = data.word(), depth = data.word();
    requireFormat(frameCount > 0 && frameCount <= 1024 && width > 0 && width <= maxSide && height > 0 && height <= maxSide,
      `This editor supports up to ${maxSide} × ${maxSide} pixels and 1024 frames.`);
    requireFormat(depth === 32, 'This editor opens RGBA Aseprite sprites, not indexed or grayscale files.');
    const flags = data.dword(), defaultDuration = data.word();
    data.skip(14);
    const aspectX = data.byte(), aspectY = data.byte();
    requireFormat(!aspectX || !aspectY || aspectX === aspectY, 'This editor opens Aseprite sprites with square pixels only.');
    data.skip(92);
    const frames = [], layerList = [], roots = [], stack = [], tags = [];
    let palette = [], modernPalette = false, imageCells = 0;
    for (let frame = 0; frame < frameCount; frame++) {
      const size = data.dword();
      const input = reader(data.bytes(size - 4));
      requireFormat(input.word() === 0xf1fa);
      const oldCount = input.word(), duration = input.word();
      input.skip(2);
      const newCount = input.dword(), count = newCount || oldCount;
      frames.push({ duration: duration || defaultDuration || 100 });
      let tagColorIndex = -1;
      for (let index = 0; index < count; index++) {
        const length = input.dword();
        const type = input.word();
        const body = reader(input.bytes(length - 6));
        if (type !== 0x2020) tagColorIndex = -1;
        if (type === 0x2004) {
          const layerFlags = body.word(), layerType = body.word(), level = body.word();
          requireFormat(frame === 0 && level <= stack.length && layerList.length < 256);
          requireFormat(layerType <= 1 && !(layerFlags & 64), 'Tilemaps and reference layers cannot be edited in this browser.');
          body.skip(4);
          requireFormat(body.word() === 0, 'This editor only supports Normal layer blending.');
          const opacity = body.byte();
          body.skip(3);
          stack.length = level;
          const parent = stack.at(-1);
          requireFormat(!parent || parent.layer.kind === 'group');
          const layer = {
            id: `layer-${layerList.length + 1}`, name: body.string(), visible: !!(layerFlags & 1),
            locked: !(layerFlags & 2), continuous: Boolean(layerFlags & 16),
            opacity: flags & (layerType ? 2 : 1) ? opacity : 255,
            kind: layerType ? 'group' : 'image', parentId: parent?.layer.id ?? null,
            cels: Array(frameCount).fill(null)
          };
          const node = { layer, children: [] };
          layerList.push(layer);
          (parent ? parent.children : roots).push(node);
          stack.push(node);
        } else if (type === 0x2005) {
          const layer = layerList[body.word()];
          const x = body.short(), y = body.short(), opacity = body.byte(), encoding = body.word();
          requireFormat(layer?.kind === 'image' && !layer.cels[frame]);
          requireFormat(body.short() === 0, 'Custom cel stacking order is outside this editable subset.');
          body.skip(5);
          if (encoding === 1) {
            const reference = body.word();
            requireFormat(reference < frame && layer.cels[reference]);
            requireFormat(x === layer.celOrigins[reference][0] && y === layer.celOrigins[reference][1],
              'Linked cels with different positions are outside this editable subset.');
            layer.cels[frame] = layer.cels[reference];
          } else {
            requireFormat(encoding === 0 || encoding === 2, 'This cel type is outside the editable Aseprite subset.');
            const w = body.word(), h = body.word();
            imageCells += width * height;
            requireFormat(w > 0 && h > 0 && w <= maxSide && h <= maxSide && imageCells <= maxCells,
              'The sprite contains more cel pixels than this editor supports.');
            const pixels = encoding === 0 ? body.bytes(w * h * 4) : await inflate(body.bytes(body.remaining), w * h * 4);
            layer.cels[frame] = makeCells(pixels, width, height, w, h, x, y);
          }
          (layer.celOrigins ??= [])[frame] = [x, y];
          if (opacity !== 255) (layer.celOpacity ??= Array(frameCount).fill(null))[frame] = opacity;
        } else if (type === 0x2019) {
          const length = body.dword(), first = body.dword(), last = body.dword();
          requireFormat(length <= 4096 && last < length && first <= last);
          requireFormat(frame === 0, 'Changing palettes between frames is outside this editable subset.');
          if (!modernPalette) palette = [];
          modernPalette = true;
          palette.length = length;
          body.skip(8);
          for (let i = first; i <= last; i++) {
            const entryFlags = body.word();
            palette[i] = color(body.byte(), body.byte(), body.byte());
            body.byte();
            if (entryFlags & 1) body.string();
          }
        } else if ((type === 0x0004 || type === 0x0011) && !modernPalette) {
          const packets = body.word();
          const scale = type === 0x0011 ? 255 / 63 : 1;
          requireFormat(frame === 0, 'Changing palettes between frames is outside this editable subset.');
          let cursor = 0;
          for (let p = 0; p < packets; p++) {
            cursor += body.byte();
            const colors = body.byte() || 256;
            requireFormat(cursor + colors <= 4096);
            const component = () => Math.min(255, Math.round(body.byte() * scale));
            for (let i = 0; i < colors; i++) palette[cursor++] = color(component(), component(), component());
          }
        } else if (type === 0x2018) {
          const length = body.word();
          body.skip(8);
          tagColorIndex = length ? tags.length : -1;
          for (let i = 0; i < length; i++) {
            const from = body.word(), to = body.word(), direction = directions[body.byte()];
            requireFormat(from <= to && to < frameCount && direction);
            requireFormat(body.word() === 0, 'Tag repeat counts cannot be preserved in this editor.');
            body.skip(6);
            const tagColor = color(body.byte(), body.byte(), body.byte());
            body.skip(1);
            tags.push({ name: body.string(), from, to, direction, color: tagColor });
          }
        } else if (type === 0x2020 && tagColorIndex >= 0 && tagColorIndex < tags.length) {
          const fields = body.dword(), tag = tags[tagColorIndex++];
          requireFormat(!(fields & 5), 'Tag text and custom properties cannot be preserved in this editor.');
          if (fields & 2) tag.color = color(body.byte(), body.byte(), body.byte());
        } else if (type === 0x2007 && body.remaining) {
          requireFormat(body.word() <= 1 && body.word() === 0, 'Custom color profiles cannot be preserved in this editor.');
        } else if (type === 0x2006 && body.remaining) {
          requireFormat(!body.dword(), 'Scaled reference cels are outside this editable subset.');
        } else if (type === 0x2022 || type === 0x2023) {
          throw new Error('Slices and tilesets cannot be preserved. Open this sprite in Aseprite.');
        }
      }
    }
    requireFormat(!data.remaining && layerList.some(layer => layer.kind === 'image'));
    const layers = [];
    function topFirst(nodes) {
      for (let i = nodes.length - 1; i >= 0; i--) {
        const { layer, children } = nodes[i];
        delete layer.celOrigins;
        layers.push(layer);
        topFirst(children);
      }
    }
    topFirst(roots);
    return { width, height, frames, layers, tags, palette: palette.filter(Boolean) };
  }

  function canvas(width, height) {
    const target = document.createElement('canvas');
    target.width = width; target.height = height;
    return target;
  }

  async function readPNG(file) {
    const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
    const header = await file.slice(0, 24).arrayBuffer();
    const signature = new Uint8Array(header);
    requireFormat(header.byteLength === 24 && pngSignature.every((n, i) => signature[i] === n), 'This file is not a PNG.');
    const view = new DataView(header);
    const width = view.getUint32(16), height = view.getUint32(20);
    requireFormat(width > 0 && width <= maxSide && height > 0 && height <= maxSide,
      `This editor supports PNG images up to ${maxSide} × ${maxSide} pixels.`);
    // acTL precedes the first image data chunk in animated PNG files.
    for (let offset = 8; offset + 8 <= file.size;) {
      const chunk = new DataView(await file.slice(offset, offset + 8).arrayBuffer());
      const type = chunk.getUint32(4);
      requireFormat(type !== 0x6163544c, 'Animated PNG cannot be reopened as editable frames in this browser.');
      if (type === 0x49444154) break;
      offset += chunk.getUint32(0) + 12;
    }
    const bitmap = await createImageBitmap(file);
    try {
      const context = canvas(width, height).getContext('2d');
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      return { width, height, pixels: makeCells(data, width, height, width, height, 0, 0) };
    } finally {
      bitmap.close();
    }
  }

  function png(canvas) {
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('The browser could not encode the PNG.'));
    }, 'image/png'));
  }

  function framePNG(doc, frame, scale, layerId) {
    const image = canvas(doc.width, doc.height);
    const pixels = Sprite.composite(sheetSource(doc, layerId), frame);
    image.getContext('2d').putImageData(new ImageData(pixels, doc.width, doc.height), 0, 0);
    if (scale === 1) return png(image);
    const result = canvas(doc.width * scale, doc.height * scale);
    const context = result.getContext('2d');
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, result.width, result.height);
    return png(result);
  }

  function gifPixels(out, indices, width, height, scale, minimum) {
    const clear = 1 << minimum, end = clear + 1, bits = minimum + 1;
    const block = new Uint8Array(255);
    let used = 0, packed = 0, pending = 0, literals = 0;
    function flush() {
      if (!used) return;
      out.byte(used);
      out.bytes(block.subarray(0, used));
      used = 0;
    }
    function writeByte(value) {
      block[used++] = value;
      if (used === block.length) flush();
    }
    function code(value) {
      packed |= value << pending;
      pending += bits;
      if (pending >= 8) {
        writeByte(packed & 255);
        packed >>>= 8;
        pending -= 8;
      }
      if (pending === 8) { writeByte(packed); packed = pending = 0; }
    }
    code(clear);
    for (let y = 0; y < height * scale; y++) {
      const row = Math.floor(y / scale) * width;
      for (let x = 0; x < width; x++) {
        for (let repeat = 0; repeat < scale; repeat++) {
          // Emit literal LZW codes and reset before the decoder widens them.
          if (literals === clear - 2) { code(clear); literals = 0; }
          code(indices[row + x]);
          literals++;
        }
      }
    }
    code(end);
    if (pending) writeByte(packed);
    flush();
    out.byte(0);
  }

  function gif(doc, { frame, tag, layerId, scale, loop }) {
    const source = sheetSource(doc, layerId);
    const first = frame ?? tag?.from ?? 0, last = frame ?? tag?.to ?? doc.frames.length - 1;
    const order = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    if (tag?.direction.endsWith('reverse')) order.reverse();
    if (tag?.direction.startsWith('pingpong')) order.push(...order.slice(1, -1).reverse());
    const width = doc.width * scale, height = doc.height * scale;
    requireFormat(width <= 65535 && height <= 65535 && width * height * order.length <= 16_777_216,
      'The GIF is too large. Export fewer frames or use a smaller resize.');

    const out = writer();
    out.bytes(textEncoder.encode('GIF89a'));
    out.word(width); out.word(height);
    out.byte(0xf0); out.skip(2); // Background index 0; a two-entry global palette.
    out.skip(6);
    if (loop) {
      out.bytes([0x21, 0xff, 11]);
      out.bytes(textEncoder.encode('NETSCAPE2.0'));
      out.bytes([3, 1, 0, 0, 0]);
    }
    const indices = new Uint8Array(doc.width * doc.height);
    for (const index of order) {
      const pixels = Sprite.composite(source, index);
      const palette = new Map();
      for (let i = 0; i < indices.length; i++) {
        const offset = 4 * i;
        if (pixels[offset + 3] < 128) { indices[i] = 0; continue; }
        const key = pixels[offset] << 16 | pixels[offset + 1] << 8 | pixels[offset + 2];
        let colorIndex = palette.get(key);
        if (colorIndex === undefined) {
          requireFormat(palette.size < 255, `Frame ${index + 1} exceeds 255 opaque colors. Use fewer colors or export PNG.`);
          colorIndex = palette.size + 1;
          palette.set(key, colorIndex);
        }
        indices[i] = colorIndex;
      }
      const depth = Math.max(2, Math.ceil(Math.log2(palette.size + 1)));
      out.bytes([0x21, 0xf9, 4, 9]); // Restore background; index 0 is transparent.
      out.word(Math.min(65535, Math.max(1, Math.round(doc.frames[index].duration / 10))));
      out.skip(2);
      out.byte(0x2c); out.skip(4);
      out.word(width); out.word(height);
      out.byte(0x80 | (depth - 1));
      out.skip(3);
      for (const value of palette.keys()) {
        out.byte(value >> 16); out.byte(value >> 8); out.byte(value);
      }
      out.skip(3 * ((1 << depth) - palette.size - 1));
      out.byte(depth);
      gifPixels(out, indices, doc.width, doc.height, scale, depth);
    }
    out.byte(0x3b);
    return new Blob([out.finish()], { type: 'image/gif' });
  }

  function sheetSource(doc, layerId) {
    if (!layerId) return doc;
    const included = new Set([layerId]);
    const ancestors = new Set();
    const byId = new Map(doc.layers.map(layer => [layer.id, layer]));
    const selected = byId.get(layerId);
    requireFormat(selected, 'The chosen layer no longer exists.');
    for (let id = selected.parentId; id; id = byId.get(id).parentId) ancestors.add(id);
    for (const layer of doc.layers) if (included.has(layer.parentId)) included.add(layer.id);
    return { ...doc, layers: doc.layers.filter(layer => included.has(layer.id) || ancestors.has(layer.id)).map(layer =>
      layer.id === layerId || ancestors.has(layer.id) ? { ...layer, visible: true } : layer) };
  }

  function sheet(doc, options) {
    const { layout, columns, rows, border, gap, inner, powerOfTwo } = options;
    const source = sheetSource(doc, options.layer);
    const tag = options.tag;
    const first = options.frame ?? tag?.from ?? 0, last = options.frame ?? tag?.to ?? doc.frames.length - 1;
    const samples = [];
    const frameKeys = [], duplicateKeys = new Map();
    for (let i = first; i <= last; i++) {
      const pixels = Sprite.composite(source, i);
      if (options.ignoreEmpty && !pixels.some((value, index) => index % 4 === 3 && value)) continue;
      let slot;
      let matches;
      if (options.merge) {
        let hash = 2166136261;
        for (const value of pixels) hash = Math.imul(hash ^ value, 16777619);
        if (!duplicateKeys.has(hash)) duplicateKeys.set(hash, []);
        matches = duplicateKeys.get(hash);
        slot = matches.find(index => pixels.every((value, p) => value === samples[index][p]));
      }
      if (slot === undefined) {
        requireFormat((samples.length + 1) * doc.width * doc.height <= 16_777_216, 'The sheet has too many pixels. Select fewer frames.');
        slot = samples.length;
        samples.push(pixels);
        matches?.push(slot);
      }
      frameKeys.push({ i, slot });
    }
    requireFormat(samples.length, 'No matching non-empty frames to export.');
    const count = samples.length;
    const across = layout === 'vertical' ? 1 : layout === 'horizontal' ? count : layout === 'columns' ? Math.ceil(count / rows) : Math.min(count, columns);
    const down = layout === 'columns' ? Math.min(count, rows) : Math.ceil(count / across);
    const tileW = doc.width + 2 * inner, tileH = doc.height + 2 * inner;
    const round = value => powerOfTwo ? 2 ** Math.ceil(Math.log2(value)) : value;
    const w = round(2 * border + across * tileW + (across - 1) * gap);
    const h = round(2 * border + down * tileH + (down - 1) * gap);
    requireFormat(w <= 8192 && h <= 8192 && w * h <= 16_777_216, 'The sheet is too large. Use fewer frames or smaller padding.');
    const image = canvas(w, h), context = image.getContext('2d');
    const width = doc.width, height = doc.height;
    function position(slot) {
      const col = layout === 'columns' ? Math.floor(slot / down) : slot % across;
      const row = layout === 'columns' ? slot % down : Math.floor(slot / across);
      return { x: border + inner + col * (tileW + gap), y: border + inner + row * (tileH + gap) };
    }
    samples.forEach((pixels, slot) => {
      const { x, y } = position(slot);
      context.putImageData(new ImageData(pixels, width, height), x, y);
    });
    const records = frameKeys.map(({ i, slot }) => ({
      filename: `${options.base} ${i}.aseprite`, frame: { ...position(slot), w: width, h: height },
      rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: width, h: height },
      sourceSize: { w: width, h: height }, duration: doc.frames[i].duration
    }));
    const meta = { app: 'Sprite Proof', version: '1.0', image: options.imageName, format: 'RGBA8888', size: { w, h }, scale: '1' };
    if (options.listTags) meta.frameTags = doc.tags.flatMap(item => {
      const from = frameKeys.findIndex(({ i }) => i >= item.from && i <= item.to);
      if (from < 0) return [];
      const to = frameKeys.findLastIndex(({ i }) => i >= item.from && i <= item.to);
      return [{ name: item.name, from, to, direction: item.direction, color: item.color }];
    });
    if (options.listLayers) meta.layers = source.layers.filter(layer => layer.visible).map(({ name, opacity }) => ({ name, opacity, blendMode: 'normal' }));
    const frames = options.array ? records : Object.fromEntries(records.map(({ filename, ...record }) => [filename, record]));
    return { image, data: { frames, meta } };
  }

  return { maxSide, aseprite, readAseprite, readPNG, png, framePNG, gif, sheet };
})();