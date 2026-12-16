import { Pencil, RotateCcw, Trophy, Undo2, XOctagon } from 'lucide-react';
import type { GameState } from '../../engine';

interface ResultOverlayProps {
  gameState: GameState;
  onReplay: () => void;
  onUndoRescue: () => void;
  onBackToEdit: () => void;
}

export function ResultOverlay({
  gameState,
  onReplay,
  onUndoRescue,
  onBackToEdit,
}: ResultOverlayProps) {
  if (gameState.status === 'playing') return null;

  const isWin = gameState.status === 'won';
  const canUndoRescue =
    !isWin &&
    gameState.history.length > 0 &&
    (gameState.unlimitedBoosters || gameState.boostersLeft.undo > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isWin ? 'Chiến thắng màn chơi' : 'Thua cuộc'}
    >
      <div className="w-full max-w-sm space-y-5 rounded-3xl border border-studio-border bg-studio-panel p-6 text-center shadow-2xl">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
            isWin
              ? 'bg-emerald-500/20 text-emerald-300 ring-2 ring-emerald-400/50'
              : 'bg-rose-500/20 text-rose-300 ring-2 ring-rose-400/50'
          }`}
        >
          {isWin ? <Trophy className="h-9 w-9" /> : <XOctagon className="h-9 w-9" />}
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-extrabold text-white">
            {isWin ? 'Hoàn thành màn chơi!' : 'Hết đường đi!'}
          </h2>
          <p className="text-sm text-slate-300">
            {isWin
              ? `Bạn đã dọn sạch toàn bộ ${gameState.totalInitialCars} xe trong ${gameState.moveCount} nước đi.`
              : gameState.lossReason === 'dock_full'
                ? 'Hàng chờ 7 ô đã đầy mà không có bộ 3 xe cùng màu nào.'
                : 'Không còn chiếc xe mở mắt nào để di chuyển.'}
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          {canUndoRescue && (
            <button
              type="button"
              onClick={onUndoRescue}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 font-display text-sm font-bold text-slate-950 shadow hover:brightness-105"
            >
              <Undo2 className="h-4 w-4" />
              <span>Quay lại 1 bước để cứu nguy</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReplay}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 font-display text-sm font-bold text-slate-950 shadow hover:bg-emerald-400"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Chơi lại màn này</span>
          </button>

          <button
            type="button"
            onClick={onBackToEdit}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-studio-border bg-studio-elevated font-display text-sm font-bold text-white hover:border-amber-400/60"
          >
            <Pencil className="h-4 w-4 text-amber-300" />
            <span>Quay lại Edit Mode</span>
          </button>
        </div>
      </div>
    </div>
  );
}
