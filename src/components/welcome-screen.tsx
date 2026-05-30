"use client";

import React from "react";
import Link from "next/link";
import {
  Sparkles, Plus, Bot, ArrowRight, Zap, MessageCircle,
  Settings as SettingsIcon, Rocket, Code, BookOpen, Briefcase,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { isEmojiAvatar } from "@/lib/avatar";
import { cn } from "@/lib/utils";

type Action = {
  type: "agent" | "team";
  id: string;
};

interface WelcomeScreenProps {
  /** Set ketika user mau pilih chat target dari list. */
  onSelectTarget?: (action: Action) => void;
  /** Set ketika user mau create agent baru. */
  onCreateAgent?: () => void;
  /** Set ketika user mau create company baru. */
  onCreateCompany?: () => void;
  /** Subscription plan (free / pro / enterprise) untuk show CTA upgrade. */
  subscriptionPlan?: string;
  /** User name (greeting). */
  userName?: string;
}

const SUGGESTED_PROMPTS = [
  { icon: Code, label: "Help me debug code", prompt: "Help me debug this code:\n\n```\n\n```" },
  { icon: BookOpen, label: "Summarize an article", prompt: "Summarize this article in 3 bullet points:\n\n" },
  { icon: Briefcase, label: "Draft an email", prompt: "Draft a professional email to follow up on:" },
  { icon: Sparkles, label: "Brainstorm ideas", prompt: "Brainstorm 5 creative ideas for:" },
];

const TEMPLATE_AGENTS = [
  { name: "Code Reviewer", emoji: "👨‍💻", desc: "Reviews PRs, finds bugs, suggests improvements" },
  { name: "Research Assistant", emoji: "🔬", desc: "Searches, summarizes, and synthesizes info" },
  { name: "Sales Coach", emoji: "💼", desc: "Drafts outreach, handles objections, closes deals" },
  { name: "Customer Support", emoji: "🎧", desc: "Answers tickets 24/7, escalates when needed" },
];

export function WelcomeScreen({
  onSelectTarget,
  onCreateAgent,
  onCreateCompany,
  subscriptionPlan = "free",
  userName,
}: WelcomeScreenProps) {
  const { state } = useStore();
  const activeCompany = state.companies.find(c => c.id === state.activeCompanyId);
  const companyAgents = state.agents.filter(a => a.companyId === state.activeCompanyId);
  const companyTeams = state.teams.filter(t => t.companyId === state.activeCompanyId);
  const recentConversations = state.conversations
    .filter(c => c.companyId === state.activeCompanyId)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 4);

  const greeting = userName
    ? `Welcome back, ${userName.split(" ")[0]}`
    : "Welcome to TanpaCoding";
  const isFree = subscriptionPlan === "free";

  return (
    <div className="relative h-full overflow-y-auto bg-background">
      {/* Sidebar trigger top-left */}
      <div className="sticky top-0 z-10 flex h-12 items-center border-b bg-background/80 px-4 backdrop-blur-md">
        <SidebarTrigger className="h-8 w-8" />
        <div className="ml-2 text-sm font-semibold text-muted-foreground">TanpaCoding</div>
      </div>

      <div className="mx-auto max-w-4xl px-6 pb-16 pt-12">
        {/* Hero */}
        <div className="mb-10 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff5a36] to-[#ff8c5a] shadow-lg">
            <Bot className="h-9 w-9 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{greeting}</h1>
          <p className="mt-3 max-w-xl mx-auto text-muted-foreground">
            Your agent teammates that grow with you. Pick an agent below, or get started with a quick action.
          </p>
        </div>

        {/* Upgrade banner — only free */}
        {isFree && (
          <Link
            href="/pricing"
            className="mb-8 flex items-center justify-between gap-4 rounded-xl border border-[#ff5a36]/30 bg-gradient-to-r from-[#ff5a36]/10 via-[#ff5a36]/5 to-transparent p-4 transition hover:border-[#ff5a36]/60 hover:from-[#ff5a36]/20"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#ff5a36]/20">
                <Sparkles className="h-5 w-5 text-[#ff5a36]" />
              </div>
              <div>
                <div className="font-bold">Unlock 5 agents + GPT-4o</div>
                <div className="text-sm text-muted-foreground">Upgrade to Pro for $19/month, cancel anytime.</div>
              </div>
            </div>
            <div className="hidden items-center gap-1 text-sm font-semibold text-[#ff5a36] md:flex">
              See plans <ArrowRight className="h-4 w-4" />
            </div>
          </Link>
        )}

        {/* Active agents */}
        {companyAgents.length > 0 && (
          <section className="mb-10">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Your agents</h2>
              {onCreateAgent && (
                <button
                  onClick={onCreateAgent}
                  className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <Plus className="h-3.5 w-3.5" /> New agent
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {companyAgents.slice(0, 6).map((agent) => (
                <button
                  key={agent.id}
                  onClick={() => onSelectTarget?.({ type: "agent", id: agent.id })}
                  className="group flex items-center gap-3 rounded-xl border bg-card p-3 text-left transition hover:border-foreground/20 hover:bg-accent"
                >
                  {isEmojiAvatar(agent.avatar) ? (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-lg">{agent.avatar}</span>
                  ) : agent.avatar?.startsWith("data:") || agent.avatar?.startsWith("http") ? (
                    <img src={agent.avatar} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-semibold">
                      {agent.name?.[0]?.toUpperCase() || "A"}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{agent.name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {agent.description || agent.specialty || "AI agent"}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 opacity-0 transition group-hover:opacity-60" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Quick start templates — kalau belum ada agent */}
        {companyAgents.length === 0 && (
          <section className="mb-10">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
              <Zap className="h-4 w-4 text-[#ff5a36]" />
              Quick start with a template
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {TEMPLATE_AGENTS.map((t, i) => (
                <button
                  key={i}
                  onClick={onCreateAgent}
                  className="group flex items-start gap-3 rounded-xl border bg-card p-4 text-left transition hover:border-[#ff5a36]/40 hover:bg-accent"
                >
                  <span className="text-3xl">{t.emoji}</span>
                  <div className="flex-1">
                    <div className="font-semibold">{t.name}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{t.desc}</div>
                  </div>
                  <Plus className="mt-1 h-4 w-4 shrink-0 opacity-0 transition group-hover:opacity-60" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Suggested prompts */}
        <section className="mb-10">
          <div className="mb-3 text-sm font-bold uppercase tracking-wider text-muted-foreground">
            Suggested prompts
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {SUGGESTED_PROMPTS.map((p, i) => {
              const Icon = p.icon;
              return (
                <button
                  key={i}
                  onClick={() => {
                    // Pre-fill compose box via global event
                    if (companyAgents[0]) {
                      onSelectTarget?.({ type: "agent", id: companyAgents[0].id });
                      try { sessionStorage.setItem("taco_pending_prompt", p.prompt); } catch {}
                    }
                  }}
                  className="group flex items-center gap-3 rounded-xl border bg-card/50 px-4 py-3 text-left transition hover:border-foreground/20 hover:bg-accent"
                >
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="text-sm">{p.label}</span>
                  <ArrowRight className="ml-auto h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:opacity-50" />
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent conversations */}
        {recentConversations.length > 0 && (
          <section className="mb-10">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
              <MessageCircle className="h-4 w-4" />
              Recent threads
            </div>
            <div className="space-y-1.5">
              {recentConversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => {
                    if (conv.targetType && conv.targetId) {
                      onSelectTarget?.({ type: conv.targetType as "agent" | "team", id: conv.targetId });
                    }
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition hover:bg-accent"
                >
                  <span className="truncate text-sm">{conv.title || "Untitled conversation"}</span>
                  <span className="ml-3 text-xs text-muted-foreground shrink-0">
                    {conv.updatedAt ? new Date(conv.updatedAt).toLocaleDateString() : ""}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Footer quick links */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          <Link href="/pricing" className="rounded-md border px-3 py-1.5 hover:bg-accent">
            Compare plans
          </Link>
          <Link href="/?view=settings" className="rounded-md border px-3 py-1.5 hover:bg-accent">
            <SettingsIcon className="mr-1 inline h-3 w-3" /> Settings
          </Link>
          <Link href="/community" className="rounded-md border px-3 py-1.5 hover:bg-accent">
            Community
          </Link>
        </div>
      </div>
    </div>
  );
}
