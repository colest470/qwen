import { addMedia } from "./db.js";
import "dotenv/config";
import { exec } from "child_process";

const DASHCOPE_ID = process.env.QWEN_WORKSPACE_ID;
const API_KEY = process.env.QWEN_API_KEY;
let returnStatement = {
  output: {
    task_id: "8859b537-6a93-4c6c-93ad-1863f8ddf0a8",
    task_status: "PENDING",
  },
  request_id: "62986a1f-6ecb-9afb-b9c9-f2350ad8b6d4",
};

export async function generateVideo(prompt, runId, sceneNumber) {
  const controller = new AbortController();

  if (!DASHCOPE_ID || !API_KEY) {
    throw new Error(
      "Missing QWEN_WORKSPACE_ID or QWEN_API_KEY environment variables.",
    );
  }

  const url = `https://${DASHCOPE_ID}.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis`;

  try {
    const execCommand = `curl -X POST '${url}' \
  -H 'X-DashScope-Async: enable' \
  -H 'Authorization: Bearer ${API_KEY}' \
  -H 'Content-Type: application/json' \
  -d '{"model": "happyhorse-1.0-t2v", "input": {"prompt": "${prompt}"}, "parameters": {"resolution": "720P", "ratio": "16:9", "duration": 5}}'`;

    // return new Promise((resolve, reject) => {
    //   exec(execCommand, (error, stdout, stderr) => {
    //     // if (error) { // now that my free tier is over...
    //     //   console.error(`exec error: ${error}`);
    //     //   reject(error);
    //     //   return;
    //     // }
    //     console.log(`stdout: ${stdout}`);
    //     returnStatement = stdout;
    //     resolve(returnStatement);
    //   });
    // });

    // const response = await fetch(url, {
    //   method: 'POST',
    //   headers: {
    //     'Content-Type': 'application/json',
    //     'Authorization': `Bearer ${API_KEY}`,
    //     'X-DashScope-Async': 'enable',
    //   },
    //   signal: controller.signal,
    //   body: JSON.stringify(payload)
    // });

    // if (!response.ok) {
    //   throw new Error(`HTTP error submitting task! status: ${response.status}`);
    // }

    const data = returnStatement;
    console.log(
      `Task created successfully. ID: ${data.output.task_id}. Polling for result...`,
    );

    const fetchedVideo = await fetchVideo(
      data.output.task_id,
      runId,
      sceneNumber,
    );
    
    return fetchedVideo;
  } catch (error) {
    console.error("Error generating video:", error.message);
    throw error;
  }
}

const fetchVideo = async (taskId, runId, sceneNumber) => {
  const url = `https://${DASHCOPE_ID}.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/${taskId}`;

  // We loop infinitely until it succeeds, fails, or we reach a timeout limit
  try {
    const command = `curl -X GET 'https://ws-jczwaix098uba7q8.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/8859b537-6a93-4c6c-93ad-1863f8ddf0a8' \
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
    const data = {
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
    throw error; // Bubble up error so it can be handled properly
  }
};

// {"request_id":"9406bb55-cb23-90c4-9c29-0762443cee4a","output":{"task_id":"8859b537-6a93-4c6c-93ad-1863f8ddf0a8","task_status":"SUCCEEDED","submit_time":"2026-06-10 14:31:49.715","scheduled_time":"2026-06-10 14:31:49.730","end_time":"2026-06-10 14:33:35.183","video_url":"https://dashscope-463f.oss-accelerate.aliyuncs.com/1d/34/20260610/a3e51978/86532219-metadata_video_720p_8859b537-6a93-4c6c-93ad-1863f8ddf0a8_refiner_watermark.mp4?Expires=1781159614&OSSAccessKeyId=LTAI5t6ybWkD6u9sDryNkdo6&Signature=U3juvuaU%2Bu%2BkB4Kc17Ab2Jg859U%3D","orig_prompt":"A miniature city built from cardboard and bottle caps comes to life at night. A cardboard train slowly passes through, with small lights dotting the scene and illuminating the way ahead."},"usage":{"video_count":1,"duration":5,"SR":720,"output_video_duration":5,"input_video_duration":0,"ratio":"16:9"}}
