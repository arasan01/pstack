const ProgramCanvas = (() => {
  function surface(width, height, opaque = false) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: !opaque });
    if (!context || canvas.width !== width || canvas.height !== height) {
      throw new Error('Could not create the Program canvas at the selected resolution.');
    }
    return context;
  }

  function writeText(context, label, width, height, scale) {
    const size = label.size * scale;
    const lineHeight = size * 1.1;
    context.font = `600 ${size}px ${label.family}`;
    context.fillStyle = label.fill;
    context.textBaseline = 'alphabetic';
    const metrics = context.measureText('Mg');
    const ascent = metrics.fontBoundingBoxAscent ?? size * 0.8;
    const descent = metrics.fontBoundingBoxDescent ?? size * 0.2;
    let baseline = (lineHeight + ascent - descent) / 2;
    const text = label.textCase === 'uppercase' ? label.text.toUpperCase()
      : label.textCase === 'lowercase' ? label.text.toLowerCase() : label.text;
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of paragraph.match(/\S+|[^\S\n]+/g) ?? []) {
        if (line && /\S/.test(word) && context.measureText(line + word).width > width) {
          context.fillText(line, 0, baseline);
          baseline += lineHeight;
          if (baseline - ascent >= height) return;
          line = '';
        }
        line += word;
      }
      context.fillText(line, 0, baseline);
      baseline += lineHeight;
      if (baseline - ascent >= height) return;
    }
  }

  async function open({ width, height, fps }, logical, readProgram, appearance) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || !Number.isFinite(fps) || fps <= 0) {
      throw new Error('Program recording requires a positive resolution and frame rate.');
    }
    const display = surface(width, height, true);
    const outgoing = surface(width, height, true);
    let incoming;
    const scratch = [];
    const images = new Map();
    const blobURLs = new Set();
    let timer;
    let committed;
    let progress = 0;
    let waiting;
    let closed = false;

    function close() {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      for (const url of blobURLs) URL.revokeObjectURL(url);
      blobURLs.clear();
      images.clear();
    }

    function imageAsset(layer, visual) {
      const key = visual.url ?? visual.svg;
      if (!key) {
        if (layer.imageData || layer.art) throw new Error(`The Program image “${layer.imageName || layer.name}” is unavailable.`);
        return null;
      }
      if (images.has(key)) return images.get(key);
      const asset = { bitmap: null };
      let url = visual.url;
      if (!url) {
        const svg = visual.svg.replace(/^<svg\b/, `<svg width="${logical.width}" height="${logical.height}"`);
        url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        blobURLs.add(url);
      }
      asset.load = new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => { asset.bitmap = image; resolve(); };
        image.onerror = () => reject(new Error(`Could not decode the Program image “${layer.imageName || layer.name}”.`));
        image.src = url;
      });
      images.set(key, asset);
      return asset;
    }

    function prepare(layers, loads) {
      const result = [];
      for (let index = layers.length - 1; index >= 0; index--) {
        const layer = layers[index];
        if (!layer.visible || layer.type === 'audio' || layer.w <= 0 || layer.h <= 0) continue;
        const visual = appearance(layer);
        if (!visual.opacity) continue;
        const node = { layer, visual };
        if (layer.type === 'image') {
          node.asset = imageAsset(layer, visual);
          if (node.asset && !node.asset.bitmap) loads.add(node.asset.load);
        } else if (layer.type === 'scene') node.children = prepare(layer.layers ?? [], loads);
        result.push(node);
      }
      return result;
    }

    function drawLayers(context, nodes, frameWidth, frameHeight, depth = 0) {
      const scaleX = frameWidth / logical.width;
      const scaleY = frameHeight / logical.height;
      for (const node of nodes) {
        const { layer, visual } = node;
        const w = layer.w * scaleX;
        const h = layer.h * scaleY;
        context.save();
        context.translate(layer.x * scaleX + w / 2, layer.y * scaleY + h / 2);
        context.rotate(visual.rotation * Math.PI / 180);
        context.translate(-w / 2, -h / 2);
        context.beginPath();
        context.rect(0, 0, w, h);
        context.clip();
        context.globalAlpha = visual.opacity;
        if (visual.brightness === 1 && (!node.children || visual.opacity === 1)) {
          drawContent(context, node, w, h, scaleX, depth);
        } else {
          // Composite nested scenes before applying their group opacity or brightness.
          const pixelX = Math.min(width, Math.max(1, Math.ceil(w * width / logical.width)));
          const pixelY = Math.min(height, Math.max(1, Math.ceil(h * height / logical.height)));
          const patch = scratch[depth] ??= surface(pixelX, pixelY);
          if (patch.canvas.width !== pixelX) patch.canvas.width = pixelX;
          if (patch.canvas.height !== pixelY) patch.canvas.height = pixelY;
          patch.setTransform(1, 0, 0, 1, 0, 0);
          patch.clearRect(0, 0, pixelX, pixelY);
          patch.setTransform(pixelX / w, 0, 0, pixelY / h, 0, 0);
          drawContent(patch, node, w, h, scaleX, depth + 1);
          if (visual.brightness !== 1) {
            const pixels = patch.getImageData(0, 0, pixelX, pixelY);
            for (let i = 0; i < pixels.data.length; i += 4) {
              pixels.data[i] *= visual.brightness;
              pixels.data[i + 1] *= visual.brightness;
              pixels.data[i + 2] *= visual.brightness;
            }
            patch.putImageData(pixels, 0, 0);
          }
          context.drawImage(patch.canvas, 0, 0, w, h);
        }
        context.restore();
      }
    }

    function drawContent(context, { layer, visual, asset, children }, width, height, scale, depth) {
      switch (layer.type) {
        case 'scene': drawLayers(context, children, width, height, depth); break;
        case 'color':
          context.fillStyle = visual.fill;
          context.fillRect(0, 0, width, height);
          break;
        case 'text': writeText(context, visual.label, width, height, scale); break;
        case 'image': {
          if (!asset) break;
          const bitmap = asset.bitmap;
          if (!visual.svg) {
            context.drawImage(bitmap, 0, 0, width, height);
            break;
          }
          const fit = Math.min(width / bitmap.naturalWidth, height / bitmap.naturalHeight);
          const w = bitmap.naturalWidth * fit;
          const h = bitmap.naturalHeight * fit;
          context.drawImage(bitmap, (width - w) / 2, (height - h) / 2, w, h);
          break;
        }
      }
    }

    function drawFrame(context, layers) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = '#000';
      context.fillRect(0, 0, width, height);
      context.setTransform(width / logical.width, 0, 0, height / logical.height, 0, 0);
      drawLayers(context, layers, logical.width, logical.height);
      // Fail before the frame can be used for capture if an image made it unreadable.
      context.getImageData(0, 0, 1, 1);
    }

    function update(composition) {
      const loads = new Set();
      const base = prepare(composition.outgoing, loads);
      const next = composition.incoming && prepare(composition.incoming, loads);
      if (loads.size) return Promise.all(loads);
      drawFrame(outgoing, base);
      if (next) {
        incoming ??= surface(width, height, true);
        drawFrame(incoming, next);
      }
      committed = composition;
      return null;
    }

    function paint() {
      display.drawImage(outgoing.canvas, 0, 0);
      if (committed.incoming && progress > 0) {
        display.globalAlpha = progress;
        display.drawImage(incoming.canvas, 0, 0);
        display.globalAlpha = 1;
      }
    }

    function fail(error) {
      if (closed) return;
      close();
      display.canvas.dispatchEvent(new ErrorEvent('error', { error, message: error.message }));
    }

    try {
      // The live Program may change while the first local images are decoding.
      for (;;) {
        const current = readProgram();
        const loads = update(current.composition);
        if (!loads) {
          progress = current.progress;
          break;
        }
        await loads;
      }
      paint();
    } catch (error) {
      close();
      throw error;
    }

    timer = setInterval(() => {
      try {
        const current = readProgram();
        if (current.composition !== committed && !waiting) {
          const loads = update(current.composition);
          if (loads) waiting = loads.then(() => { waiting = null; }, fail);
        }
        if (current.composition === committed) progress = current.progress;
        // Even a static Program needs repeated samples so recording time remains seekable.
        paint();
      } catch (error) {
        fail(error);
      }
    }, 1000 / fps);
    return { canvas: display.canvas, close };
  }

  return { open };
})();
