import {
  buildLockedTunnelMap,
  cloneCells,
  cloneLockedTunnels,
  getLongTunnelCells,
  getNeighbors4,
  inBounds,
  posKey,
  stepPos,
} from './grid';
import { findCarExitPath, getOpenCarPositions } from './pathfinding';
import {
  type ActionResult,
  type CarColor,
  type CellEntity,
  DOCK_CAPACITY,
  type DockCar,
  type GameSnapshot,
  type GameState,
  type GridPos,
  type LevelDefinition,
  type LockedLongTunnel,
  type PlayEvent,
} from './types';
import { autoBalanceLevel } from './validator';

export function countRemainingCars(state: Pick<GameState, 'cells' | 'lockedTunnels' | 'dock' | 'holdingBay'>): number {
  let total = state.dock.length + state.holdingBay.length;
  for (const row of state.cells) {
    for (const cell of row) {
      if (cell.kind === 'car' || cell.kind === 'blind_box') {
        total += 1;
      } else if (cell.kind === 'single_tunnel') {
        total += cell.queue.length;
      }
    }
  }
  for (const tunnel of state.lockedTunnels) {
    total += tunnel.bodyCars.length + tunnel.tailQueue.length;
  }
  return total;
}

export function createSnapshot(state: GameState): GameSnapshot {
  return {
    cells: cloneCells(state.cells),
    lockedTunnels: cloneLockedTunnels(state.lockedTunnels),
    dock: state.dock.map((c) => ({ ...c })),
    holdingBay: state.holdingBay.map((c) => ({ ...c })),
    clearedCars: state.clearedCars,
    moveCount: state.moveCount,
  };
}

export function createGameState(level: LevelDefinition): GameState {
  // Ensure any unassigned blind box (`null`) gets a balanced color before playtest starts
  const resolved = autoBalanceLevel(level);
  const cells = cloneCells(resolved.cells);
  const lockedTunnels = cloneLockedTunnels(resolved.lockedTunnels);

  const initial: GameState = {
    levelId: resolved.id,
    levelName: resolved.name,
    rows: resolved.rows,
    cols: resolved.cols,
    cells,
    lockedTunnels,
    dock: [],
    holdingBay: [],
    boostersLeft: {
      undo: resolved.boosters.undo,
      shuffle: resolved.boosters.shuffle,
      pushOut: resolved.boosters.pushOut,
      magnet: resolved.boosters.magnet,
    },
    unlimitedBoosters: resolved.boosters.unlimitedInPlaytest,
    status: 'playing',
    history: [],
    moveCount: 0,
    totalInitialCars: 0,
    clearedCars: 0,
    nextRuntimeId: 1,
  };
  initial.totalInitialCars = countRemainingCars(initial);

  // Evaluate initial state (e.g. already won if empty)
  if (initial.totalInitialCars === 0) {
    initial.status = 'won';
  }
  return initial;
}

/**
 * Inserts a car into the waiting dock (grouped right next to existing cars of the same color
 * for clean visual scanning) and immediately eliminates any color reaching 3 cars.
 */
export function insertIntoDockAndMatch(
  dock: DockCar[],
  car: DockCar,
  events: PlayEvent[],
): { dock: DockCar[]; clearedCount: number } {
  const nextDock = dock.map((c) => ({ ...c }));

  // Find last index of same color so matching cars cluster cleanly
  let insertAt = nextDock.length;
  for (let i = nextDock.length - 1; i >= 0; i--) {
    if (nextDock[i].color === car.color) {
      insertAt = i + 1;
      break;
    }
  }
  nextDock.splice(insertAt, 0, car);

  let clearedCount = 0;
  // Check if any color has >= 3 cars in the dock
  const byColor = new Map<CarColor, number[]>();
  nextDock.forEach((c, idx) => {
    const list = byColor.get(c.color) ?? [];
    list.push(idx);
    byColor.set(c.color, list);
  });

  for (const [color, indices] of byColor.entries()) {
    if (indices.length >= 3) {
      const toRemove = new Set(indices.slice(0, 3));
      const carIds: [string, string, string] = [
        nextDock[indices[0]].id,
        nextDock[indices[1]].id,
        nextDock[indices[2]].id,
      ];
      const remaining = nextDock.filter((_, idx) => !toRemove.has(idx));
      events.push({ type: 'match_cleared', color, carIds });
      clearedCount += 3;
      return { dock: remaining, clearedCount };
    }
  }

  return { dock: nextDock, clearedCount };
}

/**
 * Runs the obstacle side-effects whenever a car vacates cell `vacatedPos`
 * (optionally carrying `keyColor`):
 *  1. Breaks all orthogonally adjacent Blind Boxes.
 *  2. Unlocks all Locked Long Tunnels matching `keyColor`.
 *  3. Triggers Single Tunnel spawns for any tunnel whose exit cell is now empty.
 */
export function applyBoardDepartureEffects(
  rows: number,
  cols: number,
  cells: CellEntity[][],
  lockedTunnels: LockedLongTunnel[],
  vacatedPos: GridPos,
  keyColor: CarColor | undefined,
  allocId: () => string,
  events: PlayEvent[],
): { cells: CellEntity[][]; lockedTunnels: LockedLongTunnel[] } {
  let nextLocked = lockedTunnels;

  // 1. Reveal orthogonally adjacent blind boxes
  for (const nPos of getNeighbors4(rows, cols, vacatedPos)) {
    const neighbor = cells[nPos.row][nPos.col];
    if (neighbor.kind === 'blind_box') {
      const revealedColor: CarColor = neighbor.hiddenColor ?? 'red';
      const carId = allocId();
      cells[nPos.row][nPos.col] = {
        kind: 'car',
        id: carId,
        color: revealedColor,
        keyColor: neighbor.hiddenKeyColor,
      };
      events.push({
        type: 'blind_box_revealed',
        pos: nPos,
        carId,
        color: revealedColor,
        keyColor: neighbor.hiddenKeyColor,
      });
    }
  }

  // 2. Unlock matching Locked Long Tunnels if car held a key
  if (keyColor) {
    const remainingLocked: LockedLongTunnel[] = [];
    for (const tunnel of nextLocked) {
      if (tunnel.color !== keyColor) {
        remainingLocked.push(tunnel);
        continue;
      }
      const footprint = getLongTunnelCells(tunnel);
      const revealedPositions: GridPos[] = [];
      // First L - 1 cells reveal cars (optionally keyed) OR blind boxes (optionally hiding keyed cars)
      for (let i = 0; i < footprint.length - 1; i++) {
        const p = footprint[i];
        const bodyItem = tunnel.bodyCars[i];
        if (bodyItem && bodyItem.kind === 'blind_box') {
          cells[p.row][p.col] = {
            kind: 'blind_box',
            id: allocId(),
            hiddenColor: bodyItem.hiddenColor ?? tunnel.color,
            hiddenKeyColor: bodyItem.hiddenKeyColor,
          };
        } else {
          cells[p.row][p.col] = {
            kind: 'car',
            id: allocId(),
            color: bodyItem ? bodyItem.color : tunnel.color,
            keyColor: bodyItem?.keyColor,
          };
        }
        revealedPositions.push(p);
      }
      // Last cell (tailPos) becomes a Single Tunnel pointing toward the tunnel mouth
      const tailPos = footprint[footprint.length - 1];
      cells[tailPos.row][tailPos.col] = {
        kind: 'single_tunnel',
        id: allocId(),
        direction: tunnel.direction,
        queue: tunnel.tailQueue.map((q) => ({ ...q })),
      };
      events.push({
        type: 'tunnel_unlocked',
        tunnelId: tunnel.id,
        color: tunnel.color,
        mouthPos: tunnel.mouthPos,
        tailPos,
        revealedPositions,
      });
    }
    nextLocked = remainingLocked;
  }

  // 3. Single Tunnel spawn: any single_tunnel with queued cars whose exit cell is empty spawns 1 car
  const lockedMap = buildLockedTunnelMap(nextLocked);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = cells[r][c];
      if (cell.kind !== 'single_tunnel' || cell.queue.length === 0) continue;
      const exitPos = stepPos({ row: r, col: c }, cell.direction);
      if (!inBounds(rows, cols, exitPos)) continue;
      if (lockedMap.has(posKey(exitPos))) continue;
      if (cells[exitPos.row][exitPos.col].kind !== 'empty') continue;

      const spawned = cell.queue.shift()!;
      const carId = allocId();
      cells[exitPos.row][exitPos.col] = {
        kind: 'car',
        id: carId,
        color: spawned.color,
        keyColor: spawned.keyColor,
      };
      events.push({
        type: 'tunnel_spawned',
        tunnelId: cell.id,
        from: { row: r, col: c },
        to: exitPos,
        carId,
        color: spawned.color,
        keyColor: spawned.keyColor,
      });
    }
  }

  return { cells, lockedTunnels: nextLocked };
}

export function evaluateGameStatus(
  state: GameState,
  events: PlayEvent[],
): GameState {
  const remaining = countRemainingCars(state);
  if (remaining === 0) {
    events.push({ type: 'game_won' });
    return { ...state, status: 'won', lossReason: undefined };
  }

  if (state.dock.length >= DOCK_CAPACITY) {
    events.push({ type: 'game_lost', reason: 'dock_full' });
    return { ...state, status: 'lost', lossReason: 'dock_full' };
  }

  // Check if any move is still possible (open car on board, car in holding bay,
  // or Magnet booster available while cars remain on the board)
  const openCars = getOpenCarPositions(
    state.rows,
    state.cols,
    state.cells,
    state.lockedTunnels,
  );
  const hasBoardCars =
    countRemainingCars({
      cells: state.cells,
      lockedTunnels: state.lockedTunnels,
      dock: [],
      holdingBay: [],
    }) > 0;
  const canRescueWithMagnet =
    hasBoardCars && (state.unlimitedBoosters || state.boostersLeft.magnet > 0);

  if (openCars.size === 0 && state.holdingBay.length === 0 && !canRescueWithMagnet) {
    events.push({ type: 'game_lost', reason: 'deadlock' });
    return { ...state, status: 'lost', lossReason: 'deadlock' };
  }

  return { ...state, status: 'playing', lossReason: undefined };
}

/**
 * Picks an open-eyed car on the board and drives it down to the 7-slot waiting dock.
 */
export function pickCar(state: GameState, pos: GridPos): ActionResult {
  if (state.status !== 'playing') {
    return { state, changed: false, events: [], error: 'Màn chơi đã kết thúc.' };
  }
  if (state.dock.length >= DOCK_CAPACITY) {
    return { state, changed: false, events: [], error: 'Hàng chờ đã đầy.' };
  }

  const path = findCarExitPath(
    state.rows,
    state.cols,
    state.cells,
    state.lockedTunnels,
    pos,
  );
  if (!path) {
    return {
      state,
      changed: false,
      events: [],
      error: 'Xe đang bị chặn (nhắm mắt) nên chưa thể di chuyển.',
    };
  }

  const targetCell = state.cells[pos.row][pos.col];
  if (targetCell.kind !== 'car') {
    return { state, changed: false, events: [], error: 'Ô này không có xe.' };
  }

  const snapshot = createSnapshot(state);
  const events: PlayEvent[] = [];
  let runtimeId = state.nextRuntimeId;
  const allocId = () => `rt-${runtimeId++}`;

  const nextCells = cloneCells(state.cells);
  const nextLockedStart = cloneLockedTunnels(state.lockedTunnels);

  // Remove picked car from board
  nextCells[pos.row][pos.col] = { kind: 'empty' };
  events.push({
    type: 'car_moved',
    carId: targetCell.id,
    color: targetCell.color,
    from: pos,
    path,
    keyColor: targetCell.keyColor,
  });

  // Trigger adjacent blind boxes, matching locked tunnels, and single tunnel spawns
  const afterBoard = applyBoardDepartureEffects(
    state.rows,
    state.cols,
    nextCells,
    nextLockedStart,
    pos,
    targetCell.keyColor,
    allocId,
    events,
  );

  // Insert picked car into dock and resolve Match-3
  const dockResult = insertIntoDockAndMatch(
    state.dock,
    { id: targetCell.id, color: targetCell.color, keyColor: targetCell.keyColor },
    events,
  );

  const nextState: GameState = {
    ...state,
    cells: afterBoard.cells,
    lockedTunnels: afterBoard.lockedTunnels,
    dock: dockResult.dock,
    clearedCars: state.clearedCars + dockResult.clearedCount,
    moveCount: state.moveCount + 1,
    history: [...state.history, snapshot],
    nextRuntimeId: runtimeId,
  };

  return {
    state: evaluateGameStatus(nextState, events),
    changed: true,
    events,
  };
}

/**
 * Moves a car from the 3-slot temporary Holding Bay back into the 7-slot Waiting Dock.
 */
export function pickFromHoldingBay(state: GameState, carId: string): ActionResult {
  if (state.status !== 'playing') {
    return { state, changed: false, events: [], error: 'Màn chơi đã kết thúc.' };
  }
  if (state.dock.length >= DOCK_CAPACITY) {
    return { state, changed: false, events: [], error: 'Hàng chờ đã đầy.' };
  }
  const idx = state.holdingBay.findIndex((c) => c.id === carId);
  if (idx === -1) {
    return { state, changed: false, events: [], error: 'Không tìm thấy xe trong khay tạm.' };
  }

  const snapshot = createSnapshot(state);
  const events: PlayEvent[] = [];
  const nextHolding = state.holdingBay.map((c) => ({ ...c }));
  const [picked] = nextHolding.splice(idx, 1);

  events.push({
    type: 'holding_bay_pulled',
    carId: picked.id,
    color: picked.color,
  });

  const dockResult = insertIntoDockAndMatch(state.dock, picked, events);

  const nextState: GameState = {
    ...state,
    dock: dockResult.dock,
    holdingBay: nextHolding,
    clearedCars: state.clearedCars + dockResult.clearedCount,
    moveCount: state.moveCount + 1,
    history: [...state.history, snapshot],
  };

  return {
    state: evaluateGameStatus(nextState, events),
    changed: true,
    events,
  };
}
