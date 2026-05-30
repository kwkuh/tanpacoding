"use client";

import { useEffect, useState } from "react";
import { useDash } from "@/lib/dash/store";
import { CountUp } from "./count-up";

// Singleton poller — one /api/credits request shared by every badge on
// screen (chat headers + sidebar pill), refreshed after each run.
type Snap = { balance: number | null; authed: boolean };
let snap: Snap = { balance: null, authed: true };
const subs = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

async function pull() {
  try {
    const r = await fetch("/api/credits", { cache: "no-store" });
    if (r.status === 401 || r.status === 307) {
      snap = { balance: null, authed: false };
    } else if (r.ok) {
      const j = await r.json();
      snap = {
        balance: typeof j.balance === "number" ? j.balance : null,
        authed: true,
      };
    }
  } catch {
    /* keep last */
  }
  subs.forEach((f) => f());
}

function ensure() {
  if (timer) return;
  pull();
  timer = setInterval(pull, 25000);
}

export function refreshCredits() {
  pull();
}

function useCredits(): Snap {
  const [, force] = useState(0);
  useEffect(() => {
    ensure();
    const f = () => force((n) => n + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
      if (subs.size === 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, []);
  return snap;
}

function fmt(n: number | null): string {
  if (n === null) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 10_000) return Math.round(n / 1000) + "k";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return Math.round(n).toString();
}

/** Aesthetic round credit coin — gilded ring, soft glow, number centered. */
export function Coin({
  value,
  size = 26,
  low,
}: {
  value: number | null;
  size?: number;
  low?: boolean;
}) {
  return (
    <span
      className="dash-coin"
      data-low={low ? "1" : "0"}
      style={{ width: size, height: size, fontSize: Math.max(9, size * 0.4) }}
    >
      <span className="dash-coin-face">{fmt(value)}</span>
    </span>
  );
}

/** Compact live credits chip for chat headers. Click → Billing. */
export function CreditsBadge() {
  const { balance, authed } = useCredits();
  const setView = useDash((s) => s.setView);
  const streaming = useDash((s) => s.chat.streaming);
  useEffect(() => {
    if (streaming === "idle" || streaming === "error") refreshCredits();
  }, [streaming]);
  if (!authed) return null;
  const low = balance !== null && balance <= 50;
  return (
    <button
      onClick={() => setView("billing")}
      title="Credits remaining — manage billing"
      className={cn(
        "dash-press inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-[12px] font-semibold tabular-nums transition",
        low
          ? "border-destructive/40 bg-destructive/5 text-destructive"
          : "border-border text-foreground hover:bg-secondary"
      )}
    >
      <Coin value={balance} size={22} low={low} />
      <span className="opacity-80">
        {balance === null ? "—" : <CountUp value={balance} duration={600} />}
      </span>
    </button>
  );
}

function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}
