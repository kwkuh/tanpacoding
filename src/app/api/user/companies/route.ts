import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/drizzle";
import { logApi, extractIp } from "@/lib/api-logger";

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

async function resolveUserId(req: NextRequest): Promise<string | null> {
  const token =
    req.cookies.get("ab_session")?.value ||
    req.headers.get("x-session-token");
  if (!token) return null;

  try {
    const r = await pool.query(
      `SELECT u.id FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
       WHERE s.token=$1 AND s.expires_at > NOW()`,
      [token],
    );
    return r.rows[0]?.id ?? null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  logApi({
    method: "GET",
    path: "/api/user/companies",
    type: "api",
    ip: extractIp(req),
    userAgent: req.headers.get("user-agent") || "",
  });

  const userId = await resolveUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    const db = getDb();
    const rows = db
      .select()
      .from(schema.companies)
      .where(eq(schema.companies.userId, userId))
      .all();

    return NextResponse.json({
      companies: rows.map((c) => ({
        id: c.id,
        name: c.name,
        logo: c.logo || undefined,
        gatewayUrl: c.gatewayUrl || undefined,
        model: c.model || undefined,
      })),
    });
  } catch (e) {
    console.error("[user/companies GET]", (e as Error).message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
