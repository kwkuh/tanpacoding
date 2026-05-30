import { Pool } from "pg";
import { exec } from "child_process";
import { promisify } from "util";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { channelsAllowed } from "@/lib/dash/plan";

export const execAsync = promisify(exec);

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

export interface ChannelUser {
  id: string;
  agent_name: string | null;
}

export async function getSessionUser(
  token?: string | null
): Promise<ChannelUser | null> {
  if (!token) return null;
  try {
    const r = await pool.query(
      `SELECT u.id, u.agent_name FROM ab_sessions s
         JOIN ab_users u ON s.user_id = u.id
        WHERE s.token=$1 AND s.expires_at > NOW()`,
      [token]
    );
    return r.rows[0] || null;
  } catch {
    return null;
  }
}

/** Plan (+ active status) from SQLite users — shared id with ab_users. */
export function planForUser(userId: string): {
  plan: string;
  status: string;
  paid: boolean;
} {
  try {
    const db = getDb();
    const u = db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .all();
    const plan = u[0]?.subscriptionPlan || "free";
    const status = u[0]?.subscriptionStatus || "inactive";
    return { plan, status, paid: channelsAllowed(plan, status) };
  } catch {
    return { plan: "free", status: "inactive", paid: false };
  }
}

let _tableReady = false;
async function ensureTable() {
  if (_tableReady) return;
  await pool.query(
    `CREATE TABLE IF NOT EXISTS ab_user_channels (
       user_id    TEXT NOT NULL,
       channel    TEXT NOT NULL,
       agent_id   TEXT,
       agent_name TEXT,
       status     TEXT NOT NULL DEFAULT 'disconnected',
       handle     TEXT,
       updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
       PRIMARY KEY (user_id, channel)
     )`
  );
  _tableReady = true;
}

export async function upsertBinding(
  userId: string,
  channel: "telegram" | "whatsapp",
  agentId: string,
  agentName: string,
  status: string,
  handle?: string | null
) {
  await ensureTable();
  await pool.query(
    `INSERT INTO ab_user_channels
       (user_id, channel, agent_id, agent_name, status, handle, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,NOW())
     ON CONFLICT (user_id, channel) DO UPDATE
       SET agent_id=EXCLUDED.agent_id, agent_name=EXCLUDED.agent_name,
           status=EXCLUDED.status, handle=EXCLUDED.handle, updated_at=NOW()`,
    [userId, channel, agentId, agentName, status, handle ?? null]
  );
}

export async function setBindingStatus(
  userId: string,
  channel: string,
  status: string
) {
  await ensureTable();
  await pool.query(
    `UPDATE ab_user_channels SET status=$3, updated_at=NOW()
      WHERE user_id=$1 AND channel=$2`,
    [userId, channel, status]
  );
}

export async function removeBinding(userId: string, channel: string) {
  await ensureTable();
  await pool.query(
    `DELETE FROM ab_user_channels WHERE user_id=$1 AND channel=$2`,
    [userId, channel]
  );
}

export async function listBindings(userId: string) {
  await ensureTable();
  const r = await pool.query(
    `SELECT channel, agent_id, agent_name, status, handle, updated_at
       FROM ab_user_channels WHERE user_id=$1`,
    [userId]
  );
  return r.rows;
}

export { pool as channelsPool };
