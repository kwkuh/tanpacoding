import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);
const pool = new Pool({ connectionString: "postgresql://team9:team9_password_2026@localhost:5432/team9" });

async function liveAgentCounts(): Promise<{ total: number; online: number }> {
  try {
    const [portsRes, pg] = await Promise.all([
      execAsync("ss -tlnH 2>/dev/null | grep -oE ':188[0-9][0-9]' | sort -u", { timeout: 6000 }),
      pool.query("SELECT openclaw_port FROM ab_users"),
    ]);
    const live = new Set(
      portsRes.stdout.split("\n").map((l) => parseInt(l.replace(":", ""), 10)).filter((n) => !isNaN(n))
    );
    const total = pg.rows.length;
    const online = pg.rows.filter((r: any) => live.has(Number(r.openclaw_port))).length;
    return { total, online };
  } catch {
    return { total: 0, online: 0 };
  }
}

export async function GET(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  if (token !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();

  // User stats
  const allUsers = db.select().from(schema.users).all();
  const totalUsers = allUsers.length;
  const verifiedUsers = allUsers.filter(u => u.emailVerified === 1).length;
  const adminUsers = allUsers.filter(u => u.isAdmin === 1).length;
  const googleUsers = allUsers.filter(u => u.provider === "google").length;

  // Subscription stats
  const activeSubscriptions = allUsers.filter(
    u => u.subscriptionStatus === "active" && (u.subscriptionPlan || "free") !== "free"
  ).length;
  const planCounts: Record<string, number> = { free: 0, pro: 0, team: 0 };
  for (const u of allUsers) {
    const plan = u.subscriptionPlan || "free";
    planCounts[plan] = (planCounts[plan] || 0) + 1;
  }

  // Recent signups (last 7 days)
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentSignups = allUsers.filter(u => u.createdAt > weekAgo).length;

  // Agents stats — real per-user runtimes (consistent with unified-stats),
  // online reconciled against actually-listening ports (not stale status).
  const allCompanies = db.select().from(schema.companies).all();
  const agentCounts = await liveAgentCounts();

  // Messages stats
  const msgCountResult = db.select({ count: sql<number>`count(*)` }).from(schema.messages).all();
  const totalMessages = msgCountResult[0]?.count || 0;

  // Conversations stats
  const convCountResult = db.select({ count: sql<number>`count(*)` }).from(schema.conversations).all();
  const totalConversations = convCountResult[0]?.count || 0;

  return NextResponse.json({
    users: {
      total: totalUsers,
      verified: verifiedUsers,
      admins: adminUsers,
      google: googleUsers,
      recentSignups,
    },
    subscriptions: {
      active: activeSubscriptions,
      planCounts,
    },
    agents: {
      total: agentCounts.total,
      online: agentCounts.online,
      companies: allCompanies.length,
    },
    messages: {
      total: totalMessages,
    },
    conversations: {
      total: totalConversations,
    },
  });
}
