import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  buildPenMesh,
  buildTechDeskEnvironment,
  buildTurnHaloMesh,
} from './models';
import { ContactEventPayload, DeskPhysicsWorld, PhysicsPen } from './physics';
import { createTechTextures, TechTextureBundle } from './textures';
import {
  AiPenChoice,
  ARENAS,
  ArenaId,
  BASE_PEN_ORDER,
  CameraPreset,
  CustomPenConfig,
  DEFAULT_CUSTOM_SLOTS,
  DESK_DEPTH,
  DESK_WIDTH,
  Difficulty,
  FFA_PALETTE,
  GameMode,
  GamePhase,
  GameSnapshot,
  generateRandomCustomPen,
  getTeamColorHex,
  getTeamLabel,
  PenType,
  resolvePenSpec,
  Team,
} from './types';

interface VisualPenEntry {
  phys: PhysicsPen;
  mesh: THREE.Group;
  hitProxy: THREE.Mesh;
  halo: THREE.Mesh;
}

interface SparkParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

const STORAGE_KEY = 'desk_flick_tech_v4';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scaleVec = new THREE.Vector3();
const _color = new THREE.Color();
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.14);

const CAMERA_PRESETS: Record<CameraPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  angled: {
    pos: new THREE.Vector3(0, 9.6, 12.6),
    target: new THREE.Vector3(0, -0.2, 0.2),
  },
  top: {
    pos: new THREE.Vector3(0, 15.6, 2.2),
    target: new THREE.Vector3(0, 0, 0.05),
  },
  side: {
    pos: new THREE.Vector3(12.2, 5.8, 8.2),
    target: new THREE.Vector3(0, -0.15, 0),
  },
};

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function randomBasePen(): PenType {
  return BASE_PEN_ORDER[Math.floor(Math.random() * BASE_PEN_ORDER.length)];
}

function loadPrefs(): Partial<{
  mode: GameMode;
  arenaId: ArenaId;
  difficulty: Difficulty;
  selectedPenType: PenType;
  aiPenChoice: AiPenChoice;
  customSlots: CustomPenConfig[];
  activeSlotIndex: number;
  muted: boolean;
  winStreak: number;
  totalWins: number;
}> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export class DeskFlickEngine {
  private readonly container: HTMLElement;
  private readonly onSnapshot: (snap: GameSnapshot) => void;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly textures: TechTextureBundle;
  private readonly deskTopMaterial: THREE.MeshStandardMaterial;
  private readonly audio: SoundEngine;
  private readonly physics: DeskPhysicsWorld;

  private readonly entityGroup = new THREE.Group();
  private penEntries: VisualPenEntry[] = [];
  private previewPenMesh: THREE.Group | null = null;

  // Precision laser aiming gizmos
  private readonly aimGroup = new THREE.Group();
  private readonly anchorRing: THREE.Mesh;
  private readonly aimArrowLine: THREE.Line;
  private readonly aimArrowHead: THREE.Mesh;
  private readonly pullBandLine: THREE.Line;
  private readonly trajectoryDots: THREE.InstancedMesh;
  private readonly spinArcLine: THREE.Line;

  // Impact spark pool
  private readonly sparksMesh: THREE.InstancedMesh;
  private readonly sparks: SparkParticle[] = [];
  private static readonly MAX_SPARKS = 56;

  // Game state
  private phase: GamePhase = 'title';
  private mode: GameMode = '5v5';
  private arenaId: ArenaId = 'standard';
  private difficulty: Difficulty = 'normal';
  private selectedPenType: PenType = 'stylus';
  private aiPenChoice: AiPenChoice = 'random';
  private customSlots: CustomPenConfig[] = DEFAULT_CUSTOM_SLOTS.map((s) => ({ ...s }));
  private activeSlotIndex = 0;
  private customPen: CustomPenConfig = { ...DEFAULT_CUSTOM_SLOTS[0] };
  private customizing = false;
  private cameraPreset: CameraPreset = 'angled';
  private turn: Team = 'p1';
  private ffaTurnIndex = 0;
  private round = 1;
  private scoreP1 = 0;
  private scoreP2 = 0;
  private playerRank: number | null = null;
  private roundWinner: Team | 'draw' | null = null;
  private matchWinner: Team | null = null;
  private winStreak = 0;
  private totalWins = 0;
  private lastEvent = '';

  // Drag / slingshot aiming state
  private draggingPen: VisualPenEntry | null = null;
  private dragLocalX = 0;
  private dragPowerNorm = 0;
  private dragDirXZ = { x: 0, z: -1 };
  private dragWorldAnchor = new THREE.Vector3();
  private hoveredPen: VisualPenEntry | null = null;
  private aimOffsetLabel = '';

  // Timing, damping & drama
  private frameId = 0;
  private disposed = false;
  private lastTs = 0;
  private simulateElapsed = 0;
  private simSlowMoTimer = 0;
  private cameraShake = 0;
  private cameraTransitionActive = false;
  private cameraGoalPos = CAMERA_PRESETS.angled.pos.clone();
  private cameraGoalTarget = CAMERA_PRESETS.angled.target.clone();
  private aiTimer = 0;
  private aiPlan: {
    entry: VisualPenEntry;
    dir: { x: number; z: number };
    power: number;
    localX: number;
    previewDuration: number;
    elapsed: number;
  } | null = null;
  private lastSnapshotEmit = 0;
  private lastHoverRaycast = 0;

  private readonly handleResizeBound: () => void;
  private readonly handlePointerDownBound: (e: PointerEvent) => void;
  private readonly handlePointerMoveBound: (e: PointerEvent) => void;
  private readonly handlePointerUpBound: (e: PointerEvent) => void;
  private readonly handleKeyDownBound: (e: KeyboardEvent) => void;
  private readonly handleContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareGl();

    const prefs = loadPrefs();
    if (prefs.mode && ['5v5', '3v3', '1v1', 'ffa', 'local'].includes(prefs.mode)) {
      this.mode = prefs.mode;
    }
    if (prefs.arenaId && ARENAS.some((a) => a.id === prefs.arenaId)) {
      this.arenaId = prefs.arenaId;
    }
    if (prefs.difficulty) this.difficulty = prefs.difficulty;
    if (prefs.selectedPenType) this.selectedPenType = prefs.selectedPenType;
    if (prefs.aiPenChoice) this.aiPenChoice = prefs.aiPenChoice;
    if (Array.isArray(prefs.customSlots) && prefs.customSlots.length === 3) {
      this.customSlots = prefs.customSlots.map((slot, idx) => ({
        ...DEFAULT_CUSTOM_SLOTS[idx],
        ...(slot || {}),
      }));
    }
    if (typeof prefs.activeSlotIndex === 'number' && prefs.activeSlotIndex >= 0 && prefs.activeSlotIndex < 3) {
      this.activeSlotIndex = Math.floor(prefs.activeSlotIndex);
    }
    this.customPen = { ...this.customSlots[this.activeSlotIndex] };
    if (typeof prefs.winStreak === 'number') this.winStreak = prefs.winStreak;
    if (typeof prefs.totalWins === 'number') this.totalWins = prefs.totalWins;

    this.audio = new SoundEngine(Boolean(prefs.muted));

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0f17);
    this.scene.fog = new THREE.Fog(0x0b0f17, 24, 58);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 100);
    this.camera.position.copy(CAMERA_PRESETS.angled.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.angled.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 23.0;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });
    this.controls.update();

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf1f6ff, 2.2);
    keyLight.position.set(7.5, 14.5, 8.2);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 40;
    const shadowBound = 11.5;
    keyLight.shadow.camera.left = -shadowBound;
    keyLight.shadow.camera.right = shadowBound;
    keyLight.shadow.camera.top = shadowBound;
    keyLight.shadow.camera.bottom = -shadowBound;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfed7aa, 0.85);
    rimLight.position.set(-9.5, 7.0, -10.0);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createTechTextures(maxAniso);
    const deskEnv = buildTechDeskEnvironment(this.textures);
    this.deskTopMaterial = deskEnv.topMaterial;
    this.deskTopMaterial.map = this.textures.deskTopMaps[this.arenaId];
    this.scene.add(deskEnv.group);
    this.scene.add(this.entityGroup);

    this.physics = new DeskPhysicsWorld((ev) => this.handlePhysicsContact(ev));
    this.physics.setArenaPhysics(this.arenaId);

    // Laser aiming gizmos
    this.anchorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.21, 24),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    );
    this.anchorRing.rotation.x = -Math.PI / 2;
    this.aimGroup.add(this.anchorRing);

    this.aimArrowLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.95 }),
    );
    this.aimGroup.add(this.aimArrowLine);

    const arrowHeadGeo = new THREE.ConeGeometry(0.17, 0.42, 12);
    arrowHeadGeo.rotateX(Math.PI / 2);
    this.aimArrowHead = new THREE.Mesh(
      arrowHeadGeo,
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.95 }),
    );
    this.aimGroup.add(this.aimArrowHead);

    this.pullBandLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.72 }),
    );
    this.aimGroup.add(this.pullBandLine);

    const dotGeo = new THREE.CircleGeometry(0.072, 12);
    dotGeo.rotateX(-Math.PI / 2);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.trajectoryDots = new THREE.InstancedMesh(dotGeo, dotMat, 14);
    this.trajectoryDots.frustumCulled = false;
    this.aimGroup.add(this.trajectoryDots);

    const spinPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) spinPts.push(new THREE.Vector3());
    this.spinArcLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(spinPts),
      new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.88 }),
    );
    this.aimGroup.add(this.spinArcLine);

    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);

    // Impact sparks
    const sparkGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.sparksMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, DeskFlickEngine.MAX_SPARKS);
    this.sparksMesh.frustumCulled = false;
    this.scene.add(this.sparksMesh);
    for (let i = 0; i < DeskFlickEngine.MAX_SPARKS; i++) {
      this.sparks.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.35,
        scale: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.sparksMesh.setMatrixAt(i, _mat4);
    }
    this.sparksMesh.instanceMatrix.needsUpdate = true;

    this.handleResizeBound = this.onResize.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleContextLostBound = (e: Event) => e.preventDefault();

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    window.addEventListener('pointercancel', this.handlePointerUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);

    this.setupRoundEntities(false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitSnapshot(true);

    this.lastTs = performance.now();
    this.scheduleNextFrame();
  }

  private savePrefs(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mode: this.mode,
          arenaId: this.arenaId,
          difficulty: this.difficulty,
          selectedPenType: this.selectedPenType,
          aiPenChoice: this.aiPenChoice,
          customSlots: this.customSlots,
          activeSlotIndex: this.activeSlotIndex,
          muted: this.audio.isMuted(),
          winStreak: this.winStreak,
          totalWins: this.totalWins,
        }),
      );
    } catch {
      // ignore storage errors
    }
  }

  private isHumanTurn(): boolean {
    if (this.phase !== 'aiming') return false;
    if (this.mode === 'local') return true;
    if (this.mode === 'ffa') return this.turn === 'ffa0';
    return this.turn === 'p1';
  }

  // ---- Public UI Control API ----

  public startGame(): void {
    this.audio.unlock();
    this.customizing = false;
    this.clearPreviewPen();
    this.round = 1;
    this.scoreP1 = 0;
    this.scoreP2 = 0;
    this.playerRank = null;
    this.roundWinner = null;
    this.matchWinner = null;
    this.ffaTurnIndex = 0;
    this.turn = this.mode === 'ffa' ? 'ffa0' : 'p1';
    this.lastEvent =
      this.mode === 'ffa' ? '大乱斗开始：成为最后一支留在台面的笔' : '拖动己方任意笔身蓄力弹射';
    this.setupRoundEntities(true);
    this.phase = 'aiming';
    this.setCameraPreset('angled');
    this.emitSnapshot(true);
  }

  public nextRound(): void {
    this.audio.unlock();
    if (this.phase === 'match_end' || this.mode === 'ffa') {
      this.startGame();
      return;
    }
    this.round += 1;
    this.roundWinner = null;
    this.turn = this.round % 2 === 1 ? 'p1' : 'p2';
    this.setupRoundEntities(true);
    if (this.turn === 'p2' && this.mode !== 'local') {
      this.phase = 'ai_thinking';
      this.aiTimer = 0.55;
      this.aiPlan = null;
      this.lastEvent = '对手正在锁定目标';
    } else {
      this.phase = 'aiming';
      this.lastEvent =
        this.mode === 'local'
          ? this.turn === 'p1'
            ? '轮到蓝方出击'
            : '轮到橙方出击'
          : '轮到你出击';
    }
    this.setCameraPreset('angled');
    this.emitSnapshot(true);
  }

  public setMode(mode: GameMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.savePrefs();
    if (this.customizing) {
      this.emitSnapshot(true);
      return;
    }
    if (this.phase !== 'title') {
      this.startGame();
    } else {
      this.setupRoundEntities(false);
      this.emitSnapshot(true);
    }
  }

  public setArena(arenaId: ArenaId): void {
    if (this.arenaId === arenaId) return;
    this.arenaId = arenaId;
    this.deskTopMaterial.map = this.textures.deskTopMaps[arenaId];
    this.deskTopMaterial.needsUpdate = true;
    this.physics.setArenaPhysics(arenaId);
    this.savePrefs();
    this.emitSnapshot(true);
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.savePrefs();
    this.emitSnapshot(true);
  }

  public setPenType(type: PenType): void {
    if (this.selectedPenType === type) return;
    this.selectedPenType = type;
    this.savePrefs();
    if (!this.customizing) {
      if (this.phase === 'title') {
        this.setupRoundEntities(false);
      } else if (
        (this.mode === '1v1' || this.mode === 'local' || this.mode === 'ffa') &&
        this.phase === 'aiming' &&
        this.round === 1 &&
        this.scoreP1 === 0 &&
        this.scoreP2 === 0
      ) {
        this.setupRoundEntities(true);
      }
    }
    this.emitSnapshot(true);
  }

  public setAiPenChoice(choice: AiPenChoice): void {
    if (this.aiPenChoice === choice) return;
    this.aiPenChoice = choice;
    this.savePrefs();
    if (!this.customizing) {
      if (this.phase === 'title') {
        this.setupRoundEntities(false);
      } else if (
        this.mode === '1v1' &&
        this.phase === 'aiming' &&
        this.round === 1 &&
        this.scoreP1 === 0 &&
        this.scoreP2 === 0
      ) {
        this.setupRoundEntities(true);
      }
    }
    this.emitSnapshot(true);
  }

  public setCustomizing(open: boolean): void {
    this.customizing = open;
    if (open) {
      this.selectedPenType = 'custom';
      this.aimGroup.visible = false;
      this.buildOrRefreshPreviewPen();
      this.cameraGoalPos.set(0.55, 2.35, 4.15);
      this.cameraGoalTarget.set(0, 0.25, 0);
      this.cameraTransitionActive = true;
    } else {
      this.clearPreviewPen();
      if (this.phase === 'title') {
        this.setupRoundEntities(false);
      } else {
        this.setupRoundEntities(true);
      }
      this.setCameraPreset(this.cameraPreset);
    }
    this.savePrefs();
    this.emitSnapshot(true);
  }

  public updateCustomPen(patch: Partial<CustomPenConfig>): void {
    this.customPen = { ...this.customPen, ...patch };
    this.customSlots[this.activeSlotIndex] = { ...this.customPen };
    this.selectedPenType = 'custom';
    this.savePrefs();
    if (this.customizing) {
      this.buildOrRefreshPreviewPen();
    } else if (this.phase === 'title') {
      this.setupRoundEntities(false);
    }
    this.emitSnapshot(true);
  }

  public selectCustomSlot(index: number): void {
    const idx = Math.max(0, Math.min(2, Math.floor(index)));
    this.activeSlotIndex = idx;
    this.customPen = { ...this.customSlots[idx] };
    this.selectedPenType = 'custom';
    this.savePrefs();
    if (this.customizing) {
      this.buildOrRefreshPreviewPen();
    } else if (this.phase === 'title') {
      this.setupRoundEntities(false);
    }
    this.emitSnapshot(true);
  }

  public randomizeCustomPen(): void {
    const next = generateRandomCustomPen(this.customPen.name.trim() || `原型 ${this.activeSlotIndex + 1}`);
    this.customPen = next;
    this.customSlots[this.activeSlotIndex] = { ...next };
    this.selectedPenType = 'custom';
    this.savePrefs();
    if (this.customizing) {
      this.buildOrRefreshPreviewPen();
    } else if (this.phase === 'title') {
      this.setupRoundEntities(false);
    }
    this.emitSnapshot(true);
  }

  public resetCustomPen(): void {
    const fallback = { ...DEFAULT_CUSTOM_SLOTS[this.activeSlotIndex] };
    this.customPen = fallback;
    this.customSlots[this.activeSlotIndex] = { ...fallback };
    this.selectedPenType = 'custom';
    this.savePrefs();
    if (this.customizing) {
      this.buildOrRefreshPreviewPen();
    } else if (this.phase === 'title') {
      this.setupRoundEntities(false);
    }
    this.emitSnapshot(true);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
    const p = CAMERA_PRESETS[preset];
    this.cameraGoalPos.copy(p.pos);
    this.cameraGoalTarget.copy(p.target);
    this.cameraTransitionActive = true;
    this.emitSnapshot(true);
  }

  public toggleMute(): void {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    if (!next) this.audio.unlock();
    this.savePrefs();
    this.emitSnapshot(true);
  }

  public restartMatch(): void {
    this.startGame();
  }

  // ---- Custom Pen Live 3D Showcase ----

  private clearPreviewPen(): void {
    if (this.previewPenMesh) {
      this.scene.remove(this.previewPenMesh);
      this.previewPenMesh = null;
    }
    this.entityGroup.visible = true;
  }

  private buildOrRefreshPreviewPen(): void {
    if (this.previewPenMesh) {
      this.scene.remove(this.previewPenMesh);
      this.previewPenMesh = null;
    }
    this.entityGroup.visible = false;
    const spec = resolvePenSpec('custom', this.customPen);
    const mesh = buildPenMesh(spec, 'p1', this.textures);
    // Subtle golden counterweight indicator ring positioned at the effective center of mass
    const comX = spec.balanceBias * spec.length * 0.46;
    const comGeo = new THREE.TorusGeometry(spec.radius + 0.085, 0.012, 8, 24);
    const comMat = new THREE.MeshBasicMaterial({
      color: Math.abs(spec.balanceBias) > 0.04 ? 0xfbbf24 : 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });
    const comRing = new THREE.Mesh(comGeo, comMat);
    comRing.rotation.y = Math.PI / 2;
    comRing.position.x = comX;
    mesh.add(comRing);

    const comDotGeo = new THREE.SphereGeometry(0.032, 10, 10);
    const comDot = new THREE.Mesh(comDotGeo, comMat);
    comDot.position.set(comX, -(spec.radius + 0.16), 0);
    mesh.add(comDot);

    mesh.position.set(0, 1.08, 0);
    mesh.scale.setScalar(1.3);
    this.scene.add(mesh);
    this.previewPenMesh = mesh;
  }

  // ---- Pure Open-Arena Pen Lineup Setup ----

  private clearRoundEntities(): void {
    this.physics.clearPens();
    while (this.entityGroup.children.length > 0) {
      this.entityGroup.remove(this.entityGroup.children[0]);
    }
    this.penEntries = [];
    this.draggingPen = null;
    this.hoveredPen = null;
    this.aiPlan = null;
    this.aimGroup.visible = false;
  }

  private resolveAiPenType(): PenType {
    return this.aiPenChoice === 'random' ? randomBasePen() : this.aiPenChoice;
  }

  private setupRoundEntities(isMatchStart: boolean): void {
    this.clearRoundEntities();

    const lineup: { team: Team; type: PenType; x: number; z: number; rotY: number }[] = [];

    if (this.mode === 'ffa') {
      // Battle Royale: 6 distinct fighters arranged in a crisp circle facing inward!
      const count = 6;
      const radiusX = 4.25;
      const radiusZ = 3.25;
      for (let i = 0; i < count; i++) {
        // Place player (ffa0) at the bottom (+Z) closest to camera
        const ang = Math.PI / 2 + (i / count) * Math.PI * 2;
        const x = Math.cos(ang) * radiusX;
        const z = Math.sin(ang) * radiusZ;
        const rotY = Math.atan2(z, -x); // Point nose (+X) roughly toward center (0,0)
        const type: PenType = i === 0 ? this.selectedPenType : randomBasePen();
        lineup.push({ team: FFA_PALETTE[i].team, type, x, z, rotY });
      }
    } else if (this.mode === '5v5') {
      const p1Squad: PenType[] = ['stylus', 'pencil', this.selectedPenType === 'custom' ? 'custom' : 'fountain', 'marker', 'ballpoint'];
      const p2Squad: PenType[] =
        this.aiPenChoice === 'random'
          ? [randomBasePen(), randomBasePen(), randomBasePen(), randomBasePen(), randomBasePen()]
          : [this.aiPenChoice, 'marker', 'fountain', 'pencil', 'fineliner'];
      const xs = [-4.6, -2.3, 0.0, 2.3, 4.6];
      for (let i = 0; i < 5; i++) {
        const zOff = Math.abs(i - 2) * 0.45;
        lineup.push({
          team: 'p1',
          type: p1Squad[i],
          x: xs[i],
          z: 2.35 + zOff,
          rotY: Math.PI / 2 - (i - 2) * 0.14,
        });
        lineup.push({
          team: 'p2',
          type: p2Squad[i],
          x: xs[i],
          z: -(2.35 + zOff),
          rotY: -Math.PI / 2 + (i - 2) * 0.14,
        });
      }
    } else if (this.mode === '3v3') {
      const p1Squad: PenType[] = ['stylus', this.selectedPenType === 'custom' ? 'custom' : 'fountain', 'pencil'];
      const p2Squad: PenType[] =
        this.aiPenChoice === 'random'
          ? [randomBasePen(), randomBasePen(), randomBasePen()]
          : [this.aiPenChoice, this.aiPenChoice, randomBasePen()];
      const xs = [-3.0, 0.0, 3.0];
      for (let i = 0; i < 3; i++) {
        lineup.push({ team: 'p1', type: p1Squad[i], x: xs[i], z: 2.65, rotY: 0.06 * (i - 1) });
        lineup.push({ team: 'p2', type: p2Squad[i], x: xs[i], z: -2.65, rotY: Math.PI - 0.06 * (i - 1) });
      }
    } else {
      // 1v1 or Local 2P
      const p1Type = this.selectedPenType;
      const p2Type = this.mode === 'local' ? randomBasePen() : this.resolveAiPenType();
      lineup.push({ team: 'p1', type: p1Type, x: -0.2, z: 2.75, rotY: 0.08 });
      lineup.push({ team: 'p2', type: p2Type, x: 0.2, z: -2.75, rotY: Math.PI - 0.08 });
    }

    lineup.forEach((item, idx) => {
      const spec = resolvePenSpec(item.type, this.customPen);
      const id = `${item.team}_${idx}`;
      const phys = this.physics.addPen(id, item.team, spec, item.x, item.z, item.rotY);
      const mesh = buildPenMesh(spec, item.team, this.textures);

      const hitGeo = new THREE.BoxGeometry(spec.length + 0.36, 0.56, 0.72);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitProxy = new THREE.Mesh(hitGeo, hitMat);
      hitProxy.userData.penIndex = idx;
      mesh.add(hitProxy);

      const haloColor =
        item.type === 'custom' && item.team === 'p1'
          ? this.customPen.accentColor
          : getTeamColorHex(item.team);
      const halo = buildTurnHaloMesh(spec.length * 0.45, haloColor);
      halo.visible = isMatchStart && item.team === this.turn;
      this.entityGroup.add(halo);

      this.entityGroup.add(mesh);
      this.penEntries.push({ phys, mesh, hitProxy, halo });
    });

    this.syncMeshesFromPhysics();
  }

  private syncMeshesFromPhysics(): void {
    const showTurnHalo =
      !this.customizing && (this.phase === 'aiming' || this.phase === 'ai_thinking');
    for (const entry of this.penEntries) {
      const b = entry.phys.body;
      entry.mesh.position.set(b.position.x, b.position.y, b.position.z);
      entry.mesh.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);

      const isMyTurn = entry.phys.team === this.turn;
      entry.halo.visible = showTurnHalo && isMyTurn && !entry.phys.fallen;
      if (entry.halo.visible) {
        entry.halo.position.set(b.position.x, 0.016, b.position.z);
        const isHovered = this.hoveredPen === entry || this.draggingPen === entry;
        const scale = isHovered ? 1.09 : 0.94 + Math.sin(performance.now() * 0.0045) * 0.035;
        entry.halo.scale.set(scale, scale, 1);
        const mat = entry.halo.material as THREE.MeshBasicMaterial;
        mat.opacity = isHovered ? 0.95 : 0.36;
      }
    }
  }

  // ---- Collision Feedback ----

  private handlePhysicsContact(ev: ContactEventPayload): void {
    if (this.phase === 'title' || this.customizing) return;
    this.audio.playCollision(ev.kind, ev.intensity);

    if (ev.kind === 'pen_pen' && ev.intensity > 0.22) {
      this.spawnSparks(ev.x, Math.max(0.12, ev.y), ev.z, Math.ceil(5 + ev.intensity * 12));
      this.cameraShake = Math.max(this.cameraShake, ev.intensity * 0.16);
    } else if (ev.kind === 'pen_floor' && ev.intensity > 0.35) {
      this.cameraShake = Math.max(this.cameraShake, ev.intensity * 0.08);
    }
  }

  private spawnSparks(x: number, y: number, z: number, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const s = this.sparks[i];
      if (s.active) continue;
      s.active = true;
      s.pos.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.8;
      s.vel.set(Math.cos(ang) * spd, 1.8 + Math.random() * 4.0, Math.sin(ang) * spd);
      s.maxLife = 0.2 + Math.random() * 0.24;
      s.life = s.maxLife;
      s.scale = 0.7 + Math.random() * 0.95;
      spawned++;
    }
  }

  private updateSparks(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      dirty = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _mat4.makeScale(0, 0, 0);
        this.sparksMesh.setMatrixAt(i, _mat4);
        continue;
      }
      s.vel.y -= 17 * dt;
      s.pos.addScaledVector(s.vel, dt);
      const k = (s.life / s.maxLife) * s.scale;
      _scaleVec.set(k, k, k);
      _mat4.compose(s.pos, _quatA.identity(), _scaleVec);
      this.sparksMesh.setMatrixAt(i, _mat4);
    }
    if (dirty) {
      this.sparksMesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ---- Input & Slingshot Aiming ----

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickActivePen(e: PointerEvent): { entry: VisualPenEntry; point: THREE.Vector3 } | null {
    if (this.customizing || !this.isHumanTurn()) return null;

    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_pointerNdc, this.camera);

    const proxies: THREE.Object3D[] = [];
    for (const entry of this.penEntries) {
      if (!entry.phys.fallen && entry.phys.team === this.turn) {
        proxies.push(entry.hitProxy);
      }
    }
    if (proxies.length === 0) return null;

    const hits = _raycaster.intersectObjects(proxies, false);
    if (hits.length === 0) return null;

    const idx = hits[0].object.userData.penIndex as number;
    const entry = this.penEntries[idx];
    if (!entry) return null;
    return { entry, point: hits[0].point.clone() };
  }

  private onPointerDown(e: PointerEvent): void {
    this.audio.unlock();
    const pick = this.pickActivePen(e);
    if (!pick) return;

    this.controls.enabled = false;
    this.cameraTransitionActive = false;

    this.draggingPen = pick.entry;
    this.audio.resetAimTick();

    const b = pick.entry.phys.body;
    const localPos = _vec3A.copy(pick.point);
    const bodyPos = _vec3B.set(b.position.x, b.position.y, b.position.z);
    localPos.sub(bodyPos);
    _quatA.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).invert();
    localPos.applyQuaternion(_quatA);

    const spec = pick.entry.phys.spec;
    this.dragLocalX = THREE.MathUtils.clamp(localPos.x, -spec.length * 0.42, spec.length * 0.42);

    _vec3C.set(this.dragLocalX, 0.14, 0);
    _quatA.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    _vec3C.applyQuaternion(_quatA).add(bodyPos);
    this.dragWorldAnchor.copy(_vec3C);

    if (Math.abs(this.dragLocalX) < spec.length * 0.15) {
      this.aimOffsetLabel = '居中重炮';
    } else if (this.dragLocalX < 0) {
      this.aimOffsetLabel = '偏尾甩击';
    } else {
      this.aimOffsetLabel = '偏尖扫击';
    }

    this.dragPowerNorm = 0;
    this.updateAimGizmos(
      this.dragWorldAnchor,
      { x: 0, z: -1 },
      0,
      this.dragLocalX,
      getTeamColorHex(this.turn),
    );
    this.emitSnapshot(true);
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.draggingPen) {
      this.updatePointerNdc(e);
      _raycaster.setFromCamera(_pointerNdc, this.camera);
      if (_raycaster.ray.intersectPlane(_deskPlane, _vec3A)) {
        const dx = this.dragWorldAnchor.x - _vec3A.x;
        const dz = this.dragWorldAnchor.z - _vec3A.z;
        const pullLen = Math.hypot(dx, dz);
        const maxPull = 3.5;
        this.dragPowerNorm = Math.min(1, pullLen / maxPull);
        if (pullLen > 0.08) {
          this.dragDirXZ = { x: dx / pullLen, z: dz / pullLen };
        }

        const tickStep = Math.floor(this.dragPowerNorm * 4);
        this.audio.playAimTick(tickStep);

        this.updateAimGizmos(
          this.dragWorldAnchor,
          this.dragDirXZ,
          this.dragPowerNorm,
          this.dragLocalX,
          getTeamColorHex(this.turn),
        );
        this.emitSnapshot(false);
      }
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverRaycast < 45) return;
    this.lastHoverRaycast = now;

    const pick = this.pickActivePen(e);
    const prev = this.hoveredPen;
    this.hoveredPen = pick ? pick.entry : null;
    this.renderer.domElement.style.cursor = this.hoveredPen ? 'grab' : 'default';
    if (prev !== this.hoveredPen) {
      this.emitSnapshot(true);
    }
  }

  private onPointerUp(): void {
    if (!this.draggingPen) return;
    const penEntry = this.draggingPen;
    const power = this.dragPowerNorm;
    const dir = { ...this.dragDirXZ };
    const localX = this.dragLocalX;

    this.draggingPen = null;
    this.aimGroup.visible = false;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'default';

    if (power >= 0.08 && !penEntry.phys.fallen) {
      this.fireShot(penEntry, dir, power, localX);
    } else {
      this.emitSnapshot(true);
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.code === 'KeyR' && !this.customizing) {
      this.setCameraPreset('angled');
    } else if (e.code === 'KeyV' && !this.customizing) {
      const order: CameraPreset[] = ['angled', 'top', 'side'];
      const next = order[(order.indexOf(this.cameraPreset) + 1) % order.length];
      this.setCameraPreset(next);
    }
  }

  private updateAimGizmos(
    anchor: THREE.Vector3,
    dir: { x: number; z: number },
    powerNorm: number,
    localX: number,
    baseColorHex: number,
  ): void {
    this.aimGroup.visible = true;
    this.anchorRing.position.set(anchor.x, 0.22, anchor.z);

    if (powerNorm > 0.82) _color.setHex(0xf43f5e);
    else if (powerNorm > 0.5) _color.setHex(0xfbbf24);
    else _color.setHex(baseColorHex);

    (this.anchorRing.material as THREE.MeshBasicMaterial).color.copy(_color);
    (this.aimArrowLine.material as THREE.LineBasicMaterial).color.copy(_color);
    (this.aimArrowHead.material as THREE.MeshBasicMaterial).color.copy(_color);
    (this.trajectoryDots.material as THREE.MeshBasicMaterial).color.copy(_color);

    const arrowLen = 0.65 + powerNorm * 3.1;
    const endX = anchor.x + dir.x * arrowLen;
    const endZ = anchor.z + dir.z * arrowLen;
    const yLine = 0.16;

    const arrowPos = this.aimArrowLine.geometry.attributes.position as THREE.BufferAttribute;
    arrowPos.setXYZ(0, anchor.x, yLine, anchor.z);
    arrowPos.setXYZ(1, endX, yLine, endZ);
    arrowPos.needsUpdate = true;

    this.aimArrowHead.visible = powerNorm > 0.06;
    this.aimArrowHead.position.set(endX, yLine, endZ);
    this.aimArrowHead.rotation.set(0, Math.atan2(dir.x, dir.z), 0);

    const pullPos = this.pullBandLine.geometry.attributes.position as THREE.BufferAttribute;
    pullPos.setXYZ(0, anchor.x, yLine, anchor.z);
    pullPos.setXYZ(
      1,
      anchor.x - dir.x * (powerNorm * 2.7),
      yLine,
      anchor.z - dir.z * (powerNorm * 2.7),
    );
    pullPos.needsUpdate = true;

    const activeEntry = this.draggingPen || this.aiPlan?.entry;
    const brakeRatio = activeEntry ? activeEntry.phys.spec.rubberBrakeFactor : 0.35;
    const gripScale = this.arenaId === 'glide' ? 1.28 : this.arenaId === 'grip' ? 0.68 : 1.0;
    const reachScale = Math.max(0.55, (1.18 - brakeRatio * 0.52) * gripScale);

    const dotCount = 14;
    for (let i = 0; i < dotCount; i++) {
      const t = (i + 1) / dotCount;
      const dist = arrowLen + t * (1.1 + powerNorm * 4.4 * reachScale);
      const px = anchor.x + dir.x * dist;
      const pz = anchor.z + dir.z * dist;
      const show =
        powerNorm > 0.08 &&
        Math.abs(px) < DESK_WIDTH / 2 + 0.4 &&
        Math.abs(pz) < DESK_DEPTH / 2 + 0.4;
      const s = show ? 1.0 - t * 0.55 : 0;
      _vec3A.set(px, 0.04, pz);
      _scaleVec.set(s, s, s);
      _mat4.compose(_vec3A, _quatA.identity(), _scaleVec);
      this.trajectoryDots.setMatrixAt(i, _mat4);
    }
    this.trajectoryDots.instanceMatrix.needsUpdate = true;

    if (activeEntry && Math.abs(localX) > 0.25 && powerNorm > 0.1) {
      this.spinArcLine.visible = true;
      const b = activeEntry.phys.body;
      _vec3B.set(1, 0, 0);
      _quatA.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      _vec3B.applyQuaternion(_quatA);
      const spinSign = Math.sign(localX * (_vec3B.x * dir.z - _vec3B.z * dir.x)) || 1;
      const arcPos = this.spinArcLine.geometry.attributes.position as THREE.BufferAttribute;
      const arcRadius = 0.55 + Math.abs(localX) * 0.45;
      const baseAngle = Math.atan2(dir.z, dir.x);
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const ang = baseAngle + spinSign * u * 1.15;
        arcPos.setXYZ(
          i,
          b.position.x + Math.cos(ang) * arcRadius,
          0.09,
          b.position.z + Math.sin(ang) * arcRadius,
        );
      }
      arcPos.needsUpdate = true;
    } else {
      this.spinArcLine.visible = false;
    }
  }

  private fireShot(
    entry: VisualPenEntry,
    dir: { x: number; z: number },
    power: number,
    localX: number,
  ): void {
    this.physics.applyFlick(entry.phys, dir, power, localX);
    this.audio.playFlick(power);
    this.cameraShake = Math.max(this.cameraShake, power * 0.08);
    this.phase = 'simulating';
    this.simulateElapsed = 0;
    this.aimGroup.visible = false;
    this.lastEvent = '';
    this.emitSnapshot(true);
  }

  // ---- Smart Multi-Faction AI ----

  private planAiShot(): void {
    const myPens = this.penEntries.filter((p) => !p.phys.fallen && p.phys.team === this.turn);
    const enemyPens = this.penEntries.filter((p) => !p.phys.fallen && p.phys.team !== this.turn);
    if (myPens.length === 0 || enemyPens.length === 0) {
      this.evaluateAfterSimulation();
      return;
    }

    let bestScore = -Infinity;
    let bestShot: {
      entry: VisualPenEntry;
      dir: { x: number; z: number };
      power: number;
      localX: number;
    } | null = null;

    for (const me of myPens) {
      const mp = me.phys.body.position;
      const mySpec = me.phys.spec;
      for (const foe of enemyPens) {
        const fp = foe.phys.body.position;
        const dx = fp.x - mp.x;
        const dz = fp.z - mp.z;
        const dist = Math.hypot(dx, dz) || 1;
        const dir = { x: dx / dist, z: dz / dist };

        const edgeProximity = Math.max(
          Math.abs(fp.x) / (DESK_WIDTH / 2),
          Math.abs(fp.z) / (DESK_DEPTH / 2),
        );
        const massBonus = mySpec.mass * 1.1;
        const score = 10 - dist * 0.65 + edgeProximity * 4.8 + massBonus + Math.random() * 1.5;
        if (score > bestScore) {
          bestScore = score;
          const gripBoost = 1 + mySpec.rubberBrakeFactor * 0.25;
          const power = THREE.MathUtils.clamp((0.52 + dist * 0.068) * gripBoost, 0.5, 0.98);
          const localX = this.difficulty === 'hard' && dist < 3.6 ? -0.35 : 0.0;
          bestShot = { entry: me, dir, power, localX };
        }
      }
    }

    if (!bestShot) return;

    const spread =
      this.difficulty === 'easy' ? 0.22 : this.difficulty === 'normal' ? 0.09 : 0.03;
    const angle = Math.atan2(bestShot.dir.z, bestShot.dir.x) + (Math.random() - 0.5) * spread;
    bestShot.dir = { x: Math.cos(angle), z: Math.sin(angle) };
    bestShot.power = THREE.MathUtils.clamp(
      bestShot.power + (Math.random() - 0.5) * spread * 0.6,
      0.4,
      0.99,
    );

    this.aiPlan = {
      ...bestShot,
      previewDuration: this.mode === 'ffa' ? 0.52 : 0.68,
      elapsed: 0,
    };
  }

  // ---- Turn & Match Evaluation ----

  private checkNewlyFallen(): void {
    for (const entry of this.penEntries) {
      if (entry.phys.fallen && !entry.phys.fallAnnounced) {
        entry.phys.fallAnnounced = true;
        this.audio.playFallOff();
        this.simSlowMoTimer = 0.35;

        if (this.mode === 'ffa') {
          const aliveNow = this.penEntries.filter((p) => !p.phys.fallen).length;
          if (entry.phys.team === 'ffa0' && this.playerRank === null) {
            this.playerRank = aliveNow + 1;
          }
          const lbl = getTeamLabel(entry.phys.team, 'ffa');
          this.lastEvent = `${lbl}出局 · 剩余 ${aliveNow} 支`;
        } else {
          this.lastEvent = entry.phys.team === 'p1' ? '我方单位出界' : '击落对手单位';
        }
        this.emitSnapshot(true);
      }
    }
  }

  private evaluateAfterSimulation(): void {
    if (this.mode === 'ffa') {
      const alive = this.penEntries.filter((p) => !p.phys.fallen);
      if (alive.length <= 1) {
        const champ = alive[0]?.phys.team || null;
        this.matchWinner = champ;
        this.roundWinner = champ || 'draw';
        this.phase = 'match_end';
        if (champ === 'ffa0') {
          this.playerRank = 1;
          this.scoreP1 += 1;
          this.winStreak += 1;
          this.totalWins += 1;
          this.audio.playResultChime(true);
          this.lastEvent = '大乱斗冠军！';
        } else {
          this.winStreak = 0;
          this.audio.playResultChime(false);
          this.lastEvent = champ ? `${getTeamLabel(champ, 'ffa')}夺得冠军` : '全员出界';
        }
        this.savePrefs();
        this.emitSnapshot(true);
        return;
      }

      // Cycle cleanly to next surviving fighter
      for (let step = 1; step <= FFA_PALETTE.length; step++) {
        const nextIdx = (this.ffaTurnIndex + step) % FFA_PALETTE.length;
        const nextTeam = FFA_PALETTE[nextIdx].team;
        if (alive.some((p) => p.phys.team === nextTeam)) {
          this.ffaTurnIndex = nextIdx;
          this.turn = nextTeam;
          break;
        }
      }

      if (this.turn === 'ffa0') {
        this.phase = 'aiming';
        this.lastEvent = '轮到你出击';
      } else {
        this.phase = 'ai_thinking';
        this.aiTimer = 0.4;
        this.aiPlan = null;
        this.lastEvent = `${getTeamLabel(this.turn, 'ffa')} 瞄准中`;
      }
      this.emitSnapshot(true);
      return;
    }

    // Standard Team / 1v1 / Local 2P
    const aliveP1 = this.penEntries.filter((p) => p.phys.team === 'p1' && !p.phys.fallen).length;
    const aliveP2 = this.penEntries.filter((p) => p.phys.team === 'p2' && !p.phys.fallen).length;

    if (aliveP1 === 0 || aliveP2 === 0) {
      if (aliveP1 === 0 && aliveP2 === 0) {
        this.roundWinner = 'draw';
        this.lastEvent = '双方同时出界，本局平手';
      } else if (aliveP2 === 0) {
        this.roundWinner = 'p1';
        this.scoreP1 += 1;
        this.audio.playResultChime(true);
        this.lastEvent = this.mode === 'local' ? '蓝方赢得本局' : '赢得本局';
      } else {
        this.roundWinner = 'p2';
        this.scoreP2 += 1;
        this.audio.playResultChime(this.mode === 'local');
        this.lastEvent = this.mode === 'local' ? '橙方赢得本局' : '对手赢得本局';
      }

      const winsNeeded = this.mode === '1v1' || this.mode === 'local' ? 2 : 1;
      if (this.scoreP1 >= winsNeeded || this.scoreP2 >= winsNeeded) {
        this.matchWinner = this.scoreP1 > this.scoreP2 ? 'p1' : 'p2';
        this.phase = 'match_end';
        if (this.mode !== 'local') {
          if (this.matchWinner === 'p1') {
            this.winStreak += 1;
            this.totalWins += 1;
          } else {
            this.winStreak = 0;
          }
          this.savePrefs();
        }
      } else {
        this.phase = 'round_end';
      }
      this.emitSnapshot(true);
      return;
    }

    this.turn = this.turn === 'p1' ? 'p2' : 'p1';
    if (this.turn === 'p2' && this.mode !== 'local') {
      this.phase = 'ai_thinking';
      this.aiTimer = 0.5;
      this.aiPlan = null;
      this.lastEvent = '对手正在锁定目标';
    } else {
      this.phase = 'aiming';
      this.lastEvent =
        this.mode === 'local'
          ? this.turn === 'p1'
            ? '轮到蓝方出击'
            : '轮到橙方出击'
          : '轮到你出击';
    }
    this.emitSnapshot(true);
  }

  // ---- Main Render & Physics Loop ----

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 6);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;

    if (this.customizing && this.previewPenMesh) {
      // Gentle turntable showcase for custom pen builder
      this.previewPenMesh.rotation.y += dt * 0.55;
      this.previewPenMesh.position.y = 1.08 + Math.sin(now * 0.0022) * 0.045;
      if (this.cameraTransitionActive) {
        const lambda = this.isSoftwareGl ? 100 : 6.0;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraGoalPos.x, lambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraGoalPos.y, lambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraGoalPos.z, lambda, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.cameraGoalTarget.x, lambda, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.cameraGoalTarget.y, lambda, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.cameraGoalTarget.z, lambda, dt);
        if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.04) {
          this.cameraTransitionActive = false;
        }
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextFrame();
      return;
    }

    let timeScale = 1;
    if (this.simSlowMoTimer > 0) {
      this.simSlowMoTimer = Math.max(0, this.simSlowMoTimer - dt);
      timeScale = 0.45;
    }

    this.physics.step(dt, timeScale);
    this.checkNewlyFallen();

    if (this.phase === 'simulating') {
      this.simulateElapsed += dt;
      if (
        this.simulateElapsed > 0.4 &&
        (this.physics.areAllSettled() || this.simulateElapsed > 5.0)
      ) {
        this.evaluateAfterSimulation();
      }
    } else if (this.phase === 'ai_thinking') {
      if (!this.aiPlan) {
        this.aiTimer -= dt;
        if (this.aiTimer <= 0) this.planAiShot();
      } else {
        this.aiPlan.elapsed += dt;
        const p = Math.min(1, this.aiPlan.elapsed / this.aiPlan.previewDuration);
        const eased = 1 - Math.pow(1 - p, 3);
        const b = this.aiPlan.entry.phys.body;
        _vec3A.set(this.aiPlan.localX, 0.14, 0);
        _quatA.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        _vec3A.applyQuaternion(_quatA).add(_vec3B.set(b.position.x, b.position.y, b.position.z));
        this.updateAimGizmos(
          _vec3A,
          this.aiPlan.dir,
          this.aiPlan.power * eased,
          this.aiPlan.localX,
          getTeamColorHex(this.turn),
        );
        if (p >= 1) {
          const plan = this.aiPlan;
          this.aiPlan = null;
          this.fireShot(plan.entry, plan.dir, plan.power, plan.localX);
        }
      }
    }

    if (this.phase === 'title') {
      const t = now * 0.00022;
      this.camera.position.x = Math.sin(t) * 3.6;
      this.camera.position.y = 9.0 + Math.cos(t * 1.2) * 0.35;
      this.camera.position.z = 12.2 + Math.cos(t) * 0.9;
      this.controls.target.set(0, -0.15, 0.05);
      this.controls.update();
    } else {
      if (this.cameraTransitionActive) {
        const lambda = this.isSoftwareGl ? 100 : 6.2;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraGoalPos.x, lambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraGoalPos.y, lambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraGoalPos.z, lambda, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.cameraGoalTarget.x, lambda, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.cameraGoalTarget.y, lambda, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.cameraGoalTarget.z, lambda, dt);
        if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.04) {
          this.cameraTransitionActive = false;
        }
      }
      this.controls.update();
    }

    if (this.cameraShake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 18, dt);
    }

    this.syncMeshesFromPhysics();
    this.updateSparks(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private emitSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastSnapshotEmit < 60) return;
    this.lastSnapshotEmit = now;

    const aliveP1 = this.penEntries.filter((p) => p.phys.team === 'p1' && !p.phys.fallen).length;
    const aliveP2 = this.penEntries.filter((p) => p.phys.team === 'p2' && !p.phys.fallen).length;
    const aliveTotal = this.penEntries.filter((p) => !p.phys.fallen).length;

    const focusPen = this.draggingPen || this.hoveredPen;
    const focusSpec = focusPen ? focusPen.phys.spec : null;

    this.onSnapshot({
      phase: this.phase,
      mode: this.mode,
      arenaId: this.arenaId,
      difficulty: this.difficulty,
      turn: this.turn,
      round: this.round,
      scoreP1: this.scoreP1,
      scoreP2: this.scoreP2,
      aliveP1,
      aliveP2,
      aliveTotal,
      playerRank: this.playerRank,
      selectedPenType: this.selectedPenType,
      aiPenChoice: this.aiPenChoice,
      customPen: { ...this.customPen },
      customSlots: this.customSlots.map((s) => ({ ...s })),
      activeSlotIndex: this.activeSlotIndex,
      customizing: this.customizing,
      cameraPreset: this.cameraPreset,
      muted: this.audio.isMuted(),
      roundWinner: this.roundWinner,
      matchWinner: this.matchWinner,
      winStreak: this.winStreak,
      totalWins: this.totalWins,
      aim: {
        active: Boolean(this.draggingPen),
        powerPct: Math.round(this.dragPowerNorm * 100),
        offsetLabel: this.aimOffsetLabel,
        penLabel: focusSpec ? focusSpec.label : '',
        rubberLabel: focusSpec ? focusSpec.rubberGripLabel : '',
      },
      lastEvent: this.lastEvent,
    });
  }

  private onResize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    window.removeEventListener('pointercancel', this.handlePointerUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);

    this.controls.dispose();
    this.physics.dispose();
    this.textures.dispose();
    this.audio.dispose();

    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
