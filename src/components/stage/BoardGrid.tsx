import { useMemo, useRef, useState } from 'react';
import {
  COLOR_META,
  getCarSpriteUrl,
  getKeySpriteUrl,
  getObstacleSpriteUrl,
} from '../../assets/spriteCatalog';
import {
  canPlaceLongTunnel,
  getLongTunnelCells,
  posKey,
  type Direction,
  type GridPos,
  type LevelDefinition,
  type LockedLongTunnel,
} from '../../engine';
import type { EditorTool } from '../../state/useStudioStore';
import { LockedTunnelOverlay } from './LockedTunnelOverlay';

interface BoardGridProps {
  level: LevelDefinition;
  openCarKeys: Set<string>;
  activeTool: EditorTool;
  selectedPos: GridPos | null;
  selectedTunnelId: string | null;
  highlightPositions?: Set<string>;
  compactBottom?: boolean;
  onApplyToolAt: (pos: GridPos, overrideTool?: EditorTool) => void;
  onSelectTunnel: (tunnelId: string) => void;
}

const TUNNEL_NUMBER_OFFSET: Record<Direction, string> = {
  down: '-translate-y-[34%]',
  up: 'translate-y-[34%]',
  left: '-translate-y-[26%] translate-x-[12%]',
  right: '-translate-y-[26%] -translate-x-[12%]',
};

export function BoardGrid({
  level,
  openCarKeys,
  activeTool,
  selectedPos,
  selectedTunnelId,
  highlightPositions,
  compactBottom = false,
  onApplyToolAt,
  onSelectTunnel,
}: BoardGridProps) {
  const [isPointerDown, setIsPointerDown] = useState(false);
  const [hoverPos, setHoverPos] = useState<GridPos | null>(null);
  const lastPaintedKeyRef = useRef<string | null>(null);

  const canDragPaint =
    activeTool.kind === 'car' ||
    activeTool.kind === 'wall' ||
    activeTool.kind === 'blind_box' ||
    activeTool.kind === 'erase';

  // Compute ghost preview footprint when placing a Locked Long Tunnel
  const tunnelPreview = useMemo(() => {
    if (activeTool.kind !== 'long_tunnel' || !hoverPos) return null;
    const candidate: LockedLongTunnel = {
      id: '__preview__',
      color: activeTool.color,
      direction: activeTool.direction,
      mouthPos: hoverPos,
      length: activeTool.length,
      bodyCars: Array.from({ length: activeTool.length - 1 }, () => ({
        kind: 'car' as const,
        color: activeTool.color,
      })),
      tailQueue: [],
    };
    const valid = canPlaceLongTunnel(level, candidate);
    const cellSet = new Set(getLongTunnelCells(candidate).map(posKey));
    return { valid, cellSet };
  }, [activeTool, hoverPos, level]);

  // Adaptive board width so 5x5 looks bold and 12x12 still fits cleanly inside the stage
  const cellPx = level.cols <= 6 ? 64 : level.cols <= 8 ? 54 : level.cols <= 10 ? 46 : 40;
  const gridWidth = level.cols * cellPx;

  return (
    <div
      className="relative flex w-full max-w-[540px] flex-col items-center select-none"
      onPointerUp={() => {
        setIsPointerDown(false);
        lastPaintedKeyRef.current = null;
      }}
      onPointerCancel={() => {
        setIsPointerDown(false);
        lastPaintedKeyRef.current = null;
      }}
      onPointerLeave={() => {
        setIsPointerDown(false);
        lastPaintedKeyRef.current = null;
        setHoverPos(null);
      }}
      onPointerMove={(e) => {
        if (!isPointerDown || !canDragPaint) return;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const cellEl = el?.closest?.('[data-cell]') as HTMLElement | null;
        const cellAttr = cellEl?.dataset?.cell;
        if (!cellAttr || cellAttr === lastPaintedKeyRef.current) return;
        const [rStr, cStr] = cellAttr.split(',');
        const row = Number(rStr);
        const col = Number(cStr);
        if (Number.isInteger(row) && Number.isInteger(col)) {
          lastPaintedKeyRef.current = cellAttr;
          setHoverPos({ row, col });
          onApplyToolAt({ row, col });
        }
      }}
    >
      {/* Sidewalk + Warm Curb Playfield Frame (flush width with dock, matching Example Maps) */}
      <div
        className={`relative flex w-full justify-center border-4 border-[#d7b49e] bg-[#968db8] p-2 shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:p-4 ${
          compactBottom ? 'rounded-3xl' : 'rounded-t-3xl border-b-0'
        }`}
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), radial-gradient(rgba(30,27,75,0.08) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 8px 8px',
        }}
      >
        {/* Inner Parking Asphalt Grid */}
        <div
          className="relative touch-none overflow-hidden rounded-2xl border-[3px] border-[#d7b49e] bg-[#3b405e] shadow-inner"
          style={{
            width: `min(${gridWidth}px, 100%)`,
            aspectRatio: `${level.cols} / ${level.rows}`,
          }}
        >
          {/* Base M × N Grid */}
          <div
            className="grid h-full w-full"
            style={{
              gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${level.rows}, minmax(0, 1fr))`,
            }}
          >
            {level.cells.map((row, r) =>
              row.map((cell, c) => {
                const pos = { row: r, col: c };
                const key = posKey(pos);
                const isSelected =
                  selectedPos?.row === r && selectedPos?.col === c && !selectedTunnelId;
                const isHovered = hoverPos?.row === r && hoverPos?.col === c;
                const isOpenCar = cell.kind === 'car' && openCarKeys.has(key);
                const isIssueHighlight = highlightPositions?.has(key) ?? false;
                const inPreview = tunnelPreview?.cellSet.has(key) ?? false;

                return (
                  <div
                    key={key}
                    data-cell={key}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onApplyToolAt(pos, { kind: 'erase' });
                    }}
                    onPointerDown={(e) => {
                      if (e.button === 2) return;
                      e.preventDefault();
                      setIsPointerDown(true);
                      lastPaintedKeyRef.current = key;
                      onApplyToolAt(pos);
                    }}
                    onPointerEnter={() => {
                      setHoverPos(pos);
                      if (isPointerDown && canDragPaint && lastPaintedKeyRef.current !== key) {
                        lastPaintedKeyRef.current = key;
                        onApplyToolAt(pos);
                      }
                    }}
                    className={`relative flex items-center justify-center border border-white/[0.08] transition-colors ${
                      cell.kind === 'empty' ? 'bg-[#3b405e]' : 'bg-[#343955]'
                    } ${isSelected ? 'z-10 ring-2 ring-inset ring-sky-400 bg-sky-500/15' : ''} ${
                      isIssueHighlight ? 'ring-2 ring-inset ring-rose-400 bg-rose-500/20' : ''
                    } ${
                      isHovered && !inPreview
                        ? 'bg-white/10'
                        : ''
                    } cursor-pointer`}
                  >
                    {/* Subtle bottom exit lane arrow hint on empty bottom cells */}
                    {cell.kind === 'empty' && r === level.rows - 1 && (
                      <span className="pointer-events-none text-[10px] font-bold text-slate-400/35">
                        ▼
                      </span>
                    )}

                    {/* Wall 1x1 */}
                    {cell.kind === 'wall' && (
                      <img
                        src={getObstacleSpriteUrl('wall')}
                        alt="Tường"
                        draggable={false}
                        className="h-[96%] w-[96%] object-contain drop-shadow-sm"
                      />
                    )}

                    {/* Car (live Open-Eyes / Closed-Eyes preview!) */}
                    {cell.kind === 'car' && (
                      <div className="relative flex h-full w-full items-center justify-center p-[2px]">
                        <img
                          src={getCarSpriteUrl(
                            cell.color,
                            isOpenCar ? 'front-open' : 'front-closed',
                          )}
                          alt={`Xe ${COLOR_META[cell.color].labelVi}`}
                          draggable={false}
                          className={`h-full w-full object-contain transition-transform ${
                            isOpenCar ? 'drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]' : 'opacity-90'
                          }`}
                        />
                        {cell.keyColor && (
                          <img
                            src={getKeySpriteUrl(cell.keyColor)}
                            alt={`Chìa khóa ${COLOR_META[cell.keyColor].labelVi}`}
                            draggable={false}
                            className="pointer-events-none absolute right-0.5 top-0.5 h-[56%] w-[56%] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]"
                          />
                        )}
                      </div>
                    )}

                    {/* Blind Box + Editor hidden-color badge */}
                    {cell.kind === 'blind_box' && (
                      <div className="relative flex h-full w-full items-center justify-center p-[2px]">
                        <img
                          src={getObstacleSpriteUrl('blind-box')}
                          alt="Hộp mù"
                          draggable={false}
                          className="h-full w-full object-contain drop-shadow-sm"
                        />
                        {/* Editor preview pill for hidden color */}
                        <span
                          title={
                            cell.hiddenColor
                              ? `Xe ẩn: ${COLOR_META[cell.hiddenColor].labelVi}`
                              : 'Chưa gán màu (Auto ÷3)'
                          }
                          className="pointer-events-none absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-white/90 text-[9px] font-bold shadow"
                          style={{
                            backgroundColor: cell.hiddenColor
                              ? COLOR_META[cell.hiddenColor].hex
                              : '#f59e0b',
                            color: cell.hiddenColor === 'yellow' ? '#1e293b' : '#ffffff',
                          }}
                        >
                          {cell.hiddenColor ? '' : '?'}
                        </span>
                        {cell.hiddenKeyColor && (
                          <img
                            src={getKeySpriteUrl(cell.hiddenKeyColor)}
                            alt=""
                            draggable={false}
                            className="pointer-events-none absolute left-0.5 top-0.5 h-[42%] w-[42%] object-contain drop-shadow"
                          />
                        )}
                      </div>
                    )}

                    {/* Single Tunnel (4 directions) + crisp dynamic count */}
                    {cell.kind === 'single_tunnel' && (
                      <div className="relative flex h-full w-full items-center justify-center p-[2px]">
                        <img
                          src={getObstacleSpriteUrl(`tunnel-${cell.direction}`)}
                          alt={`Hầm đơn (${cell.direction})`}
                          draggable={false}
                          className="h-full w-full object-contain drop-shadow-sm"
                        />
                        <span
                          className={`pointer-events-none absolute font-display text-xs font-extrabold leading-none text-[#1e1b4b] tabular-nums drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)] sm:text-sm ${TUNNEL_NUMBER_OFFSET[cell.direction]}`}
                        >
                          {cell.queue.length}
                        </span>
                      </div>
                    )}

                    {/* Ghost preview for Locked Long Tunnel placement */}
                    {inPreview && tunnelPreview && (
                      <div
                        className={`pointer-events-none absolute inset-0 z-30 border-2 ${
                          tunnelPreview.valid
                            ? 'border-sky-300 bg-sky-400/35'
                            : 'border-rose-400 bg-rose-500/40'
                        }`}
                      />
                    )}
                  </div>
                );
              }),
            )}
          </div>

          {/* Multi-cell Locked Long Tunnels rendered seamlessly on top */}
          <LockedTunnelOverlay
            tunnels={level.lockedTunnels}
            rows={level.rows}
            cols={level.cols}
            selectedTunnelId={selectedTunnelId}
            onSelectTunnel={(id) => {
              if (activeTool.kind === 'erase') {
                const target = level.lockedTunnels.find((t) => t.id === id);
                if (target) onApplyToolAt(target.mouthPos, { kind: 'erase' });
              } else {
                onSelectTunnel(id);
              }
            }}
          />
        </div>
      </div>

      {/* Bottom Open Exit Road Lip (connects grid bottom edge straight to Waiting Dock on Desktop) */}
      {!compactBottom && (
        <div className="flex w-full max-w-[540px] flex-col items-center bg-[#4a4e6e] px-4 pb-2 pt-2.5">
          <div className="flex items-center gap-2 text-[11px] font-medium tracking-wide text-slate-300/80">
            <span>▼ Lối thoát ra Hàng chờ xe (BFS) ▼</span>
          </div>
        </div>
      )}
    </div>
  );
}
