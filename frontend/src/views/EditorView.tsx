import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import gsap from 'gsap';
import clsx from 'clsx';
import { Captions, Film, Scissors, Play, Pause, SkipForward, SkipBack } from 'lucide-react';
import { getModels, generateModelJob, VideoModel } from '../lib/api';
import { MagneticButton } from '../components/ui/MagneticButton';
import Hls from 'hls.js';
import { useNavigate } from 'react-router-dom';

interface editBody {
  prompt: string,
  ref_images_url: string[] | undefined,
}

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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [t, setT] = useState(0);
  const [duration, setDuration] = useState(28);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoData, setVideoData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [models, setModels] = useState<VideoModel[] | null>(null);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [imageReference, setImageReference] = useState<string | null>(null);

  const navigate = useNavigate();

  // Fetch video data
  useEffect(() => {
    (async () => {
      try {
        const runId = location.pathname.split('/editor/')[1];
        if (!runId) {
          setError('No video ID provided');
          setLoading(false);
          return;
        }

        const response = await fetch(`${base_url}/api/video-jobs/${encodeURIComponent(runId)}`);

        if (!response.ok) {
          throw new Error('Failed to fetch video');
        }

        const data = await response.json();
        setVideoData(data);
        
        if (data.duration) {
          setDuration(data.duration);
        }
      } catch (err) {
        console.error('Error occurred while loading EditorView:', err);
        setError(err instanceof Error ? err.message : 'Failed to load video');
      } finally {
        setLoading(false);
      }
    })();

    // fetch available models for generation
    (async () => {
      try {
        const res = await getModels();
        setModels(res.data);
        if (res.data?.length) setSelectedModel(res.data[0].id);
      } catch (err) {
        console.warn('Failed to load models', err);
      }
    })();
  }, []);

  // Initialize HLS player
  useEffect(() => {
    if (!videoData?.url || !videoRef.current) return;

    const video = videoRef.current;
    let hls: Hls | null = null;

    // Check if the URL is an HLS stream
    if (videoData.url.includes('.m3u8') || videoData.url.includes('m3u8')) {
      if (Hls.isSupported()) {
        hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
        });
        hls.loadSource(videoData.url);
        hls.attachMedia(video);
        
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setDuration(video.duration || 28);
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // For Safari
        video.src = videoData.url;
      }
    } else {
      // Regular video URL
      video.src = videoData.url;
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
    };
  }, [videoData]);

  // Video event listeners
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      setT(video.currentTime);
    };

    const handlePlay = () => {
      setIsPlaying(true);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setT(0);
      video.currentTime = 0;
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
    };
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

  async function editVideo() {
    try {
      const runId = location.pathname.split('/editor/')[1];
        if (!runId) {
          setError('No video ID provided');
          setLoading(false);
          return;
        }

        let referenceImageUrl = imageReference?.split(" ");
        let editDetails: any;

        editDetails.ref_images_url = referenceImageUrl;
        editDetails.prompt = prompt

      const response = await fetch(`${base_url}/video-jobs/edit/${encodeURIComponent(runId)}`, {
        method: "POST",
        headers: {
          "Content-type": "application/json"
        },
        body: JSON.stringify(editDetails)
      });

      if(!response.ok) {
        throw new Error("Error editing video");
      }

      const data = await response.json();

      navigate(`editor/${data.output.task_id}`);
    } catch (error) {
      console.error("Error editing video: ", error);
    }
  }

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const newTime = x * duration;
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
      setT(newTime);
    }
  };

  const skipForward = () => {
    if (videoRef.current) {
      const newTime = Math.min(videoRef.current.currentTime + 5, duration);
      videoRef.current.currentTime = newTime;
      setT(newTime);
    }
  };

  const skipBackward = () => {
    if (videoRef.current) {
      const newTime = Math.max(videoRef.current.currentTime - 5, 0);
      videoRef.current.currentTime = newTime;
      setT(newTime);
    }
  };

  const pct = Math.max(0, Math.min(1, t / duration));

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-neon-purple/20 border-t-neon-purple" />
          <p className="text-sm text-text-secondary">Loading video...</p>
        </div>
      </div>
    );
  }

  if (error || !videoData) {
    return (
      <div className="mx-auto max-w-7xl px-6 pb-28 pt-10">
        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center backdrop-blur-sm">
          <p className="text-red-200">{error || 'Video not found'}</p>
          <button
            onClick={() => window.history.back()}
            className="mt-4 rounded-lg bg-red-500/20 px-4 py-2 text-sm text-red-200 hover:bg-red-500/30"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-6 pb-28 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
            <Scissors className="h-4 w-4 text-neon-green" />
            Stage 3 • Video Editor & Player
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-text-primary">
            {videoData.description || 'Vertical Cut (9:16)'}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
            {videoData.runId && `Run ID: ${videoData.runId}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <MagneticButton glow="purple" onClick={() => window.history.back()}>
            <Film className="h-4 w-4 text-neon-purple" />
            Back to Library
          </MagneticButton>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        {/* Player */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 p-4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="relative mx-auto w-[min(360px,100%)]">
            <div className="relative aspect-[9/16] overflow-hidden rounded-[28px] bg-black/30 ring-1 ring-white/12">
              <video
                ref={videoRef}
                className="h-full w-full object-contain"
                playsInline
                poster={videoData.poster || videoData.thumbnail}
              />
              
              {/* Gradient overlays */}
              <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_20%_20%,rgba(157,78,221,0.22),transparent_55%),radial-gradient(circle_at_80%_20%,rgba(0,180,216,0.18),transparent_60%),radial-gradient(circle_at_60%_80%,rgba(255,46,166,0.16),transparent_55%)]" />
              <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(180deg,rgba(0,0,0,0.05),rgba(0,0,0,0.35))]" />

              {/* Playback controls overlay */}
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                <div className="flex items-center justify-center gap-4">
                  <button
                    onClick={skipBackward}
                    className="rounded-full bg-white/10 p-2 backdrop-blur-md transition hover:bg-white/20"
                  >
                    <SkipBack className="h-5 w-5 text-white" />
                  </button>
                  <button
                    onClick={togglePlay}
                    className="rounded-full bg-white/20 p-3 backdrop-blur-md transition hover:scale-110 hover:bg-white/30"
                  >
                    {isPlaying ? (
                      <Pause className="h-6 w-6 text-white" />
                    ) : (
                      <Play className="h-6 w-6 text-white" />
                    )}
                  </button>
                  <button
                    onClick={skipForward}
                    className="rounded-full bg-white/10 p-2 backdrop-blur-md transition hover:bg-white/20"
                  >
                    <SkipForward className="h-5 w-5 text-white" />
                  </button>
                </div>
              </div>

              {/* HUD */}
              <div className="absolute left-4 top-4 rounded-2xl bg-black/35 px-3 py-2 text-[11px] text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <Captions className="h-3.5 w-3.5 text-neon-blue" />
                  Burned-in subs • 9:16
                </div>
              </div>

              {/* Duration HUD */}
              <div className="absolute right-4 top-4 rounded-2xl bg-black/35 px-3 py-2 text-[11px] font-mono text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
                {formatTime(t)} / {formatTime(duration)}
              </div>
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div className="overflow-hidden rounded-[28px] bg-white/4 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="border-b border-white/10 p-4">
            <div className="text-sm font-semibold text-text-primary">Timeline Editor</div>
            <div className="mt-1 text-xs text-text-secondary">
              {videoData.description || 'Video timeline with scene markers'}
            </div>
          </div>
          <div className="p-4">
            <div className="rounded-2xl bg-black/25 p-4 ring-1 ring-white/10">
              <div className="mb-3 flex items-center justify-between text-xs text-text-secondary">
                <span className="font-mono">00:00</span>
                <span className="font-mono">{formatTime(duration)}</span>
              </div>
              <div 
                className="relative h-16 overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10 cursor-pointer"
                onClick={handleSeek}
              >
                {/* Playhead */}
                <div className="absolute inset-y-0 w-[2px] bg-neon-blue/90 shadow-glowBlue" style={{ left: `${pct * 100}%` }} />
                
                {/* Progress bar background */}
                <div 
                  className="absolute inset-y-0 left-0 bg-neon-purple/20" 
                  style={{ width: `${pct * 100}%` }} 
                />
                
                {/* Clips */}
                {clips.map((c) => {
                  const left = (c.start / duration) * 100;
                  const width = ((c.end - c.start) / duration) * 100;
                  return (
                    <div
                      key={c.id}
                      className={clsx('absolute top-2 h-12 rounded-lg ring-1 ring-white/12', c.color)}
                      style={{ left: `${left}%`, width: `${Math.max(width, 0.5)}%` }}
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
                <TimelineStat label="Status" value={videoData.status || 'Ready'} />
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <div className="text-sm font-medium text-text-primary">Video Details</div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-text-secondary">
                <div>
                  <span className="text-text-muted">Run ID:</span>
                  <span className="ml-2 font-mono text-neon-blue">{videoData.runId}</span>
                </div>
                <div>
                  <span className="text-text-muted">Type:</span>
                  <span className="ml-2">{videoData.type || 'video'}</span>
                </div>
                {videoData.createdAt && (
                  <div className="col-span-2">
                    <span className="text-text-muted">Created:</span>
                    <span className="ml-2">{new Date(videoData.createdAt).toLocaleString()}</span>
                  </div>
                )}
              </div>

              {/* Models UI */}
              <div className="mt-4">
                <div className="text-sm font-medium text-text-primary">Generate With Model</div>
                <div className="mt-2 flex items-center gap-2">
                  <select
                    value={selectedModel ?? ''}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="rounded-md bg-black/10 px-3 py-2 text-sm"
                  >
                    {models?.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} — {m.use}</option>
                    ))}
                  </select>

                  <input onChange={(e) => setPrompt(e.target.value)} placeholder='Prompt'>
                  <input onChange={(e) => setImageReference(e.target.value)} placeholder='Reference image (url) and space separated'></input>
                  </input>
                  <button
                    onClick={async () => {
                      if (!selectedModel) return;
                      try {
                        const model = models?.find((m) => m.id === selectedModel);

                        // Build media payload: include the current video's URL and a reference image if available
                        const media: Array<{ type: string; url: string }> = [];
                        if (videoData?.url) {
                          media.push({ type: 'video', url: videoData.url });
                        }
                        const refImage = videoData?.referenceImage || videoData?.poster || videoData?.thumbnail;
                        if (refImage) {
                          media.push({ type: 'reference_image', url: refImage });
                        }

                        if (media.length === 0) {
                          alert('No media URL available for this video');
                          return;
                        }

                        if (!prompt) {
                          alert("Prompt should not be null!");
                          return;
                        }

                        const parameters = { resolution: model?.maxResolution?.[0] ?? '720P' };
                        const payload = {
                          prompt: prompt || videoData.description || videoData.prompt || 'Edit the video as requested',
                          media,
                          parameters,
                        };

                        //const res = await generateModelJob({ modelId: selectedModel, payload });
                        //setJobId(res.data.jobId);

                        editVideo();
                      } catch (err) {
                        console.error('Generate model job failed', err);
                        alert('Failed to start job');
                      }
                    }}
                    className="rounded-lg bg-neon-purple px-3 py-2 text-sm text-white"
                  >
                    Generate
                  </button>
                </div>
                {jobId && (
                  <div className="mt-2 text-xs text-text-secondary">Job started: <span className="font-mono text-neon-blue">{jobId}</span></div>
                )}
              </div>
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

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}