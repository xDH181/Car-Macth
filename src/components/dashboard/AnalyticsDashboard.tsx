import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Cloud,
  Download,
  Filter,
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
  computeLevelAnalytics,
  computeOverallAnalytics,
  computePlayerAnalytics,
  exportAttemptsToCsv,
  formatDuration,
  normalizePlayerName,
  type AttemptOutcome,
  type PlayAttemptRecord,
} from '../../engine';
import { buildRouteUrl } from '../../hooks/useHashRoute';
import {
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

export function AnalyticsDashboard({
  onBackToEditor,
  onOpenPlayerPortal,
}: AnalyticsDashboardProps) {
  const [attempts, setAttempts] = useState<PlayAttemptRecord[]>([]);
  const [levels, setLevels] = useState<PlayableLevelEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [source, setSource] = useState<'cloud' | 'local'>(() =>
    isCloudSyncEnabled() ? 'cloud' : 'local',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Filters for Attempt Log
  const [filterPlayer, setFilterPlayer] = useState<string>('all');
  const [filterLevel, setFilterLevel] = useState<string>('all');
  const [filterOutcome, setFilterOutcome] = useState<'all' | AttemptOutcome>('all');
  const [activeTab, setActiveTab] = useState<'levels' | 'players' | 'attempts'>('levels');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [attRes, lvlRes] = await Promise.all([
      fetchPlayAttempts(),
      fetchLevelsCatalog(false),
    ]);
    setAttempts(attRes.attempts);
    setLevels(lvlRes.entries);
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

  const distinctPlayerNames = useMemo(
    () => playerSummaries.map((p) => p.playerName),
    [playerSummaries],
  );

  const distinctLevelOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of levels) map.set(e.level.id, e.level.name);
    for (const a of attempts) map.set(a.levelId, a.levelName);
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [attempts, levels]);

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

  const handleExportCsv = () => {
    const target = filteredAttempts.length > 0 ? filteredAttempts : attempts;
    const csv = exportAttemptsToCsv(target);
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

  const boosterTotals = [
    {
      key: 'undo',
      label: 'Quay lại (Undo)',
      count: overall.boostersBreakdown.undo,
      color: 'bg-sky-400',
      Icon: RotateCcw,
    },
    {
      key: 'shuffle',
      label: 'Xáo trộn (Shuffle)',
      count: overall.boostersBreakdown.shuffle,
      color: 'bg-indigo-400',
      Icon: Shuffle,
    },
    {
      key: 'pushOut',
      label: 'Đẩy 3 xe',
      count: overall.boostersBreakdown.pushOut,
      color: 'bg-amber-400',
      Icon: Layers,
    },
    {
      key: 'magnet',
      label: 'Nam châm',
      count: overall.boostersBreakdown.magnet,
      color: 'bg-rose-400',
      Icon: Magnet,
    },
  ];

  return (
    <div className="min-h-screen bg-studio-bg text-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-studio-border bg-studio-panel/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onBackToEditor}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-bold text-slate-100 hover:border-sky-400"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Level Designer</span>
            </button>

            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-base font-bold text-white">
                  Playtest Analytics Dashboard
                </h1>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                  {source === 'cloud' ? (
                    <>
                      <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Supabase Cloud</span>
                    </>
                  ) : (
                    <>
                      <HardDrive className="h-3.5 w-3.5 text-sky-400" />
                      <span className="text-sky-300">
                        Local Demo Mode (điền .env.local để đồng bộ Cloud)
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyPlayLink()}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-3 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{copiedLink ? 'Đã copy link!' : 'Copy link /#/play'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPlayerPortal}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Mở Trang Người chơi</span>
            </button>

            <button
              type="button"
              onClick={() => void loadData()}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-slate-100 hover:border-sky-400"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>

            <button
              type="button"
              disabled={attempts.length === 0}
              onClick={handleExportCsv}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
        {errorMsg && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            {errorMsg}
          </div>
        )}

        {/* 4 KPI Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Tổng người chơi</span>
              <Users className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white tabular-nums">
              {overall.uniquePlayers}
            </div>
            <div className="mt-1 text-xs text-slate-400 tabular-nums">
              Trên {levels.filter((l) => l.isPublished).length} màn đang mở
            </div>
          </div>

          <div className="rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Tổng lượt thử</span>
              <Play className="h-4 w-4 text-indigo-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white tabular-nums">
              {overall.totalAttempts}
            </div>
            <div className="mt-1 flex flex-wrap gap-2 text-xs tabular-nums">
              <span className="text-emerald-300">Thắng: {overall.wins}</span>
              <span className="text-rose-300">Thua: {overall.losses}</span>
              <span className="text-amber-300">Bỏ dở: {overall.abandoned}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Tỉ lệ vượt màn</span>
              <Trophy className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-emerald-300 tabular-nums">
              {overall.winRatePct}%
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-studio-bg">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-400"
                style={{ width: `${overall.winRatePct}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Thời gian TB qua màn &amp; Trợ giúp</span>
              <Clock className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="font-display text-3xl font-extrabold text-sky-300 tabular-nums">
                {formatDuration(overall.avgWinDurationSeconds)}
              </span>
              <span className="text-xs font-bold text-amber-300 tabular-nums">
                · {overall.totalBoostersUsed} trợ giúp
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Trung bình trên các lượt vượt màn thành công
            </div>
          </div>
        </section>

        {/* Booster Usage Distribution Strip */}
        <section className="rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-sm font-bold text-white">
                Tần suất sử dụng 4 quyền trợ giúp
              </h2>
            </div>
            <span className="text-xs text-slate-400 tabular-nums">
              Tổng cộng {overall.totalBoostersUsed} lần kích hoạt
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {boosterTotals.map(({ key, label, count, color, Icon }) => {
              const share =
                overall.totalBoostersUsed > 0
                  ? Math.round((count / overall.totalBoostersUsed) * 100)
                  : 0;
              return (
                <div
                  key={key}
                  className="rounded-xl border border-studio-border bg-studio-bg/70 p-3"
                >
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Icon className="h-3.5 w-3.5 text-slate-400" />
                      {label}
                    </span>
                    <span className="font-bold text-white tabular-nums">{count}</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-studio-panel">
                    <div className={`h-full rounded-full ${color}`} style={{ width: `${share}%` }} />
                  </div>
                  <div className="mt-1 text-right text-[10px] text-slate-400 tabular-nums">
                    {share}%
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Empty State CTA when 0 attempts */}
        {!loading && attempts.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-studio-border bg-studio-panel p-10 text-center">
            <p className="font-display text-lg font-bold text-white">
              Chưa có dữ liệu lượt chơi nào
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-300">
              Hãy mở <strong>Trang Người chơi (/#/play)</strong> để tự chơi thử hoặc gửi link cho bạn bè chơi thử các màn bạn đã tạo — mọi thông số thời gian, số lượt trợ giúp và thắng/thua sẽ hiển thị ngay tại đây!
            </p>
            <button
              type="button"
              onClick={onOpenPlayerPortal}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-5 font-display text-sm font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Mở Trang Người chơi (/#/play)</span>
            </button>
          </section>
        ) : (
          /* Main Analytics Views: Tabs */
          <section className="space-y-4 rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border pb-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('levels')}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    activeTab === 'levels'
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-studio-elevated text-slate-300 hover:text-white'
                  }`}
                >
                  Theo Màn chơi ({levelSummaries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('players')}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    activeTab === 'players'
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-studio-elevated text-slate-300 hover:text-white'
                  }`}
                >
                  Theo Người chơi ({playerSummaries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('attempts')}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    activeTab === 'attempts'
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-studio-elevated text-slate-300 hover:text-white'
                  }`}
                >
                  Chi tiết từng lượt thử ({filteredAttempts.length})
                </button>
              </div>
            </div>

            {/* TAB 1: LEVEL DIFFICULTY TABLE */}
            {activeTab === 'levels' && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-studio-border text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-3">Tên màn chơi</th>
                      <th className="px-2 py-2.5 text-center">Người chơi</th>
                      <th className="px-2 py-2.5 text-center">Lượt thử</th>
                      <th className="px-2 py-2.5 text-center">Thành công</th>
                      <th className="px-2 py-2.5 text-center">Thất bại / Bỏ dở</th>
                      <th className="px-3 py-2.5">Tỉ lệ thắng</th>
                      <th className="px-2 py-2.5 text-center">TG TB qua màn</th>
                      <th className="py-2.5 pl-2 text-right">Trợ giúp (U/S/Đ/H)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-studio-border/60 tabular-nums">
                    {levelSummaries.map((lvl) => (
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
                        <td className="px-2 py-3 text-center text-slate-200">{lvl.uniquePlayers}</td>
                        <td className="px-2 py-3 text-center font-bold text-white">
                          {lvl.totalAttempts}
                        </td>
                        <td className="px-2 py-3 text-center font-bold text-emerald-300">
                          {lvl.wins}
                        </td>
                        <td className="px-2 py-3 text-center font-bold text-rose-300">
                          {lvl.losses + lvl.abandoned}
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
                        <td className="py-3 pl-2 text-right text-slate-300">
                          {lvl.boostersBreakdown.undo}/{lvl.boostersBreakdown.shuffle}/
                          {lvl.boostersBreakdown.pushOut}/{lvl.boostersBreakdown.magnet}
                          <span className="ml-1.5 text-[11px] text-amber-300">
                            (TB {lvl.avgBoostersPerAttempt})
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 2: PLAYER SUMMARY TABLE */}
            {activeTab === 'players' && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-studio-border text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-3">Người chơi</th>
                      <th className="px-2 py-2.5 text-center">Màn đã qua</th>
                      <th className="px-2 py-2.5 text-center">Tổng lượt</th>
                      <th className="px-2 py-2.5 text-center">Thành công</th>
                      <th className="px-2 py-2.5 text-center">Thất bại / Bỏ dở</th>
                      <th className="px-2 py-2.5 text-center">Tổng thời gian</th>
                      <th className="px-2 py-2.5 text-center">Trợ giúp (U/S/Đ/H)</th>
                      <th className="py-2.5 pl-2 text-right">Hoạt động gần nhất</th>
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
                        <td className="px-2 py-3 text-center font-bold text-white">
                          {p.totalAttempts}
                        </td>
                        <td className="px-2 py-3 text-center font-bold text-emerald-300">
                          {p.wins}
                        </td>
                        <td className="px-2 py-3 text-center font-bold text-rose-300">
                          {p.losses + p.abandoned}
                        </td>
                        <td className="px-2 py-3 text-center font-semibold text-slate-200">
                          {formatDuration(p.totalDurationSeconds)}
                        </td>
                        <td className="px-2 py-3 text-center text-amber-200">
                          {p.totalBoostersUsed}{' '}
                          <span className="text-[11px] text-slate-400">
                            ({p.boostersBreakdown.undo}/{p.boostersBreakdown.shuffle}/
                            {p.boostersBreakdown.pushOut}/{p.boostersBreakdown.magnet})
                          </span>
                        </td>
                        <td className="py-3 pl-2 text-right text-slate-400">
                          {formatDateTime(p.lastPlayedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 3: DETAILED ATTEMPT HISTORY WITH FILTERS */}
            {activeTab === 'attempts' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-studio-border bg-studio-bg/70 p-2.5 text-xs">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    aria-label="Lọc theo người chơi"
                    value={filterPlayer}
                    onChange={(e) => setFilterPlayer(e.target.value)}
                    className="h-8 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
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
                    className="h-8 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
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
                    className="h-8 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-white"
                  >
                    <option value="all">Mọi kết quả</option>
                    <option value="won">Thành công (Thắng)</option>
                    <option value="lost">Thất bại (Thua)</option>
                    <option value="abandoned">Chơi lại / Bỏ dở</option>
                  </select>

                  {(filterPlayer !== 'all' ||
                    filterLevel !== 'all' ||
                    filterOutcome !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterPlayer('all');
                        setFilterLevel('all');
                        setFilterOutcome('all');
                      }}
                      className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                    >
                      Xóa bộ lọc
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-studio-border text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-2.5 pr-3">Người chơi</th>
                        <th className="px-2 py-2.5">Màn chơi</th>
                        <th className="px-2 py-2.5 text-center">Lần thử</th>
                        <th className="px-2 py-2.5">Kết quả</th>
                        <th className="px-2 py-2.5 text-center">Thời gian</th>
                        <th className="px-2 py-2.5 text-center">Số bước</th>
                        <th className="px-2 py-2.5">Trợ giúp đã dùng (lượt này)</th>
                        <th className="py-2.5 pl-2 text-right">Thời điểm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-studio-border/60 tabular-nums">
                      {filteredAttempts.map((a) => (
                        <tr key={a.id} className="hover:bg-studio-elevated/40">
                          <td className="py-2.5 pr-3 font-bold text-sky-300">{a.playerName}</td>
                          <td className="px-2 py-2.5 font-medium text-white">{a.levelName}</td>
                          <td className="px-2 py-2.5 text-center font-bold text-slate-200">
                            #{a.attemptNumber}
                          </td>
                          <td className="px-2 py-2.5">
                            {a.outcome === 'won' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" /> Thành công
                              </span>
                            ) : a.outcome === 'lost' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
                                <XCircle className="h-3 w-3" /> Thất bại
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                                Chơi lại / Bỏ dở
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-2.5 text-center font-semibold text-sky-200">
                            {formatDuration(a.durationSeconds)}
                          </td>
                          <td className="px-2 py-2.5 text-center text-slate-200">
                            {a.movesCount}
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded bg-studio-bg px-1.5 py-0.5 text-sky-200">
                                Undo: {a.boosters.undo}
                              </span>
                              <span className="rounded bg-studio-bg px-1.5 py-0.5 text-indigo-200">
                                Shuffle: {a.boosters.shuffle}
                              </span>
                              <span className="rounded bg-studio-bg px-1.5 py-0.5 text-amber-200">
                                Đẩy 3: {a.boosters.pushOut}
                              </span>
                              <span className="rounded bg-studio-bg px-1.5 py-0.5 text-rose-200">
                                Hút: {a.boosters.magnet}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 pl-2 text-right text-slate-400">
                            {formatDateTime(a.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
