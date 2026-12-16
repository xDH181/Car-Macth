import { CAR_COLORS, TUNNEL_DIRECTIONS } from '../assets/spriteCatalog';
import { cloneLevel } from './grid';
import {
  type CarColor,
  type CellEntity,
  type Direction,
  type LevelDefinition,
  type LockedLongTunnel,
  type LongTunnelBodyItem,
  MAX_GRID_SIZE,
  MIN_GRID_SIZE,
  type TunnelCarItem,
} from './types';

export const STORAGE_KEY = 'carmatch_demo_saved_levels_v1';
export const ACTIVE_LEVEL_STORAGE_KEY = 'carmatch_demo_active_level_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const VALID_COLORS = new Set<string>(CAR_COLORS);
const VALID_DIRS = new Set<string>(TUNNEL_DIRECTIONS);

function isCarColor(v: unknown): v is CarColor {
  return typeof v === 'string' && VALID_COLORS.has(v);
}

function isDirection(v: unknown): v is Direction {
  return typeof v === 'string' && VALID_DIRS.has(v);
}

/** Accepts either new `{ color, keyColor? }` or legacy plain `CarColor` string */
function parseTunnelCarItem(v: unknown): TunnelCarItem | null {
  if (isCarColor(v)) {
    return { color: v };
  }
  if (!v || typeof v !== 'object') return null;
  const obj = v as Record<string, unknown>;
  if (!isCarColor(obj.color)) return null;
  if (obj.keyColor !== undefined && !isCarColor(obj.keyColor)) return null;
  return {
    color: obj.color,
    keyColor: obj.keyColor,
  };
}

/** Accepts new `LongTunnelBodyItem` (car or blind_box) or legacy plain `CarColor` string */
function parseLongTunnelBodyItem(v: unknown): LongTunnelBodyItem | null {
  if (isCarColor(v)) {
    return { kind: 'car', color: v };
  }
  if (!v || typeof v !== 'object') return null;
  const obj = v as Record<string, unknown>;
  if (obj.kind === 'car') {
    if (!isCarColor(obj.color)) return null;
    if (obj.keyColor !== undefined && !isCarColor(obj.keyColor)) return null;
    return { kind: 'car', color: obj.color, keyColor: obj.keyColor };
  }
  if (obj.kind === 'blind_box') {
    if (obj.hiddenColor !== null && !isCarColor(obj.hiddenColor)) return null;
    if (obj.hiddenKeyColor !== undefined && !isCarColor(obj.hiddenKeyColor)) return null;
    return {
      kind: 'blind_box',
      hiddenColor: obj.hiddenColor,
      hiddenKeyColor: obj.hiddenKeyColor,
    };
  }
  return null;
}

function parseCell(v: unknown): CellEntity | null {
  if (!v || typeof v !== 'object') return null;
  const obj = v as Record<string, unknown>;
  switch (obj.kind) {
    case 'empty':
      return { kind: 'empty' };
    case 'wall':
      return { kind: 'wall' };
    case 'car':
      if (
        typeof obj.id !== 'string' ||
        !isCarColor(obj.color) ||
        (obj.keyColor !== undefined && !isCarColor(obj.keyColor))
      ) {
        return null;
      }
      return { kind: 'car', id: obj.id, color: obj.color, keyColor: obj.keyColor };
    case 'blind_box':
      if (
        typeof obj.id !== 'string' ||
        (obj.hiddenColor !== null && !isCarColor(obj.hiddenColor)) ||
        (obj.hiddenKeyColor !== undefined && !isCarColor(obj.hiddenKeyColor))
      ) {
        return null;
      }
      return {
        kind: 'blind_box',
        id: obj.id,
        hiddenColor: obj.hiddenColor,
        hiddenKeyColor: obj.hiddenKeyColor,
      };
    case 'single_tunnel': {
      if (
        typeof obj.id !== 'string' ||
        !isDirection(obj.direction) ||
        !Array.isArray(obj.queue)
      ) {
        return null;
      }
      const parsedQueue: TunnelCarItem[] = [];
      for (const item of obj.queue) {
        const parsed = parseTunnelCarItem(item);
        if (!parsed) return null;
        parsedQueue.push(parsed);
      }
      return {
        kind: 'single_tunnel',
        id: obj.id,
        direction: obj.direction,
        queue: parsedQueue,
      };
    }
    default:
      return null;
  }
}

function parseLockedTunnel(v: unknown): LockedLongTunnel | null {
  if (!v || typeof v !== 'object') return null;
  const t = v as Record<string, unknown>;
  const mouth = t.mouthPos as Record<string, unknown> | undefined;
  if (
    typeof t.id !== 'string' ||
    !isCarColor(t.color) ||
    !isDirection(t.direction) ||
    !mouth ||
    typeof mouth.row !== 'number' ||
    typeof mouth.col !== 'number' ||
    typeof t.length !== 'number' ||
    t.length < 2 ||
    !Array.isArray(t.bodyCars) ||
    t.bodyCars.length !== t.length - 1 ||
    !Array.isArray(t.tailQueue)
  ) {
    return null;
  }

  const bodyCars: LongTunnelBodyItem[] = [];
  for (const b of t.bodyCars) {
    const parsed = parseLongTunnelBodyItem(b);
    if (!parsed) return null;
    bodyCars.push(parsed);
  }
  const tailQueue: TunnelCarItem[] = [];
  for (const q of t.tailQueue) {
    const parsed = parseTunnelCarItem(q);
    if (!parsed) return null;
    tailQueue.push(parsed);
  }

  return {
    id: t.id,
    color: t.color,
    direction: t.direction,
    mouthPos: { row: mouth.row, col: mouth.col },
    length: t.length,
    bodyCars,
    tailQueue,
  };
}

export function serializeLevelJson(level: LevelDefinition): string {
  return JSON.stringify(level, null, 2);
}

export function parseLevelJson(
  raw: string,
): { ok: true; level: LevelDefinition } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'File JSON không hợp lệ (lỗi cú pháp).' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Dữ liệu JSON phải là một đối tượng màn chơi.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    return {
      ok: false,
      error: 'Phiên bản schema màn chơi không được hỗ trợ (cần schemaVersion: 1).',
    };
  }
  if (typeof obj.id !== 'string' || typeof obj.name !== 'string') {
    return { ok: false, error: 'Thiếu id hoặc tên màn chơi.' };
  }
  if (
    typeof obj.rows !== 'number' ||
    typeof obj.cols !== 'number' ||
    obj.rows < MIN_GRID_SIZE ||
    obj.rows > MAX_GRID_SIZE ||
    obj.cols < MIN_GRID_SIZE ||
    obj.cols > MAX_GRID_SIZE
  ) {
    return {
      ok: false,
      error: `Kích thước bản đồ phải nằm trong khoảng ${MIN_GRID_SIZE}×${MIN_GRID_SIZE} đến ${MAX_GRID_SIZE}×${MAX_GRID_SIZE}.`,
    };
  }

  if (!Array.isArray(obj.cells) || obj.cells.length !== obj.rows) {
    return { ok: false, error: 'Cấu trúc lưới cells không khớp với kích thước M × N.' };
  }

  const parsedCells: CellEntity[][] = [];
  for (const row of obj.cells) {
    if (!Array.isArray(row) || row.length !== obj.cols) {
      return { ok: false, error: 'Cấu trúc lưới cells không khớp với kích thước M × N.' };
    }
    const parsedRow: CellEntity[] = [];
    for (const c of row) {
      const cell = parseCell(c);
      if (!cell) {
        return { ok: false, error: 'Có phần tử không hợp lệ trong lưới cells.' };
      }
      parsedRow.push(cell);
    }
    parsedCells.push(parsedRow);
  }

  if (!Array.isArray(obj.lockedTunnels)) {
    return { ok: false, error: 'Dữ liệu hầm dài có khóa (lockedTunnels) không hợp lệ.' };
  }
  const parsedTunnels: LockedLongTunnel[] = [];
  for (const t of obj.lockedTunnels) {
    const tunnel = parseLockedTunnel(t);
    if (!tunnel) {
      return { ok: false, error: 'Dữ liệu hầm dài có khóa (lockedTunnels) không hợp lệ.' };
    }
    parsedTunnels.push(tunnel);
  }

  const boostersRaw = (obj.boosters ?? {}) as Record<string, unknown>;
  const level: LevelDefinition = {
    schemaVersion: 1,
    id: obj.id,
    name: obj.name.trim() || 'Màn chưa đặt tên',
    rows: obj.rows,
    cols: obj.cols,
    cells: parsedCells,
    lockedTunnels: parsedTunnels,
    boosters: {
      undo: typeof boostersRaw.undo === 'number' ? Math.max(0, boostersRaw.undo) : 3,
      shuffle:
        typeof boostersRaw.shuffle === 'number' ? Math.max(0, boostersRaw.shuffle) : 3,
      pushOut:
        typeof boostersRaw.pushOut === 'number' ? Math.max(0, boostersRaw.pushOut) : 3,
      magnet: typeof boostersRaw.magnet === 'number' ? Math.max(0, boostersRaw.magnet) : 3,
      unlimitedInPlaytest: Boolean(boostersRaw.unlimitedInPlaytest),
    },
    updatedAt:
      typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };

  return { ok: true, level: cloneLevel(level) };
}

function getDefaultStorage(): StorageLike | null {
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    return globalThis.localStorage;
  }
  return null;
}

export function loadSavedLevels(storage?: StorageLike): LevelDefinition[] {
  const store = storage ?? getDefaultStorage();
  if (!store) return [];
  const raw = store.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const valid: LevelDefinition[] = [];
    for (const item of arr) {
      const res = parseLevelJson(JSON.stringify(item));
      if (res.ok) valid.push(res.level);
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveLevelToStorage(
  level: LevelDefinition,
  storage?: StorageLike,
): LevelDefinition[] {
  const store = storage ?? getDefaultStorage();
  const list = loadSavedLevels(store ?? undefined);
  const copy = cloneLevel(level);
  copy.updatedAt = new Date().toISOString();

  const existingIdx = list.findIndex((l) => l.id === copy.id);
  if (existingIdx >= 0) {
    list[existingIdx] = copy;
  } else {
    list.unshift(copy);
  }
  store?.setItem(STORAGE_KEY, JSON.stringify(list));
  return list;
}

export function deleteSavedLevel(
  levelId: string,
  storage?: StorageLike,
): LevelDefinition[] {
  const store = storage ?? getDefaultStorage();
  const list = loadSavedLevels(store ?? undefined).filter((l) => l.id !== levelId);
  store?.setItem(STORAGE_KEY, JSON.stringify(list));
  return list;
}

export function loadLastActiveLevel(storage?: StorageLike): LevelDefinition | null {
  const store = storage ?? getDefaultStorage();
  if (!store) return null;
  const raw = store.getItem(ACTIVE_LEVEL_STORAGE_KEY);
  if (!raw) return null;
  const parsed = parseLevelJson(raw);
  return parsed.ok ? parsed.level : null;
}

export function saveLastActiveLevel(
  level: LevelDefinition,
  storage?: StorageLike,
): void {
  const store = storage ?? getDefaultStorage();
  if (!store) return;
  try {
    store.setItem(ACTIVE_LEVEL_STORAGE_KEY, JSON.stringify(level));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
