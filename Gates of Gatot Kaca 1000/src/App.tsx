import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Info, Menu, Volume2, VolumeX, Zap } from 'lucide-react';
import {
  AutoplayModal,
  BuyFreeSpinModal,
  FreeSpinOverlayModal,
  PaytableModal,
  SettingsModal,
  WinCelebrationOverlay,
} from './components/Modals';
import { SymbolTile } from './components/SymbolTile';
import { GatotKacaHero } from './components/GatotKacaHero';
import {
  ASSETS,
  BET_LEVELS,
  ENVIRONMENT_THEMES,
  REGULAR_SYMBOLS,
  SYMBOL_DEFINITIONS,
  formatIDR,
} from './data/symbols';
import {
  countScatters,
  evaluateGridStep,
  generateInitialGrid,
  getMultiplierOrbs,
  getScatterPayout,
  getScatterPositions,
  getWinTier,
} from './engine/slotEngine';
import {
  EnvironmentTheme,
  GamePhase,
  GridMatrix,
  SessionStats,
  TumbleHistoryEntry,
  WinTier,
} from './types/game';
import { soundEngine } from './utils/sound';
import {
  SyncUser,
  deductSyncBet,
  getActiveSyncUser,
  getSyncBalance,
  recordSyncSpinResult,
  setSyncExactBalance,
  subscribeGameSync,
} from './utils/gameSync';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export default function App() {
  // Wallet & Bet State
  const [credit, setCredit] = useState<number>(() => getSyncBalance());
  const syncUserRef = useRef<SyncUser>(getActiveSyncUser());
  const [betIndex, setBetIndex] = useState<number>(5); // Rp 2,000.00 default
  const [doubleChance, setDoubleChance] = useState<boolean>(false);

  // Controls & Audio / System Settings
  const [isTurbo, setIsTurbo] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(50);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [batterySaver, setBatterySaver] = useState<boolean>(false);
  const [showPromo, setShowPromo] = useState<boolean>(true);
  const [environmentTheme, setEnvironmentTheme] = useState<EnvironmentTheme>('sunset_valley');
  const [showVolumePopover, setShowVolumePopover] = useState<boolean>(false);
  const [autoSpinsLeft, setAutoSpinsLeft] = useState<number>(0);

  // Rotating Idle Headline & Footer Prompts
  const [headlineIndex, setHeadlineIndex] = useState<number>(0);

  // Core Gameplay State
  const [phase, setPhase] = useState<GamePhase>('IDLE');
  const [grid, setGrid] = useState<GridMatrix>(() =>
    generateInitialGrid({ isFreeSpin: false, doubleChance: false })
  );
  const [spinningCols, setSpinningCols] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [burstingSet, setBurstingSet] = useState<Set<string>>(new Set());
  const [tumbleHistory, setTumbleHistory] = useState<TumbleHistoryEntry[]>([]);
  const [currentSpinWin, setCurrentSpinWin] = useState<number>(0);
  const [tumbleSubtotal, setTumbleSubtotal] = useState<number>(0);
  const [activeClusterWin, setActiveClusterWin] = useState<number | null>(null);
  const [appliedMultiplierText, setAppliedMultiplierText] = useState<string | null>(null);
  const [heroPowered, setHeroPowered] = useState<boolean>(false);
  const [orbsTriggering, setOrbsTriggering] = useState<boolean>(false);

  // Free Spins State
  const [isFreeSpinMode, setIsFreeSpinMode] = useState<boolean>(false);
  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState<number>(0);
  const [freeSpinsTotalAwarded, setFreeSpinsTotalAwarded] = useState<number>(0);
  const [freeSpinCumulativeMult, setFreeSpinCumulativeMult] = useState<number>(0);
  const [freeSpinTotalWon, setFreeSpinTotalWon] = useState<number>(0);

  // Modals & Overlays
  const [showBuyModal, setShowBuyModal] = useState<boolean>(false);
  const [showPaytable, setShowPaytable] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showAutoplayModal, setShowAutoplayModal] = useState<boolean>(false);
  const [winCelebration, setWinCelebration] = useState<{ tier: WinTier; amount: number }>({
    tier: 'NONE',
    amount: 0,
  });
  const [victoryShineActive, setVictoryShineActive] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('TAHAN SPASI UNTUK SPIN TURBO');

  // Session Statistics
  const [stats, setStats] = useState<SessionStats>({
    totalSpins: 0,
    totalWagered: 0,
    totalWon: 0,
    biggestWin: 0,
    freeSpinsTriggered: 0,
  });

  // Refs for async loop coordination
  const isTurboRef = useRef(isTurbo);
  isTurboRef.current = isTurbo;

  const manualTurboRef = useRef(false);
  const spaceTurboActiveRef = useRef(false);
  const quickStopRef = useRef(false);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const creditRef = useRef(credit);
  creditRef.current = credit;

  const volumePopoverRef = useRef<HTMLDivElement | null>(null);

  const freeSpinRef = useRef({
    active: isFreeSpinMode,
    remaining: freeSpinsRemaining,
    totalAwarded: freeSpinsTotalAwarded,
    cumulativeMult: freeSpinCumulativeMult,
    totalWon: freeSpinTotalWon,
  });
  freeSpinRef.current = {
    active: isFreeSpinMode,
    remaining: freeSpinsRemaining,
    totalAwarded: freeSpinsTotalAwarded,
    cumulativeMult: freeSpinCumulativeMult,
    totalWon: freeSpinTotalWon,
  };

  const baseBet = BET_LEVELS[betIndex];
  const doubleChanceBet = Math.round(baseBet * 1.25);
  const actualBet = doubleChance ? doubleChanceBet : baseBet;
  const buyFreeSpinPrice = baseBet * 100;

  // Live sync saldo & RTP dari Admin Panel / Lobby tanpa reload
  useEffect(() => {
    const applyUserUpdate = (user: SyncUser) => {
      syncUserRef.current = user;
      if (phaseRef.current === 'IDLE') {
        creditRef.current = user.balance;
        setCredit(user.balance);
      }
      if (user.status === 'Suspend') {
        setAutoSpinsLeft(0);
        setStatusMessage('AKUN SEDANG DISUSPEND OLEH ADMIN');
      }
    };

    applyUserUpdate(getActiveSyncUser());
    return subscribeGameSync(applyUserUpdate);
  }, []);

  // Rotate top promo banner headline every 4.2s when idle
  useEffect(() => {
    const timer = setInterval(() => {
      setHeadlineIndex((prev) => (prev + 1) % 4);
    }, 4200);
    return () => clearInterval(timer);
  }, []);

  // Close volume popover when clicking outside
  useEffect(() => {
    if (!showVolumePopover) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (volumePopoverRef.current && !volumePopoverRef.current.contains(e.target as Node)) {
        setShowVolumePopover(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, [showVolumePopover]);

  const triggerHeroPower = useCallback(() => {
    setHeroPowered(true);
    setTimeout(() => setHeroPowered(false), 850);
  }, []);

  const executeSpin = useCallback(
    async (options?: { buyFeature?: boolean; fromFreeSpin?: boolean }) => {
      if (phaseRef.current !== 'IDLE') return;

      const latestUser = getActiveSyncUser();
      syncUserRef.current = latestUser;
      if (latestUser.status === 'Suspend') {
        setAutoSpinsLeft(0);
        setStatusMessage('AKUN SEDANG DISUSPEND OLEH ADMIN');
        return;
      }

      const isBuying = Boolean(options?.buyFeature);
      const isFS = Boolean(options?.fromFreeSpin) || freeSpinRef.current.active;
      const cost = isFS ? 0 : isBuying ? buyFreeSpinPrice : actualBet;

      if (latestUser.balance < cost) {
        creditRef.current = latestUser.balance;
        setCredit(latestUser.balance);
        setAutoSpinsLeft(0);
        setStatusMessage('KREDIT TIDAK CUKUP · SILAKAN KURANGI TARUHAN');
        return;
      }

      setShowVolumePopover(false);

      if (cost > 0) {
        const betResult = deductSyncBet(cost);
        if (!betResult.ok) {
          creditRef.current = betResult.balance;
          setCredit(betResult.balance);
          setAutoSpinsLeft(0);
          setStatusMessage(
            betResult.user.status === 'Suspend'
              ? 'AKUN SEDANG DISUSPEND OLEH ADMIN'
              : 'KREDIT TIDAK CUKUP · SILAKAN KURANGI TARUHAN'
          );
          return;
        }
        creditRef.current = betResult.balance;
        setCredit(betResult.balance);
      }

      let remainingAfterSpin = freeSpinRef.current.remaining;
      if (isFS && remainingAfterSpin > 0) {
        remainingAfterSpin -= 1;
        freeSpinRef.current.remaining = remainingAfterSpin;
        setFreeSpinsRemaining(remainingAfterSpin);
      }

      setStats((prev) => ({
        ...prev,
        totalSpins: prev.totalSpins + 1,
        totalWagered: prev.totalWagered + cost,
      }));

      phaseRef.current = 'SPINNING';
      setPhase('SPINNING');
      quickStopRef.current = false;
      setTumbleHistory([]);
      setCurrentSpinWin(0);
      setTumbleSubtotal(0);
      setActiveClusterWin(null);
      setAppliedMultiplierText(null);
      setOrbsTriggering(false);
      setVictoryShineActive(false);
      setBurstingSet(new Set());
      setStatusMessage(isFS ? 'PUTARAN GRATIS BERLANGSUNG!' : 'SEMOGA BERUNTUNG!');
      soundEngine.playSpinStart();

      const turbo = isTurboRef.current;

      // Generate initial 6x5 board
      let workingGrid = generateInitialGrid({
        isFreeSpin: isFS,
        doubleChance: isFS ? false : doubleChance,
        forceFreeSpinTrigger: isBuying,
        winrateMode: latestUser.winrateMode,
        winratePct: latestUser.winratePct,
      });

      setGrid(workingGrid);
      setSpinningCols([true, true, true, true, true, true]);

      // Initial full-reel spin roll before column 0 lands
      const initialRollMs = turbo ? 110 : 220;
      for (let elapsed = 0; elapsed < initialRollMs; elapsed += 35) {
        if (quickStopRef.current) break;
        await sleep(35);
      }

      // Sequential column-by-column landing (or instant snap on Quick-Stop)
      const colStepMs = turbo ? 48 : 92;
      let scattersLanded = 0;
      for (let c = 0; c < 6; c++) {
        if (quickStopRef.current) {
          setSpinningCols([false, false, false, false, false, false]);
          soundEngine.playReelLand(c);
          break;
        }
        setSpinningCols((prev) => prev.map((v, idx) => (idx === c ? false : v)));
        soundEngine.playReelLand(c);
        const colScatters = workingGrid[c].filter((cell) => cell.symbolId === 'scatter').length;
        if (colScatters > 0) {
          scattersLanded += colScatters;
          if (scattersLanded >= 2) {
            soundEngine.playScatterLand(scattersLanded);
          }
        }
        if (c < 5) {
          for (let elapsed = 0; elapsed < colStepMs; elapsed += 25) {
            if (quickStopRef.current) break;
            await sleep(25);
          }
        }
      }
      setSpinningCols([false, false, false, false, false, false]);

      // Brief settle pause after last reel slams down
      await sleep(turbo || quickStopRef.current ? 70 : 160);

      // Tumble Loop
      phaseRef.current = 'EVALUATING';
      setPhase('EVALUATING');
      let cascadeStep = 0;
      let rawTumbleTotal = 0;

      while (true) {
        const step = evaluateGridStep(workingGrid, baseBet, {
          isFreeSpin: isFS,
          doubleChance: false,
          winrateMode: latestUser.winrateMode,
          winratePct: latestUser.winratePct,
        });

        if (!step) break;

        const fast = turbo || quickStopRef.current;
        cascadeStep += 1;
        rawTumbleTotal += step.stepWin;
        setTumbleSubtotal(rawTumbleTotal);
        setActiveClusterWin(step.stepWin);

        const winSet = new Set(step.removedPositions.map((p) => `${p.col}-${p.row}`));
        const highlightedGrid = workingGrid.map((col, cIdx) =>
          col.map((cell, rIdx) => ({
            ...cell,
            isNew: false,
            isTumbling: false,
            isWinning: winSet.has(`${cIdx}-${rIdx}`),
          }))
        );
        setGrid(highlightedGrid);
        phaseRef.current = 'HIGHLIGHTING';
        setPhase('HIGHLIGHTING');
        soundEngine.playTumbleWin(cascadeStep - 1);

        setTumbleHistory((prev) => [
          ...step.winningClusters.map((wc, idx) => ({
            id: `${Date.now()}-${cascadeStep}-${idx}`,
            symbolId: wc.symbolId,
            count: wc.count,
            payout: wc.payout,
          })),
          ...prev,
        ]);

        await sleep(fast ? 260 : 540);

        setActiveClusterWin(null);
        setBurstingSet(winSet);
        await sleep(fast ? 150 : 250);

        setBurstingSet(new Set());
        workingGrid = step.nextGrid;
        setGrid(workingGrid);
        phaseRef.current = 'TUMBLING';
        setPhase('TUMBLING');
        soundEngine.playReelLand(2);

        await sleep(fast ? 200 : 380);
      }

      const finalScatters = countScatters(workingGrid);
      const scatterWin = getScatterPayout(finalScatters, baseBet);

      const orbs = getMultiplierOrbs(workingGrid);
      const spinOrbSum = orbs.reduce((acc, o) => acc + o.value, 0);

      let finalWin = rawTumbleTotal + scatterWin;

      if (rawTumbleTotal > 0 && (spinOrbSum > 0 || (isFS && freeSpinRef.current.cumulativeMult > 0))) {
        phaseRef.current = 'MULTIPLIER_APPLY';
        setPhase('MULTIPLIER_APPLY');
        if (spinOrbSum > 0) {
          setOrbsTriggering(true);
          triggerHeroPower();
          soundEngine.playOrbStrike();
        }

        let totalAppliedMult = spinOrbSum;
        if (isFS) {
          const updatedCumulative = freeSpinRef.current.cumulativeMult + spinOrbSum;
          if (spinOrbSum > 0) {
            freeSpinRef.current.cumulativeMult = updatedCumulative;
            setFreeSpinCumulativeMult(updatedCumulative);
          }
          totalAppliedMult = updatedCumulative;
        }

        if (totalAppliedMult > 0) {
          const multipliedTumble = rawTumbleTotal * totalAppliedMult;
          finalWin = multipliedTumble + scatterWin;
          setAppliedMultiplierText(
            `${formatIDR(rawTumbleTotal, false)} × ${totalAppliedMult}x = ${formatIDR(multipliedTumble, true)}`
          );
          await sleep(turbo ? 450 : 900);
        }
        setOrbsTriggering(false);
        setAppliedMultiplierText(null);
      }

      // Apply 15,000x Max Win cap
      const maxWinCap = baseBet * 15000;
      if (finalWin > maxWinCap) {
        finalWin = maxWinCap;
      }

      if (cost > 0 || finalWin > 0) {
        const syncedBal = recordSyncSpinResult({
          bet: cost,
          win: finalWin,
          note: isFS ? 'Free Spin' : isBuying ? 'Buy Free Spin' : 'Spin',
        });
        creditRef.current = syncedBal;
        setCredit(syncedBal);
      }

      if (finalWin > 0) {
        setCurrentSpinWin(finalWin);
        setStatusMessage(`KEMENANGAN: ${formatIDR(finalWin, true)}`);
        if (isFS) {
          freeSpinRef.current.totalWon += finalWin;
          setFreeSpinTotalWon((prev) => prev + finalWin);
        }
        setStats((prev) => ({
          ...prev,
          totalWon: prev.totalWon + finalWin,
          biggestWin: Math.max(prev.biggestWin, finalWin),
        }));

        const tier = getWinTier(finalWin, baseBet);
        if (tier !== 'NONE') {
          const exceeds50xBet = finalWin > actualBet * 50;
          soundEngine.playBigWinFanfare();
          triggerHeroPower();
          setVictoryShineActive(exceeds50xBet);
          setWinCelebration({ tier, amount: finalWin });
          await sleep(turbo ? 1200 : 2100);
          setWinCelebration({ tier: 'NONE', amount: 0 });
          setVictoryShineActive(false);
        }
      } else {
        setStatusMessage(
          isFS
            ? `SPIN GRATIS TERSISA: ${Math.max(0, remainingAfterSpin)}`
            : doubleChance
              ? 'PASANG TARUHANMU!'
              : 'TAHAN SPASI UNTUK SPIN TURBO'
        );
      }

      // Check Free Spins Trigger (Base Game)
      if (!isFS && finalScatters >= 4) {
        const scatterPos = getScatterPositions(workingGrid);
        const sSet = new Set(scatterPos.map((p) => `${p.col}-${p.row}`));
        setGrid((prev) =>
          prev.map((col, cIdx) =>
            col.map((cell, rIdx) => ({
              ...cell,
              isWinning: sSet.has(`${cIdx}-${rIdx}`),
            }))
          )
        );
        soundEngine.playBigWinFanfare();
        triggerHeroPower();
        setAutoSpinsLeft(0);
        freeSpinRef.current.remaining = 15;
        freeSpinRef.current.totalAwarded = 15;
        freeSpinRef.current.cumulativeMult = 0;
        freeSpinRef.current.totalWon = scatterWin;
        setFreeSpinsRemaining(15);
        setFreeSpinsTotalAwarded(15);
        setFreeSpinCumulativeMult(0);
        setFreeSpinTotalWon(scatterWin);
        setStats((prev) => ({
          ...prev,
          freeSpinsTriggered: prev.freeSpinsTriggered + 1,
        }));
        phaseRef.current = 'FREE_SPIN_INTRO';
        setPhase('FREE_SPIN_INTRO');
        return;
      }

      // Check Retrigger (Inside Free Spins)
      if (isFS && finalScatters >= 3) {
        soundEngine.playScatterLand(finalScatters);
        remainingAfterSpin += 5;
        freeSpinRef.current.remaining = remainingAfterSpin;
        freeSpinRef.current.totalAwarded += 5;
        setFreeSpinsRemaining(remainingAfterSpin);
        setFreeSpinsTotalAwarded((prev) => prev + 5);
        setStatusMessage('RETRIGGER! +5 SPIN GRATIS TAMBAHAN!');
        await sleep(900);
      }

      if (isFS && remainingAfterSpin <= 0) {
        freeSpinRef.current.active = false;
        setIsFreeSpinMode(false);
        phaseRef.current = 'FREE_SPIN_SUMMARY';
        setPhase('FREE_SPIN_SUMMARY');
        soundEngine.playBigWinFanfare();
        return;
      }

      phaseRef.current = 'IDLE';
      setPhase('IDLE');
    },
    [actualBet, baseBet, buyFreeSpinPrice, doubleChance, triggerHeroPower]
  );

  // Automatic progression for Free Spins and Autoplay when IDLE
  useEffect(() => {
    if (phase !== 'IDLE') return;

    if (isFreeSpinMode && freeSpinsRemaining > 0) {
      const t = setTimeout(() => {
        executeSpin({ fromFreeSpin: true });
      }, isTurbo ? 350 : 650);
      return () => clearTimeout(t);
    }

    if (!isFreeSpinMode && autoSpinsLeft > 0) {
      const t = setTimeout(() => {
        setAutoSpinsLeft((prev) => Math.max(0, prev - 1));
        executeSpin();
      }, isTurbo ? 300 : 650);
      return () => clearTimeout(t);
    }
  }, [autoSpinsLeft, executeSpin, freeSpinsRemaining, isFreeSpinMode, isTurbo, phase]);

  // Keyboard shortcuts: Spacebar / Enter to Spin or Quick-Stop, hold Space for Turbo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (showBuyModal || showPaytable || showSettings || showAutoplayModal) return;
        e.preventDefault();
        if (e.code === 'Space' && e.repeat && !spaceTurboActiveRef.current) {
          spaceTurboActiveRef.current = true;
          setIsTurbo(true);
        }
        if (phaseRef.current === 'IDLE' && !freeSpinRef.current.active) {
          executeSpin();
        } else if (!e.repeat && phaseRef.current !== 'IDLE') {
          quickStopRef.current = true;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (spaceTurboActiveRef.current) {
          spaceTurboActiveRef.current = false;
          if (!manualTurboRef.current) {
            setIsTurbo(false);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [executeSpin, showAutoplayModal, showBuyModal, showPaytable, showSettings]);

  const isSoundActive = sfxEnabled && volume > 0;

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    soundEngine.setSfxEnabled(next);
    setSfxEnabled(next);
    soundEngine.playSoundToggle(next && volume > 0);
  };

  const handleToggleMuteFromPopover = () => {
    if (isSoundActive) {
      soundEngine.setSfxEnabled(false);
      setSfxEnabled(false);
      soundEngine.playSoundToggle(false);
    } else {
      const nextVol = volume === 0 ? 50 : volume;
      setVolume(nextVol);
      soundEngine.setVolume(nextVol);
      soundEngine.setSfxEnabled(true);
      setSfxEnabled(true);
      soundEngine.playSoundToggle(true);
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    soundEngine.setVolume(nextVol);
    if (nextVol > 0 && !sfxEnabled) {
      setSfxEnabled(true);
      soundEngine.setSfxEnabled(true);
      soundEngine.playSoundToggle(true);
    } else if (nextVol === 0) {
      soundEngine.playSoundToggle(false);
    }
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    soundEngine.setMusicEnabled(next);
    setMusicEnabled(next);
    soundEngine.playSoundToggle(next);
  };

  const handleToggleTurboManual = () => {
    soundEngine.playButtonClick();
    setIsTurbo((prev) => {
      const next = !prev;
      manualTurboRef.current = next;
      return next;
    });
  };

  const handleStepBet = (delta: number) => {
    if (phase !== 'IDLE' || isFreeSpinMode) return;
    soundEngine.playButtonClick();
    setBetIndex((prev) => Math.min(BET_LEVELS.length - 1, Math.max(0, prev + delta)));
  };

  const handleBuyFeatureConfirm = () => {
    setShowBuyModal(false);
    executeSpin({ buyFeature: true });
  };

  const handleStartFreeSpins = () => {
    soundEngine.playButtonClick();
    freeSpinRef.current.active = true;
    setIsFreeSpinMode(true);
    phaseRef.current = 'IDLE';
    setPhase('IDLE');
  };

  const handleFinishFreeSpins = () => {
    soundEngine.playButtonClick();
    freeSpinRef.current.active = false;
    freeSpinRef.current.remaining = 0;
    freeSpinRef.current.cumulativeMult = 0;
    freeSpinRef.current.totalWon = 0;
    setIsFreeSpinMode(false);
    setFreeSpinsRemaining(0);
    setFreeSpinCumulativeMult(0);
    setFreeSpinTotalWon(0);
    setFreeSpinsTotalAwarded(0);
    phaseRef.current = 'IDLE';
    setPhase('IDLE');
    setStatusMessage('TAHAN SPASI UNTUK SPIN TURBO');
  };

  const openOnlyModal = (modal: 'buy' | 'paytable' | 'settings' | 'autoplay' | 'none') => {
    setShowBuyModal(modal === 'buy');
    setShowPaytable(modal === 'paytable');
    setShowSettings(modal === 'settings');
    setShowAutoplayModal(modal === 'autoplay');
    setShowVolumePopover(false);
  };

  const isBusy = phase !== 'IDLE';

  const renderTopHeadline = () => {
    if (isFreeSpinMode) {
      return `SPIN GRATIS: ${freeSpinsRemaining} DARI ${freeSpinsTotalAwarded} TERSISA`;
    }
    if (tumbleSubtotal > 0) {
      return `KEMENANGAN TUMBLE: ${formatIDR(tumbleSubtotal, true)}`;
    }
    if (!showPromo) {
      return 'MENANGKAN HINGGA 15,000 X TARUHAN';
    }

    if (headlineIndex === 1) {
      return 'SIMBOL DIBAYAR DI MANA SAJA DI LAYAR';
    }
    if (headlineIndex === 2) {
      return (
        <span className="inline-flex items-center gap-1.5">
          <span>RAIH</span>
          <img
            src={ASSETS.orbGreen}
            alt="Orb Pengali"
            referrerPolicy="no-referrer"
            className="w-[clamp(14px,2.1vw,32px)] h-[clamp(14px,2.1vw,32px)] object-contain inline-block drop-shadow-[0_0_6px_rgba(34,197,94,0.85)]"
          />
          <span>UNTUK MENGALIKAN KEMENANGAN RUNTUHAN</span>
        </span>
      );
    }
    if (headlineIndex === 3) {
      return (
        <span className="inline-flex items-center gap-1.5">
          <span>4×</span>
          <span className="text-cyan-300">SCATTER</span>
          <span>MEMENANGKAN SPIN GRATIS</span>
        </span>
      );
    }
    return 'MENANGKAN HINGGA 15 ,000 X TARUHAN';
  };

  const activeThemeConfig =
    ENVIRONMENT_THEMES.find((theme) => theme.id === environmentTheme) ?? ENVIRONMENT_THEMES[0];

  const skyFilterClass = isFreeSpinMode
    ? 'hue-rotate-[-24deg] saturate-150 brightness-75'
    : environmentTheme === 'midnight_storm'
      ? 'object-center brightness-[0.52] contrast-125 saturate-150 hue-rotate-[20deg]'
      : environmentTheme === 'golden_morning'
        ? 'object-top brightness-105 saturate-115 contrast-105'
        : 'brightness-100';

  const colonnadeFilterClass = isFreeSpinMode
    ? 'hue-rotate-[-18deg] contrast-115 brightness-80'
    : environmentTheme === 'midnight_storm'
      ? 'brightness-[0.62] contrast-120 saturate-75 hue-rotate-[185deg]'
      : environmentTheme === 'golden_morning'
        ? 'brightness-110 saturate-115'
        : 'opacity-100';

  return (
    <div className="w-full h-full bg-[#09040f] flex items-center justify-center overflow-hidden">
      {/* 16:9 Stage Container matching reference proportions */}
      <main
        className="relative w-screen h-[56.25vw] max-h-screen max-w-[177.78vh] overflow-hidden shadow-[0_0_60px_rgba(0,0,0,0.95)]"
        aria-label="Gates of Gatot Kaca 1000 Simulasi"
      >
        {/* Background Layer 1: Environment Sky & Valley Backdrop */}
        <img
          src={activeThemeConfig.skyBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 pointer-events-none ${skyFilterClass}`}
        />

        {/* Theme Atmosphere Overlay: Midnight Storm */}
        {environmentTheme === 'midnight_storm' && !isFreeSpinMode && (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(56,189,248,0.16),rgba(15,23,42,0.52)_58%,rgba(2,6,23,0.78)_100%)] pointer-events-none transition-opacity duration-700" />
            {!batterySaver && (
              <div
                className="absolute inset-0 bg-[radial-gradient(circle_at_50%_15%,rgba(186,230,253,0.45),transparent_65%)] pointer-events-none"
                style={{ animation: 'stormLightning 7.5s ease-in-out infinite' }}
              />
            )}
          </>
        )}

        {/* Theme Atmosphere Overlay: Golden Morning */}
        {environmentTheme === 'golden_morning' && !isFreeSpinMode && (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(254,240,138,0.22),rgba(251,191,36,0.08)_48%,transparent_80%)] pointer-events-none transition-opacity duration-700" />
        )}

        {/* Background Layer 2: Golden Temple Pillars & Pedestals */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img
            src={ASSETS.templeColonnade}
            alt=""
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover object-center transition-all duration-700 ${colonnadeFilterClass}`}
          />
        </div>

        {/* Free Spin Atmospheric Crimson/Violet Aura */}
        {isFreeSpinMode && (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(168,85,247,0.22),rgba(127,29,29,0.35)_70%,rgba(10,2,20,0.6))] pointer-events-none" />
        )}

        {/* TOP HEADER TEXT OR REAL-TIME KEMENANGAN TUMBLE PLAQUE */}
        {tumbleSubtotal > 0 ? (
          <div className="absolute top-[0.4%] left-[38.6%] w-[22.8%] h-[7.2%] z-30 flex flex-col items-center justify-start pointer-events-none animate-plaque-pop">
            <span
              className="relative z-20 font-display font-black text-[clamp(8px,1.02vw,17px)] tracking-wide text-[#ffe853] uppercase leading-none"
              style={{
                textShadow:
                  '-1.5px -1.5px 0 #26063b, 1.5px -1.5px 0 #26063b, -1.5px 1.5px 0 #26063b, 1.5px 1.5px 0 #26063b, 0 2px 6px rgba(0,0,0,0.95)',
              }}
            >
              KEMENANGAN TUMBLE
            </span>
            <div className="relative w-full flex-1 -mt-[1%] flex items-center justify-center">
              <img
                src={ASSETS.tumbleHeaderPlaque}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-fill drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
              />
              <span
                className="relative z-10 font-extrabold text-[clamp(11px,1.48vw,25px)] text-[#ffe869] tabular-nums leading-none"
                style={{
                  textShadow:
                    '-1.5px -1.5px 0 #26063b, 1.5px -1.5px 0 #26063b, -1.5px 1.5px 0 #26063b, 1.5px 1.5px 0 #26063b, 0 2px 6px rgba(0,0,0,0.95)',
                }}
              >
                {tumbleSubtotal.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>
        ) : (
          <div className="absolute top-[0.6%] left-[20%] w-[60%] h-[5.4%] z-20 flex items-center justify-center pointer-events-none">
            <h1
              className="font-display font-black text-[clamp(10px,1.58vw,27px)] tracking-wide text-[#ffe869] whitespace-nowrap tabular-nums"
              style={{
                textShadow:
                  '-2px -2px 0 #3b1100, 2px -2px 0 #3b1100, -2px 2px 0 #3b1100, 2px 2px 0 #3b1100, 0 3px 8px rgba(0,0,0,0.95)',
              }}
            >
              {renderTopHeadline()}
            </h1>
          </div>
        )}

        {/* LEFT SIDEBAR: Beli Spin Gratis Medallion, Taruhan Ganda Shield, Ornate Burgundy Box */}
        <aside className="absolute left-[7.4%] top-[6.8%] w-[11.6%] h-[80.2%] z-20 flex flex-col items-center justify-between">
          {/* Panel 1: Translucent Gold-Laurel Medallion (BELI SPIN GRATIS) */}
          <button
            type="button"
            disabled={isBusy || isFreeSpinMode || doubleChance}
            title={
              doubleChance
                ? 'Nonaktifkan Taruhan Ganda terlebih dahulu untuk membeli Spin Gratis'
                : 'Beli Spin Gratis (100x Taruhan Dasar)'
            }
            onMouseEnter={() => soundEngine.playHoverClick()}
            onClick={() => {
              soundEngine.playButtonClick();
              openOnlyModal(showBuyModal ? 'none' : 'buy');
            }}
            className={`relative w-[94%] aspect-square rounded-full flex flex-col items-center justify-center text-center px-1.5 hover:scale-[1.03] active:scale-[0.97] transition disabled:cursor-not-allowed cursor-pointer group ${
              doubleChance ? 'opacity-50 grayscale-[35%]' : 'disabled:opacity-60'
            }`}
          >
            {/* Frosted translucent olive-gold dome inside the ornate bezel */}
            <div className="pointer-events-none absolute inset-[9%] rounded-full bg-[radial-gradient(circle_at_48%_36%,rgba(238,229,182,0.72)_0%,rgba(196,178,108,0.62)_54%,rgba(128,112,56,0.75)_100%)] backdrop-blur-[2px] shadow-[inset_0_2px_10px_rgba(255,248,200,0.45)]" />
            <img
              src={ASSETS.buyMedallionHollow}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute -inset-[5%] w-[110%] h-[110%] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
            />

            <div className="relative z-10 flex flex-col items-center justify-center leading-tight pt-[4%]">
              <span
                className="font-display font-black text-[clamp(7px,0.76vw,13px)] text-[#2c3322] tracking-wide"
                style={{ textShadow: '0 1px 0 rgba(255,250,210,0.45)' }}
              >
                BELI
              </span>
              <span
                className="font-display font-black text-[clamp(7px,0.82vw,14px)] text-[#2c3322] tracking-wide"
                style={{ textShadow: '0 1px 0 rgba(255,250,210,0.45)' }}
              >
                SPIN GRATIS
              </span>
              <span className="mt-1 font-extrabold text-[clamp(10px,1.25vw,22px)] text-[#ffe359] text-stroke-dark tabular-nums whitespace-nowrap">
                {formatIDR(buyFreeSpinPrice, false)}
              </span>
            </div>
          </button>

          {/* Panel 2: Ornate Teal & Gold Shield (TARUHAN / GANDA) */}
          <div className="relative w-full h-[38.5%] flex flex-col items-center justify-between text-center py-[8.5%] px-[7%]">
            <img
              src={ASSETS.doubleChanceShield}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute -inset-[2%] w-[104%] h-[104%] object-fill drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
            />

            <div className="relative z-10 w-full flex flex-col items-center pt-[4%]">
              <div className="font-display font-black text-[clamp(8.5px,1vw,17px)] text-[#3ce8ff] text-stroke-dark leading-none">
                TARUHAN
              </div>
              <div className="mt-0.5 font-extrabold text-[clamp(9.5px,1.1vw,19px)] text-[#ffe36e] text-stroke-dark tabular-nums whitespace-nowrap">
                {formatIDR(doubleChanceBet, true)}
              </div>
            </div>

            <div className="relative z-10 w-full flex flex-col items-center">
              <div className="font-display font-black text-[clamp(10px,1.15vw,19px)] text-[#3ce8ff] text-stroke-dark leading-none tracking-wide">
                GANDA
              </div>
              <div className="mt-0.5 text-[clamp(6px,0.6vw,10.5px)] font-extrabold text-white text-stroke-dark leading-tight tracking-tight">
                PELUANG
                <br />
                MENANG FITUR
              </div>
            </div>

            <button
              type="button"
              disabled={isBusy || isFreeSpinMode}
              onMouseEnter={() => soundEngine.playHoverClick()}
              onClick={() => {
                soundEngine.playButtonClick();
                setDoubleChance((prev) => {
                  const next = !prev;
                  setStatusMessage(next ? 'PASANG TARUHANMU!' : 'TAHAN SPASI UNTUK SPIN TURBO');
                  return next;
                });
              }}
              className={`relative z-10 w-[88%] h-[18%] min-h-[20px] px-[6%] text-[clamp(7px,0.7vw,11px)] font-black flex items-center justify-between transition active:scale-95 disabled:opacity-55 cursor-pointer ${
                doubleChance ? 'flex-row-reverse' : ''
              }`}
            >
              <img
                src={ASSETS.doubleChancePill}
                alt=""
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 w-full h-full object-fill"
              />
              <span className="relative z-10 inline-flex items-center justify-center w-[28%] h-[78%] text-white text-[clamp(7px,0.72vw,11px)]">
                <img
                  src={ASSETS.doubleChanceBtnGreen}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-fill"
                />
                <span className="relative z-10 leading-none">{doubleChance ? '✓' : '➡'}</span>
              </span>
              <span className="relative z-10 flex-1 text-center tracking-wide text-white text-stroke-dark">
                {doubleChance ? 'AKTIF' : 'NONAKTIF'}
              </span>
            </button>
          </div>

          {/* Panel 3: Ornate Gold & Ruby Tumble History Box */}
          <div className="relative w-full h-[31.2%] flex flex-col items-center justify-end p-[7.5%] text-center">
            <div className="absolute inset-[2.5%] rounded-sm bg-[linear-gradient(180deg,#2a0810_0%,#1c0409_100%)] shadow-[0_6px_14px_rgba(0,0,0,0.88),inset_0_0_16px_rgba(0,0,0,0.95)]" />
            <img
              src={ASSETS.tumbleBoxFrame}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute -inset-[2%] w-[104%] h-[104%] object-fill z-20 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
            />

            <div className="relative z-10 w-full h-full flex flex-col justify-end overflow-hidden">
              {tumbleHistory.length > 0 ? (
                <div className="w-full max-h-full flex flex-col-reverse justify-start gap-[3px] overflow-y-auto custom-scroll">
                  {tumbleHistory.slice(0, 5).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between rounded-[2px] bg-[#171e40]/95 border-t border-[#4b5d9e]/45 px-2 py-[3px] text-[clamp(7.5px,0.78vw,12.5px)] tabular-nums shadow-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-white">{entry.count}</span>
                        <img
                          src={SYMBOL_DEFINITIONS[entry.symbolId].image}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-[clamp(11px,1.08vw,17px)] h-[clamp(11px,1.08vw,17px)] object-contain"
                        />
                      </div>
                      <span className="font-extrabold text-white truncate">
                        {entry.payout.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              ) : isFreeSpinMode ? (
                <div className="flex-1 flex flex-col items-center justify-center leading-tight">
                  <div className="font-display font-black text-[clamp(6.5px,0.7vw,11px)] text-amber-200">
                    PENGALI TOTAL
                  </div>
                  <div className="mt-0.5 font-display font-black text-[clamp(16px,2.2vw,36px)] text-[#ffe869] text-stroke-gold tabular-nums leading-none">
                    {freeSpinCumulativeMult}x
                  </div>
                  <div className="mt-1 text-[clamp(5.5px,0.52vw,9px)] font-semibold text-purple-200/80">
                    BERLAKU DI SPIN MENANG
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </aside>

        {/* CENTER 6x5 REEL BOARD (Matches reference frame proportions & flush inner window) */}
        <section className="absolute left-[19.8%] top-[6.2%] w-[60.4%] h-[81.6%] z-10">
          <div
            className={`absolute left-[4.4%] right-[4.4%] top-[4.5%] bottom-[4.8%] rounded-[4px] overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.92)] ${
              victoryShineActive ? 'animate-victory-shine' : ''
            }`}
          >
            <img
              src={ASSETS.reelGridBg}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-fill pointer-events-none"
            />

            <div className="relative z-10 w-full h-full grid grid-cols-6 px-[1.2%] py-[1.2%]">
              {grid.map((column, colIndex) => {
                const isColSpinning = spinningCols[colIndex];
                if (isColSpinning) {
                  const baseFive = Array.from({ length: 5 }, (_, idx) => {
                    const symId =
                      REGULAR_SYMBOLS[(colIndex * 3 + idx * 2) % REGULAR_SYMBOLS.length];
                    return SYMBOL_DEFINITIONS[symId];
                  });
                  const stripSymbols = [...baseFive, ...baseFive];
                  return (
                    <div
                      key={`spin-col-${colIndex}`}
                      className="relative h-full overflow-hidden"
                    >
                      <div className="absolute inset-x-0 top-0 h-[200%] flex flex-col animate-reel-spin-stream blur-[1px] opacity-95">
                        {stripSymbols.map((sym, idx) => (
                          <div
                            key={idx}
                            className="h-[10%] w-full flex items-center justify-center p-[8%]"
                          >
                            <img
                              src={sym.image}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-[88%] h-[88%] object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.85)]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={colIndex} className="grid grid-rows-5 h-full">
                    {column.map((cell, rowIndex) => (
                      <SymbolTile
                        key={cell.uid}
                        cell={cell}
                        colIndex={colIndex}
                        rowIndex={rowIndex}
                        isTurbo={isTurbo || batterySaver}
                        isBursting={burstingSet.has(`${colIndex}-${rowIndex}`)}
                        isOrbTriggering={orbsTriggering && cell.symbolId === 'multiplier'}
                        batterySaver={batterySaver}
                      />
                    ))}
                  </div>
                );
              })}
            </div>

            {/* Real-time floating cluster payout readout */}
            {activeClusterWin !== null && activeClusterWin > 0 && (
              <div className="absolute inset-0 z-[25] flex items-center justify-center pointer-events-none">
                <div
                  className="font-display font-black text-[clamp(16px,2.4vw,40px)] text-[#ffe869] tabular-nums animate-plaque-pop"
                  style={{
                    textShadow:
                      '-2px -2px 0 #26063b, 2px -2px 0 #26063b, -2px 2px 0 #26063b, 2px 2px 0 #26063b, 0 0 18px rgba(255,215,0,0.9)',
                  }}
                >
                  {activeClusterWin.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
              </div>
            )}

            {appliedMultiplierText && (
              <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
                <div className="px-6 py-3 rounded-2xl border-2 border-[#ffe869] bg-black/85 shadow-[0_0_35px_rgba(255,215,0,0.8)] font-display font-black text-[clamp(13px,1.8vw,30px)] text-[#ffe869] text-stroke-dark tabular-nums animate-plaque-pop">
                  {appliedMultiplierText}
                </div>
              </div>
            )}
          </div>

          <img
            src={ASSETS.boardFrame}
            alt=""
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-fill z-20 drop-shadow-[0_10px_22px_rgba(0,0,0,0.75)]"
          />
        </section>

        {/* RIGHT SIDE: Official Logo & Gatot Kaca Warrior on Golden Pedestal */}
        <div className="absolute right-[2.6%] top-[2.4%] w-[14.8%] z-20 pointer-events-none flex justify-center">
          <img
            src={ASSETS.logo}
            alt="Gates of Gatot Kaca 1000"
            referrerPolicy="no-referrer"
            className="w-full h-auto object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
          />
        </div>

        <div className="absolute right-[0.5%] bottom-[10.4%] w-[19%] h-[60%] z-10 pointer-events-none flex items-end justify-center">
          <GatotKacaHero
            isPowered={heroPowered}
            isOrbsTriggering={orbsTriggering}
            isFreeSpinMode={isFreeSpinMode}
            batterySaver={batterySaver}
          />
        </div>

        {/* BOARD-BOUNDED MODALS (Settings, 7-page Info, Buy Free Spin, Autoplay) */}
        <BuyFreeSpinModal
          isOpen={showBuyModal}
          price={buyFreeSpinPrice}
          baseBet={baseBet}
          credit={credit}
          canDecreaseBet={!isBusy && !isFreeSpinMode && betIndex > 0}
          canIncreaseBet={!isBusy && !isFreeSpinMode && betIndex < BET_LEVELS.length - 1}
          onStepBet={handleStepBet}
          onConfirm={handleBuyFeatureConfirm}
          onCancel={() => setShowBuyModal(false)}
        />

        <PaytableModal
          isOpen={showPaytable}
          baseBet={baseBet}
          onClose={() => setShowPaytable(false)}
        />

        <SettingsModal
          isOpen={showSettings}
          actualBet={actualBet}
          canDecreaseBet={!isBusy && !isFreeSpinMode && betIndex > 0}
          canIncreaseBet={!isBusy && !isFreeSpinMode && betIndex < BET_LEVELS.length - 1}
          batterySaver={batterySaver}
          musicEnabled={musicEnabled}
          sfxEnabled={sfxEnabled}
          showPromo={showPromo}
          environmentTheme={environmentTheme}
          stats={stats}
          onStepBet={handleStepBet}
          onToggleBatterySaver={() => {
            soundEngine.playButtonClick();
            setBatterySaver((prev) => !prev);
          }}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onTogglePromo={() => {
            soundEngine.playButtonClick();
            setShowPromo((prev) => !prev);
          }}
          onChangeTheme={(theme) => setEnvironmentTheme(theme)}
          onResetCredit={(amt) => {
            const updatedBal = setSyncExactBalance(amt);
            creditRef.current = updatedBal;
            setCredit(updatedBal);
            setStatusMessage(`SALDO DEMO DIATUR KE ${formatIDR(updatedBal, false)}`);
          }}
          onClose={() => setShowSettings(false)}
        />

        <AutoplayModal
          isOpen={showAutoplayModal}
          isTurbo={isTurbo}
          onToggleTurbo={handleToggleTurboManual}
          onStart={(cnt) => setAutoSpinsLeft(cnt)}
          onClose={() => setShowAutoplayModal(false)}
        />

        {/* BOTTOM FOOTER CONTROL HUD */}
        <footer className="absolute inset-x-0 bottom-0 h-[14.2%] z-30 bg-gradient-to-t from-[#050201]/96 via-[#0d0504]/82 to-transparent pointer-events-none">
          <div className="relative w-full h-full">
            <div className="absolute left-[0.8%] bottom-[6%] text-[clamp(7px,0.7vw,11px)] font-bold tracking-wider text-white/75 whitespace-nowrap">
              SIMULASI VIRTUAL
            </div>

            {/* Left-Center HUD: Utility Icons + Floating Volume Popover + Credit & Bet */}
            <div
              ref={volumePopoverRef}
              className="pointer-events-auto absolute left-[18.2%] bottom-[10%] flex items-center gap-2.5 sm:gap-3"
            >
              {/* Floating Volume Slider Popover (matches image_8776341b.png) */}
              {showVolumePopover && (
                <div className="absolute bottom-[125%] left-0 z-40 flex items-center gap-2.5 rounded-md border border-white/25 bg-black/92 px-3 py-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.9)]">
                  <button
                    type="button"
                    onMouseEnter={() => soundEngine.playHoverClick()}
                    onClick={handleToggleMuteFromPopover}
                    aria-label={isSoundActive ? 'Bisukan Suara' : 'Aktifkan Suara'}
                    className="text-white hover:text-[#ffe869] transition cursor-pointer shrink-0"
                  >
                    {isSoundActive ? (
                      <Volume2 className="w-[clamp(14px,1.4vw,20px)] h-[clamp(14px,1.4vw,20px)]" />
                    ) : (
                      <VolumeX className="w-[clamp(14px,1.4vw,20px)] h-[clamp(14px,1.4vw,20px)] text-red-400" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sfxEnabled ? volume : 0}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    aria-label="Volume Permainan"
                    className="w-[clamp(78px,8.5vw,135px)] h-1.5 accent-[#dc2626] cursor-pointer"
                  />
                  <span className="w-[3ch] text-right font-extrabold text-[clamp(10px,1.05vw,16px)] text-white tabular-nums">
                    {sfxEnabled ? volume : 0}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onMouseEnter={() => soundEngine.playHoverClick()}
                    onClick={() => {
                      soundEngine.playButtonClick();
                      openOnlyModal(showSettings ? 'none' : 'settings');
                    }}
                    title="Pengaturan Sistem"
                    aria-label="Pengaturan"
                    className={`w-[clamp(18px,1.65vw,28px)] h-[clamp(18px,1.65vw,28px)] rounded-full border bg-black/80 flex items-center justify-center transition cursor-pointer ${
                      showSettings
                        ? 'border-[#ffd754] text-[#ffd754]'
                        : 'border-white/70 text-white hover:border-[#ffd754] hover:text-[#ffd754]'
                    }`}
                  >
                    <Menu className="w-[55%] h-[55%]" />
                  </button>
                  <button
                    type="button"
                    onMouseEnter={() => soundEngine.playHoverClick()}
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setShowVolumePopover((prev) => !prev);
                    }}
                    title="Pengaturan Volume Suara"
                    aria-label="Suara"
                    className={`w-[clamp(18px,1.65vw,28px)] h-[clamp(18px,1.65vw,28px)] rounded-full border bg-black/80 flex items-center justify-center transition cursor-pointer ${
                      showVolumePopover
                        ? 'border-[#ffd754] text-[#ffd754]'
                        : 'border-white/70 text-white hover:border-[#ffd754] hover:text-[#ffd754]'
                    }`}
                  >
                    {isSoundActive ? (
                      <Volume2 className="w-[55%] h-[55%]" />
                    ) : (
                      <VolumeX className="w-[55%] h-[55%] text-slate-400" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onMouseEnter={() => soundEngine.playHoverClick()}
                  onClick={() => {
                    soundEngine.playButtonClick();
                    openOnlyModal(showPaytable ? 'none' : 'paytable');
                  }}
                  title="Tabel Pembayaran & Aturan"
                  aria-label="Informasi Paytable"
                  className={`w-[clamp(26px,2.35vw,38px)] h-[clamp(26px,2.35vw,38px)] rounded-full border-2 bg-black/85 flex items-center justify-center transition cursor-pointer ${
                    showPaytable
                      ? 'border-[#ffd754] text-[#ffd754]'
                      : 'border-white/80 text-white hover:border-[#ffd754] hover:text-[#ffd754]'
                  }`}
                >
                  <Info className="w-[55%] h-[55%]" />
                </button>
              </div>

              <div className="leading-snug text-[clamp(9px,1.02vw,17px)] tabular-nums">
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="font-extrabold text-[#ffcf4d]">KREDIT</span>
                  <span className="font-extrabold text-white">{formatIDR(credit, true)}</span>
                </div>
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="font-extrabold text-[#ffcf4d]">TARUHAN</span>
                  <span className="font-extrabold text-white">{formatIDR(actualBet, true)}</span>
                </div>
              </div>
            </div>

            {/* Center HUD: Live Status & Pragmatic Single-Line Win Readout */}
            <div className="absolute left-[34.5%] w-[31%] bottom-[22%] text-center flex flex-col items-center justify-center">
              {tumbleSubtotal > 0 || currentSpinWin > 0 ? (
                <div className="font-display font-black tracking-wide text-[clamp(12px,1.75vw,30px)] text-stroke-dark tabular-nums whitespace-nowrap leading-none">
                  <span className="text-[#ffcf4d] mr-2">KEMENANGAN</span>
                  <span className="text-white">
                    {formatIDR(currentSpinWin > 0 ? currentSpinWin : tumbleSubtotal, true)}
                  </span>
                </div>
              ) : (
                <div className="font-display font-black tracking-wide text-[clamp(9.5px,1.12vw,19px)] text-white text-stroke-dark tabular-nums truncate">
                  {statusMessage}
                </div>
              )}
            </div>

            {/* Right-Center HUD: - / SPIN / + / Turbo and MAIN OTOMATIS underneath */}
            <div className="pointer-events-auto absolute right-[18.4%] bottom-[2.6%] flex flex-col items-center">
              <div className="flex items-center gap-2 sm:gap-2.5">
                <button
                  type="button"
                  disabled={isBusy || isFreeSpinMode || betIndex === 0}
                  onMouseEnter={() => soundEngine.playHoverClick()}
                  onClick={() => handleStepBet(-1)}
                  title="Kurangi Taruhan"
                  aria-label="Kurangi Taruhan"
                  className="w-[clamp(24px,2.45vw,40px)] h-[clamp(24px,2.45vw,40px)] rounded-full border-2 border-white/85 bg-black/45 backdrop-blur-[1px] text-white font-black text-[clamp(14px,1.5vw,24px)] flex items-center justify-center shadow-lg hover:border-[#ffe36e] active:scale-95 transition disabled:opacity-40 cursor-pointer"
                >
                  −
                </button>

                <button
                  type="button"
                  disabled={!isBusy && isFreeSpinMode}
                  onMouseEnter={() => soundEngine.playHoverClick()}
                  onClick={() => {
                    if (isBusy) {
                      quickStopRef.current = true;
                      return;
                    }
                    openOnlyModal('none');
                    executeSpin();
                  }}
                  title={isBusy ? 'Hentikan Cepat (Spasi)' : 'Putar (Spasi)'}
                  aria-label={isBusy ? 'Hentikan Cepat' : 'Putar'}
                  className="relative w-[clamp(48px,5.2vw,88px)] h-[clamp(48px,5.2vw,88px)] rounded-full border-[3px] border-white bg-black/38 backdrop-blur-[1px] text-white flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.3),inset_0_0_10px_rgba(255,255,255,0.16)] hover:scale-105 hover:border-[#ffe36e] active:scale-95 transition disabled:opacity-65 cursor-pointer"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="absolute -top-[16%] -left-[12%] w-[38%] h-[38%] fill-white pointer-events-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)] -rotate-[28deg]"
                  >
                    <path d="M3 18h18l-2-10-4.5 4.5L12 5 9.5 12.5 5 8z" />
                  </svg>
                  {isBusy ? (
                    <span className="w-[38%] h-[38%] rounded-[4px] border-[3px] border-white/95 bg-transparent shadow-[0_0_8px_rgba(255,255,255,0.5)]" />
                  ) : (
                    <svg viewBox="0 0 64 64" className="w-[68%] h-[68%] fill-current">
                      <path d="M32 10c-12.1 0-22 9.9-22 22h6c0-8.8 7.2-16 16-16 4.4 0 8.4 1.8 11.3 4.7L37 27h17V10l-6.4 6.4C43.6 12.4 38.1 10 32 10zm16 22c0 8.8-7.2 16-16 16-4.4 0-8.4-1.8-11.3-4.7L27 37H10v17l6.4-6.4C20.4 51.6 25.9 54 32 54c12.1 0 22-9.9 22-22h-6z" />
                    </svg>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isBusy || isFreeSpinMode || betIndex === BET_LEVELS.length - 1}
                  onMouseEnter={() => soundEngine.playHoverClick()}
                  onClick={() => handleStepBet(1)}
                  title="Tambah Taruhan"
                  aria-label="Tambah Taruhan"
                  className="w-[clamp(24px,2.45vw,40px)] h-[clamp(24px,2.45vw,40px)] rounded-full border-2 border-white/85 bg-black/45 backdrop-blur-[1px] text-white font-black text-[clamp(14px,1.5vw,24px)] flex items-center justify-center shadow-lg hover:border-[#ffe36e] active:scale-95 transition disabled:opacity-40 cursor-pointer"
                >
                  +
                </button>

                <button
                  type="button"
                  onMouseEnter={() => soundEngine.playHoverClick()}
                  onClick={handleToggleTurboManual}
                  title="Mode Spin Turbo"
                  aria-label="Spin Turbo"
                  className={`w-[clamp(22px,2.1vw,34px)] h-[clamp(22px,2.1vw,34px)] rounded-full border flex items-center justify-center transition cursor-pointer ${
                    isTurbo
                      ? 'bg-amber-400 text-black border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.85)]'
                      : 'bg-black/80 text-white/85 border-white/60 hover:border-[#ffe36e]'
                  }`}
                >
                  <Zap className="w-[52%] h-[52%]" />
                </button>
              </div>

              <button
                type="button"
                disabled={isFreeSpinMode}
                onMouseEnter={() => soundEngine.playHoverClick()}
                onClick={() => {
                  soundEngine.playButtonClick();
                  if (autoSpinsLeft > 0) {
                    setAutoSpinsLeft(0);
                  } else {
                    openOnlyModal(showAutoplayModal ? 'none' : 'autoplay');
                  }
                }}
                className={`mt-1 px-3 py-0.5 rounded-full border text-[clamp(7px,0.7vw,11px)] font-black tracking-wide flex items-center gap-1.5 whitespace-nowrap shadow-md transition cursor-pointer disabled:opacity-45 ${
                  autoSpinsLeft > 0
                    ? 'bg-red-700 text-white border-red-300'
                    : 'bg-[#121010]/95 text-white border-white/85 hover:border-[#ffe36e]'
                }`}
              >
                <span className="text-[clamp(6px,0.65vw,10px)]">{autoSpinsLeft > 0 ? '■' : '»'}</span>
                <span>{autoSpinsLeft > 0 ? `BERHENTI (${autoSpinsLeft})` : 'MAIN OTOMATIS'}</span>
              </button>
            </div>
          </div>
        </footer>

        {/* FULLSCREEN CELEBRATIONS & FREE SPIN INTRO/SUMMARY */}
        {phase === 'FREE_SPIN_INTRO' && (
          <FreeSpinOverlayModal
            mode="INTRO"
            spinsCount={freeSpinsTotalAwarded}
            totalWon={freeSpinTotalWon}
            onAction={handleStartFreeSpins}
          />
        )}

        {phase === 'FREE_SPIN_SUMMARY' && (
          <FreeSpinOverlayModal
            mode="SUMMARY"
            spinsCount={freeSpinsTotalAwarded}
            totalWon={freeSpinTotalWon}
            onAction={handleFinishFreeSpins}
          />
        )}

        <WinCelebrationOverlay
          tier={winCelebration.tier}
          amount={winCelebration.amount}
          onDismiss={() => {
            setWinCelebration({ tier: 'NONE', amount: 0 });
            setVictoryShineActive(false);
          }}
        />
      </main>
    </div>
  );
}
