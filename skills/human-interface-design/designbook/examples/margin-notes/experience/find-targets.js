'use strict';

const PagesFindTargets = (() => {
  const runningLabels = {header: 'Header', footer: 'Footer'};
  const frontMatterLabels = {kicker: 'Section kicker', title: 'Section title', byline: 'Section byline'};
  const objectTextLabels = {text: 'Text box', shape: 'Shape text'};
  const targetKeyFor = (documentId, address) => JSON.stringify([documentId, address]);
  const rangeKey = (targetKey, start, end) => `${targetKey}:${start}:${end}`;
  const bodyKey = (documentId, {blockId, start, end}) =>
    rangeKey(targetKeyFor(documentId, {kind: 'body', blockId}), start, end);

  function runningAddress(page, field, sections) {
    const sectionId = page.sectionId;
    return sections.get(sectionId)?.[field] != null
      ? {kind: 'running', field, sectionId}
      : {kind: 'running', field};
  }

  function find(document, index, {query, whole, matchCase}) {
    if (!query) return [];
    const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const word = '[\\p{L}\\p{M}\\p{N}\\p{Pc}]';
    const pattern = new RegExp(whole ? `(?<!${word})${literal}(?!${word})` : literal, matchCase ? 'gu' : 'giu');
    const sections = new Map(document.sections.map(section => [section.id, section]));
    const running = new Map();
    const paragraphs = new Set();
    const matches = [];

    function scan(address, label, source, page, {pageIds, blockId, author} = {}) {
      if (!source) return;
      let targetKey;
      for (const hit of source.matchAll(pattern)) {
        const start = hit.index, text = hit[0], end = start + text.length;
        targetKey ??= targetKeyFor(document.id, address);
        const owner = blockId == null ? page : index.pageAt(blockId, start);
        matches.push({address, label, targetKey, key: rangeKey(targetKey, start, end), documentId: document.id,
          text, source, start, end, pageId: owner.id, ...(pageIds && {pageIds}),
          ...(blockId != null && {blockId}), ...(author != null && {author})});
      }
    }

    function scanRunning(page, field) {
      if (!page[field]) return;
      const address = runningAddress(page, field, sections);
      const key = JSON.stringify(address);
      const repeats = running.get(key);
      if (repeats) { repeats.push(page.id); return; }
      const pageIds = [page.id];
      running.set(key, pageIds);
      const label = `${address.sectionId == null ? 'Document' : 'Section'} ${runningLabels[field].toLowerCase()}`;
      scan(address, label, page[field], page, {pageIds});
    }

    for (const page of index.pages) {
      scanRunning(page, 'header');
      for (const [field, label] of Object.entries(frontMatterLabels)) {
        if (field === 'title' && !page.sectionId) continue;
        scan({kind: 'frontMatter', field, pageId: page.id}, label, page[field], page);
      }
      for (const {p} of page.fragments) {
        const blockId = p.id;
        if (paragraphs.has(blockId)) continue;
        paragraphs.add(blockId);
        scan({kind: 'body', blockId}, 'Body text', p.text, page, {blockId});
      }
      for (const object of page.objects) {
        const objectId = object.id;
        if (objectTextLabels[object.kind]) {
          scan({kind: 'objectText', objectId, objectKind: object.kind}, objectTextLabels[object.kind], object.text, page);
        } else if (object.kind === 'image') {
          scan({kind: 'caption', objectId}, 'Image caption', object.caption, page);
        } else if (object.kind === 'table') {
          for (const [row, cells] of object.cells.entries()) for (const [column, text] of cells.entries()) {
            scan({kind: 'tableCell', objectId, row, column}, `Table cell, row ${row + 1}, column ${column + 1}`, text, page);
          }
        }
      }
      scanRunning(page, 'footer');
      for (const {note} of index.commentsByPage.get(page.id) ?? []) {
        const threadId = note.id;
        scan({kind: 'comment', threadId}, `Comment by ${note.author}`, note.text, page);
        for (const {id: replyId, text, author} of note.replies) {
          scan({kind: 'reply', threadId, replyId}, `Reply by ${author}`, text, page, {author});
        }
      }
    }

    // A paragraph can have matches on several sheets. Keep its matches together only within each sheet.
    return matches.sort((a, b) => index.pageById.get(a.pageId).number - index.pageById.get(b.pageId).number ||
      Number(b.address.kind === 'running' && b.address.field === 'header') -
      Number(a.address.kind === 'running' && a.address.field === 'header'));
  }

  function canReplace(match, {author} = {}) {
    switch (match?.address.kind) {
      case 'comment':
      case 'frontMatter': return false;
      case 'reply': return author != null && match.author === author;
      default: return match != null;
    }
  }

  function pageFor(document, index, match) {
    const address = match.address;
    switch (address.kind) {
      case 'body': return index.pageAt(address.blockId, match.start);
      case 'frontMatter': return index.pageById.get(address.pageId);
      case 'running': {
        if (address.sectionId != null) return index.pageById.get(address.sectionId);
        const overrides = new Set(document.sections.filter(section => section[address.field] != null).map(section => section.id));
        return index.pages.find(page => !overrides.has(page.sectionId));
      }
      case 'comment':
      case 'reply': {
        const thread = index.threads.get(address.threadId);
        return thread?.range ? thread.page : undefined;
      }
      default: return index.objects.get(address.objectId)?.page;
    }
  }

  function applyReplacement(draft, match, value, {replaceBody, author} = {}) {
    if (!canReplace(match, {author}) || draft.id !== match.documentId) return false;
    const {address, start, end, text} = match;
    if (text === value) return false;
    const splice = current => typeof current === 'string' && current.slice(start, end) === text
      ? current.slice(0, start) + value + current.slice(end)
      : undefined;
    let target, field, source;
    switch (address.kind) {
      case 'body': {
        const block = draft.blocks.find(block => block.id === address.blockId && block.kind === 'paragraph');
        return block?.text.slice(start, end) === text && replaceBody(draft, block, start, end, value);
      }
      case 'running': {
        ({field} = address);
        if (address.sectionId != null) {
          target = draft.sections.find(section => section.id === address.sectionId);
        } else {
          target = draft.settings;
          if (field === 'footer') {
            field = 'footerText';
            // The legacy footer projects the author until explicit footer copy is set.
            source = target.footerText ?? (target.footer ? target.author : '');
          }
        }
        break;
      }
      case 'reply': {
        const thread = draft.threads.find(thread => thread.id === address.threadId);
        if (!thread || thread.anchor.start >= thread.anchor.end) return false;
        target = thread.replies.find(reply => reply.id === address.replyId && reply.author === author);
        field = 'text';
        break;
      }
      case 'objectText':
        target = draft.objects.find(object => object.id === address.objectId && object.kind === address.objectKind);
        field = 'text';
        break;
      case 'caption':
        target = draft.objects.find(object => object.id === address.objectId && object.kind === 'image');
        field = 'caption';
        break;
      case 'tableCell': {
        const table = draft.objects.find(object => object.id === address.objectId && object.kind === 'table');
        target = table?.cells[address.row];
        field = address.column;
        break;
      }
    }
    const next = splice(source ?? target?.[field]);
    if (next == null) return false;
    target[field] = next;
    return true;
  }

  function countObjectTextWords(index) {
    let count = 0;
    for (const page of index.pages) for (const object of page.objects) {
      if (objectTextLabels[object.kind]) count += object.text.match(/\S+/g)?.length ?? 0;
    }
    return count;
  }

  return Object.freeze({find, canReplace, pageFor, applyReplacement, bodyKey, rangeKey, countObjectTextWords});
})();
