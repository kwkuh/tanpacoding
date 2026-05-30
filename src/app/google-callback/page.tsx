"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";

export default function GoogleCallbackPage() {
  const { data: session, status } = useSession();
  const [checking, setChecking] = useState(true);
  const [retries, setRetries] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "loading") return;

    if (status === "unauthenticated") {
      window.location.href = "/login";
      return;
    }

    if (status === "authenticated" && session?.user) {
      checkAgent();
    }
  }, [status, session, retries]);

  async function checkAgent() {
    try {
      const res = await fetch("/api/auth/check-agent");
      const data = await res.json();

      if (data.hasAgent) {
        // Existing user — complete login and go to app
        const userData = { ...data.user, email: data.user.email || session?.user?.email || "" };
        localStorage.setItem("ab_user", JSON.stringify(userData));
        localStorage.setItem("ab_session", data.sessionToken);
        localStorage.setItem("taco_onboarded", "true");
        localStorage.setItem("ab_has_account", "true");
        localStorage.setItem("taco_pending_agent", JSON.stringify({
          agentId: data.user.agentName,
          agentName: data.user.agentName,
          model: data.user.model,
          gatewayToken: data.user.gatewayToken,
          gatewayUrl: `ws://127.0.0.1:${data.user.port}`,
        }));
        window.location.href = "/";
      } else if (data.error) {
        // Server error (e.g. DB down) — retry up to 3 times, don't send to setup
        if (retries < 3) {
          setTimeout(() => setRetries(r => r + 1), 2000);
        } else {
          setError("Server temporarily unavailable. Please try again.");
          setChecking(false);
        }
      } else {
        // No agent yet — auto-provision before landing on dashboard
        try {
          const email = session?.user?.email || "";
          // Derive a clean agent name from email local-part (e.g. "kuh.laksana@gmail.com" → "kuh-laksana")
          const localPart = email.split("@")[0] || "user";
          const baseName = localPart
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 24) || "agent";
          // Append a short suffix to avoid collisions
          const suffix = Math.random().toString(36).slice(2, 6);
          const agentName = `${baseName}-${suffix}`;

          const provRes = await fetch("/api/auth/setup-agent", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ agentName, model: "bailian/qwen3.5-plus" }),
            credentials: "include",
          });
          const provData = await provRes.json();

          if (provRes.ok && provData.ok && provData.user) {
            const userData = { ...provData.user, email: provData.user.email || email };
            localStorage.setItem("ab_user", JSON.stringify(userData));
            localStorage.setItem("ab_session", provData.sessionToken);
            localStorage.setItem("taco_onboarded", "true");
            localStorage.setItem("ab_has_account", "true");
            localStorage.setItem("taco_pending_agent", JSON.stringify({
              agentId: provData.user.agentName,
              agentName: provData.user.agentName,
              model: provData.user.model,
              gatewayToken: provData.user.gatewayToken,
              gatewayUrl: `ws://127.0.0.1:${provData.user.port}`,
            }));
            window.location.href = "/";
            return;
          }

          // Provisioning failed — still let user into dashboard with global fallback
          console.warn("auto-provision failed:", provData?.error || "unknown");
          if (email) localStorage.setItem("ab_user", JSON.stringify({ email, name: session?.user?.name }));
          localStorage.setItem("ab_has_account", "true");
          localStorage.setItem("taco_onboarded", "true");
          window.location.href = "/";
        } catch (e: any) {
          console.warn("auto-provision threw:", e?.message);
          window.location.href = "/";
        }
      }
    } catch {
      // Network error — retry
      if (retries < 3) {
        setTimeout(() => setRetries(r => r + 1), 2000);
      } else {
        setError("Connection failed. Please refresh the page.");
        setChecking(false);
      }
    }
  }

  return (
    <div className="dash-deck public-deck min-h-screen bg-[#000] text-white flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        {error ? (
          <>
            <div className="w-10 h-10 rounded-full border-2 border-red-500/30 flex items-center justify-center text-red-400 text-lg">!</div>
            <p className="font-mono text-sm text-red-400/80">{error}</p>
            <button
              onClick={() => { setError(""); setRetries(0); setChecking(true); }}
              className="font-mono text-xs text-white/60 hover:text-white border border-white/10 rounded-lg px-4 py-2 transition-colors"
            >
              Try Again
            </button>
          </>
        ) : (
          <>
            <div className="w-10 h-10 rounded-full border-2 border-[#ff5a2d] border-t-transparent animate-spin" />
            <p className="font-mono text-sm text-white/40">
              {status === "loading" ? "Authenticating..." : retries > 0 ? `Connecting... (attempt ${retries + 1})` : "Setting up your agent…..."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
