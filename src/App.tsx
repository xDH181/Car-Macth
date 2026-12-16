import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BarChart3 } from 'lucide-react';
import { AssetSidebar } from './components/editor/AssetSidebar';
import { CellInspector } from './components/editor/CellInspector';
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
import type { LevelDefinition } from './engine';
import { buildRouteUrl, useHashRoute } from './hooks/useHashRoute';
import { fetchPlayAttempts, isCloudSyncEnabled } from './services/playtestRepository';
import { usePlaytestController } from './state/usePlaytestController';
import { useStudioStore } from './state/useStudioStore';

function DashboardPlaceholder({ onBackToEditor }: { onBackToEditor: () => void }) {
  const [count, setCount] = useState<number | null>(null);
  const cloud = isCloudSyncEnabled();

  useEffect(() => {
    void fetchPlayAttempts().then((res) => setCount(res.attempts.length));
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-studio-bg p-6 text-slate-100">
      <div className="w-full max-w-lg space-y-5 rounded-3xl border border-studio-border bg-studio-panel p-7 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40">
          <BarChart3 className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">
          Analytics Dashboard (/#/dashboard)
        </h1>
        <p className="text-sm leading-relaxed text-slate-300">
          Dữ liệu chơi thử đang được ghi nhận tự động ({cloud ? 'Supabase Cloud' : 'Local Demo Mode'}).
          Hiện đã ghi nhận <strong className="text-sky-300 tabular-nums">{count ?? '...'}</strong> lượt chơi thử.
          Toàn bộ biểu đồ phân tích độ khó, bảng theo người chơi, bộ lọc &amp; Export CSV sẽ được mở khóa ở <strong>Gate 7</strong>!
        </p>
        <button
          type="button"
          onClick={onBackToEditor}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-sky-500 px-5 font-display text-sm font-bold text-slate-950 hover:bg-sky-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại Level Designer</span>
        </button>
      </div>
    </div>
  );
}

function EditorStudio({
  onOpenPlayerPortal,
  onOpenDashboard,
}: {
  onOpenPlayerPortal: () => void;
  onOpenDashboard: () => void;
}) {
  const [mode, setMode] = useState<'edit' | 'play'>('edit');
  const isPlaying = mode === 'play';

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
        onOpenDashboard={onOpenDashboard}
        onCopyPlayLink={() => void handleCopyPlayLink()}
      />

      {/* Main 2-column Whiteboard Studio Workspace */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[1fr_380px]">
        <section className="flex flex-col items-center justify-start gap-3">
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
          )}
        </section>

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
      </main>

      <LevelManagerModal
        open={levelsModalOpen}
        currentLevelId={studio.level.id}
        sampleLevels={studio.sampleLevels}
        savedLevels={studio.savedLevels}
        isLevelPublished={studio.isLevelPublished}
        onTogglePublished={studio.toggleLevelPublished}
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

export default function App() {
  const [route, navigate] = useHashRoute();

  if (route === 'play') {
    return <PlayerPortal />;
  }
  if (route === 'dashboard') {
    return <DashboardPlaceholder onBackToEditor={() => navigate('editor')} />;
  }
  return (
    <EditorStudio
      onOpenPlayerPortal={() => navigate('play')}
      onOpenDashboard={() => navigate('dashboard')}
    />
  );
}
