import { useCallback, useMemo, useState } from 'react';
import { COLOR_META } from '../assets/spriteCatalog';
import {
  countRemainingCars,
  createGameState,
  getOpenCarPositions,
  pickCar,
  pickFromHoldingBay,
  useMagnet,
  usePushOut,
  useShuffle,
  useUndo,
  type ActionResult,
  type GameState,
  type GridPos,
  type LevelDefinition,
  type PlayEvent,
} from '../engine';

export interface PlayLogEntry {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warn';
}

export interface EventBurst {
  id: number;
  events: PlayEvent[];
}

function summarizeEvents(events: PlayEvent[]): PlayLogEntry[] {
  const entries: PlayLogEntry[] = [];
  const baseId = Date.now() + Math.floor(Math.random() * 1000);
  let seq = 0;

  for (const ev of events) {
    switch (ev.type) {
      case 'match_cleared':
        entries.push({
          id: baseId + seq++,
          text: `Ghép 3 xe màu ${COLOR_META[ev.color].labelVi} biến mất!`,
          tone: 'success',
        });
        break;
      case 'blind_box_revealed':
        entries.push({
          id: baseId + seq++,
          text: `Vỡ Hộp mù tại (${ev.pos.row + 1},${ev.pos.col + 1}) → lộ xe ${COLOR_META[ev.color].labelVi}`,
          tone: 'info',
        });
        break;
      case 'tunnel_unlocked':
        entries.push({
          id: baseId + seq++,
          text: `Mở khóa Hầm dài màu ${COLOR_META[ev.color].labelVi}!`,
          tone: 'success',
        });
        break;
      case 'tunnel_spawned':
        entries.push({
          id: baseId + seq++,
          text: `Hầm đơn đẻ xe màu ${COLOR_META[ev.color].labelVi} ra (${ev.to.row + 1},${ev.to.col + 1})`,
          tone: 'info',
        });
        break;
      case 'booster_used': {
        const names = {
          undo: 'Quay lại 1 bước (Undo)',
          shuffle: 'Xáo trộn xe trên bản đồ (Shuffle)',
          pushOut: ev.detail ?? 'Đẩy xe ra khay tạm',
          magnet: `Nam châm hút xe màu ${ev.detail ? COLOR_META[ev.detail as keyof typeof COLOR_META]?.labelVi ?? ev.detail : ''}`,
        };
        entries.push({
          id: baseId + seq++,
          text: `Dùng hỗ trợ: ${names[ev.booster]}`,
          tone: 'warn',
        });
        break;
      }
      case 'game_won':
        entries.push({
          id: baseId + seq++,
          text: 'CHIẾN THẮNG! Đã dọn sạch tất cả xe!',
          tone: 'success',
        });
        break;
      case 'game_lost':
        entries.push({
          id: baseId + seq++,
          text:
            ev.reason === 'dock_full'
              ? 'THUA CUỘC: Hàng chờ đã đầy 7/7 ô.'
              : 'THUA CUỘC: Không còn nước đi hợp lệ.',
          tone: 'warn',
        });
        break;
      default:
        break;
    }
  }
  return entries;
}

export function usePlaytestController(
  onNotify: (msg: string, tone: 'info' | 'success' | 'warn' | 'error') => void,
) {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [lastBurst, setLastBurst] = useState<EventBurst | null>(null);
  const [logs, setLogs] = useState<PlayLogEntry[]>([]);
  const [shakePos, setShakePos] = useState<{ pos: GridPos; seq: number } | null>(null);

  const startPlaytest = useCallback((level: LevelDefinition) => {
    const initial = createGameState(level);
    setGameState(initial);
    setLastBurst(null);
    setShakePos(null);
    setLogs([
      {
        id: Date.now(),
        text: `Bắt đầu chơi thử "${level.name}" (${initial.totalInitialCars} xe).`,
        tone: 'info',
      },
    ]);
  }, []);

  const stopPlaytest = useCallback(() => {
    setGameState(null);
    setLastBurst(null);
    setShakePos(null);
  }, []);

  const commitResult = useCallback(
    (res: ActionResult, fallbackPos?: GridPos) => {
      if (!res.changed) {
        if (fallbackPos) {
          setShakePos({ pos: fallbackPos, seq: Date.now() });
        }
        if (res.error) onNotify(res.error, 'warn');
        return;
      }
      setGameState(res.state);
      if (res.events.length > 0) {
        setLastBurst({ id: Date.now() + Math.random(), events: res.events });
        const newLogs = summarizeEvents(res.events);
        if (newLogs.length > 0) {
          setLogs((prev) => [...newLogs, ...prev].slice(0, 12));
        }
      }
    },
    [onNotify],
  );

  const handlePickCar = useCallback(
    (pos: GridPos) => {
      if (!gameState) return;
      commitResult(pickCar(gameState, pos), pos);
    },
    [commitResult, gameState],
  );

  const handlePickHoldingCar = useCallback(
    (carId: string) => {
      if (!gameState) return;
      commitResult(pickFromHoldingBay(gameState, carId));
    },
    [commitResult, gameState],
  );

  const handleUndo = useCallback(() => {
    if (!gameState) return;
    commitResult(useUndo(gameState));
  }, [commitResult, gameState]);

  const handleShuffle = useCallback(() => {
    if (!gameState) return;
    commitResult(useShuffle(gameState));
  }, [commitResult, gameState]);

  const handlePushOut = useCallback(() => {
    if (!gameState) return;
    commitResult(usePushOut(gameState));
  }, [commitResult, gameState]);

  const handleMagnet = useCallback(() => {
    if (!gameState) return;
    commitResult(useMagnet(gameState));
  }, [commitResult, gameState]);

  const toggleUnlimitedBoosters = useCallback(() => {
    setGameState((prev) =>
      prev ? { ...prev, unlimitedBoosters: !prev.unlimitedBoosters } : prev,
    );
  }, []);

  const openCarKeys = useMemo(() => {
    if (!gameState) return new Set<string>();
    return getOpenCarPositions(
      gameState.rows,
      gameState.cols,
      gameState.cells,
      gameState.lockedTunnels,
    );
  }, [gameState]);

  const remainingCars = useMemo(() => {
    if (!gameState) return 0;
    return countRemainingCars(gameState);
  }, [gameState]);

  return {
    gameState,
    isPlaying: gameState !== null,
    openCarKeys,
    remainingCars,
    lastBurst,
    logs,
    shakePos,
    startPlaytest,
    stopPlaytest,
    handlePickCar,
    handlePickHoldingCar,
    handleUndo,
    handleShuffle,
    handlePushOut,
    handleMagnet,
    toggleUnlimitedBoosters,
  };
}
