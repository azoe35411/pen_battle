export type GameMode = '5v5' | '3v3' | '1v1' | 'ffa' | 'local';
export type ArenaId = 'standard' | 'glide' | 'grip';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type BasePenType =
  | 'ballpoint'
  | 'fountain'
  | 'pencil'
  | 'stylus'
  | 'marker'
  | 'fineliner';
export type PenType = BasePenType | 'custom';
export type AiPenChoice = 'random' | PenType;

export type Team =
  | 'p1'
  | 'p2'
  | 'ffa0'
  | 'ffa1'
  | 'ffa2'
  | 'ffa3'
  | 'ffa4'
  | 'ffa5';

export type CameraPreset = 'angled' | 'top' | 'side';
export type GamePhase =
  | 'title'
  | 'aiming'
  | 'ai_thinking'
  | 'simulating'
  | 'round_end'
  | 'match_end';

export interface CustomPenConfig {
  name: string;
  baseType: BasePenType;
  bodyColor: number;
  accentColor: number;
  length: number; // 1.95 ~ 2.90
  radius: number; // 0.085 ~ 0.175
  massScale: number; // 0.65 ~ 1.75
  rubberMode: 'none' | 'rings2' | 'rings4' | 'rings6' | 'sleeve';
  hasClip: boolean;
}

export const DEFAULT_CUSTOM_PEN: CustomPenConfig = {
  name: '定制锋刃',
  baseType: 'fountain',
  bodyColor: 0x1b293d,
  accentColor: 0x22d3ee,
  length: 2.52,
  radius: 0.132,
  massScale: 1.2,
  rubberMode: 'rings4',
  hasClip: true,
};

export const BODY_COLOR_SWATCHES: { name: string; hex: number }[] = [
  { name: '暗钛蓝', hex: 0x1b293d },
  { name: '石墨灰', hex: 0x2a323f },
  { name: '曜石黑', hex: 0x14181f },
  { name: '深松青', hex: 0x143336 },
  { name: '绯铜棕', hex: 0x3f2422 },
  { name: '暗琥珀', hex: 0x3d2e18 },
];

export const ACCENT_COLOR_SWATCHES: { name: string; hex: number }[] = [
  { name: '电光青', hex: 0x22d3ee },
  { name: '极光紫', hex: 0xa855f7 },
  { name: '翡翠绿', hex: 0x10b981 },
  { name: '熔岩橙', hex: 0xf97316 },
  { name: '玫瑰红', hex: 0xf43f5e },
  { name: '星辉金', hex: 0xeab308 },
];

export const RUBBER_MODE_OPTIONS: {
  id: CustomPenConfig['rubberMode'];
  label: string;
  rings: number;
  friction: number;
  brake: number;
}[] = [
  { id: 'none', label: '无胶圈', rings: 0, friction: 0.24, brake: 0.1 },
  { id: 'rings2', label: '2环', rings: 2, friction: 0.84, brake: 0.34 },
  { id: 'rings4', label: '4环', rings: 4, friction: 1.04, brake: 0.52 },
  { id: 'rings6', label: '6环', rings: 6, friction: 1.18, brake: 0.64 },
  { id: 'sleeve', label: '全握套', rings: 4, friction: 1.32, brake: 0.78 },
];

export interface PenSpec {
  type: PenType;
  visualBase: BasePenType;
  label: string;
  length: number;
  radius: number;
  mass: number;
  linearDamping: number;
  angularDamping: number;
  restitution: number;
  friction: number;
  rubberFriction: number;
  rubberBrakeFactor: number;
  rubberRingCount: number;
  rubberFullSleeve: boolean;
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

export const PEN_SPECS: Record<BasePenType, PenSpec> = {
  ballpoint: {
    type: 'ballpoint',
    visualBase: 'ballpoint',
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
    rubberFullSleeve: false,
    rubberGripLabel: '双环阻尼',
    maxImpulse: 20.0,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x1e2c40,
    colorP2: 0x3b2226,
    accentColorP1: 0x22d3ee,
    accentColorP2: 0xf97316,
    rubberColor: 0x11161d,
  },
  fountain: {
    type: 'fountain',
    visualBase: 'fountain',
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
    rubberFullSleeve: false,
    rubberGripLabel: '重型硅胶环',
    maxImpulse: 27.5,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x152536,
    colorP2: 0x321c22,
    accentColorP1: 0x38bdf8,
    accentColorP2: 0xfb923c,
    rubberColor: 0x101318,
  },
  pencil: {
    type: 'pencil',
    visualBase: 'pencil',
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
    rubberFullSleeve: false,
    rubberGripLabel: '三环防滑',
    maxImpulse: 16.5,
    hasClip: false,
    hexagonal: true,
    colorP1: 0x202733,
    colorP2: 0x2b2123,
    accentColorP1: 0x06b6d4,
    accentColorP2: 0xea580c,
    rubberColor: 0x171b22,
  },
  stylus: {
    type: 'stylus',
    visualBase: 'stylus',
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
    rubberFullSleeve: true,
    rubberGripLabel: '全握橡胶套 · 强减速',
    maxImpulse: 21.0,
    hasClip: false,
    hexagonal: false,
    colorP1: 0x283548,
    colorP2: 0x422a24,
    accentColorP1: 0x67e8f9,
    accentColorP2: 0xfdba74,
    rubberColor: 0x0d1117,
  },
  marker: {
    type: 'marker',
    visualBase: 'marker',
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
    rubberFullSleeve: false,
    rubberGripLabel: '双宽橡胶圈 · 急停',
    maxImpulse: 24.5,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x17202e,
    colorP2: 0x2d1f20,
    accentColorP1: 0x0ea5e9,
    accentColorP2: 0xf97316,
    rubberColor: 0x0b0f15,
  },
  fineliner: {
    type: 'fineliner',
    visualBase: 'fineliner',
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
    rubberFullSleeve: false,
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

export const BASE_PEN_ORDER: BasePenType[] = [
  'ballpoint',
  'fountain',
  'pencil',
  'stylus',
  'marker',
  'fineliner',
];

export const ALL_PEN_ORDER: PenType[] = [...BASE_PEN_ORDER, 'custom'];

export function resolvePenSpec(type: PenType, custom: CustomPenConfig): PenSpec {
  if (type !== 'custom') {
    return PEN_SPECS[type];
  }
  const base = PEN_SPECS[custom.baseType];
  const rm =
    RUBBER_MODE_OPTIONS.find((r) => r.id === custom.rubberMode) ||
    RUBBER_MODE_OPTIONS[2];
  const mass = Math.max(0.45, Math.min(2.8, base.mass * custom.massScale));
  return {
    ...base,
    type: 'custom',
    visualBase: custom.baseType,
    label: custom.name.trim() || '定制笔',
    length: custom.length,
    radius: custom.radius,
    mass,
    rubberFriction: rm.friction,
    rubberBrakeFactor: rm.brake,
    rubberRingCount: rm.rings,
    rubberFullSleeve: custom.rubberMode === 'sleeve',
    rubberGripLabel: rm.label,
    maxImpulse: Math.max(12, Math.min(36, mass * 19.2)),
    hasClip: custom.hasClip,
    colorP1: custom.bodyColor,
    colorP2: custom.bodyColor,
    accentColorP1: custom.accentColor,
    accentColorP2: custom.accentColor,
  };
}

export const FFA_PALETTE: { team: Team; name: string; accent: number; hexStr: string }[] = [
  { team: 'ffa0', name: '我方', accent: 0x22d3ee, hexStr: '#22d3ee' },
  { team: 'ffa1', name: 'AI·橙', accent: 0xf97316, hexStr: '#fb923c' },
  { team: 'ffa2', name: 'AI·紫', accent: 0xa855f7, hexStr: '#c084fc' },
  { team: 'ffa3', name: 'AI·绿', accent: 0x10b981, hexStr: '#34d399' },
  { team: 'ffa4', name: 'AI·红', accent: 0xf43f5e, hexStr: '#fb7185' },
  { team: 'ffa5', name: 'AI·金', accent: 0xeab308, hexStr: '#facc15' },
];

export function getTeamColorHex(team: Team): number {
  if (team === 'p1') return 0x22d3ee;
  if (team === 'p2') return 0xf97316;
  const f = FFA_PALETTE.find((x) => x.team === team);
  return f ? f.accent : 0x22d3ee;
}

export function getTeamLabel(team: Team, mode: GameMode): string {
  if (mode === 'ffa') {
    const f = FFA_PALETTE.find((x) => x.team === team);
    return f ? f.name : '选手';
  }
  if (mode === 'local') {
    return team === 'p1' ? '蓝方' : '橙方';
  }
  return team === 'p1' ? '我方' : '对手';
}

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
  aliveTotal: number;
  playerRank: number | null;
  selectedPenType: PenType;
  aiPenChoice: AiPenChoice;
  customPen: CustomPenConfig;
  customizing: boolean;
  cameraPreset: CameraPreset;
  muted: boolean;
  roundWinner: Team | 'draw' | null;
  matchWinner: Team | null;
  winStreak: number;
  totalWins: number;
  aim: AimHUDState;
  lastEvent: string;
}
