# AI Showrunner

End-to-end short drama pipeline: **Qwen script → qwen-image storyboard → HappyHorse video → edit**.

## Run

```bash
npm install
npm run dev:backend   # :3001
npm run dev:frontend  # :5173
```

## Environment (`backend/.env`)

```env
# Text (OpenAI-compatible)
QWEN_API_KEY=sk-...
QWEN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
QWEN_MODEL=qwen-plus

# Image + video (MAAS workspace)
DASHSCOPE_API_KEY=sk-...
DASHSCOPE_MAAS_BASE_URL=https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com
DASHSCOPE_TASK_BASE_URL=https://dashscope.aliyuncs.com
```

## API

| Route | Service |
|-------|---------|
| `POST /api/generate-script` | Qwen text → JSON scenes |
| `POST /api/generate-keyframes` | qwen-image-2.0-pro per scene |
| `POST /api/generate-video/batch` | happyhorse-1.0-t2v async batch |
| `POST /api/video-jobs/:runId/poll` | Poll DashScope tasks |
| `POST /api/video-pipeline/start` | Full SSE orchestration |

## Studio workflow

1. **Generate Script** → stores `runId` + scenes in SQLite
2. **Generate Keyframes** → calls qwen-image for each `visual_description`
3. **Run Full Pipeline** → SSE canvas drives storyboard + video + edit stages
4. **Monitor** → dispatch/poll HappyHorse jobs, preview completed clips
