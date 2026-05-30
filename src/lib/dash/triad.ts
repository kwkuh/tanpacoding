import { useDash } from "./store";
import { newId } from "./utils";
import { streamChat } from "./api";
import { ensureAwake } from "./wake";
import { LANES, type Lane, type Turn } from "./types";

/**
 * Fan-out engine. One prompt → 3 lanes (TACO / OpenClaw / Hermes)
 * streaming in parallel into a single Turn. Each lane hits /api/chat
 * with its own ?lane= flavor so responses are genuinely distinct.
 */
export async function fanOut(sessionId: string, prompt: string): Promise<void> {
  const text = prompt.trim();
  if (!text) return;

  const st = useDash.getState();
  if (st.chat.streaming === "streaming" || st.chat.streaming === "connecting") return;

  const enabled = st.ui.lanesEnabled;
  const activeLanes = LANES.filter((l) => enabled[l]);
  if (activeLanes.length === 0) return;

  const session = st.sessions[sessionId];
  const company = session?.companyId ? st.companies[session.companyId] : null;

  const turnId = newId("t");
  const turn: Turn = {
    id: turnId,
    sessionId,
    prompt: text,
    createdAt: Date.now(),
    lanes: {
      taco: { content: "", status: enabled.taco ? "idle" : "idle" },
      openclaw: { content: "", status: "idle" },
      hermes: { content: "", status: "idle" },
    },
  };
  st.addTurn(turn);

  if (session && (!session.title || session.title === "New chat")) {
    st.renameSession(sessionId, text.slice(0, 56));
  }

  const controller = new AbortController();
  st.setAbortController(controller);
  st.setStreaming("connecting", turnId);
  await ensureAwake(company?.gatewayUrl);

  // Agentic directive — turns each lane from "chat" into "do the work".
  // Capability toggles are real: they change what the agent is told to do.
  const cap = st.ui.capabilities ?? { web: true, code: true, plan: true };
  const abilities: string[] = [];
  if (cap.plan) abilities.push("break the task into a short numbered plan before answering");
  if (cap.web) abilities.push("use web/search and tools to gather current facts when useful");
  if (cap.code) abilities.push("write and run code when it helps, and show the result");
  const directive =
    "You are an autonomous agent, not a chatbot. " +
    (abilities.length
      ? "When the task benefits from it, " + abilities.join(", ") + ". "
      : "") +
    "Show the concrete steps you take as you take them, then give the final result. " +
    "Be decisive and useful.";

  const history = [
    { role: "system", content: directive },
    { role: "user", content: text },
  ];

  const runs = activeLanes.map((lane: Lane) => {
    const s0 = useDash.getState();
    s0.patchLane(sessionId, turnId, lane, {
      status: "streaming",
      startedAt: Date.now(),
    });

    return streamChat({
      messages: history,
      sessionKey: `${sessionId}:${lane}`,
      gatewayUrl: company?.gatewayUrl,
      // lane flavor drives the stub + (later) real backend routing
      laneTag: lane,
      signal: controller.signal,
      onDelta: (chunk) => {
        useDash.getState().appendLaneContent(sessionId, turnId, lane, chunk);
      },
      onDone: () => {
        useDash
          .getState()
          .patchLane(sessionId, turnId, lane, {
            status: "done",
            finishedAt: Date.now(),
          });
      },
      onError: (err) => {
        useDash.getState().patchLane(sessionId, turnId, lane, {
          status: "error",
          error: err.message,
          finishedAt: Date.now(),
        });
      },
    });
  });

  await Promise.allSettled(runs);

  const s = useDash.getState();
  s.setStreaming("idle", null);
  s.setAbortController(null);
}

/** Re-run all lanes for an existing turn (same prompt). */
export async function rerunTurn(sessionId: string, turnId: string): Promise<void> {
  const st = useDash.getState();
  const turn = (st.turns[sessionId] ?? []).find((t) => t.id === turnId);
  if (!turn) return;
  // reset lanes then fan out fresh as a new turn
  await fanOut(sessionId, turn.prompt);
}
