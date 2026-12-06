(() => {
  'use strict';

  const node = (id, name, type, parent, position, boxes, color, extra = {}) => ({
    id, name, type, parent, position, rotation: [0, 0, 0], scale: [1, 1, 1],
    boxes, color, role: 'environment', collidable: false, ...extra,
  });
  const branch = (id, name, parent = null, position = [0, 0, 0], type = 'Node3D') =>
    node(id, name, type, parent, position, [], [151, 155, 160]);
  const box = (x, y, z) => [[[0, 0, 0], [x, y, z]]];
  const stone = [147, 157, 169];
  const wall = [116, 119, 126];
  const beaconPath = 'res://scenes/signal_beacon.tscn';
  const blockerPath = 'res://addons/course_parts/barrier.tscn';
  const beacon = node('beacon-root', 'SignalBeacon', 'Area3D', null, [0, .55, 0], [
    [[0, -.45, 0], [.82, .2, .82]], [[0, -.08, 0], [.24, .55, .24]], [[0, .29, 0], [.49, .3, .49]],
  ], [118, 209, 202], { role: 'beacon' });
  const barrier = node('barrier-root', 'Barrier', 'StaticBody3D', null, [0, .55, 0], box(1.3, 1.1, .42), [202, 160, 98], { collidable: true });

  const scenes = {
    courtyard: {
      id: 'courtyard', title: 'Courtyard', path: 'res://scenes/courtyard.tscn', dimension: '3d',
      nodes: [
        branch('courtyard', 'Courtyard'),
        branch('architecture', 'Architecture', 'courtyard'),
        node('gate', 'ExitGate', 'StaticBody3D', 'architecture', [-1.2, 1.25, .15], [
          [[-.95, 0, 0], [.56, 2.5, .72]], [[.95, 0, 0], [.56, 2.5, .72]], [[0, .96, 0], [1.54, .58, .72]],
        ], stone, { role: 'gate', collidable: true }),
        node('wall-west', 'WallWest', 'StaticBody3D', 'architecture', [-2.9, .48, .15], box(4.6, .96, .86), wall, { collidable: true }),
        node('wall-east', 'WallEast', 'StaticBody3D', 'architecture', [2.9, .48, .15], box(4.6, .96, .86), wall, { collidable: true }),
        node('boundary-west', 'SideWallWest', 'StaticBody3D', 'architecture', [-4.62, .25, .82], box(.28, .5, 10), wall, { collidable: true }),
        node('boundary-east', 'SideWallEast', 'StaticBody3D', 'architecture', [4.62, .25, .82], box(.28, .5, 10), wall, { collidable: true }),
        node('boundary-south', 'SouthWall', 'StaticBody3D', 'architecture', [0, .25, 5.72], box(9.52, .5, .28), wall, { collidable: true }),
        node('boundary-north', 'NorthWall', 'StaticBody3D', 'architecture', [0, .25, -4.08], box(9.52, .5, .28), wall, { collidable: true }),
        branch('props', 'Props', 'courtyard', [1, 0, 0]),
        node('crate', 'SupplyCrate', 'MeshInstance3D', 'props', [1.05, .64, 2.1], box(1.28, 1.28, 1.28), [133, 142, 153], { collidable: true }),
        node('platform', 'StonePlatform', 'MeshInstance3D', 'props', [-2.6, .24, -2.9], box(2.4, .48, 1.46), [116, 125, 132], { collidable: true }),
        node('spawn', 'PlayerSpawn', 'Marker3D', 'courtyard', [0, 0, 4], [], [129, 170, 247], { role: 'spawn', script: 'res://scripts/player.gd' }),
        node('goal', 'Arrival', 'Area3D', 'courtyard', [0, 0, -2.45], box(1.38, .06, 1.18), [123, 169, 126], { role: 'goal' }),
      ],
    },
    beacon: { id: 'beacon', title: 'Signal Beacon', path: beaconPath, dimension: '3d', nodes: [beacon] },
    hud: {
      id: 'hud', title: 'HUD', path: 'res://scenes/hud.tscn', dimension: '2d',
      nodes: [
        branch('hud', 'HUD', null, [0, 0, 0], 'Control'),
        node('hud-panel', 'StatusPanel', 'Panel', 'hud', [2.9, 1.4, 0], box(5.2, 2.35, .1), [64, 76, 92]),
        node('hud-label', 'PassageLabel', 'Label', 'hud-panel', [-.35, -.43, .1], box(3.4, .35, .1), [145, 165, 182], { text: 'Courtyard' }),
        node('hud-signal', 'SignalIndicator', 'ColorRect', 'hud-panel', [1.9, -.43, .1], box(.45, .45, .1), [114, 204, 192]),
        node('hud-button', 'TestSignal', 'Button', 'hud-panel', [-.15, .42, .1], box(2.5, .6, .1), [84, 104, 129], { text: 'Test signal', connections: [] }),
      ],
    },
    blocker: { id: 'blocker', title: 'Barrier', path: blockerPath, dimension: '3d', nodes: [barrier] },
  };
  const files = [
    { id: 'courtyard', name: 'courtyard.tscn', path: scenes.courtyard.path, type: 'scene' },
    { id: 'beacon', name: 'signal_beacon.tscn', path: beaconPath, type: 'scene' },
    { id: 'hud', name: 'hud.tscn', path: scenes.hud.path, type: 'scene' },
    { id: 'player', name: 'player.gd', path: 'res://scripts/player.gd', type: 'script' },
    { id: 'stone', name: 'gate_stone.tres', path: 'res://materials/gate_stone.tres', type: 'material', color: stone },
  ];
  const templates = {
    beacon: { id: 'beacon', title: beacon.name, path: beaconPath, nodes: [beacon], description: 'The player collects this beacon on contact.' },
    blocker: { id: 'blocker', title: barrier.name, path: blockerPath, nodes: [barrier], description: 'A solid obstacle. A barrier in the gap blocks the player.' },
  };
  const packages = [{
    id: 'course-parts', name: 'Courtyard Course Parts', category: '3D Tools', license: 'CC0', version: '1.0',
    description: 'Adds a reusable static barrier to the project. Place it in the gate opening to test the passage.',
    files: [{ id: 'blocker', name: 'barrier.tscn', path: blockerPath, type: 'scene' }],
  }];
  const script = {
    path: 'res://scripts/player.gd',
    text: 'extends Marker3D\n\n# Courtyard runtime reads these exported spawn settings.\n@export var speed: float = 2.4\n@export var player_radius: float = 0.30\n',
  };
  window.SceneProjectData = { scenes, files, templates, packages, script };
})();
