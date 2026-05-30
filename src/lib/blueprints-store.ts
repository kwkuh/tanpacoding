/**
 * Blueprint persistence — raw better-sqlite3 helpers.
 *
 * Stored in the same SQLite DB as users. A blueprint is the full TACO output
 * for a single idea, owned by a user (or null for anonymous).
 */

import { join } from "path";
import { existsSync, mkdirSync } from "fs";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Database = require("better-sqlite3");

let _sqlite: any = null;

function db() {
  if (!_sqlite) {
    const dir =
      process.env.ANTONBOT_DATA_DIR || join(process.cwd(), "data");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    _sqlite = new Database(join(dir, "tanpacoding.db"));
    _sqlite.pragma("journal_mode = WAL");
    _sqlite.exec(`
      CREATE TABLE IF NOT EXISTS blueprints (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        idea TEXT NOT NULL,
        product_name TEXT,
        category TEXT,
        readiness_score INTEGER,
        body_json TEXT NOT NULL,
        trae_prompt TEXT NOT NULL,
        trae_handoffs INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS blueprints_user_idx ON blueprints(user_id, created_at DESC);
    `);
  }
  return _sqlite;
}

export interface SavedBlueprint {
  id: string;
  user_id: string | null;
  idea: string;
  product_name: string;
  category: string;
  readiness_score: number;
  body_json: string;
  trae_prompt: string;
  trae_handoffs: number;
  created_at: number;
  updated_at: number;
}

export interface SaveInput {
  userId: string | null;
  idea: string;
  productName: string;
  category: string;
  readinessScore: number;
  body: unknown;
  traePrompt: string;
}

export function saveBlueprint(input: SaveInput): SavedBlueprint {
  const id = `bp_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  const now = Date.now();
  db()
    .prepare(
      `INSERT INTO blueprints (id, user_id, idea, product_name, category, readiness_score, body_json, trae_prompt, trae_handoffs, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .run(
      id,
      input.userId,
      input.idea,
      input.productName,
      input.category,
      input.readinessScore,
      JSON.stringify(input.body),
      input.traePrompt,
      now,
      now
    );
  return getBlueprint(id)!;
}

export function getBlueprint(id: string): SavedBlueprint | null {
  return (
    db()
      .prepare(`SELECT * FROM blueprints WHERE id = ?`)
      .get(id) || null
  );
}

export function listBlueprints(userId: string | null, limit = 50): SavedBlueprint[] {
  if (userId) {
    return db()
      .prepare(
        `SELECT * FROM blueprints WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`
      )
      .all(userId, limit);
  }
  return db()
    .prepare(`SELECT * FROM blueprints ORDER BY created_at DESC LIMIT ?`)
    .all(limit);
}

export function incrementHandoff(id: string): void {
  db()
    .prepare(
      `UPDATE blueprints SET trae_handoffs = trae_handoffs + 1, updated_at = ? WHERE id = ?`
    )
    .run(Date.now(), id);
}

export interface UserStats {
  blueprintsGenerated: number;
  traeHandoffs: number;
  hoursSaved: number;
  revisionsAvoided: number;
}

export function userStats(userId: string | null): UserStats {
  const row =
    db()
      .prepare(
        `SELECT COUNT(*) AS n, SUM(trae_handoffs) AS h FROM blueprints WHERE user_id ${userId ? "= ?" : "IS NULL"}`
      )
      .get(...(userId ? [userId] : [])) || { n: 0, h: 0 };
  const n = Number(row.n || 0);
  const h = Number(row.h || 0);
  // Each blueprint saves ~4 hours of meetings/spec writing, avoids ~3 revision cycles
  return {
    blueprintsGenerated: n,
    traeHandoffs: h,
    hoursSaved: n * 4,
    revisionsAvoided: n * 3,
  };
}

export function deleteBlueprint(id: string, userId: string | null): boolean {
  if (userId) {
    const r = db()
      .prepare(`DELETE FROM blueprints WHERE id = ? AND user_id = ?`)
      .run(id, userId);
    return r.changes > 0;
  }
  const r = db()
    .prepare(`DELETE FROM blueprints WHERE id = ? AND user_id IS NULL`)
    .run(id);
  return r.changes > 0;
}
