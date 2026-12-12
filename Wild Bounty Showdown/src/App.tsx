import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  History,
  Image as ImageIcon,
  Link2,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

// ============================================================================
// 1. TYPES & GAME CONSTANTS
// ============================================================================

export type SymbolId =
  | 'WILD'
  | 'SCATTER'
  | 'REVOLVER'
  | 'OUTLAW'
  | 'FLASK'
  | 'HAT'
  | 'A'
  | 'K'
  | 'Q'
  | 'J';

export interface CellData {
  id: string;
  symbol: SymbolId;
  goldFrame: boolean;
  isWinning?: boolean;
  isTransformingToWild?: boolean;
  isNew?: boolean;
}

export type ReelColumn = CellData[];
export type GridState = ReelColumn[]; // 6 columns: heights [3, 4, 5, 5, 4, 3]

export interface WinLineDetail {
  symbol: SymbolId;
  reelCount: number; // 3, 4, 5, or 6
  ways: number;
  basePayout: number;
  positions: Array<{ col: number; row: number }>;
}

export interface CascadeStepResult {
  winningPositions: Array<{ col: number; row: number }>;
  transformedToWildPositions: Array<{ col: number; row: number }>;
  wins: WinLineDetail[];
  baseWin: number;
  multiplier: number;
  totalStepWin: number;
}

export interface SpinHistoryItem {
  id: string;
  timestamp: number;
  bet: number;
  totalWin: number;
  maxMultiplier: number;
  cascades: number;
  isFreeSpin: boolean;
}

export type SpinPhase =
  | 'IDLE'
  | 'SPINNING'
  | 'STOPPING'
  | 'HIGHLIGHT_WIN'
  | 'TUMBLING'
  | 'FREE_SPINS_INTRO'
  | 'FREE_SPINS_SUMMARY';

export interface SymbolDefinition {
  id: SymbolId;
  name: string;
  payouts: {
    3: number;
    4: number;
    5: number;
    6: number;
  };
  tier: 'special' | 'high' | 'low';
}

export interface WinBreakdownEntry {
  id: string;
  detail: WinLineDetail;
  payout: number;
  multiplier: number;
  cascadeStep: number;
}

export interface GoldBurstOrigin {
  col: number;
  row: number;
}

export interface GoldBurstEvent {
  id: number;
  origins: GoldBurstOrigin[];
}

export type BigWinTier = 'big' | 'mega' | 'super';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const JACKPOT_WIN_MULTIPLIER = 50;

// ============================================================================
// 2. SLOT ENGINE (3,600 Ways-to-Win, Gold-Frame-to-Wild Cascade, Multipliers)
// ============================================================================

export const REEL_HEIGHTS = [3, 4, 5, 5, 4, 3] as const;
export const MULTIPLIER_LADDER = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024] as const;
export const FREE_SPINS_BASE_MULTIPLIER_INDEX = 3; // Starts at x8
export const BUY_FREE_SPINS_MULTIPLIER = 50;
export const BET_LEVELS = [1, 2, 3, 4, 5, 6, 8, 10] as const;
export const BASE_BET_UNIT = 20;

export const SYMBOL_DEFINITIONS: Record<SymbolId, SymbolDefinition> = {
  WILD: {
    id: 'WILD',
    name: 'Cowgirl Wild',
    payouts: { 3: 0, 4: 0, 5: 0, 6: 0 },
    tier: 'special',
  },
  SCATTER: {
    id: 'SCATTER',
    name: 'Emas Batangan (Scatter)',
    payouts: { 3: 0, 4: 0, 5: 0, 6: 0 },
    tier: 'special',
  },
  REVOLVER: {
    id: 'REVOLVER',
    name: 'Revolver Perak',
    payouts: { 3: 10, 4: 25, 5: 40, 6: 50 },
    tier: 'high',
  },
  OUTLAW: {
    id: 'OUTLAW',
    name: 'Bandana Outlaw',
    payouts: { 3: 8, 4: 15, 5: 25, 6: 35 },
    tier: 'high',
  },
  FLASK: {
    id: 'FLASK',
    name: 'Botol Rum',
    payouts: { 3: 6, 4: 10, 5: 15, 6: 25 },
    tier: 'high',
  },
  HAT: {
    id: 'HAT',
    name: 'Topi Sheriff',
    payouts: { 3: 5, 4: 8, 5: 12, 6: 20 },
    tier: 'high',
  },
  A: {
    id: 'A',
    name: 'Kartu A',
    payouts: { 3: 4, 4: 6, 5: 10, 6: 15 },
    tier: 'low',
  },
  K: {
    id: 'K',
    name: 'Kartu K',
    payouts: { 3: 3, 4: 5, 5: 8, 6: 12 },
    tier: 'low',
  },
  Q: {
    id: 'Q',
    name: 'Kartu Q',
    payouts: { 3: 2, 4: 4, 5: 6, 6: 10 },
    tier: 'low',
  },
  J: {
    id: 'J',
    name: 'Kartu J',
    payouts: { 3: 1, 4: 3, 5: 5, 6: 8 },
    tier: 'low',
  },
};

const PAYING_SYMBOLS: SymbolId[] = ['REVOLVER', 'OUTLAW', 'FLASK', 'HAT', 'A', 'K', 'Q', 'J'];

let uidCounter = 1;
export function nextCellId(): string {
  uidCounter += 1;
  return `cell-${uidCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

function pickWeightedSymbol(col: number, isFreeSpin: boolean, allowScatter: boolean): SymbolId {
  const roll = Math.random() * 100;

  if (allowScatter && roll < (isFreeSpin ? 3.2 : 3.6)) {
    return 'SCATTER';
  }

  const wildChance = col === 2 || col === 3 ? 6.5 : col === 1 || col === 4 ? 3.0 : 0;
  if (roll < 3.6 + wildChance) {
    return 'WILD';
  }

  const weights: Array<{ id: SymbolId; weight: number }> = [
    { id: 'REVOLVER', weight: 7 },
    { id: 'OUTLAW', weight: 9 },
    { id: 'FLASK', weight: 11 },
    { id: 'HAT', weight: 13 },
    { id: 'A', weight: 15 },
    { id: 'K', weight: 16 },
    { id: 'Q', weight: 18 },
    { id: 'J', weight: 20 },
  ];

  const totalWeight = weights.reduce((acc, item) => acc + item.weight, 0);
  let target = Math.random() * totalWeight;
  for (const item of weights) {
    target -= item.weight;
    if (target <= 0) return item.id;
  }
  return 'J';
}

export function createCell(
  col: number,
  symbolOverride?: SymbolId,
  goldFrameOverride?: boolean,
  isFreeSpin = false,
  allowScatter = true,
  isNew = false
): CellData {
  const symbol = symbolOverride ?? pickWeightedSymbol(col, isFreeSpin, allowScatter);
  const canBeGold = (col === 2 || col === 3) && symbol !== 'WILD' && symbol !== 'SCATTER';
  const goldFrame =
    goldFrameOverride !== undefined
      ? goldFrameOverride
      : canBeGold && Math.random() < (isFreeSpin ? 0.34 : 0.25);

  return {
    id: nextCellId(),
    symbol,
    goldFrame,
    isNew,
  };
}

export function createShowcaseGrid(): GridState {
  const layout: Array<Array<{ symbol: SymbolId; gold?: boolean }>> = [
    [{ symbol: 'J' }, { symbol: 'HAT' }, { symbol: 'Q' }],
    [{ symbol: 'FLASK' }, { symbol: 'OUTLAW' }, { symbol: 'SCATTER' }, { symbol: 'A' }],
    [
      { symbol: 'K' },
      { symbol: 'WILD' },
      { symbol: 'OUTLAW', gold: true },
      { symbol: 'FLASK', gold: true },
      { symbol: 'REVOLVER' },
    ],
    [
      { symbol: 'K' },
      { symbol: 'WILD' },
      { symbol: 'OUTLAW', gold: true },
      { symbol: 'FLASK', gold: true },
      { symbol: 'REVOLVER' },
    ],
    [{ symbol: 'FLASK' }, { symbol: 'OUTLAW' }, { symbol: 'SCATTER' }, { symbol: 'A' }],
    [{ symbol: 'J' }, { symbol: 'HAT' }, { symbol: 'Q' }],
  ];

  return layout.map((colItems, colIdx) =>
    colItems.map((item) => createCell(colIdx, item.symbol, Boolean(item.gold)))
  );
}

export function generateRandomGrid(isFreeSpin = false, guaranteedScatters = 0): GridState {
  const grid: GridState = REEL_HEIGHTS.map((height, col) => {
    const colCells: CellData[] = [];
    let hasScatterInCol = false;
    for (let row = 0; row < height; row++) {
      const cell = createCell(col, undefined, undefined, isFreeSpin, !hasScatterInCol);
      if (cell.symbol === 'SCATTER') hasScatterInCol = true;
      colCells.push(cell);
    }
    return colCells;
  });

  if (guaranteedScatters > 0) {
    const candidateCols = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);
    let placed = countScatters(grid);
    for (const col of candidateCols) {
      if (placed >= guaranteedScatters) break;
      const alreadyHasScatter = grid[col].some((c) => c.symbol === 'SCATTER');
      if (alreadyHasScatter) continue;
      const row = Math.floor(Math.random() * REEL_HEIGHTS[col]);
      grid[col][row] = createCell(col, 'SCATTER', false, isFreeSpin, true);
      placed += 1;
    }
  }

  return grid;
}

export function countScatters(grid: GridState): number {
  let count = 0;
  for (const col of grid) {
    for (const cell of col) {
      if (cell.symbol === 'SCATTER') count += 1;
    }
  }
  return count;
}

export function evaluateGridWins(
  grid: GridState,
  betLevel: number,
  multiplier: number
): CascadeStepResult {
  const wins: WinLineDetail[] = [];
  const winPosMap = new Map<string, { col: number; row: number }>();
  const transformPosMap = new Map<string, { col: number; row: number }>();

  for (const symbol of PAYING_SYMBOLS) {
    const matchingRowsPerCol: number[][] = [];

    for (let col = 0; col < 6; col++) {
      const rows: number[] = [];
      for (let row = 0; row < grid[col].length; row++) {
        const cellSym = grid[col][row].symbol;
        if (cellSym === symbol || cellSym === 'WILD') {
          rows.push(row);
        }
      }
      if (rows.length === 0) break;
      matchingRowsPerCol.push(rows);
    }

    const reelCount = matchingRowsPerCol.length;
    if (reelCount >= 3) {
      const ways = matchingRowsPerCol.reduce((acc, rows) => acc * rows.length, 1);
      const payoutTable = SYMBOL_DEFINITIONS[symbol].payouts;
      const symPay = payoutTable[reelCount as 3 | 4 | 5 | 6] || 0;
      const basePayout = symPay * ways * betLevel;

      if (basePayout > 0) {
        const positions: Array<{ col: number; row: number }> = [];
        matchingRowsPerCol.forEach((rows, colIdx) => {
          rows.forEach((rowIdx) => {
            positions.push({ col: colIdx, row: rowIdx });
            const key = `${colIdx}-${rowIdx}`;
            winPosMap.set(key, { col: colIdx, row: rowIdx });
            if (grid[colIdx][rowIdx].goldFrame) {
              transformPosMap.set(key, { col: colIdx, row: rowIdx });
            }
          });
        });

        wins.push({
          symbol,
          reelCount,
          ways,
          basePayout,
          positions,
        });
      }
    }
  }

  const baseWin = wins.reduce((sum, w) => sum + w.basePayout, 0);
  const totalStepWin = baseWin * multiplier;

  return {
    winningPositions: Array.from(winPosMap.values()),
    transformedToWildPositions: Array.from(transformPosMap.values()),
    wins,
    baseWin,
    multiplier,
    totalStepWin,
  };
}

export function applyTumbleCascade(
  grid: GridState,
  winningPositions: Array<{ col: number; row: number }>,
  transformedPositions: Array<{ col: number; row: number }>,
  isFreeSpin: boolean
): GridState {
  const winSet = new Set(winningPositions.map((p) => `${p.col}-${p.row}`));
  const transformSet = new Set(transformedPositions.map((p) => `${p.col}-${p.row}`));

  return grid.map((colCells, colIdx) => {
    const survivors: CellData[] = [];

    for (let rowIdx = 0; rowIdx < colCells.length; rowIdx++) {
      const key = `${colIdx}-${rowIdx}`;
      const cell = colCells[rowIdx];

      if (transformSet.has(key)) {
        survivors.push({
          id: cell.id,
          symbol: 'WILD',
          goldFrame: false,
          isTransformingToWild: false,
          isNew: false,
        });
      } else if (!winSet.has(key)) {
        survivors.push({
          ...cell,
          isWinning: false,
          isTransformingToWild: false,
          isNew: false,
        });
      }
    }

    const needed = REEL_HEIGHTS[colIdx] - survivors.length;
    const newTopCells: CellData[] = [];
    const hasScatter = survivors.some((c) => c.symbol === 'SCATTER');

    for (let i = 0; i < needed; i++) {
      newTopCells.push(
        createCell(colIdx, undefined, undefined, isFreeSpin, !hasScatter && i === 0, true)
      );
    }

    return [...newTopCells, ...survivors];
  });
}

export function formatRp(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

// ============================================================================
// 3. WEB AUDIO SOUND ENGINE
// ============================================================================

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.055);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playSpinStart() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playReelStop(reelIndex: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 115 + reelIndex * 16;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playScatterLand(count: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [587.33, 739.99, 880, 1174.66];
    const freq = freqs[Math.min(count - 1, freqs.length - 1)] || 587.33;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playWinChime(cascadeStep: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = [523.25, 659.25, 783.99, 1046.5];
    const shift = Math.min(cascadeStep, 6) * 45;
    scale.forEach((baseFreq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + i * 0.055;
      osc.frequency.setValueAtTime(baseFreq + shift, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  public playWinSequence(cascadeCount: number, multiplier: number = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const safeCascade = Math.max(1, cascadeCount);
    const multLevel = Math.max(0, Math.log2(Math.max(1, multiplier)));
    const stepSec = Math.max(0.024, 0.068 * Math.pow(0.87, multLevel));

    const noteCount = Math.min(7, 3 + safeCascade);
    const baseArpeggio = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
    const semitoneShift = Math.min(safeCascade - 1, 7);
    const pitchRatio = Math.pow(2, semitoneShift / 12);
    const intensity = Math.min(1, (safeCascade - 1) / 5);
    const leadGainPeak = 0.1 + intensity * 0.06;
    const noteDuration = Math.max(0.16, 0.28 - multLevel * 0.01);

    if (safeCascade >= 3 || multiplier >= 8) {
      this.playBassImpact(ctx, now, 105 + Math.min(safeCascade * 6, 36), 0.14 + intensity * 0.1);
    }

    for (let i = 0; i < noteCount; i++) {
      const start = now + i * stepSec;
      const freq = baseArpeggio[i] * pitchRatio;

      const lead = ctx.createOscillator();
      const leadGain = ctx.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(freq, start);
      leadGain.gain.setValueAtTime(leadGainPeak, start);
      leadGain.gain.exponentialRampToValueAtTime(0.001, start + noteDuration);
      lead.connect(leadGain);
      leadGain.connect(ctx.destination);
      lead.start(start);
      lead.stop(start + noteDuration + 0.02);

      if (safeCascade >= 2) {
        const shimmer = ctx.createOscillator();
        const shimmerGain = ctx.createGain();
        shimmer.type = 'sine';
        shimmer.frequency.setValueAtTime(freq * 2, start + 0.008);
        shimmerGain.gain.setValueAtTime(0.035 + intensity * 0.04, start + 0.008);
        shimmerGain.gain.exponentialRampToValueAtTime(0.001, start + noteDuration * 0.9);
        shimmer.connect(shimmerGain);
        shimmerGain.connect(ctx.destination);
        shimmer.start(start + 0.008);
        shimmer.stop(start + noteDuration);
      }

      if (safeCascade >= 4 || multiplier >= 16) {
        const brass = ctx.createOscillator();
        const brassGain = ctx.createGain();
        brass.type = 'sawtooth';
        brass.frequency.setValueAtTime(freq * 0.5, start);
        brassGain.gain.setValueAtTime(0.03 + intensity * 0.035, start);
        brassGain.gain.exponentialRampToValueAtTime(0.001, start + noteDuration * 1.1);
        brass.connect(brassGain);
        brassGain.connect(ctx.destination);
        brass.start(start);
        brass.stop(start + noteDuration * 1.15);
      }
    }
  }

  public playWildTransform() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.22);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.46);
    });
  }

  private playBassImpact(ctx: AudioContext, startTime: number, startFreq: number, peakGain: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.24);
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.3);
  }

  public playMegaWinTheme() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playBassImpact(ctx, now, 115, 0.28);

    const melody = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    melody.forEach((freq, idx) => {
      const start = now + idx * 0.09;

      const lead = ctx.createOscillator();
      const leadGain = ctx.createGain();
      lead.type = 'sawtooth';
      lead.frequency.setValueAtTime(freq, start);
      leadGain.gain.setValueAtTime(0.085, start);
      leadGain.gain.exponentialRampToValueAtTime(0.001, start + 0.52);
      lead.connect(leadGain);
      leadGain.connect(ctx.destination);
      lead.start(start);
      lead.stop(start + 0.54);

      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(freq * 1.5, start + 0.02);
      chimeGain.gain.setValueAtTime(0.09, start + 0.02);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, start + 0.48);
      chime.connect(chimeGain);
      chimeGain.connect(ctx.destination);
      chime.start(start + 0.02);
      chime.stop(start + 0.5);
    });
  }

  public playSuperMegaWinTheme() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playBassImpact(ctx, now, 135, 0.34);
    this.playBassImpact(ctx, now + 0.38, 125, 0.28);

    const run = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98];
    run.forEach((freq, idx) => {
      const start = now + idx * 0.075;

      const brass = ctx.createOscillator();
      const brassGain = ctx.createGain();
      brass.type = 'sawtooth';
      brass.frequency.setValueAtTime(freq, start);
      brassGain.gain.setValueAtTime(0.095, start);
      brassGain.gain.exponentialRampToValueAtTime(0.001, start + 0.58);
      brass.connect(brassGain);
      brassGain.connect(ctx.destination);
      brass.start(start);
      brass.stop(start + 0.6);

      const sparkle = ctx.createOscillator();
      const sparkleGain = ctx.createGain();
      sparkle.type = 'sine';
      sparkle.frequency.setValueAtTime(freq * 2, start + 0.03);
      sparkleGain.gain.setValueAtTime(0.075, start + 0.03);
      sparkleGain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
      sparkle.connect(sparkleGain);
      sparkleGain.connect(ctx.destination);
      sparkle.start(start + 0.03);
      sparkle.stop(start + 0.52);
    });

    const chord = [783.99, 987.77, 1174.66, 1567.98];
    const chordStart = now + 0.54;
    chord.forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, chordStart);
      gain.gain.setValueAtTime(0.001, chordStart);
      gain.gain.linearRampToValueAtTime(0.095, chordStart + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, chordStart + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(chordStart);
      osc.stop(chordStart + 0.88);
    });
  }
}

export const soundFX = new SoundEngine();

// ============================================================================
// 4. IMAGEKIT VISUAL ASSET SYSTEM (All Scene, Board & Symbol Images via <img>)
// ============================================================================

export type SceneAssetId = 'BG_STAGE' | 'REEL_WOOD_BG' | 'BIG_WIN_BOARD';
export type VisualAssetId = SceneAssetId | SymbolId;

export interface VisualAssetEntry {
  id: VisualAssetId;
  label: string;
  ikPath: string;
  fallbackSrc: string;
  alt: string;
  category: 'scene' | 'symbol';
  ikTransform: string;
}

export interface SymbolImageEntry {
  src: string;
  alt: string;
}

const ENV_IMAGEKIT_ENDPOINT =
  typeof import.meta !== 'undefined' &&
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_IMAGEKIT_URL_ENDPOINT
    ? String(
        (import.meta as unknown as { env: Record<string, string | undefined> })
          .env.VITE_IMAGEKIT_URL_ENDPOINT
      )
    : '';

export const VISUAL_ASSET_REGISTRY: Record<VisualAssetId, VisualAssetEntry> = {
  BG_STAGE: {
    id: 'BG_STAGE',
    label: 'Latar Panggung Utama (Saloon)',
    ikPath: 'bg-stage.png',
    fallbackSrc:
      '/assets/aistudio/file_00000000652882078e04c3d8cd9fa8d5_6e91fc10.png',
    alt: 'Bounty Gold Showdown',
    category: 'scene',
    ikTransform: 'f-auto,q-90',
  },
  REEL_WOOD_BG: {
    id: 'REEL_WOOD_BG',
    label: 'Latar Kayu Papan Gulungan',
    ikPath: 'reel-wood-bg.png',
    fallbackSrc: '/assets/game/reel-wood-bg.png',
    alt: 'Latar Kayu Gulungan',
    category: 'scene',
    ikTransform: 'f-auto,q-90',
  },
  BIG_WIN_BOARD: {
    id: 'BIG_WIN_BOARD',
    label: 'Papan Pop-Up Big Win',
    ikPath: 'big-win-board.png',
    fallbackSrc: '/assets/game/big-win-board.png',
    alt: 'Big Win Board',
    category: 'scene',
    ikTransform: 'f-auto,q-90',
  },
  WILD: {
    id: 'WILD',
    label: 'Simbol WILD (Cowgirl)',
    ikPath: 'sym-WILD.png',
    fallbackSrc: '/assets/game/sym-WILD.png',
    alt: 'simbol wild',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  SCATTER: {
    id: 'SCATTER',
    label: 'Simbol SCATTER (Emas)',
    ikPath: 'sym-SCATTER.png',
    fallbackSrc: '/assets/game/sym-SCATTER.png',
    alt: 'simbol scatter',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  REVOLVER: {
    id: 'REVOLVER',
    label: 'Simbol Revolver Perak',
    ikPath: 'sym-REVOLVER.png',
    fallbackSrc: '/assets/game/sym-REVOLVER.png',
    alt: 'simbol revolver',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  OUTLAW: {
    id: 'OUTLAW',
    label: 'Simbol Bandana Outlaw',
    ikPath: 'sym-OUTLAW.png',
    fallbackSrc: '/assets/game/sym-OUTLAW.png',
    alt: 'simbol outlaw',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  FLASK: {
    id: 'FLASK',
    label: 'Simbol Botol Rum',
    ikPath: 'sym-FLASK.png',
    fallbackSrc: '/assets/game/sym-FLASK.png',
    alt: 'simbol botol rum',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  HAT: {
    id: 'HAT',
    label: 'Simbol Topi Sheriff',
    ikPath: 'sym-HAT.png',
    fallbackSrc: '/assets/game/sym-HAT.png',
    alt: 'simbol topi sheriff',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  A: {
    id: 'A',
    label: 'Simbol Kartu A',
    ikPath: 'sym-A.png',
    fallbackSrc: '/assets/game/sym-A.png',
    alt: 'simbol kartu A',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  K: {
    id: 'K',
    label: 'Simbol Kartu K',
    ikPath: 'sym-K.png',
    fallbackSrc: '/assets/game/sym-K.png',
    alt: 'simbol kartu K',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  Q: {
    id: 'Q',
    label: 'Simbol Kartu Q',
    ikPath: 'sym-Q.png',
    fallbackSrc: '/assets/game/sym-Q.png',
    alt: 'simbol kartu Q',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
  J: {
    id: 'J',
    label: 'Simbol Kartu J',
    ikPath: 'sym-J.png',
    fallbackSrc: '/assets/game/sym-J.png',
    alt: 'simbol kartu J',
    category: 'symbol',
    ikTransform: 'f-auto,q-90',
  },
};

export const SCENE_ASSET_IDS: SceneAssetId[] = [
  'BG_STAGE',
  'REEL_WOOD_BG',
  'BIG_WIN_BOARD',
];

export const DEFAULT_SYMBOL_IMAGES: Record<SymbolId, SymbolImageEntry> = {
  WILD: { src: VISUAL_ASSET_REGISTRY.WILD.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.WILD.alt },
  SCATTER: { src: VISUAL_ASSET_REGISTRY.SCATTER.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.SCATTER.alt },
  REVOLVER: { src: VISUAL_ASSET_REGISTRY.REVOLVER.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.REVOLVER.alt },
  OUTLAW: { src: VISUAL_ASSET_REGISTRY.OUTLAW.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.OUTLAW.alt },
  FLASK: { src: VISUAL_ASSET_REGISTRY.FLASK.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.FLASK.alt },
  HAT: { src: VISUAL_ASSET_REGISTRY.HAT.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.HAT.alt },
  A: { src: VISUAL_ASSET_REGISTRY.A.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.A.alt },
  K: { src: VISUAL_ASSET_REGISTRY.K.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.K.alt },
  Q: { src: VISUAL_ASSET_REGISTRY.Q.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.Q.alt },
  J: { src: VISUAL_ASSET_REGISTRY.J.fallbackSrc, alt: VISUAL_ASSET_REGISTRY.J.alt },
};

const LEGACY_SYMBOL_STORAGE_KEY = 'bounty_symbol_images_v1';
const ASSETS_STORAGE_KEY = 'bounty_imagekit_assets_v1';
const ENDPOINT_STORAGE_KEY = 'bounty_imagekit_endpoint_v1';
const UPDATE_EVENT = 'bounty-visual-assets-updated';

export function sanitizeImageUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return null;
}

export function sanitizeImageKitEndpoint(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

export function appendImageKitTransform(url: string, transform = 'f-auto,q-90'): string {
  if (!url.includes('ik.imagekit.io') || !transform) return url;
  if (url.includes('tr=') || url.includes('/tr:')) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}tr=${transform}`;
}

export function buildImageKitUrl(
  endpoint: string,
  ikPath: string,
  transform = 'f-auto,q-90'
): string | null {
  const cleanEndpoint = sanitizeImageKitEndpoint(endpoint);
  if (!cleanEndpoint) return null;
  const cleanPath = ikPath.replace(/^\/+/, '');
  return appendImageKitTransform(`${cleanEndpoint}/${cleanPath}`, transform);
}

export function getImageKitEndpoint(): string {
  if (typeof window === 'undefined') {
    return sanitizeImageKitEndpoint(ENV_IMAGEKIT_ENDPOINT);
  }
  try {
    const stored = window.localStorage.getItem(ENDPOINT_STORAGE_KEY);
    if (stored !== null) {
      return sanitizeImageKitEndpoint(stored);
    }
  } catch {
    // Ignore storage errors
  }
  return sanitizeImageKitEndpoint(ENV_IMAGEKIT_ENDPOINT);
}

export function setImageKitEndpoint(endpoint: string) {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeImageKitEndpoint(endpoint);
    if (clean) {
      window.localStorage.setItem(ENDPOINT_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(ENDPOINT_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(UPDATE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function getCustomVisualAssets(): Partial<Record<VisualAssetId, string>> {
  if (typeof window === 'undefined') return {};
  try {
    const rawNew = window.localStorage.getItem(ASSETS_STORAGE_KEY);
    const rawLegacy = window.localStorage.getItem(LEGACY_SYMBOL_STORAGE_KEY);
    const parsedNew = rawNew ? (JSON.parse(rawNew) as Record<string, unknown>) : {};
    const parsedLegacy = rawLegacy
      ? (JSON.parse(rawLegacy) as Record<string, unknown>)
      : {};
    const merged = { ...parsedLegacy, ...parsedNew };
    const clean: Partial<Record<VisualAssetId, string>> = {};
    (Object.keys(VISUAL_ASSET_REGISTRY) as VisualAssetId[]).forEach((id) => {
      const val = merged[id];
      if (typeof val === 'string') {
        const safe = sanitizeImageUrl(val);
        if (safe) clean[id] = safe;
      }
    });
    return clean;
  } catch {
    return {};
  }
}

export function setCustomVisualAsset(assetId: VisualAssetId, url: string) {
  if (typeof window === 'undefined') return;
  try {
    const current = getCustomVisualAssets();
    const safe = sanitizeImageUrl(url);
    if (safe) {
      current[assetId] = safe;
    } else {
      delete current[assetId];
    }
    window.localStorage.setItem(ASSETS_STORAGE_KEY, JSON.stringify(current));
    window.dispatchEvent(new Event(UPDATE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function resetAllVisualAssets() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ASSETS_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_SYMBOL_STORAGE_KEY);
    window.localStorage.removeItem(ENDPOINT_STORAGE_KEY);
    window.dispatchEvent(new Event(UPDATE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function resolveVisualAssetSrc(
  assetId: VisualAssetId,
  customMap?: Partial<Record<VisualAssetId, string>>,
  endpointOverride?: string
): string {
  const entry = VISUAL_ASSET_REGISTRY[assetId];
  const customUrl = (customMap ?? getCustomVisualAssets())[assetId];
  if (customUrl) {
    return appendImageKitTransform(customUrl, entry.ikTransform);
  }
  const ikUrl = buildImageKitUrl(
    endpointOverride ?? getImageKitEndpoint(),
    entry.ikPath,
    entry.ikTransform
  );
  if (ikUrl) {
    return ikUrl;
  }
  return entry.fallbackSrc;
}

export function preloadAllVisualAssets() {
  if (typeof window === 'undefined') return;
  const customMap = getCustomVisualAssets();
  const endpoint = getImageKitEndpoint();
  (Object.keys(VISUAL_ASSET_REGISTRY) as VisualAssetId[]).forEach((id) => {
    const src = resolveVisualAssetSrc(id, customMap, endpoint);
    const img = new window.Image();
    img.referrerPolicy = 'no-referrer';
    img.src = src;
    if (src !== VISUAL_ASSET_REGISTRY[id].fallbackSrc) {
      const fb = new window.Image();
      fb.src = VISUAL_ASSET_REGISTRY[id].fallbackSrc;
    }
  });
}

function useVisualAssetSrc(assetId: VisualAssetId, explicitSrc?: string): {
  src: string;
  fallbackSrc: string;
  defaultAlt: string;
  hasError: boolean;
  onError: () => void;
} {
  const entry = VISUAL_ASSET_REGISTRY[assetId];
  const [resolved, setResolved] = useState<string>(() =>
    explicitSrc
      ? appendImageKitTransform(explicitSrc, entry.ikTransform)
      : resolveVisualAssetSrc(assetId)
  );
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const sync = () => {
      const next = explicitSrc
        ? appendImageKitTransform(explicitSrc, entry.ikTransform)
        : resolveVisualAssetSrc(assetId);
      setResolved(next);
      setHasError(false);
    };
    sync();
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [assetId, explicitSrc, entry.ikTransform]);

  const activeSrc = hasError ? entry.fallbackSrc : resolved;

  return {
    src: activeSrc,
    fallbackSrc: entry.fallbackSrc,
    defaultAlt: entry.alt,
    hasError,
    onError: () => {
      if (!hasError && activeSrc !== entry.fallbackSrc) {
        setHasError(true);
      }
    },
  };
}

interface GameAssetImgProps {
  assetId: VisualAssetId;
  src?: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  ariaHidden?: boolean;
}

const GameAssetImg: React.FC<GameAssetImgProps> = ({
  assetId,
  src,
  alt,
  className = '',
  style,
  ariaHidden,
}) => {
  const asset = useVisualAssetSrc(assetId, src);

  return (
    <img
      src={asset.src}
      alt={alt ?? asset.defaultAlt}
      aria-hidden={ariaHidden}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={asset.onError}
      style={style}
      className={className}
    />
  );
};

interface SymbolArtProps {
  symbol: SymbolId;
  src?: string;
  alt?: string;
  className?: string;
  compact?: boolean;
}

const SymbolArt: React.FC<SymbolArtProps> = ({
  symbol,
  src,
  alt,
  className = 'w-full h-full',
  compact = false,
}) => {
  const asset = useVisualAssetSrc(symbol, src);

  return (
    <img
      src={asset.src}
      alt={alt || asset.defaultAlt}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={asset.onError}
      className={`object-contain select-none pointer-events-none ${
        compact ? 'scale-95' : ''
      } ${className}`}
    />
  );
};

// ============================================================================
// 5. MULTIPLIER BAR COMPONENT
// ============================================================================

const MultiplierBar: React.FC<{
  multiplierIndex: number;
  isFreeSpins: boolean;
}> = ({ multiplierIndex, isFreeSpins }) => {
  const len = MULTIPLIER_LADDER.length;
  const offsets = [-2, -1, 0, 1, 2];

  return (
    <div
      className="w-full h-full rounded-full flex items-center justify-evenly px-[5%] select-none relative"
      style={{
        background:
          'linear-gradient(180deg, #3b1707 0%, #260e03 55%, #170801 100%)',
        boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.85)',
      }}
    >
      {offsets.map((offset) => {
        const idx = (multiplierIndex + offset + len) % len;
        const value = MULTIPLIER_LADDER[idx];
        const isActive = offset === 0;
        const isLeft = offset < 0;

        return (
          <span
            key={offset}
            className={`font-display tabular-nums transition-all duration-200 whitespace-nowrap leading-none ${
              isActive
                ? 'text-[1.75cqw] font-black text-yellow-300 scale-110 drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]'
                : isLeft && offset === -1
                ? 'text-[1.35cqw] font-extrabold text-red-500 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]'
                : isLeft
                ? 'text-[1.3cqw] font-bold text-amber-300/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]'
                : 'text-[1.3cqw] font-bold text-amber-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]'
            }`}
          >
            x{value}
          </span>
        );
      })}

      {isFreeSpins && (
        <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-600 text-[9px] font-black text-amber-950 tracking-wider shadow whitespace-nowrap">
          FREE SPINS x8+
        </span>
      )}
    </div>
  );
};

// ============================================================================
// 6. REEL BOARD COMPONENT (With SCATTER Flickering Glow & Tumble Pop-Up)
// ============================================================================

const SPIN_BLUR_SYMBOLS: SymbolId[] = [
  'REVOLVER',
  'OUTLAW',
  'FLASK',
  'HAT',
  'A',
  'K',
  'Q',
  'J',
  'WILD',
];

const GOLD_DUST_MOTES = [
  { left: '18%', top: '68%', size: 3.5, dx: '-6px', delay: '0s' },
  { left: '34%', top: '42%', size: 4.5, dx: '5px', delay: '0.12s' },
  { left: '52%', top: '74%', size: 3, dx: '-4px', delay: '0.24s' },
  { left: '66%', top: '52%', size: 4, dx: '7px', delay: '0.08s' },
  { left: '80%', top: '65%', size: 3.5, dx: '-5px', delay: '0.32s' },
  { left: '26%', top: '28%', size: 3, dx: '4px', delay: '0.2s' },
  { left: '60%', top: '30%', size: 4, dx: '-3px', delay: '0.38s' },
] as const;

const SCATTER_SPARKLES = [
  { left: '12%', top: '16%', delay: '0s' },
  { left: '84%', top: '18%', delay: '0.22s' },
  { left: '15%', top: '78%', delay: '0.4s' },
  { left: '82%', top: '76%', delay: '0.14s' },
] as const;

const ReelBoard: React.FC<{
  grid: GridState;
  spinningReels: boolean[];
  turboMode: boolean;
  isFreeSpins: boolean;
  isSpinActive: boolean;
}> = ({ grid, spinningReels, turboMode, isFreeSpins, isSpinActive }) => {
  const prefersReducedMotion = useReducedMotion();

  // Count how many SCATTER symbols are currently visible on stopped columns
  const visibleScatterCount = grid.reduce((acc, colCells, colIdx) => {
    if (spinningReels[colIdx]) return acc;
    return acc + colCells.filter((c) => c.symbol === 'SCATTER').length;
  }, 0);

  const isScatterTease = visibleScatterCount >= 2;

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#230e04]">
      <GameAssetImg
        assetId="REEL_WOOD_BG"
        ariaHidden={true}
        alt=""
        className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20"
        style={{
          boxShadow: isFreeSpins
            ? 'inset 0 0 32px rgba(251,191,36,0.35), inset 0 8px 18px rgba(0,0,0,0.75)'
            : 'inset 0 8px 20px rgba(0,0,0,0.75), inset 0 -8px 20px rgba(0,0,0,0.75)',
        }}
      />
      {/* 6 Staggered Columns matching exact reference column widths (150, 170, 165, 165, 170, 150) */}
      <div
        className="relative z-10 w-full h-full grid items-center"
        style={{
          gridTemplateColumns: '15fr 17fr 16.5fr 16.5fr 17fr 15fr',
          columnGap: '0.7%',
          paddingLeft: '0.5%',
          paddingRight: '0.5%',
        }}
      >
        {grid.map((colCells, colIdx) => {
          const isSpinning = spinningReels[colIdx];
          const rowCount = colCells.length;
          const newCellCount = colCells.reduce(
            (acc, c) => acc + (c.isNew ? 1 : 0),
            0
          );

          const padTop =
            rowCount === 3 ? '12.5%' : rowCount === 4 ? '5%' : '1%';
          const padBot =
            rowCount === 3 ? '10.5%' : rowCount === 4 ? '4%' : '1%';

          return (
            <div
              key={colIdx}
              className="relative w-full h-full flex flex-col justify-evenly items-center overflow-hidden"
              style={{ paddingTop: padTop, paddingBottom: padBot }}
            >
              {isSpinning ? (
                <div
                  className={`flex flex-col items-center gap-1 w-full ${
                    turboMode
                      ? 'animate-reel-spin duration-75'
                      : 'animate-reel-spin'
                  }`}
                >
                  {Array.from({ length: rowCount + 3 }).map((_, idx) => {
                    const sym =
                      SPIN_BLUR_SYMBOLS[
                        (idx + colIdx * 2) % SPIN_BLUR_SYMBOLS.length
                      ];
                    return (
                      <div
                        key={idx}
                        className="w-full aspect-square flex items-center justify-center opacity-80 blur-[1px] scale-95"
                      >
                        <SymbolArt symbol={sym} className="w-[88%] h-[88%]" />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <AnimatePresence mode="popLayout" initial={false}>
                  {colCells.map((cell, rowIdx) => {
                    const hPct =
                      rowCount === 5
                        ? '19.5%'
                        : rowCount === 4
                        ? '24%'
                        : '32%';
                    const shouldDrop = Boolean(
                      cell.isNew && !prefersReducedMotion
                    );
                    const isScatter = cell.symbol === 'SCATTER';
                    const dropStartY = `-${(rowIdx + 1.35) * 100}%`;
                    const cascadeDelay =
                      Math.max(0, newCellCount - 1 - rowIdx) *
                        (turboMode ? 0.014 : 0.03) +
                      colIdx * (turboMode ? 0.008 : 0.016);

                    return (
                      <motion.div
                        key={cell.id}
                        layout={prefersReducedMotion ? false : 'position'}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0, transition: { duration: 0.08 } }
                            : {
                                scale: 0.25,
                                opacity: 0,
                                transition: {
                                  duration: turboMode ? 0.1 : 0.16,
                                  ease: 'easeIn',
                                },
                              }
                        }
                        transition={{
                          layout: {
                            type: 'spring',
                            stiffness: turboMode ? 650 : 390,
                            damping: turboMode ? 32 : 24,
                            mass: 1.05,
                          },
                        }}
                        style={{ height: hPct }}
                        className={`relative w-full flex items-center justify-center ${
                          cell.isTransformingToWild
                            ? 'z-30'
                            : cell.isWinning || isScatter
                            ? 'z-20'
                            : ''
                        }`}
                      >
                        <motion.div
                          initial={
                            shouldDrop
                              ? {
                                  y: dropStartY,
                                  scaleX: 0.94,
                                  scaleY: 1.08,
                                  opacity: 0.88,
                                }
                              : false
                          }
                          animate={{
                            y: '0%',
                            scaleX: 1,
                            scaleY: 1,
                            opacity: 1,
                          }}
                          transition={
                            shouldDrop
                              ? {
                                  y: {
                                    type: 'spring',
                                    stiffness: turboMode ? 620 : 360,
                                    damping: turboMode ? 30 : 22,
                                    mass: 1.12,
                                    delay: cascadeDelay,
                                  },
                                  scaleX: {
                                    type: 'spring',
                                    stiffness: 460,
                                    damping: 20,
                                    delay: cascadeDelay,
                                  },
                                  scaleY: {
                                    type: 'spring',
                                    stiffness: 460,
                                    damping: 20,
                                    delay: cascadeDelay,
                                  },
                                  opacity: {
                                    duration: 0.1,
                                    delay: cascadeDelay,
                                  },
                                }
                              : { duration: 0 }
                          }
                          className="relative w-full h-full flex items-center justify-center"
                        >
                          <div
                            className={`relative w-full h-full flex items-center justify-center ${
                              cell.isTransformingToWild
                                ? 'animate-wild-transform'
                                : ''
                            } ${
                              cell.isWinning && !cell.isTransformingToWild
                                ? 'animate-win-pulse'
                                : ''
                            }`}
                          >
                            {/* Steady Luminous Golden Glow for SCATTER Symbols (No Blinking) */}
                            {isScatter && (
                              <>
                                <div
                                  aria-hidden="true"
                                  className="absolute inset-[-10%] rounded-full pointer-events-none z-0 transition-all duration-300"
                                  style={{
                                    opacity:
                                      isSpinActive || isScatterTease ? 1 : 0.88,
                                    background: isScatterTease
                                      ? 'radial-gradient(circle, rgba(255,253,220,0.95) 0%, rgba(253,224,71,0.72) 44%, rgba(234,88,12,0.32) 72%, transparent 100%)'
                                      : 'radial-gradient(circle, rgba(254,249,195,0.85) 0%, rgba(251,191,36,0.52) 48%, rgba(217,119,6,0.2) 74%, transparent 100%)',
                                  }}
                                />
                                <div
                                  aria-hidden="true"
                                  className="absolute inset-[4%] rounded-xl pointer-events-none z-20 transition-all duration-300"
                                  style={{
                                    border: isScatterTease
                                      ? '2px solid rgba(254, 240, 138, 0.95)'
                                      : '1.5px solid rgba(253, 224, 71, 0.78)',
                                    boxShadow: isScatterTease
                                      ? '0 0 22px rgba(253,224,71,0.95), inset 0 0 14px rgba(254,249,195,0.65)'
                                      : '0 0 14px rgba(251,191,36,0.8), inset 0 0 10px rgba(254,240,138,0.45)',
                                  }}
                                />
                                <div
                                  aria-hidden="true"
                                  className="absolute inset-0 pointer-events-none z-30"
                                >
                                  {SCATTER_SPARKLES.map((sp, sIdx) => (
                                    <span
                                      key={sIdx}
                                      className="absolute w-2.5 h-2.5 opacity-90"
                                      style={{
                                        left: sp.left,
                                        top: sp.top,
                                        background:
                                          'radial-gradient(circle, #ffffff 0%, #fde047 55%, transparent 100%)',
                                        clipPath:
                                          'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)',
                                        filter:
                                          'drop-shadow(0 0 5px rgba(253,224,71,0.95))',
                                      }}
                                    />
                                  ))}
                                </div>
                              </>
                            )}

                            {/* Ornate Gold Frame Overlay (for Gold-Framed symbols on Reels 3 & 4) */}
                            {cell.goldFrame && (
                              <div
                                className="absolute inset-[5%] rounded-md pointer-events-none z-20"
                                style={{
                                  border: '2px solid #fde047',
                                  boxShadow:
                                    '0 0 10px rgba(251,191,36,0.75), inset 0 0 8px rgba(254,240,138,0.55)',
                                }}
                              >
                                <span className="absolute -top-1 -left-1 w-1.5 h-1.5 bg-yellow-200 rounded-full border border-amber-900" />
                                <span className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-yellow-200 rounded-full border border-amber-900" />
                                <span className="absolute -bottom-1 -left-1 w-1.5 h-1.5 bg-yellow-200 rounded-full border border-amber-900" />
                                <span className="absolute -bottom-1 -right-1 w-1.5 h-1.5 bg-yellow-200 rounded-full border border-amber-900" />
                              </div>
                            )}

                            {/* Winning Halo, Diagonal Shimmer & Gold-Dust Particles */}
                            {cell.isWinning && (
                              <>
                                <div
                                  className="absolute inset-0 rounded-lg pointer-events-none z-0"
                                  style={{
                                    background:
                                      'radial-gradient(circle, rgba(254,240,138,0.68) 0%, rgba(245,158,11,0.22) 65%, transparent 100%)',
                                  }}
                                />
                                <div className="absolute inset-[6%] rounded-lg overflow-hidden pointer-events-none z-20">
                                  <div
                                    className="w-[55%] h-full animate-win-shimmer"
                                    style={{
                                      background:
                                        'linear-gradient(90deg, transparent 0%, rgba(254,249,195,0.65) 50%, transparent 100%)',
                                    }}
                                  />
                                </div>
                                <div className="absolute inset-0 pointer-events-none z-30 overflow-visible">
                                  {GOLD_DUST_MOTES.map((mote, mIdx) => (
                                    <span
                                      key={mIdx}
                                      className="absolute rounded-full animate-gold-dust"
                                      style={
                                        {
                                          left: mote.left,
                                          top: mote.top,
                                          width: `${mote.size}px`,
                                          height: `${mote.size}px`,
                                          animationDelay: mote.delay,
                                          background:
                                            'radial-gradient(circle, #fffbeb 0%, #fde047 55%, #f59e0b 100%)',
                                          boxShadow:
                                            '0 0 6px 1px rgba(253, 224, 71, 0.95)',
                                          '--dust-dx': mote.dx,
                                        } as React.CSSProperties
                                      }
                                    />
                                  ))}
                                </div>
                              </>
                            )}

                            <div
                              className={`relative z-10 w-full h-full flex items-center justify-center p-[2%] transition-all duration-300 ${
                                isScatter
                                  ? isSpinActive || isScatterTease
                                    ? 'drop-shadow-[0_0_16px_rgba(253,224,71,0.98)]'
                                    : 'drop-shadow-[0_0_11px_rgba(251,191,36,0.88)]'
                                  : ''
                              }`}
                            >
                              <SymbolArt
                                symbol={cell.symbol}
                                className={`w-full h-full ${
                                  cell.symbol === 'SCATTER' ||
                                  cell.symbol === 'WILD'
                                    ? 'scale-[1.06]'
                                    : ''
                                }`}
                              />
                            </div>
                          </div>
                        </motion.div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 7. COIN PARTICLES OVERLAY
// ============================================================================

const CoinParticles: React.FC<{
  active: boolean;
  amount: number;
  label: string;
  hideCard?: boolean;
}> = ({ active, amount, label, hideCard = false }) => {
  if (!active || amount <= 0) return null;

  const coins = Array.from({ length: 18 }).map((_, i) => ({
    id: i,
    left: `${(i * 5.5 + (i % 3) * 2) % 94 + 3}%`,
    delay: `${(i % 6) * 0.14}s`,
    duration: `${1.5 + (i % 4) * 0.3}s`,
    size: 22 + (i % 3) * 8,
  }));

  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden flex items-center justify-center">
      {coins.map((c) => (
        <div
          key={c.id}
          style={{
            left: c.left,
            width: c.size,
            height: c.size,
            animation: `floatCoin ${c.duration} linear ${c.delay} infinite`,
          }}
          className="absolute -top-10 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-700 border-2 border-yellow-100 shadow-[0_0_12px_rgba(251,191,36,0.9)] flex items-center justify-center text-[11px] font-black text-amber-950"
        >
          $
        </div>
      ))}

      {!hideCard && (
        <div className="animate-win-pulse px-8 py-4 rounded-2xl border-2 border-yellow-300 bg-gradient-to-b from-[#4d230b]/95 to-[#1f0b03]/95 shadow-[0_0_50px_rgba(251,191,36,0.75)] text-center">
          <div className="font-display text-lg sm:text-2xl font-black tracking-wider text-yellow-200">
            {label}
          </div>
          <div className="font-display text-2xl sm:text-4xl font-black text-emboss-gold tabular-nums mt-1">
            {formatRp(amount)}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 8. GOLD-FRAME FIREWORKS & CONFETTI BURST COMPONENT
// ============================================================================

const COL_WEIGHTS = [15, 17, 16.5, 16.5, 17, 15] as const;
const TOTAL_COL_WEIGHT = 97;

function getCellStageCoords(col: number, row: number): { xPct: number; yPct: number } {
  let weightBefore = 0;
  for (let i = 0; i < col; i++) {
    weightBefore += COL_WEIGHTS[i];
  }
  const colCenterWeight = weightBefore + COL_WEIGHTS[col] / 2;
  const xFrac = 0.005 + col * 0.007 + 0.955 * (colCenterWeight / TOTAL_COL_WEIGHT);

  const rowCount = REEL_HEIGHTS[col] ?? 5;
  const padTop = rowCount === 3 ? 0.125 : rowCount === 4 ? 0.05 : 0.01;
  const padBot = rowCount === 3 ? 0.105 : rowCount === 4 ? 0.04 : 0.01;
  const innerH = 1 - padTop - padBot;
  const yFrac = padTop + innerH * ((row + 0.5) / rowCount);

  return {
    xPct: 22.7 + 54.6 * xFrac,
    yPct: 11.4 + 63.2 * yFrac,
  };
}

const FIREWORK_RAYS = Array.from({ length: 12 }).map((_, idx) => {
  const angleDeg = idx * 30 + (idx % 2 === 0 ? -4 : 5);
  const angleRad = (angleDeg * Math.PI) / 180;
  const dist = idx % 2 === 0 ? 112 : 82;
  return {
    id: idx,
    angleDeg,
    tx: Math.cos(angleRad) * dist,
    ty: Math.sin(angleRad) * dist,
    length: idx % 2 === 0 ? 18 : 13,
    color: idx % 3 === 0 ? '#fffbeb' : idx % 3 === 1 ? '#fde047' : '#f59e0b',
  };
});

const CONFETTI_PIECES = [
  { id: 0, dx: -96, peakY: -108, fallY: 62, rot: -260, rotY: 540, w: 9, h: 5, shape: 'ribbon', color: '#fde047', delay: 0 },
  { id: 1, dx: -68, peakY: -134, fallY: 74, rot: 210, rotY: 720, w: 7, h: 7, shape: 'diamond', color: '#fef08a', delay: 0.03 },
  { id: 2, dx: -34, peakY: -148, fallY: 88, rot: -310, rotY: 360, w: 10, h: 4, shape: 'ribbon', color: '#f59e0b', delay: 0.01 },
  { id: 3, dx: 0, peakY: -158, fallY: 76, rot: 280, rotY: 600, w: 8, h: 8, shape: 'star', color: '#fffbeb', delay: 0.04 },
  { id: 4, dx: 36, peakY: -144, fallY: 92, rot: 340, rotY: 540, w: 10, h: 5, shape: 'ribbon', color: '#fbbf24', delay: 0.02 },
  { id: 5, dx: 72, peakY: -128, fallY: 68, rot: -240, rotY: 720, w: 7, h: 7, shape: 'diamond', color: '#fde047', delay: 0.05 },
  { id: 6, dx: 98, peakY: -102, fallY: 58, rot: 290, rotY: 480, w: 9, h: 5, shape: 'ribbon', color: '#f59e0b', delay: 0.02 },
  { id: 7, dx: -116, peakY: -72, fallY: 84, rot: -190, rotY: 540, w: 8, h: 4, shape: 'ribbon', color: '#fef9c3', delay: 0.04 },
  { id: 8, dx: 114, peakY: -68, fallY: 86, rot: 230, rotY: 540, w: 8, h: 4, shape: 'ribbon', color: '#fde68a', delay: 0.03 },
  { id: 9, dx: -52, peakY: -96, fallY: 104, rot: 310, rotY: 660, w: 8, h: 8, shape: 'star', color: '#fde047', delay: 0.06 },
  { id: 10, dx: 54, peakY: -92, fallY: 106, rot: -330, rotY: 660, w: 8, h: 8, shape: 'star', color: '#fffbeb', delay: 0.05 },
  { id: 11, dx: -82, peakY: -54, fallY: 98, rot: 175, rotY: 420, w: 7, h: 5, shape: 'ribbon', color: '#fb923c', delay: 0.07 },
  { id: 12, dx: 84, peakY: -52, fallY: 96, rot: -185, rotY: 420, w: 7, h: 5, shape: 'ribbon', color: '#fbbf24', delay: 0.06 },
  { id: 13, dx: -18, peakY: -122, fallY: 110, rot: 255, rotY: 500, w: 6, h: 6, shape: 'diamond', color: '#fef08a', delay: 0.08 },
  { id: 14, dx: 20, peakY: -118, fallY: 112, rot: -275, rotY: 500, w: 6, h: 6, shape: 'diamond', color: '#f59e0b', delay: 0.07 },
] as const;

const GoldFrameFireworks: React.FC<{ burst: GoldBurstEvent | null }> = ({ burst }) => {
  const prefersReducedMotion = useReducedMotion();

  if (!burst || burst.origins.length === 0) return null;
  const origins = burst.origins.slice(0, 6);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
    >
      <AnimatePresence>
        <div key={burst.id} className="relative w-full h-full">
          {origins.map((origin, oIdx) => {
            const { xPct, yPct } = getCellStageCoords(origin.col, origin.row);
            const staggerDelay = oIdx * 0.04;

            if (prefersReducedMotion) {
              return (
                <div
                  key={`${burst.id}-${origin.col}-${origin.row}`}
                  style={{ left: `${xPct}%`, top: `${yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-[7cqw] h-[7cqw] rounded-full bg-yellow-300/40 ring-2 ring-yellow-200/80"
                />
              );
            }

            return (
              <div
                key={`${burst.id}-${origin.col}-${origin.row}`}
                style={{ left: `${xPct}%`, top: `${yPct}%` }}
                className="absolute"
              >
                <motion.div
                  initial={{ scale: 0.2, opacity: 0.95 }}
                  animate={{ scale: 2.3, opacity: 0 }}
                  transition={{ duration: 0.48, delay: staggerDelay, ease: 'easeOut' }}
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,251,235,0.95) 0%, rgba(253,224,71,0.7) 42%, rgba(245,158,11,0) 75%)',
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-[5.5cqw] h-[5.5cqw] rounded-full"
                />

                <motion.div
                  initial={{ scale: 0.25, opacity: 0.95 }}
                  animate={{ scale: 2.8, opacity: 0 }}
                  transition={{ duration: 0.58, delay: staggerDelay, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-[4.4cqw] h-[4.4cqw] rounded-full border-2 border-yellow-200 shadow-[0_0_16px_rgba(253,224,71,0.95)]"
                />

                {FIREWORK_RAYS.map((ray) => (
                  <motion.span
                    key={ray.id}
                    initial={{ x: 0, y: 0, scaleX: 0.3, opacity: 1 }}
                    animate={{
                      x: [0, ray.tx * 0.82, ray.tx],
                      y: [0, ray.ty * 0.82, ray.ty],
                      scaleX: [0.3, 1.3, 0.4],
                      opacity: [1, 1, 0],
                    }}
                    transition={{
                      duration: 0.62,
                      delay: staggerDelay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      width: `${ray.length}px`,
                      height: '2.5px',
                      rotate: `${ray.angleDeg}deg`,
                      background: `linear-gradient(90deg, rgba(255,251,235,0) 0%, ${ray.color} 65%, #ffffff 100%)`,
                      boxShadow: `0 0 8px ${ray.color}`,
                    }}
                    className="absolute -left-2 -top-[1px] rounded-full origin-center"
                  />
                ))}

                {CONFETTI_PIECES.map((piece) => (
                  <motion.span
                    key={piece.id}
                    initial={{
                      x: 0,
                      y: 0,
                      scale: 0.35,
                      rotate: 0,
                      rotateY: 0,
                      opacity: 0,
                    }}
                    animate={{
                      x: [0, piece.dx * 0.55, piece.dx * 0.9, piece.dx],
                      y: [0, piece.peakY, piece.fallY * 0.55, piece.fallY],
                      scale: [0.35, 1.15, 0.95, 0.65],
                      rotate: [0, piece.rot * 0.45, piece.rot * 0.85, piece.rot],
                      rotateY: [0, piece.rotY * 0.45, piece.rotY * 0.85, piece.rotY],
                      opacity: [0, 1, 0.9, 0],
                    }}
                    transition={{
                      duration: 0.98,
                      delay: staggerDelay + piece.delay,
                      times: [0, 0.35, 0.78, 1],
                      ease: 'easeOut',
                    }}
                    style={{
                      width: `${piece.w}px`,
                      height: `${piece.h}px`,
                      backgroundColor: piece.color,
                      boxShadow: '0 0 8px rgba(253, 224, 71, 0.85)',
                      clipPath:
                        piece.shape === 'star'
                          ? 'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)'
                          : piece.shape === 'diamond'
                          ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
                          : undefined,
                      borderRadius: piece.shape === 'ribbon' ? '1.5px' : undefined,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                  />
                ))}
              </div>
            );
          })}
        </div>
      </AnimatePresence>
    </div>
  );
};

// ============================================================================
// 9. BIG WIN BANNER (Cowboy Hat & Wooden Plaque Pop-Up)
// ============================================================================

const TITLE_3D_DEPTH_LAYERS = [
  { dx: 0, dy: 14, color: '#240601' },
  { dx: 0, dy: 12, color: '#380a01' },
  { dx: 0, dy: 10, color: '#4d1002' },
  { dx: 0, dy: 8, color: '#641703' },
  { dx: 0, dy: 6, color: '#7d2004' },
  { dx: 0, dy: 4, color: '#942c06' },
  { dx: 0, dy: 2, color: '#aa3a09' },
] as const;

const PAYOUT_3D_DEPTH_LAYERS = [
  { dx: 0, dy: 18, color: '#2b0401' },
  { dx: 0, dy: 16, color: '#430701' },
  { dx: 0, dy: 14, color: '#5c0c02' },
  { dx: 0, dy: 12, color: '#751303' },
  { dx: 0, dy: 10, color: '#8f1e04' },
  { dx: 0, dy: 8, color: '#a82d06' },
  { dx: 0, dy: 6, color: '#bf4308' },
  { dx: 0, dy: 4, color: '#d45f0a' },
  { dx: 0, dy: 2, color: '#e2810c' },
] as const;

const BigWinBanner: React.FC<{
  visible: boolean;
  tier: BigWinTier | null;
  amount: number;
  isJackpot?: boolean;
  onTapDismiss?: () => void;
}> = ({ visible, tier, amount, isJackpot = false, onTapDismiss }) => {
  const prefersReducedMotion = useReducedMotion();
  const [displayAmount, setDisplayAmount] = useState(amount);

  useEffect(() => {
    if (!visible || amount <= 0) {
      setDisplayAmount(0);
      return;
    }
    if (prefersReducedMotion) {
      setDisplayAmount(amount);
      return;
    }

    let rafId = 0;
    const durationMs = 680;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayAmount(Math.round(amount * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible, amount, prefersReducedMotion]);

  const title =
    tier === 'super'
      ? 'SUPER MEGA WIN'
      : tier === 'mega'
      ? 'MEGA WIN'
      : 'BIG WIN';

  const formattedAmount = formatRp(displayAmount);
  const titleFontSize =
    tier === 'super' ? 92 : tier === 'mega' ? 124 : 142;
  const amountFontSize =
    formattedAmount.length >= 11
      ? 120
      : formattedAmount.length >= 9
      ? 140
      : formattedAmount.length >= 7
      ? 162
      : 184;

  return (
    <AnimatePresence>
      {visible && tier && amount > 0 && (
        <motion.div
          key={`${tier}-${amount}`}
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.55, y: 24 }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, scale: [0.55, 1.07, 1], y: 0 }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.85, y: -16 }
          }
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => {
            setDisplayAmount(amount);
            onTapDismiss?.();
          }}
          className="pointer-events-auto cursor-pointer absolute inset-0 z-40 flex items-center justify-center"
        >
          <div className="absolute inset-0 bg-black/48 backdrop-blur-[1.5px]" />

          <div
            className="absolute w-[44cqw] h-[44cqw] rounded-full blur-2xl opacity-85"
            style={{
              background:
                tier === 'super'
                  ? 'radial-gradient(circle, rgba(254,240,138,0.88) 0%, rgba(234,88,12,0.52) 48%, transparent 74%)'
                  : 'radial-gradient(circle, rgba(253,224,71,0.78) 0%, rgba(217,119,6,0.42) 50%, transparent 74%)',
            }}
          />

          <div
            className={`relative aspect-[1240/1269] drop-shadow-[0_18px_36px_rgba(0,0,0,0.88)] ${
              isJackpot
                ? 'w-[32.5cqw] max-w-[78%] translate-y-[3.2cqw]'
                : 'w-[36cqw] max-w-[82%]'
            }`}
          >
            <GameAssetImg
              assetId="BIG_WIN_BOARD"
              alt={title}
              className="w-full h-full object-contain select-none"
            />

            {!prefersReducedMotion && (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
                style={{
                  left: '16%',
                  top: '48%',
                  width: '68%',
                  height: '33%',
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(255,250,205,0.45) 0deg 10deg, transparent 10deg 26deg)',
                  maskImage:
                    'radial-gradient(ellipse at center, black 18%, transparent 72%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse at center, black 18%, transparent 72%)',
                }}
                className="absolute mix-blend-screen pointer-events-none"
              />
            )}

            {/* 3D Extruded Arched Title ("BIG WIN" / "MEGA WIN" / "SUPER MEGA WIN") */}
            <svg
              viewBox="0 0 1000 220"
              style={{
                transform: 'perspective(900px) rotateX(6deg)',
                transformOrigin: '50% 60%',
              }}
              className="absolute left-[13%] top-[30%] w-[74%] h-[20%] overflow-visible pointer-events-none"
            >
              <defs>
                <path id="bigWinArchPath" d="M 45 162 Q 500 92 955 162" />
                <linearGradient id="woodText3DFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fff7d6" />
                  <stop offset="18%" stopColor="#fbbf24" />
                  <stop offset="52%" stopColor="#d95816" />
                  <stop offset="100%" stopColor="#7a2204" />
                </linearGradient>
                <linearGradient id="goldBevelOutline" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="35%" stopColor="#fef08a" />
                  <stop offset="75%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
                <filter id="title3DAmbient" x="-20%" y="-25%" width="140%" height="165%">
                  <feDropShadow dx="0" dy="14" stdDeviation="6" floodColor="#180400" floodOpacity="0.95" />
                </filter>
              </defs>

              <g filter="url(#title3DAmbient)">
                {TITLE_3D_DEPTH_LAYERS.map((layer, idx) => (
                  <text
                    key={idx}
                    transform={`translate(${layer.dx}, ${layer.dy})`}
                    textAnchor="middle"
                    fontFamily="var(--font-display), Georgia, serif"
                    fontWeight="900"
                    fontSize={titleFontSize}
                    letterSpacing="4"
                    fill={layer.color}
                    stroke={layer.color}
                    strokeWidth="22"
                    strokeLinejoin="round"
                  >
                    <textPath href="#bigWinArchPath" startOffset="50%">
                      {title}
                    </textPath>
                  </text>
                ))}

                <text
                  textAnchor="middle"
                  fontFamily="var(--font-display), Georgia, serif"
                  fontWeight="900"
                  fontSize={titleFontSize}
                  letterSpacing="4"
                  fill="none"
                  stroke="url(#goldBevelOutline)"
                  strokeWidth="22"
                  strokeLinejoin="round"
                >
                  <textPath href="#bigWinArchPath" startOffset="50%">
                    {title}
                  </textPath>
                </text>

                <text
                  textAnchor="middle"
                  fontFamily="var(--font-display), Georgia, serif"
                  fontWeight="900"
                  fontSize={titleFontSize}
                  letterSpacing="4"
                  fill="none"
                  stroke="#3b1103"
                  strokeWidth="9"
                  strokeLinejoin="round"
                >
                  <textPath href="#bigWinArchPath" startOffset="50%">
                    {title}
                  </textPath>
                </text>

                <text
                  textAnchor="middle"
                  fontFamily="var(--font-display), Georgia, serif"
                  fontWeight="900"
                  fontSize={titleFontSize}
                  letterSpacing="4"
                  fill="url(#woodText3DFill)"
                >
                  <textPath href="#bigWinArchPath" startOffset="50%">
                    {title}
                  </textPath>
                </text>
              </g>
            </svg>

            {/* 3D Extruded Metallic Gold Payout Amount */}
            <svg
              viewBox="0 0 960 250"
              style={{
                transform: 'perspective(900px) rotateX(6deg)',
                transformOrigin: '50% 50%',
              }}
              className="absolute left-[13%] top-[52%] w-[74%] h-[24%] overflow-visible pointer-events-none"
            >
              <defs>
                <linearGradient id="payoutGold3DFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="22%" stopColor="#fef9c3" />
                  <stop offset="48%" stopColor="#fde047" />
                  <stop offset="76%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
                <linearGradient id="payoutGoldRim" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fffbeb" />
                  <stop offset="45%" stopColor="#fde047" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
                <filter id="payout3DGlow" x="-20%" y="-25%" width="140%" height="165%">
                  <feDropShadow dx="0" dy="16" stdDeviation="6" floodColor="#1c0400" floodOpacity="0.96" />
                  <feDropShadow dx="0" dy="0" stdDeviation="12" floodColor="#fde047" floodOpacity="0.58" />
                </filter>
              </defs>

              <g filter="url(#payout3DGlow)">
                {PAYOUT_3D_DEPTH_LAYERS.map((layer, idx) => (
                  <text
                    key={idx}
                    x={480 + layer.dx}
                    y={175 + layer.dy}
                    textAnchor="middle"
                    fontFamily="var(--font-display), Georgia, serif"
                    fontWeight="900"
                    fontSize={amountFontSize}
                    fill={layer.color}
                    stroke={layer.color}
                    strokeWidth="24"
                    strokeLinejoin="round"
                  >
                    {formattedAmount}
                  </text>
                ))}

                <text
                  x="480"
                  y="175"
                  textAnchor="middle"
                  fontFamily="var(--font-display), Georgia, serif"
                  fontWeight="900"
                  fontSize={amountFontSize}
                  fill="none"
                  stroke="url(#payoutGoldRim)"
                  strokeWidth="24"
                  strokeLinejoin="round"
                >
                  {formattedAmount}
                </text>

                <text
                  x="480"
                  y="175"
                  textAnchor="middle"
                  fontFamily="var(--font-display), Georgia, serif"
                  fontWeight="900"
                  fontSize={amountFontSize}
                  fill="none"
                  stroke="#5e0c02"
                  strokeWidth="12"
                  strokeLinejoin="round"
                >
                  {formattedAmount}
                </text>

                <text
                  x="480"
                  y="175"
                  textAnchor="middle"
                  fontFamily="var(--font-display), Georgia, serif"
                  fontWeight="900"
                  fontSize={amountFontSize}
                  fill="url(#payoutGold3DFill)"
                >
                  {formattedAmount}
                </text>

                <text
                  x="480"
                  y="173"
                  textAnchor="middle"
                  fontFamily="var(--font-display), Georgia, serif"
                  fontWeight="900"
                  fontSize={amountFontSize}
                  fill="none"
                  stroke="rgba(255,255,255,0.55)"
                  strokeWidth="2"
                >
                  {formattedAmount}
                </text>
              </g>
            </svg>

            <div className="absolute -bottom-[6%] left-1/2 -translate-x-1/2 text-[1.05cqw] font-bold tracking-[0.18em] uppercase text-yellow-200/90 whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
              Ketuk Layar Untuk Lanjut
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// ============================================================================
// 10. WIN BREAKDOWN BOARD COMPONENT (Expandable & Scrollable)
// ============================================================================

const WinBreakdownBoard: React.FC<{
  entries: WinBreakdownEntry[];
  totalWin: number;
  expanded: boolean;
  onToggleExpand: () => void;
}> = ({ entries, totalWin, expanded, onToggleExpand }) => {
  if (entries.length === 0) {
    return null;
  }

  const hasMultiple = entries.length > 1;

  if (expanded) {
    return (
      <div
        style={{
          left: '8.7%',
          top: '37.2%',
          width: '23.2%',
          height: '40.5%',
        }}
        className="absolute z-40 rounded-xl border-2 border-amber-400/90 wood-panel p-2.5 flex flex-col gap-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.92)] transition-all duration-200"
      >
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-amber-500/30 shrink-0">
          <div className="min-w-0">
            <div className="font-display font-extrabold text-[clamp(10px,0.95vw,15px)] text-yellow-200 truncate">
              Rincian Kemenangan
            </div>
            <div className="text-[clamp(8px,0.7vw,11px)] text-amber-200/75 tabular-nums">
              {entries.length} kombinasi menang
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onToggleExpand();
            }}
            aria-label="Perkecil papan rincian kemenangan"
            title="Perkecil"
            className="p-1.5 rounded-lg border border-amber-500/45 bg-black/40 hover:bg-amber-900/60 text-yellow-200 transition-colors cursor-pointer shrink-0"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto wood-scroll pr-1 space-y-1.5">
          {entries.map((item) => {
            const symDef = SYMBOL_DEFINITIONS[item.detail.symbol];
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-black/45 border border-amber-500/20"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-[clamp(22px,2vw,34px)] h-[clamp(22px,2vw,34px)] shrink-0">
                    <SymbolArt symbol={item.detail.symbol} compact />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[clamp(9px,0.78vw,13px)] font-bold text-amber-100 truncate">
                      {symDef.name}
                    </div>
                    <div className="text-[clamp(8px,0.68vw,11px)] text-amber-300/85 tabular-nums whitespace-nowrap">
                      {item.detail.reelCount}x · {item.detail.ways} cara ·{' '}
                      <span className="text-yellow-300 font-bold">
                        T{item.cascadeStep} (x{item.multiplier})
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-[clamp(9px,0.85vw,14px)] font-black text-yellow-300 tabular-nums whitespace-nowrap shrink-0">
                  {formatRp(item.payout)}
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-1.5 border-t border-amber-500/30 flex items-center justify-between text-[clamp(9px,0.82vw,13px)] shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onToggleExpand();
            }}
            className="inline-flex items-center gap-1 text-amber-200/85 hover:text-yellow-200 font-semibold cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            Tutup
          </button>
          <div className="font-display font-black text-yellow-300 tabular-nums">
            Total: {formatRp(totalWin)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        left: '8.7%',
        top: '44.6%',
        width: '10.7%',
        height: '22.9%',
      }}
      className="absolute z-20 p-[0.55%] flex flex-col overflow-hidden"
    >
      <div className="w-full h-full rounded bg-black/60 border border-amber-500/25 p-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-1 pb-0.5 mb-0.5 border-b border-amber-500/25 shrink-0">
          <span className="text-[clamp(7px,0.64vw,11px)] font-bold text-amber-200/90 tabular-nums truncate">
            {entries.length} Menang
          </span>
          {hasMultiple && (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onToggleExpand();
              }}
              aria-label="Perluas papan rincian kemenangan"
              title="Perluas untuk melihat semua rincian"
              className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500/45 text-yellow-200 text-[clamp(7px,0.6vw,10px)] font-bold transition-colors cursor-pointer shrink-0"
            >
              <Maximize2 className="w-2.5 h-2.5" />
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto wood-scroll space-y-1 pr-0.5">
          {entries.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-1 px-1 py-0.5 rounded bg-amber-950/75"
            >
              <div className="flex items-center gap-1 min-w-0">
                <div className="w-[clamp(13px,1.25vw,22px)] h-[clamp(13px,1.25vw,22px)] shrink-0">
                  <SymbolArt symbol={item.detail.symbol} compact />
                </div>
                <span className="text-[clamp(7px,0.65vw,11px)] font-bold text-amber-100 tabular-nums whitespace-nowrap">
                  {item.detail.ways}x
                  <span className="text-amber-300/80 ml-0.5">
                    ·x{item.multiplier}
                  </span>
                </span>
              </div>
              <span className="text-[clamp(7px,0.68vw,11px)] font-extrabold text-yellow-300 tabular-nums truncate">
                {formatRp(item.payout)}
              </span>
            </div>
          ))}
        </div>

        {hasMultiple && (
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onToggleExpand();
            }}
            className="mt-0.5 pt-0.5 border-t border-amber-500/20 flex items-center justify-center gap-0.5 text-[clamp(7px,0.62vw,10px)] font-bold text-yellow-200/90 hover:text-yellow-100 transition-colors cursor-pointer shrink-0"
          >
            <span>Lihat Semua</span>
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 11. MODALS (Buy Free Spins, Menu/Paytable/Symbols, Free Spins Banner)
// ============================================================================

const BuyFreeSpinsModal: React.FC<{
  open: boolean;
  cost: number;
  balance: number;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, cost, balance, onConfirm, onCancel }) => {
  if (!open) return null;
  const canAfford = balance >= cost;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border-2 border-amber-400 wood-panel p-6 text-center shadow-2xl">
        <div className="flex justify-center mb-3">
          <div className="w-20 h-20">
            <SymbolArt symbol="SCATTER" />
          </div>
        </div>
        <h2 className="font-display text-2xl font-black text-emboss-gold tracking-wide">
          BELI FREE SPINS
        </h2>
        <p className="mt-2 text-sm text-amber-100/90 leading-relaxed">
          Langsung picu <strong>10 Free Spins</strong> dengan penggali awal <strong>x8</strong> dan kesempatan simbol berbingkai emas menjadi Wild!
        </p>

        <div className="mt-4 py-3 px-4 rounded-xl bg-black/45 border border-amber-500/40">
          <div className="text-xs text-amber-300/80 uppercase tracking-wider">Harga Fitur</div>
          <div className="font-display text-2xl font-black text-yellow-300 tabular-nums mt-0.5">
            {formatRp(cost)}
          </div>
          {!canAfford && (
            <div className="text-xs text-red-400 mt-1 font-semibold">
              Saldo tidak cukup. Isi ulang saldo demo lewat menu.
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-xl border border-amber-600/60 bg-amber-950/70 hover:bg-amber-900/80 text-amber-100 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!canAfford}
            onClick={onConfirm}
            className="flex-1 py-2.5 px-4 rounded-xl border border-yellow-200 bg-gradient-to-b from-yellow-400 via-amber-500 to-amber-700 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-amber-950 font-black text-sm shadow-lg transition-all cursor-pointer whitespace-nowrap"
          >
            Beli Sekarang
          </button>
        </div>
      </div>
    </div>
  );
};

const MenuModal: React.FC<{
  open: boolean;
  initialTab?: 'paytable' | 'rules' | 'history' | 'symbols';
  muted: boolean;
  balance: number;
  history: SpinHistoryItem[];
  betLevelIdx: number;
  betLevel: number;
  totalBet: number;
  canChangeBet: boolean;
  onChangeBetLevel: (nextIdx: number) => void;
  onToggleMute: () => void;
  onTopUp: (amount: number) => void;
  onClose: () => void;
}> = ({
  open,
  initialTab = 'paytable',
  muted,
  balance,
  history,
  betLevelIdx,
  betLevel,
  totalBet,
  canChangeBet,
  onChangeBetLevel,
  onToggleMute,
  onTopUp,
  onClose,
}) => {
  const [tab, setTab] = useState<'paytable' | 'rules' | 'history' | 'symbols'>(initialTab);
  const [ikEndpointInput, setIkEndpointInput] = useState<string>(() =>
    getImageKitEndpoint()
  );
  const [assetInputs, setAssetInputs] = useState<Partial<Record<VisualAssetId, string>>>(() =>
    getCustomVisualAssets()
  );
  const [copiedFilenames, setCopiedFilenames] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const displaySymbols: SymbolId[] = ['REVOLVER', 'OUTLAW', 'FLASK', 'HAT', 'A', 'K', 'Q', 'J'];
  const allSymbolIds: SymbolId[] = ['WILD', 'SCATTER', ...displaySymbols];

  const handleCopyFileList = () => {
    const names = (Object.keys(VISUAL_ASSET_REGISTRY) as VisualAssetId[])
      .map((id) => VISUAL_ASSET_REGISTRY[id].ikPath)
      .join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(names).catch(() => {});
    }
    setCopiedFilenames(true);
    setTimeout(() => setCopiedFilenames(false), 1800);
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[88%] flex flex-col rounded-2xl border-2 border-amber-400 wood-panel shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/30 bg-black/35">
          <h2 className="font-display text-lg sm:text-xl font-black text-emboss-gold">
            Bounty Gold Showdown
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-950/70 hover:bg-amber-900/70 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
            >
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-yellow-300" />}
              {muted ? 'Suara Mati' : 'Suara Aktif'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Menu"
              className="p-1.5 rounded-lg border border-amber-500/40 bg-amber-950/70 hover:bg-amber-900/70 text-amber-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 bg-black/25 border-b border-amber-500/20">
          <button
            type="button"
            onClick={() => setTab('paytable')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'paytable'
                ? 'bg-amber-500 text-amber-950'
                : 'bg-amber-950/60 text-amber-200 hover:bg-amber-900/60'
            }`}
          >
            Tabel Pembayaran
          </button>
          <button
            type="button"
            onClick={() => setTab('rules')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'rules'
                ? 'bg-amber-500 text-amber-950'
                : 'bg-amber-950/60 text-amber-200 hover:bg-amber-900/60'
            }`}
          >
            Aturan & Fitur
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'history'
                ? 'bg-amber-500 text-amber-950'
                : 'bg-amber-950/60 text-amber-200 hover:bg-amber-900/60'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Riwayat ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('symbols')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'symbols'
                ? 'bg-amber-500 text-amber-950'
                : 'bg-amber-950/60 text-amber-200 hover:bg-amber-900/60'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Link ImageKit
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'paytable' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-black/45 border border-amber-400/40">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-amber-300/80 font-bold">
                    Tabel Pembayaran Dinamis
                  </div>
                  <div className="text-xs text-amber-100/85 mt-0.5">
                    Nilai per cara menang (pengali dasar <strong className="text-yellow-300">x1</strong>, berlipat hingga <strong className="text-yellow-300">x1024</strong> saat tumble).
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canChangeBet || betLevelIdx <= 0}
                    onClick={() => onChangeBetLevel(Math.max(0, betLevelIdx - 1))}
                    aria-label="Kurangi Level Taruhan"
                    className="p-1.5 rounded-lg border border-amber-500/45 bg-amber-950/80 hover:bg-amber-800/80 disabled:opacity-40 disabled:cursor-not-allowed text-amber-100 transition-colors cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="min-w-[132px] px-3 py-1 rounded-lg bg-black/50 border border-amber-500/35 text-center tabular-nums">
                    <div className="text-[10px] text-amber-300/80 uppercase tracking-wide font-semibold">
                      Taruhan Level {betLevel}
                    </div>
                    <div className="text-sm font-black text-yellow-300">
                      {formatRp(totalBet)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canChangeBet || betLevelIdx >= BET_LEVELS.length - 1}
                    onClick={() => onChangeBetLevel(Math.min(BET_LEVELS.length - 1, betLevelIdx + 1))}
                    aria-label="Tambah Level Taruhan"
                    className="p-1.5 rounded-lg border border-amber-500/45 bg-amber-950/80 hover:bg-amber-800/80 disabled:opacity-40 disabled:cursor-not-allowed text-amber-100 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-black/35 border border-amber-500/30">
                  <div className="w-16 h-16 shrink-0">
                    <SymbolArt symbol="WILD" />
                  </div>
                  <div>
                    <div className="font-display font-bold text-yellow-300 text-sm">WILD (Cowgirl)</div>
                    <p className="text-xs text-amber-100/80 mt-0.5">
                      Menggantikan semua simbol kecuali Scatter. Tercipta juga dari simbol berbingkai emas yang menang!
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-black/35 border border-amber-500/30">
                  <div className="w-16 h-16 shrink-0">
                    <SymbolArt symbol="SCATTER" />
                  </div>
                  <div>
                    <div className="font-display font-bold text-yellow-300 text-sm">SCATTER (Emas)</div>
                    <p className="text-xs text-amber-100/80 mt-0.5">
                      3 Scatter memicu 10 Free Spins (+2 putaran gratis untuk setiap Scatter tambahan).
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {displaySymbols.map((symId) => {
                  const def = SYMBOL_DEFINITIONS[symId];
                  const matchCounts = [6, 5, 4, 3] as const;
                  return (
                    <div
                      key={symId}
                      className="flex flex-col items-center p-2.5 rounded-xl bg-black/35 border border-amber-500/25"
                    >
                      <div className="w-14 h-14">
                        <SymbolArt symbol={symId} />
                      </div>
                      <div className="text-xs font-bold text-amber-200 mt-1 text-center">{def.name}</div>
                      <div className="mt-1.5 w-full space-y-0.5 text-[11px] tabular-nums text-amber-100/85">
                        {matchCounts.map((count) => {
                          const scaledPayout = def.payouts[count] * betLevel;
                          return (
                            <div key={count} className="flex justify-between items-center gap-1">
                              <span className="text-amber-300/80 font-semibold">{count}x</span>
                              <span className={count === 6 ? 'text-yellow-300 font-bold' : 'font-semibold'}>
                                {formatRp(scaledPayout)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'rules' && (
            <div className="space-y-3 text-sm text-amber-100/90 leading-relaxed">
              <div className="p-3.5 rounded-xl bg-black/35 border border-amber-500/25">
                <h3 className="font-display font-bold text-yellow-300 mb-1">3.600 Cara Menang (3-4-5-5-4-3)</h3>
                <p className="text-xs text-amber-100/80">
                  Kombinasi menang dihitung dari gulungan paling kiri ke kanan pada minimal 3 gulungan berurutan tanpa memperhatikan posisi baris.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-black/35 border border-amber-500/25">
                <h3 className="font-display font-bold text-yellow-300 mb-1">Penggali Berlipat Hingga x1024</h3>
                <p className="text-xs text-amber-100/80">
                  Setiap kemenangan memicu efek runtuh (Tumble) dan menggandakan pengali secara berurutan:{' '}
                  <span className="text-yellow-300 font-semibold">
                    {MULTIPLIER_LADDER.map((m) => `x${m}`).join(' → ')}
                  </span>.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-black/35 border border-amber-500/25">
                <h3 className="font-display font-bold text-yellow-300 mb-1">Simbol Berbingkai Emas</h3>
                <p className="text-xs text-amber-100/80">
                  Simbol pada gulungan 3 dan 4 dapat mendarat dengan bingkai emas. Bila ikut menang, simbol tersebut berubah menjadi WILD pada runtuhan berikutnya!
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-black/35 border border-amber-500/25">
                <h3 className="font-display font-bold text-yellow-300 mb-1">Kontrol Keyboard</h3>
                <p className="text-xs text-amber-100/80">
                  Tekan <strong>Spasi</strong> untuk memutar gulungan secara cepat, atau tekan <strong>M</strong> untuk membisukan / mengaktifkan suara.
                </p>
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-2">
              {history.length === 0 ? (
                <div className="py-10 text-center text-sm text-amber-200/60">
                  Belum ada riwayat putaran. Tekan tombol Putar untuk memulai!
                </div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-black/35 border border-amber-500/20 text-xs tabular-nums"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`font-bold ${item.isFreeSpin ? 'text-yellow-300' : 'text-amber-200'}`}>
                        {item.isFreeSpin ? 'Free Spin' : 'Putaran Reguler'}
                      </span>
                      <span className="text-amber-200/50">·</span>
                      <span className="text-amber-100/75">Taruhan {formatRp(item.bet)}</span>
                      {item.cascades > 0 && (
                        <>
                          <span className="text-amber-200/50">·</span>
                          <span className="text-orange-300">{item.cascades}x Tumble (x{item.maxMultiplier})</span>
                        </>
                      )}
                    </div>
                    <div className={`font-bold ${item.totalWin > 0 ? 'text-emerald-400' : 'text-amber-200/50'}`}>
                      {item.totalWin > 0 ? `+${formatRp(item.totalWin)}` : 'Rp0'}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'symbols' && (
            <div className="space-y-4">
              {/* Global ImageKit Endpoint / Folder URL */}
              <div className="p-3.5 rounded-xl bg-black/50 border border-amber-400/45 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-yellow-300">
                      <Link2 className="w-3.5 h-3.5" />
                      Base URL Folder ImageKit (Semua Tampilan Otomatis)
                    </div>
                    <p className="text-[11px] text-amber-100/80 mt-0.5">
                      Tempel endpoint ImageKit Anda (contoh: <code className="text-amber-200">https://ik.imagekit.io/id_anda/bounty-gold</code>) untuk memuat seluruh panggung, papan, &amp; simbol via ImageKit dengan optimasi <code className="text-yellow-300">?tr=f-auto,q-90</code>.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyFileList}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-500/45 bg-amber-950/80 hover:bg-amber-800/80 text-[11px] font-bold text-amber-100 cursor-pointer whitespace-nowrap"
                    >
                      {copiedFilenames ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedFilenames ? 'Tersalin!' : 'Salin Daftar File'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetAllVisualAssets();
                        setIkEndpointInput('');
                        setAssetInputs({});
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-amber-500/45 bg-amber-950/80 hover:bg-amber-800/80 text-[11px] font-bold text-amber-100 cursor-pointer whitespace-nowrap"
                    >
                      Reset Default
                    </button>
                  </div>
                </div>
                <input
                  type="url"
                  value={ikEndpointInput}
                  placeholder="https://ik.imagekit.io/your_imagekit_id/bounty-gold"
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setIkEndpointInput(nextVal);
                    setImageKitEndpoint(nextVal);
                  }}
                  className="w-full px-3 py-1.5 rounded-lg bg-black/60 border border-amber-500/40 text-xs text-amber-100 placeholder:text-amber-200/40 focus:outline-none focus:border-yellow-300"
                />
              </div>

              {/* Scene & Board Visuals */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300/85">
                  Tampilan Panggung &amp; Papan (ImageKit Link per Aset)
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {SCENE_ASSET_IDS.map((assetId) => {
                    const entry = VISUAL_ASSET_REGISTRY[assetId];
                    const val = assetInputs[assetId] ?? '';
                    const activePlaceholder =
                      buildImageKitUrl(ikEndpointInput, entry.ikPath, entry.ikTransform) ??
                      `https://ik.imagekit.io/your_id/${entry.ikPath}`;
                    return (
                      <div
                        key={assetId}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-black/35 border border-amber-500/25"
                      >
                        <div className="w-16 h-11 shrink-0 rounded-lg bg-black/50 p-1 border border-amber-500/25 flex items-center justify-center overflow-hidden">
                          <GameAssetImg
                            assetId={assetId}
                            alt={entry.alt}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-yellow-300 truncate">
                              {entry.label}
                            </span>
                            <span className="text-[10px] text-amber-200/70 truncate">
                              file: {entry.ikPath}
                            </span>
                          </div>
                          <input
                            type="url"
                            value={val}
                            placeholder={activePlaceholder}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setAssetInputs((prev) => ({
                                ...prev,
                                [assetId]: nextVal,
                              }));
                              setCustomVisualAsset(assetId, nextVal);
                            }}
                            className="mt-1 w-full px-2.5 py-1 rounded-lg bg-black/55 border border-amber-500/35 text-[11px] text-amber-100 placeholder:text-amber-200/40 focus:outline-none focus:border-yellow-300"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Symbol Visuals */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300/85">
                  Tampilan Simbol Gulungan (ImageKit Link per Simbol)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {allSymbolIds.map((symId) => {
                    const entry = VISUAL_ASSET_REGISTRY[symId];
                    const val = assetInputs[symId] ?? '';
                    const activePlaceholder =
                      buildImageKitUrl(ikEndpointInput, entry.ikPath, entry.ikTransform) ??
                      `https://ik.imagekit.io/your_id/${entry.ikPath}`;
                    return (
                      <div
                        key={symId}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-black/35 border border-amber-500/25"
                      >
                        <div className="w-12 h-12 shrink-0 rounded-lg bg-black/45 p-1 border border-amber-500/25 flex items-center justify-center">
                          <SymbolArt symbol={symId} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-yellow-300 truncate">
                              {symId}
                            </span>
                            <span className="text-[10px] text-amber-200/70 truncate">
                              {entry.ikPath}
                            </span>
                          </div>
                          <input
                            type="url"
                            value={val}
                            placeholder={activePlaceholder}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setAssetInputs((prev) => ({
                                ...prev,
                                [symId]: nextVal,
                              }));
                              setCustomVisualAsset(symId, nextVal);
                            }}
                            className="mt-1 w-full px-2.5 py-1 rounded-lg bg-black/55 border border-amber-500/35 text-[11px] text-amber-100 placeholder:text-amber-200/40 focus:outline-none focus:border-yellow-300"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-amber-500/30 bg-black/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-100">
            <Coins className="w-4 h-4 text-yellow-300" />
            <span>Saldo Virtual:</span>
            <strong className="text-yellow-300 text-sm tabular-nums">{formatRp(balance)}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onTopUp(10000)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              +Rp10.000 Demo
            </button>
            <button
              type="button"
              onClick={() => onTopUp(100000)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-amber-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              +Rp100.000 Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const FREE_SPIN_EMBERS = [
  { left: '8%', bottom: '4%', size: 6, dx: '18px', delay: '0s', dur: '2.9s' },
  { left: '16%', bottom: '8%', size: 4, dx: '-14px', delay: '0.5s', dur: '3.4s' },
  { left: '25%', bottom: '2%', size: 5, dx: '22px', delay: '1.1s', dur: '2.7s' },
  { left: '34%', bottom: '10%', size: 7, dx: '-18px', delay: '0.2s', dur: '3.6s' },
  { left: '43%', bottom: '3%', size: 4, dx: '12px', delay: '1.6s', dur: '3.1s' },
  { left: '52%', bottom: '6%', size: 6, dx: '-20px', delay: '0.8s', dur: '2.8s' },
  { left: '61%', bottom: '4%', size: 5, dx: '16px', delay: '1.9s', dur: '3.5s' },
  { left: '70%', bottom: '9%', size: 7, dx: '-12px', delay: '0.35s', dur: '3.0s' },
  { left: '79%', bottom: '2%', size: 4, dx: '24px', delay: '1.3s', dur: '2.6s' },
  { left: '88%', bottom: '7%', size: 6, dx: '-16px', delay: '0.95s', dur: '3.3s' },
  { left: '94%', bottom: '5%', size: 5, dx: '10px', delay: '2.1s', dur: '2.9s' },
  { left: '12%', bottom: '12%', size: 5, dx: '14px', delay: '1.75s', dur: '3.4s' },
] as const;

const FreeSpinsBannerModal: React.FC<{
  mode: 'intro' | 'summary' | null;
  spinsCount: number;
  totalWin: number;
  onAction: () => void;
}> = ({ mode, spinsCount, totalWin, onAction }) => {
  const prefersReducedMotion = useReducedMotion();
  if (!mode) return null;

  const headingText = mode === 'intro' ? 'FREE SPINS!' : 'TOTAL KEMENANGAN';

  return (
    <div
      onClick={onAction}
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-xs p-4 cursor-pointer"
    >
      {/* Dramatic Showdown Radial Backlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[58cqw] h-[58cqw] rounded-full blur-3xl opacity-85"
        style={{
          background:
            'radial-gradient(circle, rgba(254,240,138,0.55) 0%, rgba(234,88,12,0.38) 45%, transparent 74%)',
        }}
      />

      {!prefersReducedMotion && (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
          style={{
            background:
              'repeating-conic-gradient(from 0deg, rgba(253,224,71,0.22) 0deg 10deg, transparent 10deg 26deg)',
            maskImage: 'radial-gradient(circle, black 12%, transparent 66%)',
            WebkitMaskImage: 'radial-gradient(circle, black 12%, transparent 66%)',
          }}
          className="pointer-events-none absolute w-[64cqw] h-[64cqw] mix-blend-screen"
        />
      )}

      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.72, y: 20 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: [0.72, 1.05, 1], y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border-2 border-yellow-300 p-6 text-center shadow-[0_0_70px_rgba(245,158,11,0.72)] overflow-hidden cursor-default"
        style={{
          background:
            'linear-gradient(180deg, #691b06 0%, #441205 55%, #240902 100%)',
        }}
      >
        <div className="flex items-center justify-center gap-3 mb-2">
          <div className="w-16 h-16 drop-shadow-[0_0_16px_rgba(253,224,71,0.9)]">
            <SymbolArt symbol="SCATTER" />
          </div>
          {mode === 'intro' && (
            <div className="w-16 h-16 drop-shadow-[0_0_16px_rgba(251,191,36,0.9)]">
              <SymbolArt symbol="WILD" />
            </div>
          )}
        </div>

        {/* 3D Extruded SVG Heading */}
        <svg viewBox="0 0 720 110" className="w-full h-14 overflow-visible mx-auto">
          <defs>
            <linearGradient id="fsTitle3DFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="30%" stopColor="#fef08a" />
              <stop offset="70%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          {[8, 6, 4, 2].map((dy) => (
            <text
              key={dy}
              x="360"
              y={76 + dy}
              textAnchor="middle"
              fontFamily="var(--font-display), Georgia, serif"
              fontWeight="900"
              fontSize={mode === 'intro' ? 68 : 54}
              fill="#380901"
              stroke="#380901"
              strokeWidth="12"
              strokeLinejoin="round"
            >
              {headingText}
            </text>
          ))}
          <text
            x="360"
            y="76"
            textAnchor="middle"
            fontFamily="var(--font-display), Georgia, serif"
            fontWeight="900"
            fontSize={mode === 'intro' ? 68 : 54}
            fill="none"
            stroke="#fef08a"
            strokeWidth="10"
            strokeLinejoin="round"
          >
            {headingText}
          </text>
          <text
            x="360"
            y="76"
            textAnchor="middle"
            fontFamily="var(--font-display), Georgia, serif"
            fontWeight="900"
            fontSize={mode === 'intro' ? 68 : 54}
            fill="url(#fsTitle3DFill)"
          >
            {headingText}
          </text>
        </svg>

        {mode === 'intro' ? (
          <>
            <div className="mt-2 inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-black/45 border border-yellow-300/60">
              <Sparkles className="w-4 h-4 text-yellow-300" />
              <span className="font-display text-lg font-black text-yellow-300 tabular-nums">
                {spinsCount} PUTARAN GRATIS
              </span>
              <span className="text-xs font-extrabold text-amber-200 px-2 py-0.5 rounded bg-amber-600/40 border border-yellow-300/40">
                AWAL x8
              </span>
            </div>
            <p className="mt-2.5 text-amber-100/90 text-xs sm:text-sm leading-relaxed">
              Setiap runtuhan menggandakan pengali mulai dari <strong className="text-yellow-300">x8 hingga x1024</strong> dengan peluang bingkai emas lebih tinggi!
            </p>
            <button
              type="button"
              onClick={onAction}
              className="mt-5 w-full py-3 rounded-xl border-2 border-yellow-200 bg-gradient-to-b from-yellow-300 via-amber-500 to-amber-700 text-amber-950 font-display font-black text-base shadow-[0_6px_20px_rgba(245,158,11,0.55)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
            >
              MULAI FREE SPINS
            </button>
          </>
        ) : (
          <>
            <div className="mt-2 font-display text-4xl font-black text-yellow-300 tabular-nums drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]">
              {formatRp(totalWin)}
            </div>
            <p className="mt-2 text-xs text-amber-200/85">
              Selamat! Semua hadiah Free Spins telah ditambahkan ke saldo Anda.
            </p>
            <button
              type="button"
              onClick={onAction}
              className="mt-5 w-full py-3 rounded-xl border-2 border-yellow-200 bg-gradient-to-b from-yellow-300 via-amber-500 to-amber-700 text-amber-950 font-display font-black text-base shadow-[0_6px_20px_rgba(245,158,11,0.55)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
            >
              KUMPULKAN
            </button>
          </>
        )}
      </motion.div>
    </div>
  );
};

// ============================================================================
// 12. MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [balance, setBalance] = useState<number>(10000);
  const [betLevelIdx, setBetLevelIdx] = useState<number>(1);
  const [grid, setGrid] = useState<GridState>(() => createShowcaseGrid());
  const [spinningReels, setSpinningReels] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [phase, setPhase] = useState<SpinPhase>('IDLE');
  const [multiplierIdx, setMultiplierIdx] = useState<number>(0);

  const [cascadeCounter, setCascadeCounter] = useState<number>(0);
  const [lastSpinWin, setLastSpinWin] = useState<number>(0);
  const [winBreakdown, setWinBreakdown] = useState<WinBreakdownEntry[]>([]);
  const [isBreakdownExpanded, setIsBreakdownExpanded] = useState<boolean>(false);
  const [celebration, setCelebration] = useState<{
    active: boolean;
    amount: number;
    label: string;
    tier: BigWinTier | null;
  }>({
    active: false,
    amount: 0,
    label: '',
    tier: null,
  });
  const [screenShake, setScreenShake] = useState<'none' | 'mega' | 'super'>('none');
  const [jackpotSpotlight, setJackpotSpotlight] = useState<boolean>(false);
  const [goldBurst, setGoldBurst] = useState<GoldBurstEvent | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const [freeSpinsLeft, setFreeSpinsLeft] = useState<number>(0);
  const [freeSpinsTotalWin, setFreeSpinsTotalWin] = useState<number>(0);
  const [isFreeSpinsActive, setIsFreeSpinsActive] = useState<boolean>(false);
  const [freeSpinsModalMode, setFreeSpinsModalMode] = useState<
    'intro' | 'summary' | null
  >(null);
  const [pendingFreeSpinsAward, setPendingFreeSpinsAward] = useState<number>(0);

  const [autoSpinsLeft, setAutoSpinsLeft] = useState<number>(0);
  const [showAutoMenu, setShowAutoMenu] = useState<boolean>(false);
  const [turboMode, setTurboMode] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);

  const [showBuyModal, setShowBuyModal] = useState<boolean>(false);
  const [showMenuModal, setShowMenuModal] = useState<boolean>(false);
  const [menuModalTab, setMenuModalTab] = useState<
    'paytable' | 'rules' | 'history' | 'symbols'
  >('paytable');
  const [showTopMenuDropdown, setShowTopMenuDropdown] = useState<boolean>(false);
  const [tapRipples, setTapRipples] = useState<
    Array<{ id: number; xPct: number; yPct: number }>
  >([]);
  const [history, setHistory] = useState<SpinHistoryItem[]>([]);
  const [bannerStatus, setBannerStatus] = useState<string>(
    'MENGGANDAKAN SETIAP KEMENANGAN'
  );

  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  const betLevel = BET_LEVELS[betLevelIdx];
  const totalBet = betLevel * BASE_BET_UNIT;
  const buyCost = totalBet * BUY_FREE_SPINS_MULTIPLIER;

  const isBusy = phase !== 'IDLE';

  const mountedRef = useRef(true);
  const turboRef = useRef(turboMode);
  const balanceRef = useRef(balance);
  const betLevelRef = useRef(betLevel);
  const totalBetRef = useRef(totalBet);
  const isFreeSpinsRef = useRef(isFreeSpinsActive);
  const goldBurstIdRef = useRef(0);
  const goldBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quickStopRef = useRef(false);
  const activeSleepSkipRef = useRef<(() => void) | null>(null);
  const tapIdRef = useRef(0);

  const interruptibleSleep = useCallback((ms: number) => {
    return new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (activeSleepSkipRef.current === done) {
          activeSleepSkipRef.current = null;
        }
        resolve();
      };
      const timer = setTimeout(done, ms);
      activeSleepSkipRef.current = done;
    });
  }, []);

  const skipCurrentWait = useCallback(() => {
    quickStopRef.current = true;
    activeSleepSkipRef.current?.();
  }, []);

  useEffect(() => {
    const onResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    preloadAllVisualAssets();
    const onAssetsUpdated = () => preloadAllVisualAssets();
    window.addEventListener(UPDATE_EVENT, onAssetsUpdated);
    return () => window.removeEventListener(UPDATE_EVENT, onAssetsUpdated);
  }, []);

  useEffect(() => {
    turboRef.current = turboMode;
  }, [turboMode]);
  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);
  useEffect(() => {
    betLevelRef.current = betLevel;
    totalBetRef.current = totalBet;
  }, [betLevel, totalBet]);
  useEffect(() => {
    isFreeSpinsRef.current = isFreeSpinsActive;
  }, [isFreeSpinsActive]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (goldBurstTimerRef.current) {
        clearTimeout(goldBurstTimerRef.current);
      }
      activeSleepSkipRef.current?.();
    };
  }, []);

  const runSingleSpin = useCallback(
    async (options?: { isFreeSpin?: boolean; guaranteedScatters?: number }) => {
      const usingFreeSpin = options?.isFreeSpin ?? isFreeSpinsRef.current;
      const currentBet = totalBetRef.current;
      const currentLevel = betLevelRef.current;

      if (!usingFreeSpin && balanceRef.current < currentBet) {
        setAutoSpinsLeft(0);
        setBannerStatus('SALDO HABIS — KLIK SALDO UNTUK ISI ULANG');
        return;
      }

      quickStopRef.current = false;
      setShowTopMenuDropdown(false);

      if (!usingFreeSpin) {
        setBalance((prev) => prev - currentBet);
      } else {
        setFreeSpinsLeft((prev) => Math.max(0, prev - 1));
      }

      const startMultIdx = usingFreeSpin
        ? FREE_SPINS_BASE_MULTIPLIER_INDEX
        : 0;
      setMultiplierIdx(startMultIdx);
      setLastSpinWin(0);
      setWinBreakdown([]);
      setIsBreakdownExpanded(false);
      setCelebration({ active: false, amount: 0, label: '', tier: null });
      setScreenShake('none');
      setJackpotSpotlight(false);
      if (goldBurstTimerRef.current) {
        clearTimeout(goldBurstTimerRef.current);
        goldBurstTimerRef.current = null;
      }
      setGoldBurst(null);
      setBannerStatus(
        usingFreeSpin
          ? `FREE SPINS AKTIF · PENGALI AWAL x${MULTIPLIER_LADDER[startMultIdx]}`
          : 'MENGGANDAKAN SETIAP KEMENANGAN'
      );

      setPhase('SPINNING');
      soundFX.playSpinStart();
      setSpinningReels([true, true, true, true, true, true]);

      const nextGrid = generateRandomGrid(
        usingFreeSpin,
        options?.guaranteedScatters ?? 0
      );
      const spinMs = turboRef.current ? 180 : 380;
      await interruptibleSleep(spinMs);
      if (!mountedRef.current) return;

      setPhase('STOPPING');
      let scatterRunningCount = 0;

      const stopStepMs = turboRef.current ? 55 : 115;
      for (let col = 0; col < 6; col++) {
        setGrid((prev) =>
          prev.map((c, idx) => (idx === col ? nextGrid[col] : c))
        );
        setSpinningReels((prev) =>
          prev.map((s, idx) => (idx === col ? false : s))
        );

        const colScatters = nextGrid[col].filter(
          (cell) => cell.symbol === 'SCATTER'
        ).length;
        if (colScatters > 0) {
          scatterRunningCount += colScatters;
          soundFX.playScatterLand(scatterRunningCount);
        } else {
          soundFX.playReelStop(col);
        }

        if (col < 5 && !quickStopRef.current) {
          await interruptibleSleep(stopStepMs);
          if (!mountedRef.current) return;
        }
      }

      let currentGrid = nextGrid;
      let currentMultIdx = startMultIdx;
      let totalWinForSpin = 0;
      let cascadeCount = 0;

      while (mountedRef.current) {
        const multiplier = MULTIPLIER_LADDER[currentMultIdx];
        const evaluation = evaluateGridWins(
          currentGrid,
          currentLevel,
          multiplier
        );

        if (evaluation.wins.length === 0) {
          break;
        }

        cascadeCount += 1;
        setCascadeCounter((prev) => prev + 1);
        setPhase('HIGHLIGHT_WIN');

        const winKeys = new Set(
          evaluation.winningPositions.map((p) => `${p.col}-${p.row}`)
        );
        const transformKeys = new Set(
          evaluation.transformedToWildPositions.map((p) => `${p.col}-${p.row}`)
        );

        const highlightedGrid: GridState = currentGrid.map((colCells, cIdx) =>
          colCells.map((cell, rIdx) => {
            const key = `${cIdx}-${rIdx}`;
            return {
              ...cell,
              isWinning: winKeys.has(key),
              isTransformingToWild: transformKeys.has(key),
              isNew: false,
            };
          })
        );
        setGrid(highlightedGrid);

        if (transformKeys.size > 0) {
          soundFX.playWildTransform();
          goldBurstIdRef.current += 1;
          const nextBurstId = goldBurstIdRef.current;
          setGoldBurst({
            id: nextBurstId,
            origins: evaluation.transformedToWildPositions,
          });
          if (goldBurstTimerRef.current) {
            clearTimeout(goldBurstTimerRef.current);
          }
          goldBurstTimerRef.current = setTimeout(() => {
            if (!mountedRef.current) return;
            setGoldBurst((prev) => (prev?.id === nextBurstId ? null : prev));
          }, 1250);
        }
        soundFX.playWinSequence(cascadeCount, multiplier);

        totalWinForSpin += evaluation.totalStepWin;
        setLastSpinWin(totalWinForSpin);
        setBalance((prev) => prev + evaluation.totalStepWin);
        if (usingFreeSpin) {
          setFreeSpinsTotalWin((prev) => prev + evaluation.totalStepWin);
        }

        setWinBreakdown((prev) => [
          ...evaluation.wins.map((w, idx) => ({
            id: `c${cascadeCount}-w${idx}-${w.symbol}-${Date.now()}`,
            detail: w,
            payout: w.basePayout * multiplier,
            multiplier,
            cascadeStep: cascadeCount,
          })),
          ...prev,
        ]);
        setBannerStatus(
          `MENANG ${formatRp(evaluation.totalStepWin)} · PENGALI x${multiplier}!`
        );

        await sleep(turboRef.current ? 360 : 680);
        if (!mountedRef.current) return;

        setPhase('TUMBLING');
        currentGrid = applyTumbleCascade(
          highlightedGrid,
          evaluation.winningPositions,
          evaluation.transformedToWildPositions,
          usingFreeSpin
        );
        setGrid(currentGrid);

        currentMultIdx = Math.min(
          currentMultIdx + 1,
          MULTIPLIER_LADDER.length - 1
        );
        setMultiplierIdx(currentMultIdx);

        await sleep(turboRef.current ? 280 : 520);
        if (!mountedRef.current) return;
      }

      if (!mountedRef.current) return;

      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          bet: usingFreeSpin ? 0 : currentBet,
          totalWin: totalWinForSpin,
          maxMultiplier: MULTIPLIER_LADDER[currentMultIdx],
          cascades: cascadeCount,
          isFreeSpin: usingFreeSpin,
        },
        ...prev.slice(0, 29),
      ]);

      if (totalWinForSpin >= currentBet * 8) {
        const isJackpot = totalWinForSpin >= currentBet * JACKPOT_WIN_MULTIPLIER;
        const isSuperMega = totalWinForSpin >= currentBet * 30;
        const isMega = totalWinForSpin >= currentBet * 15;
        const tier: BigWinTier = isSuperMega
          ? 'super'
          : isMega
          ? 'mega'
          : 'big';
        const label = isJackpot
          ? 'JACKPOT!'
          : isSuperMega
          ? 'SUPER MEGA WIN!'
          : isMega
          ? 'MEGA WIN!'
          : 'BIG WIN!';
        setCelebration({ active: true, amount: totalWinForSpin, label, tier });
        setJackpotSpotlight(isJackpot);
        if (isJackpot) {
          setScreenShake('super');
          soundFX.playSuperMegaWinTheme();
          setTimeout(() => {
            if (mountedRef.current) soundFX.playFanfare();
          }, 260);
        } else if (isSuperMega) {
          setScreenShake('super');
          soundFX.playSuperMegaWinTheme();
        } else if (isMega) {
          setScreenShake('mega');
          soundFX.playMegaWinTheme();
        } else {
          soundFX.playFanfare();
        }
        await interruptibleSleep(
          isJackpot
            ? turboRef.current
              ? 1350
              : 2400
            : turboRef.current
            ? 1050
            : 1850
        );
        if (!mountedRef.current) return;
        setCelebration({ active: false, amount: 0, label: '', tier: null });
        setJackpotSpotlight(false);
        setScreenShake('none');
      }

      const scatters = countScatters(currentGrid);
      if (scatters >= 3 && !options?.guaranteedScatters) {
        const awarded = 10 + (scatters - 3) * 2;
        soundFX.playFanfare();
        setGrid((prev) =>
          prev.map((col) =>
            col.map((cell) =>
              cell.symbol === 'SCATTER'
                ? { ...cell, isWinning: true }
                : { ...cell, isWinning: false }
            )
          )
        );
        setBannerStatus(`3+ SCATTER! MEMICU ${awarded} FREE SPINS!`);
        await interruptibleSleep(turboRef.current ? 380 : 720);
        if (!mountedRef.current) return;
        if (usingFreeSpin) {
          setFreeSpinsLeft((prev) => prev + awarded);
          setBannerStatus(`RETRIGGER! +${awarded} FREE SPINS!`);
          await interruptibleSleep(600);
        } else {
          setAutoSpinsLeft(0);
          setPendingFreeSpinsAward(awarded);
          setFreeSpinsModalMode('intro');
          setPhase('FREE_SPINS_INTRO');
          return;
        }
      }

      setPhase('IDLE');
    },
    [interruptibleSleep]
  );

  const startFreeSpinsRound = useCallback((spinsToPlay: number) => {
    setFreeSpinsModalMode(null);
    setIsFreeSpinsActive(true);
    setFreeSpinsLeft(spinsToPlay);
    setFreeSpinsTotalWin(0);
    setMultiplierIdx(FREE_SPINS_BASE_MULTIPLIER_INDEX);
    setPhase('IDLE');
  }, []);

  useEffect(() => {
    if (phase !== 'IDLE') return;

    if (isFreeSpinsActive) {
      if (freeSpinsLeft > 0) {
        const timer = setTimeout(() => {
          runSingleSpin({ isFreeSpin: true });
        }, turboMode ? 240 : 520);
        return () => clearTimeout(timer);
      } else {
        setIsFreeSpinsActive(false);
        setFreeSpinsModalMode('summary');
        setPhase('FREE_SPINS_SUMMARY');
        soundFX.playFanfare();
      }
    } else if (autoSpinsLeft > 0) {
      if (balance < totalBet) {
        setAutoSpinsLeft(0);
        return;
      }
      const timer = setTimeout(() => {
        setAutoSpinsLeft((prev) => Math.max(0, prev - 1));
        runSingleSpin({ isFreeSpin: false });
      }, turboMode ? 220 : 480);
      return () => clearTimeout(timer);
    }
  }, [
    phase,
    isFreeSpinsActive,
    freeSpinsLeft,
    autoSpinsLeft,
    balance,
    totalBet,
    turboMode,
    runSingleSpin,
  ]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundFX.setMuted(next);
      if (!next) {
        soundFX.playClick();
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (
        (e.code === 'KeyM' || e.key.toLowerCase() === 'm') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (
        e.code === 'Space' &&
        !showBuyModal &&
        !showMenuModal &&
        !freeSpinsModalMode
      ) {
        e.preventDefault();
        if (phase === 'IDLE' && !isFreeSpinsActive) {
          runSingleSpin({ isFreeSpin: false });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    isFreeSpinsActive,
    showBuyModal,
    showMenuModal,
    freeSpinsModalMode,
    runSingleSpin,
    handleToggleMute,
  ]);

  const handleBuyFreeSpins = async () => {
    if (balance < buyCost || isBusy || isFreeSpinsActive) return;
    soundFX.playClick();
    setShowBuyModal(false);
    setBalance((prev) => prev - buyCost);
    setAutoSpinsLeft(0);

    await runSingleSpin({ isFreeSpin: false, guaranteedScatters: 3 });
    if (!mountedRef.current) return;
    soundFX.playFanfare();
    setPendingFreeSpinsAward(10);
    setFreeSpinsModalMode('intro');
    setPhase('FREE_SPINS_INTRO');
  };

  const handleResetWidget = () => {
    if (isBusy) return;
    soundFX.playClick();
    setCascadeCounter(0);
    setBetLevelIdx(1);
    setLastSpinWin(0);
    setWinBreakdown([]);
    setIsBreakdownExpanded(false);
    setBannerStatus('MENGGANDAKAN SETIAP KEMENANGAN');
  };

  const handleTopUp = (amount: number) => {
    soundFX.playWinChime(1);
    setBalance((prev) => prev + amount);
    setBannerStatus('MENGGANDAKAN SETIAP KEMENANGAN');
  };

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#140702] flex items-center justify-center select-none">
      {/* Landscape-locked viewport wrapper */}
      <div
        style={
          isPortrait
            ? {
                width: '100dvh',
                height: '100vw',
                transform: 'rotate(90deg)',
              }
            : {
                width: '100vw',
                height: '100dvh',
              }
        }
        className="relative flex items-center justify-center overflow-hidden shrink-0"
      >
        <GameAssetImg
          assetId="BG_STAGE"
          alt=""
          ariaHidden={true}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35 blur-md scale-105"
        />

        <CoinParticles
          active={celebration.active}
          amount={celebration.amount}
          label={celebration.label}
          hideCard={true}
        />

        {/* FLOATING TOP-RIGHT SOUND TOGGLE BUTTON */}
        <button
          type="button"
          onClick={handleToggleMute}
          aria-pressed={muted}
          aria-label={muted ? 'Aktifkan Suara (M)' : 'Bisukan Suara (M)'}
          title={
            muted
              ? 'Suara Mati — Klik atau tekan M untuk mengaktifkan'
              : 'Suara Aktif — Klik atau tekan M untuk membisukan'
          }
          className={`absolute top-3 right-3 sm:top-4 sm:right-4 z-40 w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95 ${
            muted
              ? 'border-red-400/80 bg-[#2a0c08]/90 text-red-400 shadow-[0_4px_14px_rgba(0,0,0,0.75)] hover:bg-[#3d130c] hover:border-red-300'
              : 'border-amber-400/90 wood-panel text-yellow-300 shadow-[0_4px_16px_rgba(0,0,0,0.75),0_0_12px_rgba(251,191,36,0.3)] hover:brightness-110 hover:border-yellow-300'
          }`}
        >
          {muted ? (
            <VolumeX className="w-5 h-5" />
          ) : (
            <Volume2 className="w-5 h-5" />
          )}
        </button>

        {/* EXACT 1870 x 841 REFERENCE STAGE */}
        <div
          style={{
            containerType: 'inline-size',
            width: isPortrait
              ? 'min(100dvh, calc(100vw * 1870 / 841))'
              : 'min(100vw, calc(100dvh * 1870 / 841))',
          }}
          className={`relative aspect-[1870/841] shadow-[0_0_60px_rgba(0,0,0,0.95)] overflow-hidden ${
            screenShake === 'super'
              ? 'animate-screen-shake-super'
              : screenShake === 'mega'
              ? 'animate-screen-shake-mega'
              : ''
          }`}
        >
          <GameAssetImg
            assetId="BG_STAGE"
            alt="Bounty Gold Showdown"
            className={`absolute inset-0 w-full h-full object-fill pointer-events-none select-none transition-all duration-700 ${
              isFreeSpinsActive
                ? 'brightness-105 saturate-125 contrast-105'
                : ''
            }`}
          />

          {/* Wild Bounty Showdown Free Spins Crimson-Gold Atmospheric Shift & Rising Embers */}
          {isFreeSpinsActive && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-500">
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 44%, rgba(251,191,36,0.16) 0%, rgba(180,45,10,0.28) 62%, rgba(65,10,4,0.58) 100%)',
                }}
              />
              {!prefersReducedMotion &&
                FREE_SPIN_EMBERS.map((ember, idx) => (
                  <span
                    key={idx}
                    className="absolute rounded-full animate-ember-rise"
                    style={
                      {
                        left: ember.left,
                        bottom: ember.bottom,
                        width: `${ember.size}px`,
                        height: `${ember.size}px`,
                        animationDelay: ember.delay,
                        animationDuration: ember.dur,
                        background:
                          'radial-gradient(circle, #ffffff 0%, #fde047 50%, #ea580c 100%)',
                        boxShadow: '0 0 10px rgba(253,224,71,0.9)',
                        '--ember-dx': ember.dx,
                      } as React.CSSProperties
                    }
                  />
                ))}
            </div>
          )}

          {/* 1. TOP-LEFT BALANCE PLAQUE */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setMenuModalTab('paytable');
              setShowMenuModal(true);
            }}
            title="Klik untuk isi ulang saldo demo atau buka menu"
            style={{
              left: '7.9%',
              top: '2.5%',
              width: '14.0%',
              height: '5.8%',
              background:
                'linear-gradient(180deg, #3b1704 0%, #2d1002 55%, #1d0901 100%)',
              boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.85)',
            }}
            className="absolute z-20 rounded-full flex items-center justify-center cursor-pointer hover:brightness-110 transition-all"
          >
            <span className="font-sans font-extrabold text-[1.4cqw] text-amber-100 tabular-nums drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]">
              {formatRp(balance)}
            </span>
          </button>

          {/* 2. TOP-CENTER MULTIPLIER ARCH CAROUSEL */}
          <div
            style={{
              left: '32.2%',
              top: '2.7%',
              width: '35.6%',
              height: '5.9%',
            }}
            className={`absolute z-20 rounded-full transition-shadow duration-500 ${
              isFreeSpinsActive
                ? 'ring-2 ring-yellow-300/85 shadow-[0_0_24px_rgba(251,191,36,0.75)]'
                : ''
            }`}
          >
            <MultiplierBar
              multiplierIndex={multiplierIdx}
              isFreeSpins={isFreeSpinsActive}
            />
          </div>

          {/* 3. TOP-RIGHT MENU BUTTON + WOODEN DROPDOWN (SUARA / PERATURAN / BAYARAN / EXIT) */}
          {showTopMenuDropdown && (
            <div
              onClick={() => setShowTopMenuDropdown(false)}
              className="absolute inset-0 z-30"
            />
          )}
          <button
            type="button"
            aria-label="Buka Menu"
            aria-expanded={showTopMenuDropdown}
            onClick={() => {
              soundFX.playClick();
              setShowTopMenuDropdown((prev) => !prev);
            }}
            style={{
              left: '85.0%',
              top: '0.8%',
              width: '5.3%',
              height: '11.4%',
            }}
            className={`absolute z-40 rounded-full transition-all cursor-pointer ${
              showTopMenuDropdown
                ? 'bg-yellow-300/25 ring-2 ring-yellow-300/80'
                : 'hover:bg-yellow-300/15 active:scale-95'
            }`}
          />

          <AnimatePresence>
            {showTopMenuDropdown && (
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -8, scale: 0.94 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, y: 0, scale: 1 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -6, scale: 0.95 }
                }
                transition={{ duration: 0.16, ease: 'easeOut' }}
                style={{
                  left: '79.0%',
                  top: '12.6%',
                  width: '16.8%',
                }}
                className="absolute z-40 rounded-xl border-2 border-amber-400/90 wood-panel p-[0.65cqw] shadow-[0_14px_34px_rgba(0,0,0,0.92)] flex flex-col gap-[0.35cqw]"
              >
                <button
                  type="button"
                  onClick={() => {
                    handleToggleMute();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-[0.8cqw] py-[0.5cqw] rounded-lg bg-black/35 hover:bg-amber-500/30 border border-amber-500/25 text-left transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-[0.45cqw] font-display font-extrabold text-[1.02cqw] tracking-wide text-yellow-200">
                    {muted ? (
                      <VolumeX className="w-[1.2cqw] h-[1.2cqw] min-w-[12px] min-h-[12px] text-red-400" />
                    ) : (
                      <Volume2 className="w-[1.2cqw] h-[1.2cqw] min-w-[12px] min-h-[12px] text-yellow-300" />
                    )}
                    SUARA
                  </span>
                  <span
                    className={`text-[0.8cqw] font-bold px-1.5 py-0.5 rounded ${
                      muted
                        ? 'bg-red-900/70 text-red-200'
                        : 'bg-emerald-800/75 text-emerald-200'
                    }`}
                  >
                    {muted ? 'MATI' : 'AKTIF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setShowTopMenuDropdown(false);
                    setMenuModalTab('rules');
                    setShowMenuModal(true);
                  }}
                  className="w-full flex items-center gap-[0.45cqw] px-[0.8cqw] py-[0.5cqw] rounded-lg bg-black/35 hover:bg-amber-500/30 border border-amber-500/25 text-left font-display font-extrabold text-[1.02cqw] tracking-wide text-amber-100 hover:text-yellow-200 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-[1.2cqw] h-[1.2cqw] min-w-[12px] min-h-[12px] text-amber-300" />
                  PERATURAN
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setShowTopMenuDropdown(false);
                    setMenuModalTab('paytable');
                    setShowMenuModal(true);
                  }}
                  className="w-full flex items-center gap-[0.45cqw] px-[0.8cqw] py-[0.5cqw] rounded-lg bg-black/35 hover:bg-amber-500/30 border border-amber-500/25 text-left font-display font-extrabold text-[1.02cqw] tracking-wide text-amber-100 hover:text-yellow-200 transition-colors cursor-pointer"
                >
                  <Coins className="w-[1.2cqw] h-[1.2cqw] min-w-[12px] min-h-[12px] text-yellow-300" />
                  BAYARAN
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setShowTopMenuDropdown(false);
                    setMenuModalTab('symbols');
                    setShowMenuModal(true);
                  }}
                  className="w-full flex items-center gap-[0.45cqw] px-[0.8cqw] py-[0.5cqw] rounded-lg bg-black/35 hover:bg-amber-500/30 border border-amber-500/25 text-left font-display font-extrabold text-[1.02cqw] tracking-wide text-amber-100 hover:text-yellow-200 transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-[1.2cqw] h-[1.2cqw] min-w-[12px] min-h-[12px] text-amber-300" />
                  LINK GAMBAR
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setAutoSpinsLeft(0);
                    setShowAutoMenu(false);
                    setShowTopMenuDropdown(false);
                  }}
                  className="w-full flex items-center gap-[0.45cqw] px-[0.8cqw] py-[0.5cqw] rounded-lg bg-red-950/65 hover:bg-red-800/75 border border-red-400/35 text-left font-display font-extrabold text-[1.02cqw] tracking-wide text-red-200 transition-colors cursor-pointer"
                >
                  <LogOut className="w-[1.2cqw] h-[1.2cqw] min-w-[12px] min-h-[12px] text-red-300" />
                  EXIT
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 4. LEFT "BELI FREE SPINS" PARCHMENT SCROLL */}
          <button
            type="button"
            disabled={isBusy || isFreeSpinsActive}
            onClick={() => {
              soundFX.playClick();
              setShowBuyModal(true);
            }}
            title="Beli Fitur Free Spins"
            style={{
              left: '7.9%',
              top: '10.9%',
              width: '11.7%',
              height: '25.2%',
            }}
            className="absolute z-20 rounded-lg hover:brightness-105 active:scale-[0.98] disabled:opacity-75 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            {buyCost !== 2000 && (
              <div
                style={{
                  left: '11%',
                  top: '65%',
                  width: '78%',
                  height: '28%',
                  background:
                    'linear-gradient(180deg, #cb8831 0%, #c17d27 55%, #b57120 100%)',
                  boxShadow: 'inset 0 0 6px rgba(90, 42, 10, 0.35)',
                }}
                className="absolute rounded flex items-center justify-center"
              >
                <span className="font-display font-black text-[1.55cqw] text-yellow-200 tabular-nums drop-shadow-[0_2px_2px_rgba(40,15,4,0.98)]">
                  {buyCost.toLocaleString('en-US')}
                </span>
              </div>
            )}
          </button>

          {/* 5. LEFT WOODEN WIN BREAKDOWN BOARD */}
          <WinBreakdownBoard
            entries={winBreakdown}
            totalWin={lastSpinWin}
            expanded={isBreakdownExpanded}
            onToggleExpand={() => setIsBreakdownExpanded((prev) => !prev)}
          />

          {/* 6. MAIN 6-REEL BOARD (Supports Tap-Tap to Spin or Quick-Stop) */}
          <div
            onClick={(e) => {
              if (
                showBuyModal ||
                showMenuModal ||
                showTopMenuDropdown ||
                freeSpinsModalMode ||
                celebration.active
              ) {
                return;
              }
              const rect = e.currentTarget.getBoundingClientRect();
              const xPct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
              const yPct = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
              tapIdRef.current += 1;
              const nextTapId = tapIdRef.current;
              setTapRipples((prev) => [...prev.slice(-4), { id: nextTapId, xPct, yPct }]);
              setTimeout(() => {
                if (!mountedRef.current) return;
                setTapRipples((prev) => prev.filter((r) => r.id !== nextTapId));
              }, 460);

              if (phase === 'SPINNING' || phase === 'STOPPING') {
                skipCurrentWait();
              } else if (phase === 'IDLE' && !isFreeSpinsActive) {
                runSingleSpin({ isFreeSpin: false });
              }
            }}
            style={{
              left: '22.7%',
              top: '11.4%',
              width: '54.6%',
              height: '63.2%',
              clipPath:
                'polygon(0% 10%, 6% 8.5%, 14% 7.5%, 27% 3%, 50% 0.8%, 73% 3%, 86% 7.5%, 94% 8.5%, 100% 10%, 100% 91%, 94% 92.5%, 86% 93.5%, 73% 97.5%, 50% 99.2%, 27% 97.5%, 14% 93.5%, 6% 92.5%, 0% 91%)',
              boxShadow: isFreeSpinsActive
                ? '0 0 34px rgba(253,224,71,0.55)'
                : undefined,
            }}
            className="absolute z-10 cursor-pointer"
          >
            <ReelBoard
              grid={grid}
              spinningReels={spinningReels}
              turboMode={turboMode}
              isFreeSpins={isFreeSpinsActive}
              isSpinActive={phase === 'SPINNING' || phase === 'STOPPING'}
            />

            {isFreeSpinsActive && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-30"
                style={{
                  boxShadow:
                    'inset 0 0 0 2.5px rgba(253,224,71,0.78), inset 0 0 26px rgba(245,158,11,0.52)',
                }}
              />
            )}

            {/* Tap-Tap Ripple Visual Feedback */}
            <AnimatePresence>
              {tapRipples.map((ripple) => (
                <motion.span
                  key={ripple.id}
                  initial={{ scale: 0.25, opacity: 0.85 }}
                  animate={{ scale: 2.2, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.42, ease: 'easeOut' }}
                  style={{
                    left: `${ripple.xPct}%`,
                    top: `${ripple.yPct}%`,
                  }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-[5cqw] h-[5cqw] rounded-full border-2 border-yellow-200/90 shadow-[0_0_12px_rgba(253,224,71,0.9)] z-40"
                />
              ))}
            </AnimatePresence>
          </div>

          {/* GOLD-FRAMED WIN FIREWORKS & CONFETTI BURST */}
          <GoldFrameFireworks burst={goldBurst} />

          {/* Cowboy Hat & Wooden Plaque Big Win Pop-Up (3D Text + Tap-to-Skip) */}
          <BigWinBanner
            visible={celebration.active}
            tier={celebration.tier}
            amount={celebration.amount}
            isJackpot={jackpotSpotlight}
            onTapDismiss={skipCurrentWait}
          />

          {/* 50x+ JACKPOT! Text Animation & Golden Spotlight Effect */}
          <AnimatePresence>
            {jackpotSpotlight && (
              <motion.div
                key={`jackpot-${celebration.amount}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                aria-live="polite"
                className="pointer-events-none absolute inset-0 z-50 overflow-hidden"
              >
                <div
                  className="absolute left-1/2 -top-[10%] -translate-x-1/2 w-[56cqw] h-[115%] mix-blend-screen opacity-80"
                  style={{
                    clipPath: 'polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)',
                    background:
                      'linear-gradient(180deg, rgba(255,252,225,0.62) 0%, rgba(253,224,71,0.34) 48%, rgba(245,158,11,0.06) 85%, transparent 100%)',
                    filter: 'blur(6px)',
                  }}
                />

                <motion.div
                  animate={
                    prefersReducedMotion
                      ? { rotate: 18 }
                      : { rotate: [12, 24, 14, 22, 16] }
                  }
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    ease: 'easeInOut',
                  }}
                  style={{
                    left: '16%',
                    top: '-14%',
                    width: '28cqw',
                    height: '125%',
                    transformOrigin: '50% 0%',
                    clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
                    background:
                      'linear-gradient(180deg, rgba(255,251,235,0.58) 0%, rgba(251,191,36,0.28) 55%, transparent 100%)',
                    filter: 'blur(5px)',
                  }}
                  className="absolute mix-blend-screen"
                />

                <motion.div
                  animate={
                    prefersReducedMotion
                      ? { rotate: -18 }
                      : { rotate: [-12, -24, -14, -22, -16] }
                  }
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    ease: 'easeInOut',
                  }}
                  style={{
                    right: '16%',
                    top: '-14%',
                    width: '28cqw',
                    height: '125%',
                    transformOrigin: '50% 0%',
                    clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
                    background:
                      'linear-gradient(180deg, rgba(255,251,235,0.58) 0%, rgba(251,191,36,0.28) 55%, transparent 100%)',
                    filter: 'blur(5px)',
                  }}
                  className="absolute mix-blend-screen"
                />

                <div
                  className="absolute left-1/2 bottom-[2%] -translate-x-1/2 w-[52cqw] h-[12cqw] rounded-full blur-2xl mix-blend-screen opacity-80"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(254,240,138,0.8) 0%, rgba(245,158,11,0.35) 55%, transparent 80%)',
                  }}
                />

                <motion.div
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.28, y: -24 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : {
                          opacity: 1,
                          scale: [0.28, 1.18, 0.96, 1.04, 1],
                          y: 0,
                        }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 1.15, y: -16 }
                  }
                  transition={{
                    duration: 0.65,
                    times: [0, 0.45, 0.7, 0.86, 1],
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute top-[1.8%] left-1/2 -translate-x-1/2 flex items-center gap-[1.1cqw] px-[2.4cqw] py-[0.35cqw]"
                >
                  <Sparkles className="w-[2.4cqw] h-[2.4cqw] min-w-[16px] min-h-[16px] text-yellow-200 drop-shadow-[0_0_12px_rgba(253,224,71,0.95)]" />

                  <div className="relative">
                    <div
                      className="absolute -inset-x-[2cqw] -inset-y-[0.5cqw] rounded-full blur-xl opacity-90"
                      style={{
                        background:
                          'radial-gradient(ellipse at center, rgba(255,251,235,0.85) 0%, rgba(251,191,36,0.55) 48%, transparent 78%)',
                      }}
                    />
                    <motion.span
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { scale: [1, 1.05, 1] }
                      }
                      transition={{
                        duration: 0.85,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="relative inline-block font-display font-black uppercase tracking-[0.14em] leading-none whitespace-nowrap"
                      style={{
                        fontSize: 'clamp(22px, 4.4cqw, 68px)',
                        background:
                          'linear-gradient(180deg, #ffffff 0%, #fef08a 34%, #facc15 66%, #ea580c 100%)',
                        WebkitBackgroundClip: 'text',
                        backgroundClip: 'text',
                        color: 'transparent',
                        WebkitTextStroke: '1.5px rgba(92, 12, 2, 0.9)',
                        filter:
                          'drop-shadow(0 4px 2px rgba(45, 8, 2, 0.98)) drop-shadow(0 0 22px rgba(253, 224, 71, 0.95))',
                      }}
                    >
                      JACKPOT!
                    </motion.span>
                  </div>

                  <Sparkles className="w-[2.4cqw] h-[2.4cqw] min-w-[16px] min-h-[16px] text-yellow-200 drop-shadow-[0_0_12px_rgba(253,224,71,0.95)]" />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 7. RIGHT COUNTER WIDGET */}
          <button
            type="button"
            aria-label="Lihat Riwayat & Tabel Pembayaran"
            onClick={() => {
              soundFX.playClick();
              setShowMenuModal(true);
            }}
            style={{
              left: '82.5%',
              top: '45.8%',
              width: '4.7%',
              height: '5.0%',
            }}
            className="absolute z-20 rounded hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
          />

          <div
            style={{
              left: '82.8%',
              top: '51.6%',
              width: '4.1%',
              height: '5.6%',
              background: '#522109',
              boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.8)',
            }}
            className="absolute z-20 rounded-sm flex items-center justify-center pointer-events-none"
          >
            <span className="font-sans font-extrabold text-[1.45cqw] text-amber-100 tabular-nums">
              {cascadeCounter}
            </span>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleResetWidget}
            aria-label="Reset Penghitung & Taruhan"
            style={{
              left: '82.5%',
              top: '58.0%',
              width: '4.7%',
              height: '5.2%',
            }}
            className="absolute z-20 rounded hover:bg-white/15 active:scale-95 disabled:opacity-50 transition-all cursor-pointer"
          />

          {/* 8. BOTTOM ROPED BANNER */}
          <div
            style={{
              left: '36.5%',
              top: '76.5%',
              width: '27.0%',
              height: '4.2%',
              background: isFreeSpinsActive
                ? 'linear-gradient(180deg, #7c1c05 0%, #581203 55%, #370901 100%)'
                : 'linear-gradient(180deg, #4b2007 0%, #371504 55%, #260d02 100%)',
              boxShadow: isFreeSpinsActive
                ? '0 0 16px rgba(253,224,71,0.55), inset 0 0 0 1px rgba(253,224,71,0.65)'
                : undefined,
            }}
            className="absolute z-20 rounded-sm flex items-center justify-center px-2 pointer-events-none transition-all duration-500"
          >
            <span className="font-sans font-extrabold text-[0.82cqw] tracking-wider text-yellow-200 uppercase whitespace-nowrap truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              {isFreeSpinsActive
                ? `FREE SPINS: ${freeSpinsLeft} · TOTAL: ${formatRp(freeSpinsTotalWin)}`
                : bannerStatus}
            </span>
          </div>

          {/* 9. BOTTOM-LEFT "TARUHAN SAAT INI" LEVEL NUMBER */}
          <div
            style={{
              left: '8.1%',
              top: '91.6%',
              width: '7.2%',
              height: '4.2%',
              background: '#c45c04',
            }}
            className="absolute z-20 rounded-xs flex items-center justify-center pointer-events-none"
          >
            <span className="font-sans font-extrabold text-[1.35cqw] text-amber-50 tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              {betLevel}
            </span>
          </div>

          {/* 10. BET MINUS (-), AMOUNT, PLUS (+) */}
          <button
            type="button"
            disabled={isBusy || isFreeSpinsActive || betLevelIdx <= 0}
            onClick={() => {
              soundFX.playClick();
              setBetLevelIdx((prev) => Math.max(0, prev - 1));
            }}
            aria-label="Kurangi Taruhan"
            style={{
              left: '17.0%',
              top: '88.6%',
              width: '4.1%',
              height: '7.0%',
            }}
            className="absolute z-20 rounded hover:bg-yellow-300/15 active:scale-95 disabled:opacity-45 cursor-pointer transition-all"
          />

          <div
            style={{
              left: '21.4%',
              top: '88.6%',
              width: '8.8%',
              height: '6.6%',
              background: '#361606',
              boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.8)',
            }}
            className="absolute z-20 rounded-sm flex items-center justify-center pointer-events-none"
          >
            <span className="font-sans font-extrabold text-[1.45cqw] text-amber-200 tabular-nums">
              {totalBet}
            </span>
          </div>

          <button
            type="button"
            disabled={
              isBusy || isFreeSpinsActive || betLevelIdx >= BET_LEVELS.length - 1
            }
            onClick={() => {
              soundFX.playClick();
              setBetLevelIdx((prev) =>
                Math.min(BET_LEVELS.length - 1, prev + 1)
              );
            }}
            aria-label="Tambah Taruhan"
            style={{
              left: '30.6%',
              top: '88.6%',
              width: '4.1%',
              height: '7.0%',
            }}
            className="absolute z-20 rounded hover:bg-yellow-300/15 active:scale-95 disabled:opacity-45 cursor-pointer transition-all"
          />

          {/* 11. CENTER "GOOD LUCK" PARCHMENT BANNER */}
          {lastSpinWin > 0 && (
            <div
              style={{
                left: '36.6%',
                top: '87.0%',
                width: '28.8%',
                height: '9.8%',
                background:
                  'radial-gradient(ellipse at center, #d9953c 45%, #c47c29 90%, transparent 100%)',
              }}
              className="absolute z-20 rounded flex items-center justify-center pointer-events-none"
            >
              <span className="font-display font-black text-[clamp(14px,2.05vw,36px)] text-[#3c1805] tabular-nums drop-shadow-[0_1px_0_rgba(255,235,190,0.85)]">
                MENANG {formatRp(lastSpinWin)}
              </span>
            </div>
          )}

          {/* 12. AUTO BUTTON + POPOVER */}
          <div
            style={{
              left: '68.0%',
              top: '87.8%',
              width: '6.8%',
              height: '8.8%',
            }}
            className="absolute z-30"
          >
            {showAutoMenu && (
              <div className="absolute bottom-[112%] left-1/2 -translate-x-1/2 w-32 sm:w-36 rounded-xl border-2 border-amber-400 wood-panel p-2 shadow-2xl space-y-1 z-40">
                <div className="text-[10px] font-bold text-amber-300 text-center pb-1 border-b border-amber-500/25">
                  PUTAR OTOMATIS
                </div>
                {[10, 25, 50, 100].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowAutoMenu(false);
                      setAutoSpinsLeft(count);
                    }}
                    className="w-full py-1.5 rounded-lg bg-amber-950/85 hover:bg-amber-500 hover:text-amber-950 text-xs font-bold text-amber-100 transition-colors cursor-pointer"
                  >
                    {count} Putaran
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={isFreeSpinsActive}
              onClick={() => {
                soundFX.playClick();
                if (autoSpinsLeft > 0) {
                  setAutoSpinsLeft(0);
                } else {
                  setShowAutoMenu((prev) => !prev);
                }
              }}
              aria-label="Putaran Otomatis"
              className={`w-full h-full rounded-md transition-all cursor-pointer disabled:opacity-50 ${
                autoSpinsLeft > 0
                  ? 'bg-amber-500/35 ring-2 ring-yellow-300 shadow-[0_0_16px_rgba(251,191,36,0.85)]'
                  : 'hover:bg-yellow-300/15 active:scale-95'
              }`}
            >
              {autoSpinsLeft > 0 && (
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-yellow-300 text-amber-950 text-[10px] font-black tabular-nums shadow whitespace-nowrap">
                  STOP ({autoSpinsLeft})
                </span>
              )}
            </button>
          </div>

          {/* 13. TURBO LIGHTNING BUTTON */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setTurboMode((prev) => !prev);
            }}
            aria-label="Mode Turbo"
            title="Mode Turbo (Putaran Cepat)"
            style={{
              left: '75.7%',
              top: '87.8%',
              width: '4.1%',
              height: '8.8%',
            }}
            className={`absolute z-20 rounded-md transition-all cursor-pointer ${
              turboMode
                ? 'bg-yellow-400/30 ring-2 ring-yellow-300 shadow-[0_0_18px_rgba(253,224,71,0.9)]'
                : 'hover:bg-yellow-300/15 active:scale-95'
            }`}
          />

          {/* 14. LARGE GOLDEN GEAR SPIN BUTTON (Tap during spin for Quick-Stop!) */}
          <button
            type="button"
            disabled={isFreeSpinsActive}
            onClick={() => {
              if (phase === 'SPINNING' || phase === 'STOPPING') {
                skipCurrentWait();
              } else if (phase === 'IDLE') {
                runSingleSpin({ isFreeSpin: false });
              }
            }}
            aria-label="Putar Gulungan"
            style={{
              left: '79.4%',
              top: '67.8%',
              width: '13.7%',
              height: '30.4%',
            }}
            className="absolute z-20 rounded-full hover:brightness-110 active:scale-95 disabled:opacity-75 transition-all cursor-pointer flex items-center justify-center"
          >
            {(phase === 'SPINNING' || phase === 'STOPPING') && (
              <span className="w-[78%] h-[78%] rounded-full border-4 border-dashed border-yellow-200/85 animate-spin-gear shadow-[0_0_24px_rgba(251,191,36,0.9)]" />
            )}
          </button>
        </div>

        {/* MODALS */}
        <BuyFreeSpinsModal
          open={showBuyModal}
          cost={buyCost}
          balance={balance}
          onConfirm={handleBuyFreeSpins}
          onCancel={() => setShowBuyModal(false)}
        />

        <MenuModal
          open={showMenuModal}
          initialTab={menuModalTab}
          muted={muted}
          balance={balance}
          history={history}
          betLevelIdx={betLevelIdx}
          betLevel={betLevel}
          totalBet={totalBet}
          canChangeBet={!isBusy && !isFreeSpinsActive}
          onChangeBetLevel={(nextIdx) => {
            soundFX.playClick();
            setBetLevelIdx(nextIdx);
          }}
          onToggleMute={handleToggleMute}
          onTopUp={handleTopUp}
          onClose={() => setShowMenuModal(false)}
        />

        <FreeSpinsBannerModal
          mode={freeSpinsModalMode}
          spinsCount={pendingFreeSpinsAward}
          totalWin={freeSpinsTotalWin}
          onAction={() => {
            soundFX.playClick();
            if (freeSpinsModalMode === 'intro') {
              startFreeSpinsRound(pendingFreeSpinsAward);
            } else {
              setFreeSpinsModalMode(null);
              setMultiplierIdx(0);
              setPhase('IDLE');
              setBannerStatus('MENGGANDAKAN SETIAP KEMENANGAN');
            }
          }}
        />
      </div>
    </div>
  );
}
