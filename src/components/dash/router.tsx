"use client";

import { useDash } from "@/lib/dash/store";
import { Deck } from "./deck";
import { HomeView } from "./views/home-view";
import { WorkspaceView } from "./views/workspace-view";
import { TeamView } from "./views/team-view";
import { TerminalView } from "./views/terminal-view";
import { HistoryView } from "./views/history-view";
import { AgentsView } from "./views/agents-view";
import { ChannelsView } from "./views/channels-view";
import { BillingView } from "./views/billing-view";
import { ProfileView } from "./views/profile-view";
import { SettingsView } from "./views/settings-view";

export function DeckRouter() {
  const view = useDash((s) => s.ui.view);
  const hydrated = useDash((s) => s.hydrated);

  if (!hydrated) {
    return (
      <div className="flex h-full items-center justify-center">
        <span className="dash-mono-label animate-pulse">Loading workspace…</span>
      </div>
    );
  }

  switch (view) {
    case "home":
      return <HomeView />;
    case "workspace":
      return <WorkspaceView />;
    case "team":
      return <TeamView />;
    case "terminal":
      return <TerminalView />;
    case "history":
      return <HistoryView />;
    case "agents":
      return <AgentsView />;
    case "channels":
      return <ChannelsView />;
    case "billing":
      return <BillingView />;
    case "profile":
      return <ProfileView />;
    case "settings":
      return <SettingsView />;
    default:
      return <Deck />;
  }
}
