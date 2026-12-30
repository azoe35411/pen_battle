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

export type CrossSection = 'round' | 'hex' | 'oct';
export type BodyFinish = 'anodized' | 'carbon' | 'matte' | 'chrome' | 'ceramic';
export type TrimFinish = 'silver' | 'gold' | 'gunmetal' | 'copper';
export type TailCapStyle = 'standard' | 'heavy_brass' | 'rubber_bumper';
export type RubberPosition = 'front' | 'center' | 'rear' | 'full';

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
  crossSection: CrossSection;
  bodyFinish: BodyFinish;
  trimFinish: TrimFinish;
  bodyColor: number;
  accentColor: number;
  rubberColor: number;
  glowIntensity: number; // 0.2 ~ 2.2
  length: number; // 1.8 ~ 3.1
  radius: number; // 0.075 ~ 0.19
  massScale: number; // 0.55 ~ 2.2
  balanceBias: number; // -0.35 (tail) ~ +0.35 (tip)
  powerScale: number; // 0.7 ~ 1.45
  restitution: number; // 0.15 ~ 0.85
  rubberRingCount: number; // 0 ~ 8
  rubberPosition: RubberPosition;
  fullSleeve: boolean;
  rubberFriction: number; // 0.3 ~ 1.8
  rubberBrake: number; // 0.05 ~ 1.0
  tailCap: TailCapStyle;
  hasClip: boolean;
}

export const DEFAULT_CUSTOM_PEN: CustomPenConfig = {
  name: '定制锋刃',
  baseType: 'fountain',
  crossSection: 'round',
  bodyFinish: 'anodized',
  trimFinish: 'silver',
  bodyColor: 0x1b293d,
  accentColor: 0x22d3ee,
  rubberColor: 0x222934,
  glowIntensity: 1.0,
  length: 2.52,
  radius: 0.132,
  massScale: 1.2,
  balanceBias: 0.0,
  powerScale: 1.0,
  restitution: 0.42,
  rubberRingCount: 4,
  rubberPosition: 'front',
  fullSleeve: false,
  rubberFriction: 1.05,
  rubberBrake: 0.5,
  tailCap: 'standard',
  hasClip: true,
};

export const DEFAULT_CUSTOM_SLOTS: CustomPenConfig[] = [
  { ...DEFAULT_CUSTOM_PEN },
  {
    ...DEFAULT_CUSTOM_PEN,
    name: '重锤钨钢',
    baseType: 'marker',
    crossSection: 'oct',
    bodyFinish: 'matte',
    trimFinish: 'gold',
    bodyColor: 0x2b241f,
    accentColor: 0xf97316,
    rubberColor: 0x181c24,
    length: 2.38,
    radius: 0.168,
    massScale: 1.75,
    balanceBias: 0.16,
    powerScale: 1.15,
    restitution: 0.28,
    rubberRingCount: 4,
    rubberPosition: 'center',
    fullSleeve: true,
    rubberFriction: 1.45,
    rubberBrake: 0.78,
    tailCap: 'heavy_brass',
    hasClip: false,
  },
  {
    ...DEFAULT_CUSTOM_PEN,
    name: '碳纤旋风',
    baseType: 'pencil',
    crossSection: 'hex',
    bodyFinish: 'carbon',
    trimFinish: 'gunmetal',
    bodyColor: 0x1e2632,
    accentColor: 0xa855f7,
    rubberColor: 0x2b1d2e,
    length: 2.74,
    radius: 0.095,
    massScale: 0.85,
    balanceBias: -0.2,
    powerScale: 1.22,
    restitution: 0.62,
    rubberRingCount: 6,
    rubberPosition: 'full',
    fullSleeve: false,
    rubberFriction: 0.92,
    rubberBrake: 0.36,
    tailCap: 'rubber_bumper',
    hasClip: true,
  },
];

export const BODY_COLOR_SWATCHES: { name: string; hex: number }[] = [
  { name: '暗钛蓝', hex: 0x1b293d },
  { name: '石墨灰', hex: 0x2a323f },
  { name: '曜石黑', hex: 0x14181f },
  { name: '深松青', hex: 0x143336 },
  { name: '绯铜棕', hex: 0x3f2422 },
  { name: '暗琥珀', hex: 0x3d2e18 },
  { name: '霜银白', hex: 0xc5cedb },
  { name: '星云紫', hex: 0x2b1f3b },
];

export const ACCENT_COLOR_SWATCHES: { name: string; hex: number }[] = [
  { name: '电光青', hex: 0x22d3ee },
  { name: '极光紫', hex: 0xa855f7 },
  { name: '翡翠绿', hex: 0x10b981 },
  { name: '熔岩橙', hex: 0xf97316 },
  { name: '玫瑰红', hex: 0xf43f5e },
  { name: '星辉金', hex: 0xeab308 },
  { name: '冰晶蓝', hex: 0x60a5fa },
  { name: '冷光白', hex: 0xe2e8f0 },
];

export const RUBBER_COLOR_SWATCHES: { name: string; hex: number }[] = [
  { name: '曜黑', hex: 0x222934 },
  { name: '钛灰', hex: 0x515b6b },
  { name: '暗红', hex: 0x6e2831 },
  { name: '青蓝', hex: 0x1d4b59 },
];

export const TRIM_FINISH_OPTIONS: { id: TrimFinish; label: string; color: number }[] = [
  { id: 'silver', label: '钛银', color: 0xd0d9e4 },
  { id: 'gold', label: '锻金', color: 0xdcb464 },
  { id: 'gunmetal', label: '枪灰', color: 0x5b6676 },
  { id: 'copper', label: '紫铜', color: 0xc87f5a },
];

export const BODY_FINISH_OPTIONS: { id: BodyFinish; label: string }[] = [
  { id: 'anodized', label: '阳极氧化' },
  { id: 'carbon', label: '编织碳纤' },
  { id: 'matte', label: '磨砂哑光' },
  { id: 'chrome', label: '镜面镀铬' },
  { id: 'ceramic', label: '高光陶瓷' },
];

export const CROSS_SECTION_OPTIONS: { id: CrossSection; label: string; segments: number }[] = [
  { id: 'round', label: '圆形', segments: 24 },
  { id: 'hex', label: '六角', segments: 6 },
  { id: 'oct', label: '八角', segments: 8 },
];

export const TAIL_CAP_OPTIONS: { id: TailCapStyle; label: string }[] = [
  { id: 'standard', label: '标准帽' },
  { id: 'heavy_brass', label: '钨钢重帽' },
  { id: 'rubber_bumper', label: '橡胶缓冲' },
];

export const RUBBER_POSITION_OPTIONS: { id: RubberPosition; label: string }[] = [
  { id: 'front', label: '偏尖' },
  { id: 'center', label: '居中' },
  { id: 'rear', label: '偏尾' },
  { id: 'full', label: '均布' },
];

export function computeRubberRingPositions(
  count: number,
  length: number,
  position: RubberPosition,
): number[] {
  if (count <= 0) return [];
  const xs: number[] = [];
  const center =
    position === 'front'
      ? length * 0.2
      : position === 'rear'
        ? -length * 0.2
        : 0;
  const maxSpan =
    position === 'full'
      ? length * 0.68
      : Math.min(length * 0.38, Math.max(0.14, (count - 1) * 0.14));

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    xs.push(center + (t - 0.5) * maxSpan);
  }
  return xs;
}

export interface PenSpec {
  type: PenType;
  visualBase: BasePenType;
  crossSection: CrossSection;
  bodyFinish: BodyFinish;
  trimFinish: TrimFinish;
  tailCap: TailCapStyle;
  label: string;
  length: number;
  radius: number;
  mass: number;
  balanceBias: number; // -0.35 ~ +0.35
  glowIntensity: number;
  linearDamping: number;
  angularDamping: number;
  restitution: number;
  friction: number;
  rubberFriction: number;
  rubberBrakeFactor: number;
  rubberRingCount: number;
  rubberPosition: RubberPosition;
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
    crossSection: 'round',
    bodyFinish: 'anodized',
    trimFinish: 'silver',
    tailCap: 'standard',
    label: '矢量圆珠笔',
    length: 2.34,
    radius: 0.112,
    mass: 1.0,
    balanceBias: 0.0,
    glowIntensity: 0.9,
    linearDamping: 0.16,
    angularDamping: 0.22,
    restitution: 0.48,
    friction: 0.26,
    rubberFriction: 0.86,
    rubberBrakeFactor: 0.34,
    rubberRingCount: 2,
    rubberPosition: 'front',
    rubberFullSleeve: false,
    rubberGripLabel: '双环阻尼',
    maxImpulse: 20.0,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x1e2c40,
    colorP2: 0x3b2226,
    accentColorP1: 0x22d3ee,
    accentColorP2: 0xf97316,
    rubberColor: 0x27303c,
  },
  fountain: {
    type: 'fountain',
    visualBase: 'fountain',
    crossSection: 'round',
    bodyFinish: 'ceramic',
    trimFinish: 'gold',
    tailCap: 'standard',
    label: '磁轴钢笔',
    length: 2.52,
    radius: 0.138,
    mass: 1.62,
    balanceBias: 0.06,
    glowIntensity: 0.9,
    linearDamping: 0.14,
    angularDamping: 0.23,
    restitution: 0.38,
    friction: 0.28,
    rubberFriction: 0.82,
    rubberBrakeFactor: 0.28,
    rubberRingCount: 2,
    rubberPosition: 'center',
    rubberFullSleeve: false,
    rubberGripLabel: '重型硅胶环',
    maxImpulse: 27.5,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x152536,
    colorP2: 0x321c22,
    accentColorP1: 0x38bdf8,
    accentColorP2: 0xfb923c,
    rubberColor: 0x242c37,
  },
  pencil: {
    type: 'pencil',
    visualBase: 'pencil',
    crossSection: 'hex',
    bodyFinish: 'carbon',
    trimFinish: 'gunmetal',
    tailCap: 'standard',
    label: '碳纤绘图笔',
    length: 2.46,
    radius: 0.098,
    mass: 0.78,
    balanceBias: -0.04,
    glowIntensity: 0.9,
    linearDamping: 0.2,
    angularDamping: 0.25,
    restitution: 0.36,
    friction: 0.34,
    rubberFriction: 0.94,
    rubberBrakeFactor: 0.44,
    rubberRingCount: 3,
    rubberPosition: 'front',
    rubberFullSleeve: false,
    rubberGripLabel: '三环防滑',
    maxImpulse: 16.5,
    hasClip: false,
    hexagonal: true,
    colorP1: 0x202733,
    colorP2: 0x2b2123,
    accentColorP1: 0x06b6d4,
    accentColorP2: 0xea580c,
    rubberColor: 0x252c36,
  },
  stylus: {
    type: 'stylus',
    visualBase: 'stylus',
    crossSection: 'round',
    bodyFinish: 'anodized',
    trimFinish: 'silver',
    tailCap: 'rubber_bumper',
    label: '战术触控笔',
    length: 2.42,
    radius: 0.118,
    mass: 1.12,
    balanceBias: 0.0,
    glowIntensity: 0.95,
    linearDamping: 0.28,
    angularDamping: 0.32,
    restitution: 0.24,
    friction: 0.44,
    rubberFriction: 1.25,
    rubberBrakeFactor: 0.72,
    rubberRingCount: 4,
    rubberPosition: 'center',
    rubberFullSleeve: true,
    rubberGripLabel: '全握橡胶套 · 强减速',
    maxImpulse: 21.0,
    hasClip: false,
    hexagonal: false,
    colorP1: 0x283548,
    colorP2: 0x422a24,
    accentColorP1: 0x67e8f9,
    accentColorP2: 0xfdba74,
    rubberColor: 0x1d232d,
  },
  marker: {
    type: 'marker',
    visualBase: 'marker',
    crossSection: 'round',
    bodyFinish: 'matte',
    trimFinish: 'gunmetal',
    tailCap: 'heavy_brass',
    label: '双头记号笔',
    length: 2.26,
    radius: 0.162,
    mass: 1.42,
    balanceBias: 0.0,
    glowIntensity: 0.9,
    linearDamping: 0.24,
    angularDamping: 0.3,
    restitution: 0.28,
    friction: 0.38,
    rubberFriction: 1.15,
    rubberBrakeFactor: 0.62,
    rubberRingCount: 2,
    rubberPosition: 'center',
    rubberFullSleeve: false,
    rubberGripLabel: '双宽橡胶圈 · 急停',
    maxImpulse: 24.5,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x17202e,
    colorP2: 0x2d1f20,
    accentColorP1: 0x0ea5e9,
    accentColorP2: 0xf97316,
    rubberColor: 0x1d222b,
  },
  fineliner: {
    type: 'fineliner',
    visualBase: 'fineliner',
    crossSection: 'round',
    bodyFinish: 'chrome',
    trimFinish: 'silver',
    tailCap: 'standard',
    label: '极光针管笔',
    length: 2.58,
    radius: 0.088,
    mass: 0.68,
    balanceBias: 0.04,
    glowIntensity: 1.0,
    linearDamping: 0.17,
    angularDamping: 0.22,
    restitution: 0.45,
    friction: 0.28,
    rubberFriction: 1.02,
    rubberBrakeFactor: 0.5,
    rubberRingCount: 5,
    rubberPosition: 'front',
    rubberFullSleeve: false,
    rubberGripLabel: '五联微距圈',
    maxImpulse: 15.2,
    hasClip: true,
    hexagonal: false,
    colorP1: 0x1a2838,
    colorP2: 0x382026,
    accentColorP1: 0x22d3ee,
    accentColorP2: 0xf43f5e,
    rubberColor: 0x222934,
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
  const tailMassBonus = custom.tailCap === 'heavy_brass' ? 1.18 : 1.0;
  const tailBalanceShift =
    custom.tailCap === 'heavy_brass' ? -0.14 : custom.tailCap === 'rubber_bumper' ? -0.04 : 0;
  const mass = Math.max(0.42, Math.min(3.4, base.mass * custom.massScale * tailMassBonus));
  const clampedBias = Math.max(-0.38, Math.min(0.38, custom.balanceBias + tailBalanceShift));
  const ringLabel = custom.fullSleeve
    ? '全握硅胶套'
    : custom.rubberRingCount === 0
      ? '无胶圈'
      : `${custom.rubberRingCount}环橡胶`;

  return {
    ...base,
    type: 'custom',
    visualBase: custom.baseType,
    crossSection: custom.crossSection,
    bodyFinish: custom.bodyFinish,
    trimFinish: custom.trimFinish,
    tailCap: custom.tailCap,
    label: custom.name.trim() || '定制笔',
    length: custom.length,
    radius: custom.radius,
    mass,
    balanceBias: clampedBias,
    glowIntensity: custom.glowIntensity,
    restitution: custom.restitution,
    rubberFriction: custom.rubberFriction,
    rubberBrakeFactor: custom.rubberBrake,
    rubberRingCount: custom.rubberRingCount,
    rubberPosition: custom.rubberPosition,
    rubberFullSleeve: custom.fullSleeve,
    rubberGripLabel: ringLabel,
    maxImpulse: Math.max(10, Math.min(44, mass * 19.0 * custom.powerScale)),
    hasClip: custom.hasClip,
    hexagonal: custom.crossSection === 'hex',
    colorP1: custom.bodyColor,
    colorP2: custom.bodyColor,
    accentColorP1: custom.accentColor,
    accentColorP2: custom.accentColor,
    rubberColor: custom.rubberColor,
  };
}

export function generateRandomCustomPen(baseName = '随机原型'): CustomPenConfig {
  const rand = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    name: baseName,
    baseType: rand(BASE_PEN_ORDER),
    crossSection: rand(CROSS_SECTION_OPTIONS).id,
    bodyFinish: rand(BODY_FINISH_OPTIONS).id,
    trimFinish: rand(TRIM_FINISH_OPTIONS).id,
    bodyColor: rand(BODY_COLOR_SWATCHES).hex,
    accentColor: rand(ACCENT_COLOR_SWATCHES).hex,
    rubberColor: rand(RUBBER_COLOR_SWATCHES).hex,
    glowIntensity: Number((0.6 + Math.random() * 1.4).toFixed(1)),
    length: Number((1.95 + Math.random() * 1.05).toFixed(2)),
    radius: Number((0.085 + Math.random() * 0.09).toFixed(3)),
    massScale: Number((0.7 + Math.random() * 1.3).toFixed(2)),
    balanceBias: Number(((Math.random() - 0.5) * 0.6).toFixed(2)),
    powerScale: Number((0.8 + Math.random() * 0.55).toFixed(2)),
    restitution: Number((0.2 + Math.random() * 0.55).toFixed(2)),
    rubberRingCount: Math.floor(Math.random() * 9),
    rubberPosition: rand(RUBBER_POSITION_OPTIONS).id,
    fullSleeve: Math.random() > 0.65,
    rubberFriction: Number((0.45 + Math.random() * 1.2).toFixed(2)),
    rubberBrake: Number((0.15 + Math.random() * 0.78).toFixed(2)),
    tailCap: rand(TAIL_CAP_OPTIONS).id,
    hasClip: Math.random() > 0.35,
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
  customSlots: CustomPenConfig[];
  activeSlotIndex: number;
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
