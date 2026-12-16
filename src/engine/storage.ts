import { CAR_COLORS, TUNNEL_DIRECTIONS } from '../assets/spriteCatalog';
import { cloneLevel } from './grid';
import {
  type CarColor,
  type CellEntity,
  type Direction,
  type LevelDefinition,
  type LockedLongTunnel,
  MAX_GRID_SIZE,
  MIN_GRID_SIZE,
} from './types';

export const STORAGE_KEY = 'carmatch_demo_saved_levels_v1';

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

function isValidCell(v: unknown): v is CellEntity {
  if (!v || typeof v !== 'object') return false;
  const obj = v as Record<string, unknown>;
  switch (obj.kind) {
    case 'empty':
    case 'wall':
      return true;
    case 'car':
      return (
        typeof obj.id === 'string' &&
        isCarColor(obj.color) &&
        (obj.keyColor === undefined || isCarColor(obj.keyColor))
      );
    case 'blind_box':
      return (
        typeof obj.id === 'string' &&
        (obj.hiddenColor === null || isCarColor(obj.hiddenColor)) &&
        (obj.hiddenKeyColor === undefined || isCarColor(obj.hiddenKeyColor))
      );
    case 'single_tunnel':
      return (
        typeof obj.id === 'string' &&
        isDirection(obj.direction) &&
        Array.isArray(obj.queue) &&
        obj.queue.every(isCarColor)
      );
    default:
      return false;
  }
}

function isValidLockedTunnel(v: unknown): v is LockedLongTunnel {
  if (!v || typeof v !== 'object') return false;
  const t = v as Record<string, unknown>;
  const mouth = t.mouthPos as Record<string, unknown> | undefined;
  return (
    typeof t.id === 'string' &&
    isCarColor(t.color) &&
    isDirection(t.direction) &&
    !!mouth &&
    typeof mouth.row === 'number' &&
    typeof mouth.col === 'number' &&
    typeof t.length === 'number' &&
    t.length >= 2 &&
    Array.isArray(t.bodyCars) &&
    t.bodyCars.length === t.length - 1 &&
    t.bodyCars.every(isCarColor) &&
    Array.isArray(t.tailQueue) &&
    t.tailQueue.every(isCarColor)
  );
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
    return { ok: false, error: 'Phiên bản schema màn chơi không được hỗ trợ (cần schemaVersion: 1).' };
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

  if (
    !Array.isArray(obj.cells) ||
    obj.cells.length !== obj.rows ||
    !obj.cells.every(
      (row) => Array.isArray(row) && row.length === obj.cols && row.every(isValidCell),
    )
  ) {
    return { ok: false, error: 'Cấu trúc lưới cells không khớp với kích thước M × N.' };
  }

  if (!Array.isArray(obj.lockedTunnels) || !obj.lockedTunnels.every(isValidLockedTunnel)) {
    return { ok: false, error: 'Dữ liệu hầm dài có khóa (lockedTunnels) không hợp lệ.' };
  }

  const boostersRaw = (obj.boosters ?? {}) as Record<string, unknown>;
  const level: LevelDefinition = {
    schemaVersion: 1,
    id: obj.id,
    name: obj.name.trim() || 'Màn chưa đặt tên',
    rows: obj.rows,
    cols: obj.cols,
    cells: obj.cells as CellEntity[][],
    lockedTunnels: obj.lockedTunnels as LockedLongTunnel[],
    boosters: {
      undo: typeof boostersRaw.undo === 'number' ? Math.max(0, boostersRaw.undo) : 3,
      shuffle: typeof boostersRaw.shuffle === 'number' ? Math.max(0, boostersRaw.shuffle) : 3,
      pushOut: typeof boostersRaw.pushOut === 'number' ? Math.max(0, boostersRaw.pushOut) : 3,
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
