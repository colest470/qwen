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

