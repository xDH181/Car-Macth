import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { CAR_COLORS, COLOR_META } from '../../assets/spriteCatalog';
import { posKey, type ValidationReport } from '../../engine';

interface ValidatorPanelProps {
  report: ValidationReport;
  onAutoBalance: () => void;
  onHighlightPositions: (keys: Set<string>) => void;
}

export function ValidatorPanel({
  report,
  onAutoBalance,
  onHighlightPositions,
}: ValidatorPanelProps) {
  const errorCount = report.issues.filter((i) => i.severity === 'error').length;

  return (
    <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
      {/* Header + Auto-balance ÷3 button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {report.isValid ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <XCircle className="h-4 w-4 text-rose-400" />
          )}
          <h3 className="font-display text-sm font-bold text-white">
            Kiểm tra màn chơi
          </h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              report.isValid
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {report.isValid ? `Hợp lệ · ${report.totalCars} xe` : `${errorCount} lỗi`}
          </span>
        </div>

        <button
          type="button"
          onClick={onAutoBalance}
          className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Tự sinh cân ÷3</span>
        </button>
      </div>

      {/* 6-Color Live Tally Grid */}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {CAR_COLORS.map((color) => {
          const b = report.colorCounts[color];
          const ok = b.total === 0 || b.remainder === 0;
          return (
            <div
              key={color}
              title={`${COLOR_META[color].labelVi}: ${b.onBoard} trên lưới, ${b.blindBoxes} hộp mù, ${b.singleTunnels} hầm đơn, ${b.lockedTunnels} hầm dài`}
              className={`flex flex-col items-center rounded-lg border px-1.5 py-1.5 text-center ${
                ok
                  ? 'border-studio-border bg-studio-bg/70'
                  : 'border-rose-400/70 bg-rose-500/15'
              }`}
            >
              <span
                className="mb-1 h-3 w-3 rounded-full border border-white/60"
                style={{ backgroundColor: COLOR_META[color].hex }}
              />
              <span
                className={`text-xs font-bold tabular-nums ${
                  ok ? 'text-slate-100' : 'text-rose-200'
                }`}
              >
                {b.total}
              </span>
              <span className="text-[10px] text-slate-400">
                {b.total === 0 ? '—' : ok ? '÷3 ✓' : `dư ${b.remainder}`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Quick Stats */}
      <div className="flex items-center justify-between text-[11px] text-slate-300">
        <span>
          Xe mở mắt lượt đầu:{' '}
          <strong className="tabular-nums text-white">{report.openCarsAtStart}</strong>
        </span>
        {report.unassignedBlindBoxes > 0 && (
          <span className="font-semibold text-amber-300 tabular-nums">
            {report.unassignedBlindBoxes} hộp mù chưa gán màu
          </span>
        )}
      </div>

      {/* Issues List */}
      {report.issues.length > 0 && (
        <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
          {report.issues.map((issue, idx) => (
            <li key={`${issue.code}-${idx}`}>
              <button
                type="button"
                onMouseEnter={() => {
                  if (issue.positions) {
                    onHighlightPositions(new Set(issue.positions.map(posKey)));
                  }
                }}
                onMouseLeave={() => onHighlightPositions(new Set())}
                className={`flex w-full items-start gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs ${
                  issue.severity === 'error'
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-100'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-100'
                }`}
              >
                {issue.severity === 'error' ? (
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                )}
                <span className="leading-snug">{issue.messageVi}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
