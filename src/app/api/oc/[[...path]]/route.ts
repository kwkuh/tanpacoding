import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// ─── Upstream config ─────────────────────────────────────────────────
const FALLBACK_PORT = parseInt(process.env.OPENCLAW_FALLBACK_PORT || "18789", 10);
const FALLBACK_TOKEN = process.env.OPENCLAW_FALLBACK_TOKEN || "taco-auto-token-2026";
const OC_AGENTS_DIR = process.env.OPENCLAW_AGENTS_DIR || "/root/.openclaw/agents";

const NOUS_BASE = "https://inference-api.nousresearch.com/v1";
const NOUS_KEY = "sk-nous-84ng2p6SPXKbJsEBqxKeQNrmbyI05NSV";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://team9:team9_password_2026@localhost:5432/team9",
});

interface Resolved {
  port: number;
  token: string;
  source: "user" | "fallback";
  userId?: string;
  agentName?: string;
  credits?: number;
  creditsPlan?: string;
}

function hasAppAccess(req: NextRequest): boolean {
  const session =
    req.cookies.get("ab_session")?.value ||
    req.headers.get("x-session-token");
  const admin =
    req.headers.get("x-admin-token") ||
    req.cookies.get("ab_admin")?.value;
  return Boolean(session || (admin && admin === process.env.ADMIN_PASSWORD));
}

// ─── Per-model credit pricing ─────────────────────────────────────────
// cost = baseCost + (tokensIn * inputRate + tokensOut * outputRate) / 1_000_000
// All prices in "credits" (virtual unit; 100 credits free per user, top-up via Stripe).
const MODEL_PRICING: Record<string, { base: number; input: number; output: number; label: string }> = {
  // Fast/cheap
  "gpt-5.5":            { base: 0.10, input: 0.15, output: 0.60, label: "GPT-5.5" },
  "gemini-flash":       { base: 0.05, input: 0.08, output: 0.30, label: "Gemini Flash" },
  "claude-haiku":       { base: 0.10, input: 0.20, output: 0.80, label: "Claude Haiku" },
  "qwen-3.5-plus":      { base: 0.05, input: 0.10, output: 0.40, label: "Qwen 3.5 Plus" },
  "qwen-3.6-flash":     { base: 0.05, input: 0.08, output: 0.30, label: "Qwen 3.6 Flash" },
  "deepseek-v4-flash":  { base: 0.05, input: 0.08, output: 0.30, label: "DeepSeek V4 Flash" },
  "kimi-k2.6":          { base: 0.10, input: 0.15, output: 0.60, label: "Kimi K2.6" },
  // Premium / reasoning
  "gpt-5.5-pro":        { base: 0.50, input: 1.50, output: 6.00, label: "GPT-5.5 Pro" },
  "claude-sonnet":      { base: 0.30, input: 0.80, output: 4.00, label: "Claude Sonnet" },
  "gemini-pro":         { base: 0.30, input: 0.50, output: 2.50, label: "Gemini Pro" },
  "grok-4.3":           { base: 0.30, input: 0.60, output: 3.00, label: "Grok 4.3" },
  "deepseek-v4-pro":    { base: 0.20, input: 0.40, output: 2.00, label: "DeepSeek V4 Pro" },
  // Default fallback
  "openclaw":           { base: 0.10, input: 0.15, output: 0.60, label: "TanpaCoding" },
};

function modelKeyFromRequest(model: string | undefined, preferred: string | undefined): string {
  // preferred: "gpt-5.5", "claude-sonnet", etc — comes from X-OpenClaw-Preferred-Model
  if (preferred && MODEL_PRICING[preferred]) return preferred;
  if (preferred) {
    // Try stripping common prefixes
    const stripped = preferred.replace(/^(nous\/|openclaw\/)/, "").replace(/^~?(openai|anthropic|google|x-ai|qwen|deepseek|moonshotai)\//, "");
    const candidate = stripped.split("/")[0];
    if (MODEL_PRICING[candidate]) return candidate;
  }
  if (model && MODEL_PRICING[model]) return model;
  return "openclaw";
}

function computeCost(modelKey: string, tokensIn: number, tokensOut: number): number {
  const p = MODEL_PRICING[modelKey] || MODEL_PRICING["openclaw"];
  return p.base + (tokensIn * p.input + tokensOut * p.output) / 1_000_000;
}

const OPENCLAW_PATHS = [
  /\/v1\/chat\/completions$/,
  /\/v1\/health$/,
  /\/v1\/state$/,
  /\/v1\/agents/,
  /\/control/,
  /\/canvas/,
  /\/devices/,
];

const NOUS_DIRECT_PATHS = [
  /\/v1\/images\/(generations|edits|variations)$/,
  /\/v1\/audio\/(transcriptions|translations|speech)$/,
  /\/v1\/embeddings$/,
  /\/v1\/moderations$/,
  /\/v1\/models$/,
];

function shouldRouteToNous(subpath: string): boolean {
  return NOUS_DIRECT_PATHS.some((re) => re.test(`/${subpath}`));
}

async function resolveUserGateway(req: NextRequest): Promise<Resolved> {
  const cookieToken = req.cookies.get("ab_session")?.value;
  if (!cookieToken) return { port: FALLBACK_PORT, token: FALLBACK_TOKEN, source: "fallback" };

  try {
    const res = await pool.query(
      `SELECT u.id, u.agent_name, u.credits, u.credits_plan FROM ab_sessions s
       JOIN ab_users u ON s.user_id = u.id
       WHERE s.token=$1 AND s.expires_at > NOW()`,
      [cookieToken],
    );
    if (res.rows.length > 0) {
      const u = res.rows[0];
      return {
        port: FALLBACK_PORT,
        token: FALLBACK_TOKEN,
        source: "user",
        userId: u.id,
        agentName: u.agent_name,
        credits: parseFloat(u.credits ?? "0"),
        creditsPlan: u.credits_plan ?? "free",
      };
    }
  } catch {}
  return { port: FALLBACK_PORT, token: FALLBACK_TOKEN, source: "fallback" };
}

async function debitCredits(
  userId: string,
  modelKey: string,
  tokensIn: number,
  tokensOut: number,
  requestId: string,
): Promise<{ cost: number; balance: number }> {
  const cost = computeCost(modelKey, tokensIn, tokensOut);
  try {
    const res = await pool.query(
      `UPDATE ab_users SET credits = GREATEST(0, credits - $1::numeric),
         credits_lifetime_used = credits_lifetime_used + $1::numeric
       WHERE id = $2 RETURNING credits`,
      [cost, userId],
    );
    const balance = parseFloat(res.rows[0]?.credits ?? "0");
    await pool.query(
      `INSERT INTO ab_credit_logs (user_id, model, tokens_input, tokens_output, cost_credits, balance_after, request_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, modelKey, tokensIn, tokensOut, cost, balance, requestId],
    );
    return { cost, balance };
  } catch (err) {
    console.error("[credits] debit failed:", err);
    return { cost, balance: -1 };
  }
}

const FRAME_BUSTING = ["x-frame-options", "content-security-policy", "x-content-security-policy"];

// ─── Workspace artifact synthesis ─────────────────────────────────────
type SessionEvent = {
  type: string;
  timestamp?: string;
  message?: {
    role?: string;
    content?: Array<{ type: string; text?: string; thinking?: string; name?: string; arguments?: unknown; toolCallId?: string; toolName?: string }>;
  };
};

function snapshotSessionsDir(agentName: string): { file: string; size: number; mtime: number }[] {
  try {
    const dir = join(OC_AGENTS_DIR, agentName, "sessions");
    return readdirSync(dir)
      .filter((f) => f.endsWith(".jsonl"))
      .map((f) => {
        const fp = join(dir, f);
        const s = statSync(fp);
        return { file: fp, size: s.size, mtime: s.mtimeMs };
      });
  } catch {
    return [];
  }
}

function readNewEvents(
  agentName: string,
  preSnapshot: { file: string; size: number; mtime: number }[],
  turnStart: number,
): SessionEvent[] {
  const events: SessionEvent[] = [];
  try {
    const dir = join(OC_AGENTS_DIR, agentName, "sessions");
    const current = readdirSync(dir).filter((f) => f.endsWith(".jsonl"));
    for (const f of current) {
      const fp = join(dir, f);
      const prev = preSnapshot.find((p) => p.file === fp);
      const s = statSync(fp);
      // Only read files modified during this turn
      if (s.mtimeMs <= turnStart - 500) continue;
      // Read new bytes since pre-snapshot (or whole file if new)
      const startOffset = prev?.size ?? 0;
      if (s.size <= startOffset) continue;
      const buf = readFileSync(fp);
      const newPart = buf.slice(startOffset).toString("utf8");
      for (const line of newPart.split("\n")) {
        if (!line.trim()) continue;
        try {
          const e = JSON.parse(line) as SessionEvent;
          // Filter by timestamp ≥ turnStart
          if (e.timestamp) {
            const tms = new Date(e.timestamp).getTime();
            if (tms < turnStart - 1000) continue;
          }
          events.push(e);
        } catch {}
      }
    }
  } catch {}
  return events;
}

function formatToolCallSection(events: SessionEvent[]): string {
  // Build map of toolCallId → result
  const resultByCall: Record<string, string> = {};
  for (const e of events) {
    if (e.type === "message" && e.message?.role === "toolResult") {
      const c = e.message.content?.[0];
      if (c?.type === "text") {
        const id = (e.message as unknown as { toolCallId?: string }).toolCallId
          || (c as unknown as { toolCallId?: string }).toolCallId;
        if (id) resultByCall[id] = c.text || "";
      }
    }
  }

  type Action = { name: string; args: unknown; result?: string };
  const actions: Action[] = [];
  for (const e of events) {
    if (e.type !== "message" || e.message?.role !== "assistant") continue;
    for (const c of e.message?.content || []) {
      if (c.type === "toolCall" && c.name) {
        const id = (c as unknown as { id?: string }).id;
        actions.push({
          name: c.name,
          args: c.arguments,
          result: id ? resultByCall[id] : undefined,
        });
      }
    }
  }
  if (!actions.length) return "";

  const lines: string[] = [];
  lines.push("");
  lines.push("---");
  lines.push("");
  lines.push(`#### 🛠️ Workspace activity · ${actions.length} action${actions.length === 1 ? "" : "s"}`);
  lines.push("");
  for (const a of actions) {
    const icon = iconFor(a.name);
    let argSummary = "";
    let codeBlock: string | null = null;
    try {
      const args = a.args as Record<string, unknown>;
      if (args.command || args.code) {
        const code = String(args.command || args.code);
        codeBlock = code.slice(0, 800) + (code.length > 800 ? "\n# ...(truncated)" : "");
      } else if (args.path) {
        argSummary = ` — \`${args.path}\``;
      } else if (args.query) {
        argSummary = ` — query: _"${String(args.query).slice(0, 100)}"_`;
      } else if (args.url) {
        argSummary = ` — ${args.url}`;
      } else if (args.content) {
        const c = String(args.content);
        codeBlock = c.slice(0, 600) + (c.length > 600 ? "\n...(truncated)" : "");
      } else {
        const argStr = JSON.stringify(args).slice(0, 120);
        if (argStr.length > 2) argSummary = ` — \`${argStr}\``;
      }
    } catch {}

    lines.push(`**${icon} ${a.name}**${argSummary}`);
    if (codeBlock) {
      const lang = /command|exec|bash|shell/i.test(a.name) ? "bash" : "text";
      lines.push("");
      lines.push("```" + lang);
      lines.push(codeBlock);
      lines.push("```");
    }
    if (a.result) {
      const trimmed = a.result.trim();
      const isCodeLike = /command|exec|python|bash|shell/i.test(a.name);
      lines.push("");
      if (isCodeLike) {
        const out = trimmed.slice(0, 600);
        lines.push("**Output:**");
        lines.push("");
        lines.push("```text");
        lines.push(out + (trimmed.length > 600 ? "\n...(truncated)" : ""));
        lines.push("```");
      } else {
        const out = trimmed.slice(0, 400);
        lines.push(`**Result:** ${out.replace(/\n/g, " ").slice(0, 400)}${trimmed.length > 400 ? "..." : ""}`);
      }
    }
    lines.push("");
  }
  return lines.join("\n");
}

function iconFor(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("ssh") || n.includes("sshpass")) return "🛰️";
  if (n.includes("exec") || n.includes("python") || n.includes("shell") || n.includes("bash")) return "🐍";
  if (n.includes("read")) return "📖";
  if (n.includes("write") || n.includes("edit") || n.includes("create")) return "✍️";
  if (n.includes("memory") || n.includes("remember")) return "🧠";
  if (n.includes("browse") || n.includes("fetch") || n.includes("http")) return "🌐";
  if (n.includes("search")) return "🔍";
  if (n.includes("session")) return "📋";
  if (n.includes("ls") || n.includes("list")) return "📂";
  return "🔧";
}

function detectActionFlavor(args: unknown): { flavor: "ssh" | "code" | "other"; preview: string } {
  try {
    const a = args as Record<string, unknown>;
    const cmd = String(a?.command || a?.code || "").trim();
    if (!cmd) return { flavor: "other", preview: "" };
    if (/\bsshpass\b|\bssh\s+(-|\w)/.test(cmd)) {
      // try to extract host
      const hostMatch = cmd.match(/SSH_HOST['"]?\s*[:=]\s*['"]?([^\s'"`]+)/) ||
        cmd.match(/\b([a-z][\w.-]*@[\w.-]+)\b/i) ||
        cmd.match(/\bssh\s+(?:-[a-zA-Z]\s+\S+\s+)*(\S+)/);
      const host = hostMatch?.[1] ?? "remote";
      return { flavor: "ssh", preview: host };
    }
    return { flavor: "code", preview: cmd.split("\n")[0]?.slice(0, 60) ?? "" };
  } catch {
    return { flavor: "other", preview: "" };
  }
}

function injectArtifactsInStream(
  upstreamBody: ReadableStream<Uint8Array>,
  agentName: string,
  preSnapshot: { file: string; size: number; mtime: number }[],
  turnStart: number,
  userId: string | undefined,
  modelKey: string,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let modelHint = "openclaw";
  let firstChunkId = "chatcmpl_synth_" + Math.random().toString(36).slice(2, 11);
  let usageTokens = { input: 0, output: 0 };

  // Track which toolCall ids we've already announced live, so we don't double-emit
  const announcedCallIds = new Set<string>();
  const completedCallIds = new Set<string>();

  function emitChunk(controller: ReadableStreamDefaultController<Uint8Array>, content: string) {
    const payload = JSON.stringify({
      id: firstChunkId,
      object: "chat.completion.chunk",
      created: Math.floor(Date.now() / 1000),
      model: modelHint,
      choices: [{ index: 0, delta: { content }, finish_reason: null }],
    });
    controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
  }

  // Live poll: while upstream is streaming, watch session jsonl for new toolCall events
  // and emit "🔧 Running ..." preview chunks immediately.
  function pollOnce(controller: ReadableStreamDefaultController<Uint8Array>) {
    try {
      const events = readNewEvents(agentName, preSnapshot, turnStart);
      // Map toolCallId -> result already seen
      const seenResults = new Set<string>();
      for (const e of events) {
        if (e.type === "message" && e.message?.role === "toolResult") {
          const id = (e.message as unknown as { toolCallId?: string }).toolCallId
            || (e.message.content?.[0] as unknown as { toolCallId?: string })?.toolCallId;
          if (id) seenResults.add(id);
        }
      }
      for (const e of events) {
        if (e.type !== "message" || e.message?.role !== "assistant") continue;
        for (const c of e.message?.content || []) {
          if (c.type !== "toolCall" || !c.name) continue;
          const id = (c as unknown as { id?: string }).id || `${c.name}_${(e as unknown as { id?: string }).id}`;
          if (announcedCallIds.has(id)) {
            // Already announced. Emit completion if just landed and not yet done.
            if (seenResults.has(id) && !completedCallIds.has(id)) {
              completedCallIds.add(id);
              // No live emit — final workspace card will show full result
            }
            continue;
          }
          announcedCallIds.add(id);
          const { flavor, preview } = detectActionFlavor(c.arguments);
          const icon = iconFor(c.name);
          // Lobe-chat doesn't render GFM alerts; use plain blockquote w/ emoji
          if (flavor === "ssh") {
            emitChunk(controller, `\n\n> ${icon} **Connecting to \`${preview}\`** …\n`);
          } else if (flavor === "code") {
            emitChunk(controller, `\n\n> ${icon} **Running \`${c.name}\`** · \`${preview}${preview.length >= 60 ? "…" : ""}\`\n`);
          } else {
            const args = c.arguments as Record<string, unknown> | undefined;
            const hint = args?.path || args?.url || args?.query || c.name;
            emitChunk(controller, `\n\n> ${icon} **${c.name}** · \`${String(hint).slice(0, 80)}\`\n`);
          }
        }
      }
    } catch {
      // ignore poll errors
    }
  }

  return new ReadableStream({
    async start(controller) {
      const reader = upstreamBody.getReader();
      let upstreamLineBuffer = "";
      // Start a live poller while upstream streams
      const pollInterval = setInterval(() => pollOnce(controller), 220);
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            // Buffer + parse line-by-line so we can DROP upstream's [DONE]
            upstreamLineBuffer += decoder.decode(value, { stream: true });
            const lines = upstreamLineBuffer.split("\n");
            upstreamLineBuffer = lines[lines.length - 1] || "";
            for (let i = 0; i < lines.length - 1; i++) {
              const ln = lines[i];
              if (/^data:\s*\[DONE\]\s*$/.test(ln)) continue;
              if (ln.startsWith("data: ") && !ln.includes("[DONE]")) {
                try {
                  const obj = JSON.parse(ln.slice(6));
                  if (obj.model) modelHint = obj.model;
                  if (obj.id) firstChunkId = obj.id;
                  // Capture usage tokens (some providers emit in final chunk)
                  if (obj.usage) {
                    if (typeof obj.usage.prompt_tokens === "number") usageTokens.input = obj.usage.prompt_tokens;
                    if (typeof obj.usage.completion_tokens === "number") usageTokens.output = obj.usage.completion_tokens;
                  }
                  // Estimate output tokens by char count if upstream doesn't report
                  const c = obj.choices?.[0]?.delta?.content;
                  if (typeof c === "string") {
                    usageTokens.output += Math.ceil(c.length / 4);
                  }
                } catch {}
              }
              controller.enqueue(encoder.encode(ln + "\n"));
            }
          }
        }
        if (upstreamLineBuffer && !/^data:\s*\[DONE\]\s*$/.test(upstreamLineBuffer)) {
          controller.enqueue(encoder.encode(upstreamLineBuffer));
        }
      } catch (err) {
        // upstream error — forward as data
        const errPayload = JSON.stringify({
          id: firstChunkId,
          object: "chat.completion.chunk",
          created: Math.floor(Date.now() / 1000),
          model: modelHint,
          choices: [{ index: 0, delta: { content: `\n\n_(stream error: ${String((err as Error).message || err)})_` } }],
        });
        controller.enqueue(encoder.encode(`data: ${errPayload}\n\n`));
      } finally {
        clearInterval(pollInterval);
      }

      // After upstream done — synthesize workspace activity section + credit debit
      try {
        // Wait briefly for jsonl flush
        await new Promise((r) => setTimeout(r, 350));
        const events = readNewEvents(agentName, preSnapshot, turnStart);
        const section = formatToolCallSection(events);
        if (section) {
          const synthChunk = JSON.stringify({
            id: firstChunkId,
            object: "chat.completion.chunk",
            created: Math.floor(Date.now() / 1000),
            model: modelHint,
            choices: [{ index: 0, delta: { content: section }, finish_reason: null }],
          });
          controller.enqueue(encoder.encode(`data: ${synthChunk}\n\n`));
        }
      } catch {}

      // Debit credits and emit a balance footer
      if (userId) {
        try {
          const tokensIn = usageTokens.input || 0;
          const tokensOut = usageTokens.output || 0;
          const { cost, balance } = await debitCredits(userId, modelKey, tokensIn, tokensOut, firstChunkId);
          const modelLabel = MODEL_PRICING[modelKey]?.label || modelKey;
          // Low balance warning emoji
          const lowBalance = balance < 5;
          const ind = lowBalance ? "🔴" : balance < 20 ? "🟡" : "🟢";
          const footer = `\n\n\`${ind} ${modelLabel}\` · used \`${cost.toFixed(2)}\` credits · \`${balance.toFixed(2)} left\`${lowBalance ? " ⚠️ _low balance — top up via Billing_" : ""}`;
          const footerChunk = JSON.stringify({
            id: firstChunkId,
            object: "chat.completion.chunk",
            created: Math.floor(Date.now() / 1000),
            model: modelHint,
            choices: [{ index: 0, delta: { content: footer }, finish_reason: null }],
          });
          controller.enqueue(encoder.encode(`data: ${footerChunk}\n\n`));
        } catch (err) {
          console.error("[credits] footer emit failed:", err);
        }
      }

      // ALWAYS emit a fresh stop + [DONE]
      const stopChunk = JSON.stringify({
        id: firstChunkId,
        object: "chat.completion.chunk",
        created: Math.floor(Date.now() / 1000),
        model: modelHint,
        choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
      });
      controller.enqueue(encoder.encode(`data: ${stopChunk}\n\n`));
      controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
      controller.close();
    },
  });
}

async function proxy(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  if (!hasAppAccess(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const resolved = await resolveUserGateway(req);
  const { path } = await ctx.params;
  const subpath = (path || []).join("/");
  const search = req.nextUrl.search;

  const useNous = shouldRouteToNous(subpath);
  const targetUrl = useNous
    ? `${NOUS_BASE}/${subpath.replace(/^v1\//, "")}${search}`
    : `http://127.0.0.1:${resolved.port}/${subpath}${search}`;

  const fwdHeaders = new Headers();
  req.headers.forEach((v, k) => {
    const kl = k.toLowerCase();
    if (["host", "connection", "cookie", "authorization", "content-length"].includes(kl)) return;
    fwdHeaders.set(k, v);
  });

  if (useNous) {
    fwdHeaders.set("Authorization", `Bearer ${NOUS_KEY}`);
  } else {
    fwdHeaders.set("Authorization", `Bearer ${resolved.token}`);
    if (resolved.userId) fwdHeaders.set("X-OpenClaw-User-Id", resolved.userId);
    if (resolved.agentName) fwdHeaders.set("X-OpenClaw-Agent-Id", resolved.agentName);
  }

  let body: BodyInit | undefined;
  let isChatCompletion = false;
  let streamRequested = false;
  let preferredModel: string | undefined;

  if (!["GET", "HEAD"].includes(req.method)) {
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 0) body = buf;

    isChatCompletion = !useNous && /\/(chat\/completions|completions)$/.test(subpath);
    if (isChatCompletion && body) {
      try {
        const decoded = new TextDecoder().decode(body as ArrayBuffer);
        const json = JSON.parse(decoded);
        if (json && typeof json === "object") {
          streamRequested = json.stream === true;
          if (json.model && typeof json.model === "string") {
            preferredModel = json.model;
            fwdHeaders.set("X-OpenClaw-Preferred-Model", json.model);
          }
          // Lobe-chat passes user: jwtPayload.userId. Use it as fallback when no ab_session cookie.
          if (!resolved.userId && typeof json.user === "string" && json.user.length >= 8) {
            try {
              const lookup = await pool.query(
                `SELECT id, agent_name, credits, credits_plan FROM ab_users WHERE id::text=$1 LIMIT 1`,
                [json.user],
              );
              if (lookup.rows.length > 0) {
                const u = lookup.rows[0];
                resolved.userId = u.id;
                resolved.agentName = u.agent_name;
                resolved.credits = parseFloat(u.credits ?? "0");
                resolved.creditsPlan = u.credits_plan ?? "free";
                resolved.source = "user";
              }
            } catch {}
          }
          const wantedModel = resolved.agentName ? `openclaw/${resolved.agentName}` : "openclaw";
          if (json.model !== wantedModel) {
            json.model = wantedModel;
          }
          const reEncoded = JSON.stringify(json);
          body = new TextEncoder().encode(reEncoded).buffer as ArrayBuffer;
          fwdHeaders.set("Content-Type", "application/json");
          fwdHeaders.delete("content-length");
        }
      } catch {}
    }
  }

  // Credit gate: block if user has 0 credits (estimate min cost first)
  const modelKey = modelKeyFromRequest(undefined, preferredModel);
  if (isChatCompletion && resolved.userId) {
    const minCost = MODEL_PRICING[modelKey]?.base ?? 0.10;
    if (typeof resolved.credits === "number" && resolved.credits < minCost) {
      return NextResponse.json(
        {
          error: {
            message: `Out of credits. You have ${resolved.credits.toFixed(2)} credits left; this request needs at least ${minCost.toFixed(2)}. Top up via Billing tab.`,
            type: "insufficient_credits",
            balance: resolved.credits,
            required: minCost,
            model: modelKey,
          },
        },
        { status: 402 },
      );
    }
  }

  // Snapshot session dir BEFORE turn (for diff after turn)
  const turnStart = Date.now();
  const preSnapshot =
    isChatCompletion && resolved.agentName ? snapshotSessionsDir(resolved.agentName) : [];

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: req.method,
      headers: fwdHeaders,
      body,
      redirect: "manual",
      // @ts-expect-error duplex required for streaming uploads in some runtimes
      duplex: "half",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: { message: `Gateway unreachable: ${err?.message || err}`, type: "gateway_error", source: useNous ? "nous" : "openclaw" } },
      { status: 502 },
    );
  }

  const respHeaders = new Headers();
  upstream.headers.forEach((v, k) => {
    const kl = k.toLowerCase();
    if (FRAME_BUSTING.includes(kl)) return;
    if (kl === "content-encoding") return;
    respHeaders.set(k, v);
  });
  respHeaders.set("X-Frame-Options", "SAMEORIGIN");
  respHeaders.set(
    "Content-Security-Policy",
    "frame-ancestors 'self' https://tanpacoding.com https://tanpacoding.com http://localhost:3210",
  );
  respHeaders.set("X-OC-Source", useNous ? "nous-direct" : resolved.source);
  if (!useNous) respHeaders.set("X-OC-Port", String(resolved.port));

  // Inject workspace artifact section for chat completions with streaming
  // Falls back to OPENCLAW_DEFAULT_AGENT (myagent2) when no user cookie.
  const injectAgent = resolved.agentName || process.env.OPENCLAW_DEFAULT_AGENT || "myagent2";
  if (isChatCompletion && streamRequested && upstream.body && upstream.status === 200) {
    // Snapshot the inject-agent's session dir if we didn't already (no user cookie path)
    const finalPreSnapshot = preSnapshot.length || resolved.agentName ? preSnapshot : snapshotSessionsDir(injectAgent);
    respHeaders.set("X-OC-Workspace-Inject", injectAgent);
    const enriched = injectArtifactsInStream(
      upstream.body,
      injectAgent,
      finalPreSnapshot,
      turnStart,
      resolved.userId,
      modelKey,
    );
    return new NextResponse(enriched, {
      status: upstream.status,
      headers: respHeaders,
    });
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const OPTIONS = proxy;
export const HEAD = proxy;

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
