import { Router } from 'express';
import { addLog, getRunData, saveRunData } from '../services/db.js';
// import * as dashscope from '../services/dashscope.js';

export const videoRouter = Router();

function buildVideoPrompt(scene) {
  const visual = scene.visual_description ?? scene.visualDescription ?? '';
  const dialogue = Array.isArray(scene.dialogue)
    ? scene.dialogue.map((d) => `${d.character}: ${d.line}`).join(' ')
    : '';
  return `Vertical short drama scene. ${visual}${dialogue ? ` Dialogue: ${dialogue}` : ''} Cinematic motion, smooth camera, cyberpunk neon atmosphere.`;
}

videoRouter.post('/generate-video', async (req, res) => {
  const runId = String(req.body?.runId ?? '');
  const prompt = req.body?.prompt ? String(req.body.prompt) : null;
  const sceneNumber = req.body?.sceneNumber ?? req.body?.scene_number ?? null;
  const resolution = req.body?.resolution ?? '720P';
  const ratio = req.body?.ratio ?? '9:16';
  const duration = req.body?.duration ?? 5;
  const wait = Boolean(req.body?.wait);

  if (!runId && !prompt) {
    return res.status(400).json({ error: 'runId with scenes or explicit prompt is required' });
  }

  console.log(prompt, runId, sceneNumber);
  return

  let videoPrompt = prompt;
  if (!videoPrompt && runId && sceneNumber != null) {
    const data = await getRunData(runId);
    const scene = data?.scenes?.find((s) => (s.scene_number ?? s.sceneNumber) === sceneNumber);
    if (!scene) return res.status(404).json({ error: `scene ${sceneNumber} not found on run` });
    videoPrompt = buildVideoPrompt(scene);
  }

  if (!videoPrompt) return res.status(400).json({ error: 'prompt could not be resolved' });

  await addLog(runId || 'adhoc', 'info', `HappyHorse: dispatching text-to-video (${ratio}, ${duration}s)`);

  try {
    const { taskId, taskStatus, videoUrl, response } = await dashscope.textToVideo({
      prompt: videoPrompt,
      resolution,
      ratio,
      duration,
      asyncMode: true,
    });

    let finalVideoUrl = videoUrl;
    let finalStatus = taskStatus;

    if (wait && taskId && !videoUrl) {
      const polled = await dashscope.pollTaskUntilDone(taskId, {
        onTick: ({ status }) => {
          if (runId) addLog(runId, 'info', `HappyHorse poll: ${status}`).catch(() => {});
        },
      });
      finalVideoUrl = polled.videoUrl;
      finalStatus = polled.status;
    }

    const job = {
      scene_number: sceneNumber,
      taskId,
      status: finalVideoUrl ? 'Rendering complete' : taskId ? 'Generating Motion via Wan API' : 'Queueing',
      taskStatus: finalStatus,
      progress: finalVideoUrl ? 100 : taskId ? 15 : 0,
      videoUrl: finalVideoUrl ?? null,
      prompt: videoPrompt,
      createdAt: Date.now(),
    };

    if (runId) {
      const data = await getRunData(runId);
      const jobs = Array.isArray(data?.videoJobs) ? [...data.videoJobs] : [];
      const idx = jobs.findIndex((j) => j.scene_number === sceneNumber);
      if (idx >= 0) jobs[idx] = { ...jobs[idx], ...job };
      else jobs.push(job);
      await saveRunData(runId, { videoJobs: jobs });
      await addLog(runId, 'ok', `HappyHorse: job accepted${taskId ? ` (task ${taskId})` : ''}`);
    }

    res.json({ runId, job, taskId, taskStatus: finalStatus, videoUrl: finalVideoUrl, response });
  } catch (err) {
    const msg = err?.message ?? String(err);
    if (runId) await addLog(runId, 'error', `HappyHorse failed: ${msg}`);
    res.status(502).json({ error: 'Video generation failed', details: msg });
  }
});

/** Batch-generate videos for all scenes on a run */
videoRouter.post('/generate-video/batch', async (req, res) => {
  const runId = String(req.body?.runId ?? '');
  if (!runId) return res.status(400).json({ error: 'runId is required' });

  const data = await getRunData(runId);
  const scenes = data?.scenes;
  if (!Array.isArray(scenes) || scenes.length === 0) {
    return res.status(400).json({ error: 'no scenes stored for this run; generate script first' });
  }

  await addLog(runId, 'info', `HappyHorse batch: queuing ${scenes.length} scenes`);

  const jobs = [];
  for (const scene of scenes) {
    const sceneNumber = scene.scene_number ?? scene.sceneNumber;
    const videoPrompt = buildVideoPrompt(scene);

    try {
      const { taskId, taskStatus } = await dashscope.textToVideo({
        prompt: videoPrompt,
        ratio: req.body?.ratio ?? '9:16',
        duration: req.body?.duration ?? 5,
      });

      jobs.push({
        scene_number: sceneNumber,
        title: `Scene ${String(sceneNumber).padStart(2, '0')}`,
        taskId,
        status: 'Generating Motion via Wan API',
        taskStatus,
        progress: 10,
        videoUrl: null,
        prompt: videoPrompt,
        createdAt: Date.now(),
      });

      await addLog(runId, 'info', `HappyHorse: scene ${sceneNumber} queued (task ${taskId})`);
    } catch (err) {
      jobs.push({
        scene_number: sceneNumber,
        title: `Scene ${String(sceneNumber).padStart(2, '0')}`,
        status: 'Failed',
        progress: 0,
        error: err?.message ?? String(err),
      });
      await addLog(runId, 'error', `HappyHorse: scene ${sceneNumber} failed — ${err?.message}`);
    }
  }

  await saveRunData(runId, { videoJobs: jobs });
  res.json({ runId, jobs });
});

videoRouter.get('/video-task/:taskId', async (req, res) => {
  const taskId = String(req.params.taskId ?? '');
  if (!taskId) return res.status(400).json({ error: 'taskId required' });

  try {
    const result = await dashscope.getTask(taskId);
    const status = dashscope.extractTaskStatus(result);
    const videoUrl = dashscope.extractVideoUrl(result);
    res.json({ taskId, status, videoUrl, result });
  } catch (err) {
    res.status(502).json({ error: 'Task poll failed', details: err?.message });
  }
});

videoRouter.get('/video-jobs/:runId', async (req, res) => {
  const runId = String(req.params.runId ?? '');
  const data = await getRunData(runId);
  if (!data) return res.status(404).json({ error: 'run not found' });
  res.json({ runId, jobs: data.videoJobs ?? [] });
});

/** Poll all pending video jobs for a run and update DB */
videoRouter.post('/video-jobs/:runId/poll', async (req, res) => {
  const runId = String(req.params.runId ?? '');
  const data = await getRunData(runId);
  if (!data) return res.status(404).json({ error: 'run not found' });

  const jobs = Array.isArray(data.videoJobs) ? [...data.videoJobs] : [];
  let updated = 0;

  for (const job of jobs) {
    if (!job.taskId || job.videoUrl) continue;

    try {
      const result = await dashscope.getTask(job.taskId);
      const status = dashscope.extractTaskStatus(result);
      const videoUrl = dashscope.extractVideoUrl(result);

      if (status === 'SUCCEEDED' || status === 'SUCCESS') {
        job.status = 'Rendering complete';
        job.progress = 100;
        job.videoUrl = videoUrl;
        job.taskStatus = status;
        updated++;
        await addLog(runId, 'ok', `HappyHorse: scene ${job.scene_number} render complete`);
      } else if (status === 'FAILED' || status === 'CANCELED') {
        job.status = 'Failed';
        job.taskStatus = status;
        job.error = result?.message ?? status;
        updated++;
        await addLog(runId, 'error', `HappyHorse: scene ${job.scene_number} ${status}`);
      } else {
        job.status = 'Generating Motion via Wan API';
        job.progress = Math.min(95, (job.progress ?? 10) + 8);
        job.taskStatus = status;
        updated++;
      }
    } catch (err) {
      job.error = err?.message;
    }
  }

  await saveRunData(runId, { videoJobs: jobs });
  res.json({ runId, jobs, updated });
});

// curl --location 'https://ws-jczwaix098uba7q8.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis' \
// -H 'X-DashScope-Async: enable' \
// -H 'Authorization: Bearer sk-ws-H.IIXHXD.qDdy.MEUCIHzEn7ofRiUge2mDDwhrjd91kvpNauDFWqYwGJxKVMX9AiEAwXAVojnguYHVy7IdlpFjp80PRFG8sQPujiE11kGLjpk' \
// -H 'Content-Type: application/json' \
// -d '{
// "model": "happyhorse-1.0-t2v",
// "input": {
// "prompt": "A miniature city built from cardboard and bottle caps comes to life at night. A cardboard train slowly passes through, with small lights dotting the scene and illuminating the way ahead."
// },
// "parameters": {
// "resolution": "720P",
// "ratio": "16:9",
// "duration": 5
// } 
// }'
// {"output":{"task_id":"8859b537-6a93-4c6c-93ad-1863f8ddf0a8","task_status":"PENDING"},"request_id":"62986a1f-6ecb-9afb-b9c9-f2350ad8b6d4"}

// curl -X GET 'https://ws-jczwaix098uba7q8.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/8859b537-6a93-4c6c-93ad-1863f8ddf0a8' \
// -H 'Authorization: Bearer sk-ws-H.IIXHXD.qDdy.MEUCIHzEn7ofRiUge2mDDwhrjd91kvpNauDFWqYwGJxKVMX9AiEAwXAVojnguYHVy7IdlpFjp80PRFG8sQPujiE11kGLjpk'