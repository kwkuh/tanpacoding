"use client";
import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";

const FEATURES = [
  {
    icon: "🔌",
    title: "REST & WebSocket API",
    desc: "Full programmatic control over agents, conversations, and deployments.",
    status: "beta",
  },
  {
    icon: "🤖",
    title: "Custom Agent SDK",
    desc: "Build agents with custom tools, memory, and personality in TypeScript.",
    status: "coming",
  },
  {
    icon: "📡",
    title: "Webhooks & Events",
    desc: "Real-time notifications for messages, agent status, and user actions.",
    status: "coming",
  },
  {
    icon: "🧩",
    title: "Integrations Marketplace",
    desc: "Publish and sell custom integrations. Earn from the developer community.",
    status: "coming",
  },
  {
    icon: "📊",
    title: "Analytics API",
    desc: "Access conversation analytics, usage metrics, and engagement data.",
    status: "coming",
  },
  {
    icon: "🔐",
    title: "OAuth & Partner Access",
    desc: "White-label solutions and partner API access for enterprise deployments.",
    status: "beta",
  },
];

type Section = "overview" | "partner";

export default function DevelopersPage() {
  const [section, setSection] = useState<Section>("overview");
  const [partnerToken, setPartnerToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [partnerAuth, setPartnerAuth] = useState(false);
  const [partnerData, setPartnerData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loginPartner = async () => {
    if (!partnerToken.trim()) return;
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/partners/gravity", {
        headers: { "x-partner-token": partnerToken.trim() },
      });
      if (!res.ok) { setError("Invalid token"); return; }
      const data = await res.json();
      setPartnerData(data);
      setPartnerAuth(true);
    } catch { setError("Connection failed"); }
    finally { setLoading(false); }
  };

  return (
    <div className="dash-deck public-deck min-h-screen bg-[#060606] text-white">
      {/* Header */}
      <nav className="border-b border-white/5">
        <div className="max-w-4xl mx-auto px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-[#ff5a2d] flex items-center justify-center text-white font-bold text-xs">A</div>
            <span className="text-base font-bold">TanpaCoding</span>
            <span className="text-[10px] font-mono text-[#ff5a2d] border border-[#ff5a2d]/30 px-1.5 py-0.5 rounded ml-1">DEV</span>
          </div>
          <div className="flex gap-1">
            {(["overview", "partner"] as const).map(s => (
              <button key={s} onClick={() => setSection(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${section===s?"bg-white/10 text-white":"text-white/40 hover:text-white/70"}`}>
                {s === "overview" ? "Developer Hub" : "Partner Portal"}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-10">
        <AnimatePresence mode="wait">
          {section === "overview" && (
            <motion.div key="overview" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:0.2}}>
              {/* Hero */}
              <div className="text-center mb-12">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.03] text-[11px] font-mono text-white/40 mb-5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ff5a2d] animate-pulse" />
                  Developer Preview
                </div>
                <h1 className="text-4xl font-bold tracking-tight mb-3">Build on TanpaCoding</h1>
                <p className="text-white/40 text-sm max-w-md mx-auto leading-relaxed">
                  APIs, SDKs, and tools to extend the platform. Create custom agents, integrations, and experiences.
                </p>
              </div>

              {/* Feature grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-12">
                {FEATURES.map((f, i) => (
                  <motion.div key={f.title}
                    initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*0.05}}
                    className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 hover:bg-white/[0.04] transition-colors">
                    <div className="flex items-start gap-3">
                      <span className="text-xl mt-0.5">{f.icon}</span>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-sm font-semibold text-white">{f.title}</h3>
                          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                            f.status==="beta"?"bg-green-500/15 text-green-400 border border-green-500/20":"bg-white/5 text-white/30 border border-white/10"
                          }`}>
                            {f.status === "beta" ? "BETA" : "COMING SOON"}
                          </span>
                        </div>
                        <p className="text-xs text-white/35 leading-relaxed">{f.desc}</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Quick start code block */}
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] overflow-hidden mb-8">
                <div className="px-4 py-2.5 border-b border-white/5 flex items-center gap-2">
                  <span className="text-[10px] font-mono text-white/30">Quick Start</span>
                </div>
                <pre className="p-4 text-xs font-mono text-white/50 overflow-x-auto">
{`// Create an agent via API (authenticated dashboard session)
const res = await fetch("https://tanpacoding.com/api/user/agents", {
  method: "POST",
  headers: {
    "Content-Type": "application/json"
  },
  credentials: "include",
  body: JSON.stringify({
    id: "agent_" + crypto.randomUUID(),
    name: "My Agent",
    model: "gpt-4o",
    systemPrompt: "You are a helpful assistant."
  })
});

const agent = await res.json();
console.log("Agent created:", agent.id);`}
                </pre>
              </div>

              {/* CTA */}
              <div className="text-center">
                <div className="inline-flex flex-col items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-8">
                  <span className="text-2xl">🚀</span>
                  <h3 className="text-lg font-semibold">Get API Access</h3>
                  <p className="text-xs text-white/35 max-w-sm">Developer API keys will be available during Phase 2. Join the waitlist to get early access.</p>
                  <a href="/waitlist" className="mt-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all"
                    style={{background:"linear-gradient(135deg,#ff5a2d,#e84a1e)",boxShadow:"0 4px 20px rgba(255,90,45,0.25)"}}>
                    Join Waitlist →
                  </a>
                </div>
              </div>
            </motion.div>
          )}

          {section === "partner" && (
            <motion.div key="partner" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:0.2}}>
              {!partnerAuth ? (
                <div className="max-w-sm mx-auto text-center pt-12">
                  <p className="text-[11px] font-mono text-[#ff5a2d] uppercase tracking-widest mb-2">ANTON.BOT</p>
                  <h2 className="text-2xl font-bold tracking-tight mb-1">Partner Portal</h2>
                  <p className="text-white/40 text-sm mb-6">Authenticate with your partner API token to access docs & tools.</p>
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 text-left">
                    <label className="text-[10px] font-mono text-white/30 uppercase tracking-widest">API TOKEN</label>
                    <div className="relative mt-1.5 mb-3">
                      <input type={showToken?"text":"password"} value={partnerToken} onChange={e=>setPartnerToken(e.target.value)} placeholder="Paste your partner token..."
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-white font-mono text-sm focus:outline-none focus:border-[#ff5a2d]/40 pr-14" />
                      <button onClick={()=>setShowToken(!showToken)} className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-white/30 hover:text-white/60">{showToken?"HIDE":"SHOW"}</button>
                    </div>
                    {error && <p className="text-red-400 text-xs font-mono mb-2">{error}</p>}
                    <button onClick={loginPartner} disabled={loading}
                      className="w-full py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-40"
                      style={{background:"linear-gradient(135deg,#ff5a2d,#c94420)"}}>
                      {loading?"Authenticating...":"Sign In"}
                    </button>
                  </div>
                  <p className="text-white/20 text-[11px] font-mono mt-4">This portal is restricted to authorized partners only.</p>
                </div>
              ) : (
                <div>
                  <h2 className="text-xl font-bold mb-4">Partner Dashboard</h2>
                  <pre className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-xs font-mono text-white/50 overflow-x-auto">
                    {JSON.stringify(partnerData, null, 2)}
                  </pre>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/5 mt-16">
        <div className="max-w-4xl mx-auto px-6 py-6 flex items-center justify-between text-[11px] font-mono text-white/15">
          <div className="flex items-center gap-2">
            <div className="h-4 w-4 rounded bg-[#ff5a2d] flex items-center justify-center text-white text-[7px] font-bold">A</div>
            TanpaCoding Developer Hub
          </div>
          <a href="https://tanpacoding.com" className="hover:text-white/40">tanpacoding.com</a>
        </div>
      </footer>
    </div>
  );
}
