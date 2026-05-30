"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Check, X, Sparkles, ArrowRight, Zap, Shield, Users, Rocket } from "lucide-react";

type PlanFeature = { label: string; free: boolean | string; pro: boolean | string; enterprise: boolean | string };

const FEATURES: PlanFeature[] = [
  { label: "AI Agents", free: "1", pro: "5", enterprise: "Unlimited" },
  { label: "Messages per month", free: "100", pro: "Unlimited", enterprise: "Unlimited" },
  { label: "Conversations", free: "10", pro: "Unlimited", enterprise: "Unlimited" },
  { label: "Models", free: "Qwen 3.5", pro: "GPT-4o, Claude, Qwen, all", enterprise: "All + custom endpoints" },
  { label: "Multi-channel deploy", free: "Web only", pro: "Web + Telegram + Discord", enterprise: "All channels + API" },
  { label: "Custom personality", free: true, pro: true, enterprise: true },
  { label: "Workspace files", free: "100 MB", pro: "10 GB", enterprise: "Unlimited" },
  { label: "Team collaboration", free: false, pro: true, enterprise: true },
  { label: "Priority support", free: false, pro: true, enterprise: true },
  { label: "Dedicated account manager", free: false, pro: false, enterprise: true },
  { label: "SSO / SAML", free: false, pro: false, enterprise: true },
  { label: "SLA 99.9%", free: false, pro: false, enterprise: true },
  { label: "Custom AI fine-tuning", free: false, pro: false, enterprise: true },
];

const FAQ = [
  { q: "Can I cancel anytime?", a: "Yes. Cancel from your billing dashboard with one click. You keep access until the end of your billing period." },
  { q: "Do I need a credit card to start?", a: "No. Free plan never expires. Add a card only when you upgrade." },
  { q: "What models are included?", a: "Free uses Qwen 3.5 Plus. Pro and Enterprise unlock GPT-4o, Claude, and all 249+ models via HaiMaker gateway." },
  { q: "Can I bring my own API keys?", a: "Yes on Pro and Enterprise. Add OpenAI, Anthropic, or any compatible endpoint in Settings → AI / LLM." },
  { q: "Is my data private?", a: "Self-hosted on your own infrastructure. Conversations are encrypted at rest. Zero data sharing with third parties." },
  { q: "What happens to my agent if I downgrade?", a: "Agents stay live. Excess agents (above your plan limit) get paused, not deleted. Re-activate by upgrading or deleting old ones." },
];

export default function PricingPage() {
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">("monthly");
  const [stats, setStats] = useState<{ agents: number; users: number } | null>(null);

  useEffect(() => {
    fetch("/api/admin/stats", { headers: { "Cache-Control": "no-cache" } })
      .then(r => r.ok ? r.json() : null)
      .then(d => d && setStats({ agents: d.agents || 27, users: d.users || 33 }))
      .catch(() => setStats({ agents: 27, users: 33 }));
  }, []);

  // checkout flow — POST /api/stripe/checkout dengan planId, redirect to Stripe
  const handleUpgrade = async (planId: string) => {
    const session = typeof window !== "undefined" ? (localStorage.getItem("ab_session") || "") : "";
    if (!session) {
      window.location.href = `/login?next=/pricing&plan=${planId}`;
      return;
    }
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": session },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || "Checkout failed. Please try again.");
      }
    } catch (e) {
      alert("Network error. Please try again.");
    }
  };

  return (
    <div className="dash-deck public-deck min-h-screen bg-[#0a0a0a] text-white">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ff5a36] font-bold text-white">A</div>
            <span className="text-lg font-bold">TanpaCoding</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-white/60 md:flex">
            <Link href="/" className="hover:text-white">Home</Link>
            <Link href="/pricing" className="text-white">Pricing</Link>
            <Link href="/community" className="hover:text-white">Community</Link>
            <Link href="/developers" className="hover:text-white">Developers</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-white/70 hover:text-white">Sign in</Link>
            <Link href="/login" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-white/90">
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-6 pt-20 pb-12 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
            <Sparkles className="h-3.5 w-3.5 text-[#ff5a36]" />
            <span>{stats ? `${stats.agents}+ agents deployed by ${stats.users}+ teams` : "Trusted by 30+ teams"}</span>
          </div>
          <h1 className="mx-auto max-w-3xl text-5xl font-bold leading-tight tracking-tight md:text-6xl">
            Agent teammates
            <br />
            <span className="bg-gradient-to-r from-[#ff5a36] to-[#ff8c5a] bg-clip-text text-transparent">that grow with you.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/60">
            Deploy AI agents in seconds. Scale to multi-team workspaces. Pick any plan, upgrade when you need more.
          </p>
        </motion.div>

        {/* Billing toggle */}
        <div className="mt-10 inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-1">
          <button
            onClick={() => setBillingPeriod("monthly")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${billingPeriod === "monthly" ? "bg-white text-black" : "text-white/70 hover:text-white"}`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingPeriod("yearly")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${billingPeriod === "yearly" ? "bg-white text-black" : "text-white/70 hover:text-white"}`}
          >
            Yearly <span className="ml-1 text-xs text-[#ff5a36]">-20%</span>
          </button>
        </div>
      </section>

      {/* Pricing cards */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="grid gap-6 md:grid-cols-3">
          {/* Free */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8">
            <div className="mb-2 text-sm font-semibold uppercase tracking-wider text-white/50">Free</div>
            <div className="mb-1 text-4xl font-bold">$0</div>
            <div className="mb-6 text-sm text-white/50">Forever free, no card needed</div>
            <Link
              href="/login"
              className="block w-full rounded-lg border border-white/20 bg-transparent py-2.5 text-center text-sm font-semibold transition hover:border-white/40 hover:bg-white/5"
            >
              Start free
            </Link>
            <ul className="mt-6 space-y-3 text-sm">
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/40" /><span>1 AI agent</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/40" /><span>100 messages/month</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/40" /><span>Qwen 3.5 model</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/40" /><span>Web chat widget</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/40" /><span>Community support</span></li>
            </ul>
          </div>

          {/* Pro — Most Popular */}
          <div className="relative rounded-2xl border-2 border-[#ff5a36] bg-gradient-to-b from-[#ff5a36]/10 to-transparent p-8">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#ff5a36] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
              Most Popular
            </div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#ff5a36]">
              <Zap className="h-4 w-4" />
              Pro
            </div>
            <div className="mb-1 text-4xl font-bold">
              ${billingPeriod === "monthly" ? "19" : "15"}
              <span className="text-base font-normal text-white/50">/month</span>
            </div>
            <div className="mb-6 text-sm text-white/50">
              {billingPeriod === "yearly" ? "$180/year, billed annually" : "Billed monthly, cancel anytime"}
            </div>
            <button
              onClick={() => handleUpgrade("plan_pro")}
              className="block w-full rounded-lg bg-[#ff5a36] py-2.5 text-center text-sm font-bold text-white transition hover:bg-[#ff5a36]/90"
            >
              Upgrade to Pro <ArrowRight className="ml-1 inline h-4 w-4" />
            </button>
            <ul className="mt-6 space-y-3 text-sm">
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#ff5a36]" /><span><strong>5 AI agents</strong></span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#ff5a36]" /><span>Unlimited messages</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#ff5a36]" /><span>GPT-4o, Claude, all 249+ models</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#ff5a36]" /><span>Web + Telegram + Discord</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#ff5a36]" /><span>Bring your own API keys</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#ff5a36]" /><span>Team collaboration</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#ff5a36]" /><span>Priority support (24h)</span></li>
            </ul>
          </div>

          {/* Enterprise */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-white/70">
              <Rocket className="h-4 w-4" />
              Enterprise
            </div>
            <div className="mb-1 text-4xl font-bold">
              ${billingPeriod === "monthly" ? "99" : "79"}
              <span className="text-base font-normal text-white/50">/month</span>
            </div>
            <div className="mb-6 text-sm text-white/50">
              {billingPeriod === "yearly" ? "$948/year, billed annually" : "Billed monthly, cancel anytime"}
            </div>
            <button
              onClick={() => handleUpgrade("plan_enterprise")}
              className="block w-full rounded-lg bg-white py-2.5 text-center text-sm font-bold text-black transition hover:bg-white/90"
            >
              Upgrade to Enterprise
            </button>
            <ul className="mt-6 space-y-3 text-sm">
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/70" /><span><strong>Unlimited agents</strong></span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/70" /><span>Unlimited messages</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/70" /><span>All models + custom endpoints</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/70" /><span>All channels + API access</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/70" /><span>SSO / SAML</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/70" /><span>SLA 99.9%</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/70" /><span>Dedicated account manager</span></li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-white/70" /><span>Custom fine-tuning</span></li>
            </ul>
          </div>
        </div>
      </section>

      {/* Compare matrix */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="mb-2 text-center text-3xl font-bold">Compare features</h2>
        <p className="mb-10 text-center text-white/60">Every feature, side by side.</p>
        <div className="overflow-hidden rounded-2xl border border-white/10">
          <table className="w-full">
            <thead className="bg-white/5">
              <tr>
                <th className="p-4 text-left text-sm font-semibold">Feature</th>
                <th className="p-4 text-center text-sm font-semibold">Free</th>
                <th className="p-4 text-center text-sm font-semibold text-[#ff5a36]">Pro</th>
                <th className="p-4 text-center text-sm font-semibold">Enterprise</th>
              </tr>
            </thead>
            <tbody>
              {FEATURES.map((f, i) => (
                <tr key={i} className={i % 2 === 0 ? "bg-white/[0.02]" : ""}>
                  <td className="p-4 text-sm text-white/80">{f.label}</td>
                  <td className="p-4 text-center text-sm">
                    {typeof f.free === "boolean" ? (f.free ? <Check className="mx-auto h-4 w-4 text-white/40" /> : <X className="mx-auto h-4 w-4 text-white/20" />) : <span className="text-white/70">{f.free}</span>}
                  </td>
                  <td className="p-4 text-center text-sm">
                    {typeof f.pro === "boolean" ? (f.pro ? <Check className="mx-auto h-4 w-4 text-[#ff5a36]" /> : <X className="mx-auto h-4 w-4 text-white/20" />) : <span className="font-medium text-white">{f.pro}</span>}
                  </td>
                  <td className="p-4 text-center text-sm">
                    {typeof f.enterprise === "boolean" ? (f.enterprise ? <Check className="mx-auto h-4 w-4 text-white/70" /> : <X className="mx-auto h-4 w-4 text-white/20" />) : <span className="text-white/90">{f.enterprise}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Trust signals */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="grid gap-6 md:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center">
            <Shield className="mx-auto mb-3 h-8 w-8 text-[#ff5a36]" />
            <div className="font-semibold">Self-hosted</div>
            <div className="mt-1 text-xs text-white/60">Your data stays on your infrastructure</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center">
            <Zap className="mx-auto mb-3 h-8 w-8 text-[#ff5a36]" />
            <div className="font-semibold">Deploy in 60 seconds</div>
            <div className="mt-1 text-xs text-white/60">No DevOps. No config. Just click.</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center">
            <Users className="mx-auto mb-3 h-8 w-8 text-[#ff5a36]" />
            <div className="font-semibold">Multi-agent teams</div>
            <div className="mt-1 text-xs text-white/60">Agents collaborate on complex tasks</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-[#ff5a36]" />
            <div className="font-semibold">249+ AI models</div>
            <div className="mt-1 text-xs text-white/60">GPT-4o, Claude, Qwen, Kimi, all in one</div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-6 pb-20">
        <h2 className="mb-2 text-center text-3xl font-bold">Frequently asked questions</h2>
        <p className="mb-10 text-center text-white/60">Can&apos;t find what you&apos;re looking for? <a href="mailto:hello@tanpacoding.com" className="text-[#ff5a36] hover:underline">Email us</a>.</p>
        <div className="space-y-3">
          {FAQ.map((item, i) => (
            <details key={i} className="group rounded-xl border border-white/10 bg-white/[0.02] p-5 transition hover:border-white/20 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between font-semibold">
                {item.q}
                <span className="ml-4 text-white/40 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-white/70">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-4xl px-6 pb-24 text-center">
        <h2 className="text-4xl font-bold">Ready to deploy your agent?</h2>
        <p className="mx-auto mt-4 max-w-xl text-white/60">
          Start free, no card required. Upgrade in one click when you need more agents or messages.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/login" className="rounded-lg bg-[#ff5a36] px-6 py-3 font-bold text-white transition hover:bg-[#ff5a36]/90">
            Start free <ArrowRight className="ml-1 inline h-4 w-4" />
          </Link>
          <button onClick={() => handleUpgrade("plan_pro")} className="rounded-lg border border-white/20 px-6 py-3 font-bold transition hover:border-white/40 hover:bg-white/5">
            Upgrade to Pro $19/mo
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 text-sm text-white/40 md:flex-row">
          <div>© 2026 TanpaCoding. All rights reserved.</div>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-white/60">Privacy</Link>
            <Link href="/terms" className="hover:text-white/60">Terms</Link>
            <a href="mailto:hello@tanpacoding.com" className="hover:text-white/60">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
