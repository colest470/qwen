import { Router } from "express";
import { getVideos, getVideoById } from "../services/db.js";

export const getVideosRouter = Router();

getVideosRouter.get('video-jobs/all', async (req, res) => {
  try {
    const data = await getVideos(runId);
    const videos = data?.scenes?.map((scene) => ({
      scene_number: scene.scene_number ?? scene.sceneNumber,
      videoUrl: scene.videoUrl ?? null,
    })) ?? [];
    res.json({ runId, videos });
  } catch (error) {
    res.status(500).json({ error: `Failed to retrieve videos for run ${runId}` });
  }
});


getVideosRouter.get('video-jobs/:id', async (req, res) => {
  const runId = String(req.query?.runId ?? '');
  if (!runId) return res.status(400).json({ error: 'runId query parameter is required' });

  try {
    const data = await getVideoById(runId);
    if (!data) {
      return res.status(404).json({ error: `No video found for runId ${runId}` });
    }
    const videos = [{
      id: data.id,
      runId: data.runId,
      type: data.type,
      url: data.url,
    }];
    res.status(200).json(videos);
  } catch (error) {
    res.status(500).json({ error: `Failed to retrieve videos for run ${runId}` });
  }
});