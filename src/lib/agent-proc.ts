import { exec } from "child_process";
import { promisify } from "util";
import { Pool } from "pg";
import type { NextRequest } from "next/server";

const execAsync = promisify(exec);

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

// User-gateway port range that this app provisions. Anything outside this
// (app:4000, landing:5000, chathermes:7xxx, other infra) is NEVER touchable
// via these endpoints, regardless of session.
const USER_PORT_MIN = 18800;
const USER_PORT_MAX = 18899;

export function inUserRange(port: number): boolean {
  return port >= USER_PORT_MIN && port <= USER_PORT_MAX;
}

/**
 * Resolve the port the CALLER owns, from their authenticated session only.
 * The request body/headers are never trusted for which process to touch —
 * this is what prevents one user from waking/sleeping another's runtime.
 */
export async function resolveOwnedPort(
  req: NextRequest
): Promise<{ port: number } | { error: string; status: number }> {
  const token =
    req.cookies.get("ab_session")?.value ||
    req.headers.get("x-session-token") ||
    "";
  if (!token) return { error: "not authenticated", status: 401 };
  try {
    const r = await pool.query(
      `SELECT u.openclaw_port AS port
         FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
        WHERE s.token = $1 AND s.expires_at > NOW()`,
      [token]
    );
    const port = r.rows[0]?.port ? Number(r.rows[0].port) : null;
    if (!port) return { error: "no runtime provisioned", status: 404 };
    if (!inUserRange(port)) return { error: "port out of range", status: 403 };
    return { port };
  } catch {
    return { error: "session lookup failed", status: 500 };
  }
}

/** Parse the gateway port from a ws://127.0.0.1:PORT or http://… url. */
export function portFromGatewayUrl(url: string | null | undefined): number | null {
  if (!url) return null;
  const m = String(url).match(/:(\d{2,5})(?:\/|$)/);
  return m ? parseInt(m[1], 10) : null;
}

/** True if something is listening on 127.0.0.1:port (agent awake). */
export async function isAwake(port: number): Promise<boolean> {
  try {
    const { stdout } = await execAsync(
      `ss -tlnH 'sport = :${port}' 2>/dev/null | head -1`,
      { timeout: 4000 }
    );
    return stdout.trim().length > 0;
  } catch {
    return false;
  }
}

/** Find the pm2 process name whose openclaw gateway runs on `port`. */
export async function pm2NameForPort(port: number): Promise<string | null> {
  try {
    const { stdout } = await execAsync("pm2 jlist 2>/dev/null", { timeout: 8000 });
    const list = JSON.parse(stdout) as Array<{
      name: string;
      pm2_env?: { args?: string[] | string };
    }>;
    for (const p of list) {
      const a = p.pm2_env?.args;
      const args = Array.isArray(a) ? a.join(" ") : String(a ?? "");
      if (args.includes(`--port ${port}`) || args.includes(`:${port}`)) {
        return p.name;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Wake an agent: pm2 start its process, poll until the port answers. */
export async function wakeAgent(
  port: number,
  timeoutMs = 25000
): Promise<{ ok: boolean; via?: string; error?: string }> {
  if (!inUserRange(port)) return { ok: false, error: "port not manageable" };
  if (await isAwake(port)) return { ok: true, via: "already-awake" };

  const name = await pm2NameForPort(port);
  if (!name) return { ok: false, error: `no pm2 process bound to port ${port}` };

  try {
    await execAsync(`pm2 start ${name} --update-env`, { timeout: 12000 });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "pm2 start failed" };
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isAwake(port)) {
      execAsync("pm2 save", { timeout: 6000 }).catch(() => {});
      return { ok: true, via: name };
    }
    await new Promise((r) => setTimeout(r, 900));
  }
  return { ok: false, error: "woke process but port never came up in time" };
}

/** Put an agent to sleep: pm2 stop its process. */
export async function sleepAgent(
  port: number
): Promise<{ ok: boolean; via?: string; error?: string }> {
  if (!inUserRange(port)) return { ok: false, error: "port not manageable" };
  const name = await pm2NameForPort(port);
  if (!name) return { ok: false, error: `no pm2 process bound to port ${port}` };
  try {
    await execAsync(`pm2 stop ${name}`, { timeout: 10000 });
    execAsync("pm2 save", { timeout: 6000 }).catch(() => {});
    return { ok: true, via: name };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "pm2 stop failed" };
  }
}

// ── idle activity tracking (for the hibernate sweep) ────────────────
import { promises as fs } from "fs";
import path from "path";

const ACTIVITY_FILE = path.join(process.cwd(), "data", "agent-activity.json");

export async function touchActivity(port: number): Promise<void> {
  try {
    let map: Record<string, number> = {};
    try {
      map = JSON.parse(await fs.readFile(ACTIVITY_FILE, "utf8"));
    } catch {
      /* fresh */
    }
    map[String(port)] = Date.now();
    await fs.mkdir(path.dirname(ACTIVITY_FILE), { recursive: true });
    await fs.writeFile(ACTIVITY_FILE, JSON.stringify(map));
  } catch {
    /* non-fatal */
  }
}
