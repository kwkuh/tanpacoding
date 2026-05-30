import { useDash } from "./store";
import { newId } from "./utils";
import { streamChat, chatHistory } from "./api";
import { ensureAwake } from "./wake";
import type { Message } from "./types";

/**
 * Core send pipeline — pure store + API, no React. Shared by the composer
 * and the message retry action so behavior stays identical everywhere.
 */
export async function sendMessage(sessionId: string, text: string): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;

  const st = useDash.getState();
  if (st.chat.streaming === "streaming" || st.chat.streaming === "connecting") return;

  const session = st.sessions[sessionId];
  const company = session?.companyId ? st.companies[session.companyId] : null;
  const priorMessages = st.messages[sessionId] ?? [];

  const userMsg: Message = {
    id: newId("m"),
    sessionId,
    role: "user",
    content: trimmed,
    createdAt: Date.now(),
  };
  st.appendMessage(userMsg);

  if (session && (!session.title || session.title === "New chat")) {
    st.renameSession(sessionId, trimmed.slice(0, 60));
  }

  const assistantId = newId("m");
  st.appendMessage({
    id: assistantId,
    sessionId,
    role: "assistant",
    content: "",
    createdAt: Date.now(),
    agentId: session?.agentId ?? undefined,
    model: session?.model,
    pending: true,
  });

  const controller = new AbortController();
  st.setAbortController(controller);
  st.setStreaming("connecting", assistantId);
  await ensureAwake(company?.gatewayUrl);

  const history = chatHistory([...priorMessages, userMsg]);
  if (session?.systemPrompt) {
    history.unshift({ role: "system", content: session.systemPrompt });
  }

  let acc = "";
  let firstDelta = true;

  await streamChat({
    messages: history,
    agentId: session?.agentId ?? undefined,
    laneTag: session?.lane,
    sessionKey: sessionId,
    gatewayUrl: company?.gatewayUrl,
    signal: controller.signal,
    onDelta: (chunk) => {
      if (firstDelta) {
        useDash.getState().setStreaming("streaming", assistantId);
        firstDelta = false;
      }
      acc += chunk;
      useDash.getState().patchMessage(sessionId, assistantId, { content: acc });
    },
    onDone: () => {
      const s = useDash.getState();
      s.patchMessage(sessionId, assistantId, { pending: false });
      s.setStreaming("idle", null);
      s.setAbortController(null);
    },
    onError: (err) => {
      const s = useDash.getState();
      s.patchMessage(sessionId, assistantId, {
        pending: false,
        error: err.message,
      });
      s.setStreaming("error", null);
      s.setAbortController(null);
    },
  });
}

/**
 * Retry an assistant message that errored or that the user wants regenerated.
 * Drops the failed assistant turn and re-sends the preceding user message.
 */
export async function retryAssistant(sessionId: string, assistantId: string): Promise<void> {
  const st = useDash.getState();
  const msgs = st.messages[sessionId] ?? [];
  const idx = msgs.findIndex((m) => m.id === assistantId);
  if (idx < 1) return;

  // nearest preceding user message
  let userText = "";
  for (let i = idx - 1; i >= 0; i--) {
    if (msgs[i].role === "user") {
      userText = msgs[i].content;
      break;
    }
  }
  if (!userText) return;

  // remove the failed assistant turn AND its triggering user message
  // (sendMessage re-appends a fresh user message)
  const failedUserIdx = (() => {
    for (let i = idx - 1; i >= 0; i--) if (msgs[i].role === "user") return i;
    return -1;
  })();
  st.deleteMessage(sessionId, assistantId);
  if (failedUserIdx !== -1) st.deleteMessage(sessionId, msgs[failedUserIdx].id);

  await sendMessage(sessionId, userText);
}
