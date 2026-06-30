import { open } from 'sqlite';
import sqlite3 from 'sqlite3';

let db = null;

export async function initDb() {
  if (db) return db;
  db = await open({
    filename: process.env.SQLITE_PATH ?? new URL('../../showrunner.sqlite', import.meta.url).pathname,
    driver: sqlite3.Database,
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS runs (
      run_id TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      prompt TEXT,
      status TEXT NOT NULL
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL,
      t INTEGER NOT NULL,
      level TEXT NOT NULL,
      msg TEXT NOT NULL
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS scene_data (
      run_id TEXT PRIMARY KEY,
      scenes_number TEXT,
      visual_description TEXT,
      dialogue TEXT,
      audio_cues TEXT,
      updated_at INTEGER NOT NULL
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL,
      type TEXT NOT NULL,
      url TEXT NOT NULL,
      path TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `)

  await db.run(`
    CREATE TABLE IF NOT EXISTS edits (
      run_id TEXT NOT NULL,
      from_runID TEXT NOT NULL,
      url TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  return db;
}

export function getDb() {
  if (!db) throw new Error('db not initialized');
  return db;
}

export async function addRun({ runId, prompt = null, status = 'created' }) {
  const d = getDb();
  await d.run(
    `INSERT OR REPLACE INTO runs (run_id, created_at, prompt, status) VALUES (?,?,?,?)`,
    runId,
    Date.now(),
    prompt,
    status
  );
}

export async function setRunStatus(runId, status) {
  const d = getDb();
  await d.run(`UPDATE runs SET status = ? WHERE run_id = ?`, status, runId);
}

export async function addLog(runId, level, msg, t = Date.now()) {
  const d = getDb();
  await d.run(`INSERT INTO logs (run_id, t, level, msg) VALUES (?,?,?,?)`, runId, t, level, msg);
}

export async function saveRunData(runId, patch = {}) {
  const d = getDb();
  const existing = await d.get(`SELECT * FROM scene_data WHERE run_id = ?`, runId);
  const now = Date.now();

  const scenes_json = patch.scenes !== undefined ? JSON.stringify(patch.scenes) : existing?.scenes_json ?? null;
  const keyframes_json = patch.keyframes !== undefined ? JSON.stringify(patch.keyframes) : existing?.keyframes_json ?? null;
  const video_jobs_json = patch.videoJobs !== undefined ? JSON.stringify(patch.videoJobs) : existing?.video_jobs_json ?? null;
  const character_bible = patch.characterBible !== undefined ? patch.characterBible : existing?.character_bible ?? null;

  await d.run(
    `INSERT OR REPLACE INTO scene_data (run_id, scenes_json, keyframes_json, video_jobs_json, character_bible, updated_at)
     VALUES (?,?,?,?,?,?)`,
    runId,
    scenes_json,
    keyframes_json,
    video_jobs_json,
    character_bible,
    now
  );
}

export async function getRunData(runId) {
  const d = getDb();
  const row = await d.get(`SELECT * FROM scene_data WHERE run_id = ?`, runId);
  if (!row) return null;

  const parse = (s) => {
    if (!s) return null;
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  };

  return {
    runId: row.run_id,
    scenes: parse(row.scenes_json),
    keyframes: parse(row.keyframes_json),
    videoJobs: parse(row.video_jobs_json),
    characterBible: row.character_bible,
    updatedAt: row.updated_at,
  };
}

export async function getVideoById(runId) {
  const d = getDb();
  const row = await d.get(`SELECT * FROM media WHERE run_id = ?`, runId);
  if (!row) return null;

  const description = await db.get(`SELECT prompt FROM runs WHERE run_id = ?`, runId);

  if (!description) {
    throw new Error("Error getting video description");
  }

  return {
    id: row.id,
    runId: row.run_id,
    type: row.type,
    url: row.url,
    description: description.prompt,
  }
}


export async function getVideos() {
  const d = getDb();
  const rows = await d.all(`SELECT * FROM media ORDER BY id DESC`);
  
  return rows.map(row => ({
    id: row.id,
    runId: row.run_id,
    type: row.type,
    url: row.url,
    createdAt: row.created_at
  }));
}

export async function addMedia(runId, type, url, path) {
  const d = getDb();
  await d.run(
    `INSERT INTO media (run_id, type, url, path, created_at) VALUES (?,?,?,?,?)`,
    runId,
    type,
    url,
    path,
    Date.now()
  );
}

export async function getMedia(runId, type = null) {
  const d = getDb();
  const rows = await d.all(
    `SELECT * FROM media WHERE run_id = ? ${type ? 'AND type = ?' : ''}`,
    ...(type ? [runId, type] : [runId])
  );
  return rows.map((r) => ({
    id: r.id,
    runId: r.run_id,
    type: r.type,
    url: r.url,
    path: r.path,
    createdAt: r.created_at,
  }));
}

export async function setsceneData(runId, { scenes_number, visual_description, dialogue, audio_cues }) {
  const d = getDb();
  try {
    await d.run(
      `INSERT OR REPLACE INTO scene_data (run_id, scenes_number, visual_description, dialogue, audio_cues, updated_at)
      VALUES (?,?,?,?,?,?)`,
      runId,
      scenes_number,
      visual_description,
      dialogue,
      audio_cues,
      Date.now()
    );
  } catch (error) {
    console.error('Error setting scene data:', error);
    throw error;
  }
} 

export async function getEdits() {
  const d = getDb();

  try {
    const rows = await d.all(`SELECT * FROM edits ORDER BY created_at DESC`);

    if (rows.length === 0) {
      return [];
    }

    return rows.map((row) => ({
      id: row.run_id,
      runId: row.run_id,
      from_runId: row.from_runID,
      url: row.url,
      createdAt: row.created_at,
    }));
  } catch (error) {
    console.error('Error fetching edits!', error);
    throw error;
  }
}