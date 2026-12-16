import { describe, expect, it } from 'vitest';
import { CAR_COLORS } from '../../src/assets/spriteCatalog';
import {
  autoBalanceLevel,
  createBlankLevel,
  createGameState,
  deleteSavedLevel,
  getOpenCarPositions,
  getSampleLevels,
  loadLastActiveLevel,
  loadSavedLevels,
  parseLevelJson,
  pickCar,
  saveLastActiveLevel,
  saveLevelToStorage,
  serializeLevelJson,
  upsertLongTunnel,
  validateLevel,
  type StorageLike,
} from '../../src/engine';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('Level Validator & Auto-Balance ÷3', () => {
  it('flags non-divisible color counts, unassigned blind boxes, missing keys, and blocked tunnel exits', () => {
    let lvl = createBlankLevel('bad', 'Invalid Level', 6, 6);
    // 2 red cars (not ÷3), 1 unassigned blind box
    lvl.cells[5][0] = { kind: 'car', id: 'r1', color: 'red' };
    lvl.cells[5][1] = { kind: 'car', id: 'r2', color: 'red' };
    lvl.cells[4][0] = { kind: 'blind_box', id: 'bb1', hiddenColor: null };
    // Single tunnel facing down at bottom edge (exit out of bounds!)
    lvl.cells[5][5] = {
      kind: 'single_tunnel',
      id: 'st1',
      direction: 'down',
      queue: [{ color: 'blue' }, { color: 'blue' }, { color: 'blue' }],
    };
    // Locked long tunnel purple without a purple key anywhere
    lvl = upsertLongTunnel(lvl, {
      id: 'lt-p',
      color: 'purple',
      direction: 'down',
      mouthPos: { row: 4, col: 3 },
      length: 3,
      bodyCars: [
        { kind: 'car', color: 'purple' },
        { kind: 'car', color: 'purple' },
      ],
      tailQueue: [{ color: 'purple' }],
    })!;

    const report = validateLevel(lvl);
    expect(report.isValid).toBe(false);
    const codes = new Set(report.issues.map((i) => i.code));
    expect(codes.has('COLOR_NOT_DIVISIBLE_BY_3')).toBe(true);
    expect(codes.has('UNASSIGNED_BLIND_BOX')).toBe(true);
    expect(codes.has('MISSING_KEY_FOR_TUNNEL')).toBe(true);
    expect(codes.has('TUNNEL_EXIT_BLOCKED')).toBe(true);
  });

  it('auto-balances unassigned blind boxes to complete exact multiples of 3', () => {
    const lvl = createBlankLevel('auto', 'Auto Balance', 5, 5);
    lvl.cells[4][0] = { kind: 'car', id: 'r1', color: 'red' };
    lvl.cells[4][1] = { kind: 'car', id: 'r2', color: 'red' };
    lvl.cells[4][2] = { kind: 'car', id: 'b1', color: 'blue' };
    // 3 unassigned blind boxes -> should fill 1 red + 2 blue so Red=3, Blue=3!
    lvl.cells[3][0] = { kind: 'blind_box', id: 'bb1', hiddenColor: null };
    lvl.cells[3][1] = { kind: 'blind_box', id: 'bb2', hiddenColor: null };
    lvl.cells[3][2] = { kind: 'blind_box', id: 'bb3', hiddenColor: null };

    const balanced = autoBalanceLevel(lvl, { rng: () => 0.3 });
    const report = validateLevel(balanced);
    expect(report.isValid).toBe(true);
    expect(report.unassignedBlindBoxes).toBe(0);
    expect(report.colorCounts.red.total).toBe(3);
    expect(report.colorCounts.blue.total).toBe(3);
  });

  it('detects SELF_LOCKED_KEY when a key is trapped inside its own colored long tunnel, while allowing chained keys', () => {
    let selfLocked = createBlankLevel('sl', 'Self Locked', 5, 5);
    selfLocked.cells[4][0] = { kind: 'car', id: 'c1', color: 'red' };
    selfLocked = upsertLongTunnel(selfLocked, {
      id: 'lt-red',
      color: 'red',
      direction: 'down',
      mouthPos: { row: 4, col: 2 },
      length: 3,
      bodyCars: [
        { kind: 'car', color: 'red', keyColor: 'red' }, // trapped inside itself!
        { kind: 'blind_box', hiddenColor: 'red' },
      ],
      tailQueue: [],
    })!;
    const slReport = validateLevel(selfLocked);
    expect(slReport.issues.some((i) => i.code === 'SELF_LOCKED_KEY')).toBe(true);

    // Chained unlock: Red key inside Single Tunnel -> unlocks Red long tunnel -> reveals Green key -> unlocks Green long tunnel
    let chained = createBlankLevel('chain', 'Chained', 6, 5);
    chained.cells[5][0] = { kind: 'car', id: 'c1', color: 'yellow' };
    chained.cells[4][0] = {
      kind: 'single_tunnel',
      id: 'st-k',
      direction: 'down',
      queue: [{ color: 'yellow', keyColor: 'red' }],
    };
    chained = upsertLongTunnel(chained, {
      id: 'lt-r',
      color: 'red',
      direction: 'down',
      mouthPos: { row: 5, col: 2 },
      length: 3,
      bodyCars: [
        { kind: 'blind_box', hiddenColor: 'yellow', hiddenKeyColor: 'green' },
        { kind: 'car', color: 'green' },
      ],
      tailQueue: [{ color: 'green' }],
    })!;
    chained = upsertLongTunnel(chained, {
      id: 'lt-g',
      color: 'green',
      direction: 'down',
      mouthPos: { row: 5, col: 4 },
      length: 2,
      bodyCars: [{ kind: 'car', color: 'green' }],
      tailQueue: [],
    })!;
    const chainReport = validateLevel(chained);
    expect(chainReport.isValid, chainReport.issues.map((i) => i.messageVi).join('; ')).toBe(true);
  });
});

describe('Storage & JSON Serialization', () => {
  it('roundtrips a level cleanly through JSON export/import and LocalStorage CRUD', () => {
    const samples = getSampleLevels();
    const lv31 = samples.find((s) => s.id === 'sample-lv31')!;

    const json = serializeLevelJson(lv31);
    const parsed = parseLevelJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.level.id).toBe(lv31.id);
      expect(parsed.level.lockedTunnels).toHaveLength(3);
      expect(validateLevel(parsed.level).isValid).toBe(true);
    }

    // Invalid JSON rejection
    expect(parseLevelJson('{ broken json').ok).toBe(false);
    expect(parseLevelJson(JSON.stringify({ schemaVersion: 99 })).ok).toBe(false);

    // Legacy string-array compatibility (prevents blank screen when validating pre-migration saved levels)
    const legacyRaw = JSON.parse(json);
    legacyRaw.lockedTunnels[0].bodyCars = ['blue', 'yellow'];
    legacyRaw.lockedTunnels[0].tailQueue = ['blue', 'green'];
    expect(() => validateLevel(legacyRaw)).not.toThrow();
    const upgraded = parseLevelJson(JSON.stringify(legacyRaw));
    expect(upgraded.ok).toBe(true);

    // LocalStorage CRUD + Last-Active Draft Persistence
    const store = createMemoryStorage();
    saveLevelToStorage(lv31, store);
    expect(loadSavedLevels(store)).toHaveLength(1);
    saveLastActiveLevel(lv31, store);
    expect(loadLastActiveLevel(store)?.id).toBe(lv31.id);
    deleteSavedLevel(lv31.id, store);
    expect(loadSavedLevels(store)).toHaveLength(0);
  });
});

describe('4 Built-in Sample Levels (LV5, LV6, LV31, LV37)', () => {
  it('provides 4 valid, color-balanced, immediately playable sample levels', () => {
    const samples = getSampleLevels();
    expect(samples).toHaveLength(4);

    for (const sample of samples) {
      const report = validateLevel(sample);
      expect(
        report.isValid,
        `${sample.name} validation issues: ${report.issues.map((i) => i.messageVi).join('; ')}`,
      ).toBe(true);

      for (const color of CAR_COLORS) {
        expect(
          report.colorCounts[color].remainder,
          `${sample.name} color ${color} count=${report.colorCounts[color].total} not ÷3`,
        ).toBe(0);
      }

      expect(report.openCarsAtStart).toBeGreaterThanOrEqual(3);

      // Verify playtest initialization and first open car pickup works cleanly
      const game = createGameState(sample);
      expect(game.status).toBe('playing');
      expect(game.totalInitialCars).toBe(report.totalCars);

      const openKeys = Array.from(
        getOpenCarPositions(game.rows, game.cols, game.cells, game.lockedTunnels),
      );
      const [r, c] = openKeys[0].split(',').map(Number);
      const move = pickCar(game, { row: r, col: c });
      expect(move.changed).toBe(true);
      expect(move.state.dock.length).toBe(1);
    }
  });
});
