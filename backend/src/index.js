import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { initDb } from './services/db.js';
import { scriptRouter } from './routes/generateScript.js';
import { pipelineRouter } from './routes/videoPipeline.js';
import { compileRouter } from './routes/compileDrama.js';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;
const app = express();

await initDb();

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

app.use("/", (req, res, next) => console.log(`${req.method} ${req.url}`) || next());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api', scriptRouter);
app.use('/api', pipelineRouter);
app.use('/api', compileRouter);

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
