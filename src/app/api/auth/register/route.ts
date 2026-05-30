import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { exec } from "child_process";
import { promisify } from "util";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { logApi, extractIp } from "@/lib/api-logger";

const execAsync = promisify(exec);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

const OPENCLAW_CONFIG_TEMPLATE = {
  meta: { lastTouchedVersion: "2026.3.24" },
  commands: { native: "auto", nativeSkills: "auto", restart: true, ownerDisplay: "raw" },
  gateway: {
    mode: "local",
    bind: "loopback",
    auth: { mode: "token", token: "" },
    controlUi: { allowedOrigins: ["*"], dangerouslyAllowHostHeaderOriginFallback: true, dangerouslyDisableDeviceAuth: true, allowInsecureAuth: true },
    http: { endpoints: { chatCompletions: { enabled: true } } },
  },
  models: {
    mode: "merge",
    providers: {
      bailian: {
        baseUrl: "https://coding-intl.dashscope.aliyuncs.com/v1",
        apiKey: "sk-sp-f008e3da90b240d19146e2a11c99f2cc",
        api: "openai-completions",
        models: [
          { id: "qwen3.5-plus", name: "qwen3.5-plus", reasoning: false, input: ["text","image"], cost: {input:0,output:0,cacheRead:0,cacheWrite:0}, contextWindow: 1000000, maxTokens: 65536, compat: { thinkingFormat: "qwen" } },
          { id: "qwen3-coder-plus", name: "qwen3-coder-plus", reasoning: false, input: ["text"], cost: {input:0,output:0,cacheRead:0,cacheWrite:0}, contextWindow: 1000000, maxTokens: 65536 },
          { id: "kimi-k2.5", name: "kimi-k2.5", reasoning: false, input: ["text","image"], cost: {input:0,output:0,cacheRead:0,cacheWrite:0}, contextWindow: 262144, maxTokens: 32768, compat: { thinkingFormat: "qwen" } },
          { id: "glm-5", name: "glm-5", reasoning: false, input: ["text"], cost: {input:0,output:0,cacheRead:0,cacheWrite:0}, contextWindow: 202752, maxTokens: 16384, compat: { thinkingFormat: "qwen" } },
        ],
      },
    },
  },
  agents: {
    defaults: {
      model: { primary: "bailian/qwen3.5-plus" },
      models: { "bailian/qwen3.5-plus": {}, "bailian/qwen3-coder-plus": {}, "bailian/kimi-k2.5": {}, "bailian/glm-5": {} },
    },
  },
};

async function getNextPort(client: any): Promise<number> {
  const res = await client.query("SELECT COALESCE(MAX(openclaw_port), 18799) + 1 AS next_port FROM ab_users WHERE openclaw_port IS NOT NULL");
  return parseInt(res.rows[0].next_port) || 18800;
}

async function spawnOpenClawProfile(userId: string, port: number, token: string, model: string) {
  // TanpaCoding demo mode: every signup shares the global TACO gateway
  // (port 18821). Skip per-user PM2 spawn to keep the host stable for the
  // hackathon. Set TACO_PER_USER_GATEWAY=1 to re-enable per-user spawning.
  if (process.env.TACO_PER_USER_GATEWAY !== "1") {
    return true;
  }

  const fs = await import("fs");
  const path = await import("path");
  const os = await import("os");

  const profileDir = path.join(os.homedir(), `.openclaw-${userId}`);
  fs.mkdirSync(profileDir, { recursive: true });

  const config = JSON.parse(JSON.stringify(OPENCLAW_CONFIG_TEMPLATE));
  config.gateway.auth.token = token;
  config.gateway.port = port;
  const modelId = model.replace("bailian/", "");
  config.agents.defaults.model.primary = `bailian/${modelId}`;

  fs.writeFileSync(path.join(profileDir, "openclaw.json"), JSON.stringify(config, null, 2));

  const pmName = `oc-${userId.slice(0, 8)}`;
  try {
    await execAsync(`pm2 delete ${pmName} 2>/dev/null || true`);
  } catch {}

  await execAsync(
    `OPENCLAW_STATE_DIR=${profileDir} OPENCLAW_CONFIG_PATH=${profileDir}/openclaw.json pm2 start "openclaw gateway run --port ${port}" --name ${pmName}`
  );

  await new Promise(r => setTimeout(r, 4000));
  return true;
}

// Helper: create PG user, session, and spawn openclaw
async function createAgentAndSession(
  userId: string, agentName: string, pinHash: string, model: string, email: string = ""
) {
  const token = crypto.randomBytes(32).toString("hex");
  const client = await pool.connect();
  try {
    const port = await getNextPort(client);

    await client.query(
      "INSERT INTO ab_users (id, agent_name, pin_hash, model, openclaw_port, openclaw_token, status) VALUES ($1,$2,$3,$4,$5,$6,'starting')",
      [userId, agentName, pinHash, model, port, token]
    );

    // Spawn OpenClaw (async, don't block)
    spawnOpenClawProfile(userId, port, token, model)
      .then(async () => { await pool.query("UPDATE ab_users SET status='online' WHERE id=$1", [userId]); })
      .catch(async (e) => { console.error("Failed to spawn openclaw:", e); await pool.query("UPDATE ab_users SET status='error' WHERE id=$1", [userId]); });

    // Create session
    const sessionToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await client.query(
      "INSERT INTO ab_sessions (user_id, token, expires_at) VALUES ($1,$2,$3)",
      [userId, sessionToken, expiresAt]
    );

    return { userId, agentName, model, port, gatewayToken: token, sessionToken, email };
  } finally {
    client.release();
  }
}

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "auth", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  try {
    const body = await req.json();
    const { agentName, pin, email, password, name: displayName, model: rawModel } = body;
    const model = rawModel || "bailian/qwen3.5-plus";

    // ─── Method 1: Agent Name + PIN (original) ───
    if (agentName && pin && !email) {
      if (pin.length < 4) {
        return NextResponse.json({ error: "PIN must be at least 4 digits" }, { status: 400 });
      }

      const cleanName = agentName.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 32);
      if (!cleanName) return NextResponse.json({ error: "Invalid agent name" }, { status: 400 });

      // Check name taken
      const client = await pool.connect();
      try {
        const exists = await client.query("SELECT id FROM ab_users WHERE agent_name = $1", [cleanName]);
        if (exists.rows.length > 0) {
          return NextResponse.json({ error: "Agent name already taken" }, { status: 409 });
        }
      } finally { client.release(); }

      const userId = crypto.randomUUID();
      const pinHash = await bcrypt.hash(pin.toString(), 10);
      const result = await createAgentAndSession(userId, cleanName, pinHash, model, "");

      const res = NextResponse.json({ ok: true, user: result, sessionToken: result.sessionToken });
      res.cookies.set("ab_session", result.sessionToken, { httpOnly: true, secure: false, maxAge: 30 * 24 * 60 * 60, path: "/" });
      return res;
    }

    // ─── Method 2: Email + Password + Agent Name ───
    if (email && password) {
      const normalizedEmail = email.trim().toLowerCase();
      // Auto-derive agent name from email (no PIN flow). Add a short random
      // suffix so collisions are extremely unlikely without surfacing a "name
      // taken" error to the user.
      const baseName = ((agentName as string) || normalizedEmail.split("@")[0] || "user")
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 24);
      const suffix = crypto.randomBytes(2).toString("hex");
      const cleanName = `${baseName}-${suffix}`.slice(0, 32);

      if (!cleanName) return NextResponse.json({ error: "Invalid agent name" }, { status: 400 });
      if (password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
      if (!normalizedEmail.includes("@")) return NextResponse.json({ error: "Invalid email" }, { status: 400 });

      // Check email taken in SQLite
      const db = getDb();
      const existingEmail = db.select().from(schema.users).where(eq(schema.users.email, normalizedEmail)).all();
      if (existingEmail.length > 0) {
        return NextResponse.json({ error: "Email already registered. Try signing in instead." }, { status: 409 });
      }

      // Check agent name taken in PG
      const client = await pool.connect();
      try {
        const exists = await client.query("SELECT id FROM ab_users WHERE agent_name = $1", [cleanName]);
        if (exists.rows.length > 0) {
          return NextResponse.json({ error: "Agent name already taken" }, { status: 409 });
        }
      } finally { client.release(); }

      const userId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(password, 10);
      const pinHash = await bcrypt.hash("0000", 10); // dummy pin for PG compatibility
      const now = Date.now();

      // Create SQLite user (SaaS)
      db.insert(schema.users).values({
        id: userId,
        email: normalizedEmail,
        name: displayName?.trim() || cleanName,
        passwordHash,
        provider: "credentials",
        emailVerified: 0,
        isAdmin: 0,
        subscriptionPlan: "free",
        subscriptionStatus: "inactive",
        credits: 0,
        createdAt: now,
        updatedAt: now,
      }).run();

      // Create PG agent user + session + spawn
      const result = await createAgentAndSession(userId, cleanName, pinHash, model, normalizedEmail);

      const res = NextResponse.json({ ok: true, user: result, sessionToken: result.sessionToken });
      res.cookies.set("ab_session", result.sessionToken, { httpOnly: true, secure: false, maxAge: 30 * 24 * 60 * 60, path: "/" });
      return res;
    }

    return NextResponse.json({ error: "Agent name + PIN or Email + Password + Agent name required" }, { status: 400 });
  } catch (e: any) {
    console.error("Register error:", e);
    return NextResponse.json({ error: e.message || "Registration failed" }, { status: 500 });
  }
}
