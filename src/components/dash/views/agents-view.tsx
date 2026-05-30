"use client";

import { useCallback, useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { PageShell } from "./page-shell";
import {
  LANES, LANE_META, TIER_SPECS, ROLE_PRESETS, DEFAULT_LANE_ROLES,
  type Agent, type ServerTier, type ServerRegion, type ServerSpec, type Lane,
} from "@/lib/dash/types";
import { useDash, selectAgentList } from "@/lib/dash/store";
import { newId } from "@/lib/dash/utils";
import { loadRemoteAgents, deleteAgentRemote } from "@/lib/dash/agents-sync";
import { canCreateAgent, policyFor } from "@/lib/dash/plan";
import { useDashUser } from "../coin-avatar";
import { toast } from "../toast";
import {
  Cpu, GitBranch, Zap, Check, Moon, Sun, Loader2, RefreshCw,
  Plus, Pencil, Trash2, X, Bot, Server, Wand2, Crown, Users, Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SPECIALTIES = ["general", "coding", "research", "writing", "design"];
// Capability tiers — the underlying model/LLM is intentionally hidden.
const MODELS = [
  { id: "", label: "Default" },
  { id: "openclaw/main", label: "Balanced" },
  { id: "openclaw/default", label: "Standard" },
  { id: "Hermes-4-405B", label: "Fast" },
];
const TIERS: ServerTier[] = ["nano", "standard", "performance", "gpu"];
const REGIONS: { id: ServerRegion; label: string }[] = [
  { id: "sg", label: "Singapore" },
  { id: "us", label: "US" },
  { id: "eu", label: "EU" },
  { id: "id", label: "Indonesia" },
];
const PROVISION_DOT: Record<string, string> = {
  ready: "bg-[oklch(0.62_0.15_150)]",
  provisioning: "bg-[#4a63d8] animate-pulse",
  error: "bg-destructive",
  none: "bg-[oklch(0.78_0.004_270)]",
};

function defaultServer(): Agent["server"] {
  return { ...TIER_SPECS.standard, region: "sg", idleSleepMin: 15 };
}
function blankAgent(companyId: string): Agent {
  return {
    id: newId("ag"),
    companyId,
    name: "",
    description: "",
    specialty: "general",
    systemPrompt: "",
    model: "",
    role: "Specialist",
    teamEnabled: true,
    custom: true,
    profile: {
      temperature: 0.7,
      maxTokens: 2048,
      tools: { web: true, code: true, files: true, vision: false },
    },
    server: defaultServer(),
    provisionState: "none",
    createdAt: Date.now(),
  };
}

const AUTO_NAMES = ["Atlas", "Nova", "Orion", "Vega", "Juno", "Echo", "Sol"];

function CustomAgents() {
  const agents = useDash(useShallow(selectAgentList));
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const { addAgent, updateAgent, removeAgent, setView } = useDash(
    useShallow((s) => ({
      addAgent: s.addAgent,
      updateAgent: s.updateAgent,
      removeAgent: s.removeAgent,
      setView: s.setView,
    }))
  );
  const { user } = useDashUser();
  const [editing, setEditing] = useState<Agent | null>(null);
  const [creating, setCreating] = useState(false);
  const [autoBusy, setAutoBusy] = useState(false);
  const cid = activeCompanyId ?? "local";

  // Plan gate: creating/auto-provisioning an agent requires a paid plan,
  // and each plan caps how many agents (server enforces this too).
  const customCount = agents.filter((a) => a.custom).length;
  const gate = canCreateAgent(customCount, user?.plan, user?.status);
  const pol = policyFor(user?.plan, user?.status);

  // Pull this user's agents from the DB on mount — names persist &
  // stay renamable across devices/sessions (synced for all users).
  useEffect(() => {
    let off = false;
    loadRemoteAgents().then((list) => {
      if (off || !list) return;
      for (const a of list) addAgent(a);
    });
    return () => {
      off = true;
    };
  }, [addAgent]);

  // Auto-provision: build a complete, ready-to-use agent (profile + balanced
  // server spec) and kick the real provision endpoint, with staged feedback.
  async function autoProvision() {
    if (autoBusy) return;
    if (!gate.ok) {
      toast.error("Can't provision yet", {
        description: gate.reason,
        action: { label: "View plans", onClick: () => setView("billing") },
      });
      return;
    }
    setAutoBusy(true);
    const nm = AUTO_NAMES[Math.floor(Math.random() * AUTO_NAMES.length)];
    const a: Agent = {
      ...blankAgent(cid),
      name: nm,
      description: `Auto-provisioned ${nm} — balanced general agent`,
      specialty: "general",
      model: "openclaw/main",
      systemPrompt:
        "You are a capable autonomous agent. Be decisive, useful, and concrete.",
      provisionState: "provisioning",
    };
    addAgent(a);

    const tid = toast.loading(`Provisioning ${nm}`, {
      description: "Allocating server…",
    });
    const stage = (d: string) => toast.update(tid, { description: d });
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

    try {
      await wait(500);
      stage(`Booting ${a.server?.tier ?? "standard"} runtime…`);
      const res = await fetch("/api/user/provision", {
        method: "POST",
      }).catch(() => null);
      await wait(500);
      stage("Wiring gateway & credits…");

      const pushRes = await fetch("/api/user/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...a, provisionState: "ready" }),
      }).catch(() => null);

      await wait(450);

      if (pushRes && pushRes.status === 402) {
        const j = await pushRes.json().catch(() => ({}));
        updateAgent(a.id, { provisionState: "error" });
        toast.update(tid, {
          variant: "error",
          title: "Provisioning blocked",
          description: j.error || "Your plan doesn't allow this.",
          action: { label: "View plans", onClick: () => setView("billing") },
          duration: 7000,
        });
        return;
      }
      if (pushRes && !pushRes.ok) throw new Error(`HTTP ${pushRes.status}`);

      updateAgent(a.id, { provisionState: "ready" });
      toast.update(tid, {
        variant: "success",
        title: `${nm} is ready`,
        description:
          res && res.ok
            ? "Runtime online — start a chat anytime."
            : "Agent created. Runtime will attach on first use.",
        duration: 4500,
      });
    } catch (e) {
      updateAgent(a.id, { provisionState: "error" });
      toast.update(tid, {
        variant: "error",
        title: "Provisioning failed",
        description:
          (e as Error)?.message?.slice(0, 140) ||
          "Could not finish setup. Please retry.",
        action: { label: "Retry", onClick: () => autoProvision() },
        duration: 7000,
      });
    } finally {
      setAutoBusy(false);
    }
  }

  const form = editing ?? (creating ? blankAgent(cid) : null);

  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-[15px] font-semibold">Your agents</div>
          <div className="text-[12px] text-muted-foreground">
            Profile, behavior &amp; server spec — used across every mode
          </div>
        </div>
        {!form && (
          <div className="flex items-center gap-2">
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              {customCount}
              {pol.maxAgents > 0 ? `/${pol.maxAgents}` : ""} agents
            </span>
            <button
              onClick={autoProvision}
              disabled={autoBusy || !gate.ok}
              className="dash-press inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-[13px] font-medium hover:bg-secondary disabled:opacity-50"
              title={gate.ok ? "Spin up a ready agent automatically" : gate.reason}
            >
              {autoBusy ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Wand2 className="size-3.5" />
              )}
              Auto-provision
            </button>
            <button
              onClick={() => gate.ok && setCreating(true)}
              disabled={!gate.ok}
              title={gate.ok ? "Create a new agent" : gate.reason}
              className="dash-press inline-flex items-center gap-1.5 rounded-md bg-[#191a1d] px-3 py-2 text-[13px] font-medium text-white disabled:opacity-50"
            >
              <Plus className="size-3.5" /> New agent
            </button>
          </div>
        )}
      </div>

      {!gate.ok && !form && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-[#4a63d8]/30 bg-[#4a63d8]/5 p-3.5">
          <div className="text-[13px]">
            <div className="font-semibold text-[#3a4fbf]">
              {pol.maxAgents <= 0
                ? "Creating agents requires a paid plan"
                : `You've reached your ${pol.plan} plan limit (${pol.maxAgents} agents)`}
            </div>
            <div className="text-[12px] text-muted-foreground">
              {pol.maxAgents <= 0
                ? "Subscribe to Pro or Team to auto-provision & create agents with full server specs."
                : "Upgrade to add more agents and unlock higher server tiers."}
            </div>
          </div>
          <button
            onClick={() => setView("billing")}
            className="dash-press inline-flex items-center gap-1.5 rounded-md bg-[#191a1d] px-3 py-2 text-[13px] font-medium text-white"
          >
            View plans
          </button>
        </div>
      )}

      {form && (
        <AgentForm
          key={form.id}
          initial={form}
          allowedTiers={pol.tiers}
          onUpgrade={() => setView("billing")}
          onCancel={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSave={async (a) => {
            const wasEditing = !!editing;
            setEditing(null);
            setCreating(false);
            if (wasEditing) {
              updateAgent(a.id, a);
              const tid = toast.loading(`Saving ${a.name}…`);
              try {
                const r = await fetch("/api/user/agents", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id: a.id, patch: a }),
                });
                if (r.status === 402) {
                  const j = await r.json().catch(() => ({}));
                  toast.update(tid, {
                    variant: "error",
                    title: "Couldn't save",
                    description: j.error || "Plan doesn't allow this server tier.",
                    action: { label: "View plans", onClick: () => setView("billing") },
                    duration: 7000,
                  });
                  return;
                }
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                toast.update(tid, {
                  variant: "success",
                  title: "Changes saved",
                  description: `${a.name} updated.`,
                });
              } catch (e) {
                toast.update(tid, {
                  variant: "error",
                  title: "Save failed",
                  description: (e as Error).message?.slice(0, 140) || "Try again.",
                });
              }
            } else {
              const saved = {
                ...a,
                provisionState: a.provisionState ?? ("ready" as const),
              };
              addAgent(saved);
              const tid = toast.loading(`Creating ${a.name}…`, {
                description: "Saving profile & server spec…",
              });
              try {
                const r = await fetch("/api/user/agents", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(saved),
                });
                if (r.status === 402) {
                  const j = await r.json().catch(() => ({}));
                  removeAgent(saved.id);
                  toast.update(tid, {
                    variant: "error",
                    title: "Agent not created",
                    description: j.error || "A paid plan is required.",
                    action: { label: "View plans", onClick: () => setView("billing") },
                    duration: 7000,
                  });
                  return;
                }
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                toast.update(tid, {
                  variant: "success",
                  title: `${a.name} created`,
                  description: "Ready across Chat, Team, Workspace & Compare.",
                });
              } catch (e) {
                toast.update(tid, {
                  variant: "error",
                  title: "Couldn't create agent",
                  description: (e as Error).message?.slice(0, 140) || "Try again.",
                });
              }
            }
          }}
        />
      )}

      <div className="mt-3 flex flex-col gap-2">
        {agents.length === 0 && !form && (
          <div className="rounded-[var(--radius)] border border-dashed border-border p-6 text-center text-[13px] text-muted-foreground">
            No agents yet. Auto-provision one, or create with full settings.
          </div>
        )}
        {agents.map((a) => {
          const sv = a.server;
          return (
            <div
              key={a.id}
              className="flex items-center gap-3 rounded-[var(--radius)] border border-border p-3.5"
            >
              <div className="dash-deck-mono relative flex size-9 items-center justify-center">
                {a.profile?.emoji ? (
                  <span className="text-base">{a.profile.emoji}</span>
                ) : (
                  <Bot className="size-4" />
                )}
                <span
                  className={cn(
                    "absolute -right-0.5 -top-0.5 size-2.5 rounded-full ring-2 ring-card",
                    PROVISION_DOT[a.provisionState ?? "none"]
                  )}
                  title={a.provisionState ?? "none"}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-[14px] font-semibold">
                    {a.name || "Untitled agent"}
                  </span>
                  {a.role && (
                    <span className="dash-lane-chip inline-flex items-center gap-1">
                      <Users className="size-3" />
                      {a.role}
                    </span>
                  )}
                  <span className="dash-lane-chip">{a.specialty}</span>
                  {a.teamEnabled === false && (
                    <span className="dash-lane-chip text-muted-foreground">
                      not in team
                    </span>
                  )}
                  {sv && (
                    <span className="dash-lane-chip inline-flex items-center gap-1">
                      <Server className="size-3" />
                      {sv.tier} · {sv.vcpu}c/{sv.ramGb}g · {sv.region.toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="line-clamp-1 text-[12px] text-muted-foreground">
                  {a.profile?.tagline || a.description || a.systemPrompt || "No description"}
                </div>
              </div>
              <button
                onClick={() => setEditing(a)}
                className="dash-press rounded-md border border-border p-2 text-muted-foreground hover:bg-secondary"
                title="Settings"
              >
                <Pencil className="size-3.5" />
              </button>
              <button
                onClick={() => {
                  const nm = a.name || "Agent";
                  removeAgent(a.id);
                  deleteAgentRemote(a.id);
                  toast.success(`${nm} deleted`, {
                    description: "Removed from your account.",
                  });
                }}
                className="dash-press rounded-md border border-border p-2 text-muted-foreground hover:text-destructive"
                title="Delete"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const EMOJI_CHOICES = ["🤖", "🧠", "⚡", "🛰️", "🦾", "🔭", "🧩", "🎯", "🪐", "✨"];
const TOOL_KEYS = [
  { k: "web" as const, label: "Web" },
  { k: "code" as const, label: "Code" },
  { k: "files" as const, label: "Files" },
  { k: "vision" as const, label: "Vision" },
];

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="dash-mono-label mb-2 block text-[11px]">{children}</span>
  );
}

function AgentForm({
  initial,
  onSave,
  onCancel,
  allowedTiers,
  onUpgrade,
}: {
  initial: Agent;
  onSave: (a: Agent) => void;
  onCancel: () => void;
  allowedTiers: ServerTier[];
  onUpgrade: () => void;
}) {
  const [a, setA] = useState<Agent>(initial);
  const set = (p: Partial<Agent>) => setA((x) => ({ ...x, ...p }));
  const prof = a.profile ?? {
    temperature: 0.7,
    maxTokens: 2048,
    tools: { web: true, code: true, files: true, vision: false },
  };
  const setProf = (p: Partial<NonNullable<Agent["profile"]>>) =>
    set({ profile: { ...prof, ...p } });
  const sv = a.server ?? defaultServer()!;
  const setSv = (p: Partial<NonNullable<Agent["server"]>>) =>
    set({ server: { ...sv, ...p } });

  function pickTier(t: ServerTier) {
    if (!allowedTiers.includes(t)) return; // gated by plan
    // Auto-fill vcpu/ram/disk from the canonical spec, keep region & idle.
    const spec = TIER_SPECS[t];
    setSv({
      tier: t,
      vcpu: spec.vcpu,
      ramGb: spec.ramGb,
      diskGb: spec.diskGb,
      gpu: spec.gpu,
    });
  }

  const inputCls =
    "rounded-md border border-input bg-background px-3 py-2 text-[13px] text-foreground outline-none focus:border-[#4a63d8]";

  return (
    <div className="rounded-[var(--radius)] border border-border bg-card p-4">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-[14px] font-semibold">
          {initial.name ? "Agent settings" : "New agent"}
        </span>
        <button
          onClick={onCancel}
          className="dash-press rounded-md p-1 text-muted-foreground hover:bg-secondary"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* ── Profile ─────────────────────────────────────────────── */}
      <div className="mb-5">
        <FieldLabel>Profile</FieldLabel>
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {EMOJI_CHOICES.map((e) => (
            <button
              key={e}
              onClick={() => setProf({ emoji: e })}
              className={cn(
                "dash-press flex size-8 items-center justify-center rounded-md border text-base transition",
                prof.emoji === e
                  ? "border-[#4a63d8] bg-[#4a63d8]/10"
                  : "border-border hover:bg-secondary"
              )}
            >
              {e}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
            Name
            <input
              value={a.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="e.g. Ana the Architect"
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
            Specialty
            <select
              value={a.specialty}
              onChange={(e) => set({ specialty: e.target.value })}
              className={inputCls}
            >
              {SPECIALTIES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
            Role (anything)
            <input
              list="role-presets"
              value={a.role ?? ""}
              onChange={(e) => set({ role: e.target.value })}
              placeholder="e.g. Researcher, QA, Growth…"
              className={inputCls}
            />
            <datalist id="role-presets">
              {ROLE_PRESETS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </label>
          <label className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-[12px] text-foreground sm:col-span-2">
            <span className="flex items-center gap-1.5">
              <Users className="size-3.5 text-muted-foreground" />
              Include in the team
              <span className="text-muted-foreground">— auto-joins Team mode</span>
            </span>
            <button
              type="button"
              onClick={() => set({ teamEnabled: !(a.teamEnabled !== false) })}
              className={cn(
                "dash-press relative h-5 w-9 rounded-full transition",
                a.teamEnabled !== false ? "bg-[#4a63d8]" : "bg-secondary"
              )}
              aria-pressed={a.teamEnabled !== false}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-4 rounded-full bg-white transition-all",
                  a.teamEnabled !== false ? "left-[18px]" : "left-0.5"
                )}
              />
            </button>
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground sm:col-span-2">
            Tagline
            <input
              value={prof.tagline ?? ""}
              onChange={(e) => setProf({ tagline: e.target.value })}
              placeholder="One-line pitch shown on the card"
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground sm:col-span-2">
            Short description
            <input
              value={a.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="What it's good at"
              className={inputCls}
            />
          </label>
        </div>
      </div>

      {/* ── Behavior ────────────────────────────────────────────── */}
      <div className="mb-5 border-t border-border pt-4">
        <FieldLabel>Behavior</FieldLabel>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
            Capability
            <select
              value={a.model ?? ""}
              onChange={(e) => set({ model: e.target.value })}
              className={inputCls}
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
            Max tokens
            <input
              type="number"
              min={256}
              max={32768}
              step={256}
              value={prof.maxTokens ?? 2048}
              onChange={(e) =>
                setProf({ maxTokens: Math.max(256, Number(e.target.value) || 2048) })
              }
              className={inputCls}
            />
          </label>
        </div>
        <label className="mt-3 flex flex-col gap-1.5 text-[12px] text-muted-foreground">
          <span className="flex items-center justify-between">
            <span>Temperature</span>
            <span className="tabular-nums text-foreground">
              {(prof.temperature ?? 0.7).toFixed(2)}
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={prof.temperature ?? 0.7}
            onChange={(e) => setProf({ temperature: Number(e.target.value) })}
            className="dash-range w-full accent-[#4a63d8]"
          />
          <span className="flex justify-between text-[10.5px] text-muted-foreground">
            <span>Precise</span>
            <span>Creative</span>
          </span>
        </label>
        <div className="mt-3">
          <span className="mb-1.5 block text-[12px] text-muted-foreground">Tools</span>
          <div className="flex flex-wrap gap-1.5">
            {TOOL_KEYS.map(({ k, label }) => {
              const on = prof.tools?.[k] ?? false;
              return (
                <button
                  key={k}
                  onClick={() =>
                    setProf({
                      tools: {
                        web: prof.tools?.web ?? false,
                        code: prof.tools?.code ?? false,
                        files: prof.tools?.files ?? false,
                        vision: prof.tools?.vision ?? false,
                        [k]: !on,
                      },
                    })
                  }
                  className={cn(
                    "dash-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition",
                    on
                      ? "border-[#4a63d8] bg-[#4a63d8]/10 text-[#4a63d8]"
                      : "border-border text-muted-foreground hover:bg-secondary"
                  )}
                >
                  {on && <Check className="size-3" />}
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <label className="mt-3 flex flex-col gap-1 text-[12px] text-muted-foreground">
          Instructions (persona &amp; behavior)
          <textarea
            value={a.systemPrompt ?? ""}
            onChange={(e) => set({ systemPrompt: e.target.value })}
            rows={4}
            placeholder="You are… Always… Never…"
            className={cn(inputCls, "resize-y")}
          />
        </label>
      </div>

      {/* ── Server spec ─────────────────────────────────────────── */}
      <div className="mb-2 border-t border-border pt-4">
        <FieldLabel>Server spec</FieldLabel>
        <div className="mb-3 grid gap-1.5 sm:grid-cols-4">
          {TIERS.map((t) => {
            const spec = TIER_SPECS[t];
            const on = sv.tier === t;
            const locked = !allowedTiers.includes(t);
            return (
              <button
                key={t}
                onClick={() => (locked ? onUpgrade() : pickTier(t))}
                title={locked ? "Upgrade your plan to use this tier" : undefined}
                className={cn(
                  "dash-press rounded-lg border p-3 text-left transition",
                  locked
                    ? "border-border opacity-60 hover:bg-secondary"
                    : on
                      ? "border-[#4a63d8] bg-[#4a63d8]/5"
                      : "border-border hover:bg-secondary"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold capitalize">{t}</span>
                  {locked ? (
                    <Lock className="size-3 text-muted-foreground" />
                  ) : on ? (
                    <Check className="size-3.5 text-[#4a63d8]" />
                  ) : null}
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  {spec.vcpu} vCPU · {spec.ramGb} GB
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {spec.diskGb} GB{spec.gpu ? ` · ${spec.gpu}` : ""}
                </div>
              </button>
            );
          })}
        </div>
        {allowedTiers.length === 0 && (
          <p className="mb-3 text-[11px] text-muted-foreground">
            Server tiers unlock with a paid plan.{" "}
            <button
              onClick={onUpgrade}
              className="font-medium text-[#4a63d8] underline-offset-2 hover:underline"
            >
              View plans
            </button>
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
            Region
            <select
              value={sv.region}
              onChange={(e) => setSv({ region: e.target.value as ServerRegion })}
              className={inputCls}
            >
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
            Idle sleep (min)
            <input
              type="number"
              min={1}
              max={240}
              value={sv.idleSleepMin}
              onChange={(e) =>
                setSv({ idleSleepMin: Math.max(1, Number(e.target.value) || 15) })
              }
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
            Disk (GB)
            <input
              type="number"
              min={10}
              max={1000}
              step={10}
              value={sv.diskGb}
              onChange={(e) =>
                setSv({ diskGb: Math.max(10, Number(e.target.value) || 40) })
              }
              className={inputCls}
            />
          </label>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Server className="size-3" />
          {sv.tier} · {sv.vcpu} vCPU / {sv.ramGb} GB RAM / {sv.diskGb} GB ·{" "}
          {sv.region.toUpperCase()} · sleeps after {sv.idleSleepMin}m idle
        </p>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <button
          onClick={onCancel}
          className="dash-press rounded-md border border-border px-4 py-2 text-[13px] hover:bg-secondary"
        >
          Cancel
        </button>
        <button
          onClick={() =>
            a.name.trim() &&
            onSave({
              ...a,
              custom: true,
              profile: prof,
              server: sv,
            })
          }
          disabled={!a.name.trim()}
          className="dash-press rounded-md bg-[#191a1d] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-40"
        >
          Save agent
        </button>
      </div>
    </div>
  );
}

type RuntimeInfo = {
  openclaw: {
    current: string | null;
    latest: string | null;
    beta: string | null;
    updateAvailable: boolean;
  };
  hermes: { current: string; latest: string | null; models: string[] };
  skills: string;
  plugins: string;
};

function RuntimePanel() {
  const [info, setInfo] = useState<RuntimeInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/runtime", { cache: "no-store" });
      if (r.ok) setInfo(await r.json());
      else setInfo(null);
    } catch {
      setInfo(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 6 * 60 * 1000); // auto re-check
    return () => clearInterval(t);
  }, [load]);

  async function update() {
    if (updating) return;
    setUpdating(true);
    const tid = toast.loading("Updating OpenClaw…", {
      description: "Pulling the latest release + all bundled skills/tools",
    });
    try {
      const r = await fetch("/api/runtime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update" }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      toast.update(tid, {
        variant: "success",
        title: "Runtime updated",
        description:
          j.message || "Latest OpenClaw is live with every skill & tool.",
        duration: 6000,
      });
      load();
    } catch (e) {
      toast.update(tid, {
        variant: "error",
        title: "Update failed",
        description: (e as Error).message?.slice(0, 160) || "Try again.",
        action: { label: "Retry", onClick: () => update() },
        duration: 7000,
      });
    } finally {
      setUpdating(false);
    }
  }

  const oc = info?.openclaw;
  const upd = !!oc?.updateAvailable;

  return (
    <section className="mb-8">
      <div className="mb-3">
        <div className="text-[15px] font-semibold">Runtime &amp; updates</div>
        <div className="text-[12px] text-muted-foreground">
          Latest OpenClaw + Hermes — every skill &amp; tool, one-click update
        </div>
      </div>

      <div
        className={cn(
          "rounded-[var(--radius)] border p-5",
          upd ? "border-[#4a63d8]/40 bg-[#4a63d8]/5" : "border-border"
        )}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div
            className={cn(
              "flex size-9 items-center justify-center rounded-full",
              upd ? "bg-[#4a63d8]/15 text-[#3a4fbf]" : "bg-secondary text-muted-foreground"
            )}
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Server className="size-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
              OpenClaw
              <span className="dash-lane-chip">
                {oc?.current ? `v${oc.current}` : "not detected"}
              </span>
              {upd && (
                <span className="dash-lane-chip !border-[#4a63d8]/50 !text-[#3a4fbf]">
                  update available → v{oc?.latest}
                </span>
              )}
              {!upd && oc?.current && (
                <span className="dash-lane-chip inline-flex items-center gap-1">
                  <Check className="size-3" /> up to date
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[12px] text-muted-foreground">
              Inference:{" "}
              <span className="text-foreground">managed</span> · all skills
              &amp; tools enabled
            </div>
          </div>
          <button
            onClick={load}
            className="dash-press rounded-md border border-border p-2 text-muted-foreground hover:bg-secondary"
            title="Re-check"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
          </button>
          <button
            onClick={update}
            disabled={updating || !oc?.current}
            className={cn(
              "dash-press inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-[13px] font-medium disabled:opacity-50",
              upd
                ? "bg-[#191a1d] text-white"
                : "border border-border hover:bg-secondary"
            )}
            title={upd ? "Update to the latest release" : "Reinstall latest"}
          >
            {updating ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Wand2 className="size-3.5" />
            )}
            {upd ? "Update now" : "Update / reinstall"}
          </button>
        </div>

        <button
          onClick={() => setOpen((o) => !o)}
          className="dash-press mt-3 text-[12px] font-medium text-muted-foreground hover:text-foreground"
        >
          {open ? "Hide" : "Show"} skills &amp; tools
        </button>
        {open && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <RawBox title="Skills" body={info?.skills} />
            <RawBox title="Plugins / tools" body={info?.plugins} />
          </div>
        )}

        <p className="mt-3 text-[11px] text-muted-foreground">
          Updating pulls the newest OpenClaw release — every bundled skill,
          plugin &amp; tool comes online automatically, then your runtime
          restarts. New versions are detected here automatically.
        </p>
      </div>
    </section>
  );
}

function RawBox({ title, body }: { title: string; body?: string }) {
  return (
    <div className="rounded-md border border-border bg-secondary/40 p-3">
      <div className="dash-mono-label mb-1">{title}</div>
      <pre className="max-h-44 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">
        {body?.trim() || "—"}
      </pre>
    </div>
  );
}

function TeamRolesEditor() {
  const laneRoles = useDash((s) => s.ui.laneRoles);
  const setLaneRole = useDash((s) => s.setLaneRole);
  return (
    <section className="mb-8">
      <div className="mb-3">
        <div className="text-[15px] font-semibold">Default team roles</div>
        <div className="text-[12px] text-muted-foreground">
          The 3 built-in runtimes are always on the team — set each one&apos;s role
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {LANES.map((l) => {
          const Icon = ICON[l];
          const isLead = l === "taco";
          return (
            <div
              key={l}
              className="flex flex-col gap-2 rounded-[var(--radius)] border border-border p-3"
            >
              <div className="flex items-center gap-2">
                <div className="dash-deck-mono flex size-7 items-center justify-center">
                  <Icon className="size-3.5" />
                </div>
                <span className="text-[13px] font-semibold">
                  {LANE_META[l].label}
                </span>
                {isLead && (
                  <span
                    className="dash-lane-chip ml-auto inline-flex items-center gap-1"
                    title="Team lead — orchestrates & merges"
                  >
                    <Crown className="size-3" /> Lead
                  </span>
                )}
              </div>
              <input
                list="role-presets-default"
                value={laneRoles?.[l] ?? DEFAULT_LANE_ROLES[l]}
                onChange={(e) => setLaneRole(l, e.target.value)}
                className="rounded-md border border-input bg-background px-3 py-2 text-[13px] text-foreground outline-none focus:border-[#4a63d8]"
              />
            </div>
          );
        })}
        <datalist id="role-presets-default">
          {ROLE_PRESETS.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </div>
    </section>
  );
}

const ICON = { taco: Cpu, openclaw: GitBranch, hermes: Zap } as const;

// Built-in runtimes ship with their own provisioned spec.
const LANE_SERVER: Record<Lane, ServerSpec> = {
  taco: { ...TIER_SPECS.performance, region: "id", idleSleepMin: 15 },
  openclaw: { ...TIER_SPECS.standard, region: "sg", idleSleepMin: 15 },
  hermes: { ...TIER_SPECS.gpu, region: "us", idleSleepMin: 0 },
};

const CAPS: Record<string, string[]> = {
  taco: ["Native autonomous runtime", "Persistent memory", "Tool use + actions", "Team lead"],
  openclaw: ["Open, self-hostable", "Raw model access", "Tool-invoke API", "No lock-in"],
  hermes: ["Speed-optimized", "Self-improving loop", "Cross-session recall", "Always on"],
};

type State = "awake" | "sleeping" | "unknown" | "checking";

export function AgentsView() {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState<"" | "wake" | "sleep">("");

  const refresh = useCallback(async () => {
    setState("checking");
    try {
      const sr = await fetch("/api/agent/status", { cache: "no-store" });
      if (sr.status === 401 || sr.status === 404) {
        setState("unknown");
        return;
      }
      const r = await sr.json();
      setState(r.state === "awake" ? "awake" : "sleeping");
    } catch {
      setState("unknown");
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 20000);
    return () => clearInterval(t);
  }, [refresh]);

  async function act(kind: "wake" | "sleep") {
    if (busy) return;
    setBusy(kind);
    const tid = toast.loading(
      kind === "wake" ? "Waking your runtime…" : "Putting runtime to sleep…"
    );
    try {
      // Port resolved server-side from session — no client-supplied target.
      const r = await fetch(`/api/agent/${kind}`, { method: "POST" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      toast.update(tid, {
        variant: "success",
        title: kind === "wake" ? "Runtime awake" : "Runtime sleeping",
        description:
          kind === "wake"
            ? "Ready to work — send a task anytime."
            : "Idle and saving resources.",
      });
    } catch (e) {
      toast.update(tid, {
        variant: "error",
        title: kind === "wake" ? "Wake failed" : "Sleep failed",
        description: (e as Error).message?.slice(0, 140) || "Please retry.",
        action: { label: "Retry", onClick: () => act(kind) },
      });
    } finally {
      setBusy("");
      refresh();
    }
  }

  const isAwake = state === "awake";

  return (
    <PageShell
      title="Agents"
      subtitle="Manage your runtime — it sleeps when idle, wakes on demand"
    >
      {/* Runtime manager */}
      <div className="mb-8 rounded-[var(--radius)] border border-border p-5">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex size-9 items-center justify-center rounded-full",
              isAwake ? "bg-[#e9f7ef] text-[#16794c]" : "bg-[#f1f2f4] text-[#6a6f78]"
            )}
          >
            {state === "checking" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : isAwake ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </div>
          <div className="flex-1">
            <div className="text-[15px] font-semibold">Your agent runtime</div>
            <div className="text-[12px] text-muted-foreground">
              {state !== "unknown" ? (
                <>
                  {state === "checking"
                    ? "Checking status…"
                    : isAwake
                      ? "Awake — ready to work"
                      : state === "sleeping"
                        ? "Sleeping — idle, saving resources"
                        : "Status unknown"}
                </>
              ) : (
                "No runtime linked to this account yet"
              )}
            </div>
          </div>
          <button
            onClick={refresh}
            className="dash-press rounded-md border border-border p-2 text-muted-foreground hover:bg-secondary"
            title="Refresh"
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => act("wake")}
            disabled={isAwake || state==="unknown" || busy !== ""}
            className="dash-press inline-flex items-center gap-2 rounded-md bg-[#191a1d] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-40"
          >
            {busy === "wake" ? <Loader2 className="size-3.5 animate-spin" /> : <Sun className="size-3.5" />}
            Wake agent
          </button>
          <button
            onClick={() => act("sleep")}
            disabled={!isAwake || busy !== ""}
            className="dash-press inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-[13px] font-medium hover:bg-secondary disabled:opacity-40"
          >
            {busy === "sleep" ? <Loader2 className="size-3.5 animate-spin" /> : <Moon className="size-3.5" />}
            Sleep now
          </button>
        </div>

        <p className="mt-3 text-[12px] text-muted-foreground">
          Real agents sleep after ~15 min idle to save resources. They wake
          automatically the next time you send work — no action needed. Hermes
          runs on always-on infrastructure.
        </p>
      </div>

      {/* Runtime version & one-click update */}
      <RuntimePanel />

      {/* Default team roles */}
      <TeamRolesEditor />

      {/* Manage your agents */}
      <CustomAgents />

      {/* The three runtimes */}
      <div className="flex flex-col gap-4">
        {LANES.map((l) => {
          const Icon = ICON[l];
          const managed = l !== "hermes";
          return (
            <div key={l} className="rounded-[var(--radius)] border border-border p-5">
              <div className="flex items-center gap-3">
                <div className="dash-deck-mono flex size-9 items-center justify-center">
                  <Icon className="size-4" />
                </div>
                <div className="flex-1">
                  <div className="text-[15px] font-semibold">{LANE_META[l].label}</div>
                  <div className="text-[12px] text-muted-foreground">
                    {LANE_META[l].tagline}
                  </div>
                </div>
                <span className="dash-lane-chip">
                  {managed ? (isAwake ? "Awake" : state === "checking" ? "…" : "Sleeping") : "Always on"}
                </span>
              </div>
              {(() => {
                const sv = LANE_SERVER[l];
                return (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="dash-lane-chip inline-flex items-center gap-1">
                      <Server className="size-3" />
                      {sv.tier} · {sv.vcpu}c/{sv.ramGb}g/{sv.diskGb}d
                    </span>
                    <span className="dash-lane-chip">{sv.region.toUpperCase()}</span>
                    {sv.gpu && <span className="dash-lane-chip">{sv.gpu}</span>}
                    <span className="dash-lane-chip">
                      {sv.idleSleepMin > 0
                        ? `sleeps ${sv.idleSleepMin}m idle`
                        : "always on"}
                    </span>
                  </div>
                );
              })()}
              <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
                {CAPS[l].map((c) => (
                  <div
                    key={c}
                    className="flex items-center gap-2 text-[13px] text-muted-foreground"
                  >
                    <Check className="size-3.5 shrink-0" /> {c}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-[12px] text-muted-foreground">
        Each account is provisioned its own isolated agent runtime on deploy.
      </p>
    </PageShell>
  );
}
