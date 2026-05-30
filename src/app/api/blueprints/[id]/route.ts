import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import {
  getBlueprint,
  incrementHandoff,
  deleteBlueprint,
} from "@/lib/blueprints-store";

const pgPool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

async function resolveUserId(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get("ab_session")?.value;
  if (!token) return null;
  try {
    const r = await pgPool.query(
      "SELECT user_id FROM ab_sessions WHERE token = $1 AND expires_at > now()",
      [token]
    );
    return r.rows[0]?.user_id || null;
  } catch {
    return null;
  }
}

/** GET /api/blueprints/:id — return the full blueprint body. */
export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;
  const bp = getBlueprint(id);
  if (!bp) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({
    id: bp.id,
    idea: bp.idea,
    productName: bp.product_name,
    category: bp.category,
    readinessScore: bp.readiness_score,
    body: JSON.parse(bp.body_json),
    traePrompt: bp.trae_prompt,
    traeHandoffs: bp.trae_handoffs,
    createdAt: bp.created_at,
  });
}

/** POST /api/blueprints/:id — log a Trae handoff (called when user clicks "Copy to Trae"). */
export async function POST(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;
  if (!getBlueprint(id)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  incrementHandoff(id);
  return NextResponse.json({ ok: true });
}

/** DELETE /api/blueprints/:id */
export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;
  const userId = await resolveUserId(req);
  if (!userId) return NextResponse.json({ error: "auth required" }, { status: 401 });
  const ok = deleteBlueprint(id, userId);
  return NextResponse.json({ ok });
}
