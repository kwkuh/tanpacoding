import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

export async function GET(req: NextRequest) {
  const token = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  if (!token) return NextResponse.json({ user: null });

  try {
    const res = await pool.query(
      `SELECT u.id, u.agent_name, u.model, u.openclaw_port, u.openclaw_token, u.status
       FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
       WHERE s.token=$1 AND s.expires_at > NOW()`,
      [token]
    );
    if (res.rows.length === 0) return NextResponse.json({ user: null });
    const u = res.rows[0];
    return NextResponse.json({
      user: { id: u.id, agentName: u.agent_name, model: u.model, port: u.openclaw_port, gatewayToken: u.openclaw_token, status: u.status }
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}
