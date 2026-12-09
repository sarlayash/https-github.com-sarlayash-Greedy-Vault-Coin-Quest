import React, { useEffect, useMemo, useRef } from 'react';
import { BiomeType, VaultRound } from '../data/levels';
import { soundFX } from '../utils/sound';

export interface WorldCoin {
  id: number;
  x: number;
  y: number;
  value: number;
  bobOffset: number;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'brick' | 'stone' | 'bridge';
}

interface MysteryBlock {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hit: boolean;
  bumpOffset: number;
}

interface WaterSpan {
  x: number;
  w: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  text: string;
  color: string;
}

export interface TouchControlState {
  left: boolean;
  right: boolean;
  jump: boolean;
}

interface PlatformerCanvasProps {
  biome: BiomeType;
  round: VaultRound;
  pickedCoins: { id: number; value: number }[];
  remainingTarget: number;
  active: boolean;
  touchRef: React.MutableRefObject<TouchControlState>;
  onCollectCoin: (coinId: number, value: number) => void;
  onOvershoot: (value: number) => void;
  onBonusXp: (amount: number, label: string) => void;
  onReachGoal: () => void;
}

const VIEW_W = 960;
const VIEW_H = 440;
const WORLD_W = 2240;
const GROUND_Y = 366;
const GRAVITY = 1580;
const JUMP_VY = -615;
const MOVE_ACCEL = 2200;
const MAX_SPEED = 310;
const GOAL_X = 2070;

function getCoinColorPalette(value: number): {
  rim: string;
  face: string;
  text: string;
} {
  if (value >= 100) return { rim: '#fef3c7', face: '#334155', text: '#fde68a' };
  if (value >= 50) return { rim: '#6ee7b7', face: '#064e3b', text: '#fde68a' };
  if (value >= 20) return { rim: '#fde68a', face: '#b45309', text: '#fffbeb' };
  if (value >= 10) return { rim: '#f8fafc', face: '#475569', text: '#ffffff' };
  if (value >= 3) return { rim: '#fed7aa', face: '#9a3412', text: '#ffedd5' };
  return { rim: '#fdba74', face: '#7c2d12', text: '#ffedd5' };
}

function buildStageLayout(round: VaultRound): {
  waterSpans: WaterSpan[];
  platforms: Platform[];
  blocks: MysteryBlock[];
  coins: WorldCoin[];
} {
  const waterSpans: WaterSpan[] = [
    { x: 560, w: 200 },
    { x: 1320, w: 220 },
  ];

  // Bridges over water + reachable multi-tier platforms across the 2240px course
  const platforms: Platform[] = [
    // Bridges above water spans (slightly raised or level for smooth running)
    { x: 555, y: 360, w: 210, h: 14, kind: 'bridge' },
    { x: 1315, y: 360, w: 230, h: 14, kind: 'bridge' },

    // Tier 1 (low-mid ledges, ~82px above ground)
    { x: 240, y: 284, w: 140, h: 20, kind: 'brick' },
    { x: 615, y: 274, w: 110, h: 20, kind: 'stone' },
    { x: 870, y: 284, w: 150, h: 20, kind: 'brick' },
    { x: 1120, y: 276, w: 130, h: 20, kind: 'stone' },
    { x: 1380, y: 274, w: 110, h: 20, kind: 'stone' },
    { x: 1640, y: 284, w: 150, h: 20, kind: 'brick' },

    // Tier 2 (high mountain/rooftop/sky ledges, ~78px above Tier 1)
    { x: 350, y: 204, w: 130, h: 20, kind: 'stone' },
    { x: 960, y: 202, w: 140, h: 20, kind: 'stone' },
    { x: 1480, y: 198, w: 130, h: 20, kind: 'stone' },
    { x: 1750, y: 204, w: 140, h: 20, kind: 'brick' },
  ];

  const blocks: MysteryBlock[] = [
    { id: 0, x: 455, y: 244, w: 34, h: 34, hit: false, bumpOffset: 0 },
    { id: 1, x: 1065, y: 244, w: 34, h: 34, hit: false, bumpOffset: 0 },
    { id: 2, x: 1915, y: 244, w: 34, h: 34, hit: false, bumpOffset: 0 },
  ];

  // Deterministic non-overlapping coin placement tailored to denominations, stock, and left-to-right flow
  const coins: WorldCoin[] = [];
  let nextId = 1;
  const pushCoin = (x: number, y: number, value: number) => {
    // Ensure minimum 40px distance from existing coins so players never grab two coins accidentally
    let cx = x;
    const cy = y;
    while (coins.some((c) => Math.abs(c.x - cx) < 38 && Math.abs(c.y - cy) < 34)) {
      cx += 40;
    }
    coins.push({ id: nextId++, x: Math.min(GOAL_X - 45, cx), y: cy, value, bobOffset: nextId * 0.7 });
  };

  const sortedDesc = [...round.coins].sort((a, b) => b - a);

  if (round.isTrapChallenge) {
    // Trap stages (e.g. target 30 with [20, 15, 1] or target 48 with [30, 24, 16, 1])
    const trapVal = round.trapCoin ?? sortedDesc[0];
    const optimalPairVal = round.target / 2;

    // Tempting trap coins on easy bridges/roads
    pushCoin(650, 324, trapVal);
    pushCoin(1180, 330, trapVal);

    // Winning twin-peak coins on scenic Tier 2 elevated platforms
    pushCoin(415, 166, optimalPairVal);
    pushCoin(1030, 164, optimalPairVal);
    pushCoin(1820, 166, optimalPairVal);

    // Intermediate denominations on Tier 1 ledges
    sortedDesc.forEach((val, idx) => {
      if (val !== trapVal && val !== optimalPairVal && val > 1) {
        pushCoin(305 + idx * 18, 248, val);
        pushCoin(945 + idx * 18, 248, val);
        pushCoin(1715 + idx * 18, 248, val);
      }
    });

    // 1-coins spaced cleanly along the road
    const oneSpots = [180, 230, 480, 530, 810, 860, 1080, 1260, 1570, 1620, 1890, 1940];
    oneSpots.forEach((x) => pushCoin(x, 332, 1));
  } else {
    // High-tier coins flow left-to-right on elevated platforms; mid coins follow further right; small coins along roads
    const highSpots = [
      { x: 400, y: 166 },
      { x: 1015, y: 164 },
      { x: 1530, y: 160 },
      { x: 1805, y: 166 },
    ];
    const midSpots = [
      { x: 660, y: 238 },
      { x: 930, y: 248 },
      { x: 1175, y: 240 },
      { x: 1425, y: 238 },
      { x: 1700, y: 248 },
      { x: 295, y: 248 },
    ];
    const roadSpots = [
      { x: 180, y: 332 },
      { x: 480, y: 332 },
      { x: 625, y: 324 },
      { x: 705, y: 324 },
      { x: 820, y: 332 },
      { x: 1075, y: 332 },
      { x: 1265, y: 332 },
      { x: 1390, y: 324 },
      { x: 1475, y: 324 },
      { x: 1595, y: 332 },
      { x: 1865, y: 332 },
      { x: 1945, y: 332 },
    ];

    // 1. Largest denomination respecting finite stock
    const topCoin = sortedDesc[0];
    const topStock = round.stock?.[topCoin];
    const topCount = topStock !== undefined ? topStock : 3;
    for (let i = 0; i < Math.min(topCount, highSpots.length); i++) {
      pushCoin(highSpots[i].x, highSpots[i].y, topCoin);
    }

    // 2. Second largest denomination
    if (sortedDesc.length > 1) {
      const secondCoin = sortedDesc[1];
      const secondStock = round.stock?.[secondCoin];
      const secondCount = secondStock !== undefined ? secondStock : 3;
      const availableHigh = highSpots.slice(Math.min(topCount, highSpots.length));
      const pool = [...availableHigh, ...midSpots];
      for (let i = 0; i < Math.min(secondCount, pool.length); i++) {
        pushCoin(pool[i].x, pool[i].y, secondCoin);
      }
    }

    // 3. Remaining mid denominations (> 1) placed cleanly on distinct mid & road slots
    const midDenoms = sortedDesc.slice(2).filter((v) => v > 1);
    const extraSlots = [
      { x: 1125, y: 240 },
      { x: 1365, y: 324 },
      { x: 1515, y: 324 },
      { x: 1645, y: 248 },
      { x: 1755, y: 248 },
      { x: 1835, y: 332 },
      { x: 1905, y: 332 },
      { x: 875, y: 248 },
      { x: 745, y: 324 },
      { x: 525, y: 332 },
      { x: 255, y: 248 },
      { x: 345, y: 248 },
    ];
    let slotIdx = 0;
    midDenoms.forEach((denom) => {
      const st = round.stock?.[denom];
      const count = st !== undefined ? st : 3;
      for (let i = 0; i < count; i++) {
        const slot = extraSlots[slotIdx % extraSlots.length];
        slotIdx++;
        pushCoin(slot.x, slot.y, denom);
      }
    });

    // 4. Smallest coin (usually 1) spread along road spots
    const smallest = sortedDesc[sortedDesc.length - 1];
    roadSpots.forEach((spot, idx) => {
      if (smallest === 1 || idx % 2 === 0) {
        pushCoin(spot.x, spot.y, smallest);
      }
    });
  }

  return { waterSpans, platforms, blocks, coins };
}

export const PlatformerCanvas: React.FC<PlatformerCanvasProps> = ({
  biome,
  round,
  pickedCoins,
  remainingTarget,
  active,
  touchRef,
  onCollectCoin,
  onOvershoot,
  onBonusXp,
  onReachGoal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const layout = useMemo(() => buildStageLayout(round), [round]);

  // Mutable refs for 60fps loop without re-binding RAF
  const pickedSetRef = useRef<Set<number>>(new Set());
  const remainingTargetRef = useRef(remainingTarget);
  const activeRef = useRef(active);
  const callbacksRef = useRef({ onCollectCoin, onOvershoot, onBonusXp, onReachGoal });

  useEffect(() => {
    pickedSetRef.current = new Set(pickedCoins.map((c) => c.id));
  }, [pickedCoins]);

  useEffect(() => {
    remainingTargetRef.current = remainingTarget;
  }, [remainingTarget]);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    callbacksRef.current = { onCollectCoin, onOvershoot, onBonusXp, onReachGoal };
  }, [onCollectCoin, onOvershoot, onBonusXp, onReachGoal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW_W * dpr;
    canvas.height = VIEW_H * dpr;

    const keys = { left: false, right: false, jump: false };
    let jumpPressedEdge = false;

    const player = {
      x: 72,
      y: GROUND_Y - 40,
      w: 28,
      h: 40,
      vx: 0,
      vy: 0,
      facing: 1 as 1 | -1,
      grounded: true,
      coyoteTimer: 0,
      walkCycle: 0,
    };

    let cameraX = 0;
    let goalTriggered = false;
    let goalOpenSoundPlayed = false;
    let overshootCooldown = 0;

    const blocks = layout.blocks.map((b) => ({ ...b }));
    const particles: Particle[] = [];
    const floatTexts: FloatingText[] = [];

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speed = 160
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const mag = speed * (0.45 + Math.random() * 0.7);
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 60,
          life: 0.55,
          maxLife: 0.55,
          color,
          size: 3 + Math.random() * 3,
        });
      }
    };

    const spawnText = (x: number, y: number, text: string, color: string) => {
      floatTexts.push({ x, y, vy: -48, life: 1.0, text, color });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeRef.current) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        keys.right = true;
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (!keys.jump) jumpPressedEdge = true;
        keys.jump = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        keys.right = false;
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        keys.jump = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let rafId = 0;

    const isOverWater = (centerX: number) =>
      layout.waterSpans.some((w) => centerX > w.x + 8 && centerX < w.x + w.w - 8);

    const step = (now: number) => {
      const dt = Math.min(0.033, (now - lastTime) / 1000);
      lastTime = now;
      const elapsedSec = now / 1000;

      if (overshootCooldown > 0) overshootCooldown -= dt;

      // Read keyboard + touch controls
      const moveLeft = keys.left || touchRef.current.left;
      const moveRight = keys.right || touchRef.current.right;
      const wantJump = jumpPressedEdge || touchRef.current.jump;
      jumpPressedEdge = false;

      if (activeRef.current && !goalTriggered) {
        if (moveLeft && !moveRight) {
          player.vx -= MOVE_ACCEL * dt;
          player.facing = -1;
        } else if (moveRight && !moveLeft) {
          player.vx += MOVE_ACCEL * dt;
          player.facing = 1;
        } else {
          // Crisp friction
          player.vx *= Math.pow(0.001, dt);
          if (Math.abs(player.vx) < 8) player.vx = 0;
        }

        player.vx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, player.vx));

        if (player.grounded) {
          player.coyoteTimer = 0.1;
        } else {
          player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
        }

        if (wantJump && player.coyoteTimer > 0) {
          player.vy = JUMP_VY;
          player.grounded = false;
          player.coyoteTimer = 0;
          soundFX.playJump();
          spawnParticles(player.x + player.w / 2, player.y + player.h, '#e2e8f0', 5, 90);
        }

        const prevBottom = player.y + player.h;
        const prevTop = player.y;

        player.x += player.vx * dt;
        player.x = Math.max(12, Math.min(WORLD_W - player.w - 12, player.x));

        player.vy += GRAVITY * dt;
        player.y += player.vy * dt;
        player.grounded = false;

        // One-way platform & bridge landing
        for (const plat of layout.platforms) {
          const horizOverlap =
            player.x + player.w - 4 > plat.x && player.x + 4 < plat.x + plat.w;
          if (
            horizOverlap &&
            player.vy >= 0 &&
            prevBottom <= plat.y + 10 &&
            player.y + player.h >= plat.y
          ) {
            player.y = plat.y - player.h;
            player.vy = 0;
            player.grounded = true;
          }
        }

        // Mystery block collision (solid top + head-bonk from below!)
        for (const blk of blocks) {
          if (blk.bumpOffset > 0) {
            blk.bumpOffset = Math.max(0, blk.bumpOffset - 70 * dt);
          }
          const horizOverlap =
            player.x + player.w - 3 > blk.x && player.x + 3 < blk.x + blk.w;
          if (!horizOverlap) continue;

          if (
            player.vy >= 0 &&
            prevBottom <= blk.y + 10 &&
            player.y + player.h >= blk.y
          ) {
            player.y = blk.y - player.h;
            player.vy = 0;
            player.grounded = true;
          } else if (
            player.vy < 0 &&
            prevTop >= blk.y + blk.h - 10 &&
            player.y <= blk.y + blk.h
          ) {
            player.y = blk.y + blk.h;
            player.vy = 120;
            blk.bumpOffset = 9;
            if (!blk.hit) {
              blk.hit = true;
              soundFX.playBlockBonk();
              spawnParticles(blk.x + blk.w / 2, blk.y, '#fbbf24', 10, 180);
              spawnText(blk.x + blk.w / 2, blk.y - 14, '+25 XP!', '#fde68a');
              callbacksRef.current.onBonusXp(25, 'Block Bonus! +25 XP');
            } else {
              soundFX.playUndo();
            }
          }
        }

        // Ground & water bounce check
        const centerX = player.x + player.w / 2;
        if (isOverWater(centerX)) {
          if (player.y + player.h >= GROUND_Y + 18) {
            player.y = GROUND_Y + 14 - player.h;
            player.vy = -530;
            soundFX.playSplash();
            spawnParticles(centerX, GROUND_Y + 12, '#60a5fa', 10, 170);
            spawnText(centerX, GROUND_Y - 22, 'Splash!', '#93c5fd');
          }
        } else if (player.y + player.h >= GROUND_Y) {
          player.y = GROUND_Y - player.h;
          player.vy = 0;
          player.grounded = true;
        }

        if (player.grounded && Math.abs(player.vx) > 20) {
          player.walkCycle += Math.abs(player.vx) * dt * 0.055;
        }

        // Coin pickup collision
        for (const coin of layout.coins) {
          if (pickedSetRef.current.has(coin.id)) continue;
          const dx = player.x + player.w / 2 - coin.x;
          const dy = player.y + player.h / 2 - coin.y;
          if (dx * dx + dy * dy < 30 * 30) {
            const rem = remainingTargetRef.current;
            if (coin.value <= rem) {
              pickedSetRef.current.add(coin.id);
              spawnParticles(coin.x, coin.y, '#fbbf24', 10, 180);
              spawnText(coin.x, coin.y - 18, `+${coin.value}`, '#fde68a');
              callbacksRef.current.onCollectCoin(coin.id, coin.value);
            } else if (overshootCooldown <= 0) {
              overshootCooldown = 0.7;
              spawnParticles(coin.x, coin.y, '#fb7185', 6, 120);
              spawnText(coin.x, coin.y - 18, rem === 0 ? 'Run to Goal!' : `Need ${rem}!`, '#fda4af');
              callbacksRef.current.onOvershoot(coin.value);
            }
          }
        }

        // Check Goal Gate open sound & entry
        if (remainingTargetRef.current === 0) {
          if (!goalOpenSoundPlayed) {
            goalOpenSoundPlayed = true;
            soundFX.playGoalOpen();
            spawnText(player.x + player.w / 2, player.y - 26, 'GOAL OPEN! →', '#34d399');
          }
          if (player.x + player.w >= GOAL_X - 18) {
            goalTriggered = true;
            spawnParticles(GOAL_X + 20, GROUND_Y - 50, '#fbbf24', 24, 240);
            callbacksRef.current.onReachGoal();
          }
        } else {
          goalOpenSoundPlayed = false;
        }
      }

      // Camera smooth follow
      const targetCamX = Math.max(0, Math.min(WORLD_W - VIEW_W, player.x - VIEW_W * 0.36));
      cameraX += (targetCamX - cameraX) * Math.min(1, 10 * dt);

      // Update particles & floating texts
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const ft = floatTexts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) floatTexts.splice(i, 1);
      }

      // ================= RENDER SCENE =================
      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Sky Gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      if (biome === 'plains') {
        skyGrad.addColorStop(0, '#1d6fa5');
        skyGrad.addColorStop(0.65, '#67b7dc');
        skyGrad.addColorStop(1, '#c9eaf7');
      } else if (biome === 'city') {
        skyGrad.addColorStop(0, '#121c36');
        skyGrad.addColorStop(0.55, '#2b3a67');
        skyGrad.addColorStop(1, '#e8956b');
      } else {
        skyGrad.addColorStop(0, '#160f24');
        skyGrad.addColorStop(0.55, '#43233b');
        skyGrad.addColorStop(1, '#b85d38');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Sun / Moon
      ctx.beginPath();
      ctx.arc(790 - cameraX * 0.04, 78, 34, 0, Math.PI * 2);
      ctx.fillStyle =
        biome === 'plains'
          ? 'rgba(254, 240, 138, 0.92)'
          : biome === 'city'
          ? 'rgba(253, 224, 71, 0.85)'
          : 'rgba(251, 146, 60, 0.88)';
      ctx.fill();

      // Clouds
      ctx.fillStyle =
        biome === 'plains' ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.18)';
      for (let c = 0; c < 6; c++) {
        const cx = ((c * 280 - cameraX * 0.16 + elapsedSec * 12) % (VIEW_W + 220)) - 110;
        const cy = 58 + (c % 3) * 32;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.arc(cx + 22, cy - 6, 24, 0, Math.PI * 2);
        ctx.arc(cx + 46, cy, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Parallax Biome Backdrop (Mountains, Hills, Cities)
      if (biome === 'plains') {
        // Distant soft hills
        ctx.fillStyle = '#2d6a4f';
        for (let h = -1; h < 6; h++) {
          const hx = h * 360 - ((cameraX * 0.28) % 360);
          ctx.beginPath();
          ctx.arc(hx + 180, GROUND_Y + 40, 210, Math.PI, 0);
          ctx.fill();
        }
        // Closer bright hills
        ctx.fillStyle = '#40916c';
        for (let h = -1; h < 7; h++) {
          const hx = h * 280 - ((cameraX * 0.45) % 280);
          ctx.beginPath();
          ctx.arc(hx + 140, GROUND_Y + 32, 145, Math.PI, 0);
          ctx.fill();
        }
      } else if (biome === 'city') {
        // Distant City Skyline
        const bldgs = [
          { w: 72, h: 170 },
          { w: 58, h: 225 },
          { w: 84, h: 150 },
          { w: 64, h: 250 },
          { w: 90, h: 185 },
          { w: 56, h: 210 },
        ];
        for (let i = 0; i < 16; i++) {
          const b = bldgs[i % bldgs.length];
          const bx = i * 95 - ((cameraX * 0.35) % (95 * 6));
          const by = GROUND_Y - b.h;
          ctx.fillStyle = '#1b2644';
          ctx.fillRect(bx, by, b.w, b.h);
          // Lit windows
          ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
          for (let wy = by + 14; wy < GROUND_Y - 26; wy += 22) {
            for (let wx = bx + 10; wx < bx + b.w - 14; wx += 18) {
              if ((wx + wy + i) % 3 !== 0) {
                ctx.fillRect(wx, wy, 8, 11);
              }
            }
          }
        }
      } else {
        // Towering Jagged Mountains + Snow Caps + Waterfall Gorge
        for (let m = -1; m < 7; m++) {
          const mx = m * 310 - ((cameraX * 0.28) % 310);
          const peakH = 225 + (m % 2) * 55;
          ctx.fillStyle = '#291f38';
          ctx.beginPath();
          ctx.moveTo(mx, GROUND_Y);
          ctx.lineTo(mx + 155, GROUND_Y - peakH);
          ctx.lineTo(mx + 310, GROUND_Y);
          ctx.closePath();
          ctx.fill();

          // Snow / Gold-lit ridge
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(mx + 155, GROUND_Y - peakH);
          ctx.lineTo(mx + 115, GROUND_Y - peakH + 58);
          ctx.lineTo(mx + 152, GROUND_Y - peakH + 44);
          ctx.lineTo(mx + 195, GROUND_Y - peakH + 60);
          ctx.closePath();
          ctx.fill();
        }
        // Waterfall behind river 2
        const wfX = 1410 - cameraX * 0.55;
        if (wfX > -60 && wfX < VIEW_W + 60) {
          ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
          ctx.fillRect(wfX, 150, 34, GROUND_Y - 150);
        }
      }

      // 3. World-Space Elements
      ctx.save();
      ctx.translate(-cameraX, 0);

      // Background props (trees in plains, streetlamps in city, torches in mountains)
      for (let px = 140; px < WORLD_W - 180; px += 220) {
        if (isOverWater(px)) continue;
        if (biome === 'plains') {
          // Trunk & leafy tree
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px - 6, GROUND_Y - 46, 12, 46);
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(px, GROUND_Y - 58, 26, 0, Math.PI * 2);
          ctx.arc(px - 18, GROUND_Y - 46, 18, 0, Math.PI * 2);
          ctx.arc(px + 18, GROUND_Y - 46, 18, 0, Math.PI * 2);
          ctx.fill();
        } else if (biome === 'city') {
          // City streetlamp
          ctx.fillStyle = '#334155';
          ctx.fillRect(px - 3, GROUND_Y - 76, 6, 76);
          ctx.beginPath();
          ctx.arc(px, GROUND_Y - 80, 9, 0, Math.PI * 2);
          ctx.fillStyle = '#fde047';
          ctx.fill();
        } else {
          // Mountain carved pillar & torch
          ctx.fillStyle = '#1e1b2e';
          ctx.fillRect(px - 8, GROUND_Y - 62, 16, 62);
          ctx.beginPath();
          ctx.arc(px, GROUND_Y - 68 + Math.sin(elapsedSec * 9 + px) * 2, 8, 0, Math.PI * 2);
          ctx.fillStyle = '#f97316';
          ctx.fill();
        }
      }

      // Ground & Roads
      let cursorX = 0;
      const drawGroundSegment = (segX: number, segW: number) => {
        if (biome === 'plains') {
          ctx.fillStyle = '#5c4033';
          ctx.fillRect(segX, GROUND_Y, segW, VIEW_H - GROUND_Y);
          // Grass edge + cobblestone road surface
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(segX, GROUND_Y, segW, 12);
          ctx.fillStyle = '#a8a29e';
          ctx.fillRect(segX, GROUND_Y + 6, segW, 10);
        } else if (biome === 'city') {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(segX, GROUND_Y, segW, VIEW_H - GROUND_Y);
          // Asphalt road + yellow dashed lane
          ctx.fillStyle = '#334155';
          ctx.fillRect(segX, GROUND_Y, segW, 18);
          ctx.fillStyle = '#facc15';
          for (let lx = segX + 12; lx < segX + segW - 24; lx += 44) {
            ctx.fillRect(lx, GROUND_Y + 8, 22, 3);
          }
        } else {
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(segX, GROUND_Y, segW, VIEW_H - GROUND_Y);
          // Stone mountain road
          ctx.fillStyle = '#57534e';
          ctx.fillRect(segX, GROUND_Y, segW, 14);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(segX, GROUND_Y, segW, 3);
        }
      };

      for (const ws of layout.waterSpans) {
        if (ws.x > cursorX) {
          drawGroundSegment(cursorX, ws.x - cursorX);
        }
        // Pond / River Water
        const waterGrad = ctx.createLinearGradient(0, GROUND_Y + 6, 0, VIEW_H);
        waterGrad.addColorStop(0, biome === 'mountains' ? '#0ea5e9' : '#38bdf8');
        waterGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(ws.x, GROUND_Y + 8, ws.w, VIEW_H - GROUND_Y);

        // Animated ripples
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let wx = ws.x; wx <= ws.x + ws.w; wx += 14) {
          const wy = GROUND_Y + 14 + Math.sin(elapsedSec * 4 + wx * 0.08) * 2.5;
          if (wx === ws.x) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        // Lilypads in Plains ponds
        if (biome === 'plains') {
          ctx.fillStyle = '#16a34a';
          ctx.beginPath();
          ctx.ellipse(ws.x + 48, GROUND_Y + 26, 16, 6, 0, 0, Math.PI * 2);
          ctx.ellipse(ws.x + ws.w - 50, GROUND_Y + 30, 14, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        cursorX = ws.x + ws.w;
      }
      if (cursorX < WORLD_W) {
        drawGroundSegment(cursorX, WORLD_W - cursorX);
      }

      // Platforms & Bridges
      for (const plat of layout.platforms) {
        if (plat.kind === 'bridge') {
          ctx.fillStyle = biome === 'city' ? '#64748b' : '#92400e';
          ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
          ctx.fillStyle = biome === 'city' ? '#cbd5e1' : '#d97706';
          ctx.fillRect(plat.x, plat.y, plat.w, 4);
          // Bridge railings/posts
          for (let px = plat.x + 12; px < plat.x + plat.w - 8; px += 38) {
            ctx.fillRect(px, plat.y - 12, 5, 12);
          }
        } else if (plat.kind === 'brick') {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 2;
          ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
          for (let bx = plat.x + 28; bx < plat.x + plat.w; bx += 28) {
            ctx.beginPath();
            ctx.moveTo(bx, plat.y);
            ctx.lineTo(bx, plat.y + plat.h);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = biome === 'plains' ? '#4d7c0f' : '#475569';
          ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
          ctx.fillStyle = biome === 'plains' ? '#84cc16' : '#94a3b8';
          ctx.fillRect(plat.x, plat.y, plat.w, 5);
        }
      }

      // Mario-style ? Bonus Blocks
      for (const blk of blocks) {
        const by = blk.y - blk.bumpOffset;
        ctx.fillStyle = blk.hit ? '#78716c' : '#f59e0b';
        ctx.fillRect(blk.x, by, blk.w, blk.h);
        ctx.strokeStyle = blk.hit ? '#44403c' : '#fef3c7';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(blk.x, by, blk.w, blk.h);
        if (!blk.hit) {
          ctx.fillStyle = '#451a03';
          ctx.font = 'bold 20px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', blk.x + blk.w / 2, by + blk.h / 2 + 1);
        }
      }

      // Goal Flagpole & Vault Archway at GOAL_X
      const goalUnlocked = remainingTargetRef.current === 0;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(GOAL_X, GROUND_Y - 140, 7, 140);
      ctx.beginPath();
      ctx.arc(GOAL_X + 3.5, GROUND_Y - 144, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();

      // Flag height animates up when unlocked!
      const flagY = goalUnlocked ? GROUND_Y - 134 : GROUND_Y - 72;
      ctx.fillStyle = goalUnlocked ? '#10b981' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(GOAL_X + 7, flagY);
      ctx.lineTo(GOAL_X + 62, flagY + 18);
      ctx.lineTo(GOAL_X + 7, flagY + 36);
      ctx.closePath();
      ctx.fill();

      // Goal Vault House
      ctx.fillStyle = goalUnlocked ? '#065f46' : '#1e293b';
      ctx.fillRect(GOAL_X + 42, GROUND_Y - 76, 86, 76);
      ctx.strokeStyle = goalUnlocked ? '#fbbf24' : '#475569';
      ctx.lineWidth = 3;
      ctx.strokeRect(GOAL_X + 42, GROUND_Y - 76, 86, 76);
      // Arch doorway
      ctx.fillStyle = goalUnlocked ? '#fde68a' : '#0f172a';
      ctx.beginPath();
      ctx.arc(GOAL_X + 85, GROUND_Y - 28, 18, Math.PI, 0);
      ctx.lineTo(GOAL_X + 103, GROUND_Y);
      ctx.lineTo(GOAL_X + 67, GROUND_Y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = goalUnlocked ? '#34d399' : '#e2e8f0';
      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        goalUnlocked ? 'GOAL OPEN!' : `NEED ${remainingTargetRef.current}`,
        GOAL_X + 55,
        GROUND_Y - 156
      );

      // Collectible Floating Coins
      for (const coin of layout.coins) {
        if (pickedSetRef.current.has(coin.id)) continue;
        const bobY = coin.y + Math.sin(elapsedSec * 3.6 + coin.bobOffset) * 5;
        const spinScale = 0.78 + Math.abs(Math.cos(elapsedSec * 2.5 + coin.bobOffset)) * 0.22;
        const canFit = coin.value <= remainingTargetRef.current;
        const palette = getCoinColorPalette(coin.value);

        ctx.save();
        ctx.translate(coin.x, bobY);
        ctx.scale(spinScale, 1);
        if (!canFit) ctx.globalAlpha = 0.45;

        // Outer metallic rim
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fillStyle = palette.rim;
        ctx.fill();

        // Inner face
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fillStyle = palette.face;
        ctx.fill();

        // Value label
        ctx.fillStyle = palette.text;
        ctx.font =
          coin.value >= 100
            ? 'bold 11px "JetBrains Mono", monospace'
            : 'bold 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(coin.value), 0, 1);
        ctx.restore();
      }

      // Hero Adventurer Character (Mario-inspired animated sprite)
      ctx.save();
      ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
      ctx.scale(player.facing, 1);

      const legSwing = player.grounded ? Math.sin(player.walkCycle) * 6 : 5;

      // Flowing cape/scarf
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(-18 - Math.abs(player.vx) * 0.02, 4 + Math.sin(elapsedSec * 10) * 3);
      ctx.lineTo(-4, 8);
      ctx.closePath();
      ctx.fill();

      // Legs
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-7 + legSwing * 0.5, 8, 6, 12);
      ctx.fillRect(1 - legSwing * 0.5, 8, 6, 12);

      // Boots
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-8 + legSwing * 0.5, 16, 8, 4);
      ctx.fillRect(1 - legSwing * 0.5, 16, 8, 4);

      // Tunic Body
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-9, -6, 18, 16);

      // Head
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(0, -13, 9, 0, Math.PI * 2);
      ctx.fill();

      // Adventurer Cap
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -16, 9.5, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-2, -17, 13, 3.5);

      // Eye
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3, -15, 2.5, 3);

      ctx.restore();

      // Particles & Floating Texts
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const ft of floatTexts) {
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.fillStyle = ft.color;
        ctx.font = 'bold 14px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore(); // end camera translate

      // Subtle Goal Direction Hint on HUD edge when Target === 0
      if (goalUnlocked && player.x < GOAL_X - 240) {
        ctx.fillStyle = 'rgba(6, 78, 59, 0.9)';
        ctx.fillRect(VIEW_W - 210, 14, 196, 32);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(VIEW_W - 210, 14, 196, 32);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Goal Unlocked! Run Right →', VIEW_W - 112, 30);
      }

      ctx.restore();
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [biome, layout, touchRef]);

  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-700/80 bg-[#08130f] shadow-2xl">
      <canvas
        ref={canvasRef}
        className="block aspect-[960/440] w-full select-none"
      />
    </div>
  );
};
