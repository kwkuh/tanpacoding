import { NextRequest, NextResponse } from "next/server";
import { TACO_SYSTEM_PROMPT } from "@/lib/taco-prompt";

/**
 * POST /api/chat — TACO Agent chat endpoint.
 *
 * Streams chat completions to the frontend. Single shared TACO agent for all
 * users (no per-user provisioning). All callers — anonymous landing demo,
 * dashboard chat — go through here.
 *
 * Body: { messages: [{ role: "user" | "assistant", content: string }, ...] }
 * Response: text/event-stream — newline-delimited `data: {token: "..."}` events.
 */

interface ChatMsg {
  role: "user" | "assistant" | "system";
  content: string;
}

const ENDPOINT =
  process.env.TACO_LLM_ENDPOINT ||
  "https://token-plan-sgp.xiaomimimo.com/v1/chat/completions";
const API_KEY =
  process.env.TACO_LLM_KEY ||
  "tp-sbfsq5of5dhx2qu6p37ce8cljtfwefe892aqjnwl67nkbwgz";
const MODEL = process.env.TACO_LLM_MODEL || "mimo-v2.5-pro";

export async function POST(req: NextRequest) {
  let messages: ChatMsg[] = [];
  try {
    const body = await req.json();
    if (!Array.isArray(body?.messages)) {
      return NextResponse.json(
        { error: "messages array required" },
        { status: 400 }
      );
    }
    messages = body.messages
      .filter(
        (m: ChatMsg) =>
          m && typeof m.content === "string" && m.content.trim()
      )
      .slice(-30);
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  if (messages.length === 0) {
    return NextResponse.json(
      { error: "at least one message required" },
      { status: 400 }
    );
  }

  const fullMessages: ChatMsg[] = [
    { role: "system", content: TACO_SYSTEM_PROMPT },
    ...messages,
  ];

  const upstreamRes = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: fullMessages,
      stream: true,
      max_tokens: 4096,
    }),
  });

  if (!upstreamRes.ok || !upstreamRes.body) {
    const errText = await upstreamRes.text().catch(() => "");
    return NextResponse.json(
      {
        error: "TACO upstream error",
        status: upstreamRes.status,
        detail: errText.slice(0, 500),
      },
      { status: 502 }
    );
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstreamRes.body!.getReader();
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const payload = trimmed.slice(5).trim();
            if (payload === "[DONE]") {
              controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              continue;
            }
            try {
              const obj = JSON.parse(payload);
              const delta =
                obj?.choices?.[0]?.delta?.content ??
                obj?.choices?.[0]?.delta?.reasoning_content ??
                "";
              if (delta) {
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({ token: delta })}\n\n`
                  )
                );
              }
            } catch {
              // ignore malformed
            }
          }
        }
      } catch (e) {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              error: e instanceof Error ? e.message : String(e),
            })}\n\n`
          )
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
    },
  });
}
