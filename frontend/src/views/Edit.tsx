import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Play, Pause, Edit3, Film, Calendar, AlertCircle } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MagneticButton } from "../components/ui/MagneticButton";

gsap.registerPlugin(ScrollTrigger);

const apiBase = import.meta.env.VITE_API_URL || '';

interface VideoJob {
  id: number;
  runId: string;
  url: string;
  createdAt?: string;
  status?: string;
  prompt?: string;
  duration?: number;
}

export function Editor() {
  const navigate = useNavigate();
  const [videos, setVideos] = useState<VideoJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playingVideoId, setPlayingVideoId] = useState<number | null>(null);
  const [hoveredVideoId, setHoveredVideoId] = useState<number | null>(null);

  useEffect(() => {
    fetchVideos();
  }, []);

  useEffect(() => {
    // GSAP animations for video cards
    const ctx = gsap.context(() => {
      gsap.fromTo('.video-card',
        { opacity: 0, y: 30, filter: 'blur(8px)' },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.6,
          stagger: 0.05,
          scrollTrigger: {
            trigger: '.videos-grid',
            start: 'top 85%',
          },
        }
      );
    });

    return () => ctx.revert();
  }, [videos]);

  const fetchVideos = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${apiBase}/api/video-jobs/all`);

      console.log(response);
      if (!response.ok) {
        throw new Error(`Failed to fetch video jobs: ${response.statusText}`);
      }
      const data = await response.json();
      setVideos(Array.isArray(data) ? data : data.videos || []);
    } catch (error) {
      console.error('Error occurred while fetching video jobs:', error);
      setError(error instanceof Error ? error.message : 'Failed to load videos');
    } finally {
      setLoading(false);
    }
  };

  const handlePlayPause = (videoId: number, event: React.MouseEvent) => {
    event.stopPropagation();
    setPlayingVideoId(playingVideoId === videoId ? null : videoId);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unknown date';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  // Helper function to get embed URL from YouTube URL
  const getYouTubeEmbedUrl = (url: string) => {
    if (!url) return null;
    
    // Handle various YouTube URL formats
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
      /youtube\.com\/shorts\/([^&\n?#]+)/
    ];
    
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match && match[1]) {
        return `https://www.youtube.com/embed/${match[1]}`;
      }
    }
    
    // If it's already an embed URL, return as is
    if (url.includes('/embed/')) {
      return url;
    }
    
    return null;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      {/* Hero Section */}
      <div className="relative overflow-hidden border-b border-white/10 bg-gradient-to-r from-purple-900/20 via-transparent to-blue-900/20">
        <div className="mx-auto max-w-7xl px-6 py-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs text-text-secondary ring-1 ring-white/10 backdrop-blur-md">
                <Film className="h-4 w-4 text-neon-purple" />
                Video Library
              </div>
              <h1 className="mt-4 text-3xl font-semibold text-text-primary">
                Editor View
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
                Browse and edit your generated videos. Click on any video to start editing.
              </p>
            </div>
            <MagneticButton glow="purple" onClick={fetchVideos} disabled={loading}>
              <Film className="h-4 w-4" />
              {loading ? 'Refreshing...' : 'Refresh'}
            </MagneticButton>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-6 py-12">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-4">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-neon-purple/20 border-t-neon-purple" />
              <p className="text-sm text-text-secondary">Loading your videos...</p>
            </div>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center backdrop-blur-sm">
            <AlertCircle className="mx-auto mb-3 h-12 w-12 text-red-400" />
            <p className="text-red-200">{error}</p>
            <button
              onClick={fetchVideos}
              className="mt-4 rounded-lg bg-red-500/20 px-4 py-2 text-sm text-red-200 hover:bg-red-500/30"
            >
              Try Again
            </button>
          </div>
        ) : videos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 p-16 text-center backdrop-blur-sm">
            <Film className="mx-auto mb-4 h-16 w-16 text-text-muted" />
            <p className="text-lg font-medium text-text-primary">No videos found</p>
            <p className="mt-2 text-sm text-text-secondary">
              Generate some videos from the Studio or Canvas to see them here.
            </p>
          </div>
        ) : (
          <div className="videos-grid grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {videos.map((video) => {
              const embedUrl = getYouTubeEmbedUrl("https://youtu.be/jNQXAC9IVRw?si=kXC0B4wHl1C-L79w");
              
              return (
                <div
                  key={video.id}
                  className="video-card group relative overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10 transition-all duration-300 hover:scale-[1.02] hover:bg-white/10 hover:shadow-2xl"
                  onMouseEnter={() => setHoveredVideoId(video.id)}
                  onMouseLeave={() => setHoveredVideoId(null)}
                >
                  {/* Video Thumbnail/Player */}
                  <div className="relative aspect-video overflow-hidden bg-black/50">
                    {embedUrl ? (
                      <>
                        <iframe
                          src={embedUrl}
                          className="h-full w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          title={video.prompt || `Video ${video.id}`}
                        />
                        {/* Play/Pause Overlay */}
                        <button
                          onClick={(e) => handlePlayPause(video.id, e)}
                          className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100"
                        >
                          <div className="rounded-full bg-white/20 p-4 backdrop-blur-md transition-transform hover:scale-110">
                            {playingVideoId === video.id ? (
                              <Pause className="h-8 w-8 text-white" />
                            ) : (
                              <Play className="h-8 w-8 text-white" />
                            )}
                          </div>
                        </button>
                      </>
                    ) : (
                      <div className="flex h-full items-center justify-center bg-gradient-to-br from-purple-500/20 to-blue-500/20">
                        <Film className="h-12 w-12 text-text-muted" />
                      </div>
                    )}
                  </div>

                  {/* Video Info */}
                  <div className="p-4">
                    <h3 className="mb-2 line-clamp-2 text-sm font-medium text-text-primary">
                      {video.prompt || `Video ${video.id}`}
                    </h3>

                    <div className="mb-4 flex items-center gap-2 text-xs text-text-muted">
                      <Calendar className="h-3 w-3" />
                      <span>{formatDate(video.createdAt)}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <MagneticButton
                        glow="purple"
                        onClick={() => navigate(video.runId)}
                        className="flex-1"
                      >
                        <Edit3 className="h-4 w-4" />
                        Edit Video
                      </MagneticButton>
                      {video.runId && (
                        <div className="rounded-lg bg-white/5 px-2 py-1.5 text-[10px] font-mono text-text-muted">
                          {video.runId.slice(0, 8)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Hover Glow Effect */}
                  {hoveredVideoId === video.id && (
                    <div className="absolute inset-0 -z-10 bg-gradient-to-r from-neon-purple/20 to-neon-blue/20 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}