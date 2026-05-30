import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { exec } from "child_process";
import { promisify } from "util";
import { logApi, extractIp } from "@/lib/api-logger";
import { planForUser, upsertBinding, removeBinding } from "@/lib/channels";

const execAsync = promisify(exec);
const pool = new Pool({ connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9" });

async function getSessionUser(req: NextRequest) {
  const token = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  if (!token) return null;
  const res = await pool.query(
    `SELECT u.* FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id WHERE s.token=$1 AND s.expires_at > NOW()`,
    [token]
  );
  return res.rows[0] || null;
}

export async function GET(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "GET", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    connected: !!user.telegram_username,
    botUsername: user.telegram_username || null,
  });
}

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Paid-only capability.
  const plan = planForUser(user.id);
  if (!plan.paid) {
    return NextResponse.json(
      {
        error: "Connecting channels requires a paid plan.",
        code: "plan_required",
        plan: plan.plan,
      },
      { status: 402 }
    );
  }

  const { botToken, agentId, agentName } = await req.json();
  if (!botToken?.trim()) return NextResponse.json({ error: "Bot token required" }, { status: 400 });
  if (!agentId?.trim())
    return NextResponse.json(
      { error: "Pick one agent to handle this channel", code: "agent_required" },
      { status: 400 }
    );

  // Validate via Telegram API
  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
    const tgData = await tgRes.json();
    if (!tgData.ok) return NextResponse.json({ error: "Invalid Telegram bot token" }, { status: 400 });

    const botUsername = tgData.result.username;
    const profileDir = `/root/.openclaw-${user.id}`;
    const pmName = `oc-${user.id.slice(0, 8)}`;

    // Correct command: use OPENCLAW_STATE_DIR + OPENCLAW_CONFIG_PATH, no --gateway-url
    const cmd = `OPENCLAW_STATE_DIR=${profileDir} OPENCLAW_CONFIG_PATH=${profileDir}/openclaw.json openclaw channels add --channel telegram --token "${botToken}" 2>&1`;
    const { stdout } = await execAsync(cmd, { timeout: 15000 });

    if (stdout.includes("error") || stdout.includes("Error")) {
      return NextResponse.json({ error: stdout }, { status: 500 });
    }

    // Restart instance to activate channel
    await execAsync(`pm2 restart ${pmName} 2>/dev/null || true`).catch(() => {});

    // Save to DB
    await pool.query(
      "UPDATE ab_users SET telegram_token=$1, telegram_username=$2 WHERE id=$3",
      [botToken, botUsername, user.id]
    );
    await upsertBinding(
      user.id,
      "telegram",
      String(agentId),
      String(agentName || agentId),
      "connected",
      `@${botUsername}`
    ).catch(() => {});

    return NextResponse.json({
      ok: true,
      botUsername,
      message: `@${botUsername} connected! Start chatting at t.me/${botUsername}`,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to connect Telegram" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "DELETE", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profileDir = `/root/.openclaw-${user.id}`;
  try {
    await execAsync(
      `OPENCLAW_STATE_DIR=${profileDir} OPENCLAW_CONFIG_PATH=${profileDir}/openclaw.json openclaw channels remove --channel telegram 2>&1 || true`
    );
    await pool.query("UPDATE ab_users SET telegram_token=NULL, telegram_username=NULL WHERE id=$1", [user.id]);
    await removeBinding(user.id, "telegram").catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
