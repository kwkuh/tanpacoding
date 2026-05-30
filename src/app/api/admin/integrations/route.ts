import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

// GET — list all integrations
export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action");

  const db = getDb();

  // Test Gravity
  if (action === "test-gravity") {
    try {
      const apiKey = process.env.GRAVITY_API_KEY;
      if (!apiKey) return NextResponse.json({ error: "GRAVITY_API_KEY not set" });

      const testRes = await fetch("https://server.trygravity.ai/api/v1/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": apiKey },
        body: JSON.stringify({
          messages: [{ role: "user", content: "What is the best laptop for coding?" }],
          placements: [{ placement: "below_response", placement_id: "test" }],
          session_id: "test-" + Date.now(),
          user: { user_id: "admin-test" },
        }),
      });
      const data = await testRes.json();
      return NextResponse.json({ success: true, status: testRes.status, data });
    } catch (e: any) {
      return NextResponse.json({ success: false, error: e.message });
    }
  }

  const integrations = db.select().from(schema.integrations).all();

  // Enrich with env var status
  const envIntegrations = {
    gravity: { configured: !!process.env.GRAVITY_API_KEY, key: process.env.GRAVITY_API_KEY?.slice(0, 8) + "..." },
    stripe: { configured: !!process.env.STRIPE_SECRET_KEY },
    resend: { configured: !!process.env.RESEND_API_KEY },
    google_oauth: { configured: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) },
    hetzner: { configured: !!process.env.HETZNER_API_TOKEN },
    flyio: { configured: !!process.env.FLY_API_TOKEN },
  };

  return NextResponse.json({ integrations, envIntegrations });
}

// POST — create or update integration
export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { id, name, type, status, config, apiKey, webhookUrl, metadata } = body;

  const db = getDb();
  const now = Date.now();

  if (id) {
    // Update existing
    const existing = db.select().from(schema.integrations).where(eq(schema.integrations.id, id)).all();
    if (existing.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const updates: Record<string, unknown> = { updatedAt: now };
    if (name !== undefined) updates.name = name;
    if (type !== undefined) updates.type = type;
    if (status !== undefined) updates.status = status;
    if (config !== undefined) updates.config = typeof config === "string" ? config : JSON.stringify(config);
    if (apiKey !== undefined) updates.apiKey = apiKey;
    if (webhookUrl !== undefined) updates.webhookUrl = webhookUrl;
    if (metadata !== undefined) updates.metadata = typeof metadata === "string" ? metadata : JSON.stringify(metadata);

    db.update(schema.integrations).set(updates).where(eq(schema.integrations.id, id)).run();
    return NextResponse.json({ success: true, action: "updated" });
  }

  // Create new
  if (!name || !type) return NextResponse.json({ error: "name and type required" }, { status: 400 });
  const newId = crypto.randomUUID();
  db.insert(schema.integrations).values({
    id: newId,
    name,
    type,
    status: status || "inactive",
    config: config ? (typeof config === "string" ? config : JSON.stringify(config)) : null,
    apiKey: apiKey || null,
    webhookUrl: webhookUrl || null,
    metadata: metadata ? (typeof metadata === "string" ? metadata : JSON.stringify(metadata)) : null,
    createdAt: now,
    updatedAt: now,
  }).run();

  return NextResponse.json({ success: true, action: "created", id: newId });
}

// DELETE — remove integration
export async function DELETE(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const db = getDb();
  db.delete(schema.integrations).where(eq(schema.integrations.id, id)).run();
  return NextResponse.json({ success: true });
}
