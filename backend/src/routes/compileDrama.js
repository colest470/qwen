import { Router } from 'express';
import { addLog, setRunStatus } from '../services/db.js';

export const compileRouter = Router();

compileRouter.post('/compile-drama', async (req, res) => {
  const runId = String(req.body?.runId ?? '');
  if (!runId) return res.status(400).json({ error: 'runId required' });

  await addLog(runId, 'info', 'Compile requested: stitching timeline + audio overlay (stub)…');
  await setRunStatus(runId, 'compiling');

  // Stub: pretend to compile and return an "asset" URL that opens a preview page.
  const assetUrl = `/api/assets/${encodeURIComponent(runId)}`;
  await addLog(runId, 'ok', 'Compile complete (stub). Asset ready.');
  await setRunStatus(runId, 'compiled');

  res.json({ runId, assetUrl });
});

compileRouter.get('/assets/:runId', async (req, res) => {
  const runId = String(req.params.runId ?? '');
  await addLog(runId, 'info', 'Asset preview opened');

  // Simple vertical “player” mock so demo remains fully functional without shipping binary media.
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>AI Showrunner Asset — ${runId}</title>
    <style>
      :root { color-scheme: dark; }
      body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell; background:#0a0a0c; color:rgba(255,255,255,.92); }
      .wrap { min-height:100vh; display:grid; place-items:center; padding:24px; background:
        radial-gradient(900px 650px at 20% 25%, rgba(157,78,221,.22), transparent 60%),
        radial-gradient(900px 650px at 80% 15%, rgba(0,180,216,.18), transparent 60%),
        linear-gradient(180deg,#0a0a0c,#07070a 65%,#050507);
      }
      .card { width:min(420px,100%); border-radius:28px; border:1px solid rgba(255,255,255,.10); background:rgba(255,255,255,.04); box-shadow:0 0 0 1px rgba(255,255,255,.06), 0 20px 80px rgba(0,0,0,.55); overflow:hidden; }
      .top { padding:16px 18px; border-bottom:1px solid rgba(255,255,255,.10); display:flex; justify-content:space-between; gap:10px; align-items:center; }
      .pill { font-size:12px; padding:6px 10px; border-radius:999px; background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.10); }
      .player { aspect-ratio:9/16; position:relative; background:rgba(0,0,0,.25); }
      .player::before { content:""; position:absolute; inset:0; background:
        radial-gradient(circle at 20% 20%, rgba(157,78,221,.26), transparent 55%),
        radial-gradient(circle at 80% 20%, rgba(0,180,216,.22), transparent 60%),
        radial-gradient(circle at 60% 80%, rgba(255,46,166,.18), transparent 55%),
        linear-gradient(180deg, rgba(0,0,0,.05), rgba(0,0,0,.35));
      }
      .sub { position:absolute; left:14px; right:14px; bottom:42px; background:rgba(0,0,0,.55); border:1px solid rgba(255,255,255,.12); border-radius:18px; padding:12px 14px; text-align:center; font-weight:650; }
      .meta { padding:14px 18px; font-size:13px; line-height:1.55; color:rgba(255,255,255,.68); }
      a { color:#00b4d8; text-decoration:none; }
      a:hover { text-decoration:underline; }
      code { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; color: rgba(255,255,255,.82); }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="card">
        <div class="top">
          <div>
            <div style="font-weight:750;">Final Vertical Asset (stub)</div>
            <div style="font-size:12px;color:rgba(255,255,255,.60);margin-top:4px;">Run <code>${runId}</code></div>
          </div>
          <div class="pill">9:16 • Burned-in subs</div>
        </div>
        <div class="player">
          <div class="sub">“Then we don’t cut. We splice.”</div>
        </div>
        <div class="meta">
          This is a demo asset preview page returned by <code>/api/compile-drama</code>. Swap this route with a real
          FFmpeg/MoviePy pipeline to serve an actual <code>.mp4</code>.
          <div style="margin-top:10px;">
            Back to dashboard: <a href="http://localhost:5173/editor">Editor view</a>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>`);
});

