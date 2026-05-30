import { NextRequest, NextResponse } from "next/server";
import { logApi, extractIp } from "@/lib/api-logger";

const PARTNER_TOKEN = process.env.GRAVITY_PARTNER_TOKEN;
const PARTNER_API = "https://tanpacoding.com/api/partners/gravity";

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "gravity", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  try {
    if (!PARTNER_TOKEN) return NextResponse.json({ ok: false });

    const { event, email, meta } = await req.json();
    if (!event) return NextResponse.json({ ok: false });

    const authHeader = "Bearer " + PARTNER_TOKEN;

    const res = await fetch(PARTNER_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": authHeader,
      },
      body: JSON.stringify({
        action: "event",
        email: email || "",
        event,
        meta: meta || {},
      }),
    });

    const data = await res.json().catch(() => ({}));
    console.log("[gravity-event] " + event + " email:" + (email || "anon") + " => " + res.status);

    return NextResponse.json({ ok: true, received: data?.received });
  } catch (e) {
    console.error("Gravity event error:", e);
    return NextResponse.json({ ok: false });
  }
}
