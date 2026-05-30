"use client";
import { useState, useEffect, useCallback } from "react";
import {
  api, useAdminToken, Spinner, Btn, Card, CardHeader, Input, Select, Badge,
  SectionTitle, EmptyState, AnimatePresence, motion,
} from "../_components/shared";

interface Credential {
  id: string; category: string; label: string; service: string | null;
  host: string | null; port: string | null; username: string | null;
  password: string | null; apiKey: string | null; token: string | null;
  extra: string | null; notes: string | null; isPinned: number;
  createdAt: number; updatedAt: number;
}

const CATEGORIES = [
  { value: "admin", label: "Admin Login", icon: "🔐", color: "#ff5a2d" },
  { value: "server", label: "Server / SSH", icon: "🖥", color: "#3b82f6" },
  { value: "database", label: "Database", icon: "🗄", color: "#8b5cf6" },
  { value: "api", label: "API Keys", icon: "🔑", color: "#f59e0b" },
  { value: "cloud", label: "Cloud Provider", icon: "☁️", color: "#06b6d4" },
  { value: "email", label: "Email / SMTP", icon: "📧", color: "#10b981" },
  { value: "payment", label: "Payment", icon: "💳", color: "#ec4899" },
  { value: "domain", label: "Domain / DNS", icon: "🌐", color: "#6366f1" },
  { value: "other", label: "Other", icon: "📦", color: "#a1a1a1" },
];

const EMPTY_FORM = {
  category: "general", label: "", service: "", host: "", port: "",
  username: "", password: "", apiKey: "", token: "", extra: "", notes: "", isPinned: 0,
};

export default function CredentialsPage() {
  const adminToken = useAdminToken();
  const [creds, setCreds] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const load = useCallback(() => {
    setLoading(true);
    api("/api/admin/credentials", adminToken)
      .then(d => setCreds(d.credentials || []))
      .finally(() => setLoading(false));
  }, [adminToken]);
  useEffect(load, [load]);

  const handleSave = async () => {
    if (!form.label.trim()) { showToast("Label is required"); return; }
    setBusy(true);
    try {
      const body: any = { ...form };
      if (editId) body.id = editId;
      const res = await api("/api/admin/credentials", adminToken, {
        method: "POST", body: JSON.stringify(body),
      });
      if (res.error) { showToast("Error: " + res.error); return; }
      showToast(editId ? "Updated!" : "Created!");
      setShowForm(false); setEditId(null); setForm({ ...EMPTY_FORM });
      load();
    } catch (e: any) { showToast("Error: " + e.message); }
    finally { setBusy(false); }
  };

  const handleDelete = async (id: string, label: string) => {
    if (!confirm(`Delete "${label}"? This cannot be undone.`)) return;
    await fetch(`/api/admin/credentials?id=${id}`, { method: "DELETE", headers: { "x-admin-token": adminToken } });
    showToast("Deleted"); load();
  };

  const handleEdit = (c: Credential) => {
    setEditId(c.id);
    setForm({
      category: c.category, label: c.label, service: c.service || "",
      host: c.host || "", port: c.port || "", username: c.username || "",
      password: c.password || "", apiKey: c.apiKey || "", token: c.token || "",
      extra: c.extra || "", notes: c.notes || "", isPinned: c.isPinned || 0,
    });
    setShowForm(true);
  };

  const togglePin = async (c: Credential) => {
    await api("/api/admin/credentials", adminToken, {
      method: "POST", body: JSON.stringify({ id: c.id, isPinned: c.isPinned ? 0 : 1 }),
    });
    load();
  };

  const toggleReveal = (id: string) => {
    setRevealed(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const copyToClip = (text: string) => {
    navigator.clipboard.writeText(text).then(() => showToast("Copied!"));
  };

  const mask = (val: string | null) => val ? "•".repeat(Math.min(val.length, 20)) : "";
  const getCat = (cat: string) => CATEGORIES.find(c => c.value === cat) || CATEGORIES[CATEGORIES.length - 1];

  if (loading) return <Spinner />;

  const filtered = creds
    .filter(c => filterCat === "all" || c.category === filterCat)
    .filter(c => !search ||
      c.label.toLowerCase().includes(search.toLowerCase()) ||
      c.service?.toLowerCase().includes(search.toLowerCase()) ||
      c.host?.toLowerCase().includes(search.toLowerCase()) ||
      c.username?.toLowerCase().includes(search.toLowerCase()) ||
      c.notes?.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => (b.isPinned || 0) - (a.isPinned || 0) || b.updatedAt - a.updatedAt);

  const grouped = filtered.reduce((acc, c) => {
    const cat = c.category || "other";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(c);
    return acc;
  }, {} as Record<string, Credential[]>);

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 right-6 z-[100] bg-[#141414] border border-white/10 rounded-xl px-5 py-3 text-sm text-white font-medium shadow-2xl">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 rounded-2xl overflow-hidden border border-white/10">
        {[
          { label: "TOTAL", val: creds.length },
          { label: "PINNED", val: creds.filter(c => c.isPinned).length },
          { label: "CATEGORIES", val: new Set(creds.map(c => c.category)).size },
          { label: "LAST UPDATED", val: creds.length ? new Date(Math.max(...creds.map(c => c.updatedAt))).toLocaleDateString("id-ID", { day: "2-digit", month: "short" }) : "—" },
        ].map((m, i) => (
          <div key={i} className="bg-[#000] p-5">
            <div className="text-[11px] font-mono text-[#A1A1A1]/60 uppercase tracking-wider mb-2">{m.label}</div>
            <div className="text-2xl font-semibold text-white">{m.val}</div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search credentials..." className="w-52 !py-1.5" />
          <Select
            value={filterCat}
            onChange={e => setFilterCat(e.target.value)}
            options={[{ value: "all", label: "All Categories" }, ...CATEGORIES.map(c => ({ value: c.value, label: c.icon + " " + c.label }))]}
          />
        </div>
        <Btn variant="primary" onClick={() => { setEditId(null); setForm({ ...EMPTY_FORM }); setShowForm(true); }}>+ Add Credential</Btn>
      </div>

      {/* Credential cards */}
      {filtered.length === 0 ? (
        <EmptyState text={search || filterCat !== "all" ? "No credentials match your filter" : "No credentials stored yet. Add your first one!"} />
      ) : (
        Object.entries(grouped).map(([cat, items]) => {
          const catInfo = getCat(cat);
          return (
            <div key={cat}>
              <div className="flex items-center gap-2 mb-3 mt-6 first:mt-0">
                <span className="text-lg">{catInfo.icon}</span>
                <SectionTitle>{catInfo.label}</SectionTitle>
                <Badge>{items.length}</Badge>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {items.map(c => {
                  const isRevealed = revealed.has(c.id);
                  return (
                    <Card key={c.id} className="group relative">
                      {c.isPinned ? (
                        <div className="absolute top-3 right-3 text-[#ff5a2d] text-xs">📌</div>
                      ) : null}
                      <div className="p-5">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <div className="text-white font-bold text-sm flex items-center gap-2">
                              {c.label}
                              {c.service && <Badge>{c.service}</Badge>}
                            </div>
                            {c.host && <div className="text-[#A1A1A1]/50 text-xs font-mono mt-0.5">{c.host}{c.port ? `:${c.port}` : ""}</div>}
                          </div>
                        </div>

                        {/* Fields */}
                        <div className="space-y-1.5">
                          {c.username && (
                            <div className="flex items-center justify-between bg-white/[0.02] rounded-lg px-3 py-2 border border-white/5">
                              <div>
                                <div className="text-[#A1A1A1]/40 text-[10px] font-mono uppercase">Username</div>
                                <div className="text-white text-sm font-mono">{c.username}</div>
                              </div>
                              <button onClick={() => copyToClip(c.username!)} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">copy</button>
                            </div>
                          )}
                          {c.password && (
                            <div className="flex items-center justify-between bg-white/[0.02] rounded-lg px-3 py-2 border border-white/5">
                              <div>
                                <div className="text-[#A1A1A1]/40 text-[10px] font-mono uppercase">Password</div>
                                <div className="text-white text-sm font-mono">{isRevealed ? c.password : mask(c.password)}</div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button onClick={() => toggleReveal(c.id)} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">{isRevealed ? "hide" : "show"}</button>
                                <button onClick={() => copyToClip(c.password!)} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">copy</button>
                              </div>
                            </div>
                          )}
                          {c.apiKey && (
                            <div className="flex items-center justify-between bg-white/[0.02] rounded-lg px-3 py-2 border border-white/5">
                              <div className="flex-1 min-w-0">
                                <div className="text-[#A1A1A1]/40 text-[10px] font-mono uppercase">API Key</div>
                                <div className="text-white text-sm font-mono truncate">{isRevealed ? c.apiKey : mask(c.apiKey)}</div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button onClick={() => toggleReveal(c.id)} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">{isRevealed ? "hide" : "show"}</button>
                                <button onClick={() => copyToClip(c.apiKey!)} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">copy</button>
                              </div>
                            </div>
                          )}
                          {c.token && (
                            <div className="flex items-center justify-between bg-white/[0.02] rounded-lg px-3 py-2 border border-white/5">
                              <div className="flex-1 min-w-0">
                                <div className="text-[#A1A1A1]/40 text-[10px] font-mono uppercase">Token</div>
                                <div className="text-white text-sm font-mono truncate">{isRevealed ? c.token : mask(c.token)}</div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button onClick={() => toggleReveal(c.id)} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">{isRevealed ? "hide" : "show"}</button>
                                <button onClick={() => copyToClip(c.token!)} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">copy</button>
                              </div>
                            </div>
                          )}
                          {c.extra && (() => {
                            try {
                              const obj = JSON.parse(c.extra);
                              return Object.entries(obj).map(([k, v]) => (
                                <div key={k} className="flex items-center justify-between bg-white/[0.02] rounded-lg px-3 py-2 border border-white/5">
                                  <div>
                                    <div className="text-[#A1A1A1]/40 text-[10px] font-mono uppercase">{k}</div>
                                    <div className="text-white text-sm font-mono">{String(v)}</div>
                                  </div>
                                  <button onClick={() => copyToClip(String(v))} className="text-[#A1A1A1]/30 hover:text-white text-[10px] font-mono transition-colors">copy</button>
                                </div>
                              ));
                            } catch { return null; }
                          })()}
                          {c.notes && (
                            <div className="text-[#A1A1A1]/40 text-xs font-mono mt-2 italic">{c.notes}</div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/5">
                          <Btn variant="ghost" onClick={() => handleEdit(c)}>Edit</Btn>
                          <Btn variant="ghost" onClick={() => togglePin(c)}>{c.isPinned ? "Unpin" : "Pin"}</Btn>
                          <Btn variant="danger" onClick={() => handleDelete(c.id, c.label)}>Delete</Btn>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          );
        })
      )}

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-none sm:rounded-2xl border border-white/10 bg-[#0a0a0a] shadow-2xl"
              onClick={e => e.stopPropagation()}>
              <div className="sticky top-0 z-10 bg-[#0a0a0a] border-b border-white/5 px-6 py-4 flex items-center justify-between">
                <h2 className="text-white font-bold text-lg">{editId ? "Edit Credential" : "Add Credential"}</h2>
                <button onClick={() => setShowForm(false)} className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-all">✕</button>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Category</label>
                    <Select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                      options={CATEGORIES.map(c => ({ value: c.value, label: c.icon + " " + c.label }))} />
                  </div>
                  <div>
                    <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Label *</label>
                    <Input value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} placeholder="e.g. PostgreSQL Main" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Service</label>
                    <Input value={form.service} onChange={e => setForm({ ...form, service: e.target.value })} placeholder="e.g. PostgreSQL, SSH, Stripe" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Host / URL</label>
                      <Input value={form.host} onChange={e => setForm({ ...form, host: e.target.value })} placeholder="5.78.141.213" />
                    </div>
                    <div>
                      <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Port</label>
                      <Input value={form.port} onChange={e => setForm({ ...form, port: e.target.value })} placeholder="5432" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Username</label>
                    <Input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} placeholder="root" />
                  </div>
                  <div>
                    <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Password</label>
                    <Input value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">API Key</label>
                    <Input value={form.apiKey} onChange={e => setForm({ ...form, apiKey: e.target.value })} placeholder="sk-..." />
                  </div>
                  <div>
                    <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Token</label>
                    <Input value={form.token} onChange={e => setForm({ ...form, token: e.target.value })} placeholder="Bearer token..." />
                  </div>
                </div>

                <div>
                  <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Extra Data (JSON key-value)</label>
                  <textarea value={form.extra} onChange={e => setForm({ ...form, extra: e.target.value })} rows={3} spellCheck={false}
                    placeholder='{"database": "mydb", "ssl": "true"}'
                    className="w-full bg-[#161616] border border-white/10 rounded-lg px-4 py-3 text-sm text-white font-mono placeholder:text-white/20 focus:outline-none focus:border-[#ff5a2d]/50 transition-colors resize-y" />
                </div>

                <div>
                  <label className="text-white/40 text-[11px] font-mono uppercase tracking-wider mb-1 block">Notes</label>
                  <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} spellCheck={false}
                    placeholder="Any notes about this credential..."
                    className="w-full bg-[#161616] border border-white/10 rounded-lg px-4 py-3 text-sm text-white font-mono placeholder:text-white/20 focus:outline-none focus:border-[#ff5a2d]/50 transition-colors resize-y" />
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.isPinned === 1} onChange={e => setForm({ ...form, isPinned: e.target.checked ? 1 : 0 })}
                      className="w-4 h-4 rounded border-white/20 bg-white/5 accent-[#ff5a2d]" />
                    <span className="text-sm text-[#A1A1A1]">Pin to top</span>
                  </label>
                </div>

                <div className="flex items-center gap-2 pt-4 border-t border-white/5">
                  <Btn variant="primary" onClick={handleSave} disabled={busy || !form.label.trim()}>
                    {busy ? "Saving..." : editId ? "Update" : "Create"}
                  </Btn>
                  <Btn variant="ghost" onClick={() => setShowForm(false)}>Cancel</Btn>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
