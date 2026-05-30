import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

// GET — list all admin users
export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const admins = db.select({
    id: schema.users.id,
    email: schema.users.email,
    name: schema.users.name,
    image: schema.users.image,
    provider: schema.users.provider,
    isAdmin: schema.users.isAdmin,
    emailVerified: schema.users.emailVerified,
    createdAt: schema.users.createdAt,
    updatedAt: schema.users.updatedAt,
  }).from(schema.users).all();

  // Return all users, mark admins
  const adminList = admins.filter(u => u.isAdmin === 1);
  return NextResponse.json({ admins: adminList, totalUsers: admins.length });
}

// POST — create new admin user or promote existing
export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { action, email, name, password } = await req.json();
  const db = getDb();
  const now = Date.now();

  if (action === "create") {
    if (!email || !name) return NextResponse.json({ error: "email and name required" }, { status: 400 });

    // Check if user already exists
    const existing = db.select().from(schema.users).where(eq(schema.users.email, email)).all();
    if (existing.length > 0) {
      // Promote to admin
      db.update(schema.users).set({ isAdmin: 1, updatedAt: now }).where(eq(schema.users.email, email)).run();
      return NextResponse.json({ success: true, action: "promoted", id: existing[0].id });
    }

    // Create new admin user
    const bcrypt = await import("bcryptjs");
    const id = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password || "admin123", 10);

    db.insert(schema.users).values({
      id,
      email,
      name,
      passwordHash,
      isAdmin: 1,
      emailVerified: 1,
      provider: "credentials",
      subscriptionPlan: "enterprise",
      subscriptionStatus: "active",
      credits: 0,
      createdAt: now,
      updatedAt: now,
    }).run();

    return NextResponse.json({ success: true, action: "created", id });
  }

  if (action === "update") {
    const { id, ...updates } = await req.json();
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const updateObj: Record<string, unknown> = { updatedAt: now };
    if (updates.name !== undefined) updateObj.name = updates.name;
    if (updates.email !== undefined) updateObj.email = updates.email;
    if (updates.image !== undefined) updateObj.image = updates.image;

    db.update(schema.users).set(updateObj).where(eq(schema.users.id, id)).run();
    return NextResponse.json({ success: true });
  }

  if (action === "remove-admin") {
    const { id } = await req.json();
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    db.update(schema.users).set({ isAdmin: 0, updatedAt: now }).where(eq(schema.users.id, id)).run();
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
