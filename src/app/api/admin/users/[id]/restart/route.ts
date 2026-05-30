import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);
const pool = new Pool({ connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9" });

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  if (token !== process.env.ADMIN_PASSWORD) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await pool.query("SELECT * FROM ab_users WHERE id=$1", [id]);
  if (!user.rows.length) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const u = user.rows[0];
  const pmName = `oc-${u.id.slice(0, 8)}`;
  await pool.query("UPDATE ab_users SET status='starting' WHERE id=$1", [u.id]);
  try {
    await execAsync(`pm2 restart ${pmName} 2>/dev/null || OPENCLAW_STATE_DIR=/root/.openclaw-${u.id} OPENCLAW_CONFIG_PATH=/root/.openclaw-${u.id}/openclaw.json pm2 start "openclaw gateway run --port ${u.openclaw_port}" --name ${pmName}`);
    await new Promise(r => setTimeout(r, 3000));
    await pool.query("UPDATE ab_users SET status='online' WHERE id=$1", [u.id]);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    await pool.query("UPDATE ab_users SET status='error' WHERE id=$1", [u.id]);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
