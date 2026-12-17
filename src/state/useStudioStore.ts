import { useCallback, useEffect, useMemo, useState } from 'react';
import { CAR_COLORS } from '../assets/spriteCatalog';
import {
  autoBalanceLevel,
  buildLockedTunnelMap,
  canPlaceLongTunnel,
  cloneLevel,
  createBlankLevel,
  deleteSavedLevel,
  getOpenCarPositions,
  getSampleLevels,
  loadLastActiveLevel,
  loadSavedLevels,
  parseLevelJson,
  posKey,
  resizeLevel,
  saveLastActiveLevel,
  saveLevelToStorage,
  serializeLevelJson,
  setCellEntity,
  upsertLongTunnel,
  validateLevel,
  type BoosterConfig,
  type CarColor,
  type CellEntity,
  type Direction,
  type GridPos,
  type LevelDefinition,
  type LockedLongTunnel,
  type LongTunnelBodyItem,
  type TunnelCarItem,
} from '../engine';
import {
  deleteCloudLevel,
  fetchLevelsCatalog,
  isCloudSyncEnabled,
  loadLocalOfficialMap,
  loadLocalVisibilityMap,
  saveLocalOfficialMap,
  saveLocalVisibilityMap,
  syncLevelAndVisibility,
  type LevelOfficialMap,
  type LevelVisibilityMap,
} from '../services/playtestRepository';

export type EditorTool =
  | { kind: 'select' }
  | { kind: 'car'; color: CarColor; keyColor?: CarColor }
  | { kind: 'key'; keyColor: CarColor | null }
  | { kind: 'wall' }
  | { kind: 'blind_box'; hiddenColor: CarColor | null }
  | { kind: 'single_tunnel'; direction: Direction; defaultCount: number }
  | {
      kind: 'long_tunnel';
      color: CarColor;
      direction: Direction;
      length: number;
      tailCount: number;
    }
  | { kind: 'erase' };

export interface StudioToast {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warn' | 'error';
}

const MAX_UNDO_HISTORY = 40;

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeDefaultTunnelQueue(count: number, startColor: CarColor): TunnelCarItem[] {
  const startIdx = CAR_COLORS.indexOf(startColor);
  return Array.from({ length: count }, (_, i) => ({
    color: CAR_COLORS[(startIdx + i) % CAR_COLORS.length],
  }));
}

function makeDefaultLongBody(count: number, startColor: CarColor): LongTunnelBodyItem[] {
  const startIdx = CAR_COLORS.indexOf(startColor);
  return Array.from({ length: count }, (_, i) => ({
    kind: 'car',
    color: CAR_COLORS[(startIdx + i) % CAR_COLORS.length],
  }));
}

export function useStudioStore(isPlaying = false) {
  const sampleLevels = useMemo(() => getSampleLevels(), []);
  const [savedLevels, setSavedLevels] = useState<LevelDefinition[]>(() => loadSavedLevels());
  const [visibilityMap, setVisibilityMap] = useState<LevelVisibilityMap>(() =>
    loadLocalVisibilityMap(),
  );
  const [officialMap, setOfficialMap] = useState<LevelOfficialMap>(() => loadLocalOfficialMap());
  const cloudEnabled = isCloudSyncEnabled();
  const [level, setLevel] = useState<LevelDefinition>(() => {
    const restored = loadLastActiveLevel();
    return restored ? cloneLevel(restored) : cloneLevel(sampleLevels[0]);
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [undoStack, setUndoStack] = useState<LevelDefinition[]>([]);
  const [redoStack, setRedoStack] = useState<LevelDefinition[]>([]);

  // Automatically persist active draft so refreshing the browser never loses work
  useEffect(() => {
    saveLastActiveLevel(level);
  }, [level]);

  // Hydrate Editor's saved levels & visibility map from Supabase Cloud so all devices stay in sync
  useEffect(() => {
    if (!cloudEnabled) return;
    let cancelled = false;
    void fetchLevelsCatalog(false).then((res) => {
      if (cancelled || res.source !== 'cloud') return;
      const cloudCustomLevels = res.entries
        .filter((e) => !e.isSample)
        .map((e) => e.level);
      const nextVis: LevelVisibilityMap = {};
      const nextOff: LevelOfficialMap = {};
      for (const e of res.entries) {
        nextVis[e.level.id] = e.isPublished;
        nextOff[e.level.id] = e.isOfficial;
      }
      setSavedLevels(cloudCustomLevels);
      setVisibilityMap(nextVis);
      setOfficialMap(nextOff);
      saveLocalVisibilityMap(nextVis);
      saveLocalOfficialMap(nextOff);
    });
    return () => {
      cancelled = true;
    };
  }, [cloudEnabled]);

  const [activeTool, setActiveTool] = useState<EditorTool>({ kind: 'car', color: 'red' });
  const [selectedPos, setSelectedPos] = useState<GridPos | null>(null);
  const [selectedTunnelId, setSelectedTunnelId] = useState<string | null>(null);
  const [toast, setToast] = useState<StudioToast | null>(null);

  const showToast = useCallback(
    (message: string, tone: StudioToast['tone'] = 'info') => {
      setToast({ id: Date.now(), message, tone });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const commitLevelChange = useCallback((updater: (prev: LevelDefinition) => LevelDefinition) => {
    setLevel((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setUndoStack((stack) => [...stack.slice(-(MAX_UNDO_HISTORY - 1)), cloneLevel(prev)]);
      setRedoStack([]);
      setHasUnsavedChanges(true);
      return next;
    });
  }, []);

  const validation = useMemo(() => validateLevel(level), [level]);
  const openCarKeys = useMemo(
    () => getOpenCarPositions(level.rows, level.cols, level.cells, level.lockedTunnels),
    [level],
  );
  const lockedTunnelMap = useMemo(
    () => buildLockedTunnelMap(level.lockedTunnels),
    [level.lockedTunnels],
  );

  const editorUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setLevel((curr) => {
        setRedoStack((r) => [...r, cloneLevel(curr)]);
        return previous;
      });
      return stack.slice(0, -1);
    });
  }, []);

  const editorRedo = useCallback(() => {
    setRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const restored = stack[stack.length - 1];
      setLevel((curr) => {
        setUndoStack((u) => [...u, cloneLevel(curr)]);
        return restored;
      });
      return stack.slice(0, -1);
    });
  }, []);

  const applyToolAt = useCallback(
    (pos: GridPos, overrideTool?: EditorTool) => {
      const tool = overrideTool ?? activeTool;
      const hitTunnel = lockedTunnelMap.get(posKey(pos));

      if (tool.kind === 'select') {
        if (hitTunnel) {
          setSelectedTunnelId(hitTunnel.tunnel.id);
          setSelectedPos(null);
        } else {
          setSelectedPos(pos);
          setSelectedTunnelId(null);
        }
        return;
      }

      if (tool.kind === 'erase') {
        commitLevelChange((prev) => setCellEntity(prev, pos, { kind: 'empty' }));
        if (hitTunnel && selectedTunnelId === hitTunnel.tunnel.id) {
          setSelectedTunnelId(null);
        }
        return;
      }

      if (tool.kind === 'wall') {
        commitLevelChange((prev) => setCellEntity(prev, pos, { kind: 'wall' }));
        return;
      }

      if (tool.kind === 'car') {
        const entity: CellEntity = {
          kind: 'car',
          id: makeId('car'),
          color: tool.color,
          keyColor: tool.keyColor,
        };
        commitLevelChange((prev) => setCellEntity(prev, pos, entity));
        setSelectedPos(pos);
        setSelectedTunnelId(null);
        return;
      }

      if (tool.kind === 'key') {
        const currentCell = level.cells[pos.row]?.[pos.col];
        if (!currentCell || (currentCell.kind !== 'car' && currentCell.kind !== 'blind_box')) {
          showToast('Hãy bấm vào một chiếc Xe (hoặc Hộp mù) để gắn/gỡ Chìa khóa.', 'warn');
          return;
        }
        commitLevelChange((prev) => {
          const next = cloneLevel(prev);
          const target = next.cells[pos.row][pos.col];
          if (target.kind === 'car') {
            target.keyColor = tool.keyColor ?? undefined;
          } else if (target.kind === 'blind_box') {
            target.hiddenKeyColor = tool.keyColor ?? undefined;
          }
          next.updatedAt = new Date().toISOString();
          return next;
        });
        setSelectedPos(pos);
        setSelectedTunnelId(null);
        return;
      }

      if (tool.kind === 'blind_box') {
        const entity: CellEntity = {
          kind: 'blind_box',
          id: makeId('bb'),
          hiddenColor: tool.hiddenColor,
        };
        commitLevelChange((prev) => setCellEntity(prev, pos, entity));
        setSelectedPos(pos);
        setSelectedTunnelId(null);
        return;
      }

      if (tool.kind === 'single_tunnel') {
        const entity: CellEntity = {
          kind: 'single_tunnel',
          id: makeId('tun'),
          direction: tool.direction,
          queue: makeDefaultTunnelQueue(tool.defaultCount, 'blue'),
        };
        commitLevelChange((prev) => setCellEntity(prev, pos, entity));
        setSelectedPos(pos);
        setSelectedTunnelId(null);
        return;
      }

      if (tool.kind === 'long_tunnel') {
        const candidate: LockedLongTunnel = {
          id: makeId('lt'),
          color: tool.color,
          direction: tool.direction,
          mouthPos: pos,
          length: tool.length,
          bodyCars: makeDefaultLongBody(tool.length - 1, tool.color),
          tailQueue: makeDefaultTunnelQueue(tool.tailCount, tool.color),
        };
        if (!canPlaceLongTunnel(level, candidate)) {
          showToast(
            'Không thể đặt Hầm dài tại vị trí này (vượt biên lưới hoặc chồng lấn hầm dài khác).',
            'error',
          );
          return;
        }
        commitLevelChange((prev) => upsertLongTunnel(prev, candidate) ?? prev);
        setSelectedTunnelId(candidate.id);
        setSelectedPos(null);
      }
    },
    [activeTool, commitLevelChange, level, lockedTunnelMap, selectedTunnelId, showToast],
  );

  const updateSelectedCell = useCallback(
    (pos: GridPos, updater: (cell: CellEntity) => CellEntity) => {
      commitLevelChange((prev) => {
        const cell = prev.cells[pos.row]?.[pos.col];
        if (!cell) return prev;
        const next = cloneLevel(prev);
        next.cells[pos.row][pos.col] = updater(cell);
        next.updatedAt = new Date().toISOString();
        return next;
      });
    },
    [commitLevelChange],
  );

  const updateLockedTunnel = useCallback(
    (tunnelId: string, updater: (t: LockedLongTunnel) => LockedLongTunnel) => {
      const existing = level.lockedTunnels.find((t) => t.id === tunnelId);
      if (!existing) return;
      const updated = updater({
        ...existing,
        mouthPos: { ...existing.mouthPos },
        bodyCars: existing.bodyCars.map((b) => ({ ...b })),
        tailQueue: existing.tailQueue.map((q) => ({ ...q })),
      });
      if (!canPlaceLongTunnel(level, updated, tunnelId)) {
        showToast('Chiều dài hoặc hướng mới làm Hầm dài vượt biên hoặc chồng lấn.', 'error');
        return;
      }
      commitLevelChange((prev) => upsertLongTunnel(prev, updated) ?? prev);
    },
    [commitLevelChange, level, showToast],
  );

  const removeLockedTunnel = useCallback(
    (tunnelId: string) => {
      commitLevelChange((prev) => {
        const next = cloneLevel(prev);
        next.lockedTunnels = next.lockedTunnels.filter((t) => t.id !== tunnelId);
        next.updatedAt = new Date().toISOString();
        return next;
      });
      setSelectedTunnelId(null);
    },
    [commitLevelChange],
  );

  const updateLevelName = useCallback((name: string) => {
    setLevel((prev) => ({ ...prev, name, updatedAt: new Date().toISOString() }));
    setHasUnsavedChanges(true);
  }, []);

  const updateGridSize = useCallback(
    (rows: number, cols: number) => {
      commitLevelChange((prev) => resizeLevel(prev, rows, cols));
      setSelectedPos(null);
      setSelectedTunnelId(null);
    },
    [commitLevelChange],
  );

  const updateBoosters = useCallback(
    (patch: Partial<BoosterConfig>) => {
      commitLevelChange((prev) => ({
        ...prev,
        boosters: { ...prev.boosters, ...patch },
        updatedAt: new Date().toISOString(),
      }));
    },
    [commitLevelChange],
  );

  const runAutoBalance = useCallback(() => {
    commitLevelChange((prev) =>
      autoBalanceLevel(prev, { rng: Math.random, adjustAssignedHidden: true }),
    );
    showToast('Đã tự động cân bằng màu xe ẩn về bội số của 3!', 'success');
  }, [commitLevelChange, showToast]);

  const clearBoard = useCallback(() => {
    commitLevelChange((prev) => {
      const blank = createBlankLevel(prev.id, prev.name, prev.rows, prev.cols);
      blank.boosters = { ...prev.boosters };
      return blank;
    });
    setSelectedPos(null);
    setSelectedTunnelId(null);
    showToast('Đã xóa trống bản đồ hiện tại.', 'info');
  }, [commitLevelChange, showToast]);

  const loadLevel = useCallback(
    (target: LevelDefinition, message?: string) => {
      setLevel(cloneLevel(target));
      setUndoStack([]);
      setRedoStack([]);
      setSelectedPos(null);
      setSelectedTunnelId(null);
      setHasUnsavedChanges(false);
      if (message) showToast(message, 'info');
    },
    [showToast],
  );

  const createNewCustomLevel = useCallback(
    (rows = 7, cols = 7) => {
      const fresh = createBlankLevel(
        makeId('custom'),
        `Màn tùy chỉnh ${savedLevels.length + 1}`,
        rows,
        cols,
      );
      loadLevel(fresh, 'Đã tạo bản đồ trống mới.');
      setHasUnsavedChanges(true);
    },
    [loadLevel, savedLevels.length],
  );

  const isLevelPublished = useCallback(
    (levelId: string) => visibilityMap[levelId] !== false,
    [visibilityMap],
  );

  const isLevelOfficial = useCallback(
    (levelId: string) => Boolean(officialMap[levelId]),
    [officialMap],
  );

  const toggleLevelPublished = useCallback(
    (target: LevelDefinition) => {
      const nextPub = visibilityMap[target.id] === false;
      const isOff = Boolean(officialMap[target.id]);
      setVisibilityMap((prev) => ({ ...prev, [target.id]: nextPub }));
      void syncLevelAndVisibility(target, nextPub, isOff).then((res) => {
        if (res.error) {
          showToast(`Đã cập nhật local (lỗi sync Cloud: ${res.error})`, 'warn');
        }
      });
      showToast(
        nextPub
          ? `Đã HIỆN "${target.name}" trên trang Người chơi (/#/play)`
          : `Đã ẨN "${target.name}" khỏi trang Người chơi`,
        'info',
      );
    },
    [officialMap, showToast, visibilityMap],
  );

  const toggleLevelOfficial = useCallback(
    (target: LevelDefinition) => {
      const nextOff = !Boolean(officialMap[target.id]);
      const isPub = visibilityMap[target.id] !== false;
      setOfficialMap((prev) => ({ ...prev, [target.id]: nextOff }));
      void syncLevelAndVisibility(target, isPub, nextOff).then((res) => {
        if (res.error) {
          showToast(`Đã cập nhật local (lỗi sync Cloud: ${res.error})`, 'warn');
        }
      });
      showToast(
        nextOff
          ? `Đã gắn nhãn OFFICIAL cho "${target.name}" (hiện tại /#/official)`
          : `Đã gỡ nhãn Official khỏi "${target.name}"`,
        'info',
      );
    },
    [officialMap, showToast, visibilityMap],
  );

  const saveCurrentLevel = useCallback(() => {
    const toSave = cloneLevel(level);
    toSave.name = toSave.name.trim() || `Màn tùy chỉnh ${savedLevels.length + 1}`;
    // If editing a built-in sample, save as a new custom copy so the sample stays pristine
    if (toSave.id.startsWith('sample-')) {
      toSave.id = makeId('custom');
      if (!toSave.name.includes('(Bản sửa)')) {
        toSave.name = `${toSave.name} (Bản sửa)`;
      }
    }
    saveLevelToStorage(toSave);
    const pub = visibilityMap[toSave.id] !== false;
    const off = Boolean(officialMap[toSave.id]);
    setLevel(toSave);
    setSavedLevels((prev) => [toSave, ...prev.filter((l) => l.id !== toSave.id)]);
    setHasUnsavedChanges(false);
    void syncLevelAndVisibility(toSave, pub, off).then((res) => {
      if (res.syncedToCloud) {
        showToast(`Đã lưu & đồng bộ "${toSave.name}" lên Supabase Cloud!`, 'success');
      } else if (res.error) {
        showToast(`Đã lưu trên máy (chưa đồng bộ Cloud: ${res.error})`, 'warn');
      }
    });
    showToast(`Đã lưu "${toSave.name}"!`, 'success');
  }, [level, officialMap, savedLevels.length, showToast, visibilityMap]);

  const saveAsNewLevel = useCallback(
    (customName?: string) => {
      const toSave = cloneLevel(level);
      toSave.id = makeId('custom');
      const fallback = `${toSave.name.trim() || 'Màn mới'} (Bản ${savedLevels.length + 1})`;
      toSave.name = customName?.trim() || fallback;
      saveLevelToStorage(toSave);
      setLevel(toSave);
      setSavedLevels((prev) => [toSave, ...prev.filter((l) => l.id !== toSave.id)]);
      setHasUnsavedChanges(false);
      void syncLevelAndVisibility(toSave, true);
      showToast(`Đã lưu thành bản mới "${toSave.name}"!`, 'success');
    },
    [level, savedLevels.length, showToast],
  );

  const downloadLevelJson = useCallback(() => {
    const json = serializeLevelJson(level);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const slug = (level.name || level.id)
      .toLowerCase()
      .replace(/[^a-z0-9\u00C0-\u1EF9]+/gi, '-')
      .replace(/^-+|-+$/g, '');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || level.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Đã tải xuống file "${slug || level.id}.json"`, 'success');
  }, [level, showToast]);

  const removeSaved = useCallback(
    (levelId: string) => {
      deleteSavedLevel(levelId);
      setSavedLevels((prev) => prev.filter((l) => l.id !== levelId));
      setVisibilityMap((prev) => {
        const next = { ...prev };
        delete next[levelId];
        return next;
      });
      setOfficialMap((prev) => {
        const next = { ...prev };
        delete next[levelId];
        return next;
      });
      void deleteCloudLevel(levelId).then((res) => {
        if (res.deletedFromCloud) {
          showToast('Đã xóa màn chơi trên máy & Supabase Cloud.', 'info');
        } else if (res.error) {
          showToast(`Đã xóa trên máy nhưng lỗi xóa Cloud: ${res.error}`, 'warn');
        } else {
          showToast('Đã xóa màn chơi đã lưu.', 'info');
        }
      });
    },
    [showToast],
  );

  const exportJsonText = useCallback(() => serializeLevelJson(level), [level]);

  const importJsonText = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      const parsed = parseLevelJson(raw);
      if (!parsed.ok) {
        showToast(parsed.error, 'error');
        return { ok: false, error: parsed.error };
      }
      loadLevel(parsed.level, `Đã nhập màn "${parsed.level.name}" thành công!`);
      return { ok: true };
    },
    [loadLevel, showToast],
  );

  // Keyboard shortcuts for Edit Mode (Ctrl+S, Ctrl+Z, Ctrl+Y) — disabled while Playtesting
  useEffect(() => {
    if (isPlaying) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveCurrentLevel();
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        editorUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        editorRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editorRedo, editorUndo, isPlaying, saveCurrentLevel]);

  return {
    level,
    sampleLevels,
    savedLevels,
    cloudEnabled,
    isLevelPublished,
    isLevelOfficial,
    toggleLevelPublished,
    toggleLevelOfficial,
    hasUnsavedChanges,
    validation,
    openCarKeys,
    lockedTunnelMap,
    activeTool,
    setActiveTool,
    selectedPos,
    setSelectedPos,
    selectedTunnelId,
    setSelectedTunnelId,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    editorUndo,
    editorRedo,
    applyToolAt,
    updateSelectedCell,
    updateLockedTunnel,
    removeLockedTunnel,
    updateLevelName,
    updateGridSize,
    updateBoosters,
    runAutoBalance,
    clearBoard,
    loadLevel,
    createNewCustomLevel,
    saveCurrentLevel,
    saveAsNewLevel,
    downloadLevelJson,
    removeSaved,
    exportJsonText,
    importJsonText,
    toast,
    showToast,
  };
}

export type StudioStore = ReturnType<typeof useStudioStore>;
