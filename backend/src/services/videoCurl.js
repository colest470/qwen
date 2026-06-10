import { addMedia } from "./db";
import 'dotenv/config';

const DASHCOPE_ID = process.env.QWEN_WORKSPACE_ID;
const API_KEY = process.env.QWEN_API_KEY;

export async function generateVideo(prompt, runId, sceneNumber) {
  const url = `https://${DASHCOPE_ID}.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis`;

  const payload = {
    model: "happyhorse-1.0-t2v",
    input: {
      prompt: prompt
    },
    parameters: {
      resolution: "720P",
      ratio: "16:9",
      duration: 5
    }
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        'X-DashScope-Async': 'enable'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    fetchVideo(data.output.task_id, runId, sceneNumber);

    return data;
    
  } catch (error) {
    console.error('Error:', error.message);
    throw error;
  }
}
// {"output":{"task_id":"8859b537-6a93-4c6c-93ad-1863f8ddf0a8","task_status":"PENDING"},"request_id":"62986a1f-6ecb-9afb-b9c9-f2350ad8b6d4"} 
generateVideo();

const fetchVideo = async (taskId, runId, sceneNumber) => {
    try {
        const response = await fetch (`https://${DASHCOPE_ID}.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/${taskId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${API_KEY}`
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (data.output.task_status === 'SUCCEEDED' || data.output.task_status === 'SUCCESS') {
            console.log('Video generation succeeded:', data.output.video_url);
        } else {
            throw new Error(`Video generation failed with status: ${data.output.task_status}`);
        }
        addMedia(runId, 'video', data.output.video_url, `scene_${sceneNumber}.mp4`);
    } catch (error) {
        console.error('Error fetching video:', error.message);
    }
}

// {"request_id":"9406bb55-cb23-90c4-9c29-0762443cee4a","output":{"task_id":"8859b537-6a93-4c6c-93ad-1863f8ddf0a8","task_status":"SUCCEEDED","submit_time":"2026-06-10 14:31:49.715","scheduled_time":"2026-06-10 14:31:49.730","end_time":"2026-06-10 14:33:35.183","video_url":"https://dashscope-463f.oss-accelerate.aliyuncs.com/1d/34/20260610/a3e51978/86532219-metadata_video_720p_8859b537-6a93-4c6c-93ad-1863f8ddf0a8_refiner_watermark.mp4?Expires=1781159614&OSSAccessKeyId=LTAI5t6ybWkD6u9sDryNkdo6&Signature=U3juvuaU%2Bu%2BkB4Kc17Ab2Jg859U%3D","orig_prompt":"A miniature city built from cardboard and bottle caps comes to life at night. A cardboard train slowly passes through, with small lights dotting the scene and illuminating the way ahead."},"usage":{"video_count":1,"duration":5,"SR":720,"output_video_duration":5,"input_video_duration":0,"ratio":"16:9"}} 