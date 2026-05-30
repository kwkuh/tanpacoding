import { NextRequest, NextResponse } from "next/server";
import { wakeAgent, resolveOwnedPort, touchActivity } from "@/lib/agent-proc";

// Wakes ONLY the caller's own runtime (port from session, range-locked).
export async function POST(req: NextRequest) {
  const owned = await resolveOwnedPort(req);
  if ("error" in owned)
    return NextResponse.json({ error: owned.error }, { status: owned.status });

  const r = await wakeAgent(owned.port);
  if (r.ok) await touchActivity(owned.port);
  return NextResponse.json(
    { port: owned.port, state: r.ok ? "awake" : "sleeping", ...r },
    { status: r.ok ? 200 : 502 }
  );
}
