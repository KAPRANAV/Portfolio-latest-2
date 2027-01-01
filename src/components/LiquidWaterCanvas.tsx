import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface LiquidWaterHandle {
  splash: (normalizedX: number, strength?: number, spread?: number) => void;
  wake: (normalizedX: number, vxNorm: number, vyNorm: number) => void;
  setPointer: (normalizedX: number | null, normalizedY: number | null) => void;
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

interface Plankton {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

type FishSpecies = 'clown' | 'tang' | 'gold' | 'coral' | 'neon';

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
  finPhase: number;
  bobPhase: number;
  panic: number;
  decisionTimer: number;
  nibbleTimer: number;
  scale: number;
  cruiseSpeed: number;
}

interface Crab {
  x: number;
  dir: number;
  speed: number;
  pauseTimer: number;
  walkPhase: number;
  panic: number;
}

interface Snail {
  u: number;
  dir: number;
  speed: number;
}

interface SeaTurtle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  facingFlip: number;
  flipperPhase: number;
  targetX: number;
  targetY: number;
  decisionTimer: number;
}

interface Baitfish {
  ox: number;
  oy: number;
  phase: number;
  size: number;
  shimmer: number;
}

interface BaitSchool {
  x: number;
  y: number;
  dir: number;
  speed: number;
  baseYFrac: number;
  scatter: number;
  members: Baitfish[];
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
  moss?: boolean;
  shape: number[];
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
  tone: 'light' | 'dark' | 'shell' | 'mineral';
}

interface SandPebble {
  u: number;
  oy: number;
  rx: number;
  ry: number;
  rot: number;
  top: string;
  bot: string;
}

interface AlgaeTuft {
  u: number;
  oy: number;
  rx: number;
  ry: number;
  strands: number;
  len: number;
  lean: number;
  phase: number;
  dark: string;
  mid: string;
  tip: string;
}

interface AlgaeStrand {
  u: number;
  oy: number;
  length: number;
  width: number;
  curl: number;
  phase: number;
  alpha: number;
  color: string;
  tipColor: string;
}

const NODE_COUNT = 120;
const TENSION = 0.026;
const DAMPING = 0.024;
const WAVE_SPEED = 0.54;
const VISCOSITY = 0.11;
const WAVE_SUBSTEPS = 4;
const MAX_WAVE_HEIGHT = 6.2;
const WATER_LEVEL = 0.54; // Deeper crystal-clear ocean slice inside the enlarged 64px pill
const MAX_BUBBLES = 50;
const MAX_DROPLETS = 28;
const DROP_GRAVITY = 385;
const DOLPHIN_GRAVITY = 245;

interface RippleRing {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  maxR: number;
}

interface SimState {
  heights: Float32Array;
  velocities: Float32Array;
  lapH: Float32Array;
  lapV: Float32Array;
  surfaceY: Float32Array;
  bubbles: Bubble[];
  droplets: Droplet[];
  crowns: SplashCrown[];
  rings: RippleRing[];
  plankton: Plankton[];
  fishes: Fish[];
  crab: Crab;
  snail: Snail;
  turtle: SeaTurtle;
  school: BaitSchool;
  dolphin: Dolphin;
  pointerX: number | null;
  pointerY: number | null;
  tilt: number;
  tiltVel: number;
  width: number;
  height: number;
}

// Deterministic organic stone bump ratios (no uniform ellipses)
const makeShape = (seed: number): number[] =>
  Array.from({ length: 8 }, (_, i) => 0.86 + (((seed * 19 + i * 37) % 24) / 100));

const ROCK_DEFS: Rock[] = [
  // Distant hazy oceanic basalt boulders
  { u: 0.12, rx: 16.5, ry: 5.8, top: '#3c5363', mid: '#293c4a', bot: '#1a2730', rot: -0.04, back: true, shape: makeShape(1) },
  { u: 0.31, rx: 14.2, ry: 5.1, top: '#435561', mid: '#2d3d48', bot: '#1b262e', rot: 0.03, back: true, shape: makeShape(2) },
  { u: 0.53, rx: 18.0, ry: 5.6, top: '#3d525c', mid: '#293b44', bot: '#19242b', rot: -0.02, back: true, shape: makeShape(3) },
  { u: 0.77, rx: 15.2, ry: 5.4, top: '#40515e', mid: '#2b3a45', bot: '#1a242c', rot: 0.04, back: true, shape: makeShape(4) },
  { u: 0.89, rx: 17.0, ry: 5.8, top: '#3a4d5b', mid: '#273844', bot: '#18222b', rot: -0.05, back: true, shape: makeShape(5) },

  // Foreground organic river stones & ocean reef rocks (scaled up for 64px pill)
  { u: 0.048, rx: 13.6, ry: 5.5, top: '#788b9c', mid: '#485968', bot: '#25303a', rot: -0.05, moss: true, shape: makeShape(7) },
  { u: 0.095, rx: 8.8, ry: 3.9, top: '#ac9785', mid: '#6e5c4f', bot: '#392f28', rot: 0.07, shape: makeShape(8) },
  { u: 0.175, rx: 11.2, ry: 4.1, top: '#6f9188', mid: '#3e5951', bot: '#1e2e29', rot: -0.03, moss: true, shape: makeShape(9) },
  { u: 0.255, rx: 7.8, ry: 3.3, top: '#8e9cad', mid: '#566575', bot: '#2a333d', rot: 0.04, shape: makeShape(10) },
  { u: 0.365, rx: 12.0, ry: 4.3, top: '#b88274', mid: '#7d4d42', bot: '#422620', rot: -0.04, shape: makeShape(11) },
  { u: 0.445, rx: 8.2, ry: 3.4, top: '#8295a6', mid: '#4c5c6b', bot: '#28313a', rot: 0.06, shape: makeShape(12) },
  { u: 0.575, rx: 11.0, ry: 4.0, top: '#9f8f82', mid: '#65584d', bot: '#342c26', rot: -0.04, shape: makeShape(13) },
  { u: 0.655, rx: 13.6, ry: 4.8, top: '#6f9081', mid: '#3b574c', bot: '#1c2b25', rot: 0.03, moss: true, shape: makeShape(14) },
  { u: 0.745, rx: 8.6, ry: 3.6, top: '#ba897d', mid: '#7d5349', bot: '#422923', rot: -0.03, shape: makeShape(15) },
  { u: 0.845, rx: 11.6, ry: 4.3, top: '#8195a8', mid: '#4c5d6e', bot: '#27313b', rot: 0.05, moss: true, shape: makeShape(16) },
  { u: 0.922, rx: 14.8, ry: 5.2, top: '#9e8c7f', mid: '#605349', bot: '#332b25', rot: -0.06, shape: makeShape(17) },
  { u: 0.968, rx: 8.8, ry: 4.0, top: '#738d9c', mid: '#425663', bot: '#222f37', rot: 0.04, shape: makeShape(18) },
];

// Lush ocean-realistic reef flora growing strictly up from the sandy seabed (scaled for 64px pill)
const PLANT_DEFS: Plant[] = [
  // Distant hazy pelagic kelp & seagrass depth plane
  { u: 0.042, kind: 'kelp', height: 20.5, base: '#123830', mid: '#1a4f42', tip: '#2c6f5b', phase: 0.9, lean: 0.08, blades: 3, back: true },
  { u: 0.165, kind: 'grass', height: 15.8, base: '#123b38', mid: '#1c5650', tip: '#367e75', phase: 2.2, lean: 0.05, blades: 4, back: true },
  { u: 0.285, kind: 'grass', height: 16.2, base: '#113a39', mid: '#1c5450', tip: '#337972', phase: 1.7, lean: -0.05, blades: 4, back: true },
  { u: 0.438, kind: 'kelp', height: 18.8, base: '#11362e', mid: '#1a4e41', tip: '#2e715b', phase: 0.6, lean: -0.04, blades: 2, back: true },
  { u: 0.55, kind: 'kelp', height: 19.6, base: '#11362e', mid: '#194d40', tip: '#2b6d58', phase: 2.5, lean: 0.06, blades: 3, back: true },
  { u: 0.678, kind: 'grass', height: 16.0, base: '#133b37', mid: '#1d544f', tip: '#357970', phase: 1.3, lean: 0.06, blades: 4, back: true },
  { u: 0.795, kind: 'grass', height: 16.8, base: '#123937', mid: '#1c524e', tip: '#34766e', phase: 0.4, lean: -0.07, blades: 4, back: true },
  { u: 0.912, kind: 'kelp', height: 19.2, base: '#123830', mid: '#1b5042', tip: '#2f725c', phase: 2.8, lean: -0.06, blades: 2, back: true },

  // Hero foreground ocean kelp forests, eelgrass beds, sea fans, anemones & sponges
  { u: 0.022, kind: 'grass', height: 15.2, base: '#154434', mid: '#266d4e', tip: '#64a87c', phase: 1.5, lean: 0.09, blades: 4 },
  { u: 0.078, kind: 'kelp', height: 21.0, base: '#163f2a', mid: '#2a6b3e', tip: '#6ca45c', phase: 0.2, lean: 0.09, blades: 3 },
  { u: 0.114, kind: 'grass', height: 14.5, base: '#164b3b', mid: '#2c7e60', tip: '#76ba92', phase: 2.9, lean: -0.04, blades: 4 },
  { u: 0.145, kind: 'coralFan', height: 13.0, base: '#6f2e2c', mid: '#b84f44', tip: '#e39a82', phase: 1.1, lean: -0.05, blades: 5 },
  { u: 0.188, kind: 'kelp', height: 17.5, base: '#16402c', mid: '#296b40', tip: '#6ba55f', phase: 0.8, lean: 0.05, blades: 2 },
  { u: 0.215, kind: 'grass', height: 15.0, base: '#164b3b', mid: '#2b7d60', tip: '#76b994', phase: 2.0, lean: 0.07, blades: 4 },
  { u: 0.252, kind: 'grass', height: 12.6, base: '#174939', mid: '#2a785c', tip: '#6fb38f', phase: 3.0, lean: -0.06, blades: 3 },
  { u: 0.308, kind: 'kelp', height: 16.5, base: '#16412d', mid: '#2b6f42', tip: '#6ea862', phase: 1.9, lean: 0.06, blades: 2 },
  { u: 0.34, kind: 'tubeCoral', height: 11.4, base: '#7d441b', mid: '#be7532', tip: '#e6b877', phase: 0.7, lean: 0.02, blades: 3 },
  { u: 0.386, kind: 'grass', height: 14.2, base: '#15473a', mid: '#28735b', tip: '#6ab091', phase: 0.3, lean: -0.05, blades: 4 },
  { u: 0.422, kind: 'anemone', height: 10.2, base: '#6e2e49', mid: '#b85678', tip: '#e5b0c2', phase: 1.8, lean: 0, blades: 7 },
  { u: 0.464, kind: 'kelp', height: 17.0, base: '#15422e', mid: '#276b41', tip: '#69a25e', phase: 2.6, lean: 0.04, blades: 2 },
  { u: 0.492, kind: 'grass', height: 13.4, base: '#15473e', mid: '#277363', tip: '#6cb3a3', phase: 2.8, lean: -0.05, blades: 4 },
  { u: 0.536, kind: 'coralFan', height: 11.8, base: '#683a26', mid: '#b0643b', tip: '#e0aa7e', phase: 0.9, lean: 0.04, blades: 4 },
  { u: 0.582, kind: 'grass', height: 14.4, base: '#164938', mid: '#2b7a5a', tip: '#71b68e', phase: 1.4, lean: -0.06, blades: 4 },
  { u: 0.618, kind: 'coralFan', height: 12.6, base: '#3d2d63', mid: '#6f559e', tip: '#b6a4d4', phase: 1.6, lean: 0.05, blades: 5 },
  { u: 0.678, kind: 'grass', height: 14.8, base: '#154638', mid: '#2a7659', tip: '#6fb38d', phase: 2.1, lean: 0.05, blades: 4 },
  { u: 0.715, kind: 'kelp', height: 19.6, base: '#153d28', mid: '#26653b', tip: '#659e55', phase: 3.1, lean: -0.08, blades: 3 },
  { u: 0.752, kind: 'grass', height: 13.2, base: '#164839', mid: '#29765a', tip: '#6eb28f', phase: 0.6, lean: 0.06, blades: 3 },
  { u: 0.818, kind: 'tubeCoral', height: 11.2, base: '#6e2f44', mid: '#b65a73', tip: '#dfa7b5', phase: 0.5, lean: -0.02, blades: 3 },
  { u: 0.854, kind: 'kelp', height: 17.8, base: '#15402b', mid: '#286a3f', tip: '#6ca45e', phase: 1.7, lean: -0.05, blades: 2 },
  { u: 0.882, kind: 'grass', height: 15.6, base: '#174f3c', mid: '#2d8262', tip: '#7bc098', phase: 2.4, lean: 0.07, blades: 5 },
  { u: 0.935, kind: 'kelp', height: 20.4, base: '#143c29', mid: '#28683c', tip: '#6ea85c', phase: 1.3, lean: -0.09, blades: 3 },
  { u: 0.972, kind: 'grass', height: 14.2, base: '#154534', mid: '#266e4f', tip: '#65a87c', phase: 2.7, lean: -0.08, blades: 4 },
];

// Fine oceanic sediment grit, basalt grains, mineral mica & crushed shell fragments
const SAND_SPECKS: SandSpeck[] = Array.from({ length: 84 }, (_, i) => ({
  u: ((i * 73.17) % 100) / 100,
  oy: 0.6 + ((i * 23.7) % 42) / 10,
  r: 0.35 + ((i * 17) % 10) * 0.048,
  a: 0.22 + ((i * 31) % 10) * 0.045,
  tone: i % 8 === 0 ? 'shell' : i % 5 === 0 ? 'mineral' : i % 3 === 0 ? 'dark' : 'light',
}));

// Rounded ocean pebbles & broken shell rubble embedded in seabed ripple troughs
const SAND_PEBBLES: SandPebble[] = [
  { u: 0.064, oy: 1.9, rx: 2.3, ry: 1.0, rot: 0.08, top: '#6d7c82', bot: '#28343b' },
  { u: 0.132, oy: 1.5, rx: 1.8, ry: 0.85, rot: -0.1, top: '#8e8a7d', bot: '#393730' },
  { u: 0.205, oy: 2.2, rx: 2.6, ry: 1.05, rot: 0.05, top: '#5a6e77', bot: '#1f2d34' },
  { u: 0.302, oy: 1.4, rx: 1.9, ry: 0.8, rot: -0.06, top: '#998f7f', bot: '#413b31' },
  { u: 0.398, oy: 1.8, rx: 2.2, ry: 0.9, rot: 0.12, top: '#737d82', bot: '#2b3338' },
  { u: 0.478, oy: 1.5, rx: 2.0, ry: 0.85, rot: -0.08, top: '#a39988', bot: '#463f34' },
  { u: 0.548, oy: 2.1, rx: 2.5, ry: 1.0, rot: 0.04, top: '#5d7179', bot: '#202e35' },
  { u: 0.625, oy: 1.6, rx: 1.8, ry: 0.8, rot: -0.11, top: '#8c8376', bot: '#38342d' },
  { u: 0.704, oy: 1.9, rx: 2.4, ry: 0.95, rot: 0.07, top: '#687980', bot: '#243138' },
  { u: 0.808, oy: 1.5, rx: 2.0, ry: 0.85, rot: -0.05, top: '#978e7f', bot: '#3e3930' },
  { u: 0.892, oy: 2.0, rx: 2.5, ry: 1.0, rot: 0.09, top: '#62747c', bot: '#223037' },
  { u: 0.954, oy: 1.6, rx: 1.9, ry: 0.82, rot: -0.08, top: '#868277', bot: '#34322b' },
];

const PLANT_NIBBLE_U = [0.078, 0.145, 0.422, 0.618, 0.715, 0.935];
const BUBBLE_SOURCES = [0.048, 0.078, 0.175, 0.34, 0.422, 0.655, 0.715, 0.818, 0.845, 0.935];

// Organic velvet algae cushions & micro-tufts hugging stones & glass base corners
const ALGAE_TUFTS: AlgaeTuft[] = [
  { u: 0.026, oy: 2.0, rx: 6.2, ry: 2.1, strands: 5, len: 5.2, lean: 0.35, phase: 0.3, dark: '#1e3e24', mid: '#386332', tip: '#769e56' },
  { u: 0.048, oy: 5.6, rx: 7.4, ry: 2.2, strands: 7, len: 4.8, lean: 0.18, phase: 1.1, dark: '#1f4427', mid: '#3f6e39', tip: '#7fa65a' },
  { u: 0.172, oy: 4.6, rx: 6.5, ry: 1.9, strands: 6, len: 4.6, lean: -0.14, phase: 2.0, dark: '#21472c', mid: '#3e6f3d', tip: '#79a45f' },
  { u: 0.362, oy: 4.8, rx: 5.2, ry: 1.6, strands: 5, len: 3.8, lean: 0.12, phase: 2.8, dark: '#234424', mid: '#456b34', tip: '#839d52' },
  { u: 0.575, oy: 4.1, rx: 5.0, ry: 1.5, strands: 4, len: 3.6, lean: -0.1, phase: 0.9, dark: '#204229', mid: '#3c673b', tip: '#759d58' },
  { u: 0.654, oy: 5.1, rx: 7.8, ry: 2.2, strands: 8, len: 5.0, lean: 0.16, phase: 1.6, dark: '#1d4026', mid: '#3a6939', tip: '#7ea55d' },
  { u: 0.844, oy: 4.8, rx: 6.8, ry: 2.0, strands: 7, len: 4.7, lean: -0.16, phase: 2.4, dark: '#1f4428', mid: '#3e6d3a', tip: '#80a85c' },
  { u: 0.922, oy: 5.2, rx: 6.2, ry: 1.8, strands: 6, len: 4.5, lean: -0.22, phase: 3.1, dark: '#213f22', mid: '#436932', tip: '#819d55' },
  { u: 0.972, oy: 2.2, rx: 5.8, ry: 2.0, strands: 5, len: 4.9, lean: -0.35, phase: 0.7, dark: '#1d3c23', mid: '#376131', tip: '#739a54' },
];

// Fine filamentous hair algae drifting gently in the current off stones & ocean floor
const ALGAE_STRANDS: AlgaeStrand[] = [
  { u: 0.032, oy: 3.0, length: 15.0, width: 0.72, curl: 3.4, phase: 0.2, alpha: 0.62, color: '#396634', tipColor: '#86ad62' },
  { u: 0.056, oy: 5.4, length: 12.6, width: 0.6, curl: 2.9, phase: 1.4, alpha: 0.56, color: '#426e38', tipColor: '#8fb46a' },
  { u: 0.072, oy: 4.0, length: 16.5, width: 0.66, curl: 3.8, phase: 2.1, alpha: 0.58, color: '#315c31', tipColor: '#7ca35c' },
  { u: 0.132, oy: 3.6, length: 11.4, width: 0.54, curl: 2.6, phase: 3.0, alpha: 0.52, color: '#3a6835', tipColor: '#84ab61' },
  { u: 0.168, oy: 4.5, length: 12.2, width: 0.56, curl: -2.8, phase: 0.8, alpha: 0.55, color: '#3f6c39', tipColor: '#8ab067' },
  { u: 0.184, oy: 3.8, length: 13.8, width: 0.52, curl: 3.1, phase: 1.9, alpha: 0.48, color: '#4a753d', tipColor: '#98ba70' },
  { u: 0.258, oy: 3.4, length: 10.6, width: 0.54, curl: 2.6, phase: 2.7, alpha: 0.46, color: '#3c6738', tipColor: '#83a860' },
  { u: 0.365, oy: 4.6, length: 12.0, width: 0.56, curl: -2.4, phase: 0.4, alpha: 0.5, color: '#3a6736', tipColor: '#86ad62' },
  { u: 0.448, oy: 3.6, length: 10.4, width: 0.5, curl: -2.5, phase: 1.2, alpha: 0.44, color: '#3d6938', tipColor: '#85a963' },
  { u: 0.568, oy: 4.2, length: 12.8, width: 0.58, curl: 2.8, phase: 2.4, alpha: 0.54, color: '#355f32', tipColor: '#80a85d' },
  { u: 0.642, oy: 5.0, length: 14.8, width: 0.66, curl: 3.3, phase: 0.5, alpha: 0.6, color: '#335d31', tipColor: '#7ea55d' },
  { u: 0.666, oy: 4.6, length: 12.8, width: 0.56, curl: -3.0, phase: 1.7, alpha: 0.52, color: '#44703b', tipColor: '#90b36b' },
  { u: 0.724, oy: 3.8, length: 15.6, width: 0.62, curl: -3.4, phase: 2.9, alpha: 0.54, color: '#2f5a2f', tipColor: '#78a059' },
  { u: 0.772, oy: 3.8, length: 11.2, width: 0.52, curl: 2.5, phase: 1.5, alpha: 0.5, color: '#3b6836', tipColor: '#83a860' },
  { u: 0.838, oy: 4.7, length: 12.8, width: 0.58, curl: 2.8, phase: 0.9, alpha: 0.56, color: '#3d6937', tipColor: '#86ad62' },
  { u: 0.858, oy: 3.9, length: 14.2, width: 0.54, curl: -3.2, phase: 2.2, alpha: 0.5, color: '#49733c', tipColor: '#92b66d' },
  { u: 0.938, oy: 4.3, length: 15.2, width: 0.66, curl: -3.7, phase: 1.1, alpha: 0.58, color: '#355f33', tipColor: '#7fa65d' },
  { u: 0.962, oy: 2.8, length: 13.6, width: 0.7, curl: -3.3, phase: 2.6, alpha: 0.62, color: '#3a6633', tipColor: '#88af64' },
];

const createInitialFishes = (): Fish[] => [
  {
    species: 'clown',
    x: 112,
    y: 44,
    vx: 24,
    vy: 0,
    dir: 1,
    facingFlip: 1,
    pitch: 0,
    targetX: 260,
    targetY: 45,
    swimPhase: 0.4,
    finPhase: 0.2,
    bobPhase: 0.1,
    panic: 0,
    decisionTimer: 1.4,
    nibbleTimer: 0,
    scale: 1.04,
    cruiseSpeed: 24,
  },
  {
    species: 'tang',
    x: 335,
    y: 45,
    vx: -26,
    vy: 0,
    dir: -1,
    facingFlip: -1,
    pitch: 0,
    targetX: 165,
    targetY: 44,
    swimPhase: 1.9,
    finPhase: 1.4,
    bobPhase: 1.7,
    panic: 0,
    decisionTimer: 2.1,
    nibbleTimer: 0,
    scale: 1.06,
    cruiseSpeed: 28,
  },
  {
    species: 'gold',
    x: 472,
    y: 45,
    vx: -20,
    vy: 0,
    dir: -1,
    facingFlip: -1,
    pitch: 0,
    targetX: 300,
    targetY: 46,
    swimPhase: 3.1,
    finPhase: 2.8,
    bobPhase: 2.6,
    panic: 0,
    decisionTimer: 1.7,
    nibbleTimer: 0,
    scale: 0.96,
    cruiseSpeed: 20,
  },
  {
    species: 'coral',
    x: 198,
    y: 46,
    vx: 22,
    vy: 0,
    dir: 1,
    facingFlip: 1,
    pitch: 0,
    targetX: 455,
    targetY: 44,
    swimPhase: 4.5,
    finPhase: 0.9,
    bobPhase: 3.9,
    panic: 0,
    decisionTimer: 2.5,
    nibbleTimer: 0,
    scale: 1.0,
    cruiseSpeed: 22,
  },
  {
    species: 'neon',
    x: 298,
    y: 43,
    vx: -28,
    vy: 0,
    dir: -1,
    facingFlip: -1,
    pitch: 0,
    targetX: 120,
    targetY: 44,
    swimPhase: 5.2,
    finPhase: 4.1,
    bobPhase: 5.0,
    panic: 0,
    decisionTimer: 1.5,
    nibbleTimer: 0,
    scale: 0.9,
    cruiseSpeed: 31,
  },
];

/**
 * Single-layer crystal-clear thick water aquarium inside the navbar pill:
 * - Strictly ONE unified wave contour with thick optical glass-aqua refraction & meniscus
 * - Sandy seabed with subtle floor caustics, organic river stones & natural algae/flora
 * - Rising oxygen pearls, subtle drifting plankton, 5 reef fish, crab, starfish, snail & dolphin
 */
export const LiquidWaterCanvas = forwardRef<LiquidWaterHandle>(function LiquidWaterCanvas(
  _props,
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<SimState>({
    heights: new Float32Array(NODE_COUNT),
    velocities: new Float32Array(NODE_COUNT),
    lapH: new Float32Array(NODE_COUNT),
    lapV: new Float32Array(NODE_COUNT),
    surfaceY: new Float32Array(NODE_COUNT),
    bubbles: [],
    droplets: [],
    crowns: [],
    rings: [],
    plankton: [],
    fishes: createInitialFishes(),
    crab: {
      x: 240,
      dir: 1,
      speed: 13,
      pauseTimer: 1.4,
      walkPhase: 0,
      panic: 0,
    },
    snail: {
      u: 0.648,
      dir: 1,
      speed: 0.0028,
    },
    turtle: {
      x: 410,
      y: 48,
      vx: -14,
      vy: 0,
      dir: -1,
      facingFlip: -1,
      flipperPhase: 0.4,
      targetX: 160,
      targetY: 47,
      decisionTimer: 3.4,
    },
    school: {
      x: 185,
      y: 41,
      dir: 1,
      speed: 27,
      baseYFrac: 0.67,
      scatter: 0,
      members: Array.from({ length: 9 }, (_, i) => ({
        ox: (i - 4) * 5.4 + Math.sin(i * 2.1) * 1.8,
        oy: ((i % 3) - 1) * 2.1 + Math.cos(i * 1.7) * 0.9,
        phase: i * 0.85,
        size: 0.84 + (i % 3) * 0.12,
        shimmer: i * 1.1,
      })),
    },
    dolphin: {
      x: 260,
      y: 46,
      vx: 38,
      vy: 0,
      dir: 1,
      facingFlip: 1,
      pitch: 0,
      targetX: 450,
      targetY: 45,
      swimPhase: 0,
      panic: 0,
      decisionTimer: 1.8,
      jumpTimer: 2.6,
      jumpCooldown: 1.0,
      airborne: false,
    },
    pointerX: null,
    pointerY: null,
    tilt: 0,
    tiltVel: 0,
    width: 708,
    height: 64,
  });

  const spawnBubbles = (normX: number, count: number, customY?: number) => {
    const { bubbles, width, height } = stateRef.current;
    if (bubbles.length >= MAX_BUBBLES) return;
    const room = Math.min(count, MAX_BUBBLES - bubbles.length);
    for (let b = 0; b < room; b++) {
      bubbles.push({
        x: Math.max(10, Math.min(width - 10, normX * width + (Math.random() - 0.5) * 18)),
        y: customY ?? height * (WATER_LEVEL + 0.1 + Math.random() * 0.2),
        vy: -(12 + Math.random() * 19),
        vx: (Math.random() - 0.5) * 12,
        r: 0.45 + Math.random() * 1.15,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.95,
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
        x: normX * width + (Math.random() - 0.5) * 12,
        y: baseY - 1.2,
        vx: biasVx * 32 + (Math.random() - 0.5) * 86 * power,
        vy: -(68 + Math.random() * 64) * power,
        r: 0.65 + Math.random() * 1.05,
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
      maxAge: 0.4,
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
    d.vx = dir * (98 + Math.random() * 34) * speedBoost;
    d.vy = -(128 + Math.random() * 18);
    d.jumpCooldown = 2.5;
    d.jumpTimer = 4.2 + Math.random() * 2.8;

    const nx = d.x / Math.max(1, s.width);
    disturbArray(s.velocities, nx, -2.6, 5);
    disturbArray(s.velocities, nx - dir * 0.032, 1.7, 4);
    spawnCrown(nx, 0.92);
    spawnDroplets(nx, 7, dir * 1.15, 0.95);
    spawnBubbles(nx, 5, d.y);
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
          launchDolphinJump(escapeDir, 1.1);
        } else {
          d.targetX =
            escapeDir > 0
              ? Math.min(s.width - 40, Math.max(s.width * 0.65, d.x + 185 + Math.random() * 130))
              : Math.max(40, Math.min(s.width * 0.35, d.x - 185 - Math.random() * 130));
          d.targetY = Math.min(s.height - 8, Math.max(s.height * (WATER_LEVEL + 0.1), d.y + (Math.random() - 0.5) * 6));
          d.vx = escapeDir * (142 + Math.random() * 52) * intensity;
          d.vy = (dy >= 0 ? 10 : -10) * intensity;
          d.decisionTimer = 1.5 + Math.random() * 1.0;
          spawnBubbles(d.x / Math.max(1, s.width), 3, d.y);
          disturbArray(s.velocities, d.x / Math.max(1, s.width), -1.3 * intensity, 4);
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
        f.nibbleTimer = 0;
        f.vx = dir * (95 + Math.random() * 52);
        f.vy = (Math.random() - 0.5) * 18;
        f.targetX = dir > 0
          ? Math.min(s.width - 22, f.x + 115 + Math.random() * 85)
          : Math.max(22, f.x - 115 - Math.random() * 85);
        f.decisionTimer = 1.1 + Math.random() * 0.8;
      }
    }

    const c = s.crab;
    if (Math.abs(c.x - px) < 75) {
      c.dir = c.x >= px ? 1 : -1;
      c.panic = Math.max(c.panic, intensity);
      c.pauseTimer = 0;
    }
  };

  useImperativeHandle(ref, () => ({
    splash(normalizedX: number, strength = 4.2, spread = 6) {
      const s = stateRef.current;
      const clamped = Math.max(0.03, Math.min(0.97, normalizedX));
      const px = clamped * s.width;
      const surfIdx = Math.max(0, Math.min(NODE_COUNT - 1, Math.round(clamped * (NODE_COUNT - 1))));
      const surfY = s.surfaceY[surfIdx] || s.height * WATER_LEVEL;

      // Primary downward plunge + flanking counter-crests for realistic multi-wave ripple
      disturbArray(s.velocities, clamped, strength * 0.95, spread);
      disturbArray(s.velocities, clamped - 0.045, -strength * 0.36, 4);
      disturbArray(s.velocities, clamped + 0.045, -strength * 0.36, 4);
      s.tiltVel += (clamped - 0.5) * 6.5;

      // Expanding underwater caustic ripple rings
      s.rings.push({ x: px, y: Math.min(s.height - 6, surfY + 4), age: 0, maxAge: 0.72, maxR: 26 });
      s.rings.push({ x: px, y: Math.min(s.height - 6, surfY + 4), age: -0.1, maxAge: 0.85, maxR: 38 });
      if (s.rings.length > 10) s.rings.splice(0, s.rings.length - 10);

      // Splash crown, clear flying droplets, oxygen bubble burst & lively wildlife reaction
      spawnCrown(clamped, 1.05);
      spawnDroplets(clamped, 8, 0, 1.02);
      spawnBubbles(clamped, 7, surfY + 3);
      startleCreaturesFrom(px, surfY + 8, 1.0);
      if (Math.hypot(s.school.x - px, s.school.y - surfY) < 96) {
        s.school.scatter = 1;
        s.school.dir = s.school.x >= px ? 1 : -1;
      }
    },

    wake(normalizedX: number, vxNorm: number, vyNorm: number) {
      const s = stateRef.current;
      const clamped = Math.max(0.03, Math.min(0.97, normalizedX));
      const speed = Math.min(5.0, Math.hypot(vxNorm, vyNorm));
      if (speed < 0.2) return;

      const pushDir = vxNorm >= 0 ? 1 : -1;
      const troughStrength = Math.max(0.5, Math.min(2.8, speed * 0.48));
      disturbArray(s.velocities, clamped, troughStrength * (vyNorm >= -0.2 ? 1 : -0.65), 4);
      disturbArray(s.velocities, clamped + pushDir * 0.042, -troughStrength * 0.65, 4);

      s.tiltVel += Math.max(-14, Math.min(14, vxNorm * 1.2));
      if (speed > 1.6) spawnBubbles(clamped, 1);
      if (speed > 3.2 && Math.random() < 0.45) {
        spawnDroplets(clamped + pushDir * 0.02, 2, pushDir * 1.3, 0.68);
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
      if (dist < 64 && s.dolphin.panic < 0.35 && !s.dolphin.airborne) {
        startleCreaturesFrom(s.pointerX, s.pointerY, 0.95);
      }
      if (Math.hypot(s.school.x - s.pointerX, s.school.y - s.pointerY) < 62) {
        s.school.scatter = 1;
        s.school.dir = s.school.x >= s.pointerX ? 1 : -1;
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

    let waterGrad: CanvasGradient | null = null;
    let meniscusRimGrad: CanvasGradient | null = null;
    let sandBackGrad: CanvasGradient | null = null;
    let sandGrad: CanvasGradient | null = null;
    let reefRidgeGrad: CanvasGradient | null = null;
    let leftWallRefGrad: CanvasGradient | null = null;
    let rightWallRefGrad: CanvasGradient | null = null;

    const buildGradients = () => {
      const baseY = state.height * WATER_LEVEL;
      // Single unified crystal-clear thick ocean water column
      const wg = ctx.createLinearGradient(0, baseY - 3, 0, state.height);
      wg.addColorStop(0, 'rgba(196, 244, 255, 0.165)');
      wg.addColorStop(0.22, 'rgba(84, 188, 224, 0.11)');
      wg.addColorStop(0.58, 'rgba(20, 106, 154, 0.14)');
      wg.addColorStop(0.86, 'rgba(8, 48, 86, 0.21)');
      wg.addColorStop(1, 'rgba(86, 186, 220, 0.24)');
      waterGrad = wg;

      // Crisp optical meniscus rim clinging to curved glass ends & serene across center
      const mg = ctx.createLinearGradient(0, 0, state.width, 0);
      mg.addColorStop(0, 'rgba(242, 253, 255, 0.72)');
      mg.addColorStop(0.08, 'rgba(212, 244, 255, 0.44)');
      mg.addColorStop(0.5, 'rgba(226, 248, 255, 0.38)');
      mg.addColorStop(0.92, 'rgba(212, 244, 255, 0.44)');
      mg.addColorStop(1, 'rgba(242, 253, 255, 0.72)');
      meniscusRimGrad = mg;

      // Cool pelagic silt & shadowed distant seafloor ridge (real underwater tone shift)
      const sbg = ctx.createLinearGradient(0, state.height - 9.5, 0, state.height);
      sbg.addColorStop(0, '#3e5964');
      sbg.addColorStop(0.52, '#243a46');
      sbg.addColorStop(1, '#10202b');
      sandBackGrad = sbg;

      // Foreground wet oceanic sand & mineral silt with cool blue-gray depth
      const sg = ctx.createLinearGradient(0, state.height - 7.8, 0, state.height);
      sg.addColorStop(0, '#8d9689');
      sg.addColorStop(0.32, '#5c6b69');
      sg.addColorStop(0.72, '#30434c');
      sg.addColorStop(1, '#14232c');
      sandGrad = sg;

      // Cached distant reef ridge & side-wall refraction gradients (zero per-frame alloc)
      const rg = ctx.createLinearGradient(0, state.height - 17, 0, state.height);
      rg.addColorStop(0, 'rgba(18, 60, 88, 0.28)');
      rg.addColorStop(1, 'rgba(8, 28, 46, 0.44)');
      reefRidgeGrad = rg;

      const lr = ctx.createLinearGradient(0, 0, 10, 0);
      lr.addColorStop(0, 'rgba(215, 246, 255, 0.22)');
      lr.addColorStop(1, 'rgba(215, 246, 255, 0)');
      leftWallRefGrad = lr;

      const rr = ctx.createLinearGradient(state.width - 10, 0, state.width, 0);
      rr.addColorStop(0, 'rgba(215, 246, 255, 0)');
      rr.addColorStop(1, 'rgba(215, 246, 255, 0.22)');
      rightWallRefGrad = rr;
    };

    const seedAmbientParticles = () => {
      const { bubbles, plankton, width, height } = state;
      bubbles.length = 0;
      for (let i = 0; i < 16; i++) {
        const fromFlora = i < 11;
        const u = fromFlora ? BUBBLE_SOURCES[i % BUBBLE_SOURCES.length] : Math.random();
        bubbles.push({
          x: u * width + (Math.random() - 0.5) * 10,
          y: height * (WATER_LEVEL + 0.1 + Math.random() * 0.2),
          vy: -(3.0 + Math.random() * 4.8),
          vx: (Math.random() - 0.5) * 3.2,
          r: 0.42 + Math.random() * 0.95,
          life: Math.random() * 2.5,
          maxLife: 2.2 + Math.random() * 2.8,
          ambient: true,
        });
      }

      plankton.length = 0;
      for (let i = 0; i < 20; i++) {
        plankton.push({
          x: Math.random() * width,
          y: height * (WATER_LEVEL + 0.05 + Math.random() * 0.22),
          vx: (Math.random() - 0.5) * 5.2,
          vy: (Math.random() - 0.5) * 1.8,
          r: 0.35 + Math.random() * 0.55,
          phase: Math.random() * Math.PI * 2,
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

      state.dolphin.x = Math.max(28, Math.min(state.width - 28, state.dolphin.x));
      if (!state.dolphin.airborne) {
        state.dolphin.y = Math.max(state.height * (WATER_LEVEL + 0.09), Math.min(state.height - 6.5, state.dolphin.y));
      }
      state.crab.x = Math.max(28, Math.min(state.width - 28, state.crab.x));
      state.turtle.x = Math.max(36, Math.min(state.width - 36, state.turtle.x));
      state.turtle.y = Math.max(state.height * (WATER_LEVEL + 0.16), Math.min(state.height - 9, state.turtle.y));
      state.school.x = Math.max(40, Math.min(state.width - 40, state.school.x));
      for (const f of state.fishes) {
        f.x = Math.max(18, Math.min(state.width - 18, f.x));
        f.y = Math.max(state.height * (WATER_LEVEL + 0.1), Math.min(state.height - 6.5, f.y));
      }
      if (state.bubbles.length === 0) seedAmbientParticles();
    };

    resize();

    let lastScrollY = window.scrollY;
    const onScroll = () => {
      if (prefersReduced) return;
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      const impulse = Math.max(-3.2, Math.min(3.2, dy * 0.05));
      if (Math.abs(impulse) < 0.05) return;
      state.tiltVel += impulse * 1.45;
      for (let i = 1; i < NODE_COUNT - 1; i++) {
        const bias = (i / (NODE_COUNT - 1)) * 2 - 1;
        state.velocities[i] += bias * impulse * 0.11;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextDropAt = 2.0;
    let nextSwellAt = 0.5;
    let inView = true;
    let disposed = false;

    const idxAt = (px: number) =>
      Math.max(0, Math.min(NODE_COUNT - 1, Math.round((px / Math.max(1, state.width)) * (NODE_COUNT - 1))));

    const updateSurfaceY = () => {
      const baseY = state.height * WATER_LEVEL;
      const { heights, surfaceY, tilt, lapH } = state;
      const inv = 1 / (NODE_COUNT - 1);

      for (let i = 0; i < NODE_COUNT; i++) {
        const u = i * inv;
        const centered = u * 2 - 1;
        // Surface tension curves slightly higher at the rounded glass ends
        const leftWall = Math.exp(-u * 15);
        const rightWall = Math.exp(-(1 - u) * 15);
        const meniscus = -(leftWall + rightWall) * 2.9;

        const swell =
          Math.sin(elapsed * 1.15 + u * Math.PI * 2.4) * 1.35 +
          Math.sin(elapsed * -1.7 + u * Math.PI * 4.1) * 0.6 +
          Math.sin(elapsed * 2.6 + u * Math.PI * 6.8) * 0.16;

        const rawY = baseY + heights[i] + swell + centered * tilt + meniscus;
        lapH[i] = Math.max(state.height * 0.42, Math.min(state.height - 6.5, rawY));
      }

      surfaceY[0] = lapH[0];
      surfaceY[NODE_COUNT - 1] = lapH[NODE_COUNT - 1];
      for (let i = 1; i < NODE_COUNT - 1; i++) {
        surfaceY[i] = lapH[i - 1] * 0.18 + lapH[i] * 0.64 + lapH[i + 1] * 0.18;
      }
    };

    const traceSurfaceCurve = (arr: Float32Array, moveToStart: boolean) => {
      const step = state.width / (NODE_COUNT - 1);
      if (moveToStart) ctx.moveTo(0, arr[0]);
      else ctx.lineTo(0, arr[0]);
      for (let i = 0; i < NODE_COUNT - 1; i++) {
        const x1 = i * step;
        const y1 = arr[i];
        const x2 = (i + 1) * step;
        const y2 = arr[i + 1];
        ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }
      ctx.lineTo(state.width, arr[NODE_COUNT - 1]);
    };

    const traceWaveBody = (arr: Float32Array) => {
      ctx.beginPath();
      ctx.moveTo(0, state.height);
      traceSurfaceCurve(arr, false);
      ctx.lineTo(state.width, state.height);
      ctx.closePath();
    };

    const coupleLayer = (
      h: Float32Array,
      v: Float32Array,
      lapH: Float32Array,
      lapV: Float32Array,
      factor: number
    ) => {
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
          if (nv > 2.9) nv = 2.9;
          else if (nv < -2.9) nv = -2.9;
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
        v[0] *= 0.88;
        v[NODE_COUNT - 1] *= 0.88;
      }
    };

    const stepFishes = (dt: number) => {
      const { fishes, width, height, surfaceY, pointerX, pointerY } = state;
      if (width < 88) return;

      for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i];
        f.panic = Math.max(0, f.panic - dt * 0.78);
        f.decisionTimer -= dt;
        f.bobPhase += dt * (2.2 + (i % 3) * 0.35);

        // Calm hover & peck stop beside kelp/coral (head tilts gently downward, fast pectoral hover)
        if (f.nibbleTimer > 0 && f.panic < 0.22) {
          f.nibbleTimer -= dt;
          f.vx *= 0.88;
          f.vy *= 0.86;
          f.y += Math.sin(f.bobPhase * 1.4) * dt * 2.4;
          f.pitch += (0.16 + Math.sin(f.bobPhase * 3.8) * 0.06 - f.pitch) * Math.min(1, dt * 7);
          f.swimPhase += dt * 4.2;
          f.finPhase += dt * 11.5;
          if (Math.random() < dt * 1.35) {
            spawnBubbles((f.x + f.dir * 5) / width, 1, f.y - 1);
          }
          continue;
        }

        if (f.decisionTimer <= 0) {
          const nibble = Math.random() < 0.24;
          if (nibble) {
            const pu = PLANT_NIBBLE_U[Math.floor(Math.random() * PLANT_NIBBLE_U.length)];
            f.targetX = pu * width + (Math.random() > 0.5 ? 8 : -8);
            f.targetY = height - 7 - Math.random() * 5.5;
            f.nibbleTimer = 0.9 + Math.random() * 1.2;
          } else {
            f.targetX = 26 + Math.random() * Math.max(40, width - 52);
            const minY = (surfaceY[idxAt(f.targetX)] || height * WATER_LEVEL) + 4.8;
            const maxY = height - 6.8;
            f.targetY = minY + Math.random() * Math.max(2, maxY - minY);
          }
          f.decisionTimer = 1.6 + Math.random() * 2.5;
        }

        let steerX = f.targetX - f.x;
        let steerY = f.targetY - f.y + Math.sin(f.bobPhase) * 2.6;

        // Soft loose schooling cohesion between tang & neon tetra
        if (f.species === 'tang' || f.species === 'neon') {
          const mate = fishes.find(
            (other) => other !== f && (other.species === 'tang' || other.species === 'neon')
          );
          if (mate) {
            const mdx = mate.x - f.x;
            const mdy = mate.y - f.y;
            const mdist = Math.hypot(mdx, mdy);
            if (mdist > 34 && mdist < 150) {
              steerX += mdx * 0.2;
              steerY += mdy * 0.14;
            } else if (mdist > 0 && mdist < 20) {
              steerX -= mdx * 0.9;
              steerY -= mdy * 0.65;
            }
          }
        }

        // Gentle organic separation from the swimming dolphin
        const { dolphin } = state;
        if (!dolphin.airborne) {
          const ddx = f.x - dolphin.x;
          const ddy = f.y - dolphin.y;
          const ddist = Math.hypot(ddx, ddy);
          if (ddist > 0 && ddist < 38) {
            const push = ((38 - ddist) / 38) * 115;
            steerX += (ddx / ddist) * push;
            steerY += (ddy / ddist) * push * 0.35;
          }
        }

        // Startle & dart from nearby pointer
        if (pointerX !== null && pointerY !== null) {
          const dx = f.x - pointerX;
          const dy = f.y - pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist < 64) {
            const flee = ((64 - dist) / 64) * 205;
            steerX += (dx >= 0 ? 1 : -1) * flee;
            steerY += (dy / Math.max(10, dist)) * flee * 0.26;
            f.panic = Math.max(f.panic, (64 - dist) / 64);
          }
        }

        // Natural burst-and-glide swimming cadence (subtle surge on each tail beat)
        const kick = Math.max(0, Math.sin(f.swimPhase * 0.5));
        const burst = f.panic > 0.2 ? 1.0 : 0.78 + kick * kick * 0.44;
        const maxSpeed = (f.cruiseSpeed + f.panic * 92) * burst;
        const len = Math.hypot(steerX, steerY) || 1;
        const dvx = (steerX / len) * maxSpeed;
        const dvy = (steerY / len) * (maxSpeed * 0.3);

        const accel = f.panic > 0.2 ? 8.6 : 3.1;
        f.vx += (dvx - f.vx) * Math.min(1, dt * accel);
        f.vy += (dvy - f.vy) * Math.min(1, dt * accel);
        f.x += f.vx * dt;
        f.y += f.vy * dt;

        const padX = 22;
        if (f.x < padX) {
          f.x = padX;
          f.vx = Math.abs(f.vx) * 0.72;
          f.targetX = width * (0.45 + Math.random() * 0.4);
        } else if (f.x > width - padX) {
          f.x = width - padX;
          f.vx = -Math.abs(f.vx) * 0.72;
          f.targetX = width * (0.12 + Math.random() * 0.4);
        }

        const surfTop = (surfaceY[idxAt(f.x)] || height * WATER_LEVEL) + 4.4;
        const floorY = height - 6.2;
        if (f.y < surfTop) {
          f.y = surfTop;
          if (f.vy < 0) f.vy = Math.abs(f.vy) * 0.24;
        } else if (f.y > floorY) {
          f.y = floorY;
          if (f.vy > 0) f.vy = -Math.abs(f.vy) * 0.24;
        }

        if (Math.abs(f.vx) > 2.5) f.dir = f.vx >= 0 ? 1 : -1;
        // Smooth 3D body yaw turn banking
        f.facingFlip += (f.dir - f.facingFlip) * Math.min(1, dt * 8.5);
        const desiredPitch = Math.max(
          -0.26,
          Math.min(0.26, (f.vy / Math.max(18, Math.abs(f.vx) + 14)) * 0.48)
        );
        f.pitch += (desiredPitch - f.pitch) * Math.min(1, dt * 8);

        const speed = Math.hypot(f.vx, f.vy);
        f.swimPhase += dt * (6.2 + speed * 0.16 + f.panic * 6.0);
        f.finPhase += dt * (f.panic > 0.2 ? 4.2 : 8.5 + (speed < 10 ? 3.5 : 0));
      }
    };

    const stepBottomCritters = (dt: number) => {
      const { crab, snail, width } = state;
      if (width < 100) return;

      crab.panic = Math.max(0, crab.panic - dt * 0.7);
      if (crab.pauseTimer > 0 && crab.panic < 0.2) {
        crab.pauseTimer -= dt;
      } else {
        crab.x += crab.dir * (crab.speed + crab.panic * 28) * dt;
        crab.walkPhase += dt * (9.5 + crab.panic * 12);
        if (crab.x < 34) {
          crab.x = 34;
          crab.dir = 1;
        } else if (crab.x > width - 34) {
          crab.x = width - 34;
          crab.dir = -1;
        } else if (crab.panic < 0.15 && Math.random() < dt * 0.38) {
          crab.pauseTimer = 1.0 + Math.random() * 2.2;
          if (Math.random() < 0.45) crab.dir *= -1;
        }
      }

      snail.u += snail.dir * snail.speed * dt;
      if (snail.u > 0.672) {
        snail.u = 0.672;
        snail.dir = -1;
      } else if (snail.u < 0.635) {
        snail.u = 0.635;
        snail.dir = 1;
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

        // Subtle trailing mist droplets off tail fluke while soaring
        if (Math.random() < dt * 16 && state.droplets.length < MAX_DROPLETS) {
          state.droplets.push({
            x: d.x - d.dir * 10,
            y: d.y + 1,
            vx: -d.vx * 0.1 + (Math.random() - 0.5) * 14,
            vy: 10 + Math.random() * 18,
            r: 0.45 + Math.random() * 0.55,
          });
        }

        if (d.y < 10) {
          d.y = 10;
          if (d.vy < 0) d.vy = -d.vy * 0.2;
        }
        if (d.x < 24) {
          d.x = 24;
          d.vx = Math.abs(d.vx) * 0.72;
          d.dir = 1;
        } else if (d.x > width - 24) {
          d.x = width - 24;
          d.vx = -Math.abs(d.vx) * 0.72;
          d.dir = -1;
        }

        const desiredPitch = Math.atan2(d.vy, Math.max(28, Math.abs(d.vx)));
        d.pitch += (Math.max(-0.8, Math.min(0.84, desiredPitch)) - d.pitch) * Math.min(1, dt * 14);
        d.swimPhase += dt * 11;
        d.facingFlip += (d.dir - d.facingFlip) * Math.min(1, dt * 14);

        const surfY = surfaceY[idxAt(d.x)] || height * WATER_LEVEL;
        if (d.vy > 0 && d.y >= surfY + 2) {
          d.airborne = false;
          d.vy *= 0.36;
          d.vx *= 0.8;
          const nx = d.x / Math.max(1, width);
          disturbArray(state.velocities, nx, 3.2, 5);
          disturbArray(state.velocities, nx - d.dir * 0.036, -1.9, 4);
          disturbArray(state.velocities, nx + d.dir * 0.036, -1.9, 4);
          spawnCrown(nx, 1.05);
          spawnDroplets(nx, 7, -d.dir * 0.85, 0.98);
          spawnBubbles(nx, 6, d.y + 2);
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
        d.targetX = 40 + Math.random() * Math.max(40, width - 80);
        const minY = (surfaceY[idxAt(d.targetX)] || height * WATER_LEVEL) + 4.5;
        const maxY = height - 6.5;
        d.targetY = minY + Math.random() * Math.max(1.5, maxY - minY);
        d.decisionTimer = 1.9 + Math.random() * 2.2;
      }

      let steerX = d.targetX - d.x;
      let steerY = d.targetY - d.y;
      if (pointerX !== null && pointerY !== null) {
        const dx = d.x - pointerX;
        const dy = d.y - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 78) {
          const flee = ((78 - dist) / 78) * 245;
          steerX += (dx >= 0 ? 1 : -1) * flee;
          steerY += (dy / Math.max(12, dist)) * flee * 0.25;
          d.panic = Math.max(d.panic, (78 - dist) / 78);
        }
      }

      const maxSpeed = 40 + d.panic * 120;
      const len = Math.hypot(steerX, steerY) || 1;
      const dvx = (steerX / len) * maxSpeed;
      const dvy = (steerY / len) * (maxSpeed * 0.34);

      const accel = d.panic > 0.2 ? 9.0 : 3.2;
      d.vx += (dvx - d.vx) * Math.min(1, dt * accel);
      d.vy += (dvy - d.vy) * Math.min(1, dt * accel * 0.9);
      d.x += d.vx * dt;
      d.y += d.vy * dt;

      const padX = 26;
      if (d.x < padX) {
        d.x = padX;
        d.vx = Math.abs(d.vx) * 0.72;
        d.targetX = width * (0.55 + Math.random() * 0.3);
      } else if (d.x > width - padX) {
        d.x = width - padX;
        d.vx = -Math.abs(d.vx) * 0.72;
        d.targetX = width * (0.15 + Math.random() * 0.3);
      }

      const surfTop = (surfaceY[idxAt(d.x)] || height * WATER_LEVEL) + 4.2;
      const floorY = height - 6;
      if (d.y < surfTop) {
        d.y = surfTop;
        if (d.vy < 0) d.vy = Math.abs(d.vy) * 0.25;
        disturbArray(state.velocities, d.x / width, 0.18, 2);
      } else if (d.y > floorY) {
        d.y = floorY;
        if (d.vy > 0) d.vy = -Math.abs(d.vy) * 0.25;
      }

      if (Math.abs(d.vx) > 5) d.dir = d.vx >= 0 ? 1 : -1;
      d.facingFlip += (d.dir - d.facingFlip) * Math.min(1, dt * 11);

      const desiredPitch = Math.max(-0.28, Math.min(0.28, (d.vy / Math.max(24, Math.abs(d.vx) + 18)) * 0.55));
      d.pitch += (desiredPitch - d.pitch) * Math.min(1, dt * 8);

      const speed = Math.hypot(d.vx, d.vy);
      d.swimPhase += dt * (6.0 + speed * 0.13);

      // Periodic tiny blowhole bubble puff
      if (Math.random() < dt * (d.panic > 0.3 ? 3.5 : 0.7)) {
        spawnBubbles((d.x + d.dir * 5) / width, 1, d.y - 2);
      }
    };

    const drawSeabed = () => {
      const { width, height } = state;

      // 1. Distant pelagic silt ridge fading naturally into deeper blue water
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 22) {
        const u = x / Math.max(1, width);
        const dune = Math.sin(u * Math.PI * 4.6 + 1.0) * 1.9 + Math.cos(u * Math.PI * 9.4) * 0.75;
        ctx.lineTo(x, height - 7.0 + dune);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      if (sandBackGrad) {
        ctx.fillStyle = sandBackGrad;
        ctx.fill();
      }

      // 2. Sculpted foreground ocean floor with asymmetric current-formed sand ripples
      const traceRippleContour = (offsetY: number) => {
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 14) {
          const u = x / Math.max(1, width);
          const ridge =
            Math.sin(u * Math.PI * 6.8) * 1.45 +
            Math.sin(u * Math.PI * 13.6 + 0.55) * 0.52 +
            Math.cos(u * Math.PI * 22.0) * 0.22;
          ctx.lineTo(x, height - offsetY + ridge);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
      };

      traceRippleContour(4.9);
      if (sandGrad) {
        ctx.fillStyle = sandGrad;
        ctx.fill();
      }

      // Clip interior shading, ripple troughs, pebbles, caustic net & sediment grit
      ctx.save();
      traceRippleContour(4.9);
      ctx.clip();

      // Current-sculpted ripple crests (lit) & troughs (cool blue-slate shadows)
      const rippleCount = 12;
      for (let i = 0; i < rippleCount; i++) {
        const rx = ((i + 0.35) / rippleCount) * width;
        const rw = width / rippleCount * 0.62;
        const ry = height - 2.9 + (i % 2) * 0.85;

        // Shadowed cool trough behind each ripple
        ctx.fillStyle = 'rgba(12, 28, 38, 0.36)';
        ctx.beginPath();
        ctx.ellipse(rx + rw * 0.3, ry + 0.9, rw * 0.68, 1.05, -0.06, 0, Math.PI * 2);
        ctx.fill();

        // Sunlit wet mineral ridge along top edge
        ctx.fillStyle = 'rgba(182, 198, 186, 0.22)';
        ctx.beginPath();
        ctx.ellipse(rx, ry - 0.55, rw * 0.52, 0.62, -0.04, 0, Math.PI * 2);
        ctx.fill();
      }

      // Interlocking organic caustic light ribbons shimmering gently on ocean floor
      ctx.strokeStyle = 'rgba(162, 232, 246, 0.14)';
      ctx.lineWidth = 0.85;
      for (let i = 0; i < 8; i++) {
        const cx = ((i + 0.5) / 8 + Math.sin(elapsed * 0.48 + i * 1.4) * 0.025) * width;
        const cw = 18 + Math.sin(elapsed * 0.85 + i * 2.1) * 5;
        ctx.beginPath();
        ctx.ellipse(cx, height - 2.8 + Math.sin(i * 2.1) * 0.8, cw, 1.45, -0.08, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Warm-cool rounded sea pebbles half-buried inside sand ripple troughs
      for (let i = 0; i < SAND_PEBBLES.length; i++) {
        const p = SAND_PEBBLES[i];
        const px = p.u * width;
        const py = height - p.oy;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(6, 16, 24, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, p.ry * 0.55, p.rx * 1.05, p.ry * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.top;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.bot;
        ctx.beginPath();
        ctx.ellipse(0, p.ry * 0.25, p.rx * 0.9, p.ry * 0.65, 0, 0, Math.PI);
        ctx.fill();
        ctx.restore();
      }

      // Fine basalt grains, crushed coral grit, mica flecks & shell fragments
      for (let i = 0; i < SAND_SPECKS.length; i++) {
        const s = SAND_SPECKS[i];
        ctx.fillStyle =
          s.tone === 'shell'
            ? `rgba(232, 236, 224, ${Math.min(0.62, s.a * 1.25)})`
            : s.tone === 'mineral'
              ? `rgba(148, 198, 206, ${s.a * 0.85})`
              : s.tone === 'light'
                ? `rgba(196, 198, 182, ${s.a * 0.78})`
                : `rgba(14, 24, 32, ${s.a * 0.95})`;
        ctx.beginPath();
        ctx.arc(s.u * width, height - s.oy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Subtle mineral lip highlighting the sand-to-water horizon line
      ctx.beginPath();
      for (let x = 0; x <= width; x += 14) {
        const u = x / Math.max(1, width);
        const ridge =
          Math.sin(u * Math.PI * 6.8) * 1.45 +
          Math.sin(u * Math.PI * 13.6 + 0.55) * 0.52 +
          Math.cos(u * Math.PI * 22.0) * 0.22;
        const y = height - 4.9 + ridge;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(182, 214, 212, 0.26)';
      ctx.lineWidth = 0.75;
      ctx.stroke();
    };

    const drawAlgaeCorners = () => {
      const { width, height } = state;
      // Faint natural biofilm/diatom clusters settling inside bottom-left & bottom-right glass corners
      const patches = [
        { x: width * 0.014, y: height - 5.5, rx: 14, ry: 7.5, c: 'rgba(54, 92, 46, 0.24)' },
        { x: width * 0.038, y: height - 2.8, rx: 18, ry: 4.5, c: 'rgba(66, 98, 48, 0.20)' },
        { x: width * 0.986, y: height - 5.5, rx: 14, ry: 7.5, c: 'rgba(54, 92, 46, 0.24)' },
        { x: width * 0.962, y: height - 2.8, rx: 18, ry: 4.5, c: 'rgba(66, 98, 48, 0.20)' },
      ];
      for (let i = 0; i < patches.length; i++) {
        const p = patches[i];
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.rx);
        g.addColorStop(0, p.c);
        g.addColorStop(1, 'rgba(38, 72, 34, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawWaterAlgae = () => {
      const { width, height, tiltVel } = state;
      const current = Math.max(-4.5, Math.min(4.5, tiltVel * 0.34));
      ctx.lineCap = 'round';

      // Soft organic algae tufts & moss cushions hugging rock shoulders
      for (let i = 0; i < ALGAE_TUFTS.length; i++) {
        const t = ALGAE_TUFTS[i];
        const cx = t.u * width;
        const cy = height - t.oy;
        const sway = Math.sin(elapsed * 1.45 + t.phase) * 1.4 + current * 0.45;

        const cg = ctx.createRadialGradient(cx - t.rx * 0.15, cy - t.ry * 0.25, 0.4, cx, cy, t.rx);
        cg.addColorStop(0, t.mid);
        cg.addColorStop(0.65, t.dark);
        cg.addColorStop(1, 'rgba(26, 52, 28, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, t.rx, t.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let s = 0; s < t.strands; s++) {
          const frac = t.strands > 1 ? s / (t.strands - 1) - 0.5 : 0;
          const ox = frac * t.rx * 1.25;
          const len = t.len * (0.72 + ((s * 7) % 5) * 0.11);
          const localSway = sway + Math.sin(elapsed * 2.1 + t.phase + s * 0.8) * 1.0;
          const tx = cx + ox + t.lean * len + localSway;
          const ty = cy - len;

          const sg = ctx.createLinearGradient(cx + ox, cy, tx, ty);
          sg.addColorStop(0, t.dark);
          sg.addColorStop(0.55, t.mid);
          sg.addColorStop(1, t.tip);

          ctx.strokeStyle = sg;
          ctx.lineWidth = 0.55 + (s % 2) * 0.22;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(cx + ox, cy + 0.3);
          ctx.quadraticCurveTo(cx + ox + localSway * 0.35, cy - len * 0.55, tx, ty);
          ctx.stroke();
        }
      }

      // Slender trailing filamentous hair algae drifting smoothly with water flow
      for (let i = 0; i < ALGAE_STRANDS.length; i++) {
        const a = ALGAE_STRANDS[i];
        const bx = a.u * width;
        const by = height - a.oy;
        const wave1 = Math.sin(elapsed * 1.5 + a.phase) * 2.4 + current * 0.65;
        const wave2 = Math.sin(elapsed * 2.0 + a.phase + 1.1) * 3.1 + current * 0.95;
        const tipX = bx + a.curl + wave2;
        const tipY = Math.max(height * WATER_LEVEL + 3.2, by - a.length);

        const g = ctx.createLinearGradient(bx, by, tipX, tipY);
        g.addColorStop(0, a.color);
        g.addColorStop(1, a.tipColor);

        ctx.strokeStyle = g;
        ctx.lineWidth = a.width;
        ctx.globalAlpha = a.alpha;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.bezierCurveTo(
          bx + wave1 * 0.45,
          by - a.length * 0.35,
          bx + a.curl * 0.65 + wave1,
          by - a.length * 0.7,
          tipX,
          tipY
        );
        ctx.stroke();

        // Delicate tiny branching hair wisp on longer strands
        if (a.length > 10.8) {
          const mx = bx + a.curl * 0.45 + wave1 * 0.7;
          const my = by - a.length * 0.58;
          ctx.lineWidth = a.width * 0.68;
          ctx.globalAlpha = a.alpha * 0.78;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.quadraticCurveTo(mx + (a.curl >= 0 ? 1.8 : -1.8), my - 1.6, mx + (a.curl >= 0 ? 2.8 : -2.8) + wave2 * 0.3, my - 3.2);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
    };

    const drawOceanLightShafts = () => {
      const { width, height } = state;
      const topY = height * WATER_LEVEL - 2;
      const rays = [
        { u: 0.16, w: 32, slant: 14, phase: 0.4, a: 0.042 },
        { u: 0.41, w: 42, slant: 18, phase: 1.8, a: 0.036 },
        { u: 0.67, w: 36, slant: 15, phase: 3.1, a: 0.04 },
        { u: 0.87, w: 28, slant: 12, phase: 4.5, a: 0.03 },
      ];
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i];
        const x = (r.u + Math.sin(elapsed * 0.22 + r.phase) * 0.018) * width;
        const g = ctx.createLinearGradient(x, topY, x + r.slant, height);
        g.addColorStop(0, `rgba(188, 242, 255, ${r.a})`);
        g.addColorStop(0.55, `rgba(120, 212, 240, ${r.a * 0.45})`);
        g.addColorStop(1, 'rgba(60, 160, 200, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - r.w * 0.42, topY);
        ctx.lineTo(x + r.w * 0.42, topY);
        ctx.lineTo(x + r.slant + r.w * 0.72, height);
        ctx.lineTo(x + r.slant - r.w * 0.72, height);
        ctx.closePath();
        ctx.fill();
      }
    };

    const drawSeashellsAndBrainCoral = () => {
      const { width, height } = state;

      // Weathered spiral conch / nautilus shell nestled in ocean sand
      const cx = width * 0.275;
      const cy = height - 4.1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.14);
      ctx.fillStyle = 'rgba(6, 16, 24, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 4.4, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      const ng = ctx.createRadialGradient(-0.8, -0.8, 0.3, 0, 0, 4.2);
      ng.addColorStop(0, '#f2e4ce');
      ng.addColorStop(0.55, '#c79e7a');
      ng.addColorStop(1, '#6f4c38');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.1, 2.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(78, 46, 28, 0.5)';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.arc(-0.9, -0.1, 1.5, -0.4, Math.PI * 1.45);
      ctx.moveTo(0.4, -2.0);
      ctx.quadraticCurveTo(1.2, 0, 0.2, 2.0);
      ctx.moveTo(2.0, -1.6);
      ctx.quadraticCurveTo(2.6, 0, 1.9, 1.6);
      ctx.stroke();
      ctx.restore();

      // Half-buried ribbed ocean scallop shell
      const sx = width * 0.506;
      const sy = height - 3.6;
      ctx.save();
      ctx.translate(sx, sy);
      const sg = ctx.createLinearGradient(0, -3.2, 0, 1.5);
      sg.addColorStop(0, '#ede5da');
      sg.addColorStop(0.65, '#bba998');
      sg.addColorStop(1, '#6f6256');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0.4, 3.3, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(76, 62, 50, 0.46)';
      ctx.lineWidth = 0.36;
      for (let r = -2; r <= 2; r++) {
        ctx.beginPath();
        ctx.moveTo(0, 0.5);
        ctx.lineTo(r * 1.25, -2.5 + Math.abs(r) * 0.35);
        ctx.stroke();
      }
      ctx.restore();

      // Textured domed ocean brain coral on the seabed
      const bx = width * 0.785;
      const by = height - 3.1;
      ctx.save();
      ctx.translate(bx, by);
      const bg = ctx.createRadialGradient(-1.2, -2.6, 0.6, 0, -0.5, 6.2);
      bg.addColorStop(0, '#c6be8d');
      bg.addColorStop(0.55, '#898856');
      bg.addColorStop(1, '#44462c');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 3.8, 0, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(38, 42, 24, 0.55)';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.moveTo(-4.2, -0.9);
      ctx.quadraticCurveTo(-2.4, -2.1, -0.8, -0.9);
      ctx.quadraticCurveTo(0.8, -2.4, 2.4, -1.0);
      ctx.quadraticCurveTo(3.8, -1.8, 4.6, -0.6);
      ctx.moveTo(-2.8, -2.2);
      ctx.quadraticCurveTo(-0.5, -3.1, 1.8, -2.2);
      ctx.stroke();
      ctx.restore();
    };

    const stepOceanLife = (dt: number) => {
      const { turtle: t, school: sc, width, height, surfaceY } = state;
      if (width < 110) return;

      // Calm gliding green sea turtle cruising smoothly across mid-lower reef
      t.decisionTimer -= dt;
      if (t.decisionTimer <= 0) {
        t.targetX = 54 + Math.random() * Math.max(60, width - 108);
        const minY = (surfaceY[idxAt(t.targetX)] || height * WATER_LEVEL) + 10.5;
        t.targetY = minY + Math.random() * Math.max(2, height - 10.5 - minY);
        t.decisionTimer = 4.5 + Math.random() * 4.0;
      }
      const tdx = t.targetX - t.x;
      const tdy = t.targetY - t.y;
      const tLen = Math.hypot(tdx, tdy) || 1;
      const tSpeed = 12.5 + Math.max(0, Math.sin(t.flipperPhase)) * 5.2;
      t.vx += ((tdx / tLen) * tSpeed - t.vx) * Math.min(1, dt * 2.2);
      t.vy += ((tdy / tLen) * (tSpeed * 0.25) - t.vy) * Math.min(1, dt * 2.2);
      t.x = Math.max(34, Math.min(width - 34, t.x + t.vx * dt));
      t.y = Math.max((surfaceY[idxAt(t.x)] || height * WATER_LEVEL) + 9.5, Math.min(height - 9.5, t.y + t.vy * dt));
      if (Math.abs(t.vx) > 2.2) t.dir = t.vx >= 0 ? 1 : -1;
      t.facingFlip += (t.dir - t.facingFlip) * Math.min(1, dt * 6);
      t.flipperPhase += dt * 3.1;

      // Cohesive shimmering school of silver-blue anchovy baitfish
      sc.scatter = Math.max(0, sc.scatter - dt * 0.9);
      sc.x += sc.dir * (sc.speed + sc.scatter * 42) * dt;
      sc.y = height * sc.baseYFrac + Math.sin(elapsed * 0.95) * 3.2;
      const minSchoolY = (surfaceY[idxAt(sc.x)] || height * WATER_LEVEL) + 5.8;
      if (sc.y < minSchoolY) sc.y = minSchoolY;
      if (sc.x < 46) {
        sc.x = 46;
        sc.dir = 1;
      } else if (sc.x > width - 46) {
        sc.x = width - 46;
        sc.dir = -1;
      }
      // Scatter briefly when the dolphin swims right through
      if (!state.dolphin.airborne && Math.hypot(state.dolphin.x - sc.x, state.dolphin.y - sc.y) < 34) {
        sc.scatter = Math.max(sc.scatter, 0.95);
        sc.dir = sc.x >= state.dolphin.x ? 1 : -1;
      }
    };

    const drawDistantReefRidge = () => {
      const { width, height } = state;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 18) {
        const u = x / Math.max(1, width);
        const ridge =
          Math.sin(u * Math.PI * 3.1 + 0.5) * 3.2 +
          Math.cos(u * Math.PI * 7.8) * 1.45 +
          Math.sin(u * Math.PI * 14.2) * 0.7;
        ctx.lineTo(x, height - 11.2 + ridge);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      if (reefRidgeGrad) {
        ctx.fillStyle = reefRidgeGrad;
        ctx.fill();
      }
    };

    const drawBarnaclesAndVents = () => {
      const { width, height } = state;
      // Clustered pale mineral acorn barnacles clinging to ocean reef boulder bases
      const clusters = [
        { u: 0.056, oy: 4.5, count: 4 },
        { u: 0.658, oy: 4.4, count: 5 },
        { u: 0.916, oy: 4.6, count: 4 },
      ];
      for (let c = 0; c < clusters.length; c++) {
        const cl = clusters[c];
        const bx = cl.u * width;
        const by = height - cl.oy;
        for (let i = 0; i < cl.count; i++) {
          const ox = (i - (cl.count - 1) / 2) * 1.9 + Math.sin(i * 3.1 + c) * 0.4;
          const oy = (i % 2) * 0.75;
          ctx.fillStyle = 'rgba(206, 202, 186, 0.78)';
          ctx.beginPath();
          ctx.arc(bx + ox, by + oy, 0.95, Math.PI, 0, false);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(28, 36, 40, 0.72)';
          ctx.beginPath();
          ctx.arc(bx + ox, by + oy - 0.55, 0.34, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft ambient seabed micro-bubble stream rising from reef crevice
      const ventPositions = [0.228, 0.692];
      for (let v = 0; v < ventPositions.length; v++) {
        const vx = ventPositions[v] * width;
        for (let b = 0; b < 4; b++) {
          const cycle = (elapsed * 0.42 + b * 0.25 + v * 0.5) % 1;
          const by = height - 4.5 - cycle * 19.5;
          const bx = vx + Math.sin(elapsed * 2.8 + b * 1.9 + v) * (0.9 + cycle * 1.6);
          const alpha = Math.sin(cycle * Math.PI) * 0.48;
          ctx.strokeStyle = `rgba(210, 244, 255, ${alpha})`;
          ctx.lineWidth = 0.42;
          ctx.beginPath();
          ctx.arc(bx, by, 0.48 + cycle * 0.36, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };

    const drawSeahorse = () => {
      const { width, height } = state;
      const sx = width * 0.716 + Math.sin(elapsed * 1.2) * 1.1;
      const sy = height - 11.8 + Math.sin(elapsed * 1.7 + 0.8) * 1.4;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(-0.92, 0.92);

      // Rapidly fluttering translucent dorsal fin
      const fin = Math.sin(elapsed * 14) * 0.35;
      ctx.fillStyle = 'rgba(248, 224, 148, 0.56)';
      ctx.beginPath();
      ctx.ellipse(-2.1, -0.4 + fin * 0.4, 1.3, 0.7, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Golden-amber seahorse body & curled prehensile tail
      const hg = ctx.createLinearGradient(-1.5, -4, 1.8, 4.5);
      hg.addColorStop(0, '#f3c667');
      hg.addColorStop(0.55, '#c98830');
      hg.addColorStop(1, '#7a4b16');
      ctx.strokeStyle = hg;
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0.8, -3.4);
      ctx.bezierCurveTo(-1.2, -3.0, -1.7, -0.6, -0.6, 1.4);
      ctx.bezierCurveTo(0.4, 3.0, -0.2, 4.9, -1.5, 4.8);
      ctx.quadraticCurveTo(-2.3, 4.7, -2.0, 3.7);
      ctx.stroke();

      // Curved head & tubular snout
      ctx.fillStyle = '#e5b04f';
      ctx.beginPath();
      ctx.ellipse(0.9, -3.8, 1.45, 1.15, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d1983d';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(1.8, -3.6);
      ctx.lineTo(3.4, -3.2);
      ctx.stroke();

      // Tiny dark eye
      ctx.fillStyle = '#121820';
      ctx.beginPath();
      ctx.arc(1.25, -4.0, 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawSeaTurtle = () => {
      const { turtle: t, height } = state;
      const sign = Math.abs(t.facingFlip) < 0.1 ? t.dir : t.facingFlip;
      const flap = Math.sin(t.flipperPhase);
      const bodyBob = Math.cos(t.flipperPhase) * 0.45;

      // Soft cast seabed shadow
      const distFloor = Math.max(0, height - 4.5 - t.y);
      if (distFloor < 22) {
        ctx.fillStyle = `rgba(4, 14, 24, ${(1 - distFloor / 22) * 0.24})`;
        ctx.beginPath();
        ctx.ellipse(t.x, height - 3.3, 7.6, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(t.x, t.y + bodyBob);
      ctx.scale(sign * 0.94, 0.94);

      // Rear flipper
      ctx.fillStyle = '#4e6f49';
      ctx.beginPath();
      ctx.ellipse(-6.2, 1.1, 2.2, 0.85, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Back-side front wing flipper
      ctx.fillStyle = '#3e5c3a';
      ctx.save();
      ctx.translate(2.6, 1.0);
      ctx.rotate(0.45 - flap * 0.55);
      ctx.beginPath();
      ctx.ellipse(-1.4, 1.8, 3.2, 0.95, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Extended head with tiny eye
      ctx.fillStyle = '#668854';
      ctx.beginPath();
      ctx.ellipse(7.2, 0.1, 2.2, 1.35, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d1418';
      ctx.beginPath();
      ctx.arc(8.1, -0.25, 0.34, 0, Math.PI * 2);
      ctx.fill();

      // Patterned domed ocean carapace shell
      const sg = ctx.createLinearGradient(0, -3.4, 0, 1.8);
      sg.addColorStop(0, '#96a868');
      sg.addColorStop(0.55, '#596e3c');
      sg.addColorStop(1, '#2f3d22');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.4, 2.95, 0, Math.PI * 0.92, Math.PI * 0.08, false);
      ctx.quadraticCurveTo(0, 2.1, -6.2, 0.8);
      ctx.closePath();
      ctx.fill();

      // Natural scute segments along carapace
      ctx.strokeStyle = 'rgba(26, 38, 18, 0.52)';
      ctx.lineWidth = 0.42;
      ctx.beginPath();
      ctx.moveTo(-3.4, -0.5);
      ctx.quadraticCurveTo(-1.8, -2.2, 0.4, -2.1);
      ctx.quadraticCurveTo(2.6, -2.1, 3.9, -0.4);
      ctx.moveTo(-1.2, -2.1);
      ctx.lineTo(-1.6, 0.6);
      ctx.moveTo(1.6, -2.0);
      ctx.lineTo(1.8, 0.6);
      ctx.stroke();

      // Foreground wing flipper rowing gracefully
      ctx.fillStyle = '#6c8f59';
      ctx.strokeStyle = 'rgba(20, 32, 16, 0.45)';
      ctx.lineWidth = 0.38;
      ctx.save();
      ctx.translate(2.8, 0.85);
      ctx.rotate(0.25 + flap * 0.68);
      ctx.beginPath();
      ctx.ellipse(-1.2, 2.1, 3.8, 1.15, 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const drawBaitSchool = () => {
      const { school: sc } = state;
      const spread = 1 + sc.scatter * 1.45;
      ctx.save();
      for (let i = 0; i < sc.members.length; i++) {
        const m = sc.members[i];
        const fx = sc.x + m.ox * spread + Math.sin(elapsed * 3.1 + m.phase) * 1.4;
        const fy = sc.y + m.oy * spread + Math.cos(elapsed * 2.5 + m.phase) * 1.1;
        const glint = 0.52 + Math.sin(elapsed * 4.5 + m.shimmer) * 0.24;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(sc.dir * m.size, m.size);
        ctx.fillStyle = `rgba(182, 224, 245, ${glint})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 2.8, 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(110, 174, 212, ${glint * 0.85})`;
        ctx.beginPath();
        ctx.moveTo(-2.5, 0);
        ctx.lineTo(-4.1, -0.9);
        ctx.lineTo(-3.6, 0);
        ctx.lineTo(-4.1, 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

    const drawMoonJellyfish = () => {
      const { width, height } = state;
      const jx = width * (0.455 + Math.sin(elapsed * 0.14) * 0.055);
      const pulse = Math.sin(elapsed * 1.9);
      const jy = height * (WATER_LEVEL + 0.16) + Math.sin(elapsed * 0.52) * 2.2;
      const bellRx = 4.4 + pulse * 0.6;
      const bellRy = 3.0 - pulse * 0.4;

      ctx.save();
      ctx.translate(jx, jy);

      // Gossamer trailing oral arms
      ctx.strokeStyle = 'rgba(202, 232, 248, 0.34)';
      ctx.lineWidth = 0.48;
      ctx.lineCap = 'round';
      for (let t = -2; t <= 2; t++) {
        const sway = Math.sin(elapsed * 2.1 + t * 0.9) * 1.4;
        ctx.beginPath();
        ctx.moveTo(t * 1.0, 0.2);
        ctx.quadraticCurveTo(t * 1.1 + sway * 0.5, 4.2, t * 1.3 + sway, 7.6 - Math.abs(t) * 0.9);
        ctx.stroke();
      }

      // Translucent moon jelly bell
      const jg = ctx.createRadialGradient(-0.6, -1.2, 0.3, 0, -0.4, bellRx + 0.6);
      jg.addColorStop(0, 'rgba(232, 248, 255, 0.5)');
      jg.addColorStop(0.6, 'rgba(176, 224, 246, 0.26)');
      jg.addColorStop(1, 'rgba(128, 194, 228, 0.08)');
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.ellipse(0, 0.2, bellRx, bellRy, 0, Math.PI, 0, false);
      ctx.quadraticCurveTo(bellRx * 0.5, 1.0, 0, 0.6);
      ctx.quadraticCurveTo(-bellRx * 0.5, 1.0, -bellRx, 0.2);
      ctx.closePath();
      ctx.fill();

      // Faint inner clover ring typical of Aurelia moon jellyfish
      ctx.strokeStyle = 'rgba(235, 210, 236, 0.32)';
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.ellipse(-0.85, -0.8, 0.72, 0.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(0.85, -0.8, 0.72, 0.5, 0.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(220, 246, 255, 0.42)';
      ctx.lineWidth = 0.42;
      ctx.beginPath();
      ctx.ellipse(0, 0.2, bellRx, bellRy, 0, Math.PI, 0, false);
      ctx.stroke();

      ctx.restore();
    };

    const traceOrganicRock = (rx: number, ry: number, shape: number[]) => {
      const pts = shape.length;
      const coords: { x: number; y: number }[] = [];
      for (let i = 0; i < pts; i++) {
        const ang = (i / pts) * Math.PI * 2;
        const m = shape[i];
        // Flatten bottom edge subtly so stones sit naturally inside sand
        const bottomSquash = Math.sin(ang) > 0.25 ? 0.8 : 1.0;
        coords.push({
          x: Math.cos(ang) * rx * m,
          y: Math.sin(ang) * ry * m * bottomSquash,
        });
      }
      ctx.beginPath();
      const firstMidX = (coords[pts - 1].x + coords[0].x) * 0.5;
      const firstMidY = (coords[pts - 1].y + coords[0].y) * 0.5;
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < pts; i++) {
        const next = coords[(i + 1) % pts];
        const mx = (coords[i].x + next.x) * 0.5;
        const my = (coords[i].y + next.y) * 0.5;
        ctx.quadraticCurveTo(coords[i].x, coords[i].y, mx, my);
      }
      ctx.closePath();
    };

    const drawRockSet = (backLayer: boolean) => {
      const { width, height } = state;

      for (let i = 0; i < ROCK_DEFS.length; i++) {
        const r = ROCK_DEFS[i];
        if (Boolean(r.back) !== backLayer) continue;
        const x = r.u * width;
        const y = height - r.ry * (backLayer ? 0.45 : 0.36) - (backLayer ? 2.0 : 0.5);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r.rot);

        if (!backLayer) {
          ctx.fillStyle = 'rgba(8, 16, 24, 0.38)';
          ctx.beginPath();
          ctx.ellipse(0, r.ry * 0.55, r.rx * 0.96, r.ry * 0.3, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        const g = ctx.createLinearGradient(-r.rx * 0.25, -r.ry, r.rx * 0.25, r.ry);
        g.addColorStop(0, r.top);
        g.addColorStop(0.55, r.mid);
        g.addColorStop(1, r.bot);

        traceOrganicRock(r.rx, r.ry, r.shape);
        ctx.fillStyle = g;
        ctx.fill();

        // Clip subtle mineral texture, moss cap & shifting caustic highlight inside rock
        ctx.save();
        ctx.clip();
        if (r.moss && !backLayer) {
          ctx.fillStyle = 'rgba(54, 145, 96, 0.42)';
          ctx.beginPath();
          ctx.ellipse(-r.rx * 0.12, -r.ry * 0.62, r.rx * 0.64, r.ry * 0.38, -0.06, 0, Math.PI * 2);
          ctx.fill();
        }
        // Static matte top rock shading (no moving white shimmer)
        ctx.fillStyle = backLayer ? 'rgba(155, 195, 215, 0.05)' : 'rgba(200, 225, 238, 0.1)';
        ctx.beginPath();
        ctx.ellipse(-r.rx * 0.14, -r.ry * 0.45, r.rx * 0.44, r.ry * 0.2, -0.06, 0, Math.PI * 2);
        ctx.fill();

        if (!backLayer) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(-r.rx * 0.5, 0.4);
          ctx.quadraticCurveTo(0, 1.3, r.rx * 0.45, 0.2);
          ctx.stroke();
        }
        ctx.restore();

        if (!backLayer) {
          ctx.strokeStyle = 'rgba(8, 16, 24, 0.4)';
          ctx.lineWidth = 0.55;
          traceOrganicRock(r.rx, r.ry, r.shape);
          ctx.stroke();
        }

        ctx.restore();
      }
    };

    const drawStarfish = () => {
      const { width, height } = state;
      const sx = width * 0.365;
      const sy = height - 4.2;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.22);
      ctx.scale(1.06, 0.6);

      const g = ctx.createRadialGradient(-0.5, -0.5, 0.3, 0, 0, 4.4);
      g.addColorStop(0, '#ffb8a0');
      g.addColorStop(0.55, '#f06d5e');
      g.addColorStop(1, '#a63832');

      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? 4.4 : 1.75;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 18, 16, 0.5)';
      ctx.lineWidth = 0.45;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 242, 224, 0.72)';
      ctx.beginPath();
      ctx.arc(0, 0, 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawCrab = () => {
      const { crab: c, height } = state;
      const y = height - 3.6;
      const wiggle = Math.sin(c.walkPhase) * 0.9;
      ctx.save();
      ctx.translate(c.x, y);
      ctx.scale(1.14, 1.14);

      // Soft contact shadow
      ctx.fillStyle = 'rgba(10, 14, 20, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 1.4, 3.8, 1.0, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny articulated walking legs
      ctx.strokeStyle = '#c43e2c';
      ctx.lineWidth = 0.65;
      ctx.lineCap = 'round';
      for (let side of [-1, 1]) {
        for (let leg = 0; leg < 2; leg++) {
          const lx = side * (1.8 + leg * 1.1);
          const lift = leg === 0 ? wiggle : -wiggle;
          ctx.beginPath();
          ctx.moveTo(side * 1.3, 0.2);
          ctx.lineTo(lx + side * 0.6, 1.1 + lift * 0.4);
          ctx.stroke();
        }
      }

      // Waving little pincers
      const clawBob = Math.sin(elapsed * 4.5) * 0.45;
      ctx.fillStyle = '#e84c35';
      ctx.beginPath();
      ctx.arc(-3.2, -1.1 + clawBob, 1.05, 0, Math.PI * 2);
      ctx.arc(3.2, -1.1 - clawBob, 1.05, 0, Math.PI * 2);
      ctx.fill();

      // Domed crab shell
      const sg = ctx.createLinearGradient(0, -2.0, 0, 1.2);
      sg.addColorStop(0, '#ff8566');
      sg.addColorStop(0.6, '#d94530');
      sg.addColorStop(1, '#852216');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.7, 1.65, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny eye stalks
      ctx.fillStyle = '#11161e';
      ctx.beginPath();
      ctx.arc(-0.9, -1.5, 0.36, 0, Math.PI * 2);
      ctx.arc(0.9, -1.5, 0.36, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawSnail = () => {
      const { snail, width, height } = state;
      const sx = snail.u * width;
      const sy = height - 4.7;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(snail.dir * 1.12, 1.12);

      // Soft foot
      ctx.fillStyle = '#d9c6a5';
      ctx.beginPath();
      ctx.ellipse(0.3, 1.0, 1.9, 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      // Spiral shell
      const shg = ctx.createRadialGradient(-0.3, -0.4, 0.2, 0, 0, 1.5);
      shg.addColorStop(0, '#f5d27a');
      shg.addColorStop(0.7, '#c78c32');
      shg.addColorStop(1, '#754b14');
      ctx.fillStyle = shg;
      ctx.beginPath();
      ctx.arc(-0.2, -0.1, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 42, 12, 0.5)';
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      ctx.arc(-0.2, -0.1, 0.72, 0.4, Math.PI * 1.9);
      ctx.stroke();

      ctx.restore();
    };

    const drawPlantSet = (backLayer: boolean) => {
      const { width, height, tiltVel } = state;
      const current = Math.max(-5, Math.min(5, tiltVel * 0.35));

      for (let i = 0; i < PLANT_DEFS.length; i++) {
        const p = PLANT_DEFS[i];
        if (Boolean(p.back) !== backLayer) continue;
        const x = p.u * width;
        const baseY = height - (backLayer ? 2.6 : 1.8);
        const swayBase =
          Math.sin(elapsed * (backLayer ? 1.4 : 1.95) + p.phase) * (backLayer ? 2.0 : 3.1) +
          current * (backLayer ? 0.45 : 0.85);

        if (backLayer) ctx.globalAlpha = 0.54;

        if (p.kind === 'kelp' || p.kind === 'grass') {
          const isKelp = p.kind === 'kelp';
          for (let b = 0; b < p.blades; b++) {
            const ox = (b - (p.blades - 1) / 2) * (isKelp ? 3.5 : 2.3);
            const h = p.height * (0.72 + ((b * 13) % 5) * 0.08);
            const waveMid = swayBase * 0.36 + Math.sin(elapsed * 2.2 + p.phase + b) * 1.3;
            const waveTip = swayBase * (0.82 + b * 0.1) + p.lean * h + Math.sin(elapsed * 2.6 + p.phase + b) * 1.8;
            const tipX = x + ox + waveTip;
            const tipY = baseY - h;

            const grad = ctx.createLinearGradient(x + ox, baseY, tipX, tipY);
            grad.addColorStop(0, p.base);
            grad.addColorStop(0.55, p.mid);
            grad.addColorStop(1, p.tip);

            ctx.strokeStyle = grad;
            ctx.lineWidth = isKelp ? 2.1 : 1.25;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + ox, baseY);
            ctx.bezierCurveTo(
              x + ox + waveMid * 0.38,
              baseY - h * 0.34,
              x + ox + waveMid,
              baseY - h * 0.68,
              tipX,
              tipY
            );
            ctx.stroke();

            if (isKelp && !backLayer) {
              const drawLeaf = (frac: number, side: number, size: number) => {
                const lx = x + ox + waveMid * frac + waveTip * (frac * 0.42);
                const ly = baseY - h * frac;
                ctx.save();
                ctx.translate(lx, ly);
                ctx.rotate(side * 0.56 + swayBase * 0.03);
                const lg = ctx.createLinearGradient(0, 0, side * size * 2.1, 0);
                lg.addColorStop(0, p.mid);
                lg.addColorStop(1, p.tip);
                ctx.fillStyle = lg;
                ctx.beginPath();
                ctx.ellipse(side * size, 0, size * 1.15, size * 0.46, 0, 0, Math.PI * 2);
                ctx.fill();
                // Tiny translucent air bladder at base of blade
                ctx.fillStyle = 'rgba(182, 245, 210, 0.68)';
                ctx.beginPath();
                ctx.arc(0, 0, 0.52, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              };
              drawLeaf(0.45, -1, 1.9);
              drawLeaf(0.7, 1, 1.8);
              drawLeaf(0.9, -1, 1.45);
            }
          }
        } else if (p.kind === 'coralFan') {
          const tipShift = swayBase * 0.34;
          ctx.lineCap = 'round';
          for (let b = 0; b < p.blades; b++) {
            const spread = (b - (p.blades - 1) / 2) * 0.28 + p.lean;
            const h = p.height * (0.76 + (b % 2) * 0.22);
            const tx = x + Math.sin(spread) * h + tipShift;
            const ty = baseY - Math.cos(spread) * h;

            const grad = ctx.createLinearGradient(x, baseY, tx, ty);
            grad.addColorStop(0, p.base);
            grad.addColorStop(0.55, p.mid);
            grad.addColorStop(1, p.tip);

            ctx.strokeStyle = grad;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(x, baseY);
            ctx.quadraticCurveTo(x + tipShift * 0.35, baseY - h * 0.45, tx, ty);
            ctx.stroke();

            // Delicate secondary staghorn twig
            if (b % 2 === 1) {
              const mx = x + Math.sin(spread) * h * 0.55 + tipShift * 0.4;
              const my = baseY - Math.cos(spread) * h * 0.55;
              const fx = mx + (b > 2 ? 2.4 : -2.4);
              const fy = my - 2.3;
              ctx.lineWidth = 1.15;
              ctx.beginPath();
              ctx.moveTo(mx, my);
              ctx.lineTo(fx, fy);
              ctx.stroke();
              ctx.fillStyle = p.tip;
              ctx.beginPath();
              ctx.arc(fx, fy, 0.9, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.fillStyle = p.tip;
            ctx.beginPath();
            ctx.arc(tx, ty, 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.beginPath();
            ctx.arc(tx - 0.38, ty - 0.38, 0.45, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (p.kind === 'anemone') {
          for (let b = 0; b < p.blades; b++) {
            const spread = (b - (p.blades - 1) / 2) * 0.22;
            const h = p.height * (0.78 + (b % 3) * 0.14);
            const sway = Math.sin(elapsed * 2.5 + p.phase + b * 0.55) * 1.9 + current * 0.26;
            const tx = x + Math.sin(spread) * 9.5 + sway;
            const ty = baseY - Math.cos(spread) * h;
            const grad = ctx.createLinearGradient(x, baseY, tx, ty);
            grad.addColorStop(0, p.base);
            grad.addColorStop(0.7, p.mid);
            grad.addColorStop(1, p.tip);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.65;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + spread * 4.5, baseY);
            ctx.quadraticCurveTo(x + spread * 7.2 + sway * 0.4, baseY - h * 0.55, tx, ty);
            ctx.stroke();

            ctx.fillStyle = p.tip;
            ctx.beginPath();
            ctx.arc(tx, ty, 0.98, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const tipShift = swayBase * 0.18;
          for (let b = 0; b < p.blades; b++) {
            const ox = (b - (p.blades - 1) / 2) * 3.9;
            const h = p.height * (b === 1 ? 1.04 : 0.72);
            const cx = x + ox + tipShift * 0.3;
            const tg = ctx.createLinearGradient(cx - 2.0, baseY - h, cx + 2.0, baseY - h);
            tg.addColorStop(0, p.tip);
            tg.addColorStop(0.45, p.mid);
            tg.addColorStop(1, p.base);
            ctx.fillStyle = tg;
            ctx.beginPath();
            ctx.roundRect(cx - 2.0, baseY - h, 4.0, h + 1, [2.6, 2.6, 1, 1]);
            ctx.fill();
            ctx.fillStyle = p.tip;
            ctx.beginPath();
            ctx.ellipse(cx, baseY - h + 0.45, 2.0, 1.0, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(22, 12, 18, 0.58)';
            ctx.beginPath();
            ctx.ellipse(cx, baseY - h + 0.58, 1.0, 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (backLayer) ctx.globalAlpha = 1;
      }
    };

    const drawScaleLattice = (xMin: number, xMax: number, yAmp: number, alpha: number) => {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 0.34;
      for (let row = -1; row <= 1; row++) {
        const y = row * (yAmp * 0.48);
        const offset = row === 0 ? 0.9 : 0;
        for (let x = xMin + offset; x <= xMax; x += 1.9) {
          ctx.beginPath();
          ctx.arc(x, y, 1.05, -0.82, 0.82);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const drawFinRays = (
      ox: number,
      oy: number,
      tips: [number, number][],
      color = 'rgba(255,255,255,0.34)'
    ) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.36;
      ctx.beginPath();
      for (let i = 0; i < tips.length; i++) {
        ctx.moveTo(ox, oy);
        ctx.lineTo(tips[i][0], tips[i][1]);
      }
      ctx.stroke();
    };

    const drawFish = (f: Fish) => {
      // Smooth 3D perspective turn squeeze without disappearing flat
      const rawFlip = f.facingFlip;
      const sign = rawFlip >= 0 ? 1 : -1;
      const turnX = Math.max(0.18, Math.abs(rawFlip));

      const tailAmp = 1.65 + f.panic * 1.9;
      const midWag = Math.sin(f.swimPhase) * 0.48;
      const peduncleY = Math.sin(f.swimPhase - 0.65) * (tailAmp * 0.45);
      const tailY = Math.sin(f.swimPhase - 1.25) * tailAmp;
      const dorsalRipple = Math.sin(f.swimPhase - 0.45) * 0.5;
      const pecFlutter = Math.sin(f.finPhase) * (f.panic > 0.25 ? 0.14 : 0.42);
      const gillFlare = Math.sin(f.bobPhase * 2.1) * 0.12;

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(sign * turnX * f.scale, f.scale);
      ctx.rotate(f.pitch);

      // Soft cast seabed shadow when gliding close to sand
      const distFloor = state.height - 4.5 - f.y;
      if (distFloor < 15) {
        ctx.fillStyle = `rgba(6, 16, 26, ${(1 - distFloor / 15) * 0.22})`;
        ctx.beginPath();
        ctx.ellipse(0, Math.min(distFloor + 0.8, 8.5), 5.8, 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Species-specific anatomical body trace helper
      const traceBody = () => {
        ctx.beginPath();
        if (f.species === 'coral') {
          // Tall diamond/disc butterflyfish with delicate extended snout
          ctx.moveTo(8.2, 0.2);
          ctx.quadraticCurveTo(5.6, -1.6, 4.0, -3.5);
          ctx.bezierCurveTo(1.2, -5.8, -2.8, -5.0, -5.4, peduncleY * 0.65);
          ctx.bezierCurveTo(-2.8, 5.1, 1.4, 5.6, 4.2, 3.3);
          ctx.quadraticCurveTo(5.8, 1.6, 8.2, 0.2);
        } else if (f.species === 'gold') {
          // Plump deep-bellied fancy goldfish
          ctx.moveTo(6.8, -0.1);
          ctx.bezierCurveTo(4.6, -4.6, -2.0, -4.8 + midWag * 0.2, -5.8, peduncleY * 0.65);
          ctx.bezierCurveTo(-2.4, 5.2 + midWag * 0.2, 4.8, 5.2, 6.8, -0.1);
        } else if (f.species === 'tang') {
          // High-arched regal blue tang oval tapering to sharp peduncle
          ctx.moveTo(7.4, 0.15);
          ctx.bezierCurveTo(4.8, -4.8, -2.2, -4.9 + midWag * 0.2, -6.2, peduncleY * 0.7);
          ctx.bezierCurveTo(-2.2, 4.7 + midWag * 0.2, 4.6, 4.5, 7.4, 0.15);
        } else if (f.species === 'neon') {
          // Sleek torpedo-slim neon tetra
          ctx.moveTo(7.0, 0.1);
          ctx.bezierCurveTo(4.4, -2.5, -2.2, -2.7 + midWag * 0.18, -5.6, peduncleY * 0.65);
          ctx.bezierCurveTo(-2.2, 2.7 + midWag * 0.18, 4.4, 2.6, 7.0, 0.1);
        } else {
          // Rounded plump ocellaris clownfish
          ctx.moveTo(7.2, 0.15);
          ctx.bezierCurveTo(4.8, -4.3, -1.8, -4.2 + midWag * 0.2, -5.6, peduncleY * 0.68);
          ctx.bezierCurveTo(-1.8, 4.2 + midWag * 0.2, 4.8, 4.1, 7.2, 0.15);
        }
        ctx.closePath();
      };

      // --- 1. Dorsal, Anal & Caudal Fins (behind body) ---
      if (f.species === 'clown') {
        // Scalloped orange dorsal fin with crisp black edge
        ctx.beginPath();
        ctx.moveTo(2.4, -3.2);
        ctx.quadraticCurveTo(0.4, -6.5 + dorsalRipple, -1.2, -4.6);
        ctx.quadraticCurveTo(-3.2, -6.4 + dorsalRipple, -4.6, -2.6);
        ctx.closePath();
        ctx.fillStyle = '#ff7d2c';
        ctx.fill();
        ctx.strokeStyle = '#141922';
        ctx.lineWidth = 0.6;
        ctx.stroke();
        drawFinRays(-1.0, -3.3, [
          [0.3, -5.8 + dorsalRipple],
          [-2.9, -5.4 + dorsalRipple],
        ]);

        // Pelvic/anal fin
        ctx.beginPath();
        ctx.moveTo(0.4, 3.0);
        ctx.quadraticCurveTo(-1.6, 5.8, -3.6, 2.7);
        ctx.closePath();
        ctx.fillStyle = '#ff8438';
        ctx.fill();
        ctx.strokeStyle = '#141922';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // Fan-rounded tail with black outer trim
        ctx.beginPath();
        ctx.moveTo(-4.8, peduncleY * 0.55);
        ctx.quadraticCurveTo(-8.6, tailY - 4.0, -10.4, tailY - 1.4);
        ctx.quadraticCurveTo(-10.8, tailY, -10.4, tailY + 1.4);
        ctx.quadraticCurveTo(-8.6, tailY + 4.0, -4.8, peduncleY * 0.55);
        ctx.closePath();
        ctx.fillStyle = '#ff8333';
        ctx.fill();
        ctx.strokeStyle = '#141922';
        ctx.lineWidth = 0.62;
        ctx.stroke();
        drawFinRays(-5.4, peduncleY * 0.55, [
          [-9.6, tailY - 1.8],
          [-10.0, tailY],
          [-9.6, tailY + 1.8],
        ]);
      } else if (f.species === 'tang') {
        // Sleek dorsal & anal fins with dark royal edges
        ctx.beginPath();
        ctx.moveTo(1.8, -3.8);
        ctx.quadraticCurveTo(-2.4, -6.2 + dorsalRipple, -5.4, -2.5);
        ctx.closePath();
        ctx.fillStyle = '#1c77eb';
        ctx.fill();
        ctx.strokeStyle = '#091a33';
        ctx.lineWidth = 0.65;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(1.0, 3.6);
        ctx.quadraticCurveTo(-2.6, 5.7, -5.2, 2.3);
        ctx.closePath();
        ctx.fillStyle = '#1a70de';
        ctx.fill();
        ctx.strokeStyle = '#091a33';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // Iconic bright canary-yellow crescent caudal tail with black rim edges
        ctx.beginPath();
        ctx.moveTo(-5.2, peduncleY * 0.6);
        ctx.quadraticCurveTo(-8.4, tailY - 4.0, -10.6, tailY - 3.6);
        ctx.quadraticCurveTo(-8.9, tailY, -10.6, tailY + 3.6);
        ctx.quadraticCurveTo(-8.4, tailY + 4.0, -5.2, peduncleY * 0.6);
        ctx.closePath();
        ctx.fillStyle = '#ffd538';
        ctx.fill();
        ctx.strokeStyle = '#0d1829';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        drawFinRays(-5.8, peduncleY * 0.6, [
          [-9.8, tailY - 2.0],
          [-9.0, tailY],
          [-9.8, tailY + 2.0],
        ], 'rgba(255,250,210,0.45)');
      } else if (f.species === 'gold') {
        // High sweeping translucent veil dorsal fin
        ctx.beginPath();
        ctx.moveTo(1.5, -3.9);
        ctx.bezierCurveTo(-1.0, -7.8 + dorsalRipple, -4.2, -6.8 + dorsalRipple, -5.2, -2.5);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 224, 138, 0.72)';
        ctx.fill();
        drawFinRays(-1.2, -3.5, [
          [-0.8, -6.6 + dorsalRipple],
          [-2.8, -6.1 + dorsalRipple],
          [-4.2, -4.6 + dorsalRipple],
        ], 'rgba(255,248,220,0.52)');

        // Flowing double-lobed translucent veil tail billowing behind swim phase
        const trail = Math.sin(f.swimPhase - 1.7) * (tailAmp * 1.15);
        ctx.beginPath();
        ctx.moveTo(-4.8, peduncleY * 0.6);
        ctx.bezierCurveTo(-7.8, tailY - 4.4, -11.4, trail - 5.2, -13.6, trail - 4.4);
        ctx.quadraticCurveTo(-10.2, trail, -13.6, trail + 4.4);
        ctx.bezierCurveTo(-11.4, trail + 5.2, -7.8, tailY + 4.4, -4.8, peduncleY * 0.6);
        ctx.closePath();
        const tg = ctx.createLinearGradient(-5, 0, -13.6, 0);
        tg.addColorStop(0, 'rgba(255, 194, 62, 0.85)');
        tg.addColorStop(0.65, 'rgba(255, 226, 148, 0.65)');
        tg.addColorStop(1, 'rgba(255, 250, 232, 0.32)');
        ctx.fillStyle = tg;
        ctx.fill();
        drawFinRays(-5.6, peduncleY * 0.6, [
          [-12.2, trail - 3.2],
          [-11.2, trail - 1.2],
          [-11.2, trail + 1.2],
          [-12.2, trail + 3.2],
        ], 'rgba(255,250,235,0.45)');
      } else if (f.species === 'coral') {
        // Tall sweeping coral butterflyfish dorsal & anal sails
        ctx.beginPath();
        ctx.moveTo(2.4, -4.0);
        ctx.quadraticCurveTo(-2.6, -7.4 + dorsalRipple, -5.2, -2.1);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 174, 200, 0.82)';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(1.8, 3.8);
        ctx.quadraticCurveTo(-2.8, 7.0, -5.2, 2.0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 168, 196, 0.78)';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-4.8, peduncleY * 0.55);
        ctx.quadraticCurveTo(-7.6, tailY - 2.8, -9.2, tailY - 2.4);
        ctx.quadraticCurveTo(-8.4, tailY, -9.2, tailY + 2.4);
        ctx.quadraticCurveTo(-7.6, tailY + 2.8, -4.8, peduncleY * 0.55);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 224, 234, 0.78)';
        ctx.fill();
      } else {
        // Translucent delicate tetra dorsal & forked tail
        ctx.beginPath();
        ctx.moveTo(0.8, -2.0);
        ctx.quadraticCurveTo(-1.2, -4.7 + dorsalRipple * 0.6, -2.8, -2.0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(195, 238, 255, 0.62)';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-4.6, peduncleY * 0.6);
        ctx.lineTo(-9.2, tailY - 3.0);
        ctx.lineTo(-7.2, tailY);
        ctx.lineTo(-9.2, tailY + 3.0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(210, 240, 255, 0.6)';
        ctx.fill();
      }

      // --- 2. 3D Countershaded Anatomical Body ---
      const bodyGrad = ctx.createLinearGradient(0, -4.8, 0, 4.8);
      if (f.species === 'clown') {
        bodyGrad.addColorStop(0, '#cf3d06');
        bodyGrad.addColorStop(0.45, '#ff6d1f');
        bodyGrad.addColorStop(0.85, '#ff9c47');
        bodyGrad.addColorStop(1, '#ffd4ad');
      } else if (f.species === 'tang') {
        bodyGrad.addColorStop(0, '#0a3a8a');
        bodyGrad.addColorStop(0.46, '#1c77eb');
        bodyGrad.addColorStop(0.84, '#47a3ff');
        bodyGrad.addColorStop(1, '#9ad0ff');
      } else if (f.species === 'gold') {
        bodyGrad.addColorStop(0, '#c75a00');
        bodyGrad.addColorStop(0.42, '#f59e16');
        bodyGrad.addColorStop(0.82, '#ffd052');
        bodyGrad.addColorStop(1, '#fff3c4');
      } else if (f.species === 'coral') {
        bodyGrad.addColorStop(0, '#b52256');
        bodyGrad.addColorStop(0.46, '#f76395');
        bodyGrad.addColorStop(0.84, '#ffd4e3');
        bodyGrad.addColorStop(1, '#fff5f8');
      } else {
        bodyGrad.addColorStop(0, '#0c4a6e');
        bodyGrad.addColorStop(0.45, '#38bdf8');
        bodyGrad.addColorStop(0.68, '#e2f4ff');
        bodyGrad.addColorStop(1, '#ef4444');
      }

      traceBody();
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // --- 3. Clipped Species Markings, Scale Lattice, Gill Operculum ---
      ctx.save();
      traceBody();
      ctx.clip();

      // Overlapping translucent scale lattice across flank
      drawScaleLattice(-4.5, 2.2, f.species === 'neon' ? 2.1 : 3.6, f.species === 'neon' ? 0.12 : 0.18);

      if (f.species === 'clown') {
        // 3 authentic curved white saddle bands bordered in crisp dark ink
        const bars = [
          { x: 3.1, w: 1.05, skew: -0.14 },
          { x: -0.6, w: 1.4, skew: 0.06 },
          { x: -4.4, w: 0.85, skew: 0.1 },
        ];
        for (const bar of bars) {
          ctx.save();
          ctx.translate(bar.x, 0);
          ctx.rotate(bar.skew);
          ctx.fillStyle = '#fffcf8';
          ctx.strokeStyle = '#151922';
          ctx.lineWidth = 0.55;
          ctx.beginPath();
          ctx.ellipse(0, 0, bar.w, 5.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (f.species === 'tang') {
        // Iconic dark palette sweep curving from eye down the upper flank
        ctx.fillStyle = '#091529';
        ctx.beginPath();
        ctx.moveTo(4.0, -1.0);
        ctx.quadraticCurveTo(0.2, -3.5, -5.8, -0.5);
        ctx.quadraticCurveTo(-5.8, 0.8, -4.6, 1.0);
        ctx.quadraticCurveTo(-1.2, -1.6, 3.2, -0.2);
        ctx.closePath();
        ctx.fill();
      } else if (f.species === 'coral') {
        // Pearlescent vertical bands + eye-camouflaging dark ocellus rear spot
        ctx.fillStyle = 'rgba(255, 248, 250, 0.88)';
        ctx.fillRect(2.7, -5.2, 1.25, 10.4);
        ctx.fillRect(-1.1, -5.6, 1.55, 11.2);
        // Dark dorsal eye-bar through eye
        ctx.fillStyle = 'rgba(42, 14, 24, 0.65)';
        ctx.fillRect(3.9, -4.8, 0.8, 9.6);
        // Ocellus false-eye spot
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2.6, -2.1, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b111a';
        ctx.beginPath();
        ctx.arc(-2.6, -2.1, 0.72, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.species === 'neon') {
        // Iridescent cyan lateral stripe + glowing crimson lower tail band
        ctx.fillStyle = '#ef2f4f';
        ctx.fillRect(-6.0, 0.25, 6.2, 2.8);
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(-5.8, -1.15, 11.8, 1.05);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-5.8, -0.35, 11.6, 0.65);
      } else if (f.species === 'gold') {
        // Soft pearl-cream belly & subtle warm dorsal spots
        ctx.fillStyle = 'rgba(255, 250, 232, 0.5)';
        ctx.beginPath();
        ctx.ellipse(0.4, 2.9, 4.8, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft dorsal rounded body shading (subtle, no harsh white water flare)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0.9, -2.6, 4.2, 0.95, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Breathing curved operculum (gill cover)
      ctx.strokeStyle = 'rgba(18, 22, 30, 0.44)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.arc(2.6 + gillFlare, 0.1, 2.1, Math.PI * 0.68, Math.PI * 1.32);
      ctx.stroke();

      ctx.restore();

      // Crisp clean outer body outline
      traceBody();
      ctx.strokeStyle = 'rgba(10, 18, 28, 0.48)';
      ctx.lineWidth = 0.55;
      ctx.stroke();

      // Tiny lip/mouth contour
      ctx.strokeStyle = 'rgba(18, 22, 30, 0.52)';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.moveTo(f.species === 'coral' ? 8.0 : 6.9, 0.35);
      ctx.lineTo(f.species === 'coral' ? 6.8 : 5.7, 0.72);
      ctx.stroke();

      // Fluttering multi-ray pectoral fin
      ctx.save();
      ctx.translate(1.8, 0.95);
      ctx.rotate(0.42 + pecFlutter);
      ctx.fillStyle =
        f.species === 'clown'
          ? 'rgba(255, 138, 60, 0.78)'
          : f.species === 'tang'
            ? 'rgba(255, 214, 62, 0.72)'
            : 'rgba(255, 255, 255, 0.48)';
      ctx.beginPath();
      ctx.ellipse(-1.45, 0.7, 2.05, 0.9, -0.15, 0, Math.PI * 2);
      ctx.fill();
      if (f.species === 'clown') {
        ctx.strokeStyle = 'rgba(20, 24, 34, 0.68)';
        ctx.lineWidth = 0.42;
        ctx.stroke();
      }
      ctx.restore();

      // Detailed metallic-iris eye anatomy
      const eyeX = f.species === 'coral' ? 4.5 : 4.2;
      const eyeY = f.species === 'neon' ? -0.35 : -0.7;
      const eyeR = f.species === 'neon' ? 1.0 : 1.24;
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fillStyle = f.species === 'tang' ? '#e8f1ff' : '#fff8ea';
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 18, 28, 0.48)';
      ctx.lineWidth = 0.35;
      ctx.stroke();
      // Colored iris ring
      ctx.beginPath();
      ctx.arc(eyeX + 0.14, eyeY, eyeR * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = f.species === 'neon' ? '#0ea5e9' : f.species === 'clown' ? '#e07a24' : '#c99738';
      ctx.fill();
      // Dark pupil
      ctx.beginPath();
      ctx.arc(eyeX + 0.22, eyeY, eyeR * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = '#090e18';
      ctx.fill();
      // Tiny corneal highlight
      ctx.beginPath();
      ctx.arc(eyeX + 0.42, eyeY - eyeR * 0.28, Math.max(0.2, eyeR * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();

      ctx.restore();
    };

    const drawDolphin = () => {
      const { dolphin: d, height, surfaceY } = state;
      const dir = Math.abs(d.facingFlip) < 0.08 ? (d.dir || 1) : d.facingFlip;
      const amp = d.airborne ? 1.45 : 2.1 + d.panic * 1.3;
      const peduncleY = Math.sin(d.swimPhase) * (amp * 0.42);
      const flukeY = Math.sin(d.swimPhase - 0.95) * amp;
      const flukeTilt = Math.cos(d.swimPhase - 0.95) * 0.36;

      // Dynamic seabed shadow scaled by altitude above shallower waterline
      const surfHere = surfaceY[idxAt(d.x)] || height * WATER_LEVEL;
      const alt = Math.max(0, surfHere - d.y);
      const shadowScale = d.airborne ? Math.max(0.42, 0.92 - alt * 0.022) : 0.88;
      const shadowAlpha = d.airborne ? Math.max(0.06, 0.2 - alt * 0.006) : 0.2;
      ctx.fillStyle = `rgba(6, 16, 26, ${shadowAlpha})`;
      ctx.beginPath();
      ctx.ellipse(d.x, height - 3.2, 11.5 * shadowScale, 1.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(dir * 1.0, 1.0);
      ctx.rotate(d.pitch);

      // Falcate dorsal fin
      const finGrad = ctx.createLinearGradient(0, -10, -4, -3);
      finGrad.addColorStop(0, '#62a4da');
      finGrad.addColorStop(1, '#316596');
      ctx.beginPath();
      ctx.moveTo(1.2, -3.9);
      ctx.quadraticCurveTo(-2.4, -10.3, -5.8, -7.8);
      ctx.quadraticCurveTo(-3.9, -5.2, -4.6, -3.2 + peduncleY * 0.25);
      ctx.closePath();
      ctx.fillStyle = finGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 28, 46, 0.48)';
      ctx.lineWidth = 0.62;
      ctx.stroke();

      // Horizontal cetacean fluke
      ctx.save();
      ctx.translate(-12.9, flukeY);
      ctx.rotate(flukeTilt);
      const flGrad = ctx.createLinearGradient(1, -4, -5, 4);
      flGrad.addColorStop(0, '#68aae0');
      flGrad.addColorStop(1, '#346d9e');
      ctx.beginPath();
      ctx.moveTo(1.4, 0);
      ctx.quadraticCurveTo(-2.2, -4.1, -5.8, -4.8);
      ctx.quadraticCurveTo(-3.5, -1.4, -2.6, 0);
      ctx.quadraticCurveTo(-3.5, 1.4, -5.8, 4.6);
      ctx.quadraticCurveTo(-2.2, 3.9, 1.4, 0);
      ctx.closePath();
      ctx.fillStyle = flGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 28, 46, 0.46)';
      ctx.lineWidth = 0.58;
      ctx.stroke();
      ctx.restore();

      // Volumetric countershaded skin gradient
      const bodyGrad = ctx.createLinearGradient(5, -6.2, -6, 5.4);
      bodyGrad.addColorStop(0, '#81c2f5');
      bodyGrad.addColorStop(0.32, '#4889c2');
      bodyGrad.addColorStop(0.6, '#2b5f8f');
      bodyGrad.addColorStop(0.75, '#c4e3f8');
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

      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(11.0, 1.6);
      ctx.quadraticCurveTo(4.0, 4.2, -4.6, 2.4 + peduncleY * 0.2);
      ctx.quadraticCurveTo(2.4, 1.1, 9.5, 0.7);
      ctx.closePath();
      ctx.fillStyle = 'rgba(246, 252, 255, 0.9)';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(2.6, -4.0, 7.6, 1.4, -0.05, 0, Math.PI * 2);
      ctx.fillStyle = d.airborne ? 'rgba(255, 255, 255, 0.62)' : 'rgba(215, 240, 255, 0.38)';
      ctx.fill();

      // Subtle lateral countershading cape sweep
      ctx.strokeStyle = 'rgba(210, 236, 255, 0.25)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(8.5, -0.2);
      ctx.quadraticCurveTo(1.5, -1.5, -9.0, 0.2);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(15.6, 0.8);
      ctx.quadraticCurveTo(12.4, -0.4, 10.8, -1.0);
      ctx.quadraticCurveTo(8.5, -5.4, 3.4, -5.4);
      ctx.bezierCurveTo(-2.8, -5.4, -8.9, -2.8 + peduncleY * 0.5, -13.3, flukeY * 0.86);
      ctx.bezierCurveTo(-8.7, 2.0 + peduncleY * 0.5, -3.0, 4.4, 4.2, 3.9);
      ctx.quadraticCurveTo(9.3, 3.4, 11.2, 2.0);
      ctx.quadraticCurveTo(13.4, 1.9, 15.6, 0.8);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(12, 28, 46, 0.5)';
      ctx.lineWidth = 0.68;
      ctx.stroke();

      // Blowhole
      ctx.beginPath();
      ctx.moveTo(6.1, -4.1);
      ctx.lineTo(7.1, -3.7);
      ctx.strokeStyle = 'rgba(18, 38, 60, 0.52)';
      ctx.lineWidth = 0.58;
      ctx.stroke();

      // Wet sunlight specular streak
      ctx.beginPath();
      ctx.moveTo(7.8, -2.6);
      ctx.quadraticCurveTo(2.0, -4.5, -5.4, -2.3 + peduncleY * 0.35);
      ctx.strokeStyle = d.airborne ? 'rgba(255, 255, 255, 0.96)' : 'rgba(255, 255, 255, 0.64)';
      ctx.lineWidth = d.airborne ? 1.38 : 1.02;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Pectoral flipper
      ctx.beginPath();
      ctx.moveTo(4.8, 1.8);
      ctx.quadraticCurveTo(d.airborne ? 1.2 : 2.2, d.airborne ? 4.8 : 5.9, d.airborne ? -2.2 : -1.5, d.airborne ? 5.1 : 6.0);
      ctx.quadraticCurveTo(0.8, 3.6, 2.0, 2.0);
      ctx.closePath();
      ctx.fillStyle = '#3871a4';
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 28, 46, 0.48)';
      ctx.lineWidth = 0.55;
      ctx.stroke();

      // Smile & rosy cheek hint
      ctx.beginPath();
      ctx.moveTo(14.5, 1.05);
      ctx.quadraticCurveTo(11.6, 1.8, 9.7, 1.1);
      ctx.strokeStyle = 'rgba(20, 40, 62, 0.58)';
      ctx.lineWidth = 0.62;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(8.3, -0.95, 1.28, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(8.55, -0.95, 0.82, 0, Math.PI * 2);
      ctx.fillStyle = '#0f1c2b';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(8.8, -1.24, 0.32, 0, Math.PI * 2);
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
        const spread = (7 + t * 18) * c.size;
        const peak = Math.sin(t * Math.PI) * 9.5 * c.size;
        ctx.strokeStyle = `rgba(235, 250, 255, ${alpha * 0.72})`;
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';

        ctx.beginPath();
        ctx.moveTo(c.x - spread * 0.4, c.y + 0.8);
        ctx.quadraticCurveTo(c.x - spread * 0.85, c.y - peak, c.x - spread, c.y - peak * 0.75);
        ctx.moveTo(c.x + spread * 0.4, c.y + 0.8);
        ctx.quadraticCurveTo(c.x + spread * 0.85, c.y - peak, c.x + spread, c.y - peak * 0.75);
        ctx.stroke();
      }
    };

    const stepPhysics = (dt: number) => {
      const {
        heights,
        velocities,
        lapH,
        lapV,
        bubbles,
        droplets,
        crowns,
        plankton,
        surfaceY,
        width,
        height,
      } = state;
      const factor = dt * 60;

      const tiltAcc = -14.5 * state.tilt - 2.6 * state.tiltVel;
      state.tiltVel += tiltAcc * dt;
      state.tilt += state.tiltVel * dt;
      if (state.tilt > 5.5) {
        state.tilt = 5.5;
        state.tiltVel *= -0.35;
      } else if (state.tilt < -5.5) {
        state.tilt = -5.5;
        state.tiltVel *= -0.35;
      }

      if (elapsed >= nextSwellAt) {
        const fromLeft = Math.sin(elapsed * 0.58) >= 0;
        disturbArray(velocities, fromLeft ? 0.1 : 0.9, fromLeft ? 0.95 : -0.95, 8);
        nextSwellAt = elapsed + 2.6;
      }

      if (elapsed >= nextDropAt) {
        const rx = 0.18 + Math.random() * 0.64;
        disturbArray(velocities, rx, 1.2 + Math.random() * 0.8, 4);
        spawnBubbles(rx, 2);
        nextDropAt = elapsed + 3.0 + Math.random() * 2.2;
      }

      coupleLayer(heights, velocities, lapH, lapV, factor);

      for (let i = crowns.length - 1; i >= 0; i--) {
        crowns[i].age += dt;
        if (crowns[i].age >= crowns[i].maxAge) crowns.splice(i, 1);
      }

      const { rings } = state;
      for (let i = rings.length - 1; i >= 0; i--) {
        rings[i].age += dt;
        if (rings[i].age >= rings[i].maxAge) rings.splice(i, 1);
      }

      for (let i = 0; i < plankton.length; i++) {
        const p = plankton[i];
        p.x += (p.vx + Math.sin(elapsed * 0.9 + p.phase) * 2.8) * dt;
        p.y += (p.vy + Math.cos(elapsed * 0.7 + p.phase) * 1.2) * dt;
        if (p.x < 8) p.x = width - 8;
        else if (p.x > width - 8) p.x = 8;
        const top = (surfaceY[idxAt(p.x)] || height * WATER_LEVEL) + 2;
        if (p.y < top) p.y = height - 6;
        else if (p.y > height - 4) p.y = top + 1;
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
          disturbArray(velocities, d.x / Math.max(1, width), Math.min(1.2, d.vy * 0.007), 2);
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
          b.y = surfY + b.r * 0.85;
          b.x += Math.sin(elapsed * 2.4 + i) * 4.5 * dt;
          if (b.rideTime > 0.48 || b.life >= b.maxLife) {
            if (b.ambient) {
              b.x = (i < 11 ? BUBBLE_SOURCES[i % BUBBLE_SOURCES.length] : Math.random()) * width + (Math.random() - 0.5) * 10;
              b.y = height - 4.5 - Math.random() * 5;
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
        b.x += (b.vx + Math.sin(elapsed * 3.6 + i * 1.1) * 6.5 + state.tiltVel * 0.9) * dt;
        if (b.x < 10) b.x = 10;
        else if (b.x > width - 10) b.x = width - 10;

        if (b.y - b.r <= surfY + 1.0) {
          b.riding = true;
          b.rideTime = 0;
        } else if (b.life >= b.maxLife) {
          if (b.ambient) {
            b.x = (i < 11 ? BUBBLE_SOURCES[i % BUBBLE_SOURCES.length] : Math.random()) * width;
            b.y = height - 4.5 - Math.random() * 4;
            b.life = 0;
          } else {
            bubbles.splice(i, 1);
          }
        }
      }

      updateSurfaceY();
      stepFishes(dt);
      stepBottomCritters(dt);
      stepOceanLife(dt);
      stepDolphin(dt);
    };

    const render = () => {
      const { width, height, bubbles, droplets, plankton, surfaceY, dolphin, fishes } = state;
      if (width === 0 || height === 0) return;

      ctx.clearRect(0, 0, width, height);

      // 1. Single unified crystal-clear thick water body (no second water layer)
      traceWaveBody(surfaceY);
      if (waterGrad) {
        ctx.fillStyle = waterGrad;
        ctx.fill();
      }

      ctx.save();
      ctx.clip();

      // 2. Calm submerged ocean sunlight shafts & distant pelagic reef ridge
      drawOceanLightShafts();
      drawDistantReefRidge();

      // 3. Distant ocean depth kelp & boulders
      drawPlantSet(true);
      drawRockSet(true);

      // 4. Natural glass-corner algae biofilm
      drawAlgaeCorners();

      // 5. Sandy ocean seabed with subtle floor caustics & seashells/brain coral
      drawSeabed();
      drawSeashellsAndBrainCoral();

      // 6. Hero foreground ocean kelp, sea fans, sponges & algae rooted in seabed
      drawPlantSet(false);

      // 7. Ocean boulders, barnacles/vents, living moss/hair algae, seahorse, starfish & snail
      drawRockSet(false);
      drawBarnaclesAndVents();
      drawWaterAlgae();
      drawSeahorse();
      drawStarfish();
      drawSnail();

      // 8. Scuttling crab along ocean floor
      drawCrab();

      // 9. Fine drifting marine snow & micro-algae motes
      for (let i = 0; i < plankton.length; i++) {
        const p = plankton[i];
        const twinkle = 0.14 + Math.sin(elapsed * 2.2 + p.phase) * 0.08;
        ctx.fillStyle = i % 3 === 0 ? `rgba(168, 214, 172, ${twinkle})` : `rgba(222, 246, 255, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 10. Translucent pulsing moon jellyfish, baitfish school & gliding green sea turtle
      drawMoonJellyfish();
      drawBaitSchool();
      drawSeaTurtle();

      // 11. Living shaded reef fish
      for (let i = 0; i < fishes.length; i++) {
        drawFish(fishes[i]);
      }

      // 11b. Expanding concentric underwater click ripple rings
      for (let i = 0; i < state.rings.length; i++) {
        const rg = state.rings[i];
        if (rg.age < 0) continue;
        const t = rg.age / rg.maxAge;
        const ease = 1 - Math.pow(1 - t, 2.2);
        const rad = 3 + ease * rg.maxR;
        const alpha = (1 - t) * 0.48;
        ctx.strokeStyle = `rgba(218, 248, 255, ${alpha})`;
        ctx.lineWidth = 1.15 - t * 0.7;
        ctx.beginPath();
        ctx.ellipse(rg.x, rg.y, rad, rad * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 12. Submerged bottlenose dolphin
      if (!dolphin.airborne) {
        drawDolphin();
      }

      // 11. Crisp rising oxygen pearls
      ctx.lineWidth = 0.52;
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const fade = b.ambient
          ? Math.sin((b.life / b.maxLife) * Math.PI)
          : Math.max(0, 1 - b.life / b.maxLife);
        if (fade <= 0.02) continue;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(196, 236, 250, ${0.14 * fade})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(232, 250, 255, ${0.42 * fade})`;
        ctx.stroke();
      }

      // 12. Thick optical meniscus thickness & single glass-edge refraction along exact same surfaceY
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      traceSurfaceCurve(surfaceY, true);
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(155, 228, 250, 0.2)';
      ctx.stroke();

      ctx.beginPath();
      traceSurfaceCurve(surfaceY, true);
      ctx.lineWidth = 1.05;
      ctx.strokeStyle = meniscusRimGrad ?? 'rgba(226, 248, 255, 0.44)';
      ctx.stroke();

      // Subtle inner side-wall optical refraction tint (cached gradients, zero per-frame alloc)
      if (leftWallRefGrad) {
        ctx.fillStyle = leftWallRefGrad;
        ctx.fillRect(0, 0, 10, height);
      }
      if (rightWallRefGrad) {
        ctx.fillStyle = rightWallRefGrad;
        ctx.fillRect(width - 10, 0, 10, height);
      }

      ctx.restore();

      // Splash crowns & leaping dolphin cleanly above the waterline
      drawSplashCrowns();
      if (dolphin.airborne) {
        drawDolphin();
      }

      // Clear water droplets
      for (let i = 0; i < droplets.length; i++) {
        const d = droplets[i];
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(190, 232, 250, 0.56)';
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

    const ro = new ResizeObserver(() => {
      resize();
      updateSurfaceY();
      render();
    });
    ro.observe(canvas);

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
        state.velocities[i] = Math.sin(u * Math.PI * 2.5) * 0.9;
      }
      updateSurfaceY();
      render();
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
