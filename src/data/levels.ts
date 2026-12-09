import easyHarborImg from '../assets/images/level_easy_harbor_1796802696472.jpg';
import mediumCitadelImg from '../assets/images/level_medium_citadel_1796802697557.jpg';
import hardDragonImg from '../assets/images/level_hard_dragon_1796802699109.jpg';

export type DifficultyId = 'easy' | 'medium' | 'hard';
export type BiomeType = 'plains' | 'city' | 'mountains';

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
  biome: BiomeType;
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
    biome: 'plains',
    levelNumber: 1,
    difficultyLabel: 'Easy',
    title: 'Sunny Plains & Ponds',
    subtitle: 'Green Meadows, Village Roads & Pond Bridges',
    imageUrl: easyHarborImg,
    learningTipTitle: 'Plains Tip · Jump for the Biggest Fitting Coin',
    learningTipBody:
      'Big coins sit up on brick ledges while tiny 1-coins line the road. Always jump for the largest coin that fits your remaining target—then race to the Goal Flag!',
    takeawayTip:
      'Jumping for the largest fitting coin first gets you to the Goal Flag in the fewest coins.',
    rounds: [
      {
        id: 'easy-1',
        chestName: 'Meadow Pond Crossing',
        target: 36,
        coins: [1, 5, 10, 25],
        timeLimitSec: 60,
        baseXp: 120,
        roundTip: 'Jump up to the brick ledges for the 25-coin first, then grab 10 and 1 on your way to the flag!',
      },
      {
        id: 'easy-2',
        chestName: 'Village Cobble Road',
        target: 41,
        coins: [1, 5, 10, 25],
        timeLimitSec: 60,
        baseXp: 140,
        roundTip: 'Cross the pond bridge and hit 41 in just 4 coins—skip the tiny ground coins when bigger ones fit!',
      },
      {
        id: 'easy-3',
        chestName: 'Twin Ponds Overlook',
        target: 66,
        coins: [1, 5, 10, 25],
        timeLimitSec: 60,
        baseXp: 160,
        roundTip: 'Grab two 25-coins from the high ledges across the ponds before dropping down for 10, 5, and 1!',
      },
    ],
  },
  {
    id: 'medium',
    biome: 'city',
    levelNumber: 2,
    difficultyLabel: 'Medium',
    title: 'Grand City & Silver River',
    subtitle: 'City Roads, Skyscrapers & River Bridges · 45s Timer',
    imageUrl: mediumCitadelImg,
    learningTipTitle: 'City Tip · Pivot Fast When Rooftop Coins Run Out',
    learningTipBody:
      'Timer drops to 45s! High-value 50 and 20 coins only appear in limited spots on city rooftops. Grab them fast, then pivot to the next largest coins!',
    takeawayTip:
      'When high-value coins run out on the skyline, immediately step down to the next largest denomination.',
    rounds: [
      {
        id: 'medium-1',
        chestName: 'Metro Boulevard',
        target: 78,
        coins: [1, 2, 5, 10, 20, 50],
        timeLimitSec: 45,
        baseXp: 180,
        roundTip: '45s on the clock! Climb the city platforms for 50 and 20 coins to clear 78 in 5 pickups!',
      },
      {
        id: 'medium-2',
        chestName: 'Silver River Bridge',
        target: 94,
        coins: [1, 2, 5, 10, 20, 50],
        stock: { 50: 1, 20: 1 },
        timeLimitSec: 45,
        baseXp: 210,
        roundTip: 'Only one 50 and one 20 float above the river—grab both, then pivot to 10s and 2s!',
      },
      {
        id: 'medium-3',
        chestName: 'Skyline Rooftops',
        target: 113,
        coins: [1, 2, 5, 10, 20, 50],
        stock: { 50: 1, 20: 2, 10: 1 },
        timeLimitSec: 45,
        baseXp: 230,
        roundTip: 'Leap across the city rooftops to drain 50, both 20s, and 10 before finishing on the avenue.',
      },
      {
        id: 'medium-4',
        chestName: 'Citadel City Gate',
        target: 139,
        coins: [1, 2, 5, 10, 20, 50],
        stock: { 50: 2, 20: 1 },
        timeLimitSec: 45,
        baseXp: 260,
        roundTip: 'Grab both 50-coins and the 20-coin high above the boulevard, then sweep the smaller coins!',
      },
    ],
  },
  {
    id: 'hard',
    biome: 'mountains',
    levelNumber: 3,
    difficultyLabel: 'Hard',
    title: 'Dragon Mountains & Peaks',
    subtitle: 'Alpine Cliffs, Mountain Roads & Canyon Rivers · 32s Timer',
    imageUrl: hardDragonImg,
    learningTipTitle: 'Mountain Tip · Spot Greedy Traps Under 32s Pressure',
    learningTipBody:
      'Timer drops to 32s! Rush the biggest coins on normal cliffs, but watch out on Dragon Riddle stages—sometimes the biggest coin traps you into grabbing tons of 1-coins!',
    takeawayTip:
      'Greedy speed dominates normal roads, but smart runners spot when twin medium coins beat one trap coin.',
    rounds: [
      {
        id: 'hard-1',
        chestName: 'Obsidian Mountain Pass',
        target: 166,
        coins: [1, 5, 10, 25, 50, 100],
        stock: { 100: 1, 50: 1 },
        timeLimitSec: 32,
        baseXp: 280,
        roundTip: '32s sprint! Scale the mountain cliffs for 100 and 50 first to crush 166 in 5 moves!',
      },
      {
        id: 'hard-2',
        chestName: 'Twin Peaks Riddle',
        target: 30,
        coins: [1, 15, 20],
        timeLimitSec: 32,
        baseXp: 340,
        isTrapChallenge: true,
        trapCoin: 20,
        trapHint: 'Trap triggered! 20 leaves ten 1-coins (11 moves). Press Undo [Z] and jump for two 15-coins!',
        roundTip: 'Dragon Trap! The 20-coin sits right on the low bridge, while two 15-coins float on the twin peaks!',
      },
      {
        id: 'hard-3',
        chestName: 'Canyon River Gorge',
        target: 244,
        coins: [1, 3, 10, 25, 50, 100],
        stock: { 100: 2, 50: 1, 25: 1 },
        timeLimitSec: 32,
        baseXp: 360,
        roundTip: 'Watch out for 3-coins instead of 5s! Grab both 100s across the gorge cliffs first.',
      },
      {
        id: 'hard-4',
        chestName: 'Dragon Summit Citadel',
        target: 48,
        coins: [1, 16, 24, 30],
        timeLimitSec: 32,
        baseXp: 420,
        isTrapChallenge: true,
        trapCoin: 30,
        trapHint: 'Watch out! 30 forces 4 total coins—hit Undo [Z] and pair the two 24-coins on the summit!',
        roundTip: 'Final Boss Peak! Skip the tempting 30-coin on the road and leap for the two 24-coins!',
      },
    ],
  },
];
