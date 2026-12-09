import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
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
import { CollectedCoinChip } from './CoinToken';
import { PlatformerCanvas, TouchControlState } from './PlatformerCanvas';

export interface LevelClearResult {
  levelId: GameLevel['id'];
  stars: number;
  xpEarned: number;
  coinsCollected: number;
}

interface PickedWorldCoin {
  id: number;
  value: number;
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
  const [phase, setPhase] = useState<'BRIEFING' | 'ACTIVE' | 'TIME_UP' | 'ROUND_CLEAR' | 'LEVEL_SUMMARY'>('BRIEFING');
  const [roundIdx, setRoundIdx] = useState(0);
  const [stageRunKey, setStageRunKey] = useState(0);
  const [pickedCoins, setPickedCoins] = useState<PickedWorldCoin[]>([]);
  const [timeLeft, setTimeLeft] = useState(level.rounds[0].timeLimitSec);
  const [streak, setStreak] = useState(0);
  const [bonusXpInRound, setBonusXpInRound] = useState(0);
  const [reactiveTip, setReactiveTip] = useState<string>(level.rounds[0].roundTip);

  const touchRef = useRef<TouchControlState>({
    left: false,
    right: false,
    jump: false,
  });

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
    blockBonus: number;
    totalRoundXp: number;
  } | null>(null);

  const round = level.rounds[roundIdx];

  const currentSum = useMemo(
    () => pickedCoins.reduce((acc, c) => acc + c.value, 0),
    [pickedCoins]
  );

  const remainingTarget = round.target - currentSum;

  const remainingStock = useMemo(() => {
    const stockMap: Record<number, number | undefined> = {};
    for (const coin of round.coins) {
      if (round.stock && round.stock[coin] !== undefined) {
        const used = pickedCoins.filter((p) => p.value === coin).length;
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

  // Countdown timer during active play — triggers TIME_UP when it reaches 0
  useEffect(() => {
    if (phase !== 'ACTIVE') return;
    if (timeLeft <= 0) {
      touchRef.current = { left: false, right: false, jump: false };
      soundFX.playOvershoot();
      setPhase('TIME_UP');
      return;
    }
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, timeLeft]);

  // Ensure touch buttons never stay stuck if window loses focus
  useEffect(() => {
    const clearTouch = () => {
      touchRef.current = { left: false, right: false, jump: false };
    };
    window.addEventListener('blur', clearTouch);
    return () => window.removeEventListener('blur', clearTouch);
  }, []);

  const startRound = useCallback(
    (idx: number) => {
      const targetRound = level.rounds[idx];
      setRoundIdx(idx);
      setStageRunKey((k) => k + 1);
      setPickedCoins([]);
      setTimeLeft(targetRound.timeLimitSec);
      setStreak(0);
      setBonusXpInRound(0);
      setReactiveTip(targetRound.roundTip);
      touchRef.current = { left: false, right: false, jump: false };
      setPhase('ACTIVE');
    },
    [level.rounds]
  );

  const handleCollectCoin = useCallback(
    (coinId: number, coinValue: number) => {
      if (phase !== 'ACTIVE') return;

      const isOptimalMove = liveSolution.bestNextCoins.includes(coinValue);
      const nextCoins = [...pickedCoins, { id: coinId, value: coinValue }];
      const nextSum = currentSum + coinValue;
      const nextRemaining = round.target - nextSum;

      setPickedCoins(nextCoins);
      soundFX.playCoin(coinValue, isOptimalMove);

      if (isOptimalMove) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        if (nextRemaining === 0) {
          setReactiveTip('Goal Gate unlocked! Run right into the Vault Flag to clear the stage!');
        } else {
          setReactiveTip(
            round.isTrapChallenge
              ? 'Sharp jump! Keep going to reach the exact target in minimum moves.'
              : 'Awesome greedy pick! Keep jumping for the biggest coin that fits.'
          );
        }
      } else {
        setStreak(0);
        if (nextRemaining === 0) {
          setReactiveTip('Target reached! Run right into the Goal Flag—or press Undo [Z] to try fewer coins!');
        } else if (round.isTrapChallenge && coinValue === round.trapCoin && round.trapHint) {
          setReactiveTip(round.trapHint);
        } else if (liveSolution.bestNextCoins.length > 0) {
          const suggested = liveSolution.bestNextCoins[0];
          setReactiveTip(
            `Tip: Look up on the platforms—a ${suggested}-coin fits cleanly and saves moves!`
          );
        }
      }
    },
    [phase, liveSolution, pickedCoins, currentSum, round, streak]
  );

  const handleOvershoot = useCallback(
    (coinValue: number) => {
      soundFX.playOvershoot();
      if (remainingTarget === 0) {
        setReactiveTip('Your target is already full! Run right to the Goal Flag!');
      } else {
        setReactiveTip(
          `That ${coinValue}-coin is too heavy right now—you only need ${remainingTarget} more!`
        );
      }
    },
    [remainingTarget]
  );

  const handleBonusXp = useCallback((amount: number, label: string) => {
    setBonusXpInRound((prev) => prev + amount);
    setReactiveTip(`${label} Head-bonk ? blocks for extra XP while crossing!`);
  }, []);

  const handleReachGoal = useCallback(() => {
    if (phase !== 'ACTIVE') return;
    const coinsUsed = pickedCoins.length;
    const diffFromPar = Math.max(0, coinsUsed - initialPar);
    const stars = diffFromPar === 0 ? 3 : diffFromPar <= 2 ? 2 : 1;
    const parBonus = diffFromPar === 0 ? 100 : diffFromPar === 1 ? 45 : 0;
    const speedBonus = timeLeft > 0 ? Math.min(80, timeLeft) : 0;
    const totalRoundXp = round.baseXp + parBonus + speedBonus + bonusXpInRound;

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
      blockBonus: bonusXpInRound,
      totalRoundXp,
    });

    touchRef.current = { left: false, right: false, jump: false };
    soundFX.playRoundClear();
    setPhase('ROUND_CLEAR');
  }, [phase, pickedCoins.length, initialPar, timeLeft, round.baseXp, bonusXpInRound, roundIdx]);

  const handleUndo = useCallback(() => {
    if (phase !== 'ACTIVE' || pickedCoins.length === 0) return;
    soundFX.playUndo();
    setPickedCoins((prev) => prev.slice(0, -1));
    setStreak(0);
    if (pickedCoins.length === 1) {
      setReactiveTip(round.roundTip);
    } else {
      setReactiveTip('Last coin returned to the world—go grab a better match!');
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

  // Keyboard shortcut Z / Backspace for Undo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'ACTIVE') return;
      if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleUndo]);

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
                World {level.levelNumber} · {level.difficultyLabel} · {level.rounds.length} Stages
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

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-800/60 bg-[#0b1914] px-4 py-3 text-xs text-slate-300">
              <span>
                Controls: <strong className="text-white">A / D</strong> or{' '}
                <strong className="text-white">Arrow Keys</strong> to run ·{' '}
                <strong className="text-white">Space / W / Up</strong> to jump ·{' '}
                <strong className="text-white">Z</strong> to undo last coin
              </span>
              <span className="text-amber-300">Touch controls also built in!</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="text-sm text-slate-300">
                Collect exact target gold in the fewest coins, then dash to the Goal Flag.
              </div>
              <button
                type="button"
                onClick={() => startRound(0)}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
              >
                Start Running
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
            World {level.levelNumber} Cleared · {level.difficultyLabel}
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
              <div className="text-xs text-slate-400">World XP</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
                +{levelXp}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-400">Coins Grabbed</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                {levelCoinsCount}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-400">Stages</div>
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
              Replay World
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

  // ACTIVE PLATFORMER PLAY & STAGE CLEAR VIEW
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
      {/* Top Level Sub-Header + Live Arcade Meters */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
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
              World {level.levelNumber} · {level.difficultyLabel} · Stage {roundIdx + 1} of{' '}
              {level.rounds.length}
            </div>
            <h2
              className="text-lg font-bold text-white sm:text-xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {round.chestName}
            </h2>
          </div>
        </div>

        {/* Live Target / Collected / Remaining / Timer HUD */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-emerald-800/80 bg-[#10231c] px-4 py-2 font-mono text-sm tabular-nums">
          <div>
            <span className="font-sans text-[11px] text-slate-400">Target </span>
            <strong className="text-base text-amber-400">{round.target}</strong>
          </div>
          <span aria-hidden="true" className="text-emerald-800">
            ·
          </span>
          <div>
            <span className="font-sans text-[11px] text-slate-400">Collected </span>
            <strong className="text-base text-white">{currentSum}</strong>
          </div>
          <span aria-hidden="true" className="text-emerald-800">
            ·
          </span>
          <div>
            <span className="font-sans text-[11px] text-slate-400">Need </span>
            <strong
              className={`text-base ${
                remainingTarget === 0 ? 'text-emerald-300' : 'text-amber-200'
              }`}
            >
              {remainingTarget}
            </strong>
          </div>
          <span aria-hidden="true" className="text-emerald-800">
            ·
          </span>
          <div>
            <span className="font-sans text-[11px] text-slate-400">Coins </span>
            <strong className="text-white">{pickedCoins.length}</strong>
            <span className="text-xs text-slate-400"> (Par {initialPar})</span>
          </div>
          <span aria-hidden="true" className="text-emerald-800">
            ·
          </span>
          <div
            className={`flex items-center gap-1 font-bold ${
              timeLeft <= 10 && timeLeft > 0 ? 'text-rose-300' : 'text-slate-100'
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span>{timeLeft}s</span>
          </div>
        </div>
      </div>

      {/* Live Timer Progress Bar */}
      <div className="mb-3">
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#06110d]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              timeLeft <= 8
                ? 'bg-rose-500'
                : timeLeft <= 15
                ? 'bg-amber-400'
                : 'bg-emerald-400'
            }`}
            style={{
              width: `${Math.max(
                0,
                Math.min(100, Math.round((timeLeft / round.timeLimitSec) * 100))
              )}%`,
            }}
          />
        </div>
      </div>

      {/* Main Platformer Stage Canvas */}
      <div className="relative">
        <PlatformerCanvas
          key={`${round.id}-${stageRunKey}`}
          biome={level.biome}
          round={round}
          pickedCoins={pickedCoins}
          remainingTarget={remainingTarget}
          active={phase === 'ACTIVE'}
          touchRef={touchRef}
          onCollectCoin={handleCollectCoin}
          onOvershoot={handleOvershoot}
          onBonusXp={handleBonusXp}
          onReachGoal={handleReachGoal}
        />

        {/* Time's Up Overlay */}
        {phase === 'TIME_UP' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-[#06110d]/85 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-rose-500/60 bg-[#141d1b] p-6 text-center shadow-2xl">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-rose-400/60 bg-rose-500/15">
                <Clock className="h-6 w-6 text-rose-300" />
              </div>
              <h3
                className="mt-3 text-2xl font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Time&apos;s Up!
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                The {round.timeLimitSec}s timer ran out before reaching the Goal Flag. Try grabbing
                the biggest fitting coins faster!
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onExitToMap}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-[#0d1e18] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Back to Map
                </button>
                <button
                  type="button"
                  onClick={() => startRound(roundIdx)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry Stage ({round.timeLimitSec}s)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage Clear Overlay Card */}
        {phase === 'ROUND_CLEAR' && lastRoundSummary && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-[#06110d]/85 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-amber-400/70 bg-[#10241d] p-6 shadow-2xl">
              <div className="flex items-center gap-2 text-amber-300">
                <LockOpen className="h-5 w-5" />
                <span className="text-xs font-semibold tracking-wider uppercase">
                  Goal Flag Reached!
                </span>
              </div>
              <h3
                className="mt-1.5 text-2xl font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {round.chestName} Cleared
              </h3>

              <div className="mt-3 flex items-center gap-1.5">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-6 w-6 ${
                      s <= lastRoundSummary.stars
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-600'
                    }`}
                  />
                ))}
                <span className="ml-2 text-xs font-medium text-slate-200">
                  {lastRoundSummary.coinsUsed === lastRoundSummary.parCoins
                    ? 'Perfect Greedy Par!'
                    : `${lastRoundSummary.coinsUsed} coins used (Best: ${lastRoundSummary.parCoins})`}
                </span>
              </div>

              <div className="mt-4 space-y-2 rounded-xl border border-emerald-800/70 bg-[#0a1813] p-3.5 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Stage Base XP</span>
                  <span className="font-mono tabular-nums text-white">
                    +{lastRoundSummary.baseXp} XP
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Fewest Coins Bonus</span>
                  <span className="font-mono tabular-nums text-emerald-300">
                    +{lastRoundSummary.parBonus} XP
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Speed + ? Block Bonus</span>
                  <span className="font-mono tabular-nums text-amber-300">
                    +{lastRoundSummary.speedBonus + lastRoundSummary.blockBonus} XP
                  </span>
                </div>
                <div className="flex justify-between border-t border-emerald-800/70 pt-2 text-sm font-semibold text-amber-300">
                  <span>Total Earned</span>
                  <span className="font-mono tabular-nums">
                    +{lastRoundSummary.totalRoundXp} XP
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => startRound(roundIdx)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-[#0d1e18] px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry Stage
                </button>
                <button
                  type="button"
                  onClick={handleAdvanceAfterRound}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {roundIdx + 1 < level.rounds.length ? 'Next Stage' : 'Finish World'}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Below Canvas: Controls + Coin Bag + Reactive Learning Tip */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* On-Screen Arcade Controls + Actions (5 cols) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-800/70 bg-[#10231c] p-3.5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Walk Left"
              onPointerDown={() => {
                touchRef.current.left = true;
              }}
              onPointerUp={() => {
                touchRef.current.left = false;
              }}
              onPointerLeave={() => {
                touchRef.current.left = false;
              }}
              onPointerCancel={() => {
                touchRef.current.left = false;
              }}
              className="flex h-11 w-12 items-center justify-center rounded-lg border border-emerald-700 bg-[#0b1914] text-slate-100 active:bg-amber-500 active:text-slate-950 cursor-pointer select-none touch-none"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Walk Right"
              onPointerDown={() => {
                touchRef.current.right = true;
              }}
              onPointerUp={() => {
                touchRef.current.right = false;
              }}
              onPointerLeave={() => {
                touchRef.current.right = false;
              }}
              onPointerCancel={() => {
                touchRef.current.right = false;
              }}
              className="flex h-11 w-12 items-center justify-center rounded-lg border border-emerald-700 bg-[#0b1914] text-slate-100 active:bg-amber-500 active:text-slate-950 cursor-pointer select-none touch-none"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Jump"
              onPointerDown={() => {
                touchRef.current.jump = true;
              }}
              onPointerUp={() => {
                touchRef.current.jump = false;
              }}
              onPointerLeave={() => {
                touchRef.current.jump = false;
              }}
              onPointerCancel={() => {
                touchRef.current.jump = false;
              }}
              className="flex h-11 items-center gap-1.5 rounded-lg bg-amber-500 px-4 font-semibold text-slate-950 active:bg-amber-400 cursor-pointer select-none touch-none"
            >
              <ArrowUp className="h-4 w-4" />
              <span className="text-xs">Jump</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                handleUndo();
              }}
              disabled={pickedCoins.length === 0 || phase !== 'ACTIVE'}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-700 bg-[#0b1914] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo [Z]
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                startRound(roundIdx);
              }}
              disabled={phase !== 'ACTIVE'}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-700 bg-[#0b1914] px-3 py-2 text-xs font-medium text-slate-200 hover:border-rose-400/50 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Learning Tip + Coin Bag (7 cols) */}
        <div className="space-y-3 lg:col-span-7">
          <div className="rounded-xl border border-amber-500/30 bg-[#122720] px-4 py-3">
            <div className="flex items-start gap-2.5">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="min-w-0">
                <span className="text-xs font-semibold text-amber-300">
                  {level.learningTipTitle}:{' '}
                </span>
                <span className="text-xs leading-relaxed text-slate-100">{reactiveTip}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-800/70 bg-[#10231c] px-4 py-2.5 min-h-[58px]">
            <span className="mr-1 text-xs font-semibold text-slate-400">Coin Bag:</span>
            {pickedCoins.length === 0 ? (
              <span className="text-xs text-slate-400">
                Run & jump into coins using Arrow Keys / WASD + Space!
              </span>
            ) : (
              pickedCoins.map((item, idx) => (
                <CollectedCoinChip
                  key={`${item.id}-${idx}`}
                  value={item.value}
                  onRemove={() => handleRemoveAtIndex(idx)}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
