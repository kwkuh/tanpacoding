"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  useDash,
  selectActiveSession,
  selectActiveTeamRuns,
} from "@/lib/dash/store";
import { buildRoster } from "@/lib/dash/roster";
import { runTeam } from "@/lib/dash/team";
import { newSession } from "@/lib/dash/utils";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { TeamRun } from "@/lib/dash/types";
import { ArrowUp, Square, Users, GitBranch, Sparkles, Crown, Settings2 } from "lucide-react";
import { LiveWork, ScanBar } from "../live";
import { CreditsBadge } from "../credits-badge";
import { ReactiveEmoji } from "../greeting-banner";
import type { TeamMember } from "@/lib/dash/roster";

const PHASE_LABEL: Record<string, string> = {
  planning: "TACO is planning",
  executing: "Team is executing",
  synthesizing: "TACO is merging",
  done: "Delivered",
  error: "Error",
};

export function TeamView() {
  const session = useDash(selectActiveSession);
  const runs = useDash(useShallow(selectActiveTeamRuns));
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const agents = useDash((s) => s.agents);
  const laneRoles = useDash((s) => s.ui.laneRoles);
  const roster = useMemo(
    () => buildRoster(agents, laneRoles),
    [agents, laneRoles]
  );
  const lead = roster[0];
  const { upsertSession, setActiveSession, setView } = useDash(
    useShallow((s) => ({
      upsertSession: s.upsertSession,
      setActiveSession: s.setActiveSession,
      setView: s.setView,
    }))
  );

  function ensureSession(): string {
    if (session) return session.id;
    const s = newSession({ companyId: activeCompanyId, title: "Team run" });
    upsertSession(s);
    setActiveSession(s.id);
    return s.id;
  }

  const active = runs.some(
    (r) => r.phase !== "done" && r.phase !== "error"
  );

  return (
    <div className="dash-deck-canvas flex h-full flex-col">
      <header className="dash-deck-chrome sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <SidebarTrigger className="-ml-1 rounded-sm" />
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Users className="size-4" />
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">
              Team · {roster.length} agents
            </div>
            <div className="text-[12px] text-muted-foreground">
              {lead?.name} leads · {roster.length - 1} execute · {lead?.name} merges
            </div>
          </div>
        </div>
        {active && <LiveWork label="working" className="mr-1" />}
        <CreditsBadge />
        <span className="dash-free">Always free</span>
      </header>
      {active && <ScanBar />}

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-8">
          <RosterStrip
            roster={roster}
            onManage={() => setView("agents")}
          />
          {runs.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-16 text-center">
              <ReactiveEmoji size={52} label="handshake">🤝</ReactiveEmoji>
              <h1 className="dash-deck-title text-2xl">
                One task. {roster.length} agents. One team.
              </h1>
              <p className="max-w-md text-[15px] leading-relaxed text-muted-foreground">
                {lead?.name} breaks the work down and delegates one part to each
                teammate. They execute in parallel, then {lead?.name} merges
                everything into a single answer. Create an agent and the team
                grows automatically.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {runs.map((r) => (
                <TeamRunBlock key={r.id} run={r} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Composer onSend={(t) => runTeam(ensureSession(), t)} />
    </div>
  );
}

function RosterStrip({
  roster,
  onManage,
}: {
  roster: TeamMember[];
  onManage: () => void;
}) {
  return (
    <div className="mb-6 rounded-[var(--radius)] border border-border p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="dash-mono-label">Team roster</span>
        <button
          onClick={onManage}
          className="dash-press inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground hover:bg-secondary"
        >
          <Settings2 className="size-3" /> Manage agents
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {roster.map((m) => (
          <span
            key={m.id}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px]",
              m.isLead
                ? "border-foreground/25 bg-[oklch(0.984_0.002_270)] font-medium"
                : "border-border"
            )}
            title={`${m.name} — ${m.role}${m.isDefault ? "" : " (custom)"}`}
          >
            {m.isLead ? (
              <Crown className="size-3" />
            ) : m.emoji ? (
              <span>{m.emoji}</span>
            ) : null}
            <span className="font-semibold">{m.name}</span>
            <span className="text-muted-foreground">· {m.role}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function TeamRunBlock({ run }: { run: TeamRun }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="dash-turn flex items-center gap-3 px-4 py-2.5">
        <span className="dash-mono-label shrink-0">Task</span>
        <span className="flex-1 text-sm font-medium">{run.prompt}</span>
        <span
          className={cn(
            "dash-lane-chip",
            run.phase === "done" && "!border-[oklch(0.62_0.15_150_/_0.4)]"
          )}
        >
          {PHASE_LABEL[run.phase] ?? run.phase}
        </span>
      </div>

      {/* 1. Plan */}
      <Step icon={GitBranch} title="TACO — plan & delegate" active={run.phase === "planning"}>
        {run.plan ? (
          <MarkdownRenderer content={run.plan} />
        ) : (
          <LiveWork label="planning" />
        )}
      </Step>

      {/* 2. Execute */}
      {run.subtasks.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {run.subtasks.map((s) => (
            <div key={s.id} className="dash-lane flex flex-col" data-lane={s.owner}>
              <div className="dash-lane-head flex items-center gap-2 px-3 py-2">
                <span className="dash-led" data-state={s.status} />
                <span className="dash-lane-badge">{s.ownerName}</span>
                {s.role && (
                  <span className="text-[11px] text-muted-foreground">
                    {s.role}
                  </span>
                )}
                <span className="dash-mono-label ml-auto">
                  {s.status === "done" ? "done" : "executing"}
                </span>
              </div>
              <div className="p-3">
                <div className="dash-mono-label mb-1.5">{s.title}</div>
                <div className="dash-lane-msg">
                  {s.content ? (
                    <MarkdownRenderer content={s.content} />
                  ) : (
                    <LiveWork label="working" />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. Synthesis */}
      {(run.synthesis || run.phase === "synthesizing" || run.phase === "done") && (
        <Step
          icon={Sparkles}
          title="TACO — final answer"
          active={run.phase === "synthesizing"}
          highlight
        >
          {run.synthesis ? (
            <MarkdownRenderer content={run.synthesis} />
          ) : (
            <LiveWork label="merging" />
          )}
        </Step>
      )}

      {run.error && (
        <div className="text-sm text-destructive">{run.error}</div>
      )}
    </div>
  );
}

function Step({
  icon: Icon,
  title,
  active,
  highlight,
  children,
}: {
  icon: typeof Users;
  title: string;
  active?: boolean;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius)] border p-4",
        highlight ? "border-foreground/20 bg-[oklch(0.984_0.002_270)]" : "border-border"
      )}
    >
      <div className="mb-2 flex items-center gap-2">
        <Icon className={cn("size-4", active && "dash-streaming")} />
        <span className="text-[13px] font-semibold">{title}</span>
      </div>
      <div className="dash-lane-msg pl-6">{children}</div>
    </div>
  );
}

function Composer({ onSend }: { onSend: (t: string) => void }) {
  const [v, setV] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const streaming = useDash((s) => s.chat.streaming);
  const abort = useDash((s) => s.abortStreaming);
  const busy = streaming === "streaming" || streaming === "connecting";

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
            placeholder="Give the team a task — they'll plan, split, and deliver…"
            className="min-h-[34px] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          {busy ? (
            <button
              onClick={abort}
              className="dash-press dash-deck-mono flex size-9 items-center justify-center"
              title="Stop"
            >
              <Square className="size-3.5 fill-current" />
            </button>
          ) : (
            <button
              onClick={go}
              disabled={!v.trim()}
              className={cn(
                "dash-press flex size-9 items-center justify-center rounded-md transition",
                v.trim() ? "dash-deck-mono" : "bg-secondary text-muted-foreground"
              )}
              title="Run team"
            >
              <ArrowUp className="size-4" />
            </button>
          )}
        </div>
        <div className="dash-mono-label mt-1.5 px-1">
          The lead delegates to every teammate, then merges. Enter to run.
        </div>
      </div>
    </div>
  );
}
