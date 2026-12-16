import { Plus, Trash2, X } from 'lucide-react';
import {
  CAR_COLORS,
  COLOR_META,
  TUNNEL_DIRECTIONS,
  getKeySpriteUrl,
  type CarColor,
  type Direction,
} from '../../assets/spriteCatalog';
import type { CellEntity, GridPos, LevelDefinition, LockedLongTunnel } from '../../engine';

interface CellInspectorProps {
  level: LevelDefinition;
  selectedPos: GridPos | null;
  selectedTunnelId: string | null;
  onUpdateCell: (pos: GridPos, updater: (cell: CellEntity) => CellEntity) => void;
  onUpdateTunnel: (
    tunnelId: string,
    updater: (t: LockedLongTunnel) => LockedLongTunnel,
  ) => void;
  onRemoveTunnel: (tunnelId: string) => void;
  onClearSelection: () => void;
}

const DIR_VI: Record<Direction, string> = {
  down: 'Xuống',
  left: 'Trái',
  right: 'Phải',
  up: 'Lên',
};

function ColorRow({
  value,
  onChange,
  allowNull,
}: {
  value: CarColor | null | undefined;
  onChange: (c: CarColor | null) => void;
  allowNull?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {allowNull && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${
            !value
              ? 'border-amber-300 bg-amber-500/25 text-white'
              : 'border-studio-border bg-studio-bg text-slate-300'
          }`}
        >
          Auto
        </button>
      )}
      {CAR_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          title={COLOR_META[c].labelVi}
          onClick={() => onChange(c)}
          className={`h-6 w-6 rounded-full border-2 transition ${
            value === c
              ? 'scale-110 border-white ring-2 ring-sky-400'
              : 'border-white/30 hover:scale-105'
          }`}
          style={{ backgroundColor: COLOR_META[c].hex }}
        />
      ))}
    </div>
  );
}

function QueueEditor({
  title,
  items,
  onChange,
  fixedLength,
}: {
  title: string;
  items: CarColor[];
  onChange: (next: CarColor[]) => void;
  fixedLength?: boolean;
}) {
  const cycleColor = (idx: number) => {
    const next = [...items];
    const currIdx = CAR_COLORS.indexOf(next[idx]);
    next[idx] = CAR_COLORS[(currIdx + 1) % CAR_COLORS.length];
    onChange(next);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-300">
          {title} ({items.length})
        </span>
        {!fixedLength && (
          <button
            type="button"
            onClick={() => onChange([...items, 'red'])}
            className="flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            <Plus className="h-3 w-3" /> Thêm xe
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-[11px] italic text-slate-400">Chưa có xe nào trong hàng đợi.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((color, idx) => (
            <div
              key={idx}
              className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-1.5 py-1"
            >
              <button
                type="button"
                title="Bấm để đổi màu xe"
                onClick={() => cycleColor(idx)}
                className="flex items-center gap-1 text-[11px] font-semibold text-white"
              >
                <span
                  className="h-4 w-4 rounded-full border border-white/60"
                  style={{ backgroundColor: COLOR_META[color].hex }}
                />
                <span className="tabular-nums text-slate-300">#{idx + 1}</span>
              </button>
              {!fixedLength && (
                <button
                  type="button"
                  title="Xóa xe này"
                  onClick={() => onChange(items.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-rose-400"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CellInspector({
  level,
  selectedPos,
  selectedTunnelId,
  onUpdateCell,
  onUpdateTunnel,
  onRemoveTunnel,
  onClearSelection,
}: CellInspectorProps) {
  const tunnel = selectedTunnelId
    ? level.lockedTunnels.find((t) => t.id === selectedTunnelId) ?? null
    : null;
  const cell =
    selectedPos && !tunnel ? level.cells[selectedPos.row]?.[selectedPos.col] ?? null : null;

  if (!tunnel && (!cell || cell.kind === 'empty' || cell.kind === 'wall')) {
    return (
      <div className="rounded-2xl border border-studio-border bg-studio-panel p-3.5 text-xs text-slate-400">
        <div className="font-display text-sm font-semibold text-slate-200">
          Thuộc tính ô đang chọn (Inspector)
        </div>
        <p className="mt-1 leading-relaxed">
          Bấm vào một <strong className="text-slate-200">Xe</strong>,{' '}
          <strong className="text-slate-200">Hộp mù</strong>,{' '}
          <strong className="text-slate-200">Hầm đơn</strong> hoặc{' '}
          <strong className="text-slate-200">Hầm dài có khóa</strong> trên lưới (dùng công cụ{' '}
          <em>Chọn ô</em>) để chỉnh màu xe ẩn, chìa khóa và danh sách xe trong hầm.
        </p>
      </div>
    );
  }

  // Inspector for Locked Long Tunnel
  if (tunnel) {
    return (
      <div className="space-y-3 rounded-2xl border border-sky-400/40 bg-studio-panel p-4 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-white">
              Hầm dài có khóa ({tunnel.length} ô)
            </h3>
            <p className="text-[11px] text-slate-400">
              Cửa khóa tại ({tunnel.mouthPos.row + 1}, {tunnel.mouthPos.col + 1}) ·{' '}
              {tunnel.bodyCars.length} xe thân + {tunnel.tailQueue.length} xe hầm cuối
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="Xóa hầm dài"
              onClick={() => onRemoveTunnel(tunnel.id)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border text-slate-300 hover:bg-studio-elevated"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-slate-300">Màu khóa (khớp chìa khóa):</div>
          <ColorRow
            value={tunnel.color}
            onChange={(c) => {
              if (!c) return;
              onUpdateTunnel(tunnel.id, (t) => ({ ...t, color: c }));
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center justify-between rounded-lg bg-studio-bg px-2.5 py-1.5 text-xs">
            <span className="text-slate-300">Chiều dài:</span>
            <input
              type="number"
              min={2}
              max={7}
              value={tunnel.length}
              onChange={(e) => {
                const nextLen = Math.max(2, Math.min(7, Number(e.target.value) || 2));
                onUpdateTunnel(tunnel.id, (t) => {
                  const body = [...t.bodyCars];
                  while (body.length < nextLen - 1) body.push(t.color);
                  return {
                    ...t,
                    length: nextLen,
                    bodyCars: body.slice(0, nextLen - 1),
                  };
                });
              }}
              className="w-12 rounded border border-studio-border bg-studio-panel px-1 text-center font-bold text-white tabular-nums"
            />
          </label>
          <select
            value={tunnel.direction}
            onChange={(e) =>
              onUpdateTunnel(tunnel.id, (t) => ({
                ...t,
                direction: e.target.value as Direction,
              }))
            }
            className="rounded-lg border border-studio-border bg-studio-bg px-2 py-1.5 text-xs font-semibold text-white"
          >
            {TUNNEL_DIRECTIONS.map((d) => (
              <option key={d} value={d}>
                Hướng cửa: {DIR_VI[d]}
              </option>
            ))}
          </select>
        </div>

        <QueueEditor
          title="Xe lộ ở phần thân khi mở khóa (bấm chip để đổi màu)"
          items={tunnel.bodyCars}
          fixedLength
          onChange={(bodyCars) => onUpdateTunnel(tunnel.id, (t) => ({ ...t, bodyCars }))}
        />

        <QueueEditor
          title="Hàng đợi Hầm đơn ở ô cuối (số hiển thị trên đỉnh)"
          items={tunnel.tailQueue}
          onChange={(tailQueue) => onUpdateTunnel(tunnel.id, (t) => ({ ...t, tailQueue }))}
        />
      </div>
    );
  }

  // Inspector for Car / Blind Box / Single Tunnel
  if (!selectedPos || !cell) return null;

  return (
    <div className="space-y-3 rounded-2xl border border-sky-400/40 bg-studio-panel p-4 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-white">
            {cell.kind === 'car'
              ? 'Xe trên bản đồ'
              : cell.kind === 'blind_box'
                ? 'Hộp mù (?)'
                : 'Hầm đơn'}
          </h3>
          <p className="text-[11px] text-slate-400">
            Vị trí: Hàng {selectedPos.row + 1}, Cột {selectedPos.col + 1}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border text-slate-300 hover:bg-studio-elevated"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {cell.kind === 'car' && (
        <>
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-300">Màu xe:</span>
            <ColorRow
              value={cell.color}
              onChange={(c) => {
                if (!c) return;
                onUpdateCell(selectedPos, (prev) =>
                  prev.kind === 'car' ? { ...prev, color: c } : prev,
                );
              }}
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-300">
              Chìa khóa gắn trên xe (mở Hầm dài cùng màu):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateCell(selectedPos, (prev) =>
                    prev.kind === 'car' ? { ...prev, keyColor: undefined } : prev,
                  )
                }
                className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${
                  !cell.keyColor
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-studio-border bg-studio-bg text-slate-300'
                }`}
              >
                Không
              </button>
              {CAR_COLORS.map((kc) => (
                <button
                  key={kc}
                  type="button"
                  onClick={() =>
                    onUpdateCell(selectedPos, (prev) =>
                      prev.kind === 'car' ? { ...prev, keyColor: kc } : prev,
                    )
                  }
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                    cell.keyColor === kc
                      ? 'border-amber-300 bg-amber-500/25'
                      : 'border-studio-border bg-studio-bg hover:border-slate-500'
                  }`}
                >
                  <img
                    src={getKeySpriteUrl(kc)}
                    alt={COLOR_META[kc].labelVi}
                    className="h-5 w-5 object-contain"
                  />
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {cell.kind === 'blind_box' && (
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-300">
            Màu xe ẩn bên trong Hộp mù:
          </span>
          <ColorRow
            value={cell.hiddenColor}
            allowNull
            onChange={(c) =>
              onUpdateCell(selectedPos, (prev) =>
                prev.kind === 'blind_box' ? { ...prev, hiddenColor: c } : prev,
              )
            }
          />
        </div>
      )}

      {cell.kind === 'single_tunnel' && (
        <>
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-300">Hướng xe chạy ra:</span>
            <div className="grid grid-cols-4 gap-1.5">
              {TUNNEL_DIRECTIONS.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() =>
                    onUpdateCell(selectedPos, (prev) =>
                      prev.kind === 'single_tunnel' ? { ...prev, direction: dir } : prev,
                    )
                  }
                  className={`rounded-lg border py-1.5 text-xs font-semibold ${
                    cell.direction === dir
                      ? 'border-sky-400 bg-sky-500/25 text-white'
                      : 'border-studio-border bg-studio-bg text-slate-300'
                  }`}
                >
                  {DIR_VI[dir]}
                </button>
              ))}
            </div>
          </div>
          <QueueEditor
            title="Hàng đợi xe trong Hầm đơn (bấm chip để đổi màu)"
            items={cell.queue}
            onChange={(queue) =>
              onUpdateCell(selectedPos, (prev) =>
                prev.kind === 'single_tunnel' ? { ...prev, queue } : prev,
              )
            }
          />
        </>
      )}
    </div>
  );
}
