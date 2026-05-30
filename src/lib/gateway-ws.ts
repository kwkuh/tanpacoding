/**
 * Gateway WebSocket client for RPC calls to OpenClaw gateway.
 * Uses ws package (Node.js) to set proper Origin header for OpenClaw auth.
 */

// Use ws package for server-side WebSocket with proper Origin header support
import WebSocketNode from "ws";

interface WsRpcOptions {
  gatewayUrl: string;
  gatewayToken: string;
  timeoutMs?: number;
}

interface WsFrame {
  type: string;
  id?: string;
  ok?: boolean;
  event?: string;
  payload?: Record<string, unknown>;
  error?: { code: string; message: string };
}

export async function connectGatewayWs(opts: WsRpcOptions): Promise<{
  call: (method: string, params: Record<string, unknown>) => Promise<WsFrame>;
  close: () => void;
}> {
  const timeout = opts.timeoutMs || 15000;

  let wsUrl = opts.gatewayUrl;
  if (wsUrl.startsWith("http://")) wsUrl = wsUrl.replace("http://", "ws://");
  else if (wsUrl.startsWith("https://")) wsUrl = wsUrl.replace("https://", "wss://");
  else if (!wsUrl.startsWith("ws://") && !wsUrl.startsWith("wss://")) wsUrl = "ws://" + wsUrl;

  // Derive origin from gateway URL for OpenClaw's origin check
  const originUrl = wsUrl.replace("ws://", "http://").replace("wss://", "https://");
  const origin = new URL(originUrl).origin;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error("Connection timeout"));
    }, timeout);

    // Use ws package with explicit Origin header
    const ws = new WebSocketNode(wsUrl, {
      headers: { "Origin": origin },
    });

    const pending = new Map<string, { resolve: (f: WsFrame) => void; reject: (e: Error) => void }>();

    ws.onerror = (event) => {
      clearTimeout(timer);
      reject(new Error("WebSocket connection failed: " + event.message));
    };

    ws.onmessage = (event) => {
      let frame: WsFrame;
      try {
        frame = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (frame.type === "event" && frame.event === "connect.challenge") {
        const connectId = crypto.randomUUID();

        pending.set(connectId, {
          resolve: (f) => {
            clearTimeout(timer);
            if (!f.ok) {
              reject(new Error(f.error?.message || "Connect failed"));
              return;
            }
            resolve({
              call: (method, params) => {
                return new Promise((res, rej) => {
                  const id = crypto.randomUUID();
                  pending.set(id, { resolve: res, reject: rej });
                  ws.send(JSON.stringify({ type: "req", id, method, params }));
                  setTimeout(() => {
                    if (pending.has(id)) {
                      pending.delete(id);
                      rej(new Error(`RPC timeout: ${method}`));
                    }
                  }, timeout);
                });
              },
              close: () => ws.close(),
            });
          },
          reject,
        });

        ws.send(JSON.stringify({
          type: "req",
          id: connectId,
          method: "connect",
          params: {
            minProtocol: 3,
            maxProtocol: 3,
            client: { id: "openclaw-control-ui", version: "2026.3.13", platform: "node", mode: "cli" },
            role: "operator",
            scopes: ["operator.read", "operator.write", "operator.admin", "operator.pairing", "operator.approvals"],
            caps: [],
            commands: [],
            permissions: {},
            auth: { token: opts.gatewayToken },
            locale: "en-US",
            userAgent: "tanpacoding/1.0",
          },
        }));
        return;
      }

      if (frame.type === "res" && frame.id && pending.has(frame.id)) {
        const p = pending.get(frame.id)!;
        pending.delete(frame.id);
        p.resolve(frame);
      }
    };
  });
}

export async function gatewayRpcCall(
  gatewayUrl: string,
  gatewayToken: string,
  method: string,
  params: Record<string, unknown> = {},
  timeoutMs?: number,
): Promise<WsFrame> {
  const conn = await connectGatewayWs({ gatewayUrl, gatewayToken, timeoutMs });
  try {
    return await conn.call(method, params);
  } finally {
    conn.close();
  }
}

export async function pairDevice(opts: {
  gatewayUrl: string;
  gatewayToken: string;
  deviceName: string;
  timeoutMs?: number;
}): Promise<{ deviceToken: string }> {
  const conn = await connectGatewayWs({
    gatewayUrl: opts.gatewayUrl,
    gatewayToken: opts.gatewayToken,
    timeoutMs: opts.timeoutMs || 300000,
  });
  try {
    const result = await conn.call("pairing.create", { name: opts.deviceName });
    if (!result.ok || !result.payload?.token) {
      throw new Error(result.error?.message || "Pairing failed");
    }
    return { deviceToken: result.payload.token as string };
  } finally {
    conn.close();
  }
}
