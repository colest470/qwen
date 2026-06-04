
import OpenAI from 'openai';

const QWEN_BASE = process.env.QWEN_BASE_URL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const QWEN_API_KEY = process.env.QWEN_API_KEY ?? process.env.DASHSCOPE_API_KEY;
const QWEN_MODEL = process.env.QWEN_MODEL ?? 'qwen-plus';

function getOpenAIClient() {
  if (!QWEN_API_KEY) {
    throw new Error('Qwen API key is missing; set DASHSCOPE_API_KEY or QWEN_API_KEY');
  }
  return new OpenAI({
    apiKey: QWEN_API_KEY,
    baseURL: QWEN_BASE,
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

  // Declare response in the outer scope so it's accessible everywhere in the function
  let response;

  try {
    const openai = getOpenAIClient();
    response = await openai.chat.completions.create({
      model: QWEN_MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.7,
      max_tokens: 1200,
      // Enforce JSON Mode natively at the API gateway level
      response_format: { type: "json_object" }
    });
  } catch (error) {
    console.error('Error generating scenes via Qwen:', error);
    throw new Error(`Failed to generate scenes via Qwen: ${error.message}`);
  }

  console.log('Qwen API Response:', response);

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