import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { Pool } from "pg";

const pool = new Pool({ connectionString: "postgresql://team9:team9_password_2026@localhost:5432/team9" });

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  
  // Fetch all PG users
  const pgRes = await pool.query("SELECT * FROM ab_users ORDER BY created_at ASC");
  const pgUsers = pgRes.rows;
  
  let migrated = 0;
  let skipped = 0;
  const results: { agent: string; action: string }[] = [];

  for (const pg of pgUsers) {
    // Check if already migrated (by id)
    const existing = db.select().from(schema.users).where(eq(schema.users.id, pg.id)).all();
    
    if (existing.length > 0) {
      skipped++;
      results.push({ agent: pg.agent_name, action: "already exists — skipped" });
      continue;
    }

    // Also check by email (agent_name@tanpacoding.com)
    const email = `${pg.agent_name}@tanpacoding.com`;
    const byEmail = db.select().from(schema.users).where(eq(schema.users.email, email)).all();
    if (byEmail.length > 0) {
      skipped++;
      results.push({ agent: pg.agent_name, action: "email exists — skipped" });
      continue;
    }

    const createdAt = new Date(pg.created_at).getTime();
    const updatedAt = pg.last_login ? new Date(pg.last_login).getTime() : createdAt;

    db.insert(schema.users).values({
      id: pg.id,
      email: email,
      name: pg.agent_name,
      passwordHash: pg.pin_hash, // Keep the original PIN hash
      stripeCustomerId: null,
      subscriptionPlan: "free",
      subscriptionStatus: "active", // They're active users
      stripeSubscriptionId: null,
      credits: 0,
      isAdmin: 0,
      emailVerified: 1, // Legacy users are verified by default
      emailVerifyToken: null,
      resetPasswordToken: null,
      resetPasswordExpires: null,
      image: null,
      provider: "agent-pin", // Mark as legacy PIN auth
      createdAt,
      updatedAt,
    }).run();

    migrated++;
    results.push({ agent: pg.agent_name, action: "migrated" });
  }

  return NextResponse.json({
    success: true,
    total: pgUsers.length,
    migrated,
    skipped,
    results,
  });
}
