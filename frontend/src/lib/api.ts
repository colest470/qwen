import type { QwenScene } from './mock';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3001';

export type GenerateScriptRequest = {
  prompt: string;
  characters: Array<{ name: string; visual: string; voice: string }>;
};

export async function generateScript(body: GenerateScriptRequest) {
  const res = await fetch(`${API_URL}/api/generate-script`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`generate-script failed: ${res.status}`);
  return (await res.json()) as { scenes: QwenScene[]; runId: string };
}

export type PipelineEvent =
  | { type: 'run_started'; runId: string }
  | { type: 'stage'; stage: 'script' | 'storyboard' | 'video' | 'edit'; status: 'running' | 'done' | 'error'; progress: number; msg: string }
  | { type: 'log'; level: 'info' | 'warn' | 'ok' | 'err'; msg: string; t: number }
  | { type: 'done'; runId: string; assetUrl: string };

export function streamPipeline(runId: string, onEvent: (ev: PipelineEvent) => void) {
  const es = new EventSource(`${API_URL}/api/video-pipeline/stream?runId=${encodeURIComponent(runId)}`);
  es.onmessage = (m) => {
    try {
      onEvent(JSON.parse(m.data));
    } catch {
      // ignore
    }
  };
  es.onerror = () => {
    // browsers auto-retry; callers can close if desired
  };
  return () => es.close();
}

export async function startPipeline(body: { runId?: string } = {}) {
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

