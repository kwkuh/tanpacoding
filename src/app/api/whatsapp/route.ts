// WhatsApp (Baileys) channel — paid only, bound to one chosen agent.
// Mirrors the Telegram flow but WhatsApp pairs via QR handled by the
// user's own OpenClaw runtime (Baileys). We start/stop the channel and
// surface whatever the runtime reports — no fake pairing state.

import { NextRequest, NextResponse } from "next/server";
import { logApi, extractIp } from "@/lib/api-logger";
import {
  execAsync,
  getSessionUser,
  planForUser,
  upsertBinding,
  removeBinding,
  setBindingStatus,
  listBindings,
} from "@/lib/channels";

function profileDir(userId: string) {
  return `/root/.openclaw-${userId}`;
}
function pmName(userId: string) {
  return `oc-${userId.slice(0, 8)}`;
}
function ocEnv(userId: string) {
  const d = profileDir(userId);
  return `OPENCLAW_STATE_DIR=${d} OPENCLAW_CONFIG_PATH=${d}/openclaw.json`;
}

export async function GET(req: NextRequest) {
  logApi({ method: "GET", path: "/api/whatsapp", type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const token = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const bindings = await listBindings(user.id).catch(() => []);
  const wa = bindings.find((b) => b.channel === "whatsapp") || null;

  // Best-effort live status from the user's runtime.
  let live = "";
  try {
    const { stdout } = await execAsync(
      `${ocEnv(user.id)} openclaw channels status 2>&1 | head -40`,
      { timeout: 12000 }
    );
    live = stdout || "";
  } catch {
    /* runtime asleep / not provisioned */
  }
  const connected = /whatsapp[\s\S]{0,40}(connected|online|ready)/i.test(live);
  if (wa && connected && wa.status !== "connected")
    await setBindingStatus(user.id, "whatsapp", "connected").catch(() => {});

  return NextResponse.json({
    channel: "whatsapp",
    bound: wa
      ? {
          agentId: wa.agent_id,
          agentName: wa.agent_name,
          status: connected ? "connected" : wa.status,
          handle: wa.handle,
        }
      : null,
    connected,
    runtime: live.slice(0, 600),
  });
}

export async function POST(req: NextRequest) {
  logApi({ method: "POST", path: "/api/whatsapp", type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const token = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const plan = planForUser(user.id);
  if (!plan.paid) {
    return NextResponse.json(
      { error: "Connecting channels requires a paid plan.", code: "plan_required", plan: plan.plan },
      { status: 402 }
    );
  }

  let body: { agentId?: string; agentName?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const agentId = String(body.agentId || "").trim();
  if (!agentId)
    return NextResponse.json(
      { error: "Pick one agent to handle this channel", code: "agent_required" },
      { status: 400 }
    );

  try {
    // Start the WhatsApp (Baileys) channel inside the user's own runtime.
    const { stdout } = await execAsync(
      `${ocEnv(user.id)} openclaw channels add --channel whatsapp 2>&1`,
      { timeout: 20000 }
    );
    if (/^error|\berror\b/i.test(stdout) && !/already/i.test(stdout)) {
      return NextResponse.json({ error: stdout.slice(0, 500) }, { status: 500 });
    }
    await execAsync(`pm2 restart ${pmName(user.id)} 2>/dev/null || true`).catch(
      () => {}
    );

    await upsertBinding(
      user.id,
      "whatsapp",
      agentId,
      String(body.agentName || agentId),
      "connecting",
      null
    ).catch(() => {});

    // Pairing QR is produced by the user's Baileys runtime. Surface the
    // runtime output so the UI can show the QR / pairing instruction.
    return NextResponse.json({
      ok: true,
      status: "connecting",
      message:
        "WhatsApp starting on your runtime. Scan the pairing QR shown by your agent to link your number.",
      pairing: stdout.slice(0, 1500),
    });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "Failed to start WhatsApp" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  logApi({ method: "DELETE", path: "/api/whatsapp", type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const token = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await execAsync(
      `${ocEnv(user.id)} openclaw channels remove --channel whatsapp 2>&1 || true`,
      { timeout: 15000 }
    );
    await execAsync(`pm2 restart ${pmName(user.id)} 2>/dev/null || true`).catch(
      () => {}
    );
    await removeBinding(user.id, "whatsapp").catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
