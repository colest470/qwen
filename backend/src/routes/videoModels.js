import { Router } from "express";
import { exec } from "child_process";
import "dotenv/config";
import { addMedia } from "../services/db.js";

const editVideoRoutes = Router();

const DASHCOPE_ID = process.env.QWEN_WORKSPACE_ID
const DASHSCOPE_API_KEY = process.env.QWEN_API_KEY;

editVideoRoutes.post("/video-jobs/edit/:id", async (req, res) => {
  let response;
  try {
    const body = JSON.parse(req.body);
    exec(
      `'curl --location 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis' \
--header 'X-DashScope-Async: enable' \
--header "Authorization: Bearer ${DASHSCOPE_API_KEY}" \
--header 'Content-Type: application/json' \
--data '{
  "model": "wan2.1-vace-plus",
  "input": {
    "function": "image_reference",
    "prompt": '${body.prompt}',
    "ref_images_url": [
      "http://wanx.alicdn.com/material/20250318/image_reference_2_5_16.png",
      "http://wanx.alicdn.com/material/20250318/image_reference_1_5_16.png"
    ]
  },
  "parameters": {
    "prompt_extend": true,
    "obj_or_bg": ["obj","bg"],
    "size": "1280*720"
  }
}'`,
      async (error, stdout, stderr) => {
        if (error || stderr) {
            throw new Error("Error editing video")
        }
        response = stdout;
        let data = await response.json();

        fetchVideo(response.output.task_id, response.output.task_id);
      },
    );
  } catch (error) {
    console.error("Error editing video: ", error);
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