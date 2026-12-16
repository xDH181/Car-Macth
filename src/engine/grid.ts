import {
  type CellEntity,
  type Direction,
  type GridPos,
  type LevelDefinition,
  type LockedLongTunnel,
  MAX_GRID_SIZE,
  MIN_GRID_SIZE,
} from './types';

export const DIR_DELTA: Record<Direction, GridPos> = {
  down: { row: 1, col: 0 },
  up: { row: -1, col: 0 },
  left: { row: 0, col: -1 },
  right: { row: 0, col: 1 },
};

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  down: 'up',
  up: 'down',
  left: 'right',
  right: 'left',
};

export function posKey(pos: GridPos): string {
  return `${pos.row},${pos.col}`;
}

export function samePos(a: GridPos, b: GridPos): boolean {
  return a.row === b.row && a.col === b.col;
}

export function inBounds(rows: number, cols: number, pos: GridPos): boolean {
  return pos.row >= 0 && pos.row < rows && pos.col >= 0 && pos.col < cols;
}

export function stepPos(pos: GridPos, dir: Direction, steps = 1): GridPos {
  const d = DIR_DELTA[dir];
  return { row: pos.row + d.row * steps, col: pos.col + d.col * steps };
}

export function getNeighbors4(rows: number, cols: number, pos: GridPos): GridPos[] {
  const result: GridPos[] = [];
  for (const dir of ['down', 'left', 'right', 'up'] as const) {
    const next = stepPos(pos, dir);
    if (inBounds(rows, cols, next)) {
      result.push(next);
    }
  }
  return result;
}

/**
 * Returns the ordered footprint of a LockedLongTunnel:
 * - index 0: mouthPos (front locked shutter)
 * - index 1..length-2: middle body cells
 * - index length-1: tailPos (becomes single_tunnel after unlock)
 */
export function getLongTunnelCells(tunnel: LockedLongTunnel): GridPos[] {
  const backDir = OPPOSITE_DIR[tunnel.direction];
  const cells: GridPos[] = [];
  for (let i = 0; i < tunnel.length; i++) {
    cells.push(stepPos(tunnel.mouthPos, backDir, i));
  }
  return cells;
}

/**
 * Builds a fast lookup map from "row,col" -> { tunnel, segmentIndex }.
 */
export function buildLockedTunnelMap(
  lockedTunnels: LockedLongTunnel[],
): Map<string, { tunnel: LockedLongTunnel; segmentIndex: number }> {
  const map = new Map<string, { tunnel: LockedLongTunnel; segmentIndex: number }>();
  for (const tunnel of lockedTunnels) {
    const footprint = getLongTunnelCells(tunnel);
    footprint.forEach((p, idx) => {
      map.set(posKey(p), { tunnel, segmentIndex: idx });
    });
  }
  return map;
}

export function cloneCells(cells: CellEntity[][]): CellEntity[][] {
  return cells.map((row) =>
    row.map((cell) => {
      if (cell.kind === 'single_tunnel') {
        const rawQueue = Array.isArray(cell.queue) ? cell.queue : [];
        return {
          ...cell,
          queue: rawQueue.map((item) =>
            typeof item === 'string' ? { color: item } : { ...item },
          ),
        };
      }
      return { ...cell };
    }),
  );
}

export function cloneLockedTunnels(tunnels: LockedLongTunnel[]): LockedLongTunnel[] {
  const safe = Array.isArray(tunnels) ? tunnels : [];
  return safe.map((t) => ({
    ...t,
    mouthPos: { ...t.mouthPos },
    bodyCars: (Array.isArray(t.bodyCars) ? t.bodyCars : []).map((b) =>
      typeof b === 'string' ? { kind: 'car' as const, color: b } : { ...b },
    ),
    tailQueue: (Array.isArray(t.tailQueue) ? t.tailQueue : []).map((q) =>
      typeof q === 'string' ? { color: q } : { ...q },
    ),
  }));
}

export function cloneLevel(level: LevelDefinition): LevelDefinition {
  return {
    ...level,
    cells: cloneCells(level.cells),
    lockedTunnels: cloneLockedTunnels(level.lockedTunnels),
    boosters: { ...level.boosters },
  };
}

export function createEmptyGrid(rows: number, cols: number): CellEntity[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, (): CellEntity => ({ kind: 'empty' })),
  );
}

export function createBlankLevel(
  id: string,
  name: string,
  rows = 7,
  cols = 7,
): LevelDefinition {
  const clampedRows = Math.max(MIN_GRID_SIZE, Math.min(MAX_GRID_SIZE, rows));
  const clampedCols = Math.max(MIN_GRID_SIZE, Math.min(MAX_GRID_SIZE, cols));
  return {
    schemaVersion: 1,
    id,
    name,
    rows: clampedRows,
    cols: clampedCols,
    cells: createEmptyGrid(clampedRows, clampedCols),
    lockedTunnels: [],
    boosters: {
      undo: 3,
      shuffle: 3,
      pushOut: 3,
      magnet: 3,
      unlimitedInPlaytest: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function canPlaceLongTunnel(
  level: LevelDefinition,
  candidate: LockedLongTunnel,
  ignoreTunnelId?: string,
): boolean {
  if (candidate.length < 2) return false;
  const footprint = getLongTunnelCells(candidate);
  for (const pos of footprint) {
    if (!inBounds(level.rows, level.cols, pos)) return false;
  }
  const existingMap = buildLockedTunnelMap(
    level.lockedTunnels.filter((t) => t.id !== ignoreTunnelId),
  );
  for (const pos of footprint) {
    if (existingMap.has(posKey(pos))) return false;
  }
  return true;
}

/**
 * Places a cell entity cleanly, removing any locked tunnel that occupied that cell.
 */
export function setCellEntity(
  level: LevelDefinition,
  pos: GridPos,
  entity: CellEntity,
): LevelDefinition {
  if (!inBounds(level.rows, level.cols, pos)) return level;
  const next = cloneLevel(level);
  const key = posKey(pos);
  const tunnelMap = buildLockedTunnelMap(next.lockedTunnels);
  const hit = tunnelMap.get(key);
  if (hit) {
    next.lockedTunnels = next.lockedTunnels.filter((t) => t.id !== hit.tunnel.id);
  }
  next.cells[pos.row][pos.col] = entity;
  next.updatedAt = new Date().toISOString();
  return next;
}

/**
 * Places or replaces a LockedLongTunnel, clearing underlying cells in its footprint.
 */
export function upsertLongTunnel(
  level: LevelDefinition,
  tunnel: LockedLongTunnel,
): LevelDefinition | null {
  if (!canPlaceLongTunnel(level, tunnel, tunnel.id)) return null;
  const next = cloneLevel(level);
  next.lockedTunnels = next.lockedTunnels.filter((t) => t.id !== tunnel.id);
  const footprint = getLongTunnelCells(tunnel);
  for (const p of footprint) {
    next.cells[p.row][p.col] = { kind: 'empty' };
  }
  next.lockedTunnels.push({
    ...tunnel,
    mouthPos: { ...tunnel.mouthPos },
    bodyCars: tunnel.bodyCars.map((b) => ({ ...b })),
    tailQueue: tunnel.tailQueue.map((q) => ({ ...q })),
  });
  next.updatedAt = new Date().toISOString();
  return next;
}

export function resizeLevel(
  level: LevelDefinition,
  newRows: number,
  newCols: number,
): LevelDefinition {
  const rows = Math.max(MIN_GRID_SIZE, Math.min(MAX_GRID_SIZE, Math.round(newRows)));
  const cols = Math.max(MIN_GRID_SIZE, Math.min(MAX_GRID_SIZE, Math.round(newCols)));
  const nextCells = createEmptyGrid(rows, cols);
  for (let r = 0; r < Math.min(rows, level.rows); r++) {
    for (let c = 0; c < Math.min(cols, level.cols); c++) {
      const cell = level.cells[r][c];
      nextCells[r][c] =
        cell.kind === 'single_tunnel'
          ? { ...cell, queue: cell.queue.map((q) => ({ ...q })) }
          : { ...cell };
    }
  }
  // Keep only locked tunnels whose full footprint stays inside new bounds
  const nextTunnels = cloneLockedTunnels(level.lockedTunnels).filter((t) =>
    getLongTunnelCells(t).every((p) => inBounds(rows, cols, p)),
  );
  return {
    ...level,
    rows,
    cols,
    cells: nextCells,
    lockedTunnels: nextTunnels,
    updatedAt: new Date().toISOString(),
  };
}
