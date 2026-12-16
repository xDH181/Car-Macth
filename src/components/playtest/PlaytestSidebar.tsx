import { Pencil, RotateCcw, Sparkles } from 'lucide-react';
import type { GameState, LevelDefinition } from '../../engine';
import type { PlayLogEntry } from '../../state/usePlaytestController';

interface PlaytestSidebarProps {
  gameState: GameState;
  remainingCars: number;
  logs: PlayLogEntry[];
  sampleLevels: LevelDefinition[];
  onReset: () => void;
  onExitPlaytest: () => void;
  onToggleUnlimited: () => void;
  onSwitchSample: (sample: LevelDefinition) => void;
}

export function PlaytestSidebar({
  gameState,
  remainingCars,
  logs,
  sampleLevels,
  onReset,
  onExitPlaytest,
  onToggleUnlimited,
  onSwitchSample,
}: PlaytestSidebarProps) {
  const pct =
    gameState.totalInitialCars > 0
      ? Math.round((gameState.clearedCars / gameState.totalInitialCars) * 100)
      : 100;

  return (
    <div className="flex flex-col gap-4">
      {/* Live Playtest HUD Card */}
      <div className="space-y-4 rounded-2xl border border-emerald-400/35 bg-studio-panel p-4 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
            <h2 className="font-display text-base font-bold text-white">
              Đang Chơi Thử (Playtest)
            </h2>
          </div>
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300 tabular-nums">
            {pct}%
          </span>
        </div>

        {/* Progress bar */}
        <div>
          <div className="mb-1.5 flex justify-between text-xs text-slate-300 tabular-nums">
            <span>
              Đã ghép: <strong className="text-white">{gameState.clearedCars}</strong> /{' '}
              {gameState.totalInitialCars} xe
            </span>
            <span>
              Còn lại: <strong className="text-sky-300">{remainingCars}</strong>
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-studio-bg">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
            <span>Số nước đi: {gameState.moveCount}</span>
            <span>Hầm khóa còn: {gameState.lockedTunnels.length}</span>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onReset}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-3 text-xs font-bold text-white transition hover:border-sky-400"
          >
            <RotateCcw className="h-4 w-4 text-sky-300" />
            <span>Chơi lại (R)</span>
          </button>
          <button
            type="button"
            onClick={onExitPlaytest}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
          >
            <Pencil className="h-4 w-4" />
            <span>Sửa màn (Esc)</span>
          </button>
        </div>

        {/* Unlimited Boosters Toggle */}
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-studio-border bg-studio-bg/70 px-3 py-2 text-xs text-slate-200">
          <span className="flex items-center gap-1.5 font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Vô hạn 4 Boosters khi test
          </span>
          <input
            type="checkbox"
            checked={gameState.unlimitedBoosters}
            onChange={onToggleUnlimited}
            className="h-4 w-4 accent-emerald-400"
          />
        </label>
      </div>

      {/* Live Event Feed for Level Designer Debugging */}
      <div className="space-y-2.5 rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
        <h3 className="font-display text-sm font-bold text-white">
          Nhật ký sự kiện màn chơi
        </h3>
        <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs">
          {logs.map((entry) => (
            <li
              key={entry.id}
              className={`rounded-lg border px-2.5 py-1.5 leading-snug ${
                entry.tone === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                  : entry.tone === 'warn'
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                    : 'border-studio-border bg-studio-bg/60 text-slate-200'
              }`}
            >
              {entry.text}
            </li>
          ))}
        </ul>
      </div>

      {/* Quick Switch Sample Level directly inside Playtest */}
      <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
        <h3 className="font-display text-sm font-bold text-white">
          Thử nhanh 4 màn mẫu
        </h3>
        <div className="grid grid-cols-1 gap-1.5">
          {sampleLevels.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSwitchSample(sample)}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                gameState.levelId === sample.id
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-100'
                  : 'border-studio-border bg-studio-elevated text-slate-200 hover:border-sky-400/60'
              }`}
            >
              <span>{sample.name}</span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {sample.rows}×{sample.cols}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
