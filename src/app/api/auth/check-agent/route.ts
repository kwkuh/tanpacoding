import { NextResponse } from "next/server";
import { headers as nextHeaders } from "next/headers";
import { Pool } from "pg";
import crypto from "crypto";
import { auth } from "@/lib/auth";
import { logApi, extractIp } from "@/lib/api-logger";
import { trackLogin } from "@/lib/login-tracker";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

export async function GET() {
  logApi({ method: "GET", path: "/auth/check-agent", type: "auth" });
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ hasAgent: false, error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;
    const client = await pool.connect();

    try {
      const res = await client.query("SELECT * FROM ab_users WHERE id=$1", [userId]);

      if (res.rows.length === 0) {
        logApi({ method: "GET", path: "/api/auth/check-agent", type: "auth", status: 200, responseSummary: { hasAgent: false } });
      return NextResponse.json({ hasAgent: false });
      }

      const user = res.rows[0];

      // Create a PG session for this user
      const sessionToken = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await client.query(
        "INSERT INTO ab_sessions (user_id, token, expires_at) VALUES ($1,$2,$3)",
        [userId, sessionToken, expiresAt]
      );
      const hdrs = await nextHeaders(); trackLogin({ userId, email: session?.user?.email || "", ip: hdrs.get("x-forwarded-for") || hdrs.get("x-real-ip") || "unknown", userAgent: hdrs.get("user-agent") || "", method: "google" });

      const response = NextResponse.json({
        hasAgent: true,
        user: {
          id: user.id,
          agentName: user.agent_name,
          model: user.model,
          port: user.openclaw_port,
          gatewayToken: user.openclaw_token,
          status: user.status,
          email: session.user?.email || "",
          isAdmin: (() => { try { const db = getDb(); const s = db.select().from(schema.users).where(eq(schema.users.id, user.id)).get(); return s?.isAdmin === 1; } catch { return false; } })(),
        },
        sessionToken,
      });
      response.cookies.set("ab_session", sessionToken, {
        httpOnly: true,
        secure: false,
        maxAge: 30 * 24 * 60 * 60,
        path: "/",
      });
      return response;
    } finally {
      client.release();
    }
  } catch (e: any) {
    console.error("Check agent error:", e);
    return NextResponse.json({ hasAgent: false, error: e.message }, { status: 500 });
  }
}
