import { describe, expect, it } from 'vitest';
import {
  classifyAiProvider,
  classifyLevelCategory,
  compareNaturalNames,
  computeLevelAnalytics,
  computeLevelDifficultySummaries,
  computeNextAttemptNumber,
  computeOverallAnalytics,
  computePlayerAnalytics,
  computePlayerLevelStats,
  exportAttemptsToCsv,
  formatDuration,
  mapAttemptRatingsById,
  type LevelDifficultyRatingRecord,
  type PlayAttemptRecord,
} from '../../src/engine';

const SAMPLE_ATTEMPTS: PlayAttemptRecord[] = [
  {
    id: 'a1',
    playerName: 'Minh',
    levelId: 'sample-lv5',
    levelName: 'Level 5 — Classic Harbor',
    attemptNumber: 1,
    outcome: 'lost',
    durationSeconds: 45,
    movesCount: 12,
    boosters: { undo: 1, shuffle: 0, pushOut: 1, magnet: 0 },
    totalBoostersUsed: 2,
    createdAt: '2026-12-17T01:00:00.000Z',
  },
  {
    id: 'a2',
    playerName: '  minh  ',
    levelId: 'sample-lv5',
    levelName: 'Level 5 — Classic Harbor',
    attemptNumber: 2,
    outcome: 'won',
    durationSeconds: 80,
    movesCount: 36,
    boosters: { undo: 0, shuffle: 1, pushOut: 0, magnet: 1 },
    totalBoostersUsed: 2,
    createdAt: '2026-12-17T01:05:00.000Z',
  },
  {
    id: 'a3',
    playerName: 'Lan',
    levelId: 'sample-lv6',
    levelName: 'Level 6 — Blind Box Lanes',
    attemptNumber: 1,
    outcome: 'won',
    durationSeconds: 40,
    movesCount: 15,
    boosters: { undo: 0, shuffle: 0, pushOut: 0, magnet: 0 },
    totalBoostersUsed: 0,
    createdAt: '2026-12-17T01:10:00.000Z',
  },
];

describe('Telemetry & Analytics Engine', () => {
  it('computes next attempt numbers and per-player level stats case-insensitively', () => {
    expect(computeNextAttemptNumber(SAMPLE_ATTEMPTS, 'Minh', 'sample-lv5')).toBe(3);
    expect(computeNextAttemptNumber(SAMPLE_ATTEMPTS, 'Minh', 'sample-lv6')).toBe(1);

    const stats = computePlayerLevelStats(SAMPLE_ATTEMPTS, 'MINH', 'sample-lv5');
    expect(stats).toEqual({
      attempts: 2,
      wins: 1,
      losses: 1,
      bestWinSeconds: 80,
    });
  });

  it('aggregates overall, per-level, and per-player analytics accurately', () => {
    const overall = computeOverallAnalytics(SAMPLE_ATTEMPTS);
    expect(overall.uniquePlayers).toBe(2);
    expect(overall.totalAttempts).toBe(3);
    expect(overall.wins).toBe(2);
    expect(overall.losses).toBe(1);
    expect(overall.winRatePct).toBe(67);
    expect(overall.avgWinDurationSeconds).toBe(60); // (80 + 40) / 2
    expect(overall.totalBoostersUsed).toBe(4);

    const byLevel = computeLevelAnalytics(SAMPLE_ATTEMPTS);
    expect(byLevel).toHaveLength(2);
    expect(byLevel[0]).toMatchObject({
      levelId: 'sample-lv5',
      totalAttempts: 2,
      wins: 1,
      losses: 1,
      winRatePct: 50,
      avgBoostersPerAttempt: 2,
    });

    const byPlayer = computePlayerAnalytics(SAMPLE_ATTEMPTS);
    expect(byPlayer).toHaveLength(2);
    const minh = byPlayer.find((p) => p.playerName.toLowerCase() === 'minh')!;
    expect(minh.levelsCleared).toBe(1);
    expect(minh.totalDurationSeconds).toBe(125);
    expect(minh.totalBoostersUsed).toBe(4);
  });

  it('formats durations and exports UTF-8 BOM CSV cleanly', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(75)).toBe('01:15');

    const csv = exportAttemptsToCsv(SAMPLE_ATTEMPTS);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Người chơi,Mã màn,Tên màn chơi');
    expect(csv).toContain('Level 5 — Classic Harbor');
    expect(csv).toContain('Thành công');
    expect(csv).toContain('Thất bại');
  });

  it('aggregates per-level difficulty ratings and embeds labels into CSV export', () => {
    const ratings: LevelDifficultyRatingRecord[] = [
      {
        id: 'r1',
        attemptId: 'a2',
        playerName: 'Minh',
        levelId: 'custom-1',
        levelName: 'LV51 - Medium',
        difficulty: 'hard',
        createdAt: '2026-12-17T01:06:00.000Z',
        updatedAt: '2026-12-17T01:06:00.000Z',
      },
      {
        id: 'r2',
        attemptId: 'a3',
        playerName: 'Lan',
        levelId: 'custom-1',
        levelName: 'LV51 - Medium',
        difficulty: 'super_hard',
        createdAt: '2026-12-17T01:12:00.000Z',
        updatedAt: '2026-12-17T01:12:00.000Z',
      },
      {
        id: 'r3',
        attemptId: 'a4',
        playerName: 'Huy',
        levelId: 'custom-1',
        levelName: 'LV51 - Medium',
        difficulty: 'super_hard',
        createdAt: '2026-12-17T01:15:00.000Z',
        updatedAt: '2026-12-17T01:15:00.000Z',
      },
    ];

    const summaries = computeLevelDifficultySummaries(ratings);
    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({
      levelId: 'custom-1',
      totalRatings: 3,
      dominantDifficulty: 'super_hard',
      counts: { easy: 0, medium: 0, hard: 1, super_hard: 2 },
    });

    const byAttempt = mapAttemptRatingsById(ratings);
    expect(byAttempt.get('a2')).toBe('hard');
    expect(byAttempt.get('a3')).toBe('super_hard');

    const csv = exportAttemptsToCsv(SAMPLE_ATTEMPTS, ratings);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Đánh giá độ khó');
    expect(csv).toContain('Khó');
    expect(csv).toContain('Siêu khó');
  });

  it('classifies levels into tutorial, player_design, and ai_design cleanly', () => {
    expect(classifyLevelCategory('Level 5 — Classic Harbor', true)).toBe('tutorial');
    expect(classifyLevelCategory('Gemini - 1', false)).toBe('ai_design');
    expect(classifyLevelCategory('gpt -  2', false)).toBe('ai_design');
    expect(classifyLevelCategory('GPT-4o Stage', false)).toBe('ai_design');
    expect(classifyLevelCategory('DH181 - 2', false)).toBe('player_design');
    expect(classifyLevelCategory('LV51 - Medium', false)).toBe('player_design');

    expect(classifyAiProvider('GPT -  1')).toBe('gpt');
    expect(classifyAiProvider('gpt-2')).toBe('gpt');
    expect(classifyAiProvider('Gemini - 1')).toBe('gemini');
    expect(['Gemini - 10', 'Gemini - 2', 'Gemini - 1'].sort(compareNaturalNames)).toEqual([
      'Gemini - 1',
      'Gemini - 2',
      'Gemini - 10',
    ]);
  });
});
