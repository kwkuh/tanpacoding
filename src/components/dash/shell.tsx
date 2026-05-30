"use client";

import { useEffect } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { DashSidebar } from "./sidebar";
import { AgentPicker } from "./agent-picker";
import { SettingsDialog } from "./settings-dialog";
import { DashShortcuts } from "./shortcuts";
import { WakeBanner } from "./wake-banner";
import { useDash } from "@/lib/dash/store";
import { fetchAgents, fetchCompanies } from "@/lib/dash/api";
import { Toaster, toast } from "./toast";
import { refreshDashUser } from "./coin-avatar";
import { refreshCredits } from "./credits-badge";

export function DashShell({ children }: { children: React.ReactNode }) {
  const setAgents = useDash((s) => s.setAgents);
  const setCompanies = useDash((s) => s.setCompanies);
  const setActiveCompany = useDash((s) => s.setActiveCompany);
  const activeCompanyId = useDash((s) => s.ui.activeCompanyId);
  const sidebarOpen = useDash((s) => s.ui.sidebarOpen);
  const toggleSidebar = useDash((s) => s.toggleSidebar);
  const setView = useDash((s) => s.setView);

  // Unified settings: /settings (and ?view=) open the in-app view, never a
  // separate page. Old links land here instead of a split-off route.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const v = new URLSearchParams(window.location.search).get("view");
    const valid = ["home", "workspace", "compare", "team", "terminal", "history", "agents", "channels", "billing", "profile", "settings"];
    if (v && valid.includes(v)) {
      setView(v as never);
      const u = new URL(window.location.href);
      u.searchParams.delete("view");
      window.history.replaceState({}, "", u.pathname + u.search + u.hash);
    }
  }, [setView]);

  // Post-payment / cancel / error landings — world-class feedback.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    const checkout = q.get("checkout");
    const err = q.get("error");
    if (!checkout && !err) return;

    if (checkout === "success") {
      toast.success("Payment successful", {
        description: "Your plan & credits are being applied…",
        duration: 5000,
      });
      Promise.all([refreshDashUser(), refreshCredits()]).then(() => {
        toast.success("You're all set", {
          description: "Plan and credits updated.",
          action: { label: "View billing", onClick: () => setView("billing") },
        });
      });
    } else if (checkout === "cancelled" || checkout === "canceled") {
      toast.info("Checkout cancelled", {
        description: "No charge was made. You can upgrade anytime.",
        action: { label: "See plans", onClick: () => setView("billing") },
      });
    } else if (err) {
      toast.error("Something went wrong", {
        description: decodeURIComponent(err).slice(0, 160),
      });
    }

    const u = new URL(window.location.href);
    ["checkout", "error", "session_id"].forEach((k) =>
      u.searchParams.delete(k)
    );
    window.history.replaceState({}, "", u.pathname + u.search + u.hash);
  }, [setView]);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const [agents, companies] = await Promise.all([fetchAgents(), fetchCompanies()]);
      if (cancel) return;
      // Only overwrite if server returned data — keeps any locally seeded demo state.
      if (agents.length) setAgents(agents);
      if (companies.length) setCompanies(companies);
      if (!activeCompanyId && companies[0]) setActiveCompany(companies[0].id);
    })();
    return () => {
      cancel = true;
    };
  }, [setAgents, setCompanies, setActiveCompany, activeCompanyId]);

  return (
    <div className="dash-deck">
    <SidebarProvider open={sidebarOpen} onOpenChange={() => toggleSidebar()}>
      <DashSidebar />
      <SidebarInset className="dash-deck-canvas min-h-screen relative">{children}</SidebarInset>
      <AgentPicker />
      <SettingsDialog />
      <DashShortcuts />
      <WakeBanner />
      <Toaster />
    </SidebarProvider>
    </div>
  );
}
