import { NextRequest, NextResponse } from "next/server";
import { isAwake, resolveOwnedPort } from "@/lib/agent-proc";

// Status of the CALLER'S OWN runtime only — port comes from their session,
// never from the request, so one user can't probe another's process.
export async function GET(req: NextRequest) {
  const owned = await resolveOwnedPort(req);
  if ("error" in owned)
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  const awake = await isAwake(owned.port);
  return NextResponse.json({ port: owned.port, state: awake ? "awake" : "sleeping" });
}
