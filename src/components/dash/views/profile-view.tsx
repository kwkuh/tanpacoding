"use client";

import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { PageShell } from "./page-shell";
import { useDash, selectAgentList } from "@/lib/dash/store";
import { CoinAvatar, useDashUser, refreshDashUser } from "../coin-avatar";
import { Coin } from "../credits-badge";
import { GreetingLine } from "../greeting-banner";
import { CountUp } from "../count-up";
import { toast } from "../toast";
import {
  Mail, Calendar, ShieldCheck, Bot, CreditCard, Settings as Cog,
  LogOut, Pencil, Check, X, Sparkles, Clock,
} from "lucide-react";

type Account = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  subscriptionPlan: string;
  subscriptionStatus: string;
  credits: number;
  createdAt: number | null;
  lastLogin: number | null;
  agentName: string | null;
  telegramUsername: string | null;
};

function fmtDate(ms: number | null): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

export function ProfileView() {
  const setView = useDash((s) => s.setView);
  const agents = useDash(useShallow(selectAgentList));
  const { user } = useDashUser();
  const [acc, setAcc] = useState<Account | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", image: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let off = false;
    fetch("/api/user/account", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (off || !j?.user) return;
        const u = j.user as Account;
        setAcc(u);
        setForm({
          name: u.name || "",
          email: u.email || "",
          image: u.image || "",
        });
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);

  const customCount = agents.filter((a) => a.custom).length;
  const plan = (acc?.subscriptionPlan || user?.plan || "free").toString();
  const status = acc?.subscriptionStatus || user?.status || "inactive";
  const credits = acc?.credits ?? user?.credits ?? 0;

  async function save() {
    if (saving) return;
    setSaving(true);
    const tid = toast.loading("Saving profile…");
    try {
      const r = await fetch("/api/user/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-profile",
          name: form.name,
          email: form.email,
          image: form.image,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.update(tid, {
          variant: "error",
          title: "Couldn't save",
          description: j.error || `HTTP ${r.status}`,
          duration: 6000,
        });
        return;
      }
      toast.update(tid, {
        variant: "success",
        title: "Profile updated",
        description: "Your changes are live.",
      });
      setEditing(false);
      setAcc((a) =>
        a ? { ...a, name: form.name, email: form.email, image: form.image } : a
      );
      refreshDashUser();
    } catch (e) {
      toast.update(tid, {
        variant: "error",
        title: "Save failed",
        description: (e as Error).message?.slice(0, 140) || "Try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    "rounded-md border border-input bg-background px-3 py-2 text-[13px] text-foreground outline-none focus:border-[#4a63d8]";

  return (
    <PageShell title="Profile" subtitle="Your account, plan & identity">
      {/* Hero */}
      <div className="dash-profile-hero relative mb-6 overflow-hidden rounded-2xl border border-border p-6">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <CoinAvatar
            name={form.name || acc?.name}
            email={acc?.email}
            image={form.image || acc?.image || null}
            size={96}
          />
          <div className="min-w-0 flex-1">
            <GreetingLine size="md" />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="size-3.5" />
                {acc?.email || user?.email || "—"}
              </span>
              <span className="dash-lane-chip capitalize">{plan} plan</span>
              <span
                className="dash-lane-chip inline-flex items-center gap-1 capitalize"
                title="Subscription status"
              >
                <ShieldCheck className="size-3" />
                {status}
              </span>
            </div>
          </div>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="dash-press inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-[13px] font-medium hover:bg-secondary"
            >
              <Pencil className="size-3.5" /> Edit profile
            </button>
          )}
        </div>

        {editing && (
          <div className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
              Name
              <input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className={inputCls}
                placeholder="Your name"
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
              Email
              <input
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className={inputCls}
                placeholder="you@email.com"
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px] text-muted-foreground sm:col-span-2">
              Avatar image URL (optional — falls back to your coin)
              <input
                value={form.image}
                onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
                className={inputCls}
                placeholder="https://…"
              />
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <button
                onClick={save}
                disabled={saving}
                className="dash-press inline-flex items-center gap-1.5 rounded-md bg-[#191a1d] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50"
              >
                <Check className="size-3.5" /> Save changes
              </button>
              <button
                onClick={() => {
                  setEditing(false);
                  setForm({
                    name: acc?.name || "",
                    email: acc?.email || "",
                    image: acc?.image || "",
                  });
                }}
                className="dash-press inline-flex items-center gap-1.5 rounded-md border border-border px-4 py-2 text-[13px] hover:bg-secondary"
              >
                <X className="size-3.5" /> Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Stat grid */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={<Coin value={credits} size={26} />}
          label="Credits"
          value={<CountUp value={credits} />}
        />
        <Stat
          icon={<Bot className="size-4" />}
          label="Your agents"
          value={<CountUp value={customCount} />}
        />
        <Stat
          icon={<Calendar className="size-4" />}
          label="Member since"
          value={fmtDate(acc?.createdAt ?? null)}
        />
        <Stat
          icon={<Clock className="size-4" />}
          label="Last login"
          value={fmtDate(acc?.lastLogin ?? null)}
        />
      </div>

      {/* Quick links */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Quick
          icon={<CreditCard className="size-4" />}
          title="Billing & plan"
          desc="Upgrade, downgrade, top-up"
          onClick={() => setView("billing")}
        />
        <Quick
          icon={<Sparkles className="size-4" />}
          title="Your agents"
          desc="Profiles, server specs, team"
          onClick={() => setView("agents")}
        />
        <Quick
          icon={<Cog className="size-4" />}
          title="Settings"
          desc="Appearance, data, abilities"
          onClick={() => setView("settings")}
        />
      </div>

      <a
        href="/login"
        className="dash-press inline-flex w-fit items-center gap-1.5 rounded-md border border-border px-4 py-2.5 text-sm hover:bg-secondary"
      >
        <LogOut className="size-4" /> Log out
      </a>
    </PageShell>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius)] border border-border p-4">
      <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="dash-mono-label">{label}</div>
        <div className="truncate text-[15px] font-semibold tabular-nums">
          {value}
        </div>
      </div>
    </div>
  );
}

function Quick({
  icon,
  title,
  desc,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="dash-tile dash-press flex items-start gap-3 rounded-[var(--radius)] border border-border p-4 text-left"
    >
      <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-foreground">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold">{title}</span>
        <span className="block text-[12px] text-muted-foreground">{desc}</span>
      </span>
    </button>
  );
}
