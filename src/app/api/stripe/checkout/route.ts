import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getStripe } from "@/lib/stripe";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { Pool } from "pg";
import { logApi, extractIp } from "@/lib/api-logger";

// Dual auth: NextAuth (Google/email-NextAuth) ATAU custom ab_session (legacy agent + email/password via /api/auth/login)
async function getAuthedUserId(req: NextRequest): Promise<string | null> {
  const session = await auth();
  if (session?.user?.id) return session.user.id;

  const sessionToken = req.cookies.get("ab_session")?.value || req.headers.get("x-session-token");
  if (!sessionToken) return null;

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
  });
  try {
    const res = await pool.query(
      `SELECT u.id FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
       WHERE s.token = $1 AND s.expires_at > NOW()`,
      [sessionToken]
    );
    return res.rows[0]?.id || null;
  } catch {
    return null;
  } finally {
    await pool.end();
  }
}

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  try {
    const userId = await getAuthedUserId(req);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    let priceId = body.priceId as string | undefined;
    const planId = body.planId as string | undefined;

    // Frontend kirim planId; lookup priceId dari subscription_plans
    if (!priceId && planId) {
      const db = getDb();
      const plans = db
        .select()
        .from(schema.subscriptionPlans)
        .where(eq(schema.subscriptionPlans.id, planId))
        .all();
      if (plans.length > 0 && plans[0].stripePriceId) {
        priceId = plans[0].stripePriceId;
      }
    }

    if (!priceId) {
      return NextResponse.json(
        { error: "priceId or planId required (plan tidak ditemukan atau belum di-config Stripe)", planId },
        { status: 400 }
      );
    }

    const stripe = getStripe();
    const db = getDb();

    const users = db.select().from(schema.users).where(eq(schema.users.id, userId)).all();
    if (users.length === 0) {
      return NextResponse.json({ error: "User not found in SaaS table", userId }, { status: 404 });
    }
    const user = users[0];

    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name || undefined,
        metadata: { userId: user.id },
      });
      customerId = customer.id;
      db.update(schema.users)
        .set({ stripeCustomerId: customerId, updatedAt: Date.now() })
        .where(eq(schema.users.id, user.id))
        .run();
    }

    const checkoutSession = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${process.env.NEXTAUTH_URL || "https://tanpacoding.com"}/settings?checkout=success`,
      cancel_url: `${process.env.NEXTAUTH_URL || "https://tanpacoding.com"}/pricing?checkout=cancelled`,
      metadata: { userId: user.id, planId: planId || "" },
    });

    return NextResponse.json({ url: checkoutSession.url });
  } catch (error) {
    console.error("Stripe checkout error:", error);
    return NextResponse.json({ error: "Checkout failed", detail: String(error) }, { status: 500 });
  }
}
