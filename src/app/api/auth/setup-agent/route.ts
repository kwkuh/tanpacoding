import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { exec } from "child_process";
import { promisify } from "util";
import { auth } from "@/lib/auth";
import { logApi, extractIp } from "@/lib/api-logger";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";

const execAsync = promisify(exec);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

// ─── Per-agent runtime config (one bailian provider, multiple aliases) ───────
const OPENCLAW_CONFIG_TEMPLATE = {
  meta: { lastTouchedVersion: "2026.3.24" },
  commands: { native: "auto", nativeSkills: "auto", restart: true, ownerDisplay: "raw" },
  gateway: {
    mode: "local",
    bind: "loopback",
    auth: { mode: "token", token: "" },
    controlUi: {
      allowedOrigins: ["*"],
      dangerouslyAllowHostHeaderOriginFallback: true,
      dangerouslyDisableDeviceAuth: true,
      allowInsecureAuth: true,
    },
    http: { endpoints: { chatCompletions: { enabled: true } } },
  },
  models: {
    mode: "merge",
    providers: {
      nous: {
        baseUrl: "https://inference-api.nousresearch.com/v1",
        apiKey: "sk-nous-84ng2p6SPXKbJsEBqxKeQNrmbyI05NSV",
        api: "openai-completions",
        models: [
          { id: "openai/gpt-5.5", name: "GPT-5.5", reasoning: false, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_050_000, maxTokens: 65_536 },
          { id: "openai/gpt-5.5-pro", name: "GPT-5.5 Pro", reasoning: true, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_050_000, maxTokens: 65_536 },
          { id: "~anthropic/claude-sonnet-latest", name: "Claude Sonnet", reasoning: false, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_000_000, maxTokens: 65_536 },
          { id: "~anthropic/claude-haiku-latest", name: "Claude Haiku", reasoning: false, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 200_000, maxTokens: 32_768 },
          { id: "~google/gemini-flash-latest", name: "Gemini Flash", reasoning: false, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_048_576, maxTokens: 65_536 },
          { id: "~google/gemini-pro-latest", name: "Gemini Pro", reasoning: true, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_048_576, maxTokens: 65_536 },
          { id: "x-ai/grok-4.3", name: "Grok 4.3", reasoning: true, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_000_000, maxTokens: 65_536 },
          { id: "qwen/qwen3.5-plus-20260420", name: "Qwen 3.5 Plus", reasoning: false, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_000_000, maxTokens: 65_536 },
          { id: "qwen/qwen3.6-flash", name: "Qwen 3.6 Flash", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_000_000, maxTokens: 65_536 },
          { id: "deepseek/deepseek-v4-pro", name: "DeepSeek v4 Pro", reasoning: true, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_048_576, maxTokens: 65_536 },
          { id: "deepseek/deepseek-v4-flash", name: "DeepSeek v4 Flash", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_048_576, maxTokens: 65_536 },
          { id: "moonshotai/kimi-k2.6", name: "Kimi K2.6", reasoning: false, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 262_142, maxTokens: 32_768 },
        ],
      },
      bailian: {
        baseUrl: "https://coding-intl.dashscope.aliyuncs.com/v1",
        apiKey: "sk-sp-f008e3da90b240d19146e2a11c99f2cc",
        api: "openai-completions",
        models: [
          { id: "qwen3.5-plus", name: "qwen3.5-plus", reasoning: false, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_000_000, maxTokens: 65_536, compat: { thinkingFormat: "qwen" } },
          { id: "qwen3-coder-plus", name: "qwen3-coder-plus", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_000_000, maxTokens: 65_536 },
          { id: "kimi-k2.5", name: "kimi-k2.5", reasoning: false, input: ["text", "image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 262_144, maxTokens: 32_768, compat: { thinkingFormat: "qwen" } },
          { id: "glm-5", name: "glm-5", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 202_752, maxTokens: 16_384, compat: { thinkingFormat: "qwen" } },
        ],
      },
    },
  },
  agents: {
    defaults: {
      model: { primary: "nous/openai/gpt-5.5" },
      models: {
        "nous/openai/gpt-5.5": {},
        "nous/openai/gpt-5.5-pro": {},
        "nous/~anthropic/claude-sonnet-latest": {},
        "nous/~anthropic/claude-haiku-latest": {},
        "nous/~google/gemini-flash-latest": {},
        "nous/~google/gemini-pro-latest": {},
        "nous/x-ai/grok-4.3": {},
        "nous/qwen/qwen3.5-plus-20260420": {},
        "nous/qwen/qwen3.6-flash": {},
        "nous/deepseek/deepseek-v4-pro": {},
        "nous/deepseek/deepseek-v4-flash": {},
        "nous/moonshotai/kimi-k2.6": {},
        "bailian/qwen3.5-plus": {},
        "bailian/qwen3-coder-plus": {},
        "bailian/kimi-k2.5": {},
        "bailian/glm-5": {},
      },
    },
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────
function pmName(userId: string): string {
  return `oc-${userId.slice(0, 8)}`;
}

function cleanAgentName(raw: string): string {
  return (raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
}

async function isPortInUse(port: number): Promise<boolean> {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/`, {
      method: "GET",
      signal: AbortSignal.timeout(500),
    });
    return r.status > 0; // any response means something is listening
  } catch {
    return false;
  }
}

async function pickPort(client: any, hint?: number): Promise<number> {
  // 1) honor hint if provided and free
  if (hint && hint > 0 && !(await isPortInUse(hint))) {
    const dup = await client.query("SELECT id FROM ab_users WHERE openclaw_port=$1", [hint]);
    if (dup.rows.length === 0) return hint;
  }
  // 2) pick MAX(port) + 1 from PG, then bump until free
  const res = await client.query(
    "SELECT COALESCE(MAX(openclaw_port), 18799) + 1 AS next_port FROM ab_users WHERE openclaw_port IS NOT NULL",
  );
  let p = parseInt(res.rows[0].next_port, 10) || 18800;
  for (let i = 0; i < 200; i++) {
    if (!(await isPortInUse(p))) return p;
    p += 1;
  }
  throw new Error("No free port available in range");
}

async function uniqueAgentName(client: any, base: string): Promise<string> {
  const taken = async (n: string) => {
    const r = await client.query("SELECT id FROM ab_users WHERE agent_name=$1", [n]);
    return r.rows.length > 0;
  };
  const safe = cleanAgentName(base) || "agent";
  if (!(await taken(safe))) return safe;
  for (let i = 0; i < 25; i++) {
    const suffix = crypto.randomBytes(2).toString("hex");
    const candidate = `${safe.slice(0, 28)}-${suffix}`;
    if (!(await taken(candidate))) return candidate;
  }
  throw new Error("Could not allocate a unique agent name");
}

async function writeProfile(userId: string, port: number, token: string, model: string) {
  const fs = await import("fs");
  const path = await import("path");
  const os = await import("os");

  const profileDir = path.join(os.homedir(), `.openclaw-${userId}`);
  fs.mkdirSync(profileDir, { recursive: true });

  const config = JSON.parse(JSON.stringify(OPENCLAW_CONFIG_TEMPLATE));
  config.gateway.auth.token = token;
  config.gateway.port = port;
  // model param can be "provider/id" (e.g. "nous/openai/gpt-5.5") OR bare id (legacy)
  const primaryModel = model && model.includes("/") ? model : (model ? `nous/${model}` : "nous/openai/gpt-5.5");
  config.agents.defaults.model.primary = primaryModel;

  fs.writeFileSync(path.join(profileDir, "openclaw.json"), JSON.stringify(config, null, 2));
  return profileDir;
}

async function pmStartGateway(userId: string, profileDir: string, port: number) {
  const name = pmName(userId);
  // Always remove an existing process with this name to avoid stale state
  try {
    await execAsync(`pm2 delete ${name} 2>/dev/null || true`);
  } catch {}
  const cmd = `OPENCLAW_STATE_DIR=${profileDir} OPENCLAW_CONFIG_PATH=${profileDir}/openclaw.json pm2 start "openclaw gateway run --port ${port}" --name ${name}`;
  await execAsync(cmd, { timeout: 15_000 });
  await execAsync("pm2 save 2>&1 || true").catch(() => {});
}

async function waitGatewayHealthy(port: number, deadlineMs = 12_000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < deadlineMs) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/v1/health`, {
        signal: AbortSignal.timeout(800),
      });
      if (r.ok) return true;
      if (r.status === 401 || r.status === 403) return true; // gateway up, just auth-gated
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

// ─── Resolve user from EITHER NextAuth session OR ab_session cookie ──
async function resolveUser(req: NextRequest): Promise<{ id: string; email: string } | null> {
  // 1) NextAuth (Google OAuth)
  try {
    const s = await auth();
    if (s?.user?.id && s.user.email) return { id: s.user.id, email: s.user.email };
  } catch {}

  // 2) ab_session cookie (email/PIN flow)
  const sessionToken = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  if (sessionToken) {
    try {
      const r = await pool.query(
        `SELECT u.id FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
         WHERE s.token=$1 AND s.expires_at > NOW()`,
        [sessionToken],
      );
      if (r.rows.length > 0) {
        const id = r.rows[0].id;
        // Pull email from SQLite users
        try {
          const db = getDb();
          const sqliteUser = db.select().from(schema.users).where(eq(schema.users.id, id)).get();
          return { id, email: sqliteUser?.email || "" };
        } catch {
          return { id, email: "" };
        }
      }
    } catch {}
  }
  return null;
}

// ─── Handler ──────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  logApi({
    method: "POST",
    path: new URL(req.url).pathname,
    type: "auth",
    ip: extractIp(req),
    userAgent: req.headers.get("user-agent") || "",
  });

  try {
    const u = await resolveUser(req);
    if (!u) {
      return NextResponse.json({ error: "Not authenticated. Please sign in first." }, { status: 401 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {}
    const requestedModel: string = body?.model || "bailian/qwen3.5-plus";
    const requestedName: string = body?.agentName || "";
    const respawn: boolean = !!body?.respawn;

    const client = await pool.connect();
    try {
      const existing = await client.query("SELECT * FROM ab_users WHERE id=$1", [u.id]);

      // ─── Path A: user already provisioned ───
      if (existing.rows.length > 0) {
        const row = existing.rows[0];

        // Optionally re-spawn if PM2 process is dead OR caller explicitly asked
        let healthy = await waitGatewayHealthy(row.openclaw_port, 1500);
        if (!healthy || respawn) {
          try {
            const profileDir = await writeProfile(u.id, row.openclaw_port, row.openclaw_token, row.model);
            await pmStartGateway(u.id, profileDir, row.openclaw_port);
            healthy = await waitGatewayHealthy(row.openclaw_port, 12_000);
          } catch (spawnErr: any) {
            console.error("[setup-agent] respawn failed:", spawnErr?.message);
          }
          await client.query(`UPDATE ab_users SET status=$1 WHERE id=$2`, [healthy ? "online" : "error", u.id]);
        } else if (row.status !== "online") {
          await client.query(`UPDATE ab_users SET status='online' WHERE id=$1`, [u.id]);
        }

        // (Re-)issue ab_session
        const sessionToken = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        await client.query(
          "INSERT INTO ab_sessions (user_id, token, expires_at) VALUES ($1,$2,$3)",
          [u.id, sessionToken, expiresAt],
        );

        const res = NextResponse.json({
          ok: true,
          existing: true,
          user: {
            id: row.id,
            agentName: row.agent_name,
            model: row.model,
            port: row.openclaw_port,
            gatewayToken: row.openclaw_token,
            status: healthy ? "online" : "error",
            email: u.email,
          },
          sessionToken,
        });
        res.cookies.set("ab_session", sessionToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 30 * 24 * 60 * 60,
          path: "/",
        });
        return res;
      }

      // ─── Path B: new agent provisioning ───
      // Derive agent name (auto-unique on collision)
      const baseName = requestedName || (u.email ? u.email.split("@")[0] : "agent");
      const finalName = await uniqueAgentName(client, baseName);

      const gatewayToken = crypto.randomBytes(32).toString("hex");
      const port = await pickPort(client);
      const pinHash = await bcrypt.hash(crypto.randomBytes(8).toString("hex"), 10); // random pin (Google users won't use it)

      await client.query(
        `INSERT INTO ab_users (id, agent_name, pin_hash, model, openclaw_port, openclaw_token, status)
         VALUES ($1,$2,$3,$4,$5,$6,'starting')`,
        [u.id, finalName, pinHash, requestedModel, port, gatewayToken],
      );

      // Spawn gateway, then health-check before responding (so caller actually gets a working agent)
      let healthy = false;
      let spawnError: string | null = null;
      try {
        const profileDir = await writeProfile(u.id, port, gatewayToken, requestedModel);
        await pmStartGateway(u.id, profileDir, port);
        healthy = await waitGatewayHealthy(port, 12_000);
      } catch (e: any) {
        spawnError = e?.message || String(e);
        console.error("[setup-agent] spawn failed:", spawnError);
      }
      await client.query(
        `UPDATE ab_users SET status=$1 WHERE id=$2`,
        [healthy ? "online" : "error", u.id],
      );

      // Create session
      const sessionToken = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await client.query(
        "INSERT INTO ab_sessions (user_id, token, expires_at) VALUES ($1,$2,$3)",
        [u.id, sessionToken, expiresAt],
      );

      const res = NextResponse.json({
        ok: true,
        existing: false,
        warning: !healthy ? `Gateway did not become healthy in time${spawnError ? `: ${spawnError}` : ""}` : undefined,
        user: {
          id: u.id,
          agentName: finalName,
          model: requestedModel,
          port,
          gatewayToken,
          status: healthy ? "online" : "error",
          email: u.email,
        },
        sessionToken,
      });
      res.cookies.set("ab_session", sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60,
        path: "/",
      });
      return res;
    } finally {
      client.release();
    }
  } catch (e: any) {
    console.error("[setup-agent] fatal:", e);
    return NextResponse.json({ error: e?.message || "Failed to set up agent" }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
