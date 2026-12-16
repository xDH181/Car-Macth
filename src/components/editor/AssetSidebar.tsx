import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Eraser,
  KeyRound,
  MousePointer2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  CAR_COLORS,
  COLOR_META,
  TUNNEL_DIRECTIONS,
  getCarSpriteUrl,
  getKeySpriteUrl,
  getLongTunnelSpriteUrl,
  getObstacleSpriteUrl,
  type CarColor,
  type Direction,
} from '../../assets/spriteCatalog';
import type { EditorTool } from '../../state/useStudioStore';

interface AssetSidebarProps {
  activeTool: EditorTool;
  onSelectTool: (tool: EditorTool) => void;
  onClearBoard: () => void;
}

const DIR_LABELS: Record<Direction, { label: string; Icon: typeof ArrowDown }> = {
  down: { label: 'Xuống', Icon: ArrowDown },
  left: { label: 'Trái', Icon: ArrowLeft },
  right: { label: 'Phải', Icon: ArrowRight },
  up: { label: 'Lên', Icon: ArrowUp },
};

export function AssetSidebar({
  activeTool,
  onSelectTool,
  onClearBoard,
}: AssetSidebarProps) {
  const [tab, setTab] = useState<'cars' | 'obstacles'>('cars');
  const [carKeyAttach, setCarKeyAttach] = useState<CarColor | undefined>(undefined);
  const [blindBoxDefaultColor, setBlindBoxDefaultColor] = useState<CarColor | null>(null);
  const [singleTunnelDir, setSingleTunnelDir] = useState<Direction>('down');
  const [singleTunnelCount, setSingleTunnelCount] = useState<number>(3);
  const [longTunnelColor, setLongTunnelColor] = useState<CarColor>('red');
  const [longTunnelDir, setLongTunnelDir] = useState<Direction>('down');
  const [longTunnelLength, setLongTunnelLength] = useState<number>(4);
  const [longTunnelTailCount, setLongTunnelTailCount] = useState<number>(2);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-studio-border bg-studio-panel p-4 shadow-lg">
      {/* Header + Quick Utility Tools */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]" />
          <h2 className="font-display text-base font-bold text-white">
            Thanh tùy chọn Assets
          </h2>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Chọn ô để chỉnh sửa thuộc tính"
            onClick={() => onSelectTool({ kind: 'select' })}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
              activeTool.kind === 'select'
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-studio-border bg-studio-elevated text-slate-300 hover:border-slate-500'
            }`}
          >
            <MousePointer2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Tẩy xóa ô (hoặc Chuột phải lên lưới)"
            onClick={() => onSelectTool({ kind: 'erase' })}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
              activeTool.kind === 'erase'
                ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                : 'border-studio-border bg-studio-elevated text-slate-300 hover:border-slate-500'
            }`}
          >
            <Eraser className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Xóa trống toàn bộ bản đồ"
            onClick={onClearBoard}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-slate-300 transition hover:border-rose-400/60 hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 2 Primary Category Tabs matching Whiteboard (Xe / Chướng ngại vật) */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-studio-bg/70 p-1">
        <button
          type="button"
          onClick={() => setTab('cars')}
          className={`flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            tab === 'cars'
              ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow'
              : 'text-slate-300 hover:bg-studio-elevated hover:text-white'
          }`}
        >
          <Car className="h-4 w-4" />
          <span>Xe &amp; Khóa</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('obstacles')}
          className={`flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            tab === 'obstacles'
              ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow'
              : 'text-slate-300 hover:bg-studio-elevated hover:text-white'
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          <span>Chướng ngại</span>
        </button>
      </div>

      {/* TAB 1: CARS & KEYS */}
      {tab === 'cars' && (
        <div className="space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Chọn màu xe (6 màu)
              </span>
              <span className="text-[11px] text-slate-400">Kéo chuột để vẽ nhanh</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {CAR_COLORS.map((color) => {
                const isSelected = activeTool.kind === 'car' && activeTool.color === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() =>
                      onSelectTool({ kind: 'car', color, keyColor: carKeyAttach })
                    }
                    className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/20 shadow-[0_0_0_1px_rgba(56,189,248,0.5)]'
                        : 'border-studio-border bg-studio-elevated hover:border-slate-500'
                    }`}
                  >
                    <img
                      src={getCarSpriteUrl(color, 'front-open')}
                      alt={COLOR_META[color].labelVi}
                      className="h-11 w-11 object-contain"
                    />
                    <span className="text-xs font-semibold text-slate-100">
                      {COLOR_META[color].labelVi}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Key Brush — attach/remove key on any existing car */}
          <div className="rounded-xl border border-studio-border bg-studio-bg/50 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                <span className="text-xs font-semibold text-slate-200">
                  Cọ gắn Chìa khóa lên Xe
                </span>
              </div>
              {carKeyAttach && (
                <button
                  type="button"
                  onClick={() => {
                    setCarKeyAttach(undefined);
                    if (activeTool.kind === 'car') {
                      onSelectTool({ kind: 'car', color: activeTool.color, keyColor: undefined });
                    }
                  }}
                  className="text-[11px] text-sky-300 hover:underline"
                >
                  Bỏ gắn sẵn
                </button>
              )}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {CAR_COLORS.map((keyColor) => {
                const isSelected =
                  activeTool.kind === 'key' && activeTool.keyColor === keyColor;
                return (
                  <button
                    key={keyColor}
                    type="button"
                    title={`Bấm vào xe để gắn Chìa khóa ${COLOR_META[keyColor].labelVi}`}
                    onClick={() => {
                      setCarKeyAttach(keyColor);
                      onSelectTool({ kind: 'key', keyColor });
                    }}
                    className={`flex h-10 items-center justify-center rounded-lg border p-1 transition ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500/20'
                        : 'border-studio-border bg-studio-elevated hover:border-slate-500'
                    }`}
                  >
                    <img
                      src={getKeySpriteUrl(keyColor)}
                      alt={`Khóa ${COLOR_META[keyColor].labelVi}`}
                      className="h-7 w-7 object-contain"
                    />
                  </button>
                );
              })}
              <button
                type="button"
                title="Gỡ chìa khóa khỏi xe"
                onClick={() => {
                  setCarKeyAttach(undefined);
                  onSelectTool({ kind: 'key', keyColor: null });
                }}
                className={`flex h-10 items-center justify-center rounded-lg border text-[11px] font-bold transition ${
                  activeTool.kind === 'key' && activeTool.keyColor === null
                    ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                    : 'border-studio-border bg-studio-elevated text-slate-300 hover:border-slate-500'
                }`}
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OBSTACLES */}
      {tab === 'obstacles' && (
        <div className="space-y-3">
          {/* Row 1: Wall & Blind Box */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSelectTool({ kind: 'wall' })}
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                activeTool.kind === 'wall'
                  ? 'border-sky-400 bg-sky-500/20'
                  : 'border-studio-border bg-studio-elevated hover:border-slate-500'
              }`}
            >
              <img
                src={getObstacleSpriteUrl('wall')}
                alt="Tường 1x1"
                className="h-11 w-11 shrink-0 object-contain"
              />
              <div>
                <div className="text-xs font-bold text-white">Ô tường 1×1</div>
                <div className="text-[11px] text-slate-400">Chặn cố định</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onSelectTool({ kind: 'blind_box', hiddenColor: blindBoxDefaultColor })
              }
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                activeTool.kind === 'blind_box'
                  ? 'border-sky-400 bg-sky-500/20'
                  : 'border-studio-border bg-studio-elevated hover:border-slate-500'
              }`}
            >
              <img
                src={getObstacleSpriteUrl('blind-box')}
                alt="Hộp mù"
                className="h-11 w-11 shrink-0 object-contain"
              />
              <div>
                <div className="text-xs font-bold text-white">Hộp mù ?</div>
                <div className="text-[11px] text-slate-400">Vỡ khi xe kề chạy</div>
              </div>
            </button>
          </div>

          {/* Blind Box hidden color preset when Blind Box is active */}
          {activeTool.kind === 'blind_box' && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5">
              <div className="mb-1.5 text-[11px] font-semibold text-amber-200">
                Màu xe ẩn khi đặt Hộp mù mới:
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBlindBoxDefaultColor(null);
                    onSelectTool({ kind: 'blind_box', hiddenColor: null });
                  }}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                    blindBoxDefaultColor === null
                      ? 'border-amber-300 bg-amber-400/25 text-white'
                      : 'border-studio-border bg-studio-elevated text-slate-300'
                  }`}
                >
                  Auto ÷3
                </button>
                {CAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={COLOR_META[c].labelVi}
                    onClick={() => {
                      setBlindBoxDefaultColor(c);
                      onSelectTool({ kind: 'blind_box', hiddenColor: c });
                    }}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      blindBoxDefaultColor === c
                        ? 'scale-110 border-white ring-2 ring-sky-400'
                        : 'border-white/40 hover:scale-105'
                    }`}
                    style={{ backgroundColor: COLOR_META[c].hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Single Tunnel Card (4 directions) */}
          <div
            className={`rounded-xl border p-3 transition ${
              activeTool.kind === 'single_tunnel'
                ? 'border-sky-400 bg-sky-500/15'
                : 'border-studio-border bg-studio-elevated'
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  onSelectTool({
                    kind: 'single_tunnel',
                    direction: singleTunnelDir,
                    defaultCount: singleTunnelCount,
                  })
                }
                className="flex items-center gap-2.5 text-left"
              >
                <img
                  src={getObstacleSpriteUrl(`tunnel-${singleTunnelDir}`)}
                  alt="Hầm đơn"
                  className="h-11 w-11 object-contain"
                />
                <div>
                  <div className="text-xs font-bold text-white">Hầm đơn (4 hướng)</div>
                  <div className="text-[11px] text-slate-400">
                    Đẻ xe ngay khi ô cửa trống
                  </div>
                </div>
              </button>
              <div className="flex items-center gap-1 text-xs">
                <span className="text-slate-400">Số xe:</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={singleTunnelCount}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(12, Number(e.target.value) || 1));
                    setSingleTunnelCount(v);
                    onSelectTool({
                      kind: 'single_tunnel',
                      direction: singleTunnelDir,
                      defaultCount: v,
                    });
                  }}
                  className="w-12 rounded-md border border-studio-border bg-studio-bg px-1.5 py-1 text-center font-semibold text-white tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {TUNNEL_DIRECTIONS.map((dir) => {
                const { label, Icon } = DIR_LABELS[dir];
                const isActive =
                  activeTool.kind === 'single_tunnel' && activeTool.direction === dir;
                return (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => {
                      setSingleTunnelDir(dir);
                      onSelectTool({
                        kind: 'single_tunnel',
                        direction: dir,
                        defaultCount: singleTunnelCount,
                      });
                    }}
                    className={`flex min-h-[34px] items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition ${
                      isActive
                        ? 'border-sky-300 bg-sky-500/30 text-white'
                        : 'border-studio-border bg-studio-bg/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Locked Long Tunnel Card (6 colors + length + direction) */}
          <div
            className={`rounded-xl border p-3 transition ${
              activeTool.kind === 'long_tunnel'
                ? 'border-sky-400 bg-sky-500/15'
                : 'border-studio-border bg-studio-elevated'
            }`}
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  onSelectTool({
                    kind: 'long_tunnel',
                    color: longTunnelColor,
                    direction: longTunnelDir,
                    length: longTunnelLength,
                    tailCount: longTunnelTailCount,
                  })
                }
                className="flex items-center gap-2.5 text-left"
              >
                <img
                  src={getLongTunnelSpriteUrl(longTunnelColor, 'full')}
                  alt="Hầm dài có khóa"
                  className="h-12 w-7 object-contain"
                />
                <div>
                  <div className="text-xs font-bold text-white">Hầm dài có khóa</div>
                  <div className="text-[11px] text-slate-400">
                    Bấm ô đặt cửa khóa · dài {longTunnelLength} ô
                  </div>
                </div>
              </button>
            </div>

            {/* 6 Lock Colors */}
            <div className="mb-2.5 flex items-center justify-between gap-1">
              {CAR_COLORS.map((color) => {
                const active =
                  activeTool.kind === 'long_tunnel' && activeTool.color === color;
                return (
                  <button
                    key={color}
                    type="button"
                    title={`Khóa màu ${COLOR_META[color].labelVi}`}
                    onClick={() => {
                      setLongTunnelColor(color);
                      onSelectTool({
                        kind: 'long_tunnel',
                        color,
                        direction: longTunnelDir,
                        length: longTunnelLength,
                        tailCount: longTunnelTailCount,
                      });
                    }}
                    className={`h-8 flex-1 rounded-lg border-2 transition ${
                      active
                        ? 'scale-105 border-white ring-2 ring-sky-400'
                        : 'border-white/25 opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: COLOR_META[color].hex }}
                  />
                );
              })}
            </div>

            {/* Length + Tail Count + Direction */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="flex items-center justify-between rounded-lg bg-studio-bg/70 px-2 py-1.5">
                <span className="text-slate-300">Dài (ô):</span>
                <input
                  type="number"
                  min={2}
                  max={7}
                  value={longTunnelLength}
                  onChange={(e) => {
                    const v = Math.max(2, Math.min(7, Number(e.target.value) || 2));
                    setLongTunnelLength(v);
                    onSelectTool({
                      kind: 'long_tunnel',
                      color: longTunnelColor,
                      direction: longTunnelDir,
                      length: v,
                      tailCount: longTunnelTailCount,
                    });
                  }}
                  className="w-12 rounded border border-studio-border bg-studio-panel px-1 py-0.5 text-center font-bold text-white tabular-nums"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg bg-studio-bg/70 px-2 py-1.5">
                <span className="text-slate-300">Xe hầm cuối:</span>
                <input
                  type="number"
                  min={0}
                  max={9}
                  value={longTunnelTailCount}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(9, Number(e.target.value) || 0));
                    setLongTunnelTailCount(v);
                    onSelectTool({
                      kind: 'long_tunnel',
                      color: longTunnelColor,
                      direction: longTunnelDir,
                      length: longTunnelLength,
                      tailCount: v,
                    });
                  }}
                  className="w-12 rounded border border-studio-border bg-studio-panel px-1 py-0.5 text-center font-bold text-white tabular-nums"
                />
              </label>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {TUNNEL_DIRECTIONS.map((dir) => {
                const { label, Icon } = DIR_LABELS[dir];
                const isActive =
                  activeTool.kind === 'long_tunnel' && activeTool.direction === dir;
                return (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => {
                      setLongTunnelDir(dir);
                      onSelectTool({
                        kind: 'long_tunnel',
                        color: longTunnelColor,
                        direction: dir,
                        length: longTunnelLength,
                        tailCount: longTunnelTailCount,
                      });
                    }}
                    className={`flex min-h-[32px] items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition ${
                      isActive
                        ? 'border-sky-300 bg-sky-500/30 text-white'
                        : 'border-studio-border bg-studio-bg/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
