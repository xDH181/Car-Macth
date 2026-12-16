import { CAR_COLORS, COLOR_META } from '../assets/spriteCatalog';
import {
  buildLockedTunnelMap,
  cloneLevel,
  inBounds,
  posKey,
  stepPos,
} from './grid';
import { getOpenCarPositions } from './pathfinding';
import type {
  CarColor,
  ColorCountBreakdown,
  GridPos,
  LevelDefinition,
  ValidationIssue,
  ValidationReport,
} from './types';

function emptyBreakdown(): ColorCountBreakdown {
  return {
    onBoard: 0,
    blindBoxes: 0,
    singleTunnels: 0,
    lockedTunnels: 0,
    total: 0,
    remainder: 0,
  };
}

export function validateLevel(level: LevelDefinition): ValidationReport {
  const colorCounts = Object.fromEntries(
    CAR_COLORS.map((c) => [c, emptyBreakdown()]),
  ) as Record<CarColor, ColorCountBreakdown>;

  const isKnownColor = (v: unknown): v is CarColor =>
    typeof v === 'string' && Object.prototype.hasOwnProperty.call(colorCounts, v);

  let unassignedBlindBoxes = 0;
  const unassignedPositions: GridPos[] = [];

  /** Keys available anywhere (board, blind boxes, single tunnels, or inside another locked tunnel) */
  const availableKeyColors = new Set<CarColor>();
  /** Keys available OUTSIDE a locked tunnel of the same color (to detect self-locked deadlocks) */
  const externalKeyColors = new Map<CarColor, Set<string>>(); // keyColor -> set of source tags
  const addKeySource = (keyColor: CarColor, sourceTag: string) => {
    availableKeyColors.add(keyColor);
    const set = externalKeyColors.get(keyColor) ?? new Set<string>();
    set.add(sourceTag);
    externalKeyColors.set(keyColor, set);
  };

  const safeLockedTunnels = Array.isArray(level.lockedTunnels) ? level.lockedTunnels : [];
  const lockedTunnelColors = new Map<CarColor, GridPos[]>();
  const lockedMap = buildLockedTunnelMap(safeLockedTunnels);
  const issues: ValidationIssue[] = [];

  for (let r = 0; r < level.rows; r++) {
    const rowArr = level.cells?.[r];
    if (!Array.isArray(rowArr)) continue;
    for (let c = 0; c < level.cols; c++) {
      const cell = rowArr[c];
      if (!cell) continue;
      if (cell.kind === 'car') {
        if (isKnownColor(cell.color)) colorCounts[cell.color].onBoard++;
        if (isKnownColor(cell.keyColor)) addKeySource(cell.keyColor, 'board');
      } else if (cell.kind === 'blind_box') {
        if (isKnownColor(cell.hiddenColor)) {
          colorCounts[cell.hiddenColor].blindBoxes++;
        } else {
          unassignedBlindBoxes++;
          unassignedPositions.push({ row: r, col: c });
        }
        if (isKnownColor(cell.hiddenKeyColor)) addKeySource(cell.hiddenKeyColor, 'board');
      } else if (cell.kind === 'single_tunnel') {
        const queue = Array.isArray(cell.queue) ? cell.queue : [];
        for (const rawItem of queue) {
          // Defensive: supports both new `{ color, keyColor? }` and legacy plain string items
          const itemColor =
            typeof rawItem === 'string' ? rawItem : (rawItem as { color?: unknown })?.color;
          const itemKey =
            typeof rawItem === 'object' && rawItem !== null
              ? (rawItem as { keyColor?: unknown }).keyColor
              : undefined;
          if (isKnownColor(itemColor)) colorCounts[itemColor].singleTunnels++;
          if (isKnownColor(itemKey)) addKeySource(itemKey, 'board');
        }
        if (queue.length > 0) {
          const exitPos = stepPos({ row: r, col: c }, cell.direction);
          const exitBlocked =
            !inBounds(level.rows, level.cols, exitPos) ||
            level.cells[exitPos.row]?.[exitPos.col]?.kind === 'wall' ||
            level.cells[exitPos.row]?.[exitPos.col]?.kind === 'single_tunnel' ||
            lockedMap.has(posKey(exitPos));
          if (exitBlocked) {
            issues.push({
              severity: 'error',
              code: 'TUNNEL_EXIT_BLOCKED',
              messageVi: `Hầm đơn tại (${r + 1}, ${c + 1}) có cửa ra hướng "${cell.direction}" bị chặn cố định hoặc ngoài bản đồ.`,
              positions: [{ row: r, col: c }],
            });
          }
        }
      }
    }
  }

  for (const tunnel of safeLockedTunnels) {
    if (!isKnownColor(tunnel.color)) continue;
    const existing = lockedTunnelColors.get(tunnel.color) ?? [];
    existing.push(tunnel.mouthPos);
    lockedTunnelColors.set(tunnel.color, existing);

    const tunnelSource = `locked:${tunnel.color}`;
    const bodyCars: unknown[] = Array.isArray(tunnel.bodyCars) ? tunnel.bodyCars : [];
    for (const rawBody of bodyCars) {
      // Defensive: supports legacy string `'red'`, `{ kind: 'car', ... }`, and `{ kind: 'blind_box', ... }`
      if (typeof rawBody === 'string') {
        if (isKnownColor(rawBody)) colorCounts[rawBody].lockedTunnels++;
      } else if (rawBody && typeof rawBody === 'object') {
        const bObj = rawBody as {
          kind?: unknown;
          color?: unknown;
          keyColor?: unknown;
          hiddenColor?: unknown;
          hiddenKeyColor?: unknown;
        };
        if (bObj.kind === 'car') {
          if (isKnownColor(bObj.color)) colorCounts[bObj.color].lockedTunnels++;
          if (isKnownColor(bObj.keyColor)) addKeySource(bObj.keyColor, tunnelSource);
        } else if (bObj.kind === 'blind_box') {
          if (isKnownColor(bObj.hiddenColor)) {
            colorCounts[bObj.hiddenColor].lockedTunnels++;
          } else {
            unassignedBlindBoxes++;
            unassignedPositions.push(tunnel.mouthPos);
          }
          if (isKnownColor(bObj.hiddenKeyColor)) {
            addKeySource(bObj.hiddenKeyColor, tunnelSource);
          }
        }
      }
    }
    const tailQueue: unknown[] = Array.isArray(tunnel.tailQueue) ? tunnel.tailQueue : [];
    for (const rawTail of tailQueue) {
      const tailColor =
        typeof rawTail === 'string' ? rawTail : (rawTail as { color?: unknown })?.color;
      const tailKey =
        typeof rawTail === 'object' && rawTail !== null
          ? (rawTail as { keyColor?: unknown }).keyColor
          : undefined;
      if (isKnownColor(tailColor)) colorCounts[tailColor].lockedTunnels++;
      if (isKnownColor(tailKey)) addKeySource(tailKey, tunnelSource);
    }
  }

  let totalCars = unassignedBlindBoxes;
  for (const color of CAR_COLORS) {
    const b = colorCounts[color];
    b.total = b.onBoard + b.blindBoxes + b.singleTunnels + b.lockedTunnels;
    b.remainder = b.total % 3;
    totalCars += b.total;

    if (b.total > 0 && b.remainder !== 0) {
      const need = 3 - b.remainder;
      issues.push({
        severity: 'error',
        code: 'COLOR_NOT_DIVISIBLE_BY_3',
        color,
        messageVi: `Xe màu ${COLOR_META[color].labelVi} có ${b.total} chiếc (chưa chia hết cho 3, cần thêm ${need} hoặc bớt ${b.remainder}).`,
      });
    }
  }

  if (unassignedBlindBoxes > 0) {
    issues.push({
      severity: 'error',
      code: 'UNASSIGNED_BLIND_BOX',
      messageVi: `Còn ${unassignedBlindBoxes} Hộp mù chưa chỉ định màu. Hãy gán màu hoặc bấm "Tự sinh cân bằng ÷3".`,
      positions: unassignedPositions,
    });
  }

  // Check key <-> locked long tunnel pairing + self-lock detection
  for (const [color, positions] of lockedTunnelColors.entries()) {
    const sources = externalKeyColors.get(color);
    if (!sources || sources.size === 0) {
      issues.push({
        severity: 'error',
        code: 'MISSING_KEY_FOR_TUNNEL',
        color,
        messageVi: `Hầm dài có khóa màu ${COLOR_META[color].labelVi} thiếu xe cầm Chìa khóa màu ${COLOR_META[color].labelVi}.`,
        positions,
      });
    } else if (sources.size === 1 && sources.has(`locked:${color}`)) {
      issues.push({
        severity: 'error',
        code: 'SELF_LOCKED_KEY',
        color,
        messageVi: `Chìa khóa màu ${COLOR_META[color].labelVi} đang bị nhốt bên trong chính Hầm dài màu ${COLOR_META[color].labelVi} nên không thể mở khóa!`,
        positions,
      });
    }
  }
  for (const keyColor of availableKeyColors) {
    if (!lockedTunnelColors.has(keyColor)) {
      issues.push({
        severity: 'warning',
        code: 'UNUSED_KEY',
        color: keyColor,
        messageVi: `Có Chìa khóa màu ${COLOR_META[keyColor].labelVi} nhưng trên bản đồ chưa có Hầm dài khóa màu tương ứng.`,
      });
    }
  }

  const openCars = getOpenCarPositions(
    level.rows,
    level.cols,
    level.cells,
    level.lockedTunnels,
  );

  if (totalCars === 0) {
    issues.push({
      severity: 'error',
      code: 'EMPTY_LEVEL',
      messageVi: 'Bản đồ chưa có chiếc xe nào. Hãy đặt ít nhất 3 xe cùng màu để chơi thử.',
    });
  } else if (openCars.size === 0) {
    issues.push({
      severity: 'error',
      code: 'NO_OPEN_CARS_AT_START',
      messageVi:
        'Không có chiếc xe nào mở mắt ở lượt đầu (mọi xe đều bị chặn đường ra lối thoát phía dưới).',
    });
  }

  const isValid = !issues.some((i) => i.severity === 'error');

  return {
    isValid,
    totalCars,
    unassignedBlindBoxes,
    openCarsAtStart: openCars.size,
    colorCounts,
    issues,
  };
}

/**
 * Deterministically assigns colors to all unassigned blind boxes (`hiddenColor === null`)
 * on both the main grid AND inside Locked Long Tunnels, and optionally adjusts hidden
 * queues so every color total becomes divisible by 3.
 */
export function autoBalanceLevel(
  level: LevelDefinition,
  options?: { rng?: () => number; adjustAssignedHidden?: boolean },
): LevelDefinition {
  const rng = options?.rng ?? (() => 0.5);
  const next = cloneLevel(level);
  const report = validateLevel(next);

  const activeColors = CAR_COLORS.filter((c) => report.colorCounts[c].total > 0);
  const palette: CarColor[] =
    activeColors.length > 0 ? activeColors : ['red', 'yellow', 'blue'];

  // Gather all unassigned blind box slots (grid + inside locked long tunnels)
  const unassignedSetters: Array<(c: CarColor) => void> = [];
  for (let r = 0; r < next.rows; r++) {
    for (let c = 0; c < next.cols; c++) {
      const cell = next.cells[r][c];
      if (cell.kind === 'blind_box' && cell.hiddenColor === null) {
        unassignedSetters.push((col) => {
          cell.hiddenColor = col;
        });
      }
    }
  }
  for (const tunnel of next.lockedTunnels) {
    for (const item of tunnel.bodyCars) {
      if (item.kind === 'blind_box' && item.hiddenColor === null) {
        unassignedSetters.push((col) => {
          item.hiddenColor = col;
        });
      }
    }
  }

  const fillColors: CarColor[] = [];
  for (const color of palette) {
    const rem = report.colorCounts[color].remainder;
    if (rem > 0) {
      const need = 3 - rem;
      for (let i = 0; i < need; i++) fillColors.push(color);
    }
  }

  let paletteIdx = 0;
  while (fillColors.length < unassignedSetters.length) {
    const color = palette[paletteIdx % palette.length];
    paletteIdx++;
    for (let k = 0; k < 3 && fillColors.length < unassignedSetters.length; k++) {
      fillColors.push(color);
    }
  }

  for (let i = fillColors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [fillColors[i], fillColors[j]] = [fillColors[j], fillColors[i]];
  }

  for (let i = 0; i < unassignedSetters.length; i++) {
    unassignedSetters[i](fillColors[i]);
  }

  if (options?.adjustAssignedHidden) {
    const afterFill = validateLevel(next);
    const mutableRefs: Array<{ get: () => CarColor; set: (c: CarColor) => void }> = [];

    for (let r = 0; r < next.rows; r++) {
      for (let c = 0; c < next.cols; c++) {
        const cell = next.cells[r][c];
        if (cell.kind === 'blind_box' && cell.hiddenColor !== null) {
          mutableRefs.push({
            get: () => cell.hiddenColor!,
            set: (col) => {
              cell.hiddenColor = col;
            },
          });
        } else if (cell.kind === 'single_tunnel') {
          for (let qi = 0; qi < cell.queue.length; qi++) {
            const idx = qi;
            mutableRefs.push({
              get: () => cell.queue[idx].color,
              set: (col) => {
                cell.queue[idx].color = col;
              },
            });
          }
        }
      }
    }
    for (const tunnel of next.lockedTunnels) {
      for (let bi = 0; bi < tunnel.bodyCars.length; bi++) {
        const item = tunnel.bodyCars[bi];
        if (item.kind === 'car') {
          mutableRefs.push({
            get: () => item.color,
            set: (col) => {
              item.color = col;
            },
          });
        } else if (item.hiddenColor !== null) {
          mutableRefs.push({
            get: () => item.hiddenColor!,
            set: (col) => {
              item.hiddenColor = col;
            },
          });
        }
      }
      for (let ti = 0; ti < tunnel.tailQueue.length; ti++) {
        const idx = ti;
        mutableRefs.push({
          get: () => tunnel.tailQueue[idx].color,
          set: (col) => {
            tunnel.tailQueue[idx].color = col;
          },
        });
      }
    }

    const counts = Object.fromEntries(
      CAR_COLORS.map((c) => [c, afterFill.colorCounts[c].total]),
    ) as Record<CarColor, number>;

    for (let guard = 0; guard < 50; guard++) {
      const needers = CAR_COLORS.filter((c) => counts[c] % 3 === 2);
      const donors = CAR_COLORS.filter((c) => counts[c] % 3 === 1);
      if (needers.length > 0 && donors.length > 0) {
        const donor = donors[0];
        const needer = needers[0];
        const ref = mutableRefs.find((r) => r.get() === donor);
        if (!ref) break;
        ref.set(needer);
        counts[donor]--;
        counts[needer]++;
        continue;
      }
      const anyRem = CAR_COLORS.filter((c) => counts[c] % 3 !== 0);
      if (anyRem.length >= 2) {
        const donor = anyRem.find((c) => mutableRefs.some((r) => r.get() === c));
        const needer = anyRem.find((c) => c !== donor);
        if (!donor || !needer) break;
        const ref = mutableRefs.find((r) => r.get() === donor);
        if (!ref) break;
        ref.set(needer);
        counts[donor]--;
        counts[needer]++;
      } else {
        break;
      }
    }
  }

  next.updatedAt = new Date().toISOString();
  return next;
}
