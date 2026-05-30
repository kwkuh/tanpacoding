"use client";

import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { PageShell } from "./page-shell";
import { useDash } from "@/lib/dash/store";
import { Sun, Moon, Monitor, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { CoinAvatar, useDashUser } from "../coin-avatar";
import { applyTheme, getTheme, watchSystemTheme, type Theme } from "@/lib/dash/theme";

export function SettingsView() {
  const sessions = useDash((s) => s.sessions);
  const caps = useDash((s) => s.ui.capabilities) ?? { web: true, code: true, plan: true };
  const toggleCapability = useDash((s) => s.toggleCapability);
  const [theme, setTheme] = useState<Theme>("system");
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    setTheme(getTheme());
    return watchSystemTheme();
  }, []);

  function pick(t: Theme) {
    setTheme(t);
    applyTheme(t); // toggles .dark now — smooth via global transition
  }

  function wipe() {
    if (!confirm) {
      setConfirm(true);
      setTimeout(() => setConfirm(false), 4000);
      return;
    }
    localStorage.removeItem("taco-dash-v1");
    location.reload();
  }

  const count = Object.keys(sessions).length;

  return (
    <PageShell title="Settings" subtitle="Workspace preferences">
      <div className="flex flex-col gap-8">
        <Section label="Appearance">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["light", "Light", Sun],
                ["dark", "Dark", Moon],
                ["system", "System", Monitor],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => pick(id)}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-[var(--radius)] border p-4 text-[13px] transition",
                  theme === id
                    ? "border-foreground/30 bg-[oklch(0.965_0.003_255)]"
                    : "border-border hover:bg-secondary"
                )}
              >
                <Icon className="size-4" />
                <span className="font-medium">{label}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section label="Default abilities">
          <div className="flex flex-wrap gap-2">
            {([
              ["plan", "Plan"],
              ["web", "Web + tools"],
              ["code", "Run code"],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                onClick={() => toggleCapability(k)}
                data-on={caps[k] ? "1" : "0"}
                className="dash-cap dash-press"
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-muted-foreground">
            Applied to every new run. Agents plan, use tools, and act — not just chat.
          </p>
        </Section>

        <Section label="Local data">
          <div className="flex items-center justify-between gap-3 rounded-[var(--radius)] border border-border p-4">
            <div>
              <div className="text-sm font-medium">
                {count} run{count === 1 ? "" : "s"} stored on this device
              </div>
              <div className="text-[12px] text-muted-foreground">
                Clearing wipes local history.
              </div>
            </div>
            <button
              onClick={wipe}
              className={cn(
                "dash-press rounded-lg border px-3 py-2 text-[13px] font-medium",
                confirm
                  ? "border-destructive/40 text-destructive"
                  : "border-border text-muted-foreground hover:bg-secondary"
              )}
            >
              <Trash2 className="mr-1 inline size-3.5" />
              {confirm ? "Confirm" : "Clear all"}
            </button>
          </div>
        </Section>

        <Section label="Account">
          <AccountCard />
        </Section>
      </div>
    </PageShell>
  );
}

function AccountCard() {
  const { user, authed } = useDashUser();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3.5 rounded-[var(--radius)] border border-border p-4">
        <CoinAvatar
          name={user?.name ?? ""}
          email={user?.email ?? ""}
          image={user?.image ?? null}
          size={48}
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">
            {authed ? user?.name || "Your account" : "Not signed in"}
          </div>
          <div className="truncate text-[12px] text-muted-foreground">
            {user?.email || "—"}
          </div>
        </div>
        {user?.plan && (
          <span className="dash-lane-chip capitalize">{user.plan} plan</span>
        )}
      </div>
      <a
        href="/login"
        className="dash-press w-fit rounded-[var(--radius)] border border-border px-4 py-2.5 text-sm hover:bg-secondary"
      >
        Log out
      </a>
    </div>
  );
}

function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="dash-mono-label mb-2.5">{label}</div>
      {children}
    </section>
  );
}
