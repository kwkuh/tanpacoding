"use client";
import { useState, useEffect, useCallback } from "react";
import { api, useAdminToken, Spinner, SectionTitle, Card } from "../_components/shared";

const FLAG: Record<string, string> = {
  US: "🇺🇸", ID: "🇮🇩", SG: "🇸🇬", MY: "🇲🇾", GB: "🇬🇧", AU: "🇦🇺", CA: "🇨🇦",
  IN: "🇮🇳", PH: "🇵🇭", TH: "🇹🇭", VN: "🇻🇳", JP: "🇯🇵", KR: "🇰🇷", DE: "🇩🇪",
  FR: "🇫🇷", NL: "🇳🇱", BR: "🇧🇷", NG: "🇳🇬", ZA: "🇿🇦", AE: "🇦🇪", SA: "🇸🇦",
};

function flag(cc: string) { return FLAG[cc] || "🌐"; }

function Bar({ value, max, color = "#ff5a2d" }: { value: number; max: number; color?: string }) {
  return (
    <div className="w-full bg-white/5 rounded-full h-1.5 mt-1">
      <div className="h-1.5 rounded-full transition-all" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, backgroundColor: color }} />
    </div>
  );
}

export default function GeoPage() {
  const token = useAdminToken();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"countries" | "devices" | "recent">("countries");

  const fetch_ = useCallback(() => {
    if (!token) return;
    api("/api/admin/geo-stats", token).then(setData).catch(() => {});
  }, [token]);

  useEffect(() => { fetch_(); const iv = setInterval(fetch_, 30000); return () => clearInterval(iv); }, [fetch_]);

  if (!data) return <Spinner />;

  const maxLogins = Math.max(...(data.byCountry || []).map((c: any) => c.logins), 1);

  return (
    <div className="space-y-6">
      {/* Top metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        {[
          { label: "TOTAL LOGINS", val: data.total, sub: "all time" },
          { label: "UNIQUE USERS", val: data.uniqueUsers, sub: "logged in" },
          { label: "COUNTRIES", val: data.byCountry?.length || 0, sub: "detected" },
          { label: "NON-USA", val: data.nonUSA?.count || 0, sub: `${data.nonUSA?.countries?.length || 0} countries`, warn: (data.nonUSA?.count || 0) > 0 },
        ].map((m, i) => (
          <div key={i} className="bg-[#000] p-6 hover:bg-[#0a0a0a] transition-colors">
            <div className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider mb-3">{m.label}</div>
            <div className={`text-2xl lg:text-3xl font-semibold tracking-tight ${m.warn ? "text-yellow-400" : "text-white"}`}>{m.val}</div>
            <div className="text-xs font-mono text-[#A1A1A1]/40 mt-1">{m.sub}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-white/10">
        {(["countries", "devices", "recent"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-mono capitalize transition-colors ${tab === t ? "text-white border-b-2 border-[#ff5a2d]" : "text-white/40 hover:text-white/60"}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === "countries" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <SectionTitle>Logins by Country</SectionTitle>
            <div className="mt-4 space-y-3">
              {(data.byCountry || []).slice(0, 15).map((c: any) => (
                <div key={c.countryCode}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{flag(c.countryCode)}</span>
                      <span className="text-sm text-white/80">{c.country || c.countryCode}</span>
                      {!c.isUSA && c.countryCode !== "LOCAL" && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-400/10 text-yellow-400 font-mono">non-US</span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-mono text-white">{c.logins}</span>
                      <span className="text-xs text-white/30 ml-1">logins</span>
                    </div>
                  </div>
                  <Bar value={c.logins} max={maxLogins} color={c.isUSA || c.countryCode === "LOCAL" ? "#ff5a2d" : "#facc15"} />
                </div>
              ))}
              {data.byCountry?.length === 0 && (
                <p className="text-white/30 text-sm text-center py-8">No login data yet — will populate as users log in</p>
              )}
            </div>
          </Card>

          <div className="space-y-6">
            <Card className="p-6">
              <SectionTitle>Login Method</SectionTitle>
              <div className="mt-4 space-y-2">
                {Object.entries(data.byMethod || {}).map(([method, count]: any) => (
                  <div key={method} className="flex justify-between items-center py-1 border-b border-white/5">
                    <span className="text-sm text-white/60 capitalize">{method}</span>
                    <span className="text-sm font-mono text-white">{count}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <SectionTitle>Device & Browser</SectionTitle>
              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-[11px] font-mono text-white/40 uppercase mb-2">Device</p>
                  {Object.entries(data.byDevice || {}).map(([d, c]: any) => (
                    <div key={d} className="flex justify-between text-sm py-1">
                      <span className="text-white/60 capitalize">{d}</span>
                      <span className="font-mono text-white">{c}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-white/5 pt-3">
                  <p className="text-[11px] font-mono text-white/40 uppercase mb-2">Browser</p>
                  {Object.entries(data.byBrowser || {}).map(([b, c]: any) => (
                    <div key={b} className="flex justify-between text-sm py-1">
                      <span className="text-white/60">{b}</span>
                      <span className="font-mono text-white">{c}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-white/5 pt-3">
                  <p className="text-[11px] font-mono text-white/40 uppercase mb-2">OS</p>
                  {Object.entries(data.byOS || {}).map(([o, c]: any) => (
                    <div key={o} className="flex justify-between text-sm py-1">
                      <span className="text-white/60">{o}</span>
                      <span className="font-mono text-white">{c}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === "devices" && (
        <Card className="p-6">
          <SectionTitle>Device Breakdown</SectionTitle>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: "Device Type", data: data.byDevice },
              { title: "Browser", data: data.byBrowser },
              { title: "Operating System", data: data.byOS },
            ].map(({ title, data: d }) => (
              <div key={title}>
                <p className="text-xs font-mono text-white/40 uppercase tracking-wider mb-3">{title}</p>
                {Object.entries(d || {}).sort((a: any, b: any) => b[1] - a[1]).map(([k, v]: any) => (
                  <div key={k} className="flex justify-between text-sm py-2 border-b border-white/5">
                    <span className="text-white/60">{k}</span>
                    <span className="font-mono text-white">{v}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "recent" && (
        <Card className="overflow-hidden">
          <div className="p-6 border-b border-white/10">
            <SectionTitle>Recent Logins</SectionTitle>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/5">
                  {["Time", "Email", "Country", "City", "Device", "Browser", "Method"].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[11px] font-mono text-white/40 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(data.recent || []).map((l: any) => (
                  <tr key={l.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 text-xs font-mono text-white/40">
                      {new Date(l.createdAt).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}
                    </td>
                    <td className="px-4 py-3 text-xs text-white/70 max-w-[140px] truncate">{l.email || "—"}</td>
                    <td className="px-4 py-3 text-xs text-white/70">
                      <span className="mr-1">{flag(l.countryCode || "")}</span>
                      {l.country || l.countryCode || "—"}
                      {!l.isUSA && l.countryCode !== "LOCAL" && (
                        <span className="ml-1 text-[10px] text-yellow-400">⚠</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-white/50">{l.city || "—"}</td>
                    <td className="px-4 py-3 text-xs text-white/50 capitalize">{l.device || "—"}</td>
                    <td className="px-4 py-3 text-xs text-white/50">{l.browser || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded font-mono ${
                        l.method === "google" ? "bg-blue-500/10 text-blue-400" :
                        l.method === "pin" ? "bg-purple-500/10 text-purple-400" :
                        "bg-white/5 text-white/40"
                      }`}>{l.method}</span>
                    </td>
                  </tr>
                ))}
                {!data.recent?.length && (
                  <tr><td colSpan={7} className="px-4 py-12 text-center text-white/30 text-sm">No logins tracked yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
