'use strict';

window.SubtitleFiles = (() => {
  const fps = 24;
  const documents = [];
  const recents = [];
  const pendingVideo = new WeakMap();
  const localMedia = new WeakSet();
  let active;
  let cueSequence = 0;
  const nextCueId = () => `cue-${++cueSequence}`;

  function create(name = 'Untitled.srt', cues = [], options = {}) {
    for (const row of cues) row.id ??= nextCueId();
    const doc = {
      name, cues, selected: options.selected ?? (cues.length ? 0 : -1), frame: options.frame ?? 0,
      format: options.format ?? 'srt', media: options.media ?? null,
      history: [], redo: [], drafts: new Map(), focus: new Map(),
      auto: false, wave: true, amplitude: 1, speed: 1, volume: .45,
    };
    documents.push(doc);
    return doc;
  }

  function activate(doc) {
    if (!documents.includes(doc)) throw new Error('The subtitle document is not open.');
    const previous = recents.indexOf(doc);
    if (previous !== -1) recents.splice(previous, 1);
    recents.unshift(doc);
    active = doc;
    return doc;
  }

  const lastFerry = create('Last Ferry.srt', [
    { in: 8, out: 47, text: '[Dock bell]' }, { in: 60, out: 84, text: '[Engine rises]' },
    { in: 96, out: 113, text: '[Latch clicks]' }, { in: 125, out: 175, text: '[Metal deck hums]' },
    { in: 185, out: 221, text: '[Water slaps the hull]' }, { in: 250, out: 289, text: '[Distant bell]' },
  ], { selected: 1, frame: 95, media: { name: 'Last Ferry', frames: 300, cut: 96, procedural: true } });

  const northGate = create('North Gate.srt', [
    { in: 0, out: 36, text: 'Wait for my signal.' },
    { in: 48, out: 72, text: 'Meet me at the north gate.' },
    { in: 120, out: 174, text: 'I’ll bring the keys.' },
    { in: 198, out: 228, text: 'The service entrance is still open.' },
    { in: 234, out: 286, text: 'Keep the radio off until you see me.' },
    { in: 300, out: 335, text: 'I can see the lantern.' },
    { in: 342, out: 378, text: 'Wait. There’s somebody on the other side.' },
    { in: 402, out: 451, text: 'It’s only the night porter.' },
    { in: 462, out: 492, text: 'Do you think he saw the car?' },
    { in: 529, out: 573, text: 'No. He’s gone inside.' },
  ], {
    selected: 1, frame: 71, media: {
      name: 'North Gate.mp4', frames: 576, duration: 24, silent: true,
      source: '../studio/media/subtitle-fit-sequence.mp4',
    },
  });
  recents.push(northGate);
  activate(lastFerry);

  const fromMs = ms => ms * fps / 1000;
  const toMs = frames => frames * 1000 / fps;
  const lineEndings = text => text.replace(/\r\n?/g, '\n');

  function clockValue(stamp) {
    const match = /^(?:(\d+):)?([0-5]\d):([0-5]\d)[,.](\d{2,3})$/.exec(stamp);
    if (!match) throw new Error(`Invalid subtitle timestamp: ${stamp}`);
    const [, h = '0', m, s, fraction] = match;
    const ms = ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(fraction.padEnd(3, '0'));
    if (!Number.isSafeInteger(ms)) throw new Error(`Invalid subtitle timestamp: ${stamp}`);
    return fromMs(ms);
  }

  function timestamp(ticks, format) {
    const scale = format === 'ass' || format === 'ssa' ? 100 : 1000;
    const whole = Math.floor(ticks / scale);
    const hours = String(Math.floor(whole / 3600)).padStart(format === 'sbv' || scale === 100 ? 1 : 2, '0');
    const minutes = String(Math.floor(whole / 60) % 60).padStart(2, '0');
    const seconds = String(whole % 60).padStart(2, '0');
    const fraction = String(ticks % scale).padStart(scale === 100 ? 2 : 3, '0');
    return `${hours}:${minutes}:${seconds}${format === 'srt' ? ',' : '.'}${fraction}`;
  }

  function cue(start, end, text, location) {
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) {
      throw new Error(`Invalid time range at ${location}.`);
    }
    return { in: start, out: end, text };
  }

  const arrow = /^[ \t]*((?:\d+:)?\d\d:\d\d[,.]\d{3})[ \t]+-->[ \t]+((?:\d+:)?\d\d:\d\d[,.]\d{3})(?:[ \t]+.*)?$/;
  const sbvRange = /^[ \t]*(\d+:\d\d:\d\d\.\d{3})[ \t]*,[ \t]*(\d+:\d\d:\d\d\.\d{3})[ \t]*$/;
  const vttEntities = { amp: '&', lt: '<', gt: '>', nbsp: '\u00a0', lrm: '\u200e', rlm: '\u200f' };

  function parseBlocks(source, format) {
    const blocks = source.replace(/^\n+|\n+$/g, '').split(/\n[ \t]*\n(?:[ \t]*\n)*/);
    if (format === 'vtt') {
      const header = blocks.shift();
      if (!/^WEBVTT(?:[ \t][^\n]*)?(?:\n|$)/.test(header)) throw new Error('The WebVTT header is missing.');
      if (header.includes('-->')) throw new Error('A blank line must separate the WebVTT header from the first cue.');
    }
    const cues = [];
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (!block.trim() || (format === 'vtt' && /^(?:NOTE(?:[ \t]|\n|$)|(?:STYLE|REGION)(?:\n|$))/.test(block))) continue;
      const lines = block.split('\n');
      const range = format === 'sbv' ? sbvRange : arrow;
      const at = format !== 'sbv' && !range.test(lines[0]) ? 1 : 0;
      const match = range.exec(lines[at] ?? '');
      if (!match) throw new Error(`Invalid ${formats[format]} timing at block ${i + 1}.`);
      let text = lines.slice(at + 1).join('\n');
      if (format === 'vtt') {
        text = text.replace(/<\/?(?:c|i|b|u|ruby|rt|v|lang)(?:\.[^ >]+)*(?:[ \t][^>]*)?>|<(?:\d+:)?\d\d:\d\d\.\d{3}>/g, '')
          .replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g, (_, name) => vttEntities[name]);
      }
      cues.push(cue(clockValue(match[1]), clockValue(match[2]), text, `block ${i + 1}`));
    }
    return cues;
  }

  function parseAss(source) {
    const cues = [];
    let events = false;
    let columns;
    for (const [i, line] of source.split('\n').entries()) {
      const section = /^\s*\[([^\]]+)\]\s*$/.exec(line);
      if (section) {
        events = section[1].toLowerCase() === 'events';
        columns = undefined;
      }
      if (!events) continue;
      const format = /^\s*Format:\s*(.*)$/i.exec(line);
      if (format) {
        const fields = format[1].toLowerCase().split(/\s*,\s*/);
        columns = { start: fields.indexOf('start'), end: fields.indexOf('end'), text: fields.indexOf('text') };
        if (columns.start < 0 || columns.end < 0 || columns.text < 0 || columns.text !== fields.length - 1) {
          throw new Error(`Unsupported ASS/SSA event columns at line ${i + 1}.`);
        }
      }
      const dialogue = /^\s*Dialogue:[ \t]?(.*)$/i.exec(line);
      if (!dialogue) continue;
      if (!columns) throw new Error(`ASS/SSA event columns are missing at line ${i + 1}.`);
      const fields = [];
      let offset = 0;
      while (fields.length < columns.text) {
        const comma = dialogue[1].indexOf(',', offset);
        if (comma < 0) throw new Error(`Missing ASS/SSA dialogue fields at line ${i + 1}.`);
        fields.push(dialogue[1].slice(offset, comma));
        offset = comma + 1;
      }
      const content = dialogue[1].slice(offset);
      let drawing = false;
      const text = content.split(/(\{[^}]*\})/).map((part, index) => {
        if (index % 2 === 0) return drawing ? '' : part;
        for (const [, mode] of part.matchAll(/\\p(\d+)/g)) drawing = Number(mode) > 0;
        return '';
      }).join('').replace(/\\[Nn]/g, '\n').replace(/\\h/g, '\u00a0');
      cues.push(cue(clockValue(fields[columns.start].trim()), clockValue(fields[columns.end].trim()), text, `line ${i + 1}`));
    }
    if (!/^\s*\[(?:Script Info|Events)\]\s*$/im.test(source)) throw new Error('An ASS/SSA script or events header is required.');
    return cues;
  }

  function parseMicroDvd(source) {
    const cues = [];
    let sourceFps = fps;
    let first = true;
    for (const [i, line] of source.split('\n').entries()) {
      if (!line.trim()) continue;
      const match = /^\{(\d+)\}\{(\d+)\}(.*)$/.exec(line);
      if (!match) throw new Error(`Expected MicroDVD frame numbers at line ${i + 1}.`);
      const [, start, end, text] = match;
      if (first && start === end && /^[01]$/.test(start) && /^\d+(?:\.\d+)?$/.test(text.trim())) {
        sourceFps = Number(text);
        if (!Number.isFinite(sourceFps) || sourceFps <= 0) throw new Error('Invalid MicroDVD frame rate.');
      } else {
        cues.push(cue(Number(start) * fps / sourceFps, Number(end) * fps / sourceFps, text.replaceAll('|', '\n'), `line ${i + 1}`));
      }
      first = false;
    }
    return cues;
  }

  function fieldsFor(row, format, i) {
    const ticks = frames => format === 'sub' ? Math.round(frames)
      : Math.round(toMs(frames) / (format === 'ass' || format === 'ssa' ? 10 : 1));
    const start = ticks(row.in), end = ticks(row.out);
    const text = lineEndings(row.text);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start) {
      throw new Error(`Cue ${i + 1} cannot be represented at ${formats[format]} timing precision.`);
    }
    if (format === 'sub') {
      if (text.includes('|')) throw new Error(`Cue ${i + 1} contains a reserved MicroDVD line separator (|).`);
      return `{${start}}{${end}}${text.replaceAll('\n', '|')}`;
    }
    const from = timestamp(start, format), to = timestamp(end, format);
    if (format === 'ass' || format === 'ssa') {
      if (/\{[^}]*\}|\\[Nnh]/.test(text)) throw new Error(`Cue ${i + 1} contains reserved ASS/SSA control notation.`);
      return `Dialogue: ${format === 'ssa' ? 'Marked=0' : '0'},${from},${to},Default,,0,0,0,,${text.replaceAll('\n', '\\N')}`;
    }
    if (text && text.split('\n').some(line => /^[ \t]*$/.test(line))) {
      throw new Error(`Cue ${i + 1} contains a blank line that separates cues in ${formats[format]}.`);
    }
    if (format === 'sbv') return `${from},${to}\n${text}`;
    if (format === 'vtt') return `${from} --> ${to}\n${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}`;
    return `${i + 1}\n${from} --> ${to}\n${text}`;
  }

  function assHeader(isSsa) {
    const common = 'Fontname, Fontsize, PrimaryColour, SecondaryColour';
    const margins = 'MarginL, MarginR, MarginV';
    const style = isSsa
      ? `Format: Name, ${common}, TertiaryColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, ${margins}, AlphaLevel, Encoding\nStyle: Default,Arial,24,16777215,65535,0,0,0,0,1,2,1,2,10,10,10,0,1`
      : `Format: Name, ${common}, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, ${margins}, Encoding\nStyle: Default,Arial,24,&H00FFFFFF,&H0000FFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,1,2,10,10,10,1`;
    return `[Script Info]\nScriptType: v4.00${isSsa ? '' : '+'}\nPlayResX: 384\nPlayResY: 288\n\n[V4${isSsa ? '' : '+'} Styles]\n${style}\n\n[Events]\nFormat: ${isSsa ? 'Marked' : 'Layer'}, Start, End, Style, Name, ${margins}, Effect, Text\n`;
  }

  const codecs = {
    srt: { label: 'SubRip', mime: 'application/x-subrip', parse: parseBlocks },
    vtt: { label: 'WebVTT (text and timing)', mime: 'text/vtt', parse: parseBlocks, header: 'WEBVTT\n\n' },
    ass: { label: 'Advanced Sub Station Alpha (text and timing)', parse: parseAss, header: assHeader(false), separator: '\n' },
    ssa: { label: 'Sub Station Alpha (text and timing)', parse: parseAss, header: assHeader(true), separator: '\n' },
    sbv: { label: 'YouTube SBV', parse: parseBlocks },
    sub: { label: 'MicroDVD (frame-based)', parse: parseMicroDvd, header: `{1}{1}${fps}\n`, separator: '\n' },
  };
  const formats = Object.freeze(Object.fromEntries(Object.entries(codecs).map(([key, codec]) => [key, codec.label])));
  const accept = Object.keys(codecs).map(key => `.${key}`).join(',');

  function parse(text, format) {
    if (!Object.hasOwn(codecs, format)) throw new Error(`Unsupported subtitle format: ${format}`);
    return codecs[format].parse(lineEndings(text.replace(/^\uFEFF/, '')), format);
  }

  async function read(file) {
    const format = file.name.split('.').pop().toLowerCase();
    if (!Object.hasOwn(codecs, format)) throw new Error(`Unsupported subtitle file. Choose ${accept.replaceAll(',', ', ')}.`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
    let text;
    try {
      text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    } catch {
      throw new Error('Subtitle text must be UTF-8 or UTF-16 with a byte-order mark.');
    }
    return { name: file.name, cues: parse(text, format), format };
  }

  async function open(file) {
    const { name, cues, format } = await read(file);
    return create(name, cues, { format });
  }

  function serialize(doc, format = doc.format ?? 'srt') {
    if (!Object.hasOwn(codecs, format)) throw new Error(`Unsupported subtitle format: ${format}`);
    const codec = codecs[format];
    const cues = Array.isArray(doc) ? doc : doc.cues;
    const body = cues.map((row, i) => fieldsFor(row, format, i)).join(codec.separator ?? '\n\n');
    const text = (codec.header ?? '') + (body ? body + '\n' : '');
    return format === 'srt' ? text.replaceAll('\n', '\r\n') : text;
  }

  function download(doc, format = doc.format) {
    const content = serialize(doc, format);
    const stem = doc.name.replace(/\.[^.]+$/, '') || 'Untitled';
    const name = `${stem}.${format}`;
    const url = URL.createObjectURL(new Blob([content], { type: `${codecs[format].mime ?? 'text/plain'};charset=utf-8` }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return name;
  }

  function releaseVideo(media) {
    if (localMedia.delete(media)) URL.revokeObjectURL(media.source);
  }

  function attachVideo(doc, file) {
    pendingVideo.get(doc)?.();
    const source = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    return new Promise((resolve, reject) => {
      function complete(error, media) {
        probe.onloadedmetadata = probe.onerror = null;
        probe.removeAttribute('src');
        probe.load();
        pendingVideo.delete(doc);
        if (error) {
          URL.revokeObjectURL(source);
          reject(error);
        } else {
          releaseVideo(doc.media);
          localMedia.add(media);
          doc.media = media;
          resolve(media);
        }
      }
      pendingVideo.set(doc, () => complete(new DOMException('Video loading was cancelled.', 'AbortError')));
      probe.onerror = () => complete(new Error(`Cannot open video: ${file.name}.`));
      probe.onloadedmetadata = () => {
        const { duration, videoWidth: width, videoHeight: height } = probe;
        if (!Number.isFinite(duration) || duration <= 0 || !width || !height) {
          complete(new Error(`No playable video track was found in ${file.name}.`));
          return;
        }
        complete(null, { name: file.name, source, frames: Math.ceil(duration * fps), duration, width, height });
      };
      probe.src = source;
    });
  }

  function closeVideo(doc) {
    pendingVideo.get(doc)?.();
    releaseVideo(doc.media);
    doc.media = null;
  }

  return Object.freeze({
    fps, documents, get active() { return active; }, get recent() { return recents.slice(); },
    create, activate, nextCueId, open, read, parse, serialize, download, formats, accept, attachVideo, closeVideo,
  });
})();
