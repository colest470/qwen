import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { initDb } from './services/db.js';
import { scriptRouter } from './routes/generateScript.js';
import { keyframesRouter } from './routes/generateKeyframes.js';
import { videoRouter } from './routes/generateVideo.js';
// import { pipelineRouter } from './routes/videoPipeline.js';
import { compileRouter } from './routes/compileDrama.js';
import getVideosRouter from './routes/getVideos.js';
import modelsRouter from './routes/videoModels.js';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;
const frontendurl = process.env.FRONTEND_URL;

const app = express();

await initDb();

app.use(cors({
  origin: frontendurl,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie', 'Range'],
  exposedHeaders: ['Content-Range', 'Accept-Ranges'], 
}));

app.use(express.json({ limit: '10mb' }));
// app.use(morgan('dev'));

app.use("/", (req, res, next) => console.log(`${req.method} ${req.url}`) || next());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api', getVideosRouter);

app.use('/api', scriptRouter);
app.use('/api', keyframesRouter);
app.use('/api', videoRouter);
// app.use('/api', pipelineRouter);
app.use('/api', compileRouter)
app.use('/api', modelsRouter);
app.listen(PORT, () => {
    console.log(`Backend listening on http://localhost:${PORT}`);
});


// import OpenAI from "openai";
// import 'dotenv/config';

// const openai = new OpenAI({
//     apiKey: process.env.QWEN_API_KEY,
//     baseURL: process.env.QWEN_BASE_URL,
// });

// // Example: small QA check using the configured client
// async function main() {
//     const completion = await openai.chat.completions.create({
//         model: 'qwen-plus',
//         messages: [
//             { role: 'system', content: 'You are a helpful assistant.' },
//             { role: 'user', content: 'Who are you?' },
//         ],
//     });
//     console.log(JSON.stringify(completion));
// }

// // Run a quick connectivity check when starting the server (non-blocking)
// main().catch((err) => console.error('OpenAI sanity check failed:', err?.message ?? err));