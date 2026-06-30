import { Router } from "express";
import "dotenv/config";
import { exec } from 'child_process';
import { promisify } from 'util';
import { addMedia } from "../services/db.js";

const editVideoRoutes = Router();
const execPromise = promisify(exec);

const DASHCOPE_ID = process.env.QWEN_WORKSPACE_ID;
const DASHSCOPE_API_KEY = process.env.QWEN_API_KEY;

const videoModels = [
  { id: 'happyhorse-1.1-t2v', name: 'HappyHorse T2V', use: 'Text to Video' },
  { id: 'happyhorse-1.1-i2v', name: 'HappyHorse I2V', use: 'Image to Video' },
  { id: 'happyhorse-1.1-r2v', name: 'HappyHorse R2V', use: 'Reference Video to Video' },
  { id: 'happyhorse-1.0-video-edit', name: 'HappyHorse Video Edit', use: 'Video Editing' },
  { id: 'wan2.2-animate-move', name: 'Animate Move', use: 'Image to Animation' },
  { id: 'wan2.2-animate-mix', name: 'Animate Mix', use: 'Animation Mix' },
];

editVideoRoutes.get('/models', (_req, res) => {
  res.json({ success: true, data: videoModels });
});

function chooseEditModel(body) {
  const prompt = String(body.prompt || '').toLowerCase();
  
  if (body.model) return body.model;
  
  if (/(animate.*move|animate-move)/.test(prompt) || body.model?.includes('animate-move')) {
    return 'wan2.2-animate-move';
  }
  if (/(animate.*mix|animate-mix)/.test(prompt) || body.model?.includes('animate-mix')) {
    return 'wan2.2-animate-mix';
  }
  if (/(video edit|edit video|videoedit)/.test(prompt) || 
      (Array.isArray(body.media) && body.media.some((m) => m.type === 'video'))) {
    return 'happyhorse-1.0-video-edit';
  }
  if (/(image reference|reference image|ref image|image.*reference)/.test(prompt) || 
      (Array.isArray(body.ref_images_url) && body.ref_images_url.length > 0)) {
    return 'wan2.1-vace-plus';
  }
  if (/(reference video|r2v)/.test(prompt) || 
      (Array.isArray(body.media) && body.media.some((m) => m.type === 'reference_video'))) {
    return 'happyhorse-1.1-r2v';
  }
  if (/(image.*video|video.*image|image to video|i2v)/.test(prompt) || 
      (Array.isArray(body.media) && body.media.some((m) => m.type === 'first_frame')) ||
      body.img_url) {
    return 'happyhorse-1.1-i2v';
  }
  
  return 'happyhorse-1.1-t2v';
}

function getEndpointForModel(model) {
  if (model?.includes('animate-move') || model?.includes('animate-mix')) {
    return 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/image2video/video-synthesis';
  }
  return 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis';
}

function buildEditRequest(body) {
  const model = chooseEditModel(body);
  const prompt = body.prompt || '';
  
  const requestBody = {
    model: model,
    input: {
      prompt: prompt
    },
    parameters: {}
  };

  switch (model) {
    case 'happyhorse-1.1-t2v':
      requestBody.parameters = {
        resolution: body.parameters?.resolution || '720P',
        ratio: body.parameters?.ratio || '16:9',
        duration: body.parameters?.duration || 5,
        prompt_extend: body.parameters?.prompt_extend ?? true
      };
      break;

    case 'happyhorse-1.1-i2v':
      const mediaArray = [];
      
      if (Array.isArray(body.media) && body.media.length > 0) {
        mediaArray.push(...body.media);
      } 
      else if (body.img_url) {
        const mediaItem = {
          type: 'first_frame',
          url: body.img_url
        };
        if (body.audio_url) {
          mediaItem.audio_url = body.audio_url;
        }
        mediaArray.push(mediaItem);
      }
      else if (Array.isArray(body.ref_images_url) && body.ref_images_url.length > 0) {
        const mediaItem = {
          type: 'first_frame',
          url: body.ref_images_url[0]
        };
        if (body.audio_url) {
          mediaItem.audio_url = body.audio_url;
        }
        mediaArray.push(mediaItem);
        
        for (let i = 1; i < body.ref_images_url.length; i++) {
          mediaArray.push({
            type: 'reference_image',
            url: body.ref_images_url[i]
          });
        }
      }
      
      if (mediaArray.length === 0) {
        throw new Error('media, img_url, or ref_images_url is required for i2v');
      }
      
      requestBody.input.media = mediaArray;
      requestBody.parameters = {
        resolution: body.parameters?.resolution || '720P',
        duration: body.parameters?.duration || 5,
        prompt_extend: body.parameters?.prompt_extend ?? true,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    case 'happyhorse-1.1-r2v':
      const r2vMedia = [];
      
      if (Array.isArray(body.media) && body.media.length > 0) {
        r2vMedia.push(...body.media);
      }
      
      if (Array.isArray(body.ref_images_url) && body.ref_images_url.length > 0) {
        body.ref_images_url.forEach(url => {
          r2vMedia.push({
            type: 'reference_image',
            url: url
          });
        });
      }
      
      if (r2vMedia.length === 0) {
        throw new Error('media or ref_images_url is required for r2v');
      }
      
      requestBody.input.media = r2vMedia;
      requestBody.parameters = {
        resolution: body.parameters?.resolution || '720P',
        ratio: body.parameters?.ratio || '16:9',
        duration: body.parameters?.duration || 5,
        prompt_extend: body.parameters?.prompt_extend ?? false,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    case 'happyhorse-1.0-video-edit':
      const editMedia = [];
      
      if (Array.isArray(body.media) && body.media.length > 0) {
        editMedia.push(...body.media);
      } else if (body.video_url) {
        editMedia.push({
          type: 'video',
          url: body.video_url
        });
      }
      
      if (Array.isArray(body.ref_images_url) && body.ref_images_url.length > 0) {
        body.ref_images_url.forEach(url => {
          editMedia.push({
            type: 'reference_image',
            url: url
          });
        });
      }
      
      if (editMedia.length === 0) {
        throw new Error('media or video_url is required for video editing');
      }
      
      requestBody.input.media = editMedia;
      requestBody.parameters = {
        resolution: body.parameters?.resolution || '720P',
        prompt_extend: body.parameters?.prompt_extend ?? true,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    case 'wan2.2-animate-move':
    case 'wan2.2-animate-mix':
      const imageUrl = body.img_url || (Array.isArray(body.ref_images_url) && body.ref_images_url[0]);
      const videoUrl = body.video_url || (Array.isArray(body.media) && body.media.length > 0 ? body.media[0].url : null);
      
      if (!imageUrl) {
        throw new Error('img_url or ref_images_url is required for animation');
      }
      if (!videoUrl) {
        throw new Error('video_url or media is required for animation');
      }
      
      requestBody.input = {
        image_url: imageUrl,
        video_url: videoUrl,
        watermark: body.parameters?.watermark ?? true
      };
      requestBody.parameters = {
        mode: body.parameters?.mode || 'wan-std'
      };
      break;

    case 'wan2.1-vace-plus':
      if (!Array.isArray(body.ref_images_url) || body.ref_images_url.length === 0) {
        throw new Error('ref_images_url is required for wan2.1-vace-plus');
      }
      requestBody.input.function = 'image_reference';
      requestBody.input.ref_images_url = body.ref_images_url;
      requestBody.parameters = {
        prompt_extend: body.parameters?.prompt_extend ?? true,
        obj_or_bg: body.parameters?.obj_or_bg || ['obj', 'bg'],
        size: body.parameters?.size || '1280*720'
      };
      break;

    default:
      throw new Error(`Unsupported model: ${model}`);
  }

  return requestBody;
}

async function executeCurlCommand(curlCommand) {
  try {
    console.log(`Executing curl command...`);
    const { stdout, stderr } = await execPromise(curlCommand);
    
    if (stderr && !stderr.includes('Warning')) {
      console.error(`Curl stderr: ${stderr}`);
      throw new Error(`Curl error: ${stderr}`);
    }
    
    try {
      return JSON.parse(stdout);
    } catch (parseError) {
      console.error(`Failed to parse JSON: ${stdout}`);
      throw new Error(`Failed to parse JSON response: ${stdout}`);
    }
  } catch (error) {
    console.error(`Curl execution failed: ${error.message}`);
    throw new Error(`Failed to execute curl command: ${error.message}`);
  }
}

async function pollTaskStatus(taskId, runId, maxAttempts = 120, interval = 5000) {
  console.log(`Polling task ${taskId} for run ${runId}...`);
  
  const url = `https://${DASHCOPE_ID}.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/${taskId}`;
  
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const curlCommand = `curl -X GET '${url}' \
        -H 'Authorization: Bearer ${DASHSCOPE_API_KEY}' \
        -H 'Content-Type: application/json'`;
      
      const data = await executeCurlCommand(curlCommand);
      
      // Check for API errors
      if (data.code) {
        console.error(`API Error: ${data.message}`);
        throw new Error(data.message);
      }

      const status = data.output?.task_status;
      console.log(`Task ${taskId} status: ${status} (attempt ${attempt + 1}/${maxAttempts})`);

      if (status === 'SUCCEEDED') {
        if (data.output?.video_url) {
          console.log(`Task completed! Video URL: ${data.output.video_url}`);
          await addMedia(runId, 'video', data.output.video_url, `${runId}.mp4`);
          return data;
        } else {
          throw new Error('Task succeeded but no video URL returned');
        }
      } else if (status === 'FAILED') {
        const errorMsg = data.output?.message || 'Unknown error';
        console.error(`Task failed: ${errorMsg}`);
        throw new Error(`Task failed: ${errorMsg}`);
      } else if (status === 'PENDING' || status === 'RUNNING') {
        await new Promise(resolve => setTimeout(resolve, interval));
        continue;
      } else {
        console.warn(`Unknown task status: ${status}`);
        await new Promise(resolve => setTimeout(resolve, interval));
        continue;
      }
    } catch (error) {
      console.error(`Polling error at attempt ${attempt + 1}:`, error.message);
      if (attempt === maxAttempts - 1) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, interval));
    }
  }

  throw new Error(`Task ${taskId} did not complete within ${maxAttempts} attempts`);
}

editVideoRoutes.post('/video-jobs/edit/:id', async (req, res) => {
  try {
    const runId = req.params.id;
    const body = req.body;
    
    console.log(`Editing video job ${runId}`);
    console.log(`Request body:`, JSON.stringify(body, null, 2));

    const requestBody = buildEditRequest(body);
    console.log(`Sending to Dashscope:`, JSON.stringify(requestBody, null, 2));

    const dashscopeUrl = getEndpointForModel(requestBody.model);
    console.log(`Endpoint: ${dashscopeUrl}`);

    const jsonString = JSON.stringify(requestBody);
    const escapedJson = jsonString.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    
    const curlCommand = `curl --location '${dashscopeUrl}' \
      -H 'X-DashScope-Async: enable' \
      -H "Authorization: Bearer ${DASHSCOPE_API_KEY}" \
      -H 'Content-Type: application/json' \
      -d '${escapedJson}'`;

    const data = await executeCurlCommand(curlCommand);
    console.log(`Dashscope response:`, JSON.stringify(data, null, 2));

    
    const taskId = data.output?.task_id;
    
    if (!taskId) {
      console.error('No task ID returned from Dashscope');
      return res.status(500).json({
        error: 'No task ID returned from API',
        details: data
      });
    }

    console.log(`Task created with ID: ${taskId}`);

    
    if (data.output?.video_url) {
      console.log(`Video URL returned immediately: ${data.output.video_url}`);
      await addMedia(runId, 'video', data.output.video_url, `${runId}.mp4`);
      return res.json(data);
    }

    
    return res.json({
      ...data,
      message: 'Task submitted successfully. Poll /api/tasks/:taskId for status.'
    });

  } catch (error) {
    console.error('Error editing video:', error);
    return res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Error editing video' 
    });
  }
});

editVideoRoutes.get('/tasks/:taskId', async (req, res) => {
  try {
    const { taskId } = req.params;
    
    if (!taskId) {
      return res.status(400).json({ error: 'Task ID is required' });
    }

    const url = `https://${DASHCOPE_ID}.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/${taskId}`;
    
    const curlCommand = `curl -X GET '${url}' \
      -H 'Authorization: Bearer ${DASHSCOPE_API_KEY}' \
      -H 'Content-Type: application/json'`;

    const data = await executeCurlCommand(curlCommand);
    
    
    if (data.output?.task_status === 'SUCCEEDED' && data.output?.video_url) {
      console.log(`Task ${taskId} completed with video: ${data.output.video_url}`);
    }

    return res.json(data);
  } catch (error) {
    console.error('Error fetching task status:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Error fetching task status'
    });
  }
});

editVideoRoutes.post('/tasks/:taskId/wait', async (req, res) => {
  try {
    const { taskId } = req.params;
    const { runId, maxAttempts = 120, interval = 5000 } = req.body;
    
    if (!taskId) {
      return res.status(400).json({ error: 'Task ID is required' });
    }

    if (!runId) {
      return res.status(400).json({ error: 'Run ID is required' });
    }

    console.log(`⏳ Waiting for task ${taskId} to complete...`);
    const result = await pollTaskStatus(taskId, runId, maxAttempts, interval);
    
    return res.json(result);
  } catch (error) {
    console.error('Error waiting for task:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Error waiting for task'
    });
  }
});

editVideoRoutes.post('/video-jobs/edit/batch', async (req, res) => {
  try {
    const { jobs } = req.body;
    
    if (!jobs || !Array.isArray(jobs) || jobs.length === 0) {
      return res.status(400).json({ error: 'Jobs array is required' });
    }

    console.log(`Processing ${jobs.length} batch jobs...`);

    const results = await Promise.allSettled(
      jobs.map(async (job, index) => {
        try {
          const runId = job.runId || `batch-${Date.now()}-${index}`;
          const requestBody = buildEditRequest(job);
          const dashscopeUrl = getEndpointForModel(requestBody.model);

          const jsonString = JSON.stringify(requestBody);
          const escapedJson = jsonString.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
          
          const curlCommand = `curl --location '${dashscopeUrl}' \
            -H 'X-DashScope-Async: enable' \
            -H "Authorization: Bearer ${DASHSCOPE_API_KEY}" \
            -H 'Content-Type: application/json' \
            -d '${escapedJson}'`;

          const data = await executeCurlCommand(curlCommand);

          if (data.code) {
            throw new Error(`API Error: ${data.message}`);
          }

          return {
            index,
            runId,
            success: true,
            taskId: data.output?.task_id,
            data
          };
        } catch (error) {
          return {
            index,
            success: false,
            error: error.message
          };
        }
      })
    );

    const summary = results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        return {
          index,
          success: false,
          error: result.reason?.message || 'Unknown error'
        };
      }
    });

    console.log(`Batch results: ${summary.filter(r => r.success).length}/${jobs.length} succeeded`);

    return res.json({
      message: `Processed ${jobs.length} jobs`,
      results: summary
    });
  } catch (error) {
    console.error('Batch processing error:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Batch processing failed'
    });
  }
});

editVideoRoutes.post('/tasks/debug/curl', async (req, res) => {
  try {
    const body = req.body;
    const requestBody = buildEditRequest(body);
    const dashscopeUrl = getEndpointForModel(requestBody.model);

    const jsonString = JSON.stringify(requestBody);
    const escapedJson = jsonString.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    
    const curlCommand = `curl --location '${dashscopeUrl}' \
      -H 'X-DashScope-Async: enable' \
      -H "Authorization: Bearer ${DASHSCOPE_API_KEY}" \
      -H 'Content-Type: application/json' \
      -d '${escapedJson}'`;

    return res.json({
      curlCommand,
      requestBody,
      endpoint: dashscopeUrl
    });
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Error generating curl command'
    });
  }
});

export default editVideoRoutes;