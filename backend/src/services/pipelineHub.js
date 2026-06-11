// import { nanoid } from 'nanoid';
// import { addLog, addRun, setRunStatus, getRunData, saveRunData } from './db.js';
// import * as dashscope from './dashscope.js';

// const subsByRun = new Map();
// const stateByRun = new Map();

// const stages = ['script', 'storyboard', 'video', 'edit'];

// const hasDashKey = () => !!(process.env.DASHSCOPE_API_KEY || process.env.QWEN_API_KEY);

// function send(res, ev) {
//   res.write(`data: ${JSON.stringify(ev)}\n\n`);
// }

// function broadcast(runId, ev) {
//   const subs = subsByRun.get(runId);
//   if (!subs) return;
//   for (const res of subs) send(res, ev);
// }

// function emitStage(runId, stage, status, progress, msg) {
//   broadcast(runId, { type: 'stage', stage, status, progress, msg });
//   if (msg) broadcast(runId, { type: 'log', level: status === 'done' ? 'ok' : 'info', msg, t: Date.now() });
// }

// function sleep(ms) {
//   return new Promise((r) => setTimeout(r, ms));
// }

// export function attachSubscriber(runId, res) {
//   if (!subsByRun.has(runId)) subsByRun.set(runId, new Set());
//   subsByRun.get(runId).add(res);

//   res.on('close', () => {
//     const set = subsByRun.get(runId);
//     if (!set) return;
//     set.delete(res);
//     if (set.size === 0) subsByRun.delete(runId);
//   });
// }

// async function runStoryboardStage(runId, scenes, characterBible) {
//   emitStage(runId, 'storyboard', 'running', 5, 'Generating keyframes via qwen-image-2.0-pro…');

//   const keyframes = [];
//   const total = scenes.length;

//   for (let i = 0; i < total; i++) {
//     const scene = scenes[i];
//     const sceneNumber = scene.scene_number ?? i + 1;
//     const visual = scene.visual_description ?? '';
//     const progress = Math.round(((i + 0.5) / total) * 100);

//     emitStage(runId, 'storyboard', 'running', progress, `qwen-image: rendering scene ${sceneNumber}…`);

//     const prompt = dashscope.buildStoryboardPrompt(visual, { characterBible });

//     try {
//       const { imageUrl } = await dashscope.generateImage({ prompt });
//       keyframes.push({ scene_number: sceneNumber, status: 'done', imageUrl, visual_description: visual });
//       await addLog(runId, 'ok', `Storyboard scene ${sceneNumber} complete`);
//       broadcast(runId, {
//         type: 'keyframe',
//         scene_number: sceneNumber,
//         imageUrl,
//         t: Date.now(),
//       });
//     } catch (err) {
//       keyframes.push({ scene_number: sceneNumber, status: 'error', error: err?.message, visual_description: visual });
//       await addLog(runId, 'error', `Storyboard scene ${sceneNumber}: ${err?.message}`);
//     }
//   }

//   await saveRunData(runId, { keyframes });
//   emitStage(runId, 'storyboard', 'done', 100, 'Storyboard keyframes complete');
// }

// function buildVideoPrompt(scene) {
//   const visual = scene.visual_description ?? '';
//   const dialogue = Array.isArray(scene.dialogue)
//     ? scene.dialogue.map((d) => `${d.character}: ${d.line}`).join(' ')
//     : '';
//   return `Vertical short drama scene. ${visual}${dialogue ? ` Dialogue: ${dialogue}` : ''} Cinematic motion, smooth camera, cyberpunk neon atmosphere.`;
// }

// async function runVideoStage(runId, scenes) {
//   emitStage(runId, 'video', 'running', 5, 'Dispatching HappyHorse text-to-video jobs…');

//   const jobs = [];
//   const total = scenes.length;

//   for (let i = 0; i < total; i++) {
//     const scene = scenes[i];
//     const sceneNumber = scene.scene_number ?? i + 1;
//     const prompt = buildVideoPrompt(scene);

//     emitStage(runId, 'video', 'running', Math.round((i / total) * 40), `HappyHorse: queuing scene ${sceneNumber}…`);

//     try {
//       const { taskId } = await dashscope.textToVideo({ prompt, ratio: '9:16', duration: 5 });
//       jobs.push({
//         scene_number: sceneNumber,
//         title: `Scene ${String(sceneNumber).padStart(2, '0')}`,
//         taskId,
//         status: 'Generating Motion via Wan API',
//         progress: 15,
//         prompt,
//       });
//       await addLog(runId, 'info', `HappyHorse scene ${sceneNumber} task: ${taskId}`);
//     } catch (err) {
//       jobs.push({
//         scene_number: sceneNumber,
//         status: 'Failed',
//         error: err?.message,
//         progress: 0,
//       });
//       await addLog(runId, 'error', `HappyHorse scene ${sceneNumber}: ${err?.message}`);
//     }
//   }

//   await saveRunData(runId, { videoJobs: jobs });

//   // Poll pending jobs
//   const pending = jobs.filter((j) => j.taskId && !j.videoUrl);
//   let pollRound = 0;

//   while (pending.length > 0 && pollRound < 40) {
//     pollRound++;
//     const baseProgress = 40 + Math.round((pollRound / 40) * 55);

//     for (const job of pending) {
//       try {
//         const result = await dashscope.getTask(job.taskId);
//         const status = dashscope.extractTaskStatus(result);
//         const videoUrl = dashscope.extractVideoUrl(result);

//         if (status === 'SUCCEEDED' || status === 'SUCCESS') {
//           job.status = 'Rendering complete';
//           job.progress = 100;
//           job.videoUrl = videoUrl;
//           const idx = pending.indexOf(job);
//           if (idx >= 0) pending.splice(idx, 1);
//           broadcast(runId, {
//             type: 'video',
//             scene_number: job.scene_number,
//             videoUrl,
//             status: 'Rendering complete',
//             t: Date.now(),
//           });
//           await addLog(runId, 'ok', `Video scene ${job.scene_number} complete`);
//         } else if (status === 'FAILED' || status === 'CANCELED') {
//           job.status = 'Failed';
//           job.error = result?.message ?? status;
//           const idx = pending.indexOf(job);
//           if (idx >= 0) pending.splice(idx, 1);
//         } else {
//           job.progress = Math.min(90, (job.progress ?? 15) + 5);
//           job.status = 'Generating Motion via Wan API';
//         }
//       } catch (err) {
//         await addLog(runId, 'warn', `Poll scene ${job.scene_number}: ${err?.message}`);
//       }
//     }

//     emitStage(runId, 'video', 'running', baseProgress, `HappyHorse: polling ${pending.length} active renders…`);
//     await saveRunData(runId, { videoJobs: jobs });

//     if (pending.length > 0) await sleep(4000);
//   }

//   emitStage(runId, 'video', 'done', 100, 'Video generation stage complete');
// }

// async function runSimulatedStage(runId, stage) {
//   let progress = 0;
//   while (progress < 100) {
//     progress = Math.min(100, progress + Math.round(8 + Math.random() * 14));
//     const msg =
//       stage === 'script'
//         ? 'Synthesizing JSON scenes + dialogue…'
//         : stage === 'storyboard'
//           ? 'Generating keyframes (simulated)…'
//           : stage === 'video'
//             ? 'Dispatching Wan/HappyHorse batches (simulated)…'
//             : 'Stitching timeline + subs…';
//     emitStage(runId, stage, 'running', progress, msg);
//     await sleep(600);
//   }
//   emitStage(runId, stage, 'done', 100, `${stage} completed`);
//   await addLog(runId, 'ok', `${stage} completed`);
// }

// async function orchestratePipeline(runId) {
//   const st = stateByRun.get(runId);
//   if (!st || st.running) return;
//   st.running = true;

//   try {
//     const data = await getRunData(runId);
//     const scenes = data?.scenes ?? st.scenes ?? null;
//     const useReal = hasDashKey() && Array.isArray(scenes) && scenes.length > 0;

//     if (!useReal) {
//       if (!hasDashKey()) {
//         broadcast(runId, { type: 'log', level: 'warn', msg: 'No DashScope key — running simulated pipeline', t: Date.now() });
//       } else if (!scenes?.length) {
//         broadcast(runId, { type: 'log', level: 'warn', msg: 'No scenes on run — running simulated pipeline', t: Date.now() });
//       }
//     }

//     for (const stage of stages) {
//       if (st.done) break;

//       if (stage === 'script') {
//         if (scenes?.length) {
//           emitStage(runId, 'script', 'done', 100, `Script ready (${scenes.length} scenes)`);
//         } else if (useReal) {
//           await runSimulatedStage(runId, 'script');
//         } else {
//           await runSimulatedStage(runId, 'script');
//         }
//         continue;
//       }

//       if (stage === 'storyboard') {
//         if (useReal) await runStoryboardStage(runId, scenes, data?.characterBible);
//         else await runSimulatedStage(runId, 'storyboard');
//         continue;
//       }

//       if (stage === 'video') {
//         if (useReal) await runVideoStage(runId, scenes);
//         else await runSimulatedStage(runId, 'video');
//         continue;
//       }

//       if (stage === 'edit') {
//         await runSimulatedStage(runId, 'edit');
//       }
//     }

//     st.done = true;
//     await setRunStatus(runId, 'done');
//     const assetUrl = `/api/assets/${runId}`;
//     broadcast(runId, { type: 'done', runId, assetUrl });
//     broadcast(runId, { type: 'log', level: 'ok', msg: 'Final asset assembled', t: Date.now() });
//   } catch (err) {
//     await addLog(runId, 'error', `Pipeline failed: ${err?.message}`);
//     broadcast(runId, { type: 'log', level: 'err', msg: `Pipeline failed: ${err?.message}`, t: Date.now() });
//   } finally {
//     st.running = false;
//   }
// }

// export async function startRun({ runId, scenes, characterBible, prompt } = {}) {
//   const id = runId ?? nanoid(10);

//   if (!stateByRun.has(id)) {
//     stateByRun.set(id, { done: false, running: false, scenes: scenes ?? null });
//     await addRun({ runId: id, prompt: prompt ?? null, status: 'pipeline_running' });
//     await addLog(id, 'info', 'Run started: initializing pipeline graph…');
//   }

//   const st = stateByRun.get(id);
//   if (scenes) st.scenes = scenes;

//   if (scenes || characterBible) {
//     await saveRunData(id, {
//       scenes: scenes ?? undefined,
//       characterBible: characterBible ?? undefined,
//     });
//   }

//   if (prompt) {
//     await addRun({ runId: id, prompt, status: 'pipeline_running' });
//   }

//   setRunStatus(id, 'pipeline_running').catch(() => {});
//   broadcast(id, { type: 'run_started', runId: id });

//   orchestratePipeline(id).catch((err) => {
//     console.error(`Pipeline ${id} error:`, err);
//   });

//   return { runId: id };
// }
