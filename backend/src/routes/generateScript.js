import { Router } from 'express';
import { nanoid } from 'nanoid';
import OpenAI from 'openai'; // Import OpenAI client library
import 'dotenv/config'; 
import { addLog, addRun, setRunStatus } from '../services/db.js';
import { generateScenesViaQwen } from '../services/qwen.js';

export const scriptRouter = Router();

const mockScenes = [
        {
          sceneNumber: 1,
          location: "INT. WRITER'S ROOM - DAY",
          description: "A dimly lit room cluttered with empty coffee cups. A developer stares intently at a screen filled with code.",
          dialogue: [
            { character: "DEVELOPER", text: "It needs to return actual data, not an empty array!" }
          ]
        }
      ];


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
      await addLog(runId, 'ok', `Qwen: produced scenes`);
    await setRunStatus(runId, 'script_done');
    
   res.status(200).json({ runId, sessionId, scenes: mockScenes });
   return

  try {
    const memory = memoryBySession.get(sessionId)?.character_bible ?? null;
    
    // const qwen = await generateScenesViaQwen({ 
    //   prompt, 
    //   characters, 
    //   memory,
    //   openai // Passing the working client instance
    // });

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

    res.status(200).json({ runId, sessionId, scenes: qwen.scenes });
  } catch (error) {
    await addLog(runId, 'error', `Qwen request failed: ${error?.message ?? 'unknown error'}`);
    await setRunStatus(runId, 'script_failed');
    res.status(502).json({ error: 'Qwen service unavailable', details: error?.message });
  }
});

// import { Router } from 'express';
// import { nanoid } from 'nanoid';
// import OpenAI from 'openai'; // Import OpenAI client library
// import 'dotenv/config'; 
// import { addLog, addRun, setRunStatus } from '../services/db.js';
// import { generateScenesViaQwen } from '../services/qwen.js';

// export const scriptRouter = Router();

// const mockScenes = [
//         {
//           sceneNumber: 1,
//           location: "INT. WRITER'S ROOM - DAY",
//           description: "A dimly lit room cluttered with empty coffee cups. A developer stares intently at a screen filled with code.",
//           dialogue: [
//             { character: "DEVELOPER", text: "It needs to return actual data, not an empty array!" }
//           ]
//         },
//         {
//           sceneNumber: 2,
//           location: "EXT. COFFEE SHOP - CONTINUOUS",
//           description: "The developer walks out into the sunlight, finally seeing the mocked data working perfectly.",
//           dialogue: [
//             { character: "BARISTA", text: "Here is your coffee. Looks like your tests are passing now." }
//           ]
//         }
//       ];

// // Validate required environment variables
// if (!process.env.QWEN_API_KEY) {
//   console.warn("Warning: QWEN_API_KEY is missing from environment variables.");
// }
// if (!process.env.QWEN_BASE_URL) {
//   console.warn("Warning: QWEN_BASE_URL is missing from environment variables.");
// }

// // 1. Initialize the OpenAI client using your verified working syntax
// const openai = new OpenAI({
//     apiKey: process.env.QWEN_API_KEY,
//     baseURL: process.env.QWEN_BASE_URL,
// });

// const memoryBySession = new Map();

// scriptRouter.post('/generate-script', async (req, res) => {
//   const runId = nanoid(10);
//   const prompt = String(req.body?.prompt ?? '');
//   const characters = Array.isArray(req.body?.characters) ? req.body.characters : [];
//   const sessionId = req.body?.sessionId || runId; 

//   await addRun({ runId, prompt, status: 'script_requested' });
//   await addLog(runId, 'info', 'Qwen: generating structured scenes…');

//   try {
//     const memory = memoryBySession.get(sessionId)?.character_bible ?? null;
    
//     const qwen = await generateScenesViaQwen({ 
//       prompt, 
//       characters, 
//       memory,
//       openai // Passing the working client instance
//     });

//     if (!qwen || !Array.isArray(qwen.scenes)) {
//       // await addLog(runId, 'error', 'Qwen did not return valid scenes');
//       // await setRunStatus(runId, 'script_failed');
//       // return res.status(502).json({ error: 'Failed to generate scenes from Qwen' });
//       return res.status(200).json({ runId, sessionId, scenes: mockScenes }); // i need a mock return value for testing
//     }

//     if (qwen.memory) {
//       memoryBySession.set(sessionId, qwen.memory);
//     }

//     await addLog(runId, 'ok', `Qwen: produced ${qwen.scenes.length} scenes`);
//     await setRunStatus(runId, 'script_done');

//     res.status(200).json({ runId, sessionId, scenes: qwen.scenes });
//   } catch (error) {
//     await addLog(runId, 'error', `Qwen request failed: ${error?.message ?? 'unknown error'}`);
//     await setRunStatus(runId, 'script_failed');
//     res.status(502).json({ error: 'Qwen service unavailable', details: error?.message });
//   }
// });