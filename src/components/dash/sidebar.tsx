"use client";

import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  Boxes,
  Home,
  Terminal,
  Columns3,
  Users,
  Clock,
  Bot,
  CreditCard,
  Coins,
  Settings,
  LogOut,
  Plus,
  UserRound,
  MessageCircle,
  Sun,
  Moon,
} from "lucide-react";
import {
  toggleTheme,
  resolvedIsDark,
  watchSystemTheme,
} from "@/lib/dash/theme";
import { cn } from "@/lib/utils";
import { useDash } from "@/lib/dash/store";
import { newSession } from "@/lib/dash/utils";
import type { DeckView } from "@/lib/dash/types";
import { SelfCoinAvatar, useDashUser } from "./coin-avatar";

const PRIMARY: { id: DeckView; label: string; icon: typeof Bot; hint: string }[] = [
  { id: "home", label: "Home", icon: Home, hint: "Pick one agent, ask anything" },
  { id: "workspace", label: "Workspace", icon: Boxes, hint: "Build & generate anything" },
  { id: "compare", label: "Compare", icon: Columns3, hint: "3 agents, side by side" },
  { id: "team", label: "Team", icon: Users, hint: "3 agents, one team" },
  { id: "terminal", label: "Cloud Terminal", icon: Terminal, hint: "Watch the agent run ops" },
  { id: "history", label: "History", icon: Clock, hint: "Past runs" },
  { id: "agents", label: "Agents", icon: Bot, hint: "Your agents" },
  { id: "channels", label: "Channels", icon: MessageCircle, hint: "WhatsApp & Telegram" },
  { id: "billing", label: "Billing", icon: CreditCard, hint: "Plan & usage" },
];

export function DashSidebar() {
  const view = useDash((s) => s.ui.view);
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const { setView, upsertSession, setActiveSession } = useDash(
    useShallow((s) => ({
      setView: s.setView,
      upsertSession: s.upsertSession,
      setActiveSession: s.setActiveSession,
    }))
  );

  function newRun() {
    const s = newSession({ companyId: activeCompanyId, title: "New run" });
    upsertSession(s);
    setActiveSession(s.id);
    setView("workspace");
  }

  return (
    <Sidebar collapsible="offcanvas" className="border-r border-border">
      <SidebarHeader className="border-b border-border">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="dash-deck-mono flex size-7 items-center justify-center text-[13px]">
            A
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">TanpaCoding</div>
            <div className="text-[11px] text-muted-foreground">
              Super-agent cloud
            </div>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="px-1.5 py-2">
        <Button
          onClick={newRun}
          className="dash-press mx-1 mb-2 h-9 justify-start gap-2 rounded-lg"
        >
          <Plus className="size-4" /> New run
        </Button>

        <SidebarMenu>
          {PRIMARY.map(({ id, label, icon: Icon, hint }) => (
            <SidebarMenuItem key={id}>
              <SidebarMenuButton
                onClick={() => setView(id)}
                isActive={view === id}
                className={cn(
                  "h-auto flex-col items-start gap-0.5 rounded-lg py-2",
                  view === id && "dash-deck-active"
                )}
              >
                <span className="flex items-center gap-2 text-sm">
                  <Icon className="size-4" /> {label}
                </span>
                <span className="pl-6 text-[11px] text-muted-foreground">
                  {hint}
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="shrink-0 border-t border-border">
        <UserChip onClick={() => setView("profile")} />
        <CreditsPill onClick={() => setView("billing")} />
        {/* Compact action row — keeps every action but stays short so it
            never covers the menu on small / mobile viewports. */}
        <div className="mx-1 flex items-center gap-1">
          <button
            onClick={() => setView("profile")}
            title="Profile"
            className={cn(
              "dash-press flex h-9 flex-1 items-center justify-center rounded-lg border border-border hover:bg-secondary",
              view === "profile" && "dash-deck-active"
            )}
          >
            <UserRound className="size-4" />
          </button>
          <button
            onClick={() => setView("settings")}
            title="Settings"
            className={cn(
              "dash-press flex h-9 flex-1 items-center justify-center rounded-lg border border-border hover:bg-secondary",
              view === "settings" && "dash-deck-active"
            )}
          >
            <Settings className="size-4" />
          </button>
          <ThemeToggle />
          <a
            href="/login"
            title="Log out"
            className="dash-press flex h-9 flex-1 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-secondary hover:text-destructive"
          >
            <LogOut className="size-4" />
          </a>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(resolvedIsDark());
    return watchSystemTheme();
  }, []);
  return (
    <button
      onClick={() => {
        toggleTheme();
        setDark(resolvedIsDark());
      }}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="dash-press flex h-9 flex-1 items-center justify-center rounded-lg border border-border hover:bg-secondary"
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

function UserChip({ onClick }: { onClick: () => void }) {
  const { user, authed } = useDashUser();
  if (!authed) return null;
  return (
    <button
      onClick={onClick}
      className="dash-press mx-1 mb-1.5 flex items-center gap-2.5 rounded-lg border border-border px-2.5 py-2 text-left hover:bg-secondary"
    >
      <SelfCoinAvatar size={30} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[12.5px] font-semibold">
          {user?.name || "Your account"}
        </span>
        <span className="block truncate text-[11px] capitalize text-muted-foreground">
          {user?.plan || "free"} plan
        </span>
      </span>
    </button>
  );
}

function CreditsPill({ onClick }: { onClick: () => void }) {
  const [bal, setBal] = useState<number | null>(null);
  const [auth, setAuth] = useState(true);
  useEffect(() => {
    let off = false;
    const load = async () => {
      try {
        const r = await fetch("/api/credits", { cache: "no-store" });
        if (off) return;
        if (r.status === 401) { setAuth(false); return; }
        if (!r.ok) return;
        const j = await r.json();
        setBal(typeof j.balance === "number" ? j.balance : null);
      } catch {}
    };
    load();
    const t = setInterval(load, 30000);
    return () => { off = true; clearInterval(t); };
  }, []);
  if (!auth) return null;
  return (
    <button
      onClick={onClick}
      className="dash-press mx-1 mb-1.5 flex items-center justify-between rounded-lg border border-border px-3 py-2 text-left hover:bg-secondary"
    >
      <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Coins className="size-3.5" /> Credits
      </span>
      <span className="text-[13px] font-semibold tabular-nums">
        {bal === null ? "—" : bal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
      </span>
    </button>
  );
}
