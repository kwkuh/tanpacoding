"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  api, useAdminToken, Spinner, Btn, Card, CardHeader, Badge,
  SectionTitle, Th, Td,
} from "../_components/shared";

type LogType = "all" | "api" | "auth" | "gravity" | "partner" | "admin" | "system" | "error" | "chat";

interface LogEntry {
  id: string;
  timestamp: number;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  type: string;
  userId: string | null;
  userEmail: string | null;
  ip: string | null;
  userAgent: string | null;
  requestBody: string | null;
  responseSummary: string | null;
  error: string | null;
  meta: string | null;
}

interface LogStats {
  total: number;
  last1h: number;
  last24h: number;
  last7d: number;
  errors: number;
  avgDuration: number;
  topPaths: { path: string; count: number; avgMs: number }[];
  recentErrors: LogEntry[];
  hourly: { hour: number; count: number }[];
}

const TYPE_COLORS: Record<string, string> = {
  api: "bg-blue-500/20 text-blue-400",
  auth: "bg-purple-500/20 text-purple-400",
  gravity: "bg-amber-500/20 text-amber-400",
  partner: "bg-cyan-500/20 text-cyan-400",
  admin: "bg-orange-500/20 text-orange-400",
  system: "bg-gray-500/20 text-gray-400",
  error: "bg-red-500/20 text-red-400",
  chat: "bg-emerald-500/20 text-emerald-400",
};

const METHOD_COLORS: Record<string, string> = {
  GET: "text-emerald-400",
  POST: "text-blue-400",
  PUT: "text-amber-400",
  DELETE: "text-red-400",
  PATCH: "text-purple-400",
};

function statusColor(s: number): string {
  if (s >= 200 && s < 300) return "text-emerald-400";
  if (s >= 300 && s < 400) return "text-blue-400";
  if (s >= 400 && s < 500) return "text-amber-400";
  if (s >= 500) return "text-red-400";
  return "text-[#A1A1A1]/40";
}

function fmtTime(ts: number): string {
  const d = new Date(ts);
  const now = Date.now();
  const diff = now - ts;
  const pad = (n: number) => n.toString().padStart(2, "0");
  const time = pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  if (diff < 86400000) return time;
  return pad(d.getMonth() + 1) + "/" + pad(d.getDate()) + " " + time;
}

function JsonViewer({ data }: { data: string | null }) {
  if (!data) return <span className="text-[#A1A1A1]/20">—</span>;
  try {
    const obj = JSON.parse(data);
    return (
      <pre className="text-xs font-mono text-[#A1A1A1]/60 whitespace-pre-wrap break-all max-h-60 overflow-y-auto bg-[#000] rounded-lg p-3 border border-white/5">
        {JSON.stringify(obj, null, 2)}
      </pre>
    );
  } catch {
    return <pre className="text-xs font-mono text-[#A1A1A1]/60 whitespace-pre-wrap break-all">{data}</pre>;
  }
}

export default function LogsPage() {
  const token = useAdminToken();
  const [view, setView] = useState<"live" | "stats">("live");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [stats, setStats] = useState<LogStats | null>(null);
  const [total, setTotal] = useState(0);
  const [typeCounts, setTypeCounts] = useState<{ type: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const intervalRef = useRef<any>(null);

  // Filters
  const [type, setType] = useState<LogType>("all");
  const [method, setMethod] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(0);
  const limit = 50;

  const fetchLogs = useCallback(() => {
    const params = new URLSearchParams();
    if (type !== "all") params.set("type", type);
    if (method) params.set("method", method);
    if (statusFilter) params.set("status", statusFilter);
    if (search) params.set("search", search);
    params.set("limit", String(limit));
    params.set("offset", String(page * limit));
    api("/api/admin/logs?" + params.toString(), token)
      .then((d: any) => {
        setLogs(d.logs || []);
        setTotal(d.total || 0);
        setTypeCounts(d.typeCounts || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [token, type, method, statusFilter, search, page]);

  const fetchStats = useCallback(() => {
    api("/api/admin/logs", token, { method: "POST" })
      .then(setStats)
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    fetchLogs();
    fetchStats();
  }, [fetchLogs, fetchStats]);

  useEffect(() => {
    if (!autoRefresh) { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => { fetchLogs(); fetchStats(); }, 5000);
    return () => clearInterval(intervalRef.current);
  }, [autoRefresh, fetchLogs, fetchStats]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(0);
  };

  const clearLogs = async (days?: number) => {
    if (!confirm(days ? "Clear logs older than " + days + " days?" : "Clear ALL logs?")) return;
    const params = days ? "?older_than=" + days : "";
    await api("/api/admin/logs" + params, token, { method: "DELETE" });
    fetchLogs();
    fetchStats();
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6">
      {/* Stats bar */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
          {[
            { label: "Total", value: stats.total.toLocaleString(), color: "text-white" },
            { label: "Last 1h", value: stats.last1h.toLocaleString(), color: "text-white" },
            { label: "Last 24h", value: stats.last24h.toLocaleString(), color: "text-white" },
            { label: "Last 7d", value: stats.last7d.toLocaleString(), color: "text-white" },
            { label: "Errors (24h)", value: stats.errors.toLocaleString(), color: stats.errors > 0 ? "text-red-400" : "text-emerald-400" },
            { label: "Avg Latency", value: stats.avgDuration + "ms", color: stats.avgDuration > 500 ? "text-amber-400" : "text-emerald-400" },
          ].map(s => (
            <div key={s.label} className="bg-[#000] p-4">
              <div className="text-[10px] font-mono text-[#A1A1A1]/40 uppercase tracking-wider mb-1">{s.label}</div>
              <div className={"text-xl font-semibold " + s.color}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* View toggle + filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-2">
          <button onClick={() => setView("live")}
            className={"px-3 py-1.5 rounded-lg text-xs font-mono transition-all " + (view === "live" ? "bg-white text-black" : "text-[#A1A1A1]/50 hover:text-white border border-white/10")}>
            LIVE FEED
          </button>
          <button onClick={() => setView("stats")}
            className={"px-3 py-1.5 rounded-lg text-xs font-mono transition-all " + (view === "stats" ? "bg-white text-black" : "text-[#A1A1A1]/50 hover:text-white border border-white/10")}>
            ANALYTICS
          </button>
        </div>
        <div className="flex gap-2 items-center">
          <button onClick={() => setAutoRefresh(!autoRefresh)}
            className={"px-3 py-1.5 rounded-lg text-xs font-mono border transition-all " + (autoRefresh ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10" : "border-white/10 text-[#A1A1A1]/40")}>
            {autoRefresh ? "● LIVE" : "○ PAUSED"}
          </button>
          <Btn onClick={() => { fetchLogs(); fetchStats(); }}>Refresh</Btn>
        </div>
      </div>

      {view === "live" ? (
        <>
          {/* Filters */}
          <div className="flex flex-wrap gap-2 items-center">
            {/* Type filter */}
            <div className="flex gap-1 flex-wrap">
              {(["all", "api", "auth", "gravity", "partner", "admin", "chat", "system", "error"] as LogType[]).map(t => (
                <button key={t} onClick={() => { setType(t); setPage(0); }}
                  className={"px-2.5 py-1 rounded-md text-[11px] font-mono transition-all " +
                    (type === t ? "bg-white/10 text-white" : "text-[#A1A1A1]/30 hover:text-[#A1A1A1]/60")}>
                  {t.toUpperCase()}
                  {t !== "all" && typeCounts.find(c => c.type === t)
                    ? " (" + typeCounts.find(c => c.type === t)!.count + ")"
                    : ""}
                </button>
              ))}
            </div>

            {/* Method filter */}
            <select value={method} onChange={e => { setMethod(e.target.value); setPage(0); }}
              className="bg-[#000] border border-white/10 rounded-lg px-2 py-1 text-xs font-mono text-[#A1A1A1] focus:outline-none focus:border-white/20">
              <option value="">All methods</option>
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>

            {/* Status filter */}
            <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(0); }}
              className="bg-[#000] border border-white/10 rounded-lg px-2 py-1 text-xs font-mono text-[#A1A1A1] focus:outline-none focus:border-white/20">
              <option value="">All status</option>
              <option value="2xx">2xx OK</option>
              <option value="4xx">4xx Client Error</option>
              <option value="5xx">5xx Server Error</option>
            </select>

            {/* Search */}
            <form onSubmit={handleSearch} className="flex gap-1">
              <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="Search..."
                className="bg-[#000] border border-white/10 rounded-lg px-3 py-1 text-xs font-mono text-white w-40 focus:outline-none focus:border-white/20 placeholder:text-white/15" />
              {search && (
                <button type="button" onClick={() => { setSearch(""); setSearchInput(""); setPage(0); }}
                  className="text-[#A1A1A1]/40 hover:text-white text-xs font-mono px-1">✕</button>
              )}
            </form>

            {/* Clear */}
            <div className="ml-auto flex gap-1">
              <button onClick={() => clearLogs(7)} className="text-[10px] font-mono text-[#A1A1A1]/20 hover:text-amber-400 transition-colors">Clear 7d+</button>
              <button onClick={() => clearLogs()} className="text-[10px] font-mono text-[#A1A1A1]/20 hover:text-red-400 transition-colors">Clear All</button>
            </div>
          </div>

          {/* Logs table */}
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/5">
                    <Th>Time</Th>
                    <Th>Type</Th>
                    <Th>Method</Th>
                    <Th>Path</Th>
                    <Th>Status</Th>
                    <Th>Duration</Th>
                    <Th>IP</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.03]">
                  {loading && logs.length === 0 ? (
                    <tr><td colSpan={7} className="py-12 text-center"><Spinner /></td></tr>
                  ) : logs.length === 0 ? (
                    <tr><td colSpan={7} className="py-12 text-center text-[#A1A1A1]/30 text-sm font-mono">No logs found</td></tr>
                  ) : logs.map(log => (
                    <tr key={log.id} className="group cursor-pointer hover:bg-white/[0.015] transition-colors"
                      onClick={() => setExpanded(expanded === log.id ? null : log.id)}>
                      <Td className="text-[#A1A1A1]/50 text-xs font-mono whitespace-nowrap">{fmtTime(log.timestamp)}</Td>
                      <Td>
                        <span className={"inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-medium " + (TYPE_COLORS[log.type] || TYPE_COLORS.api)}>
                          {log.type}
                        </span>
                      </Td>
                      <Td className={"text-xs font-mono font-semibold " + (METHOD_COLORS[log.method] || "text-white")}>{log.method}</Td>
                      <Td className="text-sm font-mono text-white max-w-[200px] truncate">{log.path}</Td>
                      <Td className={"text-sm font-mono font-semibold " + statusColor(log.status)}>{log.status || "—"}</Td>
                      <Td className={"text-xs font-mono " + (log.durationMs > 1000 ? "text-red-400" : log.durationMs > 300 ? "text-amber-400" : "text-[#A1A1A1]/40")}>
                        {log.durationMs}ms
                      </Td>
                      <Td className="text-[#A1A1A1]/30 text-[11px] font-mono">{log.ip || "—"}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Expanded detail */}
            {expanded && logs.find(l => l.id === expanded) && (() => {
              const log = logs.find(l => l.id === expanded)!;
              return (
                <div className="border-t border-white/5 p-6 space-y-4 bg-[#0a0a0a]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className={"inline-block px-2 py-0.5 rounded text-xs font-mono font-medium " + (TYPE_COLORS[log.type] || TYPE_COLORS.api)}>
                        {log.type}
                      </span>
                      <span className={"font-mono text-sm font-semibold " + (METHOD_COLORS[log.method] || "text-white")}>{log.method}</span>
                      <span className="font-mono text-sm text-white">{log.path}</span>
                      <span className={"font-mono text-sm font-semibold " + statusColor(log.status)}>{log.status}</span>
                      <span className="font-mono text-xs text-[#A1A1A1]/40">{log.durationMs}ms</span>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); setExpanded(null); }} className="text-[#A1A1A1]/40 hover:text-white text-sm">✕</button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
                    <div><span className="text-[#A1A1A1]/30">Time</span><div className="text-white mt-0.5">{new Date(log.timestamp).toISOString()}</div></div>
                    <div><span className="text-[#A1A1A1]/30">IP</span><div className="text-white mt-0.5">{log.ip || "—"}</div></div>
                    <div><span className="text-[#A1A1A1]/30">User</span><div className="text-white mt-0.5">{log.userEmail || log.userId || "—"}</div></div>
                    <div><span className="text-[#A1A1A1]/30">User-Agent</span><div className="text-white/50 mt-0.5 truncate max-w-[200px]" title={log.userAgent || ""}>{log.userAgent || "—"}</div></div>
                  </div>

                  {log.error && (
                    <div>
                      <span className="text-[10px] font-mono text-red-400/60 uppercase tracking-wider">Error</span>
                      <div className="mt-1 p-3 rounded-lg bg-red-500/5 border border-red-500/10 text-sm font-mono text-red-400">{log.error}</div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="text-[10px] font-mono text-[#A1A1A1]/30 uppercase tracking-wider">Request Body</span>
                      <div className="mt-1"><JsonViewer data={log.requestBody} /></div>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono text-[#A1A1A1]/30 uppercase tracking-wider">Response</span>
                      <div className="mt-1"><JsonViewer data={log.responseSummary} /></div>
                    </div>
                  </div>

                  {log.meta && (
                    <div>
                      <span className="text-[10px] font-mono text-[#A1A1A1]/30 uppercase tracking-wider">Meta</span>
                      <div className="mt-1"><JsonViewer data={log.meta} /></div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="border-t border-white/5 px-6 py-3 flex items-center justify-between">
                <span className="text-xs font-mono text-[#A1A1A1]/30">{total.toLocaleString()} logs total</span>
                <div className="flex gap-2">
                  <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
                    className="px-3 py-1 rounded text-xs font-mono border border-white/10 disabled:opacity-20 hover:bg-white/5 transition-all text-[#A1A1A1]">← Prev</button>
                  <span className="text-xs font-mono text-[#A1A1A1]/40 py-1">{page + 1} / {totalPages}</span>
                  <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}
                    className="px-3 py-1 rounded text-xs font-mono border border-white/10 disabled:opacity-20 hover:bg-white/5 transition-all text-[#A1A1A1]">Next →</button>
                </div>
              </div>
            )}
          </Card>
        </>
      ) : (
        /* ANALYTICS VIEW */
        <div className="space-y-6">
          {/* Top API paths */}
          {stats && stats.topPaths.length > 0 && (
            <Card>
              <CardHeader>Top Endpoints (24h)</CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr className="border-b border-white/5"><Th>Path</Th><Th>Requests</Th><Th>Avg Latency</Th><Th>Chart</Th></tr></thead>
                  <tbody className="divide-y divide-white/[0.03]">
                    {stats.topPaths.map(p => {
                      const maxCount = stats.topPaths[0]?.count || 1;
                      return (
                        <tr key={p.path} className="hover:bg-white/[0.015] transition-colors cursor-pointer"
                          onClick={() => { setSearch(p.path); setSearchInput(p.path); setView("live"); setPage(0); }}>
                          <Td className="font-mono text-sm text-white">{p.path}</Td>
                          <Td className="font-mono text-sm text-white font-semibold">{p.count}</Td>
                          <Td className={"font-mono text-sm " + (p.avgMs > 500 ? "text-amber-400" : "text-[#A1A1A1]/50")}>{Math.round(p.avgMs)}ms</Td>
                          <Td className="w-32">
                            <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                              <div className="h-full rounded-full bg-[#ff5a2d]/60" style={{ width: (p.count / maxCount * 100) + "%" }} />
                            </div>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Recent errors */}
          {stats && stats.recentErrors.length > 0 && (
            <Card>
              <CardHeader>Recent Errors (24h)</CardHeader>
              <div className="divide-y divide-white/[0.03]">
                {stats.recentErrors.map(err => (
                  <div key={err.id} className="px-6 py-3 hover:bg-white/[0.015] transition-colors">
                    <div className="flex items-center gap-3">
                      <span className={"font-mono text-xs font-semibold " + statusColor(err.status)}>{err.status}</span>
                      <span className={"font-mono text-xs font-semibold " + (METHOD_COLORS[err.method] || "text-white")}>{err.method}</span>
                      <span className="font-mono text-sm text-white">{err.path}</span>
                      <span className="text-xs font-mono text-[#A1A1A1]/30 ml-auto">{fmtTime(err.timestamp)}</span>
                    </div>
                    {err.error && <p className="text-xs font-mono text-red-400/60 mt-1">{err.error}</p>}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Hourly activity chart */}
          {stats && stats.hourly.length > 0 && (
            <Card className="p-6">
              <SectionTitle>Hourly Activity (24h)</SectionTitle>
              <div className="flex items-end gap-0.5 h-32 mt-4">
                {(() => {
                  const maxH = Math.max(...stats.hourly.map(h => h.count), 1);
                  return stats.hourly.map((h, i) => {
                    const pct = (h.count / maxH) * 100;
                    const hourStr = new Date(h.hour * 3600000).getHours();
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1 group" title={h.count + " requests"}>
                        <div className="w-full rounded-t bg-[#ff5a2d]/40 group-hover:bg-[#ff5a2d]/70 transition-colors"
                          style={{ height: Math.max(pct, 2) + "%" }} />
                        {i % 3 === 0 && <span className="text-[8px] font-mono text-[#A1A1A1]/20">{hourStr}h</span>}
                      </div>
                    );
                  });
                })()}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
