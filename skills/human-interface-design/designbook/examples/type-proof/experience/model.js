(() => {
  'use strict';

  const clone = value => structuredClone(value);
  const sameRevision = (left, right) => left === right || JSON.stringify(left) === JSON.stringify(right);
  const freeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  };

  function revision(text, fontSize, notes = []) {
    return { text, fontSize, fontFamily:'Georgia', leading:1.12, notes, changes:[], tracking:false };
  }

  function page(id, number, publication, edition, date, section) {
    return { id, number, width:560, height:690, publication, edition, date, section, folio:String(number).padStart(2, '0') };
  }

  function story(id, title, pageId, x, y, width, height, checkedIn) {
    return { id, title, pageId, frame:{ x, y, width, height }, checkedIn };
  }

  const harbourPages = () => [
    { ...page('city-front', 1, 'The Harbor Register', 'City edition', 'Friday, 18 September', 'Waterfront'), artwork:'east-pier' },
    page('city-briefs', 2, 'The Harbor Register', 'City edition', 'Friday, 18 September', 'City briefs'),
  ];
  const dock = () => story('dock-repairs', 'Dock repairs', 'city-front', 302, 220, 226, 138,
    revision('Crews will reopen the east pier after a morning inspection. The harbor office will post the next update at noon.', 17, [
      { id:'dock-note-01', anchor:{ start:22, end:31 }, text:'Confirm the pier name with the harbor office before the noon update.', author:'Mara Bell' },
    ]));
  const fixtures = {
    city() {
      return {
        id:'city-edition', title:'City edition',
        assignment:{ id:'city-desk', title:'City edition', name:'City edition', kind:'assignment', desk:'Metro Desk' },
        pages:harbourPages(),
        stories:[
          story('night-ferry', 'Night ferry', 'city-front', 32, 186, 240, 66, revision('Evening edition', 34)),
          story('harbour-weather', 'Harbour weather', 'city-front', 32, 352, 240, 130,
            revision('A southerly wind eases after dusk. The inner harbor remains calm through the final crossing.', 18)),
          dock(),
          story('market-brief', 'Market brief', 'city-briefs', 32, 186, 286, 154,
            revision('The Saturday market moves to Lantern Square during resurfacing on King Street.', 22)),
        ],
      };
    },
    package() {
      return {
        id:'city-package', title:'City package',
        assignment:{ id:'city-dock-package', title:'City package', name:'City package', kind:'package', desk:'Metro Desk' },
        pages:harbourPages(), stories:[dock()],
      };
    },
    second() {
      return {
        id:'weekend-desk', title:'Weekend desk',
        assignment:{ id:'weekend-assignment', title:'Weekend desk', name:'Weekend desk', kind:'assignment', desk:'Features' },
        pages:[
          page('weekend-front', 1, 'The Harbor Register', 'Weekend desk', 'Saturday, 19 September', 'Weekend'),
          page('weekend-arts', 2, 'The Harbor Register', 'Weekend desk', 'Saturday, 19 September', 'Arts'),
        ],
        stories:[
          story('river-walk', 'River walk', 'weekend-front', 32, 186, 280, 120,
            revision('The long way home', 34, [{ id:'river-note-01', anchor:{ start:4, end:8 }, text:'Check the new walking route against the trail map.', author:'Tess Moreno' }])),
          story('signal-room', 'Signal room', 'weekend-arts', 32, 186, 260, 122,
            revision('The old signal room opens to visitors for the autumn exhibition.', 25)),
        ],
      };
    },
  };

  const editAnchor = (position, start, end, size, rightBias) => {
    if (position < start || (position === start && !rightBias)) return position;
    if (position >= end) return position + size - (end - start);
    return start + (rightBias ? size : 0);
  };

  function editText(draft, { start, end, text }) {
    draft.text = draft.text.slice(0, start) + text + draft.text.slice(end);
    for (const { anchor } of draft.notes) {
      if (anchor.start === anchor.end) {
        anchor.start = anchor.end = editAnchor(anchor.start, start, end, text.length, false);
      } else {
        anchor.start = editAnchor(anchor.start, start, end, text.length, false);
        anchor.end = editAnchor(anchor.end, start, end, text.length, true);
      }
    }
  }

  function createModel({ beforeNavigate, changed }) {
    const opened = [];
    const records = new Map();
    let current = null;
    let textHandler = editText;
    const views = ['galley', 'story', 'layout'];
    const storyIn = (record, id) => record?.doc.stories.find(item => item.id === id) ?? null;
    const setTextHandler = handler => { textHandler = handler; };

    function createRecord(input) {
      const doc = clone(input);
      freeze(doc.pages);
      doc.stories = doc.stories.map(item => {
        const checkedIn = freeze(item.checkedIn ?? item.saved ?? item.working);
        const saved = freeze(item.saved ?? checkedIn);
        const working = freeze(item.working ?? saved);
        let comparedWorking, comparedSaved, dirty;
        return {
          ...item, frame:freeze(item.frame), checkedIn, saved, working,
          checkedOut:item.checkedOut ?? false, lockOwner:item.lockOwner ?? null, stale:item.stale ?? false,
          get dirty() {
            if (comparedWorking !== this.working || comparedSaved !== this.saved) {
              comparedWorking = this.working;
              comparedSaved = this.saved;
              dirty = !sameRevision(comparedWorking, comparedSaved);
            }
            return dirty;
          },
        };
      });
      return { doc, view:'galley', storyId:doc.stories[0]?.id ?? null, contexts:new Map(), past:[], future:[] };
    }

    const contextKey = (view, storyId) => JSON.stringify([view, storyId]);
    function contextFor(docId, view, storyId) {
      const record = records.get(docId);
      if (!record) return null;
      const key = contextKey(view, storyId);
      if (!record.contexts.has(key)) {
        record.contexts.set(key, {
          range:{ start:0, end:0 }, scrollTop:0, scrollLeft:0, focus:null,
          pageId:storyIn(record, storyId)?.pageId ?? record.doc.pages[0]?.id ?? null, zoom:100,
        });
      }
      return record.contexts.get(key);
    }

    function navigate(update) {
      beforeNavigate();
      update();
      changed('navigation');
    }

    function prune(record, storyId) {
      record.past = record.past.filter(entry => entry.storyId !== storyId);
      record.future = record.future.filter(entry => entry.storyId !== storyId);
    }

    function writable(item) {
      return !!item?.checkedOut && !item.lockOwner && !item.stale;
    }

    function replay(source, destination, revisionKey, direction) {
      const index = source.findLastIndex(entry => writable(storyIn(current, entry.storyId)));
      if (index < 0) return false;
      const [entry] = source.splice(index, 1);
      storyIn(current, entry.storyId).working = entry[revisionKey];
      destination.push(entry);
      changed(direction);
      return entry;
    }

    const model = {
      get documents() { return opened; },
      get activeDocument() { return current?.doc ?? null; },
      get activeStory() { return storyIn(current, current?.storyId); },
      get view() { return current?.view ?? null; },
      get context() { return current ? contextFor(current.doc.id, current.view, current.storyId) : null; },
      get undoEntry() { return current?.past.findLast(entry => writable(storyIn(current, entry.storyId))) ?? null; },
      get redoEntry() { return current?.future.findLast(entry => writable(storyIn(current, entry.storyId))) ?? null; },
      contextFor, setTextHandler,
      updateContext(patch) {
        const context = model.context;
        if (context) Object.assign(context, patch);
        return context;
      },
      openDocument(input, { replace = false } = {}) {
        const existing = records.get(input.id);
        if (replace && existing?.doc.stories.some(item => item.checkedOut || item.dirty)) return false;
        if (!replace && existing === current) return existing.doc;
        const record = !replace && existing ? existing : createRecord(input);
        navigate(() => {
          records.set(input.id, record);
          const index = opened.findIndex(doc => doc.id === input.id);
          if (index < 0) opened.push(record.doc);
          else opened[index] = record.doc;
          current = record;
        });
        return record.doc;
      },
      activateDocument(id) {
        if (current?.doc.id === id) return true;
        if (!opened.some(doc => doc.id === id)) return false;
        navigate(() => { current = records.get(id); });
        return true;
      },
      closeDocument(id = current?.doc.id) {
        const index = opened.findIndex(doc => doc.id === id);
        if (index < 0) return false;
        navigate(() => {
          opened.splice(index, 1);
          if (current.doc.id === id) current = records.get(opened[Math.min(index, opened.length - 1)]?.id) ?? null;
        });
        return true;
      },
      selectStory(id) {
        if (!storyIn(current, id)) return false;
        if (current.storyId !== id) navigate(() => {
          const previous = model.context;
          const visited = current.contexts.has(contextKey(current.view, id));
          current.storyId = id;
          if (!visited && current.view === 'layout') {
            const next = model.context;
            next.zoom = previous.zoom;
            if (next.pageId === previous.pageId) {
              next.scrollTop = previous.scrollTop;
              next.scrollLeft = previous.scrollLeft;
            }
          }
        });
        return true;
      },
      setView(view) {
        if (!current || !views.includes(view)) return false;
        if (current.view !== view) navigate(() => { current.view = view; });
        return true;
      },
      transact(storyId, label, update, { render = true } = {}) {
        const item = storyIn(current, storyId);
        if (!writable(item)) return false;
        const before = item.working;
        const next = clone(before);
        update(next, item);
        if (sameRevision(before, next)) return false;
        const after = freeze(next);
        item.working = after;
        current.past.push({ storyId, label, before, after });
        current.future.length = 0;
        changed('edit', render);
        return true;
      },
      replaceText(storyId, start, end, text, { label = 'Edit Text', render = true } = {}) {
        const item = storyIn(current, storyId);
        if (!writable(item) || start < 0 || end < start || end > item.working.text.length || item.working.text.slice(start, end) === text) return false;
        return model.transact(storyId, label, (draft, target) => textHandler(draft, { start, end, text }, target), { render });
      },
      undo() { return current ? replay(current.past, current.future, 'before', 'undo') : false; },
      redo() { return current ? replay(current.future, current.past, 'after', 'redo') : false; },
      checkout(id) {
        const item = storyIn(current, id);
        if (!item || item.checkedOut || item.lockOwner || item.stale) return false;
        item.checkedOut = true;
        changed('checkout');
        return true;
      },
      save(id, docId = current?.doc.id) {
        const item = storyIn(records.get(docId), id);
        if (!writable(item)) return false;
        item.saved = item.working;
        changed('save');
        return true;
      },
      checkIn(id) {
        const item = storyIn(current, id);
        if (!writable(item)) return false;
        item.checkedIn = item.saved = item.working;
        item.checkedOut = false;
        prune(current, id);
        changed('check-in');
        return true;
      },
      revert(id, docId = current?.doc.id) {
        const record = records.get(docId);
        const item = storyIn(record, id);
        if (!writable(item) || !item.dirty) return false;
        item.working = item.saved;
        prune(record, id);
        changed('revert');
        return true;
      },
      updateStory(id, source, { lockOwner } = {}) {
        const item = storyIn(current, id);
        if (!item || item.checkedOut || item.dirty) return false;
        const checkedIn = source === undefined ? item.checkedIn : freeze(clone(source));
        item.working = item.saved = item.checkedIn = checkedIn;
        item.stale = false;
        if (lockOwner !== undefined) item.lockOwner = lockOwner;
        prune(current, id);
        changed('update-story');
        return true;
      },
      updateDesign(docId, { pages, frames } = {}) {
        const record = records.get(docId);
        if (!record || (pages && (pages.length !== record.doc.pages.length ||
          pages.some((page, index) => page.id !== record.doc.pages[index].id))) ||
          (frames && Object.keys(frames).some(id => !storyIn(record, id)))) return false;
        if (pages) record.doc.pages = freeze(clone(pages));
        if (frames) {
          for (const [id, frame] of Object.entries(frames)) storyIn(record, id).frame = freeze(clone(frame));
        }
        changed('update-design');
        return true;
      },
      canEdit(id = current?.storyId) { return writable(storyIn(current, id)); },
      snapshot(docId = current?.doc.id, { storyIds, pageIds } = {}) {
        const doc = records.get(docId)?.doc;
        if (!doc) return null;
        const pages = pageIds ? doc.pages.filter(item => pageIds.includes(item.id)) : doc.pages;
        const stories = doc.stories
          .filter(item => (!storyIds || storyIds.includes(item.id)) && (!pageIds || pageIds.includes(item.pageId)))
          .map(({ id, title, pageId, frame, checkedIn }) => ({ id, title, pageId, frame, checkedIn }));
        return freeze({ id:doc.id, title:doc.title, assignment:clone(doc.assignment), pages, stories });
      },
    };
    return model;
  }

  window.TypeProof = { createModel, editText, fixtures };
})();
