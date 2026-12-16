import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowUp, Layers, Magnet, RotateCcw, Shuffle } from 'lucide-react';
import {
  COLOR_META,
  getCarSpriteUrl,
  type CarColor,
} from '../../assets/spriteCatalog';
import {
  DOCK_CAPACITY,
  HOLDING_BAY_CAPACITY,
  type GameState,
} from '../../engine';
import type { EventBurst } from '../../state/usePlaytestController';

interface PlaytestDockProps {
  gameState: GameState;
  lastBurst: EventBurst | null;
  onPickHoldingCar: (carId: string) => void;
  onUndo: () => void;
  onShuffle: () => void;
  onPushOut: () => void;
  onMagnet: () => void;
}

export function PlaytestDock({
  gameState,
  lastBurst,
  onPickHoldingCar,
  onUndo,
  onShuffle,
  onPushOut,
  onMagnet,
}: PlaytestDockProps) {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [matchBanner, setMatchBanner] = useState<{ id: number; color: CarColor } | null>(
    null,
  );

  // Trigger celebratory Match-3 burst & clear immediately on level switch/reset
  useEffect(() => {
    if (!lastBurst || !dockRef.current) {
      setMatchBanner(null);
      return;
    }
    const matched = lastBurst.events.find((e) => e.type === 'match_cleared');
    if (matched && matched.type === 'match_cleared') {
      setMatchBanner({ id: lastBurst.id, color: matched.color });
      const timer = window.setTimeout(() => setMatchBanner(null), 900);
      return () => window.clearTimeout(timer);
    }
    setMatchBanner(null);
  }, [lastBurst]);

  useEffect(() => {
    if (!lastBurst || !dockRef.current) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const cars = dockRef.current?.querySelectorAll('.dock-car');
      if (cars && cars.length > 0) {
        gsap.fromTo(
          cars,
          { scale: 0.86 },
          { scale: 1, duration: 0.22, ease: 'back.out(2)', stagger: 0.02 },
        );
      }
    }, dockRef);
    return () => ctx.revert();
  }, [lastBurst]);

  const isNearFull = gameState.dock.length >= DOCK_CAPACITY - 1 && gameState.status === 'playing';
  const canUndo =
    gameState.status !== 'won' &&
    gameState.history.length > 0 &&
    (gameState.unlimitedBoosters || gameState.boostersLeft.undo > 0);
  const canShuffle =
    gameState.status === 'playing' &&
    (gameState.unlimitedBoosters || gameState.boostersLeft.shuffle > 0);
  const canPushOut =
    gameState.status === 'playing' &&
    gameState.dock.length > 0 &&
    gameState.holdingBay.length < HOLDING_BAY_CAPACITY &&
    (gameState.unlimitedBoosters || gameState.boostersLeft.pushOut > 0);
  const canMagnet =
    gameState.status === 'playing' &&
    (gameState.unlimitedBoosters || gameState.boostersLeft.magnet > 0);

  const boosterButtons = [
    {
      key: 'undo' as const,
      label: 'Quay lại',
      desc: 'Lùi lại 1 bước (Ctrl+Z)',
      count: gameState.boostersLeft.undo,
      enabled: canUndo,
      onClick: onUndo,
      Icon: RotateCcw,
    },
    {
      key: 'shuffle' as const,
      label: 'Xáo trộn',
      desc: 'Xáo trộn vị trí các xe trên map',
      count: gameState.boostersLeft.shuffle,
      enabled: canShuffle,
      onClick: onShuffle,
      Icon: Shuffle,
    },
    {
      key: 'pushOut' as const,
      label: 'Đẩy 3 xe',
      desc: 'Đẩy tối đa 3 xe từ hàng chờ ra khay tạm',
      count: gameState.boostersLeft.pushOut,
      enabled: canPushOut,
      onClick: onPushOut,
      Icon: Layers,
    },
    {
      key: 'magnet' as const,
      label: 'Nam châm',
      desc: 'Hút xe cùng màu xe ngoài cùng hàng chờ bất kể bị chặn',
      count: gameState.boostersLeft.magnet,
      enabled: canMagnet,
      onClick: onMagnet,
      Icon: Magnet,
    },
  ];

  return (
    <div
      ref={dockRef}
      className="relative flex w-full max-w-[540px] flex-col items-center gap-2 rounded-b-3xl bg-[#4a4e6e] px-3 pb-3.5 pt-1 shadow-[0_14px_34px_rgba(0,0,0,0.4)] sm:gap-3.5 sm:px-4 sm:pb-5"
    >
      {/* Floating Match-3 Celebration Pill */}
      {matchBanner && (
        <div
          key={matchBanner.id}
          className="pointer-events-none absolute -top-5 z-30 flex items-center gap-1.5 rounded-full border-2 border-white px-3.5 py-1 font-display text-xs font-extrabold shadow-xl animate-bounce"
          style={{
            backgroundColor: COLOR_META[matchBanner.color].hex,
            color:
              matchBanner.color === 'yellow' || matchBanner.color === 'green'
                ? '#0f172a'
                : '#ffffff',
          }}
        >
          <span>✨ GHÉP 3 {COLOR_META[matchBanner.color].labelVi.toUpperCase()}!</span>
        </div>
      )}

      {/* 7-Slot Waiting Dock */}
      <div className="w-full max-w-[440px]">
        <div className="mb-1 flex items-center justify-between text-[11px] font-medium">
          <span className={isNearFull ? 'font-bold text-rose-300' : 'text-slate-200/85'}>
            {isNearFull
              ? '⚠ Hàng chờ sắp đầy!'
              : 'Hàng chờ xe (đủ 3 xe cùng màu tự biến mất)'}
          </span>
          <span
            className={`font-bold tabular-nums ${
              isNearFull ? 'text-rose-300' : 'text-slate-200'
            }`}
          >
            {gameState.dock.length} / {DOCK_CAPACITY}
          </span>
        </div>

        <div
          className={`grid h-12 grid-cols-7 rounded-xl border-[3px] bg-[#2c3250] px-1 py-1 shadow-inner transition-colors sm:h-16 sm:py-1.5 ${
            isNearFull
              ? 'border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.45)]'
              : 'border-[#f1e4d1]'
          }`}
        >
          {Array.from({ length: DOCK_CAPACITY }).map((_, idx) => {
            const car = gameState.dock[idx];
            const isLeftmost = idx === 0 && Boolean(car);
            return (
              <div
                key={idx}
                className={`relative flex items-center justify-center ${
                  idx < DOCK_CAPACITY - 1 ? 'border-r-2 border-[#f1e4d1]/60' : ''
                }`}
              >
                {car ? (
                  <div
                    className="dock-car relative flex h-full w-full items-center justify-center p-0.5"
                    title={
                      isLeftmost
                        ? `Xe ngoài cùng (${COLOR_META[car.color].labelVi}) — mục tiêu của Nam châm`
                        : `Xe ${COLOR_META[car.color].labelVi}`
                    }
                  >
                    <img
                      src={getCarSpriteUrl(car.color, 'front-open')}
                      alt={`Xe ${COLOR_META[car.color].labelVi}`}
                      draggable={false}
                      className="h-full w-full object-contain drop-shadow"
                    />
                    {isLeftmost && (
                      <span
                        title="Mục tiêu của Nam châm"
                        className="absolute -top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-sky-300 shadow-[0_0_6px_#38bdf8]"
                      />
                    )}
                  </div>
                ) : (
                  <span className="text-[10px] font-semibold text-slate-500/45 tabular-nums">
                    {idx + 1}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 7-Slot Temporary Holding Bay (mirrors 7-slot dock; Push Out moves up to 3 cars per use) */}
      <div className="w-full max-w-[440px]">
        <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-300">
          <span>
            {gameState.holdingBay.length > 0
              ? 'Khay tạm · bấm xe để đưa lại lên hàng chờ'
              : 'Khay tạm (7 ô · mỗi lượt Đẩy chuyển tối đa 3 xe)'}
          </span>
          <span className="font-bold tabular-nums text-slate-200">
            {gameState.holdingBay.length} / {HOLDING_BAY_CAPACITY}
          </span>
        </div>
        <div className="grid h-11 grid-cols-7 gap-1 rounded-xl border border-dashed border-[#f1e4d1]/45 bg-[#2c3250]/65 px-1.5 py-1 sm:h-14 sm:py-1.5">
          {Array.from({ length: HOLDING_BAY_CAPACITY }).map((_, idx) => {
            const parked = gameState.holdingBay[idx];
            return parked ? (
              <button
                key={parked.id}
                type="button"
                onClick={() => onPickHoldingCar(parked.id)}
                title={`Đưa xe ${COLOR_META[parked.color].labelVi} trở lại hàng chờ`}
                className="group relative flex h-full w-full items-center justify-center rounded-lg border border-sky-300/70 bg-studio-elevated p-0.5 shadow transition hover:-translate-y-0.5 hover:border-sky-300"
              >
                <img
                  src={getCarSpriteUrl(parked.color, 'front-open')}
                  alt={`Xe tạm ${COLOR_META[parked.color].labelVi}`}
                  className="h-full w-full object-contain"
                />
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-sky-500 text-slate-950 opacity-0 shadow transition group-hover:opacity-100">
                  <ArrowUp className="h-3 w-3" />
                </span>
              </button>
            ) : (
              <div
                key={idx}
                className="flex h-full w-full items-center justify-center rounded-lg border border-white/[0.07] bg-[#2c3250]/70 text-[10px] text-slate-500/55 tabular-nums"
              >
                {idx + 1}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Live Glossy Blue Booster Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-0.5 sm:gap-4 sm:pt-1">
        {boosterButtons.map(({ key, label, desc, count, enabled, onClick, Icon }) => (
          <div key={key} className="flex flex-col items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              disabled={!enabled}
              onClick={onClick}
              title={`${label}: ${desc}`}
              className="relative flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-sky-200/80 bg-gradient-to-b from-[#38a3ff] to-[#1b6ce5] text-white shadow-[0_4px_0_#13489e,0_6px_12px_rgba(0,0,0,0.35)] transition hover:-translate-y-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 disabled:grayscale-[40%] disabled:hover:translate-y-0 sm:h-14 sm:w-14 sm:shadow-[0_5px_0_#13489e,0_8px_16px_rgba(0,0,0,0.35)]"
            >
              <Icon className="h-5 w-5 drop-shadow sm:h-6 sm:w-6" />
              <span className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#e11d6c] px-1 font-display text-[11px] font-bold text-white tabular-nums shadow sm:h-6 sm:min-w-6 sm:text-xs">
                {gameState.unlimitedBoosters ? '∞' : count}
              </span>
            </button>
            <span className="text-[10px] font-semibold text-slate-200 sm:text-[11px]">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
