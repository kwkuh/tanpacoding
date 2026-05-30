import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

/**
 * GET /api/community/[userId] — public profile for a specific user
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId } = await params;

  try {
    // Get user from PG
    const pgRes = await pool.query(
      "SELECT id, agent_name, model, status, created_at FROM ab_users WHERE id=$1",
      [userId]
    );
    if (pgRes.rows.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const pgUser = pgRes.rows[0];
    const db = getDb();

    // Get SaaS data
    const saas = db.select().from(schema.users).where(eq(schema.users.id, userId)).all()[0];

    // Get user's companies (public info only)
    const companies = db.select().from(schema.companies)
      .where(eq(schema.companies.userId, userId))
      .all();

    // Get agents across all companies
    const agents: Array<{ id: string; name: string; avatar: string | null; description: string; specialty: string }> = [];
    for (const c of companies) {
      const companyAgents = db.select().from(schema.agents)
        .where(eq(schema.agents.companyId, c.id))
        .all();
      for (const a of companyAgents) {
        agents.push({
          id: a.id,
          name: a.name,
          avatar: a.avatar,
          description: a.description,
          specialty: a.specialty,
        });
      }
    }

    // Get teams
    const teams: Array<{ id: string; name: string; avatar: string | null; description: string | null; memberCount: number }> = [];
    for (const c of companies) {
      const companyTeams = db.select().from(schema.teams)
        .where(eq(schema.teams.companyId, c.id))
        .all();
      for (const t of companyTeams) {
        const memberIds = JSON.parse(t.agentIds) as string[];
        teams.push({
          id: t.id,
          name: t.name,
          avatar: t.avatar,
          description: t.description,
          memberCount: memberIds.length,
        });
      }
    }

    return NextResponse.json({
      user: {
        id: pgUser.id,
        username: pgUser.agent_name,
        displayName: saas?.name || pgUser.agent_name,
        avatar: saas?.image || null,
        model: pgUser.model,
        status: pgUser.status,
        plan: saas?.subscriptionPlan || "free",
        bio: companies[0]?.description || null,
        joinedAt: saas?.createdAt || new Date(pgUser.created_at).getTime(),
      },
      agents,
      teams,
      stats: {
        agentCount: agents.length,
        teamCount: teams.length,
      },
    });
  } catch (e: any) {
    console.error("[community/user] Error:", e.message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
