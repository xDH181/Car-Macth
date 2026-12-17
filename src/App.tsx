import { useCallback, useEffect, useState } from 'react';
import { AnalyticsDashboard } from './components/dashboard/AnalyticsDashboard';
import { AssetSidebar } from './components/editor/AssetSidebar';
import { CellInspector } from './components/editor/CellInspector';
import { MobileEditorDock } from './components/editor/MobileEditorDock';
import { ValidatorPanel } from './components/editor/ValidatorPanel';
import { TopBar } from './components/layout/TopBar';
import { LevelManagerModal } from './components/modals/LevelManagerModal';
import { PlayerPortal } from './components/player/PlayerPortal';
import { PlaytestBoard } from './components/playtest/PlaytestBoard';
import { PlaytestDock } from './components/playtest/PlaytestDock';
import { PlaytestSidebar } from './components/playtest/PlaytestSidebar';
import { ResultOverlay } from './components/playtest/ResultOverlay';
import { BoardGrid } from './components/stage/BoardGrid';
import { DockAndBoosters } from './components/stage/DockAndBoosters';
import { CAR_COLORS, COLOR_META } from './assets/spriteCatalog';
import type { LevelDefinition } from './engine';
import { buildRouteUrl, useHashRoute } from './hooks/useHashRoute';
import { useIsDesktop } from './hooks/useIsDesktop';
import { usePlaytestController } from './state/usePlaytestController';
import { useStudioStore } from './state/useStudioStore';

function EditorStudio({
  onOpenPlayerPortal,
  onOpenOfficialPortal,
  onOpenDashboard,
}: {
  onOpenPlayerPortal: () => void;
  onOpenOfficialPortal: () => void;
  onOpenDashboard: () => void;
}) {
  const [mode, setMode] = useState<'edit' | 'play'>('edit');
  const isPlaying = mode === 'play';
  const isDesktop = useIsDesktop();

  const studio = useStudioStore(isPlaying);
  const playtest = usePlaytestController(studio.showToast);

  const [levelsModalOpen, setLevelsModalOpen] = useState(false);
  const [highlightPositions, setHighlightPositions] = useState<Set<string>>(new Set());

  const handleEnterPlaytest = useCallback(() => {
    if (studio.validation.totalCars === 0) {
      studio.showToast('Bản đồ chưa có xe nào — hãy đặt xe trước khi chơi thử!', 'error');
      return;
    }
    if (!studio.validation.isValid) {
      studio.showToast(
        'Lưu ý: Màn chơi đang có cảnh báo Validator — bạn vẫn có thể chơi thử để kiểm tra cơ chế.',
        'warn',
      );
    }
    playtest.startPlaytest(studio.level);
    setMode('play');
  }, [playtest, studio]);

  const handleExitPlaytest = useCallback(() => {
    playtest.stopPlaytest();
    setMode('edit');
  }, [playtest]);

  const handleResetPlaytest = useCallback(() => {
    playtest.startPlaytest(studio.level);
  }, [playtest, studio.level]);

  const handleSwitchSampleInPlaytest = useCallback(
    (sample: LevelDefinition) => {
      studio.loadLevel(sample);
      playtest.startPlaytest(sample);
    },
    [playtest, studio],
  );

  const handleCopyPlayLink = useCallback(async () => {
    const playUrl = buildRouteUrl('play');
    try {
      await navigator.clipboard.writeText(playUrl);
      studio.showToast(`Đã copy link người chơi: ${playUrl}`, 'success');
    } catch {
      studio.showToast(`Link người chơi: ${playUrl}`, 'info');
    }
  }, [studio]);

  const handleCopyOfficialLink = useCallback(async () => {
    const officialUrl = buildRouteUrl('official');
    try {
      await navigator.clipboard.writeText(officialUrl);
      studio.showToast(`Đã copy link Official: ${officialUrl}`, 'success');
    } catch {
      studio.showToast(`Link Official: ${officialUrl}`, 'info');
    }
  }, [studio]);

  // Playtest keyboard shortcuts: Esc (Edit), R (Reset), Ctrl+Z (Booster Undo)
  useEffect(() => {
    if (!isPlaying) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        handleExitPlaytest();
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleResetPlaytest();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        playtest.handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleExitPlaytest, handleResetPlaytest, isPlaying, playtest]);

  const isCurrentSaved = studio.savedLevels.some((l) => l.id === studio.level.id);

  return (
    <div className="flex min-h-screen flex-col bg-studio-bg text-slate-50">
      <TopBar
        isDesktop={isDesktop}
        level={studio.level}
        validation={studio.validation}
        savedCount={studio.savedLevels.length}
        isCurrentSaved={isCurrentSaved}
        hasUnsavedChanges={studio.hasUnsavedChanges}
        isPlaying={isPlaying}
        canUndo={studio.canUndo}
        canRedo={studio.canRedo}
        onChangeName={studio.updateLevelName}
        onChangeSize={studio.updateGridSize}
        onUndo={studio.editorUndo}
        onRedo={studio.editorRedo}
        onSave={studio.saveCurrentLevel}
        onSaveAsNew={() => studio.saveAsNewLevel()}
        onDownloadJson={studio.downloadLevelJson}
        onOpenLevelsModal={() => setLevelsModalOpen(true)}
        onStartPlaytest={handleEnterPlaytest}
        onStopPlaytest={handleExitPlaytest}
        onResetPlaytest={handleResetPlaytest}
        onOpenPlayerPortal={onOpenPlayerPortal}
        onOpenOfficialPortal={onOpenOfficialPortal}
        onOpenDashboard={onOpenDashboard}
        onCopyPlayLink={() => void handleCopyPlayLink()}
        onCopyOfficialLink={() => void handleCopyOfficialLink()}
      />

      {/* Main Workspace: 2-column on Desktop, Board-first + Sticky Bottom Dock on Mobile/Portrait */}
      <main
        className={`mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-4 px-2.5 py-2.5 sm:px-6 lg:grid-cols-[1fr_380px] lg:gap-6 lg:py-5 ${
          !isDesktop && !isPlaying ? 'pb-[148px]' : ''
        }`}
      >
        <section className="flex flex-col items-center justify-start gap-2 lg:gap-3">
          {isDesktop && (
            <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-panel/80 px-4 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 font-display text-xs font-bold ${
                    isPlaying
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-sky-500/20 text-sky-300'
                  }`}
                >
                  {isPlaying ? 'PLAYTEST MODE' : 'EDIT MODE'}
                </span>
                <span className="font-semibold text-slate-200">{studio.level.name}</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {isPlaying
                  ? 'Click xe mở mắt · R: Chơi lại · Esc: Sửa màn'
                  : 'Chuột trái: Đặt · Kéo: Vẽ · Chuột phải: Xóa'}
              </span>
            </div>
          )}

          {isPlaying && playtest.gameState ? (
            <div className="flex w-full flex-col items-center">
              <PlaytestBoard
                gameState={playtest.gameState}
                openCarKeys={playtest.openCarKeys}
                lastBurst={playtest.lastBurst}
                shakePos={playtest.shakePos}
                onPickCar={playtest.handlePickCar}
              />
              <PlaytestDock
                gameState={playtest.gameState}
                lastBurst={playtest.lastBurst}
                onPickHoldingCar={playtest.handlePickHoldingCar}
                onUndo={playtest.handleUndo}
                onShuffle={playtest.handleShuffle}
                onPushOut={playtest.handlePushOut}
                onMagnet={playtest.handleMagnet}
              />
            </div>
          ) : (
            <div className="flex w-full flex-col items-center">
              <BoardGrid
                level={studio.level}
                openCarKeys={studio.openCarKeys}
                activeTool={studio.activeTool}
                selectedPos={studio.selectedPos}
                selectedTunnelId={studio.selectedTunnelId}
                highlightPositions={highlightPositions}
                compactBottom={!isDesktop}
                onApplyToolAt={studio.applyToolAt}
                onSelectTunnel={(id) => {
                  studio.setSelectedTunnelId(id);
                  studio.setSelectedPos(null);
                }}
              />
              {isDesktop ? (
                <DockAndBoosters
                  boosters={studio.level.boosters}
                  onUpdateBoosters={studio.updateBoosters}
                />
              ) : (
                /* Compact live 6-color ÷3 tally pill right under the map on mobile */
                <div className="mt-2.5 flex w-full max-w-[540px] flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-studio-border bg-studio-panel/90 px-3 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CAR_COLORS.map((color) => {
                      const b = studio.validation.colorCounts[color];
                      if (b.total === 0) return null;
                      const ok = b.remainder === 0;
                      return (
                        <span
                          key={color}
                          className={`flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold tabular-nums ${
                            ok
                              ? 'border-studio-border bg-studio-bg text-slate-100'
                              : 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-white/70"
                            style={{ backgroundColor: COLOR_META[color].hex }}
                          />
                          <span>{b.total}</span>
                        </span>
                      );
                    })}
                    {studio.validation.totalCars === 0 && (
                      <span className="text-slate-400">Chưa có xe · Chạm ô trên lưới để vẽ</span>
                    )}
                  </div>
                  <span className="font-semibold text-slate-300 tabular-nums">
                    Mở mắt: <strong className="text-sky-300">{studio.validation.openCarsAtStart}</strong>
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        {(isDesktop || isPlaying) && (
          <aside className="flex flex-col gap-4">
            {isPlaying && playtest.gameState ? (
              <PlaytestSidebar
                gameState={playtest.gameState}
                remainingCars={playtest.remainingCars}
                logs={playtest.logs}
                sampleLevels={studio.sampleLevels}
                onReset={handleResetPlaytest}
                onExitPlaytest={handleExitPlaytest}
                onToggleUnlimited={playtest.toggleUnlimitedBoosters}
                onSwitchSample={handleSwitchSampleInPlaytest}
              />
            ) : (
              <>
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
              </>
            )}
          </aside>
        )}
      </main>

      {/* Mobile / Portrait Sticky Quick-Paint Asset Dock + Slide-up Drawers */}
      {!isDesktop && !isPlaying && (
        <MobileEditorDock
          level={studio.level}
          activeTool={studio.activeTool}
          selectedPos={studio.selectedPos}
          selectedTunnelId={studio.selectedTunnelId}
          validation={studio.validation}
          onSelectTool={studio.setActiveTool}
          onClearBoard={studio.clearBoard}
          onUpdateCell={studio.updateSelectedCell}
          onUpdateTunnel={studio.updateLockedTunnel}
          onRemoveTunnel={studio.removeLockedTunnel}
          onClearSelection={() => {
            studio.setSelectedPos(null);
            studio.setSelectedTunnelId(null);
          }}
          onAutoBalance={studio.runAutoBalance}
          onHighlightPositions={setHighlightPositions}
          onUpdateBoosters={studio.updateBoosters}
        />
      )}

      <LevelManagerModal
        open={levelsModalOpen}
        currentLevelId={studio.level.id}
        sampleLevels={studio.sampleLevels}
        savedLevels={studio.savedLevels}
        isLevelPublished={studio.isLevelPublished}
        isLevelOfficial={studio.isLevelOfficial}
        onTogglePublished={studio.toggleLevelPublished}
        onToggleOfficial={studio.toggleLevelOfficial}
        exportJsonText={studio.exportJsonText}
        onImportJson={studio.importJsonText}
        onSelectLevel={studio.loadLevel}
        onCreateNew={() => studio.createNewCustomLevel()}
        onSaveCurrent={studio.saveCurrentLevel}
        onDeleteSaved={studio.removeSaved}
        onClose={() => setLevelsModalOpen(false)}
      />

      {isPlaying && playtest.gameState && (
        <ResultOverlay
          gameState={playtest.gameState}
          onReplay={handleResetPlaytest}
          onUndoRescue={playtest.handleUndo}
          onBackToEdit={handleExitPlaytest}
        />
      )}

      {studio.toast && (
        <div
          role="status"
          className={`fixed left-1/2 z-50 w-[max-content] max-w-[92vw] -translate-x-1/2 rounded-xl border px-4 py-2 text-center text-xs font-semibold shadow-2xl backdrop-blur ${
            !isDesktop && !isPlaying ? 'bottom-[154px]' : 'bottom-5'
          } ${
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

export default function App() {
  const [route, navigate] = useHashRoute();

  if (route === 'play') {
    return <PlayerPortal mode="play" />;
  }
  if (route === 'official') {
    return <PlayerPortal mode="official" />;
  }
  if (route === 'dashboard') {
    return (
      <AnalyticsDashboard
        onBackToEditor={() => navigate('editor')}
        onOpenPlayerPortal={() => navigate('play')}
      />
    );
  }
  return (
    <EditorStudio
      onOpenPlayerPortal={() => navigate('play')}
      onOpenOfficialPortal={() => navigate('official')}
      onOpenDashboard={() => navigate('dashboard')}
    />
  );
}
