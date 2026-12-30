import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DeskFlickEngine } from './game/engine';
import {
  ACCENT_COLOR_SWATCHES,
  AiPenChoice,
  ALL_PEN_ORDER,
  ARENAS,
  ArenaId,
  BASE_PEN_ORDER,
  BODY_COLOR_SWATCHES,
  CameraPreset,
  CustomPenConfig,
  DEFAULT_CUSTOM_PEN,
  Difficulty,
  FFA_PALETTE,
  GameMode,
  GameSnapshot,
  getTeamLabel,
  PEN_SPECS,
  PenType,
  resolvePenSpec,
  RUBBER_MODE_OPTIONS,
} from './game/types';

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'title',
  mode: '5v5',
  arenaId: 'standard',
  difficulty: 'normal',
  turn: 'p1',
  round: 1,
  scoreP1: 0,
  scoreP2: 0,
  aliveP1: 5,
  aliveP2: 5,
  aliveTotal: 10,
  playerRank: null,
  selectedPenType: 'stylus',
  aiPenChoice: 'random',
  customPen: DEFAULT_CUSTOM_PEN,
  customizing: false,
  cameraPreset: 'angled',
  muted: false,
  roundWinner: null,
  matchWinner: null,
  winStreak: 0,
  totalWins: 0,
  aim: { active: false, powerPct: 0, offsetLabel: '', penLabel: '', rubberLabel: '' },
  lastEvent: '',
};

const MODES: { id: GameMode; label: string }[] = [
  { id: '5v5', label: '5v5' },
  { id: '3v3', label: '3v3' },
  { id: '1v1', label: '1v1' },
  { id: 'ffa', label: '大乱斗' },
  { id: 'local', label: '双人' },
];

const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'easy', label: '轻松' },
  { id: 'normal', label: '标准' },
  { id: 'hard', label: '高手' },
];

const CAMERAS: { id: CameraPreset; label: string }[] = [
  { id: 'angled', label: '斜视' },
  { id: 'top', label: '俯视' },
  { id: 'side', label: '侧视' },
];

function getPenLabel(type: PenType, custom: CustomPenConfig): string {
  if (type === 'custom') return custom.name.trim() || '定制笔';
  return PEN_SPECS[type].label;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DeskFlickEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<boolean>(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    try {
      const engine = new DeskFlickEngine(el, (next) => {
        setSnap(next);
      });
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(true);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (snap.customizing) return;
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      } else if (e.code === 'Space' && (snap.phase === 'round_end' || snap.phase === 'match_end')) {
        e.preventDefault();
        engineRef.current?.nextRound();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap.phase, snap.customizing]);

  const setMode = (m: GameMode) => engineRef.current?.setMode(m);
  const setArena = (a: ArenaId) => engineRef.current?.setArena(a);
  const setDifficulty = (d: Difficulty) => engineRef.current?.setDifficulty(d);
  const setPenType = (p: PenType) => engineRef.current?.setPenType(p);
  const setAiPen = (c: AiPenChoice) => engineRef.current?.setAiPenChoice(c);
  const setCamera = (c: CameraPreset) => engineRef.current?.setCameraPreset(c);
  const openCustomizer = () => engineRef.current?.setCustomizing(true);
  const closeCustomizer = () => engineRef.current?.setCustomizing(false);
  const patchCustom = (patch: Partial<CustomPenConfig>) =>
    engineRef.current?.updateCustomPen(patch);

  const p1Name = snap.mode === 'local' ? '蓝方' : '我方';
  const p2Name = snap.mode === 'local' ? '橙方' : '对手';

  const turnColorStyle = (() => {
    if (snap.aim.active && snap.aim.powerPct >= 82) return '#fb7185';
    if (snap.mode === 'ffa') {
      return FFA_PALETTE.find((x) => x.team === snap.turn)?.hexStr || '#22d3ee';
    }
    return snap.turn === 'p1' ? '#22d3ee' : '#fb923c';
  })();

  const statusText = (() => {
    if (snap.customizing) return '自定义笔预览 · 可拖拽旋转观察';
    if (snap.aim.active) return `${snap.aim.offsetLabel} · ${snap.aim.powerPct}%`;
    if (snap.lastEvent) return snap.lastEvent;
    if (snap.phase === 'ai_thinking') return `${getTeamLabel(snap.turn, snap.mode)} 锁定中`;
    if (snap.phase === 'simulating') return '碰撞结算中';
    if (snap.phase === 'aiming') {
      return snap.mode === 'local'
        ? snap.turn === 'p1'
          ? '轮到蓝方出击'
          : '轮到橙方出击'
        : '拖动己方笔身蓄力弹射';
    }
    return '';
  })();

  const subReadout = (() => {
    if (snap.customizing) {
      const spec = resolvePenSpec('custom', snap.customPen);
      return `${spec.label} · ${spec.mass.toFixed(2)}kg · ${spec.rubberGripLabel}`;
    }
    if (snap.aim.penLabel) return `${snap.aim.penLabel} · ${snap.aim.rubberLabel}`;
    if (snap.phase === 'aiming') return '无障碍台面 · 拖拽空白处旋转视角';
    return '';
  })();

  const resultHeadline = (() => {
    if (snap.mode === 'ffa') {
      if (snap.matchWinner === 'ffa0') return '大乱斗冠军';
      const rank = snap.playerRank ? `第 ${snap.playerRank} 名 · ` : '';
      return `${rank}${snap.matchWinner ? `${getTeamLabel(snap.matchWinner, 'ffa')}获胜` : '平局'}`;
    }
    if (snap.phase === 'match_end') {
      if (snap.mode === 'local') {
        return snap.matchWinner === 'p1' ? '蓝方获胜' : '橙方获胜';
      }
      return snap.matchWinner === 'p1' ? '对局胜利' : '惜败一局';
    }
    if (snap.roundWinner === 'draw') return '本局平手';
    if (snap.mode === 'local') {
      return snap.roundWinner === 'p1' ? '蓝方赢得本局' : '橙方赢得本局';
    }
    return snap.roundWinner === 'p1' ? '赢得本局' : '对手赢得本局';
  })();

  const showAiPicker = snap.mode === '1v1' || snap.mode === '3v3' || snap.mode === '5v5';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b0f17] text-[#e2e8f0]">
      {/* Isolated Full-Viewport 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b0f17] p-6">
          <div className="max-w-sm rounded-xl border border-slate-700/60 bg-[#121824] p-6 text-center">
            <h1 className="text-lg font-semibold text-slate-100">课桌弹笔</h1>
            <p className="mt-2 text-sm text-slate-400">
              当前浏览器无法初始化 3D 渲染环境，请启用硬件加速或更换支持 WebGL 的浏览器后重试。
            </p>
          </div>
        </div>
      )}

      {/* Top HUD — clean unboxed typography */}
      <header className="pointer-events-none absolute top-0 right-0 left-0 z-10 flex items-start justify-between gap-4 px-5 py-4 sm:px-7">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold tracking-wide text-slate-100 whitespace-nowrap">
            课桌弹笔
          </h1>
          {snap.phase !== 'title' && !snap.customizing && (
            <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums whitespace-nowrap">
              {snap.mode === 'ffa' ? (
                <>
                  <span className="font-medium text-cyan-400">存活 {snap.aliveTotal} / 6</span>
                  {snap.playerRank !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>我方第 {snap.playerRank} 名</span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <span className="font-medium text-cyan-400">
                    {p1Name} {snap.aliveP1}
                  </span>
                  <span aria-hidden="true">/</span>
                  <span className="font-medium text-orange-400">
                    {p2Name} {snap.aliveP2}
                  </span>
                  {(snap.mode === '1v1' || snap.mode === 'local') && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        比分 {snap.scoreP1}:{snap.scoreP2}
                      </span>
                    </>
                  )}
                </>
              )}
              {snap.mode !== 'local' && snap.winStreak > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>连胜 {snap.winStreak}</span>
                </>
              )}
            </div>
          )}
        </div>

        {(snap.phase !== 'title' || snap.customizing) && (
          <div className="flex flex-col items-end gap-0.5 text-right">
            <span
              className="text-sm font-medium tabular-nums whitespace-nowrap"
              style={{ color: snap.customizing ? '#22d3ee' : turnColorStyle }}
            >
              {statusText}
            </span>
            {subReadout && (
              <span className="text-[11px] text-slate-400 whitespace-nowrap">
                {subReadout}
              </span>
            )}
          </div>
        )}
      </header>

      {/* Live 3D Custom Pen Workshop Panel (Bottom-Anchored so center pen stays unobstructed!) */}
      {snap.customizing && (
        <div className="pointer-events-auto absolute bottom-5 left-1/2 z-30 w-[min(95vw,840px)] -translate-x-1/2 rounded-xl border border-slate-700/80 bg-[#0f1622]/96 px-5 py-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-slate-100 whitespace-nowrap">
                自定义笔工坊
              </span>
              <input
                type="text"
                maxLength={10}
                value={snap.customPen.name}
                onChange={(e) => patchCustom({ name: e.target.value })}
                placeholder="输入名称"
                className="w-32 rounded-md border border-slate-700 bg-[#182233] px-2.5 py-1 text-xs text-slate-100 outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="button"
              onClick={closeCustomizer}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-[#081018] whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-400 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>保存并返回</span>
            </button>
          </div>

          {/* Row 1: Base frame + Rubber mode + Clip */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-0.5 rounded-lg bg-[#182233] p-0.5">
              {BASE_PEN_ORDER.map((bt) => (
                <button
                  key={bt}
                  type="button"
                  onClick={() => patchCustom({ baseType: bt })}
                  className={`rounded-md px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    snap.customPen.baseType === bt
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {PEN_SPECS[bt].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-0.5 rounded-lg bg-[#182233] p-0.5">
              {RUBBER_MODE_OPTIONS.map((rm) => (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => patchCustom({ rubberMode: rm.id })}
                  className={`rounded-md px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    snap.customPen.rubberMode === rm.id
                      ? 'bg-slate-600/50 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {rm.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => patchCustom({ hasClip: !snap.customPen.hasClip })}
              className={`rounded-lg border px-2.5 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                snap.customPen.hasClip
                  ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-700 bg-[#182233] text-slate-400 hover:text-slate-200'
              }`}
            >
              笔夹：{snap.customPen.hasClip ? '开启' : '关闭'}
            </button>
          </div>

          {/* Row 2: Sliders + Color Swatches */}
          <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
            <label className="flex flex-col gap-1 text-slate-400">
              <div className="flex justify-between tabular-nums">
                <span>长度</span>
                <span className="text-slate-200">{snap.customPen.length.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={1.95}
                max={2.9}
                step={0.05}
                value={snap.customPen.length}
                onChange={(e) => patchCustom({ length: parseFloat(e.target.value) })}
                className="accent-cyan-400"
              />
            </label>

            <label className="flex flex-col gap-1 text-slate-400">
              <div className="flex justify-between tabular-nums">
                <span>粗细</span>
                <span className="text-slate-200">{snap.customPen.radius.toFixed(3)}</span>
              </div>
              <input
                type="range"
                min={0.085}
                max={0.175}
                step={0.005}
                value={snap.customPen.radius}
                onChange={(e) => patchCustom({ radius: parseFloat(e.target.value) })}
                className="accent-cyan-400"
              />
            </label>

            <label className="flex flex-col gap-1 text-slate-400">
              <div className="flex justify-between tabular-nums">
                <span>配重</span>
                <span className="text-slate-200">{snap.customPen.massScale.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.65}
                max={1.75}
                step={0.05}
                value={snap.customPen.massScale}
                onChange={(e) => patchCustom({ massScale: parseFloat(e.target.value) })}
                className="accent-cyan-400"
              />
            </label>

            <div className="flex flex-col gap-1.5 text-slate-400">
              <span>笔身配色</span>
              <div className="flex items-center gap-1.5">
                {BODY_COLOR_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    title={s.name}
                    aria-label={s.name}
                    onClick={() => patchCustom({ bodyColor: s.hex })}
                    className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                      snap.customPen.bodyColor === s.hex
                        ? 'scale-110 border-white'
                        : 'border-slate-600'
                    }`}
                    style={{ backgroundColor: `#${s.hex.toString(16).padStart(6, '0')}` }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 text-slate-400">
              <span>灯环配色</span>
              <div className="flex items-center gap-1.5">
                {ACCENT_COLOR_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    title={s.name}
                    aria-label={s.name}
                    onClick={() => patchCustom({ accentColor: s.hex })}
                    className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                      snap.customPen.accentColor === s.hex
                        ? 'scale-110 border-white'
                        : 'border-slate-600'
                    }`}
                    style={{ backgroundColor: `#${s.hex.toString(16).padStart(6, '0')}` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Initial Launch Strip */}
      {snap.phase === 'title' && !snap.customizing && (
        <div className="pointer-events-auto absolute bottom-6 left-1/2 z-20 w-[min(95vw,820px)] -translate-x-1/2 rounded-xl border border-slate-700/70 bg-[#0f1622]/94 px-5 py-4 shadow-xl">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-0.5 rounded-lg bg-[#182233] p-0.5">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`rounded-md px-2.5 py-1.5 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      snap.mode === m.id
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-0.5 rounded-lg bg-[#182233] p-0.5">
                {ARENAS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setArena(a.id)}
                    className={`rounded-md px-2.5 py-1.5 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      snap.arenaId === a.id
                        ? 'bg-slate-600/45 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openCustomizer}
                className="flex items-center gap-1.5 rounded-lg border border-slate-600/80 bg-[#182233] px-3.5 py-2.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-700/60 cursor-pointer"
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>自定义笔</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-[#081018] whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-400 cursor-pointer"
              >
                开始对战
              </button>
            </div>
          </div>

          {/* Player Pen Picker + AI Pen Picker */}
          <div className="mt-3 flex flex-col gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-14 shrink-0 text-slate-400">我方选笔</span>
              <div className="flex flex-wrap items-center gap-0.5 rounded-lg bg-[#182233] p-0.5">
                {ALL_PEN_ORDER.map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => setPenType(pt)}
                    className={`rounded-md px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      snap.selectedPenType === pt
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {getPenLabel(pt, snap.customPen)}
                  </button>
                ))}
              </div>
            </div>

            {showAiPicker && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-14 shrink-0 text-slate-400">人机选笔</span>
                <div className="flex flex-wrap items-center gap-0.5 rounded-lg bg-[#182233] p-0.5">
                  <button
                    type="button"
                    onClick={() => setAiPen('random')}
                    className={`rounded-md px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      snap.aiPenChoice === 'random'
                        ? 'bg-orange-500/20 text-orange-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    随机
                  </button>
                  {ALL_PEN_ORDER.map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setAiPen(pt)}
                      className={`rounded-md px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        snap.aiPenChoice === pt
                          ? 'bg-orange-500/20 text-orange-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {getPenLabel(pt, snap.customPen)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Result Banner */}
      {(snap.phase === 'round_end' || snap.phase === 'match_end') && !snap.customizing && (
        <div className="pointer-events-auto absolute bottom-24 left-1/2 z-20 flex -translate-x-1/2 items-center gap-5 rounded-xl border border-slate-700/80 bg-[#0f1622]/96 px-6 py-3.5 shadow-xl">
          <div className="flex flex-col">
            <span className="text-base font-semibold text-slate-100 whitespace-nowrap">
              {resultHeadline}
            </span>
            <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
              {snap.mode === 'ffa'
                ? `累计冠军 / 胜场 ${snap.totalWins}`
                : `${p1Name} ${snap.scoreP1} : ${snap.scoreP2} ${p2Name}${
                    snap.mode !== 'local' && snap.totalWins > 0 ? ` · 累计胜场 ${snap.totalWins}` : ''
                  }`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => engineRef.current?.nextRound()}
            className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-[#081018] whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-400 cursor-pointer"
          >
            {snap.phase === 'match_end' || snap.mode === 'ffa' ? '再来一局' : '下一局'}
          </button>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      {snap.phase !== 'title' && !snap.customizing && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex w-[min(95vw,980px)] -translate-x-1/2 flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="pointer-events-auto flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700/70 bg-[#0f1622]/92 px-3 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:text-slate-100 cursor-pointer"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>收起面板</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>展开面板</span>
              </>
            )}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto flex w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-2 rounded-xl border border-slate-700/70 bg-[#0f1622]/94 px-3.5 py-2 shadow-xl">
              <div className="flex items-center gap-0.5 rounded-lg bg-[#182233] p-0.5 text-xs">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      snap.mode === m.id
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-0.5 rounded-lg bg-[#182233] p-0.5 text-xs">
                {ARENAS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setArena(a.id)}
                    className={`rounded-md px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      snap.arenaId === a.id
                        ? 'bg-slate-600/45 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {a.name}
                  </button>
                ))}
              </div>

              {snap.mode !== 'local' && (
                <div className="flex items-center gap-0.5 rounded-lg bg-[#182233] p-0.5 text-xs">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDifficulty(d.id)}
                      className={`rounded-md px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        snap.difficulty === d.id
                          ? 'bg-slate-600/45 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              )}

              {showAiPicker && (
                <select
                  aria-label="人机选笔"
                  value={snap.aiPenChoice}
                  onChange={(e) => setAiPen(e.target.value as AiPenChoice)}
                  className="h-7 rounded-lg border border-slate-700/70 bg-[#182233] px-2 text-xs text-orange-300 outline-none focus:border-orange-400 cursor-pointer"
                >
                  <option value="random">AI：随机</option>
                  {ALL_PEN_ORDER.map((pt) => (
                    <option key={pt} value={pt}>
                      AI：{getPenLabel(pt, snap.customPen)}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex items-center gap-0.5 rounded-lg bg-[#182233] p-0.5 text-xs">
                {CAMERAS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCamera(c.id)}
                    className={`rounded-md px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      snap.cameraPreset === c.id
                        ? 'bg-slate-600/45 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={openCustomizer}
                  title="自定义笔"
                  className="flex h-7 items-center gap-1 rounded-lg border border-slate-700/70 bg-[#182233] px-2.5 text-xs font-medium text-cyan-300 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-700/60 cursor-pointer"
                >
                  <Sliders className="h-3 w-3" />
                  <span>定制</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  aria-label={snap.muted ? '开启音效' : '静音'}
                  title={snap.muted ? '开启音效' : '静音'}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700/70 bg-[#182233] text-slate-300 transition-colors hover:bg-slate-700/60 cursor-pointer"
                >
                  {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartMatch()}
                  aria-label="重新开始"
                  title="重新开始"
                  className="flex h-7 items-center gap-1 rounded-lg border border-slate-700/70 bg-[#182233] px-2.5 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-700/60 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>重开</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
