import { cloneLevel, createBlankLevel, upsertLongTunnel } from './grid';
import type { CarColor, CellEntity, LevelDefinition } from './types';

const CHAR_TO_COLOR: Record<string, CarColor> = {
  R: 'red',
  Y: 'yellow',
  B: 'blue',
  G: 'green',
  P: 'purple',
  O: 'orange',
};

function parseLayout(
  id: string,
  name: string,
  gridLines: string[],
  options?: {
    blindBoxColors?: Record<string, CarColor>;
    keys?: Record<string, CarColor>;
  },
): LevelDefinition {
  const rows = gridLines.length;
  const cols = gridLines[0].trim().split(/\s+/).length;
  const level = createBlankLevel(id, name, rows, cols);
  let seq = 1;

  for (let r = 0; r < rows; r++) {
    const tokens = gridLines[r].trim().split(/\s+/);
    for (let c = 0; c < cols; c++) {
      const tok = tokens[c];
      const key = `${r},${c}`;
      let cell: CellEntity = { kind: 'empty' };

      if (tok === 'W') {
        cell = { kind: 'wall' };
      } else if (tok === '.') {
        cell = { kind: 'empty' };
      } else if (tok === '?') {
        cell = {
          kind: 'blind_box',
          id: `${id}-bb-${seq++}`,
          hiddenColor: options?.blindBoxColors?.[key] ?? null,
        };
      } else if (tok in CHAR_TO_COLOR) {
        cell = {
          kind: 'car',
          id: `${id}-car-${seq++}`,
          color: CHAR_TO_COLOR[tok],
          keyColor: options?.keys?.[key],
        };
      }
      level.cells[r][c] = cell;
    }
  }

  return level;
}

/**
 * Sample 1: Level 5 — Classic Harbor (modeled after Example Map/LV5.png)
 * 7×7 grid · 36 cars (9 Red, 9 Yellow, 9 Blue, 9 Green) · 3 bottom open cars
 */
function buildLevel5(): LevelDefinition {
  return parseLayout('sample-lv5', 'Level 5 — Classic Harbor', [
    'R B R B G B G',
    'W W R Y B W W',
    'G B R Y Y Y G',
    'Y W Y B R W G',
    'R W W R W R G',
    'R Y G B G B B',
    'W W Y Y G W W',
  ]);
}

/**
 * Sample 2: Level 6 — Blind Box Lanes (modeled after Example Map/LV6-blindbox.png)
 * 5×5 grid · 3 vertical lanes separated by walls · 8 blind boxes + 7 visible cars = 15 cars
 * Totals: 3 Red, 6 Blue, 3 Yellow, 3 Green
 */
function buildLevel6(): LevelDefinition {
  return parseLayout(
    'sample-lv6',
    'Level 6 — Blind Box Lanes',
    [
      '? W B W ?',
      '? W B W ?',
      '? W Y W ?',
      '? W B W ?',
      'R W B W B',
    ],
    {
      blindBoxColors: {
        '0,0': 'green',
        '1,0': 'yellow',
        '2,0': 'red',
        '3,0': 'green',
        '0,4': 'yellow',
        '1,4': 'green',
        '2,4': 'blue',
        '3,4': 'red',
      },
    },
  );
}

/**
 * Sample 3: Level 31 — Locked Tunnels & Keys (modeled after Example Map/LV31.jpg)
 * 6×7 grid · 3 Locked Long Tunnels (Blue left len 3 + 2 tail, Red center len 5 + 3 tail,
 * Green right len 3 + 2 tail) unlocked by 3 colored keys carried on reachable cars!
 * Total cars: 24 visible + 4 (left) + 7 (center) + 4 (right) = 39 cars
 * Exact counts: 6 Red, 9 Yellow, 9 Blue, 9 Green, 6 Purple
 */
function buildLevel31(): LevelDefinition {
  let lvl = parseLayout(
    'sample-lv31',
    'Level 31 — Locked Tunnels & Keys',
    [
      'W R B W R P W',
      'W G Y . B B W',
      'W G R . G Y W',
      '. B P . G Y .',
      '. P R . Y Y .',
      '. Y Y . P G .',
    ],
    {
      keys: {
        '2,1': 'blue', // Matches LV31.jpg: blue key on green car at row 2 col 1
        '4,4': 'red',
        '3,2': 'green',
      },
    },
  );

  // Visible counts above (24 cars):
  // R: (0,1),(0,4),(2,2),(4,2) = 4
  // Y: (1,2),(2,5),(3,5),(4,4),(4,5),(5,1),(5,2) = 7
  // B: (0,2),(1,4),(1,5),(3,1) = 4
  // G: (1,1),(2,1),(2,4),(3,4),(5,5) = 5
  // P: (0,5),(3,2),(4,1),(5,4) = 4
  // Needs in 15 tunnel slots: +2R (6), +2Y (9), +5B (9), +4G (9), +2P (6) => 2+2+5+4+2 = 15!

  lvl = upsertLongTunnel(lvl, {
    id: 'lt-blue-left',
    color: 'blue',
    direction: 'down',
    mouthPos: { row: 5, col: 0 },
    length: 3,
    bodyCars: [
      { kind: 'car', color: 'blue' },
      { kind: 'blind_box', hiddenColor: 'yellow' },
    ],
    tailQueue: [{ color: 'blue' }, { color: 'green' }],
  })!;

  lvl = upsertLongTunnel(lvl, {
    id: 'lt-red-center',
    color: 'red',
    direction: 'down',
    mouthPos: { row: 5, col: 3 },
    length: 5,
    bodyCars: [
      { kind: 'car', color: 'red' },
      { kind: 'car', color: 'purple' },
      { kind: 'car', color: 'blue' },
      { kind: 'car', color: 'green' },
    ],
    tailQueue: [{ color: 'yellow' }, { color: 'blue' }, { color: 'red' }],
  })!;

  lvl = upsertLongTunnel(lvl, {
    id: 'lt-green-right',
    color: 'green',
    direction: 'down',
    mouthPos: { row: 5, col: 6 },
    length: 3,
    bodyCars: [
      { kind: 'car', color: 'green' },
      { kind: 'car', color: 'purple' },
    ],
    tailQueue: [{ color: 'blue' }, { color: 'green' }],
  })!;

  return lvl;
}

/**
 * Sample 4: Level 37 — Tunnel & Blind Box Maze (modeled after Example Map/LV37.jpg)
 * 8×7 grid · Central Single Tunnel (4) facing down + 8 Blind Boxes + Stepped Walls
 * Total cars: 33 visible + 8 blind boxes + 4 tunnel = 45 cars
 * Exact counts: 9 Red, 9 Yellow, 9 Blue, 9 Green, 9 Purple
 */
function buildLevel37(): LevelDefinition {
  const lvl = parseLayout(
    'sample-lv37',
    'Level 37 — Tunnel & Blind Box Maze',
    [
      'G W B W Y W P',
      'Y ? R W R ? P',
      'Y G B W G G R',
      'W ? G . P ? W',
      'W ? Y P G ? W',
      'P B G W R Y B',
      'B ? R W R ? P',
      'Y W R W Y W B',
    ],
    {
      // Visible counts (33 cars):
      // R: (1,2),(1,4),(2,6),(5,4),(6,2),(6,4),(7,2) = 7
      // Y: (0,4),(1,0),(2,0),(4,2),(5,5),(7,0),(7,4) = 7
      // B: (0,2),(2,2),(5,1),(5,6),(6,0),(7,6)       = 6
      // G: (0,0),(2,1),(2,4),(2,5),(3,2),(4,4),(5,2) = 7
      // P: (0,6),(1,6),(3,4),(4,3),(5,0),(6,6)       = 6
      // Remaining 12 hidden slots (8 blind boxes + 4 tunnel):
      // Need +2R, +2Y, +3B, +2G, +3P => 2+2+3+2+3 = 12!
      blindBoxColors: {
        '1,1': 'blue',
        '1,5': 'purple',
        '3,1': 'red',
        '3,5': 'yellow',
        '4,1': 'green',
        '4,5': 'blue',
        '6,1': 'purple',
        '6,5': 'red',
      },
    },
  );

  // Place Single Tunnel (4) pointing down at (3,3) right above the Purple car at (4,3)
  lvl.cells[3][3] = {
    kind: 'single_tunnel',
    id: 'lv37-tun-center',
    direction: 'down',
    queue: [
      { color: 'yellow' },
      { color: 'green' },
      { color: 'blue' },
      { color: 'purple' },
    ],
  };

  return lvl;
}

const SAMPLE_BUILDERS: Array<() => LevelDefinition> = [
  buildLevel5,
  buildLevel6,
  buildLevel31,
  buildLevel37,
];

export function getSampleLevels(): LevelDefinition[] {
  return SAMPLE_BUILDERS.map((fn) => cloneLevel(fn()));
}

export function getSampleLevelById(id: string): LevelDefinition | undefined {
  return getSampleLevels().find((l) => l.id === id);
}
