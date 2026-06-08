import OpenAI from 'openai';

const QWEN_BASE = process.env.QWEN_BASE_URL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const QWEN_API_KEY = process.env.QWEN_API_KEY ?? process.env.DASHSCOPE_API_KEY;
const QWEN_MODEL = process.env.QWEN_MODEL ?? 'qwen-plus';

function getOpenAIClient() {
  if (!QWEN_API_KEY) {
    throw new Error('Qwen API key is missing; set QWEN_API_KEY or DASHSCOPE_API_KEY');
  }
  return new OpenAI({
    apiKey: QWEN_API_KEY,
    baseURL: QWEN_BASE,
    timeout: 30000, // 30 second timeout
    maxRetries: 3,  // Retry failed requests 3 times
  });
}

export async function generateScenesViaQwen({ prompt, characters, memory }) {
  const system = `
You are an AI Showrunner agent. Return STRICT JSON only.
Schema:
{
  "scenes": [
    {
      "scene_number": 1,
      "visual_description": "string",
      "dialogue": [{"character":"NAME","line":"string"}],
      "audio_cues": ["SFX_TAG"]
    }
  ],
  "memory": {
    "character_bible": "string"
  }
}
`.trim();

  const user = `
Prompt:
${prompt}

Characters:
${characters.map((c) => `- ${c.name}: visual=${c.visual}; voice=${c.voice}`).join('\n')}

Existing memory:
${memory ?? '(none)'}
`.trim();

  let response;

  try {
    const openai = getOpenAIClient();
    console.log(`Connecting to: ${QWEN_BASE}`);
    console.log(`Using model: ${QWEN_MODEL}`);
    
    response = await openai.chat.completions.create({
      model: QWEN_MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.7,
      max_tokens: 1200,
      response_format: { type: "json_object" }
    });
  } catch (error) {
    console.error('Error generating scenes via Qwen:', error);
    console.error('Base URL used:', QWEN_BASE);
    console.error('API Key (first 10 chars):', QWEN_API_KEY?.substring(0, 10) + '...');
    
    // Provide more helpful error messages
    if (error.code === 'ETIMEDOUT') {
      throw new Error('Connection timeout. Check your network and firewall settings.');
    } else if (error.status === 401) {
      throw new Error('Invalid API key. Please check your API_KEY in .env file.');
    } else if (error.status === 404) {
      throw new Error(`API endpoint not found. Check baseURL: ${QWEN_BASE}`);
    } else {
      throw new Error(`Failed to generate scenes via Qwen: ${error.message}`);
    }
  }

  console.log('Qwen API Response received successfully');

  const text = response?.choices?.[0]?.message?.content;
  if (!text || typeof text !== 'string') {
    throw new Error('Qwen returned no text output');
  }

  try {
    return JSON.parse(text);
  } catch (error) {
    console.error('Raw unparsable text output from Qwen:', text);
    throw new Error(`Qwen response parsing failed: ${error?.message ?? 'unknown error'}`);
  }
}