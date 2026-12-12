import {
  MULTIPLIER_VALUES,
  REGULAR_SYMBOLS,
  SYMBOL_DEFINITIONS,
  SYMBOL_WEIGHTS,
} from '../data/symbols';
import {
  CellData,
  GridMatrix,
  OrbTier,
  RegularSymbolId,
  TumbleStep,
  WinTier,
  WinningCluster,
} from '../types/game';

let uidCounter = 0;
function nextUid(): string {
  uidCounter += 1;
  return `cell-${uidCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

function pickWeightedRegular(): RegularSymbolId {
  const totalWeight = REGULAR_SYMBOLS.reduce((sum, id) => sum + SYMBOL_WEIGHTS[id], 0);
  let r = Math.random() * totalWeight;
  for (const id of REGULAR_SYMBOLS) {
    r -= SYMBOL_WEIGHTS[id];
    if (r <= 0) return id;
  }
  return REGULAR_SYMBOLS[0];
}

function pickWeightedMultiplier(): { value: number; tier: OrbTier } {
  const totalWeight = MULTIPLIER_VALUES.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of MULTIPLIER_VALUES) {
    r -= item.weight;
    if (r <= 0) return { value: item.value, tier: item.tier };
  }
  return { value: 2, tier: 'green' };
}

export interface SpinGenerationOptions {
  isFreeSpin: boolean;
  doubleChance: boolean;
  forceFreeSpinTrigger?: boolean;
  winrateMode?: 'normal' | 'gacor' | 'rungkad';
  winratePct?: number;
}

function createRandomCell(
  options: SpinGenerationOptions,
  allowScatter: boolean,
  isNew = false,
  isTumbling = false
): CellData {
  const mode = options.winrateMode ?? 'normal';
  const pct = options.winratePct ?? 96;
  const rtpFactor = mode === 'gacor' || pct >= 97 ? 1.35 : mode === 'rungkad' || pct <= 50 ? 0.45 : 1;

  const scatterChance = (options.doubleChance ? 0.046 : 0.028) * rtpFactor;
  const orbChance = (options.isFreeSpin ? 0.068 : 0.032) * rtpFactor;

  const roll = Math.random();
  if (allowScatter && roll < scatterChance) {
    return {
      uid: nextUid(),
      symbolId: 'scatter',
      isNew,
      isTumbling,
    };
  }
  if (roll < scatterChance + orbChance) {
    const mult = pickWeightedMultiplier();
    return {
      uid: nextUid(),
      symbolId: 'multiplier',
      multiplierValue: mult.value,
      orbTier: mult.tier,
      isNew,
      isTumbling,
    };
  }

  return {
    uid: nextUid(),
    symbolId: pickWeightedRegular(),
    isNew,
    isTumbling,
  };
}

export function generateInitialGrid(options: SpinGenerationOptions): GridMatrix {
  const grid: GridMatrix = [];
  let scatterCount = 0;

  for (let col = 0; col < 6; col++) {
    const column: CellData[] = [];
    for (let row = 0; row < 5; row++) {
      // Max 1 scatter per column in natural generation for clean layout
      const colHasScatter = column.some((c) => c.symbolId === 'scatter');
      const cell = createRandomCell(options, !colHasScatter && scatterCount < 6, true, false);
      if (cell.symbolId === 'scatter') scatterCount++;
      column.push(cell);
    }
    grid.push(column);
  }

  // If Buy Free Spin was triggered, guarantee 4 Scatters on the board
  if (options.forceFreeSpinTrigger && scatterCount < 4) {
    const candidateCols = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);
    for (const col of candidateCols) {
      if (scatterCount >= 4) break;
      if (!grid[col].some((c) => c.symbolId === 'scatter')) {
        const row = Math.floor(Math.random() * 5);
        grid[col][row] = {
          uid: nextUid(),
          symbolId: 'scatter',
          isNew: true,
        };
        scatterCount++;
      }
    }
  }

  return grid;
}

export function countScatters(grid: GridMatrix): number {
  let total = 0;
  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 5; row++) {
      if (grid[col][row].symbolId === 'scatter') total++;
    }
  }
  return total;
}

export function getScatterPositions(grid: GridMatrix): Array<{ col: number; row: number }> {
  const positions: Array<{ col: number; row: number }> = [];
  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 5; row++) {
      if (grid[col][row].symbolId === 'scatter') {
        positions.push({ col, row });
      }
    }
  }
  return positions;
}

export function getMultiplierOrbs(grid: GridMatrix): Array<{ col: number; row: number; value: number }> {
  const orbs: Array<{ col: number; row: number; value: number }> = [];
  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 5; row++) {
      const cell = grid[col][row];
      if (cell.symbolId === 'multiplier' && cell.multiplierValue) {
        orbs.push({ col, row, value: cell.multiplierValue });
      }
    }
  }
  return orbs;
}

export function getScatterPayout(scatterCount: number, baseBet: number): number {
  if (scatterCount >= 6) return baseBet * 100;
  if (scatterCount === 5) return baseBet * 5;
  if (scatterCount === 4) return baseBet * 3;
  return 0;
}

export function evaluateGridStep(
  grid: GridMatrix,
  baseBet: number,
  options: SpinGenerationOptions
): TumbleStep | null {
  const counts: Record<RegularSymbolId, Array<{ col: number; row: number }>> = {
    gem_purple: [],
    gem_red: [],
    gem_yellow: [],
    gem_blue: [],
    gem_green: [],
    amulet: [],
    potion: [],
    gold_lion: [],
    ring: [],
  };

  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 5; row++) {
      const cell = grid[col][row];
      if (cell.symbolId !== 'scatter' && cell.symbolId !== 'multiplier') {
        counts[cell.symbolId].push({ col, row });
      }
    }
  }

  const winningClusters: WinningCluster[] = [];
  const removedPositions: Array<{ col: number; row: number }> = [];
  let stepWin = 0;

  for (const symId of REGULAR_SYMBOLS) {
    const positions = counts[symId];
    if (positions.length >= 8) {
      const def = SYMBOL_DEFINITIONS[symId];
      const payouts = def.payouts!;
      let mult = payouts.tier1;
      if (positions.length >= 12) mult = payouts.tier3;
      else if (positions.length >= 10) mult = payouts.tier2;

      const payout = Math.round(baseBet * mult);
      winningClusters.push({
        symbolId: symId,
        count: positions.length,
        payout,
        positions,
      });
      removedPositions.push(...positions);
      stepWin += payout;
    }
  }

  if (winningClusters.length === 0) {
    return null;
  }

  const removedSet = new Set(removedPositions.map((p) => `${p.col}-${p.row}`));
  const nextGrid: GridMatrix = [];

  for (let col = 0; col < 6; col++) {
    const surviving: CellData[] = [];
    for (let row = 0; row < 5; row++) {
      if (!removedSet.has(`${col}-${row}`)) {
        surviving.push({
          ...grid[col][row],
          isWinning: false,
          isNew: false,
          isTumbling: true,
        });
      }
    }

    const needed = 5 - surviving.length;
    const newCells: CellData[] = [];
    for (let i = 0; i < needed; i++) {
      // Allow new orbs on tumbles; keep scatter cap reasonable
      const currentScatters = surviving.filter((c) => c.symbolId === 'scatter').length +
        newCells.filter((c) => c.symbolId === 'scatter').length;
      newCells.push(createRandomCell(options, currentScatters === 0, true, true));
    }

    nextGrid.push([...newCells, ...surviving]);
  }

  return {
    winningClusters,
    stepWin,
    removedPositions,
    nextGrid,
  };
}

export function getWinTier(totalWin: number, baseBet: number): WinTier {
  if (totalWin <= 0 || baseBet <= 0) return 'NONE';
  const ratio = totalWin / baseBet;
  if (ratio >= 80) return 'SENSATIONAL';
  if (ratio >= 40) return 'SUPERB';
  if (ratio >= 20) return 'MEGA';
  if (ratio >= 10) return 'NICE';
  return 'NONE';
}
