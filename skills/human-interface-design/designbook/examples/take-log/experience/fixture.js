/* Original Breakwater continuity fixture. Source revisions are edited only by adding snapshots. */
window.breakwaterFixture = (() => {
  const segment = (id, kind, text, speaker = '') => ({ id, kind, speaker, text });

  function scene(number, page, heading, body, metadata, revisionId = 'white') {
    return {
      id: 'scene-' + number, number, episode: 'episode-101', currentRevisionId: revisionId,
      revisions: [{ id: revisionId, label: revisionId.toUpperCase(), segments: [segment('heading', 'scene', heading), ...body] }],
      metadata: { page, act: '2', intExt: heading.slice(0, 3), set: heading.slice(5).split(' — ')[0], dayNight: heading.split(' — ')[1], chronology: 'D2', scriptDate: '2026-10-09', scriptTime: '21:00', eighths: 3, estimatedSeconds: 32, slug: '', breakdown: '', ...metadata },
      notes: [], changes: [], characters: [...new Set(body.map(row => row.speaker).filter(Boolean))], credits: []
    };
  }

  const ferry = scene('12', '17', 'EXT. FERRY LANDING — NIGHT', [
    segment('gangway', 'action', 'Mara waits at the foot of the gangway. Eli comes down from the ticket hall, one hand tucked inside his coat.'),
    segment('question', 'dialogue', 'How long have you been here?', 'MARA'),
    segment('eli', 'dialogue', 'Since before the bell.', 'ELI'),
    segment('lantern', 'action', 'The lantern swings over the water. Eli catches it by the handle.'),
    segment('mara', 'dialogue', 'Leave it burning. I’ll find my way back.', 'MARA')
  ], { slug: 'Mara crosses to the last ferry. Eli steadies the lamp.', breakdown: 'Practical lantern; wet gangway; last ferry in background.' }, 'blue');
  ferry.revisions.unshift({ id: 'white', label: 'WHITE', segments: ferry.revisions[0].segments.map(row => row.id === 'lantern' ? { ...row, text: 'The lamp swings in the wind.' } : { ...row }) });
  ferry.notes.push({ id: 'scene-12-note-1', dayId: 'day-4', kind: 'continuity', text: 'Eli catches the lantern with his right hand.' });
  ferry.credits.push({ dayId: 'day-4', revisionId: 'blue', eighths: 3 });

  const ticket = scene('13', '18', 'INT. TICKET HALL — NIGHT', [
    segment('ticket', 'action', 'The last passengers fold their tickets and file down the steps. Mara waits at the counter.'),
    segment('clerk', 'dialogue', 'I can’t hold the boat another minute.', 'CLERK'),
    segment('door', 'action', 'Mara slips the ticket into her coat and closes the door without a sound.')
  ], { eighths: 2, estimatedSeconds: 23, slug: 'The clerk calls the last departure.', breakdown: 'Wristwatch; folded ferry tickets; two passengers.' });
  ticket.credits.push({ dayId: 'day-4', revisionId: 'white', eighths: 2 });

  const quay = scene('14', '19', 'EXT. OUTER QUAY — DAWN', [
    segment('buoy', 'action', 'A buoy sounds once through the fog. Eli stands at the end of the quay.'),
    segment('watch', 'dialogue', 'Wait until the light turns.', 'ELI'),
    segment('skiff', 'action', 'A skiff comes alongside the ladder.')
  ], { eighths: 2, estimatedSeconds: 20, chronology: 'D3', scriptDate: '2026-10-10', scriptTime: '06:00', slug: 'First light across the outer quay.' });

  const pilot = scene('11', '16', 'INT. PILOT HOUSE — DUSK', [
    segment('chart', 'action', 'Mara folds the tide chart. The pilot checks the west light and brings the engine to idle.'),
    segment('pilot', 'dialogue', 'We go on the next tide.', 'PILOT')
  ], { eighths: 2, estimatedSeconds: 20, scriptTime: '18:40', slug: 'Last check before the crossing.' });
  pilot.credits.push({ dayId: 'day-3', revisionId: 'white', eighths: 2 });

  const cam = (id, label, body, lens, sound) => ({ id, label, body, lens, sound });
  const cameraA = cam('camera-a', 'A', 'Alexa 35', '32 mm', 'SR04');
  const cameraB = cam('camera-b', 'B', 'Alexa Mini LF', '65 mm', 'SR04');
  const slate = (label, dayId, sceneId, cameras, setup) => ({ id: 'slate-' + label.toLowerCase(), label, dayId, sceneIds: [sceneId], cameras, type: 'Regular', setup });
  const take = (id, slateId, cameraId, sceneId, revisionId, startId, endId, note, timecode, durationMs, circle, marks = {}) => ({ id, number: 1, slateId, cameraId, sceneId, revisionId, startId, endId, marks, note, timecode, durationMs, circle, type: 'Regular' });

  return {
    id: 'breakwater', name: 'Breakwater', type: 'series',
    episodes: [{ id: 'episode-101', number: '101', title: 'Night crossing' }],
    days: [
      { id: 'day-3', label: 'Day 3', date: '2026-10-08', unit: 'unit-second', timings: { call: '15:30', firstShot: '16:05', wrap: '19:20' }, notes: [], credits: [], weather: 'Sea haze, light wind', wildTracks: [] },
      { id: 'day-4', label: 'Day 4', date: '2026-10-09', unit: 'unit-main', timings: { call: '16:00', firstShot: '18:22', wrap: '' }, notes: [], credits: [], weather: 'Broken cloud, low tide', wildTracks: [] }
    ],
    units: [{ id: 'unit-main', name: 'Main Unit', label: 'Main Unit' }, { id: 'unit-second', name: 'Second Unit', label: 'Second Unit' }],
    participants: [{ id: 'continuity-leah', name: 'Leah Ng', title: 'Script Supervisor', unitId: 'unit-main' }, { id: 'continuity-inez', name: 'Inez Dao', title: 'Script Supervisor', unitId: 'unit-second' }],
    characters: [{ id: 'char-mara', name: 'MARA', actor: 'Dana Lee' }, { id: 'char-eli', name: 'ELI', actor: 'Ivo Reed' }, { id: 'char-clerk', name: 'CLERK', actor: 'Ari Bell' }, { id: 'char-pilot', name: 'PILOT', actor: 'S. Patel' }],
    scenes: [pilot, ferry, ticket, quay],
    slates: [
      slate('11A', 'day-3', pilot.id, [{ ...cameraA, sound: 'SR03' }], 'Pilot house two-shot'),
      slate('12A', 'day-4', ferry.id, [cameraA], 'Wide master'),
      slate('12B', 'day-4', ferry.id, [cameraB], 'Reverse on Eli'),
      slate('13A', 'day-4', ticket.id, [{ ...cameraA }], 'Last-departure counter')
    ],
    takes: [
      take('take-11a-01', 'slate-11a', 'camera-a', pilot.id, 'white', 'heading', 'pilot', 'Window reflection holds', '18:03:02:06', 21500, true),
      take('take-12a-01', 'slate-12a', 'camera-a', ferry.id, 'blue', 'heading', 'mara', 'Wide master · clean', '10:16:42:09', 32600, true, { eli: 'off' }),
      take('take-12b-01', 'slate-12b', 'camera-b', ferry.id, 'blue', 'question', 'mara', 'Reverse · lamp soft', '10:18:02:12', 18800, false, { mara: 'off' }),
      take('take-13a-01', 'slate-13a', 'camera-a', ticket.id, 'white', 'heading', 'door', 'Clerk clear, door quiet', '10:34:10:02', 22800, true)
    ],
    attachments: [], savedReports: [], reportGroups: [],
    preferences: { fps: 24, timecode: { source: 'manual', reference: '' }, paper: 'Letter', layout: 'Normal', linesPerPage: 54 }
  };
})();
