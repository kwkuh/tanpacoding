import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import {
  saveBlueprint,
  listBlueprints,
  userStats,
} from "@/lib/blueprints-store";
import { getBlueprint as getTemplate } from "@/lib/landing/blueprint-library";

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

/**
 * GET /api/blueprints — list blueprints for the current user + stats.
 */
export async function GET(req: NextRequest) {
  const userId = await resolveUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "auth required" }, { status: 401 });
  }
  const items = listBlueprints(userId, 100);
  const stats = userStats(userId);
  return NextResponse.json({
    items: items.map((b) => ({
      id: b.id,
      idea: b.idea,
      productName: b.product_name,
      category: b.category,
      readinessScore: b.readiness_score,
      traeHandoffs: b.trae_handoffs,
      createdAt: b.created_at,
    })),
    stats,
  });
}

/**
 * POST /api/blueprints — persist a blueprint (anonymous or authed).
 *
 * Body: { idea: string, customBody?: Blueprint }
 * If customBody not provided, we re-match the idea against the library.
 */
export async function POST(req: NextRequest) {
  const userId = await resolveUserId(req);
  let body: { idea?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  const idea = String(body?.idea || "").trim();
  if (!idea) {
    return NextResponse.json({ error: "idea required" }, { status: 400 });
  }
  const tpl = getTemplate(idea);
  const saved = saveBlueprint({
    userId,
    idea,
    productName: tpl.productName,
    category: tpl.category,
    readinessScore: tpl.readinessScore,
    body: tpl,
    traePrompt: tpl.traePrompt,
  });
  return NextResponse.json({
    id: saved.id,
    productName: saved.product_name,
    readinessScore: saved.readiness_score,
    createdAt: saved.created_at,
  });
}
