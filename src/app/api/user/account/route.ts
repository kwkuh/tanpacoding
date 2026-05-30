import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { logApi, extractIp } from "@/lib/api-logger";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

// ═══════════════════════════════════════════════════════════════
// GET /api/user/account — full user data from SQLite + PG
// Auth: ab_session cookie or x-session-token header
// ═══════════════════════════════════════════════════════════════
export async function GET(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "GET", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const sessionToken = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  if (!sessionToken) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  try {
    // 1. Get user from PG via session
    const pgSession = await pool.query(
      `SELECT u.id, u.agent_name, u.model, u.status, u.created_at, u.last_login, u.telegram_username
       FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
       WHERE s.token=$1 AND s.expires_at > NOW()`,
      [sessionToken]
    );

    if (pgSession.rows.length === 0) {
      return NextResponse.json({ error: "Session expired" }, { status: 401 });
    }

    const pgUser = pgSession.rows[0];

    // 2. Get SaaS data from SQLite by same ID
    const db = getDb();
    const saasUsers = db.select().from(schema.users).where(eq(schema.users.id, pgUser.id)).all();

    // 3. Get subscription plan details if user has one
    let planDetails = null;
    if (saasUsers.length > 0 && saasUsers[0].subscriptionPlan) {
      const userPlan = saasUsers[0].subscriptionPlan.toLowerCase();
      const plans = db.select().from(schema.subscriptionPlans)
        .where(sql`LOWER(${schema.subscriptionPlans.name}) = ${userPlan}`)
        .all();
      if (plans.length > 0) {
        const p = plans[0];
        planDetails = {
          id: p.id,
          name: p.name,
          description: p.description,
          price: p.price,
          currency: p.currency,
          interval: p.interval,
          features: p.features ? JSON.parse(p.features) : [],
          maxAgents: p.maxAgents,
          maxMessages: p.maxMessages,
        };
      }
    }

    // 4. Get all available plans for upgrade display
    const allPlans = db.select().from(schema.subscriptionPlans)
      .all()
      .filter(p => p.isActive === 1)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        price: p.price,
        currency: p.currency,
        interval: p.interval,
        features: p.features ? JSON.parse(p.features) : [],
        maxAgents: p.maxAgents,
        maxMessages: p.maxMessages,
      }));

    const saas = saasUsers[0] || null;

    return NextResponse.json({
      user: {
        // Core identity
        id: pgUser.id,
        email: saas?.email || `${pgUser.agent_name}@tanpacoding.com`,
        name: saas?.name || pgUser.agent_name,
        image: saas?.image || null,
        provider: saas?.provider || "agent-pin",
        emailVerified: saas?.emailVerified === 1,

        // Agent info (from PG) — NO port exposed
        agentName: pgUser.agent_name,
        agentModel: pgUser.model,
        agentStatus: pgUser.status,
        telegramUsername: pgUser.telegram_username || null,

        // Subscription
        subscriptionPlan: saas?.subscriptionPlan || "free",
        subscriptionStatus: saas?.subscriptionStatus || "inactive",
        stripeCustomerId: saas?.stripeCustomerId || null,
        hasStripe: !!saas?.stripeCustomerId,

        // Credits & limits
        credits: saas?.credits || 0,
        isAdmin: saas?.isAdmin === 1,

        // Dates
        createdAt: saas?.createdAt || new Date(pgUser.created_at).getTime(),
        updatedAt: saas?.updatedAt || null,
        lastLogin: pgUser.last_login ? new Date(pgUser.last_login).getTime() : null,
      },
      plan: planDetails,
      availablePlans: allPlans,
    });
  } catch (e: any) {
    console.error("[user/account] Error:", e.message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

// ═══════════════════════════════════════════════════════════════
// POST /api/user/account — update profile fields
// ═══════════════════════════════════════════════════════════════
export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const sessionToken = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  if (!sessionToken) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  try {
    // Verify session
    const pgSession = await pool.query(
      `SELECT u.id FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
       WHERE s.token=$1 AND s.expires_at > NOW()`,
      [sessionToken]
    );
    if (pgSession.rows.length === 0) return NextResponse.json({ error: "Session expired" }, { status: 401 });

    const userId = pgSession.rows[0].id;
    const body = await req.json();
    const { action } = body;

    const db = getDb();

    if (action === "update-profile") {
      const { name, image, email } = body;
      const updates: Record<string, any> = { updatedAt: Date.now() };
      if (name !== undefined) updates.name = name.trim().slice(0, 100);
      if (image !== undefined) updates.image = image;
      if (email !== undefined) {
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) {
          return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
        }
        // Check uniqueness
        const existing = db.select().from(schema.users)
          .where(eq(schema.users.email, email.trim().toLowerCase()))
          .all();
        if (existing.length > 0 && existing[0].id !== userId) {
          return NextResponse.json({ error: "Email already in use" }, { status: 409 });
        }
        updates.email = email.trim().toLowerCase();
        updates.emailVerified = 0; // Reset verification on email change
      }

      db.update(schema.users).set(updates).where(eq(schema.users.id, userId)).run();
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e: any) {
    console.error("[user/account POST] Error:", e.message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
