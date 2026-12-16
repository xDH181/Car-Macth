import { KeyRound, Plus, Trash2, X } from 'lucide-react';
import {
  CAR_COLORS,
  COLOR_META,
  TUNNEL_DIRECTIONS,
  getKeySpriteUrl,
  getObstacleSpriteUrl,
  type CarColor,
  type Direction,
} from '../../assets/spriteCatalog';
import type {
  CellEntity,
  GridPos,
  LevelDefinition,
  LockedLongTunnel,
  LongTunnelBodyItem,
  TunnelCarItem,
} from '../../engine';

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

function nextColor(curr: CarColor): CarColor {
  const idx = CAR_COLORS.indexOf(curr);
  return CAR_COLORS[(idx + 1) % CAR_COLORS.length];
}

function nextOptionalColor(curr: CarColor | null): CarColor | null {
  if (curr === null) return CAR_COLORS[0];
  const idx = CAR_COLORS.indexOf(curr);
  return idx === CAR_COLORS.length - 1 ? null : CAR_COLORS[idx + 1];
}

function nextKeyColor(curr: CarColor | undefined): CarColor | undefined {
  if (!curr) return CAR_COLORS[0];
  const idx = CAR_COLORS.indexOf(curr);
  return idx === CAR_COLORS.length - 1 ? undefined : CAR_COLORS[idx + 1];
}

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

function KeyPickerRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CarColor | undefined;
  onChange: (kc: CarColor | undefined) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-[11px] font-semibold text-slate-300">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${
            !value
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
            title={`Chìa khóa màu ${COLOR_META[kc].labelVi}`}
            onClick={() => onChange(kc)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
              value === kc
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
  );
}

/**
 * Queue editor for Single Tunnels (and tail Single Tunnel of a Locked Long Tunnel):
 * Supports Cars + optional Key on each car. Blind Boxes are disallowed per game rules.
 */
function TunnelQueueEditor({
  title,
  items,
  onChange,
}: {
  title: string;
  items: TunnelCarItem[];
  onChange: (next: TunnelCarItem[]) => void;
}) {
  const updateItem = (idx: number, patch: Partial<TunnelCarItem>) => {
    const next = items.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    onChange(next);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-300">
          {title} ({items.length})
        </span>
        <button
          type="button"
          onClick={() => onChange([...items, { color: 'red' }])}
          className="flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
        >
          <Plus className="h-3 w-3" /> Thêm xe
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-[11px] italic text-slate-400">Chưa có xe nào trong hàng đợi.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-2 py-1"
            >
              <button
                type="button"
                title={`Xe #${idx + 1}: ${COLOR_META[item.color].labelVi} (bấm để đổi màu)`}
                onClick={() => updateItem(idx, { color: nextColor(item.color) })}
                className="flex items-center gap-1 text-[11px] font-semibold text-white"
              >
                <span
                  className="h-4 w-4 rounded-full border border-white/60"
                  style={{ backgroundColor: COLOR_META[item.color].hex }}
                />
                <span className="tabular-nums text-slate-300">#{idx + 1}</span>
              </button>

              <button
                type="button"
                title={
                  item.keyColor
                    ? `Đang cầm khóa ${COLOR_META[item.keyColor].labelVi} (bấm đổi/gỡ khóa)`
                    : 'Bấm để gắn Chìa khóa cho xe này'
                }
                onClick={() => updateItem(idx, { keyColor: nextKeyColor(item.keyColor) })}
                className={`flex h-6 w-6 items-center justify-center rounded border transition ${
                  item.keyColor
                    ? 'border-amber-400/60 bg-amber-500/20'
                    : 'border-studio-border bg-studio-panel text-slate-400 hover:text-amber-300'
                }`}
              >
                {item.keyColor ? (
                  <img
                    src={getKeySpriteUrl(item.keyColor)}
                    alt={`Khóa ${COLOR_META[item.keyColor].labelVi}`}
                    className="h-4 w-4 object-contain"
                  />
                ) : (
                  <KeyRound className="h-3 w-3" />
                )}
              </button>

              <button
                type="button"
                title="Xóa xe này"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="text-slate-400 hover:text-rose-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Body editor for the (L - 1) cells inside a Locked Long Tunnel:
 * Each slot can be EITHER a Car (with optional Key) OR a Blind Box (with optional hidden Key).
 */
function LongTunnelBodyEditor({
  items,
  onChange,
}: {
  items: LongTunnelBodyItem[];
  onChange: (next: LongTunnelBodyItem[]) => void;
}) {
  const replaceAt = (idx: number, nextItem: LongTunnelBodyItem) => {
    onChange(items.map((item, i) => (i === idx ? nextItem : item)));
  };

  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold text-slate-300">
        Thân hầm lộ ra khi mở khóa ({items.length} ô · hỗ trợ Xe có khóa &amp; Hộp mù)
      </div>
      <div className="space-y-1.5">
        {items.map((item, idx) => {
          const isBox = item.kind === 'blind_box';
          const activeKey = isBox ? item.hiddenKeyColor : item.keyColor;
          return (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 rounded-lg border border-studio-border bg-studio-bg px-2.5 py-1.5"
            >
              <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                Ô #{idx + 1}
              </span>

              {/* Toggle Car <-> Blind Box */}
              <button
                type="button"
                title="Chuyển đổi giữa Xe và Hộp mù"
                onClick={() => {
                  if (isBox) {
                    replaceAt(idx, {
                      kind: 'car',
                      color: item.hiddenColor ?? 'red',
                      keyColor: item.hiddenKeyColor,
                    });
                  } else {
                    replaceAt(idx, {
                      kind: 'blind_box',
                      hiddenColor: item.color,
                      hiddenKeyColor: item.keyColor,
                    });
                  }
                }}
                className={`flex min-w-[78px] items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                  isBox
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-studio-border bg-studio-panel text-slate-200 hover:border-sky-400/60'
                }`}
              >
                {isBox ? (
                  <>
                    <img
                      src={getObstacleSpriteUrl('blind-box')}
                      alt=""
                      className="h-3.5 w-3.5 object-contain"
                    />
                    <span>Hộp mù</span>
                  </>
                ) : (
                  <span>Xe</span>
                )}
              </button>

              {/* Color selector button */}
              <button
                type="button"
                title="Bấm để đổi màu xe"
                onClick={() => {
                  if (isBox) {
                    replaceAt(idx, {
                      ...item,
                      hiddenColor: nextOptionalColor(item.hiddenColor),
                    });
                  } else {
                    replaceAt(idx, {
                      ...item,
                      color: nextColor(item.color),
                    });
                  }
                }}
                className="flex min-w-[76px] items-center gap-1.5 rounded-md border border-studio-border bg-studio-panel px-2 py-1 text-[11px] font-semibold text-white hover:border-sky-400"
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/60"
                  style={{
                    backgroundColor: isBox
                      ? item.hiddenColor
                        ? COLOR_META[item.hiddenColor].hex
                        : '#f59e0b'
                      : COLOR_META[item.color].hex,
                  }}
                />
                <span className="truncate">
                  {isBox
                    ? item.hiddenColor
                      ? COLOR_META[item.hiddenColor].labelVi
                      : 'Auto'
                    : COLOR_META[item.color].labelVi}
                </span>
              </button>

              {/* Key toggle button */}
              <button
                type="button"
                title={
                  activeKey
                    ? `Đang cầm khóa ${COLOR_META[activeKey].labelVi} (bấm đổi/gỡ khóa)`
                    : 'Bấm để gắn Chìa khóa'
                }
                onClick={() => {
                  const nextK = nextKeyColor(activeKey);
                  if (isBox) {
                    replaceAt(idx, { ...item, hiddenKeyColor: nextK });
                  } else {
                    replaceAt(idx, { ...item, keyColor: nextK });
                  }
                }}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition ${
                  activeKey
                    ? 'border-amber-400/60 bg-amber-500/20'
                    : 'border-studio-border bg-studio-panel text-slate-400 hover:text-amber-300'
                }`}
              >
                {activeKey ? (
                  <img
                    src={getKeySpriteUrl(activeKey)}
                    alt={`Khóa ${COLOR_META[activeKey].labelVi}`}
                    className="h-4 w-4 object-contain"
                  />
                ) : (
                  <KeyRound className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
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
          <em>Chọn ô</em>) để chỉnh màu xe ẩn, chìa khóa, hộp mù trong hầm dài và hàng đợi hầm.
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
              {tunnel.bodyCars.length} ô thân + {tunnel.tailQueue.length} xe hầm cuối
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
          <div className="text-[11px] font-semibold text-slate-300">
            Màu khóa (khớp chìa khóa):
          </div>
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
                  const body: LongTunnelBodyItem[] = t.bodyCars.map((b) => ({ ...b }));
                  while (body.length < nextLen - 1) {
                    body.push({ kind: 'car', color: t.color });
                  }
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

        <LongTunnelBodyEditor
          items={tunnel.bodyCars}
          onChange={(bodyCars) => onUpdateTunnel(tunnel.id, (t) => ({ ...t, bodyCars }))}
        />

        <TunnelQueueEditor
          title="Hầm đơn ô cuối (chỉ xe thường/xe khóa)"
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
          <KeyPickerRow
            label="Chìa khóa gắn trên xe (mở Hầm dài cùng màu):"
            value={cell.keyColor}
            onChange={(kc) =>
              onUpdateCell(selectedPos, (prev) =>
                prev.kind === 'car' ? { ...prev, keyColor: kc } : prev,
              )
            }
          />
        </>
      )}

      {cell.kind === 'blind_box' && (
        <>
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
          <KeyPickerRow
            label="Chìa khóa ẩn trên xe bên trong Hộp mù:"
            value={cell.hiddenKeyColor}
            onChange={(kc) =>
              onUpdateCell(selectedPos, (prev) =>
                prev.kind === 'blind_box' ? { ...prev, hiddenKeyColor: kc } : prev,
              )
            }
          />
        </>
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
          <TunnelQueueEditor
            title="Hàng đợi xe Hầm đơn (có thể gắn khóa · không hộp mù)"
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
