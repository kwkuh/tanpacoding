"use client";
import { useState, useEffect, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence, api, Badge, useAdminToken } from "./_components/shared";
import type { UnifiedStats } from "./_components/shared";

const TABS: { id: string; label: string; shortLabel?: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "agents", label: "Agents" },
  { id: "llm", label: "AI / LLM", shortLabel: "AI" },
  { id: "users", label: "Users" },
  { id: "subscriptions", label: "Subscriptions", shortLabel: "Subs" },
  { id: "servers", label: "Servers", shortLabel: "Srv" },
  { id: "integrations", label: "Integrations", shortLabel: "Integ." },
  { id: "email", label: "Email", shortLabel: "Mail" },
  { id: "system", label: "System", shortLabel: "Sys" },
  { id: "profile", label: "Profile", shortLabel: "Prof" },
  { id: "credentials", label: "Credentials", shortLabel: "Keys" },
  { id: "waitlist", label: "Waitlist", shortLabel: "WL" },
  { id: "geo", label: "Geo" },
  { id: "logs", label: "Logs" },
  { id: "settings", label: "Settings", shortLabel: "Set" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState("");
  const [stats, setStats] = useState<UnifiedStats | null>(null);

  const token = (typeof window !== "undefined" ? localStorage.getItem("ab_admin_token") : null) || password;
  const activeTab = pathname.replace("/admin/", "").split("/")[0] || "overview";

  useEffect(() => {
    const s = localStorage.getItem("ab_admin_token");
    if (s) { setPassword(s); setAuthed(true); }
  }, []);

  // Redirect bare /admin to /admin/overview
  useEffect(() => {
    if (authed && pathname === "/admin") {
      router.replace("/admin/overview");
    }
  }, [authed, pathname, router]);

  useEffect(() => {
    if (!authed) return;
    const t = localStorage.getItem("ab_admin_token") || password;
    const fetchStats = () => api("/api/admin/unified-stats", t).then(setStats).catch(() => {});
    fetchStats();
    const iv = setInterval(fetchStats, 30000);
    return () => clearInterval(iv);
  }, [authed, password]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (res.ok) { setAuthed(true); localStorage.setItem("ab_admin_token", password); } else { setError("Wrong password"); }
  };

  // ─── LOGIN ───
  if (!authed) {
    return (
      <div className="dash-deck admin-deck min-h-screen flex items-center justify-center px-6">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-sm">
          <div className="flex items-center gap-2.5 justify-center mb-10">
            <div className="dash-deck-mono flex size-8 items-center justify-center rounded-lg text-sm">A</div>
            <span className="text-lg font-semibold tracking-tight">TanpaCoding</span>
          </div>
          <div className="rounded-2xl border border-border bg-card p-8 dash-tile">
            <h1 className="dash-deck-title text-2xl mb-1">Command Center</h1>
            <p className="text-muted-foreground text-sm mb-8">Enter admin password to continue</p>
            <form onSubmit={login} className="flex flex-col gap-4">
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••••" autoFocus
                className="w-full bg-background border border-input rounded-lg px-4 py-3 text-foreground outline-none focus:border-[#4a63d8] transition-colors placeholder:text-muted-foreground" />
              {error && <p className="text-destructive text-sm">{error}</p>}
              <button type="submit"
                className="dash-press w-full inline-flex items-center justify-center bg-[#191a1d] text-white font-medium py-2.5 px-5 rounded-lg text-sm">
                Sign in →
              </button>
            </form>
          </div>
          <p className="text-center text-muted-foreground/50 text-xs mt-6">© 2026 TanpaCoding</p>
        </motion.div>
      </div>
    );
  }

  const agentErrors = stats?.agents.byStatus["error"] || 0;

  return (
    <div className="dash-deck admin-deck min-h-screen">
      {/* Top nav */}
      <nav className="dash-deck-chrome sticky top-0 z-50 border-b border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col px-4 py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="dash-deck-mono flex size-7 items-center justify-center rounded-lg text-[13px]">A</div>
              <span className="text-base font-semibold tracking-tight">TanpaCoding</span>
              <span className="dash-lane-chip">ADMIN</span>
            </div>
            {stats && (
              <div className="hidden md:flex items-center gap-5 text-xs text-muted-foreground">
                <span>{stats.agents.total} agents</span>
                <span>{stats.saasUsers.total} users</span>
                <span>{stats.app.messages.toLocaleString()} msgs</span>
              </div>
            )}
            <div className="flex items-center gap-3">
              <a href="/" className="dash-press text-sm text-muted-foreground hover:text-foreground transition-colors hidden sm:block">App</a>
              <button onClick={() => { localStorage.removeItem("ab_admin_token"); setAuthed(false); }}
                className="dash-press text-sm text-muted-foreground hover:text-foreground transition-colors">
                Sign out
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Tab bar */}
      <div className="dash-deck-chrome border-b border-border sticky top-[57px] z-40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex gap-0 overflow-x-auto scrollbar-hidden -mb-px scroll-smooth">
            {TABS.map(t => (
              <Link key={t.id} href={`/admin/${t.id}`}
                className={`dash-press relative px-3.5 py-3 text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap ${
                  activeTab === t.id ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}>
                <span className="sm:hidden">{t.shortLabel || t.label}</span>
                <span className="hidden sm:inline">{t.label}</span>
                {t.id === "agents" && agentErrors > 0 && (
                  <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-destructive/15 text-destructive text-[9px] font-bold">{agentErrors}</span>
                )}
                {activeTab === t.id && (
                  <motion.div layoutId="tab-indicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#4a63d8]" transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                )}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="dash-deck-canvas mx-auto max-w-6xl px-3 sm:px-6 py-6 sm:py-8">
        <AnimatePresence mode="wait">
          <motion.div key={activeTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-12">
        <div className="mx-auto max-w-6xl px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="dash-deck-mono h-4 w-4 rounded flex items-center justify-center text-[8px]">A</div>
            TanpaCoding Command Center
          </div>
          <div className="flex items-center gap-4 text-[10px] text-muted-foreground/60">
            <span>v2.0</span>
            <a href="https://tanpacoding.com" target="_blank" className="hover:text-foreground transition-colors">tanpacoding.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
