import { NextRequest, NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";
import { logApi, extractIp } from "@/lib/api-logger";

const execAsync = promisify(exec);

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

export async function GET(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "GET", path: new URL(req.url).pathname, type: "admin", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const results: Record<string, unknown> = {};

  // PM2 processes
  try {
    const { stdout } = await execAsync("pm2 jlist 2>/dev/null");
    const processes = JSON.parse(stdout);
    results.pm2 = processes.map((p: any) => ({
      name: p.name,
      pid: p.pid,
      status: p.pm2_env?.status,
      cpu: p.monit?.cpu,
      memory: p.monit?.memory,
      restarts: p.pm2_env?.restart_time,
      uptime: p.pm2_env?.pm_uptime,
    }));
  } catch { results.pm2 = []; }

  // Docker containers
  try {
    const { stdout } = await execAsync("docker ps --format '{{.Names}}|{{.Status}}|{{.Ports}}' 2>/dev/null");
    results.docker = stdout.trim().split("\n").filter(Boolean).map(line => {
      const [name, status, ports] = line.split("|");
      return { name, status, ports };
    });
  } catch { results.docker = []; }

  // System resources
  try {
    const { stdout: memOut } = await execAsync("free -b | grep Mem");
    const memParts = memOut.trim().split(/\s+/);
    results.memory = {
      total: parseInt(memParts[1]),
      used: parseInt(memParts[2]),
      free: parseInt(memParts[3]),
      available: parseInt(memParts[6]),
    };
  } catch { results.memory = null; }

  try {
    const { stdout: diskOut } = await execAsync("df -B1 / | tail -1");
    const diskParts = diskOut.trim().split(/\s+/);
    results.disk = {
      total: parseInt(diskParts[1]),
      used: parseInt(diskParts[2]),
      available: parseInt(diskParts[3]),
      usedPercent: diskParts[4],
    };
  } catch { results.disk = null; }

  try {
    const { stdout: loadOut } = await execAsync("cat /proc/loadavg");
    const parts = loadOut.trim().split(/\s+/);
    results.load = { "1m": parseFloat(parts[0]), "5m": parseFloat(parts[1]), "15m": parseFloat(parts[2]) };
  } catch { results.load = null; }

  // Integration health
  results.integrations = {
    stripe: !!process.env.STRIPE_SECRET_KEY,
    resend: !!process.env.RESEND_API_KEY,
    googleOAuth: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    googleAnalytics: !!process.env.NEXT_PUBLIC_GA_ID,
    authEnabled: process.env.AUTH_ENABLED === "true",
    database: !!process.env.DATABASE_URL,
  };

  return NextResponse.json(results);
}
