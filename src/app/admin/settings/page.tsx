"use client";
import { useState, useEffect } from "react";
import { api, useAdminToken, Card, SectionTitle, Badge } from "../_components/shared";
import type { SystemInfo } from "../_components/shared";

export default function SettingsPage() {
  const token = useAdminToken();
  const [sys, setSys] = useState<SystemInfo | null>(null);
  useEffect(() => { api("/api/admin/system", token).then(setSys); }, [token]);

  const integrations = [
    { name: "Stripe Payments", key: "stripe", desc: "Process subscriptions & one-time payments", env: "STRIPE_SECRET_KEY", url: "dashboard.stripe.com" },
    { name: "Resend Email", key: "resend", desc: "Transactional emails — verification, reset, notifications", env: "RESEND_API_KEY", url: "resend.com" },
    { name: "Google OAuth", key: "googleOAuth", desc: "Social login with Google accounts", env: "GOOGLE_CLIENT_ID + SECRET", url: "console.cloud.google.com" },
    { name: "Google Analytics", key: "googleAnalytics", desc: "Page views & user behavior tracking", env: "NEXT_PUBLIC_GA_ID", url: "analytics.google.com" },
    { name: "NextAuth", key: "authEnabled", desc: "Email/password + OAuth authentication layer", env: "AUTH_ENABLED=true", url: "" },
    { name: "PostgreSQL", key: "database", desc: "Agent user data — ab_users, ab_sessions", env: "DATABASE_URL", url: "" },
  ];

  const infrastructure = [
    { label: "tanpacoding.com App", value: "tanpacoding.com", port: "4000" },
    { label: "Landing Page", value: "tanpacoding.com", port: "5000" },
    { label: "OpenClaw Gateway", value: "localhost", port: "18789" },
    { label: "PostgreSQL", value: "localhost", port: "5432" },
    { label: "Redis", value: "localhost", port: "6379" },
    { label: "MinIO Storage", value: "localhost", port: "9000" },
    { label: "RabbitMQ", value: "localhost", port: "5672" },
    { label: "Server IP", value: "5.78.141.213", port: "" },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <SectionTitle>Integration Status</SectionTitle>
        <p className="text-[#A1A1A1]/50 text-xs font-mono mt-1 mb-5">Configure in /root/tanpacoding/.env then restart</p>
        <div className="space-y-2">
          {integrations.map(item => {
            const connected = sys?.integrations?.[item.key] ?? false;
            return (
              <div key={item.key} className="flex items-center justify-between p-4 rounded-xl border border-white/5 hover:border-white/10 transition-colors">
                <div className="flex items-center gap-4">
                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${connected ? "bg-emerald-400" : "bg-white/10"}`} />
                  <div>
                    <div className="text-sm font-semibold text-white">{item.name}</div>
                    <div className="text-xs font-mono text-[#A1A1A1]/40">{item.desc}</div>
                    <div className="text-[10px] font-mono text-[#A1A1A1]/20 mt-0.5">{item.env}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={connected ? "green" : "red"}>{connected ? "Connected" : "Not set"}</Badge>
                  {item.url && <a href={`https://${item.url}`} target="_blank" rel="noopener" className="text-[#A1A1A1]/30 hover:text-[#A1A1A1] text-xs font-mono transition-colors">↗</a>}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="p-6">
        <SectionTitle>Infrastructure</SectionTitle>
        <div className="mt-4">
          {infrastructure.map(item => (
            <div key={item.label} className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0">
              <span className="text-sm text-[#A1A1A1]/60">{item.label}</span>
              <span className="text-sm font-mono text-white/70">{item.value}{item.port && <span className="text-[#ff5a2d]">:{item.port}</span>}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
