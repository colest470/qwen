import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import gsap from 'gsap';
import clsx from 'clsx';
import { 
  Captions, Film, Scissors, Play, Pause, SkipForward, SkipBack, 
  Plus, X, Image, Video, Music, Wand2, ArrowRight 
} from 'lucide-react';
import { getModels, VideoModel } from '../lib/api';
import { MagneticButton } from '../components/ui/MagneticButton';
import Hls from 'hls.js';
import { useNavigate } from 'react-router-dom';

const base_url = import.meta.env.VITE_API_URL;

type Clip = { id: string; label: string; start: number; end: number; color: string };

const clips: Clip[] = [
  { id: 'c1', label: 'SCN 01', start: 0, end: 6, color: 'bg-neon-purple/35' },
  { id: 'c2', label: 'SCN 02', start: 6, end: 13, color: 'bg-neon-blue/35' },
  { id: 'c3', label: 'SCN 03', start: 13, end: 21, color: 'bg-neon-pink/30' },
  { id: 'c4', label: 'SCN 04', start: 21, end: 28, color: 'bg-neon-green/25' },
];

interface ReferenceLink {
  id: string;
  url: string;
  type: 'image' | 'video' | 'audio';
  label?: string;
  role?: 'first_frame' | 'last_frame' | 'reference_video' | 'reference_image' | 'video';
}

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
  const [prompt, setPrompt] = useState<string | null>(null);
  const [manualModelSelection, setManualModelSelection] = useState(false);
  
  // Model-specific parameters
  const [resolution, setResolution] = useState<string>('720P');
  const [ratio, setRatio] = useState<string>('16:9');
  const [videoDuration, setVideoDuration] = useState<number>(5);
  const [mode, setMode] = useState<string>('wan-std');
  const [watermark, setWatermark] = useState<boolean>(true);
  const [promptExtend, setPromptExtend] = useState<boolean>(true);
  
  // Reference links state
  const [referenceLinks, setReferenceLinks] = useState<ReferenceLink[]>([]);
  const [linkInput, setLinkInput] = useState<string>('');
  const [linkType, setLinkType] = useState<'image' | 'video' | 'audio'>('image');
  const [linkLabel, setLinkLabel] = useState<string>('');
  const [linkRole, setLinkRole] = useState<string>('reference_image');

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

        if (data.referenceLinks) {
          setReferenceLinks(data.referenceLinks);
        }
      } catch (err) {
        console.error('Error occurred while loading EditorView:', err);
        setError(err instanceof Error ? err.message : 'Failed to load video');
      } finally {
        setLoading(false);
      }
    })();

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

  useEffect(() => {
    if (!models?.length) return;

    const description = (prompt || videoData?.description || '').trim();
    const candidate = guessModelForDescription(description);
    if (candidate && !manualModelSelection && candidate !== selectedModel) {
      setSelectedModel(candidate);
    } else if (!selectedModel && models.length > 0) {
      setSelectedModel(models[0].id);
    }
  }, [prompt, videoData?.description, models, manualModelSelection]);

  function guessModelForDescription(description: string) {
    const text = description.toLowerCase();
    if (!text) return undefined;

    if (/(animate.*move|animate-move)/.test(text)) {
      return models?.find((m) => m.id.includes('animate-move'))?.id;
    }
    if (/(animate.*mix|animate-mix)/.test(text)) {
      return models?.find((m) => m.id.includes('animate-mix'))?.id;
    }
    if (/(video edit|edit video|videoedit)/.test(text)) {
      return models?.find((m) => m.id.includes('videoedit') || m.use.toLowerCase().includes('edit'))?.id;
    }
    if (/(reference video|r2v)/.test(text)) {
      return models?.find((m) => m.id.includes('r2v'))?.id;
    }
    if (/(image.*video|video.*image|image to video|i2v)/.test(text)) {
      return models?.find((m) => m.id.includes('-i2v') || m.use.toLowerCase().includes('image-to-video'))?.id;
    }
    if (/(text.*video|t2v)/.test(text)) {
      return models?.find((m) => m.id.includes('-t2v') || m.use.toLowerCase().includes('text-to-video'))?.id;
    }
    return undefined;
  }

  // Initialize HLS player
  useEffect(() => {
    if (!videoData?.url || !videoRef.current) return;

    const video = videoRef.current;
    let hls: Hls | null = null;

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
        video.src = videoData.url;
      }
    } else {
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

  // Add reference link
  const addReferenceLink = () => {
    if (!linkInput.trim()) {
      alert('Please enter a valid URL');
      return;
    }

    try {
      new URL(linkInput);
    } catch {
      alert('Please enter a valid URL (include http:// or https://)');
      return;
    }

    const newLink: ReferenceLink = {
      id: `ref-${Date.now()}`,
      url: linkInput.trim(),
      type: linkType,
      label: linkLabel.trim() || undefined,
      role: linkRole,
    };

    setReferenceLinks([...referenceLinks, newLink]);
    setLinkInput('');
    setLinkLabel('');
  };

  // Remove reference link
  const removeReferenceLink = (id: string) => {
    setReferenceLinks(referenceLinks.filter(link => link.id !== id));
  };

  // Build request body based on model type
  const buildRequestBody = () => {
    if (!selectedModel) return null;

    const baseBody: any = {
      model: selectedModel,
      prompt: prompt?.trim() || videoData?.description || videoData?.prompt || '',
    };

    // Helper to get links by type
    const getLinksByType = (type: string) => 
      referenceLinks.filter(link => link.type === type);

    const imageLinks = getLinksByType('image');
    const videoLinks = getLinksByType('video');
    const audioLinks = getLinksByType('audio');

    // Model-specific request building
    if (selectedModel.includes('t2v')) {
      // Text to Video
      baseBody.parameters = {
        resolution: resolution,
        ratio: ratio,
        duration: videoDuration,
        prompt_extend: promptExtend,
      };
    } 
    else if (selectedModel.includes('i2v')) {
      // Image to Video
      const firstFrame = imageLinks.find(l => l.role === 'first_frame') || imageLinks[0];
      const lastFrame = imageLinks.find(l => l.role === 'last_frame');
      
      const media: any[] = [];
      
      if (firstFrame) {
        const mediaItem: any = {
          type: 'first_frame',
          url: firstFrame.url,
        };
        if (audioLinks.length > 0) {
          mediaItem.audio_url = audioLinks[0].url;
        }
        media.push(mediaItem);
      }
      
      if (lastFrame) {
        media.push({
          type: 'last_frame',
          url: lastFrame.url,
        });
      }
      
      if (media.length > 0) {
        baseBody.input = { media };
      } else if (videoData?.url) {
        // Use current video as first frame if no image links
        baseBody.input = {
          media: [{
            type: 'first_frame',
            url: videoData.url,
          }],
        };
      }
      
      baseBody.parameters = {
        resolution: resolution,
        duration: videoDuration,
        prompt_extend: promptExtend,
        watermark: watermark,
      };
    }
    else if (selectedModel.includes('r2v')) {
      // Reference Video to Video
      const media: any[] = [];
      
      // Add reference images
      imageLinks.forEach(link => {
        media.push({
          type: 'reference_image',
          url: link.url,
        });
      });
      
      // Add reference videos
      videoLinks.forEach(link => {
        media.push({
          type: 'reference_video',
          url: link.url,
        });
      });
      
      // If no links, use current video as reference
      if (media.length === 0 && videoData?.url) {
        media.push({
          type: 'reference_video',
          url: videoData.url,
        });
      }
      
      baseBody.input = { media };
      baseBody.parameters = {
        resolution: resolution,
        ratio: ratio,
        duration: videoDuration,
        prompt_extend: promptExtend,
        watermark: watermark,
      };
    }
    else if (selectedModel.includes('videoedit')) {
      // Video Editing
      const media: any[] = [];
      
      // Add current video
      if (videoData?.url) {
        media.push({
          type: 'video',
          url: videoData.url,
        });
      }
      
      // Add reference images
      imageLinks.forEach(link => {
        media.push({
          type: 'reference_image',
          url: link.url,
        });
      });
      
      // Add reference videos
      videoLinks.forEach(link => {
        media.push({
          type: 'video',
          url: link.url,
        });
      });
      
      baseBody.input = { media };
      baseBody.parameters = {
        resolution: resolution,
        prompt_extend: promptExtend,
        watermark: watermark,
      };
    }
    else if (selectedModel.includes('animate-move') || selectedModel.includes('animate-mix')) {
      // Image to Animation (Animate Move/Mix)
      const imageLink = imageLinks.find(l => l.role === 'first_frame') || imageLinks[0];
      const videoLink = videoLinks.find(l => l.role === 'reference_video') || videoLinks[0];
      
      if (imageLink) {
        baseBody.input = {
          image_url: imageLink.url,
        };
      } else if (videoData?.url) {
        baseBody.input = {
          image_url: videoData.url,
        };
      }
      
      if (videoLink) {
        baseBody.input.video_url = videoLink.url;
      }
      
      baseBody.input.watermark = watermark;
      baseBody.parameters = {
        mode: mode,
      };
    }

    return baseBody;
  };

  async function editVideo() {
    try {
      const runId = location.pathname.split('/editor/')[1];
      if (!runId) {
        setError('No video ID provided');
        return;
      }

      const requestBody = buildRequestBody();
      if (!requestBody) {
        setError('Failed to build request');
        return;
      }

      // Add reference links for context
      requestBody.referenceLinks = referenceLinks;

      const response = await fetch(`${base_url}/api/video-jobs/edit/${encodeURIComponent(runId)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorJson = await response.json().catch(() => null);
        throw new Error(errorJson?.error || 'Error editing video');
      }

      const data = await response.json();
      navigate(`/editor/${data.output?.task_id || data.output?.request_id || runId}`);
    } catch (error) {
      console.error('Error editing video: ', error);
      setError(error instanceof Error ? error.message : 'Failed to edit video');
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

  // Get model-specific UI hints
  const getModelHints = () => {
    if (!selectedModel) return null;
    
    if (selectedModel.includes('t2v')) {
      return {
        title: 'Text to Video',
        description: 'Generate video from text prompt',
        required: ['Prompt'],
        optional: ['Resolution', 'Ratio', 'Duration'],
      };
    }
    if (selectedModel.includes('i2v')) {
      return {
        title: 'Image to Video',
        description: 'Generate video from image(s)',
        required: ['Prompt', 'Image (first frame)'],
        optional: ['Last frame image', 'Audio', 'Resolution', 'Duration'],
      };
    }
    if (selectedModel.includes('r2v')) {
      return {
        title: 'Reference Video to Video',
        description: 'Generate video using reference images/videos',
        required: ['Prompt', 'Reference images or videos'],
        optional: ['Resolution', 'Ratio', 'Duration'],
      };
    }
    if (selectedModel.includes('videoedit')) {
      return {
        title: 'Video Editing',
        description: 'Edit existing video with reference images',
        required: ['Prompt', 'Video file', 'Reference image'],
        optional: ['Resolution'],
      };
    }
    if (selectedModel.includes('animate-move')) {
      return {
        title: 'Animate Move',
        description: 'Animate image with motion from video',
        required: ['Image', 'Video (for motion)'],
        optional: ['Mode'],
      };
    }
    if (selectedModel.includes('animate-mix')) {
      return {
        title: 'Animate Mix',
        description: 'Mix animation between image and video',
        required: ['Image', 'Video (for mixing)'],
        optional: ['Mode'],
      };
    }
    return null;
  };

  const modelHints = getModelHints();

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

        {/* Timeline and Controls */}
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
                <div className="absolute inset-y-0 w-[2px] bg-neon-blue/90 shadow-glowBlue" style={{ left: `${pct * 100}%` }} />
                <div className="absolute inset-y-0 left-0 bg-neon-purple/20" style={{ width: `${pct * 100}%` }} />
                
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

            {/* Model Info */}
            {modelHints && (
              <div className="mt-4 rounded-2xl bg-neon-purple/10 p-4 ring-1 ring-neon-purple/20">
                <div className="flex items-center gap-2">
                  <Wand2 className="h-4 w-4 text-neon-purple" />
                  <span className="text-sm font-medium text-text-primary">{modelHints.title}</span>
                </div>
                <p className="mt-1 text-xs text-text-secondary">{modelHints.description}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className="text-text-muted">Required:</span>
                  {modelHints.required.map((req, i) => (
                    <span key={i} className="rounded bg-red-500/20 px-2 py-0.5 text-red-300">{req}</span>
                  ))}
                  {modelHints.optional.length > 0 && (
                    <>
                      <span className="text-text-muted ml-2">Optional:</span>
                      {modelHints.optional.map((opt, i) => (
                        <span key={i} className="rounded bg-blue-500/20 px-2 py-0.5 text-blue-300">{opt}</span>
                      ))}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Reference Links Section */}
            <div className="mt-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium text-text-primary">Reference Links</div>
                <div className="text-xs text-text-secondary">
                  {referenceLinks.length} link{referenceLinks.length !== 1 ? 's' : ''}
                </div>
              </div>

              {/* Add Reference Link Form */}
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder="Enter URL (http:// or https://)"
                    className="flex-1 min-w-[200px] rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        addReferenceLink();
                      }
                    }}
                  />
                  <select
                    value={linkType}
                    onChange={(e) => setLinkType(e.target.value as 'image' | 'video' | 'audio')}
                    className="rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                  >
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                    <option value="audio">Audio</option>
                  </select>
                  <select
                    value={linkRole}
                    onChange={(e) => setLinkRole(e.target.value)}
                    className="rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                  >
                    <option value="reference_image">Reference Image</option>
                    <option value="first_frame">First Frame</option>
                    <option value="last_frame">Last Frame</option>
                    <option value="reference_video">Reference Video</option>
                    <option value="video">Video</option>
                  </select>
                  <input
                    type="text"
                    value={linkLabel}
                    onChange={(e) => setLinkLabel(e.target.value)}
                    placeholder="Label (optional)"
                    className="flex-1 min-w-[120px] rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        addReferenceLink();
                      }
                    }}
                  />
                  <button
                    onClick={addReferenceLink}
                    className="rounded-md bg-neon-purple/20 px-3 py-2 text-sm text-neon-purple hover:bg-neon-purple/30 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Reference Links List */}
              {referenceLinks.length > 0 && (
                <div className="mt-3 space-y-2 max-h-48 overflow-y-auto">
                  {referenceLinks.map((link) => (
                    <div
                      key={link.id}
                      className="flex items-center justify-between gap-2 rounded-md bg-black/20 p-2 text-xs"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className={clsx(
                          'flex-shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium',
                          link.type === 'image' && 'bg-neon-purple/20 text-neon-purple',
                          link.type === 'video' && 'bg-neon-blue/20 text-neon-blue',
                          link.type === 'audio' && 'bg-neon-green/20 text-neon-green',
                        )}>
                          {link.type}
                        </div>
                        <span className="text-text-secondary font-medium whitespace-nowrap">
                          {link.role}:
                        </span>
                        {link.label && (
                          <span className="text-text-secondary font-medium whitespace-nowrap">
                            {link.label}
                          </span>
                        )}
                        <span className="truncate text-text-primary">{link.url}</span>
                      </div>
                      <button
                        onClick={() => removeReferenceLink(link.id)}
                        className="flex-shrink-0 rounded p-1 hover:bg-red-500/20 text-text-secondary hover:text-red-400 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Generate Section */}
            <div className="mt-4 rounded-2xl p-4 ring-1 ring-white/10">
              <div className="text-sm font-medium text-text-primary">Generate With Model</div>
              
              {/* Model Parameters */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <select
                  value={selectedModel ?? ''}
                  onChange={(e) => {
                    setSelectedModel(e.target.value);
                    setManualModelSelection(true);
                  }}
                  className="col-span-2 rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                >
                  {models?.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} — {m.use}</option>
                  ))}
                </select>

                <input
                  value={prompt ?? ''}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Prompt"
                  className="col-span-2 rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                />

                {selectedModel?.includes('t2v') || selectedModel?.includes('i2v') || selectedModel?.includes('r2v') ? (
                  <>
                    <select
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value)}
                      className="rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                    >
                      <option value="480P">480P</option>
                      <option value="720P">720P</option>
                      <option value="1080P">1080P</option>
                    </select>
                    <input
                      type="number"
                      value={videoDuration}
                      onChange={(e) => setVideoDuration(Number(e.target.value))}
                      min={1}
                      max={10}
                      className="rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                      placeholder="Duration (sec)"
                    />
                    {(selectedModel?.includes('t2v') || selectedModel?.includes('r2v')) && (
                      <select
                        value={ratio}
                        onChange={(e) => setRatio(e.target.value)}
                        className="col-span-2 rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                      >
                        <option value="16:9">16:9</option>
                        <option value="9:16">9:16</option>
                        <option value="1:1">1:1</option>
                      </select>
                    )}
                  </>
                ) : selectedModel?.includes('animate-move') || selectedModel?.includes('animate-mix') ? (
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    className="col-span-2 rounded-md bg-black/10 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neon-purple"
                  >
                    <option value="wan-std">Standard</option>
                    <option value="wan-pro">Pro</option>
                  </select>
                ) : null}

                <div className="col-span-2 flex items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-text-secondary">
                    <input
                      type="checkbox"
                      checked={watermark}
                      onChange={(e) => setWatermark(e.target.checked)}
                      className="rounded border-white/20 bg-black/10"
                    />
                    Watermark
                  </label>
                  <label className="flex items-center gap-2 text-sm text-text-secondary">
                    <input
                      type="checkbox"
                      checked={promptExtend}
                      onChange={(e) => setPromptExtend(e.target.checked)}
                      className="rounded border-white/20 bg-black/10"
                    />
                    Prompt Extend
                  </label>
                </div>
              </div>

              <button
                onClick={editVideo}
                disabled={!selectedModel}
                className={clsx(
                  'mt-3 w-full rounded-lg px-4 py-2.5 text-sm text-white transition-colors flex items-center justify-center gap-2',
                  selectedModel 
                    ? 'bg-neon-purple hover:bg-neon-purple/80' 
                    : 'bg-gray-500/50 cursor-not-allowed'
                )}
              >
                <Wand2 className="h-4 w-4" />
                Generate Video
                <ArrowRight className="h-4 w-4" />
              </button>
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