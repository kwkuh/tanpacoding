import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

// GET - list all subscription plans
export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDb();
  const plans = db.select().from(schema.subscriptionPlans).all();
  return NextResponse.json({ plans });
}

// POST - create or update a subscription plan
export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { id, name, description, stripePriceId, price, currency, interval, features, maxAgents, maxMessages, isActive, sortOrder } = body;

  const db = getDb();
  const now = Date.now();

  if (id) {
    // Update existing
    const existing = db.select().from(schema.subscriptionPlans).where(eq(schema.subscriptionPlans.id, id)).all();
    if (existing.length === 0) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

    db.update(schema.subscriptionPlans).set({
      name: name || existing[0].name,
      description: description !== undefined ? description : existing[0].description,
      stripePriceId: stripePriceId !== undefined ? stripePriceId : existing[0].stripePriceId,
      price: price !== undefined ? price : existing[0].price,
      currency: currency || existing[0].currency,
      interval: interval || existing[0].interval,
      features: features !== undefined ? (typeof features === "string" ? features : JSON.stringify(features)) : existing[0].features,
      maxAgents: maxAgents !== undefined ? maxAgents : existing[0].maxAgents,
      maxMessages: maxMessages !== undefined ? maxMessages : existing[0].maxMessages,
      isActive: isActive !== undefined ? (isActive ? 1 : 0) : existing[0].isActive,
      sortOrder: sortOrder !== undefined ? sortOrder : existing[0].sortOrder,
      updatedAt: now,
    }).where(eq(schema.subscriptionPlans.id, id)).run();

    return NextResponse.json({ success: true, action: "updated" });
  } else {
    // Create new
    if (!name) return NextResponse.json({ error: "name required" }, { status: 400 });
    const newId = crypto.randomUUID();
    db.insert(schema.subscriptionPlans).values({
      id: newId,
      name,
      description: description || null,
      stripePriceId: stripePriceId || null,
      price: price || 0,
      currency: currency || "usd",
      interval: interval || "month",
      features: features ? (typeof features === "string" ? features : JSON.stringify(features)) : null,
      maxAgents: maxAgents ?? 1,
      maxMessages: maxMessages ?? 100,
      isActive: isActive !== undefined ? (isActive ? 1 : 0) : 1,
      sortOrder: sortOrder ?? 0,
      createdAt: now,
      updatedAt: now,
    }).run();

    return NextResponse.json({ success: true, action: "created", id: newId });
  }
}

// DELETE - remove a plan
export async function DELETE(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const db = getDb();
  db.delete(schema.subscriptionPlans).where(eq(schema.subscriptionPlans.id, id)).run();
  return NextResponse.json({ success: true });
}
