import { COLOR_META, getLongTunnelSpriteUrl } from '../../assets/spriteCatalog';
import { getLongTunnelCells, type LockedLongTunnel } from '../../engine';

interface LockedTunnelOverlayProps {
  tunnels: LockedLongTunnel[];
  rows: number;
  cols: number;
  selectedTunnelId: string | null;
  onSelectTunnel?: (tunnelId: string) => void;
  interactive?: boolean;
}

export function LockedTunnelOverlay({
  tunnels,
  rows,
  cols,
  selectedTunnelId,
  onSelectTunnel,
  interactive = true,
}: LockedTunnelOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {tunnels.map((tunnel) => {
        const footprint = getLongTunnelCells(tunnel);
        const minRow = Math.min(...footprint.map((p) => p.row));
        const maxRow = Math.max(...footprint.map((p) => p.row));
        const minCol = Math.min(...footprint.map((p) => p.col));
        const maxCol = Math.max(...footprint.map((p) => p.col));

        const spanRows = maxRow - minRow + 1;
        const spanCols = maxCol - minCol + 1;
        const isHorizontal = tunnel.direction === 'left' || tunnel.direction === 'right';
        const isSelected = selectedTunnelId === tunnel.id;

        const leftPct = (minCol / cols) * 100;
        const topPct = (minRow / rows) * 100;
        const widthPct = (spanCols / cols) * 100;
        const heightPct = (spanRows / rows) * 100;

        // Visual rotation relative to the vertical-down source sprites
        const rotationDeg =
          tunnel.direction === 'down'
            ? 0
            : tunnel.direction === 'up'
              ? 180
              : tunnel.direction === 'left'
                ? 90
                : -90;

        // Tail cell position for crisp upright count badge
        const tailPos = footprint[footprint.length - 1];
        const tailRelRow = tailPos.row - minRow;
        const tailRelCol = tailPos.col - minCol;

        return (
          <div
            key={tunnel.id}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
            }}
            onClick={(e) => {
              if (!interactive || !onSelectTunnel) return;
              e.stopPropagation();
              onSelectTunnel(tunnel.id);
            }}
            className={`absolute p-[2px] transition-transform ${
              interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
            } ${isSelected ? 'z-30' : 'z-20'}`}
            title={`Hầm dài khóa màu ${COLOR_META[tunnel.color].labelVi} (dài ${tunnel.length} ô · hầm cuối ${tunnel.tailQueue.length} xe)`}
          >
            <div
              className={`relative h-full w-full overflow-hidden rounded-xl ${
                isSelected
                  ? 'ring-3 ring-sky-400 shadow-[0_0_0_3px_rgba(56,189,248,0.85)]'
                  : ''
              }`}
            >
              {/* Modular vertical sprite stack, rotated cleanly when horizontal or inverted */}
              <div
                className="absolute left-1/2 top-1/2 flex flex-col items-stretch justify-between"
                style={{
                  width: isHorizontal ? `${(spanRows / spanCols) * 100}%` : '100%',
                  height: isHorizontal ? `${(spanCols / spanRows) * 100}%` : '100%',
                  transform: `translate(-50%, -50%) rotate(${rotationDeg}deg)`,
                }}
              >
                {/* Tail roof plate (top 1 cell share) */}
                <img
                  src={getLongTunnelSpriteUrl(tunnel.color, 'tail')}
                  alt=""
                  draggable={false}
                  className="w-full shrink-0 select-none object-fill"
                  style={{ height: `${(1 / tunnel.length) * 85}%` }}
                />
                {/* Stretchable cylindrical body */}
                <div className="relative min-h-0 flex-1 overflow-hidden">
                  <img
                    src={getLongTunnelSpriteUrl(tunnel.color, 'body')}
                    alt=""
                    draggable={false}
                    className="h-full w-full select-none object-fill"
                  />
                </div>
                {/* Locked front garage door + keyhole */}
                <img
                  src={getLongTunnelSpriteUrl(tunnel.color, 'door')}
                  alt=""
                  draggable={false}
                  className="w-full shrink-0 select-none object-fill"
                  style={{ height: `${(1 / tunnel.length) * 90}%` }}
                />
              </div>

              {/* Crisp upright live counter positioned directly over the tail white roof plate */}
              <div
                className="pointer-events-none absolute flex items-center justify-center"
                style={{
                  left: `${(tailRelCol / spanCols) * 100}%`,
                  top: `${(tailRelRow / spanRows) * 100}%`,
                  width: `${(1 / spanCols) * 100}%`,
                  height: `${(1 / spanRows) * 100}%`,
                }}
              >
                <span
                  className="font-display text-sm font-extrabold leading-none tabular-nums drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)] sm:text-base"
                  style={{
                    color: '#1e1b4b',
                    transform:
                      tunnel.direction === 'down'
                        ? 'translateY(-18%)'
                        : tunnel.direction === 'up'
                          ? 'translateY(18%)'
                          : 'none',
                  }}
                >
                  {tunnel.tailQueue.length}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
