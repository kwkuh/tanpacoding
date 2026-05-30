"use client";

import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useDash, selectActiveSession, selectActiveTerminal } from "@/lib/dash/store";
import { runTerminal } from "@/lib/dash/terminal";
import { newSession } from "@/lib/dash/utils";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Square, CornerDownLeft, Trash2, Terminal } from "lucide-react";
import { CreditsBadge } from "../credits-badge";

export function TerminalView() {
  const session = useDash(selectActiveSession);
  const log = useDash(selectActiveTerminal);
  const streaming = useDash((s) => s.chat.streaming);
  const abort = useDash((s) => s.abortStreaming);
  const clearTerminal = useDash((s) => s.clearTerminal);
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const { upsertSession, setActiveSession } = useDash(
    useShallow((s) => ({
      upsertSession: s.upsertSession,
      setActiveSession: s.setActiveSession,
    }))
  );
  const [v, setV] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const busy = streaming === "streaming" || streaming === "connecting";

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [log]);

  function ensureSession(): string {
    if (session) return session.id;
    const s = newSession({ companyId: activeCompanyId, title: "Terminal" });
    upsertSession(s);
    setActiveSession(s.id);
    return s.id;
  }

  function run() {
    const t = v.trim();
    if (!t || busy) return;
    setV("");
    void runTerminal(ensureSession(), t);
  }

  return (
    <div className="dash-deck-canvas flex h-full flex-col">
      <header className="dash-deck-chrome sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <SidebarTrigger className="-ml-1 rounded-sm" />
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Terminal className="size-4" />
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">Cloud Terminal</div>
            <div className="text-[12px] text-muted-foreground">
              Watch your agent run real server work, live
            </div>
          </div>
        </div>
        <CreditsBadge />
        <span className="dash-free">Session-scoped · sandboxed</span>
      </header>

      <div className="flex min-h-0 flex-1 flex-col p-4">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[12px] border border-[rgba(255,255,255,.09)] bg-[#0f1013]">
          {/* title bar */}
          <div className="flex items-center gap-2 border-b border-[rgba(255,255,255,.08)] px-3 py-2">
            <span className="size-2.5 rounded-full bg-[#ff5f57]" />
            <span className="size-2.5 rounded-full bg-[#febc2e]" />
            <span className="size-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-2 font-mono text-[12px] text-white/45">
              agent@taco.cloud — {session?.title || "session"}
            </span>
            {busy && (
              <span className="ml-3 flex items-center gap-1.5 font-mono text-[11px] text-[#8aa6ff]">
                <span className="term-live-dot inline-block" />
                <span className="term-working">
                  {streaming === "connecting" ? "connecting" : "running"}
                </span>
              </span>
            )}
            <button
              onClick={() => session && clearTerminal(session.id)}
              className="dash-press ml-auto rounded p-1 text-white/40 hover:text-white/80"
              title="Clear"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
          {busy && <div className="term-scan h-[2px] bg-[rgba(255,255,255,.04)]" />}
          {/* stream */}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-3 font-mono text-[12.5px] leading-[1.7]"
          >
            {log ? (
              <pre className="whitespace-pre-wrap break-words text-[#d6dae0]">
                {log}
                {busy && <span className="term-cursor" />}
              </pre>
            ) : (
              <div className="text-white/35">
                <span className="text-[#8aa6ff]">agent@taco.cloud</span>:~${" "}
                <span className="term-caret">▋</span>
                <div className="mt-3 max-w-md text-white/30">
                  Tell the agent what to do on the server — it runs the work in
                  its own sandbox and streams every command and its output here,
                  live. Try: &ldquo;check disk, memory and which services are
                  running&rdquo;.
                </div>
              </div>
            )}
          </div>
          {/* prompt */}
          <div className="flex items-center gap-2 border-t border-[rgba(255,255,255,.08)] px-3 py-2.5">
            <span className="font-mono text-[13px] text-[#8aa6ff]">$</span>
            <input
              value={v}
              onChange={(e) => setV(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") run();
              }}
              placeholder="tell the agent what to do on the server…"
              className="flex-1 bg-transparent font-mono text-[13px] text-[#e6e8ec] outline-none placeholder:text-white/25"
            />
            {busy ? (
              <button
                onClick={abort}
                className="dash-press rounded bg-white/10 px-2.5 py-1.5 text-[12px] text-white/80 hover:bg-white/15"
                title="Stop"
              >
                <Square className="inline size-3 fill-current" /> stop
              </button>
            ) : (
              <button
                onClick={run}
                disabled={!v.trim()}
                className={cn(
                  "dash-press rounded px-2.5 py-1.5 text-[12px]",
                  v.trim()
                    ? "bg-[#8aa6ff] text-[#0f1013]"
                    : "bg-white/10 text-white/40"
                )}
                title="Run"
              >
                <CornerDownLeft className="inline size-3" /> run
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          Runs inside your agent&rsquo;s own runtime via the authenticated agent
          path. Destructive commands are refused. Not a raw shell to the host.
        </p>
      </div>
    </div>
  );
}
