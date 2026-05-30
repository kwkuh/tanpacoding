import { NextRequest, NextResponse } from "next/server";
import { getBlueprint } from "@/lib/landing/blueprint-library";

/**
 * POST /api/blueprint
 *
 * Body: { idea: string }
 *
 * Anonymous visitors → returns a pre-baked blueprint from the library
 * (matched by keyword). This is what fuels the landing-page demo.
 *
 * Logged-in users → same response shape; the dashboard does the live
 * TACO gateway call separately and merges with this template.
 *
 * Returns immediately with the full blueprint object. The client
 * handles streaming/typewriter UX.
 */
export async function POST(req: NextRequest) {
  let idea = "";
  try {
    const body = await req.json();
    idea = String(body?.idea ?? "").slice(0, 4000);
  } catch {
    return NextResponse.json(
      { error: "invalid JSON body" },
      { status: 400 }
    );
  }

  if (!idea.trim()) {
    return NextResponse.json(
      { error: "idea is required" },
      { status: 400 }
    );
  }

  const bp = getBlueprint(idea);

  return NextResponse.json({
    idea,
    blueprint: bp,
    poweredBy: "TACO 🌮",
    handoffTo: "Trae",
  });
}

// Allow GET as a convenience for debugging in browser
export async function GET() {
  return NextResponse.json({
    info: "POST { idea: string } to receive a Trae-ready blueprint",
    samples: [
      "CRM ringan buat agensi kecil",
      "Booking dokter klinik",
      "Inventory minimarket",
    ],
  });
}
