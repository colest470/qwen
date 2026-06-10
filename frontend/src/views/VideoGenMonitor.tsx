import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import clsx from 'clsx';
import { Clapperboard, Cpu, Loader2, PlayCircle, RefreshCw } from 'lucide-react';
import { MagneticButton } from '../components/ui/MagneticButton';
import { generateVideoBatch, getVideoJobs, pollVideoJobs, type VideoJob } from '../lib/api';

export function VideoGenMonitor() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [runId] = useState<string | null>(() => sessionStorage.getItem('showrunner_runId'));
  const [queue, setQueue] = useState<VideoJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const active = useMemo(() => {
    if (!queue.length) return null;
    if (activeId) {
      const found = queue.find((q) => String(q.scene_number) === activeId || q.taskId === activeId);
      if (found) return found;
    }
    return queue[0];
  }, [queue, activeId]);

  const loadJobs = useCallback(async (id: string) => {
    try {
      const res = await getVideoJobs(id);
      setQueue(res.jobs);
      if (res.jobs[0]) setActiveId(String(res.jobs[0].scene_number ?? res.jobs[0].taskId));
    } catch {
      setQueue([]);
    }
  }, []);

  useEffect(() => {
    if (runId) loadJobs(runId);
  }, [runId, loadJobs]);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-row]', { opacity: 0, x: -12, duration: 0.7, ease: 'power3.out', stagger: 0.05 });
      gsap.from('[data-preview]', { opacity: 0, y: 16, duration: 0.8, ease: 'power3.out', delay: 0.15 });
    }, rootRef);
    return () => ctx.revert();
  }, [queue.length]);

  const onDispatchBatch = async () => {
    if (!runId) {
      setError('No runId — generate a script in Studio first, then return here.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await generateVideoBatch({ runId, ratio: '9:16', duration: 5 });
      setQueue(res.jobs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video batch dispatch failed.');
    } finally {
      setLoading(false);
    }
  };

  const onPoll = async () => {
    if (!runId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await pollVideoJobs(runId);
      setQueue(res.jobs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Poll failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-6 pb-28 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
            <Clapperboard className="h-4 w-4 text-neon-pink" />
            Stage 2 • Video Generation Monitor
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-text-primary">HappyHorse Queue</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
            Async text-to-video via <code className="text-neon-blue">happyhorse-1.0-t2v</code>. Jobs poll DashScope task status until renders complete.
          </p>
          {runId && (
            <div className="mt-2 font-mono text-xs text-text-muted">
              runId: <span className="text-text-secondary">{runId}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <MagneticButton glow="blue" disabled={loading || !runId} onClick={onDispatchBatch}>
            <Cpu className="h-4 w-4 text-neon-blue" />
            {loading ? 'Working…' : 'Dispatch Batch'}
          </MagneticButton>
          <MagneticButton glow="purple" disabled={loading || !runId} onClick={onPoll}>
            <RefreshCw className="h-4 w-4 text-neon-purple" />
            Poll Status
          </MagneticButton>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_0.95fr]">
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="border-b border-white/10 p-4">
            <div className="text-sm font-semibold text-text-primary">Media Queue</div>
            <div className="mt-1 text-xs text-text-secondary">Queueing → Generating Motion via Wan API → Rendering complete</div>
          </div>
          <div className="p-4">
            {queue.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-8 text-center text-sm text-text-secondary">
                No video jobs yet. Generate a script in Studio, then dispatch a HappyHorse batch here.
              </div>
            ) : (
              <div className="space-y-3">
                {queue.map((s) => {
                  const id = String(s.scene_number ?? s.taskId);
                  return (
                    <div
                      key={id}
                      data-row
                      onMouseEnter={() => setActiveId(id)}
                      className={clsx(
                        'cursor-default rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 transition',
                        activeId === id ? 'ring-white/20 shadow-glowBlue' : 'hover:ring-white/16'
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-text-primary">
                            {s.title ?? `Scene ${String(s.scene_number ?? '?').padStart(2, '0')}`}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-xs text-text-secondary">
                            {s.status === 'Generating Motion via Wan API' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-neon-blue" />
                            ) : (
                              <PlayCircle className="h-3.5 w-3.5 text-text-muted" />
                            )}
                            {s.status}
                            {s.taskId && <span className="font-mono text-[10px] text-text-muted">({s.taskId.slice(0, 8)}…)</span>}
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
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="border-b border-white/10 p-4">
            <div className="text-sm font-semibold text-text-primary">Scene Preview</div>
            <div className="mt-1 text-xs text-text-secondary">Hover a queue item to preview</div>
          </div>

          <div className="p-4">
            <div data-preview className="relative overflow-hidden rounded-3xl bg-black/25 ring-1 ring-white/10">
              <div className="aspect-video">
                {active?.videoUrl ? (
                  <video src={active.videoUrl} className="h-full w-full object-cover" autoPlay muted loop playsInline />
                ) : (
                  <>
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(157,78,221,0.24),transparent_55%),radial-gradient(circle_at_80%_25%,rgba(0,180,216,0.22),transparent_60%)]" />
                    <div className="absolute inset-0 flex items-center justify-center text-sm text-text-muted">
                      {active ? 'Rendering in progress…' : 'Select a scene'}
                    </div>
                  </>
                )}
                <div className="absolute inset-0 flex items-end p-4">
                  <div className="w-full rounded-2xl bg-black/35 p-3 ring-1 ring-white/10 backdrop-blur-md">
                    <div className="text-xs font-semibold text-text-primary">
                      {active?.title ?? (active ? `Scene ${active.scene_number}` : 'No preview')}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-text-secondary">
                      <span>{active?.status ?? '—'}</span>
                      <span className="font-mono">{active?.progress ?? 0}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
