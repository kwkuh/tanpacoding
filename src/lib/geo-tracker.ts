/**
 * Geo Tracker — IP to country lookup with in-memory cache
 * Uses ip-api.com (free, 45 req/min) with fallback to ipapi.co
 */

interface GeoResult {
  ip: string;
  country: string;
  countryCode: string;
  city?: string;
  region?: string;
  org?: string;
  isUSA: boolean;
  cached?: boolean;
}

// In-memory cache: ip → {result, expiresAt}
const geoCache = new Map<string, { result: GeoResult; expiresAt: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

// Rate limit queue for ip-api.com (45 req/min = 1 per 1.4s)
let lastIpApiCall = 0;
const IP_API_MIN_INTERVAL = 1400;

async function lookupIpApi(ip: string): Promise<GeoResult | null> {
  try {
    // Throttle
    const now = Date.now();
    const wait = lastIpApiCall + IP_API_MIN_INTERVAL - now;
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastIpApiCall = Date.now();

    const res = await fetch(
      `http://ip-api.com/json/${ip}?fields=status,country,countryCode,city,regionName,org`,
      { signal: AbortSignal.timeout(2000) }
    );
    const d = await res.json();
    if (d.status !== "success") return null;
    return {
      ip,
      country: d.country || "",
      countryCode: d.countryCode || "",
      city: d.city || "",
      region: d.regionName || "",
      org: d.org || "",
      isUSA: d.countryCode === "US",
    };
  } catch {
    return null;
  }
}

async function lookupFallback(ip: string): Promise<GeoResult | null> {
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`, {
      signal: AbortSignal.timeout(2000),
    });
    const d = await res.json();
    if (d.error) return null;
    return {
      ip,
      country: d.country_name || "",
      countryCode: d.country_code || "",
      city: d.city || "",
      region: d.region || "",
      org: d.org || "",
      isUSA: d.country_code === "US",
    };
  } catch {
    return null;
  }
}

export async function geoLookup(ip: string): Promise<GeoResult> {
  const DEFAULT: GeoResult = { ip, country: "Unknown", countryCode: "??", isUSA: false };

  if (!ip || ip === "::1" || ip.startsWith("127.") || ip.startsWith("192.168.") || ip.startsWith("10.")) {
    return { ip, country: "Local", countryCode: "LOCAL", isUSA: true };
  }

  // Check cache
  const cached = geoCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.result, cached: true };
  }

  // Lookup
  let result = await lookupIpApi(ip);
  if (!result) result = await lookupFallback(ip);
  if (!result) return DEFAULT;

  // Cache it
  geoCache.set(ip, { result, expiresAt: Date.now() + CACHE_TTL });
  return result;
}

export function extractClientIp(req: { headers: { get: (k: string) => string | null } }): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const cfIp = req.headers.get("cf-connecting-ip");
  return cfIp || (forwarded || "").split(",")[0].trim() || realIp || "";
}
