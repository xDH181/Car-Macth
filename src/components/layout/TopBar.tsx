import {
  CheckCircle2,
  FolderOpen,
  Pencil,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
  XCircle,
} from 'lucide-react';
import {
  MAX_GRID_SIZE,
  MIN_GRID_SIZE,
  type LevelDefinition,
  type ValidationReport,
} from '../../engine';

interface TopBarProps {
  level: LevelDefinition;
  validation: ValidationReport;
  isPlaying: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onChangeName: (name: string) => void;
  onChangeSize: (rows: number, cols: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onOpenLevelsModal: () => void;
  onStartPlaytest: () => void;
  onStopPlaytest: () => void;
  onResetPlaytest: () => void;
}

export function TopBar({
  level,
  validation,
  isPlaying,
  canUndo,
  canRedo,
  onChangeName,
  onChangeSize,
  onUndo,
  onRedo,
  onSave,
  onOpenLevelsModal,
  onStartPlaytest,
  onStopPlaytest,
  onResetPlaytest,
}: TopBarProps) {
  const errCount = validation.issues.filter((i) => i.severity === 'error').length;

  return (
    <header className="sticky top-0 z-40 border-b border-studio-border bg-studio-panel/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Left: Brand + Level Name + Level Manager */}
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 font-display text-lg font-extrabold text-white shadow">
              C
            </div>
            <div className="hidden sm:block">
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
                className="h-9 w-48 rounded-lg border border-studio-border bg-studio-bg px-3 text-sm font-semibold text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none sm:w-60"
                placeholder="Nhập tên màn chơi..."
              />

              <button
                type="button"
                onClick={onOpenLevelsModal}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-slate-100 transition hover:border-sky-400/60"
              >
                <FolderOpen className="h-4 w-4 text-sky-300" />
                <span>Màn chơi &amp; JSON</span>
              </button>
            </>
          )}
        </div>

        {/* Right: Edit controls OR Playtest controls */}
        <div className="flex flex-wrap items-center gap-2">
          {!isPlaying && (
            <>
              <div className="flex items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-2.5 py-1 text-xs">
                <span className="font-semibold text-slate-400">Lưới</span>
                <input
                  type="number"
                  aria-label="Số hàng M"
                  min={MIN_GRID_SIZE}
                  max={MAX_GRID_SIZE}
                  value={level.rows}
                  onChange={(e) =>
                    onChangeSize(Number(e.target.value) || level.rows, level.cols)
                  }
                  className="w-11 rounded bg-studio-panel py-0.5 text-center font-bold text-white tabular-nums"
                />
                <span className="text-slate-400">×</span>
                <input
                  type="number"
                  aria-label="Số cột N"
                  min={MIN_GRID_SIZE}
                  max={MAX_GRID_SIZE}
                  value={level.cols}
                  onChange={(e) =>
                    onChangeSize(level.rows, Number(e.target.value) || level.cols)
                  }
                  className="w-11 rounded bg-studio-panel py-0.5 text-center font-bold text-white tabular-nums"
                />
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

              <button
                type="button"
                onClick={onSave}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
              >
                <Save className="h-4 w-4" />
                <span>Lưu</span>
              </button>

              <div
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums md:flex ${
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
