import express from "express";
import { getVideos } from "../services/db.js";

const getVideosRouter = express.Router();

// Debug: log when this router module is loaded
console.log('getVideosRouter module loaded');

getVideosRouter.get("/video-jobs/all", async (req, res) => {
  try {
    const videos = await getVideos();
    
    // Send the data back to the client
    res.status(200).json(videos);
  } catch (error) {
    console.error("Error fetching videos:", error);
    res.status(500).json({ success: false, message: "Failed to retrieve videos" });
  }
});

export default getVideosRouter;
// getVideosRouter.get('/video-jobs/all', async (req, res) => {
//   try {
//     const data = await getVideos();

//     res.status(200).json({ data });
//   } catch (error) {
//     res.status(500).json({ error: `Failed to retrieve videos` });
//   }
// });

// getVideosRouter.get('/video-jobs/:id', async (req, res) => {
//   const runId = String(req.query?.runId ?? '');
//   if (!runId) return res.status(400).json({ error: 'runId query parameter is required' });

//   console.log("get video")

//   try {
//     const data = await getVideoById(runId);
//     if (!data) {
//       return res.status(404).json({ error: `No video found for runId ${runId}` });
//     }
//     const videos = [{
//       id: data.id,
//       runId: data.runId,
//       type: data.type,
//       url: data.url,
//     }];
//     res.status(200).json(videos);
//   } catch (error) {
//     res.status(500).json({ error: `Failed to retrieve videos for run ${runId}` });
//   }
// });