"use client";

import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useDash } from "@/lib/dash/store";
import { Settings as SettingsIcon, Sun, Moon, Monitor, Trash2, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "system" | "light" | "dark";

function getStoredTheme(): Theme {
  if (typeof window === "undefined") return "system";
  return (localStorage.getItem("taco-dash-theme") as Theme) || "system";
}

function applyTheme(t: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isDark =
    t === "dark" ||
    (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", isDark);
  localStorage.setItem("taco-dash-theme", t);
}

export function SettingsDialog() {
  const open = useDash((s) => s.ui.settingsOpen);
  const { openSettings } = useDash(
    useShallow((s) => ({ openSettings: s.openSettings }))
  );
  const sessions = useDash((s) => s.sessions);
  const [theme, setTheme] = useState<Theme>("system");
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    setTheme(getStoredTheme());
  }, []);

  function pick(t: Theme) {
    setTheme(t);
    applyTheme(t);
  }

  function wipeLocal() {
    if (!confirmWipe) {
      setConfirmWipe(true);
      setTimeout(() => setConfirmWipe(false), 4000);
      return;
    }
    localStorage.removeItem("taco-dash-v1");
    location.reload();
  }

  const sessionCount = Object.keys(sessions).length;

  return (
    <Dialog open={open} onOpenChange={openSettings}>
      <DialogContent className="dash-deck dash-deck-overlay max-w-lg gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0">
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <SettingsIcon className="size-4" /> Settings
          </DialogTitle>
          <DialogDescription>
            Manage appearance, local data, and account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 px-5 py-5">
          <section>
            <Label className="mb-2 block text-xs uppercase tracking-wide text-muted-foreground">
              Appearance
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "light", label: "Light", Icon: Sun },
                  { id: "dark", label: "Dark", Icon: Moon },
                  { id: "system", label: "System", Icon: Monitor },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => pick(id)}
                  className={cn(
                    "dash-tile flex flex-col items-center gap-2 rounded-xl p-3.5 text-xs transition-all",
                    theme === id && "!border-primary/50 !bg-accent"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 transition",
                      theme === id ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  <span className="font-semibold tracking-tight">{label}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <Label className="mb-2 block text-xs uppercase tracking-wide text-muted-foreground">
              Local data
            </Label>
            <div className="rounded-lg border bg-card p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium">
                    {sessionCount} conversation{sessionCount === 1 ? "" : "s"} on this device
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Sessions are stored locally. Clearing wipes them.
                  </div>
                </div>
                <Button
                  variant={confirmWipe ? "destructive" : "outline"}
                  size="sm"
                  onClick={wipeLocal}
                >
                  <Trash2 className="size-3.5" />
                  {confirmWipe ? "Click again to confirm" : "Clear all"}
                </Button>
              </div>
            </div>
          </section>

          <section>
            <Label className="mb-2 block text-xs uppercase tracking-wide text-muted-foreground">
              Account
            </Label>
            <div className="flex flex-col gap-2">
              <Button variant="outline" asChild>
                <a href="/?view=settings">Open account settings</a>
              </Button>
              <Button variant="outline" asChild>
                <a href="/login">
                  <LogOut className="size-3.5" /> Log out
                </a>
              </Button>
            </div>
          </section>
        </div>

        <DialogFooter className="border-t px-5 py-3">
          <div className="flex w-full items-center justify-between text-xs text-muted-foreground">
            <span>TanpaCoding · /dash v2</span>
            <Button size="sm" variant="ghost" onClick={() => openSettings(false)}>
              Done
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
