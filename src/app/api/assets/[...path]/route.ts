import { NextRequest, NextResponse } from "next/server";

const FALLBACK_PORT = parseInt(process.env.OPENCLAW_FALLBACK_PORT || "18789", 10);

function hasAppAccess(req: NextRequest): boolean {
  const session =
    req.cookies.get("ab_session")?.value ||
    req.headers.get("x-session-token");
  const admin =
    req.headers.get("x-admin-token") ||
    req.cookies.get("ab_admin")?.value;
  return Boolean(session || (admin && admin === process.env.ADMIN_PASSWORD));
}

async function proxyAsset(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  if (!hasAppAccess(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path } = await ctx.params;
  const subpath = (path || []).join("/");
  if (!subpath || subpath.includes("..")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const upstream = await fetch(
    `http://127.0.0.1:${FALLBACK_PORT}/assets/${subpath}${req.nextUrl.search}`,
    { method: req.method },
  ).catch((e) => e as Error);

  if (upstream instanceof Error) {
    return NextResponse.json({ error: "Gateway asset unavailable" }, { status: 502 });
  }

  const headers = new Headers();
  upstream.headers.forEach((v, k) => {
    const key = k.toLowerCase();
    if (key === "content-encoding" || key === "content-length") return;
    headers.set(k, v);
  });
  headers.set("Cache-Control", "public, max-age=300");

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers,
  });
}

export const GET = proxyAsset;
export const HEAD = proxyAsset;

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
