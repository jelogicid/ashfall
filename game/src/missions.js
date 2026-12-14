// Five sequential tactical missions across the ash-choked ruined city.
// Legend: . open, h half cover, # full cover (wall/pillar), ^ high ground, ~ rubble, E evac zone

const RAW_MISSIONS = [
  {
    id: 1,
    code: 'OP-01',
    name: 'Ashen Crossing',
    subtitle: 'Outer Highway Overpass',
    objectiveType: 'eliminate',
    objectiveText: 'Eliminate all hostiles',
    salvageReward: 120,
    map: [
      '..............',
      '..^h..##..h...',
      '......##......',
      '..~..h..h..~..',
      '.h..........h.',
      '....##..##....',
      '....##..##....',
      '.h..~....~..h.',
      '......hh......',
      '..............',
    ],
    squadSpawns: [
      { x: 2, y: 8 },
      { x: 4, y: 9 },
      { x: 9, y: 9 },
      { x: 11, y: 8 },
    ],
    enemies: [
      { type: 'raider', x: 3, y: 2 },
      { type: 'raider', x: 10, y: 2 },
      { type: 'stalker', x: 6, y: 3 },
      { type: 'trooper', x: 7, y: 1 },
    ],
  },
  {
    id: 2,
    code: 'OP-02',
    name: 'Relay Courtyard',
    subtitle: 'Comms Bunker Perimeter',
    objectiveType: 'survive',
    surviveTurns: 5,
    objectiveText: 'Hold the courtyard for 5 turns',
    salvageReward: 150,
    map: [
      '..............',
      '.##...hh...##.',
      '.##........##.',
      '....^....^....',
      '..h..~..~..h..',
      '......##......',
      '..h...##...h..',
      '....h....h....',
      '.~..........~.',
      '..............',
    ],
    squadSpawns: [
      { x: 4, y: 7 },
      { x: 5, y: 8 },
      { x: 8, y: 8 },
      { x: 9, y: 7 },
    ],
    enemies: [
      { type: 'raider', x: 2, y: 1 },
      { type: 'raider', x: 11, y: 1 },
      { type: 'stalker', x: 6, y: 1 },
      { type: 'trooper', x: 7, y: 2 },
      { type: 'marksman', x: 4, y: 0 },
    ],
  },
  {
    id: 3,
    code: 'OP-03',
    name: 'Shattered Viaduct',
    subtitle: 'Collapsed Bridge Span',
    objectiveType: 'evac',
    objectiveText: 'Reach the Extraction Zone (E)',
    salvageReward: 170,
    map: [
      '.....EEEE.....',
      '..##..hh..##..',
      '..##......##..',
      '.^..h....h..^.',
      '....~.##.~....',
      '..h...##...h..',
      '......hh......',
      '..~........~..',
      '....h....h....',
      '..............',
    ],
    squadSpawns: [
      { x: 3, y: 9 },
      { x: 5, y: 9 },
      { x: 8, y: 9 },
      { x: 10, y: 9 },
    ],
    enemies: [
      { type: 'trooper', x: 5, y: 2 },
      { type: 'trooper', x: 8, y: 2 },
      { type: 'marksman', x: 1, y: 3 },
      { type: 'stalker', x: 11, y: 4 },
      { type: 'raider', x: 6, y: 5 },
    ],
  },
  {
    id: 4,
    code: 'OP-04',
    name: 'Foundry Breach',
    subtitle: 'Smelter Yard Ruins',
    objectiveType: 'eliminate',
    objectiveText: 'Clear entrenched heavy squad',
    salvageReward: 200,
    map: [
      '..............',
      '.h..##..##..h.',
      '....##..##....',
      '..^...hh...^..',
      '.~..h....h..~.',
      '......##......',
      '..h...##...h..',
      '....~....~....',
      '..h........h..',
      '..............',
    ],
    squadSpawns: [
      { x: 1, y: 8 },
      { x: 4, y: 9 },
      { x: 9, y: 9 },
      { x: 12, y: 8 },
    ],
    enemies: [
      { type: 'trooper', x: 4, y: 2 },
      { type: 'trooper', x: 9, y: 2 },
      { type: 'marksman', x: 2, y: 3 },
      { type: 'marksman', x: 11, y: 3 },
      { type: 'stalker', x: 6, y: 4 },
      { type: 'raider', x: 7, y: 4 },
    ],
  },
  {
    id: 5,
    code: 'OP-05',
    name: 'Cinder Spire',
    subtitle: 'Ashwarden Command Core',
    objectiveType: 'eliminate',
    objectiveText: 'Defeat Ashwarden Prime & escort',
    salvageReward: 300,
    map: [
      '..............',
      '..##..^^..##..',
      '..##..hh..##..',
      '.h..........h.',
      '...~..##..~...',
      '..h...##...h..',
      '....h....h....',
      '..~........~..',
      '....h....h....',
      '..............',
    ],
    squadSpawns: [
      { x: 2, y: 9 },
      { x: 5, y: 9 },
      { x: 8, y: 9 },
      { x: 11, y: 9 },
    ],
    enemies: [
      { type: 'boss', x: 6, y: 1 },
      { type: 'trooper', x: 4, y: 2 },
      { type: 'trooper', x: 9, y: 2 },
      { type: 'marksman', x: 1, y: 3 },
      { type: 'stalker', x: 12, y: 3 },
    ],
  },
];

const CHAR_TO_TILE = {
  '.': 0,
  h: 1,
  '#': 2,
  '^': 3,
  '~': 4,
  E: 5,
};

export function getMissionList() {
  return RAW_MISSIONS;
}

export function buildMissionGrid(mission) {
  const height = mission.map.length;
  const width = mission.map[0].length;
  const tiles = [];
  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) {
      row.push(CHAR_TO_TILE[mission.map[y][x]] ?? 0);
    }
    tiles.push(row);
  }
  return { width, height, tiles };
}
