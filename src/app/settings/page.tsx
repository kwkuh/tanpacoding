"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Settings is NOT a separate page — it lives inside the dashboard.
 * This route forwards into the unified in-app Settings view so there
 * is a single settings surface (no split-off page).
 */
export default function SettingsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/?view=settings");
  }, [router]);
  return (
    <div className="dash-deck flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="dash-mono-label">Opening settings...</span>
        <a href="/login?next=/settings" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
          Sign in if this does not continue
        </a>
      </div>
    </div>
  );
}
