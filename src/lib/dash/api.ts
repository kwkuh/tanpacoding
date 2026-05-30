import type { Agent, Company, Message } from "./types";

// ── Agents / Companies ──────────────────────────────────────────────

export async function fetchAgents(): Promise<Agent[]> {
  const r = await fetch("/api/user/agents", { credentials: "include" });
  if (!r.ok) return [];
  const data = await r.json();
  // tolerate either {agents: [...]} or [...]
  const list = Array.isArray(data) ? data : data.agents ?? [];
  return list.map((a: Record<string, unknown>) => ({
    id: String(a.id),
    companyId: String(a.companyId ?? a.company_id ?? ""),
    name: String(a.name ?? ""),
    avatar: a.avatar ? String(a.avatar) : undefined,
    description: String(a.description ?? ""),
    specialty: String(a.specialty ?? "general"),
  }));
}

export async function fetchCompanies(): Promise<Company[]> {
  const r = await fetch("/api/user/companies", { credentials: "include" }).catch(() => null);
  if (!r || !r.ok) return [];
  const data = await r.json();
  const list = Array.isArray(data) ? data : data.companies ?? [];
  return list.map((c: Record<string, unknown>) => ({
    id: String(c.id),
    name: String(c.name ?? ""),
    logo: c.logo ? String(c.logo) : undefined,
    gatewayUrl: c.gatewayUrl ? String(c.gatewayUrl) : undefined,
    model: c.model ? String(c.model) : undefined,
  }));
}

// ── Chat streaming ──────────────────────────────────────────────────

export interface StreamArgs {
  messages: Array<{ role: string; content: string }>;
  agentId?: string;
  sessionKey?: string;
  gatewayUrl?: string;
  laneTag?: "taco" | "openclaw" | "hermes";
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
  onDone?: () => void;
  onError?: (err: Error) => void;
}

/**
 * Stream a chat completion via /api/chat (OpenAI-compatible SSE).
 * Returns when stream ends or aborts.
 */
export async function streamChat(args: StreamArgs): Promise<void> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (args.agentId) headers["x-openclaw-agent-id"] = args.agentId;
  if (args.sessionKey) headers["x-openclaw-session-key"] = args.sessionKey;
  if (args.gatewayUrl) headers["x-gateway-url"] = args.gatewayUrl;
  if (args.laneTag) headers["x-chat-lane"] = args.laneTag;
  // Triple-deck lanes always render via the lane-flavored stub until the
  // matching real backend (openclaw / hermes) is wired + revived.
  if (args.laneTag || (!args.agentId && !args.gatewayUrl)) headers["x-chat-stub"] = "1";

  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ messages: args.messages, stream: true }),
      signal: args.signal,
      credentials: "include",
    });
  } catch {
    args.onError?.(
      new Error("Couldn't reach the assistant. Check your connection and try again.")
    );
    return;
  }

  if (!res.ok || !res.body) {
    const friendly =
      res.status === 401 || res.status === 403
        ? "This agent isn't connected yet. Open Agents to pick one that's ready."
        : res.status === 404
          ? "This agent's workspace is offline. Try again shortly or pick another agent."
          : res.status >= 500
            ? "The assistant is warming up and couldn't respond. Give it a moment and retry."
            : "Something went wrong sending that message. Please try again.";
    args.onError?.(new Error(friendly));
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });

      // SSE events are separated by \n\n
      let idx;
      while ((idx = buf.indexOf("\n\n")) !== -1) {
        const event = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        for (const line of event.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") {
            args.onDone?.();
            return;
          }
          try {
            const json = JSON.parse(data);
            const d = json.choices?.[0]?.delta ?? {};
            // Surface agentic tool activity inline as a clean step line.
            const tc = d.tool_calls?.[0]?.function?.name;
            if (typeof tc === "string" && tc.length) {
              args.onDelta(`\n\n› **${tc}** · running…\n`);
            }
            const delta = d.content;
            if (typeof delta === "string" && delta.length) args.onDelta(delta);
          } catch {
            // tolerate non-JSON keepalive lines
          }
        }
      }
    }
    args.onDone?.();
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    args.onError?.(e as Error);
  }
}

// ── Helpers ─────────────────────────────────────────────────────────

export function chatHistory(messages: Message[]): Array<{ role: string; content: string }> {
  return messages
    .filter((m) => !m.error && m.content)
    .map((m) => ({ role: m.role, content: m.content }));
}
