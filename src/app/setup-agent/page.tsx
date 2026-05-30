"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { motion } from "motion/react";

const MODELS = [
  { id: "bailian/qwen3.5-plus", name: "Qwen3.5 Plus", desc: "Fast & capable" },
  { id: "bailian/qwen3-coder-plus", name: "Qwen3 Coder+", desc: "Code specialist" },
  { id: "bailian/kimi-k2.5", name: "Kimi K2.5", desc: "Multimodal" },
  { id: "bailian/glm-5", name: "GLM-5", desc: "Reasoning" },
];

export default function SetupAgentPage() {
  const { data: session, status } = useSession();
  const [agentName, setAgentName] = useState("");
  const [selectedModel, setSelectedModel] = useState("bailian/qwen3.5-plus");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deploying, setDeploying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [authSlow, setAuthSlow] = useState(false);

  useEffect(() => {
    if (status !== "loading") {
      setAuthSlow(false);
      return;
    }
    const t = window.setTimeout(() => setAuthSlow(true), 2500);
    return () => window.clearTimeout(t);
  }, [status]);

  // If not authenticated, redirect to login
  useEffect(() => {
    if (status === "unauthenticated") {
      window.location.href = "/login";
    }
  }, [status]);

  // Check if user already has an agent — redirect to app
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      const user = session.user as any;
      if (user.hasAgent === true) {
        // User already has an agent, try to fetch their data and redirect
        fetch("/api/auth/setup-agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agentName: "existing", model: "bailian/qwen3.5-plus" }),
        })
          .then(r => r.json())
          .then(data => {
            if (data.ok) {
              completeSetup(data);
            }
          })
          .catch(() => {});
      }
    }
  }, [status, session]);

  function completeSetup(data: any) {
    const userData = { ...data.user, email: data.user.email || session?.user?.email || "" };
    localStorage.setItem("ab_user", JSON.stringify(userData));
    localStorage.setItem("ab_session", data.sessionToken);
    localStorage.setItem("taco_onboarded", "true");
    localStorage.setItem("ab_has_account", "true");
    localStorage.setItem("taco_pending_agent", JSON.stringify({
      agentId: data.user.agentName,
      agentName: data.user.agentName,
      model: data.user.model,
      gatewayToken: data.user.gatewayToken,
      gatewayUrl: `ws://127.0.0.1:${data.user.port}`,
    }));
    window.location.href = "/";
  }

  async function handleDeploy(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setDeploying(true);
    setError("");
    setProgress(10);

    // Animate progress
    const iv = setInterval(() => {
      setProgress(p => {
        if (p < 90) return p + Math.random() * 5;
        return p;
      });
    }, 300);

    try {
      const res = await fetch("/api/auth/setup-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentName: agentName.trim(),
          model: selectedModel,
        }),
      });
      const data = await res.json();

      clearInterval(iv);

      if (!res.ok) {
        setError(data.error || "Failed to deploy agent");
        setDeploying(false);
        setLoading(false);
        return;
      }

      setProgress(100);
      setTimeout(() => completeSetup(data), 800);
    } catch (e: any) {
      clearInterval(iv);
      setError(e.message);
      setDeploying(false);
      setLoading(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="dash-deck public-deck min-h-screen bg-[#000] text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="font-mono text-sm text-white/40 animate-pulse">Checking session...</div>
          {authSlow && (
            <a href="/login?next=/setup-agent" className="rounded-lg border border-white/10 px-4 py-2 text-xs font-mono text-white/70 hover:text-white">
              Sign in to continue
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="dash-deck public-deck min-h-screen bg-[#000] text-white">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-[#000] border-b border-white/5">
        <div className="mx-auto flex w-full max-w-5xl px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center justify-between gap-3 w-full">
            <a href="https://tanpacoding.com" className="flex shrink-0 items-center gap-2 text-lg font-bold text-white">
              <div className="h-8 w-8 rounded-lg bg-[#ff5a2d] flex items-center justify-center text-white font-bold text-base">A</div>
              TanpaCoding
            </a>
            <div className="flex items-center gap-3">
              {session?.user?.image && (
                <img src={session.user.image} alt="" className="w-7 h-7 rounded-full border border-white/10" />
              )}
              <span className="text-sm text-[#A1A1A1] font-mono">{session?.user?.name || session?.user?.email}</span>
            </div>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-5xl mx-auto px-6 py-16 sm:py-24">
        <div className="max-w-md mx-auto">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>

            {!deploying ? (
              <>
                <h1 className="font-normal text-3xl tracking-tighter sm:text-4xl text-white mb-2 leading-none">
                  Set up your agent
                </h1>
                <p className="text-sm text-[#A1A1A1] font-mono mb-10">
                  Signed in as <span className="text-white">{session?.user?.email}</span>. Now pick an agent name and model.
                </p>

                <form onSubmit={handleDeploy} className="flex flex-col gap-6">
                  {/* Agent Name */}
                  <div>
                    <label className="text-[#A1A1A1] text-xs font-mono uppercase tracking-wider mb-2 block">Agent Name</label>
                    <input
                      type="text"
                      value={agentName}
                      onChange={e => setAgentName(e.target.value)}
                      placeholder="my-awesome-agent"
                      autoFocus
                      required
                      className="w-full bg-[#000] border border-white/10 rounded-lg px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-[#ff5a2d]/50 transition-colors placeholder:text-white/20"
                    />
                    <p className="text-white/20 font-mono text-[10px] mt-1.5">Lowercase, numbers, hyphens only. This is your agent's identity.</p>
                  </div>

                  {/* Model Selection */}
                  <div>
                    <label className="text-[#A1A1A1] text-xs font-mono uppercase tracking-wider mb-3 block">Select Model</label>
                    <div className="grid grid-cols-2 gap-3">
                      {MODELS.map(m => (
                        <div
                          key={m.id}
                          onClick={() => setSelectedModel(m.id)}
                          className={`p-3 rounded-lg border cursor-pointer transition-all ${
                            selectedModel === m.id
                              ? "border-[#ff5a2d] bg-[#ff5a2d]/5 text-[#ff5a2d]"
                              : "border-white/10 bg-[#0a0a0a] hover:border-white/30 text-white/60"
                          }`}
                        >
                          <div className="font-mono text-sm font-bold">{m.name}</div>
                          <div className="text-[10px] opacity-60 mt-0.5">{m.desc}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <div className="text-red-400 text-sm font-mono bg-red-400/5 border border-red-400/20 rounded-lg px-4 py-3">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !agentName.trim()}
                    className="w-full inline-flex items-center justify-center bg-white text-black font-medium py-2.5 px-5 rounded-lg transition-opacity hover:opacity-90 text-sm uppercase tracking-wide font-mono disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {loading ? "Deploying..." : "DEPLOY AGENT →"}
                  </button>
                </form>
              </>
            ) : (
              /* Deploying State */
              <div className="flex flex-col items-center text-center gap-6">
                <motion.div
                  className="w-20 h-20 rounded-full border border-[#ff5a2d]/30 flex items-center justify-center"
                  animate={{ boxShadow: ["0 0 0px #ff5a2d", "0 0 30px #ff5a2d", "0 0 0px #ff5a2d"] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <motion.div
                    className="w-8 h-8 bg-[#ff5a2d] rounded-full"
                    animate={{ scale: [1, 1.3, 1], opacity: [0.6, 1, 0.6] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                </motion.div>

                <div>
                  <h2 className="font-mono text-xl text-white uppercase tracking-wider mb-2">
                    Deploying: <span className="text-[#ff5a2d]">{agentName}</span>
                  </h2>
                  <p className="text-white/40 font-mono text-xs">
                    {progress < 30 ? "Creating workspace..." : progress < 60 ? "Loading AI model..." : progress < 90 ? "Starting agent process..." : "Almost ready..."}
                  </p>
                </div>

                <div className="w-full max-w-xs">
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-[#ff5a2d]"
                      animate={{ width: `${Math.min(progress, 100)}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                  <p className="text-white/20 font-mono text-[10px] mt-2 text-right">{Math.round(progress)}%</p>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
