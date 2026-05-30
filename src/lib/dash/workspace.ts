import { useDash } from "./store";
import { newId } from "./utils";
import { streamChat } from "./api";
import { ensureAwake } from "./wake";
import type { Lane, WsRun, Modality } from "./types";

const MODALITY_DIRECTIVE: Record<Modality, string> = {
  text: "",
  code: "Focus on producing a complete, runnable code/app artifact.",
  image:
    "The user wants an IMAGE. If an image-generation tool/URL is available, " +
    "return the result as a markdown image ![desc](url). Otherwise, produce a " +
    "precise, vivid image-generation brief (subject, style, composition, " +
    "lighting, palette, aspect ratio) the user can run when the image API is " +
    "connected — do NOT pretend an image was made.",
  video:
    "The user wants a VIDEO. If a video tool/URL is available, return the URL. " +
    "Otherwise, produce a tight shot-by-shot video brief (scenes, duration, " +
    "motion, audio, aspect) ready for when the video API is connected — do NOT " +
    "fake a video.",
  audio:
    "The user wants AUDIO. If an audio/TTS tool/URL is available, return the " +
    "URL. Otherwise, produce a precise audio/voice brief (script, voice, tone, " +
    "pacing, music) ready for when the audio API is connected — do NOT fake audio.",
};

/**
 * Super Workspace engine. One agent, builder-mode: it doesn't just chat —
 * it generates real artifacts (web pages, code, docs, data) that render,
 * preview, and download in the browser. Backed by the real agent runtimes.
 */
export async function runWorkspace(
  sessionId: string,
  prompt: string,
  agent: Lane = "taco",
  modality: Modality = "text"
): Promise<void> {
  const text = prompt.trim();
  if (!text) return;

  const st = useDash.getState();
  if (st.chat.streaming === "streaming" || st.chat.streaming === "connecting") return;

  const session = st.sessions[sessionId];
  const company = session?.companyId ? st.companies[session.companyId] : null;

  const runId = newId("ws");
  const run: WsRun = {
    id: runId,
    sessionId,
    prompt: text,
    agent,
    content: "",
    status: "streaming",
    createdAt: Date.now(),
  };
  st.addWsRun(run);

  if (session && (!session.title || /^(New (run|chat)|Team run)$/.test(session.title))) {
    st.renameSession(sessionId, text.slice(0, 56));
  }

  const controller = new AbortController();
  st.setAbortController(controller);
  st.setStreaming("connecting", runId);
  await ensureAwake(company?.gatewayUrl);

  const builderSys =
    "You are a capable general-purpose agent in a cloud workspace. Help with " +
    "ANYTHING the user asks — answers, explanations, plans, writing, research, " +
    "advice, analysis, decisions, or building things. Reply naturally and " +
    "usefully like a sharp assistant. Most requests just need a good, direct " +
    "answer in prose — give that.\n\n" +
    "ONLY produce an artifact when the deliverable is genuinely a discrete " +
    "thing the user would save, run, or reuse — a web page/app, a script or " +
    "code file, a document, a dataset, a spreadsheet/CSV, a config. In that " +
    "case ALSO include it inline so it can render:\n" +
    "- Put it in ONE fenced code block tagged with its language/format " +
    "(```html, ```python, ```md, ```json, ```csv, ...).\n" +
    "- Put the filename on its own line as **name.ext** right before the fence.\n" +
    "- Web pages/apps → ONE self-contained ```html block (inline CSS + JS, no " +
    "build step). Emit the COMPLETE file — never \"// rest unchanged\".\n" +
    "- A short intro line before, a short line after. The artifact is the " +
    "deliverable.\n\n" +
    "Do NOT force code blocks for plain questions, plans, or writing — a trip " +
    "plan, a cover letter, or an explanation should just be well-formatted " +
    "prose/markdown, not a fenced file, unless the user clearly wants a file.";

  await streamChat({
    messages: [
      {
        role: "system",
        content:
          builderSys +
          (MODALITY_DIRECTIVE[modality]
            ? "\n\nMODALITY: " + MODALITY_DIRECTIVE[modality]
            : ""),
      },
      { role: "user", content: text },
    ],
    laneTag: agent,
    gatewayUrl: company?.gatewayUrl,
    sessionKey: `${sessionId}:ws`,
    signal: controller.signal,
    onDelta: (c) => useDash.getState().appendWsContent(sessionId, runId, c),
    onDone: () => useDash.getState().patchWsRun(sessionId, runId, { status: "done" }),
    onError: (e) =>
      useDash.getState().patchWsRun(sessionId, runId, {
        status: "error",
        error: e.message,
      }),
  });

  const s = useDash.getState();
  s.setStreaming("idle", null);
  s.setAbortController(null);
}
