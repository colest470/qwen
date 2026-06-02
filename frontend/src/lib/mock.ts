export type PipelineStageKey = 'script' | 'storyboard' | 'video' | 'edit';

export type StageStatus = 'idle' | 'running' | 'done' | 'error';

export type PipelineStage = {
  key: PipelineStageKey;
  title: string;
  subtitle: string;
  status: StageStatus;
  progress: number; // 0-100
  eta: string;
};

export const mockStages: PipelineStage[] = [
  {
    key: 'script',
    title: 'Scriptwriting',
    subtitle: 'Qwen JSON Scenes + Dialogue',
    status: 'idle',
    progress: 0,
    eta: '—',
  },
  {
    key: 'storyboard',
    title: 'Storyboard',
    subtitle: 'Keyframes + Visual Consistency',
    status: 'idle',
    progress: 0,
    eta: '—',
  },
  {
    key: 'video',
    title: 'Wan / HappyHorse',
    subtitle: 'Scene Motion Batches',
    status: 'idle',
    progress: 0,
    eta: '—',
  },
  {
    key: 'edit',
    title: 'Final Edit',
    subtitle: 'FFmpeg Timeline + Subtitles',
    status: 'idle',
    progress: 0,
    eta: '—',
  },
];

export type ShowrunnerLog = { t: number; level: 'info' | 'warn' | 'ok' | 'err'; msg: string };

export const mockLogs: ShowrunnerLog[] = [
  { t: Date.now() - 120000, level: 'info', msg: 'Booting agent runtime…' },
  { t: Date.now() - 115000, level: 'ok', msg: 'MemoryAgent: character bible cached.' },
  { t: Date.now() - 110000, level: 'info', msg: 'Stage graph compiled (4 nodes, 3 edges).' },
  { t: Date.now() - 105000, level: 'warn', msg: 'Wan API keys missing → using staged simulator.' },
  { t: Date.now() - 102000, level: 'ok', msg: 'Ready. Start a run to stream events.' },
];

export type SceneBlock = {
  id: string;
  title: string;
  status: 'Queueing' | 'Generating Motion via Wan API' | 'Rendering complete' | 'Failed';
  progress: number;
  previewUrl?: string;
};

export const mockSceneQueue: SceneBlock[] = [
  { id: 'scn-01', title: 'Scene 01 — Alley Neon Meet-Cute', status: 'Queueing', progress: 0 },
  { id: 'scn-02', title: 'Scene 02 — Rooftop Confession', status: 'Queueing', progress: 0 },
  { id: 'scn-03', title: 'Scene 03 — Chase Through Holo Market', status: 'Queueing', progress: 0 },
  { id: 'scn-04', title: 'Scene 04 — Elevator Cliffhanger', status: 'Queueing', progress: 0 },
];

export type QwenScene = {
  scene_number: number;
  visual_description: string;
  dialogue: Array<{ character: string; line: string }>;
  audio_cues: string[];
};

export const mockQwenScenes: QwenScene[] = [
  {
    scene_number: 1,
    visual_description:
      'Rain-soaked alley, neon purple signage, reflective puddles. Protagonists cross paths under a flickering cyan billboard.',
    dialogue: [
      { character: 'MARA', line: 'You always show up where the light breaks.' },
      { character: 'KAI', line: 'Maybe I’m following the signal. Maybe it’s following me.' },
    ],
    audio_cues: ['CITY_RAIN', 'NEON_BUZZ', 'DISTANT_SIRENS'],
  },
  {
    scene_number: 2,
    visual_description:
      'Rooftop wind, skyline glow. A hovering drone light paints the scene in Wan Blue while distant traffic pulses below.',
    dialogue: [
      { character: 'KAI', line: 'If we do this, there’s no clean cut.' },
      { character: 'MARA', line: 'Then we don’t cut. We splice.' },
    ],
    audio_cues: ['WIND_GUST', 'DRONE_HUM', 'LOW_SYNTH_PAD'],
  },
];

export const mockKeyframes = [
  { id: 'kf-01', label: 'Keyframe 01', gradient: 'from-fuchsia-500/30 via-sky-500/15 to-white/5' },
  { id: 'kf-02', label: 'Keyframe 02', gradient: 'from-cyan-500/25 via-purple-500/20 to-white/5' },
  { id: 'kf-03', label: 'Keyframe 03', gradient: 'from-pink-500/20 via-teal-400/10 to-white/5' },
  { id: 'kf-04', label: 'Keyframe 04', gradient: 'from-indigo-500/25 via-cyan-500/10 to-white/5' },
  { id: 'kf-05', label: 'Keyframe 05', gradient: 'from-purple-500/25 via-fuchsia-500/10 to-white/5' },
  { id: 'kf-06', label: 'Keyframe 06', gradient: 'from-sky-500/25 via-teal-500/10 to-white/5' },
];

