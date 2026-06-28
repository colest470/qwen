import { Router } from "express";
import "dotenv/config";
import { addMedia } from "../services/db.js";
import videoModels from "../config/models.js";

const editVideoRoutes = Router();

const DASHCOPE_ID = process.env.QWEN_WORKSPACE_ID
const DASHSCOPE_API_KEY = process.env.QWEN_API_KEY;

editVideoRoutes.get('/models', (_req, res) => {
  res.json({ success: true, data: videoModels });
});

function chooseEditModel(body) {
  const prompt = String(body.prompt || '').toLowerCase();
  if (body.model) return body.model;
  if (/(video edit|edit video|videoedit)/.test(prompt)) return 'wan2.7-videoedit';
  if (/(image reference|reference image|ref image|image.*reference)/.test(prompt) || (Array.isArray(body.ref_images_url) && body.ref_images_url.length > 0)) {
    return 'wan2.1-vace-plus';
  }
  if (/(reference video|r2v)/.test(prompt) || (Array.isArray(body.media) && body.media.some((m) => m.type === 'reference_video'))) {
    return 'wan2.7-r2v';
  }
  if (/(image.*video|video.*image|image to video|i2v)/.test(prompt) || (Array.isArray(body.media) && body.media.some((m) => m.type === 'first_frame'))) {
    return 'wan2.7-i2v';
  }
  return 'wan2.7-videoedit';
}

function buildEditRequest(body) {
  const model = chooseEditModel(body);
  const input = { prompt: body.prompt || '' };
  const parameters = {
    prompt_extend: true,
    watermark: true,
  };

  switch (model) {
    case 'wan2.7-videoedit':
      if (!Array.isArray(body.media) || body.media.length === 0) {
        throw new Error('media is required for wan2.7-videoedit');
      }
      input.media = body.media;
      break;
    case 'wan2.1-vace-plus':
      if (!Array.isArray(body.ref_images_url) || body.ref_images_url.length === 0) {
        throw new Error('ref_images_url is required for wan2.1-vace-plus');
      }
      input.function = 'image_reference';
      input.ref_images_url = body.ref_images_url;
      parameters.obj_or_bg = body.obj_or_bg || ['obj', 'bg'];
      parameters.size = body.size || '1280*720';
      break;
    case 'wan2.7-i2v':
      if (!Array.isArray(body.media) || body.media.length === 0) {
        throw new Error('media is required for wan2.7-i2v');
      }
      input.media = body.media;
      parameters.resolution = body.parameters?.resolution || '720P';
      break;
    case 'wan2.7-r2v':
      if (!Array.isArray(body.media) || !body.media.some((m) => m.type === 'reference_video')) {
        throw new Error('reference_video media is required for wan2.7-r2v');
      }
      input.media = body.media;
      parameters.resolution = body.parameters?.resolution || '720P';
      break;
    default:
      if (Array.isArray(body.media) && body.media.length > 0) {
        input.media = body.media;
      }
      break;
  }

  return { model, input, parameters };
}

editVideoRoutes.post('/video-jobs/edit/:id', async (req, res) => {
  try {
    const runId = req.params.id;
    const body = req.body;
    const requestBody = buildEditRequest(body);

    const dashscopeUrl = 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis';
    const apiResponse = await fetch(dashscopeUrl, {
      method: 'POST',
      headers: {
        'X-DashScope-Async': 'enable',
        Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    const data = await apiResponse.json();
    if (!apiResponse.ok) {
      return res.status(502).json({ error: 'Dashscope API request failed', details: data });
    }

    if (data?.output?.video_url) {
      addMedia(runId, 'video', data.output.video_url, `${runId}.mp4`);
    }

    return res.json(data);
  } catch (error) {
    console.error('Error editing video: ', error);
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Error editing video' });
  }
});


// let returnStatement = {
//         "request_id": "<string>",
//         "output": {
//             "task_id": "<string>",
//             "task_status": "PENDING"
//         }
//     }

const fetchVideo = async (taskId, runId) => {
  const url = `https://${DASHCOPE_ID}.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/${taskId}`;

  // We loop infinitely until it succeeds, fails, or we reach a timeout limit
  try {
    const command = `curl -X GET '${url}' \
          -H 'Authorization: Bearer ${API_KEY}'`;

    // return new Promise((resolve, reject) => {
    //   exec(command, (error, stdout, stderr) => {
    //     if (error) {
    //       console.error(`Execution error: ${error.message}`);
    //       return reject(error);
    //     }

    //     try {
    //       // Parse the stdout string into a JSON object
    //       const response = JSON.parse(stdout);

    //       // Handle API-level errors (e.g., quota issues)
    //       if (response.code) {
    //         console.error(`API Error: ${response.message}`);
    //         return reject(new Error(response.message));
    //       }

    //       console.log(`Task status: ${response.output?.task_status}`);
    //       resolve(response);
    //     } catch (e) {
    //       reject(new Error("Failed to parse API response"));
    //     }
    //   });
    // });
    const data = { // this is a placeholder do not remove it
      request_id: "9406bb55-cb23-90c4-9c29-0762443cee4a",
      output: {
        task_id: "8859b537-6a93-4c6c-93ad-1863f8ddf0a8",
        task_status: "SUCCEEDED",
        submit_time: "2026-06-10 14:31:49.715",
        scheduled_time: "2026-06-10 14:31:49.730",
        end_time: "2026-06-10 14:33:35.183",
        video_url:
          "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", // "https://dashscope-463f.oss-accelerate.aliyuncs.com/1d/34/20260610/a3e51978/86532219-metadata_video_720p_8859b537-6a93-4c6c-93ad-1863f8ddf0a8_refiner_watermark.mp4?Expires=1781159614&OSSAccessKeyId=LTAI5t6ybWkD6u9sDryNkdo6&Signature=U3juvuaU%2Bu%2BkB4Kc17Ab2Jg859U%3D",
        orig_prompt:
          "A miniature city built from cardboard and bottle caps comes to life at night. A cardboard train slowly passes through, with small lights dotting the scene and illuminating the way ahead.",
      },
      usage: {
        video_count: 1,
        duration: 5,
        SR: 720,
        output_video_duration: 5,
        input_video_duration: 0,
        ratio: "16:9",
      },
    };

    addMedia(runId, "video", data.output.video_url, `${runId}.mp4`)

    return data;
  } catch (error) {
    console.error("Error fetching video status:", error.message);
    throw error;
  }
};

export default editVideoRoutes;