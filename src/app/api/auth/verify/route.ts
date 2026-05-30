import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { logApi, extractIp } from "@/lib/api-logger";

export async function GET(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "GET", path: new URL(req.url).pathname, type: "auth", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(new URL("/login?error=invalid_token", req.url));
  }

  const db = getDb();
  const users = db.select().from(schema.users)
    .where(eq(schema.users.emailVerifyToken, token))
    .all();

  if (users.length === 0) {
    return NextResponse.redirect(new URL("/login?error=invalid_token", req.url));
  }

  db.update(schema.users).set({
    emailVerified: 1,
    emailVerifyToken: null,
    updatedAt: Date.now(),
  }).where(eq(schema.users.id, users[0].id)).run();

  return NextResponse.redirect(new URL("/login?verified=true", req.url));
}
