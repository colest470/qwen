import { Router } from 'express';
import { nanoid } from 'nanoid';
import { addLog, addRun, setRunStatus } from '../services/db.js';
import { generateScenesViaQwen } from '../services/qwen.js';

// 1. Initialize dotenv to load the variables into process.env
import 'dotenv/config'; 

export const scriptRouter = Router();

// 2. Access your environment variables anywhere using process.env
const apiKey = process.env.QWEN_API_KEY;
const apiEndpoint = process.env.QWEN_BASE_URL;

// (Optional) Quick sanity check during development to ensure keys are loading
if (!apiKey) {
  console.warn("⚠️ Warning: API_KEY is missing from environment variables.");
}

const memoryBySession = new Map();

scriptRouter.post('/generate-script', async (req, res) => {
  const runId = nanoid(10);
  const prompt = String(req.body?.prompt ?? '');
  const characters = Array.isArray(req.body?.characters) ? req.body.characters : [];
  const sessionId = req.body?.sessionId || runId; 

  await addRun({ runId, prompt, status: 'script_requested' });
  await addLog(runId, 'info', 'Qwen: generating structured scenes…');

  try {
    const memory = memoryBySession.get(sessionId)?.character_bible ?? null;
    
    // 3. Pass the credentials into your service function if it requires them
    const qwen = await generateScenesViaQwen({ 
      prompt, 
      characters, 
      memory,
      apiKey,       // Passing the key from process.env
      apiEndpoint   // Passing the endpoint from process.env
    });

    if (!qwen || !Array.isArray(qwen.scenes)) {
      await addLog(runId, 'error', 'Qwen did not return valid scenes');
      await setRunStatus(runId, 'script_failed');
      return res.status(502).json({ error: 'Failed to generate scenes from Qwen' });
    }

    if (qwen.memory) {
      memoryBySession.set(sessionId, qwen.memory);
    }

    await addLog(runId, 'ok', `Qwen: produced ${qwen.scenes.length} scenes`);
    await setRunStatus(runId, 'script_done');

    res.json({ runId, sessionId, scenes: qwen.scenes });
  } catch (error) {
    await addLog(runId, 'error', `Qwen request failed: ${error?.message ?? 'unknown error'}`);
    await setRunStatus(runId, 'script_failed');
    res.status(502).json({ error: 'Qwen service unavailable', details: error?.message });
  }
});