import { NextRequest, NextResponse } from "next/server";
import { logApi, extractIp } from "@/lib/api-logger";

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "admin", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  const { password } = await req.json();
  if (password !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set("ab_admin", password, { httpOnly: true, secure: false, maxAge: 8 * 60 * 60, path: "/" });
  return res;
}
