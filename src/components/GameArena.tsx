import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Clock,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Undo2,
  ChevronRight,
  LockOpen,
} from 'lucide-react';
import { GameLevel } from '../data/levels';
import { solveRemainingCoins } from '../utils/coinSolver';
import { soundFX } from '../utils/sound';
import { CoinMintButton, CollectedCoinChip } from './CoinToken';

export interface LevelClearResult {
  levelId: GameLevel['id'];
  stars: number;
  xpEarned: number;
  coinsCollected: number;
}

interface FloatingXp {
  id: number;
  text: string;
  positive: boolean;
}

interface GameArenaProps {
  level: GameLevel;
  onExitToMap: () => void;
  onLevelComplete: (result: LevelClearResult) => void;
}

export const GameArena: React.FC<GameArenaProps> = ({
  level,
  onExitToMap,
  onLevelComplete,
}) => {
  const [phase, setPhase] = useState<'BRIEFING' | 'ACTIVE' | 'ROUND_CLEAR' | 'LEVEL_SUMMARY'>('BRIEFING');
  const [roundIdx, setRoundIdx] = useState(0);
  const [pickedCoins, setPickedCoins] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(level.rounds[0].timeLimitSec);
  const [streak, setStreak] = useState(0);
  const [shakeVault, setShakeVault] = useState(false);
  const [floatingAlerts, setFloatingAlerts] = useState<FloatingXp[]>([]);
  const [reactiveTip, setReactiveTip] = useState<string>(level.rounds[0].roundTip);

  // Per-round results keyed by round index so retrying a round never double-counts XP or stars
  const [roundResults, setRoundResults] = useState<
    Record<number, { xp: number; coins: number; stars: number }>
  >({});

  const levelXp = useMemo(
    () => Object.values(roundResults).reduce((sum, r) => sum + r.xp, 0),
    [roundResults]
  );

  const levelCoinsCount = useMemo(
    () => Object.values(roundResults).reduce((sum, r) => sum + r.coins, 0),
    [roundResults]
  );

  const roundStarsList = useMemo(
    () => Object.values(roundResults).map((r) => r.stars),
    [roundResults]
  );

  const [lastRoundSummary, setLastRoundSummary] = useState<{
    coinsUsed: number;
    parCoins: number;
    stars: number;
    baseXp: number;
    parBonus: number;
    speedBonus: number;
    totalRoundXp: number;
  } | null>(null);

  const round = level.rounds[roundIdx];

  const currentSum = useMemo(
    () => pickedCoins.reduce((acc, c) => acc + c, 0),
    [pickedCoins]
  );

  const remainingTarget = round.target - currentSum;

  const remainingStock = useMemo(() => {
    const stockMap: Record<number, number | undefined> = {};
    for (const coin of round.coins) {
      if (round.stock && round.stock[coin] !== undefined) {
        const used = pickedCoins.filter((p) => p === coin).length;
        stockMap[coin] = Math.max(0, round.stock[coin] - used);
      } else {
        stockMap[coin] = undefined;
      }
    }
    return stockMap;
  }, [round, pickedCoins]);

  // Initial optimal par for the whole round
  const initialPar = useMemo(() => {
    const initialStock: Record<number, number | undefined> = {};
    for (const coin of round.coins) {
      initialStock[coin] = round.stock ? round.stock[coin] : undefined;
    }
    return solveRemainingCoins(round.target, round.coins, initialStock).minCoins;
  }, [round]);

  // Live solver from current state
  const liveSolution = useMemo(
    () => solveRemainingCoins(remainingTarget, round.coins, remainingStock),
    [remainingTarget, round.coins, remainingStock]
  );

  const addFloatingAlert = useCallback((text: string, positive = true) => {
    const id = Date.now() + Math.random();
    setFloatingAlerts((prev) => [...prev.slice(-3), { id, text, positive }]);
    setTimeout(() => {
      setFloatingAlerts((prev) => prev.filter((item) => item.id !== id));
    }, 1150);
  }, []);

  // Countdown timer during active play
  useEffect(() => {
    if (phase !== 'ACTIVE') return;
    if (timeLeft <= 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, timeLeft]);

  const startRound = useCallback(
    (idx: number) => {
      const targetRound = level.rounds[idx];
      setRoundIdx(idx);
      setPickedCoins([]);
      setTimeLeft(targetRound.timeLimitSec);
      setStreak(0);
      setReactiveTip(targetRound.roundTip);
      setPhase('ACTIVE');
    },
    [level.rounds]
  );

  const handlePickCoin = useCallback(
    (coinValue: number) => {
      if (phase !== 'ACTIVE') return;

      const stockLeft = remainingStock[coinValue];
      if (stockLeft !== undefined && stockLeft <= 0) return;

      if (coinValue > remainingTarget) {
        soundFX.playOvershoot();
        setShakeVault(true);
        setTimeout(() => setShakeVault(false), 320);
        setReactiveTip(`Too heavy! You only need ${remainingTarget} more gold.`);
        addFloatingAlert('Too big!', false);
        return;
      }

      const isOptimalMove = liveSolution.bestNextCoins.includes(coinValue);
      const nextCoins = [...pickedCoins, coinValue];
      const nextSum = currentSum + coinValue;
      const nextRemaining = round.target - nextSum;

      setPickedCoins(nextCoins);
      soundFX.playCoin(coinValue, isOptimalMove);

      if (isOptimalMove) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        const streakBonus = nextStreak >= 2 ? nextStreak * 10 : 15;
        addFloatingAlert(`Optimal! +${streakBonus} XP`, true);
        if (nextRemaining > 0) {
          setReactiveTip(
            round.isTrapChallenge
              ? 'Sharp eye! Keep going to unlock the chest in minimum moves.'
              : 'Great greedy pick! Keep grabbing the biggest fitting coin.'
          );
        }
      } else {
        setStreak(0);
        if (round.isTrapChallenge && coinValue === round.trapCoin && round.trapHint) {
          setReactiveTip(round.trapHint);
          addFloatingAlert('Trap coin!', false);
        } else if (liveSolution.bestNextCoins.length > 0) {
          const suggested = liveSolution.bestNextCoins[0];
          setReactiveTip(
            `Tip: A ${suggested} coin fits cleanly here and saves moves!`
          );
        }
      }

      // Check if chest unlocked!
      if (nextRemaining === 0) {
        const coinsUsed = nextCoins.length;
        const diffFromPar = Math.max(0, coinsUsed - initialPar);
        const stars = diffFromPar === 0 ? 3 : diffFromPar <= 2 ? 2 : 1;
        const parBonus = diffFromPar === 0 ? 100 : diffFromPar === 1 ? 45 : 0;
        const speedBonus = timeLeft > 0 ? Math.min(80, timeLeft * 2) : 0;
        const totalRoundXp = round.baseXp + parBonus + speedBonus;

        setRoundResults((prev) => ({
          ...prev,
          [roundIdx]: { xp: totalRoundXp, coins: coinsUsed, stars },
        }));
        setLastRoundSummary({
          coinsUsed,
          parCoins: initialPar,
          stars,
          baseXp: round.baseXp,
          parBonus,
          speedBonus,
          totalRoundXp,
        });

        soundFX.playRoundClear();
        setPhase('ROUND_CLEAR');
      }
    },
    [
      phase,
      remainingStock,
      remainingTarget,
      liveSolution,
      pickedCoins,
      currentSum,
      round,
      roundIdx,
      streak,
      initialPar,
      timeLeft,
      addFloatingAlert,
    ]
  );

  const handleUndo = useCallback(() => {
    if (phase !== 'ACTIVE' || pickedCoins.length === 0) return;
    soundFX.playUndo();
    setPickedCoins((prev) => prev.slice(0, -1));
    setStreak(0);
    if (pickedCoins.length === 1) {
      setReactiveTip(round.roundTip);
    }
  }, [phase, pickedCoins.length, round.roundTip]);

  const handleRemoveAtIndex = useCallback(
    (index: number) => {
      if (phase !== 'ACTIVE') return;
      soundFX.playUndo();
      setPickedCoins((prev) => prev.filter((_, idx) => idx !== index));
      setStreak(0);
    },
    [phase]
  );

  const handleClear = useCallback(() => {
    if (phase !== 'ACTIVE' || pickedCoins.length === 0) return;
    soundFX.playUndo();
    setPickedCoins([]);
    setStreak(0);
    setReactiveTip(round.roundTip);
  }, [phase, pickedCoins.length, round.roundTip]);

  // Keyboard shortcuts [1]..[6], Backspace/Z for undo
  const sortedCoinsDesc = useMemo(
    () => [...round.coins].sort((a, b) => b - a),
    [round.coins]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'ACTIVE') return;
      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        if (sortedCoinsDesc[idx] !== undefined) {
          e.preventDefault();
          handlePickCoin(sortedCoinsDesc[idx]);
        }
      } else if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, sortedCoinsDesc, handlePickCoin, handleUndo]);

  const handleAdvanceAfterRound = () => {
    if (roundIdx + 1 < level.rounds.length) {
      startRound(roundIdx + 1);
    } else {
      soundFX.playLevelVictory();
      setPhase('LEVEL_SUMMARY');
    }
  };

  const handleFinishLevel = () => {
    const avgStars =
      roundStarsList.length > 0
        ? Math.max(
            1,
            Math.round(
              roundStarsList.reduce((a, b) => a + b, 0) / roundStarsList.length
            )
          )
        : 1;
    onLevelComplete({
      levelId: level.id,
      stars: avgStars,
      xpEarned: levelXp,
      coinsCollected: levelCoinsCount,
    });
  };

  const progressPct = Math.min(100, Math.round((currentSum / round.target) * 100));

  // BRIEFING OVERLAY VIEW
  if (phase === 'BRIEFING') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <button
          type="button"
          onClick={onExitToMap}
          className="mb-6 inline-flex items-center gap-2 rounded-lg border border-emerald-800/70 bg-[#10241d] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          All Levels
        </button>

        <div className="overflow-hidden rounded-2xl border border-emerald-800/70 bg-[#10231c] shadow-2xl">
          <div className="relative h-56 sm:h-72">
            <img
              src={level.imageUrl}
              alt={level.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#10231c] via-[#10231c]/45 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6">
              <div className="text-xs font-medium text-amber-300">
                Level {level.levelNumber} · {level.difficultyLabel} · {level.rounds.length} Vaults
              </div>
              <h2
                className="mt-1 text-3xl font-bold text-white sm:text-4xl"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {level.title}
              </h2>
            </div>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            <div className="rounded-xl border border-amber-500/30 bg-[#152d24] p-5">
              <div className="flex items-start gap-3">
                <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <h3 className="text-sm font-semibold text-amber-300">
                    {level.learningTipTitle}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                    {level.learningTipBody}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="text-sm text-slate-300">
                Match each vault target using the fewest coins to earn 3 Stars and bonus XP.
              </div>
              <button
                type="button"
                onClick={() => startRound(0)}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
              >
                Enter Vault
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LEVEL COMPLETE SUMMARY VIEW
  if (phase === 'LEVEL_SUMMARY') {
    const avgStars =
      roundStarsList.length > 0
        ? Math.max(
            1,
            Math.round(
              roundStarsList.reduce((a, b) => a + b, 0) / roundStarsList.length
            )
          )
        : 1;

    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="overflow-hidden rounded-2xl border border-amber-500/50 bg-[#10231c] p-6 text-center shadow-2xl sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/15">
            <Trophy className="h-8 w-8 text-amber-400" />
          </div>

          <p className="mt-4 text-xs font-semibold tracking-wider text-amber-300 uppercase">
            Level {level.levelNumber} Cleared · {level.difficultyLabel}
          </p>
          <h2
            className="mt-1 text-3xl font-bold text-white sm:text-4xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {level.title} Conquered!
          </h2>

          <div className="mt-5 flex items-center justify-center gap-2">
            {[1, 2, 3].map((starNum) => (
              <Star
                key={starNum}
                className={`h-8 w-8 ${
                  starNum <= avgStars
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-600'
                }`}
              />
            ))}
          </div>

          <div className="mx-auto mt-7 grid max-w-lg grid-cols-3 divide-x divide-emerald-800/70 rounded-xl border border-emerald-800/70 bg-[#0b1914]">
            <div className="p-4">
              <div className="text-xs text-slate-400">Level XP</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
                +{levelXp}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-400">Coins Used</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                {levelCoinsCount}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-400">Vaults</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-300">
                {level.rounds.length}/{level.rounds.length}
              </div>
            </div>
          </div>

          <div className="mx-auto mt-6 max-w-xl rounded-xl border border-amber-400/30 bg-[#142c23] p-4 text-left">
            <div className="flex items-start gap-3">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <div className="text-xs font-semibold text-amber-300">Key Takeaway Unlocked</div>
                <p className="mt-1 text-sm text-slate-200">{level.takeawayTip}</p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => {
                setRoundResults({});
                startRound(0);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-700 bg-[#0d1f18] px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-amber-400/50 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              Replay Level
            </button>

            <button
              type="button"
              onClick={handleFinishLevel}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              {level.levelNumber < 3 ? 'Continue Journey' : 'Claim Your Certificate'}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ACTIVE PLAY & ROUND CLEAR VIEW
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Top Level Sub-Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onExitToMap}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-800/80 bg-[#10241d] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Map
          </button>
          <div>
            <div className="text-xs font-medium text-amber-300">
              Level {level.levelNumber} · {level.difficultyLabel} · Vault {roundIdx + 1} of{' '}
              {level.rounds.length}
            </div>
            <h2
              className="text-xl font-bold text-white sm:text-2xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {round.chestName}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-6 font-mono text-sm tabular-nums">
          <div className="text-right">
            <div className="font-sans text-[11px] text-slate-400">Level XP</div>
            <div className="font-bold text-amber-300">{levelXp} XP</div>
          </div>
          <div className="text-right">
            <div className="font-sans text-[11px] text-slate-400">Streak</div>
            <div className="font-bold text-emerald-300">×{streak}</div>
          </div>
          <div
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 ${
              timeLeft <= 8 && timeLeft > 0
                ? 'border-rose-500/60 bg-rose-950/50 text-rose-300'
                : 'border-emerald-800/80 bg-[#10241d] text-slate-100'
            }`}
          >
            <Clock className="h-4 w-4 text-amber-400" />
            <span className="font-bold">{timeLeft}s</span>
          </div>
        </div>
      </div>

      {/* Main Two-Column Arena */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Vault Target & Collected Coins Tray (7 cols) */}
        <div className="space-y-5 lg:col-span-7">
          <div
            className={`relative overflow-hidden rounded-2xl border border-emerald-800/80 bg-[#10231c] p-6 shadow-xl ${
              shakeVault ? 'animate-vault-shake border-rose-500/70' : ''
            }`}
          >
            {/* Floating XP / Alert Feedback */}
            <div className="pointer-events-none absolute right-6 top-5 z-20 flex flex-col items-end gap-1">
              {floatingAlerts.map((alert) => (
                <span
                  key={alert.id}
                  className={`animate-float-xp font-mono text-sm font-bold ${
                    alert.positive ? 'text-amber-300' : 'text-rose-300'
                  }`}
                >
                  {alert.text}
                </span>
              ))}
            </div>

            {/* Vault Readout */}
            <div className="grid grid-cols-3 gap-4 border-b border-emerald-800/60 pb-5">
              <div>
                <div className="text-xs font-medium text-slate-400">Vault Target</div>
                <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-amber-400 sm:text-4xl">
                  {round.target}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-400">In Chest</div>
                <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-white sm:text-4xl">
                  {currentSum}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-400">Remaining</div>
                <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-emerald-300 sm:text-4xl">
                  {remainingTarget}
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
                <span>Vault Charge</span>
                <span className="font-mono tabular-nums">
                  Coins Used: <strong className="text-white">{pickedCoins.length}</strong> · Best
                  Par: <strong className="text-amber-300">{initialPar}</strong>
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#091511]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Collected Coins Tray */}
            <div className="mt-6">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  Collected Coins Tray (click any coin to remove)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={pickedCoins.length === 0 || phase !== 'ACTIVE'}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-800 bg-[#0c1b16] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={pickedCoins.length === 0 || phase !== 'ACTIVE'}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-800 bg-[#0c1b16] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-rose-400/50 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="flex min-h-[76px] flex-wrap items-center gap-2.5 rounded-xl border border-emerald-800/60 bg-[#091511] p-3">
                {pickedCoins.length === 0 ? (
                  <span className="text-sm text-slate-400">
                    Tap coins from the Mint Tray to fill this vault...
                  </span>
                ) : (
                  pickedCoins.map((val, idx) => (
                    <CollectedCoinChip
                      key={`${idx}-${val}`}
                      value={val}
                      onRemove={() => handleRemoveAtIndex(idx)}
                    />
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Learning Tip Reactive Box */}
          <div className="rounded-xl border border-amber-500/30 bg-[#122720] p-4">
            <div className="flex items-start gap-3">
              <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-amber-300">
                  {level.learningTipTitle}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-100">{reactiveTip}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Coin Mint Tray OR Round Clear Card (5 cols) */}
        <div className="lg:col-span-5">
          {phase === 'ROUND_CLEAR' && lastRoundSummary ? (
            <div className="flex h-full flex-col justify-between rounded-2xl border border-amber-400/60 bg-[#122820] p-6 shadow-xl">
              <div>
                <div className="flex items-center gap-2 text-amber-300">
                  <LockOpen className="h-5 w-5" />
                  <span className="text-xs font-semibold tracking-wider uppercase">
                    Vault Unlocked!
                  </span>
                </div>
                <h3
                  className="mt-2 text-2xl font-bold text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {round.chestName} Cleared
                </h3>

                <div className="mt-4 flex items-center gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-7 w-7 ${
                        s <= lastRoundSummary.stars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                  <span className="ml-2 text-sm font-medium text-slate-200">
                    {lastRoundSummary.coinsUsed === lastRoundSummary.parCoins
                      ? 'Perfect Par!'
                      : `${lastRoundSummary.coinsUsed} coins used (Best: ${lastRoundSummary.parCoins})`}
                  </span>
                </div>

                <div className="mt-6 space-y-2.5 rounded-xl border border-emerald-800/70 bg-[#0a1813] p-4 text-sm">
                  <div className="flex justify-between text-slate-300">
                    <span>Vault Base XP</span>
                    <span className="font-mono tabular-nums text-white">
                      +{lastRoundSummary.baseXp} XP
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Minimum Coins Bonus</span>
                    <span className="font-mono tabular-nums text-emerald-300">
                      +{lastRoundSummary.parBonus} XP
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Speed Bonus</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      +{lastRoundSummary.speedBonus} XP
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-emerald-800/70 pt-2.5 font-semibold text-amber-300">
                    <span>Total Earned</span>
                    <span className="font-mono tabular-nums">
                      +{lastRoundSummary.totalRoundXp} XP
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => startRound(roundIdx)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-[#0d1e18] px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retry Vault
                </button>

                <button
                  type="button"
                  onClick={handleAdvanceAfterRound}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {roundIdx + 1 < level.rounds.length ? 'Next Vault' : 'Finish Level'}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-800/80 bg-[#10231c] p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">Coin Mint Tray</h3>
                  <p className="text-xs text-slate-400">
                    Click a coin or press keys [1]–[{sortedCoinsDesc.length}]
                  </p>
                </div>
                <span className="font-mono text-xs text-amber-300">
                  {sortedCoinsDesc.length} denominations
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
                {sortedCoinsDesc.map((coinValue, idx) => {
                  const stockLeft = remainingStock[coinValue];
                  const tooLarge = coinValue > remainingTarget;
                  const outOfStock = stockLeft !== undefined && stockLeft <= 0;
                  return (
                    <CoinMintButton
                      key={coinValue}
                      value={coinValue}
                      hotkey={idx + 1}
                      remainingStock={stockLeft}
                      tooLarge={tooLarge}
                      disabled={tooLarge || outOfStock || phase !== 'ACTIVE'}
                      onSelect={handlePickCoin}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
