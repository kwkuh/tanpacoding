"use client";

import { useEffect } from "react";
import { useDash } from "@/lib/dash/store";
import { newSession } from "@/lib/dash/utils";

/**
 * Global keyboard shortcuts for the dash. Mounted once near the root.
 *
 *   ⌘/Ctrl + K        — new chat
 *   ⌘/Ctrl + /        — focus composer
 *   ⌘/Ctrl + Shift + A — open agent picker
 *   ⌘/Ctrl + ,        — open settings
 *   ⌘/Ctrl + B        — toggle sidebar
 */
export function DashShortcuts() {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      // Ignore when typing into the composer textarea — its own Enter handler runs.
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "TEXTAREA" ||
          target.tagName === "INPUT" ||
          target.isContentEditable);

      const state = useDash.getState();

      if (e.key === "k" && !e.shiftKey) {
        e.preventDefault();
        const s = newSession({ companyId: state.ui.activeCompanyId });
        state.upsertSession(s);
        state.setActiveSession(s.id);
        // focus composer after render
        requestAnimationFrame(() => {
          (document.querySelector('textarea[placeholder^="Send a message"]') as HTMLTextAreaElement | null)?.focus();
        });
        return;
      }

      if (e.key === "/" && !inEditable) {
        e.preventDefault();
        (document.querySelector('textarea[placeholder^="Send a message"]') as HTMLTextAreaElement | null)?.focus();
        return;
      }

      if (e.key === "A" && e.shiftKey) {
        e.preventDefault();
        state.openAgentPicker(true);
        return;
      }

      if (e.key === ",") {
        e.preventDefault();
        state.openSettings(true);
        return;
      }

      if (e.key === "b") {
        e.preventDefault();
        state.toggleSidebar();
        return;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
