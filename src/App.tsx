import { useState } from 'react';
import { AssetSidebar } from './components/editor/AssetSidebar';
import { CellInspector } from './components/editor/CellInspector';
import { ValidatorPanel } from './components/editor/ValidatorPanel';
import { TopBar } from './components/layout/TopBar';
import { LevelManagerModal } from './components/modals/LevelManagerModal';
import { BoardGrid } from './components/stage/BoardGrid';
import { DockAndBoosters } from './components/stage/DockAndBoosters';
import { useStudioStore } from './state/useStudioStore';

export default function App() {
  const studio = useStudioStore();
  const [levelsModalOpen, setLevelsModalOpen] = useState(false);
  const [highlightPositions, setHighlightPositions] = useState<Set<string>>(new Set());

  return (
    <div className="flex min-h-screen flex-col bg-studio-bg text-slate-50">
      <TopBar
        level={studio.level}
        validation={studio.validation}
        canUndo={studio.canUndo}
        canRedo={studio.canRedo}
        onChangeName={studio.updateLevelName}
        onChangeSize={studio.updateGridSize}
        onUndo={studio.editorUndo}
        onRedo={studio.editorRedo}
        onSave={studio.saveCurrentLevel}
        onOpenLevelsModal={() => setLevelsModalOpen(true)}
        onStartPlaytest={() =>
          studio.showToast(
            'Chế độ Chơi thử (Playtest + Animation) sẽ được kích hoạt ngay ở Gate 4!',
            'info',
          )
        }
      />

      {/* Main 2-column Whiteboard Studio Workspace */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[1fr_380px]">
        {/* LEFT / CENTER: Playfield Stage (Map M×N + Waiting Dock + 4 Boosters) */}
        <section className="flex flex-col items-center justify-start gap-3">
          {/* Mode Pill + Quick Hint */}
          <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-panel/80 px-4 py-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-sky-500/20 px-2 py-0.5 font-display text-xs font-bold text-sky-300">
                EDIT MODE
              </span>
              <span className="font-semibold text-slate-200">{studio.level.name}</span>
            </div>
            <span className="text-[11px] text-slate-400">
              Chuột trái: Đặt · Kéo: Vẽ liên tục · Chuột phải: Xóa
            </span>
          </div>

          <div className="flex w-full flex-col items-center">
            <BoardGrid
              level={studio.level}
              openCarKeys={studio.openCarKeys}
              activeTool={studio.activeTool}
              selectedPos={studio.selectedPos}
              selectedTunnelId={studio.selectedTunnelId}
              highlightPositions={highlightPositions}
              onApplyToolAt={studio.applyToolAt}
              onSelectTunnel={(id) => {
                studio.setSelectedTunnelId(id);
                studio.setSelectedPos(null);
              }}
            />
            <DockAndBoosters
              boosters={studio.level.boosters}
              onUpdateBoosters={studio.updateBoosters}
            />
          </div>
        </section>

        {/* RIGHT SIDEBAR: Asset Palette + Cell Inspector + Realtime Validator */}
        <aside className="flex flex-col gap-4">
          <AssetSidebar
            activeTool={studio.activeTool}
            onSelectTool={studio.setActiveTool}
            onClearBoard={studio.clearBoard}
          />

          <CellInspector
            level={studio.level}
            selectedPos={studio.selectedPos}
            selectedTunnelId={studio.selectedTunnelId}
            onUpdateCell={studio.updateSelectedCell}
            onUpdateTunnel={studio.updateLockedTunnel}
            onRemoveTunnel={studio.removeLockedTunnel}
            onClearSelection={() => {
              studio.setSelectedPos(null);
              studio.setSelectedTunnelId(null);
            }}
          />

          <ValidatorPanel
            report={studio.validation}
            onAutoBalance={studio.runAutoBalance}
            onHighlightPositions={setHighlightPositions}
          />
        </aside>
      </main>

      {/* Level Manager & JSON Modal */}
      <LevelManagerModal
        open={levelsModalOpen}
        currentLevelId={studio.level.id}
        sampleLevels={studio.sampleLevels}
        savedLevels={studio.savedLevels}
        exportJsonText={studio.exportJsonText}
        onImportJson={studio.importJsonText}
        onSelectLevel={studio.loadLevel}
        onCreateNew={() => studio.createNewCustomLevel()}
        onDeleteSaved={studio.removeSaved}
        onClose={() => setLevelsModalOpen(false)}
      />

      {/* Toast Notification */}
      {studio.toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur ${
            studio.toast.tone === 'success'
              ? 'border-emerald-400/50 bg-emerald-950/90 text-emerald-100'
              : studio.toast.tone === 'error'
                ? 'border-rose-400/50 bg-rose-950/90 text-rose-100'
                : studio.toast.tone === 'warn'
                  ? 'border-amber-400/50 bg-amber-950/90 text-amber-100'
                  : 'border-sky-400/50 bg-slate-900/95 text-sky-100'
          }`}
        >
          {studio.toast.message}
        </div>
      )}
    </div>
  );
}
