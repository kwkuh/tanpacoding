import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

// GET - list all credentials
export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDb();
  const creds = db.select().from(schema.credentials).all();
  return NextResponse.json({ credentials: creds });
}

// POST - create or update credential
export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { id, category, label, service, host, port, username, password, apiKey, token, extra, notes, isPinned } = body;

  const db = getDb();
  const now = Date.now();

  if (id) {
    // Update
    const existing = db.select().from(schema.credentials).where(eq(schema.credentials.id, id)).all();
    if (!existing.length) return NextResponse.json({ error: "Not found" }, { status: 404 });

    db.update(schema.credentials).set({
      category: category ?? existing[0].category,
      label: label ?? existing[0].label,
      service: service !== undefined ? service : existing[0].service,
      host: host !== undefined ? host : existing[0].host,
      port: port !== undefined ? port : existing[0].port,
      username: username !== undefined ? username : existing[0].username,
      password: password !== undefined ? password : existing[0].password,
      apiKey: apiKey !== undefined ? apiKey : existing[0].apiKey,
      token: token !== undefined ? token : existing[0].token,
      extra: extra !== undefined ? (typeof extra === "string" ? extra : JSON.stringify(extra)) : existing[0].extra,
      notes: notes !== undefined ? notes : existing[0].notes,
      isPinned: isPinned !== undefined ? isPinned : existing[0].isPinned,
      updatedAt: now,
    }).where(eq(schema.credentials.id, id)).run();

    return NextResponse.json({ message: "Updated", id });
  } else {
    // Create
    const newId = randomUUID();
    db.insert(schema.credentials).values({
      id: newId,
      category: category || "general",
      label: label || "Untitled",
      service: service || null,
      host: host || null,
      port: port || null,
      username: username || null,
      password: password || null,
      apiKey: apiKey || null,
      token: token || null,
      extra: extra ? (typeof extra === "string" ? extra : JSON.stringify(extra)) : null,
      notes: notes || null,
      isPinned: isPinned || 0,
      createdAt: now,
      updatedAt: now,
    }).run();

    return NextResponse.json({ message: "Created", id: newId });
  }
}

// DELETE - remove credential
export async function DELETE(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = getDb();
  db.delete(schema.credentials).where(eq(schema.credentials.id, id)).run();
  return NextResponse.json({ message: "Deleted" });
}
