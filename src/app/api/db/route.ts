import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq, and } from "drizzle-orm";
import { Pool } from "pg";
import { logApi, extractIp } from "@/lib/api-logger";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

// ── Auth helper: extract userId from session ──
async function getUserId(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  if (!token) return null;
  try {
    const r = await pool.query(
      "SELECT user_id FROM ab_sessions WHERE token=$1 AND expires_at > NOW()",
      [token]
    );
    return r.rows[0]?.user_id || null;
  } catch {
    return null;
  }
}

function snakeToCamel(row: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const camelKey = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    result[camelKey] = value;
  }
  return result;
}

function parseMessage(row: Record<string, unknown>): Record<string, unknown> {
  const msg = snakeToCamel(row);
  if (typeof msg.attachments === "string") {
    try { msg.attachments = JSON.parse(msg.attachments); } catch { msg.attachments = null; }
  }
  if (typeof msg.toolCalls === "string") {
    try { msg.toolCalls = JSON.parse(msg.toolCalls); } catch { msg.toolCalls = null; }
  }
  return msg;
}

function camelToSnake(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const snakeKey = key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    result[snakeKey] = value;
  }
  return result;
}

// ── Verify company belongs to user ──
function verifyCompanyOwnership(companyId: string, userId: string): boolean {
  const db = getDb();
  const c = db.select().from(schema.companies).where(
    and(eq(schema.companies.id, companyId), eq(schema.companies.userId, userId))
  ).all();
  return c.length > 0;
}

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const { action, params } = await req.json();

  // Auth required for ALL actions
  const userId = await getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    switch (action) {
      // ── Companies: scoped by userId ──
      case "getAllCompanies": {
        const rows = getDb().select().from(schema.companies)
          .where(eq(schema.companies.userId, userId))
          .orderBy(schema.companies.updatedAt).all().reverse();
        return NextResponse.json({ data: rows.map(snakeToCamel) });
      }
      case "createCompany": {
        getDb().insert(schema.companies).values({
          id: params.id,
          name: params.name,
          logo: params.logo || null,
          description: params.description || null,
          runtimeType: params.runtimeType || "openclaw",
          gatewayUrl: params.gatewayUrl || "",
          gatewayToken: params.gatewayToken || "",
          model: params.model || null,
          channels: params.channels || null,
          customHeaders: params.customHeaders || null,
          userId, // Always set to current user
          createdAt: params.createdAt,
          updatedAt: params.updatedAt,
        }).run();
        return NextResponse.json({ ok: true });
      }
      case "updateCompany": {
        if (!verifyCompanyOwnership(params.id, userId)) {
          return NextResponse.json({ error: "Not your company" }, { status: 403 });
        }
        const updates = camelToSnake(params.updates);
        updates.updated_at = Date.now();
        delete updates.user_id; // Can't change ownership
        getDb().update(schema.companies)
          .set(updates)
          .where(and(eq(schema.companies.id, params.id), eq(schema.companies.userId, userId)))
          .run();
        return NextResponse.json({ ok: true });
      }
      case "deleteCompany": {
        if (!verifyCompanyOwnership(params.id, userId)) {
          return NextResponse.json({ error: "Not your company" }, { status: 403 });
        }
        const agents = getDb().select().from(schema.agents).where(eq(schema.agents.companyId, params.id)).all();
        const teams = getDb().select().from(schema.teams).where(eq(schema.teams.companyId, params.id)).all();
        for (const agent of agents) {
          getDb().delete(schema.messages).where(
            and(eq(schema.messages.targetType, "agent"), eq(schema.messages.targetId, agent.id))
          ).run();
        }
        for (const team of teams) {
          getDb().delete(schema.messages).where(
            and(eq(schema.messages.targetType, "team"), eq(schema.messages.targetId, team.id))
          ).run();
        }
        getDb().delete(schema.conversations).where(eq(schema.conversations.companyId, params.id)).run();
        getDb().delete(schema.teams).where(eq(schema.teams.companyId, params.id)).run();
        getDb().delete(schema.agents).where(eq(schema.agents.companyId, params.id)).run();
        getDb().delete(schema.companies).where(eq(schema.companies.id, params.id)).run();
        return NextResponse.json({ ok: true });
      }

      // ── Agents: verify company ownership ──
      case "getAgentsByCompany": {
        if (!verifyCompanyOwnership(params.companyId, userId)) {
          return NextResponse.json({ data: [] });
        }
        const rows = getDb().select().from(schema.agents).where(eq(schema.agents.companyId, params.companyId)).all();
        return NextResponse.json({ data: rows.map(snakeToCamel) });
      }
      case "createAgent": {
        if (!verifyCompanyOwnership(params.companyId, userId)) {
          return NextResponse.json({ error: "Not your company" }, { status: 403 });
        }
        getDb().insert(schema.agents).values({
          id: params.id,
          companyId: params.companyId,
          name: params.name,
          avatar: params.avatar || null,
          description: params.description || "",
          specialty: params.specialty || "general",
          createdAt: params.createdAt,
        }).onConflictDoUpdate({
          target: schema.agents.id,
          set: { companyId: params.companyId, name: params.name },
        }).run();
        return NextResponse.json({ ok: true });
      }
      case "updateAgent": {
        // Verify agent belongs to user's company
        const agent = getDb().select().from(schema.agents).where(eq(schema.agents.id, params.id)).all()[0];
        if (!agent || !verifyCompanyOwnership(agent.companyId, userId)) {
          return NextResponse.json({ error: "Not your agent" }, { status: 403 });
        }
        const updates = camelToSnake(params.updates);
        getDb().update(schema.agents).set(updates).where(eq(schema.agents.id, params.id)).run();
        return NextResponse.json({ ok: true });
      }
      case "deleteAgent": {
        const agentDel = getDb().select().from(schema.agents).where(eq(schema.agents.id, params.id)).all()[0];
        if (!agentDel || !verifyCompanyOwnership(agentDel.companyId, userId)) {
          return NextResponse.json({ error: "Not your agent" }, { status: 403 });
        }
        const allTeams = getDb().select().from(schema.teams).all();
        for (const team of allTeams) {
          const ids = JSON.parse(team.agentIds) as string[];
          if (ids.includes(params.id)) {
            getDb().update(schema.teams)
              .set({ agentIds: JSON.stringify(ids.filter((a: string) => a !== params.id)) })
              .where(eq(schema.teams.id, team.id))
              .run();
          }
        }
        getDb().delete(schema.messages).where(
          and(eq(schema.messages.targetType, "agent"), eq(schema.messages.targetId, params.id))
        ).run();
        getDb().delete(schema.agents).where(eq(schema.agents.id, params.id)).run();
        return NextResponse.json({ ok: true });
      }

      // ── Teams: verify company ownership ──
      case "getTeamsByCompany": {
        if (!verifyCompanyOwnership(params.companyId, userId)) {
          return NextResponse.json({ data: [] });
        }
        const rows = getDb().select().from(schema.teams).where(eq(schema.teams.companyId, params.companyId)).all();
        const parsed = rows.map((r) => {
          const obj = snakeToCamel(r as unknown as Record<string, unknown>);
          obj.agentIds = JSON.parse(r.agentIds);
          return obj;
        });
        return NextResponse.json({ data: parsed });
      }
      case "createTeam": {
        if (!verifyCompanyOwnership(params.companyId, userId)) {
          return NextResponse.json({ error: "Not your company" }, { status: 403 });
        }
        getDb().insert(schema.teams).values({
          id: params.id,
          companyId: params.companyId,
          name: params.name,
          avatar: params.avatar || null,
          description: params.description || null,
          agentIds: JSON.stringify(params.agentIds || []),
          createdAt: params.createdAt,
        }).run();
        return NextResponse.json({ ok: true });
      }
      case "updateTeam": {
        const teamUp = getDb().select().from(schema.teams).where(eq(schema.teams.id, params.id)).all()[0];
        if (!teamUp || !verifyCompanyOwnership(teamUp.companyId, userId)) {
          return NextResponse.json({ error: "Not your team" }, { status: 403 });
        }
        const updates = camelToSnake(params.updates);
        if (updates.agent_ids && Array.isArray(updates.agent_ids)) {
          updates.agent_ids = JSON.stringify(updates.agent_ids);
        }
        getDb().update(schema.teams).set(updates).where(eq(schema.teams.id, params.id)).run();
        return NextResponse.json({ ok: true });
      }
      case "deleteTeam": {
        const teamDel = getDb().select().from(schema.teams).where(eq(schema.teams.id, params.id)).all()[0];
        if (!teamDel || !verifyCompanyOwnership(teamDel.companyId, userId)) {
          return NextResponse.json({ error: "Not your team" }, { status: 403 });
        }
        getDb().delete(schema.messages).where(
          and(eq(schema.messages.targetType, "team"), eq(schema.messages.targetId, params.id))
        ).run();
        getDb().delete(schema.teams).where(eq(schema.teams.id, params.id)).run();
        return NextResponse.json({ ok: true });
      }

      // ── Messages ──
      case "getMessagesByTarget": {
        const rows = getDb().select().from(schema.messages)
          .where(and(
            eq(schema.messages.targetType, params.targetType),
            eq(schema.messages.targetId, params.targetId)
          ))
          .orderBy(schema.messages.createdAt)
          .all();
        return NextResponse.json({ data: rows.map(r => parseMessage(r as unknown as Record<string, unknown>)) });
      }
      case "addMessage": {
        getDb().insert(schema.messages).values({
          id: params.id,
          conversationId: params.conversationId || "",
          targetType: params.targetType,
          targetId: params.targetId,
          role: params.role,
          agentId: params.agentId || null,
          content: params.content || "",
          attachments: params.attachments ? JSON.stringify(params.attachments) : null,
          toolCalls: params.toolCalls ? JSON.stringify(params.toolCalls) : null,
          createdAt: params.createdAt,
        }).run();
        return NextResponse.json({ ok: true });
      }
      case "getMessagesByConversation": {
        const rows = getDb().select().from(schema.messages)
          .where(eq(schema.messages.conversationId, params.conversationId))
          .orderBy(schema.messages.createdAt)
          .all();
        return NextResponse.json({ data: rows.map(r => parseMessage(r as unknown as Record<string, unknown>)) });
      }

      // ── Conversations ──
      case "getConversationsByTarget": {
        const conditions = [
          eq(schema.conversations.targetType, params.targetType),
          eq(schema.conversations.targetId, params.targetId),
        ];
        if (params.companyId) {
          conditions.push(eq(schema.conversations.companyId, params.companyId));
        }
        const rows = getDb().select().from(schema.conversations)
          .where(and(...conditions))
          .all()
          .sort((a, b) => b.updatedAt - a.updatedAt);
        return NextResponse.json({ data: rows.map(snakeToCamel) });
      }
      case "createConversation": {
        getDb().insert(schema.conversations).values({
          id: params.id,
          targetType: params.targetType,
          targetId: params.targetId,
          companyId: params.companyId,
          title: params.title || "New Chat",
          createdAt: params.createdAt,
          updatedAt: params.updatedAt,
        }).run();
        return NextResponse.json({ ok: true });
      }
      case "updateConversation": {
        const updates = camelToSnake(params.updates);
        updates.updated_at = Date.now();
        getDb().update(schema.conversations)
          .set(updates)
          .where(eq(schema.conversations.id, params.id))
          .run();
        return NextResponse.json({ ok: true });
      }
      case "deleteConversation": {
        getDb().delete(schema.messages).where(eq(schema.messages.conversationId, params.id)).run();
        getDb().delete(schema.conversations).where(eq(schema.conversations.id, params.id)).run();
        return NextResponse.json({ ok: true });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
