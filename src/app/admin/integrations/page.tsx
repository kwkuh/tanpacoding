"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, ago, Spinner, Btn, Card, CardHeader, Input, Select, Label,
  SectionTitle, StatusBadge, Badge, EmptyState, Th, Td,
} from "../_components/shared";

interface IntegrationEntry {
  id: string; name: string; type: string; status: string; config: string | null;
  apiKey: string | null; webhookUrl: string | null; webhook_url?: string | null; metadata: string | null;
  createdAt: number; updatedAt: number; created_at?: string; updated_at?: string;
}

interface PartnerToken {
  id: string; name: string; tokenMasked: string; partner: string;
  permissions: string; expiresAt: number | null; lastUsedAt: number | null;
  requestCount: number; isActive: number; createdBy: string | null; createdAt: number;
}

function PartnerTokensSection({ token }: { token: string }) {
  const [tokens, setTokens] = useState<PartnerToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revealedTokens, setRevealedTokens] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ name: "", partner: "gravity", permissions: "read", expiresInDays: "" });

  const load = useCallback(() => {
    api("/api/admin/partner-tokens", token).then(d => { setTokens(d.tokens || []); setLoading(false); }).catch(() => setLoading(false));
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    const res = await api("/api/admin/partner-tokens", token, {
      method: "POST",
      body: JSON.stringify({ action: "create", name: form.name, partner: form.partner, permissions: form.permissions, expiresInDays: form.expiresInDays ? parseInt(form.expiresInDays) : undefined }),
    });
    if (res.token) { setNewToken(res.token); setForm({ name: "", partner: "gravity", permissions: "read", expiresInDays: "" }); load(); }
  };

  const revokeOrActivate = async (id: string, isActive: number) => {
    await api("/api/admin/partner-tokens", token, { method: "POST", body: JSON.stringify({ action: isActive === 1 ? "revoke" : "activate", id }) });
    load();
  };

  const deleteToken = async (id: string) => {
    if (!confirm("Permanently delete this token?")) return;
    await api("/api/admin/partner-tokens", token, { method: "POST", body: JSON.stringify({ action: "delete", id }) });
    load();
  };

  const revealToken = async (id: string) => {
    const res = await api("/api/admin/partner-tokens", token, { method: "POST", body: JSON.stringify({ action: "reveal", id }) });
    if (res.token) setRevealedTokens(prev => ({ ...prev, [id]: res.token }));
  };

  const copyToken = (t: string) => { navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  if (loading) return null;

  return (
    <>
      {newToken && (
        <Card className="p-6 border-emerald-500/20 bg-emerald-500/5">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <SectionTitle>Token Created</SectionTitle>
              <p className="text-[10px] font-mono text-emerald-400/60 mt-1">Copy this token now — it won't be shown again in full.</p>
            </div>
            <Btn onClick={() => setNewToken(null)} className="text-[10px]">Dismiss</Btn>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-black/40 border border-emerald-500/20 rounded-lg px-3 py-2.5 text-xs font-mono text-emerald-300 break-all select-all">{newToken}</code>
            <Btn variant="primary" onClick={() => copyToken(newToken)} className="shrink-0">{copied ? "Copied!" : "Copy"}</Btn>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader action={
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-[#A1A1A1]/40">{tokens.length} token{tokens.length !== 1 ? "s" : ""}</span>
            <Btn variant="primary" onClick={() => setShowCreate(!showCreate)} className="text-xs">+ Generate Token</Btn>
          </div>
        }>Partner API Tokens</CardHeader>

        {showCreate && (
          <div className="p-4 border-b border-white/5 bg-white/[0.01]">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
              <div><Label>Name *</Label><Input value={form.name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Gravity Team" /></div>
              <div><Label>Partner</Label><Select value={form.partner} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setForm(f => ({ ...f, partner: e.target.value }))} options={[{ value: "gravity", label: "Gravity" }, { value: "custom", label: "Custom" }]} /></div>
              <div><Label>Permissions</Label><Select value={form.permissions} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setForm(f => ({ ...f, permissions: e.target.value }))} options={[{ value: "read", label: "Read Only" }, { value: "read-write", label: "Read & Write" }]} /></div>
              <div><Label>Expires (days)</Label><Input value={form.expiresInDays} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, expiresInDays: e.target.value }))} placeholder="Never" type="number" /></div>
            </div>
            <div className="flex gap-2">
              <Btn variant="primary" onClick={create} disabled={!form.name.trim()}>Generate</Btn>
              <Btn onClick={() => setShowCreate(false)}>Cancel</Btn>
            </div>
          </div>
        )}

        {tokens.length === 0 && !showCreate ? (
          <EmptyState text="No partner tokens yet — generate one to give access to external teams" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-white/5"><tr><Th>Name</Th><Th>Token</Th><Th>Partner</Th><Th>Status</Th><Th>Used</Th><Th>Requests</Th><Th></Th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {tokens.map(t => (
                  <tr key={t.id} className="hover:bg-white/[0.02] transition-colors">
                    <Td><span className="text-white text-sm font-semibold">{t.name}</span></Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        <code className="text-[10px] font-mono text-[#A1A1A1]/40 bg-black/30 px-1.5 py-0.5 rounded">{revealedTokens[t.id] || t.tokenMasked}</code>
                        {revealedTokens[t.id] ? (
                          <button onClick={() => copyToken(revealedTokens[t.id])} className="text-[9px] font-mono text-[#ff5a2d]/50 hover:text-[#ff5a2d] cursor-pointer">copy</button>
                        ) : (
                          <button onClick={() => revealToken(t.id)} className="text-[9px] font-mono text-white/20 hover:text-white/40 cursor-pointer">reveal</button>
                        )}
                      </div>
                    </Td>
                    <Td><Badge variant={t.partner === "gravity" ? "orange" : "default"}>{t.partner}</Badge></Td>
                    <Td>
                      {t.isActive === 1 ? (
                        t.expiresAt && t.expiresAt < Date.now() ? <Badge variant="red">Expired</Badge> : <Badge variant="green">Active</Badge>
                      ) : (<Badge variant="red">Revoked</Badge>)}
                    </Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]/40">{t.lastUsedAt ? ago(t.lastUsedAt) : "Never"}</span></Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]/40">{t.requestCount || 0}</span></Td>
                    <Td>
                      <div className="flex items-center gap-1">
                        <Btn onClick={() => revokeOrActivate(t.id, t.isActive)} className="text-[10px]">{t.isActive === 1 ? "Revoke" : "Activate"}</Btn>
                        <Btn variant="danger" onClick={() => deleteToken(t.id)} className="text-[10px]">✕</Btn>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

export default function IntegrationsPage() {
  const token = useAdminToken();
  const [integrations, setIntegrations] = useState<IntegrationEntry[]>([]);
  const [envIntegrations, setEnvIntegrations] = useState<Record<string, { configured?: boolean; key?: string }>>({});
  const [loading, setLoading] = useState(true);
  const [gravityTest, setGravityTest] = useState<{ loading: boolean; result: string | null }>({ loading: false, result: null });
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", type: "custom", webhook_url: "", config: "" });

  const load = useCallback(() => {
    api("/api/admin/integrations", token).then(d => { setIntegrations(d.integrations || []); setEnvIntegrations(d.envIntegrations || {}); setLoading(false); }).catch(() => setLoading(false));
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const testGravity = async () => {
    setGravityTest({ loading: true, result: null });
    const res = await api("/api/admin/integrations?action=test-gravity", token);
    setGravityTest({ loading: false, result: res.success ? `✓ Gravity OK (status ${res.status})` : `✕ Failed: ${res.error || "Unknown error"}` });
  };

  const addIntegration = async () => {
    await api("/api/admin/integrations", token, { method: "POST", body: JSON.stringify({ name: form.name, type: form.type, webhook_url: form.webhook_url || null, config: form.config || null, status: "active" }) });
    setForm({ name: "", type: "custom", webhook_url: "", config: "" }); setShowAdd(false); load();
  };

  const removeIntegration = async (id: string) => {
    if (!confirm("Remove this integration?")) return;
    await api(`/api/admin/integrations?id=${id}`, token, { method: "DELETE" }); load();
  };

  const typeBadge = (t: string) => {
    const map: Record<string, string> = { gravity: "orange", telegram: "blue", discord: "blue", whatsapp: "green", slack: "yellow", stripe: "blue", custom: "default" };
    return <Badge variant={map[t] || "default"}>{t}</Badge>;
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <Card className="p-6 border-[#ff5a2d]/20">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <SectionTitle>Gravity AI Ads</SectionTitle>
              <Badge variant={envIntegrations.gravity?.configured ? "green" : "red"}>{envIntegrations.gravity?.configured ? "API Key Set" : "Not Configured"}</Badge>
            </div>
            <p className="text-xs font-mono text-[#A1A1A1]/50 max-w-md">Monetize AI conversations with contextual ad placements.</p>
            {gravityTest.result && <p className={`text-xs font-mono mt-2 ${gravityTest.result.startsWith("✓") ? "text-emerald-400" : "text-red-400"}`}>{gravityTest.result}</p>}
          </div>
          <Btn variant="primary" onClick={testGravity} disabled={gravityTest.loading || !envIntegrations.gravity?.configured}>{gravityTest.loading ? "Testing..." : "Test Connection"}</Btn>
        </div>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { key: "gravity", label: "Gravity" }, { key: "stripe", label: "Stripe" }, { key: "resend", label: "Resend" },
          { key: "google_oauth", label: "Google Auth" }, { key: "hetzner", label: "Hetzner" }, { key: "flyio", label: "Fly.io" },
        ].map(item => (
          <div key={item.key} className="flex items-center gap-2 p-3 rounded-xl border border-white/5 bg-[#0a0a0a]">
            <span className={`w-2 h-2 rounded-full shrink-0 ${envIntegrations[item.key]?.configured ? "bg-emerald-400" : "bg-white/10"}`} />
            <span className="text-xs font-mono text-[#A1A1A1]/60 truncate">{item.label}</span>
          </div>
        ))}
      </div>

      <div className="flex gap-3"><Btn onClick={() => setShowAdd(!showAdd)}>+ Add Integration</Btn></div>

      {showAdd && (
        <Card className="p-6">
          <SectionTitle>Add Integration</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="My Integration" /></div>
            <div><Label>Type *</Label><Select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))} className="w-full" options={[{ value: "gravity", label: "Gravity AI" }, { value: "telegram", label: "Telegram" }, { value: "discord", label: "Discord" }, { value: "whatsapp", label: "WhatsApp" }, { value: "slack", label: "Slack" }, { value: "custom", label: "Custom" }]} /></div>
            <div><Label>Webhook URL</Label><Input value={form.webhook_url} onChange={e => setForm(f => ({ ...f, webhook_url: e.target.value }))} placeholder="https://..." /></div>
            <div><Label>Config (JSON)</Label><Input value={form.config} onChange={e => setForm(f => ({ ...f, config: e.target.value }))} placeholder='{"key": "value"}' /></div>
          </div>
          <div className="flex gap-3 mt-4">
            <Btn variant="primary" onClick={addIntegration} disabled={!form.name}>Create</Btn>
            <Btn onClick={() => setShowAdd(false)}>Cancel</Btn>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader action={<span className="text-xs font-mono text-[#A1A1A1]/40">{integrations.length} integration{integrations.length !== 1 ? "s" : ""}</span>}>Registered Integrations</CardHeader>
        {integrations.length === 0 ? <EmptyState text="No integrations registered yet" /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-white/5"><tr><Th>Name</Th><Th>Type</Th><Th>Status</Th><Th>Webhook</Th><Th>Added</Th><Th></Th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {integrations.map(ig => (
                  <tr key={ig.id} className="hover:bg-white/[0.02] transition-colors">
                    <Td><span className="text-white text-sm font-semibold">{ig.name}</span></Td>
                    <Td>{typeBadge(ig.type)}</Td>
                    <Td><StatusBadge status={ig.status} /></Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]/40 truncate max-w-[200px] block">{ig.webhookUrl || ig.webhook_url || "—"}</span></Td>
                    <Td><span className="text-xs font-mono text-[#A1A1A1]/40">{ago(ig.createdAt || ig.created_at || Date.now())}</span></Td>
                    <Td><Btn variant="danger" onClick={() => removeIntegration(ig.id)} className="text-[10px]">✕</Btn></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <PartnerTokensSection token={token} />
    </div>
  );
}
