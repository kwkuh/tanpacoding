"use client";

import { useCallback, useEffect, useState } from "react";
import { PageShell } from "./page-shell";
import { cn } from "@/lib/utils";
import {
  Coins, TrendingDown, Receipt, Loader2, Plus, RefreshCw, Check,
} from "lucide-react";
import { Coin } from "../credits-badge";

interface CreditLog {
  model: string;
  tokensIn: number;
  tokensOut: number;
  cost: number;
  balanceAfter: number;
  ts: string;
}
interface CreditData {
  balance: number;
  lifetimeUsed: number;
  plan: string;
  logs: CreditLog[];
}

const PACKAGES = [
  { id: "credits_starter", credits: "1,000", price: "$5", planId: "credits_starter" },
  { id: "credits_plus", credits: "5,000", price: "$20", planId: "credits_plus", best: true },
  { id: "credits_pro", credits: "15,000", price: "$50", planId: "credits_pro" },
];

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    note: "forever",
    features: [
      "All 3 agents · Compare · Team",
      "Workspace + Cloud Terminal",
      "Pay-as-you-go credits",
      "Local history",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$20",
    note: "/mo",
    features: [
      "Everything in Free",
      "Monthly credit allowance included",
      "Priority compute · longer context",
      "Cloud history + sync",
    ],
  },
  {
    id: "team",
    name: "Team",
    price: "$80",
    note: "/mo",
    features: [
      "Everything in Pro",
      "Shared workspaces · per-seat agents",
      "Audit log + SSO",
      "Dedicated runtime pool",
    ],
  },
];

export function BillingView() {
  const [data, setData] = useState<CreditData | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "auth" | "error">("loading");
  const [buying, setBuying] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setState("loading");
    try {
      const r = await fetch("/api/credits", { cache: "no-store" });
      if (r.status === 401) return setState("auth");
      if (!r.ok) return setState("error");
      setData(await r.json());
      setState("ok");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function topUp(planId: string) {
    if (buying) return;
    setBuying(planId);
    setNotice("");
    try {
      const r = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) {
        window.location.href = j.url; // real Stripe checkout
        return;
      }
      setNotice(
        j.error?.includes("Stripe") || j.error?.includes("price")
          ? "Top-up isn't connected to Stripe yet. Ask the admin to configure billing."
          : j.error || "Couldn't start checkout."
      );
    } catch {
      setNotice("Couldn't reach the billing service.");
    } finally {
      setBuying("");
    }
  }

  // Upgrade, downgrade, or cancel — Stripe's billing portal is the correct,
  // safe place for all subscription changes (proration, cancel, swap plan).
  async function manage() {
    if (buying) return;
    setBuying("portal");
    setNotice("");
    try {
      const r = await fetch("/api/stripe/portal", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) {
        window.location.href = j.url;
        return;
      }
      setNotice(
        j.error?.includes("billing account")
          ? "No active subscription yet — upgrade to a paid plan first."
          : j.error || "Billing portal unavailable. Ask the admin to configure Stripe."
      );
    } catch {
      setNotice("Couldn't reach the billing portal.");
    } finally {
      setBuying("");
    }
  }

  const RANK: Record<string, number> = { free: 0, pro: 1, team: 2 };

  return (
    <PageShell title="Billing" subtitle="Credits, usage, and top-ups">
      {state === "auth" ? (
        <div className="rounded-[var(--radius)] border border-border p-8 text-center text-[14px] text-muted-foreground">
          Sign in to see your credit balance and usage.
        </div>
      ) : (
        <>
          {/* balance + usage cards */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-4 rounded-[var(--radius)] border border-border p-5">
              <Coin
                value={state === "loading" ? null : data?.balance ?? 0}
                size={56}
                low={(data?.balance ?? 0) <= 50 && state === "ok"}
              />
              <div>
                <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                  <Coins className="size-3.5" /> Credit balance
                </div>
                <div className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
                  {state === "loading"
                    ? "—"
                    : (data?.balance ?? 0).toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                </div>
              </div>
            </div>
            <Stat
              icon={TrendingDown}
              label="Lifetime used"
              value={
                state === "loading"
                  ? "—"
                  : (data?.lifetimeUsed ?? 0).toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })
              }
            />
            <Stat
              icon={Receipt}
              label="Plan"
              value={state === "loading" ? "—" : (data?.plan ?? "free")}
            />
          </div>

          {/* plan / subscription */}
          <div className="mt-8">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <div className="text-[15px] font-semibold">Plan</div>
                <div className="text-[12px] text-muted-foreground">
                  Your subscription. Credits are billed on top, pay-as-you-go.
                </div>
              </div>
              <button
                onClick={manage}
                disabled={!!buying}
                className="dash-press inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-[13px] font-medium hover:bg-secondary disabled:opacity-50"
                title="Upgrade, downgrade, or cancel via Stripe"
              >
                {buying === "portal" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Receipt className="size-3.5" />
                )}
                Manage subscription
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {PLANS.map((pl) => {
                const cur = data?.plan ?? "free";
                const current = cur === pl.id;
                const isUpgrade = (RANK[pl.id] ?? 0) > (RANK[cur] ?? 0);
                return (
                  <div
                    key={pl.id}
                    className={cn(
                      "flex flex-col rounded-[var(--radius)] border p-5",
                      current ? "border-[#4a63d8]/50" : "border-border"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[15px] font-semibold">{pl.name}</span>
                      {current && <span className="dash-lane-chip">Current</span>}
                    </div>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-2xl font-semibold tracking-tight">
                        {pl.price}
                      </span>
                      <span className="text-[12px] text-muted-foreground">
                        {pl.note}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-1 flex-col gap-1.5">
                      {pl.features.map((f) => (
                        <div
                          key={f}
                          className="flex items-start gap-2 text-[12.5px] text-muted-foreground"
                        >
                          <Check className="mt-0.5 size-3.5 shrink-0" /> {f}
                        </div>
                      ))}
                    </div>
                    {current ? (
                      <div className="mt-4 h-9 rounded-md border border-[#4a63d8]/40 bg-[#4a63d8]/8 text-center text-[13px] font-medium leading-9 text-[#4a63d8]">
                        Active
                      </div>
                    ) : isUpgrade ? (
                      <button
                        onClick={() => topUp(pl.id)}
                        disabled={!!buying}
                        className="dash-press mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#191a1d] text-[13px] font-medium text-white disabled:opacity-50"
                      >
                        {buying === pl.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : null}
                        {pl.id === "team" ? "Contact sales" : "Upgrade"}
                      </button>
                    ) : (
                      <button
                        onClick={manage}
                        disabled={!!buying}
                        className="dash-press mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border text-[13px] font-medium hover:bg-secondary disabled:opacity-50"
                        title="Downgrade via the billing portal"
                      >
                        Downgrade
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* top-up packages */}
          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="text-[15px] font-semibold">Top up credits</div>
                <div className="text-[12px] text-muted-foreground">
                  Pay-as-you-go. Credits never expire.
                </div>
              </div>
              <button
                onClick={load}
                className="dash-press rounded-md border border-border p-2 text-muted-foreground hover:bg-secondary"
                title="Refresh"
              >
                <RefreshCw className="size-3.5" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {PACKAGES.map((p) => (
                <div
                  key={p.id}
                  className={cn(
                    "flex flex-col rounded-[var(--radius)] border p-5",
                    p.best ? "border-[#4a63d8]/50" : "border-border"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[15px] font-semibold">
                      {p.credits} credits
                    </span>
                    {p.best && <span className="dash-lane-chip">Best value</span>}
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight">
                    {p.price}
                  </div>
                  <button
                    onClick={() => topUp(p.planId)}
                    disabled={!!buying}
                    className="dash-press mt-4 inline-flex items-center justify-center gap-1.5 rounded-md bg-[#191a1d] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50"
                  >
                    {buying === p.planId ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                    Top up
                  </button>
                </div>
              ))}
            </div>
            {notice && (
              <p className="mt-3 rounded-md border border-border bg-secondary px-3 py-2 text-[12.5px] text-muted-foreground">
                {notice}
              </p>
            )}
          </div>

          {/* usage history */}
          <div className="mt-8">
            <div className="mb-3 text-[15px] font-semibold">Usage history</div>
            {state === "loading" ? (
              <div className="flex items-center gap-2 py-8 text-[13px] text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading…
              </div>
            ) : !data?.logs?.length ? (
              <div className="rounded-[var(--radius)] border border-dashed border-border p-6 text-center text-[13px] text-muted-foreground">
                No usage yet. Every run shows here with its credit cost.
              </div>
            ) : (
              <div className="overflow-hidden rounded-[var(--radius)] border border-border">
                <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-border bg-secondary px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <span>Agent</span>
                  <span className="text-right">Tokens</span>
                  <span className="text-right">Cost</span>
                  <span className="text-right">Balance</span>
                </div>
                {data.logs.map((l, i) => (
                  <div
                    key={i}
                    className={cn(
                      "grid grid-cols-[1fr_auto_auto_auto] gap-3 px-4 py-2.5 text-[13px]",
                      i && "border-t border-border"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">
                        {{ taco: "TACO", openclaw: "OpenClaw", hermes: "Hermes" }[
                          (l.model || "").toLowerCase()
                        ] || "Agent"}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {new Date(l.ts).toLocaleString()}
                      </div>
                    </div>
                    <span className="self-center text-right text-muted-foreground">
                      {l.tokensIn}/{l.tokensOut}
                    </span>
                    <span className="self-center text-right font-medium">
                      −{l.cost}
                    </span>
                    <span className="self-center text-right text-muted-foreground">
                      {l.balanceAfter}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[12px] text-muted-foreground">
            <Check className="size-3.5" />
            Metering is server-side &amp; authoritative. Anonymous demo runs are free.
          </p>
        </>
      )}
    </PageShell>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Coins;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-border p-5">
      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </div>
      <div
        className={cn(
          "mt-2 text-3xl font-semibold tracking-tight",
          accent && "text-[#4a63d8]"
        )}
      >
        {value}
      </div>
    </div>
  );
}
