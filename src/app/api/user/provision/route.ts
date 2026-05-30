import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { Pool } from "pg";
import crypto from "crypto";
import { logApi, extractIp } from "@/lib/api-logger";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

/**
 * POST /api/user/provision
 * Auto-creates a personal company for the user if they don't have one.
 * Called after login / on app init.
 */
export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const token = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  if (!token) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  try {
    // Get user from PG
    const pgSession = await pool.query(
      `SELECT u.id, u.agent_name, u.model, u.openclaw_port, u.openclaw_token, u.status
       FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
       WHERE s.token=$1 AND s.expires_at > NOW()`,
      [token]
    );
    if (pgSession.rows.length === 0) {
      return NextResponse.json({ error: "Session expired" }, { status: 401 });
    }

    const pgUser = pgSession.rows[0];
    const userId = pgUser.id;
    const db = getDb();

    // Check if user already has a company
    const existing = db.select().from(schema.companies)
      .where(eq(schema.companies.userId, userId))
      .all();

    if (existing.length > 0) {
      // Already provisioned
      return NextResponse.json({ 
        ok: true, 
        provisioned: false,
        company: {
          id: existing[0].id,
          name: existing[0].name,
        }
      });
    }

    // Create personal company linked to user's OpenClaw gateway
    const now = Date.now();
    const companyId = crypto.randomUUID();
    const companyName = pgUser.agent_name.charAt(0).toUpperCase() + pgUser.agent_name.slice(1) + "'s Workspace";
    
    // Gateway URL uses internal localhost since server-side
    const gatewayUrl = `ws://127.0.0.1:${pgUser.openclaw_port}`;

    db.insert(schema.companies).values({
      id: companyId,
      name: companyName,
      description: `Personal workspace for ${pgUser.agent_name}`,
      runtimeType: "openclaw",
      gatewayUrl,
      gatewayToken: pgUser.openclaw_token,
      model: pgUser.model || "bailian/qwen3.5-plus",
      userId,
      createdAt: now,
      updatedAt: now,
    }).run();

    return NextResponse.json({
      ok: true,
      provisioned: true,
      company: {
        id: companyId,
        name: companyName,
      },
    });
  } catch (e: any) {
    console.error("[user/provision] Error:", e.message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
