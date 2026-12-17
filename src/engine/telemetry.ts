import type { LevelDefinition } from './types';

export type AttemptOutcome = 'won' | 'lost' | 'abandoned';

export type LevelCategory = 'tutorial' | 'player_design' | 'ai_design';

export const LEVEL_CATEGORIES: readonly LevelCategory[] = [
  'tutorial',
  'player_design',
  'ai_design',
] as const;

export const LEVEL_CATEGORY_META: Record<
  LevelCategory,
  {
    label: string;
    badgeClass: string;
    pillActiveClass: string;
  }
> = {
  tutorial: {
    label: 'Tutorial',
    badgeClass: 'bg-slate-700/80 text-slate-200 border-slate-500/40',
    pillActiveClass: 'bg-slate-200 text-slate-950 shadow',
  },
  player_design: {
    label: 'Player Design',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    pillActiveClass: 'bg-sky-500 text-slate-950 shadow',
  },
  ai_design: {
    label: 'AI Design',
    badgeClass: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
    pillActiveClass: 'bg-violet-400 text-slate-950 shadow',
  },
};

/**
 * Classifies a level for the Player Portal:
 * - `tutorial`: built-in sample tutorial levels
 * - `ai_design`: custom levels whose name starts with `Gemini` or `GPT` (case-insensitive)
 * - `player_design`: custom levels designed by players (e.g. `DH181...` and other custom maps)
 */
export function classifyLevelCategory(name: string, isSample: boolean): LevelCategory {
  if (isSample) return 'tutorial';
  const normalized = name.trim();
  if (/^(gemini|gpt)\b/i.test(normalized) || /^(gemini|gpt)[\s\-_0-9]/i.test(normalized)) {
    return 'ai_design';
  }
  if (/^dh181\b/i.test(normalized) || /^dh181[\s\-_0-9]/i.test(normalized)) {
    return 'player_design';
  }
  return 'player_design';
}

export type AiProviderGroup = 'gpt' | 'gemini';

export function classifyAiProvider(name: string): AiProviderGroup {
  const normalized = name.trim();
  if (/^gpt\b/i.test(normalized) || /^gpt[\s\-_0-9]/i.test(normalized)) {
    return 'gpt';
  }
  return 'gemini';
}

export function compareNaturalNames(a: string, b: string): number {
  return a.trim().localeCompare(b.trim(), 'vi', { numeric: true, sensitivity: 'base' });
}

export type DifficultyRating = 'easy' | 'medium' | 'hard' | 'super_hard';

export const DIFFICULTY_RATINGS: readonly DifficultyRating[] = [
  'easy',
  'medium',
  'hard',
  'super_hard',
] as const;

export const DIFFICULTY_META: Record<
  DifficultyRating,
  {
    labelVi: string;
    badgeClass: string;
    activeClass: string;
    barClass: string;
  }
> = {
  easy: {
    labelVi: 'Dễ',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    activeClass: 'border-emerald-400 bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400/60',
    barClass: 'bg-emerald-400',
  },
  medium: {
    labelVi: 'Vừa',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    activeClass: 'border-sky-400 bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/60',
    barClass: 'bg-sky-400',
  },
  hard: {
    labelVi: 'Khó',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
    activeClass: 'border-amber-400 bg-amber-500/25 text-amber-100 ring-1 ring-amber-400/60',
    barClass: 'bg-amber-400',
  },
  super_hard: {
    labelVi: 'Siêu khó',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
    activeClass: 'border-rose-400 bg-rose-500/25 text-rose-100 ring-1 ring-rose-400/60',
    barClass: 'bg-rose-400',
  },
};

export interface LevelDifficultyRatingRecord {
  id: string;
  attemptId: string;
  playerName: string;
  levelId: string;
  levelName: string;
  difficulty: DifficultyRating;
  createdAt: string;
  updatedAt: string;
}

export type NewDifficultyRatingInput = Omit<
  LevelDifficultyRatingRecord,
  'id' | 'createdAt' | 'updatedAt'
>;

export type DifficultyBreakdown = Record<DifficultyRating, number>;

export interface LevelDifficultySummary {
  levelId: string;
  levelName: string;
  totalRatings: number;
  counts: DifficultyBreakdown;
  dominantDifficulty: DifficultyRating | null;
}

export function isDifficultyRating(value: unknown): value is DifficultyRating {
  return (
    value === 'easy' || value === 'medium' || value === 'hard' || value === 'super_hard'
  );
}

export function emptyDifficultyBreakdown(): DifficultyBreakdown {
  return { easy: 0, medium: 0, hard: 0, super_hard: 0 };
}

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

export function computeLevelDifficultySummaries(
  ratings: LevelDifficultyRatingRecord[],
  knownLevels: Array<Pick<LevelDefinition, 'id' | 'name'>> = [],
): LevelDifficultySummary[] {
  const nameMap = new Map<string, string>();
  for (const lvl of knownLevels) nameMap.set(lvl.id, lvl.name);

  const map = new Map<
    string,
    { levelId: string; levelName: string; counts: DifficultyBreakdown; totalRatings: number }
  >();

  for (const r of ratings) {
    let bucket = map.get(r.levelId);
    if (!bucket) {
      bucket = {
        levelId: r.levelId,
        levelName: nameMap.get(r.levelId) ?? r.levelName,
        counts: emptyDifficultyBreakdown(),
        totalRatings: 0,
      };
      map.set(r.levelId, bucket);
    }
    bucket.counts[r.difficulty] += 1;
    bucket.totalRatings += 1;
  }

  return Array.from(map.values())
    .map((b) => {
      let dominant: DifficultyRating | null = null;
      let maxCount = 0;
      for (const diff of DIFFICULTY_RATINGS) {
        if (b.counts[diff] > maxCount) {
          maxCount = b.counts[diff];
          dominant = diff;
        }
      }
      return {
        levelId: b.levelId,
        levelName: b.levelName,
        totalRatings: b.totalRatings,
        counts: b.counts,
        dominantDifficulty: dominant,
      };
    })
    .sort((a, b) => b.totalRatings - a.totalRatings);
}

export function mapAttemptRatingsById(
  ratings: LevelDifficultyRatingRecord[],
): Map<string, DifficultyRating> {
  const map = new Map<string, DifficultyRating>();
  for (const r of ratings) {
    if (r.attemptId) {
      map.set(r.attemptId, r.difficulty);
    }
  }
  return map;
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

export function exportAttemptsToCsv(
  attempts: PlayAttemptRecord[],
  ratings: LevelDifficultyRatingRecord[] = [],
): string {
  const ratingByAttempt = mapAttemptRatingsById(ratings);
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
    'Đánh giá độ khó',
    'Thời điểm',
  ];

  const outcomeVi: Record<AttemptOutcome, string> = {
    won: 'Thành công',
    lost: 'Thất bại',
    abandoned: 'Chơi lại / Bỏ dở',
  };

  const rows = attempts.map((a) => {
    const diff = ratingByAttempt.get(a.id);
    return [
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
      diff ? DIFFICULTY_META[diff].labelVi : '',
      a.createdAt,
    ]
      .map(csvEscape)
      .join(',');
  });

  // UTF-8 BOM so Microsoft Excel renders Vietnamese diacritics properly
  return '\uFEFF' + [header.map(csvEscape).join(','), ...rows].join('\r\n');
}
