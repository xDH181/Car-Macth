import { describe, expect, it } from 'vitest';
import {
  useMagnet,
  usePushOut,
  useShuffle,
  useUndo,
} from '../../src/engine/boosters';
import {
  createGameState,
  pickCar,
  pickFromHoldingBay,
} from '../../src/engine/gameplay';
import { createBlankLevel, upsertLongTunnel } from '../../src/engine/grid';
import type { LevelDefinition } from '../../src/engine/types';

function makeSimpleLevel(): LevelDefinition {
  const lvl = createBlankLevel('test-1', 'Test Match 3', 5, 5);
  lvl.cells[4][0] = { kind: 'car', id: 'r1', color: 'red' };
  lvl.cells[4][1] = { kind: 'car', id: 'b1', color: 'blue' };
  lvl.cells[4][2] = { kind: 'car', id: 'r2', color: 'red' };
  lvl.cells[4][3] = { kind: 'car', id: 'y1', color: 'yellow' };
  lvl.cells[4][4] = { kind: 'car', id: 'r3', color: 'red' };
  return lvl;
}

describe('Core Gameplay — Match-3, Win/Loss & Obstacles', () => {
  it('clears 3 cars of the same color even when picked non-consecutively', () => {
    let state = createGameState(makeSimpleLevel());

    // Pick red, blue, red, yellow, red -> the 3 reds disappear leaving [blue, yellow]
    state = pickCar(state, { row: 4, col: 0 }).state;
    state = pickCar(state, { row: 4, col: 1 }).state;
    state = pickCar(state, { row: 4, col: 2 }).state;
    state = pickCar(state, { row: 4, col: 3 }).state;
    const res = pickCar(state, { row: 4, col: 4 });

    expect(res.changed).toBe(true);
    expect(res.events.some((e) => e.type === 'match_cleared' && e.color === 'red')).toBe(true);
    expect(res.state.dock.map((c) => c.color)).toEqual(['blue', 'yellow']);
    expect(res.state.clearedCars).toBe(3);
  });

  it('triggers win when all cars are cleared and loss when 7 dock slots fill without a match', () => {
    const winLvl = createBlankLevel('win', 'Win', 5, 5);
    winLvl.cells[4][0] = { kind: 'car', id: 'r1', color: 'red' };
    winLvl.cells[4][1] = { kind: 'car', id: 'r2', color: 'red' };
    winLvl.cells[4][2] = { kind: 'car', id: 'r3', color: 'red' };

    let s = createGameState(winLvl);
    s = pickCar(s, { row: 4, col: 0 }).state;
    s = pickCar(s, { row: 4, col: 1 }).state;
    const winRes = pickCar(s, { row: 4, col: 2 });
    expect(winRes.state.status).toBe('won');
    expect(winRes.events.some((e) => e.type === 'game_won')).toBe(true);

    // 7 distinct non-matching picks (2 red, 2 blue, 2 yellow, 1 green)
    const loseLvl = createBlankLevel('lose', 'Lose', 5, 7);
    const colors = ['red', 'red', 'blue', 'blue', 'yellow', 'yellow', 'green'] as const;
    colors.forEach((c, idx) => {
      loseLvl.cells[4][idx] = { kind: 'car', id: `c${idx}`, color: c };
    });
    let ls = createGameState(loseLvl);
    for (let i = 0; i < 7; i++) {
      ls = pickCar(ls, { row: 4, col: i }).state;
    }
    expect(ls.status).toBe('lost');
    expect(ls.lossReason).toBe('dock_full');
  });

  it('breaks orthogonally adjacent Blind Boxes when a neighboring car moves', () => {
    const lvl = createBlankLevel('bb', 'Blind Box', 5, 5);
    lvl.cells[4][2] = { kind: 'car', id: 'front', color: 'red' };
    lvl.cells[3][2] = { kind: 'blind_box', id: 'box-up', hiddenColor: 'yellow' };
    lvl.cells[4][1] = { kind: 'blind_box', id: 'box-left', hiddenColor: 'blue' };
    lvl.cells[3][1] = { kind: 'blind_box', id: 'box-diag', hiddenColor: 'green' };

    const state = createGameState(lvl);
    const res = pickCar(state, { row: 4, col: 2 });

    expect(res.state.cells[3][2]).toMatchObject({ kind: 'car', color: 'yellow' });
    expect(res.state.cells[4][1]).toMatchObject({ kind: 'car', color: 'blue' });
    // Diagonal blind box must remain unbroken!
    expect(res.state.cells[3][1]).toMatchObject({ kind: 'blind_box' });
  });

  it('spawns the next queued car (preserving keyColor) from a Single Tunnel immediately when its exit cell vacates', () => {
    const lvl = createBlankLevel('st', 'Single Tunnel', 5, 5);
    lvl.cells[2][2] = {
      kind: 'single_tunnel',
      id: 'tun1',
      direction: 'down',
      queue: [{ color: 'purple', keyColor: 'green' }, { color: 'orange' }],
    };
    lvl.cells[3][2] = { kind: 'car', id: 'c-front', color: 'green' };
    // Row 4 is empty so (3,2) is open-eyed!

    const s0 = createGameState(lvl);
    const r1 = pickCar(s0, { row: 3, col: 2 });
    expect(r1.events.some((e) => e.type === 'tunnel_spawned' && e.color === 'purple')).toBe(true);
    expect(r1.state.cells[3][2]).toMatchObject({
      kind: 'car',
      color: 'purple',
      keyColor: 'green',
    });
    expect(r1.state.cells[2][2]).toMatchObject({
      kind: 'single_tunnel',
      queue: [{ color: 'orange' }],
    });

    // Pick again -> spawns 'orange', queue drops to 0
    const r2 = pickCar(r1.state, { row: 3, col: 2 });
    expect(r2.state.cells[3][2]).toMatchObject({ kind: 'car', color: 'orange' });
    expect(r2.state.cells[2][2]).toMatchObject({ kind: 'single_tunnel', queue: [] });
  });

  it('unlocks a length-5 Locked Long Tunnel into cars (with keys), blind boxes, and a tail Single Tunnel', () => {
    let lvl = createBlankLevel('lt', 'Locked Long Tunnel', 6, 5);
    lvl.cells[5][0] = { kind: 'car', id: 'key-car', color: 'yellow', keyColor: 'red' };
    lvl = upsertLongTunnel(lvl, {
      id: 'long-red',
      color: 'red',
      direction: 'down',
      mouthPos: { row: 5, col: 2 },
      length: 5,
      bodyCars: [
        { kind: 'car', color: 'blue', keyColor: 'green' },
        { kind: 'blind_box', hiddenColor: 'green', hiddenKeyColor: 'purple' },
        { kind: 'car', color: 'purple' },
        { kind: 'car', color: 'orange' },
      ],
      tailQueue: [{ color: 'red', keyColor: 'blue' }, { color: 'red' }],
    })!;

    const s0 = createGameState(lvl);
    const r1 = pickCar(s0, { row: 5, col: 0 });

    expect(r1.state.lockedTunnels).toHaveLength(0);
    expect(r1.events.some((e) => e.type === 'tunnel_unlocked' && e.color === 'red')).toBe(true);
    // 4 front cells: car with green key, blind box with purple hidden key, car, car
    expect(r1.state.cells[5][2]).toMatchObject({
      kind: 'car',
      color: 'blue',
      keyColor: 'green',
    });
    expect(r1.state.cells[4][2]).toMatchObject({
      kind: 'blind_box',
      hiddenColor: 'green',
      hiddenKeyColor: 'purple',
    });
    expect(r1.state.cells[3][2]).toMatchObject({ kind: 'car', color: 'purple' });
    expect(r1.state.cells[2][2]).toMatchObject({ kind: 'car', color: 'orange' });
    // Tail cell (row 1, col 2) becomes a Single Tunnel preserving keyColor in tailQueue
    expect(r1.state.cells[1][2]).toMatchObject({
      kind: 'single_tunnel',
      direction: 'down',
      queue: [{ color: 'red', keyColor: 'blue' }, { color: 'red' }],
    });

    // Moving the car at (5,2) breaks the revealed blind box at (4,2) into a green car holding purple key!
    const r2 = pickCar(r1.state, { row: 5, col: 2 });
    expect(r2.state.cells[4][2]).toMatchObject({
      kind: 'car',
      color: 'green',
      keyColor: 'purple',
    });

    // Moving the car at (2,2) spawns 'red' with keyColor 'blue' from the tail single tunnel!
    const r3 = pickCar(r2.state, { row: 2, col: 2 });
    expect(r3.state.cells[2][2]).toMatchObject({
      kind: 'car',
      color: 'red',
      keyColor: 'blue',
    });
  });

  it('reveals a keyed car from a Blind Box and lets that car unlock a matching Locked Long Tunnel', () => {
    let lvl = createBlankLevel('bb-key', 'Blind Box Key Chain', 5, 5);
    lvl.cells[4][0] = { kind: 'car', id: 'opener', color: 'red' };
    lvl.cells[3][0] = {
      kind: 'blind_box',
      id: 'bb-with-key',
      hiddenColor: 'blue',
      hiddenKeyColor: 'orange',
    };
    lvl = upsertLongTunnel(lvl, {
      id: 'lt-orange',
      color: 'orange',
      direction: 'down',
      mouthPos: { row: 4, col: 3 },
      length: 3,
      bodyCars: [
        { kind: 'car', color: 'yellow' },
        { kind: 'car', color: 'green' },
      ],
      tailQueue: [{ color: 'orange' }],
    })!;

    const s0 = createGameState(lvl);
    const r1 = pickCar(s0, { row: 4, col: 0 });
    expect(r1.state.cells[3][0]).toMatchObject({
      kind: 'car',
      color: 'blue',
      keyColor: 'orange',
    });
    expect(r1.state.lockedTunnels).toHaveLength(1);

    // Now pick the revealed blue car holding the orange key -> unlocks the orange long tunnel!
    const r2 = pickCar(r1.state, { row: 3, col: 0 });
    expect(r2.state.lockedTunnels).toHaveLength(0);
    expect(r2.state.cells[4][3]).toMatchObject({ kind: 'car', color: 'yellow' });
    expect(r2.state.cells[3][3]).toMatchObject({ kind: 'car', color: 'green' });
    expect(r2.state.cells[2][3]).toMatchObject({
      kind: 'single_tunnel',
      queue: [{ color: 'orange' }],
    });
  });
});

describe('4 Boosters — Undo, Shuffle, Push Out & Magnet', () => {
  it('Undo completely restores board, revealed blind boxes, and dock', () => {
    const lvl = createBlankLevel('undo', 'Undo', 5, 5);
    lvl.cells[4][2] = { kind: 'car', id: 'c1', color: 'red' };
    lvl.cells[3][2] = { kind: 'blind_box', id: 'bb1', hiddenColor: 'blue' };

    const s0 = createGameState(lvl);
    const s1 = pickCar(s0, { row: 4, col: 2 }).state;
    expect(s1.cells[3][2].kind).toBe('car');
    expect(s1.dock).toHaveLength(1);

    const undone = useUndo(s1);
    expect(undone.changed).toBe(true);
    expect(undone.state.cells[4][2]).toMatchObject({ kind: 'car', color: 'red' });
    expect(undone.state.cells[3][2]).toMatchObject({ kind: 'blind_box', hiddenColor: 'blue' });
    expect(undone.state.dock).toHaveLength(0);
    expect(undone.state.boostersLeft.undo).toBe(2);
  });

  it('Shuffle permutes visible car colors while preserving total color counts', () => {
    const lvl = makeSimpleLevel();
    const s0 = createGameState(lvl);
    const res = useShuffle(s0, () => 0.2);

    expect(res.changed).toBe(true);
    const colorsAfter = [0, 1, 2, 3, 4].map((c) => {
      const cell = res.state.cells[4][c];
      return cell.kind === 'car' ? cell.color : null;
    });
    expect(colorsAfter.sort()).toEqual(['blue', 'red', 'red', 'red', 'yellow']);
    expect(res.state.boostersLeft.shuffle).toBe(2);
  });

  it('Push Out moves up to 3 cars per use into the 7-slot Holding Bay and caps cleanly at 7', () => {
    const lvl = createBlankLevel('push', 'Push', 5, 9);
    lvl.boosters.pushOut = 4;
    // 9 cars on bottom row with no 3-of-a-kind in first 8 picks (2R, 2B, 2Y, 2G, 1P)
    const seq = ['red', 'blue', 'yellow', 'green', 'red', 'blue', 'yellow', 'green', 'purple'] as const;
    seq.forEach((c, i) => {
      lvl.cells[4][i] = { kind: 'car', id: `c${i}`, color: c };
    });

    let s = createGameState(lvl);
    // Pick 4 cars -> dock = [red, blue, yellow, green]
    for (let i = 0; i < 4; i++) s = pickCar(s, { row: 4, col: i }).state;
    expect(s.dock).toHaveLength(4);

    // Push #1: moves first 3 cars into 7-slot Holding Bay
    const p1 = usePushOut(s);
    expect(p1.changed).toBe(true);
    expect(p1.state.holdingBay.map((c) => c.color)).toEqual(['red', 'blue', 'yellow']);
    expect(p1.state.dock.map((c) => c.color)).toEqual(['green']);

    // Pick 3 more cars -> dock has 4 cars, Push #2 moves 3 more -> holdingBay now has 6/7!
    let s2 = p1.state;
    for (let i = 4; i < 7; i++) s2 = pickCar(s2, { row: 4, col: i }).state;
    const p2 = usePushOut(s2);
    expect(p2.changed).toBe(true);
    expect(p2.state.holdingBay).toHaveLength(6);

    // Pick 1 more car (dock has 2 cars), Push #3 can only move 1 car to fill 7/7!
    const s3 = pickCar(p2.state, { row: 4, col: 7 }).state;
    const p3 = usePushOut(s3);
    expect(p3.changed).toBe(true);
    expect(p3.state.holdingBay).toHaveLength(7);

    // Push #4 rejected because Holding Bay is full at 7/7
    const p4 = usePushOut(p3.state);
    expect(p4.changed).toBe(false);

    // Picking a car back from Holding Bay still works cleanly
    const pulledBack = pickFromHoldingBay(p1.state, 'c1');
    expect(pulledBack.changed).toBe(true);
    expect(pulledBack.state.holdingBay.map((c) => c.color)).toEqual(['red', 'yellow']);
    expect(pulledBack.state.dock.map((c) => c.color)).toEqual(['green', 'blue']);
  });

  it('Magnet pulls blocked cars matching the leftmost dock car and clears the triplet', () => {
    const lvl = createBlankLevel('mag', 'Magnet', 5, 5);
    // Wall across row 3 completely blocks row 1 cars!
    for (let c = 0; c < 5; c++) lvl.cells[3][c] = { kind: 'wall' };
    lvl.cells[4][0] = { kind: 'car', id: 'r1', color: 'red' };
    lvl.cells[4][1] = { kind: 'car', id: 'b1', color: 'blue' };
    // Two red cars completely sealed behind the wall
    lvl.cells[1][1] = { kind: 'car', id: 'r2', color: 'red' };
    lvl.cells[1][3] = { kind: 'car', id: 'r3', color: 'red' };

    let s = createGameState(lvl);
    s = pickCar(s, { row: 4, col: 0 }).state; // dock: [red]
    s = pickCar(s, { row: 4, col: 1 }).state; // dock: [red, blue]

    const mag = useMagnet(s);
    expect(mag.changed).toBe(true);
    expect(mag.events.some((e) => e.type === 'match_cleared' && e.color === 'red')).toBe(true);
    // The 2 sealed red cars were pulled and cleared with dock[0] red!
    expect(mag.state.cells[1][1].kind).toBe('empty');
    expect(mag.state.cells[1][3].kind).toBe('empty');
    expect(mag.state.dock.map((c) => c.color)).toEqual(['blue']);
    expect(mag.state.clearedCars).toBe(3);
  });
});
