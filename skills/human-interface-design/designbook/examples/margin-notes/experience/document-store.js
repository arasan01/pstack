'use strict';

const PagesDocuments = (() => {
  const fixtureId = 'window-weather';
  const storageKey = 'margin-notes.experience.documents.v2';
  const recentsKey = `${storageKey}.recent`;
  const id = () => crypto.randomUUID();
  const broadsideId = 'harbor-broadside';
  const broadsideBack = {id: `${broadsideId}-back`, title: 'About the crossing'};
  const graphemes = new Intl.Segmenter(undefined, {granularity: 'grapheme'});
  const wordSegments = new Intl.Segmenter();
  const followingStyle = new Map([['Heading', 'Body']]);

  function create({kind, title = 'Untitled', id: documentId = id(), firstPageId = id()}) {
    if (kind !== 'word-processing' && kind !== 'page-layout') throw new RangeError(`Unknown document kind: ${kind}`);
    const first = {id: firstPageId, title: ''};
    return {
      id: documentId, title, kind, settings: {header: '', author: '', footer: false},
      sections: kind === 'word-processing' ? [first] : [],
      blocks: kind === 'word-processing' ? [
        {id: first.id, kind: 'section'}, {id: id(), kind: 'paragraph', text: ''}
      ] : [],
      layoutPages: kind === 'page-layout' ? [first] : [],
      objects: [], threads: [], changes: [], bookmarks: [], versions: []
    };
  }

  function fixture() {
    const document = create({id: fixtureId, kind: 'word-processing', title: 'Window Weather'});
    document.settings = {header: 'Window Weather', author: 'Leah Ng', footer: true};
    document.sections = [
      {id: 'first-light', title: 'Window Weather', kicker: 'I · Downstairs', byline: 'Leah Ng  /  Field notebook, October', picture: true},
      {id: 'opposite-window', title: 'Across the Street', kicker: 'II · After dusk', byline: '17 October  /  West window'},
      {id: 'at-the-quay', title: 'The Next Ferry', kicker: 'III · At the quay', byline: '18 October  /  The harbor'}
    ];
    document.blocks = [
      {id: 'first-light', kind: 'section'},
      {id: 'baker', text: 'Rain was at the window before the kettle began to sing. Downstairs, the baker set a chair outside for the delivery driver, the legs bright with water.'},
      {id: 'awning', text: 'At seven, someone shook out the striped awning. The water came down in a single sheet, and then in separate drops. Across the road, a woman turned her umbrella over and shook it too.'},
      {id: 'pencil', text: 'I wrote the time in pencil. The paper had come from a hotel that no longer existed. Its thin blue lines wavered where my sleeve had rested.'},
      {id: 'opposite-window', kind: 'section'},
      {id: 'lamp', text: 'Rain was at the window before the kettle began to sing. This time the glass stayed dry; the flicker came from the lamp across the street.'},
      {id: 'shop', text: 'The shop had been closed for months. Its display was still arranged around a green chair, a spool of twine, and a stack of bowls. Only the lamp changed. Every few minutes it lit the edge of the chair and stopped.'},
      {id: 'time', text: 'I watched until the kitchen clock reached nine. At the same minute three nights earlier, the room across the road had gone dark. Tonight the light stayed on after I put the notebook away.'},
      {id: 'at-the-quay', kind: 'section'},
      {id: 'ferry', text: 'When the lights went out, the first ferry was already easing away from the quay. A man in a blue coat waited for the next one.'},
      {id: 'water', text: 'Below him the wake was folding back against the wall. There was no way to tell from the water when the boat had left. Only the mooring rope, coiled and shining at his feet, looked newly set down.'},
      {id: 'return', text: 'On the walk back the bakery was opening. I could hear the latch catch twice before the door stayed open.'}
    ].map(block => ({kind: 'paragraph', ...block}));
    const notes = [
      {id: 'lamp-source', paragraph: 'lamp', quote: 'the lamp across the street', author: 'Maya Chen', date: 'Oct 18', text: 'Can we be sure the flicker is coming from the lamp? If the observation in the next paragraph confirms it, keep the wording here.', replies: []},
      {id: 'departure', paragraph: 'ferry', quote: 'the first ferry', author: 'Tom Bailey', date: 'Oct 19', text: 'Check this against the harbor timetable before the next proof.', replies: []}
    ];
    return {document, notes};
  }
  function blankBroadside(firstPageId) {
    const document = create({id: broadsideId, title: 'Harbor Broadside', kind: 'page-layout', firstPageId});
    document.layoutPages[0].title = document.title;
    document.layoutPages.push({...broadsideBack});
    return document;
  }

  function seedBroadside(document) {
    const [front, back] = document.layoutPages;
    const ink = '#25413d';
    const paper = '#eef0e6';
    const add = (pageId, key, kind, x, y, width, height, details) => {
      document.objects.push({id: `${broadsideId}-${key}`, kind, pageId, x, y, width, height, rotation: 0,
        wrap: 'none', wrapSpacing: 12, ...details});
    };
    const text = (page, key, y, height, fontSize, value, color = ink) =>
      add(page.id, key, 'text', 56, y, 508, height, {text: value, fontSize, color, align: 'left'});
    const band = (page, key, y, height, fill) =>
      add(page.id, key, 'shape', 56, y, 508, height, {shape: 'rectangle', fill, text: '', color: ink, fontSize: 16, align: 'center'});

    band(front, 'masthead', 64, 40, ink);
    text(front, 'edition', 68, 34, 16, 'NORTH QUAY  /  AUTUMN SAILINGS', '#ffffff');
    text(front, 'title', 127, 164, 58, 'Harbor\nBroadside');
    text(front, 'route', 306, 74, 22, 'Saturday crossing to East Pier\nFrom the foot of Lantern Street');
    band(front, 'timetable', 418, 190, paper);
    text(front, 'departures', 439, 154, 22, 'DEPARTURES  ·  NORTH QUAY\n\n08:10     First crossing\n11:40     Midday crossing\n16:20     Last crossing');
    text(front, 'notice', 654, 63, 17, 'Board at the lower steps. See overleaf for boarding notes.');

    band(back, 'rule', 64, 22, ink);
    text(back, 'back-title', 93, 123, 43, 'About the\ncrossing');
    text(back, 'boarding', 254, 112, 22, '01  /  BOARDING\nFollow the painted line from Lantern Street to the lower landing. Arrive ten minutes before departure.');
    text(back, 'return', 393, 112, 22, '02  /  RETURN\nFrom East Pier, board on the town side of the breakwater. The return crossing takes twenty minutes.');
    band(back, 'weather-card', 553, 105, paper);
    text(back, 'weather', 566, 85, 20, 'IN ROUGH WEATHER\nThe quay noticeboard carries any change to the service.');
    return document;
  }

  function headingTitle(text) {
    const title = text.trim().replace(/\s+/gu, ' ');
    const edge = graphemes.segment(title).containing(72);
    if (!edge) return title;
    const word = title.lastIndexOf(' ', edge.index);
    return `${title.slice(0, word > edge.index / 2 ? word : edge.index)}…`;
  }

  function restore(storage) {
    let saved;
    try { saved = JSON.parse(storage?.getItem(storageKey)); } catch {}
    if (Array.isArray(saved?.documents) && saved.documents.length) {
      const broadside = saved.documents.find(document => document.id === broadsideId);
      if (!broadside) saved.documents.push(seedBroadside(blankBroadside()));
      else if (!broadside.objects.length && broadside.layoutPages.length === 2 && broadside.versions.length < 2) {
        const baseline = JSON.stringify(snapshot(blankBroadside(broadside.layoutPages[0].id)));
        const version = broadside.versions[0];
        if (JSON.stringify(snapshot(broadside)) === baseline && (!version || JSON.stringify(version.content) === baseline)) {
          saved.documents[saved.documents.indexOf(broadside)] = checkpoint(seedBroadside(broadside));
        }
      }
      return saved;
    }
    const {document, notes} = fixture();
    let legacy;
    try { legacy = JSON.parse(storage?.getItem(`margin-notes.experience.v1.${fixtureId}`)); } catch {}
    const blocks = new Map(document.blocks.map(block => [block.id, block]));
    for (const [key, block] of blocks) {
      if (typeof legacy?.text?.[key] === 'string') block.text = legacy.text[key];
      if (legacy?.styles?.[key]) block.style = legacy.styles[key];
    }
    Object.assign(document.settings, legacy?.settings);
    document.threads = (legacy?.notes ?? notes).map(({paragraph: blockId, quote, offset = 0, ...note}) => {
      const text = blocks.get(blockId)?.text;
      const start = text?.indexOf(quote, offset) ?? -1;
      const match = start < 0 ? text?.indexOf(quote) ?? -1 : start;
      return {...note, quote, anchor: match < 0 ? {blockId, start: offset, end: offset} : {blockId, start: match, end: match + quote.length},
        replies: note.replies.map(reply => ({id: id(), ...reply}))};
    });
    return {documents: [document, seedBroadside(blankBroadside())]};
  }

  function index(document) {
    const geometry = PagesLayout.geometry(document.settings);
    const sections = new Map(document.sections.map(section => [section.id, section]));
    const pages = [];
    const pageById = new Map();
    const paragraphs = new Map();
    const objects = new Map();
    const threads = new Map();
    const threadsByBlock = new Map();
    const commentsByPage = new Map();
    const contents = [];
    let words = 0, sectionId, page, folio = 0;
    const measure = document.kind === 'word-processing' ? PagesLayout.pagination(geometry, document) : null;
    const wrapByPage = new Map();
    if (measure) for (const object of document.objects) {
      if (object.blockId || !object.pageId || !object.wrap || object.wrap === 'none') continue;
      if (!wrapByPage.has(object.pageId)) wrapByPage.set(object.pageId, []);
      wrapByPage.get(object.pageId).push(object);
    }
    function addPage(data) {
      const settings = sections.get(data.sectionId);
      folio = data.id === data.sectionId && settings.startNumber != null ? settings.startNumber : folio + 1;
      page = {...data, geometry, number: pages.length + 1, folio, paragraphs: [], fragments: [], objects: [],
        wrapObjects: !data.continued ? wrapByPage.get(data.id) : undefined,
        header: settings?.header ?? document.settings.header ?? '',
        footer: settings?.footer ?? document.settings.footerText ?? (document.settings.footer ? document.settings.author : '') ?? '',
        numbered: settings?.numbered ?? document.settings.numbered ?? !!document.settings.footer};
      if (page.title) contents.push({pageId: page.id, title: page.title});
      pages.push(page);
      pageById.set(page.id, page);
      measure?.begin(page);
    }
    function continuation(block, offset) {
      addPage({id: `flow-${block.id}-${offset}`, sectionId, continued: true});
    }
    function place(entry, start, end, scale) {
      const fragment = {p: entry.p, start, end, pageId: page.id, listNumber: entry.listNumber, top: measure.keep(), scale};
      if (!entry.page) entry.page = page;
      page.paragraphs.push(entry.p);
      page.fragments.push(fragment);
      entry.fragments.push(fragment);
    }
    function placeParagraph(block, blockIndex, listNumber) {
      const entry = {p: block, order: paragraphs.size, blockIndex, listNumber, fragments: []};
      paragraphs.set(block.id, entry);
      const end = block.text.length;
      const fits = (start, stop, scale) => measure.measure(block, start, stop, listNumber, scale);
      let characters, tokens;
      let start = 0;
      for (;;) {
        if (fits(start, end)) {
          place(entry, start, end);
          break;
        }
        characters ??= graphemes.segment(block.text);
        const next = start < end ? start + characters.containing(start).segment.length : start;
        let scale;
        if (!fits(start, next)) {
          if (page.fragments.length || page.title || page.picture || page.byline || page.wrapObjects?.length) {
            continuation(block, start);
            continue;
          }
          // The stock cannot hold even one line at the requested type or spacing.
          // Fit the smallest indivisible unit on a clear sheet, with the same scale in every view.
          scale = .5;
          while (!fits(start, next, scale)) scale /= 2;
          if (fits(start, end, scale)) {
            place(entry, start, end, scale);
            break;
          }
        }
        let low = next, high = end;
        while (low + 1 < high) {
          const middle = Math.floor((low + high) / 2);
          if (fits(start, middle, scale)) low = middle;
          else high = middle;
        }
        low = Math.max(next, characters.containing(low)?.index ?? low);
        while (!fits(start, low, scale)) low = characters.containing(low - 1).index;
        tokens ??= wordSegments.segment(block.text);
        const word = tokens.containing(low);
        if (word?.isWordLike && word.index > start && word.index < low) {
          if (fits(start, word.index, scale)) low = word.index;
          else fits(start, low, scale);
        }
        place(entry, start, low, scale);
        start = low;
        continuation(block, start);
      }
      return entry;
    }
    function pageAt(blockId, offset = 0) {
      const entry = paragraphs.get(blockId);
      const fragment = entry?.fragments.find(item => offset < item.end) ?? entry?.fragments.at(-1);
      return fragment && pageById.get(fragment.pageId);
    }
    if (document.kind === 'page-layout') {
      for (const layout of document.layoutPages) addPage(layout);
    } else {
      let listNumber = 0;
      for (const [blockIndex, block] of document.blocks.entries()) {
        if (block.kind === 'section') {
          listNumber = 0;
          sectionId = block.id;
          addPage({...sections.get(sectionId), id: block.id, sectionId});
        } else if (block.kind === 'page-break') {
          addPage({id: block.id, sectionId});
        } else {
          const style = PagesText.paragraph(document, block);
          listNumber = style.list === 'number' ? listNumber + 1 : 0;
          const entry = placeParagraph(block, blockIndex, listNumber);
          words += block.text.match(/\S+/g)?.length ?? 0;
          if (style.headingLevel) {
            const title = headingTitle(block.text);
            if (title) contents.push({pageId: entry.page.id, blockId: block.id, title, level: style.headingLevel});
          }
        }
      }
    }
    measure?.end();
    for (const object of document.objects) {
      const owner = object.blockId ? pageAt(object.blockId, object.offset) :
        pageById.get(object.pageId) ?? (object.sectionId ? pageById.get(object.sectionId) :
          object.pageNumber > 0 ? pages[Math.min(object.pageNumber, pages.length) - 1] : undefined);
      owner?.objects.push(object);
      objects.set(object.id, {object, page: owner});
    }
    for (const note of document.threads) {
      const {blockId, start, end} = note.anchor;
      const entry = paragraphs.get(blockId);
      const range = entry && start < end && end <= entry.p.text.length ? {start, end} : null;
      const owner = pageAt(blockId, start);
      const thread = {note, page: owner, range, number: threads.size + 1};
      threads.set(note.id, thread);
      if (range) {
        if (!threadsByBlock.has(blockId)) threadsByBlock.set(blockId, []);
        threadsByBlock.get(blockId).push(thread);
        if (!commentsByPage.has(owner.id)) commentsByPage.set(owner.id, []);
        commentsByPage.get(owner.id).push({note, index: thread.number, ...range});
      }
    }
    for (const blocks of threadsByBlock.values()) blocks.sort((a, b) => a.range.end - b.range.end);
    for (const notes of commentsByPage.values()) freeze(notes.sort((a, b) => a.end - b.end));
    freeze(pages);
    freeze(contents);
    for (const entries of [paragraphs, objects, threads]) {
      for (const item of entries.values()) freeze(item);
    }
    return {pages, pageById, pageAt, paragraphs, objects, threads, threadsByBlock, commentsByPage, contents, words, geometry};
  }

  function replaceText(document, block, start, end, value, {style} = {}) {
    if (block.text.slice(start, end) === value) return false;
    PagesText.replaceRuns(block, start, end, value.length, style);
    block.text = block.text.slice(0, start) + value + block.text.slice(end);
    const delta = value.length - (end - start);
    for (const record of [...document.threads, ...(document.bookmarks ?? [])]) {
      const range = record.anchor;
      if (range.blockId !== block.id || range.start === range.end || end <= range.start && delta === 0) continue;
      if (end <= range.start) { range.start += delta; range.end += delta; }
      else if (start < range.end) {
        range.start = Math.min(range.start, start);
        range.end = range.end > end ? range.end + delta : start + value.length;
        if (record.quote != null && range.start < range.end) record.quote = block.text.slice(range.start, range.end);
      }
    }
    for (const object of document.objects) {
      if (object.blockId === block.id && object.offset >= start) {
        object.offset = object.offset >= end ? object.offset + delta : start;
      }
    }
    return true;
  }

  function splitBody(document, block, start, end, marker = null, afterId, replace = replaceText) {
    if (document.kind !== 'word-processing') return false;
    if (block && end > start && !replace(document, block, start, end, '')) return false;
    const at = block ? document.blocks.indexOf(block) : afterId ? document.blocks.findIndex(item => item.id === afterId) + 1 : document.blocks.length;
    const nextStyle = block && !marker && start === block.text.length && followingStyle.get(PagesText.name(block));
    let right;
    if (block && start === 0 && !marker && !nextStyle) {
      const previous = {...block, id: id(), text: ''};
      delete previous.runs;
      document.blocks.splice(at, 0, previous);
      return block.id;
    }
    if (block && start === 0 && marker) {
      right = block;
      document.blocks.splice(at, 0, marker);
    } else {
      right = {id: id(), kind: 'paragraph', text: block?.text.slice(start) ?? ''};
      if (nextStyle) right.paragraphStyle = nextStyle;
      else {
        if (block?.style) right.style = {...block.style};
        if (block?.paragraphStyle) right.paragraphStyle = block.paragraphStyle;
        if (block?.headingLevel) right.headingLevel = block.headingLevel;
      }
      if (block) {
        PagesText.splitRuns(block, right, start);
        const ranges = [...document.threads, ...(document.bookmarks ?? []), ...document.changes];
        for (const item of ranges) {
          const anchor = item.anchor;
          if (anchor?.blockId !== block.id) continue;
          if (anchor.start >= start) {
            anchor.blockId = right.id;
            anchor.start -= start;
            anchor.end -= start;
          } else if (anchor.end > start) {
            anchor.end = start;
            if (item.quote != null) item.quote = block.text.slice(anchor.start, start);
          }
        }
        for (const object of document.objects) if (object.blockId === block.id && start > 0 && object.offset >= start) {
          object.blockId = right.id;
          object.offset -= start;
        }
        block.text = block.text.slice(0, start);
      }
      document.blocks.splice(block ? at + 1 : at, 0, ...(marker ? [marker, right] : [right]));
    }
    return right.id;
  }

  function joinBody(document, left, right) {
    const at = document.blocks.indexOf(right);
    if (at < 1 || document.blocks[at - 1] !== left) return false;
    const offset = left.text.length;
    PagesText.joinRuns(left, right);
    left.text += right.text;
    const movedChanges = document.changes.filter(change => change.anchor.blockId === right.id);
    if (movedChanges.length) {
      document.changes = document.changes.filter(change => change.anchor.blockId !== right.id);
      const lastLeft = document.changes.findLastIndex(change => change.anchor.blockId === left.id);
      document.changes.splice(lastLeft < 0 ? document.changes.length : lastLeft + 1, 0, ...movedChanges);
    }
    for (const {anchor} of [...document.threads, ...(document.bookmarks ?? []), ...document.changes]) {
      if (anchor?.blockId !== right.id) continue;
      anchor.blockId = left.id;
      anchor.start += offset;
      anchor.end += offset;
    }
    for (const object of document.objects) if (object.blockId === right.id) {
      object.blockId = left.id;
      object.offset += offset;
    }
    document.blocks.splice(at, 1);
    return true;
  }

  function pageOperation(document, {id: targetId, command, objectPages = new Map(), destinationId, after = false}) {
    const layout = document.kind === 'page-layout';
    const units = layout ? document.layoutPages : document.sections;
    const position = units.findIndex(item => item.id === targetId);
    if (position < 0) return false;
    const sectionStart = position => position >= units.length ? document.blocks.length :
      document.blocks.findIndex(block => block.id === units[position].id);
    const start = layout ? 0 : sectionStart(position), end = layout ? 0 : sectionStart(position + 1);
    const source = units[position];
    const blocks = document.blocks.slice(start, end);
    const blockIds = new Set(blocks.map(block => block.id));
    const attached = object => blockIds.has(object.blockId) || objectPages.has(object.id) || layout && object.pageId === targetId;
    if (command === 'duplicate') {
      const ids = new Map(blocks.map(block => [block.id, id()]));
      const copyId = ids.get(source.id) ?? id();
      ids.set(source.id, copyId);
      units.splice(position + 1, 0, {...structuredClone(source), id: copyId});
      document.blocks.splice(end, 0, ...blocks.map(block => ({...structuredClone(block), id: ids.get(block.id)})));
      for (const object of document.objects.filter(attached)) {
        const copy = {...structuredClone(object), id: id()};
        if (copy.blockId) copy.blockId = ids.get(copy.blockId);
        else {
          const pageId = objectPages.get(object.id) ?? copy.pageId;
          const flow = blocks.find(block => pageId?.startsWith(`flow-${block.id}-`));
          copy.pageId = ids.get(pageId) ?? (flow ? `flow-${ids.get(flow.id)}-${pageId.slice(flow.id.length + 6)}` : copyId);
          if (!layout) copy.sectionId = copyId;
        }
        document.objects.push(copy);
      }
      for (const key of ['threads', 'bookmarks', 'changes']) {
        const records = document[key] ?? [];
        for (const item of records.filter(record => ids.has(record.anchor?.blockId))) {
          const copy = {...structuredClone(item), id: id(), anchor: {...item.anchor, blockId: ids.get(item.anchor.blockId)}};
          if (copy.replies) copy.replies = copy.replies.map(reply => ({...reply, id: id()}));
          records.push(copy);
        }
      }
      return copyId;
    }
    if (command === 'delete') {
      if (units.length === 1) return false;
      units.splice(position, 1);
      document.blocks.splice(start, end - start);
      document.objects = document.objects.filter(object => !attached(object));
      for (const key of ['threads', 'bookmarks', 'changes']) {
        document[key] = (document[key] ?? []).filter(item => !blockIds.has(item.anchor?.blockId));
      }
      return units[Math.min(position, units.length - 1)].id;
    }
    let to = command === 'earlier' ? position - 1 : command === 'later' ? position + 1 : -1;
    if (command === 'move') {
      const destination = units.findIndex(item => item.id === destinationId);
      if (destination < 0 || destination === position) return false;
      to = destination + Number(after) - Number(destination > position);
    }
    if (to < 0 || to >= units.length || to === position) return false;
    const insert = to < position ? sectionStart(to) : sectionStart(to + 1) - blocks.length;
    units.splice(position, 1);
    units.splice(to, 0, source);
    document.blocks.splice(start, end - start);
    document.blocks.splice(insert, 0, ...blocks);
    return targetId;
  }

  function freeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    Object.values(value).forEach(freeze);
    return Object.freeze(value);
  }

  function snapshot({versions, ...content}) { return content; }
  function checkpoint(document) {
    const content = snapshot(document);
    const last = document.versions.at(-1);
    if (last && JSON.stringify(last.content) === JSON.stringify(content)) return document;
    return {...content, versions: [...document.versions, {id: id(), date: new Date().toISOString(), content}]};
  }

  function open(storage) {
    const saved = restore(storage);
    const entries = new Map();
    let recent = [];
    try {
      const ids = JSON.parse(storage?.getItem(recentsKey));
      if (Array.isArray(ids)) recent = [...new Set(ids)];
    } catch {}
    function add(document, savedSnapshot = null) {
      if (entries.has(document.id)) throw new RangeError(`Document already registered: ${document.id}`);
      entries.set(document.id, {document: freeze(document), index: index(document), saved: savedSnapshot, undo: [], redo: []});
      return document;
    }
    for (const restored of saved.documents) {
      const document = restored.versions.length ? restored : checkpoint(restored);
      add(document, document);
    }
    recent = recent.filter(documentId => entries.has(documentId));
    function change(entry, document) {
      const next = index(document);
      entry.document = freeze(document);
      entry.index = next;
    }
    function move(documentId, from, to) {
      const entry = entries.get(documentId);
      const previous = entry[from].pop();
      entry.group = null;
      if (!previous) return false;
      entry[to].push({document: entry.document, context: previous.context});
      change(entry, {...snapshot(previous.document), versions: entry.document.versions});
      return {context: previous.context};
    }
    function persist(documentId, document) {
      if (!storage) return false;
      const payload = [];
      for (const [id, entry] of entries) {
        const value = id === documentId ? document : entry.saved;
        if (value) payload.push(value);
      }
      try {
        storage.setItem(storageKey, JSON.stringify({documents: payload}));
        const entry = entries.get(documentId);
        if (entry.document !== document) entry.document = freeze(document);
        entry.saved = entry.document;
        return true;
      } catch { return false; }
    }
    function record(entry, draft, group, context) {
      const before = entry.document;
      change(entry, {...draft, versions: before.versions});
      if (!group || group !== entry.group) entry.undo.push({document: before, context});
      entry.group = group;
      entry.redo.length = 0;
      return true;
    }
    return Object.freeze({
      list: () => [...entries.values()].map(({document}) => document),
      recent: () => recent.map(documentId => entries.get(documentId).document),
      markOpened(documentId) {
        if (recent[0] === documentId) return;
        recent = [documentId, ...recent.filter(id => id !== documentId)];
        try { storage?.setItem(recentsKey, JSON.stringify(recent)); } catch {}
      },
      isSaved: documentId => !!entries.get(documentId)?.saved,
      get: documentId => entries.get(documentId)?.document,
      index: documentId => entries.get(documentId)?.index,
      create: options => add(create(options)),
      transact(documentId, mutate, group, context) {
        const entry = entries.get(documentId);
        const before = entry.document;
        const draft = {...structuredClone(snapshot(before)), versions: before.versions};
        if (mutate(draft) === false) return false;
        if (draft.id !== before.id || draft.kind !== before.kind) throw new TypeError('A document keeps its ID and kind.');
        return record(entry, draft, group, context);
      },
      convertBody(documentId) {
        const entry = entries.get(documentId);
        const before = entry.document;
        const draft = structuredClone(snapshot(before));
        if (before.kind === 'word-processing') {
          draft.kind = 'page-layout';
          draft.layoutPages = entry.index.pages.map(({id,title}) => ({id,title: title ?? ''}));
          draft.blocks = [];
          draft.sections = [];
          draft.threads = [];
          draft.bookmarks = [];
          draft.changes = [];
          delete draft.tracking;
          draft.objects = draft.objects.filter(object => !object.blockId && entry.index.objects.get(object.id)?.page);
          for (const object of draft.objects) object.pageId = entry.index.objects.get(object.id).page.id;
        } else {
          draft.kind = 'word-processing';
          const first = draft.layoutPages[0];
          draft.sections = [{id:first.id}];
          draft.blocks = draft.layoutPages.flatMap((page, position) => [
            {id:page.id, kind:position ? 'page-break' : 'section'}, {id:id(), kind:'paragraph', text:''}
          ]);
          draft.layoutPages = [];
        }
        return record(entry, draft);
      },
      undo: documentId => move(documentId, 'undo', 'redo'),
      redo: documentId => move(documentId, 'redo', 'undo'),
      history: documentId => {
        const {undo, redo} = entries.get(documentId);
        return {canUndo: !!undo.length, canRedo: !!redo.length};
      },
      autosave(documentId) {
        const entry = entries.get(documentId);
        return !!entry.saved && persist(documentId, entry.document);
      },
      save(documentId) {
        const entry = entries.get(documentId);
        return !!entry && persist(documentId, checkpoint(entry.document));
      },
      restoreVersion(documentId, versionId) {
        const entry = entries.get(documentId);
        const before = entry.document;
        const version = before.versions.find(item => item.id === versionId);
        if (!version) return false;
        const restored = checkpoint({...version.content, versions: checkpoint(before).versions});
        change(entry, restored);
        entry.undo.push({document: before});
        entry.group = null;
        entry.redo.length = 0;
        return true;
      },
      copyContent(source, title) {
        return add({...structuredClone(snapshot(source)), id: id(), title, versions: []});
      }
    });
  }

  return Object.freeze({id, open, index, replaceText, splitBody, joinBody, pageOperation});
})();
