import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Pool } from "pg";
import DashClient from "./dash-client";

interface SessionUser {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  plan: string;
  credits: number;
}

const pgPool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

async function getSessionUser(): Promise<SessionUser | null> {
  const c = await cookies();
  const token = c.get("ab_session")?.value;
  if (!token) return null;

  try {
    const sess = await pgPool.query(
      `SELECT s.user_id AS uid, u.agent_name, u.email
         FROM ab_sessions s
         LEFT JOIN ab_users u ON u.id = s.user_id
        WHERE s.token = $1 AND s.expires_at > now()`,
      [token]
    );
    const row = sess.rows[0];
    if (!row?.uid) return null;

    let name = row.email ? row.email.split("@")[0] : row.agent_name || "user";
    let email = row.email || `${row.agent_name}@taco.local`;
    let isAdmin = false;
    let plan = "free";
    let credits = 0;

    // Try SaaS record (SQLite). If that fails or is missing, fall back to PG only.
    try {
      const { getDb, schema } = await import("@/lib/drizzle");
      const { eq } = await import("drizzle-orm");
      const db = getDb();
      const saas = db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, row.uid))
        .get();
      if (saas) {
        name = saas.name || name;
        email = saas.email || email;
        isAdmin = Boolean(saas.isAdmin);
        plan = saas.subscriptionPlan || "free";
        credits = saas.credits || 0;
      }
    } catch (e) {
      console.error("[dash] sqlite lookup failed:", e);
    }

    return {
      id: row.uid,
      name,
      email,
      isAdmin,
      plan,
      credits,
    };
  } catch (e) {
    console.error("[dash] getSessionUser failed:", e);
    return null;
  }
}

export default async function DashPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/dash");
  }
  return <DashClient user={user} />;
}
