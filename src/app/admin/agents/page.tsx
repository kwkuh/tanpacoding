"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, ago, Spinner, Btn, Card, CardHeader, Badge,
  StatusBadge, StatusDot, EmptyState, Th, Td,
} from "../_components/shared";
import type { PgAgent } from "../_components/shared";

export default function AgentsPage() {
  const token = useAdminToken();
  const [agents, setAgents] = useState<PgAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => { setLoading(true); api("/api/admin/users", token).then(d => setAgents(d.users || [])).finally(() => setLoading(false)); }, [token]);
  useEffect(load, [load]);

  const restart = async (id: string) => { setBusy(id); await fetch(`/api/admin/users/${id}/restart`, { method: "POST", headers: { "x-admin-token": token } }); setTimeout(() => { load(); setBusy(null); }, 2000); };
  const del = async (id: string, n: string) => { if (!confirm(`Delete agent "${n}"? This cannot be undone.`)) return; setBusy(id); await fetch(`/api/admin/users?id=${id}`, { method: "DELETE", headers: { "x-admin-token": token } }); load(); setBusy(null); };

  if (loading) return <Spinner />;

  const online = agents.filter(a => a.status === "online").length;
  const errors = agents.filter(a => a.status === "error").length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        {[
          { label: "TOTAL", val: agents.length },
          { label: "ONLINE", val: online },
          { label: "ERRORS", val: errors },
          { label: "STARTING", val: agents.filter(a => a.status === "starting").length },
        ].map((m, i) => (
          <div key={i} className="bg-[#000] p-5">
            <div className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider mb-2">{m.label}</div>
            <div className="text-2xl font-semibold text-white">{m.val}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader action={<Btn onClick={load}>Refresh</Btn>}>OpenClaw Agents</CardHeader>
        {agents.length === 0 ? <EmptyState text="No agents registered" /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-white/5"><Th>Agent</Th><Th>Model</Th><Th>Port</Th><Th>Status</Th><Th>Last Login</Th><Th>Actions</Th></tr></thead>
              <tbody className="divide-y divide-white/[0.03]">
                {agents.map(a => (
                  <tr key={a.id} className="hover:bg-white/[0.015] transition-colors">
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#ff5a2d]/10 border border-[#ff5a2d]/20 flex items-center justify-center text-[10px] font-mono font-bold text-[#ff5a2d]">{a.agent_name.slice(0, 2).toUpperCase()}</div>
                        <span className="font-mono font-semibold text-white text-sm">{a.agent_name}</span>
                      </div>
                    </Td>
                    <Td className="text-[#A1A1A1] text-sm font-mono">{a.model.replace("bailian/", "")}</Td>
                    <Td className="text-[#A1A1A1]/60 text-sm font-mono">{a.openclaw_port}</Td>
                    <Td><StatusBadge status={a.status} /></Td>
                    <Td className="text-[#A1A1A1]/40 text-sm font-mono">{a.last_login ? ago(a.last_login) : "Never"}</Td>
                    <Td>
                      <div className="flex gap-2">
                        <Btn onClick={() => restart(a.id)} disabled={busy === a.id}>{busy === a.id ? "..." : "Restart"}</Btn>
                        <Btn onClick={() => del(a.id, a.agent_name)} variant="danger" disabled={busy === a.id}>Delete</Btn>
                      </div>
                    </Td>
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
