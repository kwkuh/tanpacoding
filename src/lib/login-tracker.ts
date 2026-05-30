/**
 * Login Tracker — records geo + device info for every login event
 * Fire-and-forget, never blocks the login response
 */
import { getRawDb } from "@/lib/drizzle";
import { geoLookup } from "@/lib/geo-tracker";
import crypto from "crypto";

function parseUserAgent(ua: string) {
  const lc = ua.toLowerCase();
  let device = "desktop";
  if (/mobile|android|iphone|ipad/.test(lc)) device = lc.includes("ipad") ? "tablet" : "mobile";
  else if (/tablet/.test(lc)) device = "tablet";

  let browser = "Other";
  if (lc.includes("chrome") && !lc.includes("edg")) browser = "Chrome";
  else if (lc.includes("safari") && !lc.includes("chrome")) browser = "Safari";
  else if (lc.includes("firefox")) browser = "Firefox";
  else if (lc.includes("edg")) browser = "Edge";
  else if (lc.includes("opera") || lc.includes("opr")) browser = "Opera";

  let os = "Other";
  if (lc.includes("windows")) os = "Windows";
  else if (lc.includes("mac os") || lc.includes("macos")) os = "macOS";
  else if (lc.includes("android")) os = "Android";
  else if (lc.includes("iphone") || lc.includes("ipad")) os = "iOS";
  else if (lc.includes("linux")) os = "Linux";

  return { device, browser, os };
}

export function trackLogin(opts: {
  userId: string;
  email?: string;
  ip: string;
  userAgent: string;
  method: "pin" | "email" | "google";
}) {
  (async () => {
    try {
      const geo = await geoLookup(opts.ip);
      const { device, browser, os } = parseUserAgent(opts.userAgent || "");
      const sqlite = getRawDb();
      sqlite.prepare(
        `INSERT INTO user_logins (id, user_id, email, ip, country_code, country, city, region, org, is_usa, user_agent, device, browser, os, method, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        opts.userId,
        opts.email || "",
        opts.ip,
        geo.countryCode,
        geo.country,
        geo.city || "",
        geo.region || "",
        geo.org || "",
        geo.isUSA ? 1 : 0,
        opts.userAgent,
        device,
        browser,
        os,
        opts.method,
        Date.now()
      );
    } catch (e) {
      console.error("[trackLogin] failed:", e);
    }
  })();
}
