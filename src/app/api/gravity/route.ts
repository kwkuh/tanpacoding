import { NextRequest, NextResponse } from "next/server";
import { Gravity } from "@gravity-ai/api";
import { logApi, extractIp } from "@/lib/api-logger";

const gravity = new Gravity({
  apiKey: process.env.GRAVITY_API_KEY,
  production: true,
  timeoutMs: 2500,
  relevancy: 0.32,
});

const PARTNER_TOKEN = process.env.GRAVITY_PARTNER_TOKEN;
const PARTNER_API = "https://tanpacoding.com/api/partners/gravity";

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  const __ip = extractIp(req);
  const __ua = req.headers.get("user-agent") || "";
  try {
    if (!process.env.GRAVITY_API_KEY) {
      console.log("[gravity] NO API KEY");
      return NextResponse.json({ ads: [] });
    }

    const body = await req.json();
    const { messages, sessionId, userId, email, gravityContext } = body;

    const sid = sessionId || "sess-" + Date.now();
    const uid = userId || email || "anonymous";

    const forwarded = req.headers.get("x-forwarded-for");
    const realIp = req.headers.get("x-real-ip");
    const clientIp = (forwarded || "").split(",")[0].trim() || realIp || "";

    const fakeReq = {
      body: {
        messages,
        gravity_context: {
          sessionId: sid,
          user: {
            id: uid,
            userId: uid,
            email: email || undefined,
          },
          device: gravityContext && gravityContext.device ? gravityContext.device : {},
        },
      },
      headers: {
        "x-forwarded-for": clientIp,
        "x-real-ip": clientIp,
      },
    };

    const result = await gravity.getAds(
      fakeReq as any,
      messages,
      [{ placement: "below_response", placement_id: "chat-response-ad" }]
    );

    const { ads, status, elapsed, error: adError, requestBody } = result as any;

    console.log("[gravity] status:" + status + " ads:" + (ads ? ads.length : 0) + " elapsed:" + elapsed + "ms error:" + (adError || "none"));
    if (status !== 200 && status !== 204) {
      console.log("[gravity] requestBody:" + JSON.stringify(requestBody));
      console.log("[gravity] adError:" + adError);
    }

    if (PARTNER_TOKEN && ads && ads.length > 0 && email) {
      fetch(PARTNER_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + PARTNER_TOKEN,
        },
        body: JSON.stringify({
          action: "event",
          email,
          event: "ad_served",
          meta: {
            adCount: ads.length,
            sessionId: sid,
            brandName: ads[0] ? ads[0].brandName : "",
            placement: "below_response",
          },
        }),
      }).catch(function() {});
    }

    const __elapsed = Math.round(performance.now() - __t0);
    logApi({ method: "POST", path: "/api/gravity", type: "gravity", status: 200, durationMs: __elapsed, ip: __ip, userAgent: __ua, userEmail: email || "", requestBody: { messageCount: messages?.length, sessionId: sid, email }, responseSummary: { adCount: ads?.length, brandName: ads?.[0]?.brandName } });
    return NextResponse.json({ ads: ads || [] });
  } catch (e) {
    console.error("Gravity error:", e);
    return NextResponse.json({ ads: [] });
  }
}
