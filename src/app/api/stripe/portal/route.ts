import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getStripe } from "@/lib/stripe";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { Pool } from "pg";

// Dual auth: NextAuth ATAU custom ab_session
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
  try {
    const userId = await getAuthedUserId(req);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    const users = db.select().from(schema.users).where(eq(schema.users.id, userId)).all();
    if (users.length === 0 || !users[0].stripeCustomerId) {
      return NextResponse.json({ error: "No billing account found. Subscribe first." }, { status: 404 });
    }

    const stripe = getStripe();
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: users[0].stripeCustomerId,
      return_url: `${process.env.NEXTAUTH_URL || "https://tanpacoding.com"}/settings`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (error) {
    console.error("Stripe portal error:", error);
    return NextResponse.json({ error: "Portal failed", detail: String(error) }, { status: 500 });
  }
}
