import { Router } from 'express';
import { startRun, attachSubscriber } from '../services/pipelineHub.js';
import { addLog, getVideos, getEdits } from '../services/db.js';

export const pipelineRouter = Router();

pipelineRouter.post('/video-pipeline/start', async (req, res) => {
  const { runId, scenes, characterBible, prompt } = req.body ?? {};
  try {
    const out = await startRun({ runId, scenes, characterBible, prompt });
    await addLog(out.runId, 'info', 'SSE stream available at /api/video-pipeline/stream');
    res.json(out);
  } catch (error) {
    res.status(500).json({ error: 'Failed to start pipeline', details: error?.message ?? 'unknown error' });
  }
});

pipelineRouter.get('/video-pipeline/stream', async (req, res) => {
  const runId = String(req.query?.runId ?? '');
  if (!runId) return res.status(400).json({ error: 'runId required' });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    Connection: 'keep-alive',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('\n');

  attachSubscriber(runId, res);
  await addLog(runId, 'info', 'Client connected to SSE stream');
});

pipelineRouter.get("/video-pipeline/canvas", async (req, res) => {
    const videos = await getVideos();

    const edits = await getEdits();

    let body = { videos, edits };

    res.status(200).json(body);
});