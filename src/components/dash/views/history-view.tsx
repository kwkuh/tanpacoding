"use client";

import { useShallow } from "zustand/react/shallow";
import { useDash, selectSessionList } from "@/lib/dash/store";
import { PageShell } from "./page-shell";
import { relativeTime } from "@/lib/dash/utils";
import { Columns3, Users, Trash2 } from "lucide-react";

export function HistoryView() {
  const sessions = useDash(useShallow(selectSessionList));
  const turns = useDash((s) => s.turns);
  const teamRuns = useDash((s) => s.teamRuns);
  const { setActiveSession, setView, deleteSession } = useDash(
    useShallow((s) => ({
      setActiveSession: s.setActiveSession,
      setView: s.setView,
      deleteSession: s.deleteSession,
    }))
  );

  return (
    <PageShell title="History" subtitle={`${sessions.length} runs on this device`}>
      {sessions.length === 0 ? (
        <p className="py-16 text-center text-[15px] text-muted-foreground">
          No runs yet. Start one from Compare or Team.
        </p>
      ) : (
        <div className="overflow-hidden rounded-[var(--radius)] border border-border">
          {sessions.map((s, i) => {
            const tc = (turns[s.id] ?? []).length;
            const trc = (teamRuns[s.id] ?? []).length;
            return (
              <div
                key={s.id}
                className={`group flex items-center gap-3 px-4 py-3 ${
                  i ? "border-t border-border" : ""
                }`}
              >
                <button
                  onClick={() => {
                    setActiveSession(s.id);
                    setView(trc > tc ? "team" : "compare");
                  }}
                  className="dash-press flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {s.title || "Untitled run"}
                    </div>
                    <div className="text-[12px] text-muted-foreground">
                      {relativeTime(s.updatedAt)}
                    </div>
                  </div>
                  {tc > 0 && (
                    <span className="dash-lane-chip flex items-center gap-1">
                      <Columns3 className="size-3" /> {tc}
                    </span>
                  )}
                  {trc > 0 && (
                    <span className="dash-lane-chip flex items-center gap-1">
                      <Users className="size-3" /> {trc}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => deleteSession(s.id)}
                  className="dash-press text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:text-destructive"
                  title="Delete"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
