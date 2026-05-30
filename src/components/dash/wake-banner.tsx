"use client";

import { useDash } from "@/lib/dash/store";
import { Moon, Loader2, AlertTriangle } from "lucide-react";

export function WakeBanner() {
  const wake = useDash((s) => s.chat.wake);
  if (wake === "idle" || wake === "awake") return null;

  const map = {
    checking: { icon: Loader2, text: "Checking your agent…", spin: true },
    waking: { icon: Moon, text: "Your agent was asleep — waking it up…", spin: false },
    error: { icon: AlertTriangle, text: "Couldn't wake the agent. Try again.", spin: false },
  } as const;
  const { icon: Icon, text, spin } = map[wake];

  return (
    <div
      className="fixed left-1/2 top-4 z-[100] -translate-x-1/2 rounded-full border px-4 py-2
                 text-[13px] font-medium shadow-sm"
      style={{
        background: wake === "error" ? "#fdecec" : "#f4f5f7",
        borderColor: wake === "error" ? "rgba(200,40,40,.3)" : "rgba(25,26,29,.12)",
        color: wake === "error" ? "#b42318" : "#191a1d",
      }}
    >
      <span className="flex items-center gap-2">
        <Icon className={`size-3.5 ${spin ? "animate-spin" : ""}`} />
        {text}
      </span>
    </div>
  );
}
