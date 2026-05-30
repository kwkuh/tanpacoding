"use client";

import { useEffect, useState } from "react";

// Singleton account poller — one /api/user/account shared by every
// avatar/identity chip on screen (sidebar, settings, message bubbles).
export type DashUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  plan: string;
  status: string;
  credits: number;
};
type Snap = { user: DashUser | null; authed: boolean; loaded: boolean };

let snap: Snap = { user: null, authed: true, loaded: false };
const subs = new Set<() => void>();
let pulled = false;

async function pull() {
  try {
    const r = await fetch("/api/user/account", { cache: "no-store" });
    if (r.status === 401 || r.status === 307) {
      snap = { user: null, authed: false, loaded: true };
    } else if (r.ok) {
      const j = await r.json();
      const u = j.user || {};
      snap = {
        user: {
          id: String(u.id ?? ""),
          name: u.name || u.agentName || "Agent",
          email: u.email || "",
          image: u.image || null,
          plan: u.subscriptionPlan || "free",
          status: u.subscriptionStatus || "inactive",
          credits: typeof u.credits === "number" ? u.credits : 0,
        },
        authed: true,
        loaded: true,
      };
    }
  } catch {
    snap = { ...snap, loaded: true };
  }
  subs.forEach((f) => f());
}

export function refreshDashUser() {
  pulled = true;
  return pull();
}

export function useDashUser(): Snap {
  const [, force] = useState(0);
  useEffect(() => {
    if (!pulled) {
      pulled = true;
      pull();
    }
    const f = () => force((n) => n + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  return snap;
}

// Stable 32-bit hash → hue. Same identity always mints the same coin tint.
function hashHue(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 360;
}

function initials(name: string, email: string): string {
  const src = (name || email || "?").trim();
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

/** Minted coin avatar — gilded coin with a per-user metallic tint.
 *  Uses the user's photo when present, else stamped initials. */
export function CoinAvatar({
  name = "",
  email = "",
  image = null,
  size = 30,
}: {
  name?: string;
  email?: string;
  image?: string | null;
  size?: number;
}) {
  const seed = email || name || "anon";
  const hue = hashHue(seed);
  return (
    <span
      className="dash-coin dash-coin-avatar"
      style={
        {
          width: size,
          height: size,
          fontSize: Math.max(9, size * 0.38),
          // hue 30 = the coin's native gold; offset so seed 0 ≈ gold
          ["--coin-hue" as string]: `${(hue - 30 + 360) % 360}deg`,
        } as React.CSSProperties
      }
      title={name || email || "You"}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={name || "avatar"} />
      ) : (
        <span className="dash-coin-face">{initials(name, email)}</span>
      )}
    </span>
  );
}

/** Convenience: self avatar wired to the shared account poller. */
export function SelfCoinAvatar({ size = 30 }: { size?: number }) {
  const { user } = useDashUser();
  return (
    <CoinAvatar
      name={user?.name ?? ""}
      email={user?.email ?? ""}
      image={user?.image ?? null}
      size={size}
    />
  );
}
