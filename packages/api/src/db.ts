import Database from "better-sqlite3";
import path from "node:path";
import { config } from "./config.js";

const dbPath = path.join(config.storageDir, "reelforge.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'queued',
    prompt TEXT NOT NULL,
    template TEXT,
    plan TEXT,
    progress REAL DEFAULT 0,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    error TEXT
  )
`);

export interface JobRow {
  id: string;
  status: string;
  prompt: string;
  template: string | null;
  plan: string | null;
  progress: number;
  created_at: string;
  completed_at: string | null;
  error: string | null;
}

const insertStmt = db.prepare(
  "INSERT INTO jobs (id, status, prompt, template, created_at) VALUES (?, 'queued', ?, ?, datetime('now'))",
);
const selectStmt = db.prepare("SELECT * FROM jobs WHERE id = ?");
const deleteStmt = db.prepare("DELETE FROM jobs WHERE id = ?");

export function createJob(
  id: string,
  prompt: string,
  template?: string,
): void {
  insertStmt.run(id, prompt, template ?? null);
}

export function getJob(id: string): JobRow | undefined {
  return selectStmt.get(id) as JobRow | undefined;
}

export function updateJob(
  id: string,
  fields: Partial<Omit<JobRow, "id">>,
): void {
  const entries = Object.entries(fields).filter(
    ([key]) => key !== "id",
  );
  if (entries.length === 0) return;

  const sets = entries.map(([key]) => `"${key}" = ?`).join(", ");
  const values = entries.map(([, v]) => v ?? null);
  values.push(id);

  db.prepare(`UPDATE jobs SET ${sets} WHERE id = ?`).run(...values);
}

export function deleteJob(id: string): void {
  deleteStmt.run(id);
}

export function close(): void {
  db.close();
}
