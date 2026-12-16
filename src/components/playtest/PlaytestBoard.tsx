import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  COLOR_META,
  getCarSpriteUrl,
  getKeySpriteUrl,
  getObstacleSpriteUrl,
  type CarColor,
  type CarView,
} from '../../assets/spriteCatalog';
import {
  getStepCarView,
  posKey,
  type Direction,
  type GameState,
  type GridPos,
} from '../../engine';
import type { EventBurst } from '../../state/usePlaytestController';
import { LockedTunnelOverlay } from '../stage/LockedTunnelOverlay';

interface PlaytestBoardProps {
  gameState: GameState;
  openCarKeys: Set<string>;
  lastBurst: EventBurst | null;
  shakePos: { pos: GridPos; seq: number } | null;
  onPickCar: (pos: GridPos) => void;
}

interface DrivingCarGhost {
  id: string;
  color: CarColor;
  path: GridPos[];
  view: CarView;
  cw: number;
  ch: number;
}

interface FlyingKeyGhost {
  id: string;
  color: CarColor;
  from: GridPos;
  to: GridPos;
  cw: number;
  ch: number;
}

interface MagnetGhost {
  id: string;
  color: CarColor;
  from: GridPos;
  cols: number;
  rows: number;
  cw: number;
  ch: number;
}

const TUNNEL_NUMBER_OFFSET: Record<Direction, string> = {
  down: '-translate-y-[34%]',
  up: 'translate-y-[34%]',
  left: '-translate-y-[26%] translate-x-[12%]',
  right: '-translate-y-[26%] -translate-x-[12%]',
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Isolated self-cleaning GSAP sprite for a driving car ghost.
 * Each ghost owns its own gsap.context() so clicking multiple cars rapidly NEVER
 * cancels or resets an earlier ghost back to (0,0)!
 */
function DrivingCarSprite({
  ghost,
  cols,
  rows,
  onDone,
}: {
  ghost: DrivingCarGhost;
  cols: number;
  rows: number;
  onDone: (id: string) => void;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const el = imgRef.current;
    if (!el) {
      onDone(ghost.id);
      return;
    }

    const start = ghost.path[0];
    const ctx = gsap.context(() => {
      gsap.set(el, {
        x: start.col * ghost.cw,
        y: start.row * ghost.ch,
        scale: 1.06,
        opacity: 1,
      });

      const stepDur = Math.max(
        0.055,
        Math.min(0.11, 0.34 / Math.max(1, ghost.path.length - 1)),
      );
      const tl = gsap.timeline({
        onComplete: () => onDone(ghost.id),
      });

      for (let i = 1; i < ghost.path.length; i++) {
        const from = ghost.path[i - 1];
        const to = ghost.path[i];
        const nextView = getStepCarView(from, to);
        const isLast = i === ghost.path.length - 1;
        tl.call(() => {
          el.src = getCarSpriteUrl(ghost.color, nextView);
        });
        tl.to(el, {
          x: to.col * ghost.cw,
          y: isLast ? (to.row + 0.35) * ghost.ch : to.row * ghost.ch,
          scale: isLast ? 0.85 : 1.05,
          opacity: isLast ? 0 : 1,
          duration: isLast ? stepDur * 1.4 : stepDur,
          ease: isLast ? 'power2.in' : 'none',
        });
      }
    });

    return () => ctx.revert();
    // Intentionally run once per mounted ghost instance
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost.id]);

  return (
    <img
      ref={imgRef}
      data-ghost-car={ghost.id}
      src={getCarSpriteUrl(ghost.color, ghost.view)}
      alt=""
      style={{
        width: `${100 / cols}%`,
        height: `${100 / rows}%`,
        transform: `translate3d(${ghost.path[0].col * ghost.cw}px, ${ghost.path[0].row * ghost.ch}px, 0)`,
      }}
      className="absolute left-0 top-0 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)] will-change-transform"
    />
  );
}

function FlyingKeySprite({
  ghost,
  cols,
  rows,
  onDone,
}: {
  ghost: FlyingKeyGhost;
  cols: number;
  rows: number;
  onDone: (id: string) => void;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const el = imgRef.current;
    if (!el) {
      onDone(ghost.id);
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        {
          x: ghost.from.col * ghost.cw,
          y: ghost.from.row * ghost.ch,
          scale: 0.7,
          rotate: 0,
          opacity: 1,
        },
        {
          x: ghost.to.col * ghost.cw,
          y: ghost.to.row * ghost.ch,
          scale: 1.35,
          rotate: 360,
          opacity: 0,
          duration: 0.42,
          ease: 'power2.inOut',
          onComplete: () => onDone(ghost.id),
        },
      );
    });
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost.id]);

  return (
    <img
      ref={imgRef}
      src={getKeySpriteUrl(ghost.color)}
      alt=""
      style={{
        width: `${100 / cols}%`,
        height: `${100 / rows}%`,
        transform: `translate3d(${ghost.from.col * ghost.cw}px, ${ghost.from.row * ghost.ch}px, 0)`,
      }}
      className="absolute left-0 top-0 object-contain drop-shadow-[0_0_12px_rgba(251,191,36,0.95)] will-change-transform"
    />
  );
}

function MagnetCarSprite({
  ghost,
  cols,
  rows,
  onDone,
}: {
  ghost: MagnetGhost;
  cols: number;
  rows: number;
  onDone: (id: string) => void;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const el = imgRef.current;
    if (!el) {
      onDone(ghost.id);
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        {
          x: ghost.from.col * ghost.cw,
          y: ghost.from.row * ghost.ch,
          scale: 1.15,
          opacity: 1,
        },
        {
          x: ((ghost.cols - 1) / 2) * ghost.cw,
          y: (ghost.rows + 0.6) * ghost.ch,
          scale: 0.75,
          opacity: 0,
          duration: 0.38,
          ease: 'power3.in',
          onComplete: () => onDone(ghost.id),
        },
      );
    });
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost.id]);

  return (
    <img
      ref={imgRef}
      data-ghost-car={ghost.id}
      src={getCarSpriteUrl(ghost.color, 'front-open')}
      alt=""
      style={{
        width: `${100 / cols}%`,
        height: `${100 / rows}%`,
        transform: `translate3d(${ghost.from.col * ghost.cw}px, ${ghost.from.row * ghost.ch}px, 0)`,
      }}
      className="absolute left-0 top-0 object-contain drop-shadow-[0_0_14px_rgba(56,189,248,0.95)] will-change-transform"
    />
  );
}

export function PlaytestBoard({
  gameState,
  openCarKeys,
  lastBurst,
  shakePos,
  onPickCar,
}: PlaytestBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);

  const [drivingGhosts, setDrivingGhosts] = useState<DrivingCarGhost[]>([]);
  const [flyingKeys, setFlyingKeys] = useState<FlyingKeyGhost[]>([]);
  const [magnetGhosts, setMagnetGhosts] = useState<MagnetGhost[]>([]);

  const removeDriving = useCallback((id: string) => {
    setDrivingGhosts((prev) => prev.filter((g) => g.id !== id));
  }, []);
  const removeKey = useCallback((id: string) => {
    setFlyingKeys((prev) => prev.filter((k) => k.id !== id));
  }, []);
  const removeMagnet = useCallback((id: string) => {
    setMagnetGhosts((prev) => prev.filter((m) => m.id !== id));
  }, []);

  // Clear all transient ghosts cleanly on level switch or reset
  useEffect(() => {
    if (!lastBurst) {
      setDrivingGhosts([]);
      setFlyingKeys([]);
      setMagnetGhosts([]);
    }
  }, [gameState.levelId, lastBurst]);

  const cellPx =
    gameState.cols <= 6 ? 64 : gameState.cols <= 8 ? 54 : gameState.cols <= 10 ? 46 : 40;
  const gridWidth = gameState.cols * cellPx;

  // Shake closed-eyed car when clicked
  useEffect(() => {
    if (!shakePos || !boardRef.current || prefersReducedMotion()) return;
    const key = posKey(shakePos.pos);
    const ctx = gsap.context(() => {
      const el = boardRef.current?.querySelector(`[data-play-cell="${key}"] .car-sprite`);
      if (el) {
        gsap.fromTo(
          el,
          { x: 0 },
          {
            keyframes: [{ x: -5 }, { x: 5 }, { x: -4 }, { x: 4 }, { x: 0 }],
            duration: 0.28,
            ease: 'power2.out',
          },
        );
      }
    }, boardRef);
    return () => ctx.revert();
  }, [shakePos]);

  // Spawn isolated overlay ghosts + trigger board-level GSAP reactions for each PlayEvent burst
  useEffect(() => {
    if (!lastBurst || !boardRef.current) return;
    const reduced = prefersReducedMotion();
    const rect = boardRef.current.getBoundingClientRect();
    const cw = rect.width / gameState.cols;
    const ch = rect.height / gameState.rows;

    const newDriving: DrivingCarGhost[] = [];
    const newKeys: FlyingKeyGhost[] = [];
    const newMagnets: MagnetGhost[] = [];
    let movedFrom: GridPos | null = null;

    for (const ev of lastBurst.events) {
      if (ev.type === 'car_moved') {
        movedFrom = ev.from;
        if (!reduced && ev.path.length >= 2) {
          newDriving.push({
            id: `drv-${lastBurst.id}-${ev.carId}`,
            color: ev.color,
            path: ev.path,
            view: getStepCarView(ev.path[0], ev.path[1]),
            cw,
            ch,
          });
        }
      } else if (ev.type === 'tunnel_unlocked' && !reduced) {
        newKeys.push({
          id: `key-${lastBurst.id}-${ev.tunnelId}`,
          color: ev.color,
          from: movedFrom ?? ev.mouthPos,
          to: ev.mouthPos,
          cw,
          ch,
        });
      } else if (ev.type === 'magnet_pulled' && !reduced) {
        for (const src of ev.sources) {
          if (src.pos) {
            newMagnets.push({
              id: `mag-${lastBurst.id}-${src.carId}`,
              color: ev.color,
              from: src.pos,
              cols: gameState.cols,
              rows: gameState.rows,
              cw,
              ch,
            });
          }
        }
      }
    }

    if (newDriving.length > 0) setDrivingGhosts((prev) => [...prev, ...newDriving]);
    if (newKeys.length > 0) setFlyingKeys((prev) => [...prev, ...newKeys]);
    if (newMagnets.length > 0) setMagnetGhosts((prev) => [...prev, ...newMagnets]);

    if (reduced) return;

    const ctx = gsap.context(() => {
      for (const ev of lastBurst.events) {
        if (ev.type === 'blind_box_revealed') {
          const el = boardRef.current?.querySelector(
            `[data-play-cell="${posKey(ev.pos)}"] .car-sprite`,
          );
          if (el) {
            gsap.fromTo(
              el,
              { scale: 0.3, opacity: 0, rotate: -10 },
              { scale: 1, opacity: 1, rotate: 0, duration: 0.34, ease: 'back.out(2.2)' },
            );
          }
        } else if (ev.type === 'tunnel_unlocked') {
          for (const p of ev.revealedPositions) {
            const el = boardRef.current?.querySelector(
              `[data-play-cell="${posKey(p)}"] .car-sprite, [data-play-cell="${posKey(p)}"] img`,
            );
            if (el) {
              gsap.fromTo(
                el,
                { scale: 0.4, opacity: 0 },
                {
                  scale: 1,
                  opacity: 1,
                  duration: 0.38,
                  delay: 0.14,
                  ease: 'back.out(1.9)',
                },
              );
            }
          }
        } else if (ev.type === 'tunnel_spawned') {
          const el = boardRef.current?.querySelector(
            `[data-play-cell="${posKey(ev.to)}"] .car-sprite`,
          );
          if (el) {
            const dx = (ev.from.col - ev.to.col) * cw;
            const dy = (ev.from.row - ev.to.row) * ch;
            gsap.fromTo(
              el,
              { x: dx, y: dy, scale: 0.72, opacity: 0.3 },
              { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.28, ease: 'power2.out' },
            );
          }
        } else if (ev.type === 'booster_used' && ev.booster === 'shuffle') {
          const allCars = boardRef.current?.querySelectorAll('.car-sprite');
          if (allCars && allCars.length > 0) {
            gsap.fromTo(
              allCars,
              { scale: 0.55, rotate: -16, opacity: 0.5 },
              {
                scale: 1,
                rotate: 0,
                opacity: 1,
                duration: 0.36,
                stagger: { amount: 0.14, from: 'center' },
                ease: 'back.out(1.7)',
              },
            );
          }
        }
      }
    }, boardRef);

    return () => ctx.revert();
  }, [gameState.cols, gameState.rows, lastBurst]);

  return (
    <div className="relative flex w-full max-w-[540px] flex-col items-center select-none">
      {/* Sidewalk + Warm Curb Playfield Frame (flush width with dock) */}
      <div
        className="relative flex w-full justify-center rounded-t-3xl border-4 border-b-0 border-[#d7b49e] bg-[#968db8] p-2 shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:p-4"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), radial-gradient(rgba(30,27,75,0.08) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 8px 8px',
        }}
      >
        <div
          ref={boardRef}
          className="relative overflow-visible rounded-2xl border-[3px] border-[#d7b49e] bg-[#3b405e] shadow-inner"
          style={{
            width: `min(${gridWidth}px, 100%)`,
            aspectRatio: `${gameState.cols} / ${gameState.rows}`,
          }}
        >
          {/* Base M × N Playfield */}
          <div
            className="grid h-full w-full overflow-hidden rounded-xl"
            style={{
              gridTemplateColumns: `repeat(${gameState.cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${gameState.rows}, minmax(0, 1fr))`,
            }}
          >
            {gameState.cells.map((row, r) =>
              row.map((cell, c) => {
                const pos = { row: r, col: c };
                const key = posKey(pos);
                const isOpenCar = cell.kind === 'car' && openCarKeys.has(key);

                return (
                  <div
                    key={key}
                    data-play-cell={key}
                    onClick={() => {
                      if (cell.kind === 'car') onPickCar(pos);
                    }}
                    className={`relative flex items-center justify-center border border-white/[0.04] ${
                      cell.kind === 'empty' ? 'bg-[#3b405e]' : 'bg-[#343955]'
                    } ${
                      cell.kind === 'car'
                        ? isOpenCar
                          ? 'cursor-pointer hover:bg-sky-400/15'
                          : 'cursor-not-allowed'
                        : ''
                    }`}
                  >
                    {cell.kind === 'wall' && (
                      <img
                        src={getObstacleSpriteUrl('wall')}
                        alt="Tường"
                        draggable={false}
                        className="h-[96%] w-[96%] object-contain"
                      />
                    )}

                    {cell.kind === 'car' && (
                      <button
                        type="button"
                        aria-label={`Xe ${COLOR_META[cell.color].labelVi} ${
                          isOpenCar ? 'mở mắt, bấm để chọn' : 'đang bị chặn'
                        }`}
                        className={`car-sprite relative flex h-full w-full items-center justify-center p-[2px] transition-transform duration-150 ${
                          isOpenCar
                            ? 'hover:-translate-y-0.5 hover:scale-105 active:scale-95'
                            : 'opacity-85'
                        }`}
                      >
                        <img
                          src={getCarSpriteUrl(
                            cell.color,
                            isOpenCar ? 'front-open' : 'front-closed',
                          )}
                          alt=""
                          draggable={false}
                          className={`h-full w-full object-contain ${
                            isOpenCar
                              ? 'drop-shadow-[0_4px_5px_rgba(0,0,0,0.5)]'
                              : 'brightness-90'
                          }`}
                        />
                        {cell.keyColor && (
                          <img
                            src={getKeySpriteUrl(cell.keyColor)}
                            alt={`Chìa khóa ${COLOR_META[cell.keyColor].labelVi}`}
                            draggable={false}
                            className="pointer-events-none absolute right-0.5 top-0.5 h-[56%] w-[56%] object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.8)]"
                          />
                        )}
                      </button>
                    )}

                    {cell.kind === 'blind_box' && (
                      <img
                        src={getObstacleSpriteUrl('blind-box')}
                        alt="Hộp mù"
                        draggable={false}
                        className="h-[96%] w-[96%] object-contain drop-shadow-sm"
                      />
                    )}

                    {cell.kind === 'single_tunnel' && (
                      <div className="relative flex h-full w-full items-center justify-center p-[2px]">
                        <img
                          src={getObstacleSpriteUrl(`tunnel-${cell.direction}`)}
                          alt={`Hầm đơn còn ${cell.queue.length} xe`}
                          draggable={false}
                          className={`h-full w-full object-contain ${
                            cell.queue.length === 0 ? 'opacity-65 grayscale-[40%]' : ''
                          }`}
                        />
                        <span
                          className={`pointer-events-none absolute font-display text-xs font-extrabold leading-none text-[#1e1b4b] tabular-nums drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)] sm:text-sm ${TUNNEL_NUMBER_OFFSET[cell.direction]}`}
                        >
                          {cell.queue.length}
                        </span>
                      </div>
                    )}
                  </div>
                );
              }),
            )}
          </div>

          {/* Locked Long Tunnels */}
          <LockedTunnelOverlay
            tunnels={gameState.lockedTunnels}
            rows={gameState.rows}
            cols={gameState.cols}
            selectedTunnelId={null}
            interactive={false}
          />

          {/* Isolated GSAP Overlay Layer: each sprite manages its own context & cleanup */}
          <div className="pointer-events-none absolute inset-0 z-40">
            {drivingGhosts.map((g) => (
              <DrivingCarSprite
                key={g.id}
                ghost={g}
                cols={gameState.cols}
                rows={gameState.rows}
                onDone={removeDriving}
              />
            ))}

            {flyingKeys.map((k) => (
              <FlyingKeySprite
                key={k.id}
                ghost={k}
                cols={gameState.cols}
                rows={gameState.rows}
                onDone={removeKey}
              />
            ))}

            {magnetGhosts.map((m) => (
              <MagnetCarSprite
                key={m.id}
                ghost={m}
                cols={gameState.cols}
                rows={gameState.rows}
                onDone={removeMagnet}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Connecting Road Strip */}
      <div className="flex w-full max-w-[540px] flex-col items-center bg-[#4a4e6e] px-3 pb-0.5 pt-1.5 sm:px-4 sm:pb-1 sm:pt-2.5">
        <div className="text-[10px] font-medium tracking-wide text-slate-300/80 sm:text-[11px]">
          Chọn xe mở mắt để chạy xuống Hàng chờ
        </div>
      </div>
    </div>
  );
}
