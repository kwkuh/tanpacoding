"use client";

import { useEffect, useState } from "react";
import { getGreeting, type Greeting } from "@/lib/dash/greeting";
import { useDashUser } from "./coin-avatar";

/** Interactive waving hand — waves on hover and periodically on its own. */
export function WaveHand({ size = 22 }: { size?: number }) {
  return (
    <span
      className="dash-wave"
      style={{ fontSize: size, lineHeight: 1 }}
      role="img"
      aria-label="waving hand"
      title="👋"
    >
      👋
    </span>
  );
}

/** Any emoji, made interactive — idle float + playful bounce on hover. */
export function ReactiveEmoji({
  children,
  size = 40,
  label,
}: {
  children: React.ReactNode;
  size?: number;
  label?: string;
}) {
  return (
    <span
      className="dash-pop"
      style={{ fontSize: size, lineHeight: 1, display: "inline-block" }}
      role="img"
      aria-label={label}
      title={label}
    >
      {children}
    </span>
  );
}

function useLiveGreeting(): Greeting {
  const [g, setG] = useState<Greeting>(() => getGreeting());
  useEffect(() => {
    // Re-evaluate at the top of each minute so the band flips on time.
    const tick = () => setG(getGreeting());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return g;
}

function firstName(name?: string | null): string {
  if (!name) return "";
  const n = name.trim().split(/\s+/)[0];
  return n.length > 1 ? n[0].toUpperCase() + n.slice(1) : n;
}

/**
 * Big greeting line: "Selamat pagi, Kukuh 👋" with rotating multilingual
 * hello and a contextual time emoji + vibe sub-line.
 */
export function GreetingLine({
  size = "lg",
  showSub = true,
}: {
  size?: "lg" | "md" | "sm";
  showSub?: boolean;
}) {
  const g = useLiveGreeting();
  const { user } = useDashUser();
  const fn = firstName(user?.name);

  const titleCls =
    size === "lg"
      ? "dash-deck-title text-[2rem] leading-tight sm:text-[2.6rem]"
      : size === "md"
        ? "text-[1.4rem] font-semibold tracking-tight"
        : "text-[15px] font-semibold";

  return (
    <div className="dash-greeting">
      <h1 className={titleCls}>
        <span className="text-muted-foreground">{g.hello}</span>
        {fn ? <> · {g.idText}, </> : <> · {g.idText}</>}
        {fn && <span className="dash-greeting-name">{fn}</span>}{" "}
        <WaveHand size={size === "lg" ? 34 : size === "md" ? 24 : 18} />
        <span className="ml-1 align-middle">{g.emoji}</span>
      </h1>
      {showSub && (
        <p className="mt-2 text-[14px] text-muted-foreground">{g.sub}</p>
      )}
    </div>
  );
}
