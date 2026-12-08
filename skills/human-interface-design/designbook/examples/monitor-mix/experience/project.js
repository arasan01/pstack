const PROJECT_FORMAT = 'monitor-mix.project.v1';
const TRACK_COLOURS = ['#778da4', '#8e7494', '#5f887e', '#a18968', '#647b8a', '#6c7379', '#6c7379', '#6c7379'];
const CHANNEL_NAMES = { harbor: 'Harbor Bed', speech: 'Station ID', keys: 'Soft Keys', kick: 'Soft Kick', hat: 'Closed Hat', clap: 'Room Clap' };

function newProject(withArrangement = true) {
  const inserts = Array.from({ length: 16 }, (_, id) => ({
    id, name: ['Master', 'Music', 'Speech', 'Broadcast', 'Drums', 'Keys'][id] ?? `Insert ${id}`,
    color: ['#88949b', '#8498b2', '#7f9e8b', '#a694b1', '#9d846d', '#779d9a'][id] ?? '#64747a',
    gain: id === 1 ? .82 : .92, pan: 0, muted: false,
    sends: id === 1 ? { 0: 1, 3: .78 } : id === 2 ? { 0: 1, 3: .92 } : (id === 0 || id === 3 ? {} : { 0: 1 }),
    fx: id === 1 ? [{ type: 'Low shelf', on: true }, { type: 'High cut', on: true }] : [],
  }));
  const tracks = ['Station IDs', 'Music bed', 'Rhythm', 'Fills', 'Automation', 'Track 6', 'Track 7', 'Track 8'].map((name, i) => ({
    id: `track-${i + 1}`, name, color: TRACK_COLOURS[i], muted: false,
  }));
  const base = { name: 'Untitled', bpm: 112, bars: 8, inserts, tracks, clips: [], channels: [], media: {}, markers: [], patterns: [
    { id: 'pattern-1', name: 'Pattern 1', color: '#739990', steps: {}, notes: {} },
  ] };
  if (!withArrangement) return base;

  const channel = (source, kind, insert, gain) => ({ id: `ch-${source}`, name: CHANNEL_NAMES[source], source, kind, insert, gain, pan: 0, muted: false });
  base.name = 'Harbor Relay';
  base.channels = [channel('speech', 'audio', 2, .88), channel('harbor', 'audio', 1, .82), channel('kick', 'sampler', 4, .62), channel('hat', 'sampler', 4, .4), channel('clap', 'sampler', 4, .38), channel('keys', 'synth', 5, .46)];
  base.patterns = [
    { id: 'rhythm', name: 'Relay rhythm', color: '#75a599', steps: { 'ch-kick': [0, 8], 'ch-hat': [2, 6, 10, 14], 'ch-clap': [4, 12] }, notes: {} },
    { id: 'keys', name: 'Dock lights', color: '#af956f', steps: {}, notes: { 'ch-keys': [60, 64, 67, 62].map((pitch, index) => ({ id: `note-${index}`, step: index * 4, pitch, length: 3, velocity: .67 })) } },
  ];
  const clips = base.clips;
  for (let start = 0; start < 32; start += 8) {
    clips.push({ id: `speech-${start}`, kind: 'audio', ref: 'ch-speech', track: 'track-1', start, length: 8, muted: false });
    clips.push({ id: `harbor-${start}`, kind: 'audio', ref: 'ch-harbor', track: 'track-2', start, length: 8, muted: false });
  }
  for (let start = 8; start < 32; start += 4) clips.push({ id: `rhythm-${start}`, kind: 'pattern', ref: 'rhythm', track: 'track-3', start, length: 4, muted: false });
  clips.push({ id: 'keys-24', kind: 'pattern', ref: 'keys', track: 'track-4', start: 24, length: 4, muted: false });
  base.markers = [{ id: 'marker-1', beat: 0, name: 'Intro' }, { id: 'marker-2', beat: 8, name: 'Bed' }, { id: 'marker-3', beat: 24, name: 'Tag' }];
  return base;
}

function projectFromFile(text) {
  const { format, project } = JSON.parse(text);
  if (format !== PROJECT_FORMAT || !project || !['channels', 'patterns', 'clips', 'tracks', 'inserts'].every(key => Array.isArray(project[key])) || !project.patterns.length || !project.inserts.length || !project.media || !Number.isFinite(project.bpm) || !Number.isInteger(project.bars) || typeof project.name !== 'string') {
    throw new Error('Choose a project copy saved by this study. Native FLP files are not supported.');
  }
  return project;
}
