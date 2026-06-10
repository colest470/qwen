import { Router } from "express";
import { getRunData } from "../services/db.js";

export const getVideosRouter = Router();

getVideosRouter.get('/get-videos', async (req, res) => {
  const runId = String(req.query?.runId ?? '');
  if (!runId) return res.status(400).json({ error: 'runId query parameter is required' });

  try {
    const data = await getRunData(runId);
    const videos = data?.scenes?.map((scene) => ({
      scene_number: scene.scene_number ?? scene.sceneNumber,
      videoUrl: scene.videoUrl ?? null,
    })) ?? [];
    res.json({ runId, videos });
  } catch (error) {
    res.status(500).json({ error: `Failed to retrieve videos for run ${runId}` });
  }
});
