// CanvasView.tsx
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import clsx from 'clsx';
import { Play, Radar, Sparkles, Video as VideoIcon, Edit, ChevronRight, Calendar, Clock } from 'lucide-react';
import { useStudio } from '../context/StudioContext';

const BACKEND_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3001';

// Types for canvas data
interface Video {
  id: number;
  runId: string;
  type: string;
  url: string;
  createdAt: number;
}

interface Edit {
  id: string | number;
  runId?: string | number;
  from_runId?: string | number;
  url: string;
  createdAt: number | string;
}

interface CanvasData {
  videos: Video[];
  edits: Edit[];
}

// Mock data for fallback
const MOCK_CANVAS_DATA: CanvasData = {
  videos: [
    { id: 14, runId: "tqlckAnRkr", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781263989258 },
    { id: 13, runId: "ThbexDVcJK", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781263566626 },
    { id: 12, runId: "6L1BCuzKza", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781262587176 },
    { id: 11, runId: "ZrebEiOr8Q", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781262561863 },
    { id: 10, runId: "aTDNOc92DS", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781262384196 },
    { id: 9, runId: "HJ8Ocfb53G", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781255898451 },
    { id: 8, runId: "XEtGDF_2Aw", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781255857545 },
    { id: 7, runId: "jrNgv2NHwU", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781255810877 },
    { id: 6, runId: "-_J_BE20Th", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781255614730 },
    { id: 5, runId: "wbnLhIeqUd", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781255523484 },
    { id: 4, runId: "rt2QZmQ-Aa", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781254771432 },
    { id: 3, runId: "f_Mf7aOlik", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781189781467 },
    { id: 2, runId: "f_Mf7aOlik", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781189681504 },
    { id: 1, runId: "f_Mf7aOlik", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", createdAt: 1781189600698 }
  ],
  edits: [
    { id: 1, from_runId: 7, url: "https://example.com/edit/1", createdAt: "2026-06-29T10:28:43.606Z" },
    { id: 2, from_runId: 12, url: "https://example.com/edit/2", createdAt: "2026-06-29T09:28:43.606Z" },
    { id: 3, from_runId: 4, url: "https://example.com/edit/3", createdAt: "2026-06-29T08:28:43.606Z" }
  ]
};

export function CanvasView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [runId, setRunId] = useState<string | null>(() => sessionStorage.getItem('showrunner_runId'));
  const [assetUrl, setAssetUrl] = useState<string | null>(null);
  const [canvasData, setCanvasData] = useState<CanvasData | null>(null);
  const [selectedPipeline, setSelectedPipeline] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null);

  const { prompt, scenes } = useStudio();
  const sceneCount = scenes?.length ?? 0;
  const promptPreview = prompt?.trim().slice(0, 72);

  // Fetch canvas data
  const fetchCanvasData = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/video-pipeline/canvas`);
      if (!response.ok) throw new Error('Error fetching canvas data');

      const data = await response.json();
      const normalized: CanvasData = {
        videos: Array.isArray(data?.videos) ? data.videos : [],
        edits: Array.isArray(data?.edits) ? data.edits : [],
      };

      setCanvasData(normalized);

      if (normalized.videos.length === 0 && normalized.edits.length === 0) {
        setCanvasData(MOCK_CANVAS_DATA);
      }
    } catch (error) {
      console.error('Error fetching canvas data:', error);
      setCanvasData(MOCK_CANVAS_DATA);
    } finally {
      setLoading(false);
    }
  };

  const getTimestamp = (value: number | string | undefined) => {
    if (value === undefined || value === null || value === '') return 0;
    const num = typeof value === 'number' ? value : Number(new Date(value));
    return Number.isFinite(num) ? num : 0;
  };

  // Handle pipeline selection based on URL ID
  const selectPipelineFromId = (data: CanvasData, idParam: string) => {
    const latestItem = [...data.videos, ...data.edits].sort((a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt))[0];

    if (!idParam) {
      if (latestItem) {
        const isEdit = 'from_runId' in latestItem;
        setSelectedPipeline(latestItem);
        setSelectedVideo(isEdit ? null : (latestItem as Video));
        setAssetUrl(latestItem.url);
        setRunId(String(latestItem.id ?? latestItem.runId ?? ''));
        return latestItem;
      }
      return null;
    }

    const video = data.videos.find((v) => String(v.id) === idParam || String(v.runId) === idParam);
    if (video) {
      setSelectedPipeline(video);
      setSelectedVideo(video);
      setAssetUrl(video.url);
      setRunId(String(video.id));
      return video;
    }

    const edit = data.edits.find((e) => String(e.id) === idParam || String(e.runId) === idParam || String(e.from_runId) === idParam);
    if (edit) {
      setSelectedPipeline(edit);
      setSelectedVideo(null);
      setAssetUrl(edit.url);
      setRunId(String(edit.id ?? edit.runId ?? ''));
      return edit;
    }

    console.warn(`No pipeline found for ID: ${idParam}, using latest item`);
    if (latestItem) {
      const isEdit = 'from_runId' in latestItem;
      setSelectedPipeline(latestItem);
      setSelectedVideo(isEdit ? null : (latestItem as Video));
      setAssetUrl(latestItem.url);
      setRunId(String(latestItem.id ?? latestItem.runId ?? ''));
      navigate('/canvas', { replace: true });
      return latestItem;
    }

    return null;
  };

  // Load data on mount
  useEffect(() => {
    fetchCanvasData();
  }, []);

  // Handle selection when data and ID change
  useEffect(() => {
    if (!canvasData) return;
    selectPipelineFromId(canvasData, id || '');
  }, [canvasData, id]);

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

  // Format date
  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit'
    });
  };

  // Render pipeline selection buttons
  const renderPipelineSelector = () => {
    if (!canvasData) return null;

    const getLatestVideo = () => {
      return canvasData.videos.reduce((latest, current) => 
        current.createdAt > latest.createdAt ? current : latest
      );
    };

    const latestVideo = getLatestVideo();

    return (
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-text-primary">
          <span>Pipeline:</span>
        </div>
        
        {/* Video pipelines - show all, but limit display to 5 with scroll */}
        {canvasData.videos.slice(0, 5).map((video) => (
          <button
            key={video.id}
            onClick={() => {
              setSelectedPipeline(video);
              setSelectedVideo(video);
              setAssetUrl(video.url);
              navigate(`/canvas/${video.id}`);
            }}
            className={clsx(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all',
              selectedPipeline?.id === video.id
                ? 'bg-neon-blue/20 text-neon-blue ring-1 ring-neon-blue/40'
                : 'bg-white/5 text-text-secondary ring-1 ring-white/10 hover:bg-white/10'
            )}
          >
            <VideoIcon className="h-3.5 w-3.5" />
            <span>#{video.id}</span>
            {video.id === latestVideo?.id && (
              <span className="ml-1 rounded bg-neon-green/20 px-1.5 py-0.5 text-[9px] font-semibold text-neon-green">
                LATEST
              </span>
            )}
          </button>
        ))}

        {/* Edit pipelines */}
        {canvasData.edits.map((edit) => (
          <button
            key={edit.id}
            onClick={() => {
              setSelectedPipeline(edit);
              setSelectedVideo(null);
              setAssetUrl(edit.url);
              navigate(`/canvas/${edit.id}`);
            }}
            className={clsx(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all',
              selectedPipeline?.id === edit.id
                ? 'bg-neon-purple/20 text-neon-purple ring-1 ring-neon-purple/40'
                : 'bg-white/5 text-text-secondary ring-1 ring-white/10 hover:bg-white/10'
            )}
          >
            <Edit className="h-3.5 w-3.5" />
            <span>Edit #{edit.id}</span>
          </button>
        ))}

        {/* Clear selection / Go to default */}
        <button
          onClick={() => {
            setSelectedPipeline(null);
            setSelectedVideo(null);
            setAssetUrl(null);
            navigate('/canvas');
          }}
          className="rounded-full px-3 py-1.5 text-xs text-text-muted ring-1 ring-white/10 hover:bg-white/5"
        >
          Clear
        </button>
      </div>
    );
  };

  // Render video grid
  const renderVideoGrid = () => {
    if (!canvasData || canvasData.videos.length === 0) {
      return (
        <div className="flex h-64 flex-col items-center justify-center rounded-2xl bg-white/4 ring-1 ring-white/10">
          <VideoIcon className="h-12 w-12 text-text-muted/50" />
          <p className="mt-3 text-text-muted">No videos available</p>
        </div>
      );
    }

    // Get up to 10 videos, sorted by createdAt (newest first)
    const sortedVideos = [...canvasData.videos]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 10);

    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {sortedVideos.map((video) => {
          const isSelected = selectedVideo?.id === video.id;
          const isLatest = video.id === sortedVideos[0]?.id;

          return (
            <div
              key={video.id}
              onClick={() => {
                setSelectedVideo(video);
                setSelectedPipeline(video);
                setAssetUrl(video.url);
                navigate(`/canvas/${video.id}`);
              }}
              className={clsx(
                'group relative cursor-pointer overflow-hidden rounded-2xl bg-white/5 ring-1 transition-all hover:scale-[1.02]',
                isSelected 
                  ? 'ring-2 ring-neon-blue shadow-glowBlue' 
                  : 'ring-white/10 hover:ring-white/30'
              )}
            >
              {/* Video thumbnail placeholder */}
              <div className="relative aspect-video bg-gradient-to-br from-neon-blue/20 to-neon-purple/20">
                {video.url.includes('.m3u8') ? (
                  <div className="flex h-full items-center justify-center">
                    <div className="rounded-full bg-white/10 p-4">
                      <Play className="h-8 w-8 text-white/60" />
                    </div>
                  </div>
                ) : (
                  <video
                    src={video.url}
                    className="h-full w-full object-cover"
                    muted
                    preload="metadata"
                  />
                )}
                
                {/* Badges */}
                <div className="absolute left-2 top-2 flex gap-1.5">
                  {isLatest && (
                    <span className="rounded bg-neon-green/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                      LATEST
                    </span>
                  )}
                  {video.url.includes('.m3u8') && (
                    <span className="rounded bg-neon-blue/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                      HLS
                    </span>
                  )}
                </div>

                {/* Duration/play indicator */}
                <div className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-[10px] text-white backdrop-blur-sm">
                  ▶
                </div>
              </div>

              {/* Video info */}
              <div className="p-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-text-primary">
                      Video #{video.id}
                    </h4>
                    <p className="mt-0.5 text-xs text-text-muted">
                      Run: {video.runId.slice(0, 8)}...
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-3 text-xs text-text-secondary">
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    <span>{formatDate(video.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{formatTime(video.createdAt)}</span>
                  </div>
                </div>

                {isSelected && (
                  <div className="mt-2 flex items-center gap-1 text-xs text-neon-blue">
                    <div className="h-1.5 w-1.5 rounded-full bg-neon-blue animate-pulse" />
                    <span>Selected</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-neon-blue mx-auto"></div>
          <p className="mt-4 text-text-secondary">Loading canvas data...</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-6 pb-28 pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
            <Radar className="h-4 w-4 text-neon-blue" />
            Showrunner Canvas
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-text-primary">Pipeline Orchestration</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
            Nodes animate into place, connectors pulse like glowing data streams, and stage progress streams live from the agent backend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/5 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10">
            <span className="font-semibold text-text-primary">{sceneCount} scene{sceneCount === 1 ? '' : 's'}</span>
            {promptPreview ? <span className="hidden sm:inline">• "{promptPreview}{promptPreview.length === 72 ? '…' : ''}"</span> : <span className="text-text-muted">No prompt yet</span>}
          </div>
          {runId && (
            <div className="rounded-xl bg-white/5 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10">
              <span className="text-text-muted">runId</span> <span className="font-mono text-text-primary">{runId}</span>
            </div>
          )}
        </div>
      </div>

      {/* Pipeline Selector */}
      {renderPipelineSelector()}

      {/* Selected pipeline info */}
      {selectedPipeline && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white/4 px-4 py-2.5 ring-1 ring-white/10">
          <ChevronRight className="h-4 w-4 text-neon-blue" />
          <span className="text-sm text-text-primary truncate max-w-md">
            {selectedPipeline.url}
          </span>
          <span className="text-xs text-text-muted">
            ID: {selectedPipeline.id}
          </span>
          {selectedPipeline.url.includes('.m3u8') && (
            <span className="rounded bg-neon-blue/20 px-2 py-0.5 text-xs text-neon-blue">
              HLS Stream
            </span>
          )}
        </div>
      )}

      {/* Main content */}
      <div className="mt-8">
        {/* Video Grid */}
        <div className="rounded-[28px] bg-white/4 p-6 ring-1 ring-white/10 shadow-glass backdrop-blur-xl">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-semibold text-text-primary">Videos</h3>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-text-secondary">
                {canvasData?.videos.length || 0} total
              </span>
            </div>
            <div className="text-xs text-text-muted">
              Showing up to 10 latest
            </div>
          </div>
          
          <div className="relative min-h-[400px]">
            {renderVideoGrid()}
          </div>

          {assetUrl && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <div className="flex items-center gap-2 text-sm text-text-primary">
                <Sparkles className="h-4 w-4 text-neon-green" />
                {selectedVideo ? 'Video selected' : 'Asset ready'}
              </div>
              <div className="flex gap-2">
                <a
                  className="rounded-xl bg-white/6 px-3 py-2 text-xs text-text-secondary ring-1 ring-white/10 hover:bg-white/8 transition-colors"
                  href={assetUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open output
                </a>
                {assetUrl.includes('.m3u8') && (
                  <span className="rounded-xl bg-neon-blue/10 px-3 py-2 text-xs text-neon-blue ring-1 ring-neon-blue/20">
                    HLS Stream
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}