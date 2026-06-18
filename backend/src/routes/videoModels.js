import express from 'express';
import videoModels from '../config/models.js';
import { v4 as uuidv4 } from 'uuid';

const modelsRouter = express.Router();

// Return the list of available models and capabilities
modelsRouter.get('/models', (_req, res) => {
  res.status(200).json({ success: true, data: videoModels });
});

// Start a generation job by calling DashScope API
modelsRouter.post('/models/generate', async (req, res) => {
  try {
    const { modelId, payload } = req.body ?? {};
    if (!modelId) return res.status(400).json({ success: false, message: 'modelId is required' });

    const model = videoModels.find((m) => m.id === modelId);
    if (!model) return res.status(404).json({ success: false, message: 'Unknown modelId' });

    const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY;
    const DASHSCOPE_BASE_URL = process.env.DASHSCOPE_BASE_URL ?? 'https://dashcope-intl.aliyuncs.com';
    if (!DASHSCOPE_API_KEY) {
      console.warn('DASHSCOPE_API_KEY not set');
      return res.status(500).json({ success: false, message: 'Server misconfiguration: missing DASHSCOPE_API_KEY' });
    }

    const providerUrl = `${DASHSCOPE_BASE_URL}/api/v1/services/aigc/video-generation/video-synthesis`;

    // Map incoming payload to provider's expected shape.
    // Allow callers to pass full provider input (input, parameters) or simple { prompt }
    const providerBody = {
      model: modelId,
      input: {
        prompt: payload?.prompt ?? payload?.text ?? '',
        media: payload?.media ?? [],
      },
      parameters: payload?.parameters ?? { resolution: model.maxResolution?.[0] ?? '720P' },
    };

    console.log('Calling DashScope', providerUrl, { modelId, providerBody });

    // Use global fetch (Node 18+). If not available, this will throw and be caught below.
    const resp = await fetch(providerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
        'X-DashScope-Async': 'enable',
      },
      body: JSON.stringify(providerBody),
    });

    const json = await resp.json().catch(() => null);

    if (!resp.ok) {
      // Forward provider's error details when possible
      console.warn('DashScope returned error', resp.status, json);
      return res.status(resp.status).json({ success: false, provider: json ?? { status: resp.status } });
    }

    // Expected success body example:
    // { request_id: '...', output: { task_id: '...', task_status: 'PENDING' } }
    const jobId = json?.output?.task_id ?? json?.request_id ?? uuidv4();

    // Respond with job metadata
    res.status(202).json({ success: true, data: { jobId, providerResponse: json } });
  } catch (err) {
    console.error('Failed to call DashScope', err);
    res.status(500).json({ success: false, message: 'Failed to call model provider', details: String(err) });
  }
});

export default modelsRouter;
