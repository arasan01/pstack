(() => {
  'use strict';

  const groups = [
    { id: 'performance', name: 'Senior Performance' },
    { id: 'development', name: 'Junior Development' }
  ];
  const athletes = [
    { id: 'maya', name: 'Maya Chen', groupId: 'performance' },
    { id: 'leo', name: 'Leo Park', groupId: 'development' }
  ];
  const races = [
    { id: 'maya-baseline', athleteId: 'maya', title: 'Harbor Invitational', stroke: 'Freestyle', length: 200, pool: 'LCM', kind: 'Meet', date: '2026-11-14', groupId: 'performance', lane: 4,
      official: { finish: 123.1, splits: [29.6, 60.1, 92.4, 123.1] } },
    { id: 'maya-recent', athleteId: 'maya', title: 'Winter Distance Trial', stroke: 'Freestyle', length: 200, pool: 'LCM', kind: 'Practice', date: '2026-11-27', groupId: 'performance', lane: 4,
      official: { finish: 124.7, splits: [30.2, 61.1, 94.6, 124.7] } },
    { id: 'leo-meet', athleteId: 'leo', title: 'Junior League · Finals', stroke: 'Freestyle', length: 100, pool: 'LCM', kind: 'Meet', date: '2026-11-21', groupId: 'development', lane: 5,
      official: { finish: 62.8, splits: [30.2, 62.8] } }
  ].map(race => ({ ...race, clip: {
    id: `${race.id}-clip`, src: `media/${race.id}.mp4`, poster: `media/${race.id}.webp`,
    galleryThumb: `media/${race.id}-thumb.webp`, fps: 15, source: 'original-study'
  } }));
  const example = {
    src: 'media/deck-start-sample.mp4', poster: 'media/maya-baseline.webp', fps: 15,
    name: 'Deck start · 200 m freestyle', athleteId: 'maya', stroke: 'Freestyle', length: 200, pool: 'LCM', lane: 4,
    finish: 123.1, splits: [29.6, 60.1, 92.4, 123.1]
  };

  window.SplitClockFixtures = { athletes, groups, races, example };
})();
