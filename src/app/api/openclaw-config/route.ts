import { NextRequest, NextResponse } from "next/server";
import { readFile, writeFile } from "fs/promises";
import { homedir } from "os";
import { join } from "path";

const CONFIG_PATH = join(homedir(), ".openclaw", "openclaw.json");
const WORKSPACE_PATH = join(homedir(), ".openclaw", "workspace-main");

function isAdmin(req: NextRequest) {
  const token =
    req.headers.get("x-admin-token") ||
    req.cookies.get("ab_admin")?.value;
  return Boolean(token && token === process.env.ADMIN_PASSWORD);
}

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const content = await readFile(CONFIG_PATH, "utf-8");
    return NextResponse.json({
      content,
      configPath: CONFIG_PATH,
      workspacePath: WORKSPACE_PATH,
    });
  } catch {
    return NextResponse.json({
      content: "",
      configPath: CONFIG_PATH,
      workspacePath: WORKSPACE_PATH,
    });
  }
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { content } = await req.json();
  try {
    JSON.parse(content);
    await writeFile(CONFIG_PATH, content, "utf-8");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof SyntaxError ? "Invalid JSON" : String(e) },
      { status: 400 }
    );
  }
}
