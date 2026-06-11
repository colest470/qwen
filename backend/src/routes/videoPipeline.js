// import { Router } from 'express';
// import { startRun, attachSubscriber } from '../services/pipelineHub.js';
// import { addLog } from '../services/db.js';

// export const pipelineRouter = Router();

// pipelineRouter.post('/video-pipeline/start', async (req, res) => {
//   const { runId, scenes, characterBible, prompt } = req.body ?? {};
//   const out = await startRun({ runId, scenes, characterBible, prompt });
//   await addLog(out.runId, 'info', 'SSE stream available at /api/video-pipeline/stream');
//   res.json(out);
// });

// pipelineRouter.get('/video-pipeline/stream', async (req, res) => {
//   const runId = String(req.query?.runId ?? '');
//   if (!runId) return res.status(400).json({ error: 'runId required' });

//   res.writeHead(200, {
//     'Content-Type': 'text/event-stream',
//     Connection: 'keep-alive',
//     'Cache-Control': 'no-cache',
//     'X-Accel-Buffering': 'no',
//   });

//   res.write('\n');
//   attachSubscriber(runId, res);
//   await addLog(runId, 'info', 'Client connected to SSE stream');
// });

