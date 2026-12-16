import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Eraser,
  KeyRound,
  Layers,
  MousePointer2,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  CAR_COLORS,
  COLOR_META,
  getCarSpriteUrl,
  getKeySpriteUrl,
  getLongTunnelSpriteUrl,
  getObstacleSpriteUrl,
} from '../../assets/spriteCatalog';
import type {
  BoosterConfig,
  CellEntity,
  GridPos,
  LevelDefinition,
  LockedLongTunnel,
  ValidationReport,
} from '../../engine';
import type { EditorTool } from '../../state/useStudioStore';
import { DockAndBoosters } from '../stage/DockAndBoosters';
import { AssetSidebar } from './AssetSidebar';
import { CellInspector } from './CellInspector';
import { ValidatorPanel } from './ValidatorPanel';

type MobileDrawerTab = 'assets' | 'inspector' | 'validator' | 'boosters' | null;

interface MobileEditorDockProps {
  level: LevelDefinition;
  activeTool: EditorTool;
  selectedPos: GridPos | null;
  selectedTunnelId: string | null;
  validation: ValidationReport;
  onSelectTool: (tool: EditorTool) => void;
  onClearBoard: () => void;
  onUpdateCell: (pos: GridPos, updater: (cell: CellEntity) => CellEntity) => void;
  onUpdateTunnel: (
    tunnelId: string,
    updater: (t: LockedLongTunnel) => LockedLongTunnel,
  ) => void;
  onRemoveTunnel: (tunnelId: string) => void;
  onClearSelection: () => void;
  onAutoBalance: () => void;
  onHighlightPositions: (keys: Set<string>) => void;
  onUpdateBoosters: (patch: Partial<BoosterConfig>) => void;
}

function getActiveToolSummary(tool: EditorTool): string {
  switch (tool.kind) {
    case 'car':
      return `Đang vẽ: Xe ${COLOR_META[tool.color].labelVi}`;
    case 'wall':
      return 'Đang vẽ: Ô tường 1×1';
    case 'blind_box':
      return 'Đang vẽ: Hộp mù ?';
    case 'single_tunnel':
      return `Đang vẽ: Hầm đơn (${tool.defaultCount} xe)`;
    case 'long_tunnel':
      return `Đang vẽ: Hầm khóa ${COLOR_META[tool.color].labelVi} (${tool.length} ô)`;
    case 'key':
      return tool.keyColor
        ? `Cọ chìa khóa ${COLOR_META[tool.keyColor].labelVi}`
        : 'Cọ gỡ chìa khóa';
    case 'erase':
      return 'Đang dùng: Tẩy xóa ô';
    case 'select':
      return 'Chế độ Chọn · Bấm ô để chỉnh thuộc tính';
  }
}

export function MobileEditorDock({
  level,
  activeTool,
  selectedPos,
  selectedTunnelId,
  validation,
  onSelectTool,
  onClearBoard,
  onUpdateCell,
  onUpdateTunnel,
  onRemoveTunnel,
  onClearSelection,
  onAutoBalance,
  onHighlightPositions,
  onUpdateBoosters,
}: MobileEditorDockProps) {
  const [openTab, setOpenTab] = useState<MobileDrawerTab>(null);
  const errCount = validation.issues.filter((i) => i.severity === 'error').length;
  const hasSelection = Boolean(selectedPos || selectedTunnelId);

  const toggleTab = (tab: Exclude<MobileDrawerTab, null>) => {
    setOpenTab((curr) => (curr === tab ? null : tab));
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 flex flex-col border-t border-studio-border bg-studio-panel/98 shadow-[0_-12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* Slide-up Compact Drawer Sheet (max 48vh so top of map stays visible!) */}
      {openTab && (
        <div className="flex max-h-[50vh] flex-col border-b border-studio-border bg-studio-bg/98">
          <div className="flex shrink-0 items-center justify-between border-b border-studio-border/80 px-3.5 py-2">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-sky-300">
              {openTab === 'assets'
                ? 'Tùy chỉnh chi tiết Assets & Hầm'
                : openTab === 'inspector'
                  ? 'Thuộc tính ô / hầm đang chọn'
                  : openTab === 'validator'
                    ? 'Kiểm tra & Cân bằng màn chơi'
                    : 'Cài đặt Hàng chờ & Boosters'}
            </span>
            <button
              type="button"
              onClick={() => setOpenTab(null)}
              aria-label="Thu gọn bảng tùy chọn"
              className="flex h-8 items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-semibold text-slate-200 hover:border-sky-400"
            >
              <ChevronDown className="h-4 w-4" />
              <span>Thu gọn</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {openTab === 'assets' && (
              <AssetSidebar
                activeTool={activeTool}
                onSelectTool={(tool) => {
                  onSelectTool(tool);
                }}
                onClearBoard={() => {
                  onClearBoard();
                  setOpenTab(null);
                }}
              />
            )}

            {openTab === 'inspector' && (
              <CellInspector
                level={level}
                selectedPos={selectedPos}
                selectedTunnelId={selectedTunnelId}
                onUpdateCell={onUpdateCell}
                onUpdateTunnel={onUpdateTunnel}
                onRemoveTunnel={(id) => {
                  onRemoveTunnel(id);
                  setOpenTab(null);
                }}
                onClearSelection={() => {
                  onClearSelection();
                  setOpenTab(null);
                }}
              />
            )}

            {openTab === 'validator' && (
              <ValidatorPanel
                report={validation}
                onAutoBalance={onAutoBalance}
                onHighlightPositions={onHighlightPositions}
              />
            )}

            {openTab === 'boosters' && (
              <div className="flex justify-center">
                <DockAndBoosters
                  boosters={level.boosters}
                  onUpdateBoosters={onUpdateBoosters}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selection Prompt Pill when user selects a cell/tunnel and inspector is closed */}
      {hasSelection && openTab !== 'inspector' && (
        <div className="flex items-center justify-between gap-2 border-b border-sky-400/30 bg-sky-500/15 px-3 py-1.5 text-[11px]">
          <span className="truncate font-semibold text-sky-100">
            {selectedTunnelId
              ? 'Đang chọn Hầm dài có khóa'
              : selectedPos
                ? `Đang chọn ô (${selectedPos.row + 1}, ${selectedPos.col + 1})`
                : ''}
          </span>
          <button
            type="button"
            onClick={() => setOpenTab('inspector')}
            className="shrink-0 rounded-md bg-sky-500 px-2.5 py-1 font-bold text-slate-950 shadow-sm"
          >
            Chỉnh thuộc tính
          </button>
        </div>
      )}

      {/* Row 1: Always-accessible 1-Tap Horizontal Quick-Paint Asset Ribbon */}
      <div className="border-b border-studio-border/70 px-2 py-1.5">
        <div className="mb-1 flex items-center justify-between px-1 text-[10px]">
          <span className="truncate font-semibold text-slate-300">
            {getActiveToolSummary(activeTool)}
          </span>
          <span className="shrink-0 text-slate-400">Vuốt ngang chọn nhanh →</span>
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          style={{ scrollbarWidth: 'none' }}
        >
          {/* Select & Erase quick tools */}
          <button
            type="button"
            title="Chọn ô để chỉnh sửa thuộc tính"
            onClick={() => onSelectTool({ kind: 'select' })}
            className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border transition ${
              activeTool.kind === 'select'
                ? 'border-sky-400 bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/60'
                : 'border-studio-border bg-studio-elevated text-slate-300'
            }`}
          >
            <MousePointer2 className="h-4 w-4" />
            <span className="mt-0.5 text-[9px] font-bold">Chọn</span>
          </button>

          <button
            type="button"
            title="Tẩy xóa ô"
            onClick={() => onSelectTool({ kind: 'erase' })}
            className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border transition ${
              activeTool.kind === 'erase'
                ? 'border-rose-400 bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60'
                : 'border-studio-border bg-studio-elevated text-slate-300'
            }`}
          >
            <Eraser className="h-4 w-4" />
            <span className="mt-0.5 text-[9px] font-bold">Tẩy</span>
          </button>

          <div className="mx-0.5 h-7 w-px shrink-0 bg-studio-border" />

          {/* 6 Car Colors */}
          {CAR_COLORS.map((color) => {
            const isSelected = activeTool.kind === 'car' && activeTool.color === color;
            return (
              <button
                key={color}
                type="button"
                aria-label={`Xe ${COLOR_META[color].labelVi}`}
                onClick={() => onSelectTool({ kind: 'car', color })}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border p-1 transition ${
                  isSelected
                    ? 'border-sky-400 bg-sky-500/25 ring-1 ring-sky-400/70'
                    : 'border-studio-border bg-studio-elevated'
                }`}
              >
                <img
                  src={getCarSpriteUrl(color, 'front-open')}
                  alt={COLOR_META[color].labelVi}
                  className="h-9 w-9 object-contain"
                />
              </button>
            );
          })}

          <div className="mx-0.5 h-7 w-px shrink-0 bg-studio-border" />

          {/* 4 Obstacles + Key Brush */}
          <button
            type="button"
            aria-label="Ô tường 1×1"
            onClick={() => onSelectTool({ kind: 'wall' })}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border p-1 transition ${
              activeTool.kind === 'wall'
                ? 'border-sky-400 bg-sky-500/25 ring-1 ring-sky-400/70'
                : 'border-studio-border bg-studio-elevated'
            }`}
          >
            <img
              src={getObstacleSpriteUrl('wall')}
              alt="Tường"
              className="h-8 w-8 object-contain"
            />
          </button>

          <button
            type="button"
            aria-label="Hộp mù"
            onClick={() => onSelectTool({ kind: 'blind_box', hiddenColor: null })}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border p-1 transition ${
              activeTool.kind === 'blind_box'
                ? 'border-sky-400 bg-sky-500/25 ring-1 ring-sky-400/70'
                : 'border-studio-border bg-studio-elevated'
            }`}
          >
            <img
              src={getObstacleSpriteUrl('blind-box')}
              alt="Hộp mù"
              className="h-8 w-8 object-contain"
            />
          </button>

          <button
            type="button"
            aria-label="Hầm đơn"
            onClick={() => {
              onSelectTool({ kind: 'single_tunnel', direction: 'down', defaultCount: 3 });
            }}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border p-1 transition ${
              activeTool.kind === 'single_tunnel'
                ? 'border-sky-400 bg-sky-500/25 ring-1 ring-sky-400/70'
                : 'border-studio-border bg-studio-elevated'
            }`}
          >
            <img
              src={getObstacleSpriteUrl('tunnel-down')}
              alt="Hầm đơn"
              className="h-8 w-8 object-contain"
            />
          </button>

          <button
            type="button"
            aria-label="Hầm dài có khóa"
            onClick={() => {
              onSelectTool({
                kind: 'long_tunnel',
                color: 'red',
                direction: 'down',
                length: 4,
                tailCount: 2,
              });
            }}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border p-1 transition ${
              activeTool.kind === 'long_tunnel'
                ? 'border-sky-400 bg-sky-500/25 ring-1 ring-sky-400/70'
                : 'border-studio-border bg-studio-elevated'
            }`}
          >
            <img
              src={getLongTunnelSpriteUrl('red', 'full')}
              alt="Hầm dài"
              className="h-9 w-6 object-contain"
            />
          </button>

          <button
            type="button"
            aria-label="Cọ chìa khóa"
            onClick={() => onSelectTool({ kind: 'key', keyColor: 'red' })}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border p-1 transition ${
              activeTool.kind === 'key'
                ? 'border-amber-400 bg-amber-500/25 ring-1 ring-amber-400/70'
                : 'border-studio-border bg-studio-elevated'
            }`}
          >
            {activeTool.kind === 'key' && activeTool.keyColor ? (
              <img
                src={getKeySpriteUrl(activeTool.keyColor)}
                alt="Khóa"
                className="h-7 w-7 object-contain"
              />
            ) : (
              <KeyRound className="h-5 w-5 text-amber-300" />
            )}
          </button>
        </div>
      </div>

      {/* Row 2: 4 Compact Bottom Drawer Switch Tabs */}
      <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
        <button
          type="button"
          onClick={() => toggleTab('assets')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition ${
            openTab === 'assets'
              ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/60'
              : 'text-slate-300 hover:bg-studio-elevated'
          }`}
        >
          <Wrench className="h-4 w-4" />
          <span>Chi tiết</span>
        </button>

        <button
          type="button"
          onClick={() => toggleTab('inspector')}
          className={`relative flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition ${
            openTab === 'inspector'
              ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/60'
              : 'text-slate-300 hover:bg-studio-elevated'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Thuộc tính</span>
          {hasSelection && (
            <span className="absolute right-2.5 top-1.5 h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => toggleTab('validator')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition ${
            openTab === 'validator'
              ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/60'
              : validation.isValid
                ? 'text-emerald-300 hover:bg-studio-elevated'
                : 'text-rose-300 hover:bg-studio-elevated'
          }`}
        >
          {validation.isValid ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          <span className="tabular-nums">
            {validation.isValid ? `${validation.totalCars} xe ✓` : `${errCount} lỗi`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggleTab('boosters')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition ${
            openTab === 'boosters'
              ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/60'
              : 'text-slate-300 hover:bg-studio-elevated'
          }`}
        >
          {level.boosters.unlimitedInPlaytest ? (
            <Sparkles className="h-4 w-4 text-amber-300" />
          ) : (
            <Layers className="h-4 w-4" />
          )}
          <span>Boosters</span>
        </button>
      </div>
    </div>
  );
}
