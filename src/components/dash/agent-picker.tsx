"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Bot, Search, Sparkles, Code, BookOpen, PenLine, Palette } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDash, selectCompanyAgents } from "@/lib/dash/store";
import { newSession } from "@/lib/dash/utils";
import type { Agent } from "@/lib/dash/types";

const SPECIALTY_ICONS: Record<string, typeof Bot> = {
  general: Sparkles,
  coding: Code,
  research: BookOpen,
  writing: PenLine,
  design: Palette,
};

export function AgentPicker() {
  const open = useDash((s) => s.ui.agentPickerOpen);
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const agents = useDash(useShallow((s) => selectCompanyAgents(s, activeCompanyId)));
  const company = useDash((s) => (activeCompanyId ? s.companies[activeCompanyId] : null));
  const activeSessionId = useDash((s) => s.ui.activeSessionId);

  const { openAgentPicker, upsertSession, setActiveSession, sessions } = useDash(
    useShallow((s) => ({
      openAgentPicker: s.openAgentPicker,
      upsertSession: s.upsertSession,
      setActiveSession: s.setActiveSession,
      sessions: s.sessions,
    }))
  );

  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.specialty.toLowerCase().includes(q)
    );
  }, [agents, query]);

  function chooseAgent(agent: Agent) {
    const current = activeSessionId ? sessions[activeSessionId] : null;
    if (current && (current.agentId === null || current.agentId === undefined)) {
      // attach to current empty session
      upsertSession({
        ...current,
        agentId: agent.id,
        companyId: agent.companyId,
        model: company?.model,
        title: current.title === "New chat" ? `Chat with ${agent.name}` : current.title,
        updatedAt: Date.now(),
      });
    } else {
      // create new session for this agent
      const s = newSession({
        agentId: agent.id,
        companyId: agent.companyId,
        model: company?.model,
        title: `Chat with ${agent.name}`,
      });
      upsertSession(s);
      setActiveSession(s.id);
    }
    openAgentPicker(false);
  }

  return (
    <Dialog open={open} onOpenChange={openAgentPicker}>
      <DialogContent className="dash-deck dash-deck-overlay max-w-3xl gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0">
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Bot className="size-4" /> Discover agents
          </DialogTitle>
          <DialogDescription>
            {company
              ? `${agents.length} agents in ${company.name}.`
              : "Pick an agent to start chatting."}
          </DialogDescription>
        </DialogHeader>

        <div className="border-b px-5 py-3">
          <div className="relative">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search agents by name, description, or specialty…"
              className="pl-9"
            />
          </div>
        </div>

        <div className="max-h-[60vh] overflow-y-auto px-5 py-4">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center text-muted-foreground">
              <Bot className="size-10 opacity-40" />
              <div className="text-sm">
                {agents.length === 0
                  ? "No agents in this workspace yet. Create one from the admin panel."
                  : "No agents match that search."}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filtered.map((a) => {
                const Icon = SPECIALTY_ICONS[a.specialty] ?? Bot;
                return (
                  <button
                    key={a.id}
                    onClick={() => chooseAgent(a)}
                    className={cn(
                      "dash-tile group flex items-start gap-3 p-3.5 text-left",
                      "focus:outline-none focus:ring-2 focus:ring-ring"
                    )}
                  >
                    <div className="dash-avatar flex size-10 shrink-0 items-center justify-center rounded-xl">
                      {a.avatar && !a.avatar.startsWith("emoji:") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.avatar} alt={a.name} className="size-full rounded-xl object-cover" />
                      ) : a.avatar?.startsWith("emoji:") ? (
                        <span className="text-base">{a.avatar.slice(6)}</span>
                      ) : (
                        <Icon className="size-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold tracking-tight">{a.name}</span>
                        <span className="rounded-full border border-border bg-muted px-1.5 py-0.5 text-[9.5px] uppercase tracking-wider text-muted-foreground">
                          {a.specialty}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {a.description || "No description."}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t bg-muted/30 px-5 py-3 text-xs text-muted-foreground">
          <span>↵ to select · Esc to close</span>
          <Button size="sm" variant="ghost" onClick={() => openAgentPicker(false)}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
