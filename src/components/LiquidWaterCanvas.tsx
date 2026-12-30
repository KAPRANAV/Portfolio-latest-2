import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface LiquidWaterHandle {
  splash: (normalizedX: number, strength: number, spread?: number) => void;
  wake: (normalizedX: number, vxNorm: number, vyNorm: number) => void;
  setPointer: (normalizedX: number | null, normalizedY: number | null) => void;
  setDipBox: (leftNorm: number | null, rightNorm: number | null) => void;
}

interface Bubble {
  x: number;
  y: number;
  vy: number;
  vx: number;
  r: number;
  life: number;
  maxLife: number;
  ambient?: boolean;
  riding?: boolean;
  rideTime?: number;
}

interface Droplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface SplashCrown {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  size: number;
}

type FishSpecies = 'clown' | 'tang' | 'gold' | 'coral';

interface Fish {
  species: FishSpecies;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  facingFlip: number;
  pitch: number;
  targetX: number;
  targetY: number;
  swimPhase: number;
  panic: number;
  decisionTimer: number;
  scale: number;
  cruiseSpeed: number;
}

interface Dolphin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  facingFlip: number;
  pitch: number;
  targetX: number;
  targetY: number;
  swimPhase: number;
  panic: number;
  decisionTimer: number;
  jumpTimer: number;
  jumpCooldown: number;
  airborne: boolean;
}

interface Rock {
  u: number;
  rx: number;
  ry: number;
  top: string;
  mid: string;
  bot: string;
  rot: number;
  back?: boolean;
}

interface Plant {
  u: number;
  kind: 'kelp' | 'grass' | 'coralFan' | 'tubeCoral' | 'anemone';
  height: number;
  base: string;
  mid: string;
  tip: string;
  phase: number;
  lean: number;
  blades: number;
  back?: boolean;
}

interface SandSpeck {
  u: number;
  oy: number;
  r: number;
  a: number;
  warm: boolean;
}

const NODE_COUNT = 120;
const TENSION = 0.022;
const DAMPING = 0.02;
const WAVE_SPEED = 0.52;
const VISCOSITY = 0.1;
const WAVE_SUBSTEPS = 4;
const MAX_WAVE_HEIGHT = 9.0;
const WATER_LEVEL = 0.57;
const MAX_BUBBLES = 46;
const MAX_DROPLETS = 26;
const DROP_GRAVITY = 380;
const DOLPHIN_GRAVITY = 260;

interface SimState {
  heights: Float32Array;
  velocities: Float32Array;
  leftDeltas: Float32Array;
  rightDeltas: Float32Array;
  surfaceY: Float32Array;
  dipOffset: Float32Array;
  bubbles: Bubble[];
  droplets: Droplet[];
  crowns: SplashCrown[];
  fishes: Fish[];
  dolphin: Dolphin;
  pointerX: number | null;
  pointerY: number | null;
  dipLeft: number | null;
  dipRight: number | null;
  tilt: number;
  tiltVel: number;
  width: number;
  height: number;
}

// Deterministic rocks split into distant cool-tinted stones + foreground glossy pebbles
const ROCK_DEFS: Rock[] = [
  // Background haze stones
  { u: 0.12, rx: 16, ry: 7.5, top: '#3c5363', mid: '#2a3e4d', bot: '#1b2933', rot: -0.05, back: true },
  { u: 0.31, rx: 14, ry: 6.2, top: '#435561', mid: '#2e3f4a', bot: '#1d2830', rot: 0.04, back: true },
  { u: 0.52, rx: 18, ry: 7.0, top: '#3e535c', mid: '#2b3d46', bot: '#1c272e', rot: -0.03, back: true },
  { u: 0.77, rx: 15, ry: 6.8, top: '#42525e', mid: '#2e3d47', bot: '#1e2830', rot: 0.05, back: true },
  { u: 0.89, rx: 17, ry: 7.4, top: '#3b4e5c', mid: '#293a47', bot: '#1b2630', rot: -0.06, back: true },

  // Foreground richly shaded pebbles
  { u: 0.05, rx: 13.5, ry: 6.2, top: '#788a9b', mid: '#4b5b6b', bot: '#29333e', rot: -0.06 },
  { u: 0.095, rx: 8.8, ry: 4.4, top: '#a89687', mid: '#6e5e53', bot: '#3c322b', rot: 0.08 },
  { u: 0.17, rx: 10.5, ry: 4.6, top: '#73918a', mid: '#415b55', bot: '#22332f', rot: -0.04 },
  { u: 0.25, rx: 7.2, ry: 3.5, top: '#8c99a8', mid: '#566473', bot: '#2f3842', rot: 0.05 },
  { u: 0.36, rx: 11.2, ry: 4.9, top: '#b88274', mid: '#7d4d42', bot: '#462a23', rot: -0.05 },
  { u: 0.44, rx: 7.8, ry: 3.6, top: '#8496a8', mid: '#4e5d6c', bot: '#2a333d', rot: 0.07 },
  { u: 0.57, rx: 10.2, ry: 4.5, top: '#9f8f82', mid: '#66594f', bot: '#38302a', rot: -0.05 },
  { u: 0.65, rx: 13.0, ry: 5.5, top: '#719184', mid: '#3f5a50', bot: '#20302a', rot: 0.04 },
  { u: 0.74, rx: 8.2, ry: 4.0, top: '#b8897e', mid: '#7d544b', bot: '#462d28', rot: -0.04 },
  { u: 0.84, rx: 11.0, ry: 4.8, top: '#8295a8', mid: '#4d5d6e', bot: '#29333d', rot: 0.06 },
  { u: 0.92, rx: 14.5, ry: 6.2, top: '#9e8d80', mid: '#61544b', bot: '#362e29', rot: -0.07 },
  { u: 0.965, rx: 8.6, ry: 4.4, top: '#748d9c', mid: '#445864', bot: '#25323a', rot: 0.05 },
];

// Layered aquatic flora: soft distant silhouettes + lush colorful foreground reef
const PLANT_DEFS: Plant[] = [
  // Distant hazy background flora
  { u: 0.04, kind: 'kelp', height: 24, base: '#195c4e', mid: '#227562', tip: '#369980', phase: 0.9, lean: 0.08, blades: 2, back: true },
  { u: 0.28, kind: 'grass', height: 18, base: '#185957', mid: '#227873', tip: '#3fa39c', phase: 1.7, lean: -0.05, blades: 3, back: true },
  { u: 0.55, kind: 'kelp', height: 22, base: '#18574c', mid: '#217060', tip: '#37947d', phase: 2.5, lean: 0.06, blades: 2, back: true },
  { u: 0.79, kind: 'grass', height: 19, base: '#1c5a57', mid: '#267570', tip: '#44a19a', phase: 0.4, lean: -0.07, blades: 3, back: true },

  // Hero foreground flora
  { u: 0.08, kind: 'kelp', height: 23, base: '#1b6f50', mid: '#2da878', tip: '#76e3ad', phase: 0.2, lean: 0.1, blades: 3 },
  { u: 0.145, kind: 'coralFan', height: 15, base: '#a63e45', mid: '#e86862', tip: '#ffb7a8', phase: 1.1, lean: -0.05, blades: 5 },
  { u: 0.215, kind: 'grass', height: 16, base: '#1e785a', mid: '#38bd89', tip: '#9bf2c6', phase: 2.0, lean: 0.07, blades: 4 },
  { u: 0.34, kind: 'tubeCoral', height: 13, base: '#b56022', mid: '#f29e3f', tip: '#ffe099', phase: 0.7, lean: 0.02, blades: 3 },
  { u: 0.42, kind: 'anemone', height: 10.5, base: '#a63868', mid: '#f26ba0', tip: '#ffd4e6', phase: 1.8, lean: 0, blades: 7 },
  { u: 0.49, kind: 'grass', height: 14, base: '#1b6f60', mid: '#2fb096', tip: '#82ebd6', phase: 2.8, lean: -0.05, blades: 3 },
  { u: 0.615, kind: 'coralFan', height: 14, base: '#5a3f94', mid: '#9a78e0', tip: '#d8c7ff', phase: 1.6, lean: 0.05, blades: 5 },
  { u: 0.715, kind: 'kelp', height: 21, base: '#19694a', mid: '#28996c', tip: '#6de0a8', phase: 3.1, lean: -0.09, blades: 3 },
  { u: 0.815, kind: 'tubeCoral', height: 12.5, base: '#a6385e', mid: '#ef6a93', tip: '#ffc4d6', phase: 0.5, lean: -0.02, blades: 3 },
  { u: 0.88, kind: 'grass', height: 17, base: '#1e7d5c', mid: '#3dc78e', tip: '#a2f5cd', phase: 2.4, lean: 0.07, blades: 4 },
  { u: 0.935, kind: 'kelp', height: 22, base: '#1a6b4e', mid: '#2ea877', tip: '#7de6b3', phase: 1.3, lean: -0.1, blades: 3 },
];

// Deterministic fine sand/mineral specks so nothing flickers frame-to-frame
const SAND_SPECKS: SandSpeck[] = Array.from({ length: 46 }, (_, i) => ({
  u: ((i * 73.17) % 100) / 100,
  oy: 1.2 + ((i * 29.4) % 42) / 10,
  r: 0.45 + ((i * 17) % 10) * 0.06,
  a: 0.25 + ((i * 31) % 10) * 0.045,
  warm: i % 3 !== 0,
}));

const createInitialFishes = (): Fish[] => [
  {
    species: 'clown',
    x: 110,
    y: 41,
    vx: 26,
    vy: 0,
    dir: 1,
    facingFlip: 1,
    pitch: 0,
    targetX: 280,
    targetY: 42,
    swimPhase: 0.4,
    panic: 0,
    decisionTimer: 1.4,
    scale: 0.98,
    cruiseSpeed: 28,
  },
  {
    species: 'tang',
    x: 340,
    y: 43,
    vx: -28,
    vy: 0,
    dir: -1,
    facingFlip: -1,
    pitch: 0,
    targetX: 160,
    targetY: 40,
    swimPhase: 1.9,
    panic: 0,
    decisionTimer: 2.1,
    scale: 0.95,
    cruiseSpeed: 31,
  },
  {
    species: 'gold',
    x: 470,
    y: 42,
    vx: -22,
    vy: 0,
    dir: -1,
    facingFlip: -1,
    pitch: 0,
    targetX: 300,
    targetY: 44,
    swimPhase: 3.1,
    panic: 0,
    decisionTimer: 1.7,
    scale: 0.85,
    cruiseSpeed: 25,
  },
  {
    species: 'coral',
    x: 195,
    y: 45,
    vx: 24,
    vy: 0,
    dir: 1,
    facingFlip: 1,
    pitch: 0,
    targetX: 460,
    targetY: 41,
    swimPhase: 4.5,
    panic: 0,
    decisionTimer: 2.5,
    scale: 0.88,
    cruiseSpeed: 26,
  },
];

/**
 * Richly-shaded stylized miniature glass aquarium inside the liquid-glass navbar:
 * - Volumetric slanted sunbeams & curvature-focused floor caustics
 * - Undulating sandy seabed with mineral specks + 2 depth planes of shaded river rocks
 * - Distant hazy flora + lush foreground kelp, coral fans, tube corals & swaying anemones
 * - 4 anatomically-shaped 3D-shaded fishes with translucent rayed fins & scale glint
 * - Realistic-cartoon bottlenose dolphin with seabed shadow, splash crown & ballistic leaps
 */
export const LiquidWaterCanvas = forwardRef<LiquidWaterHandle>(function LiquidWaterCanvas(
  _props,
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<SimState>({
    heights: new Float32Array(NODE_COUNT),
    velocities: new Float32Array(NODE_COUNT),
    leftDeltas: new Float32Array(NODE_COUNT),
    rightDeltas: new Float32Array(NODE_COUNT),
    surfaceY: new Float32Array(NODE_COUNT),
    dipOffset: new Float32Array(NODE_COUNT),
    bubbles: [],
    droplets: [],
    crowns: [],
    fishes: createInitialFishes(),
    dolphin: {
      x: 260,
      y: 42,
      vx: 38,
      vy: 0,
      dir: 1,
      facingFlip: 1,
      pitch: 0,
      targetX: 450,
      targetY: 41,
      swimPhase: 0,
      panic: 0,
      decisionTimer: 1.8,
      jumpTimer: 2.8,
      jumpCooldown: 1.0,
      airborne: false,
    },
    pointerX: null,
    pointerY: null,
    dipLeft: null,
    dipRight: null,
    tilt: 0,
    tiltVel: 0,
    width: 612,
    height: 56,
  });

  const spawnBubbles = (normX: number, count: number, customY?: number) => {
    const { bubbles, width, height } = stateRef.current;
    if (bubbles.length >= MAX_BUBBLES) return;
    const room = Math.min(count, MAX_BUBBLES - bubbles.length);
    for (let b = 0; b < room; b++) {
      bubbles.push({
        x: Math.max(10, Math.min(width - 10, normX * width + (Math.random() - 0.5) * 24)),
        y: customY ?? height * (WATER_LEVEL + 0.14 + Math.random() * 0.3),
        vy: -(14 + Math.random() * 22),
        vx: (Math.random() - 0.5) * 14,
        r: 0.6 + Math.random() * 1.45,
        life: 0,
        maxLife: 0.8 + Math.random() * 1.15,
      });
    }
  };

  const spawnDroplets = (normX: number, count: number, biasVx = 0, power = 1) => {
    const { droplets, width, height, surfaceY } = stateRef.current;
    if (droplets.length >= MAX_DROPLETS) return;
    const idx = Math.max(0, Math.min(NODE_COUNT - 1, Math.round(normX * (NODE_COUNT - 1))));
    const baseY = surfaceY[idx] || height * WATER_LEVEL;
    const room = Math.min(count, MAX_DROPLETS - droplets.length);

    for (let i = 0; i < room; i++) {
      droplets.push({
        x: normX * width + (Math.random() - 0.5) * 14,
        y: baseY - 1.5,
        vx: biasVx * 35 + (Math.random() - 0.5) * 95 * power,
        vy: -(72 + Math.random() * 68) * power,
        r: 0.75 + Math.random() * 1.25,
      });
    }
  };

  const spawnCrown = (normX: number, size = 1) => {
    const { crowns, width, height, surfaceY } = stateRef.current;
    const idx = Math.max(0, Math.min(NODE_COUNT - 1, Math.round(normX * (NODE_COUNT - 1))));
    const baseY = surfaceY[idx] || height * WATER_LEVEL;
    crowns.push({
      x: normX * width,
      y: baseY,
      age: 0,
      maxAge: 0.42,
      size,
    });
    if (crowns.length > 6) crowns.shift();
  };

  const disturbArray = (
    vel: Float32Array,
    normX: number,
    strength: number,
    spread: number
  ) => {
    const center = Math.floor(Math.max(0.02, Math.min(0.98, normX)) * (NODE_COUNT - 1));
    for (let i = -spread; i <= spread; i++) {
      const idx = center + i;
      if (idx < 1 || idx >= NODE_COUNT - 1) continue;
      const falloff = Math.cos((i / (spread + 1)) * (Math.PI / 2));
      vel[idx] += strength * falloff;
    }
  };

  const launchDolphinJump = (direction?: number, speedBoost = 1) => {
    const s = stateRef.current;
    const d = s.dolphin;
    if (d.airborne || d.jumpCooldown > 0 || s.width < 120) return;

    let dir = direction ?? d.dir;
    if (d.x < s.width * 0.22) dir = 1;
    else if (d.x > s.width * 0.78) dir = -1;

    d.dir = dir;
    d.airborne = true;
    d.vx = dir * (98 + Math.random() * 36) * speedBoost;
    d.vy = -(122 + Math.random() * 20);
    d.jumpCooldown = 2.6;
    d.jumpTimer = 4.4 + Math.random() * 3.0;

    const nx = d.x / Math.max(1, s.width);
    disturbArray(s.velocities, nx, -2.9, 5);
    disturbArray(s.velocities, nx - dir * 0.03, 1.9, 4);
    spawnCrown(nx, 1.0);
    spawnDroplets(nx, 7, dir * 1.1, 0.95);
    spawnBubbles(nx, 4, d.y);
  };

  const startleCreaturesFrom = (px: number, py: number, intensity = 1) => {
    const s = stateRef.current;
    const d = s.dolphin;

    if (!d.airborne) {
      const dx = d.x - px;
      const dy = d.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist <= 135 || intensity >= 0.9) {
        const escapeDir = dx >= 0 ? 1 : -1;
        d.panic = Math.max(d.panic, Math.min(1, intensity));

        if (intensity >= 0.9 && d.jumpCooldown <= 0 && d.x > 64 && d.x < s.width - 64) {
          launchDolphinJump(escapeDir, 1.12);
        } else {
          d.targetX =
            escapeDir > 0
              ? Math.min(s.width - 42, Math.max(s.width * 0.65, d.x + 190 + Math.random() * 140))
              : Math.max(42, Math.min(s.width * 0.35, d.x - 190 - Math.random() * 140));
          d.targetY = Math.min(s.height - 9, Math.max(s.height * (WATER_LEVEL + 0.14), d.y + (Math.random() - 0.5) * 10));
          d.vx = escapeDir * (145 + Math.random() * 55) * intensity;
          d.vy = (dy >= 0 ? 14 : -14) * intensity;
          d.decisionTimer = 1.5 + Math.random() * 1.0;
          spawnBubbles(d.x / Math.max(1, s.width), 3, d.y);
          disturbArray(s.velocities, d.x / Math.max(1, s.width), -1.5 * intensity, 4);
        }
      }
    }

    for (let i = 0; i < s.fishes.length; i++) {
      const f = s.fishes[i];
      const dx = f.x - px;
      const dy = f.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist < 105) {
        const dir = dx >= 0 ? 1 : -1;
        f.panic = Math.max(f.panic, Math.min(1, intensity * ((105 - dist) / 70)));
        f.vx = dir * (95 + Math.random() * 55);
        f.vy = (Math.random() - 0.5) * 26;
        f.targetX = dir > 0
          ? Math.min(s.width - 24, f.x + 120 + Math.random() * 90)
          : Math.max(24, f.x - 120 - Math.random() * 90);
        f.decisionTimer = 1.1 + Math.random() * 0.9;
      }
    }
  };

  useImperativeHandle(ref, () => ({
    splash(normalizedX: number, strength: number, spread = 5) {
      const s = stateRef.current;
      const clamped = Math.max(0.03, Math.min(0.97, normalizedX));
      disturbArray(s.velocities, clamped, strength, spread);

      if (Math.abs(strength) >= 2.8) {
        disturbArray(s.velocities, clamped - 0.04, -strength * 0.32, 3);
        disturbArray(s.velocities, clamped + 0.04, -strength * 0.32, 3);
        spawnCrown(clamped, Math.min(1.2, Math.abs(strength) / 3.8));
      }
      if (Math.abs(strength) > 1.3) {
        spawnBubbles(clamped, Math.min(5, Math.floor(Math.abs(strength) / 0.85)));
      }
      if (Math.abs(strength) >= 3.0) {
        spawnDroplets(clamped, Math.min(6, Math.floor(Math.abs(strength) * 0.95)), 0, Math.min(1.25, Math.abs(strength) / 4));
        startleCreaturesFrom(clamped * s.width, s.height * WATER_LEVEL + 10, 1.0);
      }
    },

    wake(normalizedX: number, vxNorm: number, vyNorm: number) {
      const s = stateRef.current;
      const clamped = Math.max(0.03, Math.min(0.97, normalizedX));
      const speed = Math.min(5.2, Math.hypot(vxNorm, vyNorm));
      if (speed < 0.2) return;

      const pushDir = vxNorm >= 0 ? 1 : -1;
      const troughStrength = Math.max(0.6, Math.min(3.4, speed * 0.55));
      disturbArray(s.velocities, clamped, troughStrength * (vyNorm >= -0.2 ? 1 : -0.65), 4);
      disturbArray(s.velocities, clamped + pushDir * 0.042, -troughStrength * 0.68, 4);

      s.tiltVel += Math.max(-18, Math.min(18, vxNorm * 1.45));
      if (speed > 1.6) spawnBubbles(clamped, 1);
      if (speed > 3.2 && Math.random() < 0.45) {
        spawnDroplets(clamped + pushDir * 0.02, 2, pushDir * 1.4, 0.72);
      }
    },

    setPointer(normalizedX: number | null, normalizedY: number | null) {
      const s = stateRef.current;
      if (normalizedX === null || normalizedY === null) {
        s.pointerX = null;
        s.pointerY = null;
        return;
      }
      s.pointerX = normalizedX * s.width;
      s.pointerY = normalizedY * s.height;
      const dist = Math.hypot(s.dolphin.x - s.pointerX, s.dolphin.y - s.pointerY);
      if (dist < 68 && s.dolphin.panic < 0.35 && !s.dolphin.airborne) {
        startleCreaturesFrom(s.pointerX, s.pointerY, 0.95);
      }
    },

    setDipBox(leftNorm: number | null, rightNorm: number | null) {
      const s = stateRef.current;
      if (leftNorm === null || rightNorm === null) {
        if (s.dipLeft !== null && s.dipRight !== null) {
          const mid = (s.dipLeft + s.dipRight) * 0.5;
          disturbArray(s.velocities, mid, -2.1, 6);
        }
        s.dipLeft = null;
        s.dipRight = null;
        return;
      }
      const clampedL = Math.max(0.02, Math.min(0.96, leftNorm));
      const clampedR = Math.max(clampedL + 0.03, Math.min(0.98, rightNorm));
      const isNew = s.dipLeft === null || Math.abs(clampedL - s.dipLeft) > 0.035;
      s.dipLeft = clampedL;
      s.dipRight = clampedR;

      if (isNew) {
        const mid = (clampedL + clampedR) * 0.5;
        disturbArray(s.velocities, mid, 2.35, 5);
        disturbArray(s.velocities, clampedL - 0.028, -1.6, 3);
        disturbArray(s.velocities, clampedR + 0.028, -1.6, 3);
        spawnBubbles(mid, 2);

        const fx = s.dolphin.x / Math.max(1, s.width);
        if (!s.dolphin.airborne && fx > clampedL - 0.05 && fx < clampedR + 0.05) {
          startleCreaturesFrom(mid * s.width, s.height * WATER_LEVEL + 6, 0.72);
        }
      }
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = stateRef.current;

    let frontGrad: CanvasGradient | null = null;
    let sandGrad: CanvasGradient | null = null;
    let bottomBounce: CanvasGradient | null = null;

    const buildGradients = () => {
      const baseY = state.height * WATER_LEVEL;
      const fg = ctx.createLinearGradient(0, baseY - 10, 0, state.height);
      fg.addColorStop(0, 'rgba(182, 232, 255, 0.23)');
      fg.addColorStop(0.28, 'rgba(88, 178, 228, 0.18)');
      fg.addColorStop(0.72, 'rgba(32, 102, 152, 0.18)');
      fg.addColorStop(1, 'rgba(18, 64, 102, 0.27)');
      frontGrad = fg;

      const sg = ctx.createLinearGradient(0, state.height - 9, 0, state.height);
      sg.addColorStop(0, '#c2ad8a');
      sg.addColorStop(0.45, '#8f7b5d');
      sg.addColorStop(1, '#544634');
      sandGrad = sg;

      const bb = ctx.createLinearGradient(0, state.height - 12, 0, state.height);
      bb.addColorStop(0, 'rgba(255, 255, 255, 0)');
      bb.addColorStop(1, 'rgba(182, 234, 255, 0.2)');
      bottomBounce = bb;
    };

    const seedAmbientBubbles = () => {
      const { bubbles, width, height } = state;
      bubbles.length = 0;
      const sources = [0.08, 0.34, 0.715, 0.815, 0.935];
      for (let i = 0; i < 15; i++) {
        const fromPlant = i < 8;
        const u = fromPlant ? sources[i % sources.length] : Math.random();
        bubbles.push({
          x: u * width + (Math.random() - 0.5) * 14,
          y: height * (WATER_LEVEL + 0.14 + Math.random() * 0.36),
          vy: -(3.2 + Math.random() * 5.2),
          vx: (Math.random() - 0.5) * 4,
          r: 0.55 + Math.random() * 1.25,
          life: Math.random() * 3,
          maxLife: 2.8 + Math.random() * 3.4,
          ambient: true,
        });
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.width = rect.width;
      state.height = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildGradients();

      state.dolphin.x = Math.max(32, Math.min(state.width - 32, state.dolphin.x));
      if (!state.dolphin.airborne) {
        state.dolphin.y = Math.max(state.height * (WATER_LEVEL + 0.1), Math.min(state.height - 9, state.dolphin.y));
      }
      for (const f of state.fishes) {
        f.x = Math.max(20, Math.min(state.width - 20, f.x));
        f.y = Math.max(state.height * (WATER_LEVEL + 0.12), Math.min(state.height - 9, f.y));
      }
      if (state.bubbles.length === 0) seedAmbientBubbles();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let lastScrollY = window.scrollY;
    const onScroll = () => {
      if (prefersReduced) return;
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      const impulse = Math.max(-4.0, Math.min(4.0, dy * 0.06));
      if (Math.abs(impulse) < 0.05) return;
      state.tiltVel += impulse * 1.8;
      for (let i = 1; i < NODE_COUNT - 1; i++) {
        const bias = (i / (NODE_COUNT - 1)) * 2 - 1;
        state.velocities[i] += bias * impulse * 0.14;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextDropAt = 2.1;
    let nextSwellAt = 0.45;
    let inView = true;
    let disposed = false;

    const idxAt = (px: number) =>
      Math.max(0, Math.min(NODE_COUNT - 1, Math.round((px / Math.max(1, state.width)) * (NODE_COUNT - 1))));

    const updateDipProfile = (dt: number) => {
      const { dipOffset, dipLeft, dipRight } = state;
      const smooth = Math.min(1, dt * 11);
      const hasBox = dipLeft !== null && dipRight !== null;
      const inv = 1 / (NODE_COUNT - 1);

      for (let i = 0; i < NODE_COUNT; i++) {
        let target = 0;
        if (hasBox) {
          const u = i * inv;
          const mid = (dipLeft + dipRight) * 0.5;
          const halfW = (dipRight - dipLeft) * 0.5;
          const dist = Math.abs(u - mid);
          if (dist < halfW + 0.015) {
            const t = Math.max(0, Math.min(1, (halfW + 0.015 - dist) / 0.032));
            const smoothStep = t * t * (3 - 2 * t);
            target = smoothStep * 10.5;
          } else if (dist < halfW + 0.14) {
            const sideT = 1 - (dist - (halfW + 0.015)) / 0.125;
            target = -Math.sin(sideT * Math.PI) * 4.2;
          }
        }
        dipOffset[i] += (target - dipOffset[i]) * smooth;
      }
    };

    const updateSurfaceY = () => {
      const baseY = state.height * WATER_LEVEL;
      const { heights, surfaceY, dipOffset, tilt, leftDeltas } = state;
      const inv = 1 / (NODE_COUNT - 1);

      for (let i = 0; i < NODE_COUNT; i++) {
        const u = i * inv;
        const centered = u * 2 - 1;
        const leftWall = Math.exp(-u * 18);
        const rightWall = Math.exp(-(1 - u) * 18);
        const meniscus = -(leftWall + rightWall) * 2.4;

        const frontSwell =
          Math.sin(elapsed * 1.1 + u * Math.PI * 2.3) * 2.8 +
          Math.sin(elapsed * -1.65 + u * Math.PI * 4.0) * 1.25 +
          Math.sin(elapsed * 2.5 + u * Math.PI * 6.5) * 0.28;

        const rawY = baseY + heights[i] + frontSwell + centered * tilt + meniscus + dipOffset[i];
        leftDeltas[i] = Math.max(10, Math.min(state.height - 7, rawY));
      }

      // Gentle spatial smoothing so disturbed ripples stay silky and liquid-glass smooth
      surfaceY[0] = leftDeltas[0];
      surfaceY[NODE_COUNT - 1] = leftDeltas[NODE_COUNT - 1];
      for (let i = 1; i < NODE_COUNT - 1; i++) {
        surfaceY[i] = leftDeltas[i - 1] * 0.18 + leftDeltas[i] * 0.64 + leftDeltas[i + 1] * 0.18;
      }
    };

    const traceWaveBody = (arr: Float32Array) => {
      const { width, height } = state;
      const step = width / (NODE_COUNT - 1);
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, arr[0]);
      for (let i = 0; i < NODE_COUNT - 1; i++) {
        const x1 = i * step;
        const y1 = arr[i];
        const x2 = (i + 1) * step;
        const y2 = arr[i + 1];
        ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }
      ctx.lineTo(width, arr[NODE_COUNT - 1]);
      ctx.lineTo(width, height);
      ctx.closePath();
    };

    const coupleLayer = (
      h: Float32Array,
      v: Float32Array,
      lapH: Float32Array,
      lapV: Float32Array,
      factor: number
    ) => {
      // Sub-stepped 1D shallow-water wave equation with neighbor viscosity
      // Eliminates Nyquist sawtooth instability while preserving lush rolling swells
      const sub = Math.min(0.5, factor / WAVE_SUBSTEPS);
      for (let s = 0; s < WAVE_SUBSTEPS; s++) {
        for (let i = 0; i < NODE_COUNT; i++) {
          const prev = i === 0 ? 0 : i - 1;
          const next = i === NODE_COUNT - 1 ? NODE_COUNT - 1 : i + 1;
          lapH[i] = h[prev] - 2 * h[i] + h[next];
          lapV[i] = v[prev] - 2 * v[i] + v[next];
        }
        for (let i = 0; i < NODE_COUNT; i++) {
          const acc = -TENSION * h[i] + WAVE_SPEED * lapH[i] - DAMPING * v[i] + VISCOSITY * lapV[i];
          let nv = v[i] + acc * sub;
          if (nv > 3.2) nv = 3.2;
          else if (nv < -3.2) nv = -3.2;
          let nh = h[i] + nv * sub;
          if (nh > MAX_WAVE_HEIGHT) {
            nh = MAX_WAVE_HEIGHT;
            nv *= 0.4;
          } else if (nh < -MAX_WAVE_HEIGHT) {
            nh = -MAX_WAVE_HEIGHT;
            nv *= 0.4;
          }
          v[i] = nv;
          h[i] = nh;
        }
        // Reflective glass wall edges
        v[0] *= 0.88;
        v[NODE_COUNT - 1] *= 0.88;
      }
    };

    const stepFishes = (dt: number) => {
      const { fishes, width, height, surfaceY, pointerX, pointerY } = state;
      if (width < 88) return;

      for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i];
        f.panic = Math.max(0, f.panic - dt * 0.8);
        f.decisionTimer -= dt;

        if (f.decisionTimer <= 0) {
          f.targetX = 28 + Math.random() * Math.max(40, width - 56);
          const minY = (surfaceY[idxAt(f.targetX)] || height * WATER_LEVEL) + 6;
          const maxY = height - 9;
          f.targetY = minY + Math.random() * Math.max(2, maxY - minY);
          f.decisionTimer = 1.6 + Math.random() * 2.6;
        }

        let steerX = f.targetX - f.x;
        let steerY = f.targetY - f.y;

        if (pointerX !== null && pointerY !== null) {
          const dx = f.x - pointerX;
          const dy = f.y - pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist < 66) {
            const flee = ((66 - dist) / 66) * 200;
            steerX += (dx >= 0 ? 1 : -1) * flee;
            steerY += (dy / Math.max(10, dist)) * flee * 0.3;
            f.panic = Math.max(f.panic, (66 - dist) / 66);
          }
        }

        const maxSpeed = f.cruiseSpeed + f.panic * 92;
        const len = Math.hypot(steerX, steerY) || 1;
        const dvx = (steerX / len) * maxSpeed;
        const dvy = (steerY / len) * (maxSpeed * 0.35);

        const accel = f.panic > 0.2 ? 8.0 : 2.8;
        f.vx += (dvx - f.vx) * Math.min(1, dt * accel);
        f.vy += (dvy - f.vy) * Math.min(1, dt * accel);
        f.x += f.vx * dt;
        f.y += f.vy * dt;

        const padX = 22;
        if (f.x < padX) {
          f.x = padX;
          f.vx = Math.abs(f.vx) * 0.7;
          f.targetX = width * (0.45 + Math.random() * 0.4);
        } else if (f.x > width - padX) {
          f.x = width - padX;
          f.vx = -Math.abs(f.vx) * 0.7;
          f.targetX = width * (0.12 + Math.random() * 0.4);
        }

        const surfTop = (surfaceY[idxAt(f.x)] || height * WATER_LEVEL) + 5;
        const floorY = height - 8;
        if (f.y < surfTop) {
          f.y = surfTop;
          if (f.vy < 0) f.vy = Math.abs(f.vy) * 0.3;
        } else if (f.y > floorY) {
          f.y = floorY;
          if (f.vy > 0) f.vy = -Math.abs(f.vy) * 0.3;
        }

        if (Math.abs(f.vx) > 3) f.dir = f.vx >= 0 ? 1 : -1;
        f.facingFlip += (f.dir - f.facingFlip) * Math.min(1, dt * 10);
        f.pitch = Math.max(-0.28, Math.min(0.28, (f.vy / Math.max(20, Math.abs(f.vx) + 14)) * 0.55));
        f.swimPhase += dt * (6.2 + Math.hypot(f.vx, f.vy) * 0.14);
      }
    };

    const stepDolphin = (dt: number) => {
      const { dolphin: d, width, height, surfaceY, pointerX, pointerY } = state;
      if (width < 88) return;

      d.panic = Math.max(0, d.panic - dt * 0.65);
      d.jumpCooldown = Math.max(0, d.jumpCooldown - dt);

      if (d.airborne) {
        d.vy += DOLPHIN_GRAVITY * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        if (d.y < 10.5) {
          d.y = 10.5;
          if (d.vy < 0) d.vy = -d.vy * 0.22;
        }
        if (d.x < 26) {
          d.x = 26;
          d.vx = Math.abs(d.vx) * 0.72;
          d.dir = 1;
        } else if (d.x > width - 26) {
          d.x = width - 26;
          d.vx = -Math.abs(d.vx) * 0.72;
          d.dir = -1;
        }

        const desiredPitch = Math.atan2(d.vy, Math.max(28, Math.abs(d.vx)));
        d.pitch += (Math.max(-0.8, Math.min(0.86, desiredPitch)) - d.pitch) * Math.min(1, dt * 14);
        d.swimPhase += dt * 10.5;
        d.facingFlip += (d.dir - d.facingFlip) * Math.min(1, dt * 14);

        const surfY = surfaceY[idxAt(d.x)] || height * WATER_LEVEL;
        if (d.vy > 0 && d.y >= surfY + 3) {
          d.airborne = false;
          d.vy *= 0.42;
          d.vx *= 0.82;
          const nx = d.x / Math.max(1, width);
          disturbArray(state.velocities, nx, 3.8, 5);
          disturbArray(state.velocities, nx - d.dir * 0.036, -2.2, 4);
          disturbArray(state.velocities, nx + d.dir * 0.036, -2.2, 4);
          spawnCrown(nx, 1.15);
          spawnDroplets(nx, 8, -d.dir * 0.9, 1.08);
          spawnBubbles(nx, 6, d.y + 3);
        }
        return;
      }

      d.jumpTimer -= dt;
      if (d.jumpTimer <= 0 && d.jumpCooldown <= 0 && d.x > 64 && d.x < width - 64) {
        launchDolphinJump(d.dir, 1);
        return;
      }

      d.decisionTimer -= dt;
      if (d.decisionTimer <= 0) {
        d.targetX = 42 + Math.random() * Math.max(40, width - 84);
        const minY = (surfaceY[idxAt(d.targetX)] || height * WATER_LEVEL) + 6;
        const maxY = height - 9;
        d.targetY = minY + Math.random() * Math.max(2, maxY - minY);
        d.decisionTimer = 1.9 + Math.random() * 2.2;
      }

      let steerX = d.targetX - d.x;
      let steerY = d.targetY - d.y;
      if (pointerX !== null && pointerY !== null) {
        const dx = d.x - pointerX;
        const dy = d.y - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 82) {
          const flee = ((82 - dist) / 82) * 260;
          steerX += (dx >= 0 ? 1 : -1) * flee;
          steerY += (dy / Math.max(12, dist)) * flee * 0.32;
          d.panic = Math.max(d.panic, (82 - dist) / 82);
        }
      }

      const maxSpeed = 42 + d.panic * 125;
      const len = Math.hypot(steerX, steerY) || 1;
      const dvx = (steerX / len) * maxSpeed;
      const dvy = (steerY / len) * (maxSpeed * 0.4);

      const accel = d.panic > 0.2 ? 9.0 : 3.2;
      d.vx += (dvx - d.vx) * Math.min(1, dt * accel);
      d.vy += (dvy - d.vy) * Math.min(1, dt * accel * 0.9);
      d.x += d.vx * dt;
      d.y += d.vy * dt;

      const padX = 28;
      if (d.x < padX) {
        d.x = padX;
        d.vx = Math.abs(d.vx) * 0.72;
        d.targetX = width * (0.55 + Math.random() * 0.3);
      } else if (d.x > width - padX) {
        d.x = width - padX;
        d.vx = -Math.abs(d.vx) * 0.72;
        d.targetX = width * (0.15 + Math.random() * 0.3);
      }

      const surfTop = (surfaceY[idxAt(d.x)] || height * WATER_LEVEL) + 5.5;
      const floorY = height - 8;
      if (d.y < surfTop) {
        d.y = surfTop;
        if (d.vy < 0) d.vy = Math.abs(d.vy) * 0.3;
        disturbArray(state.velocities, d.x / width, 0.24, 2);
      } else if (d.y > floorY) {
        d.y = floorY;
        if (d.vy > 0) d.vy = -Math.abs(d.vy) * 0.3;
      }

      if (Math.abs(d.vx) > 5) d.dir = d.vx >= 0 ? 1 : -1;
      d.facingFlip += (d.dir - d.facingFlip) * Math.min(1, dt * 11);

      const desiredPitch = Math.max(-0.34, Math.min(0.34, (d.vy / Math.max(24, Math.abs(d.vx) + 18)) * 0.65));
      d.pitch += (desiredPitch - d.pitch) * Math.min(1, dt * 8);

      const speed = Math.hypot(d.vx, d.vy);
      d.swimPhase += dt * (5.8 + speed * 0.13);

      if (d.panic > 0.35 && Math.random() < 0.2) {
        spawnBubbles((d.x - d.dir * 10) / width, 1, d.y);
      }
    };

    const drawSeabed = () => {
      const { width, height } = state;
      // Gently undulating natural sand floor contour
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height - 5);
      for (let x = 0; x <= width; x += 28) {
        const u = x / Math.max(1, width);
        const dune = Math.sin(u * Math.PI * 5.2) * 1.9 + Math.cos(u * Math.PI * 9.0 + 0.8) * 0.8;
        ctx.lineTo(x, height - 5.2 + dune);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      if (sandGrad) {
        ctx.fillStyle = sandGrad;
        ctx.fill();
      }

      // Soft sunlit caustic sand shimmer edge
      ctx.beginPath();
      for (let x = 0; x <= width; x += 18) {
        const u = x / Math.max(1, width);
        const dune = Math.sin(u * Math.PI * 5.2) * 1.9 + Math.cos(u * Math.PI * 9.0 + 0.8) * 0.8;
        const y = height - 5.0 + dune;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(232, 248, 255, 0.24)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Fine mineral sand grains
      for (let i = 0; i < SAND_SPECKS.length; i++) {
        const s = SAND_SPECKS[i];
        ctx.fillStyle = s.warm
          ? `rgba(245, 228, 196, ${s.a})`
          : `rgba(54, 42, 30, ${s.a * 0.85})`;
        ctx.beginPath();
        ctx.arc(s.u * width, height - s.oy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawRockSet = (backLayer: boolean) => {
      const { width, height } = state;
      const list = ROCK_DEFS;

      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        if (Boolean(r.back) !== backLayer) continue;
        const x = r.u * width;
        const y = height - r.ry * (backLayer ? 0.52 : 0.44) - (backLayer ? 2.4 : 0.8);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r.rot);

        // Soft ambient contact shadow under foreground rocks
        if (!backLayer) {
          ctx.fillStyle = 'rgba(10, 18, 26, 0.35)';
          ctx.beginPath();
          ctx.ellipse(0, r.ry * 0.65, r.rx * 0.98, r.ry * 0.32, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Smooth 3-stop spherical river-stone shading
        const g = ctx.createLinearGradient(-r.rx * 0.25, -r.ry, r.rx * 0.25, r.ry);
        g.addColorStop(0, r.top);
        g.addColorStop(0.55, r.mid);
        g.addColorStop(1, r.bot);

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Moving underwater caustic light dapple on top face of rock
        const dappleX = Math.sin(elapsed * 1.8 + i * 1.7) * (r.rx * 0.18);
        ctx.fillStyle = backLayer ? 'rgba(180, 224, 245, 0.1)' : 'rgba(225, 246, 255, 0.24)';
        ctx.beginPath();
        ctx.ellipse(-r.rx * 0.15 + dappleX, -r.ry * 0.42, r.rx * 0.48, r.ry * 0.22, -0.08, 0, Math.PI * 2);
        ctx.fill();

        if (!backLayer) {
          ctx.strokeStyle = 'rgba(10, 18, 26, 0.38)';
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.restore();
      }
    };

    const drawPlantSet = (backLayer: boolean) => {
      const { width, height, tiltVel } = state;
      const current = Math.max(-6, Math.min(6, tiltVel * 0.4));

      for (let i = 0; i < PLANT_DEFS.length; i++) {
        const p = PLANT_DEFS[i];
        if (Boolean(p.back) !== backLayer) continue;
        const x = p.u * width;
        const baseY = height - (backLayer ? 3.5 : 2.5);
        const swayBase = Math.sin(elapsed * (backLayer ? 1.4 : 1.9) + p.phase) * (backLayer ? 2.6 : 4.0) + current * (backLayer ? 0.5 : 1);

        if (backLayer) ctx.globalAlpha = 0.56;

        if (p.kind === 'kelp' || p.kind === 'grass') {
          const isKelp = p.kind === 'kelp';
          for (let b = 0; b < p.blades; b++) {
            const ox = (b - (p.blades - 1) / 2) * (isKelp ? 3.8 : 2.5);
            const h = p.height * (0.72 + ((b * 13) % 5) * 0.08);
            const waveMid = swayBase * 0.38 + Math.sin(elapsed * 2.2 + p.phase + b) * 1.6;
            const waveTip = swayBase * (0.85 + b * 0.12) + p.lean * h + Math.sin(elapsed * 2.6 + p.phase + b) * 2.2;
            const tipX = x + ox + waveTip;
            const tipY = baseY - h;

            const grad = ctx.createLinearGradient(x + ox, baseY, tipX, tipY);
            grad.addColorStop(0, p.base);
            grad.addColorStop(0.55, p.mid);
            grad.addColorStop(1, p.tip);

            ctx.strokeStyle = grad;
            ctx.lineWidth = isKelp ? 2.5 : 1.45;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + ox, baseY);
            ctx.bezierCurveTo(
              x + ox + waveMid * 0.4,
              baseY - h * 0.34,
              x + ox + waveMid,
              baseY - h * 0.68,
              tipX,
              tipY
            );
            ctx.stroke();

            if (isKelp && !backLayer) {
              // Translucent sunlit leaf blades branching off stem
              const drawLeaf = (frac: number, side: number, size: number) => {
                const lx = x + ox + waveMid * frac + waveTip * (frac * 0.42);
                const ly = baseY - h * frac;
                ctx.save();
                ctx.translate(lx, ly);
                ctx.rotate(side * 0.58 + swayBase * 0.03);
                const lg = ctx.createLinearGradient(0, 0, side * size * 2.2, 0);
                lg.addColorStop(0, p.mid);
                lg.addColorStop(1, p.tip);
                ctx.fillStyle = lg;
                ctx.beginPath();
                ctx.ellipse(side * size, 0, size * 1.25, size * 0.5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              };
              drawLeaf(0.42, -1, 2.3);
              drawLeaf(0.64, 1, 2.2);
              drawLeaf(0.84, -1, 1.8);
            }
          }
        } else if (p.kind === 'coralFan') {
          const tipShift = swayBase * 0.38;
          ctx.lineCap = 'round';
          for (let b = 0; b < p.blades; b++) {
            const spread = (b - (p.blades - 1) / 2) * 0.28 + p.lean;
            const h = p.height * (0.78 + (b % 2) * 0.2);
            const tx = x + Math.sin(spread) * h + tipShift;
            const ty = baseY - Math.cos(spread) * h;

            const grad = ctx.createLinearGradient(x, baseY, tx, ty);
            grad.addColorStop(0, p.base);
            grad.addColorStop(0.55, p.mid);
            grad.addColorStop(1, p.tip);

            ctx.strokeStyle = grad;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(x, baseY);
            ctx.quadraticCurveTo(x + tipShift * 0.35, baseY - h * 0.45, tx, ty);
            ctx.stroke();

            // Subtle polyp fork bud
            ctx.fillStyle = p.tip;
            ctx.beginPath();
            ctx.arc(tx, ty, 1.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.beginPath();
            ctx.arc(tx - 0.45, ty - 0.45, 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (p.kind === 'anemone') {
          // Soft swaying sea-anemone tentacles with glowing pale tips
          for (let b = 0; b < p.blades; b++) {
            const spread = (b - (p.blades - 1) / 2) * 0.22;
            const h = p.height * (0.8 + (b % 3) * 0.12);
            const sway = Math.sin(elapsed * 2.5 + p.phase + b * 0.55) * 2.4 + current * 0.3;
            const tx = x + Math.sin(spread) * 11 + sway;
            const ty = baseY - Math.cos(spread) * h;
            const grad = ctx.createLinearGradient(x, baseY, tx, ty);
            grad.addColorStop(0, p.base);
            grad.addColorStop(0.7, p.mid);
            grad.addColorStop(1, p.tip);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.9;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + spread * 5, baseY);
            ctx.quadraticCurveTo(x + spread * 8 + sway * 0.4, baseY - h * 0.55, tx, ty);
            ctx.stroke();

            ctx.fillStyle = p.tip;
            ctx.beginPath();
            ctx.arc(tx, ty, 1.15, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Shaded cylindrical tube coral cluster with dark inner openings
          const tipShift = swayBase * 0.2;
          for (let b = 0; b < p.blades; b++) {
            const ox = (b - (p.blades - 1) / 2) * 4.3;
            const h = p.height * (b === 1 ? 1.05 : 0.72);
            const cx = x + ox + tipShift * 0.35;
            const tg = ctx.createLinearGradient(cx - 2.2, baseY - h, cx + 2.2, baseY - h);
            tg.addColorStop(0, p.tip);
            tg.addColorStop(0.45, p.mid);
            tg.addColorStop(1, p.base);
            ctx.fillStyle = tg;
            ctx.beginPath();
            ctx.roundRect(cx - 2.2, baseY - h, 4.4, h + 1, [3, 3, 1, 1]);
            ctx.fill();
            // Rim + dark hollow interior opening
            ctx.fillStyle = p.tip;
            ctx.beginPath();
            ctx.ellipse(cx, baseY - h + 0.5, 2.2, 1.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(22, 14, 18, 0.55)';
            ctx.beginPath();
            ctx.ellipse(cx, baseY - h + 0.65, 1.15, 0.6, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (backLayer) ctx.globalAlpha = 1;
      }
    };

    const drawFish = (f: Fish) => {
      const dir = Math.abs(f.facingFlip) < 0.08 ? (f.dir || 1) : f.facingFlip;
      const tailWag = Math.sin(f.swimPhase - 0.9) * (1.8 + f.panic * 2.0);
      const bodyWag = Math.sin(f.swimPhase) * 0.5;
      const pecFlutter = Math.sin(f.swimPhase * 1.15 + 0.5) * 0.32;

      const palette = {
        clown: { top: '#ff5d14', mid: '#ff8a3d', bot: '#ffe0c2', fin: '#ff964f', stripe: '#fffbf7' },
        tang: { top: '#1366d6', mid: '#2f95ff', bot: '#9cd0ff', fin: '#ffd23f', stripe: '#0c2345' },
        gold: { top: '#f08a0e', mid: '#ffbe33', bot: '#fff0ad', fin: '#ffd666', stripe: '#fff5d1' },
        coral: { top: '#d93870', mid: '#f76395', bot: '#ffd1e1', fin: '#ff99bc', stripe: '#fff2f7' },
      }[f.species];

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(dir * f.scale, f.scale);
      ctx.rotate(f.pitch);

      // Soft cast shadow when swimming close to seabed
      const distFloor = state.height - 6 - f.y;
      if (distFloor < 18) {
        const sAlpha = (1 - distFloor / 18) * 0.24;
        ctx.fillStyle = `rgba(8, 18, 28, ${sAlpha})`;
        ctx.beginPath();
        ctx.ellipse(0, Math.min(distFloor + 1, 10), 6.2, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Translucent rayed dorsal fin
      ctx.beginPath();
      ctx.moveTo(1.2, -3.1);
      ctx.quadraticCurveTo(-2.4, -6.4, -5.0, -2.9 + bodyWag * 0.3);
      ctx.closePath();
      ctx.fillStyle = palette.fin;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Translucent forked/fan tail fin with delicate rays
      ctx.beginPath();
      ctx.moveTo(-4.8, bodyWag * 0.4);
      ctx.quadraticCurveTo(-8.4, tailWag - 3.9, -10.8, tailWag - 3.4);
      ctx.quadraticCurveTo(-9.1, tailWag, -10.8, tailWag + 3.4);
      ctx.quadraticCurveTo(-8.4, tailWag + 3.9, -4.8, bodyWag * 0.4);
      ctx.closePath();
      ctx.fillStyle = palette.fin;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.moveTo(-5.8, bodyWag * 0.4);
      ctx.lineTo(-9.9, tailWag - 1.6);
      ctx.moveTo(-5.8, bodyWag * 0.4);
      ctx.lineTo(-9.9, tailWag + 1.6);
      ctx.stroke();

      // Realistic teardrop cartoon body with 3D cylindrical vertical shading
      const grad = ctx.createLinearGradient(0, -4.4, 0, 4.4);
      grad.addColorStop(0, palette.top);
      grad.addColorStop(0.48, palette.mid);
      grad.addColorStop(1, palette.bot);

      ctx.beginPath();
      ctx.moveTo(7.4, 0.1);
      ctx.bezierCurveTo(4.6, -4.4, -2.2, -4.4 + bodyWag * 0.25, -5.8, bodyWag * 0.4);
      ctx.bezierCurveTo(-2.2, 4.4 + bodyWag * 0.25, 4.6, 4.3, 7.4, 0.1);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Clip species stripes & sunlit caustic rim cleanly inside fish silhouette
      ctx.save();
      ctx.clip();
      if (f.species === 'clown') {
        ctx.fillStyle = palette.stripe;
        ctx.beginPath();
        ctx.ellipse(2.6, 0, 1.25, 4.6, -0.08, 0, Math.PI * 2);
        ctx.ellipse(-1.8, 0, 1.35, 4.6, 0.08, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.species === 'tang') {
        ctx.fillStyle = palette.stripe;
        ctx.beginPath();
        ctx.ellipse(-1.2, -1.6, 4.6, 1.4, 0.14, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.species === 'coral') {
        ctx.fillStyle = palette.stripe;
        ctx.beginPath();
        ctx.ellipse(-0.4, 0, 1.0, 4.5, 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle top underwater caustic shimmer highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.ellipse(1.2, -2.6, 4.2, 1.15, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Delicate clean outer ink contour
      ctx.strokeStyle = 'rgba(12, 22, 34, 0.46)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(7.4, 0.1);
      ctx.bezierCurveTo(4.6, -4.4, -2.2, -4.4 + bodyWag * 0.25, -5.8, bodyWag * 0.4);
      ctx.bezierCurveTo(-2.2, 4.4 + bodyWag * 0.25, 4.6, 4.3, 7.4, 0.1);
      ctx.closePath();
      ctx.stroke();

      // Fluttering translucent pectoral side fin
      ctx.save();
      ctx.translate(1.4, 1.1);
      ctx.rotate(0.45 + pecFlutter);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-1.4, 0.8, 2.0, 0.9, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Expressive glossy cartoon eye with subtle rim & sparkle
      ctx.beginPath();
      ctx.arc(4.2, -0.7, 1.28, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 22, 34, 0.42)';
      ctx.lineWidth = 0.35;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4.5, -0.7, 0.74, 0, Math.PI * 2);
      ctx.fillStyle = '#0d1522';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(4.74, -0.96, 0.28, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.restore();
    };

    /**
     * Pixar/Ghibli-quality realistic-cartoon bottlenose dolphin with 3D volumetric
     * countershading, dynamic seabed shadow, blowhole, wet sunlight rim (brighter when
     * leaping in air!), tucked pectoral flipper, and up/down fluke tail locomotion.
     */
    const drawDolphin = () => {
      const { dolphin: d, height, surfaceY } = state;
      const dir = Math.abs(d.facingFlip) < 0.08 ? (d.dir || 1) : d.facingFlip;
      const amp = d.airborne ? 1.55 : 2.35 + d.panic * 1.4;
      const peduncleY = Math.sin(d.swimPhase) * (amp * 0.45);
      const flukeY = Math.sin(d.swimPhase - 0.95) * amp;
      const flukeTilt = Math.cos(d.swimPhase - 0.95) * 0.38;

      // Dynamic shadow projected onto seabed directly beneath dolphin
      const surfHere = surfaceY[idxAt(d.x)] || height * WATER_LEVEL;
      const alt = Math.max(0, surfHere - d.y);
      const shadowScale = d.airborne ? Math.max(0.45, 1 - alt * 0.025) : 0.95;
      const shadowAlpha = d.airborne ? Math.max(0.08, 0.22 - alt * 0.008) : 0.2;
      ctx.fillStyle = `rgba(6, 16, 26, ${shadowAlpha})`;
      ctx.beginPath();
      ctx.ellipse(d.x, height - 4.2, 12.5 * shadowScale, 1.9 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(dir, 1);
      ctx.rotate(d.pitch);

      // Curved falcate dorsal fin with subtle highlight edge
      const finGrad = ctx.createLinearGradient(0, -10, -4, -3);
      finGrad.addColorStop(0, '#5a9dd4');
      finGrad.addColorStop(1, '#366ea1');
      ctx.beginPath();
      ctx.moveTo(1.2, -3.9);
      ctx.quadraticCurveTo(-2.4, -10.5, -5.8, -8.0);
      ctx.quadraticCurveTo(-3.9, -5.3, -4.6, -3.2 + peduncleY * 0.25);
      ctx.closePath();
      ctx.fillStyle = finGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 28, 46, 0.5)';
      ctx.lineWidth = 0.65;
      ctx.stroke();

      // Horizontal cetacean fluke tail
      ctx.save();
      ctx.translate(-12.9, flukeY);
      ctx.rotate(flukeTilt);
      const flGrad = ctx.createLinearGradient(1, -4, -5, 4);
      flGrad.addColorStop(0, '#62a4da');
      flGrad.addColorStop(1, '#3974a8');
      ctx.beginPath();
      ctx.moveTo(1.4, 0);
      ctx.quadraticCurveTo(-2.2, -4.1, -5.8, -4.8);
      ctx.quadraticCurveTo(-3.5, -1.4, -2.6, 0);
      ctx.quadraticCurveTo(-3.5, 1.4, -5.8, 4.6);
      ctx.quadraticCurveTo(-2.2, 3.9, 1.4, 0);
      ctx.closePath();
      ctx.fillStyle = flGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 28, 46, 0.48)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();

      // Volumetric 3D body shading
      const bodyGrad = ctx.createLinearGradient(5, -6.2, -6, 5.4);
      bodyGrad.addColorStop(0, '#78baf0');
      bodyGrad.addColorStop(0.35, '#4687bf');
      bodyGrad.addColorStop(0.62, '#2f6596');
      bodyGrad.addColorStop(0.76, '#c2e2f7');
      bodyGrad.addColorStop(1, '#f7fcff');

      ctx.beginPath();
      ctx.moveTo(15.6, 0.8);
      ctx.quadraticCurveTo(12.4, -0.4, 10.8, -1.0);
      ctx.quadraticCurveTo(8.5, -5.4, 3.4, -5.4);
      ctx.bezierCurveTo(-2.8, -5.4, -8.9, -2.8 + peduncleY * 0.5, -13.3, flukeY * 0.86);
      ctx.bezierCurveTo(-8.7, 2.0 + peduncleY * 0.5, -3.0, 4.4, 4.2, 3.9);
      ctx.quadraticCurveTo(9.3, 3.4, 11.2, 2.0);
      ctx.quadraticCurveTo(13.4, 1.9, 15.6, 0.8);
      ctx.closePath();
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Crisp pearly cream belly + subtle warm bounce reflection
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(11.0, 1.6);
      ctx.quadraticCurveTo(4.0, 4.2, -4.6, 2.4 + peduncleY * 0.2);
      ctx.quadraticCurveTo(2.4, 1.1, 9.5, 0.7);
      ctx.closePath();
      ctx.fillStyle = 'rgba(246, 252, 255, 0.88)';
      ctx.fill();

      // Soft sunlit rim band across upper melon & dorsal ridge
      ctx.beginPath();
      ctx.ellipse(2.6, -4.0, 7.6, 1.4, -0.05, 0, Math.PI * 2);
      ctx.fillStyle = d.airborne ? 'rgba(255, 255, 255, 0.58)' : 'rgba(215, 240, 255, 0.36)';
      ctx.fill();
      ctx.restore();

      // Clean soft outer ink contour
      ctx.beginPath();
      ctx.moveTo(15.6, 0.8);
      ctx.quadraticCurveTo(12.4, -0.4, 10.8, -1.0);
      ctx.quadraticCurveTo(8.5, -5.4, 3.4, -5.4);
      ctx.bezierCurveTo(-2.8, -5.4, -8.9, -2.8 + peduncleY * 0.5, -13.3, flukeY * 0.86);
      ctx.bezierCurveTo(-8.7, 2.0 + peduncleY * 0.5, -3.0, 4.4, 4.2, 3.9);
      ctx.quadraticCurveTo(9.3, 3.4, 11.2, 2.0);
      ctx.quadraticCurveTo(13.4, 1.9, 15.6, 0.8);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(12, 28, 46, 0.52)';
      ctx.lineWidth = 0.72;
      ctx.stroke();

      // Blowhole hint on top of melon
      ctx.beginPath();
      ctx.moveTo(6.1, -4.1);
      ctx.lineTo(7.1, -3.7);
      ctx.strokeStyle = 'rgba(18, 38, 60, 0.5)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      // Wet glossy specular streak (brighter when leaping in open air!)
      ctx.beginPath();
      ctx.moveTo(7.8, -2.6);
      ctx.quadraticCurveTo(2.0, -4.5, -5.4, -2.3 + peduncleY * 0.35);
      ctx.strokeStyle = d.airborne ? 'rgba(255, 255, 255, 0.96)' : 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = d.airborne ? 1.4 : 1.05;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Swept pectoral flipper (tucks back sleekly during breach jump!)
      ctx.beginPath();
      ctx.moveTo(4.8, 1.8);
      ctx.quadraticCurveTo(d.airborne ? 1.2 : 2.2, d.airborne ? 4.8 : 6.0, d.airborne ? -2.2 : -1.5, d.airborne ? 5.1 : 6.2);
      ctx.quadraticCurveTo(0.8, 3.6, 2.0, 2.0);
      ctx.closePath();
      ctx.fillStyle = '#3b75a8';
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 28, 46, 0.5)';
      ctx.lineWidth = 0.58;
      ctx.stroke();

      // Friendly bottlenose smile contour
      ctx.beginPath();
      ctx.moveTo(14.5, 1.05);
      ctx.quadraticCurveTo(11.6, 1.8, 9.7, 1.1);
      ctx.strokeStyle = 'rgba(20, 40, 62, 0.6)';
      ctx.lineWidth = 0.65;
      ctx.stroke();

      // Subtle warm rosy cheek hint
      ctx.beginPath();
      ctx.ellipse(8.9, 0.55, 1.15, 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 150, 162, 0.32)';
      ctx.fill();

      // Expressive glossy cartoon eye + catchlight
      ctx.beginPath();
      ctx.arc(8.3, -0.95, 1.32, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(8.55, -0.95, 0.85, 0, Math.PI * 2);
      ctx.fillStyle = '#0f1c2b';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(8.8, -1.25, 0.34, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.restore();
    };

    const drawSplashCrowns = () => {
      const { crowns } = state;
      for (let i = 0; i < crowns.length; i++) {
        const c = crowns[i];
        const t = c.age / c.maxAge;
        const alpha = Math.max(0, 1 - t);
        const spread = (8 + t * 22) * c.size;
        const peak = Math.sin(t * Math.PI) * 11 * c.size;
        ctx.strokeStyle = `rgba(235, 250, 255, ${alpha * 0.72})`;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';

        ctx.beginPath();
        ctx.moveTo(c.x - spread * 0.4, c.y + 1);
        ctx.quadraticCurveTo(c.x - spread * 0.85, c.y - peak, c.x - spread, c.y - peak * 0.75);
        ctx.moveTo(c.x + spread * 0.4, c.y + 1);
        ctx.quadraticCurveTo(c.x + spread * 0.85, c.y - peak, c.x + spread, c.y - peak * 0.75);
        ctx.stroke();
      }
    };

    const stepPhysics = (dt: number) => {
      const {
        heights,
        velocities,
        leftDeltas,
        rightDeltas,
        bubbles,
        droplets,
        crowns,
        surfaceY,
        width,
        height,
      } = state;
      const factor = dt * 60;

      updateDipProfile(dt);

      const tiltAcc = -14.5 * state.tilt - 2.6 * state.tiltVel;
      state.tiltVel += tiltAcc * dt;
      state.tilt += state.tiltVel * dt;
      if (state.tilt > 8) {
        state.tilt = 8;
        state.tiltVel *= -0.35;
      } else if (state.tilt < -8) {
        state.tilt = -8;
        state.tiltVel *= -0.35;
      }

      if (elapsed >= nextSwellAt) {
        const fromLeft = Math.sin(elapsed * 0.58) >= 0;
        disturbArray(velocities, fromLeft ? 0.1 : 0.9, fromLeft ? 1.25 : -1.25, 8);
        nextSwellAt = elapsed + 2.5;
      }

      if (elapsed >= nextDropAt) {
        const rx = 0.18 + Math.random() * 0.64;
        disturbArray(velocities, rx, 1.6 + Math.random() * 1.0, 4);
        spawnBubbles(rx, 2);
        nextDropAt = elapsed + 2.9 + Math.random() * 2.2;
      }

      coupleLayer(heights, velocities, leftDeltas, rightDeltas, factor);

      for (let i = crowns.length - 1; i >= 0; i--) {
        crowns[i].age += dt;
        if (crowns[i].age >= crowns[i].maxAge) crowns.splice(i, 1);
      }

      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.vy += DROP_GRAVITY * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        if (d.x < 8) {
          d.x = 8;
          d.vx = -d.vx * 0.55;
        } else if (d.x > width - 8) {
          d.x = width - 8;
          d.vx = -d.vx * 0.55;
        }
        if (d.y < 3) {
          d.y = 3;
          if (d.vy < 0) d.vy = -d.vy * 0.4;
        }

        const surfY = surfaceY[idxAt(d.x)] || height * WATER_LEVEL;
        if (d.vy > 0 && d.y >= surfY) {
          disturbArray(velocities, d.x / Math.max(1, width), Math.min(1.6, d.vy * 0.009), 2);
          droplets.splice(i, 1);
        } else if (d.y > height) {
          droplets.splice(i, 1);
        }
      }

      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.life += dt;
        const surfY = surfaceY[idxAt(b.x)] || height * WATER_LEVEL;

        if (b.riding) {
          b.rideTime = (b.rideTime ?? 0) + dt;
          b.y = surfY + b.r * 0.9;
          b.x += Math.sin(elapsed * 2.4 + i) * 5 * dt;
          if (b.rideTime > 0.55 || b.life >= b.maxLife) {
            if (b.ambient) {
              const sources = [0.08, 0.34, 0.715, 0.815, 0.935];
              const fromPlant = i < 8;
              b.x = (fromPlant ? sources[i % sources.length] : Math.random()) * width + (Math.random() - 0.5) * 12;
              b.y = height * (0.78 + Math.random() * 0.14);
              b.life = 0;
              b.riding = false;
              b.rideTime = 0;
            } else {
              bubbles.splice(i, 1);
            }
          }
          continue;
        }

        b.y += b.vy * dt;
        b.x += (b.vx + Math.sin(elapsed * 3.6 + i * 1.1) * 7.5 + state.tiltVel * 1.2) * dt;
        if (b.x < 10) b.x = 10;
        else if (b.x > width - 10) b.x = width - 10;

        if (b.y - b.r <= surfY + 1.2) {
          b.riding = true;
          b.rideTime = 0;
        } else if (b.life >= b.maxLife) {
          if (b.ambient) {
            b.x = Math.random() * width;
            b.y = height * (0.78 + Math.random() * 0.14);
            b.life = 0;
          } else {
            bubbles.splice(i, 1);
          }
        }
      }

      updateSurfaceY();
      stepFishes(dt);
      stepDolphin(dt);
    };

    const render = () => {
      const { width, height, bubbles, droplets, surfaceY, dolphin, fishes } = state;
      if (width === 0 || height === 0) return;

      ctx.clearRect(0, 0, width, height);
      const step = width / (NODE_COUNT - 1);

      // 1. Rich translucent crystal ocean-glass volume
      traceWaveBody(surfaceY);
      if (frontGrad) {
        ctx.fillStyle = frontGrad;
        ctx.fill();
      }

      ctx.save();
      ctx.clip();

      // 2. Soft slanted volumetric sunbeams / god-rays drifting from crests
      for (let i = 0; i < 6; i++) {
        const u = 0.08 + i * 0.17 + Math.sin(elapsed * 0.45 + i * 1.6) * 0.04;
        const rx = u * width;
        const rayW = 24 + (i % 2) * 14;
        const rg = ctx.createLinearGradient(rx, surfaceY[idxAt(rx)] || 24, rx + 18, height);
        rg.addColorStop(0, 'rgba(220, 245, 255, 0.095)');
        rg.addColorStop(0.55, 'rgba(165, 224, 255, 0.035)');
        rg.addColorStop(1, 'rgba(165, 224, 255, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(rx - rayW * 0.4, 0);
        ctx.lineTo(rx + rayW * 0.4, 0);
        ctx.lineTo(rx + rayW * 1.15 + 16, height);
        ctx.lineTo(rx - rayW * 0.3 + 16, height);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Curvature-focused caustic light ribbons
      for (let i = 3; i < NODE_COUNT - 3; i += 4) {
        const curvature = surfaceY[i - 3] - 2 * surfaceY[i] + surfaceY[i + 3];
        const intensity = Math.max(0, curvature * 0.042 + 0.012);
        if (intensity < 0.018) continue;
        const alpha = Math.min(0.1, intensity);
        const x = i * step;
        const sway = (surfaceY[i + 2] - surfaceY[i - 2]) * 1.4;
        ctx.fillStyle = `rgba(235, 248, 255, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(x - 5, surfaceY[i]);
        ctx.lineTo(x + 5, surfaceY[i]);
        ctx.lineTo(x + 11 + sway, height);
        ctx.lineTo(x - 2 + sway, height);
        ctx.closePath();
        ctx.fill();
      }

      // 4. Distant hazy reef depth plane (back flora + back stones)
      drawPlantSet(true);
      drawRockSet(true);

      // 5. Undulating sandy mineral seabed
      drawSeabed();

      // 6. Hero foreground flora (kelp, coral fans, tube corals, anemones)
      drawPlantSet(false);

      // 7. Glossy shaded foreground river rocks with caustic dapples
      drawRockSet(false);

      // 8. 4 richly-shaded cartoon fishes
      for (let i = 0; i < fishes.length; i++) {
        drawFish(fishes[i]);
      }

      // 9. Submerged dolphin + dynamic seabed shadow
      if (!dolphin.airborne) {
        drawDolphin();
      }

      // 10. Internal secondary liquid-glass refraction band under crest
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, surfaceY[0] + 2.6);
      for (let i = 0; i < NODE_COUNT - 1; i++) {
        const x1 = i * step;
        const y1 = surfaceY[i] + 2.6;
        const x2 = (i + 1) * step;
        const y2 = surfaceY[i + 1] + 2.6;
        ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }
      ctx.lineTo(width, surfaceY[NODE_COUNT - 1] + 2.6);
      ctx.strokeStyle = 'rgba(205, 236, 255, 0.1)';
      ctx.stroke();

      // 11. Smooth curved Fresnel meniscus rim with subtle slope glints
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, surfaceY[0] + 0.65);
      for (let i = 0; i < NODE_COUNT - 1; i++) {
        const x1 = i * step;
        const y1 = surfaceY[i] + 0.65;
        const x2 = (i + 1) * step;
        const y2 = surfaceY[i + 1] + 0.65;
        ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }
      ctx.lineTo(width, surfaceY[NODE_COUNT - 1] + 0.65);
      ctx.strokeStyle = 'rgba(240, 250, 255, 0.34)';
      ctx.stroke();

      for (let i = 1; i < NODE_COUNT - 2; i++) {
        const y1 = surfaceY[i];
        const y2 = surfaceY[i + 1];
        const slope = Math.abs(y2 - y1);
        if (slope < 0.14) continue;
        const glint = Math.min(0.45, slope * 0.34);
        const mx = (i + 0.5) * step;
        const my = (y1 + y2) * 0.5 + 0.65;
        ctx.beginPath();
        ctx.moveTo(i * step, y1 + 0.65);
        ctx.quadraticCurveTo(i * step, y1 + 0.65, mx, my);
        ctx.strokeStyle = `rgba(255, 255, 255, ${glint})`;
        ctx.stroke();
      }

      // 12. Soft bottom caustic light bounce
      if (bottomBounce) {
        ctx.fillStyle = bottomBounce;
        ctx.fillRect(0, height - 12, width, 12);
      }

      // 13. Rising oxygen pearls & surface-riding micro-bubbles
      ctx.lineWidth = 0.6;
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const fade = b.ambient
          ? Math.sin((b.life / b.maxLife) * Math.PI)
          : Math.max(0, 1 - b.life / b.maxLife);
        if (fade <= 0.02) continue;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(235, 248, 255, ${0.16 * fade})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * fade})`;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.25, b.r * 0.3), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * fade})`;
        ctx.fill();
      }

      ctx.restore();

      // 14. Foam splash crowns & leaping dolphin cleanly ABOVE waterline
      drawSplashCrowns();
      if (dolphin.airborne) {
        drawDolphin();
      }

      // 15. Airborne glistening splash droplets
      for (let i = 0; i < droplets.length; i++) {
        const d = droplets[i];
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(220, 244, 255, 0.56)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(d.x - d.r * 0.25, d.y - d.r * 0.25, Math.max(0.25, d.r * 0.36), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fill();
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const loop = (now: number) => {
      rafId = 0;
      if (disposed || !inView || document.hidden) return;
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;
      stepPhysics(dt);
      render();
      rafId = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (disposed || prefersReduced || rafId || !inView || document.hidden) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    };

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) startLoop();
        else stopLoop();
      },
      { threshold: 0 }
    );
    io.observe(canvas);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (prefersReduced) {
      updateSurfaceY();
      render();
    } else {
      for (let i = 0; i < NODE_COUNT; i++) {
        const u = i / (NODE_COUNT - 1);
        state.velocities[i] = Math.sin(u * Math.PI * 2.5) * 1.25;
      }
      startLoop();
    }

    return () => {
      disposed = true;
      stopLoop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full rounded-full z-0"
    />
  );
});
