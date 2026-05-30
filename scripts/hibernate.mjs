#!/usr/bin/env node
/**
 * Idle hibernate sweep — puts agents to sleep when unused.
 * Run by cron every ~5 min on aicoid:
 *   * /5 * * * * cd /opt/anton-bot/app && node scripts/hibernate.mjs >> /tmp/anton-hibernate.log 2>&1
 *
 * An agent (openclaw gateway) idle longer than IDLE_MIN minutes is pm2-stopped.
 * Activity is recorded by the app in data/agent-activity.json on every chat.
 */
import { promises as fs } from "fs";
import { exec } from "child_process";
import { promisify } from "util";
import path from "path";

const execAsync = promisify(exec);
const IDLE_MIN = Number(process.env.AGENT_IDLE_MIN || 15);
const ACTIVITY = path.join(process.cwd(), "data", "agent-activity.json");
// ports we manage (user openclaw gateways); never touch the app/landing
const PROTECT = new Set([4000, 5000, 3000, 3210, 7000, 7010]);

async function main() {
  let activity = {};
  try {
    activity = JSON.parse(await fs.readFile(ACTIVITY, "utf8"));
  } catch {
    return; // no activity yet → nothing to hibernate
  }

  const { stdout } = await execAsync("pm2 jlist 2>/dev/null", { timeout: 8000 });
  const list = JSON.parse(stdout);
  const now = Date.now();
  const cutoff = IDLE_MIN * 60 * 1000;

  for (const p of list) {
    const a = p.pm2_env?.args;
    const args = Array.isArray(a) ? a.join(" ") : String(a ?? "");
    const m = args.match(/--port\s+(\d{2,5})/);
    if (!m) continue;
    const port = Number(m[1]);
    if (PROTECT.has(port)) continue;
    // Only ever touch app-provisioned user gateways, and only ones the app
    // itself has recorded activity for. Never arbitrary / other-tenant procs.
    if (port < 18800 || port > 18899) continue;
    if (!(String(port) in activity)) continue;
    if (p.pm2_env?.status !== "online") continue;

    const last = activity[String(port)] || 0;
    const idleFor = now - last;
    if (idleFor > cutoff) {
      try {
        await execAsync(`pm2 stop ${p.name}`, { timeout: 10000 });
        console.log(
          `[hibernate] slept ${p.name} (port ${port}), idle ${Math.round(
            idleFor / 60000
          )}m`
        );
      } catch (e) {
        console.log(`[hibernate] failed ${p.name}: ${e.message}`);
      }
    }
  }
  await execAsync("pm2 save", { timeout: 6000 }).catch(() => {});
}

main().catch((e) => console.log("[hibernate] error", e.message));
