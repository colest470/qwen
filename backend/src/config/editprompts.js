import "dotenv/config";
import fs from 'fs';
import https from 'https';
import http from 'http';
import { promisify } from 'util';
import stream from 'stream';

const DASHSCOPE_API_KEY = process.env.QWEN_API_KEY;

if (!DASHSCOPE_API_KEY) {
  throw new Error("QWEN_API_KEY environment variable is not set");
}

// Execute curl command and parse JSON response
async function executeCurlCommand(curlCommand) {
  try {
    const { exec } = await import('child_process');
    const execPromise = promisify(exec);
    const { stdout, stderr } = await execPromise(curlCommand);
    
    if (stderr && !stderr.includes('Warning')) {
      throw new Error(`Curl error: ${stderr}`);
    }
    
    try {
      return JSON.parse(stdout);
    } catch (parseError) {
      throw new Error(`Failed to parse JSON response: ${stdout}`);
    }
  } catch (error) {
    throw new Error(`Failed to execute curl command: ${error.message}`);
  }
}

export async function getCurl(body) {
  // Validate required fields
  if (!body.prompt && !body.input?.image_url) {
    throw new Error("Prompt or image_url is required");
  }

  // Determine the model if not explicitly provided
  const model = body.model || determineModel(body);
  
  // Build the base request body
  let requestBody = {
    model: model,
    input: {
      prompt: body.prompt || ''
    },
    parameters: {}
  };

  // Copy input if it exists (for animate models)
  if (body.input) {
    requestBody.input = { ...body.input };
    if (!requestBody.input.prompt && body.prompt) {
      requestBody.input.prompt = body.prompt;
    }
  }

  // Handle different model types
  switch (true) {
    case model.includes('t2v'):
      // Text to Video
      if (!body.parameters?.duration) {
        throw new Error("Duration is required for text-to-video models");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for text-to-video models");
      }
      if (!body.parameters?.ratio) {
        throw new Error("Ratio is required for text-to-video models");
      }
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        ratio: body.parameters.ratio,
        duration: body.parameters.duration,
        prompt_extend: body.parameters?.prompt_extend ?? true
      };
      break;

    case model.includes('i2v'):
      // Image to Video
      if (!body.input?.media && !body.input?.img_url) {
        throw new Error("media or img_url is required for image-to-video models");
      }
      if (!body.parameters?.duration) {
        throw new Error("Duration is required for image-to-video models");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for image-to-video models");
      }
      
      // Use input.media if provided, otherwise build from img_url
      if (!body.input?.media && body.input?.img_url) {
        const media = [{
          type: "first_frame",
          url: body.input.img_url
        }];
        if (body.input.audio_url) {
          media[0].audio_url = body.input.audio_url;
        }
        requestBody.input.media = media;
      }
      
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        duration: body.parameters.duration,
        prompt_extend: body.parameters?.prompt_extend ?? true,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    case model.includes('r2v'):
      // Reference Video to Video
      if (!body.input?.media || body.input.media.length === 0) {
        throw new Error("media is required for reference video models");
      }
      if (!body.parameters?.duration) {
        throw new Error("Duration is required for reference video models");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for reference video models");
      }
      if (!body.parameters?.ratio) {
        throw new Error("Ratio is required for reference video models");
      }
      
      requestBody.input.media = body.input.media;
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        ratio: body.parameters.ratio,
        duration: body.parameters.duration,
        prompt_extend: body.parameters?.prompt_extend ?? false,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    case model.includes('videoedit'):
      // Video Editing
      if (!body.input?.media || body.input.media.length === 0) {
        throw new Error("media is required for video editing models");
      }
      if (!body.input.media.some(m => m.type === 'video')) {
        throw new Error("video media type is required for video editing models");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for video editing models");
      }
      
      requestBody.input.media = body.input.media;
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        prompt_extend: body.parameters?.prompt_extend ?? true,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    case model.includes('animate-move'):
    case model.includes('animate-mix'):
      // Image to Animation
      if (!body.input?.image_url) {
        throw new Error("image_url is required for animation models");
      }
      if (!body.input?.video_url) {
        throw new Error("video_url is required for animation models");
      }
      
      requestBody.input = {
        image_url: body.input.image_url,
        video_url: body.input.video_url,
        watermark: body.parameters?.watermark ?? true
      };
      requestBody.parameters = {
        mode: body.parameters?.mode || 'wan-std'
      };
      break;

    default:
      throw new Error(`Unsupported model: ${model}`);
  }

  // Determine which API endpoint to use
  let apiEndpoint = 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis';
  if (model.includes('animate-move') || model.includes('animate-mix')) {
    apiEndpoint = 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/image2video/video-synthesis';
  }

  // Build the curl command
  const jsonString = JSON.stringify(requestBody);
  const escapedJson = jsonString.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  
  const curlCommand = `curl --location '${apiEndpoint}' \\
  -H 'X-DashScope-Async: enable' \\
  -H "Authorization: Bearer ${DASHSCOPE_API_KEY}" \\
  -H 'Content-Type: application/json' \\
  -d '${escapedJson}'`;

  return curlCommand;
}

// Helper function to determine model based on body properties
function determineModel(body) {
  const prompt = (body.prompt || '').toLowerCase();

  // Check for animation models first
  if (body.input?.image_url && body.input?.video_url) {
    if (body.model?.includes('animate-move')) return body.model;
    if (body.model?.includes('animate-mix')) return body.model;
    if (/(animate.*move)/.test(prompt) || body.model?.includes('animate')) {
      return 'wan2.2-animate-move';
    }
    if (/(animate.*mix)/.test(prompt)) {
      return 'wan2.2-animate-mix';
    }
  }

  if (/(video edit|edit video|videoedit)/.test(prompt)) {
    return 'happyhorse-1.0-video-edit';
  }

  if (body.input?.media && body.input.media.some(m => m.type === 'reference_video')) {
    return 'happyhorse-1.1-r2v';
  }
  if (/reference video|r2v/.test(prompt)) {
    return 'happyhorse-1.1-r2v';
  }

  if (body.input?.media && body.input.media.some(m => m.type === 'video')) {
    return 'happyhorse-1.0-video-edit';
  }

  if (body.input?.media || body.input?.img_url) {
    if (/(image.*video|video.*image|image to video|i2v)/.test(prompt)) {
      return 'happyhorse-1.1-i2v';
    }
    return 'happyhorse-1.1-i2v';
  }

  // Default to text to video
  return 'happyhorse-1.1-t2v';
}

// Function to get task status and video URL using curl
export async function getTaskStatus(taskId) {
  if (!taskId) {
    throw new Error("Task ID is required");
  }
  
  const curlCommand = `curl -X GET https://dashscope-intl.aliyuncs.com/api/v1/tasks/${taskId} \\
  --header "Authorization: Bearer ${DASHSCOPE_API_KEY}"`;
  
  const result = await executeCurlCommand(curlCommand);
  return result;
}

// Function to poll task status until completion
export async function pollTaskStatus(
  taskId, 
  interval = 5000, 
  maxAttempts = 120
) {
  let attempts = 0;
  
  while (attempts < maxAttempts) {
    const status = await getTaskStatus(taskId);
    
    if (status.output.task_status === 'SUCCEEDED') {
      return status;
    }
    
    if (status.output.task_status === 'FAILED') {
      throw new Error(`Task failed: ${status.output.message || 'Unknown error'}`);
    }
    
    await new Promise(resolve => setTimeout(resolve, interval));
    attempts++;
  }
  
  throw new Error(`Task ${taskId} did not complete within the maximum attempts`);
}

// Function to download video from URL
export async function downloadVideo(videoUrl, outputPath) {
  if (!videoUrl) {
    throw new Error("Video URL is required");
  }
  
  if (!outputPath) {
    throw new Error("Output path is required");
  }

  const pipeline = promisify(stream.pipeline);
  
  return new Promise((resolve, reject) => {
    const protocol = videoUrl.startsWith('https') ? https : http;
    
    protocol.get(videoUrl, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download video: ${response.statusCode} ${response.statusMessage}`));
        return;
      }
      
      const fileStream = fs.createWriteStream(outputPath);
      
      pipeline(response, fileStream)
        .then(() => resolve())
        .catch(reject);
    }).on('error', reject);
  });
}

// Main function to generate video and download it using curl
export async function generateAndDownloadVideo(
  body,
  outputPath,
  options = {}
) {
  const curlCommand = await getCurl(body);
  console.log('Executing curl command to create task...');
  
  const result = await executeCurlCommand(curlCommand);
  
  const taskId = result.output?.task_id;
  
  if (!taskId) {
    throw new Error('No task ID returned from API');
  }

  console.log(`Task created with ID: ${taskId}`);

  const taskStatus = await pollTaskStatus(
    taskId, 
    options?.pollInterval || 5000, 
    options?.maxAttempts || 120
  );

  if (!taskStatus.output.video_url) {
    throw new Error('No video URL in task response');
  }

  console.log(`Video generated successfully: ${taskStatus.output.video_url}`);

  console.log(`Downloading video to: ${outputPath}`);
  await downloadVideo(taskStatus.output.video_url, outputPath);
  console.log('Video downloaded successfully!');

  return {
    taskId: taskId,
    videoUrl: taskStatus.output.video_url,
    outputPath: outputPath
  };
}

export function getStatusCurl(taskId) {
  if (!taskId) {
    throw new Error("Task ID is required");
  }
  
  return `curl -X GET https://dashscope-intl.aliyuncs.com/api/v1/tasks/${taskId} \\
  --header "Authorization: Bearer ${DASHSCOPE_API_KEY}"`;
}

// Helper functions for common use cases
export function createTextToVideoRequest(
  prompt, 
  resolution = '720P', 
  ratio = '16:9', 
  duration = 5,
  promptExtend = true
) {
  return {
    model: 'happyhorse-1.1-t2v',
    prompt: prompt,
    parameters: {
      resolution: resolution,
      ratio: ratio,
      duration: duration,
      prompt_extend: promptExtend
    }
  };
}

export function createImageToVideoRequest(
  prompt, 
  imageUrl, 
  resolution = '720P', 
  duration = 5,
  options = {}
) {
  const media = [
    {
      type: "first_frame",
      url: imageUrl
    }
  ];
  
  if (options?.audioUrl) {
    media[0].audio_url = options.audioUrl;
  }
  
  if (options?.lastFrameUrl) {
    media.push({
      type: "last_frame",
      url: options.lastFrameUrl
    });
  }
  
  return {
    model: 'happyhorse-1.1-i2v',
    prompt: prompt,
    input: { media },
    parameters: {
      resolution: resolution,
      duration: duration,
      prompt_extend: options?.promptExtend ?? true,
      watermark: options?.watermark ?? true
    }
  };
}

export function createVideoEditRequest(
  prompt, 
  videoUrl, 
  resolution = '720P',
  options = {}
) {
  const media = [
    {
      type: "video",
      url: videoUrl
    }
  ];
  
  if (options?.referenceImage) {
    media.push({
      type: "reference_image",
      url: options.referenceImage
    });
  }
  
  return {
    model: 'happyhorse-1.0-video-edit',
    prompt: prompt,
    input: { media },
    parameters: {
      resolution: resolution,
      prompt_extend: options?.promptExtend ?? true,
      watermark: options?.watermark ?? true
    }
  };
}

export function createReferenceVideoRequest(
  prompt, 
  referenceImages = [],
  resolution = '720P',
  ratio = '16:9',
  duration = 5,
  options = {}
) {
  const media = referenceImages.map(url => ({
    type: "reference_image",
    url: url
  }));
  
  return {
    model: 'happyhorse-1.1-r2v',
    prompt: prompt,
    input: { media },
    parameters: {
      resolution: resolution,
      ratio: ratio,
      duration: duration,
      prompt_extend: options?.promptExtend ?? false,
      watermark: options?.watermark ?? true
    }
  };
}

export function createAnimateMoveRequest(
  imageUrl,
  videoUrl,
  mode = 'wan-std',
  watermark = true
) {
  return {
    model: 'wan2.2-animate-move',
    input: {
      image_url: imageUrl,
      video_url: videoUrl,
      watermark: watermark
    },
    parameters: {
      mode: mode
    }
  };
}

export function createAnimateMixRequest(
  imageUrl,
  videoUrl,
  mode = 'wan-std',
  watermark = true
) {
  return {
    model: 'wan2.2-animate-mix',
    input: {
      image_url: imageUrl,
      video_url: videoUrl,
      watermark: watermark
    },
    parameters: {
      mode: mode
    }
  };
}