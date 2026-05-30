import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { logApi, extractIp } from "@/lib/api-logger";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "auth", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const token = req.cookies.get("ab_session")?.value;
  if (token) {
    await pool.query("DELETE FROM ab_sessions WHERE token=$1", [token]).catch(() => {});
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set("ab_session", "", { maxAge: 0, path: "/" });
  return res;
}
