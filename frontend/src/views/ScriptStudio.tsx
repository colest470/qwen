import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FileJson2, Image, Sparkles, Wand2 } from 'lucide-react';
import clsx from 'clsx';
import { MagneticButton } from '../components/ui/MagneticButton';
import { generateScript } from '../lib/api';
import { mockKeyframes, mockQwenScenes, type QwenScene } from '../lib/mock';

gsap.registerPlugin(ScrollTrigger);

export function ScriptStudio() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [prompt, setPrompt] = useState(
    'Write a 4-scene cyberpunk romance short drama in vertical 9:16 style. Keep scenes snappy, high tension, and end on a cliffhanger.'
  );
  const [scenes, setScenes] = useState<QwenScene[]>(mockQwenScenes);
  const [loading, setLoading] = useState(false);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    const ctx = gsap.context(() => {
      const blocks = gsap.utils.toArray<HTMLElement>('[data-reveal]');
      blocks.forEach((b) => {
        gsap.fromTo(
          b,
          { opacity: 0, y: 16, filter: 'blur(10px)' },
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.7,
            ease: 'power3.out',
            scrollTrigger: { trigger: b, start: 'top 85%' },
          }
        );
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const formatted = useMemo(() => formatScenes(scenes), [scenes]);

  const onGenerate = async () => {
    setLoading(true);
    try {
      const res = await generateScript({
        prompt,
        characters: [
          { name: 'MARA', visual: 'Neon purple undercut hair, cyber jacket, luminous freckles', voice: 'warm, sharp, fast cadence' },
          { name: 'KAI', visual: 'Wan blue visor, dark trench, subtle chrome implants', voice: 'low, controlled, vulnerable' },
        ],
      });
      setScenes(res.scenes);
    } catch {
      // fall back to mock on demo
      setScenes(mockQwenScenes);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-6 pb-28 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
            <FileJson2 className="h-4 w-4 text-neon-purple" />
            Stage 1 • Script & Storyboard Studio
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-text-primary">Script + Keyframes</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
            Left: Qwen structured JSON script output. Right: storyboard keyframes with visual consistency memory.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MagneticButton glow="purple" disabled={loading} onClick={onGenerate} className={clsx(loading && 'opacity-70')}>
            <Wand2 className="h-4 w-4 text-neon-purple" />
            {loading ? 'Generating…' : 'Generate with Qwen'}
          </MagneticButton>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 backdrop-blur-md" data-reveal>
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.28em] text-text-muted">
          <Sparkles className="h-4 w-4 text-neon-blue" />
          PROMPT
        </div>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="mt-3 h-24 w-full resize-none rounded-xl bg-black/30 p-3 text-sm text-text-primary ring-1 ring-white/10 outline-none focus:ring-white/20"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Script panel */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl" data-reveal>
          <div className="flex items-center justify-between border-b border-white/10 p-4">
            <div>
              <div className="text-sm font-semibold text-text-primary">AI Script Editor</div>
              <div className="mt-1 text-xs text-text-secondary">Structured scenes: visual_description, dialogue, audio_cues</div>
            </div>
            <div className="rounded-xl bg-white/6 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10">
              <span className="font-mono">{scenes.length}</span> scenes
            </div>
          </div>
          <div className="p-4">
            <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap rounded-2xl bg-black/25 p-4 font-mono text-[12px] leading-5 text-text-secondary ring-1 ring-white/10">
              {formatted}
            </pre>
          </div>
        </div>

        {/* Storyboard panel */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl" data-reveal>
          <div className="flex items-center justify-between border-b border-white/10 p-4">
            <div>
              <div className="text-sm font-semibold text-text-primary">Storyboard Keyframes</div>
              <div className="mt-1 text-xs text-text-secondary">Grid previews (mocked), ready for Wan/HappyHorse handoff</div>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl bg-white/6 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10">
              <Image className="h-4 w-4 text-neon-blue" />
              6 frames
            </div>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {mockKeyframes.map((k) => (
                <div key={k.id} className="group relative overflow-hidden rounded-2xl bg-white/6 ring-1 ring-white/10">
                  <div className={clsx('aspect-[4/5] bg-gradient-to-br', k.gradient)} />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.18),transparent_55%)] opacity-0 transition group-hover:opacity-100" />
                  <div className="absolute bottom-0 left-0 right-0 p-2">
                    <div className="rounded-xl bg-black/35 px-2 py-1 text-[11px] text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
                      {k.label}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-xs text-text-muted">
              Tip: in a real pipeline this panel would be seeded by image generation + character bible prompts for consistent faces/outfits.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatScenes(scenes: QwenScene[]) {
  const blocks = scenes.map((s) => {
    const d = s.dialogue.map((x) => `  - ${x.character}: ${x.line}`).join('\n');
    const a = s.audio_cues.map((x) => `  - ${x}`).join('\n');
    return `scene_number: ${s.scene_number}\nvisual_description: ${s.visual_description}\ndialogue:\n${d}\naudio_cues:\n${a}\n`;
  });
  return blocks.join('\n');
}

