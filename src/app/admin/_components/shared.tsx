"use client";
import React from "react";
import { motion, AnimatePresence } from "motion/react";

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════
export interface PgAgent {
  id: string;
  agent_name: string;
  model: string;
  openclaw_port: number;
  status: string;
  created_at: string;
  last_login: string | null;
}
export interface SaaSUser {
  id: string;
  email: string;
  name: string | null;
  subscriptionPlan: string | null;
  subscriptionStatus: string | null;
  stripeCustomerId: string | null;
  isAdmin: number | null;
  emailVerified: number | null;
  provider: string | null;
  credits: number | null;
  createdAt: number;
  agentName: string | null;
  agentModel: string | null;
  agentPort: number | null;
  agentStatus: string | null;
  lastLogin: string | null;
  pinHash: boolean;
}
export interface UnifiedStats {
  saasUsers: { total: number; verified: number; admins: number; google: number; recentSignups: number };
  subscriptions: { active: number; planCounts: Record<string, number>; estimatedMRR: number };
  agents: { total: number; byStatus: Record<string, number>; list: PgAgent[] };
  app: { companies: number; messages: number; conversations: number };
}
export interface PM2Process { name: string; pid: number; status: string; cpu: number; memory: number; restarts: number; uptime: number }
export interface DockerContainer { name: string; status: string; ports: string }
export interface SystemInfo {
  pm2: PM2Process[];
  docker: DockerContainer[];
  memory: { total: number; used: number; free: number; available: number } | null;
  disk: { total: number; used: number; available: number; usedPercent: string } | null;
  load: { "1m": number; "5m": number; "15m": number } | null;
  integrations: Record<string, boolean>;
}
export interface SubPlan {
  id: string; name: string; description: string | null; stripePriceId: string | null;
  price: number; currency: string; interval: string; features: string | null;
  maxAgents: number | null; maxMessages: number | null; isActive: number | null; sortOrder: number | null;
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════
export const api = (path: string, token: string, opts?: RequestInit) =>
  fetch(path, { ...opts, headers: { "x-admin-token": token, "Content-Type": "application/json", ...(opts?.headers || {}) } }).then(r => r.json());

export function useAdminToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("ab_admin_token") || "";
}

export function fmtBytes(b: number) {
  if (b < 1024) return b + " B";
  if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
  if (b < 1073741824) return (b / 1048576).toFixed(0) + " MB";
  return (b / 1073741824).toFixed(1) + " GB";
}

export function ago(ts: number | string) {
  const d = typeof ts === "number" ? ts : new Date(ts).getTime();
  const s = Math.floor((Date.now() - d) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400) return Math.floor(s / 3600) + "h ago";
  if (s < 604800) return Math.floor(s / 86400) + "d ago";
  return new Date(d).toLocaleDateString();
}

// ═══════════════════════════════════════════════════════════════
// DESIGN SYSTEM
// ═══════════════════════════════════════════════════════════════

export function Badge({ children, variant = "default" }: { children: React.ReactNode; variant?: string }) {
  const v: Record<string, string> = {
    green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
    red: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25",
    yellow: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
    blue: "bg-[#4a63d8]/10 text-[#4a63d8] border-[#4a63d8]/25",
    orange: "bg-[#4a63d8]/10 text-[#4a63d8] border-[#4a63d8]/25",
    default: "bg-secondary text-muted-foreground border-border",
  };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${v[variant] || v.default}`}>{children}</span>;
}

export function StatusDot({ status }: { status: string }) {
  const colors: Record<string, string> = {
    online: "bg-emerald-400", active: "bg-emerald-400", starting: "bg-amber-400 animate-pulse",
    error: "bg-red-400", stopped: "bg-red-400", past_due: "bg-red-400", cancelling: "bg-amber-400",
  };
  return <span className={`inline-block w-1.5 h-1.5 rounded-full ${colors[status] || "bg-muted-foreground/40"}`} />;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = { online: "green", active: "green", starting: "yellow", error: "red", stopped: "red", past_due: "red", cancelling: "yellow" };
  return (
    <span className="inline-flex items-center gap-1.5">
      <StatusDot status={status} />
      <span className={`text-[11px] ${map[status] ? `text-${map[status] === "green" ? "emerald" : map[status] === "red" ? "red" : "amber"}-500` : "text-muted-foreground"}`}>{status}</span>
    </span>
  );
}

export function Btn({ children, onClick, variant = "secondary", disabled = false, className = "" }: {
  children: React.ReactNode; onClick?: (e?: any) => void; variant?: "primary" | "secondary" | "danger" | "ghost"; disabled?: boolean; className?: string;
}) {
  const styles = {
    primary: "bg-[#191a1d] text-white hover:opacity-90",
    secondary: "border border-border text-muted-foreground hover:text-foreground hover:bg-secondary",
    danger: "border border-destructive/30 text-destructive/80 hover:text-destructive hover:border-destructive/50",
    ghost: "text-muted-foreground hover:text-foreground",
  };
  return (
    <button onClick={onClick} disabled={disabled}
      className={`dash-press inline-flex items-center text-xs font-medium px-3 py-1.5 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed ${styles[variant]} ${className}`}>
      {children}
    </button>
  );
}

export function Input({ value, onChange, placeholder, type = "text", className = "", ...props }: {
  value: string | number; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; placeholder?: string; type?: string; className?: string; [k: string]: unknown;
}) {
  return (
    <input type={type} value={value} onChange={onChange} placeholder={placeholder}
      className={`w-full bg-background border border-input rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-[#4a63d8] transition-colors ${className}`} {...props} />
  );
}

export function Textarea({ value, onChange, placeholder, rows = 6 }: {
  value: string; onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void; placeholder?: string; rows?: number;
}) {
  return (
    <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows}
      className="w-full bg-background border border-input rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-[#4a63d8] transition-colors resize-none" />
  );
}

export function Select({ value, onChange, options, className = "" }: {
  value: string; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; options: { value: string; label: string }[]; className?: string;
}) {
  return (
    <select value={value} onChange={onChange}
      className={`bg-background border border-input rounded-lg px-3 py-2 text-sm text-foreground outline-none focus:border-[#4a63d8] transition-colors ${className}`}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <label className="dash-mono-label block mb-1.5">{children}</label>;
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="font-semibold text-sm text-foreground tracking-tight">{children}</h3>;
}

export function Card({ children, className = "", onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`dash-tile rounded-2xl border border-border bg-card ${onClick ? "cursor-pointer hover:border-[#4a63d8]/40 transition-colors" : ""} ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="px-6 py-4 border-b border-border flex items-center justify-between">
      <SectionTitle>{children}</SectionTitle>
      {action}
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className="py-16 text-center text-muted-foreground text-sm">{text}</div>;
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="w-5 h-5 border-2 border-border border-t-[#4a63d8] rounded-full animate-spin" />
    </div>
  );
}

export function Progress({ value, max, warn = 70, crit = 85 }: { value: number; max: number; warn?: number; crit?: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = pct > crit ? "#ef4444" : pct > warn ? "#f59e0b" : "#10b981";
  return (
    <div className="w-full h-1 rounded-full bg-secondary overflow-hidden">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function MetricRow({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border last:border-0">
      <span className="text-muted-foreground text-sm">{label}</span>
      <div className="text-right">
        <span className="text-foreground text-sm font-semibold">{value}</span>
        {sub && <span className="text-muted-foreground/60 text-xs ml-1.5">{sub}</span>}
      </div>
    </div>
  );
}

export function Th({ children }: { children?: React.ReactNode }) {
  return <th className="text-left px-5 py-3 text-muted-foreground text-[11px] uppercase tracking-wider font-medium">{children}</th>;
}

export function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-5 py-3.5 ${className}`}>{children}</td>;
}

// Re-export motion/AnimatePresence for convenience
export { motion, AnimatePresence };
