"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  Agent,
  Company,
  Message,
  Session,
  StreamPhase,
  Turn,
  Lane,
  LaneStatus,
  TeamRun,
  TeamPhase,
  TeamSubtask,
  DeckView,
  WsRun,
} from "./types";
import { DEFAULT_LANE_ROLES } from "./types";

interface UIState {
  sidebarOpen: boolean;
  activeSessionId: string | null;
  activeCompanyId: string | null;
  agentPickerOpen: boolean;
  settingsOpen: boolean;
  lanesEnabled: Record<Lane, boolean>;
  laneRoles: Record<Lane, string>;
  capabilities: { web: boolean; code: boolean; plan: boolean };
  view: DeckView;
}

export type Capability = "web" | "code" | "plan";

type WakeState = "idle" | "checking" | "waking" | "awake" | "error";

interface ChatState {
  streaming: StreamPhase;
  streamingMessageId: string | null;
  abortController: AbortController | null;
  wake: WakeState;
}

export interface DashState {
  hydrated: boolean;

  // entities
  sessions: Record<string, Session>;
  messages: Record<string, Message[]>; // keyed by sessionId (legacy single-chat)
  turns: Record<string, Turn[]>; // keyed by sessionId (triple-deck compare)
  teamRuns: Record<string, TeamRun[]>; // keyed by sessionId (team mode)
  wsRuns: Record<string, WsRun[]>; // keyed by sessionId (super workspace)
  terminalLog: Record<string, string>; // keyed by sessionId (cloud terminal)
  agents: Record<string, Agent>;
  companies: Record<string, Company>;

  // ui
  ui: UIState;
  chat: ChatState;

  // hydration
  setHydrated: (v: boolean) => void;

  // session ops
  upsertSession: (s: Session) => void;
  deleteSession: (id: string) => void;
  renameSession: (id: string, title: string) => void;
  setActiveSession: (id: string | null) => void;

  // message ops
  setMessages: (sessionId: string, msgs: Message[]) => void;
  appendMessage: (m: Message) => void;
  patchMessage: (sessionId: string, id: string, patch: Partial<Message>) => void;
  deleteMessage: (sessionId: string, id: string) => void;

  // turn ops (triple-deck)
  addTurn: (t: Turn) => void;
  patchLane: (sessionId: string, turnId: string, lane: Lane, patch: Partial<{ content: string; status: LaneStatus; error: string; startedAt: number; finishedAt: number }>) => void;
  appendLaneContent: (sessionId: string, turnId: string, lane: Lane, chunk: string) => void;
  clearTurns: (sessionId: string) => void;
  toggleLane: (lane: Lane) => void;
  setLaneRole: (lane: Lane, role: string) => void;
  toggleCapability: (cap: Capability) => void;
  setView: (v: DeckView) => void;
  addTeamRun: (r: TeamRun) => void;
  patchTeamRun: (sessionId: string, runId: string, patch: Partial<{ phase: TeamPhase; plan: string; synthesis: string; error: string }>) => void;
  appendTeamField: (sessionId: string, runId: string, field: "plan" | "synthesis", chunk: string) => void;
  setSubtasks: (sessionId: string, runId: string, subs: TeamSubtask[]) => void;
  patchSubtask: (sessionId: string, runId: string, subId: string, patch: Partial<TeamSubtask>) => void;
  appendSubtask: (sessionId: string, runId: string, subId: string, chunk: string) => void;
  addWsRun: (r: WsRun) => void;
  appendWsContent: (sessionId: string, runId: string, chunk: string) => void;
  patchWsRun: (sessionId: string, runId: string, patch: Partial<WsRun>) => void;
  appendTerminal: (sessionId: string, chunk: string) => void;
  clearTerminal: (sessionId: string) => void;

  // agents
  setAgents: (agents: Agent[]) => void;
  addAgent: (a: Agent) => void;
  updateAgent: (id: string, patch: Partial<Agent>) => void;
  removeAgent: (id: string) => void;
  setCompanies: (cs: Company[]) => void;
  setActiveCompany: (id: string | null) => void;

  // ui
  toggleSidebar: () => void;
  openAgentPicker: (open: boolean) => void;
  openSettings: (open: boolean) => void;

  // chat
  setStreaming: (phase: StreamPhase, messageId?: string | null) => void;
  setAbortController: (c: AbortController | null) => void;
  abortStreaming: () => void;
}

export const useDash = create<DashState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      sessions: {},
      messages: {},
      turns: {},
      teamRuns: {},
      wsRuns: {},
      terminalLog: {},
      agents: {},
      companies: {},
      ui: {
        sidebarOpen: true,
        activeSessionId: null,
        activeCompanyId: null,
        agentPickerOpen: false,
        settingsOpen: false,
        lanesEnabled: { taco: true, openclaw: true, hermes: true },
        laneRoles: { ...DEFAULT_LANE_ROLES },
        capabilities: { web: true, code: true, plan: true },
        view: "home",
      },
      chat: { streaming: "idle", streamingMessageId: null, abortController: null, wake: "idle" },

      setHydrated: (v) => set({ hydrated: v }),

      upsertSession: (s) =>
        set((st) => ({ sessions: { ...st.sessions, [s.id]: s } })),
      deleteSession: (id) =>
        set((st) => {
          const { [id]: _, ...rest } = st.sessions;
          const { [id]: __, ...msgRest } = st.messages;
          return {
            sessions: rest,
            messages: msgRest,
            ui: {
              ...st.ui,
              activeSessionId: st.ui.activeSessionId === id ? null : st.ui.activeSessionId,
            },
          };
        }),
      renameSession: (id, title) =>
        set((st) => {
          const s = st.sessions[id];
          if (!s) return {};
          return {
            sessions: { ...st.sessions, [id]: { ...s, title, updatedAt: Date.now() } },
          };
        }),
      setActiveSession: (id) =>
        set((st) => ({ ui: { ...st.ui, activeSessionId: id } })),

      setMessages: (sessionId, msgs) =>
        set((st) => ({ messages: { ...st.messages, [sessionId]: msgs } })),
      appendMessage: (m) =>
        set((st) => {
          const cur = st.messages[m.sessionId] ?? [];
          // touch session updatedAt
          const session = st.sessions[m.sessionId];
          const sessions = session
            ? { ...st.sessions, [m.sessionId]: { ...session, updatedAt: Date.now() } }
            : st.sessions;
          return {
            messages: { ...st.messages, [m.sessionId]: [...cur, m] },
            sessions,
          };
        }),
      patchMessage: (sessionId, id, patch) =>
        set((st) => {
          const cur = st.messages[sessionId];
          if (!cur) return {};
          return {
            messages: {
              ...st.messages,
              [sessionId]: cur.map((m) => (m.id === id ? { ...m, ...patch } : m)),
            },
          };
        }),
      deleteMessage: (sessionId, id) =>
        set((st) => {
          const cur = st.messages[sessionId];
          if (!cur) return {};
          return {
            messages: { ...st.messages, [sessionId]: cur.filter((m) => m.id !== id) },
          };
        }),

      addTurn: (t) =>
        set((st) => {
          const cur = st.turns[t.sessionId] ?? [];
          const session = st.sessions[t.sessionId];
          const sessions = session
            ? { ...st.sessions, [t.sessionId]: { ...session, updatedAt: Date.now() } }
            : st.sessions;
          return { turns: { ...st.turns, [t.sessionId]: [...cur, t] }, sessions };
        }),
      patchLane: (sessionId, turnId, lane, patch) =>
        set((st) => {
          const cur = st.turns[sessionId];
          if (!cur) return {};
          return {
            turns: {
              ...st.turns,
              [sessionId]: cur.map((t) =>
                t.id === turnId
                  ? { ...t, lanes: { ...t.lanes, [lane]: { ...t.lanes[lane], ...patch } } }
                  : t
              ),
            },
          };
        }),
      appendLaneContent: (sessionId, turnId, lane, chunk) =>
        set((st) => {
          const cur = st.turns[sessionId];
          if (!cur) return {};
          return {
            turns: {
              ...st.turns,
              [sessionId]: cur.map((t) =>
                t.id === turnId
                  ? {
                      ...t,
                      lanes: {
                        ...t.lanes,
                        [lane]: {
                          ...t.lanes[lane],
                          content: t.lanes[lane].content + chunk,
                        },
                      },
                    }
                  : t
              ),
            },
          };
        }),
      clearTurns: (sessionId) =>
        set((st) => ({ turns: { ...st.turns, [sessionId]: [] } })),
      toggleLane: (lane) =>
        set((st) => ({
          ui: {
            ...st.ui,
            lanesEnabled: {
              ...st.ui.lanesEnabled,
              [lane]: !st.ui.lanesEnabled[lane],
            },
          },
        })),
      setLaneRole: (lane, role) =>
        set((st) => ({
          ui: {
            ...st.ui,
            laneRoles: { ...st.ui.laneRoles, [lane]: role },
          },
        })),
      toggleCapability: (cap) =>
        set((st) => ({
          ui: {
            ...st.ui,
            capabilities: {
              ...st.ui.capabilities,
              [cap]: !st.ui.capabilities[cap],
            },
          },
        })),

      setView: (v) => set((st) => ({ ui: { ...st.ui, view: v } })),

      addTeamRun: (r) =>
        set((st) => {
          const cur = st.teamRuns[r.sessionId] ?? [];
          const session = st.sessions[r.sessionId];
          const sessions = session
            ? { ...st.sessions, [r.sessionId]: { ...session, updatedAt: Date.now() } }
            : st.sessions;
          return { teamRuns: { ...st.teamRuns, [r.sessionId]: [...cur, r] }, sessions };
        }),
      patchTeamRun: (sessionId, runId, patch) =>
        set((st) => {
          const cur = st.teamRuns[sessionId];
          if (!cur) return {};
          return {
            teamRuns: {
              ...st.teamRuns,
              [sessionId]: cur.map((r) => (r.id === runId ? { ...r, ...patch } : r)),
            },
          };
        }),
      appendTeamField: (sessionId, runId, field, chunk) =>
        set((st) => {
          const cur = st.teamRuns[sessionId];
          if (!cur) return {};
          return {
            teamRuns: {
              ...st.teamRuns,
              [sessionId]: cur.map((r) =>
                r.id === runId ? { ...r, [field]: (r[field] || "") + chunk } : r
              ),
            },
          };
        }),
      setSubtasks: (sessionId, runId, subs) =>
        set((st) => {
          const cur = st.teamRuns[sessionId];
          if (!cur) return {};
          return {
            teamRuns: {
              ...st.teamRuns,
              [sessionId]: cur.map((r) =>
                r.id === runId ? { ...r, subtasks: subs } : r
              ),
            },
          };
        }),
      patchSubtask: (sessionId, runId, subId, patch) =>
        set((st) => {
          const cur = st.teamRuns[sessionId];
          if (!cur) return {};
          return {
            teamRuns: {
              ...st.teamRuns,
              [sessionId]: cur.map((r) =>
                r.id === runId
                  ? {
                      ...r,
                      subtasks: r.subtasks.map((s) =>
                        s.id === subId ? { ...s, ...patch } : s
                      ),
                    }
                  : r
              ),
            },
          };
        }),
      appendSubtask: (sessionId, runId, subId, chunk) =>
        set((st) => {
          const cur = st.teamRuns[sessionId];
          if (!cur) return {};
          return {
            teamRuns: {
              ...st.teamRuns,
              [sessionId]: cur.map((r) =>
                r.id === runId
                  ? {
                      ...r,
                      subtasks: r.subtasks.map((s) =>
                        s.id === subId ? { ...s, content: s.content + chunk } : s
                      ),
                    }
                  : r
              ),
            },
          };
        }),

      addWsRun: (r) =>
        set((st) => {
          const cur = st.wsRuns[r.sessionId] ?? [];
          const session = st.sessions[r.sessionId];
          const sessions = session
            ? { ...st.sessions, [r.sessionId]: { ...session, updatedAt: Date.now() } }
            : st.sessions;
          return { wsRuns: { ...st.wsRuns, [r.sessionId]: [...cur, r] }, sessions };
        }),
      appendWsContent: (sessionId, runId, chunk) =>
        set((st) => {
          const cur = st.wsRuns[sessionId];
          if (!cur) return {};
          return {
            wsRuns: {
              ...st.wsRuns,
              [sessionId]: cur.map((r) =>
                r.id === runId ? { ...r, content: r.content + chunk } : r
              ),
            },
          };
        }),
      patchWsRun: (sessionId, runId, patch) =>
        set((st) => {
          const cur = st.wsRuns[sessionId];
          if (!cur) return {};
          return {
            wsRuns: {
              ...st.wsRuns,
              [sessionId]: cur.map((r) =>
                r.id === runId ? { ...r, ...patch } : r
              ),
            },
          };
        }),
      appendTerminal: (sessionId, chunk) =>
        set((st) => ({
          terminalLog: {
            ...st.terminalLog,
            [sessionId]: (st.terminalLog[sessionId] ?? "") + chunk,
          },
        })),
      clearTerminal: (sessionId) =>
        set((st) => ({
          terminalLog: { ...st.terminalLog, [sessionId]: "" },
        })),

      setAgents: (agents) =>
        set((st) => {
          // keep user-created (custom) agents; replace server-synced ones
          const custom = Object.values(st.agents).filter((a) => a.custom);
          const next = Object.fromEntries(agents.map((a) => [a.id, a]));
          for (const c of custom) next[c.id] = c;
          return { agents: next };
        }),
      addAgent: (a) =>
        set((st) => ({ agents: { ...st.agents, [a.id]: a } })),
      updateAgent: (id, patch) =>
        set((st) => {
          const cur = st.agents[id];
          if (!cur) return {};
          return { agents: { ...st.agents, [id]: { ...cur, ...patch } } };
        }),
      removeAgent: (id) =>
        set((st) => {
          const { [id]: _, ...rest } = st.agents;
          return { agents: rest };
        }),
      setCompanies: (cs) =>
        set({ companies: Object.fromEntries(cs.map((c) => [c.id, c])) }),
      setActiveCompany: (id) =>
        set((st) => ({ ui: { ...st.ui, activeCompanyId: id } })),

      toggleSidebar: () =>
        set((st) => ({ ui: { ...st.ui, sidebarOpen: !st.ui.sidebarOpen } })),
      openAgentPicker: (open) =>
        set((st) => ({ ui: { ...st.ui, agentPickerOpen: open } })),
      openSettings: (open) =>
        set((st) => ({ ui: { ...st.ui, settingsOpen: open } })),

      setStreaming: (phase, messageId = null) =>
        set((st) => ({
          chat: { ...st.chat, streaming: phase, streamingMessageId: messageId },
        })),
      setAbortController: (c) =>
        set((st) => ({ chat: { ...st.chat, abortController: c } })),
      abortStreaming: () => {
        const c = get().chat.abortController;
        if (c) c.abort();
        set((st) => ({
          chat: { streaming: "idle", streamingMessageId: null, abortController: null, wake: "idle" },
        }));
      },
    }),
    {
      name: "taco-dash-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        sessions: s.sessions,
        messages: s.messages,
        turns: s.turns,
        teamRuns: s.teamRuns,
        wsRuns: s.wsRuns,
        terminalLog: s.terminalLog,
        agents: Object.fromEntries(Object.entries(s.agents).filter(([, a]) => (a as { custom?: boolean }).custom)),
        ui: { ...s.ui, agentPickerOpen: false, settingsOpen: false },
      }),
      version: 2,
      // Keep pre-deck persisted data; `merge` below normalizes the shape.
      migrate: (persisted) => persisted as DashState,
      // Older persisted blobs (pre-deck) lack `turns` and `ui.lanesEnabled`.
      // Zustand's default merge is shallow, so a persisted `ui` would clobber
      // the initial one and drop `lanesEnabled` → client crash. Deep-merge the
      // bits the deck relies on.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<DashState>;
        return {
          ...current,
          ...p,
          turns: p.turns ?? current.turns ?? {},
          teamRuns: p.teamRuns ?? current.teamRuns ?? {},
          wsRuns: p.wsRuns ?? current.wsRuns ?? {},
          terminalLog: p.terminalLog ?? current.terminalLog ?? {},
          agents: { ...(current.agents ?? {}), ...(p.agents ?? {}) },
          messages: p.messages ?? current.messages ?? {},
          sessions: p.sessions ?? current.sessions ?? {},
          ui: {
            ...current.ui,
            ...(p.ui ?? {}),
            lanesEnabled: {
              ...current.ui.lanesEnabled,
              ...((p.ui as DashState["ui"] | undefined)?.lanesEnabled ?? {}),
            },
            laneRoles: {
              ...current.ui.laneRoles,
              ...((p.ui as DashState["ui"] | undefined)?.laneRoles ?? {}),
            },
            capabilities: {
              ...current.ui.capabilities,
              ...((p.ui as DashState["ui"] | undefined)?.capabilities ?? {}),
            },
            view: (p.ui as DashState["ui"] | undefined)?.view ?? current.ui.view,
          },
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

// ── Selectors ────────────────────────────────────────────────────────

export const selectSessionList = (s: DashState): Session[] =>
  Object.values(s.sessions).sort((a, b) => b.updatedAt - a.updatedAt);

export const selectActiveSession = (s: DashState): Session | null => {
  const id = s.ui.activeSessionId;
  return id ? s.sessions[id] ?? null : null;
};

export const selectActiveMessages = (s: DashState): Message[] => {
  const id = s.ui.activeSessionId;
  return id ? s.messages[id] ?? [] : [];
};

export const selectActiveTerminal = (s: DashState): string => {
  const id = s.ui.activeSessionId;
  return id ? s.terminalLog?.[id] ?? "" : "";
};

export const selectActiveWsRuns = (s: DashState): WsRun[] => {
  const id = s.ui.activeSessionId;
  return id ? s.wsRuns?.[id] ?? [] : [];
};

export const selectActiveTeamRuns = (s: DashState): TeamRun[] => {
  const id = s.ui.activeSessionId;
  return id ? s.teamRuns?.[id] ?? [] : [];
};

export const selectActiveTurns = (s: DashState): Turn[] => {
  const id = s.ui.activeSessionId;
  return id ? s.turns?.[id] ?? [] : [];
};

export const DEFAULT_LANES_ENABLED = { taco: true, openclaw: true, hermes: true };

export const selectAgentList = (s: DashState): Agent[] =>
  Object.values(s.agents);

export const selectCompanyAgents = (s: DashState, companyId: string | null): Agent[] =>
  companyId ? Object.values(s.agents).filter((a) => a.companyId === companyId) : [];
