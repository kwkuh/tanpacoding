import { NextRequest, NextResponse } from "next/server";

// Routes that bypass all gating (sign-in needs to work for existing users from anywhere)
const PUBLIC_ROUTES = [
  "/signup",
  "/login",
  "/pricing",
  "/api/blueprint",
  "/api/geo",
  "/forgot-password",
  "/reset-password",
  "/community",
  "/developers",
  "/admin",
  "/api/admin",
  "/_next",
  "/favicon",
  "/logo",
  "/sitemap.xml",
];

// /api/auth/* paths that ALWAYS pass (sign-in flow, callbacks, csrf)
const ALWAYS_OPEN_AUTH = [
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/me",
  "/api/auth/check-agent",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/verify",
  "/api/auth/csrf",
  "/api/auth/providers",
  "/api/auth/session",
  "/api/auth/signin",
  "/api/auth/signout",
  "/api/auth/callback",
];

// /api/auth/* paths that REQUIRE US geo for new visitors (sign-up flow)
// This blocks non-US sign-ups even if they hit /api/auth/register directly.
const GEO_GATED_AUTH = [
  "/api/auth/register",
  "/api/auth/setup-agent",
];

async function detectCountry(req: NextRequest, ip: string): Promise<string | null> {
  // Cloudflare always sends CF-IPCountry — fast, reliable, free
  const cf = req.headers.get("cf-ipcountry");
  if (cf && cf !== "XX" && cf !== "T1") return cf.toUpperCase();

  // Vercel passes country in x-vercel-ip-country
  const vercel = req.headers.get("x-vercel-ip-country");
  if (vercel) return vercel.toUpperCase();

  // Fallback to ip-api.com (slow, rate-limited — only when CF/Vercel unavailable)
  if (!ip) return null;
  try {
    const r = await fetch(`http://ip-api.com/json/${ip}?fields=status,countryCode`, {
      signal: AbortSignal.timeout(1500),
    });
    const j = await r.json();
    return j?.countryCode?.toUpperCase() || null;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ─── Existing user / admin bypass (cookie based — works across ALL paths) ───
  const hasSession =
    req.cookies.get("ab_session")?.value ||
    req.cookies.get("authjs.session-token")?.value ||
    req.cookies.get("__Secure-authjs.session-token")?.value;

  // Logged-in: send `/` to `/dash` (the dashboard).
  if (hasSession) {
    if (pathname === "/") {
      const url = req.nextUrl.clone();
      url.pathname = "/dash";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // Logged-out: `/` shows the landing page (public). App-only routes
  // (dashboard, settings) still bounce to /login.
  if (
    pathname === "/settings" ||
    pathname === "/dash" ||
    pathname.startsWith("/dash/") ||
    pathname.startsWith("/_taco") ||
    pathname.startsWith("/api/oc") ||
    pathname.startsWith("/api/assets")
  ) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // ─── Sign-in flow: always allow regardless of geo (so existing users elsewhere can sign in) ───
  if (ALWAYS_OPEN_AUTH.some((r) => pathname.startsWith(r))) {
    return NextResponse.next();
  }

  // ─── Sign-up flow ───
  // Signups are OPEN worldwide by default (business is live globally).
  // Optional geo-gate is opt-in via env, with a country allowlist:
  //   SIGNUPS_GEO_GATE=1            → enforce the gate
  //   SIGNUPS_ALLOW_COUNTRIES=US,ID → allowed countries (default: US)
  if (GEO_GATED_AUTH.some((r) => pathname.startsWith(r))) {
    const gateOn = /^(1|true|us|on)$/i.test(process.env.SIGNUPS_GEO_GATE || "");
    if (!gateOn) return NextResponse.next(); // open signups
    const allow = (process.env.SIGNUPS_ALLOW_COUNTRIES || "US")
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const ip = ((req.headers.get("x-forwarded-for") || "").split(",")[0].trim()) || req.headers.get("x-real-ip") || "";
    const isDev = !ip || ip === "::1" || ip.startsWith("127.") || ip.startsWith("192.168.");
    if (!isDev) {
      const country = await detectCountry(req, ip);
      if (country && !allow.includes(country)) {
        return NextResponse.json(
          { error: "Sign-ups aren't open in your region yet. Join the waitlist to be notified.", waitlistUrl: "/waitlist" },
          { status: 403 }
        );
      }
    }
    return NextResponse.next();
  }

  // ─── Public routes (waitlist, /login form, /pricing landing, etc.) — pass through ───
  if (PUBLIC_ROUTES.some((r) => pathname.startsWith(r))) {
    return NextResponse.next();
  }

  // ─── New visitor on a non-public path ───
  // Open globally by default; the waitlist wall is opt-in via the same
  // SIGNUPS_GEO_GATE env so the product is reachable worldwide.
  const gateOn = /^(1|true|us|on)$/i.test(process.env.SIGNUPS_GEO_GATE || "");
  if (gateOn) {
    const allow = (process.env.SIGNUPS_ALLOW_COUNTRIES || "US")
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const ip = ((req.headers.get("x-forwarded-for") || "").split(",")[0].trim()) || req.headers.get("x-real-ip") || "";
    const isDev = !ip || ip === "::1" || ip.startsWith("127.") || ip.startsWith("192.168.");
    if (!isDev) {
      const country = await detectCountry(req, ip);
      if (country && !allow.includes(country)) {
        const url = req.nextUrl.clone();
        url.pathname = "/waitlist";
        return NextResponse.redirect(url);
      }
    }
  }

  // Auth check (legacy AUTH_ENABLED mode — usually off)
  const authEnabled = process.env.AUTH_ENABLED === "true";
  if (authEnabled) {
    if (pathname.startsWith("/login") || pathname.startsWith("/api/auth")) {
      return NextResponse.next();
    }
    const token =
      req.cookies.get("authjs.session-token") ||
      req.cookies.get("__Secure-authjs.session-token");
    if (!token) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.png).*)"],
};
