"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Bot,
  Cable,
  Check,
  Copy,
  Globe2,
  Layers3,
  LockKeyhole,
  Mail,
  MessageSquare,
  Network,
  Share2,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";

const FLAG: Record<string, string> = {
  US: "US",
  ID: "ID",
  GB: "GB",
  CA: "CA",
  AU: "AU",
  DE: "DE",
  FR: "FR",
  JP: "JP",
  SG: "SG",
  IN: "IN",
  BR: "BR",
  NL: "NL",
  MY: "MY",
  PH: "PH",
  TH: "TH",
  KR: "KR",
  HK: "HK",
  NZ: "NZ",
  ZA: "ZA",
  MX: "MX",
  TR: "TR",
  AE: "AE",
  RU: "RU",
  UA: "UA",
};

const productLanes = [
  { label: "Agent builder", value: "Design", icon: Bot },
  { label: "Channels", value: "Connect", icon: MessageSquare },
  { label: "Knowledge", value: "Index", icon: Layers3 },
  { label: "Automation", value: "Run", icon: Workflow },
];

const deploymentSteps = [
  "Create workspace",
  "Bind agent",
  "Connect gateway",
  "Invite team",
];

export default function WaitlistPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<"idle" | "done">("idle");
  const [result, setResult] = useState<{ referralCode: string; position: number; referralCount: number; countryCode?: string; city?: string; country?: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [stats, setStats] = useState<{ userCount: number; callerCountryCode?: string; callerCity?: string } | null>(null);
  const [refParam, setRefParam] = useState("");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setRefParam(p.get("ref") || "");
    fetch("/api/waitlist").then((r) => r.json()).then(setStats).catch(() => {});
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) {
      setError("Enter a valid email");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), referralCode: refParam || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Something went wrong");
        return;
      }
      setResult({
        referralCode: json.referralCode,
        position: json.position,
        referralCount: json.referralCount ?? 0,
        countryCode: json.countryCode,
        city: json.city,
        country: json.country,
      });
      setPhase("done");
    } catch {
      setError("Network error, try again.");
    } finally {
      setLoading(false);
    }
  };

  const refLink = result?.referralCode ? `https://tanpacoding.com/waitlist?ref=${result.referralCode}` : "";
  const copy = () => {
    navigator.clipboard.writeText(refLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const spotsLeft = stats ? Math.max(0, 100 - stats.userCount) : null;
  const fillPct = stats ? Math.min((stats.userCount / 100) * 100, 100) : 0;

  return (
    <div className="min-h-screen overflow-hidden bg-[#080a0f] text-[#f6f7fb]">
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.16) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.16) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(110deg,rgba(8,10,15,.98)_0%,rgba(8,10,15,.9)_52%,rgba(18,25,38,.96)_100%)]" />

      <header className="relative z-10 border-b border-white/10 bg-[#080a0f]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <a href="https://tanpacoding.com" className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-[#4a63d8] text-sm font-bold text-white shadow-[0_10px_28px_rgba(74,99,216,.28)]">
              A
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">TanpaCoding</div>
              <div className="hidden text-[11px] text-white/45 sm:block">Get started</div>
            </div>
          </a>
          <div className="flex items-center gap-2">
            <a href="/pricing" className="hidden rounded-lg px-3 py-2 text-sm text-white/60 transition hover:bg-white/[0.06] hover:text-white sm:inline-flex">
              Pricing
            </a>
            <a href="/login" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/12 px-4 py-2 text-sm font-semibold text-white/80 transition hover:border-[#4a63d8]/60 hover:bg-[#4a63d8]/10 hover:text-white">
              Sign in
              <LockKeyhole className="size-4" />
            </a>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid min-h-[calc(100vh-73px)] max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:py-10">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="order-2 lg:order-1"
        >
          <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white/70">
            <Sparkles className="size-4 text-[#f2c94c]" />
            Super app onboarding
          </div>
          <h1 className="max-w-2xl text-4xl font-semibold leading-[1.02] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Start the workspace that runs your agents.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/58">
            Request access to the TanpaCoding console for agent building, omnichannel operations, shared knowledge, and team workflows.
          </p>

          <div className="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            {productLanes.map((lane) => {
              const Icon = lane.icon;
              return (
                <div key={lane.label} className="rounded-lg border border-white/10 bg-white/[0.045] p-3">
                  <Icon className="mb-5 size-5 text-[#8ea2ff]" />
                  <div className="text-[11px] uppercase tracking-[0.14em] text-white/38">{lane.label}</div>
                  <div className="mt-1 text-sm font-semibold text-white">{lane.value}</div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 max-w-2xl rounded-lg border border-white/10 bg-[#0c1018]/85 p-3">
            <div className="mb-3 flex items-center justify-between text-xs text-white/45">
              <span>Launch sequence</span>
              <span>{spotsLeft !== null ? `${spotsLeft} seats left` : "Early access"}</span>
            </div>
            <div className="mb-3 h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                className="h-full rounded-full bg-[#4a63d8]"
                initial={{ width: 0 }}
                animate={{ width: `${fillPct}%` }}
                transition={{ duration: 1.1, ease: "easeOut" }}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              {deploymentSteps.map((step, index) => (
                <div key={step} className="flex items-center gap-2 rounded-md border border-white/[0.07] bg-white/[0.035] px-3 py-2 text-xs text-white/62">
                  <span className="flex size-5 items-center justify-center rounded bg-[#4a63d8]/20 text-[11px] font-semibold text-[#aebcff]">
                    {index + 1}
                  </span>
                  <span className="leading-tight">{step}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        <section className="order-1 lg:order-2">
          <div className="mx-auto w-full max-w-md rounded-lg border border-white/12 bg-[#0d111a]/92 p-5 shadow-[0_24px_70px_rgba(0,0,0,.45)] backdrop-blur-xl sm:p-6">
            <AnimatePresence mode="wait">
              {phase === "idle" && (
                <motion.div
                  key="form"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="mb-6">
                    <div className="mb-3 inline-flex size-10 items-center justify-center rounded-lg bg-[#4a63d8] text-white">
                      <Mail className="size-5" />
                    </div>
                    <h2 className="text-2xl font-semibold tracking-tight text-white">Get started</h2>
                    <p className="mt-1 text-sm text-white/50">Join the early workspace queue.</p>
                  </div>

                  {refParam && (
                    <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#87d37c]/20 bg-[#87d37c]/10 px-3 py-2 text-xs font-medium text-[#a8ee9f]">
                      <Share2 className="size-4" />
                      Priority referral applied
                    </div>
                  )}

                  {stats?.callerCountryCode && stats.callerCity && (
                    <div className="mb-4 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-2 text-xs text-white/50">
                      <Globe2 className="size-4 text-[#8ea2ff]" />
                      <span>{FLAG[stats.callerCountryCode] || "GL"} / {stats.callerCity}</span>
                    </div>
                  )}

                  <form onSubmit={submit} className="flex flex-col gap-3">
                    <label className="block">
                      <span className="mb-2 block text-xs font-medium uppercase tracking-[0.16em] text-white/40">Work email</span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        autoFocus
                        className="w-full rounded-lg border border-white/12 bg-[#080a0f] px-4 py-3 text-base text-white placeholder:text-white/25 focus:border-[#8ea2ff] focus:outline-none"
                      />
                    </label>
                    {error && <p className="rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-sm text-red-200">{error}</p>}
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#4a63d8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#5d75e6] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {loading ? "Joining..." : "Request access"}
                      {!loading && <ArrowRight className="size-4" />}
                    </button>
                  </form>

                  <div className="mt-5 grid gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] p-3 text-xs text-white/46 sm:grid-cols-3">
                    {[
                      { label: "Private beta", icon: ShieldCheck },
                      { label: "Agent gateway", icon: Network },
                      { label: "No spam", icon: Check },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={item.label} className="flex items-center gap-2">
                          <Icon className="size-4 text-[#8ea2ff]" />
                          <span className="truncate">{item.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {phase === "done" && result && (
                <motion.div
                  key="done"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                >
                  <div className="mb-6 inline-flex size-12 items-center justify-center rounded-lg border border-[#87d37c]/25 bg-[#87d37c]/12 text-[#a8ee9f]">
                    <Check className="size-6" />
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight text-white">Access request received</h2>
                  <p className="mt-2 text-sm leading-6 text-white/50">Share your referral link to move up the queue.</p>

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-white/[0.08] bg-white/[0.035] p-4">
                      <p className="text-3xl font-semibold text-white">#{result.position}</p>
                      <p className="mt-1 text-xs text-white/40">Queue position</p>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-white/[0.035] p-4">
                      <p className="text-3xl font-semibold text-[#aebcff]">{result.referralCount}</p>
                      <p className="mt-1 text-xs text-white/40">Referrals</p>
                    </div>
                  </div>

                  {result.countryCode && (
                    <p className="mt-4 text-xs text-white/35">
                      {FLAG[result.countryCode] || "GL"} / {result.city ? `${result.city}, ` : ""}{result.country}
                    </p>
                  )}

                  <div className="mt-5 rounded-lg border border-white/[0.08] bg-white/[0.035] p-3">
                    <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-white/38">Referral link</p>
                    <div className="flex gap-2">
                      <input
                        readOnly
                        value={refLink}
                        className="min-w-0 flex-1 truncate rounded-lg border border-white/[0.08] bg-[#080a0f] px-3 py-2 text-xs text-white/62 focus:outline-none"
                      />
                      <button
                        onClick={copy}
                        className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#4a63d8]/35 bg-[#4a63d8]/15 px-3 py-2 text-xs font-semibold text-[#c6d0ff] transition hover:bg-[#4a63d8]/25"
                      >
                        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                        {copied ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {[
                      { label: "X", href: `https://twitter.com/intent/tweet?text=Just+joined+TanpaCoding+early+access%3A+${encodeURIComponent(refLink)}` },
                      { label: "WA", href: `https://wa.me/?text=Coba+TanpaCoding.+Join+early+access%3A+${encodeURIComponent(refLink)}` },
                      { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(refLink)}` },
                    ].map((item) => (
                      <a
                        key={item.label}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.035] text-xs font-medium text-white/50 transition hover:bg-white/[0.07] hover:text-white"
                      >
                        {item.label}
                      </a>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <p className="mt-6 text-center text-sm text-white/45">
              Already have access?{" "}
              <a href="/login" className="font-medium text-[#aebcff] transition hover:text-white">
                Sign in
              </a>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
