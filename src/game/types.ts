export type GameMode = '5v5' | '3v3' | '1v1' | 'local';
export type ArenaId = 'standard' | 'glide' | 'grip';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type PenType =
  | 'ballpoint'
  | 'fountain'
  | 'pencil'
  | 'stylus'
  | 'marker'
  | 'fineliner';
export type Team = 'p1' | 'p2';
export type CameraPreset = 'angled' | 'top' | 'side';
export type GamePhase =
  | 'title'
  | 'aiming'
  | 'ai_thinking'
  | 'simulating'
  | 'round_end'
  | 'match_end';

export interface PenSpec {
  type: PenType;
  label: string;
  length: number;
  radius: number;
  mass: number;
  linearDamping: number;
  angularDamping: number;
  restitution: number;
  friction: number;
  /** Real rubber O-ring / silicone sleeve friction & rolling-brake multiplier */
  rubberFriction: number;
  rubberBrakeFactor: number;
  rubberRingCount: number;
  rubberGripLabel: string;
  maxImpulse: number;
  hasClip: boolean;
  hexagonal: boolean;
  colorP1: number;
  colorP2: number;
  accentColorP1: number;
  accentColorP2: number;
  rubberColor: number;
}

export const DESK_WIDTH = 14.8;
export const DESK_DEPTH = 9.8;
export const DESK_THICKNESS = 0.54;
export const FLOOR_Y = -6.8;

export const PEN_SPECS: Record<PenType, PenSpec> = {
  ballpoint: {
    type: 'ballpoint',
    label: '矢量圆珠笔',
    length: 2.34,
    radius: 0.112,
    mass: 1.0,
    linearDamping: 0.16,
    angularDamping: 0.22,
    restitution: 0.48,
    friction: 0.26,
    rubberFriction: 0.86,
    rubberBrakeFactor: 0.34,
    rubberRingCount: 2,
    rubberGripLabel: '双环阻尼',
    maxImpulse: 20.0,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x1e2c40, // Dark slate anodized blue
    colorP2: 0x3b2226, // Dark anodized crimson-bronze
    accentColorP1: 0x22d3ee, // Electric cyan trim
    accentColorP2: 0xf97316, // Amber-coral trim
    rubberColor: 0x11161d,
  },
  fountain: {
    type: 'fountain',
    label: '磁轴钢笔',
    length: 2.52,
    radius: 0.138,
    mass: 1.62,
    linearDamping: 0.14,
    angularDamping: 0.23,
    restitution: 0.38,
    friction: 0.28,
    rubberFriction: 0.82,
    rubberBrakeFactor: 0.28,
    rubberRingCount: 2,
    rubberGripLabel: '重型硅胶环',
    maxImpulse: 27.5,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x152536, // Machined titanium navy
    colorP2: 0x321c22, // Gunmetal burgundy
    accentColorP1: 0x38bdf8, // Sky alloy glow
    accentColorP2: 0xfb923c, // Plasma orange glow
    rubberColor: 0x101318,
  },
  pencil: {
    type: 'pencil',
    label: '碳纤绘图笔',
    length: 2.46,
    radius: 0.098,
    mass: 0.78,
    linearDamping: 0.2,
    angularDamping: 0.25,
    restitution: 0.36,
    friction: 0.34,
    rubberFriction: 0.94,
    rubberBrakeFactor: 0.44,
    rubberRingCount: 3,
    rubberGripLabel: '三环防滑',
    maxImpulse: 16.5,
    hasClip: false,
    hexagonal: true,
    colorP1: 0x202733, // Woven carbon graphite
    colorP2: 0x2b2123, // Warm carbon slate
    accentColorP1: 0x06b6d4,
    accentColorP2: 0xea580c,
    rubberColor: 0x171b22,
  },
  stylus: {
    type: 'stylus',
    label: '战术触控笔',
    length: 2.42,
    radius: 0.118,
    mass: 1.12,
    linearDamping: 0.28,
    angularDamping: 0.32,
    restitution: 0.24,
    friction: 0.44,
    rubberFriction: 1.25,
    rubberBrakeFactor: 0.72,
    rubberRingCount: 4,
    rubberGripLabel: '全握橡胶套 · 强减速',
    maxImpulse: 21.0,
    hasClip: false,
    hexagonal: false,
    colorP1: 0x283548, // Brushed titanium blue
    colorP2: 0x422a24, // Matte bronze alloy
    accentColorP1: 0x67e8f9,
    accentColorP2: 0xfdba74,
    rubberColor: 0x0d1117,
  },
  marker: {
    type: 'marker',
    label: '双头记号笔',
    length: 2.26,
    radius: 0.162,
    mass: 1.42,
    linearDamping: 0.24,
    angularDamping: 0.3,
    restitution: 0.28,
    friction: 0.38,
    rubberFriction: 1.15,
    rubberBrakeFactor: 0.62,
    rubberRingCount: 2,
    rubberGripLabel: '双宽橡胶圈 · 急停',
    maxImpulse: 24.5,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x17202e, // Matte obsidian polymer
    colorP2: 0x2d1f20, // Matte dark ember polymer
    accentColorP1: 0x0ea5e9,
    accentColorP2: 0xf97316,
    rubberColor: 0x0b0f15,
  },
  fineliner: {
    type: 'fineliner',
    label: '极光针管笔',
    length: 2.58,
    radius: 0.088,
    mass: 0.68,
    linearDamping: 0.17,
    angularDamping: 0.22,
    restitution: 0.45,
    friction: 0.28,
    rubberFriction: 1.02,
    rubberBrakeFactor: 0.5,
    rubberRingCount: 5,
    rubberGripLabel: '五联微距圈',
    maxImpulse: 15.2,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x1a2838,
    colorP2: 0x382026,
    accentColorP1: 0x22d3ee,
    accentColorP2: 0xf43f5e,
    rubberColor: 0x12161d,
  },
};

export const PEN_ORDER: PenType[] = [
  'ballpoint',
  'fountain',
  'pencil',
  'stylus',
  'marker',
  'fineliner',
];

export interface ArenaDef {
  id: ArenaId;
  name: string;
  subtitle: string;
  deskFriction: number;
  deskRestitution: number;
  gridColor: string;
  surfaceTint: string;
}

export const ARENAS: ArenaDef[] = [
  {
    id: 'standard',
    name: '标准台',
    subtitle: '均衡阻尼',
    deskFriction: 0.34,
    deskRestitution: 0.24,
    gridColor: 'rgba(56, 189, 248, 0.22)',
    surfaceTint: '#111824',
  },
  {
    id: 'glide',
    name: '磁滑面',
    subtitle: '低阻高速',
    deskFriction: 0.16,
    deskRestitution: 0.32,
    gridColor: 'rgba(103, 232, 249, 0.30)',
    surfaceTint: '#0e1926',
  },
  {
    id: 'grip',
    name: '高阻场',
    subtitle: '橡胶急停',
    deskFriction: 0.62,
    deskRestitution: 0.18,
    gridColor: 'rgba(251, 146, 60, 0.24)',
    surfaceTint: '#171921',
  },
];

export interface AimHUDState {
  active: boolean;
  powerPct: number;
  offsetLabel: string;
  penLabel: string;
  rubberLabel: string;
}

export interface GameSnapshot {
  phase: GamePhase;
  mode: GameMode;
  arenaId: ArenaId;
  difficulty: Difficulty;
  turn: Team;
  round: number;
  scoreP1: number;
  scoreP2: number;
  aliveP1: number;
  aliveP2: number;
  selectedPenType: PenType;
  cameraPreset: CameraPreset;
  muted: boolean;
  roundWinner: Team | 'draw' | null;
  matchWinner: Team | null;
  winStreak: number;
  totalWins: number;
  aim: AimHUDState;
  lastEvent: string;
}
