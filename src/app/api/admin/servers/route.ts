import { NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";

function checkAdmin(req: NextRequest) {
  const token = req.headers.get("x-admin-token") || req.cookies.get("ab_admin")?.value;
  return token === process.env.ADMIN_PASSWORD;
}

// Hetzner API helper
async function hetznerApi(method: string, path: string, body?: unknown) {
  const token = process.env.HETZNER_API_TOKEN;
  if (!token) return { error: "HETZNER_API_TOKEN not configured" };
  const res = await fetch(`https://api.hetzner.cloud/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

// Fly.io Machines API helper
async function flyApi(method: string, path: string, body?: unknown) {
  const token = process.env.FLY_API_TOKEN;
  if (!token) return { error: "FLY_API_TOKEN not configured" };
  const res = await fetch(`https://api.machines.dev/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

// GET — list all servers (local DB + live provider data)
export async function GET(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action");

  const db = getDb();

  // Fetch live from provider
  if (action === "hetzner-live") {
    const data = await hetznerApi("GET", "/servers");
    return NextResponse.json(data);
  }
  if (action === "flyio-live") {
    const app = searchParams.get("app") || "";
    const data = await flyApi("GET", `/apps/${app}/machines`);
    return NextResponse.json(data);
  }
  if (action === "flyio-apps") {
    const data = await flyApi("GET", "/apps?org_slug=personal");
    return NextResponse.json(data);
  }

  // Return local DB servers
  const servers = db.select().from(schema.servers).all();

  // Enrich with agent counts from PG
  const enriched = servers.map(s => {
    let agentList: string[] = [];
    try { agentList = JSON.parse(s.agentIds || "[]"); } catch {}
    let specsObj = null;
    try { specsObj = JSON.parse(s.specs || "null"); } catch {}
    let labelsObj = null;
    try { labelsObj = JSON.parse(s.labels || "null"); } catch {}
    return { ...s, agentList, specsObj, labelsObj };
  });

  return NextResponse.json({
    servers: enriched,
    providers: {
      hetzner: !!process.env.HETZNER_API_TOKEN,
      flyio: !!process.env.FLY_API_TOKEN,
    },
  });
}

// POST — create or sync server
export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action } = body;

  const db = getDb();
  const now = Date.now();

  // Sync current server as "self"
  if (action === "sync-self") {
    const id = "self-" + (body.ip || process.env.SERVER_PUBLIC_IP || "5.78.141.213").replace(/\./g, "-");
    const existing = db.select().from(schema.servers).where(eq(schema.servers.id, id)).all();
    if (existing.length > 0) {
      db.update(schema.servers).set({ status: "running", updatedAt: now }).where(eq(schema.servers.id, id)).run();
      return NextResponse.json({ success: true, action: "updated", id });
    }
    db.insert(schema.servers).values({
      id,
      name: body.name || "TanpaCoding Primary",
      provider: "self",
      ip: body.ip || process.env.SERVER_PUBLIC_IP || "5.78.141.213",
      region: body.region || "Indonesia",
      status: "running",
      specs: JSON.stringify(body.specs || { cpu: "2 vCPU", ram: "3.8 GB", disk: "40 GB", os: "Ubuntu 24.04" }),
      agentIds: JSON.stringify(body.agentIds || []),
      monthlyPrice: body.monthlyPrice || 0,
      createdAt: now,
      updatedAt: now,
    }).run();
    return NextResponse.json({ success: true, action: "created", id });
  }

  // Sync from Hetzner
  if (action === "sync-hetzner") {
    const data = await hetznerApi("GET", "/servers");
    if (data.error) return NextResponse.json(data, { status: 400 });
    let synced = 0;
    for (const srv of (data.servers || [])) {
      const id = `hetzner-${srv.id}`;
      const existing = db.select().from(schema.servers).where(eq(schema.servers.id, id)).all();
      const values = {
        name: srv.name,
        provider: "hetzner" as const,
        providerId: String(srv.id),
        ip: srv.public_net?.ipv4?.ip || null,
        region: srv.datacenter?.name || null,
        status: srv.status || "unknown",
        specs: JSON.stringify({
          cpu: srv.server_type?.cores + " vCPU",
          ram: (srv.server_type?.memory || 0) + " GB",
          disk: (srv.server_type?.disk || 0) + " GB",
          type: srv.server_type?.name,
          os: srv.image?.description,
        }),
        labels: JSON.stringify(srv.labels || {}),
        monthlyPrice: Math.round((srv.server_type?.prices?.[0]?.price_monthly?.gross || 0) * 100),
        updatedAt: now,
      };
      if (existing.length > 0) {
        db.update(schema.servers).set(values).where(eq(schema.servers.id, id)).run();
      } else {
        db.insert(schema.servers).values({ id, ...values, agentIds: "[]", createdAt: now }).run();
      }
      synced++;
    }
    return NextResponse.json({ success: true, synced });
  }

  // Sync from Fly.io
  if (action === "sync-flyio") {
    const appsData = await flyApi("GET", "/apps?org_slug=personal");
    if (appsData.error) return NextResponse.json(appsData, { status: 400 });
    let synced = 0;
    for (const app of (appsData.apps || appsData || [])) {
      const appName = app.name || app.id;
      const machines = await flyApi("GET", `/apps/${appName}/machines`);
      for (const m of (Array.isArray(machines) ? machines : [])) {
        const id = `flyio-${m.id}`;
        const existing = db.select().from(schema.servers).where(eq(schema.servers.id, id)).all();
        const values = {
          name: `${appName}/${m.name || m.id}`,
          provider: "flyio" as const,
          providerId: m.id,
          ip: m.private_ip || null,
          region: m.region || null,
          status: m.state || "unknown",
          specs: JSON.stringify({
            cpu: m.config?.guest?.cpus + " vCPU",
            ram: (m.config?.guest?.memory_mb || 0) + " MB",
            image: m.config?.image,
          }),
          updatedAt: now,
        };
        if (existing.length > 0) {
          db.update(schema.servers).set(values).where(eq(schema.servers.id, id)).run();
        } else {
          db.insert(schema.servers).values({ id, ...values, agentIds: "[]", monthlyPrice: 0, createdAt: now }).run();
        }
        synced++;
      }
    }
    return NextResponse.json({ success: true, synced });
  }

  // Create server via Hetzner
  if (action === "create-hetzner") {
    const { name, serverType, image, location, sshKeys } = body;
    const data = await hetznerApi("POST", "/servers", {
      name, server_type: serverType || "cx22", image: image || "ubuntu-24.04",
      location: location || "fsn1", ssh_keys: sshKeys || [],
      labels: { managed_by: "tanpacoding" },
    });
    if (data.server) {
      const srv = data.server;
      const id = `hetzner-${srv.id}`;
      db.insert(schema.servers).values({
        id, name: srv.name, provider: "hetzner", providerId: String(srv.id),
        ip: srv.public_net?.ipv4?.ip || "pending",
        region: location || "fsn1", status: "creating",
        specs: JSON.stringify({ type: serverType || "cx22", image: image || "ubuntu-24.04" }),
        agentIds: "[]", monthlyPrice: 0, createdAt: now, updatedAt: now,
      }).run();
    }
    return NextResponse.json(data);
  }

  // Manual add
  if (action === "add-manual") {
    const id = crypto.randomUUID();
    db.insert(schema.servers).values({
      id,
      name: body.name || "Server",
      provider: body.provider || "self",
      providerId: body.providerId || null,
      ip: body.ip || null,
      region: body.region || null,
      status: body.status || "unknown",
      specs: body.specs ? JSON.stringify(body.specs) : null,
      agentIds: JSON.stringify(body.agentIds || []),
      deployConfig: body.deployConfig ? JSON.stringify(body.deployConfig) : null,
      monthlyPrice: body.monthlyPrice || 0,
      createdAt: now,
      updatedAt: now,
    }).run();
    return NextResponse.json({ success: true, id });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

// PATCH — update server
export async function PATCH(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, ...updates } = await req.json();
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const db = getDb();
  const updateObj: Record<string, unknown> = { updatedAt: Date.now() };
  if (updates.name !== undefined) updateObj.name = updates.name;
  if (updates.ip !== undefined) updateObj.ip = updates.ip;
  if (updates.region !== undefined) updateObj.region = updates.region;
  if (updates.status !== undefined) updateObj.status = updates.status;
  if (updates.agentIds !== undefined) updateObj.agentIds = JSON.stringify(updates.agentIds);
  if (updates.specs !== undefined) updateObj.specs = JSON.stringify(updates.specs);
  if (updates.deployConfig !== undefined) updateObj.deployConfig = JSON.stringify(updates.deployConfig);

  db.update(schema.servers).set(updateObj).where(eq(schema.servers.id, id)).run();
  return NextResponse.json({ success: true });
}

// DELETE — remove server
export async function DELETE(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const db = getDb();

  // If Hetzner — also delete from Hetzner
  if (id.startsWith("hetzner-")) {
    const srv = db.select().from(schema.servers).where(eq(schema.servers.id, id)).all();
    if (srv.length > 0 && srv[0].providerId) {
      await hetznerApi("DELETE", `/servers/${srv[0].providerId}`);
    }
  }

  db.delete(schema.servers).where(eq(schema.servers.id, id)).run();
  return NextResponse.json({ success: true });
}
