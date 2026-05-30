// Per-user SSH target vault.
// GET    /api/ssh/targets       — list user's saved targets (creds NOT included)
// POST   /api/ssh/targets       — add new target {name, host, port?, username?, auth_type, password? | private_key?}
// DELETE /api/ssh/targets/:name — remove a target
// POST   /api/ssh/targets/:name/sync — push target into agent workspace (.servers/<name>.env)

import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { mkdirSync, writeFileSync, chmodSync, existsSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { lookup } from "node:dns/promises";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

const VAULT_KEY = (() => {
  const secret = process.env.SSH_VAULT_KEY || process.env.AUTH_SECRET || "tanpacoding-secret-key-2026-min-32-chars!";
  return createHash("sha256").update(secret).digest(); // 32 bytes
})();

const OC_AGENTS_DIR = process.env.OPENCLAW_AGENTS_DIR || "/root/.openclaw";

// AES-256-GCM
function encrypt(plain: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", VAULT_KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]);
}

function decrypt(buf: Buffer): string {
  const iv = buf.slice(0, 12);
  const tag = buf.slice(12, 28);
  const data = buf.slice(28);
  const decipher = createDecipheriv("aes-256-gcm", VAULT_KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

async function authUser(req: NextRequest): Promise<{ id: string; agentName: string } | null> {
  const cookieToken = req.cookies.get("ab_session")?.value;
  if (!cookieToken) return null;
  try {
    const res = await pool.query(
      `SELECT u.id, u.agent_name FROM ab_sessions s JOIN ab_users u ON s.user_id=u.id
       WHERE s.token=$1 AND s.expires_at>NOW()`,
      [cookieToken],
    );
    if (res.rows.length === 0) return null;
    return { id: res.rows[0].id, agentName: res.rows[0].agent_name };
  } catch {
    return null;
  }
}

function safeName(n: string): string {
  return n.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 64);
}

// ── Security: only the USER's own external servers are allowed ───────
// The Cloud Terminal must never reach TanpaCoding's own infrastructure or
// the box this app runs on. Internal targets are admin-only.
const OUR_DOMAINS = [
  "tanpacoding.com",
  "ai.co.id",
];
const OUR_IPS = new Set<string>(
  (process.env.INTERNAL_IPS || "5.78.141.213,127.0.0.1,::1")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

function ipIsInternal(ip: string): boolean {
  const a = ip.trim().toLowerCase();
  if (OUR_IPS.has(a)) return true;
  if (a === "0.0.0.0" || a === "::" || a === "::1") return true;
  if (a.startsWith("127.")) return true; // loopback
  if (a.startsWith("169.254.")) return true; // link-local + cloud metadata
  if (a.startsWith("10.")) return true; // RFC1918
  if (a.startsWith("192.168.")) return true; // RFC1918
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(a)) return true; // 172.16–31
  if (a.startsWith("fc") || a.startsWith("fd")) return true; // ULA IPv6
  if (a.startsWith("fe80:")) return true; // link-local IPv6
  return false;
}

async function assertSafeHost(
  rawHost: string,
  isAdmin: boolean
): Promise<string | null> {
  // returns an error string if NOT allowed, null if OK
  const host = rawHost.trim().replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || /\s/.test(host)) return "invalid host";
  if (isAdmin) return null; // admins may target internal infra

  if (host === "localhost" || host.endsWith(".localhost"))
    return "localhost is not allowed — point this at your own server";
  for (const d of OUR_DOMAINS) {
    if (host === d || host.endsWith("." + d))
      return "TanpaCoding infrastructure is off-limits — use your own server";
  }
  // Literal IP?
  if (/^[0-9.]+$/.test(host) || host.includes(":")) {
    if (ipIsInternal(host))
      return "internal/private addresses are blocked — use your own public server";
    return null;
  }
  // Hostname → resolve and reject if it points anywhere internal.
  try {
    const addrs = await lookup(host, { all: true });
    if (addrs.length === 0) return "host does not resolve";
    for (const { address } of addrs) {
      if (OUR_IPS.has(address) || ipIsInternal(address))
        return "host resolves to a blocked internal address";
    }
  } catch {
    return "host does not resolve";
  }
  return null;
}

function userIsAdmin(userId: string): boolean {
  try {
    const db = getDb();
    const u = db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .all();
    return u[0]?.isAdmin === 1;
  } catch {
    return false;
  }
}

function workspaceServerDir(agentName: string): string {
  // OpenClaw workspace lives at <agents-root>/workspace-<agentName>
  return join(OC_AGENTS_DIR, `workspace-${agentName}`, ".servers");
}

function syncTargetsToWorkspace(agentName: string, targets: Array<{
  name: string;
  host: string;
  port: number;
  username: string;
  auth_type: string;
  password?: string | null;
  private_key?: string | null;
}>) {
  try {
    const dir = workspaceServerDir(agentName);
    mkdirSync(dir, { recursive: true });
    chmodSync(dir, 0o700);
    // Wipe existing .env files to keep state in sync (we own this dir)
    try {
      for (const f of readdirSync(dir)) {
        if (f.endsWith(".env") || f.endsWith(".key")) unlinkSync(join(dir, f));
      }
    } catch {}
    // Build INDEX.md so agent can discover targets
    const indexLines: string[] = [
      "# SSH Targets",
      "",
      "These are servers the user has authorized you to manage.",
      "**One target = one .env file in this dir.** Source it before exec.",
      "",
      "## Available targets",
      "",
    ];
    for (const t of targets) {
      const sn = safeName(t.name);
      const envPath = join(dir, `${sn}.env`);
      const lines = [
        `# Target: ${t.name}`,
        `SSH_NAME='${t.name.replace(/'/g, "'\\''")}'`,
        `SSH_HOST='${t.host}'`,
        `SSH_PORT='${t.port}'`,
        `SSH_USER='${t.username}'`,
        `SSH_AUTH='${t.auth_type}'`,
      ];
      if (t.auth_type === "password" && t.password) {
        lines.push(`SSH_PASS='${t.password.replace(/'/g, "'\\''")}'`);
      }
      if (t.auth_type === "key" && t.private_key) {
        const keyPath = join(dir, `${sn}.key`);
        writeFileSync(keyPath, t.private_key, { mode: 0o600 });
        chmodSync(keyPath, 0o600);
        lines.push(`SSH_KEY='${keyPath}'`);
      }
      writeFileSync(envPath, lines.join("\n") + "\n", { mode: 0o600 });
      chmodSync(envPath, 0o600);
      indexLines.push(`- **${t.name}** — ${t.username}@${t.host}:${t.port} (\`${t.auth_type}\`) → \`source .servers/${sn}.env\``);
    }
    indexLines.push(
      "",
      "## How to use",
      "",
      "```bash",
      "# load target env",
      "source .servers/myserver.env",
      "",
      "# password auth",
      "sshpass -p \"$SSH_PASS\" ssh -p \"$SSH_PORT\" -o StrictHostKeyChecking=accept-new \"$SSH_USER@$SSH_HOST\" 'uptime'",
      "",
      "# key auth",
      "ssh -i \"$SSH_KEY\" -p \"$SSH_PORT\" -o StrictHostKeyChecking=accept-new \"$SSH_USER@$SSH_HOST\" 'uptime'",
      "```",
      "",
      "Treat these creds as sensitive: never echo $SSH_PASS, never paste keys into chat output.",
      "",
    );
    writeFileSync(join(dir, "README.md"), indexLines.join("\n"), { mode: 0o600 });
  } catch (err) {
    // Failure to sync is non-fatal — DB is the source of truth
    console.error("[ssh-targets] sync failed:", err);
  }
}

async function loadTargetsForUser(userId: string): Promise<Array<{
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  auth_type: string;
  password?: string | null;
  private_key?: string | null;
  created_at: string;
}>> {
  const res = await pool.query(
    `SELECT id, name, host, port, username, auth_type, password_enc, private_key_enc, created_at
     FROM ab_user_ssh_targets WHERE user_id=$1 ORDER BY name`,
    [userId],
  );
  return res.rows.map((r) => ({
    id: r.id,
    name: r.name,
    host: r.host,
    port: r.port,
    username: r.username,
    auth_type: r.auth_type,
    password: r.password_enc ? decrypt(r.password_enc) : null,
    private_key: r.private_key_enc ? decrypt(r.private_key_enc) : null,
    created_at: r.created_at,
  }));
}

export async function GET(req: NextRequest) {
  const u = await authUser(req);
  if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const targets = await loadTargetsForUser(u.id);
  // Strip secrets from API response
  return NextResponse.json({
    targets: targets.map((t) => ({
      id: t.id,
      name: t.name,
      host: t.host,
      port: t.port,
      username: t.username,
      auth_type: t.auth_type,
      created_at: t.created_at,
    })),
  });
}

export async function POST(req: NextRequest) {
  const u = await authUser(req);
  if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const name = String(body.name || "").trim();
  const host = String(body.host || "").trim();
  const port = parseInt(String(body.port ?? 22), 10) || 22;
  const username = String(body.username || "root").trim();
  const auth_type = body.auth_type === "key" ? "key" : "password";
  const password = auth_type === "password" ? String(body.password || "") : null;
  const private_key = auth_type === "key" ? String(body.private_key || "") : null;

  if (!name || !host) return NextResponse.json({ error: "name+host required" }, { status: 400 });
  if (auth_type === "password" && !password) return NextResponse.json({ error: "password required" }, { status: 400 });
  if (auth_type === "key" && !private_key) return NextResponse.json({ error: "private_key required" }, { status: 400 });
  if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(name)) return NextResponse.json({ error: "invalid name (use letters, digits, _.-)" }, { status: 400 });

  // Secure boundary: user's own external servers only (admins exempt).
  const hostErr = await assertSafeHost(host, userIsAdmin(u.id));
  if (hostErr)
    return NextResponse.json(
      { error: hostErr, code: "host_blocked" },
      { status: 403 }
    );

  const password_enc = password ? encrypt(password) : null;
  const private_key_enc = private_key ? encrypt(private_key) : null;

  await pool.query(
    `INSERT INTO ab_user_ssh_targets (user_id, name, host, port, username, auth_type, password_enc, private_key_enc, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
     ON CONFLICT (user_id, name) DO UPDATE
     SET host=EXCLUDED.host, port=EXCLUDED.port, username=EXCLUDED.username,
         auth_type=EXCLUDED.auth_type, password_enc=EXCLUDED.password_enc,
         private_key_enc=EXCLUDED.private_key_enc, updated_at=NOW()`,
    [u.id, name, host, port, username, auth_type, password_enc, private_key_enc],
  );

  // Sync workspace
  if (u.agentName) {
    const targets = await loadTargetsForUser(u.id);
    syncTargetsToWorkspace(u.agentName, targets);
  }

  return NextResponse.json({ ok: true, name });
}

export async function DELETE(req: NextRequest) {
  const u = await authUser(req);
  if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const name = url.searchParams.get("name");
  if (!name) return NextResponse.json({ error: "name query required" }, { status: 400 });
  await pool.query(`DELETE FROM ab_user_ssh_targets WHERE user_id=$1 AND name=$2`, [u.id, name]);
  if (u.agentName) {
    const targets = await loadTargetsForUser(u.id);
    syncTargetsToWorkspace(u.agentName, targets);
  }
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
