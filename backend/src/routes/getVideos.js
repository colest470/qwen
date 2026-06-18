import express from "express";
import { getVideos, getVideoById } from "../services/db.js";

const getVideosRouter = express.Router();

// Debug: log when this router module is loaded
console.log('getVideosRouter module loaded');

getVideosRouter.get("/video-jobs/all", async (req, res) => {
  try {
    const videos = await getVideos();

    console.log(videos)
    
    // Send the data back to the client
    res.status(200).json(videos);
  } catch (error) {
    console.error("Error fetching videos:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve videos" });
  }
});

getVideosRouter.get('/video-jobs/:id', async (req, res) => {
  const runId = req.params.id;
  if (!runId) return res.status(400).json({ error: 'runId query parameter is required' });

  console.log(runId);

  try {
    const data = await getVideoById(runId);

    if (!data) {
      return res.status(404).json({ error: `No video found for runId ${runId}` });
    }

    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ error: `Failed to retrieve videos for run ${runId}` });
  }
});

export default getVideosRouter;