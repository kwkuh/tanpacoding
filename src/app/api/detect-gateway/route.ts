import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { homedir } from "os";
import { join } from "path";

function isAllowed(req: NextRequest) {
  const session =
    req.cookies.get("ab_session")?.value ||
    req.headers.get("x-session-token");
  const admin =
    req.headers.get("x-admin-token") ||
    req.cookies.get("ab_admin")?.value;
  return Boolean(session || (admin && admin === process.env.ADMIN_PASSWORD));
}

export async function GET(req: NextRequest) {
  if (!isAllowed(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const configPath = join(homedir(), ".openclaw", "openclaw.json");
    const raw = await readFile(configPath, "utf-8");
    const config = JSON.parse(raw);

    const gateway = config?.gateway;
    if (!gateway?.auth?.token) {
      return NextResponse.json({ found: false });
    }

    const port = gateway.port ?? 18789;
    const url = `ws://localhost:${port}`;

    return NextResponse.json({ found: true, url });
  } catch {
    return NextResponse.json({ found: false });
  }
}
