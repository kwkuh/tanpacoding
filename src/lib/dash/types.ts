// Lean type subset for the v2 dashboard. Decoupled from the legacy
// openclaw-flavored types in `@/types` so we can iterate without churn.

export type Role = "user" | "assistant" | "system";

export type StreamPhase = "idle" | "connecting" | "streaming" | "error";

export interface Attachment {
  id: string;
  type: "image" | "file";
  name: string;
  mimeType: string;
  size: number;
  url: string;
}

export interface Message {
  id: string;
  sessionId: string;
  role: Role;
  content: string;
  attachments?: Attachment[];
  createdAt: number;
  // assistant messages only
  agentId?: string;
  model?: string;
  pending?: boolean;
  error?: string;
}

export interface Session {
  id: string;
  title: string;
  agentId: string | null;
  companyId: string | null;
  model?: string;
  systemPrompt?: string;
  lane?: Lane; // chosen single agent for a dedicated chat
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ServerTier = "nano" | "standard" | "performance" | "gpu";
export type ServerRegion = "sg" | "us" | "eu" | "id";

export interface ServerSpec {
  tier: ServerTier;
  region: ServerRegion;
  vcpu: number;
  ramGb: number;
  diskGb: number;
  gpu?: string;
  idleSleepMin: number; // auto-hibernate after N idle minutes
}

export const TIER_SPECS: Record<ServerTier, Omit<ServerSpec, "region" | "idleSleepMin">> = {
  nano: { tier: "nano", vcpu: 1, ramGb: 2, diskGb: 20 },
  standard: { tier: "standard", vcpu: 2, ramGb: 4, diskGb: 40 },
  performance: { tier: "performance", vcpu: 4, ramGb: 8, diskGb: 80 },
  gpu: { tier: "gpu", vcpu: 8, ramGb: 32, diskGb: 160, gpu: "1× L4 24GB" },
};

export interface AgentProfile {
  emoji?: string;
  tagline?: string;
  temperature?: number; // 0–1
  maxTokens?: number;
  tools?: { web: boolean; code: boolean; files: boolean; vision: boolean };
}

export interface Agent {
  id: string;
  companyId: string;
  name: string;
  avatar?: string;
  description: string;
  specialty: string;
  systemPrompt?: string;
  model?: string;
  role?: string; // free-form team role (e.g. "Researcher", "QA")
  teamEnabled?: boolean; // part of the auto-growing team (default true)
  custom?: boolean; // user-created in the dashboard
  profile?: AgentProfile;
  server?: ServerSpec;
  provisionState?: "none" | "provisioning" | "ready" | "error";
  createdAt?: number;
}

// Suggested roles — free text is also allowed.
export const ROLE_PRESETS: string[] = [
  "Team Lead",
  "Researcher",
  "Builder",
  "Writer",
  "Designer",
  "Analyst",
  "QA / Reviewer",
  "Strategist",
  "Data",
  "Ops",
];

// Default roles for the three built-in runtimes (user-overridable).
export const DEFAULT_LANE_ROLES: Record<Lane, string> = {
  taco: "Team Lead",
  openclaw: "Builder",
  hermes: "Researcher",
};

export interface Company {
  id: string;
  name: string;
  logo?: string;
  gatewayUrl?: string;
  model?: string;
}

// ── Triple-agent command deck ───────────────────────────────────────

export type Lane = "taco" | "openclaw" | "hermes";

export const LANES: Lane[] = ["taco", "openclaw", "hermes"];

export const LANE_META: Record<
  Lane,
  { label: string; tagline: string; model: string }
> = {
  taco: { label: "TACO", tagline: "Native agent runtime", model: "taco-core" },
  openclaw: { label: "OPENCLAW", tagline: "Open gateway", model: "openclaw-gw" },
  hermes: { label: "HERMES", tagline: "Speed orchestrator", model: "hermes-orch" },
};

export type LaneStatus = "idle" | "streaming" | "done" | "error" | "aborted";

export interface LaneState {
  content: string;
  status: LaneStatus;
  error?: string;
  startedAt?: number;
  finishedAt?: number;
}

export interface Turn {
  id: string;
  sessionId: string;
  prompt: string;
  createdAt: number;
  lanes: Record<Lane, LaneState>;
}

// ── Team mode (3 agents as one team) ────────────────────────────────

export type TeamPhase = "planning" | "executing" | "synthesizing" | "done" | "error";

export interface TeamSubtask {
  id: string;
  owner: Lane; // backend lane it routes through (real upstream)
  ownerName: string; // display name (lane label or custom agent name)
  role?: string; // the member's team role
  title: string;
  content: string;
  status: LaneStatus;
}

export interface TeamRun {
  id: string;
  sessionId: string;
  prompt: string;
  createdAt: number;
  phase: TeamPhase;
  plan: string; // TACO's orchestration plan (raw)
  subtasks: TeamSubtask[];
  synthesis: string; // TACO's final unified answer
  error?: string;
}

// ── Super Workspace ─────────────────────────────────────────────────

export interface WsRun {
  id: string;
  sessionId: string;
  prompt: string;
  agent: Lane;
  content: string;
  status: LaneStatus;
  createdAt: number;
  error?: string;
}

export type ArtifactKind =
  | "code"
  | "html"
  | "doc"
  | "image"
  | "video"
  | "audio";

export interface Artifact {
  id: string;
  title: string;
  lang: string; // html | tsx | py | json | md | png | mp4 ...
  code: string; // source for code/doc; empty for media
  url?: string; // media src (image/video/audio) — http(s) or data:
  kind: ArtifactKind;
  previewable: boolean; // html/media → live preview
}

export type Modality = "text" | "code" | "image" | "video" | "audio";

export type DeckView =
  | "home"
  | "workspace"
  | "compare"
  | "team"
  | "terminal"
  | "history"
  | "agents"
  | "channels"
  | "billing"
  | "profile"
  | "settings";
