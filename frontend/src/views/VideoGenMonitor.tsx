import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import clsx from 'clsx';
import { Clapperboard, Cpu, Loader2, PlayCircle } from 'lucide-react';
import { MagneticButton } from '../components/ui/MagneticButton';
import { mockSceneQueue, type SceneBlock } from '../lib/mock';

export function VideoGenMonitor() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [queue, setQueue] = useState<SceneBlock[]>(() => structuredClone(mockSceneQueue));
  const [activeId, setActiveId] = useState(queue[0]?.id ?? 'scn-01');

  const active = useMemo(() => queue.find((q) => q.id === activeId) ?? queue[0], [queue, activeId]);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-row]', { opacity: 0, x: -12, duration: 0.7, ease: 'power3.out', stagger: 0.05 });
      gsap.from('[data-preview]', { opacity: 0, y: 16, duration: 0.8, ease: 'power3.out', delay: 0.15 });

      gsap.to('[data-sheen]', {
        x: '140%',
        duration: 2.2,
        ease: 'sine.inOut',
        repeat: -1,
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const simulateTick = () => {
    setQueue((prev) =>
      prev.map((s) => {
        if (s.status === 'Rendering complete' || s.status === 'Failed') return s;
        const next = Math.min(100, s.progress + Math.round(6 + Math.random() * 12));
        const status =
          next < 18
            ? 'Queueing'
            : next < 100
              ? 'Generating Motion via Wan API'
              : 'Rendering complete';
        return { ...s, progress: next, status };
      })
    );
  };

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-6 pb-28 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
            <Clapperboard className="h-4 w-4 text-neon-pink" />
            Stage 2 • Video Generation Monitor
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-text-primary">Wan / HappyHorse Queue</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
            Asynchronous batches stream progress states. Hover a scene to “preview” a 4-second loop (simulated for demo).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <MagneticButton glow="blue" onClick={simulateTick}>
            <Cpu className="h-4 w-4 text-neon-blue" />
            Simulate Tick
          </MagneticButton>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_0.95fr]">
        {/* Queue */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="border-b border-white/10 p-4">
            <div className="text-sm font-semibold text-text-primary">Media Queue</div>
            <div className="mt-1 text-xs text-text-secondary">Queueing → Generating → Rendering complete</div>
          </div>
          <div className="p-4">
            <div className="space-y-3">
              {queue.map((s) => (
                <div
                  key={s.id}
                  data-row
                  onMouseEnter={() => setActiveId(s.id)}
                  className={clsx(
                    'cursor-default rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 transition',
                    s.id === activeId ? 'ring-white/20 shadow-glowBlue' : 'hover:ring-white/16'
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-text-primary">{s.title}</div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-text-secondary">
                        {s.status === 'Generating Motion via Wan API' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-neon-blue" />
                        ) : (
                          <PlayCircle className="h-3.5 w-3.5 text-text-muted" />
                        )}
                        {s.status}
                      </div>
                    </div>
                    <div className="rounded-xl bg-black/25 px-2 py-1 font-mono text-[11px] text-text-secondary ring-1 ring-white/10">
                      {s.progress}%
                    </div>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/6 ring-1 ring-white/10">
                    <div
                      className={clsx(
                        'h-full rounded-full transition-[width] duration-300',
                        s.status === 'Rendering complete' ? 'bg-neon-green/70' : 'bg-neon-blue/70'
                      )}
                      style={{ width: `${s.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Preview */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="border-b border-white/10 p-4">
            <div className="text-sm font-semibold text-text-primary">Scene Preview</div>
            <div className="mt-1 text-xs text-text-secondary">Hover a node to swap preview</div>
          </div>

          <div className="p-4">
            <div data-preview className="relative overflow-hidden rounded-3xl bg-black/25 ring-1 ring-white/10">
              <div className="aspect-video">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(157,78,221,0.24),transparent_55%),radial-gradient(circle_at_80%_25%,rgba(0,180,216,0.22),transparent_60%),radial-gradient(circle_at_55%_78%,rgba(255,46,166,0.18),transparent_55%)]" />
                <div className="absolute inset-0 opacity-60">
                  <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.04),transparent_35%,rgba(255,255,255,0.06))]" />
                  <div data-sheen className="absolute -left-1/3 top-0 h-full w-1/3 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.10),transparent)] blur-md" />
                </div>
                <div className="absolute inset-0 flex items-end p-4">
                  <div className="w-full rounded-2xl bg-black/35 p-3 ring-1 ring-white/10 backdrop-blur-md">
                    <div className="text-xs font-semibold text-text-primary">{active?.title}</div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-text-secondary">
                      <span>{active?.status}</span>
                      <span className="font-mono">{active?.progress}%</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/6 ring-1 ring-white/10">
                      <div className="h-full rounded-full bg-neon-blue/70" style={{ width: `${active?.progress ?? 0}%` }} />
                    </div>
                    <div className="mt-2 text-[11px] text-text-muted">
                      Demo preview: animated gradient loop standing in for a 4-second scene clip.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <div className="text-xs font-semibold tracking-[0.24em] text-text-muted">PIPELINE NOTE</div>
              <div className="mt-2 text-sm leading-6 text-text-secondary">
                In production, each scene block would carry prompt + keyframe seed + motion params, then stream partial renders back for quick
                iteration.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

