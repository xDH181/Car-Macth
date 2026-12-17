import { useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  CopyPlus,
  Download,
  FolderOpen,
  Menu,
  Minus,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Share2,
  Star,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import {
  MAX_GRID_SIZE,
  MIN_GRID_SIZE,
  type LevelDefinition,
  type ValidationReport,
} from '../../engine';

interface TopBarProps {
  isDesktop: boolean;
  level: LevelDefinition;
  validation: ValidationReport;
  savedCount: number;
  isCurrentSaved: boolean;
  hasUnsavedChanges: boolean;
  isPlaying: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onChangeName: (name: string) => void;
  onChangeSize: (rows: number, cols: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onSaveAsNew: () => void;
  onDownloadJson: () => void;
  onOpenLevelsModal: () => void;
  onStartPlaytest: () => void;
  onStopPlaytest: () => void;
  onResetPlaytest: () => void;
  onOpenPlayerPortal: () => void;
  onOpenOfficialPortal: () => void;
  onOpenDashboard: () => void;
  onCopyPlayLink: () => void;
  onCopyOfficialLink: () => void;
}

export function TopBar({
  isDesktop,
  level,
  validation,
  savedCount,
  isCurrentSaved,
  hasUnsavedChanges,
  isPlaying,
  canUndo,
  canRedo,
  onChangeName,
  onChangeSize,
  onUndo,
  onRedo,
  onSave,
  onSaveAsNew,
  onDownloadJson,
  onOpenLevelsModal,
  onStartPlaytest,
  onStopPlaytest,
  onResetPlaytest,
  onOpenPlayerPortal,
  onOpenOfficialPortal,
  onOpenDashboard,
  onCopyPlayLink,
  onCopyOfficialLink,
}: TopBarProps) {
  const errCount = validation.issues.filter((i) => i.severity === 'error').length;
  const [rowsDraft, setRowsDraft] = useState(String(level.rows));
  const [colsDraft, setColsDraft] = useState(String(level.cols));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setRowsDraft(String(level.rows));
    setColsDraft(String(level.cols));
  }, [level.rows, level.cols]);

  useEffect(() => {
    if (isPlaying || isDesktop) {
      setMobileMenuOpen(false);
    }
  }, [isPlaying, isDesktop]);

  const commitRows = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setRowsDraft(String(level.rows));
      return;
    }
    const clamped = Math.max(MIN_GRID_SIZE, Math.min(MAX_GRID_SIZE, parsed));
    setRowsDraft(String(clamped));
    if (clamped !== level.rows) onChangeSize(clamped, level.cols);
  };

  const commitCols = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setColsDraft(String(level.cols));
      return;
    }
    const clamped = Math.max(MIN_GRID_SIZE, Math.min(MAX_GRID_SIZE, parsed));
    setColsDraft(String(clamped));
    if (clamped !== level.cols) onChangeSize(level.rows, clamped);
  };

  // =========================================================================
  // MOBILE / PORTRAIT ULTRA-SLIM 1-ROW HEADER (52px tall!) + COLLAPSIBLE MENU
  // =========================================================================
  if (!isDesktop) {
    return (
      <header className="sticky top-0 z-50 border-b border-studio-border bg-studio-panel/95 backdrop-blur-md">
        <div className="flex h-[52px] items-center justify-between gap-1.5 px-2.5">
          {isPlaying ? (
            <>
              <button
                type="button"
                onClick={onStopPlaytest}
                className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 px-3 font-display text-xs font-extrabold text-slate-950 shadow-[0_2px_0_#b45309]"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Sửa</span>
              </button>

              <div className="min-w-0 flex-1 truncate text-center font-display text-xs font-bold text-emerald-200">
                {level.name}
              </div>

              <button
                type="button"
                onClick={onResetPlaytest}
                className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-studio-border bg-studio-elevated px-3 text-xs font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5 text-sky-300" />
                <span>Chơi lại</span>
              </button>
            </>
          ) : (
            <>
              {/* Left: Menu trigger + tappable Level Title + Grid Size badge */}
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  aria-label="Mở menu công cụ"
                  aria-expanded={mobileMenuOpen}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                    mobileMenuOpen
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-studio-border bg-studio-elevated text-slate-100'
                  }`}
                >
                  {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-studio-border/80 bg-studio-bg/80 px-2.5 py-1.5 text-left"
                >
                  <span className="truncate text-xs font-bold text-white">{level.name}</span>
                  <span className="shrink-0 rounded bg-studio-elevated px-1.5 py-0.5 text-[10px] font-bold text-sky-300 tabular-nums">
                    {level.rows}×{level.cols}
                  </span>
                </button>
              </div>

              {/* Right: High-frequency 1-tap actions (Undo, Redo, Save, Play) */}
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={onUndo}
                  title="Hoàn tác (Ctrl+Z)"
                  aria-label="Hoàn tác"
                  className="flex h-9 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-slate-200 disabled:opacity-35"
                >
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={onRedo}
                  title="Làm lại (Ctrl+Y)"
                  aria-label="Làm lại"
                  className="flex h-9 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-slate-200 disabled:opacity-35"
                >
                  <Redo2 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onSave}
                  title="Lưu màn chơi vào trình duyệt (Ctrl+S)"
                  aria-label="Lưu màn chơi"
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                    hasUnsavedChanges
                      ? 'border-sky-400 bg-sky-500/30 text-white'
                      : isCurrentSaved
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                        : 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                  }`}
                >
                  {isCurrentSaved && !hasUnsavedChanges ? (
                    <Check className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onStartPlaytest}
                  className="flex h-9 items-center gap-1 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 px-3 font-display text-xs font-extrabold text-slate-950 shadow-[0_2px_0_#15803d] active:translate-y-0.5"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Chơi</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Collapsible Mobile Menu Drawer (overlays cleanly without shifting the board!) */}
        {mobileMenuOpen && !isPlaying && (
          <>
            <div
              className="fixed inset-x-0 bottom-0 top-[52px] z-40 bg-slate-950/70 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="absolute inset-x-0 top-[52px] z-50 max-h-[78vh] space-y-3 overflow-y-auto border-b border-t border-studio-border bg-studio-panel px-3.5 py-3.5 shadow-2xl">
              {/* Level Name */}
              <div className="space-y-1">
                <label
                  htmlFor="mobile-level-name"
                  className="text-[11px] font-bold uppercase tracking-wider text-slate-400"
                >
                  Tên màn chơi
                </label>
                <input
                  id="mobile-level-name"
                  type="text"
                  value={level.name}
                  onChange={(e) => onChangeName(e.target.value)}
                  aria-label="Tên màn chơi"
                  className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm font-semibold text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                  placeholder="Nhập tên màn chơi..."
                />
              </div>

              {/* Grid Size M x N */}
              <div className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-xs">
                <span className="font-semibold text-slate-300">Kích thước lưới</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Giảm số hàng M"
                    disabled={level.rows <= MIN_GRID_SIZE}
                    onClick={() => onChangeSize(level.rows - 1, level.cols)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-studio-elevated text-slate-200 disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="Số hàng M"
                    value={rowsDraft}
                    onChange={(e) => setRowsDraft(e.target.value.replace(/\D/g, '').slice(0, 2))}
                    onBlur={() => commitRows(rowsDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRows(rowsDraft);
                    }}
                    className="w-9 rounded bg-studio-panel py-1 text-center font-bold text-white tabular-nums focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                  <button
                    type="button"
                    aria-label="Tăng số hàng M"
                    disabled={level.rows >= MAX_GRID_SIZE}
                    onClick={() => onChangeSize(level.rows + 1, level.cols)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-studio-elevated text-slate-200 disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>

                  <span className="px-1 font-bold text-slate-400">×</span>

                  <button
                    type="button"
                    aria-label="Giảm số cột N"
                    disabled={level.cols <= MIN_GRID_SIZE}
                    onClick={() => onChangeSize(level.rows, level.cols - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-studio-elevated text-slate-200 disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="Số cột N"
                    value={colsDraft}
                    onChange={(e) => setColsDraft(e.target.value.replace(/\D/g, '').slice(0, 2))}
                    onBlur={() => commitCols(colsDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitCols(colsDraft);
                    }}
                    className="w-9 rounded bg-studio-panel py-1 text-center font-bold text-white tabular-nums focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                  <button
                    type="button"
                    aria-label="Tăng số cột N"
                    disabled={level.cols >= MAX_GRID_SIZE}
                    onClick={() => onChangeSize(level.rows, level.cols + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-studio-elevated text-slate-200 disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Level File & Save Actions */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenLevelsModal();
                  }}
                  className="col-span-3 flex h-10 items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-studio-elevated text-xs font-bold text-slate-100"
                >
                  <FolderOpen className="h-4 w-4 text-sky-300" />
                  <span>Màn chơi &amp; JSON</span>
                  {savedCount > 0 && (
                    <span className="rounded-full bg-sky-500/25 px-2 py-0.5 text-[10px] font-bold text-sky-200 tabular-nums">
                      {savedCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSave();
                    setMobileMenuOpen(false);
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-xs font-bold text-emerald-200"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{hasUnsavedChanges ? 'Lưu*' : 'Lưu'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSaveAsNew();
                    setMobileMenuOpen(false);
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated text-xs font-semibold text-slate-200"
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                  <span>Bản mới</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onDownloadJson();
                    setMobileMenuOpen(false);
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated text-xs font-semibold text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải JSON</span>
                </button>
              </div>

              {/* Navigation: Player Portal, Official Portal, Copy Links, Dashboard */}
              <div className="grid grid-cols-2 gap-2 border-t border-studio-border/80 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenPlayerPortal();
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 text-xs font-bold text-indigo-200"
                >
                  <span>Trang Người chơi</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenOfficialPortal();
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 text-xs font-bold text-amber-200"
                >
                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                  <span>Trang Official</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenDashboard();
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/10 text-xs font-bold text-amber-200"
                >
                  <BarChart3 className="h-4 w-4" />
                  <span>Dashboard</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCopyOfficialLink();
                    setMobileMenuOpen(false);
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 text-xs font-semibold text-amber-200"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Copy /#/official</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCopyPlayLink();
                    setMobileMenuOpen(false);
                  }}
                  className="col-span-2 flex h-10 items-center justify-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/10 text-xs font-semibold text-indigo-200"
                >
                  <Share2 className="h-4 w-4" />
                  <span>Copy link gửi Người chơi (/#/play)</span>
                </button>
              </div>
            </div>
          </>
        )}
      </header>
    );
  }

  // =========================================================================
  // DESKTOP FULL STUDIO HEADER (>= 1024px)
  // =========================================================================
  return (
    <header className="sticky top-0 z-40 border-b border-studio-border bg-studio-panel/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Left: Brand + Level Name + Level Manager */}
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 font-display text-lg font-extrabold text-white shadow">
              C
            </div>
            <div>
              <div className="font-display text-sm font-bold leading-tight text-white">
                CarMatch Studio
              </div>
              <div className="text-[11px] text-slate-400">
                {isPlaying ? 'Playtest Mode' : 'Level Designer'}
              </div>
            </div>
          </div>

          {isPlaying ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-sm font-bold text-emerald-100">
              <span>{level.name}</span>
              <span className="text-xs font-medium text-emerald-300 tabular-nums">
                ({level.rows}×{level.cols})
              </span>
            </div>
          ) : (
            <>
              <input
                type="text"
                value={level.name}
                onChange={(e) => onChangeName(e.target.value)}
                aria-label="Tên màn chơi"
                className="h-9 w-60 rounded-lg border border-studio-border bg-studio-bg px-3 text-sm font-semibold text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                placeholder="Nhập tên màn chơi..."
              />

              <button
                type="button"
                onClick={onOpenLevelsModal}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-slate-100 transition hover:border-sky-400/60"
              >
                <FolderOpen className="h-4 w-4 text-sky-300" />
                <span>Màn chơi &amp; JSON</span>
                {savedCount > 0 && (
                  <span className="rounded-full bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 tabular-nums">
                    {savedCount}
                  </span>
                )}
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenPlayerPortal}
                  title="Mở trang Người chơi thử (/#/play)"
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-2.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
                >
                  <span>Trang Người chơi</span>
                </button>
                <button
                  type="button"
                  onClick={onCopyPlayLink}
                  title="Copy đường link /#/play gửi cho người khác chơi thử"
                  aria-label="Copy link trang người chơi"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-400/40 bg-indigo-500/15 text-indigo-200 transition hover:bg-indigo-500/25"
                >
                  <Share2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenOfficialPortal}
                  title="Mở trang Màn Official riêng (/#/official)"
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30"
                >
                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                  <span>Official</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  title="Mở Analytics Dashboard xem thống kê người chơi (/#/dashboard)"
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
                >
                  <BarChart3 className="h-4 w-4" />
                  <span>Dashboard</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right: Edit controls OR Playtest controls */}
        <div className="flex flex-wrap items-center gap-2">
          {!isPlaying && (
            <>
              <div className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2 py-1 text-xs">
                <span className="mr-0.5 font-semibold text-slate-400">Lưới</span>
                <button
                  type="button"
                  aria-label="Giảm số hàng M"
                  disabled={level.rows <= MIN_GRID_SIZE}
                  onClick={() => onChangeSize(level.rows - 1, level.cols)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-studio-elevated text-slate-200 hover:bg-sky-500/25 disabled:opacity-35"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Số hàng M"
                  value={rowsDraft}
                  onChange={(e) => setRowsDraft(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  onBlur={() => commitRows(rowsDraft)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRows(rowsDraft);
                  }}
                  className="w-8 rounded bg-studio-panel py-0.5 text-center font-bold text-white tabular-nums focus:outline-none focus:ring-1 focus:ring-sky-400"
                />
                <button
                  type="button"
                  aria-label="Tăng số hàng M"
                  disabled={level.rows >= MAX_GRID_SIZE}
                  onClick={() => onChangeSize(level.rows + 1, level.cols)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-studio-elevated text-slate-200 hover:bg-sky-500/25 disabled:opacity-35"
                >
                  <Plus className="h-3 w-3" />
                </button>

                <span className="px-0.5 font-bold text-slate-400">×</span>

                <button
                  type="button"
                  aria-label="Giảm số cột N"
                  disabled={level.cols <= MIN_GRID_SIZE}
                  onClick={() => onChangeSize(level.rows, level.cols - 1)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-studio-elevated text-slate-200 hover:bg-sky-500/25 disabled:opacity-35"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Số cột N"
                  value={colsDraft}
                  onChange={(e) => setColsDraft(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  onBlur={() => commitCols(colsDraft)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitCols(colsDraft);
                  }}
                  className="w-8 rounded bg-studio-panel py-0.5 text-center font-bold text-white tabular-nums focus:outline-none focus:ring-1 focus:ring-sky-400"
                />
                <button
                  type="button"
                  aria-label="Tăng số cột N"
                  disabled={level.cols >= MAX_GRID_SIZE}
                  onClick={() => onChangeSize(level.rows, level.cols + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-studio-elevated text-slate-200 hover:bg-sky-500/25 disabled:opacity-35"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={onUndo}
                  title="Hoàn tác (Ctrl+Z)"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-slate-200 transition hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={onRedo}
                  title="Làm lại (Ctrl+Y)"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-slate-200 transition hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Redo2 className="h-4 w-4" />
                </button>
              </div>

              {/* Save Group: Save (Ctrl+S), Save As New, Download .json */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onSave}
                  title="Lưu màn chơi vào trình duyệt (Ctrl+S)"
                  className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                    hasUnsavedChanges
                      ? 'border-sky-400 bg-sky-500/25 text-white shadow-[0_0_12px_rgba(56,189,248,0.28)] hover:bg-sky-500/35'
                      : isCurrentSaved
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        : 'border-sky-400/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                  }`}
                >
                  {isCurrentSaved && !hasUnsavedChanges ? (
                    <Check className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>
                    {hasUnsavedChanges
                      ? 'Lưu*'
                      : isCurrentSaved
                        ? 'Đã lưu'
                        : 'Lưu'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onSaveAsNew}
                  title="Lưu thành bản mới (Save As) để giữ nhiều phiên bản"
                  aria-label="Lưu thành bản mới"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-slate-200 transition hover:border-sky-400/60 hover:text-sky-200"
                >
                  <CopyPlus className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onDownloadJson}
                  title="Tải xuống file màn chơi (.json)"
                  aria-label="Tải file JSON"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-slate-200 transition hover:border-emerald-400/60 hover:text-emerald-200"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>

              <div
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums ${
                  validation.isValid
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                }`}
              >
                {validation.isValid ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                <span>
                  {validation.isValid ? `${validation.totalCars} xe ✓` : `${errCount} lỗi`}
                </span>
              </div>
            </>
          )}

          {isPlaying ? (
            <>
              <button
                type="button"
                onClick={onResetPlaytest}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-3.5 text-xs font-bold text-white transition hover:border-sky-400"
              >
                <RotateCcw className="h-4 w-4 text-sky-300" />
                <span>Chơi lại</span>
              </button>
              <button
                type="button"
                onClick={onStopPlaytest}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 px-4 font-display text-sm font-bold text-slate-950 shadow-[0_3px_0_#b45309] transition hover:brightness-105 active:translate-y-0.5"
              >
                <Pencil className="h-4 w-4" />
                <span>Quay về Edit</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onStartPlaytest}
              className="flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 px-4 font-display text-sm font-bold text-slate-950 shadow-[0_3px_0_#15803d] transition hover:brightness-105 active:translate-y-0.5"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Chơi thử</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
