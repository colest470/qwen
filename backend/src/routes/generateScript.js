import { Router } from 'express';
import { nanoid } from 'nanoid';
import { addLog, addRun, setRunStatus } from '../services/db.js';
import { generateScenesViaQwen } from '../services/qwen.js';

export const scriptRouter = Router();

const memoryByRun = new Map();

scriptRouter.post('/generate-script', async (req, res) => {
  const runId = nanoid(10);
  const prompt = String(req.body?.prompt ?? '');
  const characters = Array.isArray(req.body?.characters) ? req.body.characters : [];

  await addRun({ runId, prompt, status: 'script_requested' });
  await addLog(runId, 'info', 'Qwen: generating structured scenes…');

  try {
    const memory = memoryByRun.get(runId)?.character_bible ?? null;
    const qwen = await generateScenesViaQwen({ prompt, characters, memory });

    if (!qwen || !Array.isArray(qwen.scenes)) {
      await addLog(runId, 'error', 'Qwen did not return valid scenes');
      await setRunStatus(runId, 'script_failed');
      return res.status(502).json({ error: 'Failed to generate scenes from Qwen' });
    }

    if (qwen.memory) memoryByRun.set(runId, qwen.memory);

    await addLog(runId, 'ok', `Qwen: produced ${qwen.scenes.length} scenes`);
    await setRunStatus(runId, 'script_done');

    res.json({ runId, scenes: qwen.scenes });
  } catch (error) {
    await addLog(runId, 'error', `Qwen request failed: ${error?.message ?? 'unknown error'}`);
    await setRunStatus(runId, 'script_failed');
    res.status(502).json({ error: 'Qwen service unavailable', details: error?.message });
  }
});

