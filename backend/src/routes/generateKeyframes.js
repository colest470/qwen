import { Router } from 'express';
import { addLog, getRunData, saveRunData } from '../services/db.js';
import * as dashscope from '../services/dashscope.js';

export const keyframesRouter = Router();

keyframesRouter.post('/generate-keyframes', async (req, res) => {
  const runId = String(req.body?.runId ?? '');
  const scenes = Array.isArray(req.body?.scenes) ? req.body.scenes : null;
  const characterBible = req.body?.characterBible ?? null;

  if (!runId) return res.status(400).json({ error: 'runId is required' });

  let sceneList = scenes;
  if (!sceneList) {
    const data = await getRunData(runId);
    sceneList = data?.scenes ?? null;
  }

  if (!Array.isArray(sceneList) || sceneList.length === 0) {
    return res.status(400).json({ error: 'scenes array is required (or must exist on run)' });
  }

  await addLog(runId, 'info', `Storyboard: generating ${sceneList.length} keyframes via qwen-image-2.0-pro`);

  const bible = characterBible ?? (await getRunData(runId))?.characterBible ?? null;
  const keyframes = [];

  for (const scene of sceneList) {
    const sceneNumber = scene.scene_number ?? scene.sceneNumber ?? keyframes.length + 1;
    const visual = scene.visual_description ?? scene.visualDescription ?? scene.prompt ?? '';

    if (!visual) {
      keyframes.push({
        scene_number: sceneNumber,
        status: 'skipped',
        error: 'missing visual_description',
      });
      continue;
    }

    const prompt = dashscope.buildStoryboardPrompt(visual, { characterBible: bible });

    try {
      await addLog(runId, 'info', `qwen-image: scene ${sceneNumber} — dispatching`);
      const { imageUrl, response } = await dashscope.generateImage({ prompt });

      if (!imageUrl) {
        throw new Error('No image URL in DashScope response');
      }

      keyframes.push({
        scene_number: sceneNumber,
        status: 'done',
        imageUrl,
        prompt,
        visual_description: visual,
      });

      await addLog(runId, 'ok', `qwen-image: scene ${sceneNumber} complete`);
    } catch (err) {
      const msg = err?.message ?? String(err);
      keyframes.push({
        scene_number: sceneNumber,
        status: 'error',
        error: msg,
        visual_description: visual,
      });
      await addLog(runId, 'error', `qwen-image: scene ${sceneNumber} failed — ${msg}`);
    }
  }

  await saveRunData(runId, { keyframes, characterBible: bible });

  const ok = keyframes.filter((k) => k.status === 'done').length;
  res.json({ runId, keyframes, summary: { total: keyframes.length, succeeded: ok, failed: keyframes.length - ok } });
});

keyframesRouter.get('/keyframes/:runId', async (req, res) => {
  const runId = String(req.params.runId ?? '');
  const data = await getRunData(runId);
  if (!data) return res.status(404).json({ error: 'run not found' });
  res.json({ runId, keyframes: data.keyframes ?? [], scenes: data.scenes ?? [] });
});
