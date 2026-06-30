import { nanoid } from 'nanoid';
import { addLog, addRun, setRunStatus, saveRunData, getRunData } from './db.js';

const subsByRun = new Map();
const stateByRun = new Map();
const stages = ['script', 'storyboard', 'video', 'edit'];
const sampleAssetUrl = 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';

function send(res, ev) {
  res.write(`data: ${JSON.stringify(ev)}\n\n`);
}

function broadcast(runId, ev) {
  const subs = subsByRun.get(runId);
  if (!subs) return;
  for (const res of subs) {
    try {
      send(res, ev);
    } catch {
      // ignore send failures; cleanup happens on close
    }
  }
}

function emitStage(runId, stage, status, progress, msg) {
  broadcast(runId, { type: 'stage', stage, status, progress, msg });
  if (msg) {
    broadcast(runId, { type: 'log', level: status === 'done' ? 'ok' : status === 'error' ? 'err' : 'info', msg, t: Date.now() });
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function attachSubscriber(runId, res) {
  if (!subsByRun.has(runId)) subsByRun.set(runId, new Set());
  subsByRun.get(runId).add(res);

  res.on('close', () => {
    const set = subsByRun.get(runId);
    if (!set) return;
    set.delete(res);
    if (set.size === 0) subsByRun.delete(runId);
  });
}

async function runSimulatedStage(runId, stage) {
  let progress = 0;
  while (progress < 100) {
    progress = Math.min(100, progress + Math.round(10 + Math.random() * 12));
    const msg =
      stage === 'script'
        ? 'Synthesizing JSON scenes + dialogue…'
        : stage === 'storyboard'
        ? 'Generating keyframes (simulated)…'
        : stage === 'video'
        ? 'Dispatching motion batch jobs…'
        : 'Stitching timeline and subtitles…';
    emitStage(runId, stage, 'running', progress, msg);
    await sleep(650);
  }
  emitStage(runId, stage, 'done', 100, `${stage.charAt(0).toUpperCase() + stage.slice(1)} stage completed`);
  await addLog(runId, 'ok', `${stage} completed`);
}

async function orchestratePipeline(runId) {
  const st = stateByRun.get(runId);
  if (!st || st.running) return;
  st.running = true;

  try {
    const data = await getRunData(runId);
    const scenes = data?.scenes ?? st.scenes ?? null;
    const hasScenes = Array.isArray(scenes) && scenes.length > 0;

    if (!hasScenes) {
      broadcast(runId, { type: 'log', level: 'warn', msg: 'No scenes provided — running pipeline in fallback simulation mode', t: Date.now() });
    }

    for (const stage of stages) {
      if (st.done) break;

      if (stage === 'script') {
        if (hasScenes) {
          emitStage(runId, 'script', 'done', 100, `Script ready (${scenes.length} scene${scenes.length === 1 ? '' : 's'})`);
        } else {
          await runSimulatedStage(runId, 'script');
        }
        continue;
      }

      await runSimulatedStage(runId, stage);
    }

    st.done = true;
    await setRunStatus(runId, 'done');
    broadcast(runId, { type: 'done', runId, assetUrl: sampleAssetUrl });
    broadcast(runId, { type: 'log', level: 'ok', msg: 'Final asset assembled', t: Date.now() });
  } catch (err) {
    await addLog(runId, 'error', `Pipeline failed: ${err?.message ?? 'unknown error'}`);
    broadcast(runId, { type: 'log', level: 'err', msg: `Pipeline failed: ${err?.message ?? 'unknown error'}`, t: Date.now() });
  } finally {
    st.running = false;
  }
}

export async function startRun({ runId, scenes, characterBible, prompt } = {}) {
  const id = runId ?? nanoid(10);

  if (!stateByRun.has(id)) {
    stateByRun.set(id, { done: false, running: false, scenes: scenes ?? null });
    await addRun({ runId: id, prompt: prompt ?? null, status: 'pipeline_running' });
    await addLog(id, 'info', 'Run started: initializing pipeline graph…');
  }

  const st = stateByRun.get(id);
  if (scenes) st.scenes = scenes;

  if (scenes || characterBible) {
    await saveRunData(id, {
      scenes: scenes ?? undefined,
      characterBible: characterBible ?? undefined,
    });
  }

  if (prompt) {
    await addRun({ runId: id, prompt, status: 'pipeline_running' });
  }

  setRunStatus(id, 'pipeline_running').catch(() => {});
  broadcast(id, { type: 'run_started', runId: id });

  orchestratePipeline(id).catch((err) => {
    console.error(`Pipeline ${id} error:`, err);
  });

  return { runId: id };
}
