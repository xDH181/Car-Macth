import type { CarColor, Direction } from '../assets/spriteCatalog';

export type { CarColor, Direction };

export const DOCK_CAPACITY = 7;
export const HOLDING_BAY_CAPACITY = 3;
export const MIN_GRID_SIZE = 5;
export const MAX_GRID_SIZE = 12;

export interface GridPos {
  row: number;
  col: number;
}

export type CellEntity =
  | { kind: 'empty' }
  | { kind: 'wall' }
  | {
      kind: 'car';
      id: string;
      color: CarColor;
      keyColor?: CarColor;
    }
  | {
      kind: 'blind_box';
      id: string;
      /** null means auto-assigned on auto-balance or playtest start */
      hiddenColor: CarColor | null;
      hiddenKeyColor?: CarColor;
    }
  | {
      kind: 'single_tunnel';
      id: string;
      direction: Direction;
      /** Index 0 is the next car to spawn when exit cell becomes empty */
      queue: CarColor[];
    };

export interface LockedLongTunnel {
  id: string;
  color: CarColor;
  direction: Direction;
  /** Front locked shutter cell (closest to mouth/exit direction). */
  mouthPos: GridPos;
  /** Total cells occupied (>= 2). First L-1 become cars, last cell becomes single_tunnel. */
  length: number;
  /** Length === length - 1; index 0 sits at mouthPos, index L-2 sits right before tail. */
  bodyCars: CarColor[];
  /** Cars queued inside the tail Single Tunnel after unlock. Displayed as top count. */
  tailQueue: CarColor[];
}

export interface BoosterConfig {
  undo: number;
  shuffle: number;
  pushOut: number;
  magnet: number;
  unlimitedInPlaytest: boolean;
}

export interface LevelDefinition {
  schemaVersion: 1;
  id: string;
  name: string;
  rows: number;
  cols: number;
  cells: CellEntity[][];
  lockedTunnels: LockedLongTunnel[];
  boosters: BoosterConfig;
  updatedAt: string;
}

export interface DockCar {
  id: string;
  color: CarColor;
  keyColor?: CarColor;
}

export type PlayEvent =
  | {
      type: 'car_moved';
      carId: string;
      color: CarColor;
      from: GridPos;
      path: GridPos[];
      keyColor?: CarColor;
    }
  | {
      type: 'blind_box_revealed';
      pos: GridPos;
      carId: string;
      color: CarColor;
      keyColor?: CarColor;
    }
  | {
      type: 'tunnel_unlocked';
      tunnelId: string;
      color: CarColor;
      mouthPos: GridPos;
      tailPos: GridPos;
      revealedPositions: GridPos[];
    }
  | {
      type: 'tunnel_spawned';
      tunnelId: string;
      from: GridPos;
      to: GridPos;
      carId: string;
      color: CarColor;
    }
  | {
      type: 'match_cleared';
      color: CarColor;
      carIds: [string, string, string];
    }
  | {
      type: 'holding_bay_pushed';
      carIds: string[];
    }
  | {
      type: 'holding_bay_pulled';
      carId: string;
      color: CarColor;
    }
  | {
      type: 'booster_used';
      booster: 'undo' | 'shuffle' | 'pushOut' | 'magnet';
      detail?: string;
    }
  | {
      type: 'magnet_pulled';
      color: CarColor;
      sources: Array<{ from: 'holding_bay' | 'board' | 'blind_box' | 'single_tunnel'; pos?: GridPos; carId: string }>;
    }
  | { type: 'game_won' }
  | { type: 'game_lost'; reason: 'dock_full' | 'deadlock' };

export interface GameSnapshot {
  cells: CellEntity[][];
  lockedTunnels: LockedLongTunnel[];
  dock: DockCar[];
  holdingBay: DockCar[];
  clearedCars: number;
  moveCount: number;
}

export interface GameState {
  levelId: string;
  levelName: string;
  rows: number;
  cols: number;
  cells: CellEntity[][];
  lockedTunnels: LockedLongTunnel[];
  dock: DockCar[];
  holdingBay: DockCar[];
  boostersLeft: {
    undo: number;
    shuffle: number;
    pushOut: number;
    magnet: number;
  };
  unlimitedBoosters: boolean;
  status: 'playing' | 'won' | 'lost';
  lossReason?: 'dock_full' | 'deadlock';
  history: GameSnapshot[];
  moveCount: number;
  totalInitialCars: number;
  clearedCars: number;
  nextRuntimeId: number;
}

export interface ActionResult {
  state: GameState;
  changed: boolean;
  events: PlayEvent[];
  error?: string;
}

export interface ColorCountBreakdown {
  onBoard: number;
  blindBoxes: number;
  singleTunnels: number;
  lockedTunnels: number;
  total: number;
  remainder: number;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code:
    | 'COLOR_NOT_DIVISIBLE_BY_3'
    | 'UNASSIGNED_BLIND_BOX'
    | 'MISSING_KEY_FOR_TUNNEL'
    | 'UNUSED_KEY'
    | 'NO_OPEN_CARS_AT_START'
    | 'TUNNEL_EXIT_BLOCKED'
    | 'EMPTY_LEVEL';
  messageVi: string;
  color?: CarColor;
  positions?: GridPos[];
}

export interface ValidationReport {
  isValid: boolean;
  totalCars: number;
  unassignedBlindBoxes: number;
  openCarsAtStart: number;
  colorCounts: Record<CarColor, ColorCountBreakdown>;
  issues: ValidationIssue[];
}
