"use client";

import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useDash, selectActiveSession, selectActiveTurns, DEFAULT_LANES_ENABLED } from "@/lib/dash/store";
import { fanOut } from "@/lib/dash/triad";
import { newSession } from "@/lib/dash/utils";
import { LiveWork, ScanBar } from "./live";
import { CreditsBadge } from "./credits-badge";
import { LANES, LANE_META, type Lane, type Turn } from "@/lib/dash/types";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  ArrowUp,
  Square,
  Copy,
  Check,
  RotateCcw,
  Zap,
  Sparkles,
} from "lucide-react";

export function Deck() {
  const session = useDash(selectActiveSession);
  const turns = useDash(useShallow(selectActiveTurns));
  const hydrated = useDash((s) => s.hydrated);
  const streaming = useDash((s) => s.chat.streaming);
  const live = streaming === "streaming" || streaming === "connecting";
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const { upsertSession, setActiveSession } = useDash(
    useShallow((s) => ({
      upsertSession: s.upsertSession,
      setActiveSession: s.setActiveSession,
    }))
  );

  if (!hydrated) {
    return (
      <div className="flex h-full items-center justify-center">
        <span className="dash-mono-label animate-pulse">Loading workspace…</span>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex h-full flex-col">
        <DeckHeader title="ANTON.BOT" />
        <DeckHero
          onStart={() => {
            const s = newSession({ companyId: activeCompanyId, title: "New run" });
            upsertSession(s);
            setActiveSession(s.id);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <DeckHeader title={session.title || "RUN"} live={live} />
      <LaneToggles />
      <TurnStream turns={turns} />
      <CommandBar sessionId={session.id} />
    </div>
  );
}

/* ── Header ───────────────────────────────────────────────────────── */

function DeckHeader({ title, live }: { title: string; live?: boolean }) {
  return (
    <>
      <header className="dash-deck-chrome sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <SidebarTrigger className="-ml-1 rounded-sm" />
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="dash-deck-mono flex size-7 items-center justify-center text-xs">
            ▲
          </span>
          <div className="min-w-0 leading-none">
            <div className="truncate text-sm font-extrabold tracking-tight">
              {title}
            </div>
            <div className="dash-mono-label mt-1">TACO · OpenClaw · Hermes</div>
          </div>
        </div>
        {live && <LiveWork label="streaming" className="mr-1" />}
        <CreditsBadge />
        <span className="dash-free">ALL FREE</span>
      </header>
      {live && <ScanBar />}
    </>
  );
}

/* ── Lane toggles ─────────────────────────────────────────────────── */

function LaneToggles() {
  const enabled = useDash((s) => s.ui.lanesEnabled) ?? DEFAULT_LANES_ENABLED;
  const toggleLane = useDash((s) => s.toggleLane);
  return (
    <div className="dash-deck-chrome flex items-center gap-2 border-b px-4 py-2">
      <span className="dash-mono-label mr-1">Agents</span>
      {LANES.map((l) => (
        <button
          key={l}
          onClick={() => toggleLane(l)}
          data-lane={l}
          className={cn(
            "dash-lane-chip dash-press transition-opacity",
            !enabled[l] && "opacity-30 grayscale"
          )}
          title={`${enabled[l] ? "Disable" : "Enable"} ${LANE_META[l].label}`}
        >
          {LANE_META[l].label}
        </button>
      ))}
      <span className="dash-mono-label ml-auto">
        {Object.values(enabled).filter(Boolean).length} answering in parallel
      </span>
    </div>
  );
}

/* ── Turn stream ──────────────────────────────────────────────────── */

function TurnStream({ turns }: { turns: Turn[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const streaming = useDash((s) => s.chat.streaming);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, streaming]);

  if (turns.length === 0) {
    return (
      <div className="dash-deck-canvas relative flex flex-1 flex-col items-center justify-center gap-3">
        <Sparkles className="size-7 text-[var(--lane-taco)]" />
        <p className="dash-mono-label">Ask once. Compare three answers side by side.</p>
      </div>
    );
  }

  return (
    <div className="dash-deck-canvas relative flex-1 overflow-y-auto">
      <div className="relative z-10 mx-auto flex max-w-[1400px] flex-col gap-6 p-4">
        {turns.map((t) => (
          <TurnBlock key={t.id} turn={t} />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

function TurnBlock({ turn }: { turn: Turn }) {
  const enabled = useDash((s) => s.ui.lanesEnabled) ?? DEFAULT_LANES_ENABLED;
  const lanes = LANES.filter((l) => enabled[l]);
  return (
    <div className="flex flex-col gap-3">
      <div className="dash-turn flex items-center gap-3 px-4 py-2.5">
        <span className="dash-mono-label shrink-0">REQUEST</span>
        <span className="truncate text-sm font-semibold">{turn.prompt}</span>
      </div>
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${lanes.length}, minmax(0, 1fr))` }}
      >
        {lanes.map((l) => (
          <LaneColumn key={l} lane={l} turn={turn} />
        ))}
      </div>
    </div>
  );
}

/* ── Lane column ──────────────────────────────────────────────────── */

function LaneColumn({ lane, turn }: { lane: Lane; turn: Turn }) {
  const st = turn.lanes[lane];
  const meta = LANE_META[lane];
  const [copied, setCopied] = useState(false);

  const elapsed =
    st.startedAt && st.finishedAt
      ? ((st.finishedAt - st.startedAt) / 1000).toFixed(1) + "s"
      : st.status === "streaming"
        ? "…"
        : "";

  async function copy() {
    await navigator.clipboard.writeText(st.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }

  return (
    <div className="dash-lane flex min-h-[160px] flex-col" data-lane={lane}>
      <div className="dash-lane-head flex items-center gap-2 px-3 py-2">
        <span className="dash-led" data-state={st.status} />
        <span className="dash-lane-badge">{meta.label}</span>
        <span className="dash-mono-label ml-1 normal-case opacity-70">
          {meta.tagline}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {elapsed && (
            <span className="dash-mono-label flex items-center gap-1">
              <Zap className="size-3" />
              {elapsed}
            </span>
          )}
          <button
            onClick={copy}
            className="dash-press text-muted-foreground hover:text-foreground"
            title="Copy"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        <div className="dash-lane-msg px-3 py-2.5">
          {st.status === "error" ? (
            <span className="text-xs text-destructive">{st.error}</span>
          ) : st.content ? (
            <div
              className={cn(
                "text-[13px] leading-relaxed",
                st.status === "streaming" && "dash-cursor"
              )}
            >
              <MarkdownRenderer content={st.content} />
            </div>
          ) : st.status === "streaming" ? (
            <LiveWork label="thinking" />
          ) : (
            <span className="dash-mono-label">Ready</span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Command bar ──────────────────────────────────────────────────── */

function CommandBar({ sessionId }: { sessionId: string }) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const streaming = useDash((s) => s.chat.streaming);
  const abortStreaming = useDash((s) => s.abortStreaming);
  const caps = useDash((s) => s.ui.capabilities) ?? { web: true, code: true, plan: true };
  const toggleCapability = useDash((s) => s.toggleCapability);
  const busy = streaming === "streaming" || streaming === "connecting";

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [value]);

  function send() {
    const t = value.trim();
    if (!t || busy) return;
    setValue("");
    void fanOut(sessionId, t);
  }

  return (
    <div className="dash-deck-chrome border-t px-4 py-3">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-2 flex items-center gap-2">
          <span className="dash-mono-label">Abilities</span>
          {([
            ["plan", "Plan"],
            ["web", "Web + tools"],
            ["code", "Run code"],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => toggleCapability(k)}
              data-on={caps[k] ? "1" : "0"}
              className="dash-cap dash-press"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="dash-deck-composer flex items-end gap-2 p-2">
          <span className="dash-mono-label shrink-0 self-center pl-2">›</span>
          <textarea
            ref={ref}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Type one request — fan it out to all three agents…"
            className="min-h-[34px] flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          {busy ? (
            <button
              onClick={abortStreaming}
              className="dash-press dash-deck-mono flex size-9 shrink-0 items-center justify-center"
              title="Abort all lanes"
            >
              <Square className="size-3.5 fill-current" />
            </button>
          ) : (
            <button
              onClick={send}
              disabled={!value.trim()}
              className={cn(
                "dash-press flex size-9 shrink-0 items-center justify-center rounded-sm transition",
                value.trim()
                  ? "dash-deck-mono"
                  : "bg-muted text-muted-foreground"
              )}
              title="Fan out (Enter)"
            >
              <ArrowUp className="size-4" />
            </button>
          )}
        </div>
        <div className="dash-mono-label mt-1.5 px-2">
          Press Enter to ask all three · Shift+Enter for a new line
        </div>
      </div>
    </div>
  );
}

/* ── Hero (no session) ────────────────────────────────────────────── */

function DeckHero({ onStart }: { onStart: () => void }) {
  return (
    <div className="dash-deck-canvas relative flex flex-1 flex-col items-center justify-center gap-8 px-6">
      <div className="relative z-10 flex max-w-2xl flex-col items-center gap-6 text-center">
        <span className="dash-free">Three agents · always free</span>
        <h1 className="dash-deck-title text-[2.6rem] sm:text-[3.4rem]">
          One request.
          <br />
          Three agents working in parallel.
        </h1>
        <p className="max-w-xl text-[17px] leading-relaxed text-muted-foreground">
          TACO, OpenClaw, and Hermes don&rsquo;t just answer — they research,
          plan, run tools, and act. Watch all three work the same task side by
          side, then keep the one you trust.
        </p>
        <div className="flex items-center gap-2">
          {LANES.map((l) => (
            <span key={l} data-lane={l} className="dash-lane-chip">
              {LANE_META[l].label}
            </span>
          ))}
        </div>
        <button
          onClick={onStart}
          className="dash-press dash-deck-mono mt-1 flex items-center gap-2 px-6 py-2.5 text-[15px] font-medium"
        >
          Start a workspace
        </button>
      </div>
    </div>
  );
}
