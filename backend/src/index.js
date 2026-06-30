import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { initDb } from './services/db.js';
import { scriptRouter } from './routes/generateScript.js';
import { keyframesRouter } from './routes/generateKeyframes.js';
import { videoRouter } from './routes/generateVideo.js';
import { pipelineRouter } from './routes/videoPipeline.js';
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
app.use('/api', pipelineRouter);
app.use('/api', compileRouter);
app.use('/api', modelsRouter);

app.listen(PORT, () => {
    console.log(`Backend listening on http://localhost:${PORT}`);
});
