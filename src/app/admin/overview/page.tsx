"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, Spinner, SectionTitle, Card, CardHeader, Badge,
  StatusBadge, StatusDot, EmptyState, MetricRow, Progress, motion,
} from "../_components/shared";
import type { UnifiedStats } from "../_components/shared";

export default function OverviewPage() {
  const token = useAdminToken();
  const [stats, setStats] = useState<UnifiedStats | null>(null);

  useEffect(() => {
    if (!token) return;
    const fetchStats = () => api("/api/admin/unified-stats", token).then(setStats).catch(() => {});
    fetchStats();
    const iv = setInterval(fetchStats, 30000);
    return () => clearInterval(iv);
  }, [token]);

  if (!stats) return <Spinner />;

  const agentOnline = stats.agents.byStatus["online"] || 0;
  const agentErr = stats.agents.byStatus["error"] || 0;

  return (
    <div className="space-y-8">
      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        {[
          { label: "TOTAL USERS", val: stats.saasUsers.total, sub: `+${stats.saasUsers.recentSignups} this week` },
          { label: "AI AGENTS", val: stats.agents.total, sub: `${agentOnline} online` },
          { label: "MESSAGES", val: stats.app.messages.toLocaleString(), sub: `${stats.app.conversations} conversations` },
          { label: "EST. MRR", val: `$${stats.subscriptions.estimatedMRR}`, sub: `${stats.subscriptions.active} active` },
        ].map((m, i) => (
          <div key={i} className="bg-[#000] p-6 group hover:bg-[#0a0a0a] transition-colors">
            <div className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider mb-3">{m.label}</div>
            <div className="text-2xl lg:text-3xl font-semibold text-white tracking-tight">{m.val}</div>
            <div className="text-xs font-mono text-[#A1A1A1]/40 mt-1">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* User breakdown */}
        <Card className="p-6">
          <SectionTitle>User Breakdown</SectionTitle>
          <div className="mt-4">
            <MetricRow label="Agent PIN users" value={(stats.saasUsers as any).pinUsers || 0} />
            <MetricRow label="Email/password" value={(stats.saasUsers as any).credentialUsers || 0} />
            <MetricRow label="Google OAuth" value={stats.saasUsers.google} />
            <MetricRow label="Email verified" value={stats.saasUsers.verified} />
            <MetricRow label="Admins" value={stats.saasUsers.admins} />
          </div>
        </Card>

        {/* Subscriptions */}
        <Card className="p-6">
          <SectionTitle>Subscriptions</SectionTitle>
          <div className="mt-4">
            {Object.entries(stats.subscriptions.planCounts).length > 0 ? (
              Object.entries(stats.subscriptions.planCounts).map(([plan, count]) => (
                <div key={plan} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                  <span className="text-[#A1A1A1] text-sm font-mono capitalize">{plan}</span>
                  <div className="flex items-center gap-3">
                    <div className="w-20"><Progress value={count} max={stats.saasUsers.total} warn={999} crit={999} /></div>
                    <span className="text-white text-sm font-semibold w-6 text-right">{count}</span>
                  </div>
                </div>
              ))
            ) : <EmptyState text="No subscriptions yet" />}
          </div>
        </Card>

        {/* Agent health */}
        <Card className="p-6">
          <SectionTitle>Agent Health</SectionTitle>
          <div className="mt-4">
            {Object.entries(stats.agents.byStatus).length > 0 ? (
              Object.entries(stats.agents.byStatus).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                  <StatusBadge status={status} />
                  <span className="text-white text-sm font-semibold">{count}</span>
                </div>
              ))
            ) : <EmptyState text="No agents running" />}
            {agentErr > 0 && (
              <div className="mt-3 p-3 rounded-lg bg-red-500/5 border border-red-500/10">
                <span className="text-red-400 text-xs font-mono">{agentErr} agent{agentErr > 1 ? "s" : ""} in error state — check Agents tab</span>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Recent agents table */}
      {stats.agents.list.length > 0 && (
        <Card>
          <CardHeader>Recent Agents</CardHeader>
          <div className="divide-y divide-white/5">
            {stats.agents.list.slice(0, 6).map(a => (
              <div key={a.id} className="px-6 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#ff5a2d]/10 border border-[#ff5a2d]/20 flex items-center justify-center text-[10px] font-mono font-bold text-[#ff5a2d]">
                    {a.agent_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{a.agent_name}</div>
                    <div className="text-[11px] font-mono text-[#A1A1A1]/50">{a.model.replace("bailian/", "")} · :{a.openclaw_port}</div>
                  </div>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {(stats as any).waitlist && (
        <Card className="p-6">
          <SectionTitle>Waitlist</SectionTitle>
          <div className="mt-4 space-y-1">
            <MetricRow label="Total signups" value={(stats as any).waitlist.total} />
            <MetricRow label="Pending" value={(stats as any).waitlist.pending} />
            <MetricRow label="Approved" value={(stats as any).waitlist.approved} />
            <MetricRow label="Paid skip" value={(stats as any).waitlist.paid} />
          </div>
          {Object.keys((stats as any).waitlist.countries || {}).length > 0 && (
            <div className="mt-4">
              <div className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider mb-2">By Country</div>
              {(Object.entries((stats as any).waitlist.countries) as [string,number][])
                .sort((a,b) => b[1]-a[1]).slice(0,5).map(([country, count]) => (
                <div key={country} className="flex justify-between text-sm py-1 border-b border-white/5">
                  <span className="text-white/60">{country}</span>
                  <span className="text-white font-mono">{String(count)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
