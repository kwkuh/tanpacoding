import { NextRequest, NextResponse } from "next/server";
import { gatewayRpcCall } from "@/lib/gateway-ws";
import { logApi, extractIp } from "@/lib/api-logger";
import { resolveGateway } from "@/lib/gateway-token-map";

/**
 * Gateway WebSocket RPC proxy.
 * All gateway operations go through this single endpoint.
 *
 * Client sends: POST /api/gateway/rpc
 * Body: { gatewayUrl, gatewayToken, method, params }
 */
export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  try {
    const { gatewayUrl, method, params } = await req.json();

    if (!gatewayUrl || !method) {
      return NextResponse.json(
        { ok: false, error: { code: "BAD_REQUEST", message: "Missing gatewayUrl or method" } },
        { status: 400 }
      );
    }

    // Resolve the correct token server-side
    const { url: resolvedUrl, token: resolvedToken } = resolveGateway(gatewayUrl);

    const result = await gatewayRpcCall(resolvedUrl, resolvedToken, method, params || {});
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { ok: false, error: { code: "CONNECTION_ERROR", message } },
      { status: 502 }
    );
  }
}
