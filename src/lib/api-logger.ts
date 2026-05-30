import { getDb, schema } from "@/lib/drizzle";
import { v4 as uuid } from "uuid";
import { desc, eq, like, and, gte, lte, or, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";

export type LogType = "api" | "auth" | "gravity" | "partner" | "admin" | "system" | "error" | "chat";

export interface LogEntry {
  method: string;
  path: string;
  status?: number;
  durationMs?: number;
  type?: LogType;
  userId?: string;
  userEmail?: string;
  ip?: string;
  userAgent?: string;
  requestBody?: any;
  responseSummary?: any;
  error?: string;
  meta?: any;
}

function truncate(str: string, max = 2000): string {
  if (!str) return "";
  return str.length > max ? str.slice(0, max) + "...[truncated]" : str;
}

function safeJson(obj: any): string {
  try {
    return truncate(JSON.stringify(obj));
  } catch {
    return "";
  }
}

export function extractIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const real = req.headers.get("x-real-ip");
  return (forwarded || "").split(",")[0].trim() || real || "";
}

export async function logApi(entry: LogEntry): Promise<void> {
  try {
    const db = getDb();
    db.insert(schema.apiLogs).values({
      id: uuid(),
      timestamp: Date.now(),
      method: entry.method,
      path: entry.path,
      status: entry.status || 0,
      durationMs: entry.durationMs || 0,
      type: entry.type || "api",
      userId: entry.userId || null,
      userEmail: entry.userEmail || null,
      ip: entry.ip || null,
      userAgent: entry.userAgent || null,
      requestBody: entry.requestBody ? safeJson(entry.requestBody) : null,
      responseSummary: entry.responseSummary ? safeJson(entry.responseSummary) : null,
      error: entry.error || null,
      meta: entry.meta ? safeJson(entry.meta) : null,
    }).run();
  } catch (e) {
    // Never let logging crash the app
    console.error("[api-logger] write error:", e);
  }
}

// Helper: wrap a Next.js route handler with auto-logging
export function withLogging(
  type: LogType,
  handler: (req: NextRequest, ctx?: any) => Promise<Response>
) {
  return async (req: NextRequest, ctx?: any): Promise<Response> => {
    const start = performance.now();
    const ip = extractIp(req);
    const ua = req.headers.get("user-agent") || "";
    const path = new URL(req.url).pathname;

    let body: any = null;
    if (req.method === "POST" || req.method === "PUT") {
      try {
        body = await req.clone().json();
      } catch {}
    }

    try {
      const res = await handler(req, ctx);
      const elapsed = Math.round(performance.now() - start);

      let resSummary: any = null;
      try {
        const cloned = res.clone();
        const text = await cloned.text();
        if (text.length < 3000) {
          resSummary = JSON.parse(text);
        } else {
          resSummary = { _truncated: true, length: text.length };
        }
      } catch {}

      logApi({
        method: req.method,
        path,
        status: res.status,
        durationMs: elapsed,
        type,
        ip,
        userAgent: ua,
        requestBody: body,
        responseSummary: resSummary,
      });

      return res;
    } catch (e: any) {
      const elapsed = Math.round(performance.now() - start);
      logApi({
        method: req.method,
        path,
        status: 500,
        durationMs: elapsed,
        type: "error",
        ip,
        userAgent: ua,
        requestBody: body,
        error: e.message || String(e),
      });
      throw e;
    }
  };
}

// Query logs for admin
export interface LogQuery {
  type?: string;
  method?: string;
  path?: string;
  status?: string; // "2xx" | "4xx" | "5xx" | exact number
  search?: string;
  from?: number; // timestamp
  to?: number;
  limit?: number;
  offset?: number;
}

export function queryLogs(q: LogQuery) {
  const db = getDb();
  const conditions: any[] = [];

  if (q.type && q.type !== "all") {
    conditions.push(eq(schema.apiLogs.type, q.type));
  }
  if (q.method) {
    conditions.push(eq(schema.apiLogs.method, q.method));
  }
  if (q.path) {
    conditions.push(like(schema.apiLogs.path, "%" + q.path + "%"));
  }
  if (q.status) {
    if (q.status === "2xx") {
      conditions.push(and(gte(schema.apiLogs.status, 200), lte(schema.apiLogs.status, 299)));
    } else if (q.status === "4xx") {
      conditions.push(and(gte(schema.apiLogs.status, 400), lte(schema.apiLogs.status, 499)));
    } else if (q.status === "5xx") {
      conditions.push(and(gte(schema.apiLogs.status, 500), lte(schema.apiLogs.status, 599)));
    } else {
      conditions.push(eq(schema.apiLogs.status, parseInt(q.status)));
    }
  }
  if (q.search) {
    conditions.push(
      or(
        like(schema.apiLogs.path, "%" + q.search + "%"),
        like(schema.apiLogs.userEmail, "%" + q.search + "%"),
        like(schema.apiLogs.requestBody, "%" + q.search + "%"),
        like(schema.apiLogs.error, "%" + q.search + "%"),
        like(schema.apiLogs.responseSummary, "%" + q.search + "%")
      )
    );
  }
  if (q.from) {
    conditions.push(gte(schema.apiLogs.timestamp, q.from));
  }
  if (q.to) {
    conditions.push(lte(schema.apiLogs.timestamp, q.to));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const limit = Math.min(q.limit || 100, 500);
  const offset = q.offset || 0;

  const logs = db
    .select()
    .from(schema.apiLogs)
    .where(where)
    .orderBy(desc(schema.apiLogs.timestamp))
    .limit(limit)
    .offset(offset)
    .all();

  // Get total count
  const countResult = db
    .select({ count: sql<number>`count(*)` })
    .from(schema.apiLogs)
    .where(where)
    .all();

  const total = countResult[0]?.count || 0;

  // Get type breakdown
  const typeCounts = db
    .select({
      type: schema.apiLogs.type,
      count: sql<number>`count(*)`,
    })
    .from(schema.apiLogs)
    .where(q.from ? gte(schema.apiLogs.timestamp, q.from) : undefined)
    .groupBy(schema.apiLogs.type)
    .all();

  return { logs, total, typeCounts, limit, offset };
}
