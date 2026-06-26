import "dotenv/config";
import fs from 'fs';
import https from 'https';
import http from 'http';
import { promisify } from 'util';
import stream from 'stream';

const DASHSCOPE_API_KEY = process.env.QWEN_API_KEY

if (!DASHSCOPE_API_KEY) {
  throw new Error("QWEN_API_KEY environment variable is not set");
}

// Define types for the request body
interface VideoGenerationBody {
  model?: string;
  prompt?: string;
  media?: Array<{
    type: string;
    url: string;
    reference_voice?: string;
  }>;
  parameters?: {
    resolution?: string;
    ratio?: string;
    duration?: number;
    prompt_extend?: boolean;
    watermark?: boolean;
    obj_or_bg?: string[];
    size?: string;
  };
  // For image reference
  ref_images_url?: string[];
  // For i2v
  img_url?: string;
  audio_url?: string;
  // For vace-plus
  function?: string;
}

// Define response types
interface TaskResponse {
  request_id: string;
  output: {
    task_id: string;
    task_status: 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
    video_url?: string;
    message?: string;
    code?: string;
  };
}

export async function getCurl(body: VideoGenerationBody): Promise<string> {
  // Validate required fields
  if (!body.prompt) {
    throw new Error("Prompt is required");
  }

  // Determine the model if not explicitly provided
  const model = body.model || determineModel(body);
  
  // Build the base request body
  let requestBody: any = {
    model: model,
    input: {
      prompt: body.prompt
    },
    parameters: {}
  };

  // Handle different model types
  switch (model) {
    case 'wan2.7-t2v':
      // Text to Video - validate required parameters
      if (!body.parameters?.duration) {
        throw new Error("Duration is required for wan2.7-t2v");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for wan2.7-t2v");
      }
      if (!body.parameters?.ratio) {
        throw new Error("Ratio is required for wan2.7-t2v");
      }
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        ratio: body.parameters.ratio,
        duration: body.parameters.duration,
        prompt_extend: body.parameters?.prompt_extend ?? true
      };
      break;

    case 'wan2.1-vace-plus':
      // Image Reference - validate required parameters
      if (!body.ref_images_url || body.ref_images_url.length === 0) {
        throw new Error("ref_images_url is required for wan2.1-vace-plus");
      }
      if (!body.parameters?.obj_or_bg || body.parameters.obj_or_bg.length === 0) {
        throw new Error("obj_or_bg is required for wan2.1-vace-plus");
      }
      if (!body.parameters?.size) {
        throw new Error("size is required for wan2.1-vace-plus");
      }
      
      requestBody.input.function = "image_reference";
      requestBody.input.ref_images_url = body.ref_images_url;
      requestBody.parameters = {
        prompt_extend: body.parameters?.prompt_extend ?? true,
        obj_or_bg: body.parameters.obj_or_bg,
        size: body.parameters.size
      };
      break;

    case 'wan2.7-i2v':
      // Image to Video - validate required parameters
      if (!body.media || body.media.length === 0) {
        if (!body.img_url) {
          throw new Error("Either media or img_url is required for wan2.7-i2v");
        }
      }
      if (!body.parameters?.duration) {
        throw new Error("Duration is required for wan2.7-i2v");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for wan2.7-i2v");
      }
      
      if (body.media && body.media.length > 0) {
        requestBody.input.media = body.media;
      } else if (body.img_url) {
        requestBody.input.media = [
          {
            type: "first_frame",
            url: body.img_url
          }
        ];
        if (body.audio_url) {
          requestBody.input.media[0].audio_url = body.audio_url;
        }
      }
      
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        duration: body.parameters.duration,
        prompt_extend: body.parameters?.prompt_extend ?? true,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    case 'wan2.5-i2v-preview':
      // Image to Video with audio - validate required parameters
      if (!body.media || body.media.length === 0) {
        if (!body.img_url) {
          throw new Error("Either media or img_url is required for wan2.5-i2v-preview");
        }
      }
      if (!body.parameters?.duration) {
        throw new Error("Duration is required for wan2.5-i2v-preview");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for wan2.5-i2v-preview");
      }
      
      if (body.media && body.media.length > 0) {
        requestBody.input.media = body.media;
      } else if (body.img_url) {
        requestBody.input.media = [
          {
            type: "first_frame",
            url: body.img_url
          }
        ];
        if (body.audio_url) {
          requestBody.input.media[0].audio_url = body.audio_url;
        }
      }
      
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        duration: body.parameters.duration,
        prompt_extend: body.parameters?.prompt_extend ?? true
      };
      break;

    case 'wan2.7-r2v':
      // Reference Video to Video - validate required parameters
      if (!body.media || body.media.length === 0) {
        throw new Error("media is required for wan2.7-r2v");
      }
      if (!body.media.some(m => m.type === 'reference_video')) {
        throw new Error("reference_video media type is required for wan2.7-r2v");
      }
      if (!body.parameters?.duration) {
        throw new Error("Duration is required for wan2.7-r2v");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for wan2.7-r2v");
      }
      if (!body.parameters?.ratio) {
        throw new Error("Ratio is required for wan2.7-r2v");
      }
      
      requestBody.input.media = body.media;
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        ratio: body.parameters.ratio,
        duration: body.parameters.duration,
        prompt_extend: body.parameters?.prompt_extend ?? false,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    case 'wan2.7-videoedit':
      // Video Editing - validate required parameters
      if (!body.media || body.media.length === 0) {
        throw new Error("media is required for wan2.7-videoedit");
      }
      if (!body.media.some(m => m.type === 'video')) {
        throw new Error("video media type is required for wan2.7-videoedit");
      }
      if (!body.parameters?.resolution) {
        throw new Error("Resolution is required for wan2.7-videoedit");
      }
      
      requestBody.input.media = body.media;
      requestBody.parameters = {
        resolution: body.parameters.resolution,
        prompt_extend: body.parameters?.prompt_extend ?? true,
        watermark: body.parameters?.watermark ?? true
      };
      break;

    default:
      throw new Error(`Unsupported model: ${model}`);
  }

  // Build the curl command
  const jsonString = JSON.stringify(requestBody);
  const escapedJson = jsonString.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  
  const curlCommand = `curl --location 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis' \\
  -H 'X-DashScope-Async: enable' \\
  -H "Authorization: Bearer ${DASHSCOPE_API_KEY}" \\
  -H 'Content-Type: application/json' \\
  -d '${escapedJson}'`;

  return curlCommand;
}

// Helper function to determine model based on body properties
function determineModel(body: VideoGenerationBody): string {
  if (body.function === 'image_reference' || body.ref_images_url) {
    return 'wan2.1-vace-plus';
  }
  if (body.media && body.media.some(m => m.type === 'reference_video')) {
    return 'wan2.7-r2v';
  }
  if (body.media && body.media.some(m => m.type === 'video')) {
    return 'wan2.7-videoedit';
  }
  if (body.img_url || (body.media && body.media.some(m => m.type === 'first_frame'))) {
    return 'wan2.7-i2v';
  }
  // Default to text to video
  return 'wan2.7-t2v';
}

// Function to get task status and video URL
export async function getTaskStatus(taskId: string): Promise<TaskResponse> {
  if (!taskId) {
    throw new Error("Task ID is required");
  }
  
  const url = `https://dashscope-intl.aliyuncs.com/api/v1/tasks/${taskId}`;
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${DASHSCOPE_API_KEY}`
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to get task status: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data as TaskResponse;
}

// Function to poll task status until completion
export async function pollTaskStatus(
  taskId: string, 
  interval: number = 5000, 
  maxAttempts: number = 120
): Promise<TaskResponse> {
  let attempts = 0;
  
  while (attempts < maxAttempts) {
    const status = await getTaskStatus(taskId);
    
    if (status.output.task_status === 'SUCCEEDED') {
      return status;
    }
    
    if (status.output.task_status === 'FAILED') {
      throw new Error(`Task failed: ${status.output.message || 'Unknown error'}`);
    }
    
    // Wait before checking again
    await new Promise(resolve => setTimeout(resolve, interval));
    attempts++;
  }
  
  throw new Error(`Task ${taskId} did not complete within the maximum attempts`);
}

// Function to download video from URL
export async function downloadVideo(videoUrl: string, outputPath: string): Promise<void> {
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

// Main function to generate video and download it
export async function generateAndDownloadVideo(
  body: VideoGenerationBody,
  outputPath: string,
  options?: {
    pollInterval?: number;
    maxAttempts?: number;
  }
): Promise<{ taskId: string; videoUrl: string; outputPath: string }> {
  // Step 1: Create task and get task ID
  const curlCommand = await getCurl(body);
  
  // Execute the curl command using fetch instead
  const requestBody = JSON.parse(curlCommand.match(/-d '([^']*)'/)?.[1] || '{}');
  
  const createResponse = await fetch('https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis', {
    method: 'POST',
    headers: {
      'X-DashScope-Async': 'enable',
      'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody)
  });

  if (!createResponse.ok) {
    throw new Error(`Failed to create task: ${createResponse.status} ${createResponse.statusText}`);
  }

  const createData = await createResponse.json();
  const taskId = createData.output?.task_id;
  
  if (!taskId) {
    throw new Error('No task ID returned from API');
  }

  console.log(`Task created with ID: ${taskId}`);

  // Step 2: Poll for task completion
  const taskStatus = await pollTaskStatus(
    taskId, 
    options?.pollInterval || 5000, 
    options?.maxAttempts || 120
  );

  if (!taskStatus.output.video_url) {
    throw new Error('No video URL in task response');
  }

  console.log(`Video generated successfully: ${taskStatus.output.video_url}`);

  // Step 3: Download the video
  console.log(`Downloading video to: ${outputPath}`);
  await downloadVideo(taskStatus.output.video_url, outputPath);
  console.log('Video downloaded successfully!');

  return {
    taskId: taskId,
    videoUrl: taskStatus.output.video_url,
    outputPath: outputPath
  };
}

// Helper function to get status curl command (for manual use)
export function getStatusCurl(taskId: string): string {
  if (!taskId) {
    throw new Error("Task ID is required");
  }
  
  return `curl -X GET https://dashscope-intl.aliyuncs.com/api/v1/tasks/${taskId} \\
  --header "Authorization: Bearer ${DASHSCOPE_API_KEY}"`;
}

// Helper functions for common use cases - all parameters are now required
export function createTextToVideoRequest(
  prompt: string, 
  resolution: string, 
  ratio: string, 
  duration: number,
  promptExtend: boolean = true
): VideoGenerationBody {
  return {
    model: 'wan2.7-t2v',
    prompt: prompt,
    parameters: {
      resolution: resolution,
      ratio: ratio,
      duration: duration,
      prompt_extend: promptExtend
    }
  };
}

export function createImageReferenceRequest(
  prompt: string, 
  imageUrls: string[], 
  obj_or_bg: string[], 
  size: string,
  promptExtend: boolean = true
): VideoGenerationBody {
  return {
    model: 'wan2.1-vace-plus',
    prompt: prompt,
    function: 'image_reference',
    ref_images_url: imageUrls,
    parameters: {
      obj_or_bg: obj_or_bg,
      size: size,
      prompt_extend: promptExtend
    }
  };
}

export function createImageToVideoRequest(
  prompt: string, 
  imageUrl: string, 
  resolution: string, 
  duration: number,
  options?: {
    promptExtend?: boolean;
    audioUrl?: string;
    lastFrameUrl?: string;
    watermark?: boolean;
  }
): VideoGenerationBody {
  const media: Array<{type: string; url: string; audio_url?: string}> = [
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
    model: 'wan2.7-i2v',
    prompt: prompt,
    media: media,
    parameters: {
      resolution: resolution,
      duration: duration,
      prompt_extend: options?.promptExtend ?? true,
      watermark: options?.watermark ?? true
    }
  };
}

export function createVideoEditRequest(
  prompt: string, 
  videoUrl: string, 
  resolution: string,
  options?: {
    promptExtend?: boolean;
    watermark?: boolean;
    referenceImage?: string;
  }
): VideoGenerationBody {
  const media: Array<{type: string; url: string}> = [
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
    model: 'wan2.7-videoedit',
    prompt: prompt,
    media: media,
    parameters: {
      resolution: resolution,
      prompt_extend: options?.promptExtend ?? true,
      watermark: options?.watermark ?? true
    }
  };
}

export function createReferenceVideoRequest(
  prompt: string, 
  referenceVideoUrl: string, 
  referenceVoiceUrl: string, 
  resolution: string,
  ratio: string,
  duration: number,
  images?: Array<{url: string, voiceUrl?: string}>,
  options?: {
    promptExtend?: boolean;
    watermark?: boolean;
  }
): VideoGenerationBody {
  const media: any[] = [
    {
      type: "reference_video",
      url: referenceVideoUrl,
      reference_voice: referenceVoiceUrl
    }
  ];
  
  if (images) {
    images.forEach(img => {
      const mediaItem: any = {
        type: "reference_image",
        url: img.url
      };
      if (img.voiceUrl) {
        mediaItem.reference_voice = img.voiceUrl;
      }
      media.push(mediaItem);
    });
  }
  
  return {
    model: 'wan2.7-r2v',
    prompt: prompt,
    media: media,
    parameters: {
      resolution: resolution,
      ratio: ratio,
      duration: duration,
      prompt_extend: options?.promptExtend ?? false,
      watermark: options?.watermark ?? true
    }
  };
}