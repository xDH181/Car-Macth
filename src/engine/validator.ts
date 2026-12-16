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

  let unassignedBlindBoxes = 0;
  const unassignedPositions: GridPos[] = [];
  const availableKeyColors = new Set<CarColor>();
  const lockedTunnelColors = new Map<CarColor, GridPos[]>();
  const lockedMap = buildLockedTunnelMap(level.lockedTunnels);
  const issues: ValidationIssue[] = [];

  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      const cell = level.cells[r][c];
      if (cell.kind === 'car') {
        colorCounts[cell.color].onBoard++;
        if (cell.keyColor) availableKeyColors.add(cell.keyColor);
      } else if (cell.kind === 'blind_box') {
        if (cell.hiddenColor) {
          colorCounts[cell.hiddenColor].blindBoxes++;
        } else {
          unassignedBlindBoxes++;
          unassignedPositions.push({ row: r, col: c });
        }
        if (cell.hiddenKeyColor) availableKeyColors.add(cell.hiddenKeyColor);
      } else if (cell.kind === 'single_tunnel') {
        for (const qColor of cell.queue) {
          colorCounts[qColor].singleTunnels++;
        }
        if (cell.queue.length > 0) {
          const exitPos = stepPos({ row: r, col: c }, cell.direction);
          const exitBlocked =
            !inBounds(level.rows, level.cols, exitPos) ||
            level.cells[exitPos.row][exitPos.col].kind === 'wall' ||
            level.cells[exitPos.row][exitPos.col].kind === 'single_tunnel' ||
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

  for (const tunnel of level.lockedTunnels) {
    const existing = lockedTunnelColors.get(tunnel.color) ?? [];
    existing.push(tunnel.mouthPos);
    lockedTunnelColors.set(tunnel.color, existing);

    for (const bc of tunnel.bodyCars) {
      colorCounts[bc].lockedTunnels++;
    }
    for (const tc of tunnel.tailQueue) {
      colorCounts[tc].lockedTunnels++;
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

  // Check key <-> locked long tunnel pairing
  for (const [color, positions] of lockedTunnelColors.entries()) {
    if (!availableKeyColors.has(color)) {
      issues.push({
        severity: 'error',
        code: 'MISSING_KEY_FOR_TUNNEL',
        color,
        messageVi: `Hầm dài có khóa màu ${COLOR_META[color].labelVi} thiếu xe cầm Chìa khóa màu ${COLOR_META[color].labelVi}.`,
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
      messageVi: 'Không có chiếc xe nào mở mắt ở lượt đầu (mọi xe đều bị chặn đường ra lối thoát phía dưới).',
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
 * and, if requested (`adjustHiddenQueues`), adjusts blind boxes / tunnel queues so every
 * color total becomes divisible by 3.
 */
export function autoBalanceLevel(
  level: LevelDefinition,
  options?: { rng?: () => number; adjustAssignedHidden?: boolean },
): LevelDefinition {
  const rng = options?.rng ?? (() => 0.5);
  const next = cloneLevel(level);
  const report = validateLevel(next);

  // Collect colors currently used on the map (fallback to first 3 standard colors)
  const activeColors = CAR_COLORS.filter((c) => report.colorCounts[c].total > 0);
  const palette: CarColor[] =
    activeColors.length > 0 ? activeColors : ['red', 'yellow', 'blue'];

  // Gather all unassigned blind box slots
  const unassignedSlots: GridPos[] = [];
  for (let r = 0; r < next.rows; r++) {
    for (let c = 0; c < next.cols; c++) {
      const cell = next.cells[r][c];
      if (cell.kind === 'blind_box' && cell.hiddenColor === null) {
        unassignedSlots.push({ row: r, col: c });
      }
    }
  }

  // Build fill list: first satisfy deficits (3 - remainder) of active colors
  const fillColors: CarColor[] = [];
  for (const color of palette) {
    const rem = report.colorCounts[color].remainder;
    if (rem > 0) {
      const need = 3 - rem;
      for (let i = 0; i < need; i++) fillColors.push(color);
    }
  }

  // If more unassigned slots remain, add balanced triplets cycling through palette
  let paletteIdx = 0;
  while (fillColors.length < unassignedSlots.length) {
    const color = palette[paletteIdx % palette.length];
    paletteIdx++;
    for (let k = 0; k < 3 && fillColors.length < unassignedSlots.length; k++) {
      fillColors.push(color);
    }
  }

  // Shuffle fillColors lightly with rng so blind box colors aren't trivially grouped
  for (let i = fillColors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [fillColors[i], fillColors[j]] = [fillColors[j], fillColors[i]];
  }

  for (let i = 0; i < unassignedSlots.length; i++) {
    const pos = unassignedSlots[i];
    const cell = next.cells[pos.row][pos.col];
    if (cell.kind === 'blind_box') {
      cell.hiddenColor = fillColors[i];
    }
  }

  // Optional pass: if `adjustAssignedHidden` is true and any color still has remainder != 0,
  // recolor assigned blind boxes / tunnel queues to balance totals to multiples of 3.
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
              get: () => cell.queue[idx],
              set: (col) => {
                cell.queue[idx] = col;
              },
            });
          }
        }
      }
    }
    for (const tunnel of next.lockedTunnels) {
      for (let bi = 0; bi < tunnel.bodyCars.length; bi++) {
        const idx = bi;
        mutableRefs.push({
          get: () => tunnel.bodyCars[idx],
          set: (col) => {
            tunnel.bodyCars[idx] = col;
          },
        });
      }
      for (let ti = 0; ti < tunnel.tailQueue.length; ti++) {
        const idx = ti;
        mutableRefs.push({
          get: () => tunnel.tailQueue[idx],
          set: (col) => {
            tunnel.tailQueue[idx] = col;
          },
        });
      }
    }

    const counts = Object.fromEntries(
      CAR_COLORS.map((c) => [c, afterFill.colorCounts[c].total]),
    ) as Record<CarColor, number>;

    // Greedy transfer from colors with excess (rem === 1 or 2) to colors needing 1 or 2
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
      // If two colors have rem === 2 and another has rem === 2 -> shift one into another? No, 2+2=4 -> 3+1.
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
