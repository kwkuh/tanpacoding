import type { Agent } from "./types";

// Best-effort DB sync for per-user dashboard agents. Logged-in users get
// their agents persisted server-side (renamable, synced across devices);
// anonymous users silently no-op and keep the localStorage copy only.

export async function loadRemoteAgents(): Promise<Agent[] | null> {
  try {
    const r = await fetch("/api/user/agents", { cache: "no-store" });
    if (!r.ok) return null; // 401 anon → keep local only
    const j = await r.json();
    return Array.isArray(j.agents) ? (j.agents as Agent[]) : null;
  } catch {
    return null;
  }
}

export async function pushAgent(a: Agent): Promise<void> {
  try {
    await fetch("/api/user/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(a),
    });
  } catch {
    /* offline → local copy still holds */
  }
}

export async function patchAgent(
  id: string,
  patch: Partial<Agent>
): Promise<void> {
  try {
    await fetch("/api/user/agents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, patch }),
    });
  } catch {
    /* offline */
  }
}

export async function deleteAgentRemote(id: string): Promise<void> {
  try {
    await fetch(`/api/user/agents?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  } catch {
    /* offline */
  }
}
