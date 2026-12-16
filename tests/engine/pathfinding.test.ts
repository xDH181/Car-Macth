import { describe, expect, it } from 'vitest';
import { createEmptyGrid, getLongTunnelCells, posKey } from '../../src/engine/grid';
import {
  findCarExitPath,
  getOpenCarPositions,
  getStepCarView,
} from '../../src/engine/pathfinding';
import type { LockedLongTunnel } from '../../src/engine/types';

describe('BFS Pathfinding & Open-Eyes Rule', () => {
  it('marks cars on the bottom row as open-eyed and exits directly downward', () => {
    const cells = createEmptyGrid(5, 5);
    cells[4][2] = { kind: 'car', id: 'c1', color: 'red' };
    cells[3][2] = { kind: 'car', id: 'c2', color: 'blue' };
    // Surround c2 on left/right/top with walls so only bottom neighbor c1 blocks it
    cells[3][1] = { kind: 'wall' };
    cells[3][3] = { kind: 'wall' };
    cells[2][2] = { kind: 'wall' };

    const open = getOpenCarPositions(5, 5, cells, []);
    expect(open.has(posKey({ row: 4, col: 2 }))).toBe(true);
    expect(open.has(posKey({ row: 3, col: 2 }))).toBe(false);

    const path = findCarExitPath(5, 5, cells, [], { row: 4, col: 2 });
    expect(path).toEqual([
      { row: 4, col: 2 },
      { row: 5, col: 2 },
    ]);
    expect(findCarExitPath(5, 5, cells, [], { row: 3, col: 2 })).toBeNull();
  });

  it('keeps a car closed-eyed when adjacent only to an enclosed empty pocket (no path to bottom exit)', () => {
    const cells = createEmptyGrid(5, 5);
    // Build a sealed box of walls across row 3
    for (let c = 0; c < 5; c++) cells[3][c] = { kind: 'wall' };
    // Put a car at (1, 2) surrounded by empty cells inside rows 0..2, but walled off from row 4
    cells[1][2] = { kind: 'car', id: 'trapped', color: 'yellow' };

    const open = getOpenCarPositions(5, 5, cells, []);
    expect(open.has(posKey({ row: 1, col: 2 }))).toBe(false);
    expect(findCarExitPath(5, 5, cells, [], { row: 1, col: 2 })).toBeNull();
  });

  it('routes a car around walls through an open corridor to the bottom exit', () => {
    const cells = createEmptyGrid(5, 5);
    // Wall barrier across row 3 EXCEPT col 4
    for (let c = 0; c < 4; c++) cells[3][c] = { kind: 'wall' };
    cells[2][1] = { kind: 'car', id: 'runner', color: 'green' };

    const open = getOpenCarPositions(5, 5, cells, []);
    expect(open.has(posKey({ row: 2, col: 1 }))).toBe(true);

    const path = findCarExitPath(5, 5, cells, [], { row: 2, col: 1 });
    expect(path).not.toBeNull();
    expect(path![0]).toEqual({ row: 2, col: 1 });
    expect(path![path!.length - 1]).toEqual({ row: 5, col: 4 });
    // Verify directional views along horizontal & vertical turns
    expect(getStepCarView({ row: 2, col: 1 }, { row: 2, col: 2 })).toBe('right');
    expect(getStepCarView({ row: 2, col: 2 }, { row: 2, col: 1 })).toBe('left');
    expect(getStepCarView({ row: 3, col: 4 }, { row: 4, col: 4 })).toBe('front-open');
  });

  it('treats locked long tunnel footprints as impassable blockers', () => {
    const cells = createEmptyGrid(5, 5);
    // Block row 4 except col 2, then put a locked long tunnel right on col 2 (rows 2..4)
    for (let c = 0; c < 5; c++) {
      if (c !== 2) cells[4][c] = { kind: 'wall' };
    }
    const lockedTunnel: LockedLongTunnel = {
      id: 'lt1',
      color: 'blue',
      direction: 'down',
      mouthPos: { row: 4, col: 2 },
      length: 3,
      bodyCars: [
        { kind: 'car', color: 'red' },
        { kind: 'car', color: 'yellow' },
      ],
      tailQueue: [{ color: 'blue' }],
    };
    expect(getLongTunnelCells(lockedTunnel)).toEqual([
      { row: 4, col: 2 },
      { row: 3, col: 2 },
      { row: 2, col: 2 },
    ]);
    cells[1][2] = { kind: 'car', id: 'behind', color: 'purple' };

    const open = getOpenCarPositions(5, 5, cells, [lockedTunnel]);
    expect(open.has(posKey({ row: 1, col: 2 }))).toBe(false);
  });
});
