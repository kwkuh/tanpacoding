"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, Spinner, Btn, Card, CardHeader, Input, Label, Badge,
  SectionTitle, StatusBadge, EmptyState, Th, Td,
} from "../_components/shared";

interface ServerEntry {
  id: string; name: string; provider: string; status: string; ip: string | null;
  region: string | null; monthlyPrice: number | null; providerId: string | null;
  specs: string | null; specsObj: { cpu?: number; ram?: number; disk?: number; os?: string; type?: string } | null;
  agentIds: string | null; agentList: string[];
  createdAt: number; updatedAt: number;
}

export default function ServersPage() {
  const token = useAdminToken();
  const [servers, setServers] = useState<ServerEntry[]>([]);
  const [hetznerOk, setHetznerOk] = useState(false);
  const [flyioOk, setFlyioOk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [manual, setManual] = useState({ name: "", ip: "", region: "", os: "", cpu: "", ram: "", disk: "" });

  const load = useCallback(() => {
    api("/api/admin/servers", token).then(d => {
      setServers(d.servers || []);
      setHetznerOk(d.providers?.hetzner || false);
      setFlyioOk(d.providers?.flyio || false);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const sync = async (action: string) => {
    setSyncing(action);
    await api("/api/admin/servers", token, { method: "POST", body: JSON.stringify({ action }) });
    await load();
    setSyncing(null);
  };

  const addManual = async () => {
    const specs: Record<string, unknown> = {};
    if (manual.cpu) specs.cpu = Number(manual.cpu);
    if (manual.ram) specs.ram = Number(manual.ram);
    if (manual.disk) specs.disk = Number(manual.disk);
    if (manual.os) specs.os = manual.os;
    await api("/api/admin/servers", token, {
      method: "POST",
      body: JSON.stringify({
        action: "add-manual", name: manual.name, ip: manual.ip, region: manual.region || null,
        specs: Object.keys(specs).length > 0 ? JSON.stringify(specs) : null,
      }),
    });
    setManual({ name: "", ip: "", region: "", os: "", cpu: "", ram: "", disk: "" });
    setShowAdd(false);
    load();
  };

  const removeServer = async (id: string) => {
    if (!confirm("Remove this server?")) return;
    await api(`/api/admin/servers?id=${id}`, token, { method: "DELETE" });
    load();
  };

  const providerBadge = (p: string) => {
    const map: Record<string, string> = { hetzner: "blue", flyio: "orange", self: "green", manual: "default" };
    return <Badge variant={map[p] || "default"}>{p === "flyio" ? "Fly.io" : p === "self" ? "This Server" : p}</Badge>;
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Btn variant="primary" onClick={() => sync("sync-self")} disabled={syncing !== null}>{syncing === "sync-self" ? "Syncing..." : "↻ Sync Self"}</Btn>
        <Btn onClick={() => sync("sync-hetzner")} disabled={syncing !== null || !hetznerOk}>{syncing === "sync-hetzner" ? "Syncing..." : "↻ Hetzner"}</Btn>
        <Btn onClick={() => sync("sync-flyio")} disabled={syncing !== null || !flyioOk}>{syncing === "sync-flyio" ? "Syncing..." : "↻ Fly.io"}</Btn>
        <div className="flex-1" />
        <Btn onClick={() => setShowAdd(!showAdd)}>+ Add Server</Btn>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1A1]/50">
          <span className={`w-2 h-2 rounded-full ${hetznerOk ? "bg-emerald-400" : "bg-white/10"}`} />
          Hetzner {hetznerOk ? "configured" : "not configured"}
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1A1]/50">
          <span className={`w-2 h-2 rounded-full ${flyioOk ? "bg-emerald-400" : "bg-white/10"}`} />
          Fly.io {flyioOk ? "configured" : "not configured"}
        </div>
      </div>

      {showAdd && (
        <Card className="p-6">
          <SectionTitle>Add Server Manually</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
            <div><Label>Name *</Label><Input value={manual.name} onChange={e => setManual(m => ({ ...m, name: e.target.value }))} placeholder="web-01" /></div>
            <div><Label>IP Address *</Label><Input value={manual.ip} onChange={e => setManual(m => ({ ...m, ip: e.target.value }))} placeholder="1.2.3.4" /></div>
            <div><Label>Region</Label><Input value={manual.region} onChange={e => setManual(m => ({ ...m, region: e.target.value }))} placeholder="us-east" /></div>
            <div><Label>OS</Label><Input value={manual.os} onChange={e => setManual(m => ({ ...m, os: e.target.value }))} placeholder="debian-12" /></div>
            <div><Label>CPU Cores</Label><Input value={manual.cpu} onChange={e => setManual(m => ({ ...m, cpu: e.target.value }))} placeholder="2" type="number" /></div>
            <div><Label>RAM (MB)</Label><Input value={manual.ram} onChange={e => setManual(m => ({ ...m, ram: e.target.value }))} placeholder="4096" type="number" /></div>
            <div><Label>Disk (GB)</Label><Input value={manual.disk} onChange={e => setManual(m => ({ ...m, disk: e.target.value }))} placeholder="80" type="number" /></div>
          </div>
          <div className="flex gap-3 mt-4">
            <Btn variant="primary" onClick={addManual} disabled={!manual.name || !manual.ip}>Create</Btn>
            <Btn onClick={() => setShowAdd(false)}>Cancel</Btn>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader action={<span className="text-xs font-mono text-[#A1A1A1]/40">{servers.length} server{servers.length !== 1 ? "s" : ""}</span>}>Servers</CardHeader>
        {servers.length === 0 ? <EmptyState text='No servers tracked — click "Sync Self" to add this server' /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-white/5"><tr><Th>Name</Th><Th>Provider</Th><Th>Status</Th><Th>IP</Th><Th>Specs</Th><Th>Region</Th><Th>Cost</Th><Th></Th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {servers.map(s => (
                  <tr key={s.id} className="hover:bg-white/[0.02] transition-colors">
                    <Td><span className="text-white text-sm font-semibold">{s.name}</span></Td>
                    <Td>{providerBadge(s.provider)}</Td>
                    <Td><StatusBadge status={s.status} /></Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]">{s.ip || "—"}</span></Td>
                    <Td>
                      <span className="text-xs font-mono text-[#A1A1A1]/60">
                        {s.specsObj?.cpu ? `${s.specsObj.cpu}C` : ""}
                        {s.specsObj?.ram ? ` / ${s.specsObj.ram >= 1024 ? (s.specsObj.ram / 1024).toFixed(0) + "G" : s.specsObj.ram + "M"}` : ""}
                        {s.specsObj?.disk ? ` / ${s.specsObj.disk}G` : ""}
                      </span>
                    </Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]/40">{s.region || "—"}</span></Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]">{s.monthlyPrice ? `€${(s.monthlyPrice / 100).toFixed(2)}/mo` : "—"}</span></Td>
                    <Td>{s.provider !== "self" && (<Btn variant="danger" onClick={() => removeServer(s.id)} className="text-[10px]">✕</Btn>)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
