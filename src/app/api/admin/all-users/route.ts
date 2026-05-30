import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { Pool } from "pg";
import { hash } from "bcryptjs";
import { v4 as uuid } from "uuid";
import { logApi, extractIp } from "@/lib/api-logger";

const pool = new Pool({ connectionString: "postgresql://team9:team9_password_2026@localhost:5432/team9" });

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

// GET — list all users (enriched with PG agent data)
export async function GET(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "GET", path: new URL(req.url).pathname, type: "admin", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const sqliteUsers = db.select().from(schema.users).all();

  let pgAgentMap: Record<string, any> = {};
  try {
    const pgRes = await pool.query("SELECT * FROM ab_users");
    for (const row of pgRes.rows) {
      pgAgentMap[row.id] = row;
    }
  } catch {}

  const enriched = sqliteUsers.map(u => {
    const pg = pgAgentMap[u.id];
    return {
      ...u,
      agentName: pg?.agent_name || null,
      agentModel: pg?.model || null,
      agentPort: pg?.openclaw_port || null,
      agentStatus: pg?.status || null,
      lastLogin: pg?.last_login || null,
      telegramToken: pg?.telegram_token || null,
      telegramUsername: pg?.telegram_username || null,
      pinHash: pg?.pin_hash ? true : false, // bool only, not the hash
    };
  });

  return NextResponse.json({ users: enriched });
}

// PATCH — update user fields (admin can edit anything)
export async function PATCH(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "PATCH", path: new URL(req.url).pathname, type: "admin", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { userId, action } = body;
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const db = getDb();

  // ── Action: update basic fields ──
  if (!action || action === "update") {
    const { isAdmin, subscriptionPlan, subscriptionStatus, credits, email, name } = body;
    const updates: Record<string, unknown> = { updatedAt: Date.now() };
    
    if (isAdmin !== undefined) updates.isAdmin = isAdmin ? 1 : 0;
    if (subscriptionPlan !== undefined) updates.subscriptionPlan = subscriptionPlan;
    if (subscriptionStatus !== undefined) updates.subscriptionStatus = subscriptionStatus;
    if (credits !== undefined) updates.credits = credits;
    if (name !== undefined) updates.name = name;
    
    if (email !== undefined) {
      // Check email uniqueness
      const existing = db.select().from(schema.users)
        .where(eq(schema.users.email, email.trim().toLowerCase()))
        .all();
      if (existing.length > 0 && existing[0].id !== userId) {
        return NextResponse.json({ error: "Email already in use by another user" }, { status: 400 });
      }
      updates.email = email.trim().toLowerCase();
    }

    db.update(schema.users).set(updates).where(eq(schema.users.id, userId)).run();
    return NextResponse.json({ success: true });
  }

  // ── Action: admin reset password (set new password directly, no email) ──
  if (action === "reset-password") {
    const { newPassword } = body;
    if (!newPassword || newPassword.length < 4) {
      return NextResponse.json({ error: "Password must be at least 4 characters" }, { status: 400 });
    }
    const passwordHash = await hash(newPassword, 12);
    db.update(schema.users).set({
      passwordHash,
      resetPasswordToken: null,
      resetPasswordExpires: null,
      updatedAt: Date.now(),
    }).where(eq(schema.users.id, userId)).run();
    return NextResponse.json({ success: true, message: "Password reset successfully" });
  }

  // ── Action: send reset email to user ──
  if (action === "send-reset-email") {
    const users = db.select().from(schema.users).where(eq(schema.users.id, userId)).all();
    if (users.length === 0) return NextResponse.json({ error: "User not found" }, { status: 404 });
    
    const user = users[0];
    if (!user.email) return NextResponse.json({ error: "User has no email" }, { status: 400 });

    const token = uuid();
    const expires = Date.now() + 60 * 60 * 1000;
    db.update(schema.users).set({
      resetPasswordToken: token,
      resetPasswordExpires: expires,
      updatedAt: Date.now(),
    }).where(eq(schema.users.id, userId)).run();

    // Send email
    try {
      const { sendPasswordResetEmail } = await import("@/lib/email");
      await sendPasswordResetEmail(user.email, token);
      return NextResponse.json({ success: true, message: "Reset email sent to " + user.email });
    } catch (e: any) {
      return NextResponse.json({ error: "Failed to send email: " + e.message }, { status: 500 });
    }
  }

  // ── Action: reset PIN (update in PG) ──
  if (action === "reset-pin") {
    const { newPin } = body;
    if (!newPin || newPin.length < 4) {
      return NextResponse.json({ error: "PIN must be at least 4 digits" }, { status: 400 });
    }
    const pinHash = await hash(newPin.toString(), 10);
    const client = await pool.connect();
    try {
      await client.query("UPDATE ab_users SET pin_hash=$1 WHERE id=$2", [pinHash, userId]);
      return NextResponse.json({ success: true, message: "PIN reset successfully" });
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 500 });
    } finally {
      client.release();
    }
  }

  // ── Action: toggle email verified ──
  if (action === "toggle-verified") {
    const users = db.select().from(schema.users).where(eq(schema.users.id, userId)).all();
    if (users.length === 0) return NextResponse.json({ error: "User not found" }, { status: 404 });
    const current = users[0].emailVerified;
    db.update(schema.users).set({
      emailVerified: current === 1 ? 0 : 1,
      updatedAt: Date.now(),
    }).where(eq(schema.users.id, userId)).run();
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action: " + action }, { status: 400 });
}

// DELETE — remove user from both SQLite and PG
export async function DELETE(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "DELETE", path: new URL(req.url).pathname, type: "admin", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const db = getDb();
  
  // Delete from SQLite
  db.delete(schema.users).where(eq(schema.users.id, userId)).run();

  // Delete from PG
  try {
    const client = await pool.connect();
    try {
      await client.query("DELETE FROM ab_users WHERE id=$1", [userId]);
    } finally {
      client.release();
    }
  } catch {}

  return NextResponse.json({ success: true });
}
