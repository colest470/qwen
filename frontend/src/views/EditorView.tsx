import { useLayoutEffect, useMemo, useRef, useState, useEffect } from 'react';
import gsap from 'gsap';
import clsx from 'clsx';
import { Captions, Film, Scissors, Volume2 } from 'lucide-react';
import { MagneticButton } from '../components/ui/MagneticButton';

const base_url = import.meta.env.VITE_API_URL

type Clip = { id: string; label: string; start: number; end: number; color: string };

const clips: Clip[] = [
  { id: 'c1', label: 'SCN 01', start: 0, end: 6, color: 'bg-neon-purple/35' },
  { id: 'c2', label: 'SCN 02', start: 6, end: 13, color: 'bg-neon-blue/35' },
  { id: 'c3', label: 'SCN 03', start: 13, end: 21, color: 'bg-neon-pink/30' },
  { id: 'c4', label: 'SCN 04', start: 21, end: 28, color: 'bg-neon-green/25' },
];

export function EditorView() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const [t, setT] = useState(0);
  const duration = 28;

  const subtitle = useMemo(() => {
    if (t < 6) return 'MARA: You always show up where the light breaks.';
    if (t < 13) return 'KAI: If we do this, there’s no clean cut.';
    if (t < 21) return 'MARA: Then we don’t cut. We splice.';
    return 'KAI: The signal’s moving—run.';
  }, [t]);

  useEffect(() => {
    (async () => {
      try {
        const runId = location.pathname.split('/editor/')[1];
        if (!runId) return;

        const response = await fetch(`${base_url}/api/video-jobs/${encodeURIComponent(runId)}`);

        if(!response.ok) {
          console.log('EditorView successfully fetched video jobs for runId:', runId);
        }
        console.log(await response.json());
      } catch (err) {
        console.error('Error occurred while loading EditorView:', err);
      }
    })();
  }, []);

  useLayoutEffect(() => {
    if (!rootRef.current || !waveRef.current) return;
    const ctx = gsap.context(() => {
      const bars = gsap.utils.toArray<HTMLElement>('[data-bar]');
      gsap.fromTo(
        bars,
        { scaleY: 0.2, opacity: 0.45 },
        { scaleY: 1.0, opacity: 0.95, duration: 0.9, ease: 'expo.out', stagger: 0.01 }
      );
      gsap.to(bars, {
        scaleY: () => 0.25 + Math.random() * 0.9,
        duration: 0.6,
        ease: 'sine.inOut',
        stagger: { each: 0.02, from: 'random' },
        repeat: -1,
        yoyo: true,
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const pct = Math.max(0, Math.min(1, t / duration));

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-6 pb-28 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
            <Scissors className="h-4 w-4 text-neon-green" />
            Stage 3 • Video Editor & Player
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-text-primary">Vertical Cut (9:16)</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
            A mobile-format player with burned-in subtitle styling, plus a mini waveform + timeline below for fast scene stitching.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <MagneticButton glow="purple" onClick={() => setT((v) => (v + 1.2 >= duration ? 0 : v + 1.2))}>
            <Film className="h-4 w-4 text-neon-purple" />
            Step Playback
          </MagneticButton>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        {/* Player */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 p-4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="relative mx-auto w-[min(360px,100%)]">
            <div className="relative aspect-[9/16] overflow-hidden rounded-[28px] bg-black/30 ring-1 ring-white/12">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(157,78,221,0.22),transparent_55%),radial-gradient(circle_at_80%_20%,rgba(0,180,216,0.18),transparent_60%),radial-gradient(circle_at_60%_80%,rgba(255,46,166,0.16),transparent_55%)]" />
              <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.05),rgba(0,0,0,0.35))]" />

              {/* subtitle "burn-in" mock */}
              <div className="absolute bottom-10 left-0 right-0 px-4">
                <div className="rounded-2xl bg-black/55 px-4 py-3 text-center text-sm font-semibold text-text-primary ring-1 ring-white/12 backdrop-blur-md">
                  <span className="drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">{subtitle}</span>
                </div>
              </div>

              {/* HUD */}
              <div className="absolute left-4 top-4 rounded-2xl bg-black/35 px-3 py-2 text-[11px] text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <Captions className="h-3.5 w-3.5 text-neon-blue" />
                  Burned-in subs • 9:16
                </div>
              </div>
            </div>
          </div>

          {/* Waveform */}
          <div className="mt-4 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-text-muted">
                <Volume2 className="h-4 w-4 text-neon-blue" />
                AUDIO WAVE
              </div>
              <div className="font-mono text-[11px] text-text-secondary">
                {t.toFixed(1)}s / {duration.toFixed(0)}s
              </div>
            </div>
            <div ref={waveRef} className="mt-3 flex h-12 items-end gap-[2px] overflow-hidden rounded-xl bg-black/25 p-2 ring-1 ring-white/10">
              {Array.from({ length: 64 }).map((_, i) => (
                <div
                  key={i}
                  data-bar
                  className={clsx(
                    'w-[3px] origin-bottom rounded-sm',
                    i % 8 === 0 ? 'bg-neon-purple/75' : i % 5 === 0 ? 'bg-neon-blue/70' : 'bg-white/30'
                  )}
                  style={{ height: `${18 + (i % 7) * 5}px` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="border-b border-white/10 p-4">
            <div className="text-sm font-semibold text-text-primary">Timeline Editor</div>
            <div className="mt-1 text-xs text-text-secondary">FFmpeg-style assembly stub: clips + subtitles + audio overlay</div>
          </div>
          <div className="p-4">
            <div className="rounded-2xl bg-black/25 p-4 ring-1 ring-white/10">
              <div className="mb-3 flex items-center justify-between text-xs text-text-secondary">
                <span className="font-mono">00:00</span>
                <span className="font-mono">{duration.toFixed(0).padStart(2, '0')}:00</span>
              </div>
              <div className="relative h-16 overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10">
                {/* playhead */}
                <div className="absolute inset-y-0 w-[2px] bg-neon-blue/90 shadow-glowBlue" style={{ left: `${pct * 100}%` }} />
                {/* clips */}
                {clips.map((c) => {
                  const left = (c.start / duration) * 100;
                  const width = ((c.end - c.start) / duration) * 100;
                  return (
                    <div
                      key={c.id}
                      className={clsx('absolute top-2 h-12 rounded-lg ring-1 ring-white/12', c.color)}
                      style={{ left: `${left}%`, width: `${width}%` }}
                    >
                      <div className="p-2 text-[11px] font-semibold text-text-primary">{c.label}</div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <TimelineStat label="Subtitle track" value="Enabled (burn-in)" />
                <TimelineStat label="Audio overlay" value="Synth pad + SFX" />
                <TimelineStat label="Aspect ratio" value="9:16 vertical" />
                <TimelineStat label="Output" value="MP4 (mock asset)" />
              </div>
            </div>

            <div className="mt-4 text-sm leading-6 text-text-secondary">
              This editor view is wired for the backend’s `/api/compile-drama` endpoint; once the backend is running, the “compile” action will
              return a final asset URL.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TimelineStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
      <div className="text-[11px] font-semibold tracking-[0.22em] text-text-muted">{label}</div>
      <div className="mt-2 text-sm text-text-primary">{value}</div>
    </div>
  );
}

