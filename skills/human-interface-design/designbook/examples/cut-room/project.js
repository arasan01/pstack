(() => {
  'use strict';

  const fps = 24;
  const titleRange = Object.freeze([9, 53]);
  const sources = Object.freeze([
    {id: 0, name: 'Viaduct.mov', length: 131, poster: 57, reel: 'A001'},
    {id: 1, name: 'Signal Deck.mov', length: 188, poster: 143, reel: 'A001'},
    {id: 2, name: 'Platform.mov', length: 186, poster: 40, reel: 'A002'},
    {id: 3, name: 'Tunnel.mov', length: 137, poster: 61, reel: 'A002'},
    {id: 4, name: 'River Approach', length: 120, poster: 34, reel: 'B001'},
  ].map(Object.freeze));
  const neutralGrade = () => ({offset: 0, saturation: 1});
  let nextClipId = 0;

  function createClip(sourceId, inFrame, outFrame) {
    return {id: `clip-${++nextClipId}`, sourceId, inFrame, outFrame,
      zoom: 1, fusion: [], grade: neutralGrade(), gain: 0, transitionFrames: 0};
  }

  function makeTimeline(id, name, ranges, frame, showTitle, bedFrames) {
    return {
      id, name, fps, showTitle, titleText: showTitle ? name : '', bedFrames,
      clips: ranges.map(args => createClip(...args)),
      view: {frame, clipId: null, cutKey: null, mode: 'select', side: 'roll', compare: false, inspector: false},
      mix: {A1: {db: 0, mute: false, solo: false}, A2: {db: -10, mute: false, solo: false}},
    };
  }

  function still(id, name, sourceId, frame) {
    return {id, name, sourceId, frame, rating: 0, grade: neutralGrade(), crop: {zoom: 1, x: 0, y: 0}};
  }

  function makeProject(id, name, timelines, pool, sourceId, settings, albums) {
    return {
      id, name, timelines, timelineId: timelines[0].id, pool, sourceId, settings, albums, photoContext: null,
      sourceViews: Object.fromEntries(sources.map(({id, poster}) => [id, {frame: poster, inMark: null, outMark: null}])),
    };
  }

  let projects = Object.freeze([
    makeProject('evening-line', 'Evening Line', [
      makeTimeline('last-service', 'Last Service', [[0, 19, 97], [1, 18, 144], [2, 40, 152], [3, 12, 104]], 203, true, 230),
      makeTimeline('short-promo', 'Short Promo', [[0, 32, 76], [2, 58, 96], [3, 28, 70]], 28, false, 124),
    ], [0, 1, 2, 3], 1, {width: 1920, height: 1080}, [
      {id: 'location-scouts', name: 'Location Scouts', photos: [still('river-viaduct', 'Viaduct at Dusk', 0, 61), still('amber-platform', 'Amber Platform', 2, 70), still('north-portal', 'North Portal', 3, 47)]},
      {id: 'continuity', name: 'Continuity', photos: [still('signal-lamps', 'Signal Lamps', 1, 94), still('last-tram', 'Last Tram', 2, 140)]},
    ]),
    makeProject('harbor-survey', 'Harbor Survey', [
      makeTimeline('harbor-assembly', 'Harbor Assembly', [[3, 16, 66], [0, 28, 98], [2, 42, 102]], 46, false, 120),
    ], [3, 0, 2, 1], 3, {width: 1280, height: 720}, [
      {id: 'survey-stills', name: 'Survey Stills', photos: [still('harbor-portal', 'Harbor Portal', 3, 23), still('west-bank', 'West Bank', 0, 88)]},
    ]),
  ]);

  let project = projects[0];
  let nextProjectId = 0;
  const timelineHistory = new WeakMap();
  const photoHistory = new WeakMap();
  const listeners = new Set();
  const activeTimeline = () => project.timelines.find(timeline => timeline.id === project.timelineId);

  function notify(reason = 'view') {
    for (const listener of listeners) listener(reason);
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function createProject(name) {
    const title = name.trim();
    if (!title || projects.some(item => item.name.toLowerCase() === title.toLowerCase())) return null;
    const created = makeProject(`local-${++nextProjectId}`, title, [
      makeTimeline('timeline-1', 'Timeline 1', [], 0, false, 0),
    ], [], null, {width: 1920, height: 1080}, [{id: 'stills', name: 'Stills', photos: []}]);
    projects = Object.freeze([...projects, created]);
    return created;
  }

  function openProject(id) {
    const next = projects.find(item => item.id === id);
    if (!next) return false;
    if (next !== project) {
      project = next;
      notify('project');
    }
    return true;
  }

  function openTimeline(id) {
    if (!project.timelines.some(timeline => timeline.id === id)) return false;
    if (project.timelineId !== id) {
      project.timelineId = id;
      notify('timeline');
    }
    return true;
  }

  function setResolution(width, height) {
    project.settings = {width, height};
    notify('settings');
  }

  function starts(timeline) {
    const offsets = [0];
    let frame = 0;
    for (const clip of timeline.clips) {
      frame += clip.outFrame - clip.inFrame;
      offsets.push(frame);
    }
    return offsets;
  }

  function length(timeline) {
    let pictureEnd = 0;
    for (const clip of timeline.clips) pictureEnd += clip.outFrame - clip.inFrame;
    return Math.max(pictureEnd, timeline.bedFrames, timeline.showTitle ? titleRange[1] : 0);
  }

  function clipAt(timeline, frame) {
    if (frame < 0) return null;
    for (const clip of timeline.clips) {
      frame -= clip.outFrame - clip.inFrame;
      if (frame < 0) return clip;
    }
    return null;
  }

  function transitionLimit(timeline, rightClipId) {
    const index = timeline.clips.findIndex(clip => clip.id === rightClipId);
    if (index < 1) return 0;
    const left = timeline.clips[index - 1], right = timeline.clips[index];
    // Keep adjacent centered transitions from overlapping within an intervening clip.
    return 2 * Math.max(0, Math.min(
      6,
      sources[left.sourceId].length - left.outFrame,
      right.inFrame,
      Math.floor((left.outFrame - left.inFrame) / 2),
      Math.floor((right.outFrame - right.inFrame) / 2),
    ));
  }

  function tc(frame, origin = 3600 * fps) {
    const n = frame + origin;
    return [Math.floor(n / (3600 * fps)), Math.floor(n / (60 * fps)) % 60, Math.floor(n / fps) % 60, n % fps]
      .map(value => String(value).padStart(2, '0')).join(':');
  }

  function importSource(id) {
    const source = sources[id];
    if (!source) return null;
    if (!project.pool.includes(id)) project.pool.push(id);
    project.sourceId = id;
    notify('source');
    return source;
  }

  function markedRange(id) {
    const source = sources[id];
    const {inMark, outMark} = project.sourceViews[id];
    return [inMark ?? 0, (outMark ?? source.length - 1) + 1];
  }

  function snapshot(timeline) {
    const {clips, view, mix, showTitle, titleText, bedFrames} = timeline;
    return structuredClone({clips, view, mix, showTitle, titleText, bedFrames});
  }

  function restoreTimeline(timeline, {view, ...document}) {
    for (const key of Object.keys(timeline.view)) delete timeline.view[key];
    Object.assign(timeline.view, view);
    Object.assign(timeline, document);
  }

  function transact(history, owner, label, take, restore, mutate) {
    const before = take(owner);
    try {
      mutate(owner);
    } catch (error) {
      restore(owner, before);
      throw error;
    }
    let stack = history.get(owner);
    if (!stack) history.set(owner, stack = []);
    stack.push({label, before});
    notify('change');
    return label;
  }

  function undoFrom(history, owner, restore) {
    const entry = history.get(owner)?.pop();
    if (!entry) return null;
    restore(owner, entry.before);
    notify('undo');
    return entry.label;
  }

  function insert({timeline = activeTimeline(), sourceId = project.sourceId, frame = timeline.view.frame} = {}) {
    if (!project.pool.includes(sourceId)) return null;
    const [inFrame, outFrame] = markedRange(sourceId);
    if (outFrame <= inFrame) return null;
    const offsets = starts(timeline);
    const position = Math.max(0, Math.min(Math.trunc(frame), offsets.at(-1)));
    const clip = createClip(sourceId, inFrame, outFrame);
    change(timeline, 'Insert Clip', target => {
      const index = offsets.findIndex(offset => offset >= position);
      if (offsets[index] === position) {
        target.clips.splice(index, 0, clip);
      } else {
        const left = target.clips[index - 1];
        const right = structuredClone(left);
        right.id = `clip-${++nextClipId}`;
        right.transitionFrames = 0;
        right.inFrame += position - offsets[index - 1];
        left.outFrame = right.inFrame;
        target.clips.splice(index, 0, clip, right);
      }
      Object.assign(target.view, {frame: position, clipId: clip.id, cutKey: null, compare: false});
    });
    return clip;
  }

  function change(timeline, label, mutate) {
    return transact(timelineHistory, timeline, label, snapshot, restoreTimeline, mutate);
  }

  function restorePhotos(owner, albums) {
    owner.albums = albums;
  }

  window.resolve = {
    fps, titleRange, sources, createProject,
    get projects() { return projects; },
    get project() { return project; },
    get timeline() { return activeTimeline(); },
    openProject, openTimeline, setResolution, notify, subscribe, starts, length, clipAt, transitionLimit, tc,
    createClip, importSource, markedRange, change, insert,
    canUndo: (timeline = activeTimeline()) => Boolean(timelineHistory.get(timeline)?.length),
    undo: () => undoFrom(timelineHistory, activeTimeline(), restoreTimeline),
    changePhotos(label, mutate) {
      return transact(photoHistory, project, label,
        ({albums}) => structuredClone(albums), restorePhotos, mutate);
    },
    canUndoPhotos: () => Boolean(photoHistory.get(project)?.length),
    undoPhotos: () => undoFrom(photoHistory, project, restorePhotos),
  };
})();
