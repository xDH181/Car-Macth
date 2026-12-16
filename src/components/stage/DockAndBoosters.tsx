import { Magnet, RotateCcw, Shuffle, Layers } from 'lucide-react';
import { DOCK_CAPACITY, HOLDING_BAY_CAPACITY, type BoosterConfig } from '../../engine';

interface DockAndBoostersProps {
  boosters: BoosterConfig;
  onUpdateBoosters: (patch: Partial<BoosterConfig>) => void;
}

const BOOSTER_ITEMS: Array<{
  key: 'undo' | 'shuffle' | 'pushOut' | 'magnet';
  label: string;
  desc: string;
  Icon: typeof RotateCcw;
}> = [
  {
    key: 'undo',
    label: 'Quay lại',
    desc: 'Lùi lại 1 bước',
    Icon: RotateCcw,
  },
  {
    key: 'shuffle',
    label: 'Xáo trộn',
    desc: 'Xáo trộn vị trí các xe trên map',
    Icon: Shuffle,
  },
  {
    key: 'pushOut',
    label: 'Đẩy 3 xe',
    desc: 'Đẩy tối đa 3 xe từ hàng chờ ra khay tạm',
    Icon: Layers,
  },
  {
    key: 'magnet',
    label: 'Nam châm',
    desc: 'Hút xe cùng màu với xe ngoài cùng hàng chờ bất kể bị chặn',
    Icon: Magnet,
  },
];

export function DockAndBoosters({ boosters, onUpdateBoosters }: DockAndBoostersProps) {
  return (
    <div className="flex w-full max-w-[540px] flex-col items-center gap-4 rounded-b-3xl bg-[#4a4e6e] px-4 pb-5 pt-1 shadow-[0_14px_34px_rgba(0,0,0,0.4)]">
      {/* 7-Slot Waiting Dock (exact Example Map styling) */}
      <div className="w-full max-w-[440px]">
        <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-200/80">
          <span>Hàng chờ xe (7 ô · ghép 3 cùng màu)</span>
          <span className="tabular-nums text-slate-300">0 / {DOCK_CAPACITY}</span>
        </div>
        <div className="grid h-14 grid-cols-7 rounded-xl border-[3px] border-[#f1e4d1] bg-[#2c3250] px-1 py-1.5 shadow-inner">
          {Array.from({ length: DOCK_CAPACITY }).map((_, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-center ${
                idx < DOCK_CAPACITY - 1 ? 'border-r-2 border-[#f1e4d1]/65' : ''
              }`}
            >
              <span className="text-[10px] font-semibold text-slate-500/50 tabular-nums">
                {idx + 1}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 7-Slot Temporary Holding Bay preview (mirrors 7-slot dock; Push Out moves up to 3 cars per use) */}
      <div className="w-full max-w-[440px]">
        <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-300/80">
          <span>Khay tạm (7 ô · mỗi lượt Đẩy bốc tối đa 3 xe)</span>
          <span className="tabular-nums text-slate-400">0 / {HOLDING_BAY_CAPACITY}</span>
        </div>
        <div className="grid h-11 grid-cols-7 gap-1 rounded-xl border border-dashed border-[#f1e4d1]/45 bg-[#2c3250]/65 px-1.5 py-1.5">
          {Array.from({ length: HOLDING_BAY_CAPACITY }).map((_, idx) => (
            <div
              key={idx}
              className="flex h-full w-full items-center justify-center rounded-md border border-white/10 bg-white/5 text-[10px] text-slate-400 tabular-nums"
            >
              {idx + 1}
            </div>
          ))}
        </div>
      </div>

      {/* 4 Glossy Blue Booster Buttons + Editable Count in Edit Mode */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="flex flex-wrap items-center justify-center gap-3.5">
          {BOOSTER_ITEMS.map(({ key, label, desc, Icon }) => {
            const count = boosters[key];
            return (
              <div key={key} className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  title={`${label}: ${desc} (Click để tăng lượt, Shift+Click để giảm)`}
                  onClick={(e) => {
                    const delta = e.shiftKey ? -1 : 1;
                    const nextVal = Math.max(0, Math.min(9, count + delta));
                    onUpdateBoosters({ [key]: nextVal });
                  }}
                  className="group relative flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-sky-200/80 bg-gradient-to-b from-[#38a3ff] to-[#1b6ce5] text-white shadow-[0_5px_0_#13489e,0_8px_16px_rgba(0,0,0,0.35)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  <Icon className="h-6 w-6 drop-shadow" />
                  <span className="absolute -bottom-1.5 -right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-[#e11d6c] px-1 font-display text-xs font-bold text-white tabular-nums shadow">
                    {boosters.unlimitedInPlaytest ? '∞' : count}
                  </span>
                </button>
                <span className="text-[11px] font-semibold text-slate-200">{label}</span>
              </div>
            );
          })}
        </div>

        {/* Toggle Unlimited Boosters in Playtest */}
        <label className="mt-0.5 flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-[#2c3250]/80 px-3 py-1 text-xs text-slate-200 hover:border-sky-400/50">
          <input
            type="checkbox"
            checked={boosters.unlimitedInPlaytest}
            onChange={(e) => onUpdateBoosters({ unlimitedInPlaytest: e.target.checked })}
            className="h-3.5 w-3.5 accent-sky-400"
          />
          <span>Vô hạn Boosters khi Chơi thử (Click nút hỗ trợ để chỉnh số lượt)</span>
        </label>
      </div>
    </div>
  );
}
