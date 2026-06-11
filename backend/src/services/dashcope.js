import "dotenv/config";

const DASHCOPE_ID = process.env.QWEN_WORKSPACE_ID;
const API_KEY = process.env.QWEN_API_KEY;

export async function dashscope() {
  const url = `https://${DASHCOPE_ID}.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis`;

  const payload = {
    model: "happyhorse-1.0-t2v",
    input: {
      prompt: "a cat playing piano"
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
    console.log(data);
    return data;
    
  } catch (error) {
    console.error('Error:', error.message);
    throw error;
  }
}