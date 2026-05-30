import { NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { Pool } from "pg";
import { logApi, extractIp } from "@/lib/api-logger";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

/**
 * GET /api/community — public list of all users with their profiles
 */
export async function GET() {
  logApi({ method: "GET", path: "/community", type: "api" });
  try {
    // Get all users from PG
    const pgUsers = await pool.query(
      `SELECT id, agent_name, model, status, created_at FROM ab_users WHERE status != 'deleted' ORDER BY agent_name`
    );

    const db = getDb();
    const profiles = pgUsers.rows.map(u => {
      // Get SaaS data from SQLite
      const saas = db.select().from(schema.users).where(eq(schema.users.id, u.id)).all()[0];
      
      // Count agents for this user
      const companies = db.select().from(schema.companies).where(eq(schema.companies.userId, u.id)).all();
      let agentCount = 0;
      for (const c of companies) {
        agentCount += db.select().from(schema.agents).where(eq(schema.agents.companyId, c.id)).all().length;
      }

      return {
        id: u.id,
        username: u.agent_name,
        displayName: saas?.name || u.agent_name,
        avatar: saas?.image || null,
        model: u.model,
        status: u.status,
        agentCount,
        plan: saas?.subscriptionPlan || "free",
        bio: companies[0]?.description || null,
        joinedAt: saas?.createdAt || new Date(u.created_at).getTime(),
      };
    });

    return NextResponse.json({ users: profiles });
  } catch (e: any) {
    console.error("[community] Error:", e.message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
