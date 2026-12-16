import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  Download,
  Filter,
  Gauge,
  HardDrive,
  Layers,
  Magnet,
  Play,
  RefreshCw,
  RotateCcw,
  Share2,
  Shuffle,
  Sparkles,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import {
  DIFFICULTY_META,
  DIFFICULTY_RATINGS,
  computeLevelAnalytics,
  computeLevelDifficultySummaries,
  computeOverallAnalytics,
  computePlayerAnalytics,
  exportAttemptsToCsv,
  formatDuration,
  mapAttemptRatingsById,
  normalizePlayerName,
  sumBoosters,
  type AttemptOutcome,
  type DifficultyRating,
  type LevelDifficultyRatingRecord,
  type PlayAttemptRecord,
} from '../../engine';
import { buildRouteUrl } from '../../hooks/useHashRoute';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import {
  fetchDifficultyRatings,
  fetchLevelsCatalog,
  fetchPlayAttempts,
  isCloudSyncEnabled,
  type PlayableLevelEntry,
} from '../../services/playtestRepository';

interface AnalyticsDashboardProps {
  onBackToEditor: () => void;
  onOpenPlayerPortal: () => void;
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return iso;
  }
}

function DifficultyPill({
  difficulty,
  suffix,
}: {
  difficulty: DifficultyRating;
  suffix?: string;
}) {
  const meta = DIFFICULTY_META[difficulty];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
    >
      <span>{meta.labelVi}</span>
      {suffix && <span className="opacity-80">{suffix}</span>}
    </span>
  );
}

function OutcomePill({ outcome }: { outcome: AttemptOutcome }) {
  if (outcome === 'won') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> Thành công
      </span>
    );
  }
  if (outcome === 'lost') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
        <XCircle className="h-3 w-3" /> Thất bại
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-200">
      Bỏ dở
    </span>
  );
}

function UsedBoosterBadges({ boosters }: { boosters: PlayAttemptRecord['boosters'] }) {
  const total = sumBoosters(boosters);
  if (total === 0) {
    return <span className="text-[11px] text-slate-500">Không dùng</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-1 text-[11px]">
      {boosters.undo > 0 && (
        <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 font-semibold text-sky-200">
          Quay lại: {boosters.undo}
        </span>
      )}
      {boosters.shuffle > 0 && (
        <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-200">
          Xáo: {boosters.shuffle}
        </span>
      )}
      {boosters.pushOut > 0 && (
        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-200">
          Đẩy 3: {boosters.pushOut}
        </span>
      )}
      {boosters.magnet > 0 && (
        <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 font-semibold text-rose-200">
          Hút: {boosters.magnet}
        </span>
      )}
    </div>
  );
}

export function AnalyticsDashboard({
  onBackToEditor,
  onOpenPlayerPortal,
}: AnalyticsDashboardProps) {
  const isDesktop = useIsDesktop();
  const [attempts, setAttempts] = useState<PlayAttemptRecord[]>([]);
  const [ratings, setRatings] = useState<LevelDifficultyRatingRecord[]>([]);
  const [levels, setLevels] = useState<PlayableLevelEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [source, setSource] = useState<'cloud' | 'local'>(() =>
    isCloudSyncEnabled() ? 'cloud' : 'local',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Filters
  const [filterPlayer, setFilterPlayer] = useState<string>('all');
  const [filterLevel, setFilterLevel] = useState<string>('all');
  const [filterOutcome, setFilterOutcome] = useState<'all' | AttemptOutcome>('all');
  const [filterDifficulty, setFilterDifficulty] = useState<'all' | DifficultyRating>('all');
  const [activeTab, setActiveTab] = useState<'levels' | 'players' | 'ratings' | 'attempts'>(
    'levels',
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [attRes, lvlRes, ratRes] = await Promise.all([
      fetchPlayAttempts(),
      fetchLevelsCatalog(false),
      fetchDifficultyRatings(),
    ]);
    setAttempts(attRes.attempts);
    setLevels(lvlRes.entries);
    setRatings(ratRes.ratings);
    setSource(attRes.source);
    if (attRes.error) {
      setErrorMsg(`Đang dùng dữ liệu local do lỗi kết nối Supabase: ${attRes.error}`);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const overall = useMemo(() => computeOverallAnalytics(attempts), [attempts]);
  const levelSummaries = useMemo(
    () =>
      computeLevelAnalytics(
        attempts,
        levels.map((e) => ({ id: e.level.id, name: e.level.name })),
      ),
    [attempts, levels],
  );
  const playerSummaries = useMemo(() => computePlayerAnalytics(attempts), [attempts]);
  const levelDifficultySummaries = useMemo(
    () =>
      computeLevelDifficultySummaries(
        ratings,
        levels.map((e) => ({ id: e.level.id, name: e.level.name })),
      ),
    [ratings, levels],
  );
  const difficultyByLevelId = useMemo(() => {
    const map = new Map<string, (typeof levelDifficultySummaries)[number]>();
    for (const s of levelDifficultySummaries) map.set(s.levelId, s);
    return map;
  }, [levelDifficultySummaries]);
  const attemptRatingById = useMemo(() => mapAttemptRatingsById(ratings), [ratings]);

  const distinctPlayerNames = useMemo(() => {
    const set = new Set<string>(playerSummaries.map((p) => p.playerName));
    for (const r of ratings) set.add(normalizePlayerName(r.playerName));
    return Array.from(set);
  }, [playerSummaries, ratings]);

  const distinctLevelOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of levels) map.set(e.level.id, e.level.name);
    for (const a of attempts) map.set(a.levelId, a.levelName);
    for (const r of ratings) map.set(r.levelId, r.levelName);
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [attempts, levels, ratings]);

  const filteredAttempts = useMemo(() => {
    return attempts.filter((a) => {
      if (
        filterPlayer !== 'all' &&
        normalizePlayerName(a.playerName).toLowerCase() !==
          normalizePlayerName(filterPlayer).toLowerCase()
      ) {
        return false;
      }
      if (filterLevel !== 'all' && a.levelId !== filterLevel) {
        return false;
      }
      if (filterOutcome !== 'all' && a.outcome !== filterOutcome) {
        return false;
      }
      return true;
    });
  }, [attempts, filterLevel, filterOutcome, filterPlayer]);

  const filteredRatings = useMemo(() => {
    return ratings.filter((r) => {
      if (
        filterPlayer !== 'all' &&
        normalizePlayerName(r.playerName).toLowerCase() !==
          normalizePlayerName(filterPlayer).toLowerCase()
      ) {
        return false;
      }
      if (filterLevel !== 'all' && r.levelId !== filterLevel) {
        return false;
      }
      if (filterDifficulty !== 'all' && r.difficulty !== filterDifficulty) {
        return false;
      }
      return true;
    });
  }, [ratings, filterDifficulty, filterLevel, filterPlayer]);

  const handleExportCsv = () => {
    const target = filteredAttempts.length > 0 ? filteredAttempts : attempts;
    const csv = exportAttemptsToCsv(target, ratings);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carmatch-playtest-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPlayLink = async () => {
    try {
      await navigator.clipboard.writeText(buildRouteUrl('play'));
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const boosterSummary = [
    { key: 'undo', label: 'Quay lại', count: overall.boostersBreakdown.undo, Icon: RotateCcw, tone: 'text-sky-300' },
    { key: 'shuffle', label: 'Xáo trộn', count: overall.boostersBreakdown.shuffle, Icon: Shuffle, tone: 'text-indigo-300' },
    { key: 'pushOut', label: 'Đẩy 3 xe', count: overall.boostersBreakdown.pushOut, Icon: Layers, tone: 'text-amber-300' },
    { key: 'magnet', label: 'Nam châm', count: overall.boostersBreakdown.magnet, Icon: Magnet, tone: 'text-rose-300' },
  ];

  const hasAttemptFilter =
    filterPlayer !== 'all' || filterLevel !== 'all' || filterOutcome !== 'all';
  const hasRatingFilter =
    filterPlayer !== 'all' || filterLevel !== 'all' || filterDifficulty !== 'all';

  return (
    <div className="min-h-screen bg-studio-bg text-slate-50">
      {/* Slim 1-Row Header */}
      <header className="sticky top-0 z-30 border-b border-studio-border bg-studio-panel/95 backdrop-blur-md">
        <div className="mx-auto flex h-[56px] max-w-[1280px] items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onBackToEditor}
              aria-label="Quay về Level Designer"
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-2.5 text-xs font-bold text-slate-100 hover:border-sky-400 sm:px-3"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Editor</span>
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40 sm:flex">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-sm font-bold text-white sm:text-base">
                  <span className="sm:hidden">Thống kê</span>
                  <span className="hidden sm:inline">Playtest Analytics Dashboard</span>
                </h1>
                <div className="flex items-center gap-1 text-[10px] sm:text-[11px]">
                  {source === 'cloud' ? (
                    <>
                      <Cloud className="h-3 w-3 shrink-0 text-emerald-400" />
                      <span className="truncate text-emerald-300">Supabase Cloud</span>
                    </>
                  ) : (
                    <>
                      <HardDrive className="h-3 w-3 shrink-0 text-sky-400" />
                      <span className="truncate text-sky-300">Local Mode</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => void handleCopyPlayLink()}
              title="Copy link gửi người chơi (/#/play)"
              aria-label="Copy link trang người chơi"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-2.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {copiedLink ? 'Đã copy!' : 'Copy link chơi'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenPlayerPortal}
              title="Mở Trang Người chơi (/#/play)"
              aria-label="Mở Trang Người chơi"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span className="hidden lg:inline">Trang chơi</span>
            </button>

            <button
              type="button"
              onClick={() => void loadData()}
              title="Làm mới dữ liệu"
              aria-label="Làm mới dữ liệu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-studio-border bg-studio-elevated text-slate-100 hover:border-sky-400"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              disabled={attempts.length === 0}
              onClick={handleExportCsv}
              aria-label="Export CSV"
              className="flex h-9 items-center gap-1.5 rounded-xl bg-sky-500 px-3 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6">
        {errorMsg && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
            {errorMsg}
          </div>
        )}

        {/* Compact 2x2 KPI Grid on Mobile, 4-col on Desktop */}
        <section className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-studio-border bg-studio-panel p-3.5 shadow sm:p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 sm:text-xs">
              <span>Người chơi</span>
              <Users className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-white tabular-nums sm:text-3xl">
              {overall.uniquePlayers}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
              {levels.filter((l) => l.isPublished).length} màn đang mở
            </div>
          </div>

          <div className="rounded-2xl border border-studio-border bg-studio-panel p-3.5 shadow sm:p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 sm:text-xs">
              <span>Tổng lượt thử</span>
              <Play className="h-4 w-4 text-indigo-400" />
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-white tabular-nums sm:text-3xl">
              {overall.totalAttempts}
            </div>
            <div className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] tabular-nums">
              <span className="text-emerald-300">{overall.wins} thắng</span>
              <span className="text-rose-300">{overall.losses + overall.abandoned} chưa qua</span>
            </div>
          </div>

          <div className="rounded-2xl border border-studio-border bg-studio-panel p-3.5 shadow sm:p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 sm:text-xs">
              <span>Tỉ lệ qua màn</span>
              <Trophy className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-emerald-300 tabular-nums sm:text-3xl">
              {overall.winRatePct}%
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-studio-bg">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-400"
                style={{ width: `${overall.winRatePct}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-studio-border bg-studio-panel p-3.5 shadow sm:p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 sm:text-xs">
              <span>TB qua màn</span>
              <Clock className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-sky-300 tabular-nums sm:text-3xl">
              {overall.wins > 0 ? formatDuration(overall.avgWinDurationSeconds) : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-amber-300 tabular-nums">
              {overall.totalBoostersUsed} trợ giúp · {ratings.length} đánh giá
            </div>
          </div>
        </section>

        {/* Sleek Single-Row Booster Summary Strip */}
        {overall.totalBoostersUsed > 0 && (
          <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-studio-border bg-studio-panel/90 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>Trợ giúp đã dùng:</span>
            </span>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {boosterSummary.map(({ key, label, count, Icon, tone }) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 rounded-lg bg-studio-bg px-2 py-1 text-[11px] font-semibold text-slate-200 tabular-nums"
                >
                  <Icon className={`h-3 w-3 ${tone}`} />
                  <span>{label}:</span>
                  <strong className="text-white">{count}</strong>
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Empty State */}
        {!loading && attempts.length === 0 && ratings.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-studio-border bg-studio-panel px-5 py-10 text-center">
            <p className="font-display text-base font-bold text-white sm:text-lg">
              Chưa có lượt chơi nào được ghi nhận
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
              Gửi link trang chơi thử cho bạn bè hoặc tự mở chơi thử — kết quả thời gian, trợ giúp, độ khó và thắng/thua sẽ hiện ngay tại đây.
            </p>
            <button
              type="button"
              onClick={onOpenPlayerPortal}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-5 font-display text-sm font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Mở Trang Người chơi</span>
            </button>
          </section>
        ) : (
          /* Main Analytics Card with Clean 4-Tab Switcher */
          <section className="space-y-3.5 rounded-2xl border border-studio-border bg-studio-panel p-3.5 shadow-lg sm:space-y-4 sm:p-5">
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-studio-bg/80 p-1 sm:inline-flex sm:gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('levels')}
                className={`rounded-lg px-2 py-2 text-[11px] font-bold transition sm:px-4 sm:text-xs ${
                  activeTab === 'levels'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Màn ({levelSummaries.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('players')}
                className={`rounded-lg px-2 py-2 text-[11px] font-bold transition sm:px-4 sm:text-xs ${
                  activeTab === 'players'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <span className="hidden sm:inline">Theo </span>Người chơi ({playerSummaries.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ratings')}
                className={`rounded-lg px-2 py-2 text-[11px] font-bold transition sm:px-4 sm:text-xs ${
                  activeTab === 'ratings'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Độ khó ({ratings.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('attempts')}
                className={`rounded-lg px-2 py-2 text-[11px] font-bold transition sm:px-4 sm:text-xs ${
                  activeTab === 'attempts'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Lịch sử ({filteredAttempts.length})
              </button>
            </div>

            {/* TAB 1: BY LEVEL */}
            {activeTab === 'levels' &&
              (isDesktop ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-studio-border text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-2.5 pr-3">Màn chơi</th>
                        <th className="px-2 py-2.5 text-center">Độ khó đánh giá</th>
                        <th className="px-2 py-2.5 text-center">Người chơi</th>
                        <th className="px-2 py-2.5 text-center">Thắng / Tổng</th>
                        <th className="px-3 py-2.5">Tỉ lệ thắng</th>
                        <th className="px-2 py-2.5 text-center">TB qua màn</th>
                        <th className="py-2.5 pl-2 text-right">TB trợ giúp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-studio-border/60 tabular-nums">
                      {levelSummaries.map((lvl) => {
                        const diffSum = difficultyByLevelId.get(lvl.levelId);
                        return (
                          <tr
                            key={lvl.levelId}
                            className="cursor-pointer transition hover:bg-studio-elevated/50"
                            onClick={() => {
                              setFilterLevel(lvl.levelId);
                              setFilterPlayer('all');
                              setActiveTab('attempts');
                            }}
                          >
                            <td className="py-3 pr-3 font-semibold text-white">{lvl.levelName}</td>
                            <td className="px-2 py-3 text-center">
                              {diffSum?.dominantDifficulty ? (
                                <DifficultyPill
                                  difficulty={diffSum.dominantDifficulty}
                                  suffix={`(${diffSum.totalRatings})`}
                                />
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                            <td className="px-2 py-3 text-center text-slate-200">
                              {lvl.uniquePlayers}
                            </td>
                            <td className="px-2 py-3 text-center">
                              <span className="font-bold text-emerald-300">{lvl.wins}</span>
                              <span className="text-slate-400"> / {lvl.totalAttempts}</span>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-20 overflow-hidden rounded-full bg-studio-bg">
                                  <div
                                    className={`h-full rounded-full ${
                                      lvl.winRatePct >= 65
                                        ? 'bg-emerald-400'
                                        : lvl.winRatePct >= 35
                                          ? 'bg-amber-400'
                                          : 'bg-rose-400'
                                    }`}
                                    style={{ width: `${lvl.winRatePct}%` }}
                                  />
                                </div>
                                <span className="font-bold text-slate-200">{lvl.winRatePct}%</span>
                              </div>
                            </td>
                            <td className="px-2 py-3 text-center font-semibold text-sky-300">
                              {lvl.wins > 0 ? formatDuration(lvl.avgWinDurationSeconds) : '—'}
                            </td>
                            <td className="py-3 pl-2 text-right font-semibold text-amber-300">
                              {lvl.avgBoostersPerAttempt}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {levelSummaries.map((lvl) => {
                    const diffSum = difficultyByLevelId.get(lvl.levelId);
                    return (
                      <button
                        key={lvl.levelId}
                        type="button"
                        onClick={() => {
                          setFilterLevel(lvl.levelId);
                          setFilterPlayer('all');
                          setActiveTab('attempts');
                        }}
                        className="flex w-full flex-col gap-2 rounded-xl border border-studio-border bg-studio-elevated/70 p-3 text-left transition active:scale-[0.99]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-display text-sm font-bold text-white">
                              {lvl.levelName}
                            </span>
                            {diffSum?.dominantDifficulty && (
                              <DifficultyPill
                                difficulty={diffSum.dominantDifficulty}
                                suffix={`(${diffSum.totalRatings})`}
                              />
                            )}
                          </div>
                          <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-300 tabular-nums">
                            {lvl.winRatePct}%
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-studio-bg">
                          <div
                            className={`h-full rounded-full ${
                              lvl.winRatePct >= 65
                                ? 'bg-emerald-400'
                                : lvl.winRatePct >= 35
                                  ? 'bg-amber-400'
                                  : 'bg-rose-400'
                            }`}
                            style={{ width: `${lvl.winRatePct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 tabular-nums">
                          <span>
                            {lvl.uniquePlayers} người ·{' '}
                            <strong className="text-emerald-300">{lvl.wins}</strong>/
                            {lvl.totalAttempts} lượt thắng
                          </span>
                          <span>
                            TB {lvl.wins > 0 ? formatDuration(lvl.avgWinDurationSeconds) : '—'} ·{' '}
                            {lvl.avgBoostersPerAttempt} trợ giúp
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}

            {/* TAB 2: BY PLAYER */}
            {activeTab === 'players' &&
              (isDesktop ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-studio-border text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-2.5 pr-3">Người chơi</th>
                        <th className="px-2 py-2.5 text-center">Màn đã qua</th>
                        <th className="px-2 py-2.5 text-center">Thắng / Thua</th>
                        <th className="px-2 py-2.5 text-center">Tổng thời gian</th>
                        <th className="px-2 py-2.5 text-center">Trợ giúp</th>
                        <th className="py-2.5 pl-2 text-right">Gần nhất</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-studio-border/60 tabular-nums">
                      {playerSummaries.map((p) => (
                        <tr
                          key={p.playerName}
                          className="cursor-pointer transition hover:bg-studio-elevated/50"
                          onClick={() => {
                            setFilterPlayer(p.playerName);
                            setFilterLevel('all');
                            setActiveTab('attempts');
                          }}
                        >
                          <td className="py-3 pr-3 font-bold text-sky-300">{p.playerName}</td>
                          <td className="px-2 py-3 text-center text-white">
                            {p.levelsCleared} / {p.levelsPlayed}
                          </td>
                          <td className="px-2 py-3 text-center">
                            <span className="font-bold text-emerald-300">{p.wins}</span>
                            <span className="text-slate-500"> / </span>
                            <span className="font-bold text-rose-300">
                              {p.losses + p.abandoned}
                            </span>
                          </td>
                          <td className="px-2 py-3 text-center font-semibold text-slate-200">
                            {formatDuration(p.totalDurationSeconds)}
                          </td>
                          <td className="px-2 py-3 text-center font-semibold text-amber-300">
                            {p.totalBoostersUsed}
                          </td>
                          <td className="py-3 pl-2 text-right text-slate-400">
                            {formatDateTime(p.lastPlayedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {playerSummaries.map((p) => (
                    <button
                      key={p.playerName}
                      type="button"
                      onClick={() => {
                        setFilterPlayer(p.playerName);
                        setFilterLevel('all');
                        setActiveTab('attempts');
                      }}
                      className="flex w-full flex-col gap-1.5 rounded-xl border border-studio-border bg-studio-elevated/70 p-3 text-left transition active:scale-[0.99]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-sm font-bold text-sky-300">
                          {p.playerName}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-white tabular-nums">
                          {p.levelsCleared}/{p.levelsPlayed} màn
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 tabular-nums">
                        <span>
                          <strong className="text-emerald-300">{p.wins}</strong> thắng ·{' '}
                          <strong className="text-rose-300">{p.losses + p.abandoned}</strong> chưa qua
                        </span>
                        <span>
                          {formatDuration(p.totalDurationSeconds)} ·{' '}
                          <strong className="text-amber-300">{p.totalBoostersUsed}</strong> trợ giúp
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ))}

            {/* TAB 3: PLAYER DIFFICULTY RATINGS */}
            {activeTab === 'ratings' && (
              <div className="space-y-4">
                {ratings.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-studio-border p-8 text-center">
                    <Gauge className="mx-auto h-7 w-7 text-slate-500" />
                    <p className="mt-2 font-display text-sm font-bold text-white">
                      Chưa có đánh giá độ khó nào
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Sau khi người chơi hoàn thành màn tự tạo, họ có thể chọn nhãn Dễ / Vừa / Khó / Siêu khó và kết quả sẽ hiện tại đây.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Per-level Difficulty Distribution Summary */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {levelDifficultySummaries.map((sum) => (
                        <div
                          key={sum.levelId}
                          className="space-y-2 rounded-xl border border-studio-border bg-studio-bg/70 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-display text-xs font-bold text-white">
                              {sum.levelName}
                            </span>
                            {sum.dominantDifficulty && (
                              <DifficultyPill difficulty={sum.dominantDifficulty} />
                            )}
                          </div>

                          {/* Segmented Proportion Bar */}
                          <div className="flex h-2 w-full overflow-hidden rounded-full bg-studio-panel">
                            {DIFFICULTY_RATINGS.map((diff) => {
                              const pct =
                                sum.totalRatings > 0
                                  ? (sum.counts[diff] / sum.totalRatings) * 100
                                  : 0;
                              if (pct <= 0) return null;
                              return (
                                <div
                                  key={diff}
                                  className={DIFFICULTY_META[diff].barClass}
                                  style={{ width: `${pct}%` }}
                                />
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-300 tabular-nums">
                            {DIFFICULTY_RATINGS.map((diff) =>
                              sum.counts[diff] > 0 ? (
                                <span key={diff}>
                                  {DIFFICULTY_META[diff].labelVi}:{' '}
                                  <strong className="text-white">{sum.counts[diff]}</strong>
                                </span>
                              ) : null,
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Filter Bar for Ratings Log */}
                    <div className="grid grid-cols-1 gap-2 rounded-xl border border-studio-border bg-studio-bg/70 p-2.5 text-xs sm:flex sm:flex-wrap sm:items-center">
                      <div className="hidden items-center text-slate-400 sm:flex">
                        <Filter className="h-3.5 w-3.5" />
                      </div>
                      <select
                        aria-label="Lọc đánh giá theo người chơi"
                        value={filterPlayer}
                        onChange={(e) => setFilterPlayer(e.target.value)}
                        className="h-9 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
                      >
                        <option value="all">Tất cả người chơi</option>
                        {distinctPlayerNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Lọc đánh giá theo màn chơi"
                        value={filterLevel}
                        onChange={(e) => setFilterLevel(e.target.value)}
                        className="h-9 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
                      >
                        <option value="all">Tất cả màn chơi</option>
                        {distinctLevelOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.name}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Lọc theo nhãn độ khó"
                        value={filterDifficulty}
                        onChange={(e) =>
                          setFilterDifficulty(e.target.value as 'all' | DifficultyRating)
                        }
                        className="h-9 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
                      >
                        <option value="all">Mọi độ khó</option>
                        {DIFFICULTY_RATINGS.map((d) => (
                          <option key={d} value={d}>
                            {DIFFICULTY_META[d].labelVi}
                          </option>
                        ))}
                      </select>

                      {hasRatingFilter && (
                        <button
                          type="button"
                          onClick={() => {
                            setFilterPlayer('all');
                            setFilterLevel('all');
                            setFilterDifficulty('all');
                          }}
                          className="h-9 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          Xóa lọc
                        </button>
                      )}
                    </div>

                    {/* Who Rated What Log */}
                    {isDesktop ? (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-studio-border text-[11px] uppercase tracking-wider text-slate-400">
                              <th className="py-2.5 pr-3">Người chơi</th>
                              <th className="px-2 py-2.5">Màn chơi</th>
                              <th className="px-2 py-2.5">Nhãn độ khó</th>
                              <th className="py-2.5 pl-2 text-right">Thời điểm</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-studio-border/60 tabular-nums">
                            {filteredRatings.map((r) => (
                              <tr key={r.id} className="hover:bg-studio-elevated/40">
                                <td className="py-2.5 pr-3 font-bold text-sky-300">
                                  {r.playerName}
                                </td>
                                <td className="px-2 py-2.5 font-medium text-white">
                                  {r.levelName}
                                </td>
                                <td className="px-2 py-2.5">
                                  <DifficultyPill difficulty={r.difficulty} />
                                </td>
                                <td className="py-2.5 pl-2 text-right text-slate-400">
                                  {formatDateTime(r.updatedAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredRatings.map((r) => (
                          <div
                            key={r.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-elevated/70 p-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-bold text-white">{r.levelName}</div>
                              <div className="text-[11px] text-slate-400 tabular-nums">
                                <strong className="text-sky-300">{r.playerName}</strong> ·{' '}
                                {formatDateTime(r.updatedAt)}
                              </div>
                            </div>
                            <DifficultyPill difficulty={r.difficulty} />
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* TAB 4: DETAILED ATTEMPT HISTORY */}
            {activeTab === 'attempts' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-studio-border bg-studio-bg/70 p-2.5 text-xs sm:flex sm:flex-wrap sm:items-center">
                  <div className="hidden items-center text-slate-400 sm:flex">
                    <Filter className="h-3.5 w-3.5" />
                  </div>
                  <select
                    aria-label="Lọc theo người chơi"
                    value={filterPlayer}
                    onChange={(e) => setFilterPlayer(e.target.value)}
                    className="h-9 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
                  >
                    <option value="all">Tất cả người chơi</option>
                    {distinctPlayerNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Lọc theo màn chơi"
                    value={filterLevel}
                    onChange={(e) => setFilterLevel(e.target.value)}
                    className="h-9 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
                  >
                    <option value="all">Tất cả màn chơi</option>
                    {distinctLevelOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Lọc theo kết quả"
                    value={filterOutcome}
                    onChange={(e) =>
                      setFilterOutcome(e.target.value as 'all' | AttemptOutcome)
                    }
                    className="h-9 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
                  >
                    <option value="all">Mọi kết quả</option>
                    <option value="won">Thành công</option>
                    <option value="lost">Thất bại</option>
                    <option value="abandoned">Chơi lại / Bỏ dở</option>
                  </select>

                  {hasAttemptFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterPlayer('all');
                        setFilterLevel('all');
                        setFilterOutcome('all');
                      }}
                      className="h-9 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                    >
                      Xóa lọc
                    </button>
                  )}
                </div>

                {isDesktop ? (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-studio-border text-[11px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 pr-3">Người chơi</th>
                          <th className="px-2 py-2.5">Màn chơi</th>
                          <th className="px-2 py-2.5 text-center">Lần</th>
                          <th className="px-2 py-2.5">Kết quả</th>
                          <th className="px-2 py-2.5 text-center">Độ khó</th>
                          <th className="px-2 py-2.5 text-center">Thời gian</th>
                          <th className="px-2 py-2.5">Trợ giúp đã dùng</th>
                          <th className="py-2.5 pl-2 text-right">Thời điểm</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-studio-border/60 tabular-nums">
                        {filteredAttempts.map((a) => {
                          const diff = attemptRatingById.get(a.id);
                          return (
                            <tr key={a.id} className="hover:bg-studio-elevated/40">
                              <td className="py-2.5 pr-3 font-bold text-sky-300">
                                {a.playerName}
                              </td>
                              <td className="px-2 py-2.5 font-medium text-white">{a.levelName}</td>
                              <td className="px-2 py-2.5 text-center font-bold text-slate-300">
                                #{a.attemptNumber}
                              </td>
                              <td className="px-2 py-2.5">
                                <OutcomePill outcome={a.outcome} />
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                {diff ? (
                                  <DifficultyPill difficulty={diff} />
                                ) : (
                                  <span className="text-slate-500">—</span>
                                )}
                              </td>
                              <td className="px-2 py-2.5 text-center font-semibold text-sky-200">
                                {formatDuration(a.durationSeconds)}
                                <span className="ml-1 text-[10px] text-slate-400">
                                  ({a.movesCount} bước)
                                </span>
                              </td>
                              <td className="px-2 py-2.5">
                                <UsedBoosterBadges boosters={a.boosters} />
                              </td>
                              <td className="py-2.5 pl-2 text-right text-slate-400">
                                {formatDateTime(a.createdAt)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredAttempts.map((a) => {
                      const diff = attemptRatingById.get(a.id);
                      return (
                        <div
                          key={a.id}
                          className="space-y-2 rounded-xl border border-studio-border bg-studio-elevated/70 p-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate font-bold text-white">{a.levelName}</div>
                              <div className="text-[11px] text-slate-400 tabular-nums">
                                <strong className="text-sky-300">{a.playerName}</strong> · Lần #
                                {a.attemptNumber} · {formatDateTime(a.createdAt)}
                              </div>
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-1">
                              <OutcomePill outcome={a.outcome} />
                              {diff && <DifficultyPill difficulty={diff} />}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-studio-border/60 pt-2 text-[11px] tabular-nums">
                            <span className="font-semibold text-sky-200">
                              {formatDuration(a.durationSeconds)} · {a.movesCount} bước
                            </span>
                            <UsedBoosterBadges boosters={a.boosters} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
