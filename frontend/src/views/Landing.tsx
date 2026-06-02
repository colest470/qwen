import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '../components/ui/MagneticButton';
import { scrambleTo } from '../lib/textScramble';
import { Orbit, Sparkles, Wand2 } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

export function Landing() {
  const nav = useNavigate();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrambleRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    const ctx = gsap.context(() => {
      const hero = rootRef.current!.querySelector('[data-hero]');
      const nodes = gsap.utils.toArray<HTMLElement>('[data-parallax-node]');

      gsap.fromTo(
        hero,
        { opacity: 0, y: 20, filter: 'blur(10px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.9, ease: 'power3.out' }
      );

      nodes.forEach((n, i) => {
        gsap.fromTo(
          n,
          { opacity: 0, y: 18, scale: 0.96, filter: 'blur(10px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.9, delay: 0.25 + i * 0.08, ease: 'expo.out' }
        );

        gsap.to(n, {
          y: i % 2 === 0 ? -16 : 16,
          duration: 3.8 + i * 0.4,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
        });
      });

      if (scrambleRef.current) {
        const kill = scrambleTo(
          scrambleRef.current,
          'SCRIPT → STORYBOARD → WAN / HAPPYHORSE → FINAL EDIT',
          { speed: 1.1 }
        );
        return () => kill();
      }
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="relative min-h-screen">
      <div className="mx-auto max-w-6xl px-6 pb-28 pt-14 lg:pt-24">
        <div data-hero className="grid items-start gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
              <Orbit className="h-4 w-4 text-neon-blue" />
              Multiplatform • Dark Mode • GSAP Pipeline Canvas
            </div>

            <h1 className="mt-6 font-display text-5xl leading-[0.9] tracking-wide text-text-primary sm:text-6xl lg:text-7xl">
              AI <span className="text-neon-purple">Showrunner</span>
              <br />
              Dashboard
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-6 text-text-secondary sm:text-base">
              One agent, end-to-end short drama production: structured scriptwriting, storyboard keyframes, staged Wan/HappyHorse
              video generation, and a vertical 9:16 edit pipeline with subtitles.
            </p>

            <div className="mt-6 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 backdrop-blur-md">
              <div className="text-[11px] font-semibold tracking-[0.28em] text-text-muted">PIPELINE</div>
              <div className="mt-2 font-mono text-sm text-text-primary">
                <span ref={scrambleRef} />
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <MagneticButton glow="purple" onClick={() => nav('/canvas')}>
                <Wand2 className="h-4 w-4 text-neon-purple" />
                Launch Dashboard
              </MagneticButton>
              <MagneticButton glow="blue" onClick={() => nav('/studio')}>
                <Sparkles className="h-4 w-4 text-neon-blue" />
                Script & Storyboard
              </MagneticButton>
            </div>
          </div>

          {/* Parallax node-map preview (3D-ish) */}
          <div className="relative">
            <div className="absolute -inset-6 rounded-[32px] bg-gradient-to-br from-white/7 via-white/0 to-white/0 blur-2xl" />
            <div className="relative overflow-hidden rounded-[32px] bg-white/4 p-5 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(157,78,221,0.18),transparent_60%),radial-gradient(circle_at_80%_20%,rgba(0,180,216,0.14),transparent_55%)]" />
              <div className="relative grid gap-3">
                <ParallaxCard title="Script" meta="Qwen JSON scenes" accent="purple" />
                <div className="grid grid-cols-2 gap-3">
                  <ParallaxCard title="Storyboard" meta="Keyframes grid" accent="blue" />
                  <ParallaxCard title="Video Gen" meta="Wan / HappyHorse batches" accent="pink" />
                </div>
                <ParallaxCard title="Final Edit" meta="FFmpeg timeline + subs" accent="green" />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          <Feature
            title="Interactive Canvas"
            desc="Nodes fly in, connectors pulse, and progress streams in real-time from the backend agent."
          />
          <Feature title="Multiview Studio" desc="Formatted script editor + storyboard keyframes with consistent character memory." />
          <Feature title="Vertical Drama Output" desc="9:16 player + waveform + timeline for a ReelShort/DramaBox-style cut." />
        </div>
      </div>
    </div>
  );
}

function Feature({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10 backdrop-blur-md">
      <div className="text-sm font-semibold text-text-primary">{title}</div>
      <div className="mt-2 text-sm leading-6 text-text-secondary">{desc}</div>
    </div>
  );
}

function ParallaxCard({
  title,
  meta,
  accent,
}: {
  title: string;
  meta: string;
  accent: 'purple' | 'blue' | 'pink' | 'green';
}) {
  const accentClass =
    accent === 'purple'
      ? 'from-neon-purple/30 to-white/0'
      : accent === 'blue'
        ? 'from-neon-blue/30 to-white/0'
        : accent === 'pink'
          ? 'from-neon-pink/30 to-white/0'
          : 'from-neon-green/25 to-white/0';

  return (
    <div
      data-parallax-node
      className="relative overflow-hidden rounded-2xl bg-white/6 p-4 ring-1 ring-white/10"
      style={{ transformStyle: 'preserve-3d' }}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${accentClass}`} />
      <div className="relative">
        <div className="text-xs font-semibold tracking-[0.22em] text-text-muted">{title}</div>
        <div className="mt-2 text-sm text-text-secondary">{meta}</div>
      </div>
    </div>
  );
}

