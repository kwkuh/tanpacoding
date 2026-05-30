"use client";

import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useDash, selectActiveSession, selectActiveMessages } from "@/lib/dash/store";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Bot, Sliders, Sparkles } from "lucide-react";
import { MessageList } from "./message-list";
import { Composer } from "./composer";
import { EmptyState } from "./empty-state";
import { AgentDrawer } from "./agent-drawer";
import { newSession } from "@/lib/dash/utils";

export function ChatPanel() {
  const session = useDash(selectActiveSession);
  const messages = useDash(useShallow(selectActiveMessages));
  const hydrated = useDash((s) => s.hydrated);
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const { upsertSession, setActiveSession, openAgentPicker } = useDash(
    useShallow((s) => ({
      upsertSession: s.upsertSession,
      setActiveSession: s.setActiveSession,
      openAgentPicker: s.openAgentPicker,
    }))
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (!hydrated) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        Loading workspace…
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex h-full flex-col">
        <Header onAgents={() => openAgentPicker(true)} title="TanpaCoding" />
        <EmptyState
          onNewChat={() => {
            const s = newSession({ companyId: activeCompanyId });
            upsertSession(s);
            setActiveSession(s.id);
          }}
          onPickAgent={() => openAgentPicker(true)}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <Header
        onAgents={() => openAgentPicker(true)}
        onTune={() => setDrawerOpen(true)}
        title={session.title}
        subtitle={session.model}
      />
      <MessageList messages={messages} />
      <Composer sessionId={session.id} />
      <AgentDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}

function Header({
  onAgents,
  onTune,
  title,
  subtitle,
}: {
  onAgents: () => void;
  onTune?: () => void;
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="dash-chrome sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <SidebarTrigger className="-ml-1 rounded-lg" />
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Sparkles className="size-4 text-primary" />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold tracking-tight">{title}</div>
          {subtitle && (
            <div className="truncate text-[10.5px] uppercase tracking-wider text-muted-foreground">
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={onAgents}
        className="dash-press gap-1.5 rounded-lg"
      >
        <Bot className="size-3.5" /> Agents
      </Button>
      {onTune && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onTune}
          title="Session settings"
          className="dash-press rounded-lg"
        >
          <Sliders className="size-4" />
        </Button>
      )}
    </header>
  );
}
