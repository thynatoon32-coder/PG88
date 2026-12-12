export type RegularSymbolId =
  | 'gem_purple'
  | 'gem_red'
  | 'gem_yellow'
  | 'gem_blue'
  | 'gem_green'
  | 'amulet'
  | 'potion'
  | 'gold_lion'
  | 'ring';

export type SpecialSymbolId = 'scatter' | 'multiplier';

export type SymbolId = RegularSymbolId | SpecialSymbolId;

export type OrbTier = 'green' | 'blue' | 'purple' | 'red';

export interface CellData {
  uid: string;
  symbolId: SymbolId;
  multiplierValue?: number;
  orbTier?: OrbTier;
  isWinning?: boolean;
  isNew?: boolean;
  isTumbling?: boolean;
}

export type GridMatrix = CellData[][]; // 6 columns x 5 rows

export interface SymbolDefinition {
  id: SymbolId;
  name: string;
  image: string;
  category: 'low' | 'high' | 'special';
  // Payout multipliers relative to total baseBet for 8-9, 10-11, 12-30 matches
  payouts?: {
    tier1: number; // 8-9 symbols
    tier2: number; // 10-11 symbols
    tier3: number; // 12+ symbols
  };
}

export interface WinningCluster {
  symbolId: RegularSymbolId;
  count: number;
  payout: number;
  positions: Array<{ col: number; row: number }>;
}

export interface TumbleStep {
  winningClusters: WinningCluster[];
  stepWin: number;
  removedPositions: Array<{ col: number; row: number }>;
  nextGrid: GridMatrix;
}

export interface TumbleHistoryEntry {
  id: string;
  symbolId: RegularSymbolId;
  count: number;
  payout: number;
}

export type GamePhase =
  | 'IDLE'
  | 'SPINNING'
  | 'EVALUATING'
  | 'HIGHLIGHTING'
  | 'TUMBLING'
  | 'MULTIPLIER_APPLY'
  | 'FREE_SPIN_INTRO'
  | 'FREE_SPIN_SUMMARY';

export type WinTier = 'NONE' | 'NICE' | 'MEGA' | 'SUPERB' | 'SENSATIONAL';

export interface SessionStats {
  totalSpins: number;
  totalWagered: number;
  totalWon: number;
  biggestWin: number;
  freeSpinsTriggered: number;
}

export type EnvironmentTheme = 'sunset_valley' | 'midnight_storm' | 'golden_morning';

