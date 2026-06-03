const QWEN_BASE = process.env.QWEN_BASE_URL ?? 'https://dashscope.aliyuncs.com';

export async function generateScenesViaQwen({ prompt, characters, memory }) {
  const apiKey = process.env.QWEN_API_KEY;
  if (!apiKey) return null;

  // DashScope compatible chat completions style (kept modular; adjust to your exact Qwen endpoint/model as needed)
  const system = `
You are an AI Showrunner agent. Return STRICT JSON only (no markdown).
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
Rules:
- Keep character visuals consistent with memory.
- 4 short scenes max unless user asks more.
- Dialogue should be punchy and suited for vertical short drama.
`.trim();

  const user = `
Prompt:
${prompt}

Characters:
${characters.map((c) => `- ${c.name}: visual=${c.visual}; voice=${c.voice}`).join('\n')}

Existing memory:
${memory ?? '(none)'}
`.trim();

  const body = {
    model: process.env.QWEN_MODEL ?? 'qwen-plus',
    input: {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    },
    parameters: {
      temperature: 0.7,
      max_tokens: 1200,
    },
  };

  const res = await fetch(`${QWEN_BASE}/api/v1/services/aigc/text-generation/generation`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) return null;
  const data = await res.json();

  // DashScope returns output.text; we expect it to be JSON as instructed.
  const text = data?.output?.text ?? data?.output?.choices?.[0]?.message?.content;
  if (!text || typeof text !== 'string') return null;

  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

