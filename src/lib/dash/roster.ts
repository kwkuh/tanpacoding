import {
  LANES,
  LANE_META,
  DEFAULT_LANE_ROLES,
  type Lane,
  type Agent,
} from "./types";
import type { DashState } from "./store";

export interface TeamMember {
  id: string; // lane id or custom agent id
  name: string; // display name
  role: string; // team role
  lane: Lane; // backend it actually routes through
  isLead: boolean; // the orchestrator
  isDefault: boolean; // one of the 3 built-in runtimes
  emoji?: string;
}

/** Which real backend lane a custom agent's model maps to. */
export function laneForModel(model?: string): Lane {
  switch (model) {
    case "openclaw/main":
      return "taco";
    case "Hermes-4-405B":
      return "hermes";
    case "openclaw/default":
      return "openclaw";
    default:
      return "openclaw";
  }
}

const MAX_EXECUTORS = 6;

/**
 * The live team roster: the 3 built-in runtimes (roles user-overridable
 * via ui.laneRoles) PLUS every custom agent flagged into the team. TACO
 * is always the lead/orchestrator. The team auto-grows as agents are
 * created — executors are capped to keep planning robust.
 */
export function buildRoster(
  agents: Record<string, Agent>,
  laneRoles?: Record<Lane, string>
): TeamMember[] {
  const roles = laneRoles ?? DEFAULT_LANE_ROLES;
  const defaults: TeamMember[] = LANES.map((l) => ({
    id: l,
    name: LANE_META[l].label,
    role: roles[l] || DEFAULT_LANE_ROLES[l],
    lane: l,
    isLead: l === "taco",
    isDefault: true,
  }));

  const customs: TeamMember[] = Object.values(agents)
    .filter(
      (a: Agent) =>
        (a as { custom?: boolean }).custom && a.teamEnabled !== false
    )
    .map((a: Agent) => ({
      id: a.id,
      name: a.name || "Agent",
      role: a.role || a.specialty || "Specialist",
      lane: laneForModel(a.model),
      isLead: false,
      isDefault: false,
      emoji: a.profile?.emoji,
    }));

  const all = [...defaults, ...customs];
  const lead = all.find((m) => m.isLead) ?? all[0];
  const executors = all.filter((m) => m !== lead).slice(0, MAX_EXECUTORS);
  return [lead, ...executors];
}

export function getTeamRoster(s: DashState): TeamMember[] {
  return buildRoster(s.agents, s.ui.laneRoles);
}

export function rosterLead(roster: TeamMember[]): TeamMember {
  return roster.find((m) => m.isLead) ?? roster[0];
}

export function rosterExecutors(roster: TeamMember[]): TeamMember[] {
  const lead = rosterLead(roster);
  return roster.filter((m) => m !== lead);
}
