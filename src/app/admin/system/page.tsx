"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, fmtBytes, ago, Spinner, Btn, Card, CardHeader, Badge,
  SectionTitle, StatusBadge, Progress, Th, Td,
} from "../_components/shared";
import type { SystemInfo } from "../_components/shared";

export default function SystemPage() {
  const token = useAdminToken();
  const [sys, setSys] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => { setLoading(true); api("/api/admin/system", token).then(setSys).finally(() => setLoading(false)); }, [token]);
  useEffect(load, [load]);

  if (loading || !sys) return <Spinner />;

  const memPct = sys.memory ? (sys.memory.used / sys.memory.total) * 100 : 0;
  const diskPct = sys.disk ? parseFloat(sys.disk.usedPercent) : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        <div className="bg-[#000] p-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider">Memory</span>
            <span className={`text-sm font-mono font-semibold ${memPct > 85 ? "text-red-400" : memPct > 70 ? "text-amber-400" : "text-emerald-400"}`}>{memPct.toFixed(0)}%</span>
          </div>
          <Progress value={sys.memory?.used || 0} max={sys.memory?.total || 1} />
          <div className="text-[#A1A1A1]/40 text-xs font-mono mt-2">{fmtBytes(sys.memory?.used || 0)} / {fmtBytes(sys.memory?.total || 0)}</div>
        </div>
        <div className="bg-[#000] p-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider">Disk</span>
            <span className={`text-sm font-mono font-semibold ${diskPct > 85 ? "text-red-400" : diskPct > 70 ? "text-amber-400" : "text-emerald-400"}`}>{diskPct.toFixed(0)}%</span>
          </div>
          <Progress value={sys.disk?.used || 0} max={sys.disk?.total || 1} />
          <div className="text-[#A1A1A1]/40 text-xs font-mono mt-2">{fmtBytes(sys.disk?.used || 0)} / {fmtBytes(sys.disk?.total || 0)}</div>
        </div>
        <div className="bg-[#000] p-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider">CPU Load Average</span>
          </div>
          <div className="flex gap-6 mt-2">
            {sys.load && Object.entries(sys.load).map(([k, v]) => (
              <div key={k} className="text-center">
                <div className="text-xl font-semibold text-white">{v.toFixed(2)}</div>
                <div className="text-[#A1A1A1]/40 text-[10px] font-mono">{k}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Card className="p-6">
        <SectionTitle>Integrations</SectionTitle>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
          {Object.entries(sys.integrations).map(([key, val]) => (
            <div key={key} className="flex items-center gap-3 p-3 rounded-lg border border-white/5 hover:border-white/10 transition-colors">
              <div className={`w-2 h-2 rounded-full shrink-0 ${val ? "bg-emerald-400" : "bg-white/15"}`} />
              <span className="text-sm font-mono text-[#A1A1A1] capitalize">{key.replace(/([A-Z])/g, " $1").trim()}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader action={<Btn onClick={load}>Refresh</Btn>}>PM2 Processes ({sys.pm2.length})</CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr className="border-b border-white/5"><Th>Process</Th><Th>PID</Th><Th>Status</Th><Th>CPU</Th><Th>Memory</Th><Th>Restarts</Th><Th>Uptime</Th></tr></thead>
            <tbody className="divide-y divide-white/[0.03]">
              {sys.pm2.map(p => (
                <tr key={p.name} className="hover:bg-white/[0.015] transition-colors">
                  <Td className="font-mono text-sm text-white font-semibold">{p.name}</Td>
                  <Td className="text-[#A1A1A1]/50 text-sm font-mono">{p.pid}</Td>
                  <Td><StatusBadge status={p.status} /></Td>
                  <Td className="text-[#A1A1A1] text-sm font-mono">{p.cpu}%</Td>
                  <Td className="text-[#A1A1A1] text-sm font-mono">{fmtBytes(p.memory)}</Td>
                  <Td><span className={`text-sm font-mono font-semibold ${p.restarts > 50 ? "text-red-400" : p.restarts > 5 ? "text-amber-400" : "text-[#A1A1A1]/40"}`}>{p.restarts}</span></Td>
                  <Td className="text-[#A1A1A1]/40 text-sm font-mono">{p.uptime ? ago(p.uptime) : "—"}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader>Docker Containers ({sys.docker.length})</CardHeader>
        <div className="divide-y divide-white/5">
          {sys.docker.map(c => (
            <div key={c.name} className="px-6 py-3.5 flex items-center justify-between hover:bg-white/[0.015] transition-colors">
              <div>
                <div className="text-sm font-semibold text-white font-mono">{c.name}</div>
                {c.ports && <div className="text-[#A1A1A1]/30 text-xs font-mono mt-0.5">{c.ports}</div>}
              </div>
              <Badge variant={c.status.includes("healthy") || c.status.includes("Up") ? "green" : "red"}>
                {c.status.split(" (")[0]}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
