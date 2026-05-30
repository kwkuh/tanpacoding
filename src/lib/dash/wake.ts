import { useDash } from "./store";

/**
 * Ensure the agent behind a gateway is awake before sending work.
 * Agents sleep when idle (pm2-stopped) to save resources — this wakes
 * them on demand and reflects progress in the store for the UI.
 */
export async function ensureAwake(gatewayUrl?: string | null): Promise<boolean> {
  if (!gatewayUrl) return true; // stub / no real gateway → nothing to wake
  const set = (s: "idle" | "checking" | "waking" | "awake" | "error") =>
    useDash.setState((st) => ({ chat: { ...st.chat, wake: s } }));

  try {
    set("checking");
    // Port is resolved server-side from the session — no client-supplied
    // target. A 401/404 just means no managed runtime → proceed (stub/dev).
    const sr = await fetch("/api/agent/status", { cache: "no-store" });
    if (sr.status === 401 || sr.status === 404) {
      set("idle");
      return true;
    }
    const st = await sr.json();
    if (st.state === "awake") {
      set("awake");
      return true;
    }
    set("waking");
    const w = await fetch("/api/agent/wake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    }).then((r) => r.json());
    set(w.state === "awake" ? "awake" : "error");
    return w.state === "awake";
  } catch {
    set("error");
    return false;
  }
}
