import { describe, expect, it } from 'vitest';
import {
  computeLevelAnalytics,
  computeNextAttemptNumber,
  computeOverallAnalytics,
  computePlayerAnalytics,
  computePlayerLevelStats,
  exportAttemptsToCsv,
  formatDuration,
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
});
