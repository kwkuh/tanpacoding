"use client";
import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { api, useAdminToken, Spinner, SectionTitle, Card } from "../_components/shared";

const FLAG: Record<string,string> = {
  US:"🇺🇸",ID:"🇮🇩",GB:"🇬🇧",CA:"🇨🇦",AU:"🇦🇺",DE:"🇩🇪",FR:"🇫🇷",JP:"🇯🇵",
  SG:"🇸🇬",IN:"🇮🇳",BR:"🇧🇷",NL:"🇳🇱",SE:"🇸🇪",NO:"🇳🇴",MY:"🇲🇾",PH:"🇵🇭",
  TH:"🇹🇭",KR:"🇰🇷",HK:"🇭🇰",NZ:"🇳🇿",ZA:"🇿🇦",MX:"🇲🇽",TR:"🇹🇷",AE:"🇦🇪",
  RU:"🇷🇺",UA:"🇺🇦",PL:"🇵🇱",ES:"🇪🇸",IT:"🇮🇹",AR:"🇦🇷",IL:"🇮🇱",NG:"🇳🇬",
};

interface Entry {
  id: string;
  email: string;
  country: string;
  ip: string;
  source: string;
  referredBy: string | null;
  referralCode: string;
  referralCount: number;
  paid: number;
  status: string;
  createdAt: number;
}

function parseCountry(raw: string) {
  const parts = (raw||"").split("|");
  return { code: parts[0]||"", name: parts[1]||raw||"", city: parts[2]||"" };
}

function timeAgo(ms: number) {
  const diff = Date.now() - ms;
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
  return `${Math.floor(diff/86400000)}d ago`;
}

export default function AdminWaitlistPage() {
  const token = useAdminToken();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all"|"pending"|"approved"|"rejected">("all");
  const [updating, setUpdating] = useState<string|null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await api("/api/admin/waitlist", token);
      setEntries(data.entries || []);
    } catch { setEntries([]); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id: string, status: string) => {
    setUpdating(id);
    try {
      await api("/api/admin/waitlist", token, { method:"PATCH", body: JSON.stringify({ id, status }) });
      setEntries(prev => prev.map(e => e.id===id ? {...e,status} : e));
    } catch {}
    finally { setUpdating(null); }
  };

  const filtered = entries
    .filter(e => filter === "all" || e.status === filter)
    .filter(e => !search || e.email.toLowerCase().includes(search.toLowerCase()) || (e.country||"").toLowerCase().includes(search.toLowerCase()));

  const stats = {
    total: entries.length,
    pending: entries.filter(e=>e.status==="pending").length,
    approved: entries.filter(e=>e.status==="approved").length,
    rejected: entries.filter(e=>e.status==="rejected").length,
    referrals: entries.filter(e=>e.source==="referral").length,
    topReferrer: entries.sort((a,b)=>(b.referralCount||0)-(a.referralCount||0))[0],
  };

  // Country breakdown
  const byCountry = entries.reduce((acc, e) => {
    const c = parseCountry(e.country);
    const key = c.code || "??";
    acc[key] = (acc[key]||0)+1;
    return acc;
  }, {} as Record<string,number>);
  const topCountries = Object.entries(byCountry).sort((a,b)=>b[1]-a[1]).slice(0,5);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <SectionTitle>Waitlist <span className="text-xs font-mono text-[#A1A1A1]/50 ml-1">({stats.total} signups)</span></SectionTitle>
        <button onClick={load} className="text-xs font-mono text-[#A1A1A1]/50 hover:text-white transition-colors border border-white/10 px-3 py-1.5 rounded-lg">
          Refresh
        </button>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          {label:"Total",value:stats.total,color:"text-white"},
          {label:"Pending",value:stats.pending,color:"text-yellow-400"},
          {label:"Approved",value:stats.approved,color:"text-green-400"},
          {label:"Via Referral",value:stats.referrals,color:"text-[#ff5a2d]"},
        ].map(s=>(
          <Card key={s.label}>
            <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
            <p className="text-xs text-[#A1A1A1]/50 font-mono mt-0.5">{s.label}</p>
          </Card>
        ))}
      </div>

      {/* Country breakdown + top referrer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
        <Card>
          <p className="text-xs font-mono text-[#A1A1A1]/50 uppercase tracking-wider mb-3">Top countries</p>
          <div className="flex flex-col gap-2">
            {topCountries.length === 0 && <p className="text-xs text-[#A1A1A1]/30 font-mono">No geo data yet</p>}
            {topCountries.map(([code,cnt])=>(
              <div key={code} className="flex items-center gap-2">
                <span className="text-base">{FLAG[code]||"🌍"}</span>
                <span className="text-xs font-mono text-white/70 flex-1">{code}</span>
                <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full bg-[#ff5a2d]/60 rounded-full" style={{width:`${(cnt/stats.total)*100}%`}} />
                </div>
                <span className="text-xs font-mono text-[#A1A1A1]/50 w-6 text-right">{cnt}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <p className="text-xs font-mono text-[#A1A1A1]/50 uppercase tracking-wider mb-3">Top referrer</p>
          {stats.topReferrer && stats.topReferrer.referralCount > 0 ? (
            <div>
              <p className="text-white font-mono text-sm truncate">{stats.topReferrer.email}</p>
              <p className="text-[#ff5a2d] font-mono text-2xl font-bold mt-1">{stats.topReferrer.referralCount} refs</p>
              <p className="text-xs font-mono text-[#A1A1A1]/40 mt-0.5">Code: {stats.topReferrer.referralCode}</p>
            </div>
          ) : <p className="text-xs text-[#A1A1A1]/30 font-mono">No referrals yet</p>}
        </Card>
      </div>

      {/* Filters + search */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search email or country..."
          className="flex-1 bg-[#0d0d0d] border border-white/10 rounded-lg px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-[#ff5a2d]/40" />
        <div className="flex gap-1.5">
          {(["all","pending","approved","rejected"] as const).map(f=>(
            <button key={f} onClick={()=>setFilter(f)}
              className={`px-3 py-2 rounded-lg text-xs font-mono transition-all ${filter===f?"bg-white/10 text-white":"text-[#A1A1A1]/50 hover:text-white"}`}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? <Spinner /> : (
        <div className="rounded-xl border border-white/8 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs font-mono text-[#A1A1A1]/30">No entries found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="border-b border-white/5 text-[#A1A1A1]/40 uppercase tracking-wider text-[10px]">
                    <th className="text-left px-4 py-3">#</th>
                    <th className="text-left px-4 py-3">Email</th>
                    <th className="text-left px-4 py-3">Location</th>
                    <th className="text-left px-4 py-3">Source</th>
                    <th className="text-left px-4 py-3">Refs</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-left px-4 py-3">Joined</th>
                    <th className="text-right px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((e, i) => {
                    const geo = parseCountry(e.country);
                    return (
                      <motion.tr key={e.id}
                        initial={{opacity:0,x:-4}} animate={{opacity:1,x:0}} transition={{delay:i*0.02}}
                        className="border-b border-white/4 hover:bg-white/2 transition-colors">
                        <td className="px-4 py-3 text-[#A1A1A1]/30">{i+1}</td>
                        <td className="px-4 py-3 text-white max-w-[160px]">
                          <span className="truncate block">{e.email}</span>
                        </td>
                        <td className="px-4 py-3 text-[#A1A1A1]/60">
                          <span className="flex items-center gap-1.5">
                            <span>{FLAG[geo.code]||"🌍"}</span>
                            <span>{geo.city ? `${geo.city}` : geo.name || "—"}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] ${e.source==="referral"?"bg-[#ff5a2d]/15 text-[#ff5a2d]":"bg-white/5 text-[#A1A1A1]/50"}`}>
                            {e.source}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`font-bold ${e.referralCount>0?"text-[#ff5a2d]":"text-[#A1A1A1]/30"}`}>{e.referralCount||0}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] ${
                            e.status==="approved"?"bg-green-500/15 text-green-400":
                            e.status==="rejected"?"bg-red-500/15 text-red-400":
                            "bg-yellow-500/15 text-yellow-400"
                          }`}>{e.status}</span>
                        </td>
                        <td className="px-4 py-3 text-[#A1A1A1]/40">{timeAgo(e.createdAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {e.status !== "approved" && (
                              <button onClick={()=>updateStatus(e.id,"approved")} disabled={updating===e.id}
                                className="px-2 py-1 rounded bg-green-500/10 hover:bg-green-500/20 text-green-400 text-[10px] transition-all disabled:opacity-40">
                                {updating===e.id?"…":"Approve"}
                              </button>
                            )}
                            {e.status !== "rejected" && (
                              <button onClick={()=>updateStatus(e.id,"rejected")} disabled={updating===e.id}
                                className="px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 text-[10px] transition-all disabled:opacity-40">
                                {updating===e.id?"…":"Reject"}
                              </button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
