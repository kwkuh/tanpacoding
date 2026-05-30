import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);
const pool = new Pool({ connectionString: "postgresql://team9:team9_password_2026@localhost:5432/team9" });

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const res = await pool.query(`
    SELECT id, agent_name, model, openclaw_port, status, created_at, last_login
    FROM ab_users ORDER BY created_at DESC
  `);
  return NextResponse.json({ users: res.rows });
}

export async function DELETE(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const user = await pool.query("SELECT * FROM ab_users WHERE id=$1", [id]);
  if (!user.rows.length) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const u = user.rows[0];
  const pmName = `oc-${u.id.slice(0, 8)}`;
  try { await execAsync(`pm2 delete ${pmName} 2>/dev/null || true`); } catch {}

  await pool.query("DELETE FROM ab_users WHERE id=$1", [id]);
  return NextResponse.json({ ok: true });
}
