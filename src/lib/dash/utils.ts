import type { Session } from "./types";

export function newId(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function newSession(partial: Partial<Session> = {}): Session {
  const now = Date.now();
  return {
    id: newId("s"),
    title: partial.title ?? "New chat",
    agentId: partial.agentId ?? null,
    companyId: partial.companyId ?? null,
    model: partial.model,
    systemPrompt: partial.systemPrompt,
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
}

type Bucket = "Pinned" | "Today" | "Yesterday" | "This week" | "This month" | "Older";

const DAY = 24 * 60 * 60 * 1000;

export function bucketSessions(sessions: Session[]): Array<{ bucket: Bucket; items: Session[] }> {
  const now = Date.now();
  const today0 = new Date();
  today0.setHours(0, 0, 0, 0);
  const todayStart = today0.getTime();

  const groups: Record<Bucket, Session[]> = {
    Pinned: [],
    Today: [],
    Yesterday: [],
    "This week": [],
    "This month": [],
    Older: [],
  };

  for (const s of sessions) {
    if (s.pinned) {
      groups.Pinned.push(s);
      continue;
    }
    const d = s.updatedAt;
    if (d >= todayStart) groups.Today.push(s);
    else if (d >= todayStart - DAY) groups.Yesterday.push(s);
    else if (now - d < 7 * DAY) groups["This week"].push(s);
    else if (now - d < 30 * DAY) groups["This month"].push(s);
    else groups.Older.push(s);
  }

  const order: Bucket[] = ["Pinned", "Today", "Yesterday", "This week", "This month", "Older"];
  return order
    .filter((b) => groups[b].length > 0)
    .map((bucket) => ({ bucket, items: groups[bucket] }));
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "just now";
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3600_000)}h`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d`;
  return new Date(ts).toLocaleDateString();
}
