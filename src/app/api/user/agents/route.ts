import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { and, eq } from "drizzle-orm";
import { Pool } from "pg";
import { logApi, extractIp } from "@/lib/api-logger";
import { policyFor, canCreateAgent } from "@/lib/dash/plan";
import type { ServerTier } from "@/lib/dash/types";

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

// Resolve the logged-in user id from the ab_session cookie / header.
async function resolveUserId(req: NextRequest): Promise<string | null> {
  const token =
    req.cookies.get("ab_session")?.value ||
    req.headers.get("x-session-token");
  if (!token) return null;
  try {
    const r = await pool.query(
      `SELECT u.id FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
       WHERE s.token=$1 AND s.expires_at > NOW()`,
      [token]
    );
    return r.rows[0]?.id ?? null;
  } catch {
    return null;
  }
}

function userSubscription(userId: string): {
  plan: string | null;
  status: string | null;
} {
  try {
    const db = getDb();
    const u = db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .all();
    return {
      plan: u[0]?.subscriptionPlan ?? "free",
      status: u[0]?.subscriptionStatus ?? "inactive",
    };
  } catch {
    return { plan: "free", status: "inactive" };
  }
}

type Row = typeof schema.agents.$inferSelect;

function rowToAgent(r: Row) {
  const parse = <T>(s: string | null): T | undefined => {
    if (!s) return undefined;
    try {
      return JSON.parse(s) as T;
    } catch {
      return undefined;
    }
  };
  return {
    id: r.id,
    companyId: r.companyId || "",
    name: r.name,
    avatar: r.avatar || undefined,
    description: r.description || "",
    specialty: r.specialty || "general",
    role: r.role || undefined,
    model: r.model || undefined,
    systemPrompt: r.systemPrompt || undefined,
    profile: parse(r.profile),
    server: parse(r.server),
    teamEnabled: r.teamEnabled !== 0,
    provisionState: (r.provisionState || "none") as
      | "none"
      | "provisioning"
      | "ready"
      | "error",
    custom: r.custom !== 0,
    createdAt: r.createdAt,
  };
}

// ── GET /api/user/agents — list this user's agents ─────────────────
export async function GET(req: NextRequest) {
  logApi({
    method: "GET",
    path: "/api/user/agents",
    type: "api",
    ip: extractIp(req),
    userAgent: req.headers.get("user-agent") || "",
  });
  const userId = await resolveUserId(req);
  if (!userId)
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  try {
    const db = getDb();
    const rows = db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.userId, userId))
      .all();
    return NextResponse.json({ agents: rows.map(rowToAgent) });
  } catch (e) {
    console.error("[user/agents GET]", (e as Error).message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

// ── POST /api/user/agents — create or upsert an agent ──────────────
export async function POST(req: NextRequest) {
  logApi({
    method: "POST",
    path: "/api/user/agents",
    type: "api",
    ip: extractIp(req),
    userAgent: req.headers.get("user-agent") || "",
  });
  const userId = await resolveUserId(req);
  if (!userId)
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  try {
    const a = await req.json();
    if (!a?.id || !a?.name?.trim())
      return NextResponse.json({ error: "id and name required" }, { status: 400 });

    const db = getDb();
    const now = Date.now();
    const values = {
      id: String(a.id),
      companyId: a.companyId || "",
      userId,
      name: String(a.name).slice(0, 120),
      avatar: a.avatar ?? null,
      description: a.description ?? "",
      specialty: a.specialty ?? "general",
      role: a.role ?? null,
      model: a.model ?? null,
      systemPrompt: a.systemPrompt ?? null,
      profile: a.profile ? JSON.stringify(a.profile) : null,
      server: a.server ? JSON.stringify(a.server) : null,
      teamEnabled: a.teamEnabled === false ? 0 : 1,
      provisionState: a.provisionState ?? "none",
      custom: 1,
      createdAt: a.createdAt ?? now,
      updatedAt: now,
    };

    // Upsert scoped to this user (id is global PK; ownership enforced).
    const existing = db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.id, values.id))
      .all();
    const isNew = existing.length === 0;

    // ── Plan gate (server-authoritative) ───────────────────────────
    const sub = userSubscription(userId);
    const pol = policyFor(sub.plan, sub.status);

    if (isNew) {
      const count = db
        .select()
        .from(schema.agents)
        .where(eq(schema.agents.userId, userId))
        .all().length;
      const gate = canCreateAgent(count, sub.plan, sub.status);
      if (!gate.ok)
        return NextResponse.json(
          {
            error: gate.reason,
            code: "plan_required",
            plan: gate.plan,
            max: gate.max,
          },
          { status: 402 }
        );
    }

    // Server spec must be permitted by the plan.
    const wantTier = (a.server?.tier as ServerTier | undefined) ?? undefined;
    if (wantTier && !pol.tiers.includes(wantTier))
      return NextResponse.json(
        {
          error: `The ${wantTier} server tier isn't available on the ${pol.plan} plan.`,
          code: "tier_not_allowed",
          plan: pol.plan,
          tiers: pol.tiers,
        },
        { status: 402 }
      );

    if (!isNew) {
      if (existing[0].userId && existing[0].userId !== userId)
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      const { id: _id, createdAt: _c, ...patch } = values;
      db.update(schema.agents)
        .set(patch)
        .where(eq(schema.agents.id, values.id))
        .run();
    } else {
      db.insert(schema.agents).values(values).run();
    }
    return NextResponse.json({ ok: true, id: values.id });
  } catch (e) {
    console.error("[user/agents POST]", (e as Error).message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

// ── PATCH /api/user/agents — partial update (e.g. rename) ──────────
export async function PATCH(req: NextRequest) {
  logApi({
    method: "PATCH",
    path: "/api/user/agents",
    type: "api",
    ip: extractIp(req),
    userAgent: req.headers.get("user-agent") || "",
  });
  const userId = await resolveUserId(req);
  if (!userId)
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  try {
    const body = await req.json();
    const id = String(body?.id || "");
    if (!id)
      return NextResponse.json({ error: "id required" }, { status: 400 });

    const db = getDb();
    const existing = db
      .select()
      .from(schema.agents)
      .where(and(eq(schema.agents.id, id), eq(schema.agents.userId, userId)))
      .all();
    if (existing.length === 0)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const p = body.patch ?? body;
    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (p.name !== undefined) patch.name = String(p.name).slice(0, 120);
    if (p.description !== undefined) patch.description = p.description;
    if (p.specialty !== undefined) patch.specialty = p.specialty;
    if (p.role !== undefined) patch.role = p.role;
    if (p.model !== undefined) patch.model = p.model;
    if (p.systemPrompt !== undefined) patch.systemPrompt = p.systemPrompt;
    if (p.avatar !== undefined) patch.avatar = p.avatar;
    if (p.profile !== undefined)
      patch.profile = p.profile ? JSON.stringify(p.profile) : null;
    if (p.server !== undefined) {
      const sub = userSubscription(userId);
      const pol = policyFor(sub.plan, sub.status);
      const wantTier = p.server?.tier as ServerTier | undefined;
      if (wantTier && !pol.tiers.includes(wantTier))
        return NextResponse.json(
          {
            error: `The ${wantTier} server tier isn't available on the ${pol.plan} plan.`,
            code: "tier_not_allowed",
            plan: pol.plan,
            tiers: pol.tiers,
          },
          { status: 402 }
        );
      patch.server = p.server ? JSON.stringify(p.server) : null;
    }
    if (p.teamEnabled !== undefined)
      patch.teamEnabled = p.teamEnabled === false ? 0 : 1;
    if (p.provisionState !== undefined) patch.provisionState = p.provisionState;

    db.update(schema.agents)
      .set(patch)
      .where(eq(schema.agents.id, id))
      .run();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[user/agents PATCH]", (e as Error).message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

// ── DELETE /api/user/agents?id=... ─────────────────────────────────
export async function DELETE(req: NextRequest) {
  logApi({
    method: "DELETE",
    path: "/api/user/agents",
    type: "api",
    ip: extractIp(req),
    userAgent: req.headers.get("user-agent") || "",
  });
  const userId = await resolveUserId(req);
  if (!userId)
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  try {
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!id)
      return NextResponse.json({ error: "id required" }, { status: 400 });
    const db = getDb();
    db.delete(schema.agents)
      .where(and(eq(schema.agents.id, id), eq(schema.agents.userId, userId)))
      .run();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[user/agents DELETE]", (e as Error).message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
