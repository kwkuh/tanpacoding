import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq, desc, count } from "drizzle-orm";
import crypto from "crypto";
import { logApi, extractIp } from "@/lib/api-logger";
import { geoLookup } from "@/lib/geo-tracker";

// GET — waitlist status + count
export async function GET(req: NextRequest) {
  const ip = extractIp(req);
  try {
    const db = getDb();
    const rows = await db.select({ c: count() }).from(schema.waitlist);
    const userCount = rows[0]?.c ?? 0;

    // Also get geo for caller
    let geo = null;
    try { geo = await geoLookup(ip); } catch {}

    return NextResponse.json({
      isOpen: true,
      userCount,
      limit: 100,
      callerCountry: geo?.country ?? null,
      callerCountryCode: geo?.countryCode ?? null,
      callerCity: geo?.city ?? null,
    });
  } catch (e: any) {
    console.error("[waitlist GET]", e);
    return NextResponse.json({ isOpen: true, userCount: 0, limit: 100 });
  }
}

// POST — join waitlist
export async function POST(req: NextRequest) {
  const ip = extractIp(req);
  try {
    const body = await req.json();
    const { email, referralCode: usedCode } = body;

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Valid email required" }, { status: 400 });
    }

    const db = getDb();

    // Check duplicate
    const existing = await db.select().from(schema.waitlist).where(eq(schema.waitlist.email, email.toLowerCase()));
    if (existing.length > 0) {
      const pos = await getPosition(db, existing[0].id);
      return NextResponse.json({
        success: true,
        alreadyJoined: true,
        referralCode: existing[0].referralCode,
        position: pos,
        referralCount: existing[0].referralCount ?? 0,
      });
    }

    // Geo lookup
    let country = "";
    let countryCode = "";
    let city = "";
    try {
      const geo = await geoLookup(ip);
      if (geo) { country = geo.country; countryCode = geo.countryCode; city = geo.city ?? ""; }
    } catch {}

    const referralCode = crypto.randomBytes(4).toString("hex").toUpperCase();
    const id = crypto.randomUUID();
    const now = Date.now();

    await db.insert(schema.waitlist).values({
      id,
      email: email.toLowerCase(),
      country: `${countryCode}|${country}|${city}`,
      ip,
      source: usedCode ? "referral" : "organic",
      referredBy: usedCode || null,
      referralCode,
      referralCount: 0,
      paid: 0,
      status: "pending",
      createdAt: now,
    });

    // Bump referrer count
    if (usedCode) {
      const referrer = await db.select().from(schema.waitlist).where(eq(schema.waitlist.referralCode, usedCode));
      if (referrer.length > 0) {
        await db.update(schema.waitlist)
          .set({ referralCount: (referrer[0].referralCount || 0) + 1 })
          .where(eq(schema.waitlist.referralCode, usedCode));
      }
    }

    const position = await getPosition(db, id);

    logApi({ method: "POST", path: "/api/waitlist", type: "auth", status: 200, ip, userEmail: email });
    return NextResponse.json({
      success: true,
      referralCode,
      position,
      country,
      countryCode,
      city,
    });
  } catch (e: any) {
    console.error("[waitlist POST]", e);
    return NextResponse.json({ error: "Failed to join waitlist" }, { status: 500 });
  }
}

async function getPosition(db: any, id: string): Promise<number> {
  try {
    const all = await db.select({ id: schema.waitlist.id, createdAt: schema.waitlist.createdAt, referralCount: schema.waitlist.referralCount })
      .from(schema.waitlist)
      .orderBy(desc(schema.waitlist.referralCount), schema.waitlist.createdAt);
    const idx = all.findIndex((r: any) => r.id === id);
    return idx + 1;
  } catch { return 0; }
}
