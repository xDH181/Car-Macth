import { cloneCells, cloneLockedTunnels } from './grid';
import {
  applyBoardDepartureEffects,
  createSnapshot,
  evaluateGameStatus,
} from './gameplay';
import {
  type ActionResult,
  type CarColor,
  type GameState,
  type GridPos,
  HOLDING_BAY_CAPACITY,
  PUSH_OUT_BATCH_SIZE,
  type PlayEvent,
} from './types';

function canUseBooster(
  state: GameState,
  kind: keyof GameState['boostersLeft'],
): boolean {
  return state.unlimitedBoosters || state.boostersLeft[kind] > 0;
}

function consumeBooster(
  state: GameState,
  kind: keyof GameState['boostersLeft'],
): GameState['boostersLeft'] {
  if (state.unlimitedBoosters) return { ...state.boostersLeft };
  return {
    ...state.boostersLeft,
    [kind]: Math.max(0, state.boostersLeft[kind] - 1),
  };
}

/**
 * Booster 1: Undo — reverts the exact last move/action snapshot.
 * Also allowed right after a loss so the player can recover from a mistake.
 */
export function useUndo(state: GameState): ActionResult {
  if (state.status === 'won') {
    return { state, changed: false, events: [], error: 'Bạn đã thắng màn chơi.' };
  }
  if (!canUseBooster(state, 'undo')) {
    return { state, changed: false, events: [], error: 'Đã hết lượt Quay lại (Undo).' };
  }
  if (state.history.length === 0) {
    return { state, changed: false, events: [], error: 'Chưa có nước đi nào để quay lại.' };
  }

  const nextHistory = state.history.slice(0, -1);
  const prev = state.history[state.history.length - 1];
  const events: PlayEvent[] = [{ type: 'booster_used', booster: 'undo' }];

  const nextState: GameState = {
    ...state,
    cells: cloneCells(prev.cells),
    lockedTunnels: cloneLockedTunnels(prev.lockedTunnels),
    dock: prev.dock.map((c) => ({ ...c })),
    holdingBay: prev.holdingBay.map((c) => ({ ...c })),
    clearedCars: prev.clearedCars,
    moveCount: prev.moveCount,
    history: nextHistory,
    boostersLeft: consumeBooster(state, 'undo'),
    status: 'playing',
    lossReason: undefined,
  };

  return { state: nextState, changed: true, events };
}

/**
 * Booster 2: Shuffle — randomly permutes visible cars on the map while keeping
 * walls, blind boxes, tunnels, and exact color totals intact.
 */
export function useShuffle(
  state: GameState,
  rng: () => number = Math.random,
): ActionResult {
  if (state.status !== 'playing') {
    return { state, changed: false, events: [], error: 'Màn chơi đã kết thúc.' };
  }
  if (!canUseBooster(state, 'shuffle')) {
    return { state, changed: false, events: [], error: 'Đã hết lượt Xáo trộn (Shuffle).' };
  }

  const carPositions: GridPos[] = [];
  const payloads: Array<{ color: CarColor; keyColor?: CarColor }> = [];

  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.cells[r][c];
      if (cell.kind === 'car') {
        carPositions.push({ row: r, col: c });
        payloads.push({ color: cell.color, keyColor: cell.keyColor });
      }
    }
  }

  if (carPositions.length < 2) {
    return {
      state,
      changed: false,
      events: [],
      error: 'Cần ít nhất 2 xe trên bản đồ để xáo trộn.',
    };
  }

  const snapshot = createSnapshot(state);
  const shuffled = payloads.map((p) => ({ ...p }));

  // Fisher-Yates shuffle
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // If colors have >1 distinct color and shuffle accidentally produced identical order, rotate by 1
  const distinctColors = new Set(payloads.map((p) => p.color));
  if (
    distinctColors.size > 1 &&
    shuffled.every((p, idx) => p.color === payloads[idx].color)
  ) {
    const first = shuffled.shift()!;
    shuffled.push(first);
  }

  const nextCells = cloneCells(state.cells);
  carPositions.forEach((pos, idx) => {
    const cell = nextCells[pos.row][pos.col];
    if (cell.kind === 'car') {
      cell.color = shuffled[idx].color;
      cell.keyColor = shuffled[idx].keyColor;
    }
  });

  const events: PlayEvent[] = [{ type: 'booster_used', booster: 'shuffle' }];
  const nextState: GameState = {
    ...state,
    cells: nextCells,
    history: [...state.history, snapshot],
    boostersLeft: consumeBooster(state, 'shuffle'),
  };

  return { state: nextState, changed: true, events };
}

/**
 * Booster 3: Push Out — moves up to 3 cars (or fewer if dock/free space < 3) from the
 * left/front of the waiting dock into the 7-slot Holding Bay below the dock.
 */
export function usePushOut(state: GameState): ActionResult {
  if (state.status !== 'playing') {
    return { state, changed: false, events: [], error: 'Màn chơi đã kết thúc.' };
  }
  if (!canUseBooster(state, 'pushOut')) {
    return { state, changed: false, events: [], error: 'Đã hết lượt Đẩy xe khỏi hàng chờ.' };
  }
  const freeBaySlots = HOLDING_BAY_CAPACITY - state.holdingBay.length;
  if (freeBaySlots <= 0) {
    return {
      state,
      changed: false,
      events: [],
      error: `Khay tạm (tối đa ${HOLDING_BAY_CAPACITY} xe) đã đầy.`,
    };
  }
  if (state.dock.length === 0) {
    return {
      state,
      changed: false,
      events: [],
      error: 'Hàng chờ đang trống, không có xe để đẩy.',
    };
  }

  const snapshot = createSnapshot(state);
  const count = Math.min(PUSH_OUT_BATCH_SIZE, freeBaySlots, state.dock.length);
  const moved = state.dock.slice(0, count).map((c) => ({ ...c }));
  const remainingDock = state.dock.slice(count).map((c) => ({ ...c }));
  const nextHolding = [...state.holdingBay.map((c) => ({ ...c })), ...moved];

  const events: PlayEvent[] = [
    { type: 'booster_used', booster: 'pushOut', detail: `Đã đẩy ${count} xe ra khay tạm` },
    { type: 'holding_bay_pushed', carIds: moved.map((c) => c.id) },
  ];

  const nextState: GameState = {
    ...state,
    dock: remainingDock,
    holdingBay: nextHolding,
    history: [...state.history, snapshot],
    boostersLeft: consumeBooster(state, 'pushOut'),
  };

  return { state: nextState, changed: true, events };
}

/**
 * Booster 4: Magnet — auto-pulls cars matching the leftmost car in the waiting dock
 * (regardless of blocking / closed eyes) to immediately complete & clear a Match-3.
 */
export function useMagnet(state: GameState): ActionResult {
  if (state.status !== 'playing') {
    return { state, changed: false, events: [], error: 'Màn chơi đã kết thúc.' };
  }
  if (!canUseBooster(state, 'magnet')) {
    return { state, changed: false, events: [], error: 'Đã hết lượt Nam châm (Magnet).' };
  }

  // Determine target color: leftmost car in waiting dock (per Whiteboard),
  // with helpful fallback if dock is empty.
  let targetColor: CarColor | null = null;
  if (state.dock.length > 0) {
    targetColor = state.dock[0].color;
  } else if (state.holdingBay.length > 0) {
    targetColor = state.holdingBay[0].color;
  } else {
    for (let r = 0; r < state.rows && !targetColor; r++) {
      for (let c = 0; c < state.cols && !targetColor; c++) {
        const cell = state.cells[r][c];
        if (cell.kind === 'car') targetColor = cell.color;
      }
    }
  }

  if (!targetColor) {
    return { state, changed: false, events: [], error: 'Không còn xe nào để hút.' };
  }

  const inDockIndices: number[] = [];
  state.dock.forEach((c, i) => {
    if (c.color === targetColor) inDockIndices.push(i);
  });
  const needed = Math.max(0, 3 - inDockIndices.length);
  if (needed === 0) {
    return { state, changed: false, events: [], error: 'Hàng chờ đã đủ 3 xe màu này.' };
  }

  const snapshot = createSnapshot(state);
  const events: PlayEvent[] = [];
  let runtimeId = state.nextRuntimeId;
  const allocId = () => `rt-${runtimeId++}`;

  let nextCells = cloneCells(state.cells);
  let nextLocked = cloneLockedTunnels(state.lockedTunnels);
  const nextHolding = state.holdingBay.map((c) => ({ ...c }));
  const pulledSources: Array<{
    from: 'holding_bay' | 'board' | 'blind_box' | 'single_tunnel';
    pos?: GridPos;
    carId: string;
  }> = [];
  const pulledCarIds: string[] = [];

  // Helper to pull up to `remaining` matching cars from priority sources
  let remaining = needed;

  // Source 1: Holding Bay
  for (let i = 0; i < nextHolding.length && remaining > 0;) {
    if (nextHolding[i].color === targetColor) {
      const [car] = nextHolding.splice(i, 1);
      pulledSources.push({ from: 'holding_bay', carId: car.id });
      pulledCarIds.push(car.id);
      remaining--;
    } else {
      i++;
    }
  }

  // Source 2: Visible cars on board (regardless of whether open-eyed or blocked!)
  // Trigger board departure effects (blind boxes, keys, single tunnels) for each pulled car!
  for (let r = 0; r < state.rows && remaining > 0; r++) {
    for (let c = 0; c < state.cols && remaining > 0; c++) {
      const cell = nextCells[r][c];
      if (cell.kind === 'car' && cell.color === targetColor) {
        const pos = { row: r, col: c };
        const keyColor = cell.keyColor;
        const carId = cell.id;
        nextCells[r][c] = { kind: 'empty' };
        pulledSources.push({ from: 'board', pos, carId });
        pulledCarIds.push(carId);
        remaining--;

        const res = applyBoardDepartureEffects(
          state.rows,
          state.cols,
          nextCells,
          nextLocked,
          pos,
          keyColor,
          allocId,
          events,
        );
        nextCells = res.cells;
        nextLocked = res.lockedTunnels;
      }
    }
  }

  // Source 3: Blind boxes hiding the target color (fallback if visible cars weren't enough)
  for (let r = 0; r < state.rows && remaining > 0; r++) {
    for (let c = 0; c < state.cols && remaining > 0; c++) {
      const cell = nextCells[r][c];
      if (cell.kind === 'blind_box' && cell.hiddenColor === targetColor) {
        const pos = { row: r, col: c };
        const keyColor = cell.hiddenKeyColor;
        const carId = cell.id;
        nextCells[r][c] = { kind: 'empty' };
        pulledSources.push({ from: 'blind_box', pos, carId });
        pulledCarIds.push(carId);
        remaining--;

        const res = applyBoardDepartureEffects(
          state.rows,
          state.cols,
          nextCells,
          nextLocked,
          pos,
          keyColor,
          allocId,
          events,
        );
        nextCells = res.cells;
        nextLocked = res.lockedTunnels;
      }
    }
  }

  // Source 4: Single tunnel queues (fallback — also preserves/triggers keyColor if pulled car held a key)
  for (let r = 0; r < state.rows && remaining > 0; r++) {
    for (let c = 0; c < state.cols && remaining > 0; c++) {
      const cell = nextCells[r][c];
      if (cell.kind === 'single_tunnel') {
        while (remaining > 0) {
          const qi = cell.queue.findIndex((item) => item.color === targetColor);
          if (qi === -1) break;
          const [pulledItem] = cell.queue.splice(qi, 1);
          const carId = allocId();
          pulledSources.push({ from: 'single_tunnel', pos: { row: r, col: c }, carId });
          pulledCarIds.push(carId);
          remaining--;

          if (pulledItem.keyColor) {
            const res = applyBoardDepartureEffects(
              state.rows,
              state.cols,
              nextCells,
              nextLocked,
              { row: r, col: c },
              pulledItem.keyColor,
              allocId,
              events,
            );
            nextCells = res.cells;
            nextLocked = res.lockedTunnels;
          }
        }
      }
    }
  }

  if (pulledSources.length === 0) {
    return {
      state,
      changed: false,
      events: [],
      error: 'Không tìm thấy xe cùng màu khả dụng trên bản đồ để hút.',
    };
  }

  // Merge dock + pulled cars and clear the completed triplet
  const nextDock = state.dock.map((c) => ({ ...c }));
  let clearedAdd = 0;

  if (remaining === 0) {
    // Full triplet completed! Remove matching cars from dock
    const dockMatches = inDockIndices.slice(0, 3 - pulledCarIds.length);
    const removeSet = new Set(dockMatches);
    const matchedIds = [
      ...dockMatches.map((i) => nextDock[i].id),
      ...pulledCarIds,
    ].slice(0, 3) as [string, string, string];
    const filteredDock = nextDock.filter((_, i) => !removeSet.has(i));

    events.unshift(
      { type: 'booster_used', booster: 'magnet', detail: targetColor },
      { type: 'magnet_pulled', color: targetColor, sources: pulledSources },
    );
    events.push({ type: 'match_cleared', color: targetColor, carIds: matchedIds });
    clearedAdd = 3;

    const nextState: GameState = {
      ...state,
      cells: nextCells,
      lockedTunnels: nextLocked,
      dock: filteredDock,
      holdingBay: nextHolding,
      clearedCars: state.clearedCars + clearedAdd,
      moveCount: state.moveCount + 1,
      history: [...state.history, snapshot],
      boostersLeft: consumeBooster(state, 'magnet'),
      nextRuntimeId: runtimeId,
    };

    return {
      state: evaluateGameStatus(nextState, events),
      changed: true,
      events,
    };
  }

  // Partial pull (rare: e.g. remaining cars are still locked inside a locked tunnel)
  for (const id of pulledCarIds) {
    nextDock.push({ id, color: targetColor });
  }
  events.unshift(
    { type: 'booster_used', booster: 'magnet', detail: targetColor },
    { type: 'magnet_pulled', color: targetColor, sources: pulledSources },
  );

  const nextState: GameState = {
    ...state,
    cells: nextCells,
    lockedTunnels: nextLocked,
    dock: nextDock,
    holdingBay: nextHolding,
    moveCount: state.moveCount + 1,
    history: [...state.history, snapshot],
    boostersLeft: consumeBooster(state, 'magnet'),
    nextRuntimeId: runtimeId,
  };

  return {
    state: evaluateGameStatus(nextState, events),
    changed: true,
    events,
  };
}
