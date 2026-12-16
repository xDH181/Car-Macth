import { useEffect, useRef, useState } from 'react';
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
}

interface FlyingKeyGhost {
  id: string;
  color: CarColor;
  from: GridPos;
  to: GridPos;
}

interface MagnetGhost {
  id: string;
  color: CarColor;
  from: GridPos;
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

export function PlaytestBoard({
  gameState,
  openCarKeys,
  lastBurst,
  shakePos,
  onPickCar,
}: PlaytestBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const ghostRefs = useRef<Map<string, HTMLImageElement>>(new Map());
  const keyRefs = useRef<Map<string, HTMLImageElement>>(new Map());
  const magnetRefs = useRef<Map<string, HTMLImageElement>>(new Map());

  const [drivingGhosts, setDrivingGhosts] = useState<DrivingCarGhost[]>([]);
  const [flyingKeys, setFlyingKeys] = useState<FlyingKeyGhost[]>([]);
  const [magnetGhosts, setMagnetGhosts] = useState<MagnetGhost[]>([]);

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

  // Spawn overlay ghosts + trigger board-level GSAP reactions for each PlayEvent burst
  useEffect(() => {
    if (!lastBurst || !boardRef.current) return;
    const reduced = prefersReducedMotion();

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
          });
        }
      } else if (ev.type === 'tunnel_unlocked' && !reduced) {
        newKeys.push({
          id: `key-${lastBurst.id}-${ev.tunnelId}`,
          color: ev.color,
          from: movedFrom ?? ev.mouthPos,
          to: ev.mouthPos,
        });
      } else if (ev.type === 'magnet_pulled' && !reduced) {
        for (const src of ev.sources) {
          if (src.pos) {
            newMagnets.push({
              id: `mag-${lastBurst.id}-${src.carId}`,
              color: ev.color,
              from: src.pos,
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
      const rect = boardRef.current?.getBoundingClientRect();
      const cw = rect ? rect.width / gameState.cols : cellPx;
      const ch = rect ? rect.height / gameState.rows : cellPx;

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
              `[data-play-cell="${posKey(p)}"] .car-sprite`,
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
  }, [cellPx, gameState.cols, gameState.rows, lastBurst]);

  // Drive BFS car ghosts smoothly along their exact path
  useEffect(() => {
    if (drivingGhosts.length === 0 || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const cw = rect.width / gameState.cols;
    const ch = rect.height / gameState.rows;

    const ctx = gsap.context(() => {
      for (const ghost of drivingGhosts) {
        const el = ghostRefs.current.get(ghost.id);
        if (!el || el.dataset.animating === '1') continue;
        el.dataset.animating = '1';

        const start = ghost.path[0];
        gsap.set(el, {
          x: start.col * cw,
          y: start.row * ch,
          scale: 1.06,
          opacity: 1,
        });

        const stepDur = Math.max(0.055, Math.min(0.11, 0.34 / Math.max(1, ghost.path.length - 1)));
        const tl = gsap.timeline({
          onComplete: () => {
            setDrivingGhosts((prev) => prev.filter((g) => g.id !== ghost.id));
          },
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
            x: to.col * cw,
            y: isLast ? (to.row + 0.35) * ch : to.row * ch,
            scale: isLast ? 0.85 : 1.05,
            opacity: isLast ? 0 : 1,
            duration: isLast ? stepDur * 1.4 : stepDur,
            ease: isLast ? 'power2.in' : 'none',
          });
        }
      }
    }, boardRef);

    return () => ctx.revert();
  }, [drivingGhosts, gameState.cols, gameState.rows]);

  // Animate flying keys to matching locked long tunnels
  useEffect(() => {
    if (flyingKeys.length === 0 || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const cw = rect.width / gameState.cols;
    const ch = rect.height / gameState.rows;

    const ctx = gsap.context(() => {
      for (const k of flyingKeys) {
        const el = keyRefs.current.get(k.id);
        if (!el || el.dataset.animating === '1') continue;
        el.dataset.animating = '1';

        gsap.fromTo(
          el,
          { x: k.from.col * cw, y: k.from.row * ch, scale: 0.7, rotate: 0, opacity: 1 },
          {
            x: k.to.col * cw,
            y: k.to.row * ch,
            scale: 1.35,
            rotate: 360,
            opacity: 0,
            duration: 0.42,
            ease: 'power2.inOut',
            onComplete: () => {
              setFlyingKeys((prev) => prev.filter((item) => item.id !== k.id));
            },
          },
        );
      }
    }, boardRef);

    return () => ctx.revert();
  }, [flyingKeys, gameState.cols, gameState.rows]);

  // Animate magnet-pulled cars zipping straight out to the dock
  useEffect(() => {
    if (magnetGhosts.length === 0 || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const cw = rect.width / gameState.cols;
    const ch = rect.height / gameState.rows;

    const ctx = gsap.context(() => {
      for (const m of magnetGhosts) {
        const el = magnetRefs.current.get(m.id);
        if (!el || el.dataset.animating === '1') continue;
        el.dataset.animating = '1';

        gsap.fromTo(
          el,
          { x: m.from.col * cw, y: m.from.row * ch, scale: 1.15, opacity: 1 },
          {
            x: ((gameState.cols - 1) / 2) * cw,
            y: (gameState.rows + 0.6) * ch,
            scale: 0.75,
            opacity: 0,
            duration: 0.38,
            ease: 'power3.in',
            onComplete: () => {
              setMagnetGhosts((prev) => prev.filter((item) => item.id !== m.id));
            },
          },
        );
      }
    }, boardRef);

    return () => ctx.revert();
  }, [gameState.cols, gameState.rows, magnetGhosts]);

  return (
    <div className="relative flex flex-col items-center select-none">
      {/* Sidewalk + Warm Curb Playfield Frame */}
      <div
        className="relative rounded-t-3xl border-4 border-[#d7b49e] bg-[#968db8] p-3 shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:p-4"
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
            width: `${gridWidth}px`,
            maxWidth: '100%',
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

          {/* GSAP Overlay Layer: Driving BFS Cars, Flying Keys & Magnet Pulled Cars */}
          <div className="pointer-events-none absolute inset-0 z-40">
            {drivingGhosts.map((g) => (
              <img
                key={g.id}
                ref={(el) => {
                  if (el) ghostRefs.current.set(g.id, el);
                  else ghostRefs.current.delete(g.id);
                }}
                src={getCarSpriteUrl(g.color, g.view)}
                alt=""
                style={{
                  width: `${100 / gameState.cols}%`,
                  height: `${100 / gameState.rows}%`,
                }}
                className="absolute left-0 top-0 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)] will-change-transform"
              />
            ))}

            {flyingKeys.map((k) => (
              <img
                key={k.id}
                ref={(el) => {
                  if (el) keyRefs.current.set(k.id, el);
                  else keyRefs.current.delete(k.id);
                }}
                src={getKeySpriteUrl(k.color)}
                alt=""
                style={{
                  width: `${100 / gameState.cols}%`,
                  height: `${100 / gameState.rows}%`,
                }}
                className="absolute left-0 top-0 object-contain drop-shadow-[0_0_12px_rgba(251,191,36,0.95)] will-change-transform"
              />
            ))}

            {magnetGhosts.map((m) => (
              <img
                key={m.id}
                ref={(el) => {
                  if (el) magnetRefs.current.set(m.id, el);
                  else magnetRefs.current.delete(m.id);
                }}
                src={getCarSpriteUrl(m.color, 'front-open')}
                alt=""
                style={{
                  width: `${100 / gameState.cols}%`,
                  height: `${100 / gameState.rows}%`,
                }}
                className="absolute left-0 top-0 object-contain drop-shadow-[0_0_14px_rgba(56,189,248,0.95)] will-change-transform"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Connecting Road Strip */}
      <div className="flex w-full max-w-[540px] flex-col items-center bg-[#4a4e6e] px-4 pb-1 pt-2.5">
        <div className="text-[11px] font-medium tracking-wide text-slate-300/80">
          Chọn xe mở mắt để chạy xuống Hàng chờ
        </div>
      </div>
    </div>
  );
}
