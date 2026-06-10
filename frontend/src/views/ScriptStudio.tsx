import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FileJson2, Image, Sparkles, Wand2, Video } from 'lucide-react';
import clsx from 'clsx';
import { MagneticButton } from '../components/ui/MagneticButton';
import { generateKeyframes, generateScript, startPipeline, type Keyframe } from '../lib/api';

gsap.registerPlugin(ScrollTrigger);

// Defined the accurate types right where they are needed
interface DialogueLine {
  character: string;
  line: string;
}

interface QwenScene {
  scene_number: number;
  visual_description: string;
  dialogue: DialogueLine[];
  audio_cues: string[];
}

export function ScriptStudio() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  
  // FIXED: Initialized as empty string to prevent the textarea from flickering between undefined/controlled states
  const [prompt, setPrompt] = useState<string>('');
  const [scenes, setScenes] = useState<QwenScene[]>([]);
  const [keyframes, setKeyframes] = useState<Keyframe[]>([]);
  const [runId, setRunId] = useState<string | null>(null);
  const [characterBible, setCharacterBible] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [frameLoading, setFrameLoading] = useState(false);
  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editableScript, setEditableScript] = useState<string>('');
  const [copy, setCopy] = useState(false);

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

  // Update editable script when formatted changes
  useLayoutEffect(() => {
    setEditableScript(formatted);
  }, [formatted]);

  const onGenerate = async () => {
    if (!prompt.trim()) {
      setError('Please provide a prompt before generating.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await generateScript({
        prompt: prompt.trim(),
      });
      
      if (res && Array.isArray(res.scenes)) {
        setScenes(res.scenes);
        setRunId(res.runId);
        setCharacterBible(res.characterBible ?? null);
        setKeyframes([]);
      } else {
        throw new Error('API response layout did not contain valid scenes array.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error occurred while contacting the script generation server.');
    } finally {
      setLoading(false);
    }
  };

  const onGenerateKeyframes = async () => {
    if (!runId || scenes.length === 0) {
      setError('Generate a script first.');
      return;
    }

    setFrameLoading(true);
    setError(null);
    try {
      const res = await generateKeyframes({ runId, scenes});
      setKeyframes(res.keyframes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Keyframe generation failed.');
    } finally {
      setFrameLoading(false);
    }
  };

  const onRunFullPipeline = async () => {
    if (!runId || scenes.length === 0) {
      setError('Generate a script first.');
      return;
    }

    setPipelineLoading(true);
    setError(null);
    try {
      await startPipeline({ runId, scenes, characterBible: characterBible ?? undefined, prompt: prompt.trim() });
      sessionStorage.setItem('showrunner_runId', runId);
      window.location.href = '/canvas';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pipeline start failed.');
    } finally {
      setPipelineLoading(false);
    }
  };

  const handleScriptEdit = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setEditableScript(e.target.value);
    // Here you could add logic to parse the edited script back into scenes
    // if needed for downstream functionality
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
            Left: Qwen structured JSON script output. Right: storyboard keyframes parsed dynamically from the API results.
          </p>
        </div>
        {runId && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10">
              <span className="text-text-muted">runId</span>
              <span className="font-mono text-text-primary">{runId}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(runId);
                  setCopy(true);
                  setTimeout(() => setCopy(false), 2000);
                }}
                className="ml-2 rounded-lg bg-white/10 px-2 py-1 text-text-primary transition-colors hover:bg-white/20"
                title="Copy runId"
              >
                {copy ? "Copy 📋" : "Copied ✅"}
              </button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <MagneticButton glow="purple" disabled={loading || !prompt.trim()} onClick={onGenerate} className={clsx(loading && 'opacity-70')}>
            <Wand2 className="h-4 w-4 text-neon-purple" />
            {loading ? 'Generating…' : 'Generate Script'}
          </MagneticButton>
          <MagneticButton glow="blue" disabled={frameLoading || scenes.length === 0} onClick={onGenerateKeyframes} className={clsx(frameLoading && 'opacity-70')}>
            <Video className="h-4 w-4 text-neon-blue" />
            {frameLoading ? 'Rendering…' : 'Generate Keyframes'}
          </MagneticButton>
          <MagneticButton glow="purple" disabled={pipelineLoading || scenes.length === 0} onClick={onRunFullPipeline} className={clsx(pipelineLoading && 'opacity-70')}>
            <Sparkles className="h-4 w-4 text-neon-purple" />
            {pipelineLoading ? 'Starting…' : 'Run Full Pipeline'}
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
          placeholder="Enter a storyline description or premise for your script..."
          className="mt-3 h-24 w-full resize-none rounded-xl bg-black/30 p-3 text-sm text-text-primary ring-1 ring-white/10 outline-none focus:ring-white/20 placeholder:text-text-muted"
        />
        {error ? (
          <div className="mt-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">
            {error}
          </div>
        ) : null}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Script panel */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl" data-reveal>
          <div className="flex items-center justify-between border-b border-white/10 p-4">
            <div>
              <div className="text-sm font-semibold text-text-primary">AI Script Editor</div>
              <div className="mt-1 text-xs text-text-secondary">Structured scenes: visual_description, dialogue, audio_cues (Editable)</div>
            </div>
            <div className="rounded-xl bg-white/6 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10">
              <span className="font-mono">{scenes.length}</span> scenes
            </div>
          </div>
          <div className="p-4">
            {scenes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-8 text-center text-sm text-text-secondary">
                No screenplay output to read yet. Fill out the prompt window above.
              </div>
            ) : (
              <textarea
                value={editableScript}
                onChange={handleScriptEdit}
                className="h-[560px] w-full resize-none overflow-auto whitespace-pre-wrap rounded-2xl bg-black/25 p-4 font-mono text-[12px] leading-5 text-text-secondary ring-1 ring-white/10 outline-none border-none focus:ring-white/20"
                placeholder="Script will appear here and can be edited..."
              />
            )}
          </div>
        </div>

        {/* Storyboard panel */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl" data-reveal>
          <div className="flex items-center justify-between border-b border-white/10 p-4">
            <div>
              <div className="text-sm font-semibold text-text-primary">Storyboard Keyframes</div>
              <div className="mt-1 text-xs text-text-secondary">Visual generation descriptions passed straight from Qwen Engine</div>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl bg-white/6 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10">
              <Image className="h-4 w-4 text-neon-blue" />
              {keyframes.length > 0 ? `${keyframes.filter((k) => k.status === 'done').length}/${keyframes.length}` : scenes.length} frames
            </div>
          </div>
          <div className="p-4">
            {scenes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-8 text-center text-sm text-text-secondary">
                Generate a Qwen script to populate the storyboard preview grids.
              </div>
            ) : keyframes.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {keyframes.map((kf) => (
                  <div key={kf.scene_number} className="group relative overflow-hidden rounded-2xl bg-white/6 ring-1 ring-white/10">
                    {kf.imageUrl ? (
                      <img src={kf.imageUrl} alt={`Scene ${kf.scene_number}`} className="aspect-[4/5] w-full object-cover" />
                    ) : (
                      <div className="aspect-[4/5] bg-gradient-to-br from-red-500/20 via-purple-500/10 to-white/5 flex items-center justify-center p-3 text-center text-[11px] text-text-muted">
                        {kf.error ?? 'Generation failed'}
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                      <div className="w-fit rounded-xl bg-black/50 px-2 py-0.5 text-[10px] text-neon-blue ring-1 ring-white/10 backdrop-blur-md font-mono">
                        Scene {kf.scene_number}
                      </div>
                      <div className="mt-1 text-[11px] leading-4 text-text-primary line-clamp-2">
                        {kf.visual_description}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {scenes.map((scene) => (
                  <div key={scene.scene_number} className="group relative overflow-hidden rounded-2xl bg-white/6 ring-1 ring-white/10">
                    <div className="aspect-[4/5] bg-gradient-to-br from-purple-500/25 via-blue-500/10 to-white/5" />
                    <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                      <div className="w-fit rounded-xl bg-black/50 px-2 py-0.5 text-[10px] text-neon-blue ring-1 ring-white/10 backdrop-blur-md font-mono">
                        Scene {scene.scene_number}
                      </div>
                      <div className="mt-1 text-[11px] leading-4 text-text-primary line-clamp-3">
                        {scene.visual_description}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Fixed formatting loop to safely structure real arrays safely
function formatScenes(scenes: QwenScene[]): string {
  if (!scenes || scenes.length === 0) return '';
  
  return scenes.map((s) => {
    const lines = Array.isArray(s.dialogue) 
      ? s.dialogue.map((x) => `  - ${x.character}: "${x.line}"`).join('\n')
      : '  - None';
      
    const cues = Array.isArray(s.audio_cues) 
      ? s.audio_cues.map((x) => `  - ${x}`).join('\n')
      : '  - None';
      
    return `[SCENE ${s.scene_number}]\nVISUAL:\n  ${s.visual_description}\n\nDIALOGUE:\n${lines}\n\nAUDIO CUES:\n${cues}\n\n--------------------`;
  }).join('\n\n');
}