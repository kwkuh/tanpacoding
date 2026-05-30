import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { sendPasswordResetEmail } from "@/lib/email";
import { v4 as uuid } from "uuid";
import { logApi, extractIp } from "@/lib/api-logger";

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "auth", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  try {
    const { email } = await req.json();
    if (!email) {
      return NextResponse.json({ error: "Email required" }, { status: 400 });
    }

    const db = getDb();
    const users = db.select().from(schema.users).where(eq(schema.users.email, email)).all();

    // Always return success to prevent email enumeration
    if (users.length === 0) {
      return NextResponse.json({ success: true });
    }

    const token = uuid();
    const expires = Date.now() + 60 * 60 * 1000; // 1 hour

    db.update(schema.users).set({
      resetPasswordToken: token,
      resetPasswordExpires: expires,
      updatedAt: Date.now(),
    }).where(eq(schema.users.id, users[0].id)).run();

    await sendPasswordResetEmail(email, token);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
