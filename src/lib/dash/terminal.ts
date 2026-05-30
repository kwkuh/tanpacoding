import { useDash } from "./store";
import { streamChat } from "./api";
import { ensureAwake } from "./wake";

/**
 * Cloud Terminal — the user's own agent runtime operating its server,
 * streamed live like a real terminal. Exec stays inside the agent's
 * sandbox via the authenticated /api/chat path (the openclaw runtime
 * has native shell tools). This is NOT a raw browser→host shell.
 */
const OPS_SYS =
  "You are the user's own agent operating ONLY the user's own remote " +
  "server(s), live in a terminal the user is watching. Behave like a " +
  "careful senior sysadmin.\n" +
  "STRICT SECURITY BOUNDARY:\n" +
  "- Only act on SSH targets the user authorized in `.servers/` (source " +
  "the relevant .servers/<name>.env, then ssh/sshpass to $SSH_HOST). If " +
  "no target exists, tell the user to add their server in the SSH targets " +
  "vault — do NOT proceed.\n" +
  "- NEVER run commands against the local/host machine you run on, " +
  "localhost, 127.0.0.1, ::1, private/link-local addresses, cloud " +
  "metadata (169.254.169.254), or any TanpaCoding infrastructure. This box " +
  "is not yours — refuse and explain if asked.\n" +
  "- Never echo $SSH_PASS or paste private keys into output.\n" +
  "For EVERY action: print the shell command on its own line prefixed " +
  "with '$ ', then show its real output, then continue. Narrate briefly " +
  "with '# ' comment lines. Do real, useful ops work on the user's server " +
  "(services, disk, memory, processes, logs, deploys, health). Never run " +
  "destructive commands (rm -rf, mkfs, dd, shutdown) — refuse and explain. " +
  "Keep it flowing like a real terminal session.";

export async function runTerminal(
  sessionId: string,
  instruction: string
): Promise<void> {
  const text = instruction.trim();
  if (!text) return;

  const st = useDash.getState();
  if (st.chat.streaming === "streaming" || st.chat.streaming === "connecting") return;

  const session = st.sessions[sessionId];
  const company = session?.companyId ? st.companies[session.companyId] : null;

  if (session && (!session.title || /^(New (run|chat)|Workspace|Team run)$/.test(session.title))) {
    st.renameSession(sessionId, "terminal · " + text.slice(0, 44));
  }

  const A = () => useDash.getState();
  A().appendTerminal(sessionId, `\n$ ${text}\n`);

  const controller = new AbortController();
  st.setAbortController(controller);
  st.setStreaming("connecting", `term:${sessionId}`);
  await ensureAwake(company?.gatewayUrl);

  await streamChat({
    messages: [
      { role: "system", content: OPS_SYS },
      { role: "user", content: text },
    ],
    laneTag: "taco",
    gatewayUrl: company?.gatewayUrl,
    sessionKey: `${sessionId}:terminal`,
    signal: controller.signal,
    onDelta: (c) => A().appendTerminal(sessionId, c),
    onDone: () => {
      A().appendTerminal(sessionId, "\n");
      const s = useDash.getState();
      s.setStreaming("idle", null);
      s.setAbortController(null);
    },
    onError: (e) => {
      A().appendTerminal(sessionId, `\n# error: ${e.message}\n`);
      const s = useDash.getState();
      s.setStreaming("error", null);
      s.setAbortController(null);
    },
  });
}
