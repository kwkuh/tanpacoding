import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { logApi, extractIp } from "@/lib/api-logger";
import { trackLogin } from "@/lib/login-tracker";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "auth", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  try {
    const body = await req.json();
    const { agentName, pin, email, password } = body;

    // ─── Method 1: Agent Name + PIN ───
    if (agentName && pin) {
      const name = agentName.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 32);

      const client = await pool.connect();
      try {
        const res = await client.query("SELECT * FROM ab_users WHERE agent_name=$1", [name]);
        if (res.rows.length === 0) {
          return NextResponse.json({ error: "Agent not found" }, { status: 401 });
        }

        const user = res.rows[0];
        const valid = await bcrypt.compare(pin.toString(), user.pin_hash);
        if (!valid) {
          return NextResponse.json({ error: "Wrong PIN" }, { status: 401 });
        }

        // Update last login
        await client.query("UPDATE ab_users SET last_login=NOW() WHERE id=$1", [user.id]);
        trackLogin({ userId: user.id, email: user.email || "", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "", method: "pin" });

        // Create session
        const sessionToken = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        await client.query(
          "INSERT INTO ab_sessions (user_id, token, expires_at) VALUES ($1,$2,$3)",
          [user.id, sessionToken, expiresAt]
        );

        const response = NextResponse.json({
          ok: true,
          user: {
            id: user.id,
            agentName: user.agent_name,
            model: user.model,
            port: user.openclaw_port,
            gatewayToken: user.openclaw_token,
            status: user.status,
            email: "",
            isAdmin: (() => { try { const db = getDb(); const s = db.select().from(schema.users).where(eq(schema.users.id, user.id)).get(); return s?.isAdmin === 1; } catch { return false; } })(),
          },
          sessionToken,
        });
        response.cookies.set("ab_session", sessionToken, { httpOnly: true, secure: false, maxAge: 30 * 24 * 60 * 60, path: "/" });
        return response;
      } finally {
        client.release();
      }
    }

    // ─── Method 2: Email + Password ───
    if (email && password) {
      const normalizedEmail = email.trim().toLowerCase();

      // Look up user in SQLite by email
      const db = getDb();
      const saasUsers = db.select().from(schema.users)
        .where(eq(schema.users.email, normalizedEmail))
        .all();

      if (saasUsers.length === 0) {
        return NextResponse.json({ error: "Account not found" }, { status: 401 });
      }

      const saasUser = saasUsers[0];

      // Verify password against SQLite password_hash
      if (!saasUser.passwordHash) {
        return NextResponse.json({ error: "This account uses a different sign-in method" }, { status: 401 });
      }

      const valid = await bcrypt.compare(password, saasUser.passwordHash);
      if (!valid) {
        return NextResponse.json({ error: "Wrong password" }, { status: 401 });
      }

      // Get the PG user data using the same user ID
      const client = await pool.connect();
      try {
        const pgRes = await client.query("SELECT * FROM ab_users WHERE id=$1", [saasUser.id]);
        if (pgRes.rows.length === 0) {
          return NextResponse.json({ error: "Agent data not found for this account" }, { status: 401 });
        }

        const user = pgRes.rows[0];

        // Update last login
        await client.query("UPDATE ab_users SET last_login=NOW() WHERE id=$1", [user.id]);
        trackLogin({ userId: user.id, email: normalizedEmail, ip: extractIp(req), userAgent: req.headers.get("user-agent") || "", method: "email" });

        // Create session
        const sessionToken = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        await client.query(
          "INSERT INTO ab_sessions (user_id, token, expires_at) VALUES ($1,$2,$3)",
          [user.id, sessionToken, expiresAt]
        );

        const response = NextResponse.json({
          ok: true,
          user: {
            id: user.id,
            agentName: user.agent_name,
            model: user.model,
            port: user.openclaw_port,
            gatewayToken: user.openclaw_token,
            status: user.status,
            email: normalizedEmail,
            isAdmin: (() => { try { const db = getDb(); const s = db.select().from(schema.users).where(eq(schema.users.id, user.id)).get(); return s?.isAdmin === 1; } catch { return false; } })(),
          },
          sessionToken,
        });
        response.cookies.set("ab_session", sessionToken, { httpOnly: true, secure: false, maxAge: 30 * 24 * 60 * 60, path: "/" });
        return response;
      } finally {
        client.release();
      }
    }

    return NextResponse.json({ error: "Agent name + PIN or Email + Password required" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Login failed" }, { status: 500 });
  }
}
