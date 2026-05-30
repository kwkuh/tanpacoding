import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq, desc, sql } from "drizzle-orm";
import { logApi, extractIp } from "@/lib/api-logger";

// ═══════════════════════════════════════════════════════════════
// GRAVITY PARTNER API
// ═══════════════════════════════════════════════════════════════
// Endpoint for Gravity team to query TanpaCoding user data.
// Auth: Bearer token = GRAVITY_PARTNER_TOKEN (shared secret)
//
// GET /api/partners/gravity
//   ?action=users          → all users (email, name, provider, plan, created)
//   ?action=user&email=x   → single user detail
//   ?action=stats           → aggregate stats
//   ?action=active-users    → users active in last 7 days
//   ?action=google-users    → only Google OAuth users (with gmail data)
//
// POST /api/partners/gravity
//   { action: "user-context", email: "..." }  → full user context for ad targeting
//   { action: "bulk-emails" }                 → all user emails for cohort matching
//   { action: "event", email, event, meta }   → log event from Gravity side
// ═══════════════════════════════════════════════════════════════

function authenticate(req: NextRequest): boolean {
  const auth = req.headers.get("authorization") || req.headers.get("x-api-key") || "";
  const provided = auth.replace(/^Bearer\s+/i, "").trim();
  if (!provided) return false;

  // Check DB tokens first
  try {
    const db = getDb();
    const rows = db.select().from(schema.partnerTokens)
      .where(eq(schema.partnerTokens.token, provided))
      .all();

    if (rows.length > 0) {
      const t = rows[0];
      // Check active
      if (t.isActive !== 1) return false;
      // Check expiry
      if (t.expiresAt && t.expiresAt < Date.now()) return false;
      // Update usage stats (fire-and-forget)
      db.update(schema.partnerTokens).set({
        lastUsedAt: Date.now(),
        requestCount: (t.requestCount || 0) + 1,
      }).where(eq(schema.partnerTokens.id, t.id)).run();
      return true;
    }
  } catch { /* DB not ready, fall through */ }

  // Fallback: env token (legacy)
  const envToken = process.env.GRAVITY_PARTNER_TOKEN;
  if (envToken && provided === envToken) return true;

  return false;
}

function forbidden() {
  return NextResponse.json({ error: "Unauthorized. Provide valid Bearer token or x-api-key header." }, { status: 401 });
}

function sanitizeUser(u: any) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    image: u.image,
    provider: u.provider, // "google" or "credentials"
    isGoogleUser: u.provider === "google",
    subscriptionPlan: u.subscriptionPlan,
    subscriptionStatus: u.subscriptionStatus,
    emailVerified: u.emailVerified === 1,
    createdAt: u.createdAt,
    createdAtISO: new Date(u.createdAt).toISOString(),
    updatedAt: u.updatedAt,
  };
}

// ═══════════════════════════════════════════════════════════════
// GET — read-only queries
// ═══════════════════════════════════════════════════════════════
export async function GET(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "GET", path: new URL(req.url).pathname, type: "partner", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  if (!authenticate(req)) return forbidden();

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action") || "stats";
  const db = getDb();

  // ── Stats ──────────────────────────────────────────────
  if (action === "stats") {
    const allUsers = db.select().from(schema.users).all();
    const googleUsers = allUsers.filter(u => u.provider === "google");
    const credUsers = allUsers.filter(u => u.provider === "credentials");
    const verified = allUsers.filter(u => u.emailVerified === 1);
    const plans: Record<string, number> = {};
    allUsers.forEach(u => { plans[u.subscriptionPlan || "free"] = (plans[u.subscriptionPlan || "free"] || 0) + 1; });

    const sevenDaysAgo = Date.now() - 7 * 86400000;
    const recentUsers = allUsers.filter(u => u.createdAt > sevenDaysAgo);

    return NextResponse.json({
      totalUsers: allUsers.length,
      googleUsers: googleUsers.length,
      credentialUsers: credUsers.length,
      emailVerified: verified.length,
      planBreakdown: plans,
      newUsersLast7Days: recentUsers.length,
      lastUpdated: new Date().toISOString(),
    });
  }

  // ── All users ──────────────────────────────────────────
  if (action === "users") {
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
    const offset = parseInt(searchParams.get("offset") || "0");
    const allUsers = db.select().from(schema.users).orderBy(desc(schema.users.createdAt)).limit(limit).offset(offset).all();
    return NextResponse.json({
      users: allUsers.map(sanitizeUser),
      count: allUsers.length,
      limit,
      offset,
    });
  }

  // ── Single user by email ───────────────────────────────
  if (action === "user") {
    const email = searchParams.get("email");
    if (!email) return NextResponse.json({ error: "email param required" }, { status: 400 });

    const users = db.select().from(schema.users).where(eq(schema.users.email, email)).all();
    if (users.length === 0) return NextResponse.json({ error: "User not found" }, { status: 404 });

    return NextResponse.json({ user: sanitizeUser(users[0]) });
  }

  // ── Google OAuth users only ────────────────────────────
  if (action === "google-users") {
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
    const googleUsers = db.select().from(schema.users)
      .where(eq(schema.users.provider, "google"))
      .orderBy(desc(schema.users.createdAt))
      .limit(limit)
      .all();

    return NextResponse.json({
      users: googleUsers.map(sanitizeUser),
      count: googleUsers.length,
    });
  }

  // ── Active users (last 7 days) ─────────────────────────
  if (action === "active-users") {
    const daysBack = parseInt(searchParams.get("days") || "7");
    const since = Date.now() - daysBack * 86400000;
    const activeUsers = db.select().from(schema.users)
      .where(sql`${schema.users.updatedAt} > ${since}`)
      .orderBy(desc(schema.users.updatedAt))
      .all();

    return NextResponse.json({
      users: activeUsers.map(sanitizeUser),
      count: activeUsers.length,
      since: new Date(since).toISOString(),
    });
  }

  return NextResponse.json({ error: `Unknown action: ${action}`, available: ["stats", "users", "user", "google-users", "active-users"] }, { status: 400 });
}

// ═══════════════════════════════════════════════════════════════
// POST — richer queries + event logging
// ═══════════════════════════════════════════════════════════════
export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "partner", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  if (!authenticate(req)) return forbidden();

  const body = await req.json();
  const { action } = body;
  const db = getDb();

  // ── User context for ad targeting ──────────────────────
  if (action === "user-context") {
    const { email } = body;
    if (!email) return NextResponse.json({ error: "email required" }, { status: 400 });

    const users = db.select().from(schema.users).where(eq(schema.users.email, email)).all();
    if (users.length === 0) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const u = users[0];
    const daysSinceSignup = Math.floor((Date.now() - u.createdAt) / 86400000);

    return NextResponse.json({
      user: {
        email: u.email,
        name: u.name,
        provider: u.provider,
        isGoogleUser: u.provider === "google",
        subscriptionPlan: u.subscriptionPlan,
        subscriptionStatus: u.subscriptionStatus,
        emailVerified: u.emailVerified === 1,
        daysSinceSignup,
        accountAge: daysSinceSignup < 7 ? "new" : daysSinceSignup < 30 ? "recent" : "established",
        signupDate: new Date(u.createdAt).toISOString(),
      },
    });
  }

  // ── Bulk emails for cohort matching ────────────────────
  if (action === "bulk-emails") {
    const providerFilter = body.provider; // optional: "google" or "credentials"
    let query = db.select({ email: schema.users.email, provider: schema.users.provider }).from(schema.users);
    
    let allUsers;
    if (providerFilter) {
      allUsers = query.where(eq(schema.users.provider, providerFilter)).all();
    } else {
      allUsers = query.all();
    }

    return NextResponse.json({
      emails: allUsers.map(u => u.email),
      count: allUsers.length,
      provider: providerFilter || "all",
    });
  }

  // ── Event logging (Gravity → TanpaCoding) ────────────────────
  if (action === "event") {
    const { email, event, meta } = body;
    // Log to console for now — can extend to DB table later
    console.log(`[gravity-event] ${event} | user:${email || "unknown"} | meta:${JSON.stringify(meta || {})}`);

    return NextResponse.json({ received: true, event, timestamp: new Date().toISOString() });
  }

  return NextResponse.json({ error: `Unknown action: ${action}`, available: ["user-context", "bulk-emails", "event"] }, { status: 400 });
}
