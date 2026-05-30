"use client";

import { useState, useEffect, useRef } from "react";
import { signIn } from "next-auth/react";
import { motion, AnimatePresence } from "motion/react";

// ── Particle Canvas ──────────────────────────────────────────────────
function ParticleCanvas({ mode }: { mode: "idle" | "summoning" | "network" }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf: number;
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener("resize", resize);
    const particles: { x: number; y: number; vx: number; vy: number; life: number; maxLife: number }[] = [];
    for (let i = 0; i < 80; i++) {
      particles.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, vx: (Math.random() - 0.5) * (mode === "summoning" ? 2 : 0.5), vy: (Math.random() - 0.5) * (mode === "summoning" ? 2 : 0.5), life: Math.random() * 100, maxLife: 100 + Math.random() * 100 });
    }
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx; p.y += p.vy; p.life++;
        if (p.life > p.maxLife || p.x < 0 || p.x > canvas.width || p.y < 0 || p.y > canvas.height) {
          p.x = Math.random() * canvas.width; p.y = Math.random() * canvas.height; p.life = 0;
        }
        const alpha = mode === "network" ? 0.6 : Math.sin((p.life / p.maxLife) * Math.PI) * 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, mode === "network" ? 1.5 : 1, 0, Math.PI * 2);
        ctx.fillStyle = mode === "network" ? `rgba(0,255,159,${alpha})` : `rgba(255,90,54,${alpha})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [mode]);
  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-0" />;
}

function TerminalBlock({ lines, onComplete, delay = 40 }: { lines: string[]; onComplete?: () => void; delay?: number }) {
  const [displayed, setDisplayed] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  useEffect(() => {
    if (current >= lines.length) { onComplete?.(); return; }
    if (charIdx < lines[current].length) {
      const t = setTimeout(() => setCharIdx(c => c + 1), delay);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => { setDisplayed(d => [...d, lines[current]]); setCurrent(c => c + 1); setCharIdx(0); }, 300);
      return () => clearTimeout(t);
    }
  }, [current, charIdx, lines, delay, onComplete]);
  const currentLine = current < lines.length ? lines[current].slice(0, charIdx) : "";
  return (
    <div className="font-mono text-sm text-left w-full">
      {displayed.map((l, i) => <div key={i} className="text-white/60 mb-1">{">"} {l}</div>)}
      {current < lines.length && <div className="text-[#ff5a36]">{">"} {currentLine}<span className="animate-pulse">▋</span></div>}
    </div>
  );
}

function ProgressBar({ progress, color = "#ffffff" }: { progress: number; color?: string }) {
  return (
    <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
      <motion.div className="h-full rounded-full" style={{ backgroundColor: color }} animate={{ width: `${Math.min(progress, 100)}%` }} transition={{ duration: 0.3 }} />
    </div>
  );
}

const LOG_MSGS = ["LOADING AI MODEL WEIGHTS", "CONFIGURING AGENT MEMORY", "CONNECTING API ENDPOINTS", "ALLOCATING GPU RESOURCES", "INITIALIZING CHAT ENGINE", "SYNCING KNOWLEDGE BASE", "SETTING UP TOOL ACCESS", "PREPARING RESPONSE PIPELINE"];
function SystemLog({ active }: { active: boolean }) {
  const [logs, setLogs] = useState<string[]>([]);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setLogs(l => [...l.slice(-3), LOG_MSGS[Math.floor(Math.random() * LOG_MSGS.length)]]), 800);
    return () => clearInterval(t);
  }, [active]);
  return (
    <div className="font-mono text-[10px] text-white/30 h-12 overflow-hidden mb-2">
      {logs.map((l, i) => <div key={i}>[SYS] {l}</div>)}
    </div>
  );
}

// ── Features, Testimonials, Pricing data ────────────────────────────
const FEATURES = [
  { icon: "⚡", title: "Deploy in Seconds", desc: "Name your agent, pick a model, done. No config files. No DevOps. Just click." },
  { icon: "🧠", title: "Top AI Models", desc: "Qwen3, Kimi K2.5, GLM-5, MiniMax — the best models, all in one place." },
  { icon: "🔄", title: "Runs 24/7", desc: "Your agent never sleeps. It works while you sleep, travel, or do anything else." },
  { icon: "🔒", title: "Private by Default", desc: "Self-hosted on your own infrastructure. Zero data leakage." },
  { icon: "💬", title: "Chat Anywhere", desc: "Web, Telegram, Discord, or WhatsApp. One agent, all channels." },
  { icon: "🛠", title: "Multi-Agent Teams", desc: "Group agents into teams. Let them collaborate on complex tasks." },
];

const TESTIMONIALS = [
  { name: "Reza A.", role: "Startup Founder", text: "I deployed my first agent in under 2 minutes. It handles all my customer support now." },
  { name: "Dian S.", role: "Freelance Dev", text: "Finally an AI agent platform that doesn't require a PhD to set up. Gets it." },
  { name: "Kevin T.", role: "Product Manager", text: "Our whole team uses TanpaCoding for research, writing, and analysis. Saves hours daily." },
];

const MODELS = [
  { id: "bailian/qwen3.5-plus", name: "Qwen3.5 Plus", desc: "Fast & capable" },
  { id: "bailian/qwen3-coder-plus", name: "Qwen3 Coder+", desc: "Code specialist" },
  { id: "bailian/kimi-k2.5", name: "Kimi K2.5", desc: "Multimodal" },
  { id: "bailian/glm-5", name: "GLM-5", desc: "Reasoning" },
];

interface OnboardingProps { onComplete: (agentName: string, model: string, gatewayToken: string, gatewayUrl: string) => void; }

export function TacoOnboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0); // start directly at onboarding
  const [progress, setProgress] = useState(0);
  const [agentName, setAgentName] = useState("");
  const [pin, setPin] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupMethod, setSignupMethod] = useState<"agent-pin" | "email" | "google">("agent-pin");
  const [showManualSignup, setShowManualSignup] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState("bailian/qwen3.5-plus");
  const [deployError, setDeployError] = useState("");

  // Step 0: init progress
  useEffect(() => {
    if (step !== 0) return;
    let p = 0;
    const iv = setInterval(() => { p += Math.random() * 2; if (p > 15) p = 15; setProgress(p); }, 200);
    return () => clearInterval(iv);
  }, [step]);

  // Step 1: identity -> 2
  useEffect(() => { if (step === 1) { const t = setTimeout(() => setStep(2), 4000); return () => clearTimeout(t); } }, [step]);

  // Step 3: summoning progress -> 4
  useEffect(() => {
    if (step !== 3) return;
    let p = 30;
    const iv = setInterval(() => { p += Math.random() * 5; if (p >= 70) { clearInterval(iv); setTimeout(() => setStep(4), 500); } setProgress(p); }, 300);
    return () => clearInterval(iv);
  }, [step]);

  // Step 4: deploy -> backend
  useEffect(() => {
    if (step !== 4) return;
    let p = 70;
    const iv = setInterval(() => { p += Math.random() * 2; if (p < 95) setProgress(p); }, 200);
    const name = agentName.trim() || `agent-${Math.floor(Math.random() * 9999)}`;
    const regBody: any = { agentName: name, model: selectedModel };
    if (signupMethod === "email") {
      regBody.email = signupEmail.trim();
      regBody.password = signupPassword;
      regBody.name = signupName.trim() || name;
    } else {
      regBody.pin = pin;
    }
    fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(regBody),
    })
      .then(r => r.json())
      .then(data => {
        clearInterval(iv);
        if (data.error) { setDeployError(data.error); setStep(42); return; }
        // Save user session info
        localStorage.setItem("ab_user", JSON.stringify(data.user));
        localStorage.setItem("ab_session", data.sessionToken);
        setProgress(100);
        setTimeout(() => setStep(5), 800);
      })
      .catch(e => { clearInterval(iv); setDeployError(String(e)); setStep(42); });
    return () => clearInterval(iv);
  }, [step, agentName, selectedModel]);

  // Step 5: activation -> done
  useEffect(() => {
    if (step === 5) {
      const t = setTimeout(() => {
        const userData = JSON.parse(localStorage.getItem("ab_user") || "{}");
        onComplete(
          agentName.trim() || "my-agent",
          selectedModel,
          userData.gatewayToken || "taco-auto-token-2026",
          userData.port ? `ws://127.0.0.1:${userData.port}` : "ws://127.0.0.1:18789"
        );
      }, 3500);
      return () => clearTimeout(t);
    }
  }, [step, agentName, selectedModel, onComplete]);

  const canDeploy = signupMethod === "email"
    ? (signupEmail.trim().includes("@") && signupPassword.length >= 8 && agentName.trim().length > 0)
    : pin.length >= 4;
  const handleSummon = (e: React.FormEvent) => { e.preventDefault(); if (canDeploy) setStep(3); };

  // ── LANDING PAGE ─────────────────────────────────────────────────
  if (step === -1) {
    return (
      <div className="relative w-full min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden">


        {/* ── GRADIENT BLOBS ── */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full opacity-20" style={{background:"radial-gradient(circle, #ff5a36 0%, transparent 70%)", filter:"blur(80px)"}} />
          <div className="absolute top-1/2 -right-60 w-[500px] h-[500px] rounded-full opacity-10" style={{background:"radial-gradient(circle, #ff5a36 0%, transparent 70%)", filter:"blur(100px)"}} />
          <div className="absolute -bottom-20 left-1/3 w-[400px] h-[400px] rounded-full opacity-10" style={{background:"radial-gradient(circle, #ff8a6b 0%, transparent 70%)", filter:"blur(80px)"}} />
        </div>

        {/* ── NAV ── */}
        <nav className="relative z-20 flex items-center justify-between px-6 md:px-16 py-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#ff5a36] rounded-lg flex items-center justify-center text-white font-black text-base shadow-lg shadow-[#ff5a36]/30">A</div>
            <span className="font-black text-white text-lg tracking-tight">TanpaCoding</span>
          </div>
          <div className="hidden md:flex items-center gap-10 text-sm font-medium text-white/40">
            <a href="#features" className="hover:text-white transition-colors duration-200">Features</a>
            <a href="#how" className="hover:text-white transition-colors duration-200">How it works</a>
            <a href="#contact" className="hover:text-white transition-colors duration-200">Contact</a>
          </div>
          <div className="flex items-center gap-3">
            <a href="/login" className="px-5 py-2.5 rounded-lg font-bold text-sm text-white/60 hover:text-white transition-colors">
              Sign In
            </a>
            <button
              onClick={() => setStep(0)}
              className="relative px-5 py-2.5 rounded-lg font-bold text-sm overflow-hidden group"
              style={{background:"linear-gradient(135deg, #ff5a36, #ff8a6b)"}}
            >
              <span className="relative z-10">Get Started →</span>
              <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity" />
            </button>
          </div>
        </nav>

        {/* ── HERO ── */}
        <section className="relative z-10 px-6 md:px-16 pt-16 pb-10 md:pt-28 md:pb-20">
          <div className="max-w-6xl mx-auto">

            {/* Badge */}
            <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} transition={{duration:0.5}} className="mb-8">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold tracking-widest uppercase border border-[#ff5a36]/40 bg-[#ff5a36]/5 text-[#ff5a36]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff5a36] animate-pulse" />
                Sons of TACO · v2.0 · Live Now
              </span>
            </motion.div>

            {/* MASSIVE HEADLINE */}
            <motion.div initial={{opacity:0, y:30}} animate={{opacity:1, y:0}} transition={{duration:0.7, delay:0.1}}>
              <h1 className="font-black leading-[0.9] tracking-tighter text-white mb-8" style={{fontSize:"clamp(3rem, 10vw, 9rem)"}}>
                YOUR AI<br />
                <span style={{WebkitTextStroke:"2px #ff5a36", color:"transparent"}}>AGENT</span><br />
                <span className="text-[#ff5a36]">IN 30 SEC.</span>
              </h1>
            </motion.div>

            {/* Two-col layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-end">
              <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} transition={{delay:0.3}}>
                <p className="text-white/50 text-lg md:text-xl leading-relaxed font-medium mb-10 max-w-lg">
                  No DevOps. No configs. No BS.<br />
                  Name your agent, pick a model,<br />
                  <span className="text-white font-bold">watch it go live 24/7.</span>
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    onClick={() => setStep(0)}
                    className="group relative px-8 py-4 rounded-xl font-black text-base overflow-hidden shadow-2xl shadow-[#ff5a36]/20"
                    style={{background:"linear-gradient(135deg, #ff5a36 0%, #ff8a6b 100%)"}}
                  >
                    <span className="relative z-10 flex items-center gap-2">
                      DEPLOY NOW
                      <span className="group-hover:translate-x-1 transition-transform inline-block">→</span>
                    </span>
                    <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity" />
                  </button>
                  <a
                    href="#contact"
                    className="px-8 py-4 rounded-xl font-bold text-base border border-white/10 hover:border-white/30 transition-colors text-white/70 hover:text-white text-center"
                  >
                    Talk to us
                  </a>
                </div>

                {/* Sign in for returning users */}
                <p className="text-white/30 text-sm font-medium mt-6">
                  Already have an agent?{" "}
                  <a href="/login" className="text-[#ff5a36] font-bold hover:underline">Sign in here →</a>
                </p>

                {/* Social proof numbers */}
                <div className="flex items-center gap-8 mt-10">
                  {[["<30s","deploy time"],["8","AI models"],["24/7","uptime"]].map(([val,label]) => (
                    <div key={label}>
                      <div className="font-black text-2xl text-white">{val}</div>
                      <div className="text-white/30 text-xs font-medium mt-0.5">{label}</div>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Terminal card */}
              <motion.div initial={{opacity:0, x:40}} animate={{opacity:1, x:0}} transition={{duration:0.8, delay:0.4}} className="relative">
                {/* Glow */}
                <div className="absolute -inset-4 rounded-2xl opacity-20" style={{background:"radial-gradient(circle at 50% 50%, #ff5a36, transparent 70%)", filter:"blur(20px)"}} />
                <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl" style={{background:"linear-gradient(135deg, #1a1a1a 0%, #111111 100%)"}}>
                  <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#ff5a36]/80" />
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/50" />
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500/50" />
                    <span className="ml-2 text-white/20 text-xs font-mono">~ taco deploy</span>
                  </div>
                  <div className="p-5 font-mono text-sm space-y-2">
                    <div className="text-white/30">$ taco deploy --name "CustomerBot" \</div>
                    <div className="text-white/30 pl-6">--model qwen3.5-plus</div>
                    <div className="text-white/50 mt-2">▸ Initializing workspace...</div>
                    <div className="text-white/50">▸ Loading intelligence layer...</div>
                    <div className="text-white/50">▸ Connecting Telegram channel...</div>
                    <div className="text-white/50">▸ Running health check...</div>
                    <div className="mt-3 flex items-center gap-2">
                      <span className="inline-block w-2 h-2 rounded-full bg-[#00ff9f] animate-pulse" />
                      <span className="text-[#00ff9f] font-bold">CustomerBot is ONLINE</span>
                    </div>
                    <div className="text-white/20 text-xs pt-1">latency: 11ms · model: qwen3.5 · uptime: ∞</div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ── MARQUEE STRIP ── */}
        <div className="relative z-10 border-y border-white/5 py-4 overflow-hidden" style={{background:"linear-gradient(90deg, transparent, rgba(255,90,54,0.03), transparent)"}}>
          <div className="flex gap-12 animate-marquee whitespace-nowrap" style={{animationDuration:"20s"}}>
            {["DEPLOY IN SECONDS","AI AGENTS 24/7","QWEN3 · KIMI · GLM · MINIMAX","SELF-HOSTED","NO CODE NEEDED","TELEGRAM · DISCORD","SONS OF TACO","DEPLOY IN SECONDS","AI AGENTS 24/7","QWEN3 · KIMI · GLM · MINIMAX","SELF-HOSTED","NO CODE NEEDED","TELEGRAM · DISCORD","SONS OF TACO"].map((t,i) => (
              <span key={i} className="text-xs font-black tracking-widest text-white/15 uppercase">{t} <span className="text-[#ff5a36]/40 mx-2">✦</span></span>
            ))}
          </div>
        </div>

        {/* ── FEATURES ── */}
        <section id="features" className="relative z-10 px-6 md:px-16 py-24">
          <div className="max-w-6xl mx-auto">
            <motion.div initial={{opacity:0, y:20}} whileInView={{opacity:1, y:0}} viewport={{once:true}} className="mb-16">
              <p className="text-[#ff5a36] text-xs font-black tracking-widest uppercase mb-4">Why TanpaCoding</p>
              <h2 className="font-black leading-none tracking-tighter text-white" style={{fontSize:"clamp(2rem, 6vw, 5rem)"}}>
                BUILT FOR<br />
                <span style={{WebkitTextStroke:"1.5px rgba(255,255,255,0.3)", color:"transparent"}}>BUILDERS.</span>
              </h2>
            </motion.div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/5">
              {[
                { icon:"⚡", title:"30-Second Deploy", desc:"Name. Pick model. Done. Zero config files, zero DevOps, zero headaches." },
                { icon:"🧠", title:"Top-Tier Models", desc:"Qwen3.5, Kimi K2.5, GLM-5, MiniMax M2.5 — all wired up and ready." },
                { icon:"🔄", title:"Never Sleeps", desc:"Your agent works while you don't. Replies at 3am. Handles weekends. Always on." },
                { icon:"🔒", title:"Your Data, Your Rules", desc:"Self-hosted. Zero surveillance. Your conversations stay on your iron." },
                { icon:"💬", title:"Every Channel", desc:"Web dashboard, Telegram, Discord, WhatsApp. One agent, everywhere." },
                { icon:"👥", title:"Agent Teams", desc:"Build squads of agents. Assign tasks. Let them collab on complex workflows." },
              ].map((f, i) => (
                <motion.div key={f.title} initial={{opacity:0}} whileInView={{opacity:1}} viewport={{once:true}} transition={{delay:i*0.06}}
                  className="group p-7 bg-[#0f0f0f] hover:bg-[#141414] transition-colors">
                  <div className="text-3xl mb-5">{f.icon}</div>
                  <h3 className="font-black text-white text-lg mb-2 group-hover:text-[#ff5a36] transition-colors">{f.title}</h3>
                  <p className="text-white/40 text-sm leading-relaxed font-medium">{f.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ── HOW IT WORKS ── */}
        <section id="how" className="relative z-10 px-6 md:px-16 py-24 border-t border-white/5">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <motion.div initial={{opacity:0, x:-30}} whileInView={{opacity:1, x:0}} viewport={{once:true}}>
              <p className="text-[#ff5a36] text-xs font-black tracking-widest uppercase mb-4">How it works</p>
              <h2 className="font-black leading-none tracking-tighter text-white mb-6" style={{fontSize:"clamp(2rem, 6vw, 5rem)"}}>
                THREE<br />
                <span className="text-[#ff5a36]">STEPS.</span>
              </h2>
              <p className="text-white/40 text-base font-medium leading-relaxed">That's all it takes to go from zero to a live, breathing AI agent running on your infrastructure.</p>
            </motion.div>
            <div className="flex flex-col gap-0">
              {[
                { n:"01", t:"Name your agent", d:"Give it a name. Pick Qwen, Kimi, GLM, or MiniMax as the brain." },
                { n:"02", t:"We deploy it", d:"Workspace, identity, memory — all set up automatically in seconds." },
                { n:"03", t:"Start chatting", d:"Via web, Telegram, or Discord. Your agent is online and responding." },
              ].map((s, i) => (
                <motion.div key={s.n} initial={{opacity:0, y:20}} whileInView={{opacity:1, y:0}} viewport={{once:true}} transition={{delay:i*0.1}}
                  className="flex items-start gap-6 py-8 border-b border-white/5 last:border-0 group">
                  <div className="shrink-0">
                    <span className="font-black text-5xl md:text-6xl" style={{WebkitTextStroke:"1.5px #ff5a36", color:"transparent"}}>{s.n}</span>
                  </div>
                  <div className="pt-2">
                    <h3 className="font-black text-white text-xl mb-2 group-hover:text-[#ff5a36] transition-colors">{s.t}</h3>
                    <p className="text-white/40 text-sm font-medium leading-relaxed">{s.d}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ── TESTIMONIALS ── */}
        <section className="relative z-10 px-6 md:px-16 py-24 border-t border-white/5">
          <div className="max-w-6xl mx-auto">
            <motion.div initial={{opacity:0, y:20}} whileInView={{opacity:1, y:0}} viewport={{once:true}} className="text-center mb-16">
              <p className="text-[#ff5a36] text-xs font-black tracking-widest uppercase mb-4">What operators say</p>
              <h2 className="font-black tracking-tighter text-white" style={{fontSize:"clamp(2rem, 6vw, 5rem)"}}>
                THEY SAID IT.<br />
                <span style={{WebkitTextStroke:"1.5px rgba(255,255,255,0.2)", color:"transparent"}}>NOT US.</span>
              </h2>
            </motion.div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                { name:"Reza A.", role:"Startup Founder", text:"I deployed my first agent in under 2 minutes. It handles all my customer support now. Still can't believe it's real." },
                { name:"Dian S.", role:"Freelance Dev", text:"Finally an AI agent platform that doesn't require a PhD to set up. It just works. Sons of TACO actually gets developers." },
                { name:"Kevin T.", role:"Product Manager", text:"Our whole team uses TanpaCoding for research, writing, and data analysis. It saves us 3-4 hours every single day." },
              ].map((t, i) => (
                <motion.div key={t.name} initial={{opacity:0, y:30}} whileInView={{opacity:1, y:0}} viewport={{once:true}} transition={{delay:i*0.1}}
                  className="relative p-7 rounded-2xl border border-white/8 overflow-hidden group hover:border-[#ff5a36]/20 transition-colors"
                  style={{background:"linear-gradient(135deg, #141414 0%, #0f0f0f 100%)"}}>
                  <div className="absolute top-0 left-0 right-0 h-px" style={{background:"linear-gradient(90deg, transparent, rgba(255,90,54,0.3), transparent)"}} />
                  <p className="text-white/70 text-base leading-relaxed mb-6 font-medium">"{t.text}"</p>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center font-black text-[#ff5a36] text-sm border border-[#ff5a36]/30" style={{background:"rgba(255,90,54,0.1)"}}>
                      {t.name[0]}
                    </div>
                    <div>
                      <p className="text-white font-bold text-sm">{t.name}</p>
                      <p className="text-white/30 text-xs font-medium">{t.role}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ── CONTACT ── */}
        <section id="contact" className="relative z-10 px-6 md:px-16 py-24 border-t border-white/5">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div initial={{opacity:0, y:30}} whileInView={{opacity:1, y:0}} viewport={{once:true}}>
              <p className="text-[#ff5a36] text-xs font-black tracking-widest uppercase mb-4">Get in touch</p>
              <h2 className="font-black tracking-tighter text-white mb-6" style={{fontSize:"clamp(2rem, 7vw, 6rem)"}}>
                LET'S BUILD<br />
                <span className="text-[#ff5a36]">TOGETHER.</span>
              </h2>
              <p className="text-white/40 text-lg font-medium max-w-xl mx-auto mb-12">
                Want a custom setup? Enterprise deployment? A demo? Just reach out — we respond fast.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8">
                <a
                  href="mailto:hello@tanpacoding.com"
                  className="group flex items-center gap-3 px-8 py-4 rounded-xl font-black text-base shadow-2xl shadow-[#ff5a36]/20 hover:shadow-[#ff5a36]/40 transition-all"
                  style={{background:"linear-gradient(135deg, #ff5a36 0%, #ff8a6b 100%)"}}
                >
                  <span>Email Us</span>
                  <span className="group-hover:translate-x-1 transition-transform">→</span>
                </a>
                <button
                  onClick={() => setStep(0)}
                  className="flex items-center gap-3 px-8 py-4 rounded-xl font-black text-base border border-white/10 hover:border-white/30 text-white/70 hover:text-white transition-all"
                >
                  Try it yourself
                </button>
              </div>
              <p className="text-white/20 text-sm font-medium">hello@tanpacoding.com · We reply within 24 hours</p>
            </motion.div>
          </div>
        </section>

        {/* ── FINAL CTA STRIP ── */}
        <section className="relative z-10 px-6 md:px-16 py-20 overflow-hidden" style={{background:"linear-gradient(135deg, #1a0a05 0%, #0a0a0a 50%, #0a0a0a 100%)"}}>
          <div className="absolute inset-0" style={{background:"radial-gradient(ellipse at 50% 100%, rgba(255,90,54,0.15) 0%, transparent 60%)"}} />
          <motion.div initial={{opacity:0, y:20}} whileInView={{opacity:1, y:0}} viewport={{once:true}} className="relative max-w-4xl mx-auto text-center">
            <h2 className="font-black tracking-tighter text-white mb-4" style={{fontSize:"clamp(2.5rem, 8vw, 7rem)"}}>
              DEPLOY<br />
              <span className="text-[#ff5a36]">YOUR AGENT</span><br />
              NOW.
            </h2>
            <p className="text-white/40 text-lg font-medium mb-10">No credit card. No setup. No excuses.</p>
            <button
              onClick={() => setStep(0)}
              className="group relative inline-flex items-center gap-3 px-12 py-5 rounded-2xl font-black text-xl overflow-hidden shadow-2xl"
              style={{background:"linear-gradient(135deg, #ff5a36 0%, #ff8a6b 100%)"}}
            >
              <span className="relative z-10">START FOR FREE</span>
              <span className="relative z-10 group-hover:translate-x-2 transition-transform">→</span>
              <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity" />
            </button>
            <p className="mt-6 text-white/15 text-xs font-medium tracking-wider uppercase">TanpaCoding · Sons of TACO · Powered by OpenClaw</p>
          </motion.div>
        </section>

        {/* Marquee keyframe */}
        <style>{`
          @keyframes marquee { from { transform: translateX(0) } to { transform: translateX(-50%) } }
          .animate-marquee { animation: marquee linear infinite; }
        `}</style>

      </div>
    );
  }

  // ── RITUAL ONBOARDING (steps 0-5) ────────────────────────────────
  return (
    <main className="relative w-full h-screen bg-[#111111] text-white overflow-hidden flex flex-col items-center justify-center">
      <div className="pointer-events-none absolute inset-0 z-[1]" style={{ background: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)" }} />
      {step > 0 && step < 6 && <ParticleCanvas mode={step >= 3 && step <= 4 ? (step === 4 ? "network" : "summoning") : "idle"} />}

      <AnimatePresence mode="wait">
        {/* STEP 0: INIT */}
        {step === 0 && (
          <motion.div key="s0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.95, filter: "blur(10px)" }} className="z-10 w-full max-w-4xl px-6 flex flex-col gap-8">
            <TerminalBlock lines={["INITIALIZING ANTON.BOT...", "LOADING AI AGENT FRAMEWORK...", "CONNECTING TO MODEL PROVIDERS..."]} onComplete={() => setTimeout(() => setStep(1), 1000)} />
            <div className="w-full flex flex-col gap-2 mt-4"><SystemLog active /><ProgressBar progress={progress} /></div>
          </motion.div>
        )}

        {/* STEP 1: IDENTITY */}
        {step === 1 && (
          <motion.div key="s1" initial={{ opacity: 0, scale: 1.1, filter: "blur(20px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, x: -50, filter: "blur(10px)" }} transition={{ duration: 0.8 }} className="z-10 w-full flex flex-col items-center text-center gap-6">
            <motion.div className="w-32 h-32 rounded-full border border-[#ff5a36]/30 flex items-center justify-center relative overflow-hidden" animate={{ boxShadow: ["0 0 0px #ff5a36", "0 0 40px #ff5a36", "0 0 0px #ff5a36"] }} transition={{ duration: 2, repeat: Infinity }}>
              <div className="absolute inset-0 bg-[#ff5a36]/10" />
              <motion.div className="w-full h-1 bg-[#ff5a36] absolute" animate={{ top: ["0%", "100%", "0%"] }} transition={{ duration: 3, ease: "linear", repeat: Infinity }} />
              <span className="text-4xl">✇</span>
            </motion.div>
            <TerminalBlock lines={["VERIFYING ACCOUNT...", "WORKSPACE READY"]} delay={30} />
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }}>
              <h2 className="font-mono text-2xl text-[#ff5a36] tracking-widest uppercase">Welcome to TanpaCoding</h2>
              <p className="text-white/50 mt-2 font-mono text-sm">Your AI workspace is ready to go.</p>
            </motion.div>
          </motion.div>
        )}

        {/* STEP 2: NAME + MODEL */}
        {step === 2 && (
          <motion.div key="s2" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="z-10 w-full max-w-xl px-6 flex flex-col items-center text-center gap-6">
            <h1 className="font-mono text-4xl md:text-5xl text-white tracking-tighter uppercase">Deploy an agent</h1>
            <p className="text-white/50 font-mono text-sm">Create your account and deploy your AI agent.</p>

            {/* ── GOOGLE BUTTON (PRIMARY) ── */}
            <button
              type="button"
              onClick={() => { setGoogleLoading(true); signIn("google", { callbackUrl: "/google-callback" }); }}
              disabled={googleLoading}
              className="w-full inline-flex items-center justify-center gap-3 bg-white text-black font-bold py-3.5 px-5 rounded-lg transition-all hover:bg-white/90 text-sm font-mono disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {googleLoading ? (
                <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
              ) : (
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
              )}
              {googleLoading ? "Redirecting..." : "Continue with Google"}
            </button>

            {/* ── DIVIDER ── */}
            <div className="flex items-center gap-4 w-full">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-white/30 text-xs font-mono uppercase tracking-wider">or</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            {/* ── MANUAL SIGNUP (collapsed) ── */}
            {!showManualSignup ? (
              <button
                type="button"
                onClick={() => setShowManualSignup(true)}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg border border-white/10 text-white/40 hover:text-white/70 hover:border-white/20 transition-colors text-sm font-mono"
              >
                Sign up with Email or Agent PIN
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
              </button>
            ) : (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="w-full flex flex-col gap-4">
                {/* Method tabs */}
                <div className="flex gap-px bg-white/5 rounded-lg overflow-hidden border border-white/10">
                  {([
                    { id: "email" as const, label: "Email", icon: "📧" },
                    { id: "agent-pin" as const, label: "Agent PIN", icon: "🤖" },
                  ]).map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSignupMethod(m.id)}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 transition-colors ${
                        signupMethod === m.id
                          ? "bg-[#1a1a1a] text-white"
                          : "bg-[#111] text-white/40 hover:text-white/70"
                      }`}
                    >
                      <span className="text-sm">{m.icon}</span>
                      <span className="text-[11px] font-mono uppercase tracking-wide">{m.label}</span>
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSummon} className="w-full flex flex-col gap-4">
                  {/* Agent name — always shown */}
                  <input type="text" value={agentName} onChange={e => setAgentName(e.target.value)} placeholder="Name your agent..." className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-3 text-center font-mono text-xl text-white focus:outline-none focus:border-[#ff5a36] transition-colors placeholder:text-white/20" autoFocus />

                  {/* Agent PIN fields */}
                  {signupMethod === "agent-pin" && (
                    <div className="relative">
                      <input
                        type="password"
                        value={pin}
                        onChange={e => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                        placeholder="SET PIN (min 4 digits)"
                        maxLength={8}
                        inputMode="numeric"
                        className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-3 text-center font-mono text-xl text-white focus:outline-none focus:border-[#ff5a36] transition-colors placeholder:text-white/20"
                      />
                      <p className="text-white/30 font-mono text-[10px] text-center mt-1">This PIN is your password to log back in</p>
                    </div>
                  )}

                  {/* Email fields */}
                  {signupMethod === "email" && (
                    <>
                      <input type="text" value={signupName} onChange={e => setSignupName(e.target.value)} placeholder="Your name (optional)" className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-3 text-center font-mono text-sm text-white focus:outline-none focus:border-[#ff5a36] transition-colors placeholder:text-white/20" />
                      <input type="email" value={signupEmail} onChange={e => setSignupEmail(e.target.value)} placeholder="Email address" required className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-3 text-center font-mono text-sm text-white focus:outline-none focus:border-[#ff5a36] transition-colors placeholder:text-white/20" />
                      <div className="relative">
                        <input type="password" value={signupPassword} onChange={e => setSignupPassword(e.target.value)} placeholder="Password (min 8 characters)" required minLength={8} className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-3 text-center font-mono text-sm text-white focus:outline-none focus:border-[#ff5a36] transition-colors placeholder:text-white/20" />
                      </div>
                    </>
                  )}

                  {/* Model selection */}
                  <div className="text-left">
                    <div className="text-xs text-white/40 mb-3 tracking-widest uppercase font-mono">Select Model</div>
                    <div className="grid grid-cols-2 gap-3">
                      {MODELS.map(m => (
                        <div key={m.id} onClick={() => setSelectedModel(m.id)} className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedModel === m.id ? "border-[#ff5a36] bg-[#ff5a36]/5 text-[#ff5a36]" : "border-white/10 bg-[#161616] hover:border-white/30 text-white/60"}`}>
                          <div className="font-mono text-sm font-bold">{m.name}</div>
                          <div className="text-[10px] opacity-60 mt-0.5">{m.desc}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button type="submit" disabled={!canDeploy} className="px-6 py-3 bg-white/10 text-white rounded-md font-mono text-sm font-bold hover:bg-white/15 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                    Deploy Agent →
                  </button>
                </form>
              </motion.div>
            )}

            <p className="text-center text-white/40 text-sm font-mono">
              Already have an agent?{" "}
              <a href="/login" className="text-[#ff5a36] font-bold hover:underline">Sign In →</a>
            </p>
          </motion.div>
        )}

        {/* STEP 3: SUMMONING */}
        {step === 3 && (
          <motion.div key="s3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} className="z-10 w-full flex flex-col items-center gap-8">
            <motion.div className="w-48 h-48 rounded-full border border-white/10 flex items-center justify-center relative" animate={{ rotate: 360 }} transition={{ duration: 10, ease: "linear", repeat: Infinity }}>
              <div className="absolute inset-0 rounded-full border-t border-[#ff5a36] animate-spin" style={{ animationDuration: "3s" }} />
              <div className="absolute inset-4 rounded-full border-b border-white/30 animate-spin" style={{ animationDuration: "2s", animationDirection: "reverse" }} />
              <motion.div className="w-16 h-16 bg-[#ff5a36] rounded-full blur-xl" animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }} transition={{ duration: 2, repeat: Infinity }} />
            </motion.div>
            <div className="text-center flex flex-col gap-4 w-full items-center">
              <TerminalBlock lines={["CREATING AGENT WORKSPACE...", "LOADING AI MODEL...", "CONFIGURING CHAT CAPABILITIES..."]} delay={20} />
              <div className="mt-2 text-xl font-mono tracking-widest text-white uppercase">DEPLOYING: <span className="text-[#ff5a36]">{agentName || "my-agent"}</span></div>
              <div className="w-full max-w-md mt-2"><SystemLog active /><ProgressBar progress={progress} color="#ff5a36" /></div>
            </div>
          </motion.div>
        )}

        {/* STEP 4: DEPLOYING */}
        {step === 4 && (
          <motion.div key="s4" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.5, filter: "blur(20px)" }} transition={{ duration: 0.5 }} className="z-10 w-full flex flex-col items-center gap-8">
            <TerminalBlock lines={["STARTING AGENT PROCESS...", "CONNECTING TO GATEWAY...", "RUNNING HEALTH CHECK..."]} delay={15} />
            <motion.div className="mt-2 text-sm font-mono text-[#ff5a36]/70" animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1, repeat: Infinity }}>Setting up your agent on the server...</motion.div>
            <div className="w-full max-w-md mt-2"><ProgressBar progress={progress} color="#ffffff" /></div>
          </motion.div>
        )}

        {/* STEP 5: ACTIVATION */}
        {step === 5 && (
          <motion.div key="s5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="z-10 w-full flex flex-col items-center text-center gap-8">
            <motion.div className="w-32 h-32 bg-[#ff5a36] rounded-full blur-3xl absolute" animate={{ scale: [1, 2, 1.2], opacity: [1, 0.8, 0.4] }} transition={{ duration: 2 }} />
            <div className="z-10 flex flex-col items-center gap-6">
              <h2 className="font-mono text-5xl text-white tracking-widest uppercase">Agent Deployed</h2>
              <div className="flex flex-col gap-2 text-left border border-white/10 bg-[#1a1a1a] rounded-md p-6">
                <div className="flex justify-between gap-8"><span className="text-white/50">AGENT STATUS:</span><span className="text-[#ff5a36]">ONLINE</span></div>
                <div className="flex justify-between gap-8"><span className="text-white/50">MODEL:</span><span className="text-white text-sm">{selectedModel.replace("bailian/", "")}</span></div>
                <div className="flex justify-between gap-8"><span className="text-white/50">TOOLS:</span><span className="text-white">ENABLED</span></div>
              </div>
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5 }} className="font-mono text-2xl text-white italic">Your AI agent is live and ready to chat.</motion.div>
            </div>
          </motion.div>
        )}

        {/* STEP 42: ERROR */}
        {step === 42 && (
          <motion.div key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="z-10 w-full max-w-lg px-6 flex flex-col items-center text-center gap-6">
            <div className="text-red-400 font-mono text-2xl">DEPLOYMENT FAILED</div>
            <div className="text-white/50 font-mono text-sm bg-[#1a1a1a] p-4 rounded-md w-full text-left">{deployError}</div>
            <button onClick={() => { setStep(2); setDeployError(""); setProgress(0); }} className="px-6 py-3 bg-white text-black rounded-md font-mono text-sm font-bold hover:bg-[#ff5a36] hover:text-white transition-all">RETRY</button>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
