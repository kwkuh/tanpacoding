import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq, desc } from "drizzle-orm";
import { randomBytes } from "crypto";
import { v4 as uuid } from "uuid";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

// GET — list all partner tokens
export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const tokens = db.select().from(schema.partnerTokens).orderBy(desc(schema.partnerTokens.createdAt)).all();

  // Mask tokens — only show first 8 + last 4 chars
  const masked = tokens.map(t => ({
    ...t,
    tokenMasked: t.token.slice(0, 8) + "..." + t.token.slice(-4),
    tokenFull: undefined, // never expose full token in list
  }));

  return NextResponse.json({ tokens: masked });
}

// POST — create, revoke, activate, delete, reveal
export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action } = body;
  const db = getDb();
  const now = Date.now();

  // ── Generate new token ─────────────────────────────────
  if (action === "create") {
    const { name, partner = "gravity", permissions = "read", expiresInDays } = body;
    if (!name) return NextResponse.json({ error: "name required" }, { status: 400 });

    const token = randomBytes(32).toString("hex");
    const id = uuid();
    const expiresAt = expiresInDays ? now + expiresInDays * 86400000 : null;

    db.insert(schema.partnerTokens).values({
      id,
      name,
      token,
      partner,
      permissions,
      expiresAt,
      lastUsedAt: null,
      requestCount: 0,
      isActive: 1,
      createdBy: body.createdBy || "admin",
      createdAt: now,
      updatedAt: now,
    }).run();

    // Return the FULL token only on creation — only time it's visible
    return NextResponse.json({
      success: true,
      action: "created",
      id,
      token, // ← full token, show once
      name,
      partner,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    });
  }

  // ── Revoke token ───────────────────────────────────────
  if (action === "revoke") {
    const { id } = body;
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    db.update(schema.partnerTokens).set({ isActive: 0, updatedAt: now }).where(eq(schema.partnerTokens.id, id)).run();
    return NextResponse.json({ success: true, action: "revoked" });
  }

  // ── Activate token ─────────────────────────────────────
  if (action === "activate") {
    const { id } = body;
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    db.update(schema.partnerTokens).set({ isActive: 1, updatedAt: now }).where(eq(schema.partnerTokens.id, id)).run();
    return NextResponse.json({ success: true, action: "activated" });
  }

  // ── Delete token ───────────────────────────────────────
  if (action === "delete") {
    const { id } = body;
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    db.delete(schema.partnerTokens).where(eq(schema.partnerTokens.id, id)).run();
    return NextResponse.json({ success: true, action: "deleted" });
  }

  // ── Reveal full token (admin only, logged) ─────────────
  if (action === "reveal") {
    const { id } = body;
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    const rows = db.select().from(schema.partnerTokens).where(eq(schema.partnerTokens.id, id)).all();
    if (rows.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
    console.log(`[partner-tokens] Token revealed: ${rows[0].name} (${id})`);
    return NextResponse.json({ token: rows[0].token });
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}
