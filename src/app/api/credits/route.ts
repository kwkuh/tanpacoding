// GET /api/credits — balance + last 20 usage events for the signed-in user.
import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

export async function GET(req: NextRequest) {
  const cookieToken = req.cookies.get("ab_session")?.value;
  if (!cookieToken) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    const userRes = await pool.query(
      `SELECT u.id, u.credits, u.credits_lifetime_used, u.credits_plan
       FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
       WHERE s.token=$1 AND s.expires_at>NOW()`,
      [cookieToken],
    );
    if (userRes.rows.length === 0) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const u = userRes.rows[0];

    const logs = await pool.query(
      `SELECT model, tokens_input, tokens_output, cost_credits, balance_after, created_at
       FROM ab_credit_logs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20`,
      [u.id],
    );

    return NextResponse.json({
      balance: parseFloat(u.credits),
      lifetimeUsed: parseFloat(u.credits_lifetime_used),
      plan: u.credits_plan,
      logs: logs.rows.map((r) => ({
        model: r.model,
        tokensIn: r.tokens_input,
        tokensOut: r.tokens_output,
        cost: parseFloat(r.cost_credits),
        balanceAfter: parseFloat(r.balance_after),
        ts: r.created_at,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || err) }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
