import easyHarborImg from '../assets/images/level_easy_harbor_1796802696472.jpg';
import mediumCitadelImg from '../assets/images/level_medium_citadel_1796802697557.jpg';
import hardDragonImg from '../assets/images/level_hard_dragon_1796802699109.jpg';

export type DifficultyId = 'easy' | 'medium' | 'hard';

export interface VaultRound {
  id: string;
  chestName: string;
  target: number;
  coins: number[];
  stock?: Record<number, number>;
  timeLimitSec: number;
  baseXp: number;
  roundTip: string;
  isTrapChallenge?: boolean;
  trapCoin?: number;
  trapHint?: string;
}

export interface GameLevel {
  id: DifficultyId;
  levelNumber: number;
  difficultyLabel: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  learningTipTitle: string;
  learningTipBody: string;
  takeawayTip: string;
  rounds: VaultRound[];
}

export const GAME_LEVELS: GameLevel[] = [
  {
    id: 'easy',
    levelNumber: 1,
    difficultyLabel: 'Easy',
    title: 'Copper Harbor',
    subtitle: 'Merchant Dock Vaults',
    imageUrl: easyHarborImg,
    learningTipTitle: 'Harbor Tip · Grab the Biggest Fit',
    learningTipBody:
      'Always pick the largest coin that still fits inside your remaining target. Big jumps unlock vaults in the fewest moves!',
    takeawayTip:
      'Taking the largest fitting coin first shrinks the remaining amount as fast as possible.',
    rounds: [
      {
        id: 'easy-1',
        chestName: 'Dockside Crate',
        target: 36,
        coins: [1, 5, 10, 25],
        timeLimitSec: 45,
        baseXp: 120,
        roundTip: 'Target is 36. Does 25 fit? Grab it first, then pick the next biggest fit!',
      },
      {
        id: 'easy-2',
        chestName: 'Sailor Lockbox',
        target: 41,
        coins: [1, 5, 10, 25],
        timeLimitSec: 45,
        baseXp: 140,
        roundTip: 'Reach 41 using only 4 coins—start from the biggest coin and work down.',
      },
      {
        id: 'easy-3',
        chestName: 'Harbor Master Chest',
        target: 66,
        coins: [1, 5, 10, 25],
        timeLimitSec: 45,
        baseXp: 160,
        roundTip: 'You can grab the same big coin more than once before stepping down!',
      },
    ],
  },
  {
    id: 'medium',
    levelNumber: 2,
    difficultyLabel: 'Medium',
    title: 'Silver Citadel',
    subtitle: 'Royal Counting Hall',
    imageUrl: mediumCitadelImg,
    learningTipTitle: 'Citadel Tip · Pivot When Big Coins Run Out',
    learningTipBody:
      'Some chests only hold a few high-value coins. Drain the biggest available coin first, then immediately pivot to the next largest!',
    takeawayTip:
      'When your top coin stack runs empty, immediately fall back to the next largest coin.',
    rounds: [
      {
        id: 'medium-1',
        chestName: 'Marble Scale Vault',
        target: 78,
        coins: [1, 2, 5, 10, 20, 50],
        timeLimitSec: 40,
        baseXp: 180,
        roundTip: 'New 50, 20, and 2 coins join the tray! Unlock 78 in just 5 coins.',
      },
      {
        id: 'medium-2',
        chestName: 'Iron-Bound Treasury',
        target: 94,
        coins: [1, 2, 5, 10, 20, 50],
        stock: { 50: 1, 20: 1 },
        timeLimitSec: 40,
        baseXp: 210,
        roundTip: 'Only one 50 and one 20 left here—pivot smoothly to 10s after using them!',
      },
      {
        id: 'medium-3',
        chestName: 'Knight’s Strongbox',
        target: 113,
        coins: [1, 2, 5, 10, 20, 50],
        stock: { 50: 1, 20: 2, 10: 1 },
        timeLimitSec: 45,
        baseXp: 230,
        roundTip: 'Keep an eye on the remaining coin counts on 50, 20, and 10!',
      },
      {
        id: 'medium-4',
        chestName: 'Citadel Grand Seal',
        target: 139,
        coins: [1, 2, 5, 10, 20, 50],
        stock: { 50: 2, 20: 1 },
        timeLimitSec: 45,
        baseXp: 260,
        roundTip: 'Stack both 50s right away, then sweep cleanly down the smaller coins.',
      },
    ],
  },
  {
    id: 'hard',
    levelNumber: 3,
    difficultyLabel: 'Hard',
    title: "Golden Dragon's Vault",
    subtitle: 'Obsidian Treasury',
    imageUrl: hardDragonImg,
    learningTipTitle: 'Dragon Tip · Spot When Big Coins Are a Trap',
    learningTipBody:
      'Grabbing the biggest coin is super fast on normal vaults—but watch out for cursed uneven coin sets where the biggest coin forces lots of tiny 1-coins!',
    takeawayTip:
      'Always check if a strange coin set creates a trap where two medium coins beat one huge coin.',
    rounds: [
      {
        id: 'hard-1',
        chestName: 'Obsidian Gate',
        target: 166,
        coins: [1, 5, 10, 25, 50, 100],
        stock: { 100: 1, 50: 1 },
        timeLimitSec: 35,
        baseXp: 280,
        roundTip: 'Standard vault speed round! Grab 100 and 50 first to crush 166 in 5 coins.',
      },
      {
        id: 'hard-2',
        chestName: "Dragon's Riddle Chest",
        target: 30,
        coins: [1, 15, 20],
        timeLimitSec: 35,
        baseXp: 340,
        isTrapChallenge: true,
        trapCoin: 20,
        trapHint: 'Careful! Picking 20 leaves 10 ones (11 coins). Two 15s unlock 30 in just 2 moves!',
        roundTip: 'Trap alert! Look at the coin set [1, 15, 20]. Can you unlock 30 in only 2 coins?',
      },
      {
        id: 'hard-3',
        chestName: 'Ember Pillar Vault',
        target: 244,
        coins: [1, 3, 10, 25, 50, 100],
        stock: { 100: 2, 50: 1, 25: 1 },
        timeLimitSec: 40,
        baseXp: 360,
        roundTip: 'Notice the 3-coin instead of 5! Spend both 100s and plan the ending carefully.',
      },
      {
        id: 'hard-4',
        chestName: 'Crown of the Dragon',
        target: 48,
        coins: [1, 16, 24, 30],
        timeLimitSec: 40,
        baseXp: 420,
        isTrapChallenge: true,
        trapCoin: 30,
        trapHint: 'Watch out! 30 forces 4 total coins—try pairing two 24-coins instead!',
        roundTip: 'Final Boss Vault! Don’t rush for 30—spot the cleanest 2-coin match for 48.',
      },
    ],
  },
];
