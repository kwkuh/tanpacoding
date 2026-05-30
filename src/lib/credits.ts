import { Pool } from "pg";

// Shared, server-side credits metering. Mirrors the proven /api/oc debit
// logic so /api/chat (deck / workspace / team / home / terminal) is metered
// the same way. Authoritative ledger lives in PG — never trust the client.

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

type Price = { base: number; input: number; output: number };
// Monetization rates — every request has a meaningful per-message cost
// plus token-scaled usage, so balances draw down quickly and nudge
// top-ups / upgrades. Tunable globally via CREDIT_RATE (default 1).
const PRICING: Record<string, Price> = {
  taco: { base: 1.2, input: 1.5, output: 4.0 },
  openclaw: { base: 1.0, input: 1.2, output: 3.2 },
  hermes: { base: 1.5, input: 1.8, output: 5.0 },
  default: { base: 1.2, input: 1.5, output: 4.0 },
};

const CREDIT_RATE = (() => {
  const r = parseFloat(process.env.CREDIT_RATE || "1");
  return Number.isFinite(r) && r > 0 ? r : 1;
})();

export function computeCost(key: string, tIn: number, tOut: number): number {
  const p = PRICING[key] || PRICING.default;
  const raw =
    p.base + (tIn * p.input + tOut * p.output) / 100_000; // token term ×10
  return +(raw * CREDIT_RATE).toFixed(4);
}

export interface CreditUser {
  id: string;
  credits: number;
  plan: string;
}

/** Resolve the signed-in user from ab_session. null = anonymous (free demo). */
export async function resolveCreditUser(
  cookieToken?: string | null
): Promise<CreditUser | null> {
  if (!cookieToken) return null;
  try {
    const r = await pool.query(
      `SELECT u.id, u.credits, u.credits_plan
         FROM ab_sessions s JOIN ab_users u ON s.user_id = u.id
        WHERE s.token=$1 AND s.expires_at>NOW()`,
      [cookieToken]
    );
    if (!r.rows.length) return null;
    return {
      id: r.rows[0].id,
      credits: parseFloat(r.rows[0].credits ?? "0"),
      plan: r.rows[0].credits_plan ?? "free",
    };
  } catch {
    return null;
  }
}

/** Debit + write ledger row. Best-effort; failures never block the user. */
export async function debit(
  userId: string,
  modelKey: string,
  tokensIn: number,
  tokensOut: number,
  requestId: string
): Promise<{ cost: number; balance: number }> {
  const cost = computeCost(modelKey, tokensIn, tokensOut);
  try {
    const res = await pool.query(
      `UPDATE ab_users
          SET credits = GREATEST(0, credits - $1::numeric),
              credits_lifetime_used = credits_lifetime_used + $1::numeric
        WHERE id=$2 RETURNING credits`,
      [cost, userId]
    );
    const balance = parseFloat(res.rows[0]?.credits ?? "0");
    await pool.query(
      `INSERT INTO ab_credit_logs
         (user_id, model, tokens_input, tokens_output, cost_credits, balance_after, request_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [userId, modelKey, tokensIn, tokensOut, cost, balance, requestId]
    );
    return { cost, balance };
  } catch (e) {
    console.error("[credits] debit failed", e);
    return { cost, balance: -1 };
  }
}

export const estTokens = (chars: number) => Math.max(1, Math.round(chars / 4));

// ── Free-tier usage cap ─────────────────────────────────────────────
// Anonymous (no account) gets a small free demo, metered per IP per UTC
// day in PG (authoritative, survives restarts). Signed-in users are
// capped by their credit balance (debited per request, blocked at 0).

export const ANON_FREE_DAILY = parseInt(
  process.env.ANON_FREE_DAILY || "25",
  10
);

let _anonTableReady = false;
async function ensureAnonTable() {
  if (_anonTableReady) return;
  await pool.query(
    `CREATE TABLE IF NOT EXISTS ab_anon_usage (
       ip    TEXT NOT NULL,
       day   DATE NOT NULL,
       count INTEGER NOT NULL DEFAULT 0,
       PRIMARY KEY (ip, day)
     )`
  );
  _anonTableReady = true;
}

/**
 * Atomically count one anonymous free-demo request for this IP/day.
 * Returns ok=false once the daily free cap is exhausted. Fail-open on
 * infra errors so a DB hiccup never hard-blocks the public demo.
 */
export async function consumeAnonQuota(
  ip: string
): Promise<{ ok: boolean; used: number; limit: number }> {
  const key = (ip || "unknown").slice(0, 64);
  try {
    await ensureAnonTable();
    const r = await pool.query(
      `INSERT INTO ab_anon_usage (ip, day, count)
         VALUES ($1, CURRENT_DATE, 1)
       ON CONFLICT (ip, day)
         DO UPDATE SET count = ab_anon_usage.count + 1
       RETURNING count`,
      [key]
    );
    const used = r.rows[0]?.count ?? 1;
    return { ok: used <= ANON_FREE_DAILY, used, limit: ANON_FREE_DAILY };
  } catch (e) {
    console.error("[credits] anon quota check failed", e);
    return { ok: true, used: 0, limit: ANON_FREE_DAILY }; // fail-open
  }
}
