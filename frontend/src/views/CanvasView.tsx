import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import clsx from 'clsx';
import { Play, Radar, Sparkles } from 'lucide-react';
import { MagneticButton } from '../components/ui/MagneticButton';
import { startPipeline, streamPipeline, type PipelineEvent } from '../lib/api';
import type { PipelineStage, ShowrunnerLog } from '../lib/mock';

type StageKey = PipelineStage['key'];

const stageOrder: StageKey[] = ['script', 'storyboard', 'video', 'edit'];

const initialStages: PipelineStage[] = [
  { key: 'script', title: 'Scriptwriting', subtitle: 'Qwen JSON Scenes + Dialogue', status: 'idle', progress: 0, eta: '—' },
  { key: 'storyboard', title: 'Storyboard', subtitle: 'Keyframes + Visual Consistency', status: 'idle', progress: 0, eta: '—' },
  { key: 'video', title: 'Wan / HappyHorse', subtitle: 'Scene Motion Batches', status: 'idle', progress: 0, eta: '—' },
  { key: 'edit', title: 'Final Edit', subtitle: 'FFmpeg Timeline + Subtitles', status: 'idle', progress: 0, eta: '—' },
];

export function CanvasView() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [runId, setRunId] = useState<string | null>(() => sessionStorage.getItem('showrunner_runId'));
  const [stages, setStages] = useState<PipelineStage[]>(() => structuredClone(initialStages));
  const [logs, setLogs] = useState<ShowrunnerLog[]>([]);
  const [assetUrl, setAssetUrl] = useState<string | null>(null);

  const stageByKey = useMemo(() => {
    const map = new Map(stages.map((s) => [s.key, s]));
    return map;
  }, [stages]);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-stage-card]');
      gsap.from(cards, { opacity: 0, y: 28, duration: 1.0, ease: 'elastic.out(1, 0.55)', stagger: 0.08 });

      const lines = gsap.utils.toArray<SVGPathElement>('[data-conn]');
      lines.forEach((p) => {
        const len = p.getTotalLength();
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(p, { strokeDashoffset: 0, duration: 1.0, ease: 'power2.out', delay: 0.35 });
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const pushLog = (l: Omit<ShowrunnerLog, 't'> & { t?: number }) => {
    setLogs((prev) => [...prev.slice(-80), { t: l.t ?? Date.now(), level: l.level, msg: l.msg }]);
  };

  const applyStageEvent = (ev: Extract<PipelineEvent, { type: 'stage' }>) => {
    setStages((prev) =>
      prev.map((s) =>
        s.key === ev.stage
          ? {
              ...s,
              status: ev.status === 'running' ? 'running' : ev.status === 'done' ? 'done' : 'error',
              progress: ev.progress,
              eta: ev.status === 'done' ? '—' : `${Math.max(1, Math.round((100 - ev.progress) / 9))}m`,
            }
          : s
      )
    );
  };

  const startRun = async () => {
    setAssetUrl(null);
    const existingRunId = sessionStorage.getItem('showrunner_runId');
    const { runId: id } = await startPipeline(existingRunId ? { runId: existingRunId } : {});
    setRunId(id);
    sessionStorage.setItem('showrunner_runId', id);
    setStages(structuredClone(initialStages).map((s) => ({ ...s, status: 'idle', progress: 0, eta: '—' })));
    setLogs([]);
    pushLog({ level: 'info', msg: `Run created: ${id}` });

    const stop = streamPipeline(id, (ev) => {
      if (ev.type === 'log') pushLog(ev);
      if (ev.type === 'stage') applyStageEvent(ev);
      if (ev.type === 'done') {
        setAssetUrl(ev.assetUrl);
        pushLog({ level: 'ok', msg: `Final asset ready: ${ev.assetUrl}` });
        stop();
      }
    });
  };

  const activeStage = stages.find((s) => s.status === 'running')?.key ?? null;

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-6 pb-28 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
            <Radar className="h-4 w-4 text-neon-blue" />
            Interactive Showrunner Canvas
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-text-primary">Pipeline Orchestration</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
            Nodes animate into place, connectors pulse like glowing data streams, and stage progress streams live from the agent backend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MagneticButton glow="purple" onClick={startRun}>
            <Play className="h-4 w-4 text-neon-purple" />
            Start Run
          </MagneticButton>
          {runId && (
            <div className="rounded-xl bg-white/5 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10">
              <span className="text-text-muted">runId</span> <span className="font-mono text-text-primary">{runId}</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.55fr_0.85fr]">
        <div className="relative overflow-hidden rounded-[28px] bg-white/4 p-6 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(157,78,221,0.14),transparent_55%),radial-gradient(circle_at_80%_20%,rgba(0,180,216,0.12),transparent_60%)]" />

          {/* Canvas grid */}
          <div className="relative min-h-[520px]">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1000 560" preserveAspectRatio="none">
              <defs>
                <linearGradient id="edge" x1="0" x2="1">
                  <stop offset="0" stopColor="rgba(157,78,221,0.7)" />
                  <stop offset="0.55" stopColor="rgba(0,180,216,0.55)" />
                  <stop offset="1" stopColor="rgba(255,46,166,0.55)" />
                </linearGradient>
                <filter id="glow">
                  <feGaussianBlur stdDeviation="2.6" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Curved connectors reminiscent of the brief screenshot */}
              <path data-conn d="M 250 140 C 410 120 430 210 510 260" stroke="url(#edge)" strokeWidth="2.2" fill="none" filter="url(#glow)" opacity="0.9" />
              <path data-conn d="M 250 140 C 410 160 420 330 510 370" stroke="url(#edge)" strokeWidth="2.2" fill="none" filter="url(#glow)" opacity="0.75" />
              <path data-conn d="M 680 315 C 740 330 820 310 875 285" stroke="url(#edge)" strokeWidth="2.2" fill="none" filter="url(#glow)" opacity="0.85" />

              {/* Pulsing “data stream” overlay */}
              {activeStage && (
                <>
                  <path
                    d="M 250 140 C 410 120 430 210 510 260"
                    stroke="rgba(0,180,216,0.85)"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray="10 22"
                    className="dash-move"
                    opacity={activeStage === 'storyboard' || activeStage === 'video' || activeStage === 'edit' ? 0.9 : 0.0}
                    filter="url(#glow)"
                  />
                  <path
                    d="M 250 140 C 410 160 420 330 510 370"
                    stroke="rgba(157,78,221,0.85)"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray="10 22"
                    className="dash-move"
                    opacity={activeStage === 'video' || activeStage === 'edit' ? 0.9 : 0.0}
                    filter="url(#glow)"
                  />
                  <path
                    d="M 680 315 C 740 330 820 310 875 285"
                    stroke="rgba(255,46,166,0.85)"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray="10 22"
                    className="dash-move"
                    opacity={activeStage === 'edit' ? 0.9 : 0.0}
                    filter="url(#glow)"
                  />
                </>
              )}
            </svg>

            {/* Stage cards */}
            <StageCard
              data-stage-card
              className="absolute left-[6%] top-[10%] w-[min(360px,44%)]"
              stage={stageByKey.get('script')!}
              active={activeStage === 'script'}
            />
            <StageCard
              data-stage-card
              className="absolute left-[46%] top-[35%] w-[min(340px,40%)]"
              stage={stageByKey.get('storyboard')!}
              active={activeStage === 'storyboard'}
            />
            <StageCard
              data-stage-card
              className="absolute left-[46%] top-[55%] w-[min(340px,40%)]"
              stage={stageByKey.get('video')!}
              active={activeStage === 'video'}
            />
            <StageCard
              data-stage-card
              className="absolute left-[72%] top-[42%] w-[min(260px,26%)]"
              stage={stageByKey.get('edit')!}
              active={activeStage === 'edit'}
            />
          </div>

          {assetUrl && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <div className="flex items-center gap-2 text-sm text-text-primary">
                <Sparkles className="h-4 w-4 text-neon-green" />
                Final asset ready
              </div>
              <a
                className="rounded-xl bg-white/6 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10 hover:bg-white/8"
                href={assetUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open output
              </a>
            </div>
          )}
        </div>

        {/* Logs panel */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="border-b border-white/10 p-4">
            <div className="text-sm font-semibold text-text-primary">Agent Logs</div>
            <div className="mt-1 text-xs text-text-secondary">Live stream (SSE) from the backend pipeline</div>
          </div>
          <div className="max-h-[560px] overflow-auto p-4">
            <div className="space-y-2 font-mono text-[11px] leading-5">
              {logs.length === 0 ? (
                <div className="text-text-muted">No logs yet — start a run.</div>
              ) : (
                logs
                  .slice(-90)
                  .map((l, idx) => (
                    <div key={idx} className="flex gap-2">
                      <span className="min-w-[74px] text-text-muted">
                        {new Date(l.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                      <span
                        className={clsx(
                          'min-w-[44px] font-semibold',
                          l.level === 'ok'
                            ? 'text-neon-green'
                            : l.level === 'warn'
                              ? 'text-yellow-300/90'
                              : l.level === 'err'
                                ? 'text-red-300/90'
                                : 'text-neon-blue'
                        )}
                      >
                        {l.level.toUpperCase()}
                      </span>
                      <span className="text-text-secondary">{l.msg}</span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Small status strip */}
      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        {stageOrder.map((k) => {
          const s = stageByKey.get(k)!;
          return (
            <div key={k} className="rounded-2xl bg-white/4 p-4 ring-1 ring-white/10 backdrop-blur-md">
              <div className="text-xs font-semibold tracking-[0.24em] text-text-muted">{s.title}</div>
              <div className="mt-2 flex items-center justify-between text-xs text-text-secondary">
                <span className="capitalize">{s.status}</span>
                <span className="font-mono">{s.progress}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/6 ring-1 ring-white/10">
                <div
                  className={clsx(
                    'h-full rounded-full transition-[width] duration-300',
                    s.key === 'script'
                      ? 'bg-neon-purple/70'
                      : s.key === 'storyboard'
                        ? 'bg-neon-blue/70'
                        : s.key === 'video'
                          ? 'bg-neon-pink/65'
                          : 'bg-neon-green/60'
                  )}
                  style={{ width: `${s.progress}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StageCard({
  stage,
  active,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { stage: PipelineStage; active: boolean }) {
  const accent =
    stage.key === 'script'
      ? 'from-neon-purple/35'
      : stage.key === 'storyboard'
        ? 'from-neon-blue/35'
        : stage.key === 'video'
          ? 'from-neon-pink/30'
          : 'from-neon-green/25';

  return (
    <div
      className={clsx(
        'group relative overflow-hidden rounded-3xl bg-white/6 p-5 ring-1 ring-white/12 backdrop-blur-xl',
        'transition',
        active ? 'shadow-glowBlue ring-white/18' : 'hover:ring-white/18',
        className
      )}
      {...props}
    >
      <div className={clsx('absolute inset-0 bg-gradient-to-br', accent, 'to-white/0')} />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-text-primary">{stage.title}</div>
            <div className="mt-1 text-xs text-text-secondary">{stage.subtitle}</div>
          </div>
          <div
            className={clsx(
              'rounded-full px-2 py-1 text-[11px] font-semibold ring-1',
              stage.status === 'done'
                ? 'bg-neon-green/15 text-neon-green ring-neon-green/30'
                : stage.status === 'running'
                  ? 'bg-neon-blue/15 text-neon-blue ring-neon-blue/30'
                  : stage.status === 'error'
                    ? 'bg-red-500/15 text-red-200 ring-red-500/30'
                    : 'bg-white/6 text-text-muted ring-white/12'
            )}
          >
            {stage.status.toUpperCase()}
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px] text-text-secondary">
            <span className="font-mono">{stage.eta}</span>
            <span className="font-mono">{stage.progress}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/6 ring-1 ring-white/10">
            <div
              className={clsx(
                'h-full rounded-full transition-[width] duration-300',
                stage.key === 'script'
                  ? 'bg-neon-purple/75'
                  : stage.key === 'storyboard'
                    ? 'bg-neon-blue/75'
                    : stage.key === 'video'
                      ? 'bg-neon-pink/70'
                      : 'bg-neon-green/65'
              )}
              style={{ width: `${stage.progress}%` }}
            />
          </div>
        </div>

        {/* Bounding-box overlay vibe while active */}
        {active && (
          <div className="pointer-events-none absolute inset-4 rounded-2xl ring-1 ring-white/20">
            <div className="absolute -left-2 -top-2 h-6 w-6 rounded-md border border-white/30" />
            <div className="absolute -right-2 -top-2 h-6 w-6 rounded-md border border-white/30" />
            <div className="absolute -left-2 -bottom-2 h-6 w-6 rounded-md border border-white/30" />
            <div className="absolute -right-2 -bottom-2 h-6 w-6 rounded-md border border-white/30" />
          </div>
        )}
      </div>
    </div>
  );
}

