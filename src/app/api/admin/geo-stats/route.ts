import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/lib/drizzle";
import { logApi, extractIp } from "@/lib/api-logger";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

export async function GET(req: NextRequest) {
  logApi({ method: "GET", path: "/api/admin/geo-stats", type: "admin", ip: extractIp(req) });
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let logins: any[] = [];
  try {
    const sqlite = getRawDb();
    logins = sqlite.prepare("SELECT * FROM user_logins ORDER BY created_at DESC").all();
  } catch {
    return NextResponse.json({
      total: 0, uniqueUsers: 0, byCountry: [], byDevice: {}, byBrowser: {}, byOS: {}, byMethod: {}, recent: [],
      nonUSA: { count: 0, countries: [] },
    });
  }

  const byCountry: Record<string, { count: number; country: string; isUSA: number }> = {};
  for (const l of logins) {
    const cc = l.country_code || "??";
    if (!byCountry[cc]) byCountry[cc] = { count: 0, country: l.country || cc, isUSA: l.is_usa };
    byCountry[cc].count++;
  }

  const byDevice: Record<string, number> = {};
  for (const l of logins) { const d = l.device || "unknown"; byDevice[d] = (byDevice[d] || 0) + 1; }

  const byBrowser: Record<string, number> = {};
  for (const l of logins) { const b = l.browser || "Other"; byBrowser[b] = (byBrowser[b] || 0) + 1; }

  const byOS: Record<string, number> = {};
  for (const l of logins) { const o = l.os || "Other"; byOS[o] = (byOS[o] || 0) + 1; }

  const byMethod: Record<string, number> = {};
  for (const l of logins) { const m = l.method || "unknown"; byMethod[m] = (byMethod[m] || 0) + 1; }

  const uniqueUsersByCountry: Record<string, Set<string>> = {};
  for (const l of logins) {
    const cc = l.country_code || "??";
    if (!uniqueUsersByCountry[cc]) uniqueUsersByCountry[cc] = new Set();
    uniqueUsersByCountry[cc].add(l.user_id);
  }

  const recent = logins.slice(0, 50).map((l: any) => ({
    id: l.id, userId: l.user_id, email: l.email,
    country: l.country, countryCode: l.country_code,
    city: l.city, device: l.device, browser: l.browser, os: l.os,
    method: l.method, isUSA: l.is_usa, createdAt: l.created_at,
  }));

  const nonUSA = logins.filter((l: any) => !l.is_usa && l.country_code !== "LOCAL" && l.country_code !== "??");
  const nonUSACountries = [...new Set(nonUSA.map((l: any) => l.country))];

  return NextResponse.json({
    total: logins.length,
    uniqueUsers: new Set(logins.map((l: any) => l.user_id)).size,
    byCountry: Object.entries(byCountry)
      .map(([cc, d]) => ({ countryCode: cc, country: d.country, logins: d.count, uniqueUsers: uniqueUsersByCountry[cc]?.size || 0, isUSA: d.isUSA }))
      .sort((a, b) => b.logins - a.logins),
    byDevice, byBrowser, byOS, byMethod, recent,
    nonUSA: { count: nonUSA.length, countries: nonUSACountries },
  });
}
