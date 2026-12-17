import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  Gamepad2,
  HardDrive,
  LogOut,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  UserRound,
  XOctagon,
} from 'lucide-react';
import { getCarSpriteUrl } from '../../assets/spriteCatalog';
import {
  DIFFICULTY_META,
  DIFFICULTY_RATINGS,
  LEVEL_CATEGORIES,
  LEVEL_CATEGORY_META,
  classifyAiProvider,
  classifyLevelCategory,
  compareNaturalNames,
  computeNextAttemptNumber,
  computePlayerLevelStats,
  countRemainingCars,
  createGameState,
  emptyBoosters,
  formatDuration,
  getOpenCarPositions,
  normalizePlayerName,
  pickCar,
  pickFromHoldingBay,
  sumBoosters,
  useMagnet,
  usePushOut,
  useShuffle,
  useUndo,
  validateLevel,
  type ActionResult,
  type AttemptOutcome,
  type BoosterUsageCounts,
  type DifficultyRating,
  type GameState,
  type GridPos,
  type LevelCategory,
  type LevelDefinition,
  type PlayAttemptRecord,
} from '../../engine';
import {
  fetchLevelsCatalog,
  fetchPlayAttempts,
  isCloudSyncEnabled,
  loadRememberedPlayerName,
  recordPlayAttempt,
  saveDifficultyRating,
  saveRememberedPlayerName,
  type PlayableLevelEntry,
} from '../../services/playtestRepository';
import type { EventBurst } from '../../state/usePlaytestController';
import { PlaytestBoard } from '../playtest/PlaytestBoard';
import { PlaytestDock } from '../playtest/PlaytestDock';

export function PlayerPortal({ mode = 'play' }: { mode?: 'play' | 'official' }) {
  const isOfficialPortal = mode === 'official';
  const [playerName, setPlayerName] = useState<string>(() => loadRememberedPlayerName());
  const [nameInput, setNameInput] = useState<string>(() => loadRememberedPlayerName());
  const [nameConfirmed, setNameConfirmed] = useState<boolean>(false);

  const [entries, setEntries] = useState<PlayableLevelEntry[]>([]);
  const [attempts, setAttempts] = useState<PlayAttemptRecord[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<LevelCategory | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [dataSource, setDataSource] = useState<'cloud' | 'local'>(() =>
    isCloudSyncEnabled() ? 'cloud' : 'local',
  );

  // Active play session state
  const [activeEntry, setActiveEntry] = useState<PlayableLevelEntry | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [lastBurst, setLastBurst] = useState<EventBurst | null>(null);
  const [shakePos, setShakePos] = useState<{ pos: GridPos; seq: number } | null>(null);
  const [attemptNumber, setAttemptNumber] = useState<number>(1);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [boostersUsed, setBoostersUsed] = useState<BoosterUsageCounts>(() => emptyBoosters());
  const [toast, setToast] = useState<string | null>(null);
  const [lastRecordedSummary, setLastRecordedSummary] = useState<{
    attemptId: string;
    durationSeconds: number;
    movesCount: number;
    totalBoostersUsed: number;
    syncedToCloud: boolean;
  } | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyRating | null>(null);
  const [ratingSaving, setRatingSaving] = useState<boolean>(false);
  const [ratingSavedLabel, setRatingSavedLabel] = useState<string | null>(null);

  const attemptLoggedRef = useRef<boolean>(false);
  const startedAtMsRef = useRef<number>(Date.now());
  const boostersUsedRef = useRef<BoosterUsageCounts>(emptyBoosters());
  const pendingDifficultyRef = useRef<DifficultyRating | null>(null);
  boostersUsedRef.current = boostersUsed;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const refreshData = useCallback(async () => {
    setLoading(true);
    const [catalogRes, attemptsRes] = await Promise.all([
      fetchLevelsCatalog(isOfficialPortal ? 'official' : 'published'),
      fetchPlayAttempts(),
    ]);
    setEntries(catalogRes.entries);
    setAttempts(attemptsRes.attempts);
    setDataSource(catalogRes.source === 'cloud' && attemptsRes.source === 'cloud' ? 'cloud' : 'local');
    setLoading(false);
  }, [isOfficialPortal]);

  useEffect(() => {
    setSelectedCategory(null);
    setActiveEntry(null);
    setGameState(null);
    void refreshData();
  }, [refreshData]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [selectedCategory, activeEntry?.level.id]);

  // Live 1-second timer while playing
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing') return;
    const interval = window.setInterval(() => {
      const secs = Math.max(0, Math.floor((Date.now() - startedAtMsRef.current) / 1000));
      setElapsedSeconds(secs);
    }, 500);
    return () => window.clearInterval(interval);
  }, [gameState]);

  const persistAttempt = useCallback(
    async (
      outcome: AttemptOutcome,
      snapshotState: GameState,
      currentAttemptNum: number,
      usedBoosters: BoosterUsageCounts,
    ) => {
      if (attemptLoggedRef.current) return;
      attemptLoggedRef.current = true;
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - startedAtMsRef.current) / 1000),
      );
      setElapsedSeconds(durationSeconds);

      const res = await recordPlayAttempt({
        playerName,
        levelId: snapshotState.levelId,
        levelName: snapshotState.levelName,
        attemptNumber: currentAttemptNum,
        outcome,
        durationSeconds,
        movesCount: snapshotState.moveCount,
        boosters: { ...usedBoosters },
      });

      setAttempts((prev) => [res.record, ...prev]);
      setLastRecordedSummary({
        attemptId: res.record.id,
        durationSeconds,
        movesCount: snapshotState.moveCount,
        totalBoostersUsed: sumBoosters(usedBoosters),
        syncedToCloud: res.syncedToCloud,
      });

      // If player already tapped a difficulty label while attempt insert was in flight, save now
      if (pendingDifficultyRef.current) {
        const queued = pendingDifficultyRef.current;
        pendingDifficultyRef.current = null;
        setRatingSaving(true);
        await saveDifficultyRating({
          attemptId: res.record.id,
          playerName,
          levelId: snapshotState.levelId,
          levelName: snapshotState.levelName,
          difficulty: queued,
        });
        setRatingSaving(false);
        setRatingSavedLabel(DIFFICULTY_META[queued].labelVi);
      }
    },
    [playerName],
  );

  const handleSelectDifficulty = useCallback(
    async (difficulty: DifficultyRating) => {
      if (!activeEntry || activeEntry.isSample || !gameState) return;
      setSelectedDifficulty(difficulty);
      setRatingSavedLabel(null);

      const attemptId = lastRecordedSummary?.attemptId;
      if (!attemptId) {
        pendingDifficultyRef.current = difficulty;
        return;
      }

      setRatingSaving(true);
      await saveDifficultyRating({
        attemptId,
        playerName,
        levelId: gameState.levelId,
        levelName: gameState.levelName,
        difficulty,
      });
      setRatingSaving(false);
      setRatingSavedLabel(DIFFICULTY_META[difficulty].labelVi);
    },
    [activeEntry, gameState, lastRecordedSummary?.attemptId, playerName],
  );

  const launchLevel = useCallback(
    (entry: PlayableLevelEntry, latestAttempts?: PlayAttemptRecord[]) => {
      const pool = latestAttempts ?? attempts;
      const nextNum = computeNextAttemptNumber(pool, playerName, entry.level.id);
      const initial = createGameState({
        ...entry.level,
        boosters: { ...entry.level.boosters, unlimitedInPlaytest: false },
      });
      attemptLoggedRef.current = false;
      startedAtMsRef.current = Date.now();
      setActiveEntry(entry);
      setGameState(initial);
      setLastBurst(null);
      setShakePos(null);
      setAttemptNumber(nextNum);
      setElapsedSeconds(0);
      setBoostersUsed(emptyBoosters());
      setLastRecordedSummary(null);
      setSelectedDifficulty(null);
      setRatingSaving(false);
      setRatingSavedLabel(null);
      pendingDifficultyRef.current = null;
    },
    [attempts, playerName],
  );

  const handleRestartLevel = useCallback(async () => {
    if (!activeEntry || !gameState) return;
    let nextPool = attempts;
    if (gameState.status === 'playing' && gameState.moveCount > 0 && !attemptLoggedRef.current) {
      attemptLoggedRef.current = true;
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - startedAtMsRef.current) / 1000),
      );
      const res = await recordPlayAttempt({
        playerName,
        levelId: gameState.levelId,
        levelName: gameState.levelName,
        attemptNumber,
        outcome: 'abandoned',
        durationSeconds,
        movesCount: gameState.moveCount,
        boosters: { ...boostersUsedRef.current },
      });
      nextPool = [res.record, ...attempts];
      setAttempts(nextPool);
    }
    launchLevel(activeEntry, nextPool);
  }, [activeEntry, attemptNumber, attempts, gameState, launchLevel, playerName]);

  const handleExitToSelect = useCallback(async () => {
    if (gameState && gameState.status === 'playing' && gameState.moveCount > 0 && !attemptLoggedRef.current) {
      await persistAttempt('abandoned', gameState, attemptNumber, boostersUsedRef.current);
    }
    setActiveEntry(null);
    setGameState(null);
    setLastBurst(null);
    setLastRecordedSummary(null);
    setSelectedDifficulty(null);
    setRatingSaving(false);
    setRatingSavedLabel(null);
    pendingDifficultyRef.current = null;
  }, [attemptNumber, gameState, persistAttempt]);

  const commitAction = useCallback(
    (
      res: ActionResult,
      options?: { fallbackPos?: GridPos; boosterKind?: keyof BoosterUsageCounts },
    ) => {
      if (!res.changed) {
        if (options?.fallbackPos) {
          setShakePos({ pos: options.fallbackPos, seq: Date.now() });
        }
        if (res.error) showToast(res.error);
        return;
      }

      let nextBoosters = boostersUsedRef.current;
      if (options?.boosterKind) {
        nextBoosters = {
          ...boostersUsedRef.current,
          [options.boosterKind]: boostersUsedRef.current[options.boosterKind] + 1,
        };
        setBoostersUsed(nextBoosters);
      }

      setGameState(res.state);
      if (res.events.length > 0) {
        setLastBurst({ id: Date.now() + Math.random(), events: res.events });
      }

      if (res.state.status === 'won') {
        void persistAttempt('won', res.state, attemptNumber, nextBoosters);
      } else if (res.state.status === 'lost') {
        void persistAttempt('lost', res.state, attemptNumber, nextBoosters);
      }
    },
    [attemptNumber, persistAttempt, showToast],
  );

  const openCarKeys = useMemo(() => {
    if (!gameState) return new Set<string>();
    return getOpenCarPositions(
      gameState.rows,
      gameState.cols,
      gameState.cells,
      gameState.lockedTunnels,
    );
  }, [gameState]);

  const remainingCars = useMemo(() => {
    if (!gameState) return 0;
    return countRemainingCars(gameState);
  }, [gameState]);

  const entriesByCategory = useMemo(() => {
    const grouped: Record<LevelCategory, PlayableLevelEntry[]> = {
      tutorial: [],
      player_design: [],
      ai_design: [],
    };
    for (const e of entries) {
      grouped[classifyLevelCategory(e.level.name, e.isSample)].push(e);
    }
    // Sort custom groups naturally by name; keep Tutorial in canonical order (LV5 -> LV6 -> LV31 -> LV37)
    grouped.player_design.sort((a, b) => compareNaturalNames(a.level.name, b.level.name));
    grouped.ai_design.sort((a, b) => {
      const pa = classifyAiProvider(a.level.name);
      const pb = classifyAiProvider(b.level.name);
      if (pa !== pb) return pa === 'gpt' ? -1 : 1; // GPT on top, Gemini below
      return compareNaturalNames(a.level.name, b.level.name);
    });
    return grouped;
  }, [entries]);

  const orderedCategoryEntries = useMemo(() => {
    if (!selectedCategory) return entries;
    return entriesByCategory[selectedCategory];
  }, [entries, entriesByCategory, selectedCategory]);

  // Helper to get next published level within active category for "Màn tiếp theo"
  const nextEntry = useMemo(() => {
    if (!activeEntry) return null;
    const pool = orderedCategoryEntries.some((e) => e.level.id === activeEntry.level.id)
      ? orderedCategoryEntries
      : entries;
    const idx = pool.findIndex((e) => e.level.id === activeEntry.level.id);
    if (idx === -1 || idx + 1 >= pool.length) return null;
    return pool[idx + 1];
  }, [activeEntry, entries, orderedCategoryEntries]);

  // -------------------------------------------------------------------------
  // SCREEN 1: PLAYER NAME ENTRY GATE
  // -------------------------------------------------------------------------
  if (!nameConfirmed) {
    const clean = normalizePlayerName(nameInput);
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-studio-bg px-4 py-6 text-slate-50">
        <div className="w-full max-w-sm space-y-5 rounded-3xl border border-studio-border bg-studio-panel p-6 shadow-2xl sm:max-w-md sm:p-7">
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div className="flex items-center justify-center gap-2.5">
              <img
                src={getCarSpriteUrl('red', 'front-open')}
                alt=""
                className="h-12 w-12 object-contain drop-shadow sm:h-14 sm:w-14"
              />
              <img
                src={getCarSpriteUrl('yellow', 'front-open')}
                alt=""
                className="h-14 w-14 -translate-y-1 object-contain drop-shadow-lg sm:h-16 sm:w-16"
              />
              <img
                src={getCarSpriteUrl('blue', 'front-open')}
                alt=""
                className="h-12 w-12 object-contain drop-shadow sm:h-14 sm:w-14"
              />
            </div>

            <div>
              {isOfficialPortal && (
                <div className="mb-1.5 inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  <span>OFFICIAL LEVELS</span>
                </div>
              )}
              <h1 className="font-display text-2xl font-extrabold text-white">
                {isOfficialPortal ? 'CarMatch Official' : 'CarMatch Playtest'}
              </h1>
              <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                {isOfficialPortal
                  ? 'Nhập tên để trải nghiệm bộ màn chơi Official được tuyển chọn.'
                  : 'Nhập tên để chọn màn và lưu lại thành tích của bạn.'}
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!clean) return;
              setPlayerName(clean);
              saveRememberedPlayerName(clean);
              setNameConfirmed(true);
            }}
            className="space-y-3.5"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="player-name-input"
                className="block text-xs font-bold text-slate-300"
              >
                Tên của bạn
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="player-name-input"
                  type="text"
                  autoFocus
                  maxLength={40}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="VD: Minh, Lan, Huy..."
                  className="h-12 w-full rounded-xl border border-studio-border bg-studio-bg pl-10 pr-4 text-sm font-semibold text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!clean}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 font-display text-base font-extrabold text-slate-950 shadow-[0_4px_0_#15803d] transition hover:brightness-105 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Vào bảng chọn màn</span>
            </button>
          </form>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            {dataSource === 'cloud' ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                <span>Đã kết nối Supabase Cloud</span>
              </>
            ) : (
              <>
                <HardDrive className="h-3.5 w-3.5 text-sky-400" />
                <span>Chế độ Local</span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // SCREEN 2A & 2B: CATEGORY WIDGET HUB -> FILTERED LEVEL SELECT BOARD
  // -------------------------------------------------------------------------
  if (!activeEntry || !gameState) {
    const clearedCount = entries.filter(
      (e) => computePlayerLevelStats(attempts, playerName, e.level.id).wins > 0,
    ).length;

    const categoryCards: Array<{
      id: LevelCategory;
      title: string;
      subtitle: string;
      Icon: typeof BookOpen;
      cardClass: string;
      iconWrapClass: string;
      barClass: string;
      ctaLabel: string;
    }> = [
      {
        id: 'tutorial',
        title: 'Tutorial',
        subtitle: 'Màn mẫu hướng dẫn luật chơi & các chướng ngại cơ bản',
        Icon: BookOpen,
        cardClass:
          'border-emerald-400/35 bg-gradient-to-br from-emerald-500/15 via-studio-panel to-studio-panel hover:border-emerald-400/70',
        iconWrapClass: 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40',
        barClass: 'bg-emerald-400',
        ctaLabel: 'Vào học chơi',
      },
      {
        id: 'player_design',
        title: 'Player Design',
        subtitle: 'Các màn thử thách do người chơi tự thiết kế',
        Icon: Gamepad2,
        cardClass:
          'border-sky-400/35 bg-gradient-to-br from-sky-500/15 via-studio-panel to-studio-panel hover:border-sky-400/70',
        iconWrapClass: 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40',
        barClass: 'bg-sky-400',
        ctaLabel: 'Chơi ngay',
      },
      {
        id: 'ai_design',
        title: 'AI Design',
        subtitle: 'Bộ màn chơi sáng tạo bởi GPT & Gemini',
        Icon: Bot,
        cardClass:
          'border-violet-400/35 bg-gradient-to-br from-violet-500/15 via-studio-panel to-studio-panel hover:border-violet-400/70',
        iconWrapClass: 'bg-violet-500/20 text-violet-300 ring-1 ring-violet-400/40',
        barClass: 'bg-violet-400',
        ctaLabel: 'Thử sức AI',
      },
    ];

    const renderLevelCard = (entry: PlayableLevelEntry) => {
      const lvl: LevelDefinition = entry.level;
      const rep = validateLevel(lvl);
      const stats = computePlayerLevelStats(attempts, playerName, lvl.id);
      const features: string[] = [];
      if (lvl.cells.some((row) => row.some((c) => c.kind === 'blind_box'))) {
        features.push('Hộp mù');
      }
      if (lvl.cells.some((row) => row.some((c) => c.kind === 'single_tunnel'))) {
        features.push('Hầm đơn');
      }
      if (lvl.lockedTunnels.length > 0) {
        features.push('Hầm khóa');
      }

      return (
        <div
          key={lvl.id}
          className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow transition hover:-translate-y-0.5 ${
            stats.wins > 0
              ? 'border-emerald-400/40 bg-studio-panel'
              : 'border-studio-border bg-studio-panel hover:border-sky-400/50'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <h2 className="font-display text-base font-bold leading-snug text-white">
                  {lvl.name}
                </h2>
                {entry.isOfficial && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                    <span>Official</span>
                  </span>
                )}
              </div>
              {stats.wins > 0 ? (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Đã qua</span>
                </span>
              ) : stats.attempts > 0 ? (
                <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 tabular-nums">
                  Thử {stats.attempts} lần
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 tabular-nums">
              <span>
                {lvl.rows}×{lvl.cols} · {rep.totalCars} xe
              </span>
              {features.length > 0 && (
                <span className="text-slate-500">· {features.join(', ')}</span>
              )}
            </div>

            {stats.attempts > 0 && (
              <div className="pt-0.5 text-[11px] text-slate-300 tabular-nums">
                <span className="text-emerald-300">{stats.wins} thắng</span> ·{' '}
                <span className="text-rose-300">{stats.losses} thua</span>
                {stats.bestWinSeconds !== null && (
                  <>
                    {' '}
                    · Kỷ lục{' '}
                    <strong className="text-sky-300">
                      {formatDuration(stats.bestWinSeconds)}
                    </strong>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => launchLevel(entry)}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 font-display text-sm font-extrabold text-slate-950 shadow-[0_3px_0_#15803d] transition hover:brightness-105 active:translate-y-0.5"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{stats.wins > 0 ? 'Chơi lại' : 'Chơi ngay'}</span>
          </button>
        </div>
      );
    };

    const gptEntries =
      selectedCategory === 'ai_design'
        ? entriesByCategory.ai_design.filter((e) => classifyAiProvider(e.level.name) === 'gpt')
        : [];
    const geminiEntries =
      selectedCategory === 'ai_design'
        ? entriesByCategory.ai_design.filter((e) => classifyAiProvider(e.level.name) === 'gemini')
        : [];

    return (
      <div className="min-h-screen bg-studio-bg text-slate-50">
        {/* Slim 1-row Header */}
        <header className="sticky top-0 z-30 border-b border-studio-border bg-studio-panel/95 backdrop-blur-md">
          <div className="mx-auto flex h-[56px] max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              {selectedCategory ? (
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-studio-border bg-studio-elevated px-2.5 text-xs font-bold text-slate-100 hover:border-sky-400 sm:px-3"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Chọn mục</span>
                </button>
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 font-display text-base font-extrabold text-slate-950 shadow">
                  C
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate font-display text-sm font-bold text-white sm:text-base">
                    {selectedCategory
                      ? LEVEL_CATEGORY_META[selectedCategory].label
                      : isOfficialPortal
                        ? 'CarMatch Official'
                        : 'Chọn chế độ chơi'}
                  </h1>
                  {isOfficialPortal && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                      <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                      <span>Official</span>
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-slate-300 tabular-nums">
                  <strong className="text-sky-300">{playerName}</strong> · Đã qua{' '}
                  <strong className="text-emerald-300">
                    {clearedCount}/{entries.length}
                  </strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setNameConfirmed(false);
                setSelectedCategory(null);
                setNameInput(playerName);
              }}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-slate-200 transition hover:border-sky-400/60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đổi tên</span>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-5xl space-y-4 px-3 py-3.5 sm:space-y-5 sm:px-6 sm:py-8">
          {loading ? (
            <div className="rounded-2xl border border-studio-border bg-studio-panel p-10 text-center text-sm text-slate-300">
              Đang tải danh sách màn chơi...
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-studio-border bg-studio-panel p-10 text-center text-sm text-slate-300">
              {isOfficialPortal
                ? 'Chưa có màn chơi nào được gắn nhãn Official. Hãy mở Editor → Màn chơi & JSON và bật ★ Official cho các màn bạn muốn hiển thị tại đây.'
                : 'Hiện chưa có màn chơi nào được bật hiển thị.'}
            </div>
          ) : !selectedCategory ? (
            /* SCREEN 2A: 3 BIG CATEGORY WIDGETS (Tutorial / Player Design / AI Design) */
            (() => {
              const visibleCategoryCards = isOfficialPortal
                ? categoryCards.filter((c) => entriesByCategory[c.id].length > 0)
                : categoryCards;
              const gridColsClass =
                visibleCategoryCards.length === 1
                  ? 'grid-cols-1 max-w-md mx-auto'
                  : visibleCategoryCards.length === 2
                    ? 'grid-cols-1 lg:grid-cols-2'
                    : 'grid-cols-1 lg:grid-cols-3';
              return (
                <div className="space-y-3 sm:space-y-5">
                  <div className="text-center sm:text-left">
                    <h2 className="font-display text-lg font-extrabold text-white sm:text-2xl">
                      {isOfficialPortal
                        ? 'Bộ màn chơi Official tuyển chọn'
                        : 'Chọn bộ màn chơi bạn muốn thử'}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
                      {isOfficialPortal
                        ? 'Chỉ hiển thị các màn chơi đã được đánh dấu Official.'
                        : 'Chọn 1 trong 3 chế độ bên dưới để xem danh sách màn tương ứng.'}
                    </p>
                  </div>

                  <div className={`grid gap-3 sm:gap-4 ${gridColsClass}`}>
                    {visibleCategoryCards.map(
                      ({ id, title, subtitle, Icon, cardClass, iconWrapClass, barClass, ctaLabel }) => {
                        const list = entriesByCategory[id];
                        const cleared = list.filter(
                          (e) => computePlayerLevelStats(attempts, playerName, e.level.id).wins > 0,
                        ).length;
                        const pct = list.length > 0 ? Math.round((cleared / list.length) * 100) : 0;

                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setSelectedCategory(id)}
                            className={`group flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left shadow-xl transition hover:-translate-y-1 active:scale-[0.99] sm:gap-5 sm:rounded-3xl sm:p-6 ${cardClass}`}
                          >
                            <div className="space-y-2.5 sm:space-y-4">
                              <div className="flex items-center justify-between gap-3">
                                <div
                                  className={`flex h-10 w-10 items-center justify-center rounded-xl sm:h-12 sm:w-12 sm:rounded-2xl ${iconWrapClass}`}
                                >
                                  <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                                </div>
                                <span className="rounded-full border border-white/15 bg-studio-bg/80 px-2.5 py-0.5 text-xs font-bold text-white tabular-nums sm:px-3 sm:py-1">
                                  {list.length} màn
                                </span>
                              </div>

                              <div>
                                <h3 className="font-display text-xl font-extrabold text-white sm:text-2xl">
                                  {title}
                                </h3>
                                <p className="mt-1 text-xs leading-snug text-slate-300 sm:mt-1.5 sm:text-sm sm:leading-relaxed">
                                  {subtitle}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2.5 sm:space-y-3">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 tabular-nums">
                                  <span>Tiến độ</span>
                                  <span>
                                    {cleared}/{list.length} đã qua ({pct}%)
                                  </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-studio-bg sm:h-2">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>

                              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-studio-bg/60 px-3 py-2 text-xs font-bold text-white transition group-hover:border-white/25 group-hover:bg-studio-bg/90 sm:px-3.5 sm:py-2.5">
                                <span>{ctaLabel}</span>
                                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                              </div>
                            </div>
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              );
            })()
          ) : (
            /* SCREEN 2B: LEVELS INSIDE SELECTED CATEGORY ONLY */
            <div className="space-y-5">
              {/* Quick Category Switcher Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {LEVEL_CATEGORIES.filter(
                  (cat) => !isOfficialPortal || entriesByCategory[cat].length > 0,
                ).map((cat) => {
                  const meta = LEVEL_CATEGORY_META[cat];
                  const isActive = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        isActive
                          ? meta.pillActiveClass
                          : 'border border-studio-border bg-studio-panel text-slate-300 hover:text-white'
                      }`}
                    >
                      {meta.label} ({entriesByCategory[cat].length})
                    </button>
                  );
                })}
              </div>

              {orderedCategoryEntries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-studio-border bg-studio-panel p-10 text-center text-sm text-slate-300">
                  Chưa có màn chơi nào trong mục này.
                </div>
              ) : selectedCategory === 'ai_design' ? (
                /* AI DESIGN: 2 DISTINCT REGIONS — TOP: GPT, BOTTOM: GEMINI */
                <div className="space-y-6">
                  {/* Top Region: GPT */}
                  <section className="space-y-3 rounded-3xl border border-emerald-400/30 bg-studio-panel/50 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-studio-border/80 pb-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 font-display text-xs font-extrabold text-emerald-300 ring-1 ring-emerald-400/40">
                          GPT
                        </span>
                        <div>
                          <h2 className="font-display text-base font-extrabold text-white">
                            GPT
                          </h2>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {gptEntries.length} màn chơi
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 tabular-nums">
                        Đã qua{' '}
                        {
                          gptEntries.filter(
                            (e) =>
                              computePlayerLevelStats(attempts, playerName, e.level.id).wins > 0,
                          ).length
                        }
                        /{gptEntries.length}
                      </span>
                    </div>

                    {gptEntries.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        Chưa có màn GPT nào.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {gptEntries.map(renderLevelCard)}
                      </div>
                    )}
                  </section>

                  {/* Bottom Region: Gemini */}
                  <section className="space-y-3 rounded-3xl border border-sky-400/30 bg-studio-panel/50 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-studio-border/80 pb-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40">
                          <Sparkles className="h-4 w-4" />
                        </span>
                        <div>
                          <h2 className="font-display text-base font-extrabold text-white">
                            Gemini
                          </h2>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {geminiEntries.length} màn chơi
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-300 tabular-nums">
                        Đã qua{' '}
                        {
                          geminiEntries.filter(
                            (e) =>
                              computePlayerLevelStats(attempts, playerName, e.level.id).wins > 0,
                          ).length
                        }
                        /{geminiEntries.length}
                      </span>
                    </div>

                    {geminiEntries.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        Chưa có màn Gemini nào.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {geminiEntries.map(renderLevelCard)}
                      </div>
                    )}
                  </section>
                </div>
              ) : (
                /* TUTORIAL OR PLAYER DESIGN: CLEAN GRID OF THAT CATEGORY ONLY */
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                  {orderedCategoryEntries.map(renderLevelCard)}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // SCREEN 3: ACTIVE PLAYER GAMEPLAY WITH LIVE TIMER & TELEMETRY
  // -------------------------------------------------------------------------
  const pct =
    gameState.totalInitialCars > 0
      ? Math.round((gameState.clearedCars / gameState.totalInitialCars) * 100)
      : 100;
  const totalBoostersThisTry = sumBoosters(boostersUsed);

  return (
    <div className="flex min-h-screen flex-col bg-studio-bg text-slate-50">
      {/* Clean Distraction-Free Player Header (1-row slim on mobile, NO Editor or Dashboard links!) */}
      <header className="sticky top-0 z-30 border-b border-studio-border bg-studio-panel/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => void handleExitToSelect()}
              aria-label="Chọn màn"
              className="flex h-9 shrink-0 items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-bold text-slate-100 hover:border-sky-400 sm:px-3"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Chọn màn</span>
            </button>
            <div className="min-w-0">
              <div className="truncate font-display text-xs font-bold text-white sm:text-sm">
                {gameState.levelName}
              </div>
              <div className="truncate text-[10px] text-slate-400 tabular-nums sm:text-[11px]">
                <strong className="text-sky-300">{playerName}</strong> · Lần thử #{attemptNumber}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <div className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2 py-1.5 text-xs font-bold text-sky-200 tabular-nums sm:gap-1.5 sm:px-3">
              <Clock className="h-3.5 w-3.5 text-sky-400" />
              <span>{formatDuration(elapsedSeconds)}</span>
            </div>
            <div className="hidden items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-xs font-semibold text-amber-200 tabular-nums sm:flex">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>Trợ giúp: {totalBoostersThisTry}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleRestartLevel()}
              aria-label="Chơi lại"
              className="flex h-9 items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-bold text-white hover:border-sky-400 sm:gap-1.5 sm:px-3"
            >
              <RotateCcw className="h-3.5 w-3.5 text-sky-300" />
              <span className="hidden sm:inline">Chơi lại</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Playfield */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-2 px-2.5 py-2.5 sm:gap-3 sm:px-4 sm:py-5">
        {/* Compact Progress Bar */}
        <div className="w-full max-w-[540px] space-y-1 rounded-xl border border-studio-border bg-studio-panel/90 px-3 py-1.5 sm:space-y-1.5 sm:px-4 sm:py-2.5">
          <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
            <span>
              Tiến độ: <strong className="text-white">{gameState.clearedCars}</strong> /{' '}
              {gameState.totalInitialCars} xe (còn {remainingCars})
            </span>
            <span className="font-bold text-emerald-300">{pct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-studio-bg">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex w-full flex-col items-center">
          <PlaytestBoard
            gameState={gameState}
            openCarKeys={openCarKeys}
            lastBurst={lastBurst}
            shakePos={shakePos}
            onPickCar={(pos) => commitAction(pickCar(gameState, pos), { fallbackPos: pos })}
          />
          <PlaytestDock
            gameState={gameState}
            lastBurst={lastBurst}
            onPickHoldingCar={(carId) => commitAction(pickFromHoldingBay(gameState, carId))}
            onUndo={() => commitAction(useUndo(gameState), { boosterKind: 'undo' })}
            onShuffle={() => commitAction(useShuffle(gameState), { boosterKind: 'shuffle' })}
            onPushOut={() => commitAction(usePushOut(gameState), { boosterKind: 'pushOut' })}
            onMagnet={() => commitAction(useMagnet(gameState), { boosterKind: 'magnet' })}
          />
        </div>
      </main>

      {/* Player Result Overlay (Win / Loss + Recorded Telemetry Summary) */}
      {gameState.status !== 'playing' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm space-y-5 rounded-3xl border border-studio-border bg-studio-panel p-6 text-center shadow-2xl">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                gameState.status === 'won'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-2 ring-emerald-400/50'
                  : 'bg-rose-500/20 text-rose-300 ring-2 ring-rose-400/50'
              }`}
            >
              {gameState.status === 'won' ? (
                <Trophy className="h-9 w-9" />
              ) : (
                <XOctagon className="h-9 w-9" />
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-2xl font-extrabold text-white">
                {gameState.status === 'won' ? 'Vượt màn thành công!' : 'Chưa vượt qua!'}
              </h2>
              <p className="text-xs text-slate-300">
                {gameState.status === 'won'
                  ? `Tuyệt vời ${playerName}! Kết quả đã được ghi nhận.`
                  : gameState.lossReason === 'dock_full'
                    ? 'Hàng chờ 7 ô đã đầy. Thử lại lần nữa nhé!'
                    : 'Không còn nước đi hợp lệ. Thử lại nhé!'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-studio-border bg-studio-bg p-3 text-center tabular-nums">
              <div>
                <div className="text-[10px] text-slate-400">Thời gian</div>
                <div className="font-display text-base font-bold text-sky-300">
                  {formatDuration(lastRecordedSummary?.durationSeconds ?? elapsedSeconds)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Số bước</div>
                <div className="font-display text-base font-bold text-white">
                  {lastRecordedSummary?.movesCount ?? gameState.moveCount}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Trợ giúp</div>
                <div className="font-display text-base font-bold text-amber-300">
                  {lastRecordedSummary?.totalBoostersUsed ?? totalBoostersThisTry}
                </div>
              </div>
            </div>

            {/* Optional Difficulty Rating for Custom Levels */}
            {!activeEntry.isSample && (
              <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-bg/75 p-3 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-200">
                    Đánh giá độ khó màn này
                  </span>
                  <span className="text-[10px] text-slate-400">Tùy chọn</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {DIFFICULTY_RATINGS.map((diff) => {
                    const meta = DIFFICULTY_META[diff];
                    const isSelected = selectedDifficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => void handleSelectDifficulty(diff)}
                        className={`flex h-9 items-center justify-center rounded-xl border text-xs font-bold transition active:scale-95 ${
                          isSelected
                            ? meta.activeClass
                            : 'border-studio-border bg-studio-elevated text-slate-200 hover:border-slate-500'
                        }`}
                      >
                        {meta.labelVi}
                      </button>
                    );
                  })}
                </div>

                {ratingSaving ? (
                  <p className="text-[11px] text-sky-300">Đang lưu đánh giá...</p>
                ) : ratingSavedLabel ? (
                  <p className="text-[11px] font-semibold text-emerald-300">
                    ✓ Đã ghi nhận độ khó: {ratingSavedLabel}
                  </p>
                ) : null}
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              {gameState.status === 'won' && nextEntry && (
                <button
                  type="button"
                  onClick={() => launchLevel(nextEntry)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 font-display text-sm font-extrabold text-slate-950 shadow hover:brightness-105"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Màn tiếp theo: {nextEntry.level.name}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => launchLevel(activeEntry)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 font-display text-sm font-bold text-slate-950 shadow hover:bg-sky-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Chơi lại (Lần thử #{attemptNumber + 1})</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExitToSelect()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-studio-border bg-studio-elevated font-display text-sm font-bold text-white hover:border-sky-400"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Về bảng chọn màn</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-400/50 bg-amber-950/90 px-4 py-2.5 text-xs font-semibold text-amber-100 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
