import { Router } from 'express';
import { nanoid } from 'nanoid';
import OpenAI from 'openai'; // Import OpenAI client library
import 'dotenv/config'; 
import { addLog, addRun, setRunStatus } from '../services/db.js';
import { generateScenesViaQwen } from '../services/qwen.js';

export const scriptRouter = Router();

// Validate required environment variables
if (!process.env.QWEN_API_KEY) {
  console.warn("Warning: QWEN_API_KEY is missing from environment variables.");
}
if (!process.env.QWEN_BASE_URL) {
  console.warn("Warning: QWEN_BASE_URL is missing from environment variables.");
}

// 1. Initialize the OpenAI client using your verified working syntax
const openai = new OpenAI({
    apiKey: process.env.QWEN_API_KEY,
    baseURL: process.env.QWEN_BASE_URL,
});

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
    
    // 2. Pass the instantiated openai client down to your service function
    // (This prevents you from having to recreate the client or pass raw keys deep into services)
    const qwen = await generateScenesViaQwen({ 
      prompt, 
      characters, 
      memory,
      openai // Passing the working client instance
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