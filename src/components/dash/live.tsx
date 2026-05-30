"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared "cloud realtime work" language. Used across every streaming
 * surface (Workspace, Compare, Team, Terminal) so live work feels
 * identical everywhere — pulsing dot + animated ellipsis, scan shimmer,
 * crisp caret.
 */

export function LiveWork({
  label = "working",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[11px] text-[#4a63d8]",
        className
      )}
    >
      <span
        className="term-live-dot inline-block"
        style={{ background: "#4a63d8", boxShadow: "0 0 8px #4a63d8" }}
      />
      <span className="term-working">{label}</span>
    </span>
  );
}

/** Thin shimmer bar — shows a surface is actively processing. */
export function ScanBar({ className }: { className?: string }) {
  return (
    <div
      className={cn("term-scan h-[2px] bg-[rgba(25,26,29,.05)]", className)}
    />
  );
}

/** Blinking caret appended to streaming text. */
export function Caret({ dark = true }: { dark?: boolean }) {
  return (
    <span
      className="term-cursor"
      style={dark ? undefined : { background: "#4a63d8" }}
    />
  );
}

/**
 * Realistic "agent is actually working" block for the chat bubble.
 * Rotating live status + animated dots + a drafting shimmer, so it
 * reads like real work — not a flat "thinking" label.
 */
const WORK_PHASES = [
  "Reading your request",
  "Thinking it through",
  "Gathering what's needed",
  "Working on it",
  "Pulling it together",
  "Composing the answer",
];

export function AgentWorking() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(
      () => setI((n) => (n + 1) % WORK_PHASES.length),
      1700
    );
    return () => clearInterval(t);
  }, []);
  return (
    <div className="dash-working">
      <div className="dash-working-status">
        <span className="dash-working-orb" />
        <span key={i} className="dash-working-text">
          {WORK_PHASES[i]}
          <span className="dash-working-dots">
            <i />
            <i />
            <i />
          </span>
        </span>
      </div>
      <div className="dash-working-lines">
        <span style={{ width: "92%" }} />
        <span style={{ width: "78%" }} />
        <span style={{ width: "85%" }} />
      </div>
    </div>
  );
}
