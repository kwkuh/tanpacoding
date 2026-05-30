import { useDash } from "./store";
import { newId } from "./utils";
import { streamChat } from "./api";
import { ensureAwake } from "./wake";
import { getTeamRoster, rosterLead, rosterExecutors } from "./roster";
import type { TeamRun, TeamSubtask } from "./types";

/**
 * Team mode — a flexible, auto-growing team works as ONE unit:
 *
 *   1. PLAN     The lead (TACO) breaks the task into one subtask per
 *               teammate and assigns each by name.
 *   2. EXECUTE  Every teammate runs its subtask in parallel on its own
 *               real backend lane, with its configured role/persona.
 *   3. SYNTH    The lead merges every contribution into one final answer.
 *
 * The roster is the 3 built-in runtimes PLUS every custom agent flagged
 * into the team — so creating an agent automatically enlarges the team.
 */
export async function runTeam(sessionId: string, prompt: string): Promise<void> {
  const text = prompt.trim();
  if (!text) return;

  const st = useDash.getState();
  if (st.chat.streaming === "streaming" || st.chat.streaming === "connecting") return;

  const session = st.sessions[sessionId];
  const company = session?.companyId ? st.companies[session.companyId] : null;
  const gatewayUrl = company?.gatewayUrl;

  const roster = getTeamRoster(st);
  const lead = rosterLead(roster);
  const executors = rosterExecutors(roster);

  const runId = newId("tr");
  const run: TeamRun = {
    id: runId,
    sessionId,
    prompt: text,
    createdAt: Date.now(),
    phase: "planning",
    plan: "",
    subtasks: [],
    synthesis: "",
  };
  st.addTeamRun(run);

  if (session && (!session.title || session.title === "New chat" || session.title === "New run")) {
    st.renameSession(sessionId, text.slice(0, 56));
  }

  const controller = new AbortController();
  st.setAbortController(controller);
  st.setStreaming("connecting", runId);
  await ensureAwake(company?.gatewayUrl);

  const S = () => useDash.getState();

  // ── 1. PLAN ───────────────────────────────────────────────────────
  const roster_lines = executors
    .map((m) => `- ${m.name} (${m.role})`)
    .join("\n");
  const planSys =
    `You are ${lead.name}, the team lead (${lead.role}) coordinating ${executors.length} ` +
    `teammate(s):\n${roster_lines}\n\n` +
    `Break the user's task into exactly ${executors.length} concrete subtask(s), ` +
    `one per teammate, matched to their role. Respond ONLY with one line per ` +
    `teammate, no preamble, exactly in the form:\n` +
    executors.map((m) => `${m.name}: <subtask>`).join("\n");
  let planRaw = "";
  await streamChat({
    messages: [
      { role: "system", content: planSys },
      { role: "user", content: text },
    ],
    laneTag: lead.lane,
    gatewayUrl,
    sessionKey: `${sessionId}:team:plan`,
    signal: controller.signal,
    onDelta: (c) => {
      planRaw += c;
      S().appendTeamField(sessionId, runId, "plan", c);
    },
    onError: (e) => S().patchTeamRun(sessionId, runId, { error: e.message }),
  });

  // parse assignments by teammate name (tolerant)
  const grab = (name: string) => {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = planRaw.match(new RegExp(esc + "\\s*[:\\-]\\s*(.+)", "i"));
    return m?.[1]?.trim();
  };
  const subtasks: TeamSubtask[] = executors.map((m) => ({
    id: newId("s"),
    owner: m.lane,
    ownerName: m.name,
    role: m.role,
    title:
      grab(m.name) ||
      `As the ${m.role}, handle your part of: ${text}`,
    content: "",
    status: "streaming",
  }));
  S().setSubtasks(sessionId, runId, subtasks);
  S().patchTeamRun(sessionId, runId, { phase: "executing" });

  // ── 2. EXECUTE (parallel) ─────────────────────────────────────────
  const exec = (sub: TeamSubtask) =>
    streamChat({
      messages: [
        {
          role: "system",
          content:
            `You are ${sub.ownerName}, the ${sub.role ?? "specialist"} on a team ` +
            `working toward a shared goal. Overall goal: "${text}". Do ONLY your ` +
            `assigned part well and concretely. Be direct and useful; the team ` +
            `lead (${lead.name}) will merge your work.`,
        },
        { role: "user", content: sub.title },
      ],
      laneTag: sub.owner,
      gatewayUrl,
      sessionKey: `${sessionId}:team:${sub.id}`,
      signal: controller.signal,
      onDelta: (c) => S().appendSubtask(sessionId, runId, sub.id, c),
      onDone: () => S().patchSubtask(sessionId, runId, sub.id, { status: "done" }),
      onError: (e) =>
        S().patchSubtask(sessionId, runId, sub.id, { status: "error", content: e.message }),
    });
  await Promise.allSettled(subtasks.map(exec));

  // ── 3. SYNTHESIZE ─────────────────────────────────────────────────
  S().patchTeamRun(sessionId, runId, { phase: "synthesizing" });
  const cur = (S().teamRuns[sessionId] ?? []).find((r) => r.id === runId);
  const contributions = (cur?.subtasks ?? subtasks)
    .map((s) => `### ${s.ownerName} (${s.role ?? "member"}) delivered\n${s.content}`)
    .join("\n\n");

  await streamChat({
    messages: [
      {
        role: "system",
        content:
          `You are ${lead.name}, the team lead. Merge your teammates' contributions ` +
          `into ONE cohesive, polished final answer for the user. Resolve overlaps, ` +
          `fill gaps, keep it tight. Do not mention the internal process.`,
      },
      {
        role: "user",
        content: `Task: ${text}\n\nTeam contributions:\n\n${contributions}\n\nDeliver the final answer.`,
      },
    ],
    laneTag: lead.lane,
    gatewayUrl,
    sessionKey: `${sessionId}:team:synth`,
    signal: controller.signal,
    onDelta: (c) => S().appendTeamField(sessionId, runId, "synthesis", c),
    onDone: () => S().patchTeamRun(sessionId, runId, { phase: "done" }),
    onError: (e) =>
      S().patchTeamRun(sessionId, runId, { phase: "error", error: e.message }),
  });

  const s = useDash.getState();
  s.setStreaming("idle", null);
  s.setAbortController(null);
}
