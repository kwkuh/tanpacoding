import { NextRequest, NextResponse } from "next/server";
import { logApi, extractIp } from "@/lib/api-logger";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "admin", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { to, subject, html } = await req.json();
    if (!to || !subject || !html) {
      return NextResponse.json({ error: "to, subject, html required" }, { status: 400 });
    }

    const { getResend } = await import("@/lib/email");
    const resend = getResend();
    const fromEmail = process.env.FROM_EMAIL || "TanpaCoding <noreply@tanpacoding.com>";

    const result = await resend.emails.send({ from: fromEmail, to, subject, html });
    return NextResponse.json({ success: true, id: result.data?.id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to send" }, { status: 500 });
  }
}
