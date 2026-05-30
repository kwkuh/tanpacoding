import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { hash } from "bcryptjs";
import { logApi, extractIp } from "@/lib/api-logger";

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "auth", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  try {
    const { token, password } = await req.json();
    if (!token || !password) {
      return NextResponse.json({ error: "Token and password required" }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    }

    const db = getDb();
    const users = db.select().from(schema.users)
      .where(eq(schema.users.resetPasswordToken, token))
      .all();

    if (users.length === 0) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 400 });
    }

    const user = users[0];
    if (user.resetPasswordExpires && user.resetPasswordExpires < Date.now()) {
      return NextResponse.json({ error: "Token expired" }, { status: 400 });
    }

    const passwordHash = await hash(password, 12);

    db.update(schema.users).set({
      passwordHash,
      resetPasswordToken: null,
      resetPasswordExpires: null,
      updatedAt: Date.now(),
    }).where(eq(schema.users.id, user.id)).run();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
