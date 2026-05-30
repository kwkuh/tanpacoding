import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import { exec } from "child_process";
import { promisify } from "util";
import { logApi, extractIp } from "@/lib/api-logger";

const execAsync = promisify(exec);
const pool = new Pool({ connectionString: "postgresql://team9:team9_password_2026@localhost:5432/team9" });

// Real runtime liveness: a per-user gateway only counts as "online" if
// its openclaw_port is actually LISTENING. Otherwise the stored status
// is stale (set optimistically at register, never reconciled).
async function listeningPorts(): Promise<Set<number>> {
  try {
    const { stdout } = await execAsync(
      "ss -tlnH 2>/dev/null | grep -oE ':188[0-9][0-9]' | sort -u",
      { timeout: 6000 }
    );
    return new Set(
      stdout
        .split("\n")
        .map((l) => parseInt(l.replace(":", ""), 10))
        .filter((n) => !isNaN(n))
    );
  } catch {
    return new Set();
  }
}

// MRR / plan pricing — matches the live product (see lib/dash/plan.ts).
const PLAN_PRICE: Record<string, number> = { free: 0, pro: 20, team: 80 };
const KNOWN_PLANS = ["free", "pro", "team"];

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

export async function GET(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "GET", path: new URL(req.url).pathname, type: "admin", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();

  // === SQLite (SaaS/unified) users ===
  const allUsers = db.select().from(schema.users).all();
  const totalUsers = allUsers.length;
  const verifiedUsers = allUsers.filter(u => u.emailVerified === 1).length;
  const adminUsers = allUsers.filter(u => u.isAdmin === 1).length;
  const googleUsers = allUsers.filter(u => u.provider === "google").length;
  const pinUsers = allUsers.filter(u => u.provider === "agent-pin").length;
  const credentialUsers = allUsers.filter(u => u.provider === "credentials").length;
  // Paid subscriptions only — a "free" plan is not an active subscription
  // even if its status row says "active" (legacy default).
  const activeSubscriptions = allUsers.filter(
    u => u.subscriptionStatus === "active" && (u.subscriptionPlan || "free") !== "free"
  ).length;

  const planCounts: Record<string, number> = {};
  for (const p of KNOWN_PLANS) planCounts[p] = 0; // always show free/pro/team
  for (const u of allUsers) {
    const plan = u.subscriptionPlan || "free";
    planCounts[plan] = (planCounts[plan] || 0) + 1;
  }

  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentSignups = allUsers.filter(u => u.createdAt > weekAgo).length;

  const msgCount = db.select({ count: sql<number>`count(*)` }).from(schema.messages).all();
  const convCount = db.select({ count: sql<number>`count(*)` }).from(schema.conversations).all();
  const companyCount = db.select({ count: sql<number>`count(*)` }).from(schema.companies).all();

  // === PostgreSQL (Agent runtime) stats ===
  let pgAgents: any[] = [];
  const pgAgentsByStatus: Record<string, number> = { online: 0, offline: 0 };
  try {
    const live = await listeningPorts();
    const pgRes = await pool.query("SELECT id, agent_name, model, openclaw_port, status, created_at, last_login FROM ab_users ORDER BY created_at DESC");
    // Reconcile stored status with what's actually listening.
    pgAgents = pgRes.rows.map((a: any) => {
      const realStatus = live.has(Number(a.openclaw_port)) ? "online" : "offline";
      return { ...a, status: realStatus, storedStatus: a.status };
    });
    for (const a of pgAgents) {
      pgAgentsByStatus[a.status] = (pgAgentsByStatus[a.status] || 0) + 1;
    }
  } catch (e) { console.error("PG query failed:", e); }

  // Estimated MRR — paid plans only, real product pricing.
  let estimatedMRR = 0;
  for (const u of allUsers) {
    const plan = u.subscriptionPlan || "free";
    if (u.subscriptionStatus === "active" && plan !== "free") {
      estimatedMRR += PLAN_PRICE[plan] ?? 0;
    }
  }

  // Waitlist stats
  const waitlistAll = db.select().from(schema.waitlist).all();
  const waitlistTotal = waitlistAll.length;
  const waitlistPending = waitlistAll.filter((w: any) => w.status === "pending").length;
  const waitlistApproved = waitlistAll.filter((w: any) => w.status === "approved").length;
  const waitlistPaid = waitlistAll.filter((w: any) => w.paid === 1).length;
  const waitlistCountries = waitlistAll.reduce((acc: any, w: any) => {
    if (w.country) acc[w.country] = (acc[w.country] || 0) + 1;
    return acc;
  }, {});

  return NextResponse.json({
    saasUsers: {
      total: totalUsers,
      verified: verifiedUsers,
      admins: adminUsers,
      google: googleUsers,
      pinUsers,
      credentialUsers,
      recentSignups,
    },
    subscriptions: {
      active: activeSubscriptions,
      planCounts,
      estimatedMRR,
    },
    agents: {
      total: pgAgents.length,
      byStatus: pgAgentsByStatus,
      list: pgAgents,
    },
    app: {
      companies: companyCount[0]?.count || 0,
      messages: msgCount[0]?.count || 0,
      conversations: convCount[0]?.count || 0,
    },
    waitlist: {
      total: waitlistTotal,
      pending: waitlistPending,
      approved: waitlistApproved,
      paid: waitlistPaid,
      countries: waitlistCountries,
    },
  });
}
