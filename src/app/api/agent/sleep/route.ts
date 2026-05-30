import { NextRequest, NextResponse } from "next/server";
import { sleepAgent, resolveOwnedPort } from "@/lib/agent-proc";

// Sleeps ONLY the caller's own runtime (port from session, range-locked).
export async function POST(req: NextRequest) {
  const owned = await resolveOwnedPort(req);
  if ("error" in owned)
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  const r = await sleepAgent(owned.port);
  return NextResponse.json(
    { port: owned.port, state: r.ok ? "sleeping" : "unknown", ...r },
    { status: r.ok ? 200 : 502 }
  );
}
