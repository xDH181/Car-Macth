import type { LevelDefinition } from './types';

export type AttemptOutcome = 'won' | 'lost' | 'abandoned';

export interface BoosterUsageCounts {
  undo: number;
  shuffle: number;
  pushOut: number;
  magnet: number;
}

export interface PlayAttemptRecord {
  id: string;
  playerName: string;
  levelId: string;
  levelName: string;
  attemptNumber: number;
  outcome: AttemptOutcome;
  durationSeconds: number;
  movesCount: number;
  boosters: BoosterUsageCounts;
  totalBoostersUsed: number;
  createdAt: string;
}

export type NewPlayAttemptInput = Omit<PlayAttemptRecord, 'id' | 'totalBoostersUsed' | 'createdAt'>;

export interface OverallAnalyticsSummary {
  uniquePlayers: number;
  totalAttempts: number;
  wins: number;
  losses: number;
  abandoned: number;
  winRatePct: number;
  avgWinDurationSeconds: number;
  totalBoostersUsed: number;
  boostersBreakdown: BoosterUsageCounts;
}

export interface LevelAnalyticsSummary {
  levelId: string;
  levelName: string;
  uniquePlayers: number;
  totalAttempts: number;
  wins: number;
  losses: number;
  abandoned: number;
  winRatePct: number;
  avgDurationSeconds: number;
  avgWinDurationSeconds: number;
  avgBoostersPerAttempt: number;
  boostersBreakdown: BoosterUsageCounts;
}

export interface PlayerAnalyticsSummary {
  playerName: string;
  levelsPlayed: number;
  levelsCleared: number;
  totalAttempts: number;
  wins: number;
  losses: number;
  abandoned: number;
  winRatePct: number;
  totalDurationSeconds: number;
  totalBoostersUsed: number;
  boostersBreakdown: BoosterUsageCounts;
  lastPlayedAt: string;
}

export interface PlayerLevelStats {
  attempts: number;
  wins: number;
  losses: number;
  bestWinSeconds: number | null;
}

export function sumBoosters(b: BoosterUsageCounts): number {
  return b.undo + b.shuffle + b.pushOut + b.magnet;
}

export function emptyBoosters(): BoosterUsageCounts {
  return { undo: 0, shuffle: 0, pushOut: 0, magnet: 0 };
}

export function normalizePlayerName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function computeNextAttemptNumber(
  attempts: PlayAttemptRecord[],
  playerName: string,
  levelId: string,
): number {
  const target = normalizePlayerName(playerName).toLowerCase();
  let maxNum = 0;
  for (const a of attempts) {
    if (a.levelId === levelId && normalizePlayerName(a.playerName).toLowerCase() === target) {
      if (a.attemptNumber > maxNum) maxNum = a.attemptNumber;
    }
  }
  return maxNum + 1;
}

export function computePlayerLevelStats(
  attempts: PlayAttemptRecord[],
  playerName: string,
  levelId: string,
): PlayerLevelStats {
  const target = normalizePlayerName(playerName).toLowerCase();
  let total = 0;
  let wins = 0;
  let losses = 0;
  let bestWinSeconds: number | null = null;

  for (const a of attempts) {
    if (a.levelId !== levelId || normalizePlayerName(a.playerName).toLowerCase() !== target) {
      continue;
    }
    total++;
    if (a.outcome === 'won') {
      wins++;
      if (bestWinSeconds === null || a.durationSeconds < bestWinSeconds) {
        bestWinSeconds = a.durationSeconds;
      }
    } else {
      losses++;
    }
  }

  return { attempts: total, wins, losses, bestWinSeconds };
}

export function computeOverallAnalytics(attempts: PlayAttemptRecord[]): OverallAnalyticsSummary {
  const players = new Set<string>();
  const boosters = emptyBoosters();
  let wins = 0;
  let losses = 0;
  let abandoned = 0;
  let winDurationSum = 0;

  for (const a of attempts) {
    players.add(normalizePlayerName(a.playerName).toLowerCase());
    if (a.outcome === 'won') {
      wins++;
      winDurationSum += a.durationSeconds;
    } else if (a.outcome === 'lost') {
      losses++;
    } else {
      abandoned++;
    }
    boosters.undo += a.boosters.undo;
    boosters.shuffle += a.boosters.shuffle;
    boosters.pushOut += a.boosters.pushOut;
    boosters.magnet += a.boosters.magnet;
  }

  const totalAttempts = attempts.length;
  return {
    uniquePlayers: players.size,
    totalAttempts,
    wins,
    losses,
    abandoned,
    winRatePct: totalAttempts > 0 ? Math.round((wins / totalAttempts) * 100) : 0,
    avgWinDurationSeconds: wins > 0 ? Math.round(winDurationSum / wins) : 0,
    totalBoostersUsed: sumBoosters(boosters),
    boostersBreakdown: boosters,
  };
}

export function computeLevelAnalytics(
  attempts: PlayAttemptRecord[],
  knownLevels: Array<Pick<LevelDefinition, 'id' | 'name'>> = [],
): LevelAnalyticsSummary[] {
  const map = new Map<
    string,
    {
      levelId: string;
      levelName: string;
      players: Set<string>;
      wins: number;
      losses: number;
      abandoned: number;
      durationSum: number;
      winDurationSum: number;
      boosters: BoosterUsageCounts;
    }
  >();

  for (const lvl of knownLevels) {
    map.set(lvl.id, {
      levelId: lvl.id,
      levelName: lvl.name,
      players: new Set(),
      wins: 0,
      losses: 0,
      abandoned: 0,
      durationSum: 0,
      winDurationSum: 0,
      boosters: emptyBoosters(),
    });
  }

  for (const a of attempts) {
    let bucket = map.get(a.levelId);
    if (!bucket) {
      bucket = {
        levelId: a.levelId,
        levelName: a.levelName,
        players: new Set(),
        wins: 0,
        losses: 0,
        abandoned: 0,
        durationSum: 0,
        winDurationSum: 0,
        boosters: emptyBoosters(),
      };
      map.set(a.levelId, bucket);
    } else if (a.levelName) {
      bucket.levelName = a.levelName;
    }

    bucket.players.add(normalizePlayerName(a.playerName).toLowerCase());
    bucket.durationSum += a.durationSeconds;
    if (a.outcome === 'won') {
      bucket.wins++;
      bucket.winDurationSum += a.durationSeconds;
    } else if (a.outcome === 'lost') {
      bucket.losses++;
    } else {
      bucket.abandoned++;
    }
    bucket.boosters.undo += a.boosters.undo;
    bucket.boosters.shuffle += a.boosters.shuffle;
    bucket.boosters.pushOut += a.boosters.pushOut;
    bucket.boosters.magnet += a.boosters.magnet;
  }

  return Array.from(map.values())
    .map((b) => {
      const total = b.wins + b.losses + b.abandoned;
      const totalBoosters = sumBoosters(b.boosters);
      return {
        levelId: b.levelId,
        levelName: b.levelName,
        uniquePlayers: b.players.size,
        totalAttempts: total,
        wins: b.wins,
        losses: b.losses,
        abandoned: b.abandoned,
        winRatePct: total > 0 ? Math.round((b.wins / total) * 100) : 0,
        avgDurationSeconds: total > 0 ? Math.round(b.durationSum / total) : 0,
        avgWinDurationSeconds: b.wins > 0 ? Math.round(b.winDurationSum / b.wins) : 0,
        avgBoostersPerAttempt: total > 0 ? Number((totalBoosters / total).toFixed(1)) : 0,
        boostersBreakdown: b.boosters,
      };
    })
    .sort((a, b) => b.totalAttempts - a.totalAttempts);
}

export function computePlayerAnalytics(attempts: PlayAttemptRecord[]): PlayerAnalyticsSummary[] {
  const map = new Map<
    string,
    {
      displayName: string;
      levelsPlayed: Set<string>;
      levelsCleared: Set<string>;
      wins: number;
      losses: number;
      abandoned: number;
      totalDurationSeconds: number;
      boosters: BoosterUsageCounts;
      lastPlayedAt: string;
    }
  >();

  for (const a of attempts) {
    const key = normalizePlayerName(a.playerName).toLowerCase();
    let bucket = map.get(key);
    if (!bucket) {
      bucket = {
        displayName: normalizePlayerName(a.playerName),
        levelsPlayed: new Set(),
        levelsCleared: new Set(),
        wins: 0,
        losses: 0,
        abandoned: 0,
        totalDurationSeconds: 0,
        boosters: emptyBoosters(),
        lastPlayedAt: a.createdAt,
      };
      map.set(key, bucket);
    }

    bucket.levelsPlayed.add(a.levelId);
    bucket.totalDurationSeconds += a.durationSeconds;
    if (a.outcome === 'won') {
      bucket.wins++;
      bucket.levelsCleared.add(a.levelId);
    } else if (a.outcome === 'lost') {
      bucket.losses++;
    } else {
      bucket.abandoned++;
    }
    bucket.boosters.undo += a.boosters.undo;
    bucket.boosters.shuffle += a.boosters.shuffle;
    bucket.boosters.pushOut += a.boosters.pushOut;
    bucket.boosters.magnet += a.boosters.magnet;
    if (a.createdAt > bucket.lastPlayedAt) {
      bucket.lastPlayedAt = a.createdAt;
    }
  }

  return Array.from(map.values())
    .map((b) => {
      const total = b.wins + b.losses + b.abandoned;
      return {
        playerName: b.displayName,
        levelsPlayed: b.levelsPlayed.size,
        levelsCleared: b.levelsCleared.size,
        totalAttempts: total,
        wins: b.wins,
        losses: b.losses,
        abandoned: b.abandoned,
        winRatePct: total > 0 ? Math.round((b.wins / total) * 100) : 0,
        totalDurationSeconds: b.totalDurationSeconds,
        totalBoostersUsed: sumBoosters(b.boosters),
        boostersBreakdown: b.boosters,
        lastPlayedAt: b.lastPlayedAt,
      };
    })
    .sort((a, b) => b.lastPlayedAt.localeCompare(a.lastPlayedAt));
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAttemptsToCsv(attempts: PlayAttemptRecord[]): string {
  const header = [
    'Người chơi',
    'Mã màn',
    'Tên màn chơi',
    'Lần thử',
    'Kết quả',
    'Thời gian (giây)',
    'Số nước đi',
    'Undo',
    'Shuffle',
    'Đẩy 3 xe',
    'Nam châm',
    'Tổng trợ giúp',
    'Thời điểm',
  ];

  const outcomeVi: Record<AttemptOutcome, string> = {
    won: 'Thành công',
    lost: 'Thất bại',
    abandoned: 'Chơi lại / Bỏ dở',
  };

  const rows = attempts.map((a) =>
    [
      a.playerName,
      a.levelId,
      a.levelName,
      a.attemptNumber,
      outcomeVi[a.outcome],
      a.durationSeconds,
      a.movesCount,
      a.boosters.undo,
      a.boosters.shuffle,
      a.boosters.pushOut,
      a.boosters.magnet,
      a.totalBoostersUsed,
      a.createdAt,
    ]
      .map(csvEscape)
      .join(','),
  );

  // UTF-8 BOM so Microsoft Excel renders Vietnamese diacritics properly
  return '\uFEFF' + [header.map(csvEscape).join(','), ...rows].join('\r\n');
}
