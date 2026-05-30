/**
 * Maps ports to their correct gateway auth tokens.
 * Only PRIMARY gateway ports are listed — these serve /v1/chat/completions.
 * Secondary ports (CDP/browser) and unstarted ports get routed to FALLBACK.
 */
export const GATEWAY_TOKENS: Record<number, string> = {
  18800: "25ec31742d84bd6ccf47f1c22c57fc88b819b0a6225c7d5956ff064b2635082e",
  18801: "068562041eb0a60d40c86c628fae13e742ef03a9da446d45bc3a0f867052c0fa",
  18802: "f4a2ca2bc906f0e702b7cea7937e3b0e9ffc5244f9728a6d1b69dee6c0a35a77",
  18804: "045f784f44eb6c6631e305d179d0422e91dd7e8f49477ac182e36546e1210a90",
  18805: "e6cfbac17eaf3cf8a2c9222a5543f514d8f9d83ed0ca3ecf7e88a28635a46695",
  18808: "74d37fdf459ae816e5a744bd1abb1ec3b9f7ba78e579710aea3a6cb033e9ee4e",
  18809: "9090c6334c9fee65e9c5f2af6cae545b5ca9f64b0e6c0b88ccf2bd6a577393b0",
  18812: "3c472b764c507bacd1a39df7b8722a3a8a3b1d30b0b5364eafe8e7b69345020f",
  18813: "9bf5eb7afb5137b7879920e0b2cd1d7fdd21f7ba8b9a191d0fa3f9eb5e6215bc",
};

export const FALLBACK_PORT = 18802;
export const FALLBACK_TOKEN = "f4a2ca2bc906f0e702b7cea7937e3b0e9ffc5244f9728a6d1b69dee6c0a35a77";

export function resolveGateway(clientUrl: string): { url: string; token: string } {
  try {
    let normalized = clientUrl
      .replace(/^ws:\/\//, "http://")
      .replace(/^wss:\/\//, "https://");
    if (!normalized.startsWith("http://") && !normalized.startsWith("https://")) {
      normalized = "http://" + normalized;
    }
    const parsed = new URL(normalized);
    const port = parseInt(parsed.port || "0", 10);

    if (GATEWAY_TOKENS[port]) {
      return { url: normalized, token: GATEWAY_TOKENS[port] };
    }

    // Port not working — route to fallback
    return { url: `http://127.0.0.1:${FALLBACK_PORT}`, token: FALLBACK_TOKEN };
  } catch {
    return { url: `http://127.0.0.1:${FALLBACK_PORT}`, token: FALLBACK_TOKEN };
  }
}
