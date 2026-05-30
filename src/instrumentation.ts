export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    console.log("[instrumentation] Server starting — API logging enabled");
    try {
      const { getDb } = await import("@/lib/drizzle");
      const db = getDb();
      db.run(
        `CREATE TABLE IF NOT EXISTS api_logs (
          id TEXT PRIMARY KEY,
          timestamp INTEGER NOT NULL,
          method TEXT NOT NULL,
          path TEXT NOT NULL,
          status INTEGER,
          duration_ms INTEGER,
          type TEXT NOT NULL DEFAULT api,
          user_id TEXT,
          user_email TEXT,
          ip TEXT,
          user_agent TEXT,
          request_body TEXT,
          response_summary TEXT,
          error TEXT,
          meta TEXT
        )` as any
      );
      db.run(`CREATE INDEX IF NOT EXISTS idx_logs_ts ON api_logs(timestamp)` as any);
      db.run(`CREATE INDEX IF NOT EXISTS idx_logs_type ON api_logs(type)` as any);
      db.run(`CREATE INDEX IF NOT EXISTS idx_logs_path ON api_logs(path)` as any);

      // Waitlist table
      db.run(`CREATE TABLE IF NOT EXISTS waitlist (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        country TEXT,
        ip TEXT,
        source TEXT DEFAULT 'organic',
        referred_by TEXT,
        referral_code TEXT,
        referral_count INTEGER DEFAULT 0,
        paid INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending',
        created_at INTEGER NOT NULL
      )` as any);

      // Referrals table
      db.run(`CREATE TABLE IF NOT EXISTS referrals (
        id TEXT PRIMARY KEY,
        referral_code TEXT NOT NULL,
        referrer_id TEXT NOT NULL,
        referee_email TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )` as any);

      // User logins geo tracking
      db.run(`CREATE TABLE IF NOT EXISTS user_logins (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        email TEXT,
        ip TEXT,
        country_code TEXT,
        country TEXT,
        city TEXT,
        region TEXT,
        org TEXT,
        is_usa INTEGER DEFAULT 0,
        user_agent TEXT,
        device TEXT,
        browser TEXT,
        os TEXT,
        method TEXT,
        created_at INTEGER NOT NULL
      )` as any);
      db.run(`CREATE INDEX IF NOT EXISTS idx_ul_user ON user_logins(user_id)` as any);
      db.run(`CREATE INDEX IF NOT EXISTS idx_ul_country ON user_logins(country_code)` as any);
      db.run(`CREATE INDEX IF NOT EXISTS idx_ul_ts ON user_logins(created_at)` as any);

      console.log("[instrumentation] Tables ready: api_logs, waitlist, referrals, user_logins");
    } catch (e) {
      console.error("[instrumentation] Failed to init tables:", e);
    }
  }
}

export async function onRequestError(
  err: { digest: string } & Error,
  request: { path: string; method: string; headers: Record<string, string> },
  context: { routerKind: string; routePath: string; routeType: string; renderSource: string }
) {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { logApi } = await import("@/lib/api-logger");
      await logApi({
        method: request.method || "UNKNOWN",
        path: request.path || context.routePath || "",
        status: 500,
        type: "error",
        error: err.message || err.digest || String(err),
        ip: request.headers?.["x-forwarded-for"] || "",
        userAgent: request.headers?.["user-agent"] || "",
        meta: { routerKind: context.routerKind, routeType: context.routeType, renderSource: context.renderSource },
      });
    } catch {}
  }
}
