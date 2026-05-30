"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarPicker } from "@/components/avatar-picker";
import { cn } from "@/lib/utils";
import { User, Palette, ChevronRight, Monitor, Sun, Moon, X, CreditCard, Zap, Shield, Mail, Clock, Bot, Pencil, Check, Loader2 } from "lucide-react";

export interface UserProfile {
  name: string;
  avatar: string;
}

export type ThemeMode = "light" | "dark" | "system";

const PROFILE_KEY = "tanpacoding-user-profile";
const THEME_KEY = "tanpacoding-theme";

export function loadUserProfile(): UserProfile {
  if (typeof window === "undefined") return { name: "", avatar: "" };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { name: "", avatar: "" };
}

function saveUserProfile(profile: UserProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function loadThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  return (localStorage.getItem(THEME_KEY) as ThemeMode) || "dark";
}

export function applyTheme(mode: ThemeMode) {
  localStorage.setItem(THEME_KEY, mode);
  if (mode === "system") {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", prefersDark);
  } else {
    document.documentElement.classList.toggle("dark", mode === "dark");
  }
}

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════
interface AccountData {
  id: string;
  email: string;
  name: string;
  image: string | null;
  provider: string;
  emailVerified: boolean;
  agentName: string;
  agentModel: string;
  agentStatus: string;
  telegramUsername: string | null;
  subscriptionPlan: string;
  subscriptionStatus: string;
  hasStripe: boolean;
  credits: number;
  isAdmin: boolean;
  createdAt: number;
  lastLogin: number | null;
}

interface PlanInfo {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  interval: string;
  features: string[];
  maxAgents: number | null;
  maxMessages: number | null;
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════
function formatDate(ts: number | null) {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function daysAgo(ts: number) {
  const d = Math.floor((Date.now() - ts) / 86400000);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  return `${d} days ago`;
}

function providerLabel(p: string) {
  if (p === "google") return "Google";
  if (p === "agent-pin") return "Agent PIN";
  if (p === "credentials") return "Email & Password";
  return p;
}

function statusColor(s: string) {
  if (s === "active" || s === "online") return "text-emerald-500 bg-emerald-500/10 border-emerald-500/20";
  if (s === "trialing") return "text-blue-500 bg-blue-500/10 border-blue-500/20";
  if (s === "inactive" || s === "error" || s === "stopped") return "text-red-400 bg-red-500/10 border-red-500/20";
  return "text-muted-foreground bg-muted/50 border-border";
}

function isImageData(value: string): boolean {
  return value.startsWith("data:image/") || value.startsWith("http://") || value.startsWith("https://");
}

// ═══════════════════════════════════════════════════════════════
// SECTIONS
// ═══════════════════════════════════════════════════════════════
type Section = "account" | "subscription" | "profile" | "appearance";

const sections: { id: Section; label: string; icon: React.ElementType }[] = [
  { id: "account", label: "Account", icon: Shield },
  { id: "subscription", label: "Subscription", icon: CreditCard },
  { id: "profile", label: "Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
];

const themeOptions: { value: ThemeMode; label: string; icon: React.ElementType }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

// ═══════════════════════════════════════════════════════════════
// EDITABLE FIELD
// ═══════════════════════════════════════════════════════════════
function EditableField({ label, value, onSave, type = "text" }: {
  label: string; value: string; onSave: (val: string) => Promise<boolean>; type?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setDraft(value); }, [value]);

  const handleSave = async () => {
    if (draft.trim() === value) { setEditing(false); return; }
    setSaving(true);
    const ok = await onSave(draft.trim());
    setSaving(false);
    if (ok) setEditing(false);
  };

  if (!editing) {
    return (
      <div className="group flex items-center justify-between rounded-lg border p-3 hover:bg-muted/30 transition-colors">
        <div className="min-w-0">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
          <p className="text-sm font-medium truncate mt-0.5">{value || "—"}</p>
        </div>
        <button onClick={() => setEditing(true)} className="opacity-0 group-hover:opacity-100 p-1.5 rounded-md hover:bg-muted transition-all">
          <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-primary/30 p-3 space-y-2">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
      <div className="flex items-center gap-2">
        <Input
          type={type}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
          autoFocus
          className="h-8 text-sm"
        />
        <button onClick={handleSave} disabled={saving} className="shrink-0 p-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        </button>
        <button onClick={() => { setEditing(false); setDraft(value); }} className="shrink-0 p-1.5 rounded-md hover:bg-muted transition-colors">
          <X className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ACCOUNT SECTION — editable, NO port
// ═══════════════════════════════════════════════════════════════
function AccountSection({ account, onUpdate }: { account: AccountData | null; onUpdate: () => void }) {
  if (!account) return <LoadingState />;

  const saveField = async (field: string, value: string): Promise<boolean> => {
    try {
      const session = localStorage.getItem("ab_session") || "";
      const res = await fetch("/api/user/account", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": session },
        body: JSON.stringify({ action: "update-profile", [field]: value }),
      });
      if (res.ok) { onUpdate(); return true; }
      return false;
    } catch { return false; }
  };

  return (
    <div className="space-y-5">
      {/* Identity card */}
      <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
        <div className="flex items-center gap-3">
          {account.image ? (
            <img src={account.image} alt="" className="h-12 w-12 rounded-full object-cover border" />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground text-lg font-bold">
              {(account.name || "U")[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold truncate">{account.name}</p>
            <p className="text-sm text-muted-foreground truncate">{account.email}</p>
          </div>
          {account.isAdmin && (
            <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-primary/10 text-primary border border-primary/20">ADMIN</span>
          )}
        </div>
      </div>

      {/* Editable fields */}
      <div className="space-y-2">
        <EditableField label="Display Name" value={account.name} onSave={val => saveField("name", val)} />
        <EditableField label="Email" value={account.email} onSave={val => saveField("email", val)} type="email" />
      </div>

      {/* Read-only info grid */}
      <div className="grid grid-cols-2 gap-3">
        <InfoRow icon={Shield} label="Auth Provider" value={providerLabel(account.provider)} />
        <InfoRow icon={Mail} label="Email Status" value={account.emailVerified ? "Verified" : "Not verified"} subColor={account.emailVerified ? "text-emerald-500" : "text-yellow-500"} />
        <InfoRow icon={Clock} label="Member Since" value={formatDate(account.createdAt)} sub={daysAgo(account.createdAt)} />
        <InfoRow icon={Clock} label="Last Login" value={account.lastLogin ? formatDate(account.lastLogin) : "—"} />
      </div>

      {/* Agent info — NO port */}
      <div>
        <Label className="text-xs text-muted-foreground uppercase tracking-wider">AI Agent</Label>
        <div className="mt-2 rounded-xl border bg-muted/30 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-semibold">{account.agentName}</span>
            </div>
            <span className={cn("px-2 py-0.5 text-[10px] font-medium rounded-md border", statusColor(account.agentStatus))}>
              {account.agentStatus}
            </span>
          </div>
          <div className="text-xs text-muted-foreground">
            Model: <span className="text-foreground font-medium">{account.agentModel}</span>
          </div>
          {account.telegramUsername && (
            <div className="text-xs text-muted-foreground">
              Telegram: <span className="text-foreground font-medium">@{account.telegramUsername}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// SUBSCRIPTION SECTION
// ═══════════════════════════════════════════════════════════════
function SubscriptionSection({ account, plan, availablePlans }: {
  account: AccountData | null; plan: PlanInfo | null; availablePlans: PlanInfo[];
}) {
  if (!account) return <LoadingState />;

  const handleManage = async () => {
    if (account.hasStripe) {
      try {
        const session = localStorage.getItem("ab_session") || "";
        const res = await fetch("/api/stripe/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-session-token": session },
        });
        const data = await res.json();
        if (data.url) window.open(data.url, "_blank");
      } catch { /* ignore */ }
    }
  };

  const handleUpgrade = async (planId: string) => {
    try {
      const session = localStorage.getItem("ab_session") || "";
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": session },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } catch { /* ignore */ }
  };

  return (
    <div className="space-y-5">
      {/* Current plan */}
      <div className="rounded-xl border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Current Plan</Label>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xl font-bold capitalize">{account.subscriptionPlan}</span>
              <span className={cn("px-2 py-0.5 text-[10px] font-medium rounded-md border", statusColor(account.subscriptionStatus))}>
                {account.subscriptionStatus}
              </span>
            </div>
          </div>
          {account.hasStripe && (
            <button onClick={handleManage} className="px-3 py-1.5 text-xs font-medium rounded-lg border hover:bg-muted transition-colors">
              Manage Billing
            </button>
          )}
        </div>

        {plan && (
          <>
            {plan.price > 0 && (
              <p className="text-2xl font-bold">
                ${(plan.price / 100).toFixed(2)}
                <span className="text-sm font-normal text-muted-foreground">/{plan.interval}</span>
              </p>
            )}
            {plan.features.length > 0 && (
              <ul className="space-y-1.5 mt-2">
                {plan.features.map((f: string, i: number) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Zap className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      {/* Limits */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border p-3">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Credits</p>
          <p className="text-xl font-bold mt-0.5">{account.credits}</p>
        </div>
        <div className="rounded-xl border p-3">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Max Agents</p>
          <p className="text-xl font-bold mt-0.5">{plan?.maxAgents === -1 ? "Unlimited" : (plan?.maxAgents ?? 1)}</p>
        </div>
      </div>

      {/* Coming Soon */}
      <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-3 flex items-center gap-3">
        <div className="h-8 w-8 rounded-lg bg-orange-500/15 flex items-center justify-center shrink-0 text-sm">🚀</div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">Pro & Team Plans — Coming Soon</p>
          <p className="text-[11px] text-muted-foreground">Premium features, more credits, priority support. Launching soon.</p>
        </div>
      </div>

      {/* Available plans */}
      {availablePlans.length > 1 && (
        <div>
          <Label className="text-xs text-muted-foreground uppercase tracking-wider">Available Plans</Label>
          <div className="grid gap-2 mt-2">
            {availablePlans.map(p => {
              const isCurrent = p.name.toLowerCase() === account.subscriptionPlan.toLowerCase();
              return (
                <div key={p.id} className={cn("rounded-xl border p-3 flex items-center justify-between transition-colors", isCurrent ? "border-primary/30 bg-primary/5" : "hover:bg-muted/50")}>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold capitalize">{p.name}</span>
                      {isCurrent && <span className="text-[10px] px-1.5 py-0.5 bg-primary/10 text-primary rounded-md font-medium">Current</span>}
                    </div>
                    {p.description && <p className="text-xs text-muted-foreground mt-0.5">{p.description}</p>}
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold">{p.price > 0 ? `$${(p.price / 100).toFixed(0)}` : "Free"}</span>
                    {p.price > 0 && <span className="text-xs text-muted-foreground">/{p.interval}</span>}
                    {!isCurrent && p.price > 0 && (
                      <button onClick={() => handleUpgrade(p.id)} className="block mt-1 px-2.5 py-1 text-[10px] font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                        Upgrade
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// SHARED COMPONENTS
// ═══════════════════════════════════════════════════════════════
function InfoRow({ icon: Icon, label, value, sub, subColor }: {
  icon: React.ElementType; label: string; value: string; sub?: string; subColor?: string;
}) {
  return (
    <div className="rounded-lg border p-2.5 space-y-0.5">
      <div className="flex items-center gap-1.5">
        <Icon className="h-3 w-3 text-muted-foreground" />
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-sm font-medium truncate">{value}</p>
      {sub && <p className={cn("text-[10px]", subColor || "text-muted-foreground")}>{sub}</p>}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="h-5 w-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAIN DIALOG
// ═══════════════════════════════════════════════════════════════
export function UserProfileDialog({
  open,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave?: (profile: UserProfile, theme: ThemeMode) => void;
}) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");
  const [activeSection, setActiveSection] = useState<Section>("account");

  // Server data
  const [account, setAccount] = useState<AccountData | null>(null);
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [availablePlans, setAvailablePlans] = useState<PlanInfo[]>([]);

  const loadAccount = useCallback(async () => {
    try {
      const session = localStorage.getItem("ab_session") || "";
      const res = await fetch("/api/user/account", {
        headers: { "x-session-token": session },
      });
      if (res.ok) {
        const data = await res.json();
        setAccount(data.user);
        setPlan(data.plan);
        setAvailablePlans(data.availablePlans || []);
        // Sync name from server
        if (data.user?.name) setName(data.user.name);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (open) {
      const p = loadUserProfile();
      setName(p.name);
      setAvatar(p.avatar);
      setThemeMode(loadThemeMode());
      setActiveSection("account");
      loadAccount();
    }
  }, [open, loadAccount]);

  function saveProfile(updates: Partial<{ name: string; avatar: string }>) {
    const profile = { name: (updates.name ?? name).trim(), avatar: updates.avatar ?? avatar };
    saveUserProfile(profile);
    onSave?.(profile, themeMode);
  }

  function handleAvatarChange(newAvatar: string) {
    setAvatar(newAvatar);
    saveProfile({ avatar: newAvatar });
    // Sync avatar to server
    if (account) {
      const session = localStorage.getItem("ab_session") || "";
      fetch("/api/user/account", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": session },
        body: JSON.stringify({ action: "update-profile", image: newAvatar }),
      }).catch(() => {});
    }
  }

  function handleNameBlur() {
    saveProfile({});
    if (account) {
      const session = localStorage.getItem("ab_session") || "";
      fetch("/api/user/account", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": session },
        body: JSON.stringify({ action: "update-profile", name: name.trim() }),
      }).catch(() => {});
    }
  }

  function handleThemeSelect(mode: ThemeMode) {
    setThemeMode(mode);
    applyTheme(mode);
    const profile = { name: name.trim(), avatar };
    onSave?.(profile, mode);
  }

  const sectionLabel = sections.find((s) => s.id === activeSection)?.label ?? "Account";

  // Sidebar user display — prefer server data, fallback to local
  const displayName = account?.name || name || "User";
  const displayEmail = account?.email || "";
  const displayImage = account?.image || (avatar && isImageData(avatar) ? avatar : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden [&>button]:hidden">
        <DialogTitle className="sr-only">User Settings</DialogTitle>
        <div className="flex h-[520px]">
          {/* LEFT - Sidebar */}
          <div className="w-[200px] border-r bg-muted/40 flex flex-col">
            {/* User card */}
            <div className="flex items-center gap-3 px-4 py-3 border-b">
              <div className="shrink-0">
                {displayImage ? (
                  <img src={displayImage} alt="" className="h-8 w-8 rounded-full object-cover bg-muted" />
                ) : avatar && !isImageData(avatar) ? (
                  <span className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-lg">{avatar}</span>
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold">
                    {displayName[0]?.toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{displayName}</p>
                {displayEmail && <p className="text-[10px] text-muted-foreground truncate">{displayEmail}</p>}
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex flex-col gap-1 p-2 flex-1">
              {sections.map((section) => {
                const Icon = section.icon;
                const isActive = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    onClick={() => setActiveSection(section.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-background text-foreground font-medium shadow-sm"
                        : "text-muted-foreground hover:bg-background/60"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {section.label}
                    {section.id === "subscription" && account && (
                      <span className="ml-auto text-[9px] px-1.5 py-0.5 bg-primary/10 text-primary rounded-md font-medium capitalize">
                        {account.subscriptionPlan}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Plan badge at bottom */}
            {account && (
              <div className="px-4 py-3 border-t">
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Plan</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Zap className="h-3 w-3 text-primary" />
                  <span className="text-xs font-semibold capitalize">{account.subscriptionPlan}</span>
                  <span className={cn("ml-auto px-1.5 py-0.5 text-[9px] font-medium rounded-md border", statusColor(account.subscriptionStatus))}>
                    {account.subscriptionStatus}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT - Content */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Breadcrumb header */}
            <div className="flex items-center gap-1.5 px-6 py-3 text-sm text-muted-foreground border-b">
              <span>Settings</span>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="text-foreground font-medium">{sectionLabel}</span>
              <button
                onClick={() => onOpenChange(false)}
                className="ml-auto rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              >
                <X className="h-4 w-4" />
                <span className="sr-only">Close</span>
              </button>
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {/* Account — with editable fields */}
              {activeSection === "account" && (
                <AccountSection account={account} onUpdate={loadAccount} />
              )}

              {/* Subscription */}
              {activeSection === "subscription" && (
                <SubscriptionSection account={account} plan={plan} availablePlans={availablePlans} />
              )}

              {/* Profile (avatar + nickname) */}
              {activeSection === "profile" && (
                <div className="space-y-5">
                  <AvatarPicker
                    value={avatar}
                    onChange={handleAvatarChange}
                    shape="circle"
                    seed="user"
                    fallback={
                      <span className="text-sm font-semibold text-muted-foreground">
                        {displayName[0]?.toUpperCase()}
                      </span>
                    }
                  />
                  <div>
                    <Label>Nickname</Label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={handleNameBlur}
                      placeholder="Your display name"
                      className="mt-2"
                    />
                    <p className="text-xs text-muted-foreground mt-1.5">This is your display name in the chat interface.</p>
                  </div>
                </div>
              )}

              {/* Appearance */}
              {activeSection === "appearance" && (
                <div className="space-y-5">
                  <div>
                    <Label>Theme</Label>
                    <p className="text-sm text-muted-foreground mt-1 mb-3">
                      Choose the appearance of the application.
                    </p>
                    <div className="grid grid-cols-3 gap-3">
                      {themeOptions.map((opt) => {
                        const Icon = opt.icon;
                        const isSelected = themeMode === opt.value;
                        return (
                          <button
                            key={opt.value}
                            onClick={() => handleThemeSelect(opt.value)}
                            className={cn(
                              "flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors",
                              isSelected
                                ? "border-foreground/30 bg-muted"
                                : "border-border hover:border-foreground/20"
                            )}
                          >
                            <Icon className={cn("h-6 w-6", isSelected ? "text-foreground" : "text-muted-foreground")} />
                            <span className={cn("text-sm font-medium", isSelected ? "text-foreground" : "text-muted-foreground")}>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
