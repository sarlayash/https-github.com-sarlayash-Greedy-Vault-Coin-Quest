import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  ChevronRight,
  Coins,
  Lock,
  LogOut,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Lightbulb,
} from 'lucide-react';
import { DifficultyId, GAME_LEVELS, GameLevel } from './data/levels';
import { GameArena, LevelClearResult } from './components/GameArena';
import { CertificateView } from './components/CertificateView';
import { soundFX } from './utils/sound';
import vaultHeroImg from './assets/images/vault_hero_banner_1796802696117.jpg';

type ScreenView = 'WELCOME' | 'MAP' | 'PLAYING' | 'CERTIFICATE';

interface LevelProgress {
  completed: boolean;
  stars: number;
  bestXp: number;
  coinsCollected: number;
}

interface SavedJourney {
  playerName: string;
  progress: Record<DifficultyId, LevelProgress>;
}

const STORAGE_KEY = 'greedy_vault_coin_quest_v1';

const DEFAULT_PROGRESS: Record<DifficultyId, LevelProgress> = {
  easy: { completed: false, stars: 0, bestXp: 0, coinsCollected: 0 },
  medium: { completed: false, stars: 0, bestXp: 0, coinsCollected: 0 },
  hard: { completed: false, stars: 0, bestXp: 0, coinsCollected: 0 },
};

export default function App() {
  const [screen, setScreen] = useState<ScreenView>('WELCOME');
  const [playerName, setPlayerName] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState('');
  const [muted, setMuted] = useState(false);
  const [activeLevel, setActiveLevel] = useState<GameLevel | null>(null);
  const [progress, setProgress] = useState<Record<DifficultyId, LevelProgress>>(DEFAULT_PROGRESS);
  const [savedFound, setSavedFound] = useState<SavedJourney | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);

  // Load saved progress from localStorage if available
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedJourney;
        if (parsed && parsed.playerName && parsed.progress) {
          setSavedFound(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistJourney = (
    name: string,
    nextProgress: Record<DifficultyId, LevelProgress>
  ) => {
    const payload: SavedJourney = { playerName: name, progress: nextProgress };
    setSavedFound(payload);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    soundFX.muted = next;
  };

  const totalXp = useMemo(
    () =>
      Object.values(progress).reduce((sum, lvl) => sum + lvl.bestXp, 0),
    [progress]
  );

  const totalCoins = useMemo(
    () =>
      Object.values(progress).reduce((sum, lvl) => sum + lvl.coinsCollected, 0),
    [progress]
  );

  const totalStars = useMemo(
    () =>
      Object.values(progress).reduce((sum, lvl) => sum + lvl.stars, 0),
    [progress]
  );

  const allLevelsCleared =
    progress.easy.completed &&
    progress.medium.completed &&
    progress.hard.completed;

  const isLevelUnlocked = (levelId: DifficultyId): boolean => {
    if (levelId === 'easy') return true;
    if (levelId === 'medium') return progress.easy.completed;
    return progress.medium.completed;
  };

  const handleStartNewJourney = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError('Enter your player name to unlock the vault gates.');
      return;
    }
    setNameError('');
    setPlayerName(trimmed);
    setProgress(DEFAULT_PROGRESS);
    persistJourney(trimmed, DEFAULT_PROGRESS);
    setScreen('MAP');
  };

  const handleResumeSaved = () => {
    if (!savedFound) return;
    setPlayerName(savedFound.playerName);
    setProgress(savedFound.progress);
    setScreen('MAP');
  };

  const handleLaunchLevel = (lvl: GameLevel) => {
    if (!isLevelUnlocked(lvl.id)) return;
    setActiveLevel(lvl);
    setScreen('PLAYING');
  };

  const handleLevelComplete = (result: LevelClearResult) => {
    const prev = progress[result.levelId];
    const updated: Record<DifficultyId, LevelProgress> = {
      ...progress,
      [result.levelId]: {
        completed: true,
        stars: Math.max(prev.stars, result.stars),
        bestXp: Math.max(prev.bestXp, result.xpEarned),
        coinsCollected:
          result.xpEarned >= prev.bestXp
            ? result.coinsCollected
            : prev.coinsCollected,
      },
    };
    setProgress(updated);
    persistJourney(playerName, updated);

    const finishedAll =
      updated.easy.completed &&
      updated.medium.completed &&
      updated.hard.completed;

    if (result.levelId === 'hard' && finishedAll) {
      setActiveLevel(null);
      setScreen('CERTIFICATE');
    } else {
      setActiveLevel(null);
      setScreen('MAP');
    }
  };

  // Log Off: keeps saved profile & progress in localStorage so player can resume or switch players
  const handleLogOff = () => {
    setActiveLevel(null);
    setNameInput('');
    setNameError('');
    setShowResetModal(false);
    setScreen('WELCOME');
  };

  // Reset Profile: wipes XP, stars, coins, and unlocked levels for the current profile
  const handleConfirmResetProfile = () => {
    setProgress(DEFAULT_PROGRESS);
    setActiveLevel(null);
    setShowResetModal(false);
    if (playerName.trim()) {
      persistJourney(playerName, DEFAULT_PROGRESS);
      setScreen('MAP');
    } else {
      setSavedFound(null);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore
      }
      setScreen('WELCOME');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#091511] text-slate-100">
      {/* Persistent Top Bar when inside journey */}
      {screen !== 'WELCOME' && (
        <header className="border-b border-emerald-900/70 bg-[#0b1a15]/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={() => {
                setActiveLevel(null);
                setScreen('MAP');
              }}
              className="text-left text-lg font-bold tracking-wide text-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Greedy Vault
            </button>

            <div className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
              <span className="whitespace-nowrap shrink-0 font-medium text-white">
                {playerName}
              </span>
              <span aria-hidden="true" className="text-emerald-700">
                ·
              </span>
              <span className="font-mono tabular-nums whitespace-nowrap shrink-0 text-amber-300">
                {totalXp.toLocaleString()} XP
              </span>
              <span aria-hidden="true" className="text-emerald-700">
                ·
              </span>
              <span className="font-mono tabular-nums whitespace-nowrap shrink-0 text-slate-200">
                {totalStars} / 9 Stars
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-800/80 bg-[#10241d] text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white cursor-pointer"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              {allLevelsCleared && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveLevel(null);
                    setScreen('CERTIFICATE');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Award className="h-4 w-4" />
                  <span className="hidden sm:inline">Certificate</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowResetModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-800/80 bg-[#10241d] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-rose-400/60 hover:text-rose-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset Profile</span>
              </button>

              <button
                type="button"
                onClick={handleLogOff}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-800/80 bg-[#10241d] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Off</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {screen === 'WELCOME' && (
          <div className="relative flex min-h-[calc(100vh-52px)] flex-col justify-center">
            {/* Hero Background Image with Scrim */}
            <div className="absolute inset-0 overflow-hidden">
              <img
                src={vaultHeroImg}
                alt="Royal emerald treasure vault"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-35"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#091511]/85 via-[#091511]/75 to-[#091511]" />
            </div>

            <div className="relative z-10 mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                {/* Left Entry Form */}
                <div className="lg:col-span-7">
                  <div className="text-xs font-semibold tracking-widest text-amber-400 uppercase">
                    3-Level Coin Strategy Adventure
                  </div>
                  <h1
                    className="mt-3 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl text-balance"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Greedy Vault: Coin Quest
                  </h1>
                  <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
                    Run, walk, and jump across sunny plains, shimmering ponds, grand cities,
                    rushing rivers, and dragon mountains! Grab the smartest coins to hit each
                    stage target in the fewest moves, earn XP, and claim your certificate.
                  </p>

                  <form onSubmit={handleStartNewJourney} className="mt-8 max-w-md space-y-3">
                    <label
                      htmlFor="player-name"
                      className="block text-sm font-medium text-slate-200"
                    >
                      Enter Your Adventurer Name
                    </label>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        id="player-name"
                        type="text"
                        maxLength={32}
                        value={nameInput}
                        onChange={(e) => {
                          setNameInput(e.target.value);
                          if (nameError) setNameError('');
                        }}
                        placeholder="e.g., Aarav Sharma"
                        className="w-full rounded-lg border border-emerald-700/80 bg-[#0d1f18]/95 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Begin Journey
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                    {nameError && (
                      <p className="text-xs font-medium text-rose-300">{nameError}</p>
                    )}
                  </form>

                  {savedFound && (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={handleResumeSaved}
                        className="inline-flex items-center gap-2 text-sm font-medium text-amber-300 underline decoration-amber-400/40 underline-offset-4 transition-colors hover:text-amber-200 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Continue saved journey as {savedFound.playerName}
                      </button>
                    </div>
                  )}
                </div>

                {/* Right Realm Preview Card */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl border border-emerald-800/70 bg-[#0f221b]/90 p-6 shadow-2xl backdrop-blur-sm">
                    <h2
                      className="text-lg font-bold text-amber-300"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Your 3-Stage Quest
                    </h2>
                    <div className="mt-4 divide-y divide-emerald-800/60">
                      {GAME_LEVELS.map((lvl) => (
                        <div key={lvl.id} className="flex items-start gap-3.5 py-3.5 first:pt-1 last:pb-1">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 font-mono text-sm font-bold text-amber-300">
                            {lvl.levelNumber}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-amber-300/90">
                              {lvl.difficultyLabel} · {lvl.rounds.length} Vaults
                            </div>
                            <div className="text-sm font-semibold text-white">{lvl.title}</div>
                            <p className="mt-0.5 text-xs text-slate-300">{lvl.subtitle}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 flex items-center gap-3 rounded-xl border border-amber-500/30 bg-[#142c23] p-3.5">
                      <Award className="h-5 w-5 shrink-0 text-amber-400" />
                      <div className="text-xs leading-relaxed text-slate-200">
                        Finish all 3 levels to unlock your downloadable{' '}
                        <strong className="text-amber-300">PNG Certificate</strong> powered by
                        Kapil.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {screen === 'MAP' && (
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
            {/* Journey Header */}
            <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
              <div>
                <div className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
                  Explorer · {playerName}
                </div>
                <h1
                  className="mt-1 text-3xl font-bold text-white sm:text-4xl"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Choose Your Vault
                </h1>
                <p className="mt-1.5 text-sm text-slate-300">
                  Clear each realm to unlock the next challenge, collect coins, and stack XP.
                </p>
              </div>

              <div className="flex items-center gap-6 rounded-xl border border-emerald-800/70 bg-[#10231c] px-5 py-3">
                <div>
                  <div className="text-xs text-slate-400">Total XP</div>
                  <div className="font-mono text-lg font-bold tabular-nums text-amber-300">
                    {totalXp.toLocaleString()}
                  </div>
                </div>
                <div className="h-8 w-px bg-emerald-800/70" />
                <div>
                  <div className="text-xs text-slate-400">Coins</div>
                  <div className="flex items-center gap-1.5 font-mono text-lg font-bold tabular-nums text-white">
                    <Coins className="h-4 w-4 text-amber-400" />
                    {totalCoins}
                  </div>
                </div>
                <div className="h-8 w-px bg-emerald-800/70" />
                <div>
                  <div className="text-xs text-slate-400">Stars</div>
                  <div className="font-mono text-lg font-bold tabular-nums text-emerald-300">
                    {totalStars} / 9
                  </div>
                </div>
              </div>
            </div>

            {/* Certificate Unlocked Banner */}
            {allLevelsCleared && (
              <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/60 bg-gradient-to-r from-[#17362b] to-[#11261e] p-5 shadow-lg">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-amber-400 bg-amber-500/15">
                    <Award className="h-6 w-6 text-amber-400" />
                  </div>
                  <div>
                    <h2
                      className="text-lg font-bold text-amber-300"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      All 3 Vaults Conquered!
                    </h2>
                    <p className="text-sm text-slate-200">
                      Your official certificate powered by Kapil is ready to view and download as
                      PNG.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setScreen('CERTIFICATE')}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Award className="h-4 w-4" />
                  Download Certificate
                </button>
              </div>
            )}

            {/* 3-Level Grid */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {GAME_LEVELS.map((lvl) => {
                const unlocked = isLevelUnlocked(lvl.id);
                const lvlProg = progress[lvl.id];

                return (
                  <div
                    key={lvl.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border transition-all ${
                      unlocked
                        ? 'border-emerald-700/70 bg-[#10231c] shadow-xl'
                        : 'border-emerald-900/60 bg-[#0c1b16]/80 opacity-75'
                    }`}
                  >
                    <div className="relative h-48 overflow-hidden">
                      <img
                        src={lvl.imageUrl}
                        alt={lvl.title}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover transition-transform duration-300 ${
                          unlocked ? 'hover:scale-105' : 'grayscale-[55%]'
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#10231c] via-[#10231c]/30 to-transparent" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                        <div>
                          <div className="text-xs font-medium text-amber-300">
                            Level {lvl.levelNumber} · {lvl.difficultyLabel} · {lvl.rounds.length}{' '}
                            Vaults
                          </div>
                          <h2
                            className="text-xl font-bold text-white"
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {lvl.title}
                          </h2>
                        </div>
                        {!unlocked && <Lock className="h-5 w-5 text-slate-300" />}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-800/60 bg-[#0b1914] p-3.5">
                          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                          <p className="text-xs leading-relaxed text-slate-300">
                            {lvl.learningTipBody}
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 pt-4 border-t border-emerald-800/60">
                        <div className="mb-4 flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-4 w-4 ${
                                  s <= lvlProg.stars
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-600'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums text-amber-300">
                            {lvlProg.completed ? `Best: ${lvlProg.bestXp} XP` : 'Not cleared'}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => handleLaunchLevel(lvl)}
                          className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                            unlocked
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 active:scale-95 cursor-pointer'
                              : 'bg-emerald-950 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {unlocked ? (
                            <>
                              <Play className="h-4 w-4" />
                              {lvlProg.completed ? 'Replay Level' : 'Play Level'}
                            </>
                          ) : (
                            <>
                              <Lock className="h-4 w-4" />
                              Clear Level {lvl.levelNumber - 1} First
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {screen === 'PLAYING' && activeLevel && (
          <GameArena
            key={activeLevel.id}
            level={activeLevel}
            onExitToMap={() => {
              setActiveLevel(null);
              setScreen('MAP');
            }}
            onLevelComplete={handleLevelComplete}
          />
        )}

        {screen === 'CERTIFICATE' && (
          <CertificateView
            playerName={playerName}
            totalXp={totalXp}
            totalCoinsCollected={totalCoins}
            totalStars={totalStars}
            maxStars={9}
            onBackToMap={() => setScreen('MAP')}
            onResetJourney={() => setShowResetModal(true)}
          />
        )}
      </main>

      {/* In-app Reset Profile Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-emerald-700/80 bg-[#10231c] p-6 shadow-2xl">
            <h2
              className="text-xl font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Reset Profile?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              This will clear all earned XP, coins, stars, and unlocked worlds for{' '}
              <strong className="text-amber-300">{playerName}</strong> and restart from World 1.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="rounded-lg border border-emerald-700 bg-[#0b1914] px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmResetProfile}
                className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer whitespace-nowrap shrink-0"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-emerald-900/50 bg-[#07110d] px-4 py-3 text-center text-xs text-slate-400">
        Greedy Vault: Coin Quest · Powered by Kapil
      </footer>
    </div>
  );
}
