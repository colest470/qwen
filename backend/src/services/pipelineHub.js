import { nanoid } from 'nanoid';
import { addLog, addRun, setRunStatus } from './db.js';

/**
 * Minimal event hub for staged Wan/HappyHorse pipeline simulation.
 * Uses SSE for frontend real-time updates.
 */

const subsByRun = new Map(); // runId -> Set(res)
const stateByRun = new Map(); // runId -> { stageIdx, progress, done }

const stages = ['script', 'storyboard', 'video', 'edit'];

function send(res, ev) {
  res.write(`data: ${JSON.stringify(ev)}\n\n`);
}

function broadcast(runId, ev) {
  const subs = subsByRun.get(runId);
  if (!subs) return;
  for (const res of subs) send(res, ev);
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

export async function startRun({ runId } = {}) {
  const id = runId ?? nanoid(10);
  if (!stateByRun.has(id)) {
    stateByRun.set(id, { stageIdx: 0, progress: 0, done: false });
    await addRun({ runId: id, prompt: null, status: 'pipeline_running' });
    await addLog(id, 'info', 'Run started: initializing pipeline graph…');
  }

  setRunStatus(id, 'pipeline_running').catch(() => {});
  broadcast(id, { type: 'run_started', runId: id });

  // Start simulation loop (one per runId)
  if (!stateByRun.get(id).timer) {
    const timer = setInterval(async () => {
      const st = stateByRun.get(id);
      if (!st || st.done) {
        clearInterval(timer);
        return;
      }

      const stage = stages[st.stageIdx];
      st.progress = Math.min(100, st.progress + Math.round(6 + Math.random() * 12));
      const msg =
        stage === 'script'
          ? 'Synthesizing JSON scenes + dialogue…'
          : stage === 'storyboard'
            ? 'Generating keyframes + consistency checks…'
            : stage === 'video'
              ? 'Dispatching Wan/HappyHorse motion batches…'
              : 'Stitching timeline + subs (FFmpeg stub)…';

      broadcast(id, { type: 'stage', stage, status: 'running', progress: st.progress, msg });
      broadcast(id, { type: 'log', level: 'info', msg, t: Date.now() });

      if (st.progress >= 100) {
        broadcast(id, { type: 'stage', stage, status: 'done', progress: 100, msg: `${stage} completed` });
        broadcast(id, { type: 'log', level: 'ok', msg: `${stage} completed`, t: Date.now() });
        await addLog(id, 'ok', `${stage} completed`);

        st.stageIdx += 1;
        st.progress = 0;

        if (st.stageIdx >= stages.length) {
          st.done = true;
          await setRunStatus(id, 'done');
          const assetUrl = `/api/assets/${id}`;
          broadcast(id, { type: 'done', runId: id, assetUrl });
          broadcast(id, { type: 'log', level: 'ok', msg: 'Final asset assembled', t: Date.now() });
          clearInterval(timer);
        }
      }
    }, 700);

    stateByRun.get(id).timer = timer;
  }

  return { runId: id };
}

