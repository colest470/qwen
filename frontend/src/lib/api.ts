import type { QwenScene } from './mock';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3001';

export type GenerateScriptRequest = {
  prompt: string;
  sessionId?: string;
};

// export type Keyframe = {
//   scene_number: number;
//   status: 'done' | 'error' | 'skipped';
//   videoUrl?: string;
//   visual_description?: string;
//   prompt?: string;
//   error?: string;
// };

// {
//     "videoUrl": "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
//     "runId": "rt2QZmQ-Aa",
//     "orig_prompt": "A miniature city built from cardboard and bottle caps comes to life at night. A cardboard train slowly passes through, with small lights dotting the scene and illuminating the way ahead."
// }

export type Keyframe = {
  runId: number;
  videoUrl?: string;
  orig_prompt?: string;
};

export type VideoJob = {
  scene_number?: number;
  title?: string;
  taskId?: string;
  status: string;
  progress: number;
  videoUrl?: string | null;
  taskStatus?: string;
  error?: string;
  prompt?: string;
};

export async function generateScript(body: GenerateScriptRequest) {
  const res = await fetch(`${API_URL}/api/generate-script`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { details?: string; error?: string }).details ?? (err as { error?: string }).error ?? `generate-script failed: ${res.status}`);
  }
  return (await res.json()) as {
    scenes: QwenScene[];
    runId: string;
    sessionId?: string;
    characterBible?: string;
  };
}

export async function generateKeyframes(body: {
  runId: string;
  scenes?: QwenScene[];
}) {
  const res = await fetch(`${API_URL}/api/generate-keyframes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error ?? `generate-keyframes failed: ${res.status}`);
  }
  return (await res.json()) as { runId: string; keyframes: Keyframe[]; summary: { total: number; succeeded: number; failed: number } };
}

export async function getKeyframes(runId: string) {
  const res = await fetch(`${API_URL}/api/keyframes/${encodeURIComponent(runId)}`);
  if (!res.ok) throw new Error(`keyframes fetch failed: ${res.status}`);
  return (await res.json()) as { runId: string; keyframes: Keyframe[]; scenes: QwenScene[] };
}

export async function generateVideoBatch(body: { runId: string; ratio?: string; duration?: number }) {
  const res = await fetch(`${API_URL}/api/generate-video/batch`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error ?? `generate-video batch failed: ${res.status}`);
  }
  return (await res.json()) as { runId: string; jobs: VideoJob[] };
}

export async function getVideoJobs(runId: string) {
  const res = await fetch(`${API_URL}/api/video-jobs/${encodeURIComponent(runId)}`);
  if (!res.ok) throw new Error(`video-jobs fetch failed: ${res.status}`);
  return (await res.json()) as { runId: string; jobs: VideoJob[] };
}

export async function pollVideoJobs(runId: string) {
  const res = await fetch(`${API_URL}/api/video-jobs/${encodeURIComponent(runId)}/poll`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
  });
  if (!res.ok) throw new Error(`video-jobs poll failed: ${res.status}`);
  return (await res.json()) as { runId: string; jobs: VideoJob[]; updated: number };
}

export async function getVideoTask(taskId: string) {
  const res = await fetch(`${API_URL}/api/video-task/${encodeURIComponent(taskId)}`);
  if (!res.ok) throw new Error(`video-task failed: ${res.status}`);
  return (await res.json()) as { taskId: string; status: string; videoUrl: string | null };
}

export type PipelineEvent =
  | { type: 'run_started'; runId: string }
  | { type: 'stage'; stage: 'script' | 'storyboard' | 'video' | 'edit'; status: 'running' | 'done' | 'error'; progress: number; msg: string }
  | { type: 'log'; level: 'info' | 'warn' | 'ok' | 'err'; msg: string; t: number }
  | { type: 'keyframe'; scene_number: number; imageUrl: string; t: number }
  | { type: 'video'; scene_number: number; videoUrl: string; status: string; t: number }
  | { type: 'done'; runId: string; assetUrl: string };

export function streamPipeline(runId: string, onEvent: (ev: PipelineEvent) => void, onError?: () => void) {
  const es = new EventSource(`${API_URL}/api/video-pipeline/stream?runId=${encodeURIComponent(runId)}`);
  let handled = false;

  es.onmessage = (m) => {
    try {
      onEvent(JSON.parse(m.data));
    } catch {
      // ignore
    }
  };

  es.onerror = () => {
    if (handled) return;
    handled = true;
    onError?.();
    es.close();
  };

  return () => es.close();
}

export async function startPipeline(body: {
  runId?: string;
  scenes?: QwenScene[];
  characterBible?: string;
  prompt?: string;
} = {}) {
  const res = await fetch(`${API_URL}/api/video-pipeline/start`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`pipeline start failed: ${res.status}`);
  return (await res.json()) as { runId: string };
}

export async function compileDrama(body: { runId: string }) {
  const res = await fetch(`${API_URL}/api/compile-drama`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`compile-drama failed: ${res.status}`);
  return (await res.json()) as { runId: string; assetUrl: string };
}

// Models API
export type VideoModel = {
  id: string;
  name: string;
  use: string;
  outputAudio: boolean;
  maxResolution: string[];
  maxDurationSeconds: number;
};

export async function getModels() {
  const res = await fetch(`${API_URL}/api/models`);
  if (!res.ok) throw new Error(`models fetch failed: ${res.status}`);
  return (await res.json()) as { success: true; data: VideoModel[] };
}

export async function generateModelJob(body: { modelId: string; payload?: any }) {
  const res = await fetch(`${API_URL}/api/models/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { message?: string }).message ?? `generate model job failed: ${res.status}`);
  }
  return (await res.json()) as { success: true; data: { jobId: string; modelId: string } };
}
