"use client";

import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  useDash,
  selectActiveSession,
  selectActiveMessages,
} from "@/lib/dash/store";
import { sendMessage } from "@/lib/dash/send";
import { newSession } from "@/lib/dash/utils";
import { LANES, LANE_META, type Lane } from "@/lib/dash/types";
import { MessageList } from "../message-list";
import { LiveWork, ScanBar } from "../live";
import { CreditsBadge } from "../credits-badge";
import { GreetingLine } from "../greeting-banner";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { ArrowUp, Square, Cpu, GitBranch, Zap, Plus } from "lucide-react";

const AGENT_ICON = { taco: Cpu, openclaw: GitBranch, hermes: Zap } as const;
const AGENT_BLURB: Record<Lane, string> = {
  taco: "All-rounder. Plans, builds, follows through.",
  openclaw: "Straight shooter. Clear, dependable.",
  hermes: "The fast one. Quick, sharp replies.",
};
const EXAMPLES = [
  "Plan a 3-day trip to Bali under $500",
  "Explain quantum computing simply",
  "Draft a follow-up email to a client",
  "Help me name my coffee brand",
];

export function HomeView() {
  const session = useDash(selectActiveSession);
  const messages = useDash(useShallow(selectActiveMessages));
  const streaming = useDash((s) => s.chat.streaming);
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const { upsertSession, setActiveSession, abortStreaming } = useDash(
    useShallow((s) => ({
      upsertSession: s.upsertSession,
      setActiveSession: s.setActiveSession,
      abortStreaming: s.abortStreaming,
    }))
  );

  const busy = streaming === "streaming" || streaming === "connecting";
  const inChat = !!session && messages.length > 0;
  const lane = session?.lane;

  if (inChat) {
    return (
      <ChatThread
        agentName={lane ? LANE_META[lane].label : "Agent"}
        busy={busy}
        messages={messages}
        onSend={(t) => sendMessage(session!.id, t)}
        onStop={abortStreaming}
        onNew={() => setActiveSession(null)}
      />
    );
  }

  return (
    <Hero
      onStart={(prompt, chosen) => {
        const s = newSession({
          companyId: activeCompanyId,
          title: prompt.slice(0, 56),
        });
        s.lane = chosen;
        s.agentId = chosen === "taco" ? "main" : null;
        upsertSession(s);
        setActiveSession(s.id);
        void sendMessage(s.id, prompt); // dedicated chat — stays here
      }}
    />
  );
}

/* ── Hero: pick ONE agent + big prompt ────────────────────────────── */

function Hero({ onStart }: { onStart: (p: string, a: Lane) => void }) {
  const [agent, setAgent] = useState<Lane | null>(null);
  const [v, setV] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 220) + "px";
  }, [v]);

  const ready = !!agent && !!v.trim();
  function go() {
    if (!ready || !agent) return;
    onStart(v.trim(), agent);
  }

  return (
    <div className="dash-deck-canvas flex h-full flex-col">
      <header className="dash-deck-chrome sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <SidebarTrigger className="-ml-1 rounded-sm" />
        <span className="dash-deck-mono flex size-7 items-center justify-center text-xs">
          A
        </span>
        <span className="text-sm font-semibold tracking-tight">TanpaCoding</span>
        <CreditsBadge />
        <span className="dash-free ml-auto">Free</span>
      </header>

      <div className="flex flex-1 items-center justify-center overflow-y-auto px-6 py-10">
        <div className="w-full max-w-2xl">
          <div className="mb-8 text-center">
            <GreetingLine size="lg" showSub={false} />
            <p className="mt-3 text-[15px] text-muted-foreground">
              What can I help with? Pick one agent, then ask anything.
            </p>
          </div>

          <div className="dash-deck-composer rounded-2xl p-3">
            <textarea
              ref={ref}
              value={v}
              onChange={(e) => setV(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  go();
                }
              }}
              rows={3}
              placeholder="Ask anything — Enter to send, Shift+Enter for newline"
              className="min-h-[84px] w-full resize-none bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-muted-foreground"
            />
            <div className="flex items-end justify-between gap-3 px-1 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="dash-mono-label mr-1">Agent</span>
                {LANES.map((l) => {
                  const I = AGENT_ICON[l];
                  const on = agent === l;
                  return (
                    <button
                      key={l}
                      onClick={() => setAgent(l)}
                      title={AGENT_BLURB[l]}
                      className={cn(
                        "dash-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition",
                        on
                          ? "border-[#4a63d8] bg-[#4a63d8]/10 text-[#4a63d8]"
                          : "border-border text-muted-foreground hover:bg-secondary"
                      )}
                    >
                      <I className="size-3.5" />
                      {LANE_META[l].label}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={go}
                disabled={!ready}
                title={!agent ? "Pick an agent first" : "Start chat"}
                className={cn(
                  "dash-press flex size-9 shrink-0 items-center justify-center rounded-full transition",
                  ready ? "bg-[#191a1d] text-white" : "bg-secondary text-muted-foreground"
                )}
              >
                <ArrowUp className="size-4" />
              </button>
            </div>
          </div>

          <div className="mt-2 px-1 text-[11px] text-muted-foreground">
            {agent ? (
              <>
                Chatting with <b className="text-foreground">{LANE_META[agent].label}</b>.{" "}
                {AGENT_BLURB[agent]}
              </>
            ) : (
              "Choose one agent above to begin. Enter to send."
            )}
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => setV(ex)}
                className="dash-press rounded-full border border-border px-3.5 py-1.5 text-[12.5px] text-muted-foreground hover:bg-secondary"
              >
                {ex}
              </button>
            ))}
          </div>

          <p className="mt-8 text-center text-[11px] text-muted-foreground">
            Need to compare agents, run a team, build with a live preview, or a
            cloud terminal? Those live in the sidebar — all integrated.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Chat thread (dedicated chat, stays here) ─────────────────────── */

function ChatThread({
  agentName,
  busy,
  messages,
  onSend,
  onStop,
  onNew,
}: {
  agentName: string;
  busy: boolean;
  messages: import("@/lib/dash/types").Message[];
  onSend: (t: string) => void;
  onStop: () => void;
  onNew: () => void;
}) {
  const [v, setV] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [v]);
  function go() {
    const t = v.trim();
    if (!t || busy) return;
    setV("");
    onSend(t);
  }
  return (
    <div className="dash-deck-canvas flex h-full flex-col">
      <header className="dash-deck-chrome sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <SidebarTrigger className="-ml-1 rounded-sm" />
        <span className="dash-deck-mono flex size-7 items-center justify-center text-xs">
          A
        </span>
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight">Chat</div>
          <div className="text-[12px] text-muted-foreground">
            with {agentName}
          </div>
        </div>
        {busy && <LiveWork label="thinking" className="ml-2" />}
        <div className="ml-auto flex items-center gap-2">
          <CreditsBadge />
          <button
            onClick={onNew}
            className="dash-press inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-[13px] hover:bg-secondary"
          >
            <Plus className="size-3.5" /> New chat
          </button>
        </div>
      </header>
      {busy && <ScanBar />}

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-6">
          <MessageList messages={messages} />
        </div>
      </div>

      <div className="dash-deck-chrome border-t px-4 py-3">
        <div className="mx-auto max-w-3xl">
          <div className="dash-deck-composer flex items-end gap-2 p-2">
            <textarea
              ref={ref}
              value={v}
              onChange={(e) => setV(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  go();
                }
              }}
              rows={1}
              placeholder={`Message ${agentName}…`}
              className="min-h-[34px] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground"
            />
            {busy ? (
              <button
                onClick={onStop}
                className="dash-press flex size-9 items-center justify-center rounded-full bg-[#191a1d] text-white"
                title="Stop"
              >
                <Square className="size-3.5 fill-current" />
              </button>
            ) : (
              <button
                onClick={go}
                disabled={!v.trim()}
                className={cn(
                  "dash-press flex size-9 items-center justify-center rounded-full transition",
                  v.trim() ? "bg-[#191a1d] text-white" : "bg-secondary text-muted-foreground"
                )}
                title="Send"
              >
                <ArrowUp className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
