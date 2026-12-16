import type { CarView } from '../assets/spriteCatalog';
import { buildLockedTunnelMap, getNeighbors4, inBounds, posKey } from './grid';
import type { CellEntity, GridPos, LockedLongTunnel } from './types';

function isWalkable(
  rows: number,
  cols: number,
  cells: CellEntity[][],
  lockedMap: Map<string, unknown>,
  pos: GridPos,
): boolean {
  if (!inBounds(rows, cols, pos)) return false;
  if (lockedMap.has(posKey(pos))) return false;
  return cells[pos.row][pos.col].kind === 'empty';
}

/**
 * Computes the set of all empty walkable cells that have an unobstructed
 * 4-directional path to the bottom exit edge (row === rows - 1).
 */
export function getExitReachableEmptyCells(
  rows: number,
  cols: number,
  cells: CellEntity[][],
  lockedTunnels: LockedLongTunnel[],
): Set<string> {
  const lockedMap = buildLockedTunnelMap(lockedTunnels);
  const visited = new Set<string>();
  const queue: GridPos[] = [];

  // Multi-source BFS seeded from every walkable cell on the bottom row
  const bottomRow = rows - 1;
  for (let c = 0; c < cols; c++) {
    const p = { row: bottomRow, col: c };
    if (isWalkable(rows, cols, cells, lockedMap, p)) {
      const k = posKey(p);
      visited.add(k);
      queue.push(p);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    for (const next of getNeighbors4(rows, cols, curr)) {
      const nk = posKey(next);
      if (!visited.has(nk) && isWalkable(rows, cols, cells, lockedMap, next)) {
        visited.add(nk);
        queue.push(next);
      }
    }
  }

  return visited;
}

/**
 * Returns the set of posKeys ("row,col") for all cars currently open-eyed (selectable).
 * A car is open-eyed iff:
 *   1. It sits on the bottom row (row === rows - 1), OR
 *   2. At least one of its 4 orthogonal neighbors is an empty cell reachable from the bottom exit.
 */
export function getOpenCarPositions(
  rows: number,
  cols: number,
  cells: CellEntity[][],
  lockedTunnels: LockedLongTunnel[],
): Set<string> {
  const exitEmpty = getExitReachableEmptyCells(rows, cols, cells, lockedTunnels);
  const openCars = new Set<string>();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells[r][c].kind !== 'car') continue;
      const p = { row: r, col: c };
      if (r === rows - 1) {
        openCars.add(posKey(p));
        continue;
      }
      for (const n of getNeighbors4(rows, cols, p)) {
        if (exitEmpty.has(posKey(n))) {
          openCars.add(posKey(p));
          break;
        }
      }
    }
  }

  return openCars;
}

/**
 * Finds the shortest 4-directional path from a car at `start` through walkable empty cells
 * out past the bottom exit row.
 * Returns null if `start` does not contain a car or has no exit path (closed eyes).
 * The returned path starts with `start` and ends at `{ row: rows, col: exitCol }`.
 */
export function findCarExitPath(
  rows: number,
  cols: number,
  cells: CellEntity[][],
  lockedTunnels: LockedLongTunnel[],
  start: GridPos,
): GridPos[] | null {
  if (!inBounds(rows, cols, start)) return null;
  if (cells[start.row][start.col].kind !== 'car') return null;

  // Directly on the bottom row: drives straight out!
  if (start.row === rows - 1) {
    return [start, { row: rows, col: start.col }];
  }

  const lockedMap = buildLockedTunnelMap(lockedTunnels);
  const parent = new Map<string, GridPos | null>();
  const startKey = posKey(start);
  parent.set(startKey, null);

  const queue: GridPos[] = [start];
  let head = 0;
  let exitCell: GridPos | null = null;

  while (head < queue.length) {
    const curr = queue[head++];
    for (const next of getNeighbors4(rows, cols, curr)) {
      const nk = posKey(next);
      if (parent.has(nk)) continue;
      if (!isWalkable(rows, cols, cells, lockedMap, next)) continue;
      parent.set(nk, curr);
      if (next.row === rows - 1) {
        exitCell = next;
        break;
      }
      queue.push(next);
    }
    if (exitCell) break;
  }

  if (!exitCell) return null;

  // Reconstruct path from start -> exitCell -> { row: rows, col: exitCell.col }
  const path: GridPos[] = [];
  let cursor: GridPos | null = exitCell;
  while (cursor) {
    path.push(cursor);
    cursor = parent.get(posKey(cursor)) ?? null;
  }
  path.reverse();
  path.push({ row: rows, col: exitCell.col });
  return path;
}

/**
 * Maps a movement step (from -> to) to the matching car sprite view.
 */
export function getStepCarView(from: GridPos, to: GridPos): CarView {
  if (to.col < from.col) return 'left';
  if (to.col > from.col) return 'right';
  return 'front-open';
}
