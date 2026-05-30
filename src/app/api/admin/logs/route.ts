import { NextRequest, NextResponse } from "next/server";
import { queryLogs } from "@/lib/api-logger";
import { getDb, schema } from "@/lib/drizzle";
import { sql, desc, gte } from "drizzle-orm";

function checkAdmin(req: NextRequest): boolean {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value || "";
  return token === (process.env.ADMIN_PASSWORD || "");
}

export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const result = queryLogs({
    type: url.searchParams.get("type") || undefined,
    method: url.searchParams.get("method") || undefined,
    path: url.searchParams.get("path") || undefined,
    status: url.searchParams.get("status") || undefined,
    search: url.searchParams.get("search") || undefined,
    from: url.searchParams.get("from") ? parseInt(url.searchParams.get("from")!) : undefined,
    to: url.searchParams.get("to") ? parseInt(url.searchParams.get("to")!) : undefined,
    limit: url.searchParams.get("limit") ? parseInt(url.searchParams.get("limit")!) : 100,
    offset: url.searchParams.get("offset") ? parseInt(url.searchParams.get("offset")!) : 0,
  });

  return NextResponse.json(result);
}

// DELETE — clear old logs
export async function DELETE(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const olderThan = url.searchParams.get("older_than"); // days

  const db = getDb();
  if (olderThan) {
    const cutoff = Date.now() - parseInt(olderThan) * 86400000;
    db.delete(schema.apiLogs).where(sql`${schema.apiLogs.timestamp} < ${cutoff}`).run();
  } else {
    db.delete(schema.apiLogs).run();
  }

  return NextResponse.json({ ok: true });
}

// Stats summary
export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const now = Date.now();
  const h1 = now - 3600000;
  const h24 = now - 86400000;
  const d7 = now - 604800000;

  const total = db.select({ count: sql<number>`count(*)` }).from(schema.apiLogs).all()[0]?.count || 0;
  const last1h = db.select({ count: sql<number>`count(*)` }).from(schema.apiLogs).where(gte(schema.apiLogs.timestamp, h1)).all()[0]?.count || 0;
  const last24h = db.select({ count: sql<number>`count(*)` }).from(schema.apiLogs).where(gte(schema.apiLogs.timestamp, h24)).all()[0]?.count || 0;
  const last7d = db.select({ count: sql<number>`count(*)` }).from(schema.apiLogs).where(gte(schema.apiLogs.timestamp, d7)).all()[0]?.count || 0;

  const errors = db.select({ count: sql<number>`count(*)` }).from(schema.apiLogs)
    .where(sql`${schema.apiLogs.status} >= 400 AND ${schema.apiLogs.timestamp} >= ${h24}`)
    .all()[0]?.count || 0;

  const avgDuration = db.select({ avg: sql<number>`avg(${schema.apiLogs.durationMs})` })
    .from(schema.apiLogs).where(gte(schema.apiLogs.timestamp, h1)).all()[0]?.avg || 0;

  // Top paths last 24h
  const topPaths = db.select({
    path: schema.apiLogs.path,
    count: sql<number>`count(*)`,
    avgMs: sql<number>`avg(${schema.apiLogs.durationMs})`,
  }).from(schema.apiLogs)
    .where(gte(schema.apiLogs.timestamp, h24))
    .groupBy(schema.apiLogs.path)
    .orderBy(sql`count(*) DESC`)
    .limit(15)
    .all();

  // Errors last 24h
  const recentErrors = db.select()
    .from(schema.apiLogs)
    .where(sql`${schema.apiLogs.status} >= 400 AND ${schema.apiLogs.timestamp} >= ${h24}`)
    .orderBy(desc(schema.apiLogs.timestamp))
    .limit(10)
    .all();

  // Hourly breakdown (last 24h)
  const hourly = db.select({
    hour: sql<number>`cast((${schema.apiLogs.timestamp} / 3600000) as integer)`,
    count: sql<number>`count(*)`,
  }).from(schema.apiLogs)
    .where(gte(schema.apiLogs.timestamp, h24))
    .groupBy(sql`cast((${schema.apiLogs.timestamp} / 3600000) as integer)`)
    .orderBy(sql`cast((${schema.apiLogs.timestamp} / 3600000) as integer)`)
    .all();

  return NextResponse.json({
    total, last1h, last24h, last7d, errors, avgDuration: Math.round(avgDuration),
    topPaths, recentErrors, hourly,
  });
}
