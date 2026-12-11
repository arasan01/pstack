'use strict';
(() => {
const $ = id => document.getElementById(id);
const node = (tag, cls, text) => Object.assign(document.createElement(tag), {className: cls, textContent: text ?? ''});
const compact = matchMedia('(max-width: 740px)');
let storage;
try { storage = window.localStorage; } catch {}
const documents = PagesDocuments.open(storage);
const sessions = new Map();
const openTabs = new Set();
const editCommands = new Map();
const libraryTarget = '#library-bar,#document-title,.library-dialog,.title-details';
let activeId, model, index, session, view, search;
let switching = false, painting = false, scrollFrame = 0;
let reviewUI;
let draggedPage;
const findSentences = new Intl.Segmenter(undefined, {granularity: 'sentence'});
const paintedFindCopy = new Set();
let contextMatch;
const fragmentId = ({p, start}) => `paragraph-${p.id}${start ? `-from-${start}` : ''}`;
const fragmentElement = (blockId, offset = 0) => {
  const parts = index.paragraphs.get(blockId)?.fragments;
  const fragment = parts?.find(item => offset < item.end) ?? parts?.at(-1);
  return fragment && $(fragmentId(fragment));
};

function bind(documentId) {
  activeId = documentId;
  model = documents.get(documentId);
  index = documents.index(documentId);
  if (!sessions.has(documentId)) {
    sessions.set(documentId, {
      view: {page: index.pages[0]?.id, nav: 'thumbnails', inspector: compact.matches ? '' : 'format', documentTab: 'document',
        textTab: 'style', ruler: false, wordCount: true, invisibles: false, commentOpen: false, thread: null, zoom: compact.matches ? 'fit' : '1'},
      compactPane: 'inspector',
      search: {open: false, mode: 'find', query: '', replacement: '', whole: false, matchCase: false, matches: [], current: -1, target: null, changed: null, suspended: null, focus: {id: 'query'}},
      selection: null, newAnchor: null, threadReturn: null,
      replies: new Map(), drafts: new Map(),
      focus: {id: 'canvas'}, scroll: {top: 0, left: 0, nav: 0, comments: 0, thread: 0, inspector: 0}
    });
  }
  session = sessions.get(documentId);
  ({view, search} = session);
}
const activeNav = () => $(view.nav === 'contents' ? 'contents' : 'thumbnails');
const pageLabel = page => `Page ${page.number}${page.title ? ` — ${page.title}` : ''}`;
const label = (text) => node('span','',text);
const button = (text, action, cls='') => Object.assign(node('button',cls,text), {type:'button',onclick:action});
const say = message => { $('status').textContent = message; };
const pressed = (el, on) => el.setAttribute('aria-pressed',String(on));
const current = (el,on,value='true') => on ? el.setAttribute('aria-current',value) : el.removeAttribute('aria-current');
const activeMatch = () => search.matches[search.current];
const threadNote = () => index.threads.get(view.thread)?.note;
const replyAuthor = 'Leah Ng';
function syncEditMenu() {
  const history = activeId && documents.history(activeId);
  for (const [id, command] of editCommands) {
    const item = $(id);
    item.disabled = !activeId || command.enabled?.(model, history) === false;
    item.firstChild.textContent = typeof command.label === 'function' ? command.label(activeId ? model : undefined) : command.label;
  }
}
function commit(mutate, group, context) {
  if (!documents.transact(activeId, mutate, group, context)) return false;
  bind(activeId);
  documents.autosave(activeId);
  syncEditMenu();
  return true;
}
function offsetIn(element, container, offset) {
  const range = document.createRange();
  range.selectNodeContents(element);
  range.setEnd(container, offset);
  return range.toString().length;
}
function focusState(el = document.activeElement) {
  if (!el?.id || el.closest('#document-tabs')) return null;
  if (el.matches('[data-paragraph]')) return bodyFocus() ?? {id:el.id};
  return {id: el.id, start: el.selectionStart, end: el.selectionEnd, direction: el.selectionDirection};
}
function bodyFocus() {
  const selection = getSelection();
  const a = textPoint(selection?.anchorNode, selection?.anchorOffset);
  const h = textPoint(selection?.focusNode, selection?.focusOffset);
  if (a && h) return {blockId:a.blockId, anchor:a.offset, headBlockId:h.blockId, head:h.offset};
}
function textPoint(container, offset) {
  const element = (container?.nodeType === Node.ELEMENT_NODE ? container : container?.parentElement)?.closest('[data-paragraph]');
  if (!element || !element.closest('#pages')) return null;
  return {blockId: element.dataset.paragraph, offset: Number(element.dataset.start) + offsetIn(element, container, offset)};
}
function domPoint(blockId, offset) {
  const el = fragmentElement(blockId, offset);
  if (!el) return null;
  offset = Math.max(0, offset - Number(el.dataset.start));
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (offset <= text.length) return [text, offset];
    offset -= text.length;
  }
  return [el, el.childNodes.length];
}
function restoreFocus(state) {
  const el = state && (state.blockId ? fragmentElement(state.blockId, state.anchor) : $(state.id));
  if (!el || !el.getClientRects().length || el.disabled) return false;
  el.focus({preventScroll: true});
  if (state.start != null) el.setSelectionRange(state.start, state.end, state.direction);
  if (state.anchor != null && state.blockId) {
    const a = domPoint(state.blockId, state.anchor);
    const h = domPoint(state.headBlockId ?? state.blockId, state.head);
    if (a && h) getSelection().setBaseAndExtent(...a, ...h);
  }
  return true;
}
function readScroll() {
  return {top: $('canvas').scrollTop, left: $('canvas').scrollLeft,
    nav: activeNav().scrollTop, navLeft: activeNav().scrollLeft,
    comments: $('comment-list').scrollTop, thread: $('thread').scrollTop, inspector: $('inspector').scrollTop};
}
function restoreScroll(scroll) {
  $('canvas').scrollTo(scroll.left, scroll.top);
  activeNav().scrollTo(scroll.navLeft ?? 0, scroll.nav);
  $('comment-list').scrollTop = scroll.comments;
  $('thread').scrollTop = scroll.thread;
  $('inspector').scrollTop = scroll.inspector;
  holdPageForScroll();
}
function holdPageForScroll() {
  if (scrollFrame) cancelAnimationFrame(scrollFrame);
  scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; });
}
function renderObjects(article, source, page, mode) {
  if (!page.objects.length) return;
  const layer = node('div', 'paper-objects');
  for (const object of page.objects) {
    const box = node('div', 'paper-object');
    box.dataset.object = object.id;
    const {x = 0, y = 0, width = 160, height = 80, rotation = 0} = object;
    Object.assign(box.style, {left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, rotate: `${rotation}deg`});
    if (mode === 'edit') box.classList.toggle('selected', session.selection?.objectId === object.id);
    PagesObjects.render(box, {object, page, source, mode});
    layer.append(box);
  }
  article.append(layer);
}
function renderPaper(source, page, mode, printNotes = [], revisions = false) {
  const article = node('article', 'paper');
  PagesLayout.sizePaper(article, page.geometry);
  if (mode === 'edit') { article.id = `page-${page.id}`; article.dataset.page = page.id; }
  article.setAttribute('aria-label', pageLabel(page));
  const body = node('div','page-body');
  PagesLayout.wrapBody(body, page);
  PagesLayout.frontMatter(article, body, page);
  for (const [order, fragment] of page.fragments.entries()) {
    const {p, start, end, listNumber} = fragment;
    const wrap = node('div','passage-wrap');
    const text = node('p','passage');
    PagesLayout.styleParagraph(text, p, source, listNumber, start, fragment.scale);
    if (mode === 'edit') {
      text.id = fragmentId(fragment);
      Object.assign(text.dataset, {paragraph: p.id, start, end});
      text.contentEditable = 'plaintext-only';
      text.spellcheck = true;
      text.setAttribute('role','textbox');
      text.setAttribute('aria-multiline','true');
      text.setAttribute('aria-label', `${page.title || `Page ${page.number}`}, paragraph ${order + 1}`);
      paintParagraph(text, fragment);
      text.addEventListener('focus',()=>{
        if (switching || painting) return;
        if (session.selection?.kind === 'object') select(null);
        if (session.selection?.blockId !== p.id) {
          session.selection = {kind: 'text', blockId: p.id, start, end: start};
          session.selectionFocus = null;
          session.typing = null;
        }
        setPage(page.id);
        renderInspector();
        syncCommentCommand();
      });
      connectBodyInput(text, p.id);
      const anchored = (index.threadsByBlock.get(p.id) ?? []).filter(({range}) => range.start >= start && range.start < end);
      for (const [position, {note, number}] of anchored.entries()) {
        const marker = button(String(number),()=>openThread(index.threads.get(note.id)), 'note-marker');
        marker.id = `note-${note.id}`;
        if (position) marker.style.setProperty('--marker-offset',`${position * 17}px`);
        marker.setAttribute('aria-label',`Comment by ${note.author}: ${note.quote}`);
        pressed(marker,view.thread === note.id);
        wrap.append(marker);
      }
    } else {
      const notes = printNotes.filter(({note, end: at}) =>
        note.anchor.blockId === p.id && at > start && at <= end);
      const markup = revisions ? PagesReview.paragraphMarkup(source, p, start, end, 'markup', {editable: false}) : null;
      const boundaries = new Set([start, end, ...notes.map(note => note.end)]);
      for (const at of markup?.boundaries ?? []) if (start < at && at < end) boundaries.add(at);
      let from = start;
      for (const to of [...boundaries].sort((a, b) => a - b)) {
        if (to > from) {
          const runs = document.createDocumentFragment();
          markup?.appendDeletions(text, from);
          PagesText.appendRuns(runs, p, from, to, source);
          text.append(markup ? markup.wrap(from, to, runs) : runs);
        }
        for (const note of notes) if (note.end === to) text.append(node('sup','proof-flag',String(note.index)));
        from = to;
      }
      markup?.appendDeletions(text, end);
      if (p.text[end - 1] === '\n') text.append(node('br',''));
      if (text.dataset.list) text.prepend(node('span','proof-list-label',text.dataset.list));
    }
    wrap.append(text);
    body.append(wrap);
  }
  article.append(body);
  renderObjects(article, source, page, mode);
  if (mode === 'edit') article.addEventListener('click', event => {
    if (event.target.closest('[data-paragraph],.paper-object,button')) return;
    setPage(page.id);
    select(null);
  });
  if (printNotes.length) {
    article.classList.add('with-notes');
    const lane = node('aside','proof-notes');
    for (const {note,index} of printNotes) {
      const entry = node('p','');
      entry.append(node('strong','',`${index}. ${note.author}`),note.text);
      for (const reply of note.replies) entry.append(node('strong','',reply.author),reply.text);
      lane.append(entry);
    }
    article.append(lane);
  }
  if (page.footer || page.numbered) {
    const foot = node('footer','paper-foot');
    const copy = label(page.footer);
    copy.dataset.findField = 'footer';
    foot.append(copy, label(page.numbered ? String(page.folio) : ''));
    article.append(foot);
  }
  return article;
}
function paintParagraph(el, {p,start: fragmentStart,end: fragmentEnd}) {
  el.dataset.end = fragmentEnd;
  if (session.drafts.has(p.id)) return;
  const markup = reviewUI?.markup(model, p, fragmentStart, fragmentEnd);
  const notes = index.threadsByBlock.get(p.id) ?? [];
  const hits = search.open ? search.matches.filter(m=>m.blockId===p.id) : [];
  const changed = search.open && search.changed?.blockId===p.id ? search.changed : null;
  const runs = PagesText.runsBetween(p, fragmentStart, fragmentEnd);
  const underline = PagesText.paragraph(model, p).underline;
  const selection = session.selection;
  const selectionStart = index.paragraphs.get(selection?.blockId)?.order;
  const selectionEnd = index.paragraphs.get(selection?.endBlockId ?? selection?.blockId)?.order;
  const order = index.paragraphs.get(p.id).order;
  const selected = selectionStart <= order && order <= selectionEnd ? {
    start: order === selectionStart ? selection.start : 0,
    end: order === selectionEnd ? selection.end : p.text.length
  } : null;
  const ranges = [...runs, ...hits, ...notes.map(thread => thread.range), changed, selected].filter(Boolean);
  const clamp = position => Math.max(fragmentStart, Math.min(fragmentEnd, position));
  const positions = new Set([fragmentStart,fragmentEnd,...ranges.flatMap(r=>[clamp(r.start),clamp(r.end)])]);
  for (const at of markup?.boundaries ?? []) positions.add(clamp(at));
  if (view.invisibles) for (let at = fragmentStart; at < fragmentEnd; at++) {
    if (/[ \t\n]/.test(p.text[at])) { positions.add(at); positions.add(at + 1); }
  }
  el.toggleAttribute('data-paragraph-end', view.invisibles && fragmentEnd === p.text.length);
  const boundaries = [...positions].sort((a,b)=>a-b);
  const fragments = document.createDocumentFragment();
  for (let i=0;i<boundaries.length-1;i++) {
    const start = boundaries[i], end = boundaries[i+1];
    markup?.appendDeletions(fragments, start);
    const value = p.text.slice(start,end);
    let content = value;
    if (view.invisibles && /^[ \t\n]$/.test(value)) {
      content = node('span', value === ' ' ? 'format-space' : 'format-break', value);
      if (value !== ' ') content.dataset.symbol = value === '\t' ? '→' : '↵';
    }
    const style = runs.find(run=>run.start<=start && end<=run.end)?.style;
    content = PagesText.span(underline ? {underline, ...style} : style, content);
    const thread = notes.find(({range}) => range.start <= start && end <= range.end);
    if (thread) {
      const anchor = node('span',thread.note.id === view.thread ? 'note-anchor selected' : 'note-anchor');
      anchor.dataset.noteAnchor = thread.note.id;
      anchor.append(content);
      content = anchor;
    }
    const hit = hits.find(m=>m.start<=start && end<=m.end);
    if (hit || (changed && changed.start<=start && end<=changed.end)) {
      const mark = node('mark',hit===activeMatch() && hit ? 'active' : hit ? '' : 'replaced');
      if (hit === activeMatch() && hit) mark.dataset.match = hit.key;
      mark.append(content);
      content = mark;
    }
    if (selected?.start <= start && end <= selected.end) {
      const selection = node('span','text-format-selection');
      selection.append(content);
      content = selection;
    }
    fragments.append(markup ? markup.wrap(start, end, content) : content);
  }
  markup?.appendDeletions(fragments, fragmentEnd);
  if (p.text[fragmentEnd - 1] === '\n') fragments.append(node('br',''));
  el.replaceChildren(fragments);
}
function refreshHighlights() {
  if (painting) return;
  const focus = focusState();
  for (const {fragments} of index.paragraphs.values()) for (const fragment of fragments) {
    const el = $(fragmentId(fragment));
    if (el) paintParagraph(el, fragment);
  }
  paintFindCopy();
  reviewUI?.paintSelection();
  if (focus?.blockId && !session.drafts.size) restoreFocus(focus);
}
function renderPages() {
  $('pages').replaceChildren(...index.pages.map(page=>renderPaper(model,page,'edit')));
  for (const id of ['insert-page-break', 'insert-section', 'insert-break-divider']) $(id).hidden = model.kind !== 'word-processing';
  renderNavigator();
  renderWordCount();
}
function renderWordCount() {
  $('words').hidden = !view.wordCount;
  if (!view.wordCount) return;
  const count = index.words + PagesFindTargets.countObjectTextWords(index);
  $('words').textContent = `${count} ${count === 1 ? 'word' : 'words'}`;
}
function renderViewOptions() {
  const ruler = $('ruler');
  ruler.hidden = !view.ruler;
  for (const [id, key, title] of [['view-ruler','ruler','Ruler'],['view-count','wordCount','Word Count'],['view-invisibles','invisibles','Invisibles']]) {
    const label = `${view[key] ? 'Hide' : 'Show'} ${title}`;
    if ($(id).textContent !== label) $(id).textContent = label;
    pressed($(id),view[key]);
  }
  if (!view.ruler) return;
  const g = index.geometry;
  const key = `${g.width}:${g.margins.left}:${g.margins.right}`;
  if (ruler.dataset.geometry === key) return;
  ruler.dataset.geometry = key;
  ruler.style.setProperty('--ruler-width', `${g.width * 620 / 8.5}px`);
  const ticks = [];
  for (let i = 0; i < g.width * 8; i++) {
    const tick = node('span','ruler-tick');
    tick.style.left = `${i / 8 / g.width * 100}%`;
    if (i % 8 === 0) { tick.dataset.main = ''; tick.append(label(String(i / 8))); }
    ticks.push(tick);
  }
  for (const at of [g.margins.left, g.width - g.margins.right]) {
    const marker = node('span','ruler-margin');
    marker.style.left = `${at / g.width * 100}%`;
    ticks.push(marker);
  }
  ruler.replaceChildren(...ticks);
}
function renderNavigator() {
  $('thumbnails').hidden = view.nav !== 'thumbnails';
  $('contents').hidden = view.nav !== 'contents';
  for (const [id, mode] of [['page-thumbnails','thumbnails'],['document-only','document'],['table-of-contents','contents']]) pressed($(id), view.nav === mode);
  if (view.nav === 'thumbnails') {
    $('thumbnails').replaceChildren(...index.pages.map(page=>{
      const thumb = button('',()=>navigate(page.id,true),'thumb');
      thumb.id = `thumb-${page.id}`;
      Object.assign(thumb.dataset, {page: page.id, section: page.sectionId ?? ''});
      thumb.setAttribute('aria-label',pageLabel(page));
      thumb.oncontextmenu = event => { event.preventDefault(); openPageContext(page, thumb, event); };
      thumb.onkeydown = event => {
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
        event.preventDefault();
        openPageContext(page, thumb);
      };
      thumb.draggable = true;
      thumb.ondragstart = event => {
        draggedPage = page;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', pageLabel(page));
      };
      thumb.ondragover = event => {
        if (!draggedPage || unitId(draggedPage) === unitId(page)) return;
        event.preventDefault();
        const rect = thumb.getBoundingClientRect();
        thumb.dataset.drop = event.clientY > rect.top + rect.height / 2 ? 'after' : 'before';
      };
      thumb.ondragleave = () => { delete thumb.dataset.drop; };
      thumb.ondragend = () => { draggedPage = null; };
      thumb.ondrop = event => {
        if (!draggedPage || !thumb.dataset.drop) return;
        event.preventDefault();
        const source = draggedPage;
        draggedPage = null;
        operatePage(source, 'move', {destinationId:unitId(page), after:thumb.dataset.drop === 'after'});
        delete thumb.dataset.drop;
      };
      const mini = node('span','mini');
      mini.setAttribute('aria-hidden','true');
      mini.inert = true;
      mini.append(renderPaper(model,page,'thumbnail'));
      thumb.append(label(String(page.number)),mini);
      mini.style.setProperty('--thumbnail-height', page.geometry.height / page.geometry.width);
      return thumb;
    }));
  } else if (view.nav === 'contents') {
    $('contents').replaceChildren(...(index.contents.length ? index.contents.map(entry=>{
      const item = button(entry.title,()=>navigate(entry.pageId,true,entry.blockId),'contents-item hid-nav-row');
      item.dataset.page = entry.pageId;
      item.id = `contents-${entry.blockId ?? entry.pageId}`;
      if (entry.blockId) item.dataset.block = entry.blockId;
      if (entry.level > 1) item.style.setProperty('--contents-level', entry.level - 1);
      return item;
    }) : [node('p','contents-empty','No headings in this document.')]));
  }
  setPage(index.pageById.has(view.page) ? view.page : index.pages[0]?.id);
}
function setPage(id) {
  if (view.page !== id) view.heading = null;
  view.page = id;
  const section = index.pageById.get(id)?.sectionId;
  for (const el of $('thumbnails').children) {
    current(el, el.dataset.page === id, 'page');
    el.toggleAttribute('data-section-selected', !!section && el.dataset.section === section);
  }
  markContents();
  $('page-position').textContent = id ? `Page ${index.pageById.get(id).number} of ${index.pages.length}` : 'No pages';
  const context = $('inspector-context');
  if (context) context.textContent = inspectorContext();
  if (!painting && model.kind === 'word-processing' && view.inspector === 'document' && view.documentTab === 'section' &&
      $('inspector').dataset.section !== index.pageById.get(id)?.sectionId) renderInspector();
}
function markContents() {
  let chosen;
  for (const item of $('contents').children) {
    if (item.dataset.page === view.page && (!chosen || item.dataset.block === view.heading)) chosen = item;
  }
  for (const item of $('contents').children) current(item,item === chosen,'location');
}
function reveal(target, context='top') {
  if (!target) return;
  const canvas = $('canvas'), frame=canvas.getBoundingClientRect(), rect=target.getBoundingClientRect();
  holdPageForScroll();
  if (context === 'top') {
    canvas.scrollTop += rect.top - frame.top - 10;
    return;
  }
  const bottom = search.open && !compact.matches
    ? Math.min(frame.bottom, $('find').getBoundingClientRect().top) : frame.bottom;
  if (rect.top < frame.top + 8 || rect.bottom > bottom - 8) {
    canvas.scrollTop += rect.top - frame.top - Math.max(8, (bottom - frame.top) * .23);
  }
  if (rect.left < frame.left + 8 || rect.right > frame.left + canvas.clientWidth - 8) {
    canvas.scrollLeft += rect.left - frame.left - 16;
  }
}
function revealText({blockId, start}) {
  const point = domPoint(blockId, start);
  if (!point) return;
  const caret = document.createRange();
  caret.setStart(...point);
  caret.collapse(true);
  reveal(caret.getClientRects().length ? caret : fragmentElement(blockId, start), 'target');
}
function revealThread(thread) {
  if (!thread?.page) return;
  const {blockId, start} = thread.note.anchor;
  const mark = fragmentElement(blockId, start)?.querySelector(`[data-note-anchor="${CSS.escape(thread.note.id)}"]`);
  if (mark) reveal(mark, 'target');
  else revealText(thread.note.anchor);
}
function revealLayoutTarget({retainFindTarget = false} = {}) {
  if (session.findScrollReturn) return;
  const page = $(`page-${view.page}`);
  if (!page) return;
  const focus = document.activeElement;
  const match = (search.open || retainFindTarget) && (activeMatch() ?? search.changed);
  const thread = view.commentOpen && index.threads.get(view.thread);
  const change = view.revealTarget === 'change' && view.commentOpen && page.querySelector('.review-selected');
  const target = session.selection;
  const caret = session.selectionFocus;
  const blockId = caret?.headBlockId ?? target?.blockId;
  const offset = caret?.head ?? target?.start;
  const textOnPage = target?.kind === 'text' && index.pageAt(blockId, offset)?.id === view.page;
  const matchOnPage = match?.pageId === view.page;
  const threadOnPage = thread?.page?.id === view.page;
  if (textOnPage && focus?.matches('[data-paragraph]')) return revealText({blockId, start:offset});
  if (matchOnPage && focus?.closest('#find')) return revealMatch();
  if (threadOnPage && (view.revealTarget === 'thread' || focus?.closest('#thread'))) return revealThread(thread);
  if (change) return reveal(change, 'target');
  if (matchOnPage) return revealMatch();
  if (threadOnPage) return revealThread(thread);
  if (textOnPage) return revealText({blockId, start:offset});
  if (target?.kind === 'object') {
    const object = page.querySelector(`[data-object="${CSS.escape(target.objectId)}"]`);
    if (object) return reveal(object, 'target');
  }
  if (view.heading) return revealText({blockId:view.heading, start:0});
  const frame = $('canvas').getBoundingClientRect(), rect = page.getBoundingClientRect();
  const line = frame.top + Math.min(110, (frame.bottom - frame.top) * .25);
  if (rect.top > line || rect.bottom <= line) reveal(page);
}
function fieldFocus(el) {
  return {id: el.id, start: el.selectionStart, end: el.selectionEnd, direction: el.selectionDirection};
}
function suspendFind() {
  if (!search.open) return;
  const focus = focusState();
  search.suspended = {page: view.page, scroll: readScroll(), focus: focus && $('find').contains($(focus.id)) ? focus : search.focus};
  search.open = false;
  closeMenus();
  updateFind();
}
function restoreFind() {
  const saved = search.suspended;
  if (!saved) return;
  search.suspended = null;
  rememberNormalFindScroll();
  search.open = true;
  updateFind();
  if (index.pageById.has(saved.page)) setPage(saved.page);
  restoreScroll(saved.scroll);
  if (!restoreFocus(saved.focus)) $('query').focus({preventScroll: true});
  showMatch();
  if (!activeMatch() && !search.changed) reveal($(`page-${view.page}`));
}
function rememberThread() {
  if (threadNote() && session.replies.has(view.thread)) {
    session.threadReturn = {page: view.page, thread: view.thread, scroll: readScroll()};
  }
}
function navigate(id, remember = false, blockId) {
  if (search.suspended?.page === id && !blockId) { restoreFind(); return; }
  if (session.threadReturn?.page === id && !blockId) {
    const saved = session.threadReturn;
    session.threadReturn = null;
    view.thread = saved.thread;
    view.revealTarget = 'thread';
    view.commentOpen = true;
    session.compactPane = 'comments';
    renderComments();
    setPage(id);
    restoreScroll(saved.scroll);
    revealThread(index.threads.get(saved.thread));
    restoreFocus(session.replies.get(saved.thread)?.focus ?? {id:'reply-draft'});
    return;
  }
  if (remember && id !== view.page) {
    suspendFind();
    if (view.commentOpen && threadNote()) {
      if (!session.threadReturn) rememberThread();
      view.thread = null;
      if (compact.matches) view.commentOpen = false;
      renderComments();
    }
  }
  setPage(id);
  view.revealTarget = null;
  if (remember) select(null);
  if (blockId) {
    view.heading = blockId;
    markContents();
  }
  reveal(blockId ? fragmentElement(blockId) : $(`page-${id}`));
}
function insertBody(kind) {
  if (model.kind !== 'word-processing') return false;
  flushText();
  const page = index.pageById.get(view.page);
  const tail = page?.fragments.at(-1);
  const remembered = session.selection;
  const usable = remembered?.kind === 'text' && index.paragraphs.has(remembered.blockId) &&
    (!remembered.endBlockId || index.paragraphs.has(remembered.endBlockId));
  const selection = usable ? remembered : tail && {blockId:tail.p.id,start:tail.end,end:tail.end};
  return editBody(selection, ['',''], kind, {page});
}
function addPage(after = view.page) {
  if (model.kind === 'word-processing') return insertBody('page-break');
  const id = PagesDocuments.id();
  if (!transact(draft => {
    const at = draft.layoutPages.findIndex(page => page.id === after);
    draft.layoutPages.splice(at + 1, 0, {id, title: ''});
  })) return false;
  navigate(id, true);
  ($(`thumb-${id}`) ?? $('canvas')).focus({preventScroll: true});
  return true;
}
function openPageContext(page, thumb, event) {
  closeMenus();
  navigate(page.id, true);
  const layout = model.kind === 'page-layout';
  const units = layout ? model.layoutPages : model.sections;
  const id = layout ? page.id : page.sectionId;
  const at = units.findIndex(item => item.id === id);
  const subject = layout ? 'Page' : 'Section';
  const menu = $('page-context');
  menu.replaceChildren();
  if (layout) menu.append(button('Add Page', () => { closeMenus(); addPage(page.id); }));
  for (const [command, name, disabled] of [
    ['duplicate', `Duplicate ${subject}`, false],
    ['earlier', `Move ${subject} Earlier`, at === 0],
    ['later', `Move ${subject} Later`, at === units.length - 1],
    ['delete', `Delete ${subject}`, units.length === 1]
  ]) {
    const item = button(name, () => operatePage(page, command));
    item.disabled = disabled;
    menu.append(item);
  }
  const bounds = thumb.getBoundingClientRect();
  menu.hidden = false;
  menu.style.left = `${Math.max(0, Math.min(event?.clientX ?? bounds.right, innerWidth - menu.offsetWidth - 5))}px`;
  menu.style.top = `${Math.max(0, Math.min(event?.clientY ?? bounds.top, innerHeight - menu.offsetHeight - 5))}px`;
  menu.querySelector('button').focus({preventScroll: true});
}
function unitId(page) { return page.sectionId ?? page.id; }
function operatePage(page, command, move) {
  closeMenus();
  const id = unitId(page);
  const objectPages = new Map();
  if (command === 'delete' || command === 'duplicate') {
    for (const item of index.pages) if (unitId(item) === id) {
      for (const object of item.objects) objectPages.set(object.id, item.id);
    }
  }
  let next;
  if (!transact(draft => { next = PagesDocuments.pageOperation(draft, {id, command, objectPages, ...move}); return !!next; })) return;
  navigate(next, true);
  $(`thumb-${next}`)?.focus({preventScroll:true});
}
$('find').addEventListener('focusout', e => {
  if (e.target.matches('input')) search.focus = fieldFocus(e.target);
});
function gather() {
  search.matches = PagesFindTargets.find(model, index, search);
  pointAt(search.matches.findIndex(match => match.key === search.target));
  search.changed = null;
  if (search.suspended && activeMatch()) {
    const next = activeMatch().pageId;
    search.suspended.page = next;
  }
  const saved = session.threadReturn;
  const destination = saved && index.threads.get(saved.thread)?.page;
  if (destination) saved.page = destination.id;
}
function pointAt(current) {
  search.current = current;
  search.target = activeMatch()?.key ?? null;
}
function canReplaceMatch(match) {
  if (!PagesFindTargets.canReplace(match, {author: replyAuthor})) return false;
  if (match.blockId) return PagesReview.canReplaceText(model, match.blockId, match.start, match.end);
  const {threadId, replyId} = match.address;
  return !replyId || session.replies.get(threadId)?.replyId !== replyId;
}
function findElement({address, blockId, start}, pageId) {
  if (blockId) return fragmentElement(blockId, start);
  const {kind, field, objectId, row, column, threadId, replyId} = address;
  if (threadId) {
    if (view.thread !== threadId || $('comments').hidden) return;
    return replyId ? $('thread').querySelector(`[data-find-reply="${CSS.escape(replyId)}"]`) :
      $('thread').querySelector('[data-find-comment]');
  }
  if (objectId) {
    const box = $(`object-${objectId}`);
    return box?.querySelector(kind === 'objectText' ? '.object-copy' :
      kind === 'caption' ? 'figcaption' : `[data-r="${row}"][data-c="${column}"]`);
  }
  return $(`page-${pageId}`)?.querySelector(`[data-find-field="${field}"]`);
}
function paintFindCopy() {
  const copy = new Map();
  const selected = activeMatch();
  const changed = search.changed;
  function collect(match, pageId) {
    const el = findElement(match, pageId);
    if (!el) return;
    if (!copy.has(el)) copy.set(el, []);
    copy.get(el).push({match, active: match === selected && pageId === match.pageId});
  }
  if (search.open) {
    for (const match of search.matches) if (!match.blockId) {
      if (match.pageIds) for (const pageId of match.pageIds) collect(match, pageId);
      else collect(match, match.pageId);
    }
    if (changed && !changed.blockId && changed.start < changed.end) {
      collect(changed, PagesFindTargets.pageFor(model, index, changed)?.id);
    }
  }
  for (const el of paintedFindCopy) if (el.isConnected && !copy.has(el)) el.textContent = el.textContent;
  paintedFindCopy.clear();
  for (const [el, hits] of copy) {
    const source = el.textContent;
    const content = document.createDocumentFragment();
    let offset = 0;
    hits.sort((a, b) => a.match.start - b.match.start);
    for (const {match, active} of hits) {
      const {key, start, end, text} = match;
      if (start < offset || source.slice(start, end) !== text) continue;
      const mark = node('mark', active ? 'active' : match === changed ? 'replaced' : '', text);
      if (active) mark.dataset.match = key;
      content.append(source.slice(offset, start), mark);
      offset = end;
    }
    content.append(source.slice(offset));
    el.replaceChildren(content);
    paintedFindCopy.add(el);
  }
}
function paintFindLocation() {
  const match = activeMatch();
  const target = match ?? search.changed;
  const page = target && PagesFindTargets.pageFor(model, index, target);
  const location = $('find-location');
  location.hidden = !page;
  location.textContent = page ? `${match && !canReplaceMatch(match) ? 'Read only · ' : ''}${target.label} · Page ${page.number}` : '';
  location.title = location.textContent;
  const context = $('find-context');
  context.hidden = !page || !compact.matches || !search.open;
  if (context.hidden) {
    context.removeAttribute('tabindex');
    contextMatch = null;
    context.replaceChildren();
    return;
  }
  if (contextMatch === target) return;
  contextMatch = target;
  context.tabIndex = 0;
  const {source, start, end} = target;
  const sentences = findSentences.segment(source);
  const first = sentences.containing(Math.min(start, source.length - 1));
  const last = sentences.containing(Math.min(Math.max(start, end - 1), source.length - 1));
  const mark = node('mark', match ? 'context-hit' : 'replaced', source.slice(start, end));
  context.replaceChildren(source.slice(first?.index ?? start, start), mark,
    source.slice(end, last ? last.index + last.segment.length : end));
  context.scrollTop = 0;
  revealFindContext();
}
function revealFindContext() {
  const context = $('find-context');
  const mark = !context.hidden && context.querySelector('mark');
  if (!mark) return;
  const frame = context.getBoundingClientRect(), rect = mark.getBoundingClientRect();
  if (rect.top < frame.top || rect.bottom > frame.bottom) context.scrollTop += rect.top - frame.top - context.clientHeight * .35;
}
function rememberNormalFindScroll() {
  if (!session.findDock && !session.findScrollReturn && !(compact.matches && search.open)) {
    session.normalFindScroll = {left: $('canvas').scrollLeft, nav: activeNav().id, navLeft: activeNav().scrollLeft};
  }
}
function syncFindDock() {
  const docked = compact.matches && search.open;
  if (docked) {
    session.findScrollReturn = null;
    session.findDock ??= session.normalFindScroll ?? {left: $('canvas').scrollLeft, nav: activeNav().id, navLeft: activeNav().scrollLeft};
  } else if (session.findDock) {
    const owner = session;
    const saved = owner.findDock;
    owner.findDock = null;
    owner.findScrollReturn = saved;
    $('canvas').scrollLeft = saved.left;
    $(saved.nav).scrollLeft = saved.navLeft;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (owner.findScrollReturn !== saved) return;
      owner.findScrollReturn = null;
      if (session !== owner) return;
      // Docked and normal layouts share a document target, not a vertical scroll offset.
      holdPageForScroll();
      revealLayoutTarget({retainFindTarget: !search.suspended && view.revealTarget === 'find'});
      $('canvas').scrollLeft = saved.left;
      $(saved.nav).scrollLeft = saved.navLeft;
    }));
  }
}
function updateFind({paint = true} = {}) {
  $('find').hidden = !search.open;
  syncFindDock();
  $('canvas').classList.toggle('has-find',search.open);
  $('resume-find').hidden = !search.suspended;
  const expanded = search.mode === 'replace';
  pressed($('find-mode'),!expanded);
  pressed($('replace-mode'),expanded);
  $('replacement').hidden = $('replace-actions').hidden = !expanded;
  $('find-body').classList.toggle('expanded',expanded);
  pressed($('whole'),search.whole);
  pressed($('case'),search.matchCase);
  $('count').textContent = search.query ? `${search.matches.length} found` : '';
  for (const id of ['previous-match','next-match']) $(id).disabled = !search.matches.length;
  $('replace-all').disabled = !search.matches.some(canReplaceMatch);
  for (const id of ['replace','replace-find']) $(id).disabled = !canReplaceMatch(activeMatch());
  syncPaneVisibility();
  if (paint) refreshHighlights();
  paintFindLocation();
}
function revealMatch() {
  const match = activeMatch();
  const target = match ?? search.changed;
  const page = target && PagesFindTargets.pageFor(model, index, target);
  if (!page || page.id !== view.page) return;
  const selector = match ? `[data-match="${CSS.escape(match.key)}"]` : 'mark.replaced';
  const el = findElement(target, page.id);
  const mark = el?.querySelector(selector);
  if (target.address.threadId) {
    revealThread(index.threads.get(target.address.threadId));
    const panel = $('thread');
    const rect = (mark ?? el)?.getBoundingClientRect();
    const frame = panel.getBoundingClientRect();
    if (rect && (rect.top < frame.top || rect.bottom > frame.bottom)) {
      panel.scrollTop += rect.top - frame.top - panel.clientHeight * .25;
    }
  } else if (mark) reveal(mark, 'target');
  else if (target.blockId) revealText(target);
  else reveal(el ?? (target.address.objectId && $(`object-${target.address.objectId}`)) ?? $(`page-${page.id}`), 'target');
}
function showMatch() {
  const match = activeMatch();
  const target = match ?? search.changed;
  const page = target && PagesFindTargets.pageFor(model, index, target);
  if (!page) return;
  view.revealTarget = 'find';
  setPage(page.id);
  const threadId = target.address.threadId;
  if (threadId && (view.thread !== threadId || $('comments').hidden)) {
    if (view.thread !== threadId) rememberThread();
    openReviewPane();
    view.thread = threadId;
    renderComments();
  }
  revealMatch();
  if (match) say(`Match ${search.current + 1} of ${search.matches.length}. ${$('find-location').textContent}.`);
}
function searchFromStart() {
  gather();
  const editable = search.mode === 'replace' ? search.matches.findIndex(canReplaceMatch) : -1;
  pointAt(editable < 0 && search.matches.length ? 0 : editable);
  updateFind();
  showMatch();
}
function stepMatch(delta) {
  const count = search.matches.length;
  if (!count) return;
  pointAt(search.current < 0 ? (delta > 0 ? 0 : count - 1) : (search.current + delta + count) % count);
  search.changed = null;
  updateFind();
  showMatch();
}
function openFind() {
  closeMenus();
  if (search.suspended) { restoreFind(); return; }
  rememberNormalFindScroll();
  search.open = true;
  updateFind();
  $('query').focus();
  $('query').select();
  showMatch();
}
function hideFind() {
  search.open = false;
  search.suspended = null;
  closeMenus();
  updateFind();
  if (!(compact.matches && restoreFocus(view.inspectorFocus))) $('view').focus();
  revealLayoutTarget();
}
function replace(kind, command) {
  flushText();
  const selected = activeMatch();
  const targets = kind === 'all' ? search.matches.filter(canReplaceMatch).reverse() :
    canReplaceMatch(selected) ? [selected] : [];
  const value = search.replacement;
  const readOnly = kind === 'all' ? search.matches.length - targets.length : 0;
  const {query, whole, matchCase} = search;
  const context = {query, whole, matchCase, before: search.target, after: null};
  const candidates = kind === 'next' ? search.matches.slice(search.current + 1) : [];
  const edited = [];
  let count = 0;
  if (!targets.length || !commit(draft => {
    const objects = new Set();
    const options = {replaceBody: mutateText, author: replyAuthor};
    for (const match of targets) {
      if (match.text === value) continue;
      if (!PagesFindTargets.applyReplacement(draft, match, value, options)) return false;
      edited.push(match);
      if (match.address.objectId) objects.add(match.address.objectId);
      count++;
    }
    if (objects.size) for (const object of draft.objects) {
      if (!objects.has(object.id)) continue;
      const item = index.objects.get(object.id);
      const frame = PagesObjects.fitContent(object, item.page, item.object);
      if (!frame) {
        say('This replacement does not fit on the page. Widen the object or use shorter text.');
        return false;
      }
      Object.assign(object, frame);
    }
    return count > 0;
  }, undefined, context)) return;
  adjustSelectionAfterReplace(edited, value.length);
  search.target = null;
  gather();
  if (kind !== 'all') {
    const {source, start, end} = selected;
    search.changed = {...selected, text: value, source: source.slice(0, start) + value + source.slice(end),
      end: start + value.length};
  }
  if (kind === 'next' && search.matches.length) {
    const delta = value.length - (selected.end - selected.start);
    const keys = new Set(candidates.map(match => match.targetKey === selected.targetKey && match.start >= selected.end
      ? PagesFindTargets.rangeKey(match.targetKey, match.start + delta, match.end + delta) : match.key));
    const next = search.matches.findIndex(match => keys.has(match.key));
    pointAt(next < 0 ? 0 : next);
  }
  context.after = search.target;
  const keepCommand = kind === 'all' ? search.matches.some(canReplaceMatch) : canReplaceMatch(activeMatch());
  session.typing = session.typingGroup = null;
  repaint({id:keepCommand ? command : search.matches.length ? 'next-match' : 'query'});
  showMatch();
  say(kind === 'all'
    ? `Replaced ${count} ${count === 1 ? 'match' : 'matches'}.${readOnly ? ` Skipped ${readOnly} read-only ${readOnly === 1 ? 'match' : 'matches'}.` : ''}`
    : 'Replaced one match.');
}
function adjustSelectionAfterReplace(matches, replacementLength) {
  const adjust = (position, blockId) => {
    for (const {blockId: target, start, end} of matches) {
      if (target !== blockId || position <= start) continue;
      position = position < end ? start + replacementLength : position + replacementLength - (end - start);
    }
    return position;
  };
  const selection = session.selection;
  if (selection?.kind === 'text') {
    selection.start = adjust(selection.start, selection.blockId);
    selection.end = adjust(selection.end, selection.endBlockId ?? selection.blockId);
  }
  for (const caret of new Set([session.focus, session.selectionFocus])) if (caret?.blockId) {
    caret.anchor = adjust(caret.anchor, caret.blockId);
    caret.head = adjust(caret.head, caret.headBlockId ?? caret.blockId);
  }
}
function mutateText(source, block, start, end, value, options) {
  const applyText = (doc, item, from, to, text) => PagesDocuments.replaceText(doc, item, from, to, text, options);
  const applied = PagesReview.replaceText(source, block, start, end, value, applyText, options);
  if (!applied && !options?.projection) {
    const message = PagesReview.blockedEditMessage(source, block.id, start, end);
    if (message) say(message);
  }
  return applied;
}
function moveRangeThroughEdit(range, start, end, value) {
  if (end <= range.start) {
    const delta = value.length - (end - start);
    return {...range, start:range.start+delta, end:range.end+delta};
  }
  return start < range.end ? null : range;
}
function bodyRange(positions) {
  if (!positions) return null;
  const a = textPoint(positions.startContainer, positions.startOffset);
  const b = textPoint(positions.endContainer, positions.endOffset);
  if (!a || !b) return null;
  return {kind:'text', blockId:a.blockId, start:a.offset, end:b.offset, ...(a.blockId === b.blockId ? {} : {endBlockId:b.blockId})};
}
function selectedBodyRange() {
  const selection = getSelection();
  return selection?.rangeCount ? bodyRange(selection.getRangeAt(0)) : null;
}
function textRanges(selection, includeEdges = false) {
  if (selection?.kind !== 'text') return [];
  const left = index.paragraphs.get(selection.blockId);
  const right = index.paragraphs.get(selection.endBlockId ?? selection.blockId);
  if (!left || !right) return [];
  const ranges = [];
  for (let at = left.blockIndex; at <= right.blockIndex; at++) {
    const block = model.blocks[at];
    if (block.kind !== 'paragraph') continue;
    const start = at === left.blockIndex ? Math.min(selection.start, block.text.length) : 0;
    const end = at === right.blockIndex ? Math.min(selection.end, block.text.length) : block.text.length;
    if (!includeEdges && left !== right && start === end && block.text.length) continue;
    ranges.push({block, at, start, end});
  }
  return ranges;
}
function moveBodyCaret(blockId, offset, focus) {
  const caret = {blockId, anchor:offset, head:offset};
  session.selection = {kind:'text', blockId, start:offset, end:offset};
  session.focus = session.selectionFocus = caret;
  if (focus) setPage(index.pageAt(blockId, offset).id);
  repaint(focus ? caret : focusState());
  if (focus) revealText({blockId, start:offset});
}
function editBody(selection, lines, breaker = null, {typed = false, focus = true, page = index.pageById.get(view.page)} = {}) {
  const left = index.paragraphs.get(selection?.blockId);
  const right = index.paragraphs.get(selection?.endBlockId ?? selection?.blockId);
  let blockId = left?.p.id, cursor = selection?.start ?? 0, hit = activeMatch();
  let typing = session.typing;
  const continuous = typed && !selection.endBlockId && selection.start === selection.end && lines.length === 1;
  const last = session.typingGroup;
  const group = continuous && (last?.blockId === blockId && last.offset === cursor && Date.now() - last.time < 1000
    ? last.group : {});
  if (!commit(source => {
    let block = left && source.blocks[left.blockIndex], changed = false;
    const replace = (part, start, end, value, options) => {
      if (part.text.slice(start,end) === value) return true;
      if (!mutateText(source, part, start, end, value, options)) return false;
      if (hit?.blockId === part.id) hit = moveRangeThroughEdit(hit, start, end, value);
      changed = true;
      return true;
    };
    if (left && right !== left) {
      const crossed = source.blocks.slice(left.blockIndex + 1, right.blockIndex + 1);
      if (crossed.some(item => item.kind !== 'paragraph')) {
        say('Edit within one section or page-break boundary at a time.');
        return false;
      }
      if (!replace(block, cursor, block.text.length, '')) return false;
      for (const part of crossed) {
        if (!replace(part, 0, part.id === right.p.id ? selection.end : part.text.length, '')) return false;
        if (hit?.blockId === part.id) hit = {...hit, blockId:block.id, start:hit.start + cursor, end:hit.end + cursor};
        PagesDocuments.joinBody(source, block, part);
      }
      changed = true;
    }
    let style = typing?.blockId === blockId && typing?.offset === cursor && selection?.start === selection?.end ? typing.style : undefined;
    const end = left === right ? selection?.end : cursor;
    if (block && !replace(block, cursor, end, lines[0], {style})) return false;
    cursor += lines[0].length;
    for (const value of lines.slice(1)) {
      if (block && !PagesReview.canSplitBody(source, block.id, cursor)) {
        say(PagesReview.blockedEditMessage(source, block.id, cursor, cursor, {split: true}));
        return false;
      }
      const marker = breaker && {id: PagesDocuments.id(), kind:breaker};
      if (breaker === 'section') {
        const owner = left ? index.pageAt(left.p.id, selection.start) : page;
        const {header, footer, numbered} = owner;
        const at = source.sections.findIndex(item => item.id === owner.sectionId);
        source.sections.splice(at + 1, 0, {id: marker.id, header, footer, numbered});
      }
      const next = PagesDocuments.splitBody(source, block, cursor, cursor, marker, page?.id);
      if (block && hit?.blockId === block.id) {
        if (hit.start >= cursor) hit = {...hit,blockId:next,start:hit.start - cursor,end:hit.end - cursor};
        else if (hit.end > cursor) hit = null;
      }
      const nextBlock = source.blocks.find(item => item.id === next);
      if (block && PagesText.name(block) !== PagesText.name(nextBlock)) typing = style = undefined;
      block = nextBlock;
      blockId = block.id;
      if (!replace(block, 0, 0, value, {style})) return false;
      cursor = value.length;
      changed = true;
    }
    return changed;
  }, group)) return false;
  search.target = hit?.blockId ? PagesFindTargets.bodyKey(activeId, hit) : hit?.key ?? null;
  gather();
  session.typing = typing ? {...typing, blockId, offset:cursor} : null;
  session.typingGroup = group && {group, blockId, offset:cursor, time:Date.now()};
  moveBodyCaret(blockId, cursor, focus);
  return true;
}
function nativePatch(block, draft) {
  const before = block.text.slice(draft.start, draft.end), next = draft.element.textContent;
  let from = 0, right = before.length, end = next.length;
  const limit = draft.range?.blockId === block.id ? draft.range.start - draft.start : right;
  const floor = draft.range?.blockId === block.id ? draft.range.end - draft.start : 0;
  while (from < limit && from < right && from < end && before[from] === next[from]) from++;
  while (right > Math.max(from, floor) && end > from && before[right - 1] === next[end - 1]) { right--; end--; }
  return [draft.start + from, draft.start + right, next.slice(from, end)];
}
function finishNativeInput(blockId) {
  const draft = session.drafts.get(blockId);
  if (!draft) return;
  session.drafts.delete(blockId);
  const entry = index.paragraphs.get(blockId);
  if (!entry) return;
  const [start,end,value] = nativePatch(entry.p, draft);
  const focus = focusState();
  if (!editBody({blockId,start,end}, [value], null, {focus: document.activeElement === draft.element})) {
    refreshHighlights();
    restoreFocus(focus);
  }
}
const graphemes = new Intl.Segmenter();
function deleteRange(selection, kind, browserRange) {
  if (selection.endBlockId || selection.start !== selection.end) return selection;
  const block = index.paragraphs.get(selection.blockId);
  const targeted = bodyRange(browserRange);
  if (targeted && (targeted.end !== targeted.start || targeted.endBlockId)) return targeted;
  const at = selection.start, backward = kind.endsWith('Backward');
  if (backward && at > 0) return {...selection, start:graphemes.segment(block.p.text).containing(at - 1).index};
  if (!backward && at < block.p.text.length) {
    const next = graphemes.segment(block.p.text).containing(at);
    return {...selection, end:next.index + next.segment.length};
  }
  const adjacent = model.blocks[block.blockIndex + (backward ? -1 : 1)];
  if (adjacent?.kind !== 'paragraph') return null;
  return backward ? {blockId:adjacent.id, start:adjacent.text.length, endBlockId:block.p.id, end:0} :
    {...selection, endBlockId:adjacent.id, end:0};
}
function connectBodyInput(el, blockId) {
  const saveDraft = range => session.drafts.set(blockId, {element:el, range, start:Number(el.dataset.start), end:Number(el.dataset.end)});
  el.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.altKey || event.metaKey || event.ctrlKey ||
        session.drafts.has(blockId)) return;
    const selection = selectedBodyRange();
    if (!selection) return;
    event.preventDefault();
    editBody(selection, event.shiftKey ? ['\n'] : ['','']);
  });
  el.addEventListener('compositionstart', () => saveDraft(selectedBodyRange()));
  el.addEventListener('compositionend', () => {
    const owner = activeId;
    setTimeout(() => { if (owner === activeId) finishNativeInput(blockId); }, 0);
  });
  el.addEventListener('beforeinput', event => {
    if (event.isComposing || session.drafts.has(blockId)) return;
    const kind = event.inputType, selection = selectedBodyRange();
    const browserRange = event.getTargetRanges?.()[0];
    if (!selection || !event.cancelable) { saveDraft(selection); return; }
    if (kind === 'historyUndo' || kind === 'historyRedo') {
      event.preventDefault();
      moveHistory(kind === 'historyUndo' ? 'undo' : 'redo');
      return;
    }
    if (kind === 'insertParagraph' || kind === 'insertLineBreak') {
      event.preventDefault();
      editBody(selection, kind === 'insertParagraph' ? ['',''] : ['\n']);
      return;
    }
    if (kind.startsWith('delete')) {
      event.preventDefault();
      const range = deleteRange(selection, kind, browserRange);
      if (range) editBody(range, ['']);
      return;
    }
    if (kind.startsWith('insert')) {
      const text = event.dataTransfer?.getData('text/plain') ?? event.data;
      if (text == null) { saveDraft(bodyRange(browserRange) ?? selection); return; }
      event.preventDefault();
      const range = kind === 'insertReplacementText' ? bodyRange(browserRange) ?? selection : selection;
      editBody(range, text.replace(/\r\n?/g,'\n').split('\n'), null, {typed:kind === 'insertText'});
    } else event.preventDefault();
  });
  el.addEventListener('input', event => {
    if (!session.drafts.has(blockId)) saveDraft(null);
    if (!event.isComposing) finishNativeInput(blockId);
  });
  el.addEventListener('paste', event => {
    if (!event.clipboardData) return;
    event.preventDefault();
    const selection = selectedBodyRange();
    const text = event.clipboardData.getData('text/plain');
    if (selection && text) editBody(selection, text.replace(/\r\n?/g,'\n').split('\n'));
  });
  for (const action of ['copy','cut']) el.addEventListener(action, event => {
    const selection = selectedBodyRange();
    if (!event.clipboardData || !selection || !selection.endBlockId && selection.start === selection.end) return;
    const value = textRanges(selection, true).map(({block,start,end}) => block.text.slice(start,end)).join('\n');
    event.preventDefault();
    event.clipboardData.setData('text/plain', value);
    if (action === 'cut') editBody(selection, ['']);
  });
  el.addEventListener('blur', () => {
    if (switching || painting) return;
    session.typingGroup = null;
    if (session.drafts.has(blockId)) {
      const owner = activeId;
      queueMicrotask(() => { if (owner === activeId) finishNativeInput(blockId); });
    }
  });
}
function moveHistory(command, focus = focusState()) {
  flushText();
  const order = index.paragraphs.get(focus?.blockId)?.order;
  const previousPage = index.pageById.get(view.page);
  const step = documents[command](activeId);
  if (!step) return false;
  bind(activeId);
  documents.autosave(activeId);
  const context = step.context;
  if (context && context.query === search.query && context.whole === search.whole && context.matchCase === search.matchCase) {
    search.target = command === 'undo' ? context.before : context.after;
    if (previousPage && !index.pageById.has(previousPage.id)) {
      const first = previousPage.fragments[0];
      const page = (first && index.pageAt(first.p.id, first.start)) ??
        index.pages[Math.min(previousPage.number, index.pages.length) - 1];
      view.page = page?.id;
    }
  }
  gather();
  session.typing = session.typingGroup = null;
  if (focus?.blockId && !index.paragraphs.has(focus.blockId)) {
    const fallback = [...index.paragraphs.values()][Math.max(0, order - 1)]?.p;
    if (fallback) focus = {blockId:fallback.id, anchor:fallback.text.length, head:fallback.text.length};
  }
  if (session.selection?.kind === 'text' && !index.paragraphs.has(session.selection.blockId)) session.selection = null;
  repaint(focus);
  captureSelection();
  if (search.open && activeMatch()?.pageId === view.page &&
      (view.revealTarget === 'find' || $(focus?.id)?.closest('#find'))) showMatch();
  say(command === 'undo' ? 'Change undone.' : 'Change redone.');
  return true;
}
function captureSelection() {
  if (switching || painting || !activeId || !document.activeElement?.matches('[data-paragraph]')) return;
  const range = selectedBodyRange();
  if (!range || session.drafts.has(range.blockId)) return;
  session.focus = session.selectionFocus = bodyFocus();
  const prior = session.selection;
  if (prior?.blockId === range.blockId && prior.start === range.start && prior.end === range.end && prior.endBlockId === range.endBlockId) return;
  session.selection = range;
  session.typing = session.typingGroup = null;
  syncCommentCommand();
  if (view.inspector === 'format' || view.documentTab === 'bookmarks') renderInspector();
}
function syncCommentCommand() {
  const item = session.selection;
  $('new-comment').disabled = item?.kind !== 'text' || !!item.endBlockId || item.start >= item.end ||
    item.end > (index.paragraphs.get(item.blockId)?.p.text.length ?? 0) || session.drafts.has(item.blockId);
}
function openThread(thread, focus = false) {
  if (!thread) return;
  const {page, note} = thread;
  if (session.threadReturn?.thread === note.id && page) { navigate(page.id); return; }
  if (view.thread !== note.id) rememberThread();
  openReviewPane();
  view.thread = note.id;
  view.revealTarget = 'thread';
  if (page) setPage(page.id);
  renderComments();
  revealThread(thread);
  if (focus) $('thread-heading')?.focus({preventScroll:true});
}
function beginNote() {
  if ($('new-comment').disabled) return;
  if (!session.newAnchor) {
    const {blockId, start, end} = session.selection;
    const text = index.paragraphs.get(blockId).p.text;
    session.newAnchor = {anchor: {blockId, start, end}, quote: text.slice(start,end)};
  }
  openReviewPane();
  view.thread = null;
  renderComments();
  if (!restoreFocus(session.replies.get(null)?.focus)) $('reply-draft').focus();
}
function syncPaneVisibility() {
  const inspectorVisible = !!view.inspector && (!compact.matches || session.compactPane === 'inspector' || !view.commentOpen);
  $('inspector').hidden = !inspectorVisible;
  $('comments').hidden = !view.commentOpen || (compact.matches && inspectorVisible);
  for (const id of ['format','document']) pressed($(id),inspectorVisible && view.inspector === id);
  const visible = !$('comments').hidden;
  $('review-toggle').setAttribute('aria-expanded',String(visible));
  const command = visible ? 'Hide Comments & Changes' : 'Show Comments & Changes';
  $('review-toggle').setAttribute('aria-label',command);
  $('review-toggle').title = command;
  $('comments-toggle').textContent = command;
}
let rememberReplySelection;
function renderComments() {
  rememberReplySelection?.();
  rememberReplySelection = null;
  syncPaneVisibility();
  const count = index.threads.size;
  $('review-count').textContent = `${count} ${count === 1 ? 'Comment' : 'Comments'}`;
  for (const id of ['previous-note','next-note']) $(id).disabled = !count;
  $('comment-list').replaceChildren(...Array.from(index.threads.values(),thread => {
    const {note, page} = thread;
    const row = button('',()=>openThread(thread,true),'comment-row');
    row.id = `thread-row-${note.id}`;
    row.append(node('strong','',note.author),node('small','',`${page ? `Page ${page.number}` : 'No page'} · ${note.quote}`));
    current(row,note.id === view.thread);
    return row;
  }));
  const note = threadNote();
  const panel = $('thread');
  panel.replaceChildren();
  const newAnchor = view.thread === null && session.newAnchor;
  if (!note && !newAnchor) panel.textContent = count ? 'Select a comment to read the conversation.' : 'No comments.';
  else {
    const heading = node('strong','',note ? `${note.author} · ${note.date}` : 'New Comment');
    heading.id = 'thread-heading'; heading.tabIndex = -1;
    panel.append(node('blockquote','',(note ?? newAnchor).quote), heading);
    if (note) {
      const copy = node('p','',note.text);
      copy.dataset.findComment = note.id;
      panel.append(copy);
      for (const reply of note.replies) {
        const text = node('p','',reply.text);
        text.dataset.findReply = reply.id;
        panel.append(node('strong','',reply.author),text);
        if (reply.author !== replyAuthor || session.replies.has(note.id)) continue;
        const commands = node('div','thread-actions');
        commands.append(button('Edit Reply',()=>{
          session.replies.set(note.id,{text: reply.text, replyId: reply.id});
          renderComments();
          $('reply-draft').focus();
        }),button('Delete Reply',()=>{
          commit(document => {
            const thread = document.threads.find(item => item.id === note.id);
            thread.replies = thread.replies.filter(item => item.id !== reply.id);
          });
          gather();
          renderComments();
          $('thread-heading').focus();
          say('Reply deleted.');
        }));
        panel.append(commands);
      }
    }
    const key = note?.id ?? null;
    if (!note || session.replies.has(key)) renderReply(panel,key,note,newAnchor);
    else {
      const actions = node('div','thread-actions');
      actions.append(button('Reply',()=>{
        session.replies.set(key,{text: ''});
        renderComments();
        $('reply-draft').focus();
      }),button('Delete Conversation',()=>deleteConversation(key)));
      panel.append(actions);
    }
  }
  for (const marker of $('pages').querySelectorAll('.note-marker')) pressed(marker,marker.id === `note-${view.thread}`);
  if (painting) paintFindCopy();
  else updateFind();
}
function renderReply(panel,key,note,newAnchor) {
  const draft = session.replies.get(key) ?? {text: ''};
  session.replies.set(key,draft);
  const input = node('textarea','');
  input.id = 'reply-draft';
  input.placeholder = note ? 'Reply…' : 'Write a comment…';
  input.setAttribute('aria-label',note ? 'Reply draft' : 'Comment draft');
  input.value = draft.text;
  if (draft.focus) input.setSelectionRange(draft.focus.start, draft.focus.end, draft.focus.direction);
  input.onblur = rememberReplySelection = () => { draft.focus = fieldFocus(input); };
  const block = newAnchor && index.paragraphs.get(newAnchor.anchor.blockId)?.p;
  const anchorExists = !newAnchor || block?.text.slice(newAnchor.anchor.start,newAnchor.anchor.end) === newAnchor.quote;
  const replyExists = !draft.replyId || note?.replies.some(reply => reply.id === draft.replyId);
  const done = button('Done',()=>{
    const value = draft.text.trim();
    if (note) {
      commit(document => {
        const thread = document.threads.find(item => item.id === note.id);
        if (draft.replyId) {
          const reply = thread.replies.find(item => item.id === draft.replyId);
          if (reply.text === value) return false;
          reply.text = value;
        } else thread.replies.push({id: PagesDocuments.id(),author: replyAuthor,text: value});
      });
    } else {
      const id = PagesDocuments.id();
      commit(document => document.threads.push({id,...structuredClone(newAnchor),author: replyAuthor,date:'Just now',text:value,replies:[]}));
      view.thread = id;
      session.newAnchor = null;
    }
    session.replies.delete(key);
    gather();
    repaint();
    $('thread-heading')?.focus();
    say(draft.replyId ? 'Reply edited.' : note ? 'Reply added.' : 'Comment added.');
  },'accent');
  function enableDone() { done.disabled = !draft.text.trim() || !anchorExists || !replyExists; }
  enableDone();
  input.oninput = () => { draft.text = input.value; enableDone(); };
  const actions = node('div','thread-actions');
  actions.append(button('Cancel',()=>{
    session.replies.delete(key);
    if (!note) session.newAnchor = null;
    renderComments();
    ($('thread-heading') ?? $('review-toggle')).focus();
  }),done);
  if (!anchorExists || !replyExists) panel.append(node('p','','The draft target has changed. Undo the change or cancel this draft.'));
  panel.append(input,actions);
}
function deleteConversation(id) {
  commit(document => { document.threads = document.threads.filter(note => note.id !== id); });
  gather();
  repaint();
  $('edit').focus();
  say('Conversation deleted. Undo restores the thread.');
}
function stepThread(delta) {
  const threads = [...index.threads.values()];
  if (!threads.length) return;
  const at = threads.findIndex(({note}) => note.id === view.thread);
  openThread(threads[at < 0 ? (delta > 0 ? 0 : threads.length - 1) : (at + delta + threads.length) % threads.length]);
}
function openReviewPane() {
  session.compactPane = 'comments';
  view.commentOpen = true;
}
function revealChange(anchor, id) {
  const page = index.pageAt(anchor.blockId, anchor.start);
  if (!page) return;
  view.revealTarget = 'change';
  setPage(page.id);
  const fragment = fragmentElement(anchor.blockId, anchor.start);
  const marker = fragment?.querySelector(`[data-review-change="${CSS.escape(id)}"]`);
  if (marker) reveal(marker, 'target');
  else revealText(anchor);
}
function toggleComments(on) {
  closeMenus();
  if (on) openReviewPane();
  else view.commentOpen = false;
  renderComments();
  if (!on) $('review-toggle').focus();
  revealLayoutTarget();
}
const clearCharacters = Object.fromEntries(PagesText.characters.map(key=>[key,undefined]));
function changeCharacter(key, value) {
  if (document.activeElement?.matches('[data-paragraph]')) captureSelection();
  const ranges = textRanges(session.selection);
  if (!ranges.length) return;
  const {blockId, start, end, endBlockId} = session.selection;
  const focus = session.selectionFocus ?? {blockId, anchor:start, headBlockId:endBlockId, head:end};
  const selected = ranges.filter(({start,end})=>start < end);
  session.typingGroup = null;
  if (selected.length) {
    if (PagesText.values(model, selected).uniform[key] === value) return;
    return transact(source => {
      for (const {at,start,end} of selected) PagesText.format(source.blocks[at],start,end,{[key]:value});
    }, focus);
  }
  const {block, start:offset} = ranges[0];
  session.typing = {blockId:block.id, offset, style:{...session.typing?.style,[key]:value}};
  renderInspector();
  restoreFocus(focus);
}
function inspectText(target, ranges) {
  const first = ranges[0].block;
  const firstName = PagesText.name(first);
  const styleName = ranges.every(({block})=>PagesText.name(block) === firstName) ? firstName : null;
  const uniformOverride = PagesText.uniformOverride(first);
  const promote = {...first.style, ...uniformOverride};
  const caretOverride = ranges.length === 1 && ranges[0].start === ranges[0].end && Object.keys(uniformOverride).length;
  const hasCharacter = ranges.some(({block,start,end})=>PagesText.runsBetween(block,start,end).length);
  const canRevert = hasCharacter || caretOverride || ranges.some(({block})=>Object.keys(block.style ?? {}).length);
  const {uniform,value} = PagesText.values(model,ranges,session.typing?.style);
  function editSelection(charactersOnly = false) {
    return transact(source => {
      let changed = false;
      for (const {at,start,end} of ranges) {
        const block = source.blocks[at];
        if (!charactersOnly && block.style) { delete block.style; changed = true; }
        if (PagesText.runsBetween(block,start,end).length) {
          PagesText.format(block,start,end,clearCharacters);
          changed = true;
        }
        if (!charactersOnly && caretOverride) {
          PagesText.stripRuns(block,null,Object.keys(uniformOverride));
          changed = true;
        }
      }
      return changed;
    });
  }
  PagesText.inspect(target, {tab:view.textTab, styleName, uniform, value, change:changeCharacter,
    canUpdate: ranges.length === 1 && Object.keys(promote).some(key=>PagesText.named(model,styleName)[key] !== promote[key]),
    canRevert, canClear:hasCharacter || !!session.typing, typing:!!session.typing,
    setTab(key) { view.textTab = key; renderInspector(); $(`text-tab-${key}`).focus(); },
    patchParagraph(key, value) {
      transact(source => {
        let changed = false;
        for (const {at} of ranges) {
          const block = source.blocks[at];
          if (PagesText.paragraph(source,block)[key] === value) continue;
          block.style = {...block.style};
          if (PagesText.named(source,PagesText.name(block))[key] === value) delete block.style[key];
          else block.style[key] = value;
          if (!Object.keys(block.style).length) delete block.style;
          changed = true;
        }
        return changed;
      });
    },
    setStyle(name) {
      session.typing = null;
      transact(source => {
        let changed = false;
        for (const {at} of ranges) {
          const block = source.blocks[at];
          if (PagesText.name(block) === name && !block.style) continue;
          block.paragraphStyle = name;
          delete block.headingLevel;
          delete block.style;
          changed = true;
        }
        return changed;
      });
    },
    update() {
      if (transact(source => {
        source.paragraphStyles ??= {};
        source.paragraphStyles[styleName] = {...source.paragraphStyles[styleName], ...promote};
        const block = source.blocks[ranges[0].at];
        delete block.style;
        PagesText.stripRuns(block,PagesText.named(source,styleName),Object.keys(promote));
      })) $('paragraph-style').focus({preventScroll:true});
    },
    revert() { if (editSelection()) $('paragraph-style').focus({preventScroll:true}); },
    clearCharacters() {
      const previous = session.typing;
      session.typing = null;
      if (!editSelection(true) && previous) renderInspector();
      if (previous || hasCharacter) $('text-case').focus({preventScroll:true});
    }
  });
}
function inspectorContext() {
  const page = index.pageById.get(view.page);
  if (!page) return '';
  const position = model.sections.findIndex(section => section.id === page.sectionId);
  return `Page ${page.number}${position < 0 ? '' : ` · Section ${position + 1}`}`;
}
function jumpToAnchor(anchor) {
  const page = index.pageAt(anchor.blockId, anchor.start);
  if (!page || !select({kind:'text', ...anchor})) return false;
  setPage(page.id);
  restoreFocus({blockId:anchor.blockId, anchor:anchor.start, head:anchor.end});
  reveal(fragmentElement(anchor.blockId, anchor.start),'target');
  return true;
}
function renderInspector() {
  const target = $('inspector');
  syncPaneVisibility();
  const p = session.selection?.kind === 'text' && index.paragraphs.get(session.selection.blockId)?.p;
  const item = session.selection?.kind === 'object' && index.objects.get(session.selection.objectId);
  const layout = model.kind === 'page-layout';
  const page = index.pageById.get(view.page) ?? index.pages[0];
  target.dataset.section = page.sectionId ?? '';
  const title = node('header','pane-title');
  const context = node('small','',inspectorContext());
  context.id = 'inspector-context';
  title.append(node('strong','',view.inspector === 'document' ? 'Document' : item ? 'Object' : p ? 'Text' : layout ? 'Page' : 'Section'), context);
  target.replaceChildren(title);
  if (view.inspector === 'format' && item) {
    PagesObjects.inspect(target, item);
    return;
  }
  if (view.inspector === 'document') {
    PagesLayout.inspect(target, {model, page, selection: session.selection, tab: view.documentTab, transact, requestConversion,
      setTab(key) { view.documentTab = key; renderInspector(); $(`inspect-${key}`).focus(); }, jumpToAnchor});
    return;
  }
  if (p) {
    const ranges = textRanges(session.selection);
    if (ranges.length) inspectText(target, ranges);
    return;
  }
  const group = node('fieldset','');
  target.append(group);
  if (layout) group.append(node('legend','','Page Layout'),node('p','','Select an object to format it, or add an object to this page.'));
  else group.append(node('legend','','Section'),button('Section Settings', () => {
    view.inspector = 'document';
    view.documentTab = 'section';
    renderInspector();
    $('inspect-section').focus();
  }));
}
function requestConversion() {
  if (!activeId) return;
  closeMenus();
  const toLayout = model.kind === 'word-processing';
  const dialog = $('page-layout-confirm');
  const owner = activeId;
  const source = document.activeElement;
  const returnFocus = source?.id || (view.inspector === 'document' ? 'document-body' : 'file-button');
  const title = toLayout ? 'Convert to Page Layout' : 'Convert to Word Processing';
  $('conversion-title').textContent = `${title}?`;
  $('conversion-details').textContent = toLayout
    ? 'Body text, its comments and bookmarks, and objects that move with text will be removed. Objects placed on a page will stay. You can undo this change.'
    : 'A flowing body will be added. Objects already placed on pages will keep their positions.';
  $('convert-document').textContent = title;
  if ($('document-body')) $('document-body').checked = toLayout;
  $('conversion-form').onsubmit = event => {
    event.preventDefault();
    if (activeId !== owner) { dialog.close(); return; }
    flushText();
    documents.convertBody(owner);
    bind(owner);
    documents.autosave(owner);
    session.selection = null;
    view.documentTab = 'document';
    view.thread = null;
    gather();
    repaint();
    dialog.close();
  };
  dialog.addEventListener('close', () => {
    if (activeId === owner) ($(returnFocus) ?? $('canvas')).focus({preventScroll:true});
  }, {once:true});
  showLibraryDialog(dialog);
  $('cancel-conversion').focus();
}
function output({from = 1, to = index.pages.length, comments = false} = {}) {
  const pages = Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to <= index.pages.length && to >= from ? index.pages.slice(from - 1,to) : [];
  return {document: model, pageCount: index.pages.length, pages: pages.map(page => ({
    page, comments: comments ? index.commentsByPage.get(page.id) ?? [] : []
  }))};
}

function renderTabs() {
  const tabs = $('document-tabs');
  const open = Array.from(openTabs, id => documents.get(id));
  tabs.hidden = open.length < 2;
  tabs.replaceChildren(...open.map(document => {
    const tab = button(document.title,()=>activate(document.id),'document-tab');
    const selected = document.id === activeId;
    tab.id = `document-tab-${document.id}`;
    tab.dataset.document = document.id;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-selected',String(selected));
    tab.setAttribute('aria-controls','workbench');
    tab.tabIndex = selected ? 0 : -1;
    return tab;
  }));
  const workbench = $('workbench');
  workbench.setAttribute('role',open.length > 1 ? 'tabpanel' : 'main');
  if (open.length > 1) workbench.setAttribute('aria-labelledby',`document-tab-${activeId}`);
  else workbench.removeAttribute('aria-labelledby');
  workbench.setAttribute('aria-label',model.title);
}
function repaint(focus = focusState(), scroll = readScroll()) {
  painting = true;
  try {
    $('document-name').textContent = model.title;
    $('document-title').title = model.title;
    document.title = `${model.title} — Margin Notes`;
    $('query').value = search.query;
    $('replace-with').value = search.replacement;
    applyZoom();
    updateFind({paint:false});
    renderTabs();
    renderPages();
    renderComments();
    renderInspector();
    renderViewOptions();
    syncEditMenu();
    syncCommentCommand();
    reviewUI?.render();
    restoreScroll(scroll);
    if (focus && !restoreFocus(focus)) {
      (search.open ? $('query') : $('canvas')).focus({preventScroll:true});
    }
  } finally { painting = false; }
}
function activate(documentId,{focusTab = false, remember = true} = {}) {
  if (!documents.get(documentId)) return false;
  openTabs.add(documentId);
  if (remember) documents.markOpened(documentId);
  if (documentId !== activeId) {
    if (activeId) {
      flushText();
      rememberEditingFocus();
      session.scroll = readScroll();
      const returning = session.findScrollReturn;
      if (returning) {
        session.scroll.left = returning.left;
        if (returning.nav === activeNav().id) session.scroll.navLeft = returning.navLeft;
      }
    }
    switching = true;
    try {
      document.activeElement?.blur();
      setToolbarExpanded(false);
      closeMenus();
      bind(documentId);
      $('toolbar').hidden = $('workbench').hidden = false;
      repaint(focusTab ? null : session.focus,session.scroll);
      revealLayoutTarget();
    } finally { switching = false; }
  }
  if (focusTab) $(`document-tab-${documentId}`)?.focus();
  else if (!document.activeElement?.closest('#workbench')) restoreFocus(session.focus);
  return true;
}
function rememberEditingFocus(el = document.activeElement) {
  if (activeId && el?.closest('#workbench')) session.focus = focusState(el) ?? session.focus;
}
function closeDocument() {
  if (!activeId) return false;
  flushText();
  rememberEditingFocus();
  session.scroll = readScroll();
  switching = true;
  try { document.activeElement?.blur(); } finally { switching = false; }
  openTabs.delete(activeId);
  activeId = undefined;
  const next = documents.recent().find(item => openTabs.has(item.id))?.id ?? openTabs.values().next().value;
  if (next) return activate(next);
  $('toolbar').hidden = $('workbench').hidden = true;
  $('document-tabs').hidden = true;
  syncEditMenu();
  reviewUI?.render();
  document.title = 'Margin Notes';
  return true;
}
function showLibraryDialog(dialog) {
  closeMenus();
  rememberEditingFocus();
  switching = true;
  try { dialog.showModal(); } finally { switching = false; }
}
function focusEditor({start = false} = {}) {
  if (!activeId) return $('file-button').focus();
  if (start) {
    const first = index.pages[0]?.paragraphs[0];
    if (first && restoreFocus({blockId:first.id, anchor:0, head:0})) return;
  }
  if (!restoreFocus(session.focus)) $('canvas').focus({preventScroll:true});
}
function flushText() {
  if (activeId) for (const blockId of session.drafts.keys()) finishNativeInput(blockId);
}
function saveDocument(id = activeId) {
  if (id === activeId && activeId) flushText();
  const saved = documents.save(id);
  if (saved && id === activeId) bind(activeId);
  return saved;
}
function restoreVersion(versionId) {
  flushText();
  if (!documents.restoreVersion(activeId, versionId)) return false;
  bind(activeId);
  documents.autosave(activeId);
  gather();
  repaint();
  return true;
}
function transact(mutate, focus) {
  flushText();
  const target = session.selection?.kind === 'text' && session.selection;
  const page = target && index.pageAt(target.blockId,target.start)?.id;
  if (!commit(mutate)) return false;
  gather();
  const cursor = focus?.blockId && {blockId:focus.headBlockId ?? focus.blockId, start:focus.head};
  const cursorPage = cursor && index.pageAt(cursor.blockId, cursor.start);
  if (cursorPage) setPage(cursorPage.id);
  else if (search.open && activeMatch()) setPage(activeMatch().pageId);
  else if (target) {
    const current = index.pageAt(target.blockId,target.start)?.id;
    if (current && current !== page) setPage(current);
  }
  repaint(focus);
  if (cursorPage) revealText(cursor);
  else if (search.open && activeMatch()) showMatch();
  else if (target && page !== view.page) reveal(fragmentElement(target.blockId,target.start),'target');
  return true;
}
function views(documentId = activeId) {
  const projection = documents.index(documentId);
  if (!projection) return undefined;
  return {
    pages: projection.pages, contents: projection.contents, words: projection.words, geometry: projection.geometry,
    page: id => projection.pageById.get(id), pageAt: projection.pageAt, paragraph: id => projection.paragraphs.get(id),
    object: id => projection.objects.get(id), thread: id => projection.threads.get(id)
  };
}
function setView(mode) {
  if (!['thumbnails','contents','document'].includes(mode)) return false;
  view.nav = mode;
  renderNavigator();
  revealLayoutTarget();
  return true;
}
function select(target) {
  if (target && target.kind !== 'text' && target.kind !== 'object') return false;
  const item = target?.kind === 'text' ? index.paragraphs.get(target.blockId) : target && index.objects.get(target.objectId);
  if (target && !item?.page) return false;
  if (target?.kind === 'text' && (!Number.isInteger(target.start) || !Number.isInteger(target.end) ||
    target.start < 0 || target.end < target.start || target.end > item.p.text.length)) return false;
  session.selection = target && {...target};
  session.selectionFocus = null;
  session.typing = session.typingGroup = null;
  if (target?.kind === 'object') setPage(item.page.id);
  for (const box of $('pages').querySelectorAll('.paper-object.selected')) box.classList.remove('selected');
  if (target?.kind === 'object') {
    $('pages').querySelector(`[data-object="${CSS.escape(target.objectId)}"]`)?.classList.add('selected');
  }
  renderInspector();
  syncCommentCommand();
  return true;
}

let menuReturn;
function registerEditCommand(id, command) {
  editCommands.set(id,command);
  const item = button('', () => {
    const focus = menuReturn ?? {id:'edit'};
    closeMenus();
    $('edit').focus({preventScroll:true});
    command.run({source:model,focus});
  });
  item.id = id;
  item.setAttribute('role','menuitem');
  item.append(label(''));
  if (command.shortcut) item.append(node('kbd','',command.shortcut));
  if (command.separator) item.classList.add('edit-group-start');
  $('edit-menu').append(item);
  syncEditMenu();
  return item;
}

window.PagesWorkspace = Object.freeze({
  active: () => activeId ? model : undefined,
  list: documents.list,
  create: documents.create,
  activate, save: saveDocument, views, setView, select,
  recent: documents.recent, isSaved: documents.isSaved, close: closeDocument,
  copyContent: documents.copyContent, restoreVersion, flushText, showLibraryDialog, focusEditor,
  currentPage: () => index.pageById.get(view.page),
  addPage,
  mountReview() {
    reviewUI = PagesReview.mount({
      strip: $('review-toggle').parentElement, pane: $('comment-list'), pages: $('pages'), sharePlacement: $('share-placement'),
      workspace: window.PagesWorkspace, revealChange, refreshMarkup: refreshHighlights,
      openReview() { openReviewPane(); syncPaneVisibility(); },
      duplicate: window.PagesLibrary.duplicate, openExport: window.PagesOutput.openExport, announce: say
    });
    refreshHighlights();
  },
  registerEditCommand,
  replaceText: mutateText,
  renderPaper,
  previewPages(source, {firstOnly = false} = {}) {
    const projection = documents.get(source.id) === source ? documents.index(source.id) : PagesDocuments.index(source);
    const pages = firstOnly ? projection.pages.slice(0, 1) : projection.pages;
    return pages.map(page => renderPaper(source, page, 'proof'));
  },
  workingDocument() {
    if (!session.drafts.size) return model;
    const {versions, ...current} = model;
    const draft = {...structuredClone(current), versions};
    for (const [blockId, pending] of session.drafts) {
      const {p, blockIndex} = index.paragraphs.get(blockId);
      mutateText(draft,draft.blocks[blockIndex],...nativePatch(p,pending),{projection:true});
    }
    return draft;
  },
  selection: () => session.selection && {...session.selection},
  showPage(id) { if (!index.pageById.has(id)) return false; navigate(id,true); return true; },
  transact, undo: () => moveHistory('undo'), redo: () => moveHistory('redo'), output
});
const menus=[['view','view-menu'],['gear','find-options'],['edit','edit-menu'],['insert','insert-menu']];
function popup(id,menu,on) { $(menu).hidden=!on;$(id).setAttribute('aria-expanded',String(on)); }
function closeMenus(){for (const [id,menu] of menus) popup(id,menu,false); $('page-context').hidden = true;}
for (const [id,menu] of menus) {
  $(id).addEventListener('pointerdown', () => {
    menuReturn = focusState() ?? session?.focus;
  });
  $(id).addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') menuReturn = session?.focus;
    if (event.key === 'ArrowDown') { event.preventDefault(); $(id).click(); }
  });
  $(menu).addEventListener('keydown', event => {
    if (!['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
    const commands = [...$(menu).querySelectorAll('button:not(:disabled):not([hidden])')];
    if (!commands.length) return;
    event.preventDefault();
    const at = commands.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? commands.length - 1 :
      (at + (event.key === 'ArrowDown' ? 1 : -1) + commands.length) % commands.length;
    commands[next].focus();
  });
  $(id).onclick = () => {
    const open = $(menu).hidden;
    closeMenus();
    popup(id,menu,open);
    if (open) $(menu).querySelector('button:not(:disabled):not([hidden])')?.focus();
  };
}
const toolbarMore = $('toolbar-more'), toolbarCommands = $('toolbar-commands');
const toolbarCompact = matchMedia('(max-width: 820px)');
function setToolbarExpanded(open) {
  toolbarMore.setAttribute('aria-expanded', String(open));
  toolbarCommands.hidden = toolbarCompact.matches && !open;
}
setToolbarExpanded(false);
toolbarMore.onclick = () => {
  const open = toolbarCommands.hidden;
  closeMenus();
  setToolbarExpanded(open);
  if (open) $('add-page').focus({preventScroll: true});
};
toolbarCompact.addEventListener('change', () => {
  const returnFocus = toolbarCommands.contains(document.activeElement);
  closeMenus();
  setToolbarExpanded(false);
  if (returnFocus && toolbarCommands.hidden) toolbarMore.focus({preventScroll: true});
});
PagesObjects.attachToolbar($('toolbar'));
$('add-page').onclick = () => addPage();
$('insert-page-break').onclick = () => { closeMenus(); insertBody('page-break'); };
$('insert-section').onclick = () => { closeMenus(); insertBody('section'); };
document.addEventListener('click',e=>{if (!e.target.closest('.menu-anchor')) closeMenus();});
$('open-find').onclick=openFind;
$('close-find').onclick=hideFind;
$('resume-find').onclick=restoreFind;
$('query').oninput = () => { search.query = $('query').value; searchFromStart(); };
$('replace-with').oninput = () => { search.replacement = $('replace-with').value; };
$('query').onkeydown=e=>{if (e.key==='Enter') { e.preventDefault();stepMatch(e.shiftKey?-1:1); }};
$('previous-match').onclick=()=>stepMatch(-1);
$('next-match').onclick=()=>stepMatch(1);
for (const [id,kind] of [['replace','one'], ['replace-find','next'], ['replace-all','all']]) {
  $(id).onclick = () => replace(kind, id);
}
for (const [id,key] of [['whole','whole'],['case','matchCase']]) $(id).onclick = () => {
  search[key] = !search[key];
  searchFromStart();
};
for (const mode of ['find','replace']) $(`${mode}-mode`).onclick = () => {
  search.mode = mode;
  closeMenus();
  updateFind();
  $(mode === 'replace' ? 'replace-with' : 'query').focus();
  showMatch();
};
for (const [id,mode] of [['page-thumbnails','thumbnails'],['document-only','document'],['table-of-contents','contents']]) $(id).onclick = () => {
  if (!activeId) return;
  setView(mode);
  closeMenus();
  $('view').focus();
};
for (const [id,key] of [['view-ruler','ruler'],['view-count','wordCount'],['view-invisibles','invisibles']]) $(id).onclick = () => {
  const focus = menuReturn;
  closeMenus();
  view[key] = !view[key];
  renderViewOptions();
  if (key === 'wordCount') renderWordCount();
  if (key === 'invisibles') refreshHighlights();
  revealLayoutTarget();
  if (!restoreFocus(focus)) $('view').focus({preventScroll:true});
};
$('review-toggle').onclick = $('comments-toggle').onclick = () => toggleComments($('comments').hidden);
$('close-comments').onclick=()=>toggleComments(false);
$('previous-note').onclick=()=>stepThread(-1);
$('next-note').onclick=()=>stepThread(1);
$('new-comment').onclick=beginNote;
$('new-comment').onpointerdown=e=>e.preventDefault();
for (const [id,title,shortcut,flag] of [['undo','Undo','⌘Z','canUndo'],['redo','Redo','⇧⌘Z','canRedo']]) {
  registerEditCommand(id,{label:title,shortcut,enabled:(_source,history)=>history[flag],run:({focus})=>moveHistory(id,focus)});
}
function applyZoom() {
  $('zoom').value = view.zoom;
  $('canvas').classList.toggle('fit-width', view.zoom === 'fit');
  $('canvas').style.setProperty('--zoom', view.zoom === 'fit' ? '1' : view.zoom);
}
$('zoom').onchange = () => {
  view.zoom = $('zoom').value;
  applyZoom();
  revealLayoutTarget();
};
$('inspector').addEventListener('focusout', e => {
  if (!switching && !painting) view.inspectorFocus = focusState(e.target) ?? view.inspectorFocus;
});
$('workspace').addEventListener('mousedown', e => {
  if (e.button === 0 && document.activeElement?.matches('[data-paragraph]') &&
      e.target.closest('#format,#text-bold,#text-italic,#text-underline')) e.preventDefault();
});
for (const id of ['format','document']) $(id).onclick = () => {
  const close = view.inspector === id && !$('inspector').hidden;
  view.inspector = close ? '' : id;
  if (!close) session.compactPane = 'inspector';
  renderInspector();
  if (compact.matches && view.inspector === id && !document.activeElement?.matches('[data-paragraph]')) {
    restoreFocus(view.inspectorFocus);
  }
  revealLayoutTarget();
};
compact.addEventListener('change', () => {
  if (!activeId) return;
  const focus = focusState();
  if (compact.matches) {
    const pane = document.activeElement?.closest('#comments,#inspector');
    if (pane) session.compactPane = pane.id;
  }
  updateFind();
  if (focus?.id && search.open && !$(focus.id)?.getClientRects().length && !restoreFocus(search.focus)) $('query').focus({preventScroll:true});
  revealLayoutTarget();
});
new ResizeObserver(() => {
  if (activeId && !$('workbench').hidden) {
    revealLayoutTarget();
    if (document.activeElement !== $('find-context')) revealFindContext();
  }
}).observe($('canvas'));
$('document-tabs').addEventListener('mousedown',e => { if (e.target.closest('[role=tab]')) e.preventDefault(); });
$('document-tabs').addEventListener('keydown',e => {
  const tabs = [...$('document-tabs').children];
  const at = tabs.indexOf(e.target);
  if (at < 0) return;
  const next = {ArrowLeft:(at + tabs.length - 1) % tabs.length,ArrowRight:(at + 1) % tabs.length,Home:0,End:tabs.length - 1}[e.key];
  if (next == null) return;
  e.preventDefault();
  activate(tabs[next].dataset.document,{focusTab:true});
});
$('workspace').addEventListener('focusout', e => {
  if (!switching && !painting && e.relatedTarget?.closest(`#document-tabs,#toolbar,${libraryTarget}`)) rememberEditingFocus(e.target);
});
document.addEventListener('focusin', event => {
  if (!painting && activeId && event.relatedTarget?.matches('[data-paragraph]') && event.target.closest('#inspector')) refreshHighlights();
});
document.addEventListener('selectionchange',captureSelection);
$('canvas').onscroll=()=>{
  if (!activeId || session.findScrollReturn) return;
  rememberNormalFindScroll();
  if (scrollFrame) return;
  const owner = session;
  scrollFrame=requestAnimationFrame(()=>{
    scrollFrame=0;
    if (session !== owner || owner.findScrollReturn) return;
    const line=$('canvas').getBoundingClientRect().top+Math.min(110,$('canvas').clientHeight*.25);
    const page=[...$('pages').children].find(article=>article.getBoundingClientRect().bottom>line);
    if (page && !(search.open && activeMatch())) setPage(page.dataset.page);
  });
};
document.addEventListener('keydown',e=>{
  if (!activeId || e.defaultPrevented || e.isComposing || e.target.closest('dialog')) return;
  const key=e.key.toLowerCase();
  if (e.key==='Escape') {
    if (!$('page-context').hidden) { closeMenus(); $(`thumb-${view.page}`)?.focus(); return; }
    const open=menus.find(([,menu])=>!$(menu).hidden);
    if (open) {closeMenus();$(open[0]).focus();}
    else if (toolbarCompact.matches && !toolbarCommands.hidden && e.target.closest('#toolbar')) {
      setToolbarExpanded(false);
      toolbarMore.focus({preventScroll: true});
    }
    else if (search.open) hideFind();
    else if (!$('comments').hidden) toggleComments(false);
    return;
  }
  if (!(e.metaKey||e.ctrlKey) || e.altKey || document.querySelector('dialog[open]')) return;
  const field = e.target.closest('input,textarea,select,[contenteditable]');
  const body = field?.matches('[data-paragraph]');
  if (field && !body && !field.closest('#find')) return;
  if (body && session.drafts.has(field.dataset.paragraph)) return;
  if (key==='f' && !e.shiftKey) {e.preventDefault();openFind();}
  if (body && !e.shiftKey && ['b','i','u'].includes(key)) {
    e.preventDefault();
    captureSelection();
    const {uniform} = PagesText.values(model,textRanges(session.selection),session.typing?.style);
    if (!uniform) return;
    if (key === 'b') changeCharacter('weight', +uniform.weight >= 600 ? '400' : '700');
    else if (key === 'i') changeCharacter('italic', !uniform.italic);
    else changeCharacter('underline', !uniform.underline);
  }
  if (key === 'enter' && !e.shiftKey && model.kind === 'word-processing' &&
      (!field || field.matches('[data-paragraph]'))) {
    e.preventDefault();
    insertBody('page-break');
  }
  if (key === 'z' && (!field || body)) {
    e.preventDefault();
    moveHistory(e.shiftKey ? 'redo' : 'undo');
  }
});
activate(documents.list()[0].id, {remember: !documents.recent().length});
$('cancel-conversion').onclick = () => $('page-layout-confirm').close();
document.addEventListener('DOMContentLoaded', () => window.PagesLibrary.registerFileCommand('document', {
  label: 'Convert to Page Layout…', enabled: item => item?.kind === 'word-processing', run: requestConversion
}));
})();
