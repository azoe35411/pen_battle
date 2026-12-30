import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DeskFlickEngine } from './game/engine';
import {
  ARENAS,
  ArenaId,
  CameraPreset,
  Difficulty,
  GameMode,
  GameSnapshot,
  PEN_ORDER,
  PEN_SPECS,
  PenType,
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
  selectedPenType: 'stylus',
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
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      } else if (e.code === 'Space' && (snap.phase === 'round_end' || snap.phase === 'match_end')) {
        e.preventDefault();
        engineRef.current?.nextRound();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap.phase]);

  const setMode = (m: GameMode) => engineRef.current?.setMode(m);
  const setArena = (a: ArenaId) => engineRef.current?.setArena(a);
  const setDifficulty = (d: Difficulty) => engineRef.current?.setDifficulty(d);
  const setPenType = (p: PenType) => engineRef.current?.setPenType(p);
  const setCamera = (c: CameraPreset) => engineRef.current?.setCameraPreset(c);

  const p1Name = snap.mode === 'local' ? '蓝方' : '我方';
  const p2Name = snap.mode === 'local' ? '橙方' : '对手';

  const statusText = (() => {
    if (snap.aim.active) {
      return `${snap.aim.offsetLabel} · ${snap.aim.powerPct}%`;
    }
    if (snap.lastEvent) return snap.lastEvent;
    if (snap.phase === 'ai_thinking') return '对手正在锁定目标';
    if (snap.phase === 'simulating') return '碰撞结算中';
    if (snap.phase === 'aiming') {
      return snap.mode === 'local'
        ? (snap.turn === 'p1' ? '轮到蓝方出击' : '轮到橙方出击')
        : '拖动己方笔身蓄力弹射';
    }
    return '';
  })();

  const subReadout = (() => {
    if (snap.aim.penLabel) {
      return `${snap.aim.penLabel} · ${snap.aim.rubberLabel}`;
    }
    if (snap.phase === 'aiming') {
      return '无障碍台面 · 拖拽空白处旋转视角';
    }
    return '';
  })();

  const resultHeadline = (() => {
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
          {snap.phase !== 'title' && (
            <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums whitespace-nowrap">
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
              {snap.mode !== 'local' && snap.winStreak > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>连胜 {snap.winStreak}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Turn / Active Pen Spec Readout */}
        {snap.phase !== 'title' && (
          <div className="flex flex-col items-end gap-0.5 text-right">
            <span
              className={`text-sm font-medium tabular-nums whitespace-nowrap ${
                snap.aim.active && snap.aim.powerPct >= 80
                  ? 'text-rose-400'
                  : snap.turn === 'p1'
                    ? 'text-cyan-400'
                    : 'text-orange-400'
              }`}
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

      {/* Initial Launch Strip — keeps obsidian 3D arena unobstructed */}
      {snap.phase === 'title' && (
        <div className="pointer-events-auto absolute bottom-6 left-1/2 z-20 w-[min(94vw,760px)] -translate-x-1/2 rounded-xl border border-slate-700/70 bg-[#0f1622]/94 px-5 py-4 shadow-xl">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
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

            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-[#081018] whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-400 cursor-pointer"
            >
              开始对战
            </button>
          </div>

          {(snap.mode === '1v1' || snap.mode === 'local') && (
            <div className="mt-3 flex flex-wrap items-center gap-1 rounded-lg bg-[#182233] p-0.5 text-xs">
              {PEN_ORDER.map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPenType(pt)}
                  className={`rounded-md px-2.5 py-1.5 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    snap.selectedPenType === pt
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {PEN_SPECS[pt].label}
                </button>
              ))}
            </div>
          )}

          <p className="mt-2.5 text-[11px] text-slate-400">
            6 款高精度笔型 · 橡胶圈与硅胶握套具备真实高摩擦减速效果 · 偏尾甩击旋转更强，居中击打冲量最大
          </p>
        </div>
      )}

      {/* Compact Round / Match Result Banner */}
      {(snap.phase === 'round_end' || snap.phase === 'match_end') && (
        <div className="pointer-events-auto absolute bottom-24 left-1/2 z-20 flex -translate-x-1/2 items-center gap-5 rounded-xl border border-slate-700/80 bg-[#0f1622]/96 px-6 py-3.5 shadow-xl">
          <div className="flex flex-col">
            <span className="text-base font-semibold text-slate-100 whitespace-nowrap">
              {resultHeadline}
            </span>
            <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
              {p1Name} {snap.scoreP1} : {snap.scoreP2} {p2Name}
              {snap.mode !== 'local' && snap.totalWins > 0 ? ` · 累计胜场 ${snap.totalWins}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => engineRef.current?.nextRound()}
            className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-[#081018] whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-400 cursor-pointer"
          >
            {snap.phase === 'match_end' ? '再来一局' : '下一局'}
          </button>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      {snap.phase !== 'title' && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex w-[min(94vw,900px)] -translate-x-1/2 flex-col items-center">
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
              {/* Mode */}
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

              {/* Surface Friction Preset */}
              <div className="flex items-center gap-0.5 rounded-lg bg-[#182233] p-0.5 text-xs">
                {ARENAS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setArena(a.id)}
                    className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      snap.arenaId === a.id
                        ? 'bg-slate-600/45 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {a.name}
                  </button>
                ))}
              </div>

              {/* Difficulty (vs AI) */}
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

              {/* Camera preset */}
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

              {/* Audio & Restart */}
              <div className="flex items-center gap-1.5">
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
