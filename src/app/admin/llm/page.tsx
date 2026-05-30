"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, Spinner, EmptyState, Btn, Card, Input, Select, Badge,
  SectionTitle, StatusDot, StatusBadge, Th, Td, AnimatePresence, motion,
} from "../_components/shared";

export default function LLMPage() {
  const token = useAdminToken();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [section, setSection] = useState<"providers" | "users" | "global-config">("providers");
  const [editingKey, setEditingKey] = useState<{ provider: string; current: string } | null>(null);
  const [newKeyVal, setNewKeyVal] = useState("");
  const [newBaseUrl, setNewBaseUrl] = useState("");
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [userConfigRaw, setUserConfigRaw] = useState("");
  const [globalConfigRaw, setGlobalConfigRaw] = useState("");
  const [showAddProvider, setShowAddProvider] = useState(false);
  const [newProvider, setNewProvider] = useState({ name: "", baseUrl: "", apiKey: "", api: "openai-completions" });
  const [showAddModel, setShowAddModel] = useState<string | null>(null);
  const [newModel, setNewModel] = useState({ id: "", name: "", contextWindow: 128000, maxTokens: 8192, reasoning: false });
  // Fetch models state
  const [fetchingModels, setFetchingModels] = useState<string | null>(null);
  const [fetchedModels, setFetchedModels] = useState<any[] | null>(null);
  const [fetchedAlready, setFetchedAlready] = useState<string[]>([]);
  const [fetchSearch, setFetchSearch] = useState("");
  const [fetchSelected, setFetchSelected] = useState<Set<string>>(new Set());
  const [fetchTotal, setFetchTotal] = useState(0);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const load = useCallback(() => {
    setLoading(true);
    api("/api/admin/llm?action=overview", token).then(d => setData(d)).finally(() => setLoading(false));
  }, [token]);
  useEffect(load, [load]);

  const doPost = async (body: any) => {
    setBusy(true);
    try {
      const res = await api("/api/admin/llm", token, { method: "POST", body: JSON.stringify(body) });
      if (res.error) showToast("Error: " + res.error);
      else showToast(res.message || "Done!");
      load();
    } catch (e: any) { showToast("Error: " + e.message); }
    finally { setBusy(false); }
  };

  const loadUserConfig = async (userId: string) => {
    const res = await api(`/api/admin/llm?action=user-config&userId=${userId}`, token);
    setUserConfigRaw(res.raw || "{}");
  };

  const loadGlobalConfig = async () => {
    const res = await api("/api/admin/llm?action=global-config", token);
    setGlobalConfigRaw(res.raw || "{}");
  };

  const handleFetchModels = async (provName: string) => {
    setFetchingModels(provName);
    setFetchedModels(null);
    setFetchSearch("");
    setFetchSelected(new Set());
    try {
      const res = await api("/api/admin/llm", token, { method: "POST", body: JSON.stringify({ action: "fetch-models", provider: provName }) });
      if (res.error) { showToast("Error: " + res.error); setFetchingModels(null); return; }
      setFetchedModels(res.models || []);
      setFetchedAlready(res.alreadyAdded || []);
      setFetchTotal(res.total || 0);
    } catch (e: any) { showToast("Error: " + e.message); setFetchingModels(null); }
  };

  const handleBulkAdd = async () => {
    if (!fetchingModels || fetchSelected.size === 0) return;
    const models = (fetchedModels || []).filter(m => fetchSelected.has(m.id)).map(m => ({
      id: m.id, name: m.name || m.id, contextWindow: 128000, maxTokens: 8192,
    }));
    await doPost({ action: "bulk-add-models", provider: fetchingModels, models });
    setFetchingModels(null);
    setFetchedModels(null);
  };

  if (loading) return <Spinner />;
  if (!data) return <EmptyState text="Failed to load LLM config" />;

  const globalProviders = data.global?.providers || {};
  const allModels: string[] = [];
  for (const p of Object.values(globalProviders) as any[]) {
    for (const m of p.models || []) allModels.push(`${Object.keys(globalProviders).find(k => globalProviders[k] === p)}/${m.id}`);
  }

  // Group fetched models by provider/prefix
  const filteredFetched = (fetchedModels || []).filter(m =>
    !fetchSearch || m.id.toLowerCase().includes(fetchSearch.toLowerCase()) || (m.owned_by || "").toLowerCase().includes(fetchSearch.toLowerCase())
  );
  const groupedFetched: Record<string, any[]> = {};
  for (const m of filteredFetched) {
    const parts = m.id.split("/");
    const group = parts.length > 1 ? parts[0] : (m.owned_by || "other");
    if (!groupedFetched[group]) groupedFetched[group] = [];
    groupedFetched[group].push(m);
  }

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {toast && (
          <motion.div initial={{opacity:0,y:-20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-20}} className="fixed top-6 right-6 z-[100] bg-[#141414] border border-white/10 rounded-xl px-5 py-3 text-sm text-white font-medium shadow-2xl">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        {[
          { label: "PROVIDERS", val: Object.keys(globalProviders).length },
          { label: "MODELS", val: Object.values(globalProviders).reduce((a: number, p: any) => a + (p.models?.length || 0), 0) },
          { label: "AGENTS", val: (data.users || []).length },
          { label: "WITH CONFIG", val: (data.users || []).filter((u: any) => u.config).length },
        ].map((m, i) => (
          <div key={i} className="bg-[#000] p-5">
            <div className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider mb-2">{m.label}</div>
            <div className="text-2xl font-semibold text-white">{m.val as number}</div>
          </div>
        ))}
      </div>

      {/* Section tabs */}
      <div className="flex flex-wrap gap-1 bg-white/[0.02] rounded-xl p-1 border border-white/5">
        {([
          { id: "providers", label: "Providers & Models" },
          { id: "users", label: "User Models" },
          { id: "global-config", label: "Raw Config" },
        ] as const).map(s => (
          <button key={s.id} onClick={() => { setSection(s.id); if (s.id === "global-config") loadGlobalConfig(); }}
            className={`flex-1 px-4 py-2 rounded-lg text-xs font-mono font-semibold transition-all ${section === s.id ? "bg-white/5 text-white" : "text-[#A1A1A1]/50 hover:text-white/70"}`}>
            {s.label}
          </button>
        ))}
      </div>

      {/* PROVIDERS & MODELS */}
      {section === "providers" && (
        <div className="space-y-4">
          {Object.entries(globalProviders).map(([provName, prov]: [string, any]) => (
            <Card key={provName}>
              <div className="px-6 py-4 border-b border-white/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#ff5a2d]/10 border border-[#ff5a2d]/20 flex items-center justify-center text-[#ff5a2d] text-xs font-black">
                      {provName[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="text-white font-bold text-sm">{provName}</div>
                      <div className="text-[#A1A1A1]/40 text-[11px] font-mono">{prov.baseUrl}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="green">{prov.modelCount} models</Badge>
                    <Badge>{prov.api}</Badge>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className="text-[#A1A1A1]/50 text-[11px] font-mono uppercase tracking-wider">API Key:</div>
                  {editingKey?.provider === provName ? (
                    <div className="flex items-center gap-2 flex-1">
                      <Input value={newKeyVal} onChange={e => setNewKeyVal(e.target.value)} placeholder="sk-..." className="flex-1 !text-xs" />
                      <Input value={newBaseUrl} onChange={e => setNewBaseUrl(e.target.value)} placeholder="Base URL (optional)" className="w-48 !text-xs" />
                      <Btn onClick={() => { doPost({ action: "update-provider-key", provider: provName, apiKey: newKeyVal || undefined, baseUrl: newBaseUrl || undefined }); setEditingKey(null); }} disabled={busy}>Save</Btn>
                      <Btn variant="ghost" onClick={() => setEditingKey(null)}>Cancel</Btn>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <code className="text-[#A1A1A1]/60 text-xs font-mono bg-white/[0.02] px-2 py-1 rounded">{prov.apiKey}</code>
                      <Btn variant="ghost" onClick={() => { setEditingKey({ provider: provName, current: prov.apiKeyFull || "" }); setNewKeyVal(prov.apiKeyFull || ""); setNewBaseUrl(prov.baseUrl || ""); }}>Edit</Btn>
                    </div>
                  )}
                </div>
              </div>
              <div className="px-6 py-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {(prov.models || []).map((m: any) => (
                    <div key={m.id} className="flex items-center justify-between bg-white/[0.02] rounded-lg px-3 py-2 border border-white/5 group">
                      <div>
                        <div className="text-white text-xs font-mono font-semibold flex items-center gap-1.5">
                          {m.id}
                          {m.reasoning && <Badge variant="blue">R</Badge>}
                        </div>
                        <div className="text-[#A1A1A1]/30 text-[10px] font-mono">
                          ctx:{m.contextWindow ? (m.contextWindow / 1000).toFixed(0) + "k" : "?"} · max:{m.maxTokens ? (m.maxTokens / 1000).toFixed(0) + "k" : "?"}
                        </div>
                      </div>
                      <button onClick={() => doPost({ action: "remove-model", provider: provName, modelId: m.id })}
                        className="opacity-0 group-hover:opacity-100 text-red-400/50 hover:text-red-400 text-[10px] font-mono transition-all">
                        remove
                      </button>
                    </div>
                  ))}
                </div>
                {showAddModel === provName ? (
                  <div className="mt-3 p-3 bg-white/[0.02] rounded-xl border border-white/5">
                    <div className="grid grid-cols-2 gap-2 mb-2">
                      <div><label className="text-white/40 text-[10px] font-mono uppercase mb-1 block">Model ID</label><Input value={newModel.id} onChange={e => setNewModel({...newModel, id: e.target.value})} placeholder="gpt-4o" className="!text-xs" /></div>
                      <div><label className="text-white/40 text-[10px] font-mono uppercase mb-1 block">Display Name</label><Input value={newModel.name} onChange={e => setNewModel({...newModel, name: e.target.value})} placeholder="GPT-4o" className="!text-xs" /></div>
                      <div><label className="text-white/40 text-[10px] font-mono uppercase mb-1 block">Context Window</label><Input type="number" value={newModel.contextWindow} onChange={e => setNewModel({...newModel, contextWindow: +e.target.value})} className="!text-xs" /></div>
                      <div><label className="text-white/40 text-[10px] font-mono uppercase mb-1 block">Max Tokens</label><Input type="number" value={newModel.maxTokens} onChange={e => setNewModel({...newModel, maxTokens: +e.target.value})} className="!text-xs" /></div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Btn onClick={() => { doPost({ action: "add-model", provider: provName, model: { id: newModel.id, name: newModel.name || newModel.id, reasoning: newModel.reasoning, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: newModel.contextWindow, maxTokens: newModel.maxTokens }}); setShowAddModel(null); setNewModel({ id: "", name: "", contextWindow: 128000, maxTokens: 8192, reasoning: false }); }} disabled={busy || !newModel.id}>Add Model</Btn>
                      <Btn variant="ghost" onClick={() => setShowAddModel(null)}>Cancel</Btn>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    <Btn variant="secondary" onClick={() => setShowAddModel(provName)}>+ Add Model</Btn>
                    <Btn variant="secondary" onClick={() => handleFetchModels(provName)}>
                      ↻ Fetch Available Models
                    </Btn>
                    <Btn variant="danger" onClick={() => { if (confirm(`Remove provider "${provName}" and all its models?`)) doPost({ action: "remove-provider", name: provName }); }}>Remove Provider</Btn>
                  </div>
                )}
              </div>
            </Card>
          ))}

          {showAddProvider ? (
            <Card>
              <div className="p-6">
                <SectionTitle>Add New Provider</SectionTitle>
                <p className="text-[#A1A1A1]/40 text-xs font-mono mt-1 mb-3">Any OpenAI-compatible API (HaiMaker, OpenRouter, Together, Groq, etc.)</p>
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div><label className="text-white/40 text-[10px] font-mono uppercase mb-1 block">Provider Name</label><Input value={newProvider.name} onChange={e => setNewProvider({...newProvider, name: e.target.value})} placeholder="haimaker" className="!text-xs" /></div>
                  <div><label className="text-white/40 text-[10px] font-mono uppercase mb-1 block">Base URL</label><Input value={newProvider.baseUrl} onChange={e => setNewProvider({...newProvider, baseUrl: e.target.value})} placeholder="https://api.haimaker.ai/v1" className="!text-xs" /></div>
                  <div><label className="text-white/40 text-[10px] font-mono uppercase mb-1 block">API Key</label><Input value={newProvider.apiKey} onChange={e => setNewProvider({...newProvider, apiKey: e.target.value})} placeholder="sk-..." className="!text-xs" type="password" /></div>
                  <div><label className="text-white/40 text-[10px] font-mono uppercase mb-1 block">API Type</label><Select value={newProvider.api} onChange={e => setNewProvider({...newProvider, api: e.target.value})} options={[{ value: "openai-completions", label: "OpenAI Completions" }, { value: "anthropic", label: "Anthropic" }, { value: "ollama", label: "Ollama" }]} /></div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Btn onClick={() => { doPost({ action: "add-provider", ...newProvider }); setShowAddProvider(false); setNewProvider({ name: "", baseUrl: "", apiKey: "", api: "openai-completions" }); }} disabled={busy || !newProvider.name || !newProvider.baseUrl}>Add Provider</Btn>
                  <Btn variant="ghost" onClick={() => setShowAddProvider(false)}>Cancel</Btn>
                </div>
              </div>
            </Card>
          ) : (
            <Btn onClick={() => setShowAddProvider(true)}>+ Add Provider</Btn>
          )}

          <div className="flex items-center gap-3 pt-4 border-t border-white/5">
            <Btn variant="primary" onClick={() => { if (confirm("Push global LLM config to ALL users?")) doPost({ action: "sync-all-users" }); }} disabled={busy}>
              Sync Global Config → All Users
            </Btn>
            <span className="text-[#A1A1A1]/30 text-xs font-mono">Overwrites all user provider configs with the global one</span>
          </div>
        </div>
      )}

      {/* FETCH MODELS MODAL */}
      <AnimatePresence>
        {fetchingModels && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => { setFetchingModels(null); setFetchedModels(null); }}>
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
            <motion.div initial={{opacity:0,scale:0.95}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:0.95}}
              className="relative w-full max-w-4xl max-h-[85vh] flex flex-col rounded-none sm:rounded-2xl border border-white/10 bg-[#0a0a0a] shadow-2xl"
              onClick={e => e.stopPropagation()}>
              <div className="sticky top-0 z-10 bg-[#0a0a0a] border-b border-white/5 px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-white font-bold">Available Models</span>
                  <Badge variant="green">{fetchingModels}</Badge>
                  {fetchedModels && <span className="text-[#A1A1A1]/40 text-xs font-mono">{fetchTotal} total · {fetchSelected.size} selected</span>}
                </div>
                <button onClick={() => { setFetchingModels(null); setFetchedModels(null); }} className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-all">✕</button>
              </div>
              {!fetchedModels ? (
                <div className="flex items-center justify-center p-12"><Spinner /></div>
              ) : (
                <>
                  <div className="px-6 py-3 border-b border-white/5 flex items-center gap-3">
                    <Input value={fetchSearch} onChange={e => setFetchSearch(e.target.value)} placeholder="Search models... (gpt, claude, gemini, llama, qwen...)" className="flex-1 !text-xs" />
                    <Btn variant="secondary" onClick={() => {
                      const newSel = new Set(fetchSelected);
                      filteredFetched.filter(m => !fetchedAlready.includes(m.id)).forEach(m => newSel.add(m.id));
                      setFetchSelected(newSel);
                    }}>Select All Visible</Btn>
                    <Btn variant="ghost" onClick={() => setFetchSelected(new Set())}>Clear</Btn>
                  </div>
                  <div className="overflow-y-auto flex-1 px-6 py-3">
                    {Object.entries(groupedFetched).sort(([a],[b]) => a.localeCompare(b)).map(([group, models]) => (
                      <div key={group} className="mb-4">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[#ff5a2d] text-[11px] font-mono font-bold uppercase tracking-wider">{group}</span>
                          <span className="text-[#A1A1A1]/20 text-[10px] font-mono">{models.length} models</span>
                          <button onClick={() => {
                            const newSel = new Set(fetchSelected);
                            const notAdded = models.filter(m => !fetchedAlready.includes(m.id));
                            const allSelected = notAdded.every(m => newSel.has(m.id));
                            if (allSelected) notAdded.forEach(m => newSel.delete(m.id));
                            else notAdded.forEach(m => newSel.add(m.id));
                            setFetchSelected(newSel);
                          }} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">toggle group</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                          {models.map(m => {
                            const already = fetchedAlready.includes(m.id);
                            const selected = fetchSelected.has(m.id);
                            return (
                              <button key={m.id} disabled={already}
                                onClick={() => {
                                  const newSel = new Set(fetchSelected);
                                  if (selected) newSel.delete(m.id); else newSel.add(m.id);
                                  setFetchSelected(newSel);
                                }}
                                className={`text-left px-3 py-2 rounded-lg border text-xs font-mono transition-all ${
                                  already ? "border-white/5 bg-white/[0.01] text-[#A1A1A1]/20 cursor-not-allowed" :
                                  selected ? "border-[#ff5a2d]/40 bg-[#ff5a2d]/10 text-white" :
                                  "border-white/5 bg-white/[0.02] text-[#A1A1A1]/60 hover:border-white/10 hover:text-white/80"
                                }`}>
                                <div className="flex items-center gap-2">
                                  <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[8px] ${
                                    already ? "border-green-500/30 bg-green-500/10 text-green-400" :
                                    selected ? "border-[#ff5a2d] bg-[#ff5a2d] text-white" :
                                    "border-white/20"
                                  }`}>{already ? "✓" : selected ? "✓" : ""}</span>
                                  <span className="truncate">{m.id}</span>
                                </div>
                                {already && <span className="text-green-400/40 text-[9px] ml-5">already added</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="sticky bottom-0 bg-[#0a0a0a] border-t border-white/5 px-6 py-4 flex items-center justify-between">
                    <span className="text-[#A1A1A1]/40 text-xs font-mono">{fetchSelected.size} models selected for import</span>
                    <div className="flex items-center gap-2">
                      <Btn variant="ghost" onClick={() => { setFetchingModels(null); setFetchedModels(null); }}>Cancel</Btn>
                      <Btn variant="primary" onClick={handleBulkAdd} disabled={busy || fetchSelected.size === 0}>
                        Add {fetchSelected.size} Models
                      </Btn>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* USER MODELS */}
      {section === "users" && (
        <div className="space-y-4">
          <Card>
            <div className="px-6 py-4 border-b border-white/5"><SectionTitle>User Model Assignments</SectionTitle></div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="border-b border-white/5"><Th>Agent</Th><Th>Current Model</Th><Th>Providers</Th><Th>Status</Th><Th>Actions</Th></tr></thead>
                <tbody className="divide-y divide-white/[0.03]">
                  {(data.users || []).map((u: any) => (
                    <tr key={u.id} className="hover:bg-white/[0.015] transition-colors">
                      <Td><div className="flex items-center gap-2"><StatusDot status={u.status} /><span className="text-white text-sm font-mono font-semibold">{u.agent_name}</span><span className="text-[#A1A1A1]/20 text-[10px] font-mono">:{u.openclaw_port}</span></div></Td>
                      <Td><Select value={u.model || ""} onChange={e => doPost({ action: "change-user-model", userId: u.id, model: e.target.value })} options={allModels.map(m => ({ value: m, label: m.split("/").pop() || m }))} className="!py-1 !text-xs" /></Td>
                      <Td>{u.config ? (<div className="flex flex-wrap gap-1">{Object.entries(u.config.providers || {}).map(([pName, pData]: [string, any]) => (<Badge key={pName} variant="default">{pName}: {pData.modelCount}m</Badge>))}</div>) : <span className="text-[#A1A1A1]/20 text-xs font-mono">No config</span>}</Td>
                      <Td><StatusBadge status={u.status} /></Td>
                      <Td><div className="flex gap-1"><Btn variant="secondary" onClick={() => { setSelectedUser(u); loadUserConfig(u.id); }}>Config</Btn><Btn variant="ghost" onClick={() => doPost({ action: "sync-user", userId: u.id })}>Sync</Btn></div></Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <AnimatePresence>
            {selectedUser && (
              <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setSelectedUser(null)}>
                <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
                <motion.div initial={{opacity:0,scale:0.95}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:0.95}}
                  className="relative w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-none sm:rounded-2xl border border-white/10 bg-[#0a0a0a] shadow-2xl"
                  onClick={e => e.stopPropagation()}>
                  <div className="sticky top-0 z-10 bg-[#0a0a0a] border-b border-white/5 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-2"><StatusDot status={selectedUser.status} /><span className="text-white font-bold">{selectedUser.agent_name}</span><Badge>{selectedUser.model}</Badge></div>
                    <button onClick={() => setSelectedUser(null)} className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-all">✕</button>
                  </div>
                  <div className="p-6">
                    <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-2 block">OpenClaw Config JSON</label>
                    <textarea value={userConfigRaw} onChange={e => setUserConfigRaw(e.target.value)} rows={20} spellCheck={false}
                      className="w-full bg-[#161616] border border-white/10 rounded-lg px-4 py-3 text-sm text-white font-mono placeholder:text-white/20 focus:outline-none focus:border-[#ff5a2d]/50 transition-colors resize-y" />
                    <div className="flex items-center gap-2 mt-3">
                      <Btn onClick={() => { try { JSON.parse(userConfigRaw); doPost({ action: "update-user-config", userId: selectedUser.id, config: userConfigRaw }); } catch { showToast("Invalid JSON!"); } }} disabled={busy}>Save Config</Btn>
                      <Btn variant="secondary" onClick={() => doPost({ action: "sync-user", userId: selectedUser.id })}>Sync from Global</Btn>
                      <Btn variant="ghost" onClick={() => setSelectedUser(null)}>Close</Btn>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* RAW GLOBAL CONFIG */}
      {section === "global-config" && (
        <Card>
          <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
            <SectionTitle>Global OpenClaw Config</SectionTitle>
            <div className="text-[#A1A1A1]/30 text-[10px] font-mono">/root/.openclaw/openclaw.json</div>
          </div>
          <div className="p-6">
            <textarea value={globalConfigRaw} onChange={e => setGlobalConfigRaw(e.target.value)} rows={25} spellCheck={false}
              className="w-full bg-[#161616] border border-white/10 rounded-lg px-4 py-3 text-sm text-white font-mono placeholder:text-white/20 focus:outline-none focus:border-[#ff5a2d]/50 transition-colors resize-y" />
            <div className="flex items-center gap-2 mt-3">
              <Btn onClick={() => {
                try {
                  JSON.parse(globalConfigRaw);
                  api("/api/admin/llm", token, { method: "POST", body: JSON.stringify({ action: "update-user-config", userId: "global", config: globalConfigRaw }) }).then(() => showToast("Saving via direct write..."));
                  fetch("/api/openclaw-config", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify({ content: globalConfigRaw }) }).then(r => r.json()).then(d => { if (d.ok) showToast("Global config saved!"); else showToast("Error: " + d.error); });
                } catch { showToast("Invalid JSON!"); }
              }} disabled={busy}>Save Global Config</Btn>
              <Btn variant="secondary" onClick={loadGlobalConfig}>Reload</Btn>
              <Btn variant="primary" onClick={() => { if (confirm("Push this config to ALL users?")) doPost({ action: "sync-all-users" }); }} disabled={busy}>Push to All Users</Btn>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
