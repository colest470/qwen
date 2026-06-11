import { Router } from 'express';
import { addLog, getRunData, setsceneData, addMedia } from '../services/db.js';
// import * as dashscope from '../services/dashscope.js';
import { generateVideo } from '../services/videoCurl.js';

export const keyframesRouter = Router();

keyframesRouter.post('/generate-keyframes', async (req, res) => {
  const runId = String(req.body?.runId ?? '');
  const scenes = Array.isArray(req.body?.scenes) ? req.body.scenes : null;

  if (!runId) return res.status(400).json({ error: 'runId is required' });

    // [
    // {
    //     scene_number: 1,
    //     visual_description: 'Extreme close-up of a bearded Norse god—Odin—wearing a dark horned helm and a weathered blue cloak; one eye is covered by a leather patch, the other glows faintly gold. Lightning flashes in the stormy sky behind him as wind whips his raven-feathered cloak. He slowly turns his head toward the camera, then blinks—his glowing eye dims to ember-red.',
    //     dialogue: [ [Object] ],
    //     audio_cues: [ 'THUNDER_RUMBLE', 'WIND_GUST', 'RAVEN_CAW_FADE_IN' ]
    // }
    // ] // scenes

    try {
        await setsceneData(runId, scenes);

        await addLog(runId, 'ok', `Scene data saved for run ${runId}`);

        const response = await generateVideo(scenes, runId, scenes[0].scene_number);

        await addLog(runId, 'ok', `Video generated for run ${runId}, scene ${scenes[0].scene_number}`);

        if (!response || !response.output.video_url) {
            throw new Error('Video generation failed: No video URL in response');
        }

        const data = response;

        if (!data || !data.output || !data.output.video_url) {
            throw new Error('Video generation failed: Invalid response structure');
        }

        return res.status(200).json({ videoUrl: data.output.video_url, runId: runId, sceneNumber: scenes[0].scene_number, orig_prompt: data.output.orig_prompt });
    } catch(error) {
        console.error('Error saving scene data:', error);
        return res.status(500).json({ error: 'Failed to save scene data' });
    }
});

keyframesRouter.get('/keyframes/:runId', async (req, res) => {
  const runId = String(req.params.runId ?? '');
  const data = await getRunData(runId);
  if (!data) return res.status(404).json({ error: 'run not found' });
  res.json({ runId, keyframes: data.keyframes ?? [], scenes: data.scenes ?? [] });
});