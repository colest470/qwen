import { Router } from 'express';
import { nanoid } from 'nanoid';
import { addLog, addRun, setRunStatus } from '../services/db.js';
import { generateScenesViaQwen } from '../services/qwen.js';

export const scriptRouter = Router();

const memoryByRun = new Map();

const mockScenes = [
  {
    scene_number: 1,
    visual_description:
      'Rain-soaked alley, neon purple signage, reflective puddles. Protagonists cross paths under a flickering cyan billboard.',
    dialogue: [
      { character: 'MARA', line: 'You always show up where the light breaks.' },
      { character: 'KAI', line: 'Maybe I’m following the signal. Maybe it’s following me.' },
    ],
    audio_cues: ['CITY_RAIN', 'NEON_BUZZ', 'DISTANT_SIRENS'],
  },
  {
    scene_number: 2,
    visual_description:
      'Rooftop wind, skyline glow. A hovering drone light paints the scene in Wan Blue while distant traffic pulses below.',
    dialogue: [
      { character: 'KAI', line: 'If we do this, there’s no clean cut.' },
      { character: 'MARA', line: 'Then we don’t cut. We splice.' },
    ],
    audio_cues: ['WIND_GUST', 'DRONE_HUM', 'LOW_SYNTH_PAD'],
  },
  {
    scene_number: 3,
    visual_description:
      'Holo market chase. Light trails and crowd silhouettes. Camera whips and handheld motion, high energy.',
    dialogue: [
      { character: 'MARA', line: 'Left—through the mirrors!' },
      { character: 'KAI', line: 'The signal is triangulating us.' },
    ],
    audio_cues: ['FOOTSTEPS', 'HOLO_GLITCH', 'BASS_HIT'],
  },
  {
    scene_number: 4,
    visual_description:
      'Elevator interior, harsh top light. Doors almost closing. A shadowed figure steps in at the last second.',
    dialogue: [
      { character: 'KAI', line: 'Don’t look behind you.' },
      { character: 'MARA', line: 'Too late.' },
    ],
    audio_cues: ['ELEVATOR_CHIME', 'SUB_BASS_RISE', 'CUT_TO_BLACK'],
  },
];

scriptRouter.post('/generate-script', async (req, res) => {
  const runId = nanoid(10);
  const prompt = String(req.body?.prompt ?? '');
  const characters = Array.isArray(req.body?.characters) ? req.body.characters : [];

  await addRun({ runId, prompt, status: 'script_requested' });
  await addLog(runId, 'info', 'Qwen: generating structured scenes…');

  const memory = memoryByRun.get(runId)?.character_bible ?? null;
  const qwen = await generateScenesViaQwen({ prompt, characters, memory });

  if (qwen?.memory) memoryByRun.set(runId, qwen.memory);

  const scenes = Array.isArray(qwen?.scenes) ? qwen.scenes : mockScenes;
  await addLog(runId, 'ok', `Qwen: produced ${scenes.length} scenes`);
  await setRunStatus(runId, 'script_done');

  res.json({ runId, scenes });
});

